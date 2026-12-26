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
