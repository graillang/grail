# Text: validate once, borrow the proof

**Adopt** one sealed UTF-8 pair `&str` / `string`, distinct from `&[u8]` / `u8[]`.
Remove `utf8::Utf8String`. Use byte offsets, checked scalar-boundary text slices, **no integer
subscript on text**, exact byte equality and ordering, and separate scalar and grapheme walks.
Make literals static views and lower explicit interpolation to a typed writer; the owning form
pays for its result. Keep [V12 and B07](../synthesis/README.md) as scheduled; no reversal.
(Implemented: V12 makes every text literal a static `&str`, copied into an owned `string` only
where the expected type is `string`.)
**Two new release vetoes proposed**: safe construction of invalid validated values (T1, T2).
Don't optimize based on validity until both are closed.

## Reproduce from root

```sh
GRAIL=$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler \
GRAIL_HOME=$PWD GRAIL_JOBS=2 python3 -u research/experiments/foundations44/text/run.py
```

[run.py](run.py) uses Python 3 stdlib, temporary files, a new cache for **each** compiler
invocation, `check --no-cache`, and native x86-64 assembly inspection. Only well-typed positive
programs run. Invalid *input data* goes through recoverable interfaces. No malformed source,
forgery, unsafe C conversion or supposed rejection runs. Native and release use
`--overflow=checked`. Optional Valgrind/Callgrind; no rival toolchains needed. About 8 s here.
Exit nonzero on changed decisions, diagnostics (selected fragments), runtime call sequences,
model, output, checksum or measured block counts; times are reports, not thresholds.

## Snapshot and regression rows

Read against [bytes and text](../../../../book/chapters/bytes-and-text.md),
[numbers](../../../../book/chapters/numbers.md), [standard library](../../../../book/chapters/standard-library.md),
[§1.4](../../../../docs/design/grail-0.4.0-spec.md), [methods](../../../../docs/design/methods-and-syntax.md),
[utilities](../../../../docs/design/stdlib-utilities.md) and [FFI](../../../../docs/ffi.md).
[Owned text](../../../../docs/design/owned-text.md) describes an older byte-view design.
The release mixes both designs. Here `inventory()` contains exact snippets and wrappers;
`ASM` is a standalone module (`~` replaced with **one byte FF**, not the four source
characters `\xff`); `WELL` and `cases()` generate the behavioral controls.
Severity / safe reachability follow the [ledger](../synthesis/README.md). W denotes wrong result
or false guarantee, **not** demonstrated memory corruption. `!` means block 0.6.1.

ID | Gate / severity / safe | Repro → required change; controls
---|---|---
T1 | ! W / Y | `use utf8; fn main() { x := utf8::Utf8String { bytes: u8[255] }; }` checks; also replace body with `mut x := utf8::Utf8String::empty(); x.bytes.push(255);`. Reject **both**: hide [the field](../../../../lib/utf8.grl) and forbid external construction and mutable projections now. Keep validated construction, read-only `as_bytes`, and immutable built-in string bytes. Constructor fuzzing doesn't test bypass. No unsafe import needed.
T2 | ! W / Y (malformed source) | `ASM.ff`, `fmt`: `fn ff() -> string { return f"~{42}"; }` and `return format("~");` emit `.byte 255`, `rt_new`, `rt_fmt_raw`, plus `rt_fmt_num` for ff, **no** validation. `rt_fmt_raw` copies verbatim. Contrast `plain` → `rt_string_lit` (runtime validation), typed `x: &str = "~"` rejected, bytes hole `raw` → `rt_utf8`. Reject malformed source UTF-8 before tokenization, all paths including generated/imported source, and validate decoded text segments. Keep escaped byte strings. Assembly only, not an observed execution.
T3 | – W / Y | `WELL.test`: `utf8::Utf8String::from_text("é".to_string()).to_ascii_upper()` gives `É` on **both** builds; require unchanged `é` (and `a` → `A`). ASCII-only transform delegates to wider `rt_seq_case`. Audit lower too. Not invalid UTF-8.
T4 | – P / Y | `x := f"\u{e9}{1}";` refused “unmatched brace”; adding a space before `{1}` works. Accept both, yielding `é1` and `é 1`; retain surrogate rejection. [Hole scan](../../../../compiler/native.grl#L50017) skips the next byte after the closing Unicode brace.
T5 | – D/P / Y | `use strings; fn main() { x := string::new(); }` unknown `new` despite book. Supply empty owner or fix example. `"".to_string()` checks (`ASM.app`).
V12 extension | – F/D/P / Y | `x := "é"; s: string = x;` checks. `take(x[..2])` for `take(&str)` fails “bytes are not”; `x: &str = "é"` works. Even `a[..1]` on inferred `a := "é"` returns one byte. See `so` vs `sv` below. Keep today's honest `@no_alloc` rejection until static lowering; then infer view, reject implicit owner, accept both text slices at 2, never yield half as text.
B07 / F7 | – W / N | `unsafe { "a\0b\0".cstr() }` checks; missing terminator and missing permission refused. Keep gates, reject interior zero at conversion. [FFI native probe](../ffi/README.md) already observes truncation and null → empty; no foreign execution here.

T2 diagnosis: [decode_span](../../../../compiler/native.grl#L50826) copies non-escapes;
[format_raw](../../../../compiler/native.grl#L50366) emits them; validation depends on **holes**
([f-string](../../../../compiler/native.grl#L50078), `format_builtin`), not static pieces.
[Runtime](../../../../compiler/runtime.grl) `rt_fmt_raw` copies with no check. A safe result
violates the language invariant even if a future user never does an unchecked decode.
T1 breaks the library promise separately. For containment test cold, fresh and warm imports,
including edits changing only source bytes or field privacy; invalidate old interfaces. Split
`ASM` into positive and negative modules once malformed source fails. Invert the snapshot
rows deliberately; don't accept arbitrary errors or replace missing evidence with success.

## What works today

* 25 checks + nine assembly rows. Byte vector → `&str` directly is refused. A live
  `to_str()!` blocks byte mutation, a live `.bytes()` blocks append (`E0008`),
  `b"\xff".to_str_unchecked()` via a bound view needs unsafe. `"\xff"` and a surrogate
  escape are rejected. [strings.grl](../../../../lib/strings.grl#L20) validates via
  `utf8_error` before an unsafe reborrow; `.to_string()` on bytes checks and copies;
  on text it's an infallible copy. `.text()` and byte append to `string` lower to
  `rt_text` and `rt_append_text`: source validation, **trap** on invalid data by runtime
  inspection, not a recoverable failure. `@no_alloc` accepts borrowed validation and
  `char_count`, refuses `chars().count()` via `rt_copy` and f-string via `rt_new`.
* `sv(&str)` calls `rt_str_slice_into` (bounds then reject continuation-byte endpoints),
  `so(string)` calls `rt_slice_into` (bounds only; byte result, not invalid text).
  The [lowering](../../../../compiler/native.grl#L65265) depends on base type. `WELL`:
  `e + U+0301 + woman + ZWJ + laptop` has 14 bytes, scalar starts 0,1,3,7,10,
  `s[1] == 204` (first byte of the accent), `s[0..3]` preserves decomposed text.
  `é != é`, decomposed sorts first. `find` returns byte offsets. The [library](../../../../lib/strings.grl#L266)
  `slice_chars` asserts on **byte** offsets and returns bytes; `is_char_boundary` on
  arbitrary bytes tests local shape, not whole-buffer validity. `chars` and `char_indices`
  copy the buffer into an owned iterator, replacing malformed subsequences.
* Both builds agreed with Python strict decoding and replacement on 23 exact inputs:
  empty, NUL, scalar width edges, overlongs, surrogate, too high, bad leads, truncations
  and interrupted sequences. The runner checks `is_utf8`, first invalid **sequence start**,
  `to_str` and `to_string` payloads/errors and lossy output. `61 E2 82 41` → error at 1,
  lossy `a�A` (do **not** eat the offending ASCII byte).

## Measured on Linux x86-64

`MODES`: cyclic 256 prebuilt 145-byte lines `id=100000;é` + 128 `a` + `/tail`, increasing
ID. One warm process then median of five separate internally timed loops, 25,600 or
512,000 operations; verify sums including final digit for formatting. Representative run:

Operation | Checked release ns/op | Native heap blocks/op
---|---:|---:
parse six digits via bytes / prevalidated `&str` / `to_str` on whole record each time | 5.3 / 6.6 / 537.9 | – / – / 0
`find` tail hit / 31 `a` then absent `z` | 90.0 / 1370.8 | –
`filtered` (check last byte first), same two | 90.8 / 77.1 | –
`char_count` / `chars().count()` on bytes | 500.4 / 733.2 | – / 2
bound `"abc".len()` via inferred / explicitly `&str` binding | 2.9 / 0.2 | 1 / 0
`f"id={u}"` / `f"id={u:08}"` / clear and `append_format` into byte vector (unpadded) | 13.4 / 30.8 / 7.6 | 2 / 4 / 0

Counts are Callgrind **native** `rt_alloc` + `rt_alloc_unzeroed` call differences
(512 − 256)/256, not bytes or claims about LLVM, following [allocation](../allocation/README.md).
Setup cancels; reuse may grow on first write. `fmtpad` assembly builds a second buffer,
pads, then checks UTF-8. Static length can constant-fold. Validation here includes scanning
irrelevant fields with a scalar library decoder, not the cost of enforcing validity when
already parsing every byte; no conclusion that 538 ns is necessary. `find` nests loops;
last-byte filtering wins the chosen miss, **not** the hit, and is still quadratic on
adversarial patterns. Trial short-needle filters plus a linear worst-case Two-Way fallback,
shared by bytes and exact text. Benchmark short hits, random, periodic and long patterns
before adopting a dispatch threshold. No implicit Unicode work on the ASCII parse path.

## Rival programs → choice

`rivals()` models cuts of that same `é👩‍💻` fixture and interning four identifiers `é`,
`e + acute`, `É`, `E + acute`. Enumerate **all non-empty** byte intervals; independently
strict-decode each. The cluster partition is explicit (Extend and emoji ZWJ rules, [UAX
#29](https://unicode.org/reports/tr29/)); NFC models canonical identity on these keys.
This compares APIs, not implementations or their speed.

Design | Direct intervals / keys | Parser, invalid input and editor trade
---|---:|---
[Go](https://go.dev/blog/strings) string / `[]byte` | 105 / 4 | `s[1:2]` can be a string containing just CC. Immutable storage, cheap protocol cuts; conversion from mutable bytes needs snapshot semantics. `range` replaces per bad byte; validation is a separate predicate, not preserved by slicing.
[Zig](https://ziglang.org/documentation/master/#Slices) `[]const u8` | 105 / 4 (content comparison) | Same ranges, no copy to view; `const` is not a UTF-8 or alias-stability proof. Explicit validation, lifetime and allocation discipline work well for wire data. A byte slice alone cannot certify a label for downstream APIs.
[Rust](https://doc.rust-lang.org/std/primitive.str.html) `str` / `String` | 15 / 4 | `from_utf8` once, `.get(0..1)` valid although it splits the displayed accent; `.get(1..2)` fails. Exactly the strictly decodable intervals. Retains original byte offsets across zero-copy parsing.
[Swift](https://docs.swift.org/swift-book/documentation/the-swift-programming-language/stringsandcharacters/) `String` via Character indices | 3 / 2 | One cursor advance crosses the accent; canonical equality joins distinct spellings. Good editing default, wrong identifier policy for byte protocols. Needs segmentation and potentially normalization; separate UTF-8 view for parsing.

90 byte cuts yield malformed text; 12 more valid scalar cuts split clusters. No one index
answers all three questions. Choose the Rust split plus explicit user-facing operations,
not grapheme indices in all code, not a predicate that every byte-slice consumer must redo.

## Proposed 0.7 contract (illustrative spelling)

1. **Construction.** `"…"` always `&'static str`, `b"…"` always `&'static [u8]`, even
   when bound, compared, formatted or used as a receiver. Strict source and decoded-scalar
   validation including escapes; arbitrary bytes via byte escapes. No implicit heap promotion
   or pointer identity. `string` is an affine growable UTF-8 vector; borrow explicitly as
   `&str`, auto-reborrow for methods only. `.bytes()` projects a shared byte slice from
   either. No safe mutable bytes, raw fields, text/byte overload fallback or mixed equality.
   `.own()` copies; `.into_bytes()` consumes without copying. Append accepts text or `char`
   only. Checked size arithmetic, no new proof needed for concatenated valid sequences.
2. `validate(&a [u8]) -> Result<&a str, Utf8Error>` checks once, no allocation, no copy.
   `decode(u8[]) -> Result<string, (u8[], Utf8Error)>` reuses storage or returns it on
   failure. Strict shortest-form scalar encodings only; error = valid prefix length in bytes
   and maximal bad subpart length (or `Incomplete` for a trailing prefix). Streaming decoders
   retain at most three pending bytes, distinguish more input from final EOF and wait failure;
   finish must answer truncation. `lossy` explicitly substitutes once per maximal subpart.
   Never repair paths, keys or source implicitly. Checked file reads and FFI wrappers use
   the same gate. Any unchecked conversion is pinned unsafe with a validity **and** stable
   storage obligation. No lifetime-free `validated: bool` that can survive mutation.
3. `len` in bytes. `s.bytes()[i]` for random byte access. For both owner and view,
   `s.get(lo..hi)` returns `Option<&str>` tied to the source; range subscript is its
   trapping shorthand. Check `lo ≤ hi ≤ len` and each endpoint is end or not `10xxxxxx`,
   even for empty ranges; constant time after validation. Offsets are plain numbers,
   always rechecked, never capabilities. `find(&str)` returns optional byte start;
   empty needle matches 0. A nonempty exact text match must start and end on scalar
   boundaries, so `split` can lend text pieces without rescanning. Empty split visits
   scalar boundaries only. Arbitrary byte patterns use byte views and produce bytes.
4. `char` is a Unicode scalar (not surrogate); `'a'` always `char`, `b'a'` a byte.
   `chars` and `char_indices` are concrete borrowing iterators, O(1) creation, no copy;
   count O(bytes). Optional `unicode` library: extended grapheme ranges and deletion via
   a forward boundary walk, no promise of O(1) nth or fixed lookbehind. Re-segment across
   edits (joining an accent can change the previous cluster). Not glyphs or terminal cells.
   Equality, order, hashing and lookup use exact UTF-8 (unsigned byte order = scalar order).
   No implicit normalization, case folding or locale. Name ASCII-only maps, full Unicode
   case transforms, NFC, casefold and locale collation separately. Pin data/algorithm
   versions; derived keys need a declared policy and original text if offsets matter.
5. **Formatting.** No scope-dependent interpolation of ordinary literals. `f"…"` always
   produces an owner. Give `write_fmt(&mut sink, "id={}", id)` the same checked format
   plan but no materialized result. Borrow inputs, evaluate arguments once left-to-right,
   then write in order; no user callback twice to size output. Reject input loans conflicting
   at writer activation. Only validated text, scalars and typed formatters writing through
   a sealed text sink; bytes require explicit hex, escaped or lossy policy. Precision for
   numbers, padding in scalars with scalar fill (not display width). Precompute fixed pieces,
   reserve from checked size bounds where cheap, stack digits for bounded integers, reuse
   caller capacity. Target one payload allocation on known-size owned paths, no implicit
   promise for arbitrary formatters. Fixed sink returns `Result` on full, leaves a valid
   prefix; byte I/O can fail mid-encoding, must report progress. `@no_alloc` needs proof
   for sink, arguments, callbacks **and** cleanup; reusable growable buffers don't qualify.
6. **C.** A borrowed `&CStr` here means non-null **bytes** through one terminal zero,
   no earlier NUL, lifetime tied to stable backing. Check exact extent once; `c"…"` adds
   that zero statically, refuses interior zero. Dynamic unterminated input needs explicit
   scratch or an owner, checked size + 1. Keep ordinary U+0000 text legal. Prefer counted
   bytes. [Verified wrappers](../ffi/README.md) lower to raw pointers only across audited
   calls; outputs need readable bound/termination guarantee, lifetime or owned release,
   `Option` for null, separate UTF-8 check. No safe unbounded scan. Retained inputs must
   outlive unregister **and drain**. Explicit OS policy: lossless native paths for arbitrary
   bytes/code units, fallible transcoding for text, no implicit replacement/normalization.

## Costs, dependencies and stop conditions

* **Checker and compile time** (estimates, not timings): linear source/literal scan, plans
  linear in tokens + holes; check holes like ordinary calls. No validity dataflow, grapheme
  arithmetic or new loan kind. Seal representation and audit every producer, including
  constants, format output, unsafe intrinsics, FFI and module replay. Reuse typed places,
  tagged outcomes, effect summaries and concrete lending iterators. Share digit and Unicode
  routines explicitly; keep tables out of core. [Definition store](../blood/README.md):
  length-delimit exact bytes (including NUL), distinguish text/bytes, include validation
  rules, plans, formatter dependencies and relevant Unicode data in affected keys.
  Compare clean and private-edit time, code size and emitted plan count before specializing.
* **User cost**: one validation/`?` per untrusted boundary, `.bytes()` to index, `.own()`
  to retain, explicit formatting into hot buffers. No repeated `Utf8String` wrapping or
  explicit lifetime for single-origin elision. Diagnostics for agents should state byte
  offsets and offer different fixes for raw lookup, scalar walks and cursor movement.
* **Storage/runtime**: target two-word borrowed view, three-word owner (not a C ABI),
  one host heap, static data, explicit fixed capacity. Linear validation and decoding;
  validate just the fields that need it. Shared views freeze overlapping mutations and
  growth through last use including iterator, closure and drop. Shareable bytes don't
  erase region obligations; send an owner for detached work. No on-drop flush or suspend.
  Follow [synthesis §4](../synthesis/README.md) including checked arithmetic and wait errors.
* **CPU/GPU**: try ASCII word/SIMD fast paths only with independently reconstructed
  in-range loads, scalar tails and exact first-error offsets. Offline shader wire format:
  packed byte buffer plus checked offset/length table (specify lane order, padding and
  strides per target); no host descriptors, heap, unchecked `offset + len` or Unicode
  proof on return. Check `offset ≤ size`, `len ≤ size − offset`, validate device results
  after synchronization. Prefer host segmentation for UI. No device timing claimed.
* **Falsifiers/limits**: a single invalid accepted value, stale proof across mutation,
  disagreement with strict/maximal-subpart or versioned Unicode conformance suites, or
  canonical keys merging under exact comparison blocks shipping. Test split streams at
  every byte, malformed edited literals, zero-length/end ranges, combining runs, emoji,
  writer failure and capture lifetimes. Reject the writer optimization on changed evaluation
  order, hidden allocations on proven bounded paths or worse measured builds without a
  runtime win. Revisit the default if representative editors cannot implement correct
  incremental cursor operations with the library, or checked parser traces need repeated
  validation/copying despite ties. Single noisy host, tiny hot data, selected cases, no
  cache matrix, conformance suite, end-to-end editor, GPU or proposed compiler benchmark.
  Assembly evidence is backend-specific; counts are not proof of safety or general speed.
