# Gate 5 Newcomer Trial — Phase 8, trial 7 (`bc6f47b17`)

*Run by session `01a29afd` on 2026-12-24 against `main` `bc6f47b17` (compiler build `0f68c4e0`), after the trial-6
fixes. Same protocol, tasks and grader; four new testers (`newcomer-p8-t7-*`) in `/tmp/newcomer-p8-t7/`.*

Spot-checked first: `lines.get(0) ?? ""` prints `[a]` and `lines.get(9) ?? "none"` prints `[none]`; `return ok(())`
in `fn main() -> !()` explains how a `!()` function succeeds; `to_be_bytes` points to `store_u32_be` / `load_u32_be`.

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS | 0 | 0 | 0 | 1 | 1 |
| generic_btree | PASS | 0 | 1 | 0 | 0 | 1 |
| zero_alloc_codec | PASS | 0 | 1 | 0 | 0 | 1 |
| clib_cli | PASS | 1 | 0 | 0 | 0 | 1 |
| **Total** | **4 / 4** | **1** | **2** | **0** | **1** | **4** |

Trials 1-7: 14 / 9 / 8 / 7 / 5 / 7 / 4 items — the lowest so far, one item per task. **Not clean.**

## Items
1. **poor-message (http_server), reproduced: calling a `&mut self` method on an immutable owned parameter.**
   `fn handle(stream: S) -> u64 { mut buf: [8]u8 = [0; 8]; stream.fill(&mut buf) }` → `E0005 owned storage mutation
   requires mut`, caret on `&mut buf` (which is already `mut`) and no help line. Wanted: the caret on `stream` and
   "declare the parameter `mut stream: S` (the method takes `&mut self`)".
2. **limitation (zero_alloc_codec): an `if` without `else` as a match-arm body needs braces**
   (`Err(e) => if e == CodecErr::BufferFull { n += 1; },` → "this arm body is a statement, so it needs braces: write
   `Pat => { if ... }`"). The message gives the exact fix; enums-and-errors.md says an `if`/`else` is a valid arm body
   but not that one without `else` is refused. Either accept a unit `if` arm (as `return`/`break` already are) or
   state the rule beside the `if`/`else` sentence.
3. **limitation (generic_btree): `order::Ord` does not include `ops::Eq`** — owner decision (7th tester in a row).
4. **doc (clib_cli), confirmed: spliced paragraph in host-io.md L14-L19.** The trial-4 fix inserted the `fs::Error`
   paragraph in the middle of "... or use `authority::Root::stderr()` / `host::write_fd(2, bytes)`. More general host
   [fs::Error paragraph] access is explicit through `host`."

Process note: the http_server tester's file-write tool resolved a relative path against `/home/shulgin/grail` and
briefly created untracked `main.grl` / `exp.grl` there; it deleted them and read nothing (checked: no stray files in
the main checkout). Future prompts give absolute paths only.
