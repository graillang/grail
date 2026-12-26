// bun tests/mir/indexed-loop.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../..');
const source = join(import.meta.dir, 'indexed-loop.grl');
const tmp = mkdtempSync(join(tmpdir(), 'indexed-loop-'));
function run(cmd, ...args) {
  const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 90000,
    env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' } });
  assert.equal(r.status, 0, `${r.error ?? r.signal ?? ''} ${r.stdout} ${r.stderr}`);
  return r.stdout;
}
try {
  for (const backend of ['mir-native', 'mir-llvm']) {
    const output = join(tmp, backend);
    const target = `--backend=${backend}`;
    const stats = run(compiler, target, '--mir-stats', '--dump-mir', '--mir-strict', output + '.raw.s', source);
    assert.match(stats, /mir-stats: lowered=3 skipped=0/);
    run(compiler, 'build', target, '--dump-mir', '--no-cache', '-o', output, source);
    const mir = readFileSync(output + '.s.mir', 'utf8');
    for (const fn of ['visit', 'nested', 'main']) assert(mir.includes(`\nfn @f_4_main_${fn}(`), fn);
    assert.equal(run(output), '');
    console.log(backend, 'indexed iteration, early exits and nested indices passed');
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
