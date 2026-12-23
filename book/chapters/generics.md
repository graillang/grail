# Generic types and functions

Declare a type parameter directly: `fn identity<T>(value: T) -> T`. Uppercase generic names are
types. Lifetime names are lowercase, appear inside reference types such as `&a [u8]`, and are
declared first in `<...>` when needed (`fn pick<a>(x: &a [u8], y: &a [u8]) -> &a [u8]`), or elided
when a single input lifetime determines the output. Concrete arguments are ordinary types, such as
`u64`, `[]u8`, or `[][]u8`.

Interface bounds can use an imported name:

```grl
use order::Ord;

fn sort<T: Ord>(items: []T)
```

Without the import, the same bound is written `T: order::Ord`. A `use module::Name;` declaration
imports one type or interface; `use module;` only names the module itself.

{{example:generic-types}}

Constructors can also infer type arguments from fields or payloads, or from a matching return
type. A payload-free variant needs a context or explicit arguments to determine its type.

{{example:generic-functions}}

The compiler specializes generic functions and their drops. Calls infer arguments, or spell them
explicitly as `identity<u64>(42)`. A type argument that no argument fixes comes from the type the
call is expected to have: `m: [u64: u64] = hashmap::with_seed(5, 6);` makes both `u64`. But the body must remain valid for an unknown affine `T`:

{{example:affine-generic}}

Even specializing this function to `u64` does not make duplicating an unbounded `T` valid. When a
generic function, `$copy struct W<T: Copy>`, or `$copy enum E<T: Copy>` needs bitwise copy
semantics (duplicating a value, dereferencing `r.*` from `&T`, or copying out of `xs[i]`), bound
the parameter with `T: Copy`. Primitives, shared borrows (`&T`, `&str`, `&[T]`), typed enums,
`$copy` records/enums whose fields are `Copy`, and tuples/fixed arrays of `Copy` elements satisfy
`Copy`; `&mut T`, `Atomic<T>`, `Box<T>`, `string`, `[]T`, `impl Drop` types, results, and `$linear`
types do not. A body may also drop a `T`, so a plain parameter admits only types that may be
dropped: a result (E6200) or a linear
value (E6202) instantiates only a parameter declared `$linear T` (E6201), and such a body is checked as
if every `T` must be consumed - returned, passed on or taken apart.

For a helper that simply forwards its input, write `fn forward<$linear T>(x: T) -> T { x }`.
It accepts **both** an ordinary `u64` and a `ParseError!u64`. The bound restricts what the
helper can do, not what the caller must pass. The caller still has to handle the returned
result. For example, `core::identity` passes its input on, and a vector's `fold` passes the
accumulator to the next step or returns it. Both accept a result. `ok_or_else` constructs its
error only on `None`, so it can forward a linear error too. Leave `T` unbounded when the helper
may discard a value, such as a fallback `ok_or` did not need. Generic definitions are checked even when unused. Unconstrained `T` also does not support arbitrary arithmetic, field
access or copy-loads; what a bounded `T` can do is what its interfaces declare.

Each specialization is identified by the complete type and value arguments, including nested
arguments. `W<W<A>>` and `W<W<B>>` remain different however many wrappers you add. The compiler
compares the keys before sharing a symbol and reports E6118 on a collision.

Value parameters such as `<@n: u8>` are checked at the use of the function or record. For example,
`take<256>()` fails before specializing `fn take<@n: u8>()`, even if `take` never reads `n`.
A `bool` parameter requires a boolean expression, not `0` or `1`.

If a template assertion depends on a value parameter, the diagnostic identifies the call that
supplied the failing argument. The assertion is checked once per distinct specialization.

An object-safe `dyn Shape` satisfies `Shape` behind a reference. For `show<T: Shape>(s: &T)` and
`d: &dyn Shape`, `show(d)` and `show<dyn Shape>(d)` use one shared specialization. Calls through
`s` use the object's method table. An unrelated bound is an error at the call. In the reverse
direction, generic code can erase a bounded parameter into a trait object directly: `&T` and
`&mut T` coerce to `&dyn Shape` and `&mut dyn Shape`, `T: Shape + Owned` boxes into
`Box<dyn Shape>` via `Box::new(x)`, and `T: Shape + Owned + Send` boxes into
`Box<dyn<Send> Shape>`. Fixed associated-type bounds (`T: Source<Item = u64> + Owned`) carry into
`Box<dyn Source<Item = u64>>`, while missing `Owned`/`Send` bounds or `$linear` types are refused.

Recursive calls can forward or permute parameters. A cycle that wraps a parameter in a larger
type, such as `f<T>` calling `f<[]T>`, would require unbounded specialization. It is rejected even
across functions and even when unused (E6117). Forward value parameters unchanged on a cycle or
pass a constant independent of the parameter. Acyclic calls can still construct larger arguments.

## Interfaces and default methods

An interface lists the methods a type must provide. A method written with a body is a *default*:
an implementation can leave it out and gets that body, compiled for its own type, or write its own
to override it (Rust's provided methods). A default can call the interface's other methods and the
private helpers of the interface's module.

```grl
interface Shape {
    fn area(&self) -> u64;
    fn name(&self) -> string {
        "shape"
    }
}

impl Shape for Circle {
    fn area(&self) -> u64 {
        3 * self.r * self.r
    }
}

fn show<T: Shape>(s: &T) {
    println(f"{s.name()} {s.area()}");
}
```

Inside `show`, `s.name()` is the bound's method; `Shape::name(s)` is the same call, and is how to
pick one when two bounds declare the same name. An implementation must write every method that has
no default, and only methods the interface declares.

## Interfaces that extend others

`interface Shape: Named { ... }` says every `Shape` is also a `Named` (Rust's supertraits): an
implementation of `Shape` needs one of `Named` for the same type, and anything known to be a
`Shape` - a bound `T: Shape`, a default method's `self`, a `dyn Shape` - can call `Named`'s
methods too. List several with `+`: `interface Store: Read + Write`.

## Generic interface methods

An interface method can have type parameters of its own, after `Self`:
`fn wrap<U>(&self, u: U) -> []U;`. Each implementation writes the same parameters, and each
call is compiled for the types it uses. As in Rust, such a method has no single entry in a `dyn`
vtable, so an interface with one cannot be used as `dyn`.

## Generic implementations

An implementation can be generic itself: `impl<T: Show> Show for Box<T>` makes every `Box<T>` a
`Show` whose `T` is one, and its methods are compiled for each `T` used:

```grl
impl<T: Show> Show for Box<T> {
    fn show(&self) -> u64 {
        self.v.show() + 100
    }
}
```

## Where an implementation may live

An `impl I for T` must be in the package that declares `I` or the package that declares `T`.
A generic type such as `Stack<T>` belongs to the package that declares `Stack`. A type argument
does not make you its owner: `impl ops::Mul<Vec3> for f32` in your package is refused, because
neither `ops::Mul` nor `f32` is yours. Built-in types, references and bare type parameters belong
to no package.

Inherent methods (`impl T { ... }`) belong in the package that declares `T`. Within a package, one
module can implement an interface declared in another.

Implementations may not overlap. `impl<T> Mark for T` and `impl Mark for u64` are refused in either
order, even if bounds on `T` appear to exclude `u64`: another package could make them overlap later.

To use another package's interface with a third package's type, wrap the type in a struct you
declare:

```grl
use interface_contracts;
use orphan_point;

struct ValuedPoint {
    p: orphan_point::Point
}
impl interface_contracts::Value for ValuedPoint {
    fn value<a>(&a self) -> u64 {
        self.p.x
    }
}
```

For a scalar on the left of an operator, use a type you own, as in `Scale { n: 2.0 } * v`.

## Operators

Implement an interface from `ops` and the operator works on your type (Rust's `std::ops`):
`ops::Add<Rhs>`, `Sub`, `Mul`, `Div` and `Rem` give `+ - * / %`, `BitAnd`, `BitOr`, `BitXor`, `Shl`
and `Shr` give `& | ^ << >>` (each naming its result with `type Output`), `Neg` and `Not` give unary
`-` and `~`, and `Index<Idx>`/`IndexMut<Idx>` give `v[i]`. Every operator method borrows its
operands (`&self` and `rhs: &Rhs`), matching `ops::Eq` (`==`, `!=`) and `order::Ord` (`<`, `<=`,
`>`, `>=`), so generic code can compare or compute on `&T`, `&mut T`, slice elements `xs[i]`,
fields, and `a.*` without requiring `T: Copy`. A compound assignment such as `p += q` is `p = p + q`
on a type that implements `Add`, so it needs no interface of its own. A generic function bounded by
one, `fn sum3<T: ops::Add<Output = T>>(a: &T, b: &T, c: &T) -> T { a + b + c }`, takes records and
the built-in numbers alike.

{{example:operator-overloading}}

## Associated types

An interface can leave a type for each implementation to choose: `type Item;` declares it, the
interface's signatures name it `Self::Item`, and an implementation fixes it with `type Item = ...;`
before its methods. A generic function names it through its parameter's bound, `T::Item`:

```grl
interface Source {
    type Item;
    fn pull(&mut self) -> Self::Item?;
}

impl Source for Counter {
    type Item = u64;
    fn pull(&mut self) -> u64? { ... }
}

fn drain<T: Source>(src: &mut T) -> []T::Item {
    mut out := []T::Item();
    while Some(x) := src.pull() {
        out.push(x);
    }
    return out;
}
```

`drain(&mut counter)` returns a `[]u64`; the same function drains a source of strings into a
`[]string`. Inside a generic body `T::Item` is as opaque as `T` itself, unless the interface bounds
it - `type Item: order::Ord;` lets generic code compare items with `<` - or the function pins it:
`fn total<I: iter::Iterator<Item = u64>>(it: &mut I) -> u64` sees `I::Item` as `u64`, and a call
with another item type is refused. An interface object names its associated types the same way,
`dyn iter::Iterator<Item = u64>`.


## Interface constants and numeric bounds

An interface can declare associated constants alongside its methods (`const ZERO: Self;`), and each
`impl` supplies a compile-time constant expression of that type (`const ZERO: u64 = 0;`). Generic
code reads them as `T::ZERO`, concrete callers as `Type::ZERO`, and default interface methods as
`Self::ZERO`. Super-interfaces can also carry capability bounds (`Copy`, `Owned`, `Send`, `Share`)
and associated-type equalities (`ops::Add<Output = Self>`).

The standard library builds `ops::Num` on `ops::*`, `order::Ord`, `Copy`, and the constants `ZERO`
and `ONE` for all ten built-in number types (`u8`–`u64`, `i8`–`i64`, `f32`, `f64`). Vector and slice
helpers `sum()` (returning `T::ZERO` on an empty slice), `min()`, and `max()` work generically over
every number type:

```grl
use ops;

$no_alloc $no_block
fn mean_scaled<T: ops::Num>(xs: &[T]) -> T {
    mut acc := T::ZERO;
    for x in xs {
        acc = acc + x;
    }
    acc + T::ONE
}

fn main() {
    ints := []i64[-3, 10, 5];
    floats := []f32[1.5f32, 2.5f32];
    println(f"{mean_scaled(&ints)}:{ints.sum()}:{floats.sum() == 4.0f32}:{ints.min().expect("min").*}:{ints.max().expect("max").*}");
}
```

## Interface objects

A generic function is compiled once per type it is used with. When the type is only known at run
time - a list of shapes of different kinds, a plugin - use an interface object instead: `Box<dyn Shape>`
holds a value of any type that implements `Shape`, and a method called on it runs that type's
implementation (Rust's `Box<dyn Trait>`).

```grl
mut shapes := []Box<dyn Shape>();
shapes.push(Box::new(Square { side: 2 }));
shapes.push(Box::new(Circle { r: 1, label: "c" }));
for s in &shapes {
    total = total + s.area();
}
```

Where `Box<dyn Shape>` is expected, `Box::new(value)` moves the value into a new heap cell. There is no
implicit boxing. `&dyn Shape` and `&mut dyn Shape` borrow one like any value, and
dropping a `Box<dyn Shape>` drops what it holds. An interface can be used this way when every method
takes `&self` or `&mut self` first and mentions `Self` nowhere else, and it has no
associated types unless the `dyn` type fixes them (`dyn I<Item = u64>`) (Rust's object safety); a `Box<dyn I>` cannot hold borrowed data unless it declares the borrow as `Box<dyn<s> I>`.

### Borrowing an object

`Box<dyn Shape>` owns what it holds: `shapes.push(Box::new(Square { side: 2 }))` moves the square into storage the
compiler allocates for it. When the value is already somewhere and you only want to run its methods,
borrow it instead. `&dyn Shape` and `&mut dyn Shape` are *borrowed interface objects*: `&value` (and
`&mut value`) becomes one wherever a `&dyn Shape` is expected - a typed binding, an argument, a
return - when the value's type implements the interface.

```grl
fn area_of(s: &dyn Shape) -> u64 {
    s.area()
}
fn grow_twice(s: &mut dyn Shape) {
    s.grow(1);
    s.grow(1);
}

mut q := Square { side: 3 };
println(f"{area_of(&q)}"); // 9
grow_twice(&mut q); // the mutation reaches q
println(f"{q.side}"); // 5

mut shapes := []&dyn Shape();
shapes.push(&q); // a vector of borrowed objects
for i in shapes.len() {
    println(f"{shapes[i].area()}");
}
```

A borrowed object is a pair of words - where the value is, and the table of its methods - kept in
the borrowing frame or copied into the destination vector element. Building one allocates nothing and the value itself never moves or
copies. `&mut dyn Shape` mutates the original, never a copy. The rules are `&T`'s: the value cannot
be moved or dropped while the borrow lives, a function may return a `&dyn Shape` borrowed from its
inputs, and one borrowed from a local is refused (`fn made() -> &dyn Shape { c := Circle { r: 1 };
return &c; }` does not compile). A record or a vector may hold one, and a struct that stores one
names the lifetime: `struct Wrapper<a> { shape: &a dyn Shape }`.

That pair has a fixed shape, and it is the language's, not the compiler's: a `&dyn Shape` is **one
word**, the address of a 16-byte, 8-byte-aligned pair whose first word is the data pointer and whose
second word is the method table (`docs/design/fat-dyn.md`). The table's first word is the
destructor's slot and its later words are the interface's methods in declaration order. A vector stores the pair inline, so a loop such as
`for i in xs.len() { shapes.push(&xs[i]); }` over an immutable vector keeps each of its borrows
separately, without allocating per element. The call ABI is unchanged.
`Box<dyn Shape>` is one word too - a pointer to a heap cell holding the value and its table -
and dropping it runs the concrete type's destructor through the table's first slot.

Interface files carry the form, so a separately compiled module can take a `&dyn Shape` as
naturally as it takes a `&u64` - and they state the pair's layout, so two modules built for
different layouts are refused rather than linked together.

A borrowed object can cross into C: a shared `&dyn Shape` parameter of an `extern "C"` function is a
`const DynPair *`, one pointer to the two words, so C reads the object at `p->data` and its table at
`p->vtable`. `&mut dyn Shape` is not admitted there - a reference parameter of an `extern "C"`
function otherwise means "C writes through this", and a C callee rewriting a pair is not part of the
ABI.

## Opaque Return Types (`-> some`)

When a function returns a complex iterator chain or private helper type, you do not need to spell
`iter::Map<iter::Filter<Counter, ...>, ...>` in the signature or heap-allocate a `Box<dyn Iterator>`:
write `-> some Interface` instead.

```grl
use iter;

struct Counter { cur: u64, end: u64 }
impl iter::Iterator for Counter {
    type Item = u64;
    fn next(&mut self) -> u64? {
        if self.cur >= self.end { return None; }
        v := self.cur;
        self.cur += 1;
        Some(v)
    }
}

fn evens(limit: u64) -> some iter::Iterator<Item = u64> {
    Counter { cur: 0, end: limit }.filter(|x| x % 2 == 0)
}

fn main() {
    total := evens(8).fold(0u64, |a, b| a + b);
    println(f"{total}"); // 12
}
```

The compiler resolves the single concrete type returned by `evens` at compile time, verifies that it
implements `iter::Iterator<Item = u64>` (plus any `+ Copy`, `+ Send`, `+ Share`, `+ Owned`, or extra
interface bounds written after `some`), and compiles the call with static dispatch and zero boxing.
Callers can use only what the signature promises — concrete fields, the underlying type name, and
unpromised interfaces or `Copy` remain hidden.

`-> some` is deliberately limited to the return position of functions and inherent methods: it is
refused in parameters, struct fields, interface methods, `extern` functions, and nested types, and
every return path in the function must have the same concrete type. When different branches need to
return different concrete types, return `Box<dyn Interface>` instead.

**Try it:** instantiate identity with a string, then consume the returned string exactly once.

## Opaque return types (`-> some Interface`)

When a function or inherent method returns a concrete type whose exact name the caller does not
need to know — such as a private iterator struct — write `-> some Interface` (optionally with
associated-type equalities or capability bounds such as `-> some iter::Iterator<Item = u64>` or
`-> some Show + Copy + Send`):

```grl
use iter;

struct CountUp { cur: u64, end: u64 }
impl iter::Iterator for CountUp {
    type Item = u64;
    fn next(&mut self) -> u64? {
        if self.cur >= self.end { return None; }
        v := self.cur;
        self.cur += 1;
        Some(v)
    }
}

$no_alloc
fn count_up(lo: u64, hi: u64) -> some iter::Iterator<Item = u64> {
    CountUp { cur: lo, end: hi }
}

fn main() {
    mut it := count_up(1, 5);
    mut sum := 0u64;
    while Some(v) := it.next() {
        sum += v;
    }
    println(f"{sum}");
}
```

Unlike `Box<dyn Interface>`, `-> some Interface` is zero-allocation and statically dispatched
(monomorphized across `.iface` boundaries). Every return path in the function must produce the
same concrete type, callers only see the declared interface and capability bounds (never the
underlying struct's fields or inherent methods), and two distinct `-> some Interface` functions
produce distinct opaque types. `some` is deliberately restricted to function and inherent-method
return types — never parameters, struct fields, or interface methods.
