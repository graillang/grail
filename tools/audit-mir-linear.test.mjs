import { expect, test } from 'bun:test';
import { checkLinear, checkMainLinear } from './audit-mir-linear.mjs';

const affine = `struct Ticket { id: u64 }
fn choose(v: Ticket, flag: bool) -> Ticket { return v; }
fn main() {}`;
const linear = '$linear ' + affine;
const move = `  %8: *u8 = op52 %6
  %9: u64 = const.int 8
  memcpy %8, %3, %9`;
const fresh = `  %8: *u64 = op52 %6
  %9: u64 = const.int 9
  store %8, %9`;
const dump = `; grail mir 1.0 module grail
fn @f_4_main_choose(v: u64, flag: u64) -> u64 {
  local $2 (agg): [8]u8
bb0:
  %1: u64 = param #0
  %2: u64 = param #1
  %3: *u8 = op54 %1
  %4: bool = trunc %2
  condbr %4, bb1, bb2
bb1:
  %5: u64 = load %3
  ret %5
bb2:
  %6: &mut u8 = local.addr $2
${move}
  %10: *u8 = op52 %6
  %11: u64 = load %10
  ret %11
}
fn @f_4_main_main() -> void {
bb0:
  ret
}
`;

test('a live record on only one exit still violates the linear obligation', () => {
  for (const src of [affine, linear]) {
    expect(checkLinear(src, dump)).toEqual({ exits: 2, moves: 1 });
    expect(checkMainLinear(src, dump + 'fn @other() -> void {\nbb0:\n  ret\n}\n').exits).toBe(2);
  }
  const leak = dump.replace(move, fresh);
  expect(checkLinear(affine, leak)).toEqual({ exits: 2, moves: 0 });
  expect(() => checkLinear(linear, leak)).toThrow(/choose bb2: unconsumed Ticket at v/);
  expect(() => checkLinear(linear, leak.replace('store %8, %9', 'store %8, %9\n  %12: u64 = load %3')))
    .toThrow(/unconsumed Ticket at %12/);
});

test('loads must use the live place, not a stale alias or partial copy', () => {
  for (const bad of [dump.replace('const.int 8', 'const.int 7'), dump.replace('const.int 8', 'const.int 9'),
    dump.replace(move, ''), dump.replace(move, `${move}\n  memcpy %8, %3, %9`),
    dump.replace('load %10', 'load %3'), dump.replace('memcpy %8, %3', 'memcpy %8, %8'),
    dump.replace('ret %11', 'ret %5'), dump.replace('ret %11', 'ret %9'),
    dump.replace('op54 %1', 'op54 %2'), dump.replace('op52 %6', 'op52 %1'),
    dump.replace('trunc %2', 'trunc %1'), dump.replace('local.addr $2', 'local.addr $4'),
    dump.replace('[8]u8', '[4]u8'), dump.replace('param #1', 'param #0'),
    dump.replace('ret %11', 'br bb2'), dump.replace('ret %11', 'br bb0'),
    dump.replace('ret %11', 'call @mystery(%8)\n  ret %11'), dump.replace('%11:', '%9:'),
    dump.replace('ret %11', 'ret %11\nbb3:\n  ret %1'), dump.replace('ret %11', 'ret %3')]) {
    expect(() => checkLinear(affine, bad)).toThrow();
  }
  for (const bad of [linear.replace('u64', 'u32'), linear.replace('Ticket { id:', 'Ticket { n:'),
    linear.replace('flag: bool', 'flag: u64'), linear.replace('$linear', '$copy'), linear + 'fn extra() {}']) {
    expect(() => checkLinear(bad, dump)).toThrow();
  }
});

const join = dump.split('bb1:\n')[0] + `bb1:
  br bb3
bb2:
  %6: &mut u8 = local.addr $2
${move}
  %10: u64 = op53 %6
  br bb3
bb3:
  %11: u64 = phi [bb1: %1], [bb2: %10]
  %12: *u8 = op54 %11
  %13: u64 = load %12
  ret %13
}
fn @f_4_main_main() -> void {
bb0:
  ret
}
`;

test('address PHI resolves to the current place on its own incoming edge', () => {
  expect(checkLinear(linear, join)).toEqual({ exits: 2, moves: 1 });
  expect(() => checkLinear(linear, join.replace('[bb2: %10]', '[bb2: %1]'))).toThrow(/bb3: unavailable Ticket at v/);
  for (const bad of [join.replace('[bb1: %1]', '[bb1: %10]'), join.replace(', [bb2: %10]', ''),
    join.replace('[bb2:', '[bb1:'), join.replace('op53 %6', 'op53 %9'),
    join.replace('  %12:', '  %14: u64 = phi [bb1: %11], [bb2: %10]\n  %12:')]) {
    expect(() => checkLinear(linear, bad)).toThrow();
  }
});
