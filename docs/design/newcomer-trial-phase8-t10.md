# Gate 5 Newcomer Trial — Phase 8, trial 10 (`0cb491685`)

*Run by session `01a29afd` on 2026-12-24 against `main` `0cb491685` (compiler build `4cf85f05`, unchanged from trial
9: the trial-9 fixes were documentation only). Same protocol, tasks and grader; four new testers
(`newcomer-p8-t10-*`) in `/tmp/newcomer-p8-t10/`.*

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS | 2 | 1 | 0 | 0 | 3 |
| generic_btree | PASS | 0 | 1 | 0 | 1 | 2 |
| zero_alloc_codec | PASS | 0 | 0 | 0 | 0 | **0** |
| clib_cli | PASS | 0 | 0 | 0 | 0 | **0** |
| **Total** | **4 / 4** | **2** | **2** | **0** | **1** | **5** |

Trials 1-10: 14 / 9 / 8 / 7 / 5 / 7 / 4 / 5 / 4 / 5. **Not clean.** zero_alloc_codec is clean for the third trial in a
row and clib_cli for the third time (trials 2, 5, 10; the trial-9 FFI/`fs::read` doc gaps it hit are closed).

## Items
1. **limitation (generic_btree): `order::Ord` does not include `ops::Eq`** — owner decision (10th tester in a row).
2. **poor-message (generic_btree, minor): E0014 reported for 2 of 3 `==` uses on `K`** (the one in a later branch of
   `insert_nonfull` got none). Harmless, since one fix covers all, but a reader counting errors is misled.
3. **limitation (http_server): no way to wake a waiting `accept` without also cancelling in-flight handlers** — the
   documented pattern (accept with a short timeout + stop flag) works but polls. Same as trial 1 item 3; this is
   now the only recurring item besides `Ord`/`==`. Wanted: closing a listener (or cancelling one task) from another
   task, or a documented statement that polling is the intended design.
4. **doc (http_server): two `Listener` types with different `port()` signatures** — `authority::Listener::port() ->
   Error!u64` (docs/authority.md L55) vs `socket::Listener::port() -> u64` (standard-library.md L95). Not a
   contradiction, but neither page names the other type; a reader who finds authority.md first is confused.
5. **doc (http_server): no worked accept → read → write → close example** — the socket section's example binds and
   closes a listener only; `stream.read`/`write_all`/`close` are listed in prose, and `grail guide` has no
   networking card.
