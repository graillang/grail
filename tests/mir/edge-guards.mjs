import assert from 'node:assert/strict';

// Only the unit step follows from i < v.len(). Its guard is still present
// before SCCP. Later simplification is independent of the shadow result.
export function checkEdges(dump, shadow) {
  const rows = shadow.trimEnd().split('\n').map(l => l.split(' ')).filter(r => r[1]?.startsWith('f_4_main_'));
  assert.equal(rows.length, 2);
  for (const [i, name] of ['scan', 'wider'].entries()) {
    const [tag, fn, id, site, loc, kind, op, ty, x, step, rule, witness, status] = rows[i];
    assert.deepEqual([tag, fn, loc, kind, op, ty], ['check', `f_4_main_${name}`, site, '106', '10', '9']);
    const body = dump.split(`fn @${fn}(`)[1].split('\n}')[0];
    const header = body.split('\n').find(l => l.startsWith(`  %${x}: u64 = phi `));
    assert.ok(header?.endsWith(`: %${id}]`));
    assert.ok(body.includes(`%${step}: u64 = const.int ${i + 1}\n`));
    const test = /  %(\d+): u64 = call @rt_len\(%1\)\n  %(\d+): bool = icmp %(\d+), %\1 ; cc 2\n  condbr %\2, bb3, bb2\n/.exec(body);
    assert.equal(test?.[3], x);
    if (i === 0) {
      assert.deepEqual([rule, witness, status], ['6', test[2], 'proved']);
      assert.ok(body.includes(`%${id}: u64 = add nuw %${x}, %${step}\n`));
    } else {
      assert.deepEqual([rule, witness, status], ['0', '0', 'checked']);
      assert.ok(body.includes(`%${id}: u64 = overflow.check %${x}, %${step} ; site ${site} loc ${loc} op add\n`));
    }
  }
}

if (import.meta.main) {
  const { readFileSync } = await import('node:fs');
  const path = process.argv[2];
  const dump = readFileSync(path, 'utf8');
  const shadow = readFileSync(path + '.shadow', 'utf8');
  checkEdges(dump, shadow);
  for (const bad of [shadow.replace(/ 6 \d+ proved/, ' 6 0 proved'),
      shadow.replace(' 6 ', ' 3 '), shadow.replace(' proved', ' rejected'),
      shadow.replace(' 0 0 checked', ' 6 27 proved')]) {
    assert.notEqual(bad, shadow);
    assert.throws(() => checkEdges(dump, bad));
  }
  for (const bad of [dump.replace(' ; cc 2', ' ; cc 3'), dump.replace('const.int 2\n', 'const.int 1\n'),
      dump.replace('bb3, bb2', 'bb2, bb3'), dump.replace(/, \[bb\d+: %\d+\]/, '')]) {
    assert.notEqual(bad, dump);
    assert.throws(() => checkEdges(bad, shadow));
  }
  console.log('unit step proved, wider step checked, eight mutations rejected');
}
