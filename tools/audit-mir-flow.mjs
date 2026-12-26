// Replay the small straight-line word grammar against the *final* dump.
// This pass does not consult the solver's claim, rule or proof status.
import assert from 'node:assert/strict';

const arithmetic = new Map([['43', 'add'], ['45', 'sub'], ['42', 'mul']]);

export function verifyFlow(fn, lines, { nodes, binds, root, literals }, guard) {
  const values = new Map(), nonzero = new Set(), defined = new Set();
  const results = new Map(binds.map(([, id, result, witness, reason]) => [id, { result, witness, reason }]));
  const resultIds = new Set(binds.map(([, , result]) => result));
  let pos = 0;
  const expect = text => assert.equal(lines[pos++], text, `${fn} expected ${text}`);
  function define(type, expr, wanted) {
    const line = lines[pos++];
    const id = /^  %([1-9]\d*): /.exec(line)?.[1];
    assert.ok(id && !defined.has(id), `${fn} bad definition: ${line}`);
    if (wanted) assert.equal(id, wanted, `${fn} result of ${expr}`);
    assert.equal(line, `  %${id}: ${type} = ${expr}`, `${fn} at %${id}`);
    defined.add(id);
    return id;
  }
  function value(node) {
    assert.ok(values.has(node), `${fn} missing value for node ${node}`);
    return values.get(node);
  }
  const args = nodes.filter(([, , op]) => op === '1' || op === '3').map(([, , op]) => op === '3' ? '&u64' : 'u64');
  const params = lines[pos++].split('(')[1].split(')')[0];
  assert.deepEqual(params ? params.split(', ').map(p => p.split(': ')[1]) : [], args, `${fn} parameter types`);
  assert.ok(lines[0].endsWith(') -> u64 {'), `${fn} return type`);
  expect('bb0:');
  for (const [, id, op, a, b, literal] of nodes) {
    if (op === '1' || op === '3') {
      values.set(id, define(args[literal], `param #${literal}`));
      continue;
    }
    if (op === '2') {
      // A folded result can outlive both literal definitions. An absent
      // leaf can only feed a recomputed fold, never a surviving operation.
      const next = /^  %(\d+): /.exec(lines[pos])?.[1];
      if (next && !resultIds.has(next) && lines[pos].endsWith(`: u64 = const.int ${literal}`)) {
        values.set(id, define('u64', `const.int ${literal}`));
      }
      continue;
    }
    const { result, witness, reason } = results.get(id);
    if (reason === 'constant' && literals.has(id) && lines[pos]?.startsWith(`  %${result}: u64 = const.int `)) {
      values.set(id, define('u64', `const.int ${literals.get(id)}`, result));
      continue;
    }
    const x = value(a), y = value(b);
    if (op === '91') {
      const address = define('u64', `op53 %${x}`);
      const length = define('u64', `const.int ${nodes[a - 1][3]}`);
      const stride = define('u64', 'const.int 8');
      expect(`  bounds.check %${y}, %${length} ; ${guard(witness)}`);
      const slot = define('u64', `call @rt_aslotu(%${address}, %${y}, %${stride})`);
      const ptr = define('*u64', `op54 %${slot}`);
      define('u64', `load %${ptr}`, result);
    } else if (op === '47' || op === '37') {
      const site = reason === 'checked' ? guard(witness, y) : null;
      if (site && lines[pos]?.startsWith('  zero.check ')) {
        expect(`  zero.check %${y} ; ${site}`);
        nonzero.add(y);
      } else {
        assert.ok(nonzero.has(y) || literals.get(b) > 0n, `${fn} unguarded divisor %${y}`);
      }
      define('u64', `${op === '47' ? 'div' : 'rem'} %${x}, %${y}`, result);
    } else {
      const kind = arithmetic.get(op);
      assert.ok(kind, `${fn} unexpected op ${op}`);
      const expr = reason === 'checked'
        ? `overflow.check %${x}, %${y} ; ${guard(witness)} op ${kind}`
        : `${kind} nuw %${x}, %${y}`; // Source identity or exact prior, verified by ledger.
      define('u64', expr, result);
    }
    values.set(id, result);
  }
  expect(`  ret %${value(root)}`);
  assert.equal(pos, lines.length, `${fn} extra instructions`);
}
