// The warm private-edit check guard of the landing gate (tools/landsvc/suites.txt): how much work
// `grail check` does after a small edit, on a pinned workload, with a warm store.
//
// The workload is the Borg port's aggregates test (borg/tests/aggregates_test.grl with the 18
// modules of borg/src, 25 modules with the standard ones), checked with `--module-root modules`,
// GRAIL_JOBS=1. After a cold check fills a private store, each round makes one edit to
// `borg_json`, saved as editors save (a temporary file renamed over the source), measures the check,
// and restores the file:
//   edit_body     a private function's body changes (`return 127;` -> `return 128;` ...)
//   edit_comment  a comment line is inserted at the top: every position in the file moves
//   edit_decl     a private function is added
//   noop          nothing changed
// A figure is the fewest user-space instructions of its rounds, driver and module run together
// (inherited perf counters, tools/rivals/measure.c): instructions do not move with the machine's
// load, so the guard can run on a shared CI host. The fewest, not the median, because the work is
// deterministic except for one thing: a file whose time is too close to when its stamp was taken is
// read again to compare its content, which some rounds hit and others do not. A change that adds
// work adds it to every round, so the fewest still shows it.
//
//   bun tools/warm-check-perf.mjs           fail when a row is more than 4% above the committed
//                                           baseline (bench/results/warm-check.json), or when an
//                                           edit costs more than 6% of the cold check (warm work
//                                           must stay a small fraction of checking everything)
//   bun tools/warm-check-perf.mjs --update  write the baseline from this run
//   bun tools/warm-check-perf.mjs --wall    also fail when an edit row's wall-clock p95 is over 32 ms:
//                                           the foundations target, for a pinned, quiet host only
//   WARM_CHECK_ROUNDS=N                     rounds per row (default 7)
// The compiler measured is stage 2, as in tools/compile-perf.mjs: the tree's compiler built by itself.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';
import { measurer } from './rivals/common.mjs';

const update = process.argv.includes('--update');
const wall = process.argv.includes('--wall') || process.env.GRAIL_PINNED_HOST === '1';
const baselinePath = join(root, 'bench/results/warm-check.json');
const tolerance = 1.04;
const maxShareOfCold = 0.06;
const wallTargetMs = 32;
const rounds = Math.max(3, Number(process.env.WARM_CHECK_ROUNDS ?? 7));
const work = join(root, '.work/warm-check-perf', `run-${process.pid}`);
rmSync(work, { recursive: true, force: true });
mkdirSync(join(work, 'modules'), { recursive: true });
process.on('exit', () => rmSync(work, { recursive: true, force: true }));

const stage1 = buildCompiler();
const stage2 = spawnSync('bun', [join(root, 'tools/native.mjs'), 'build'], { cwd: root, encoding: 'utf8', env: { ...process.env, GRAIL_COMPILER: stage1 }, maxBuffer: 1 << 26 });
const grail = stage2.status === 0 ? stage2.stdout.trim().split('\n').pop() : '';
if (!existsSync(grail)) {
  console.error(`warm-check-perf: the tree's compiler did not build itself (stage 2)\n${stage2.stdout}${stage2.stderr}`);
  process.exit(1);
}
console.log(`warm-check-perf: measuring stage 2 ${grail}`);
const measure = measurer(root, join(root, '.work/warm-check-perf'));

for (const name of readdirSync(join(root, 'borg/src')).filter(n => n.endsWith('.grl'))) {
  writeFileSync(join(work, 'modules', `borg_${name}`), readFileSync(join(root, 'borg/src', name)));
}
writeFileSync(join(work, 'main.grl'), readFileSync(join(root, 'borg/tests/aggregates_test.grl')));
const env = { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '1', GRAIL_CACHE_DIR: join(work, 'store') };
const check = () => measure([grail, 'check', '--module-root', 'modules', 'main.grl'], { cwd: work, env });
const target = join(work, 'modules/borg_json.grl');
const base = readFileSync(target, 'utf8');
if (base.split('return 127;').length !== 2) {
  console.error('warm-check-perf: borg/src/json.grl no longer has exactly one `return 127;` to edit; pick another private body and update the baseline');
  process.exit(1);
}
// An editor's save: a new file renamed over the old one.
const save = text => {
  writeFileSync(`${target}.tmp`, text);
  renameSync(`${target}.tmp`, target);
};
const edits = {
  edit_body: i => base.replace('return 127;', `return ${128 + i};`),
  edit_comment: i => `// edit ${i}\n${base}`,
  edit_decl: i => `${base}\nfn warm_check_helper_${i}() -> u64 {\n    return ${i};\n}\n`,
};

const cold = check();
if (!(cold.instructions > 0)) {
  console.error('warm-check-perf: the kernel refused perf_event (no instruction count); nothing measured');
  process.exit(2);
}
const samples = { noop: [], edit_body: [], edit_comment: [], edit_decl: [] };
check();
for (let i = 0; i < rounds; i++) {
  samples.noop.push(check());
  for (const [name, edit] of Object.entries(edits)) {
    save(edit(i));
    samples[name].push(check());
    save(base);
    check();
  }
}
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];
const fewest = xs => Math.min(...xs);
const p95 = xs => [...xs].sort((a, b) => a - b)[Math.ceil(0.95 * xs.length) - 1];
const figures = { cold: cold.instructions };
console.log(`${'cold'.padEnd(14)} ${(cold.instructions / 1e6).toFixed(1)} M instructions, ${(cold.wall * 1000).toFixed(0)} ms`);
const walls = {};
for (const [name, runs] of Object.entries(samples)) {
  figures[name] = fewest(runs.map(r => r.instructions));
  walls[name] = { p50: median(runs.map(r => r.wall * 1000)), p95: p95(runs.map(r => r.wall * 1000)) };
  console.log(`${name.padEnd(14)} ${(figures[name] / 1e6).toFixed(1)} M instructions (fewest of ${runs.length}), wall p50 ${walls[name].p50.toFixed(1)} ms p95 ${walls[name].p95.toFixed(1)} ms`);
}

if (update) {
  const commit = spawnSync('git', ['-C', root, 'rev-parse', '--short=12', 'HEAD'], { encoding: 'utf8' }).stdout.trim() || 'unknown';
  writeFileSync(baselinePath, `${JSON.stringify({ what: 'fewest user instructions (of the rounds) of `grail check` after a private edit to borg_json in the Borg aggregates workload (25 modules, warm store, GRAIL_JOBS=1, stage-2 compiler; tools/warm-check-perf.mjs)', ...figures, head: commit }, null, 2)}\n`);
  console.log(`warm-check-perf: baseline written to ${baselinePath}`);
  process.exit(0);
}
const failures = [];
for (const name of Object.keys(edits)) {
  const share = figures[name] / figures.cold;
  if (share > maxShareOfCold) failures.push(`${name} is ${(share * 100).toFixed(1)}% of the cold check (at most ${maxShareOfCold * 100}%): the edit is no longer checked incrementally`);
  if (wall && walls[name].p95 > wallTargetMs) failures.push(`${name}: wall p95 ${walls[name].p95.toFixed(1)} ms is over ${wallTargetMs} ms`);
}
if (!existsSync(baselinePath)) failures.push(`no baseline at ${baselinePath}: run with --update`);
else {
  const was = JSON.parse(readFileSync(baselinePath, 'utf8'));
  for (const name of Object.keys(samples)) {
    if (!was[name]) { failures.push(`${name}: not in the baseline`); continue; }
    const change = figures[name] / was[name];
    const note = `${name}: ${(figures[name] / 1e6).toFixed(1)} M against ${(was[name] / 1e6).toFixed(1)} M (${((change - 1) * 100).toFixed(1)}%)`;
    if (change > tolerance) failures.push(`${note}, more than ${Math.round((tolerance - 1) * 100)}% above the baseline`);
    else if (change < 1 / tolerance) console.log(`${note}: faster - commit the new baseline (bun tools/warm-check-perf.mjs --update)`);
    else console.log(note);
  }
}
for (const f of failures) console.log(`FAIL ${f}`);
console.log(failures.length ? `warm-check-perf: ${failures.length} failed` : 'warm-check-perf: ok');
process.exit(failures.length ? 1 : 0);
