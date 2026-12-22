// Measures `grail check --no-cache` over the full 30-module self-hosted compiler using
// tools/rivals/measure.c (user-space instructions + wall/CPU seconds across all threads).
// Guards the Phase 4 S17 (<= 2%, design-completion.md L208) and Phase 7 prover (<= 5%, L255)
// compile-speed ceilings with load-independent instruction counts.
//
// Usage:
//   bun tools/bench-check-compiler.mjs [--rounds 3] [--jobs 8] [--max-pct 2] [--update]
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { buildCompiler, compilerSources, root } from './native.mjs';
import { measurer } from './rivals/common.mjs';

const args = process.argv.slice(2);
const opt = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : dflt;
};
const update = args.includes('--update');
const rounds = Math.max(1, Number(opt('--rounds', '3')));
const jobs = Math.max(1, Number(opt('--jobs', '8')));
const maxPct = opt('--max-pct', null) !== null ? Number(opt('--max-pct', '5')) : null;
const baselinePath = join(root, 'tests/design-completion/check-perf-baseline.json');

const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const srcs = compilerSources.filter(
  f => f.includes('/compiler/') && !f.endsWith('/runtime.grl') && !f.endsWith('/os-linux.grl')
);

const work = join(root, '.work/bench-check-compiler');
mkdirSync(work, { recursive: true });
const measure = measurer(root, work);

const env = { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: String(jobs), SDL_AUDIODRIVER: 'dummy' };
const samples = [];
for (let r = 0; r < rounds; r++) {
  const m = measure([compiler, 'check', '--no-cache', '--module-root', 'compiler', ...srcs], { cwd: root, env });
  if (m.stdout.trim() !== 'ok') {
    throw new Error(`unexpected grail check output: ${m.stdout.slice(0, 200)}`);
  }
  samples.push({
    instructions: m.instructions,
    wall_ms: Math.round(m.wall * 1000),
    cpu_ms: Math.round(m.cpu * 1000),
    maxrss_kb: m.maxrss_kb,
  });
}

const medInstr = [...samples.map(s => s.instructions)].sort((a, b) => a - b)[Math.floor(samples.length / 2)];
const medWallMs = [...samples.map(s => s.wall_ms)].sort((a, b) => a - b)[Math.floor(samples.length / 2)];
const medCpuMs = [...samples.map(s => s.cpu_ms)].sort((a, b) => a - b)[Math.floor(samples.length / 2)];
const sha = execSync('git rev-parse --short HEAD', { cwd: root, encoding: 'utf8' }).trim();

console.log(
  `bench-check-compiler (${srcs.length} compiler modules, ${rounds} rounds, GRAIL_JOBS=${jobs}): ` +
  `median_instructions=${medInstr.toLocaleString()} median_wall=${medWallMs}ms median_cpu=${medCpuMs}ms`
);

if (update) {
  const payload = {
    recordedAt: new Date().toISOString(),
    sha,
    phase: 'Phase 3 closeout (pre-Phase 4 baseline)',
    modules: srcs.length,
    jobs,
    rounds,
    median_instructions: medInstr,
    median_wall_ms: medWallMs,
    median_cpu_ms: medCpuMs,
    samples,
  };
  writeFileSync(baselinePath, JSON.stringify(payload, null, 2) + '\n');
  console.log(`Wrote baseline to ${baselinePath}`);
} else if (existsSync(baselinePath)) {
  const base = JSON.parse(readFileSync(baselinePath, 'utf8'));
  const pctInstr = ((medInstr - base.median_instructions) / base.median_instructions) * 100;
  const pctWall = ((medWallMs - base.median_wall_ms) / base.median_wall_ms) * 100;
  console.log(
    `vs baseline (${base.sha}, ${base.median_instructions.toLocaleString()} instr / ${base.median_wall_ms}ms): ` +
    `instructions ${pctInstr >= 0 ? '+' : ''}${pctInstr.toFixed(2)}%, wall ${pctWall >= 0 ? '+' : ''}${pctWall.toFixed(2)}%`
  );
  if (maxPct !== null && pctInstr > maxPct) {
    console.error(`FAIL: instruction overhead +${pctInstr.toFixed(2)}% exceeds ceiling +${maxPct}%`);
    process.exit(1);
  }
}
