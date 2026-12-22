// Dispatch through `&dyn` must reach the method named, whichever modules declare the interface,
// implement it and make the call, and whatever order the methods are declared in. Interfaces used
// to carry their methods sorted by name while the declaring module laid out vtables in declaration
// order, so a per-module build called the wrong method; --whole-program never split them.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const grail = buildCompiler();
const work = mkdtempSync(join(root, '.work/vtable-order-'));
// The interfaces, all declared in module `a`, methods deliberately out of alphabetical order.
const IFACES = `pub interface Io {
    fn zz(&self) -> u64 { return 100 + self.base(); }
    fn base(&self) -> u64;
    fn c(&self) -> u64;
}
pub interface Gen {
    type Item;
    fn zz(&self, x: u64) -> u64;
    fn aa(&self) -> u64;
}
pub interface Sup {
    fn zq(&self) -> u64;
    fn ab(&self) -> u64;
}
pub interface Sub: Sup {
    fn zz(&self) -> u64;
    fn bb(&self) -> u64;
}
`;
const IMPLS = (prefix) => `pub struct M { v: u64 }
pub fn make() -> M { return M { v: 0 }; }
impl ${prefix}Io for M {
    fn base(&self) -> u64 { return 1; }
    fn c(&self) -> u64 { return 2; }
}
impl ${prefix}Gen for M {
    type Item = u64;
    fn zz(&self, x: u64) -> u64 { return 10 + x; }
    fn aa(&self) -> u64 { return 20; }
}
impl ${prefix}Sup for M {
    fn zq(&self) -> u64 { return 30; }
    fn ab(&self) -> u64 { return 40; }
}
impl ${prefix}Sub for M {
    fn zz(&self) -> u64 { return 50; }
    fn bb(&self) -> u64 { return 60; }
}
`;
const CALLS = (prefix) => `pub fn call_all(io: &dyn ${prefix}Io, g: &dyn ${prefix}Gen<Item = u64>, s: &dyn ${prefix}Sub) -> []u64 {
    return []u64[io.zz(), io.base(), io.c(), g.zz(5), g.aa(), s.zq(), s.ab(), s.zz(), s.bb()];
}
`;
const EXPECTED = '101 1 2 15 20 30 40 50 60';
function program(impl, call) {
  const files = { 'a.grl': 'module a;\n' + IFACES };
  const where = { a: '', b: 'a::', main: 'a::' };
  if (impl === 'a') files['a.grl'] += IMPLS('');
  if (call === 'a') files['a.grl'] += CALLS('');
  if (impl === 'b' || call === 'b') {
    files['b.grl'] = 'module b;\nuse a;\n' + (impl === 'b' ? IMPLS('a::') : '') + (call === 'b' ? CALLS('a::') : '');
  }
  let main = 'use a;\n' + (files['b.grl'] ? 'use b;\n' : '');
  if (impl === 'main') main += IMPLS(where.main);
  if (call === 'main') main += CALLS(where.main);
  const maker = impl === 'main' ? 'make()' : `${impl}::make()`;
  const caller = call === 'main' ? 'call_all' : `${call}::call_all`;
  main += `fn main() {
    m := ${maker};
    r := ${caller}(&m, &m, &m);
    for x in &r { println(f"{x}"); }
}
`;
  files['main.grl'] = main;
  return files;
}

// The engine's shape: `f64` methods declared in `iface_a` and called there, implemented in
// `iface_b`, also called from the entry.
const ENGINE = {
  'iface_a.grl': `module iface_a;
pub interface Terrain {
    fn seed(&self) -> u64;
    fn extent_m(&self) -> f64;
    fn column(&self, x: f64) -> f64;
}
pub fn sample(t: &dyn Terrain, x: f64) -> f64 {
    return t.column(x) + t.extent_m() + t.seed().f64();
}
`,
  'iface_b.grl': `module iface_b;
use iface_a;
pub struct World { pub s: u64 }
impl iface_a::Terrain for World {
    fn seed(&self) -> u64 { return self.s; }
    fn extent_m(&self) -> f64 { return 2.0; }
    fn column(&self, x: f64) -> f64 { return x * 3.0; }
}
`,
  'main.grl': `use iface_a;
use iface_b;
fn main() {
    w := iface_b::World{s: 5};
    t: &dyn iface_a::Terrain = &w;
    println(f"{t.seed()}");
    println(f"{t.extent_m()}");
    println(f"{t.column(1.0)}");
    println(f"{iface_a::sample(t, 1.0)}");
}
`,
};
let builds = 0;
try {
  for (const impl of ['a', 'b', 'main']) {
    for (const call of ['a', 'b', 'main']) {
      const dir = join(work, `${impl}-${call}`);
      mkdirSync(dir);
      const files = program(impl, call);
      for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
      const sources = Object.keys(files).filter(f => f !== 'main.grl');
      for (const [label, flags] of [['per-module', []], ['cache', ['--cache']], ['release', ['--release']], ['whole-program', ['--whole-program']]]) {
        const out = join(dir, label);
        const env = { ...process.env, GRAIL_HOME: root, GRAIL_CACHE_DIR: join(dir, 'store') };
        const b = spawnSync(grail, ['build', ...flags, 'main.grl', ...sources, '-o', out], { cwd: dir, env, encoding: 'utf8' });
        assert.equal(b.status, 0, `${impl}/${call} ${label}: build failed\n${b.stdout}${b.stderr}`);
        const r = spawnSync(out, [], { encoding: 'utf8' });
        assert.equal(r.stdout.trim().split('\n').join(' '), EXPECTED, `${impl}/${call} ${label}: interface declared in a, implemented in ${impl}, called from ${call}`);
        builds++;
      }
    }
  }
  {
    const dir = join(work, 'engine');
    mkdirSync(dir);
    for (const [name, text] of Object.entries(ENGINE)) writeFileSync(join(dir, name), text);
    for (const [label, flags] of [['per-module', []], ['cache', ['--cache']], ['release', ['--release']], ['whole-program', ['--whole-program']]]) {
      const out = join(dir, label);
      const env = { ...process.env, GRAIL_HOME: root, GRAIL_CACHE_DIR: join(dir, 'store') };
      const b = spawnSync(grail, ['build', ...flags, 'main.grl', 'iface_a.grl', 'iface_b.grl', '-o', out], { cwd: dir, env, encoding: 'utf8' });
      assert.equal(b.status, 0, `engine ${label}: build failed\n${b.stdout}${b.stderr}`);
      assert.equal(spawnSync(out, [], { encoding: 'utf8' }).stdout.trim().split('\n').join(' '), '5 2 3 10', `engine ${label}`);
      builds++;
    }
  }
  console.log(`vtable order: ${builds} builds dispatch every method to itself (declare/implement/call across modules; default, generic, supertrait; native, cache, release, whole-program)`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
