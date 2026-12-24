# Gate 5 Newcomer Trial — Phase 8, trial 4 (`9a2f7fe2c`)

*Run by session `01a29afd` on 2026-12-24 against `main` `9a2f7fe2c` (compiler build `22d2e727`), after the
trial-3 items landed. Same protocol, tasks and grader; four new testers (`newcomer-p8-t4-*`) in
`/tmp/newcomer-p8-t4/`, reading only `book/` and `docs/` (no `docs/design/`).*

Trial-3 fixes spot-checked first: generic `self.m(self.field)` now compiles (reduced case prints 0) while
`self.take(&self.v)` with a `&mut self` method is still refused (E0008); every `book/examples/*.grl` passes
`grail fmt --check`.

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS | 1 | 0 | 0 | 0 | 1 |
| generic_btree | PASS | 0 | 1 | 0 | 0 | 1 |
| zero_alloc_codec | PASS | 2 | 0 | 0 | 0 | 2 |
| clib_cli | PASS | 3 | 0 | 0 | 0 | 3 |
| **Total** | **4 / 4** | **6** | **1** | **0** | **0** | **7** |

Trials 1-4: 14 / 9 / 8 / 7 items. **Not clean.** For the first time there are no bugs and no poor messages: every
remaining item is documentation, except the `Ord`/`==` limitation, which waits on the owner's decision.

## Items
1. **doc (http_server), confirmed: truncated sentence in standard-library.md L78** — "A listener is made with"
   runs straight into "Which networking API to use: ..." (an edit from the trial-3 doc pass cut the sentence).
2. **limitation (generic_btree): `order::Ord` does not include `ops::Eq`.** Docs and message are now good; it is
   the only reason this task is not friction-free. Owner decision (`Ord: ops::Eq`, as in Rust, or keep the split).
3. **doc (zero_alloc_codec), confirmed: refinements.md L241/L244 put `$no_alloc` / `$no_panic` on their own line
   above `fn`**, which `grail fmt` rewrites to one line (`$no_alloc fn ...`); also reported at generics.md L236.
   Book fenced blocks are compile-checked but not format-checked.
4. **doc (zero_alloc_codec): no example of matching one error variant and ignoring the rest**
   (`match r { Err(.TooShort) => .., Err(_) => {}, Ok(_) => {} }`); the chapter says `_` is refused for a result,
   and the compiler's help gave the fix.
5. **doc (clib_cli): `return error("msg")` adds its own `error: ` prefix**; host-io.md L13 doesn't say so, so
   `error("error: ...")` prints `error: error: ...`.
6. **doc (clib_cli): no page says an `fs::Error` formats in an f-string, or that its text already names the path**
   (`/nonexist: not found`).
7. **doc (clib_cli, minor): the formatter's 100-column limit** is stated only in docs/style.md; the tester
   looked elsewhere after `fmt --check` reformatted a 120-column `println`.
