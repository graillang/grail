// Linux x86-64: bun tests/mir/ffi-handles/check.mjs /path/to/grail [pre-handles-compiler]
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const old = process.argv[3] && resolve(process.argv[3]);
const root = resolve(import.meta.dir, '../../..');
mkdirSync(join(root, '.work'), { recursive: true });
const dir = mkdtempSync(join(root, '.work/ffi-handles-'));
const run = (binary, ...args) => spawnSync(binary, args, {
  cwd: root, encoding: 'utf8', timeout: 30000,
  env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' },
});
function expect(p, status = 0) {
  assert.equal(p.status, status, `${p.error ?? ''}${p.stdout}${p.stderr}`);
  return p.stdout + p.stderr;
}
try {
  expect(run('cc', '-O2', '-Wall', '-Wextra', '-Werror', '-c', join(import.meta.dir, 'shim.c'), '-o', join(dir, 'shim.o')));
  const source = join(dir, 'handles.grl');
  copyFileSync(join(import.meta.dir, 'handles.grl'), source);
  const declarations = readFileSync(source, 'utf8').split('fn close(')[0];
  for (const backend of ['mir-native', 'mir-llvm']) {
    const flag = `--backend=${backend}`;
    const out = join(dir, backend);
    const strict = [flag, '--mir-strict', '--mir-stats', out + '.raw.s'];
    if (old) assert.match(expect(run(old, ...strict, source), 1), /lowered=0 skipped=3\b/);
    assert.match(expect(run(compiler, ...strict, source)), /lowered=3 skipped=0\b/);
    const denied = expect(run(compiler, ...strict, join(import.meta.dir, 'fallback.grl')), 1);
    assert.match(denied, /lowered=1 skipped=3\b/);
    for (const name of ['out', 'wait', 'bare']) assert(denied.includes(`skip f_4_main_${name}:`));
    expect(run(compiler, 'build', flag, '--no-cache', '--dump-mir', '-o', out, source));
    const mir = readFileSync(out + '.s.mir', 'utf8');
    assert.match(mir, /extern fn @shim_destroy\(p0: u64, p1: u64, p2: \*u8\) -> void/);
    assert.match(mir, /: u64 = call @choose_surface\(/);
    assert.equal(mir.match(/call @rt_mir_ffi_enter\(/g).length, 7);
    assert.equal(mir.match(/call @rt_mir_ffi_leave\(/g).length, 7);
    if (backend === 'mir-llvm') {
      const ll = readFileSync(out + '.s.ll', 'utf8');
      assert.match(ll, /call void @shim_destroy\(i64 noundef %v\d+, i64 noundef %v\d+, ptr noundef %v\d+\) nobuiltin/);
    }
    assert.equal(expect(run(out)), '');
    const bad = join(dir, 'invalid.grl');
    for (const [body, message] of [
      ['fn mix(i: Instance, s: Surface) { unsafe { destroy(s, i, CPtr::null()); } }', 'handles of different types do not mix'],
      ['fn make() -> Surface { return 1; }', 'a handle cannot be constructed or converted'],
      ['fn no(i: Instance, s: Surface) { destroy(i, s, CPtr::null()); }', 'error[E0020]: extern C call requires an unsafe block'],
      ['pub extern "C" as "grail_mir_ffi_1" fn nope() {}', 'needs a valid C identifier'],
    ]) {
      writeFileSync(bad, declarations + body + '\nfn main() {}\n');
      const text = expect(run(compiler, flag, out + '.bad.s', bad), 1);
      assert(text.includes(message), text);
      if (old) assert.equal(expect(run(old, flag, out + '.bad.s', bad), 1), text);
    }
    console.log(backend, 'handles: word round-trip, reserved names, fallback and unsafe checks passed');
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
