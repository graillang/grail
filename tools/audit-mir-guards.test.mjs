import { test, expect } from 'bun:test';
import { inventory } from './audit-mir-guards.mjs';

// Same numeric ID in two functions. None of the paths are opened.
const mir = `; grail mir 1.0 module test
; file 0 612067726c
; loc 1 0 3 2
; loc 2 0 4 5
; loc 3 0 5 6
`;
const shadow = `check foo 20 1 1 104 0 0 2 5 0 0 checked
check foo 40 2 2 104 0 0 2 7 5 20 proved
check bar 20 3 3 106 11 8 1 2 0 0 skipped
`;
const typed = `fixed foo 612067726c 3 2 91 0 1 3 8 20 checked
fixed foo 612067726c 4 5 91 0 1 3 8 40 checked
sized bar 612067726c 5 6 45 4 2 64 1 20 checked
word unused 612067726c 7 8 45 2 3 0 gap
word other 612067726c 9 2 47 1 2 0 fallback
`;
const source = `grail source 1
fn foo 612067726c 0 66 2 4 matched
node 1 3 3 0 0 1 5
node 2 1 0 0 1 1 8
node 3 91 1 2 0 3 2
node 4 91 1 2 0 4 5
bind 3 21 20 checked
bind 4 41 40 checked
fn bar 612067726c 67 91 0 0 unsupported
`;

test('three nested views, never added or promoted', () => {
  const r = inventory(mir, shadow, typed, source);
  expect(r.all).toEqual({ checked: 1, proved: 1, rejected: 0, skipped: 1 });
  expect(r.withTyped).toEqual(r.all);
  expect(r.withSource).toEqual({ ...r.all, skipped: 0 });
  expect(r.withoutSource).toBe(1);
  expect(r.inputs.word).toEqual({ checked: 0, gap: 1, fallback: 1 });
  expect(r.declarations.unsupported).toBe(1);
  const less = inventory(mir, shadow, typed.replace(/^sized .+\n/m, ''), source);
  expect(less.withoutTyped).toBe(1);
  expect(less.withTyped).toEqual(less.withSource);
});

test('stale, duplicate and width-mismatched joins are not evidence', () => {
  for (const bad of [shadow + shadow, shadow.replace('40 2 2', '40 1 1'), shadow.replace('5 20 proved', '5 40 proved'),
    shadow.replace('foo 20', 'foo 21'), shadow.replace(' 0 0 skipped', ' 0 0 proved'), shadow.replace('106 11 8', '106 11 9')]) {
    expect(() => inventory(mir, bad, typed, source)).toThrow();
  }
  for (const bad of [typed + typed, typed.replace('3 2 91', '3 3 91'), typed.replace('64 1', '32 1'),
    typed.replace('3 8 20', '4 8 20'), typed.replace('3 8 20', '3 1 20'),
    typed.replace('40 checked', '20 checked'), typed.replace('0 fallback', '9 fallback')]) {
    expect(() => inventory(mir, shadow, bad, source)).toThrow();
  }
  expect(() => inventory(mir.replace('loc 1', 'loc 7'), shadow, typed, source)).toThrow();
});

test('independent source binds refer to complete and distinct guard rows', () => {
  for (const bad of [source.replace(/^bind 3.+\n/m, ''), source.replace('41 40 checked', '41 20 checked'),
    source.replace(' 4 5\n', ' 4 6\n'), source.replace('41 40 checked', '41 40 constant'),
    source.replace('41 40 checked', '41 0 constant'), source.replace(' 4 matched', ' 4 missing')]) {
    expect(() => inventory(mir, shadow, typed, bad)).toThrow();
  }
  expect(() => inventory(mir, shadow, '', source)).toThrow();
  expect(() => inventory(mir, shadow, typed, '')).toThrow();
});

// A source report is not allowed to assert "constant" by fiat. These
// are separate functions so each bad input tests just one obligation.
const scalar = `grail source 1
fn scalar 612067726c 0 59 1 3 matched
node 1 1 0 0 0 1 5
node 2 2 0 0 7 3 6
node 3 47 1 2 0 3 2
bind 3 13 0 constant
`;
test('constant bindings require an identity or an exact in-range word expression', () => {
  const accepts = plan => inventory(mir, '', '', plan).bindings.constant;
  expect(accepts(scalar)).toBe(1);
  const two = scalar.replace('59 1 3', '59 0 3').replace('1 1 0 0 0', '1 2 0 0 3');
  expect(accepts(two.replace('3 47', '3 42'))).toBe(1);
  const nested = two.replace('59 0 3', '59 0 4').replace('3 47', '3 42')
    .replace('bind 3', 'node 4 43 2 3 0 3 8\nbind 3') + 'bind 4 19 0 constant\n';
  expect(accepts(nested)).toBe(2);
  expect(() => accepts(nested.replace('4 43', '4 45'))).toThrow();
  for (const bad of [scalar.replace('0 7 3', '0 0 3'), scalar.replace('3 47', '3 43'),
    scalar.replace('3 47', '3 42'), scalar.replace('3 47', '3 91'),
    scalar.replace('0 7 3', '0 18446744073709551616 3'), scalar.replace('0 0 0 1 5', '0 0 2 1 5'),
    two.replace('3 47', '3 45'), two.replace('3 47', '3 42').replace('0 7 3', '0 18446744073709551615 3')]) {
    expect(() => accepts(bad)).toThrow();
  }
});

test('use the original ordered SSA results, including the index of the second read', () => {
  const sum = source.replace('2 4 matched', '2 5 matched').replace('bind 3', 'node 5 45 3 4 0 5 6\nbind 3')
    .replace('fn bar', 'bind 5 43 43 checked\nfn bar');
  const checks = shadow + 'check foo 43 3 3 106 11 9 21 41 0 0 checked\n';
  const words = typed + 'word foo 612067726c 5 6 45 2 3 43 checked\n';
  expect(inventory(mir, checks, words, sum).bindings.checked).toBe(3);
  for (const bad of [checks.replace('21 41', '41 21'), checks.replace('21 41', '21 20'),
    checks.replace(' 2 7 5 ', ' 3 7 5 ')]) {
    expect(() => inventory(mir, bad, words, sum)).toThrow();
  }
  for (const bad of [sum.replace('4 41 40', '4 21 40'), sum.replace('3 21 20', '3 20 20'),
    sum.replace('45 3 4', '45 4 3'), sum.replace('45 3 4', '45 1 4')]) {
    expect(() => inventory(mir, checks, words, bad)).toThrow();
  }
});

// A row can go away in both sidecars. Require a witness for each final
// check, without confusing a later optimization with a shadow proof.
const body = mir.replace('; file', `fn @foo(a: &u64, i: u64) -> u64 {
bb0:
  bounds.check %2, %5 ; site 1 loc 1
  ret %21
}
fn @bar(a: i64, b: i64) -> i64 {
bb0:
  %20: i64 = overflow.check %1, %2 ; site 3 loc 3 op sub
  ret %20
}
; file`);
const strict = (dump, notes = shadow, inputs = typed, plan = 'grail source 1\n') =>
  inventory(dump, notes, inputs, plan, { requireTyped: true });

test('require-typed accepts a shadow-only guard but not missing or empty evidence', () => {
  expect(strict(body).surviving).toEqual({ present: 2, shadowOnly: 1 });
  const less = typed.replace(/^sized .+\n/m, '');
  expect(() => strict(body, shadow, less)).toThrow();
  expect(() => strict(body, shadow.replace(/^check bar .+\n/m, ''), less)).toThrow();
  expect(() => strict(mir, '', '', 'grail source 1\n')).toThrow();
  expect(() => strict(mir)).toThrow();
  expect(inventory(body, shadow, less, source).withoutTyped).toBe(1);
});

test('require-typed refuses stale or extra checks in the optimized MIR', () => {
  for (const bad of [body.replace('i64 =', 'u64 ='), body.replace('i64 =', 'i32 ='),
    body.replace('%20:', '%22:'), body.replace('%1, %2', '%2, %1'), body.replace('op sub', 'op add'),
    body.replace('%2, %5', '%2, %6'), body.replace('loc 1', 'loc 2'), body.replace('bar(', 'baz('),
    body.replace(' ; site 1 loc 1', ''), body.replace('bounds.check', 'size.check'),
    body.replace('ret %21', 'bounds.check %2, %5 ; site 1 loc 1\n  ret %21')]) {
    expect(() => strict(bad)).toThrow();
  }
  const div = body.replace('  ret %20', '  zero.check %2 ; site 3 loc 3\n  ret %20');
  const notes = shadow + 'check bar 23 3 3 105 0 0 2 0 0 0 checked\n';
  const inputs = typed + 'sized bar 612067726c 5 6 47 4 2 64 1 23 checked\n';
  expect(strict(div, notes, inputs).surviving.present).toBe(3);
  expect(() => strict(div.replace('zero.check %2', 'zero.check %1'), notes, inputs)).toThrow();
});

// Unlike the multiset tests, supply a complete source body. The second
// guard can disappear but the first may not, regardless of solver status.
const repeated = mir.replace('; file', `fn @repeat(x: u64, d: u64) -> u64 {
bb0:
  %1: u64 = param #0
  %2: u64 = param #1
  zero.check %2 ; site 1 loc 1
  %18: u64 = div %1, %2
  %36: u64 = rem %18, %2
  ret %36
}
; file`);
const repeatNotes = `check repeat 13 1 1 105 0 0 2 0 0 0 checked
check repeat 31 2 2 105 0 0 2 0 2 13 proved
`;
const repeatInputs = `word repeat 612067726c 3 2 47 1 2 13 checked
word repeat 612067726c 4 5 37 3 2 31 checked
`;
const repeatPlan = `grail source 1
fn repeat 612067726c 0 56 2 4 matched
node 1 1 0 0 0 1 10
node 2 1 0 0 1 1 18
node 3 47 1 2 0 3 2
node 4 37 3 2 0 4 5
bind 3 18 13 checked
bind 4 36 31 checked
`;

test('a checked source division needs a surviving guard before that exact use', () => {
  const run = text => strict(text, repeatNotes, repeatInputs, repeatPlan).surviving;
  const both = repeated.replace('  %36:', '  zero.check %2 ; site 2 loc 2\n  %36:');
  expect(run(repeated).shadowOnly).toBe(1);
  expect(run(both).shadowOnly).toBe(0);
  for (const bad of [both.replace('  zero.check %2 ; site 1 loc 1\n', ''),
    repeated.replace('div %1, %2', 'div %2, %1'), repeated.replace('rem %18', 'rem %1'),
    repeated.replace('rem %18, %2', 'rem %18, %1'), repeated.replace('rem ', 'div '),
    repeated.replace('param #1', 'param #0'), repeated.replace('ret %36', 'ret %18'),
    repeated.replace('  %36:', '  br bb1\nbb1:\n  %36:')]) {
    expect(() => run(bad)).toThrow();
  }
});

// A surviving bounds check of the right index is not evidence that the
// following unchecked address uses that index, base or byte stride.
test('follow the checked index through the address, pointer, load and return', () => {
  const access = body.replace('  bounds.check %2, %5 ; site 1 loc 1', `  %1: &u64 = param #0
  %2: u64 = param #1
  %3: u64 = op53 %1
  %5: u64 = const.int 3
  %6: u64 = const.int 8
  bounds.check %2, %5 ; site 1 loc 1
  %11: u64 = call @rt_aslotu(%3, %2, %6)
  %12: *u64 = op54 %11
  %21: u64 = load %12`);
  const plan = source.replace('2 4 matched', '2 3 matched').replace(/^(?:node 4|bind 4) .*\n/gm, '');
  const run = text => strict(text, shadow.replace(/^check foo 40 .+\n/m, ''),
    typed.replace(/^fixed foo .* 40 checked\n/m, ''), plan);
  expect(run(access).withSource.checked).toBe(1);
  for (const bad of [access.replace('op53 %1', 'op53 %2'), access.replace('const.int 3', 'const.int 4'),
    access.replace('const.int 8', 'const.int 1'), access.replace('%3, %2, %6', '%3, %6, %2'),
    access.replace('op54 %11', 'op54 %3'), access.replace('load %12', 'load %1'),
    access.replace('  ret %21', '  ret %2'), access.replace(/^  bounds.check .+\n/m, '')]) {
    expect(() => run(bad)).toThrow();
  }
});

test('recompute a folded result even after both literal operands disappear', () => {
  const dump = body.replace('; file', `fn @scalar() -> u64 {
bb0:
  %13: u64 = const.int 21
  ret %13
}
; file`);
  const plan = scalar.replace('59 1 3', '59 0 3').replace('1 1 0 0 0', '1 2 0 0 3').replace('3 47', '3 42');
  const run = (text, src = plan) => strict(text, shadow, typed, src);
  expect(run(dump).bindings.constant).toBe(1);
  expect(() => run(dump.replace('const.int 21', 'const.int 20'))).toThrow();
  expect(() => run(dump, plan.replace('0 7 3', '0 8 3'))).toThrow();
  expect(() => run(body)).toThrow();
  expect(run(dump.replace('const.int 21', 'const.int 3'), plan.replace('0 7 3', '0 1 3')).bindings.constant).toBe(1);
});

// A compatible set of sidecars can still be stale for the original file.
const raw = 'fn repeat(x: u64, d: u64) -> u64 {\n/* é /* / */ */\n n := x / d;\n n % d\n}';
const file = 'a grl';
const end = Buffer.byteLength(raw);
const rawPlan = repeatPlan.replace('0 56', `0 ${end}`).replace('1 10', '1 11').replace('1 18', '1 19')
  .replace('3 2\n', '3 9\n').replace('4 5\n', '4 4\n');
const rawInputs = repeatInputs.replace('3 2 47', '3 9 47').replace('4 5 37', '4 4 37');
const rawDump = repeated.replace('1 0 3 2', '1 0 3 9').replace('2 0 4 5', '2 0 4 4');
const fromBytes = (text, plan = rawPlan, inputs = rawInputs, name = file) => inventory(rawDump, repeatNotes,
  inputs, plan, { requireTyped: true, sources: new Map([[name, Buffer.from(text)]]) });

test('original bytes determine the matched plan, including operand order and root', () => {
  expect(fromBytes(raw).origins.plans).toBe(1);
  for (const bad of [raw.replace('x / d', 'd / x'), raw.replace('n % d', 'x % d'),
    raw.replace('x / d', 'x + d'), raw.replace('/* / */', '*/ / /*'), raw.slice(0, -1),
    raw.replace('n % d', 'n % x'), raw.replace('x / d', 'x / 0')]) {
    expect(() => fromBytes(bad)).toThrow();
  }
  expect(() => fromBytes(raw, rawPlan.replace('2 4 matched', '2 3 matched'))).toThrow();
  expect(() => fromBytes(raw, rawPlan.replace('0 ' + end, '1 ' + end))).toThrow();
  expect(() => fromBytes(raw, rawPlan, rawInputs, 'other.grl')).toThrow();
  expect(() => fromBytes(raw.replace('repeat', 'mutant'))).toThrow();
});

test('check typed operator bytes even outside matched bodies; never read paths from reports', () => {
  const extra = 'word other 612067726c 6 4 43 2 3 0 gap\nword other 2f78 1 1 45 4 5 0 fallback\n';
  const text = raw + '\né + x';
  const result = fromBytes(text, rawPlan, rawInputs + extra);
  expect(result.origins.verified).toEqual({ checked: 2, gap: 1, fallback: 0 });
  expect(result.origins.unmapped).toEqual({ checked: 0, gap: 0, fallback: 1 });
  for (const bad of ['6 3', '5 6', '7 4']) {
    expect(() => fromBytes(text, rawPlan, rawInputs + extra.replace('6 4', bad))).toThrow();
  }
});


const iface = `grail-interface 31
module unit
source "ignore.grl"
fn unit::value <1> (...) -> u64
body
|fn value<T>(x: u64) -> u64 { x + 1 }
inherent unit::One params=1 lifetimes=0
  fn value <1> (...) -> u64
  body
  |fn value(&self, x: u64) -> u64 {
  |    x + 1
  |}
inherent unit::Two params=1 lifetimes=0
  fn value <1> (...) -> u64
  body
  |fn value(&self, x: u64) -> u64 {
  |    x - 1
  |}
`;
const virtual = key => Buffer.from(`unit.iface:${key}`).toString('hex');
const instance = 'f_18_.inherent$unit$One_value$1234567890abcdef';
const templated = `word ${instance} ${virtual('.inherent_27::value')} 2 7 43 2 3 0 gap\n`;
function fromDump(text, records = templated) {
  return inventory(mir, '', records, 'grail source 1\n', {
    templates: new Map([['unit.iface', Buffer.from(text)]]),
  }).origins;
}

test('virtual origin chooses a unique owner and template before reading the operator', () => {
  expect(fromDump(iface).templates.gap).toBe(1);
  expect(() => fromDump(iface, templated.replace('$One', '$Two'))).toThrow();
  expect(() => fromDump(iface, templated.replace('f_18_', 'f_17_'))).toThrow();
  expect(() => fromDump(iface, templated.replace(virtual('.inherent_27::value'), virtual('unit::value')))).toThrow();
  expect(() => fromDump(iface.replace('unit::Two', 'unit::One'))).toThrow();
  expect(() => fromDump(iface.replace('interface 31', 'interface 30'))).toThrow();
  expect(() => fromDump(iface.replace('module unit', 'module wrong'))).toThrow();
  expect(() => fromDump(iface.replace('    x + 1', '    x / 1'))).toThrow();
});


test('an ambiguous impl cannot be selected by the operator being checked', () => {
  const impl = `impl .builtin::Drop for (named unit::One (tparam 0 0 [])) params=1 lifetimes=0
  fn drop <1> (...) -> ()
  body
  |fn drop(&mut self) {
  |    x + 1
  |}
`;
  const label = 'f_32_.impl$unit$Drop$0123456789abcdef_drop$1234567890abcdef';
  const row = `word ${label} ${virtual('.impl_11::drop')} 2 7 43 2 3 0 fallback\n`;
  expect(fromDump(iface + impl, row).templates.fallback).toBe(1);
  const both = iface + impl + impl.replace('One', 'Two').replace('x + 1', 'x - 1');
  const counts = fromDump(both, row);
  expect(counts.unmapped.fallback).toBe(1);
  expect(counts.templates.fallback).toBe(0);
  const plain = `word f_4_unit_value$0123456789abcdef ${virtual('unit::value')} 1 32 43 2 3 0 gap\n`;
  expect(fromDump(both, plain).templates.gap).toBe(1);
});


// No matched-plan evidence for these. An earlier check of %2 on one
// incoming path is not a guard of %2 on every visit to the join.
const split = repeated.replace('  zero.check', `  %3: bool = icmp %1, %2
  condbr %3, bb1, bb2
bb1:
  zero.check`).replace('  %18:', `  br bb3
bb2:
  zero.check %2 ; site 2 loc 2
  br bb3
bb3:
  %18:`);
const divisors = (text, requireDivisors = true) => inventory(text, repeatNotes, repeatInputs,
  'grail source 1\n', { requireTyped: true, requireDivisors }).divisors;

test('guard the actual integer divisor on every path, not just one incoming edge', () => {
  expect(divisors(split)).toEqual({ guarded: 2, constant: 0, branch: 0, selector: 0, unresolved: [] });
  const missing = split.replace('  zero.check %2 ; site 2 loc 2\n', '');
  expect(divisors(missing, false).unresolved).toEqual([
    { fn: 'repeat', block: 'bb3', result: '%18', divisor: '%2' },
    { fn: 'repeat', block: 'bb3', result: '%36', divisor: '%2' },
  ]);
  expect(() => divisors(missing)).toThrow(/repeat.*%18.*%2/);
  for (const bad of [split.replace('div %1, %2', 'div %2, %1'),
    split.replace('rem %18, %2', 'rem %18, %1'), split.replace('bb1, bb2', 'bb1, bb3'),
    split.replace('bb1, bb2', 'bb1, bb4'), split.replace('bb2:', 'bb1:'),
    split.replace('condbr %3, bb1, bb2', 'switch %3, default bb1'),
    split.replace('  %2: u64', '  %2: u32'), split.replace('  %18:', '  %2: u64 = const.int 9\n  %18:'),
    split.replace('  %2: u64 = param #1\n', ''), split.replace('  %18:', '  %2: u64 = const.int 0\n  %18:')]) {
    expect(() => divisors(bad)).toThrow();
  }
});

test('backedges must not carry a guard through a new visit to a PHI definition', () => {
  const loop = repeated.replace('  %2: u64 = param #1', `  %3: u64 = param #1
  br bb1
bb1:
  %2: u64 = phi [bb0: %3], [bb2: %36]`).replace('  ret %36', `  %4: bool = icmp %36, %1
  condbr %4, bb2, bb3
bb2:
  br bb1
bb3:
  ret %36`);
  expect(divisors(loop).guarded).toBe(2);
  const stale = loop.replace('  zero.check %2 ; site 1 loc 1\n', '')
    .replace('bb2:\n', 'bb2:\n  zero.check %2 ; site 1 loc 1\n');
  expect(() => divisors(stale)).toThrow();
  expect(() => divisors(loop.replace(', [bb2: %36]', ''))).toThrow();
  expect(() => divisors(loop.replace('bb2: %36', 'bb0: %36'))).toThrow();
  expect(() => divisors(loop.replace('bb2: %36', 'bb2: %99'))).toThrow();
});

test('evaluate integer constants at the divisor width and require the definition on all paths', () => {
  const literal = repeated.replace('param #1', 'const.int 256')
    .replace('  zero.check %2 ; site 1 loc 1\n', '');
  // Retain a different function's check so presence of at least one check isn't the reason for refusal.
  const run = text => inventory(text.replace('; file', `fn @spare(x: u64) -> u64 {
bb0:
  %1: u64 = param #0
  zero.check %1 ; site 3 loc 3
  ret %1
}
; file`), repeatNotes + 'check spare 10 3 3 105 0 0 1 0 0 0 checked\n',
    repeatInputs + 'word spare 612067726c 5 6 47 1 2 10 checked\n', 'grail source 1\n',
    { requireDivisors: true }).divisors;
  expect(run(literal).constant).toBe(2);
  expect(() => run(literal.replaceAll('u64', 'u8'))).toThrow();
  expect(run(literal.replaceAll('u64', 'i8').replace('int 256', 'int 18446744073709551615')).constant).toBe(2);
  const bypass = literal.replace('  %2: u64', `  %3: bool = icmp %1, %1
  condbr %3, bb1, bb2
bb1:
  %2: u64`).replace('  %18:', '  br bb2\nbb2:\n  %18:');
  expect(() => run(bypass)).toThrow();
});


// There is still a valid zero check on the return-only arm. It cannot
// justify either operation on the other arm.
function compareEdge(cc, yes, { left = '%2', right = '%3', type = 'u64', constant = '0' } = {}) {
  const [yesBlock, noBlock] = yes ? ['bb2', 'bb1'] : ['bb1', 'bb2'];
  return repeated.replace('  zero.check', `  %3: u64 = const.int ${constant}
  %4: bool = icmp ${left}, ${right} ; cc ${cc}
  condbr %4, ${yesBlock}, ${noBlock}
bb1:
  zero.check`).replace('  %18:', '  ret %1\nbb2:\n  %18:').replaceAll('u64', type);
}

test('branch evidence needs the exact integer predicate, width, direction and arm', () => {
  // Against zero, if both operands were zero, the branch would be taken
  // for EQ, LE and GE. Only the opposite edge can exclude zero.
  for (const [cc, trueAtZero] of [true, false, false, true, false, true].entries()) {
    for (const pair of [{}, { left: '%3', right: '%2' }]) {
      expect(divisors(compareEdge(cc, !trueAtZero, pair)).branch).toBe(2);
      expect(() => divisors(compareEdge(cc, trueAtZero, pair))).toThrow();
    }
  }
  const yes = compareEdge(1, true);
  for (const bad of [yes.replace(' ; cc 1', ''), yes.replace(' ; cc 1', ' ; cc 9'),
    yes.replace('icmp %2', 'icmp %1'), yes.replace('%4, bb2, bb1', '%4, bb2, bb2'),
    yes.replace('condbr %4', 'condbr %1'), yes.replace('bool = icmp', 'u64 = icmp'),
    yes.replace('%3: u64', '%3: u32'), yes.replace('  ret %1', '  br bb2').replace('  zero.check %2 ; site 1 loc 1\n', '')]) {
    expect(() => divisors(bad)).toThrow();
  }
  // d > x implies nonzero for unsigned x, not signed x. A literal -1
  // also cannot exclude signed zero on the greater-than arm.
  expect(divisors(compareEdge(4, true, { right: '%1' })).branch).toBe(2);
  expect(() => divisors(compareEdge(4, true, { right: '%1', type: 'i64' }))).toThrow();
  expect(() => divisors(compareEdge(4, true, { type: 'i8', constant: '255' }))).toThrow();
  expect(divisors(compareEdge(0, true, { constant: '1' })).branch).toBe(2);
  expect(() => divisors(compareEdge(0, true, { type: 'u8', constant: '256' }))).toThrow();
});


test('an edge fact cannot outlive a redefinition or cover both arms of a join', () => {
  const loop = compareEdge(1, true).replace('  %2: u64 = param #1', `  %5: u64 = param #1
  br bb4
bb4:
  %2: u64 = phi [bb0: %5], [bb2: %36]`).replace('  ret %36', '  br bb4');
  expect(divisors(loop).branch).toBe(2);
  expect(() => divisors(loop.replace('bb2, bb1', 'bb1, bb2'))).toThrow(/unresolved divisor/);
  const join = compareEdge(1, true).replace('  ret %1', '  br bb2');
  expect(divisors(join).branch).toBe(2);
  // The missing edge has no guard. Keep a check on the good edge
  // so rejection cannot be caused by an empty final guard inventory.
  const bypass = join.replace('  zero.check %2 ; site 1 loc 1\n', '')
    .replace('condbr %4, bb2, bb1', 'condbr %4, bb3, bb1')
    .replace('bb1:\n', 'bb3:\n  zero.check %2 ; site 1 loc 1\n  br bb2\nbb1:\n');
  expect(() => divisors(bypass)).toThrow(/unresolved divisor/);
});


// The callee follows its uses. Resolve a literal argument and a choice
// of parameters from the actual body, never from a standard-library name.
const selecting = repeated.replace('  %2: u64 = param #1', `  %3: u64 = const.int 1
  %2: u64 = call @choose(%1, %3)`)
  .replace('  zero.check %2 ; site 1 loc 1\n', '')
  .replace('  ret %36\n}', `  zero.check %2 ; site 1 loc 1
  ret %36
}
fn @choose(x: u64, y: u64) -> u64 {
bb0:
  %8: u64 = param #0
  %9: u64 = param #1
  %12: bool = icmp %9, %8 ; cc 4
  condbr %12, bb2, bb1
bb1:
  br bb3
bb2:
  ret %9
bb3:
  ret %8
}`);

test('inspect both return edges of a local unsigned selector before relying on its result', () => {
  expect(divisors(selecting).selector).toBe(2);
  expect(divisors(selecting.replace('choose(%1, %3)', 'choose(%3, %1)')).selector).toBe(2);
  expect(divisors(selecting.replace('icmp %9, %8 ; cc 4', 'icmp %8, %9 ; cc 3')).selector).toBe(2);
  for (const bad of [selecting.replace('const.int 1', 'const.int 0'),
    selecting.replace('const.int 1', 'param #1'), selecting.replace('cc 4', 'cc 2'),
    selecting.replace('cc 4', 'cc 0'), selecting.replace(' ; cc 4', ''),
    selecting.replace('bb2, bb1', 'bb1, bb2'), selecting.replace('bb2, bb1', 'bb1, bb1'),
    selecting.replace('param #1', 'param #0'), selecting.replace('ret %9', 'ret %8'),
    selecting.replace('br bb3', 'br bb1'), selecting.replace('br bb3', 'br bb4'),
    selecting.replace('  ret %9', '  %17: u64 = const.int 0\n  ret %17'),
    selecting.replace('y: u64', 'y: i64'), selecting.replace('  %9: u64', '  %9: i64'),
    selecting.replace('call @choose', 'call @max'), selecting.replace('const.int 1', 'call @opaque()'),
    selecting.replace('fn @choose', 'extern fn @choose(x: u64, y: u64) -> u64\nfn @choose'),
    selecting.replace('ret %9', 'ret %10'), selecting.replace('cc 4', 'cc 3'),
    selecting.replace('  %3: u64 = const.int 1\n', '').replace('  %18:', '  %3: u64 = const.int 1\n  %18:')]) {
    expect(() => divisors(bad)).toThrow();
  }
});


// A zero divisor forces the first comparison's true edge. That feeds
// true into the PHI, so the false arm containing div/rem is unreachable.
const joined = compareEdge(0, false).replace('  condbr %4, bb1, bb2\nbb1:', `  condbr %4, bb3, bb4
bb3:
  %5: bool = const.int 1
  br bb5
bb4:
  %6: bool = const.int 0
  br bb5
bb5:
  %7: bool = phi [bb3: %5], [bb4: %6]
  condbr %7, bb1, bb2
bb1:`);

test('short circuit PHI evidence is specific to both incoming and outgoing edges', () => {
  expect(divisors(joined).branch).toBe(2);
  expect(divisors(joined.replace('[bb3: %5], [bb4: %6]', '[bb4: %6], [bb3: %5]')).branch).toBe(2);
  for (const bad of [joined.replace('cc 0', 'cc 1'), joined.replace('const.int 1', 'const.int 0'),
    joined.replace('%5: bool', '%5: u64'), joined.replace('[bb3: %5], ', ''),
    joined.replace('bb3: %5', 'bb4: %5'), joined.replace('bb3: %5', 'bb3: %6'),
    joined.replace('bb3: %5', 'bb3: %45'), joined.replace('condbr %7, bb1, bb2', 'condbr %7, bb2, bb1'),
    joined.replace('condbr %7, bb1, bb2', 'condbr %7, bb2, bb2'),
    joined.replace('  ret %1', '  br bb2').replace('  zero.check %2 ; site 1 loc 1\n', '')
      .replace('  ret %36', '  zero.check %2 ; site 1 loc 1\n  ret %36')]) {
    expect(() => divisors(bad)).toThrow();
  }
});

const delayed = joined.replace('  condbr %7, bb1, bb2', `  %9: bool = icmp %1, %3 ; cc 1
  condbr %9, bb6, bb7
bb6:
  br bb8
bb7:
  br bb8
bb8:
  condbr %7, bb1, bb2`);

test('Boolean PHI arm selection survives an intervening diamond, not an earlier use', () => {
  expect(divisors(delayed).branch).toBe(2);
  for (const bad of [delayed.replace('condbr %7, bb1, bb2', 'condbr %7, bb2, bb1'),
    delayed.replace('bb7:\n  br bb8', 'bb7:\n  br bb2').replace('bb6:\n  br bb8', 'bb6:\n  br bb2'),
    delayed.replace('bb6:\n  br bb8', 'bb6:\n  condbr %4, bb2, bb8'),
    delayed.replace('condbr %4, bb3, bb4', 'condbr %4, bb8, bb4')
      .replace('bb4:\n  %6: bool = const.int 0\n  br bb5', 'bb4:\n  %6: bool = const.int 0\n  condbr %4, bb3, bb5')]) {
    expect(() => divisors(bad)).toThrow();
  }
});


// The zero check remains intact in all these mutations. The distinct
// signed MIN/-1 exceptional edge must also survive simplification.
const signedBody = (op, bits = 8) => mir.replace('; file', `fn @repeat(x: i${bits}, d: i${bits}) -> i${bits} {
bb0:
  %1: i${bits} = param #0
  %2: i${bits} = param #1
  zero.check %2 ; site 1 loc 1
  %3: i${bits} = const.int ${1n << BigInt(bits - 1)}
  %4: i${bits} = const.int 18446744073709551615
  %5: bool = icmp %1, %3 ; cc 0
  %6: bool = icmp %2, %4 ; cc 0
  %7: bool = and %5, %6
  condbr %7, bb1, bb2
bb1:
${op === 'div' ? '  trap\n  unreachable' : `  %8: i${bits} = const.int 0\n  br bb3`}
bb2:
  %9: i${bits} = ${op} %1, %2
${op === 'div' ? '  ret %9' : `  br bb3
bb3:
  %10: i${bits} = phi [bb2: %9], [bb1: %8]
  ret %10`}
}
; file`);
const signedEdges = (text, requireSigned = true) => inventory(text, repeatNotes, repeatInputs,
  'grail source 1\n', { requireDivisors: true, requireSigned }).signedEdges;

test('nonzero alone does not establish signed division or remainder safety', () => {
  const q = signedBody('div');
  for (const bad of [q.replace('  trap\n', ''), q.replace('cc 0', 'cc 1'),
    q.replace('and %5, %6', 'and %5, %5'), q.replace('and %5, %6', 'or %5, %6'),
    q.replace('bb1, bb2', 'bb2, bb1'), q.replace('bb1, bb2', 'bb2, bb2'),
    q.replace('icmp %1', 'icmp %2'), q.replace('icmp %2', 'icmp %1'),
    q.replace('int 128', 'int 127'), q.replace('18446744073709551615', '254'),
    q.replace('  %3:', '  %11: bool = const.int 1\n  condbr %11, bb2, bb4\nbb4:\n  %3:')]) {
    expect(() => signedEdges(bad)).toThrow();
  }
  expect(signedEdges(q.replace('  trap\n', ''), false).unresolved[0].result).toBe('%9');
});


test('width-specific exceptional arithmetic: trap division but select zero for remainder', () => {
  for (const width of [8, 16, 32, 64]) {
    const q = signedBody('div', width), r = signedBody('rem', width);
    expect(signedEdges(q)).toEqual({ constant: 0, trap: 1, zero: 0, unresolved: [] });
    expect(signedEdges(r)).toEqual({ constant: 0, trap: 0, zero: 1, unresolved: [] });
    const minusOne = (1n << BigInt(width)) - 1n;
    expect(signedEdges(q.replace('18446744073709551615', String(minusOne))).trap).toBe(1);
    expect(() => signedEdges(q.replace('18446744073709551615', String(minusOne - 1n)))).toThrow();
  }
  const r = signedBody('rem');
  for (const bad of [r.replace('int 0', 'int 1'), r.replace('bb2: %9', 'bb2: %1'),
    r.replace('bb1: %8', 'bb1: %1'), r.replace('bb1: %8', 'bb2: %8'),
    r.replace('phi [bb2: %9], [bb1: %8]', 'const.int 0'), r.replace('br bb3', 'br bb2'),
    r.replace('bb1, bb2', 'bb2, bb1'), r.replace('icmp %1', 'icmp %2'),
    r.replace('%7: bool', '%7: u64'), r.replace('  %8: i8 = const.int 0', '  trap')]) {
    expect(() => signedEdges(bad)).toThrow();
  }
  expect(signedEdges(r.replace('int 0', 'int 256')).zero).toBe(1);
});

test('a nonexceptional constant suffices even without an exceptional fork', () => {
  const text = repeated.replaceAll('u64', 'i8');
  expect(signedEdges(text.replace('param #1', 'const.int 254')).constant).toBe(2);
  expect(() => signedEdges(text.replace('param #1', 'const.int 255'))).toThrow(/signed div edge/);
  expect(signedEdges(text.replace('param #0', 'const.int 0'), false).constant).toBe(1);
  expect(signedEdges(text.replace('param #0', 'const.int 128'), false).constant).toBe(0);
});


const stepped = mir.replace('; file', `fn @scan(x: u64, limit: u64) -> u64 {
bb0:
  %1: u64 = param #0
  %2: u64 = param #1
  zero.check %2 ; site 1 loc 1
  br bb1
bb1:
  %3: u64 = phi [bb0: %1], [bb4: %6]
  %4: bool = icmp %3, %2 ; cc 2
  condbr %4, bb2, bb5
bb2:
  br bb3
bb3:
  %5: u64 = const.int 1
  %6: u64 = add nuw %3, %5
  br bb4
bb4:
  br bb1
bb5:
  ret %3
}
; file`);
const stepGuards = `check scan 10 1 1 105 0 0 2 0 0 0 checked
check scan 6 2 2 106 10 9 3 5 6 4 proved
`;
const stepTypes = `word scan 612067726c 3 2 47 1 2 10 checked
word scan 612067726c 4 5 43 1 2 6 checked
`;
const branchAudit = (dump, guards = stepGuards, types = stepTypes) =>
  inventory(dump, guards, types, 'grail source 1\n', { requireTyped: true }).branchClaims;

test('replay the actual rule 6 unit step on every loop visit', () => {
  expect(branchAudit(stepped)).toEqual({ add: 1, sub: 0 });
  expect(branchAudit(stepped.replace('cc 2', 'cc 5').replace('bb2, bb5', 'bb5, bb2')).add).toBe(1);
  expect(branchAudit(stepped.replace('add nuw %3, %5', 'overflow.check %3, %5 ; site 2 loc 2 op add')).add).toBe(1);
  for (const bad of [stepped.replace('bb2, bb5', 'bb5, bb2'), stepped.replace('bb2, bb5', 'bb2, bb2'),
    stepped.replace('cc 2', 'cc 3'), stepped.replace('cc 2', 'cc 0'), stepped.replace('const.int 1', 'const.int 2'),
    stepped.replace('bb4: %6', 'bb2: %6'), stepped.replace('bb4: %6', 'bb4: %40'),
    stepped.replace('add nuw', 'sub nuw'), stepped.replace('add nuw %3,', 'add nuw %1,'),
    stepped.replace('icmp %3', 'icmp %1'), stepped.replace('bb2, bb5', 'bb2, bb3')]) {
    expect(() => branchAudit(bad)).toThrow();
  }
  expect(() => branchAudit(stepped, stepGuards.replace('6 4 proved', '6 40 proved'))).toThrow();
});


test('subtraction allows equality but not reversed operands or an untested backedge', () => {
  const dump = stepped.replace('cc 2', 'cc 3').replace('add nuw %3, %5', 'sub nuw %2, %3');
  const guards = stepGuards.replace('10 9 3 5', '11 9 2 3');
  const types = stepTypes.replace('43 1 2', '45 1 2');
  const run = text => branchAudit(text, guards, types);
  expect(run(dump)).toEqual({ add: 0, sub: 1 });
  expect(run(dump.replace('cc 3', 'cc 2')).sub).toBe(1);
  expect(run(dump.replace('cc 3', 'cc 4').replace('bb2, bb5', 'bb5, bb2')).sub).toBe(1);
  expect(() => run(dump.replace('cc 3', 'cc 5'))).toThrow();
  expect(() => run(dump.replace('sub nuw %2, %3', 'sub nuw %3, %2'))).toThrow();
  // A bypass from the PHI is unsafe even though every value dominates its use.
  const bypass = dump.replace('  %4: bool', `  %7: bool = icmp %3, %1 ; cc 0
  condbr %7, bb3, bb6
bb6:
  %4: bool`);
  expect(() => run(bypass)).toThrow(/bypass or stale/);
  // Re-entering the operation with the SAME values is different. The
  // backedge is allowed until it reaches either operand definition.
  const same = dump.replace('bb4:\n  br bb1', 'bb4:\n  condbr %4, bb1, bb3');
  expect(run(same).sub).toBe(1);
});
