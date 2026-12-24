// Confidence (design-completion.md L287): automated book & doc fenced-snippet verifier.
// Scans book/chapters/*.md and core docs/*.md to guarantee:
//   1. Zero removed/pre-Phase-4 syntax inside fenced ```grl / ```grail blocks.
//   2. Every self-contained `fn main()` fenced block (excluding intentional error/excerpt
//      illustrations) passes `grail check` cleanly against the current compiler.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildCompiler, root } from './native.mjs';

const grail = buildCompiler();

const files = [
  ...readdirSync(join(root, 'book/chapters'))
    .filter(f => f.endsWith('.md'))
    .sort()
    .map(f => join(root, 'book/chapters', f)),
  ...[
    'docs/style.md',
    'docs/contracts-guide.md',
    'docs/deliberate-limits.md',
    'docs/design-rules.md',
    'docs/ffi.md',
    'docs/authority.md',
    'docs/packages.md',
    'docs/testing.md',
    'docs/stability.md',
    'docs/threat-model.md',
  ].map(p => join(root, p)),
];

const STALE_PATTERNS = [
  ['old_box_caret', /\^(?:dyn\b|Fn\b|[A-Z][A-Za-z0-9_]*)/],
  ['old_let', /^\s*let\s+[a-z_][a-z0-9_]*\s*[=:]/m],
  ['old_postfix_vec', /\b(?:u8|u16|u32|u64|i32|i64|f32|f64|bool|char|string|str|[A-Z][A-Za-z0-9_]*)\[\]/],
  ['old_fn_effect', /\bfn<[^>]*no_|Fn<[^>]*\bno_(?:alloc|panic|block|suspend|host)\b/],
  ['old_byval_cfn', /\b(?:byval|cfn)\b/],
  ['old_bare_linear', /(?<!\$)\blinear\s+(?:struct|enum|T\b)/],
  ['old_with_update', /\bwith\s*\{/],
  ['old_ref_vec_param', /:\s*&\[\][A-Za-z_]/],
  ['old_fn_add_byval', /\bfn\s+(?:add|sub|mul|div|rem|neg|not)\(\s*self\b/],
  ['old_dot_copy', /\.copy\(\)/],
  // S7 removed `.text()` on bytes; `reload::Reader::text()` is a current API (r.text()).
  ['old_dot_text', /(?<!\br)\.text\(\)/],
];

const BARE_ARM = /^\s*([A-Z][A-Za-z0-9_]*)\s*(?:\([^)]*\))?\s*=>/gm;
const BARE_IF = /\b(?:if|while)\s+([A-Z][A-Za-z0-9_]*)\s*(?:\([^)]*\))?\s*:=/g;
const ALLOWED_BARE = new Set(['Some', 'None', 'Ok', 'Err']);

// Excerpts that intentionally refer to types/externs defined in preceding prose or demonstrate errors.
const EXCERPT_MARKERS = [
  '...',
  'TODO',
  '// error',
  '// refused',
  'Session { id:',
  'c_add(',
  'fails at compile time',
  'does not compile',
];

let totalBlocks = 0;
let checkedBlocks = 0;
const failures = [];

for (const path of files) {
  const rel = relative(root, path);
  const text = readFileSync(path, 'utf8');
  const re = /```(?:grl|grail)\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    totalBlocks++;
    const code = m[1];
    const baseLine = text.slice(0, m.index).split('\n').length;

    for (const [name, rx] of STALE_PATTERNS) {
      const hit = rx.exec(code);
      if (hit) {
        const line = baseLine + code.slice(0, hit.index).split('\n').length;
        failures.push(`${rel}:${line}: stale syntax [${name}] (${hit[0].trim()})`);
      }
    }
    for (const rx of [BARE_ARM, BARE_IF]) {
      rx.lastIndex = 0;
      let bm;
      while ((bm = rx.exec(code)) !== null) {
        if (!ALLOWED_BARE.has(bm[1])) {
          const line = baseLine + code.slice(0, bm.index).split('\n').length;
          failures.push(`${rel}:${line}: pre-S3 bare variant pattern (${bm[0].trim()})`);
        }
      }
    }

    const isMain = /\bfn main\(/.test(code);
    const isExcerpt = EXCERPT_MARKERS.some(tok => code.includes(tok));
    if (isMain && !isExcerpt) {
      checkedBlocks++;
      const dir = mkdtempSync(join(tmpdir(), 'grail-book-snip-'));
      try {
        const srcPath = join(dir, 'main.grl');
        writeFileSync(srcPath, code);
        const res = spawnSync(grail, ['check', srcPath], {
          cwd: dir,
          encoding: 'utf8',
          timeout: 30_000,
        });
        if (res.status !== 0) {
          const first = `${res.stdout}\n${res.stderr}`.trim().split('\n')[0] || `rc=${res.status}`;
          failures.push(`${rel}:${baseLine}: grail check failed: ${first}`);
        }
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  }
}

console.log(`book-snippets: scanned ${totalBlocks} fenced blocks across ${files.length} files (${checkedBlocks} main() blocks checked), ${failures.length} failure(s)`);
for (const f of failures) console.error(`  FAIL  ${f}`);
process.exit(failures.length === 0 ? 0 : 1);
