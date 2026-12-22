// `grail edit`: conditional declaration edits and their receipts (docs/design/edit-receipts.md).
// Every case runs the real CLI on a two-module program and reads the receipt it prints.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const grail = buildCompiler();
const dir = mkdtempSync(join(root, '.work/edit-test-'));
const env = { ...process.env, GRAIL_HOME: root };
const A = `module a;
// helper
pub fn f(x: u64) -> u64 { x + 1 }
fn g() -> u64 { 2 }
unsafe fn raw() -> u64 { 7 }
pub struct Foo { v: u64 }
impl Foo { pub fn m(&self) -> u64 { self.v } }
`;
const MAIN = 'use a;\nfn main() { println(f"{a::f(1)}"); }\n';
function reset() {
  writeFileSync(join(dir, 'a.grl'), A);
  writeFileSync(join(dir, 'main.grl'), MAIN);
}
function grailRun(args) {
  return spawnSync(grail, ['edit', '--module-root', '.', 'main.grl', ...args], { cwd: dir, env, encoding: 'utf8' });
}
function list() {
  const out = grailRun([]);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const lines = out.stdout.trim().split('\n');
  assert.equal(lines[0], 'grail-edit 1');
  const rootLine = lines.find(l => l.startsWith('root ')).split(' ')[1];
  const files = Object.fromEntries(lines.filter(l => l.startsWith('file ')).map(l => l.split(' ').slice(1)));
  const decls = Object.fromEntries(lines.filter(l => l.startsWith('decl ')).map(l => {
    const [, key, kind, name, at] = l.split(' ');
    return [name, { key, kind, file: at.replace(/:\d+:\d+$/, '') }];
  }));
  return { root: rootLine, files, decls };
}
function edit(name, text, extra = [], state = list()) {
  const d = state.decls[name];
  assert.ok(d, `no declaration ${name}: ${Object.keys(state.decls).join(', ')}`);
  writeFileSync(join(dir, 'new.txt'), text);
  const out = grailRun(['--base', state.root, '--decl', d.key, '--version', state.files[d.file], '--with', 'new.txt', ...extra]);
  const lines = out.stdout.trim().split('\n');
  assert.equal(lines[0], 'grail-edit-receipt 1', out.stdout + out.stderr);
  const field = key => lines.filter(l => l.startsWith(key + ' ')).map(l => l.slice(key.length + 1));
  return { status: out.status, out: out.stdout, field, state: field('status')[0] };
}
let checks = 0;
try {
  reset();
  // Anchors are nominal: a leading comment and an edit elsewhere leave every key where it was.
  const first = list();
  for (const name of ['a::f', 'a::g', 'a::raw', 'a::Foo', 'a::Foo::m', 'main::main']) assert.ok(first.decls[name], name);
  writeFileSync(join(dir, 'a.grl'), '// leading comment\n' + A);
  const moved = list();
  assert.notEqual(moved.root, first.root, 'a moved file is a new root');
  for (const name of Object.keys(first.decls)) assert.equal(moved.decls[name].key, first.decls[name].key, `${name} kept its key`);
  checks += 2;
  reset();

  // A body edit: published, contract unchanged; `f` changed its implementation, and `main` is
  // affected through it.
  const body = edit('a::f', 'pub fn f(x: u64) -> u64 { x + 2 }');
  assert.equal(body.status, 0, body.out);
  assert.equal(body.state, 'published');
  assert.deepEqual(body.field('target'), ['x86_64']);
  assert.match(body.field('toolchain')[0], /^grail \S+ [0-9a-f]{16}$/);
  assert.deepEqual(body.field('contract'), ['unchanged']);
  assert.deepEqual(body.field('decl').map(l => l.split(' ').slice(1).join(' ')), ['implementation fn a::f'], body.out);
  assert.deepEqual(body.field('affected'), ['fn main::main reads fn a::f'], body.out);
  assert.match(body.field('tests')[0], /^not-run/);
  assert.match(readFileSync(join(dir, 'a.grl'), 'utf8'), /x \+ 2/);
  checks += 6;

  // Undo returns the original root.
  const undo = edit('a::f', 'pub fn f(x: u64) -> u64 { x + 1 }');
  assert.equal(undo.state, 'published');
  assert.equal(list().root, first.root, 'undo restores the base root');
  checks += 2;

  // A signature edit that breaks the caller: a failed preview, nothing written, the contract delta
  // and the caller's diagnostic in the receipt.
  const sig = edit('a::f', 'pub fn f(x: u64, y: u64) -> u64 { x + y }');
  assert.equal(sig.status, 1, sig.out);
  assert.equal(sig.state, 'failed-preview');
  assert.ok(sig.field('contract +').some(l => l.includes('(u64,u64)')), sig.out);
  assert.ok(sig.field('decl').some(l => l.endsWith(' interface fn a::f')), sig.out);
  assert.ok(sig.field('affected').includes('fn main::main reads fn a::f'), sig.out);
  assert.ok(sig.field('diagnostic').some(l => l.includes('"file":"main.grl"')), sig.out);
  assert.equal(readFileSync(join(dir, 'a.grl'), 'utf8'), A, 'a failed preview writes nothing');
  checks += 6;

  // Stale requests are refused before anything is staged.
  const stale = list();
  writeFileSync(join(dir, 'main.grl'), MAIN + '// moved\n');
  const root2 = edit('a::g', 'fn g() -> u64 { 3 }', [], stale);
  assert.equal(root2.status, 3);
  assert.deepEqual(root2.field('reason'), ['stale-root']);
  reset();
  const current = list();
  const version = edit('a::g', 'fn g() -> u64 { 3 }', [], { ...current, files: { ...current.files, './a.grl': '0'.repeat(64) } });
  assert.deepEqual(version.field('reason'), ['stale-version']);
  const unknown = edit('a::g', 'fn g() -> u64 { 3 }', [], { ...current, decls: { 'a::g': { ...current.decls['a::g'], key: 'f'.repeat(64) } } });
  assert.deepEqual(unknown.field('reason'), ['unknown-decl']);
  assert.equal(readFileSync(join(dir, 'a.grl'), 'utf8'), A);
  checks += 4;

  // A dry run checks and reports without writing.
  const dry = edit('a::g', 'fn g() -> u64 { 3 }', ['--dry-run']);
  assert.equal(dry.state, 'preview');
  assert.equal(readFileSync(join(dir, 'a.grl'), 'utf8'), A);
  checks += 2;

  // Trust deltas are visible even when the contract does not move.
  const trust = edit('a::g', 'fn g() -> u64 { unsafe { raw() } }');
  assert.equal(trust.state, 'published', trust.out);
  assert.ok(trust.field('trust').includes('g unsafe 0 -> 1 host 0 -> 0'), trust.out);
  checks += 2;

  // A method edit changes the method, and its type and impl through it (dispatch reaches the
  // method through them); nothing in `main` reaches `Foo`. The inferred effects of the method
  // moved (it can now overflow), and the contract rows say so.
  const method = edit('a::Foo::m', 'pub fn m(&self) -> u64 { self.v + 1 }');
  assert.equal(method.state, 'published', method.out);
  assert.ok(method.field('decl').some(l => l.endsWith(' implementation fn a::Foo::m')), method.out);
  assert.ok(method.field('affected').includes('impl a::Foo reads fn a::Foo::m'), method.out);
  assert.ok(!method.field('affected').some(l => l.startsWith('fn main::')), method.out);
  assert.ok(method.field('contract +').some(l => l.includes('computed m ')), method.out);
  // A comment above a declaration moves only positions.
  const comment = edit('a::g', '// the second\nfn g() -> u64 { 2 }');
  assert.equal(comment.state, 'published', comment.out);
  assert.ok(comment.field('decl').some(l => l.endsWith(' positions fn a::raw')), comment.out);
  assert.deepEqual(comment.field('affected'), [], comment.out);
  checks += 6;
  // Tests named with --test run against the edited copy through `grail test --reuse`: a wrong
  // constant leaves the contract alone but fails its test and blocks promotion.
  reset();
  writeFileSync(join(dir, 't_f.grl'), 'use a;\nfn main() { if a::f(1) != 2 { host::exit(1); } }\n');
  const wrong = edit('a::f', 'pub fn f(x: u64) -> u64 { x + 2 }', ['--test', 't_f.grl']);
  assert.equal(wrong.status, 1, wrong.out);
  assert.equal(wrong.state, 'failed-preview');
  assert.deepEqual(wrong.field('contract'), ['unchanged']);
  assert.deepEqual(wrong.field('test'), ['t_f.grl executed:failed'], wrong.out);
  assert.equal(readFileSync(join(dir, 'a.grl'), 'utf8'), A, 'a failing test writes nothing');
  const fine = edit('a::f', 'pub fn f(x: u64) -> u64 { 1 + x }', ['--test', 't_f.grl', '--dry-run']);
  assert.equal(fine.state, 'preview', fine.out);
  assert.deepEqual(fine.field('test'), ['t_f.grl executed:passed'], fine.out);
  const again = edit('a::f', 'pub fn f(x: u64) -> u64 { 1 + x }', ['--test', 't_f.grl', '--dry-run']);
  assert.deepEqual(again.field('test'), ['t_f.grl reused:passed'], again.out);
  assert.deepEqual(again.field('tests'), ['selected 1 ran 0 reused 1 unaffected 0 failed 0']);
  // A test whose definitions keep their code identity is not run, and says why.
  const other = edit('a::g', 'fn g() -> u64 { 2 + 0 }', ['--test', 't_f.grl', '--dry-run']);
  assert.deepEqual(other.field('test'), ['t_f.grl not-run:unaffected'], other.out);
  assert.deepEqual(other.field('tests'), ['selected 1 ran 0 reused 0 unaffected 1 failed 0']);
  // Without --test, every program under tests/ is a candidate.
  mkdirSync(join(dir, 'tests'));
  writeFileSync(join(dir, 'tests/t_f.grl'), 'use a;\nfn main() { if a::f(1) != 2 { host::exit(1); } }\n');
  writeFileSync(join(dir, 'tests/t_p.grl'), 'use a;\nfn main() { if a::public_g() != 2 { host::exit(1); } }\n');
  writeFileSync(join(dir, 'a.grl'), A + 'pub fn public_g() -> u64 { g() }\n');
  const auto = edit('a::g', 'fn g() -> u64 { 1 + 1 }', ['--module-root', '.', '--dry-run']);
  assert.deepEqual(auto.field('test').sort(), ['tests/t_f.grl not-run:unaffected', 'tests/t_p.grl executed:passed'], auto.out);
  assert.deepEqual(auto.field('tests'), ['selected 2 ran 1 reused 0 unaffected 1 failed 0'], auto.out);
  // The review record: proved by the check, exercised by one of the two tests, nothing assumed.
  assert.deepEqual(auto.field('review'), ['fn a::g proved checked tested 1/2 assumed unsafe 0 host 0 measured none'], auto.out);
  assert.deepEqual(trust.field('review'), ['fn a::g proved checked tested 0/0 assumed unsafe 0 host 0 measured none'], trust.out);
  // A foreign declaration's effect claims are trusted, not proved: the review lists them as assumed.
  writeFileSync(join(dir, 'a.grl'), A + 'pub fn public_g() -> u64 { g() }\npub extern "C" lib "c" fn labs(x: i64) -> i64;\n');
  const claimed = edit('a::labs', '$no_alloc $no_panic pub extern "C" lib "c" fn labs(x: i64) -> i64;', ['--test', 't_f.grl', '--dry-run']);
  assert.ok(claimed.field('contract').includes('+ unsafe assumed labs'), claimed.out);
  assert.deepEqual(claimed.field('review'), ['fn a::labs proved checked tested 0/1 assumed unsafe 0 host 0 effects no_alloc+no_panic measured none'], claimed.out);
  checks += 16;
  console.log(`edit: ${checks} receipt checks passed`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
