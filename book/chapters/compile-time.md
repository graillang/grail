# Compile time

Some values are known before a program runs: a page size, a mask derived from it, the layout of a
record that is read from disk, which operating system the build is for. Grail computes these while
compiling and bakes the answers into the program. The keyword for "decided before the program
runs" is `comptime`.

{{example:comptime}}

- `const PAGE: u64 = 4 * 1024;` and `const MASK: u64 = PAGE - 1;` are module-level constants. A module
  has no run-time initialiser, so every constant is computed while compiling with an explicit type.
  A constant may read another module's constant (`const LIMIT: f32 = rules::PITCH;`) whatever
  order the files are given in: the compiler folds a module's constants after the modules it names.
  Within a module the order does not matter either: `const A: u64 = B * 2;` may come before `const B`.
  An integer conversion folds too (`const WIDE: u64 = SMALL.u64() * 2;`); one that does not fit is a
  build error.
  A negative value folds as a signed one: `const DOWN: i32 = (-5).i32();`, `const STEP: i64 = -3 * 4;`,
  and comparisons order it below zero. A value outside the constant's type is a build error.
  A `char` constant takes a character literal (`const REPLACEMENT: char = '\u{FFFD}';`).
- `comptime assert(condition, "message")` is a compile error carrying the message when the condition is
  false. `size_of` and `align_of` describe the *target*: scalars, handles and C pointers, and
  `@c struct` types, whose C layout is fixed.
- `comptime if target.os == .windows { ... } else { ... }` compiles only the branch that holds. The other
  branch is skipped without being type-checked, so it may name functions that exist only on another
  platform. The same selection applies inside a compile-time call, before checking reachable effects.
  At module level it chooses declarations; inside a function, statements.
- `comptime <expr>` folds one operand: `comptime (PAGE * 2)`.
- `static TABLE: u64[] = comptime build();` runs `build` while compiling and keeps its result as one
  read-only object the program borrows (see *Module values* in the modules chapter).
- A record static may be written out: `static ORIGIN: P = P { x: 1, y: 2 };`, `static PTS: P[] =
  P[P { x: 5, y: 6 }];`, its fields constant expressions (other constants included). It is computed
  while compiling as a `comptime` expression is. A record is a `static`, not a `const`: a constant is pasted into
  each use, and the refusal says which to write.

Constant expressions use literals, other constants, integer limits (`u32::MAX`), `size_of`, `align_of`, `target.os`,
`target.arch` and `target.pointer_bits`, with the usual operators; arithmetic is checked, so an
overflow is a compile error rather than a wrapped value.

## Function calls

`const N: u64 = count(10);`, `static T: u64[] = comptime table();` and `comptime count(10)` use the same bounded
interpreter in `check` and builds. It evaluates direct calls with the requested target's facts.
It supports checked arithmetic, branches, local variables, loops, recursion, and constructing
records and vectors. A cycle among module values is an error even when no function reads them.

There is no native execution fallback. Console output is an error (E6113), including in a helper.
Host calls, unsafe code and unknown calls through function values are outside the checked subset
(E6191). A computation that exhausts its budget also fails compilation rather than running later (E6210).
Each constant and each `comptime` expression has the budget to itself, counted in interpreter steps, so whether it
fits does not depend on the machine, the cache or what else the build evaluated.

## Value parameters

A generic list can take values as well as types. `const k: u64` declares one; a call gives it a
constant, and each distinct value is its own specialisation, with the value baked in:

{{example:value-generics}}

Inside the function the value is an ordinary constant of its declared type, and the compile-time
forms see it - the `comptime assert` above runs once per instantiation, so `rotl<64>(x)` is a compile error at the
call. `comptime scale<3>(4)` checks its arguments as `scale<3>(4)` does. A parameter fixed by a record or
array argument can be inferred; otherwise name it explicitly.

The Rust version spreads the same ideas over `const`, `const _: () = assert!(...)` and
`#[cfg(...)]`; Grail uses one `comptime` keyword for the compile-time forms and `const` in a
generic parameter list for a value parameter.

## Reflection

`comptime for f in fields(T) { ... }` compiles its block once per field of a record, in declaration order.
All fields must be visible. `f.get(x)` projects the exact field of `T`, not a same-named field on
another type or another specialization. Interpreted calls use the same descriptors and allow
shared record arguments. The compiler charges the expanded body against its work budget.
Inside, `f.name` is the field's name as a string, `f.index` its position, and `f.get(x)` the field
itself, typed as that field is. `f.get(x)` is a place, so `&f.get(x)`, `&mut f.get(x)` and
`f.get(x) = value` mutate the exact field (with `x` a binding for the borrowed and assigned
forms) - so one generic function prints, compares, updates or serialises any record:

```grl
fn show<T>(v: &T) {
    comptime for f in fields(T) {
        println("{} = {}", f.name, f.get(v));
    }
}
```

`variants(E)` does the same over an enum's variants (`v.name`, `v.index`). `comptime embed("logo.png")` is
a file's bytes, read while compiling and placed in the program as `u8[]`; the path is relative to the
source file. The compiler hashes and snapshots the bytes once per path. A compile-time call
and every runtime use read the same snapshot, including when body workers run in parallel.

A record takes value parameters as functions do: `struct Ring<T, const N: u64>` makes `Ring<u64, 8>` and
`Ring<u64, 16>` two types, and `fn capacity<T, const N: u64>(r: &Ring<T, N>) -> u64` reads `N` back from
its argument's type.

