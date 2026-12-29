# Bytes and text

`[]u8` is the owned growable byte-vector type: `[]u8()` creates an empty one (or `[]` when the type is known from context), `[]u8[10, 20, 30]` initializes one directly,
and `[]u8[0; n]` makes `n` copies of one byte (a value above 255 is a compile-time range error,
E0015).
`data.push(byte)` appends a byte, `data.pop()` takes the last byte off as an option (`data.pop().expect("reason")` when there must be one), and `data.len()` reports its
length. Read an individual byte with `data[index]`.

{{example:bytes}}

`&data` is a readonly byte view and `&mut data` is an exclusive one. A quoted literal `"hello"` is a
`&str`: valid UTF-8 stored in the program, borrowed for the whole run (`&static str`), and never an
allocation: binding it (`s := "abc"`), calling a method on it (`"abc".len()`) or passing it as a
`&str` copies nothing. Where the declared type asks for an owned `string` — `name: string = "x"`, a
`string` parameter, a `-> string` return or a `[]string[...]` element — the literal is copied into one,
which the type makes visible (and `$no_alloc` refuses). `b"hello"` is the same bytes as a `&[u8]`. An owned, growable `string` is made on purpose:
`"hello".to_string()`, `"".to_string()`, or a format string `f"id={id}"`, which interpolates the
expressions in braces (`{{` and `}}` are literal braces). Inside `print(f"...")` and
`println(f"...")`, literal text and integer/`bool`/`char`/`&str` holes stream directly without
allocating on the heap (accepted in `$no_alloc` code; floats and precision specifiers like `:.4`
still allocate). Borrowing a `string` gives a `&str` in text positions (while in a generic container instantiated
with `K = string`, a `&K` parameter has type `&string`, accepting both `&s` and a literal `"hi"`), and
`.bytes()` views either as `&[u8]`. A `string` is text, not a byte buffer: `mut s := "x".to_string()`
makes the binding reassignable and appendable, not the bytes writable, as in Rust. Copy it to edit bytes — `mut b: []u8 = s.bytes().to_vec()` — and write through the vector. `.to_string()` converts borrowed text into an owned `string`, and `bytes.to_str()` / `bytes.to_string()` validate UTF-8.
Text length is measured in **bytes**, not Unicode characters or grapheme clusters.
Text has no integer subscript, because a position could mean a byte, a character or a grapheme:
read a byte with `s.bytes()[i]` or walk characters with `s.chars()`. A range of byte offsets,
`s[a..b]`, is a `&str`, and stops the program if either end falls inside a character;
`s.get(a..b)` is the same slice as an option, `None` where `s[a..b]` would stop. The bytes of a
range are `s.bytes()[a..b]`, and byte sequences offer the same non-trapping range accessors
`b.get(a..b) -> (&[u8])?` and `b.get_mut(a..b) -> (&mut [u8])?` (distinct from single-byte
`b.get(i)` / `b.get_mut(i)`).
`greeting.append(text)`, or `greeting += text`, appends validated text; arbitrary byte sequences and text are deliberately
different concepts. On a byte vector, `data.append(&buf[..n])` (or `data.append(other)`) appends a
byte slice of any length (and on a vector of records it appends another slice); `push` adds one
element. There are no `extend`/`extend_from_slice` methods: `append` is the one spelling.

{{example:text}}

`.append(...)` mutates owned storage, so `greeting` is an owned `string` declared with `mut`.
`print` writes the supplied text to standard output; `println` adds a newline. Both take text
(`&str` or `string`, or an f-string) and borrow their input for the call, so `greeting` remains
usable afterward.

A function that only reads text takes a `&str`, and one that reads raw bytes takes a `&[u8]`. A
literal is already a `&str`, `&name` lends an owned `string` as one, and `b"..."` or `.bytes()` gives
the byte view:

```grl
fn length(label: &str) -> u64 {
    label.len()
}
fn count(data: &[u8]) -> u64 {
    data.len()
}
fn main() {
    println(f"{length("hello")}"); // a literal is already a `&str`
    name := "grail".to_string();
    println(f"{length(&name)}"); // borrowing a `string` gives a `&str`
    println(f"{count(b"raw")}"); // a byte literal is a `&[u8]`
    println(f"{count(name.bytes())}"); // and `.bytes()` views text as bytes
}
```

A function that changes bytes takes `&mut [u8]`, and its caller writes `&mut data`.

{{example:text-format}}

## Working with text

Text values (`string`, `[]u8` and string literals) compare by content with `==` and `<`, join with
`+`, and answer methods for everyday work: `contains`, `starts_with`, `ends_with`, `strip_prefix`,
`strip_suffix`, `split_once`, `replace`, `to_upper`, `to_lower`, `is_empty` and `chars`. The rest are `strings` methods on the same text (resolved automatically on built-in text types
without a `use strings;` import — `use strings;` is only needed for free functions like
`strings::validate`): `trim`, `trim_start`, `trim_end`, `split`, `split_owned`, `lines` (returns `[]&str` on text or `[]&[u8]` on bytes), `split_whitespace`,
`find`, `parse_u64`, `parse_i64`, `parse_f64`, `is_utf8`, `utf8_error`, `char_count`,
`is_char_boundary`, `slice_chars`, `char_indices`, `to_text_lossy`, with `chunks`, `windows` and
`push_char` on a byte vector and `join(sep)` on a vector of parts (see `docs/reference.md` for every signature). A byte vector, a `string` and a
view are all byte text, so `bytes.find(x)`, `text.find(x)` and `bytes[..].find(x)` are one method;
likewise `strip_prefix` / `strip_suffix` return `(&str)?` on text or `(&[u8])?` on bytes, `split_once`
returns `(&str, &str)?` on text or `(&[u8], &[u8])?` on bytes without allocating, and `to_upper` /
`to_lower` allocate an owned `string` on text or an owned `[]u8` on bytes (mapping ASCII letters and
valid 2-byte UTF-8 sequences and passing other or ill-formed bytes through unchanged without
validating UTF-8; `to_ascii_upper` / `to_ascii_lower` are `&str`/`string`-only).

{{example:text-methods}}

Bytes become text through a checked gate. `strings::validate(bytes)` lends them back as a `&str`
with no copy, reporting a `strings::Utf8Error`. `bytes.decode_utf8()` turns an owned `[]u8` into a
`string` that keeps the same storage; its failure is `([]u8, strings::Utf8Error)`, so the bytes come
back with the error. Both errors say where: `valid_up_to` bytes are text, then `error_len` bytes are
one ill-formed sequence, or `error_len` is 0 when the input stops partway through a character (so a
reader can wait for more). `bytes.to_str()` and `bytes.to_string()` validate through
`strings::Error` (`InvalidUtf8(offset)`) instead.

Methods that change text return a new value and leave the original alone. The ones that cut it -
`trim`, `split`, `split_whitespace` - copy nothing: they return views of the text (Rust's
`&str` pieces), so `fields[1]` is the text after the `=` where it already is. On a `&str` or
`string` the pieces are `&str` and `find`/`join` take and give text; on bytes they are `&[u8]`. The
text has to outlive the views and cannot change while one is live; `split_owned` (or
`piece.to_string()`) is the copying form for a piece that must outlive it. A `&str` passes wherever
a `&[u8]` is taken (text is always valid bytes); bytes become text only through a check. `part[..1]` is the first byte as text, and like Rust's it stops the program if that byte begins a longer character.

An empty separator splits text into Unicode scalar values, with an empty piece at each end:
`"aé".split("")` gives `""`, `"a"`, `"é"`, `""`. Splitting bytes with `b""` instead gives one
piece per byte between the empty ends. Both give two empty pieces on empty input.

A loop over the pieces borrows them, whether it is `for part in name.split(" ")` or a loop over a
bound `&parts`. `parse_f64` reads a decimal number correctly rounded, as Rust's and Go's parsers do,
and `out += f"{a}:{b};"` appends formatted text onto `out`.

Only an f-string reads bindings: `f"x is {x}"` and `f"{p.name} at {p.x}"` interpolate, while a
plain literal is the same text wherever it appears (`println` takes `&str`, `string`, or an
f-string — `println(f"{x}")`). A plain literal whose braces spell a binding in scope
(`println("x is {x}")`) is refused with the f-string spelled out, so it is never printed with its
braces by mistake; one whose braces name nothing (`println("{json}")`) is just text.

Text sinks only ever receive text. Formatting uses f-strings (`f"..."`) — positional format
arguments were removed. Formatting into a `string` (an f-string or `s.write_fmt(f"...")`) and
`println`/`print`, which write text to standard output, refuse a byte expression `b` under a plain
`{b}` (`error: bytes are not text: formatting them into text needs a policy`): choose `{b:x}` (two
hex digits per byte), `{b:?}` (printable ASCII as it is, other bytes as `\xNN`), or
`{b.to_text_lossy()}`. The byte sink is `buf.write_fmt(f"{b}")` on a `[]u8`, which writes raw bytes
under `{b}`; `{b:x}` and `{b:?}` work inside `buf.write_fmt(f"...")` too. For raw bytes on a file
descriptor, use `host::write_fd`.

**Try it:** print `clean.len()` and `line.len()` to see what `trim` removed.

Also try a non-ASCII greeting and compare its byte length with the number of visible letters.

On text (`string` / `&str`), `text.lines()` returns a vector of `&str` lines (`[]&str`), and on
bytes (`[]u8` / `&[u8]`), `bytes.lines()` returns `[]&[u8]` — a vector, not an iterator: walk it
with `for line in text.lines()` or index it, and `.lines().len()` is the line count.

An empty byte slice costs nothing: `v[..0]` is an empty slice of any existing vector, `b""` is an
empty `&[u8]` literal and `""` an empty `&str`, and `[]u8()` is an owned empty vector. A fixed
array's length must be a positive constant, so `[0]u8` does not exist.

Byte-order (endianness) helpers on any `&[u8]` / `&mut [u8]` read and write fixed-width
little-endian (`_le`) and big-endian (`_be`) integers in one call:
`load_u16_le(&self, at: u64) -> u16`, `load_u16_be(&self, at: u64) -> u16`,
`load_u32_le(&self, at: u64) -> u32`, `load_u32_be(&self, at: u64) -> u32`,
`load_u64_le(&self, at: u64) -> u64`, `load_u64_be(&self, at: u64) -> u64`, and
`store_u16_le(&mut self, at: u64, value: u16) -> ()`, `store_u16_be(&mut self, at: u64, value: u16) -> ()`,
`store_u32_le(&mut self, at: u64, value: u32) -> ()`, `store_u32_be(&mut self, at: u64, value: u32) -> ()`,
`store_u64_le(&mut self, at: u64, value: u64) -> ()`, `store_u64_be(&mut self, at: u64, value: u64) -> ()`.
Each declares a `requires` precondition that the
buffer covers the field (`2 <= len` and `at <= len - 2`, and so on): an unproved call is rejected
at compile time under `--strict-refinements` (`$strict`) and aborts at runtime (`SIGABRT`) in
default and `--release` builds if violated (never returning an error value). Check `data.len()`
first when parsing untrusted input; once proved, `n := data.load_u32_le(offset);` needs no extra
bounds check.

## UTF-8

Text is bytes, so "one character" and "one byte" are different questions. The `strings` methods
answer them with Rust's `str` API: `text.is_utf8()` validates strictly (an overlong form, a
surrogate, a value above U+10FFFF and a truncated sequence are all rejected), `text.utf8_error()`
returns the offset of the first ill-formed sequence (`u64?`), and `text.char_count()` counts
characters rather than bytes.

`text.chars()` is a lazy, zero-copy iterator (`strings::Chars<a>`) of `char` values and
`text.char_indices()` (`strings::CharIndices<a>`) of `(u64, char)` pairs, the number being the
byte offset each character starts at. Both implement `iter::Iterator`, so they chain with `map`,
`filter`, `take`, `count` and `collect` without allocating, like any other
iterator: `text.chars().collect()` is the `[]char` when a vector is more convenient.
`text.is_char_boundary(i)` answers whether an offset starts a character, and
`text.slice_chars(lo, hi)` cuts at two of them and returns `&[u8]` (the byte-slice method, not
`&str`): an offset that is not a boundary stops the program with `assertion failed` in
`lib/strings.grl` and a `called from` note naming the call site, rather than handing back half a
character. `.to_str()` validates that byte view back to `&str`; `utf8::slice_chars(text, lo, hi)`
(after `use utf8;`) copies the characters and returns `utf8::Error!string`, naming the offending
offset (`NotCharBoundary`) instead of stopping. `out.push_char(c)` goes the other way, appending a
`char`'s one to four bytes; `bytes.chunks(n)` and `bytes.windows(n)` iterate over the runs and the
sliding windows of a slice of any element type, without allocating.

Invalid input never stops a decode: it yields one U+FFFD for each **maximal subpart**, the longest
prefix of a well-formed sequence plus the byte that broke it, which is Unicode's recommended
practice and exactly what Rust's `from_utf8_lossy` produces. `E2 82 41` is therefore one replacement
character for `E2 82` followed by `A`, not three.

{{example:utf8}}

The Grail and Rust versions answer the same questions with the same numbers: both `chars()`
and `char_indices()` borrow the text lazily without allocating. One difference is Grail's: a
decoded code point is a `char` all the way through, where Rust casts to `u32` to print it.

**Try it:** add a five-byte sequence such as `F8 88 80 80 80` to `bad` and watch the replacement
count grow by one per byte, then feed the result of `push_char` back into `is_utf8`.

## Why text needs no second validated type

A `string` is owned text the language checks at its own boundaries, and a `&[u8]` is bytes: a slice
of a file, a socket's buffer, a piece of a packet. Handing those bytes to a function that wants
text still means deciding where they are checked. Grail keeps one owned text type, `string` with
its borrowed view `&str`, and puts the checked conversion in `utf8`: `utf8::from_bytes(bytes) ->
utf8::Error!string` copies and validates, `strings::validate(&bytes) -> strings::Utf8Error!(&str)` lends a
checked view with no copy, and `utf8::slice_chars(text, lo, hi) -> utf8::Error!string` (after
`use utf8;`) copies at character boundaries. `utf8::Error` and `strings::Utf8Error` name the first
ill-formed byte offset, a non-boundary offset, or an unmappable ASCII case.

Nothing downstream re-validates: a `string` or `&str` already carries the invariant, so a
concatenation, a replacement of valid text by valid text or a character-boundary slice is valid
text again. The byte-slice API stays for everything that reads bytes, and a `&str` passes wherever
a `&[u8]` view is taken.
