// The C-ABI fixtures on the hosts tools/test-ffi.mjs cannot run them on: Windows x64, Windows ARM64
// and macOS (CI runs this on those runners, natively). tests/ffi/shim.c is built by the host's clang,
// each fixture by the native compiler (`grail build --target T`), and the output - checksums the C
// side computed over every field and argument it received - must be the one the Linux targets give.
// That is what verifies by-value records, homogeneous float aggregates, register exhaustion and
// hidden result pointers against the C compiler on each ABI (docs/ffi.md, "Records by value").
//
//   GRAIL_TEST_COMPILER=path/to/grail bun tools/test-ffi-host.mjs windows-x86_64|windows-aarch64|macos-aarch64|macos-x86_64
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './native.mjs';
import { fixtures } from './ffi-fixtures.mjs';

const target = process.argv[2];
const triples = {
  'windows-x86_64': 'x86_64-pc-windows-msvc',
  'windows-aarch64': 'aarch64-pc-windows-msvc',
  'macos-aarch64': 'arm64-apple-macos11',
  'macos-x86_64': 'x86_64-apple-macos11',
  // The Linux host, so the script itself is exercised where tools/test-ffi.mjs also runs.
  x86_64: 'x86_64-linux-gnu',
};
if (!triples[target]) throw new Error(`usage: bun tools/test-ffi-host.mjs ${Object.keys(triples).join('|')}`);
const compiler = process.env.GRAIL_TEST_COMPILER;
if (!compiler) throw new Error('GRAIL_TEST_COMPILER names the native compiler to test');
// The fixtures whose C side is tests/ffi/shim.c alone (its #includes) and that print their checks.
const names = ['call_scalars', 'call_records', 'call_abi', 'byval_records', 'byval_no_alloc', 'abi_edges', 'hfa_records'];
const windows = target.startsWith('windows');
const work = join(root, '.work/ffi-host', target);
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
  if (result.error) throw result.error;
  return result;
}
// `lib "shim.o"` is resolved in the program's own directory, so the object goes beside the fixtures
// (and is removed again at the end).
const pic = target === 'x86_64' ? ['-fno-pic'] : [];
const shim = run('clang', [`--target=${triples[target]}`, '-O1', '-ffreestanding', '-fno-stack-protector', ...pic, '-c', 'tests/ffi/shim.c', '-o', join(root, 'tests/ffi/shim.o')]);
if (shim.status !== 0) throw new Error(`clang could not build the shim:\n${shim.stdout}${shim.stderr}`);
let failed = 0;
for (const name of names) {
  const fixture = fixtures.find(f => f.name === name);
  if (!fixture) throw new Error(`no fixture ${name} in tools/ffi-fixtures.mjs`);
  if (fixture.targets && !fixture.targets.some(t => target.endsWith(t))) continue;
  const exe = join(work, windows ? `${name}.exe` : name);
  const built = run(compiler, ['build', '--target', target, `tests/ffi/${name}.grl`, '-o', exe], { env: { ...process.env, GRAIL_HOME: root } });
  if (built.status !== 0) {
    failed++;
    console.log(`FAIL ${name}: build\n${built.stdout}${built.stderr}`);
    continue;
  }
  // A Windows program built on Linux runs under Wine (GRAIL_WINE=wine), as tools/windows.mjs does.
  const wine = windows && process.platform !== 'win32' ? (process.env.GRAIL_WINE || 'wine') : '';
  const ran = wine ? run(wine, [exe], { env: { ...process.env, WINEDEBUG: '-all' } }) : run(exe, []);
  if ((ran.status ?? 1) !== 0 || ran.stdout.replace(/\r\n/g, '\n') !== fixture.stdout) {
    failed++;
    console.log(`FAIL ${name}: status ${ran.status}\n  got      ${JSON.stringify(ran.stdout)}\n  expected ${JSON.stringify(fixture.stdout)}\n${ran.stderr}`);
    continue;
  }
  console.log(`ok   ${name}`);
}
rmSync(join(root, 'tests/ffi/shim.o'), { force: true });
console.log(`ffi-host ${target}: ${names.length - failed}/${names.length} fixtures agree with the C shim`);
process.exit(failed ? 1 : 0);
