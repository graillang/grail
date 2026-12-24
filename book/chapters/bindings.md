# Bindings and reassignment

`name := value` declares an immutable binding. `mut name := value` declares a mutable one.
`=` after an existing name updates a mutable binding; with a type in front of it
(`name: T = value`) it declares instead. Types are inferred for the untyped declarations.
Statements end with semicolons.

{{example:bindings}}

`answer += 2` is shorthand for adding to its current value. The next chapter covers the arithmetic
and compound operators. `assert` aborts when its condition is false; it accepts a `bool` only (write
`assert(n != 0)` for an integer).

## Typed bindings

Write `=` after an explicit type, with or without `mut`. Reserve `:=` for a declaration
that leaves the type to inference:

```grl
limit: u8 = 200;
mut total: i32 = 0;
```

The compiler checks the initializer against the declared type, so
`small: u8 = 256;` and `x: u64 = true;` are errors rather than bindings whose type a later use has to
discover.

## Literal bindings take their type from use

A binding initialized with a bare number takes its type from how it is used later. `full := 200`
passed to a `u8` parameter is a `u8` there; the compiler checks that the literal fits at each such
use. A `mut` binding gets the type of its first sized use anywhere in the function: `sum += x` with
an `i32` `x` makes `sum` an `i32`, and `mut count := 0; count += 1; show(count)` with
`show(level: u8)` makes `count` a `u8` from the start, so `count += 1` is checked against 255.
An immutable binding initialized with a bare literal is re-checked to fit at each sized use
(`y := 200` passes to both `u8` and `u16` parameters). A `mut` binding that is assigned or updated
takes the single type of its first sized use; using it as another sized type is an error (`expected
u16, found u8`). Without any sized use, integer literals are `u64` and float literals are `f64`.

{{example:literal-inference}}

The compiler works in one pass, so when it meets such a use after it has already generated code
for the binding, it compiles that one function again with the type it learned.

## Owned data needs a mutable binding to change

An immutable owner may be read, borrowed readonly, or moved to a new binding. Mutating its owned
storage—growing a buffer, updating a vector, changing a field, or taking mutable access—requires
`mut`. An immutable declaration does not quietly acquire write permission:

{{example:immutable-owner}}

Repair this by writing `mut data := []u8();`. A `mut` binding permits mutation but does not override
the borrow checker: an outstanding reader can still prevent a write or growth.

## A fixed binding may carry exclusive access

`writer := &mut data` keeps the capability binding fixed: the binding is not reassigned, but the
bytes it reaches can still change. Declaring the capability needs no `mut`; replacing the capability
itself would. Mutable access is always explicit, so a read-only borrow never quietly becomes
writable. Use `&mut owner` uniformly for records, vectors, maps, scalars and byte buffers.

Bindings are lexically scoped. A new declaration - `:=`, or a typed `name: T = value` - may shadow
a name; `=` on an existing name means reassignment. Parameters are fixed by default. Write `mut data: []u8`
to change an owned vector inside the function. Write `data: &mut []u8` to borrow and change the
caller's vector instead.

**Try it:** change `mut answer := base` into `answer := base`. The compound assignment should fail.
