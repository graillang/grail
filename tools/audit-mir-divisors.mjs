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
function covers(def, use, guard) {
  function stop(bb, before) {
    const check = bb.guards.get(def.id);
    if (guard && check < before && (def.bb !== bb || def.pos < check)) return true;
    if (def.bb === bb && def.pos < before) return !guard;
    if (bb.id === 'bb0') return false;
  }
  const local = stop(use.bb, use.pos);
  if (local !== undefined) return local;
  const pending = new Set(use.bb.prev);
  for (const block of pending) {
    const done = stop(block, block.end);
    if (done === false) return false;
    if (done !== true) for (const pred of block.prev) pending.add(pred);
  }
  return true;
}

export function auditDivisors(fn, lines, totals, required) {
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
    const literal = /^const\.int (\d+)$/.exec(d.expr);
    if (literal && BigInt.asUintN(Number(d.type.slice(1)), BigInt(literal[1])) !== 0n) totals.constant++;
    else if (covers(d, use, true)) totals.guarded++;
    else {
      assert.ok(!required, `${fn} ${use.bb.id} ${use.id} unresolved divisor ${d.id}`);
      totals.unresolved.push({ fn, block: use.bb.id, result: use.id, divisor: d.id });
    }
  }
}
