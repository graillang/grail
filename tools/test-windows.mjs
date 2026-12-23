// Cross-build regression checks for the Windows x86-64 backend. Static checks always run and
// inspect the emitted assembly, the COFF object and the PE image; when Wine is installed the same
// cases also execute, so the Windows OS layer is covered by real stdout and exit codes.
import { assertNoDuplicateKeys } from './case-keys.mjs';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { command, compileProgram as compileElf, execute, root } from './native.mjs';
import { compileProgram, headers, inspectImage, inspectObject, inspectRelocations, inspectUnwind, kernel32, linked, rawSection, runtimeImports, windowsAarch64, windowsTarget } from './windows.mjs';

const elfTarget = 'x86_64';
// The library, as the native corpus and `grail build` find it.
const moduleRoot = ['--module-root', join(root, 'lib')];

// Win32 entry points that take an ANSI path, an ANSI command line or an ANSI environment block.
// The platform layer converts UTF-8 to UTF-16 at the FFI boundary instead, so none of these may
// appear in a Grail image; the list is the audit, and it is checked against every case's object.
const ansiImports = [
  'CreateFileA', 'CreateDirectoryA', 'RemoveDirectoryA', 'DeleteFileA', 'MoveFileA',
  'CopyFileA', 'GetFileAttributesA', 'GetFileAttributesExA', 'FindFirstFileA', 'FindNextFileA',
  'GetCurrentDirectoryA', 'GetModuleFileNameA', 'GetFullPathNameA', 'GetTempPathA',
  'CreateProcessA', 'GetCommandLineA', 'GetEnvironmentStringsA', 'GetEnvironmentVariableA',
  'SetCurrentDirectoryA', 'GetStartupInfoA', 'SetFileAttributesA', 'GetLongPathNameA',
  'GetShortPathNameA', 'SearchPathA', 'LoadLibraryA', 'SetEnvironmentVariableA',
  'MoveFileExA', 'CreateSymbolicLinkA',
];

function importSlots(object) {
  // `__imp_` slots stay undefined in the object; the short import library defines them.
  return inspectObject(object).split('\n')
    .filter(line => /^\s+Name: __imp_/.test(line))
    .map(line => line.trim().split(' ')[1]);
}

function wineAvailable() {
  const probe = spawnSync(process.env.GRAIL_WINE ?? 'wine', ['--version'], { timeout: 60_000 });
  return probe.status === 0 ? (process.env.GRAIL_WINE ?? 'wine') : null;
}

function winePrefix() {
  // A repository-local prefix keeps the suite reproducible and never touches the user's Wine.
  return process.env.WINEPREFIX ?? join(root, '.work/wine-prefix');
}

function runWine(wine, executable, args, cwd, extra = {}) {
  return spawnSync(wine, [executable, ...args], {
    cwd,
    timeout: 300_000,
    maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, WINEPREFIX: winePrefix(), WINEDEBUG: '-all', ...extra },
  });
}

// The runtime's own Win32 declarations (`extern "C" lib "kernel32"` in compiler/os-windows.grl)
// must match the table the suite checks import slots against: a symbol added to one and not the
// other either fails to link or silently leaves a slot unchecked.
function runtimeDeclarations() {
  const source = readFileSync(join(root, 'compiler/os-windows.grl'), 'utf8');
  return [...source.matchAll(/^extern "C" lib "([^"]+)" fn (\w+)/gm)].map(([, library, name]) => ({ library, name }));
}

// The compiler's import table and the generated library must stay in step.
function compilerImports() {
  const source = readFileSync(join(root, 'compiler/native.grl'), 'utf8');
  const table = source.slice(source.indexOf('fn win32_arity'), source.indexOf('fn raw_arguments'));
  return [...table.matchAll(/same\(name,\s*"([A-Za-z0-9_]+)"\)/g)].map(m => m[1]).sort();
}

export async function check(compiler) {
  const declared = compilerImports();
  assert.deepEqual(declared, [...kernel32].sort(), 'compiler Win32 import table and kernel32.lib disagree');
  // Fiber entry points are the green-task switch on Windows; the runtime declares them itself.
  const runtimeDeclared = runtimeDeclarations();
  for (const { library, name } of runtimeDeclared) {
    const table = runtimeImports[/\.dll$/i.test(library) ? library : `${library}.dll`] ?? [];
    assert.ok(table.includes(name), `os-windows.grl declares ${name} but windows.mjs does not list it`);
  }
  for (const name of Object.values(runtimeImports).flat()) {
    assert.ok(runtimeDeclared.some(d => d.name === name), `windows.mjs lists runtime import ${name} that os-windows.grl does not declare`);
  }
  assertNoDuplicateKeys(join(root, 'tests/windows-cases.json'));
  const cases = JSON.parse(readFileSync(join(root, 'tests/windows-cases.json'), 'utf8'));
  const work = join(root, '.work/windows-tests');
  const wine = wineAvailable();
  let passed = 0;
  let executed = 0;

  // GRAIL_TEST_FILTER (a regex over case names) runs a subset, as the native corpus engine does.
  const filter = process.env.GRAIL_TEST_FILTER ? new RegExp(process.env.GRAIL_TEST_FILTER) : null;
  for (const test of cases) {
    if (filter && !filter.test(test.name)) continue;
    const directory = join(work, test.name);
    rmSync(directory, { recursive: true, force: true });
    mkdirSync(directory, { recursive: true });
    let inputs = test.file ? [test.file] : null;
    if (!inputs) {
      const input = join(directory, 'input.grl');
      writeFileSync(input, test.source);
      inputs = [input];
    }
    for (const library of test.libs ?? []) inputs.push(join(root, library));
    const built = compileProgram(compiler, inputs, directory, {
      name: test.name,
      shims: test.shim ? [test.shim[windowsTarget]] : [],
      extra: [...moduleRoot, ...(test.flags ?? [])],
    });
    const assembly = readFileSync(built.assembly, 'utf8');

    // Source-level evidence: COFF directives only, no ELF-only directives or Linux entry.
    assert.ok(assembly.includes('.globl grail_entry\ngrail_entry:'), `${test.name}: missing PE entry`);
    const entrySymbol = test.entry ?? 'f_4_main_main';
    assert.match(assembly, new RegExp(`^\\.def ${entrySymbol}\\n\\.scl 2\\n\\.type 32\\n\\.endef$`, 'm'), `${test.name}: missing COFF function directive`);
    assert.ok(!assembly.includes(',@function'), `${test.name}: ELF symbol type leaked into COFF output`);
    assert.ok(!assembly.includes('.note.GNU-stack'), `${test.name}: ELF note section leaked into COFF output`);
    assert.ok(!assembly.includes('\n_start:'), `${test.name}: Linux entry point emitted for PE target`);
    assert.ok(assembly.includes('call *__imp_ExitProcess(%rip)'), `${test.name}: process exit is not an IAT call`);
    if (test.entry) {
      assert.ok(assembly.includes('rt_win_thread_start:'), `${test.name}: missing Win64 thread bridge`);
      assert.ok(assembly.includes('call rt_win_thread_clone'), `${test.name}: thread spawn does not use the OS layer`);
    }

    // Object-level evidence: a real x86-64 COFF object with the entry symbol and import slots.
    const object = inspectObject(built.object);
    assert.match(object, /Format: COFF-x86-64/, `${test.name}: object is not COFF x86-64`);
    assert.match(object, /Machine: IMAGE_FILE_MACHINE_AMD64 \(0x8664\)/, `${test.name}: wrong COFF machine`);
    assert.match(object, /Name: grail_entry\n\s+Value: \d+\n\s+Section: \.text/, `${test.name}: grail_entry is not defined in .text`);
    for (const symbol of importSlots(built.object)) {
      assert.ok(linked.includes(symbol.replace('__imp_', '')), `${test.name}: no short import for ${symbol}`);
    }

    // Unwind evidence: every .def function carries .seh_* directives and the object has records.
    assert.equal((assembly.match(/^\.seh_proc /gm) ?? []).length, (assembly.match(/^\.def /gm) ?? []).length,
      `${test.name}: not every function has an unwind prologue`);
    for (const match of assembly.matchAll(/^\.seh_stackalloc (\d+)$/gm)) {
      const size = Number(match[1]);
      assert.ok(size > 0 && size % 8 === 0, `${test.name}: invalid stack allocation ${size}`);
    }
    assert.match(inspectUnwind(built.object), /RuntimeFunction/, `${test.name}: object has no .pdata records`);

    // Image-level evidence: PE32+, console subsystem, kernel32 imports, entry point mapping.
    const image = headers(built.executable);
    assert.match(inspectImage(built.executable), /Name: kernel32\.dll/, `${test.name}: kernel32 import descriptor missing`);
    assert.match(image, /Magic\s+020b\t\(PE32\+\)/, `${test.name}: not a PE32+ image`);
    assert.match(image, /Subsystem\s+00000003\t\(Windows CUI\)/, `${test.name}: not a console image`);
    const pdata = image.match(/Entry 3 ([0-9a-f]+) ([0-9a-f]+)\s+Exception Directory \[\.pdata\]/);
    assert.ok(pdata, `${test.name}: image has no .pdata directory`);
    assert.ok(Number.parseInt(pdata[1], 16) !== 0 && Number.parseInt(pdata[2], 16) !== 0,
      `${test.name}: empty .pdata directory`);
    const entry = image.match(/AddressOfEntryPoint\s+([0-9a-f]+)/)[1];
    assert.notEqual(Number.parseInt(entry, 16), 0, `${test.name}: image has no entry point`);
    const imported = [...inspectImage(built.executable).matchAll(/^\s+Symbol: (\S+)/gm)].map(m => m[1]);
    // The runtime's own Win32 calls: the console is set to UTF-8 at startup and the working
    // directory is published as PWD, which is what a diagnostic path is trimmed with. Every path
    // entry point is the wide one, and no ANSI entry point is reachable from a Grail image: the
    // assertion below fails the build if one ever comes back.
    for (const name of ['SetConsoleOutputCP', 'SetConsoleCP', 'GetCurrentDirectoryW']) {
      assert.ok(imported.includes(name), `${test.name}: expected ${name} in the import table`);
    }
    for (const name of ['ExitProcess', 'WriteFile', 'GetCommandLineW', 'CreateFileW']) {
      if (test.name === 'hello' || test.name === 'file-write-read') {
        assert.ok(imported.includes(name), `${test.name}: expected ${name} in the import table`);
      }
    }
    // The object, not just this image: an ANSI entry point would mangle any path outside the system
    // code page, so one reaching the import table at all is a regression.
    for (const slot of importSlots(built.object)) {
      assert.ok(!ansiImports.includes(slot.replace('__imp_', '')),
        `${test.name}: ANSI Win32 entry point ${slot} must not be imported (use the -W form)`);
    }
    if (test.entry) {
      for (const name of ['CreateThread', 'WaitForSingleObject', 'WaitOnAddress', 'WakeByAddressSingle']) {
        assert.ok(imported.includes(name), `${test.name}: expected ${name} in the import table`);
      }
    }
    // A task case must link the green switch (fibers) and its worker threads.
    if (test.tasks) {
      for (const name of ['CreateFiberEx', 'SwitchToFiber', 'DeleteFiber', 'ConvertThreadToFiber', 'CreateThread']) {
        assert.ok(imported.includes(name), `${test.name}: task case does not link ${name}`);
      }
    }

    // A case that pins behaviour the Wine build of Windows cannot deliver still proves its
    // static half (it links what it names) but is not executed here; it runs on a real Windows
    // host. The only such case is the fiber stack overflow below.
    if (wine && !test.noWineRun) {
      // A case may ask to run in a subdirectory, which is how a non-ASCII working directory is
      // exercised: the platform layer has to publish it as UTF-8 PWD from GetCurrentDirectoryW.
      const runDirectory = test.cwd ? join(directory, test.cwd) : directory;
      if (test.cwd) mkdirSync(runDirectory, { recursive: true });
      const run = runWine(wine, built.executable, test.args ?? [], runDirectory, test.env ?? {});
      assert.equal(run.status, test.status ?? 0, `${test.name}: wine exit ${run.status}: ${run.stderr}`);
      assert.equal(run.stdout.toString(), test.stdout, `${test.name}: wine stdout`);
      // A program that aborts leaves a message and a backtrace on stderr: one substring carried
      // `stderrCount` times (once by default), or a list each carried once, as the native suite
      // pins it.
      if (test.stderr !== undefined) {
        const errors = run.stderr.toString();
        for (const pin of [test.stderr].flat()) {
          const wanted = Array.isArray(test.stderr) ? 1 : (test.stderrCount ?? 1);
          const occurrences = errors.split(pin).length - 1;
          assert.equal(occurrences, wanted, `${test.name}: expected ${wanted} x ${JSON.stringify(pin)} in ${JSON.stringify(errors)}`);
        }
      }
      executed++;
    }
    passed++;
    console.log(`windows-x86_64 ${test.name}: COFF object + PE image verified (entry RVA 0x${entry})${test.noWineRun ? ', static only' : (wine ? ', executed' : '')}`);
  }

  // windows-aarch64: PE/COFF for ARM64. There is no ARM64 Windows runner on this host, so these
  // cases are validated statically: assembly shape, COFF machine, relocations and the image.
  const armCases = ['hello', 'integer-print', 'file-write-read', 'argument-list', 'com-interop', 'ffi-call-abi', 'thread-join', 'thread-join-handles', 'ffi-call-records', 'command-with-env', 'runtime-error-backtrace', 'win-unicode-paths'];
  for (const name of armCases) {
    const test = cases.find(c => c.name === name);
    const directory = join(work, `arm64-${name}`);
    rmSync(directory, { recursive: true, force: true });
    mkdirSync(directory, { recursive: true });
    let inputs;
    if (test.file) inputs = [test.file];
    else {
      const input = join(directory, 'input.grl');
      writeFileSync(input, test.source);
      inputs = [input];
    }
    for (const library of test.libs ?? []) inputs.push(join(root, library));
    const built = compileProgram(compiler, inputs, directory, {
      name,
      target: windowsAarch64,
      shims: test.shim ? [test.shim[windowsAarch64]] : [],
    });
    const assembly = readFileSync(built.assembly, 'utf8');
    if (name === 'thread-join') {
      // The ARM64 CreateThread bridge exists, is published by the entry, and is a framed call.
      assert.match(assembly, /^rt_win_thread_start:\n/m, `${name}/${windowsAarch64}: no thread bridge`);
      assert.match(assembly, /rt_win_thread_start[\s\S]*bl rt_win_thread_main/, `${name}/${windowsAarch64}: bridge does not call the thread main`);
      assert.match(assembly, /adrp? x9,rt_win_thread_start|rt_win_thread_start@PAGE|:lo12:rt_win_thread_start/, `${name}/${windowsAarch64}: entry does not publish the bridge`);
    }
    if (name === 'ffi-call-abi') {
      // AAPCS64 for direct extern calls: floats in d/s registers, an f32 as its raw binary32 word,
      // stack arguments.
      for (const needle of ['fmov d1,x9', 'fmov s1,w9', 'fmov x9,d0', 'sub sp,sp,#', 'str x9,[sp,#', 'sxtw x9,w9'])
        assert.ok(assembly.includes(needle), `${name}/${windowsAarch64}: missing ${needle}`);
    }

    // ARM64 instructions and PE import sequences, with no x86 or ELF spelling left behind.
    assert.ok(assembly.includes('.globl grail_entry\ngrail_entry:'), `${name}/${windowsAarch64}: missing PE entry`);
    const armEntry = test.entry ?? 'f_4_main_main';
    assert.match(assembly, new RegExp(`^\\.def ${armEntry}$`, 'm'), `${name}/${windowsAarch64}: missing COFF function record`);
    assert.ok(assembly.includes('adrp x16,__imp_ExitProcess'), `${name}/${windowsAarch64}: exit is not an IAT load`);
    assert.ok(assembly.includes('ldr x16,[x16,:lo12:__imp_ExitProcess]'), `${name}/${windowsAarch64}: IAT load is not page-relative`);
    assert.ok(assembly.includes('blr x16'), `${name}/${windowsAarch64}: import is not an indirect call`);
    assert.ok(!assembly.includes('pushq '), `${name}/${windowsAarch64}: x86 instruction leaked into ARM64 output`);
    assert.ok(!assembly.includes(',@function'), `${name}/${windowsAarch64}: ELF symbol type leaked`);
    assert.ok(!assembly.includes('.note.GNU-stack'), `${name}/${windowsAarch64}: ELF note section leaked`);
    assert.ok(!assembly.includes('\n_start:'), `${name}/${windowsAarch64}: Linux entry point emitted`);

    if (test.com) {
      assert.ok(assembly.includes('bl grail_com_make_object'), `${name}/${windowsAarch64}: shim is not called directly`);
      assert.ok(assembly.includes('mov x16,x9\nblr x16'), `${name}/${windowsAarch64}: vtable call does not branch to the loaded pointer`);
      assert.ok(assembly.includes('blr x16'), `${name}/${windowsAarch64}: vtable call is not indirect`);
    }
    const object = inspectObject(built.object);
    assert.match(object, /Format: COFF-ARM64/, `${name}/${windowsAarch64}: object is not COFF ARM64`);
    assert.match(object, /Machine: IMAGE_FILE_MACHINE_ARM64 \(0xAA64\)/, `${name}/${windowsAarch64}: wrong COFF machine`);
    assert.match(object, /Name: grail_entry\n\s+Value: \d+\n\s+Section: \.text/, `${name}/${windowsAarch64}: grail_entry is not in .text`);
    for (const symbol of importSlots(built.object)) {
      assert.ok(linked.includes(symbol.replace('__imp_', '')), `${name}/${windowsAarch64}: no short import for ${symbol}`);
    }
    // Unwind evidence: one .xdata record per function, with the frame size the compiler set.
    const defs = (assembly.match(/^\.def /gm) ?? []).length;
    // The frame-constant table: one `.set .F<unit>_<n>,<size>` per function, in emission order. The
    // unit prefix keeps two units' frame constants apart (separate compilation), so a frame
    // constant is not a bare `.F<n>` and a pattern that assumes one matches nothing at all.
    const frames = [...assembly.matchAll(/^\.set \.F\w+,(\d+)$/gm)].map(m => Number(m[1]));
    const records = inspectUnwind(built.object).split('RuntimeFunction {').slice(1);
    assert.equal(records.length, defs, `${name}/${windowsAarch64}: ${records.length} records for ${defs} functions`);
    // Every function's record states the frame its own constant holds: the ARM64 prologue allocates
    // `movz/movk x10,#.F<n>` then `sub sp,sp,x10`, and the unwind pass writes that same number as
    // `.seh_stackalloc`, so record i and table entry i must agree one-to-one. A missing table would
    // silently drop the comparison, so its absence is a failure, not a reprieve.
    assert.equal(frames.length, defs, `${name}/${windowsAarch64}: frame table has ${frames.length} entries for ${defs} functions`);
    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      assert.match(record, /ExceptionRecord: \.xdata/, `${name}/${windowsAarch64}: record ${i} is not an .xdata record`);
      const length = Number(record.match(/FunctionLength: (\d+)/)[1]);
      assert.ok(length > 0 && length % 4 === 0, `${name}/${windowsAarch64}: record ${i} has length ${length}`);
      const frame = Number(record.match(/sub sp, #(\d+)/)[1]);
      assert.equal(frame, frames[i], `${name}/${windowsAarch64}: record ${i} frame ${frame} != .set frame ${frames[i]}`);
      assert.match(record, /stp x29, x30/, `${name}/${windowsAarch64}: record ${i} misses the frame-pointer pair`);
      assert.match(record, /mov fp, sp/, `${name}/${windowsAarch64}: record ${i} misses the frame-pointer setup`);
    }
    // The .pdata words are RVA pairs (packed form would set bit 0); the assembler emits .xdata.
    const pdataWords = [...rawSection(built.object, '.pdata').matchAll(/([0-9a-f]{8}) ([0-9a-f]{8})/g)];
    assert.equal(pdataWords.length, defs, `${name}/${windowsAarch64}: .pdata size`);
    for (const [, , unwind] of pdataWords) {
      assert.equal(Number.parseInt(unwind, 16) & 3, 0, `${name}/${windowsAarch64}: packed flag set with an .xdata pointer`);
    }

    const relocations = inspectRelocations(built.object);
    for (const kind of ['IMAGE_REL_ARM64_PAGEBASE_REL21', 'IMAGE_REL_ARM64_PAGEOFFSET_12L', 'IMAGE_REL_ARM64_BRANCH26']) {
      assert.ok(relocations.includes(kind), `${name}/${windowsAarch64}: missing ${kind}`);
    }

    const imageHeaders = inspectImage(built.executable);
    assert.match(imageHeaders, /Format: COFF-ARM64/, `${name}/${windowsAarch64}: image is not ARM64`);
    assert.match(imageHeaders, /Machine: IMAGE_FILE_MACHINE_ARM64 \(0xAA64\)/, `${name}/${windowsAarch64}: wrong image machine`);
    const image = headers(built.executable);
    assert.match(image, /Magic\s+020b\t\(PE32\+\)/, `${name}/${windowsAarch64}: not a PE32+ image`);
    assert.match(image, /Subsystem\s+00000003\t\(Windows CUI\)/, `${name}/${windowsAarch64}: not a console image`);
    assert.notEqual(Number.parseInt(image.match(/AddressOfEntryPoint\s+([0-9a-f]+)/)[1], 16), 0, `${name}/${windowsAarch64}: no entry point`);
    const imported = [...imageHeaders.matchAll(/^\s+Symbol: (\S+)/gm)].map(m => m[1]);
    assert.ok(imported.includes('ExitProcess') && imported.includes('WriteFile'), `${name}/${windowsAarch64}: kernel32 imports missing`);
    const pdataDir = image.match(/Entry 3 ([0-9a-f]+) ([0-9a-f]+)\s+Exception Directory \[\.pdata\]/);
    assert.ok(pdataDir, `${name}/${windowsAarch64}: image has no .pdata directory`);
    // The image's exception directory also holds the C shim's unwind entries, if any.
    let shimEntries = 0;
    for (const object of built.shimObjects ?? []) {
      const size = /\.pdata\s+([0-9a-f]+)/i.exec(command(['llvm-objdump', '-h', object]).stdout.toString());
      if (size) shimEntries += Number.parseInt(size[1], 16) / 8;
    }
    assert.equal(Number.parseInt(pdataDir[2], 16), (defs + shimEntries) * 8, `${name}/${windowsAarch64}: exception directory size`);
    passed++;
    console.log(`windows-aarch64 ${name}: COFF-ARM64 object + ARM64 PE image verified (static, no ARM64 runner)`);
  }

  // The PE targets must reject unknown targets without clobbering an existing artifact.
  const directory = join(work, 'reject-unknown-target');
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(directory, { recursive: true });
  const assembly = join(directory, 'prior.s');
  writeFileSync(assembly, 'prior valid artifact');
  const rejected = execute(compiler, ['--target', 'windows-riscv64', assembly, join(root, 'book/examples/hello.grl'), join(root, 'compiler/runtime.grl'), join(root, 'compiler/os-linux.grl')]);
  assert.notEqual(rejected.status, 0, 'windows-riscv64 was accepted');
  assert.match(`${rejected.stdout}${rejected.stderr}`, /unsupported target/, 'missing target diagnostic');
  assert.equal(readFileSync(assembly, 'utf8'), 'prior valid artifact', 'rejected target overwrote the output');
  passed++;

  // `.seh_stackalloc` has no encoding for 0 or a partial slot: the assembler refuses it with a
  // diagnostic (as LLVM does) instead of underflowing UWOP_ALLOC_SMALL's (n - 8) / 8.
  const sehDirectory = join(work, 'seh-stackalloc');
  rmSync(sehDirectory, { recursive: true, force: true });
  mkdirSync(sehDirectory, { recursive: true });
  for (const [size, message] of [[0, /stack allocation size must be non-zero/], [12, /not a multiple of 8/]]) {
    const source = join(sehDirectory, `alloc-${size}.s`);
    writeFileSync(source, `.text\n.globl f\n.def f\n.scl 2\n.type 32\n.endef\nf:\n.seh_proc f\npushq %rbp\n.seh_pushreg %rbp\n.seh_stackalloc ${size}\n.seh_endprologue\npopq %rbp\nret\n.seh_endproc\n`);
    const result = execute(compiler, ['asm', '--target', windowsTarget, source, '-o', join(sehDirectory, `alloc-${size}.obj`)]);
    assert.equal(result.status, 1, `.seh_stackalloc ${size}: ${result.status} ${result.stderr}`);
    assert.match(`${result.stdout}${result.stderr}`, message, `.seh_stackalloc ${size} diagnostic`);
  }
  passed++;

  // The shared x86-64 path and the portable runtime must still produce and run ELF programs.
  const elfDirectory = join(work, 'linux-regression');
  rmSync(elfDirectory, { recursive: true, force: true });
  const elf = compileElf(compiler, ['book/examples/hello.grl'], elfDirectory, { target: elfTarget, name: 'hello' });
  const run = execute(elf, [], elfTarget, { cwd: elfDirectory });
  assert.equal(run.status, 0, `linux regression failed: ${run.stderr}`);
  assert.equal(run.stdout.toString(), 'Hello, world!\n', 'linux regression output changed');
  // The portable argv contract must agree between the Linux entry stub and the Win32 command line.
  const argvCase = cases.find(c => c.name === 'argument-list');
  const argvSource = join(elfDirectory, 'argument-list.grl');
  writeFileSync(argvSource, argvCase.source);
  const elfArgs = compileElf(compiler, [argvSource], elfDirectory, { target: elfTarget, name: 'argument-list' });
  const argsRun = execute(elfArgs, argvCase.args, elfTarget, { cwd: elfDirectory });
  assert.equal(argsRun.status, 0, `linux argv regression failed: ${argsRun.stderr}`);
  assert.equal(argsRun.stdout.toString(), argvCase.stdout, 'linux and PE argv handling disagree');
  passed++;
  // The shared lowerer also serves the Linux cross targets; a machine change must not break them.
  for (const [crossTarget, marker] of [['aarch64', /ELF 64-bit LSB executable, ARM aarch64/], ['riscv64', /ELF 64-bit LSB executable, UCB RISC-V/]]) {
    const directory = join(work, `linux-${crossTarget}`);
    rmSync(directory, { recursive: true, force: true });
    const image = compileElf(compiler, ['book/examples/hello.grl'], directory, { target: crossTarget, name: 'hello' });
    const kind = spawnSync('file', [image], { timeout: 60_000 });
    assert.equal(kind.status, 0, `${crossTarget}: file failed`);
    assert.match(kind.stdout.toString(), marker, `${crossTarget}: not the expected ELF image`);
    passed++;
  }
  // Thread programs are also exercised as Linux ELF, where clone/futex already work. That
  // validates the portable side of the test and keeps the Windows result comparable.
  for (const test of cases.filter(c => c.linux && (!filter || filter.test(c.name)))) {
    const directory = join(work, `linux-${test.name}`);
    rmSync(directory, { recursive: true, force: true });
    mkdirSync(directory, { recursive: true });
    // A case either carries inline source or points at a checked-in program.
    let source = test.file;
    if (!source) {
      source = join(directory, 'input.grl');
      writeFileSync(source, test.source);
    }
    // The library modules the case names go with it, as they do for the Windows build above.
    const elf = compileElf(compiler, [source, ...(test.libs ?? []).map(library => join(root, library))], directory, { target: elfTarget, name: test.name, extra: [...moduleRoot, ...(test.flags ?? [])] });
    const run = execute(elf, test.args ?? [], elfTarget, { cwd: directory, env: { ...process.env, ...(test.env ?? {}) } });
    assert.equal(run.status, test.status ?? 0, `${test.name}: linux exit ${run.status}: ${run.stderr}`);
    assert.equal(run.stdout.toString(), test.stdout, `${test.name}: linux stdout`);
    passed++;
  }
  console.log(`windows-x86_64: target rejection and linux x86_64/aarch64/riscv64 builds verified`);
  console.log(`windows-x86_64: ${passed} cross-build checks passed (${executed} executed under wine${wine ? '' : '; wine unavailable'})`);
  return 0;
}
