// Phase 4-6 acceptance probe harness (docs/design/design-completion.md L188-L225).
// Usage:
//   bun tools/test-phase4-6-probes.mjs              # report pass/fail by phase (0 crashes required)
//   bun tools/test-phase4-6-probes.mjs --phase=phase4 --strict
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const strict = process.argv.includes('--strict');
const phaseFilter = process.argv.find(a => a.startsWith('--phase='))?.slice('--phase='.length) ?? null;
const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const allProbes = JSON.parse(readFileSync(join(root, 'tests/design-completion/phase4-6-probes.json'), 'utf8'));
const probes = phaseFilter ? allProbes.filter(p => p.phase === phaseFilter) : allProbes;
const work = mkdtempSync(join(tmpdir(), 'grail-p46-probes-'));

const byPhase = {};
let crashes = 0;
const failed = [];

try {
  for (const p of probes) {
    byPhase[p.phase] ??= { pass: 0, total: 0 };
    byPhase[p.phase].total++;
    const file = join(work, `${p.name}.grl`);
    writeFileSync(file, p.source);
    const cmd = p.expect === 'run' ? 'run' : 'check';
    const r = spawnSync(compiler, [cmd, '--no-cache', file], { encoding: 'utf8', timeout: 30_000 });
    const combined = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
    if ((r.status !== 0 && r.status !== 1) || /runtime abort|SIGSEGV|Segmentation fault|\bICE\b/.test(combined)) {
      crashes++;
      failed.push(`CRASH [${p.phase}] ${p.name}: rc=${r.status} ${combined.trim().slice(0, 140)}`);
    } else if (p.expect === 'run' ? (r.status === 0 && r.stdout === p.want) : (r.status === 1 && combined.toLowerCase().includes(p.want.toLowerCase()))) {
      byPhase[p.phase].pass++;
    } else {
      failed.push(`FAIL  [${p.phase}] ${p.name}: rc=${r.status} ${(r.status === 0 ? `stdout=${JSON.stringify(r.stdout)}` : combined.trim().split('\n')[0]).slice(0, 140)}`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

const summary = Object.entries(byPhase).map(([k, v]) => `${k}=${v.pass}/${v.total}`).join(' ');
console.log(`phase4-6-probes: ${summary} (crashes=${crashes})`);
for (const line of failed) console.log(`  ${line}`);
if (crashes > 0 || (strict && failed.length > 0)) process.exit(1);
