# Iteration

`for x in v` walks a vector, `for k, v in &m` (or consuming `for k, v in m`) a map, and `for i in 0..n` a range. Any other type
becomes iterable by having one method: `fn next(&mut self) -> T?`. `for x in it` calls `next`
until it returns `None`, binding each `Some` value to `x`. Borrowing a map yields references
(`value` is `&u64`, so arithmetic needs `value.*`); consuming it yields the values.

{{example:iterators}}

`for x in it` takes the iterator; `for x in &mut it` only lends it to the loop, so a loop that
breaks early leaves the rest for later. `for x in &it` is refused, because `next` has to advance
the iterator. An iterator that holds a reference, like `Items<a>`, keeps its vector borrowed for as
long as it lives, so pushing to `prices` inside the loop is a borrow error, exactly as it is in
Rust. Lending works for either kind: `for x in &mut it` twice resumes where the first loop
stopped, whether the iterator owns its state, like `Countdown`, or borrows a collection, like
`Items`.

For a concrete type, the `for` protocol accepts either an inherent `next(&mut self) -> T?` method or
an implementation of the `iter::Iterator` interface (`type Item; fn next(&mut self) -> Self::Item?`).
A plain `for` over a vector is unaffected and compiles to the same counted loop as before.

An element that is a tuple can be opened in the header: `for (i, x) in it.enumerate()` binds
both halves, and `for (_, value) in indexed` skips one. The pattern has to name exactly as many
fields as the element has; a non-tuple element is refused naming its type, and an owned field such
as a `[]u8` moves out of the element, whose record is then freed.

## Adapters

Each adapter wraps its source and pulls items only as needed:

{{example:iterator-adapters}}

`(lo..hi)` and `(lo..=hi)` count over any integer type (`u8`..`u64`, `i8`..`i64`, including negative
bounds such as `(-2..3)` and overflow-safe `MIN..=MAX` ranges), `v.into_iter()` moves the elements
out of a vector, and `map`, `filter`, `take`, `enumerate` and `zip` wrap one iterator in another;
`collect` pulls everything into a vector. A range value is a concrete `iter` range struct (`iter::Range`
for `u64`, `iter::RangeI32` for `i32`, etc.), not a boxed closure. Any adapter chain can sit in a `for`.
`iter::Iterator` supplies the adapters and consumers. Implement this interface for your type
by defining `Item` and `next`. You can then pass it to generic code taking `I: iter::Iterator`;
there, consume it with methods (`it.fold(0, |a, x| a + x)`, `it.count()`, `it.map(...).collect()`, or
`it.next()` on a mutable binding) rather than a `for` loop - `for x in it` over a generic
`I: iter::Iterator` parameter is not supported yet and fails with a type mismatch. A chain reads left to right:
`v.into_iter().filter(|x| x > 1).map(|x| x * 2).collect()`. Like `collect()`, `count()` and
`fold(init, f)` consume the iterator.
The closures passed to adapters are `FnMut`, so they may update what they capture: `|x| { seen += 1; x * 2 }`
counts into the caller's `seen`.

`v.iter()` is a method of every vector and slice (`&[T]`), available without an import. It yields references into the collection, as Rust's `iter()` does. `v`
is only borrowed, so it is still usable afterwards, and it stays borrowed while the chain or any
item from it is in use (pushing to `v` meanwhile is refused). Each adapter has a
concrete type of its own, so `v.iter().filter(..).map(..).fold(..)` can run as one loop over
the vector with direct calls to the callbacks. `filter` over reference items hands its predicate a reference to each item,
as Rust does, so it takes `&&T`: comparisons and arithmetic read through both by themselves
(`filter(|x| x > 4)`, `filter(|x| x % 2 == 1)`); `x.*.*` (or the inner reference copied out,
`r := x.*`) also works. `collect` after it is a vector of references, and after a `map` to values a
vector of values:

```grl
for x in v.iter().filter(|x| x % 2 == 1) {
    total = total + x.*;
}
doubled := v.iter().filter(|x| x > 4).map(|x| x.* * 2).collect();
```

`v.into_iter()` is the consuming form: it moves the elements out, and `v` is gone. The consuming iterator, `IntoIter<T>`, takes ownership of the buffer in
constant time (`$no_alloc`) with a `[head..tail]` cursor, so starting iteration does no upfront
work. Breaking early drops the remaining unconsumed items cleanly.
A chain like `v.into_iter().map(|n| n * 2).fold(0, |a, n| a + n)` needs no heap allocation.

`rev()` changes direction over the remaining items in constant time without allocating on ranges,
borrowed slices, and `IntoIter`. Generic code can ask for `I: iter::Iterator + iter::Reversible`
(consume `.rev()` there with `.collect()` or `.fold()`; `for` over the generic reversed chain hits
the same generic-`for` limitation).

- To call `f` from the end, write `v.iter().rev().map(f)`. Taking just one item reads
  only the last element and calls `f` once.
- To call `f` forwards and reverse its **results**, write
  `v.iter().map(f).collect().into_iter().rev()`. The explicit `collect()` buffers every
  result, so the source must be finite. `map(f).rev()` is rejected rather than choosing
  an order or silently allocating.

`sum()` and `product()` work on iterators of `u64`, `i64`, `f32` and `f64`, even after a
chain of adapters: `(1..=3).map(|x| x * x).sum()` is `14`. These are methods of
`iter::Totals<N>`; they fold from zero and one respectively.

## When you need one iterator type

A range and a filtered range have different types. If a field or return value must hold either,
use `.erased()` to move the iterator into a boxed step function:

```grl
use iter;

fn numbers(evens: bool) -> iter::Iter<u64> {
    if evens { return (1..10).filter(|n| n.* % 2 == 0).erased(); }
    (1..10).erased()
}

fn main() { println(f"{numbers(true).take(2).sum()}"); } // 6
```

`erased()` allocates without pulling an item. The captured iterator state and the step
function can require separate allocations. Each `next()` on `iter::Iter<T>` calls that step
function indirectly. `take(2)` still builds a concrete `iter::Take<iter::Iter<u64>>`, not
another box. The same holds for `map`, `filter`, `filter_map`, `skip` and `enumerate`.
If you need an `Iter` again, call `.erased()` **after** the last adapter. If you already have a
step function instead of an iterator, `iter::from_fn` boxes it directly. The step function is
`FnMut<Owned>() -> T?`; inside a function it usually needs a capture list, for example
`iter::from_fn([copy k] || { k += 1; if k <= 3 { Some(k) } else { None } })` yields `1`, `2`, `3`
when `k` starts at `0`.

Erasing the type does not end a borrow. In
`v.iter().map(|x| x.* * 2).erased()` the items are numbers, but the step function still reads
`v`. You cannot return that iterator from a function that owns `v`, or push to `v` while the
iterator is live. To keep the numbers alone, collect them into a vector. Collecting references
instead keeps the source borrowed.
