// Closed scalar SSA subset shared by the independent ownership readers.
// Derive predecessors and value availability from the dump, not cached
// dominators, PHI annotations or SSA allocation order.
import assert from 'node:assert/strict';

export function blocksOf(symbol, lines, { drops = false } = {}) {
  const blocks = new Map();
  let bb;
  for (const line of lines) {
    if (!bb) {
      const id = /^(bb\d+):$/.exec(line)?.[1];
      assert.ok(id && !blocks.has(id), `${symbol}: unexpected ${line}`);
      bb = { id, prev: new Map(), code: [] };
      blocks.set(id, bb);
    } else if (/^  (?:%|memcpy |store )/.test(line)) bb.code.push(line);
    else if (drops && line.startsWith('  call @.P')) bb.code.push(line);
    else if (drops && line === '  ret') {
      bb.next = [];
      bb = undefined;
    } else {
      const term = /^  (?:ret (%\d+)|br (bb\d+)|condbr (%\d+), (bb\d+), (bb\d+))$/.exec(line);
      assert.ok(term, `${symbol} ${bb.id}: unexpected ${line}`);
      bb.ret = term[1];
      bb.cond = term[3];
      bb.next = bb.ret ? [] : term[2] ? [term[2]] : [term[4], term[5]];
      bb = undefined;
    }
  }
  const entry = blocks.get('bb0');
  assert.ok(entry && !bb, `${symbol}: missing entry or terminator`);
  for (const b of blocks.values()) for (const id of b.next) {
    assert.ok(id !== 'bb0' && blocks.has(id), `${symbol}: invalid target ${id}`);
    blocks.get(id).prev.set(b.id, b);
  }
  // Check dominance independently of the data-flow analysis. A backedge must
  // not make an otherwise unavailable operand visible on first entry.
  const reachable = new Set([entry]);
  for (const b of reachable) for (const id of b.next) reachable.add(blocks.get(id));
  assert.equal(reachable.size, blocks.size, `${symbol}: unreachable blocks`);
  return { entry, blocks, reachable };
}

export function graph(symbol, lines) {
  const { entry, blocks, reachable } = blocksOf(symbol, lines);
  const values = new Map();
  for (const b of reachable) {
    b.defs = b.code.map((line, index) => {
      const def = /^  (%[1-9]\d*): (&u64|u64|bool) = (.+)$/.exec(line);
      assert.ok(def && !values.has(def[1]), `${symbol} ${b.id}: unexpected ${line}`);
      const [, id, type, expr] = def;
      const value = { id, type, expr, b, index };
      values.set(id, value);
      return value;
    });
  }
  function read(id, type, b, index = b.code.length) {
    const v = values.get(id);
    const where = `${symbol} ${b.id}: unavailable ${type} ${id}`;
    assert.ok(v?.type === type, where);
    if (v.b === b) assert.ok(v.index < index, where);
    else {
      const ancestors = new Set([b]);
      for (const p of ancestors) {
        assert.ok(p !== entry, where);
        for (const before of p.prev.values()) if (before !== v.b) ancestors.add(before);
      }
    }
    return v;
  }
  return { entry, blocks, values, read, reachable };
}

export function checkModule(all, mir, verify, stats) {
  const pending = new Map(all);
  const preamble = '; grail mir 1.0 module grail\n';
  assert.ok(mir.startsWith(preamble), 'missing MIR module header');
  const bodies = mir.slice(preamble.length).split('\n}\n');
  // Match a complete, closed module: no missing, duplicate or external bodies.
  assert.equal(bodies.pop(), '');
  for (const body of bodies) {
    const [header, ...lines] = body.split('\n');
    const symbol = /^fn @(\w+)\(/.exec(header)?.[1];
    assert.ok(symbol && pending.get(symbol)?.header === header, `unexpected header: ${header}`);
    pending.delete(symbol);
    if (symbol === 'f_4_main_main') assert.deepEqual(lines, ['bb0:', '  ret']);
    else verify(symbol, lines, all, stats);
  }
  assert.equal(pending.size, 0, 'missing body');
  return stats;
}

// A linked fixture also contains the standard library. Select the complete
// main module, never a caller-provided subset of its names. A call to an
// external definition still fails: it has no local contract.
export function mainModule(mir) {
  const lines = mir.split('\n');
  const selected = [lines[0]];
  let main = false;
  for (const line of lines.slice(1)) {
    assert.ok(!line.startsWith('extern fn @f_4_main_'), `missing body: ${line}`);
    if (line.startsWith('fn @f_4_main_')) main = true;
    if (main) selected.push(line);
    if (line === '}') main = false;
  }
  return selected.join('\n') + '\n';
}
