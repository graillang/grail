// Phase 3 (enums & unified patterns) acceptance & soundness probe suite (65 probes).
// Maps directly to every Phase 3 box in docs/design/design-completion.md (L173-L186) plus
// adversarial ownership/linearity/exhaustiveness soundness checks and cross-module .iface replay.
// Usage:
//   bun tools/test-phase3-probes.mjs            # report pass/fail counts (0 crashes required)
//   bun tools/test-phase3-probes.mjs --strict   # require 100% pass (Phase 3 closeout gate)
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const strict = process.argv.includes('--strict');
const allBackends = process.argv.includes('--all-backends');
const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const probes = JSON.parse(readFileSync(join(root, 'tests/design-completion/phase3-probes.json'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'grail-p3-probes-'));

let passed = 0;
let crashes = 0;
const failed = [];

try {
  for (const p of probes) {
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
          failed.push(`CRASH[${bname}] ${p.name} (${p.desc}): rc=${r.status} ${combined.trim().slice(0, 140)}`);
          ok = false;
          break;
        } else if (r.status !== 0 || r.stdout !== p.want) {
          failed.push(`FAIL[${bname}]  ${p.name} (${p.desc}): rc=${r.status} ${(r.status === 0 ? `stdout=${JSON.stringify(r.stdout)}` : combined.trim().split('\n')[0]).slice(0, 140)}`);
          ok = false;
          break;
        }
      }
      if (ok) passed++;
    } else if (p.expect === 'warn_or_reject') {
      const r = spawnSync(compiler, ['check', '--no-cache', ...modArgs, entry], { encoding: 'utf8', timeout: 30_000 });
      const combined = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
      if ((r.status !== 0 && r.status !== 1) || /runtime abort|SIGSEGV|Segmentation fault|\bICE\b/.test(combined)) {
        crashes++;
        failed.push(`CRASH ${p.name} (${p.desc}): rc=${r.status} ${combined.trim().slice(0, 140)}`);
      } else if (combined.toLowerCase().includes(p.want.toLowerCase())) {
        passed++;
      } else {
        failed.push(`FAIL  ${p.name} (${p.desc}): rc=${r.status} missing ${JSON.stringify(p.want)}: ${combined.trim().split('\n')[0].slice(0, 140)}`);
      }
    } else {
      const r = spawnSync(compiler, ['check', '--no-cache', ...modArgs, entry], { encoding: 'utf8', timeout: 30_000 });
      const combined = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
      if ((r.status !== 0 && r.status !== 1) || /runtime abort|SIGSEGV|Segmentation fault|\bICE\b/.test(combined)) {
        crashes++;
        failed.push(`CRASH ${p.name} (${p.desc}): rc=${r.status} ${combined.trim().slice(0, 140)}`);
      } else if (r.status === 1 && combined.toLowerCase().includes(p.want.toLowerCase())) {
        passed++;
      } else {
        failed.push(`FAIL  ${p.name} (${p.desc}): rc=${r.status} ${combined.trim().split('\n')[0].slice(0, 140)}`);
      }
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log(`phase3-probes: ${passed}/${probes.length} pass (crashes=${crashes})`);
for (const line of failed) console.log(`  ${line}`);
if (crashes > 0 || (strict && failed.length > 0)) process.exit(1);
