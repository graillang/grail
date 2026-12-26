// Linux x86-64: bun tests/mir/ffi-args/check.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../../..');
mkdirSync(join(root, '.work'), { recursive: true });
const dir = mkdtempSync(join(root, '.work/ffi-args-'));
const run = (binary, ...args) => spawnSync(binary, args, {
  cwd: root, encoding: 'utf8', timeout: 30000,
  env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' },
});
function ok(p) {
  assert.equal(p.status, 0, `${p.error ?? ''}${p.stdout}${p.stderr}`);
  return p.stdout;
}
try {
  const src = join(dir, 'args.grl');
  copyFileSync(join(import.meta.dir, 'args.grl'), src);
  ok(run('cc', '-O2', '-c', join(import.meta.dir, 'shim.c'), '-o', join(dir, 'shim.o')));
  for (const backend of ['mir-native', 'mir-llvm']) {
    const flags = [`--backend=${backend}`, '--dump-mir', '--mir-stats'];
    const out = join(dir, backend);
    const strict = run(compiler, ...flags, '--mir-strict', out + '.unit.s', src);
    assert.match(ok(strict), /mir-stats: lowered=6 skipped=0\b/);
    ok(run(compiler, 'build', ...flags, '--no-cache', '-o', out, src));
    const mir = readFileSync(out + '.s.mir', 'utf8');
    for (const symbol of ['open', 'write', 'seven', 'load', 'high']) {
      assert.match(mir, new RegExp(`call @rt_mir_ffi_enter\\(\\)\\n.*i32 = call @toy_${symbol}\\(.*\\n.*call @rt_mir_ffi_leave`));
    }
    if (backend === 'mir-llvm') {
      const ll = readFileSync(out + '.s.mir.ll', 'utf8');
      assert.match(ll, /declare i32 @toy_open\(ptr noundef, ptr noundef, ptr noundef, i32 noundef, ptr noundef\)/);
      assert.match(ll, /declare i32 @toy_write\(i64 noundef(?:, ptr noundef){7}\)/);
      assert.match(ll, /call i32 @toy_high\(i32 noundef %v\d+\) nobuiltin/);
    } else {
      const asm = readFileSync(out + '.s.mir.s', 'utf8');
      assert.match(asm, /call toy_write\naddq \$16, %rsp\nmovslq %eax, %rax/);
    }
    assert.equal(ok(run(out)), '');
    const record = join(dir, 'records.grl');
    copyFileSync(join(import.meta.dir, 'records.grl'), record);
    const rec = out + '-record';
    const check = run(compiler, ...flags, '--mir-strict', rec + '.unit.s', record);
    assert.match(ok(check), /mir-stats: lowered=7 skipped=0\b/);
    ok(run(compiler, 'build', ...flags, '--no-cache', '-o', rec, record));
    const rm = readFileSync(rec + '.s.mir', 'utf8');
    for (const sym of ['wider', 'wrong', 'header', 'status', 'fill', 'unsign', 'stack']) {
      assert.match(rm, new RegExp(`call @rt_mir_ffi_enter\\(\\)\\n.*i32 = call @${sym}\\(.*\\n.*call @rt_mir_ffi_leave`));
    }
    if (backend === 'mir-llvm') {
      const ll = readFileSync(rec + '.s.mir.ll', 'utf8');
      assert.match(ll, /declare i32 @fill\(i32 noundef, ptr noundef, ptr noundef\)/);
      assert.match(ll, /declare i32 @stack\((?:i64 noundef, ){6}i32 noundef, ptr noundef\)/);
      assert.match(ll, /call i32 @fill\(.*\) nobuiltin/);
    }
    assert.equal(ok(run(rec)), '');
    const denied = run(compiler, ...flags, '--mir-strict', out + '.neg.s', join(import.meta.dir, 'fallback.grl'));
    assert.equal(denied.status, 1);
    assert.match(denied.stdout, /mir-stats: lowered=1 skipped=7\b/);
    for (const [body, error] of [
      ['unsafe { pair(&mut x, &mut x); } return 0;', /borrow conflicts with active access/],
      ['p := &x; unsafe { toy(&mut x); } return p.a;', /borrow conflicts with active access/],
      ['unsafe { toy(&mut Out { a: 12 }); } return 0;', /out-parameter needs a binding/],
    ]) {
      const bad = join(dir, 'bad.grl');
      writeFileSync(bad, `$c struct Out { a: u64 }\nextern "C" fn toy(x: &mut Out) -> i32;\nextern "C" fn pair(x: &mut Out, y: &mut Out) -> i32;\nfn call() -> u64 { mut x := Out { a: 42 }; ${body} }\nfn main() {}\n`);
      const p = run(compiler, ...flags, out + '.bad.s', bad);
      assert.equal(p.status, 1);
      assert.match(p.stdout + p.stderr, error);
    }
    console.log(`${backend} SysV C arguments ok`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
