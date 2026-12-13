// The sanitizer lane (docs/testing.md, "Sanitizer and differential lanes"): the C in the tree built
// with AddressSanitizer and UndefinedBehaviorSanitizer and run through its own tests.
//
//   1. the C runtime ABI (runtime/abi, tests/abi) - tools/abi-test.mjs with GRAIL_SANITIZE=1, leaks
//      included (the tests are ordinary C programs, so LeakSanitizer runs at their exit);
//   2. the graphics C library (graphics/src) and its null-backend suites - make -C graphics test
//      into a separate build directory;
//   3. the FFI shims (tests/ffi) - tools/test-ffi.mjs with GRAIL_SANITIZE=1: the shims instrumented,
//      the Grail programs that call them linked against the compiler's shared sanitizer runtimes.
//
// Grail code itself is sanitized by the checking interpreter (tools/test-check.mjs), which CI runs
// as the lane's second job. Any sanitizer report fails the run.
//
//   bun tools/test-sanitize.mjs [abi|graphics|ffi]...
import { spawnSync } from 'node:child_process';
import { root } from './native.mjs';

const flags = '-fsanitize=address,undefined -fno-sanitize-recover=all -fno-omit-frame-pointer -g';
const steps = {
  abi: ['bun', ['tools/abi-test.mjs'], { GRAIL_SANITIZE: '1' }],
  graphics: ['make', ['-C', 'graphics', 'test', 'BUILD=../.work/graphics-sanitize',
    `CFLAGS=-std=c11 -Wall -Wextra -Wpedantic -Werror -O1 ${flags}`], {}],
  ffi: ['bun', ['tools/test-ffi.mjs'], { GRAIL_SANITIZE: '1' }],
};
const asked = process.argv.slice(2);
for (const name of asked) {
  if (!steps[name]) throw new Error(`unknown step ${name}: one of ${Object.keys(steps).join(', ')}`);
}
const env = {
  ...process.env,
  ASAN_OPTIONS: 'halt_on_error=1:detect_leaks=1:strict_string_checks=1:check_initialization_order=1',
  UBSAN_OPTIONS: 'halt_on_error=1:print_stacktrace=1',
};
let failed = 0;
for (const name of asked.length ? asked : Object.keys(steps)) {
  const [command, args, extra] = steps[name];
  const started = Date.now();
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', env: { ...env, ...extra }, timeout: 3_600_000 });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (result.status !== 0) {
    failed++;
    console.log(`sanitize: ${name} FAILED (status ${result.status}${result.signal ? `, ${result.signal}` : ''}) in ${seconds} s`);
  } else {
    console.log(`sanitize: ${name} passed under ASan+UBSan in ${seconds} s`);
  }
}
process.exit(failed ? 1 : 0);
