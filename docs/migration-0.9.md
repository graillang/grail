# Migrating from Grail 0.9.0

This guide covers every source-level change introduced since `v0.9.0` (the Phase 2 consolidation and
surface cleanup) and how to migrate an existing codebase automatically.

## Automated migration

Run the bundled codemod from the repository root (if migrating from a pre-`0.9.0` tree that still
uses `let` or postfix `T[]`, run `tests/design-completion/p5_codemod.py` first):

```bash
python3 tools/migrate-p2.py path/to/src
python3 tools/migrate-p3.py path/to/src
grail fmt path/to/src
grail check path/to/src/main.grl
```

## Summary of syntax and surface changes

| ID | Old (0.9.0) | New | Notes |
|---|---|---|---|
| **S1** | `^T`, `^dyn I`, `^Fn<Owned>(...)`, `^expr` | `Box<T>`, `Box<dyn I>`, `Box<Fn<Owned>(...)>`, `Box::new(expr)` | `^` is now exclusively bitwise XOR; closure boxing is explicit (`Box::new(...)`). |
| **S2** | `Fn<no_alloc, drop(no_block)>(...)`, `fn<no_alloc>(...)` | `$no_alloc Fn<drop($no_block)>(...)`, `$no_alloc fn(...)` | All effects take `$` and go in front; `drop($...)` uses space-separated `$effect` atoms. |
| **S5** | `println(x)`, `println("a={} b={}", a, b)` | `println(f"{x}")`, `println(f"a={a} b={b}")` | `println` / `print` accept `&str`, `string`, or an f-string. `println(f"...")` streams literals and integer/`bool`/`char`/`&str` holes without heap allocation (`$no_alloc`-clean). |
| **S6** | `base with { a: 1 }` | `Config { a: 1, ..base }` | Struct update uses standard struct literal syntax (copies remaining fields from `base`). |
| **S7** | `s.text()`, `b.text()`, `x.copy()`, `copy(s)` | `s.to_string()`, `b.to_text_lossy()`, `x.clone()`, `s.to_vec()` | Distinct names for UTF-8 conversion vs lossy bytes-to-text vs deep clone vs slice-to-vector copy. |
| **S8** | `linear struct T`, `<linear T>` | `$linear struct T`, `<$linear T>` | Linearity is a `$` declaration/type-parameter attribute; `linear` is no longer a bare modifier keyword. |
| **S9** | `fn f(v: &[]T)` | `fn f(v: &[T])` | Immutable borrowed vector parameters are banned — take a slice `&[T]`. `&mut []T` remains valid when growing a vector. |
| **S10** | `x.replace(v)` | `mem::replace(&mut x, v)` | Frees `.replace(from, to)` for strings and collections without collision. |
| **S11** | `a ** b` | `a.pow(b)` | No exponentiation operator (`u64::pow` takes `u32`; `f64::pow` takes `f64`). |
| **S12** | Unused `<a, b>` lifetime parameters | Remove unused lifetime parameters | Every declared lifetime parameter must appear in a reference type; lowercase type-parameter names are rejected. |
| **S14** | `'a'` defaults to `u8` | `'a'` defaults to `char` | Use `b'a'` for an explicit `u8` byte literal (ASCII `'a'` still adopts an explicit `u8` annotation). |
| **S15** | `use strings;`, `use vecs;`, `use iter;`, `use math;`, `use bytes;`, `use clone;` | No `use` needed for built-in methods | Everyday stdlib methods resolve automatically on demand from the receiver's type. Unused `use` emits `W0004`. **Explicit `use` exceptions:** `pool`, `sha256`, `xxhash` (and qualified module calls like `hash::fnv1a64`). |
| **S21** | `cfn(i64) -> i64`, `pub(crate)`, `error!T` | `extern "C" fn(i64) -> i64`, `pub(package)`, `!T` | Unified C function-pointer type, package visibility, and erased error type. `interface` stays `interface`. |
| **Removals** | `Fn<keep>(...)`, `byval R`, `$pure`, `$bounded`, `core::using*` | `Box<Fn<...>>`, `$c struct` parameters by pointer (`r: R`, `&mut R` out slots, bare `CPtr`/`CMutPtr`), explicit `$no_*` effects, `defer` | Removed duplicate/unused surface; every removed form emits a diagnostic naming its replacement. |

## Edge cases to review after running `migrate-p2.py`

1. **`.copy()` on slices vs strings vs owned values:** `migrate-p2.py` uses local heuristics. A `&[T]` slice copy needs `.to_vec()` (not `.clone()`, which yields `&[T]`), a `&str` copy needs `.to_string()`, and an owned value needs `.clone()`.
2. **`.text()` on bytes vs user methods:** `&[u8]` / `[]u8` needs `.to_text_lossy()` (or fallible `.to_string()` returning `strings::Error!string`). If your own struct defines a `.text()` method, restore it where the codemod rewrote it.
3. **`&[]T` inside comparator callbacks over `[][]T`:** For `names: [][]u8`, `names.sort_by(|a, b| ...)` passes `&[]u8` (a reference to each element vector) — omit the parameter type annotations (`|a, b|`) so the compiler infers the element reference directly.
4. **Unused bindings and imports (`W0004`, `W0005`, `W0006`):** Remove redundant `use strings;` / `use vecs;` / `use iter;` / `use math;` lines (`W0004`), prefix intentionally ignored bindings with `_` (`W0005`), and drop `mut` on never-mutated bindings (`W0006`).
5. **`authority::Root` split:** If migrating from pre-P1 code using `authority::Authority`, split into typed capabilities (`root.open_read(...)` / `root.open_write(...)` / `root.open(...)`, `root.process()`, `root.sockets()`, `root.env()`, `root.clock()`, `root.random()`, `root.stdio()`).
## Phase 3 Automated Migration (`S3`, `S4`, `S13`, `S16`)

Run the Phase 3 mechanical migrator after `migrate-p2.py`:

```sh
python3 tools/migrate-p3.py --dry-run --report-ambiguous src/
python3 tools/migrate-p3.py src/
```

| Change | Before (0.9.x / Phase 2) | After (Phase 3) | Notes |
|---|---|---|---|
| **S3** | `Red => ...`, `Good(x) => ...`, `if Full(n) := v` | `.Red => ...`, `.Good(x) => ...`, `if .Full(n) := v` | `Some`, `None`, `Ok`, and `Err` are the only bare constructors; any other bare name binds. `Enum::Variant` remains valid everywhere. |
| **S4** | `match r { v: u64 => ..., e: fs::Error => ... }` | `match r { Ok(v) => ..., Err(e) => ... }` | Union error results `(E1 | E2)!T` use `Ok(v)` and `Err(a: E1)` / `Err(b: E2)`. |
| **S13** | `Point { x, y } := p;` | `{ x, y } := p;` (optional shorthand) | Struct name may be omitted in any pattern whose type is known. |
| **S16** | Manual slice indexing / `match` guards | `[first, ..rest]`, `10..`, `..5`, `Some(n) as whole` | Works uniformly across `match`, `if`, `while`, `:= else`, `for`, `:=`, and parameters. |

## Explicit `Err(...)`

Every failure is written `Err(value)`; a bare one (`return ParseError::Empty;`) is refused. The compiler
knows which values are failures, so it drives the rewrite. Run it once for each program, test and target:

```sh
bun tools/migrate-err.mjs path/to/app -- grail check --no-cache src/main.grl
```

## Phase 4 Operator Signatures (P4.2)

All operator interfaces in `lib/ops.grl` (`Add`, `Sub`, `Mul`, `Div`, `Rem`, `BitAnd`, `BitOr`,
`BitXor`, `Shl`, `Shr`, `Neg`, `Not`) now borrow their operands (`&self` and `rhs: &Rhs`), matching
`ops::Eq` and `order::Ord`. Generic code bounded by `ops::Eq`, `order::Ord`, or
`ops::Add<Output = T>` can compare and compute directly on `&T`, `&mut T`, slice elements `xs[i]`,
fields, and `a.*` without requiring `T: Copy`.

| Change | Before (0.9.x) | After (Phase 4) | Notes |
|---|---|---|---|
| **Operator impls** | `fn add(self, rhs: V2) -> V2` | `fn add(&self, rhs: &V2) -> V2` | Applies to `Add`, `Sub`, `Mul`, `Div`, `Rem`, `BitAnd`, `BitOr`, `BitXor`, `Shl`, `Shr`, `Neg`, and `Not`. |
| **Generic ops** | `ops::Eq::eq(&xs[i], &xs[j])`, `order::less(&a, &b)` | `xs[i] == xs[j]`, `a < b`, `a + b` | Direct operators borrow operands automatically. |
| **S18** | Manual helper methods for constants | `const ZERO: Self;` in interfaces & `impl` blocks | Read as `T::ZERO` / `Self::ZERO`; `ops::Num` provides `ZERO`, `ONE`, and generic `sum()`/`min()`/`max()`. |
| **S17** | `Box<dyn Iterator<Item = T>>` for hidden return types | `-> some iter::Iterator<Item = T>` | Zero-allocation return-position opaque types on functions and inherent methods. |
| **Container traits & `$derive`** | Hand-written `Eq`/`Debug` on container fields | Built-in `Eq`/`Ord`/`Hash`/`Clone`/`Debug` on containers + `$derive(MyIface)` | Covers `Option`, `Result`, tuples, slices, vecs, arrays, `Box`/`Rc`/`Arc`, `Map` (`Eq`/`Clone`/`Debug`), and all-default user interfaces. |

## Phases 5–7 Additions and Cleanups

| Change | Before (0.9.x) | After (Phases 5–7) | Notes |
|---|---|---|---|
| **Unsigned indexing & `W0007`** | `xs[i.u64()]` for `u8`/`u16`/`u32` indices | `xs[i]` | Unsigned integers adapt in slice/vec indexing and ranges; redundant casts emit `W0007`. |
| **Borrowed-key map lookups** | `m.get(&k.to_string())` | `m.get(k)` | `k` is borrowed: `&str` for `[string: V]`, `&[u8]` for `[[]u8: V]`. `BorrowedKey<K>` enables zero-alloc lookups; an owned `string` key fails `E0014`. |
| **Maps & slices** | Manual swap / temp read-modify-write | `s.swap(i, j)`, `s.* += "x"`, `m["a"]["b"] = 2`, `for k, v in m` | In-place slice swap/reverse, deref compound assign, nested map assign, consuming map iteration. |
| **Compile-time traps** | Constant underflow/shift deferred to runtime | Rejected at compile time | Expressions like `3u64 - 5u64`, `1u64 << 64`, or `1 / 0` are compile errors. |
| **Closures & threads** | `thread::spawn` / `pool::spawn` took `FnMut` | Take `FnOnce` | Linear and move-only values enter `thread::spawn`, `thread::scope`, `task_scope`, and `pool::spawn` directly; `&[T]`/`&str` default-capture by copy; `[&atomic]`/`[&ch]` allow interior-mutating `&self` methods. |
| **Struct predicates & contracts** | Repeated per-function guards | Field `requires ...` + `s.* = S { ... }` + `$strict` methods | Multi-field struct predicates (including `data.len() >= channels * stride`), whole-record joint updates, clamped float-to-int with `requires x.is_finite()`, and independent IR fact validation. |

`m.get(k)` returns `(&V)?` and takes a borrowed key: `&str` for `[string: V]`, `&[u8]` for
`[[]u8: V]`. For example:

```grl
fn lookup(m: &[string: u64], k: &str) -> u64 {
    m.get(k).expect("hit").*
}
```

Passing an owned `string` variable (`m.get(owned)`) fails with `E0014: type does not satisfy
interface bound hashmap::BorrowedKey<string>: got string`.

## Phase 8 Library

| Change | Before | After (Phase 8) | Notes |
|---|---|---|---|
| **C string literals** | `unsafe { "name\0".cstr() }` | `"name".cstr()` | The compiler adds the NUL; an explicit `\0` is an error. Making the pointer needs no `unsafe`; the C call still does. |
| **C strings made at run time** | push a `0` byte, then `unsafe { bytes.cstr() }` | `c := text.to_cstring()?; c.cstr()` | `strings::CString` owns the bytes; the pointer borrows it. |
| **Pointers to byte text** | `p := unsafe { bytes.cstr() }; bytes.push(1); use(p)` compiled | `error[E0008]` | A `CStr` kept in a new variable now holds its borrow, as `cptr()` already did. |
| **Inline vectors** | `mem::Bounded<T, N>` | `mem::FixedVec<T, N>` | Adds `as_slice` / `as_mut_slice`. `mem::FixedString<N>` is new. |
| **Byte order** | `s.load_u64(at)` | `s.load_u64_le(at)` | One family: `load_` / `store_`, `u16` / `u32` / `u64`, `_le` / `_be`. |
| **Byte runs** | `bytes.chunks(n)`, `bytes.windows(n)` gave a vector | lazy iterators on any slice | Add `.collect()` where an index or a length is needed. |

| **Simulation model annotations** | `$action`/`$invariant`/`$witness` accepted by `grail check`/`build`/`run` | Core compiler rejects them; `grail sim` and `grail verify --lean` read them from model files | Moved out of core grammar in Phase 8. |
