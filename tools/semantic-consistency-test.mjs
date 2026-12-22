// Cross-boundary semantic consistency matrix (M9):
// Verifies that core Grail language rules agree across:
//   1. Contexts (typed init, assignment, arg, return, condition, assert, match guard, for-count, const)
//   2. CTFE (@(...)/const) vs runtime evaluation
//   3. Call boundaries (free fn, method, generic, indirect fn/Fn)
//   4. Commands & oracles (grail check, build, run, run --check interpreter)
//   5. Source vs .iface separate compilation & iface diff (--declared-only)
//   6. Backends (native vs LLVM)
//   7. Build profiles (default vs --release checked arithmetic)
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const grail = buildCompiler();
const work = mkdtempSync(join(root, '.work/semantic-matrix-'));
const cacheDir = join(work, 'cache');
const env = { ...process.env, GRAIL_HOME: root, GRAIL_CACHE_DIR: cacheDir };
let checks = 0;

function runGrail(args, cwd = work, extraEnv = {}) {
  return spawnSync(grail, args, { cwd, encoding: 'utf8', env: { ...env, ...extraEnv }, timeout: 180_000 });
}

function writeProg(name, src) {
  const dir = join(work, name);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'main.grl');
  writeFileSync(file, src);
  return { dir, file };
}

function expectReject(name, src, needle, extraArgs = []) {
  const { file } = writeProg(name, src);
  const r = runGrail(['check', '--no-cache', ...extraArgs, file]);
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  assert.notEqual(r.status, 0, `${name}: expected rejection, got status 0\n${out}`);
  assert.ok(out.includes(needle), `${name}: expected diagnostic containing ${JSON.stringify(needle)}, got:\n${out}`);
  checks++;
}

function expectParityRun(name, src, expectedStdout, { checkInterp = false, releaseCheck = false } = {}) {
  const { dir, file } = writeProg(name, src);
  const ck = runGrail(['check', '--no-cache', file], dir);
  assert.equal(ck.status, 0, `${name} check failed:\n${ck.stdout}${ck.stderr}`);
  const nat = runGrail(['run', '--no-cache', file], dir);
  assert.equal(nat.status, 0, `${name} native run failed:\n${nat.stdout}${nat.stderr}`);
  assert.equal(nat.stdout, expectedStdout, `${name} native stdout mismatch`);
  const llvmBin = join(dir, 'llvm_out');
  const lb = runGrail(['build', '--no-cache', '--backend=mir-llvm', '-o', llvmBin, file], dir);
  assert.equal(lb.status, 0, `${name} LLVM build failed:\n${lb.stdout}${lb.stderr}`);
  const lr = spawnSync(llvmBin, [], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
  assert.equal(lr.status, 0, `${name} LLVM run failed:\n${lr.stdout}${lr.stderr}`);
  assert.equal(lr.stdout, expectedStdout, `${name} LLVM stdout mismatch`);
  if (checkInterp) {
    const ic = runGrail(['run', '--check', file], dir);
    assert.equal(ic.status, 0, `${name} --check failed:\n${ic.stdout}${ic.stderr}`);
    assert.equal(ic.stdout, expectedStdout, `${name} --check stdout mismatch`);
  }
  if (releaseCheck) {
    const relBin = join(dir, 'rel_out');
    const rb = runGrail(['build', '--no-cache', '--release', '-o', relBin, file], dir);
    assert.equal(rb.status, 0, `${name} release build failed:\n${rb.stdout}${rb.stderr}`);
    const rr = spawnSync(relBin, [], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
    assert.equal(rr.status, 0, `${name} release run failed:\n${rr.stdout}${rr.stderr}`);
    assert.equal(rr.stdout, expectedStdout, `${name} release stdout mismatch`);
  }
  checks++;
}

try {
  // === 1. Strict bool across every expression & statement context ===
  expectReject('bool-local', 'fn main() { x: u64 = true; println(f"{x}"); }\n', 'expected `u64`, found `bool`');
  expectReject('bool-assign', 'fn main() { mut x: u64 = 0; x = true; println(f"{x}"); }\n', 'expected `u64`, found `bool`');
  expectReject('bool-arg', 'fn f(x: u64) -> u64 { x }\nfn main() { println(f"{f(true)}"); }\n', 'expected `u64`, found `bool`');
  expectReject('bool-ret', 'fn f() -> u64 { return true; }\nfn main() { println(f"{f()}"); }\n', 'expected `u64`, found `bool`');
  expectReject('bool-and-rt', 'fn main() { if 1 && 2 { println(f"{1}"); } }\n', '&& and || need bool operands');
  expectReject('bool-and-ct', 'const X: bool = 1 && 2;\nfn main() { println(f"{X}"); }\n', 'need bool');
  expectReject('bool-assert', 'fn main() { assert(1); }\n', 'a condition must be a bool');
  expectReject('bool-guard', 'fn main() { match 1 { x if x => println(f"{x}"), _ => {} } }\n', 'match guard must be a bool');
  expectReject('bool-for', 'fn main() { for i in true { println(f"{i}"); } }\n', 'expected `u64`, found `bool`');

  // === 2. CTFE vs Runtime expression parity (**, -a**b, short-circuit &&/||, << shifts, float statics) ===
  expectReject('pow-removed-rt', 'fn main() { x: i64 = -2 ** 2; println(f"{x}"); }\n', 'the `**` operator was removed');
  expectReject('pow-removed-ct', 'const X: i64 = -2 ** 2;\nfn main() { println(f"{X}"); }\n', 'the `**` operator was removed');
  expectParityRun('ctfe-rt-parity', `
const P1: u64 = 2.pow(3.pow(2).u32());
const P2: i64 = (-2).pow(3);
const P3: i64 = -(2.pow(2));
const SC1: bool = false && (1 / 0 == 0);
const SC2: bool = true || (1 / 0 == 0);
const SH1: u8 = 1u8 << 7;
static SF32: f32 = 1.5;
static SF64: f64 = 2.25;
fn main() {
    a: u64 = 2; b: u64 = 3; c: u64 = 2;
    d: i64 = -2; e: i64 = 3; f: i64 = 2;
    mut z: u64 = 0;
    rt_sc1 := false && (1 / z == 0);
    rt_sc2 := true || (1 / z == 0);
    s8: u8 = 1u8 << 7;
    assert(P1 == a.pow(b.pow(c.u32()).u32()));
    assert(P2 == d.pow(e.u32()));
    assert(P3 == -(f.pow(2)));
    assert(SC1 == rt_sc1);
    assert(SC2 == rt_sc2);
    assert(SH1 == s8);
    println(f"{P1} {P2} {P3} {s8.u64()} {SF32} {SF64}");
}
`, '512 -8 -4 128 1.5 2.25\n', { checkInterp: true, releaseCheck: true });

  // === 3. Contract & refinement uniformity across free fn, method, generic, indirect, and flags ===
  expectReject('strict-free-const', 'fn f(n: u64 requires n > 0) -> u64 { n }\nfn main() { println(f"{f(0)}"); }\n', 'refinement', ['--strict-refinements']);
  expectReject('strict-free-dyn', 'fn f(n: u64 requires n > 0) -> u64 { n }\nfn call(n: u64) -> u64 { f(n) }\nfn main() { println(f"{call(1)}"); }\n', 'refinement', ['--strict-refinements']);
  expectReject('strict-method-const', 'struct S { v: u64 }\nimpl S { fn check(&self, n: u64 requires n > 0) -> u64 { self.v + n } }\nfn main() { s := S { v: 1 }; println(f"{s.check(0)}"); }\n', 'refinement', ['--strict-refinements']);
  expectReject('strict-method-dyn', 'struct S { v: u64 }\nimpl S { fn check(&self, n: u64 requires n > 0) -> u64 { self.v + n } }\nfn call(s: &S, n: u64) -> u64 { s.check(n) }\nfn main() { s := S { v: 1 }; println(f"{call(&s, 1)}"); }\n', 'refinement', ['--strict-refinements']);
  expectReject('strict-generic', 'fn g<T>(x: T, n: u64 requires n > 0) -> u64 { n }\nfn main() { println(f"{g<u64>(1, 0)}"); }\n', 'refinement', ['--strict-refinements']);
  expectReject('strict-indirect', 'fn f(n: u64 requires n > 0) -> u64 { n }\nfn main() { cb := f; println(f"{cb(1)}"); }\n', 'cannot convert refined function', ['--strict-refinements']);
  expectReject('strict-pool-method', 'use pool;\nfn main() { mut d := []u64[1, 2]; d.par_chunks_mut(0, |b: u64, s: &mut [u64]| { s[0] = b; }); }\n', 'refinement', ['--strict-refinements']);
  expectReject('strict-assume-conflict', 'fn main() {}\n', 'strict-refinements', ['--strict-refinements', '--contracts=assume']);
  expectReject('strict-off-conflict', 'fn main() {}\n', 'strict-refinements', ['--strict-refinements', '--contracts=off']);
  expectReject('pred-impure-len', 'struct Bad { v: u64 }\nimpl Bad { fn len(&self) -> u64 { println("side"); self.v } }\nfn f(b: &Bad requires b.len() > 0) -> u64 { 1 }\nfn main() { b := Bad { v: 1 }; println(f"{f(&b)}"); }\n', 'refinement');

  // === 4. Generic E!T (E == T) + zero-copy Chars<a> + iter_mut + bump::Region across native/LLVM/--check ===
  expectParityRun('m9-generic-narrow-payload-and-signed-rem', `
fn map_narrow_err<E>(x: E!u64, f: fn(E) -> i64) -> i64 {
    match x {
        Ok(v) => v.i64(),
        Err(e) => f(e),
    }
}
fn from_u8(x: u8) -> i64 { x.i64() }
fn from_i8(x: i8) -> i64 { x.i64() }
fn id_i8(x: i8) -> i8 { x }
fn main() {
    a: u8!u64 = 9.u8();
    b: i8!u64 = -5.i8();
    println(f"{map_narrow_err(a, from_u8)}");
    println(f"{map_narrow_err(b, from_i8)}");
    println(f"{id_i8(-128i8) % id_i8(-1i8)}");
}
`, '9\n-5\n0\n', { checkInterp: true, releaseCheck: true });

  expectParityRun('m6-m7-parity', `
use strings;
use iter;
use bump;

fn wrap<E, T>(x: T) -> E!T { x }
fn fail_of<E, T>(e: E) -> E!T { e }
fn inspect<E, T>(r: E!T) -> u64 {
    match r {
        Ok(_) => 10,
        Err(_) => 20,
    }
}
$no_alloc fn count_chars(s: &str) -> u64 {
    mut n: u64 = 0;
    for _ in s.chars() { n += 1; }
    n
}
fn main() {
    r1: u64!u64 = wrap<u64, u64>(7);
    r2: u64!u64 = fail_of<u64, u64>(9);
    mut xs := []u64[1, 2, 3];
    for p in xs.iter_mut() { p.* = p.* * 10; }
    mut reg := bump::Region::new(256);
    s := reg.try_alloc_str("aé👋").expect("bump str");
    println(f"{inspect(r1)} {inspect(r2)} {xs[2]} {count_chars(s)}");
}
`, '10 20 30 3\n', { checkInterp: true, releaseCheck: true });

  // === 5. check vs build agreement on book/examples/utf8.grl & authority.grl ===
  for (const ex of ['book/examples/utf8.grl', 'book/examples/authority.grl']) {
    const ck = runGrail(['check', ex], root);
    assert.equal(ck.status, 0, `${ex} check failed:\n${ck.stdout}${ck.stderr}`);
    const outBin = join(work, ex.replace(/[^a-z0-9]/gi, '_'));
    const bd = runGrail(['build', ex, '-o', outBin], root);
    assert.equal(bd.status, 0, `${ex} build failed:\n${bd.stdout}${bd.stderr}`);
    checks++;
  }

  // === 6. Debug vs Release checked overflow parity + --overflow=wrap refusal ===
  {
    const { dir, file } = writeProg('overflow-parity', 'fn add8(a: u8, b: u8) -> u8 { a + b }\nfn main() { println(f"{add8(250, 10).u64()}"); }\n');
    const dbgBin = join(dir, 'dbg');
    const relBin = join(dir, 'rel');
    assert.equal(runGrail(['build', '--no-cache', '-o', dbgBin, file], dir).status, 0);
    assert.equal(runGrail(['build', '--no-cache', '--release', '-o', relBin, file], dir).status, 0);
    const rd = spawnSync(dbgBin, [], { cwd: dir, encoding: 'utf8' });
    const rr = spawnSync(relBin, [], { cwd: dir, encoding: 'utf8' });
    assert.notEqual(rd.status, 0, 'debug overflow must trap');
    assert.notEqual(rr.status, 0, 'release overflow must trap');
    const wrap = runGrail(['check', '--overflow=wrap', file], dir);
    assert.notEqual(wrap.status, 0, '--overflow=wrap must be refused');
    assert.ok(`${wrap.stdout}${wrap.stderr}`.includes('E6133'), wrap.stdout + wrap.stderr);
    checks++;
  }

  // === 7. Source vs .iface separate compilation parity (generic E!T + ops::Eq + Chars<a> + $non_exhaustive) ===
  {
    const sdir = join(work, 'iface-parity');
    const ldir = join(sdir, 'dep');
    const adir = join(sdir, 'app');
    const idir = join(sdir, 'ifaces');
    mkdirSync(ldir, { recursive: true });
    mkdirSync(adir, { recursive: true });
    mkdirSync(idir, { recursive: true });
    writeFileSync(join(ldir, 'libmod.grl'), `module libmod;
use ops;
use strings;
$derive(Eq) pub struct Pair { pub a: u64, pub b: u64 }
$non_exhaustive pub enum Status { Ok, Busy }
pub fn make_ok<E, T>(x: T) -> E!T { x }
pub fn chars_len(s: &str) -> u64 { s.chars().count() }
`);
    writeFileSync(join(adir, 'app.grl'), `use libmod;
use ops;
fn main() {
    p1 := libmod::Pair { a: 1, b: 2 };
    p2 := libmod::Pair { a: 1, b: 2 };
    r: u64!u64 = libmod::make_ok<u64, u64>(5);
    v := match r { Ok(n) => n, Err(_) => 0 };
    println(f"{p1 == p2} {v} {libmod::chars_len("aé👋")}");
}
`);
    const rSrc = runGrail(['run', '--no-cache', '--module-root', ldir, join(adir, 'app.grl')], adir);
    assert.equal(rSrc.status, 0, `iface-parity source failed:\n${rSrc.stdout}${rSrc.stderr}`);
    assert.equal(rSrc.stdout, 'true 5 3\n');
    const emitIf = runGrail(['check', '--no-cache', '--interface', idir, '--module-root', ldir, join(adir, 'app.grl')], adir);
    assert.equal(emitIf.status, 0, `iface emit failed:\n${emitIf.stdout}${emitIf.stderr}`);
    const verIf = runGrail(['check', '--no-cache', '--interface', idir, '--verify', '--module-root', ldir, join(adir, 'app.grl')], adir);
    assert.equal(verIf.status, 0, `iface verify failed:\n${verIf.stdout}${verIf.stderr}`);
    const rSep = runGrail(['run', '--no-cache', '--interface', idir, '--module-root', ldir, join(adir, 'app.grl')], adir);
    assert.equal(rSep.status, 0, `iface-parity separate failed:\n${rSep.stdout}${rSep.stderr}`);
    assert.equal(rSep.stdout, rSrc.stdout);
    writeFileSync(join(adir, 'bad_ne.grl'), 'use libmod;\nfn main() { mut n: u64 = 0; @for _ in variants(libmod::Status) { n += 1; } println(f"{n}"); }\n');
    for (const extra of [[], ['--interface', idir]]) {
      const rBad = runGrail(['check', '--no-cache', ...extra, '--module-root', ldir, join(adir, 'bad_ne.grl')], adir);
      assert.notEqual(rBad.status, 0, `external reflection on $non_exhaustive enum must be rejected (${extra.join(' ')})`);
      assert.ok(`${rBad.stdout}${rBad.stderr}`.includes('non_exhaustive'), rBad.stdout + rBad.stderr);
    }
    const diffSelf = runGrail(['iface', 'diff', join(idir, 'libmod.iface'), join(idir, 'libmod.iface'), '--declared-only'], adir);
    assert.equal(diffSelf.status, 0, `iface diff --declared-only failed:\n${diffSelf.stdout}${diffSelf.stderr}`);
    checks++;
  }

  console.log(`semantic-consistency-matrix: ${checks} cross-boundary checks passed (contexts, CTFE/rt, call boundaries, check/build/run/--check, source/.iface, native/LLVM, debug/release)`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
