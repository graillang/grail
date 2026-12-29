# Refinements: invariants the compiler checks

A refinement is a predicate a value must satisfy, written where the value enters. On a parameter and
on a record field it is `requires`; on a result it is `ensures`, with `result` naming the value on
its way out:

```grl
fn sample(v: &[f32], i: u64 requires i < v.len()) -> f32 { ... }      // i is in bounds
fn upload(buf: &[u8], align: u64 requires align % 16 == 0) { ... }     // GPU alignment
struct Ray { t_max: f32 requires t_max.is_finite() && t_max > 0.0 }    // no unbounded rays
fn normalize(x: f32 requires x.is_finite()) -> f32 ensures result.is_finite() { ... }
```

Each one is an obligation. A call owes every parameter's predicate, with the arguments substituted; a
record literal and `r.field = v` owe the field's; a `return` owes the `ensures`. The compiler proves
an obligation where it can and checks it at run time where it cannot, so a refinement is never weaker
than the `assert` with the same predicate, and usually costs nothing.

{{example:refinements}}

`take(16)` is proved by arithmetic on a constant, and `take(n)` by the binding `n := 48` with `48 %
16 == 0`; neither call runs a check. The ray's predicate is only half proved: the literal `2.5` is
finite, but `2.5 > 0.0` is not something the prover settles between two float literals, so the
literal keeps its check - which passes. Nothing about a program changes when a proof succeeds: the
check that stays is exactly the one the compiler could not discharge.

## What the prover reads

The prover is deliberately small: a fact set per program point, kept as the body is compiled and
attached to the structure the compiler already knows - a block, a binding, a condition, a loop's
guard, a `match` arm - never inferred from the optimiser. A term is a name, a length (`v.len()`) or a
literal; a fact is a comparison between two terms (`i < n + 1`, `i <= j`, `x == 16`), a `%`
divisibility (`align % 16 == 0`) or a float class (`t.is_finite()`).

Facts come from a refined parameter (it holds at entry), the condition of an enclosing `if`/`while`
(and, in an `else`, the negation of a single comparison), an `assert`, a `for` loop's bounds
(`for i in v.len()` states `i < v.len()`), a `match` arm's pattern and guard, and a binding of one
term. A fact dies when it could stop being true: assigning to a name, a method call or a `&mut` on a
vector (its length), and a call, which may write through any name it is given. A loop is where that
rule has to look ahead: the body's first statement runs again after its last one, so every name the
body assigns, lends out with `&mut` or calls a method on loses its facts *before* the body starts.
`mut i := 0; while i < 3 { take0(i); i += 1; }` does not prove `i == 0` at the call - the loop's own
guard `i < 3` is the only fact about `i` in the body - while a name the body never writes keeps
what was known about it.

A term is a name, a length (`v.len()`), a literal, or a field reached through a binding nothing can
write - `c.at` and `c.items.len()` where `c` is a record that is not `mut` or a shared reference to
one. A field behind `&mut` or a `mut` binding is not a term: something between the test and the
call could write it. A comparison may carry a constant on either side (`i + 1 < v.len()`), and so
may an argument: `get(&v, i + 1)`, `get(&v, i - 1)` and `get(&v, v.len() - 1)` are proved from the
facts about `i` and `v.len()`. Overflow traps before entering the callee.
A subtraction whose operands the facts order (`hi - lo` with `lo <= hi`,
`v.len() - 1` with `v.len() > 0`) keeps no underflow check, which is what lets a function that
computes a width be `$no_panic`.

```grl
fn get(v: &[u64], i: u64 requires i < v.len()) -> u64 {
    v[i] // no bounds check: the entry said i < v.len()
}

fn second(v: &[u64], j: u64 requires j < v.len()) -> u64 {
    k := j; // k == j
    get(v, k) // and j < v.len(), so k < v.len()
}

fn total(v: &[u64]) -> u64 {
    mut sum := 0;
    for i in v.len() { // the loop states i < v.len()
        sum += get(v, i); // so this call is proved too
    }
    sum
}
```

Because a fact belongs to the block that stated it, a `match` arm's pattern is where its fact lives
and nowhere else. In this build the arm body must be a block (`{ ... }`) for the pattern's facts to
reach it: a bare expression arm receives none (a known gap in the prover; braces are required):

```grl
fn pick(n: u64) -> u64 {
    match n {
        16 => { take(n) }, // proved: this arm is the one about 16
        _ => { take(n) }, // checked: the 16-arm's fact is not this arm's
    }
}
```

A guard counts the same way - `_ if n % 16 == 0 => { take(n) }` states it in that arm's block body
(the braces are required for the same reason) - and binding a name again hides the facts about the
outer value only while the new binding is in scope: `{ i := 9; ... }` proves nothing about `i`
inside the block and proves `i < v.len()` again after it.

A `%` fact carries through divisibility (`align % 32 == 0` proves `align % 16 == 0`), a float class
matches exactly on the name it was stated for or a literal argument (`t.is_finite()` proves
`t.is_finite()`; a refined parameter and `needfin(1.5)` pass), and comparisons go through a small
difference graph, so transitivity works: `i <= j` and `j < v.len()` prove `i < v.len()`. A float
class recorded from a binding is a known gap: under `--strict-refinements`, `x := 1.5` followed by
`needfin(x)` lists `x.is_finite()` among the facts yet still reports `cannot prove the refinement
'x.is_finite()'`, so that call remains a run-time check.

### A field's predicate

A field predicate names its own field and nothing else, on an integer, a float or a vector's
length. It is owed at every store into the field - the literal, `r.n = v`, `r.n += v` - and a
mutable borrow of a refined field is refused, because a write through it would skip the check:

```grl
struct Batch {
    size: u64 requires size > 0,
    items: []u64 requires items.len() <= 64
}

fn grow(b: &mut Batch) {
    b.size += 1; // checked: size > 0
    b.items.push(7); // error: cannot borrow the refined field `Batch.items` mutably
}
```

In return, a record read through a shared reference or a binding that is not `mut` satisfies its
field predicates: `fn half(b: &Batch)` may pass `b.size` where `size > 0` is required, proved.
A predicate may relate fields of the same record:

```grl
struct Span {
    lo: u64,
    hi: u64 requires lo <= hi
}
```

It is owed once a literal has every field, and at every write of either field; a mutable borrow of
either is refused. Under `$strict`, a literal is proved from what the program knows about the
values, and `p.hi = 5` alone cannot be (nothing says what `p.lo` is then): rebuild the record
instead. A `Span` read through a shared reference gives `s.lo <= s.hi` as a fact.

### Arithmetic in a condition

Integer arithmetic traps on overflow in every profile. The prover treats a constant added to
a name in one of two ways:

```grl
fn walk(v: &[u64]) -> u64 {
    mut sum := 0;
    for i in v.len() {
        if i > 0 {
            sum += get(v, i - 1); // 0 < i: `i - 1` cannot wrap, and i - 1 < v.len() follows
        }
    }
    mut j := 0;
    while j + 1 < v.len() {
        sum += get(v, j + 1); // the guard and the argument name the same value, `j + 1`
        j += 1;
    }
    sum
}
```

Where the facts show the arithmetic cannot wrap, the constant is ordinary integer arithmetic:
`i - 1` needs a lower bound (`i > 0`, `i >= 3`), and `i + 1` needs something above `i` (`i < n`,
or a literal bound such as `i < 10`). Where they do not, the whole expression is one opaque value:
a fact about `j + 1` proves an obligation about `j + 1` and nothing about `j`, and it ends when `j`
is written. That is why `get(v, i - 1)` under `i < v.len()` alone is not proved — `i` may be `0`,
where `i - 1` traps with arithmetic overflow in both debug and release builds (checked arithmetic
is the default) — and why `i + 1 < n + 1` does not prove `i < n`. The rule covers `u64`; a sized integer's sum is always the opaque kind.

The prover also reads parenthesized, commutative (`1 + i`), and same-sign chained (`i + 1 + 1`)
linear expressions; `!= 0` on unsigned values; De Morgan negations `!(a || b)` and `else`/early-return
guards (`if i >= v.len() || v.len() == 0 { return; }`); linear-offset bindings (`last := v.len() - 1`,
`j := i + 1`); slice lengths (`v[..]`, `v[0..k]`, `v[1..]`); `assert(...)` statements; inclusive and
linear `for` ranges (`for i in 0..(v.len() - 1)`, `for i in 0..=last`); multi-hop variable aliases
for `% k == 0` and `.is_finite()`; transitive inequalities across overwrites; and wrap-safe constant
steps (`i += 1`). Anything outside what the prover and its independent validator (`validate.grl`)
jointly discharge is simply not proved, and its check stays. That is the whole safety argument: the
prover can only remove a check it has a proof for.

A refined parameter also feeds the bounds-check elimination. `i < v.len()` on `v: &[u64]` is exactly
what `v[i]` needs, so the body indexes without a check - unless the body binds either name again, or
the base is not a shared reference, in which case the bound could go stale and the check stays.

## Proved calls cost nothing

A function with refined parameters is compiled as two: the body, `<symbol>.proved`, which checks
nothing, and `<symbol>`, a small wrapper that checks the parameters and calls the body. A call site
that proved every parameter's predicate calls the body directly - the same instructions as a call to
a function with no predicate - and counts as a call that cannot fail under `$no_panic`. Everything
else - an unproved call, a function value, a `dyn` vtable entry, a foreign call - reaches the
wrapper, because nothing was proved about the code it reaches; it pays one extra call on top of the
checks.

Predicates travel in interface files, along with the parameters' names, so a caller in another module
owes - and may prove - exactly what a caller in the same module does.

## A call that can only fail

When the arguments are constants - or names the facts equate with constants (`g := 0`) - that
break the predicate, the call is not unproved but disproved, and that is a compile error in every
mode, strict or not:

```
error: the refinement `grain > 0` is false at this call: the arguments are constants that break it
```

## Strict mode

`--strict-refinements` or `$strict` before a declaration turns
every unproved obligation into a compile error at the call, the literal or the `return`. The program
then carries a proof that the invariants hold everywhere:

```
error: cannot prove the refinement `align % 16 == 0`
 = required by take at src/render.grl:1:1
 = the facts at the call do not settle it
 = the facts in scope were:
   n == 17
 --> src/render.grl:6:17
```

The diagnostic names the predicate, the declaration that requires it, why the proof failed and the
facts the prover had, which is usually enough to see what is missing. Strict mode still leaves the
checked entry in place: an indirect call proved nothing, and its check is what keeps the program
sound.

## Checking the prover itself

`--verify-facts` re-emits the check of every obligation the prover discharged and calls the checked
entry, so a proof that is wrong aborts instead of passing unnoticed. The corpus runs this way. The
prover has been wrong once: a fact stated before a loop was still believed inside it after the body
had written the name, and that was found by review rather than by this flag, because no case then
wrote a refined name in a loop and the driver did not pass the flag on to the compiler. Both are
fixed and pinned (`refinement-loop-write-*`). A second one of the same family was found the same
way: a call in a `while` guard was proved from facts the loop's body ends, although the guard runs
again after every iteration (`refinement-wrap-loop-guard-call-*`). That is the honest form of the claim: the prover's
power is an optimisation, and each rule that removes a check has a case in which the check must
still fire.

## Checked effects

A refinement states what is true of a value. An effect attribute states what a function never
does, and the compiler proves it over everything the function can reach:

```grl
$no_alloc fn sum(v: &[u64]) -> u64 { ... }        // no heap allocation, in it or in anything it calls

$no_panic fn get(v: &[u64], i: u64 requires i < v.len()) -> u64 {
    return v[i];                          // no runtime check is left that could fail
}

```

The proof walks the call graph, the runtime's own included: a function allocates exactly when a
chain of calls reaches the allocator, and it can fail exactly when a chain reaches a runtime check
that the prover did not remove. The refusal names that chain:

```
error: `$no_alloc` function `grow` performs a heap allocation: it calls grow -> rt_push -> rt_push_slow -> rt_grow
```

In `$no_alloc` code, use a byte literal (`b"hello"`), a fixed stack array (`x: [N]T = [..]`, which
borrows as `&[T]` without allocating), or a module-level `static` for guaranteed zero-allocation
constant data. Local `[]T[...]` and untyped `[...]` vector literals allocate on the heap (the compiler
only elides that allocation in a narrow read-only direct-indexing case and does not elide it when a
local vector is borrowed as `&v`, interpolated in an f-string, or declared in a block containing a
closure). Zero-argument `panic()` / `todo()` / `unreachable()` and constant string literals such as
`panic("reason")` keep their text in read-only data and trap without heap allocation (accepted in
`$no_alloc` functions, just like `assert(cond)` and `.expect("reason")`); only dynamic messages
such as `panic(f"...")` or an owned `string` allocate and are rejected under `$no_alloc` (`E6221`).

A refined parameter's check belongs to the caller. A `$no_panic` function that calls `get` with an
index it has proved in bounds reaches `get`'s proved entry and passes; one that has not is refused,
because the call goes through the check. The same rule applies to callbacks. A plain
`$no_panic fn(u64) -> u64` promises to handle **every** `u64`. A function requiring `n < 256`
cannot fill that slot directly, even if its body cannot fail. Pass a wrapper that handles
`n >= 256` and calls the refined function only in the proved branch.

Overflow is a failure too: integer arithmetic traps on
overflow in every build profile, so both builds accept exactly the same `$no_panic` functions.
When overflow is expected, decide what the caller should see. For example, the counter in
`examples/locked_ticket.grl` reports exhaustion instead of wrapping to zero:

```grl
$no_alloc $no_panic fn reserve(last: &mut u64) -> Limit!u64 {
    n := last.*;
    if n == u64::MAX { return Limit::Full; }
    next := n + 1;
    last.* = next;
    next
}
```

The early return leaves `n < u64::MAX`. That proves `n + 1` safe, **not** `n + 2`.
A write to `n` would also invalidate the proof. With a variable step, `n.checked_add(step)`
returns `None` on overflow. Use `wrap_add` only for a counter that should roll over.

An effect claim crosses a module boundary through the interface file: each claimed function has an
`effects` row, so a caller is checked against the row and not against the body. The facts are
recorded as each statement is emitted, not read back out of the assembly, so a check the prover
removed is not in the graph at all - that is what makes `$no_panic` exactly as strong as the prover.

Indirect calls in user code (a function value, a `dyn` method) are unknown and refused under both
attributes. The compiler's own dispatch is followed instead: a record's or a vector's drop helper
calls the field's or the element's helper directly, and a `dyn` value's drop is resolved through the
vtable to the drop helper of every concrete type that vtable can hold, because the compiler built
that vtable itself.

A claim also bounds the function's callable parameters, both calling them and dropping them. In
`$no_alloc fn apply(f: Fn(u64) -> u64)`, the parameter type becomes
`$no_alloc Fn<drop($no_alloc)>(u64) -> u64`, and a `fn(u64) -> u64` parameter becomes
`$no_alloc fn(u64) -> u64`. The call `f(1)` inside `apply` is then known not to allocate. Each
caller proves the bound for the closure or named function it passes, at the place where it names it:

```
error[E6220]: callable property `effect` is not satisfied: calling it may allocate: ...
error[E6220]: callable property `cleanup` is not satisfied: cleanup of the captured values may block: ...
```

A parameter that states its own bounds keeps them exactly. The claim adds nothing to it, and the
body is checked against what the type states. A wrapper that only drops its callback asks for
less: `$no_alloc fn discard(f: Fn<drop($no_alloc)>() -> u64)` accepts a closure that allocates when
called, as long as its cleanup does not.

Write the bounds yourself when storing a callable or passing one on:
`$no_panic Fn<drop($no_alloc $no_panic)>() -> u64`. The bounds are `$no_alloc`, `$no_panic`,
`$no_block`, `$no_suspend`, `$no_host` and `$deterministic`. An erased callable whose type states no bound
may do anything when called or dropped. A value of an unbounded type, such as `g := inc`, cannot
become bounded later; name the function where the bounded type is expected. Freeing memory is not a failure for `$no_panic`; the allocator stops only if
the heap is already corrupt.

`$no_block` claims that a function never waits: no lock that can park, no sleep, no channel receive,
no file or socket I/O, no join on unfinished work, and no C function that is not claimed
`$no_block`. Non-parking operations - `try_lock`, `try_acquire`, atomics - are fine, and
so is a check that can fail: a failure ends the frame, so what the runtime does after it is past the
promise. Allocation is not blocking (`$no_block` does not imply `$no_alloc`):

```
error: `$no_block` function `nap` can block: it calls nap -> sleep_ms -> f_host_sleep_ms -> rt_sleep_for
```

One record per emitted body means a generic is judged per instantiation. A `$no_alloc` function that
only reaches a quiet instance of a generic is accepted even when another instance of the same generic
allocates, and a claim on the generic itself is checked for every instance that is emitted - the
refusal names it:

```
error: `$no_alloc` function `fill<main::File>` performs a heap allocation: it calls fill<main::File> -> rt_push -> rt_push_slow -> rt_grow
```

### Interface effect promises and effect parameters (`<$E>`)

An interface method can state checked effect promises directly on its signature. Every `impl` of
that interface automatically inherits those promises (whether or not the `impl` repeats them), and
the compiler verifies each implementation's body against them across module (`.iface`) boundaries.
Callers using concrete receivers, generics (`T: Stage`), or trait objects (`&mut dyn Stage`,
`Box<dyn Stage>`) can then rely on those promises inside `$no_alloc` / `$no_block` / `$no_host`
code:

```grl
interface Stage {
    $no_alloc $no_block fn step(&mut self, x: u64) -> u64;
}

struct Gain { mul: u64 }

impl Stage for Gain {
    fn step(&mut self, x: u64) -> u64 { x.wrap_mul(self.mul) }
}

$E fn run_box<$E>(f: &Box<$E Fn<Owned>(u64) -> u64>, x: u64) -> u64 {
    f(x)
}

$no_alloc $no_block
fn process(s: &mut dyn Stage, f: &Box<$no_alloc $no_block Fn<Owned>(u64) -> u64>, x: u64) -> u64 {
    run_box(f, s.step(x))
}

fn main() {
    mut g := Gain { mul: 3 };
    b: Box<$no_alloc $no_block Fn<Owned>(u64) -> u64> = Box::new(|v: u64| -> u64 v.wrap_add(1));
    println(f"{process(&mut g, &b, 7)}");
}
```

When a helper forwards a callback whose effect set depends on the caller, declare an effect
parameter `<$E>` and place `$E` in front of `fn` (or an interface method) and the callback type:
`$E fn run_box<$E>(f: &Box<$E Fn<Owned>(u64) -> u64>, x: u64) -> u64`. Calling `run_box` from a
`$no_alloc` function binds `$E = $no_alloc`, checking both `run_box`'s own body and the passed
callable against `$no_alloc` (and requiring `drop($E)` if `run_box` itself drops the boxed closure).
