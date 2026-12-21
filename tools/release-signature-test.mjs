// Cross-module calls in a release build are declared with the callee's own signature
// (docs/design/separate-compilation.md, "Cross-module calls are declared with the callee's own
// signature"). LLVM, and ThinLTO with it, never inlines a call whose declared type differs from the
// definition, so a mismatch is a silent loss of every inline across that call. This builds a few
// std-heavy programs with `grail build --release` (one LLVM module per Grail module) and compares
// every declaration of a function with the definition another module gives it: the return type and
// the parameter list must agree. It also checks that cached runtime/std modules' definitions stay
// checked across all programs, that weak_odr duplicate definitions agree, that runtime signatures
// remain narrow (including >6-word functions), and that a multi-module generic + >6-word program
// builds, agrees on every cross-module signature, and executes with the expected output.
//   bun tools/release-signature-test.mjs
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const compiler = buildCompiler();
const work = join(root, '.work/release-signature-test');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
const programs = ['hashmap', 'json', 'text', 'iterchain', 'bintrees'];
// `define [linkage] RET @"NAME"(PARAMS)` and `declare RET @"NAME"(PARAMS)`: the type, without
// parameter names or attributes.
const shape = (ret, params) => `${ret.trim()} (${params.split(',').map(p => p.trim().split(/\s+/)[0]).filter(Boolean).join(', ')})`;
let failures = 0;
let checked = 0;
const storeDefined = new Map();

function checkModules(name, modules, { shareStore = true } = {}) {
  const defined = new Map();
  const declared = [];
  for (const file of readdirSync(modules).filter(f => f.endsWith('.s.ll'))) {
    const text = readFileSync(join(modules, file), 'utf8');
    for (const m of text.matchAll(/^define (?!internal|private)(?:\S+ )*?(\{[^}]*\}|[\w<> ]+?) @"([^"]+)"\(([^)]*)\)/gm)) {
      const entry = { file, type: shape(m[1], m[3]) };
      const prev = defined.get(m[2]);
      if (prev && prev.file !== file && prev.type !== entry.type) {
        failures += 1;
        console.error(`${name}: ${file} defines @${m[2]} as ${entry.type}, ${prev.file} defines it as ${prev.type}`);
      }
      defined.set(m[2], entry);
      if (shareStore && file !== 'main.s.ll') storeDefined.set(m[2], entry);
    }
    for (const m of text.matchAll(/^declare (\{[^}]*\}|[\w<> ]+?) @"([^"]+)"\(([^)]*)\)/gm)) {
      declared.push({ file, name: m[2], type: shape(m[1], m[3]) });
    }
  }
  for (const d of declared) {
    const def = defined.get(d.name) ?? (shareStore ? storeDefined.get(d.name) : undefined);
    if (!def || def.file === d.file) continue;
    checked += 1;
    if (def.type !== d.type) {
      failures += 1;
      console.error(`${name}: ${d.file} declares @${d.name} as ${d.type}, ${def.file} defines it as ${def.type}`);
    }
  }
  return { defined, declared };
}

for (const name of programs) {
  const dir = join(work, name);
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(root, 'bench', `${name}.grl`), join(dir, 'main.grl'));
  const env = { ...process.env, GRAIL_HOME: root, GRAIL_CACHE_DIR: join(work, 'store') };
  const built = spawnSync(compiler, ['build', 'main.grl', '-o', 'prog', '--release', '--module-root', join(root, 'lib')], { cwd: dir, env, encoding: 'utf8' });
  if (built.status !== 0) throw new Error(`${name}: the release build failed: ${built.stdout}${built.stderr}`);
  const { defined, declared } = checkModules(name, join(dir, 'prog.modules'));
  if (name === 'hashmap') {
    const expected = [
      ['rt_new', 'i64 ()'],
      ['rt_len', 'i64 (i64)'],
      ['rt_flat_box', 'i64 (i64, i64)'],
      ['rt_fail', 'i64 (i64, i64, i64)'],
      ['rt_fma_round', 'i64 (i64, i64, i64, i64, i64, i64, i64, i64)'],
    ];
    for (const [sym, want] of expected) {
      const def = defined.get(sym);
      if (!def || def.type !== want) {
        failures += 1;
        console.error(`hashmap: expected runtime @${sym} to be defined as ${want}, got ${def ? def.type : 'missing'}`);
      }
    }
    const flatBoxDecl = declared.find(d => d.file === 'iter.s.ll' && d.name === 'rt_flat_box');
    if (!flatBoxDecl || flatBoxDecl.type !== 'i64 (i64, i64)') {
      failures += 1;
      console.error(`hashmap: expected iter.s.ll to declare @rt_flat_box as i64 (i64, i64), got ${flatBoxDecl ? flatBoxDecl.type : 'missing'}`);
    }
  }
}

// Multi-module regression: cross-module runtime calls, generic functions, and >6-word calls
// (ordinary + generic) must agree on every signature, link cleanly, and execute identically.
{
  const dir = join(work, 'wide-generic');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'wide.grl'), [
    'module wide;',
    'pub fn sum8(a: u64, b: u64, c: u64, d: u64, e: u64, f: u64, g: u64, h: u64) -> u64 {',
    '    return a * 1 + b * 2 + c * 3 + d * 4 + e * 5 + f * 6 + g * 7 + h * 8;',
    '}',
    'pub fn pick7<T>(a: u64, b: u64, c: u64, d: u64, e: u64, f: u64, v: T) -> T {',
    '    if (a + b + c + d + e + f) == 999999 { return v; }',
    '    return v;',
    '}',
    '',
  ].join('\n'));
  writeFileSync(join(dir, 'mid.grl'), [
    'module mid;',
    'use wide;',
    'pub fn run_mid(x: u64) -> u64 {',
    '    mut xs := []u64();',
    '    xs.push(x);',
    '    xs.push(wide::sum8(1, 2, 3, 4, 5, 6, 7, x));',
    '    return wide::pick7(1, 2, 3, 4, 5, 6, xs[0] + xs[1]);',
    '}',
    '',
  ].join('\n'));
  writeFileSync(join(dir, 'main.grl'), [
    'use wide;',
    'use mid;',
    'use iter;',
    'struct Pair { a: u64, b: u64 }',
    'fn main() {',
    '    w := wide::sum8(1, 2, 3, 4, 5, 6, 7, 8);',
    '    m := mid::run_mid(10);',
    '    p := wide::pick7(1, 2, 3, 4, 5, 6, Pair { a: w, b: m });',
    '    mut vs := []Pair();',
    '    vs.push(p);',
    '    mut total: u64 = 0;',
    '    for item in vs.iter().erased() {',
    '        total += item.a + item.b;',
    '    }',
    '    println("{} {} {}", w, m, total);',
    '}',
    '',
  ].join('\n'));
  const env = { ...process.env, GRAIL_HOME: root, GRAIL_CACHE_DIR: join(work, 'store') };
  const built = spawnSync(compiler, ['build', 'main.grl', '-o', 'prog', '--release', '--module-root', join(root, 'lib')], { cwd: dir, env, encoding: 'utf8' });
  if (built.status !== 0) throw new Error(`wide-generic: the release build failed: ${built.stdout}${built.stderr}`);
  const { defined } = checkModules('wide-generic', join(dir, 'prog.modules'), { shareStore: true });
  const sum8Def = [...defined.entries()].find(([k]) => k.endsWith('_sum8'))?.[1];
  if (!sum8Def || sum8Def.type !== 'i64 (i64, i64, i64, i64, i64, i64, i64, i64)') {
    failures += 1;
    console.error(`wide-generic: expected sum8 to be defined with 8 words, got ${sum8Def ? sum8Def.type : 'missing'}`);
  }
  const run = spawnSync(join(dir, 'prog'), [], { encoding: 'utf8' });
  if (run.status !== 0 || run.stdout !== '204 230 434\n') {
    failures += 1;
    console.error(`wide-generic: unexpected execution result status=${run.status} stdout=${JSON.stringify(run.stdout)} stderr=${JSON.stringify(run.stderr)}`);
  }
}

if (failures !== 0) {
  console.error(`release-signature: ${failures} cross-module declarations disagree with their definitions`);
  process.exit(1);
}
console.log(`release-signature: ${checked} cross-module declarations in ${programs.length + 1} programs agree with their definitions`);
rmSync(work, { recursive: true, force: true });
