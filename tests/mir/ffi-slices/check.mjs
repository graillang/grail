// Linux x86-64: bun tests/mir/ffi-slices/check.mjs /path/to/grail [pre-slices-compiler]
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const old = process.argv[3] && resolve(process.argv[3]);
const root = resolve(import.meta.dir, '../../..');
mkdirSync(join(root, '.work'), { recursive: true });
const dir = mkdtempSync(join(root, '.work/ffi-slices-'));
const run = (binary, ...args) => spawnSync(binary, args, {
  cwd: root, encoding: 'utf8', timeout: 30000,
  env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' },
});
function expect(p, status = 0) {
  assert.equal(p.status, status, `${p.error ?? ''}${p.stdout}${p.stderr}`);
  return p.stdout + p.stderr;
}
try {
  expect(run('cc', '-O2', '-c', join(import.meta.dir, 'shim.c'), '-o', join(dir, 'shim.o')));
  for (const name of ['views', 'commit', 'fallback']) {
    const source = join(dir, name + '.grl');
    copyFileSync(join(import.meta.dir, name + '.grl'), source);
    const ref = join(dir, name + '-legacy');
    expect(run(old || compiler, 'build', '--no-cache', '-o', ref, source));
    const oracle = expect(run(ref));
    for (const backend of ['mir-native', 'mir-llvm']) {
      const flags = [`--backend=${backend}`, '--dump-mir', '--mir-stats'];
      const out = join(dir, backend + '-' + name);
      if (old && name === 'views') {
        const before = run(old, ...flags, '--mir-strict', out + '.old.s', source);
        assert.match(expect(before, 1), /mir-stats: lowered=1 skipped=3\b/);
      }
      const strict = run(compiler, ...flags, '--mir-strict', out + '.unit.s', source);
      if (name === 'views') assert.match(expect(strict), /mir-stats: lowered=4 skipped=0\b/);
      else if (name === 'commit') assert.match(expect(strict), /mir-stats: lowered=2 skipped=0\b/);
      else assert.match(expect(strict, 1), /mir-stats: lowered=1 skipped=3\b/);
      expect(run(compiler, 'build', ...flags, '--no-cache', '-o', out, source));
      const mir = readFileSync(out + '.s.mir', 'utf8');
      if (name === 'fallback') {
        for (const fn of ['tight', 'aligned', 'call']) assert(mir.includes(`\nextern fn @f_4_main_${fn}(`));
      } else if (name === 'commit') {
        assert.match(mir, /\nfn @f_4_main_put_data\(/);
        assert.match(mir, /call @rt_mir_ffi_enter\(\)\n.*i32 = call @toy_commit\(%\d+(?:, %\d+){10}\)\n.*call @rt_mir_ffi_leave/);
        if (backend === 'mir-llvm') {
          const ll = readFileSync(out + '.s.mir.ll', 'utf8');
          assert.match(ll, /declare i32 @toy_commit\(i64 noundef(?:, ptr noundef){6}, i64 noundef, ptr noundef, i64 noundef, ptr noundef\)/);
          assert.match(ll, /call i32 @toy_commit\(.*\) nobuiltin/);
        }
      } else {
        for (const [sym, arity] of [['read', 5], ['put', 11], ['split', 7]]) {
          const call = mir.match(new RegExp(`call @rt_mir_ffi_enter\\(\\)\\n.*call @toy_${sym}\\((.*)\\)\\n.*call @rt_mir_ffi_leave`));
          assert.equal(call?.[1].split(', ').length, arity, sym);
        }
        if (backend === 'mir-llvm') {
          const ll = readFileSync(out + '.s.mir.ll', 'utf8');
          assert.match(ll, /declare i32 @toy_read\(i64 noundef, ptr noundef, ptr noundef, i64 noundef, ptr noundef\)/);
          assert.match(ll, /declare i32 @toy_put\(i64 noundef(?:, ptr noundef){6}, i64 noundef, ptr noundef, i64 noundef, ptr noundef\)/);
          assert.match(ll, /call i32 @toy_put\(.*\) nobuiltin/);
        }
      }
      assert.equal(expect(run(out)), oracle);
      console.log(`${backend} ${name} ok`);
    }
  }
  const invalid = join(dir, 'invalid.grl');
  for (const [src, error] of [
    ['extern "C" fn mix(a: &mut [u8], b: &[u8]) -> i32;\nfn main() { mut xs := []u8[1, 2]; unsafe { mix(&mut xs[..], &xs[..]); } }', 'error[E0008]: borrow conflicts with active access'],
    ['extern "C" fn fill(a: &mut [u8]) -> i32;\nfn calc(v: &[u8]) -> i32 { unsafe { fill(v) } }\nfn main() {}', 'error[E0004]: type mismatch'],
    ['extern "C" fn sum(a: &[u8]) -> i32;\nfn calc(v: &[u8]) -> i32 { sum(v) }\nfn main() {}', 'error[E0020]: extern C call requires an unsafe block'],
    ['extern "C" fn text(a: &str) -> i32;\nfn main() {}', 'error: `&str` cannot cross an extern "C" boundary'],
    ['extern "C" fn sum(a: &[u8]) -> i32;\n$no_block fn calc(a: &[u8]) -> i32 { unsafe { sum(a) } }\nfn main() {}', 'error[E6221]: `$no_block` function `calc` can block: it makes a call the compiler cannot follow (the target is `sum`, a C function not declared `$no_block`)'],
  ]) {
    writeFileSync(invalid, src + '\n');
    const check = (cc, ...flags) => expect(run(cc, ...flags, join(dir, 'invalid.s'), invalid), 1);
    const diag = check(old || compiler);
    assert.equal(diag.split('\n')[0], error);
    for (const b of ['mir-native', 'mir-llvm']) assert.equal(check(compiler, `--backend=${b}`), diag);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
