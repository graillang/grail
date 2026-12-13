// The corpus cases that run one program on x86-64 with a pinned output, staged for a run outside
// tools/test-native.mjs: the checking interpreter's sweep (tools/test-check.mjs) and the
// differential lane (tools/test-differential.mjs) share the selection and the staging, so both
// ask about exactly the same programs.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { root } from './native.mjs';

export const signals = { SIGABRT: 6, SIGSEGV: 11, SIGFPE: 8, SIGILL: 4, SIGTRAP: 5, SIGBUS: 7, SIGKILL: 9 };

// Corpus cases whose programs have a data race the interpreter reports, each with its cause. A case
// here must keep reporting a race: once the cause is fixed, tools/test-check.mjs fails until the
// entry is gone.
export const knownRaces = new Map([
]);

export function corpusCases() {
  return JSON.parse(readFileSync(join(root, 'tests/native-cases.json'), 'utf8'));
}

// A case one program answers: compiled and run once on x86-64, with a pinned output. Driver,
// project, interface, codegen-only and timing cases measure something else.
export function runnable(test) {
  if (test.reject || test.stdout === undefined || test.source === undefined) return false;
  if (test.driver || test.project || test.compileOnly || test.interfaces || test.interfaceFiles || test.timing || test.pending) return false;
  if (test.targets && !test.targets.includes('x86_64')) return false;
  if (test.backends && !test.backends.includes('native')) return false;
  return true;
}

// Writes the case's program into `directory`: its source as input.grl, its extra files and modules
// (standard-library ones are named in place), its `roots` under their own names, its `data` files.
// Returns the program's inputs and the module-root flags a compile needs.
export function stageCase(test, directory) {
  mkdirSync(directory, { recursive: true });
  const input = join(directory, 'input.grl');
  writeFileSync(input, test.source);
  const extra = [];
  for (const file of [...(test.files ?? []), ...(test.modules ?? [])]) {
    const source = resolve(root, file);
    if (resolve(source, '..') === join(root, 'lib')) { extra.push(source); continue; }
    const staged = join(directory, `${extra.length}-${basename(file)}`);
    copyFileSync(source, staged);
    extra.push(staged);
  }
  const roots = ['--module-root', join(root, 'lib')];
  if (test.roots) {
    const byName = join(directory, 'roots');
    mkdirSync(byName, { recursive: true });
    for (const file of test.roots) copyFileSync(resolve(root, file), join(byName, basename(file)));
    roots.push('--module-root', byName);
  }
  for (const file of test.data ?? []) copyFileSync(resolve(root, file), join(directory, basename(file)));
  return { input, extra, roots };
}

// The compiler's command line that runs the staged case in the checking interpreter.
export function interpretArgv(test, directory, staged) {
  const argv = [...staged.roots, '--target', 'x86_64', `--overflow=${test.overflow ?? 'checked'}`, ...(test.flags ?? []), '--interpret'];
  for (const a of test.args ?? []) argv.push('--interpret-arg', a);
  argv.push(join(directory, 'program.s'), staged.input, ...staged.extra, join(root, 'compiler/runtime.grl'), join(root, 'compiler/os-linux.grl'));
  return argv;
}
