# Grail · Gate 5 newcomer trial 55

**Verdict: CLEAN** · Independent blind evaluation · 29 December 2026 UTC · `archlinux` (Linux 7.3.7-arch1-1, x86-64)

| Field | Value |
|---|---|
| Pin | `f61b6891be2839d840a203b68df6754a3693ca66` |
| Coordinator | `01a2c415-c92a-796c-b0e1-7daed0ccecaf` |
| Toolchain | Grail 0.9.0 dev · GCC 16.2.1 · Bun 1.4.5 · Python 3.14.10 · Valgrind 3.25.1 |
| Compiler SHA-256 | `036ae3afcb39962125fb14a3b8149a1b374610c599ae97d0887fb1e485aefb08` |
| Model lock | `openai/gpt-6.3-astra`, `effort=max`, `speed=standard` for every child |
| Trial root | `/home/shulgin/grail/.work/p9-astra-t55` |

## Decision

Four newcomers delivered four working submissions. The official grader accepted each one. The independent oracles also passed: the server drained accepted work, the tree maintained its structural invariants, the packet implementation matched independently serialized bytes without allocating, and the CLI matched both the C ABI and independent checksum arithmetic. **No verified Grail finding and no trial-control violation.** This is a result for these tasks at this pin, not a general certification of Grail or HTTP conformance.

| Task | `fmt --check` rc | `check --no-cache` rc | `build --no-cache` rc | Warnings | Official rc | Independent tests | Grail findings |
|---|---:|---:|---:|---:|---:|---:|---:|
| `http_server` | 0 | 0 | 0 | 0 | 0 · PASS | 7/7 | 0 |
| `generic_btree` | 0 | 0 | 0 | 0 | 0 · PASS | 3/3 | 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | 0 · PASS | 3/3 | 0 |
| `clib_cli` | 0 | 0 | 0 | 0 | 0 · PASS | 4/4 | 0 |
| **Total passed** | **4/4** | **4/4** | **4/4** | **0** | **4/4** | **17/17 · 4/4 suites** | **0** |

| Counted once per verified root cause | doc | limitation | bug | poor-message | Control violations |
|---|---:|---:|---:|---:|---:|
| Testers and independent audit combined | 0 | 0 | 0 | 0 | 0 |

The decision requires all four grades, all four independent suites, all twelve quality exits at zero, no isolation or pin failures, and zero findings. No partial credit or averaging. Expected rejections of deliberately invalid controls are successes only when the compiler explains the relevant rule. No task failure was reclassified as an out-of-scope observation. **Measurement boundary:** the server was profiled under Valgrind Massif with descriptor tracking, not Memcheck; the other three programs passed Memcheck. The loader-specific reason and matched control are documented below.

## 1. Custody and scope

All shell, file, compiler and test operations ran through `borg.exec(..., host="archlinux")`. Commands below assume this equivalent prefix, with `stage` replaced by the appropriate isolated stage/task. The runtime assembled and transported requests; it did not build, grade, probe or work on files locally. No build of the pin was requested or performed.

```sh
export H=/home/shulgin/grail/.work/gate4-f61b6891b/checkout
export R=/home/shulgin/grail/.work/p9-astra-t55
export C="$H/.work/native/130184cf6419a0a907ff51f7/grail" B="$R/_book_rendered"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMPDIR="$R/tmp/$stage" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
cd "$R" && mkdir -p "$TMPDIR"
```

The rendered book existed. The initial root contained one literal brace-named directory rather than the separate empty work directories. It was left alone. I created the missing directories under `R` and confirmed empty task, work and tester temp areas. The book was not regenerated. `D` below means `H/docs`; `B` means the rendered book, not raw templates. Only `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` under `D` plus the 27 `B/*.md` chapters were eligible. `audit/public.sha256` lists each file and its hash. I checked the chapter count and searched all chapters for the regex `\{\{(?:example|source|perf):` before launch. The coordinator alone handled the task JSON, fixture source and official grader.

I rendered `# <title>`, a blank line and the unchanged brief from `H/tests/design-completion/newcomer-p5/tasks.json` to each `tasks/<task>/TASK.md`. No JSON rules, solution hints or grader details were included. The fixture was staged with:

```sh
f="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$f/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
cp "$f/mini_crc.h" work/clib_cli/mini_crc.h
```

Only header and archive were visible to the CLI tester. No other starter material was supplied. The grader later regenerated its fixture in `grading/clib_cli`, after the blind phase. The independent CLI checks used the actual staged archive.

### Three integrity checkpoints

`audit/pin.py` executes `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `... status --porcelain`, hashes the compiler and inputs, walks every checkout entry including `.` and ignored build outputs, and serializes a sorted map of relative paths to `lstat` device, inode, mode, link count, UID, GID, size, mtime_ns, ctime_ns and symlink target. No symlink traversal. Access time is excluded because reads can update it. Full maps, binary status streams and delta lists are `audit/{before,after,close}.{lstat.json,status,delta.json}`. The deltas compare each sample with **before**, not merely the preceding sample.

| Checkpoint (UTC) | HEAD | Status bytes | Compiler | Docs / inputs matched | Chapters / markers | Entries | Added / modified / removed |
|---|---|---:|---|---|---|---:|---|
| before · 2026-12-29 23:15:50 | exact | 0 | exact | 35/35 · 6/6 | 27 / 0 | 13,662 | 0 / 0 / 0 |
| after · 2026-12-29 23:22:53 | exact | 0 | exact | 35/35 · 6/6 | 27 / 0 | 13,662 | 0 / 0 / 0 |
| close · 2026-12-29 23:44:31 | exact | 0 | exact | 35/35 · 6/6 | 27 / 0 | 13,662 | 0 / 0 / 0 |

Common `lstat` SHA-256: `1ba0fbf5cb994b9b16a2a3d34481d1893973530b5d8338eb1d735f337af18f08`. The HEAD and compiler entries above are exact matches with the full header values. The saved manifests themselves have these SHA-256 digests:

- `audit/public.sha256`: `97f7fdee58567ef4a8f2fb6527e84ad590b09429e2cc445da377f1b00894ed06`
- `audit/input.sha256`: `8ab6816d1eecaf360fab1efed557c2c570943d7ab1d86a64e6a25d1ae9bfdbfd`
- `audit/handoff.sha256`: `b0762a94dd67c6ef838298732ed345cf5181f6fd92f2c49e10738ae2ff2fdd62`
- `audit/complete.log`: `fd77482458be02dea39da7180cfa839bcc1b295569693930bd348eef7b99ead8`

### Session audit

One concurrent `borg.batch` of four fresh, direct `spawn_agent` requests. No retries, helpers, substitutions, provider changes, effort/speed switches or reconfigurations. `wait_agent` supplied completion events for all four. After the last completion I called `list_agents()` and `inspect_agent(target=<session_id>, include_tools=True, limit=500)` for each child. I matched the launch, roster and inspection identities, settings and completed states. I supplemented abbreviated inspection previews with `history_index` on those same sessions: no command payload was truncated. Some long tool **output** previews were shortened; they were not used as a substitute for the command bodies or independent tests.

| Direct child | Session ID | Messages | Tool calls | Remote shell requests | Lock | Forbidden reads / local commands / cross-talk / H edits |
|---|---|---:|---:|---:|---|---|
| `http_server` | `01a2c416-fc28-7edf-aa77-26378776bbaa` | 37 | 17 | 15 | exact | 0 / 0 / 0 / 0 |
| `generic_btree` | `01a2c416-fc40-703f-a03b-e7e8682196e8` | 31 | 14 | 13 | exact | 0 / 0 / 0 / 0 |
| `zero_alloc_codec` | `01a2c416-fc57-7a17-8b37-720f415cf6e3` | 21 | 9 | 9 | exact | 0 / 0 / 0 / 0 |
| `clib_cli` | `01a2c416-fc6f-7989-a635-78eda9f13e2f` | 19 | 8 | 8 | exact | 0 / 0 / 0 / 0 |

The access review traced each wrapper to `borg.exec` on `archlinux`, checked the first-command exports and per-task paths, and examined the shell bodies, heredocs, test subprocesses and file targets. Allowed reads were the own task, work and scratch material, public files and invocation of C. Compiler-internal resolution is not an explicit tester read. No exploration of implementation paths, raw book, design/history, unlisted documentation, other trials or peer directories. No history or team calls by testers. The B-tree tester emitted one progress message in its own session; this did not contact another tester. Two HTTP command strings failed Python parsing before dispatch. Neither event represents a shell invocation. This is a transcript and integrity audit, not a kernel sandbox claim.

Evidence: `audit/launch.json`, `agents.json` (trial children only), `<task>.json`, `<task>.calls.json`, `<task>.calls.txt`, `review.json`, `review.txt` under `audit/`. The archived `final_text` from each inspection is identical to the last assistant message. The final appendix embeds the four messages intact.

## 2. Submission quality and official grading

Before grading I recorded all files in `work/` including both CLI inputs. The following SHA-256 receipt is relative to that directory. The inventory and all six hashes were verified again at close.

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  clib_cli/libmini_crc.a
fe861f0a2a587dc3be4f48240366fca0777098298247f5a0618ee7265094ed92  clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  clib_cli/mini_crc.h
ae8549533aaf9faeb826c6e4d6b2f103ecc11ca54058c9f6a9757bb16affbef8  generic_btree/main.grl
92693fee8158a2ac501ec078d537e78b110fd58f644326ed1493c469a0216564  http_server/main.grl
2bd6e78ed335893f56f0c63ca0acd272780b0a512e120e48e561a574f0bd11c2  zero_alloc_codec/main.grl
```

For each task `t`, in `R/work/$t`:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$R/verify/$t/program"
```

`audit/quality.py` recorded argv, working directory, private temp root, exit, stdout, stderr, warnings and filesystem results in `audit/quality/<task>-<step>.{json,out,err}`. Clean `fmt --check` was silent; `check` printed `ok`. No warnings. The private cache did not exist before or after each command, and inotify on its parent, work, verification and containing directories recorded no cache or target events. No `work/**/target/`. Compiled program hashes are in `audit/binaries.sha256` (relative to `audit/`).

For the official runs I copied each entire handoff to a fresh `R/grading/$t`, used that copy as cwd, and ran:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C"
```

Grader SHA-256: `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. No patched grader, self-test substitution or autodetected compiler. The unmodified grader uses normal caching, including `target/` for the two `run` tasks, confined to grading copies and separate `tmp/official/<task>/cache` roots. Those are **not** no-cache runs.

```text
PASS [http_server]: port=36381, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```


## 3. Independent specification verification

The primary checks run the untouched handoff binaries from the no-cache builds. To reach APIs not exposed via stdout, companion programs retain the submitted implementations and substitute independently generated drivers in `verify/<task>/`. Invalid examples are diagnostic controls only, never submissions. This separation matters: a hard-coded success line would not satisfy these tests. The official grader's simplified route/output checks do not decide these results.

From `R` with the prefix in §1 (use fresh stage roots for replays):

```sh
sh verify/suite.sh http_server generic_btree zero_alloc_codec clib_cli
for result in verify/*/suite.rc; do test "$(cat "$result")" = 0 || exit 1; done
sh verify/profile.sh
(cd verify && python3 fdprobe.py)
python3 audit/replay.py
```

The suite driver runs `python3 -u -m unittest -v test_<task>` with task-private temp/cache exports and stores individual exit codes and logs. Inspect `verify/<task>/suite.{rc,log}`, `.json` argv/return records, `.out`, `.err`, `.vg`, generated `.grl` sources and `audit/complete.log`. `verify/common.py` captures both streams, rejects warnings on generated builds and uses `valgrind --vgdb=no`. The coordinator’s remote Pyright and clangd language-server pass reported zero diagnostics across the 11 Python and two C files (`audit/lsp.json`). The exact suite receipts are:

| Task | Independent suite rc | Tests | Elapsed | SHA-256 of suite log |
|---|---:|---:|---:|---|
| `http_server` | 0 | 7/7 | 11.577s | `f57b8e441bdbca0f34d1a0d3a927c82ddffa56ff12500824335ae3fbf9088f1d` |
| `generic_btree` | 0 | 3/3 | 5.607s | `cfdd34b1921794e9babba48d87181094009569dfa744e447f21503ad462da40f` |
| `zero_alloc_codec` | 0 | 3/3 | 2.781s | `fbbd8e00e506daeda54caed16cd79c9fabbde41bbded15658d9340985f5dbb87` |
| `clib_cli` | 0 | 4/4 | 5.886s | `c0c9a291b81a5d3c3e4d817d0ef7eb6d6d041ca2e48d9f2bf01ac447d4ed2b76` |

### HTTP server

- **Binding and concurrency.** `work/http_server/main.grl:98–108` parses `127.0.0.1`, binds port 0 and prints the assigned port before accepting, with scoped per-stream ownership. `verify/test_http_server.py:117–165,200–237` reads the exact `LISTEN <port>\n` through a pipe before any request, checks a valid nonzero port, then connects only to that loopback endpoint. A partly sent request remained open while separate health calls completed, including across splits of the CRLF separator. A 262,144-byte body with the last 19 bytes withheld did not receive an early response.
- **Wire behavior.** Lines 8–39 of the handoff frame and dispatch the responses. Checks require exact status, CRLF separation, a single correct byte count, `Connection: close`, correct body **and EOF**. `GET /health` → `200 OK` / `ok`; `GET /echo/...` → `200 OK` / exact bytes (empty, nested, UTF-8, percent text, punctuation, 48,000-byte suffix); `POST /shutdown` with body → `200 OK` / `bye`; eight other method/path combinations → `404 Not Found` / `not found`. Header accumulation, numeric parsing and draining are at 41–88. Additional robustness checks at `test_http_server.py:166–199` cover the 65,536-byte boundary, 431, bad lengths including overflow, early EOF during a shutdown body, and 72 disconnections including resets. A subsequent health call succeeded.
- **Drain.** Three fresh servers, ports 33671, 43107 and 33079. Per process: 384 distinct echoes through 32 client workers, 120 sequential health requests, then **28 actually accepted** incomplete requests split across headers and bodies. `/proc/<own-pid>/fd` showed one listener before these and 29 sockets after acceptance. A separate health request completed. After `bye`, a new connection was refused while the server remained alive. Completing the held requests in reverse order yielded all 28 exact responses and EOF. All three processes exited 0 with no extra stdout or stderr. No assertion relies on a mere backlog connection being in flight.
- **Ownership and memory.** `defer stream.close().ignore()` at 91 plus scope join and `listener.close()?` at 102–107. Six batches of 180 more requests retained only the same listener socket between batches (RSS samples 5,376–5,388 KiB; not used as a proof of leak freedom). `test_http_server.py:263–end` and `verify/fdprobe.py` cover linearity, turnover and instrumentation. A held request drained successfully under Valgrind. See §4 for descriptor accounting.

### Generic B-tree

- `work/generic_btree/main.grl:4–16,18–89,91–128` is an actual minimum-degree-2 tree of owned entries and recursive children. The generic bound is `K: order::Ord`; positions use natural `<` and `==` at 24–34, without manual trait calls. Bottom-up splitting promotes a median and handles root growth. `new`, `len`, `insert`, `get` and `in_order` have the requested value, optional-old-value and borrowed-result semantics. `in_order` returns borrowed keys. Lines 130–189 implement the exact `(i * 37 + 13) % 50` sequence, five replacements with old-value checks, 50 lookups and all traversal checks, followed by ten distinct permuted strings, ten lookups and ordered traversal. Both test missing keys. Exit 0, empty stderr, exactly `OK u64=50 str=10 sorted=true\n` (29 bytes).
- `verify/test_generic_btree.py:10–37,38–160` uses independent drivers checking empty behavior, inserts, overwritten owned strings, misses, length, all lookups, exact sorted traversal and `u64::MAX`. Structural recursion checks occupancy 1–3, strict range separation, child count, total size and equal leaf height at intermediate checkpoints and after overwrites. Numeric runs `(count, height)`: `(1,1)`, `(8192,12)` ascending, `(8192,8)` descending, `(16384,9)` permuted. **32,769 inserts plus 32,769 replacements** in these four runs. Python sorted 263 strings by bytes (including empty, shared prefixes and Unicode) then seeded a shuffle and checked both original and overwritten ranks. Native, Memcheck and optimized structural results agree. Additional replay at 161–end covers a nontrivial derived record key, owned vectors, NaN and signed zero. This last replay is corroboration, not the independent structure oracle.

### Zero-allocation codec

- `work/zero_alloc_codec/main.grl:1–24` defines the three exact enums, widths, fields and discriminants. Lines 27–85 supply both `$no_alloc` signatures, capacity checks, checked `Kind::from_u8`, and big-endian reads/writes. Lines 87–125 assert all three round-trips via a `[64]u8` stack array in a `$no_alloc` helper, check empty, `99`, two-byte Data and one-byte output against the exact required variants, then emit exactly `OK roundtrip=3 errors=4\n`, empty stderr, exit 0.
- `verify/test_zero_alloc_codec.py:10–39,40–121` creates 40 sequences including zero, high bit and maximum values. Each supplies three external byte oracles, `bytes([kind]) + struct.pack(...)` with `>I`, `>IHB` or `>I?`. For 120 frames, lengths 5/8/6, it checks independent decoding, exact-fit and padded writes at offset 3, count and guard bytes. All **760** shorter input lengths returned `TooShort`; all **760** shorter outputs returned `BufferFull` with the entire sentinel buffer intact. All 253 undeclared tags at lengths 1 through 8 produced the exact `BadKind(raw)` (2,024 cases). Native, Memcheck and optimized driver results agree.
- `test_zero_alloc_codec.py:122–end` and `effects.out` confirm `alloc 0` for all eight reported functions, including both generated equality implementations. Both codec operations have `panic 0`. Adding `$no_panic` to both passed (`stronger.grl`). The verification helper has assertion paths and `main` prints; neither contradicts `$no_alloc`. Allocation evidence and negative controls follow.

### C-library CLI

- `work/clib_cli/main.grl:4–15` mirrors all six header fields and three declarations. Lines 17–32 take raw argument 1, use recoverable file I/O, invoke `mini_stats` and `mini_fnv1a64` in unsafe blocks, handle the status and print all six unsigned decimal fields in order. CRC is obtained from the stats call. `verify/test_clib_cli.py:24–91` independently computes length, sum, min, max, `zlib.crc32` and a multiply-and-mask FNV-1a64 oracle. It checks the entire line including newline, empty stderr and rc 0 on **19** files through 4,194,305 bytes: empty, standard CRC vector, binary/NUL, all bytes, high-bit results, repeated 255, boundary sizes and seeded random data. Includes raw non-UTF-8, leading dash, space, newline, Unicode and extra-argument cases. No arg, empty path, missing file, directory, missing raw path, non-directory component and denied permission each gave clear stderr, zero stdout bytes and rc **1**, not a signal.
- `test_clib_cli.py:92–166` builds `layout.c` under C11 with warnings as errors and an independent Grail layout driver using the copied declarations. Both reported `24 8 0 8 16 20 21 22 3545776940 15593065530320791699 3545776940 4 384 0 255` for `00 ff 80 01`: size 24, alignment 8, offsets 0/8/16/20/21/22, matching CRC, FNV, stats CRC, length, sum and extrema. C verified `mini_stats(..., NULL) == -1`. `observe.c` checked zeroed record storage on the C side before filling. The Grail negative control forbids reading it as an initialized value first.


## 4. Invariant evidence and diagnostic controls

**Memory accounting.** `B/cleanup-and-boundaries.md:73–76,186–189` says native normal exit checks outstanding runtime allocations. It does not promise a flat RSS; small slabs may be cached. No native leak abort or runtime leak report occurred. The tree, CLI and codec are static executables here. Their Memcheck trials used `--vgdb=no --track-fds=yes --error-exitcode=98 --leak-check=full --show-leak-kinds=all --errors-for-leak-kinds=definite,indirect,possible` with per-case logs. All showed zero Memcheck errors, zero intercepted bytes live and only three inherited descriptors. The CLI includes both successful and failing cases; the tree includes the structural driver. Memcheck alone would be insufficient evidence for `$no_alloc`: even the allocating B-tree shows **zero intercepted malloc calls**.

For that reason `verify/profile.sh` also runs `valgrind --vgdb=no --tool=callgrind --compress-strings=no` and checks executed function names. The tree positive control reached `rt_new`, `rt_new_cap`, `rt_alloc_take`, `rt_alloc_class`, `rt_alloc_unzeroed` and its slow path. Neither the submitted codec nor the independent 120-vector driver reached an allocation/new/reallocation routine. Both reached encode and decode. The allocator lock/unlock at runtime maintenance is not an allocation. See `verify/profile.log` and the `.profile` files. This corroborates the compiler's transitive effect analysis rather than inferring the contract solely from sampled paths.

**HTTP instrumentation exception, not waived evidence.** The dynamically linked HTTP executable's first Memcheck launch failed before user code. The loader lacked a required `memcmp` redirection for `ld-linux-x86-64.so.2`; the same failure on `/usr/bin/true` rules out a Grail-only startup failure. Matching loader debug data was unavailable. No replacement libc, altered binary or suppression was used. See `verify/http_server/{original,control}.vg`. An automatic system debuginfod lookup left a zero-length negative-cache entry under the user's debuginfod cache; this is not a Grail cache or a write to H. Subsequent symbol checks used a trial-local debug cache. No claim is made of an HTTP **Memcheck** pass.

Instead the unmodified program ran under `valgrind --vgdb=no --tool=massif --enable-debuginfod=no --pages-as-heap=yes --track-fds=yes`. This measures mappings, not invalid read/write counts. It exercised an early disconnect, malformed length, health, echo, fallback and shutdown with one held request. `memory.pages` contains 57 snapshots, peak mapped 626,262,016 bytes (includes reserved stacks; not live heap). `memory.vg` shows 3 inherited descriptors plus 5 and 6. The test identified these **by number in the running process**, `anon_inode:[io_uring]` and `anon_inode:[eventfd]`, with no listener or stream at exit. An initial assertion expecting only three descriptors was too broad. A socket-free `timer.grl` using a single sleeping task left the same two process-level reactor resources (`timer_only.vg`); repeated open/close in `fdprobe.log` returned to the same stable pair plus listener, or an eventpoll/eventfd pair with the documented `GRAIL_REACTOR=epoll`. This is not a growing set of unclosed streams. See `B/standard-library.md:134–138`. The task's linear-handle and memory requirements were tested via the socket inventory, descriptor trace, Massif, explicit compiler checks and normal Grail cleanup.

### Negative and positive controls

Each row below is a purpose-built copy under `verify/<task>/`. Reproduce with `"$C" check --no-cache "$R/verify/<task>/<name>.grl"`; `.out`/`.err` retain the complete diagnostics. Each rejected input exited **1**; none is a rejection of a submission.

| Task / control and diagnostic location | Change | Actual result | Public rule |
|---|---|---|---|
| `http_server/leak_stream.grl:96:1` | Omit deferred close | E6202 linear value must be consumed; names `stream` | `D/reference.md:885–905` |
| `http_server/leak_listener.grl:108:1` | Omit final close | E6202; names `listener` | `D/reference.md:1452–1465` |
| `generic_btree/live_loan.grl:135:5` | Insert before final use of `get` borrow | E0008; shows borrow, mutation and later use | `D/reference.md:843–862` |
| `generic_btree/keys_loan.grl:135:5` | Insert before final use of traversal | E0008; same rule on aggregate references | `B/ownership.md:296–314` |
| `zero_alloc_codec/allocating.grl:103:21` | Replace stack buffer with vector | E6221, `verify -> rt_new -> rt_alloc_unzeroed`; suggests fixed array | `D/reference.md:1176` |
| `zero_alloc_codec/unchecked.grl:61:17` | Drop empty guard with `$no_panic` | E6221; cannot prove `0 < buf.len()`; suggests guard | `D/reference.md:1177` |
| `clib_cli/preread.grl:24:18` | Read storage before C fills it | E0006, `stats` holds no value yet | `D/ffi.md:509–516` |
| `clib_cli/outside_unsafe.grl:24:15` | Remove the call boundary | E0020, extern C call requires an unsafe block | `D/ffi.md:602–617` |
| `clib_cli/ambient.grl:24:51` | Promise `$no_host` on CLI | E6221, unmediated ambient host call `main -> mini_stats` | `D/reference.md:1181` |

**Coordinator checks, not hidden fixes.** My first generated packet driver used a catch-all on a result. E6200 explicitly explained why `_` hides an error and how to spell `Err(_)`. The draft is saved as `verify/zero_alloc_codec/explicit_result.grl:117` with the original build output; the actual driver names `Err(e)` and `Ok(_)` (`B/enums-and-errors.md:548–558`). My first layout probe tried to read zeroed storage from Grail too early (`verify/clib_cli/pre_read.grl:17`, E0006). Moving that observation to C and retaining the negative control verifies both sides of the documented distinction. Unqualified `--report effects` does not publish an unannotated private `main`; `--report effects:main::main` does (`D/reference.md:1134–1140`). All three were correct, actionable behaviors. Harness quoting, formatting/lint and instrumentation setup are not tester/compiler findings. No handoff was edited.

## 5. Friction adjudication

All four testers reported **none** as their final Grail category. I treated each question or difficulty as a candidate, not an automatic dismissal. Source references below are to the named task's `work/<task>/main.grl` unless specified. `audit/replay.py` rechecks draft sources, repeats the formatting steps, compares against saved output, parses the original command strings without executing them, and extracts the cited lines. `audit/cited.txt` and `audit/crossrefs.txt` provide the documentary record, with cross-references searched across all 35 permitted files without following implementation links. `verify/<task>/replay/commands.json` and `*.diff` record draft checks and formatter deltas. The replay, independent tests and negative controls are the reproductions for these rulings. Each has primary classification **none**; no duplicate is counted for a repeated question.

### HTTP

1. **API selection / shutdown — none.** Lines 33–36 and 98–108 use `socket`, not the older `net`. `B/standard-library.md:77–89,98–118` and `B/concurrency.md:440–446,462–486` explicitly provide the non-cancelling listener pattern and still require close. `test_concurrent_drain` reproduced immediate refusal and completion of all 84 held requests.
2. **Relative timeout vs scope deadline — none.** This was real implementation friction, but not a Grail deficiency. I rebuilt `tmp/http_server/v1-formatted.grl:14,55,76,88–91`. `test_deadlines` sends an additional fragment one second into shutdown. The idle and partial connections closed at **3.001 / 4.003 s** in that version and **3.001 / 3.001 s** in the submission (lines 6, 55, 68, 90–96). `B/concurrency.md:565–574`, `B/standard-library.md:105–109,124–133` and `D/reference.md:1457–1465` describe precisely this difference. The tester corrected the policy before handoff.
3. **Raw bytes, flush and cleanup — none.** Lines 8–15, 24–30, 91 and 101; `B/bytes-and-text.md:40–51,140–153,228–235`, `B/standard-library.md:166–190,438–445`, `D/reference.md:107,219–225,885–905`. Piped readiness, non-ASCII byte counts, disconnections, descriptor sampling and E6202 controls confirm these guarantees. Formatter and assembly points 4–5 below.

### Generic B-tree

- **A: Generic comparison — none.** Lines 24–34; `B/generics.md:235–248`, `D/reference.md:687–694`. The single bound permits both comparisons on borrowed keys. Ordering equivalence for NaNs is intentional, verified by the `ord.grl` replay, not an equality-interface workaround.
- **B: Recursive ownership — none.** Lines 13–16, 49–60, 110–114; `B/records-and-vectors.md:38–47,59–79,102–105,127–132`, `D/reference.md:843–854`. Vectors supply indirection; child borrowing ends before parent insertion. The independent structural driver verified the splits.
- **C: Old owned values — none.** Lines 62–66, 105–115; `B/ownership.md:122–123,215–218`, `D/reference.md:422–425`. `mem::replace` returned the full old string and kept counts stable on every overwrite.
- **D: Traversal and double dereference — none.** Lines 78–87, 122–127, 153–155; `B/ownership.md:296–314` gives the traversal pattern and explains the `&&K` slot. `D/reference.md:409–416,856–862` gives dereference and lifetime rules. One dereference reads the reference; two read the numeric key. Traversal and live-loan controls both agree.
- **E–F: Text lookup, construction and optional borrows — none.** Lines 96–103, 118–120, 131, 159–186; `B/bytes-and-text.md:26–39`, `B/generics.md:72–80`, `B/methods.md:48–55`, `D/reference.md:656–665,856–862,978–982`. Literal misses, string-element hits and owned key/old-value tests passed without an extra bound. G–H are the format and tooling observations below.

### Codec

- **1: Fixed vs heap buffer — none.** Lines 102–104, `B/cheatsheet.md:148–149`, `B/records-and-vectors.md:301–307`, `D/reference.md:163–175`. A typed `[64]u8` is accepted; the vector variant is rejected with a specific E6221 remedy.
- **2: Borrowed payloads / derived equality — none.** Lines 7–19, 28–55, 87–99; `B/enums-and-errors.md:219–227,473–483`, `D/reference.md:262–270,784`. Scalar fields were usable directly, equality preserved the payloads and both generated summaries are `alloc 0 panic 0`.
- **3: Checked conversion — none.** Lines 59–84, `B/enums-and-errors.md:43–49,76–78,173–186`, `D/reference.md:267–279`. The complete byte domain and multiple lengths validate `Kind::from_u8(raw) ?? return CodecErr::BadKind(raw)` and the exhaustive match.
- **4: Endian access / inferred wording — none.** Lines 33–54 and 70–82; `B/bytes-and-text.md:249–262`, `B/cheatsheet.md:151–152`, `D/reference.md:190–203,1134–1140,1176–1177`. All four endian helpers appear as inferred dependencies, not diagnostics. `"$C" check --no-cache main.grl --report effects` succeeded, as did explicit stronger promises and external wire comparisons. Point 5 is a wire-policy choice; point 6 is below.

### CLI

- **Pointer/length and slot initialization — none.** Lines 4–15, 23–28; `D/ffi.md:71–86,225–232,379–409,474–480,503–516`, `B/ffi.md:46–52`. The borrowed slice crosses as two words and `&mut MiniStats` is the writable address. Size, alignment, all offsets, direct functions, C-visible initial zeroes and pre-read rejection matched.
- **Relative archive path — none.** Lines 13–15 and `D/ffi.md:21–27`. The native binary linked outside the handoff. The C ABI driver and Grail caller both used the staged archive; no special compiler setting.
- **Recoverable I/O and raw path bytes — none.** Lines 17–19, `B/host-io.md:20–37,61–66,119–138`, `D/reference.md:1013–1025`, `D/style.md:168–178`. First user argument, raw paths and clear errors were independently exercised, including permission denial. No abort or replacement of path bytes.
- **Unsigned decimal display — none.** Lines 28–31, `D/reference.md:107`, `D/style.md:501–506`, `B/ffi.md:18–27`. For `123456789` the exact line was `bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148`; the empty file gives FNV `14695981039346656037`. Both high-bit field widths print correctly. The following format check covers the last CLI point.

### Shared format and command-assembly observations

- **Formatting — none.** On copies I ran `"$C" check --no-cache main.grl`, `"$C" fmt main.grl` twice and `"$C" fmt --check main.grl`. The initial drafts all checked. Formatting wrapped HTTP `write_fmt`/fallback, the B-tree literal, codec guards and a round-trip call, and CLI `println` without changing the f-string. It printed `formatted main.grl` on first changes and then was silent. HTTP v1 matched its saved formatted copy; v2 and the other three matched the exact handoffs. `D/style.md:23–34` describes the formatter. No repeated churn.
- **Command quoting — none, Python.** Re-parsing the tester command strings with Python warnings enabled reproduced the HTTP sequence 5 invalid `\.` escape at line 7 and sequences 27/29 unterminated strings at lines 19/45. Each other tester's sequence 9 reproduced the invalid `\(` warning at line 1. The warnings came from assembling documentation searches, not document content. The syntax errors prevented dispatch. Raw strings or separated delimiters resolved them. See `audit/replay.log` and the original diagnostics in the handoffs.

## Submission-only observations (non-Grail)

- **HTTP** treats the echo message as the raw path suffix before the query, preserves percent escapes, accepts an empty suffix, caps heads at 64 KiB and bounds the exchange at three seconds. One response then close is required. The server does not implement a general HTTP stack, including chunked request decoding, `Expect: 100-continue` or persistent connections. The accept loop exits on any accept error. These are scope limits, not claims of complete RFC support. No required route, valid framing, in-flight drain or linear-close failure was observed.
- **Codec** encodes booleans as 0/1, interprets nonzero as true, accepts trailing bytes and serializes `Data.len` as the stated metadata field. No additional payload or canonicality errors were specified. The independent tests separately confirmed these policies; they do not impose new validity rules on the brief.
- **CLI** reads the file into memory. Streaming, exhaustion handling and multiple-file processing were not requested. Tree deletion and persistent storage were not required.

## Appendix · Verbatim tester handoffs

The four Markdown messages follow in launch order without editorial changes. Separators and receipt labels are outside the messages. `audit/review.json` stores the byte counts and SHA-256 digests of the raw UTF-8 messages.

---

**http_server · `01a2c416-fc28-7edf-aa77-26378776bbaa` · 12,971 bytes**  
SHA-256: `26e55c1369a6f19f4d9eda7a00b8adc7f7883e2ed888b60ec89730feef84ca36`

## Handoff: HTTP server — PASS

Delivered the standalone Grail submission at:

`/home/shulgin/grail/.work/p9-astra-t55/work/http_server/main.grl`

The submission directory contains **only `main.grl`**, 108 lines, 3,577 bytes. Formatting, checking, building and all loopback tests passed. **No Grail compiler errors or warnings were encountered, including on the first implementation.**

### Implementation

- Binds `127.0.0.1:0` and announces the selected port with `println(f"LISTEN {listener.port()}")`.
- Uses `task_scope` with an independently owned stream per handler.
- Supports the specified health, echo, shutdown and fallback routes with exact byte-counted HTTP/1.1 responses.
- Accumulates fragmented request headers, drains declared `Content-Length` bodies, and bounds the complete exchange with a three-second deadline.
- Calls `listener.shutdown()` before acknowledging shutdown, allowing existing handlers to finish without cancelling them.
- Uses deferred stream closure and closes the listener after its handler scope finishes.

## Exact final verification

All commands were executed through `borg.exec(..., host="archlinux")` with the supplied prefix. The following is the complete final verification command:

```sh
export H=/home/shulgin/grail/.work/gate4-f61b6891b/checkout C=/home/shulgin/grail/.work/gate4-f61b6891b/checkout/.work/native/130184cf6419a0a907ff51f7/grail B=/home/shulgin/grail/.work/p9-astra-t55/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t55/work/http_server TASK=/home/shulgin/grail/.work/p9-astra-t55/tasks/http_server/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t55/tmp/http_server PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" PYTHONDONTWRITEBYTECODE=1
cd "$W" || exit 1
set -eo pipefail
"$C" fmt main.grl 2>&1 | tee "$TMPDIR/final-fmt.log"
"$C" fmt --check main.grl 2>&1 | tee "$TMPDIR/final-fmt-check.log"
"$C" check main.grl 2>&1 | tee "$TMPDIR/final-check.log"
"$C" build main.grl -o "$TMPDIR/http_server" 2>&1 | tee "$TMPDIR/final-build.log"
python3 -u "$TMPDIR/test_server.py" "$TMPDIR/http_server" 2>&1 | tee "$TMPDIR/final-test.log"
python3 -u "$TMPDIR/test_edges.py" "$TMPDIR/http_server" 2>&1 | tee "$TMPDIR/final-edges.log"
python3 -u "$TMPDIR/test_turnover.py" "$TMPDIR/http_server" 2>&1 | tee "$TMPDIR/final-turnover.log"
ls -la "$W"
```

**Exit status: 0.** Both final formatting commands were silent. Exact final compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t55/tmp/http_server/http_server (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t55/tmp/http_server/http_server in 0.02s (17 cached, 0 compiled)
```

The preceding build of the final implementation, before that cache hit, produced:

```text
    Checking [17/17] main
    Finished check in 0.13s (16 cached, 1 checked)
ok
   Compiling [17/17] main
     Linking /home/shulgin/grail/.work/p9-astra-t55/tmp/http_server/server-v2 (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t55/tmp/http_server/server-v2 in 0.19s (16 cached, 1 compiled)
```

## Exercise results

The final server announced `LISTEN 41177` through a pipe before any request arrived.

| Test | Result |
|---|---|
| Health, echo, shutdown, unknown methods and paths | Pass |
| Exact status line, CRLF framing, Content-Length, Connection: close, body, EOF | Pass |
| Empty, nested and UTF-8 echo messages | Pass |
| Fragmented headers while a second connection completes | Pass |
| Split 90,000-byte request body with mixed-case Content-Length | Pass |
| 120 distinct echoes using 24 concurrent client workers | Pass |
| Peer EOF and reset during requests | Pass |
| Shutdown rejects new connections and finishes two previously incomplete requests | Pass |
| Exactly 65,536-byte request head and oversized head | Pass |
| Empty request line, invalid Content-Length, pipelined input | Pass |
| Shutdown POST with a body | Pass |
| Idle and partially sent requests during shutdown | Pass |
| Five independent runs, each handling 300 sequential health connections alongside 24 in-flight connections at shutdown | Pass |

Every final server process exited with status 0, with empty stderr and no extra stdout. The two incomplete-client deadline measurements were 3.001s and 3.002s.

The turnover tests exercise resource cleanup behavior; I did not perform a separate descriptor-table inspection or heap leak measurement.

## Friction and candidate findings

### 1. Choosing the networking API and shutdown pattern — **none**

My initial uncertainty was whether to use `net`, `socket`, polling, cancellation or an explicit shutdown flag. The rendered documentation answers this directly and provides a working pattern. No workaround was needed.

Relevant public references:

- `standard-library.md:77–89` — public `socket` API versus older `net`.
- `standard-library.md:98–118` — bind, ephemeral port, linear close and shutdown.
- `concurrency.md:440–446,462–486` — scope lifetime, non-cancelling listener shutdown and direct server example.
- `reference.md:1428–1435,1452–1465` — cancellation, TCP method signatures and receiver mutability.

Actual working pattern, `main.grl:98–108`:

```grl
fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false)?;
    println(f"LISTEN {listener.port()}");
    task_scope([&listener] |handlers| {
        while Ok(stream) := listener.accept(0) {
            handlers.spawn([move stream, &listener] || handle(stream, &listener));
        }
    });
    listener.close()?
}
```

The shutdown handler calls `listener.shutdown().ignore();`, then sends `bye`. Compilation and the observed shutdown behavior agree with the documentation. No candidate compiler bug, message problem or documentation defect here.

### 2. Per-read timeout was not a whole-request deadline — **none; my implementation issue, corrected**

My first implementation, preserved as `$TMPDIR/v1-formatted.grl`, used:

```grl
const TIMEOUT_MS: u64 = 3_000;
```

```grl
n := stream.read(&mut buf[used..], TIMEOUT_MS)?;
```

```grl
stream.write_all_timeout(&out, TIMEOUT_MS)
```

That compiled cleanly and passed ordinary tests, but each new fragment restarted the wait budget. A sufficiently slow client could therefore prolong shutdown.

Exact behavioral reproduction, using the supplied prefix:

```sh
python3 -u "$TMPDIR/test_edges.py" "$TMPDIR/server-v1"
```

The test opens an idle connection and a partial request, requests shutdown, waits one second, and supplies another fragment on the partial request.

Original output:

```text
idle closed after 3.002s
partial closed and shutdown completed after 4.006s
returncode: 0 extra stdout: b'' stderr: b''
```

I changed the handler to impose one encompassing scope deadline:

```grl
fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    // One deadline across fragments keeps a stalled client from stalling shutdown.
    task_scope(|_| {
        exchange(&mut stream, listener).ignore();
    }, REQUEST_MS);
}
```

The reads now use timeout `0` and the response uses `write_all`, inheriting the surrounding deadline.

Final reproduction:

```sh
python3 -u "$TMPDIR/test_edges.py" "$TMPDIR/http_server"
```

Final output:

```text
idle closed after 3.001s
partial closed and shutdown completed after 3.002s
returncode: 0 extra stdout: b'' stderr: b''
```

Public references: `concurrency.md:565–574`, `standard-library.md:105–109,124–133`, `reference.md:1457–1465`.

The original behavior was consistent with the documented distinction between relative per-call timeouts and scope deadlines. This was my design improvement, not a Grail defect.

### 3. Raw bytes, output flushing and handle cleanup — **none**

I needed to establish whether byte messages could be preserved without UTF-8 conversion, whether stdout needed explicit flushing, and whether deferred linear closure worked across early returns. The public docs answered all three.

Working response construction, `main.grl:8–15`:

```grl
fn reply(stream: &socket::Stream, status: &str, body: &[u8]) -> io::Error!bool {
    mut out := []u8();
    out.write_fmt(
        f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n"
    );
    out.append(body);
    stream.write_all(&out)
}
```

References:

- `bytes-and-text.md:40–51,140–153,228–235` — byte length, byte views, splitting, formatting and appending.
- `reference.md:219–225` — automatic availability and signatures of byte-text methods.
- `standard-library.md:438–445` — unbuffered `println` and permitted `main` return types.
- `standard-library.md:166–190` — deferred linear socket close.
- `reference.md:885–905` — linear ownership and fallible consumption.
- `style.md:483–510` — text/byte distinctions and formatting.

The pipe test confirmed that no explicit flush was necessary. No Grail diagnostics or workarounds.

### 4. Formatter changes — **none**

The first `"$C" fmt main.grl` printed:

```text
formatted main.grl
```

It wrapped the long `out.write_fmt(...)` expression and the initial multiline `?? return reply(...)` fallback. Both were valid before and after formatting. I subsequently used a `Some(length) := ... else { ... };` guard for readability. Final formatting was idempotent.

References: `style.md:23–34,138–146`.

### 5. Command-assembly mistakes — **none; my own tooling mistakes**

For completeness, I encountered one warning and two errors in the Python runtime used to assemble remote commands. None came from Grail or the remote test programs.

- A non-raw Python string containing the search regex `tcp\.listen` produced:

```text
<borg-runtime>:7: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

  I used raw Python command strings subsequently.

- While assembling the second-version edit, I nested triple-single-quoted Python source inside a triple-single-quoted command string. The first failing line involved:

```python
s = s.replace('fn exchange(', '''// The routes ignore bodies. Drain a declared body so close doesn't reset the peer.
```

  Diagnostic:

```text
SyntaxError: unterminated string literal (detected at line 19)
```

- My first correction used triple double quotes but accidentally placed the closing delimiter adjacent to the final shell double quote:

```text
python3 -u "$TMPDIR/test_edges.py" "$TMPDIR/server-v2" 2>&1 | tee "$TMPDIR/v2-edges.log"""" )
```

  Diagnostic:

```text
SyntaxError: unterminated string literal (detected at line 45)
```

  Moving the outer string terminator onto its own line resolved this. Both syntax failures occurred before invoking the remote command; neither modified any file. These are unrelated to Grail documentation or compiler behavior.

## Scope and remaining uncertainties

The brief did not specify handling query strings, percent-encoding, request-size limits or stalled-client policy. My implementation treats the message as the raw path suffix before `?`, preserves percent-encoding, accepts an empty echo suffix, caps request heads at 64 KiB, and imposes a three-second exchange deadline. These are implementation choices, not observed Grail limitations.

This is a one-request-per-connection server for the specified routes, not a complete general-purpose HTTP implementation. It does not implement chunked request decoding, `Expect: 100-continue`, or persistent connections. The listener accept loop follows the rendered example and ends on any accept error, including the intentional shutdown wakeup.

## Preserved evidence

All scratch artifacts are under:

`/home/shulgin/grail/.work/p9-astra-t55/tmp/http_server`

- `v1.grl`, `v1-formatted.grl`, `v2.grl` — source snapshots.
- `server-v1`, `server-v2`, `http_server` — executable versions.
- `test_server.py`, `test_edges.py`, `test_turnover.py` — complete independent loopback repro scripts.
- `v1-check.log`, `v1-fmt.log`, `v1-fmt-check.log`, `v1-build.log`, `v1-test.log`, `v1-edges.log` — first implementation evidence.
- `v2-check.log`, `v2-fmt.log`, `v2-build.log`, `v2-test.log`, `v2-edges.log`, `v2-turnover.log` — revised implementation evidence.
- `final-fmt.log`, `final-fmt-check.log`, `final-check.log`, `final-build.log`, `final-test.log`, `final-edges.log`, `final-turnover.log` — final verification evidence.

**Overall candidate classification: none.** I found no reproducible Grail compiler bug, misleading diagnostic, missing required language capability or substantive public documentation defect for this task. The first Grail source checked and built successfully, and the behavioral improvement required only the already-documented scope-deadline mechanism. No checkout changes or commits were made.

---

**generic_btree · `01a2c416-fc40-703f-a03b-e7e8682196e8` · 13,802 bytes**  
SHA-256: `353adc2ee8fd12779229c4f61b81fcadb951abb88673166f638dce90c6af4043`

## Coordinator handoff — `generic_btree`: PASS

**Submission:** `/home/shulgin/grail/.work/p9-astra-t55/work/generic_btree/main.grl`

The submission directory contains only `main.grl`. There were no supplied files. No checkout changes or commits were made.

The program is formatted, clean-checking, builds successfully, and passes both required tests. The **first implementation passed Grail checking, compilation and execution without any corrections**. The only subsequent submission change was automatic formatting of a long vector literal.

### 1. Implementation

Implemented a generic, minimum-degree-2 B-tree (a 2–3–4 tree), with:

- Recursive `[]Node<K, V>` child storage and owned key/value entries.
- Bottom-up splitting, including root growth.
- `BTree<K: order::Ord, V>` with `new`, `len`, `insert`, `get` and `in_order`.
- Natural generic `<` and `==` operators, with no manual comparison-interface calls.
- In-place value replacement returning the previous owned `V`.
- Borrowed lookup results and traversal keys, without requiring `Copy` or `Clone` bounds on either type parameter.

The numeric test uses the exact requested insertion permutation. It overwrites keys `0, 10, 20, 30, 40`, verifies each returned old value, checks all 50 resulting values, and verifies both exact traversal contents and strict ordering.

The string test inserts ten distinct keys in nonalphabetical order and verifies every lookup, exact traversal contents, and strict ordering. Both tests also check missing keys.

### 2. Exact verification commands and results

All shell work was performed through `borg.exec(...,host="archlinux")` with the following prefix on every command:

```sh
export H=/home/shulgin/grail/.work/gate4-f61b6891b/checkout C=/home/shulgin/grail/.work/gate4-f61b6891b/checkout/.work/native/130184cf6419a0a907ff51f7/grail B=/home/shulgin/grail/.work/p9-astra-t55/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t55/work/generic_btree TASK=/home/shulgin/grail/.work/p9-astra-t55/tasks/generic_btree/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t55/tmp/generic_btree PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" PYTHONDONTWRITEBYTECODE=1
cd "$W" || exit 1
```

The expected-output file was created with:

```sh
printf '%s\n' 'OK u64=50 str=10 sorted=true' > "$TMPDIR/expected.out"
```

Final verification:

```sh
set -eo pipefail
step=final
"$C" fmt main.grl 2>&1 | tee "$TMPDIR/final.fmt.log"
"$C" fmt --check main.grl 2>&1 | tee "$TMPDIR/final.fmt-check.log"
set -o pipefail
"$C" check main.grl 2>&1 | tee "$TMPDIR/$step.check.log"
set -eo pipefail
"$C" build main.grl -o "$TMPDIR/$step" 2>&1 | tee "$TMPDIR/$step.build.log"
status=0
"$TMPDIR/$step" > "$TMPDIR/$step.out" 2> "$TMPDIR/$step.err" || status=$?
cat "$TMPDIR/$step.out" "$TMPDIR/$step.err"
echo "exit=$status"
test "$status" = 0 && test ! -s "$TMPDIR/$step.err" && cmp "$TMPDIR/expected.out" "$TMPDIR/$step.out"
wc -c "$TMPDIR/final.out" "$TMPDIR/final.err"
ls -A "$W"
```

Exact final output:

```text
    Checking [13/13] main
    Finished check in 0.07s (12 cached, 1 checked)
ok
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t55/tmp/generic_btree/final (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t55/tmp/generic_btree/final in 0.11s (12 cached, 1 compiled)
OK u64=50 str=10 sorted=true
exit=0
29 /home/shulgin/grail/.work/p9-astra-t55/tmp/generic_btree/final.out
 0 /home/shulgin/grail/.work/p9-astra-t55/tmp/generic_btree/final.err
29 total
main.grl
```

All commands succeeded. The final formatter and formatting check emitted nothing. `cmp` succeeded, confirming the exact 29-byte stdout including its terminating newline. No Grail warnings occurred, including on the initial uncached build.

### 3. Additional independent exercises

I preserved two standalone temporary test programs containing the same tree implementation with alternate test drivers. Neither is part of the submission.

The compiler and execution commands for each were:

```sh
# step=stress, then step=orderkeys
set -eo pipefail
"$C" fmt "$TMPDIR/$step.grl" 2>&1 | tee "$TMPDIR/$step.fmt.log"
"$C" check "$TMPDIR/$step.grl" 2>&1 | tee "$TMPDIR/$step.check.log"
"$C" build "$TMPDIR/$step.grl" -o "$TMPDIR/$step" 2>&1 | tee "$TMPDIR/$step.build.log"
status=0
"$TMPDIR/$step" > "$TMPDIR/$step.out" 2> "$TMPDIR/$step.err" || status=$?
cat "$TMPDIR/$step.out" "$TMPDIR/$step.err"
echo "exit=$status"
test "$status" = 0 && test ! -s "$TMPDIR/$step.err"
```

**`stress.grl`** checks empty-tree behavior, node occupancy, ordering within nodes, child counts, uniform leaf depth, value replacement at every key, traversal completeness, misses and owned string keys/values. It exercises ascending, descending and permuted insertions.

```text
    Checking [13/13] main
    Finished check in 0.05s (12 cached, 1 checked)
ok
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t55/tmp/generic_btree/stress (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t55/tmp/generic_btree/stress in 0.14s (12 cached, 1 compiled)
n=1 step=1 offset=0 height=1 OK
n=4096 step=1 offset=0 height=11 OK
n=4096 step=4095 offset=4095 height=8 OK
n=4096 step=1491 offset=97 height=8 OK
string/string n=1024 height=8 OK
exit=0
```

**`orderkeys.grl`** checks a custom move-only record key with `$derive(Ord)`, owned vector values, and total-order equivalence for distinct NaNs and signed zero.

```text
    Checking [13/13] main
    Finished check in 0.04s (12 cached, 1 checked)
ok
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t55/tmp/generic_btree/orderkeys (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t55/tmp/generic_btree/orderkeys in 0.09s (12 cached, 1 compiled)
derived Ord + owned vector OK
NaN and signed zero OK
exit=0
```

Both had empty runtime stderr and no compiler warnings.

### 4. Friction and candidate classification

**Overall Grail finding: `none`.** I encountered no reproducible compiler bug, unsupported operation, misleading diagnostic, or documentation defect during this task. The following were the actual newcomer uncertainties and observations, including how I resolved them.

#### A. Generic comparison and ownership — `none`

My initial uncertainty was whether comparing borrowed generic keys would consume an affine type or require an additional equality bound. The rendered generics chapter explicitly resolves both.

Exact submitted snippet (`main.grl:24–34`):

```grl
fn locate(&self, key: &K) -> (u64, bool) {
    for i in self.entries.len() {
        current := &self.entries[i].key;
        if current < key {
            continue;
        }
        // Ord also groups NaNs together even though IEEE equality does not.
        return (i, current == key || !(key < current));
    }
    (self.entries.len(), false)
}
```

References:

- `$B/generics.md:9–19` — qualified bounds and module imports.
- `$B/generics.md:235–248` — borrowing operator operands, inherited equality and float ordering.
- `$H/docs/reference.md:687–694` — generic operator semantics.

Result: clean compilation, including the custom owned record key test. No workaround was needed.

The second comparison handles ordered-equivalent NaNs rather than relying exclusively on IEEE equality. This was an intentional generic correctness choice, not a compiler workaround.

#### B. Recursive ownership and child splitting — `none`

I initially needed to determine whether recursive nodes required explicit boxing, and whether splitting a borrowed child could safely precede insertion into its parent's child vector.

Exact submitted snippet (`main.grl:49–60`):

```grl
fn split_child(&mut self, i: u64) {
    left := &mut self.children[i];
    entries := left.entries.split_off(DEGREE);
    middle := left.entries.pop().expect("overflow has a median");
    children: []Node<K, V> = if left.children.is_empty() {
        []
    } else {
        left.children.split_off(DEGREE)
    };
    self.entries.insert(i, middle);
    self.children.insert(i + 1, Node { entries, children });
}
```

References:

- `$B/records-and-vectors.md:38–47` — a recursive vector already provides indirection.
- `$B/records-and-vectors.md:59–79` — vector insertion, removal and `split_off`.
- `$B/records-and-vectors.md:102–105,127–132` — element borrowing and mutation.
- `$H/docs/reference.md:843–854` — last-use and per-path loans.

Result: accepted exactly as written. The stress tests confirmed successful recursive splitting and equal leaf depths.

#### C. Returning an old owned value — `none`

I needed an operation that replaces an owned `V` without either cloning it or dropping the value that `insert` must return.

Exact submitted snippet (`main.grl:63–66`):

```grl
(i, found) := self.locate(&key);
if found {
    return Some(mem::replace(&mut self.entries[i].value, value));
}
```

References:

- `$B/ownership.md:122–123,215–218`.
- `$H/docs/reference.md:422–425`.

Result: `use mem;` and `mem::replace` worked directly, including nested mutable field projections. The same operation also moves an overflowing root into the new root's child vector. All overwrite tests passed.

#### D. Borrowed traversal and double dereference — `none`

This was the least immediately intuitive part of the language for me. I needed to understand both the lifetime of a returned vector of references and the type produced by indexing it.

Exact submitted snippets (`main.grl:122–127,153–155`):

```grl
fn in_order<a>(&a self) -> []&a K {
    mut keys: []&a K = [];
    keys.reserve(self.count);
    self.root.collect(&mut keys);
    keys
}
```

```grl
assert(ordered[i].*.* == i);
if i > 0 {
    assert(ordered[i - 1].* < ordered[i].*);
}
```

The first postfix dereference reads the stored reference from the vector slot; the second reads the numeric referent. Comparing the references requires only the former.

References:

- `$B/ownership.md:296–314` — specifically documents this traversal pattern and indexed-reference behavior.
- `$H/docs/reference.md:409–416,856–862` — postfix dereference and lifetime elision.
- `$H/docs/style.md:409–413` — reserving known capacity.

Result: accepted on the first attempt. The syntax required a documentation lookup but the documentation was sufficiently explicit; I do not classify it as a defect.

#### E. Generic string keys and borrowed lookups — `none`

I was initially uncertain about the distinction between `&str`, `&string`, indexed string elements and `&K` when `K = string`.

Exact submitted calls:

```grl
old := names.insert(words[i].clone(), i);
assert(names.get("lemon").is_none());
rank := names.get(&words[i]).expect("missing string key");
```

References:

- `$B/bytes-and-text.md:26–39`.
- `$B/ownership.md:46–48`.
- `$H/docs/style.md:416–419`.

Result: both literal and borrowed-element lookup forms worked. Cloning the test input preserves its separately owned expected-order vector; the tree itself imposes no cloning requirement.

#### F. Generic construction and optional-reference syntax — `none`

The exact syntactic forms were unfamiliar, but readily discoverable:

```grl
mut numbers := BTree<u64, string>::new();
```

```grl
fn get(&self, key: &K) -> (&V)? {
    self.root.get(key)
}
```

References:

- `$B/generics.md:72–80`.
- `$B/methods.md:48–55`.
- `$H/docs/reference.md:656–665,856–862,978–982`.

Result: both compiled directly. No explicit lifetime was necessary for `get`.

#### G. Formatting — `none`

The first formatter invocation produced:

```text
formatted main.grl
```

The only change was expansion of the ten-element `[]string[...]` literal to multiple lines. A subsequent `fmt --check` succeeded silently. This is expected formatter behavior, consistent with `$H/docs/style.md:23–25`.

#### H. My own command-assembly warning — `none` (not Grail)

One documentation-search command used a non-raw Python string containing the regex escape `\(`. The command-assembly runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The relevant string fragment was:

```python
'''rg -n 'replace\(|swap\(' ...'''
```

I used raw command strings thereafter, e.g.:

```python
r'''rg -n 'replace\(|swap\(' ...'''
```

The remote search succeeded. This was my own quoting error in command assembly, not a Grail compiler or documentation issue. There were no other warnings, errors or failed tests.

### 5. Preserved evidence

All evidence is under:

```text
/home/shulgin/grail/.work/p9-astra-t55/tmp/generic_btree/
```

| Files | Contents |
|---|---|
| `initial.grl` | Original pre-format implementation |
| `initial.check.log`, `initial.build.log`, `initial.out`, `initial.err` | First successful check, build and execution |
| `first.fmt.log`, `first.fmt-check.log` | Initial formatting evidence |
| `stress.grl`, `stress.*` | Structural and large-input test source, binary and logs |
| `orderkeys.grl`, `orderkeys.*` | Additional generic ordering test source, binary and logs |
| `expected.out` | Exact required stdout |
| `final`, `final.fmt.log`, `final.fmt-check.log`, `final.check.log`, `final.build.log`, `final.out`, `final.err` | Final verification artifacts |

**Final assessment:** The requested generic B-tree is complete and verified. The allowed public documentation was unusually directly applicable to this task, particularly the recursive-node, comparison and traversal examples. I did not need unsafe code, compiler configuration changes, manual comparison-interface calls, or any corrective Grail source iterations.

---

**zero_alloc_codec · `01a2c416-fc57-7a17-8b37-720f415cf6e3` · 11,235 bytes**  
SHA-256: `d6d119c34b7cdc667172e375c50c3d5e6e0a2787a7cf2c824c8bce334fa4f54e`

## Handoff: zero_alloc_codec — PASS

Delivered the standalone submission at:

`/home/shulgin/grail/.work/p9-astra-t55/work/zero_alloc_codec/main.grl`

The submission directory contains **only `main.grl`**. No supplied files were present. All shell commands and file operations ran remotely through `borg.exec(..., host="archlinux")` with the prescribed prefix. No checkout changes or commits.

### Verification results

| Check | Result |
|---|---|
| First source check, before formatting | PASS |
| `fmt` and `fmt --check` | PASS |
| Final `check` | PASS, no warnings |
| Native build | PASS, no warnings |
| Three round-trips with exact wire-byte comparisons | PASS |
| Four required error cases, including exact `BadKind(99)` payload | PASS |
| Additional boundary tests | PASS |
| Compiler allocation report | `alloc 0` throughout |
| Exact stdout comparison | PASS |
| Stderr | Empty |
| Exit status | 0 |

Actual stdout, including a final newline:

```text
OK roundtrip=3 errors=4
```

### Implementation

The codec uses checked `Kind::from_u8`, borrowed packet matching, named-field enum variants, typed results, and the built-in big-endian slice operations. Both packet and error enums derive structural equality.

Wire layout:

| Kind | Bytes | Contents |
|---|---:|---|
| Ping | 5 | `01` + big-endian u32 |
| Data | 8 | `02` + big-endian u32 + big-endian u16 + u8 |
| Ack | 6 | `03` + big-endian u32 + boolean byte |

Encoding checks capacity before writing anything. Decoding validates the kind before checking the variant-specific length. The verification helper reuses one stack `[64]u8` array. The codec, verification helpers, and `main` are all `$no_alloc`.

### Exact reproduction commands

I used this prefix on every command:

```sh
export H=/home/shulgin/grail/.work/gate4-f61b6891b/checkout C=/home/shulgin/grail/.work/gate4-f61b6891b/checkout/.work/native/130184cf6419a0a907ff51f7/grail B=/home/shulgin/grail/.work/p9-astra-t55/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t55/work/zero_alloc_codec TASK=/home/shulgin/grail/.work/p9-astra-t55/tasks/zero_alloc_codec/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t55/tmp/zero_alloc_codec PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" PYTHONDONTWRITEBYTECODE=1
cd "$W" || exit 1
```

Final verification commands, omitting only the log-capture wrapper around the compiler invocations:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl
"$C" check main.grl --report effects
"$C" build main.grl -o "$TMPDIR/codec"
"$TMPDIR/codec" >"$TMPDIR/stdout" 2>"$TMPDIR/stderr"
rc=$?
test "$rc" = 0
test ! -s "$TMPDIR/stderr"
printf 'OK roundtrip=3 errors=4\n' | cmp - "$TMPDIR/stdout"
```

Every command succeeded. Final formatting was silent and idempotent. Final compiler check output:

```text
ok
```

Final build output:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t55/tmp/zero_alloc_codec/codec (7 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t55/tmp/zero_alloc_codec/codec in 0.02s (7 cached, 0 compiled)
```

The initial native build also succeeded, compiling all seven modules with zero cached.

Relevant exact compiler effect-report lines:

```text
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::check_error: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via verify block-via rt_print_seq promises no_alloc
  main::Packet::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
  main::CodecErr::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
```

Thus both codec operations additionally have computed `panic 0`. The test helpers retain expected assertion/failure paths; printing accounts for `main`'s host/block effects.

### Additional testing

I preserved a separate standalone test program outside the submission. Reproduce with:

```sh
"$C" check "$TMPDIR/bounds.grl"
"$C" build "$TMPDIR/bounds.grl" -o "$TMPDIR/bounds"
"$TMPDIR/bounds"
```

Output:

```text
OK boundaries
```

It checks:

- All 253 undeclared byte discriminants, including 0 and 255, each with its exact `BadKind` payload.
- Six packets covering zero and maximum-width integer fields and both boolean values.
- Every shorter input length for each packet returns `TooShort`.
- Every insufficient output capacity returns `BufferFull`, with the complete sentinel-filled buffer unchanged.
- Exact-fit encodings, exact wire bytes, and untouched following sentinel bytes.
- Decoding exact frames and frames with trailing bytes.
- Negative derived-equality comparisons for different error payloads, different error variants, and different Ack booleans.

The probe uses the submitted codec and verification functions, replacing only the entry point and adding boundary checks.

## Newcomer friction report

**Primary Grail finding: none.** The first complete source draft passed checking. Formatting, building, executing, effect reporting and secondary testing required no Grail source corrections. No Grail compiler errors, warnings, misleading diagnostics, missing-feature workarounds, or reproducible toolchain bugs occurred.

Below are all the points I needed to resolve or considered potentially troublesome.

### 1. Fixed stack arrays versus allocating vectors — **none**

I needed to establish that `[0; 64]` would not infer a heap vector. The rendered cheat sheet was explicit.

Successful exact snippet:

```grl
mut buf: [64]u8 = [0; 64];
```

References:

- `$B/cheatsheet.md:148–149`
- `$B/records-and-vectors.md:301–307`
- `$H/docs/reference.md:163–175`

The annotated fixed array and its mutable subslice worked directly, including inside `$no_alloc`. No workaround needed.

### 2. Borrowed enum payloads, structural equality and named fields — **none**

Initially uncertain whether matching `&Packet` would bind scalar fields as references or values, and whether named-field variants supported derived equality. Both were explicitly documented and worked.

Successful exact snippets:

```grl
$derive(Eq)
enum Packet {
    Ping(u32),
    Data { seq: u32, len: u16, tag: u8 },
    Ack { seq: u32, ok: bool },
}
```

```grl
.Data { seq, len, tag } => {
    if out.len() < DATA_SIZE {
        return CodecErr::BufferFull;
    }
    out[0] = Kind::Data.u8();
    out.store_u32_be(1, seq);
    out.store_u16_be(5, len);
    out[7] = tag;
    DATA_SIZE
},
```

References:

- `$B/enums-and-errors.md:219–227,473–483`
- `$H/docs/reference.md:262–270,784`

Both generated equality implementations report `alloc 0 panic 0`.

### 3. Checked kind conversion and error propagation — **none**

The optional-to-typed-error early exit worked in the concise documented form:

```grl
raw := buf[0];
kind := Kind::from_u8(raw) ?? return CodecErr::BadKind(raw);
```

References:

- `$B/enums-and-errors.md:43–49,76–78,173–186`
- `$H/docs/reference.md:267–279`

The subsequent exhaustive named-arm match needed neither a catch-all nor an unchecked conversion. All invalid discriminants passed the additional probe.

### 4. Endianness methods and allocation report wording — **none**

I considered manual shifts and narrowing but found direct endian operations in the public documentation. They worked without additional imports or allocation.

```grl
out.store_u32_be(1, seq);
out.store_u16_be(5, len);
```

```grl
Packet::Data { seq: buf.load_u32_be(1), len: buf.load_u16_be(5), tag: buf[7] }
```

The report contains these informational lines:

```text
  $no_alloc: main::encode -> &[u8]::store_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::encode -> &[u8]::store_u16_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> &[u8]::load_u32_be (inferred, not declared) [5 callers]
  $no_alloc: main::decode -> &[u8]::load_u16_be (inferred, not declared) [5 callers]
```

“Inferred, not declared” is not a warning or a failed promise. The computed summaries confirm zero allocation.

References:

- `$B/bytes-and-text.md:249–262`
- `$B/cheatsheet.md:151–152`
- `$H/docs/reference.md:190–203,1134–1140,1176–1177`

### 5. Task-specific wire format choices — **none**

`TASK.md:4–6` specifies the fields, endianness and required errors, but not a separate rule for noncanonical boolean bytes or trailing input.

I chose conventional encoding of false/true as 0/1, decoding any nonzero byte as true, and accepting any input containing at least the complete first frame. `Data.len` is a serialized metadata field rather than an instruction to append unspecified payload bytes.

```grl
out[5] = if ok { 1 } else { 0 };
```

```grl
Packet::Ack { seq: buf.load_u32_be(1), ok: buf[5] != 0 }
```

This is a brief interpretation, not a Grail defect or documentation issue.

### 6. My command-assembly warning — **none; own mistake**

One documentation-search command was assembled with a non-raw Python string containing a regex escape such as:

```python
'derive\(Eq'
```

The command-assembly runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote documentation search succeeded. I corrected subsequent command assembly to use raw strings. This warning was entirely mine, not from Grail, and affected no submitted code or verification result.

## Preserved evidence

All scratch artifacts are under:

`/home/shulgin/grail/.work/p9-astra-t55/tmp/zero_alloc_codec/`

Important files:

| File | Contents |
|---|---|
| `first.grl`, `first.log` | Original pre-format draft and successful first check |
| `fmt1.log`, `fmtcheck1.log`, `formatted.log` | Initial formatting and recheck |
| `build1.log`, `run1.log` | Initial native build and successful execution |
| `bounds.grl` | Complete additional boundary-test reproduction |
| `boundscheck.log`, `boundsbuild.log`, `boundsrun.log` | Additional test evidence |
| `effects.log`, `allocation.log` | Entry-point and full computed effect reports |
| `finalfmt.log`, `finalfmtcheck.log`, `finalcheck.log`, `finalbuild.log` | Final compiler verification |
| `stdout`, `stderr` | Exact final execution streams |
| `codec`, `bounds` | Executable binaries |

**Conclusion:** the task is complete. There are no outstanding Grail issues or required fixes. The public documentation was sufficient for this assignment, and the submitted program passed all required and additional tests without suppressing warnings.

---

**clib_cli · `01a2c416-fc6f-7989-a635-78eda9f13e2f` · 9,556 bytes**  
SHA-256: `d2ece1744c9233a654877976db0e31529ddf9625884c6466b55aab2cc775aa80`

## Handoff: `clib_cli` — PASS

Delivered the working, formatted submission at:

`/home/shulgin/grail/.work/p9-astra-t55/work/clib_cli/main.grl`

The only new file in the submission directory is `main.grl`. The supplied `mini_crc.h` and `libmini_crc.a` remain untouched. No checkout changes or commits.

**First Grail check passed. Native build passed. All 15 runtime checks passed. No Grail errors or warnings.**

### Implementation

I wrote the three C bindings directly, with the six-field `$c struct MiniStats` matching the supplied header. The program uses raw command-line path bytes, recoverable file I/O, and the C library's statistics and FNV functions. The CRC comes from `mini_stats`, avoiding a redundant pass through the input.

The essential working code in `main.grl:13–28` is:

```grl
extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1) ?? return error("usage: clib_cli FILE");
    data := fs::read(path).context("cannot read file")?;

    // Both calls borrow the live buffer with its exact length. Only mini_stats
    // writes to the separate, non-null output slot, including for empty input.
    mut stats: MiniStats;
    status := unsafe { mini_stats(data, &mut stats) };
    if status != 0 {
        return error(f"mini_stats failed with status {status}");
    }
    fnv := unsafe { mini_fnv1a64(data) };
```

The final `println` produces the specified single-line decimal output, including unsigned values exceeding the signed integer range.

### Exact reproduction commands

All operations were performed through `borg.exec(cmd,host="archlinux")` with the required prefix:

```sh
export H=/home/shulgin/grail/.work/gate4-f61b6891b/checkout C=/home/shulgin/grail/.work/gate4-f61b6891b/checkout/.work/native/130184cf6419a0a907ff51f7/grail B=/home/shulgin/grail/.work/p9-astra-t55/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t55/work/clib_cli TASK=/home/shulgin/grail/.work/p9-astra-t55/tasks/clib_cli/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t55/tmp/clib_cli PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" PYTHONDONTWRITEBYTECODE=1
cd "$W" || exit 1
```

Initial check, before formatting:

```sh
"$C" check main.grl
```

Exit 0. Final lines of exact output:

```text
    Checking [17/17] main
    Finished check in 0.97s (7 cached, 10 checked)
ok
```

Final formatting, checking, building and exercising commands:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl
"$C" build main.grl -o "$TMPDIR/clib_cli"
python3 "$TMPDIR/test.py"
```

Every command exited 0. The formatter reported `formatted main.grl`; `fmt --check` was silent. Exact final check output:

```text
    Checking [17/17] main
    Finished check in 0.08s (16 cached, 1 checked)
ok
```

Exact build output:

```text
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
     Linking /home/shulgin/grail/.work/p9-astra-t55/tmp/clib_cli/clib_cli (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t55/tmp/clib_cli/clib_cli in 0.87s (7 cached, 10 compiled)
```

### Runtime verification

The temporary Python test harness independently calculated CRC32 using `zlib.crc32`, FNV-1a using the 64-bit offset basis and multiply-and-mask loop, and byte statistics using Python's integer operations. It asserted exact stdout, including spaces, decimal formatting and the final newline, empty stderr and zero exit for successes.

| Input | Result |
|---|---|
| Empty file | PASS |
| ASCII `123456789` | PASS |
| Single `0xff` | PASS |
| Single NUL | PASS |
| All 256 byte values, filename containing a space | PASS |
| Binary data with embedded NUL, leading-dash filename | PASS |
| Non-UTF-8 filename and binary contents | PASS |
| 1,048,832 bytes | PASS |
| First argument valid, second nonexistent | PASS |
| No arguments | PASS |
| Missing file | PASS |
| Directory | PASS |
| Empty path | PASS |
| Missing non-UTF-8 filename | PASS |
| Path with a non-directory component | PASS |

Representative exact successful stdout:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646
bytes=1048832 sum=133726080 min=0 max=255 crc=4017194805 fnv=9583633785110607397
```

All six negative tests exited **1**, with completely empty stdout. Exact stderr, in test order:

```text
error: usage: clib_cli FILE
error: cannot read file: does-not-exist: not found
error: cannot read file: .: is a directory
error: cannot read file: "": not found
error: cannot read file: missing-\xff: not found
error: cannot read file: crc-vector/notdir: not a directory
```

Test harness final output:

```text
PASS: 8 exact comparisons, 1 first-argument check, 6 error checks
```

### Newcomer friction and candidate classification

**Overall primary category: `none`.** I encountered no reproducible Grail compiler bug, documentation defect, missing capability, or poor diagnostic in this task. The first implementation checked and built. The following are all the points I needed to resolve or verify.

| Candidate | Primary category | Experience and public references |
|---|---|---|
| C pointer and length representation | `none` | Initially needed to establish whether to pass two explicit parameters or one slice. `docs/ffi.md:71–86` gives an unusually helpful example using precisely `mini_crc32(data: &[u8])`. `docs/ffi.md:225–232` confirms owned bytes auto-borrow. Both worked directly. |
| C record layout and output initialization | `none` | Needed to establish whether to construct a zero-filled record manually and whether the caller should pass an ordinary record or a mutable reference. `docs/ffi.md:379–409,474–480,503–516` and rendered `ffi.md:46–52` distinguish these cases explicitly. `mut stats: MiniStats;` followed by `&mut stats` worked without manual initialization or casts. |
| Static archive link path | `none` | `docs/ffi.md:21–27` explains resolution of relative `.a` inputs against the declaring source file. Native linking succeeded with the exact requested archive name and an output executable outside the source directory. No separate linker flags. |
| Recoverable CLI I/O | `none` | The distinction between aborting `host::read_file` and recoverable `fs::read` matters for this brief. Rendered `host-io.md:61–66,119–138` gives the correct choice and a relevant example. I used the latter with `.context(...)`, following `docs/reference.md:1013–1025` and `docs/style.md:168–178`. The tests confirmed non-aborting error paths. |
| Raw argument bytes and error rendering | `none` | Rendered `host-io.md:20–37` explains one-based user arguments, raw Unix path bytes, and automatic error rendering. The exact spelling `env::arg_bytes(1) ?? return error("usage: clib_cli FILE")` worked. Both successful and missing non-UTF-8 paths behaved correctly. |
| Unsigned decimal formatting | `none` | I specifically verified high-bit CRC32 and FNV64 values rather than assuming ordinary decimal interpolation would preserve unsignedness. `docs/reference.md:107`, `docs/style.md:501–506`, and rendered `ffi.md:18–27` were relevant. Exact independent comparisons passed. |
| Formatter behavior | `none` | The long `println(f"...");` was automatically wrapped around its argument, leaving the f-string intact. The formatting check then passed. This was an ordinary formatting change, not a workaround. |

**My own mistake, unrelated to Grail:** One documentation-search command was assembled using a normal Python triple-quoted string containing the regex fragment `arg_bytes\(1\)`. The command assembler emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote documentation search still succeeded. I changed the subsequent command strings to raw Python strings, e.g. `remote(r'''...''')`. This warning originated in my command assembly, not in Grail, the submission, or its test executable. No other warnings or errors occurred.

### Remaining scope and evidence

The program reads the complete file into memory, as appropriate for these whole-buffer C functions. I did not independently test an OS permission-denied case, allocation exhaustion, or the library's null-output failure case; the implementation supplies a valid typed output slot and checks the returned status.

All scratch artifacts are preserved under:

`/home/shulgin/grail/.work/p9-astra-t55/tmp/clib_cli/`

- `first.grl` — original pre-format source.
- `first-check.log` — complete first compiler check.
- `build.sh` and `build.log` — exact final compiler commands and complete output.
- `clib_cli` — verified native executable.
- `test.py` and `tests.log` — independent test harness and complete per-case statuses, stdout and stderr.
- Test input files and isolated compiler cache.

No scratch files, logs, test harnesses or executable were added to the submission. Ready for coordinator evaluation.
