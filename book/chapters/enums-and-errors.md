# Enums, match and early exits

An enum chooses one variant. A variant may carry zero payloads (`Quit`), one or more positional
payloads (`Click(i32, i32)`), or named fields (`Move { x: i32, y: i32 }`). `match` consumes the
enum and hands the active payload to its arm. Cover every variant.

{{example:enums}}

An arm names its variant with a leading dot (`.Circle(r) =>`, `.Move { x, y } =>`) or qualified by
its enum (`Shape::Circle(r) =>`, `Event::Move { x, y } =>`). A bare identifier without a leading dot
is always a variable binding, so a misspelled variant name cannot silently bind the value; the
built-in constructors `Some`, `None`, `Ok`, and `Err` remain bare. A block arm needs no comma
before the next one.

## `.Variant`, typed enums and `??`

Wherever the enum type is already known - a typed binding, a parameter, a return value, the arms of
a `match` on it - a variant can be written with a leading dot: `.Square(4)`, `.Empty`. An enum can
also fix its representation and discriminants, as C and Rust's `#[repr(u8)]` do:
`enum Blend: u8 { Opaque = 0, Alpha = 1, Additive = 4 }`, `mode.u8()` reads the discriminant
back, and `Blend::from_u8(raw) -> Blend?` converts an integer back with a checked lookup (returning
`None` for undeclared values, with zero heap allocation in `$no_alloc` code; untyped fieldless enums
likewise provide `from_u8`..`from_u64` by declaration ordinal). Arms may join alternatives with `|` (`.Alpha | .Additive => ...`); each alternative may bind
the same name to payloads of one type (`.Left(n) | .Right(n) => n`, even in different positions
like `.Left(s, n) | .Right(n, s) => ...`). `match` also works on text
(`match cmd { "quit" | "exit" => ..., _ => ... }`), tuples (`match (a, b) { ... }`), slices
(`match xs { [] => ..., [first, ..rest] => ... }`), and records.

The same pattern syntax is shared by `match`, `if Pat :=`, `while Pat :=`, `Pat := expr else`,
`for Pat in`, local `:=` bindings, and function parameters; `for`, local `:=` and parameters require
irrefutable patterns, while refutable patterns belong in `match` and the `if`/`while`/`else` forms
(`for Some(x) in vals` is refused: `None` is not covered). Any sub-pattern can nest
arbitrarily: `Some((a, b))`, `Some(Msg::Text(s))`, `.Click { x: 0, y }`, `Some(n) as whole`, or
`Ok(Some(v))`. Matching runs in two phases — test every tag, literal, range, slice length, and
guard first, and move or bind only once the whole arm commits — so a partial miss never moves an
owned value out of its owner. Arms covering parts of a variant or tuple combine, so `.A(true)` and
`.A(false)` together cover `.A`, and a missing case is reported by witness (such as
`` `(.B, false)` is not covered ``).

A public enum is closed: adding a variant is a breaking change, and matches name every variant.
An enum that a package expects to grow is declared `$non_exhaustive pub enum Mode { .. }`. Inside
its own package it is still matched exhaustively, while every other package needs a `_` arm for
variants added later.

An arm may add a guard: `.Circle(r) if r > 10 => ...`. The guard runs at most once after the
pattern matches and inspects bindings without taking ownership; if the guard fails, the next arm
sees the value untouched, so a guarded arm never contributes to exhaustiveness. An arm that earlier
unguarded arms already cover, or a `_` after complete coverage, is reported as unreachable.

`opt ?? fallback` is the value inside an optional (or a result's success value), or `fallback` when
there is none. The fallback is evaluated only when it is needed, and it may leave instead of
producing a value: `?? continue`, `?? break`, `?? return 0`, `?? panic("missing")`.

{{example:enum-shorthand}}

`T?` is the optional type: `Some(value)` holds a value and `None` holds
nothing. There is no null: a value that may be absent is a `T?`, and the type says so.
Where a `T?` is expected, a plain `T` is `Some` of it: a `-> P?` function may `return p;`,
`x: u64? = 5` holds `Some(5)`, and `&a` passes for a `(&P)?` parameter.

`(&T)?` is an optional reference - what `v.first()` and `m.get(&k)` give, and what a lookup
returns: `fn find(v: &[Entity], id: u64) -> (&Entity)?`. A reference to an optional is the rare case
and is written `&(T?)`.

Testing an optional against `None` narrows it. Where the test proves it present, its name is its
value, with no unwrapping:

```grl
fn hp(target: (&Entity)?) -> u64 {
    if target == None {
        return 0;
    } // after a guard that leaves, `target` is the `&Entity`
    target.hp
}
```

`if a != None { ... }` narrows `a` inside its block, `if a == None { ... } else { ... }` inside the
`else`, and a guard whose block always leaves narrows it for the rest of the enclosing block. The
optional itself is untouched, so it can still be tested or passed on afterwards. Narrowing applies
to a binding that is not `mut` and holds an optional of a value that owns nothing: a number, a
`bool`, a reference. An optional that owns its value (`string?`) is taken apart with
`if Some(s) := s`, which moves the value out only when it matches. On a miss, as with
`Some(s) := s else { .. }`, the value stays where it was, so the `else` branch may still use or
return it. A structural union such as `T | U` holds a value of either member type: return a member
directly and match it by type. Matches must cover every member, or use a final `_` arm.

A result `F!S` separates success alternatives from failure alternatives. Three operations take it
apart, and they work only on `T?` and results (`F!S`, `!T` and task outcomes):

| operation | on success | on `None` or a failure |
| --- | --- | --- |
| `x?` | the success value | returns the failure (or `None`) from the enclosing function |
| `x ?? fallback` | the success value | evaluates `fallback`, which may also leave |
| `x.expect("reason")` | the success value | evaluates the reason and fails the task with it |

`?` yields `S`; every `F` must map to a distinct failure alternative in the caller's result, and a
failure cannot silently become the caller's success. `None` propagates only into a `T?` return:
write `x.ok_or(error)?` to turn it into a failure. To translate a failure before propagating
it, write `read().map_err(|e| Fault { code: e.code })?`. A success passes through without
calling the closure.

| operand | success member |
| --- | --- |
| `T?` | `Some(T)` |
| a result union `F!S` | its declared success members |

The branch is chosen by the value's tag, never by the order of members or variants. A plain union
or a custom enum has no failure alternative, so it is taken apart with `match`. If a plain union is
intended as a result, write `F!S` at the producer and in the caller's result type.

A union may contain records, vectors, maps and optional values. Type arguments compose:
`io::Error![]u8`, `[K: V]?`, and `[](u64 | string)` are all ordinary types. Parentheses are
needed when a union is an element type or the referent of a reference: `[](T | U)`, `&(T | U)`,
`&a (T | U)`, or `&a mut (T | U)`. An `A` becomes an `A | B` before borrowing: `a: A | B = A { ... };`
then `&a` (a `&A` does not coerce to `&(A | B)`). An enum payload may itself be a union.

```grl
struct ParseError {
    message: string
}
fn parse(flag: u64) -> ParseError!u64 {
    if flag == 0 {
        return Err(ParseError { message: "missing" });
    }
    42
}
fn forward(flag: u64) -> ParseError!(bool | u64) {
    value := parse(flag)?; // Returns ParseError early; success continues as u64.
    value
}
```

Results (`E!T`, `!T`) are matched with `Ok(v)` and `Err(e)`; for multi-error unions `(E1 | E2)!T`,
narrow each failure arm with `Err(e: E1)` and `Err(e: E2)`. Plain structural unions (`T | U`) match
by member type (`data: []u8`). A pattern looks through references at any depth: `Some(.Ready)` matches
a `(&State)?`, and `match (a, b)` on two references names their variants directly. Through a shared reference (`&`), binding copies concrete plain scalars (`u32`, `u64`, `bool`,
etc.) by value and borrows non-scalars and generic `T` as `&T`; through `&mut`, every binding
is borrowed exclusively as `&mut T`, plain scalars included (see *Binding through a reference*
below). Any nested pattern works inside `Ok`, `Err`, `Some`, tuples, records,
and slices: `if Ok(Some((a, b))) := pair { .. }`, `for Pair { a, b } in pairs`, or
`Some(n) as whole := opt else { return 0; }`.

`if Pat :=` can continue with conditions and further patterns joined by `&&`:
`if Some(g) := a && ready(&g) && Some(k) := b { .. }`. Start a pattern chain with `Pat := expr`
before any `&&` boolean guard (or nest `if cond { if Pat := expr { .. } }` when the guard must run
first). They run left to right. Each match
commits at once, and its names are visible in the rest of the chain and in the body. A later
condition that fails cannot undo an earlier move: what the chain bound is dropped before the
`else`, so a linear value bound early must be tested by reference or matched with a guard instead.
Generic calls and constructors infer a type parameter when exactly one unbound union member fits;
they reject the call if the choice is ambiguous or the inferred union would contain the same
member twice.

{{example:errors}}

## Results must be handled

A result carries a possible failure, so it is never dropped implicitly. Every result - `E!T`, `!T`,
a task outcome, even `E!()` - is propagated with `?`, matched, given a fallback with `??`, insisted
on with `expect`, returned, moved somewhere that handles it, or discarded by name with `.ignore()`,
on every path the function can take:

```grl
fs::remove_file(path);              // error[E6200]: result must be handled
fs::remove_file(path)?;             // propagate the failure
fs::remove_file(path).ignore();     // or say that it does not matter
```

The rule follows the value. A binding that is never consumed, a result overwritten by assignment,
one still live at an early `return`, `?`, `break` or `continue`, and one inside a record, tuple,
vector, option or box that is dropped are all refused. Moving a field out of a record discharges
that field, so `b.result.ignore()` lets the rest of `b` drop normally.

An enum declared `$linear enum` has its variants sealed to its defining module for construction,
by-value matching, and `&mut` matching (across every pattern position); callers outside the module
may still inspect it through `&`, pass it by value to the module's consuming functions, or wrap it
in plain enums, `Option`, or `E!T` (which inherit linearity from the payload while staying
matchable everywhere).

A generic function may drop the values of its type parameters, so a result instantiates only a
parameter declared `$linear T`, and that function's body is checked as if every `T` must be consumed
(E6201):

```grl
fn keep<$linear T>(x: T) -> T { return x; }    // accepts a result
fn sink<T>(x: T) {}                         // drops x, so `sink(r)` is refused for a result
```

`T?` alone is not a failure: an absent value may be dropped.

Propagation is an early return with cleanup, not an exception or a garbage-collector operation.
`expect` is for an invariant, and its reason says why the value must be there; it is not routine
failure handling. For expected failures, match all member types or propagate failures to a caller.

## Reporting errors without naming every cause

Use `!T` when a caller wants to report a failure, not recover differently for every possible
cause, written `!T`. A public function, a private helper and an interface method
all make the same promise. The compiler does not infer a set of failures from the body.

```grl
$derive(Error)
enum InputError { Empty }

fn parse(text: &str) -> InputError!u64 {
    if text.len() == 0 { return Err(InputError::Empty); }
    text.len()
}

fn main() -> !() {
    n := parse("").context("reading input")?;
    println(f"{n}");
}
```

`parse` returns a typed failure. On failure alone, `context` saves the cause and adds a
message. The `?` returns that error from `main`, which reports it to stderr and exits with
nonzero status. With no extra message, `parse(text)?` also works: `?` erases the typed error
when the enclosing function returns `!T`. An existing `error` passes through unchanged.
Use `return Err(error("missing input"));` when no caller needs a typed payload.

To recover from a known cause, match `Err(e: InputError)` before `Err(other: error)` (with `Ok(v)` for success). The original type
survives context. Handle or forward `other` even if today only one type can fail. To guarantee
exhaustive handling with no erasure cost, keep a typed signature like `(InputError | IoError)!T`.

Erasing a typed failure allocates, even when the success path does not. A task also cannot
return an erased `error` across threads. Keep `InputError!u64` through the worker and the
join; add reporting context after the join. The typed payload must itself be transferable.
If the worker needs to classify the failure differently, use `map_err` or `match` there
rather than silently dropping the cause.

## Optional combinators

`T?` provides non-consuming predicates `is_some(&self) -> bool` and `is_none(&self) -> bool`
(both borrow the option without moving a move-only `T`, so you can test `opt.is_none()` and still
return or move `opt` afterward), as well as consuming combinators `map`, `ok_or` (which turns
`None` into the explicit result union `E!T`), and `ok_or_else`.
`expect(reason)` is the one extraction that fails the task, for invariant bugs.

## A standard error interface

A caller that only prints a failure needs its message, not its concrete type. A generic function
can take `&T` with the bound `T: errs::Error` and ask for an owned `string`.

{{example:errs}}

`$derive(Error)` works without an import. The example imports `errs` to name the interface in
`report`. The generated message uses `show()` if the type provides it, as `io::Error` does.
Otherwise it names the struct or the enum and variant, without printing the payload. To include
the line number in `Config`'s message, define `show(&self) -> string` or implement the interface
by hand instead of deriving it. Reporting borrows the error, so the caller can still inspect it.

## Arm bodies

An arm body is one expression, or a block of statements in braces:

```grl
match n {
    0 => println("zero"),
    1 => {
        println("one");
        println("only one");
    },
    _ => println("many"),
}
```

The expression form releases its temporaries at the end of the arm, exactly as the same expression
with a semicolon inside the block form does, and the last arm before `}` may omit its comma.
`return`, `break`, `continue`, and `assert(...)` are allowed directly as unbraced arm bodies
(`None => return 0`, `2 => continue`, `4 => break`, `.Ping(v) => assert(v == 0)`). Other statements
(`while`, `for`, `loop`, an `if` condition, or an assignment) take braces: `_ => while c { ... }` and `Err(e) => if c { n += 1; }`
are refused with that reason — write `Err(e) => { if c { n += 1; } }`. A record literal needs
no parentheses in an arm: `_ => Point { x: 1, y: 2 }` is the literal, and
`_ => { Point { x: 1, y: 2 }; }` is the block that builds and drops it.

## `match` as a value

`match` is also an expression, so it can be bound, returned or passed as an argument:

```grl
n := match flag { 0 => 1, 1 => 2, _ => 3 };
```

Every arm that reaches the end produces a value (either a single expression or a block ending in a
tail expression), the arms unify to a compatible type (including shared/mutable borrows via borrow
unification, such as `match n { 0 => &a, _ => &b }`), and the diagnostic names both when they do
not. A diverging arm (`return`, `break`, `continue`, braced or unbraced) needs no value, so the other arms decide the type;
a block arm that falls through without a value is refused. An `if` with an `else` is also a valid
arm body: `0 => if c { 1 } else { 2 },`.

{{example:match-values}}

## Binding through a reference

`match &e` and `match &mut e` inspect the value where it is, and take nothing from it. Through
`&mut`, every payload is borrowed exclusively in place, a plain value too: `.B(p) => p.x = 10`
updates a record payload and `.A(n) => n.* += 1` a number. Through `&`, a payload that is a plain
value (a number, `bool`, `char`, typed enum or raw pointer) is copied into its binder, and any
other payload is borrowed shared: a record, a tuple, a vector, a string, a reference, even a record
that is Copy. There are no binding keywords (`ref`, `copy`, `move`) to learn: by value a match
moves, through `&mut` it borrows exclusively, and through `&` it copies plain values and borrows
the rest. `if Pat :=`, `Pat := expr else` and `while Pat :=` bind the same way through a reference
(`if Some(n) := &mut count { n.* += 1; }`), and so do the fields of a record pattern.

## When a match takes its value

A match tests a value without taking it: tags, nested patterns and guards run first, and a failed
test leaves everything for the next arm. What happens once an arm is chosen depends on its pattern:

- A constructor arm (`.Full(p)`, `.Full(_)`, `.Empty`, `.A | .B`, `Ok(n)` / `Err(e)` on a result) consumes the
  value when it is taken. A binder takes what it binds and lives until the end of the arm. A scalar
  binder copies its payload. Unbound parts drop as the arm ends, fields in declaration order.
  Mixing a constructor arm with `_` moves the scrutinee only on the constructor path, so it may not
  be used afterwards (`b` may have been moved on another path, E0006).
- A `_` arm takes nothing: `_` never moves the scrutinee, so the value stays with its owner and
  drops when the owner's scope ends. That means `_` cannot handle a value that must be handled. If
  `_` could reach a result's failure or a linear value, the arm is refused (E6200/E6202). Give each
  failure member its own arm, or call `.ignore()` first.
- A temporary scrutinee (`match make()`) lasts only through selecting the arm and taking its
  bindings. Whatever the arm does not bind drops before its body runs.
- A missed `if Pat :=` or `Pat := expr else` leaves the value with its owner as well. When the variants
  left after the miss hold nothing that must be handled, as `None` after `Some(..)`, the miss
  discharges the value.

```grl
match a { .Full(_) => println(f"{10}"), .Empty => {} } // prints 10, then drops a's payload
match b { .Empty => {}, _ => println(f"{13}") }        // b stays on the _ path; if .Empty runs it is moved
```

## Matching through a borrow

`match &value` inspects the enum in place without moving it: concrete plain-value payloads
(numbers, `bool`, `char`, typed enums, raw pointers) are copied into their binders, while
non-scalar or generic payloads (records, vectors, strings, tuples) are bound as shared references
(matching *Binding through a reference* above). For borrowed payloads, the borrow ends at the last
use of those references, so an arm may then assign `value` itself; using a borrowed payload after
that assignment is rejected.

{{example:match-update}}

**Try it:** swap which flag reaches `forward`, and use `match` to inspect both paths.

Matching a result must handle the error arm explicitly; `_` does not discharge it. To react to one
error and ignore the rest, match the variant and give `Err(_)` an empty body:

```grl
match read_packet(&bytes) {
    Ok(packet) => handle(packet),
    Err(.TooShort) => println("short frame"),
    Err(_) => {},
}
```
