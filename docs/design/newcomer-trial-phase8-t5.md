# Gate 5 Newcomer Trial — Phase 8, trial 5 (`b6b040580`)

*Run by session `01a29afd` on 2026-12-24 against `main` `b6b040580` (compiler build `9c995b96`), after the
trial-4 doc fixes and the `$no_alloc` vector-literal hint landed. Same protocol, tasks and grader; four new testers
(`newcomer-p8-t5-*`) in `/tmp/newcomer-p8-t5/`.*

Spot-checked first: E6221 on `[99u8, 0, 0]` in `$no_alloc` now says "this vector literal allocates on the heap ...
declare `x: [N]T = [..]`" (both `x := [..]` and `&[..]` argument forms); the socket paragraph is whole.

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS | 2 | 0 | 0 | 0 | 2 |
| generic_btree | PASS | 1 | 1 | 0 | 0 | 2 |
| zero_alloc_codec | PASS | 1 | 0 | 0 | 0 | 1 |
| clib_cli | PASS | 0 | 0 | 0 | 0 | **0** |
| **Total** | **4 / 4** | **4** | **1** | **0** | **0** | **5** |

Trials 1-5: 14 / 9 / 8 / 7 / 5 items. **Not clean.** Second trial in a row with 0 bugs and 0 poor messages;
clib_cli is clean for the second time (trials 2 and 5).

## Items
1. **limitation (generic_btree): `order::Ord` does not include `ops::Eq`** — owner decision; the fifth B-tree tester
   in a row to log it.
2. **doc (generic_btree): explicit type arguments on a generic type's own function.** `BTree::<u64, string>::new()`
   → "expected a name here, found `<` ... help: write `id<u64>(1)` (no `::<T>` turbofish)"; the docs show only
   `identity<u64>(42)`. `BTree<u64, string>::new()` works; document it next to the function form (and let the
   hint show the type form when the path names a type).
3. **doc (zero_alloc_codec): the cheat sheet's `[f32; 4]` row** ("A fixed-size array; the repeat literal stays
   `[0.0; 4]`") reads as if `x := [0u8; 64]` is a stack array; untyped it is a heap vector. The new E6221 hint gave
   the fix at once. Say "with the type written: `x: [64]u8 = [0; 64]`; untyped, `[0u8; 64]` is a vector".
4. **doc (http_server): appending a byte slice to `[]u8`.** `data.append(&buf[..n])` works on `[]u8` (checked on
   `9c995b96`), but bytes-and-text.md L30 says `append` is for text, and nothing documents it for byte vectors;
   Rust's `extend` / `extend_from_slice` names get a bare "has no method" with no hint. Tester used a `push` loop.
5. **doc (http_server): `lines()` returns `[]str`** — this *is* documented (bytes-and-text.md L120), but the method
   list at L70 that the tester read shows `lines` without its return type. Cheap fix: say "(`[]str`)" in the list.

Observation (not counted): `grail fmt --check` accepts a ~125-column line holding one long `f"..."` string although
the docs state a 100-column limit (the formatter does not split string literals; say so in the cheat-sheet note).
