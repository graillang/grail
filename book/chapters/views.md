# Views and slices

`&owner` creates a readonly view over a byte sequence, and `&[u8]` is the parameter type for such a
view; `&[T]` is the same for any element type. The view has a descriptor but does not own the underlying byte buffer; it retains a checked
relationship to its owner. `view[start..end]` uses a half-open range: start is included and end is
excluded.

`owner[index]` reads a byte directly from a byte vector, array or view; indexing borrows its source
readonly for the access. Text has no integer subscript (`s[0]` is refused): read a byte with
`s.bytes()[i]`, iterate characters with `s.chars()`, or slice with `s[a..e]`.
`owner[start..end]` creates a readonly borrowed view. Omitted bounds default to zero and the source
length: `owner[..end]`, `owner[start..]`, and `owner[..]`. `..` is the one range spelling, the same as
in a loop header (`for i in a..b`). Bounds and operands are evaluated once, left to right.

{{example:views}}

The slice contains only the middle byte. Bounds are checked at runtime. Slices and views do not make
their source immortal: their existence constrains when the owner may move, grow or end.

Readonly view derivation can copy a descriptor while retaining its provenance. That is different
from copying an owning buffer, and different from duplicating an exclusive view. An owned `string` or
`[]u8` argument is adjusted to a `&[u8]` parameter when the expected type is already known, and a
string literal passes as either `&str` or `&string` (including a generic `&K` instantiated with
`K = string`, e.g. `greet("hi")` or `tree.get("hi")`, alongside `&s` for an owned `string`);
every other position writes `&` explicitly.

**Try it:** slice `[0..3]` instead, then return the first byte. Do not read index 3 from that view.

## Ranges that carry their slice

`s[a..e]`, `s[a..]`, `s[..e]` and `s[..]` slice vectors, views, strings and fixed arrays alike. The
older colon spelling (`s[a:e]`) is refused with the replacement, and `grail fmt` rewrites it.

A range that travels - to a helper, into a comparison, across a boundary - is a `span`:

```grl
use span;
fn opens_with<b, c>(r: span::Span<c>, w: &b [u8]) -> bool {
    r.same_as(w)
}
fn main() {
    stored := []u8[1, 2, 3, 4];
    name := []u8[2, 3];
    r := span::span_of(&stored, 1, 3); // the range, and the slice it was made from
    assert(r.len() == 2);
    assert(r.same_as(&name));
    assert(opens_with(r, &name));
    over := span::span_of(&stored, 2, 9); // empty: stored has no bytes 2..9
    assert(over.len() == 0);
}
```

The span holds the view it was made from, so its bytes come out of that view and nowhere else: a
range its slice does not have (out of bounds, such as `2..9` on four bytes, or reversed, `3..1`) makes
an empty span with `len() == 0`, and a range from another sequence cannot index this one - `s[r]` is
a compile error, because the span already knows its slice. That is the difference from a bare pair of
indices: a pair can be assembled from two different slices, and a span cannot.

## Slices of any vector

`v[a..b]` works on every vector, not just bytes. A function that takes `&[f32]` reads part of a vector
without copying it, and one that takes `&mut [f32]` changes exactly the elements it was given:

{{example:slices}}

A slice cannot change length, cannot outlive its vector, and while it lives the vector cannot grow or
be written elsewhere; an exclusive slice excludes every other access. These checks happen at compile
time, so passing `&mut samples[2..]` cannot alias a live reader the way a raw pointer and length could.
A slice compares with `==` against any vector or slice of the same element type. A mutable slice
`&mut [T]` supports in-place `swap(i, j)` and `reverse()` for any element type `T`, including
generic `T`.
A shared slice passed on by name stays usable, as a `&[T]` is copied in Rust: `total(rooms) +
biggest(rooms)` lends the same elements twice. Through a `&mut []T`, several element reads may be
live at once (`a := v[i]; b := v[j];`); a write waits until they end.

## Exclusive views and reborrowing

`&mut data` grants exclusive access. `writer[index] = byte` writes through it. A readonly child can temporarily suspend its exclusive parent; the parent's
access resumes after the child's last use.

{{example:mutable-views}}

This is a reborrow, not an independent second exclusive permission. You cannot write through
`writer` while its readonly child is still used later. Nor can you create unrelated mutable views of
the same live storage and treat them as disjoint.

Mutable access is never implicit. A function that changes bytes takes `&mut [u8]`, and every caller
writes `&mut`:

```grl
fn fill(data: &mut [u8], value: u8) {
    for i in data.len() {
        data[i] = value;
    }
}
fill(&mut data, 9);
```

**Try it:** move the assertion using `reader` below the write. The compiler should reject it.
