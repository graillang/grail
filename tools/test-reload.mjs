// Hot reload (`grail run --reload`, lib/reload.grl): a program is edited while it runs and its state
// survives into the new build; a build whose state schema cannot read the running one's is refused
// and the running worker keeps its state; a declared migration is accepted; a failed build changes
// nothing; and a program with no reload session is restarted. Run: bun tools/test-reload.mjs
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { root, buildCompiler } from './native.mjs';

if (process.platform === 'win32') {
  console.log('reload: skipped (grail run --reload needs a POSIX host)');
  process.exit(0);
}
const compiler = process.env.GRAIL_COMPILER ?? buildCompiler();
const work = join(root, '.work/reload-tests');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

// The program under edit: a counter that ticks every 20 ms and hands its state over between ticks.
// `{STEP}` is what a tick adds, `{NAME}` names the build in its output, and `{SCHEMA}` its state.
function counter({ name, step, version = 1, reads = '', extra = '', migrate = '' }) {
  return `use reload;
use host;
use fs;

struct World {
    ticks: u64,
    label: string${extra ? ',\n    note: string' : ''}
}
fn save(w: &World, out: &mut reload::Writer) {
    out.u64(w.ticks);
    out.text(&w.label);${extra ? '\n    out.text(&w.note);' : ''}
}
fn load(r: &mut reload::Reader) -> reload::Error!World {
    ticks := r.u64()?;
    label := r.text()?;${extra ? `\n    mut note := "${migrate}".to_string();\n    if r.version() >= 2 {\n        note = r.text()?;\n    }` : ''}
    World { ticks, label${extra ? ', note' : ''} }
}
fn main() {
    mut session := reload::session(reload::schema("counter", ${version})${reads});
    mut world := session.resume(load, save) ?? World { ticks: 0, label: "fresh".to_string()${extra ? ', note: "new".to_string()' : ''} };
    println(f"generation {session.generation()} ${name} resumed at tick {world.ticks}${extra ? ' note {world.note}' : ''}");
    loop {
        world.ticks += ${step};
        host::sleep_ms(20);
        if fs::exists("stop") {
            println(f"${name} stops at tick {world.ticks}");
            return;
        }
        if session.hand_over(&world, save) {
            println(f"${name} handed over at tick {world.ticks}");
            return;
        }
    }
}
`;
}

// One supervised run: its output, read as it arrives, and waits on what it prints.
function supervise(directory, file) {
  const child = spawn(compiler, ['run', '--reload', file], { cwd: directory, env: { ...process.env, GRAIL_HOME: root } });
  const run = { child, out: '', err: '', status: null, waiters: [] };
  const wake = () => {
    for (const w of [...run.waiters]) {
      const text = w.stream === 'out' ? run.out : run.err;
      const match = w.pattern.exec(text.slice(w.from));
      if (match) {
        run.waiters.splice(run.waiters.indexOf(w), 1);
        clearTimeout(w.timer);
        w.resolve(match);
      }
    }
  };
  child.stdout.on('data', chunk => { run.out += chunk; wake(); });
  child.stderr.on('data', chunk => { run.err += chunk; wake(); });
  run.ended = new Promise(resolve => child.on('exit', (code, signal) => { run.status = code ?? 128; resolve(run.status); }));
  return run;
}
function waitFor(run, stream, pattern, from = 0, ms = 60000) {
  return new Promise((resolve, reject) => {
    const w = { stream, pattern, from, resolve };
    w.timer = setTimeout(() => {
      run.waiters.splice(run.waiters.indexOf(w), 1);
      reject(new Error(`reload: timed out waiting for ${pattern} on ${stream}\n--- stdout\n${run.out}\n--- stderr\n${run.err}`));
    }, ms);
    run.waiters.push(w);
    const text = stream === 'out' ? run.out : run.err;
    const match = pattern.exec(text.slice(from));
    if (match) {
      run.waiters.splice(run.waiters.indexOf(w), 1);
      clearTimeout(w.timer);
      resolve(match);
    }
  });
}
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let checks = 0;
function ok(label, condition, detail = '') {
  assert.ok(condition, `reload: ${label} ${detail}`);
  checks += 1;
}

async function stateSurvives() {
  const directory = join(work, 'counter');
  mkdirSync(directory, { recursive: true });
  const file = join(directory, 'counter.grl');
  writeFileSync(file, counter({ name: 'version A', step: 1 }));
  const run = supervise(directory, 'counter.grl');
  try {
    await waitFor(run, 'out', /generation 1 version A resumed at tick 0\n/);
    await pause(400);

    // An edit: the new build takes the running state and goes on from it with its own code.
    writeFileSync(file, counter({ name: 'version B', step: 1000 }));
    const handed = await waitFor(run, 'out', /version A handed over at tick (\d+)/);
    const resumed = await waitFor(run, 'out', /generation 2 version B resumed at tick (\d+)/);
    ok('state survives the edit', handed[1] === resumed[1], `(${handed[1]} handed, ${resumed[1]} resumed)`);
    ok('the old build ticked before the edit', Number(handed[1]) > 0);
    await waitFor(run, 'err', /reload: generation 2 took over: counter 1 \d+ bytes in \d+ ms/);

    // A build that does not compile changes nothing.
    let errAt = run.err.length;
    writeFileSync(file, counter({ name: 'version broken', step: 1 }).replace('fn main() {', 'fn main( {'));
    await waitFor(run, 'err', /reload: the build failed; generation 2 keeps running/, errAt);

    // A new schema version that does not read the old one is refused: the new build never runs its
    // code, and generation 2 keeps running with its state.
    errAt = run.err.length;
    let outAt = run.out.length;
    writeFileSync(file, counter({ name: 'version C', step: 1, version: 2, extra: true }));
    await waitFor(run, 'err', /reload: refused: the snapshot is `counter` version 1, and this build reads version 2 only \(declare `reads_from\(1\)` and migrate in load\); generation 2 keeps running/, errAt);
    ok('a refused build runs none of its code', !run.out.slice(outAt).includes('version C'));
    const before = Number(resumed[1]);

    // The same schema with a migration from version 1 is accepted, and the migrated field is set.
    outAt = run.out.length;
    writeFileSync(file, counter({ name: 'version D', step: 1, version: 2, reads: '.reads_from(1)', extra: true, migrate: 'migrated' }));
    const handedB = await waitFor(run, 'out', /version B handed over at tick (\d+)/, outAt);
    const resumedD = await waitFor(run, 'out', /generation 4 version D resumed at tick (\d+) note migrated/, outAt);
    ok('the refused attempt kept generation 2 running', Number(handedB[1]) > before + 1000, `(${handedB[1]} after ${before})`);
    ok('the migrated state is the handed one', handedB[1] === resumedD[1]);

    outAt = run.out.length;
    writeFileSync(join(directory, 'stop'), '');
    await waitFor(run, 'out', /version D stops at tick (\d+)/, outAt);
    const status = await run.ended;
    ok('the run ends with the worker', status === 0, `(status ${status})\n${run.err}`);
    const left = readdirSync(join(directory, 'target')).filter(name => name.startsWith('reload-'));
    ok('the control directory is removed', left.length === 0, left.join(' '));
  } finally {
    run.child.kill('SIGKILL');
  }
}

async function restartsWithoutSession() {
  const directory = join(work, 'plain');
  mkdirSync(directory, { recursive: true });
  const file = join(directory, 'plain.grl');
  const plain = word => `use host;
use fs;
fn main() {
    println("${word} started");
    while !fs::exists("stop") {
        host::sleep_ms(20);
    }
    println("${word} stops");
}
`;
  writeFileSync(file, plain('first'));
  const run = supervise(directory, 'plain.grl');
  try {
    await waitFor(run, 'out', /first started/);
    writeFileSync(file, plain('second'));
    await waitFor(run, 'err', /reload: generation 1 opened no reload::Session: restarting the program/);
    await waitFor(run, 'out', /second started/);
    ok('a program with no session restarts as the new build', !run.out.includes('first stops'));
    writeFileSync(join(directory, 'stop'), '');
    await waitFor(run, 'out', /second stops/);
    ok('the restarted run ends with its worker', (await run.ended) === 0);
  } finally {
    run.child.kill('SIGKILL');
  }
}

// Generation builds keep driver options, not program arguments or the caller's output path.
function workerArguments() {
  const directory = join(work, 'arguments');
  mkdirSync(directory);
  writeFileSync(join(directory, 'args.grl'), `fn main(arg: &[u8]) -> u64 {
    if arg == "--watch" { return 23; }
    return 1;
}
`);
  const invoke = args => spawnSync(compiler, ['run', '--reload', ...args], {
    cwd: directory, encoding: 'utf8', timeout: 60_000, env: { ...process.env, GRAIL_HOME: root },
  });
  const run = invoke(['--deny-warnings', '-o', 'unchanged', 'args.grl', '--', '--watch']);
  ok('the worker gets arguments after -- and returns its exit code', run.status === 23, run.stdout + run.stderr);
  ok('the supervisor owns the image path', !existsSync(join(directory, 'unchanged')));
  const checked = invoke(['--check', 'args.grl']);
  ok('reload refuses the interpreter', checked.status === 1 && checked.stdout.includes('workers run natively'));
}

workerArguments();
await stateSurvives();
await restartsWithoutSession();
console.log(`reload: ${checks} checks passed`);
