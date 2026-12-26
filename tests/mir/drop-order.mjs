// A caller-side control for tests/loans/drop_branches.grl. In-place
// Drop here uses a 16-byte record: one word then a live byte at offset 8.
// This checks which records reach the wrapper, not its native body.
import assert from 'node:assert/strict';
import { blocksOf } from '../../tools/audit-mir-ssa.mjs';

export function checkDropOrder(dump) {
  const parts = dump.split('\nfn @f_4_main_run(');
  assert.equal(parts.length, 2, 'missing or duplicate run');
  const [signature, ...lines] = parts[1].split('\n}', 1)[0].split('\n');
  assert.equal(signature, 'b: u64) -> void {');
  const slots = new Set();
  while (lines[0]?.startsWith('  local ')) {
    const id = /^  local (\$\d+) \(agg\): \[16\]u8$/.exec(lines.shift())?.[1];
    assert.ok(id && !slots.has(id), 'bad Noisy storage');
    slots.add(id);
  }
  assert.equal(slots.size, 4);
  const { entry, blocks } = blocksOf('run', lines, { drops: true });
  const ids = new Set();
  for (const b of blocks.values()) for (const line of b.code) {
    const id = /^  (%\d+):/.exec(line)?.[1];
    if (id) {
      assert.ok(!ids.has(id), `duplicate ${id}`);
      ids.add(id);
    }
  }
  let wrapper;
  for (const arm of [0, 1]) {
    const values = new Map(), seen = new Set(), live = new Set(), stack = [];
    let copies = 0, drops = 0, branches = 0;
    function get(id) {
      assert.ok(values.has(id), `missing or unsupported value ${id}`);
      return values.get(id);
    }
    let bb = entry;
    while (bb) {
      assert.ok(!seen.has(bb) && !bb.ret, `unexpected loop or return at ${bb.id}`);
      seen.add(bb);
      for (const line of bb.code) {
        let m;
        if ((m = /^  (%\d+): &mut u8 = local\.addr (\$\d+)$/.exec(line))) {
          assert.ok(slots.has(m[2]));
          values.set(m[1], m[2]);
        } else if ((m = /^  (%\d+): u64 = const\.int (\d+)$/.exec(line))) {
          values.set(m[1], m[2]);
        } else if ((m = /^  (%\d+): (?:\*u8 = op52|u64 = op53) (%\d+)$/.exec(line))) {
          // Ignore print-data addresses, which must never feed a move or a drop.
          if (values.has(m[2])) values.set(m[1], get(m[2]));
        } else if ((m = /^  (%\d+): \*u8 = byte\.ptr inbounds (%\d+), (%\d+)$/.exec(line))) {
          assert.equal(get(m[3]), '8');
          const slot = get(m[2]);
          assert.ok(slots.has(slot));
          values.set(m[1], { slot });
        } else if ((m = /^  %\d+: u64 = call @rt_store_sized\((%\d+), (%\d+), (%\d+)\)$/.exec(line))) {
          const slot = get(m[1]).slot;
          assert.ok(slot && !live.has(slot), 'bad or repeated live mark');
          assert.equal(get(m[2]), '1');
          assert.equal(get(m[3]), '1');
          live.add(slot);
        } else if ((m = /^  memcpy (%\d+), (%\d+), (%\d+)$/.exec(line))) {
          const dst = get(m[1]), src = get(m[2]);
          assert.equal(get(m[3]), '16');
          assert.ok(slots.has(dst) && !live.has(dst) && live.delete(src), 'bad move');
          live.add(dst);
          stack.push(dst);
          copies++;
        } else if ((m = /^  call @(\.P[0-9a-f]{16})\((%\d+)\)$/.exec(line))) {
          wrapper ??= m[1];
          assert.equal(m[1], wrapper, 'inconsistent wrapper');
          const id = get(m[2]);
          assert.equal(copies, 2, 'premature drop');
          assert.ok(stack.pop() === id && live.delete(id), 'wrong drop order or double drop');
          drops++;
        } else {
          assert.ok(!line.startsWith('  memcpy') && !line.startsWith('  call') &&
            (!line.includes('call ') || line.includes('call @rt_print_')), `unknown operation: ${line}`);
        }
      }
      if (bb.cond) branches++;
      bb = blocks.get(bb.next[bb.cond ? arm : 0]);
    }
    assert.equal(branches, 1, 'expected a single branch');
    assert.ok(copies === 2 && drops === 2 && !live.size && !stack.length, 'incomplete cleanup');
  }
  assert.ok(dump.includes(`\nextern fn @${wrapper}(p0: u64) -> void\n`), 'missing wrapper boundary');
  return wrapper;
}
