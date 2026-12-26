// Audit final integer div/rem instructions, independently of the shadow
// decision and original guard count. This checks nonzero only, not the
// separate signed MIN/-1 overflow arm or arbitrary operand computation.
import assert from 'node:assert/strict';

// Read both arms from the terminator. In particular, never infer an
// edge from PHI annotations or treat a missing switch arm as unreachable.
function graph(fn, lines) {
  const blocks = new Map(), defs = new Map(), uses = [];
  let bb;
  for (let pos = 1; pos < lines.length; pos++) {
    const line = lines[pos];
    if (!bb && !blocks.size && line.startsWith('  local $')) continue;
    if (line.startsWith('bb')) {
      const id = /^(bb\d+):$/.exec(line)?.[1];
      assert.ok(id && !bb && !blocks.has(id), `${fn} unexpected block: ${line}`);
      bb = { id, prev: [], next: [], guards: new Map() };
      blocks.set(id, bb);
      continue;
    }
    assert.ok(bb && line.startsWith('  '), `${fn} outside block: ${line}`);
    const value = /^  (%[1-9]\d*): (.+?) = (.+)$/.exec(line);
    if (value) {
      const [, id, type, expr] = value;
      assert.ok(!defs.has(id), `${fn} duplicate ${id}`);
      const def = { bb, pos, id, type, expr };
      defs.set(id, def);
      if (/^(div|rem)\b/.test(expr)) uses.push(def);
    } else if (line.startsWith('  zero.check ')) {
      const id = /^  zero\.check (%\d+) ; site \d+ loc \d+$/.exec(line)?.[1];
      assert.ok(id, `${fn} invalid guard: ${line}`);
      if (!bb.guards.has(id)) bb.guards.set(id, pos);
    } else if (/^  (?:br |condbr |ret\b|unreachable|switch |<no-term>)/.test(line)) {
      const jump = /^  br (bb\d+)$/.exec(line) ?? /^  condbr %\d+, (bb\d+), (bb\d+)$/.exec(line);
      if (jump) bb.next = [...new Set(jump.slice(1))];
      else assert.ok(/^  (?:ret(?: %\d+)?|unreachable)$/.test(line), `${fn} unsupported terminator: ${line}`);
      bb.condition = /^  condbr (%\d+),/.exec(line)?.[1];
      bb.end = pos;
      bb = undefined;
    } else assert.ok(!line.startsWith('  %') && !line.includes(' = '), `${fn} bad definition: ${line}`);
  }
  const entry = blocks.get('bb0');
  assert.ok(entry && !bb, `${fn} missing entry or terminator`);
  const reachable = new Set([entry]);
  for (const block of reachable) {
    for (const id of block.next) {
      const target = blocks.get(id);
      assert.ok(target, `${fn} missing ${id}`);
      target.prev.push(block);
      reachable.add(target);
    }
  }
  assert.equal(reachable.size, blocks.size, `${fn} unreachable block`);
  return { defs, uses };
}

// Is there a backwards path to entry not passing the definition? For a
// guard, stop the search also at the definition: an earlier visit to a
// loop header checked a different dynamic value. Walk each block at most
// once per query, with a separate cursor for the initial partial block.
function covers(def, use, guard, edge) {
  function stop(bb, before) {
    const check = bb.guards.get(def.id);
    if (guard && check < before && (def.bb !== bb || def.pos < check)) return true;
    if (def.bb === bb && def.pos < before) return !guard;
    if (bb.id === 'bb0') return false;
  }
  const local = stop(use.bb, use.pos);
  if (local !== undefined) return local;
  const pending = new Set();
  function visit(bb) {
    for (const pred of bb.prev) {
      if (!pending.has(pred) && !edge?.(pred, bb)) pending.add(pred);
    }
  }
  visit(use.bb);
  for (const block of pending) {
    const done = stop(block, block.end);
    if (done === false) return false;
    if (done !== true) visit(block);
  }
  return true;
}

// Ask whether this particular edge is impossible when the divisor
// equals zero. Interpret constants at the comparison width, not as the
// unsigned decimal bit pattern printed in the dump.
function integer(def) {
  const literal = /^const\.int (\d+)$/.exec(def.expr);
  if (!literal) return undefined;
  const narrow = def.type.startsWith('i') ? BigInt.asIntN : BigInt.asUintN;
  return narrow(Number(def.type.slice(1)), BigInt(literal[1]));
}

function excludesZero(defs, operand, d, pred, target) {
  if (pred.next.length !== 2) return false;
  const cmp = defs.get(pred.condition);
  if (cmp?.bb !== pred || cmp.type !== 'bool') return false;
  const test = /^icmp (%\d+), (%\d+) ; cc ([0-5])$/.exec(cmp.expr);
  if (!test || (test[1] !== d.id && test[2] !== d.id)) return false;
  const lhs = operand(test[1], d.type, cmp), rhs = operand(test[2], d.type, cmp);
  // Put d on the left. CC_EQ, NE, LT, LE, GT, GE in mir.grl.
  const cc = lhs === d ? +test[3] : [0, 1, 4, 5, 2, 3][test[3]];
  const other = lhs === d ? rhs : lhs;
  const value = other === d ? 0n : integer(other);
  const taken = pred.next[0] === target.id;
  if (value === undefined) {
    // d > x, or !(d <= x), for arbitrary unsigned x.
    return d.type.startsWith('u') && (taken ? cc === 4 : cc === 3);
  }
  const atZero = [0n === value, 0n !== value, 0n < value, 0n <= value, 0n > value, 0n >= value];
  return taken !== atZero[cc];
}

// Prove a tiny pure, unsigned two-argument selector by its complete body.
// A positive input alone is not enough: if the other input were zero,
// the comparison must choose the positive one. When both are positive,
// either return is safe. Neither the symbol name nor its suffix is evidence.
function selector(d, operand, body) {
  const call = /^call @([^ (]+)\((%\d+), (%\d+)\)$/.exec(d.expr);
  if (!call || d.type !== 'u64') return false;
  const lines = body(call[1]);
  if (!lines || !/^fn @[^ (]+\(\w+: u64, \w+: u64\) -> u64 \{$/.test(lines[0]) || lines[1] !== 'bb0:') return false;
  const a = /^  (%[1-9]\d*): u64 = param #0$/.exec(lines[2])?.[1];
  const b = /^  (%[1-9]\d*): u64 = param #1$/.exec(lines[3])?.[1];
  const cmp = /^  (%[1-9]\d*): bool = icmp (%\d+), (%\d+) ; cc ([0-5])$/.exec(lines[4]);
  const cond = /^  condbr (%\d+), (bb\d+), (bb\d+)$/.exec(lines[5]);
  if (!a || !b || !cmp || !cond || new Set([a, b, cmp[1]]).size !== 3 || cmp[1] !== cond[1]) return false;
  if (!((cmp[2] === a && cmp[3] === b) || (cmp[2] === b && cmp[3] === a))) return false;
  const blocks = new Map();
  for (let i = 6; i < lines.length; i += 2) {
    const id = /^(bb[1-9]\d*):$/.exec(lines[i])?.[1];
    const term = /^  (?:br (bb\d+)|ret (%\d+))$/.exec(lines[i + 1]);
    if (!id || !term || blocks.has(id)) return false;
    blocks.set(id, term[1] ?? term[2]);
  }
  function result(id) {
    for (let i = 0; i < blocks.size; i++) {
      id = blocks.get(id);
      if (id === a || id === b) return id;
    }
  }
  const yes = result(cond[2]), no = result(cond[3]);
  if (!yes || !no) return false;
  const x = integer(operand(call[2], d.type, d)), y = integer(operand(call[3], d.type, d));
  if (x && y) return true;
  if (!x && !y) return false;
  const positive = x ? a : b;
  const greater = cmp[2] === positive;
  const test = [false, true, !greater, !greater, greater, greater][cmp[4]];
  return (test ? yes : no) === positive;
}

export function auditDivisors(fn, lines, totals, required, body) {
  const { defs, uses } = graph(fn, lines);
  function operand(id, type, use) {
    const def = defs.get(id);
    assert.ok(def && def.type === type && covers(def, use, false), `${fn} unavailable ${type} ${id} in ${use.bb.id}`);
    return def;
  }
  for (const use of uses) {
    const pair = /^(?:div|rem) (%\d+), (%\d+)$/.exec(use.expr);
    assert.ok(pair && /^[iu](?:8|16|32|64)$/.test(use.type), `${fn} unexpected division: ${use.expr}`);
    operand(pair[1], use.type, use);
    const d = operand(pair[2], use.type, use);
    if (d.expr.startsWith('phi ')) {
      const incoming = new Map(d.bb.prev.map(b => [b.id, b]));
      for (const arm of d.expr.slice(4).split(', ')) {
        const edge = /^\[(bb\d+): (%\d+)\]$/.exec(arm);
        const pred = edge && incoming.get(edge[1]);
        assert.ok(pred, `${fn} unexpected incoming edge ${arm}`);
        operand(edge[2], d.type, { bb: pred, pos: pred.end });
        incoming.delete(edge[1]);
      }
      assert.equal(incoming.size, 0, `${fn} missing input to ${d.id}`);
    }
    if (integer(d)) totals.constant++;
    else if (covers(d, use, true)) totals.guarded++;
    else if (covers(d, use, true, (p, t) => excludesZero(defs, operand, d, p, t))) totals.branch++;
    else if (selector(d, operand, body)) totals.selector++;
    else {
      assert.ok(!required, `${fn} ${use.bb.id} ${use.id} unresolved divisor ${d.id}`);
      totals.unresolved.push({ fn, block: use.bb.id, result: use.id, divisor: d.id });
    }
  }
}
