import { expect, test } from 'bun:test';
import { checkOrigins, checkMainOrigins } from './audit-mir-origins.mjs';

const source = `fn pick(x: &a u64, y: &b u64) -> &a u64 { return x; }
fn main() {}`;
const pick = `; grail mir 1.0 module grail
fn @f_4_main_pick(x: &u64, y: &u64) -> &u64 {
bb0:
  %1: &u64 = param #0
  %2: &u64 = param #1
  ret %1
}
fn @f_4_main_main() -> void {
bb0:
  ret
}
`;

test('erased lifetime distinction comes from the signature, not the dump', () => {
  expect(checkOrigins(source, pick).returns).toBe(1);
  const wrong = pick.replace('ret %1', 'ret %2');
  expect(() => checkOrigins(source, wrong)).toThrow(/pick.*bb0.*y/);
  expect(checkOrigins(source.replace('&b', '&a'), wrong).returns).toBe(1);
  for (const bad of [pick.replace('param #1', 'param #0'), pick.replace('ret %1', 'ret %3'),
    pick.replace('x: &u64', 'y: &u64'), pick.replace('ret %1', 'ret'), pick.replace('bb0:', 'bb1:'),
    pick.replace('param #0', 'param #1').replace('%2: &u64 = param #1', '%2: &u64 = param #0'),
    pick.replace('ret %1', 'store %2, %1\n  ret %1'), pick.replace('fn @', 'extern fn @'),
    pick.replace('  ret %1', '  %3: &u64 = call @other(%2)\n  ret %3'), pick + pick, pick.slice(pick.indexOf('fn @'))]) {
    expect(() => checkOrigins(source, bad)).toThrow();
  }
  for (const bad of [source.replace('-> &a', '-> &z'), source.replace('x: &a', 'x: &a mut'),
    source.replace('u64', 'u32'), source.replace('fn pick', '// fn pick'), source + source]) {
    expect(() => checkOrigins(bad, pick)).toThrow();
  }
});


const branchSource = source.replace('fn main()', `fn join(x: &a u64, y: &b u64, which: bool) -> &a u64 {
    r := if which { x } else { pick(x, y) };
    return r;
}
fn main()`);
const branch = pick.replace('fn @f_4_main_main', `fn @f_4_main_join(x: &u64, y: &u64, which: u64) -> &u64 {
bb0:
  %1: &u64 = param #0
  %2: &u64 = param #1
  %3: u64 = param #2
  %8: bool = trunc %3
  condbr %8, bb2, bb1
bb1:
  %41: &u64 = call @f_4_main_pick(%1, %2)
  br bb3
bb2:
  br bb3
bb3:
  %55: &u64 = phi [bb1: %41], [bb2: %1]
  ret %55
}
fn @f_4_main_main`);

test('use every declared call root and every predecessor, including the later one', () => {
  expect(checkOrigins(branchSource, branch)).toEqual({ returns: 2, calls: 1, phis: 1 });
  expect(() => checkOrigins(branchSource.replace('&b', '&a'), branch)).toThrow(/join.*bb3.*y/);
  for (const bad of [branch.replace('pick(%1, %2)', 'pick(%2, %1)'), branch.replace('bb2: %1', 'bb2: %2')]) {
    expect(() => checkOrigins(branchSource, bad)).toThrow(/join.*bb3.*y/);
  }
  for (const bad of [branch.replace('bb2: %1', 'bb2: %41'), branch.replace('bb2: %1', 'bb1: %1'),
    branch.replace(', [bb2: %1]', ''), branch.replace('ret %55', 'ret %41'),
    branch.replace('pick(%1, %2)', 'pick(%1, %8)'), branch.replace('br bb3', 'br bb1'),
    branch.replace('condbr %8', 'condbr %3'), branch.replace('pick(%1, %2)', 'pick(%1)'),
    branch.replace('bb3:\n  %55', 'bb3:\n  %44: bool = trunc %3\n  %55')]) {
    expect(() => checkOrigins(branchSource, bad)).toThrow();
  }
});


test('linked mode checks the complete main module, not a selection of known functions', () => {
  const extra = `fn @f_3_lib_helper() -> void {
bb0:
  ret
}
`;
  const linked = branch + extra;
  expect(checkMainOrigins(branchSource, linked).returns).toBe(2);
  expect(() => checkOrigins(branchSource, linked)).toThrow();
  for (const bad of [linked.replace('f_3_lib_helper', 'f_4_main_extra'),
    linked.replace('fn @f_4_main_join', 'extern fn @f_4_main_join'),
    linked.replace('f_4_main_join', 'f_3_lib_join'),
    linked.replace('call @f_4_main_pick', 'call @f_3_lib_helper')]) {
    expect(() => checkMainOrigins(branchSource, bad)).toThrow();
  }
});

const loop = `; grail mir 1.0 module grail
fn @f_4_main_select(x: &u64, y: &u64, swap: u64, repeat: u64) -> &u64 {
bb0:
  %1: &u64 = param #0
  %2: &u64 = param #1
  %3: u64 = param #2
  %4: u64 = param #3
  %9: bool = trunc %3
  %12: bool = trunc %4
  br bb1
bb1:
  %43: bool = phi [bb0: %12], [bb6: %30]
  %42: &u64 = phi [bb0: %1], [bb6: %41]
  condbr %43, bb3, bb2
bb2:
  ret %42
bb3:
  %25: u64 = const.int 0
  %30: bool = trunc %25
  condbr %9, bb5, bb4
bb4:
  br bb6
bb5:
  br bb6
bb6:
  %41: &u64 = phi [bb4: %42], [bb5: %1]
  br bb1
}
fn @f_4_main_main() -> void {
bb0:
  ret
}
`;
const controls = `fn select(x: &a u64, y: &b u64, swap: bool, repeat: bool) -> &a u64 {
    mut chosen := x;
    mut active := repeat;
    while active {
        active = false;
        if swap { chosen = x; }
    }
    return chosen;
}
fn main() {}`;

test('backedge origins: the exit must include inputs discovered only on a second visit', () => {
  expect(checkOrigins(controls, loop)).toEqual({ returns: 1, calls: 0, phis: 3 });
  const stale = loop.replace('bb5: %1', 'bb5: %2');
  expect(() => checkOrigins(controls, stale)).toThrow(/select.*bb2.*may return input y/);
  expect(checkOrigins(controls.replace('y: &b', 'y: &a'), stale).returns).toBe(1);
  for (const bad of [loop.replace('bb6: %41', 'bb6: %30'), loop.replace(', [bb6: %41]', ''),
    loop.replace('bb4: %42', 'bb4: %41'), loop.replace('bb0: %1]', 'bb0: %42]'),
    loop.replace('bb0: %12', 'bb0: %30'), loop.replace('ret %42', 'ret %41'),
    loop.replace('br bb1', 'br bb2'), loop.replace('bb3, bb2', 'bb3, bb3')]) {
    expect(() => checkOrigins(controls, bad)).toThrow();
  }
});
