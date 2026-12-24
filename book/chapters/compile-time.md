# Compile time

Some values are known before a program runs: a page size, a mask derived from it, the layout of a
record that is read from disk, which operating system the build is for. Grail computes these while
compiling and bakes the answers into the program. The prefix for "decided before the program
runs" is `@` (`@if`, `@for`, `@f(...)`).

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
- `@assert(condition, "message")` is a compile error carrying the message when the condition is
  false. `size_of` and `align_of` describe the *target*: scalars, handles and C pointers, and
  `$c struct` types, whose C layout is fixed.
- `@if target.os == .windows { ... } else { ... }` compiles only the branch that holds. The other
  branch is skipped without being type-checked, so it may name functions that exist only on another
  platform. The same selection applies inside a compile-time call, before checking reachable effects.
  At module level it chooses declarations; inside a function, statements.
- `@(expr)` folds one operand at compile time: `@(PAGE * 2)`.
- `const` and `static` both accept compile-time scalars, floats (`f32`/`f64`), `bool`, `char`, fixed arrays
  (`[N]T`), structs, vectors (`[]T`), and direct compile-time calls (`const ARR: [3]u64 = make_arr();`,
  `static TABLE: []u64 = build();` or `@build()`). A `const` is substituted at each use (and may also be
  declared inside a function block); a `static` is baked once into read-only data at a single address
  (see *Module values* in the modules chapter). Vectors and plain records of bakeable values are
  allowed. Types with non-bakeable state - `Box<T>`, maps (`[K: V]`), `Mutex<T>`, or thread handles -
  cannot be baked as `const` or `static`.

Constant expressions use literals, other constants, integer limits (`u32::MAX`), `size_of`, `align_of`, `target.os`,
`target.arch` and `target.pointer_bits`, with the usual operators; arithmetic is checked, so an
overflow is a compile error rather than a wrapped value.

## Function calls

`const N: u64 = count(10);`, `static T: []u64 = @table();` and `@count(10)` use the same bounded
interpreter in `check` and builds. It evaluates direct calls with the requested target's facts.
It supports checked arithmetic, branches, local variables, loops, recursion, and constructing
records and vectors. A cycle among module values is an error even when no function reads them.

There is no native execution fallback. Console output is an error (E6113), including in a helper.
Host calls, unsafe code and unknown calls through function values are outside the checked subset
(E6191). A computation that exhausts its budget also fails compilation rather than running later (E6210).
Each constant and each `@` expression has the budget to itself, counted in interpreter steps, so whether it
fits does not depend on the machine, the cache or what else the build evaluated.

## Value parameters

A generic list can take values as well as types. `<@k: u64>` declares one; a call gives it a
constant, and each distinct value is its own specialisation, with the value baked in:

{{example:value-generics}}

Inside the function the value is an ordinary constant of its declared type, and the compile-time
forms see it - the `@assert` above runs once per instantiation, so `rotl<64>(x)` is a compile error at the
call. `@scale<3>(4)` checks its arguments as `scale<3>(4)` does. A parameter fixed by a record or
array argument can be inferred; otherwise name it explicitly.

The Rust version spreads the same ideas over `const`, `const _: () = assert!(...)` and
`#[cfg(...)]`; Grail uses one `@` sigil for the compile-time forms and `<@N: T>` in a generic
parameter list for a value parameter, while attributes take `$`.

## Reflection

`@for f in fields(T) { ... }` compiles its block once per field of a record, in declaration order.
All fields must be visible. `x.@f` projects the exact field of `T`, not a same-named field on
another type or another specialization. Interpreted calls use the same descriptors and allow
shared record arguments. The compiler charges the expanded body against its work budget.
Inside, `f.name` is the field's name as a string, `f.index` its position, and `x.@f` the field
itself, typed as that field is. `x.@f` is a place, so `&x.@f`, `&mut x.@f` and
`x.@f = value` mutate the exact field (with `x` a binding for the borrowed and assigned
forms) - so one generic function prints, compares, updates or serialises any record:

```grl
fn show<T>(v: &T) {
    @for f in fields(T) {
        println(f"{f.name} = {v.@f}");
    }
}
```

`@for v in variants(E) { ... }` does the same over an enum's variants (`v.name`, `v.index`); a plain
`for v in variants(E)` is not recognised. `@embed("logo.png")` is a file's bytes, read while
compiling and placed in the program as a `&static [u8]` view (zero-copy); the path is relative to
the source file. `.to_vec()` makes an owned `[]u8` copy. `@embed` is available at run time only: it
cannot be used in a `const`/`static` initialiser or a compile-time call. The compiler hashes and
snapshots the bytes once per path, so every runtime use reads the same snapshot, including when
body workers run in parallel.

A record takes value parameters as functions do: `struct Ring<T, @N: u64>` makes `Ring<u64, 8>` and
`Ring<u64, 16>` two types, and `fn capacity<T, @N: u64>(r: &Ring<T, N>) -> u64` reads `N` back from
its argument's type.

