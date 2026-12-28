# Phase 8 newcomer Trial 14 — Gate 5 (2026-12-28 UTC)

**4/4 official PASS; NOT CLEAN. Clean streak 0/2. Stopped before Trial 15.** All four submissions also passed formatting and warning-denied checks without cache. All four initial and final tester configurations matched; no fallback observed. No repairs to submissions. The four journals are reproduced in full below.

| Task | Doc | Limitation | Bug | Poor-message | Counted items |
|---|---:|---:|---:|---:|---|
| `clib_cli` | 1 | 1 | 0 | 1 | D1, L1, P1 |
| `generic_btree` | 3 | 1 | 0 | 1 | D2–D4, L2, P2 |
| `zero_alloc_codec` | 1 | 0 | 0 | 0 | D5 |
| `http_server` | 2 | 1 | 0 | 0 | D6–D7, L3 |
| **Total: 12** | **7** | **3** | **0** | **2** | **No clean tasks** |

These are **friction items**, not twelve failed commands. The four testers' doc sections contain seven separate questions: the B-tree section raises three and the HTTP section two. Each limitation is counted once, including documented restrictions that influenced API choice or narrowed the supported domain. L2 is outside the two required instantiations; it is not a failure of either run. P1 is a standard-library message and P2 a compiler diagnostic. Successful alternatives, including the tester's explicit empty-path check, do not erase them. The book contradiction D5 alone rules out a clean trial, regardless of how the design caveats are grouped.

## Results and provenance

| Task | Official result | fmt | check | Fresh Borg session |
|---|---|---:|---:|---|
| `clib_cli` | PASS [clib_cli]: 2 data files + missing-file clean error PASS (rc 0) | 0 | 0 | `01a2bd6c-28bd-7118-bf70-80a19312e09a` |
| `generic_btree` | PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true) (rc 0) | 0 | 0 | `01a2bd6c-28d6-752f-8abe-7f15165cf08d` |
| `zero_alloc_codec` | PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4) (rc 0) | 0 | 0 | `01a2bd6c-28e4-7f64-96cf-23e413915764` |
| `http_server` | PASS [http_server]: port=32929, 4 routes + graceful exit 0 PASS (rc 0) | 0 | 0 | `01a2bd6c-28f1-71e2-96d6-9cffd4da928a` |

## Trial controls

- Phase 8 newcomer trial 14, independent coordinator `01a2bd6b-43e9-7507-92b9-d98f9bd2a382`. The Gate 5 test in `docs/design/design-completion.md:335,353` is two consecutive clean trials. Four successful programs alone do not constitute a clean trial. Replays below are for adjudication, not new trials.
- `archlinux` only (`SDL_AUDIODRIVER=dummy`), `GRAIL_HOME=/home/shulgin/grail/.work/t14-docs/checkout` at clean Git HEAD `7238e33309e930371e34b06e34768fd1f1d83fc2`; dev `GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail` (`f927d63e7`), SHA-256 `6f6a7891d5d0f4e1c0b9958938257919fe4829d45dc3f83807d87ed6db1872b8`. Checkout and compiler read-only. Pin and setup evidence: `logs/setup.txt`; final pin checks: `logs/final-pins.txt`.
- One parallel batch of four fresh, separate sessions, all `openai/gpt-6.3-astra`, effort `max`, speed `standard`. Spawn receipts and exact assignments in `logs/testers.json`. Checked each initial message against its assigned verbatim `brief` from `tests/design-completion/newcomer-p5/tasks.json` plus the same controls. Collected via `borg.wait_agent`; checked final model, effort, speed and session ID with `inspect_agent` against spawn metadata and checked session history for model switching/fallback. No fallback observed (`logs/<task>-receipt.json`).
- Separate workspaces `/tmp/p9-astra-t14-<task>/` with private `tmp/` and `cache/`. Only user-facing `book/, docs/reference.md, docs/ffi.md, docs/authority.md, docs/style.md, docs/testing.md, docs/packages.md, docs/diagnostics.md, docs/contracts-guide.md, docs/deliberate-limits.md` and that tester's own files/fixtures were permitted; no grader, implementation sources, solutions, coaching, other testers or prior results. CLI fixture: `cc -O2 -c` on the pinned `mini_crc.c` next to `mini_crc.h`, `ar rcs` for `libmini_crc.a`, byte-compared header. No C source supplied to tester.
- After completion, copied `main.grl` and `friction.md` unchanged to `/tmp/p9-astra-t14/graded/<task>/`. From `$GRAIL_HOME` ran `bun tools/grade-newcomer-p5.mjs --task <task> --dir <copy> --compiler "$GRAIL_COMPILER"`. The official CLI grader builds its own C fixture in the copy. In each copy ran `"$GRAIL_COMPILER" fmt --check main.grl` and `"$GRAIL_COMPILER" check --deny-warnings --no-cache main.grl`. No source fixes or reformats by coordinator. Columns fmt/check give exit status; zero is success.
- Classification is by distinct observed cause. A workaround or subsequent success does not erase Grail friction; a tester error does not excuse a misleading diagnostic. Ordinary learning or a mistake with correct available guidance and an adequate diagnostic is not itself a Grail failure. All raw entries, including tool issues and tester mistakes, are preserved below.

## Independent adjudication

All locations refer to the pinned checkout unless they identify a submission. `audit/controls/`, `audit/texts/`, `audit/http/` and `audit/boundaries/` on the peer hold coordinator-only replays, with sources and `replay.log` alongside them. Commands: `audit/replay-commands.txt` and `audit/boundaries/commands.txt`. The original scratch evidence remains under each tester's workspace. The implementation references below were checked by the coordinator **after** the four testers had finished, not supplied to testers. Borg delivered the completions as team events; `wait_agent` ultimately reported all four completed and none outstanding (`logs/wait.json`). Each session had one assignment; the recorded tool calls use the peer for shell work and showed no grader or other solution access.

### `clib_cli`

- **D1 — doc, C record out-parameters.** The out-parameter introduction at `docs/ffi.md:471–476` presents a handle or bare pointer. The actual list includes `$c struct` at 496–504. Lines 505–517 distinguish zeroed backing storage from an initialized, readable value; 518–523 again say a record without an initializer is rejected where used. This is a real discoverability/wording problem, not an assertion that the full section forbids records. State up front that a record slot is valid for a fill call, not for reading before it. `book/chapters/ffi.md:45–51` and the successful `mut stats: MiniStats;` / `mini_stats(&data, &mut stats)` resolve the question. No six-field initializer was needed.
- **L1 — limitation, control of failures on the simple CLI/host path.** `book/chapters/host-io.md:3–14,25–36,42–60` explicitly distinguishes the fixed-arity entry point and raw host I/O from `env::args()` and `fs::read`. The tester avoided the former pair, not a crash in their CLI. I verified that the argument example prints `usage: ./arguments argument` and exits 2 for zero or two arguments; that means no application-controlled missing-argument message in that form, not a missing usage diagnostic. More consequentially `host::read_file("absent")` printed `error: runtime abort` at `lowread.grl:3:5`, rc 134. Count the logged API-choice constraint once, not the arity check as a separate defect. Recoverable file I/O works; no undocumented runtime bug inferred.
- **P1 — poor-message, empty path.** The exact pre-fix program printed `error: cannot read file: : not found` (rc 1). Removing the application's `.context("cannot read file")` still gave `error: : not found`; `missing` gave `error: missing: not found`. `lib/fs.grl:35–38` formats a path followed by a colon even when the path is empty. The invisible path is Grail's, not invented by the app. Quote or label that case. The delivered program checks the empty argument separately and prints `error: cannot read file: empty path`. An empty **file** is a separate successful case.
- **Not Grail:** first long `println` differed from style; `fmt --check` showed a correct diff, `fmt` fixed it. The original empty-argument assertion checked only a prefix and was tightened. These are tester formatting/test-quality issues, not reasons to discount P1. The input header, raw-compiler help, first type check, link, CRC/FNV checks and 13-case suite succeeded; reading the entire file is an application choice, not a separate finding.

### `generic_btree`

- **D2 — doc, `&string`, `&str` and a generic `&K`.** `book/chapters/views.md:20–23` says a literal passes as `&string`; `bytes-and-text.md:11–22` describes literals and borrowing as `&str`. `docs/reference.md:193–201` distinguishes owned text from the view but does not connect these cases to `K = string`. These claims need connecting, not a blanket claim that one example won't compile. In `audit/texts/`, the literal checked with both parameter spellings, and `same<string>(&name, "hi")` and `same<string>(&name, &name)` both checked. The submitted lookup with `&names[i]` worked.
- **D3 — doc, recursive node storage.** `book/chapters/records-and-vectors.md:14–22` discusses element buffers and possible indirection; `docs/reference.md:886` describes recursive drop. Neither answers directly whether a vector is sufficient indirection for the recursive field. It is: `children: []Node<K, V>` (submission lines 12–16). This is a missing concrete rule/example, not a rejected type.
- **D4 — doc, returning a vector of named-lifetime borrows.** `book/chapters/ownership.md:156–160`, `iteration.md:48–56` and `docs/reference.md:176–181,807–816` give related ingredients, not the explicit `fn in_order<a>(&a self) -> []&a K` and `&mut []&a K` accumulator combination. The tester had to infer it. The implementation works (lines 74–84,119–124). A small example should also show what indexing the resulting vector returns.
- **L2 — limitation, `Ord` does not guarantee that IEEE equality identifies a key.** `book/chapters/generics.md:181–188` documents both the `Eq` super-interface and `NaN != NaN` despite an ordering for NaNs. This is not the old missing-`Eq` problem. The tester explicitly narrowed the generic key domain (line 87) but did not instantiate floats. Count the restriction on the generic API, not a failed required lookup. On a scratch copy with only `main` replaced, inserting `f64::from_bits(0x7ff8000000000000)` twice printed `NaN==NaN false, found false, inserted again true, count 2`. This is a consequence of using `==` for key identity outside the stated precondition, not a Grail miscompile. Both requested types work.
- **P2 — poor-message, wrong expectation and position.** Replayed the six-line `refs.grl` from the journal: `assert(keys[0] < keys[1]);` for `[]&string` gives E0004 at **5:29** on `)` with `expected u64, found &&string`. There is no missing integer operand. The useful diagnostic would identify the extra borrow on the operands and show `keys[0].* < keys[1].*`. The latter checks (rc 0). One finding, not two for the initial and the minimized cases.
- **Not Grail:** forgetting the extra reference in the assertion is the tester's mistake (`records-and-vectors.md:58–61`); the diagnostic is independently poor. The quote in the setup log, a long literal, and `diff` returning 1 for an expected difference are not Grail failures. Neither the core generic comparisons nor the `order::Ord` bound needed a workaround. The overwrite tests and supplemental ascending/descending checks passed.

### `zero_alloc_codec`

- **D5 — doc, contradictory shared-match rules.** `book/chapters/enums-and-errors.md:327–329` says payloads are bound as references and using one after reassignment is rejected. This omits the plain-value exception stated at 290–298 and `docs/reference.md:514–518`. Through `&`, concrete numbers, `bool`, `char`, typed enums and raw pointers copy; non-scalar or generic payloads borrow. `&mut` is different. In `encode(pkt: &Packet, ...)`, passing `value` to `store_u32_be` works; changing just that use to `value.*` was refused at 34:40 (`* requires a typed reference`). The ambiguity was real even though the tester chose correctly.
- **Not Grail:** T1, bare `assert` used as an arm expression in four places. Replayed both snapshots: rc 1 pointing at `assert` at 75:19 and 93:19 with the correct braced replacement; rc 0 with braces. `enums-and-errors.md:263–267` explicitly gives the rule. Formatting, byte comparisons, effect checks (`computed alloc 0`), native and checked execution caused no further friction. The effect result is not a process-wide allocation measurement.

### `http_server`

- **D6 — doc, concrete TCP write outcome.** `book/chapters/standard-library.md:100–103,155–170` gives `io::Error!bool` but discards the bool in the example and says “writes every byte.” Lines 294–300 are in the `net` discussion. `docs/reference.md:1380–1384` describes the `io::Write` interface, not an inconsistent declaration of the inherent method. The public text does not clearly distinguish `true` (all bytes), `false` (incomplete write) and an error for a stopped wait. Confirmed in `lib/socket.grl:240–244,495–506`; the trait implementation at 559–586 returns unit or an error. `?` alone does not establish a full concrete write. API selection itself is explained at book lines 80–86.
- **D7 — doc, disconnect/SIGPIPE behavior.** The tester explicitly searched the allowed material and had to exercise disconnects. No SIGPIPE policy was found there. This is a separate question from the returned bool: can the process terminate instead of returning? The pinned Linux runtime ignores SIGPIPE at initialization (`compiler/os-linux.grl:352–368`). Document the behavior and its platform scope. No observed signal death. No separate item for hand-writing the requested small HTTP routes.
- **L3 — limitation, no per-call write timeout.** The socket chapter at 101–103,115–121 explicitly documents the asymmetry. Read/accept take a timeout; inherent `write_all` does not. The tester bounded request time, headers and response size to manage draining. That is not itself a deadline on a blocked write. Scope cancellation/deadlines exist (`book/chapters/concurrency.md:371–373,416–421`); no hang or missing overall cancellation support alleged.
- **Not Grail:** M1 was application-level framing. The early server returned `bye` with only 3 of 8192 body bytes supplied. Reproduced with the tester's `post.py` (early `True`, assertion rc 1). The final build drained the body (early `False`, rc 0); `wire.py` also confirmed refusing a new connection and finishing the in-flight response. The potential oversized-header boundary was another application check corrected at the same time. Header cap, three-second read policy, one request per connection, query handling and omitted general HTTP features are app scope. The 384-echo check used up to 12 concurrent echo clients; it is not proof of unbounded resource safety. No tester-reported traps, leaks, compiler errors or confusing diagnostics.

## Grading receipts

Combined output from each grading run (the per-command stdout, stderr and exit codes are also in `logs/<task>/`). The two SHA-256 lines per task are the input files; the OK lines verify those bytes after grading.

### clib_cli

````text
2026-12-28T16:15:28Z
cddf201c237a9e9a4238a141519925f4b4d5a6bebdd9001dd61b26e8f7fa4cfb  /tmp/p9-astra-t14/graded/clib_cli/main.grl
295b526e544217a82f48c481edcbebc88c5ef53539f5374606cf8759c4eac564  /tmp/p9-astra-t14/graded/clib_cli/friction.md
official: bun tools/grade-newcomer-p5.mjs --task clib_cli --dir /tmp/p9-astra-t14/graded/clib_cli --compiler /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail 
PASS [clib_cli]: 2 data files + missing-file clean error PASS
fmt: /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail fmt --check main.grl 
check: /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail check --deny-warnings --no-cache main.grl 
ok
official	0
fmt	0
check	0
/tmp/p9-astra-t14/graded/clib_cli/main.grl: OK
/tmp/p9-astra-t14/graded/clib_cli/friction.md: OK
   38  1172 main.grl
  362 18720 friction.md
  400 19892 total
2026-12-28T16:15:33Z
````

### generic_btree

````text
2026-12-28T16:15:50Z
695ca43d5d1dc55fb0ba5a10a4cff35a13753d523a853582470d52f573098c32  /tmp/p9-astra-t14/graded/generic_btree/main.grl
924502d6ea546bc3dd3fba302929bc527ace5d5bc1914bcb9ccc35707637c83d  /tmp/p9-astra-t14/graded/generic_btree/friction.md
official: bun tools/grade-newcomer-p5.mjs --task generic_btree --dir /tmp/p9-astra-t14/graded/generic_btree --compiler /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail 
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
fmt: /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail fmt --check main.grl 
check: /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail check --deny-warnings --no-cache main.grl 
ok
official	0
fmt	0
check	0
/tmp/p9-astra-t14/graded/generic_btree/main.grl: OK
/tmp/p9-astra-t14/graded/generic_btree/friction.md: OK
  188  5258 main.grl
  411 14949 friction.md
  599 20207 total
2026-12-28T16:15:58Z
````

### zero_alloc_codec

````text
2026-12-28T16:15:04Z
f78828b0f46b306df46ee8a83ff72e61c18449b73da5120b9c5b6b456bb7a8c1  /tmp/p9-astra-t14/graded/zero_alloc_codec/main.grl
41d51cd516ab49b4db36946e01f5955fba5e0318b236b1a28053543504064b93  /tmp/p9-astra-t14/graded/zero_alloc_codec/friction.md
official: bun tools/grade-newcomer-p5.mjs --task zero_alloc_codec --dir /tmp/p9-astra-t14/graded/zero_alloc_codec --compiler /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail 
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
fmt: /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail fmt --check main.grl 
check: /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail check --deny-warnings --no-cache main.grl 
ok
official	0
fmt	0
check	0
/tmp/p9-astra-t14/graded/zero_alloc_codec/main.grl: OK
/tmp/p9-astra-t14/graded/zero_alloc_codec/friction.md: OK
  131  3510 main.grl
  212  9366 friction.md
  343 12876 total
2026-12-28T16:15:07Z
````

### http_server

````text
2026-12-28T16:16:44Z
f3db6a2f5f554d0adfa5606d2f48ea2c6264272121f03aa1df96a019c7d9b930  /tmp/p9-astra-t14/graded/http_server/main.grl
4ca9dd031dbcac48b53862543cf28d09ae980124f2efeeeb7f343b4d23e876ee  /tmp/p9-astra-t14/graded/http_server/friction.md
official: bun tools/grade-newcomer-p5.mjs --task http_server --dir /tmp/p9-astra-t14/graded/http_server --compiler /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail 
PASS [http_server]: port=32929, 4 routes + graceful exit 0 PASS
fmt: /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail fmt --check main.grl 
check: /home/shulgin/grail/.work/gate4-f927d63e7/checkout/.work/native/9affae359f88029863f223c2/grail check --deny-warnings --no-cache main.grl 
ok
official	0
fmt	0
check	0
/tmp/p9-astra-t14/graded/http_server/main.grl: OK
/tmp/p9-astra-t14/graded/http_server/friction.md: OK
  129  3917 main.grl
   88 11632 friction.md
  217 15549 total
2026-12-28T16:16:47Z
````

## Verbatim friction archive

The full 74,862-byte report including all four verbatim `friction.md` journals (`clib_cli` 18,720 bytes, `generic_btree` 14,949 bytes, `zero_alloc_codec` 9,366 bytes, `http_server` 11,632 bytes) is archived on `archlinux` at `/tmp/p9-astra-t14/newcomer-trial-phase8-t14.md` (SHA-256 `b385cb6c97c66fba529cd7eba86a063a25a23fccc994f3f7cb2c19f827c881b3`).
