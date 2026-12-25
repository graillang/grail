# Gate 5 Newcomer Trial — Phase 8, trial 11 (`49fb08653`)

*Run by session `01a29afd` against `main` `49fb08653` (compiler build `d2f1f491`). Same protocol, prompt, tasks and
grader as trial 10; four new testers (`newcomer-p8-t11-*`) in `/tmp/newcomer-p8-t11/`.*

**The testers changed.** Testers inherit the session's model setting. Trials 1-10 ran on `claude-opus-5-5` at `low`
effort; trial 11 ran on `claude-opus-5-6` at `xhigh`. These testers also probed beyond the task (mutated copies,
side experiments), so the count below is not comparable with earlier trials and is not evidence of a regression.

Checked first: a `K: order::Ord` bound allows `==`; `$derive(Ord)` works with and without `Eq`; `sleep_ms` and
`sleep_cancellable_ms` work; composition 2188/2188, Round-2 attacks 34/34, prover attacks 39/39.

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS | 2 | 0 | 0 | 1 | 3 |
| generic_btree | PASS | 1 | 1 | 2 | 2 | 6 |
| zero_alloc_codec | PASS | 1 | 0 | 1 | 2 | 4 |
| clib_cli | PASS | 2 | 0 | 0 | 2 | 4 |
| **Total** | **4 / 4** | **6** | **1** | **3** | **7** | **17** |

**Not clean**, so trial 12 was not started. No tester logged `Ord` without `==`: that item is closed.

## Items (R = reproduced by `01a29afd` on `d2f1f491`; T = tester's report only)
1. **bug, R (btree):** a shared cursor is refused when a tuple or struct holding it is pushed into a field:
   `self.stack.push((node, 0)); node = &node.kids[0];` in a loop -> "loop backedge consumes entry storage". Pushing the
   plain reference to the field, or the same tuple to a `&mut [](..)` parameter, is accepted.
2. **bug, R (btree):** `==` on two optional references is refused: `v.first() == Some(&b)`. `string? == string?` works,
   and reference.md says `Option` compares when its contents do.
3. **bug, cosmetic, R (codec):** `grail fmt` joins a multi-line record literal but keeps the trailing comma:
   `P { x: 1, y: 2, }`.
4. **limitation, R (btree):** a `&mut` cursor cannot walk down a tree in a loop (`node = &mut node.kids[0];`). Refused for
   `while`, `loop`, a method returning `&mut Node`, and a `Box` list. Not in deliberate-limits.md; reference.md L789
   ("Loops may replace a holder whole between iterations") suggests it works.
5. **poor-message, R (btree):** the "loop backedge consumes entry storage" error has no code, names no variable, points at
   the closing brace, and advises what the code already does.
6. **poor-message, R (btree):** `(i, found) = f();` -> "expected `;`, found `=`", with no hint that tuples unpack only with `:=`.
7. **poor-message, R (http):** E0004 on `r: u64 = nothing();` is reported on the NEXT statement, which is correct code.
8. **poor-message, R (codec):** a trap in a `match` arm reports the line of the `match`, not of the failing call, and the
   note shows the compiler's build path.
9. **poor-message, R (codec):** the E6221 caret sits past the allocating expression (under the `;` after `to_string()`),
   with no suggested fix.
10. **poor-message, R (clib):** `?? |err| return error(..)`: following the first error's advice gives a second error;
    neither says `??` does not pass the error on, or names `.context` / `match`.
11. **poor-message, T (clib):** `stats.cptr_mut()` on an uninitialised C struct is E0006; the help does not mention the
    accepted `(&mut stats).cptr_mut()`.
12. **doc, R (http):** standard-library.md L229 still says `sleep_ms` answers a `WaitError` that must be handled. Left over
    from the `sleep` split.
13. **doc, T (http):** the shutdown recipe in concurrency.md does not say to close the listener before the scope drains.
    With a `defer` outside `task_scope`, the kernel keeps accepting clients nobody will serve.
14. **doc, R (btree):** the `grail explain E0008` sample uses removed `u64[1]` syntax and never reaches E0008.
15. **doc, T (codec):** a constant `[]u8[1, 2]` literal is accepted in `$no_alloc` code; no page the tester read says so.
16. **doc, R text conflict, T behaviour (clib):** book ffi.md L204 says a `lib` input is requested when parsed; docs/ffi.md
    L22 says only when a call is emitted. The tester's experiment supports docs/ffi.md.
17. **doc, table R, output T (clib):** docs/ffi.md L883 maps `R *` to `CPtr`; bindgen emitted `CMutPtr` for a non-const `R *`.

## Reviewer's question (not a tester item)
With `Ord: Eq`, a generic `K: order::Ord` `==` on two NaN `f64` keys is `false`, although float-ord.md describes `Ord` as a
total float order. A NaN key in an `Ord`-keyed tree can then never be found. Intended? If so, document it beside the bound.
