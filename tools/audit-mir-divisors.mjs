// Audit final integer div/rem instructions, independently of the shadow
// decision and original guard count. Nonzero and signed MIN/-1 are
// distinct obligations. This does not certify operand computation.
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
      bb = { id, start: pos, prev: [], next: [], guards: new Map() };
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
  return { blocks, defs, uses };
}

// Is there a backwards path to entry not passing the definition? For a
// guard, stop the search also at the definition: an earlier visit to a
// loop header checked a different dynamic value. Visit each block once
// per tracked condition plus the initial partial block.
function covers(def, use, guard, edge, condition) {
  function stop(bb, before) {
    const check = bb.guards.get(def.id);
    if (guard && check < before && (def.bb !== bb || def.pos < check)) return true;
    if (def.bb === bb && def.pos < before) return !guard;
    if (bb.id === 'bb0') return false;
  }
  const local = stop(use.bb, use.pos);
  if (local !== undefined) return local;
  const pending = [{ bb: use.bb }], seen = new Set();
  for (const { bb, want } of pending) {
    for (const from of bb.prev) {
      if (want?.phi.bb === bb && want.reject(from)) continue;
      if (edge?.(from, bb)) continue;
      const done = stop(from, from.end);
      if (done === false) return false;
      if (done) continue;
      // Trace at most one PHI constraint backwards. A new constraint
      // can replace an older one (losing information is conservative).
      // Never reuse a fact beyond the PHI definition on a loop backedge.
      const carry = condition?.(from, bb) ?? (want?.phi.bb === bb ? undefined : want);
      const key = `${from.id}:${carry?.key ?? '-'}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pending.push({ bb: from, want: carry });
    }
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

// The signed operation itself must not see MIN/-1. Recognize the
// exceptional fork and its effect on the actual operands, independently
// of nonzero evidence. No inference from mere presence of a trap.
function signedEdge(use, x, y, op, blocks, lines, operand, inputs) {
  const min = -(1n << BigInt(Number(use.type.slice(1)) - 1));
  const a = integer(x), b = integer(y);
  if ((a !== undefined && a !== min) || (b !== undefined && b !== -1n)) return 'constant';
  const normal = use.bb;
  if (normal.prev.length !== 1 || normal.start + 1 !== use.pos) return;
  const fork = normal.prev[0];
  if (fork.next.length !== 2 || fork.next[1] !== normal.id) return;
  const cond = operand(fork.condition, 'bool', { bb: fork, pos: fork.end });
  const pair = /^and (%\d+), (%\d+)$/.exec(cond.expr);
  if (!pair || cond.bb !== fork) return;
  function equality(id, v, n) {
    const cmp = operand(id, 'bool', cond);
    const m = /^icmp (%\d+), (%\d+) ; cc 0$/.exec(cmp.expr);
    if (!m || cmp.bb !== fork || m[1] !== v.id) return false;
    return operand(m[1], use.type, cmp) === v && integer(operand(m[2], use.type, cmp)) === n;
  }
  if (!equality(pair[1], x, min) || !equality(pair[2], y, -1n)) return;
  const exceptional = blocks.get(fork.next[0]);
  if (exceptional.prev.length !== 1 || exceptional.end !== exceptional.start + 2) return;
  if (op === 'div') {
    if (lines[exceptional.start + 1] === '  trap' && lines[exceptional.end] === '  unreachable') return 'trap';
    return;
  }
  if (normal.end !== use.pos + 1 || normal.next.length !== 1 || exceptional.next.length !== 1 ||
      normal.next[0] !== exceptional.next[0]) return;
  const join = blocks.get(normal.next[0]);
  if (join.prev.length !== 2) return;
  const phi = /^  (%\d+): (i\d+) = phi /.exec(lines[join.start + 1]);
  if (!phi || phi[2] !== use.type) return;
  const values = inputs(operand(phi[1], use.type, { bb: join, pos: join.end }));
  const zero = values.get(exceptional);
  if (values.get(normal) === use && zero.bb === exceptional && integer(zero) === 0n) return 'zero';
}

// Replay a rule 6 comparison on the final CFG, not on numeric instruction
// order or an optimizer assertion like nuw. Only the actual
// branch that rules out overflow is evidence.
function verifyEdge(g, defs, operand, inputs) {
  const label = `${g.fn} %${g.id} rule 6`;
  const cmp = defs.get('%' + g.witness), use = defs.get('%' + g.id);
  assert.ok(cmp?.type === 'bool' && cmp.bb.condition === cmp.id && cmp.bb.next.length === 2, `${label} missing fork`);
  assert.ok(use?.type === 'u64' && g.kind === '106' && g.ty === '9', `${label} missing arithmetic`);
  const test = /^icmp (%\d+), (%\d+) ; cc ([2-5])$/.exec(cmp.expr);
  assert.ok(test && (g.op === '10' || g.op === '11'), `${label} unsupported comparison or operation`);
  function value(id, site) {
    const v = operand(id, 'u64', site);
    if (v.expr.startsWith('phi ')) inputs(v);
    return v;
  }
  const a = value('%' + g.a, use), b = value('%' + g.b, use);
  const left = value(test[1], cmp), right = value(test[2], cmp);
  const add = g.op === '10', op = add ? 'add' : 'sub';
  const args = `${a.id}, ${b.id}`;
  assert.ok(use.expr === `${op} nuw ${args}` ||
    use.expr === `overflow.check ${args} ; site ${g.loc} loc ${g.loc} op ${op}`, `${label} changed instruction`);
  if (add) assert.equal(integer(b), 1n, `${label} not a unit step`);
  // If a + 1 wraps, a = MAX and cannot be less than any unsigned value.
  // If a - b wraps, a < b. A branch that cannot be taken in that case
  // proves safety, but only if it was crossed after BOTH definitions.
  const cc = +test[3];
  const allowed = cmp.bb.next.filter((_, i) => {
    // True successor: <, <=, >, >=. False successor uses the complement.
    const relation = i === 0 ? cc : 7 - cc;
    const lo = relation <= 3 ? left : right, hi = relation <= 3 ? right : left;
    return add ? lo === a && (relation === 2 || relation === 4) : lo === b && hi === a;
  });
  assert.equal(allowed.length, 1, `${label} comparison does not imply safety`);
  // Reverse walk to the witness edge. A fresh value invalidates the
  // comparison even when an earlier visit dominates this instruction.
  const pending = new Set([use.bb]);
  for (const bb of pending) {
    assert.ok(bb.id !== 'bb0' && bb !== left.bb && bb !== right.bb, `${label} bypass or stale predicate`);
    for (const pred of bb.prev) {
      if (pred !== cmp.bb || bb.id !== allowed[0]) pending.add(pred);
    }
  }
  return op;
}

export function auditArithmetic(fn, lines, totals, required, body, signed, claims, edges) {
  const { blocks, defs, uses } = graph(fn, lines);
  function operand(id, type, use) {
    const def = defs.get(id);
    assert.ok(def && def.type === type && covers(def, use, false), `${fn} unavailable ${type} ${id} in ${use.bb.id}`);
    return def;
  }
  // The target selected by a Boolean PHI can constrain the incoming
  // edge, but only when the actual input on that edge is known. Validate
  // every arm first, including those we'd otherwise discard.
  const phis = new Map();
  function inputs(d) {
    if (phis.has(d)) return phis.get(d);
    const incoming = new Map(d.bb.prev.map(b => [b.id, b]));
    const values = new Map();
    for (const arm of d.expr.slice(4).split(', ')) {
      const edge = /^\[(bb\d+): (%\d+)\]$/.exec(arm);
      const pred = edge && incoming.get(edge[1]);
      assert.ok(pred, `${fn} unexpected incoming edge ${arm}`);
      values.set(pred, operand(edge[2], d.type, { bb: pred, pos: pred.end }));
      incoming.delete(edge[1]);
    }
    assert.equal(incoming.size, 0, `${fn} missing input to ${d.id}`);
    phis.set(d, values);
    return values;
  }
  function condition(from, to) {
    if (from.next.length !== 2) return;
    const phi = defs.get(from.condition);
    if (phi?.type !== 'bool' || !phi.expr.startsWith('phi ')) return;
    operand(phi.id, 'bool', { bb: from, pos: from.end });
    const values = inputs(phi);
    const forbidden = from.next[0] === to.id ? 'const.int 0' : 'const.int 1';
    return { phi, key: phi.id + forbidden, reject: pred => values.get(pred).expr === forbidden };
  }
  for (const g of claims) edges[verifyEdge(g, defs, operand, inputs)]++;
  for (const use of uses) {
    const pair = /^(?:div|rem) (%\d+), (%\d+)$/.exec(use.expr);
    assert.ok(pair && /^[iu](?:8|16|32|64)$/.test(use.type), `${fn} unexpected division: ${use.expr}`);
    const x = operand(pair[1], use.type, use);
    const d = operand(pair[2], use.type, use);
    if (d.expr.startsWith('phi ')) inputs(d);
    if (use.type.startsWith('i')) {
      if (x.expr.startsWith('phi ')) inputs(x);
      const op = use.expr.slice(0, 3);
      const outcome = signedEdge(use, x, d, op, blocks, lines, operand, inputs);
      if (outcome) signed[outcome]++;
      else signed.unresolved.push({ fn, block: use.bb.id, result: use.id, op });
    }
    if (integer(d)) totals.constant++;
    else if (covers(d, use, true)) totals.guarded++;
    else if (covers(d, use, true, (p, t) => excludesZero(defs, operand, d, p, t), condition)) totals.branch++;
    else if (selector(d, operand, body)) totals.selector++;
    else {
      assert.ok(!required, `${fn} ${use.bb.id} ${use.id} unresolved divisor ${d.id}`);
      totals.unresolved.push({ fn, block: use.bb.id, result: use.id, divisor: d.id });
    }
  }
}
