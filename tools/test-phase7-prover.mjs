// Phase 7 prover acceptance harness (docs/design/design-completion.md L228-L244).
// Tests 16 target prover capabilities. Pre-Phase 7 runs report current pass count and
// assert 0 compiler crashes; pass `--strict` to require all 16/16 pass (Phase 7 closeout).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, buildCompiler } from './native.mjs';

const strict = process.argv.includes('--strict');
const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const probes = JSON.parse(readFileSync(join(root, 'tests/design-completion/phase7-prover-probes.json'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'grail-p7-'));

let passed = 0;
let crashes = 0;
const failures = [];

try {
  for (const p of probes) {
    const file = join(work, `${p.id}.grl`);
    writeFileSync(file, p.src);
    if (p.expect === 'reject_hint') {
      const r = spawnSync(compiler, ['check', '--no-cache', file], { encoding: 'utf8', timeout: 30_000 });
      const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
      if (r.signal || (r.status !== 0 && r.status !== 1)) {
        crashes++;
        failures.push(`${p.id} [${p.req}]: CRASH status=${r.status} signal=${r.signal}`);
      } else if (r.status === 1 && out.toLowerCase().includes(p.want.toLowerCase())) {
        passed++;
        console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
      } else {
        failures.push(`${p.id} [${p.req}]: expected rejection mentioning ${JSON.stringify(p.want)}, got rc=${r.status}: ${out.trim().split('\n')[0]}`);
      }
    } else {
      const r = spawnSync(compiler, ['run', '--no-cache', file], { encoding: 'utf8', timeout: 30_000 });
      const out = `${r.stdout ?? ''}`;
      const err = `${r.stderr ?? ''}`;
      if (r.signal || (r.status !== 0 && r.status !== 1)) {
        crashes++;
        failures.push(`${p.id} [${p.req}]: CRASH status=${r.status} signal=${r.signal}`);
      } else if (r.status === 0 && out === p.stdout) {
        passed++;
        console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
      } else {
        const firstLine = (err || out).trim().split('\n')[0] ?? '';
        failures.push(`${p.id} [${p.req}]: rc=${r.status} ${firstLine}`);
      }
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log(`phase7-prover-probes: ${passed}/${probes.length} pass (crashes=${crashes})`);
for (const f of failures) console.log(`  FAIL  ${f}`);
if (crashes > 0 || (strict && failures.length > 0)) process.exit(1);
