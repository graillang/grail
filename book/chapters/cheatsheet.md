# Grail for Rust programmers

One program, written in both languages, covers the everyday constructs. Both run, and their output
is checked to agree.

{{example:cheatsheet}}

| Rust | Grail | Note |
|---|---|---|
| `let x = 5;` | `x := 5;` | Immutable by default in both. |
| `let mut t = 0;` | `mut t := 0;` | |
| `let x: u32 = 5;` | `x: u32 = 5;` | |
| `const N: u64 = 20;` | `const N: u64 = 20;` | The only way to name a value at module level; `N: u64 = 20;` works inside a function. |
| `fn f(a: u64) -> u64 { a }` | `fn f(a: u64) -> u64 { a }` | The last expression of a block, without `;`, is its value; `return` exits early. |
| `trait Shape { fn area(&self) -> u64; }` | `interface Shape { fn area(&self) -> u64; }` | Receivers are `&self`, `&mut self`, `&a self` or `self`. May include `const` items and `$no_*` method promises. |
| `fn evens() -> impl Iterator<Item = u64>` | `fn evens() -> some iter::Iterator<Item = u64>` | Return position of functions and methods only; single concrete type, zero boxing, caller sees only declared bounds. |
| `fn dup<T: Copy>(x: T)` | `fn dup<T: Copy>(x: T)` | `$copy struct W<T: Copy>` and `T: Copy` enforce bitwise-copyable types. |
| `impl Shape for Rect` | `impl Shape for Rect` | |
| `x.abs()`, `x.checked_add(y)`, `x.to_string()` | `x.abs()`, `x.checked_add(y)`, `x.to_string()` | Standard methods on built-in types (including `x.sin()`, `v.iter()`, `v.sort()`, `s.trim()`, `x.clone()`) need no `use`. |
| `f64::from_bits(b)` | `f64::from_bits(b)` | |
| `trait Ext { .. }` + `impl Ext for u64` | `interface Ext { .. }` + `impl Ext for u64` | Callable as `x.method()` where `Ext`'s module is `use`d; an inherent `impl u64` is the standard library's alone. |
| `fn largest<T: Shape>(items: &[T])` | `fn largest<T: Shape>(items: &[T])` | `[]T` is a vector (`Vec<T>`); `&v` passes it where a slice is expected, and `for x in s` borrows each element. |
| `vec![a, b]` | `[a, b]` or `[]Rect[a, b]` | The element type may lead the literal; `[]` alone needs an expected type. |
| `Option<u64>`, `Some(x)`, `None` | `u64?`, `Some(x)`, `None` | `x.expect("reason")` insists, `?` propagates. |
| `match t { Token::Num(n) => ..., }` | `match t { .Num(n) => ..., }` | `.Variant` (or `Enum::Var`); `Ok(v)`/`Err(e)` for results; `[h, ..rest]` needs a slice or fixed array (write `xs[..]` for a vector); `..5`, `10..`, `Pat as x` work in refutable patterns (`match`, `if Pat :=`, `while Pat :=`, `Pat := expr else`); `return`/`break`/`continue` work unbraced as arm bodies. |
| `(a, b)`, `let (q, r) = ...;` | `(a, b)`, `(q, r) := ...;` | |
| `\|n\| n > 4` | `\|n\| n > 4` | Types are inferred from the call; comparisons see through references. `\|n\| n > 4` abbreviates `\|n\| { n > 4 }`. |
| `fn helper(..)` nested (no captures), or a closure | `fn helper(..) -> R { .. }` inside a body | A local function is a closure with a name: it may capture, and it may call itself (its result type then written). |
| `F: Fn() -> R + Send + 'static` | `f: FnOnce<Owned, Send>() -> R` | Bounds on the closure type: `Send`, `Share` (Rust's `Sync`), `Owned` (no borrows). A bare `Fn(..)` is neither `Send` nor `Share`. |
| `data.par_chunks_mut(n).for_each(f)` (rayon) | `data.par_chunks_mut(n, f)` | Pieces of at most `n` elements; `f(base, piece)` gets the piece's first index; the split never depends on the number of cores. `v.into_par_chunks(n, f)`, `pool::range` and `data.par_chunks_reduce(..)` are the owned, index and folding forms. |
| `rayon::join(a, b)` | `pool::join(a, b)` | `a` may run on another worker; `b` runs here. |
| `v.iter().filter(..).collect()` | `v.iter().filter(..).collect()` | No `use` needed. `v.iter()` borrows `v` and yields `&T`; `v.into_iter()` moves the elements out. |
| `Rc::new(v)`, `Rc::clone(&r)` | `rc::Rc::new(v)`, `r.clone()` | `Arc` is the same shape. |
| `impl Drop for Guard` | `impl Drop for Guard` | |
| `let mut x: u32 = 5;` | `mut x: u32 = 5;` | `name := e` infers, `name: T = e` states the type; bare `x = e` is always assignment. |
| `*r`, `*r = v` | `r.*`, `r.* = v` | Dereference is postfix; `.field`, `.method()` and `[i]` see through references by themselves. |
| `Box<T>`, `Box::new(v)` | `Box<T>`, `Box::new(v)` | An owned heap box; `b.*` moves the value out. |
| `[f32; 4]` | `x: [4]f32 = [0.0; 4]` | A fixed-size array, only with the type written (`x: [64]u8 = [0; 64]` is a stack array); untyped `[0u8; 64]` or `[1, 2]` is a heap vector `[]T`. |
| `&[]`, empty slice | `v[..0]`, `b""`, `""` | A fixed array length must be positive (`[0]u8` does not exist); `v[..0]` is an empty slice of any vector, `b""` an empty `&[u8]` literal. |
| `#[repr(C)] struct` | `$c struct` | Also `$packed` and `$align(N)`. |
| `x.to_be_bytes()`, `u32::from_le_bytes(b)` | `b.store_u32_be(0, x)`, `b.load_u32_le(0)` | Little-endian (`_le`) and big-endian (`_be`) byte-order reads and writes on `&[u8]` / `&mut [u8]`: `load_`/`store_` with `u16`/`u32`/`u64` at a byte offset with a bounds `requires` (2, 4 or 8 bytes). No allocation; `to_vec()`/`bytes` views compose. |
| `#[repr(u8)] enum Mode { A = 0 }` | `enum Mode: u8 { A = 0 }` | `mode.u8()` reads the discriminant; `Mode::from_u8(x) -> Mode?` checks back; `Atomic<Mode>` works inline. |
| `struct Id(u32);` | `distinct Id = u32;` | `Id(raw)` builds one and `.u32()` unwraps it. |
| `S { x: 1, ..base }` / `..Default::default()` | `S { x: 1, ..base }` / `S { x: 1, .. }` | Copy remaining fields from `base`, or fill omitted fields from declared defaults. |
| `x as u32`, `x.wrapping_add(y)` | `x.u32()`, `x.wrap_add(y)` | Casts are checked postfix methods; `x.wrap_u8()` truncates. |
| `format!("id={id}")` | `f"id={id}"` | An owned `string`; `"text"` is a `&str` and `b"raw"` a `&[u8]`. |
| `opt.unwrap_or(d)` | `opt ?? d` | The right side may diverge: `?? continue`, `?? return Err(e)`. |
| `for (i, x) in v.iter().enumerate()` | `for i, x in &v` | The index is known to be in bounds. |
| `std::mem::replace(&mut x, v)`, `std::mem::swap(&mut a, &mut b)`, `drop(x)` | `mem::replace(&mut x, v)`, `mem::swap(&mut a, &mut b)`, `x.drop()` | `mem::` functions need `use mem;` (they are free functions, not methods). |
| `impl Add for V` | `impl ops::Add<V> for V` | `p += q` follows from `+`. |
| scope guard (`Drop`) | `defer stmt;`, `errdefer stmt;` | Run at scope exit, last first; `errdefer` only on an error exit. |
| `assert!(b != 0)` at run time | `b: u64 requires b != 0` | Proved at the call when it can be, checked otherwise. |
| `unsafe { *p }` | `unsafe { p.* }` | Raw pointers are `*T` and `*mut T`; `p.* = v` writes through a `*mut T`. |
| `cargo build` | `grail build` | Both carry debug information by default. Grail's development build is optimised and carries line tables and function ranges; `grail build --fast` (`-O0`) skips the native optimiser for the quickest edit-build cycle, `grail build --debug` also describes variables, and `--no-debug-info` leaves debug info out. |
| `cargo build --release` | `grail build --release` | Neither carries debug information. `--lto=thin` is default on Linux; `--lto=off` skips ThinLTO for faster release iteration. |
| `macro_rules!` | `@if`, `@for`, `@f(...)` calls | Compile-time code is ordinary Grail. |

`grail fmt` lays code out at a 100-column limit (docs/style.md) and rewrites overlong lines on the next run (a long string or f-string literal is never split, so a line holding one may stay over 100 columns); `grail fmt --check` prints the first differing lines.

`.ignore()` discards any must-handle result (`E!T`, `!T`, a task result) by name when the failure is deliberately not handled (`fs::remove_file(tmp).ignore();`); it is not only for tasks.

An early bounds check satisfies the byte-order helpers' `requires`: `if data.len() < 4 || at > data.len() - 4 { return None; }` (or `if data.len() < 4 { return None; }` at offset `0`) lets `data.load_u32_le(at)` be proved in a `$no_panic` function.
