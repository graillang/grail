# Grail Language Reference

This document is the authoritative reference for the Grail language as implemented on `main`
(Grail `0.9`, pre-1.0 stabilization line toward `1.0`). Every construct described here is verified against the compiler
(`compiler/lexer.grl`, `compiler/native.grl`, `compiler/ownership.grl`, `compiler/cli.grl`,
`compiler/pkg.grl`) and standard library (`lib/`). Features that are not implemented are explicitly
called out as unimplemented rather than described as live.

Related documentation:

- [Grail by Example](../book/README.md) — tutorial with runnable Grail and Rust comparisons.
- [Style Guide](style.md) — idiomatic Grail conventions.
- [Stability & Compatibility Policy](stability.md) — pre-1.0 vs 1.0 guarantees and standard library tiers.
- [C ABI / FFI](ffi.md), [Packages](packages.md), [Diagnostics](diagnostics.md),
  [OS Authority](authority.md), [Testing](testing.md), [Platform Status](platform-status.md).

## Contents

1. [Lexical Structure](#1-lexical-structure)
2. [Types and Memory Layout](#2-types-and-memory-layout)
3. [Bindings, Mutability, and Places](#3-bindings-mutability-and-places)
4. [Expressions and Control Flow](#4-expressions-and-control-flow)
5. [Functions, Methods, Generics, Interfaces, Closures, and `$derive`](#5-functions-methods-generics-interfaces-closures-and-derive)
6. [Ownership, Borrowing, Lifetimes, Linear Types, and Drop Order](#6-ownership-borrowing-lifetimes-linear-types-and-drop-order)
7. [Error and Option Handling](#7-error-and-option-handling)
8. [Refinements and Checked Effects](#8-refinements-and-checked-effects)
9. [Compile-Time Evaluation](#9-compile-time-evaluation)
10. [Concurrency and Structured Parallelism](#10-concurrency-and-structured-parallelism)
11. [`unsafe` and Foreign Function Interface (FFI)](#11-unsafe-and-foreign-function-interface-ffi)
12. [Modules, Visibility, Packages, and CLI](#12-modules-visibility-packages-and-cli)

---

## 1. Lexical Structure

### Encoding, Whitespace, and Comments

- **Source encoding:** Source files must be valid UTF-8 (E6106), including inside comments and
  string/byte literals.
- **Whitespace:** ASCII space (`0x20`), horizontal tab (`\t`), line feed (`\n`), form feed (`\f`),
  and carriage return (`\r`).
- **Comments:**
  - Line comments start with `//` and extend to the end of the line. A contiguous `//` block
    immediately above a declaration is read by `grail doc`.
  - Block comments `/* ... */` **nest**: every inner `/*` requires a matching `*/`.

### Identifiers and Keywords

Identifiers match `[A-Za-z_][A-Za-z0-9_]*`.

**Body keywords** cannot name bindings or parameters (checked by `is_keyword` in
`compiler/native.grl`):

```text
break    continue  defer    else     errdefer  false    for      if
in       loop      match    mut      return    true     unsafe   while
```

`comptime` is not a reserved keyword and may name bindings or parameters; legacy `comptime if` /
`comptime for` / `comptime fn` / `comptime assert` / `comptime { ... }` statements still emit a
migration diagnostic pointing to `@`.

**Declaration and contextual keywords** are recognized in declaration, type, pattern, or clause
positions:

```text
as         const      distinct   dyn        ensures    enum       extern
fn         Fn         FnMut      FnOnce     handle     impl       interface
lib        module     None       Owned      package    pub        requires
self       Self       Send       Share      Some       static     struct
type       use
```

`where` was removed before 1.0: the parser reports it as a removed spelling pointing at
`requires`/`ensures` (parameters/fields) or inline generic bounds.

Notes:
- `print` and `println` are reserved prelude names and cannot be shadowed by top-level functions.
- Local bindings use `:=` or `name: T = expr`; pattern conditions and guards use `if Pat := expr`,
  `while Pat := expr`, and `Pat := expr else { ... };` (module-level constants require `const NAME: T = expr;`).
- `let`, `var`, and `try` are **not** keywords (`let` is an ordinary identifier).

### Glyph Allocation

One glyph, one job, by position:

| Glyph | Job |
|---|---|
| `@` | Compile-time forms: `@if`, `@for`, `@assert(...)`, `@embed(...)`, `@(expr)`, `@f(...)`, `<@N: T>`, `x.@f` (§9) |
| `$` | Declaration attributes and checked effects: `$derive(...)`, `$c`, `$packed`, `$linear`, `$blocking`, `$no_alloc`, `$strict`, `$safe`, `$test` (§5, §8) |
| `^` | Infix bitwise XOR (`^`, `^=`) |
| `?` | Absence/failure in every position: `T?` absence, `x?` propagation, `x ?? y` coalescing (§7) |

The legacy `comptime` keyword spellings, `<const N: T>`, `f.get(x)` and `@`-attribute spellings
were removed during the `0.9` pre-1.0 consolidation; each fails with an error naming its `@`/`$` replacement.

### Literals

| Kind | Examples | Type & Rules |
|---|---|---|
| Integer | `42`, `1_000_000`, `0xFF`, `0b1010_0101`, `0o755` | Decimal, hex (`0x`/`0X`), binary (`0b`/`0B`), octal (`0o`/`0O`); `_` digit separators allowed. Optional adjacent type suffix with no space: `200u8`, `7i32`, `1_000u64` (`u8..u64`, `i8..i64`), range-checked at compile time (E0015). Unsuffixed integer literals default to `u64` and adopt a narrower or signed integer context when in range. |
| Float | `3.14`, `1e9`, `2.5e-3`, `2.5f32`, `1.0f64` | Decimal with fraction and/or exponent (`e`/`E`), `_` separators allowed, optional adjacent `f32`/`f64` suffix. Unsuffixed float literals default to `f64` and adopt `f32` in an `f32` context. Correctly rounded (ties to even). |
| Character | `'a'`, `'\n'`, `'\u{1F600}'`, `'\u{FF_FD}'` | Escapes: `\n`, `\t`, `\r`, `\0`, `\\`, `\'`, `\"`, `\u{...}` (`_` allowed in hex; surrogates and values `> U+10FFFF` are rejected). Character literals default to `char` with no other context; ASCII literals also adopt explicit integer contexts (`x: u8 = 'a'`, `b == '/'`). Use `b'a'` for an explicit `u8` byte literal. |
| Byte char | `b'a'`, `b'\n'`, `b'\xFF'` | Typed `u8`. Single ASCII character or escape (`\n`, `\t`, `\r`, `\0`, `\\`, `\'`, `\"`, `\xHH`). |
| String | `"hello\n"`, `r"a\b"`, `r#"a"b"#` | Typed `&static str` (read-only validated UTF-8, zero heap allocation). Escapes in `"..."`: `\n`, `\r`, `\t`, `\0`, `\\`, `\"`, `\'`, `\x00`–`\x7F`, `\u{...}`. Raw strings `r"..."` / `r#"..."#` preserve bytes verbatim and must be valid UTF-8. Converts to owned `string` only when expected by type or via `.to_string()`. |
| Byte string | `b"raw\xFF"`, `br"a\b"`, `br#"a"b"#` | Typed `&static [u8]` (zero heap allocation). Escapes include `\x00`–`\xFF`; `\u{...}` is rejected. Raw byte strings `br"..."` / `br#"..."#` disable escapes. |
| f-string | `f"id={id}, hex={n:04x}"` | Produces an owned `string` (allocating on the heap), except inside `print(f"...")` / `println(f"...")`, which streams literal text and integer/`bool`/`char`/`&str` holes directly with zero heap allocation (accepted in `$no_alloc` code; floats and precision specifiers like `:.4` still allocate). `{...}` holes evaluate expressions with optional format specifiers (bind `@embed(...)` to a local outside the hole; inside a hole its path currently fails to resolve); `{{` and `}}` escape literal braces. Plain `"..."` strings never interpolate. Bytes in text require an explicit format policy (`{b:?}`, `{b:x}`, or `{b.to_text_lossy()}`). `print` and `println` write directly to fd 1 with no user-space buffer holding lines back when stdout is piped. |

```grl
fn main() {
    a := 1_000_000;
    b := 0xFFu8;
    c := -7i32;
    f := 2.5f32;
    ch: char = '\u{03BB}';
    byte := b'\x7F';
    raw := r#"path\to\"file""#;
    bytes := b"AB\x00";
    msg := f"a={a}, b={b:02x}, c={c}, f={f}, ch={ch}, byte={byte}, raw={raw}, len={bytes.len()}";
    println(msg);
}
```

---

## 2. Types and Memory Layout

### Primitive Types

| Category | Types | Notes |
|---|---|---|
| Unsigned integers | `u8`, `u16`, `u32`, `u64` | `u64` is the canonical type for sizes, counts, and indices. |
| Signed integers | `i8`, `i16`, `i32`, `i64` | Two's complement. |
| Floating point | `f32`, `f64` | Strict IEEE 754 binary32 / binary64. No fast-math switch. Moving preserves all bits; arithmetic NaN payloads are unspecified (use `.canonical_bits()` or `.canonicalize_nan()` when deterministic code observes bits). Explicit `x.mul_add(y, z)`, `x.round_ties_even()`, `f32::from_bits`, `f64::from_bits`. |
| Boolean & char | `bool`, `char` | `bool` is `true` or `false` (no implicit integer conversion). `char` is a Unicode scalar value. |
| Unit | `()` | Zero-information return type of statements and void functions. |
| SIMD vectors | `f32x4`, `f32x8`, `f64x2`, `f64x4`, `i32x4`, `i32x8`, `i64x2`, `i64x4`, `u8x16`, `u8x32`, `u32x4`, `u32x8` | Built-in fixed-width lane types; checked integer lane arithmetic and `.wrap_sum()`, `.sat_trunc_i32()`. Masks: `m8x16`, `m8x32`, `m32x4`, `m32x8`, `m64x2`, `m64x4`. |

Every integer type exposes built-in associated constants `T::MIN`, `T::MAX`, and `T::BITS` (for
example `u64::MAX`, `i32::MIN`, `u8::BITS`). `MIN` and `MAX` have the named type; `BITS` is a `u32`.
Like other qualified constants they can appear directly before `<` or `<<`. The compiler rejects
constant integer overflow and division or remainder by zero (`E0022`), and out-of-range constant
shift counts (`E0015`). `i8::MIN / -1i8` overflows, but `i8::MIN % -1i8` is zero.

```grail
fn main() {
    assert(i32::MIN < 0i32);
    assert(u8::MAX << 1 == 254u8);
    assert(i8::MIN % -1i8 == 0i8);
}
```

SIMD vectors construct with `T::new(...)`, `T::splat(x)`, `T::load(&slice[..], i)` / `::load_aligned(...)`,
and `f32x4::from_bits(u32x4)`-style bit casts (an array literal is not a vector); read lanes with
`.lane(i)`. Masks construct with `::splat(bool)` and provide `select`, `any`, `all`, and `not`.

`lib/math.grl` provides elementary methods on `f32`/`f64` (resolved automatically on demand without
`use math;`) and module constants/functions (`math::PI`, etc.) imported with `use math;`. `math_glibc` is a public Extra/Unstable reference implementation kept
for the glibc-exact parity tests (`docs/stability.md`), not a second math API.

### Compound, Collection, and Reference Types

- **Fixed-size arrays:** `[N]T` (value-typed; literal `[a, b, c]` or repeat `[0.0; 4]`; `N` may be
  a positive constant, a value parameter `@N: u64`, or a constant expression such as `[N * 2]T` or
  `[1 << 3]T`; nested arrays `[R][C]T` and multi-parameter value-generic `impl`s such as
  `impl<@R: u64, @K: u64, @C: u64> ops::Mul<Matrix<K, C>> for Matrix<R, K>` unify both receiver and
  interface arguments). Fixed arrays hold any element kind (primitives, references `&T`/`&mut T`,
  views `&str`/`&[T]`, records, owners, `Box<T>`, `Box<dyn I>`, `Box<Fn<..>>`, `$linear` values,
  and nested arrays) and support consuming `for x in a` iteration (dropping remaining elements on
  early `break`/`return`, and enforcing full consumption for `$linear` and `E!T` elements). The
  legacy `[T; N]` type syntax is rejected.
- **Slices:** `&[T]` (shared contiguous view) and `&mut [T]` (exclusive contiguous view). `&v`
  borrows a vector `[]T` as `&[T]`; `&mut v` borrows it as `&mut [T]` (write `&mut v[..]` where a
  slice view is needed, such as `split_at_mut`). Writing `&[]T` directly is a compile error (use
  `&[T]` instead; `&mut []T` remains legal when resizing a vector).
- **Vectors:** `[]T` (owned, heap-allocated growable array). Literals: `[]u64[1, 2, 3]`, `[1, 2, 3]`
  when the element type is inferred, repeat `[]T[v; n]`, or empty `[]T()` (or `[]` with an expected
  type). Prefix vectors compose cleanly with fixed arrays and boxes (`[][4]f32`, `[4][]f32`,
  `[]Box<dyn Shape>`); group optional vectors as `([]T)?` and vectors of optionals as `[](T?)` (`[]T?`
  is rejected). Capacity and mutation methods (standard vector methods resolve without `use vecs;`):
  `[]T::with_capacity(n)`, `v.reserve(n)`, `v.try_reserve(n)`, `v.push_within(x)`, `v.push(x)`,
  `v.pop() -> T?`, `v.insert(at: u64, value: T)` (shifts elements right; traps if `at > len`),
  `v.remove(at: u64) -> T` (removes and returns the owned element, shifting left; traps if `at >= len`),
  `v.split_off(at: u64) -> []T` (moves `v[at..]` into a new owned vector and truncates `v` to `at`;
  traps if `at > len`), `v.truncate(len: u64)`, `v.clear()`, `v.swap(a: u64, b: u64)`,
  `v.reverse()`, and `v.append(other: []T)`. `reverse()`, statically proved `swap(a, b)`,
  `[u8]::sort()`, and `[i8]::sort()` satisfy `$no_panic $no_alloc`.
- **Optional element access:** `s.get(i)`, `s.first()` and `s.last()` work on vectors and
  slices, including byte views. They return `(&T)?` without allocation or panic. The borrow
  cannot outlive the source. Use `s[i]` when an invalid index is a programming error.
- **Byte-order (endianness) helpers:** on `&[u8]` / `&mut [u8]`, the little-endian (`_le`) and big-endian (`_be`) typed methods
  `load_u16_le(&self, at: u64) -> u16`, `load_u16_be(&self, at: u64) -> u16`,
  `load_u32_le(&self, at: u64) -> u32`, `load_u32_be(&self, at: u64) -> u32`,
  `load_u64_le(&self, at: u64) -> u64`, `load_u64_be(&self, at: u64) -> u64` read a fixed-width
  integer at byte offset `at`, and `store_u16_le(&mut self, at: u64, value: u16) -> ()`,
  `store_u16_be(&mut self, at: u64, value: u16) -> ()`,
  `store_u32_le(&mut self, at: u64, value: u32) -> ()`,
  `store_u32_be(&mut self, at: u64, value: u32) -> ()`,
  `store_u64_le(&mut self, at: u64, value: u64) -> ()`,
  `store_u64_be(&mut self, at: u64, value: u64) -> ()` write one; each declares a `requires`
  precondition that the buffer covers the field (`2 <= len` and `at <= len - 2`, `4`, `8`).
  Unproved calls are rejected at compile time under `--strict-refinements` (`$strict`) and abort at
  runtime (`SIGABRT`) in default and `--release` builds if violated (never returning a `Result` or
  `Option`); parsers over untrusted input must check `buf.len()` first and return their own error.
  `text.lines()` returns `[]&str` on text (`[]&[u8]` on bytes) — a vector of lines, not an iterator.
- **Empty slices:** no zero-length fixed arrays (`[0]T` is refused; a length is a positive
  constant). For a non-allocating empty `&[u8]` use `b""` or a slice range `v[..0]`; `[]u8()` is an
  empty owned vector.
- **Strings:**
  - `&str` is a borrowed validated UTF-8 text view (`&mut str` does not exist). A `&str` passes
    where `&[u8]` is expected, never the reverse.
  - `string` is an owned heap-allocated UTF-8 buffer (`s += t` appends).
  - Text has byte length (`s.len()`) and no integer subscript (`s[i]` is rejected). Use
    `s.bytes()[i]`, `s.chars()`, or `s.char_indices()`. Slicing `s[a..b]` traps unless both ends
    fall on UTF-8 character boundaries; `s.get(a..b)` returns `(&str)?`. On every
    vector and slice (`[]T`, `&[T]`, bytes included), `v.get(a..b)` returns `(&[T])?` and
    `v.get_mut(a..b)` returns `(&mut [T])?` without trapping (`v.get(i)` / `v.get_mut(i)` remain
    single-element accessors).
    Generic slice methods do not apply to text. For example, `s.bytes().get(i)`
    borrows one byte, not a character. Explicit `impl [u8]` APIs still accept text.
  - Common `&str` and `&[u8]` methods resolve automatically without `use strings;`:
    `s.find(needle) -> u64?` (first byte offset), `s.strip_prefix(prefix) -> (&str)?` / `(&[u8])?`,
    `s.strip_suffix(suffix) -> (&str)?` / `(&[u8])?`, `s.split_once(sep) -> (&str, &str)?` /
    `(&[u8], &[u8])?` (head and unsplit tail on the first occurrence of `sep`), `s.split(sep) -> []&str` /
    `[]&[u8]`, `s.lines() -> []&str` / `[]&[u8]`, `s.trim()` / `s.trim_start()` / `s.trim_end()`, and strict
    parsing helpers `s.parse_u64() -> u64?`, `s.parse_i64() -> i64?`, and `s.parse_f64() -> f64?`
    (no surrounding whitespace accepted; call `s.trim().parse_u64()` when trimming is desired).
  - Add `use strings;` for the qualified call and validate external bytes once with
    `strings::validate(bytes)` (`Utf8Error!&str`) or `vec.decode_utf8()` (`string`, or `Err((bytes, e))`
    returning the original byte buffer with `strings::Utf8Error` on failure).
  - `string` is the one owned UTF-8 text type (`&str` its borrowed view); there is no second
    wrapper type. `utf8` keeps checked byte-to-text gates and refusing character operations:
    `utf8::from_bytes(bytes) -> Error!string`, `utf8::slice_chars(text, lo, hi) -> Error!string`, and ASCII-only `utf8::to_upper`/`to_lower`
    (its `Error` names the first ill-formed byte offset, a non-boundary offset, or the unmappable
    code point). Case conversion: `to_upper()`/`to_lower()` allocate and return an owned `string` on
    `&str`/`string` or an owned `[]u8` on `&[u8]`/`[]u8`, applying the built-in Unicode case table
    (ASCII letters and valid 2-byte UTF-8 sequences) and passing all other bytes — including
    ill-formed UTF-8 bytes and 3+/4-byte sequences on raw byte receivers — through unchanged without
    UTF-8 validation or error. `to_ascii_upper()`/`to_ascii_lower()` are defined on `&str`/`string`
    only (not `&[u8]`/`[]u8`), allocate an owned `string`, and map ASCII letters only.
- **Maps:** `[K: V]` (backed by `hashmap::Map<K, V>`, compact insertion-ordered keyed SipHash map).
  Construct with `[K: V]()`, `[K: V]::with_seed(k0, k1)`, literal `["a": 1, "b": 2]`, or empty
  `[:]` when the type is known. Custom keys implement `hash::Hash` and `ops::Eq` (so `$derive(Eq, Hash)` works directly as a map key). IEEE `f32`/`f64` do not implement `hash::Hash`; with `use hash;` use `hash::CanonicalF64::new(f)` / `hash::CanonicalF32::new(f)` for canonical float keys. Writing a
  map type, literal or method brings `hashmap` in automatically, so `.insert`, `.get`, `.remove`,
  `.contains`, `.len`, `.entry`, `.into_iter()` and the rest need no `use hashmap;` line (an
  explicit one is harmless). `contains`, `get`, `get_mut`, `remove`, and `m[key]` accept borrowed
  keys via `hashmap::BorrowedKey<K>` (`&str` for `string` and `&str`, `&[u8]` for `[]u8` and `&[u8]`, `&[T]` for `[]T` and `&[T]`, plus `&K` and auto-reborrowed `&mut K` / `&mut [T]`) with
  zero allocation; nested map indexed assignment (`m["a"]["b"] = 2`, `m["a"]["b"] += 1`) and
  consuming map iteration (`for k, v in m`) work directly. `Map<K, $linear V>` supports
  `$linear` and must-handle value types: `insert` and `remove` return `V?` (must be handled),
  non-empty map literals with linear values are refused, known-empty `[:]` drops cleanly, and
  non-empty linear maps must be consumed via `for k, v in m` (no early `break`/`return`),
  `m.into_values() -> []V`, or `m.into_vecs() -> ([]K, []V)`.
- **Tuples:** `(A, B, ...)`, accessed by `.0`, `.1`, and destructured with `(a, b) := pair;`.
- **Owned heap boxes:** `Box<T>`, allocated explicitly with `Box::new(expr)` — including nested
  `Box<Box<Fn<..>>>` and borrowed payloads (`Box<&T>`, `Box<&mut T>`, `Box<(&T)?>`,
  `Box<&mut dyn I>`) with full borrow-bond and escape checking. `b.*` copies the inner value when
  `T` is `Copy`, or moves it out otherwise.
- **Structs:** Named product types with private fields by default (`pub` exposes a field). Fields
  may declare default initializers (`height: u32 = 0`); these declared defaults are the single
  source of default values for a struct. `Config { width: 1920, .. }` fills omitted fields **only**
  from declared defaults and checks field visibility (E6111, E6112); it never consults `Default`.
  `$derive(Default)` generates `T::default()` from the same declarations: fields with a declared
  default keep it, and fields without one use their field type's `Default`. Thus for every field
  with a declared default, `T::default()` and `T { .. }` agree; a field without one can be filled
  by `T::default()` but `T { .. }` refuses it. `T { f: v, ..base }` is record update, not a
  defaulting mechanism (§4).
- **Enums:**
  - **Tagged enums:** `enum Event { Click(i32, i32), Move { x: i32, y: i32 }, Key(char), Quit }`.
    Variants may be unit, single-payload, multi-payload tuple (`Click(i32, i32)`), or named-field
    struct variants (`Move { x: i32, y: i32 }`). All four forms work in construction, patterns,
    `$derive(Eq, Ord, Hash, Clone, Debug, Error)`, `@for` reflection, and `.iface` files.
  - **Typed enums:** `enum Mode: u8 { Opaque = 0, Alpha = 1 }`. Stored as the named integer
    discriminant; `.u8()` reads the value; `Mode::from_u8(x) -> Mode?` checks whether an integer
    matches a declared discriminant (fieldless untyped enums also provide `from_u8`..`from_u64`
    by declaration ordinal); automatically `Copy`. An immutable value validated locally via
    `Mode::from_u8(...)` (unwrapped with `??`, `?`, `.ok_or(...)` / `.ok_or_else(...)` +
    `?`/`??`/`match`, `if Some(m) :=`, `Some(m) := ... else`, or `match`) or constructed from a
    variant literal matches exhaustively with named arms without emitting a defensive panic guard
    (so it satisfies `$no_panic` and reports `panic 0`). Values of unknown origin (function
    parameters, mutable locals, struct fields, or `extern "C"` / `unsafe` returns) keep a
    defensive invalid-discriminant `rt_abort` guard on exhaustive named-arm `match` (visible in
    `--report effects:panic:FUNCTION`, e.g. `--report effects:panic:main::choose`; replace the last
    named arm with `_` — appending `_` after every named variant is rejected as unreachable — or
    use an untyped enum when `$no_panic` is required on a parameter).
  - **Extensible enums:** `$non_exhaustive pub enum Kind { ... }`. Callers in other packages must
    include a `_` arm when matching; the defining package still matches exhaustively.
- **Errors:** an ordinary struct or enum can be a typed failure. `error` is the owned,
  type-erased carrier.
- **Distinct types and type aliases:**
  - `[pub] [$copy] distinct UserId = u32;` creates a nominal type with the same representation as
    the underlying scalar/type and none of its operators. Construct with `UserId(raw)` and unwrap
    with `.inner()` or the target cast (`.u32()`).
  - `[pub] type Pair = (u64, u64);` defines a transparent type alias.
- **Function pointers, closures, and `dyn`:**
  - `fn(T) -> R` (plain function pointer; optional prefix invocation effects `$no_alloc fn(T) -> R`;
    `unsafe fn(T) -> R` for unsafe functions).
  - `extern "C" fn(T) -> R` (C ABI function pointer; up to 64 arguments; prefix `$no_alloc` / `$blocking` effects allowed; a value comes from C or `p.as_cfn<...>()` inside `unsafe`, not from an `extern "C"` declaration).
  - `Fn(T) -> R`, `FnMut(T) -> R`, `FnOnce(T) -> R` (erased closures, up to 16 parameters; `-> ()`
    may be omitted when the result is unit; boxed owning closure is `Box<Fn(...) -> R>`, built
    explicitly with `Box::new(...)`).
  - `&dyn I`, `&mut dyn I`, `Box<dyn I>` (interface objects; bare `dyn I` is rejected).
- **Raw pointers, FFI, and concurrency primitives:** `*T`, `*mut T`, `CPtr`, `CMutPtr`, `CStr`,
  `handle H`, `Atomic<T>`, `Mutex<T>`, `Scope`, `Task<R>`, `Job<R>`, `TaskFailure`.

### Copy vs Move and Layout Attributes

Structs, ordinary enums (even fieldless ones) and distinct types **move by default**.
Write `$copy` to allow reuse after passing or assigning a value. Every field, payload or
underlying type must itself be `Copy`. The compiler rejects `Drop`, linear values, exclusive
borrows and unconstrained type parameters in a `Copy` contract. Copying shared borrows
(`&T`, `&[T]`, `&str`) preserves their loans.

Primitive values and numeric-representation enums (`enum Mode: u8`) copy automatically.
Tuples, `T?` and `[N]T` copy when all their elements do. Implicit copies of fixed arrays
larger than 64 bytes emit `warning[W0002]`; borrow the array or use `a.clone()` instead.

| Attribute | Applies to | Meaning |
|---|---|---|
| `$c` | `struct` | C ABI layout (natural C field alignment and padding). Required for C interop structs and `offset_of`. |
| `$packed` | `struct`, `$c struct` | 1-byte field alignment with no inter-field or tail padding. Taking references (`&` / `&mut`) to fields (including via pattern matching), implementing `Drop` on a `$packed` struct, or storing inline fields that require `Drop` is rejected (wrap them in `Box<T>`, or store `string`/`[]T` directly); cannot combine with `$align(N)` (including through generic type arguments). |
| `$align(N)` | `struct`, `$c struct` | Minimum alignment `N` (power of two in `1..=65536`), honoured on stack frames, arrays, `Box<T>` boxes, and `[]T` vectors. Cannot appear on fields inside `$packed`. |
| `$copy` | `struct`, `enum`, `distinct` | Opts into a checked `Copy` contract. |
| `$thread_affine` | `struct`, `enum` | Marks a type as bound to its OS thread (not `Send`; cannot be live across a task/job suspension, E6139). |
| `$linear` | `struct`, `enum`, type parameter | Marks a must-consume linear type (`$linear struct T`) or linear-accepting type parameter (`<$linear T>`). |
| `$safe` | `extern "C" fn` | The declaration vouches that every call is sound whatever its arguments are, so calling it needs no `unsafe`. |
| `$test` | `fn` | A test: `$test fn name() { .. }`, private, with no parameters and no result. `grail test` runs it; every other build ignores it. |
| `$non_exhaustive` | `pub enum` | External packages must include a `_` match arm, allowing new variants without breaking them. |
| `$deprecated` / `$deprecated("reason")` | `fn`, method, `struct`, `enum`, `error`, `distinct`, `interface`, `impl`, `const`, `static` | Emits `warning[W0001]` at non-deprecated use sites (propagated across `.iface` files); enforced as an error with `--deny-warnings` or `GRAIL_DENY_WARNINGS=1`. |

> **Layout note:** Layout of non-`$c` structs without `$packed`/`$align(N)` and of enums is
> compiler-chosen and not part of a stable ABI.

```grl
$c struct Header {
    pub magic: u32,
    pub length: u64,
}

$copy distinct UserId = u32;

struct Token {
    value: u64,
}

enum Mode: u8 {
    Fast = 0,
    Safe = 1,
}

type Point = (f64, f64);

fn main() {
    arr: [3]u32 = [1, 2, 3];
    mut vec := []u64[10, 20];
    vec.push(30);
    m := ["a": 1, "b": 2];
    b: Box<u64> = Box::new(42);
    id := UserId(7);
    pt: Point = (1.5, 2.5);
    mode := Mode::Safe;
    hdr := Header { magic: 0x47524C31, length: 64 };
    tok := Token { value: 9 };
    println(f"{arr[0]} {vec.len()} {m.len()} {b.*} {id.inner()} {pt.0} {mode.u8()} {hdr.magic} {tok.value}");
}
```

---

## 3. Bindings, Mutability, and Places

### Local Bindings and Shadowing

| Form | Meaning |
|---|---|
| `x := expr;` | Immutable binding with inferred type. |
| `mut x := expr;` | Mutable binding with inferred type. |
| `x: T = expr;` | Immutable binding with explicit type. |
| `mut x: T = expr;` | Mutable binding with explicit type. |
| `(a, b) := pair;` | Tuple destructuring (`a, b := ...` without parentheses is rejected). |
| `{ x, y } := rec;` | Record destructuring into local bindings; shorthand `{ x, y }` omits unmentioned fields (optional `, ..` is also accepted), while typed `Rec { x, y } := rec;` or `match` arms `Rec { x, y } => ...` require every field unless ended with `, ..`. |
| `(l, r) := split_at_mut(&mut v[..], mid);` | Splits an exclusive slice view into two disjoint `&mut [T]` halves (`&mut v` alone is rejected; pass `&mut v[..]` or `&mut v[a..b]`). |

- Bare `x = expr;` is always assignment to an existing `mut` binding (E0005 if not `mut`).
- Parameters are immutable by default; prefix a by-value parameter with `mut` (`mut x: T`,
  `mut self`, or closure `|mut x| ...`) to make its local binding mutable without re-shadowing
  (rejected on `extern "C"` declarations), or accept `&mut T` to mutate the caller's place.
- **Shadowing:** Rebinding an existing name with `:=` or `name: T = ...` is allowed both in the same
  block and in inner blocks, and may change type or mutability. Shadowing hides refinement facts
  about the outer binding for the duration of the inner scope. An immutable short declaration
  (`name := expr`) in an inner block, loop, or branch that shadows an active enclosing `mut`
  variable emits `warning[W0009]` pointing at both declarations (write `name = expr` to update the
  outer variable, or use an explicit `: T =` annotation / `_name` if shadowing is intentional).

### Module-Level Bindings (`const`, `static`)

- `const NAME: T = expr;` — typed compile-time constant (scalars, `bool`, `char`, floats, `&str`, `string`,
  plain compile-time arrays `[N]T`, structs, vectors `[]T`, or compile-time calls such as `const N: u64 = sum_to(10);`
  and `const ARR: [3]u64 = make_arr();`). `&[u8]` / `&static [u8]` byte-string literals are rejected here (bind one to a local or
  return it from a helper `fn data() -> &static [u8] { b"..." }`). Initializers accept constant expressions —
  literals, other constants, integer limits (`u32::MAX`), `size_of`/`align_of`, target queries (`target.os`,
  `target.arch`, `target.pointer_bits`), arithmetic/bitwise/comparison/logical operators, folded integer conversions
  (such as `SMALL.u64()` or `(-5).i32()`), composite literals (`[N]T`, structs, `[]T`), and direct compile-time
  calls (`sum_to(10)`, `@build()`); arbitrary method calls such as `"hi".to_string()` or `(5u64).abs()` are
  rejected. Order-independent at module level
  and also allowed inside function blocks. (Module-level inferred `NAME := expr;` was removed in 0.9.0.)
- `static NAME: T = expr;` — one immutable read-only object at a single address (`static mut` does
  not exist; use `Mutex<T>` or `Atomic<T>` for shared mutable state). Module-level only, cannot be generic, and cannot
  hold borrows. Supports integers, floats (`f32`/`f64`), `bool`, `char`, `string`, `distinct` scalars, fixed arrays
  (`[N]T`, including nested arrays and float arrays), structs (including float and array fields), vectors
  (`[]u64[1, 2, 3]`, `[]f64[...]`, `[]P[...]`), and compile-time calls (`static TABLE: []u64 = build();` or `@build()`).
  Initializers accept the same constant expressions as `const` (literals, other constants, operators, folded
  integer conversions, composite literals, and direct compile-time calls); arbitrary method calls such as
  `"hi".to_string()` or `(5u64).abs()` are rejected.

### Place Expressions and Projections

A **place** is a local binding, field (`r.field`), dereference (`p.*`), or indexed element
(`v[i]`, `data[b].gets[j]`).

- Dereference is strictly postfix: `r.*` and `r.* = v` (prefix `*r` is rejected). Field access
  (`.f`), method calls (`.m()`), indexing (`[i]`), and borrows automatically see through references
  and boxes.
- Projections read directly through intermediate records: indices are checked once and only the
  leaf value is loaded.
- Any unsigned integer (`u8`, `u16`, `u32`, `u64`) can index a vector, slice, fixed array, or byte
  view and bound a slice or range (`v[i]`, `s[lo..hi]`); signed integers remain rejected, and
  converting a value to the type it already has (`x.u64()` on `u64`) emits `warning[W0007]`.
- An index or slice expression that mutates, moves, or drops its own base (`v[f(&mut v)]`) is a
  borrow conflict; bind the index first.
- Universal place helpers (add `use mem;` to call the `mem::*` ones): `mem::replace(&mut x, new_val)`
  (replaces in place and returns the old value), `mem::take(&mut x)` (moves the value out and leaves the
  type's `Default`), `mem::swap(&mut a, &mut b)`, `x.drop()` (early drop), and `x.dbg()`. Method name `drop` is
  reserved from user inherent and interface shadowing (`impl Drop for T { fn drop(&mut self) }`
  remains the custom cleanup hook; free functions named `drop` remain ordinary identifiers; `replace` is an ordinary name).

```grl
const PAGE: u64 = 4096;
const SCALE: f64 = 1.5;

fn make_table() -> []u64 {
    []u64[1, 2, 4, 8]
}

static POWERS: []u64 = @make_table();

struct Pair {
    pub x: u64,
    pub y: u64,
}

fn main() {
    x := 10;
    base := x + 5;
    mut p := Pair { x: base, y: 2 };
    r := &mut p.y;
    r.* = 20;
    { x, y } := p;
    println(f"{PAGE} {SCALE} {POWERS.len()} {x} {y}");
}
```

---

## 4. Expressions and Control Flow

### Operator Precedence

From highest precedence to lowest (verified against `fn prec` in `compiler/native.grl`):

| Level | Operators | Associativity / Notes |
|---|---|---|
| Postfix | `f(..)`, `x.m(..)`, `x.f`, `x[i]`, `x.*`, `?` | Left-to-right. Record update uses struct literal syntax `T { f: v, ..base }` (copies unmodified fields from `base`; does not apply defaults). |
| Unary prefix | `!`, `~`, `-`, `&`, `&mut` | `!` is logical NOT (`bool` only); `~` is bitwise complement (integers / `ops::Not`); postfix `.method()` binds tighter than unary `-` uniformly (`-5i64.abs()`, `-5.0.abs()`, and `-x.abs()` all parse as `-(...abs())`, while `-128.i8()` / `-1.wrap_u8()` convert the negative unsuffixed literal); heap boxing uses `Box::new(v)` rather than a prefix operator. |
| 9 | `*`, `/`, `%` | Left-to-right. |
| 8 | `+`, `-` | Left-to-right. |
| 7 | `<<`, `>>` | Left-to-right. |
| 6 | `&` | Bitwise AND. |
| 5 | `^` | Bitwise XOR. |
| 4 | `|` | Bitwise OR. |
| 3 | `==`, `!=`, `<`, `<=`, `>`, `>=`, `??` | Comparisons and coalesce. `??` parses its right side one level tighter, so `a ?? 0 == 1` parses as `(a ?? 0) == 1`. |
| 2 | `&&` | Short-circuit logical AND (`bool`). |
| 1 | `||` | Short-circuit logical OR (`bool`). |
| Range | `a..b`, `a..=b` | Half-open and inclusive integer ranges. |
| Assignment | `=`, `+=`, `-=`, `*=`, `/=`, `%=`, `&=`, `|=`, `^=` | Statements only (not value-yielding expressions). |

### Checked, Wrapping, and Saturating Arithmetic

- All integer operators (`+`, `-`, `*`, `/`, `%`) and `.pow(exp)`, compound assignments, SIMD integer lanes,
  and narrowing casts (`x.u8()`, `x.i32()`, etc.) are **checked in every build profile** (dev and
  release). Overflow, underflow, division/remainder by zero, and out-of-range conversions trap at
  run time; when both operands are compile-time constants (e.g. `3u64 - 5u64`, `1u64 << 64`,
  `1 / 0`, `-128i8 / -1i8`, `BIG + BIG`), the trap is a compile error.
  `--overflow=wrap` is refused (E6133).
- The overflow, division/remainder, shift, and cast prover applies across all
  eight integer widths (`u8`, `u16`, `u32`, `u64`, `i8`, `i16`, `i32`, `i64`):
  - For unsigned `/`, `%`, `/=`, `%=`, proving `d != 0` (nonzero literal,
    `requires d != 0` / `d > 0`, or a live guard) discharges the trap.
  - For signed `%` / `%=`, proving `d != 0` suffices (`MIN % -1 == 0`); for
    signed `/` / `/=`, the prover requires both `d != 0` and proof that
    `MIN / -1` is impossible (`d > 0`, `d < -1`, `d != -1`, `n >= 0`, or
    `n > T::MIN`).
  - For signed `+`, `-`, `*` (and compound `+=`, `-=`, `*=`), both the lower
    bound (`>= T::MIN`) and upper bound (`<= T::MAX`) must be proved; for
    narrow widths (`u8`/`u16`/`u32`/`i8`/`i16`/`i32`), type bounds and
    width-checked witnesses apply.
  - Bounds on any integer local can discharge checked conversions across
    widths and signedness (e.g. `if i < 0 { return 0; } i.u64()` for signed
    `i8`–`i64`, `if n > 255 { return 0; } n.u8()` for `u64`, or
    `-128 <= x && x <= 127` for `x.i8()`). Writes, mutable loans and shadowing
    invalidate prior bounds.
- **Explicit wrapping:** built-in `x.wrap_add(y)`, `x.wrap_sub(y)`, `x.wrap_mul(y)`,
  `x.wrap_pow(y)`, truncating casts `x.wrap_u8()`..`x.wrap_i64()`, SIMD `.wrap_sum()`, and
  atomic `fetch_wrap_add` / `fetch_wrap_sub`.
- **Explicit checked (returns `T?`):** built-in `x.checked_add(y)`, `x.checked_sub(y)`,
  `x.checked_mul(y)`, and prelude `x.checked_div(y)`.
- **Explicit saturating and prelude scalar methods** (`lib/scalar`, auto-loaded with no `use`):
  `x.saturating_add(y)`, `x.saturating_sub(y)`, `x.min(y)`, `x.max(y)`, `x.clamp(lo, hi)`, `x.pow(exp)`,
  `x.count_ones()`, `x.leading_zeros()`, `x.trailing_zeros()`, `x.to_string()`, plus signed
  `x.abs()`, `x.signum()`, `x.is_negative()`, `x.is_positive()`. SIMD float-to-int saturation uses
  `.sat_trunc_i32()`.
- Integer `min` and `max`, integer and floating-point `clamp`, and the `f32` / `f64`
  methods from `lib/math.grl` (such as `sin` and `pow`, resolved on demand) declare `$no_alloc $no_block`.
  These are not `$no_panic` promises: `clamp` still checks `lo <= hi`.

### Blocks, `if`/`else`, `if Pat :=`, and `Pat := expr else`

- **Tail expressions:** The final expression of a block without a trailing `;` is the block's
  value; a trailing `;` yields `()`. `return` exits the enclosing function early.
- **`if` / `else`:** Conditions must be `bool`. `if` is an expression when all branches yield a
  compatible type.
- **`if Pat :=` and pattern chains:** `if Some(v) := opt { ... } else { ... }`. On a miss, the
  value stays with its owner. Conditions can chain left-to-right with `&&`:
  `if Some(a) := opt1 && a > 0 && Some(b) := opt2 { ... }`. Start a pattern chain with `Pat := expr`
  before any `&&` boolean guard (or nest `if cond { if Pat := expr { ... } }` when the guard must run first).
- **`Pat := expr else`:** `Some(v) := opt else { return 0; };`. The `else` block must diverge
  (`return`, `break`, `continue`, `panic`, etc.); on a miss, the value remains available in `else`.

### `match`, Exhaustiveness, and Patterns

`match` is an expression and must be **exhaustive** (E0011). Exhaustiveness and unreachable-arm
checking run across tuples, structs, nested variants, integer/`char` intervals (skipping UTF-16
surrogates), slices, and fixed-length `[N]T` arrays, naming a concrete missing case when a match
is incomplete. Guarded arms (`pat if cond => ...`) never count toward exhaustiveness.

One unified pattern grammar works across **every pattern position**: `match` arms (including
`match (a, b)`), `if Pat := expr`, `while Pat := expr`, `Pat := expr else { ... }`, `for Pat in`,
irrefutable `Pat := expr;`, and irrefutable function parameters (`fn sum((a, b): (u64, u64)) -> u64`).
`return`, `break`, `continue`, and `assert(...)` are allowed directly as `match` arm bodies without braces (`assert(...)` is also allowed directly as a short closure body such as `|| assert(cond)` or `|k, v| assert(...)`).

Supported pattern forms (nestable to arbitrary depth, including owned payloads):
- Wildcard `_` and variable binding `name` / `mut name` (a bare name **always** binds; it never
  matches a constant or user enum variant).
- Literals (integers, characters, `bool`, strings, byte strings) and integer/`char` ranges:
  inclusive (`0..=9`, `'a'..='z'`), half-open (`0..10`), and open-ended (`..0`, `..=9`, `10..`).
- Enum variants `Enum::Var(...)` / `.Var(...)` (unit, tuple, or struct `{ x, y, .. }` variants),
  plus built-in `Some(pat)` / `None` for `T?` and `Ok(pat)` / `Err(pat)` for `E!T` / `!T`.
- Tuples `(a, b)` and structs `Point { x, y }` or shorthand `{ x, y, .. }` when the struct type
  is known.
- Slice and fixed-array patterns on `&[T]`, `&mut [T]`, `&[u8]`, and `[N]T`: `[]`, `[a, b]`,
  `[first, ..rest]`, `[..init, last]`, and `[first, ..mid, last]`.
- Whole-value binding `pat as whole` (e.g. `Some(n) as whole`; moving both `whole` and an owned
  sub-binding is rejected).
- Results and structural unions: results (`E!T` and `!T`) always match with `Ok(v)` / `Err(e)`
  (and `Err(e: ErrorType)` / `Ok(v: T)` to distinguish union members or downcast `!T`). Bare type
  patterns (`n: u64 => ...`, `_: string => ...`) apply only to structural unions (`A | B`).
- Or-patterns: `.Add(n) | .Sub(n) => n`, including nested or-patterns (every alternative must
  bind the same names at the same types).

**Two-phase ownership in patterns:**
- Every pattern tests all conditions first and binds or moves second: a miss in `match`, `if`,
  `while`, `:= else`, or a failed guard leaves the value with its owner. Linear (`$linear`) and
  must-handle (`E!T`, `!T`) obligations stay enforced on every path; `_` leaves a named owner in
  place and cannot silently discard a must-handle result or linear value (E6200/E6202).
- Matching through references uses no `ref` keyword:
  - `match &x` (and `if`/`while`/`:= else` on `&x`) follows one unified `Copy` rule: it copies
    `Copy` payloads by value (primitives, typed enums, raw pointers, `$copy` structs/enums/distinct,
    structural `Copy` tuples/options/arrays, shared borrows, and generic `T: Copy`, propagating any
    borrow loans) and borrows non-`Copy` or unbounded generic `T` payloads shared (`&T`).
  - `match &mut x` borrows **every** payload and struct/tuple field exclusively (`&mut T`, plain
    values included), with disjoint field borrows (`{ a, b } := &mut s`), so `a.* += 1` updates in
    place. Refined fields cannot be bound through `&mut`.

### Loops, Labels, `defer`, and `errdefer`

- `while cond [invariant pred ...] { ... }` and `while Pattern := expr [&& guard ...] { ... }` (supports chained `&& cond` and `&& Pat2 := expr2` guards matching `if`, dropping bound payloads cleanly when a guard fails).
- `loop [invariant pred ...] { ... }` — infinite loop expression; `break value;` exits with `value`.
- `for ... [invariant pred ...] { ... }` loops (contextual `invariant` clauses are checked on loop entry, before each `continue`, and on the loop backedge; retained after loop exit when preserved on all `break` paths; variables named `invariant` remain valid):
  - `for i in n` (iterates `0..n` with `i < n` proved as a refinement fact),
  - `for i in a..b` / `for i in a..=b`,
  - `for x in vec` (copies `Copy` elements — primitives, `$copy` structs/enums/distinct, structural `Copy` tuples/options/arrays, shared borrows `&T` / `&str` / `&[T]` / `&dyn I`, and generic `T: Copy` — by value while keeping `vec` live and preserving borrow loans; moves non-`Copy` and unbounded generic `T` elements out, consuming `vec`),
  - `for x in &v` / `for x in &mut v` (borrows elements),
  - `for i, x in &v` / `for i, x in &mut v` (yields in-bounds index `i` and element borrow `x`).
- **Labeled loops:** Prefix `loop`, `while`, or `for` with `'label:` and target it with
  `break 'label`, `break 'label value`, or `continue 'label`.
- **Scope guards:**
  - `defer stmt;` or `defer { ... }` runs at every normal scope exit in LIFO order, interleaved
    with local drops.
  - `errdefer stmt;` or `errdefer { ... }` is allowed in result-returning functions and runs only
    when leaving with an error. An error exit checks the guard against the values still owned
    on that path. In an ordinary function, a guard that no error exit reaches is still checked
    with the moves and borrows at registration. It does not run or consume anything on success.

```grl
enum Op {
    Add(u64),
    Sub(u64),
    Nop,
}

fn eval(op: Op, base: u64) -> u64 {
    match op {
        .Add(n) | .Sub(n) if n == 0 => base,
        .Add(n) => base.wrap_add(n),
        .Sub(n) => base.saturating_sub(n),
        .Nop => base,
    }
}

fn main() {
    mut acc := 10;
    if Some(a) := acc.checked_add(5) && a > 10 {
        acc = a;
    }
    found := 'outer: loop {
        for i in 1..=5 {
            if i == 3 {
                break 'outer eval(Op::Add(i), acc);
            }
        }
    };
    println(f"{found}");
}
```

---

## 5. Functions, Methods, Generics, Interfaces, Closures, and `$derive`

### Functions and Methods

```text
[attributes] [pub | pub(package)] [unsafe] fn name<lifetimes, types, const values>(
    param: T [= default] [requires pred], ...
) [-> ReturnType] [requires pred] [ensures pred] { ... }
```

- Functions returning `()` may omit `-> ()` and the final `return;`.
- **Named arguments, parameter defaults, and trailing commas:** Callers may pass arguments by name
  (`rect(1, height: 2, width: 5)` — including alongside inline closures, `|`, `||`, nested generic
  calls, and two-phase `&mut` borrows), include an optional trailing comma after the last argument
  (`f(a, b,)`), and omit trailing parameters that declare defaults. Parameter
  and field defaults resolve lexically in their defining module with caller locals hidden; explicit
  arguments evaluate left-to-right, followed by omitted defaults in parameter order, contributing
  their effects and cleanup obligations to the call. Public parameter names and defaults are part of
  the module contract (flagged as breaking by `grail iface diff`).
- **Local declarations:** A function or block body may declare block-scoped `const`, `type`, `struct`, `enum`
  (with `$copy`, `$linear`, `$packed`, `$align`, `$c`, `$derive`, and typed enum representations), and local `fn`
  items. A non-generic local `fn` is a named closure that may capture outer bindings and call itself recursively
  (with an explicit return type). A generic local `fn name<...>(...)` (optionally with effect attributes such as
  `$no_alloc`) is a local monomorphized template scoped to its enclosing block (it cannot carry a capture list).
- **Inherent methods and S15 built-in resolution:** `impl MyType { pub fn method(&self) -> u64 { ... } }`. Receivers are
  `self`, `&self`, `&mut self`, `&a self`, or `&a mut self`. Only the standard library may write
  inherent `impl` blocks for built-in types; user code adds methods to built-in types through an
  interface. Standard built-in methods from `strings`, `vecs`, `iter`, `math`, `bytes`, `clone`,
  `default`, `sync`, and `chan` resolve automatically on demand from the receiver's type without
  `use` (linking only modules actually called); `pool`, `sha256`, and `xxhash` remain explicit
  `use` exceptions. Because inherent methods take precedence over interface methods in dot-call
  syntax (`x.m()`), a user interface defining a method with the same name as a standard built-in
  method (on `str`/`string`, slices/vectors, numbers, or options) never shadows the standard
  method in either the declaring or an importing package — the compiler emits warning `W0008`
  naming the shadowed in-scope interface; call the interface method explicitly via
  `Iface::method(...)` (or `mod::Iface::method(...)`), while non-colliding user interface methods
  continue to work via dot-call.

### Generics

- Generic parameter lists place lifetimes (lowercase) before type parameters (`UpperCamel`),
  value parameters (`<@N: u64>` or `<@B: bool>`), and effect parameters (`<$E>` or with a default
  constraint `<$E = $no_suspend>`): `fn f<a, T: Shape, @N: u64, $E>(...)`.
- Every generic instantiation is **monomorphized** (specialized); templates are checked with opaque
  affine type variables before instantiation. Expanding polymorphic recursion is rejected (E6117).
- Type/value arguments are inferred or written directly without turbofish: `identity<u64>(x)`,
  and on a generic type's own function `BTree<u64, string>::new()` (type and arguments before `::`);
  `scale<4>(10)`.
- **Bounds:** interface bounds (`T: Shape`, `T: ops::Add<Output = T>`, parameterized bounds `Q: hashmap::BorrowedKey<K>` and `T: ops::Mul<f32, Output = T>`), capability bounds (`Copy`
  for bitwise-copyable types including `$copy struct W<T: Copy>` and `$copy enum E<T: Copy>`,
  `Send`, `Share`, `Owned`, `Plain` for owned drop-free inline data such as `bump::Region` elements),
  `Ordinal` (built-in interface for fieldless enums with at most 64 variants, exposing
  `.ordinal()`), callable bounds (`F: Fn(u64) -> u64`), effect parameters (`<$E>` or
  `<$E = $no_suspend>`, instantiated with an effect set such as `$no_suspend`, `$no_alloc`, or
  `$none` and propagated through prefix callable effects `$E Fn(...)`), and `$linear T` (promises the body
  treats `T` linearly and never silently drops it, so callers may pass either ordinary affine
  types or linear/must-handle result types, E6201). Combine bounds with `+`.

### Interfaces, `impl`, and `dyn`

- Declare with `interface Name<T> { type Output; fn method(&self) -> Self::Output; }` and
  implement with `impl Interface for Type { ... }` (or `impl<T: Bound> Interface for Wrap<T>`).
- **Coherence:** An `impl Interface for Type` must live in the package of either the interface or
  the implementing type; overlapping implementations are rejected.
- **Associated constants (S18) and super-interface bounds:** Interfaces may declare associated
  constants (`const ZERO: Self;`, `const GAIN: u64;`) and super-interface capability bounds or
  associated-type equalities (`interface Num: Copy + Eq + order::Ord + Add<Output = Self> + ...`).
  Every `impl` supplies its constants (`const ZERO: u64 = 0;`); generic code reads `T::ZERO` or
  `Self::ZERO`, concrete code reads `Type::CONST` or `u64::ZERO`, and both travel across `.iface` files.
- **Operators and numeric interface:** Implement interfaces from `lib/ops` (`ops::Eq`, `ops::Add`,
  `ops::Sub`, `ops::Mul`, `ops::Div`, `ops::Rem`, `ops::BitAnd`, `ops::BitOr`, `ops::BitXor`,
  `ops::Shl`, `ops::Shr`, `ops::Neg`, `ops::Not`, and `ops::Num` with `ZERO` and `ONE` for all 10
  built-in number types, powering generic `sum`, `min`, and `max` on slices and vectors) and `order::Ord`. `order::Ord` extends `ops::Eq` (`pub interface Ord: Eq`), so a single `K: order::Ord` bound grants both ordering (`<`, `<=`, `>`, `>=`) and equality (`==`, `!=`) without writing `K: ops::Eq + order::Ord`. Every operator method borrows its operands
  (`&self` and `rhs: &Rhs`), so generic comparisons and arithmetic work directly on values,
  references, slice elements (`xs[i] < xs[j]`, `xs[i] + xs[j]`), borrowed fields, and `a.*`
  without copying; compound assignments (`+=`, etc.) follow automatically, including through
  exclusive references (`r.* += rhs`, `s.* += "x"` on `&mut string`, and `a.* += rhs` via
  `ops::*`). Mutable slices `&mut [T]` also support in-place `.swap(i, j)` and `.reverse()` for any
  element type `T` (`reverse()`, proved `swap(i, j)`, `[u8]::sort()`, and `[i8]::sort()` are
  `$no_panic $no_alloc`).
- **Opaque return types (`-> some Interface`, S17):**
  - A function or inherent method may hide its concrete return type behind `-> some Interface`
    (with optional fixed associated types and extra bounds: `-> some iter::Iterator<Item = u64> + Send`,
    `-> some Show + Copy`).
  - Callers see only the declared interface(s), fixed associated types, blanket impls (e.g. `IterExt`),
    and promised capabilities (`Copy`, `Send`, `Share`, `Owned`) — concrete fields, concrete type identity,
    and unpromised interfaces/capabilities remain opaque.
  - Strictly limited to return position of functions and inherent methods (including return wrappers
    such as `(some Show)?`, `E!(some Show)`, and `(some A, B)`): refused in parameters, struct
    fields, interface methods, `extern` functions, and callable types. All `return` paths and the
    tail expression must agree on one concrete type for each `some` slot (with `None` and error
    branches unifying cleanly), and recursive `-> some` functions are rejected.
  - Monomorphized directly with zero boxing or dynamic dispatch, reusing generic `.iface` body
    summaries for cross-module calls.
- **Dynamic dispatch:**
  - Borrowed interface objects `&dyn Shape` and `&mut dyn Shape` are fat pointers with no heap
    allocation.
  - Owned interface objects are explicitly boxed: `Box<dyn Shape>`, constructed with `Box::new(value)`. Bare
    `dyn Shape` is rejected.
  - Generic type parameters convert to interface objects directly: `T: Shape + Owned` boxes to `Box<dyn Shape>`
    (with `Send`/`Share` and fixed associated types checked on the bounds, and `$linear` rejected by E6202),
    `T: Shape` boxes to a borrowing `Box<dyn<s> Shape>`, and `&T` / `&mut T` coerce to `&dyn Shape` / `&mut dyn Shape`.
  - Erasing a `$thread_affine` type requires `dyn<thread_affine> Shape` (E6140), checked on generic specializations too.

### Closures

- Syntax: `|x| expr`, `|x: u64, y: u64| -> u64 { ... }`, `|| expr`.
- **Capture rules:** Closures borrow captured bindings by default (shared for reads, exclusive for
  writes) and release loans at last use; shared references and slices (`&T`, `&[T]`, `&str`)
  default-capture by copy without moving out of the caller. Explicit capture lists control ownership
  and field-level borrows: `[copy n, move buf, &rec.a, &mut rec.b] |x| ...` (and `E0006` suggests a
  field capture such as `[&mut st.a]` when an implicit whole-struct closure borrow conflicts with
  another field). Explicit shared captures `[&atomic]` / `[&ch]` permit interior-mutating `&self`
  methods on `Atomic<T>` and generic structs (`Channel`, `Mutex`, `RwLock`, etc.). Unlisted
  variables stay borrowed.
- **Callable kinds:** `Fn` (shared call), `FnMut` (exclusive call; an `FnMut` parameter may be called
  directly without a `mut` rebinding, while a local `FnMut` closure binding must be `mut`, e.g.
  `mut f := |...| ...`), and `FnOnce` (consumes captured environment; called at most once, including by
  by-value `self` method calls). A closure capturing `$linear` or must-handle `E!T` values is
  `FnOnce` when its body consumes them on every path; it may be invoked directly, passed to
  `task_scope` (and forwarded across `task_scope` into `sc.spawn`), or passed to a direct `FnOnce`
  parameter proven by interprocedural consumption analysis (recorded in `.iface` v32) to consume its
  parameter on every path (including `thread::spawn`, `Threads::spawn`, `thread::scope`, and
  `pool::spawn`). Uninvoked drops, `Box<FnOnce>`, and callees that may drop an `FnOnce` uncalled
  remain rejected with `E6202` / `E6200`.
- **Callable effects and properties:** invocation effects are written in front with `$`
  (`$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`, `$deterministic`, `$no_host`, or an
  in-scope effect parameter `$E`), matching function declarations. Capabilities, at most one
  lifetime, and cleanup `drop($...)` go inside `<...>`, printed in canonical order:
  1. **ownership/lifetime:** `Owned` (closure captures no borrows) or a single lifetime `s`
     (mutually exclusive);
  2. **capabilities:** `Send`, `Share`, `thread_affine`;
  3. **cleanup:** `drop($...)` at the end, using `$`-prefixed effect bounds (or `drop($none)` to
     explicitly relax default cleanup bounds on `Fn` / `FnMut`).

  So `$no_alloc FnMut<Send, s, drop($no_block)>(&Ctx) -> R`, `Box<Fn<Owned>(u64) -> u64>`,
  `$no_alloc $no_host fn(i64, i64) -> i64`, and `$no_alloc extern "C" fn(i64) -> i64`. Raw function
  pointers state invocation effects only (no captures); `dyn` states capabilities and one lifetime.
  - Callback types follow the same single-input lifetime elision rule as functions: `Fn(&P) -> &u64` ties
    its output borrow to its single input reference (accepting closures such as `|q| &q.a` and named functions,
    rejecting ambiguous multi-input elision like `Fn(&P, &P) -> &u64`, and refusing captured-outer or local escapes
    with E0010). A raw function pointer type behaves the same way: `fn(&P) -> &u64` ties its output to its single
    input reference, and an elided reference input in any position (such as a struct field) occupies the pointer
    type's own per-call elision scope rather than the enclosing declaration's. Generic callable bounds
    (`F: Fn(T) -> T`) also infer reference closure parameters (`|s| s` for `T = &str`) with fresh lifetimes
    automatically.
  `grail fmt` rewrites property lists into canonical order. Duplicates and contradictions are
  refused (`FnMut<Share>`, `thread_affine` with `Send`/`Share`, `Owned` with a lifetime).
- **Retention and boxing:**
  - A bare `Fn(..)` / `FnMut(..)` parameter is lent for the call (the callee cannot retain it past
    the call). Calling `f(...)` does not consume an `Fn`/`FnMut` binding, but passing `f` *by value*
    to another function moves that local binding (even if the callee does not store it). To both call
    and forward the same callback repeatedly (e.g. in recursive traversal), take `&mut FnMut(..)` or
    `&Fn(..)` and pass `&mut f` or `&f`. Generic combinators (`F: FnMut(..)`) may store
    and return `F` directly (`keep` was removed — borrow checking tracks capture loans through the
    return type).
  - Storing or returning an erased closure in a struct field, result, static, or collection element
    requires explicit boxing `Box<Fn(..)>` (or `Box<Fn<Owned>(..)>` / `Box<Fn<s>(..)>`), constructed
    explicitly with `Box::new(...)` (no implicit closure boxing). A `Box<Fn(..)>` / `Box<FnMut(..)>`
    / `Box<FnOnce(..)>` parameter behaves uniformly with a struct field: the callee may store or
    return it, elided reference inputs (such as `Box<FnMut(&str) -> ()>`) stay per-call, and callers
    cannot pass a borrowing closure into an unlabelled `Box<Fn(..)>` parameter (declare a lifetime
    `Box<Fn<s>(..)>` when borrowing is intended).
  - One diagnostic family covers all of these: `error[E6220]` names the failed property
    (`retention`, `lifetime`, `capability`, `effect`, `cleanup` or `boxing`) and the value or effect
    it was asked of; `grail explain E6220` covers the family.

### `$derive(...)`

Write `$derive(...)` once immediately before a `struct` or `enum`:

| Derive | Generated implementation | Notes |
|---|---|---|
| `Eq` | `impl ops::Eq` | Field-wise structural equality (auto-loads `ops`). |
| `Ord` | `impl order::Ord` | Lexicographic ordering via `order::Ord::less`. `$derive(Ord)` generates `ops::Eq` automatically (no separate `$derive(Eq)` is needed; a handwritten `impl order::Ord` requires `ops::Eq` to be derived or implemented on the type). `order::Ord` extends `ops::Eq`, so `K: order::Ord` implies `==`/`!=` as well; enums order by variant declaration order then payload; includes `f32`/`f64` (total order: NaN sorts after every number, `-0.0 == +0.0`; [decision record](design/float-ord.md)), `bool`, and `char` (auto-loads `order`). |
| `Hash` | `impl hash::Hash` | Field-wise hashing (auto-loads `hash`). |
| `Clone` | `impl clone::Clone` | Deep copy, including vectors, strings, options, and maps (auto-loads `clone`). `$copy` records and enums clone as a value copy without an impl. |
| `Debug` | `impl debug::Debug` + inherent `show` | Used by `f"{x}"` / `println(f"{x}")`. Auto-loads `debug`. |
| `Error` | `impl errs::Error` | No import needed. `message()` returns an owned string from `show()` if present, otherwise the type name or `Type::Variant`. |
| `Default` | `impl default::Default` + inherent `default()` | Structs only. Uses declared field defaults, then each field type's `Default` for fields without one (§2); refused on enums. |
| `MyIface` / `mod::MyIface` | `impl MyIface for T {}` | Any visible interface whose methods all have default bodies (and no required associated types or constants). Refused if any method lacks a default body. |

Built-in containers (`Option`, `Result`, tuples, slices `&[T]`, vectors `[]T`, fixed arrays `[N]T`,
`Box<T>`, `rc::Rc<T>`, `rc::Arc<T>`, and `hashmap::Map<K, V>`) format in `f"{x}"`, compare (`==`/`!=`),
order (`<`/`<=`/`>`/`>=`), hash, and clone when their element types do, and `$derive(...)` works
through them automatically. Deliberate refusals: `Ord` and `Hash` refuse `hashmap::Map<K, V>` (maps
are unordered), and `Hash` refuses `f32`/`f64` (wrap with `hash::CanonicalF64::new(x)` / `hash::CanonicalF32::new(x)`).

```grl
interface Shape {
    fn area(&self) -> u64;
}

$derive(Eq, Clone, Debug, Default)
struct Square {
    pub side: u64 = 1,
}

impl Shape for Square {
    fn area(&self) -> u64 {
        self.side * self.side
    }
}

fn sum_areas<T: Shape>(xs: &[T]) -> u64 {
    mut total := 0;
    for s in xs {
        total += s.area();
    }
    total
}

fn make_adder(k: u64) -> Box<Fn<Owned>(u64) -> u64> {
    Box::new([copy k] |x: u64| -> u64 x + k)
}

fn main() {
    sq := Square { side: 4 };
    squares := []Square[sq.clone(), Square { .. }];
    mut objs := []Box<dyn Shape>();
    objs.push(Box::new(sq));
    add5 := make_adder(5);
    println(f"{sum_areas(&squares)} {objs[0].area()} {add5(10)}");
}
```

---

## 6. Ownership, Borrowing, Lifetimes, Linear Types, and Drop Order

### Ownership and Borrowing

- Values have a single owner and move by default unless `Copy`. Use-after-move is a compile error
  (E0006).
- **Aliasing XOR mutability:** At any point, a place may have either any number of shared borrows
  (`&T`) or one exclusive borrow (`&mut T`), never both (E0008). Mutation through `&T` is refused
  (E0009).
- **Per-path loan lifetimes:** Loans end at their last use and on control-flow paths that cannot
  reach their holder again. Loops may replace a holder whole between iterations. Shared `&T` cursor
  descent works; a mutable cursor may step with `node = &mut node.kids[i]` when no borrow of the old
  node, and no earlier name for the reference, is used again (see `docs/deliberate-limits.md` §17).
- **Disjoint borrows:** Distinct struct fields may be borrowed independently; `split_at_mut`
  produces disjoint `&mut [T]` borrows of a slice.
- A destructor (`Drop`) counts as a use of any borrow stored inside the value being dropped.

### Lifetimes

- **User lifetimes have no tick:** declare them as lowercase identifiers in `<a, b>` and apply them
  as `&a T`, `&a mut T`, `&a [T]`, or `&a str`. Write `&a mut T`, never `&mut a T`.
- **Lifetime outlives bounds:** Functions, methods, and `impl` blocks accept directional outlives
  bounds `<a, b: a>`, multi-bounds `<a, b, c: a + b>`, forward references `<b: a, a>`, and
  `<b: static>`. When `b: a` holds, a shared borrow `&b T` (or `&b str` / `&b [T]`) may be
  returned or stored where `&a T` is expected (`&mut` referents remain invariant), and callers
  enforce `b: a` both within a module and across module boundaries via `.iface` v32.
- **Stored-borrow projections:** Reading a shared stored borrow (`&a T`, `&a str`, `&a [T]`) from
  `&self` (e.g. `fn get(&self) -> &a str { self.s }` or elided `-> &str`) or matching `&Enum<a>`
  copies the shared borrow with its stored lifetime `a` (shortening to `&'self` when elided),
  while `&a mut T` / `&a mut [T]` fields stay non-Copy and cannot be yielded through `&self` or
  outlive `&mut self` without consuming `self`.
- **Elision:** Lifetimes may be omitted when a function has a single input reference or a `&self` /
  `&mut self` receiver; the output reference inherits that lifetime. Name lifetimes explicitly when
  disambiguating multiple input references or when a struct/enum stores a borrow.
- **Static lifetime:** `&static T`, `&static str`, and `&static [u8]` denote borrows of static
  read-only storage (such as string/byte literals). Like user lifetimes, `static` has **no** leading tick (declaring `<static>` or writing
  `&'static` is rejected).
  `&static mut T` does not exist.

### Linear Types

Declare a type that must never be silently dropped with `$linear`:

```grl
$linear struct Receipt {
    id: u64,
}

impl Receipt {
    fn finish(self) -> u64 {
        { id } := self;
        id
    }
}
```

- Every normal control-flow path must consume a linear value by passing it on, returning it, or
  destructuring it (`{ id } := self;` or `match self { Receipt { id } => id }`); dropping it
  silently is a compile error (E6202).
- A linear type cannot implement `Drop`, and an `error` type cannot be linear. A `$linear enum`
  cannot have a scalar integer representation (`: u8`, etc.) because typed enums are `Copy`.
- An enum declared `$linear` may be constructed, matched by value, or matched through `&mut` only
  in its defining module (in every pattern position: `match`, `if`, `while`, `:= else`, `for`,
  parameters, and nested patterns). Matching through `&` stays legal everywhere, and plain enums,
  `Option<T>`, and `E!T` keep inheriting linearity from linear payloads while remaining matchable
  everywhere.
- Generic parameters accept linear types only when declared `$linear T` (E6201).
- Standard OS handles (`fs::File`, `socket::Stream`, `socket::Listener`, `socket::Datagram`,
  `tls::TlsStream<T>`, `process::Child`) are linear and are consumed by `.close()` / `.wait()`; a
  `TlsStream<t, T: io::Read + io::Write>` borrows its byte transport (a socket or an in-memory
  buffer), so `close` releases the TLS session and the caller closes its socket afterwards.
  `socket` is the public TCP/UDP API over IPv4 and IPv6; `net` is a runtime-internal/advanced
  IPv4-only transport kept for static-link builds (its `TcpStream`/`TcpListener` follow the same
  linear ownership rules).

- A fallible close consumes the handle even on failure. When an `errdefer` guards a single live
  `$linear` local, definitively consuming that local before an exit (such as `file.close()`)
  statically auto-disarms that `errdefer` for that exit, so it runs on earlier `?` failures and
  never re-enters if the final close itself fails. `fs::File.close()` passes its owned path to
  the error. `fs::read` reports a failed close after success, not instead of a read failure.

```grl
use fs;
fn save(mut file: fs::File, data: &[u8]) -> fs::Error!() {
    errdefer file.close().ignore();
    file.write(data)?;
    file.close()
}
```

If the close error must take precedence, keep the work result pending and discard it only
on a failed close. [Both policies](../tests/linear/fallible_close.grl) use the same scope rule.
A result containing a linear value **cannot** be discarded with `ignore()`. The
[two-handle example](../examples/resource_outcomes.grl) either returns the ticket or
voids it once on a failed close. It also shows how to keep all the errors instead.

### Drop Order

- Implement custom cleanup via `impl Drop for MyType { fn drop(&mut self) { ... } }` (`Drop` is
  built in and needs no `use`).
- **Destruction order** matches Rust:
  1. Local bindings drop in **reverse declaration order**, interleaved with `defer` / `errdefer`
     blocks in LIFO order.
  2. Struct fields and closure captures drop in **declaration order**.
  3. Vector and array elements drop **front to back**.
- Deep recursive structures drop on a **constant stack** without stack overflow.
- **Traps do not unwind:** a trap ends the process (or is contained at the enclosing green task /
  OS thread boundary without unwinding frames).

```grl
fn longest<a>(x: &a str, y: &a str) -> &a str {
    if x.len() >= y.len() {
        x
    } else {
        y
    }
}

fn tag() -> &static str {
    "grail"
}

struct Guard {
    id: u64,
}

impl Drop for Guard {
    fn drop(&mut self) {
        println(f"drop {self.id}");
    }
}

fn main() {
    a := "alpha".to_string();
    b := "beta".to_string();
    println(f"{longest(&a, &b)} {tag()}");
    g1 := Guard { id: 1 };
    g2 := Guard { id: 2 };
    println(f"{g1.id} {g2.id}"); // drops g2, then g1
}
```

---

## 7. Error and Option Handling

### Types

- **Optional:** `T?`, with constructors `Some(value)` and `None`. `None` needs a context that names its
  type (`x: u64? = None`, a parameter, a result, another branch); `x := None` is an error. Group an optional reference
  `(&T)?` or box `(Box<T>)?` to distinguish it from a reference `&(T?)` or box `Box<T?>` holding an
  optional. Nest optionals as `(T?)?`. Ungrouped `&T?`, `*T?`, and `T??` are errors,
  including mutable and named borrows (`(*T)?` is an optional raw pointer; `*(T?)` is a pointer
  to an optional). This affects types only: `&x?` still propagates before borrowing.
- **Typed result:** `E!T`, `(E1 | E2)!T`, or `E!(A | B)`. Parenthesize a union next to
  `!`. `!` is non-associative (`A!B!C` and `!!T` are errors), while explicitly parenthesized nested
  results (`E1!(E2!T)`, `!(E!T)`, `!(!T)`) are allowed. Expected types propagate recursively through
  nested `T?`, `E!T`, `!T`, and union wrappers (`Some(..)`, `Ok(..)`, `Err(..)`, tuples,
  collections, arrays, boxed values, closures, `.Variant`, generic constructors, and literals). A
  caller can propagate into a larger declared failure set without a wrapper enum.
- **Erased result:** `!T` is the single erased-error result type, including in public signatures, interface methods,
  and calls through `dyn`. It never names an inferred set. Erasure needs no allocation on
  success. On failure, `?` or a direct return stores the typed value and its message in an
  owned cell. Forwarding an existing `error` does not box it again. In `$no_alloc` code use
  typed propagation instead of erasing a failure.
- **Conversion:** use `$derive(Error)` or implement `errs::Error` (`fn message(&self) -> string`).
  The erased value must be `Owned`, `Send`, `Share` and implicitly droppable. These restrictions
  apply at erasure, not to typed results. Use `error("reason")` for a message without a typed
  payload. When the success type itself implements the interface, returning it succeeds;
  `return Err(error(value));` explicitly fails.
- **Catching:** match `!T` with `Ok(v)` and `Err(...)`, placing specific downcasts
  `Err(e: ParseError)` before `Err(other: error)` or `Err(_)`. A concrete downcast checks the full
  type, including generic arguments, and does not cover the open remainder. By-value extraction
  moves the payload out and releases its reporting text. `match &result` borrows instead. A wildcard
  cannot silently discard an unhandled failure. `?` cannot narrow `error` to a closed error set.

- **Reporting:** `e.message()` returns an owned string. `e.traced()` attaches a stack trace
  when available; adding context or tracing again preserves the first capture. A fallible
  `fn main() -> !()` exits successfully on `()` or prints `error: `, the message chain and any
  captured trace to standard error and exits with status 1. This also works with an argument
  view or a `root: authority::Root` parameter.

### Propagation, Coalescing, and Must-Handle Rules

- `?` propagates `None` (on `T?`) or the error variant (on `E!T`, `!T`, `TaskFailure!T`). It works
  strictly by tag and refuses plain unions (`A | B`) and custom enums. Double propagation is
  written `(x?)?`.
- `??` unwraps `Some(v)` / success `v`, or evaluates the right-hand fallback (`opt ?? 0`). The
  fallback may diverge (`opt ?? return 0`, `opt ?? continue`).
- `.context(msg)` turns a `T?` or `E!T` into `!T`. `Some(v)` and
  successes pass through without evaluating `msg`. `None` becomes a new error with that message.
  For an existing failure, including a member of an error union, the message is prepended to the
  original error. Chaining `read().context("read file").context("load config")?` puts “load config”
  first. The result still needs handling.
  - `msg` is a `string` or `&str` expression, not a callback. Its effects are checked even though
    it runs only on failure. Passing an owned `string` may move it, so it cannot be reused after
    the call.
- `opt.is_some(&self) -> bool` and `opt.is_none(&self) -> bool` test whether a `T?` holds a value
  without consuming `opt`, so move-only payloads remain owned after the test.
- `.expect("reason")` unwraps `Some(v)` / success `v` or traps with `"reason"` (evaluated lazily
  only on failure). Postfix `!` and `.unwrap()` were removed.
- `opt.ok_or(error)` turns `T?` into `E!T`: `Some(v)` passes through, and `None` becomes
  `error`. The argument is evaluated eagerly and must be droppable on success. Use
  `opt.ok_or_else(|| make_error())` to construct it only on absence.
- **Template-time result role identity (`E == T`) and explicit `Ok`/`Err`:** Distinct failure
  and success partitions of `E!T` are tagged independently. Within a generic function (such as
  `fn wrap<E, T>(x: T) -> E!T { x }` or `map_err`), injection, `?` propagation, conversion, and
  `match` resolve against each template parameter's role, so instantiating `E == T` (for example
  `u64!u64` or `string!string`) succeeds without changing semantics. Duplicate types within the
  same partition (`(E | E)!T` or `E!(T | T)`) remain rejected. All results match with `Ok(v)` and `Err(e)` (or `Ok(v: T)` / `Err(e: E)` for union partitions),
  including in `match`, `if Pat :=`, and `Pat := expr else`; bare type patterns on `E!T` / `!T`
  are rejected. **A failure is always
  written `Err(value)`**, whatever its type: `return Err(ParseError::Empty);`, `Err(error("reason"))`
  for `!T`. Only a success may be written bare (`return n;`), or as `Ok(n)`; where both sides contain
  the same type (`u64!u64`) write `Ok(value)` too. `?`, `map_err`, `ok_or` and `context` build the
  failure themselves, so their arguments are not wrapped. `bun tools/migrate-err.mjs` rewrites older code.
- `result.map_err(|e| convert(e))` consumes `E!T` and returns `U!T`. The `FnOnce(E) -> U`
  callback runs exactly once on failure and never on success. Both methods can forward a linear
  success value. The mapped result still needs handling, for example with `?`. For results with
  several distinct failure or success members, use `match` to handle the individual types.
- **No `try` syntax:** Grail has no `try` keyword or `try { ... }` expression.
- **Must-handle rule (E6200):** Every result value (`E!T`, `!T`, `TaskFailure!T`) must be handled on
  every normal exit — propagated (`?`), coalesced (`??`), matched, returned, extracted with
  `.expect(...)`, or discarded explicitly with `.ignore()`. This applies inside tuples, records,
  vectors, closures, and unjoined task handles. Generic parameters admit results only when bounded
  `$linear T` (E6201).

```grl
enum ParseError {
    BadDigit(u8),
    Empty,
}

fn parse_digit(b: u8) -> ParseError!u64 {
    if (b < b'0') || (b > b'9') {
        return Err(ParseError::BadDigit(b));
    }
    (b - b'0').u64()
}

pub fn parse_u64(s: &str) -> ParseError!u64 {
    if s.len() == 0 {
        return Err(ParseError::Empty);
    }
    mut n := 0;
    for b in s.bytes() {
        n = n * 10 + parse_digit(b)?;
    }
    n
}

fn main() {
    val := parse_u64("42").expect("literal digits are valid");
    fallback := parse_u64("x") ?? 0;
    parse_u64("").ignore();
    println(f"{val} {fallback}");
}
```

---

## 8. Refinements and Checked Effects

### Refinements

- **Parameter predicates:** `fn get(v: &[u64], i: u64 requires i < v.len()) -> u64`.
- **Experimental:** `ensures`, `$strict` and `$deterministic` may change after `1.0`; see
  [stability](stability.md#experimental). `requires` and the other effects are stable.
- **Function contracts:** One or more `requires <bool_expr>` and `ensures <bool_expr>` clauses
  after the parameter list and result type (`result` names the return value in `ensures`). Direct
  tail expressions and `return <expr>;` statements prove `ensures` identically to binding the
  result into a local first.
- **Field predicates:** `struct Span { lo: u64, hi: u64 requires lo <= hi }`. Checked on construction
  and writes; built-in mutating methods on refined vector/`bytes` fields (`push`, `pop`, `clear`,
  `truncate`, `insert`, `remove`, `swap`, `reverse`, etc.) automatically re-check the field and
  cross-field predicates after mutating (eliding the check when statically proved, or when
  `swap`/`reverse`/`reserve` runs on a length-only predicate), while raw `&mut r.f` borrows and
  user `&mut self` methods remain refused so invariants cannot be bypassed.
- **Loop invariants:** `while`, `loop`, and `for` accept one or more contextual `invariant <bool_expr>`
  clauses before `{`, proved or checked at entry, `continue`, and backedge, seeded at the loop
  header, and retained post-loop when preserved on every `break` path.
- **Proof and fallback:** A flow-sensitive difference-logic prover (connected-component
  single-source Bellman-Ford, independently verified by `compiler/validate.grl`) tracks linear
  comparisons (`<`, `<=`, `==`, `!=`, parenthesized, commutative `c + x`, and wrap-sound same-sign
  chains), unsigned `!= 0` / De Morgan `!(a || b)` and early-return guards, linear-offset and
  slice-length bindings (`j := i + 1`, `v[..k]`, `v[1..]`), `%` divisibility and `.is_finite()` /
  `.is_nan()` across multi-hop variable aliases, transitive inequality survival across overwrites,
  wrap-safe self-updates (`i += 1`, unsigned `j -= k` upper-bound preservation), `while` guards
  with mixed comparison and non-atom conjuncts, binary-search midpoints (`lo + (hi - lo) / 2`,
  `lo + ((hi - lo) >> 1)`, `(lo + hi) / 2`, split `half := (hi - lo) / 2; mid := lo + half`,
  and `while lo <= hi` with `hi = mid - 1`), unsigned division bounds (`i < n / 2` -> `2 * i + 1 < n`),
  bounded monotone `for`-loop counters (`c += 1` at most once per iteration -> `c <= i`),
  disjunctive `while`/`if` guards (`while i < a.len() || j < b.len()`), `if`/`else` branch fact joins,
  break-checked speculative loop preservation, verified loop `invariant` clauses, spelling-invariant integer literals (`0x`/`0b`/`0o`,
  `_` digit separators, integer suffixes, non-shadowed `const` values, and constant-folded shift/arithmetic
  expressions such as `(1 << 8) - 1`), symmetric `&`/`.wrap_u8()`/`.u64()` bounds on unsigned built-in
  integers, immutable local `bool` guard bindings (`ok := x < 256; if ok { ... }`), byte literals
  (`b'0'..=b'9'`), inclusive/linear `for` ranges, braced and braceless `match` literal/range arms, and `assert`s. Proved calls jump directly to a zero-overhead `<sym>.proved` entry; unproved calls keep
  their runtime check. A call whose constant arguments violate a constant predicate (such as `f(0)`
  for `requires x > 0`) is a compile error; length-dependent predicates on a borrowed slice view are
  checked at run time unless the prover can fold the length.
- **Uniform enforcement across call boundaries:** Refinement proofs, statically false constant
  rejection, and strict mode apply uniformly across free functions, inherent and `impl` methods,
  generic specializations, interface methods (static `<T: I>` and dynamic `dyn I`), and locally
  known function values. Interface methods may declare `requires` and `ensures` clauses; an `impl`
  method may weaken (omit) a `requires` precondition but never add or strengthen one, and must
  preserve any interface `ensures` postcondition.
- **Strict mode:** `$strict` (on the next declaration) turns every unproved refinement obligation
  checked inside that declaration (calls it makes, field constructions it performs) into a compile
  error, and forbids converting a refined function to an unrefined function value (`fn(...)`) there;
  CLI `--strict-refinements` applies the same checks to the whole crate. Combining
  `--strict-refinements` or `$strict` with `--contracts=off` is rejected. (The module-wide `$strict;` spelling was removed in round 2; the
  semicolon form fails naming both replacements.)
- **Semantic predicate purity:** Refinement and contract predicates (`requires`, `ensures`, and
  struct field predicates, including on unused declarations) are type-checked and semantically
  verified to be total, deterministic, zero-allocation, and side-effect-free. Built-in pure queries
  (`.len()` on built-in sequences/strings/slices/arrays, `.is_finite()`/`.is_nan()` on built-in
  floats) are recognized by resolved receiver type, never by token spelling; user-defined helpers
  called in predicates must be `$deterministic $no_alloc $no_panic $no_block $no_suspend $no_host` with no statics,
  atomics, `unsafe`, or I/O.

### Checked Effects

Effects are always part of the published interface. The compiler computes the effect facts of every
declared function and records them in `.iface` files (format 32) beside the declaration, with an
explicit status (`computed`, `assumed`, `template`, `interface-method`, or `unknown`). A caller's
published facts therefore cannot silently change when a callee's body changes: changing an exported
function's computed effect changes the interface surface and invalidates dependents. `grail check
--report effects[:FUNCTION|:EFFECT:FUNCTION|:declared]` prints these reports (and `--json` emits them as
records): unqualified `--report effects` lists `pub` and effect-promised declarations, `--report effects:FUNCTION`
prints the computed summary for one named function (including private functions), `--report effects:EFFECT:FUNCTION`
traces worst-first offending call paths (for example `effects:alloc:main::encode`), and `--report effects:declared`
prints only inferred dependencies;
`grail iface dump` shows each declaration's `effects` (declared claims) and `computed` (facts)
rows. Each `--report effects` summary line reports per-function static reachability facts on a successful
exit-0 check (not a failed build or test): six `0`/`1` hazard flags (`0` = absent, `1` = may happen)
— `alloc`, `panic` (may reach a trap/abort/assert/panic path), `entry` (checked refined-parameter
entry), `block`, `suspend`, `host` — plus `execution` (a non-binary worker/execution hazard bitmask:
`2` = linear/affine owner, `16` = may trap,
`32` = may abandon stack, `64` = panic exit,
`128` = explicit panic) and `nondeterministic` (a reason code: `0` = deterministic,
`1` = `unsafe`, `2` = `static`, `3` = `atomic`, `4` = indirect or unclaimed call, `5` = `float_bits`),
followed by optional witness chains (`alloc-via`, `panic-via`, `block-via`) and any declared `promises`.

**Primitive effects.** The solver tracks five checked primitive hazards plus the determinism
hazards:

| Primitive | Meaning |
|---|---|
| `alloc` | May allocate on the Grail heap (`rt_alloc`, `rt_grow`, vector growth, drops that allocate). |
| `panic` | May reach a failure entry (`rt_abort`, `rt_fail`, `rt_trap`, `rt_refine`), including the defensive invalid-discriminant `rt_abort` guard emitted on an integer-backed (`enum E: uN` / `iN`) `match` without a trailing `_` arm when the scrutinee has unknown origin (parameters, mutable locals, fields, or FFI); locally validated immutable values from `E::from_uN` / `from_iN` (see §Enums) and variant literals omit the guard (`panic 0`). A checked entry's refined-parameter check is tracked separately. |
| `block` | May park/wait: locks that can park, sleeps, channel/task/thread joins, file/socket I/O, or a foreign call without `$no_block`. A failure entry does not propagate `block`. |
| `suspend` | May move its green task through a scheduler switch (`host::yield_now`), or a wait that can park. |
| `host` | May perform **unmediated ambient** OS/host access (`host::*`, `fs::*`, `env::*`, `process::*`, clocks, randomness); typed `authority::*` capabilities (`DirRead`, `DirWrite`, `Dir`, `Proc`, `Net`, `Env`, `Clock`, `Rand`, `Stdio`) are explicitly mediated and permitted under `$no_host`. |
| `deterministic` hazards | Non-replayable inputs: `static` state, `atomic`/synchronization, `unsafe` operations, non-canonical float bit inspection (`float_bits`), and unclaimed foreign or indirect calls. |

An **effect attribute is only an upper-bound promise** checked against the computed facts; it is
not the source of the fact. The named caps close under these implication rules:

| Attribute | Cap over primitives | Implication rules |
|---|---|---|
| `$no_alloc` | ¬`alloc` | atom |
| `$no_panic` | ¬`panic` | atom |
| `$no_block` | ¬`block` | atom (does not imply `$no_alloc` or `$no_suspend`) |
| `$no_suspend` | ¬`suspend` | atom (includes `host::yield_now`; refusal of blocking waits is tracked by `block`) |
| `$no_host` | ¬`host` | atom |
| `$deterministic` | replayable: no `static`, `atomic`, `unsafe`, `float_bits`, unclaimed foreign/indirect call | opt-in deterministic `pool` operations are verified inside |

| Attribute | Proved property |
|---|---|
| `$no_alloc` | No heap allocation anywhere in the reachable call graph (including drops). `assert(cond)`, `.expect("reason")`, `panic()`/`todo()`/`unreachable()`, and string-literal `panic("reason")` keep their text in read-only data and allocate nothing; dynamic `panic(f"...")` allocates and is rejected (`E6221`). |
| `$no_panic` | No remaining runtime check that can trap (arithmetic must be proved in range or use `wrap_*`; `v[a..b]` on a vector, slice, array or bytes needs `a <= b && b <= v.len()` proved, or `v.get(a..b)`, while slicing text always checks its character boundaries; for an integer-backed `enum E: uN` / `iN`, matching a locally validated immutable value from `E::from_uN` / `from_iN` — unwrapped with `??`, `?`, `.ok_or(...)`/`.ok_or_else(...)` + `?`/`??`/`match`, `if Some(m) :=`, `Some(m) := ... else`, or `match` — or a variant literal needs no `_` arm, whereas matching a value of unknown origin such as a parameter, mutable local, field, or FFI return needs its last named arm replaced with `_` or an untyped enum to avoid the defensive `rt_abort` guard; see §Enums). |
| `$no_block` | No blocking wait (locks that can park, sleep, channel waits, file/socket I/O, joins, or foreign calls not claimed `$no_block`). Does not imply `$no_alloc` or `$no_suspend`. |
| `$no_suspend` | Never suspends a green task (rules out `host::yield_now()` as well as blocking waits). Suspension is also inferred automatically for thread-affinity checks (E6139). |
| `$deterministic` | No ambient host inputs, clocks, randomness, synchronization, or uncanonicalized NaN bit inspection; opt-in deterministic `pool` operations are verified inside. |
| `$no_host` | No **unmediated ambient** OS/host calls anywhere in the reachable call graph (transitively rejects `host::*`, `fs::*`, `env::*`, `process::*`, etc.); explicitly mediated calls through typed `authority::*` capabilities remain allowed. |

Within a single package, a proof may rely on **inferred facts** about unannotated callees in
another module. Across a **package boundary** (`grail.toml` dependencies), downstream checked
effect guarantees (`$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`, `$no_host`,
`$deterministic`, and bounded callable conversions) depend **only on explicitly declared
effect promises** unless the dependency package opts in via `[package] inferred_public_effects = true`.
Computed facts remain published in `.iface` files for diagnostics, inspection, and intra-package
checking. To **promise** a property across package boundaries, annotate the exported function itself.
A generic promise is checked on each emitted instance; a template's published row has status
`template` and its declared cap bound. To see published summaries and where a public claim relies on
inference, use `grail check --report effects` (or `--report effects:module::function` /
`--report effects:module::Type::method` for one declaration; `--report effects:declared` for only
the inferred-dependency section; `--report effects:block:FUNCTION` — or `alloc`, `panic`,
`suspend`, `host` — for all offending call paths from `FUNCTION` ranked worst-first by severity
and call-site blast radius; add `--json` for machine readable output). `grail iface diff OLD.iface NEW.iface [--json] [--declared-only]` compares
two interfaces (exiting 1 on a breaking change; `--declared-only` treats widening an unannotated
function's computed fact as non-breaking while keeping removed declared promises breaking), and
`grail iface dump` renders the declared and computed rows.
For a generic, `--report effects:api::relay` shows the **template** promises, direct
callback types (including invocation and `drop(...)` bounds), and the instance names
this build emitted. A missing promise is not a measured cost. Quote a listed instance,
e.g. `--report 'effects:api::relay<u64>'`, to ask about just that body. A zero in
its computed row is not a guarantee for other type arguments. `--report inputs` still
needs a body. See [declarations versus facts](design/effects.md#interface-files).

### Effect Polymorphism on Callables

- **Interface method effect promises:** An interface method may declare any of the six effect
  attributes (`$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`, `$no_host`, `$deterministic`).
  Every `impl` method automatically inherits and is checked against its interface method's promises
  (whether or not it repeats the attributes), and callers through `&dyn I`, `Box<dyn I>`, generic
  `T: I`, and separate `.iface` modules rely on those promises directly.
- **Effect parameters (`<$E>`):** Functions, methods, and interface methods may declare an effect
  parameter `<$E>` (or with a default constraint `<$E = $no_suspend>`) to parameterize a higher-order
  operation over the effects its callback is allowed to perform, and may attach `$E` directly to the
  declaration itself (`$E fn run_box<$E>(f: &Box<$E Fn<Owned>(u64) -> u64>, x: u64) -> u64`):
  - Write `$E` as a prefix effect on callable types (`f: $E FnOnce(&mut T) -> R`,
    `f: &Box<$E Fn<Owned>(u64) -> u64>`) and inside `drop($E)` so callers do not need duplicated
    `*_may_suspend` variants (for example,
    `Mutex::lock<$linear R: Owned, $E = $no_suspend>(&self, f: $no_block $E FnOnce(&mut T) -> R)`
    defaults to `$no_suspend` and accepts explicit `m.lock<$none>(|g| ...)` when suspension inside
    the callback is intended).
  - On reusable callables (`Fn` and `FnMut`, both unboxed and `Box<...>`), prefix effects
    (concrete `$no_alloc`, `$no_block`, `$no_suspend`, etc. and effect parameters `$E`) default
    cleanup (`drop(...)`) to the same effects unless an explicit `drop(...)` clause is written.
    Write `drop($none)` to keep prefix invocation bounds while leaving cleanup unbounded (for
    example, when a helper invokes a callback under a lock and drops it after unlocking). `FnOnce`
    remains invocation-only by default unless `drop(...)` is written explicitly.
  - Effect arguments may be passed explicitly (`<$no_alloc>`, `<$no_suspend>`, `<$none>`) or
    inferred from the callback and caller's declared effect constraints.
- An effect attribute on a function automatically bounds its unbounded callable parameters for both
  **invocation** and **cleanup** (dropping captured state):
  - `$no_alloc fn apply(f: Fn(u64) -> u64)` treats `f` as `$no_alloc Fn<drop($no_alloc)>(u64) -> u64`.
  - `$no_alloc fn call_ptr(f: fn(u64) -> u64)` treats `f` as `$no_alloc fn(u64) -> u64`.
- Explicit bounds override the implicit propagation:
  `$no_panic Fn<drop($no_alloc $no_panic)>(u64) -> u64` (for example,
  `$no_alloc fn discard(f: Fn<drop($no_alloc)>() -> u64)` never calls `f`). When an explicit bound
  suppresses propagation and the body still requires an enclosing effect, diagnostics print the
  parameter's effective callable type and suggest the complete callable signature.
- Supported callable effect bounds are `$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`,
  `$deterministic`, and `$no_host` (for both prefix invocation effects and `drop($...)`). A violated bound
  reports `error[E6220]` with the failed property in the message: `effect` when calling the callable
  may exceed its invocation bound, `cleanup` when discarding it may exceed its `drop(...)` bound.
- **`FnOnce` has two ways to finish.** Calling it includes cleanup of the captures it
  still owns at each exit (including `return` and `?`). Discarding it without calling
  it cleans up **all** its captures. For example, a lock callback with `no_block`
  may return a captured value with a blocking destructor to the caller to drop after
  unlocking. Reading a field and leaving the value behind instead can block inside
  the lock (an `effect` property diagnostic, E6220). A separate `drop($no_block)` bound would
  still reject the capture even if every call returns it (a `cleanup` property diagnostic,
  E6220). Borrow instead when the owner can outlive the callback.

### State-Machine Specification Annotations

The model annotations `$action`, `$invariant` and `$witness` belong to files read directly by
`grail sim` and `grail verify --lean [--veil]` (which return `bool` for invariants and witnesses);
they are not core Grail attributes, and `grail check`, `build` and `run` reject them.

```grl
$strict $no_alloc $no_panic fn sum_first(v: &[u64], n: u64 requires n <= v.len()) -> u64 {
    mut acc := 0;
    for i in n {
        acc = acc.wrap_add(v[i]);
    }
    acc
}

$no_alloc $no_panic fn apply_twice(x: u64, f: Fn(u64) -> u64) -> u64 {
    f(f(x))
}

fn main() {
    xs := []u64[10, 20, 30];
    s := sum_first(&xs, xs.len());
    r := apply_twice(s, |v| v.wrap_add(1));
    println(f"{r}");
}
```

---

## 9. Compile-Time Evaluation

All compile-time evaluation runs in a single bounded in-process interpreter over checked Grail using
the requested target's facts, identically in `grail check` and `grail build`. Every expression
supported at both compile time and run time shares identical semantics: right-associative checked
`.pow(exp)` (signed and unsigned), short-circuit `&&` and `||` (dead branches
are still type-checked and CTFE-certified without evaluating traps or consuming fuel), width-checked
shifts (`<<` discards high bits past the operand width; shift counts `>= width` or negative fail),
signed and narrow integer width preservation (`u8`..`u64`, `i8`..`i64` with suffixes and `-128.i8()`),
and `f32`/`f64` rounding. Console output is refused (E6113), host/unsafe/indirect calls are outside
the subset (E6191), and each constant or compile-time expression has a fixed deterministic step
budget (E6210).

> **Syntax note:** `@` introduces compile-time forms (`@if`, `@for`, `@assert(...)`, `@embed(...)`,
> `@(expr)`, `@f(...)`, `<@N: T>`, `x.@f`). `$` is reserved for declaration attributes and
> checked effects (`$c`, `$packed`, `$derive(...)`, `$align(N)`, `$linear`, `$blocking`, `$no_alloc`,
> `$safe`, `$test`, ...). The legacy `comptime` keyword spellings, `<const N: T>` and `f.get(x)` were
> removed during the `0.9` pre-1.0 consolidation with errors naming the `@` replacements.

| Form | Scope | Meaning |
|---|---|---|
| `@(expr)` | Expression only | Evaluates a compile-time expression in runtime expression position: `@(PAGE * 2)` (not accepted as a `const`/`static` initializer; write `@f(...)` there). |
| `@f(...)` / `@f<T>(...)` | Expression, `const`/`static` init | Direct compile-time call: `@scale<3>(4)`, `const X: u64 = @mk();`, `static T: []u64 = @build();`. |
| `@if cond { ... } else { ... }` | Top-level or statement | Conditional compilation; the untaken branch is skipped without type-checking. Supports comparisons such as `target.os == .linux` (`.linux`, `.windows`, `.macos`), `target.arch == .x86_64` (`.x86_64`, `.aarch64`, `.riscv64`), `target.env == .android` (`.host`, `.android`, `.ios`; Android is also `target.os == .linux` and iOS `.macos`), `target.pointer_bits == 64`, constants, and value parameters. |
| `@assert(cond, "msg");` | Top-level or statement | Compile-time assertion failure (E0019) if `cond` is false. |
| `@for f in fields(T) { ... }` | Statement or struct literal | Unrolls once per visible field of struct `T` in declaration order. `f.name` is the field name, `f.index` its `u64` position, `f.type` its concrete type in type position, and `x.@f` projects the typed field. Inside `Self { ... }` or `T { ... }`, `@for f in fields(Self) { @f: expr }` constructs every field in order (dropping already-built fields automatically on early `?`). |
| `@for v in variants(E) { ... }` | Statement (inside fn) | Unrolls once per variant of enum `E` (`v.name`, `v.index`). |
| `@embed("rel/path")` | Expression | Embeds the file's bytes (relative to the source file, hashed snapshot) as a zero-copy `&static [u8]` (call `.to_vec()` for an owned `[]u8`). Works in function bodies only: a `const` initializer rejects it (E6191), a `static` cannot hold its borrow (or E6191 with `.to_vec()`), and inside an f-string hole its path fails to resolve; wrap it in `fn data() -> &static [u8] { @embed("rel/path") }` or bind it to a local. |
| `size_of<T>()`, `align_of<T>()`, `offset_of<T>(field)` | Expression | Target layout queries returning `u64`. |
| `<@N: u64>`, `<@B: bool>` | Function / struct generic list | Compile-time value generic parameters (integer or `bool`); each distinct value specializes separately. |

`x.@f` is a compiler-recognised projection, not a library method: `f` must be the descriptor
binding of an enclosing `@for`. For a read, `x` may be any value expression; for
`&x.@f`, `&mut x.@f`, `x.@f = v` and `x.@f op= v`, `x` must be a binding, and the
projection lowers to the same field place as `x.f` (with the same mutability and `$packed`
checks). `f.name` and `f.index` remain descriptor properties. (`f.get(x)` was removed during the `0.9` pre-1.0 consolidation.)

```grl
$c struct Packet {
    pub tag: u32,
    pub len: u64,
}

@assert(size_of<u64>() == 8, "u64 must be 8 bytes");
@assert(offset_of<Packet>(len) == 8, "len must be 8-byte aligned");

fn scale<@K: u64>(x: u64) -> u64 {
    @assert(K > 0, "K must be positive");
    x * K
}

fn dump_fields<T>(v: &T) {
    @for f in fields(T) {
        println(f"{f.name}[{f.index}]={v.@f}");
    }
}

fn main() {
    @if target.pointer_bits == 64 {
        p := Packet { tag: 1, len: @scale<4>(16) };
        dump_fields(&p);
    }
}
```

---

## 10. Concurrency and Structured Parallelism

### Capabilities (`Send`, `Share`, `Owned`, and Thread Affinity)

- **`Send`:** Bound spelling (in generics and `Fn<...>`) for a value that may move to another thread.
  Declared on `unsafe struct` and `handle` with the same name (`: Send`).
- **`Share`:** Bound spelling for a value that may be accessed concurrently from multiple threads
  through `&T`. Declared on `unsafe struct` and `handle` with the same name (`: Send, Share`).
  Moving a shared slice `&[T]` across threads requires `Share(T)` (E6123); moving `&mut [T]`
  requires `Send(T)`.
- **`Owned`:** Value holds no borrows.
- **Thread affinity:** Unclassified foreign `handle`s and `$thread_affine` structs/enums (and
  anything containing them) are bound to their OS thread. They are never `Send` and cannot be live
  across a possible task suspension when spawned into a green task or pool job (E6139). `main` and
  dedicated `thread::spawn` threads never migrate, so affine values may live across waits there.
- Capabilities are derived structurally for ordinary structs/enums. Foreign-backed structs opt in
  explicitly with `unsafe struct C<T>: Send, Share { ... }`, and handles with
  `handle H: Send;` or `handle H: Send, Share;`. (`Share` implies `Send`.)
- **Conditional capability bounds:** A generic `unsafe struct` may specify exact per-parameter
  bounds on `Send` and `Share` instead of the default (`Send` requires every parameter `Send`;
  `Share` requires every parameter `Send + Share`), e.g.
  `unsafe struct Channel<T>: Send(T: Send), Share(T: Send)` or
  `unsafe struct Arc<T>: Send(T: Send + Share), Share(T: Send + Share)` or unconditional
  `unsafe struct Phantom<T>: Send(), Share()`. Both standard-library and third-party concurrent
  containers use this same mechanism with no nominal compiler exceptions.

### Structured Tasks (`task_scope`, `Scope`, `Task`, `lib/task`)

Grail uses stackful green tasks on a work-stealing scheduler rather than `async`/`await`:

- `task_scope(body)` or `task_scope(body, deadline_ms)` calls `body` with one `&Scope` on the
  calling thread. A named function or an `Fn`, `FnMut` or `FnOnce` closure can be the body.
  Nested scopes inherit the earlier deadline. The scope waits for every task, even if its handle
  was dropped. The body cannot return borrows or task handles.
- `scope.spawn(f) -> Task<R>` takes a zero-argument closure by value or a zero-argument function.
  One worker calls `f()` once. Captures must be `Send`; results must be owned, `Send` and free of
  task and job handles. A task in an inline scope body can borrow shared `Share` data captured
  from outside the scope. It cannot borrow a body-local value, even if you plan to join it:
  the body returns before the scope finishes waiting. Use `[copy i] || work(i)` for a loop index
  or `[move data] || process(data)` to transfer ownership.
- Every spawn handle (`Task<R>`, `Job<R>`, `thread::Thread<R>`, `thread::ScopedThread<s, U>`)
  shares one protocol: `join(self) -> R` waits and re-raises a failure; `try_join(self) ->
  TaskFailure!R` waits and returns the failure as the value (must-handle, E6200); `is_finished(&self)
  -> bool` is a non-consuming, non-blocking completion poll (normal return and contained failure
  both count as finished); `detach(self)` exists only on the un-scoped owning `Thread<R>`.
  `task_scope` exit re-raises the first unjoined failed task; `thread::scope` does the same for a
  scoped thread whose failure was not taken by `try_join`. If `R` is `E!T`, returning `E` is a
  successful join carrying that error, not a `TaskFailure`.
- **Trap containment policy (`--trap-policy=contain|abort`, `[package] trap_policy`):**
  Traps never unwind; a failed check or `panic` skips `Drop`, `defer` and `errdefer` on the
  discarded stack. Two explicit policies govern worker traps:
  - `--trap-policy=abort` (default, or `[package] trap_policy = "abort"` in `grail.toml`): traps in
    tasks, pool jobs, and threads abort the process immediately instead of discarding a stack
    into a continuing process, preserving strict `$linear` conservation by default. Calling
    `try_join()` is rejected at compile time under this policy (use `join()`), and workers owning
    linear resources do not trigger `E6203`/`W0003`.
  - `--trap-policy=contain` (opt-in, or `[package] trap_policy = "contain"` in `grail.toml`): worker
    traps are contained and delivered as `TaskFailure` to `try_join()` (or re-raised at `join()` /
    scope exit). Each `TaskFailure` carries `{ kind: u64, message: string, site: string,
    abandoned_stacks: u64, poisoned_locks: u64 }` so callers know exactly how many worker stacks
    were discarded and how many mutexes were poisoned. `task::containment_stats()` reports
    process-wide `contained_failures`, `abandoned_stacks`, `poisoned_locks`, and `live_allocations`.
    Keep linear owners outside `task_scope`, lend shared access, and clean up in the parent after
    all borrowers finish ([file example](../examples/task_cleanup.grl)). Containment does not roll
    back effects or catch process aborts such as out-of-memory termination.
- **Linear owners in workers (under `--trap-policy=contain`):** when worker trap containment is
  enabled (see `--trap-policy=abort` vs `--trap-policy=contain` above; under the default `abort`
  policy neither `E6203` nor `W0003` fires because any trap aborts the process), in a known task,
  pool job or thread entry an explicit `panic`, `todo` or `unreachable` with a linear owner on the
  worker stack is an error (E6203). Extracting the panic into a helper, even in another module, does not change
  the rule. A nested worker runs on a different stack. This includes deferred closes,
  temporaries and remaining fields. It does not
  prohibit a worker from owning resources: consume them before failing, or return a typed
  error so cleanup runs ([close first](../tests/linear/close_before_trap.grl)). An owner
  borrowed from a surviving frame does not belong to the worker.
- Under `--trap-policy=contain`, an unproved check (for example a dynamic index) while such an owner
  is live emits W0003 (use `--deny-warnings` to enforce it; under default `--trap-policy=abort`,
  W0003 is not emitted). The compiler follows known calls (including immutable
  bindings and captures of named functions) and published module facts. It does not
  reason about every path condition, mutable callback, or erased call. It reports a witness,
  not an exhaustive list or a proof of leak freedom. Code that needs reliable cleanup
  should keep ownership outside the recoverable operation even with a clean check.
- **Cancellation:** `scope.cancel()` cancels all tasks in the scope; `t.cancel()` cancels one
  `Task<R>` (and `t.cancelled()` queries it) without cancelling its enclosing `task_scope` or
  sibling tasks — waking pending `Listener::accept`, `Stream::read`, `Channel::recv`, and other
  cancellable waits immediately so a server can stop accepting while in-flight handlers drain
  (`socket::Listener::shutdown(&self) -> io::Error!()` also stops accepting new connections and
  wakes pending `accept` calls from another task or thread with an `io::Error`; handle its
  must-handle result, e.g. `.ignore()`, and still call `close().ignore()` once the acceptor exits). Cancellable waits (`time::sleep_cancellable_ms`,
  `sync` waits, `chan`, I/O) return `time::WaitError::Cancelled` / `TimedOut` (or
  `io::Error::Cancelled`) rather than killing the stack. CPU loops poll `task::cancelled()` or
  `task::check()?`. Propagating cancellation runs normal error cleanup. Use `task::shield(ms, f)`
  for cleanup waits that need their own deadline; it does not protect against traps.
- **Helpers over `task_scope` (`lib/task`):** `task::all(a, b) -> (A, B)` runs two
  `FnOnce<Owned, Send>() -> _` closures on separate tasks and returns both results.
  `task::race(a, b) -> A` returns whichever task finishes first and cancels the other at its next
  wait or check (so
  `A` must be droppable; must-handle results are rejected. A non-cooperative loser that never waits
  or checks runs to completion while the scope waits for it). `task::first_ok(a, b) -> E!A` returns
  the first `Ok`, cancelling the other task, or the first `Err` when both fail.
- **Byte streams (`io::Read` / `io::Write`, `lib/io`) and TCP sockets (`lib/socket`, `lib/ip`):**
  The generic traits declare `fn read(&mut self, buffer: &mut [u8]) -> Error!u64` and
  `fn write(&mut self, data: &[u8]) -> Error!u64` / `write_all(&mut self, data: &[u8]) -> Error!()`.
  Errors keep `io::Error::Cancelled` and `TimedOut` distinct from end of file or a short read.
  `fs::File` implements both traits (`impl io::Read for File`, `impl io::Write for File`), so a
  generic `R: io::Read + W: io::Write` function works over files or in-memory fakes.
  Concrete `socket` TCP APIs (`use ip; use socket;`) take an explicit address and relative timeouts:
  parse an IPv4 or IPv6 address with `ip::Ip::parse(text: &[u8]) -> ip::Ip?` (`&str` passes directly),
  bind a `$linear` listener with `socket::bind(addr: &ip::Ip, port: u64, v6_only: bool) -> io::Error!socket::Listener`
  (port `0` picks an ephemeral port returned by `listener.port() -> u64`), accept connections with
  `listener.accept(timeout_ms: u64) -> io::Error!socket::Stream` (and `socket::connect(addr: &ip::Ip, port: u64, timeout_ms: u64) -> io::Error!socket::Stream`),
  read into a buffer with `stream.read(&mut self, buffer: &mut [u8], timeout_ms: u64) -> io::Error!u64`
  (`0` means peer EOF; requires `&mut` receiver), write all bytes with
  `stream.write_all(&self, data: &[u8]) -> io::Error!bool` or
  `stream.write_all_timeout(&self, data: &[u8], timeout_ms: u64) -> io::Error!bool` (`&self`
  receiver; `Ok(true)` means every byte was written, `Ok(false)` means a partial write / closed peer,
  and `Err(io::Error::TimedOut | Cancelled)` reports timeout or scope stop), stop a listener from
  accepting new connections and wake any pending `accept` without consuming it via
  `listener.shutdown(&self) -> io::Error!()`, and consume each handle with `close(self) -> io::Error!()`. For all socket timeouts, `timeout_ms: 0` waits indefinitely (no
  per-call deadline; scope cancellation still wakes it).

### Data-Parallelism (`lib/pool`), OS Threads (`lib/thread`), `sync`, and `chan`

- **Work-stealing pool (`lib/pool`):** `items.par_map(f)`, `items.into_par_chunks(grain, f)`,
  `xs.par_chunks_mut(grain, f)` (whose callback is `f(base, piece)`), `xs.par_chunks_reduce(...)`,
  `pool::run`, `pool::range`, `pool::reduce`, `pool::join`, `pool::zip2`..`pool::zip4`, and
  `pool::spawn(f: FnOnce<Owned, Send>() -> R) -> Job<R>` (dropping an unjoined `Job<R>` waits). Splits depend only on length and
  `grain` (never core count) and are verified deterministic inside `$deterministic` functions.
  `pool::with_class(class, f)` joins before returning and forwards even a must-consume result
  (`Send + Owned + linear`). A `Job<R>` handle has `join()`, `try_join() -> TaskFailure!R` and
  `is_finished()`; it instead needs a droppable `R` because dropping an unjoined handle waits and
  discards it (there is no `detach` on a job).
- **Dedicated OS threads (`lib/thread`):** `thread::spawn(cfg: thread::Config, f: FnOnce<Owned, Send>(&Ctx) -> R) -> thread::Error!Thread<R>`
  (joins on drop unless `.detach()`), accepting `$linear` captures such as `socket::Listener` directly. `t.is_finished()` checks for return **or** contained
  failure without waiting or consuming the handle. `t.try_join()` waits and takes `TaskFailure!R`.
  `thread::scope` / `ScopedThread<s, U>` (may borrow caller state) has the same `join`,
  `try_join` and `is_finished`; it has no `detach` because the scope owns the wait.
  Also available with `use thread;`: `thread::config()` or `thread::Config { .. }` creates the `cfg`
  value; `thread::local(make)` (a named `fn() -> T`, not a capturing closure) creates a
  `thread::Local<T>` read with `local.with(ctx, |v| ...)` using the `&mut Ctx` from
  `thread::with_current_mut` (`with_current`/`with_current_mut` return `None` inside migrating
  tasks or pool jobs); and `thread::sleep_until(instant)`.
- **Deadlines:** blocking waits that take an absolute deadline spell it `_until(deadline:
  time::Instant)` (`sync`/`chan` waits, `thread::sleep_until`); socket and network calls take a
  relative `timeout_ms: u64` instead. There is no third spelling.
- **Synchronization (`Mutex<T>`, `Atomic<T>`, `lib/sync`, `lib/concurrent_map`):**
  - `m.lock(|v| ...)`, `try_lock`, `recover`, and `lock_until(deadline, f)` on `Mutex<T>` resolve
    automatically without `use sync;` (a lone `use sync;` only binds the module and warns unused).
    Use `sync::lock_pair(&a, &b, |x, y| ...)` (with `use sync;`) for two distinct mutexes in address
    order. A holder trap poisons the mutex (`is_poisoned()`); successful recovery clears the poison.
  - Qualified items need `use sync;` (or `use sync::{RwLock, Condition, Once, ...}` for bare type
    names). `sync::RwLock` provides `read`, `write`, `try_read`, `try_write`, `read_until`,
    `write_until` and `recover` (all single-shot lock callbacks take `FnOnce`).
    `sync::Condition::new()` creates a condition whose `wait(&m, ready, then)` and
    `wait_until(&m, deadline, ready, then)` recheck `ready` under the lock after waking, then run
    `then` under that same lock. `sync::Semaphore::acquire`, `acquire_until`, and
    `sync::Once::get_or_init` also take `FnOnce`.
    All default safe lock callbacks are checked `no_block, no_suspend` (E6220) and cannot leak the
    guarded borrow or suspend a green task while holding the lock. Each lock/wait operation is
    parameterized by a defaulted effect constraint `<..., $E = $no_suspend>` (`$no_block $E FnOnce`):
    omitting `$E` enforces `no_suspend` by default, while passing `<$none>` (for example
    `m.lock<$none>(|v| ...)` or `sync::lock_pair<$none>(&a, &b, |x, y| ...)`) explicitly relaxes
    `no_suspend` while keeping `no_block` enforced and propagating suspension to the caller.
    A callback can return a result or a linear value. `lock` forwards it after unlocking;
    `try_lock` wraps it in an option and `lock_until` in a wait result. Neither wrapper
    discharges the obligation to handle the inner value.
  - `sync` also provides `sync::Latch`, `sync::Barrier`, `sync::Once` and `sync::Semaphore`
    (`sync::Latch::new(n)` etc.; `sync::RwLock::new(value)`). The callback passed to
    `acquire(n, f)` or `acquire_until(n, deadline, f)` runs with permits and may block.
  - `concurrent_map::Map<K, V>::new()` or `::with_seed(s0, s1)` creates a sharded map; call
    `insert`, `remove`, `contains` and `len` on the map itself.
  - `Atomic<T>` (`u8..u64`, `i8..i64`, `bool`, or any fieldless `enum`) is inline storage one word in size (no heap
    cell; a narrow element is stored extended, as a register holds it): assigning one copies
    the current bit pattern, like any plain word. Copying an `Atomic` binding is rejected
    (it would split one cell into two); share it by reference instead. It is sequentially
    consistent by default (`load`,
    `store`, `swap`, `compare_exchange`, `compare_exchange_weak`, checked `fetch_add`/`fetch_sub -> T?`,
    wrapping `fetch_wrap_add`/`fetch_wrap_sub`, `fetch_and`/`or`/`xor`/`min`/`max`), with explicit
    `_relaxed`, `_acquire`, `_release`, and `_acqrel` variants, plus `fence()`, `fence_acquire()`,
    `fence_release()`, and `spin_hint()`. On fieldless enums, `load`, `store`, `swap`,
    `compare_exchange`, and `compare_exchange_weak` (and their ordering variants) are available.
- **Channels (`lib/chan`):** Bounded MPMC `chan::bounded<$linear T>(capacity)` with `send`
  (droppable `T`), `send_checked` / `try_send` / `send_until` (returning `Refused<T>!()` so linear
  values are never dropped on failure), `recv`, `try_recv`, `recv_until`, `close`, `is_closed`,
  `close_drain(self) -> []T`, `select2`, and `select_any`. A `Channel<Linear>` is itself linear
  (`E6202` if dropped) and must be consumed with `close_drain()`.
- **Deterministic simulation testing (`lib/sim`):** Zero-libc fault-injecting virtual I/O
  integrated with `GRAIL_TEST_SCHED_SEED` and virtual time: `sim::env_seed`, `sim::now_ms`,
  `sim::sleep_ms`, `sim::SimRng`, crash-consistent `sim::SimFs` (`sim::FsFaults`, `write_atomic`,
  `crash`), virtual TCP `sim::SimNet` / `sim::SimListener` / `sim::SimStream` (`io::Read` +
  `io::Write`, `sim::NetFaults`, `partition`/`heal`, cancellable `accept`), and bounded-pipe
  subprocess simulation `sim::SimPipe` / `sim::run_sim_child` (`sim::ProcFaults`).

```grl
use chan;
use pool;

struct Shared {
    total: Mutex<u64>,
    hits: Atomic<u64>,
}

fn add(v: &mut u64, n: u64) -> u64 {
    v.* += n;
    v.*
}

fn worker(n: u64, s: &Shared) -> u64 {
    _ := s.hits.fetch_add(1);
    s.total.lock(|v| add(v, n))
}

fn main() {
    s := Shared { total: Mutex::new(0), hits: Atomic::new(0) };
    sum := task_scope(|scope| -> u64 {
        t1 := scope.spawn(|| worker(10, &s));
        t2 := scope.spawn(|| worker(20, &s));
        t1.join() + t2.join()
    });
    ch := chan::bounded<u64>(2);
    _ := ch.send(sum).expect("channel send succeeds");
    got := ch.recv().expect("channel not cancelled").expect("channel has value");
    doubled := []u64[1, 2, 3].par_map(|x| x * 2);
    println(f"{got} {doubled.len()}");
}
```

---

## 11. `unsafe` and Foreign Function Interface (FFI)

### The `unsafe` Boundary

Grail has four explicit `unsafe` markers:

1. **`unsafe { ... }` block:** Required around unchecked operations — taking raw pointers
   (`(&x).ptr()`, `(&mut x).mut_ptr()`), allocating (`alloc(T, n)`, `alloc_uninit(T, n)`), raw pointer
   dereference and reads/writes, `x.cptr()` / `x.cptr_mut()` / `x.cstr()`, calling `unsafe fn`,
   calling `extern "C"` functions (unless the declaration carries `$safe`), and calling `extern "C" fn`
   pointers (always `unsafe`; E0020, E6142). Borrow and
   move checking still run inside.
   Like a plain block, it yields its tail value (`count := unsafe { f() }`), with the unsafe depth
   raised for the block and restored after.
2. **`unsafe fn` declaration:** Obliges callers everywhere, including through function values,
   generics, and interfaces (E6110, E6119). An `unsafe fn` body is **not** an implicit `unsafe`
   block; unchecked operations inside it still need `unsafe { ... }`.
3. **`unsafe struct T: Send, Share`:** Audited thread-safety claim for a record holding
   raw pointers or foreign state.
4. **`unsafe module`:** Compiler/runtime-internal boundary permitting raw intrinsics.

**Forbidding unsafe per package:** Setting `unsafe = "forbid"` under `[package]` in `grail.toml`
makes every `unsafe` block, `unsafe fn`, `unsafe` capability claim, foreign declaration, foreign
`lib` request, and foreign effect claim in the package's `src/` and `tests/` a compile error
(E6134). Dependencies retain their own policy.

### Raw Pointers and Provenance

- Types: `*T` (read-only) and `*mut T` (writable).
- Construction & strict provenance (inside `unsafe`): `(&x).ptr()` (`*T`), `(&mut x).mut_ptr()`
  (`*mut T`) — both retain the source reference's borrow/provenance until last use; `alloc(T, n)` /
  `alloc_uninit(T, n)`;
  `p.addr()` observes the integer address **without** publishing provenance; `p.expose()` explicitly
  publishes provenance so `from_exposed<T>(addr)` may recover it; `p.with_addr(addr)` preserves `p`'s
  provenance at a new address without exposing it.
- Operations (inside `unsafe`): `p.*`, `p.read()`, `p.write(v)` (naturally aligned inline `T` storage),
  `p.read_unaligned()`, `p.write_unaligned(v)`, `p.read_volatile()`, `p.write_volatile(v)` (scalars;
  or `mem::device<T>(addr)` with `unsafe` `Device::at`, and bounded `mem::device_region<T>(addr, count)`
  with safe checked `DeviceRegion::at`/`get`), `p.add(n)`, `p.sub(n)`, `p.byte_add(n)`,
  `p.wrap_add(n)`, `p.cast(U)`, `p.is_null()`. `mem::Uninit<T>::assume_init` is `pub unsafe fn`.
  The compiler's one-word holder protocol (`slot_read`/`slot_write`/`slot_ref`/`slot_mut`) is internal
  to the standard library and not part of the public `*mut T` inline-storage contract.
- Run `grail run --check` / `grail test --check` to execute pure Grail `unsafe` code under the
  checking interpreter, which detects use-after-free, double free, leaks, aliasing violations,
  unexposed `from_exposed(p.addr())` provenance violations, uninitialized reads, and data races.
  **Checked subset:** host filesystem I/O and foreign `extern "C"` calls are outside the checking
  interpreter's subset and exit with code 98 (`outside the checked subset`); verify FFI and
  host-I/O paths with native builds (`grail build` / `grail run` / `grail test`).

### C Interop (`extern "C"`)

- **Foreign declarations:**
  `[$no_alloc ...] [pub] $blocking extern "C" [lib "L"] [as "sym"] fn name(...) -> R;`
  - `$blocking` yields the scheduler worker to a spare thread immediately; default `extern "C"`
    hands off after 10 ms; `$no_block` on the declaration emits a bare C call and contradicts
    `$blocking`.
  - Effect claims (`$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`, `$deterministic`) on a
    foreign declaration are **trusted** (`assumed` in interfaces; refused under `unsafe = "forbid"`);
    `$no_block` also makes every call through the declaration bare.
  - Standalone link request: `extern "C" lib "m";`.
- **Types across C:** integers, `f32`, `f64`, `bool`, `$c struct` (as a parameter `R` passed by
  pointer to its fields, by value as a result, as an out-parameter `&mut R`, or via `CPtr`/`CMutPtr`), opaque `handle H [: Send [, Share]];`, out-parameters
  `slot: &mut H` / `slot: &mut R`, `CPtr` / `CMutPtr` / `CStr` (bare, non-generic C pointers;
  `CPtr::null()`, `.is_null()`, `.to_vec(n)`, and `.as_cfn<extern "C" fn(...) -> R>()` inside `unsafe`),
  byte views `&[u8]`, and `extern "C" fn(...) -> R` function pointers (obtained from C or `p.as_cfn<...>()`,
  not from an `extern "C"` declaration).
- **Exporting C symbols** (`--shared` / `--staticlib`):
  `pub extern "C" as "step_v1" fn step(...) -> i32 { ... }`. `grail build --emit-header FILE.grl`
  prints a C header (prototypes plus `$c struct` typedefs) for every `pub extern "C" fn`
  definition; pass `-o OUT.h` to write it to a file instead of stdout.
  `bun tools/header-sync.mjs ENTRY.grl EXISTING.h` checks a hand-written header against those
  prototypes (names, return and parameter classes) and exits 1 on drift. Exported library names
  should be valid C identifiers and should avoid the `rt_`, `f_`, and `grail_` prefixes (suffixing
  with `_vN` such as `step_v1` is a convention, not enforced). The compiler currently does not
  validate these names; reserved prefixes are accepted, and a name that is not a valid C identifier
  fails later in the assembler.
- **Header import:** `grail bindgen HEADER.h -o OUT.grl` generates bindings verified against the
  target C compiler. See [docs/ffi.md](ffi.md) for the complete ABI contract and limits.

```grl
$c struct Vec2 {
    pub x: f32,
    pub y: f32,
}

handle NativeCtx: Send;

$no_alloc $no_panic $no_block extern "C" lib "c" fn abs(n: i32) -> i32;

pub extern "C" as "dot_v1" fn dot(a: Vec2, b: Vec2) -> f32 {
    a.x * b.x + a.y * b.y
}

unsafe fn write_word(p: *mut u64, value: u64) {
    unsafe {
        p.write(value);
    }
}

fn main() {
    mut cell: u64 = 0;
    mut mag: i32 = 0;
    unsafe {
        write_word((&mut cell).mut_ptr(), 99);
        mag = abs(-7i32);
    }
    println(f"{cell} {mag}");
}
```

---

## 12. Modules, Visibility, Packages, and CLI

### Modules, Visibility, and Imports

- Every non-entry source file starts with `module name;` or a hierarchical path `module a::b;`
  (mapped to `DIR/a/b.grl` under `src/`, `--module-root`, or the stdlib root); the entry file may omit it and defines
  `fn main()` (returning `()`, `-> u64` for exit status, or `-> !()` for recoverable error reporting via `error(...)` to stderr with exit status 1 — see §7 and `book/chapters/host-io.md`; optionally taking one `arg: &[u8]`
  argument view, or one owned `root: authority::Root` for [explicit OS grants](authority.md)).
  The Root form does not restrict the command-line argument count. Through the ambient `env` module,
  `env::args() -> []string` provides lossily UTF-8-decoded arguments (non-UTF-8 Unix bytes become
  `U+FFFD`), while `env::args_bytes() -> [][]u8` and `env::arg_bytes(i: u64) -> ([]u8)?` (or
  `host::argc() -> u64` / `host::arg(i: u64) -> []u8`) preserve raw OS argument bytes; index `0` is
  the executable name (`argv[0]`) and index `1` is the first user argument. For whole-file reads via
  `use fs;`, `fs::read(path: &[u8]) -> fs::Error![]u8` returns the raw bytes and its `fs::Error`
  message already includes `path`.
- **Private by default:** Every top-level item, struct field, import, and constant is private to
  its module.
  - `pub` exposes an item to other modules in the package, and externally if listed in `[exports]`
    of `grail.toml`.
  - `pub(package)` exposes an item to other modules in the same package only.
- **Imports (`use`):**
  - `use fs;` / `use net::v2::codec;` — binds module (`fs::read`, `codec::encode`, or full `net::v2::codec::encode`).
  - `use fs as files;` / `use net::v2::codec as c;` — binds module under an alias.
  - `use order::Ord;` / `use net::v2::codec::Kind;` / `use order::Ord as Ordering;` — imports an item.
  - `use hash::{Hash, Equal, self as h};` / `use net::v2::codec::{encode, self};` — grouped imports.
  - `pub use mod::Item;` / `pub use net::v2::codec::encode;` / `pub use mod::{A, B};` — re-exports accessible public items.
  - Conflicting imports are compile errors at the second binding (E6109).
- **Mutual imports (`use` cycles):** Modules may `use` each other across every command (`check`, `build`, `build --release`, `run`, `run --check`, `test`, `--interface`). Acyclic module graphs compile separately per module via `.iface` and the incremental cache; cyclic graphs compile whole-program automatically ([decision record](design/module-cycles.md)).
- **Built-in method resolution (S15) and explicit imports.** A type's own methods travel with
  the type, and standard built-in methods from `strings`, `vecs`, `iter`, `math`, `bytes`, `clone`,
  `default`, `sync`, and `chan` (including range values such as `(0..n).count()`) resolve
  automatically from the receiver's type on demand without `use` (linking only modules actually
  called). Explicit `use` is still required for qualified module calls (such as `hash::fnv1a64(bytes)`),
  for user-defined interface extensions, and for the three explicit-import stdlib exceptions: `pool`
  (`v.par_map(f)`), `sha256`, and `xxhash`. Importing a dependency that uses a module never leaks
  that module's explicit imports into the caller.
    `v.into_iter()` consumes the vector in O(1) (`$no_alloc`) and returns a concrete
    `iter::IntoIter<T>` tracking `[head..tail]` over the owned buffer without reversing upfront.
    No callback is boxed, even on early exit; unconsumed elements still belong to the iterator and
    drop in forward order with it. Range values (`lo..hi`, `lo..=hi`) work for every integer type
    (`u8`..`u64`, `i8`..`i64`) and negative bounds (`(-2..3)`), producing concrete `iter::Range*`
    iterators (and `iter::Range` for `u64`)
    (including `u64::MAX` as an inclusive endpoint).
    On ranges and the iterators from `iter()`, `iter_mut()`, and `into_iter()`, `rev()` reverses
    direction in O(1) without allocating (`iter::Reversible`, `fn rev(self) -> Self`).
    Forward-only sources must be explicitly buffered: `it.collect().into_iter().rev()`.
    Slices `[T]` also provide `$no_alloc $no_panic` `get`, `first`, `last`, `get_mut`,
    `first_mut`, and `last_mut` (for `$linear T`), and `iter()` / `iter_mut()` return zero-copy (standard built-in methods resolve automatically without `use`, except `pool`, `sha256`, and `xxhash`)
    `SliceIter<a, T>` / `SliceIterMut<a, T>`.
    `str::chars()` and `str::char_indices()` return zero-copy `$no_alloc` concrete cursors
    (`strings::Chars<a>` and `strings::CharIndices<a>`) implementing `iter::Iterator` without
    copying or boxing the text.
    Obligation-preserving adapters and consumers (`map`, `take`, `enumerate`, `chain`, `fold`,
    `for_each`, `try_fold`, `try_for_each`, `try_collect_map`, and `iter::try_collect`) accept
    linear and must-handle `E!T` items directly (for example `for v in (1..4).map(parse)`), while
    discarding or erasing operations (`count`, `skip`, `filter`, `erased`, etc. on `iter::IterExt`)
    are instantiated on demand and continue rejecting dropped obligations at the call site.
    Iterators of `u64`, `i64`, `f32` or `f64` support `sum()` and `product()` via
    `iter::Totals<N>` (empty identities zero and one).
    Lazy adapters such as `map`, `filter` and `take` return concrete types on **every**
    source, even `iter::Iter<T>` from `from_fn`. Let the chain's type be inferred. If an
    API needs `iter::Iter<U>` (for example to unify different pipelines), use
    `source.map(f).take(n).erased()` at that boundary. This boxes a step closure; it is
    not a promise of one allocation. It neither extends a borrow nor grants `Owned` or
    `Send`. Adapting the result again is concrete; don't erase between stages.
  - Standard built-in methods (`s.trim()`, `x.sin()`, `v.sort()`, `v.iter()`, etc.) resolve automatically without `use`; explicit `use` is required only for `pool` (`v.par_map(f)`), `sha256`, and `xxhash`.
    In contrast, `[K: V]` and `$derive(...)` bring in the code they lower to, not a general
    import of those modules. For example, a map's own `get` needs no `use hashmap;`.
- **Ambient host opt-in & `$no_host`:** Under `--deny-ambient-host`, ambient OS access is checked
  transitively across the call graph — modules without `use host;` cannot reach `host::` directly or
  indirectly through wrappers like `fs::` or `env::`, and must use [lib/authority](authority.md)
  instead. Functions can also opt into per-function checking with `$no_host` and `$no_host Fn`.

### Packages (`grail.toml` and `grail.lock`)

Projects are rooted at `grail.toml` (strict TOML subset; unknown tables/keys are errors).
Multi-package workspaces are supported via a `[workspace]` table (`members = ["crates/a", "crates/b"]`),
sharing a single root `grail.lock` and `target/` with `-p` / `--package <name>` selection across
`build`, `check`, `run`, and `test`:

```toml
[package]
name = "demo"
version = "0.1.0"
grl-version = ">=0.9, <0.10"
entry = "src/main.grl"
unsafe = "forbid"

[dependencies]
logging = "1.2"
colors = { path = "../colors" }
marks = { git = "https://example.invalid/marks.git", rev = "01234567" }

[dev-dependencies]
testkit = "0.4"

[exports]
shapes = ["Circle", "area"]
```

- `grail.lock` (format 2) is deterministic JSON recording resolved versions, source locations,
  parsed-manifest SHA-256 digests, and unpacked tree checksums. Resolution picks one version per
  SemVer compatibility line (`1.x`, `0.minor`, or exact `0.0.patch`) and checks `grl-version`
  (E6107). Builds validate and replay the lock without network access (stale lock: E6108). See
  [docs/packages.md](packages.md).

### CLI Commands

| Command | Purpose |
|---|---|
| `grail build [INPUT.grl] [flags]` | Compile executable or library (`-o OUT` — omitting `-o` writes `target/<stem>` for a standalone file or `target/<project>` in a project; `--target T`, `--release [--lto=thin\|off]`, `--fast`/`-O0`, `--debug`, `--no-debug-info`, `--cache\|--no-cache`, `--shared`, `--staticlib`, `--watch`, `--json`, `--diagnostics-json OUT.jsonl` [replaces `OUT.jsonl` with JSON records and omits stdout; refuses `.grl` or input-aliasing paths], `--report checks`, `--strict-refinements`, `--contracts=check\|off`, `--trap-policy=abort\|contain`, `--deny-ambient-host`, `--warnings` [expand style lints `W0004`–`W0007` that collapse to a summary line by default on `build`/`run`], `--deny-warnings`). |
| `grail check [INPUT.grl] [flags]` | Type- and borrow-check without emitting code (omitting `INPUT.grl` checks the current project; `--no-cache`, `--watch`, `--json`, `--diagnostics-json OUT.jsonl` [replaces `OUT.jsonl` with JSON records and omits stdout; refuses `.grl` or input-aliasing paths], `--interface DIR [--verify]`, `--report inputs[:FN]`, `--report effects[:FUNCTION\|:EFFECT:FUNCTION\|:declared] [--json]` (summary `:FUNCTION`, offending paths `:EFFECT:FUNCTION`, inferred deps `:declared`), `--trace-reads OUT`, `--strict-refinements`, `--contracts=check\|off`, `--trap-policy=abort\|contain`, `--deny-ambient-host`, `--deny-warnings`). |
| `grail run [FILE] [-- ARGS]` | Build and execute (`--check` runs pure Grail under the memory-checking interpreter — host filesystem I/O and `extern "C"` calls exit 98; `--reload` runs under the hot-reload supervisor). |
| `grail test [PATHS] [flags]` | Run project tests or `--corpus` (`--json`, `--check` for pure-Grail checked subset, `--affected`, `--reuse`, `--filter TEXT`, `--list`, `--shard i/n`, `--jobs N`, `--fail-fast`, `--schedule SEED [--schedule-steps N] [--schedule-trace\|--schedule-replay PATH]`). |
| `grail fmt [--check] [--json] [PATHS]` | Layout-only formatter (100 columns, 4 spaces); `--json` previews edits without writing. |
| `grail doc [--out DIR] PATHS` | Generate HTML module reference documentation and `index.json` (`PATHS` is required, e.g. `src` or `src/main.grl`). |
| `grail lsp` | Start the Grail language server (`grail-lsp`) on stdio. |
| `grail explain CODE` | Explain an error or warning code (for example `grail explain E0006` or `grail explain W0001`). |
| `grail guide [CARD\|all]` | Short built-in reference cards for core Grail features (`basics`, `matching`, `closures`, `errors`, `tasks`, `effects`, `unsafe`, `testing`, `bytes`, `packages`, `interop`, or `all`). |
| `grail edit FILE [flags]` | Conditional declaration edit with machine-readable change/test receipt. |
| `grail bindgen HEADER.h -o OUT.grl` | Generate target-verified C bindings (`-I DIR`, `-l LIB`). |
| `grail debug lines\|info BINARY` | Inspect emitted DWARF line rows or `.debug_info`. |
| `grail profile [--rate N] [--callers] [--out FILE] [--compare BASELINE] -- PROG` | Sampling profiler (Linux x86-64); `--out` saves a report and `--compare` prints per-function sample deltas from one. |
| `grail cache prune\|gc\|clear\|warm` | Manage the compiler build cache. |
| `grail iface dump\|roundtrip\|diff FILE` | Inspect, round-trip or compare compiled `.iface` files (format 32). |
| `grail sim FILE [--steps N] [--traces M] [--seed S]` | Native state-machine simulator for model files with `$action`/`$invariant`/`$witness` annotations (outside core grammar). |
| `grail verify --lean [--veil] FILE [-o OUT.lean]` | Export state-machine model to Lean 4 / Veil. |
| `grail new\|add\|remove\|update\|fetch\|tree` | Create projects and manage dependencies (`--offline` forbids network access on `add`, `update`, `fetch`). |

### Diagnostics and Analysis Budgets

- Compiler errors report up to 20 distinct diagnostics per run with source excerpts, secondary
  labels, and `help:` lines; `grail explain CODE` documents error codes (see
  [docs/diagnostics.md](diagnostics.md)).
- Loan liveness, match exhaustiveness, range proofs, effect analysis, generic instantiation, and
  compile-time evaluation each enforce fixed, deterministic per-function work budgets. Exceeding a
  budget fails deterministically with `E6210` naming the analysis and function.
