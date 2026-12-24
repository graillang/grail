# Gate 5 Newcomer Trial — Phase 8, trial 9 (`91f5f5fae`)

*Run by session `01a29afd` on 2026-12-24 against `main` `91f5f5fae` (compiler build `4cf85f05`), after the trial-8
fixes. Same protocol, tasks and grader; four new testers (`newcomer-p8-t9-*`) in `/tmp/newcomer-p8-t9/`.*

Spot-checked first: `grail fmt` lays a long `if`/`else` expression out as blocks with `if cond {` on the binding line
(and the result still runs); `fmt --check` prints a `-`/`+` hunk; `Node::leaf()` gives `E0021` with the caret on the
call and "write `Node<K>::leaf(...)`".

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS | 0 | 0 | 0 | 0 | **0** |
| generic_btree | PASS | 0 | 2 | 0 | 0 | 2 |
| zero_alloc_codec | PASS | 0 | 0 | 0 | 0 | **0** |
| clib_cli | PASS | 2 | 0 | 0 | 0 | 2 |
| **Total** | **4 / 4** | **2** | **2** | **0** | **0** | **4** |

Trials 1-9: 14 / 9 / 8 / 7 / 5 / 7 / 4 / 5 / 4. **Not clean**, but two of four tasks are friction-free (the first
clean http_server, and zero_alloc_codec for the second trial in a row), and this trial has no bugs
and no poor messages (trial 8 had one bug and two poor messages; trial 7 had one poor message).

## Items
1. **limitation (generic_btree): `order::Ord` does not include `ops::Eq`** — owner decision (9th tester in a row).
2. **limitation (generic_btree): `mut right := Node::empty();` cannot infer `<K, V>` from later use** — `E0021`
   with the exact fix (`Node<K, V>::empty()`). Local inference stops at the binding; this is a design limit with a
   good message now. Either infer from the binding's first use, or record it in deliberate-limits/generics.md.
3. **doc (clib_cli): how `&[u8]` maps onto C's `(const uint8_t *data, size_t len)`** — ffi.md calls it "a
   `(pointer, length)` pair" but never says it fills two C parameters or shows such a binding; the bindgen example
   passes `data.cptr()` plus a length instead. One worked example (`fn mini_crc32(data: &[u8]) -> u32;` for
   `uint32_t mini_crc32(const uint8_t *, size_t)`) would close it.
4. **doc (clib_cli): recoverable file reading** — host-io.md shows `host::read_file` (aborts on failure) first and
   describes `fs::read(path: &[u8])` only in prose a paragraph later, without a code example or how to pass a
   `string` path (`args[1].bytes()`).

Notes (not counted): `.ignore()` on an ordinary result is documented only for task results (http_server used an
empty `match`); the cheat sheet does not say how a caller satisfies the byte-order helpers' bounds `requires` (an
early length check suffices).
