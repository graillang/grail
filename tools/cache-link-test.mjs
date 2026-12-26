// Shared-store linking regressions. Each pair builds from independent directories, with
// the same relative path and a single shared, initially empty, store.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const compiler = buildCompiler();
const work = mkdtempSync(join(root, '.work/link-test-'));
function check(cwd, store, flags, expected, entry = 'a.grl') {
  const env = { ...process.env, GRAIL_CACHE_DIR: store, GRAIL_HOME: root, GRAIL_FN_CACHE: '1', GRAIL_DEBUG: '1' };
  const result = spawnSync(compiler, ['build', '--module-root', '.', ...flags, '-o', 'bin', entry], { cwd, env, encoding: 'utf8' });
  const log = result.stdout + result.stderr;
  assert.equal(result.status, 0, log);
  const run = spawnSync('./bin', [], { cwd, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout.trim(), expected);
  return log;
}

function descriptors(flags, order) {
  const base = join(work, order + flags.join(''));
  for (const which of order) {
    const cwd = join(base, which);
    mkdirSync(cwd, { recursive: true });
    writeFileSync(join(cwd, 'a.grl'), `$derive(Error)
enum Bad { No }
fn may(f: bool) -> Bad!u64 { if f { return Bad::No; } return 1; }
fn main(){ ${which === 'b' ? 'println("0");' : ''} println(f"{may(false) ?? 0}"); }
`);
    const log = check(cwd, join(base, 'store'), flags, which === 'b' ? '0\n1' : '1');
    // may and the derived Error.message are unchanged; main alone must be rebuilt.
    // main carries an f-string virtual file, so dr_note omits main (2 noted) while still
    // replaying both unchanged bodies (may + derived Error.message) from the body record.
    if (which === order[1]) assert.match(log, /body record: 2 bodies applied from it, 2 noted/, log);
  }
  const plainBase = join(work, 'plain-' + order + flags.join(''));
  for (const which of order) {
    const cwd = join(plainBase, which);
    mkdirSync(cwd, { recursive: true });
    writeFileSync(join(cwd, 'a.grl'), `$derive(Error)
enum Bad { No }
fn may(f: bool) -> Bad!u64 { if f { return Bad::No; } return 1; }
fn main(){ ${which === 'b' ? 'println("0");' : ''} if (may(false) ?? 0) == 1 { println("1"); } }
`);
    const log = check(cwd, join(plainBase, 'store'), flags, which === 'b' ? '0\n1' : '1');
    if (which === order[1]) assert.match(log, /body record: 2 bodies applied from it, 3 noted/, log);
  }
}

function symbols(flags, second) {
  const cwd = join(work, `symbols-${second}-${flags.join('')}`);
  mkdirSync(cwd, { recursive: true });
  writeFileSync(join(cwd, 'a.grl'), 'module a;\npub fn b_c(x:u64)->u64 {x+1}\n');
  writeFileSync(join(cwd, 'a_b.grl'), `module a_b;\npub fn ${second}(x:u64)->u64 {x+2}\n`);
  writeFileSync(join(cwd, 'entry.grl'), `use a;\nuse a_b;\nfn main(){ println(f"{a::b_c(1)}"); println(f"{a_b::${second}(1)}"); }\n`);
  check(cwd, join(work, 'symbols-store'), flags, '2\n3', 'entry.grl');
}

// A nested closure whose expression body ends in postfix `.*`: the lexer moves the dereference in
// front of its chain, so the body's first token starts after its last ends. The closure's unit key
// took its text from those two tokens and underflowed (an arithmetic-overflow abort in `check`).
function closureDeref(flags) {
  const cwd = join(work, `closure-deref${flags.join('')}`);
  mkdirSync(cwd, { recursive: true });
  writeFileSync(join(cwd, 'a.grl'), `fn apply(x: u64, g: Fn(&u64, u64) -> u64) -> u64 { return g(&x, 0); }
fn run(f: Fn(u64) -> u64) -> u64 { return f(1); }
fn main() {
    println(f"{run(|k: u64| -> u64 {
        return apply(k, |v: &u64, u: u64| -> u64 v.*);
    })}");
}
`);
  for (let i = 0; i < 2; i++) check(cwd, join(cwd, 'store'), flags, '1');
  // The same with one closure per argument: `|x| x.*` as a method argument (mod-style's crash).
  writeFileSync(join(cwd, 'a.grl'), 'use iter;\nfn main() {\n    w := []u64[4, 1, 7];\n    println(f"{w.iter().find(|x| x.* > 7).map(|x| x.*) ?? 0}");\n}\n');
  for (let i = 0; i < 2; i++) check(cwd, join(cwd, 'store'), flags, '0');
}

try {
  for (const flags of [[], ['--release']]) closureDeref(flags);
  console.log('Closure unit keys cover expression bodies that end in a postfix dereference');
  for (const flags of [[], ['--release'], ['--whole-program']]) {
    symbols(flags, 'c');
    symbols(flags, 'z');
  }
  console.log('Length-delimited symbols verified');
  for (const flags of [[], ['--release']]) {
    descriptors(flags, 'ab');
    descriptors(flags, 'ba');
  }
  console.log('Shared-store error descriptors verified in both orders');
} finally {
  rmSync(work, { recursive: true, force: true });
}
