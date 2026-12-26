// Linux x86-64: bun tests/mir/rodata/check.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../../..');
const dir = mkdtempSync(join(tmpdir(), 'grail-rodata-'));
const run = (binary, ...args) => spawnSync(binary, args, {
  cwd: root, encoding: 'utf8', env: { ...process.env, GRAIL_HOME: root }, timeout: 90000,
});
try {
  for (const backend of ['mir-native', 'mir-llvm']) {
    for (const name of ['payload', 'bounds']) {
      const file = join(import.meta.dir, name + '.grl');
      const out = join(dir, `${backend}-${name}`);
      const flags = [`--backend=${backend}`, '--dump-mir', '--mir-stats'];
      const strict = run(compiler, ...flags, '--mir-strict', out + '.raw.s', file);
      assert.equal(strict.status, 0, strict.stdout + strict.stderr);
      assert.match(strict.stdout, /mir-stats: lowered=2 skipped=0\b/);

      // The linked build includes library bodies. Check that neither source body fell back.
      const build = run(compiler, 'build', ...flags, '--no-cache', '-o', out, file);
      assert.equal(build.status, 0, build.stdout + build.stderr);
      const mir = readFileSync(out + '.s.mir', 'utf8');
      for (const fn of ['main', name === 'bounds' ? 'note' : 'color']) {
        assert(mir.includes(`\nfn @f_4_main_${fn}(`), `${name}: missing ${fn}`);
      }
      const p = run(out);
      if (name === 'bounds') {
        assert.equal(p.signal, 'SIGABRT');
        assert.equal(p.stdout, '');
        assert.equal(p.stderr, 'error: index 3 out of bounds for length 3\n');
      } else {
        assert.equal(p.status, 0, p.stderr);
        assert.equal(p.stdout, 'red\0!\nchecked\n');
        assert.equal(p.stderr, '');
      }
      console.log(`${backend} ${name} ok`);
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
