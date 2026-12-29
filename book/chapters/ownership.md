# Ownership, borrowing and lifetimes

Owned buffers, strings, records, enums and vectors have one cleanup responsibility. Assigning
an owned value to a new binding or passing it by value moves that responsibility. There is no
implicit deep copy of a byte buffer.

{{example:moves}}

The caller gives `moved` to `consume`; the callee releases it on exit. The original name cannot
be used after its move, even though the underlying object still exists under a new owner.

{{example:moved-value}}

This is an intentional compile error. To keep data usable in two places, take a shared borrow
with `&owner` (or `owner[a..b]` for part of it),
or request an explicit clone such as `data.clone()` (or `slice.to_vec()` for a slice) when a separate buffer is really wanted.

**Try it:** repair the rejected example by printing `moved.len()` instead.

## Borrowing and last use

A shared borrow allows reads while excluding conflicting mutation, growth and movement of its
source. Use `&owner` for a shared reference, or `owner[a..b]` for a view of part of it.
The compiler can end a borrow at its last use, not only at the closing brace.

{{example:borrows}}

The reader has ended before `push`. Now compare a program where the reader is used afterward:

{{example:borrow-conflict}}

Reallocation could invalidate a live view, so the compiler rejects this ordering. Move the read
before the mutation, end the view, or create a fresh view after the mutation.

Last-use analysis respects shadows and loop backedges, but remains conservative. In particular,
opaque returned references may keep whole possible input frames borrowed rather than identifying
one exact field.

If a helper only needs one field, pass that field instead of the whole record. For example,
`head(&pair.left)` with `head` taking `&Left` lets the caller keep using `pair.right` even while a
reference returned by `head` is live. A function that accepts `&Pair` can return a reference into
either field; callers cannot assume which one its body chooses.

### Arguments that read what another argument borrows

A call's `&mut x` argument is borrowed after the call's other arguments are evaluated (Rust's
two-phase borrows), so those arguments may still read `x`:

```grl
bump(&mut c, c.pos);
c.bump(c.pos);
v.push(v.len());
```

The value read is copied before the borrow starts. Any plain path works there, including one that
computes (`bump(&mut c, c.pos + 1)`) or a call that only reads (`bump(&mut c, peek(&mut c))`). A
borrow that lives through the call is still a conflict: `take(&mut c, &c.pos)` is refused.

`mem::replace(&mut place, value)` (after `use mem;`) replaces a stored value and returns the old one:
`x := mem::replace(&mut p, v)` stores `v` in `p` and returns the old `p` without leaving `p` uninitialised.
Borrowing `p` both mutably and by value in the same call is refused.

A read through a vector element works the same way: in `bump(&mut c, c.rows[i].field)` the element
`c.rows[i]` is borrowed only until its field is read, so the call's `&mut c` starts after that loan
has ended. A value that keeps borrowing the element - a reference, a slice, a part that moves - is
still a conflict.

### Borrowing a temporary

`&expression` keeps a temporary alive until the end of the enclosing block, like a hidden
binding, so the reference can outlive its statement but never its block. For a place followed by
postfix `?`, extraction comes first: `take(&value?)` returns early on failure before it borrows the
extracted temporary, like `take(&(value?))`.

{{example:borrow-temporary}}

References work uniformly for records, vectors, scalars and byte buffers.

**Try it:** reorder the last two operations in the rejected example without changing the owner.

## Typed references and replace

`&value` refers to storage and `&mut value` grants mutable access. Mutable access is always written
explicitly: a read-only borrow never silently becomes writable. The other direction is free: a
`&mut T` passes where a function takes `&T`, as a shared reborrow for the call. Every elided input reference gets a
fresh lifetime; an elided output follows the receiver or the sole input, and otherwise names its
groups with `&a`/`&b` (see *Lifetimes describe relationships* below). Local references infer their lifetime.
Numeric references do not require a heap allocation for the referent.

{{example:references}}

`r.*` reads through a reference and `r.* = v` (or `r.* += v`) writes through a `&mut` one. Reading
copies, so it works for numbers, bools, floats and other plain values; copying an owner out of a
reference is rejected (swap it out with `mem::replace` instead), and an exclusive view cannot be copied either. Read-only
view descriptor copying retains checked provenance. `r.* = v` drops the old value.

A comparison reads through a reference to a plain value by itself: with `n: &u64`, `n > 4`,
`4 < n` and `n == m` compare the numbers when `m` is a `u64`, a `&u64` or an inferred `&&u64`
(`rr := &r`), so a predicate such as `filter(|n| n > 4)` needs no `*`. An explicitly annotated
`rr: &&u64 = &r` is not accepted in the comparison (the compiler reports `expected &&u64, found &u64`),
so leave the reference's type inferred. Arithmetic does the same, as in Rust: `n + 1`,
`map(|x| x * 2)` and `i + x` in `for (i, x) in xs.iter().enumerate()` read the number, and the result
is a plain value. This holds for integers, floats, bools and chars. Assignment through a reference
still names it: `n.* += 1`. Text compares through a reference as well; records implementing `Eq` or `Ord` also compare by value
through `&T` references, while vectors compare as values.

`mem::replace(&mut place, new_value)` (or `mem::replace(reference, new_value)`) replaces the stored value
and returns the old one instead of dropping it: use it to move an owned value out of a mutable reference. `mem::take(&mut place)` does the same and leaves the type's `Default`, such as an empty vector or map. `mem::swap(&mut a, &mut b)` exchanges two places of the
same type without copying or allocating; the two exclusive borrows must not overlap, so two
elements of one vector are swapped with `v.swap(i, j)` instead.

Any element or field can be borrowed, whatever its size: `&mut v[i]` for an `[]f32`, `[]u32`,
`[]i32` or byte vector, `for x in &mut v`, and `&mut rec.x` for a narrow field of an
`$c struct`. A reference to an 8-, 16- or 32-bit value works the same whether it points at a
local, a record field or packed vector storage.

Use a reference when the caller should keep the storage while a function reads or changes it. Use a
by-value parameter when ownership should move to the callee.

`&value` and `&mut value` work the same way for scalars, records, collections and individual
elements, including a single byte of a `[]u8` or one `f32` inside an `[]f32`.

**Try it:** print `before` and observe that `replace` returns the old value, not the replacement.

## Lifetimes describe relationships

A lifetime is an inferred relationship between references, not a list you declare on a function.
Every elided input reference gets its own fresh lifetime. `&a T` and `&a mut T` name those
relationships when one shared name is not the contract you want; `a` is bound by the signature, so
no `<a>` parameter list is needed (an explicit one is accepted). A read-only byte view is `&[u8]`;
its mutable counterpart is `&mut [u8]`.

An elided output reference uses the receiver's lifetime for a method, and otherwise the lifetime of
the sole input reference. When more than one input could flow to the result, write the relationship
out:

```grl
fn relay(value: &[u8]) -> &[u8] {
    value
} // sole input supplies the output
fn choose(left: &a [u8], right: &b [u8]) -> &a [u8] {
    left
} // two groups, one output
```

{{example:lifetimes}}

The relay can return its input view, and its caller still owns `data`. A signature cannot smuggle a
view of a local allocation out of a function:

{{example:escaping-local}}

Changing the lifetime name does not repair this error. Return the owned buffer instead, or borrow
storage supplied by the caller.

Stored references are part of a nominal type, so struct and enum declarations still name the
lifetimes they store: `struct Cursor<a> { source: &a [u8] }`. Function signatures, local bindings,
and container constructors do not have to repeat them: `fn show(c: Cursor) -> &[u8]`,
`c: Cursor = ...`, `c: Cursor<_> = ...`, `[]Cursor[...]`, `[]&str()`, and `[&str: u64]()` all
elide lifetimes under the same rules as bare references. To return a vector of references borrowed
from a container (for example an in-order traversal), name the lifetime on the receiver, the
returned vector, and any recursive accumulator:

```grl
fn in_order<a>(&a self) -> []&a K {
    mut out: []&a K = [];
    self.collect(&mut out); // fn collect<a>(&a self, out: &mut []&a K)
    out
}
```

Indexing a vector of references (`keys[i]`) borrows the slot (`&&K`), so dereference once
(`keys[0].* < keys[1].*`) when comparing or reading the stored `&K` directly (or iterate with
`for k in &keys` and read `k.*`).

A lifetime name is not a heap allocation, a target identity, or a request to extend a value's life.
Distinct mutable inputs remain distinct abstract targets even if they use one lifetime label.
Returned borrows conservatively retain compatible input origins; this is deliberately more
restrictive than guessing which projection an opaque function returned.

**Try it:** change `wrong` to return `[]u8` and move `local` out.

## Replacing values that contain borrows

References and views can live inside other values. Replacing such a value must update its
storage's retained origins, not just swap a machine word.

{{example:writeback}}

The generic function replaces a stored shared reference and returns the previous one. `&mut current`
borrows the binding's own slot, so the callee may change which vector `current` names but never writes
through the old reference. The caller retains both underlying byte owners for as long as the
corresponding values require them.
Incoming borrows cannot be shorter-lived than the contract of external storage.

Assignments, `replace`, and captured vector updates propagate guards across calls. Weak updates
can retain old guards longer than strictly necessary, and opaque local-frame writes require a
retained owner witness. Opaque external writes without a recoverable invariant contract are
rejected rather than accepted on the strength of an erased lifetime label.

The mutable argument is `&mut current`: a typed reference to the stored reference. `&first` and
`&second` are the references that are exchanged through it.

**Try it:** add `second.push(3)` before reading `current`. The live stored view should prevent it.
