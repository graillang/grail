import { expect, test } from 'bun:test';
import { auditReborrows, auditMainReborrows } from './audit-mir-reborrows.mjs';

const shared = `fn read(v: &mut u64) -> &mut u64 { x := &v; _ := v.* + x.*; return v; }
fn main() {}`;
const dump = `; grail mir 1.0 module grail
fn @f_4_main_read(v: &mut u64) -> &mut u64 {
bb0:
  %1: &mut u64 = param #0
  %10: &u64 = op52 %1
  %15: *u64 = op52 %1
  %16: u64 = load %15
  %25: *u64 = op52 %10
  %26: u64 = load %25
  %33: u64 = overflow.check %16, %26 ; site 1 loc 1 op add
  ret %1
}
fn @f_4_main_main() -> void {
bb0:
  ret
}
`;
const exclusive = shared.replace(':= &v;', ':= &mut v;');
const merged = dump.replace('  %10: &u64 = op52 %1\n', '').replace('op52 %10', 'op52 %1');
const dead = dump.slice(0, dump.indexOf('  %10:')) + dump.slice(dump.indexOf('  ret %1'));

test('lost reads are gaps, not evidence for the loan mode', () => {
  for (const source of [shared, exclusive]) {
    expect(auditReborrows(source.replace('v.* + ', ''), dead)).toEqual({ erased: 1, merged: 0, checks: 0, loads: 0 });
    expect(() => auditReborrows(source, dead)).toThrow();
  }
  expect(auditReborrows(shared, dump)).toEqual({ erased: 0, merged: 0, checks: 1, loads: 2 });
  expect(auditReborrows(exclusive.replace('v.* + ', 'x.* + '), merged).merged).toBe(2);
});

test('parent remains suspended through the last exclusive child statement', () => {
  for (const read of ['v.* + x.*', 'x.* + v.*', 'v.*; _ := x.*', 'x.*; _ := v.*; _ := x.*']) {
    expect(() => auditReborrows(exclusive.replace('v.* + x.*', read), merged)).toThrow(/parent suspended/);
  }
  expect(auditReborrows(exclusive.replace('v.* + x.*', 'x.*; _ := v.* + v.*'), merged))
    .toEqual({ erased: 1, merged: 0, checks: 1, loads: 2 });
});

test('bind every surviving load to its actual address and use', () => {
  for (const bad of [dump.replace('op52 %10', 'op52 %1'), dump.replace('load %25', 'load %15'),
    dump.replace('op52 %1\n  %16', 'op52 %10\n  %16'), dump.replace('ret %1', 'ret %10'),
    dump.replace('loc 1', 'loc 2'), dump.replace('%16, %26', '%26, %16'), dump.replace('load', 'store'),
    dump.replace('overflow.check', 'add'), dump.replace('%33:', '%16:'), merged, dead, dump + dump]) {
    expect(() => auditReborrows(shared, bad)).toThrow();
  }
  expect(auditMainReborrows(shared, dump + 'fn @other() -> void {\nbb0:\n  ret\n}\n').checks).toBe(1);
  expect(() => auditMainReborrows(shared, dump.replace('fn @', 'extern fn @'))).toThrow();
});
