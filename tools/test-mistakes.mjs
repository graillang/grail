// Cross-language mistakes suite (docs/design/design-completion.md, Confidence -> Mistakes):
// 30 typical mistakes each from Rust, Go, and C++ (90 total). Every case must be rejected cleanly
// (never accepted, never crash/ICE) at the expected source line. Tracks diagnostic code and `= help:`
// coverage so we can drive all 90 to crisp cause + place + fix guidance before Phase 9.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { buildCompiler, root } from './native.mjs';

const compiler = buildCompiler();
const cases = JSON.parse(readFileSync(join(root, 'tests/design-completion/mistakes.json'), 'utf8'));
assert.equal(cases.filter(c => c.lang === 'rust').length, 30, 'expected 30 Rust mistake cases');
assert.equal(cases.filter(c => c.lang === 'go').length, 30, 'expected 30 Go mistake cases');
assert.equal(cases.filter(c => c.lang === 'cpp').length, 30, 'expected 30 C++ mistake cases');

const work = mkdtempSync(join(tmpdir(), 'grail-mistakes-'));
let withCode = 0;
let withHelp = 0;
const failures = [];

try {
  for (const c of cases) {
    const file = join(work, `${c.name}.grl`);
    writeFileSync(file, c.source);
    const r = spawnSync(compiler, ['check', '--no-cache', file], { encoding: 'utf8', timeout: 30_000 });
    const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
    if (r.status === 0) {
      failures.push(`${c.name}: unexpectedly accepted`);
      continue;
    }
    if (r.status !== 1 || /runtime abort|SIGSEGV|Segmentation fault|\bICE\b/.test(out)) {
      failures.push(`${c.name}: crashed/bad exit (${r.status}): ${out.trim().slice(0, 160)}`);
      continue;
    }
    const loc = /--> .*?\.grl:(\d+):(\d+)/.exec(out);
    const gotLine = loc ? Number(loc[1]) : null;
    if (gotLine !== c.line) {
      failures.push(`${c.name}: expected line ${c.line}, got ${gotLine}: ${out.trim().slice(0, 160)}`);
      continue;
    }
    if (/error\[E\d+\]:/.test(out)) withCode++;
    if (/= help:/.test(out)) withHelp++;
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`mistakes: ${failures.length} failure(s):\n  ` + failures.join('\n  '));
  process.exit(1);
}
console.log(`mistakes: 90/90 rejected at exact line (30 Rust, 30 Go, 30 C++; 0 crashes; codes=${withCode}/90, help=${withHelp}/90)`);
