// The checking interpreter against the corpus (docs/design/checking-interpreter.md): every case
// that runs a program is compiled with `--interpret` and run in the interpreter instead of
// natively, and its output and status are held against the ones the case pins - which the native
// suite holds the native program to - so each case is a differential test of the interpreter
// against the native build. The run reports the interpreter's coverage: how many runnable cases it
// executes to the pinned result, how many reach something it does not model (and what), and how
// many it gets wrong or reports a memory error in. Every case must be checked or outside the checked
// subset by design (docs/testing.md, "The checked subset"): mismatches, memory errors and
// constructs the interpreter does not model yet fail the run.
//
//   bun tools/test-check.mjs [--filter REGEX] [--shard i/n] [--jobs N] [--json FILE] [--timeout SECONDS]
//                            [--budget INSTRUCTIONS] [--min-pass N]
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';
import { corpusCases, interpretArgv, knownRaces, runnable, signals, stageCase } from './corpus-cases.mjs';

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
const shardText = option('--shard', null);
let shard = null;
if (shardText) {
  const match = /^(\d+)\/(\d+)$/.exec(shardText);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > Number(match[2])) throw new Error(`--shard must be i/n, got ${shardText}`);
  shard = { index: Number(match[1]) - 1, count: Number(match[2]) };
}
// Cases that run more instructions than the default budget allows (exhaustive float sweeps,
// million-node drops, lock stress): checked with a budget of their own and more time.
const longBudget = '20000000000';
const longTimeout = 1800 * 1000;
const longCases = new Set([
  'f32-shortest-printing-matches-rust', 'stdmap-btree-stress-and-shrink', 'f32-round-hardware-matches-reference',
  'mutex-no-lost-wakeup-stress', 'sync-condition-ping-pong-no-lost-wakeup', 'drop-deep-list-loop',
  'drop-deep-option-loop', 'drop-deep-vector-loop', 'drop-left-deep-tree', 'drop-left-deep-both-sides',
  'sync-lock-pair-opposite-orders', 'pool-failure-reports-lowest-piece', 'drop-deep-vector-first-element',
  'drop-deep-vector-word-elements', 'task-100k-spawn-join-checksum',
]);
// Cases longer than even the long budget, with why: outside the checked subset by their size.
const tooLong = new Map([
  ['f32-constant-op-is-binary32', 'a million entities updated for a hundred frames: tens of billions of instructions'],
]);
const compiler = process.env.GRAIL_COMPILER ?? buildCompiler();
const work = join(root, '.work/check-corpus');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
const cases = corpusCases();
// The interpreter's own cases: what it reports that a native run cannot (tests/check-cases.json).
// Each pins its status and stderr fragments exactly as a corpus case does, and always runs.
const own = JSON.parse(readFileSync(join(root, 'tests/check-cases.json'), 'utf8'));
function runOne(test, index) {
  const directory = join(work, `${index}`);
  const argv = interpretArgv(test, directory, stageCase(test, directory));
  return new Promise(done => {
    const long = longCases.has(test.name);
    const child = spawn(compiler, argv, { cwd: directory, env: { ...process.env, GRAIL_CHECK_BUDGET: long ? longBudget : budget, ...(test.env ?? {}) }, stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    const err = [];
    child.stdout.on('data', d => out.push(d));
    child.stderr.on('data', d => err.push(d));
    const timer = setTimeout(() => child.kill('SIGKILL'), long ? longTimeout : timeout);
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
      else if (status === 98 && stderr.includes('grail --check: outside the checked subset:')) {
        // What the checked subset leaves to the host, by design (docs/testing.md, "The checked
        // subset"): the reason's head names the kind.
        outcome = 'outside';
        why = stderr.split('grail --check: outside the checked subset: ')[1].split('\n')[0];
        // Over the budget is outside the subset only for a case the list says is too long to check;
        // anything else that runs out has slowed down (or loops), which is a failure.
        if (why.startsWith('longer than the instruction budget')) {
          if (tooLong.has(test.name)) why = `longer than the instruction budget (${tooLong.get(test.name)})`;
          else {
            outcome = 'unsupported';
            why = `${why}: not on the long-case list of tools/test-check.mjs`;
          }
        }
      } else if (status === 98 && stderr.includes('grail --check: unsupported:')) {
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
// A shard takes every n-th corpus case (the long ones spread across shards with the rest); the
// interpreter's own cases run in the first shard.
const corpusSelected = cases.map((test, index) => ({ test, index })).filter(({ test }) => runnable(test) && (!filter || filter.test(test.name)))
  .filter((_, position) => !shard || position % shard.count === shard.index);
// The long cases first, so they overlap the rest instead of finishing last.
corpusSelected.sort((a, b) => Number(longCases.has(b.test.name)) - Number(longCases.has(a.test.name)));
const selected = [...(shard && shard.index !== 0 ? [] : ownCases), ...corpusSelected];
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
// The kind of each case outside the checked subset: the reason up to its parenthesised detail.
const outsideKinds = new Map();
for (const r of results.filter(r => r.outcome === 'outside')) {
  const kind = r.why.split(' (')[0];
  outsideKinds.set(kind, (outsideKinds.get(kind) ?? 0) + 1);
}
if (outsideKinds.size) {
  console.log('outside the checked subset, by kind:');
  for (const [kind, n] of [...outsideKinds].sort((a, b) => b[1] - a[1])) console.log(`  ${n} ${kind}`);
}
const pass = count('pass');
const runnableCount = corpusResults.length;
console.log(`check: interpreter cases (tests/check-cases.json): ${ownResults.length - ownFailed.length}/${ownResults.length} pass`);
for (const r of corpusResults.filter(r => r.outcome === 'known-race')) console.log(`KNOWN RACE ${r.name}: ${r.why}`);
const summary = { runnable: runnableCount, knownRaces: count('known-race'), own: ownResults.length, ownFailed: ownFailed.length, pass, outside: count('outside'), unsupported: count('unsupported'), mismatch: count('mismatch'), memory: count('memory'), timeout: count('timeout'), compile: count('compile') };
console.log(`check x86_64: ${runnableCount} runnable corpus cases: passed ${pass}, outside the checked subset ${summary.outside}, unsupported ${summary.unsupported}, mismatched ${summary.mismatch}, memory errors ${summary.memory}, known races ${summary.knownRaces}, timeouts ${summary.timeout}, compile errors ${summary.compile} (coverage ${(100 * pass / Math.max(1, runnableCount)).toFixed(1)}%)`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ summary, results }, null, 1));
// Every runnable case is checked or outside the checked subset by design: an unsupported construct
// is a gap in the interpreter, and fails the run.
const bad = summary.unsupported + summary.mismatch + summary.memory + summary.compile + summary.timeout + ownFailed.length;
if (bad || pass < minPass) {
  if (pass < minPass) console.log(`coverage fell: ${pass} passed, at least ${minPass} required`);
  process.exit(1);
}
