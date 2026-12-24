// C header importer regressions: `grail bindgen` must generate bindings that compile, link and call
// the C library they describe, and must refuse the constructs it cannot type by naming them.
//
// Three kinds of evidence:
//   1. the generated binding for tests/bindgen/fixture.h is the committed golden file, byte for
//      byte, so a generator change is visible in review;
//   2. the fixture binding is compiled and executed against tests/bindgen/fixture_shim.c, and every
//      SIZE/OFFSET constant it exports is compared with the C compiler's own sizeof/offsetof;
//   3. the system's real <zlib.h> is imported and used to call a C crc32, whose value proves the
//      pointer and length types are the header's.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { buildCompiler, compileProgram, execute, root, hostTarget } from './native.mjs';

const work = join(root, '.work/bindgen');
const compiler = process.env.GRAIL_COMPILER ?? buildCompiler();
const update = process.argv.includes('--update');
const golden = join(root, 'tests/bindgen/fixture_binding.grl');
let checks = 0;

function ok(condition, message) {
  assert.ok(condition, message);
  checks += 1;
}

function bindgen(args) {
  return spawnSync(compiler, ['bindgen', ...args], { cwd: root, maxBuffer: 64 * 1024 * 1024, timeout: 900_000, encoding: 'utf8' });
}

function cc(source, output, extra = []) {
  const result = spawnSync(process.env.GRAIL_ASSEMBLER ?? 'cc', ['-c', '-O1', '-fno-pic', '-fno-stack-protector', ...extra, source, '-o', output],
    { cwd: root, maxBuffer: 16 * 1024 * 1024, timeout: 900_000 });
  if (result.status !== 0) throw new Error(`cc ${source} failed: ${result.stderr}`);
  return output;
}

rmSync(work, { recursive: true, force: true });

// ---- 1. the fixture header: golden file, then a real call through the generated declarations ----
const fixtureDirectory = join(work, 'fixture');
mkdirSync(fixtureDirectory, { recursive: true });
const generated = join(fixtureDirectory, 'fixture.grl');
const built = bindgen(['tests/bindgen/fixture.h', '-o', generated, '-I', 'tests/bindgen']);
ok(built.status === 0, `fixture.h did not import: ${built.stderr}${built.stdout}`);
ok(/file-scope variable `fix_build_id`/.test(built.stdout), 'a file-scope variable must be reported as a note');

if (update) {
  writeFileSync(golden, readFileSync(generated));
  console.log(`bindgen: wrote ${golden}`);
} else {
  ok(existsSync(golden), `${golden} is missing (run with --update)`);
  ok(readFileSync(golden).equals(readFileSync(generated)),
    'the committed fixture binding no longer matches the generator (run `bun tools/bindgen-test.mjs --update`)');
}

const linked = join(fixtureDirectory, 'linked.grl');
const importLinked = bindgen(['tests/bindgen/fixture.h', '-I', 'tests/bindgen', '-l', 'one', '-l', 'two', '-o', linked]);
ok(importLinked.status === 0, 'generate link requirements');
const linkedText = readFileSync(linked, 'utf8');
ok(linkedText.includes('pub extern "C" lib "one" lib "two" fn fix_text('), 'repeated link inputs belong to the binding');
ok(!linkedText.includes('lib "two";'), 'importing a binding alone does not require its library');
const fixtureText = readFileSync(generated, 'utf8');
// The layout the C compiler agrees with (checked again at run time below, through fixture_shim.c).
ok(/pub const FIX_RECORD_SIZE: u64 = 48;/.test(fixtureText), 'fix_record must be 48 bytes');
ok(/pub const FIX_RECORD_OFFSET_WEIGHT: u64 = 32;/.test(fixtureText), 'weight must be at offset 32');
ok(/pub const FIX_RECORD_OFFSET_ID: u64 = 40;/.test(fixtureText), 'id must be at offset 40');
ok(/name: \[16\]u8/.test(fixtureText), 'a char array field is a u8 array');
ok(/label: CStr/.test(fixtureText), 'a const char * field is CStr');
ok(/on_event: CMutPtr/.test(fixtureText), 'a function-pointer field is CMutPtr (a record cannot hold an extern "C" fn)');
ok(/pub const FIX_MODE_NEGATIVE: i32 = -3;/.test(fixtureText), 'a negative enumerator keeps its sign');
ok(/pub const FIX_MODE_NEXT: i32 = 6;/.test(fixtureText), 'an implicit enumerator continues the sequence');
ok(/pub const FIX_FLAG_MASK: i64 = 24;/.test(fixtureText), 'a macro of shift/or expressions is a constant');
ok(/pub const FIX_FLAG_B: i64 = 8;/.test(fixtureText), 'a macro aliasing another macro is a constant');
ok(!/FIX_SQUARE/.test(fixtureText), 'a function-like macro is not a constant');
ok(/pub extern "C" fn fix_vsum\(a0: i32, \.\.\.\) -> i32;/.test(fixtureText), 'a variadic declaration keeps its ...');
ok(/pub extern "C" fn fix_make_record\(a0: u8, a1: i32\) -> fix_record;/.test(fixtureText), 'a record result is the record type');
ok(/pub extern "C" fn fix_sum_bytes\(a0: CPtr, a1: u32\) -> i32;/.test(fixtureText), 'a const byte pointer is CPtr');
ok(/pub extern "C" fn fix_text\(\) -> CStr;/.test(fixtureText), 'a const char * result is CStr');
ok(/pub handle fix_extra;/.test(fixtureText) || /pub handle fix_extra;/.test(fixtureText), 'an incomplete type is a handle');

const fixtureShim = cc(join(root, 'tests/bindgen/fixture_shim.c'), join(fixtureDirectory, 'shim.o'), ['-I', join(root, 'tests/bindgen')]);
copyFileSync(join(root, 'tests/bindgen/fixture_test.grl'), join(fixtureDirectory, 'fixture_test.grl'));
const fixtureProgram = compileProgram(compiler, [join(fixtureDirectory, 'fixture_test.grl'), generated], fixtureDirectory,
  { target: hostTarget, name: 'fixture_test' });
const fixtureRun = execute(fixtureProgram, [], hostTarget, { cwd: fixtureDirectory });
const fixtureOut = fixtureRun.stdout.toString();
ok(fixtureRun.status === 0, `fixture_test exited ${fixtureRun.status}: ${fixtureRun.stderr}`);
ok(fixtureOut === '7\n30\n7\n7\n14\n3071\n8\n140\n', `fixture_test printed ${JSON.stringify(fixtureOut)}`);
ok(readFileSync(join(fixtureDirectory, 'fixture_test.s'), 'utf8').includes('// grail-link: shim.o'), 'the shim is a link input');

// ---- 1b. trusted contracts: generated safe wrappers over a C shim ----
const contractDirectory = join(work, 'contracts');
mkdirSync(contractDirectory, { recursive: true });
const contractBinding = join(contractDirectory, 'contracts.grl');
const contractBuilt = bindgen(['tests/bindgen/contracts.h', '--contracts', 'tests/bindgen/contracts.txt', '-l', 'shim.o', '-o', contractBinding]);
ok(contractBuilt.status === 0, `contracts did not generate: ${contractBuilt.stderr}${contractBuilt.stdout}`);
const contractText = readFileSync(contractBinding, 'utf8');
ok(contractText.includes('pub fn safe_sum<a>(data: &a [u8]) -> FfiError!i32'), 'an input extent is a byte view');
ok(contractText.includes('impl Drop for Owned_create'), 'an owned handle is released by Drop');
ok(contractText.includes('stop_cb(self.raw); drain_cb(self.raw);'), 'a registration unregisters, then drains');
cc(join(root, 'tests/bindgen/contracts_shim.c'), join(contractDirectory, 'shim.o'), ['-I', join(root, 'tests/bindgen')]);
for (const file of ['contracts_test.grl', 'contracts_callbacks.grl']) copyFileSync(join(root, 'tests/bindgen', file), join(contractDirectory, file));
const contractProgram = compileProgram(compiler, [join(contractDirectory, 'contracts_test.grl'), contractBinding, join(contractDirectory, 'contracts_callbacks.grl')],
  contractDirectory, { target: hostTarget, name: 'contracts_test' });
const contractRun = execute(contractProgram, [], hostTarget, { cwd: contractDirectory });
ok(contractRun.status === 0, `contracts_test exited ${contractRun.status}: ${contractRun.stderr}`);
ok(contractRun.stdout.toString() === '294\n12\n0\n3\ninterior nul refused\n-7\n0\n123\n', `contracts_test printed ${JSON.stringify(contractRun.stdout.toString())}`);
// A wrapper's result is a value the program must handle (E6200): discarding it is refused.
const discard = join(contractDirectory, 'discard.grl');
writeFileSync(discard, 'use contracts;\nfn main() {\n    contracts::safe_create();\n}\n');
const discarded = spawnSync(compiler, ['--module-root', join(root, 'lib'), join(contractDirectory, 'discard.s'), discard, contractBinding,
  join(contractDirectory, 'contracts_callbacks.grl'), join(root, 'compiler/runtime.grl'), join(root, 'compiler/os-linux.grl')], { cwd: contractDirectory, encoding: 'utf8' });
ok(discarded.status !== 0 && /result must be handled/.test(discarded.stdout + discarded.stderr), `discarding a wrapper result must be refused: ${discarded.stdout}${discarded.stderr}`);
const badContracts = join(contractDirectory, 'bad.txt');
for (const [line, why] of [
  ['sum out nonnull call status', 'direction must match const'],
  ['fill in nonnull call status', 'a writable buffer cannot be declared input'],
  ['create owned nonnull drop sum', 'a release function must take the handle and return nothing'],
  ['listen_cb registered nonnull same_thread unregister stop_cb drain stop_cb', 'drain must be distinct'],
  ['listen_cb registered nonnull any_thread unregister stop_cb drain drain_cb', 'only same-thread registrations'],
  ['missing in nonnull call status', 'an unknown function'],
  ['sum in nonnull call status\nsum in nullable call status', 'a duplicate contract'],
]) {
  writeFileSync(badContracts, `${line}\n`);
  const refused = bindgen(['tests/bindgen/contracts.h', '--contracts', badContracts, '-o', join(contractDirectory, 'bad.grl')]);
  ok(refused.status !== 0 && /C contract/.test(refused.stdout + refused.stderr), `refuse ${why}`);
  ok(!existsSync(join(contractDirectory, 'bad.grl')), `no binding is published when ${why}`);
}

// ---- 2. a real system header: <zlib.h>, if this host has it ----
const zlibHeader = '/usr/include/zlib.h';
if (existsSync(zlibHeader)) {
  const zlibDirectory = join(work, 'zlib');
  mkdirSync(zlibDirectory, { recursive: true });
  const zlibBinding = join(zlibDirectory, 'zlib.grl');
  const zlib = bindgen([zlibHeader, '-o', zlibBinding]);
  ok(zlib.status === 0, `zlib.h did not import: ${zlib.stderr}${zlib.stdout}`);
  const text = readFileSync(zlibBinding, 'utf8');
  ok(text.includes('inflateBack(a0: CMutPtr, a1: extern "C" fn('), 'typed zlib callbacks');
  ok(/module zlib;/.test(text), 'the binding declares the module named by the output file');
  ok(/pub \$c struct z_stream \{/.test(text), 'z_stream is a C-layout record');
  ok(/pub extern "C" fn crc32\(a0: u64, a1: CPtr, a2: u32\) -> u64;/.test(text), 'crc32 is typed as zlib declares it');
  ok(/pub extern "C" fn inflateInit_\(a0: CMutPtr, a1: CStr, a2: i32\) -> i32;/.test(text), 'a `const char *` parameter is CStr');
  ok((text.match(/^pub extern "C" fn /gm) ?? []).length >= 80, 'a real header yields its whole function surface');
  ok(!/^pub extern "C" fn (fork|getpid|read|write)\(/m.test(text), 'system headers included by <zlib.h> do not pollute the binding');
  cc(join(root, 'tests/bindgen/zlib_shim.c'), join(zlibDirectory, 'shim.o'));
  copyFileSync(join(root, 'tests/bindgen/zlib_test.grl'), join(zlibDirectory, 'zlib_test.grl'));
  const zlibProgram = compileProgram(compiler, [join(zlibDirectory, 'zlib_test.grl'), zlibBinding], zlibDirectory,
    { target: hostTarget, name: 'zlib_test' });
  const zlibRun = execute(zlibProgram, [], hostTarget, { cwd: zlibDirectory });
  ok(zlibRun.status === 0, `zlib_test exited ${zlibRun.status}: ${zlibRun.stderr}`);
  ok(zlibRun.stdout.toString() === '3421780262\n112\n0\n48\n', `zlib_test printed ${JSON.stringify(zlibRun.stdout.toString())}`);
} else {
  console.log(`bindgen: ${zlibHeader} is absent, skipping the real-header case`);
}
void fixtureShim;

// ---- 2b. packed & aligned structs: __attribute__((packed/aligned)) and #pragma pack(1) ----
{
  const layoutOut = join(work, 'layout_attrs.grl');
  const layoutRes = bindgen(['tests/bindgen/layout_attrs.h', '-o', layoutOut]);
  ok(layoutRes.status === 0, `layout_attrs.h failed: ${layoutRes.stdout}${layoutRes.stderr}`);
  const ltext = readFileSync(layoutOut, 'utf8');
  ok(ltext.includes('pub $packed $c struct packed_pair'), 'bindgen must emit `$packed $c struct` for __attribute__((packed))');
  ok(ltext.includes('pub const PACKED_PAIR_SIZE: u64 = 5;'), 'packed_pair size must be 5');
  ok(ltext.includes('pub const PACKED_PAIR_OFFSET_VALUE: u64 = 1;'), 'packed_pair.value offset must be 1');
  ok(ltext.includes('pub $packed $c struct pragma_pair'), 'bindgen must emit `$packed $c struct` for #pragma pack(push, 1)');
  ok(ltext.includes('pub const PRAGMA_PAIR_SIZE: u64 = 9;'), 'pragma_pair size must be 9');
  ok(ltext.includes('pub $align(64) $c struct cache_aligned'), 'bindgen must emit `$align(64) $c struct` for __attribute__((aligned(64)))');
  ok(ltext.includes('pub const CACHE_ALIGNED_SIZE: u64 = 64;'), 'cache_aligned size must be 64');
  ok(ltext.includes('pub const CACHE_ALIGNED_ALIGN: u64 = 64;'), 'cache_aligned align must be 64');
  const layoutCheckPath = join(work, 'layout_check.grl');
  writeFileSync(layoutCheckPath, `use layout_attrs;
`
    + `@assert(size_of<layout_attrs::packed_pair>() == layout_attrs::PACKED_PAIR_SIZE, "packed size");
`
    + `@assert(align_of<layout_attrs::packed_pair>() == layout_attrs::PACKED_PAIR_ALIGN, "packed align");
`
    + `@assert(offset_of<layout_attrs::packed_pair>(value) == layout_attrs::PACKED_PAIR_OFFSET_VALUE, "packed off");
`
    + `@assert(size_of<layout_attrs::pragma_pair>() == layout_attrs::PRAGMA_PAIR_SIZE, "pragma size");
`
    + `@assert(size_of<layout_attrs::cache_aligned>() == layout_attrs::CACHE_ALIGNED_SIZE, "aligned size");
`
    + `@assert(align_of<layout_attrs::cache_aligned>() == layout_attrs::CACHE_ALIGNED_ALIGN, "aligned align");
`
    + `fn main() -> u64 { return 0; }
`);
  const lp = compileProgram(compiler, [layoutCheckPath, layoutOut], work, { target: hostTarget, name: 'layout_check' });
  const lr = execute(lp, [], hostTarget, { cwd: work });
  ok(lr.status === 0, `layout_check exited ${lr.status}: ${lr.stderr}`);
}

// ---- 3. refusals: each construct is named, with its file:line ----
const refusals = [
  ['bitfield.h', 'bit-field'],
  ['pragmapack2.h', '#pragma pack(N) with N != 1'],
  ['longdouble.h', '`long double`'],
  ['anonunion.h', 'anonymous struct/union member'],
  ['unknowntype.h', 'no Grail C-ABI equivalent'],
  ['multidim.h', 'multi-dimensional array'],
  ['harderror.h', '#error'],
];
for (const [file, phrase] of refusals) {
  const result = bindgen([`tests/bindgen/refusals/${file}`, '-o', join(work, 'refused.grl')]);
  const text = `${result.stdout}${result.stderr}`;
  ok(result.status === 1, `${file} was accepted, but it must be refused`);
  ok(text.includes(`refusals/${file}:`), `${file}: the refusal must name the file and line, got ${JSON.stringify(text)}`);
  ok(text.includes(phrase), `${file}: the refusal must name the construct (${phrase}), got ${JSON.stringify(text)}`);
  ok(!existsSync(join(work, 'refused.grl')), `${file}: a refused import must not write an output file`);
}

// A header the importer accepts must also be refused under --strict when it carries a construct
// Grail has no spelling for, so the caller can choose between "skip and note" and "refuse".
const strict = bindgen(['tests/bindgen/fixture.h', '-o', join(work, 'strict.grl'), '-I', 'tests/bindgen', '--strict']);
ok(strict.status === 1, '--strict must turn a skipped declaration into a refusal');
ok(/not representable in Grail: file-scope variable/.test(`${strict.stdout}${strict.stderr}`), 'the strict refusal names the construct');

// A data model switch does not change the target compiler. Require real target evidence.
const llpPath = join(work, 'llp64.grl');
const llpArgs = ['tests/bindgen/fixture.h', '-o', llpPath, '-I', 'tests/bindgen', '-M', 'llp64'];
const llp = bindgen(llpArgs);
ok(llp.status === 1 && !existsSync(llpPath), 'an LP64 compiler must reject an LLP64 claim');
if (spawnSync('clang', ['--version']).status === 0) {
  const wrapper = join(work, 'win64-cc');
  writeFileSync(wrapper, '#!/bin/sh\nexec clang --target=x86_64-w64-windows-gnu "$@"\n', { mode: 0o755 });
  const win = bindgen([...llpArgs, '--cc', wrapper]);
  ok(win.status === 0, `target verification failed: ${win.stderr}${win.stdout}`);
  ok(readFileSync(llpPath, 'utf8').includes('fn fix_mask(a0: u32, a1: u32) -> u32;'), 'fixed-width u32');
}

const api = join(work, 'api.h');
const raw = join(work, 'api.grl');
writeFileSync(api, `typedef struct { double d; int i; } R;
R make_r(int x);
typedef int (*CB)(int);
int apply(CB cb, int x);
int inline_cb(int (*cb)(int));
enum E { LOW, HIGH = 0xffffffffU };
struct S { enum E e; int n; };
`);
const verified = bindgen([api, '-o', raw, '--strict']);
ok(verified.status === 0, verified.stderr + verified.stdout);
const text = readFileSync(raw, 'utf8');
for (const needle of ['make_r(a0: i32) -> R;', 'apply(a0: extern "C" fn(i32) -> i32, a1: i32)',
  'inline_cb(a0: extern "C" fn(i32) -> i32)', 'pub e: u32,', 'S_OFFSET_N: u64 = 4;']) {
  ok(text.includes(needle), `missing ${needle}`);
}
for (const decl of ['int x(int) __attribute__((ms_abi));', 'typedef int (__attribute__((ms_abi)) *CB)(int);',
  '__attribute__((unknown_abi)) int y(int);', 'union U { double d; }; union U f(void);', 'int unknown();']) {
  writeFileSync(api, decl + '\n');
  const refused = bindgen([api, '-o', raw]);
  ok(refused.status === 1 && readFileSync(raw, 'utf8') === text, `must preserve old output for ${decl}`);
}
writeFileSync(api, 'int ok(int);\n');
const failed = bindgen([api, '--print', '--cc', '/bin/false']);
ok(failed.status === 1 && !failed.stdout.includes('pub extern'), 'no output if verification fails');

// ---- 4. system headers: <stdint.h> noise excluded, UINT64_MAX stays u64, <stdio.h> FILE* stays opaque ----
{
  const sysDir = join(work, 'sysheaders');
  mkdirSync(sysDir, { recursive: true });
  const h = join(sysDir, 'api.h');
  const out = join(sysDir, 'api.grl');
  writeFileSync(h, [
    '#include <stdint.h>',
    '#include <stdio.h>',
    '#include <time.h>',
    '#define MY_LIMIT UINT64_MAX',
    '#define MY_DEC 18446744073709551615',
    '#define MY_NEG (-5)',
    'uint64_t my_add(uint64_t a, uint64_t b);',
    'void my_log(struct timespec *t, FILE *f);',
    'struct my_box { struct tm at; int n; };',
  ].join('\n') + '\n');
  const res = bindgen([h, '-o', out, '--strict']);
  ok(res.status === 0, `system-header api.h failed: ${res.stdout}${res.stderr}`);
  const t = readFileSync(out, 'utf8');
  ok(t.includes('pub const MY_LIMIT: u64 = 18446744073709551615;'), 'UINT64_MAX must keep unsigned u64');
  ok(t.includes('pub const MY_DEC: u64 = 18446744073709551615;'), 'decimal > INT64_MAX must keep unsigned u64');
  ok(t.includes('pub const MY_NEG: i64 = -5;'), 'negative macro stays i64');
  ok(!t.includes('INT8_MIN') && !t.includes('UINT_FAST8_MAX'), '<stdint.h> macros must not pollute output');
  ok(t.includes('pub $c struct timespec') && t.includes('pub $c struct tm') && t.includes('pub $c struct my_box'), 'referenced system structs emitted');
  ok(/pub handle .*FILE/.test(t), 'unexpressible system struct used by pointer becomes opaque handle');
  const badH = join(sysDir, 'bad_file.h');
  writeFileSync(badH, '#include <stdio.h>\nstruct bad_box { FILE f; };\n');
  const badRes = bindgen([badH, '-o', join(sysDir, 'bad_file.grl')]);
  ok(badRes.status === 1 && /bit-field/.test(badRes.stdout + badRes.stderr), 'unexpressible system struct used by value must still be refused');
}

console.log(`bindgen: ${checks} checks passed`);
