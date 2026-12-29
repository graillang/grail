# Closures

A closure is a function written inline that can use values from where it was created:

```grl
add_offset := |x: u64| -> u64 { x + offset };
```

This closure takes a `u64`, returns a `u64` and captures `offset`. For a single expression (or a single `assert(...)` check such as `|k, v| assert(k > 0)`),
`|x: u64| x + offset` does the same job. Write the return type when the block uses `return`.

{{example:closures}}

If the caller fixes the parameter type, leave it out: `v.iter().map(|x| x.* * 2)`. When you write
a result or a union between the bars, group the type: `|x: (Fault!u64)| x ?? 0`,
`|x: (!u64)| x ?? 0`, `|x: (A | B)| ...`. A named function's parameter list already
supplies the outer parentheses: `fn read(x: Fault!u64) -> u64 { x ?? 0 }`.

## Local functions

`fn name(params) -> R { body }` inside a function body declares a local function. It is a
closure with a name: it captures what it uses from the body around it, by the rules below, and it is
called, passed and returned like any closure. It may also call itself; nothing else could then say
what it returns, so a local function that calls itself writes its result type, and leaving it out
is refused with a help line that shows where it goes.

{{example:local-functions}}

A local function that calls itself may not write what it captured: each call would write the one
environment the calls still running are using. Pass what it changes as a parameter instead. A local
function with type or lifetime parameters (`fn id<T>(x: T) -> T { x }`) is allowed too: it is scoped
to its enclosing block (alongside local `const`, `type`, `struct`, and `enum` declarations) and,
like a top-level generic function, does not capture outer locals.

Top-level functions stay what they were: they capture nothing, and their signatures are written out
in full, because they are the module's interface (and what the build cache compares).

### Refactoring between them

Start with a closure at the one call that needs it:

```grl
fn report(prices: &[u64]) -> u64 {
    sum_by(prices, |p: u64| -> u64 { p + p / 5 })
}
```

When it grows, or a second call wants it, it gets a name where it is used:

```grl
fn report(prices: &[u64]) -> u64 {
    fn with_tax(p: u64) -> u64 {
        p + p / 5
    }
    sum_by(prices, with_tax)
}
```

and when other functions want it, the same text moves to the top level:

```grl
fn with_tax(p: u64) -> u64 {
    p + p / 5
}
fn report(prices: &[u64]) -> u64 {
    sum_by(prices, with_tax)
}
```

Only the name and the placement changed. A local function that captures something - say a `rate`
of `report`'s - becomes a top-level one by making each capture a parameter.

## Closures and function pointers: `Fn(..)` and `fn(..)`

`Fn(T) -> R` accepts any callable: a closure, a local function or a top-level function. `fn(T)
-> R` is a plain function pointer with no environment, for C callbacks and tables of functions. A
closure that captures nothing is a function, so it converts to `fn(..)` where one is expected - an
argument, a binding, a record field, a result:

```grl
fn twice(f: fn(u64) -> u64, x: u64) -> u64 {
    f(f(x))
}
twice(|x| x + 1, 5); // 7
table := (fn(u64) -> u64)[|x: u64| -> u64 { x * 2 }, |x: u64| x + 1];
```

A closure that captures cannot: the pointer has nowhere to keep what it captured. The refusal names
the captures and suggests the type that takes them:

```text
error: this closure captures `k`, so it is not a function pointer `fn(..)`: a function pointer has no room for what a closure captures
  = help: take `Fn(u64) -> u64` instead, which accepts closures and named functions
```

So a parameter that only calls what it is given takes `Fn(..)`; take `fn(..)` only when a raw
function pointer is what you need.

Closures have the type `Fn(params) -> result`, so they can be passed to functions, and returned
or stored boxed as `Box<Fn(params) -> result>`. Just like `fn` declarations, unit-returning callable types may omit `-> ()` (so
`FnMut(&K, &V)` and `FnMut(&K, &V) -> ()` mean the same thing). A closure borrows what it captures: `add_offset` reads `offset` where it lives, and a
closure that writes a capture borrows it exclusively, so the caller sees the writes. The borrow
lasts until the closure's last use, as a reference's does. A closure that must outlive what it
uses - returned like `make_adder`'s, stored, or handed to a thread - takes the values with a
capture list instead: `[copy n]` copies a number, `[move words]` moves an owned value in (see
*Capture lists* below). A closure is called like a function and can be called many times; when it
goes out of scope, what it owns is cleaned up with it.

A closure that only reads what it captured is `Fn`, and calling it only reads the closure, so it is
callable through a shared reference and stays usable where a shared call is promised.

## Mutating a capture: `FnMut`

A closure that writes what it captured is `FnMut(...)` instead of `Fn(...)`. Writing means the body
stores to the capture or to a place rooted at it (`count += 1`, `s.field = 2`, `v[0] = 7`,
`r.* = 5`), borrows it mutably (`&mut count`), or calls a method that may change its receiver. The
binding that holds the closure must then be mutable, and calling it borrows the closure
exclusively: a call cannot overlap another call of the same closure, and it cannot overlap a
shared reference to the closure that is still live.

{{example:fnmut}}

Only the captures the body actually writes change mode; an untouched capture is still read-only
inside the body, even when what it holds is a `&mut`. Two closures have separate environments, so
one being called does not block the other, and calls in sequence are fine — the exclusive borrow
ends when a call returns. A closure that writes a capture still cannot outlive what it captured.

`Fn` and `FnMut` are different types. A closure that writes a capture is rejected where an `Fn` is
required, with a message that says why, rather than being silently made exclusive. A closure that
writes nothing is `Fn` and is accepted where `FnMut` is expected, because a call that takes the
closure exclusively is a stricter promise than the shared call an `Fn` makes.

`FnMut` is written in a type position the same way as `Fn`. A parameter holds its callback for the
call, so a function that takes `f: FnMut(u64) -> u64` (or `F: FnMut(u64) -> u64`) calls `f(x)`
directly; a local binding that holds an `FnMut` closure is declared `mut`. A function that calls a
closure the caller keeps takes `&mut FnMut(...)` and calls it through that reference:

```grl
fn apply_once<a>(step: &a mut FnMut(u64) -> u64, start: u64) -> u64 {
    step(start)
}
```

For recursive traversal, an outer method taking `mut visit: FnMut(...)` starts with `self.root.walk(&mut visit)`, and a recursive helper taking `visit: &mut FnMut(...)` forwards `visit` (or `&mut visit`) to each child call.

## Calling once: `FnOnce`

A closure whose body gives away a value it holds - returns it, stores it, passes it on - can run
only once, so it is `FnOnce`:

```grl
job := []u64[1, 2, 3];
take := [move job] || job;   // FnOnce: the call gives the vector back
v := take();
// take();                   // refused: `take` was moved by its call
```

Calling an `FnOnce` closure hands it its environment: what the body gives away is the caller's,
and what it leaves is dropped as the call returns. The closure is used up, so a second call, a call
in a loop that may run twice, or a call through a reference or a record field is refused; the
closure is called from a binding of its own. Its result cannot borrow what it captured, which is
gone after the call. A closure that is never called drops its captures at the end of its scope.

`FnOnce(T) -> R` is written like `Fn` and `FnMut`, also as a callable bound (`F: FnOnce() -> R`),
and like `fn`, any callable type whose result is `()` may omit `-> ()` (e.g. `FnMut(&u64)`).
It is the widest of the three: a parameter of that type accepts any closure, since an `Fn` or
`FnMut` closure can also be called just once. An `FnOnce` closure is refused where `Fn` or `FnMut`
is asked for, because the callee may call it again. A closure that captures a `$linear` or
must-handle `E!T` value and consumes it inside its body (by move, by-value `self` method call, or
forwarding into an inner spawn) is `FnOnce` and may be called directly, passed to `task_scope`,
passed to any direct `FnOnce` parameter whose body is proven to consume it on every path (including
`thread::spawn`, `thread::Threads::spawn`, `thread::scope`, and `pool::spawn`), or forwarded across
`task_scope` into `sc.spawn`. Erasing such a closure into `Box<FnOnce>`, a binding, or a callee
that might drop it uncalled is refused with `E6202` / `E6200`.

## Boxed closures: `Box<Fn>`

`Box<Fn(T) -> R>` is an erased closure that owns its environment in a box of its own: the type to
return, store in a record field or keep in a vector when different closures share one type. Build
one explicitly with `Box::new(...)`, which is where the allocation happens:

```grl
fn adder(k: u64) -> Box<Fn<Owned>(u64) -> u64> {
    Box::new([copy k] |x| x + k)
}
struct Job { run: Box<FnMut<Owned>() -> u64> }
```

A boxed closure in a binding is called like any other and lent to an `Fn(..)` parameter as it is.
Stored in a record field it is called with parentheses around the field, `(j.run)()`, not `j.run()`
(`error: record field is not callable`). An erased closure that is stored or returned is always
boxed. A field, a result, a static or an element of type `Fn(..)` is refused (the `boxing` property
diagnostic, E6220); write `Box<Fn(..)>` and construct it explicitly with `Box::new(...)` so every
heap allocation is visible.

A callback parameter (`f: Fn(..)`, or `f: F` with a callable bound) is lent for the call — the
callee does not retain an erased closure past the call. The function may call `f(...)` as many times
as its kind allows (`Fn` or `FnMut`), bind it to a local (`mut call := f;`), or pass it by value
once to another callable parameter. Passing a closure binding *by value* (`child.walk(visit)`)
moves that local binding (even when the callee does not store it), so it cannot be called or
forwarded again afterwards; to call and forward the same callback repeatedly (for example in a
recursive traversal), take a reference (`visit: &mut FnMut(..)` or `visit: &Fn(..)`) and pass
`&mut visit` or `&visit`. A function that keeps an erased closure past the call — returning it, storing it in a
field or a collection, or passing it to a parameter that stores it — boxes it explicitly with
`Box<Fn<Owned>(..)>` (or `Box<Fn<s>(..)>` when borrowing storage of lifetime `s`); generic
parameters keep closures by value with no heap allocation:

```grl
fn remember<F: Fn() -> u64>(f: F) -> F { f }
struct Job { run: Box<FnMut<Owned>() -> u64> }
fn job(f: Box<FnMut<Owned>() -> u64>) -> Job { Job { run: f } }
```

A kept erased closure outlives the call, so when it borrows, its type has to say what it may
borrow: `Box<Fn<Owned>(..)>` (nothing) or `Box<Fn<s>(..)>` (storage of lifetime `s`). A bare
`Box<Fn(..)>` is accepted when the closure owns what it captured (inferred `Owned` in practice),
but returning or storing a closure that borrows an input or local through a bare `Box<Fn(..)>` is
refused with `E0010: returned borrow escapes its declared input lifetime`. Unboxed `Fn(..)` fields
and results are refused with E6220.

## Capturing a borrowed value

A closure may also capture a reference or view — `&T`, `&[T]`, `&[u8]`, `&mut T` — and that is how
a closure reads something that lives outside the value it is given. A shared reference or slice is
copied into the closure, so the binding it came from stays usable (as under *Capture lists* below);
an exclusive reference moves in when the function never uses it again, and otherwise the closure
reborrows it. A closure that borrows may not outlive what it borrows: returning it, or storing it
somewhere the borrow does not reach, is rejected.

```grl
groups := &b.groups;
order.sort_by(|x, y| {
    gx := &groups[x.*];
    gy := &groups[y.*];
    gx.depth > gy.depth
});
```

A struct or enum that merely holds a borrow is not captured (its layout and cleanup are its own):
bind the reference itself, or reach the value through one.

## Capture lists

A list in brackets before the parameters says how the closure takes each capture:

```grl
mut n := 1;
mut own := [copy n] || { n += 1; n };      // its own copy: n is untouched
mut bump := [&mut n] || { n += 1; n };     // borrows n exclusively: bump() changes n
total := [&items] || items.len();          // a shared borrow of items
len := [move bytes] || bytes.len();        // the closure owns bytes
```

| Entry | The closure holds | The binding meanwhile |
|---|---|---|
| `copy x` | its own copy of a Copy value; writing it changes the copy | unchanged |
| `move x` | the value itself | moved (a Copy value is copied) |
| `&x` | a shared borrow; the body reads `x` itself | readable, not writable |
| `&mut x` | an exclusive borrow; the body reads and writes `x` itself | unusable |

A borrow can name a field path: `[&v.a] || v.a.len()` borrows only `v.a`, so `v.b` stays
writable while the closure lives, and `[&mut v.a, &v.b]` borrows the two fields separately. When an
implicit whole-struct closure borrow conflicts with accessing another field, `E0006` suggests the
field capture (for example `[&mut st.a]`). The body may use the binding only along the paths its
list names.

A list names only the captures it changes: one the body uses that the list leaves out is borrowed,
as with no list (`[move job] || job.run(n)` moves `job` and borrows `n`). Shared references and
slices (`&T`, `&[T]`, `&str`) default-capture by copy so the caller's binding remains usable
(write `[move xs]` only to move explicitly). `copy` needs a Copy value (it never clones); `&x` of a
shared reference shares that reference, and an exclusive reference is listed with `move`. Explicit
shared captures `[&atomic]` and `[&ch]` permit interior-mutating `&self` methods (`Atomic::store`,
`fetch_add`, `compare_exchange`, `Channel::close`, `Mutex::lock`, and any generic struct `&self`
method) without demanding `&mut`. Writing a capture the list lends shared is refused, and so is
`&mut x` of a binding declared without `mut`.

An exclusive reference the body uses without a list entry moves into the closure when the function
never uses it again. When it does, the closure reborrows it instead, shared if the body only reads
through it, exclusively if it writes. In `t := find(&|x| seen(s, x)); s.c = t;` the closure borrows
`s` until its last call, and `s` can be written again afterwards.

A borrowing closure is held to the borrow like a reference is: it cannot be returned or stored
past the binding it borrows, and the binding cannot be written (or, for `&mut`, read) while the
closure may still be called. The loan ends at the closure's last use, not at the end of its scope:

```grl
mut n := 1;
mut bump := [&mut n] || { n += 1; n };
bump();
bump();
println(f"{n}"); // 3
```

## Sorting with a closure

A closure's parameters may be references, borrowed afresh on each call, so a closure works as a
comparator. `v.sort_by(...)` sorts stably: elements that compare equal keep their order.

{{example:sorting}}

Any function with a matching signature can be passed where a callback is expected, so
`tasks.sort_by(by_priority)` works too. `v.sort_by_key(k)` sorts by a computed `u64` key, and
`v.insert_sorted(x)` / `v.binary_search(&x)` keep a vector as a sorted set.

The stdlib callbacks that run on your thread, one call at a time — the vector methods `sort_by`
and `sort_by_key`, the iterator adapters on `iter::Iterator`, an option's `map`, and the second
callback of `pool::join` — take `FnMut`, so a comparator or predicate may write what it captured,
and the caller sees the writes:

```grl
mut compares := 0;
items.sort_by(|a, b| {
    compares += 1;
    a < b
});
println(f"{compares}");
```

The `pool` callbacks that run on workers (`par_map`, `into_par_chunks`, `par_chunks_mut`, `pool::run`, `pool::range`, `pool::reduce`) stay `Fn`:
every worker shares one closure, so a closure that writes its captures is refused there:

```text
error: a callback shared by concurrent workers must not write a captured value: an FnMut closure would race on its own environment; use a Mutex or return an owned result
```

## Saying what a closure may capture

A closure type can state three facts about what the closure captured, in angle brackets after `Fn`
or `FnMut`:

| Written | Means |
|---|---|
| `Fn<Send>(T) -> R` | every capture may move to another thread |
| `Fn<Share>(T) -> R` | every capture may be used from several threads at once (`Fn` only) |
| `Fn<Owned>(T) -> R` | every borrow it captured is named in its own type, so whatever keeps it carries the borrow |

`Owned` precisely: every lifetime of every borrow the closure captured appears among the lifetimes
of its own type - its parameters or its result. A closure that captures `&a Map` and returns
`&a K?` is `Owned`, and an `Iter<&a K>` built from it keeps the map borrowed for as long as it
lives (this is how `map.keys()` works); one that also captured `&b Other`, or any borrow of a local,
is not. A closure that captures no borrow at all is always `Owned`.

Invocation effects go in front with `$` (`$no_alloc $no_block FnMut<...>`). Inside `<...>`, the
property list is written in one canonical order: `Owned`, capabilities (`Send`, `Share`,
`thread_affine`), the lifetime, and `drop($...)` last (for example `drop($no_alloc $no_block)`).
Any order inside `<...>` is accepted; the compiler prints the canonical one and `grail fmt` rewrites it.

A lifetime may stand in the list too: `Fn<s>() -> u64` borrows only from `s`, and a record labelled
`s` (`struct Holder<s> { items: []Box<Fn<s>() -> u64> }`) may keep it - the record then keeps the
closure's borrows alive for as long as it lives. A bare `Fn(..)` parameter is lent for the call;
a retained erased closure is written `Box<Fn<Owned>(..)>` or `Box<Fn<s>(..)>`.

They combine (`FnOnce<Owned, Send>() -> R` is what `pool::spawn` takes). They are checked where a
closure expression meets the type - the captures are known there - and carried by the type from
then on. A bare `Fn(..)` states none of them: it is not `Send` or `Share`, so a record with a
`Box<Fn(..)>` field cannot cross a thread, and a parameter typed `Fn(..)` cannot be handed to one that
asks for `Fn<Send>`:

```grl
struct Work {
    run: Box<Fn<Send>() -> u64>
} // a Work may now be sent to a worker
fn start<R: Send + Owned>(f: FnOnce<Owned, Send>() -> R) -> Job<R> {
    parallel_spawn(f)
}
```

A type that says more is accepted where less is asked; the reverse is refused, because the value no
longer shows its captures. A named function captures nothing and meets every bound. `Owned` is also
a bound on a type parameter (`R: Send + Owned`): the type holds no borrow.

**Try it:** remove `[copy n]` from `make_adder` and read the compiler's message: it names the
borrow and the capture list that fixes it.

## What is not supported

These are refusals with a diagnostic, not silent behaviour:

- Handing a captured `&mut` to another function, or iterating a captured view mutably, is only
  accepted inside a `FnMut` closure; the forms the compiler recognises as writes are the ones
  listed above.


## Inferred parameter types

A closure passed to a function, or bound with a function type, takes its parameter types from that
type, and its result from that type or its body, as in Rust: `v.into_iter().map(|x| x * 2)` and
`f: Fn(u64, u64) -> u64 = |a, b| a * b`.

A closure called immediately takes them from the call's arguments:

```grl
println(f"{(|x|x + 1)(41)}"); // x is u64
n: u32 = 20;
println(f"{(|x|x + 1)(n)}"); // x is u32
println(f"{(|p|p.x)(Point { x: 2, y: 3 })}");
```

An argument that is itself a closure, and an argument borrowed (`&buf`) whose parameter would then
be a reference, do not fix the parameter: write it out, `|v: &[u8]|`. Where nothing fixes a
parameter's type at all (`f := |x| x + 1`), the error names the parameter and suggests its
annotation: ``write |x: T|``.

## Callable bounds

A generic function can take a closure by its own type instead of an erased `Fn(..)`:

```grl
fn apply<F: Fn(u64) -> u64>(f: F, x: u64) -> u64 {
    f(x)
}
```

A closure literal gives `F` its own type. The compiler specialises `apply` for that type and
can inline the direct call `f(x)`. It infers the closure's parameter and result types from the
bound. `vecs` methods and typed iterator adapters take their callbacks this way.

A function pointer instead gives `F` its signature. Two pointers with the same type can call
different functions. To preserve an allocation guarantee in `r.map_err(classify)`, either
write `r.map_err(|e| classify(e))` so the call is direct, or bind
`f: $no_alloc fn(Ink) -> Page = classify;` and pass `f`. The compiler checks `classify` at
the binding. A plain `fn(Ink) -> Page` does not carry the proof.

A callback type with a single borrowed parameter and an elided return reference — such as
`Fn(&Pair) -> &u64` or `Fn(&Pair) -> &str` — follows the same elision rule as a function: the
returned borrow is tied to that single input reference, so callers can pass `|p| &p.a` directly
while returning a local or a shorter-lived outer capture is rejected (`E0010`). When a callback
takes two borrowed parameters (`Fn(&Pair, &Pair) -> &u64`), elision is ambiguous and requires an
explicit lifetime.

An elided reference in the bound's parameters is new on every call. Inferring a result
`R` cannot tie it to that borrow: `F: Fn(&[u8]) -> R` rejects an identity callback. Use a
named outer lifetime in `F: Fn(&a [u8]) -> &a [u8]` to express an actual tie. Freshness is
checked before substituting type arguments, as in Rust (`F: FnMut(&mut T, C) -> R` means "for any lifetime of that `&mut T`"). So the
closure or function given for `F` must not tie that parameter's lifetime to anything else it can
reach - another parameter, its result, or something it captured:

```grl
fn leak<a, b>(v: &a mut []u64, out: &b mut Out<a>) -> u64 {
    out.slot.push(v);
    0
}
with_lock(&mut m, &mut out, leak); // refused: parameter 1 is fresh on every call, but `leak`
// ties it to `out`, so it could be kept past the call
```
