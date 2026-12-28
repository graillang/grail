# Gate 5 newcomer trial — Phase 8, Trial 13 (`f927d63e7`)

**4/4 official grader PASS. Not clean. STOP before Trial 14.** Five Grail friction entries remain: four documentation items and one limitation. All four tasks encountered at least one product item. L335 and L353 require two consecutive clean trials; the current streak is **0/2**. Do not start T14 until the items are addressed. No T14 was launched.

## Protocol and evidence

Session `01a2bd51` assigned four fresh, isolated testers on `archlinux` (`openai/gpt-6.3-astra`, `max`, standard speed, no fallback). Each worked from the user-facing book and docs plus task fixtures, without grader access, prior solutions or coaching. `t13-agents.json` records the separate sessions and briefs. The trial used the **dev** compiler `9affae359f88029863f223c2/grail` (SHA-256 `6f6a7891d5d0f4e1c0b9958938257919fe4829d45dc3f83807d87ed6db1872b8`). A grader's `--release` below is a program build mode, not a second trial or the `grail-release` executable.

`grade.sh` records `bun tools/grade-newcomer-p5.mjs --task <task> --dir <copy> --compiler <dev>`, `fmt --check` and `check --deny-warnings --no-cache`. Session `01a2bd5d` checked the supplied receipts, all four original/submission hash pairs and all four friction-file hashes. No submissions were changed or regraded. See `t13/<task>.{grade,rc,verify,sha256}` and `t13/<task>/{main.grl,friction.md}`.

| Task | Tester session prefix | Official grader | rc / verify | Grail doc | Limitation | Bug | Poor message |
|---|---|---|---|---:|---:|---:|---:|
| `clib_cli` | `01a2bd52-e533` | PASS · 2 data files + missing-file clean error | 0 / ok | 1 | 0 | 0 | 0 |
| `generic_btree` | `01a2bd52-e513` | PASS · native + `--release`, `OK u64=50 str=10 sorted=true` | 0 / ok | 1 | 0 | 0 | 0 |
| `zero_alloc_codec` | `01a2bd52-e522` | PASS · native + `--release`, `OK roundtrip=3 errors=4` | 0 / ok | 1 | 1 | 0 | 0 |
| `http_server` | `01a2bd52-e502` | PASS · port 44957, 4 routes + graceful exit 0 | 0 / ok | 1 | 0 | 0 | 0 |
| **Total** | **4 fresh** | **4/4 PASS** | **4/4** | **4** | **1** | **0** | **0** |

## Itemized friction — all four logs

The headings below are the testers’ labels and titles, verbatim apart from heading marks and numbering. The last column records scope and disposition. Raw totals: **11** entries (5 doc, 5 limitation, 1 bug, 0 poor-message). These include a supplied-fixture documentation note, four wrapper-quoting mistakes and one tester application bug. Those six are retained below, not attributed to Grail. Including the fixture yields six non-tester entries. The two codec entries concern one incident but record distinct issues.

| Task / source line | Logged item | Scope and evidence |
|---|---|---|
| `clib_cli` L14 (`t13/clib_cli/friction.md#L14`) | limitation — tester invocation typo, not a Grail problem | Tester · Python regex escape warning; search succeeded. Use a raw string. |
| `clib_cli` L24 (`t13/clib_cli/friction.md#L24`) | doc — entry-point return list omits `!()` | **Grail** · `docs/reference.md:1604` lists `()` and `u64` only. Add `!()` or cross-link `:958` and `book/chapters/host-io.md:12`. The CLI used it successfully for recoverable errors. |
| `clib_cli` L82 (`t13/clib_cli/friction.md#L82`) | doc — supplied fixture convention, not a Grail defect | Fixture · `mini_crc.h` does not specify `mini_stats` status or empty extrema. The tester observed zero on success and `min=0 max=0` for empty input. State those conventions in the fixture. |
| `generic_btree` L12 (`t13/generic_btree/friction.md#L12`) | limitation — my command quoting mistake, not a Grail issue | Tester · Python regex escape warning; search succeeded. Use a raw string. |
| `generic_btree` L22 (`t13/generic_btree/friction.md#L22`) | doc — conflicting vector pop descriptions | **Grail** · `book/chapters/records-and-vectors.md:39,49–51` says an empty `pop()` returns `None`; `:89–90` says it stops the program. Distinguish `pop()` from `pop().expect(...)` and indexing. Tester used `remove(i)` at known valid indices. |
| `zero_alloc_codec` L12 (`t13/zero_alloc_codec/friction.md#L12`) | `limitation` — tester quoting mistake in Python wrapper, not Grail | Tester · Python escape warning and `\b` interpreted as backspace; search repeated with a raw string. |
| `zero_alloc_codec` L29 (`t13/zero_alloc_codec/friction.md#L29`) | `limitation` — explicit `panic` allocates in a `$no_alloc` test | **Grail** · E6221 at `main.grl:94:18,112:18` on the first draft: `panic("…")` reaches `rt_task_fail → rt_lit → rt_alloc_unzeroed`. Boolean result matches followed by `assert` passed without an exemption. Correct diagnostic; the allocation restriction still cost a rewrite. |
| `zero_alloc_codec` L55 (`t13/zero_alloc_codec/friction.md#L55`) | `doc` — finding the distinction between `panic` and `assert` | **Grail** · The effects guidance did not explain that explicit literal `panic` allocates here while boolean `assert` and the tested `.expect("literal")` pass. Add a worked comparison near `book/chapters/refinements.md:241–260` or to E6221 guidance; no general allocation guarantee inferred. |
| `http_server` L12 (`t13/http_server/friction.md#L12`) | limitation — my command quoting, not Grail | Tester · Python regex escape warning; search succeeded. Use a raw string. |
| `http_server` L22 (`t13/http_server/friction.md#L22`) | doc — `socket::Listener.shutdown` signature and effects | **Grail** · `book/chapters/concurrency.md:330–336`, `standard-library.md:88–117` and `docs/reference.md:1366` lack the full shutdown contract. Give `shutdown(&self) -> io::Error!()` (`lib/socket.grl:653`), pending `accept` behavior, refusal of new connections and required final close. E6200 correctly prompted `.ignore()`; new connections were refused while requests drained. |
| `http_server` L52 (`t13/http_server/friction.md#L52`) | bug — my HTTP handler closed with unread POST data (not Grail) | Tester application · Closing with unread bytes on a 12,288-byte POST reset the connection. Draining `Content-Length` within the deadline gave `bye`, clean EOF and exit 0. Not a Grail failure. |

## Decision

Correct the entry-point summary, vector example, listener contract and allocation guidance, and address the codec limitation before another fresh trial. Clarify the supplied C fixture separately. A successful workaround or a replay of these submissions does not make T13 clean. **L335 / L353 remain open; STOP before T14.**
