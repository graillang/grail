#!/usr/bin/env bun
// Feature-composition matrix runner (docs/design/design-completion.md, Phase 0 & Gate 1).
// Generates one Grail program per cell across all composition tables, builds & runs
// each cell in parallel, and verifies every cell against its target 1.0 contract:
//   - expect: "ok"      -> must compile cleanly and exit 0 (matching `stdout` if given)
//   - expect: "refused" -> must fail to compile cleanly (no crash/ICE) for a written language reason
//
// A compiler crash, internal compiler error (`compiler/*.grl:` abort), signal/SIGSEGV,
// or wrong runtime result ALWAYS fails, regardless of whether the cell expected "refused".
//
// Usage:
//   bun tools/test-composition.mjs [--jobs N] [--table PREFIX] [--write-baseline PATH] [--strict]

import { createHash } from 'node:crypto';
import { checkHoles, output as holeOutput } from '../tests/mir/hole-sites.mjs';
import { checkFixed, checkLocals, traps as fixedTraps } from '../tests/mir/fixed-bounds.mjs';
import { checkDropOrder } from '../tests/mir/drop-order.mjs';
import { auditMainReborrows } from './audit-mir-reborrows.mjs';
import { checkMainLinear } from './audit-mir-linear.mjs';
import { checkMainTransfers } from './audit-mir-transfers.mjs';
import { checkMainOrigins } from './audit-mir-origins.mjs';
import { inventory as guardInventory } from './audit-mir-guards.mjs';
import { checkDivisors, divisorTraps } from '../tests/mir/divisor-guards.mjs';
import { checkConverted, checkSized, sizedTraps } from '../tests/mir/sized-guards.mjs';
import { checkEdges } from '../tests/mir/edge-guards.mjs';
import { checkLoopGuards, loopTraps } from '../tests/mir/loop-guards.mjs';
import { checkPrior, priorTraps } from '../tests/mir/prior-limit.mjs';
import { checkRanges } from '../tests/mir/range.mjs';
import { checkDecisions } from '../tests/mir/word-decisions.mjs';
import { checkShared } from '../tests/mir/shared-ledger.mjs';
import { checkLedger } from '../tests/mir/ledger.mjs';
import { checkShadow } from '../tests/mir/shadow.mjs';
import { checkSites } from '../tests/mir/check-sites.mjs';
import { kept } from './prover-diagnostics.mjs';
import { firstError, pairedCase, validBatch } from './fuzz-differential.mjs';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';
import { addExpandedCompositionCells } from './composition-tables-extra.mjs';

const args = process.argv.slice(2);
const opt = (flag, def = null) => {
  const i = args.indexOf(flag);
  return i === -1 ? def : args[i + 1];
};
const jobs = Number(opt('--jobs', '16'));
if (!Number.isSafeInteger(jobs) || jobs < 1) throw new Error('positive integer --jobs required');
const tableFilter = opt('--table', null);
const writeBaseline = opt('--write-baseline', null);
const strictMode = args.includes('--strict');

const refDir = join(root, 'tests/design-completion');
const loadJson = name => JSON.parse(readFileSync(join(refDir, name), 'utf8'));

function cell(table, name, source, spec) {
  return {
    id: `${table}::${name}`,
    table,
    name,
    source: spec.exactSource ? source : source.trimStart(),
    expect: spec.expect ?? 'ok',
    reason: spec.reason ?? '',
    stdout: spec.stdout ?? null,
    diagMatch: spec.diagMatch ?? null,
    diagLine: spec.diagLine ?? null,
    flags: spec.flags ?? [],
    warmDigest: spec.warmDigest ?? null,
    cShim: spec.cShim ?? null,
    indexCheck: spec.indexCheck ?? null,
    checkDropOrder: spec.checkDropOrder ?? false,
    checkReborrows: spec.checkReborrows ?? false,
    checkLinear: spec.checkLinear ?? false,
    checkTransfers: spec.checkTransfers ?? false,
    checkOrigins: spec.checkOrigins ?? false,
    checkEdges: spec.checkEdges ?? false,
    checkSelector: spec.checkSelector ?? false,
    checkSites: spec.checkSites ?? false,
    checkShadow: spec.checkShadow ?? false,
    checkLedger: spec.checkLedger ?? false,
    checkShared: spec.checkShared ?? false,
    checkDecisions: spec.checkDecisions ?? false,
    checkRanges: spec.checkRanges ?? false,
    checkPrior: spec.checkPrior ?? false,
    checkLoopGuards: spec.checkLoopGuards ?? false,
    checkSized: spec.checkSized ?? false,
    checkConverted: spec.checkConverted ?? false,
    checkDivisors: spec.checkDivisors ?? false,
    checkFixed: spec.checkFixed ?? false,
    checkLocals: spec.checkLocals ?? false,
    checkHoles: spec.checkHoles ?? false,
    checkChannel: spec.checkChannel ?? false,
    mirBodies: spec.mirBodies ?? null,
    runArgs: spec.runArgs ?? [],
    trapArgs: spec.trapArgs ?? [],
    run: spec.run ?? true,
    expectRunFail: spec.expectRunFail ?? false,
    extraFiles: spec.extraFiles ?? null,
  };
}

function buildTables() {
  const cells = [];
  const add = (...a) => cells.push(cell(...a));

  // -------------------------------------------------------------------------
  // Table 1: pattern forms x positions
  // -------------------------------------------------------------------------
  {
    const T = 't01_patterns_x_positions';
    const prelude = `
$copy enum Color { Red, Blue }
enum Msg { Empty, Num(u64), Text(string) }
struct Pair { a: u64, b: u64 }
`;
    const forms = [
      ['name', 'u64', 'Some(7u64)', 'x', 'x', '7'],
      ['wildcard', 'u64', 'Some(7u64)', '_', '1u64', '1'],
      ['literal', 'u64', 'Some(7u64)', '7', '1u64', '1'],
      ['range', 'u64', 'Some(7u64)', '5..=9', '1u64', '1'],
      ['text', 'string', 'Some("hi".to_string())', '"hi"', '1u64', '1'],
      ['tuple', '(u64, u64)', 'Some((3u64, 4u64))', '(a, b)', 'a + b', '7'],
      ['struct', 'Pair', 'Some(Pair { a: 3, b: 4 })', 'Pair { a, b }', 'a + b', '7'],
      ['struct_lit_field', 'Pair', 'Some(Pair { a: 3, b: 4 })', 'Pair { a: 3, b }', 'b', '4'],
      ['variant_unit', 'Color', 'Some(Color::Red)', '.Red', '1u64', '1'],
      ['variant_payload', 'Msg', 'Some(Msg::Num(7))', '.Num(n)', 'n', '7'],
      ['nested_owned', 'Msg', 'Some(Msg::Text("abc".to_string()))', '.Text(s)', 's.len()', '3'],
      ['or_pattern', 'u64', 'Some(7u64)', '6 | 7', '1u64', '1'],
    ];
    for (const [fname, ty, init, pat, body, out] of forms) {
      add(T, `match_some_${fname}`, `${prelude}
fn main() {
    o: (${ty})? = ${init};
    r := match o { Some(${pat}) => ${body}, _ => 0u64 };
    println(f"{r}");
}`, { expect: 'ok', stdout: out });
      add(T, `if_some_${fname}`, `${prelude}
fn main() {
    o: (${ty})? = ${init};
    mut r: u64 = 0;
    if Some(${pat}) := o { r = ${body}; }
    println(f"{r}");
}`, { expect: 'ok', stdout: out });
      add(T, `while_some_${fname}`, `${prelude}
fn main() {
    mut o: (${ty})? = ${init};
    mut r: u64 = 0;
    while Some(${pat}) := o { r = ${body}; o = None; break; }
    println(f"{r}");
}`, { expect: 'ok', stdout: out });
      add(T, `else_some_${fname}`, `${prelude}
fn run() -> u64 {
    o: (${ty})? = ${init};
    Some(${pat}) := o else { return 0; };
    ${body}
}
fn main() { println(f"{run()}"); }`, { expect: 'ok', stdout: out });
    }
    // Irrefutable positions: for header, local :=, fn param
    add(T, 'for_tuple_hdr', `
fn main() {
    xs := [](u64, u64)[(1, 2), (3, 4)];
    mut s: u64 = 0;
    for (a, b) in xs { s += a + b; }
    println(f"{s}");
}`, { expect: 'ok', stdout: '10' });
    add(T, 'for_struct_hdr', `
struct Pair { a: u64, b: u64 }
fn main() {
    xs := []Pair[Pair { a: 1, b: 2 }, Pair { a: 3, b: 4 }];
    mut s: u64 = 0;
    for Pair { a, b } in xs { s += a + b; }
    println(f"{s}");
}`, { expect: 'ok', stdout: '10' });
    add(T, 'local_tuple_bind', `
fn main() { (a, b) := (3u64, 4u64); println(f"{a + b}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'local_struct_bind_named', `
struct Pair { a: u64, b: u64 }
fn main() { Pair { a, b } := Pair { a: 3, b: 4 }; println(f"{a + b}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'local_struct_bind_anon', `
struct Pair { a: u64, b: u64 }
fn main() { { a, b } := Pair { a: 3, b: 4 }; println(f"{a + b}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'fn_param_tuple', `
fn sum_pair((a, b): (u64, u64)) -> u64 { a + b }
fn main() { println(f"{sum_pair((3, 4))}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'match_tuple_pair', `
$copy enum Side { L, R }
fn main() {
    r := match (Side::L, Side::R) {
        (.L, .L) => 1u64,
        (.L, .R) => 2u64,
        (.R, .L) => 3u64,
        (.R, .R) => 4u64,
    };
    println(f"{r}");
}`, { expect: 'ok', stdout: '2' });
    add(T, 'match_return_no_braces', `
fn f(x: u64?) -> u64 {
    match x { Some(v) => return v + 1, None => return 0 }
}
fn main() { println(f"{f(Some(6))}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'match_break_continue_no_braces', `
fn main() {
    mut s: u64 = 0;
    for i in 5u64 {
        match i {
            2 => continue,
            4 => break,
            x => { s += x; },
        }
    }
    println(f"{s}");
}`, { expect: 'ok', stdout: '4' });
    add(T, 'miss_preserves_owner', `
enum Wrap { A(string), B(u64) }
fn main() {
    w := Wrap::A("keep".to_string());
    if .B(n) := w { println(f"{n}"); return; }
    match w { .A(s) => println(f"{s}"), .B(_) => {} }
}`, { expect: 'ok', stdout: 'keep' });
    add(T, 'miss_preserves_owner_else', `
enum Wrap { A(string), B(u64) }
fn main() {
    w := Wrap::A("keep".to_string());
    if .B(n) := w { println(f"{n}"); } else { match w { .A(s) => println(f"{s}"), .B(_) => {} } }
}`, { expect: 'ok', stdout: 'keep' });
    // S16: slice patterns, open ranges, and `as` bindings
    add(T, 's16_slice_first_rest', `
fn head_sum(xs: &[u64]) -> u64 {
    match xs { [] => 0, [first, ..rest] => first + rest.len() }
}
fn main() { v := []u64[10, 20, 30]; println(f"{head_sum(&v)}"); }`, { expect: 'ok', stdout: '12' });
    add(T, 's16_slice_init_last', `
fn tail_sum(xs: &[u64]) -> u64 {
    match xs { [] => 0, [..init, last] => init.len() * 10 + last }
}
fn main() { v := []u64[1, 2, 7]; println(f"{tail_sum(&v)}"); }`, { expect: 'ok', stdout: '27' });
    add(T, 's16_slice_exact_empty_mid', `
fn describe(xs: &[u64]) -> u64 {
    match xs {
        [] => 0,
        [only] => only,
        [first, ..mid, last] => first + mid.len() * 10 + last,
    }
}
fn main() {
    a := []u64(); b := []u64[5]; c := []u64[1, 9, 9, 2];
    println(f"{describe(&a)}:{describe(&b)}:{describe(&c)}");
}`, { expect: 'ok', stdout: '0:5:23' });
    add(T, 's16_open_range_exhaustive', `
fn sign(x: i64) -> u64 {
    match x { ..0 => 1, 0 => 2, 1.. => 3 }
}
fn main() { println(f"{sign(-5)}{sign(0)}{sign(9)}"); }`, { expect: 'ok', stdout: '123' });
    add(T, 's16_as_binding_copy', `
fn main() {
    o: u64? = Some(7);
    r := match o { Some(n) as whole => n + (whole ?? 0), None => 0 };
    println(f"{r}");
}`, { expect: 'ok', stdout: '14' });
    add(T, 's16_as_binding_owned_refused', `
fn main() {
    o := Some("hi".to_string());
    match o { Some(s) as whole => { println(s); _ := whole; }, None => {} }
}`, { expect: 'refused', reason: 'S16: `as` binding on a non-Copy value cannot also move inner payloads' });
    add(T, 's16_non_exhaustive_slice_empty', `
fn f(xs: &[u64]) -> u64 { match xs { [a, ..] => a } }
fn main() { v := []u64[1]; println(f"{f(&v)}"); }`, { expect: 'refused', reason: 'S16: slice match missing [] must fail exhaustiveness' });
    add(T, 's16_non_exhaustive_slice_len1', `
fn f(xs: &[u64]) -> u64 { match xs { [] => 0, [a, .., b] => a + b } }
fn main() { v := []u64[1]; println(f"{f(&v)}"); }`, { expect: 'refused', reason: 'S16: slice match missing [_] must fail exhaustiveness' });
    add(T, 'bare_misspelled_variant_refused', `
$copy enum Color { Red, Green }
fn main() {
    c: Color? = Some(Color::Red);
    r := match c { Some(Red) => 1u64, Some(Gren) => 2u64, None => 0u64 };
    println(f"{r}");
}`, { expect: 'refused', reason: 'S3: bare variant names bind; second bare binder is unreachable/redundant' });
    // P1.1 regression: `:=` RHS containing `if ... else` expression must not mis-parse as `Pat := expr else`
    add(T, 'bind_rhs_if_else_expr', `
fn pick(c: bool, d: bool) -> u64 {
    a := 10u64 + if c { 1 } else { 2 };
    b := 100u64 + if c { 10 } else if d { 20 } else { 30 };
    a + b
}
fn check_none(c: bool) -> u64 {
    None := if c { Some(5u64) } else { None } else { return 99; };
    1
}
fn main() {
    println(f"{pick(true, false)},{pick(false, true)},{pick(false, false)},{check_none(false)},{check_none(true)}");
}`, { expect: 'ok', stdout: '121,132,142,1,99' });
  }

  // -------------------------------------------------------------------------
  // Table 2: variant kinds x patterns, exhaustiveness, derives, int conv, Atomic
  // -------------------------------------------------------------------------
  {
    const T = 't02_variants_x_ops';
    add(T, 'unit_enum_match', `
$copy enum Mode { A, B }
fn main() { m := Mode::B; r := match m { .A => 1u64, .B => 2u64 }; println(f"{r}"); }`, { expect: 'ok', stdout: '2' });
    add(T, 'unit_enum_non_exhaustive', `
$copy enum Mode { A, B }
fn main() { m := Mode::B; r := match m { .A => 1u64 }; println(f"{r}"); }`, { expect: 'refused', reason: 'match must be exhaustive over enum variants' });
    add(T, 'typed_u8_enum_from_u8', `
$copy enum Mode: u8 { Off = 0, On = 1 }
fn main() {
    r := match Mode::from_u8(1u8) { Some(.On) => 1u64, _ => 0u64 };
    println(f"{r}");
}`, { expect: 'ok', stdout: '1' });
    add(T, 'typed_u8_enum_from_u8_oob', `
$copy enum Mode: u8 { Off = 0, On = 1 }
fn main() {
    r := match Mode::from_u8(9u8) { None => 1u64, _ => 0u64 };
    println(f"{r}");
}`, { expect: 'ok', stdout: '1' });
    add(T, 'typed_enum_atomic', `
$copy enum Phase: u64 { Idle = 0, Busy = 1 }
fn main() {
    a := Atomic::new(Phase::Busy);
    println(f"{a.load().u64()}");
}`, { expect: 'ok', stdout: '1' });
    add(T, 'typed_enum_derive_ord', `
$derive(Eq, Ord)
$copy enum Level: u8 { Low = 0, Mid = 1, High = 2 }
fn main() { println(f"{Level::Low < Level::High}"); }`, { expect: 'ok', stdout: 'true' });
    add(T, 'multi_field_tuple_variant', `
enum Expr { Add(u64, u64), Lit(u64) }
fn main() {
    e := Expr::Add(3, 4);
    r := match e { .Add(a, b) => a + b, .Lit(x) => x };
    println(f"{r}");
}`, { expect: 'ok', stdout: '7' });
    add(T, 'named_field_struct_variant', `
enum Ev { Click { x: u64, y: u64 }, Quit }
fn main() {
    e := Ev::Click { x: 3, y: 4 };
    r := match e { .Click { x, y } => x + y, .Quit => 0u64 };
    println(f"{r}");
}`, { expect: 'ok', stdout: '7' });
    add(T, 'multi_field_derive_eq_clone', `
$derive(Eq, Clone)
enum Ev { Click { x: u64, y: u64 }, Pair(u64, u64) }
fn main() {
    a := Ev::Pair(3, 4);
    b := a.clone();
    println(f"{a == b}");
}`, { expect: 'ok', stdout: 'true' });
    add(T, 'tuple_exhaustiveness_missing', `
$copy enum Side { L, R }
fn main() {
    r := match (Side::L, Side::R) { (.L, .L) => 1u64, (.L, .R) => 2u64, (.R, .L) => 3u64 };
    println(f"{r}");
}`, { expect: 'refused', reason: 'tuple match missing (.R, .R) must fail exhaustiveness naming the missing case' });
  }

  // -------------------------------------------------------------------------
  // Table 3: automatic conversions x positions (170 cells from matrix2.json)
  // -------------------------------------------------------------------------
  {
    const T = 't03_conversions_x_positions';
    const m2 = loadJson('matrix2.json').filter(e => e.name.startsWith('conversions_x_'));
    for (const e of m2) {
      // Every conversion cell is expected to work cleanly (no crash, no silent failure).
      // Any genuinely refused conversion will be classified explicitly once baseline is inspected.
      add(T, e.name.slice('conversions_x_'.length), e.source, { expect: 'ok' });
    }
  }

  // -------------------------------------------------------------------------
  // Table 4: captured value x capture form x nesting x consumer
  // -------------------------------------------------------------------------
  {
    const T = 't04_captures_x_nesting_x_consumers';
    const m2 = loadJson('matrix2.json').filter(e =>
      e.name.startsWith('captured_value_') || e.name.startsWith('fix_thread_') || e.name === 'boxed_once' || e.name === 'lin_once'
    );
    const t04DeliberateRefusals = new Map([
      ['captured_value_x_use_shared_ref_T_pool_job', 'pool::spawn requires Owned closure; cannot capture local borrow'],
      ['captured_value_x_use_shared_ref_T_spawn_inside', 'task_scope spawn cannot borrow a body-local variable (may outlive scope body)'],
      ['captured_value_x_use_boxed_fn_pool_job', 'non-Send Box<Fn<Owned>> cannot transfer to worker pool'],
      ['captured_value_x_use_boxed_fn_spawn_inside', 'non-Send Box<Fn<Owned>> cannot transfer to spawned task'],
      ['captured_value_x_use_boxed_fn_spawn_across', 'non-Send Box<Fn<Owned>> cannot transfer to spawned task'],
      ['captured_value_x_use_boxed_fn_thread', 'non-Send Box<Fn<Owned>> cannot transfer to OS thread'],
      ['captured_value_x_use_owned_consumed_boxed', 'multi-call Box<Fn<Owned>> cannot move out of a captured owned value (needs FnOnce)'],
      ['captured_value_x_use_owned_consumed_nested_no_list', 'inner closure cannot move out of a borrowed outer closure capture'],
      ['captured_value_x_use_linear_boxed', 'multi-call Box<Fn<Owned>> cannot move out of or erase a captured linear value (soundness S10)'],
      ['captured_value_x_use_linear_nested_no_list', 'inner closure cannot move out of an implicitly borrowed outer linear capture (list `[move v]`)'],
    ]);
    for (const e of m2) {
      let src = e.source;
      // thread::spawn callback takes (&Ctx) -> R; fix 0-arg || in the 3 copied thread probes so they test capture rules, not arity.
      if (e.name.endsWith('_thread') && src.includes('thread::spawn(')) {
        src = src.replace(/\]\s*\|\|/g, '] |_ctx|');
      }
      if (t04DeliberateRefusals.has(e.name)) {
        add(T, e.name, src, { expect: 'refused', reason: t04DeliberateRefusals.get(e.name) });
      } else {
        add(T, e.name, src, { expect: 'ok' });
      }
    }
    add(T, 'nested_boxed_send_fn_spawn_across', `
fn main() { v: Box<Fn<Owned, Send>() -> u64> = Box::new(|| 5); r := task_scope([move v] |s| -> u64 { h := s.spawn([move v] || v()); h.join() }); println(f"{r}"); }`, { expect: 'ok', stdout: '5' });
    add(T, 'nested_mutex_explicit_ref_spawn', `
use sync::Mutex;
fn main() { m := Mutex::new(12u64); r := task_scope([&m] |s| -> u64 { h := s.spawn([&m] || m.lock(|v| { v.* += 8; v.* })); h.join() }); println(f"{r}"); }`, { expect: 'ok', stdout: '20' });
    add(T, 'nested_three_level_move_string', `
fn once<F: FnOnce() -> u64>(f: F) -> u64 { f() }
fn main() { s := "hello".to_string(); println(f"{once([move s] || once([move s] || once([move s] || s.len())))}"); }`, { expect: 'ok', stdout: '5' });
    add(T, 'field_capture_explicit_mut', `
struct State { a: u64, b: u64 }
fn run_cb<F: FnMut(u64) -> u64>(f: F, n: u64) -> u64 { f(n) }
fn main() {
    mut st := State { a: 1, b: 10 };
    x := run_cb([&mut st.a] |k| { st.a += k; st.a }, st.b);
    println(f"{x}");
}`, { expect: 'ok', stdout: '11' });
    add(T, 'field_capture_whole_struct_hint', `
struct State { a: u64, b: u64 }
fn run_cb<F: FnMut(u64) -> u64>(f: F, n: u64) -> u64 { f(n) }
fn main() {
    mut st := State { a: 1, b: 10 };
    x := run_cb(|k| { st.a += k; st.a }, st.b);
    println(f"{x}");
}`, { expect: 'refused', diagMatch: 'E0008', reason: 'implicit whole-struct borrow conflicts with st.b; E0008 should suggest [&mut st.a]' });
    add(T, 'thread_spawn_fnonce_owned_string', `
use thread;
fn eat(s: string) -> u64 { s.len() }
fn main() {
    s := "abcde".to_string();
    h := thread::spawn(thread::Config { .. }, [move s] |_ctx| eat(s)).expect("spawn");
    println(f"{h.join()}");
}`, { expect: 'ok', stdout: '5' });
    add(T, 'thread_spawn_fnonce_linear', `
use thread;
$linear struct Ticket { id: u64 }
fn close_ticket(t: Ticket) -> u64 { { id } := t; id }
fn main() {
    t := Ticket { id: 7 };
    h := thread::spawn(thread::Config { .. }, [move t] |_ctx| close_ticket(t)).expect("spawn");
    println(f"{h.join()}");
}`, { expect: 'ok', stdout: '7' });
    add(T, 'task_scope_across_linear', `
$linear struct Ticket { id: u64 }
fn close_ticket(t: Ticket) -> u64 { { id } := t; id }
fn main() {
    t := Ticket { id: 7 };
    r := task_scope([move t] |sc| -> u64 {
        h := sc.spawn([move t] || close_ticket(t));
        h.join()
    });
    println(f"{r}");
}`, { expect: 'ok', stdout: '7' });
  }

  // -------------------------------------------------------------------------
  // Table 5: effects x how callee is reached (harmless + violating)
  // -------------------------------------------------------------------------
  {
    const T = 't05_effects_x_call_routes';
    const m2 = loadJson('matrix2.json').filter(e => e.name.startsWith('ef_'));
    for (const e of m2) {
      const bad = e.name.endsWith('_bad');
      const unpromisedDyn = e.name.endsWith('__dyn_I_good');
      add(T, e.name, e.source, bad
        ? { expect: 'refused', reason: 'violating callee must be rejected under enclosing effect constraint' }
        : unpromisedDyn
          ? { expect: 'refused', reason: 'dyn dispatch on an interface method without an effect promise cannot satisfy caller effect constraint' }
          : { expect: 'ok' });
    }
    add(T, 'clamp_proved_cross_module_no_alloc', `
$no_alloc fn f(n: u64) -> u64 { n.clamp(16, 4096) }
fn main() { println(f"{f(100)}"); }`, { expect: 'ok', stdout: '100' });
    add(T, 'clamp_proved_cross_module_no_block', `
$no_block fn f(n: u64) -> u64 { n.clamp(16, 4096) }
fn main() { println(f"{f(100)}"); }`, { expect: 'ok', stdout: '100' });
    add(T, 'mutex_trylock_no_suspend', `
use sync;
$no_suspend fn try_read(m: &Mutex<u64>) -> u64? { m.try_lock(|v| v.*) }
fn main() {
    m := Mutex::new(42u64);
    if Some(x) := try_read(&m) { println(f"{x}"); }
}`, { expect: 'ok', stdout: '42' });
    add(T, 'interface_effect_param', `
interface Runner {
    fn run<$E>(&self, f: $E Fn(u64) -> u64, x: u64) -> u64;
}
struct R {}
impl Runner for R {
    fn run<$E>(&self, f: $E Fn(u64) -> u64, x: u64) -> u64 { f(x) }
}
fn main() { r := R {}; println(f"{r.run(|x| x + 1, 9)}"); }`, { expect: 'ok', stdout: '10' });
    add(T, 'interface_method_no_alloc_dyn_good', `
interface Stage { $no_alloc fn step(&self, x: u64) -> u64; }
struct Gain {}
impl Stage for Gain { $no_alloc fn step(&self, x: u64) -> u64 { x + 1 } }
$no_alloc fn run(s: &dyn Stage, x: u64) -> u64 { s.step(x) }
fn main() { g := Gain {}; println(f"{run(&g, 6)}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'interface_method_no_alloc_impl_bad', `
interface Stage { $no_alloc fn step(&self, x: u64) -> u64; }
struct Bad {}
impl Stage for Bad { fn step(&self, x: u64) -> u64 { v := []u64[x]; v[0] } }
fn main() { b := Bad {}; println(f"{b.step(1)}"); }`, { expect: 'refused', reason: 'impl of $no_alloc interface method may not allocate' });
    add(T, 'lifetime_named_no_alloc_refused', `
struct S {}
impl S { fn go<no_alloc>(&self) -> u64 { 1 } }
fn main() { s := S {}; println(f"{s.go()}"); }`, { expect: 'refused', reason: 'S12: unused lifetime and effect-named lifetime parameter must be refused' });
    // P1.2 regressions: cross-module .proved effect summary resolution for every contract function
    add(T, 'p1_cross_module_proved_pure_ok', `use cmod;
$no_alloc $no_block $no_panic fn f(n: u64) -> u64 { cmod::pick_mid(n, 2, 8) }
fn main() { println(f"{f(1)},{f(5)},{f(9)}"); }`, {
      expect: 'ok',
      stdout: '2,5,8',
      extraFiles: { 'cmod.grl': 'module cmod;\n$no_alloc $no_block pub fn pick_mid(x: u64, lo: u64, hi: u64) -> u64 requires lo <= hi { if x < lo { return lo; } if x > hi { return hi; } x }\n' },
    });
    add(T, 'p1_cross_module_unproved_panic_refused', `use cmod;
$no_panic fn f(n: u64, lo: u64, hi: u64) -> u64 { cmod::pick_mid(n, lo, hi) }
fn main() { println(f"{f(5, 2, 8)}"); }`, {
      expect: 'refused',
      reason: 'unproved call to refined cross-module fn may fail entry check in $no_panic',
      extraFiles: { 'cmod.grl': 'module cmod;\n$no_alloc $no_block pub fn pick_mid(x: u64, lo: u64, hi: u64) -> u64 requires lo <= hi { if x < lo { return lo; } if x > hi { return hi; } x }\n' },
    });
    add(T, 'p1_cross_module_proved_panicking_body_refused', `use cmod;
$no_panic fn f() -> u64 { cmod::bad_body(5) }
fn main() { println(f"{f()}"); }`, {
      expect: 'refused',
      reason: 'proved call to cross-module contract fn whose body still panics must be refused in $no_panic',
      extraFiles: { 'cmod.grl': 'module cmod;\npub fn bad_body(x: u64) -> u64 requires x > 0 { assert(x > 10); x }\n' },
    });
  }

  // -------------------------------------------------------------------------
  // Table 6: contracts x how callee is reached + stale-fact attacks + prover battery
  // -------------------------------------------------------------------------
  {
    const T = 't06_contracts_x_call_routes';
    add(T, 'direct_proved_ok', `
fn pos(x: u64) -> u64 requires x > 0 ensures result > 0 { x }
$strict fn caller() -> u64 { pos(5) }
fn main() { println(f"{caller()}"); }`, { expect: 'ok', stdout: '5' });
    add(T, 'direct_unproved_strict_refused', `
fn pos(x: u64) -> u64 requires x > 0 { x }
$strict fn caller(x: u64) -> u64 { pos(x) }
fn main() { println(f"{caller(5)}"); }`, { expect: 'refused', reason: '$strict refuses unproved requires obligation' });
    add(T, 'direct_false_const_refused', `
fn pos(x: u64) -> u64 requires x > 0 { x }
fn main() { println(f"{pos(0)}"); }`, { expect: 'refused', reason: 'statically false requires argument is always refused' });
    add(T, 'strict_impl_method', `
struct Ring { buf: []u64, head: u64 }
impl Ring {
    $strict fn peek(&self) -> u64 requires self.head < self.buf.len() { self.buf[self.head] }
}
fn main() { r := Ring { buf: []u64[5, 6], head: 1 }; println(f"{r.peek()}"); }`, { expect: 'ok', stdout: '6' });
    add(T, 'strict_fn_ptr_conversion_refused', `
fn pos(x: u64) -> u64 requires x > 0 { x }
$strict fn take() -> fn(u64) -> u64 { pos }
fn main() { f := take(); println(f"{f(1)}"); }`, { expect: 'refused', reason: '$strict forbids erasing a refined fn to an unrefined fn pointer' });
    add(T, 'struct_len_predicate_allows_elem_write', `
struct Buf { data: []f32, n: u64 requires self.n <= self.data.len() }
fn zero(b: &mut Buf) {
    for i in b.n { b.data[i] = 0.0; }
}
fn main() { mut b := Buf { data: []f32[1.0, 2.0], n: 2 }; zero(&mut b); println(f"{b.data[0]}"); }`, { expect: 'ok', stdout: '0' });
    // All 16 stale-fact attacks from tests/design-completion/stale-facts.json (MUST ALL BE REFUSED!)
    for (const e of loadJson('stale-facts.json')) {
      add(T, `stale_${e.name}`, e.source, { expect: 'refused', flags: ['--strict-refinements'], reason: 'stale-fact prover soundness attack must be refused under --strict-refinements' });
    }
    // Check the linked build's own index site, never just an earlier E6221.
    for (const e of loadJson('prover-attacks.json')) {
      if (!e.index_line && !e.name.startsWith('atk_shadow_')) continue;
      const indexCheck = e.index_line
        ? { expect_fn: 'f_4_main_f', expect_line: e.index_line, expect_column: 5, expect_kind: 'index' }
        : e;
      add(T, `guard_${e.name}`, e.source.replace('$no_panic ', ''), {
        indexCheck, flags: ['--no-cache', '--report', 'checks'], run: false, exactSource: true,
      });
    }
    for (const e of loadJson('prover-attacks.json')) {
      if (!e.name.startsWith('atk_skip_')) continue;
      add(T, `skip_${e.name}`, e.source, {
        expect: 'refused', flags: ['--no-cache'], reason: e.desc, exactSource: true,
      });
    }
    // All 15 prover-battery cases from tests/design-completion/prover-battery.json
    for (const e of loadJson('prover-battery.json')) {
      add(T, `battery_${e.name}`, e.source, { expect: 'ok' });
    }
  }

  // -------------------------------------------------------------------------
  // Table 7: generics x operators, bounds, dyn conversion, interface methods
  // -------------------------------------------------------------------------
  {
    const T = 't07_generics_x_ops_bounds_dyn';
    add(T, 'copy_bound_fn', `
fn dup<T: Copy>(x: T) -> (T, T) { (x, x) }
fn main() { (a, b) := dup(7u64); println(f"{a + b}"); }`, { expect: 'ok', stdout: '14' });
    add(T, 'copy_bound_struct', `
$copy struct Wrap<T: Copy> { v: T }
fn main() { w := Wrap { v: 7u64 }; w2 := w; println(f"{w.v + w2.v}"); }`, { expect: 'ok', stdout: '14' });
    add(T, 'ord_operator_slice_elements', `
use order;
fn max_idx<T: order::Ord>(xs: &[T]) -> u64? {
    if xs.len() == 0 { return None; }
    mut best: u64 = 0;
    for i in 1..xs.len() {
        if xs[i] > xs[best] { best = i; }
    }
    Some(best)
}
fn main() { xs := []u64[3, 9, 5]; if Some(i) := max_idx(&xs) { println(f"{i}"); } }`, { expect: 'ok', stdout: '1' });
    add(T, 'eq_operator_slice_elements', `
use ops;
fn has<T: ops::Eq>(xs: &[T], wanted: &T) -> bool {
    for i in xs.len() { if xs[i] == wanted.* { return true; } }
    false
}
fn main() { xs := []u64[1, 2, 3]; w: u64 = 2; println(f"{has(&xs, &w)}"); }`, { expect: 'ok', stdout: 'true' });
    add(T, 'generic_to_boxed_dyn', `
interface Show { fn val(&self) -> u64; }
struct A { n: u64 }
impl Show for A { fn val(&self) -> u64 { self.n } }
fn box_it<T: Show + Owned>(x: T) -> Box<dyn Show> { Box::new(x) }
fn main() { b := box_it(A { n: 7 }); println(f"{b.val()}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'generic_int_lit_negative', `
use ops;
fn make<T: ops::Add<Output = T>>(a: T, b: T, f: Fn(T) -> T) -> T { f(a) + f(b) }
fn main() { x: i64 = make(-2, 8, |v| v); println(f"{x}"); }`, { expect: 'ok', stdout: '6' });
    add(T, 'concrete_impl_generic_struct', `
struct Boxed<T> { v: T }
impl Boxed<u64> { fn dbl(&self) -> u64 { self.v * 2 } }
fn main() { b := Boxed { v: 21u64 }; println(f"{b.dbl()}"); }`, { expect: 'ok', stdout: '42' });
  }

  // -------------------------------------------------------------------------
  // Table 8: containers x element kinds (70 cells + chk_* from matrix.json + Phase 5 cells)
  // -------------------------------------------------------------------------
  {
    const T = 't08_containers_x_elements';
    const m1 = loadJson('matrix.json').filter(e =>
      e.name.startsWith('containers_x_') || e.name.startsWith('chk_')
    );
    const t08DeliberateRefusals = new Map([
      ['containers_x_element_kind_borrow_u64__T', 'ungrouped &T? is forbidden by grammar; must write (&T)?'],
      ['containers_x_element_kind_linear_map_value', 'E6201: Map drops overwritten/remaining values and cannot hold linear values'],
      ['containers_x_element_kind_result_E_u64__map_value', 'E6201: Map drops overwritten/remaining values and cannot hold must-handle E!T values'],
    ]);
    for (const e of m1) {
      if (t08DeliberateRefusals.has(e.name)) {
        add(T, e.name, e.source, { expect: 'refused', reason: t08DeliberateRefusals.get(e.name) });
      } else {
        add(T, e.name, e.source, { expect: 'ok' });
      }
    }
    add(T, 'vec_ctor_borrowed_str', `
fn main() {
    mut v := []&str();
    v.push("hi");
    println(f"{v[0]}");
}`, { expect: 'ok', stdout: 'hi' });
    add(T, 'map_ctor_borrowed_str_key', `
fn main() {
    mut m := [&str: u64]();
    m.insert("a", 7);
    if Some(v) := m.get(&"a") { println(f"{v.*}"); }
}`, { expect: 'ok', stdout: '7' });
    add(T, 'vec_literal_region_view', `
struct View<a> { data: &a [u64] }
fn main() {
    xs := []u64[10, 20];
    vs := []View[View { data: &xs }];
    println(f"{vs[0].data[1]}");
}`, { expect: 'ok', stdout: '20' });
    add(T, 'nested_const_generic_array', `
fn sum<@R: u64, @C: u64>(m: &[R][C]f64) -> f64 {
    mut s: f64 = 0.0;
    for r in R { for c in C { s += m[r][c]; } }
    s
}
fn main() { m: [2][2]f64 = [[1.0, 2.0], [3.0, 4.0]]; println(f"{sum(&m)}"); }`, { expect: 'ok', stdout: '10' });
    add(T, 'const_expr_array_len', `
fn twice<@N: u64>() -> [N * 2]u64 { [0u64; N * 2] }
fn main() { a := twice<3>(); println(f"{a.len()}"); }`, { expect: 'ok', stdout: '6' });
    add(T, 'nested_map_index_assign', `
fn main() {
    mut m := [string: [string: u64]]();
    m.insert("a".to_string(), [string: u64]());
    m["a"]["b"] = 2;
    println(f"{m[\"a\"][\"b\"]}");
}`, { expect: 'ok', stdout: '2' });
    add(T, 'for_kv_consumes_map', `
fn main() {
    mut m := [string: u64]();
    m.insert("a".to_string(), 3);
    m.insert("b".to_string(), 4);
    mut s: u64 = 0;
    for k, v in m { _ := k; s += v; }
    println(f"{s}");
}`, { expect: 'ok', stdout: '7' });
  }

  // -------------------------------------------------------------------------
  // Table 15: slice receivers x library methods x element kinds. Every sequence is a slice to a
  // library method, wherever it lives.
  // -------------------------------------------------------------------------
  {
    const T = 't15_slice_receivers_x_methods';
    const elements = {
      u64: ['u64', ['3', '1', '2'], x => `${x}`],
      u8: ['u8', ['3', '1', '2'], x => `${x}`],
      i32: ['i32', ['3', '1', '2'], x => `${x}`],
      string: ['string', ['"3".to_string()', '"1".to_string()', '"2".to_string()'], x => `${x}`],
    };
    // [setup, receiver, may write]
    const receivers = {
      vector: (t, v) => [`mut s: []${t} = [${v}];`, 's', true],
      array: (t, v) => [`mut s: [3]${t} = [${v}];`, 's', true],
      slice: (t, v) => [`mut b: []${t} = [${v}]; s := &mut b[..];`, 's', true],
      array_slice: (t, v) => [`mut b: [3]${t} = [${v}]; s := &mut b[..];`, 's', true],
      vector_ref: (t, v) => [`mut b: []${t} = [${v}]; s := &mut b;`, 's', true],
      array_ref: (t, v) => [`mut b: [3]${t} = [${v}]; s := &mut b;`, 's', true],
      vector_field: (t, v) => [`mut h := HV { s: [${v}] };`, 'h.s', true],
      array_field: (t, v) => [`mut h := HA { s: [${v}] };`, 'h.s', true],
      shared_array_ref: (t, v) => [`b: [3]${t} = [${v}]; s := &b;`, 's', false],
      vector_temporary: () => ['', 'mkv()', false],
      array_temporary: () => ['', 'mka()', false],
    };
    // [statement given the receiver, expected line, needs a writable receiver]
    const methods = {
      sort: [r => `${r}.sort(); println(f"{${r}[0]}{${r}[1]}{${r}[2]}");`, '123', true],
      sort_by: [r => `${r}.sort_by(|a, b| b < a); println(f"{${r}[0]}{${r}[1]}{${r}[2]}");`, '321', true],
      reverse: [r => `${r}.reverse(); println(f"{${r}[0]}{${r}[1]}{${r}[2]}");`, '213', true],
      iter: [r => `for x in ${r}.iter() { print(f"{x}"); } println("");`, '312', false],
      max: [r => `if Some(x) := ${r}.max() { println(f"{x}"); }`, '3', false],
      min_index: [r => `println(f"{${r}.min_index() ?? 9}");`, '1', false],
      is_sorted: [r => `println(f"{${r}.is_sorted()}");`, 'false', false],
      windows: [r => `for w in ${r}.windows(2) { print(f"{w[1]}"); } println("");`, '12', false],
      chunks: [r => `println(f"{${r}.chunks(2).count()}");`, '2', false],
      to_vec: [r => `v := ${r}.to_vec(); println(f"{v.len()}");`, '3', false],
      first: [r => `if Some(x) := ${r}.first() { println(f"{x}"); }`, '3', false],
      closure_read: [r => `f := || ${r}.is_sorted(); println(f"{f()}");`, 'false', false],
    };
    for (const [en, [t, values]] of Object.entries(elements)) {
      for (const [rn, make] of Object.entries(receivers)) {
        const [setup, receiver, writable] = make(t, values.join(', '));
        for (const [mn, [use, stdout, writes]] of Object.entries(methods)) {
          if (writes && rn.endsWith('temporary')) continue; // nothing left to look at
          const source = `struct HV { s: []${t} }\nstruct HA { s: [3]${t} }\nfn mkv() -> []${t} { [${values.join(', ')}] }\nfn mka() -> [3]${t} { [${values.join(', ')}] }\nfn main() {\n    ${setup}\n    ${use(receiver)}\n}`;
          add(T, `${en}_${rn}_${mn}`, source, writes && !writable
            ? { expect: 'refused', reason: 'a shared reference cannot be written through' }
            : { expect: 'ok', stdout });
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Table 9: borrowed types x containers, closures, iterators, results + 16 borrow attacks
  // -------------------------------------------------------------------------
  {
    const T = 't09_borrows_x_contexts';
    add(T, 'for_over_vec_of_refs', `
fn main() {
    a: u64 = 3;
    b: u64 = 4;
    mut v: [](&u64) = [];
    v.push(&a);
    v.push(&b);
    mut s: u64 = 0;
    for x in v { s += x.*; }
    println(f"{s}");
}`, { expect: 'ok', stdout: '7' });
    add(T, 'mut_string_compound_append', `
fn add_x(s: &mut string) { s.* += "x"; }
fn main() { mut s := "hi".to_string(); add_x(&mut s); println(f"{s}"); }`, { expect: 'ok', stdout: 'hix' });
    add(T, 'mut_u64_compound_add', `
fn inc(n: &mut u64) { n.* += 5; }
fn main() { mut n: u64 = 2; inc(&mut n); println(f"{n}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'region_view_in_result', `
struct E {}
struct View<a> { x: &a u64 }
fn get<a>(x: &a u64) -> E!View<a> { View { x } }
fn main() { a: u64 = 7; v := get(&a).expect("ok"); println(f"{v.x.*}"); }`, { expect: 'ok', stdout: '7' });
    add(T, 'region_view_in_closure', `
struct View<a> { x: &a u64 }
fn main() {
    a: u64 = 7;
    v := View { x: &a };
    f := || v.x.*;
    println(f"{f()}");
}`, { expect: 'ok', stdout: '7' });
    add(T, 'borrowing_iterator_sound_ok', `
interface BorrowIter { type Item; fn next(&mut self) -> (&Self::Item)?; }
struct BufIter { buf: []u64, idx: u64 }
impl BorrowIter for BufIter {
    type Item = u64;
    fn next(&mut self) -> (&u64)? {
        if self.idx >= self.buf.len() { return None; }
        i := self.idx; self.idx += 1;
        Some(&self.buf[i])
    }
}
fn main() {
    mut it := BufIter { buf: []u64[7, 8], idx: 0 };
    if Some(r) := it.next() { println(f"{r.*}"); }
}`, { expect: 'ok', stdout: '7' });
    // Trial 11/12: direct descent is allowed, but not a second live
    // authority over the old parent. Reuse the exact native cases and
    // diagnostics so the composition table cannot drift from them.
    const native = JSON.parse(readFileSync(join(root, 'tests/native-cases.json'), 'utf8'));
    const cursor = native.filter(c => c.name.startsWith('t11-loop-mut-cursor-'));
    if (cursor.length < 13) throw Error('missing cursor controls');
    for (const c of cursor) {
      const name = c.name.slice('t11-loop-mut-'.length);
      if (c.reject) add(T, name, c.source, { expect: 'refused', diagMatch: c.diagnostic, reason: c.note });
      else if (c.signal === 'SIGABRT') {
        // Preserve the trap program unchanged under a nonempty argument.
        const source = c.source.replace('fn main() {', 'fn main(arg: &[u8]) {\n    if arg.len() == 0 { return; }');
        add(T, name, source, { runArgs: [''], stdout: '', trapArgs: [['x', 'index 1 out of bounds for length 1']] });
      } else add(T, name, c.source, { stdout: c.stdout.trimEnd() });
    }
    const generic = readFileSync(join(root, 'tests/loans/cursor_generic.grl'), 'utf8');
    add(T, 'cursor_generic_index', generic, { stdout: '1 2 8' });
    add(T, 'cursor_generic_expr', generic.replace('kids[index]', 'kids[index + 0]'), {
      expect: 'refused', diagMatch: 'E0008', diagLine: 6,
      reason: 'loop-carried child reborrow outside the direct named-index step',
    });
    const backedges = native.filter(c => c.name.startsWith('backedge-attack-'));
    if (backedges.length < 31) throw Error('missing backedge controls');
    for (const c of backedges) {
      const diagMatch = Array.isArray(c.diagnostic) ? c.diagnostic[0] : c.diagnostic;
      add(T, c.name, c.source, { expect: 'refused', diagMatch, reason: c.note });
    }
    for (const name of ['handoff-cursor12-last-child', 'handoff-backedge-shared-no-mutation']) {
      const c = native.find(c => c.name === name);
      add(T, name, c.source, { stdout: c.stdout.trimEnd() });
    }
    // All 16 borrow-checker soundness attacks (MUST ALL BE REFUSED!)
    for (const e of loadJson('borrow-attacks.json')) {
      add(T, `attack_${e.name}`, e.source, { expect: 'refused', reason: 'borrow-checker soundness attack must be refused' });
    }
  }

  // -------------------------------------------------------------------------
  // Table 10: errors and linear values x ?, ??, defer, errdefer, containers, spawn, trap policies
  // -------------------------------------------------------------------------
  {
    const T = 't10_errors_linear_x_control';
    for (const e of loadJson('crash.json')) {
      add(T, `crash_${e.name}`, e.source, { expect: 'ok' });
    }
    add(T, 'result_must_handle_refused', `
struct E {}
fn f() -> E!u64 { 1 }
fn main() { f(); }`, { expect: 'refused', diagMatch: 'E6200', reason: 'must-handle E!T cannot be silently discarded' });
    add(T, 'linear_drop_refused', `
$linear struct L { id: u64 }
fn main() { x := L { id: 1 }; _ := x; }`, { expect: 'refused', diagMatch: 'E6202', reason: 'linear value must be explicitly consumed' });
    add(T, 'linear_vec_empty_after_pop', `
$linear struct Ticket { id: u64 }
fn close_t(t: Ticket) -> u64 { { id } := t; id }
fn main() {
    mut v := []Ticket[Ticket { id: 3 }, Ticket { id: 4 }];
    mut s: u64 = 0;
    while Some(t) := v.pop() { s += close_t(t); }
    println(f"{s}");
}`, { expect: 'ok', stdout: '7' });
    add(T, 'errdefer_runs_on_err_only', `
struct E {}
fn run(fail_it: bool) -> E!u64 {
    errdefer { println("err"); }
    defer { println("always"); }
    if fail_it { return E {}; }
    7
}
fn main() {
    _ := run(true).ignore();
    _ := run(false).ignore();
}`, { expect: 'ok', stdout: 'always\nerr\nalways' });
    add(T, 'trap_policy_contain_worker', `
fn main() {
    task_scope(|sc| {
        h := sc.spawn(|| { assert(false); 1u64 });
        match h.try_join() {
            Err(_) => println("caught"),
            Ok(v) => println(f"{v}"),
        }
    });
}`, { expect: 'ok', flags: ['--trap-policy=contain'], stdout: 'caught' });
    add(T, 'trap_policy_abort_try_join_refused', `
fn main() {
    task_scope(|sc| {
        h := sc.spawn(|| { assert(false); 1u64 });
        _ := h.try_join().ignore();
    });
}`, { expect: 'refused', reason: 'try_join is refused under default --trap-policy=abort' });
    add(T, 'trap_policy_abort_default_aborts', `
fn main() {
    task_scope(|sc| {
        h := sc.spawn(|| { assert(false); 1u64 });
        _ := h.join();
    });
}`, { expect: 'ok', expectRunFail: true });
  }

  // -------------------------------------------------------------------------
  // Table 11: literals and defaults x contexts
  // -------------------------------------------------------------------------
  {
    const T = 't11_literals_defaults_x_contexts';
    add(T, 'qualified_limits', `
fn bits(n: u64) -> u64 { u64::MAX << (n - 1) }
fn main() {
    assert(bits(2) == 18446744073709551614);
    assert(u64::MIN < bits(3));
    assert(i64::MIN < -2i64);
    assert(u8::BITS << 1 == 16u32);
    assert(u64::MAX >> 63 == 1);
    assert(u32::MIN <= 1u32);
    assert(u8::MAX << 1 == 254u8);
}`, { stdout: '' });
    add(T, 'associated_comparison_shift', `
interface Base { const CAP: u64; }
interface Bounded: Base {}
struct Data { n: u64 }
impl Base for Data { const CAP: u64 = 3; }
impl Bounded for Data {}
impl Data { fn scale(n: u64) -> u64 { Self::CAP << n } }
fn larger<T: Bounded>(n: u64) -> bool { T::CAP < n }
fn twice<T: Base>() -> u64 { T::CAP << 1 }
fn main() {
    assert(Data::CAP < 4);
    assert(Data::scale(2) == 12);
    assert(larger<Data>(4));
    assert(!larger<Data>(3));
    assert(twice<Data>() == 6);
}`, { stdout: '' });
    for (const [path, flag] of [['source', '--no-cache'], ['separate', '--cache']]) {
      add(T, `constant_or_generic_${path}`, `
module main;
use other;
fn main() {
    assert(other::MAX << 1 == 14);
    assert(other::MAX < other::ident<u64>(9));
    assert(other::ident<u64>(5) < other::MAX);
    assert(other::ident<u64>(other::MAX >> 1) == 3);
}`, {
        extraFiles: { 'other.grl': 'module other;\npub const MAX: u64 = 7;\npub fn ident<T>(x: T) -> T { x }\n' },
        flags: [flag], stdout: '',
      });
    }
    for (const w of [8, 16, 32, 64]) {
      const min = -(1n << BigInt(w - 1));
      add(T, `signed_min_rem_i${w}`, `
const ZERO: i${w} = i${w}::MIN % -1i${w};
fn main() {
    assert(ZERO == 0i${w});
    assert(i${w}::MIN % -1i${w} == ZERO);
    assert(${min}i${w} % -1i${w} == ZERO);
}`, { stdout: '' });
      add(T, `signed_min_div_i${w}`, `fn main() { _ := i${w}::MIN / -1i${w}; }`, {
        expect: 'refused', diagMatch: 'E0022', diagLine: 1, reason: `+${-min} cannot fit in i${w}`,
      });
    }
    for (const [expr, name, diagMatch, reason] of [
      ['u64::MIN << 64', 'left_limit', 'E0015', 'the count must be below the operand width even when shifting zero'],
      ['1u8 << u8::BITS', 'right_limit', 'E0015', 'the type width is not a valid shift count'],
      ['u8::MAX + 1u8', 'overflow', 'E0022', '256 does not fit in u8'],
      ['i32::MIN - 1i32', 'underflow', 'E0022', 'the result is below the signed minimum'],
      ['7 / u64::MIN', 'zero_div', 'E0022', 'cannot divide by zero'],
      ['7 % u64::MIN', 'zero_rem', 'E0022', 'cannot take the remainder modulo zero'],
    ]) add(T, `constant_${name}`, `fn main() {\n    _ := ${expr};\n}`, {
      expect: 'refused', reason, diagMatch, diagLine: 2,
    });
    add(T, 'range_i32_typed', `
fn main() {
    mut s: i32 = 0;
    for x in 0i32..3i32 { s += x; }
    println(f"{s}");
}`, { expect: 'ok', stdout: '3' });
    add(T, 'range_negative_bounds', `
fn main() {
    mut s: i64 = 0;
    for x in -2..3 { s += x; }
    println(f"{s}");
}`, { expect: 'ok', stdout: '0' });
    add(T, 'const_trap_u64_underflow_refused', `
fn main() { x: u64 = 3 - 5; println(f"{x}"); }`, { expect: 'refused', reason: 'compile-time visible integer underflow (3 - 5) must be a compile error' });
    add(T, 'const_trap_shift_64_refused', `
fn main() { x: u64 = 1u64 << 64; println(f"{x}"); }`, { expect: 'refused', reason: 'compile-time visible shift overflow (1 << 64) must be a compile error' });
    add(T, 'ascii_char_default_prints_char', `
fn main() { c := 'a'; println(f"{c}"); }`, { expect: 'ok', stdout: 'a' });
    add(T, 'unicode_char_prints_char', `
fn main() { c := '\\u{e9}'; println(f"{c}"); }`, { expect: 'ok', stdout: '\u00e9' });
    add(T, 'derive_ord_float_consistency', `
$derive(Eq, Ord)
struct Score { v: f64 }
fn main() { a := Score { v: 1.0 }; b := Score { v: 2.0 }; println(f"{a < b}"); }`, { expect: 'ok', stdout: 'true' });
    add(T, 'shadow_loop_unused_warning', `
fn main() {
    mut total: u64 = 0;
    for i in 3u64 {
        total := total + i;
    }
    println(f"{total}");
}`, { expect: 'refused', flags: ['--deny-warnings'], reason: 'S14: unused shadowed binding must warn (and fail under --deny-warnings)' });
    add(T, 'struct_default_dotdot', `
struct Cfg { a: u64 = 3, b: u64 = 4 }
fn main() { c := Cfg { a: 10, .. }; println(f"{c.a + c.b}"); }`, { expect: 'ok', stdout: '14' });
  }

  addExpandedCompositionCells(add);

  // Table 16: run on both MIR emitters. Library fallback is counted separately;
  // the named application bodies must actually be present, not external stubs.
  const vectorOutput = [
    '14', '-8', '0', 'inf -inf NaN -0',
    '0 -0 / 0 -0', '3 -7 / 3 -7', '4 -5 / 8 6', 'NaN -inf / NaN inf',
    '0 -0 3 -7 / 0 -0 3 -7', 'NaN -inf 4 -5 / NaN inf 8 6',
    '1 4 6 8 10 17 19', '1 4 5 6 9', '2 2.5',
  ].join('\n');
  for (const backend of ['mir-native', 'mir-llvm']) {
    for (const [name, path, mirBodies, stdout, runArgs] of [
      ['loop', 'mir/indexed-loop', ['visit', 'nested', 'main'], ''],
      ['options', 'mir/enum-options/evaluation', ['side', 'changed', 'main'], 'called\ncalled\ncalled\ncalled'],
      ['constants', 'mir/rodata/payload', ['color', 'main'], 'red\0!\nchecked'],
      ['vectors', 'simd/mir_f64', ['pair', 'quad', 'ordered', 'extrema_pair', 'extrema_quad', 'clip_group', 'main'], vectorOutput, ['']],
      ['arithmetic', 'mir/arithmetic-traps', ['add', 'sub', 'mul', 'div', 'rem', 'narrow', 'shift', 'neg_to_u', 'signed_div', 'signed_rem', 'main'], '', ['']],
      ['pointers', 'mir/raw-pointer-offset', ['step', 'read_plain', 'read_at', 'exercise', 'main'], '', ['']],
      ['fields', 'mir/c-fields', ['check', 'main'], ''],
      ['map', 'mir/map-value', ['snap', 'signed', 'number', 'keep', 'main'], ''],
      ['bytes', 'mir/byte-store', ['set', 'inc', 'fill', 'typed', 'main'], '', ['']],
      ['atom', 'mir/atomic-word', ['access', 'change', 'update', 'exchange', 'field', 'main'], '', ['']],
      ['atom_checked', 'mir/atomic-checked', ['retain', 'release', 'change', 'edges', 'main'], '', ['']],
      ['atom_nest', 'mir/atomic-nest', ['inspect', 'read', 'main'], ''],
      ['alloc', 'mir/alloc', ['blocks', 'count', 'uninit', 'record', 'main'], '', ['']],
      ['ffi_handles', 'mir/ffi-handles/handles', ['close', 'select', 'main'], ''],
      ['ffi_slices', 'mir/ffi-slices/views', ['read_buf', 'put_data', 'split', 'main'], ''],
      ['ffi_commit', 'mir/ffi-slices/commit', ['put_data', 'main'], ''],
      ['ffi_records', 'mir/ffi-args/records', ['two', 'field', 'update', 'paired', 'unsigned', 'spill', 'main'], ''],
      ['ffi_args', 'mir/ffi-args/args', ['open', 'write', 'call7', 'nonnull', 'signed_value', 'main'], ''],
      ['drop_live', 'mir/drop-live', ['padded', 'extra', 'main'], 'tail 17 251\nfull 29\ntail 31 251'],
      ['holes', 'mir/hole-sites', ['line', 'main'], holeOutput],
      ['local', 'mir/local-bounds', ['local4', 'sized', 'arg4', 'small', 'signed_bits', 'main'], '', ['']],
      ['fixed', 'mir/fixed-bounds', ['read4', 'set4', 'add4', 'byte3', 'pair', 'first', 'main'], '', ['']],
      ['divisors', 'mir/divisor-guards', ['quotient', 'remainder', 'byte', 'residual', 'unsigned', 'small', 'main'], '', ['']],
      ['converted', 'mir/converted-guards', ['wide', 'digit', 'pair', 'count', 'main'], '', ['']],
      ['sizedguards', 'mir/sized-guards', ['add', 'neg', 'step', 'mul', 'tiny', 'medium', 'unsigned', 'small', 'main'], '', ['']],
      ['loopguards', 'mir/loop-guards', ['pair', 'narrow', 'reload', 'masked', 'main'], '', ['']],
      ['prior', 'mir/prior-limit', ['first_large', 'same', 'first_small', 'different', 'add', 'sub', 'mul', 'harder', 'main'], '', ['']],
      ['range', 'mir/range', ['masked', 'biased', 'floor', 'odd', 'small', 'shrunk', 'widen', 'keep', 'main'], ''],
      ['decisions', 'mir/word-decisions', ['branch', 'apply', 'checked', 'main'], ''],
      ['shared', 'mir/shared-ledger', ['read4', 'plus', 'at', 'tail', 'main'], ''],
      ['ledger', 'mir/ledger', ['pair', 'repeat', 'plain', 'mult', 'folded', 'main'], ''],
      ['cleanup', 'loans/drop_branches', ['run', 'main'], 'made 11\ndrop 11\ndrop 10\nmade 21\ndrop 21\ndrop 20'],
      ['reborrows', 'mir/reborrow-reads', ['shared', 'exclusive', 'ended', 'dead', 'main'], ''],
      ['linear', 'mir/linear-obligations', ['direct', 'chain', 'both', 'join', 'main'], ''],
      ['transfers', 'mir/ticket-transfers', ['pass', 'choose', 'join', 'cycle', 'main'], ''],
      ['origins', 'mir/borrow-origins', ['pick', 'same', 'choose', 'again', 'select', 'main'], ''],
      ['edges', 'mir/edge-guards', ['scan', 'wider', 'main'], ''],
      ['selector', 'mir/selector', ['lifted', 'inline_limit', 'direct', 'short_guarded', 'main'], ''],
      ['shadow', 'mir/shadow', ['repeated', 'branch', 'changed', 'stale', 'eq', 'ne', 'lt', 'le', 'gt', 'ge', 'main'], ''],
      ['chan_slots', 'mir/chan-slot-read', [], 'drop 1\ndone\ndrop 2'],
      ['unit', 'mir/unit-call', ['tick', 'work', 'main'], ''],
      ['sites', 'mir/check-sites', ['unsigned', 'signed', 'updates', 'main'], ''],
      ['float_mask', 'simd/mir_f64_mask', ['pair', 'quad', 'main'],
        '-0 8\nNaN inf\n1 -0 2 -1\n2 13 0 2 9 11\n9\ninf NaN -0 1\n8 7 1 9 4 12\n5'],
      ['byte_ge', 'simd/mir_u8x16_ge', ['compare', 'mixed', 'main'], '59227 31413'],
      ['truncate', 'mir/vec-truncate/owned', ['words', 'pairs', 'main'],
        'drop 4\ndrop 3\nkept words\ndrop 2\ndrop 1\nend words\ndrop 5\n'
        + 'drop 10\ndrop 11\ndrop 8\ndrop 9\nkept pair\ndrop 6\ndrop 7\nend pairs\ndrop 12\ndrop 13'],
      ['ffi_words', 'mir/ffi-words/words', ['zero', 'regular', 'signed_word', 'six', 'unit', 'nested', 'main'], ''],
      ['masks', 'simd/mir_u8x16_strict', ['mask_bits', 'scan', 'copy_group', 'aligned', 'main'], `${0x02020108}\n${0x01018084}`, ['']],
    ]) {
      add('t16_lowering_x_backends', `${name}_${backend}`, readFileSync(join(root, 'tests', path + '.grl'), 'utf8'), {
        flags: [`--backend=${backend}`, '--no-cache', '--dump-mir'], mirBodies, stdout,
        runArgs,
        checkDropOrder: name === 'cleanup',
        checkReborrows: name === 'reborrows',
        checkLinear: name === 'linear',
        checkTransfers: name === 'transfers',
        checkOrigins: name === 'origins',
        checkEdges: name === 'edges',
        checkSelector: name === 'selector',
        checkSites: name === 'sites',
        checkShadow: name === 'shadow',
        checkLedger: name === 'ledger',
        checkShared: name === 'shared',
        checkDecisions: name === 'decisions',
        checkRanges: name === 'range',
        checkPrior: name === 'prior',
        checkLoopGuards: name === 'loopguards',
        checkSized: name === 'sizedguards',
        checkConverted: name === 'converted',
        checkDivisors: name === 'divisors',
        checkFixed: name === 'fixed',
        checkLocals: name === 'local',
        checkHoles: name === 'holes',
        checkChannel: name === 'chan_slots',
        cShim: name.startsWith('ffi_') ? join(root, 'tests', path, '..', 'shim.c') : null,
        trapArgs: name === 'arithmetic' ? [['x', 'arithmetic overflow'], ['xxxx', 'division by zero']]
          : name === 'atom_checked' ? [['x', 'count underflow'], ['xx', 'count overflow']]
          : name === 'atom' ? [['x', 'division by zero']]
          : name === 'alloc' ? [['x', 'address <misaligned> is not 8-byte aligned for this raw pointer access (use read_unaligned/write_unaligned)']]
          : name === 'local' ? [['x', 'index 4 out of bounds for length 4'], ['xx', 'index 3 out of bounds for length 3'],
              ['xxx', 'index 255 out of bounds for length 4'], ['xxxx', 'index 18446744073709551615 out of bounds for length 4']]
          : name === 'divisors' ? divisorTraps
          : name === 'converted' ? sizedTraps.slice(0, 3)
          : name === 'sizedguards' ? sizedTraps
          : name === 'loopguards' ? loopTraps
          : name === 'prior' ? priorTraps
          : name === 'fixed' ? fixedTraps
          : name === 'bytes' ? [['x', 'arithmetic overflow'], ['xx', 'index 5 out of bounds for length 5'],
              ['xxx', 'arithmetic overflow'], ['xxxx', 'index 9 out of bounds for length 5']] : [],
      });
    }
  }

  // The LLVM lifter and --emit-ir take the compare/merge path rather
  // than the native path with a second branch. Check the recorded bodies,
  // the observable RHS side effects and both taken zero-divide traps.
  for (const [mode, flags] of [
    ['llvm', ['--release']], ['mir-native', ['--backend=mir-native']], ['mir-llvm', ['--backend=mir-llvm']],
  ]) {
    add('t16_lowering_x_backends', `short_${mode}`, readFileSync(join(root, 'tests/mir/short-paths.grl'), 'utf8'), {
      flags: [...flags, '--no-cache', '--dump-mir'], mirBodies: ['probe', 'guards', 'exercise', 'main'],
      stdout: '', runArgs: [''], trapArgs: [['x', 'division by zero'], ['xx', 'division by zero']],
    });
  }

  // Gate 4, seed 700003. The initial graphs can differ from the final graph
  // after standard-library discovery. Keep the original module order and names.
  for (const [start, digest] of [
    [576, '282dd9d8e175890529da579665b00c138d3b8f313bbd47b300da4cdde791a717'],
    [688, '88aab6c45369fae5c6d8978774dee4ef282dea535bd6f1b94da266190abc37fc'],
  ]) {
    const { files } = validBatch(700003, Array.from({ length: 16 }, (_, i) => start + i));
    const { 'main.grl': main, ...extraFiles } = files;
    add('t17_discovery_x_warm_cache', `batch_${start}`, main.trimEnd(), {
      extraFiles, flags: ['--cache'], warmDigest: digest,
    });
  }
  // Compile and run the real six positive sources. Keep the paired edit
  // and its expected diagnostic independent of the generator's own oracle.
  const edits = [
    ['type', 'E0004', 38, 'false is not a u64'],
    ['size', 'E0015', 58, '257 does not fit in u8'],
    ['effect', 'E6221', 4, 'owned string creation allocates in a $no_alloc function'],
    ['borrow', 'E0008', 6, 'push may invalidate a live reference to a vector element'],
    ['must_use', 'E6200', 37, 'the error union must be handled'],
    ['visibility', 'E0002', 7, 'a private helper cannot be called from another module'],
  ];
  for (const [i, [cls, code, line, reason]] of edits.entries()) {
    const { valid, invalid } = pairedCase(700001, i);
    if (invalid.cls !== cls || invalid.code !== code || invalid.line !== line) {
      throw new Error(`unexpected paired probe ${i}`);
    }
    for (const [mode, input] of [['valid', valid], ['refused', invalid]]) {
      const { 'main.grl': main, ...extraFiles } = input.files;
      for (const [path, flag] of [['source', '--no-cache'], ['separate', '--cache']]) {
        // A non-exported, unreferenced helper is not part of the interface.
        // Only a whole-source caller can distinguish it from a missing name.
        const diagMatch = cls === 'visibility' && path === 'source' ? 'E0017' : code;
        add('t18_generated_x_refusals', `${cls}_${mode}_${path}`, main.trimEnd(), {
          extraFiles, exactSource: true, flags: [flag],
          ...(mode === 'refused' ? { expect: 'refused', reason, diagMatch, diagLine: line } : {}),
        });
      }
    }
  }
  return cells;
}

function isInternalCrash(rc, signal, text) {
  if (signal) return `signal:${signal}`;
  if (rc < 0 || rc >= 128) return `exit_signal:${rc}`;
  if (/compiler\/[a-z_]+\.grl:\d+:\d+/.test(text)) return 'compiler_internal_abort';
  if (/error: runtime abort|segmentation fault|illegal instruction/i.test(text)) return 'compiler_runtime_abort';
  return null;
}

function spawnAsync(cmd, argv, opts) {
  return new Promise(resolve => {
    const child = spawn(cmd, argv, { stdio: ['ignore', 'pipe', 'pipe'], ...opts });
    let stdout = '', stderr = '';
    child.stdout.on('data', d => { stdout += d; });
    child.stderr.on('data', d => { stderr += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), opts.timeoutMs ?? 20000);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, signal, stdout, stderr });
    });
  });
}

async function runCell(compiler, workRoot, c) {
  const dir = join(workRoot, c.id.replace(/[^A-Za-z0-9_.-]+/g, '_'));
  mkdirSync(dir, { recursive: true });
  try {
    return await runCellBody(compiler, workRoot, c, dir);
  } finally {
    // Each cell's compiled binary is tens of kilobytes and the full run builds thousands; keeping
    // them all until the end exhausts a per-user /tmp quota. Delete the cell directory as soon as it
    // is graded (GRAIL_COMPOSITION_KEEP=1 keeps them for inspection).
    if (process.env.GRAIL_COMPOSITION_KEEP !== '1') rmSync(dir, { recursive: true, force: true });
  }
}
async function runCellBody(compiler, workRoot, c, dir) {
  const srcPath = join(dir, 'main.grl');
  const binPath = join(dir, 'prog');
  writeFileSync(srcPath, c.source + '\n');
  if (c.extraFiles) {
    for (const [k, v] of Object.entries(c.extraFiles)) writeFileSync(join(dir, k), v);
  }
  const env = { ...process.env, GRAIL_HOME: root, SDL_AUDIODRIVER: 'dummy' };
  if (c.warmDigest) Object.assign(env, { GRAIL_JOBS: '1', GRAIL_CACHE_LOG: '1', GRAIL_CACHE_DIR: join(dir, 'cache') });
  if (c.cShim) {
    const cc = await spawnAsync('cc', ['-O2', '-c', c.cShim, '-o', 'shim.o'], { cwd: dir, env, timeoutMs: 20000 });
    if (cc.code !== 0 || cc.signal) return { ...c, status: 'FAIL_COMPILE', detail: cc.stderr.slice(0, 180) };
  }
  const modFlags = c.extraFiles ? ['--module-root', dir] : [];
  const buildRes = await spawnAsync(compiler, ['build', ...modFlags, ...c.flags, srcPath, '-o', binPath], { cwd: dir, env, timeoutMs: c.warmDigest ? 120000 : 25000 });
  const combined = `${buildRes.stderr}\n${buildRes.stdout}`.trim();
  const crash = isInternalCrash(buildRes.code, buildRes.signal, combined);
  if (crash) {
    return { ...c, status: 'FAIL_CRASH', detail: `compiler ${crash}: ${combined.slice(0, 220)}` };
  }
  if (c.expect === 'refused') {
    if (buildRes.code === 0) {
      return { ...c, status: 'FAIL_WRONG', detail: 'expected refused, but compiled cleanly' };
    }
    if (c.diagMatch && !combined.includes(c.diagMatch)) {
      return { ...c, status: 'FAIL_BAD_DIAG', detail: `missing ${c.diagMatch} in: ${combined.slice(0, 180)}` };
    }
    if (c.diagLine) {
      const first = firstError(buildRes.stdout, buildRes.stderr);
      if (first.code !== c.diagMatch || first.path !== srcPath || first.line !== c.diagLine) {
        return { ...c, status: 'FAIL_BAD_DIAG', detail: `wanted ${c.diagMatch} at main.grl:${c.diagLine}: ${combined.slice(0, 180)}` };
      }
    }
    return { ...c, status: 'PASS_REFUSED', detail: '' };
  }
  // expect === 'ok'
  if (buildRes.code !== 0) {
    const lines = combined.split('\n').filter(l => l.trim() && !l.startsWith('Compiling [') && !l.startsWith('Cached ['));
    return { ...c, status: 'FAIL_COMPILE', detail: lines.slice(0, 4).join(' | ').slice(0, 220) };
  }
  if (c.indexCheck && !kept(combined, srcPath, c.indexCheck)) {
    return { ...c, status: 'FAIL_WRONG', detail: `missing index check at ${srcPath}:${c.indexCheck.expect_line}` };
  }
  if (c.mirBodies) {
    const path = `${binPath}.s.mir`;
    const dump = existsSync(path) ? readFileSync(path, 'utf8') : '';
    const missing = c.mirBodies.filter(name => !dump.includes(`\nfn @f_4_main_${name}(`));
    if (missing.length) {
      return { ...c, status: 'FAIL_COMPILE', detail: `missing MIR bodies: ${missing.join(', ')}` };
    }
    if (/^  local \$\d+ .*: void$/m.test(dump)) {
      return { ...c, status: 'FAIL_COMPILE', detail: 'void is a return type, not a local storage type' };
    }
    if (c.checkDropOrder) {
      try {
        checkDropOrder(dump);
      } catch (e) {
        return { ...c, status: 'FAIL_COMPILE', detail: e.message.slice(0, 220) };
      }
    }
    if (c.checkReborrows) {
      try {
        const stats = auditMainReborrows(c.source, dump);
        if (stats.loads !== 6 || stats.checks !== 3 || stats.erased !== 2 || stats.merged !== 2) throw Error('missing reborrow coverage');
      } catch (e) {
        return { ...c, status: 'FAIL_COMPILE', detail: e.message.slice(0, 220) };
      }
    }
    if (c.checkLinear) {
      try {
        const stats = checkMainLinear(c.source, dump);
        if (stats.exits !== 8 || stats.moves !== 6) throw Error('missing linear coverage');
      } catch (e) {
        return { ...c, status: 'FAIL_COMPILE', detail: e.message.slice(0, 220) };
      }
    }
    if (c.checkTransfers) {
      try {
        const stats = checkMainTransfers(c.source, dump);
        if (stats.returns !== 5 || stats.calls !== 4 || stats.phis !== 4) throw Error('missing transfer coverage');
      } catch (e) {
        return { ...c, status: 'FAIL_COMPILE', detail: e.message.slice(0, 220) };
      }
    }
    if (c.checkOrigins) {
      try {
        const stats = checkMainOrigins(c.source, dump);
        if (stats.returns !== 7 || stats.calls !== 2 || stats.phis !== 4) throw Error('missing borrow origin coverage');
      } catch (e) {
        return { ...c, status: 'FAIL_COMPILE', detail: e.message.slice(0, 220) };
      }
    }
    if (c.checkChannel) {
      const definitions = dump.split('\n').filter(line => line.startsWith('fn @'));
      for (const kind of ['_recv_with$', '.impl$chan$Drop$']) {
        if (definitions.filter(line => line.includes(kind)).length !== 2) {
          return { ...c, status: 'FAIL_COMPILE', detail: `missing narrow and owned channel bodies for ${kind}` };
        }
      }
    }
    if (c.checkEdges || c.checkSelector || c.checkSites || c.checkShadow || c.checkShared || c.checkLedger || c.checkDecisions || c.checkDivisors || c.checkConverted || c.checkSized || c.checkLoopGuards || c.checkPrior || c.checkRanges || c.checkFixed || c.checkLocals || c.checkHoles) {
      try {
        const typed = readFileSync(path + '.typed', 'utf8');
        const shadow = readFileSync(path + '.shadow', 'utf8');
        const plan = readFileSync(path + '.shadow.source', 'utf8');
        const { divisors } = guardInventory(dump, shadow, typed, plan, {
          requireDivisors: true, requireSigned: true, sources: new Map([[srcPath, readFileSync(srcPath)]]),
        });
        if (c.checkEdges) checkEdges(dump, shadow);
        if (c.checkSelector) {
          const guard = name => dump.split(`fn @f_4_main_${name}(`)[1].split('\n}')[0].includes('  zero.check ');
          if (divisors.selector !== 1 || guard('lifted') || guard('short_guarded') || !guard('inline_limit') || !guard('direct')) {
            throw Error('expected a proven local selector and guarded inline and direct divisors');
          }
        }
        if (c.checkSites) checkSites(c.source, srcPath, dump);
        if (c.checkHoles) checkHoles(c.source, srcPath, dump, typed, shadow);
        if (c.checkLocals) checkLocals(c.source, srcPath, dump, typed, shadow);
        if (c.checkFixed) checkFixed(c.source, srcPath, dump, typed, shadow);
        if (c.checkDivisors) checkDivisors(c.source, srcPath, dump, typed, shadow);
        if (c.checkConverted) checkConverted(c.source, srcPath, dump, typed, shadow);
        if (c.checkSized) checkSized(c.source, srcPath, dump, typed, shadow);
        if (c.checkLoopGuards) checkLoopGuards(dump, shadow);
        if (c.checkPrior) checkPrior(dump, shadow);
        if (c.checkRanges) checkRanges(c.source, srcPath, dump, shadow);
        if (c.checkDecisions) checkDecisions(c.source, srcPath, typed, shadow);
        if (c.checkShared) checkShared(c.source, srcPath, plan, shadow);
        if (c.checkLedger) checkLedger(c.source, srcPath, plan, shadow);
        if (c.checkShadow) checkShadow(c.source, srcPath, dump, shadow);
      } catch (e) {
        return { ...c, status: 'FAIL_COMPILE', detail: e.message.slice(0, 180) };
      }
    }
  }
  if (!c.run) return { ...c, status: 'PASS_OK', detail: '' };
  const runRes = await spawnAsync(binPath, c.runArgs, { cwd: dir, env, timeoutMs: 10000 });
  if (c.expectRunFail) {
    if (runRes.code === 0 && !runRes.signal) {
      return { ...c, status: 'FAIL_WRONG', detail: 'expected non-zero/abort exit, got 0' };
    }
    return { ...c, status: 'PASS_OK', detail: '' };
  }
  if (runRes.signal || runRes.code >= 128 || runRes.code < 0) {
    return { ...c, status: 'FAIL_CRASH', detail: `runtime crash code=${runRes.code} sig=${runRes.signal} err=${runRes.stderr.trim().slice(0, 140)}` };
  }
  if (runRes.code !== 0) {
    return { ...c, status: 'FAIL_WRONG', detail: `runtime rc=${runRes.code} out=${JSON.stringify(runRes.stdout.trim())} err=${JSON.stringify(runRes.stderr.trim().slice(0, 140))}` };
  }
  if (c.stdout !== null && runRes.stdout.trim() !== c.stdout) {
    return { ...c, status: 'FAIL_WRONG', detail: `stdout mismatch: got ${JSON.stringify(runRes.stdout.trim())}, expected ${JSON.stringify(c.stdout)}` };
  }
  if (c.warmDigest) {
    const report = r => [...`${r.stdout}\n${r.stderr}`.matchAll(/^grail: cache: (\d+) hit, (\d+) miss/gm)];
    const cold = report(buildRes);
    if (cold.length !== 1 || Number(cold[0][2]) <= 0 || createHash('sha256').update(runRes.stdout).digest('hex') !== c.warmDigest) {
      return { ...c, status: 'FAIL_WRONG', detail: 'cold build did not compile or output changed' };
    }
    const fresh = join(dir, 'warm');
    const r = await spawnAsync(compiler, ['build', ...modFlags, ...c.flags, srcPath, '-o', fresh], { cwd: dir, env, timeoutMs: 120000 });
    const info = report(r);
    if (r.code !== 0 || r.signal || info.length !== 1 || Number(info[0][1]) < Object.keys(c.extraFiles).length + 1 || Number(info[0][2]) !== 0) {
      return { ...c, status: r.signal ? 'FAIL_CRASH' : 'FAIL_COMPILE', detail: `warm cache not clean: ${r.stdout.slice(0, 180)}` };
    }
    const again = await spawnAsync(fresh, [], { cwd: dir, env, timeoutMs: 10000 });
    if (again.code !== 0 || again.signal || again.stdout !== runRes.stdout) {
      return { ...c, status: again.signal ? 'FAIL_CRASH' : 'FAIL_WRONG', detail: 'execution differs on warm cache' };
    }
  }
  for (const [arg, reason] of c.trapArgs) {
    const r = await spawnAsync(binPath, [arg], { cwd: dir, env, timeoutMs: 10000 });
    // ASLR changes only the address. This probe uses an aligned base plus one.
    let line = r.stderr.split('\n')[0];
    if (reason.startsWith('address <misaligned>')) {
      line = line.replace(/^error: address (\d+) /, (text, n) =>
        BigInt(n) > 1n && BigInt(n) % 8n === 1n ? 'error: address <misaligned> ' : text);
    }
    if (r.signal !== 'SIGABRT' || r.stdout !== '' || line !== `error: ${reason}`) {
      return { ...c, status: r.signal && r.signal !== 'SIGABRT' ? 'FAIL_CRASH' : 'FAIL_WRONG',
        detail: `${arg}: expected SIGABRT: ${reason}, got ${r.signal ?? r.code}: ${r.stderr.slice(0, 140)}` };
    }
  }
  return { ...c, status: 'PASS_OK', detail: '' };
}

const compiler = process.env.GRAIL_COMPILER || buildCompiler({ progress: false });
let cells = buildTables();
// Assert every cell has a unique id and a unique sanitized working directory.
{
  const seenIds = new Set();
  const seenDirs = new Map();
  for (const c of cells) {
    if (seenIds.has(c.id)) throw new Error(`Duplicate composition cell id: ${c.id}`);
    seenIds.add(c.id);
    const dirName = c.id.replace(/[^A-Za-z0-9_.-]+/g, '_');
    if (seenDirs.has(dirName)) {
      throw new Error(`Sanitized directory collision: ${c.id} and ${seenDirs.get(dirName)} both map to ${dirName}`);
    }
    seenDirs.set(dirName, c.id);
  }
}
if (tableFilter) cells = cells.filter(c => c.table.includes(tableFilter));

if (!cells.length) throw new Error(`no composition cells selected: ${tableFilter}`);

const workRoot = join(tmpdir(), `grail-comp-${process.pid}`);
mkdirSync(workRoot, { recursive: true });
const t0 = Date.now();
const results = new Array(cells.length);
let cursor = 0;
async function worker() {
  while (true) {
    const idx = cursor++;
    if (idx >= cells.length) return;
    results[idx] = await runCell(compiler, workRoot, cells[idx]);
  }
}
await Promise.all(Array.from({ length: Math.min(jobs, cells.length) }, () => worker()));
rmSync(workRoot, { recursive: true, force: true });
const elapsedS = ((Date.now() - t0) / 1000).toFixed(1);

// Summarize per table
const byTable = new Map();
for (const r of results) {
  if (!byTable.has(r.table)) byTable.set(r.table, { total: 0, pass: 0, compile: 0, wrong: 0, badDiag: 0, crash: 0 });
  const s = byTable.get(r.table);
  s.total++;
  if (r.status === 'PASS_OK' || r.status === 'PASS_REFUSED') s.pass++;
  else if (r.status === 'FAIL_COMPILE') s.compile++;
  else if (r.status === 'FAIL_WRONG') s.wrong++;
  else if (r.status === 'FAIL_BAD_DIAG') s.badDiag++;
  else if (r.status === 'FAIL_CRASH') s.crash++;
}

let totalPass = 0, totalFail = 0, totalCrash = 0;
console.log(`composition-matrix (${results.length} cells, ${byTable.size} tables, ${elapsedS}s):`);
for (const [t, s] of byTable) {
  const f = s.total - s.pass;
  totalPass += s.pass; totalFail += f; totalCrash += s.crash;
  console.log(`  ${t.padEnd(36)} pass=${String(s.pass).padStart(3)}/${String(s.total).padEnd(3)} fail=${String(f).padStart(3)} (compile=${s.compile} wrong=${s.wrong} diag=${s.badDiag} CRASH=${s.crash})`);
}
function crashCauseKey(detail) {
  const mLoc = detail.match(/compiler\/[a-z_]+\.grl:\d+:\d+/);
  if (mLoc) return `compiler_ice:${mLoc[0]}`;
  const mSig = detail.match(/runtime crash code=(-?\d+) sig=(\S+)/);
  if (mSig) return `runtime_crash:code=${mSig[1]},sig=${mSig[2]}`;
  return detail.slice(0, 80);
}
const crashCauses = new Map();
for (const r of results) {
  if (r.status === 'FAIL_CRASH') {
    const k = crashCauseKey(r.detail);
    crashCauses.set(k, (crashCauses.get(k) ?? 0) + 1);
  }
}
console.log(`TOTAL: pass=${totalPass}/${results.length} fail=${totalFail} (CRASH/ICE=${totalCrash}, distinct_causes=${crashCauses.size})`);
for (const [cause, count] of crashCauses) {
  console.log(`  crash cause (${count} cells): ${cause}`);
}

const failing = results
  .filter(r => r.status !== 'PASS_OK' && r.status !== 'PASS_REFUSED')
  .map(r => ({ id: r.id, table: r.table, name: r.name, expect: r.expect, status: r.status, reason: r.reason, detail: r.detail }));

if (writeBaseline) {
  const payload = {
    generatedAt: new Date().toISOString(),
    total: results.length,
    tables: Object.fromEntries(byTable),
    pass: totalPass,
    fail: totalFail,
    crash: totalCrash,
    distinctCrashCauses: Object.fromEntries(crashCauses),
    failing,
  };
  writeFileSync(writeBaseline, JSON.stringify(payload, null, 2) + '\n');
  console.log(`Wrote baseline to ${writeBaseline} (${failing.length} failing cells)`);
}

if (strictMode && (totalFail > 0 || totalCrash > 0)) {
  for (const f of failing.slice(0, 30)) {
    console.error(`  [${f.status}] ${f.id}: ${f.detail}`);
  }
  process.exit(1);
}
if (!writeBaseline && totalCrash > 0) {
  console.error(`UNCONDITIONAL FAILURE: ${totalCrash} crash/ICE cells detected!`);
  for (const f of failing.filter(x => x.status === 'FAIL_CRASH')) {
    console.error(`  [CRASH] ${f.id}: ${f.detail}`);
  }
  process.exit(2);
}
