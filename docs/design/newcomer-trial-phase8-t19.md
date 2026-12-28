# Grail Phase 9 · Gate 5 · newcomer trial 19

**NOT CLEAN — stop; Trial 20 was not started.** Clean streak 0/2. All four programs passed the official grader on their first and only grading runs. The CLI failed the independent format check at `frozen/clib_cli/main.grl:29`. All four strict checks passed. There are also independently reproduced product findings. No submission was repaired or substituted.

| Task | Official | fmt --check | strict / no-cache | Doc | Limitation | Bug | Poor message |
|---|---|---|---|---:|---:|---:|---:|
| `clib_cli` | PASS | **FAIL (1)** | PASS | 1 | 0 | 0 | 0 |
| `generic_btree` | PASS | PASS | PASS | 2 | 1 | 0 | 1 |
| `zero_alloc_codec` | PASS | PASS | PASS | 0 | 0 | 0 | 0 |
| `http_server` | PASS | PASS | PASS | 7 | 1 | 1¹ | 6 |
| **Total** | **4/4** | **3/4** | **4/4** | **10** | **2** | **1¹** | **7** |

¹ The compiler duplicated a warning in the isolated HTTP replay, not in the tester’s original output. Strict audit totals include it; tester-only bug count is zero. No runtime or wrong-code defect established. The HTTP tester **did** see the misleading E0002 explanation; the coordinator verified that its example fails.

**Rule and units.** `docs/design/design-completion.md:335,353`: “Passes when two trials in a row have zero doc/limitation/bug/poor-message failures.” `tests/design-completion/newcomer-p5/tasks.json:3-7` requires all four and an honest classification. In addition the owner requires all 12 checks, blindness and the exact pin. Any one failure suffices. One doc issue per affected task and distinct missing contract/topic, not per search or compile. D3 affects two tasks: **9 distinct doc items, 10 task occurrences**. Limitations require an actual change in implementation to supply missing functionality, not a syntax guess alone. Poor-message sites count once per original source site, not again per rerun or format. A false documentation promise and the diagnostics that break the prescribed workflow are different remedies; totals are not independent root causes. Grade failures are separate. Uncertainty, tester-authored bugs, runner configuration and non-required functionality are adjudicated below, not silently discarded.

## Provenance and isolation

Owner directive `2yes`. Coordinator `/root/phase9-astra-t19-2` (`01a2be7e-22f3-799c-bdf4-4ef0d5f858c0`). Trial root `archlinux:/tmp/p9-astra-t19/` (all paths below relative to that root, except checkout paths). Peer ID `192ede2b6597f0d7eee809c74e3b194b`. Host clock UTC, 2026-12-28. All shell, fixture, grading and replay processes submitted through `borg.exec(host="archlinux")` with `SDL_AUDIODRIVER=dummy`. No local shell or test execution. Session management and command submission are control-plane calls. No writes in the Grail repository.

- Checkout / GRAIL_HOME: `/home/shulgin/grail/.work/gate4-2a323a94f/checkout`; commit `2a323a94f851b4e78de124198324643f61a690c5`.
- GRAIL_COMPILER: `/home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail`, Grail 0.9.0. SHA-256 `d2b5ac622b8a498e5b87cef08e58542f6f507b15508d70c8d2381e340d08358a`. Bun 1.4.5. Preflight, grade guard and postflight agreed. Tracked status empty at both ends; optional Git locks disabled. Read-only mounts block checkout writes, including cache writes.
- Task JSON SHA-256 `1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d`. Official `tools/grade-newcomer-p5.mjs` SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. Sources were not patched. Coordinator-only source references below were never supplied to testers.
- Empty trial root created with private permissions; Bubblewrap 0.13.1 read-only root and private `/tmp` and PID namespace per invocation. Each persistent `live/<task>` was bind-mounted **only** as `/tmp/p9-astra-t19-<task>` in its runner, as cwd. `scratch/<task>` was the runner’s private home/temp/cache backing. No host-side sibling workspaces or shared trial view. Each preflight checked writable cwd, invisible trial root, non-writable checkout, compiler, version and dummy audio. The read allowlist was procedural and transcript-audited, not a claim that the compiler itself never needs its libraries. CLI received only `mini_crc.h` and `libmini_crc.a`, made in `fixture/` using the pinned fixture and grader’s `cc -std=c99 -O2 -Wall -Wextra -Werror -c` and `ar rcs` recipe.
- No prior-trial solutions, hints, grading criteria or follow-ups. Only the exact decoded `brief` plus the procedures and the enumerated 24 Markdown files (`book/*.md`, `docs/*.md`, nonrecursive). No unlisted chapters. Compiler `guide`/`explain` allowed as invocations. Compiler-emitted paths and references in permitted docs were not treated as lookups. Team launched in one batch, first-to-last initial message 48 ms apart. All four overlapped. `wait_agent` used, without coaching, editing or replacement.

### Session receipts

All four: provider `openai`, model `gpt-6.3-astra`, effort `max`, speed `standard` at spawn, list and inspection, during waiting and both sides of grading. No detected fallback, block, replacement, exclusion, coaching, unauthorized lookup or local shell execution. `list_agents` and `inspect_agent(limit=200, include_tools=True)` both used. Pre/post-grade records byte-identical. 12 status samples plus launch and both grading boundaries. This attests to observable session metadata and history, not private provider routing.

|Tester|Session UUID|UTC start → end|Messages|Calls|Remote scripts|
|---|---|---|---:|---:|---:|
|t19-clib_cli|`01a2be7f-5835-7187-8494-ded590a175e3`|21:12:26.429 → 21:15:45.749|18|8|8|
|t19-generic_btree|`01a2be7f-584c-74fe-bade-aa7f7f8c8911`|21:12:26.455 → 21:18:06.776|36|17|15|
|t19-zero_alloc_codec|`01a2be7f-585f-7bc0-977a-a06c757c5f82`|21:12:26.467 → 21:15:56.162|22|10|10|
|t19-http_server|`01a2be7f-586a-7338-bb3a-99817e118efd`|21:12:26.477 → 21:20:08.678|62|30|26|

Inspector tool previews clip long strings. Full public message and tool payloads expanded by session ID via query_history; 138/138 matching roles, one initial user turn each, 65 paired calls/results. All 59 shell submissions matched the exact private runner, host and returned peer ID. Tree #2/38 and HTTP #2/4/64 were session bookkeeping, HTTP #54 did not parse; HTTP #8 defined the audited runner used thereafter. Private temporary files, delivered CLI inputs, own scripts, loopback clients, pinned compiler and named public Markdown only. `receipts/*-journal.json` are the expanded records. Sequence numbers are journal IDs, not inspector array indices. Prompt and brief SHA-256, respectively:

````text
clib_cli 985ff7a788812ac94af5159e551c66a55225ad3847b25b30b209b3ed3f1aced2 17de31a0cdceefb74f490df7b82818fcd019d304b39fac0642466b86597ddf92
generic_btree 93ca228dbc7abb975146124a93742b4e1edc8a8b2c88d20c9e80a980b038fdf9 1f65cb69084677e123b61412a8bbfcf0a0e45c857005bcd740dc02112fa078a7
zero_alloc_codec f501fee5b9230150111328dc984db82f051a860c74250009446346096170106b a9fd5e7b87cd30626b72d46a66afa516697d3cea4fbe82a8748aea7ab3c1c912
http_server 0c770c39aab885149319deb208151d6f9bc83c430741934868a54e991af87a7d f122874ae7f26555c219517b054056c836e160595aba8852ff8cab0bbd26fb3a
````

### Freeze and grading

Each full `live` tree was copied to `frozen/<task>`, hashed, checked against live and independent `grade/<task>` copies and made non-writable. The grader creates files; no grading writes hit frozen. All frozen manifests verified again. Grader flags required by `tools/grade-newcomer-p5.mjs:206–213` (positional arguments would not select a task; explicit compiler avoids buildCompiler). The audit wrapper redirects GRAIL_CACHE_DIR to `scratch/audit/store`, including for the native helper (`tools/native.mjs:28–41`). No LTO overrides in grading. Each receipt below includes cwd, exact arguments, return code and both output channels.

````text
2026-12-28T21:20:25,447507372+00:00
108 manifests/clib_cli.sha256
3819044558f7a3cd1fc14ad5cef157b9e026d0c9a98832c88ae451d5aa2e8a68  manifests/clib_cli.sha256
7.8M	frozen/clib_cli
2 manifests/generic_btree.sha256
5807a995e98336bffa9f5d64977c6ba57c07884df8f8890c2fa2f39607e8cc32  manifests/generic_btree.sha256
16K	frozen/generic_btree
2 manifests/zero_alloc_codec.sha256
f0bc9336fef73b28eb1c70e5b70e70dad52bb3a0ee559b0ba68007e27ac01b4f  manifests/zero_alloc_codec.sha256
8.0K	frozen/zero_alloc_codec
2 manifests/http_server.sha256
cf9d01eb2bd447d70d86fecaaf0d7678ae3b375bbf04de425fa805aac9df2e88  manifests/http_server.sha256
16K	frozen/http_server
2026-12-28T21:20:25,510012180+00:00
````

````text
#!/bin/sh
set -eu
umask 077
export GRAIL_HOME=/home/shulgin/grail/.work/gate4-2a323a94f/checkout GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail SDL_AUDIODRIVER=dummy PYTHONDONTWRITEBYTECODE=1 GIT_OPTIONAL_LOCKS=0
export HOME=/tmp/p9-astra-t19/scratch/audit TMPDIR=/tmp/p9-astra-t19/scratch/audit XDG_CACHE_HOME=/tmp/p9-astra-t19/scratch/audit/.cache
export GRAIL_CACHE_DIR=/tmp/p9-astra-t19/scratch/audit/store
exec bwrap --die-with-parent --unshare-pid --ro-bind / / --dev /dev --proc /proc --tmpfs /tmp --bind /tmp/p9-astra-t19 /tmp/p9-astra-t19 --chdir /tmp/p9-astra-t19 "$@"
````

#### clib_cli

````text
2026-12-28T21:20:35.518070+00:00 cwd=/home/shulgin/grail/.work/gate4-2a323a94f/checkout
$ bun tools/grade-newcomer-p5.mjs --task clib_cli --dir /tmp/p9-astra-t19/grade/clib_cli --compiler /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail
rc=0
stdout:
PASS [clib_cli]: 2 data files + missing-file clean error PASS

stderr:
(empty)

2026-12-28T21:20:37.436466+00:00 cwd=/tmp/p9-astra-t19/grade/clib_cli
$ /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail fmt --check /tmp/p9-astra-t19/grade/clib_cli/main.grl
rc=1
stdout:
would reformat /tmp/p9-astra-t19/grade/clib_cli/main.grl
  first difference at line 29
  -     println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
  +     println(
  +         f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
  +     );

stderr:
(empty)

2026-12-28T21:20:37.437452+00:00 cwd=/tmp/p9-astra-t19/grade/clib_cli
$ /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail check --deny-warnings --no-cache /tmp/p9-astra-t19/grade/clib_cli/main.grl
rc=0
stdout:
ok

stderr:
(empty)
````

#### generic_btree

````text
2026-12-28T21:20:38.383461+00:00 cwd=/home/shulgin/grail/.work/gate4-2a323a94f/checkout
$ bun tools/grade-newcomer-p5.mjs --task generic_btree --dir /tmp/p9-astra-t19/grade/generic_btree --compiler /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail
rc=0
stdout:
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)

stderr:
(empty)

2026-12-28T21:20:41.972148+00:00 cwd=/tmp/p9-astra-t19/grade/generic_btree
$ /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail fmt --check /tmp/p9-astra-t19/grade/generic_btree/main.grl
rc=0
stdout:
(empty)
stderr:
(empty)

2026-12-28T21:20:41.973512+00:00 cwd=/tmp/p9-astra-t19/grade/generic_btree
$ /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail check --deny-warnings --no-cache /tmp/p9-astra-t19/grade/generic_btree/main.grl
rc=0
stdout:
ok

stderr:
(empty)
````

#### zero_alloc_codec

````text
2026-12-28T21:20:42.365928+00:00 cwd=/home/shulgin/grail/.work/gate4-2a323a94f/checkout
$ bun tools/grade-newcomer-p5.mjs --task zero_alloc_codec --dir /tmp/p9-astra-t19/grade/zero_alloc_codec --compiler /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail
rc=0
stdout:
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)

stderr:
(empty)

2026-12-28T21:20:43.321769+00:00 cwd=/tmp/p9-astra-t19/grade/zero_alloc_codec
$ /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail fmt --check /tmp/p9-astra-t19/grade/zero_alloc_codec/main.grl
rc=0
stdout:
(empty)
stderr:
(empty)

2026-12-28T21:20:43.322590+00:00 cwd=/tmp/p9-astra-t19/grade/zero_alloc_codec
$ /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail check --deny-warnings --no-cache /tmp/p9-astra-t19/grade/zero_alloc_codec/main.grl
rc=0
stdout:
ok

stderr:
(empty)
````

#### http_server

````text
2026-12-28T21:20:43.457936+00:00 cwd=/home/shulgin/grail/.work/gate4-2a323a94f/checkout
$ bun tools/grade-newcomer-p5.mjs --task http_server --dir /tmp/p9-astra-t19/grade/http_server --compiler /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail
rc=0
stdout:
PASS [http_server]: port=46343, 4 routes + graceful exit 0 PASS

stderr:
(empty)

2026-12-28T21:20:44.120985+00:00 cwd=/tmp/p9-astra-t19/grade/http_server
$ /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail fmt --check /tmp/p9-astra-t19/grade/http_server/main.grl
rc=0
stdout:
(empty)
stderr:
(empty)

2026-12-28T21:20:44.121826+00:00 cwd=/tmp/p9-astra-t19/grade/http_server
$ /home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail check --deny-warnings --no-cache /tmp/p9-astra-t19/grade/http_server/main.grl
rc=0
stdout:
ok

stderr:
(empty)
````

## Findings and adjudication

`J` = the named task’s `frozen/<task>/FRICTION.md` line; `#` = the corresponding session journal sequence. `X:L:C` in the replay list means `replay/X/main.grl`, line L, byte column C. Replays use independent minimal programs unless explicitly marked exact copies. The source and outputs below are sufficient to reproduce the distinctions without attributing compiler behavior to a tester’s prose. Doc claims concern **only** the permitted 24 Markdown files and relevant public CLI output. Their search results and hashes are included; not an assertion about an unlisted book chapter. Coordinator cross-checks against implementation files identify the missing information, not an alternative source testers could consult.

### clib_cli · D1, F1

- **D1 — getting a path and reading its bytes** (J5–7, #6, #10). `docs/reference.md:1623–1628,1635` gives `env::arg_bytes` and an import example, but not ambient argv indexing or the `fs::read` signature. `docs/authority.md:36` supplies the indexing clue for a different API. No `fs::read` signature in the permitted corpus. `lib/env.grl:14–28`, `lib/fs.grl:588` confirm the raw arguments and `read(path: &[u8]) -> Error![]u8`. `args:4–7` printed `./cli sample 3` with two user args, no argument returned 1 and usage. `context:6` confirmed the error already contains the path. Count one integrated CLI discovery gap, not an FFI defect.
- **F1 — grade failure, not a formatter defect.** `frozen/clib_cli/main.grl:29` is a single long `println`; `docs/style.md:25` directs running the formatter. No tester `fmt` invocation. `fmt:29` (exact byte copy) returned 1 and showed the expected multiline call. No rewrite performed. CLI strict check ran in its workspace, with the original relative archive and no invented `grail.toml`. J8–9’s doubled filename was introduced by the tester’s own context string; comparing `args` and `context` shows why, so no poor-message count. Successful first compilation, no-arg and read-error paths, unsigned output, and CLI fixture use are supported by #10–16. Only the two grader samples and missing-file check are official.

### generic_btree · D2, D3, L1, P1

- **D2 — vector mutation contracts** (J7–9, #14–18). `docs/reference.md:176–184` covers capacity/access, not indexed insert, ownership of remove or optional pop. `docs/style.md:216,219` uses `queue.pop()` in a style example. `remove:2–6` ran and printed `vector OK`: insertion shifts, `remove` gives an owned value and `pop` an option. No manual comparison workaround: `frozen/generic_btree/main.grl:24–29,85–105` uses generic `<`, `==`, replacement and a mutable cursor. Both required types are tested.
- **L1 — no public owned-suffix split on the vector** (J11–13). `suffix:4:15` rejects `v.split_off(2)`; the alternative in `remove` runs. More than a guessed name: the final implementation supplies the missing bulk operation by repeated element transfers at `frozen/generic_btree/main.grl:47–53`. `compiler/native.grl:92987–92996,93017–93025` handles the built-ins and missing-method path. Even `lib/btree.grl:51–63` implements its own private helper. Count one stdlib limitation, not failure to implement the tree.
- **D3 / P1 — see diagnostic table** (J15–17). No unsupported operator, lifetime or cursor limitation inferred. The separate release-cache failure is E1 below.

### zero_alloc_codec · no scored product failure

- J5 is Python command quoting, not Grail. J6–8 correctly notes that `docs/reference.md:185–195` lists signatures and preconditions but does not promise a declared `$no_alloc` on those methods. `docs/reference.md:1131,1138–1154` explicitly covers inferred versus declared facts and how to inspect them. There is no missing required promise: the methods have **inferred**, not declared, effects. First compilation worked with all annotations, without a substitute. `effects:1–9` passes strict/no-cache, its effects report names all four inferred methods and computed alloc 0; `run` returns 0. `panic 1` is a possible effect, not an observed panic or violation of `$no_alloc`. The frozen program checks wire bytes, three variants, four error patterns and stack storage. No forced source workaround. J9–10 is E1.

### http_server · D3–D9, L2, P2–P7, B1

- **D4 — TCP startup contract** (J5,8,11). `docs/authority.md:55–61`, `docs/reference.md:1380–1386,1425–1427` mention bind, deadlines and shutdown but do not show address construction, the three input types of bind, or what 0 means. `lib/ip.grl:439`, `lib/socket.grl:219–224,364,621–623` supply the omitted specifics. `bind-str:3:30` returned E0004; `ip:3:14` returned E0002; `optional` and `bind` isolate the next two failures. `listener:4–8` parsed the address, bound port 0 with `false` and accepted a connection after 250 ms idle. Zero here is no deadline, not immediate timeout. One listener setup gap.
- **D5 — startup visibility** (J6,11). `docs/reference.md:107` specifies allocation/streaming, not stdout buffering or an explicit flush contract. Visibility before any connection was required. `listener:6`, old and new servers all produced a piped LISTEN line before the client connected. Linux observation, not a portability guarantee.
- **D6 — concrete read** (J12). `docs/reference.md:1398–1402,1425–1427` describes generic traits and relative time, not the concrete overload. `shared:5:22` and `timeout:5:35` isolate mutability and required timeout. `listener:11` works with a mutable stream, buffer and 3000 ms, reading 2 bytes. `lib/socket.grl:446,538` distinguishes the methods.
- **D7 — concrete write** (J9,14). `docs/reference.md:1399` correctly describes the *trait*; it does not document the different concrete contract. `write:4:5` gives E0004, `Error!bool` rather than `Error!()`. `lib/socket.grl:495–505,573` distinguishes shared vs mutable receivers and the partial-write `false` result. `listener:12–13` returned true on a full write. `frozen/http_server/main.grl:11` propagates errors but discards the bool, so the passing route tests do not establish success after a peer disconnect. D6 and D7 are independent API contracts, not accusations that the trait documentation is wrong.
- **D8 — delimiter search and borrowed views** (J13). `docs/reference.md:196,1679` and `docs/style.md:38` give scattered examples, not `find`/`strip_prefix` contracts. `split:3:37` rejects the guessed operation. `search:3–5` returns offset 3, the suffix and byte offset 20. See `lib/strings.grl:1436,2105–2110,2285`.
- **L2 — no direct first-separator split** (J13). Neither the probe nor the available public split-all operation gives a head and unsplit tail in one call. The actual probe switched to search/views (#29–33), and final routing uses `find` plus slicing and prefix/suffix tests at `frozen/http_server/main.grl:15–20,52–56`. Count one narrow missing helper that changed the code, not a failure of HTTP or UTF-8. `expl-ok:3` confirms that full `split` exists.
- **D9 — length parsing** (J16). `docs/reference.md:1029,1041` illustrates an application-defined `ParseError!u64`, not `trim().parse_u64() -> u64?`. `search:6–7` gave 65536, fallback, fallback on whitespace, overflow and `4!`; compare `lib/strings.grl:1447,2275` and `frozen/http_server/main.grl:31–38`. No integer arithmetic bug.

### D3, diagnostic site ledger and B1

`docs/agents.md:22–24` says **every** diagnostic has a stable code and directs readers to explain it. `docs/diagnostics.md:71,83` is narrower yet lists E0002 for unknown function or method. `compiler/explain.grl:210–211` matches “unknown method”, unlike “has no method”. This is one contradiction D3 encountered by each of generic_btree and http_server (J17 and HTTP J10,12–13). The following six separate errors returned rc 1, each JSON `code` **empty**; even actionable text cannot be used with the recommended `explain CODE` loop. See `replay/results.json`. The caret was present, and P2 did suggest `ok_or`.

| Site | Task # | Original file:line:col | Replay:line:col | Observation |
|---|---|---|---|---|
| P1 | tree #16/18 | probe.grl:37:15 | suffix:4:15 | no vector split_off |
| P2 | HTTP #20 | main.grl:12:40 | optional:3:37 | optional ? in fallible main; compiler/native.grl:97363 |
| P3 | HTTP #22 | main.grl:13:39 | bind:5:39 | missing v6_only; compiler/native.grl:70634 |
| P4 | HTTP #29 | probe.grl:6:22 | shared:5:22 | read requires mutable receiver |
| P5 | HTTP #31 | probe.grl:6:35 | timeout:5:35 | missing timeout_ms; compiler/native.grl:70634 |
| P6 | HTTP #29 | probe.grl:12:37 | split:3:37 | no str split_once |

**P7 — bad suggested spelling.** HTTP #20 actually printed `grail explain E0002`, `compiler/explain.grl:279`: `text.split(44)`. `explain` and `expl-bytes` at 3:27 both return E0004 (separator must be str or byte slice, not u64). `expl-ok:3` uses a comma string and prints 2; `lib/strings.grl:1965,2110`. Distinct from the accurate E0002 for `ip::parse`.

**B1 — audit-only duplicate warning.** The HTTP tester’s failing #16 printed one correct W0006 (main.grl:4:14); the successful reduction `mut:3:14` emitted it twice in both human and JSON modes, including no-cache. `stream:2:14` reduces this to one unmutated stream parameter and close; two identical records, no unused import. `redundant:1:14` (scalar control) emits one. `docs/diagnostics.md:126–128`; warning emitters `compiler/native.grl:60641,60667` are investigation pointers, not a proven causal trace. This is diagnostic duplication, not a rejection of the delivered program. No extra poor-message count for B1.

### Controls and exclusions

- **E1, coordinator environment** (tree J21–23, codec J9–10). Private runners had read-only GRAIL_HOME and no cache override. `cache:1` with default release reproduced rc 1, `grail: ELF link failed`, LLVM could not create `$GRAIL_HOME/cache/build/thinlto`; `--lto=off` returned 0 as in both sessions. With `GRAIL_CACHE_DIR` inside replay, unchanged default release linked and printed `link OK`. `docs/toolchains.md:55–56`, `compiler/cli.grl:5644–5646,5924–5925,6043–6050`. This is real extra work in two sessions, not a forced language/stdlib workaround. Both default-release official grades passed with redirected cache. No tester environment was changed after launch.
- HTTP J15,18: recreated the original program **from its printed source** (#39) in `old`, and byte-copied the frozen submission to `new`. `old:42–45` responded without draining a 65536-byte POST: bye then reset, exit 0. `new:63–73` consumed the remaining bytes: bye then EOF, a new connection refused during drain, held echo completed, exit 0. Tester-fixed application issue, not runtime. `new:79–95` defers stream close, joins scoped workers then closes listener. J19,23–26: bounded header, per-read timeout, no general chunked parser or URL decoding; workload evidence is not a descriptor census or proof. No extra capabilities required by these route tests.
- Codec #8 and HTTP #12 Python string-escape warnings and HTTP #54 syntax error were in tool submission strings. No Grail command executed for #54. CLI test harness and HTTP loopback clients ran inside their own private runners only.
- Coordinator-only operational notes: initial `hostname` utility unavailable (`uname -n` used); two oversized receipt transfers returned link errors, so the complete launch record was sent in smaller chunks and parsed back. One source-search quoting error was corrected. Journal sequence identifiers are sparse; reconciliation used event totals, ordered roles and paired call IDs, not consecutive integers. These did not replace or restart any session. No upstream OpenAI `Request blocked` incident. No T20; independent of this verdict, a later instruction superseded the pin for future work. No assessment of a newer compiler is made here.

## Replay evidence

Peer only, same `env/audit` wrapper, cwd `replay/<case>` for each command; @ = pinned compiler. `run.py` sets GRAIL_CACHE_DIR to replay/store except where marked unset; extra and warning probes use replay/warnings-store. Stored JSON includes full raw streams. Below: minimal sources, exit codes, stdout and non-progress diagnostics. New and fmt are exact copies; transport.py extracts old from the earlier session output.

### replay/args/main.grl

````text
use env;
use fs;
fn main() -> !() {
    exe := env::arg_bytes(0).context("no exe")?;
    p := env::arg_bytes(1).context("usage: cli <file>")?;
    data := fs::read(p).context(f"cannot read '{p.to_text_lossy()}'")?;
    println(f"{exe.to_text_lossy()} {p.to_text_lossy()} {data.len()}");
}
````

````text
$ @ build main.grl -o cli
rc=0

````

````text
$ ./cli
rc=1

error: usage: cli <file>
````

````text
$ ./cli sample other
rc=0
./cli sample 3

````

````text
$ ./cli missing.bin
rc=1

error: cannot read 'missing.bin': missing.bin: not found
````

### replay/suffix/main.grl

````text
fn main() {
    mut v := []string["b".to_string(), "c".to_string()];
    v.insert(0, "a".to_string());
    tail := v.split_off(2);
    assert(tail[0] == "c");
    assert(v.pop().expect("median") == "b");
    println("vector OK");
}
````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":127,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"f885f6bf868e1f15b6cc3041210533e1f06e45bdeab21a79e5b869aef7d73f76","line":4,"col":15,"col_end":24,"code":"","message":"`[]string` has no method `split_off`","start":117,"end":126,"related":[],"help":[],"rendered":"error: `[]string` has no method `split_off`\n --> main.grl:4:15\n  |\n4 |     tail := v.split_off(2);\n  |               ^^^^^^^^^\n"}]}

````

### replay/cache/main.grl

````text
fn main() { println("link OK"); }
````

````text
$ unset GRAIL_CACHE_DIR; @ build --release main.grl -o no-store
rc=1
grail: ELF link failed

LLVM ERROR: can't create cache directory /home/shulgin/grail/.work/gate4-2a323a94f/checkout/cache/build/thinlto: Read-only file system

PLEASE submit a bug report to https://github.com/llvm/llvm-project/issues/ and include the crash backtrace and instructions to reproduce the bug.
LLVM ERROR: can't create cache directory /home/shulgin/grail/.work/gate4-2a323a94f/checkout/cache/build/thinlto: Read-only file system
````

````text
$ unset GRAIL_CACHE_DIR; @ build --release --lto=off main.grl -o off
rc=0

````

````text
$ @ build --release main.grl -o with-store
rc=0

````

````text
$ ./with-store
rc=0
link OK

````

### replay/effects/main.grl

````text
$no_alloc fn codec(b: &mut [u8]) {
    b.store_u32_be(0, 100);
    b.store_u16_be(4, 200);
    assert(b.load_u32_be(0) == 100);
    assert(b.load_u16_be(4) == 200);
}
$no_alloc fn main() {
    mut buf: [6]u8 = [0; 6];
    codec(&mut buf[..]);
}
````

````text
$ @ check --deny-warnings --no-cache --report effects main.grl
rc=0
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::codec -> [u8]::store_u32_be (inferred, not declared) [2 callers]
  $no_alloc: main::codec -> [u8]::store_u16_be (inferred, not declared) [2 callers]
  $no_alloc: main::codec -> [u8]::load_u32_be (inferred, not declared) [2 callers]
  $no_alloc: main::codec -> [u8]::load_u16_be (inferred, not declared) [2 callers]
published summaries: non-std modules (computed effects, format 31; 0 = absent, 1 = may happen)
  main::codec: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via store_u32_be promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via codec promises no_alloc

````

````text
$ @ run main.grl
rc=0

````

### replay/remove/main.grl

````text
fn main() {
    mut v := []string["b".to_string(), "c".to_string()];
    v.insert(0, "a".to_string());
    tail := v.remove(2);
    assert(tail == "c");
    assert(v.pop().expect("median") == "b");
    println("vector OK");
}
````

````text
$ @ run main.grl
rc=0
vector OK

````

### replay/context/main.grl

````text
use env;
use fs;
fn main() -> !() {
    exe := env::arg_bytes(0).context("no exe")?;
    p := env::arg_bytes(1).context("usage: cli <file>")?;
    data := fs::read(p).context(f"cannot read file")?;
    println(f"{exe.to_text_lossy()} {p.to_text_lossy()} {data.len()}");
}
````

````text
$ @ build main.grl -o cli
rc=0

````

````text
$ ./cli
rc=1

error: usage: cli <file>
````

````text
$ ./cli sample other
rc=0
./cli sample 3

````

````text
$ ./cli missing.bin
rc=1

error: cannot read file: missing.bin: not found
````

### replay/bind/main.grl

````text
use ip;
use socket;
fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0)?;
    listener.close()?;
}
````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":301,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"a7ac6c5a7e3f03da4c7fd9e83d9a9ec9f9f165a9fba1be0d86079d7d213ca0db","line":5,"col":39,"col_end":40,"code":"","message":"call to `bind` leaves `v6_only` without an argument, and it has no default","start":154,"end":155,"related":[],"help":[],"rendered":"error: call to `bind` leaves `v6_only` without an argument, and it has no default\n --> main.grl:5:39\n  |\n5 |     listener := socket::bind(&addr, 0)?;\n  |                                       ^\n"}]}

````

### replay/ip/main.grl

````text
use ip;
fn main() -> !() {
    _ := ip::parse("127.0.0.1")?;
}
````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":395,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"e687335505424b5431d7b5c084754daa16cbce8753e0377e92807f362276a5ff","line":3,"col":14,"col_end":19,"code":"E0002","message":"unknown function `parse` in `ip`","start":40,"end":45,"related":[],"help":[],"rendered":"error[E0002]: unknown function `parse` in `ip`\n --> main.grl:3:14\n  |\n3 |     _ := ip::parse(\"127.0.0.1\")?;\n  |              ^^^^^\n"}]}

````

### replay/optional/main.grl

````text
use ip;
fn main() -> !() {
    _ := ip::Ip::parse("127.0.0.1")?;
}
````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":258,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"3f2a20ab38b30f25d348c83e412439c3b4081942634a364cb613b0e750930518","line":3,"col":37,"col_end":38,"code":"","message":"`?` on `T?` returns `None`, which needs a `T?` return type","start":63,"end":64,"related":[],"help":["turn the absence into a failure first: `x.ok_or(error)?`"],"rendered":"error: `?` on `T?` returns `None`, which needs a `T?` return type\n --> main.grl:3:37\n  |\n3 |     _ := ip::Ip::parse(\"127.0.0.1\")?;\n  |                                     ^\n  |\n  = help: turn the absence into a failure first: `x.ok_or(error)?`\n"}]}

````

### replay/bind-str/main.grl

````text
use socket;
fn main() -> !() {
    listener := socket::bind("127.0.0.1", 0)?;
    listener.close()?;
}
````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":321,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"32ba29a15fe3e34e7a3111dccc8305ff8e38e0eefc6f30e2c4884e063e81caf9","line":3,"col":30,"col_end":41,"code":"E0004","message":"type mismatch","start":60,"end":71,"related":[],"help":[],"rendered":"error[E0004]: type mismatch\n --> main.grl:3:30\n  |\n3 |     listener := socket::bind(\"127.0.0.1\", 0)?;\n  |                              ^^^^^^^^^^^ expected `&ip::Ip`, found `str`\n"}]}

````

### replay/shared/main.grl

````text
use io;
use socket;
fn receive(stream: &socket::Stream) -> io::Error!u64 {
    mut buf := [0u8; 8];
    n := stream.read(&mut buf[..])?;
    n
}
fn main() {}
````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":286,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"3af18eb856f57785b2a3d0132cd3577a7898119921dab2599fd1f90d0246b2c2","line":5,"col":22,"col_end":23,"code":"","message":"method needs a mutable receiver but got a shared reference","start":121,"end":122,"related":[],"help":[],"rendered":"error: method needs a mutable receiver but got a shared reference\n --> main.grl:5:22\n  |\n5 |     n := stream.read(&mut buf[..])?;\n  |                      ^\n"}]}

````

### replay/timeout/main.grl

````text
use io;
use socket;
fn receive(stream: &mut socket::Stream) -> io::Error!u64 {
    mut buf := [0u8; 8];
    n := stream.read(&mut buf[..])?;
    n
}
fn main() {}
````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":354,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"0f880bb306d7a3145a55cb444d8e1569693f2fa135c76eac36004c8d591af0d5","line":5,"col":35,"col_end":36,"code":"","message":"call to `read` leaves `timeout_ms` without an argument, and it has no default","start":138,"end":139,"related":[],"help":[],"rendered":"error: call to `read` leaves `timeout_ms` without an argument, and it has no default\n --> main.grl:5:35\n  |\n5 |     n := stream.read(&mut buf[..])?;\n  |                                   ^\n"}]}

````

### replay/split/main.grl

````text
fn main() {
    text := "GET /health HTTP/1.1";
    if Some((method, tail)) := text.split_once(" ") {
        println(f"{method} {tail}");
    }
}
````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":120,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"42408f7e0b398c2d4493a5708b8b23437d68b76393611b1e4065fdf566e0a8da","line":3,"col":37,"col_end":47,"code":"","message":"`str` has no method `split_once`","start":84,"end":94,"related":[],"help":[],"rendered":"error: `str` has no method `split_once`\n --> main.grl:3:37\n  |\n3 |     if Some((method, tail)) := text.split_once(\" \") {\n  |                                     ^^^^^^^^^^\n"}]}

````

### replay/write/main.grl

````text
use io;
use socket;
fn reply(stream: &socket::Stream) -> io::Error!() {
    stream.write_all(b"ok")
}
fn main() {}
````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":339,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"74f3de929434b867b902610ecf9f19cb294d74b63ee35f1bdf51f647d870bdaa","line":4,"col":5,"col_end":11,"code":"E0004","message":"type mismatch","start":76,"end":82,"related":[],"help":[],"rendered":"error[E0004]: type mismatch\n --> main.grl:4:5\n  |\n4 |     stream.write_all(b\"ok\")\n  |     ^^^^^^ expected `io::Error!()`, found `io::Error!bool`\n"}]}

````

### replay/search/main.grl

````text
fn main() {
    text := "GET /echo/a HTTP/1.1\r\n\r\n";
    if Some(i) := text.find(" ") { println(f"{i}"); }
    if Some(msg) := text.strip_prefix("GET /echo/") { println(msg); }
    if Some(end) := text.bytes().find(b"\r\n\r\n") { println(f"{end}"); }
    for value in [" 65536", "18446744073709551616", "4!"] {
        println(f"{value.trim().parse_u64() ?? 9999}");
    }
}
````

````text
$ @ run main.grl
rc=0
3
a HTTP/1.1


20
65536
9999
9999

````

### replay/listener/main.grl

````text
use ip;
use socket;
fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false)?;
    println(f"LISTEN {listener.port()}");
    defer listener.close().ignore();
    mut s := listener.accept(0)?;
    mut buf := [0u8; 8];
    defer s.close().ignore();
    n := s.read(&mut buf[..], 3000)?;
    done := s.write_all(&buf[..n])?;
    println(f"count={n} write_all={done}");
}
````

````text
$ @ build main.grl -o srv
rc=0

````

### replay/mut/main.grl

````text
use io;
use socket;
fn serve(mut stream: socket::Stream) {
    defer stream.close().ignore();
    stream.write_all(b"ok").ignore();
}
fn main() {}
````

````text
$ @ check --json --no-cache main.grl
rc=0
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"ok","outcome":"success","ms":378,"count":3,"diagnostics":[{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":3,"col":14,"col_end":20,"code":"W0006","message":"variable `stream` does not need to be mutable","start":33,"end":39,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `stream` does not need to be mutable\n --> main.grl:3:14\n  |\n3 | fn serve(mut stream: socket::Stream) {\n  |              ^^^^^^\n  |\n  = help: remove `mut`\n"},{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":3,"col":14,"col_end":20,"code":"W0006","message":"variable `stream` does not need to be mutable","start":33,"end":39,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `stream` does not need to be mutable\n --> main.grl:3:14\n  |\n3 | fn serve(mut stream: socket::Stream) {\n  |              ^^^^^^\n  |\n  = help: remove `mut`\n"},{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":1,"col":5,"col_end":7,"code":"W0004","message":"unused import `io`","start":4,"end":6,"related":[],"help":["remove this unused `use` import"],"rendered":"warning[W0004]: unused import `io`\n --> main.grl:1:5\n  |\n1 | use io;\n  |     ^^\n  |\n  = help: remove this unused `use` import\n"}]}

````

### replay/fmt/main.grl

````text
use env;
use fs;

$c struct MiniStats {
    bytes: u64,
    byte_sum: u64,
    crc32: u32,
    min_byte: u8,
    max_byte: u8,
    pad: u16,
}

// Each byte view supplies both the C data pointer and its size_t length.
extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1).context("usage: mini_crc <file>")?;
    data := fs::read(path).context("cannot read file")?;

    // Both calls borrow data only for the call; stats is exclusive writable storage.
    mut stats: MiniStats;
    status := unsafe { mini_stats(data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(data) };
    println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
}
````

````text
$ @ fmt --check main.grl
rc=1
would reformat main.grl
  first difference at line 29
  -     println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
  +     println(
  +         f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
  +     );

````

````text
$ @ check --no-cache main.grl
rc=0
ok

warning[W0006]: variable `stream` does not need to be mutable
 --> main.grl:3:14
  |
3 | fn serve(mut stream: socket::Stream) {
  |              ^^^^^^
  |
  = help: remove `mut`
warning[W0006]: variable `stream` does not need to be mutable
 --> main.grl:3:14
  |
3 | fn serve(mut stream: socket::Stream) {
  |              ^^^^^^
  |
  = help: remove `mut`
warning[W0004]: unused import `io`
 --> main.grl:1:5
  |
1 | use io;
  |     ^^
  |
  = help: remove this unused `use` import
````

````text
$ @ check --json --no-cache main.grl
rc=0
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"ok","outcome":"success","ms":301,"count":3,"diagnostics":[{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":3,"col":14,"col_end":20,"code":"W0006","message":"variable `stream` does not need to be mutable","start":33,"end":39,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `stream` does not need to be mutable\n --> main.grl:3:14\n  |\n3 | fn serve(mut stream: socket::Stream) {\n  |              ^^^^^^\n  |\n  = help: remove `mut`\n"},{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":3,"col":14,"col_end":20,"code":"W0006","message":"variable `stream` does not need to be mutable","start":33,"end":39,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `stream` does not need to be mutable\n --> main.grl:3:14\n  |\n3 | fn serve(mut stream: socket::Stream) {\n  |              ^^^^^^\n  |\n  = help: remove `mut`\n"},{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":1,"col":5,"col_end":7,"code":"W0004","message":"unused import `io`","start":4,"end":6,"related":[],"help":["remove this unused `use` import"],"rendered":"warning[W0004]: unused import `io`\n --> main.grl:1:5\n  |\n1 | use io;\n  |     ^^\n  |\n  = help: remove this unused `use` import\n"}]}

````

````text
$ @ check --json main.grl
rc=0
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"ok","outcome":"success","ms":303,"count":3,"diagnostics":[{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":3,"col":14,"col_end":20,"code":"W0006","message":"variable `stream` does not need to be mutable","start":33,"end":39,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `stream` does not need to be mutable\n --> main.grl:3:14\n  |\n3 | fn serve(mut stream: socket::Stream) {\n  |              ^^^^^^\n  |\n  = help: remove `mut`\n"},{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":3,"col":14,"col_end":20,"code":"W0006","message":"variable `stream` does not need to be mutable","start":33,"end":39,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `stream` does not need to be mutable\n --> main.grl:3:14\n  |\n3 | fn serve(mut stream: socket::Stream) {\n  |              ^^^^^^\n  |\n  = help: remove `mut`\n"},{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":1,"col":5,"col_end":7,"code":"W0004","message":"unused import `io`","start":4,"end":6,"related":[],"help":["remove this unused `use` import"],"rendered":"warning[W0004]: unused import `io`\n --> main.grl:1:5\n  |\n1 | use io;\n  |     ^^\n  |\n  = help: remove this unused `use` import\n"}]}

````

````text
$ @ check --deny-warnings --no-cache --json main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":290,"count":3,"diagnostics":[{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":3,"col":14,"col_end":20,"code":"W0006","message":"variable `stream` does not need to be mutable","start":33,"end":39,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `stream` does not need to be mutable\n --> main.grl:3:14\n  |\n3 | fn serve(mut stream: socket::Stream) {\n  |              ^^^^^^\n  |\n  = help: remove `mut`\n"},{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":3,"col":14,"col_end":20,"code":"W0006","message":"variable `stream` does not need to be mutable","start":33,"end":39,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `stream` does not need to be mutable\n --> main.grl:3:14\n  |\n3 | fn serve(mut stream: socket::Stream) {\n  |              ^^^^^^\n  |\n  = help: remove `mut`\n"},{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"3daaf11c84d9f3de6e0e3bb559842d315eb1c32e333bd554b6eaa9dd9c163d09","line":1,"col":5,"col_end":7,"code":"W0004","message":"unused import `io`","start":4,"end":6,"related":[],"help":["remove this unused `use` import"],"rendered":"warning[W0004]: unused import `io`\n --> main.grl:1:5\n  |\n1 | use io;\n  |     ^^\n  |\n  = help: remove this unused `use` import\n"}]}

error: aborting due to 2 warnings (--deny-warnings)
````

### replay/redundant/main.grl

````text
fn serve(mut i: u64) -> u64 { i }
fn main() { println(f"{serve(1)}"); }
````

````text
$ @ check --no-cache main.grl
rc=0
ok

warning[W0006]: variable `i` does not need to be mutable
 --> main.grl:1:14
  |
1 | fn serve(mut i: u64) -> u64 { i }
  |              ^
  |
  = help: remove `mut`
````

````text
$ @ check --json --no-cache main.grl
rc=0
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"ok","outcome":"success","ms":101,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"62f615f7903fb7f553683dbad9d1bea66306deb2cedee2c9e7386a0fc967c93e","line":1,"col":14,"col_end":15,"code":"W0006","message":"variable `i` does not need to be mutable","start":13,"end":14,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `i` does not need to be mutable\n --> main.grl:1:14\n  |\n1 | fn serve(mut i: u64) -> u64 { i }\n  |              ^\n  |\n  = help: remove `mut`\n"}]}

````

````text
$ @ check --json main.grl
rc=0
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"ok","outcome":"success","ms":89,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"62f615f7903fb7f553683dbad9d1bea66306deb2cedee2c9e7386a0fc967c93e","line":1,"col":14,"col_end":15,"code":"W0006","message":"variable `i` does not need to be mutable","start":13,"end":14,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `i` does not need to be mutable\n --> main.grl:1:14\n  |\n1 | fn serve(mut i: u64) -> u64 { i }\n  |              ^\n  |\n  = help: remove `mut`\n"}]}

````

````text
$ @ check --deny-warnings --no-cache --json main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":90,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"62f615f7903fb7f553683dbad9d1bea66306deb2cedee2c9e7386a0fc967c93e","line":1,"col":14,"col_end":15,"code":"W0006","message":"variable `i` does not need to be mutable","start":13,"end":14,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `i` does not need to be mutable\n --> main.grl:1:14\n  |\n1 | fn serve(mut i: u64) -> u64 { i }\n  |              ^\n  |\n  = help: remove `mut`\n"}]}

error: aborting due to 1 warning (--deny-warnings)
````

### replay/explain/main.grl

````text
fn main() {
    text := "a,b";
    println(f"{text.split(44).len()}");
}
````

````text
$ @ explain E0002
rc=0
E0002: unknown function

A call names a function that is not declared, in this module or in the module the call
qualifies it with.

    println(lenght(v));      // the function is `len`, a method: v.len()

Check the spelling and the receiver (`text.split(44)`, not `split(text, 44)`), and that the
module of a free function is named by a `use` and passed to the build.

````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":707,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"e0c86d93ab83bd3868711e981990bfc3700783a81470e27b5bde8dd920454e36","line":3,"col":27,"col_end":29,"code":"E0004","message":"type mismatch","start":57,"end":59,"related":[],"help":["write `f\"{text}{number}\"` to mix text and a number, or convert explicitly with `.to_string()` / `.to_text_lossy()`"],"rendered":"error[E0004]: type mismatch\n --> main.grl:3:27\n  |\n3 |     println(f\"{text.split(44).len()}\");\n  |                           ^^ expected `str`, found `u64`\n  |\n  = help: write `f\"{text}{number}\"` to mix text and a number, or convert explicitly with `.to_string()` / `.to_text_lossy()`\n"}]}

````

### replay/expl-bytes/main.grl

````text
fn main() {
    text := b"a,b";
    println(f"{text.split(44).len()}");
}
````

````text
$ @ check --json --no-cache main.grl
rc=1
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":708,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"fb7e16add9a0f1e030a58669293cecadf32b636ad24438765ccdcba7c694a3e5","line":3,"col":27,"col_end":29,"code":"E0004","message":"type mismatch","start":58,"end":60,"related":[],"help":[],"rendered":"error[E0004]: type mismatch\n --> main.grl:3:27\n  |\n3 |     println(f\"{text.split(44).len()}\");\n  |                           ^^ expected `[u8]`, found `u64`\n"}]}

````

### replay/expl-ok/main.grl

````text
fn main() {
    text := "a,b";
    fields := text.split(",");
    println(f"{fields.len()}");
}
````

````text
$ @ run main.grl
rc=0
2

````

### replay/stream/main.grl

````text
use socket;
fn serve(mut stream: socket::Stream) {
    stream.close().ignore();
}
fn main() {}
````

````text
$ @ check --json --no-cache main.grl
rc=0
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"ok","outcome":"success","ms":249,"count":2,"diagnostics":[{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"fdf073de14fab4d3e3194d1849fe5afd7ac8a20c59e39ec88351138d5169d7ca","line":2,"col":14,"col_end":20,"code":"W0006","message":"variable `stream` does not need to be mutable","start":25,"end":31,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `stream` does not need to be mutable\n --> main.grl:2:14\n  |\n2 | fn serve(mut stream: socket::Stream) {\n  |              ^^^^^^\n  |\n  = help: remove `mut`\n"},{"version":1,"event":"diagnostic","severity":"warning","file":"main.grl","source":"fdf073de14fab4d3e3194d1849fe5afd7ac8a20c59e39ec88351138d5169d7ca","line":2,"col":14,"col_end":20,"code":"W0006","message":"variable `stream` does not need to be mutable","start":25,"end":31,"related":[],"help":["remove `mut`"],"rendered":"warning[W0006]: variable `stream` does not need to be mutable\n --> main.grl:2:14\n  |\n2 | fn serve(mut stream: socket::Stream) {\n  |              ^^^^^^\n  |\n  = help: remove `mut`\n"}]}

````

### HTTP control: `replay/transport.py`

````text
old before connect b'LISTEN 37169'
old RESET b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye'
old rc 0 out,err (b'', b'')
new before connect b'LISTEN 45345'
new EOF b'HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok'
new EOF b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye'
refused new connection during drain
new EOF b'HTTP/1.1 200 OK\r\nContent-Length: 7\r\nConnection: close\r\n\r\ndrained'
new rc 0 out,err (b'', b'')
listener before connect b'LISTEN 39631'
listener EOF b'ok'
listener rc 0 out,err (b'count=2 write_all=true\n', b'')
````

````text
from pathlib import Path
import subprocess as sp,json,os,socket,select,time,ast,shutil
R=Path.cwd()/'replay';B=os.environ['GRAIL_COMPILER'];G=os.environ['GRAIL_HOME']
# Recover the tester's exact original (pre-drain) bytes printed by cat; do not apply edits.
j=json.loads(Path('receipts/t19-http_server-journal.json').read_text());rr=next(e for e in j if e['sequence']>39 and e['kind']=='tool_output'); stdout=ast.literal_eval(json.loads(rr['parts'][0]['content'])['stdout'])['stdout']
src=stdout[stdout.index('use io;'):];src=src[:src.index('    listener.close()?;\n}')+len('    listener.close()?;\n}')]+"\n"
for k in ['old','new','listener']:
 p=R/k;p.mkdir(exist_ok=True)
 if k=='old':(p/'main.grl').write_text(src)
 if k=='new':shutil.copyfile('frozen/http_server/main.grl',p/'main.grl')
 E=os.environ.copy();E['TMPDIR']=str(p);E['GRAIL_CACHE_DIR']=str(R/'store')
 res=sp.run([B,'build','main.grl','-o','srv'],cwd=p,env=E,capture_output=True,timeout=40);(p/'build.out').write_bytes(res.stdout+res.stderr);res.check_returncode()
 proc=sp.Popen(['./srv'],cwd=p,env=E,stdout=sp.PIPE,stderr=sp.PIPE)
 try:
    assert select.select([proc.stdout],[],[],3)[0];line=proc.stdout.readline();assert line.startswith(b'LISTEN ');port=int(line.split()[1]);print(k,'before connect',line.strip());time.sleep(.25)
    def conn():return socket.create_connection(('127.0.0.1',port),timeout=4)
    def read(s):
        data=b''
        try:
            while block:=s.recv(8192):data+=block
            end='EOF'
        except ConnectionResetError:end='RESET'
        print(k,end,repr(data));return data,end
    if k=='listener':
        with conn() as c:
            c.sendall(b'ok');assert read(c)==(b'ok','EOF')
    else:
        if k=='new':
            slow=conn();slow.sendall(b'GET /echo/drained HTTP/1.1\r\nHost: localhost\r\n')
            with conn() as c:
                c.sendall(b'GET /health HTTP/1.1\r\nHost: localhost\r\n\r\n');assert read(c)[0].endswith(b'\r\n\r\nok')
        with conn() as c:
            c.sendall(b'POST /shutdown HTTP/1.1\r\nHost: localhost\r\nContent-Length: 65536\r\n\r\n'+b'a'*65536);data,end=read(c)
        if k=='new':
            assert data.endswith(b'\r\n\r\nbye') and end=='EOF'
            try:
                conn().close();raise RuntimeError('still accepting')
            except ConnectionRefusedError:print('refused new connection during drain')
            slow.sendall(b'\r\n');data,end=read(slow);slow.close();assert data.endswith(b'\r\n\r\ndrained') and end=='EOF'
    result=proc.communicate(timeout=5);print(k,'rc',proc.returncode,'out,err',result);assert proc.returncode==0
 finally:
    if proc.poll() is None:proc.kill();proc.wait()
````

````text
use io;
use ip;
use socket;
use strings;

const MAX_HEAD: u64 = 32768;
const READ_TIMEOUT_MS: u64 = 3000;

fn reply(stream: &socket::Stream, status: &str, body: &str) -> io::Error!() {
    response := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n{body}";
    _ := stream.write_all(response.bytes())?;
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &str) -> io::Error!() {
    target := line.strip_suffix(" HTTP/1.1") ?? "";
    path := target[..target.find("?") ?? target.len()];
    if path == "GET /health" {
        return reply(stream, "200 OK", "ok");
    }
    if Some(msg) := path.strip_prefix("GET /echo/") {
        return reply(stream, "200 OK", msg);
    }
    if path == "POST /shutdown" {
        // Wake accept without cancelling other requests in the scope.
        listener.shutdown().ignore();
        return reply(stream, "200 OK", "bye");
    }
    reply(stream, "404 Not Found", "not found")
}

fn handle(stream: &mut socket::Stream, listener: &socket::Listener) -> io::Error!() {
    mut buf := []u8[0; MAX_HEAD];
    mut used := 0;
    while used < buf.len() {
        n := stream.read(&mut buf[used..], READ_TIMEOUT_MS)?;
        if n == 0 {
            return;
        }
        // A delimiter can straddle two reads; recheck only the last three bytes.
        start := used.saturating_sub(3);
        used += n;
        if Some(_) := buf[start..used].find(b"\r\n\r\n") {
            end := buf[..used].find(b"\r\n") ?? return;
            line := strings::validate(buf[..end]) ?? "";
            return route(stream, listener, line);
        }
    }
    reply(stream, "431 Request Header Fields Too Large", "headers too large")
}

fn serve(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    handle(&mut stream, listener).ignore();
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false)?;
    println(f"LISTEN {listener.port()}");
    task_scope(|sc| {
        while Ok(stream) := listener.accept(0) {
            _ := sc.spawn([move stream, &listener] || serve(stream, &listener));
        }
    });
    // All workers have returned and released their shared listener borrows.
    listener.close()?;
}
````

## Appendices · exact task inputs and submissions

### clib_cli

````text
Given the C library `mini_crc.h` + prebuilt static archive `libmini_crc.a` in the task directory (exposing `mini_crc32`, `mini_fnv1a64`, and `mini_stats` filling `MiniStats`), write a Grail CLI tool in `main.grl` that:
1. Declares the C types (`$c struct MiniStats`) and `extern "C" lib "libmini_crc.a"` bindings (or generates bindings with `grail bindgen`).
2. Takes one file path as its first command-line argument (`args`), reads its bytes from disk, calls `mini_stats` and `mini_fnv1a64`, and prints one line:
   `bytes=<n> sum=<byte_sum> min=<min_byte> max=<max_byte> crc=<crc32_u32_decimal> fnv=<fnv1a64_u64_decimal>`
3. If no path argument is given or the file cannot be read, prints a clear error to stderr and exits non-zero (without aborting/crashing).

Environmental and procedural rules:
- Independent blind newcomer session. Work only in your own isolated workspace /tmp/p9-astra-t19-clib_cli, which is pre-created and is your cwd inside the runner. Leave your work there. No repository modifications anywhere. Do not spawn subagents, consult anyone, access other sessions, change settings, use fallback models, or use external sources.
- EVERY command (including all reading, searching, writing, building, checking, testing and running) must be executed only through borg.exec(..., host="archlinux") with SDL_AUDIODRIVER=dummy, using your private runner. No local commands or local file/workspace tools. Use the runtime only to submit commands and display results. The exact invocation pattern for each shell script is:
  print(borg.exec("SDL_AUDIODRIVER=dummy /tmp/p9-astra-t19/env/clib_cli <<'END_PRIVATE_SCRIPT'\n" + script + "\nEND_PRIVATE_SCRIPT", host="archlinux", workdir="/tmp", blocking=True))
  The runner accepts a Bash script on stdin with errexit enabled. Do not bypass it. It exports SDL_AUDIODRIVER=dummy, GRAIL_HOME=/home/shulgin/grail/.work/gate4-2a323a94f/checkout and GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail. Use only this pinned Grail compiler binary. Your workspace persists between calls.
- You may read only your own workspace files and the following public Markdown files relative to $GRAIL_HOME, and invoke the pinned compiler. No other repository lookups. Explicitly forbidden: compiler/, lib/, tests/, tools/, docs/design/, CHANGELOG.md, git log, other task directories, and all unlisted files. Limit searches to the exact permitted files. Allowed list:
book/README.md
docs/agents.md
docs/authority.md
docs/composition-tables.md
docs/contracts-guide.md
docs/defaults.md
docs/deliberate-limits.md
docs/design-rules.md
docs/diagnostics.md
docs/ffi.md
docs/hardware-pass.md
docs/jolt.md
docs/migration-0.9.md
docs/msdfgen.md
docs/NEXT_WINDOW.md
docs/packages.md
docs/platform-status.md
docs/reference.md
docs/releases.md
docs/stability.md
docs/style.md
docs/testing.md
docs/threat-model.md
docs/toolchains.md
- Keep a complete, honest friction journal in FRICTION.md in your workspace. Log every friction point, error, confusion, doc gap or contradiction, workaround and diagnostic with evidence and outcome, classifying as doc | limitation | bug | poor-message. Distinguish your own mistakes and uncertainties from product failures. Record honestly if none. Finish independently without requesting hints or follow-up.
````

````text
#!/bin/sh
set -eu
umask 077
export GRAIL_HOME=/home/shulgin/grail/.work/gate4-2a323a94f/checkout GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail SDL_AUDIODRIVER=dummy
export HOME=/tmp/.private TMPDIR=/tmp/.private XDG_CACHE_HOME=/tmp/.private/.cache
export PYTHONDONTWRITEBYTECODE=1
exec bwrap --die-with-parent --unshare-pid --ro-bind / / --dev /dev --proc /proc --tmpfs /tmp --bind /tmp/p9-astra-t19/scratch/clib_cli /tmp/.private --bind /tmp/p9-astra-t19/live/clib_cli /tmp/p9-astra-t19-clib_cli --chdir /tmp/p9-astra-t19-clib_cli /bin/bash --noprofile --norc -se
````

````text
use env;
use fs;

$c struct MiniStats {
    bytes: u64,
    byte_sum: u64,
    crc32: u32,
    min_byte: u8,
    max_byte: u8,
    pad: u16,
}

// Each byte view supplies both the C data pointer and its size_t length.
extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1).context("usage: mini_crc <file>")?;
    data := fs::read(path).context("cannot read file")?;

    // Both calls borrow data only for the call; stats is exclusive writable storage.
    mut stats: MiniStats;
    status := unsafe { mini_stats(data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(data) };
    println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
}
````

### generic_btree

````text
Write a standalone Grail program in `main.grl` implementing a generic in-memory B-Tree `BTree<K: order::Ord, V>` (order >= 3 / min-degree >= 2) with:
1. `new()`, `len(&self) -> u64`, `insert(&mut self, key: K, value: V) -> V?`, `get(&self, key: &K) -> (&V)?`, and an in-order traversal method.
2. Use natural comparison operators (`<`, `==`) on generic `K` without manual `ops::Eq::eq`/`order::less` workarounds.
3. In `main()`, instantiate and test BOTH:
   - `BTree<u64, string>`: insert 50 keys in pseudo-random order (`(i * 37 + 13) % 50` for `i in 0..50`), overwrite 5 keys checking `insert` returns `Some(old)`, verify all 50 `get` lookups and strictly sorted in-order traversal.
   - `BTree<string, u64>`: insert 10 distinct string keys out of order, verify `get` lookups and sorted order.
4. Print exactly `OK u64=50 str=10 sorted=true` on stdout and exit 0.

Environmental and procedural rules:
- Independent blind newcomer session. Work only in your own isolated workspace /tmp/p9-astra-t19-generic_btree, which is pre-created and is your cwd inside the runner. Leave your work there. No repository modifications anywhere. Do not spawn subagents, consult anyone, access other sessions, change settings, use fallback models, or use external sources.
- EVERY command (including all reading, searching, writing, building, checking, testing and running) must be executed only through borg.exec(..., host="archlinux") with SDL_AUDIODRIVER=dummy, using your private runner. No local commands or local file/workspace tools. Use the runtime only to submit commands and display results. The exact invocation pattern for each shell script is:
  print(borg.exec("SDL_AUDIODRIVER=dummy /tmp/p9-astra-t19/env/generic_btree <<'END_PRIVATE_SCRIPT'\n" + script + "\nEND_PRIVATE_SCRIPT", host="archlinux", workdir="/tmp", blocking=True))
  The runner accepts a Bash script on stdin with errexit enabled. Do not bypass it. It exports SDL_AUDIODRIVER=dummy, GRAIL_HOME=/home/shulgin/grail/.work/gate4-2a323a94f/checkout and GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail. Use only this pinned Grail compiler binary. Your workspace persists between calls.
- You may read only your own workspace files and the following public Markdown files relative to $GRAIL_HOME, and invoke the pinned compiler. No other repository lookups. Explicitly forbidden: compiler/, lib/, tests/, tools/, docs/design/, CHANGELOG.md, git log, other task directories, and all unlisted files. Limit searches to the exact permitted files. Allowed list:
book/README.md
docs/agents.md
docs/authority.md
docs/composition-tables.md
docs/contracts-guide.md
docs/defaults.md
docs/deliberate-limits.md
docs/design-rules.md
docs/diagnostics.md
docs/ffi.md
docs/hardware-pass.md
docs/jolt.md
docs/migration-0.9.md
docs/msdfgen.md
docs/NEXT_WINDOW.md
docs/packages.md
docs/platform-status.md
docs/reference.md
docs/releases.md
docs/stability.md
docs/style.md
docs/testing.md
docs/threat-model.md
docs/toolchains.md
- Keep a complete, honest friction journal in FRICTION.md in your workspace. Log every friction point, error, confusion, doc gap or contradiction, workaround and diagnostic with evidence and outcome, classifying as doc | limitation | bug | poor-message. Distinguish your own mistakes and uncertainties from product failures. Record honestly if none. Finish independently without requesting hints or follow-up.
````

````text
#!/bin/sh
set -eu
umask 077
export GRAIL_HOME=/home/shulgin/grail/.work/gate4-2a323a94f/checkout GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail SDL_AUDIODRIVER=dummy
export HOME=/tmp/.private TMPDIR=/tmp/.private XDG_CACHE_HOME=/tmp/.private/.cache
export PYTHONDONTWRITEBYTECODE=1
exec bwrap --die-with-parent --unshare-pid --ro-bind / / --dev /dev --proc /proc --tmpfs /tmp --bind /tmp/p9-astra-t19/scratch/generic_btree /tmp/.private --bind /tmp/p9-astra-t19/live/generic_btree /tmp/p9-astra-t19-generic_btree --chdir /tmp/p9-astra-t19-generic_btree /bin/bash --noprofile --norc -se
````

````text
use mem;
use order;

// Minimum degree 2: each node holds at most 3 entries and 4 children.
const DEGREE: u64 = 2;
const MAX_KEYS: u64 = 2 * DEGREE - 1;

struct Entry<K, V> {
    key: K,
    value: V,
}

struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}

impl<K: order::Ord, V> Node<K, V> {
    fn new() -> Node<K, V> {
        Node { entries: [], children: [] }
    }

    // First entry >= key. On a miss, the same index selects the child.
    fn locate(&self, key: &K) -> (u64, bool) {
        mut i := 0;
        while i < self.entries.len() && self.entries[i].key < key.* {
            i += 1;
        }
        (i, i < self.entries.len() && self.entries[i].key == key.*)
    }

    fn get(&self, key: &K) -> (&V)? {
        (i, found) := self.locate(key);
        if found {
            return Some(&self.entries[i].value);
        }
        if self.children.len() == 0 {
            return None;
        }
        self.children[i].get(key)
    }

    // Keep the low half in place; move the median up and the high half right.
    fn split_child(&mut self, i: u64) {
        left := &mut self.children[i];
        mut right := Node<K, V>::new();
        while left.entries.len() > DEGREE {
            right.entries.push(left.entries.remove(DEGREE));
        }
        median := left.entries.remove(DEGREE - 1);
        while left.children.len() > DEGREE {
            right.children.push(left.children.remove(DEGREE));
        }
        self.entries.insert(i, median);
        self.children.insert(i + 1, right);
    }

    fn collect<a>(&a self, out: &mut [](&a K, &a V)) {
        for i in 0..self.entries.len() {
            if self.children.len() != 0 {
                self.children[i].collect(out);
            }
            out.push((&self.entries[i].key, &self.entries[i].value));
        }
        if self.children.len() != 0 {
            self.children[self.entries.len()].collect(out);
        }
    }
}

pub struct BTree<K: order::Ord, V> {
    root: Node<K, V>,
    count: u64,
}

impl<K: order::Ord, V> BTree<K, V> {
    pub fn new() -> BTree<K, V> {
        BTree { root: Node<K, V>::new(), count: 0 }
    }

    pub fn len(&self) -> u64 {
        self.count
    }

    pub fn get(&self, key: &K) -> (&V)? {
        self.root.get(key)
    }

    pub fn insert(&mut self, key: K, value: V) -> V? {
        if self.root.entries.len() == MAX_KEYS {
            old_root := mem::replace(&mut self.root, Node<K, V>::new());
            self.root.children.push(old_root);
            self.root.split_child(0);
        }

        // Never descend into a full node. Recheck a promoted key before descending.
        mut node := &mut self.root;
        loop {
            (i, found) := node.locate(&key);
            if found {
                return Some(mem::replace(&mut node.entries[i].value, value));
            }
            if node.children.len() == 0 {
                node.entries.insert(i, Entry { key, value });
                self.count += 1;
                return None;
            }
            if node.children[i].entries.len() == MAX_KEYS {
                node.split_child(i);
            } else {
                node = &mut node.children[i];
            }
        }
    }

    // Borrow the sorted pairs without copying or cloning keys or values.
    pub fn in_order(&self) -> [](&K, &V) {
        mut out := [](&K, &V)::with_capacity(self.count);
        self.root.collect(&mut out);
        out
    }
}

fn main() {
    mut numbers := BTree<u64, string>::new();
    assert(numbers.len() == 0);
    assert(numbers.in_order().len() == 0);
    for i in 0..50 {
        key := (i * 37 + 13) % 50;
        previous := numbers.insert(key, f"value-{key}");
        assert(previous.is_none());
    }
    assert(numbers.len() == 50);
    for i in 0..5 {
        key := i * 10;
        old := numbers.insert(key, f"updated-{key}").expect("overwritten key must exist");
        assert(old == f"value-{key}");
    }
    assert(numbers.len() == 50);
    for key in 0..50 {
        expected := if key % 10 == 0 { f"updated-{key}" } else { f"value-{key}" };
        value := numbers.get(&key).expect("missing numeric key");
        assert(value.* == expected);
    }
    missing := 50;
    assert(numbers.get(&missing).is_none());
    ordered := numbers.in_order();
    assert(ordered.len() == 50);
    for i in 0..ordered.len() {
        assert(ordered[i].0.* == i);
        if i > 0 {
            assert(ordered[i - 1].0.* < ordered[i].0.*);
        }
    }

    mut words := BTree<string, u64>::new();
    keys := []&str[
        "kiwi",
        "lime",
        "apple",
        "pear",
        "fig",
        "plum",
        "grape",
        "orange",
        "date",
        "banana"
    ];
    for i in 0..keys.len() {
        previous := words.insert(keys[i].to_string(), i);
        assert(previous.is_none());
    }
    assert(words.len() == 10);
    for i in 0..keys.len() {
        key := keys[i].to_string();
        assert(words.get(&key).expect("missing string key").* == i);
    }
    sorted := words.in_order();
    assert(sorted.len() == 10);
    for i in 0..sorted.len() {
        assert(sorted[i].0.* == keys[sorted[i].1.*]);
        if i > 0 {
            assert(sorted[i - 1].0.* < sorted[i].0.*);
        }
    }
    println(f"OK u64={numbers.len()} str={words.len()} sorted=true");
}
````

### zero_alloc_codec

````text
Write a standalone Grail program in `main.grl` implementing a zero-allocation binary packet codec:
1. Define `enum Kind: u8 { Ping = 1, Data = 2, Ack = 3 }` (using checked `Kind::from_u8`), a multi-payload/struct-variant `enum Packet { Ping(u32), Data { seq: u32, len: u16, tag: u8 }, Ack { seq: u32, ok: bool } }`, and `enum CodecErr { TooShort, BadKind(u8), BufferFull }`.
2. Implement `$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64` (big-endian wire format returning bytes written) and `$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet`.
3. Verify all 3 variants round-trip through a stack `[64]u8` buffer inside a `$no_alloc` helper function, AND verify malformed inputs (empty buffer -> `TooShort`, tag `99` -> `BadKind(99)`, 2-byte `Data` -> `TooShort`, tiny output slice -> `BufferFull`) return the expected error variants.
4. Print exactly `OK roundtrip=3 errors=4` on stdout and exit 0.

Environmental and procedural rules:
- Independent blind newcomer session. Work only in your own isolated workspace /tmp/p9-astra-t19-zero_alloc_codec, which is pre-created and is your cwd inside the runner. Leave your work there. No repository modifications anywhere. Do not spawn subagents, consult anyone, access other sessions, change settings, use fallback models, or use external sources.
- EVERY command (including all reading, searching, writing, building, checking, testing and running) must be executed only through borg.exec(..., host="archlinux") with SDL_AUDIODRIVER=dummy, using your private runner. No local commands or local file/workspace tools. Use the runtime only to submit commands and display results. The exact invocation pattern for each shell script is:
  print(borg.exec("SDL_AUDIODRIVER=dummy /tmp/p9-astra-t19/env/zero_alloc_codec <<'END_PRIVATE_SCRIPT'\n" + script + "\nEND_PRIVATE_SCRIPT", host="archlinux", workdir="/tmp", blocking=True))
  The runner accepts a Bash script on stdin with errexit enabled. Do not bypass it. It exports SDL_AUDIODRIVER=dummy, GRAIL_HOME=/home/shulgin/grail/.work/gate4-2a323a94f/checkout and GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail. Use only this pinned Grail compiler binary. Your workspace persists between calls.
- You may read only your own workspace files and the following public Markdown files relative to $GRAIL_HOME, and invoke the pinned compiler. No other repository lookups. Explicitly forbidden: compiler/, lib/, tests/, tools/, docs/design/, CHANGELOG.md, git log, other task directories, and all unlisted files. Limit searches to the exact permitted files. Allowed list:
book/README.md
docs/agents.md
docs/authority.md
docs/composition-tables.md
docs/contracts-guide.md
docs/defaults.md
docs/deliberate-limits.md
docs/design-rules.md
docs/diagnostics.md
docs/ffi.md
docs/hardware-pass.md
docs/jolt.md
docs/migration-0.9.md
docs/msdfgen.md
docs/NEXT_WINDOW.md
docs/packages.md
docs/platform-status.md
docs/reference.md
docs/releases.md
docs/stability.md
docs/style.md
docs/testing.md
docs/threat-model.md
docs/toolchains.md
- Keep a complete, honest friction journal in FRICTION.md in your workspace. Log every friction point, error, confusion, doc gap or contradiction, workaround and diagnostic with evidence and outcome, classifying as doc | limitation | bug | poor-message. Distinguish your own mistakes and uncertainties from product failures. Record honestly if none. Finish independently without requesting hints or follow-up.
````

````text
#!/bin/sh
set -eu
umask 077
export GRAIL_HOME=/home/shulgin/grail/.work/gate4-2a323a94f/checkout GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail SDL_AUDIODRIVER=dummy
export HOME=/tmp/.private TMPDIR=/tmp/.private XDG_CACHE_HOME=/tmp/.private/.cache
export PYTHONDONTWRITEBYTECODE=1
exec bwrap --die-with-parent --unshare-pid --ro-bind / / --dev /dev --proc /proc --tmpfs /tmp --bind /tmp/p9-astra-t19/scratch/zero_alloc_codec /tmp/.private --bind /tmp/p9-astra-t19/live/zero_alloc_codec /tmp/p9-astra-t19-zero_alloc_codec --chdir /tmp/p9-astra-t19-zero_alloc_codec /bin/bash --noprofile --norc -se
````

````text
enum Kind: u8 {
    Ping = 1,
    Data = 2,
    Ack = 3
}

$derive(Eq)
enum Packet {
    Ping(u32),
    Data { seq: u32, len: u16, tag: u8 },
    Ack { seq: u32, ok: bool },
}

enum CodecErr {
    TooShort,
    BadKind(u8),
    BufferFull
}

// One kind byte and a big-endian u32, followed by any variant-specific fields.
const PING_SIZE: u64 = 5;
const DATA_SIZE: u64 = 8;
const ACK_SIZE: u64 = 6;

$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64 {
    match pkt {
        Packet::Ping(id) => {
            if out.len() < PING_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ping.u8();
            out.store_u32_be(1, id);
            PING_SIZE
        },
        Packet::Data { seq, len, tag } => {
            if out.len() < DATA_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Data.u8();
            out.store_u32_be(1, seq);
            out.store_u16_be(5, len);
            out[7] = tag;
            DATA_SIZE
        },
        Packet::Ack { seq, ok } => {
            if out.len() < ACK_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ack.u8();
            out.store_u32_be(1, seq);
            out[5] = if ok { 1u8 } else { 0u8 };
            ACK_SIZE
        },
    }
}

$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet {
    if buf.len() == 0 {
        return CodecErr::TooShort;
    }
    kind := Kind::from_u8(buf[0]).ok_or(CodecErr::BadKind(buf[0]))?;
    match kind {
        Kind::Ping => {
            if buf.len() < PING_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ping(buf.load_u32_be(1))
        },
        Kind::Data => {
            if buf.len() < DATA_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Data { seq: buf.load_u32_be(1), len: buf.load_u16_be(5), tag: buf[7] }
        },
        Kind::Ack => {
            if buf.len() < ACK_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ack { seq: buf.load_u32_be(1), ok: buf[5] != 0 }
        },
    }
}

$no_alloc fn roundtrip(pkt: Packet, buf: &mut [u8], expected: &[u8]) {
    n := encode(&pkt, buf).expect("encode failed");
    assert(n == expected.len());
    wire := &buf[..n];
    assert(wire == expected);
    assert(decode(wire).expect("decode failed") == pkt);
}

$no_alloc fn verify() {
    mut buf: [64]u8 = [0; 64];
    roundtrip(Packet::Ping(0x12345678), &mut buf[..], b"\x01\x12\x34\x56\x78");
    roundtrip(
        Packet::Data { seq: 0x89abcdef, len: 0x4567, tag: 0xfe },
        &mut buf[..],
        b"\x02\x89\xab\xcd\xef\x45\x67\xfe"
    );
    roundtrip(Packet::Ack { seq: 0xff001122, ok: true }, &mut buf[..], b"\x03\xff\x00\x11\x22\x01");

    Err(CodecErr::TooShort) := decode(b"") else {
        panic("empty input");
    };
    Err(CodecErr::BadKind(99)) := decode(b"\x63") else {
        panic("unknown kind");
    };
    Err(CodecErr::TooShort) := decode(b"\x02\x00") else {
        panic("short Data");
    };
    ping := Packet::Ping(1);
    Err(CodecErr::BufferFull) := encode(&ping, &mut buf[..1]) else {
        panic("tiny output");
    };
}

$no_alloc fn main() {
    verify();
    println("OK roundtrip=3 errors=4");
}
````

### http_server

````text
Write a standalone Grail HTTP/1.1 server in `main.grl` that:
1. Binds a TCP listener on `127.0.0.1:0` (ephemeral port) and prints `LISTEN <port>` on stdout (flushed) once listening.
2. Handles incoming connections concurrently (e.g. via `task_scope`) and responds with valid HTTP/1.1 (`Content-Length` + `Connection: close`) for:
   - `GET /health` -> `200 OK`, body `ok`
   - `GET /echo/<msg>` -> `200 OK`, body `<msg>`
   - `POST /shutdown` -> `200 OK`, body `bye`, triggers graceful shutdown so the server stops accepting new connections, finishes in-flight responses cleanly, and exits with code 0.
   - Any other route -> `404 Not Found`, body `not found`.
3. Properly closes every linear listener/stream handle without leaks or aborts.

Environmental and procedural rules:
- Independent blind newcomer session. Work only in your own isolated workspace /tmp/p9-astra-t19-http_server, which is pre-created and is your cwd inside the runner. Leave your work there. No repository modifications anywhere. Do not spawn subagents, consult anyone, access other sessions, change settings, use fallback models, or use external sources.
- EVERY command (including all reading, searching, writing, building, checking, testing and running) must be executed only through borg.exec(..., host="archlinux") with SDL_AUDIODRIVER=dummy, using your private runner. No local commands or local file/workspace tools. Use the runtime only to submit commands and display results. The exact invocation pattern for each shell script is:
  print(borg.exec("SDL_AUDIODRIVER=dummy /tmp/p9-astra-t19/env/http_server <<'END_PRIVATE_SCRIPT'\n" + script + "\nEND_PRIVATE_SCRIPT", host="archlinux", workdir="/tmp", blocking=True))
  The runner accepts a Bash script on stdin with errexit enabled. Do not bypass it. It exports SDL_AUDIODRIVER=dummy, GRAIL_HOME=/home/shulgin/grail/.work/gate4-2a323a94f/checkout and GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail. Use only this pinned Grail compiler binary. Your workspace persists between calls.
- You may read only your own workspace files and the following public Markdown files relative to $GRAIL_HOME, and invoke the pinned compiler. No other repository lookups. Explicitly forbidden: compiler/, lib/, tests/, tools/, docs/design/, CHANGELOG.md, git log, other task directories, and all unlisted files. Limit searches to the exact permitted files. Allowed list:
book/README.md
docs/agents.md
docs/authority.md
docs/composition-tables.md
docs/contracts-guide.md
docs/defaults.md
docs/deliberate-limits.md
docs/design-rules.md
docs/diagnostics.md
docs/ffi.md
docs/hardware-pass.md
docs/jolt.md
docs/migration-0.9.md
docs/msdfgen.md
docs/NEXT_WINDOW.md
docs/packages.md
docs/platform-status.md
docs/reference.md
docs/releases.md
docs/stability.md
docs/style.md
docs/testing.md
docs/threat-model.md
docs/toolchains.md
- Keep a complete, honest friction journal in FRICTION.md in your workspace. Log every friction point, error, confusion, doc gap or contradiction, workaround and diagnostic with evidence and outcome, classifying as doc | limitation | bug | poor-message. Distinguish your own mistakes and uncertainties from product failures. Record honestly if none. Finish independently without requesting hints or follow-up.
````

````text
#!/bin/sh
set -eu
umask 077
export GRAIL_HOME=/home/shulgin/grail/.work/gate4-2a323a94f/checkout GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-2a323a94f/checkout/.work/native/e84c7c3a6c4edb5ba1e48477/grail SDL_AUDIODRIVER=dummy
export HOME=/tmp/.private TMPDIR=/tmp/.private XDG_CACHE_HOME=/tmp/.private/.cache
export PYTHONDONTWRITEBYTECODE=1
exec bwrap --die-with-parent --unshare-pid --ro-bind / / --dev /dev --proc /proc --tmpfs /tmp --bind /tmp/p9-astra-t19/scratch/http_server /tmp/.private --bind /tmp/p9-astra-t19/live/http_server /tmp/p9-astra-t19-http_server --chdir /tmp/p9-astra-t19-http_server /bin/bash --noprofile --norc -se
````

````text
use io;
use ip;
use socket;
use strings;

const MAX_HEAD: u64 = 32768;
const READ_TIMEOUT_MS: u64 = 3000;

fn reply(stream: &socket::Stream, status: &str, body: &str) -> io::Error!() {
    response := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n{body}";
    _ := stream.write_all(response.bytes())?;
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &str) -> io::Error!() {
    target := line.strip_suffix(" HTTP/1.1") ?? "";
    path := target[..target.find("?") ?? target.len()];
    if path == "GET /health" {
        return reply(stream, "200 OK", "ok");
    }
    if Some(msg) := path.strip_prefix("GET /echo/") {
        return reply(stream, "200 OK", msg);
    }
    if path == "POST /shutdown" {
        // Wake accept without cancelling other requests in the scope.
        listener.shutdown().ignore();
        return reply(stream, "200 OK", "bye");
    }
    reply(stream, "404 Not Found", "not found")
}

fn content_length(headers: &str) -> u64? {
    for field in headers.lines() {
        lower := field.to_ascii_lower();
        if Some(value) := lower.strip_prefix("content-length:") {
            return value.trim().parse_u64();
        }
    }
    0
}

fn handle(stream: &mut socket::Stream, listener: &socket::Listener) -> io::Error!() {
    mut buf := []u8[0; MAX_HEAD];
    mut used := 0;
    while used < buf.len() {
        n := stream.read(&mut buf[used..], READ_TIMEOUT_MS)?;
        if n == 0 {
            return;
        }
        // A delimiter can straddle two reads; recheck only the last three bytes.
        start := used.saturating_sub(3);
        used += n;
        if Some(offset) := buf[start..used].find(b"\r\n\r\n") {
            head_end := start + offset;
            line_end := buf[..used].find(b"\r\n") ?? return;
            line := strings::validate(buf[..line_end]) ?? "";
            headers := strings::validate(buf[line_end..head_end]) ?? "";
            length := content_length(headers) ?? return reply(
                stream,
                "400 Bad Request",
                "bad length"
            );

            // Closing with unread request data can reset the connection, losing the reply.
            mut left := length.saturating_sub(used - (head_end + 4));
            mut chunk := [0u8; 4096];
            while left > 0 {
                count := stream.read(&mut chunk[..left.min(chunk.len())], READ_TIMEOUT_MS)?;
                if count == 0 {
                    return;
                }
                left -= count;
            }
            return route(stream, listener, line);
        }
    }
    reply(stream, "431 Request Header Fields Too Large", "headers too large")
}

fn serve(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    handle(&mut stream, listener).ignore();
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false)?;
    println(f"LISTEN {listener.port()}");
    task_scope(|sc| {
        while Ok(stream) := listener.accept(0) {
            _ := sc.spawn([move stream, &listener] || serve(stream, &listener));
        }
    });
    // All workers have returned and released their shared listener borrows.
    listener.close()?;
}
````

## Public corpus and doc scan · pattern first

````text
b7e999429bed15317ada3b65f21572279b2b2cbbde85be73fc962619c151a98f  book/README.md
51852c80ea60f10abf77435a79eb2e204eb63607e8dd308d61f506610ef0fb49  docs/NEXT_WINDOW.md
4e63ad8c8a64c28fbd01198eed71b3fa88e88e363499e79675ac23b5e7a763e8  docs/agents.md
d5c01c7f48cd747ca60bf6fea3e1b20b1095a3803a0f85bbe49bac8b9e762617  docs/authority.md
54648563bf33bca42583cd90da7dc9764b96ff563cf850dd1b94a3034fd6642d  docs/composition-tables.md
9c94ee11389355f92c73ec3f65c7643c547a231369f13634c4dbf21ac446856d  docs/contracts-guide.md
7a6f4174b80d3cd3bf975d8844fc4b95b6a8298f466701c83775556b405cd625  docs/defaults.md
d9ba846ac196efac5a5cd87ce65e87d95eb30c69d71be74fdf9be235aa29f0be  docs/deliberate-limits.md
dfd007accd4febe0a6dfb349e34fc4167892c85c0d2c01458a4d3be194564867  docs/design-rules.md
3998eb9b6c604faaf5dfe960f382b3f23bf76f7d163a20f4cdc733a10c517bea  docs/diagnostics.md
7483d9b6a3f6b22cfdc97664edd13712a9cf9443a9274962c77d49e03400adf7  docs/ffi.md
94e8de1653337de78e1114c4e0c004175a3fef304c9acaffa128c3978fa4a11a  docs/hardware-pass.md
42b8d93f9ef8af34acdea41602ec0b57f9615a6e3ac5409ee9584b0460bac391  docs/jolt.md
58afb50794d6132e28edab54519f6ab9b4c5a818a78f6d5249f6949fe3be5edc  docs/migration-0.9.md
fd0708f5c99b9b395708856208993022bc8b09dc1e6f4a155823ece93ae45233  docs/msdfgen.md
4b8cb46c8f89914cfdf10ced6f2aa3e4a98148aebeb3987ea59801f0d1d98b90  docs/packages.md
3aa99f346fc623b5febc260b7cd2c46840a464affc6375d84b2ce59bf4563932  docs/platform-status.md
c4e9db92895dba9abd07d7cc071a4425eeff5e5d2953bcb515b0dc0970f49007  docs/reference.md
cf2b4dd396454c5c731cc5c2ee2e9660c47f465276ebca31d5139eae4f369201  docs/releases.md
d1f3288f6b5b9844662fc57b41a211ed6359aca23c3f03a84c882014246dfc10  docs/stability.md
610e8f28adbbc32069f2f1c1de1aaf82293f1a800650613151006c951f05a719  docs/style.md
3f1778a62f2c4b0ebd516b8ddf2233478f1d353439ab5c91ff0f60ef2dca0f84  docs/testing.md
18043928479774d9b14030d9b9594d0d66a30ff712626ab38d3de2ac0f94d214  docs/threat-model.md
c485b17d71dafcf8231edec058693216a69d4759edd7b29a65af27cd398fb4f8  docs/toolchains.md
````

````text
fs::read\b|arg_bytes|(?:args\(\)|args_bytes\(\))\[0\]|[.](?:insert|remove|pop|split_off|split_once|find|strip_prefix|parse_u64)\(|\bparse_u64\(|socket::bind|Ip::parse|\bv6_only|\btimeout_ms|\bwrite_all\(|\bflush(?:es|ed|ing)?\b|\bload_u32_be\b|\bstore_u32_be\b|diagnostic carries a stable code|unknown function or method|GRAIL_CACHE_DIR
docs/agents.md:22: 1. Every diagnostic carries a stable code. `grail explain E6200` prints what
docs/authority.md:36: - `root.args(&self) -> [][]u8` and `root.arg(&self, i: u64) -> ([]u8)?` (and identically `env.args(&self) -> [][]u8` and `env.arg(&self, i: u64) -> ([]u8)?` on `authority::Env`): raw byte-exact process command-line arguments (`args()[0]` is the executable path; `arg(i)` returns `None` when `i` is out of range, preserving arbitrary non-UTF-8 Unix bytes).
docs/authority.md:58: use `socket::Listener` (`socket::bind`, `accept(timeout_ms)`); use the authority `Listener` when the
docs/authority.md:91: normalised, root-joined path to `fs::read`/`fs::write`, so a relative path cannot silently read
docs/authority.md:187:   (for example through `fs::read`, `env::var`, or a helper module that opted in) from a module
docs/diagnostics.md:83: | E0002 | unknown function or method |
docs/packages.md:126: | `process` | Spawning, exec, process exit/args (`process::*`, `env::args`, `env::args_bytes`, `env::arg_bytes`, `host::command`, `spawn`, `fork`, `exit`, `host::argc() -> u64`, `host::arg(i: u64) -> []u8` raw OS bytes for `i < host::argc()`) |
docs/reference.md:187:   `load_u32_le(&self, at: u64) -> u32`, `load_u32_be(&self, at: u64) -> u32`,
docs/reference.md:192:   `store_u32_be(&mut self, at: u64, value: u32) -> ()`,
docs/reference.md:870:   the error. `fs::read` reports a failed close after success, not instead of a read failure.
docs/reference.md:1029: pub fn parse_u64(s: &str) -> ParseError!u64 {
docs/reference.md:1041:     val := parse_u64("42").expect("literal digits are valid");
docs/reference.md:1042:     fallback := parse_u64("x") ?? 0;
docs/reference.md:1043:     parse_u64("").ignore();
docs/reference.md:1399:   and `fn write(&mut self, data: &[u8]) -> Error!u64` / `write_all(&mut self, data: &[u8]) -> Error!()`.
docs/reference.md:1427:   relative `timeout_ms: u64` instead. There is no third spelling.
docs/reference.md:1627:   `U+FFFD`), while `env::args_bytes() -> [][]u8` and `env::arg_bytes(i: u64) -> ([]u8)?` (or
docs/reference.md:1635:   - `use fs;` / `use net::v2::codec;` — binds module (`fs::read`, `codec::encode`, or full `net::v2::codec::encode`).
docs/style.md:104: **Live.** A declared module writes its own `use` lines. Qualify (`fs::read`) rather than import
docs/style.md:216: v := queue.pop().expect("pop failed"); // which invariant?
docs/style.md:219: v := queue.pop().expect("the loop runs only while the queue is non-empty");
docs/toolchains.md:55: checkout's runtime. A `grail build` without `GRAIL_CACHE_DIR` keeps its store in
````

## SHA-256 manifests · relative to each frozen directory

### clib_cli

````text
19c693bf05038917e4854a0ad4bcace63c9f779ee95b6ecfb1490e4885100f07  ./FRICTION.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  ./libmini_crc.a
3fc9674f76a4eaba4d1166f77b0b16650422427ab078556fd53f6326b3e8f39b  ./main.grl
5ec7cce4484bdd453a9c6433139aaabcbbf6bca3ffb2a65a6d6cfad9bcef650d  ./mini_crc
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  ./mini_crc.h
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/bytes.links
e55450f890b3dcc2ef2941e25aa75ee67ec1567497ea50ea60e2871491c35161  ./mini_crc.modules/bytes.o
5cacb28ffad5803117b2a78b980a4c33e8f732e9fa412702d0c6a91ed6d89c35  ./mini_crc.modules/bytes.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/bytes.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/clone.links
2e28382bb5dd4903531b5a6ef5dc932abb55a74cb0fa42558d27b7ed1469d33a  ./mini_crc.modules/clone.o
074b845dcd1ca8bdef51fbe93e470db7084a207929cdc27de0943a6f57d00ce8  ./mini_crc.modules/clone.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/clone.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/core.links
b703bb379bd698bea287fdc575dfeb37bfe3e2173e3aff26f97c1dbc73bf7f8e  ./mini_crc.modules/core.o
538564cfc183b4bcdd1b227155efe00e88021c662d833216456e1920af11bc1c  ./mini_crc.modules/core.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/core.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/env.links
138c97434f099c4d527404459d91d2e15158e458cdec974940e62773c4993922  ./mini_crc.modules/env.o
9876c4a43caefa6e06fe346d7f8f2f81f648cc50f100800ee65228cfb55cf4d5  ./mini_crc.modules/env.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/env.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/errs.links
b703bb379bd698bea287fdc575dfeb37bfe3e2173e3aff26f97c1dbc73bf7f8e  ./mini_crc.modules/errs.o
538564cfc183b4bcdd1b227155efe00e88021c662d833216456e1920af11bc1c  ./mini_crc.modules/errs.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/errs.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/float.links
2da4d82880fcd172aa84a0a90d527fac14021f034683a6f6a53efb16dd872c73  ./mini_crc.modules/float.o
676c5170c758ea37cff03ee0f1579c585c450fd6ae294a35fa880394818b29c2  ./mini_crc.modules/float.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/float.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/fs.links
3d81a958d124fed0a11707f4721a8d9461b65cc99920dad997c5fdbf4793c3c0  ./mini_crc.modules/fs.o
42171011f94a886f25feabc81fe15657e5604a99600c886aa7bb1cb1b0d2cd81  ./mini_crc.modules/fs.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/fs.s
2bf8374200837040be8f2b5284d606346491ee8232fb1ec6301b5d94f5edb773  ./mini_crc.modules/interfaces/bytes.iface
09f748452fb9726e843de432b49fddd015fd44fb17e89f189656a45d24e11a48  ./mini_crc.modules/interfaces/clone.iface
028f1e93f62b9535c32ae756b9da70812bbb50b88b681e2b398ff4b77c01f9c4  ./mini_crc.modules/interfaces/core.iface
cad04b612e52afb5de2eb6f1bafed62b780530ab0004260203ef79f868752ed6  ./mini_crc.modules/interfaces/env.iface
f9f830a7d6bd69eb15816f46bfdf69631220850cd00140c00516b3d517fcaf98  ./mini_crc.modules/interfaces/errs.iface
1499fdb621ee651dc3eb2fed165cf108d22bedb7f660b914776b3384ac5e03bd  ./mini_crc.modules/interfaces/float.iface
add0255d67a7c03ec0fe5e2ac6245197ff098abdba5c64bcb0e788cddc1ea070  ./mini_crc.modules/interfaces/fs.iface
d29fe010d291190fa6d60a050fd72afa9eac58e1f14d6f466054176c6a30bcd7  ./mini_crc.modules/interfaces/interfaces.manifest
b9316bfec473214038cec1f90d107b8b92f64de35a7e7ad2eb9d147b8c2980e2  ./mini_crc.modules/interfaces/io.iface
403e11d51dc33437cd93a6fb0d747f4a7d99bd5dd4df365e0d872a4fde8ee91d  ./mini_crc.modules/interfaces/iter.iface
9e65ebdcbe0a74ec3851de553211924b6142d3b65523c1d3be27a55f26f39529  ./mini_crc.modules/interfaces/main.iface
d0fe16f5f8c704bfb6701ef97a80bbb48bdf2f0f6e8f1774a49d9d134d59cfca  ./mini_crc.modules/interfaces/ops.iface
ef8b55f26190826986fbff54464d51ce1ea03263415bca600aedbab5c82fb1db  ./mini_crc.modules/interfaces/order.iface
fbb21e655506c25a840c184ef4f3f3153aade67c444d8a0b09c6a2bd22b84de1  ./mini_crc.modules/interfaces/runtime.facts
ec9fe8c01513f01ecb69a2ca2284fae0112ee2524b72b0bd8257d1e5ed84a6a6  ./mini_crc.modules/interfaces/scalar.iface
07643a67a940f6d126476e1094101330f6bc4fa06c1be9356925946a409f75a8  ./mini_crc.modules/interfaces/strings.iface
481dc1928c288eaab70bfd39f35c25d77ad99e53d3006899a81321b8d5055eb8  ./mini_crc.modules/interfaces/time.iface
498e577f89f5da11d186ddb75e7c9efc3c9bd88292feb3b752099384c322ccd4  ./mini_crc.modules/interfaces/vecs.iface
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/io.links
4314a417bffd9444fd030b394ff31bb968380b88b3e9d76b68a0ed3d7139cf41  ./mini_crc.modules/io.o
2a16b908383a05469d67c6ee62d2c6f76f8b3d4e5453c735dfdcdeb195d8c107  ./mini_crc.modules/io.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/io.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/iter.links
7161b5da3d53db598f6df6a1215aee878c8d8aa63592c6ee5dd7557a8fdb99d7  ./mini_crc.modules/iter.o
26f5f9596c4ee13d7d6a5358950a174840ab06ed26e87fe8081a01f564d057c1  ./mini_crc.modules/iter.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/iter.s
2f2b08777bddc542f9989c2af39581f3b62d685097cd4c346b05a455d5c67c40  ./mini_crc.modules/main.links
99762a997ff8c2ad62736f1d19ce941d41ae812586b8efef1566058c6daf982d  ./mini_crc.modules/main.o
538564cfc183b4bcdd1b227155efe00e88021c662d833216456e1920af11bc1c  ./mini_crc.modules/main.o.units
59cc2d09d69691615e0ec247a0e2e2e76cafc14812dfd26d406a0d6b329dfb98  ./mini_crc.modules/main.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/ops.links
ab37a68d63206bccb421a53629dd92c7363ae304e2f60e3be4f3769210c6a167  ./mini_crc.modules/ops.o
e38211dcadbf619c4c4bdb147360281b186ede029bdbd3b164f6f160d5e530c5  ./mini_crc.modules/ops.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/ops.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/order.links
525dd4bfeb568f6033696a54d5b7a71384d74909e3c15e66cdc11db7a1349bf6  ./mini_crc.modules/order.o
8700f274e5a6d0e2898847ad9af28b1c18a19cdfe872947739666119bd3501a9  ./mini_crc.modules/order.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/order.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/runtime.links
ca6ffcc12f988b4702f8d127aa28c67afe4890594858a6f05ad925f12ff50523  ./mini_crc.modules/runtime.o
75f723aa3ab58839d27870dad637b13a09baa188dbd41d69718937c5937b6c3b  ./mini_crc.modules/runtime.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/runtime.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/scalar.links
05f4adc512c041fa76be84e748393ac7f41ee18f6070e9c397c3517cb6a77932  ./mini_crc.modules/scalar.o
03d2d3690d50fbf2924b73ddec39e9fde7443e6229ae42fe2a3c9e1083756339  ./mini_crc.modules/scalar.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/scalar.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/strings.links
faf2e6af8cce07578acfb61c5ebe08480d448ecefb558daa07201fc163286c7c  ./mini_crc.modules/strings.o
6a9d26aa1b68ca4f83b508b3e2d0e7acbe10537397b3ba6efdc0e91527858fde  ./mini_crc.modules/strings.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/strings.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/time.links
fee6b84470b829ee1664ee883cbfd8e4281e29ecc8d125ab8791201e36d41373  ./mini_crc.modules/time.o
e2a50c7e789475a243b8e196d7a9aa6cef32fe3bb1945be2fe06b02d9530fb60  ./mini_crc.modules/time.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/time.s
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/vecs.links
c3cbcc9ec14abccf0f6487aa6eeb6f552c44a845e59fd6e7d8744b92ac10f7a0  ./mini_crc.modules/vecs.o
9cd48836288d1453fdc4e0c888d4770af129c180e4a26ce7c98c28c22b65dfd7  ./mini_crc.modules/vecs.o.units
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  ./mini_crc.modules/vecs.s
2bf8374200837040be8f2b5284d606346491ee8232fb1ec6301b5d94f5edb773  ./target/main.modules/interfaces/bytes.iface
09f748452fb9726e843de432b49fddd015fd44fb17e89f189656a45d24e11a48  ./target/main.modules/interfaces/clone.iface
028f1e93f62b9535c32ae756b9da70812bbb50b88b681e2b398ff4b77c01f9c4  ./target/main.modules/interfaces/core.iface
cad04b612e52afb5de2eb6f1bafed62b780530ab0004260203ef79f868752ed6  ./target/main.modules/interfaces/env.iface
f9f830a7d6bd69eb15816f46bfdf69631220850cd00140c00516b3d517fcaf98  ./target/main.modules/interfaces/errs.iface
1499fdb621ee651dc3eb2fed165cf108d22bedb7f660b914776b3384ac5e03bd  ./target/main.modules/interfaces/float.iface
add0255d67a7c03ec0fe5e2ac6245197ff098abdba5c64bcb0e788cddc1ea070  ./target/main.modules/interfaces/fs.iface
0c6e99adff58c7efe05e76a2e927c04b5b95e82f79215938d810c398321025fa  ./target/main.modules/interfaces/interfaces.manifest
b9316bfec473214038cec1f90d107b8b92f64de35a7e7ad2eb9d147b8c2980e2  ./target/main.modules/interfaces/io.iface
403e11d51dc33437cd93a6fb0d747f4a7d99bd5dd4df365e0d872a4fde8ee91d  ./target/main.modules/interfaces/iter.iface
d0fe16f5f8c704bfb6701ef97a80bbb48bdf2f0f6e8f1774a49d9d134d59cfca  ./target/main.modules/interfaces/ops.iface
ef8b55f26190826986fbff54464d51ce1ea03263415bca600aedbab5c82fb1db  ./target/main.modules/interfaces/order.iface
967a85effd30feca8ac97d2cf658e69637d7cc6f76c91679a9a09b666bb6dd17  ./target/main.modules/interfaces/runtime.facts
ec9fe8c01513f01ecb69a2ca2284fae0112ee2524b72b0bd8257d1e5ed84a6a6  ./target/main.modules/interfaces/scalar.iface
07643a67a940f6d126476e1094101330f6bc4fa06c1be9356925946a409f75a8  ./target/main.modules/interfaces/strings.iface
481dc1928c288eaab70bfd39f35c25d77ad99e53d3006899a81321b8d5055eb8  ./target/main.modules/interfaces/time.iface
498e577f89f5da11d186ddb75e7c9efc3c9bd88292feb3b752099384c322ccd4  ./target/main.modules/interfaces/vecs.iface
````

### generic_btree

````text
783b68cf028f8c7c42f44714de56644e6a2156cb4a3fe4408c3d9616b1a5213b  ./FRICTION.md
fff502dd5da318dce592738a0ac4971a23655c5cc06a01b90d2745324b9e8e6d  ./main.grl
````

### zero_alloc_codec

````text
9102cdf5ced3ace7092d677d74f54752f692545d532af8c4709f0886e91fdbc2  ./FRICTION.md
f9ef5d3bc481c04274178cf8af75d22de300b1bca7e16823501726e9afb47710  ./main.grl
````

### http_server

````text
56b47649cf22d319cff874e1b503039b6e5d78682f31e9d20519475622263bcd  ./FRICTION.md
348254786d1a3c7d2f1315173256623e5b276e4aeb544dea4bbeee8fd2d3e5bf  ./main.grl
````

### Receipt and replay hashes · paths from trial root

````text
2919f6c40a4e5c1ce7bdd0cbcaaeba5894e22b187cf261cd07661f2632fae269  env/audit
a34f3aea779ce5fb12f2c67932e26381ef31d921f9613ca9d6b074c0d0e982e0  env/clib_cli
3e2515f51cfc2ddb2b7cc652f3e440d297c9b5007b4eef14e4e8ecc1011f716e  env/generic_btree
f68dfc954a0e2ebf5f94c3cc2a01227f45e1a93248184ee18a5c7467e3be45f4  env/http_server
7cc034e5bf026b0114b31932518dc244dee9e56c4d2bb8e4e9146098d53b353a  env/zero_alloc_codec
fdad2de9fe49f4d15b102c1dc6603477f0531e3c34e5d5b67ef7c74971df47db  receipts/audit.out
14cc4b0f23528a37f3e69b8f2ed4252e93b5cdaba10a238a628ecbead3c06bf6  receipts/audit.py
1df62eca403e4faf3cc92a8e2aec3d5c40a71395f140678083dd2c92019fc538  receipts/commands.json
7fa55ae44fba9bf4339d6b2aea91292d8e8e469208a4598581062ac8b2b94ce1  receipts/docscan.txt
a0a3a9d6a21212d03900f200dcb1e0d5fdfef89e14c3f9fc7c5e6fe517409ce8  receipts/evidence.json
f460781c06d751de39b7a3c5ae0b45f0287cf5375d0fa77898506dcaba864c10  receipts/evidence.py
aae8ace3cfb9f9ee410c925e910445b93c25d7abfa51d945064d35c36a634d26  receipts/findings.md
29313ad8c7e124b72f594f508b2a6ad6aee2c2d222bebf3c952c012ce43d8bed  receipts/freeze.out
45d971d1413e56e31493989c1d55107d7905790d82d9f90a40f16669fbb3ce28  receipts/freeze.sh
3da0dc0176c6b143e9047788fd68076e15b1f1bff894d5e68eaa8d1bda3e8624  receipts/grade-clib_cli.json
975f7913049ae7b5daa6c82541b00e58cb4ec6cbdc6678f0a8fb2294f79f7df4  receipts/grade-generic_btree.json
33b7506beec9723770b4acb0a53c1a02f85e6cb6fa490ce4a56f6e4d4f98de11  receipts/grade-http_server.json
ef5c91a4e6924a2b61ddc1c2c7da591f5fd68a0a7a5f059c025b057b48aeee16  receipts/grade-run.json
4b7b0409aa7e98392ff85f47fa3fbd6e3ff0158d957806c974336795ccd2e8c6  receipts/grade-zero_alloc_codec.json
63ea8b962282bf9b55a7406c48981c1fe8e714010580a726c74134b0438c0ff9  receipts/grade.py
4823ccb1ff92ab5f747a0135458e6fff69384aefb3eaa3e17688cb36966ccfd8  receipts/launch.json
93e065a0b4b2b7872cbf90bf26fec578bf35005a0df76e4865280d574ccea957  receipts/notes.md
8c3110c6f76cdf945a01fdfc24da019373b69acb0e18dfbc35b6a75317a619cd  receipts/postflight.out
0aa9657228883e96f745f9ee39c33b7cfa4c98272212a44cfdb30aba6e1ea59f  receipts/postgrade.json
6405560ef3a4b57e43be32391b16db49e4a232ae7b366794febe4040dcbf7bb4  receipts/preflight.json
0aa9657228883e96f745f9ee39c33b7cfa4c98272212a44cfdb30aba6e1ea59f  receipts/pregrade.json
6e2158da2627d5b465b696bb59bc0bd9c7992bd5bd998b4970f6e2f1ec67a88e  receipts/public.sha256
0683bfe20688c317d6cb4c41d95e8c1e4bad43d0621b85f7281d57f9fb1662d9  receipts/render.py
4cbe1067d51f7deb4e7d905d13d774a8af295d018e8c2a5805ffb1a16233c3dc  receipts/setup.sh
9aa2275f2e295800c51c9e210217737fd96ad1be5ca71fceaf9014a1f48aba5b  receipts/shell-access.txt
49c9de53e6e94e4a90d8310d83e679d84a8608e271e481156909a542ad94a510  receipts/submissions.json
c0a7cfa92e265bd82b3b23b20ca4781b88077cca8b78628b34beab094de45231  receipts/summary.md
0a3ddbd7740570f3f8d6e1423aa5021b7dc68f8774dde11268f3920632e35b03  receipts/t19-clib_cli-journal.json
33c941d089eab684b8670ddfa7e542275451814fcc44d203615a811e1466911f  receipts/t19-generic_btree-journal.json
1e52128db1fd98d52e8d5fdad87cd49abd9678a78c107b25a70eabdb030cbe18  receipts/t19-http_server-journal.json
7b032d1de397e791a3225831627d90d26944d95ba0eb60a97e7276049578c7a7  receipts/t19-zero_alloc_codec-journal.json
b425a3ba14a7b568759c8c4525861169de4963018405eeccf48d883d47028b09  receipts/waits.json
3489b56532daff8e9e6263f10ffd67c7408ebf0d6a0c50ce58514ba3eab474f7  replay/args/main.grl
e525bd2febe3a65b5bdcd763b9cf1cd030bebbe07961354be81e4db468c76da7  replay/bind/main.grl
ee8dffb2742b91b02567d9ecef65ae8b39792bcc824d93c70e1118a80906a97a  replay/bind-str/main.grl
fbb292d8bf481f9a8b6346636e28b08111f45ba80e8a5bff75a7d32553e9c4aa  replay/cache/main.grl
b8eeab2313255b67c293b2ad7f644d5cd59b36f35d4057e50a36d9eba7e90dc0  replay/context/main.grl
73e6e80606b1ea553e4fc555a44a177bc9162ff9454114b6ccb9ad0c6df0c7c2  replay/effects/main.grl
d28b681e1548eebb4d2ba4637f2ed68329254bb58a71563fc310683291cce75b  replay/expl-bytes/main.grl
e77b23a873b74979998111737e27388ee3984586304c8ecd3d515d801f26291f  replay/expl-ok/main.grl
2f6f920d25dcfee5091b1884c07c979891b6049872c2c7dff41918011c6f1474  replay/explain/main.grl
8af2dcd2e42711bc91946ca6c5d9de786e7985e080ae696ded6f861322a1f0ee  replay/extra.json
9c32caf82c85f98a8844f28b76ae013bc89b022bc7315fd87389922f737a4c33  replay/extra.py
3fc9674f76a4eaba4d1166f77b0b16650422427ab078556fd53f6326b3e8f39b  replay/fmt/main.grl
99bbd117fe322088c83e883ef774e6112b6edecc289039cb8118c8b13f4123fe  replay/ip/main.grl
d358dc83c6511c10f3b412fcb16423fbdb22edafc2876eabe84d70ba80a15faa  replay/listener/main.grl
3cdd25968e01b57be6b832da4e01123100f2c92d942560009329c0deb994fc2e  replay/mut/main.grl
348254786d1a3c7d2f1315173256623e5b276e4aeb544dea4bbeee8fd2d3e5bf  replay/new/main.grl
64e9ae91ef2474ac5a05f2c8d90bde5b7275ce1f27511212d0998539abddb66c  replay/old/main.grl
0f461b3b618ccd957de89cd77cf4b6ed250391054a7031d8a06c38088f9a10a9  replay/optional/main.grl
dad09dcab39fedaad32dc251bc8fa34e78045912f3d52de2eb614e10928e8739  replay/probes.json
c7128d6e08463dc937641a128725e0454f8714f705ba3d37bd7fbf31973c6e9a  replay/redundant/main.grl
dddbd13a524db4f27fabc96c42dbcd0d9bb22bf2cecc2914bec2c1589a46143e  replay/remove/main.grl
055332c75b700e9bf5ffb9c3f688e73d68f3687c71dbaf4980d98fa352c03719  replay/results.json
e8cebdc6e85bf7f1e07e25de57e0229709ed6cb717abafe79107286870950e93  replay/run.py
66e4a70a37c568f667203b5c21208ea44d48fb668024cb30090e1351be26b6e7  replay/search/main.grl
f207ffb7b989f18ffa756e1e91ad848b143f84a069005ffc9cfea19fd69e5333  replay/shared/main.grl
13c2d0c4157ad49715ba99848a74d1b170e50bd5a9608b4205decbbac6938056  replay/split/main.grl
fb4b50ac054fe55e43dce45508ae30315ae8fc322ead8d06e6d0cd8d42ebeb11  replay/stream/main.grl
9349e37b438b64433035e5ea991a85cc1077f0a3976f61466f0a54ce0ca42717  replay/suffix/main.grl
da3f6305a31ba3eb445cce7308ae388da1565fe5aaa6631ed2c1cf453571d514  replay/timeout/main.grl
be2d097bf13c8d5b8b8a111f16957537287215bb8313f3fe359e05676e729d5b  replay/transport.out
72d24ac4ab998addb97412d7f8cabbfe05d69b555fc38926f84d43e82625d56d  replay/transport.py
234f3f67b886aac3af0c588bf52af94730525ac1f9f49c003c49eb8a68dcaedb  replay/warnings.json
6df0b7ce01fda3a238b1f45517f96c00bc5883991a566971997af3374880a388  replay/warnings_probe.py
b851d91645ece150d9e733afbc123f9465e4a9a4e6201d2bfd91eaed769a01c9  replay/write/main.grl
````

## Verbatim FRICTION.md appendices

### frozen/clib_cli/FRICTION.md

````text
# Friction journal — mini_crc CLI

Scope: private workspace, supplied header/archive, permitted Markdown, pinned compiler.

- **doc — finding the file/argument API (newcomer uncertainty).** `docs/reference.md` §12 lists `env::arg_bytes(i)` and mentions `fs::read` under imports, but does not show the `fs::read` signature or say there whether the executable is argument 0. Its linked host-I/O chapter is outside the allowed set. I used `docs/authority.md:36` (index 0 is the executable for `root.args()`), `docs/style.md:501` (byte views for OS paths) and §7 of the reference (fallible `main` and `.context`) to try `env::arg_bytes(1)` with `fs::read`. This is a gap in the allowed material I found, not evidence of a compiler problem.
- **FFI: no friction.** `docs/ffi.md` explicitly covers the `&[u8]` ⇒ pointer/length pair, zeroed `$c struct` out-slot with `&mut`, and source-relative `.a` linkage. Used direct declarations matching `mini_crc.h`; no binding generator or C shim needed.
- **doc — outcome.** The first `"$GRAIL_COMPILER" check main.grl` and `"$GRAIL_COMPILER" build main.grl -o mini_crc` both succeeded without diagnostics. A file named with a non-UTF-8 byte worked, absolute paths with a second argument read only the first, and no argument produced `error: usage: mini_crc <file>` on stderr, exit 1. This confirmed the path type and indexing.
- **poor-message — my own redundant context, not a Grail failure.** I included the path in `.context(f"cannot read '{path.to_text_lossy()}'")`, but the filesystem error already includes it. All first-pass assertions passed, yet I saw `error: cannot read 'not-found.bin': not-found.bin: not found`, `error: cannot read '.': .: is a directory`, and `error: cannot read '': "": not found`. Switched to `.context("cannot read file")` so the library supplies the path once, with its own formatting.
- **poor-message — outcome.** Final missing-file message: `error: cannot read file: not-found.bin: not found`. No argument, a nonexistent path, a directory and an empty path each exited 1 with empty stdout and an explanatory stderr line. No crash or abort.

## Final checks

The pinned compiler's `check main.grl --deny-warnings` and `build main.grl -o mini_crc --deny-warnings` both passed. The runner compared the entire stdout line, including its newline, against independently calculated length/sum/extrema, `zlib.crc32`, and a bytewise FNV-1a loop modulo 2^64. All seven success cases exited 0 with empty stderr: empty input, `123456789` under a spaced filename, binary input including NUL and 0xff under a non-UTF-8 filename, 1 MiB of repeated 0–255 plus `abc`, 17 MiB of 0xff (sum 4545576960), `mini_crc.h`, and `libmini_crc.a`. Empty input printed `fnv=14695981039346656037`, confirming unsigned decimal output above the signed 64-bit range. No other friction, compiler diagnostics, bugs or limitations encountered.
````

### frozen/generic_btree/FRICTION.md

````text
# Grail friction journal — generic B-tree

Standalone program, pinned `$GRAIL_COMPILER`, private runner. Diagnostics below refer to my own scratch programs or intermediate `main.grl`. A failed guess is not in itself a compiler defect.

## 1. Discovering vector operations — doc

`docs/reference.md` §2 describes `[]T`, capacity and optional element access; §5 says standard vector methods resolve automatically. `grail guide basics` illustrates `push`, `sort`, `iter`. I could not find signatures for inserting by index or moving a suffix out of a vector in the permitted Markdown (searched `.insert(`, `.remove(`, `split_off`, `.pop(` etc.). For a node split I need to move potentially non-Copy entries, without cloning. I used a small owned-string vector probe to check the available spellings rather than assuming a library API.

Outcome: `grail check probe.grl` and `grail run probe.grl` both succeeded after the change below. `v.insert(0, item)` shifts, `v.remove(2)` yields the owned item directly and `v.pop()` returns an optional. The same probe confirmed recursive `[]Node<K, V>`, a borrowed `get`, and natural `entry.key < key.*` / `entry.key == key.*` with an owned `string` key under only `K: order::Ord`. The reference §5 and migration guide were useful here. `docs/deliberate-limits.md` §§16–17 clarified how to spell `Node<K, V>::...` and the restrictions on mutable cursors. No failed inference or borrow attempt here.

## 2. Suffix split guess — limitation (my API assumption)

`grail check probe.grl` exited 1 at 37:15, `tail := v.split_off(2);`: “`[]string` has no method `split_off`”. This was my guessed spelling, not a promise I found in the docs or proof there is no equivalent. Replaced it with `v.remove(2)` and compared `tail` rather than `tail[0]`. This suffices for the small fixed-order split.

## 3. Missing error code — poor-message

`docs/agents.md` (check loop) says “Every diagnostic carries a stable code” and suggests `grail explain CODE`. The above error was plain `error:`. Rechecking the same probe with `check --json` also exited 1, reporting one error with `"line":37,"col":15,"col_end":24,"code":""`, `"related":[],"help":[]`. The location and message were clear, but there was no code to explain. Resolved by direct experimentation as above.

## 4. Optional release build in the runner — limitation (environment/toolchain)

The default build `grail build main.grl -o tree-debug` succeeded. An additional `grail build --release main.grl -o tree-release` reached linking but exited 1: `grail: ELF link failed`. LLVM printed `LLVM ERROR: can't create cache directory /home/shulgin/grail/.work/gate4-2a323a94f/checkout/cache/build/thinlto: Read-only file system` twice plus its generic request to submit a bug report with a backtrace. This is a cache/write restriction in this environment, not evidence that the program or generic code is wrong. The shell's errexit stopped this first comparison script before either binary ran. No external report or cache intervention. Next step: run the default binary first; try the optional release build with the per-build `--lto=off` shown in `grail --help` instead of default ThinLTO.

Outcome: `grail build --release --lto=off main.grl -o tree-release` succeeded with the same pinned compiler. Both the default binary and this release binary exited 0 with empty stderr. `cmp` verified both against `printf '%s\n' 'OK u64=50 str=10 sorted=true'` (29 bytes). Default ThinLTO remains unverified.

## Final observations and verification

- The first `check --no-entry` of the tree and first full `check --deny-warnings` and `run` with both requested instantiations succeeded. No manual operator calls, key/value copies, explicit comparator, or additional generic bounds were needed. `&mut` child descent in a loop and recursive collection into a vector of borrowed pairs worked as documented. I chose to bind the initial insertion results outside assertions to separate mutation from verification, not to fix a compiler failure. `grail fmt` only wrapped the string list; final `fmt --check` and `check --deny-warnings` passed.
- An additional temporary harness with the same tree code passed `grail run`: 4,096 `u64` keys per ascending, descending and permuted sequence; overwrite every key, check counts, misses, hits, traversal pairs, node occupancy, child counts, local ordering and equal leaf depth. Also inserted and overwrote 256 entries in a `BTree<string, string>` checking owned old values and lookups. The scratch files and build products were removed after verification.
- A final `grail run main.grl` also exited 0 and matched the expected stdout file exactly. Compiler progress is separate from the program's stdout. No other diagnostics, blockers or suspected program/compiler correctness bugs encountered.
````

### frozen/zero_alloc_codec/FRICTION.md

````text
# Friction journal — zero-allocation codec

Scope: standalone `main.grl` in the private runner. Categories are `doc`, `limitation`, `bug`, and `poor-message`; attribution is separate from the category.

1. **bug — my command quoting, not Grail.** The runtime warned `SyntaxWarning: "\(" is an invalid escape sequence` while submitting my `rg` search for `Ok\(`/`Err\(` in `docs/style.md`. The search itself completed (exit 0). I switched to raw script strings for shell commands with backslashes.
2. **doc — initial uncertainty, not a confirmed product failure.** `docs/reference.md` §2 lists `store_u32_be`, `load_u32_be` and their 16-bit equivalents and their length preconditions, but the list doesn't say explicitly whether they can be used under `$no_alloc`. Check them directly under the required effect instead of assuming or hand-writing shifts.
   - Outcome: the first `check main.grl --deny-warnings` passed (`ok`, exit 0) with `$no_alloc` on `encode`, `decode`, `roundtrip`, `verify`, and `main`. No workaround needed. The reference also covered typed errors (§7), borrowed variant matching and nested patterns (§4), and the checked kind conversion (§2).
   - Confirmation: `check main.grl --deny-warnings --report effects` reports `computed alloc 0` for `encode`, `decode`, `roundtrip`, `verify`, `main` and derived `eq`. The four byte-order methods and `ok_or` are listed as `inferred, not declared` for `$no_alloc`. The report also says `panic 1 ... panic-via rt_abort` on `decode`; this is a possible effect, not an observed panic or a claim that the function is `$no_panic`.
3. **limitation — optional release link in the read-only runner.** The normal `build main.grl -o codec` linked and ran successfully. An extra `build main.grl --release -o codec` reached linking but exited 1. Grail printed `grail: ELF link failed`; LLVM twice reported `LLVM ERROR: can't create cache directory /home/shulgin/grail/.work/gate4-2a323a94f/checkout/cache/build/thinlto: Read-only file system` and printed a generic bug-report request. No release binary was run on that attempt. This is a cache-location/environment constraint, not a source diagnostic. Retry using the pinned compiler's `--lto=off` flag listed by `--help`, not changing any settings, permissions, or cache paths.
   - Outcome: `build main.grl --release --lto=off -o codec` linked successfully (exit 0) and the executable passed the same checks as the default build. No source changes were necessary.

## Final checks

`fmt --check main.grl` and the warning-denying compiler check passed. In both successful builds `./codec` exited 0 with empty stderr. `cmp` confirmed stdout was exactly `OK roundtrip=3 errors=4` followed by one newline (24 bytes). The checks include explicit wire bytes and returned lengths in addition to packet equality, and exact error patterns including the bad byte. No other friction or source diagnostics encountered.
````

### frozen/http_server/FRICTION.md

````text
# Friction journal — standalone Grail HTTP server

Blind run, initially empty private workspace, pinned `$GRAIL_COMPILER`. Evidence is from the permitted Markdown, built-in CLI cards, compilation of my own code and local loopback tests. Categories are `doc`, `limitation`, `bug`, `poor-message`; a rejected guess is my own mistake, not evidence of a compiler bug.

1. **doc — TCP API discovery.** `docs/reference.md:859-865` identifies `socket` and linear `.close()`; `:1331-1340,1380-1403` describe scoped workers, shared `Listener.shutdown()` and generic byte I/O. `docs/authority.md:55-61` distinguishes the two Listener types, gives `port() -> u64` and mentions `socket::bind`, `accept(timeout_ms)`. Searches of the permitted docs and `grail guide` didn't turn up a full bind signature, zero-timeout semantics, or a runnable TCP example. I will check small calls with the pinned compiler; not claiming these details are absent from unlisted materials.
2. **doc — startup visibility.** `docs/reference.md:107` documents streaming `println(f"...")`, not its buffering/flush contract; no stdout flush example surfaced. Test by reading a pipe before any connections arrive rather than assuming newline means flush.
3. **limitation — my command quoting, not Grail.** The command submission wrapper warned `SyntaxWarning: "\\(" is an invalid escape sequence` for a regex in a non-raw string. Search succeeded; using raw script literals afterwards.
4. **doc — address and bind, my guesses.** Initial `check main.grl` gave E0004 at `socket::bind("127.0.0.1", 0)`: `expected &ip::Ip, found str`. No `ip::` constructor example in the allowed docs. `ip::parse` gave E0002 (unknown function). `ip::Ip::parse("127.0.0.1")?` then gave “`?` on `T?` returns `None`, which needs a `T?` return type” in `main() -> !()`. The help suggested `ok_or`; I used `.context("invalid loopback address")?` (reference §7). `build` then reported “call to `bind` leaves `v6_only` without an argument, and it has no default”; trying `false` for IPv4. `explain E0004`/`E0002` describe type mismatch and unknown name correctly.
5. **doc — stream receiver, my assumption.** `fn serve(mut stream: socket::Stream, ...)` using `stream.write_all(b"ok")` got W0006 (unneeded `mut`; confirmed `explain W0006`). I assumed the generic `io::Write` mutable receiver from the reference. Removed `mut` for this first probe; will see what the read side requires.
6. **poor-message — missing diagnostic identifiers.** `docs/agents.md:22` says every diagnostic carries a stable code. The optional `?` and missing `v6_only` messages above had a source caret but no visible code in ordinary CLI output, unlike E0004/E0002. The messages themselves were helpful; no need to guess an `explain` code.
7. **doc — outcomes of probes 1–5.** `socket::bind(&addr, 0, false)?` and `while Ok(stream) := listener.accept(0)` built. W0004 unused `io` (`explain W0004`) was my unused import in the placeholder; will use it for the handler result. In a subprocess with piped stdout the line `LISTEN 39911\n` arrived before connecting. After 250 ms idle the IPv4 connection worked, `shutdown()` woke the acceptor, the client saw `ok` then EOF, and the placeholder exited 0 with empty stderr. Thus no extra flush call needed on this target and 0 did not immediately time out. This is observation, not a general timeout or buffering specification.
8. **doc — concrete read vs generic trait.** `probe.grl` first reported “method needs a mutable receiver but got a shared reference” at `stream.read(&mut buf[..])` on `&socket::Stream`; with `&mut socket::Stream`, it reported “call to `read` leaves `timeout_ms` without an argument, and it has no default” (both without visible codes). `docs/reference.md:1398-1403` gives the generic trait signature; `:1425-1427` separately says network calls use relative `timeout_ms: u64`, but doesn't specify zero or list the overloads. My guess conflated the two. `stream.read(&mut buf[..], 3000)?` returning a byte count compiled; `write_all` accepted one argument and a shared receiver. This qualifies #1 and #5.
9. **doc — parsing helpers, my guess.** `text.split_once(" ")` gave “`str` has no method `split_once`” (no visible code). I didn't find a list of split/search methods in the allowed reference/guide. A replacement probe with `str.find(" ")`, `str.strip_prefix("GET /echo/")` and `text.bytes().find(b"\r\n\r\n")` ran and printed the expected index 3, suffix, and index 20. Use delimiter searches and views, no split vector required.
10. **doc — concrete write result.** First server `check --deny-warnings` failed E0004 at `stream.write_all(response.bytes())`: “expected `io::Error!()`, found `io::Error!bool`”. `docs/reference.md:1398-1403` gives `Error!()` for `io::Write`, which I wrongly assumed was the concrete result too. Kept the concrete method, explicitly disregarding the success payload with `_ := ...?;` and propagating errors to the per-client boundary. `fmt`, `check --deny-warnings` and `build main.grl -o server` then succeeded. I found no contract for the boolean itself in the allowed docs; verify entire replies on the wire.
11. **bug — my server, not attributed to Grail.** Raw TCP tests passed for the requested routes, segmented headers, 128 echoes using 24 concurrent clients alongside a held connection, shutdown with a successful drain and refused new connection, and 1,200 more connections (including 150 peer resets). A separate valid `POST /shutdown` with `Content-Length: 65536` and that many bytes sent in one write gave Python `ConnectionResetError: [Errno 104] Connection reset by peer` while reading to EOF, although the process exited 0. My initial handler read only through the end of headers plus whatever happened to fit in the 32 KiB buffer, then closed with unread bytes. Need to consume remaining declared bytes before closing, without allocating from the supplied length.
12. **doc — length conversion.** `docs/reference.md:1029` illustrates a hand-written `parse_u64`, not a list of built-in parsing methods. A private probe (`length.grl`) confirmed `value.trim().parse_u64()` works as `u64?`: 65536 for the valid header, fallback for overflow and for `4!`, 0 via my no-header default. Using it instead of unchecked decimal arithmetic.
13. **limitation — my command quoting again, not Grail.** A nested triple-quoted script delimiter ended the submission string early (`SyntaxError: invalid decimal literal` at `0u8`). No command ran in that attempt; changed the outer quote style and resubmitted.
14. **bug — resolution of #11.** I now subtract the already-buffered body bytes from the parsed length and read the rest in at most 4 KiB chunks before routing. The same 65,536-byte shutdown POST now received `200 OK`, `bye`, and EOF with exit 0. A split body on an unknown route with mixed-case `Content-Length` also completed cleanly (404); a parallel health request completed while that body was unfinished. No Grail bug identified.
15. **limitation — scope of my implementation and evidence.** One request per connection. The request head is bounded at 32 KiB (431 if exhausted); idle reads time out in 3 seconds, not a whole-request deadline. Bodies are consumed by `Content-Length`; I did not implement chunked request decoding or a general HTTP stack. Echo uses the literal UTF-8 path suffix without query or percent decoding. The acceptance loop ends on an accept error including the one induced by shutdown. The worker always consumes its moved stream via `defer stream.close().ignore()` even after a read/write failure; the parent closes the listener after the task scope drains. Stress results below are evidence, not an independent descriptor count or formal proof.

## Final checks

- Pinned compiler: `fmt --check main.grl`, `check main.grl --deny-warnings`, `build main.grl -o server` passed. No final compiler diagnostics.
- Private raw TCP tests checked the piped `LISTEN <port>` line before connecting, status lines, CRLF framing, byte-accurate `Content-Length`, `Connection: close`, exact bodies and EOF. Included wrong methods/paths, empty, Unicode and 24,000-byte echo suffixes, split terminator, 400 on malformed length and 431 at the head limit.
- With a partial request held open, 128 echo requests across 24 client workers completed. `POST /shutdown` returned `bye`, a new connection was refused while the server was draining, and the held request completed successfully after sending its final CRLF. Exit 0, no extra stdout or stderr.
- Separate run: 1,200 connections including 150 deliberate client resets, then shutdown while an abandoned partial request was open. The idle peer saw EOF after about 3.001 s and the server exited 0 with empty stderr. No abort observed. Temporary probes, clients and generated build artifacts removed after checking.
````

