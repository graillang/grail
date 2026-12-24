// Header-sync check (design-completion.md B2.3): compares a checked-in C header against
// the declarations `grail build --emit-header` produces for a Grail module's `pub extern "C"`
// exports. C is checked at the ABI level: names, return and parameter classes after normalising
// C spellings (`int` = `int32_t`, `size_t` = `uint64_t`, any pointer = a 64-bit address word,
// array parameters = pointers), so a hand-written header with typedef'd pointer types and a
// `BORG_CLIENT_API` macro stays in sync with Grail's address-typed exports.
//
// Usage:
//   bun tools/header-sync.mjs [--json] [--module-root DIR]... [--compiler BIN] ENTRY.grl HEADER.h
// Exit 0 when every export matches, 1 on drift (missing, extra, signature difference).
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { buildCompiler } from './native.mjs';

const args = process.argv.slice(2);
let json = false;
const roots = [];
let compiler = process.env.GRAIL_COMPILER || '';
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--json') json = true;
  else if (args[i] === '--module-root' && i + 1 < args.length) roots.push(args[++i]);
  else if (args[i] === '--compiler' && i + 1 < args.length) compiler = args[++i];
  else positional.push(args[i]);
}
if (positional.length !== 2) {
  console.error('usage: header-sync.mjs [--json] [--module-root DIR]... ENTRY.grl HEADER.h');
  process.exit(2);
}
const [entry, headerPath] = positional;
if (!existsSync(entry)) { console.error(`header-sync: no such entry ${entry}`); process.exit(2); }
if (!existsSync(headerPath)) { console.error(`header-sync: no such header ${headerPath}`); process.exit(2); }
if (!compiler) compiler = buildCompiler();

function normalizeType(text) {
  let t = text.replace(/\s+/g, ' ').trim();
  if (/\[\s*\d*\s*\]/.test(t)) return 'u64'; // array parameter decays to a pointer
  t = t.replace(/\bconst\b/g, ' ').replace(/\bvolatile\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.includes('*')) return 'u64'; // a pointer is one address word
  const map = {
    void: 'void', bool: 'bool',
    char: 'i8', 'signed char': 'i8', int8_t: 'i8',
    'unsigned char': 'u8', uint8_t: 'u8',
    short: 'i16', 'short int': 'i16', int16_t: 'i16',
    'unsigned short': 'u16', 'unsigned short int': 'u16', uint16_t: 'u16',
    int: 'i32', 'signed': 'i32', 'signed int': 'i32', int32_t: 'i32',
    unsigned: 'u32', 'unsigned int': 'u32', uint32_t: 'u32',
    long: 'i64', 'long int': 'i64', 'long long': 'i64', 'long long int': 'i64', int64_t: 'i64', intptr_t: 'i64',
    'unsigned long': 'u64', 'unsigned long int': 'u64', 'unsigned long long': 'u64', uint64_t: 'u64', size_t: 'u64', uintptr_t: 'u64',
    float: 'f32', double: 'f64',
  };
  return map[t] ?? t;
}

function splitParams(text) {
  const s = text.trim();
  if (!s || s === 'void') return [];
  const out = [];
  let cur = '';
  let depth = 0;
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function parseParams(text) {
  return splitParams(text).map(param => {
    const pieces = param.replace(/\[\s*\d*\s*\]/g, ' * ').trim().split(/\s+/);
    // Drop a trailing parameter name when there is a type before it.
    if (pieces.length > 1) {
      const last = pieces[pieces.length - 1];
      const typeTail = pieces.slice(0, -1).join(' ');
      if (/^[A-Za-z_]\w*$/.test(last) && typeTail.replace(/\*/g, '').trim() !== '' && !/^(const|unsigned|signed|struct|enum|union)$/.test(last)) {
        pieces.pop();
      }
    }
    return normalizeType(pieces.join(' '));
  });
}

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
}

function parseHeader(text, { macro } = {}) {
  let body = stripComments(text);
  // Preprocessor lines are directives, not declarations.
  body = body.replace(/^[ \t]*#[^\n]*$/gm, ' ');
  if (macro) body = body.replace(new RegExp(`\\b${macro}\\b`, 'g'), ' ');
  const out = new Map();
  for (const raw of body.split(';')) {
    const chunk = raw.replace(/\s+/g, ' ').trim();
    if (!chunk || chunk.startsWith('typedef') || chunk.includes('{') || chunk.includes('}')) continue;
    const close = chunk.lastIndexOf(')');
    if (close === -1) continue;
    let depth = 0;
    let open = -1;
    for (let i = close; i >= 0; i--) {
      if (chunk[i] === ')') depth++;
      else if (chunk[i] === '(') {
        depth--;
        if (depth === 0) { open = i; break; }
      }
    }
    if (open <= 0) continue;
    const before = chunk.slice(0, open).trim();
    const nameMatch = before.match(/([A-Za-z_]\w*)\s*$/);
    if (!nameMatch) continue;
    const name = nameMatch[1];
    let ret = before.slice(0, before.length - name.length).trim();
    if (!ret || /^(extern|if|while|for|return|sizeof|defined)$/.test(ret)) continue;
    if (!/^[A-Za-z_][\w\s*]*$/.test(ret)) continue;
    out.set(name, { name, ret: normalizeType(ret), params: parseParams(chunk.slice(open + 1, close)) });
  }
  return out;
}

const emitted = spawnSync(compiler, ['build', '--emit-header', '--no-entry', ...roots.flatMap(r => ['--module-root', r]), entry], {
  encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
});
if (emitted.status !== 0) {
  const msg = (emitted.stderr || emitted.stdout || '').split('\n').filter(l => l.startsWith('error')).slice(0, 5).join('\n');
  console.error(`header-sync: --emit-header failed for ${entry} (rc=${emitted.status})\n${msg}`);
  process.exit(1);
}
const actual = parseHeader(emitted.stdout);
const headerText = readFileSync(headerPath, 'utf8');
const macroMatch = headerText.match(/^\s*#define\s+([A-Za-z_]\w*)\s+__attribute__\s*\(\(/m);
const expected = parseHeader(headerText, { macro: macroMatch ? macroMatch[1] : null });

const missing = [];   // declared in the header, not exported by Grail
const extra = [];     // exported by Grail, absent from the header
const changed = [];   // same name, different ABI signature
for (const [name, decl] of expected) {
  if (!actual.has(name)) { missing.push(name); continue; }
  const got = actual.get(name);
  const same = got.ret === decl.ret && got.params.length === decl.params.length && got.params.every((p, i) => p === decl.params[i]);
  if (!same) changed.push({ name, header: decl, emitted: got });
}
for (const name of actual.keys()) if (!expected.has(name)) extra.push(name);

const ok = missing.length === 0 && extra.length === 0 && changed.length === 0;
const summary = `${ok ? 'ok' : 'drift'}: ${actual.size} Grail exports, ${expected.size} header declarations, ${missing.length} missing, ${extra.length} extra, ${changed.length} signature differences`;
if (json) {
  console.log(JSON.stringify({ ok, emitted: actual.size, header: expected.size, missing, extra, changed, summary }, null, 2));
} else {
  console.log(`header-sync ${headerPath}: ${summary}`);
  for (const n of missing) console.log(`  missing from Grail exports: ${n}`);
  for (const n of extra) console.log(`  not declared in header: ${n}`);
  for (const c of changed) {
    console.log(`  signature differs: ${c.name}`);
    console.log(`    header : ${c.header.ret}(${c.header.params.join(', ')})`);
    console.log(`    emitted: ${c.emitted.ret}(${c.emitted.params.join(', ')})`);
  }
}
process.exit(ok ? 0 : 1);
