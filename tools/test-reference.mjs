#!/usr/bin/env bun
// Compile-checks every fenced Grail code block in docs/reference.md (Phase 2 box 5).
// Blocks with `fn main` are compiled and executed; library snippets without `fn main`
// are checked with a minimal `fn main() {}` harness. Every block must compile with
// zero errors and zero warnings (`W0004`/`W0005`/`W0006`).
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildCompiler, root } from './native.mjs';

const refPath = join(root, 'docs/reference.md');
const text = readFileSync(refPath, 'utf8');
const lines = text.split('\n');

const blocks = [];
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/^```(grl|grail)\s*$/);
  if (!m) continue;
  const startLine = i + 1;
  const bodyLines = [];
  i++;
  while (i < lines.length && !lines[i].startsWith('```')) {
    bodyLines.push(lines[i]);
    i++;
  }
  blocks.push({ index: blocks.length + 1, startLine, body: bodyLines.join('\n') + '\n' });
}

if (blocks.length === 0) {
  console.error('test-reference: no fenced grl/grail blocks found in docs/reference.md');
  process.exit(1);
}

const compiler = buildCompiler({ progress: false });
const scratch = mkdtempSync(join(tmpdir(), 'grail-ref-test-'));
let failed = 0;

try {
  for (const b of blocks) {
    const hasMain = /^\s*(pub\s+)?fn\s+main\b/m.test(b.body);
    const dir = join(scratch, `blk_${String(b.index).padStart(2, '0')}`);
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'main.grl');
    const src = hasMain ? b.body : `${b.body}\nfn main() {}\n`;
    writeFileSync(file, src, 'utf8');

    const cmd = hasMain ? ['run', file] : ['check', file];
    const r = spawnSync(compiler, cmd, {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, GRAIL_HOME: root, SDL_AUDIODRIVER: 'dummy' },
    });
    const combined = `${r.stdout || ''}\n${r.stderr || ''}`;
    const warns = combined.split('\n').filter(l => /warning\[W\d+\]|^warning:/.test(l.trim()));
    if (r.status !== 0 || warns.length > 0) {
      failed++;
      console.error(`FAIL docs/reference.md block #${b.index} (L${b.startLine}, ${hasMain ? 'run' : 'check'}): rc=${r.status}, warns=${warns.length}`);
      console.error(combined.trim().slice(0, 600));
    } else {
      console.log(`PASS docs/reference.md block #${b.index} (L${b.startLine}, ${hasMain ? 'run' : 'check'})`);
    }
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

if (failed > 0) {
  console.error(`test-reference: ${failed}/${blocks.length} blocks failed`);
  process.exit(1);
}
console.log(`test-reference: all ${blocks.length}/${blocks.length} docs/reference.md code blocks compiled cleanly (0 errors, 0 warnings).`);
