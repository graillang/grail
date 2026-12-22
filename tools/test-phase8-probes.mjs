// Phase 8 library & surface acceptance harness (docs/design/design-completion.md L252-L261).
// Tests 14 target Phase 8 capabilities. Pre-Phase 8 runs report pass count and assert
// 0 compiler crashes; pass `--strict` to require all 14/14 pass (Phase 8 closeout).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, buildCompiler } from './native.mjs';

const strict = process.argv.includes('--strict');
const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const probes = JSON.parse(readFileSync(join(root, 'tests/design-completion/phase8-probes.json'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'grail-p8-'));

let passed = 0;
let crashes = 0;
const failures = [];

try {
  for (const p of probes) {
    const file = join(work, `${p.id}.grl`);
    writeFileSync(file, p.src);
    const args = p.mode === 'test'
      ? ['test', file]
      : (p.mode === 'check' || p.mode === 'reject')
        ? ['check', '--no-cache', file]
        : ['run', '--no-cache', file];
    const r = spawnSync(compiler, args, { encoding: 'utf8', timeout: 30_000 });
    const out = `${r.stdout ?? ''}`;
    const err = `${r.stderr ?? ''}`;
    if (r.signal || (r.status !== 0 && r.status !== 1)) {
      crashes++;
      failures.push(`${p.id} [${p.req}]: CRASH status=${r.status} signal=${r.signal}`);
    } else if (p.mode === 'reject' && r.status === 1) {
      passed++;
      console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
    } else if (p.mode !== 'reject' && r.status === 0 && (p.mode !== 'run' || out === p.stdout)) {
      passed++;
      console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
    } else {
      const firstLine = (err || out).trim().split('\n')[0] ?? '';
      failures.push(`${p.id} [${p.req}]: rc=${r.status} ${firstLine}`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log(`phase8-probes: ${passed}/${probes.length} pass (crashes=${crashes})`);
for (const f of failures) console.log(`  FAIL  ${f}`);
if (crashes > 0 || (strict && failures.length > 0)) process.exit(1);
