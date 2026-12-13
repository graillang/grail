# Enums, match and early exits

An enum chooses one variant. A variant may carry an owned payload, and `match` consumes the
enum and hands the active payload to its arm. Cover every variant.

{{example:enums}}

An arm names its variant bare (`Circle(r) =>`) or qualified by its enum (`Shape::Circle(r) =>`),
as a constructor is written. A block arm needs no comma before the next one.

## `.Variant`, typed enums and `??`

Wherever the enum type is already known - a typed binding, a parameter, a return value, the arms of
a `match` on it - a variant can be written with a leading dot: `.Square(4)`, `.Empty`. An enum can
also fix its representation and discriminants, as C and Rust's `#[repr(u8)]` do:
`enum Blend: u8 { Opaque = 0, Alpha = 1, Additive = 4 }`, and `mode.u8()` reads the discriminant
back. Arms may join alternatives with `|` (`.Alpha | .Additive => ...`); each alternative may bind
the same name to payloads of one type (`Left(n) | Right(n) => n`). `match` also works on text
(`match cmd { "quit" | "exit" => ..., _ => ... }`).

A payload may itself be a pattern: `Some(0) => ...`, `Pressed(true) => ...` or
`Shape(.Circle(_)) => ...`. A nested pattern is tested in place and takes nothing from the value.
A name inside it copies a scalar payload; to take a non-scalar payload, bind the outer payload and
match it again. Arms covering parts of a variant combine, so `A(true)` and `A(false)` together
cover `A`. A missing part is named, as in `` `B(Inner(0))` is not covered ``.

A public enum is closed: adding a variant is a breaking change, and matches name every variant.
An enum that a package expects to grow is declared `@non_exhaustive pub enum Mode { .. }`. Inside
its own package it is still matched exhaustively, while every other package needs a `_` arm for
variants added later.

An arm may add a guard: `Circle(r) if r > 10 => ...`. The guard runs at most once. If it fails,
the next arm sees the value untouched, so a guarded arm never covers its variant. A guard can read a
copied scalar payload, or any payload under `match &value` or `match &mut value`. It cannot read a payload the arm moves out of
the value, because a failed guard would leave nothing for the next arm. An arm that an earlier arm
already covers, or a `_` after every variant, is rejected as unreachable.

`opt ?? fallback` is the value inside an optional (or a result's success value), or `fallback` when
there is none. The fallback is evaluated only when it is needed, and it may leave instead of
producing a value: `?? continue`, `?? break`, `?? return 0`, `?? panic("missing")`.

{{example:enum-shorthand}}

`T?` is the optional type: `Some(value)` holds a value and `None` holds
nothing. There is no null: a value that may be absent is a `T?`, and the type says so.
Where a `T?` is expected, a plain `T` is `Some` of it: a `-> P?` function may `return p;`,
`x: u64? = 5` holds `Some(5)`, and `&a` passes for a `&P?` parameter.

`&T?` is an optional reference, `(&T)?` - what `v.first()` and `m.get(&k)` give, and what a lookup
returns: `fn find(v: &Entity[], id: u64) -> &Entity?`. A reference to an optional is the rare case
and is written `&(T?)`.

Testing an optional against `None` narrows it. Where the test proves it present, its name is its
value, with no unwrapping:

```grl
fn hp(target: &Entity?) -> u64 {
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
`if let Some(s) = s`, which moves the value out only when it matches. On a miss, as with
`let Some(s) = s else { .. }`, the value stays where it was, so the `else` branch may still use or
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
write `x.ok_or(error)?` to turn it into a failure.

| operand | success member |
| --- | --- |
| `T?` | `Some(T)` |
| a result union `F!S` | its declared success members |

The branch is chosen by the value's tag, never by the order of members or variants. A plain union
or a custom enum has no failure alternative, so it is taken apart with `match`. If a plain union is
intended as a result, write `F!S` at the producer and in the caller's result type.

A union may contain records, vectors, maps and optional values. Type arguments compose:
`io::Error!u8[]`, `[K: V]?`, and `(u64 | string)[]` are all ordinary types. Parentheses are
needed when a union is an element type or the referent of a reference: `&T`, `&a T`, or
`&a mut T`. An enum payload may itself be a union.

```grl
struct ParseError {
    message: string
}
fn parse(flag: u64) -> ParseError!u64 {
    if flag == 0 {
        return ParseError { message: "missing" };
    }
    42
}
fn forward(flag: u64) -> ParseError!bool | u64 {
    value := parse(flag)?; // Returns ParseError early; success continues as u64.
    value
}
```

Matching selects members by their types, not by declaration names. Name the payload in a member
pattern (`data: u8[]`) or match the bare type. A tuple payload is taken apart by names: `if let Some((a, b)) = pair { .. }`, as in
`for (a, b) in pairs`.

`if let` can continue with conditions and further patterns joined by `&&`:
`if let Some(g) = a && ready(&g) && let Some(k) = b { .. }`. They run left to right. Each match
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

A generic function may drop the values of its type parameters, so a result instantiates only a
parameter declared `T: any`, and that function's body is checked as if every `T` must be consumed
(E6201):

```grl
fn keep<T: any>(x: T) -> T { return x; }    // accepts a result
fn sink<T>(x: T) {}                         // drops x, so `sink(r)` is refused for a result
```

`T?` alone is not a failure: an absent value may be dropped.

Propagation is an early return with cleanup, not an exception or a garbage-collector operation.
`expect` is for an invariant, and its reason says why the value must be there; it is not routine
failure handling. For expected failures, match all member types or propagate failures to a caller.

## Inferred error unions (`error` and `!T`)

When several layers propagate different error types, writing out every error in every signature
becomes noisy. Declare nominal error types with `error` (struct-shaped or enum-shaped; errors must
own their data) and write `-> !T` on fallible functions:

```grl
pub error ParseError {
    line: u64,
    message: string
}

pub error IoError {
    NotFound,
    Denied(u64)
}

fn load_count(mode: u64) -> !u64 {
    if mode == 1 {
        return ParseError { line: 4, message: "bad digit".text() };
    }
    if mode == 2 {
        return IoError::NotFound;
    }
    return 42;
}
```

- **Zero typo traps:** only `T` or an `error` type may be returned from `-> !T`; returning an
  ordinary `struct` is a type error on that line.
- **Exhaustive `match`:** inside a module, the compiler tracks errors returned or propagated by
  `?` and checks that `match` covers `T` and every reachable error type.
- **Public contracts:** use `!T` only for a private function. `pub`, `pub(crate)` and interface
  methods must declare their errors, for example `-> (ParseError | IoError)!u64`. Callers,
  including callers through `dyn`, handle that whole set even if one arm is never taken today.
- **Partial catching:** matching a specific error and forwarding `other: anyerror => { return other; }`
  subtracts the caught error from the enclosing function's inferred error set.
- **Uniform ABI:** `!T` has a fixed framed layout on the stack (zero heap allocation on success,
  zero retagging on `?`), so adding a new error to a leaf does not change intermediate `?` callers'
  emitted assembly.

## Optional combinators

`T?` provides methods that transform or unwrap without failing: `is_some`, `is_none`,
`unwrap_or` (or `??`), `map`, and `ok_or` (which turns `None` into the explicit result union `E!T`).
`expect(reason)` is the one extraction that fails the task, for invariant bugs.

## A standard error value

Matching every failure by hand does not scale past two layers: each caller would have to know every
error type beneath it. `errs` is the standard library's answer - a `Report` that owns a root message,
the context frames each layer added, a typed standard-library origin and, when the caller asks, the
stack where it was created.

{{example:errs}}

A fallible function returns that one payload, `fn load(path: &[u8]) -> errs::Report!u8[]`. `?`
carries the same type up through any number of layers - the failure type must match, as everywhere
else - so a layer that wants to add framing writes
it on the failure path,
`return err.context("while opening /x")`. There is no implicit `From`: `errs::from_os` is the
conversion a boundary writes, and `origin()` hands the `io::Error` back.

`context` consumes the report and returns it, so a chain is built by reassignment and every frame it
holds is owned by the value; nothing is borrowed from the frame that phrased the message. `depth()`,
`frame(i)`, `cause()` and `origin()` walk the chain, `show()` is its one-line text, and `to_stderr()`
prints that line followed by the captured stack.

Capturing that stack is a call-site choice, because it allocates: `errs::report` records no stack and
`errs::traced` records the stack where the error was created. A build that carries no call-site
tables (macOS, the LLVM backend, `--debug`) captures nothing and prints the message alone rather than
a stack it would have had to guess; `docs/design/standard-errors.md` states the frame-walk
assumptions.

`errs::Error` is the interface underneath: one method, `message`, implemented by `errs::Report`,
`errs::Message` (a message-carrying record) and `io::Error`, for code that reports whatever error it
was handed without knowing which one it was.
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
with a semicolon inside the block form does, and the last arm before `}` may omit its comma. A body
that is a statement (`while`, `for`, `loop`, `let`, `return`, `break`, `continue`, `drop`, `write`,
`assert`, or an assignment) needs the braces: `_ => while c { ... }` is refused with that reason. A
record literal needs no parentheses in an arm: `_ => Point { x: 1, y: 2 }` is the literal, and
`_ => { Point { x: 1, y: 2 }; }` is the block that builds and drops it.

## `match` as a value

`match` is also an expression, so it can be bound, returned or passed as an argument:

```grl
n := match flag { 0 => 1, 1 => 2, _ => 3 };
```

Every arm that reaches the end then produces a value, the arms agree in type, and the diagnostic
names both when they do not. An arm may still be a block, as long as that block always leaves the
branch (`return`, `break`): it needs no value, so the other arms decide the type. The shapes that
cannot be one value are refused by name - a block arm that falls through, and an arm whose value
borrows (`match n { 0 => &a, _ => &b }`), since one result word cannot name both loans. An `if` with
an `else` is a fine arm body here: `0 => if c { 1 } else { 2 },`.

{{example:match-values}}

## Binding through a reference

`match &e` and `match &mut e` inspect the value where it is, and take nothing from it. Through
`&mut`, every payload is borrowed exclusively in place, a plain value too: `B(p) => p.x = 10`
updates a record payload and `A(n) => n.* += 1` a number. Through `&`, a payload that is a plain
value (a number, `bool`, `char`, typed enum or raw pointer) is copied into its binder, and any
other payload is borrowed shared: a record, a tuple, a vector, a string, a reference, even a record
that is Copy. There are no binding keywords (`ref`, `copy`, `move`) to learn: by value a match
moves, through `&mut` it borrows exclusively, and through `&` it copies plain values and borrows
the rest. `if let`, `let .. else` and `while let` bind the same way through a reference
(`if let Some(n) = &mut count { n.* += 1; }`), and so do the fields of a record pattern.

## When a match takes its value

A match tests a value without taking it: tags, nested patterns and guards run first, and a failed
test leaves everything for the next arm. What happens once an arm is chosen depends on its pattern:

- A constructor arm (`Full(p)`, `Full(_)`, `Empty`, `A | B`, `n: u64` on a result) consumes the
  value when it is taken. A binder takes what it binds and lives until the end of the arm. A scalar
  binder copies its payload. Unbound parts drop as the arm ends, fields in declaration order.
- A `_` arm takes nothing. The value stays with its owner and drops when the owner's scope ends.
  That means `_` cannot handle a value that must be handled. If `_` could reach a result's failure
  or a linear value, the arm is refused (E6200/E6202). Give each failure member its own arm, or call
  `.ignore()` first. A `_` that can reach only successes or droppable variants consumes the value.
- A temporary scrutinee (`match make()`) lasts only through selecting the arm and taking its
  bindings. Whatever the arm does not bind drops before its body runs.
- A missed `if let` or `let .. else` leaves the value with its owner as well. When the variants
  left after the miss hold nothing that must be handled, as `None` after `Some(..)`, the miss
  discharges the value.

```grl
match a { Full(_) => println(10), Empty => {} } // prints 10, then drops a's payload
match b { Empty => {}, _ => println(13) }      // b stays; it drops at the end of the scope
```

## Matching through a borrow

`match &value` inspects the enum in place: payloads are bound as references instead of being
moved out. The borrow ends at the last use of those payload references, so an arm may then assign
`value` itself. Using a payload after that assignment is rejected.

{{example:match-update}}

**Try it:** swap which flag reaches `forward`, and use `match` to inspect both paths.
