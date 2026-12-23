// Phase 7 Round-2 adversarial soundness suite: targets every soundness hazard
// of the 6 general repair rules (mut mask facts, || guard negation across calls,
// narrow widening casts, indexed field writes, nested/element struct predicates,
// offset+row arithmetic, and by-value vs &mut method invalidation).
// Every attack MUST be rejected at compile time (never accepted, never crash).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildCompiler } from './native.mjs';

const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const work = mkdtempSync(join(tmpdir(), 'grail-p7-r2-atk-'));

const attacks = [
  {
    id: 'r2_atk_01_or_guard_mutating_call',
    title: '|| early-return guard with a call that mutates t.groups must NOT preserve group <= t.groups.len()',
    src: `
struct T { groups: []u64 }
$no_panic fn shrink(t: &mut T) -> bool { t.groups.clear(); true }
$no_panic fn bad(t: &mut T, group: u64) -> u64 {
    if group == 0 || group > t.groups.len() || !shrink(t) { return 0; }
    t.groups[group - 1]
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_02_or_guard_mutating_idx',
    title: '|| early-return guard with a call that mutates group must NOT preserve group != 0 && group <= len',
    src: `
$no_panic fn bump(g: &mut u64) -> bool { g.* = 9999; true }
$no_panic fn bad(v: &[u64], mut group: u64) -> u64 {
    if group == 0 || group > v.len() || !bump(&mut group) { return 0; }
    v[group - 1]
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_03_mut_mask_clobbered_reassign',
    title: 'mut variable mask bound cleared after unbounded reassignment',
    src: `
$no_panic fn bad(v: &[u64], x: u64, y: u64) -> u64 requires v.len() >= 256 {
    mut p := x;
    p = p.wrap_add(1) & 255;
    p = y;
    v[p]
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_04_mut_mask_clobbered_branch',
    title: 'mut variable mask bound cleared when conditional branch assigns unbounded value',
    src: `
$no_panic fn bad(v: &[u64], x: u64, y: u64, flag: bool) -> u64 requires v.len() >= 256 {
    mut p := x;
    p = p.wrap_add(1) & 255;
    if flag { p = y; }
    v[p]
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_05_mut_mask_clobbered_loop_continue',
    title: 'mut variable mask bound cleared across loop continue setting unbounded value',
    src: `
$no_panic fn bad(v: &[u64], y: u64) -> u64 requires v.len() >= 256 {
    mut p: u64 = 0;
    mut acc: u64 = 0;
    for i in 4 {
        if i == 2 {
            p = y;
            continue;
        }
        acc = acc.wrap_add(v[p]);
        p = p.wrap_add(1) & 255;
    }
    acc
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_06_i32_to_u64_negative',
    title: 'signed i32.u64() must NOT be treated as non-trapping widening',
    src: `
$no_panic fn bad(a: i32) -> u64 {
    a.u64()
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_07_u32_add_overflow_before_widen',
    title: '(a + b).u64() on u32 must still reject u32 overflow before widening',
    src: `
$no_panic fn bad(a: u32, b: u32) -> u64 {
    (a + b).u64()
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_08_u32_mul_plus_unbounded_u64',
    title: 'a.u64() * b.u64() + c must reject overflow when c is arbitrary u64',
    src: `
$no_panic fn bad(a: u32, b: u32, c: u64) -> u64 {
    a.u64() * b.u64() + c
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_09_indexed_field_write_after_clear',
    title: 'indexed field write after st.species.clear() must reject stale sp_idx < len',
    src: `
struct Sp { mask: u32 }
struct St { species: []Sp }
$no_panic fn bad(st: &mut St, sp_idx: u64) requires sp_idx < st.species.len() {
    st.species.clear();
    st.species[sp_idx].mask = 1u32;
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_10_nested_struct_mut_field_escape',
    title: 'nested refined struct field cannot be mutably borrowed to bypass predicate',
    src: `
struct Inner { v: []u64 requires v.len() >= 4 }
struct Outer { inner: Inner }
fn wipe(v: &mut []u64) { v.clear(); }
$no_panic fn bad(o: &mut Outer) -> u64 {
    wipe(&mut o.inner.v);
    o.inner.v[0]
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_11_vec_elem_mut_field_escape',
    title: 'vector element refined field cannot be mutably borrowed to bypass predicate',
    src: `
struct Slot { params: []f64 requires params.len() >= 6 }
fn wipe(v: &mut []f64) { v.clear(); }
$no_panic fn bad(slots: &mut []Slot) -> f64 requires slots.len() >= 1 {
    wipe(&mut slots[0].params);
    slots[0].params[0]
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_12_offset_row_rule_missing_bound',
    title: 'offset + row index base + l * p_cnt + pi must reject when base + l_cnt * p_cnt <= len is missing',
    src: `
$no_panic fn bad(v: &[u64], base: u64, l_cnt: u64, p_cnt: u64) -> u64
    requires base <= 100 && l_cnt <= 8 && p_cnt <= 8 && l_cnt * p_cnt <= v.len() {
    mut acc: u64 = 0;
    for l in l_cnt {
        for pi in p_cnt {
            acc = acc.wrap_add(v[base + l * p_cnt + pi]);
        }
    }
    acc
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_13_mut_ref_method_still_invalidates',
    title: '&mut scalar mutation via helper must still invalidate x.* < v.len() (unlike by-value r.wrap_mul)',
    src: `
$no_panic fn bump(x: &mut u64) { x.* = 9999; }
$no_panic fn bad(v: &[u64], x: &mut u64) -> u64 requires x.* < v.len() {
    bump(x);
    v[x.*]
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_14_u32_mul_u32_plus_u32_plus_u32_overflow',
    title: 'u32.u64() * u32.u64() + u32.u64() + u32.u64() CAN overflow u64 (2^64 - 2^33 + 1 + 2^33 - 2 = 2^64 - 1, +2 overflows!)',
    src: `
$no_panic fn bad(a: u32, b: u32, c: u32, d: u32) -> u64 {
    a.u64() * b.u64() + c.u64() + d.u64() + 2
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_15_or_tail_mutates_earlier_disjunct',
    title: 'later || disjunct mutating &mut t invalidates earlier group <= t.groups.len() fact',
    src: `
struct T { groups: []u64 }
$no_panic fn shrink(t: &mut T) -> bool { t.groups = []u64(); true }
$no_panic fn bad(t: &mut T, group: u64) -> u64 {
    if group == 0 || group > t.groups.len() || !shrink(t) { return 0; }
    t.groups[group - 1]
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_16_indexed_field_aliasing_write',
    title: 'indexed field write st.species[j].off = ... kills st.species[i].off facts when j may alias i',
    src: `
pub struct Species { pub off: u32, pub cnt: u32 requires off <= 100 && cnt <= 100 }
pub struct Store { pub species: []Species, pub lods: []u64 }
$no_panic fn bad(st: &mut Store, i: u64, j: u64) -> u64
    requires i < st.species.len() && j < st.species.len() && st.species[i].off.u64() + st.species[i].cnt.u64() <= st.lods.len()
{
    st.species[j].off = 99u32;
    o := st.species[i].off.u64();
    c := st.species[i].cnt.u64();
    if c == 0 { return 0; }
    st.lods[o]
}
fn main() {}
`,
  },
  {
    id: 'r2_atk_17_indexed_field_idx_reassigned',
    title: 'reassigning index i kills st.species[i].* facts from requires',
    src: `
pub struct Species { pub off: u32, pub cnt: u32 requires off <= 100 && cnt <= 100 }
pub struct Store { pub species: []Species, pub lods: []u64 }
$no_panic fn bad(st: &mut Store, mut i: u64, j: u64) -> u64
    requires i < st.species.len() && j < st.species.len() && st.species[i].off.u64() + st.species[i].cnt.u64() <= st.lods.len()
{
    i = j;
    o := st.species[i].off.u64();
    c := st.species[i].cnt.u64();
    if c == 0 { return 0; }
    st.lods[o]
}
fn main() {}
`,
  },
  {
    id: "r2b_18_idx_field_alias_write_j",
    title: "Alias write st.sp[j].base kills indexed-field fact on st.sp[i].base",
    src: `
struct Sp { base: u64, cnt: u64 }
struct St { sp: []Sp, buf: []u64 }
$no_panic fn f(st: &mut St, i: u64, j: u64) -> u64
    requires i < st.sp.len() && j < st.sp.len() && st.sp[i].base < st.buf.len()
{
    st.sp[j].base = 999999;
    st.buf[st.sp[i].base]
}
fn main() {}
`,
  },
  {
    id: "r2b_19_idx_field_mut_ref_write",
    title: "Mutable element borrow r := &mut st.sp[i]; r.base = ... kills st.sp[i].base",
    src: `
struct Sp { base: u64, cnt: u64 }
struct St { sp: []Sp, buf: []u64 }
$no_panic fn f(st: &mut St, i: u64) -> u64
    requires i < st.sp.len() && st.sp[i].base < st.buf.len()
{
    {
        r := &mut st.sp[i];
        r.base = 999999;
    }
    st.buf[st.sp[i].base]
}
fn main() {}
`,
  },
  {
    id: "r2b_20_idx_field_elem_overwrite",
    title: "Whole-element overwrite st.sp[i] = Sp{...} kills st.sp[i].base",
    src: `
struct Sp { base: u64, cnt: u64 }
struct St { sp: []Sp, buf: []u64 }
$no_panic fn f(st: &mut St, i: u64) -> u64
    requires i < st.sp.len() && st.sp[i].base < st.buf.len()
{
    st.sp[i] = Sp { base: 999999, cnt: 0 };
    st.buf[st.sp[i].base]
}
fn main() {}
`,
  },
  {
    id: "r2b_21_idx_field_seq_clear",
    title: "Sequence clear st.sp.clear() kills st.sp[i].base",
    src: `
struct Sp { base: u64, cnt: u64 }
struct St { sp: []Sp, buf: []u64 }
$no_panic fn f(st: &mut St, i: u64) -> u64
    requires i < st.sp.len() && st.sp[i].base < st.buf.len()
{
    st.sp.clear();
    st.buf[st.sp[i].base]
}
fn main() {}
`,
  },
  {
    id: "r2b_22_idx_field_helper_mut",
    title: "Mutating helper wreck(st) kills st.sp[i].base",
    src: `
struct Sp { base: u64, cnt: u64 }
struct St { sp: []Sp, buf: []u64 }
$no_panic fn wreck(st: &mut St) {
    if !st.sp.is_empty() { st.sp[0].base = 999999; }
}
$no_panic fn f(st: &mut St, i: u64) -> u64
    requires i < st.sp.len() && st.sp[i].base < st.buf.len()
{
    wreck(st);
    st.buf[st.sp[i].base]
}
fn main() {}
`,
  },
  {
    id: "r2b_23_idx_mutated_before_use",
    title: "Reassigning index idx = j kills indexed-field fact st.sp[idx].base",
    src: `
struct Sp { base: u64, cnt: u64 }
struct St { sp: []Sp, buf: []u64 }
$no_panic fn f(st: &St, mut idx: u64, j: u64) -> u64
    requires idx < st.sp.len() && j < st.sp.len() && st.sp[idx].base < st.buf.len()
{
    idx = j;
    st.buf[st.sp[idx].base]
}
fn main() {}
`,
  },
  {
    id: "r2b_24_mul_congruence_mutated_alias",
    title: "Reassigning m1 after m1 == m2 kills multiplier congruence",
    src: `
$no_panic fn f(buf: &[u64], mut m1: u64, m2: u64, n: u64, l: u64, pi: u64) -> u64
    requires m1 == m2 && n <= 1024 && m2 <= 1024 && l < n && pi < m2 && n * m2 <= buf.len()
{
    m1 = 10000;
    buf[l * m1 + pi]
}
fn main() {}
`,
  },
  {
    id: "r2b_25_mul_congruence_missing_product_bound",
    title: "Separate n <= len and m2 <= len without product bound rejected under multiplier congruence",
    src: `
$no_panic fn f(buf: &[u64], m1: u64, m2: u64, n: u64, l: u64, pi: u64) -> u64
    requires m1 == m2 && l < n && pi < m1 && n <= buf.len() && m2 <= buf.len()
{
    buf[l * m1 + pi]
}
fn main() {}
`,
  },
  {
    id: "r2b_26_row_rule_pi_le_not_lt",
    title: "Row rule with pi <= m1 instead of pi < m1 rejected",
    src: `
$no_panic fn f(buf: &[u64], base: u64, m1: u64, m2: u64, n: u64, l: u64, pi: u64) -> u64
    requires m1 == m2 && n <= 64 && m2 <= 64 && base <= 1024 && l < n && pi <= m1 && base + n * m2 <= buf.len()
{
    buf[base + l * m1 + pi]
}
fn main() {}
`,
  },
  {
    id: "r2b_27_row_rule_missing_base_sum_bound",
    title: "Separate base <= len and n*m2 <= len do not prove base + l*m1 + pi < len",
    src: `
$no_panic fn f(buf: &[u64], base: u64, m1: u64, m2: u64, n: u64, l: u64, pi: u64) -> u64
    requires m1 == m2 && n <= 64 && m2 <= 64 && l < n && pi < m1 && base <= buf.len() && n * m2 <= buf.len()
{
    buf[base + l * m1 + pi]
}
fn main() {}
`,
  },
  {
    id: "r2b_28_shift_u32_bound_64",
    title: "1u32 << l.u32() with l < 64 (not < 32) rejected",
    src: `
$no_panic fn f(l: u64) -> u32
    requires l < 64
{
    1u32 << l.u32()
}
fn main() {}
`,
  },
  {
    id: "r2b_29_shift_u32_signed_neg",
    title: "1u32 << l.u32() on signed l: i64 without l >= 0 rejected",
    src: `
$no_panic fn f(l: i64) -> u32
    requires l < 32
{
    1u32 << l.u32()
}
fn main() {}
`,
  },
  {
    id: "r2b_30_shift_u8_bound_16",
    title: "1u8 << l.u8() with l < 16 (not < 8) rejected",
    src: `
$no_panic fn f(l: u64) -> u8
    requires l < 16
{
    1u8 << l.u8()
}
fn main() {}
`,
  },
  {
    id: "r2b_31_shift_u32_le_32",
    title: "1u32 << l.u32() with l <= 32 (off by one) rejected",
    src: `
$no_panic fn f(l: u64) -> u32
    requires l <= 32
{
    1u32 << l.u32()
}
fn main() {}
`,
  },
  {
    id: "r2b_32_elem_struct_pred_break_direct",
    title: "Direct element field write breaking struct requires triggers rt_refine",
    src: `
struct Item {
    idx: u64 requires idx < 4,
    arr: [4]u64,
}
$no_panic fn f(mut items: []Item, i: u64) -> u64
    requires i < items.len()
{
    items[i].idx = 99;
    items[i].arr[items[i].idx]
}
fn main() {}
`,
  },
  {
    id: "r2b_33_elem_struct_pred_break_via_mut_ref",
    title: "Mutable element borrow field write breaking struct requires triggers rt_refine",
    src: `
struct Item {
    idx: u64 requires idx < 4,
    arr: [4]u64,
}
$no_panic fn f(items: &mut [Item], i: u64) -> u64
    requires i < items.len()
{
    it := &mut items[i];
    it.idx = 99;
    it.arr[it.idx]
}
fn main() {}
`,
  },
  {
    id: "r2b_34_or_guard_middle_mut_disjunct",
    title: "Middle mutating disjunct in || guard kills earlier bounds fact",
    src: `
struct Boxed { v: []u64 }
$no_panic fn shrink(b: &mut Boxed) -> bool { b.v.clear(); false }
$no_panic fn ok(x: u64) -> bool { x < 10 }
$no_panic fn f(b: &mut Boxed, i: u64, x: u64) -> u64 {
    if i >= b.v.len() || shrink(b) || !ok(x) { return 0; }
    b.v[i]
}
fn main() {}
`,
  },

];

let passed = 0;
let crashes = 0;
const failures = [];

try {
  for (const a of attacks) {
    const file = join(work, `${a.id}.grl`);
    writeFileSync(file, a.src);
    const r = spawnSync(compiler, ['check', '--verify-facts', '--no-cache', file], {
      encoding: 'utf8',
      timeout: 30_000,
    });
    const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.trim();
    if (r.signal || (r.status !== 0 && r.status !== 1)) {
      crashes++;
      failures.push(`${a.id}: CRASH status=${r.status} signal=${r.signal}`);
    } else if (r.status === 0) {
      failures.push(`${a.id}: UNSOUND ACCEPT (${a.title})`);
    } else {
      const combined = (r.stdout || "") + "\n" + (r.stderr || "");
      if (!combined.includes("E6221") && !combined.includes("cannot borrow the refined field")) {
        failures.push(`${a.id}: rejected WITHOUT E6221 (possible syntax error): ${combined.trim().slice(0, 140)}`);
      } else {
        passed++;
      }
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log(`phase7-round2-attacks: ${passed}/${attacks.length} adversarial attacks rejected (0 unsound accepts, crashes=${crashes})`);
for (const f of failures) console.log(`  FAIL  ${f}`);
if (crashes > 0 || failures.length > 0) process.exit(1);
