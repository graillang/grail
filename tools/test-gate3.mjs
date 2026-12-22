// Phase 9 Gate 3 harness (docs/design/design-completion.md L276):
// Six real-world programs that must compile and run without workarounds by Phase 9.
// Usage:
//   bun tools/test-gate3.mjs            # report current pass/fail counts (0 crashes required)
//   bun tools/test-gate3.mjs --strict   # require 6/6 pass (Phase 9 Gate 3)
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const strict = process.argv.includes('--strict');
const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const programs = JSON.parse(readFileSync(join(root, 'tests/design-completion/gate3-programs.json'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'grail-gate3-'));

let passed = 0;
let crashes = 0;
const failed = [];

try {
  for (const p of programs) {
    const file = join(work, `${p.name}.grl`);
    writeFileSync(file, p.source);
    const r = spawnSync(compiler, ['run', '--no-cache', ...(p.flags ?? []), file], { encoding: 'utf8', timeout: 30_000 });
    const combined = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
    if ((r.status !== 0 && r.status !== 1) || /runtime abort|SIGSEGV|Segmentation fault|\bICE\b/.test(combined)) {
      crashes++;
      failed.push(`CRASH ${p.name} (${p.desc}): rc=${r.status} ${combined.trim().slice(0, 140)}`);
    } else if (r.status === 0 && r.stdout === p.want) {
      passed++;
      console.log(`  PASS  ${p.name}: ${p.desc}`);
    } else {
      failed.push(`FAIL  ${p.name} (${p.desc}): rc=${r.status} ${(r.status === 0 ? `stdout=${JSON.stringify(r.stdout)}` : combined.trim().split('\n')[0]).slice(0, 150)}`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log(`gate3: ${passed}/${programs.length} pass (crashes=${crashes})`);
for (const line of failed) console.log(`  ${line}`);
if (crashes > 0 || (strict && failed.length > 0)) process.exit(1);
