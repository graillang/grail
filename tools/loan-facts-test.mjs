// Differential loan/optimizer audit (research/experiments/foundations44/loans): every program the
// loan checker accepts must behave the same unoptimised, optimised, with every discharged fact
// re-checked at run time, and through LLVM with `noalias` exclusive parameters and range facts.
// A `pending` case is a shape the edge-sensitive analysis will accept; until it does, the checker
// must reject it with that diagnostic, so the case cannot pass silently in either state.
//   bun tools/loan-facts-test.mjs [--filter NAME]
import { readFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { root, buildCompiler, compileProgram, hostTarget } from './native.mjs';

const args = process.argv.slice(2);
const filter = args.includes('--filter') ? new RegExp(args[args.indexOf('--filter') + 1]) : null;
const compiler = buildCompiler();
const work = join(root, '.work/loan-facts');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
const dir = join(root, 'tests/loans');
const cases = JSON.parse(readFileSync(join(dir, 'cases.json'), 'utf8'));
const configs = [
  { name: 'native-O0', options: { extra: ['-O0'] } },
  { name: 'native', options: {} },
  { name: 'native-verify', options: { verifyFacts: true } },
];
if (hostTarget === 'x86_64') {
  configs.push({ name: 'llvm', options: { backend: 'llvm' } });
  configs.push({ name: 'llvm-release', options: { backend: 'llvm', rangeFacts: true } });
  configs.push({ name: 'llvm-release-verify', options: { backend: 'llvm', rangeFacts: true, verifyFacts: true } });
}
let failed = 0;
let checks = 0;
const fail = (name, detail) => {
  failed += 1;
  console.log(`FAIL ${name}: ${detail}`);
};
for (const test of cases) {
  if (filter && !filter.test(test.name)) continue;
  const source = join(dir, `${test.name}.grl`);
  if (test.pending) {
    const checked = spawnSync(compiler, ['check', '--no-cache', source], { encoding: 'utf8', cwd: work });
    const text = `${checked.stdout}${checked.stderr}`;
    checks += 1;
    if (checked.status === 0) fail(test.name, 'accepted: drop `pending` and run it differentially');
    else if (!text.includes(test.pending)) fail(test.name, `rejected differently:\n${text}`);
    continue;
  }
  for (const config of configs) {
    checks += 1;
    let exe;
    try {
      const extra = [...(config.options.extra ?? []), '--module-root', join(root, 'lib')];
      exe = compileProgram(compiler, [source], join(work, test.name, config.name), { name: test.name, ...config.options, extra });
    } catch (error) {
      fail(`${test.name} [${config.name}]`, `does not compile: ${error.message}`);
      continue;
    }
    // The exclusive/shared pair keeps its LLVM parameter attributes: `noalias` on `&mut`, none on `&[T]`.
    if (test.name === 'alias_noalias' && config.options.backend === 'llvm') {
      checks += 1;
      const ir = readFileSync(`${exe}.s.ll`, 'utf8');
      if (!/^define .*@"f_\d+_main_audit"\(ptr noalias %a0, (?:ptr|i64) %a1\)/m.test(ir)) fail(`${test.name} [${config.name}]`, 'audit lost `ptr noalias %a0` on `&mut`');
    }
    const ran = spawnSync(exe, [], { encoding: 'utf8', timeout: 60_000 });
    if (ran.status !== 0 || ran.stdout !== test.stdout) {
      fail(`${test.name} [${config.name}]`, `status ${ran.status} signal ${ran.signal}\n${ran.stdout}${ran.stderr}`);
    }
  }
}
// A long branch is no work limit: the walk is linear along straight code, so the owner write in the
// else branch is accepted (the holder is dead there). A body that does outrun the liveness budget is
// refused with E6210, which tools/budget-test.mjs checks.
if (!filter || filter.test('budget')) {
  const source = join(work, 'budget.grl');
  const body = '        t += 1;\n'.repeat(6000);
  writeFileSync(source, `fn p(x: &mut u64, b: bool) -> u64 {\n    mut t := 0;\n    v := &mut x.*;\n    if b {\n        v.* = 7;\n    } else {\n        x.* = 8;\n${body}    }\n    return t;\n}\nfn main() {}\n`);
  const checked = spawnSync(compiler, ['check', '--no-cache', source], { encoding: 'utf8', cwd: work });
  const text = `${checked.stdout}${checked.stderr}`;
  checks += 1;
  if (checked.status !== 0) fail('budget', `expected the long branch to be accepted:\n${text}`);
}
if (failed) {
  console.log(`loan facts: ${failed} of ${checks} checks failed`);
  process.exit(1);
}
console.log(`loan facts: ${checks} checks passed`);
