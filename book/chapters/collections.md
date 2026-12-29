# Collections

`[K: V]` is the map type. A literal is `[key: value, ...]`, and `[:]` is the empty literal when the
context already fixes the key and value types. `[string: u64]()` creates a randomly seeded map, and
`[string: u64]::with_seed(seed0, seed1)` fixes its seeds. The map keeps the order keys were first
inserted until a removal (which moves the last entry into the hole), and its operations are
methods: `len`, `contains`, `get`, `get_mut`, `insert`, `remove`
and `entry`. The colon is what makes it a map: `["a": 1]` is a map and `[1, 2]` is a vector.

{{example:collections}}

`map[key]` is a required-key place. Reading it aborts when the key is missing; `map[key] = value`
inserts or replaces (upsert); `map[key] += value` updates an existing key and aborts like any
missing read, so it is not an insert. The key expression is evaluated before the assigned value and
exactly once. Assignment needs a mutable map, and indexed assignment updates a named map, a field path such as
`holder.values["a"] = 1`, or a nested map target such as `m["a"]["b"] = 2` (and `m["a"]["b"] += 1`);
a temporary receiver is rejected (`get_map()["a"] = 2` is a parse error in this build, not an
assignment). `&map[key]` and `&mut map[key]` refer to the stored slot.

Lookups that can miss use `contains` for presence and the optional forms `get`, `get_mut` and
`entry`. They borrow the key — and `contains`, `get`, `get_mut`, `remove`, and `map[key]` also
accept borrowed forms via `hashmap::BorrowedKey` (`&str` for `string` keys, `&[u8]` for `[]u8`
keys, and `&[T]` for `[]T` keys) without allocating — while `insert` takes ownership and returns
the previous value as `V?`. A custom key type needs `ops::Eq` and `hash::Hash`, imported with
`use ops::Eq;` and `use hash::Hash;` (or `$derive(Eq, Hash)` on a record or enum whose fields
implement them; `f32`/`f64` fields are refused, so wrap floats in `hash::CanonicalF32` or
`hash::CanonicalF64`).
`entry` returns `hashmap::MapEntry<a, K, V>`. `Occupied(entry)` has `key()`, `get()`, `get_mut()`,
`into_mut()` and `insert(value)`, which replaces the value and returns the old one; `Vacant(entry)`
has `key()`, `into_key()` and `insert(value)`. `MapEntry` itself has `or_insert(value)`,
`or_insert_with(f)`, `or_default()`, `and_modify(f)`, `key()`, `is_occupied()`/`is_vacant()`,
`get()`, `get_mut()` and `into_mut()`; the insert forms add the key only when it is absent and
answer `&mut V`. Insert directly with `map[key] = value`, update an existing entry through
`get_mut()` or `and_modify`, and move a non-copyable value out with `remove`, which returns `V?`.

Key borrows use `&key`; explicit mutable map arguments use `&mut map`.

`for key, value in &map` visits every stored pair in insertion order, and `for key, value in
&mut map` visits the same pairs with writable values. Both hold one reference to the map for the
length of the loop: the body cannot insert or remove (that needs the map exclusively), and only the
`&mut` form can write, so a shared loop cannot change a value. `key` is a `&K` either way; `value` is
a `&V` or a `&mut V`. `for key, value in map` (or `map.into_iter()`) consumes the map in insertion
order, moving each owned `(K, V)` pair out and dropping any unvisited entries on early exit. The
borrowed loops count positions, which is what `len`, `key_at`,
`value_at` and `entry_at` expose, so
`for i in map.len() { key := map.key_at(i); value := map.value_at(i); ... }` is the same loop written
out.

{{example:map-iteration}}

`v.sort()` sorts any vector whose element type implements the `Ord` interface, imported here with
`use order::Ord;`; numbers and text already do, and here `Score` sorts by points, highest first.

`[]T::with_capacity(n)` starts empty with room for at least `n` elements. `v.capacity()`
counts elements, not bytes. `v.reserve(n)` makes room for `n` **additional** elements;
the heap may round up. It can relocate storage, so finish any borrows first.

`try_reserve(n)` returns `vecs::AllocError!()` (import `vecs` only when naming `vecs::AllocError` or `vecs::Full`) and leaves the old
vector intact on failure. `push_within(item)` never grows the buffer. It returns
`vecs::Full<T>!()` with the original `value` in the error when there is no room. For
example, `v.push_within(item).expect("reserved capacity")` insists the capacity you set aside is enough.

`mem::FixedVec<T, N>` holds up to `N` values inline, with no heap block. `push` returns
`vecs::Full<T>!()` with the value when all `N` slots are full, and `pop` returns `T?`. Only the
first `len()` slots are initialized. `v.as_slice()` and `v.as_mut_slice()` are those values as a slice,
for indexing, loops and every slice method. `clear` and dropping release them, last first.

`mem::FixedString<N>` holds up to `N` bytes of text the same way. `push_str` adds all of its argument or,
when it does not fit, nothing (`mem::NoRoom!()`), and `s.as_str()` is the text. Both types work in
`$no_alloc` functions:

```grl
$no_alloc fn label(out: &mut mem::FixedString<32>) -> mem::NoRoom!() {
    out.push_str("track ")?;
    out.push_str("one")
}
```

The compiler and `core` provide basic vector operations, including `get`, `first` and `last`.
Standard methods on built-in types — sorting (`sort`, `binary_search`), iteration (`iter`, `into_iter`),
and text operations (`split`, `trim`, `join`) — resolve automatically from the receiver type with no `use`
required. Import a library only to name its types, constants, or free functions, or for the explicit
exceptions `pool`, `sha256`, and `xxhash`.

The lazy chain and consumer names are the `Iterator` family: `v.iter()` borrows `v` and yields `&T`,
`v.into_iter()` moves each element out as `T`, and `map`, `filter`, `filter_map`, `flat_map`, `fold`,
`reduce`, `for_each`, `any`, `all`, `count`, `find` and `position` come from `iter::Iterator`
(see Iteration). The bulk operations in `vecs` include `sort`,
`sort_by`, `sort_by_key`, `is_sorted`, `min`, `max`, `min_by_key`, `max_by_key`, `binary_search`,
`insert_sorted`, `dedup` and, on a `[]u64`, `sum` - plus the built-in `push`, `pop`, `len`, `insert`,
`remove`, `swap`, `reverse`, `truncate`, `split_off`, `clear`, `contains` and `is_empty`. `dedup` consumes the
vector and returns a new one, so bind it back (`v = v.dedup()`) and do not use `v` afterwards;
`sort`, `sort_by`, `sort_by_key`, `insert_sorted` and `split_off` borrow it mutably (`split_off(at)` truncates `v` to `at` and returns the moved tail as `[]T`), and the rest borrow it. Nothing aborts where
`None` can answer: `get`, `first`, `last`, `min`, `max`, `min_by_key`, `max_by_key` and
`binary_search` all answer `None` on an empty vector or a miss, as do the iterator consumers
`find`, `position` and `reduce`.

These asymmetries are deliberate rather than gaps, because the language's element rules are what
they are:

- `[]u8` is byte text, a type of its own, and *not* a `[]T`: `bytes` has the byte operations
  (`push_char`, `find_byte`, the `load_`/`store_` helpers, the text methods, `copy_back`), and it
  also uses the generic slice methods (`chunks`, `windows`, `iter`) like any other vector.
- `chunks` and `windows` work on a slice of any element type, records included, handing out
  borrowed `&[T]` runs of the same vector; while such a run lives, the vector cannot be grown or
  mutated.
- duplicating a vector of arbitrary elements requires `T: clone::Clone` (or `$derive(Clone)` on
  your type); when `T` implements `Clone`, `v.clone()` or `v.to_vec()` duplicates the vector, and
  otherwise copy the elements yourself into a new vector.

Vectors of numbers print directly, like Rust's `{:?}`.

**Try it:** sort `scores` from lowest to highest by flipping the comparison in `less`.

## Ordered maps

`btree::BTreeMap<K, V>` is the map whose order is its keys': a B-tree keyed by the `order::Ord`
interface, so any key with an implementation (the numbers, `string`, `[]u8`, or a record of yours)
works, and nothing needs a hash. `btree::BTreeMap::new()` makes an empty one.

```grl
use btree;
use order;

fn main() {
    mut pages := btree::BTreeMap<string, u64>::new();
    pages.insert("beta".to_string(), 2);
    pages.insert("alpha".to_string(), 1);
    pages.insert("gamma".to_string(), 3);
    for pair in pages.iter() { // key order: alpha, beta, gamma
        println(f"{pair.0} {pair.1}");
    }
    lo := "b".to_string();
    hi := "g".to_string();
    for pair in pages.range(&lo, &hi) { // b <= key < g
        println(f"{pair.0}");
    }
    if Some(first) := pages.first() { // the smallest key
        println(f"{first.0}");
    }
    if Some(last) := pages.last() { // the largest
        println(f"{last.0}");
    }
}
```

`iter()` walks every pair smallest key first, and `range(lo, hi)` walks the pairs with `lo <= key <
hi`; both hand out `(&K, &V)`, so a pair is read through references (`pair.0`, `pair.1`) exactly as
a `&map` loop hands them out. A walk borrows the map for as long as it lives, so the body cannot
insert or remove. `len`, `is_empty`, `contains_key`, `get` and `get_mut` are `[K: V]`'s, and `insert`
is the upsert: it replaces the value for an equal key and returns the old one, while `get_or_insert`
places a value only when the key is absent and answers the stored one either way. `remove` answers
`V?`, `first` and `last` answer `(&K, &V)?`, and `clear` empties the map.

Every operation is O(log n) in node visits (each a binary search over at most seven keys), a walk is
O(1) a pair, and `range` costs O(log n) to start. Deletion keeps the tree balanced by lending a key
from a sibling or merging two nodes, and a merged node goes on a free list that the next split reuses,
so growing and shrinking a map repeatedly does not keep allocating: `nodes_used()` reports the node
slots the tree holds, and `shrink()` rebuilds it when a burst of removals has left the arena larger
than the pairs need. Memory is a vector of nodes, `(max 7 keys + 8 children)` each; a lookup allocates
nothing.

**Try it:** insert the pages in the opposite order and check that the walk prints the same lines.

## Flag sets and scratch memory

`bitset::BitSet<E>` is a set of the variants of a fieldless typed enum, held in one machine word:
`.set(.Flag)`, `.clear(.Flag)` and `.has(.Flag)` work on one flag, and `|`, `&` and `~` combine
whole sets. `BitSet::empty()` starts with none.

`bump::Region::new(bytes)` reserves one thread-affine block, rounded up to whole words.
`.alloc(v)` lends a mutable reference; `.alloc_slice(n, init)` makes a `bump::RegionSlice<a, T>`
of `n` clones of `init` (`.alloc_slice_with(n, f)` fills slot `i` with `f(i)`, and
`.alloc_slice_copy(src)` copies a slice). A `RegionSlice` is not indexable with `[]`: read it
through `as_slice()` / `as_mut_slice()`, or use `get(i)` / `get_mut(i)`, `first()`, `last()`,
`len()` and `is_empty()`. The `try_` forms return `None` when full. A `Plain` bound requires owned,
drop-free inline data, such as integers and records of numbers. Values occupy whole words
without boxes or a drop log. For owners such as vectors, use `arena::Pool<T>` instead.

A `mark()` captures a boundary. `rewind(mark)` frees everything allocated since then and
returns `true`. A foreign or stale mark returns `false` without changing the cursor. Both a
successful rewind and `reset()` invalidate **all** previous marks, even if the same offset is
later reused. Both require exclusive access, so references cannot survive them.

{{example:bitsets-and-bump}}

## Slices

`v[a..b]` borrows elements `a` up to (not including) `b` of a vector as a slice, `&[T]`; `&mut v[a..b]`
borrows them exclusively as `&mut [T]`. Either bound may be left out (`v[2..]`, `v[..n]`, `v[..]`), and
both are checked. Use `s.get(i)` if the element might be absent. Like `s.first()` and
`s.last()`, it returns `Some(&element)` or `None` without allocating or panicking, on a slice
or a vector. A slice has `len()`, indexing (`s[i]`, and `s[i] = x` through `&mut [T]`), `for x in s`
loops, sub-slicing, `.to_vec()` into a new vector, `s.swap(i, j)` / `s.reverse()` on `&mut [T]`,
and `f"{...}"` formatting; it cannot change length. `for x in s` borrows each element, as `for x in &v`
does over a vector: `x` is a `&T` from a `&[T]` and a `&mut T` from a `&mut [T]`, so arithmetic
reads `x.*` and `x.* += 1` writes the element. While a slice lives, its vector cannot grow or be written
elsewhere, and a slice cannot outlive its vector. Functions take slices to work on any part of a
vector: `fn total(s: &[f32]) -> f32` sums all of `v` with `total(&v)` or part of it with
`total(v[1..4])`. `&[u8]` is the byte view (see Views).

