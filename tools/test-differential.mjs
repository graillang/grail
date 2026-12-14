// The differential lane (docs/testing.md, "Sanitizer and differential lanes"): every corpus case the
// checking interpreter supports runs three ways - the native development build, the LLVM release
// build, and `grail run --check` - and the three must agree on standard output and exit status.
// The native suite and tools/test-check.mjs hold each build to the case's pins; this holds the
// builds to each other, so a difference shows up even where a pin is loose (a stderr fragment, an
// unpinned status) and names which build differs.
//
// A case the interpreter reaches something unsupported in is not part of the subset and is counted,
// not compared; so is a case on the known-race list. Any difference, compile failure or timeout fails
// the run.
//
//   bun tools/test-differential.mjs [--filter REGEX] [--shard i/n] [--jobs N] [--json FILE]
//                                   [--timeout SECONDS] [--budget INSTRUCTIONS]
import { spawn, spawnSync } from 'node:child_process';
import { constants } from 'node:os';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, compileProgram, execute, root } from './native.mjs';
import { corpusCases, interpretArgv, knownRaces, runnable, stageCase } from './corpus-cases.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(name);
  return at === -1 ? fallback : args[at + 1];
};
const filter = option('--filter', null) ? new RegExp(option('--filter')) : null;
const jobs = Number(option('--jobs', '1'));
const timeout = Number(option('--timeout', '300')) * 1000;
const budget = option('--budget', '800000000');
const jsonOut = option('--json', null);
function fraction(text, what) {
  if (!text) return null;
  const match = /^(\d+)\/(\d+)$/.exec(text);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > Number(match[2])) throw new Error(`${what} must be i/n, got ${text}`);
  return { index: Number(match[1]) - 1, count: Number(match[2]) };
}
const shard = fraction(option('--shard', null), '--shard');
const stripe = fraction(process.env.GRAIL_DIFF_STRIPE ?? null, 'GRAIL_DIFF_STRIPE');
const compiler = process.env.GRAIL_COMPILER ?? buildCompiler();

const cases = corpusCases();
const chosen = cases.map((test, index) => ({ test, index }))
  .filter(({ test }) => runnable(test) && (!filter || filter.test(test.name)))
  .filter((_, position) => !shard || position % shard.count === shard.index);

// One build's answer: its standard output and its exit status, a signal counting as 128 + its number.
function statusOf(result) {
  if (result.signal) return 128 + (constants.signals[result.signal] ?? 0);
  return result.status;
}

function interpret(test, directory, staged) {
  const result = spawnSync(compiler, interpretArgv(test, directory, staged), {
    cwd: directory, env: { ...process.env, GRAIL_CHECK_BUDGET: budget, ...(test.env ?? {}) },
    maxBuffer: 64 * 1024 * 1024, timeout, killSignal: 'SIGKILL',
  });
  return { stdout: result.stdout?.toString() ?? '', stderr: result.stderr?.toString() ?? '', status: statusOf(result), killed: result.signal === 'SIGKILL' };
}

function build(test, directory, staged, backend, name) {
  const executable = compileProgram(compiler, [staged.input, ...staged.extra], directory, {
    name, backend, overflow: test.overflow ?? 'checked', extra: [...staged.roots, ...(test.flags ?? [])],
  });
  const result = execute(executable, test.args ?? [], 'x86_64', {
    cwd: directory, env: { ...process.env, ...(test.env ?? {}) }, timeout, killSignal: 'SIGKILL',
  });
  return { stdout: result.stdout?.toString() ?? '', stderr: result.stderr?.toString() ?? '', status: statusOf(result), killed: result.signal === 'SIGKILL' };
}

function runCase(test, index, work) {
  // Four levels below the root, as the native suite's case directories are: a case's relative
  // arguments (`../../../../tests/lib/zlib`) are written for that depth.
  const directory = join(work, `${index}`);
  rmSync(directory, { recursive: true, force: true });
  const staged = stageCase(test, directory);
  const checked = interpret(test, directory, staged);
  if (checked.status === 98 && checked.stderr.includes('grail --check: unsupported:')) {
    return { name: test.name, outcome: 'unsupported', why: checked.stderr.split('grail --check: unsupported: ')[1].split('\n')[0] };
  }
  if (checked.status === 98 && checked.stderr.includes('grail --check: outside the checked subset:')) {
    return { name: test.name, outcome: 'unsupported', why: checked.stderr.split('grail --check: outside the checked subset: ')[1].split('\n')[0] };
  }
  if (checked.status === 99 && knownRaces.has(test.name)) {
    return { name: test.name, outcome: 'known-race', why: knownRaces.get(test.name) };
  }
  const runs = { check: checked };
  try {
    runs.native = build(test, directory, staged, 'native', 'native');
    // A case scoped to the native backend (`"backends": ["native"]`) pins something the LLVM backend
    // does not emit; it is compared native against the interpreter only.
    if (!test.backends || test.backends.includes('llvm')) runs.release = build(test, directory, staged, 'llvm', 'release');
  } catch (error) {
    return { name: test.name, outcome: 'error', why: String(error.message ?? error).split('\n').slice(0, 6).join(' | ') };
  }
  const killed = Object.entries(runs).filter(([, run]) => run.killed).map(([which]) => which);
  if (killed.length) return { name: test.name, outcome: 'timeout', why: `${killed.join(', ')} ran past ${timeout / 1000} s` };
  const differences = [];
  for (const [which, run] of Object.entries(runs)) {
    if (which === 'native') continue;
    if (run.status !== runs.native.status) differences.push(`${which} exits ${run.status}, native ${runs.native.status}`);
    if (run.stdout !== runs.native.stdout) {
      let at = 0;
      while (at < run.stdout.length && run.stdout[at] === runs.native.stdout[at]) at++;
      differences.push(`${which} stdout differs from native at byte ${at}: ${JSON.stringify(run.stdout.slice(at, at + 80))} against ${JSON.stringify(runs.native.stdout.slice(at, at + 80))}`);
    }
  }
  if (differences.length) {
    const detail = Object.entries(runs).map(([which, run]) => `${which}: ${JSON.stringify(run.stderr.slice(-300))}`).join('; ');
    return { name: test.name, outcome: 'difference', why: `${differences.join('; ')} (stderr ${detail})` };
  }
  rmSync(directory, { recursive: true, force: true });
  return { name: test.name, outcome: 'agree', builds: Object.keys(runs).length };
}

const base = join(root, '.work/differential');
if (jobs > 1 && !stripe) {
  // One child per stripe, all at once; each writes its results, merged here in case order.
  rmSync(base, { recursive: true, force: true });
  mkdirSync(base, { recursive: true });
  const children = Array.from({ length: jobs }, (_, j) => new Promise(done => {
    const file = join(base, `stripe-${j + 1}.json`);
    const child = spawn(process.execPath, [process.argv[1], ...args.filter((a, i) => a !== '--jobs' && args[i - 1] !== '--jobs' && a !== '--json' && args[i - 1] !== '--json'), '--json', file], {
      cwd: root, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, GRAIL_COMPILER: compiler, GRAIL_DIFF_STRIPE: `${j + 1}/${jobs}` },
    });
    child.on('close', code => done({ code, file }));
  }));
  const finished = await Promise.all(children);
  const results = [];
  for (const { file } of finished) {
    if (!existsSync(file)) throw new Error(`a differential stripe wrote no results (${file})`);
    results.push(...JSON.parse(readFileSync(file, 'utf8')).results);
  }
  report(results);
} else {
  const work = join(base, stripe ? `${stripe.index + 1}` : 'all');
  mkdirSync(work, { recursive: true });
  const mine = chosen.filter((_, position) => !stripe || position % stripe.count === stripe.index);
  const results = mine.map(({ test, index }) => runCase(test, index, work));
  if (stripe) {
    writeFileSync(jsonOut, JSON.stringify({ results }));
    process.exit(0);
  }
  report(results);
}

function report(results) {
  const count = outcome => results.filter(r => r.outcome === outcome).length;
  for (const r of results.filter(r => ['difference', 'error', 'timeout'].includes(r.outcome))) {
    console.log(`${r.outcome.toUpperCase()} ${r.name}\n  ${r.why}`);
  }
  const reasons = new Map();
  for (const r of results.filter(r => r.outcome === 'unsupported')) reasons.set(r.why, (reasons.get(r.why) ?? 0) + 1);
  if (reasons.size) {
    console.log('not in the interpreter\'s subset, by reason:');
    for (const [why, n] of [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${n} ${why}`);
  }
  const summary = {
    cases: results.length, agree: count('agree'), threeWay: results.filter(r => r.builds === 3).length,
    unsupported: count('unsupported'), knownRaces: count('known-race'),
    differences: count('difference'), errors: count('error'), timeouts: count('timeout'),
  };
  console.log(`differential x86_64${shard ? ` shard ${shard.index + 1}/${shard.count}` : ''}: ${summary.cases} cases: ${summary.agree} agree (${summary.threeWay} native+release+check, ${summary.agree - summary.threeWay} native+check), ${summary.unsupported} outside the interpreter's subset, ${summary.knownRaces} known races, ${summary.differences} differences, ${summary.errors} build errors, ${summary.timeouts} timeouts`);
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ summary, results }, null, 1));
  process.exit(summary.differences + summary.errors + summary.timeouts ? 1 : 0);
}
