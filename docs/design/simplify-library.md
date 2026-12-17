# Simplifying standard-library choices

Prefer `Type::new(...)` or a named constructor to a module function that just constructs
that type. Prefer a method for an operation on an existing value. Check the bodies **and**
the callers before treating two spellings as substitutes: who owns the input, what gets
allocated, what failure information survives, and whether the call is on a hot path all matter.

## Next-minor migration

Replace `stamp.seconds()` with `stamp.unix_seconds()` **on `time::Timestamp` only**. Both
methods read the same `i64` field; neither consults a clock, rounds nor includes the nanos.
For `time::timestamp(-1, 500000000)` the answer is `-1`, not zero. Keep `unix_seconds()`
beside `unix_millis()` to make the unit and origin explicit. The field `stamp.seconds` stays.
No in-tree callers needed changing: `md.modified.unix_seconds()` already uses the surviving
method, and `gap.seconds()` in time-zone code measures the length of a `tz::Gap`. The free
`time::unix_seconds()` reads the current wall clock and returns `u64`; it cannot replace a
read from a timestamp. This is a source change, not a representation or performance change.

For incremental hashing, replace `sha256::new()` with `sha256::Sha256::new()` and
`xxhash::xxh3_new(seed)` with `xxhash::Xxh3::new(seed)`. The removed functions forwarded
their arguments unchanged. The type names distinguish the streaming states, especially in
`xxhash`, which also implements XXH64. No change to seeds, allocations, updates or digests;
only a forwarding call disappears. The one-shot functions stay.

## Constructors and receiver methods

Use `btree::BTreeMap<K, V>::new()` and `fs::WalkOptions::new()` directly. Call `parse`
on `Ipv4`, `Ipv6` or `Ip`, then `.format()` on the address. DNS configuration and lookups
belong to `dns::Resolver`; use `.addresses()` on the response.

Keep `use bytes;`, but move the buffer to the left of the call:

| Removed | Replacement | Boundary to preserve |
| --- | --- | --- |
| `bytes::find_byte(s, from, b)` | `s.find_byte(from, b)` | Start **at** `from`; a miss is `s.len()`. |
| `bytes::load_u64(s, at)` | `s.load_u64(at)` | A little-endian word; all eight bytes must be present. |
| `bytes::copy_back(&mut v, d, n)` | `v.copy_back(d, n)` | Copy from `d` bytes back; the copy may overlap. An invalid distance appends nothing and returns `false`. |

These were exact forwarders. The compiler's 24 scanner calls now use the same method as the
library. Two other free calls still have live users outside this repository:
`bytes::data_addr(s)` in Abundance's motion tests, `chan::bounded<T>(n)` in Agent, Mothership
and Abundance. Prefer `s.data_addr()` and `chan::Channel<T>::bounded(n)` for new calls. No
extra borrow or allocation is needed.

Conversely, `sha256::digest(data)` is a useful one-shot operation, not another
constructor. `Xxh3.reset(seed)` needs to replace an existing state: assign the result of
`Xxh3::new(seed)` once rather than repeating the field list and initial counters. Both paths
construct fresh buffers; this is not a buffer-reuse optimization. The old state is dropped.

## Text: choose by ownership and error detail

- Borrowed bytes, yes/no or offset only: `data.is_utf8()` or `data.utf8_error()`. If the
  next step needs text, ask directly for `data.to_str()` (borrow) or `data.to_string()`
  (owned copy) rather than checking first. The latter now copies the former's checked view.
- For a streaming diagnostic, `strings::validate(data)` reports `valid_up_to` **and**
  `error_len`. After a valid prefix, `F0 90 80` at EOF needs more input (`error_len == 0`);
  the same bytes followed by ASCII are a malformed subpart of length three. All these
  checks now use `utf8_error_at`. The separate character decoder still needs to make
  progress on incomplete input and emit U+FFFD for lossy display; it no longer returns
  an unused validity flag. Validation is linear, without a character iterator or text copy.
- For an owned byte vector, `strings::decode(data)` keeps the storage on success and
  returns the bytes with the diagnostic on failure. `fs::read_text` now uses it instead
  of checking the offset and then calling `.text()` to validate and copy again. File
  errors still name the original path and first bad byte; I/O buffering is unchanged.

## Search and views

`find` and multi-byte `split` share a search from a byte offset. The first byte is located
with `find_byte` (word-sized scans on long inputs); only candidates need a suffix comparison.
On mismatch retry one byte later, so `b"aaab".find(b"aab")` finds offset 1. On success
`split` advances by the full separator, so `b"aaaaa".split(b"aa")` yields two empty views
and `b"a"`. A miss is the input length internally, not a public change to `find`.

Empty needles remain separate: `find` succeeds at zero, while byte `split` produces empty
end pieces and one piece per byte. `split_byte` stays the direct one-byte path. The search
needs no table or copied suffix; unlike a linear-time pattern algorithm, repeated prefixes
can still cost O(input length × pattern length). `trim()` composes the two one-sided trims
on borrowed views, without copying the text. No timing improvement is assumed for tiny inputs.

`tests/string_paths.grl` checks the overlaps, boundary cases, validation diagnostics,
pre-epoch timestamp and reseeding a nonempty hash state. The existing file, UTF-8 and hash
corpus cases cover error rendering, malformed-byte mutations and known digests.
