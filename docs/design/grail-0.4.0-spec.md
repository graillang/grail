# Grail 0.4.0 Language & Standard Library Specification

> **Historical record** of the 0.4.0 release. Several forms here have since changed (postfix `!`, `ignore_failure`, `Arena`/`Bump`, implicit interpolation, wrapping release builds, float `.bits()`/`.exact_bits()`). Grail 1.0 is described by the [book](../../book/chapters/introduction.md).

This document is the single source of truth for the Grail `0.4.0` release: an irreducible, terse,
postfix-first systems language with zero legacy syntax debt.

## 1. Core Syntax & Type System ("One Main Way")

### 1.1 Variable Bindings & Declarations
One uniform production across the entire language:
```text
[mut] pat : [Type] [= expr];
```
When `Type` is omitted, `:` and `=` fuse into `:=`:
- `x := 1;` — immutable, inferred
- `mut x := 1;` — mutable, inferred
- `x: u32 = 1;` — immutable, typed
- `mut x: u32 = 1;` — mutable, typed
- `mut x: u32;` — mutable, uninitialized
- `(a, b) := pair();` — irrefutable tuple destructuring
- `const N: u64 = 16;` / `static S: T = ...;` — same `: Type = expr` rule
- `x = 2;` — bare `=` without `:` is **always** mutation
- `let Pat = expr else { ... };` / `if let` / `while let` — `let` is strictly **refutable** pattern binding
- **Removed:** `mut x = e`, `x: T := e`, `mut x: T := e`, special-case `a, b := split_at_mut(...)`

### 1.2 Postfix Dereference (`r.*`) & Full Auto-Deref
- Value dereference is strictly postfix **`r.*`** (for `&T`, `&mut T`, `*T`, `*mut T`, `^T`), usable in both rvalues and lvalues (`r.* = v`, `r.* += 1`, `r.*[i]`, `p.next.*.val`).
- Automatic dereference applies on `.field`, `.method()` (including Copy scalar/struct/enum receivers), `[i]` indexing on `&T[]`/`&[N]T`/`&[K: V]`, and callable refs `f(x)`.
- Raw pointer **types** remain `*T` and `*mut T`.
- **Removed:** prefix deref `*r` and legacy `load(r)` builtin.

### 1.3 Terse Container & Pointer Types (Zero `Vec<>` / `Map<>` / `Box<>`)
- `&T` / `&mut T` / `&a T` / `&a mut T` — borrowed references
- `*T` / `*mut T` — unsafe raw pointers
- **`^T`** — owned heap box (`^expr` allocates on heap, `b.*` derefs/moves, `.` auto-derefs, drops at scope exit; **replaces `Box<T>` / `Box::new`**)
- `&[T]` / `&mut [T]` — borrowed slices
- **`[N]T`** — fixed-size stack arrays (`[4]f32`, `[4][4]f32`, `&[N]T`, value-generic `[N]T`; **replaces `[T; N]`**). In expressions, repeat literals stay `[val; N]`. When combining with postfix `[]`, write `([N]T)[]` or `[N](T[])` explicitly.
- **`T[]`** — owned growable heap vectors (empty/inferred literal `[]` or `T[]`, element literals `[a, b, c]` / `T[a, b, c]`, repeat `T[val; n]`)
- **`[K: V]`** — owned hash maps

### 1.4 Zero-Alloc `&str` + Explicit `f"..."` Interpolation
- **`&str`** (`&a str`, `&'static str`) is a built-in borrowed valid-UTF-8 slice (`{ptr, len}` ABI, distinct type from `&[u8]`).
- **`"hello"`** is **always** a zero-allocation `&'static str` in `.rodata` — never silently allocates `string` and never silently decays to `&[u8]`.
- **`b"hello"`** is `&'static [u8]` (zero-alloc raw byte slice in `.rodata`).
- **`string`** is an owned, growable UTF-8 heap buffer (`"hello".to_string()`, `string::new()`, `f"..."`).
- `&my_string` borrows as **`&str`** (preserving UTF-8 guarantee).
- `.bytes()` on `&str` or `string` yields `&[u8]` in O(1).
- `bytes.to_str()` returns `Error!&str` (zero-copy UTF-8 check); `bytes.to_string()` returns `Error!string`.
- **`f"id={id}, x={x}"`** explicitly formats into an owned `string` (`{{`/`}}` escape literal braces).

### 1.5 Structs, Copy Semantics, Privacy, Enums & Closures
- **Implicit POD `Copy`:** Any `struct` or `enum` whose fields are all `Copy`, has no `impl Drop`, no borrows, and no `@move` is implicitly `Copy`. Use **`@move struct Handle { ... }`** to opt out. **Removed:** `@derive(Copy)`.
- **C-layout structs:** **`@c struct Foo { ... }`** (and `@packed`, `@align(N)`). **Removed:** `extern "C" record` and the `record` keyword.
- **Per-field struct visibility:** Fields default to module-private; mark `pub` or `pub(crate)` explicitly (`pub struct Foo { pub x: f32, secret: u64 }`). Enum variants of a `pub enum` remain public. External `Foo { x: 1, .. }` requires all omitted fields to be accessible.
- **Unit type:** **`()`** everywhere; omit `-> ()` on void functions; use bare `return;`. **Removed:** `unit` keyword.
- **Booleans & Bitwise:** `&`/`|`/`^`/`~` are strictly bitwise (integer/BitSet); `&&`/`||`/`!` are strictly boolean. **Removed:** `bool & bool`, `bool | bool`, `--strict-bool-report`.
- **Method receivers:** `&self`, `&mut self`, `&a self`, `&a mut self`, `self`.
- **Type-arg builtins:** `size_of<T>()`, `align_of<T>()`, `offset_of<T>(field)`. **Removed:** `size_of(T)`, `offset_of(T, field)`.
- **Closures:** `|x| expr` / `|x| { ... }` only. **Removed:** anonymous `fn(x) { ... }`.
- **Errors & Optionals:** Unified `!` error operator (`E!T` explicit, `!T` inferred with `error` decls) and `T?` optional. **Removed:** legacy `T | Error` in stdlib.
- **Contracts (`requires` / `ensures` / `where`):** Kept and promoted as first-class compile-time refinement contracts.
- **Removed expired CLI flags:** `--typed-refs`, `--default-u64`, `--strict-bool-report`.

## 2. Postfix-First Builtins & Standard Library

### 2.1 Numeric, Bitwise, Wrapping & SIMD Methods
- Checked scalar casts: `.u8()`, `.u16()`, `.u32()`, `.u64()`, `.usize()`, `.i8()`, `.i16()`, `.i32()`, `.i64()`, `.isize()`, `.f32()`, `.f64()`, `.char()` (removed: `u8(x)`..`char(x)`).
- Wrapping/truncating casts: `.wrap_u8()`..`.wrap_isize()` (removed: `wrapping_u8(x)`..`wrapping_isize(x)`).
- SIMD lane casts: `.f32()`, `.i32()`, `.bits()` (renamed from `.to_f32()`/`.to_i32()`).
- Bit reinterpretation: `.bits()` (canonical NaN on `f64`), `.exact_bits()` (exact IEEE payload), `f32::from_bits(w)`, `f64::from_bits(w)` (removed: `bits(x)`, `f32_bits`, `f64_bits`, `f32_from_bits`, `f64_from_bits`).
- Wrapping arithmetic on all int widths (`u8`..`usize`, `i8`..`isize`): `.wrap_add(b)`, `.wrap_sub(b)`, `.wrap_mul(b)`, `.wrap_pow(b)` (removed: `wrapping_add`, `wrapping_sub`, `wrapping_mul`, `wrapping_pow`).

### 2.2 Place, Lifecycle, Debug, FFI & Concurrency Postfix Methods
- Place & lifecycle: `x.replace(v)` (returns previous value; discarded `exchange` becomes `x = v;`), `x.dbg()` (prints and returns `x`), `x.drop()` (explicit early drop). Removed: `exchange`, `drop(x)`, `dbg(x)`, `write(v, i, x);`, `Atomic(x)`, `Mutex(x)`.
- FFI & raw pointers: `x.cptr()`, `x.cptr_mut()`, `x.cstr()` (zero-alloc on NUL-terminated literals), `p.to_bytes()`, `p.to_vec<T>(n)` (on `CPtr`/`CMutPtr`) / `p.to_vec(n)` (on `*T`/`*mut T`, copying foreign memory into `T[]`), `(&x).ptr()`, `(&mut x).mut_ptr()`, `addr.ptr<T>()`, `addr.mut_ptr<T>()`, `CPtr::null()`, `CMutPtr::null()`, `p.free()`.
- Concurrency & parallel: `scope.spawn(item, f)` (builtin `Scope`; `ScopedThread` keeps `scope.spawn(f)`), `task.join()`, `task.try_join()`, `job.join()`, `outcome.ignore_failure()`, `xs.par_map(f)`, `xs.par_split(n, f)`, `a.par_for_zip(b, ..., grain, f)` (2–6 slices).
- Casing unified across `char`, `&str`, `string`, `&[u8]`: `.to_upper()`, `.to_lower()`.

### 2.3 Stdlib Method & Constructor Standardization (`lib/`)
- `lib/process.grl`, `lib/tz.grl`, `lib/utf8.grl`: migrated from `T | Error` to `Error!T`.
- `lib/math.grl`: `.sin()`, `.cos()`, `.exp()`, `.exp2()`, `.ln()`, `.log2()`, `.asin()`, `.pow(y)`, `.exp_m1()`, `.ln_1p()`, `.tanh()` methods on `f32`/`f64`.
- `lib/core.grl`: removed `unwrap_option`, `discard`, `replace`, `trunc_u32`, `as_i64`.
- `lib/collections.grl`: removed `collections::new`.
- `lib/iter.grl`: retired redundant `iter::refs`/`iter::over`/`iter::of` (use `.iter()`/`.into_iter()`).
- `lib/strings.grl`: `.join(sep)` on `u8[][]` / `string[]` / `&[&str]` (removed `join_with`).
- `lib/authority.grl`, `lib/concurrent_map.grl`, `lib/bytes.grl`, `lib/dns.grl`, `lib/fs.grl` (`WalkOptions`), `lib/ip.grl`, `lib/sync.grl` (`Mutex` methods), `lib/rc.grl`: methods on receiver types + `Type::new(...)` constructors (`Rc::new`, `Arc::new`, `RwLock::new`, `Condition::new`, `Latch::new`, `Barrier::new`, `Semaphore::new`, `Once::new`, `Sha256::new`, `Xxh3::new`, `BTreeMap::new`, `Arena::new`, `Channel::bounded`, `Utf8String::from_bytes`, `Bump::new`, `BitSet::empty`).

## 3. New Language & Stdlib Additions in 0.4.0
1. **`defer` & `errdefer`**: LIFO scope-exit cleanup (`defer stmt;` / `defer { ... }`) and error-exit cleanup (`errdefer stmt;` / `errdefer { ... }` on `?` or error return).
2. **Coalesce / early-exit `??`**: `opt ?? fallback` and `res ?? fallback` with short-circuiting and diverging RHS (`?? continue`, `?? break`, `?? return ...`, `?? panic(...)`).
3. **Implicit enum dot-shorthand `.Variant` & C-compatible typed enums**: `.Variant` / `.Variant(x)` anywhere the enum type is expected; `enum Mode: u8 { Opaque = 0, Alpha = 1 }` with explicit repr & discriminants and `.u8()` backing cast.
4. **Partial default/zero struct initialization (`Foo { x: 1, .. }`)**: explicit trailing `..` fills omitted accessible fields via declared defaults or zero/Default values.
5. **Index + element `for` loops**: `for i, x in &xs` / `for i, x in &mut xs` / `for i, x in xs` (slices, vecs, fixed arrays) with prover range fact `i < len`.
6. **Match upgrades**: enum or-patterns (`A | B =>` / `.A | .B =>`) and `&str`/`string`/`&[u8]` match (`match cmd { "quit" | "exit" => ..., _ => ... }`).
7. **Complete operator overloading (`lib/ops.grl`)**: `Add<Rhs>`, `Sub<Rhs>`, `Mul<Rhs>`, `Div<Rhs>`, `Rem<Rhs>`, `BitAnd<Rhs>`, `BitOr<Rhs>`, `BitXor<Rhs>`, `Shl<Rhs>`, `Shr<Rhs>` (with `type Output`), `Neg`, `Not`, `Index<Idx>`, `IndexMut<Idx>`, plus compound assignment (`+=`, `-=`, `*=`, `/=`, etc.) desugaring on user types.
8. **`distinct` newtypes**: `pub distinct EntityId = u32;` — nominal zero-cost type with `EntityId(raw)` construction, `.u32()` unwrap, `impl EntityId`, inherited Copy/ABI.
9. **Type-safe `BitSet<E>` (`lib/bitset.grl`)**: zero-cost bitmask set over fieldless typed enums (`.has(.Flag)`, `.set(.Flag)`, `.clear(.Flag)`, `|`, `&`, `~`, `BitSet::empty()`).
10. **Contiguous bump/scratch allocator (`lib/bump.grl`)**: `Bump::new(cap)`, `.alloc<T>(v)`, `.alloc_slice<T>(n, init)`, `.mark()`, `.rewind(m)`, `.reset()` (alongside generational `lib/arena.grl`).

## 4. Rollout & Bootstrap Plan
- **Phase 1**: Implement all 0.4.0 features in `compiler/` & `lib/` while remaining buildable from the `0.3.0` bootstrap seed.
- **Phase 2 (Bootstrap Reseed #1)**: Publish verified `x86_64`/`aarch64`/`riscv64` seeds supporting all 0.4.0 syntax.
- **Phase 3**: Migrate all of `/home/shulgin/grail` (`compiler/`, `lib/`, `tools/`, `tests/`, `examples/`, `bench/`, `borg/`, `book/`, `editors/`).
- **Phase 4 (Legacy Deletion + Bootstrap Reseed #2)**: Delete every old syntax/builtin path, publish final `0.4.0` cross-arch seeds, pass all Grail gates.
- **Phase 5**: Migrate `/home/shulgin/abundance` and verify `ab-engine-grail` & `ab-dedicated-server` builds.
- **Phase 6**: Bump `VERSION` to `0.4.0`, populate `CHANGELOG.md`, verify `release.mjs dry-run`.
