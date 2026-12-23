// `grail test --reuse` (docs/design/edit-receipts.md, "Test reuse"): a passing, closed test is not
// run again while its program's definition keys, flags and toolchain hold.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const grail = buildCompiler();
const dir = mkdtempSync(join(root, '.work/test-reuse-'));
const env = { ...process.env, GRAIL_HOME: root, GRAIL_CACHE_DIR: join(dir, 'store') };
const UTIL = 'module util;\npub fn twice(x: u64) -> u64 { x * 2 }\n';
function run(extra = []) {
  const r = spawnSync(grail, ['test', '--reuse', '--json', ...extra], { cwd: dir, env, encoding: 'utf8' });
  const events = r.stdout.trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(e => e.event === 'case');
  return { status: r.status, by: Object.fromEntries(events.map(e => [e.id, e.evidence])), out: r.stdout + r.stderr };
}
let checks = 0;
try {
  mkdirSync(join(dir, 'src'));
  mkdirSync(join(dir, 'tests'));
  writeFileSync(join(dir, 'grail.toml'), '[package]\nname = "reuse"\nversion = "0.1.0"\n');
  writeFileSync(join(dir, 'src/main.grl'), 'use util;\nfn main() { println(f"{util::twice(1)}"); }\n');
  writeFileSync(join(dir, 'src/util.grl'), UTIL);
  writeFileSync(join(dir, 'tests/closed.grl'), 'use util;\nfn main() { if util::twice(21) != 42 { host::exit(1); } }\n');
  writeFileSync(join(dir, 'tests/open.grl'), 'fn main() { if host::env("HOME").len() > 100000 { host::exit(1); } }\n');
  const first = run();
  assert.equal(first.status, 0, first.out);
  assert.deepEqual(first.by, { 'tests/closed.grl': 'executed:passed', 'tests/open.grl': 'executed:passed' }, first.out);
  const second = run();
  assert.deepEqual(second.by, { 'tests/closed.grl': 'reused:passed', 'tests/open.grl': 'executed:passed' }, 'a closed pass is reused, a test with host inputs runs again');
  checks += 2;
  // A comment changes no definition key.
  writeFileSync(join(dir, 'src/util.grl'), '// doubling\n' + UTIL);
  assert.equal(run().by['tests/closed.grl'], 'reused:passed', 'a comment keeps the record');
  // A body edit the test reads runs it again; a failure is reported and never filed.
  writeFileSync(join(dir, 'src/util.grl'), UTIL.replace('x * 2', 'x * 3'));
  const broken = run();
  assert.equal(broken.status, 1);
  assert.equal(broken.by['tests/closed.grl'], 'executed:failed', broken.out);
  assert.equal(run().by['tests/closed.grl'], 'executed:failed', 'a failure is never reused');
  checks += 3;
  // Undo returns to the filed program.
  writeFileSync(join(dir, 'src/util.grl'), UTIL);
  assert.equal(run().by['tests/closed.grl'], 'reused:passed', 'undo reuses the original pass');
  // Different build flags are a different program.
  assert.equal(run(['--no-debug-info']).by['tests/closed.grl'], 'executed:passed', 'flags are in the key');
  // Without --reuse everything runs.
  const plain = spawnSync(grail, ['test', '--json'], { cwd: dir, env, encoding: 'utf8' });
  assert.ok(plain.stdout.includes('"evidence":"executed:passed"') && !plain.stdout.includes('reused'), plain.stdout);
  checks += 3;

  // B0.2: compiler-computed `--report reuse` rejects every unsound source of non-determinism or
  // external state (C calls even when marked `$no_host`/`$deterministic`, fn pointers in structs,
  // task races, `dyn` dispatch, `static` reads, `Atomic`, `Drop` side effects) while still reusing
  // genuinely pure deterministic tests (including vecs, strings, assert, and println).
  const pureFile = join(dir, 'tests/pure_vec.grl');
  writeFileSync(
    pureFile,
    'use util;\nfn main() {\n    mut xs := []u64[1, 2, 3];\n    xs.push(util::twice(2));\n    assert(xs.len() == 4);\n    println(f"sum={xs[0] + xs[3]}");\n}\n'
  );
  const checkPure = spawnSync(grail, ['check', '--report', 'reuse', pureFile], { cwd: dir, env, encoding: 'utf8' });
  assert.equal(checkPure.status, 0, checkPure.stdout + checkPure.stderr);
  assert.equal(checkPure.stdout, 'reuse: allow\n', checkPure.stdout + checkPure.stderr);
  assert.equal(run(['tests/pure_vec.grl']).by['tests/pure_vec.grl'], 'executed:passed');
  assert.equal(run(['tests/pure_vec.grl']).by['tests/pure_vec.grl'], 'reused:passed', 'pure vec/string/assert/println test reuses cleanly');
  checks += 3;

  // 1a & 1b: C file-check tests (both plain extern "C" and `$no_host $deterministic extern "C"`).
  const flagPath = join(dir, 'c_flag.txt');
  writeFileSync(flagPath, 'ok');
  const cPlain = join(dir, 'tests/impure_c.grl');
  writeFileSync(
    cPlain,
    `extern "C" lib "c" fn access(p: CStr, mode: i32) -> i32;\nfn main() {\n    rc := unsafe { access("${flagPath}\\0".cstr(), 0) };\n    if rc != 0 { host::exit(1); }\n}\n`
  );
  const cClaimed = join(dir, 'tests/impure_c_claimed.grl');
  writeFileSync(
    cClaimed,
    `$no_host $deterministic extern "C" lib "c" fn access(p: CStr, mode: i32) -> i32;\nfn main() {\n    rc := unsafe { access("${flagPath}\\0".cstr(), 0) };\n    if rc != 0 { host::exit(1); }\n}\n`
  );
  for (const [id, file] of [['tests/impure_c.grl', cPlain], ['tests/impure_c_claimed.grl', cClaimed]]) {
    const rep = spawnSync(grail, ['check', '--report', 'reuse', file], { cwd: dir, env, encoding: 'utf8' });
    assert.equal(rep.status, 0, rep.stdout + rep.stderr);
    assert.match(rep.stdout, /^reuse: deny /, `${id}: must deny reuse: ${rep.stdout}`);
    assert.equal(run([id]).by[id], 'executed:passed');
    assert.equal(run([id]).by[id], 'executed:passed', `${id}: C call must never be reused`);
    checks += 2;
  }
  // Removing the external file must immediately cause both C tests to fail under `--reuse`!
  rmSync(flagPath);
  for (const id of ['tests/impure_c.grl', 'tests/impure_c_claimed.grl']) {
    const r = run([id]);
    assert.equal(r.status, 1, `${id}: deleting external file must fail`);
    assert.equal(r.by[id], 'executed:failed', `${id}: deleting external file must report executed:failed`);
    checks += 1;
  }

  // 2: Function pointer stored in a struct reaching the host.
  const fnPtr = join(dir, 'tests/impure_fnptr.grl');
  writeFileSync(
    fnPtr,
    'fn probe() -> u64 { host::env("HOME").len() }\nstruct Holder { f: fn() -> u64 }\nfn main() {\n    h := Holder { f: probe };\n    if (h.f)() > 1000000 { host::exit(1); }\n}\n'
  );
  // 3: Concurrent task scope (flaky race class).
  const taskRace = join(dir, 'tests/impure_task.grl');
  writeFileSync(
    taskRace,
    'use sync;\nfn main() {\n    v := Mutex::new(0);\n    task_scope(|s| {\n        s.spawn([&v] || { v.lock(|x| { x.* = 1; }); });\n        s.spawn([&v] || { v.lock(|x| { x.* = 2; }); });\n    });\n    got := v.lock(|x| x.*);\n    if (got != 1) && (got != 2) { host::exit(1); }\n}\n'
  );
  // 4: `dyn` interface dispatch.
  const dynCall = join(dir, 'tests/impure_dyn.grl');
  writeFileSync(
    dynCall,
    'interface Probe { fn run(&self) -> u64; }\nstruct P { x: u64 }\nimpl Probe for P { fn run(&self) -> u64 { self.x } }\nfn invoke(p: &dyn Probe) -> u64 { p.run() }\nfn main() {\n    b: Box<dyn Probe> = Box::new(P { x: 1 });\n    if invoke(&b) != 1 { host::exit(1); }\n}\n'
  );
  // 5: `static` read.
  const staticRead = join(dir, 'tests/impure_static.grl');
  writeFileSync(
    staticRead,
    'static LIMIT: u64 = 10;\nfn main() {\n    if LIMIT != 10 { host::exit(1); }\n}\n'
  );
  // 6: `Atomic` access.
  const atomicUse = join(dir, 'tests/impure_atomic.grl');
  writeFileSync(
    atomicUse,
    'fn main() {\n    a := Atomic::new(7);\n    if a.load() != 7 { host::exit(1); }\n}\n'
  );
  // 7: Side effect hidden inside a `Drop` impl.
  const dropHost = join(dir, 'tests/impure_drop.grl');
  writeFileSync(
    dropHost,
    'struct Guard { x: u64 }\nimpl Drop for Guard { fn drop(&mut self) { _ := host::env("HOME"); } }\nfn main() {\n    _g := Guard { x: 1 };\n}\n'
  );

  for (const [id, file] of [
    ['tests/impure_fnptr.grl', fnPtr],
    ['tests/impure_task.grl', taskRace],
    ['tests/impure_dyn.grl', dynCall],
    ['tests/impure_static.grl', staticRead],
    ['tests/impure_atomic.grl', atomicUse],
    ['tests/impure_drop.grl', dropHost],
  ]) {
    const rep = spawnSync(grail, ['check', '--report', 'reuse', file], { cwd: dir, env, encoding: 'utf8' });
    assert.equal(rep.status, 0, `${id} --report reuse failed:\n${rep.stdout}${rep.stderr}`);
    assert.match(rep.stdout, /^reuse: deny /, `${id}: must deny reuse: ${rep.stdout}`);
    const r1 = run([id]);
    assert.equal(r1.status, 0, `${id} run 1:\n${r1.out}`);
    assert.equal(r1.by[id], 'executed:passed', `${id} run 1`);
    const r2 = run([id]);
    assert.equal(r2.status, 0, `${id} run 2:\n${r2.out}`);
    assert.equal(r2.by[id], 'executed:passed', `${id} run 2: must NEVER reuse impure/non-deterministic test`);
    checks += 2;
  }

  // 8: `grail edit` inherits compiler-computed reuse and never reuses an impure test.
  writeFileSync(flagPath, 'ok');
  writeFileSync(
    cClaimed,
    `use util;\n$no_host $deterministic extern "C" lib "c" fn access(p: CStr, mode: i32) -> i32;\nfn main() {\n    mut rc: i32 = 0;\n    unsafe { rc = access("${flagPath}\\0".cstr(), 0); }\n    if (util::twice(1) != 2) || (rc != 0) { host::exit(1); }\n}\n`
  );
  const listed = spawnSync(grail, ['edit', '--module-root', 'src', 'src/main.grl'], { cwd: dir, env, encoding: 'utf8' });
  assert.equal(listed.status, 0, listed.stdout + listed.stderr);
  const llines = listed.stdout.trim().split('\n');
  const baseRoot = llines.find(l => l.startsWith('root ')).split(' ')[1];
  const utilFileVer = llines.find(l => l.startsWith('file src/util.grl ')).split(' ')[2];
  const twiceKey = llines.find(l => l.includes(' fn util::twice ')).split(' ')[1];
  writeFileSync(join(dir, 'new_twice.txt'), 'pub fn twice(x: u64) -> u64 { x + x }');
  const editArgs = ['edit', '--module-root', 'src', 'src/main.grl', '--base', baseRoot, '--decl', twiceKey, '--version', utilFileVer, '--with', 'new_twice.txt', '--test', 'tests/impure_c_claimed.grl', '--dry-run'];
  const e1 = spawnSync(grail, editArgs, { cwd: dir, env, encoding: 'utf8' });
  assert.equal(e1.status, 0, e1.stdout + e1.stderr);
  assert.ok(e1.stdout.includes('test tests/impure_c_claimed.grl executed:passed'), e1.stdout);
  const e2 = spawnSync(grail, editArgs, { cwd: dir, env, encoding: 'utf8' });
  assert.equal(e2.status, 0, e2.stdout + e2.stderr);
  assert.ok(e2.stdout.includes('test tests/impure_c_claimed.grl executed:passed'), 'grail edit must never reuse a C-calling test: ' + e2.stdout);
  checks += 2;

  console.log(`test-reuse: ${checks} checks passed`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
