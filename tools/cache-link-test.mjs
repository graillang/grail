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
    writeFileSync(join(cwd, 'a.grl'), `error Bad { No }
fn may(f:bool)->!u64 { if f { return Bad::No; } return 1; }
fn main(){ ${which === 'b' ? 'println(0);' : ''} println(may(false) ?? 0); }
`);
    const log = check(cwd, join(base, 'store'), flags, which === 'b' ? '0\n1' : '1');
    if (which === order[1]) assert.match(log, /body record: 1 bodies applied from it, 2 noted/, log);
  }
}

function symbols(flags, second) {
  const cwd = join(work, `symbols-${second}-${flags.join('')}`);
  mkdirSync(cwd, { recursive: true });
  writeFileSync(join(cwd, 'a.grl'), 'module a;\npub fn b_c(x:u64)->u64 {x+1}\n');
  writeFileSync(join(cwd, 'a_b.grl'), `module a_b;\npub fn ${second}(x:u64)->u64 {x+2}\n`);
  writeFileSync(join(cwd, 'entry.grl'), `use a;\nuse a_b;\nfn main(){ println(a::b_c(1)); println(a_b::${second}(1)); }\n`);
  check(cwd, join(work, 'symbols-store'), flags, '2\n3', 'entry.grl');
}

try {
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
