// Linux x86-64: bun tests/mir/enum-options/check.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const compiler = resolve(process.argv[2]);
const dir = mkdtempSync(join(tmpdir(), 'grail-option-'));
const root = resolve(import.meta.dir, '../../..');
const run = (binary, ...args) => spawnSync(binary, args, {
  cwd: root, encoding: 'utf8', env: { ...process.env, GRAIL_HOME: root }, timeout: 90000,
});
const cases = [
  ['tag', 4], ['payload', 9], ['narrow', 6], ['evaluation', 3, 'called\n'.repeat(4)],
  ['drop', null, 'dropped\nbetween\ndropped\ndone\n'], ['fallback', null],
];
try {
  for (const backend of ['mir-native', 'mir-llvm']) {
    for (const [name, count, expected = ''] of cases) {
      const file = join(import.meta.dir, name + '.grl');
      const out = join(dir, `${backend}-${name}`);
      if (count) {
        const strict = run(compiler, `--backend=${backend}`, '--mir-stats', '--dump-mir',
          '--mir-strict', out + '.raw.s', file);
        assert.equal(strict.status, 0, strict.stdout + strict.stderr);
        assert(strict.stdout.includes(`mir-stats: lowered=${count} skipped=0`), strict.stdout);
      }
      const result = run(compiler, 'build', `--backend=${backend}`, '--no-cache', '--mir-stats',
        '--dump-mir', '-o', out, file);
      assert.equal(result.status, 0, result.stdout + result.stderr);
      const mir = readFileSync(out + '.s.mir', 'utf8');
      if (count) {
        const bodies = [...readFileSync(out + '.raw.s.mir', 'utf8').matchAll(/^fn @([^ (]+)\(/gm)];
        assert.equal(bodies.length, count);
        for (const [, fn] of bodies) assert(mir.includes(`\nfn @${fn}(`), `${name}: missing ${fn}`);
      } else if (name === 'fallback') {
        assert.match(result.stdout, /skip f_4_main_differs:/);
        assert.doesNotMatch(mir, /^fn @f_4_main_differs\(/m);
      } else {
        for (const fn of ['empty', 'has']) assert(mir.includes(`\nfn @f_4_main_${fn}(`), fn);
      }
      const p = run(out);
      assert.equal(p.status, 0, `${name}: ${p.stderr}`);
      assert.equal(p.stdout, expected, name);
      console.log(`${backend} ${name} ok`);
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
