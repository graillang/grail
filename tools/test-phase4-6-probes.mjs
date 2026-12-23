// Phase 4-6 acceptance & soundness probe harness (docs/design/design-completion.md L194-L231).
// Usage:
//   bun tools/test-phase4-6-probes.mjs                          # report pass/fail by phase (0 crashes required)
//   bun tools/test-phase4-6-probes.mjs --phase=phase4 --strict  # require 100% pass for Phase 4
//   bun tools/test-phase4-6-probes.mjs --phase=phase4 --all-backends
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const strict = process.argv.includes('--strict');
const allBackends = process.argv.includes('--all-backends');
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
    const dir = join(work, p.name);
    mkdirSync(dir, { recursive: true });
    let entry;
    const modArgs = [];
    if (p.files) {
      for (const [fname, content] of Object.entries(p.files)) {
        writeFileSync(join(dir, fname), content);
      }
      entry = join(dir, 'main.grl');
      modArgs.push('--module-root', dir);
    } else {
      entry = join(dir, `${p.name}.grl`);
      writeFileSync(entry, p.source);
    }

    if (p.expect === 'run') {
      const runs = allBackends
        ? [['native', ['run', '--no-cache', ...modArgs, entry]], ['llvm', ['run', '--release', '--no-cache', ...modArgs, entry]], ['interp', ['run', '--check', '--no-cache', ...modArgs, entry]]]
        : [['native', ['run', '--no-cache', ...modArgs, entry]]];
      let ok = true;
      for (const [bname, bargs] of runs) {
        const r = spawnSync(compiler, bargs, { encoding: 'utf8', timeout: 45_000 });
        const combined = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
        if ((r.status !== 0 && r.status !== 1) || /runtime abort|SIGSEGV|Segmentation fault|\bICE\b/.test(combined)) {
          crashes++;
          failed.push(`CRASH[${bname}] [${p.phase}] ${p.name}: rc=${r.status} ${combined.trim().slice(0, 140)}`);
          ok = false;
          break;
        } else if (r.status !== 0 || r.stdout !== p.want) {
          failed.push(`FAIL[${bname}]  [${p.phase}] ${p.name}: rc=${r.status} ${(r.status === 0 ? `stdout=${JSON.stringify(r.stdout)}` : combined.trim().split('\n')[0]).slice(0, 140)}`);
          ok = false;
          break;
        }
      }
      if (ok) byPhase[p.phase].pass++;
    } else if (p.expect === 'warn') {
      const r = spawnSync(compiler, ['check', '--no-cache', ...modArgs, entry], { encoding: 'utf8', timeout: 30_000 });
      const combined = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
      if ((r.status !== 0 && r.status !== 1) || /runtime abort|SIGSEGV|Segmentation fault|\bICE\b/.test(combined)) {
        crashes++;
        failed.push(`CRASH [${p.phase}] ${p.name}: rc=${r.status} ${combined.trim().slice(0, 140)}`);
      } else if (r.status === 0 && combined.toLowerCase().includes(p.want.toLowerCase())) {
        byPhase[p.phase].pass++;
      } else {
        failed.push(`FAIL  [${p.phase}] ${p.name}: rc=${r.status} missing warning ${JSON.stringify(p.want)}: ${combined.trim().split('\n')[0].slice(0, 140)}`);
      }
    } else {
      const r = spawnSync(compiler, ['check', '--no-cache', ...modArgs, entry], { encoding: 'utf8', timeout: 30_000 });
      const combined = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
      if ((r.status !== 0 && r.status !== 1) || /runtime abort|SIGSEGV|Segmentation fault|\bICE\b/.test(combined)) {
        crashes++;
        failed.push(`CRASH [${p.phase}] ${p.name}: rc=${r.status} ${combined.trim().slice(0, 140)}`);
      } else if (r.status === 1 && combined.toLowerCase().includes(p.want.toLowerCase())) {
        byPhase[p.phase].pass++;
      } else {
        failed.push(`FAIL  [${p.phase}] ${p.name}: rc=${r.status} ${(r.status === 0 ? 'unexpectedly accepted' : combined.trim().split('\n')[0]).slice(0, 140)}`);
      }
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

const summary = Object.entries(byPhase).map(([k, v]) => `${k}=${v.pass}/${v.total}`).join(' ');
console.log(`phase4-6-probes: ${summary} (crashes=${crashes})`);
for (const line of failed) console.log(`  ${line}`);
if (crashes > 0 || (strict && failed.length > 0)) process.exit(1);
