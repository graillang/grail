// Linux x86-64: bun tests/mir/c-fields.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../..');
const dir = mkdtempSync(join(tmpdir(), 'grail-c-fields-'));
function run(status, binary, ...args) {
  const r = spawnSync(binary, args, { cwd: root, encoding: 'utf8', timeout: 90000,
    env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' } });
  assert.equal(r.status, status, `${r.error ?? r.signal ?? ''} ${r.stdout} ${r.stderr}`);
  return r.stdout;
}

try {
  for (const backend of ['mir-native', 'mir-llvm']) {
    const target = `--backend=${backend}`;
    const fallback = backend === 'mir-native' ? ['aligned'] : ['nested', 'indexed'];
    for (const [name, functions, skips] of [
      ['c-fields', ['check', 'main'], []],
      ['c-fields-fallback', ['aligned', 'nested', 'indexed', 'main'], fallback],
    ]) {
      const src = join(import.meta.dir, name + '.grl');
      const out = join(dir, `${backend}-${name}`);
      const stats = run(skips.length ? 1 : 0, compiler, target, '--mir-stats', '--mir-strict', out + '.raw.s', src);
      assert(stats.includes(`mir-stats: lowered=${functions.length - skips.length} skipped=${skips.length}`), stats);
      for (const fn of skips) assert(stats.includes(`skip f_4_main_${fn}:`), stats);

      // The driver includes library functions too. Verify that every supported source
      // body made it into the linked MIR, not just that the fallback executable works.
      run(0, compiler, 'build', target, '--dump-mir', '--no-cache', '-o', out, src);
      const mir = readFileSync(out + '.s.mir', 'utf8');
      for (const fn of functions) {
        assert.equal(mir.includes(`\nfn @f_4_main_${fn}(`), !skips.includes(fn), `${backend} ${name} ${fn}`);
      }
      assert.equal(run(0, out), '');
      console.log(backend, name, 'passed');
    }
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
