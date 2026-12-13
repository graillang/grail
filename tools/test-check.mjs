// The checking interpreter against the corpus (docs/design/checking-interpreter.md): every case
// that runs a program is compiled with `--interpret` and run in the interpreter instead of
// natively, and its output and status are held against the ones the case pins - which the native
// suite holds the native program to - so each case is a differential test of the interpreter
// against the native build. The run reports the interpreter's coverage: how many runnable cases it
// executes to the pinned result, how many reach something it does not model (and what), and how
// many it gets wrong or reports a memory error in. Mismatches and memory errors fail the run;
// unsupported cases are counted, not failed.
//
//   bun tools/test-check.mjs [--filter REGEX] [--jobs N] [--json FILE] [--timeout SECONDS] [--budget INSTRUCTIONS] [--min-pass N]
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(name);
  return at === -1 ? fallback : args[at + 1];
};
const filter = option('--filter', null) ? new RegExp(option('--filter')) : null;
const jobs = Number(option('--jobs', '4'));
const timeout = Number(option('--timeout', '300')) * 1000;
// A deterministic bound on each run (instructions), so the sweep does not depend on host load.
const budget = option('--budget', '800000000');
const jsonOut = option('--json', null);
const minPass = Number(option('--min-pass', '0'));
const compiler = process.env.GRAIL_COMPILER ?? buildCompiler();
const work = join(root, '.work/check-corpus');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
const cases = JSON.parse(readFileSync(join(root, 'tests/native-cases.json'), 'utf8'));
// The interpreter's own cases: what it reports that a native run cannot (tests/check-cases.json).
// Each pins its status and stderr fragments exactly as a corpus case does, and always runs.
const own = JSON.parse(readFileSync(join(root, 'tests/check-cases.json'), 'utf8'));
// Corpus cases whose programs have a data race the interpreter reports, each with its cause. A case
// here must keep reporting a race: once the cause is fixed, the run fails until the entry is gone.
const knownRaces = new Map([
  ['thread-detached-all-finished-before-exit-leak-check-passes', 'lib/rc.grl Arc::drop reads and writes the count-cell word non-atomically'],
  ['chan-bounded-close-and-mpmc-checksum', 'lib/rc.grl Arc::drop reads and writes the count-cell word non-atomically'],
]);
const signals = { SIGABRT: 6, SIGSEGV: 11, SIGFPE: 8, SIGILL: 4, SIGTRAP: 5, SIGBUS: 7, SIGKILL: 9 };

// A case the interpreter can be asked about: one program, compiled and run once on x86-64, with a
// pinned output. Driver, project, interface, codegen-only and timing cases measure something else.
function runnable(test) {
  if (test.reject || test.stdout === undefined || test.source === undefined) return false;
  if (test.driver || test.project || test.compileOnly || test.interfaces || test.interfaceFiles || test.timing || test.pending) return false;
  if (test.targets && !test.targets.includes('x86_64')) return false;
  if (test.backends && !test.backends.includes('native')) return false;
  return true;
}

function runOne(test, index) {
  const directory = join(work, `${index}`);
  mkdirSync(directory, { recursive: true });
  const input = join(directory, 'input.grl');
  writeFileSync(input, test.source);
  const extra = [];
  for (const file of [...(test.files ?? []), ...(test.modules ?? [])]) {
    const source = resolve(root, file);
    if (resolve(source, '..') === join(root, 'lib')) { extra.push(source); continue; }
    const staged = join(directory, `${extra.length}-${basename(file)}`);
    copyFileSync(source, staged);
    extra.push(staged);
  }
  const roots = ['--module-root', join(root, 'lib')];
  if (test.roots) {
    const byName = join(directory, 'roots');
    mkdirSync(byName, { recursive: true });
    for (const file of test.roots) copyFileSync(resolve(root, file), join(byName, basename(file)));
    roots.push('--module-root', byName);
  }
  for (const file of test.data ?? []) copyFileSync(resolve(root, file), join(directory, basename(file)));
  const argv = [...roots, '--target', 'x86_64', `--overflow=${test.overflow ?? 'checked'}`, ...(test.flags ?? []), '--interpret'];
  for (const a of test.args ?? []) argv.push('--interpret-arg', a);
  argv.push(join(directory, 'program.s'), input, ...extra, join(root, 'compiler/runtime.grl'), join(root, 'compiler/os-linux.grl'));
  return new Promise(done => {
    const child = spawn(compiler, argv, { cwd: directory, env: { ...process.env, GRAIL_CHECK_BUDGET: budget, ...(test.env ?? {}) }, stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    const err = [];
    child.stdout.on('data', d => out.push(d));
    child.stderr.on('data', d => err.push(d));
    const timer = setTimeout(() => child.kill('SIGKILL'), timeout);
    child.on('close', (status, signal) => {
      clearTimeout(timer);
      const stdout = Buffer.concat(out).toString();
      const stderr = Buffer.concat(err).toString();
      let outcome;
      let why = '';
      if (test.own) {
        const wanted = test.status ?? 0;
        const missing = [test.stderr ?? []].flat().filter(pin => !stderr.includes(pin));
        if (status === wanted && stdout === test.stdout && missing.length === 0) outcome = 'pass';
        else {
          outcome = 'mismatch';
          why = `status ${status} (wanted ${wanted}); stdout ${JSON.stringify(stdout.slice(0, 200))}; missing ${JSON.stringify(missing)}; stderr ${JSON.stringify(stderr.slice(0, 600))}`;
        }
      } else if (signal === 'SIGKILL') outcome = 'timeout';
      else if (status === 98 && stderr.includes('grail --check: unsupported:')) {
        outcome = 'unsupported';
        why = stderr.split('grail --check: unsupported: ')[1].split('\n')[0];
      } else if (status === 99 && stderr.includes('grail --check: data race') && knownRaces.has(test.name)) {
        outcome = 'known-race';
        why = knownRaces.get(test.name);
      } else if (status === 99 && stderr.includes('grail --check: ')) {
        outcome = 'memory';
        why = stderr.slice(stderr.indexOf('grail --check: ')).split('\n').slice(0, 3).join(' | ');
      } else {
        const wanted = test.signal ? 128 + (signals[test.signal] ?? 6) : (test.status ?? 0);
        const stderrOk = [test.stderr ?? []].flat().every(pin => stderr.includes(pin));
        if (stdout === test.stdout && status === wanted && stderrOk) outcome = 'pass';
        else if (status === 1 && stdout === '' && /error/.test(stderr) && !stderr.includes('grail --check')) {
          outcome = 'compile';
          why = stderr.split('\n')[0];
        } else {
          outcome = 'mismatch';
          why = `status ${status} (wanted ${wanted}); stdout ${JSON.stringify(stdout.slice(0, 200))} (wanted ${JSON.stringify(test.stdout.slice(0, 200))})${stderrOk ? '' : '; stderr pins missing'}; ${stderr.slice(-300)}`;
        }
      }
      if (outcome === 'pass' && knownRaces.has(test.name)) {
        outcome = 'mismatch';
        why = `listed as a known race (${knownRaces.get(test.name)}) but no race was reported: remove it from knownRaces`;
      }
      if (outcome === 'pass') rmSync(directory, { recursive: true, force: true });
      done({ name: test.name, outcome, why });
    });
  });
}

const ownCases = own.map((test, index) => ({ test: { stdout: '', ...test, own: true }, index: 100000 + index })).filter(({ test }) => !filter || filter.test(test.name));
const selected = [...ownCases, ...cases.map((test, index) => ({ test, index })).filter(({ test }) => runnable(test) && (!filter || filter.test(test.name)))];
const results = new Array(selected.length);
let next = 0;
async function worker() {
  while (next < selected.length) {
    const at = next++;
    results[at] = await runOne(selected[at].test, selected[at].index);
  }
}
await Promise.all(Array.from({ length: Math.min(jobs, selected.length) }, worker));

const ownResults = results.filter(r => own.some(c => c.name === r.name));
const ownFailed = ownResults.filter(r => r.outcome !== 'pass');
const corpusResults = results.filter(r => !own.some(c => c.name === r.name));
const count = outcome => corpusResults.filter(r => r.outcome === outcome).length;
const reasons = new Map();
for (const r of results.filter(r => r.outcome === 'unsupported')) {
  const key = r.why.replace(/0x[0-9a-f]+/g, 'ADDR');
  reasons.set(key, (reasons.get(key) ?? 0) + 1);
}
for (const r of results.filter(r => (r.outcome !== 'pass' && own.some(c => c.name === r.name)) || r.outcome === 'mismatch' || r.outcome === 'memory' || r.outcome === 'timeout' || r.outcome === 'compile')) {
  console.log(`${r.outcome.toUpperCase()} ${r.name}\n  ${r.why}`);
}
if (reasons.size) {
  console.log('unsupported, by reason:');
  for (const [why, n] of [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${n} ${why}`);
}
const pass = count('pass');
const runnableCount = corpusResults.length;
console.log(`check: interpreter cases (tests/check-cases.json): ${ownResults.length - ownFailed.length}/${ownResults.length} pass`);
for (const r of corpusResults.filter(r => r.outcome === 'known-race')) console.log(`KNOWN RACE ${r.name}: ${r.why}`);
const summary = { runnable: runnableCount, knownRaces: count('known-race'), own: ownResults.length, ownFailed: ownFailed.length, pass, unsupported: count('unsupported'), mismatch: count('mismatch'), memory: count('memory'), timeout: count('timeout'), compile: count('compile') };
console.log(`check x86_64: ${runnableCount} runnable corpus cases: passed ${pass}, unsupported ${summary.unsupported}, mismatched ${summary.mismatch}, memory errors ${summary.memory}, known races ${summary.knownRaces}, timeouts ${summary.timeout}, compile errors ${summary.compile} (coverage ${(100 * pass / Math.max(1, runnableCount)).toFixed(1)}%)`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ summary, results }, null, 1));
const bad = summary.mismatch + summary.memory + summary.compile + summary.timeout + ownFailed.length;
if (bad || pass < minPass) {
  if (pass < minPass) console.log(`coverage fell: ${pass} passed, at least ${minPass} required`);
  process.exit(1);
}
