// Phase 2 (design-completion.md L159): Every removed spelling has a compile error naming its
// replacement. Runs every removed spelling through `grail check --no-cache` and checks both
// rejection (exit 1, no crash) and replacement guidance in the diagnostic text.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { buildCompiler } from './native.mjs';

const compiler = process.env.GRAIL_COMPILER || buildCompiler();

const cases = [
  // S1: Box<T> / Box::new replaces ^T / ^expr
  { name: 'S1_caret_type', src: 'fn f(p: ^u64) -> u64 { p.* }\nfn main() {}\n', want: 'Box<T>' },
  { name: 'S1_caret_dyn', src: 'interface S { fn g(&self) -> u64; }\nfn f(p: ^dyn S) -> u64 { p.g() }\nfn main() {}\n', want: 'Box<dyn I>' },
  { name: 'S1_caret_expr', src: 'fn main() { p := ^42u64; _ := p; }\n', want: 'Box::new' },

  // S2: prefix $effect on callable types & drop($...)
  { name: 'S2_fn_angle_eff', src: 'fn f(g: Fn<no_alloc>() -> u64) -> u64 { g() }\nfn main() {}\n', want: '$no_alloc Fn' },
  { name: 'S2_fnptr_angle_eff', src: 'fn f(g: fn<no_alloc>() -> u64) -> u64 { g() }\nfn main() {}\n', want: '$no_alloc Fn' },
  { name: 'S2_drop_no_dollar', src: 'fn f(g: FnOnce<drop(no_block)>() -> u64) -> u64 { g() }\nfn main() {}\n', want: 'drop($no_block)' },
  { name: 'S2_eff_plus', src: 'fn f<$E = $no_alloc + $no_block>() {}\nfn main() {}\n', want: '$no_alloc $no_suspend' },
  { name: 'S2_extern_c_blocking', src: 'extern "C" blocking fn usleep(us: u32) -> i32;\nfn main() {}\n', want: '$blocking extern "C"' },

  // S5: f-string-only println
  { name: 'S5_println_num', src: 'fn main() { println(42); }\n', want: 'println(f"' },
  { name: 'S5_println_fmt', src: 'fn main() { x := 1; println("{}", x); }\n', want: 'f-string' },

  // S6: struct update T { f: v, ..base } replaces `base with { ... }`
  { name: 'S6_with_update', src: 'struct C { a: u64, b: u64 }\nfn main() { c := C { a: 1, b: 2 }; d := c with { a: 3 }; _ := d; }\n', want: '..base' },

  // S7: .to_string() / .to_text_lossy() / .clone() / .to_vec() replace .text() / .copy()
  { name: 'S7_text_method', src: 'fn main() { s := "hi".text(); println(s); }\n', want: '.to_string()' },
  { name: 'S7_bytes_text', src: 'fn main() { b := b"hi".to_vec(); s := b.text(); println(s); }\n', want: '.to_text_lossy()' },
  { name: 'S7_copy_method', src: 'fn main() { v := []u64[1, 2]; w := v.copy(); _ := w; }\n', want: '.clone()' },
  { name: 'S7_copy_free', src: 'fn main() { s := copy("hi"); println(s); }\n', want: 'to_string' },

  // S8: $linear replaces bare `linear` keyword
  { name: 'S8_linear_struct', src: 'linear struct Tok { id: u64 }\nfn main() {}\n', want: '$linear' },
  { name: 'S8_linear_tparam', src: 'fn id<linear T>(x: T) -> T { x }\nfn main() {}\n', want: '$linear' },

  // S9: &[T] replaces &[]T
  { name: 'S9_ref_vec', src: 'fn f(v: &[]u64) -> u64 { v.len() }\nfn main() {}\n', want: '&[T]' },

  // S10: mem::replace replaces universal x.replace(v)
  { name: 'S10_method_replace', src: 'fn main() { mut x := 1u64; old := x.replace(2); println(f"{old}"); }\n', want: 'mem::replace' },

  // S11: a.pow(b) replaces a ** b
  { name: 'S11_starstar', src: 'fn main() { x := 2 ** 3; println(f"{x}"); }\n', want: '.pow(' },

  // S21: extern "C" fn / pub(package) / !T
  { name: 'S21_cfn', src: 'fn f(cb: cfn(i64) -> i64) -> i64 { cb(1) }\nfn main() {}\n', want: 'extern "C" fn' },
  { name: 'S21_pub_crate', src: 'pub(crate) fn f() -> u64 { 1 }\nfn main() {}\n', want: 'pub(package)' },
  { name: 'S21_error_bang', src: 'fn f() -> error!u64 { 1 }\nfn main() {}\n', want: '!T' },

  // Phase 2 deletions: keep, byval, $pure, $bounded, core::using*
  { name: 'DEL_keep', src: 'fn f(g: Fn<keep>() -> u64) -> u64 { g() }\nfn main() {}\n', want: 'Box<Fn' },
  { name: 'DEL_byval', src: '$c struct R { a: i32 }\nextern "C" fn f(r: byval R) -> i32;\nfn main() {}\n', want: 'CPtr' },
  { name: 'DEL_pure', src: '$pure fn f() -> u64 { 1 }\nfn main() { _ := f(); }\n', want: 'name required effects explicitly' },
  { name: 'DEL_bounded', src: '$bounded fn f() -> u64 { 1 }\nfn main() { _ := f(); }\n', want: 'was removed' },
  { name: 'DEL_core_using', src: 'fn main() { _ := core::using(1, |x| x); }\n', want: 'defer' },

  // Phase 3 removals: S3 bare variant & S4 bare result type patterns
  { name: 'S3_bare_variant_match', src: 'enum Color { Red, Blue }\nfn f(c: Color) -> u64 { match c { Red => 1, Blue => 2 } }\nfn main() {}\n', want: 'unreachable' },
  { name: 'S4_bare_type_result', src: 'fn f() -> string!u64 { 1 }\nfn main() { match f() { n: u64 => {}, e: string => {} } }\n', want: 'Ok(v)' },
  { name: 'S4_bare_type_erased', src: 'fn f() -> !u64 { 1 }\nfn main() { match f() { n: u64 => {}, e: error => {} } }\n', want: 'Ok(v)' },
  { name: 'S4_unit_result', src: 'fn f() -> string!() { () }\nfn main() { match f() { () => {}, Err(_) => {} } }\n', want: 'Ok(())' },

  // Prior removals still enforced cleanly
  { name: 'OLD_let', src: 'fn main() { let x = 1; _ := x; }\n', want: ':=' },
  { name: 'OLD_if_let', src: 'fn main() { x: u64? = Some(1); if let Some(v) = x { println(f"{v}"); } }\n', want: 'if Pat := expr' },
  { name: 'OLD_post_vec', src: 'fn f(v: u64[]) -> u64 { v.len() }\nfn main() {}\n', want: '[]T' },
];

const work = mkdtempSync(join(tmpdir(), 'grail-removed-'));
const failures = [];
let hinted = 0;

try {
  for (const c of cases) {
    const file = join(work, `${c.name}.grl`);
    writeFileSync(file, c.src);
    const r = spawnSync(compiler, ['check', '--no-cache', file], { encoding: 'utf8', timeout: 30_000 });
    const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
    if (r.status !== 1) {
      failures.push(`${c.name}: expected exit 1, got ${r.status}: ${out.trim().slice(0, 140)}`);
      continue;
    }
    const okHint = out.toLowerCase().includes(c.want.toLowerCase());
    if (okHint) {
      hinted++;
    } else {
      failures.push(`${c.name}: diagnostic missing replacement ${JSON.stringify(c.want)}:\n  ${out.trim().slice(0, 220)}`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`removed-spellings: ${failures.length} failure(s):\n  ` + failures.join('\n  '));
  process.exit(1);
}
console.log(`removed-spellings: ${cases.length}/${cases.length} rejected cleanly (${hinted}/${cases.length} name replacement)`);
