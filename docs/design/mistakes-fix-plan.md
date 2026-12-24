# Cross-Language Mistakes Fix-Guidance Plan (Confidence L278)

**Baseline (`bun tools/test-mistakes.mjs --report-gaps`):** `90/90` rejected at the exact source line with `0` crashes (`30` Rust, `30` Go, `30` C++); `codes=46/90`, `help=10/90`, `fix_guidance=23/90`.
**Goal:** Drive `bun tools/test-mistakes.mjs --strict-fixes` to **90/90** before Phase 9 closes by clustering the remaining 67 cases into six small, reusable compiler hint tables (~80 lines total in `compiler/native.grl`).

**Status (landed):** `bun tools/test-mistakes.mjs --strict-fixes` passes: `90/90` rejected at exact line, `0` crashes, `codes=46/90`, `help=77/90`, `fix_guidance=90/90`; all six hint tables are implemented generically in `compiler/native.grl` (`hint_foreign_type`, `hint_foreign_call`, `hint_foreign_ident`, `hint_foreign_keyword` / `hint_foreign_expected`, `hint_foreign_not_name`, `hint_no_method`, `hint_type_mismatch`).

---

## 1. Unknown Type Name Hint Table (`E0003`, 14 cases)
In the unknown-type failure path, attach a `= help:` line for common Rust/Go/C++ type names:

| Mistake Case(s) | Spelled Type | Suggested `= help:` |
|---|---|---|
| `rust_04_vec_type` | `Vec` | `use []T for a growable vector` |
| `rust_05_String_type` | `String` | `use string (lowercase)` |
| `rust_06_Option_type` | `Option` | `use T? for an optional value` |
| `rust_07_Result_type` | `Result` | `use E!T or !T for a fallible result` |
| `rust_16_usize` | `usize` | `use u64 for sizes and indices` |
| `rust_17_isize` | `isize` | `use i64 for signed word-sized integers` |
| `go_16_map_syntax` | `map` | `use [K: V] for a hash map` |
| `go_17_int_type` | `int` | `use i64 (or u64 for unsigned)` |
| `go_18_float64_type`, `cpp_16_double_type` | `float64`, `double` | `use f64` |
| `cpp_17_float_type` | `float` | `use f32` |
| `go_19_byte_type` | `byte` | `use u8` |
| `cpp_02_void_ret` | `void` | `use () or omit the -> return type` |
| `cpp_18_uint64_t` | `uint64_t` | `use u64` |
| `cpp_15_std_vector` | `std::vector` | `use []T for a growable vector` |

## 2. Top-Level Foreign Keyword Hint Table (9 cases)
In the top-level declaration parser (`expected 'fn', found ...`):

| Mistake Case | Token | Suggested `= help:` |
|---|---|---|
| `rust_08_trait_kw` | `trait` | `write interface Name { ... }` |
| `go_01_func_kw` | `func` | `write fn name(...)` |
| `go_02_package_kw`, `cpp_04_namespace_kw` | `package`, `namespace` | `write module name;` |
| `go_03_import_kw` | `import` | `write use module_name;` |
| `cpp_01_int_main` | `int` (before `main(`) | `write fn main() { ... }` |
| `cpp_03_class_kw` | `class` | `write struct Name { ... } and impl Name { ... }` |
| `cpp_14_template_kw` | `template` | `write generic parameters after the name: fn f<T>(...) or struct S<T>` |
| `cpp_26_extern_block` | `extern {` | `write extern "C" fn name(...); on each foreign declaration` |
| `go_05_type_struct` | `type T struct` | `write struct T { ... } directly` |

## 3. Undefined Name / Foreign Statement Hint Table (`E0001`, 16 cases)
In statement/expression identifier resolution:

| Mistake Case(s) | Identifier / Context | Suggested `= help:` |
|---|---|---|
| `rust_11_println_bang` | `println` followed by `!` | `write println(...) without ! (Grail has no macros)` |
| `rust_12_vec_macro` | `vec` followed by `!` | `write []T[a, b, c] for a vector literal` |
| `rust_22_move_closure` | `move` before `\|` | `write [move x] \|...\| for an explicit move capture` |
| `go_04_var_kw`, `cpp_06_auto_kw` | `var`, `auto` | `write x := value or mut x := value` |
| `go_06_nil`, `go_10_not_nil`, `cpp_08_nullptr`, `cpp_09_NULL` | `nil`, `nullptr`, `NULL` | `use None for an absent T? value (or CPtr::null() in unsafe FFI)` |
| `go_11_switch_case` | `switch` | `use match expr { pat => ... }` |
| `go_12_go_spawn` | `go` | `use task_scope(\|sc\| { sc.spawn(...); }) or thread::spawn(...)` |
| `cpp_10_new_op` | `new` | `construct structs directly (T { ... }) or heap-box with Box::new(v)` |
| `cpp_11_delete_op` | `delete` | `Grail frees owned values automatically when they leave scope` |
| `cpp_19_do_while` | `do` | `use loop { ... if !cond { break; } }` |
| `cpp_20_try_catch`, `cpp_21_throw` | `try`, `throw` | `use E!T return types, return Err(...), and ? to propagate` |
| `cpp_22_static_cast` | `static_cast` | `convert explicitly with methods like .i64(), .u64(), or .f64()` |
| `cpp_30_c_array_decl` | `u64 a[4]` | `write a: [4]u64 = ...` |

## 4. Unknown Function Hint Table (`E0002`, 4 cases)
| Mistake Case | Function | Suggested `= help:` |
|---|---|---|
| `go_13_make_slice` | `make` | `use []T::with_capacity(n) or [K: V]()` |
| `go_14_append` | `append` | `use v.push(x) or v.append(slice)` |
| `go_15_free_len` | `len` | `call x.len() as a method` |
| `cpp_23_sizeof` | `sizeof` | `use @size_of<T>()` |

## 5. Type Mismatch Numeric / String Guidance (`E0004`, 4 cases)
In `require_type` when both expected and actual are known:
- `go_24_u64_to_i64`, `go_25_u64_to_f64`, `cpp_27_implicit_widen`: two distinct numeric types -> `= help: Grail does not widen or sign-convert implicitly; use .i64() / .u64() / .f64()`
- `go_23_str_plus_int`: string + number mismatch -> `= help: use an f-string f"{s}{n}" instead of +`

## 6. Operator, Syntax & Method Guidance (20 cases)
| Mistake Case(s) | Trigger | Suggested `= help:` |
|---|---|---|
| `rust_13_as_cast` | `as` after value expression | `use explicit conversion methods like .i64() / .u64() / .f64()` |
| `rust_18_tuple_struct` | `struct Foo(u64);` | `use named fields: struct Foo { value: u64 }` |
| `rust_19_unwrap` | `.unwrap()` on `T?` or `E!T` | `use .expect("reason"), ??, or match` |
| `rust_20_std_use` | `use std::...;` | `Grail stdlib modules are imported directly (e.g. use fs;), and maps are built in: [K: V]()` |
| `rust_30_turbofish` | `f::<T>(...)` | `omit :: before <: write f<T>(...)` |
| `go_07_c_for`, `go_28_for_range` | `for i := ...` | `use for i in 0..n, for x in xs, or while` |
| `go_08_inc_op`, `go_09_dec_op`, `cpp_29_prefix_inc` | `++` / `--` | `use x += 1 or x -= 1` |
| `go_20_multi_return` | `return a, b;` | `return a tuple: return (a, b);` |
| `go_22_method_receiver` | `fn (s S) m()` | `put methods inside impl S { fn m(&self) { ... } }` |
| `go_27_if_init_semi` | `if x := f(); x > 0` | `bind x := f(); on the line before if x > 0 { ... }` |
| `go_30_star_ptr_param` | `*p` raw-pointer param | `use &T or &mut T for safe references (raw pointers require unsafe)` |
| `cpp_07_c_const_order` | `const u64 N = 1;` | `write const N: u64 = 1;` |
| `cpp_13_arrow_member` | `p->field` | `use p.field (Grail auto-dereferences references)` |

## Verification Gate
Once these six hint tables land (Phase 8/9), run:
```sh
bun tools/test-mistakes.mjs --strict-fixes
```
and confirm `90/90` rejected at exact line with `fix_guidance=90/90`.
