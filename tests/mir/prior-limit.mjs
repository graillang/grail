import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Each function has two guards. Equal or wider bounds imply the second
// check only for the same index; for arithmetic the RHS must not grow.
const cases = [
  ['first_large', 0, 4, 3, false], ['same', 0, 4, 4, true],
  ['first_small', 0, 3, 4, true], ['different', 0, 4, 4, false],
  ['add', 10, 7, 5, true], ['sub', 11, 7, 5, true],
  ['mul', 12, 7, 5, true], ['harder', 10, 5, 7, false],
];
export const priorTraps = [['x', 'index 3 out of bounds for length 3'], ['xx', 'index 4 out of bounds for length 4'],
  ['xxx', 'arithmetic overflow']];

export function checkPrior(dump, shadow) {
  const rows = shadow.trimEnd().split('\n').map(l => l.split(' ')).filter(r => r[1]?.startsWith('f_4_main_'));
  assert.equal(rows.length, 2 * cases.length);
  for (const [k, [name, op, first, second, safe]] of cases.entries()) {
    const fn = `f_4_main_${name}`;
    const [a, b] = rows.slice(2 * k, 2 * k + 2);
    const body = dump.split(`fn @${fn}(`)[1].split('\n}')[0];
    assert.equal(a[8] === b[8], name !== 'different');
    assert.notEqual(a[9], b[9]);
    assert.notEqual(a[3], b[3]);
    assert.deepEqual(a.slice(10), ['0', '0', 'checked']);
    assert.deepEqual(b.slice(10), safe ? ['5', a[2], 'proved'] : ['0', '0', 'checked']);
    for (const [r, value] of [[a, first], [b, second]]) {
      assert.deepEqual(r.slice(0, 2), ['check', fn]);
      assert.deepEqual(r.slice(4, 7), [r[3], op ? '106' : '104', String(op)]);
      assert.ok(body.includes(`%${r[9]}: u64 = const.int ${value}\n`));
      assert.ok(body.includes(`${op ? 'overflow' : 'bounds'}.check %${r[8]}, %${r[9]} ; site ${r[3]} loc ${r[4]}`));
    }
  }
}

if (import.meta.main) {
  const compiler = resolve(process.argv[2]);
  const root = resolve(import.meta.dir, '../..');
  const source = readFileSync(join(import.meta.dir, 'prior-limit.grl'), 'utf8');
  mkdirSync(join(root, '.work'), { recursive: true });
  const dir = mkdtempSync(join(root, '.work/prior-'));
  const src = join(dir, 'prior source.grl');
  function run(binary, ...args) {
    const p = spawnSync(binary, args, { cwd: root, encoding: 'utf8', timeout: 90000,
      env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' } });
    assert.equal(p.status, 0, `${p.signal ?? p.error ?? ''} ${p.stdout}${p.stderr}`);
    return p.stdout;
  }
  try {
    writeFileSync(src, source);
    for (const backend of ['native', 'llvm', 'mir-native', 'mir-llvm']) {
      const flags = backend === 'native' ? [] : [`--backend=${backend}`];
      const out = join(dir, backend);
      assert.match(run(compiler, ...flags, '--mir-stats', '--dump-mir', '--mir-strict', out + '.s', src),
        /mir-stats: lowered=9 skipped=0/);
      const shadow = readFileSync(out + '.s.mir.shadow', 'utf8');
      const dump = readFileSync(out + '.s.mir', 'utf8');
      checkPrior(dump, shadow);
      for (const bad of [shadow.replace(' proved', ' rejected'), shadow.replace(/ 5 \d+ proved/, ' 5 0 proved'),
          shadow.replace(' 0 0 checked', ' 5 1 proved'), shadow.replace(/ 5 (\d+) proved/, ' 4 $1 proved')]) {
        assert.notEqual(bad, shadow);
        assert.throws(() => checkPrior(dump, bad));
      }
      assert.throws(() => checkPrior(dump.replace('bounds.check', 'omitted'), shadow));
      assert.throws(() => checkPrior(dump.replace('const.int 7', 'const.int 2'), shadow));
      const exe = out + '-linked';
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', exe, src);
      checkPrior(readFileSync(exe + '.s.mir', 'utf8'), readFileSync(exe + '.s.mir.shadow', 'utf8'));
      assert.equal(run(exe, ''), '');
      for (const [arg, reason] of priorTraps) {
        const p = spawnSync(exe, [arg], { encoding: 'utf8', timeout: 10000 });
        assert.equal(p.signal, 'SIGABRT');
        assert.equal(p.stdout, '');
        assert.equal(p.stderr.split('\n')[0], `error: ${reason}`);
      }
      console.log(`${backend}: five implications, six mutations rejected, linked ok and three traps`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
