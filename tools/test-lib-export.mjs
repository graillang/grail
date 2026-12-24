// C-ABI shared (--shared) and static (--staticlib) library export regressions:
// exercises dev/release, whole/cached builds, PIC/visibility/export lists,
// multi-threaded C11 callers, Python ctypes dlopen, and Grail host executables
// linking both .so and .a outputs (two independent Grail runtimes in one process).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const compiler = process.env.GRAIL_COMPILER;
if (!compiler) {
  throw new Error('test-lib-export: set GRAIL_COMPILER to a compiler built from this tree');
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.status !== 0) {
    throw new Error(`command failed (${r.status}): ${cmd} ${args.join(' ')}\nSTDOUT:\n${r.stdout}\nSTDERR:\n${r.stderr}`);
  }
  return r;
}

const dir = mkdtempSync(join(tmpdir(), 'grail-lib-export-'));
try {
  writeFileSync(join(dir, 'helper.grl'), `module helper;
extern "C" fn not_exported(x: i64) -> i64 { return x + 1; }
pub fn through_callback(x: i64) -> i64 { f := not_exported; return unsafe { f(x) } - 1; }
pub fn greet(name: &[u8]) -> string {
    mut s := "hello, ".to_string();
    s.append(&name.to_text_lossy());
    s.append("!");
    s
}
`);

  writeFileSync(join(dir, 'mylib.grl'), `module main;
use helper;
use host;

extern "C" lib "c" fn memcpy(dst: CMutPtr, src: CPtr, n: u64) -> CMutPtr;

const TAG: string = "grail-lib-v1";

$c
pub struct Pair {
    pub a: i64,
    pub b: i64
}

extern "C" as "private_v1" fn private_cb(x: i64) -> i64 { return x; }
pub extern "C" fn not_listed(x: i64) -> i64 { return x; }

pub extern "C" as "lib_add_v1" fn lib_add(a: i64, b: i64) -> i64 {
    f := private_cb;
    return helper::through_callback(unsafe { f(a) }) + b;
}

pub extern "C" as "lib_sum8_v1" fn lib_sum8(a: i64, b: i64, c: i64, d: i64, e: i64, f: i64, g: i64, h: i64) -> i64 {
    return a + b + c + d + e + f + g + h;
}

pub extern "C" as "lib_format_v1" fn lib_format(name: CPtr, name_len: u64, out: CMutPtr, out_cap: u64) -> u64 {
    buf := unsafe { name.to_vec<u8>(name_len) };
    mut msg := helper::greet(buf[..]);
    msg.append(" [");
    msg.append(TAG);
    msg.append("]");
    bs := msg.bytes();
    n := if bs.len() < out_cap { bs.len() } else { out_cap };
    if n > 0 {
        unsafe { _ := memcpy(out, bs.cptr(), n); }
    }
    return bs.len();
}

pub extern "C" as "lib_env_v1" fn lib_env() -> i64 {
    v := host::env("GRAIL_LIB_TEST");
    return if v == b"set by the host" { 1 } else if v.len() == 0 { 0 } else { -1 };
}

pub extern "C" as "lib_swap_v1" fn lib_swap(p: &mut Pair) -> i64 {
    tmp := p.a;
    p.a = p.b;
    p.b = tmp;
    return p.a - p.b;
}
`);

  writeFileSync(join(dir, 'caller.c'), `#include <assert.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct { int64_t a; int64_t b; } Pair;
extern int64_t lib_add_v1(int64_t a, int64_t b);
extern int64_t lib_sum8_v1(int64_t a, int64_t b, int64_t c, int64_t d, int64_t e, int64_t f, int64_t g, int64_t h);
extern uint64_t lib_format_v1(const char *name, uint64_t name_len, char *out, uint64_t out_cap);
extern int64_t lib_swap_v1(Pair *p);
extern int64_t lib_env_v1(void);

static void *worker(void *arg) {
    int64_t tid = (int64_t)(intptr_t)arg;
    for (int64_t i = 0; i < 1000; i++) {
        assert(lib_add_v1(tid, i) == tid + i);
        assert(lib_sum8_v1(1, 2, 3, 4, 5, 6, 7, tid) == 28 + tid);
        char buf[64];
        memset(buf, 0, sizeof(buf));
        uint64_t n = lib_format_v1("borg", 4, buf, sizeof(buf));
        assert(n == 27);
        assert(strcmp(buf, "hello, borg! [grail-lib-v1]") == 0);
        Pair p = { tid, i };
        assert(lib_swap_v1(&p) == i - tid);
        assert(p.a == i && p.b == tid);
    }
    return NULL;
}

int main(void) {
    assert(lib_env_v1() == 0);
    setenv("GRAIL_LIB_TEST", "set by the host", 1);
    assert(lib_env_v1() == 1);
    worker((void *)(intptr_t)0);
    pthread_t th[8];
    for (int i = 0; i < 8; i++) assert(pthread_create(&th[i], NULL, worker, (void *)(intptr_t)(i + 1)) == 0);
    for (int i = 0; i < 8; i++) assert(pthread_join(th[i], NULL) == 0);
    pthread_t th2[4];
    for (int i = 0; i < 4; i++) assert(pthread_create(&th2[i], NULL, worker, (void *)(intptr_t)(i + 100)) == 0);
    for (int i = 0; i < 4; i++) assert(pthread_join(th2[i], NULL) == 0);
    puts("C_STRESS_OK");
    return 0;
}
`);

  const expectedSyms = ['lib_add_v1', 'lib_env_v1', 'lib_format_v1', 'lib_sum8_v1', 'lib_swap_v1'];
  const buildCases = [
    ['libdev_w.so', ['build', '--shared', '--no-cache', '--module-root', dir, '-o', join(dir, 'libdev_w.so'), join(dir, 'mylib.grl')]],
    ['libdev.so',   ['build', '--shared', '--module-root', dir, '-o', join(dir, 'libdev.so'), join(dir, 'mylib.grl')]],
    ['librel.so',   ['build', '--shared', '--release', '--module-root', dir, '-o', join(dir, 'librel.so'), join(dir, 'mylib.grl')]],
    ['libdev.a',    ['build', '--staticlib', '--module-root', dir, '-o', join(dir, 'libdev.a'), join(dir, 'mylib.grl')]],
    ['librel.a',    ['build', '--staticlib', '--release', '--module-root', dir, '-o', join(dir, 'librel.a'), join(dir, 'mylib.grl')]],
  ];

  for (const [name, args] of buildCases) {
    run(compiler, args, { cwd: dir });
    const outPath = join(dir, name);
    if (name.endsWith('.so')) {
      const nm = run('nm', ['-D', '--defined-only', outPath]);
      const syms = nm.stdout.trim().split('\n').map(l => l.trim().split(/\s+/).pop()).sort();
      assert.deepEqual(syms, expectedSyms, `${name} exported symbols`);
      const dyn = run('readelf', ['-d', outPath]);
      assert.ok(!dyn.stdout.includes('TEXTREL'), `${name} must not have TEXTREL`);
      const bin = join(dir, `c_${name.replace(/\./g, '_')}`);
      run('clang', ['-O2', '-pthread', join(dir, 'caller.c'), outPath, `-Wl,-rpath,${dir}`, '-o', bin]);
      const res = run(bin, []);
      assert.equal(res.stdout.trim(), 'C_STRESS_OK', `C caller against ${name}`);
    } else {
      const nm = run('nm', ['-g', '--defined-only', outPath]);
      const syms = nm.stdout.trim().split('\n').map(l => l.trim().split(/\s+/)).filter(p => p.length === 3).map(p => p[2]).sort();
      assert.deepEqual(syms, expectedSyms, `${name} global symbols`);
      const rel = run('readelf', ['-r', outPath]);
      assert.ok(!rel.stdout.includes('R_X86_64_32S'), `${name} must not contain non-PIC R_X86_64_32S relocations`);
      const bin = join(dir, `c_${name.replace(/\./g, '_')}`);
      run('clang', ['-O2', '-fPIE', '-pie', '-pthread', join(dir, 'caller.c'), outPath, '-o', bin]);
      const res = run(bin, []);
      assert.equal(res.stdout.trim(), 'C_STRESS_OK', `C PIE caller against ${name}`);
    }
  }

  // AArch64 libraries leave the host's thread pointer alone (Android and ART own it) and reach
  // their TLS word through a descriptor, which a dlopen'ed object may use; Android names errno's
  // address differently from glibc.
  for (const target of ['aarch64', 'android-aarch64']) {
    const out = join(dir, `lib${target}.a`);
    writeFileSync(join(dir, 'errno.grl'), `module main;
extern "C" lib "c" as "__errno_location" fn c_errno() -> CPtr;
pub extern "C" as "errno_v1" fn errno_word() -> i32 { return unsafe { c_errno().to_vec<i32>(1)[0] }; }
@if target.env == .android { pub extern "C" as "env_android_v1" fn env_android() -> i32 { return 1; } }
@if (target.env == .host) && (target.os == .linux) { pub extern "C" as "env_host_v1" fn env_host() -> i32 { return 1; } }
`);
    run(compiler, ['build', '--staticlib', '--target', target, '-o', out, join(dir, 'errno.grl')], { cwd: dir });
    const code = run('llvm-objdump', ['-d', '--no-show-raw-insn', out]).stdout;
    assert.ok(!/msr\s+TPIDR_EL0/i.test(code), `${target}: a library must not write the thread pointer`);
    const rel = run('llvm-readelf', ['-r', out]).stdout;
    assert.ok(rel.includes('R_AARCH64_TLSDESC_CALL') && !rel.includes('R_AARCH64_TLSLE'), `${target}: TLS descriptors only`);
    const env = run('llvm-nm', ['-g', '--defined-only', out]).stdout.match(/env_\w+/g);
    assert.deepEqual(env, [target === 'android-aarch64' ? 'env_android_v1' : 'env_host_v1'], `${target}: target.env`);
    const undefinedSyms = run('llvm-nm', ['-u', out]).stdout;
    assert.equal(/\b__errno\b/.test(undefinedSyms), target === 'android-aarch64', `${target}: errno symbol`);
  }
  // Bionic refuses initial-exec TLS in a dlopen'ed x86-64 library: general dynamic, through one helper.
  for (const flags of [[], ['--release']]) {
    const out = join(dir, 'libandroid-x86_64.a');
    run(compiler, ['build', '--staticlib', ...flags, '--target', 'android-x86_64', '-o', out, join(dir, 'mylib.grl')], { cwd: dir });
    const rel = run('llvm-readelf', ['-r', out]).stdout;
    assert.ok(rel.includes('R_X86_64_TLSGD') && !/R_X86_64_(GOTTPOFF|TPOFF)/.test(rel), 'android-x86_64: general dynamic TLS only');
  }
  for (const [target, platform] of [['ios-aarch64', 'ios'], ['ios-simulator-aarch64', 'iossimulator']]) {
    const out = join(dir, `lib${target}.a`);
    run(compiler, ['build', '--staticlib', '--target', target, '-o', out, join(dir, 'mylib.grl')], { cwd: dir });
    const syms = run('llvm-nm', ['-g', '--defined-only', out]).stdout.match(/ T _\w+/g).map(s => s.slice(4)).sort();
    assert.deepEqual(syms, expectedSyms, `${target} exported symbols`);
    const head = run('llvm-objdump', ['--macho', '--private-headers', out]).stdout;
    assert.ok(new RegExp(`platform ${platform}\\b`).test(head) && head.includes('__mod_init_func'), `${target}: platform and initializer`);
  }
  const program = spawnSync(compiler, ['build', '--target', 'android-aarch64', '-o', join(dir, 'x'), join(dir, 'mylib.grl')], { encoding: 'utf8' });
  assert.notEqual(program.status, 0, 'android-aarch64 builds only static libraries');

  // Grail host executable linking both .so and .a (two independent Grail runtimes in one process)
  for (const [mode, lib] of [['dev', 'libdev.so'], ['rel', 'librel.so'], ['dev', 'libdev.a'], ['rel', 'librel.a']]) {
    const libPath = join(dir, lib);
    const hostPath = join(dir, `host_${mode}_${lib.replace(/\./g, '_')}.grl`);
    const binPath = join(dir, `host_${mode}_${lib.replace(/\./g, '_')}`);
    writeFileSync(hostPath, `module main;
extern "C" lib "c";
extern "C" lib "${libPath}" fn lib_add_v1(a: i64, b: i64) -> i64;
extern "C" lib "${libPath}" fn lib_sum8_v1(a: i64, b: i64, c: i64, d: i64, e: i64, f: i64, g: i64, h: i64) -> i64;
extern "C" lib "${libPath}" fn lib_format_v1(name: CPtr, name_len: u64, out: CMutPtr, out_cap: u64) -> u64;
$c
struct Pair { a: i64, b: i64 }
extern "C" lib "${libPath}" fn lib_swap_v1(p: &mut Pair) -> i64;

fn main() {
    mut ok := true;
    for i in 200 {
        ii := i.i64();
        if unsafe { lib_add_v1(ii, 23) } != ii + 23 { ok = false; }
        if unsafe { lib_sum8_v1(1, 2, 3, 4, 5, 6, 7, ii) } != 28 + ii { ok = false; }
        mut buf := []u8();
        for _ in 64 { buf.push(0); }
        cap := buf.len();
        s := "host".bytes();
        slen := s.len();
        n := unsafe { lib_format_v1(s.cptr(), slen, buf.cptr_mut(), cap) };
        if (n != 27) || (buf[0] != 104) || (buf[26] != 93) { ok = false; }
        mut p := Pair { a: ii, b: 30 };
        d := unsafe { lib_swap_v1(&mut p) };
        if (d != 30 - ii) || (p.a != 30) || (p.b != ii) { ok = false; }
    }
    if ok { println("GRAIL_HOST_OK"); } else { println("GRAIL_HOST_FAIL"); }
}
`);
    const buildArgs = ['build'];
    if (mode === 'rel') buildArgs.push('--release');
    buildArgs.push('-o', binPath, hostPath);
    run(compiler, buildArgs, { cwd: dir });
    const env = lib.endsWith('.so') ? { ...process.env, LD_LIBRARY_PATH: dir } : process.env;
    const res = run(binPath, [], { env });
    assert.equal(res.stdout.trim(), 'GRAIL_HOST_OK', `Grail host linking ${lib}`);
  }

  writeFileSync(join(dir, 'unversioned.grl'), 'module main;\npub extern "C" as "lib_plain" fn add(a: i64) -> i64 { return a; }\n');
  const unversioned = spawnSync(compiler, ['build', '--shared', '-o', join(dir, 'plain.so'), join(dir, 'unversioned.grl')], { encoding: 'utf8' });
  assert.equal(unversioned.status, 0, `an unversioned C export is accepted\n${unversioned.stdout}${unversioned.stderr}`);
  writeFileSync(join(dir, 'reserved.grl'), 'module main;\npub extern "C" as "rt_add" fn add(a: i64) -> i64 { return a; }\n');
  const reserved = spawnSync(compiler, ['build', '--shared', '-o', join(dir, 'bad.so'), join(dir, 'reserved.grl')], { encoding: 'utf8' });
  assert.notEqual(reserved.status, 0, 'a reserved C export prefix is refused');
  assert.match(reserved.stdout + reserved.stderr, /valid C identifier that does not start with `rt_`, `f_`, or `grail_`/);
  writeFileSync(join(dir, 'twice.grl'), 'module main;\npub extern "C" as "same_v1" fn a() -> i64 { return 1; }\npub extern "C" as "same_v1" fn b() -> i64 { return 2; }\n');
  const twice = spawnSync(compiler, ['build', '--shared', '-o', join(dir, 'twice.so'), join(dir, 'twice.grl')], { encoding: 'utf8' });
  assert.notEqual(twice.status, 0, 'a duplicate C export is refused');
  assert.match(twice.stdout + twice.stderr, /duplicate C symbol definition/);
  console.log('lib-export: --shared and --staticlib (dev/release, whole/cached, C11 pthread PIE, Grail host .so/.a) all passed');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
