# Inferred Open Error Unions (`error` + `!T` + `anyerror`)

> **Historical record.** Inferred `!T` remains, but only inside a module: public, package-only and interface signatures declare their error sets (`E!T`, `(E1 | E2)!T`). See [Enums and errors](../../book/chapters/enums-and-errors.md) and the [foundations plan](foundations-plan.md).

## Goal

Provide Zig-clean error ergonomics (`-> !u64`, `return ParseError { ... };`, `x := f()?;`,
exhaustive `match`) with rich owned error payloads, while preserving:

- **Zero heap allocation on the success path** (and zero tag remapping or union-layout bloat across
  `?` propagation layers);
- **Grail's parallel body checking, `.iface` separate compilation, and `fncache` stability**
  (adding a new error to a leaf function does not change the emitted assembly of intermediate `?`
  propagators);
- **Zero typo traps** (accidentally returning an ordinary struct in a `-> !T` function is a local
  compile error on that line, never silently added to the error set).

## 1. `error` declarations

`error` is a contextual top-level declaration keyword (variables and parameters may still be named
`error`). An `error` declaration defines a distinct nominal error type, either struct-shaped or
enum-shaped:

```grl
pub error ParseError {
    line: u64,
    message: string
}

pub error IoError {
    NotFound,
    Denied(u64),
    Other(string)
}
```

Rules:
- **Shape detection:** `{` followed by `}` or `ident :` is a struct-shaped error (`is_enum = 0`);
  `{` followed by `ident` then `(`, `,`, or `}` is an enum-shaped error (`is_enum = 1`).
- **Must be `Owned`:** an `error` declaration may not declare lifetime parameters or contain
  borrowed references in its fields/variants. Errors escape frames and cross boundaries by value.
- **Non-generic (v1):** `error` declarations take no type parameters so every error type has a
  single static descriptor symbol `.E<hash>`.
- **Ordinary nominal type:** supports `impl` blocks, methods, `Drop`, `@derive(...)`, and
  constructors (`ParseError { ... }`, `IoError::NotFound`).

## 2. Uniform runtime ABI (`!T` and `anyerror`)

The static error set is decoupled from the runtime ABI:

- **`anyerror`** (type kind `37`): a one-word heap-allocated error cell `{value_ptr, err_desc,
  [inline_words...]}` allocated only on the cold failure path, using the same single-allocation
  layout as owned `dyn I`:
  - `0(%cell)`: `value_ptr` (points to `16(%cell)` for framed error values; holds the 1-word value
    for non-framed error values);
  - `8(%cell)`: pointer to the error type's static descriptor `.E<hash>` in `.data`:
    - `0(%desc)`: `drop_fn` (`0` when no drop is needed; drops inline words in place for framed
      errors, or drops the 1-word value for boxed errors);
    - `8(%desc)`: non-zero 64-bit `type_id` hash of `"module::Name"`.
  - Dropping `anyerror` calls `err_desc->drop_fn(value_ptr)` if non-zero, then `rt_free(cell)`.
- **`!T`**: backed by the synthetic two-variant enum `.infer::Infer<T, anyerror>` (tag `0` =
  success `T`, tag `1` = failure `anyerror`). Because `anyerror` is a one-word owner, `!T` is an
  unboxed `owned_enum` (`{tag, payload_words...}` in the frame, returned via `call_dest`), so:
  - Success returns allocate nothing on the heap;
  - `?` from `!T` into `!U` tests `tag == 0` and forwards the `anyerror` pointer untouched — no
    retagging, no allocation, and identical assembly regardless of how many error types exist;
  - Drop, ownership, borrows in `T`, native targets, and `--backend=llvm` reuse existing enum
    lowering.

## 3. Return, propagation (`?`), and `match`

Inside `fn f(...) -> !T`:
- `return val;` where `val: T` (or adopts to `T`, including literals) returns success (tag `0`).
- `return err;` where `err: E` and `E` is an `error` type boxes `err` into `anyerror`, returns
  failure (tag `1`), and records `E` in `f`'s `direct_errors`.
- `return err;` where `err: anyerror` returns failure (tag `1`) and forwards `err`'s tracked
  residual error set (or marks `f` open if `err` is untracked).
- `return other;` where `other` is neither `T`, an `error` type, `anyerror`, nor `!T` is an
  immediate compile error on that line.
- Falling off the end (or bare `return;`) of `-> !unit` returns success `()`.
- `v := g()?;`:
  - When `g` returns `!U` (direct call): forwards `anyerror` on tag `1`, records edge `f -> g`.
  - When `g` returns `!U` via closure/fn-ptr: forwards `anyerror` and marks `f` open.
  - When `g` returns closed `(E1 | ...)!U` where every failure member is an `error` type: packs
    the failing member into `anyerror` on the cold path and records `E1, ...` in `f`'s
    `direct_errors`.
  - When `f` returns closed `(E1 | ...)!T` and calls `g()?` on `g -> !U`: allowed when `g`'s
    resolved error set is closed and a subset of `{E1, ...}`; on the cold path, switches on
    `err_desc->type_id` into `f`'s closed tag.

In `match expr` where `expr: !T`:
- `T(v)` / `v: T`: checks `tag == 0` and binds `T`.
- `MyError(e)` / `e: MyError` (for any `error` type `MyError`): checks `tag == 1` and
  `err_desc->type_id == id(MyError)`, unpacks `MyError`, frees the `anyerror` cell.
- `e: anyerror`: catch-all error arm (must come after specific error arms); checks `tag == 1` and
  binds the remaining `anyerror` (whose static set is the scrutinee's error set minus the already
  matched error types).
- `_ =>`: wildcard catch-all; drops any unmatched value.

## 4. Module-local error inference

Body checking and codegen run in parallel during Pass 3 without waiting for callees' error sets.
Each `!T` function records `(direct_errors, edges, open)` and each `match` on `!T` (or closed `?`
from `!T`) records a lightweight obligation.

After Pass 3, a single
fixpoint pass (`err_solve`) computes `resolved_errors[f]` and `resolved_open[f]` for every `!T`
function:

1. **Boundary check:** when parsing a public, package-only or interface signature, the compiler
   requires an explicit error set such as `ParseError!u64` or `(ParseError | IoError)!u64`.
   This applies to generics and dynamic dispatch. The signature in `.iface` is the whole
   contract; no body-derived error summary crosses the boundary.
2. **Exhaustiveness check:** every `match` on `!T` without `_` or `anyerror` must cover `T` and
   every `E` in the scrutinee's resolved error set (and fails if the scrutinee is open).
3. **Closed propagation check:** `?` from `!U` into closed `(F1 | ...)!T` must have a closed
   resolved error set contained in `{F1, ...}`.

## 5. Planned follow-up

- `fmt`, `docgen`, and `lsp` support for `error` declarations, `!T`, and `anyerror`.
- Evaluating syntax unification of closed `E!T` → `E!T`.
