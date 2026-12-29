# Records, fields and vectors

Records are declared with `struct` and have named, explicitly typed fields. A field is private to
its module unless it is marked `pub` (`pub struct Point { pub x: f32, secret: u64 }`). Records move
by default. To let callers reuse a value after passing it by value, write, for example,
`$copy struct Point { x: f32, y: f32 }`. Every field must be `Copy` and the record cannot
implement `Drop`. A record literal can use field punning: when a variable
already has the field's name, write `Message { body, label }` instead of repeating
`body: body, label: label`. Moving one owned field does not move its siblings; the remaining fields
are still released when the record ends. Records can also be destructured into local bindings:
shorthand `{ x, y } := rec;` binds only the listed fields (omitting the rest, with optional
`, ..`), whereas a typed pattern `Rec { x, y } := rec;` or `match` arm `Rec { x, y } => ...`
requires every field unless ended with `, ..`.

{{example:records}}

A record is held as its words wherever it is held: in the function's frame, inline in the record
that contains it, and back to back in a vector (`[]Person` stores each `Person`'s words in its
buffer). Only what a record owns - its strings, vectors and other heap data - is on the heap, never
the record itself, whether or not it owns anything or implements `Drop`. When a record ends, its
fields are dropped in place, in declaration order, after its own `drop` if it has one; a vector
drops its elements in index order. Moving a field out leaves that field empty, so only the rest is
dropped. An enum can store a record inline, including in `T?`. Recursive structs and enums need heap
indirection: a vector field such as `children: []Node<K, V>` already provides that heap
indirection directly (no `Box` is needed for child vectors), while a single direct recursive child
uses `Box<Node>`. An owned interface object (`Box<dyn I>`) stores the record in its heap cell. A borrowed
object (`&dyn I`) only points to the record and does not box it.

`[10, 20, 30]` is a vector: the first element fixes the element type, and every other element is
checked against it. Where the context already names a vector type - a typed binding, a parameter, a
field, a return type, an enclosing literal - the literal takes that type instead, so
`b: []u8 = [104, 105]` is bytes and `rows: [][]u64 = [[1], []]` needs no type inside. The type can
also lead the literal: `[]T()` creates an empty vector (or `[]` when the element type is known from context), `[]u64[10, 20, 30]` initializes one, and
`[]f32[0.0; n]` (or `[0.0; n]`) makes `n` copies of a plain value in one allocation. A bare `[]` names
no element, so it is accepted only where a vector type is expected. A `[` that follows an expression
is still indexing: `v[0]`, `f()[0]`. Owned elements (strings, vectors, records
that own data) cannot be repeated, since each copy would share one owner; build those with `push`.
The vector (and slice) methods and their results:

| Call | Result | Meaning |
|---|---|---|
| `v.len() -> u64`, `v.is_empty() -> bool` | counts | number of elements |
| `v.push(x)` | nothing | append one element (may reallocate) |
| `v.pop() -> T?` | `Some(x)` or `None` | remove the last element |
| `v.insert(i, x)` | nothing | insert before index `i` (`i <= len`, else traps) |
| `v.remove(i) -> T` | the removed element | remove at index `i` (`i < len`, else traps) |
| `v.get(i) -> (&T)?`, `v.first()`, `v.last()` | option of a reference | `None` when out of range |
| `v.get_mut(i) -> (&mut T)?` | option of an exclusive reference | for in-place writes |
| `v.swap(i, j)`, `v.reverse()` | nothing | in place |
| `v.clear()`, `v.truncate(n)` | nothing | shorten; `clear` drops all |
| `v.split_off(at) -> []T` | new vector of elements from `at..` | truncates `v` to `at` and moves the tail out (`at <= len`, else traps) |
| `v.contains(x) -> bool`, `v.sort()`, `v.binary_search(x) -> (u64)?` | | search / order (needs `Ord`) |
| `v.append(other)` | nothing | append all of another slice or vector (`v.append(&buf[..n])`) |

`values.push(value)` consumes an element, and `values.pop()` takes the last one off as an option:
`Some(element)`, or `None` when the vector is empty, so `while Some(x) := values.pop() { ... }`
empties it and `if Some(x) := values.pop()` handles both cases. `values.pop().expect("reason")`
insists there is one, and fails the task with the reason when there is not. A vector's buffer
of 512 bytes or more starts on a 64-byte boundary (a cache line, and enough for any SIMD load); a
smaller one starts on a 16-byte boundary.

{{example:vectors}}

`values[i]` copies a numeric element. `&values[i]` borrows any element readonly and `&mut values[i]`
exclusively, whatever its size (a byte of `[]u8` or a 4-byte `f32` included). Non-numeric indexed
values stay borrowed rather than moving owned elements out of the vector. `slot.*` copies a numeric
referent. After the reference's last use, growth may reallocate the vector.

Any unsigned integer (`u8`, `u16`, `u32`, `u64`) can index a vector, slice, fixed array, or byte view,
and bound a slice or range (`v[i]`, `s[lo..hi]`); signed integers are still rejected. Converting a value
to the type it already has (e.g. `x.u64()` on a `u64`) emits `warning[W0007]`.

An index followed by a field or another index is a *place*, not a copy of the element:
`data[b].gets[j]` evaluates and checks `b`, then `j`, once each and left to right, and loads only the
`u64` at the end, however large the record `data[b]` is. The element stays borrowed (shared) until
that final value is read. A number or another Copy value at the end of the path is copied there and
the loan ends with the read, so `show(data[0].pos, bump(&mut data))` passes the old `pos`. A part
that moves - an array of move-only records, a vector - is not taken out of the element: copy it
(`data[0].gets.clone()`) or borrow it (`&data[0].gets`).

Because the base is held while an index is evaluated, an index that changes what it indexes is a
borrow conflict, for vectors, slices, arrays, slice bounds, assignment targets and `ops::Index`
types alike: `v[f(&mut v)]` and `data[0].gets[reset(&mut data)]` are refused. An index or slice
bound that only reads its base is fine for reads and for `&mut` slices/indexes of a binding
(`v[v.len() - 1]`, `&mut buf[..buf.len()]`). When a bound mutates the base — or reads through a
field path already borrowed mutably (`&mut s.buf[..s.buf.len()]`) — bind the index or bound first:
`i := f(&mut v); v[i]` or `n := s.buf.len(); &mut s.buf[..n]`.

`values[i] = value` replaces an element (the old one is dropped) and `values[i] += 1` updates a
numeric one; both work through field paths such as `grid.cells[i] = 0`. The right-hand side is
evaluated first, so `values[i] = values[i - 1] * 2` is fine. Assignment works on any place built from
indexes and fields: `grid[y][x] = 0`, `world.items[i].hp -= 1` and `rows[i].cells[j] += 1` borrow
each step mutably for the statement, and a mutating method call such as `rows[i].push(x)` or
`world.items[i].tags.clear()` does the same. On byte buffers, `buf[i] = b` stores a
byte and stops the program if the value does not fit.

Unwrapping an empty `pop()` with `.expect(...)`, calling `remove(i)` or `insert(i, x)` out of
range, or indexing out of bounds stops the program with a message that says what went wrong and
where, as Rust's panics do (`v.pop()` by itself returns `None` when the vector is empty):

```
error: index 7 out of bounds for length 3
 --> src/main.grl:2:12
 = called from src/main.grl:9:5
 = called from src/main.grl:14:5
```

Each `= called from` line is the next frame up, named by the statement that called it: a backtrace,
up to 32 frames. The locations come from a table of statement positions the compiler emits for native
Linux builds of every target (x86-64, AArch64 and RISC-V). Windows, macOS, `--debug`, `--split`,
`--no-error-sites` and the LLVM backend carry no table, so what they print for a failed check names
no place.

The same goes for division by zero, `expect` on `None`, and integer overflow. Vectors of owners drop their
remaining elements; callers own popped elements. `==` compares vectors of numbers element by element.
`for value in values` moves owned elements out of the vector and consumes it; plain values such as numbers are copied, so a numeric vector stays usable. `for value in &values` borrows the elements either way (see [Branches and loops](control-flow.html)).
Any vector can be sliced (see [Views and slices](views.html)).

**Try it:** use `[][]u8`, push `[]u8`, and inspect the popped buffer's length.

## Filling the rest of a record

`Foo { x: 1, .. }` fills omitted fields only from their declared defaults. A field without
a default must be supplied; `..` never invents zero or calls `Default`. A declared default also
applies without `..`. Either way, the caller must be allowed to set every field. A private
default does not make a public constructor; expose a factory function instead.

```grl
struct Config { width: u32, height: u32 = 0, scale: f32 = 0.0, label: string = "".to_string() }
cfg := Config { width: 1920, .. }; // height 0, scale 0.0, label ""
```

## New types over old ones: `distinct`

`distinct EntityId = u32;` declares a new type with `u32`'s size, layout and ABI but its own
identity, so an `EntityId` cannot be passed where a `u32` - or another id type - is expected.
`EntityId(raw)` makes one, `.u32()` gets the number back, and `impl EntityId { ... }` gives it
methods. It moves unless declared `$copy distinct EntityId = u32;`.

{{example:newtypes}}

## A copy with some fields changed

`Type { field: value, ..base }` is a new record of `Type`: the fields written take the new values
and the rest are filled from `base`.

```grail
wide := Config { width: 1920, label: config.label.clone(), ..config };
tall := Config { height: 2000, scale: 2.0, ..defaults() };
```

An omitted field whose copy is the value - a number, a `bool` or a `$copy` record - is copied, and
`base` stays usable. If an omitted field owns storage (a `string`, a vector), `..base` moves the
whole `base` into the new record, so `base` cannot be used afterwards; write that field in the
braces instead (`label: config.label.clone()`) to keep `base` usable. Nothing is shared by accident.

## Fixed-size arrays

`[N]T` is `N` values of `T` back to back, with no heap allocation and no length word: the
length is part of the type. A local array lives in the function's frame, which is what a vector
in an engine's hot loop - a position, a matrix row, a small scratch buffer - wants. The layout is
C's: `[4]f32` is 16 bytes, `[4][4]f32` is 64, and `size_of`/`align_of` answer for arrays of
numbers.

{{example:arrays}}

- **Literals.** Where an array type is expected, a bracket literal is that array: `[1.0, 2.0, 3.0]`
  gives every element, `[0.0; 16]` repeats one. The count is checked while compiling. With no
  expected type, `[1, 2, 3]` is still a vector. An array starts full, so `mut a: [4]f32;` without
  a value is refused, and `N` is a positive constant.
- **Indexing.** `a[i]`, `a[i] = x`, `a[i] += x`, `&a[i]`, `&mut a[i]` and `m[i][j]` work as on a
  vector. An index the compiler can prove is below `N` - a `for i in N` loop, `for i in a.len()`, a
  refined `i: u64 requires i < N`, a literal - has no check; a literal past the end is a compile
  error. Any other index is one compare against the constant `N`, and a failure stops the program
  with `index 7 out of bounds for length 4` and where.
- **`a.len()`** is the constant `N`. `for x in &a` and `for x in &mut a` borrow each element, and
  `for x in a` consumes the array by value (including owned, boxed, result, and `$linear` elements,
  dropping unvisited elements on early `break` or `return`), compiling to a counted loop with no iterator.
- **Copying.** A fixed-size array `[N]T` is `Copy` whenever `T` is `Copy`, regardless of length
  (an enclosing struct still needs `$copy`); `a.clone()` also makes an explicit copy.
  Assigning an array, `a = b` or `r.* = b`, copies the elements into `a`'s own storage. Shared
  borrows (`&T`, `&[T]`), options of `Copy` types and `$copy` read-only views preserve
  their loans when copied. `W0002` warns on implicit array copies above 64 bytes.
- **`==`** compares element by element (floats as IEEE, so `-0.0 == 0.0`), and an array prints as
  a vector does: `[1, 2, 3]`.
- **References and slices.** A function takes an array as `&[N]T` to read it and `&mut [N]T`
  to change it; that is one word, the address of the elements, and the fastest way in. Where a
  slice is expected, `&a` is one: `&[T]`, `&mut [T]` (for `&mut a`), or `&[u8]` for a `[N]u8`, and
  `a[lo..hi]` is a sub-slice. Every slice method works on an array, and `a.copy_from(&v)` copies a
  vector or slice of exactly `N` elements in (the length is checked as it runs). A slice made from an array (`&a`, `&mut a`, `a[lo..hi]`) is stored in the stack frame as a
  `{pointer, length}` pair with no heap allocation (safe in `$no_alloc` code), while `&[N]T`
  remains a single pointer word when the length is fixed at compile time.
- **Where arrays live.** In locals, as fields of structs, tuples and generic records (inline, as a
  plain record's fields are), as `T?` options and `enum` / `E!T` variant payloads, and as the
  elements of a vector: `[][4]f32` stores its elements back to back, a C `float[n][4]`, with
  `push`, `insert`, `remove`, `pop`, `pop().expect(..)`, indexing and iteration. Elements can be any
  value type: numbers, C handles and pointers, references (`&T`, `&mut T`, `&str`, `&[T]`), records,
  owners, `Box<T>`, `Box<dyn I>`, `Box<Fn<..>>`, `$linear` types, or nested arrays.
- **C structs.** An `$c struct` field `[N]T` is an array: `d.ids[3]` and `d.ids[3] = 7`
  work in place, `&d.name` is a `&[u8]`, `d.ids = [1, 2, 3, 4]` assigns it whole, and reading the
  whole field (`ids := d.ids`) copies it, as reading an embedded C struct does.
- **By value.** A function can take and return arrays: `fn add(a: [3]f32, b: [3]f32) -> [3]f32`.
  An argument copies if its elements are `Copy`; otherwise the array moves. A returned array is written into caller-provided frame storage with no heap allocation (safe in
  `$no_alloc` code), though filling a `&mut [N]T` parameter avoids copying large arrays on hot
  inner paths. `extern "C"` functions take
  and return arrays only as pointers, as C does.
- **Owned elements.** `[3]string`, `[4][]u64`, `[2](T?)` (the parentheses are needed: `[2]T?` is an
  optional array) and arrays of records that own data hold one owner per element. Such an array
  always moves, drops its elements when it ends, replaces an element by dropping the old one, and
  reading `a[i]` borrows the element. A literal gives every element; a repeat `[x; N]` of an owner
  is refused, as for vectors.
- **Generic and computed lengths.** A value parameter or constant expression over value parameters
  can be the length: `fn sum<@n: u64>(a: &[n]f32) -> f32` is inferred from the argument (`sum(&v)`
  with `v: [3]f32` is `sum<3>`), given explicitly (`zeros<4>()`), computed (`[N * 2]u64`,
  `[N * 2 + 1]u64`, `[1 << 3]u64`, `[1; N * 2]`), or nested in a record (`struct Mat<@R: u64, @C: u64>
  { m: [R][C]f32 }` with `[[0.0; C]; R]` and multi-parameter `impl<@R: u64, @K: u64, @C: u64>
  ops::Mul<Mat<K, C>> for Mat<R, K>`). Each length is a specialisation of its own, so `n` is a
  constant inside the body.
- **Not yet.** A closure can borrow an array (`[&a] || a[3]`) but not copy or move it into its
  capture list, and an array cannot be a spawned task's transfer value yet
  (docs/design/fixed-arrays.md).
- **Large arrays** live in the frame, as in C. A frame larger than a page is touched a page at a
  time from the top as the function starts, so running out of stack is always reported as
  `stack overflow` and never steps over the guard page; a frame larger than the 8 MiB stack a task
  runs on is refused at the array that makes it so - keep such data in a vector or a static.

A fixed array's length is a positive constant: `[0]T` is refused. When a value may be empty use an
empty vector `[]T()` or pass an empty slice of type `&[T]` (an existing row gives one as `row[0..0]`, or `b""` for `&[u8]`).

A fixed array can be named and collected like any element type: `type V3 = [3]f32;` gives it a
name, and `[][3]u32` (or `[]V3`) is a vector of them - `tris.push([0, 1, 2])`, `tris[i][0]`.

## Returning several values

A function can return several values in a named record. `Stats` gives each result a clear name, and
callers access its fields with `.`. Field punning shortens the literal: `Stats { low, high,
mean: ... }` takes `low` and `high` from the variables in scope.

When the values need no names, return a tuple: `fn divmod(a: u64, b: u64) -> (u64, u64)` returns
`(a / b, a % b)`, `(q, r) := divmod(17, 5);` takes it apart, and `t.0`, `t.1` read one element. A
tuple owns its elements like a record owns its fields; `enumerate` and `zip` yield tuples.

{{example:records-patterns}}

`match` works on enums, unions, bools, integers, chars, text, tuples, slices, and records (the next
section): a name with a guard (`t if t < 0`) catches values that pass the test, `0..15` matches 0
up to but not including 15, open ranges `..0` and `10..` cover unbounded ends, `Some(n) as whole`
binds both the matched part and the enclosing value (for `Copy` or borrowed values), and `_` handles
everything else. Slice patterns (`[]`, `[only]`, `[first, ..rest]`, `[..init, last]`,
`[first, ..mid, last]`) work in `match`, `if`, `while`, and `:= else` with full length
exhaustiveness. They match a slice (`&[T]` / `&mut [T]`) or a fixed array (`[N]T`), so write `v[..]`
for a vector (`&v` is refused). On a shared slice the bound elements are copied plain values
(`first`, not `first.*`). A guard applies to the whole `|` pattern and runs at most once per arm. It can
fail, so only unguarded arms establish coverage. For example, after `true if ready => 1` you still
need cases for both `true` and `false`, or a fallback. Integer and character arms are checked
value by value: `..0 => .., 0 => .., 1.. => ..` covers `i64` and `..128 => .., 128.. => ..` covers
`u8` without `_`, and a hole is reported by value (`` `127` is not covered ``). A pattern that earlier unguarded arms already cover is
rejected. So is any arm after a catch-all, or a `_` after complete coverage. `{:>4}` right-aligns a
number in four columns and `{:.1}` prints one decimal. `mut total: i32 = 0` declares the type
explicitly; without it the literal `0` would be a `u64`.

**Try it:** add an arm `25..35 => { ... }` that returns "warm".

## Record patterns

A record can be taken apart in any pattern position (`match`, `if`, `while`, `:= else`, `for`,
local `:=`, and function parameters): `Order { items, .. }` names the fields to bind, `items: held`
renames one, and `{ items, .. }` omits the type name when the type is already known. Record fields
accept arbitrary nested patterns (`Order { count: 0, .. } => ...`, `Order { count, .. } => ...`),
so multiple record arms can distinguish cases and are checked for exhaustiveness and unreachability.
A field the pattern does not name is an error unless `..` covers the rest, and an unknown field is
reported by name.

Matching through a reference leaves the record with its owner: `match &order` binds owned fields as
shared references and `match &mut order` as exclusive ones, so the arm reads or changes them in
place. Matching the record itself moves it instead, so owned fields are bound by move and the fields
`..` leaves out are dropped with the record. Fields follow the enum payload rule: by value they
move, through `&mut` every field is borrowed exclusively, a plain one too
(`match &mut order { Order { count, .. } => { count.* += 1; } }`), and through `&` plain fields are
copied and the rest borrowed. Each field binding is its own borrow, live until its last use. A
refined field cannot be bound through `&mut`, since a write through the binding would skip its
predicate: leave it to `..` and assign it (`order.count = n`), which checks.

{{example:record-patterns}}

**Try it:** change the arm to `Order { id: number, .. }` and print `number`.
