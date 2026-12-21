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
put('dep.grl', 'module dep;\npub fn v()->u64{1}\nfn h(){}\npub(crate) fn w(){}');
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
check('use own; fn main() { println(own::use().value + own::module()); }');

// A nested hole is a real byte range in its enclosing file, not a synthetic
// file named "f-string hole". Check both human and machine diagnostics.
const hole = 'fn main() {\n    s := b"hello";\n    println(f"nested: {f"{s.to_text_lossy()}"}");\n}\n';
check(hole, /main\.grl:3:\d+[\s\S]*nested:[\s\S]*add `use strings;`/);
for (const flags of [['--no-cache'], [], []]) {
  const result = spawnSync(compiler, ['check', ...flags, '--json', 'main.grl'], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  const { diagnostics } = JSON.parse(result.stdout.trim().split('\n').at(-1));
  assert.equal(diagnostics.length, 1);
  const [d] = diagnostics;
  assert.match(d.file, /main\.grl$/);
  assert.equal(d.line, 3);
  assert.equal(d.start, hole.indexOf('to_text_lossy'));
  assert.equal(hole.slice(d.start, d.end), 'to_text_lossy');
  count++;
}

// The same lexical imports in scripts, named modules, source builds and interface replay.
put('helper.grl', `module helper;
use vecs;
use iter;
pub fn sum<T>(v: []u64, unused: T) -> u64 { v.iter().fold(0, |a, x| a + x.*) }
`);
for (const header of ['', 'module main; ']) {
  for (const imports of ['', 'use helper; ']) {
    const prefix = header + imports;
    check(prefix + 'fn main(){mut v:=[]u64[2,1];v.sort();}', /add `use vecs;`/);
    check(prefix + 'fn main(){v:=[]u64[1];println(v.iter().count());}', /add `use iter;`/);
    check(prefix + 'fn main(){println([]u64[1].into_iter().count());}', /add `use iter;`/);
    check(prefix + 'fn main(){println((1..3).count());}', /add `use iter;`/);
    check(prefix + 'fn main(){println(hash::fnv1a64("a"));}', /add `use hash;`/);
  }
  check(header + 'use vecs as v; fn main(){mut a:=[]u64[2,1];a.sort();}');
  check(header + 'use helper; fn main(){println(helper::sum([]u64[2,1], false));}');
  check(header + 'use iter; fn main(){println((1..3).count());}');
  check(header + 'use iter; fn main(){println([]u64[1].into_iter().rev().count());}');
}
check('fn main(){println(0.5.sin());}', /add `use math;`/);
check('fn main(){s:=b"aabb";println(s.find(b"b").is_some());}', /add `use strings;`/);
check('use strings; fn main(){s:=b"aabb";println(s.find(b"b").is_some());}');
check('fn main(){println([]u64[1,2].find(|p|p.*==1).is_some());}', /v\.iter\(\)\.find\(p\)/);
check('fn main(){s:=" hi ";println(f"{s.trim()}");}', /add `use strings;`/);
check('fn main(){println([]u64[2,3].par_map(|x: u64| x + 1));}', /add `use pool;`/);

// Keep the graph and function body fixed. Removing a direct use must invalidate
// the old function unit even though helper still brings iter into the build.
for (const header of ['', 'module main; ']) {
  for (const direct of [true, false, true]) {
    put('main.grl', `${header}use helper; ${direct ? 'use iter;' : ''}
fn main() { println([]u64[1, 2].into_iter().count()); }`);
    const r = spawnSync(compiler, ['run', 'main.grl'], { cwd, encoding: 'utf8',
      env: { ...process.env, GRAIL_CACHE_DIR: join(cwd, 'units'), GRAIL_FN_CACHE: '1' } });
    assert.equal(r.status, direct ? 0 : 1, r.stdout + r.stderr);
    if (direct) assert.equal(r.stdout, '2\n');
    else assert.match(r.stdout + r.stderr, /add `use iter;`/);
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
    println(Report { n: 42 }.sort());
    v := []u64[1,2];
    assert(v.get(0).is_some() && v.last().is_some() && v.first().is_some());
}`);
const emit = spawnSync(compiler, ['check', '--interface', 'out', 'main.grl'], { cwd, encoding: 'utf8' });
assert.equal(emit.status, 0, emit.stderr);
assert.deepEqual(readdirSync(join(cwd, 'out')).filter(f => f.endsWith('.iface')).sort(),
  ['core.iface', 'main.iface', 'scalar.iface']);
count++;
console.log(`modules: ${count} checks passed`);

