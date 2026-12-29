# Grail · Gate 5 newcomer trial 51

**Verdict: NOT CLEAN** · Independent blind evaluation · `archlinux` · 29 December 2026 UTC

All four newcomers delivered working programs. All four passed the official grader and independent requirement checks. **Three verified public-documentation findings prevent a clean result.** The socket wait model is misstated, the FFI guide understates Linux task-stack reservation by a factor of 32, and public documents give incompatible accounts of Windows scheduling. These are documentation findings, not failures of the submitted algorithms or evidence of broken shutdown.

| Decision input | Result |
|---|---:|
| Exact direct-child model lock, completed | 4/4 |
| Official grader | 4/4 PASS |
| Independent requirement suites | 4/4 PASS (16 test methods) |
| `fmt --check` / uncached `check` / uncached `build` | 4/4 · 4/4 · 4/4 |
| Quality-check warnings / unexpected cache or target events | 0 / 0 |
| Observed trial-control violations | 0 |
| Grail `doc` / `limitation` / `bug` / `poor-message` | **3 / 0 / 0 / 0** |

A clean gate requires every row to pass **and** zero verified Grail issues. One documentation defect would suffice to fail it. The counts cover this trial, not all possible Grail behavior. The final appendix reproduces all four handoffs without editorial changes.

## 1. Identity, scope and custody

- **Pin:** `259a264024f809eeaeb061ed6b47387fd97b000a`; prebuilt Grail 0.9.0, Linux x86-64.
- **Coordinator:** `01a2c389-2fa6-7f6d-8089-5b766c5aa01e`; execution peer `archlinux` (`192ede2b6597f0d7eee809c74e3b194b`). Python 3.14.10, Bun 1.4.5, GCC 16.2.1, Valgrind 3.25.1.
- **H:** `/home/shulgin/grail/.work/gate4-259a26402/checkout` (static, never a build destination).
- **C:** `/home/shulgin/grail/.work/gate4-259a26402/checkout/.work/native/a969866d0e2e68092275992a/grail`.
- **R:** `/home/shulgin/grail/.work/p9-astra-t51`; **B:** `$R/_book_rendered`. Artifact paths below are relative to R; `docs/` citations mean H, bare chapter citations mean B. Task source lines are in `work/<task>/main.grl`. Times are from the execution peer.

Every trial shell and workspace operation went through `borg.exec(..., host="archlinux")`; session control and tool-message relay used Borg. No local shell, alternate host, system temporary directory or compiler rebuild was used. Reproduction preamble (set `stage` to the applicable isolated name before each command):

```sh
export H=/home/shulgin/grail/.work/gate4-259a26402/checkout
export R=/home/shulgin/grail/.work/p9-astra-t51
export C="$H/.work/native/a969866d0e2e68092275992a/grail" B="$R/_book_rendered"
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" SDL_AUDIODRIVER=dummy GRAIL_HOME="$H"
export TMPDIR="$R/tmp/${stage:?set stage}" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
cd "$R" && mkdir -p "$GRAIL_CACHE_DIR"
```

Each tester used its task ID as stage, with `cd` to its own work directory. Coordinator stages were separate, including `quality-<task>`, `grade-<task>` and `verify-<task>`. The first remote preamble set all required isolation variables. The initial peer root contained the rendered book but lacked the expected empty staging directories; the coordinator created them under R before launch. The host lacked `hostname`; `uname -n` confirmed `archlinux`. Neither setup detail affected the pin or tester inputs.

### 1.1 Staging

The coordinator read `$H/tests/design-completion/newcomer-p5/tasks.json` and rendered exactly `# <title>`, one blank line, and the unchanged brief into each `tasks/<task>/TASK.md`. `audit/stage.py` records the transformation. No rubric, implementation, other brief, grader or history was supplied. For the CLI only, with `stage=staging`:

```sh
D="$H/tests/design-completion/newcomer-p5/clib"
cp "$D/mini_crc.h" work/clib_cli/
cc -O2 -c "$D/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
```

Only the header and archive were visible to the tester; `ar t` gave `mini_crc.o`. The four briefs and two fixture inputs are in `audit/input.sha256`. The 35 documents in `audit/public.sha256` are exactly 27 rendered Markdown chapters, plus `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` directly under `$H/docs`. Before launch: 27 chapters, zero matches for the pattern `\{\{(?:example|source|perf):`. At both later checks, all 35 files and all six inputs matched the original manifests.

### 1.2 Static checkout and inputs

`audit/pin.py` invoked `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, retaining the status bytes. It independently hashed C and each public/staged input. Its `lstat` walk included `.` and ignored/untracked entries, did not follow symlinks, and sorted by relative path. Per-entry data: mode, device, inode, link count, UID, GID, rdev, size, blocks, nanosecond mtime and ctime, and link text where applicable. Access time is deliberately excluded: reading a file can change it. Deltas compare to the pre-spawn inventory, not merely the preceding sample.

| Sample | UTC | HEAD | Status bytes | Entries | Added / modified / removed |
| --- | --- | --- | --- | --- | --- |
| before | 2026-12-29T20:42:16Z | exact | 0 | 13656 | baseline |
| after | 2026-12-29T20:47:13Z | exact | 0 | 13656 | 0 / 0 / 0 |
| close | 2026-12-29T21:05:24Z | exact | 0 | 13656 | 0 / 0 / 0 |

| SHA-256 object | Value |
|---|---|
| C, required and observed each time | `025b259166c79d2baf658c55285813f2e24df87f3c26e455e6ed85e3a7263811` |
| Each sorted `audit/<stage>.lstat.json` | `484f6a6b7612155ec1a8febd5c2bee64e7953fb8fe263dd91d0bf78fd8503dea` |
| `audit/public.sha256` | `9ef7089461a0b0c40c0614ebf7c272ffda7f489c86609b2b5a366220ee3eba1b` |
| `audit/input.sha256` | `3a253e14226877c98298eb6191a6d63ffd50bd5235b58cf2c037152c527d41e5` |
| `audit/handoff.sha256` | `cf0b8793ab4b5a31f1753d9a2d47a12dfaa45deed8a7cc8ecf5f3bd1ce237437` |

See `audit/{before,after,close}.json`, corresponding `.status` and `.delta.json` files, and `audit/coordinator.sha256` (grader, tasks JSON and private fixture source). The six handoff files comprise four Grail sources, the original CLI header and archive. No grading or verification artifacts are in `work/`.

### 1.3 Blind-session audit

One concurrent `borg.batch` of four fresh `spawn_agent` calls, in the order below. All returned successful exact locks. No replacements, retries, extra agents, reconfiguration, follow-ups or hints. Collection used blocking `borg.wait_agent`, not a status poll. After the last completion, `borg.list_agents()` was filtered to this session's direct children and each was inspected using `borg.inspect_agent(target=session_id, include_tools=True, limit=500)`. The results, launch receipts and full tool-call arguments from the four session journals were reconciled because inspection previews abbreviate long arguments. No prior-trial materials entered the test.

| Task | Direct child session ID | Messages | Tool calls | State |
| --- | --- | --- | --- | --- |
| `http_server` | `01a2c38a-61b3-7b99-bdb7-aa020353974a` | 30 | 14 | completed |
| `generic_btree` | `01a2c38a-61e5-78ce-a960-3cdd1b88ddf4` | 28 | 13 | completed |
| `zero_alloc_codec` | `01a2c38a-6202-7177-900a-4d3b6893a746` | 20 | 9 | completed |
| `clib_cli` | `01a2c38a-6217-7bea-a845-d0c71b0c1b12` | 22 | 10 | completed |

Every row: **`openai/gpt-6.3-astra`, `effort=max`, `speed=standard`, completed**. Across 100 messages: four initial directions, 46 tool calls, 46 results, four final answers. Of the 46 invocations, 45 submitted remote commands; the HTTP tester's rejected Python wrapper (event 24) never ran a shell. `audit/wrappers.py` independently parsed the wrappers. Manual review considered command bodies, not just string matches. The HTTP tester contacted only its own loopback listener. There were no local shell commands, prohibited reads, cross-task calls, cross-talk, writes to H or tool-driven model changes observed. This is a transcript and filesystem audit, not a claim of kernel sandbox enforcement. Names in documentation, compiler diagnostics and traces do not imply source access.

Receipts: `audit/launch.json`, `children.json`, `<task>.inspect.json`, `<task>.calls.json`, `<task>.commands`, `review.txt`, `wrappers.log` under `audit/`. A transient peer disconnect during large audit transfers was handled by rewriting the copies in smaller remote chunks, checking JSON and reconciling counts and handoffs. No tester was rerun.

## 2. Unmodified submissions and official grading

Using each task's own work directory, the coordinator ran these commands with an isolated, initially empty `quality-$t` cache. The table shows actual process exit codes. A diagnostic warning would count even if the command returned zero.

```sh
"$C" fmt main.grl --check
"$C" check main.grl --no-cache
"$C" build main.grl --no-cache -o "$R/verify/$t/app"
```

| Submission | fmt | check | build | Grader | Independent | Warnings |
| --- | --- | --- | --- | --- | --- | --- |
| `http_server` | 0 | 0 | 0 | 0 | 0 (6 tests) | 0 |
| `generic_btree` | 0 | 0 | 0 | 0 | 0 (3 tests) | 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | 0 (3 tests) | 0 |
| `clib_cli` | 0 | 0 | 0 | 0 | 0 (4 tests) | 0 |

All format checks were silent; all checks reported `ok`. `audit/grade.py` watched the cache, its parent, work, output and staging locations with Linux inotify and checked the directories after each command. No watched cache writes, transient `target` creations, leftover targets or cache entries. This zero-write result is for the quality passes; normal tester and grader commands could use their own isolated caches. See `audit/<task>.<fmt|check|build|grade>.{json,stdout,stderr}` for exact commands, paths, codes and streams.

The coordinator copied each unchanged `work/$t` to `grading/$t` and ran, with `stage=grade-$t`:

```sh
cd "$R/grading"
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C"
```

The grader ran in place from H, not its self-test; specifying `--compiler` avoided a compiler build. Its own C fixture rebuild and samples remained in the grading copy. The grader runs both native and release stdout tasks; HTTP probes four routes and process exit; CLI probes two inputs and one missing path. Exact receipts:

```text
PASS [http_server]: port=33803, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

## 3. Independent evidence

`audit/criteria.md` fixed the interpretation from the briefs before handoffs arrived. The coordinator reviewed the actual code, tested the unmodified binaries, and compiled additional drivers under `verify/` from the exact submitted definitions. Negative controls deliberately change one condition in a copy. Tests do not substitute a tester-authored driver for an independent oracle. To repeat a suite, choose `t` from the results table, use the preamble with `stage=verify-$t`, then:

```sh
cd "$R/verify"
python3 -u "test_$t.py" -v
```

`verify/common.py` captures per-command streams and return codes. `verify/<task>/` retains `suite.log`, `suite.rc`, `commands.log`, generated drivers, individual streams and Valgrind logs. Reported run IDs, ports and trace line numbers refer to the preserved run, not to subsequent reruns. Reruns can replace receipts; archive them first.

### HTTP server — PASS

- **Source:** `main.grl:85–96` binds IPv4 `127.0.0.1`, port 0, announces the assigned port, accepts inside `task_scope` and moves each stream into its own handler. `:7–35` builds byte lengths and sends `Connection: close`; `:29–33` stops acceptance before acknowledging. `:38–83` drains declared bodies and rescans the delimiter boundary. `:63,94` defer stream close and consume the listener after joining.
- **Protocol:** `test_http_server.py:9–49,73–91` reads the flushed line before connecting, checks the process's own listening socket against loopback, and compares exact status, content length, connection semantics, body and EOF. Health, raw empty/UTF-8/nested/60,000-byte echo, incorrect methods, route near misses, 404, fragmented headers, split 131,072-byte body, and partial shutdown body passed. With a 128-FD process limit, 384 early/malformed EOFs alternated with 384 successful health requests. All final runs exited 0 without additional output or stderr.
- **Drain:** `:50–72` leaves header fragments and a partial POST admitted, completes other traffic concurrently, receives `bye`, checks that the process is still alive and four new connects are refused, then completes the withheld requests. Native: 240 intervening echo replies and 19 completions **after** `bye`. Release: 90 and 9 respectively. A serial server could not pass this ordering.
- **Ownership and memory:** `:92–102` removed stream and listener closes separately: `stream.grl:69:63` and `listener.grl:95:5` both rejected with **E6202**, rc 1, naming the unconsumed owner. `counters.grl:86–102` compares `task::containment_stats().live_allocations` before bind and after drain (`docs/reference.md:1395–1397`), both zero after 1,024 health requests, 64 concurrent replies and nine deferred completions. A live vector made the counter positive as required.
- **Independent descriptor accounting:** `valgrind --vgdb=no --enable-debuginfod=no --tool=massif --pages-as-heap=yes --massif-out-file=massif.out --track-fds=yes --trace-syscalls=yes --log-file=pages.vg <app>` completed seven overtaking replies and four post-`bye` responses. One listener + 13 successful accepts, **14 matching successful closes**, including FD reuse. `pages.vg:58,646,651,1002,1155,1177–1184` shows the listener, `io_uring` and `eventfd` creation, shutdown, listener close and descriptor summary. Five open at process exit: three inherited and two runtime descriptors (6 and 7), **no TCP handles**. One runtime pair, not one per stream. The runtime keeps these process-level resources through exit; there is no observed linear-handle leak or evidence of unbounded descriptor growth. Massif measured 76 samples and a 637,861,888-byte peak **virtual page footprint**, not resident bytes or a leak count.

### Generic B-tree — PASS

- **Source:** `:4–16,24–44,48–86,89–125` implement a minimum-degree-2, order-4 multiway tree, owned child vectors, median promotion, root growth, replacement without length growth, borrowed lookup and in-order traversal. `K: order::Ord` supplies `<` and `==` directly. No manual trait dispatch. `:136–164` uses exactly `(i * 37 + 13) % 50`, verifies the five previous values for keys 0, 10, 20, 30 and 40, all 50 lookups and the full key sequence. `:166–191` covers ten distinct out-of-order strings, every lookup and strict traversal.
- **Checks:** `test_generic_btree.py:4–108` compares native and release stdout exactly to `OK u64=50 str=10 sorted=true` plus LF, empty stderr, rc 0. `stress.grl:137–226` retains the generic implementation; it checks node occupancy 1–3, child count 0 or entries+1, uniform leaf depth, total count, order, misses and values. Three 8,192-key permutations (steps 1, 8191 and 3457) plus 2,048 string keys; every key replaced with old-value and stable-length checks. String output matched a separately sorted Python oracle. NaN payload ties and signed zeros passed. Checked overflow and release passed. Valgrind Memcheck on submitted and stress binaries: zero errors, no non-inherited FDs, no tracked heap bytes outstanding.
- **Borrow boundary:** retaining `number_keys` across `numbers.insert(...)` then using it triggered **E0008**, rc 1, `borrow.grl:159:5`, with the borrow origin and later use. The original is accepted.

### Zero-allocation codec — PASS

- **Source:** `:1–24` declares the exact typed tags and payload/error variants; `:26–83` contains the two `$no_alloc` signatures, big-endian reads/writes, checked `Kind::from_u8` and pre-access bounds. `:85–120` uses a stack `[64]u8` in the promised helper and asserts all three wire round-trips and four specified errors. Native and release print exactly `OK roundtrip=3 errors=4` plus LF, no stderr, rc 0.
- **External oracle:** `test_zero_alloc_codec.py:16–56` constructs bytes via `bytes([kind])` and `struct.pack('>I' / '>IHB' / '>I?')`, independently of the submitted encoder. `vectors.grl:89–end` tests 64 vectors × 32 passes in each build, including zeros, high bits, maxima, both booleans and seeded values; 400 incomplete prefixes and 400 insufficient capacities per pass. It compares exact packet fields, bytes, return sizes 5/8/6, unaligned exact-fit and oversized windows, sentinels, and unchanged failed writes. All 256 kind bytes tested: known singleton tags too short; each unknown singleton and full-size input returns the matching `BadKind(raw)`.
- **Effect boundary:** `"$C" check main.grl --no-cache --deny-warnings --report effects` reports `computed alloc 0` and `promises no_alloc` for `encode`, `decode`, `roundtrip`, `verify`, and `main`; encoder/decoder also have `panic 0`. A generic helper has a template promise. Assertions in tests can panic, which is not an allocation. Inserting a heap vector yields **E6221**, rc 1, `allocation.grl:119:15`, with `main -> rt_new -> rt_alloc_unzeroed` and a stack-array suggestion (`docs/reference.md:1166`).
- **Runtime:** `original.vg`, `matrix.vg` and print-only `base.vg` have zero Memcheck errors, zero intercepted allocations, and the same two startup `mmap` sizes 4,096 and 65,536. An allocating two-million-byte vector (`positive.grl`, `pos.vg`) adds four mappings despite zero intercepted `malloc` allocations. This calibration is why the verdict uses compiler effects, implementation inspection, negative control **and** runtime measurements, not just Valgrind's heap total. Native Grail allocation can use direct mappings.

### C-library checksum CLI — PASS

- **Source:** `:4–15` mirrors `mini_crc.h:7–20`, including the final `u16` pad, and declares all three static-library symbols. `:17–26` calls `mini_stats` and `mini_fnv1a64` in explicit unsafe blocks, handles a nonzero C status, and uses the CRC from the output record. `:28–35` reads the first raw path, propagates I/O errors, and prints six unsigned fields.
- **Data and errors:** `test_clib_cli.py:5–26` checks 18 independent inputs against `zlib.crc32`, explicit unsigned 64-bit FNV-1a and byte aggregates, including exact LF, empty stderr and rc 0. The suite covers empty, known digits, all bytes, NUL/high bytes, spaces, non-UTF-8 and Unicode paths, a dash-leading filename, surplus arguments, size boundaries around 4 KiB and 64 KiB, and 16,843,010 bytes of `ff` (sum 4,294,967,550). No argument, missing file, directory, empty path, missing raw path and permission denial each produced meaningful stderr, empty stdout, rc 1, no signal. Three successes and three error runs under Memcheck: zero errors and no tracked heap bytes or new FDs remaining.
- **ABI:** `:27–56` uses C11 `sizeof`, `_Alignof` and `offsetof`, links the supplied archive, checks the C null-output and empty-input contract, and checks the standard digits CRC. C reported `24 8 0 8 16 20 21 22` (size, alignment, offsets in declaration order). Eight Grail `@assert` checks and a direct CRC/record/FNV comparison in `abi.grl` passed. Removing an unsafe block produces **E0020** at `unguarded.grl:24:30`; reading `stats` before the out-call produces **E0006** at `preinit.grl:19:22`. Both rc 1; both diagnose the correct boundary.
- **Call witness:** `:57–75` links unchanged CLI source in an isolated `spy/` copy to a deliberately distinctive C test double, *in addition* to the real fixture tests. It checks both pointer/length pairs, embedded zeros, alignment, and distinct high-bit field values up to `UINT64_MAX`. The CLI printed the exact sentinels. An injected `-17` return propagated as `error: mini_stats failed with status -17`, rc 1, without calling FNV. No replacements were made in `work/`.

### Measurement limits and verifier corrections

The three non-server programs ran under `valgrind --vgdb=no --track-fds=yes --error-exitcode=89 --leak-check=full --errors-for-leak-kinds=all --show-leak-kinds=all` (some runs also traced system calls). The dynamically linked server could not start **Memcheck** on this host: the loader lacked a required `memcmp` symbol and matching debuginfo was unavailable (`verify/http_server/loader-error.txt`). This occurred before Grail ran. A zero-byte negative-cache entry was observed after the host symbol lookup under the user's debuginfod cache; this is separate from all required Grail cache and temporary roots. Subsequent explicit lookup used a staging cache, and server traces disabled debuginfod. No packages, loader or checkout files were changed.

The HTTP suite therefore uses **Valgrind Massif page profiling, syscall/FD matching, the Grail live-allocation counter with a positive control and compiler linearity controls**. This verifies the specified handle and allocation behavior, not a successful HTTP Memcheck run. The initial all-FD expectation was too broad; the trace identifies each residual FD instead of dismissing the count. The CLI verifier's initial raw-path log encoding, leftover imports in an extracted helper, and libc assertion dependency in the double were corrected in the verifier only (`harness-initial.log`, `harness-trace.log`). None was a submission warning or a Grail failure. See `audit/lsp.log`, `audit/pyright.log` and the C drivers' `.check.log` files for static diagnostics.

## 4. Verified Grail findings

One primary category per independent problem. D1 includes the tester's socket concern and the coordinator's related reactor evidence. D2 and D3 were found while cross-checking the public scheduling descriptions. They concern different guarantees — memory sizing and cross-platform execution — and would each remain wrong if the other were fixed. There is no separate runtime or diagnostic count for any of these findings.

### D1 · `doc` · The public wait model does not describe the pinned Linux execution

**Reported:** HTTP item 3. **Verified:** `standard-library.md:114–118,124–135`, especially `:130–135`. The book says shutdown wakes an `accept(0)` “without polling” and then says “Every socket is non-blocking and every wait is a poll in one-millisecond slices”. The first statement can reasonably mean no *application* polling: `concurrency.md:462–488` contrasts shutdown and a timed flag loop. The problem is the universal, specific second statement. It is not just stylistic ambiguity. An actual socket wait in the documented program does not use 1 ms slices.

**Minimal reproduction** (`stage=repro`):

```sh
nl -ba "$B/standard-library.md" | sed -n '124,137p'
nl -ba "$H/docs/ffi.md" | sed -n '746,754p'
cd "$R/verify/http_server"
python3 -u wait.py
```

`accept.grl:4–9` binds ephemeral loopback, prints its port, performs one `listener.accept(0)` and explicitly closes both handles. `wait.py` builds with C and holds the client back for 125 ms under `valgrind --vgdb=no --tool=none --enable-debuginfod=no --track-fds=yes --trace-syscalls=yes`. `accept.vg:72–79` shows `accept4` → EAGAIN → **one** `sys_ppoll ( 0x4ad0490, 1, 0x0, 0x0, 0 )` → success → accepted stream. The third argument (timeout pointer) is null. The repeated display line at 75 is not another numbered syscall. `:87` has only inherited FDs. `wait.log` records port 36175, rc 0. No user polling loop was necessary.

A different case is an incomplete read on a worker. `pages.vg:643–653` shows EAGAIN followed by successful `io_uring_setup`, `eventfd2` and `io_uring_enter`. The Linux mechanism table in `docs/ffi.md:752–754` instead universally describes epoll + eventfd/timerfd, with a timerfd arm for sleep. The simple `host::sleep_ms(30)` probe below also used an I/O ring (`schedule.vg:453–460,487–518`). Neither trace contains epoll or timerfd setup. This does not exclude other backends or fallbacks. Counted together as one stale account of how waiting works, not per syscall, per API or per reference. The observable wake/drain contract **passed**.

**Correction:** distinguish the absence of an application poll loop from backend readiness handling; specify deadlines, cancellation, error and close semantics. Remove the unconditional 1 ms promise and qualify backend-specific claims.

### D2 · `doc` · Two incompatible Linux task-stack sizes

`docs/ffi.md:750` says “256 KiB mapping with a guard page”. `concurrency.md:592–596` says a guarded **8 MiB** reservation by default; `records-and-vectors.md:339` also uses 8 MiB. This factor of 32 matters for both stack capacity and estimating virtual address use across handlers. It is not the difference between reserved memory and resident pages: the FFI claim concerns the mapping itself.

```sh
nl -ba "$B/concurrency.md" | sed -n '581,597p'
nl -ba "$H/docs/ffi.md" | sed -n '741,754p'
cd "$R/verify/http_server"
"$C" build schedule.grl --deny-warnings --no-cache -o schedule
valgrind --vgdb=no --tool=none --trace-syscalls=yes --enable-debuginfod=no --log-file=schedule.vg ./schedule
```

`verify/http_server/schedule.grl:1–9` spawns and joins a single sleeping task. Observed `worker=15 count=24` (the worker ID can vary). On that task's thread, `schedule.vg:193–194` reserves 8,388,608 bytes at `0x1359f000` and protects the first 4,096; its numeric print buffer at `:261` is `0x13d9ef1e`, inside that region near its top. The actual HTTP handler likewise has an 8 MiB mapping and a protected page at `pages.vg:604–605`. **Correction:** reconcile the FFI table with the guarded reservation and distinguish it from committed pages and OS thread stacks.

### D3 · `doc` · Conflicting Windows worker and ordering contracts

The FFI guide says Windows has one scheduler thread and a deterministic FIFO (`docs/ffi.md:741–744,748–754`). The rendered book says one worker per CPU **including Windows**, with parallel execution and no ordering guarantee (`concurrency.md:581–590`). It explicitly identifies the single-thread account as the **former** Windows design and describes an I/O completion port (`:807–812`). These cannot both describe the same default. This is a document-versus-document finding, not a Windows execution claim. A server author cannot rely on the FFI guide's serialization claim to reason about handler interleaving.

```sh
nl -ba "$H/docs/ffi.md" | sed -n '731,756p'
nl -ba "$B/concurrency.md" | sed -n '581,590p;807,812p'
```

**Correction:** retire the obsolete scheduling account and state the portable non-ordering contract consistently. The Linux probe only checked the Linux side. No Windows host, nonpublic design record or implementation source is needed to reproduce this contradiction. Count one issue, not separate worker, FIFO and I/O-completion findings for that old Windows model.

## 5. Remaining handoff adjudications

The independent checks below supplement §3. `python3 verify/docs.py` from R (`stage=docs`) replays the searches, preserves the exact file lists, commands, results and codes in `verify/*.rg`, and produces `verify/docs.log` and 724 numbered excerpt lines in `verify/excerpts.txt`. Only the 35 public documents were used for doc adjudication. Python command text was **syntax-checked**, not executed from the journal. Numbers below correspond to the tester sections in the appendix. `none` means no verified Grail defect, not that no learning was required.

### HTTP server

| Item | Coordinator decision and reproduction |
|---|---|
| 1 · API discovery | **none.** The exact initial `rg` search returns one match, `docs/reference.md:895`, the older transport. Broader `socket`/`accept`/`tcp` search gives 75 matching lines. `standard-library.md:77–110` explicitly selects `socket`; `docs/reference.md:1436–1455` supplies signatures. Demonstrated by the working server and minimal probe. |
| 2 · Shutdown and ownership | **none.** `concurrency.md:440–486,520–530`, `standard-library.md:114–118` and `docs/reference.md:1418–1425` support a shared borrow, moved streams, scope drain and final close. Native, release, FD matching and both E6202 controls confirm the contract. |
| 3 · Wait wording | **doc**, counted once in D1. No evidence that the specified shutdown behavior is broken. |
| 4 · Flushing | **none.** `host-io.md:26`, `standard-library.md:435` and `docs/reference.md:107` say unbuffered. Every run consumed the announcement on a pipe before its first client. |
| 5 · Byte parsing | **none.** `bytes-and-text.md:26–51,138–153,206–212`, `docs/reference.md:220–225`, source `:14–26,68–78`. Split reads and byte-exact echoes, including multibyte and literal percent bytes, passed. |
| 6 · Duplicate drain | **none.** Reproduced on the earlier tester draft and resolved in the handoff; details below. |
| 7 · Wrappers | **none.** Journal calls 6 and 24: invalid Python escape `\(` and nested triple quotes. `compile` on the remote peer reproduced SyntaxWarning and SyntaxError at line 1. Python versions differ in the suggested syntax fix. No Grail diagnostic or remote command from the rejected edit. |
| 8 · Server limits | **none for Grail.** Independently checked as application choices below, not language limitations. |

### Generic B-tree

| Item | Coordinator decision and reproduction |
|---|---|
| 1 · Operators and floating ties | **none.** `generics.md:235–248` and `docs/reference.md:779` distinguish IEEE equality from ordering. `stress.grl:208–220` inserts different NaN payloads and signed zeros; ties replace old entries. The source's second `<` direction handles total-order equivalence, not a manual dispatch workaround. |
| 2 · Recursive storage | **none.** `records-and-vectors.md:44–47,61–74` and `ownership.md:122–123` document indirection, `split_off`, remove, insert and replacement. The split-heavy stress run retained keys, ownership and values without boxing each child. |
| 3 · Borrowed traversal | **none.** `ownership.md:235–243,296–314` gives receiver elision, traversal lifetime and slot dereference. The submitted `:103–105,120–130` compiled unchanged, and the `borrow.grl` control failed for the expected reason. |
| 4 · Constructor arguments | **none.** `generics.md:77–80` explicitly limits look-ahead inference. Changing line 137 to `mut numbers := BTree::new();` and running `"$C" check inference.grl --no-cache` in `verify/generic_btree` gives E0021, rc 1, `:137:27` with the correct explicit-type suggestion. The tester used the documented syntax directly. |
| 5 · Wrapper | **none.** Python parsing of event 8 reproduced the invalid-escape `\.` warning, independent of Grail. The raw expression returned 56 matching lines. |

### Codec

**none.** No friction reported. The design choices around noncanonical boolean values and trailing input were replayed at `verify/zero_alloc_codec/vectors.grl:105–115`. Ack byte 2 is true; a complete packet followed by additional bytes decodes successfully. The brief prescribes neither additional rejection. Public support for the tested constructs: `enums-and-errors.md:43–48,76–78,219–227`, `bytes-and-text.md:245–262`, `records-and-vectors.md:282–307`, `views.md:114–122`, `docs/reference.md:262–273,778,1166`. No unverified reliance on the tester's effect report.

### CLI

| Item | Coordinator decision and reproduction |
|---|---|
| 1 · Pointer and length | **none.** `docs/ffi.md:71–86,225–236` gives a CRC binding in this exact style. `ffi.md:33–52,95–133` explains the out-record and byte views. Direct C and Grail probes plus the sentinel library verify the call shape. |
| 2 · Raw paths and recoverable errors | **none.** `host-io.md:119–138`, `standard-library.md:379–384,427–440`, `enums-and-errors.md:310–335`; independent invalid path and permission checks returned status 1 instead of aborting. |
| 3 · Fallible tuple | **none.** The exact combined search over B plus the reference returned zero hits, `rg` rc 1. The absence of that particular combined example is not a missing rule: `docs/reference.md:248,374,979–987,1005–1011` cover the tuple, destructuring, erased result and `?`. `main.grl:17,31` and the ABI probe compile as written. |
| 4 · Whole-file memory | **Non-Grail constraint**, not a language `limitation`. `standard-library.md:381–384` promises an owned byte vector. `mini_crc.h:16–20` accepts complete buffers, not incremental contexts; `main.grl:30–31` chooses that interface. For 16,843,010 bytes, `verify/clib_cli/data6.vg:41,58,91,158,289,548` shows buffer growth through a 33,554,432-byte remap. This confirms proportional memory demand, not a defect in the advertised read operation. No bounded-memory requirement or out-of-memory test. |

## 6. Submission-only observations (non-Grail)

The briefs, rather than a full production protocol or library wish list, decide the submission grade. These observations are neither counted as Grail findings nor concealed by the PASS results.

- **HTTP draft regression:** `stage=verify-http_server`, then `cd "$R/verify"; python3 -u replay.py -v Reported.test_replay`. `tmp/http_server/before-body.grl:38–60` loops over both identical four-byte length fields. Sending one buffered byte then three more and a write half-close produced EOF with no response in the earlier draft. The final source `:38–60` selects the length first, drains once and returns the correct 404. See `verify/http_server/replay.log`.
- **HTTP scope:** one request per connection. The explicit `Connection: close` requirement supports that choice. A 65,536-byte header succeeded; 65,537 closed/reset. The three-second read timeout delayed shutdown by about 3.00 s for an idle client. A split request spanning 3.35 s with shorter individual waits succeeded: this is a per-call, not absolute, deadline (`:4–5,51–57,64–73`; `concurrency.md:520–522,565–574`). The loop `:89–93` exits on any accept error; a separate finite-timeout copy reproduced that branch. No unrelated real listener fault was inferred.
- **HTTP extensions:** raw echo preserves `%20` and excludes the query. A chunked request can receive its final response before chunks arrive; there is no `100 Continue` handshake. Malformed/incomplete input can close silently. `HEAD` on an unknown route gets the stipulated fallback body too, rather than general-purpose HEAD body suppression. That is a protocol caveat outside the specified method set; the task explicitly says all other routes get `404 Not Found` and body `not found`. No full HTTP conformance claim. These observations do not change the required route or graceful-drain checks.
- **Other submissions:** the codec accepts trailing data and nonzero truth bytes; the CLI materializes a complete file. Neither behavior contradicts its task. No outstanding requested B-tree behavior was missing.

## 7. Reproduction index and disposition

The full staged and handoff digests follow. `audit/evidence.sha256` indexes the independent scripts, source copies, logs, manifests and receipts. Check it from R with `sha256sum --quiet -c audit/evidence.sha256` before rerunning anything. `audit/public.sha256` is the authoritative document list. Full diagnostic and trace addresses are retained for this run; addresses and timing are not acceptance targets.

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  /home/shulgin/grail/.work/p9-astra-t51/tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  /home/shulgin/grail/.work/p9-astra-t51/tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  /home/shulgin/grail/.work/p9-astra-t51/tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  /home/shulgin/grail/.work/p9-astra-t51/tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  /home/shulgin/grail/.work/p9-astra-t51/work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /home/shulgin/grail/.work/p9-astra-t51/work/clib_cli/mini_crc.h

2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
c3a43ece8af1ac9b90a59f22b61323185f5d9a097678d00fc1205e50e21b043c  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
f4c6e2c2cb865eae936fe505d5cda07cad58aea96324359e7513b24961142925  work/generic_btree/main.grl
bcb6a4c98a96b667d4ee04eba96037aed5b58044f70f4dbf691b2178aa556b3f  work/http_server/main.grl
efde93b38b3746cc287238a541b05891289e64de2712fc4e48b99d03971f8326  work/zero_alloc_codec/main.grl
```

**Disposition:** retain the four submission passes. Correct the three documentation problems, re-render the public chapters, reconcile the FFI guide, and use a fresh blind evaluation on any replacement pin. This report does not modify the language, its docs or the pin.

## Appendix · Verbatim tester handoffs

Each block below contains the child session's `final_text` as received, with no rewritten content. Fences and headings are editorial delimiters. Tester classifications are preserved as submitted; §§4–6 give the independent findings.

### `http_server` · `01a2c38a-61b3-7b99-bdb7-aa020353974a`

10,736 bytes · SHA-256 `c2e3a7c9732525b623b9980a157c03641d7a78dc6584f1ab7c2c7b86fab21a22`

`````markdown
## Delivered

**`/home/shulgin/grail/.work/p9-astra-t51/work/http_server/main.grl`**

The standalone server is implemented, formatted, compiled, and tested successfully. It is the only file in the work directory. All test scripts, executable outputs, and intermediate files are in the assigned temporary directory. No checkout, documentation, or task-sheet changes were made. No commit was created.

### Implementation

| Requirement | Implementation | Result |
|---|---|---|
| Ephemeral IPv4 loopback listener | `main.grl:85–88` | Pass |
| Flushed `LISTEN <port>` announcement | `main.grl:88` | Pass |
| Concurrent connection handling | `main.grl:89–93` | Pass |
| HTTP/1.1 framing, byte-accurate length and connection close | `main.grl:7–12` | Pass |
| Health, echo, shutdown and fallback routes | `main.grl:14–35` | Pass |
| Fragmented requests and declared request bodies | `main.grl:37–83` | Pass |
| Graceful shutdown with in-flight handlers | `main.grl:29–33,89–94` | Pass |
| Linear stream and listener cleanup | `main.grl:63,94` | Pass |

The shutdown handler calls `listener.shutdown()` before sending `bye`. This wakes the pending accept operation without cancelling other handlers. The enclosing `task_scope` waits for those handlers before the listener is closed.

## Verification

All remote commands used the complete mandatory environment prefix supplied in the request, through `borg.exec(..., host="archlinux")`. The following are the exact command bodies after that prefix.

### Formatting, checking and building

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
```

The initial formatter output was:

```text
formatted main.grl
```

The final formatting check was silent and returned 0. The final source rebuild produced:

```text
    Checking [17/17] main
    Finished check in 0.14s (16 cached, 1 checked)
ok
   Compiling [17/17] main
     Linking /home/shulgin/grail/.work/p9-astra-t51/tmp/http_server/server (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t51/tmp/http_server/server in 0.14s (16 cached, 1 compiled)
```

A subsequent cached `"$C" check main.grl --deny-warnings` printed:

```text
ok
```

**No Grail compiler errors or warnings occurred**, including on the first implementation.

### Runtime tests

The test clients used only `127.0.0.1` and the ephemeral port announced by my server.

```sh
cd "$TMPDIR" || exit 1
ulimit -c 0
python3 -u verify.py ./server
python3 -u repeat.py
ulimit -n 128 && python3 -u lifecycle.py ./server
```

Exact final test output:

```text
LISTEN 38981
exact status, headers, body, EOF: health, echo, 404 OK
split content-length body; EOF, malformed, incomplete clients OK
180 replies with 12 incomplete clients OK
bye, refusal, 12 in-flight replies OK
exit 0; no further output
LISTEN 35841
repeated identical length, query, shutdown OK
exit 0; no further output
LISTEN 37707
512 short reads and 512 health replies, shutdown OK
exit 0; no further output
LISTEN 43207
idle client, shutdown after 3.00s
exit 0; no further output
```

Additional coverage included:

- Exact HTTP response bytes and EOF, not merely status codes.
- Empty echo messages, UTF-8 bytes, literal percent escapes, embedded path separators and a 60,000-byte echo message.
- Wrong methods, unknown paths and near-miss routes.
- A fragmented 120,000-byte request body.
- Request delimiters split across reads.
- Twelve incomplete requests that finished **after** the shutdown response, while new connections were refused.
- Repeated connection turnover with a 128-descriptor limit.
- Clean process exit and empty stderr.

## Newcomer friction report

### 1. Discovering the networking API — **none**

My initial search used names familiar from other languages:

```sh
rg -n -i 'TcpListener|tcp_accept|tcp_listen|http::|http_server|HTTP server' "$B"/*.md "$H"/docs/{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md
```

This found only the reference's discussion of the older TCP transport. Broadening the search to `socket`, `accept` and `tcp` immediately resolved the confusion.

Relevant public documentation:

- `standard-library.md:77–118`
- `reference.md:1436–1455`

The supported API is `socket::bind`, `socket::Listener`, and `socket::Stream`, rather than the older `net::TcpListener`. This was unfamiliar naming, not a missing capability or compiler issue.

### 2. Graceful shutdown and linear ownership — **none**

I initially needed to establish whether stopping the accept operation would also cancel in-flight handlers, and whether the listener could be shared with handlers while retaining ownership for the final close.

`concurrency.md:462–486` provides a directly applicable example. I used its ownership pattern:

```grl
task_scope([&listener] |handlers| {
    while Ok(stream) := listener.accept(0) {
        handlers.spawn([move stream, &listener] || handle(stream, &listener));
    }
});
```

The handler uses `defer stream.close().ignore();`, and the owner closes the listener after the scope returns.

Relevant references:

- `concurrency.md:440–486,520–530`
- `standard-library.md:114–118,162–187`
- `reference.md:1418–1425`

The example worked without a workaround. Runtime testing confirmed the intended drain behavior.

### 3. Potentially confusing socket-wait description — **doc**

`standard-library.md:130–135` says listener shutdown wakes a blocking accept immediately “without polling,” followed shortly by:

> Every socket is non-blocking and every wait is a poll in one-millisecond slices

This left some ambiguity about whether the latter describes application-level polling or runtime implementation.

I used `listener.accept(0)` and `listener.shutdown().ignore()` rather than implementing a polling loop. That worked correctly in my tests.

Suggested documentation improvement: explicitly distinguish application-level polling from the runtime's internal waiting mechanism. I did not inspect the implementation and am not claiming a runtime bug.

### 4. Explicit stdout flushing — **none**

The task requires a flushed announcement. I needed to determine whether Grail required a flush operation.

`host-io.md:26` and `reference.md:107` explicitly state that `print` and `println` write directly to stdout without a user-space buffer.

```grl
println(f"LISTEN {listener.port()}");
```

No workaround or explicit flush was necessary. The test harness received the announcement through a pipe before opening any client connection.

### 5. Byte-oriented parsing and echoing — **none**

The distinction between `string`, `&str`, `[]u8` and `&[u8]` required some initial reading. In particular, I wanted to avoid converting arbitrary request bytes into validated text merely to echo them.

Relevant references:

- `bytes-and-text.md:26–51,138–153,206–212`
- `reference.md:220–225`

I used byte slices and byte literals for parsing, `split_once` and `strip_prefix` for routing, and an f-string only for the response header. The body length is measured in bytes.

This worked on the first compiler check, including the borrowed echo slice.

### 6. Repeated `Content-Length` could cause a second drain — **none** (my implementation mistake, resolved)

In the first version, `drain_body` performed the body-reading loop inside the header iteration. Repeated identical `Content-Length` fields could therefore attempt to drain the same body twice.

I identified this during review rather than through a compiler error. The initial version remains in the temporary directory as `before-body.grl`.

I changed `main.grl:38–60` to determine the declared length first, then drain the outstanding bytes once. I added the regression check:

```sh
cd "$TMPDIR" || exit 1
python3 -u repeat.py
```

Result:

```text
LISTEN 35841
repeated identical length, query, shutdown OK
exit 0; no further output
```

This was my HTTP implementation issue, not a Grail defect.

### 7. Command-submission quoting mistakes — **none** (my mistakes, resolved)

Two incidental Python command-wrapper issues occurred, neither produced by Grail.

- A non-raw Python string containing the documentation-search expression `accept\(` produced:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

  The remote search completed successfully. I used raw command strings afterward.

- While submitting the body-reader cleanup, I nested identical triple-quote delimiters in the command wrapper. The submission was rejected before remote execution:

```text
  File "<borg-runtime>", line 1
    remote(r'''set -e
    ^^^^^^
SyntaxError: invalid syntax. Did you mean 'return'?
```

  I corrected the outer delimiter to `r"""..."""` and resubmitted the remote edit successfully. No project file was affected by the rejected submission.

### 8. Scope and remaining implementation limits — **limitation**

These are limitations of the delivered application, not demonstrated Grail limitations:

- Request headers are bounded to 65,536 bytes (`main.grl:4,64–66`).
- Socket operations use a three-second per-call timeout (`main.grl:5`). An idle client can consequently delay shutdown by approximately three seconds, as verified. This is not a single absolute connection deadline.
- The server handles one request per connection, deliberately closing afterward as required.
- Echo returns the raw path suffix without percent decoding; query parameters are excluded.
- Request-body handling supports `Content-Length`, not general chunked request decoding or `Expect: 100-continue`.
- Malformed and incomplete requests can be closed without an HTTP error response. The specified 404 behavior applies to parsed requests with unmatched routes.
- The accept loop exits on an accept error, matching the documented direct-shutdown example. It does not implement recovery from unrelated transient listener errors.

Relevant timeout guidance: `concurrency.md:520–522,565–574` and `standard-library.md:91–110`.

The descriptor-limit test and successful linear checks provide concrete evidence for cleanup, but I did not perform a separate runtime memory-leak instrumentation pass.

## Overall assessment

The task is complete within its stated scope. The public socket and concurrency documentation was particularly effective: the first Grail implementation checked successfully, and the documented shutdown pattern behaved correctly under concurrent testing.

**No confirmed Grail compiler bug, runtime bug, poor compiler diagnostic, or required language workaround was encountered.**
`````

### `generic_btree` · `01a2c38a-61e5-78ce-a960-3cdd1b88ddf4`

6,916 bytes · SHA-256 `9eb8d082f706c3d1054e4d27312827f1365c7a957af2f0044f7cd18c9c912775`

`````markdown
## Delivered

**`/home/shulgin/grail/.work/p9-astra-t51/work/generic_btree/main.grl`**

The standalone implementation is formatted, passes warning-denying compilation, and runs successfully. The work directory contains only `main.grl`. All intermediate sources, tests, binaries, and build outputs are in the designated temporary directory. No commit was made.

### Implementation

| Requirement | Location in `main.grl` |
|---|---|
| Generic B-tree, minimum degree 2, order 4 | Lines 4–16, 89–94 |
| Natural generic `<` and `==` comparisons | Lines 24–33 |
| Recursive lookup returning borrowed values | Lines 35–44, 103–105 |
| Node splitting and insertion with replacement | Lines 46–74, 107–118 |
| `new()` and `len()` | Lines 95–101 |
| In-order traversal returning borrowed keys | Lines 76–86, 120–124 |
| Required numeric-key tests and five overwrites | Lines 136–164 |
| Required string-key tests and output | Lines 166–191 |

The implementation uses actual recursive B-tree nodes and median promotion, not a standard-library ordered map. Neither keys nor values require `Copy` or `Clone` bounds.

## Verification

All commands were executed remotely on `archlinux` with the supplied environment prefix. The following commands are shown after that prefix.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/main"
"$TMPDIR/main" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr"
test ! -s "$TMPDIR/stderr"
printf 'OK u64=50 str=10 sorted=true\n' | cmp - "$TMPDIR/stdout"
```

**All passed with exit status 0.** Both formatting commands were silent. The check and build reported:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t51/tmp/generic_btree/main
    Finished /home/shulgin/grail/.work/p9-astra-t51/tmp/generic_btree/main in 1.11s (1 compiled)
```

Exact program stdout, including a terminating newline:

```text
OK u64=50 str=10 sorted=true
```

Program stderr was empty. The output passed byte-for-byte comparison.

### Additional tests

I independently tested the same tree implementation with larger insertion sequences, full-tree replacement, missing keys, node occupancy, child counts, recursive entry counts, uniform leaf depth, and strictly ordered traversal.

```sh
cd "$TMPDIR"
"$C" build stress.grl --deny-warnings --overflow=checked --no-cache -o "$TMPDIR/stress"
"$TMPDIR/stress"
```

Output:

```text
step=1 size=4096 height=7
step=4095 size=4096 height=10
step=1973 size=4096 height=7
strings size=1024 height=5
```

The three numeric runs used ascending, descending, and permuted insertion orders, respectively. All assertions passed.

I also tested floating-point ordering ties, including distinct NaN payloads and positive/negative zero:

```sh
cd "$TMPDIR"
"$C" build ties.grl --deny-warnings --no-cache -o "$TMPDIR/ties"
"$TMPDIR/ties"
```

Output:

```text
ties OK
```

## Candid newcomer feedback

**I encountered no Grail compiler errors, warnings, runtime failures, incorrect diagnostics, or blocking documentation issues.** The first complete candidate passed `check --deny-warnings --no-cache`, formatting, compilation, and execution. The subsequent changes separated insertion side effects from assertions and made the printed sorting flag come from the traversal checks.

These were the points requiring attention:

### 1. Generic comparison and floating-point equality — category: `none`

`$B/generics.md:235–248` explicitly explains that `order::Ord` supplies equality operators and that operators borrow generic operands. This worked directly in `main.grl:24–33`:

```grl
if entry.key < key {
    continue;
}
return (i, entry.key == key || !(key < entry.key));
```

The second ordering test accounts for the documented NaN equality distinction. The additional `ties.grl` test confirmed the documented behavior.

No manual interface dispatch or comparison workaround was necessary.

### 2. Recursive ownership and splitting — category: `none`

Initially, the relevant ownership question was whether recursive generic child nodes required explicit boxing. `$B/records-and-vectors.md:44–47` directly resolved this: `children: []Node<K, V>` already provides heap indirection.

The vector operations documented at lines 61–74, especially `split_off`, `remove`, and `insert`, worked as documented in `main.grl:48–58`. `mem::replace`, documented in `$B/ownership.md:122–123`, also worked for both value replacement and root growth.

No cloning of stored entries, unsafe operations, or ownership workarounds were needed.

### 3. Borrowed traversal and reference indexing — category: `none`

This was the least immediately obvious syntax as a newcomer, but the public documentation was unusually specific and sufficient.

`$B/ownership.md:296–314` describes both the explicit traversal lifetime and the additional dereference when indexing a vector of references.

I used:

```grl
fn in_order<a>(&a self) -> []&a K
```

and, in `main.grl:129`:

```grl
if !(keys[i - 1].* < keys[i].*) {
```

Both passed on the first attempt. `$B/ownership.md:235–243` also correctly described receiver lifetime elision for `get(&self, key: &K) -> (&V)?`.

### 4. Generic constructor inference — category: `none`

`$B/generics.md:72–80` explicitly recommends supplying type arguments on generic associated constructors. I followed that guidance throughout, including:

```grl
Node<K, V>::new()
BTree<u64, string>::new()
BTree<string, u64>::new()
```

No inference errors were encountered.

### 5. My own command-wrapper escaping mistake — category: `none`

One documentation search used a non-raw Python string to submit a remote regex command containing backslashes:

```sh
rg -n 'split_off|\.insert\(|\.remove\(|\.pop\(|get_mut\(|mem::replace|recursive|BTree|Node<|return.*receiver|elision|lifetime.*self|associated function|impl<.*> .*<' "$B"/{records-and-vectors,methods,collections,ownership,generics,views,standard-library}.md "$H/docs/reference.md"
```

The command-submission runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The remote search itself succeeded. I switched to raw strings for subsequent command submissions. This was my Python quoting mistake, not a Grail issue.

## Overall assessment

| Primary category | Issues encountered |
|---|---:|
| `doc` | 0 |
| `limitation` | 0 |
| `bug` | 0 |
| `poor-message` | 0 |
| `none` | Documented language considerations and one command-wrapper mistake |

The public material was sufficient to implement the entire brief independently. In particular, the explanations of generic operators, recursive vector ownership, and borrowed traversal made this task straightforward. No unresolved issues remain for the requested functionality.
`````

### `zero_alloc_codec` · `01a2c38a-6202-7177-900a-4d3b6893a746`

4,327 bytes · SHA-256 `176c52490b4aa1a0eb29d31d26cf5556e6aca5332f3111be4c3c67bb6b2b8d7d`

`````markdown
Delivered **`/home/shulgin/grail/.work/p9-astra-t51/work/zero_alloc_codec/main.grl`**. It is formatted, clean-checking, and passes both normal and release builds.

### Implementation

- Lines 1–24: all three requested enums and wire sizes.
- Lines 26–56: `$no_alloc` encoder, with capacity checks before writing.
- Lines 58–83: `$no_alloc` decoder using checked `Kind::from_u8` and big-endian reads.
- Lines 85–115: allocation-free verification using a stack `[64]u8` buffer, three round-trips, exact wire-byte comparisons, and all four requested error cases.
- Lines 117–120: allocation-free entry point.

The wire sizes are 5 bytes for Ping, 8 for Data, and 6 for Ack. Ack encodes false/true as `0`/`1`.

### Verification

All commands ran remotely on `archlinux` with the complete required prefix.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --deny-warnings --no-cache 2>&1
"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/codec-release"
```

The formatter initially printed `formatted main.grl`; subsequent format checks exited 0 without output. The final uncached check printed exactly:

```text
ok
```

Both binaries exited **0**, produced empty stderr, and passed byte-for-byte stdout comparison against `printf 'OK roundtrip=3 errors=4\n'`. Exact stdout:

```text
OK roundtrip=3 errors=4
```

**Allocation verification:**

```sh
"$C" check main.grl --deny-warnings --report effects >"$TMPDIR/effects.txt" 2>"$TMPDIR/check.log"
```

Relevant exact compiler output:

```text
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::expect_error: template promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via roundtrip promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via rt_print_seq block-via rt_print_seq promises no_alloc
```

The verification helpers' possible panic effects are expected from their assertions.

**Additional boundary tests** in `$TMPDIR/boundaries.grl` covered all 256 possible kind bytes, every truncated prefix of each packet, every insufficient output capacity, unchanged output on failure, exact-fit buffers, maximum-width integer values, and Ack false.

```sh
"$C" build "$TMPDIR/boundaries.grl" --deny-warnings -o "$TMPDIR/boundaries"
"$TMPDIR/boundaries"
```

Exact test output:

```text
boundaries OK
```

### Newcomer friction report

**Primary category: none.** No compiler errors, warnings, runtime failures, misleading diagnostics, documentation discrepancies, workarounds, or implementation mistakes encountered. The first implementation passed checking and execution without corrective source edits.

The public documentation was sufficient, particularly:

| Public document | Relevant guidance |
|---|---|
| `$B/enums-and-errors.md:43–48, 76–78, 219–227` | Typed enum conversion, early-return fallback, result matching and borrowed payloads |
| `$B/bytes-and-text.md:245–262` | Empty byte slices and endian helpers with bounds requirements |
| `$B/records-and-vectors.md:282–307` | Fixed-array initialization and allocation-free slice conversion |
| `$B/views.md:114–122` | Mutable subslices and slice equality |
| `$H/docs/reference.md:262–273, 778, 1166` | Struct variants, derived equality, checked discriminants and allocation guarantees |

One design choice, **category: none**: the brief does not specify how to decode noncanonical boolean bytes or trailing input. The implementation treats nonzero Ack bytes as true and accepts trailing bytes after a complete packet. No additional error variants were introduced.

Only `main.grl` is present in the deliverable directory. All intermediate files, tests, and binaries remain in the designated temporary directory. No checkout, documentation, or task-sheet changes; no commit.
`````

### `clib_cli` · `01a2c38a-6217-7bea-a845-d0c71b0c1b12`

7,110 bytes · SHA-256 `beb7700521486ad6c7d4461cb3b70699cbdee8121876167d5637f01ca2ff57e9`

`````markdown
## Delivered

**`/home/shulgin/grail/.work/p9-astra-t51/work/clib_cli/main.grl`** — complete, formatted, warning-free, and tested against the supplied static library.

The implementation:
- Declares the exact `MiniStats` layout, including padding, and all three C bindings (lines 4–15).
- Calls `mini_stats` and `mini_fnv1a64` through a small safe wrapper, checks the C return status, and uses the CRC already computed by `mini_stats` (lines 17–26).
- Reads the first argument as raw path bytes, handles filesystem errors recoverably, and prints the requested decimal fields (lines 28–35).

Both provided files remain unchanged, verified by SHA-256. The work directory contains only `main.grl`, `mini_crc.h`, and `libmini_crc.a`. All test artifacts are in the designated temporary directory. No commit was made.

## Verification

All commands ran remotely on `archlinux` with the mandatory environment prefix.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/clib_cli"
python3 "$TMPDIR/verify.py" "$TMPDIR/clib_cli"
sha256sum -c "$TMPDIR/inputs.sha256"
```

**All 14 runtime cases passed.** The temporary Python test harness independently calculated CRC-32 using `zlib.crc32`, FNV-1a using explicit unsigned 64-bit arithmetic, and the remaining statistics using Python's byte operations. It checked the complete stdout, stderr, and exit status.

| Case | Result |
|---|---|
| Empty file | Pass |
| `123456789` | Pass |
| All 256 byte values, filename containing spaces, extra argument | Pass |
| Non-UTF-8 filename and binary contents | Pass |
| Single zero byte, filename beginning with `-` | Pass |
| Single `0xff` byte | Pass |
| 1,048,579-byte mixed binary file | Pass |
| 16,843,010-byte file with byte sum exceeding 32 bits | Pass |
| Missing argument | Pass |
| Nonexistent file | Pass |
| Directory instead of file | Pass |
| Empty path | Pass |
| Nonexistent non-UTF-8 path | Pass |
| Permission-denied file | Pass |

Representative exact stdout:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

```text
bytes=16843010 sum=4294967550 min=255 max=255 crc=1067817235 fnv=7771498340305284195
```

All six expected failure cases exited with status `1` and empty stdout. Their exact stderr lines were:

```text
error: usage: clib_cli FILE
error: cannot read file: not-here: not found
error: cannot read file: .: is a directory
error: cannot read file: "": not found
error: cannot read file: no-\xff: not found
error: cannot read file: blocked: permission denied
```

### Exact compiler output

Formatting, format checking, type checking, and building succeeded on the first implementation. Combined compiler output, excluding the intervening source listing:

```text
formatted main.grl
ok
    Checking [ 8/17] order
    Checking [ 9/17] ops
    Checking [10/17] clone
    Checking [11/17] vecs
    Checking [12/17] strings
    Checking [13/17] time
    Checking [14/17] io
    Checking [15/17] fs
    Checking [16/17] env
    Checking [17/17] main
    Finished check in 1.95s (7 cached, 10 checked)
   Compiling [ 8/17] order
   Compiling [ 9/17] clone
   Compiling [10/17] ops
   Compiling [11/17] vecs
   Compiling [12/17] strings
   Compiling [13/17] time
   Compiling [14/17] io
   Compiling [15/17] env
   Compiling [16/17] fs
   Compiling [17/17] main
     Linking /home/shulgin/grail/.work/p9-astra-t51/tmp/clib_cli/clib_cli (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t51/tmp/clib_cli/clib_cli in 1.64s (7 cached, 10 compiled)
```

Final test and preservation checks:

```text
all checks passed
mini_crc.h: OK
libmini_crc.a: OK
```

## Candid newcomer feedback

### 1. Mapping C pointer-and-length arguments — category: `none`

Initially I needed to determine whether the C parameters required a raw pointer and explicit length. The public FFI documentation answered this directly, even providing a `mini_crc32` example.

```sh
nl -ba "$H/docs/ffi.md" | sed -n '71,87p'
```

Relevant references: `docs/ffi.md:21–26, 41–56, 71–86, 225–232`; rendered `ffi.md:33–52, 95–133`.

The resulting declaration is straightforward:

```grl
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;
```

The byte view supplies both C argument words, and the writable record supplies the third. No raw-pointer workaround, binding generator, or manual linker configuration was necessary.

### 2. Recoverable file errors and raw path arguments — category: `none`

I specifically needed to avoid the aborting file-read interface. The rendered host-I/O chapter clearly distinguished it from the recoverable API.

```sh
nl -ba "$B/host-io.md" | sed -n '107,140p'
nl -ba "$B/standard-library.md" | sed -n '379,440p'
```

Relevant references: rendered `host-io.md:22–29, 62–63, 119–138`; `standard-library.md:379–384, 427–440`; `enums-and-errors.md:310–335`.

The final implementation at lines 29–30 is:

```grl
path := env::arg_bytes(1) ?? return error("usage: clib_cli FILE");
data := fs::read(path).context("cannot read file")?;
```

This preserved non-UTF-8 filenames and produced useful filesystem-specific errors. No workaround was needed.

### 3. Combining an erased result with a tuple — category: `none`

My only minor syntax uncertainty was whether the tuple-returning fallible helper and destructuring propagation could be written directly. A search for a combined example returned no matches:

```sh
rg -n -- '-> !\([A-Za-z_]+,|-> [A-Za-z_]+!\([A-Za-z_]+,|\) := .*\?;|fn main\(args:' "$B"/*.md "$H/docs/reference.md" | head -40
```

The separate rules in `docs/reference.md:248, 374, 979–987, 1005–1011` were sufficient. The following worked on the first attempt:

```grl
fn checksum(data: &[u8]) -> !(MiniStats, u64)
```

```grl
(stats, fnv) := checksum(data)?;
```

A combined example could be convenient, but I did not encounter a substantive documentation defect.

### 4. Whole-file memory consumption — category: `limitation`

`main.grl:30` uses `fs::read`, documented in rendered `standard-library.md:381–384` as returning owned file bytes. The implementation therefore requires memory proportional to file size.

The supplied C API (`mini_crc.h:16–20`) exposes whole-buffer checksum functions rather than incremental state updates. I retained the direct whole-file implementation required by the brief. The largest verified input was 16,843,010 bytes; memory exhaustion and files larger than available memory were not tested.

This is an implementation/API constraint, not an observed compiler defect.

### Overall assessment

- **Compiler bugs encountered:** none.
- **Poor diagnostic messages encountered:** none.
- **Compilation errors or warnings:** none.
- **Documentation defects requiring a workaround:** none.
- **Own implementation mistakes:** none encountered.
- **Remaining task blockers:** none.

The public documentation was sufficient to complete this task without inspecting implementation internals.
`````
