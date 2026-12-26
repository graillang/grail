// Linux x86-64: bun tests/mir/vec-truncate/check.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../../..');
mkdirSync(join(root, '.work'), { recursive: true });
const dir = mkdtempSync(join(root, '.work/vec-truncate-'));
const env = { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2', GRAIL_CACHE_DIR: join(dir, 'cache') };
function run(status, binary, ...args) {
  const p = spawnSync(binary, args, { cwd: root, env, encoding: 'utf8', timeout: 90000 });
  assert.equal(p.status, status, `${p.error ?? p.signal ?? ''} ${p.stdout}${p.stderr}`);
  return p.stdout + p.stderr;
}

// Removed elements run back to front; each pair drops in index order. Only the
// fresh elements pushed after the second clear should drop at scope exit.
const trace = 'drop 4\ndrop 3\nkept words\ndrop 2\ndrop 1\nend words\ndrop 5\n'
  + 'drop 10\ndrop 11\ndrop 8\ndrop 9\nkept pair\ndrop 6\ndrop 7\nend pairs\ndrop 12\ndrop 13\n';
function checkDispatch(mir, fn, symbol, runtime, arity) {
  const body = mir.match(new RegExp(`^fn @f_4_main_${fn}\\([^]*?^}`, 'm'))?.[0];
  assert(body, `missing ${fn}`);
  assert.equal(body.match(new RegExp(`func\\.addr @\\.${symbol}`, 'g'))?.length, 3, body);
  const calls = [...body.matchAll(new RegExp(`call @${runtime}\\(([^)]*)\\)`, 'g'))];
  assert.deepEqual(calls.map(m => m[1].split(',').length), [arity, arity, arity], body);
}

try {
  for (const name of ['plain', 'owned', 'unsupported']) {
    const source = join(import.meta.dir, `${name}.grl`);
    const base = join(dir, name);
    run(0, compiler, 'build', '--no-cache', '-o', base, source);
    const expected = run(0, base);
    assert.equal(expected, name === 'owned' ? trace : '');
    for (const backend of ['mir-native', 'mir-llvm']) {
      const flags = [`--backend=${backend}`, '--dump-mir', '--mir-stats'];
      const out = `${base}-${backend}`;
      const strict = run(name === 'plain' ? 0 : 1, compiler, ...flags, '--mir-strict', out + '.raw.s', source);
      run(0, compiler, 'build', ...flags, '--no-cache', '-o', out, source);
      const mir = readFileSync(out + '.s.mir', 'utf8');
      if (name === 'plain') {
        assert.match(strict, /mir-stats: lowered=1 skipped=0\b/);
        assert.match(mir, /call @rt_vec_truncate4\(/);
        assert.doesNotMatch(mir, /func\.addr @\.[PD]/);
      } else if (name === 'owned') {
        // All four source bodies lower. The helper bodies themselves are still native.
        assert.match(strict, /error: --mir-strict:/);
        assert.match(strict, /mir-stats: lowered=4 skipped=[1-9]/);
        assert.match(strict, /: native drop helper/);
        assert.doesNotMatch(strict, /skip (?!\.\w+: native drop helper)/);
        checkDispatch(mir, 'words', 'D', 'rt_vec_truncate', 3);
        checkDispatch(mir, 'pairs', 'P', 'rt_vec_truncatew', 4);
      } else {
        assert.match(strict, /skip f_4_main_unsupported: native function ABI/);
        assert.doesNotMatch(mir, /^fn @f_4_main_unsupported\(/m);
        assert.match(mir, /^fn @f_4_main_shrink\(/m);
      }
      assert.equal(run(0, out), expected, out);
      console.log(`${backend} ${name} ok`);
    }
  }
  for (const backend of ['mir-native', 'mir-llvm']) {
    const error = run(1, compiler, 'build', `--backend=${backend}`, '--no-cache', '-o',
      join(dir, 'effect'), join(import.meta.dir, 'effect.grl'));
    assert.match(error, /error\[E6221\].*trim -> drop glue .* -> drop -> rt_new/);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
