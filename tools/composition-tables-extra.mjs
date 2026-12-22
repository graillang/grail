import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './native.mjs';

// Programmatic composition-table generators folded in from Phase 0 review and
// newcomer testing (docs/design/design-completion.md, Phase 0 & Gate 1).
// Every cell is generated from structured axes with explicit target 1.0 contracts.

export function addExpandedCompositionCells(add) {
  // -------------------------------------------------------------------------
  // A. t02_variants_x_ops: 12 variant payload kinds x 13 operations (156 cells)
  // -------------------------------------------------------------------------
  {
    const T = 't02_variants_x_ops';
    const baseHeader = 'use clone;\nuse hash;\nuse ops;\nuse debug;\n';
    const rows = [
      {
        id: 'unit',
        decl: 'enum E { A, B }',
        mk: 'E::A',
        armVal: '.A => 1',
        armRef: '.A => 1',
        ifPat: 'if .A := e { 1 } else { 0 }',
        derivable: { Eq: true, Clone: true, Debug: true, Hash: true },
        mapOk: true,
      },
      {
        id: 'scalar',
        decl: 'enum E { A(u64), B }',
        mk: 'E::A(1)',
        armVal: '.A(n) => n',
        armRef: '.A(n) => n',
        ifPat: 'if .A(n) := e { n } else { 0 }',
        derivable: { Eq: true, Clone: true, Debug: true, Hash: true },
        mapOk: true,
      },
      {
        id: 'owned',
        decl: 'enum E { A(string), B }',
        mk: 'E::A("x".to_string())',
        armVal: '.A(s) => s.len()',
        armRef: '.A(s) => s.len()',
        ifPat: 'if .A(s) := e { s.len() } else { 0 }',
        derivable: { Eq: true, Clone: true, Debug: true, Hash: true },
        mapOk: true,
      },
      {
        id: 'tuple',
        decl: 'enum E { A((u64, u64)), B }',
        mk: 'E::A((1, 0))',
        armVal: '.A(p) => p.0',
        armRef: '.A(p) => p.0',
        ifPat: 'if .A(p) := e { p.0 } else { 0 }',
        derivable: { Eq: true, Clone: true, Debug: true, Hash: true },
        mapOk: true,
      },
      {
        id: 'struct',
        decl: '$derive(Eq, Clone, Debug, Hash)\nstruct Q { n: u64 }\nenum E { A(Q), B }',
        mk: 'E::A(Q { n: 1 })',
        armVal: '.A(q) => q.n',
        armRef: '.A(q) => q.n',
        ifPat: 'if .A(q) := e { q.n } else { 0 }',
        derivable: { Eq: true, Clone: true, Debug: true, Hash: true },
        mapOk: true,
      },
      {
        id: 'typed',
        decl: 'enum E: u8 { A = 1, B = 2 }',
        mk: 'E::A',
        armVal: '.A => 1',
        armRef: '.A => 1',
        ifPat: 'if .A := e { 1 } else { 0 }',
        derivable: { Eq: true, Clone: true, Debug: true, Hash: true },
        mapOk: true,
      },
      {
        id: 'boxed',
        decl: 'enum E { A(Box<E>), B }',
        mk: 'E::A(Box::new(E::B))',
        armVal: '.A(_x) => 1',
        armRef: '.A(_x) => 1',
        ifPat: 'if .A(_x) := e { 1 } else { 0 }',
        derivable: { Eq: true, Clone: true, Debug: true, Hash: true },
        mapOk: true,
      },
      {
        id: 'vector',
        decl: 'enum E { A([]u64), B }',
        mk: 'E::A([1])',
        armVal: '.A(v) => v.len()',
        armRef: '.A(v) => v.len()',
        ifPat: 'if .A(v) := e { v.len() } else { 0 }',
        derivable: { Eq: true, Clone: true, Debug: true, Hash: true },
        mapOk: true,
      },
      {
        id: 'option',
        decl: 'enum E { A(u64?), B }',
        mk: 'E::A(Some(1))',
        armVal: '.A(o) => o ?? 0',
        armRef: '.A(o) => o ?? 0',
        ifPat: 'if .A(o) := e { o ?? 0 } else { 0 }',
        derivable: { Eq: true, Clone: true, Debug: true, Hash: true },
        mapOk: true,
      },
      {
        id: 'closure',
        decl: 'enum E { A(Box<Fn<Owned>() -> u64>), B }',
        mk: 'E::A(Box::new(|| 1))',
        armVal: '.A(f) => f()',
        armRef: '.A(f) => f()',
        ifPat: 'if .A(f) := e { f() } else { 0 }',
        derivable: { Eq: false, Clone: false, Debug: false, Hash: false },
        mapOk: true,
      },
      {
        id: 'dyn',
        decl: 'interface S { fn go(&self) -> u64; }\nstruct D { }\nimpl S for D { fn go(&self) -> u64 { 1 } }\nenum E { A(Box<dyn S>), B }',
        mk: 'E::A(Box::new(D { }))',
        armVal: '.A(d) => d.go()',
        armRef: '.A(d) => d.go()',
        ifPat: 'if .A(d) := e { d.go() } else { 0 }',
        derivable: { Eq: false, Clone: false, Debug: false, Hash: false },
        mapOk: true,
      },
      {
        id: 'result',
        decl: '$derive(Error) struct Bad { }\nenum E { A(Bad!u64), B }',
        mk: 'E::A(1)',
        armVal: '.A(r) => r ?? 0',
        armRef: '.A(r) => { _ := r; 1 }',
        ifPat: 'if .A(r) := e { r ?? 0 } else { 0 }',
        derivable: { Eq: false, Clone: false, Debug: false, Hash: false },
        mapOk: false,
      },
    ];

    const addDerive = (decl, d) => {
      const idx = decl.lastIndexOf('enum E');
      return `${baseHeader}${decl.slice(0, idx)}$derive(${d})\n${decl.slice(idx)}`;
    };

    for (const r of rows) {
      add(T, `v_${r.id}_match_val`, `${r.decl}\nfn main() { e := ${r.mk}; res := match e { ${r.armVal}, .B => 0 }; println(f"{res}"); }`, { expect: 'ok', stdout: '1' });
      add(T, `v_${r.id}_match_ref`, `${r.decl}\nfn f(e: &E) -> u64 { match e { ${r.armRef}, .B => 0 } }\nfn main() { e := ${r.mk}; println(f"{f(&e)}"); ${r.id === 'result' ? 'match e { .A(x) => { x.ignore(); }, .B => {} }' : ''} }`, { expect: 'ok', stdout: '1' });
      add(T, `v_${r.id}_if_pat`, `${r.decl}\nfn main() { e := ${r.mk}; res := ${r.ifPat}; println(f"{res}"); }`, { expect: 'ok', stdout: '1' });
      add(T, `v_${r.id}_missing_arm_refused`, `${r.decl}\nfn main() { e := ${r.mk}; res := match e { ${r.armVal} }; println(f"{res}"); }`, { expect: 'refused', reason: 'non-exhaustive enum match must be refused' });
      add(T, `v_${r.id}_in_vec`, `${r.decl}\nfn main() { mut v: []E = []; v.push(${r.mk}); res := match v.pop() { Some(e) => match e { ${r.armVal}, .B => 0 }, None => 0 }; println(f"{res}"); }`, { expect: 'ok', stdout: '1' });
      add(T, `v_${r.id}_in_option`, `${r.decl}\nfn main() { o: E? = Some(${r.mk}); res := match o { Some(e) => match e { ${r.armVal}, .B => 0 }, None => 0 }; println(f"{res}"); }`, { expect: 'ok', stdout: '1' });
      add(T, `v_${r.id}_in_map`, `${r.decl}\nfn main() { mut m: [u64: E] = [:]; m.insert(1, ${r.mk}); res := match m.remove(&1) { Some(e) => match e { ${r.armVal}, .B => 0 }, None => 0 }; println(f"{res}"); }`, r.mapOk ? { expect: 'ok', stdout: '1' } : { expect: 'refused', diagMatch: 'E6201', reason: 'map values cannot hold must-handle Result payloads' });
      add(T, `v_${r.id}_returned`, `${r.decl}\nfn mk() -> E { ${r.mk} }\nfn main() { e := mk(); res := match e { ${r.armVal}, .B => 0 }; println(f"{res}"); }`, { expect: 'ok', stdout: '1' });
      add(T, `v_${r.id}_through_result`, `$derive(Error) struct Err { }\n${r.decl}\nfn mk() -> Err!E { ${r.mk} }\nfn main() { e := mk().expect("ok"); res := match e { ${r.armVal}, .B => 0 }; println(f"{res}"); }`, { expect: 'ok', stdout: '1' });

      // Derives
      add(T, `v_${r.id}_derive_eq`, `${addDerive(r.decl, 'Eq')}\nfn main() { a := ${r.mk}; b := ${r.mk}; println(f"{a == b}"); }`, r.derivable.Eq ? { expect: 'ok', stdout: 'true' } : { expect: 'refused', reason: `${r.id} payload does not implement Eq` });
      add(T, `v_${r.id}_derive_clone`, `${addDerive(r.decl, 'Clone')}\nfn main() { a := ${r.mk}; b := a.clone(); res := match b { ${r.armVal}, .B => 0 }; println(f"{res}"); ${r.id === 'result' ? 'match a { .A(x) => { x.ignore(); }, .B => {} }' : ''} }`, r.derivable.Clone ? { expect: 'ok', stdout: '1' } : { expect: 'refused', reason: `${r.id} payload does not implement Clone` });
      add(T, `v_${r.id}_derive_debug`, `${addDerive(r.decl, 'Debug')}\nfn main() { a := ${r.mk}; s := f"{a}"; println(f"{s.len() > 0}"); ${r.id === 'result' ? 'match a { .A(x) => { x.ignore(); }, .B => {} }' : ''} }`, r.derivable.Debug ? { expect: 'ok', stdout: 'true' } : { expect: 'refused', reason: `${r.id} payload does not implement Debug` });
      add(T, `v_${r.id}_derive_hash`, `${addDerive(r.decl, 'Eq, Hash')}\nfn main() { mut m: [E: u64] = [:]; m.insert(${r.mk}, 1); println(f"{m.len()}"); }`, r.derivable.Hash ? { expect: 'ok', stdout: '1' } : { expect: 'refused', reason: `${r.id} payload does not implement Hash` });
    }
  }

  // -------------------------------------------------------------------------
  // B. t07_generics_x_ops_bounds_dyn:
  //    - Generic comparisons: 4 ops x 4 types x 6 operand forms (96 cells)
  //    - Generic arithmetic: 4 types x 6 operand forms (24 cells)
  //    - Derives x 17 field types x 5 derives (85 cells)
  // -------------------------------------------------------------------------
  {
    const T = 't07_generics_x_ops_bounds_dyn';
    const gPre = `use ops;
use order;
use clone;
use hash;
$derive(Eq, Ord, Clone, Hash, Debug) struct P { n: u64 }
impl ops::Add for P { type Output = P; fn add(self, o: P) -> P { P { n: self.n + o.n } } }
struct W<T> { x: T, y: T }`;

    const cmpOps = [
      { id: 'eq', op: '==', bound: 'ops::Eq', exp: 'false' },
      { id: 'ne', op: '!=', bound: 'ops::Eq', exp: 'true' },
      { id: 'lt', op: '<', bound: 'order::Ord', exp: 'true' },
      { id: 'ge', op: '>=', bound: 'order::Ord', exp: 'false' },
    ];
    const cmpTypes = [
      { id: 'u64', a: '3u64', b: '9u64' },
      { id: 'f64', a: '3.0', b: '9.0' },
      { id: 'string', a: '"aa".to_string()', b: '"zz".to_string()' },
      { id: 'struct_P', a: 'P { n: 3 }', b: 'P { n: 9 }' },
    ];
    const cmpForms = [
      { id: 'val', fn: (op, b) => `fn f<T: ${b}>(a: T, b: T) -> bool { a ${op} b }`, call: (a, b) => `f(${a}, ${b})` },
      { id: 'ref', fn: (op, b) => `fn f<T: ${b}>(a: &T, b: &T) -> bool { a ${op} b }`, call: (a, b) => `p := ${a}; q := ${b}; f(&p, &q)` },
      { id: 'deref', fn: (op, b) => `fn f<T: ${b}>(a: &T, b: &T) -> bool { a.* ${op} b.* }`, call: (a, b) => `p := ${a}; q := ${b}; f(&p, &q)` },
      { id: 'elem', fn: (op, b) => `fn f<T: ${b}>(v: &[T]) -> bool { v[0] ${op} v[1] }`, call: (a, b) => `xs := [${a}, ${b}]; f(&xs)` },
      { id: 'field', fn: (op, b) => `fn f<T: ${b}>(w: &W<T>) -> bool { w.x ${op} w.y }`, call: (a, b) => `w := W { x: ${a}, y: ${b} }; f(&w)` },
      { id: 'mut_ref', fn: (op, b) => `fn f<T: ${b}>(a: &mut T, b: &mut T) -> bool { a ${op} b }`, call: (a, b) => `mut p := ${a}; mut q := ${b}; f(&mut p, &mut q)` },
    ];
    for (const op of cmpOps) {
      for (const ty of cmpTypes) {
        for (const form of cmpForms) {
          const src = `${gPre}\n${form.fn(op.op, op.bound)}\nfn main() { r := { ${form.call(ty.a, ty.b)} }; println(f"{r}"); }`;
          add(T, `gcmp_${op.id}_${ty.id}_${form.id}`, src, { expect: 'ok', stdout: op.exp });
        }
      }
    }

    const arithTypes = [
      { id: 'u64', a: '3u64', b: '9u64', ok: 'r == 12u64' },
      { id: 'i32', a: '3i32', b: '9i32', ok: 'r == 12i32' },
      { id: 'f64', a: '3.0', b: '9.0', ok: 'r == 12.0' },
      { id: 'struct_P', a: 'P { n: 3 }', b: 'P { n: 9 }', ok: 'r.n == 12' },
    ];
    const arithForms = [
      { id: 'val', fn: 'fn f<T: ops::Add<Output = T>>(a: T, b: T) -> T { a + b }', call: (a, b) => `f(${a}, ${b})` },
      { id: 'ref', fn: 'fn f<T: ops::Add<Output = T>>(a: &T, b: &T) -> T { a + b }', call: (a, b) => `p := ${a}; q := ${b}; f(&p, &q)` },
      { id: 'deref', fn: 'fn f<T: ops::Add<Output = T>>(a: &T, b: &T) -> T { a.* + b.* }', call: (a, b) => `p := ${a}; q := ${b}; f(&p, &q)` },
      { id: 'elem', fn: 'fn f<T: ops::Add<Output = T>>(v: &[T]) -> T { v[0] + v[1] }', call: (a, b) => `xs := [${a}, ${b}]; f(&xs)` },
      { id: 'field', fn: 'fn f<T: ops::Add<Output = T>>(w: &W<T>) -> T { w.x + w.y }', call: (a, b) => `w := W { x: ${a}, y: ${b} }; f(&w)` },
      { id: 'mut_ref', fn: 'fn f<T: ops::Add<Output = T>>(a: &mut T, b: &mut T) -> T { a + b }', call: (a, b) => `mut p := ${a}; mut q := ${b}; f(&mut p, &mut q)` },
    ];
    for (const ty of arithTypes) {
      for (const form of arithForms) {
        const src = `${gPre}\n${form.fn}\nfn main() { r := { ${form.call(ty.a, ty.b)} }; println(f"{${ty.ok}}"); }`;
        add(T, `garith_${ty.id}_${form.id}`, src, { expect: 'ok', stdout: 'true' });
      }
    }

    // Derives x 17 field types x 5 derives (85 cells)
    const dPre = `use clone;
use hash;
use order;
use ops;
use rc;
use debug;
$derive(Eq, Ord, Hash, Clone, Debug, Default) struct In { n: u64 }
$derive(Eq, Ord, Hash, Clone, Debug) enum En { A, B(u64) }`;
    const dFields = [
      { id: 'u64', ty: 'u64', mk: '7u64', noHash: false, noOrd: false },
      { id: 'bool', ty: 'bool', mk: 'true', noHash: false, noOrd: false },
      { id: 'char', ty: 'char', mk: "'a'", noHash: false, noOrd: false },
      { id: 'f64', ty: 'f64', mk: '1.5', noHash: true, noOrd: false },
      { id: 'string', ty: 'string', mk: '"a".to_string()', noHash: false, noOrd: false },
      { id: 'vec_u64', ty: '[]u64', mk: '[]u64[1, 2]', noHash: false, noOrd: false },
      { id: 'vec_str', ty: '[]string', mk: '["a".to_string()]', noHash: false, noOrd: false },
      { id: 'opt_u64', ty: 'u64?', mk: 'Some(7u64)', noHash: false, noOrd: false },
      { id: 'opt_str', ty: 'string?', mk: 'Some("a".to_string())', noHash: false, noOrd: false },
      { id: 'tuple', ty: '(u64, u64)', mk: '(1u64, 2u64)', noHash: false, noOrd: false },
      { id: 'array3', ty: '[3]u64', mk: '[1u64, 2u64, 3u64]', noHash: false, noOrd: false },
      { id: 'struct', ty: 'In', mk: 'In { n: 7 }', noHash: false, noOrd: false },
      { id: 'enum', ty: 'En', mk: 'En::B(7)', noHash: false, noOrd: false },
      { id: 'box_struct', ty: 'Box<In>', mk: 'Box::new(In { n: 7 })', noHash: false, noOrd: false },
      { id: 'vec_struct', ty: '[]In', mk: '[In { n: 7 }]', noHash: false, noOrd: false },
      { id: 'map', ty: '[string: u64]', mk: '["a".to_string(): 1u64]', noHash: true, noOrd: true },
      { id: 'arc', ty: 'rc::Arc<In>', mk: 'rc::Arc::new(In { n: 7 })', noHash: false, noOrd: false },
    ];
    const dCols = [
      { id: 'Eq', attr: 'Eq', body: 'fn main() { println(f"{mk() == mk()}"); }', out: 'true' },
      { id: 'Ord', attr: 'Eq, Ord', body: 'fn main() { println(f"{mk() <= mk()}"); }', out: 'true' },
      { id: 'Hash', attr: 'Eq, Hash', body: 'fn main() { mut m: [S: u64] = [:]; m.insert(mk(), 1); println(f"{m.len()}"); }', out: '1' },
      { id: 'Clone', attr: 'Clone', body: 'fn main() { a := mk(); _ := a.clone(); println("ok"); }', out: 'ok' },
      { id: 'Debug', attr: 'Debug', body: 'fn main() { a := mk(); s := f"{a}"; println(f"{s.len() > 0}"); }', out: 'true' },
    ];
    for (const f of dFields) {
      for (const c of dCols) {
        const refused = (c.id === 'Hash' && f.noHash) || (c.id === 'Ord' && f.noOrd);
        const src = `${dPre}\n$derive(${c.attr})\nstruct S { v: ${f.ty} }\nfn mk() -> S { S { v: ${f.mk} } }\n${c.body}`;
        add(T, `derive_${c.id}_${f.id}`, src, refused
          ? { expect: 'refused', reason: `${c.id} is deliberately not derived for ${f.ty} (non-canonical order/hash)` }
          : { expect: 'ok', stdout: c.out });
      }
    }
  }

  // -------------------------------------------------------------------------
  // C. t09_borrows_x_contexts: 6 borrowed types x 18 contexts (108+ cells)
  // -------------------------------------------------------------------------
  {
    const T = 't09_borrows_x_contexts';
    const bTypes = [
      {
        id: 'ref_u64',
        pre: '',
        setup: 'x: u64 = 7;',
        expr: '&x',
        ty: '&u64',
        tyParen: '(&u64)',
        tyA: '&a u64',
        tyAParen: '(&a u64)',
        read: 'v.*',
        out: '7',
        mutOnly: false,
      },
      {
        id: 'mut_ref_u64',
        pre: '',
        setup: 'mut x: u64 = 7;',
        expr: '&mut x',
        ty: '&mut u64',
        tyParen: '(&mut u64)',
        tyA: '&a mut u64',
        tyAParen: '(&a mut u64)',
        read: 'v.*',
        out: '7',
        mutOnly: true,
      },
      {
        id: 'ref_str',
        pre: '',
        setup: 's := "abcdefg".to_string();',
        expr: '&s[..]',
        ty: '&str',
        tyParen: '&str', tyOpt: '(&str)?',
        tyA: '&a str',
        tyAParen: '&a str',
        read: 'v.len()',
        out: '7',
        mutOnly: false,
      },
      {
        id: 'ref_slice',
        pre: '',
        setup: 'xs := [7u64, 8u64];',
        expr: '&xs[..]',
        ty: '&[u64]',
        tyParen: '&[u64]', tyOpt: '(&[u64])?',
        tyA: '&a [u64]',
        tyAParen: '&a [u64]',
        read: 'v[0]',
        out: '7',
        mutOnly: false,
      },
      {
        id: 'opt_ref_u64',
        pre: '',
        setup: 'x: u64 = 7;',
        expr: 'Some(&x)',
        ty: '(&u64)?',
        tyParen: '((&u64)?)',
        tyA: '(&a u64)?',
        tyAParen: '((&a u64)?)',
        read: 'match v { Some(p) => p.*, None => 0u64 }',
        out: '7',
        mutOnly: false,
      },
      {
        id: 'view_struct',
        pre: 'struct View<a> { d: &a [u64] }',
        setup: 'xs := [7u64, 8u64];',
        expr: 'View { d: &xs[..] }',
        ty: 'View',
        tyParen: 'View',
        tyA: 'View<a>',
        tyAParen: 'View<a>',
        read: 'v.d[0]',
        out: '7',
        mutOnly: false,
      },
      {
        id: 'ref_dyn',
        pre: 'interface Show { fn val(&self) -> u64; }\nstruct Num { n: u64 }\nimpl Show for Num { fn val(&self) -> u64 { self.n } }',
        setup: 'x := Num { n: 7 }; d_in: &dyn Show = &x;',
        expr: 'd_in',
        ty: '&dyn Show',
        tyParen: '(&dyn Show)',
        tyOpt: '(&dyn Show)?',
        tyA: '&a dyn Show',
        tyAParen: '(&a dyn Show)',
        read: 'v.val()',
        out: '7',
        mutOnly: false,
      },
      {
        id: 'mut_ref_dyn',
        pre: 'interface MutShow { fn bump(&mut self, by: u64) -> u64; }\nstruct Num { n: u64 }\nimpl MutShow for Num { fn bump(&mut self, by: u64) -> u64 { self.n = self.n + by; self.n } }',
        setup: 'mut x := Num { n: 6 }; d_in: &mut dyn MutShow = &mut x;',
        expr: 'd_in',
        ty: '&mut dyn MutShow',
        tyParen: '(&mut dyn MutShow)',
        tyOpt: '(&mut dyn MutShow)?',
        tyA: '&a mut dyn MutShow',
        tyAParen: '(&a mut dyn MutShow)',
        read: 'v.bump(1)',
        out: '7',
        mutOnly: true,
      },
    ];
    for (const b of bTypes) {
      const p = b.pre ? `${b.pre}\n` : '';
      add(T, `b_${b.id}_local`, `${p}fn main() { ${b.setup} v := ${b.expr}; println(f"{${b.read}}"); }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_annot_local`, `${p}fn main() { ${b.setup} v: ${b.ty} = ${b.expr}; println(f"{${b.read}}"); }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_param`, `${p}fn f(v: ${b.ty}) -> u64 { ${b.read} }\nfn main() { ${b.setup} println(f"{f(${b.expr})}"); }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_pass_return`, `${p}fn f<a>(v: ${b.tyA}) -> ${b.tyA} { v }\nfn main() { ${b.setup} v := f(${b.expr}); println(f"{${b.read}}"); }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_struct_field`, `${p}struct H<a> { v: ${b.tyA} }\nfn main() { ${b.setup} h := H { v: ${b.expr} }; { v } := h; println(f"{${b.read}}"); }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_vec`, `${p}fn main() { ${b.setup} mut l: []${b.tyParen} = []; l.push(${b.expr}); if Some(v) := l.pop() { println(f"{${b.read}}"); } }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_vec_ctor_empty`, `${p}fn main() { ${b.setup} mut l := []${b.tyParen}(); l.push(${b.expr}); if Some(v) := l.pop() { println(f"{${b.read}}"); } }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_map_ctor_empty`, `${p}fn main() { ${b.setup} mut m := [u64: ${b.ty}](); m.insert(1, ${b.expr}); if Some(v) := m.remove(&1) { println(f"{${b.read}}"); } }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_vec_lit`, `${p}fn main() { ${b.setup} l := [${b.expr}]; println(f"{l.len() + 6}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `b_${b.id}_for_val`, `${p}fn main() { ${b.setup} mut l: []${b.tyParen} = []; l.push(${b.expr}); for v in l { println(f"{${b.read}}"); } }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_fixed_array`, `${p}fn main() { ${b.setup} l: [1]${b.tyParen} = [${b.expr}]; println(f"{l.len() + 6}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `b_${b.id}_map_val`, `${p}fn main() { ${b.setup} mut m: [u64: ${b.ty}] = [:]; m.insert(1, ${b.expr}); if Some(v) := m.remove(&1) { println(f"{${b.read}}"); } }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_option`, `${p}fn main() { ${b.setup} o: ${b.tyOpt ?? `${b.tyParen}?`} = Some(${b.expr}); if Some(v) := o { println(f"{${b.read}}"); } }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_tuple`, `${p}fn main() { ${b.setup} (v, _n) := (${b.expr}, 1u64); println(f"{${b.read}}"); }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_result_ok`, `${p}$derive(Error) struct E {}\nfn f<a>(v: ${b.tyA}) -> E!${b.tyA} { v }\nfn main() { ${b.setup} v := f(${b.expr}).expect("e"); println(f"{${b.read}}"); }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_enum_payload`, `${p}enum E<a> { A(${b.tyA}), B }\nfn main() { ${b.setup} e := E::A(${b.expr}); match e { .A(v) => println(f"{${b.read}}"), .B => println("0") } }`, { expect: 'ok', stdout: b.out });
      const capFn = b.mutOnly ? 'FnMut() -> u64' : 'Fn() -> u64';
      add(T, `b_${b.id}_closure_cap`, `${p}fn call(mut f: ${capFn}) -> u64 { f() }\nfn main() { ${b.setup} v := ${b.expr}; println(f"{call([move v] || ${b.read})}"); }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_generic_arg`, `${p}fn id<T>(x: T) -> T { x }\nfn main() { ${b.setup} v := id(${b.expr}); println(f"{${b.read}}"); }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_box`, `${p}fn main() { ${b.setup} b := Box::new(${b.expr}); v := b.*; println(f"{${b.read}}"); }`, { expect: 'ok', stdout: b.out });
      add(T, `b_${b.id}_escape_refused`, `${p}fn f() -> ${b.ty} { ${b.setup} ${b.expr} }\nfn main() { _ := f(); }`, { expect: 'refused', reason: 'returning a borrow of a local must be refused' });
    }
    // Also explicitly test View<_> elision syntax
    add(T, 'b_view_elided_underscore_local', `struct View<a> { d: &a [u64] }\nfn main() { xs := [7u64, 8u64]; v: View<_> = View { d: &xs[..] }; println(f"{v.d[0]}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'b_view_elided_underscore_param', `struct View<a> { d: &a [u64] }\nfn f(v: View<_>) -> u64 { v.d[0] }\nfn main() { xs := [7u64, 8u64]; println(f"{f(View { d: &xs[..] })}"); }`, { expect: 'ok', stdout: '7' });

    // P1.7: Returning &a dyn I and &a mut dyn I across function boundaries inside every wrapper,
    // with aggressive stack clobbering between return and dispatch (catches dangling stack DynPair).
    const dynPre = [
      'interface Show { fn val(&self) -> u64; }',
      'interface MutShow { fn bump(&mut self, by: u64) -> u64; }',
      'struct A { n: u64 }',
      'impl Show for A { fn val(&self) -> u64 { self.n } }',
      'impl MutShow for A { fn bump(&mut self, by: u64) -> u64 { self.n = self.n + by; self.n } }',
      'struct B { k: u64, m: u64 }',
      'impl Show for B { fn val(&self) -> u64 { self.k * 10 + self.m } }',
      'struct Bad { code: u64 }',
      'struct Wrap<a> { d: &a dyn Show }',
      '$copy struct CopyWrap<a> { d: &a dyn Show }',
      'struct Pair<a> { d1: &a dyn Show, d2: &a dyn Show }',
      'enum Choice<a> { Hit(&a dyn Show), Empty }',
      'fn clobber(depth: u64) -> u64 { mut buf := [0xdeadbeefcafebabe; 16]; if depth == 0 { return buf[0] ^ buf[15]; } return clobber(depth - 1) ^ buf[depth % 16]; }',
    ].join('\n');
    add(T, 'p17_dyn_ret_opt_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show) -> (&a dyn Show)? { Some(x) }\nfn main() { a := A { n: 7 }; o := mk(&a); _ := clobber(10); if Some(d) := o { println(f"{d.val()}"); } }`, { expect: 'ok', stdout: '7' });
    add(T, 'p17_dyn_ret_res_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show) -> Bad!(&a dyn Show) { x }\nfn main() { b := B { k: 3, m: 4 }; r := mk(&b); _ := clobber(10); match r { d: &dyn Show => println(f"{d.val()}"), _: Bad => println("0") } }`, { expect: 'ok', stdout: '34' });
    add(T, 'p17_dyn_ret_err_any_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show) -> !(&a dyn Show) { x }\nfn main() { a := A { n: 7 }; r := mk(&a); _ := clobber(10); match r { d: &dyn Show => println(f"{d.val()}"), Err(_) => println("0") } }`, { expect: 'ok', stdout: '7' });
    add(T, 'p17_dyn_ret_tup_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show, y: &a dyn Show) -> (&a dyn Show, &a dyn Show) { (x, y) }\nfn main() { a := A { n: 7 }; b := B { k: 3, m: 4 }; tp := mk(&a, &b); _ := clobber(10); println(f"{tp.0.val() + tp.1.val()}"); }`, { expect: 'ok', stdout: '41' });
    add(T, 'p17_dyn_ret_struct_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show) -> Wrap<a> { Wrap { d: x } }\nfn main() { a := A { n: 7 }; w := mk(&a); _ := clobber(10); println(f"{w.d.val()}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'p17_dyn_ret_copy_struct_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show) -> CopyWrap<a> { CopyWrap { d: x } }\nfn main() { a := A { n: 7 }; cw := mk(&a); cw2 := cw; _ := clobber(10); println(f"{cw.d.val() + cw2.d.val()}"); }`, { expect: 'ok', stdout: '14' });
    add(T, 'p17_dyn_ret_enum_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show) -> Choice<a> { Choice::Hit(x) }\nfn main() { b := B { k: 3, m: 4 }; ch := mk(&b); _ := clobber(10); match ch { Choice::Hit(d) => println(f"{d.val()}"), Choice::Empty => println("0") } }`, { expect: 'ok', stdout: '34' });
    add(T, 'p17_dyn_ret_nested_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show) -> Bad!(((&a dyn Show, u64))?) { Some((x, 42)) }\nfn main() { a := A { n: 7 }; r := mk(&a); _ := clobber(10); match r { o: ((&dyn Show, u64))? => { if Some(p) := o { println(f"{p.0.val() + p.1}"); } }, _: Bad => println("0") } }`, { expect: 'ok', stdout: '49' });
    add(T, 'p17_dyn_ret_vec_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show, y: &a dyn Show) -> []&a dyn Show { mut v := []&a dyn Show(); v.push(x); v.push(y); v }\nfn main() { a := A { n: 7 }; b := B { k: 3, m: 4 }; v := mk(&a, &b); _ := clobber(10); println(f"{v[0].val() + v[1].val()}"); }`, { expect: 'ok', stdout: '41' });
    add(T, 'p17_dyn_ret_arr_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show, y: &a dyn Show) -> [2]&a dyn Show { [x, y] }\nfn main() { a := A { n: 7 }; b := B { k: 3, m: 4 }; ar := mk(&a, &b); _ := clobber(10); println(f"{ar[0].val() + ar[1].val()}"); }`, { expect: 'ok', stdout: '41' });
    add(T, 'p17_dyn_ret_map_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show, y: &a dyn Show) -> [string: &a dyn Show] { mut m := [string: &a dyn Show](); m.insert("a".to_string(), x); m.insert("b".to_string(), y); m }\nfn main() { a := A { n: 7 }; b := B { k: 3, m: 4 }; m := mk(&a, &b); _ := clobber(10); if Some(d) := m.get("b") { println(f"{d.val()}"); } }`, { expect: 'ok', stdout: '34' });
    add(T, 'p17_dyn_ret_closure_clobber', `${dynPre}\nfn mk<a>(x: &a dyn Show) -> Box<Fn<a>() -> u64> { Box::new([copy x] || x.val()) }\nfn main() { b := B { k: 3, m: 4 }; f := mk(&b); _ := clobber(10); println(f"{f()}"); }`, { expect: 'ok', stdout: '34' });
    add(T, 'p17_dyn_ret_mut_opt_clobber', `${dynPre}\nfn mk<a>(x: &a mut dyn MutShow) -> (&a mut dyn MutShow)? { Some(x) }\nfn main() { mut a := A { n: 10 }; o := mk(&mut a); _ := clobber(10); if Some(d) := o { println(f"{d.bump(5)}"); } }`, { expect: 'ok', stdout: '15' });
    add(T, 'p17_dyn_ret_mut_res_clobber', `${dynPre}\nfn mk<a>(x: &a mut dyn MutShow) -> Bad!(&a mut dyn MutShow) { x }\nfn main() { mut a := A { n: 10 }; r := mk(&mut a); _ := clobber(10); match r { d: &mut dyn MutShow => println(f"{d.bump(7)}"), _: Bad => println("0") } }`, { expect: 'ok', stdout: '17' });
    add(T, 'p17_dyn_copy_reassign_independent', `${dynPre}\nfn main() { a := A { n: 7 }; b := B { k: 3, m: 4 }; mut d1: &dyn Show = &a; d2 := d1; d1 = &b; _ := clobber(10); println(f"{d2.val()},{d1.val()}"); }`, { expect: 'ok', stdout: '7,34' });
    add(T, 'p17_dyn_writeback_cycle_release', `${dynPre}\nfn mk<a>(x: &a dyn Show) -> Pair<a> { Pair { d1: x, d2: x } }\nfn set_p<a>(p: &mut Pair<a>, x: &a dyn Show) { p.d1 = x; p.d2 = x; }\nfn main() { a := A { n: 7 }; mut b := B { k: 3, m: 4 }; { mut p := mk(&a); _ := p.d1.val(); _ := p.d2.val(); set_p(&mut p, &b); _ := clobber(10); assert(p.d1.val() == 34); assert(p.d2.val() == 34); } b.k = 9; println(f"{b.k}"); }`, { expect: 'ok', stdout: '9' });
    add(T, 'p17_dyn_escape_opt_refused', `${dynPre}\nfn mk() -> (&dyn Show)? { a := A { n: 1 }; Some(&a) }\nfn main() { _ := mk(); }`, { expect: 'refused', reason: 'returning &dyn Show to local inside Option must be refused' });
    add(T, 'p17_dyn_escape_res_refused', `${dynPre}\nfn mk() -> Bad!(&dyn Show) { a := A { n: 1 }; &a }\nfn main() { _ := mk(); }`, { expect: 'refused', reason: 'returning &dyn Show to local inside Result must be refused' });
    add(T, 'p17_dyn_escape_struct_refused', `${dynPre}\nfn mk<a>(_: &a A) -> Wrap<a> { a := A { n: 1 }; Wrap { d: &a } }\nfn main() { x := A { n: 2 }; _ := mk(&x); }`, { expect: 'refused', reason: 'returning &dyn Show to local inside struct must be refused' });
    add(T, 'p17_dyn_escape_enum_refused', `${dynPre}\nfn mk<a>(_: &a A) -> Choice<a> { a := A { n: 1 }; Choice::Hit(&a) }\nfn main() { x := A { n: 2 }; _ := mk(&x); }`, { expect: 'refused', reason: 'returning &dyn Show to local inside enum must be refused' });
    add(T, 'p17_dyn_escape_vec_refused', `${dynPre}\nfn mk() -> []&dyn Show { a := A { n: 1 }; mut v := []&dyn Show(); v.push(&a); v }\nfn main() { _ := mk(); }`, { expect: 'refused', reason: 'returning &dyn Show to local inside Vec must be refused' });
    add(T, 'p17_dyn_escape_closure_refused', `${dynPre}\nfn mk() -> Box<Fn<Owned>() -> u64> { a := A { n: 1 }; d: &dyn Show = &a; [copy d] || d.val() }\nfn main() { _ := mk(); }`, { expect: 'refused', reason: 'returning Owned closure capturing &dyn Show to local must be refused' });
  }

  // -------------------------------------------------------------------------
  // D. t10_errors_linear_x_control:
  //    - 4 must-use kinds x 13 valid-use paths (52 cells)
  //    - 4 must-use kinds x 14 leak/double-use paths (56 cells, incl. 3 spawn forms!)
  //    - Failed read paths (fs::read / f.read on dir & /proc/self/mem) (3 cells)
  // -------------------------------------------------------------------------
  {
    const T = 't10_errors_linear_x_control';
    const muKinds = [
      {
        id: 'linear',
        ty: 'L',
        pre: '$linear struct L { id: u64 }\nfn mk() -> L { L { id: 7 } }\nfn eat(l: L) -> u64 { { id } := l; id }',
        diag: 'E6202',
      },
      {
        id: 'linear_struct',
        ty: 'H',
        pre: '$linear struct L { id: u64 }\n$linear struct H { l: L }\nfn mk() -> H { H { l: L { id: 7 } } }\nfn eat(h: H) -> u64 { { l } := h; { id } := l; id }',
        diag: 'E6202',
      },
      {
        id: 'linear_opt',
        ty: 'L?', vecTy: '[](L?)',
        pre: '$linear struct L { id: u64 }\nfn mk() -> L? { Some(L { id: 7 }) }\nfn eat(o: L?) -> u64 { match o { Some(l) => { { id } := l; id }, None => 0 } }',
        diag: 'E6202',
      },
      {
        id: 'result',
        ty: 'Bad!u64', vecTy: '[](Bad!u64)',
        pre: '$derive(Error) struct Bad { }\nfn mk() -> Bad!u64 { 7 }\nfn eat(r: Bad!u64) -> u64 { r ?? 0 }',
        diag: 'E6200',
      },
    ];
    for (const k of muKinds) {
      // Valid-use paths (must compile & print 7)
      add(T, `mu_ok_${k.id}_straight`, `${k.pre}\nfn main() { v := mk(); println(f"{eat(v)}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_early_ret`, `${k.pre}\nfn f(b: bool) -> u64 { v := mk(); if b { return eat(v); } eat(v) }\nfn main() { println(f"{f(true)}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_both_branches`, `${k.pre}\nfn c(n: u64) -> bool { n > 100 }\nfn main() { v := mk(); r := if c(1) { eat(v) } else { eat(v) }; println(f"{r}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_loop_used`, `${k.pre}\nfn main() { mut s := 0u64; for _i in 1 { v := mk(); s += eat(v); } println(f"{s}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_break_used`, `${k.pre}\nfn main() { mut s := 0u64; loop { v := mk(); s += eat(v); break; } println(f"{s}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_defer`, `${k.pre}\nfn main() { v := mk(); defer { println(f"{eat(v)}"); } }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_errdefer_ret`, `${k.pre}\n$derive(Error) struct E {}\nfn f(fail_it: bool) -> E!u64 { v := mk(); errdefer { _ := eat(v); } if fail_it { return E {}; } eat(v) }\nfn main() { r := f(false).expect("x"); println(f"{r}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_through_try`, `${k.pre}\n$derive(Error) struct E {}\nfn step() -> E!u64 { 0 }\nfn f() -> E!u64 { v := mk(); errdefer { _ := eat(v); } _ := step()?; eat(v) }\nfn main() { r := f().expect("x"); println(f"{r}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_vec_drained`, `${k.pre}\nfn main() { mut l: ${k.vecTy ?? `[]${k.ty}`} = []; l.push(mk()); mut s := 0u64; for v in l { s += eat(v); } println(f"{s}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_match_parts`, `${k.pre}\nfn main() { v := mk(); (a, b) := (v, 1u64); println(f"{eat(a)}"); _ := b; }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_replace_field`, `use mem;\n${k.pre}\n$linear struct K { v: ${k.ty} }\nfn main() { mut k := K { v: mk() }; old := mem::replace(&mut k.v, mk()); a := eat(old); { v } := k; println(f"{eat(v) + a - 7}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_closure_once`, `${k.pre}\nfn main() { v := mk(); f := [move v] || eat(v); println(f"{f()}"); }`, { expect: 'ok', stdout: '7' });
      add(T, `mu_ok_${k.id}_spawned`, `${k.pre}\nfn main() { r := task_scope(|s| -> u64 { v := mk(); h := s.spawn([move v] || eat(v)); h.join() }); println(f"{r}"); }`, { expect: 'ok', stdout: '7' });

      // Leak / double-use paths (MUST ALL BE REFUSED!)
      const badReason = `must-use (${k.id}) must not be dropped, leaked, or double-consumed`;
      add(T, `mu_bad_${k.id}_dropped`, `${k.pre}\nfn main() { _v := mk(); }`, { expect: 'refused', reason: badReason });
      add(T, `mu_bad_${k.id}_early_ret_leaks`, `${k.pre}\nfn f(b: bool) -> u64 { v := mk(); if b { return 0; } eat(v) }\nfn main() { println(f"{f(true)}"); }`, { expect: 'refused', reason: badReason });
      add(T, `mu_bad_${k.id}_one_branch`, `${k.pre}\nfn c(n: u64) -> bool { n > 100 }\nfn main() { v := mk(); if c(1) { println(f"{eat(v)}"); } }`, { expect: 'refused', reason: badReason });
      add(T, `mu_bad_${k.id}_leak_try`, `${k.pre}\n$derive(Error) struct E {}\nfn step() -> E!u64 { E {} }\nfn f() -> E!u64 { v := mk(); _ := step()?; eat(v) }\nfn main() { _ := f().ignore(); }`, { expect: 'refused', reason: badReason });
      add(T, `mu_bad_${k.id}_overwritten`, `${k.pre}\nfn main() { mut v := mk(); v = mk(); println(f"{eat(v)}"); }`, { expect: 'refused', reason: badReason });
      add(T, `mu_bad_${k.id}_used_twice`, `${k.pre}\nfn main() { v := mk(); _ := eat(v); println(f"{eat(v)}"); }`, { expect: 'refused', reason: badReason });
      add(T, `mu_bad_${k.id}_leaked_closure`, `${k.pre}\nfn main() { v := mk(); f := [move v] || 1u64; println(f"{f()}"); }`, { expect: 'refused', reason: badReason });
      add(T, `mu_bad_${k.id}_vec_dropped`, `${k.pre}\nfn main() { mut l: ${k.vecTy ?? `[]${k.ty}`} = []; l.push(mk()); println(f"{l.len()}"); }`, { expect: 'refused', reason: badReason });
      add(T, `mu_bad_${k.id}_ignored_arm`, `${k.pre}\nfn main() { v := mk(); (a, _) := (v, 1u64); _ := a; }`, { expect: 'refused', reason: badReason });
      add(T, `mu_bad_${k.id}_break_leaks`, `${k.pre}\nfn c(n: u64) -> bool { n > 100 }\nfn main() { loop { v := mk(); if c(1000) { break; } _ := eat(v); } }`, { expect: 'refused', reason: badReason });
      add(T, `mu_bad_${k.id}_panic_path`, `${k.pre}\nfn c(n: u64) -> bool { n > 100 }\nfn main() { v := mk(); assert(c(1000), "x"); println(f"{eat(v)}"); }`, { expect: 'refused', reason: badReason });
      // Three P0 soundness bugs: must-use value silently vanishes through spawn!
      add(T, `mu_bad_${k.id}_task_spawn_leaks`, `${k.pre}\nfn main() { r := task_scope(|s| -> u64 { v := mk(); h := s.spawn([move v] || 1u64); h.join() }); println(f"{r}"); }`, { expect: 'refused', reason: `P0 soundness: ${k.id} moved into task_scope.spawn must not silently vanish`, diagMatch: k.diag });
      add(T, `mu_bad_${k.id}_thread_spawn_leaks`, `use thread;\n${k.pre}\nfn main() { v := mk(); cfg := thread::Config { .. }; h := thread::spawn(cfg, [move v] |_c: &thread::Ctx| -> u64 { 1u64 }).expect("sp"); r := h.join(); println(f"{r}"); }`, { expect: 'refused', diagMatch: k.diag, reason: `P0 soundness: ${k.id} moved into thread::spawn must not silently vanish` });
      add(T, `mu_bad_${k.id}_pool_spawn_leaks`, `use pool;\n${k.pre}\nfn main() { v := mk(); h := pool::spawn([move v] || 1u64); println(f"{h.join()}"); }`, { expect: 'refused', reason: `P0 soundness: ${k.id} moved into pool::spawn must not silently vanish`, diagMatch: k.diag });
    }

    // FnOnce partial-consume & one-branch-only leak inside task_scope.spawn
    add(T, 'mu_bad_linear_spawn_fnonce_partial', `$linear struct L { id: u64 }
fn mk() -> L { L { id: 7 } }
fn eat(l: L) -> u64 { { id } := l; id }
fn main() { r := task_scope(|s| -> u64 { a := mk(); b := mk(); h := s.spawn([move a, move b] || eat(a)); h.join() }); println(f"{r}"); }`, { expect: 'refused', diagMatch: 'E6202', reason: 'FnOnce spawn body consuming only one of two linear captures must fail E6202' });
    add(T, 'mu_bad_linear_spawn_fnonce_one_branch', `$linear struct L { id: u64 }
fn mk() -> L { L { id: 7 } }
fn eat(l: L) -> u64 { { id } := l; id }
fn c(n: u64) -> bool { n > 100 }
fn main() { r := task_scope(|s| -> u64 { a := mk(); h := s.spawn([move a] || -> u64 { if c(1) { return eat(a); } 0 }); h.join() }); println(f"{r}"); }`, { expect: 'refused', diagMatch: 'E6202', reason: 'FnOnce spawn body consuming linear capture on only one branch must fail E6202' });
    add(T, 'mu_bad_result_spawn_fnonce_partial', `$derive(Error) struct Bad {}
fn mk() -> Bad!u64 { 7 }
fn eat(r: Bad!u64) -> u64 { r ?? 0 }
fn main() { r := task_scope(|s| -> u64 { a := mk(); b := mk(); h := s.spawn([move a, move b] || eat(a)); h.join() }); println(f"{r}"); }`, { expect: 'refused', diagMatch: 'E6200', reason: 'FnOnce spawn body handling only one of two Result captures must fail E6200' });
    add(T, 'mu_ok_linear_spawn_fnonce_both', `$linear struct L { id: u64 }
fn mk() -> L { L { id: 7 } }
fn eat(l: L) -> u64 { { id } := l; id }
fn main() { r := task_scope(|s| -> u64 { a := mk(); b := mk(); h := s.spawn([move a, move b] || eat(a) + eat(b)); h.join() }); println(f"{r}"); }`, { expect: 'ok', stdout: '14' });

    // Data-loss bug: failed reads must report fs::Error, never empty 0-byte success!
    add(T, 'fs_read_dir_returns_err', `use fs;
fn main() {
    match fs::read("/tmp") {
        _: []u8 => println("BUG_EMPTY"),
        _: fs::Error => println("err"),
    }
}`, { expect: 'ok', stdout: 'err' });
    add(T, 'fs_read_proc_mem_returns_err', `use fs;
fn main() {
    match fs::read("/proc/self/mem") {
        _: []u8 => println("BUG_EMPTY"),
        _: fs::Error => println("err"),
    }
}`, { expect: 'ok', stdout: 'err' });
    add(T, 'fs_file_read_dir_returns_err', `use fs;
fn main() {
    mut f := fs::open("/tmp").expect("open");
    match f.read(16) {
        _: []u8 => println("BUG_EMPTY"),
        _: fs::Error => println("err"),
    }
    f.close().ignore();
}`, { expect: 'ok', stdout: 'err' });
    add(T, 'fs_file_read_all_dir_returns_err', `use fs;
fn main() {
    mut f := fs::open("/tmp").expect("open");
    match f.read_all() {
        _: []u8 => println("BUG_EMPTY"),
        _: fs::Error => println("err"),
    }
    f.close().ignore();
}`, { expect: 'ok', stdout: 'err' });
    add(T, 'fs_file_write_ro_returns_ebadf', `use fs;
use io;
fn main() {
    mut f := fs::open("/dev/null").expect("open");
    match f.write("hi") {
        e: fs::Error => {
            match e.kind {
                Other(c) => { assert(c == 9); println("ebadf"); },
                _ => println("BUG_WRONG_KIND"),
            }
        },
        _ => println("BUG_OK"),
    }
    f.close().ignore();
}`, { expect: 'ok', stdout: 'ebadf' });
    add(T, 'fs_read_dir_in_task_clears_after_eof', `use fs;
use host;
fn main() {
    task_scope(|s| {
        h := s.spawn(|| {
            match fs::read("/tmp") {
                _: []u8 => { assert(false); },
                _: fs::Error => {},
            }
            mut z := fs::open("/dev/null").expect("open");
            b := z.read(8).expect("eof");
            assert(b.len() == 0);
            assert(host::io_error() == 0);
            z.close().ignore();
            1
        });
        assert(h.join() == 1);
    });
    println("ok");
}`, { expect: 'ok', stdout: 'ok' });
    add(T, 'authority_read_dir_returns_err', `use authority;
fn main(root: authority::Root) {
    d := root.open_read("/tmp").expect("open_read");
    match d.read_file(".") {
        _: []u8 => { assert(false); },
        _: authority::Error => {},
    }
    mut rf := d.open_file(".").expect("open_file");
    match rf.read(16) {
        _: []u8 => { assert(false); },
        _: authority::Error => {},
    }
    rf.close().ignore();
    root.stdout().writeln("err").expect("stdout");
}`, { expect: 'ok', stdout: 'err' });
  }

  // -------------------------------------------------------------------------
  // E. t11_literals_defaults_x_contexts: 10 literal kinds x 15 contexts (144 cells)
  // -------------------------------------------------------------------------
  {
    const T = 't11_literals_defaults_x_contexts';
    const lits = [
      { id: 'small_int', ty: 'u8', lit: '200', out: '200', ok: true, arith: true, matchOk: true },
      { id: 'neg_i32', ty: 'i32', lit: '-5', out: '-5', ok: true, arith: true, matchOk: true },
      { id: 'hex_u16', ty: 'u16', lit: '0xff', out: '255', ok: true, arith: true, matchOk: true },
      { id: 'float_f32', ty: 'f32', lit: '1.5', out: '1.5', ok: true, arith: true, matchOk: false },
      { id: 'char_ascii', ty: 'char', lit: "'a'", out: 'a', ok: true, arith: false, matchOk: true },
      { id: 'byte_u8', ty: 'u8', lit: "b'a'", out: '97', ok: true, arith: true, matchOk: true },
      { id: 'wide_char', ty: 'char', lit: "'\\u{e9}'", out: '\u00e9', ok: true, arith: false, matchOk: true },
      { id: 'text_str', ty: '&str', lit: '"hi"', out: 'hi', ok: true, arith: false, matchOk: true },
      { id: 'too_big_u8', ty: 'u8', lit: '300', out: '', ok: false, arith: true, matchOk: true },
      { id: 'neg_u32', ty: 'u32', lit: '-1', out: '', ok: false, arith: true, matchOk: true },
    ];
    for (const l of lits) {
      const spec = (out = l.out) => l.ok
        ? { expect: 'ok', stdout: out }
        : { expect: 'refused', reason: `out-of-range literal ${l.lit} for ${l.ty} must be refused` };
      add(T, `lit_${l.id}_local`, `fn main() { x: ${l.ty} = ${l.lit}; println(f"{x}"); }`, spec());
      add(T, `lit_${l.id}_arg`, `fn f(x: ${l.ty}) { println(f"{x}"); }\nfn main() { f(${l.lit}); }`, spec());
      if (l.id !== 'text_str') {
        add(T, `lit_${l.id}_ret`, `fn f() -> ${l.ty} { ${l.lit} }\nfn main() { println(f"{f()}"); }`, spec());
        add(T, `lit_${l.id}_field`, `struct S { x: ${l.ty} }\nfn main() { s := S { x: ${l.lit} }; println(f"{s.x}"); }`, spec());
        add(T, `lit_${l.id}_field_def`, `struct S { x: ${l.ty} = ${l.lit} }\nfn main() { s := S { .. }; println(f"{s.x}"); }`, spec());
      }
      add(T, `lit_${l.id}_vec`, `fn main() { v: []${l.ty} = [${l.lit}]; println(f"{v[0]}"); }`, spec());
      add(T, `lit_${l.id}_arr_rep`, `fn main() { v: [3]${l.ty} = [${l.lit}; 3]; println(f"{v[2]}"); }`, spec());
      add(T, `lit_${l.id}_cmp`, `fn f(x: ${l.ty}) -> bool { x == ${l.lit} }\nfn main() { y: ${l.ty} = ${l.lit}; println(f"{f(y)}"); }`, spec('true'));
      if (l.matchOk) {
        add(T, `lit_${l.id}_match`, `fn f(x: ${l.ty}) -> u64 { match x { ${l.lit} => 1, _ => 0 } }\nfn main() { y: ${l.ty} = ${l.lit}; println(f"{f(y)}"); }`, spec('1'));
      }
      add(T, `lit_${l.id}_const`, `const K: ${l.ty} = ${l.lit};\nfn main() { println(f"{K}"); }`, spec());
      add(T, `lit_${l.id}_gen_arg`, `fn id<T>(x: T) -> T { x }\nfn main() { y: ${l.ty} = id(${l.lit}); println(f"{y}"); }`, spec());
      add(T, `lit_${l.id}_gen_closure`, `fn ap<T>(x: T, f: Fn(T) -> T) -> T { f(x) }\nfn main() { y: ${l.ty} = ap(${l.lit}, |q| q); println(f"{y}"); }`, spec());
      if (l.arith) {
        add(T, `lit_${l.id}_arith`, `fn main() { a: ${l.ty} = ${l.lit}; b := a - ${l.lit}; println(f"{b == a - a}"); }`, spec('true'));
      }
      add(T, `lit_${l.id}_some`, `fn main() { o: (${l.ty})? = Some(${l.lit}); if Some(x) := o { println(f"{x}"); } }`, spec());
      add(T, `lit_${l.id}_if_val`, `fn main() { x: ${l.ty} = if true { ${l.lit} } else { ${l.lit} }; println(f"{x}"); }`, spec());
    }
  }

  // -------------------------------------------------------------------------
  // F. Table 12: t12_const_generics_x_unification (23 cells)
  //    Every type comparison & unification site for const-generic size params!
  // -------------------------------------------------------------------------
  {
    const T = 't12_const_generics_x_unification';
    const vPre = 'struct V<@N: u64> { d: [N]u64 }';
    const ePre = 'enum E<@N: u64> { A([N]u64), B }';
    const r = 'const-generic size parameter mismatch (V<2> vs V<9>) must be refused for memory safety';

    add(T, 'cg_binding_mismatch_refused', `${vPre}\nfn main() { a := V<2> { d: [1, 2] }; x: V<9> = a; println(f"{x.d[8]}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_binding_match_ok', `${vPre}\nfn main() { a := V<2> { d: [1, 2] }; x: V<2> = a; println(f"{x.d[1]}"); }`, { expect: 'ok', stdout: '2' });
    add(T, 'cg_arg_ref_mismatch_refused', `${vPre}\nfn get(v: &V<9>) -> u64 { v.d[8] }\nfn main() { a := V<2> { d: [1, 2] }; println(f"{get(&a)}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_arg_mut_mismatch_refused', `${vPre}\nfn set(v: &mut V<9>) { v.d[8] = 77; }\nfn main() { mut a := V<2> { d: [1, 2] }; set(&mut a); println(f"{a.d[0]}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_arg_val_mismatch_refused', `${vPre}\nfn take(v: V<9>) -> u64 { v.d[8] }\nfn main() { a := V<2> { d: [1, 2] }; println(f"{take(a)}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_return_mismatch_refused', `${vPre}\nfn mk() -> V<9> { V<2> { d: [1, 2] } }\nfn main() { x := mk(); println(f"{x.d[8]}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_struct_field_mismatch_refused', `${vPre}\nstruct W { v: V<9> }\nfn main() { w := W { v: V<2> { d: [1, 2] } }; println(f"{w.v.d[8]}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_enum_payload_mismatch_refused', `${ePre}\nfn main() { e: E<9> = E<2>::A([1, 2]); match e { .A(v) => println(f"{v[8]}"), .B => println("0") } }`, { expect: 'refused', reason: r });
    add(T, 'cg_enum_payload_match_ok', `${ePre}\nfn main() { e: E<2> = E<2>::A([1, 2]); match e { .A(v) => println(f"{v[1]}"), .B => println("0") } }`, { expect: 'ok', stdout: '2' });
    add(T, 'cg_generic_unify_mismatch_refused', `${vPre}\nfn sum<@N: u64>(a: &V<N>, b: &V<N>) -> u64 { a.d[N - 1] + b.d[N - 1] }\nfn main() { a := V<9> { d: [1; 9] }; b := V<2> { d: [2; 2] }; println(f"{sum(&a, &b)}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_generic_matrix_oob_refused', `struct M<@R: u64, @C: u64> { r: [R][C]i64 }\nfn last<@R: u64, @K: u64, @C: u64>(a: &M<R, K>, b: &M<K, C>) -> i64 { mut t: i64 = 0; for k in K { t = b.r[k][0]; } t }\nfn main() { a := M<2, 3> { r: [[1, 2, 3], [4, 5, 6]] }; println(f"{last(&a, &a)}"); }`, { expect: 'refused', reason: 'const-generic unification must refuse M<2,3> where M<3,C> is required' });
    add(T, 'cg_generic_unify_match_ok', `${vPre}\nfn sum<@N: u64>(a: &V<N>, b: &V<N>) -> u64 { a.d[N - 1] + b.d[N - 1] }\nfn main() { a := V<2> { d: [1, 3] }; b := V<2> { d: [2, 4] }; println(f"{sum(&a, &b)}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'cg_impl_selection_mismatch_refused', `${vPre}\nimpl V<3> { fn tag(&self) -> u64 { 3 } }\nfn main() { a := V<2> { d: [1, 2] }; println(f"{a.tag()}"); }`, { expect: 'refused', reason: 'impl V<3> must not apply to V<2>' });
    add(T, 'cg_impl_selection_match_ok', `${vPre}\nimpl V<2> { fn tag(&self) -> u64 { 2 } }\nfn main() { a := V<2> { d: [1, 2] }; println(f"{a.tag()}"); }`, { expect: 'ok', stdout: '2' });
    add(T, 'cg_interface_obj_mismatch_refused', `${vPre}\ninterface Take { fn take(&self, v: &V<9>) -> u64; }\nstruct Taker {}\nimpl Take for Taker { fn take(&self, v: &V<9>) -> u64 { v.d[8] } }\nfn run(t: &dyn Take, v: &V<2>) -> u64 { t.take(v) }\nfn main() { a := V<2> { d: [1, 2] }; tk := Taker {}; println(f"{run(&tk, &a)}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_closure_arg_mismatch_refused', `${vPre}\nfn main() { f: Fn(&V<9>) -> u64 = |v| v.d[8]; a := V<2> { d: [1, 2] }; println(f"{f(&a)}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_closure_ret_mismatch_refused', `${vPre}\nfn main() { f: Fn() -> V<9> = || V<2> { d: [1, 2] }; x := f(); println(f"{x.d[8]}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_result_ok_mismatch_refused', `${vPre}\n$derive(Error) struct Err {}\nfn mk() -> Err!V<9> { V<2> { d: [1, 2] } }\nfn main() { x := mk().expect("e"); println(f"{x.d[8]}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_option_some_mismatch_refused', `${vPre}\nfn main() { o: V<9>? = Some(V<2> { d: [1, 2] }); if Some(x) := o { println(f"{x.d[8]}"); } }`, { expect: 'refused', reason: r });
    add(T, 'cg_vec_push_mismatch_refused', `${vPre}\nfn main() { mut xs: []V<9> = []; xs.push(V<2> { d: [1, 2] }); println(f"{xs[0].d[8]}"); }`, { expect: 'refused', reason: r });
    add(T, 'cg_cross_module_iface_mismatch_refused', `use cgmod;\nfn main() { a := cgmod::V<2> { d: [1, 2] }; println(f"{cgmod::take(&a)}"); }`, {
      expect: 'refused',
      reason: 'cross-module .iface signature must reject V<2> where V<9> is expected',
      extraFiles: { 'cgmod.grl': 'module cgmod;\npub struct V<@N: u64> { pub d: [N]u64 }\npub fn take(v: &V<9>) -> u64 { v.d[8] }\n' },
    });
    add(T, 'cg_matrix_mul_ops_impl_ok', `use ops;
$copy struct M<@R: u64, @C: u64> { x: [R]i64 }
impl<@R: u64, @K: u64, @C: u64> ops::Mul<M<K, C>> for M<R, K> {
    type Output = M<R, C>;
    fn mul(self, _o: M<K, C>) -> M<R, C> { M<R, C> { x: self.x } }
}
fn main() {
    a := M<2, 3> { x: [1, 2] };
    b := M<3, 2> { x: [1, 2, 3] };
    r := a * b;
    println(f"{r.x[1]}");
}`, { expect: 'ok', stdout: '2' });
    add(T, 'cg_matrix_mul_ops_mismatch_refused', `use ops;
$copy struct M<@R: u64, @C: u64> { x: [R]i64 }
impl<@R: u64, @K: u64, @C: u64> ops::Mul<M<K, C>> for M<R, K> {
    type Output = M<R, C>;
    fn mul(self, _o: M<K, C>) -> M<R, C> { M<R, C> { x: self.x } }
}
fn main() {
    a := M<2, 3> { x: [1, 2] };
    r := a * a;
    println(f"{r.x[0]}");
}`, { expect: 'refused', reason: 'M<2, 3> * M<2, 3> must be refused because inner dimensions 3 != 2' });
  }
  // -------------------------------------------------------------------------
  // F2. All 57 size-attacks.json programs folded into t12_const_generics_x_unification
  // -------------------------------------------------------------------------
  {
    const T = 't12_const_generics_x_unification';
    const sa = JSON.parse(readFileSync(join(root, 'tests/design-completion/size-attacks.json'), 'utf8'));
    let idx = 0;
    for (const [label, val] of Object.entries(sa)) {
      idx++;
      const wantRefuse = label.startsWith('refuse');
      const slug = `sa_${String(idx).padStart(2, '0')}_${label.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
      let source = '';
      let extraFiles = null;
      if (typeof val === 'string') {
        source = val;
      } else {
        source = val['main.grl'] ?? val.source ?? '';
        extraFiles = {};
        for (const [k, v] of Object.entries(val)) {
          if (k !== 'main.grl' && k.endsWith('.grl')) extraFiles[k] = v;
        }
        if (Object.keys(extraFiles).length === 0) extraFiles = null;
      }
      add(T, slug, source, wantRefuse
        ? { expect: 'refused', reason: `size-attacks.json (${label}): mismatched const-generic size must be refused`, extraFiles }
        : { expect: 'ok', run: false, extraFiles });
    }
  }

  // -------------------------------------------------------------------------
  // G. Table 13: t13_type_diff_x_meeting_sites
  //    Type difference (name, type_param, size, bool_param, ref_kind, str_vs_bytes,
  //    optional, error_set, effect, region) x where types meet (binding, arg, return,
  //    field, payload, fn_ptr, closure_param, closure_ret, named_fn_as_closure,
  //    iface_impl_sig, assoc_type, generic_unify, cross_module_iface).
  // -------------------------------------------------------------------------
  {
    const T = 't13_type_diff_x_meeting_sites';
    // Value-carrying type differences (all non-region, non-effect first)
    const diffs = [
      {
        id: 'name',
        decl: 'pub struct A { pub n: u64 }\npub struct B { pub n: u64 }',
        want: 'A',
        have: 'B',
        mkHave: 'B { n: 1 }',
        mkWant: 'A { n: 1 }',
        useVal: '_x',
      },
      {
        id: 'type_param',
        decl: 'pub struct Box1<T> { pub v: T }',
        want: 'Box1<u64>',
        have: 'Box1<i64>',
        mkHave: 'Box1<i64> { v: 1 }',
        mkWant: 'Box1<u64> { v: 1 }',
        useVal: '_x',
      },
      {
        id: 'size_param',
        decl: 'pub struct V<@N: u64> { pub d: [N]u64 }',
        want: 'V<9>',
        have: 'V<2>',
        mkHave: 'V<2> { d: [1, 2] }',
        mkWant: 'V<9> { d: [1; 9] }',
        useVal: '_x',
      },
      {
        id: 'bool_param',
        decl: 'pub struct Flag<@B: bool> { pub n: u64 }',
        want: 'Flag<true>',
        have: 'Flag<false>',
        mkHave: 'Flag<false> { n: 1 }',
        mkWant: 'Flag<true> { n: 1 }',
        useVal: '_x',
      },
      {
        id: 'optional',
        decl: '',
        want: 'u64',
        have: 'u64?',
        mkHave: 'Some(1u64)',
        mkWant: '1u64',
        useVal: '_x',
      },
      {
        id: 'optional_inner',
        decl: '',
        want: 'u64?',
        have: 'bool?',
        mkHave: 'Some(true)',
        mkWant: 'Some(1u64)',
        useVal: '_x',
      },
      {
        id: 'error_set',
        decl: '$derive(Error) pub struct E1 {}\n$derive(Error) pub struct E2 {}',
        want: 'E1!u64',
        have: 'E2!u64',
        mkHave: 'mk_e2()',
        mkWant: 'mk_e1()',
        extraHelper: 'fn mk_e1() -> E1!u64 { 1 }\nfn mk_e2() -> E2!u64 { 1 }',
        useVal: '_x.ignore()',
      },
      {
        id: 'effect',
        decl: '',
        want: 'Box<Fn<Owned, no_alloc>() -> u64>',
        have: 'Box<Fn<Owned>() -> u64>',
        mkHave: 'mk_alloc_cl()',
        mkWant: 'mk_pure_cl()',
        extraHelper: 'fn mk_alloc_cl() -> Box<Fn<Owned>() -> u64> { || { mut v: []u64 = []; v.push(1); v.len() } }\nfn mk_pure_cl() -> Box<Fn<Owned, no_alloc>() -> u64> { || 1 }',
        useVal: '_x()',
      },
    ];
    for (const d of diffs) {
      const pre = [d.decl, d.extraHelper ?? ''].filter(Boolean).join('\n');
      const reason = `type mismatch (${d.id}: ${d.have} vs ${d.want}) must be refused`;
      const isErr = d.id === 'error_set';
      const discard = isErr ? 'x.ignore();' : '_ := x;';
      const bodyUse = isErr ? '_x.ignore(); 1' : '1';
      add(T, `td_${d.id}_binding`, `${pre}\nfn main() { x: ${d.want} = ${d.mkHave}; ${discard} }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_arg`, `${pre}\nfn take(_x: ${d.want}) -> u64 { ${bodyUse} }\nfn main() { _ := take(${d.mkHave}); }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_return`, `${pre}\nfn mk() -> ${d.want} { ${d.mkHave} }\nfn main() { x := mk(); ${discard} }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_field`, `${pre}\nstruct H { v: ${d.want} }\nfn main() { h := H { v: ${d.mkHave} }; ${isErr ? 'h.v.ignore();' : '_ := h;'} }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_payload`, `${pre}\nenum U { A(${d.want}), B }\nfn main() { u := U::A(${d.mkHave}); ${isErr ? 'match u { .A(x) => { x.ignore(); }, .B => {} }' : '_ := u;'} }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_fn_ptr`, `${pre}\nfn g(_x: ${d.have}) -> u64 { ${bodyUse} }\nfn main() { f: fn(${d.want}) -> u64 = g; _ := f(${d.mkWant}); }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_closure_param`, `${pre}\nfn use_f(f: Fn(${d.want}) -> u64) -> u64 { f(${d.mkWant}) }\nfn main() { _ := use_f(|_x: ${d.have}| -> u64 { ${bodyUse} }); }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_closure_ret`, `${pre}\nfn use_f(f: Fn() -> ${d.want}) { x := f(); ${discard} }\nfn main() { use_f(|| ${d.mkHave}); }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_named_fn_closure`, `${pre}\nfn g(_x: ${d.have}) -> u64 { ${bodyUse} }\nfn use_f(f: Fn(${d.want}) -> u64) -> u64 { f(${d.mkWant}) }\nfn main() { _ := use_f(g); }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_iface_impl_sig`, `${pre}\ninterface I { fn go(&self, _x: ${d.want}) -> u64; }\nstruct S {}\nimpl I for S { fn go(&self, _x: ${d.have}) -> u64 { ${bodyUse} } }\nfn main() { _ := S {}; }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_assoc_type`, `${pre}\ninterface I { type Out; fn mk(&self) -> Self::Out; }\nstruct S {}\nimpl I for S { type Out = ${d.want}; fn mk(&self) -> ${d.have} { ${d.mkHave} } }\nfn main() { _ := S {}; }`, { expect: 'refused', reason });
      add(T, `td_${d.id}_generic_unify`, `${pre}\nfn same<T>(_a: T, _b: T) -> u64 { 1 }\nfn main() { _ := same(${d.mkWant}, ${d.mkHave}); }`, { expect: 'refused', reason });
      if (d.decl) {
        const qWant = d.want.replace(/\b(A|B|Box1|V|Flag|E1|E2)\b/g, 'tdmod::$1');
        const qHave = d.have.replace(/\b(A|B|Box1|V|Flag|E1|E2)\b/g, 'tdmod::$1');
        const qMkHave = d.mkHave.replace(/\b(A|B|Box1|V|Flag|E1|E2)\b/g, 'tdmod::$1');
        const modSrc = `module tdmod;\n${d.decl}\n${d.extraHelper ? d.extraHelper.replace(/^fn /gm, 'pub fn ') : ''}\npub fn take(_x: ${d.want}) -> u64 { ${bodyUse} }\n`;
        const callExpr = d.id === 'error_set' ? 'tdmod::mk_e2()' : qMkHave;
        add(T, `td_${d.id}_cross_mod_iface`, `use tdmod;\nfn main() { _ := tdmod::take(${callExpr}); }`, {
          expect: 'refused',
          reason: `cross-module .iface mismatch (${d.id}: ${qHave} vs ${qWant}) must be refused`,
          extraFiles: { 'tdmod.grl': modSrc },
        });
      }
    }

    // Reference-kind differences (&u64 vs &mut u64) and view-kind differences (&[u8] vs &str) across meeting sites
    const refDiffs = [
      { id: 'ref_mut_vs_shared', want: '&mut u64', have: '&u64', setup: 'n: u64 = 1;', mkHave: '&n', mkWantSetup: 'mut m: u64 = 1;', mkWant: '&mut m' },
      { id: 'bytes_vs_str', want: '&str', have: '&[u8]', setup: 'b := []u8[65];', mkHave: '&b[..]', mkWantSetup: '', mkWant: '"a"' },
    ];
    for (const rd of refDiffs) {
      const reason = `reference/view kind mismatch (${rd.id}: ${rd.have} vs ${rd.want}) must be refused`;
      add(T, `td_${rd.id}_binding`, `fn main() { ${rd.setup} x: ${rd.want} = ${rd.mkHave}; _ := x; }`, { expect: 'refused', reason });
      add(T, `td_${rd.id}_arg`, `fn take(_x: ${rd.want}) -> u64 { 1 }\nfn main() { ${rd.setup} _ := take(${rd.mkHave}); }`, { expect: 'refused', reason });
      add(T, `td_${rd.id}_fn_ptr`, `fn g(_x: ${rd.have}) -> u64 { 1 }\nfn main() { ${rd.mkWantSetup} f: fn(${rd.want}) -> u64 = g; _ := f(${rd.mkWant}); }`, { expect: 'refused', reason });
      add(T, `td_${rd.id}_closure_param`, `fn use_f(f: Fn(${rd.want}) -> u64) -> u64 { ${rd.mkWantSetup} f(${rd.mkWant}) }\nfn main() { _ := use_f(|_x: ${rd.have}| -> u64 { 1 }); }`, { expect: 'refused', reason });
      add(T, `td_${rd.id}_named_fn_closure`, `fn g(_x: ${rd.have}) -> u64 { 1 }\nfn use_f(f: Fn(${rd.want}) -> u64) -> u64 { ${rd.mkWantSetup} f(${rd.mkWant}) }\nfn main() { _ := use_f(g); }`, { expect: 'refused', reason });
      add(T, `td_${rd.id}_iface_impl_sig`, `interface I { fn go(&self, _x: ${rd.want}) -> u64; }\nstruct S {}\nimpl I for S { fn go(&self, _x: ${rd.have}) -> u64 { 1 } }\nfn main() { _ := S {}; }`, { expect: 'refused', reason });
    }

    // Region / lifetime mismatch across callable meeting sites (a vs b swapped!)
    const regReason = 'region/lifetime mismatch (returning &b where &a is contracted) must be refused';
    add(T, 'td_region_fn_ptr', `fn pick_b<a, b>(_x: &a u64, y: &b u64) -> &b u64 { y }\nfn main() { f: fn<a, b>(&a u64, &b u64) -> &a u64 = pick_b; x: u64 = 1; y: u64 = 2; _ := f(&x, &y); }`, { expect: 'refused', reason: regReason });
    add(T, 'td_region_closure_param', `fn use_f(f: Fn<a, b>(&a u64, &b u64) -> &a u64) -> u64 { x: u64 = 1; y: u64 = 2; f(&x, &y).* }\nfn main() { _ := use_f(|_x: &a u64, y: &b u64| -> &b u64 { y }); }`, { expect: 'refused', reason: regReason });
    add(T, 'td_region_iface_impl_sig', `interface Pick { fn pick<a, b>(&self, x: &a u64, y: &b u64) -> &a u64; }\nstruct S {}\nimpl Pick for S { fn pick<a, b>(&self, _x: &a u64, y: &b u64) -> &b u64 { y } }\nfn main() { _ := S {}; }`, { expect: 'refused', reason: regReason });
    add(T, 'td_region_return_swap', `fn pick<a, b>(_x: &a u64, y: &b u64) -> &a u64 { y }\nfn main() { x: u64 = 1; y: u64 = 2; _ := pick(&x, &y); }`, { expect: 'refused', reason: regReason });

    // Opaque C handle mismatch across meeting sites
    const hPre = 'extern "C" struct HandleA;\nextern "C" struct HandleB;\nextern "C" fn mk_a() -> HandleA;\nextern "C" fn take_b(b: HandleB);';
    add(T, 'td_handle_arg', `${hPre}\nfn main() { unsafe { a := mk_a(); take_b(a); } }`, { expect: 'refused', reason: 'distinct opaque C handles must not mix in calls' });
    add(T, 'td_handle_fn_ptr', `${hPre}\nfn g(_a: HandleA) -> u64 { 1 }\nfn main() { f: fn(HandleB) -> u64 = g; _ := f; }`, { expect: 'refused', reason: 'distinct opaque C handles must not mix in fn pointers' });
    add(T, 'td_handle_iface_impl_sig', `${hPre}\ninterface I { fn go(&self, _x: HandleB) -> u64; }\nstruct S {}\nimpl I for S { fn go(&self, _x: HandleA) -> u64 { 1 } }\nfn main() { _ := S {}; }`, { expect: 'refused', reason: 'distinct opaque C handles must not mix in impl signatures' });

    // Float width (f32 vs f64) & raw ptr (*u64 vs *mut u64) in fn pointers / impl signatures
    add(T, 'td_float_fn_ptr', `fn g(_x: f32) -> u64 { 1 }\nfn main() { f: fn(f64) -> u64 = g; _ := f(1.0); }`, { expect: 'refused', reason: 'f32 vs f64 must not mix in fn pointers' });
    add(T, 'td_float_iface_impl_sig', `interface I { fn go(&self, _x: f64) -> u64; }\nstruct S {}\nimpl I for S { fn go(&self, _x: f32) -> u64 { 1 } }\nfn main() { _ := S {}; }`, { expect: 'refused', reason: 'f32 vs f64 must not mix in impl signatures' });
    add(T, 'td_raw_ptr_fn_ptr', `fn g(_x: *u64) -> u64 { 1 }\nfn main() { f: fn(*mut u64) -> u64 = g; _ := f; }`, { expect: 'refused', reason: '*u64 vs *mut u64 must not mix in fn pointers' });
    add(T, 'td_raw_ptr_pointee_fn_ptr', `fn g(_x: *u64) -> u64 { 1 }\nfn main() { f: fn(*i64) -> u64 = g; _ := f; }`, { expect: 'refused', reason: '*u64 vs *i64 must not mix in fn pointers' });
  }

  // -------------------------------------------------------------------------
  // H. t14_nested_wrappers: 7 value kinds x 11 nested wrapper shapes (77 cells
  //    from nested-wrappers.json) + 6 nested positive cases + 6 safety/syntax
  //    refusal cases = 89 cells.
  // -------------------------------------------------------------------------
  {
    const T = 't14_nested_wrappers';
    const nwPath = join(root, 'tests/design-completion/nested-wrappers.json');
    const nw = JSON.parse(readFileSync(nwPath, 'utf8'));
    const normVecCols = new Set(['vector in E!(T?)', 'vector in !(T?)', 'vector in T??']);
    let nwIdx = 0;
    for (const [k, entry] of Object.entries(nw)) {
      nwIdx += 1;
      let src = entry.source;
      if (normVecCols.has(k)) {
        src = src.replaceAll('[]u8?', '([]u8)?');
      }
      const slug = k.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      const id = `nw_${String(nwIdx).padStart(2, '0')}_${slug}`;
      add(T, id, src, { expect: 'ok', stdout: '7' });
    }

    // Extra nested expected-type positive cases
    add(T, 'nw_extra_none_in_res_opt', `$derive(Error) struct Bad { n: u64 = 0 }
fn mk() -> Bad!(u8?) { None }
fn main() { if mk().expect("e").is_none() { println("ok"); } }`, { expect: 'ok', stdout: 'ok' });
    add(T, 'nw_extra_ok_in_opt_res', `$derive(Error) struct Bad { n: u64 = 0 }
fn mk() -> (Bad!u8)? { Ok(7) }
fn main() { if Some(r) := mk() { println(f"{r.expect(\"e\").u64()}"); } }`, { expect: 'ok', stdout: '7' });
    add(T, 'nw_extra_same_err_nested_res', `$derive(Error) struct Bad { n: u64 = 0 }
fn mk() -> Bad!(Bad!u8) { Ok(Ok(7)) }
fn main() { println(f"{mk().expect(\"e1\").expect(\"e2\").u64()}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'nw_extra_inner_err_nested_res', `$derive(Error) struct Bad { n: u64 = 0 }
$derive(Error) struct Bad2 { m: u64 = 0 }
fn mk() -> Bad!(Bad2!u8) { Ok(Err(Bad2 { m: 9 })) }
fn main() {
    match mk().expect("e1") {
        e: Bad2 => { println(f"{e.m}"); },
        _: u8 => { assert(false); },
    }
}`, { expect: 'ok', stdout: '9' });
    add(T, 'nw_extra_dot_variant_in_res_opt', `$derive(Error) struct Bad { n: u64 = 0 }
enum Color { Red, Blue }
fn mk() -> Bad!(Color?) { Some(.Red) }
fn main() {
    if Some(c) := mk().expect("e") {
        match c { Red => { println("7"); }, Blue => { assert(false); } }
    }
}`, { expect: 'ok', stdout: '7' });
    add(T, 'nw_extra_generic_struct_in_res_opt', `$derive(Error) struct Bad { n: u64 = 0 }
struct Wrap<T> { x: T }
fn mk() -> Bad!(Wrap<u8>?) { Some(Wrap { x: 7 }) }
fn main() {
    if Some(w) := mk().expect("e") { println(f"{w.x.u64()}"); }
}`, { expect: 'ok', stdout: '7' });

    // Negative safety & syntax refusal cases (must be refused at compile time)
    add(T, 'nw_refuse_raw_opt_concrete_closure', `fn main() {
    f := Box::new(|| 7);
    raw_opt := Some(f);
    bad_opt: (Box<Fn<Owned>() -> u64>)? = raw_opt;
    if Some(g) := bad_opt { println(f"{g()}"); }
}`, { expect: 'refused', code: 'E0004', reason: 'concrete framed closure inside Option cannot unify with boxed ^Fn inside Option' });
    add(T, 'nw_refuse_raw_tuple_concrete_closure', `fn main() {
    k := 7;
    f := Box::new([copy k] || k);
    p := (f, 1);
    q: (Box<Fn<Owned>() -> u64>, u64) = p;
    (g, _) := q;
    println(f"{g()}");
}`, { expect: 'refused', code: 'E0004', reason: 'concrete framed closure inside tuple cannot unify with boxed ^Fn inside tuple' });
    add(T, 'nw_refuse_raw_vec_concrete_closure', `fn main() {
    f := Box::new(|| 7);
    v := [f];
    w: []Box<Fn<Owned>() -> u64> = v;
    println(f"{w[0]()}");
}`, { expect: 'refused', code: 'E0004', reason: 'concrete framed closure inside vector cannot unify with boxed ^Fn inside vector' });
    add(T, 'nw_refuse_unparen_abc_result', `struct A { n: u64 = 0 }
struct B { n: u64 = 0 }
fn mk() -> A!B!u64 { 7 }
fn main() {}`, { expect: 'refused', reason: 'unparenthesized A!B!C is non-associative' });
    add(T, 'nw_refuse_unparen_bangbang', `fn mk() -> !!u64 { 7 }
fn main() {}`, { expect: 'refused', reason: 'unparenthesized !!T is non-associative' });
    add(T, 'nw_refuse_unparen_vec_opt', `$derive(Error) struct Bad { n: u64 = 0 }
fn mk() -> Bad!([]u8?) { Some([1, 2]) }
fn main() {}`, { expect: 'refused', reason: 'optional vector must be parenthesized as ([]u8)?' });
  }

}
