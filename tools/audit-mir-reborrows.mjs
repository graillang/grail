// Narrow offline source + MIR audit for a scalar child loan. Source is
// essential: DCE can erase a discarded load and the child itself.
import assert from 'node:assert/strict';
import { checkModule, mainModule } from './audit-mir-ssa.mjs';

// Closed grammar. The final statement using an exclusive child still
// suspends its parent. End that loan before the following statement.
function contracts(source) {
  const all = new Map();
  const [prefix, ...parts] = source.trim().split(/\bfn\s+/);
  assert.equal(prefix, '');
  for (const part of parts) {
    const head = /^([a-zA-Z_]\w*)\(v: &mut u64\) -> &mut u64 \{\s*x := &(mut )?v;\s*/.exec(part);
    if (!head) {
      assert.match(part.trim(), /^main\(\)\s*\{\s*\}$/);
      assert.ok(!all.has('f_4_main_main'), 'duplicate main');
      all.set('f_4_main_main', { header: 'fn @f_4_main_main() -> void {' });
      continue;
    }
    const symbol = `f_4_main_${head[1]}`;
    assert.ok(head[1] !== 'main' && !all.has(symbol), `unexpected ${symbol}`);
    const exclusive = !!head[2];
    const statements = part.slice(head[0].length).trim().split(/;\s*/);
    assert.equal(statements.pop(), '}');
    assert.equal(statements.pop(), 'return v');
    const reads = statements.map(s => {
      const op = /^_ := ([vx])\.\*(?: \+ ([vx])\.\*)?$/.exec(s);
      assert.ok(op, `${symbol}: unexpected ${s}`);
      return op.slice(1).filter(Boolean);
    });
    const end = reads.findLastIndex(r => r.includes('x'));
    assert.ok(end >= 0, `${symbol}: no child use`);
    if (exclusive) reads.forEach((operands, i) => {
      assert.ok(i > end || !operands.includes('v'), `${symbol} statement ${i + 1}: parent suspended`);
    });
    all.set(symbol, { exclusive, reads, header: `fn @${symbol}(v: &mut u64) -> &mut u64 {` });
  }
  assert.ok(all.size > 1 && all.has('f_4_main_main'), 'need loan functions and empty main');
  return all;
}

function verify(symbol, lines, all, stats) {
  const { exclusive, reads } = all.get(symbol);
  assert.equal(lines[0], 'bb0:');
  let pos = 1;
  const defs = new Set();
  function value(pattern) {
    const line = lines[pos++];
    const def = /^  (%[1-9]\d*): (.+)$/.exec(line);
    assert.ok(def && !defs.has(def[1]) && pattern.test(def[2]), `${symbol}: unexpected ${line}`);
    defs.add(def[1]);
    return def[1];
  }
  const root = value(/^&mut u64 = param #0$/);
  // Shared children have their own cast. The exclusive reborrow is
  // indistinguishable from its parent after promotion.
  const cast = (type, input) => value(new RegExp(`^${type} = op52 ${input}$`));
  const shared = !exclusive && reads.some(r => r.length === 2 && r.includes('x'));
  const child = shared ? cast('&u64', root) : root;
  for (const operands of reads) {
    if (operands.length === 1) {
      stats.erased++;
      continue;
    }
    const [a, b] = operands.map(name => {
      const p = cast('\\*u64', name === 'v' ? root : child);
      stats.loads++;
      if (exclusive && name === 'x') stats.merged++;
      return value(new RegExp(`^u64 = load ${p}$`));
    });
    value(new RegExp(`^u64 = overflow\\.check ${a}, ${b} ; site ([1-9]\\d*) loc \\1 op add$`));
    stats.checks++;
  }
  assert.deepEqual(lines.slice(pos), [`  ret ${root}`], `${symbol}: unexpected return or extra instructions`);
}

export function auditReborrows(source, mir) {
  const stats = { loads: 0, checks: 0, erased: 0, merged: 0 };
  // Only a location table may follow the closed module's bodies.
  const body = mir.replace(/(?:; file \d+ [a-f0-9]+\n)*(?:; loc \d+ \d+ \d+ \d+\n)*$/, '');
  return checkModule(contracts(source), body, verify, stats);
}

export function auditMainReborrows(source, mir) {
  return auditReborrows(source, mainModule(mir));
}
