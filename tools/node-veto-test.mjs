// The veto suite for definition reuse (docs/design/edit-receipts.md, "Definition nodes"). For
// each edit, the shadow trace's node keys (`grail check --trace-reads`) are compared with what the
// compiler actually produced: a function whose machine code or diagnostics changed must have a new
// key. A leading comment must change no key, and undoing an edit must restore every key. Reuse of
// definitions stays off unless this passes.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const grail = buildCompiler();
const work = mkdtempSync(join(root, '.work/node-veto-'));
const env = { ...process.env, GRAIL_HOME: root };

function write(dir, files) {
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
}
function trace(dir) {
  const out = join(dir, 'nodes.txt');
  const r = spawnSync(grail, ['check', '--module-root', '.', '--trace-reads', out, 'main.grl'], { cwd: dir, env, encoding: 'utf8' });
  const nodes = new Map();
  for (const line of readFileSync(out, 'utf8').split('\n')) {
    const f = line.split(' ');
    if (f[0] !== 'node') continue;
    const own = f[f.length - 1] === '1';
    const label = f.slice(3, f.indexOf('group')).join(' ');
    nodes.set(f[2] + ' ' + f[3], { key: f[1], label, own });
  }
  return { nodes, status: r.status };
}
// Each function's machine code, without addresses, and the check's diagnostics.
function oracle(dir) {
  const built = spawnSync(grail, ['build', '--module-root', '.', '--no-cache', '--no-error-sites', '--no-debug-info', 'main.grl', '-o', 'out'], { cwd: dir, env, encoding: 'utf8' });
  const code = new Map();
  const diagnostics = [];
  if (built.status === 0) {
    const listing = spawnSync('llvm-objdump', ['-d', '--no-show-raw-insn', '--no-leading-addr', join(dir, 'out')], { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout;
    let current = null;
    for (const line of listing.split('\n')) {
      const head = line.match(/^<(.+)>:$/);
      if (head) {
        current = head[1];
        code.set(current, []);
        continue;
      }
      if (current && line.trim()) {
        code.get(current).push(line.replace(/0x[0-9a-f]+\(%rip\)/g, 'RIP').replace(/# 0x[0-9a-f]+/g, '#').replace(/\t0x[0-9a-f]+ </g, '\t<'));
      }
    }
  } else {
    const json = join(dir, 'diagnostics.json');
    spawnSync(grail, ['check', '--module-root', '.', '--diagnostics-json', json, 'main.grl'], { cwd: dir, env, encoding: 'utf8' });
    for (const line of readFileSync(json, 'utf8').split('\n')) if (line.trim()) diagnostics.push(JSON.parse(line));
  }
  return { ok: built.status === 0, code: new Map([...code].map(([k, v]) => [k, v.join('\n')])), diagnostics };
}
// `f_<n>_<module>_<rest>`: the module and the words of the rest.
function owner(symbol) {
  const m = symbol.match(/^f_(\d+)_(.*)$/);
  if (!m) return null;
  const module = m[2].slice(0, Number(m[1]));
  const rest = m[2].slice(Number(m[1]) + 1);
  return { module, words: rest.split(/[^A-Za-z0-9]+/).filter(Boolean) };
}
function changedKeys(a, b, label) {
  const out = [];
  for (const [anchor, node] of a.nodes) {
    if (!node.own) continue;
    const after = b.nodes.get(anchor);
    if (!after || after.key !== node.key) out.push(node.label);
  }
  return out;
}
// Which declaration a line of a file belongs to, from `grail edit`'s listing.
function declAt(dir, file, line) {
  const r = spawnSync(grail, ['edit', '--module-root', '.', 'main.grl'], { cwd: dir, env, encoding: 'utf8' });
  let best = null;
  for (const row of r.stdout.split('\n')) {
    const f = row.split(' ');
    if (f[0] !== 'decl') continue;
    const at = f[4].match(/^(.*):(\d+):(\d+)$/);
    if (at[1].replace(/^\.\//, '') !== file.replace(/^\.\//, '') || Number(at[2]) > line) continue;
    if (!best || Number(at[2]) >= best.line) best = { label: `${f[2]} ${f[3]}`, line: Number(at[2]) };
  }
  return best?.label;
}
let vetoes = 0;
const report = [];
function scenario(name, base, edit, { none = false, undo = true } = {}) {
  const dir = mkdtempSync(join(work, name.replace(/\W+/g, '-') + '-'));
  write(dir, base);
  const t0 = trace(dir);
  const o0 = oracle(dir);
  assert.ok(o0.ok, `${name}: the base program must build`);
  write(dir, edit(base));
  const t1 = trace(dir);
  const o1 = oracle(dir);
  const moved = changedKeys(t0, t1);
  const keyed = new Set(moved);
  const before = vetoes;
  if (none) {
    assert.deepEqual(moved, [], `${name}: no definition may change key`);
    assert.deepEqual([...o1.code].filter(([s, c]) => owner(s) && o0.code.get(s) !== c).map(([s]) => s), [], `${name}: the code moved`);
  }
  // Every function whose code changed has a new key.
  for (const [symbol, text] of o1.code) {
    const o = owner(symbol);
    if (!o || o0.code.get(symbol) === text) continue;
    // Methods are emitted under their type's synthetic module (`.inherent_type$...`).
    const method = o.module.startsWith('.');
    if (!method && !['a', 'b', 'main'].includes(o.module)) continue;
    const candidates = [...t1.nodes.values()].filter(n => n.own && o.words.includes(n.label.split('::').pop())
      && (method ? n.label.split('::').length > 2 : n.label.startsWith(`${n.label.split(' ')[0]} ${o.module}::`)));
    if (method && candidates.length === 0) continue;
    assert.ok(candidates.length > 0, `${name}: ${symbol} changed but no node names it`);
    assert.ok(candidates.some(n => keyed.has(n.label)), `${name}: false hit: ${symbol} changed but ${candidates.map(n => n.label).join(', ')} kept its key`);
    vetoes++;
  }
  // Every function a new diagnostic lands in has a new key.
  for (const d of o1.diagnostics) {
    const label = declAt(dir, d.file, d.line);
    assert.ok(label, `${name}: diagnostic outside any declaration: ${d.rendered}`);
    assert.ok(keyed.has(label), `${name}: false hit: ${label} now fails (${d.message}) but kept its key`);
    vetoes++;
  }
  if (!none) assert.ok(vetoes > before, `${name}: the edit changed no code and no diagnostic, so it tests nothing`);
  if (undo) {
    write(dir, base);
    const t2 = trace(dir);
    assert.deepEqual([...t2.nodes].map(([k, v]) => k + ' ' + v.key), [...t0.nodes].map(([k, v]) => k + ' ' + v.key), `${name}: undo must restore every key`);
  }
  report.push(`${name}: ${moved.length} of ${[...t0.nodes.values()].filter(n => n.own).length} own nodes rekeyed`);
}

const A = `module a;
pub N := 3;
pub D := 1;
pub X := 10;
pub struct Cfg { x: u64 = 0, y: u64 = D }
pub fn f(x: u64) -> u64 { x + N }
pub fn g() -> u64 { 5 }
pub fn ev(n: u64) -> bool { if n == 0 { return true; } od(n - 1) }
fn od(n: u64) -> bool { if n == 0 { return false; } ev(n - 1) }
pub fn h() -> u64 { k := || X + 1; k() }
pub fn cfg() -> u64 { c := Cfg { x: 2, .. }; c.x + c.y }
pub struct V { v: u64 }
impl V { pub fn get(&self) -> u64 { self.v * 2 } }
pub fn mk() -> V { V { v: 4 } }
`;
const MAIN = `use a;
fn main() {
    println(a::f(1));
    println(a::g());
    println(a::ev(4));
    println(a::h());
    println(a::cfg());
    println(a::mk().get());
}
`;
const base = { 'a.grl': A, 'main.grl': MAIN };
try {
  scenario('leading comment', base, b => ({ ...b, 'a.grl': '// a comment\n\n' + b['a.grl'] }), { none: true, undo: false });
  scenario('body edit and undo', base, b => ({ ...b, 'a.grl': b['a.grl'].replace('{ 5 }', '{ 6 }') }));
  scenario('constant read by a function', base, b => ({ ...b, 'a.grl': b['a.grl'].replace('pub N := 3;', 'pub N := 4;') }));
  scenario('capture of a constant', base, b => ({ ...b, 'a.grl': b['a.grl'].replace('pub X := 10;', 'pub X := 11;') }));
  scenario('capture edit inside the closure', base, b => ({ ...b, 'a.grl': b['a.grl'].replace('k := || X + 1;', 'x := 7; k := || x + 1;') }));
  scenario('transitive default', base, b => ({ ...b, 'a.grl': b['a.grl'].replace('pub D := 1;', 'pub D := 9;') }));
  scenario('unsafe bit', base, b => ({ ...b, 'a.grl': b['a.grl'].replace('pub fn g()', 'pub unsafe fn g()') }));
  scenario('mutual recursion', base, b => ({ ...b, 'a.grl': b['a.grl'].replace('return false; } ev', 'return true; } ev') }));
  scenario('method through a value', base, b => ({ ...b, 'a.grl': b['a.grl'].replace('self.v * 2', 'self.v * 3') }));
  console.log(report.join('\n'));
  console.log(`node veto: ${vetoes} changed definitions, every one rekeyed; comments rekey nothing; undo restores every key`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
