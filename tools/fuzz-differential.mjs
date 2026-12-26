#!/usr/bin/env bun
// Differential program generator v1 (docs/design/design-completion.md, Phase 1 / Confidence).
//
// Two halves:
//   1. Valid random feature-mixing programs checked differentially across:
//        - `grail check`
//        - Native dev build (`grail build`) — cold cache & warm cache
//        - LLVM release build (`grail build --release`)
//        - Memory-checking interpreter (`grail run --check`)
//        - Cross-module `.iface` separate compilation (for 2-module programs)
//      Every mode must exit 0 and produce byte-for-byte identical stdout.
//   2. Same-family programs with one deliberate break across 6 classes:
//        `type`, `size`, `effect`, `borrow`, `must_use`, `visibility`
//      Every mutated program must be refused (exit != 0), never ICE/crash,
//      and carry a diagnostic error code (`error[E...]`).

import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { buildCompiler, hostTarget } from './native.mjs';

function parseArgs(argv) {
  const opts = {
    seed: 20261222,
    count: 200,
    invalid: 200,
    jobs: Math.max(1, Number(process.env.GRAIL_JOBS || 16)),
    modes: 'all', // 'all' | 'fast'
    grail: null,
    only: null, // 'valid:N' | 'invalid:N'
    keepFailures: null,
    jsonOut: null,
    requireCode: true,
    batch: 1,
    startIndex: 0,
    progress: 0,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--seed') opts.seed = Number(argv[++i]);
    else if (a === '--count') opts.count = Number(argv[++i]);
    else if (a === '--invalid') opts.invalid = Number(argv[++i]);
    else if (a === '--jobs') opts.jobs = Math.max(1, Number(argv[++i]));
    else if (a === '--modes') opts.modes = argv[++i];
    else if (a === '--grail') opts.grail = resolve(argv[++i]);
    else if (a === '--only') opts.only = argv[++i];
    else if (a === '--keep-failures') opts.keepFailures = resolve(argv[++i]);
    else if (a === '--json') opts.jsonOut = resolve(argv[++i]);
    else if (a === '--no-require-code') opts.requireCode = false;
    else if (a === '--batch') opts.batch = Math.max(1, Number(argv[++i]));
    else if (a === '--start-index') opts.startIndex = Math.max(0, Number(argv[++i]));
    else if (a === '--progress') opts.progress = Math.max(0, Number(argv[++i]));
    else {
      console.error(`unknown argument: ${a}`);
      process.exit(2);
    }
  }
  return opts;
}

// Deterministic 32-bit PRNG (Mulberry32) keyed per (seed, salt, index).
function makeRng(seed, salt, index) {
  let a = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35) ^ Math.imul(index + 1, 0x27d4eb2d)) >>> 0;
  return {
    u32() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0);
    },
    int(lo, hi) {
      return lo + (this.u32() % (hi - lo + 1));
    },
    pick(arr) {
      return arr[this.u32() % arr.length];
    },
    bool(p = 0.5) {
      return (this.u32() / 0x100000000) < p;
    },
  };
}

function runCmd(cmd, args, { cwd, env, timeout = 45_000 } = {}) {
  return new Promise(resolvePromise => {
    const child = spawn(cmd, args, {
      cwd,
      env: { ...process.env, SDL_AUDIODRIVER: 'dummy', ...(env || {}) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let killed = false;
    const timer = setTimeout(() => {
      killed = true;
      child.kill('SIGKILL');
    }, timeout);
    child.stdout.on('data', chunk => { stdout += chunk.toString('utf8'); });
    child.stderr.on('data', chunk => { stderr += chunk.toString('utf8'); });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      resolvePromise({ code: code ?? -1, signal: signal || null, timedOut: killed, stdout, stderr });
    });
    child.on('error', err => {
      clearTimeout(timer);
      resolvePromise({ code: -1, signal: 'ERR', timedOut: false, stdout, stderr: String(err) });
    });
  });
}

function isCrash(res) {
  if (res.timedOut) return true;
  if (res.signal) return true;
  if (res.code < 0 || res.code >= 128) return true;
  const out = `${res.stdout}\n${res.stderr}`;
  return /runtime abort|assertion failed|Segmentation fault|SIGSEGV|SIGABRT|SIGBUS|SIGFPE|internal compiler error/i.test(out);
}

// ---------------------------------------------------------------------------
// Half 1: Valid feature-mixing program generators
// ---------------------------------------------------------------------------

function genArithmeticNarrowFloat(rng, multiMod) {
  const u8a = rng.int(1, 100);
  const u8b = rng.int(1, 100);
  const i8a = rng.int(-40, 40);
  const i8b = rng.int(-40, 40);
  const i16a = rng.int(-500, 500);
  const i16b = rng.int(1, 50);
  const i32a = rng.int(-10000, 10000);
  const i32b = rng.int(1, 97);
  const u64a = rng.int(10, 50000);
  const u64b = rng.int(1, 997);
  const f32a = (rng.int(-50, 50) / 4).toFixed(2);
  const f32b = (rng.int(1, 40) / 4).toFixed(2);
  const f64a = (rng.int(-100, 100) / 8).toFixed(3);
  const f64b = (rng.int(1, 80) / 8).toFixed(3);
  const useWrap = rng.bool();

  const helper = `module helper;
use order;

$copy $derive(Eq, Ord)
pub struct Metric {
    pub tag: u8,
    pub score: f64,
    pub delta: i16,
    pub flag: bool,
}

pub const LABEL: &str = "m_${rng.int(1, 99)}";

$no_alloc $no_panic
pub fn mix_u8(a: u8, b: u8) -> u8 {
    ${useWrap ? 'a.wrap_add(b).wrap_sub(a & b)' : 'a.wrap_add(b) ^ (a & b)'}
}

$no_alloc
pub fn mix_u8_chk(a: u8, b: u8) -> u8 {
    ((a.u64() + b.u64()) % 251).u8()
}

$no_alloc
pub fn mix_i32(a: i32, b: i32) -> i32 {
    q := a / b;
    r := a % b;
    q.wrap_mul(b).wrap_add(r)
}

$no_alloc
pub fn f32_step(x: f32, y: f32) -> i32 {
    z := (x * 2.0 + y) - y;
    if z > x { 1 } else if z < x { -1 } else { 0 }
}
`;

  const main = `${multiMod ? 'use helper;\n' : ''}use order;

${multiMod ? '' : helper.replace(/^module helper;\nuse order;\n/, '')}
fn main() {
    a8: u8 = ${u8a};
    b8: u8 = ${u8b};
    s8: i8 = ${i8a};
    t8: i8 = ${i8b};
    a16: i16 = ${i16a};
    b16: i16 = ${i16b};
    a32: i32 = ${i32a};
    b32: i32 = ${i32b};
    a64: u64 = ${u64a};
    b64: u64 = ${u64b};
    x32: f32 = ${f32a};
    y32: f32 = ${f32b};
    x64: f64 = ${f64a};
    y64: f64 = ${f64b};
    m1 := ${multiMod ? 'helper::' : ''}Metric { tag: ${multiMod ? 'helper::' : ''}mix_u8(a8, b8) ^ ${multiMod ? 'helper::' : ''}mix_u8_chk(a8, b8), score: x64 + y64, delta: a16 / b16, flag: s8 < t8 };
    m2 := ${multiMod ? 'helper::' : ''}Metric { tag: m1.tag, score: x64, delta: a16 % b16, flag: s8 >= t8 };
    r32 := ${multiMod ? 'helper::' : ''}mix_i32(a32, b32);
    fs := ${multiMod ? 'helper::' : ''}f32_step(x32, y32);
    c := a64.clamp(50, 20000);
    o1 := order::Ord::less(&m1, &m2);
    o2 := order::Ord::less(&m2, &m1);
    eq := m1 == m2;
    println(f"{${multiMod ? 'helper::' : ''}LABEL}:{m1.tag}:{r32}:{fs}:{c}:{a64 / b64}:{a64 % b64}:{o1}:{o2}:{eq}:{s8.wrap_add(t8)}");
}
`;
  return {
    family: 'arith_narrow_float_ord',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genEnumsResultsMatch(rng, multiMod) {
  const n = rng.int(3, 9);
  const seedVal = rng.int(1, 50);
  const errCode = rng.int(1, 9);
  const okVal = rng.int(10, 99);

  const helper = `module helper;

$copy $derive(Eq)
pub enum Kind: u8 {
    Alpha = 1,
    Beta = 2,
    Gamma = 3,
}

pub enum Msg {
    None,
    Num(u64),
    Text(string),
    Pair((u64, i32)),
}

$copy
pub struct Bad {
    pub code: u8,
}

pub fn step(i: u64) -> Bad!u64 {
    if i % 3 == 0 {
        return Err(Bad { code: ((i % 7) + ${errCode}).u8() });
    }
    Ok(i * 10 + ${okVal})
}

pub fn make_msg(i: u64) -> Msg {
    r := i % 4;
    if r == 0 {
        return .None;
    }
    if r == 1 {
        return Msg::Num(i + ${seedVal});
    }
    if r == 2 {
        return Msg::Text(f"t{i}");
    }
    Msg::Pair((i, (i.i32() - 4)))
}
`;

  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn score_msg(m: ${p}Msg) -> u64 {
    match m {
        ${p}Msg::None => 1,
        ${p}Msg::Num(v) => v + 2,
        ${p}Msg::Text(s) => s.len() + 3,
        ${p}Msg::Pair(pr) => pr.0 + (if pr.1 < 0 { (0 - pr.1).u64() } else { pr.1.u64() }) + 4,
    }
}

fn chain(i: u64) -> ${p}Bad!u64 {
    v := ${p}step(i)?;
    Ok(v + 5)
}

fn main() {
    mut acc: u64 = 0;
    mut errs: u64 = 0;
    for i in 0..${n} {
        acc += score_msg(${p}make_msg(i));
        match chain(i) {
            Ok(v) => { acc += v; },
            Err(e) => { errs += e.code.u64(); },
        }
        k := if i % 3 == 0 { ${p}Kind::Alpha } else if i % 3 == 1 { ${p}Kind::Beta } else { ${p}Kind::Gamma };
        acc += k.u8().u64();
    }
    println(f"{acc}:{errs}");
}
`;
  return {
    family: 'enums_results_match',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genGenericsClosuresCaptures(rng, multiMod) {
  const k1 = rng.int(1, 30);
  const k2 = rng.int(-20, 20);
  const lim = rng.int(3, 8);
  const arrN = rng.pick([3, 4, 5]);
  const arrElems = Array.from({ length: arrN }, () => rng.int(1, 25)).join(', ');

  const helper = `module helper;

pub struct Wrap<T> {
    pub val: T,
}

pub fn id<T>(x: T) -> T { x }

pub fn apply<T>(x: T, f: Fn(T) -> T) -> T {
    f(x)
}

pub fn apply_gen<T, F: Fn(T) -> T>(x: T, f: F) -> T {
    f(x)
}

pub fn sum_arr<@N: u64>(a: [N]u64) -> u64 {
    mut s: u64 = 0;
    for i in 0..N {
        s += a[i];
    }
    s
}

pub fn make_adder(k: u64) -> u64!(Box<Fn<Owned>(u64) -> u64>) {
    if k == 0 {
        return Err(99);
    }
    Box::new([copy k] |x: u64| x + k)
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn main() {
    y8: u8 = ${p}id(${rng.int(1, 200)});
    y32: f32 = ${p}apply_gen(1.5, |q| q + 0.5);
    ys: &str = ${p}apply("hello", |s| s);
    w := ${p}Wrap { val: ${k1} };
    wval := w.val;
    base: i64 = ${k2};
    outer := [copy wval, copy base] |n: u64| {
        inner := [copy wval, copy n] |m: u64| m + n + wval;
        inner(3) + (if base < 0 { (0 - base).u64() } else { base.u64() })
    };
    mut total: u64 = 0;
    for i in 0..${lim} {
        total += outer(i);
    }
    arr: [${arrN}]u64 = [${arrElems}];
    sa := ${p}sum_arr(arr);
    mut fsum: u64 = 0;
    match ${p}make_adder(${k1}) {
        Ok(f) => { fsum = f(10) + f(20); },
        Err(e) => { fsum = e; },
    }
    println(f"{y8}:{y32 > 1.5}:{ys}:{total}:{sa}:{fsum}");
}
`;
  return {
    family: 'generics_closures_captures',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genContainersBorrowsDyn(rng, multiMod) {
  const n = rng.int(3, 7);
  const v1 = rng.int(1, 50);
  const v2 = rng.int(51, 100);
  const v3 = rng.int(101, 150);

  const helper = `module helper;

pub interface Measure {
    fn val(&self) -> u64;
}

pub struct BoxA {
    pub x: u64,
}

pub struct BoxB {
    pub x: u64,
    pub y: u64,
}

impl Measure for BoxA {
    fn val(&self) -> u64 { self.x }
}

impl Measure for BoxB {
    fn val(&self) -> u64 { self.x + self.y }
}

pub struct View<a> {
    pub p: &a u64,
}

pub fn pick<a>(a: &a u64, b: &a u64, first: bool) -> &a u64 {
    if first { a } else { b }
}

pub fn opt_dyn<a>(flag: bool, r: &a dyn Measure) -> (&a dyn Measure)? {
    if flag { Some(r) } else { None }
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\nuse helper::Measure;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn main() {
    a := ${v1};
    b := ${v2};
    c := ${v3};
    mut refs := []&u64();
    refs.push(&a);
    refs.push(&b);
    refs.push(&c);
    mut sum_ref: u64 = 0;
    for r in refs {
        sum_ref += r.*;
    }
    chosen := ${p}pick(&a, &b, ${(v1 % 2) === 0 ? 'true' : 'false'});
    vw := ${p}View { p: chosen };
    read_vw := || vw.p.*;

    ba := ${p}BoxA { x: ${v1} };
    bb := ${p}BoxB { x: ${v2}, y: ${n} };
    mut dyn_refs := []&dyn ${p}Measure();
    dyn_refs.push(&ba);
    dyn_refs.push(&bb);
    mut dsum: u64 = 0;
    for dr in dyn_refs {
        dsum += dr.val();
    }
    od := match ${p}opt_dyn(true, &bb) {
        Some(r) => r.val(),
        None => 0,
    };

    mut m: [string: Box<dyn ${p}Measure>] = [:];
    m.insert("a".to_string(), Box::new(${p}BoxA { x: ${v1} }));
    m.insert("b".to_string(), Box::new(${p}BoxB { x: ${v2}, y: 7 }));
    m.insert("a".to_string(), Box::new(${p}BoxA { x: ${v3} }));
    mut msum: u64 = 0;
    for k, v in &m {
        msum += k.len() + v.val();
    }
    println(f"{sum_ref}:{read_vw()}:{dsum}:{od}:{msum}:{m.len()}");
}
`;
  return {
    family: 'containers_borrows_dyn',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genEffectsSyncDefer(rng, multiMod) {
  const initVal = rng.int(1, 50);
  const addVal = rng.int(1, 20);
  const failFlag = rng.bool();

  const helper = `module helper;
use sync;

$no_suspend
pub fn bump_try(m: &Mutex<u64>, delta: u64) -> u64 {
    match m.try_lock(|g| {
        g.* += delta;
        g.*
    }) {
        Some(v) => v,
        None => 0,
    }
}

$no_alloc
pub fn clamped(x: u64, lo: u64, hi: u64) -> u64 {
    x.clamp(lo, hi)
}

pub fn run_with_eff<$E = $no_suspend>(x: u64, f: $E Fn(u64) -> u64) -> u64 {
    f(x)
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use sync;

${multiMod ? '' : helper.replace(/^module helper;\nuse sync;\n/, '')}
fn work(flag: bool, log: &mut []u64) -> u64!u64 {
    defer { log.push(99); }
    errdefer { log.push(77); }
    log.push(1);
    if flag {
        return Err(42);
    }
    log.push(2);
    Ok(10)
}

fn main() {
    m := Mutex::new(${initVal});
    v1 := ${p}bump_try(&m, ${addVal});
    v2 := ${p}clamped(v1, 10, 60);
    v3 := ${p}run_with_eff(v2, |z| z + 3);
    mut log := []u64();
    mut res: u64 = 0;
    match work(${failFlag ? 'true' : 'false'}, &mut log) {
        Ok(x) => { res = x; },
        Err(e) => { res = e; },
    }
    mut lsum: u64 = 0;
    for x in &log {
        lsum = lsum * 100 + x.*;
    }
    println(f"{v1}:{v2}:{v3}:{res}:{lsum}");
}
`;
  return {
    family: 'effects_sync_defer',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genStringsIterDerive(rng, multiMod) {
  const words = ['alpha', 'beta', 'gamma', 'delta', 'omega'];
  const w1 = rng.pick(words);
  const w2 = rng.pick(words);
  const n = rng.int(2, 6);

  const helper = `module helper;
use clone;

$derive(Clone)
pub struct Rec {
    pub name: string,
    pub vals: []u64,
}

pub fn make_rec(tag: &str, count: u64) -> Rec {
    mut v := []u64();
    for i in 0..count {
        v.push((i + 1) * 3);
    }
    Rec { name: tag.to_string(), vals: v }
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use clone;
use iter;

${multiMod ? '' : helper.replace(/^module helper;\nuse clone;\n/, '')}
fn main() {
    r1 := ${p}make_rec("${w1}", ${n});
    mut r2 := r1.clone();
    eq1 := r1.vals.len() == r2.vals.len();
    r2.vals.push(99);
    eq2 := r1.vals.len() == r2.vals.len();
    mut s := "${w1}".to_string();
    s.append("_");
    s.append("${w2}");
    mut tot: u64 = 0;
    for x in r2.vals.into_iter() {
        tot += x;
    }
    println(f"{eq1}:{eq2}:{s}:{s.len()}:{tot}:{r1.name}");
}
`;
  return {
    family: 'strings_iter_derive',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genNestedWrappersComptime(rng, multiMod) {
  const k = rng.int(2, 30);
  const flag = rng.bool();
  const helper = `module helper;

pub const BASE: u64 = ${k};
pub const TAG: &str = "ct_${k}";

$copy
pub struct ECode {
    pub n: u8,
}

pub fn wrap_opt_res(x: u64, ok: bool) -> (ECode!u64)? {
    if x == 0 {
        return None;
    }
    if !ok {
        return Some(Err(ECode { n: (x % 9 + 1).u8() }));
    }
    Some(Ok(x + BASE))
}

pub fn wrap_res_opt(x: u64, ok: bool) -> ECode!(u64?) {
    if !ok {
        return Err(ECode { n: 7 });
    }
    if x % 2 == 0 {
        return Ok(Some(x * 3));
    }
    Ok(None)
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn ct_val<@N: u64>() -> u64 {
    @assert(N > 0, "N positive");
    @if N > 10 {
        return N * 2;
    } else {
        return N + 10;
    }
}

fn main() {
    a := ct_val<${k}>();
    mut r1: u64 = 0;
    match ${p}wrap_opt_res(${k}, ${flag ? 'true' : 'false'}) {
        Some(res) => {
            match res {
                Ok(v) => { r1 = v; },
                Err(e) => { r1 = e.n.u64() * 100; },
            }
        },
        None => { r1 = 999; },
    }
    mut r2: u64 = 0;
    match ${p}wrap_res_opt(${k}, ${flag ? 'true' : 'false'}) {
        Ok(opt) => {
            match opt {
                Some(v) => { r2 = v; },
                None => { r2 = 55; },
            }
        },
        Err(e) => { r2 = e.n.u64() * 10; },
    }
    mut strs := []&str();
    strs.push(${p}TAG);
    strs.push("end");
    mut slen: u64 = 0;
    for s in strs {
        slen += s.len();
    }
    println(f"{${p}TAG}:{a}:{r1}:{r2}:{slen}");
}
`;
  return {
    family: 'nested_wrappers_comptime',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genLinearScopeMutex(rng, multiMod) {
  const a = rng.int(1, 40);
  const b = rng.int(1, 40);
  const helper = `module helper;

pub $linear struct Ticket {
    pub val: u64,
}

pub fn open_ticket(v: u64) -> Ticket {
    Ticket { val: v }
}

pub fn close_ticket(t: Ticket) -> u64 {
    { val } := t;
    val * 2
}

pub fn pass_linear<$linear T>(x: T) -> T {
    x
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use sync;

${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn main() {
    m := Mutex::new(0);
    task_scope(|sc| {
        h1 := sc.spawn([&m] || {
            t := ${p}pass_linear(${p}open_ticket(${a}));
            v := ${p}close_ticket(t);
            m.lock(|g| { g.* += v; });
        });
        h2 := sc.spawn([&m] || {
            t := ${p}open_ticket(${b});
            v := ${p}close_ticket(t);
            m.lock(|g| { g.* += v; });
        });
        h1.join();
        h2.join();
    });
    total := m.lock(|g| g.*);
    println(f"{total}");
}
`;
  return {
    family: 'linear_scope_mutex',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}


function genPhase2SurfaceMix(rng, multiMod) {
  const a = rng.int(2, 5);
  const exp = rng.int(2, 4);
  const delta = rng.int(1, 20);
  const ch = rng.pick(['a', 'k', 'z', 'M']);
  const helper = `module helper;
use mem;

$derive(Error) pub struct ZeroErr {
    pub code: u64,
}

$copy pub struct Cfg {
    pub base: u64,
    pub step: u64,
    pub tag: char,
}

pub(package) fn tweak(c: Cfg, d: u64) -> Cfg {
    Cfg { base: c.base + d, ..c }
}

pub fn swap_val(slot: &mut u64, next: u64) -> u64 {
    mem::replace(slot, next)
}

pub fn fallible_pow(x: u64, e: u32) -> !u64 {
    if x == 0 {
        return ZeroErr { code: 1 };
    }
    x.pow(e)
}

$no_alloc pub fn report_tag(c: char, n: u64) {
    println(f"tag={c} n={n}");
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : 'use mem;\n'}
${multiMod ? '' : helper.replace(/^module helper;\nuse mem;\n/, '')}
fn main() {
    c0 := ${p}Cfg { base: ${a}, step: ${delta}, tag: '${ch}' };
    c1 := ${p}tweak(c0, ${delta});
    mut cur := c1.base;
    old := ${p}swap_val(&mut cur, cur + 3);
    // S15 importless stdlib methods: trim, sort, iter/map/fold, to_vec/to_text_lossy, unwrap_or_default
    trimmed := "  grail  ".trim().to_string();
    cloned := trimmed.clone();
    mut nums := []u64[old, cur, c0.step];
    nums.sort();
    folded := nums.iter().map(|x| x + 1).fold(0u64, |acc, x| acc + x);
    lossy := b"ok".to_vec().to_text_lossy();
    opt: u64? = None;
    pw := ${p}fallible_pow(${a}, ${exp}).expect("nonzero");
    ${p}report_tag(c1.tag, pw + folded + opt.unwrap_or_default() + cloned.len() + lossy.len());
}
`;
  return {
    family: 'phase2_surface_mix',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase2BoxedCallablesAndSlices(rng, multiMod) {
  const k1 = rng.int(1, 30);
  const k2 = rng.int(1, 30);
  const scale = rng.int(2, 5);
  const helper = `module helper;

pub interface Meter {
    fn score(&self) -> u64;
}

pub struct Gauge {
    pub raw: u64,
}

impl Meter for Gauge {
    fn score(&self) -> u64 {
        self.raw * ${scale}
    }
}

$no_alloc $no_block pub fn apply_slice(xs: &mut [u64], f: $no_alloc $no_block Fn<drop($no_alloc $no_block)>(u64) -> u64) -> u64 {
    mut s := 0u64;
    for i in xs.len() {
        xs[i] = f(xs[i]);
        s += xs[i];
    }
    s
}

pub fn make_adder(bias: u64) -> Box<Fn<Owned>(u64) -> u64> {
    Box::new([copy bias] |x: u64| -> u64 x + bias)
}

pub fn box_meter(v: u64) -> Box<dyn Meter> {
    Box::new(Gauge { raw: v })
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn main() {
    mut data := []u64[${k1}, ${k2}, ${k1 + k2}];
    total := ${p}apply_slice(&mut data, |x| x + 2);
    adder := ${p}make_adder(${k1});
    m := ${p}box_meter(${k2});
    b := Box::new(total);
    ans := adder(b.*) + m.score() + data[0];
    println(f"{ans}");
}
`;
  return {
    family: 'phase2_boxed_slices',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase3EnumFromAtomicDerive(rng, multiMod) {
  const a0 = rng.int(0, 20);
  const a1 = a0 + rng.int(1, 30);
  const a2 = a1 + rng.int(1, 50);
  const missU8 = a2 + 1;
  const n0 = -rng.int(10, 100);
  const n1 = rng.int(1, 50);
  const n2 = n1 + rng.int(1, 60);
  const missI8 = n0 - 1;
  const pickOrd = rng.int(0, 2);
  const helper = `module helper;

$derive(Eq, Ord, Hash, Clone, Debug)
pub enum Code: u8 { A = ${a0}, B = ${a1}, C = ${a2} }

$derive(Eq, Ord, Debug)
pub enum Delta: i8 { Lo = ${n0}, Mid = ${n1}, Hi = ${n2} }

$derive(Eq, Ord, Hash, Clone, Debug)
pub enum Stage { Init, Active, Done }

pub struct StateCell {
    pub code: Atomic<Code>,
    pub delta: Atomic<Delta>,
    pub stage: Atomic<Stage>,
}

pub fn make_cell() -> StateCell {
    StateCell {
        code: Atomic::new(Code::A),
        delta: Atomic::new(Delta::Lo),
        stage: Atomic::new(Stage::Init),
    }
}

pub fn id_u8(x: u8) -> u8 { x }
pub fn id_i8(x: i8) -> i8 { x }
pub fn id_u64(x: u64) -> u64 { x }

pub fn step_cell(s: &StateCell, next_c: Code, next_d: Delta, next_st: Stage) -> u64 {
    prev_c := s.code.swap_acqrel(next_c);
    s.delta.store_release(next_d);
    got_d := s.delta.load_acquire();
    prev_st := s.stage.compare_exchange_acqrel(Stage::Init, next_st);
    ok_weak := s.stage.compare_exchange_weak(next_st, Stage::Done);
    mut acc := prev_c.u8().u64() + s.code.load().u8().u64();
    if got_d == next_d { acc += 10; }
    if prev_st == Stage::Init { acc += 20; }
    if ok_weak { acc += 40; }
    acc
}

$no_alloc $no_panic
pub fn decode_code_no_alloc(x: u8) -> u8 {
    c := Code::from_u8(x) ?? return 0;
    c.u8()
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn main() {
    c_hit := ${p}Code::from_u8(${p}id_u8(${a2}));
    c_miss := ${p}Code::from_u8(${p}id_u8(${missU8}));
    d_hit := ${p}Delta::from_i8(${p}id_i8(${n0}));
    d_miss := ${p}Delta::from_i8(${p}id_i8(${missI8}));
    s_hit := ${p}Stage::from_u64(${p}id_u64(${pickOrd}));
    s_miss := ${p}Stage::from_u64(${p}id_u64(9));
    mut score := 0u64;
    if c_hit == Some(${p}Code::C) { score += 1; }
    if c_miss == None { score += 2; }
    if d_hit == Some(${p}Delta::Lo) { score += 4; }
    if d_miss == None { score += 8; }
    if s_hit != None { score += 16; }
    if s_miss == None { score += 32; }
    if ${p}Code::A < ${p}Code::C { score += 64; }
    if ${p}Delta::Lo < ${p}Delta::Hi { score += 128; }
    if ${p}Stage::Init < ${p}Stage::Done { score += 256; }
    mut tbl := [${p}Code: u64]();
    tbl.insert(${p}Code::A, ${a0 + 1});
    tbl.insert(${p}Code::C.clone(), ${a2 + 1});
    v := (tbl.get(&${p}Code::C) ?? &0).*;
    cell := ${p}make_cell();
    stepped := ${p}step_cell(&cell, ${p}Code::C, ${p}Delta::Hi, ${p}Stage::Active);
    fin := cell.stage.load();
    mut fin_n := 0u64;
    if fin == ${p}Stage::Done { fin_n = 7; }
    arr_c: [3]${p}Code = [${p}Code::A, ${p}Code::B, ${p}Code::C];
    arr_d: [3]${p}Delta = [${p}Delta::Lo, ${p}Delta::Mid, ${p}Delta::Hi];
    if arr_c[1] == ${p}Code::B && arr_d[0] < arr_d[2] { score += 512; }
    na := ${p}decode_code_no_alloc(${a1}) + ${p}decode_code_no_alloc(${missU8});
    println(f"{score}:{v}:{stepped}:{fin_n}:{na}:{${p}Code::B}:{${p}Delta::Mid}:{${p}Stage::Active}");
}
`;
  return {
    family: 'phase3_enum_from_atomic_derive',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase3MultiPayloadStructVariants(rng, multiMod) {
  const x1 = rng.int(1, 40);
  const y1 = rng.int(1, 40);
  const a1 = rng.int(1, 50);
  const b1 = rng.int(1, 50);
  const tag1 = rng.int(1, 9);
  const helper = `module helper;

$derive(Eq, Ord, Hash, Clone, Debug)
pub enum Action {
    Quit,
    Span(u64, u64),
    Move { x: u64, y: u64, tag: u8 },
}

$no_alloc $no_panic
pub fn score_action(a: Action) -> u64 {
    match a {
        .Quit => 0,
        .Span(lo, hi) => if hi > lo { hi } else { lo },
        .Move { tag: 0, .. } => 1,
        .Move { y, x, .. } => if x > y { x } else { y },
    }
}

pub fn describe_pair(a: &Action, b: &Action) -> u64 {
    mut s := 0u64;
    ca := a.clone();
    cb := b.clone();
    if ca == cb { s += 1; }
    if ca < cb { s += 2; }
    c := b.clone();
    if c == cb { s += 4; }
    s + f"{a}:{b}".len()
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn main() {
    a1 := ${p}Action::Span(${a1}, ${b1});
    a2 := ${p}Action::Move { tag: ${tag1}, y: ${y1}, x: ${x1} };
    a3 := ${p}Action::Quit;
    mut tbl := [${p}Action: u64]();
    tbl.insert(a1.clone(), 11);
    tbl.insert(a2.clone(), 22);
    hv := (tbl.get(&a2) ?? &0).*;
    d := ${p}describe_pair(&a1, &a2);
    s1 := ${p}score_action(a1);
    s2 := ${p}score_action(a2);
    s3 := ${p}score_action(a3);
    println(f"{s1}:{s2}:{s3}:{hv}:{d}");
}
`;
  return {
    family: 'phase3_multi_struct_variants',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase3UnifiedPatternsS16(rng, multiMod) {
  const cut = rng.int(10, 60);
  const v0 = rng.int(1, 20);
  const v1 = rng.int(1, 20);
  const v2 = rng.int(1, 20);
  const v3 = rng.int(1, 20);
  const flag = rng.bool(0.5);
  const helper = `module helper;

pub struct Pt { pub x: u64, pub y: u64 }

pub enum Dual {
    Left(string, u64),
    Right(u64, string),
}

pub fn sum_pair((a, b): (u64, u64)) -> u64 { a + b }

pub fn sum_pt(Pt { x, y }: Pt) -> u64 { x * 3 + y }

pub fn classify_range(n: i64) -> u64 {
    match n {
        ..0 => 1,
        0 => 2,
        1..${cut} => 3,
        ${cut}.. => 4,
    }
}

pub fn peel_slice(mut xs: &[u64]) -> u64 {
    mut acc := 0u64;
    while [head, ..rest] := xs {
        acc += head;
        xs = rest;
    }
    acc
}

pub fn slice_edges(xs: &[u64]) -> u64 {
    match xs {
        [] => 0,
        [only] => only * 10,
        [first, ..mid, last] as all => first + last + mid.len() * 100 + all.len(),
    }
}

pub fn merge_dual(d: Dual) -> u64 {
    match d {
        .Left(s, n) | .Right(n, s) => s.len() + n,
    }
}

pub fn guard_and_unbraced(o: (string, u64)?, lim: u64) -> u64 {
    Some((s, n)) := o else { return 999; };
    match (s, n) {
        (t, k) if k > lim => return t.len() + k + 50,
        (t, k) => t.len() + k,
    }
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn main() {
    p1 := ${p}sum_pair((${v0}, ${v1})) + ${p}sum_pt(${p}Pt { x: ${v2}, y: ${v3} });
    pts := []${p}Pt[${p}Pt { x: ${v0}, y: ${v1} }, ${p}Pt { x: ${v2}, y: ${v3} }];
    mut ps := 0u64;
    for ${p}Pt { x, y } in pts { ps += x + y; }
    rg := ${p}classify_range(-5) * 1000 + ${p}classify_range(0) * 100 + ${p}classify_range(${cut - 1}) * 10 + ${p}classify_range(${cut + 5});
    nums := []u64[${v0}, ${v1}, ${v2}, ${v3}];
    sl := ${p}peel_slice(&nums) + ${p}slice_edges(&nums);
    du := ${p}merge_dual(${p}Dual::Left("abc".to_string(), ${v0})) + ${p}merge_dual(${p}Dual::Right(${v1}, "de".to_string()));
    g1 := ${p}guard_and_unbraced(Some(("hello".to_string(), ${cut + 5})), ${cut});
    g2 := ${p}guard_and_unbraced(Some(("hi".to_string(), 2)), ${cut});
    g3 := ${p}guard_and_unbraced(None, ${cut});
    mut lsum := 0u64;
    for i in 0u64..6 {
        step := match i {
            1 => continue,
            4 => break,
            k => k * 5,
        };
        lsum += step;
    }
    tup := match (${flag ? 'true' : 'false'}, ${v0}u64) {
        (true, x) as whole => x + (if whole.0 { 1 } else { 0 }),
        (false, x) => x + 10,
    };
    println(f"{p1}:{ps}:{rg}:{sl}:{du}:{g1}:{g2}:{g3}:{lsum}:{tup}");
}
`;
  return {
    family: 'phase3_unified_patterns_s16',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase4CopyBound(rng, multiMod) {
  const k1 = rng.int(1, 50);
  const k2 = rng.int(1, 50);
  const b1 = rng.int(1, 20);
  const helper = `module helper;

$copy pub struct Wrap<T: Copy> {
    pub inner: T,
    pub tag: u8,
}

$copy pub enum Holder<T: Copy> {
    Empty,
    Pair(T, T),
    Tagged { v: T, flag: bool },
}

pub fn dup<T: Copy>(x: T) -> (T, T) { (x, x) }

pub fn deref_dup<T: Copy>(r: &T) -> (T, T) {
    v := r.*;
    (v, v)
}

pub fn idx_dup<T: Copy>(xs: &[T], i: u64) -> (T, T) {
    v := xs[i];
    (v, v)
}

pub fn cap_dup<T: Copy>(x: T) -> u64 {
    f := [copy x] || { _ := x; 1u64 };
    f() + f()
}

pub fn unwrap_box_dup<T: Copy>(b: Box<T>) -> (T, T) {
    v := b.*;
    (v, v)
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
$copy struct Pt { x: u64, y: u64 }
$copy struct Span<a> { s: &a str }

fn main() {
    w := ${p}Wrap { inner: Pt { x: ${k1}, y: ${k2} }, tag: ${b1}u8 };
    (w1, w2) := ${p}dup(w);
    (d1, d2) := ${p}deref_dup(&w1);
    arr: [2]u64 = [${k1}, ${k2}];
    (a1, a2) := ${p}dup(arr);
    xs := []u64[${k1}, ${k2}, ${k1 + k2}];
    (x1, x2) := ${p}idx_dup(&xs, 2);
    h := ${p}Holder::Tagged { v: w2.inner, flag: true };
    (h1, h2) := ${p}dup(h);
    hv := match h2 { .Tagged { v, flag: true } => v.x + v.y, _ => 0 };
    (b1v, b2v) := ${p}unwrap_box_dup(Box::new(${k1}u64));
    owned := "copy_ok".to_string();
    sp := Span { s: &owned };
    (s1, s2) := ${p}dup(sp);
    o: u64? = Some(${k2}u64);
    (o1, o2) := ${p}dup(o);
    cc := ${p}cap_dup(d1);
    println(f"{d2.inner.x + w2.inner.y}:{a1[0] + a2[1]}:{x1 + x2}:{hv}:{b1v + b2v}:{s1.s.len() + s2.s.len()}:{(o1 ?? 0) + (o2 ?? 0)}:{cc}");
    _ := h1;
}
`;
  return {
    family: 'phase4_copy_bound',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase4GenericOps(rng, multiMod) {
  const k1 = rng.int(1, 30);
  const k2 = rng.int(31, 60);
  const k3 = rng.int(2, 9);
  const helper = `module helper;
use ops;
use order;

pub fn cmp_all<T: ops::Eq + order::Ord>(a: &T, b: &T, xs: &[T]) -> bool {
    (a == a) && (a != b) && (a < b) && (a <= b) && (b > a) && (b >= a)
        && (a.* == xs[0]) && (xs[0] < xs[1]) && (xs[1] >= xs[0])
}

pub fn arith_chain<T: ops::Add<Output = T> + ops::Sub<Output = T> + ops::Mul<Output = T> + ops::Neg<Output = T>>(a: &T, b: &T, xs: &[T]) -> T {
    s := (a + b) * (xs[1] - xs[0]);
    -(s - a.*)
}

pub fn bit_mix<T: ops::BitAnd<Output = T> + ops::BitOr<Output = T> + ops::BitXor<Output = T> + ops::Not<Output = T>>(a: &T, b: &T) -> T {
    (~a.* & b.*) | (a ^ b)
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use ops;
use order;
${multiMod ? '' : helper.replace(/^module helper;\nuse ops;\nuse order;\n/, '')}
$derive(Eq, Ord)
struct Meter {
    val: i64,
    label: string,
}

impl ops::Add for Meter {
    type Output = Meter;
    fn add(&self, o: &Self) -> Self {
        Meter { val: self.val + o.val, label: f"{self.label}+{o.label}" }
    }
}
impl ops::Sub for Meter {
    type Output = Meter;
    fn sub(&self, o: &Self) -> Self {
        Meter { val: self.val - o.val, label: f"{self.label}-{o.label}" }
    }
}
impl ops::Mul for Meter {
    type Output = Meter;
    fn mul(&self, o: &Self) -> Self {
        Meter { val: self.val * o.val, label: f"{self.label}*{o.label}" }
    }
}
impl ops::Neg for Meter {
    type Output = Meter;
    fn neg(&self) -> Self {
        Meter { val: -self.val, label: f"-{self.label}" }
    }
}

fn main() {
    a := ${k1}i64;
    b := ${k2}i64;
    nums := []i64[${k1}i64, ${k2}i64];
    c_int := ${p}cmp_all(&a, &b, &nums);
    r_int := ${p}arith_chain(&a, &b, &nums);
    x1 := ${k3}u64;
    x2 := ${k1}u64;
    rb := ${p}bit_mix(&x1, &x2);
    sa := "alpha".to_string();
    sb := "beta".to_string();
    sv := []string["alpha".to_string(), "beta".to_string()];
    c_str := ${p}cmp_all(&sa, &sb, &sv);
    ma := Meter { val: ${k1}i64, label: "a".to_string() };
    mb := Meter { val: ${k2}i64, label: "b".to_string() };
    mv := []Meter[
        Meter { val: ${k1}i64, label: "x".to_string() },
        Meter { val: ${k2}i64, label: "y".to_string() },
    ];
    c_m := ${p}cmp_all(&ma, &mb, &mv);
    r_m := ${p}arith_chain(&ma, &mb, &mv);
    println(f"{c_int}:{r_int}:{rb}:{c_str}:{c_m}:{r_m.val}:{ma.label}:{mb.label}");
}
`;
  return {
    family: 'phase4_generic_ops',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase4SubwordStrides(rng, multiMod) {
  const n1 = -rng.int(2, 50);
  const n2 = rng.int(1, 50);
  const s1 = -rng.int(100, 15000);
  const s2 = rng.int(100, 15000);
  const helper = `module helper;
use ops;
use order;

$derive(Eq, Ord, Hash, Clone, Debug)
pub enum Flag8: i8 { Lo = ${n1}, Zero = 0, Hi = ${n2} }

$derive(Eq, Ord, Hash, Clone, Debug)
pub enum Tag16: i16 { Neg = ${s1}, Zero = 0, Pos = ${s2} }

pub fn slice_order<T: ops::Eq + order::Ord + Copy>(xs: &[T], lo: T, hi: T) -> bool {
    (xs[0] == lo) && (xs[xs.len() - 1] == hi) && (xs[0] < xs[xs.len() - 1])
}

pub fn flip_ends<T: Copy>(xs: &mut [T]) {
    t := xs[0];
    xs[0] = xs[xs.len() - 1];
    xs[xs.len() - 1] = t;
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use ops;
use order;
${multiMod ? '' : helper.replace(/^module helper;\nuse ops;\nuse order;\n/, '')}
fn main() {
    mut ai8: [3]i8 = [${n1}i8, 0i8, ${n2}i8];
    mut vi8 := []i8[${n2}i8, ${n1}i8, 0i8];
    vi8.sort();
    o1 := ${p}slice_order(&ai8, ${n1}i8, ${n2}i8) && ${p}slice_order(&vi8, ${n1}i8, ${n2}i8);
    ${p}flip_ends(&mut ai8);
    s8 := &vi8[0..2];
    r1 := match s8 { [a, b] => a.i64() + b.i64(), _ => -999 };

    mut a16: [3]${p}Tag16 = [${p}Tag16::Neg, ${p}Tag16::Zero, ${p}Tag16::Pos];
    o2 := ${p}slice_order(&a16, ${p}Tag16::Neg, ${p}Tag16::Pos);
    r2 := match a16 { [first, ..rest] => (first == ${p}Tag16::Neg) && (rest[1] == ${p}Tag16::Pos) };

    mut vf := []${p}Flag8[${p}Flag8::Hi, ${p}Flag8::Lo];
    vf.insert(1, ${p}Flag8::Zero);
    vf.sort();
    vf2 := (&vf[1..3]).to_vec();
    o3 := (vf2[0] == ${p}Flag8::Zero) && (vf2[1] == ${p}Flag8::Hi);

    mut ac: [3]char = ['a', 'α', '🦀'];
    o4 := ${p}slice_order(&ac, 'a', '🦀');
    ${p}flip_ends(&mut ac);
    mut ab: [3]bool = [false, true, false];
    ${p}flip_ends(&mut ab);
    println(f"{o1}:{ai8[0]}:{r1}:{o2}:{r2}:{o3}:{o4}:{ac[0] == '🦀'}:{ab[0]}");
}
`;
  return {
    family: 'phase4_subword_strides',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase4GenericDynElision(rng, multiMod) {
  const k1 = rng.int(1, 40);
  const k2 = rng.int(1, 40);
  const helper = `module helper;

pub interface Meter {
    fn bump(&mut self) -> u64;
    fn read(&self) -> u64;
}

pub interface Source {
    type Item;
    fn next(&mut self) -> Self::Item;
}

pub struct Pair {
    pub a: u64,
    pub b: string,
}

pub fn box_meter<T: Meter + Owned>(x: T) -> Box<dyn Meter> { Box::new(x) }
pub fn box_meter_send<T: Meter + Owned + Send>(x: T) -> Box<dyn<Send> Meter> { Box::new(x) }
pub fn read_dyn<T: Meter>(x: &T) -> u64 { d: &dyn Meter = x; d.read() }
pub fn bump_dyn<T: Meter>(x: &mut T) -> u64 { d: &mut dyn Meter = x; d.bump() }
pub fn box_src<T: Source<Item = u64> + Owned>(s: T) -> Box<dyn Source<Item = u64>> { Box::new(s) }
pub fn pick_a(p: &Pair, f: Fn(&Pair) -> &u64) -> &u64 { f(p) }
pub fn pick_b(p: &Pair, f: Fn(&Pair) -> &str) -> &str { f(p) }
pub fn apply_id<T, F: Fn(T) -> T>(x: T, f: F) -> T { f(x) }
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
$derive(Error)
enum ParseErr { Empty, Bad(u64) }
enum Parsed { Num(u64), Blank }

struct Gauge { n: u64 }
impl ${p}Meter for Gauge {
    fn bump(&mut self) -> u64 { self.n += 1; self.n }
    fn read(&self) -> u64 { self.n }
}
struct Stepper { cur: u64 }
impl ${p}Source for Stepper {
    type Item = u64;
    fn next(&mut self) -> u64 { self.cur += ${k2}; self.cur }
}

fn parse_val(x: u64) -> ParseErr!Parsed {
    if x == 0 { return Err(.Empty); }
    if x == 1 { return Err(.Bad(${k1})); }
    if x == 2 { return Ok(.Blank); }
    Ok(.Num(x + ${k1}))
}

fn main() {
    mut g := Gauge { n: ${k1} };
    r1 := ${p}read_dyn(&g);
    r2 := ${p}bump_dyn(&mut g);
    mut bm := ${p}box_meter(g);
    r3 := bm.bump();
    bs := ${p}box_meter_send(Gauge { n: ${k2} });
    r4 := task_scope([move bs] |sc| -> u64 {
        h := sc.spawn([move bs] || bs.read());
        h.join()
    });
    mut src := ${p}box_src(Stepper { cur: ${k1} });
    r5 := src.next();
    pr := ${p}Pair { a: ${k1 + k2}, b: "elide_${k1}".to_string() };
    pa := ${p}pick_a(&pr, |x| &x.a);
    pb := ${p}pick_b(&pr, |x| &x.b);
    s := ${p}apply_id("ref_${k2}", |t| t);
    p_res := match parse_val(3) { Ok(.Num(n)) => n, Ok(.Blank) => 0, Err(_) => 0 };
    p_err := match parse_val(1) { Err(.Bad(c)) => c, Err(.Empty) => 0, Ok(_) => 0 };
    println(f"{r1}:{r2}:{r3}:{r4}:{r5}:{pa.*}:{pb}:{s}:{p_res}:{p_err}");
}
`;
  return {
    family: 'phase4_generic_dyn_elision',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase4IfaceEffectsEp(rng, multiMod) {
  const k1 = rng.int(1, 30);
  const k2 = rng.int(1, 30);
  const helper = `module helper;

pub interface Stage {
    $no_alloc $no_block $no_host fn step(&mut self, x: u64) -> u64;
}

pub interface Apply {
    $E fn apply<$E>(&self, f: $E Fn(u64) -> u64, x: u64) -> u64;
}

$no_alloc $no_block $no_host
pub fn run_dyn(s: &mut dyn Stage, x: u64) -> u64 { s.step(x) }

$no_alloc $no_block $no_host
pub fn run_gen<T: Stage>(s: &mut T, x: u64) -> u64 { s.step(x) }

$E pub fn run_box<$E>(f: &Box<$E Fn<Owned>(u64) -> u64>, x: u64) -> u64 { f(x) }
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
struct Gain { mul: u64 }
impl ${p}Stage for Gain {
    fn step(&mut self, x: u64) -> u64 { x.wrap_mul(self.mul) }
}

struct Runner { add: u64 }
impl ${p}Apply for Runner {
    $E fn apply<$E>(&self, f: $E Fn(u64) -> u64, x: u64) -> u64 { f(x).wrap_add(self.add) }
}

$no_alloc $no_block $no_host
fn hot(b: &Box<$no_alloc $no_block $no_host Fn<Owned>(u64) -> u64>) -> u64 {
    mut g := Gain { mul: ${k1} };
    r := Runner { add: ${k2} };
    a := ${p}run_dyn(&mut g, 4);
    c := ${p}run_gen(&mut g, 5);
    d := ${p}run_box(b, 6);
    e := r.apply(|v: u64| v.wrap_mul(2), 7);
    a.wrap_add(c).wrap_add(d).wrap_add(e)
}

fn main() {
    b: Box<$no_alloc $no_block $no_host Fn<Owned>(u64) -> u64> = Box::new(|v: u64| -> u64 v.wrap_add(${k1}));
    println(f"{hot(&b)}");
}
`;
  return {
    family: 'phase4_iface_effects_ep',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase4S18ConstNum(rng, multiMod) {
  const k1 = rng.int(1, 30);
  const k2 = rng.int(1, 30);
  const neg = -rng.int(1, 40);
  const helper = `module helper;
use ops;

pub interface Scaled: ops::Add<Output = Self> {
    const ZERO: Self;
    const BIAS: i8;
    const FACTOR: f32;
    const ACTIVE: bool;
    fn raw(&self) -> u64;
    fn is_zero(&self) -> bool { self.raw() == Self::ZERO.raw() }
}

$no_alloc $no_block
pub fn sum_num<T: ops::Num>(xs: &[T]) -> T {
    mut acc := T::ZERO;
    for x in xs { acc = acc + x; }
    acc
}

pub fn fold_scaled<T: Scaled>(a: &T, b: &T) -> (T, i8, f32, bool) {
    c := a + b + T::ZERO;
    (c, T::BIAS, T::FACTOR, T::ACTIVE)
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use ops;
${multiMod ? '' : helper.replace(/^module helper;\nuse ops;\n/, '')}
$copy struct Units { v: u64 }
impl ops::Add for Units {
    type Output = Units;
    fn add(&self, o: &Self) -> Self { Units { v: self.v + o.v } }
}
impl ${p}Scaled for Units {
    const ZERO: Units = Units { v: 0 };
    const BIAS: i8 = ${neg}i8;
    const FACTOR: f32 = 0.5f32;
    const ACTIVE: bool = true;
    fn raw(&self) -> u64 { self.v }
}

fn main() {
    vi8 := []i8[${neg}i8, ${k1}i8, 2i8];
    vf32 := []f32[1.5f32, 2.5f32];
    vu64 := []u64[${k1}u64, ${k2}u64];
    s1 := ${p}sum_num(&vi8);
    s2 := vf32.sum();
    s3 := vu64.sum();
    mn := vi8.min().expect("min").*;
    mx := vi8.max().expect("max").*;
    u_a := Units { v: ${k1} };
    u_b := Units { v: ${k2} };
    (u, bi, fc, act) := ${p}fold_scaled(&u_a, &u_b);
    println(f"{s1}:{s2 == 4.0f32}:{s3}:{mn}:{mx}:{u.v}:{bi}:{fc == 0.5f32}:{act}:{Units::ZERO.is_zero()}:{u.is_zero()}:{u64::ONE}");
}
`;
  return {
    family: 'phase4_s18_const_num',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase4ContainersCustomDerive(rng, multiMod) {
  const k1 = rng.int(1, 30);
  const k2 = rng.int(31, 60);
  const failAt = rng.int(1, 2);
  const helper = `module helper;

$derive(Error)
pub struct BuildErr { pub at: u64 }

pub interface ReadField {
    fn read_f(step: &mut u64) -> BuildErr!Self;
}

pub interface AutoBuild {
    fn build(step: &mut u64) -> BuildErr!Self {
        Ok(Self {
            @for f in fields(Self) {
                @f: ReadField::read_f<f.type>(step)?,
            }
        })
    }
}

pub interface Tagged {
    fn field_count(&self) -> u64 {
        mut n := 0u64;
        @for _ in fields(Self) { n += 1; }
        n
    }
}

impl ReadField for u64 {
    fn read_f(step: &mut u64) -> BuildErr!u64 {
        cur := step.*;
        step.* = cur + 1;
        if cur == ${failAt} { return Err(BuildErr { at: cur }); }
        Ok(cur + ${k1})
    }
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use rc;
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
$derive(Eq, Ord, Hash, Clone, Debug, ${p}Tagged)
pub struct Bundle {
    pub arr: [2]string,
    pub vec: []u64,
    pub opt: (u64, string)?,
    pub bx: Box<u64>,
    pub tup: (u8, i8, bool),
}

pub struct Part { pub id: u64, pub label: string }
impl ${p}ReadField for Part {
    fn read_f(step: &mut u64) -> ${p}BuildErr!Part {
        cur := step.*;
        step.* = cur + 1;
        if cur == ${failAt} { return Err(${p}BuildErr { at: cur }); }
        Ok(Part { id: cur + ${k2}, label: f"p{cur}" })
    }
}

$derive(${p}AutoBuild)
pub struct Rec3 {
    pub a: Part,
    pub b: Part,
    pub c: u64,
}

fn main() {
    b1 := Bundle {
        arr: ["aa".to_string(), "bb".to_string()],
        vec: []u64[${k1}u64, ${k2}u64],
        opt: Some((${k1}u64, "hi".to_string())),
        bx: Box::new(${k2}u64),
        tup: (1u8, -2i8, true),
    };
    mut b2 := b1.clone();
    b2.arr[1] = "zz".to_string();
    b2.vec.push(99);
    ord_ok := (b1 < b2) && (b1 != b2) && (b1.arr[1] == "bb");

    mut bm := [Bundle: u64]();
    bm.insert(b1.clone(), ${k1});
    h_ok := (bm.get(&b1) ?? &0).* == ${k1};

    mut m1 := [string: []u64]();
    m1.insert("x".to_string(), []u64[${k1}u64]);
    m1.insert("y".to_string(), []u64[${k2}u64]);
    mut m2 := [string: []u64]();
    m2.insert("y".to_string(), []u64[${k2}u64]);
    m2.insert("x".to_string(), []u64[${k1}u64]);
    m_ok := (m1 == m2) && (m1.clone() == m2);

    r1 := rc::Rc::new(${k1}u64);
    a1 := rc::Arc::new(${k2}u64);
    ra_ok := (r1 == r1.clone()) && (a1 == a1.clone());

    mut s_fail := 0u64;
    err_at := match ${p}AutoBuild::build<Rec3>(&mut s_fail) {
        Ok(_) => 999u64,
        Err(e) => e.at,
    };
    mut s_ok := 10u64;
    sum_ok := match ${p}AutoBuild::build<Rec3>(&mut s_ok) {
        Ok(r) => r.a.id + r.b.id + r.c,
        Err(_) => 0u64,
    };
    println(f"{ord_ok}:{h_ok}:{m_ok}:{ra_ok}:{b1.field_count()}:{err_at}:{sum_ok}:{f\"{b1.opt}\".len() > 4}");
}
`;
  return {
    family: 'phase4_containers_custom_derive',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase4S17SomeOpaque(rng, multiMod) {
  const lo = rng.int(1, 15);
  const hi = lo + rng.int(3, 8);
  const k1 = rng.int(1, 40);
  const k2 = rng.int(1, 40);
  const helper = `module helper;
use iter;

pub interface Show { fn val(&self) -> u64; }

struct CountUp { cur: u64, end: u64 }
impl iter::Iterator for CountUp {
    type Item = u64;
    fn next(&mut self) -> u64? {
        if self.cur >= self.end { return None; }
        v := self.cur;
        self.cur += 1;
        Some(v)
    }
}

$copy struct Chip { n: u64 }
impl Show for Chip { fn val(&self) -> u64 { self.n } }

struct Tracked { n: u64 }
impl Drop for Tracked { fn drop(&mut self) { _ := self.n; } }
impl Show for Tracked { fn val(&self) -> u64 { self.n } }

pub struct Bag { pub lo: u64, pub hi: u64 }
impl Bag {
    pub fn range(&self) -> some iter::Iterator<Item = u64> {
        CountUp { cur: self.lo, end: self.hi }
    }
}

$no_alloc pub fn make_chip(n: u64) -> some Show + Copy + Send { Chip { n } }
pub fn make_tracked(n: u64) -> some Show { Tracked { n } }
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use iter;
${multiMod ? '' : helper.replace(/^module helper;\nuse iter;\n/, '')}
$copy struct LocalChip { n: u64 }
impl ${p}Show for LocalChip { fn val(&self) -> u64 { self.n } }
$no_alloc fn make_local_na(n: u64) -> some ${p}Show + Copy { LocalChip { n } }
$no_alloc fn hot_local(n: u64) -> u64 { c := make_local_na(n); x := ${p}make_chip(n); c.val().wrap_add(x.val()) }

fn main() {
    b := ${p}Bag { lo: ${lo}, hi: ${hi} };
    mut it := b.range();
    mut s := 0u64;
    while Some(v) := it.next() { s += v; }
    c := ${p}make_chip(${k1});
    sent := task_scope([copy c] |sc| -> u64 {
        t := sc.spawn([copy c] || c.val());
        t.join()
    });
    tr := ${p}make_tracked(${k2});
    hl := hot_local(${k1});
    println(f"{s}:{sent}:{c.val()}:{tr.val()}:{hl}");
}
`;
  return {
    family: 'phase4_s17_some_opaque',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}


function genPhase5DerefSwapMapOps(rng, multiMod) {
  const k1 = rng.int(1, 30);
  const k2 = rng.int(1, 30);
  const k3 = rng.int(1, 30);
  const helper = `module helper;

$derive(Eq, Hash)
pub enum Code: u8 { A = 1, B = 2, C = 3, D = 4 }

pub fn append_tag(s: &mut string, t: &str) {
    s.* += t;
}

pub fn scale_ref(x: &mut u64, d: u64) {
    x.* += d;
    x.* *= 2;
}

pub fn gswap<T>(s: &mut [T], i: u64, j: u64) {
    s.swap(i, j);
}

pub fn grev<T>(s: &mut [T]) {
    s.reverse();
}

$no_alloc
pub fn sum_lookup(m: &[string: u64], k: &str, mb: &[[]u8: u64], kb: &[u8]) -> u64 {
    mut acc: u64 = 0;
    if m.contains(k) {
        acc += m[k];
        if Some(vp) := m.get(k) {
            acc += vp.*;
        }
    }
    if Some(bp) := mb.get(kb) {
        acc += bp.*;
    }
    acc
}

pub fn drain_until(m: [string: u64], stop: u64) -> u64 {
    mut acc: u64 = 0;
    for k, v in m {
        acc += k.len() + v;
        if v == stop {
            break;
        }
    }
    acc
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn main() {
    mut b := Box::new("go".to_string());
    b.* += "!";
    ${p}append_tag(&mut b.*, "_ok");
    mut n: u64 = ${k1};
    ${p}scale_ref(&mut n, ${k2});

    mut vu8: []u8 = [10, 20, 30, 40, 50];
    (&mut vu8[1..4]).swap(0, 2);
    (&mut vu8[1..4]).reverse();
    mut vc: []${p}Code = [${p}Code::A, ${p}Code::B, ${p}Code::C, ${p}Code::D];
    ${p}gswap(&mut vc[1..4], 0, 2);
    ${p}grev(&mut vc[0..3]);
    mut vs: []string = ["aa".to_string(), "bb".to_string(), "cc".to_string()];
    ${p}gswap(&mut vs[..], 0, 2);
    ${p}gswap(&mut vs[..], 1, 1);

    mut nested: [string: [string: u64]] = ["a": ["b": ${k1}]];
    nested["a"]["b"] = ${k2};
    nested["a"]["b"] += ${k3};
    ka := "a";
    kb := "b";
    mut nstr: [string: [string: string]] = ["a": ["b": "hi".to_string()]];
    nstr["a"]["b"] += "!";

    mut ms: [string: u64] = ["alpha": ${k1}, "beta": ${k2}, "gamma": ${k3}];
    hay := "xxalphayy";
    sub := &hay[2..7];
    mut mb: [[]u8: u64] = [[1u8, 2, 3]: ${k3}];
    buf: []u8 = [9, 1, 2, 3, 8];
    lk := ${p}sum_lookup(&ms, sub, &mb, &buf[1..4]);
    if Some(vp) := ms.get_mut(sub) {
        vp.* += 5;
    }
    rem := ms.remove(sub) ?? 0;
    drained := ${p}drain_until(ms, ${k2});

    mut m3: [string: u64] = ["x": ${k1}, "y": ${k2}];
    mut it := m3.into_iter();
    first_some := it.next().is_some();

    println(f"{b.*}:{n}:{vu8[1]},{vu8[3]}:{vc[0].u8()},{vc[3].u8()}:{vs[0]}:{nested[ka][kb]}:{nstr[ka][kb]}:{lk}:{rem}:{drained}:{first_some}");
}
`;
  return {
    family: 'phase5_deref_swap_map_ops',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}


function genPhase5ElidedViewParamBounds(rng, multiMod) {
  const k1 = rng.int(1, 25);
  const k2 = rng.int(1, 25);
  const k3 = rng.int(1, 25);
  const helper = `module helper;
use ops;
use hashmap;
use hash;

$copy
pub struct View<a> { pub text: &a str }
$copy
pub struct Slice<a, T> { pub data: &a [T] }

pub fn show_v(v: View) -> &str { v.text }
pub fn show_under(v: View<_>) -> &str { v.text }
pub fn first_slice<T: Copy>(s: Slice<T>) -> T { s.data[0] }
pub fn first_under<T: Copy>(s: Slice<_, T>) -> T { s.data[0] }
pub fn scale_u64<T: ops::Mul<u64, Output = T>>(x: &T, k: u64) -> T { x.* * k }
pub fn lookup_any<a, K: hash::Hash + ops::Eq, V, Q: hashmap::BorrowedKey<K>>(m: &a [K: V], q: Q) -> (&a V)? {
    m.get(q)
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use ops;
${multiMod ? '' : helper.replace(/^module helper;\nuse ops;\n/, '')}
$copy struct Vec2 { x: u64, y: u64 }
impl ops::Mul<u64> for Vec2 {
    type Output = Vec2;
    fn mul(&self, k: &u64) -> Vec2 { Vec2 { x: self.x * k.*, y: self.y * k.* } }
}

fn main() {
    owned := "elided_ok".to_string();
    mut sv := []&str();
    sv.push(&owned[..]);
    mut sm := [&str: u64]();
    sm[&owned[..]] = ${k1};
    raw: []u8 = [1, 2, 3];
    mut bm := [&[u8]: u64]();
    bm[&raw[..]] = ${k2};
    mut vs := []${p}View();
    vs.push(${p}View { text: sv[0] });
    mut vm := [u64: ${p}View]();
    vm[1] = vs[0];
    vcopy := vm[1];
    opt: ${p}View? = Some(vcopy);
    t1 := ${p}show_v(vs[0]);
    t2 := ${p}show_under(opt.expect("o"));

    nums: []u64 = [${k1}, ${k2}, ${k3}];
    sl := ${p}Slice { data: &nums[..] };
    n1 := ${p}first_slice(sl);
    n2 := ${p}first_under(sl);

    sc := ${p}scale_u64(&Vec2 { x: ${k1}, y: ${k2} }, ${k3});
    ms: [string: u64] = ["alpha": ${k1}, "beta": ${k2}];
    mut mk := "alpha".to_string();
    g1 := ${p}lookup_any(&ms, "alpha").expect("g1").*;
    g2 := ${p}lookup_any(&ms, &mut mk).expect("g2").*;
    mk += "!";
    mb: [[]u8: u64] = [[1u8, 2, 3]: ${k3}];
    mut rmut: []u8 = [1, 2, 3];
    g3 := ${p}lookup_any(&mb, &mut rmut[..]).expect("g3").*;
    rmut[0] = 9;

    mut m8: [string: u8] = ["a": ${k1}, "b": 200];
    m8["a"] += 5;
    ka := "a";
    kb := "b";
    println(f"{t1}:{t2}:{sm[t1]}:{bm[&raw[..]]}:{n1},{n2}:{sc.x},{sc.y}:{g1},{g2},{g3}:{mk}:{m8[ka]},{m8[kb]}");
}
`;
  return {
    family: 'phase5_elided_view_param_bounds',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}


function genPhase5FixedArraysValGenerics(rng, multiMod) {
  const k1 = rng.int(1, 15);
  const k2 = rng.int(1, 15);
  const k3 = rng.int(1, 15);
  const helper = `module helper;
use ops;

$copy
pub struct Matrix<@R: u64, @C: u64> { pub data: [R][C]i64 }

impl<@R: u64, @K: u64, @C: u64> ops::Mul<Matrix<K, C>> for Matrix<R, K> {
    type Output = Matrix<R, C>;
    fn mul(&self, rhs: &Matrix<K, C>) -> Matrix<R, C> {
        mut out: [R][C]i64 = [[0; C]; R];
        for r in R {
            for c in C {
                mut acc := 0i64;
                for k in K { acc += self.data[r][k] * rhs.data[k][c]; }
                out[r][c] = acc;
            }
        }
        Matrix { data: out }
    }
}

pub interface Meter { fn v(&self) -> u64; }

pub fn sum_meters(arr: [2]Box<dyn Meter>) -> u64 {
    mut s := 0u64;
    for m in arr { s += m.v(); }
    s
}

pub struct Boxed { pub s: string }
impl Boxed {
    pub fn as_view(&self) -> (&str)? { Some(&self.s[..]) }
}
pub fn opt_chain(opt: (&Boxed)?) -> (&str)? {
    opt.and_then(|x| x.as_view())
}
pub fn opt_map_view(opt: (&Boxed)?) -> (&str)? {
    opt.map(|x| &x.s[..])
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use ops;
${multiMod ? '' : helper.replace(/^module helper;\nuse ops;\n/, '')}
struct M { n: u64 }
impl ${p}Meter for M { fn v(&self) -> u64 { self.n } }

$linear struct Tok { id: u64 }
fn spend(t: Tok) -> u64 { Tok { id } := t; id }

fn dbl_sum<@N: u64>(a: &[N]u64) -> u64 {
    mut out: [N * 2 + 1]u64 = [1; N * 2 + 1];
    for i in N {
        out[i] = a[i];
        out[i + N] = a[i] * 2;
    }
    mut s := 0u64;
    for i in (N * 2 + 1) { s += out[i]; }
    s
}

fn main() {
    a := ${p}Matrix<2, 3> { data: [[${k1}, 2, 3], [4, ${k2}, 6]] };
    b := ${p}Matrix<3, 2> { data: [[7, 8], [9, ${k3}], [11, 12]] };
    c := a * b;

    src: [3]u64 = [${k1}, ${k2}, ${k3}];
    ds := dbl_sum<3>(&src);

    x := ${k1}u64;
    y := ${k2}u64;
    refs: [2]&u64 = [&x, &y];
    mut mx := ${k1}u64;
    mut my := ${k2}u64;
    mrefs: [2]&mut u64 = [&mut mx, &mut my];
    for r in mrefs { r.* += 3; }

    fns: [2]Box<Fn<Owned>() -> u64> = [Box::new(|| ${k1}u64), Box::new(|| ${k2}u64)];
    mut fsum := 0u64;
    for f in fns { fsum += f(); break; }

    msum := ${p}sum_meters([Box::new(M { n: ${k1} }), Box::new(M { n: ${k3} })]);

    toks: [2]Tok = [Tok { id: ${k1} }, Tok { id: ${k2} }];
    mut tsum := 0u64;
    for t in toks { tsum += spend(t); }

    bx := ${p}Boxed { s: "p53".to_string() };
    v1 := ${p}opt_chain(Some(&bx)).expect("v1");
    v2 := ${p}opt_map_view(Some(&bx)).expect("v2");

    println(f"{c.data[0][0]},{c.data[1][1]}:{ds}:{refs[0].* + refs[1].*}:{mx},{my}:{fsum}:{msum}:{tsum}:{v1}:{v2}");
}
`;
  return {
    family: 'phase5_fixed_arrays_val_generics',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}


function genPhase5RangesUIndexLinVecBox(rng, multiMod) {
  const k1 = rng.int(1, 20);
  const k2 = rng.int(1, 20);
  const k3 = rng.int(1, 20);
  const helper = `module helper;

$linear
pub struct Tok { pub id: u64 }

$no_alloc
pub fn sum_i8_inclusive(lo: i8, hi: i8) -> i64 {
    mut s := 0i64;
    for x in lo..=hi { s += x.i64(); }
    s
}

pub fn pick_u16(xs: &[u64], i: u16) -> u64 { xs[i] }

pub fn drain_toks(mut v: []Tok) -> u64 {
    if v.is_empty() { return 0; }
    mut s := 0u64;
    while Some(t) := v.pop() {
        Tok { id } := t;
        s += id;
    }
    s
}

pub fn call_boxed_fn(bb: &Box<Box<Fn<Owned>() -> u64>>) -> u64 {
    bb.*()
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
struct H<a> { v: (&a u64)? }

fn main() {
    r1 := ${p}sum_i8_inclusive(-2, 3);
    mut rev_sum := 0u64;
    for x in (0u8..=3u8).rev() { rev_sum = rev_sum * 10 + x.u64(); }
    mut max_cnt := 0u64;
    for _ in 253u8..=255u8 { max_cnt += 1; }

    mut xs: []u64 = [${k1}, ${k2}, ${k3}, 40, 50];
    i8u: u8 = 1;
    i16u: u16 = 2;
    i32u: u32 = 3;
    xs[i8u] += 5;
    sl := &xs[i8u..i32u];
    pk := ${p}pick_u16(&xs[..], i16u);
    s := "abcdef";
    sub := &s[i8u..i32u];

    v0 := []${p}Tok();
    _ := v0.len();
    d1 := ${p}drain_toks([]${p}Tok[${p}Tok { id: ${k1} }, ${p}Tok { id: ${k2} }]);

    x := ${k3}u64;
    bx: Box<&u64> = Box::new(&x);
    rx := bx.*;
    mut y := ${k1}u64;
    mut by: Box<&mut u64> = Box::new(&mut y);
    ry := by.*;
    ry.* += 7;
    bb: Box<Box<Fn<Owned>() -> u64>> = Box::new(Box::new(|| ${k2}u64 + 10));
    bf := ${p}call_boxed_fn(&bb);
    h := H { v: Some(&x) };
    hv := h.v.expect("h").*;

    println(f"{r1}:{rev_sum}:{max_cnt}:{sl[0]},{sl[1]}:{pk}:{sub}:{d1}:{rx.*}:{y}:{bf}:{hv}");
}
`;
  return {
    family: 'phase5_ranges_uindex_linvec_box',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}


function genPhase5CtfeLocalItemsLoopBorrow(rng, multiMod) {
  const k1 = rng.int(1, 25);
  const k2 = rng.int(1, 25);
  const k3 = rng.int(1, 25);
  const helper = `module helper;

$copy
pub struct Pt { pub x: f64, pub y: f32 }

fn mk_arr() -> [3]u64 { mut a: [3]u64 = [0; 3]; for i in 3 { a[i] = (i + 1) * 10; } a }
fn mk_pt() -> Pt { Pt { x: 2.5, y: 1.25f32 } }
fn mk_vec() -> []u64 {
    mut v := []u64();
    for i in 4 { v.push(i * i); }
    v
}

pub const CARR: [3]u64 = mk_arr();
pub const CPT: Pt = mk_pt();
pub static SVEC: []u64 = mk_vec();
pub static SF64: f64 = 4.5 + 1.5;

$copy
pub struct View<a> { pub s: &a str }

pub fn best_match(xs: &[u64]) -> (&u64)? {
    mut best: (&u64)? = None;
    for x in xs {
        match best {
            Some(b) => { if x.* > b.* { best = Some(x); } },
            None => { best = Some(x); },
        }
    }
    best
}

pub fn longest_view<a>(xs: &a [string]) -> View<a>? {
    mut best: View<a>? = None;
    for s in xs {
        v := View { s: &s[..] };
        if Some(b) := best {
            if v.s.len() > b.s.len() { best = Some(v); }
        } else {
            best = Some(v);
        }
    }
    best
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use ops;
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
interface Meter { fn inc(&mut self) -> u64; }
struct M { n: u64 }
impl Meter for M { fn inc(&mut self) -> u64 { self.n += 1; self.n } }

fn main() {
    const LK: u64 = ${k1};
    const LA: [2]u64 = [1, 2];
    type Pair = (u64, u64);
    $copy struct LocalPt { a: u64, b: u64 }
    enum LTag: u8 { A = 1, B = 2 }
    fn add_twice<T: ops::Add<Output = T>>(a: &T, b: &T) -> T {
        first := a.* + b.*;
        first + b.*
    }
    lp := LocalPt { a: LK, b: ${k2} };
    pr: Pair = (lp.a, lp.b);
    t2 := add_twice(&pr.0, &pr.1) + LA[1];
    bv := {
        const LK: u64 = ${k3};
        struct Inner { v: u64 }
        Inner { v: LK }.v
    };

    nums: []u64 = [${k1}, ${k2} + 50, ${k3}];
    bm := ${p}best_match(&nums[..]).expect("bm").*;
    words: []string = ["hi".to_string(), "longest_word".to_string(), "mid".to_string()];
    lw := ${p}longest_view(&words[..]).expect("lw").s;

    x := ${k3}u64;
    b1: Box<&u64> = Box::new(&x);
    b2: Box<(&u64)?> = Box::new(Some(&x));
    mut m := M { n: ${k1} };
    mut b3: Box<&mut dyn Meter> = Box::new(&mut m);
    v1 := b1.*.*;
    v2 := b2.*.expect("v2").*;
    v3 := b3.*.inc();

    println(f"{${p}CARR[1]}:{${p}CPT.x},{${p}CPT.y}:{${p}SVEC[3]}:{${p}SF64}:{t2}:{bv}:{LTag::B.u8()}:{bm}:{lw}:{v1},{v2},{v3}");
}
`;
  return {
    family: 'phase5_ctfe_local_items_loop_borrow',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}


function genPhase6FnOnceLinearCaptures(rng, multiMod) {
  const k1 = rng.int(1, 30);
  const k2 = rng.int(1, 30);
  const k3 = rng.int(1, 30);
  const helper = `module helper;

$linear
pub struct Tok { pub id: u64 }
impl Tok {
    pub fn consume(self) -> u64 {
        Tok { id } := self;
        id
    }
}

pub fn each_u64<F: FnMut(u64)>(xs: &[u64], mut f: F) {
    for x in xs { f(x.*); }
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}use chan;
${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn call_one(f: FnOnce() -> u64) -> u64 { f() }
fn call_two_hop(f: FnOnce() -> u64) -> u64 { call_one(f) }

fn main() {
    t1 := ${p}Tok { id: ${k1} };
    r1 := call_two_hop([move t1] || t1.consume());

    t2 := ${p}Tok { id: ${k2} };
    r2 := task_scope([move t2] |sc| -> u64 {
        sc.spawn([move t2] || t2.consume()).join()
    });

    v: []u64 = [${k1}, ${k2}, ${k3}];
    sl := &v[..];
    s := "p6_ok";
    f_sl := || sl[1] + s.len();
    r3 := sl.len() + f_sl();

    a := Atomic::new(${k1}u64);
    ch: chan::Channel<u64> = chan::bounded(4);
    m := Mutex::new(${k2}u64);
    r4 := task_scope([&a, &ch, &m] |sc| -> u64 {
        sc.spawn([&a, &ch, &m] || {
            a.store(${k3});
            _ := a.fetch_add(2);
            ch.try_send(${k1} + ${k2}).ignore();
            ch.close();
            m.lock(|g| { g.* += 5; g.* })
        }).join()
    });
    got := match ch.recv() { Ok(Some(x)) => x, Ok(None) => 0, Err(_) => 0 };

    tags: []&str = ["a", "bb", "ccc"];
    mut idx := 0u64;
    mut tot := 0u64;
    ${p}each_u64(&v[..], |n| {
        tot += n + tags[idx].len();
        idx += 1;
    });

    println(f"{r1}:{r2}:{r3}:{a.load()}:{got}:{r4}:{tot}");
}
`;
  return {
    family: 'phase6_fnonce_linear_captures',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

function genPhase7ProverContractsStrict(rng, multiMod) {
  const k1 = rng.int(1, 20);
  const k2 = rng.int(1, 15);
  const k3 = rng.int(2, 10);
  const helper = `module helper;

pub struct Grid {
    pub rows: u64,
    pub cols: u64,
    pub data: []u64 requires rows <= 16 && cols <= 16 && data.len() >= rows * cols,
}

pub struct Span {
    pub lo: u64,
    pub hi: u64 requires lo <= hi,
}

$no_alloc $no_panic pub fn clamp_lut(x: f64, lut: &[u64]) -> u64 requires x.is_finite() && lut.len() >= 16 {
    idx := x.clamp(0.0, 15.0).u64();
    lut[idx]
}

$no_alloc $no_panic pub fn grid_fill_and_sum(g: &mut Grid, base: u64) -> u64 {
    mut total: u64 = 0;
    for r in g.rows {
        for c in g.cols {
            v := base.wrap_add(r.wrap_mul(3)).wrap_add(c);
            g.data[r * g.cols + c] = v;
            total = total.wrap_add(g.data[r * g.cols + c]);
        }
    }
    total
}

$no_alloc $no_panic pub fn stride4_sum(xs: &[u64]) -> u64 {
    mut i: u64 = 0;
    mut acc: u64 = 0;
    while i + 4 <= xs.len() {
        acc = acc.wrap_add(xs[i]).wrap_add(xs[i + 1]).wrap_add(xs[i + 2]).wrap_add(xs[i + 3]);
        i += 4;
    }
    while i < xs.len() {
        acc = acc.wrap_add(xs[i]);
        i += 1;
    }
    acc
}

$no_alloc $no_panic pub fn ring_and_last(xs: &[u64], ring: &[u64], step: u64) -> u64 requires !xs.is_empty() && ring.len() >= 8 {
    a := xs[step % xs.len()];
    b := xs[xs.len().saturating_sub(1)];
    c := ring[(step & 7)];
    a.wrap_add(b).wrap_add(c)
}

$no_alloc $no_panic pub fn bump_span(s: &mut Span, lo: u64, hi: u64) requires lo <= hi {
    s.* = Span { lo: lo, hi: hi };
}

impl Span {
    $strict $no_alloc $no_panic pub fn width(&self) -> u64 {
        self.hi - self.lo
    }
}
`;
  const p = multiMod ? 'helper::' : '';
  const main = `${multiMod ? 'use helper;\n' : ''}${multiMod ? '' : helper.replace(/^module helper;\n/, '')}
fn main() {
    mut g := ${p}Grid { rows: 3, cols: 4, data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
    s1 := ${p}grid_fill_and_sum(&mut g, ${k1});
    sl := &mut g.data[..];
    sl[0] = sl[0].wrap_add(1);
    s2 := ${p}stride4_sum(&g.data[..]);
    lut: [16]u64 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
    s3 := ${p}clamp_lut(${k2}.5, &lut[..]);
    ring: [8]u64 = [${k1}, ${k2}, ${k3}, 4, 5, 6, 7, 8];
    s4 := ${p}ring_and_last(&g.data[..], &ring[..], ${k3});
    mut sp := ${p}Span { lo: ${k1}, hi: ${k1 + k2} };
    ${p}bump_span(&mut sp, ${k1 + 50}, ${k1 + 50 + k3});
    w := sp.width();
    println(f"{s1}:{s2}:{s3}:{s4}:{w}");
}
`;
  return {
    family: 'phase7_prover_contracts_strict',
    multiMod,
    files: multiMod ? { 'helper.grl': helper, 'main.grl': main } : { 'main.grl': main },
  };
}

const VALID_GENERATORS = [
  genArithmeticNarrowFloat,
  genEnumsResultsMatch,
  genGenericsClosuresCaptures,
  genContainersBorrowsDyn,
  genEffectsSyncDefer,
  genStringsIterDerive,
  genNestedWrappersComptime,
  genLinearScopeMutex,
  genPhase2SurfaceMix,
  genPhase2BoxedCallablesAndSlices,
  genPhase3EnumFromAtomicDerive,
  genPhase3MultiPayloadStructVariants,
  genPhase3UnifiedPatternsS16,
  genPhase4CopyBound,
  genPhase4GenericOps,
  genPhase4SubwordStrides,
  genPhase4GenericDynElision,
  genPhase4IfaceEffectsEp,
  genPhase4S18ConstNum,
  genPhase4ContainersCustomDerive,
  genPhase4S17SomeOpaque,
  genPhase5DerefSwapMapOps,
  genPhase5ElidedViewParamBounds,
  genPhase5FixedArraysValGenerics,
  genPhase5RangesUIndexLinVecBox,
  genPhase5CtfeLocalItemsLoopBorrow,
  genPhase6FnOnceLinearCaptures,
  genPhase7ProverContractsStrict,
];

function generateValid(seed, index) {
  const rng = makeRng(seed, 0x1111, index);
  const gen = VALID_GENERATORS[index % VALID_GENERATORS.length];
  const multiMod = rng.bool(0.5);
  return gen(rng, multiMod);
}

// Turn one local, deterministic edit into the sole difference between the
// program compared across backends and the case the checker must refuse.
// Rotate classes between sweeps even when the number of families is even.
export function pairedCase(seed, index) {
  const base = generateValid(seed, index);
  const files = { ...base.files };
  const stamp = 256 + index;
  const name = `gate_probe_${index}`;
  const which = (index + Math.floor(index / VALID_GENERATORS.length)) % 6;
  let main = files['main.grl'];
  let declaration = '';
  let statement;
  let edit;
  switch (which) {
    case 0:
      statement = `${name}: u64 = ${stamp}; _ := ${name};`;
      edit = ['type', 'E0004', `${name}: u64 = ${stamp}`, `${name}: u64 = false`];
      break;
    case 1:
      statement = `${name}: u64 = ${stamp}; _ := ${name};`;
      edit = ['size', 'E0015', `${name}: u64`, `${name}: u8`];
      break;
    case 2:
      declaration = `fn ${name}() -> u64 { s := "${stamp}".to_string(); s.len() }\n`;
      statement = `_ := ${name}();`;
      edit = ['effect', 'E6221', `fn ${name}()`, `$no_alloc fn ${name}()`];
      break;
    case 3:
      statement = `mut ${name}: []u64 = [${stamp}]; ${name}_p := &${name}[0]; _ := ${name}_p.*; ${name}.push(1);`;
      edit = ['borrow', 'E0008', `_ := ${name}_p.*`, `${name}.push(1); _ := ${name}_p.*`];
      break;
    case 4:
      declaration = `fn ${name}() -> u64!u64 { Ok(${stamp}) }\n`;
      statement = `_ := ${name}() ?? 0;`;
      edit = ['must_use', 'E6200', statement, `${name}();`];
      break;
    case 5:
      if (!files['helper.grl']) {
        main = `use helper;\n${main}`;
        files['helper.grl'] = 'module helper;\n';
      }
      files['helper.grl'] += `\npub fn ${name}() -> u64 { ${stamp} }\n`;
      statement = `_ := helper::${name}();`;
      edit = ['visibility', 'E0002', `pub fn ${name}()`, `fn ${name}()`, 'helper.grl'];
      break;
  }
  const entry = /\bfn\s+main\s*\(\s*\)\s*\{/;
  if (!entry.test(main)) throw new Error(`missing entry in ${base.family}`);
  files['main.grl'] = main.replace(entry, match => `${declaration}${match}\n    ${statement}\n`);
  const [cls, code, before, after, file = 'main.grl'] = edit;
  const source = files[file];
  if (source.split(before).length !== 2) throw new Error(`ambiguous ${cls} edit for ${index}`);
  const mutated = { ...files, [file]: source.replace(before, () => after) };
  const site = cls === 'visibility' ? statement : after;
  const line = mutated['main.grl'].split(site)[0].split('\n').length;
  return {
    valid: { ...base, files, multiMod: !!files['helper.grl'] },
    invalid: { cls, code, line, kind: `paired_${cls}`, files: mutated },
  };
}

// ---------------------------------------------------------------------------
// Half 2: 1-edit invalid mutations across 6 required classes
// ---------------------------------------------------------------------------

function generateInvalid(seed, index) {
  const rng = makeRng(seed, 0x2222, index);
  const classes = ['type', 'size', 'effect', 'borrow', 'must_use', 'visibility'];
  const cls = classes[index % classes.length];
  const k = rng.int(1, 50);

  if (cls === 'type') {
    const variant = rng.int(0, 11);
    if (variant === 11) {
      return { cls, kind: 'borrow_slice_capture_mut_conflict', files: { 'main.grl': `fn main() { mut v: []u64 = [${k}, 2]; sl := &v[..]; f := || sl[0]; v.push(3); println(f"{f()}"); }\n` } };
    }
    if (variant === 10) {
      return { cls, kind: 'type_param_iface_bound_mismatch', files: { 'main.grl': `use ops;\nfn scale<T: ops::Mul<f32, Output = T>>(x: &T, k: f32) -> T { x.* * k }\nfn main() { n := ${k}u64; _ := scale(&n, 2.0f32); }\n` } };
    }
    if (variant === 9) {
      return { cls, kind: 'type_borrowed_key_mismatch', files: { 'main.grl': `fn main() { m: [string: u64] = ["a": ${k}]; _ := m.get(${k}u64); }\n` } };
    }
    if (variant === 8) {
      return { cls, kind: 'type_s17_mismatched_return', files: { 'main.grl': `interface Show { fn val(&self) -> u64; }\nstruct A { n: u64 }\nstruct B { n: u64 }\nimpl Show for A { fn val(&self) -> u64 { self.n } }\nimpl Show for B { fn val(&self) -> u64 { self.n } }\nfn bad(c: bool) -> some Show { if c { A { n: ${k} } } else { B { n: 2 } } }\nfn main() { _ := bad(true); }\n` } };
    }
    if (variant === 7) {
      return { cls, kind: 'type_super_copy_noncopy_impl', files: { 'main.grl': `interface Cheap: Copy { const TAG: u64; }\nstruct Heap { s: string }\nimpl Cheap for Heap { const TAG: u64 = ${k}; }\nfn main() {}\n` } };
    }
    if (variant === 6) {
      return { cls, kind: 'type_copy_bound_noncopy', files: { 'main.grl': `fn dup<T: Copy>(x: T) -> (T, T) { (x, x) }\nfn main() { s := "nc_${k}".to_string(); _ := dup(s); }\n` } };
    }
    if (variant === 0) {
      return { cls, kind: 'type_binding_mismatch', files: { 'main.grl': `fn main() { x: u64 = "bad_${k}"; _ := x; }\n` } };
    }
    if (variant === 1) {
      return { cls, kind: 'type_return_mismatch', files: { 'main.grl': `fn f(x: u64) -> u64 { if x > 0 { "nope" } else { "no" } }\nfn main() { _ := f(${k}); }\n` } };
    }
    if (variant === 2) {
      return { cls, kind: 'type_arg_mismatch', files: { 'main.grl': `fn add(a: u64, b: u64) -> u64 { a + b }\nfn main() { _ := add(${k}, true); }\n` } };
    }
    if (variant === 3) {
      return { cls, kind: 'type_iface_bound', files: { 'main.grl': `interface I { fn go(&self) -> u64; }\nstruct S { x: u64 }\nfn run<T: I>(t: &T) -> u64 { t.go() }\nfn main() { s := S { x: ${k} }; _ := run(&s); }\n` } };
    }
    if (variant === 4) {
      return { cls, kind: 'type_cptr_cmutptr', files: { 'main.grl': `fn take(p: CMutPtr) { _ := p; }\nfn main() { p: CPtr = CPtr::null(); take(p); }\n` } };
    }
    return { cls, kind: 'type_send_bound', files: { 'main.grl': `$thread_affine struct Local { x: u64 }\nfn need_send<T: Send>(x: T) { _ := x; }\nfn main() { l := Local { x: ${k} }; need_send(l); }\n` } };
  }

  if (cls === 'size') {
    const variant = rng.int(0, 8);
    if (variant === 8) {
      return { cls, kind: 'must_use_once_loop_zero_iter', files: { 'main.grl': `$linear struct Tok { id: u64 }\nfn spend(t: Tok) -> u64 { Tok { id } := t; id }\nfn loop_call(n: u64, f: FnOnce() -> u64) -> u64 { mut s := 0u64; for _ in 0..n { s = f(); break; } s }\nfn main() { t := Tok { id: ${k} }; _ := loop_call(0, [move t] || spend(t)); }\n` } };
    }
    if (variant === 7) {
      return { cls, kind: 'size_compile_time_shift_oob', files: { 'main.grl': `fn main() { _ := ${k}u8 << 8; }\n` } };
    }
    if (variant === 6) {
      return { cls, kind: 'size_const_expr_arr_mismatch', files: { 'main.grl': `fn take_dbl<@N: u64>(a: &[N * 2]u64) -> u64 { a.len() }\nfn main() { bad: [5]u64 = [1, 2, 3, 4, ${k}]; _ := take_dbl<2>(&bad); }\n` } };
    }
    if (variant === 5) {
      return { cls, kind: 'size_non_exhaustive_u8_range', files: { 'main.grl': `fn f(x: u8) -> u64 { match x { ..=254 => ${k} } }\nfn main() { _ := f(0); }\n` } };
    }
    if (variant === 0) {
      return { cls, kind: 'size_fixed_array_arg', files: { 'main.grl': `fn take(a: [4]u64) -> u64 { a[0] }\nfn main() { a: [3]u64 = [1, 2, ${k}]; _ := take(a); }\n` } };
    }
    if (variant === 1) {
      return { cls, kind: 'size_const_generic_unify', files: { 'main.grl': `fn same<@N: u64>(a: [N]u64, b: [N]u64) -> u64 { a[0] + b[0] }\nfn main() { a: [2]u64 = [1, 2]; b: [3]u64 = [1, 2, ${k}]; _ := same(a, b); }\n` } };
    }
    if (variant === 2) {
      return { cls, kind: 'size_u8_range', files: { 'main.grl': `fn main() { x: u8 = ${256 + k}; _ := x; }\n` } };
    }
    if (variant === 3) {
      return { cls, kind: 'size_i8_range', files: { 'main.grl': `fn main() { x: i8 = ${-129 - k}; _ := x; }\n` } };
    }
    return { cls, kind: 'size_array_lit_len', files: { 'main.grl': `fn main() { a: [3]u64 = [1, ${k}]; _ := a; }\n` } };
  }

  if (cls === 'effect') {
    const variant = rng.int(0, 9);
    if (variant === 9) {
      return { cls, kind: 'effect_no_panic_float_nan_clamp', files: { 'main.grl': `$no_panic fn f(x: f64) -> u64 { x.clamp(0.0, ${k}.0).u64() }\nfn main() { _ := f(1.0); }\n` } };
    }
    if (variant === 8) {
      return { cls, kind: 'effect_no_panic_unproved_row', files: { 'main.grl': `$no_panic fn f(v: &[u64], i: u64, j: u64, m: u64) -> u64 requires m <= 16 && i < 4 && j < m { v[i * m + j] }\nfn main() { v: []u64 = [1, 2, 3, 4]; _ := f(&v[..], 0, 0, 1); }\n` } };
    }
    if (variant === 7) {
      return { cls, kind: 'must_use_local_linear_struct', files: { 'main.grl': `fn main() { $linear struct LocalTok { id: u64 } t := LocalTok { id: ${k} }; _ := t.id; }\n` } };
    }
    if (variant === 6) {
      return { cls, kind: 'must_use_linvec_sneak_mut_push', files: { 'main.grl': `$linear struct Tok { id: u64 }\nfn sneak(v: &mut []Tok) { v.push(Tok { id: ${k} }); }\nfn main() { mut v := []Tok(); sneak(&mut v); }\n` } };
    }
    if (variant === 5) {
      return { cls, kind: 'effect_iface_inherited_alloc', files: { 'main.grl': `interface Stage { $no_alloc fn step(&self) -> u64; }\nstruct Bad {}\nimpl Stage for Bad { fn step(&self) -> u64 { s := "leak_${k}".to_string(); s.len() } }\nfn main() { b := Bad {}; _ := b.step(); }\n` } };
    }
    if (variant === 0) {
      return { cls, kind: 'effect_no_alloc', files: { 'main.grl': `$no_alloc fn f() -> u64 { s := "hi_${k}".to_string(); s.len() }\nfn main() { _ := f(); }\n` } };
    }
    if (variant === 1) {
      return { cls, kind: 'effect_no_panic', files: { 'main.grl': `$no_panic fn f(x: u64) -> u64 { x + ${k} }\nfn main() { _ := f(1); }\n` } };
    }
    if (variant === 2) {
      return { cls, kind: 'effect_no_suspend', files: { 'main.grl': `use sync;\n$no_suspend fn f(m: &Mutex<u64>) -> u64 { m.lock(|g| g.*) }\nfn main() { m := Mutex::new(${k}); _ := f(&m); }\n` } };
    }
    if (variant === 3) {
      return { cls, kind: 'effect_no_host', files: { 'main.grl': `use host;\n$no_host fn f() -> u64 { _ := host::exists("/tmp"); ${k} }\nfn main() { _ := f(); }\n` } };
    }
    return { cls, kind: 'effect_callable_prop', files: { 'main.grl': `fn call_na(f: $no_alloc Fn() -> u64) -> u64 { f() }\nfn main() { _ := call_na(|| "x_${k}".to_string().len()); }\n` } };
  }

  if (cls === 'borrow') {
    const variant = rng.int(0, 10);
    if (variant === 10) {
      return { cls, kind: 'borrow_loop_best_local_escape', files: { 'main.grl': `fn bad(xs: &[u64]) -> (&u64)? { mut best: (&u64)? = None; for x in xs { tmp := x.* + ${k}; best = Some(&tmp); } best }\nfn main() { xs: []u64 = [1, 2]; _ := bad(&xs[..]); }\n` } };
    }
    if (variant === 9) {
      return { cls, kind: 'borrow_elided_view_escape', files: { 'main.grl': `$copy struct View<a> { text: &a str }\nfn bad(v: View) -> View { _ := v; s := "tmp_${k}".to_string(); View { text: &s[..] } }\nfn main() { _ := bad(View { text: "ok" }); }\n` } };
    }
    if (variant === 8) {
      return { cls, kind: 'borrow_map_consume_use_after_move', files: { 'main.grl': `fn main() { m: [string: u64] = ["a": ${k}]; for _, v in m { _ := v; } _ := m.len(); }\n` } };
    }
    if (variant === 7) {
      return { cls, kind: 'borrow_fn_elision_outer_escape', files: { 'main.grl': `struct P { a: u64 }\nfn pick(p: &P, f: Fn(&P) -> &u64) -> &u64 { f(p) }\nfn main() { p := P { a: 1 }; mut out: &u64 = &p.a; { outer := ${k}u64; out = pick(&p, [&outer] |_x| &outer); } println(f"{out.*}"); }\n` } };
    }
    if (variant === 0) {
      return { cls, kind: 'borrow_use_after_move', files: { 'main.grl': `fn main() { s := "s_${k}".to_string(); a := s; b := s; println(a); println(b); }\n` } };
    }
    if (variant === 1) {
      return { cls, kind: 'borrow_mut_while_shared', files: { 'main.grl': `fn main() { mut x := ${k}; r := &x; x = 2; println(f"{r.*}"); }\n` } };
    }
    if (variant === 2) {
      return { cls, kind: 'borrow_two_mut', files: { 'main.grl': `fn g(a: &mut u64, b: &mut u64) { a.* = 1; b.* = 2; }\nfn main() { mut x := ${k}; g(&mut x, &mut x); }\n` } };
    }
    if (variant === 3) {
      return { cls, kind: 'borrow_storage_ends', files: { 'main.grl': `fn main() { mut out: &u64 = &0; { x := ${k}; out = &x; } println(f"{out.*}"); }\n` } };
    }
    if (variant === 4) {
      return { cls, kind: 'borrow_readonly_write', files: { 'main.grl': `struct S { a: u64 }\nfn f(s: &S) { s.a = ${k}; }\nfn main() { s := S { a: 1 }; f(&s); }\n` } };
    }
    if (variant === 5) {
      return { cls, kind: 'borrow_escape_local', files: { 'main.grl': `fn f(a: &u64) -> &u64 { x := ${k}; _ := a; &x }\nfn main() { v := 1; _ := f(&v); }\n` } };
    }
    return { cls, kind: 'borrow_move_while_borrowed', files: { 'main.grl': `fn main() { s := "m_${k}".to_string(); r := &s; t := s; println(r.*); println(t); }\n` } };
  }

  if (cls === 'must_use') {
    const variant = rng.int(0, 5);
    if (variant === 5) {
      return { cls, kind: 'must_use_linear_arr_early_return', files: { 'main.grl': `$linear struct Tok { id: u64 }\nfn spend(t: Tok) -> u64 { Tok { id } := t; id }\nfn go() -> u64 { a: [2]Tok = [Tok { id: ${k} }, Tok { id: 2 }]; for t in a { return spend(t); } 0 }\nfn main() { _ := go(); }\n` } };
    }
    if (variant === 4) {
      return { cls, kind: 'must_use_linear_struct_variant_rest', files: { 'main.grl': `$linear struct Tok { id: u64 }\nenum E { Send { a: Tok, b: Tok } }\nfn eat(t: Tok) { { id } := t; _ := id; }\nfn main() { e := E::Send { a: Tok { id: ${k} }, b: Tok { id: 1 } }; match e { .Send { a, .. } => eat(a) } }\n` } };
    }
    if (variant === 0) {
      return { cls, kind: 'must_use_result_local', files: { 'main.grl': `fn mk() -> u64!u64 { Ok(${k}) }\nfn main() { v := mk(); }\n` } };
    }
    if (variant === 1) {
      return { cls, kind: 'must_use_linear_struct', files: { 'main.grl': `$linear struct Tok { id: u64 }\nfn main() { t := Tok { id: ${k} }; }\n` } };
    }
    if (variant === 2) {
      return { cls, kind: 'must_use_linear_generic', files: { 'main.grl': `$linear struct Tok { id: u64 }\nfn drop_it<T>(x: T) { _ := x; }\nfn main() { drop_it(Tok { id: ${k} }); }\n` } };
    }
    return { cls, kind: 'must_use_result_stmt', files: { 'main.grl': `fn mk() -> u64!u64 { Ok(${k}) }\nfn main() { mk(); }\n` } };
  }

  // visibility (2-module)
  const variant = rng.int(0, 3);
  if (variant === 0) {
    return {
      cls,
      kind: 'vis_private_fn',
      multiMod: true,
      files: {
        'helper.grl': `module helper;\nfn secret() -> u64 { ${k} }\npub fn ok() -> u64 { secret() }\n`,
        'main.grl': `use helper;\nfn main() { _ := helper::secret(); }\n`,
      },
    };
  }
  if (variant === 1) {
    return {
      cls,
      kind: 'vis_private_field_read',
      multiMod: true,
      files: {
        'helper.grl': `module helper;\npub struct Vault { secret: u64 }\npub fn make() -> Vault { Vault { secret: ${k} } }\n`,
        'main.grl': `use helper;\nfn main() { b := helper::make(); _ := b.secret; }\n`,
      },
    };
  }
  if (variant === 2) {
    return {
      cls,
      kind: 'vis_private_struct',
      multiMod: true,
      files: {
        'helper.grl': `module helper;\nstruct Hidden { x: u64 }\npub fn ok() -> u64 { Hidden { x: ${k} }.x }\n`,
        'main.grl': `use helper;\nfn main() { _ := helper::Hidden { x: 1 }; }\n`,
      },
    };
  }
  return {
    cls,
    kind: 'vis_private_iface',
    multiMod: true,
    files: {
      'helper.grl': `module helper;\ninterface Priv { fn go(&self) -> u64; }\npub struct S { pub x: u64 }\nimpl Priv for S { fn go(&self) -> u64 { self.x + ${k} } }\n`,
      'main.grl': `use helper;\nfn run<T: helper::Priv>(t: &T) -> u64 { t.go() }\nfn main() { s := helper::S { x: 1 }; _ := run(&s); }\n`,
    },
  };
}

// ---------------------------------------------------------------------------
// Runners
// ---------------------------------------------------------------------------

// Batch and single-case replays must exercise the same paths. Only the files and
// expected case markers differ; an isolated pass cannot pardon a failed batch.
async function verifyValid(grail, dir, files, opts, indices = null) {
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  const main = join(dir, 'main.grl');
  const inputs = indices ? ['--module-root', dir, main] : [main];
  const problem = (kind, mode, r, prefix = '') => ({
    kind, mode, detail: `${prefix}rc=${r.code} sig=${r.signal} out=${r.stdout} err=${r.stderr}`.slice(0, 1200),
  });
  const compiler = (args, cache, timeout = 120_000) => runCmd(grail, args, {
    cwd: dir, timeout, env: { GRAIL_CACHE_DIR: join(dir, cache), GRAIL_CACHE_LOG: '1' },
  });
  const bad = r => r.code !== 0 || isCrash(r);
  try {
    const check = await compiler(['check', ...inputs], 'check');
    if (bad(check)) return problem('valid_check_fail', 'check', check);
    let expected;
    function compare(r, mode) {
      if (bad(r)) return problem('valid_run_fail', mode, r);
      if (expected === undefined) {
        if (indices) {
          const seen = [...r.stdout.matchAll(/^===CASE (\d+)===$/gm)].map(m => Number(m[1]));
          if (seen.length !== indices.length || seen.some((id, i) => id !== indices[i])) {
            return problem('valid_missing_cases', mode, r, `expected markers=${indices} got=${seen} `);
          }
        }
        expected = r.stdout;
      } else if (r.stdout !== expected) {
        return problem('valid_diff', mode, r, `expected=${JSON.stringify(expected).slice(0, 450)} `);
      }
      return null;
    }
    async function builds(tier, flags) {
      // Auto-std discovery may restart resolution and reuse intermediate units
      // within a single invocation. Start with no cache, require every generated
      // module in the miss list, then demand hits and no recompilation on reuse.
      if (existsSync(join(dir, tier))) return { kind: 'valid_cache_not_empty', mode: tier };
      const modules = Object.keys(files).map(n => n.slice(0, -4));
      for (const temperature of ['cold', 'warm']) {
        const mode = `${tier}-${temperature}`;
        // Share the cache, not the output. A no-op warm build must not run a stale executable.
        const bin = join(dir, mode);
        const b = await compiler(['build', '--cache', ...flags, ...inputs, '-o', bin], tier, 180_000);
        if (bad(b)) return problem('valid_build_fail', mode, b);
        // A second executable alone doesn't prove the warm path was exercised.
        const reports = [...`${b.stdout}\n${b.stderr}`.matchAll(/^grail: cache: (\d+) hit, (\d+) miss(?: \(([^)]+)\))?;/gm)];
        if (reports.length !== 1) return problem('valid_cache_report', mode, b);
        const hits = Number(reports[0][1]), misses = Number(reports[0][2]);
        if (temperature === 'cold') {
          const names = new Set((reports[0][3] ?? '').split(', '));
          if (misses < modules.length || modules.some(name => !names.has(name))) {
            return problem('valid_cache_cold', mode, b, `expected misses for ${modules}; `);
          }
        } else if (misses || hits < modules.length) {
          return problem('valid_cache_warm', mode, b, `expected at least ${modules.length} hits, 0 misses; `);
        }
        const failure = compare(await runCmd(bin, [], { cwd: dir, timeout: 60_000 }), mode);
        if (failure) return failure;
      }
      return null;
    }
    const native = await builds('native-dev', []);
    if (native) return native;
    const interp = compare(await compiler(['run', '--check', ...inputs], 'check'), 'interp');
    if (interp || opts.modes !== 'all') return interp;
    const release = await builds('llvm-release', ['--release']);
    if (release) return release;
    const ifaces = join(dir, 'ifaces');
    mkdirSync(ifaces);
    for (const verify of [false, true]) {
      const check = await compiler(['check', '--interface', ifaces, ...(verify ? ['--verify'] : []), ...inputs], 'interfaces');
      if (bad(check)) return problem('valid_iface_fail', verify ? 'iface-verify' : 'iface-emit', check);
      for (const name of ['interfaces.manifest', ...Object.keys(files).map(n => n.slice(0, -4) + '.iface')]) {
        const path = join(ifaces, name);
        if (!existsSync(path) || !statSync(path).isFile() || !statSync(path).size) {
          return problem('valid_iface_missing', verify ? 'iface-verify' : 'iface-emit', check, `${name}: `);
        }
      }
    }
    // Verification alone can't detect a consumer that links the wrong code.
    const client = join(dir, 'iface-client');
    const link = await compiler(['build', '--interface', ifaces, ...inputs, '-o', client], 'iface-link', 180_000);
    if (bad(link)) return problem('valid_iface_fail', 'iface-link', link);
    return compare(await runCmd(client, [], { cwd: dir, timeout: 60_000 }), 'iface-run');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function testValidProgram(grail, prog, idx, opts, scratchRoot) {
  const failure = await verifyValid(grail, join(scratchRoot, `v_${idx}`), prog.files, opts);
  const result = { family: prog.family, multiMod: prog.multiMod };
  return failure ? { ...result, ok: false, ...failure, idx, files: prog.files } : { ...result, ok: true };
}

function rewriteCaseAsModule(prog, caseId) {
  const modName = `c_${caseId}`;
  const helperName = `h_${caseId}`;
  const outFiles = {};
  let mainSrc = prog.files['main.grl'];
  if (prog.files['helper.grl']) {
    outFiles[`${helperName}.grl`] = prog.files['helper.grl'].replace(/^module\s+helper\s*;/m, `module ${helperName};`);
    mainSrc = mainSrc
      .replace(/^use\s+helper\s*;/m, `use ${helperName};`)
      .replace(/\bhelper::/g, `${helperName}::`);
  }
  mainSrc = mainSrc.replace(/\bfn\s+main\s*\(\s*\)/, 'pub fn run()');
  outFiles[`${modName}.grl`] = `module ${modName};\n${mainSrc}`;
  return { modName, outFiles };
}

// Shared by the exact Gate 4 regressions in the composition matrix.
export function validBatch(seed, indices) {
  const progs = indices.map(idx => ({ idx, prog: pairedCase(seed, idx).valid }));
  const files = {};
  const uses = [];
  const calls = [];
  for (const { idx, prog } of progs) {
    const { modName, outFiles } = rewriteCaseAsModule(prog, idx);
    Object.assign(files, outFiles);
    uses.push(`use ${modName};`);
    calls.push(`    println("===CASE ${idx}===");`);
    calls.push(`    ${modName}::run();`);
  }
  files['main.grl'] = `${uses.join('\n')}\n\nfn main() {\n${calls.join('\n')}\n}\n`;
  return { progs, files };
}

async function testValidBatch(grail, indices, opts, scratchRoot, batchId) {
  const { progs, files } = validBatch(opts.seed, indices);
  const failure = await verifyValid(grail, join(scratchRoot, `batch_${batchId}`), files, opts, indices);
  if (!failure) return progs.map(({ prog }) => ({ ok: true, family: prog.family, multiMod: prog.multiMod }));

  // Keep the entire reproducer (including the driver) exactly once. Isolation
  // is diagnostic only: a module interaction can disappear in every single case.
  console.error(`[batch ${batchId}] ${failure.kind} in ${failure.mode}; isolating ${indices.length} cases`);
  const isolated = [];
  for (const { idx, prog } of progs) {
    isolated.push(await testValidProgram(grail, prog, idx, opts, scratchRoot));
  }
  const result = { ok: false, family: 'batch', ...failure, idx: indices[0], indices, files };
  return { batchFailure: result, isolated };
}

// A later diagnostic's arrow cannot supply a missing primary location.
// Never join stdout and stderr into a synthetic diagnostic either.
export function firstError(stdout, stderr) {
  const errors = [];
  for (const stream of [stdout, stderr]) {
    const lines = stream.split(/\r?\n/);
    const i = lines.findIndex(s => /^error(?:\[|:)/.test(s));
    if (i < 0) continue;
    const code = /^error\[(E\d+)\]:/.exec(lines[i])?.[1];
    const site = /^\s*--> (.+):([1-9]\d*):([1-9]\d*)$/.exec(lines[i + 1] ?? '');
    errors.push({ code, path: site?.[1], line: Number(site?.[2]) });
  }
  return errors.length === 1 ? errors[0] : {};
}

async function testInvalidProgram(grail, prog, idx, opts, scratchRoot, role) {
  const dir = join(scratchRoot, `${role}_${idx}`);
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(prog.files)) {
    writeFileSync(join(dir, name), content);
  }
  const mainFile = join(dir, 'main.grl');
  try {
    // Only successful dependency checks are reusable. Every negative gets
    // its own sources and checker invocation; failures are never cached by
    // the driver. This store lives for one pool, separate from valid builds.
    const chk = await runCmd(grail, ['check', mainFile], { cwd: dir, env: { GRAIL_CACHE_DIR: join(scratchRoot, 'negative-cache') } });
    const out = `${chk.stdout}\n${chk.stderr}`;
    if (isCrash(chk)) {
      return { ok: false, kind: 'invalid_crash', cls: prog.cls, mutKind: prog.kind, idx, detail: out.trim().slice(0, 600), files: prog.files };
    }
    if (chk.code === 0) {
      return { ok: false, kind: 'invalid_accepted', cls: prog.cls, mutKind: prog.kind, idx, detail: out.trim().slice(0, 600), files: prog.files };
    }
    const primary = firstError(chk.stdout, chk.stderr);
    if (prog.code && (primary.code !== prog.code || primary.path !== mainFile || primary.line !== prog.line)) {
      return { ok: false, kind: 'invalid_wrong_diagnostic', cls: prog.cls, mutKind: prog.kind, idx,
        detail: `wanted ${prog.code} at main.grl:${prog.line}: ${out.trim().slice(0, 600)}`, files: prog.files };
    }
    if (opts.requireCode && !primary.code) {
      const firstErr = out.split('\n').find(l => l.startsWith('error')) || out.trim().slice(0, 200);
      return { ok: false, kind: 'invalid_no_code', cls: prog.cls, mutKind: prog.kind, idx, detail: firstErr, files: prog.files };
    }
    return { ok: true, cls: prog.cls, mutKind: prog.kind, code: primary.code ?? null };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const i = next++;
      if (i >= items.length) break;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const t0 = Date.now();
  const grail = opts.grail || buildCompiler();
  if (!existsSync(grail)) {
    console.error(`compiler not found: ${grail}`);
    process.exit(2);
  }
  const scratchRoot = mkdtempSync(join(tmpdir(), 'grail-fuzz-diff-'));
  const failures = [];

  try {
    let validIndices = [];
    let invalidIndices = [];
    if (opts.only) {
      const [half, rawIdx] = opts.only.split(':');
      const idx = Number(rawIdx);
      if (half === 'valid') validIndices = [idx];
      else if (half === 'invalid') invalidIndices = [idx];
      else throw new Error(`bad --only value: ${opts.only}`);
    } else {
      validIndices = Array.from({ length: opts.count }, (_, i) => opts.startIndex + i);
      invalidIndices = Array.from({ length: opts.invalid }, (_, i) => opts.startIndex + i);
    }

    let validDone = 0;
    let validRes;
    if (opts.batch > 1 && validIndices.length > 0) {
      const chunks = [];
      for (let i = 0; i < validIndices.length; i += opts.batch) {
        chunks.push(validIndices.slice(i, i + opts.batch));
      }
      const chunkRes = await runPool(chunks, opts.jobs, async (chunk, ci) => {
        const res = await testValidBatch(grail, chunk, opts, scratchRoot, ci);
        validDone += chunk.length;
        if (opts.progress > 0 && (validDone % opts.progress < chunk.length || validDone === validIndices.length)) {
          const dt = ((Date.now() - t0) / 1000).toFixed(1);
          console.error(`[progress] valid ${validDone}/${validIndices.length} (${(validDone / Math.max(0.1, (Date.now() - t0) / 1000)).toFixed(1)}/s, ${dt}s)`);
        }
        return res;
      });
      validRes = [];
      for (const chunk of chunkRes) {
        if (chunk.batchFailure) {
          failures.push(chunk.batchFailure);
          failures.push(...chunk.isolated.filter(r => !r.ok));
          // None of this batch has passed *all* required paths.
          validRes.push(...chunk.isolated.map(() => ({ ok: false, reported: true })));
        } else {
          validRes.push(...chunk);
        }
      }
    } else {
      validRes = await runPool(validIndices, opts.jobs, async idx => {
        const prog = pairedCase(opts.seed, idx).valid;
        const r = await testValidProgram(grail, prog, idx, opts, scratchRoot);
        validDone++;
        if (opts.progress > 0 && (validDone % opts.progress === 0 || validDone === validIndices.length)) {
          const dt = ((Date.now() - t0) / 1000).toFixed(1);
          console.error(`[progress] valid ${validDone}/${validIndices.length} (${(validDone / Math.max(0.1, (Date.now() - t0) / 1000)).toFixed(1)}/s, ${dt}s)`);
        }
        return r;
      });
    }

    let invalidDone = 0;
    const invalidRes = await runPool(invalidIndices, opts.jobs, async idx => {
      const pair = pairedCase(opts.seed, idx);
      const r = await testInvalidProgram(grail, pair.invalid, idx, opts, scratchRoot, 'inv');
      const control = await testInvalidProgram(grail, generateInvalid(opts.seed, idx), idx, opts, scratchRoot, 'control');
      if (!control.ok) failures.push(control);
      invalidDone++;
      if (opts.progress > 0 && (invalidDone % opts.progress === 0 || invalidDone === invalidIndices.length)) {
        const dt = ((Date.now() - t0) / 1000).toFixed(1);
        console.error(`[progress] invalid ${invalidDone}/${invalidIndices.length} (${dt}s)`);
      }
      return !control.ok && r.ok ? { ok: false, reported: true } : r;
    });

    const validPassed = validRes.filter(r => r.ok).length;
    const invalidPassed = invalidRes.filter(r => r.ok).length;
    for (const r of [...validRes, ...invalidRes]) {
      if (!r.ok && !r.reported) failures.push(r);
    }

    if (opts.keepFailures && failures.length > 0) {
      mkdirSync(opts.keepFailures, { recursive: true });
      for (const f of failures.slice(0, 50)) {
        // A paired case and its control can fail with the same kind/class/index.
        const sub = mkdtempSync(join(opts.keepFailures, `${f.kind}_${f.cls || f.family}_${f.idx}-`));
        for (const [name, content] of Object.entries(f.files || {})) {
          writeFileSync(join(sub, name), content);
        }
        writeFileSync(join(sub, 'failure.json'), JSON.stringify({ ...f, files: undefined }, null, 2) + '\n');
      }
    }

    // Group distinct findings
    const groups = new Map();
    for (const f of failures) {
      const key = `${f.kind} | ${f.cls || f.family} | ${f.mutKind || f.mode} | ${String(f.detail).split('\n')[0].slice(0, 120)}`;
      const entry = groups.get(key) || { key, count: 0, sample: f };
      entry.count++;
      groups.set(key, entry);
    }

    const elapsedSec = ((Date.now() - t0) / 1000).toFixed(2);
    const summary = {
      seed: opts.seed,
      paired: true,
      startIndex: opts.startIndex,
      batch: opts.batch,
      requireCode: opts.requireCode,
      grail,
      hostTarget,
      modes: opts.modes,
      elapsedSec: Number(elapsedSec),
      valid: { total: validRes.length, passed: validPassed, failed: validRes.length - validPassed },
      invalid: { total: invalidRes.length, passed: invalidPassed, failed: invalidRes.length - invalidPassed },
      distinctFindings: [...groups.values()].map(g => ({ count: g.count, key: g.key })),
    };

    if (opts.jsonOut) {
      writeFileSync(opts.jsonOut, JSON.stringify(summary, null, 2) + '\n');
    }

    console.log(`fuzz-differential (seed=${opts.seed}, modes=${opts.modes}, ${elapsedSec}s):`);
    console.log(`  valid:   ${validPassed}/${validRes.length} agreed across all backends`);
    console.log(`  invalid: ${invalidPassed}/${invalidRes.length} refused cleanly with code`);
    if (groups.size > 0) {
      console.log(`  distinct findings (${groups.size}):`);
      for (const g of groups.values()) {
        console.log(`    [${g.count}x] ${g.key}`);
      }
      process.exitCode = 1;
    }
  } finally {
    rmSync(scratchRoot, { recursive: true, force: true });
  }
}

if (import.meta.main) await main();
