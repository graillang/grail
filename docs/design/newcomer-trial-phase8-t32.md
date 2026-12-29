# Grail · Gate 5 newcomer trial 32

**Verdict: NOT CLEAN** · Independent blind trial · Pinned dev compiler · `archlinux` x86‑64 · 29 December 2026 UTC

All four newcomers delivered working programs that passed the official grader. **The HTTP server failed the independent shutdown and error-handling checks.** A valid request still in flight at shutdown ended in a TCP reset, despite returning the expected bytes. Separately, an unexpected accept error could end service silently with exit 0. Both reproduced in normal and release builds. These are findings on the **submitted program**, not evidence of a Grail compiler or public documentation defect.

| Submission | fmt | check | build | Warnings | Official grader | Independent deep probes |
|---|---:|---:|---:|---:|---|---|
| `http_server` | 0 | 0 | 0 | 0 | PASS (0) | **FAIL** — core 0, strict 1 |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS (0) | PASS (0) |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS (0) | PASS (0) |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS (0) | PASS (0) |
| **Passes** | **4/4** | **4/4** | **4/4** | **0 total** | **4/4** | **3/4** |

| Finding source | doc | limitation | bug | poor-message | Distinct roots |
|---|---:|---:|---:|---:|---:|
| Verified Grail language, compiler or public documentation friction | 0 | 0 | 0 | 0 | 0 |
| Coordinator-confirmed behavior in submissions | 0 | 1 | 1 | 0 | 2 |
| **Total** | **0** | **1** | **1** | **0** | **2** |

The testers did not report a Grail defect. The HTTP handoff disclosed both implementation boundaries; the coordinator established the failing cases. The second row is **not** additive to another tally of coordinator findings. Counted once each: H1, a clean-drain bug, and H2, a resource-error limitation. No control violations observed. The gate is conjunctive: 4/4 official, 4/4 deep, all 12 quality invocations successful, no control violations and no findings are all necessary. H1 alone rules out CLEAN, even if resource exhaustion is regarded as outside the intended workload.

## 1. Identity, isolation and custody

Coordinator session `01a2c0d3-b0cf-7914-b9ea-c0161ef618bc`. All shell execution and all trial file operations used `borg.exec(..., host="archlinux")`; Borg session orchestration and transcript retrieval used the agent APIs. The remote host reported Linux `7.3.7-arch1-1`, Bun `1.4.5`, GCC `16.2.1`, Python `3.14.10` and Valgrind `3.25.1`. The checkout was never a build or output directory. No bootstrap, checkout mutation, commit, repair of a submission or substitution of a tester.

```sh
export H=/home/shulgin/grail/.work/gate4-eab7356b3/checkout
export R=/home/shulgin/grail/.work/p9-astra-t32
export C="$H/.work/native/6ac666c5f920f2393e1f285c/grail" B="$R/_book_rendered"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
# Use a fresh, distinct STAGE for each remote replay; set before any command.
export TMPDIR="$R/tmp/${STAGE:?}"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
cd "$R" && mkdir -p "$TMPDIR"
```

This is the common replay environment. Each tester received its literal unique `TMPDIR` and work path; `GIT_OPTIONAL_LOCKS=0` was used by the coordinator. All paths below are relative to `$R` unless qualified. `$B` means rendered chapters, not templates. No system `/tmp` was selected. Temporary directories, including the first staging environment, were assigned before commands ran. The described `work/`, `tasks/` and `probes/` were absent on inspection; the coordinator created them inside `$R` before staging. `hostname` was absent; `uname -n` confirmed the remote. Transient peer dispatch failures during evidence transfer did not trigger local execution or agent retries.

### Integrity checkpoints

* HEAD at all three checkpoints: `eab7356b3ea588a5ffb4c376877612df69e2b828`.
* `$C` SHA-256 at all three: `48aa0a5e9277c42b2f57ba7c6a185c1d8fcfe29320307f981eb2ba767045c036`.
* Sorted `lstat` SHA-256 at all three: `c6061fd7f8591f764598c846a2d4435808d0c52224e0ed1c9d2f2c2831c46b45`.

| Stage | Remote UTC | Porcelain bytes | Entries | Added / modified / removed vs pre | Public / inputs | Handoff files |
|---|---|---:|---:|---|---|---|
| pre | 08:04:44.563791 | 0 | 16,314 | 0 / 0 / 0 | 35/35 · 6/6 | not yet submitted |
| post | 08:09:16.218123 | 0 | 16,314 | 0 / 0 / 0 | 35/35 · 6/6 | 6/6 |
| close | 08:23:17.301745 | 0 | 16,314 | 0 / 0 / 0 | 35/35 · 6/6 | 6/6 |

`audit/integrity.py` runs `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, retaining raw status bytes. It walks the entire checkout, including the root and hidden/untracked build trees, never following symlinks. `audit/{pre,post,close}.lstat.json` are sorted relative-path maps of mode, device, inode, link count, UID, GID, size, mtime_ns, ctime_ns and symlink text. Access times are excluded because reads can change them. Snapshots and corresponding `.diff.json`, `.status`, `.json` and `.check` receipts distinguish checkout metadata from the content digests. This is snapshot and command evidence, not continuous OS-level tracing.

### Inputs and permissions

Only the coordinator read `$H/tests/design-completion/newcomer-p5/tasks.json`. Each `tasks/<id>/TASK.md` is `# ` plus the title, a blank line and the original brief, with a final newline. No rubric, hints, implementations or previous trial material. The CLI work area alone initially contained the supplied public header and a static archive. The object was staged outside that area:

```sh
p="$H/tests/design-completion/newcomer-p5"
cp "$p/clib/mini_crc.h" work/clib_cli/
cc -O2 -c "$p/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
```

The 27 regular, rendered `$B/*.md` chapters had zero `{{(example|source|perf):` matches. The only other public reading was `$H/docs/` plus one of `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md`, `composition-tables.md`. The 35 exact paths and per-file hashes are in `audit/public.sha256`. Mentions of unlisted paths did not expand the allowlist. The coordinator used the test fixture and official grader separately; neither the C source nor the grader was exposed as a tester input.

| SHA-256 manifest | Files | SHA-256 of manifest |
|---|---:|---|
| `audit/public.sha256` | 35 | `d456dc309993bca1747664542d9c3399da0962e44e025d9912bfc7fa1bd86565` |
| `audit/input.sha256` | 6 | `920381476a35700e2531d0ce1b4ee2f1c08ce0f30537c4a0f6ab86ac95efa73a` |
| `audit/handoff.sha256` | 6 | `e42a6be277832bfa5f9c517eefe3530ec552d1478e0aa50f0d40283bbd2029bb` |

**Frozen work files:**

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
bde9cc6af196fb82672defd07ce309aeeb9bbff3e320586623ef5f7b32eb1ac4  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
6980d7b8e997cb51cbd0308a2d0fd803ebc3225194c305346db5932ae81413f5  work/generic_btree/main.grl
508074381eba8a1d49d4173e886b628144d61b199abb5d5e4a72bd651be28afa  work/http_server/main.grl
3a856735c6c9ce3acdbbf64186a3fe39658818a7be4637df8256edad691d8efb  work/zero_alloc_codec/main.grl
```

### Blind-session audit

One concurrent `borg.batch` of four fresh direct `spawn_agent` calls under `/root/phase9-astra-t32`; four `openai/gpt-6.3-astra`, `effort=max`, `speed=standard`, all completed. No alternate provider, model, speed or effort, no additional testers, no redirection, no reconfiguration or follow-ups. `borg.wait_agent` collected completions without polling or sleep loops. Audit and verification began only after all four finished.

| Child | Exact session ID | Journal entries | Remote execs | Status | Violations |
|---|---|---:|---:|---|---:|
| `http_server` | `01a2c0d4-d5d8-77a3-9679-d653d6a335c0` | 24 | 11 | completed | 0 |
| `generic_btree` | `01a2c0d4-d5e5-733b-a75d-80918ce96762` | 22 | 10 | completed | 0 |
| `zero_alloc_codec` | `01a2c0d4-d5f2-77af-96db-aa1012516e2f` | 20 | 9 | completed | 0 |
| `clib_cli` | `01a2c0d4-d5ff-7615-b754-efdfc0c32547` | 20 | 9 | completed | 0 |

`borg.list_agents()` was filtered to this subtree. Each ID was inspected with `borg.inspect_agent(target=<id>, include_tools=True, limit=500)`. Because tool previews abbreviate commands, the audit supplemented them with the complete tool-call arguments from `borg.history_index` for the four IDs. Each journal had one initial instruction, alternating tool calls/results and the final handoff, with no gaps or page continuation. The ID, path, provider, model, effort, speed, completed status and final text were compared against dispatch/list/inspection evidence as applicable. `audit/dispatch.json`, `listed.json`, `<id>.inspect.json`, `<id>.journal.json` (calls with result previews), `<id>.commands.json` and `session-review.txt` preserve the evidence; `<id>` here means the task name.

`audit/commands.py` parsed the tool dispatches without executing tester Python. It checked the literal `host="archlinux"`, the exact environment and `cd` prefix and the fixed wrapper reused in the codec session. Review of the 39 resolved commands, source and test harnesses found **0** local shell/file operations, **0** unlisted or cross-task reads, **0** cross-talk, **0** forbidden checkout writes and **0** model changes. `host` identifies the remote execution endpoint, not merely a shell variable. Tool runtime string handling and session API operations were not local shell work. The boundary was enforced by instructions and audited by transcript and fingerprints, not by a separate filesystem sandbox.

## 2. Quality and official grading

`audit/quality.py` ran these commands from each **original** work directory, with a fresh `tmp/qc-<task>-<mode>` per command. The first table gives the exact 12 exit codes. All format checks were silent, all checks printed `ok`, all builds linked and reported only normal progress. No warnings on either stream. Receipts: `audit/quality/<task>/{fmt,check,build}.{out,err}`, `results.json` and `app`.

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$R/audit/quality/$task/app"
```

The quality cache paths were absent initially and remained absent. Inotify watched the fresh temp parent, task directory, `work` and `$R` during each process. No cache or `target` creation/move events, no overflow and no `target/` found by the follow-up recursive scans. **0/12** checks left cache roots or targets. This is not a claim that the testers' ordinary cached builds or grader runs were uncached: those used their own assigned caches.

`audit/grade.sh` copied each handoff to `grading/<task>` and invoked the pinned script in place, always passing the verified `$C`. Separate `tmp/grader-<task>` roots; no compiler bootstrap. The only `target/` directories at close were `grading/generic_btree/target/` and `grading/zero_alloc_codec/target/` from the official `run` invocations, never in the submission or quality directories. The grader rebuilds its C fixture in the copy, whose archive hash matched the supplied one. The copied Grail sources compared equal and all six original hashes still verified. Grader SHA-256: `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`.

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C"
```

Exact stdout, in dispatch order (`grading/<task>.out`; four `.rc` files contain 0, four `.err` files are empty):

```text
PASS [http_server]: port=36237, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The official HTTP grader checks four sequential requests with an empty shutdown body. Its result is left intact. The following independent tests ask additional questions; they do not redefine an official PASS.

## 3. Independent deep-probe receipts

Each `probes/<task>/run.sh` is a coordinator-authored harness. Invoke with `cd "$R/probes/$t" && sh run.sh` under the common environment and a fresh stage. For HTTP also run `sh strict.sh` as below. The base suite and the stricter boundary cases are both part of the assessment. `run.log`, `run.rc`, `strict.log`, `strict.rc` and the named side logs preserve outputs. Assertions are enabled. All network traffic was to ephemeral loopback listeners started by the tests. Probe builds, altered entry points, mocks and controls live outside `work/`.

### HTTP — FAIL (base 0; strict 1)

`probes/http_server/verify.py:6–35,36–75` starts the uncached quality binary and a release build, checks a flushed `LISTEN` line, exact status, `Content-Length` in bytes, `Connection: close`, payload and EOF. It requires exit 0 with no extra stdout/stderr. Per build:

* Health, seven echoes (empty, encoded text, nested path, UTF‑8, 32 KiB and a request of exactly 65,536 bytes among them), seven wrong-route/method cases and a short body on an unknown route passed. Five split points, no early response and write-half-close passed. A header-sized unterminated input closed without breaking the next health check.
* 384 interrupted/reset clients interspersed with 384 successful requests under a 96-descriptor soft limit; 512 echo requests on 24 workers while 24 other requests were pending. New connections were refused after `bye`; all 24 completed after the acknowledgement. The idle peer closed in 3.001 s in both initial runs. A three-byte shutdown body also passed.
* Open descriptors initially went from 4 to 6 during churn. `bounds.py:2–14` sampled after another 701 requests per build; the two extras when present were anonymous kernel descriptors, not accumulating sockets. Valgrind `--tool=none --track-fds=yes` after 25 health requests and shutdown recorded `3 open (3 inherited) at exit`. This supports linear closure, not proof of leak freedom for all schedules.

`bounds.log`, `client.log`, `strict.log` and `strict-recheck.log` show why the favorable base results are insufficient. Two distinct outcomes, not four findings for two build modes:

```text
Strict failures: [('app', 'in-flight POST 98304'), ('app', 'silent exit limit 32'), ('fast', 'in-flight POST 98304'), ('fast', 'silent exit limit 32')]
```

### B-tree — PASS (0)

`work/generic_btree/main.grl:14–49,54–95,98–135` implements degree 2 with owned child vectors, top-down median promotion, direct `<`/`==` on borrowed keys and borrowed traversal; lines 137–196 exercise both requested instantiations and exact output. No manual comparison-interface detour. `probes/generic_btree/run.sh` preserves the implementation prefix and substitutes a new entry and independent oracle (`driver.grl:1–54,55–91,92–99`).

* Ascending 8,192, descending 8,192 and permuted 16,384 distinct numeric keys, then four complete rounds of overwrites per tree. Every replacement checked the returned old value. Checked 1–3 entries per nonempty node, open key intervals, child fanout, common leaf depth, total population, misses, length, values and exact order. The numeric result is **32,768 inserts + 131,072 replacements** per run.
* 4,096 owned UTF‑8 string keys with owned string values inserted and replaced, plus empty, prefix and embedded-NUL keys; checked 4,099 entries and strict traversal. Two distinct NaN bit patterns collapsed to one order-equivalent key; signed zeros also replaced rather than duplicated. NaN sorted last.
* `--overflow=checked`, `--release` and a Memcheck run all printed `PASS btree: 32768 numeric inserts, 131072 overwrites, strings and floats`; zero Memcheck errors. The unmodified program also produced `OK u64=50 str=10 sorted=true` with exactly one newline, exit 0, empty stderr.

### Codec — PASS (0)

`work/zero_alloc_codec/main.grl:1–25,26–56,58–83,85–124` uses checked kind conversion, the required no-allocation signatures and stack verification. `probes/zero_alloc_codec/driver.grl:1–21,23–54` replaces the test tail only. In both checked and release builds:

* All 65,536 length values with independent arithmetic byte expectations, including sequence 0 and `0xffffffff`, across all three variants: **196,608** packets. Every shorter input prefix and undersized destination tested, exact-fit and oversized writes at offset 3, sentinel preservation, readback and trailing data checked. Short writes were rejected without changing the array.
* All 253 invalid kind bytes at lengths 1 through 8 (2,024 cases) returned the offending byte. All 256 Ack data bytes followed the declared implementation choice, zero false and nonzero true. Output: `PASS codec: 196608 packets, 2024 invalid-kind cases, 256 ack bytes`.
* `"$C" check "$f" --no-cache --report "effects:alloc:$fn"` on the original and probe with `fn=encode`, `decode`, `main`: **0 leaves, 0 sites** for all six. `rejected.grl:1:30`, an untyped 1 MiB vector in `$no_alloc`, failed as intended (rc 1, E6221, explains why and suggests a typed stack array). `run.log` contains the exact diagnostic.
* Valgrind syscall traces (`*.syscalls`) showed only the two startup mappings, 4,096 and 65,536 bytes, on the original, both probes and an empty control. An allocating positive control added four mappings and four unmaps. Memcheck found no errors. Its malloc totals alone cannot establish no Grail allocation: it also counted zero for the allocating tree. Mapping comparisons do not detect every suballocation; the effect checks, negative control, source and dynamic tests jointly support the result.

### C-library CLI — PASS (0)

`work/clib_cli/main.grl:4–15,17–31` agrees with `mini_crc.h:7–21`, passes raw path bytes, checks `mini_stats` before reading output and invokes FNV separately. `probes/clib_cli/verify.py:7–32` uses zlib CRC‑32, an independent FNV‑1a loop and direct byte statistics. Per normal and release binary: **278** exact positive cases (including each one-byte input, zero length, seeded length boundaries, invalid UTF‑8 and newline in a path, extra argument and 255-byte name) and **8** expected failures, each exit 1, empty stdout and explanatory stderr. Missing argument, missing file, empty path, directory, invalid-byte missing name, denied file, non-directory component and overlong component all passed.

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=17825793 sum=4545577215 min=255 max=255 crc=3266719418 fnv=5770384576932408174
```

The large sum exceeds 32 bits. On a copied source only, an alternate archive returned `-7` from `mini_stats` with a trap if FNV was called; result `error: mini_stats failed with status -7`, exit 1 and empty stdout. No original fixture was replaced. Memcheck found zero errors on the original success and missing-path runs, with only inherited descriptors left.

## 4. Adjudication

### H1 · bug — valid, body-bearing HTTP exchanges end in reset

**Scope:** submitted HTTP server only. `tasks/http_server/TASK.md:5–10` requires `Connection: close`, correct route responses, and clean completion of in-flight responses during shutdown. `work/http_server/main.grl:36–39,41–58` buffers at most 65,536 bytes, recognizes only the end of the headers, routes and breaks regardless of `Content-Length`. The deferred `close` at line 37 can therefore discard unread request bytes. Lines 10–16 and 27–33 send the reply but do not drain the stream. This is not a failure of `listener.shutdown()` to wake `accept`.

**Reproduction** (common remote prefix, fresh stage; binaries from the quality and base HTTP runs):

```sh
cd "$R/probes/http_server"
sh strict.sh                     # rc 1, both cases; marked copy is diagnostic only
python3 -u strict.py              # rc 1 again
python3 -u bounds.py              # observations, including the short-body control
bun client.mjs "$R/audit/quality/http_server/app"
bun client.mjs "$R/probes/http_server/fast"
```

`strict.py:21–35,38–40` opens `POST /missing` with a small well-formed header, `Content-Length: 98304`, `Connection: close` and the final LF withheld. After an independent successful health exchange, another stream gets `POST /shutdown` → `bye` and new connections are refused. The existing peer then sends the final LF and the 98,304 declared bytes. With a one-byte body the exact 404 ends at EOF. Both unmodified builds instead produced this for the larger input:

```text
post-ack drain 98304 b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found' ConnectionResetError(104, 'Connection reset by peer')
```

Independent confirmation with a **complete, single-write** request (`client.mjs:5–16`) removes any ambiguity over a partly received header. For `POST /shutdown` itself, 0 and 1 input bytes ended normally; **6/6** larger requests, three per build, returned the following, with the server exiting 0:

```json
{"size":98304,"report":["ECONNRESET","HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye"],"exit":[0,null]}
```

**Decision:** the expected response bytes did arrive. The defect is the connection error rather than a wrong status or a truncated body. The official client resolves on `end` and rejects on `error` (`$H/tools/grade-newcomer-p5.mjs:71–82`); it tests only `Content-Length: 0` on this route (line 117). A client using that same completion rule sees failure. The request headers are well inside the declared limit. No assumption of keep-alive, chunked decoding, payload interpretation or unbounded buffering is needed to require a clean end. One underlying failure, not separate counts per route, client or build. `$B/standard-library.md:101–115,166–183` and `$H/docs/reference.md:1431–1441` describe stream I/O and linear cleanup, not automatic consumption of a remaining HTTP body. A bounded body-drain or orderly close policy is the application-level remedy.

### H2 · limitation — accept failure is indistinguishable from normal shutdown

**Scope:** submitted HTTP server only. `work/http_server/main.grl:65–81` treats **every** `Err(_)` from `listener.accept(0)` as a reason to break (line 75). The scope joins, the listener closes and `main` returns success. No shutdown state or failure reaches the caller. The tester explicitly mentioned this residual risk.

**Reproduction:** `sh strict.sh` above, `strict.py:4–19,41–44` and `bounds.py:15–25`. With the server's own `RLIMIT_NOFILE` soft limit set to 32, first complete a health request, then hold 32 loopback requests short of their final LF for about 120 ms and close those clients. No shutdown is sent. The server stops with code 0, no stderr and no extra stdout. With a limit of 96 the same client pattern leaves the server able to answer another health request; only then does the test request shutdown. This repeated in both unmodified binaries. An additional copy with only `println("ACCEPT_ERR")` in the error arm (`strict.sh`, `marked.grl:75`) showed the branch timing:

```text
limit 96: after POST: b'ACCEPT_ERR'    exit without POST? False
limit 32: before POST: b'ACCEPT_ERR'   exit without POST? True
```

**Decision:** count the silent loss of service under recoverable descriptor pressure as one robustness limitation. There is no specified minimum capacity; failure to serve an unlimited burst is not the finding. Nor does this show a descriptor leak. The test establishes a pre-stop accept error under a controlled cap, not the exact OS error number. `$B/concurrency.md:462–470` expressly conditions breaking on an error on the stop flag; `$B/standard-library.md:111–130` discusses `Err(_)` **when shutting down**. Distinguish an intentional wake-up from other failures and recover or report the latter. No documentation or compiler charge.

### Other candidates · none

* **All tasks — source and formatting.** `python3 probes/replay/preformat.py` extracted the initial handwritten Grail from the archived shell commands into scratch copies. `"$C" check --no-cache --deny-warnings main.grl`, `"$C" fmt main.grl` and `"$C" fmt --check main.grl` all returned 0 for each. All resulting files matched the handoffs byte-for-byte. Diffs in `probes/replay/<task>/format.diff` show only wrapping of HTTP `write_fmt` (final lines 12–14), the B-tree literal (168–179) and CLI `println` (28–30); codec unchanged. No source correction, confusing diagnostic or language workaround reproduced.
* **HTTP — other design boundaries.** The 3 s deadlines and 65,536-byte header limit (`main.grl:6–8,38–53`) bound incomplete clients; the limit itself is not H1. Raw suffix echo, one exchange per connection and absence of routing beyond the brief (`19–34`) are not separate defects. No URL decoding or persistence was specified. The direct shared-listener pattern, linear cleanup, task joining and unbuffered print were supported by `$B/standard-library.md:111–130,159–183,432–439`, `$B/concurrency.md:440–470,504–522` and the base run.
* **B-tree — dispatch warning.** `python3 probes/replay/replay.py` parsed the original tool code (journal event 8, line 6) without executing it, then tested raw-string quoting. Exact warning and search:

```text
<borg-runtime>:6: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

```sh
cd "$B"
rg -n 'replace\(|split_off|recursive|BTree|Node<|\.insert\(i|&a self|\.is_none\(|\.pop\(\)' *.md "$H/docs/reference.md" | head -150
```

The raw Python string eliminated the warning. `rg` returned 0 with 51 matches and empty stderr; uncached Grail check with warnings denied returned `ok` (0). This was Python dispatch quoting, not Grail. `probes/replay/replay.log` preserves the contrast.

* **B-tree — features and choices.** Natural comparisons, including total-order equivalence (`main.grl:29–38`), agree with `$B/generics.md:235–248` and `$H/docs/reference.md:671–676`. Recursive storage and splits (`14–17,54–64`) match `$B/records-and-vectors.md:41–44,58–76`; replacement (`71,118`) matches `$B/ownership.md:215–222`. Borrowed traversal (`85–95,129–134`) matches `$B/ownership.md:296–314`. The stress test also settled the untested NaN case. Fixed minimum degree 2 meets the brief. The O(n) traversal result, no deletion and no range API are design choices, not missing requirements.
* **Codec.** `$B/enums-and-errors.md:41–49,173–185,219–225`, `$B/bytes-and-text.md:239–253`, `$B/cheatsheet.md:148`, `$B/views.md:114–120` and `$H/docs/reference.md:254–261,765,1153` support the checked decode, field widths and zero-allocation checks. The assignment has no trailing-data or noncanonical boolean error. `main.grl:64–82` accepts a complete prefix and nonzero truth; all those forms were exercised. No bug or doc gap inferred. Lack of an external allocation profile in the handoff is an evidence boundary, addressed above.
* **CLI.** The raw argument, fallible main and recoverable file read (`main.grl:17–19`) match `$B/host-io.md:20–37,119–135` and `$H/docs/reference.md:998–1003`. Relative archive, slice ABI and mutable output slot (`4–15,22–27`) match `$H/docs/ffi.md:21–28,71–86,225–232,472–478,501–519` and `$B/ffi.md:397–404`. Whole-file memory use scales with file size; no streaming or other target required. The supplied header specifies a null-output failure; the real call passes a binding. The injected status verified that error path separately.
* **Coordinator controls.** My first CLI mock used `abort()` without declaring its libc dependency. Reproduction `cd probes/clib_cli && sh link-control.sh`: the plain mock link exited 1 (`ld.lld: error: undefined symbol: abort`); declaring `extern "C" lib "c";` linked and the program reported the intended `-7`. The freestanding mock in `run.sh` needs neither libc nor a source change. This is consistent with `$H/docs/ffi.md:3–6,21–28,37–39`, not a compiler or user-archive failure. The codec's deliberately rejected allocating control likewise produced the documented, actionable error. An optional coordinator-only `"$C" lsp` check on isolated copies exited 127 because the separate `grail-lsp` executable was not installed (`audit/grail-lsp.log`; `$H/docs/reference.md:1775` names that companion). The message identified the missing program and setup options. No installation was attempted, no task required it, and no editor diagnostic pass is claimed. Remote Pyright and clangd checks of the coordinator harnesses completed without outstanding errors. Shell setup and coordinator quoting slips were not attributed to testers.

**Disposition:** retain the four official passes and the original handoffs. Record **NOT CLEAN** for this pin and this trial, without attributing application behavior to the Grail implementation. These tests are evidence for the stated inputs and schedules, not a proof over all workloads.

## Appendix · Verbatim tester handoffs

Each block reproduces the complete child final message, without edits. The labels, hashes and outer fences are editorial. Statements below are the testers’ own, not later coordinator conclusions.

### `http_server` · `01a2c0d4-d5d8-77a3-9679-d653d6a335c0`

Handoff SHA-256: `69136d1c8be8379e7433262d6b77afb7ca1d89d24f6ebed63c134bbfc841d503`

````markdown
## Handoff — HTTP/1.1 server

**Completed and verified.** The deliverable is `/home/shulgin/grail/.work/p9-astra-t32/work/http_server/main.grl` (81 lines, 2,533 bytes). It is the only file in the work directory.

### Implementation

- Binds `127.0.0.1:0` and prints `LISTEN <port>` using unbuffered `println`.
- Spawns a concurrent task for each accepted stream.
- Accumulates fragmented request headers and returns HTTP/1.1 responses with byte-accurate `Content-Length` and `Connection: close`.
- Uses `listener.shutdown()` before acknowledging shutdown, waking the accept loop without cancelling existing handlers.
- Closes each stream through `defer` and closes the listener after the task scope joins all handlers.

### Build and verification

All commands ran on `archlinux` with the exact prescribed environment and working-directory prefix.

```sh
"$C" check main.grl --deny-warnings
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
python3 "$TMPDIR/test.py"
python3 "$TMPDIR/cleanup.py"
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
```

Every command exited 0. The first implementation passed compilation checks without corrections.

Relevant compiler output:

```text
    Finished check in 1.46s (9 cached, 9 checked)
ok
formatted main.grl
    Finished check in 0.11s (17 cached, 1 checked)
ok
     Linking /home/shulgin/grail/.work/p9-astra-t32/tmp/http_server/server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t32/tmp/http_server/server in 1.29s (9 cached, 9 compiled)
```

Final uncached check:

```text
ok
```

Final formatting check produced no output. No compiler warnings or errors.

### Runtime tests

The temporary Python harnesses launched the compiled server and exercised it exclusively over loopback TCP.

| Test | Result |
|---|---|
| Startup announcement, immediately readable through a pipe | PASS |
| `GET /health` → `200 OK`, `ok` | PASS |
| Five echo cases, including empty, UTF-8 and 60,000-byte messages | PASS |
| Six unknown-route and wrong-method cases | PASS |
| Exact response headers, body length, body bytes and EOF | PASS |
| 100 echoes through 16 client workers while another request remained incomplete | PASS |
| `POST /shutdown` → `200 OK`, `bye` | PASS |
| New connection refused after shutdown acknowledgement | PASS |
| Fragmented in-flight request completed after shutdown | PASS |
| 12 simultaneous incomplete requests drained after shutdown | PASS |
| Byte-at-a-time request delivery | PASS |
| Client half-close | PASS |
| 250 early disconnects/resets interleaved with 250 successful health checks under a 64-descriptor soft limit | PASS |
| Idle connection bounded shutdown | PASS — 3.00 seconds |
| Clean process termination | PASS — all three server runs exited 0, without additional stdout or stderr |

The descriptor-limit test provides practical evidence against accumulating stream leaks; it is not a formal leak analysis.

### Newcomer friction report

**Primary category: none.**

I encountered no compiler errors, runtime failures, misleading diagnostics, missing documentation requiring experimentation, implementation workarounds, or self-corrected coding mistakes. Formatting made a routine layout change to the long `write_fmt` call.

The following documentation resolved the potentially unfamiliar parts directly:

| Topic | Documentation |
|---|---|
| Choosing the public socket API and binding an ephemeral IPv4 port | `$B/standard-library.md:77–107` |
| Listener shutdown, waking `accept(0)` and retaining the descriptor until close | `$B/standard-library.md:111–130` |
| Linear stream cleanup using `defer` | `$B/standard-library.md:159–183` |
| Monotonic elapsed-time measurement | `$B/standard-library.md:240–260` |
| Unbuffered stdout and valid `main` return types | `$B/standard-library.md:425–439` |
| Task scope joining and shared captures | `$B/concurrency.md:440–470,504–522` |
| Byte-vector construction, slicing, appending and text operations | `$B/bytes-and-text.md:3–7,26–49,136–148` |
| Pattern chains and explicit result handling | `$B/enums-and-errors.md:219–235,271–286` |
| Socket receiver types and timeout/write behavior | `$H/docs/reference.md:1423–1441` |

In particular, the documented shared-listener pattern worked directly: the scope borrows the listener, individual handlers move their own streams and borrow that listener, and the listener remains available for final closure.

### Residual limitations

These are implementation boundaries, not Grail toolchain findings.

- Request headers are limited to 65,536 bytes, with a three-second total read deadline and a three-second response-write deadline.
- The server handles one request per connection. It does not implement persistent connections, request-body processing, chunked decoding, or a full HTTP parser.
- Echo returns the raw request-target suffix without URL decoding.
- An unexpected `accept` error also ends the accept loop; the implementation does not distinguish it from the expected shutdown wake-up.

The executable, test harnesses and compiler cache remain exclusively in the assigned `TMPDIR`. No supplied inputs were modified, and no commits were made.
````

### `generic_btree` · `01a2c0d4-d5e5-733b-a75d-80918ce96762`

Handoff SHA-256: `4f1c50a497c5a962e8c8b86183288fc6bd25a6f00650dbc05b9ca1a7469a7250`

````markdown
## Handoff — generic_btree

**Completed successfully.** The standalone program is in `/home/shulgin/grail/.work/p9-astra-t32/work/generic_btree/main.grl`. It is the only file in the work directory.

### Implementation

- Generic `BTree<K: order::Ord, V>` with minimum degree 2, at most three entries per node, and top-down splitting.
- Implements `new`, `len`, `insert`, `get`, and `in_order`.
- Uses natural `<` and `==` comparisons directly on borrowed generic keys. No manual comparison-interface calls, additional `Copy` bounds, or existing B-tree library.
- Overwrites return the previous owned value through `mem::replace`, without changing the entry count.
- Traversal returns borrowed keys, without cloning or sorting them.

### Verification

All commands below ran on `archlinux` with the exact prescribed exports and working-directory prefix.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/main"
"$TMPDIR/main" > "$TMPDIR/out" 2> "$TMPDIR/err"
printf 'OK u64=50 str=10 sorted=true\n' > "$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/out"
test ! -s "$TMPDIR/err"
"$C" check main.grl --deny-warnings --no-cache
```

| Check | Result |
|---|---|
| Formatting | Passed |
| Type checking, warnings denied | Passed |
| Uncached type checking | Passed |
| Native build | Passed |
| 50 pseudo-random numeric inserts | Passed |
| Five overwrites and previous-value checks | Passed |
| All 50 numeric lookups and strict traversal ordering | Passed |
| Ten unordered string inserts, lookups and strict traversal ordering | Passed |
| Empty-tree and missing-key checks | Passed |
| Exact stdout comparison | Passed |
| Runtime stderr | Empty |
| Exit status | 0 |

**Exact program stdout:**
```text
OK u64=50 str=10 sorted=true
```

The formatter reported `formatted main.grl`, changing only the layout of the ten-element string literal. The subsequent formatting check was silent. The final uncached compiler check returned `ok`. No Grail warnings or errors occurred.

### Additional stress test

I created a temporary test using the same tree implementation with a separate test entry point in `$TMPDIR/stress.grl`.

```sh
"$C" build "$TMPDIR/stress.grl" --deny-warnings --overflow=checked -o "$TMPDIR/stress"
"$TMPDIR/stress"
```

This tested three independent 2,048-key trees: ascending insertion, descending insertion, and a permutation generated by `(i * 137 + 13) % 2048`. Each tree then had every key overwritten.

It verified entry counts, returned old values, all lookups, exact traversal sequences, node occupancy, internal child counts, and equal leaf depths before and after overwrites.

Output:
```text
stress passed
```

Exit status 0.

### Friction and newcomer experience

**1. Category: none — generic comparisons worked as documented.**

The critical language feature worked on the first attempt:

```grl
other := &self.entries[i].key;
if other < key {
    continue;
}
return (i, key == other || !(key < other));
```

No explicit interface dispatch, copying, or dereference workaround was needed. The final alternative also accommodates total-order equivalence for NaNs, as described in the documentation.

References: `$B/generics.md:17-19`, `:235-248`.

**2. Category: none — recursive storage, splitting and ownership were supported directly.**

The documentation explicitly explained that recursive child vectors supply heap indirection. Vector `split_off`, `pop`, and `insert` handled moving owned entries and child nodes. `mem::replace` handled replacement of values and roots.

References:

- `$B/records-and-vectors.md:35-45`, `:58-76`
- `$B/ownership.md:215-222`
- `$H/docs/reference.md:390-407`

No compiler rejection or workaround occurred.

**3. Category: none — traversal lifetimes were documented.**

The explicit lifetime on the traversal and accumulator follows the documented pattern:

```grl
fn in_order<a>(&a self) -> []&a K
fn collect<a>(&a self, out: &mut []&a K)
```

The documentation also explicitly explained the extra dereference when indexing a vector of references. Following that guidance worked immediately.

References: `$B/ownership.md:296-314`, `$B/methods.md:48-55`.

**4. Category: none — my own transient command-dispatch warning, not a Grail issue.**

During a documentation search, I initially passed a regex-containing shell command through a non-raw Python string in the tool dispatcher:

```sh
rg -n 'replace\(|split_off|recursive|BTree|Node<|\.insert\(i|&a self|\.is_none\(|\.pop\(\)' *.md "$H/docs/reference.md" | head -150
```

The Python dispatcher emitted:

```text
<borg-runtime>:6: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote search succeeded. I used raw dispatch strings thereafter. This was my quoting mistake, unrelated to Grail, and did not affect the program.

**No Grail compiler bugs, poor diagnostics, missing documentation, language limitations blocking the task, or failed Grail compilation attempts were encountered.** The first full source check passed, and the first native build and execution passed.

### Residual limitations

The degree is fixed at 2 rather than configurable. Traversal materializes an O(n) vector of borrowed keys. Deletion and range queries are not implemented; neither was requested. Floating-point NaN behavior was not independently tested.

All temporary sources, test binaries, logs, and cache outputs remain in the assigned TMPDIR. No supplied inputs were modified, and no commits were made.
````

### `zero_alloc_codec` · `01a2c0d4-d5f2-77af-96db-aa1012516e2f`

Handoff SHA-256: `ef73a8dac806cb25663b8d86c918390f22106bc06006f7673b9e50a1ad2beda3`

````markdown
## Handoff — Zero-Alloc Binary Packet Codec

**Complete.** Delivered `main.grl` in `/home/shulgin/grail/.work/p9-astra-t32/work/zero_alloc_codec/`. It is the only file in the work directory. All generated binaries and test outputs are in the designated `TMPDIR`.

### Results

| Requirement | Result |
|---|---|
| Typed `Kind` enum and checked `Kind::from_u8` | PASS |
| `Packet` and `CodecErr` with requested variants | PASS |
| `$no_alloc` encode and decode with exact signatures | PASS |
| Three round trips through a shared stack `[64]u8` | PASS |
| Four expected error cases | PASS |
| Independent big-endian wire-byte assertions | PASS |
| Formatting and warning-free checking | PASS |
| Allocation effect report | PASS — zero offending paths |
| Native execution | PASS — exit 0, empty stderr |

Exact program stdout, including a terminating newline:

```text
OK roundtrip=3 errors=4
```

### Test coverage

The round-trip helper checks the encoded length, compares the actual wire bytes against independent byte literals, and checks structural equality of the decoded packet against the original.

| Input | Expected wire bytes (hex) |
|---|---|
| `Ping(0x12345678)` | `01 12 34 56 78` |
| `Data { seq: 0x89abcdef, len: 0x1357, tag: 0xfe }` | `02 89 AB CD EF 13 57 FE` |
| `Ack { seq: 0x01020304, ok: true }` | `03 01 02 03 04 01` |

All four malformed-input assertions passed:

- Empty input → `TooShort`
- `63` (decimal 99) → `BadKind(99)`
- `02 00` → `TooShort`
- Encoding Ping into a one-byte output slice → `BufferFull`

### Commands and compiler output

All commands were dispatched through `borg.exec(..., host="archlinux")` with the exact required exports and working-directory prefix.

Initial formatting and checking:

```sh
"$C" fmt main.grl && "$C" check main.grl --deny-warnings
```

```text
Checking [4/7] bytes
Checking [5/7] order
Checking [6/7] ops
Checking [7/7] main
Finished check in 0.06s (3 cached, 4 checked)
ok
```

Final verification:

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
status=0
"$TMPDIR/codec" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr" || status=$?
cat "$TMPDIR/stdout" "$TMPDIR/stderr"
printf 'program exit %s\n' "$status"
test "$status" = 0
test ! -s "$TMPDIR/stderr"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
```

```text
ok
Compiling [1/7] runtime
Compiling [2/7] core
Compiling [3/7] scalar
Compiling [4/7] bytes
Compiling [5/7] order
Compiling [6/7] ops
Compiling [7/7] main
Linking /home/shulgin/grail/.work/p9-astra-t32/tmp/zero_alloc_codec/codec (7 modules)
Finished /home/shulgin/grail/.work/p9-astra-t32/tmp/zero_alloc_codec/codec in 0.25s (0 cached, 7 compiled)
OK roundtrip=3 errors=4
program exit 0
```

The output comparison and stderr checks succeeded.

Allocation verification:

```sh
"$C" check main.grl --report effects:alloc:main
```

```text
offending call paths for $no_alloc from main::main (0 leaves, 0 sites)
  clean (no offending call paths)
```

### Newcomer friction report

**Primary category: none.**

I encountered no compiler errors, warnings, runtime failures, formatting problems, misleading diagnostics, missing documentation, or required workarounds. The first implementation passed checking and native execution without source corrections. No transient failed experiments or self-corrected coding mistakes occurred.

The following documentation was particularly useful:

| Documentation | Information used |
|---|---|
| `$B/enums-and-errors.md:35–49` | Variant shorthand, typed discriminants and checked `from_u8` |
| `$B/enums-and-errors.md:173–185` | Typed results and `??` fallback |
| `$B/enums-and-errors.md:219–225` | Result matching and scalar bindings through references |
| `$B/bytes-and-text.md:239–253` | Empty byte literals and big-endian load/store helpers |
| `$B/cheatsheet.md:148` | Explicit fixed-array annotation to obtain stack storage rather than a heap vector |
| `$B/views.md:114–120` | Slice equality and borrowed views |
| `$H/docs/reference.md:254–261` | Struct variants, derived equality and typed enums |
| `$H/docs/reference.md:765` | Structural equality through `$derive(Eq)` |
| `$H/docs/reference.md:1153` | `$no_alloc` compatibility of assertions, literal panics and `.expect()` |

### Residual limitations and interpretation

- The task does not prescribe a representation for boolean values. The encoder writes `0` or `1`; the decoder treats nonzero as true.
- The decoder accepts trailing bytes after a complete packet. No trailing-data error variant was requested.
- Zero allocation was verified through Grail's checked effect contract and explicit allocation report, not an external heap profiler.

No outstanding implementation issues. No commits were made.
````

### `clib_cli` · `01a2c0d4-d5ff-7615-b754-efdfc0c32547`

Handoff SHA-256: `53aacc0914934b4e00424cd658a03588956a8d6c7ec5d3b148d7b608e2db587e`

````markdown
## Handoff — `clib_cli`: PASS

Implemented and verified `main.grl` in `/home/shulgin/grail/.work/p9-astra-t32/work/clib_cli/`.

The final work directory contains exactly:

- `main.grl` — new, formatted Grail source (31 lines).
- `mini_crc.h` — supplied, unchanged.
- `libmini_crc.a` — supplied, unchanged.

SHA-256 verification confirmed both supplied files are unchanged. All binaries, test fixtures and verification scripts are in the assigned `$TMPDIR`.

### Implementation

- Declared `$c struct MiniStats` with all six fields matching `mini_crc.h:7–14`.
- Declared all three `extern "C" lib "libmini_crc.a"` bindings.
- Used `env::arg_bytes(1)` to preserve arbitrary Unix filename bytes.
- Used `fs::read(path).context("cannot read file")?` for recoverable binary file I/O.
- Called `mini_stats` with a mutable output record and checked its return status, then called `mini_fnv1a64`. Used the CRC already computed by `mini_stats`.
- Printed precisely the requested one-line decimal output, including unsigned 64-bit FNV values.
- Returned errors through `fn main() -> !()` for clear stderr diagnostics and nonzero exit status.

### Build and verification

All commands ran on `archlinux` with the exact prescribed exports and working-directory prefix. The following are the command bodies after that prefix:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/checksum"
"$C" build main.grl --release --deny-warnings --no-cache -o "$TMPDIR/checksum-release"
```

**Results:** All exited 0. No compiler warnings or errors.

Compiler output, with repetitive release code-generation progress omitted:

```text
formatted main.grl
ok
     Linking /home/shulgin/grail/.work/p9-astra-t32/tmp/clib_cli/checksum
    Finished /home/shulgin/grail/.work/p9-astra-t32/tmp/clib_cli/checksum in 1.35s (1 compiled)
    Finished checksum-release.s.ll in 0.30s (16 compiled)
     Linking /home/shulgin/grail/.work/p9-astra-t32/tmp/clib_cli/checksum-release
    Finished /home/shulgin/grail/.work/p9-astra-t32/tmp/clib_cli/checksum-release in 4.75s (1 compiled)
```

The formatter wrapped the long `println` invocation automatically. The subsequent format check passed without changes.

### Functional tests

I wrote an independent verification harness in `$TMPDIR/verify.py`, using Python's `zlib.crc32`, an independently implemented FNV-1a calculation, and direct byte statistics. It compares exact stdout, stderr and process exit status.

```sh
python3 "$TMPDIR/verify.py" checksum
python3 "$TMPDIR/verify.py" checksum-release
sha256sum -c "$TMPDIR/inputs.sha256"
```

Both binaries passed all 16 cases each, **32/32 executions passed**.

| Test | Result |
|---|---|
| Empty file | PASS |
| ASCII `123456789` | PASS |
| Single NUL byte | PASS |
| Single `0xff` byte | PASS |
| Mixed binary data, embedded NUL, filename containing spaces | PASS |
| Non-UTF-8 filename | PASS |
| All 256 byte values | PASS |
| UTF-8 filename beginning with `-` | PASS |
| 1,048,579-byte binary file | PASS |
| Extra argument after valid first path | PASS |
| No argument | PASS |
| Missing file | PASS |
| Empty path argument | PASS |
| Directory instead of file | PASS |
| Missing non-UTF-8 filename | PASS |
| Permission-denied file | PASS |

Representative successful invocation:

```sh
printf 123456789 > "$TMPDIR/digits"
"$TMPDIR/checksum" "$TMPDIR/digits"
```

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

Empty input:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

The empty-file case also confirms correct unsigned decimal formatting above the signed 64-bit range.

All six expected failure cases exited **1**, produced empty stdout, and printed the following respective stderr lines:

```text
error: missing file path
error: cannot read file: missing: not found
error: cannot read file: "": not found
error: cannot read file: .: is a directory
error: cannot read file: missing-\xff: not found
error: cannot read file: unreadable: permission denied
```

No aborts or crashes occurred.

### Newcomer friction report

**Primary category: none.** I encountered no unexpected compiler errors, warnings, runtime failures, misleading diagnostics, missing documentation, or required workarounds. The first implementation compiled, linked and passed its functional tests. No self-corrected coding mistakes were necessary.

The following were important discovery points, rather than defects:

| Category | Discovery | Documentation |
|---|---|---|
| none | One `&[u8]` parameter supplies both C pointer and length arguments. The documentation provides an unusually relevant `mini_crc32` example. | `$H/docs/ffi.md:71–86`, `225–232` |
| none | Relative static archive paths resolve beside the declaring source, so no additional linker configuration is necessary. | `$H/docs/ffi.md:21–28`; `$B/ffi.md:397–404` |
| none | A C output struct can use `mut stats: MiniStats;` followed by `&mut stats`, without manually initializing every field. | `$H/docs/ffi.md:472–478`, `501–519`; `$B/ffi.md:46–52` |
| none | `env::arg_bytes(1)` preserves non-UTF-8 path bytes, unlike text arguments. | `$B/host-io.md:20–24`, `119–133` |
| none | `host::read_file` would abort on failure; the documentation explicitly recommends `fs::read` for recoverable CLI file I/O. | `$B/host-io.md:59–66`, `119–138` |
| none | Fallible `main` and `.context(...)` provide useful stderr messages, including the OS error and escaped invalid filename bytes. | `$B/host-io.md:26–37`; `$H/docs/reference.md:998–1003` |
| none | Native builds are the appropriate verification route for this FFI and host-I/O task. | `$H/docs/style.md:444–452` |

### Residual limitations

- The CLI reads the entire file into memory. Memory consumption therefore scales with file size; files exceeding available memory were not tested.
- The supplied archive was verified on the requested Arch Linux host only.
- The `mini_stats` nonzero-status branch is implemented but was not deliberately triggered: the supplied header documents failure for a null output pointer, and the implementation always supplies a valid mutable record.

**Final status:** Complete, formatted, warning-free, and verified in both normal and release builds. No outstanding task failures.
````
