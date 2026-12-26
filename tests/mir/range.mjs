import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// No credit here for arithmetic the frontend has already discharged.
// A shadow proof must still have a real guard in this fixture's final MIR.
const names = ['floor', 'odd', 'shrunk', 'keep'];
const expected = [['-', 3, 106, 11], ['/', 4, 105, 0], ['*', 6, 106, 12], ['*', 8, 106, 12]];

export function checkRanges(source, path, dump, shadow) {
  const rows = shadow.trimEnd().split('\n').map(s => s.split(' ')).filter(r => r[1]?.startsWith('f_4_main_'));
  assert.equal(rows.length, 4);
  const hex = Buffer.from(path).toString('hex');
  const file = dump.match(new RegExp(`^; file (\\d+) ${hex}$`, 'm'))?.[1];
  assert.ok(file);
  for (const [i, symbol] of names.entries()) {
    const [tag, name, id, site, loc, kind, sub, ty, a, b, rule, witness, status] = rows[i];
    const [op, line, check, subop] = expected[i];
    const col = source.split('\n')[line - 1].indexOf(` ${op} `) + 2;
    assert.ok(col > 1);
    assert.equal(rows[i].length, 13);
    assert.deepEqual([tag, name, kind, sub], ['check', `f_4_main_${symbol}`, String(check), String(subop)]);
    assert.match(id, /^[1-9]\d*$/);
    assert.match(site, /^[1-9]\d*$/);
    assert.equal(site, loc);
    assert.ok(dump.includes(`; loc ${loc} ${file} ${line} ${col}\n`));
    assert.match(a, /^[1-9]\d*$/);
    const body = dump.split(`fn @${name}(`)[1].split('\n}')[0];
    if (check === 105) {
      assert.deepEqual([ty, b], ['0', '0']);
      assert.ok(body.includes(`zero.check %${a} ; site ${site} loc ${loc}`));
    } else {
      assert.match(b, /^[1-9]\d*$/);
      assert.ok(body.includes(`%${id}: u64 = overflow.check %${a}, %${b} ; site ${site} loc ${loc} op ${op === '-' ? 'sub' : 'mul'}`));
    }
    assert.deepEqual([rule, witness, status], i === 3 ? ['0', '0', 'checked'] : ['4', '0', 'proved']);
  }
}

if (import.meta.main) {
  const compiler = resolve(process.argv[2]);
  const root = resolve(import.meta.dir, '../..');
  const source = readFileSync(join(import.meta.dir, 'range.grl'), 'utf8');
  mkdirSync(join(root, '.work'), { recursive: true });
  const dir = mkdtempSync(join(root, '.work/range-'));
  const src = join(dir, 'range source.grl');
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
      checkRanges(source, src, dump, shadow);
      for (const bad of [shadow.replace('4 0 proved', '1 0 proved'), shadow.replace('4 0 proved', '4 0 rejected'),
          shadow.replace('4 0 proved', '4 1 proved'), shadow.replace(' 0 0 checked', ' 4 0 proved'),
          shadow.replace(/^check .*\n/m, ''), shadow.replace(' 106 11 ', ' 106 10 ')]) {
        assert.notEqual(bad, shadow);
        assert.throws(() => checkRanges(source, src, dump, bad));
      }
      const exe = out + '-linked';
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', exe, src);
      checkRanges(source, src, readFileSync(exe + '.s.mir', 'utf8'), readFileSync(exe + '.s.mir.shadow', 'utf8'));
      assert.equal(run(exe), '');
      console.log(`${backend}: 3 checked range proofs, 1 unsafe product guarded, 6 report corruptions rejected, linked ok`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
