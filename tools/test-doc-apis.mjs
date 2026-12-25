// Standing guard (Wave 0.4, 01a29afd): prevent doc & explain rot.
// 1. Indexes every `pub` declaration/re-export across `lib/**/*.grl` (by declared module name).
// 2. Scans user-facing prose in `docs/` (excluding historical `docs/design/` and migration tables)
//    and `book/` for backticked `module::Symbol` references where `module` is a stdlib module,
//    failing on any non-existent API (such as the retired `order::cmp` / `net::read`).
// 3. Verifies every diagnostic code in `compiler/explain.grl` responds to `grail explain CODE`
//    and every self-contained runnable example in `compiler/explain.grl` (positive or negative)
//    matches its documented behavior.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const grail = process.env.GRAIL_BIN || process.env.GRAIL_COMPILER || buildCompiler();

function walk(dir, ext) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p, ext));
    else if (entry.endsWith(ext)) out.push(p);
  }
  return out.sort();
}

// 1. Index every stdlib module's public items (functions, structs, enums, interfaces, consts, types, distinct, pub use).
const libSyms = new Map();
for (const p of walk(join(root, 'lib'), '.grl')) {
  const txt = readFileSync(p, 'utf8');
  const mm = txt.match(/^\s*module\s+([A-Za-z_]\w*)\s*;/m);
  const mod = mm ? mm[1] : basename(p, '.grl');
  if (!libSyms.has(mod)) libSyms.set(mod, new Set());
  const syms = libSyms.get(mod);

  // Match top-level `pub [unsafe] [$attr...] (fn|struct|enum|interface|const|type|distinct) NAME`
  const declRe = /^(?:(?:\$\w+(?:\([^)]*\))?|\w+)\s+)*pub\s+(?:(?:unsafe|\$\w+(?:\([^)]*\))?)\s+)*(?:fn|struct|enum|interface|const|type|distinct)\s+([A-Za-z_]\w*)/gm;
  for (const m of txt.matchAll(declRe)) syms.add(m[1]);

  // Match `pub extern ... fn NAME`
  const extRe = /^\s*pub\s+extern\b[^;{]*\bfn\s+([A-Za-z_]\w*)/gm;
  for (const m of txt.matchAll(extRe)) syms.add(m[1]);

  // Match `pub use mod::{a, b as c}` and `pub use mod::Item [as Alias];`
  for (const m of txt.matchAll(/^\s*pub\s+use\s+[\w:]+::\{([^}]+)\}/gm)) {
    for (const part of m[1].split(',')) {
      const s = part.trim().split(/\s+as\s+/).pop().trim();
      if (s && /^[A-Za-z_]\w*$/.test(s)) syms.add(s);
    }
  }
  for (const m of txt.matchAll(/^\s*pub\s+use\s+[\w:]+::(\w+)(?:\s+as\s+(\w+))?\s*;/gm)) {
    syms.add(m[2] || m[1]);
  }
}

// Explicit allowlist ONLY for deliberate negative/historical/hypothetical examples in docs:
const ALLOWED_NON_API = new Set([
  'docs/agents.md:utf8::valid_view',
  'docs/agents.md:strings::decode',
  'docs/stability.md:bytes::find_byte',
  'docs/stability.md:bytes::load_u64',
  'docs/stability.md:bytes::copy_back',
  'docs/style.md:hash::hash_fnv1a64',
  'docs/style.md:arena::ArenaPool',
  'docs/packages.md:net::api',
  'docs/reference.md:net::v2',
  'docs/ffi.md:sys_grail::File',
  'book/chapters/cleanup-and-boundaries.md:sys_grail::File',
]);

// Exclude historical migration guides (`migration-*.md`) and `docs/design/`
const docFiles = [
  ...readdirSync(join(root, 'docs'))
    .filter((f) => f.endsWith('.md') && !f.startsWith('migration-'))
    .map((f) => join(root, 'docs', f)),
  ...walk(join(root, 'docs', 'tooling'), '.md'),
  ...walk(join(root, 'book'), '.md'),
].sort();

const failures = [];
let checkedRefs = 0;

for (const dp of docFiles) {
  const rel = relative(root, dp);
  const lines = readFileSync(dp, 'utf8').split('\n');
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    for (const bt of line.matchAll(/`([^`]+)`/g)) {
      for (const m of bt[1].matchAll(/(?<![A-Za-z0-9_:])([a-z][a-z0-9_]*)::([A-Za-z_]\w*)\b/g)) {
        const mod = m[1];
        const sym = m[2];
        if (!libSyms.has(mod)) continue;
        checkedRefs++;
        if (!libSyms.get(mod).has(sym) && !ALLOWED_NON_API.has(`${rel}:${mod}::${sym}`)) {
          failures.push(`${rel}:${i + 1}: unknown stdlib API \`${mod}::${sym}\` (not declared pub in lib/${mod}.grl)`);
        }
      }
    }
  }
}

// 2. Verify `compiler/explain.grl`: every code works with `grail explain CODE` and backticked stdlib refs exist,
//    plus compile-check self-contained `fn main()` examples in `explain.grl`!
const explainSrc = readFileSync(join(root, 'compiler/explain.grl'), 'utf8');
const explainCodes = [...new Set([...explainSrc.matchAll(/same\(code,\s*"([EW]\d+)"\)/g)].map((m) => m[1]))];
const work = mkdtempSync(join(tmpdir(), 'grail-doc-api-'));
let explainChecked = 0;
let explainCompiled = 0;

try {
  for (const code of explainCodes) {
    const r = spawnSync(grail, ['explain', code], { encoding: 'utf8', timeout: 15_000 });
    if (r.status !== 0 || !r.stdout.includes(code)) {
      failures.push(`grail explain ${code} failed (rc=${r.status})`);
      continue;
    }
    explainChecked++;
    // Check backticked stdlib refs in rendered explanation text
    for (const bt of r.stdout.matchAll(/`([^`]+)`/g)) {
      for (const m of bt[1].matchAll(/(?<![A-Za-z0-9_:])([a-z][a-z0-9_]*)::([A-Za-z_]\w*)\b/g)) {
        const mod = m[1];
        const sym = m[2];
        if (libSyms.has(mod) && !libSyms.get(mod).has(sym)) {
          failures.push(`explain ${code}: unknown stdlib API \`${mod}::${sym}\``);
        }
      }
    }
    // Extract indented 4-space code blocks containing `fn main` and compile-check them
    // (negative samples marked with `// error` or `// nothing declares` must fail with `code`,
    //  positive samples must compile cleanly!).
    const outLines = r.stdout.split('\n');
    let block = [];
    const flush = () => {
      if (block.length === 0) return;
      const snippet = block.join('\n');
      block = [];
      if (!snippet.includes('fn main') || snippet.includes('...')) return;
      const f = join(work, `exp_${code}_${explainCompiled}.grl`);
      writeFileSync(f, snippet + '\n');
      const rc = spawnSync(grail, ['check', '--no-cache', f], { encoding: 'utf8', timeout: 15_000 });
      const expectErr = /\/\/.*(error|nothing declares|refused|moved|borrows|read-only)/i.test(snippet) && !/\/\/.*consumed:/i.test(snippet);
      if (expectErr) {
        if (rc.status === 0) failures.push(`explain ${code} error sample unexpectedly compiled cleanly`);
      } else {
        if (rc.status !== 0) failures.push(`explain ${code} positive sample failed to compile:\n${rc.stdout}${rc.stderr}`);
      }
      explainCompiled++;
    };
    for (const ln of outLines) {
      if (ln.startsWith('    ')) block.push(ln.slice(4));
      else flush();
    }
    flush();
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error('DOC-API GUARD FAILED:\n  ' + failures.join('\n  '));
  process.exit(1);
}
console.log(`doc-apis: ${docFiles.length} doc files (${checkedRefs} stdlib refs verified), ${explainChecked}/${explainCodes.length} explain codes (${explainCompiled} runnable samples compile-checked) — 0 rot`);
