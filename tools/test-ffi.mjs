// Native FFI regressions: `extern "C"` declarations are resolved by the host
// linker against a freestanding C shim, so these tests exercise the real C ABI
// (argument registers, result register, symbol naming) instead of a stub.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { root, hostTarget, targets, targetName, buildCompiler, compileProgram, execute, runner, compilerSources, crossSysroot } from './native.mjs';

const triples = { x86_64: 'x86_64-linux-gnu', aarch64: 'aarch64-linux-gnu', riscv64: 'riscv64-linux-gnu' };
import { fixtures } from './ffi-fixtures.mjs';
// GRAIL_SANITIZE=1 (tools/test-sanitize.mjs): the C shims are built with AddressSanitizer and
// UndefinedBehaviorSanitizer by the host C compiler and the programs link its shared sanitizer
// runtimes, so a shim that reads or writes outside what Grail passed it stops the fixture. Host only.
const sanitize = process.env.GRAIL_SANITIZE === '1';
const sanitizeFlags = ['-fsanitize=address,undefined', '-fno-sanitize-recover=all', '-fno-omit-frame-pointer', '-g'];
const hostCC = process.env.CC ?? 'cc';
const sanitizerRuntimes = sanitize ? ['libasan.so', 'libubsan.so'].map(lib => {
  const found = spawnSync(hostCC, [`-print-file-name=${lib}`], { encoding: 'utf8' }).stdout.trim();
  if (!found || !found.startsWith('/')) throw new Error(`${hostCC} has no ${lib}: install the compiler's sanitizer runtimes`);
  return found;
}) : [];
if (sanitize) {
  // Programs linked against the instrumented shims must never come from (or go to) the shared
  // build store: its key does not cover the shim objects.
  process.env.GRAIL_NO_BUILD_CACHE = '1';
}
const sanitizerEnv = sanitize ? {
  ASAN_OPTIONS: 'halt_on_error=1:abort_on_error=0:detect_leaks=0:verify_asan_link_order=0',
  UBSAN_OPTIONS: 'halt_on_error=1:print_stacktrace=1',
} : {};
// The C compiler and target flags for a shim: clang for every target, or the host compiler with the
// sanitizers when sanitizing.
function shimCompiler(target) {
  if (sanitize) return [hostCC, ...sanitizeFlags];
  return [process.env.GRAIL_ASSEMBLER ?? 'clang', `--target=${triples[target]}`];
}
const selected = sanitize ? [hostTarget] : process.argv[2] ? [targetName(process.argv[2])] : [hostTarget, ...targets.filter(t => t !== hostTarget)];
const compiler = buildCompiler();
const work = join(root, '.work/ffi');
let executed = 0;
let linkedOnly = 0;
let crossCompiled = 0;

function shim(target) {
  const directory = join(work, target);
  mkdirSync(directory, { recursive: true });
  const object = join(directory, 'shim.o');
  const flags = target === 'riscv64' ? ['-march=rv64imafd', '-mabi=lp64d'] : [];
  const [shimCC, ...shimFlags] = shimCompiler(target);
  const result = spawnSync(shimCC, [
    ...shimFlags, ...flags, '-c', '-O1', '-ffreestanding',
    '-fno-stack-protector', '-fno-pic', join(root, 'tests/ffi/shim.c'), '-o', object,
  ], { cwd: root, maxBuffer: 16 * 1024 * 1024, timeout: 900_000 });
  if (result.status !== 0) throw new Error(`shim.c for ${target} failed: ${result.stderr}`);
  if (target === 'x86_64') {
    // The __m256 functions, built for AVX so their vectors travel in ymm registers (vectors256).
    const avx = spawnSync(shimCC, [
      ...shimFlags, '-mavx', '-c', '-O1', '-ffreestanding', '-fno-stack-protector', '-fno-pic',
      join(root, 'tests/ffi/vector_avx_shim.c'), '-o', join(directory, 'shim_avx.o'),
    ], { cwd: root, maxBuffer: 16 * 1024 * 1024, timeout: 900_000 });
    if (avx.status !== 0) throw new Error(`vector_avx_shim.c failed: ${avx.stderr}`);
  }
  return object;
}

function canRun(target) {
  if (target === hostTarget) return true;
  const argv = runner(target);
  return argv.length === 0 ? true : spawnSync('sh', ['-c', `command -v "${argv[0]}" >/dev/null 2>&1 || test -x "${argv[0]}"`]).status === 0;
}

for (const target of selected) {
  const directory = join(work, target);
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(directory, { recursive: true });
  shim(target);
  // Loader fixtures need a real shared object for the target: the host, or a cross target with
  // a glibc sysroot (GRAIL_SYSROOT_<TARGET>), whose loader then runs it under qemu.
  const sysroot = crossSysroot(target);
  if ((target === hostTarget) || sysroot) {
    const cross = sysroot ? [`--target=${triples[target]}`, `--sysroot=${sysroot}`, '-fuse-ld=lld', '-nostdlib',
      ...(target === 'riscv64' ? ['-march=rv64imafd', '-mabi=lp64d'] : [])] : [];
    const [libCC, ...libFlags] = sanitize ? shimCompiler(target) : [process.env.GRAIL_ASSEMBLER ?? 'clang'];
    const library = spawnSync(libCC, [
      ...libFlags, ...cross, '-shared', '-fPIC', '-O1', join(root, 'tests/ffi/dl_shim.c'),
      '-o', join(directory, 'libdlshim.so'),
    ], { cwd: root, maxBuffer: 8 * 1024 * 1024, timeout: 300_000 });
    if (library.status !== 0) throw new Error(`dl_shim.c for ${target} failed: ${library.stderr}`);
    // A libc-linked object for the threads fixture: real errno/pthread headers, no outlined atomics.
    const threadShim = spawnSync(libCC, [
      ...libFlags,
      ...(sysroot ? [`--target=${triples[target]}`, `--sysroot=${sysroot}`] : []),
      ...(target === 'riscv64' ? ['-march=rv64imafd', '-mabi=lp64d'] : []),
      ...(target === 'aarch64' ? ['-mno-outline-atomics'] : []),
      '-c', '-O1', '-fno-pic', join(root, 'tests/ffi/thread_shim.c'), '-o', join(directory, 'thread_shim.o'),
    ], { cwd: root, maxBuffer: 8 * 1024 * 1024, timeout: 300_000 });
    if (threadShim.status !== 0) throw new Error(`thread_shim.c for ${target} failed: ${threadShim.stderr}`);
  }
  for (const { name, stdout, symbols, defines = [], linkNote = '// grail-link: shim.o', hostOnly = false,
    modules = [], signal = null, targets: onlyTargets = null, env = null, extra = [], stderr = null } of fixtures) {
    // A fixture whose shape one target refuses is compiled and executed only where it is valid; the
    // refusal itself is asserted at the end of this file.
    if (onlyTargets && !onlyTargets.includes(target)) continue;
    if (hostOnly && target !== hostTarget && !sysroot) {
      // A host-loader fixture still has to compile for every target; it cannot be
      // linked there because the host's libc and loader are not target libraries.
      const assembly = join(directory, `${name}.s`);
      const built = spawnSync(compiler, [
        '--target', target, assembly,
        join(root, `tests/ffi/${name}.grl`), ...modules.map(m => join(root, m)), ...compilerSources,
      ], { cwd: root, maxBuffer: 16 * 1024 * 1024, timeout: 900_000 });
      assert.equal(built.status, 0, `${target}/${name}: cross compilation failed: ${built.stderr}`);
      const text = readFileSync(assembly, 'utf8');
      for (const symbol of symbols) {
        assert.ok(new RegExp(`(^|\\n)(call|bl) ${symbol}\\n`).test(text), `${target}/${name}: missing call to ${symbol} after cross compilation`);
      }
      crossCompiled++;
      continue;
    }
    // The fixture is copied next to the shim object: `lib "shim.o"` resolves
    // relative to the declaring source, which is the documented rule.
    const source = join(directory, `${name}.grl`);
    copyFileSync(join(root, `tests/ffi/${name}.grl`), source);
    const executable = compileProgram(compiler, [source, ...modules.map(m => join(root, m))], directory, { target, name, extra, linkExtra: sanitizerRuntimes });
    // On the LLVM backend a lifted caller's C call is in the IR module, not the native text.
    const lifted = existsSync(join(directory, `${name}.s.ll`)) ? readFileSync(join(directory, `${name}.s.ll`), 'utf8') : '';
    const assembly = readFileSync(join(directory, `${name}.s`), 'utf8') + lifted.split('\n').filter(l => / call [^@]*@"/.test(l)).map(l => `call ${l.match(/@"([^"]+)"/)[1]}`).join('\n') + '\n';
    const notes = assembly.split('\n').filter(line => line.startsWith('// grail-link: '));
    const expectedNotes = Array.isArray(linkNote) ? linkNote : [linkNote];
    assert.deepEqual(notes, expectedNotes, `${target}/${name}: unexpected link notes ${notes}`);
    for (const symbol of symbols) {
      // x86-64 and RISC-V spell the call `call SYM`; AArch64 lowers it to `bl SYM`.
      assert.ok(new RegExp(`(^|\\n)(call|bl) ${symbol}\\n`).test(assembly), `${target}/${name}: missing unmangled call to ${symbol}`);
    }
    assert.ok(!/f_\d+_ffi_[a-z_]+_c_/.test(assembly), `${target}/${name}: a C symbol was mangled`);
    for (const symbol of defines) {
      assert.ok(new RegExp(`(^|\\n)${symbol}:\\n`).test(assembly), `${target}/${name}: callback symbol ${symbol} was not exported unmangled`);
    }
    const object = readFileSync(`${executable}.o`).toString('latin1');
    for (const symbol of symbols) {
      assert.ok(object.includes(symbol), `${target}/${name}: object does not reference ${symbol}`);
    }
    if (!canRun(target)) {
      linkedOnly++;
      continue;
    }
    const result = execute(executable, [], target, { cwd: directory, ...((env || sanitize) ? { env: { ...process.env, ...sanitizerEnv, ...(env ?? {}) } } : {}) });
    if (signal) {
      // An aborting fixture pins the signal (SIGABRT, not the SIGSEGV a bad unwrap would produce)
      // and whatever ran before it.
      assert.equal(result.signal, signal, `${target}/${name}: expected ${signal}, got ${result.signal} (${result.status})`);
      assert.equal(result.stdout.toString(), stdout, `${target}/${name}: output before the abort`);
      executed++;
      continue;
    }
    assert.equal(result.status, 0, `${target}/${name}: exit ${result.status}: ${result.stderr}`);
    assert.equal(result.stdout.toString(), stdout, `${target}/${name}: calls returned wrong values`);
    if (stderr) {
      const seen = result.stderr.toString().split(stderr).length - 1;
      assert.equal(seen, 1, `${target}/${name}: stderr should say ${JSON.stringify(stderr)} once: ${result.stderr}`);
    }
    executed++;
  }
}
// Windows: byval records, callbacks with stack arguments and record writes, and nested-float
// results execute under Wine as tests/windows-cases.json cases (tools/windows.mjs).

const skipped = linkedOnly ? ` (${linkedOnly} linked but not executed: no cross emulator installed)` : '';
console.log(`ffi${sanitize ? ' (ASan+UBSan shims)' : ''}: ${executed} linked and executed, ${linkedOnly} linked only, ${crossCompiled} cross-compiled only${skipped}`);
// The same fixtures on the LLVM backend (x86-64 host, with --verify-facts): lifted C calls are typed
// per the SysV classification (byval records by eightbyte, MEMORY records `ptr byval`), so every
// shape here is also a check of the lifter's calls. The child run is this file with the backend set.
if (!sanitize && !process.env.GRAIL_BACKEND && hostTarget === 'x86_64' && selected.includes('x86_64')) {
  const leg = spawnSync(process.execPath, [process.argv[1], 'x86_64'], {
    env: { ...process.env, GRAIL_BACKEND: 'llvm', GRAIL_VERIFY_FACTS: '1' }, stdio: 'inherit', timeout: 1_800_000,
  });
  assert.equal(leg.status, 0, 'ffi: the LLVM leg failed');
}
