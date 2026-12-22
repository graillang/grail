// Project-independent module checks. Always exercise fresh interfaces, warm replay
// and whole-source checking, and require both the status and the diagnostic.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const compiler = buildCompiler();
const cwd = join(root, '.work', 'modules-test');
rmSync(cwd, { recursive: true, force: true });
mkdirSync(cwd, { recursive: true });
const put = (path, text) => writeFileSync(join(cwd, path), text);
let count = 0;
function check(source, error = null) {
  put('main.grl', source);
  for (const flags of [['--no-cache'], [], []]) {
    const r = spawnSync(compiler, ['check', ...flags, '--module-root', '.', 'main.grl'], { cwd, encoding: 'utf8' });
    const output = r.stdout + r.stderr;
    assert.equal(r.status, error ? 1 : 0, output);
    if (error) assert.match(output, error);
    count++;
  }
}

const read = 'use dep; fn main(){x:=dep::X;}';
for (const vis of ['', 'pub ', '']) {
  put('dep.grl', `module dep; pub fn f(){} ${vis}const X: u64 = 7;`);
  check(read, vis ? null : /error\[E00(?:17|02)\]: .*`X`/);
}
put('dep.grl', 'module dep;\npub fn v()->u64{1}\nfn h(){}\npub(package) fn w(){}');
const useMid = 'use mid; fn main(){}';
for (const name of ['h', 'w', 'absent']) {
  put('mid.grl', `module mid; pub use dep::${name};`);
  check(useMid, /cannot re-export a private/);
}
for (const body of ['pub use dep::v; pub fn v(){}', 'pub fn v(){} pub use dep::v;']) {
  put('mid.grl', `module mid; ${body}`);
  check(useMid, /ambiguous binding names distinct declarations/);
}
put('mid.grl', 'module mid; pub use dep::v;');
check('use mid; fn main(){value:u64=mid::v();}');
for (const reverse of [false, true]) {
  const impls = ['impl<T> Mark for T{}', 'impl Mark for u64{}'];
  if (reverse) impls.reverse();
  check(`interface Mark{} ${impls.join(' ')} fn main(){}`, /overlapping interface implementation/);
}
check('use ops; struct Local{} impl ops::Mul<Local> for f32{} fn main(){}', /implementation must own/);
// A function named `use` or `module` does not import its return type or
// rename its module. Real header names can still follow comments/newlines.
put('own.grl', `module /* name */ own;
use /* library */
  math;
pub struct Outcome { pub value: u64 }
pub fn use() -> Outcome { Outcome { value: 17 } }
pub fn module() -> u64 { 25 }`);
check('use own; fn main() { println(f"{own::use().value + own::module()}"); }');

// A nested hole is a real byte range in its enclosing file, not a synthetic
// file named "f-string hole". Check both human and machine diagnostics.
const hole = 'fn main() {\n    s := b"hello";\n    println(f"nested: {f"{s.sha256_hex_digest()}"}");\n}\n';
check(hole, /main\.grl:3:\d+[\s\S]*nested:[\s\S]*add `use sha256;`/);
for (const flags of [['--no-cache'], [], []]) {
  const result = spawnSync(compiler, ['check', ...flags, '--json', 'main.grl'], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  const { diagnostics } = JSON.parse(result.stdout.trim().split('\n').at(-1));
  assert.equal(diagnostics.length, 1);
  const [d] = diagnostics;
  assert.match(d.file, /main\.grl$/);
  assert.equal(d.line, 3);
  assert.equal(d.start, hole.indexOf('sha256_hex_digest'));
  assert.equal(hole.slice(d.start, d.end), 'sha256_hex_digest');
  count++;
}

// S15: everyday built-in methods (vecs, iter, math, strings) auto-resolve on demand from
// receiver type without `use`, while explicit library modules (hash, pool) still require direct `use`.
put('helper.grl', `module helper;
use hash;
pub fn sum<T>(v: []u64, unused: T) -> u64 { v.iter().fold(0, |a, x| a + x.*) + (hash::fnv1a64("k") & 0) }
`);
for (const header of ['', 'module main; ']) {
  for (const imports of ['', 'use helper; ']) {
    const prefix = header + imports;
    check(prefix + 'fn main(){mut v:=[]u64[2,1];v.sort();}');
    check(prefix + 'fn main(){v:=[]u64[1];println(f"{v.iter().count()}");}');
    check(prefix + 'fn main(){println(f"{[]u64[1].into_iter().count()}");}');
    check(prefix + 'fn main(){println(f"{hash::fnv1a64(\"a\")}");}', /add `use hash;`/);
  }
  check(header + 'use vecs as v; fn main(){mut a:=[]u64[2,1];a.sort();}');
  check(header + 'use helper; fn main(){println(f"{helper::sum([]u64[2,1], false)}");}');
  check(header + 'use iter; fn main(){println(f"{(1..3).count()}");}');
  check(header + 'fn main(){println(f"{[]u64[1].into_iter().rev().count()}");}');
}
check('fn main(){println(f"{0.5.sin()}");}');
check('fn main(){s:=b"aabb";println(f"{s.find(b\"b\").is_some()}");}');
check('fn main(){println(f"{[]u64[1,2].find(|p|p.*==1).is_some()}");}', /v\.iter\(\)\.find\(p\)/);
check('fn main(){s:=" hi ";println(f"{s.trim()}");}');
check('fn main(){println(f"{[]u64[2,3].par_map(|x: u64| x + 1).len()}");}', /add `use pool;`/);

// Keep the graph and function body fixed. Removing a direct use must invalidate
// the old function unit even though helper still brings hash into the build.
for (const header of ['', 'module main; ']) {
  for (const direct of [true, false, true]) {
    put('main.grl', `${header}use helper; ${direct ? 'use hash;' : ''}
fn main() { println(f"{hash::fnv1a64(\"a\") & 0}"); }`);
    const r = spawnSync(compiler, ['run', 'main.grl'], { cwd, encoding: 'utf8',
      env: { ...process.env, GRAIL_CACHE_DIR: join(cwd, 'units'), GRAIL_FN_CACHE: '1' } });
    assert.equal(r.status, direct ? 0 : 1, r.stdout + r.stderr);
    if (direct) assert.equal(r.stdout, '0\n');
    else assert.match(r.stdout + r.stderr, /add `use hash;`/);
    count++;
  }
}

// Spelling a method, a module name or a derive in non-code never creates a graph edge.
put('main.grl', `struct Report { n: u64 }
impl Report {
    fn iter(&self) -> u64 { self.n }
    fn sort(&self) -> u64 { self.iter() }
}
fn main() {
    // $derive(Eq) [K:V] use pool;
    println("$derive(Hash) [K:V] math::sqrt(1.0)");
    println(f"{Report { n: 42 }.sort()}");
    v := []u64[1,2];
    assert(v.get(0).is_some() && v.last().is_some() && v.first().is_some());
}`);
const emit = spawnSync(compiler, ['check', '--interface', 'out', 'main.grl'], { cwd, encoding: 'utf8' });
assert.equal(emit.status, 0, emit.stderr);
assert.deepEqual(readdirSync(join(cwd, 'out')).filter(f => f.endsWith('.iface')).sort(),
  ['core.iface', 'main.iface', 'scalar.iface']);
count++;
// S15 precedence: standard built-in inherent methods win dot-call (`x.m()`) over a user interface
// with the same name across `str`, slices, numbers, and options in both declaring and importing
// packages, while qualified `Iface::m(...)` always dispatches to the user interface.
{
  const runShadow = (name, libSrc, mainSrc, expected) => {
    const dir = join(cwd, `s15-shadow-${name}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    if (libSrc) writeFileSync(join(dir, 'mylib.grl'), libSrc);
    writeFileSync(join(dir, 'main.grl'), mainSrc);
    const r = spawnSync(compiler, ['run', '--module-root', '.', 'main.grl'], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 0, `${name}: ${r.stdout}${r.stderr}`);
    assert.equal(r.stdout.trim(), expected, `${name}: stdout mismatch`);
    count++;
  };
  runShadow('str-decl', null,
    'interface MyTrim { fn trim(self) -> u64; }\nimpl<a> MyTrim for &a str { fn trim(self) -> u64 { 42 } }\nfn main() { s: &str = " hi "; println(f"{s.trim()} | {MyTrim::trim(s)}"); }\n',
    'hi | 42');
  runShadow('str-imp',
    'module mylib;\npub interface MyTrim { fn trim(self) -> u64; }\nimpl<a> MyTrim for &a str { fn trim(self) -> u64 { 42 } }\n',
    'use mylib;\nfn main() { s: &str = " hi "; println(f"{s.trim()} | {mylib::MyTrim::trim(s)}"); }\n',
    'hi | 42');
  runShadow('slice-decl', null,
    'interface MyIter { fn iter(self) -> u64; }\nimpl<a> MyIter for &a [u64] { fn iter(self) -> u64 { 99 } }\nfn f(xs: &[u64]) -> string { f"{xs.iter().count()} | {MyIter::iter(xs)}" }\nfn main() { v := []u64[1, 2]; println(f(&v)); }\n',
    '2 | 99');
  runShadow('slice-imp',
    'module mylib;\npub interface MyIter { fn iter(self) -> u64; }\nimpl<a> MyIter for &a [u64] { fn iter(self) -> u64 { 99 } }\n',
    'use mylib;\nfn f(xs: &[u64]) -> string { f"{xs.iter().count()} | {mylib::MyIter::iter(xs)}" }\nfn main() { v := []u64[1, 2]; println(f(&v)); }\n',
    '2 | 99');
  runShadow('num-decl', null,
    'interface MySin { fn sin(&self) -> u64; }\nimpl MySin for f64 { fn sin(&self) -> u64 { 77 } }\nfn main() { x := 0.0; println(f"{x.sin()} | {MySin::sin(&x)}"); }\n',
    '0 | 77');
  runShadow('num-imp',
    'module mylib;\npub interface MySin { fn sin(&self) -> u64; }\nimpl MySin for f64 { fn sin(&self) -> u64 { 77 } }\n',
    'use mylib;\nfn main() { x := 0.0; println(f"{x.sin()} | {mylib::MySin::sin(&x)}"); }\n',
    '0 | 77');
  runShadow('opt-decl', null,
    'interface MyDef { fn unwrap_or_default(self) -> u64; }\nimpl MyDef for u64? { fn unwrap_or_default(self) -> u64 { 88 } }\nfn main() { x: u64? = None; y: u64? = None; println(f"{x.unwrap_or_default()} | {MyDef::unwrap_or_default(y)}"); }\n',
    '0 | 88');
  runShadow('opt-imp',
    'module mylib;\npub interface MyDef { fn unwrap_or_default(self) -> u64; }\nimpl MyDef for u64? { fn unwrap_or_default(self) -> u64 { 88 } }\n',
    'use mylib;\nfn main() { x: u64? = None; y: u64? = None; println(f"{x.unwrap_or_default()} | {mylib::MyDef::unwrap_or_default(y)}"); }\n',
    '0 | 88');
}
console.log(`modules: ${count} checks passed`);

