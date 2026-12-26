// bun tests/mir/raw-pointer-offset.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../..');
const source = join(import.meta.dir, 'raw-pointer-offset.grl');
const tmp = mkdtempSync(join(tmpdir(), 'raw-pointer-offset-'));
function run(cmd, ...args) {
  return spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 90000,
    env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' } });
}
try {
  for (const backend of ['mir-native', 'mir-llvm']) {
    const output = join(tmp, backend);
    const target = `--backend=${backend}`;
    const strict = run(compiler, target, '--mir-stats', '--mir-strict', output + '.raw.s', source);
    assert.equal(strict.status, 0, strict.stdout + strict.stderr);
    assert.match(strict.stdout, /mir-stats: lowered=5 skipped=0/);
    const build = run(compiler, 'build', target, '--dump-mir', '--no-cache', '-o', output, source);
    assert.equal(build.status, 0, build.stdout + build.stderr);
    const mir = readFileSync(output + '.s.mir', 'utf8');
    for (const fn of ['step', 'read_at', 'exercise', 'read_plain', 'main']) {
      const body = mir.split(`\nfn @f_4_main_${fn}(`)[1]?.split('\n}')[0];
      assert(body, `${backend}: ${fn} not in linked MIR`);
      if (fn === 'read_at' || fn === 'exercise') {
        assert.match(body, /= byte\.ptr %/);
        assert.doesNotMatch(body, /byte\.ptr inbounds|mul (nuw|nsw)/);
      }
      if (fn === 'step') assert.match(body, /overflow\.check/);
    }
    const aligned = run(output, '');
    assert.equal(aligned.status, 0, aligned.stderr);
    for (const arg of ['x', 'xx']) {
      const bad = run(output, arg);
      assert.equal(bad.signal, 'SIGABRT', `${backend} ${arg}: ${bad.stderr}`);
      assert.match(bad.stderr, /not 8-byte aligned for this raw pointer access/);
    }
    console.log(backend, 'raw pointer strides, wrapping, effects and alignment passed');
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
