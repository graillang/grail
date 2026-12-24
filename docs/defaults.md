# Grail Defaults at a Glance

One-page reference of every core language default and its explicit opt-out. Every row (`D01`–`D18`) is verified directly against the compiler by `bun tools/test-defaults.mjs`.

| ID | Area | Default | Explicit Opt-Out / Override |
|---|---|---|---|
| `D01` | Bindings | Immutable (`x := 1`) | `mut x := 1` |
| `D02` | Ownership | Move by default (affine) | `$copy struct` / `T: Copy` or `.clone()` |
| `D03` | Resource handling | Regular values drop automatically at scope exit | `$linear struct` / `E!T` must be explicitly handled (`E6202` / `E6200`) |
| `D04` | Integer arithmetic | Checked (traps on overflow, underflow, divide-by-zero, shift `>= width`) | `.wrap_add`/`.wrap_sub`/`.wrap_mul`, `.checked_*`, `.saturating_*` |
| `D05` | Integer literal type | Untyped integer defaults to `u64` (adopts target type when constrained) | Explicit suffix (`42i32`, `7u8`) or type annotation (`x: i64 = -1`) |
| `D06` | Float literal type | Untyped float defaults to `f64` (adopts `f32` when constrained) | Explicit suffix (`1.5f32`) or type annotation |
| `D07` | Char literal type | `'a'` is `char` (Unicode scalar value) | Byte literal `b'a'` (`u8`) |
| `D08` | Visibility | Module-private by default (items and struct fields) | `pub` on items/fields (private fields report `E0017`/`E6111`; private functions, consts, statics and types report `E0002`/`E0003`) |
| `D09` | Errors (`E!T`) | Must be handled (`?`, `match`, `if Ok(v) :=`, `.expect`, `.ignore()`) | Explicit `.ignore()` to discard |
| `D10` | Absence (`T?`) | Explicit `Option` (`Some(v)` / `None`), no null pointers | `opt ?? fallback` or `if Some(v) := opt` |
| `D11` | `match` exhaustiveness | Exhaustive (`E0011` on missing arm); enums closed by default | `$non_exhaustive enum` requires a wildcard arm in downstream modules |
| `D12` | Effects | Unconstrained by default (may allocate, block, suspend, trap, use host) | `$no_alloc`, `$no_block`, `$no_panic`, `$no_suspend`, `$no_host`, `$strict` |
| `D13` | Bounds & indexing | Bounds-checked (`xs[i]` traps OOB; prover eliminates proved checks) | `xs.get(i) -> (&T)?` for non-trapping lookup |
| `D14` | Trap policy | Process aborts immediately on trap (no stack unwinding) | `--trap-policy=contain` (which also enables `Task::try_join` at task boundaries) |
| `D15` | Closures & captures | Capture by reference (shared/mut) or copy for `Copy`/slices; `Fn`/`FnMut`/`FnOnce` | Explicit capture list `[move x, &y, &mut st.a]` |
| `D16` | Imports & stdlib | Everyday methods (`strings`, `vecs`, `iter`, `math`, `bytes`, `clone`) auto-resolve on receiver | Explicit `use mod;` for namespaces & `pool`/`sha256`/`xxhash` |
| `D17` | Formatting & printing | `println(text)` takes `&str`/`string` or `f"{...}"` (no implicit stringify) | Explicit `f"{x}"` or `x.to_string()` |
| `D18` | Memory safety & FFI | Safe by default; raw pointers / C calls / `unsafe` ops refused (`E0020`) | `unsafe { ... }` block, or a `$safe extern "C" fn` declaration when the foreign function is safe for all inputs |
