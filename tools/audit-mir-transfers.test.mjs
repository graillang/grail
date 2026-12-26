import { expect, test } from 'bun:test';
import { checkMainTransfers, checkTransfers } from './audit-mir-transfers.mjs';

const source = `distinct Ticket = u64;
fn pass(v: Ticket) -> Ticket { return v; }
fn call(v: Ticket, flag: bool) -> Ticket { return pass(v); }
fn main() {}`;
const copy = '$copy ' + source;
const direct = `; grail mir 1.0 module grail
fn @f_4_main_pass(v: u64) -> u64 {
bb0:
  %1: u64 = param #0
  ret %1
}
fn @f_4_main_call(v: u64, flag: u64) -> u64 {
bb0:
  %1: u64 = param #0
  %2: u64 = param #1
  %5: bool = trunc %2
  %10: u64 = call @f_4_main_pass(%1)
  ret %10
}
fn @f_4_main_main() -> void {
bb0:
  ret
}
`;
const invoke = '  %10: u64 = call @f_4_main_pass(%1)';
function acceptsCopyOnly(dump, where) {
  expect(checkTransfers(copy, dump).calls).toBeGreaterThan(0);
  expect(() => checkTransfers(source, dump)).toThrow(where);
}
test('same ABI, different call contract', () => {
  for (const sig of [source, copy]) {
    expect(checkTransfers(sig, direct)).toEqual({ returns: 2, calls: 1, phis: 0 });
    expect(checkMainTransfers(sig, direct + 'fn @other() -> void {\nbb0:\n  ret\n}\n').calls).toBe(1);
  }
  acceptsCopyOnly(direct.replace('ret %10', 'ret %1'), /call bb0 return: %1 may already be moved/);
  acceptsCopyOnly(direct.replace(invoke, `${invoke}\n${invoke.replace('%10', '%11')}`), /bb0 %11.*%1 may already/);
  expect(checkTransfers(source, direct.replace('  ret %10',
    '  %11: u64 = call @f_4_main_pass(%10)\n  ret %11')).calls).toBe(2);
});

test('no ABI laundering: reject unknown calls, kinds, values and bodies even for copy', () => {
  for (const bad of [direct.replace('trunc %2', 'trunc %1'), direct.replace('ret %10', 'ret %2'),
    direct.replace('pass(%1)', 'pass(%2)'), direct.replace('pass(%1)', 'pass(%10)'),
    direct.replace('pass(%1)', 'pass(%1, %1)'), direct.replace('pass(%1)', 'other(%1)'),
    direct.replace('param #1', 'param #0'), direct.replace(invoke, invoke + '\n' + invoke),
    direct.replace('  ret %10', '  store %1, %2\n  ret %10'), direct.replace('flag: u64', 'flag: bool'),
    direct.replace(invoke, '  %10: u64 = const.int 0'), direct.replace(invoke, '  %10: u64 = const.int 42'),
    direct.replace('ret %10', 'ret %99'), direct.replace('fn @', 'extern fn @'), direct + direct,
    direct.slice(direct.indexOf('fn @')), direct.slice(0, direct.indexOf('fn @f_4_main_main'))]) {
    expect(() => checkTransfers(copy, bad)).toThrow();
  }
  for (const bad of [copy.replace('distinct', 'type'), copy.replace('u64', 'u32'),
    copy.replace('bool', 'u64'), copy.replace('flag:', 'v:'), copy.replace('fn main()', 'fn main(x: Ticket)'),
    copy + ' fn main() {}', source.replace('fn call', 'use io; fn call'), '']) {
    expect(() => checkTransfers(bad, direct)).toThrow();
  }
  expect(() => checkMainTransfers(copy, direct + 'extern fn @f_4_main_hidden() -> void\n')).toThrow();
});

const joined = direct.replace(`${invoke}\n  ret %10`, `  condbr %5, bb2, bb1
bb1:
  br bb3
bb2:
${invoke}
  br bb3
bb3:
  %30: u64 = phi [bb1: %1], [bb2: %10]
  ret %30`);

test('PHI inputs move on their own predecessor edges, not on both', () => {
  expect(checkTransfers(source, joined)).toEqual({ returns: 2, calls: 1, phis: 1 });
  acceptsCopyOnly(joined.replace('[bb2: %10]', '[bb2: %1]'), /bb2 -> bb3: %1 may already/);
  for (const sig of [source, copy]) {
    expect(() => checkTransfers(sig, joined.replace('ret %30', 'ret %10'))).toThrow(/bb3: unavailable u64 %10/);
  }
  acceptsCopyOnly(joined.replace('ret %30', 'ret %1'), /return: %1 may already/);
  acceptsCopyOnly(joined.replace('  ret %30',
    '  %31: u64 = phi [bb1: %1], [bb2: %10]\n  ret %30'), /bb[12] -> bb3: %1[0]? may already/);
  for (const bad of [joined.replace('[bb1: %1]', '[bb1: %10]'), joined.replace('[bb1: %1]', '[bb1: %2]'),
    joined.replace(', [bb2: %10]', ''), joined.replace('[bb2:', '[bb1:'),
    joined.replace('br bb3', 'br bb0'), joined.replace('br bb3', 'br bb4')]) {
    expect(() => checkTransfers(copy, bad)).toThrow();
  }
  // One branch drops an unused result, then the original is used at the join.
  acceptsCopyOnly(joined.replace('  %30: u64 = phi [bb1: %1], [bb2: %10]\n  ret %30', '  ret %1'),
    /bb3 return: %1 may already/);
});

const loop = direct.replace(`${invoke}\n  ret %10`, `  br bb1
bb1:
  %20: u64 = phi [bb0: %1], [bb2: %10]
  condbr %5, bb2, bb3
bb2:
  %10: u64 = call @f_4_main_pass(%20)
  br bb1
bb3:
  ret %20`);

test('a backedge must carry the new owner, not the consumed one', () => {
  expect(checkTransfers(source, loop).phis).toBe(1);
  acceptsCopyOnly(loop.replace('[bb2: %10]', '[bb2: %20]'), /bb2 -> bb1: %20 may already/);
  acceptsCopyOnly(loop.replace('pass(%20)', 'pass(%1)'), /bb2 %10: %1 may already/);
  // Without a PHI there is no replacement. A single forward pass would
  // miss the move arriving at the header from the second predecessor.
  const stale = loop.replace('  %20: u64 = phi [bb0: %1], [bb2: %10]\n', '').replaceAll('%20', '%1');
  acceptsCopyOnly(stale, /%1 may already/);
  expect(() => checkTransfers(copy, loop.replace('[bb0: %1]', '[bb0: %20]'))).toThrow();
});
