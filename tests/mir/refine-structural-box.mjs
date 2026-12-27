import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const compiler = process.argv[2] || process.env.GRAIL_COMPILER;
assert.ok(compiler, 'pass compiler path as argv[2] or GRAIL_COMPILER');

const dir = mkdtempSync(join(tmpdir(), 'grail-mir-rsb-'));
try {
  const okSrc = join(dir, 'ok.grl');
  writeFileSync(okSrc, `$derive(Eq, Ord)
struct Pair { a: i64, b: u64 }

$derive(Eq, Ord)
enum Tag {
    Empty,
    Num(i64),
}

fn check_pos(x: u64) -> u64 requires x > 0 {
    return x + 1;
}

fn test_structural() -> u64 {
    v1 := []u64[1, 2, 3];
    v2 := []u64[1, 2, 3];
    v3 := []u64[1, 2, 4];
    if !(v1 == v2) { return 1; }
    if v1 == v3 { return 2; }
    if !(v1 < v3) { return 3; }
    if v3 < v1 { return 4; }

    a1 := [1i64, -5i64, 3i64];
    a2 := [1i64, -2i64, 0i64];
    if !(a1 < a2) { return 5; }
    if a2 < a1 { return 6; }

    p1 := Pair { a: -10, b: 2 };
    p2 := Pair { a: -10, b: 5 };
    p3 := Pair { a: 1, b: 0 };
    if !(p1 < p2) { return 7; }
    if !(p2 < p3) { return 8; }
    if p3 < p1 { return 9; }

    o0: i64? = None;
    o1: i64? = Some(-3);
    o2: i64? = Some(2);
    if !(o0 < o1) { return 10; }
    if !(o1 < o2) { return 11; }
    if o2 < o0 { return 12; }

    e0 := Tag::Empty;
    e1 := Tag::Num(-4);
    e2 := Tag::Num(7);
    if !(e0 < e1) { return 13; }
    if !(e1 < e2) { return 14; }
    if e2 < e0 { return 15; }

    b := Box::new(42u64);
    if b.into_inner() != 42 { return 16; }
    return 0;
}

fn main() -> u64 {
    r := test_structural();
    if r != 0 { return r; }
    if check_pos(5) != 6 { return 17; }
    return 0;
}
`);

  const failSrc = join(dir, 'refine_fail.grl');
  writeFileSync(failSrc, `fn use_pos(x: u64) -> u64 requires x > 0 { return x; }
fn make_zero() -> u64 { return 0; }
fn main() -> u64 {
    return use_pos(make_zero());
}
`);

  for (const backend of ['mir-native', 'mir-llvm']) {
    const okBin = join(dir, `ok_${backend}`);
    const res = spawnSync(compiler, ['build', '--no-cache', `--backend=${backend}`, '--mir-stats', okSrc, '-o', okBin], {
      encoding: 'utf8',
    });
    assert.equal(res.status, 0, `${backend} ok build failed: ${res.stdout}${res.stderr}`);
    assert.doesNotMatch(res.stdout + res.stderr, /skip f_4_main_(test_structural|check_pos|main):/, `${backend} must lower main/test_structural/check_pos`);
    execFileSync(okBin, [], { encoding: 'utf8' });

    const failBin = join(dir, `fail_${backend}`);
    const fres = spawnSync(compiler, ['build', '--no-cache', `--backend=${backend}`, failSrc, '-o', failBin], {
      encoding: 'utf8',
    });
    assert.equal(fres.status, 0, `${backend} fail build failed: ${fres.stdout}${fres.stderr}`);
    const run = spawnSync(failBin, [], { encoding: 'utf8' });
    assert.notEqual(run.status, 0, `${backend} refine failure must abort`);
    assert.match(run.stderr, /refinement violated: x > 0/, `${backend} refine stderr mismatch: ${run.stderr}`);
  }

  // mir-llvm --debug must emit valid !DILocation metadata with zero LLVM invalid-debug-info warnings.
  const dbgBin = join(dir, 'dbg_mir_llvm');
  const dbg = spawnSync(compiler, ['build', '--no-cache', '--backend=mir-llvm', '--debug', '--emit-ir', okSrc, '-o', dbgBin], {
    encoding: 'utf8',
  });
  assert.equal(dbg.status, 0, `mir-llvm --debug failed: ${dbg.stdout}${dbg.stderr}`);
  assert.doesNotMatch(dbg.stdout + dbg.stderr, /ignoring invalid debug info|must have a !dbg location/, `invalid debug info: ${dbg.stderr}`);
  const ir = readFileSync(`${dbgBin}.s.ll`, 'utf8');
  assert.match(ir, /!DILocation\(/, 'expected !DILocation metadata in --debug IR');
  execFileSync(dbgBin, [], { encoding: 'utf8' });

  // Non-debug --dump-mir must not emit bogus <none> file entries.
  const dumpBin = join(dir, 'nodbg');
  const dump = spawnSync(compiler, ['build', '--no-cache', '--backend=mir-native', '--dump-mir', okSrc, '-o', dumpBin], {
    encoding: 'utf8',
  });
  assert.equal(dump.status, 0, `dump-mir failed: ${dump.stdout}${dump.stderr}`);
  assert.doesNotMatch(dump.stdout + dump.stderr, /; file \d+ 3c6e6f6e653e/, 'must not emit <none> file entry');

  console.log('mir-native and mir-llvm refine/structural/Box/debug checks passed');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
