# Gate 5 Newcomer Trial — Phase 8, trial 8 (`f92bae793`)

*Run by session `01a29afd` on 2026-12-24 against `main` `f92bae793` (compiler build `667129e4`), after the trial-7
fixes. Same protocol, tasks and grader; four new testers (`newcomer-p8-t8-*`) in `/tmp/newcomer-p8-t8/`; prompts
now require absolute paths.*

Spot-checked first: a `&mut self` call on a non-`mut` parameter now points at the receiver with "declare it mutable:
`mut stream`"; the host-io.md paragraph is whole.

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS | 0 | 0 | 1 | 0 | 1 |
| generic_btree | PASS | 0 | 1 | 0 | 1 | 2 |
| zero_alloc_codec | PASS | 0 | 0 | 0 | 0 | **0** |
| clib_cli | PASS | 1 | 0 | 0 | 1 | 2 |
| **Total** | **4 / 4** | **1** | **1** | **1** | **2** | **5** |

Trials 1-8: 14 / 9 / 8 / 7 / 5 / 7 / 4 / 5. **Not clean.** zero_alloc_codec is clean for the first time.

## Items
1. **bug (http_server), reproduced: `grail fmt` breaks a long `if`/`else` expression in the middle of its
   condition.** A multi-line `reply := if parts.len() >= 2 { ... } else { respond(...long...) };` becomes
   `reply := if parts.len()` / `>= 2 {` / `route(..)` / `} else { respond(..) };` — the condition is split at `>=`
   and the `else` branch is joined back onto one over-long line. Wanted: keep `if cond {` on the binding line and lay
   both branches out as blocks.
2. **poor-message (clib_cli): `grail fmt --check` pairs "formatted" and "original" by line number**, so once a line
   is split every later pair is misaligned (it ends with `formatted: f"bytes=..."` / `original: }`, which looks like
   deleting a brace). Wanted: a real diff (unified, or aligned hunks).
3. **poor-message (generic_btree), reproduced: `Node::leaf()` with no expected type** inside `impl<K> Node<K>` →
   `error: cannot infer function type argument`, no code, no help, and the caret one column past the `;`. Wanted:
   an E-code, the caret on `Node::leaf`, and "write `Node<K>::leaf()` (or give the binding a type)".
4. **doc (clib_cli): bindgen output vs the FFI docs' recommended shapes** — `CPtr, u64` and `CMutPtr` instead of
   `&[u8]` and `&mut R`, with no word on whether the struct may be read after passing it as `CMutPtr` or when to
   hand-write declarations instead. (Third time a tester raises bindgen's shape.)
5. **limitation (generic_btree): `order::Ord` does not include `ops::Eq`** — owner decision (8th tester in a row).
