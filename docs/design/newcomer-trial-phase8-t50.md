# Grail · Gate 5 newcomer trial 50

**Verdict: CLEAN** · Pinned native development compiler · Linux x86-64 on `archlinux` · 29 December 2026 UTC (host clock)

**Decision.** All four submissions passed the official grader, their independent suites and all three source-quality gates. No substantiated Grail friction or control violation was found. All four submitted sources are unchanged. This is a result for these briefs, this public corpus, host and pin, not a proof of general compiler correctness.

| Task | `fmt --check` | `check --no-cache` | `build --no-cache` | Warnings | Official | Independent | Grail findings |
|---|---:|---:|---:|---:|---|---|---:|
| `http_server` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 6 tests | 0 |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 3 tests | 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 4 tests | 0 |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 4 tests | 0 |
| **Total** | **4/4** | **4/4** | **4/4** | **0** | **4/4** | **4/4 · 17 tests** | **0** |

Numbers in individual gate columns are process exit codes. Each final Python suite exited 0. Negative compiler and runtime controls below are separate files with *expected* nonzero results.

| Tester log entries reviewed | `doc` | `limitation` | `bug` | `poor-message` | Control violations |
|---:|---:|---:|---:|---:|---:|
| 21, all `none` on review | 0 | 0 | 0 | 0 | 0 |

**Instrumentation boundary.** Valgrind Memcheck ran for the three static programs. It could not start the dynamically linked server because the host loader lacked a required debug symbol. For HTTP I used Valgrind Callgrind with descriptor tracking, complete connection accounting, native descriptor observations and Grail allocation measurements instead. This is not a claim that HTTP passed Memcheck. The requested linear-handle and allocation checks were exercised; the details and first-attempt logs are below.

## 1. Identity, provenance and integrity

- Coordinator: `01a2c374-ea5d-770b-acdc-c51a05bf4c75` · `/root/phase9-astra-t50`.
- Pin: `259a264024f809eeaeb061ed6b47387fd97b000a`.
- `$H`: `/home/shulgin/grail/.work/gate4-259a26402/checkout` (static; no pin build or edits).
- `$C`: `/home/shulgin/grail/.work/gate4-259a26402/checkout/.work/native/a969866d0e2e68092275992a/grail`.
- `$C` SHA-256: `025b259166c79d2baf658c55285813f2e24df87f3c26e455e6ed85e3a7263811` at all three checkpoints.
- `$R`: `/home/shulgin/grail/.work/p9-astra-t50`. All relative artifact paths below are under `$R`.
- `$B`: `$R/_book_rendered`. In citations **B/** means that directory and **D/** means `$H/docs/`; numbers after `:` are one-based source lines.
- Host: `archlinux` (paired host `192ede2b6597f0d7eee809c74e3b194b`), Linux `7.3.7-arch1-1` x86_64; Git 2.56.1, GCC 16.2.1, GNU ar 2.47, Bun 1.4.5, Python 3.14.10, Valgrind 3.25.1.

### Read-only evidence

| Checkpoint | UTC | HEAD | Status bytes | Compiler SHA | Entries | + / changed / − | Public |
|---|---|---|---:|---|---:|---|---|
| before | 2026-12-29T20:20:09.630965+00:00 | match | 0 | match | 13,656 | 0 / 0 / 0 | 35/35 |
| after | 2026-12-29T20:25:57.201331+00:00 | match | 0 | match | 13,656 | 0 / 0 / 0 | 35/35 |
| close | 2026-12-29T20:40:38.970170+00:00 | match | 0 | match | 13,656 | 0 / 0 / 0 | 35/35 |

Each checkpoint ran `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, retaining the raw 0-byte status files. `audit/snapshot.py` visits the root and every entry (including ignored files and dotfiles) without following symlinks. `audit/{before,after,close}.lstat` contain sorted relative paths, mode/type, uid, gid, device, inode, link count, rdev, size, blocks, nanosecond mtime/ctime and symlink target. Read-sensitive atime is excluded. Deltas compare paths and those fields against the baseline. The three fingerprints are byte-identical:

```text
2d81cbf7089427c88d356e068905d82be12f35f22ac0d534ff0e94f28f65bdc6  audit/before.lstat
2d81cbf7089427c88d356e068905d82be12f35f22ac0d534ff0e94f28f65bdc6  audit/after.lstat
2d81cbf7089427c88d356e068905d82be12f35f22ac0d534ff0e94f28f65bdc6  audit/close.lstat
```

The 27 rendered Markdown chapters had **0** remaining `{{example:`, `{{source:` or `{{perf:` markers. The only other public files were D/`reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md`. The 35 exact paths and hashes are in `audit/public.sha256`. Rehashing the corpus and staged inputs after the children and at close found zero mismatches.

### Preparation and isolation

All shell, staging, compiler, file, grading, test and report operations used `borg.exec(..., host="archlinux")`; Borg coordinated sessions and transported tool records. No local shell or local project operations. Every remote invocation began by exporting the pin, dummy audio, stage/task-specific temp and cache paths and tool search path. The equivalent reusable Bash prefix, `audit/isolate.sh`, is:

```bash
export H=/home/shulgin/grail/.work/gate4-259a26402/checkout C=/home/shulgin/grail/.work/gate4-259a26402/checkout/.work/native/a969866d0e2e68092275992a/grail R=/home/shulgin/grail/.work/p9-astra-t50 B=/home/shulgin/grail/.work/p9-astra-t50/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/${1:?stage required}" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
mkdir -p "$TMPDIR"
cd "$R" || exit 1
```

Use from `$R` with `. ./audit/isolate.sh STAGE` in Bash. Tester stages were their own task IDs. Each prefix preceded the first command, not just compiler invocations. The trial root and rendered book existed; the expected empty staging directories were missing on first inspection. I created `tmp/stage`, `work`, `tasks`, `verify` and `audit` under `$R` before launch. The minimal host lacked `hostname`; `uname -n` confirmed the host. Two failed remote receipt sends were re-sent in small chunks; no child or test session was retried.

I read `tests/design-completion/newcomer-p5/tasks.json` at the pin, wrote exactly `# <title>`, a blank line and the original brief, and built the fixture before launch. The only nonempty tester work directory then held the public `mini_crc.h` and `libmini_crc.a`. The coordinator's object stayed in the staging temp directory.

```bash
F="$H/tests/design-completion/newcomer-p5"
cc -O2 -c "$F/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
cp "$F/clib/mini_crc.h" work/clib_cli/
```

`audit/staging.sh` records the successful staging procedure; do not replay it over this trial. `audit/fixture.sha256` pins the assignment source, C fixture and grader. Staged input and final work hashes (paths shortened only by removing `$R/`):

```text
# input.sha256
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
# handoff.sha256
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
a8dc1f0d443dc381e41dab1d21d90cdfd0dab3f63b4885bfb0c5b6b565c27655  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
e3dbd1a15555b4a31970f247c403606691c5c06c76dbede4c1e6667dd7e61a97  work/generic_btree/main.grl
cbd36354c70550fc82133516645768d9a3b1d956172e611c3c5e662a6a3d7e51  work/http_server/main.grl
4e9e46c7209bb3edeb1619556ae0526f38c5093b36c41a566125d95b839c3534  work/zero_alloc_codec/main.grl
```

## 2. Blind-session audit

One concurrent `borg.batch` of four fresh direct `spawn_agent` calls; no helper, retry, model substitution or reconfiguration. All four were `openai/gpt-6.3-astra`, `effort=max`, `speed=standard`, completed. The children were collected through `wait_agent` and completion messages. No intervening grader run, polling of testers or steering.

| Task | Session ID | Messages | Remote wrappers | Progress messages |
|---|---|---:|---:|---:|
| `http_server` | `01a2c376-1672-7dd5-b01e-f51273df1f75` | 26 | 12 | 0 |
| `generic_btree` | `01a2c376-16ad-7895-ba48-5aa64e249119` | 30 | 12 | 2 |
| `zero_alloc_codec` | `01a2c376-16bc-7c56-8a43-94e3659870df` | 22 | 10 | 0 |
| `clib_cli` | `01a2c376-16cf-741f-89e2-28956846a3f0` | 22 | 9 | 1 |

I compared spawn returns, `list_agents()` entries for these exact IDs, and `inspect_agent(target=id, include_tools=True, limit=500)` for each. Each transcript began with its own assignment instructions, had one inbound user message and ended with the same text as `final_text`. Inspection shortens long previews; I also checked the child journal tool entries, 46/46 untruncated calls. `audit/launch.json` preserves the prompts and returns; `audit/sessions.json` records the list/inspect identities, message counts and full public tool arguments. Three progress messages were not peer messages. The 43 execution wrappers specify the remote host and prefix directly or invoke that child's prefixed wrapper, including embedded test scripts. No local shell, extra model call, other trial, peer task, Git history, grader, implementation source, unlisted documentation or checkout write was observed. Path strings appearing in public prose or diagnostic output were not followed into internal source. This is transcript and filesystem evidence, not an assertion of an OS sandbox.

## 3. Quality gates and official grader

`audit/gate.py` ran each task in its own work directory, with a different `$R/tmp/<mode>-<task>` and `cache` beneath it for each step. The actual command pattern (with `t` set to the task ID) was:

```bash
cd "$R/work/$t"
"$C" fmt --check main.grl
"$C" check --no-cache main.grl --deny-warnings
"$C" build --no-cache main.grl --deny-warnings -o "$R/verify/$t/submitted"
# After copying the complete work directory to a fresh grading/$t:
cd "$R/grading/$t"
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C"
```

`audit/checks.json` records each exact command, cwd, temp root, result and filesystem observations. `audit/<task>.<mode>.{out,err}` and `audit/quality.log` retain the output. Each check printed `ok`. No warnings, `target/` or cache path appeared in the 12 quality steps (fresh roots, inotify on work/temp/root and final existence checks). The **official** grader uses its ordinary cached compiler commands. Those created isolated `tmp/official-*/cache` directories and `target/` under the two stdout grading copies only. Its CLI fixture rebuild and samples also stayed in `grading/clib_cli`; the rebuilt archive hash matched the supplied one. The `work/` trees have only the six handoff files and no generated artifacts.

Exact official stdout:

```text
PASS [http_server]: port=40759, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The official HTTP grader checks four responses and a clean exit; its string checks alone do not prove framing or drain. The two stdout tasks use trimmed output in debug and release, plus source filters. The CLI grader uses two samples and a missing path. The checks below deliberately go beyond these oracles while retaining the task boundaries.

## 4. Independent specification verification

The tests are independent of tester scratch programs. `verify/trial.py` drives the unchanged `submitted` binaries and rebuilds the unchanged sources in release mode. Additional programs are copies instrumented outside `work/` or new small controls. `verify/<task>/commands.log`, `suite.log`, `suite.rc`, the generated sources and Valgrind logs are retained. Rerunning the suites regenerates those verification files; use a copy if retaining this run's evidence. Commands from `$R`, in Bash, with the original `submitted` binaries present:

```bash
for t in http_server generic_btree zero_alloc_codec clib_cli; do
  ( . ./audit/isolate.sh "verify-$t"; sh verify/run.sh "$t" ) || exit 1
done
( . ./audit/isolate.sh spec; python3 verify/docs.py > verify/doc-excerpts.txt )
( . ./audit/isolate.sh replay; bash verify/replay.sh )
```

The suite runner disables core dumps and uses `python3 -u -m unittest -v test_<task>` from `verify/`. Memory checks use `valgrind --vgdb=no`; static Memcheck runs enabled full leak checking, all leak kinds as errors, descriptor tracking and error exit 97. **Calibration:** this Grail allocator is not represented by Memcheck's ordinary malloc count. Even the B-tree shows zero conventional allocations. That number alone is not evidence of `$no_alloc` or of an empty Grail heap. I used call counts, compiler summaries and live-object deltas where relevant. These are bounded observations, not exhaustive proofs.

### HTTP · `tasks/http_server/TASK.md:3–10`

- `main.grl:99–108` parses `127.0.0.1`, passes port 0, emits the selected port and moves each accepted stream to a separate scoped handler. `verify/test_http_server.py:22–62,97–105` demands an anchored, piped `LISTEN <port>\n` before connecting and verifies the native process has one socket. All requests use `127.0.0.1`. For every response the test reads through EOF, checks the HTTP/1.1 status line, CRLF boundary, unique headers, decimal length, `Connection: close` and exact body. No extra stdout or stderr is accepted on exit.
- `main.grl:8–45,47–97`; test lines 63–83. `200 OK`/`ok`, literal echo (including empty, slash, escapes, UTF-8 and 59,000 bytes), `200 OK`/`bye`, and eight other method/path combinations with `404 Not Found`/`not found`. Splits across all three interior delimiter boundaries, mixed-case length and a 131,328-byte fragmented body, malformed line and length, full head, EOF and incomplete shutdown body. Invalid requests were kept separate from required routing.
- `main.grl:39–42,48,103–108`; test lines 84–119. Each native build completed three groups of 320 requests with 24 client workers, falling back to one socket after each. Twelve partial echo requests remained open while another health request and 96 echoes progressed. After `bye`, three new connects were refused while the server remained alive; all 12 held requests were completed and replied to, then process exit 0. Separate runs measured the idle deadline and split a 70,001-byte shutdown body. Removing either close failed the linear checks.
- `verify/test_http_server.py:115–end`, `verify/http_server/{counts.grl,fdcheck.py,fdcheck.log,http.cg,http.cg.log}`. A wrapper around the same server body read `task::containment_stats().live_allocations` (D/reference.md:1396–1397) before and after runs with 0, 256 and 1,024 requests plus shutdown: **0 → 0** each. The unchanged server ran the route and two-held-client drain tests under `valgrind --vgdb=no --enable-debuginfod=no --tool=callgrind --track-fds=yes --callgrind-out-file=http.cg --log-file=http.cg.log ./submitted`. 32 client connections, 32 stream closes, one listener close, 33 host closes, no live socket at exit. See §6 for the two runtime descriptors.

### Generic tree · `tasks/generic_btree/TASK.md:3–9`

`main.grl:4–16,24–44,46–90,93–128` implements recursive degree-three nodes, comparison under `K: order::Ord`, split/promotion and a count updated only on new keys. The API has the requested typed constructor, `len`, `insert`, optional borrowed `get` and in-order traversal. No manual trait calls. `main.grl:130–176` executes the exact 50-key permutation, overwrites 0/11/22/33/44 with old-value checks, checks all values and strictly increasing traversal, then permutes 10 distinct words, checks each lookup and traverses them by rank. Exact output in both modes: `OK u64=50 str=10 sorted=true` plus LF, empty stderr, rc 0.

`verify/test_generic_btree.py:7–36` checks the submitted program, proves both permutation coverages in Python and generates `stress.grl` from the implementation before `main` and `driver.txt`. The independent validator (`driver.txt:1–23`) enforces key ranges recursively, 2–5 entries in each non-root, a nonempty internal root, correct child count, equal leaf depth and total counts. Lines 24–65 cover empty and missing keys, ascending, descending, permuted and alternating-edge inserts (8,192 distinct per order), complete replacement, all old and new values and traversal. Heights were 8, 7, 6, 7. Lines 66–end check 511 Python-sorted, shuffled, owned string keys and owned values, empty/Unicode keys, signed zero, two NaNs, callback state and **0 → 0** live allocations. Checked-overflow and release agree. Memcheck passed both original and stress executables. A held return borrow blocked an intervening replacement.

### Codec · `tasks/zero_alloc_codec/TASK.md:3–7`

`main.grl:1–24,26–84` has the exact discriminants, payloads, errors and signatures. `Kind::from_u8` appears at line 63. Guards precede the big-endian reads/writes; lengths are 5, 8 and 6. Lines 86–123 verify the three packets on a `[64]u8` stack array inside `$no_alloc` code, plus empty input, 99, two-byte Data and one-byte output. Both modes return 0 and exactly `OK roundtrip=3 errors=4` plus LF with empty stderr.

`verify/test_zero_alloc_codec.py:10–68` uses Python `struct.pack` (`>BI`, `>BIHB`, `>BIB`) and `bytes([i])`. `oracle.grl` keeps the codec, replaces the submission's test functions and compares 96 packets to independent bytes. Zero, high bits, maxima, seeded values, both booleans, exact and larger slices, unaligned start, canaries, prefix policy and round trips pass in both builds. At all 608 shorter lengths, decode returned `TooShort` and encode returned `BufferFull` without modifying sentinel storage. All 256 one-byte inputs were checked, including the exact payload for 253 unknown kinds. Memcheck passed original and oracle.

Lines 69–93 check the effect report and count actual calls. Under `valgrind --vgdb=no --tool=callgrind` the original executed four encodes and six decodes, with **no** `rt_alloc` or `rt_alloc_*` routine in the profile. The allocating B-tree control registered 188 `rt_alloc_unzeroed` calls. `rt_allocator_lock` is a lock, not an allocation. `check --no-cache --report effects` reported allocation 0 throughout, panic 0 for both codec functions and the expected possible failure paths for assertion helpers. The last field before `promises` is a reason code, not an allocation count.

```text
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::check_decode_error: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via verify block-via rt_print_seq promises no_alloc
  main::Packet::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
  main::CodecErr::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
```

### CLI · `tasks/clib_cli/TASK.md:3–7`

`main.grl:4–15` and `mini_crc.h:7–20` agree on field order, widths, padding and C signatures. `main.grl:17–31` reads the first raw path, calls `mini_stats` then `mini_fnv1a64`, checks status and uses the returned CRC. Success prints exactly `bytes=… sum=… min=… max=… crc=… fnv=…` with unsigned decimal values, single spaces and LF. `verify/test_clib_cli.py:5–36` builds `layout.c` with `cc -std=c11 -O2 -Wall -Wextra -Werror layout.c libmini_crc.a -o layout`. C `sizeof/_Alignof/offsetof` and Grail `size_of/align_of/offset_of` on the submitted declarations both give **24 / 8 / 0, 8, 16, 20, 21, 22**. C checks null-out status −1 and empty data; the Grail harness calls all three functions and verifies a five-byte vector including NUL and high bytes.

Lines 37–60 use `zlib.crc32`, explicit FNV-1a modulo 2⁶⁴, and independent byte counts, sums and extrema. Each build passed 19 file cases including empty, `123456789`, all byte values, seeded data to 1,048,579 bytes, block boundaries, relative and absolute paths, spaces, dash, newline, Unicode and distinct invalid-byte and replacement-character names. An extra argument was ignored. No argument, missing, empty, directory, permission denied, invalid-byte missing path and overlong path all returned 1 with empty stdout and explanatory stderr. Memcheck passed ABI, three successes and two failures. Invalid out-parameter, initialization and unsafe-call controls were rejected.

### Native verification receipts

**`http_server`** · `verify/http_server/suite.log` · exit 0

```text
test_idle (test_http_server.Server.test_idle) ... submitted native b'LISTEN 43857'
idle elapsed 3.002
ok
test_linear (test_http_server.Server.test_linear) ... lose_stream error[E6202]: linear value must be consumed
lose_listener error[E6202]: linear value must be consumed
ok
test_live (test_http_server.Server.test_live) ... 0 b'live=0->0\n' b''
256 b'live=0->0\n' b''
1024 b'live=0->0\n' b''
ok
test_native (test_http_server.Server.test_native) ... submitted native b'LISTEN 41727'
requests 320 open sockets 1
requests 640 open sockets 1
requests 960 open sockets 1
drained 12 after bye; 3 new connects refused
release native b'LISTEN 36817'
requests 320 open sockets 1
requests 640 open sockets 1
requests 960 open sockets 1
drained 12 after bye; 3 new connects refused
ok
test_split_body_shutdown (test_http_server.Server.test_split_body_shutdown) ... submitted native b'LISTEN 39859'
ok
test_valgrind (test_http_server.Server.test_valgrind) ... submitted Callgrind b'LISTEN 34779'
drained 2 after bye; 3 new connects refused
exiting runtime fds [(5, 'anon_inode:[io_uring]'), (6, 'anon_inode:[eventfd]')] {'f_23_.inherent$socket$Stream_close': 32, 'rt_free': 536, 'f_4_main_handle': 33, 'f_25_.inherent$socket$Listener_close': 1, 'f_6_socket_close_fd': 33, 'f_host_close': 33, 'rt_os_uring_open': 1, 'rt_alloc': 270, 'rt_os_reactor_open': 1}
Valgrind: allocator/free paths exercised; no open sockets
ok

----------------------------------------------------------------------
Ran 6 tests in 11.851s

OK
```

**`generic_btree`** · `verify/generic_btree/suite.log` · exit 0

```text
test_borrow (test_generic_btree.Tree.test_borrow) ... borrow error[E0008]: borrow conflicts with active access
ok
test_exact (test_generic_btree.Tree.test_exact) ... submitted Memcheck errors 0, inherited only: 3
ok
test_splits (test_generic_btree.Tree.test_splits) ... checked mode=0 entries=8192 height=8
mode=1 entries=8192 height=7
mode=2 entries=8192 height=6
mode=3 entries=8192 height=7
strings and floats OK live=0->0

opt mode=0 entries=8192 height=8
mode=1 entries=8192 height=7
mode=2 entries=8192 height=6
mode=3 entries=8192 height=7
strings and floats OK live=0->0

stress Memcheck errors 0, inherited only: 3
ok

----------------------------------------------------------------------
Ran 3 tests in 10.406s

OK
```

**`zero_alloc_codec`** · `verify/zero_alloc_codec/suite.log` · exit 0

```text
test_call_counts (test_zero_alloc_codec.Codec.test_call_counts) ... codec {'f_4_main_decode': 6, 'f_4_main_encode': 4}
positive {'rt_alloc_take': 6, 'rt_alloc_unzeroed': 188, 'rt_alloc_unzeroed_slow': 6, 'rt_alloc_class': 61}
ok
test_effects (test_zero_alloc_codec.Codec.test_effects) ... alloc error[E6221]: `$no_alloc` function `main` performs a heap allocation: it calls main -> rt_new -> rt_alloc_unzeroed
short error: cannot prove the refinement `(4 <= self.len()) && (at <= self.len() - 4)`
bad precondition dbg -6 b'error: refinement violated: (4 <= self.len()) && (at <= self.len() - 4)\n --> contract.grl:1:28\n = called from contract.grl:2:13\n = requ'
bad precondition opt -6 b'error: refinement violated: (4 <= self.len()) && (at <= self.len() - 4)\n --> contract.grl:1:28\n = required by load_u32_be at lib/bytes.'
ok
test_exact (test_zero_alloc_codec.Codec.test_exact) ... submitted Memcheck errors 0, inherited only: 3
ok
test_oracle (test_zero_alloc_codec.Codec.test_oracle) ... wire Memcheck errors 0, inherited only: 3
oracle 96 kinds 256 cuts 608
ok

----------------------------------------------------------------------
Ran 4 tests in 10.322s

OK
```

**`clib_cli`** · `verify/clib_cli/suite.log` · exit 0

```text
test_abi (test_clib_cli.CLI.test_abi) ... C sizeof/align/offsets b'24 8 0 8 16 20 21 22'
abi Memcheck errors 0, inherited only: 3
ok
test_errors (test_clib_cli.CLI.test_errors) ... exit 1 b'error: usage: clib_cli FILE\n'
exit 1 b'error: cannot read file: missing: not found\n'
exit 1 b'error: cannot read file: "": not found\n'
exit 1 b'error: cannot read file: .: is a directory\n'
exit 1 b'error: cannot read file: denied: permission denied\n'
exit 1 b'error: cannot read file: no-\\xfd: not found\n'
exit 1 b'error: cannot read file: xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
noarg Memcheck errors 0, inherited only: 3
missing Memcheck errors 0, inherited only: 3
ok
test_files (test_clib_cli.CLI.test_files) ... 19 distinct file cases x 2 binaries
empty Memcheck errors 0, inherited only: 3
digits Memcheck errors 0, inherited only: 3
space Memcheck errors 0, inherited only: 3
ok
test_safety (test_clib_cli.CLI.test_safety) ... before error[E0006]: use of moved, borrowed or partially initialized value: `stats` holds no value yet
unsafe_call error[E0020]: extern C call requires an unsafe block
non_c error: an extern C out-parameter must be &mut a handle, CPtr, CMutPtr or `$c struct`
ok

----------------------------------------------------------------------
Ran 4 tests in 9.128s

OK
```

## 5. Friction adjudication

Counting unit: one verified Grail root cause, one primary category. I did not equate time spent learning, a deliberate negative control or an external tool error with a language defect. Nor did I treat success at the grader as disproof of a documentation or diagnostic defect. **Each of the 21 entries below was adjudicated `none`**; no entry required a language workaround. Reproducers refer to §4 and `verify/replay.sh` (the same `"$C" check main.grl --deny-warnings` in each `work/<task>`, plus the exact search controls). The checks all returned `ok`/0 without warnings. `verify/docs.py` validates excerpt files against the public manifest, and `verify/doc-excerpts.txt` contains the cited line ranges. Full commands, including tester-only explorations, are in `audit/sessions.json` and the handoffs.

### HTTP · 6 entries

| ID | Issue and concrete source | Public evidence and independent outcome |
|---|---|---|
| H1 | API choice, `main.grl:8–13,47–57,99–108` | B/standard-library.md:77–89 and D/reference.md:1442–1455 distinguish `socket` from `net` and spell out the operations. Bind, reads, writes and close passed `test_native`. |
| H2 | Wake without cancellation, `:39–42,103–108` | B/concurrency.md:462–486 and B/standard-library.md:114–118,125–135 describe this borrow, wake and join order. `drain` rejected fresh connections yet completed every held response; `test_linear` required close even after shutdown. |
| H3 | Flush, `:102` | B/host-io.md:26, B/standard-library.md:434–435 and D/reference.md:107 specify unbuffered stdout. `live` read a whole line through a pipe before the first connect. |
| H4 | Byte formatting, `:9–13,30–36` | B/bytes-and-text.md:138–153,228–234 distinguishes text and byte sinks. `routes` compared raw body and length, including multibyte and long messages; no lossy conversion. |
| H5 | Idle reads, `:49–57,82–87` | B/concurrency.md:520–522 warns of the delay, B/standard-library.md:243–263 documents elapsed milliseconds. `test_idle` observed 3.002 s; a separate client made progress. |
| H6 | Search lacked filenames | Replay of child tool sequence 6, `rg ... --no-heading -I -r '$0'`, versus `-H` returned the same 13 lines after removing filename prefixes and sorting. Explicit `-I` suppressed filenames, not a Grail diagnostic or missing text. See `verify/http_server/search.{unnamed,named}`. |

### B-tree · 9 entries

| ID | Issue and concrete source | Public evidence and independent outcome |
|---|---|---|
| T1 | Recursive storage, `main.grl:12–16` | B/records-and-vectors.md:38–47 explicitly allows vector indirection. Recursive `validate` passed at up to eight levels, no extra box. |
| T2 | Bound and constructor syntax, `:2,99–100,113` | B/generics.md:9–19,72–80 documents `use order;` and type arguments on the type. Both original and three extra specializations built. |
| T3 | Natural comparison on borrowed keys, `:24–32` | B/generics.md:235–245 and D/reference.md:779 provide borrowed `<` and `==` from `Ord`. Owned-string and numeric lookups and all traversal checks passed; no manual trait call or additional bound. |
| T4 | NaN/zero equivalence, `:26–30` | B/generics.md:245–248 and D/reference.md:779 distinguish IEEE equality from order. After ruling out the forward `<`, the reverse comparison handles NaN. `driver.txt:85–98` replaced both NaNs as one key and both zeros as one, with NaN last. |
| T5 | Move and replace, `:51–68,113–115` | B/records-and-vectors.md:61–79 and B/ownership.md:215–218 cover `split_off`, `pop` and `mem::replace`. Per-key old values, subtree ranges and live allocations checked in `test_splits`. |
| T6 | Optional return borrow, `:35–44,121–123` | B/ownership.md:233–243 and B/enums-and-errors.md:145–149 explain receiver lifetime and `(&V)?`. Positive lookups and `borrow.grl:134–136` (E0008 when mutating before last use) agree. |
| T7 | Recursive stateful callback, `:80–90,125–127` | B/closures.md:165–173,221–232,284–291 spells out forwarding `&mut FnMut`. Ordinal and value assertions pass through each recursion level. |
| T8 | Nonconsuming option test, `:107–119` | B/enums-and-errors.md:347–353 and D/reference.md:1020–1023 specify borrowed `is_none()`. `stress` got every owned old value back while preserving the count. |
| T9 | Owned literals, `:158–166` | B/bytes-and-text.md:26–33 explicitly lists `[]string[...]`; B/collections.md:210–212 covers cloning. `strings` retained its independent 511-key oracle through inserts and replacements. |

### Codec · 1 entry

**P1 — wire convention** (`TASK.md:4–6`; `main.grl:21–24,40–44,52,75,81`). B/bytes-and-text.md:249–262 and D/reference.md:190–203 define endian operations and preconditions, not this application protocol. The independent wire test passed for exactly the declared fields, canonical 0/1 Ack encodings, a nonzero Ack byte on decode and trailing data. The brief does not require an additional payload, strict end-of-input check or new error variant. This is specification latitude, not a missing Grail guarantee. Checked conversion is documented at B/enums-and-errors.md:43–49 and D/reference.md:262–279; allocation and slicing at B/records-and-vectors.md:301–307 and D/reference.md:1166. The negative controls below also verify those boundaries.

### CLI · 5 entries

| ID | Issue and concrete source | Public evidence and independent outcome |
|---|---|---|
| C1 | Two C words for a view, `main.grl:13–15` | D/ffi.md:49,56,71–83,227–232 describes pointer then length and writable record. `test_abi` matched the C layout and all three calls, including length and high-bit bytes. |
| C2 | Writable storage, `:22–24` | B/ffi.md:46–52,122–131 and D/ffi.md:507–513 distinguish storage from initialization. The actual out-call succeeds and a premature read at `before.grl:23` fails with E0006. |
| C3 | Recoverable raw-path I/O, `:17–19` | B/host-io.md:20–37,61–66,119–138, D/reference.md:999–1019 and D/style.md:168–178 support byte arguments, fallible read and context. `test_files` distinguishes invalid bytes from U+FFFD; `test_errors` confirms stderr and status 1. |
| C4 | Relative archive, `:13–15` | B/ffi.md:397–404, D/ffi.md:21–26 and D/style.md:444–452. `build --no-cache` linked from `work/clib_cli` to `verify/clib_cli/submitted`; the release build also invoked the original source from a different directory. No extra link flags. |
| C5 | Wrapper escaping | Child sequence 10: compiling the original non-raw Python wrapper under warnings reproduced `SyntaxWarning` for `\(`. The actual shell search for `arg_bytes\(1\)` and related forms succeeded (8 hits). `verify/clib_cli/{wrapper.log,search.log}`. This predates any compiler invocation in that command. |

## 6. Coordinator controls and exceptions

### Deliberate negative tests

From the corresponding `verify/<task>/` with the isolation prefix: `"$C" check --no-cache NAME.grl` for each example below returned 1. Full outputs are adjacent `NAME.diag` files. These are deliberately changed copies, **not** submitted programs.

| Task / file:line | Change and observed diagnostic | Decision |
|---|---|---|
| HTTP `lose_stream.grl:55`, `lose_listener.grl:109` | Removed one cleanup each. E6202 names the unconsumed owner, declaration and offending exit, with cleanup advice. | Expected, B/cleanup-and-boundaries.md:261–283 and B/standard-library.md:310–313. |
| Tree `borrow.grl:135` | Insert while an earlier `get` borrow is still used. E0008 identifies the original borrow, conflict and last use. | Expected; the lifetime is enforced. |
| Codec `alloc.grl:1:34` | Mutable vector growth in `$no_alloc`. E6221 provides `main → rt_new → rt_alloc_unzeroed` and non-allocating alternatives. | Expected, B/refinements.md:283–289. |
| Codec `short.grl:1:50` | `$strict` read without proof. The message includes the exact width/offset predicate, the required operation, missing evidence and call site. | Expected, D/reference.md:199–203. The internal path in the message was not consulted. |
| CLI `before.grl:23`, `unsafe_call.grl:27`, `non_c.grl:15` | Read storage early (E0006), removed unsafe block (E0020), removed `$c` (explicit admissible out-parameter types). | Expected, D/ffi.md:498–513,598–606. Each points to the relevant operation or declaration. |

For the non-strict `verify/zero_alloc_codec/contract.grl:1–2` control only, `"$C" build --no-cache --deny-warnings contract.grl -o bad-dbg` and the corresponding `--release` build succeeded. Executing each with core dumps disabled produced `SIGABRT` (Python return −6) and `error: refinement violated: (4 <= self.len()) && (at <= self.len() - 4)` as documented. The submitted decoder returns its typed errors instead. No misleading or missing actionable diagnostic was established.

### Investigation of apparent failures

1. **Constant vector control.** The first codec harness expected `literal.grl:1` (`v := []u8[1, 2]`, never mutated) to be refused. `"$C" check --no-cache --report effects literal.grl` returned 0 and allocation 0. Callgrind found no allocator call. B/refinements.md:283–285 explicitly permits this exact static literal. The corrected growing-vector control above fails as required. `first.log`, `literal.probe`, `literal.cg`. No Grail issue.
2. **Verifier mistakes.** Tree harness `stress.grl:201` initially indexed with `&u64`: E0004 gave expected `u64`, found `&u64`. B/iteration.md:3–6 documents dereferencing; `keys[rank.*]` corrected the harness. Python's UTF-8 CLI command logger initially rejected surrogate escapes in raw filenames; the logger now uses `backslashreplace` without changing the argument bytes. Early logs are under `verify/<task>/first.log`. These were verifier errors, not tester edits or documentation gaps.
3. **Dynamic loader and Valgrind.** `verify/http_server/first.vg` shows the mandatory `memcmp` redirection was unavailable in `ld-linux-x86-64.so.2` before guest execution. The system debug-symbol client could not supply matching symbols. No host configuration or binary was changed. The `--vgdb=no` Callgrind alternative and the native allocation counter measured the requested resources, without claiming equivalent general invalid-access coverage.
4. **Two retained descriptors.** An initial assertion of exactly three inherited descriptors at exit was too broad (`cg-attempt.log`). `cd verify/http_server; python3 fdcheck.py` shows one stable `anon_inode:[io_uring]` and one `anon_inode:[eventfd]` after the runtime starts waiting for I/O. They are present across repeated requests, not acquired per stream. The final Callgrind test identifies the actual two descriptor numbers against the running process, requires exactly this pair, one reactor open, and checks every application socket close. No additional descriptor was waived. B/standard-library.md:114–118,310–313 and B/concurrency.md:473–486 require the listener and streams to be released, not process-wide reactor teardown before kernel process cleanup. No growth, leaked socket or Grail guarantee violation established.

### Submission-only observations (non-Grail)

- **HTTP** (`main.grl:5–6,30,49–97,104`): literal echo path without query or percent decoding; one request per connection, 64 KiB head cap and three-second read/write limits. The parser consumes Content-Length, not chunked bodies, and implements no `100-continue` handshake. The loop ends on any accept error. These are boundaries of this small server, not claims of complete HTTP conformance. The brief asks for specific routes, response framing, concurrency, drain and ownership; none of those tests failed.
- **Codec** (`:21–24,75,81`): fixed fields, trailing bytes allowed and nonzero decoded as true, as discussed in P1. **CLI** (`:19`): reads the whole file; no out-of-memory claim. **B-tree** (`:93–128`): insertion/lookup/traversal, not deletion or persistence. None is scored as a language defect or a failure to implement the brief.

## 7. Evidence index and final decision

The checked manifests, verification log inventory and handoff text hashes are under `audit/`. The report digest is computed externally after writing the report. Selected receipt hashes:

```text
9fb8541387b87eab4dcc26f1c8108251461e985d49983aec5f9821ae087cabea  audit/launch.json
0542b5765cdf208d4ed792ea62bcbe7919388f14e2d716d3fca207f929c0142a  audit/sessions.json
0beb6b2036c1ef3b79a3abe0de7ba5f6149dd9ba1b9df7a64ce1dc803bc9d32d  audit/input.sha256
6d8fd8775fced3432529ffe56a6691907b47e3e31e9d3e4c0ddfa25689b3c228  audit/fixture.sha256
719252f88de8f883fc7569cab057f579ea643f792d5da545a77719689a0cf5c2  audit/public.sha256
686b0bbe3a5002f22d747ae290caa65c4671532b66f786158acfb59ab9622cb5  audit/handoff.sha256
1d38c69a1ce0e57363a9e4e3ccdbc02d6aee1912834f21932e31a8b00a5efd19  audit/handoffs-text.sha256
c0ee8ac104d3ff2b39f75698fb9d722a8a37c844414d4fcba78f91a677e01c91  audit/checks.json
d25a9bdddf21ac97962d19d372d692285ef4a944adfcb69669d0dca992aa0ddd  audit/quality.log
b515bd74379864407e0dfed48ad9951b985a5bb067d6c78e03704ec7e3e3f863  audit/verification.sha256
```

**CLEAN** follows from 4/4 official, 4/4 independent, 12/12 source checks, zero control breaches, and zero verified Grail findings in the four counted classes. No finding was dismissed solely because the original tester marked it `none`.

---

# Appendix · Verbatim tester handoffs

Each block below is the corresponding session's final text, not an edited summary. The surrounding separators are editorial; the text within is unchanged.

## Handoff — HTTP/1.1 server

**Complete.** Implemented and verified `/home/shulgin/grail/.work/p9-astra-t50/work/http_server/main.grl` (109 lines). The work directory contains only `main.grl`. Formatting, warning-denying checks, native compilation and live loopback tests all passed.

### Implementation

| Requirement | Source | Implementation |
|---|---|---|
| Ephemeral IPv4 loopback listener | `main.grl:99–102` | `socket::bind(&addr, 0, false)` and unbuffered `println` |
| HTTP/1.1 response framing | `main.grl:8–14` | Byte-accurate `Content-Length`, `Connection: close`, CRLF framing |
| Health, echo, shutdown, fallback | `main.grl:16–45` | Method and path dispatch with the specified status codes and bodies |
| Concurrent connections | `main.grl:103–107` | One scoped task per accepted stream |
| Graceful shutdown | `main.grl:39–42,103–108` | Shutdown wakes the acceptor without cancelling handlers; scope waits for completion |
| Linear resource cleanup | `main.grl:48,108` | Deferred stream close on every ordinary exit; listener closed after scope completion |
| Fragmented requests | `main.grl:47–97` | Incremental header reads, delimiter overlap detection and declared body consumption |

### Exact commands

All operations ran remotely through `borg.exec(..., host="archlinux")`, using this exact prefix on every command:

```sh
export H=/home/shulgin/grail/.work/gate4-259a26402/checkout C=/home/shulgin/grail/.work/gate4-259a26402/checkout/.work/native/a969866d0e2e68092275992a/grail R=/home/shulgin/grail/.work/p9-astra-t50 B=/home/shulgin/grail/.work/p9-astra-t50/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/http_server" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
cd "$R/work/http_server" || exit 1
```

Initial compiler check:

```sh
"$C" check main.grl --deny-warnings
```

The first draft passed without any compiler errors or warnings.

```text
ok
    Finished check in 1.05s (9 cached, 9 checked)
```

Formatting and initial build:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
```

Final uncached verification and tests:

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/server"
python3 "$TMPDIR/test.py" "$TMPDIR/server"
python3 "$TMPDIR/drain.py" "$TMPDIR/server"
ls -la .
```

Final compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t50/tmp/http_server/server
    Finished /home/shulgin/grail/.work/p9-astra-t50/tmp/http_server/server in 2.62s (1 compiled)
```

All commands exited 0. No compiler diagnostics.

### Test evidence

Both test scripts are my own and remain in the private `$TMPDIR`. They start the submitted native executable, read its piped stdout, use IPv4 loopback sockets, compare complete response bytes through EOF, and check process termination.

Final run, verbatim:

```text
LISTEN 42587
health, echo (empty, slash, literal escapes, UTF-8, 60k, query), 7 unmatched routes OK
fragmentation + split 100000-byte POST OK
bad/oversize requests and early disconnects OK
180 requests, 24 client workers, plus a stalled client OK
bye; new connect refused; stalled client completed OK
exit: 0 extra stdout: b'' stderr: b''
LISTEN 33831
idle closed after 3.002s
exit: 0 extra stdout: b'' stderr: b''
LISTEN 42353
two accepted shutdown POSTs with split bodies, eight in-flight echo responses OK
exit: 0 extra stdout: b'' stderr: b''
LISTEN 35771
1200 connections + shutdown OK
exit: 0 extra stdout: b'' stderr: b''
```

The same suites also passed before the uncached rebuild.

The most important shutdown test deliberately held an incomplete echo request open, completed 180 other requests, requested shutdown, verified that a new connection was refused, then completed the original echo request and received its correct response before the server exited.

### Newcomer friction and issue log

**No compiler bugs, missing required documentation, misleading diagnostics, compilation failures, runtime failures, failed tests or Grail source workarounds encountered.** The first implementation checked successfully; subsequent source changes consisted solely of compiler formatting.

The following were the actual decisions or uncertainties I encountered. I classify them individually rather than treating normal API discovery as defects.

1. **Category: none — choosing the networking API.**  
   Initially needed to distinguish `net` from `socket`. `$B/standard-library.md:77–89` explicitly identifies `socket` as the recommended public API and explains why `net` is inappropriate for this server. `$H/docs/reference.md:1442–1455` supplies the exact signatures. Resolved directly with `socket::bind`, `accept`, `read`, `write_all_timeout`, `shutdown` and `close` (`main.grl:8–13,39–42,47–57,99–108`). No workaround.

2. **Category: none — immediate shutdown versus cancelling active handlers.**  
   Needed to establish whether a borrowed listener could wake an indefinite accept without invalidating existing streams. `$B/concurrency.md:462–486` provides an almost exactly applicable `serve_direct` example, including the capture lists and ordering of close. `$B/standard-library.md:114–118,125–135` explains the underlying behavior. Used:
   ```grail
   listener.shutdown().ignore();
   ```
   and:
   ```grail
   handlers.spawn([move stream, &listener] || handle(stream, &listener));
   ```
   See `main.grl:41,105`. The live drain tests confirmed the documented behavior.

3. **Category: none — explicit flush requirement.**  
   Checked whether an explicit stdout flush was needed. `$B/host-io.md:26`, `$B/standard-library.md:434–435` and `$H/docs/reference.md:107` establish that `println` is unbuffered. `main.grl:102` therefore uses:
   ```grail
   println(f"LISTEN {listener.port()}");
   ```
   Every test process observed the line through a pipe before opening client connections. No workaround.

4. **Category: none — bytes versus UTF-8 formatting.**  
   Needed to preserve arbitrary echo bytes rather than format a byte slice as text. `$B/bytes-and-text.md:138–153,228–234` documents byte-oriented splitting and raw interpolation into a byte-vector sink. `main.grl:9–13` uses `[]u8` and `out.write_fmt(...)` with `{body}`. This worked directly, including the UTF-8 and 60,000-byte echo tests.

5. **Category: none — idle clients potentially preventing termination.**  
   `$B/concurrency.md:520–522` explicitly warns that an idle client can indefinitely hold shutdown open. `$B/standard-library.md:243–263` documents monotonic elapsed milliseconds. `main.grl:49–57,82–87` applies a cumulative three-second request-read deadline rather than restarting a full timeout on every fragment. The live idle-client test measured 3.004 seconds initially and 3.002 seconds in the final run.

6. **Category: none — own search presentation mistake.**  
   One documentation search used `-I`, suppressing filenames:
   ```sh
   rg -n -i 'flush|stdout|http::|http/1.1' "$B"/*.md "$H/docs/"{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md --no-heading -I -r '$0'
   ```
   This made the matching line numbers less convenient to attribute. Confirmed the relevant locations with:
   ```sh
   nl -ba "$B/standard-library.md" | sed -n '43,57p;228,255p;428,440p'
   nl -ba "$B/host-io.md" | sed -n '23,30p'
   ```
   No compiler involvement or source impact.

For items 1–5, the exact compiler command validating the initial implementation was `"$C" check main.grl --deny-warnings`; output was `ok`, with no diagnostics. No corrective compiler-error transcripts exist.

### Residual concerns

- The implementation bounds the request head at 64 KiB and uses a three-second cumulative read deadline and a three-second write timeout. These are deliberate safeguards, not requirements specified by the assignment.
- Echo returns literal path bytes after `/echo/`, excluding the query string; it does not percent-decode. The brief does not specify URL decoding.
- This is a focused one-request-per-connection server, not a general HTTP implementation. It consumes `Content-Length` bodies but does not implement chunked request decoding or `Expect: 100-continue`.
- The accept loop follows the documented direct-shutdown example and exits on any accept error, not only shutdown-related errors.
- Linear cleanup passed the compiler's checks and repeated connection tests. I did not perform independent descriptor-table or heap instrumentation, so I am not claiming an instrumented leak measurement.

### Compliance

Used only the designated assignment, permitted public documentation, own work directory, private temporary directory and supplied compiler. All shell, file, build, search and test operations were remote through the required wrapper; network tests contacted only my own loopback server. No supplied files were overwritten, no checkout files were modified, no peer or external reference was consulted, and no commits were made.

---

## Handoff — generic_btree

**Completed successfully.** The standalone, formatted Grail source is at:

`/home/shulgin/grail/.work/p9-astra-t50/work/generic_btree/main.grl`

The work directory contains only `main.grl` (176 lines, 5,052 bytes).

### Implementation

- Generic `BTree<K: order::Ord, V>` with minimum degree 3, recursive nodes, and bottom-up splitting.
- All requested methods, including borrowed `get` and an in-order callback traversal.
- Natural generic `<` and `==` comparisons, without manual comparison-interface calls.
- Owned keys and values, with no `Copy` or `Clone` requirement on either generic parameter.
- Both required instantiations and their assertions in `main()`.

### Verification

| Check | Result |
|---|---|
| `fmt --check` | Passed |
| Uncached `check --deny-warnings` | Passed, `ok` |
| Development build and execution | Passed, exit 0 |
| Release build and execution | Passed, exit 0 |
| Exact stdout comparison | Passed in both builds |
| Program stderr | Empty in both builds |
| Additional structural and generic stress tests | Passed |

Exact program stdout, including a terminating newline:

```text
OK u64=50 str=10 sorted=true
```

Both executions produced 29 bytes on stdout and zero bytes on stderr.

### Exact commands

All commands were executed remotely through `borg.exec(cmd, host="archlinux")`, with this exact prefix on every invocation:

```sh
export H=/home/shulgin/grail/.work/gate4-259a26402/checkout C=/home/shulgin/grail/.work/gate4-259a26402/checkout/.work/native/a969866d0e2e68092275992a/grail R=/home/shulgin/grail/.work/p9-astra-t50 B=/home/shulgin/grail/.work/p9-astra-t50/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/generic_btree" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
cd "$R/work/generic_btree" || exit 1
```

Initial check:

```sh
"$C" check main.grl --deny-warnings
```

The first complete implementation passed immediately, reporting `ok` and `Finished check in 0.63s (3 cached, 10 checked)`.

Formatting, uncached checking, development build and output verification:

```sh
set -e
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/tree"
printf '%s\n' 'OK u64=50 str=10 sorted=true' > "$TMPDIR/expected"
"$TMPDIR/tree" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr" || { rc=$?; cat "$TMPDIR/stdout" "$TMPDIR/stderr"; exit "$rc"; }
cat "$TMPDIR/stdout" "$TMPDIR/stderr"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
ls -la .
```

Release verification and final checks:

```sh
set -e
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/tree-release"
"$TMPDIR/tree-release" > "$TMPDIR/release.out" 2> "$TMPDIR/release.err" || { rc=$?; cat "$TMPDIR/release.out" "$TMPDIR/release.err"; exit "$rc"; }
cmp "$TMPDIR/expected" "$TMPDIR/release.out"
test ! -s "$TMPDIR/release.err"
cat "$TMPDIR/release.out"
wc -c "$TMPDIR/"{stdout,stderr,release.out,release.err}
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
ls -la .
```

All exited 0. No compiler warnings or errors.

### Additional private tests

I wrote an independent Grail test body in `$TMPDIR/cases.grl`, appended it to a private copy of the implementation without the submission's `main()`, and built with checked overflow.

Reproduction commands using the retained private test body:

```sh
set -e
sed '/^fn main()/,$d' main.grl > "$TMPDIR/stress.grl"
cat "$TMPDIR/cases.grl" >> "$TMPDIR/stress.grl"
"$C" build "$TMPDIR/stress.grl" --deny-warnings --overflow=checked -o "$TMPDIR/stress"
"$TMPDIR/stress"
```

Exact test stdout:

```text
mode=0 height=7 count=4096
mode=1 height=6 count=4096
mode=2 height=6 count=4096
owned strings OK
float order OK
```

Exit 0. Coverage included:

- Empty-tree traversal and lookup.
- 4,096 distinct keys in ascending, descending, and permuted order, independently.
- Node occupancy, within-node ordering, child counts, and equal leaf depth.
- Missing keys between stored keys.
- All 4,096 overwrites per insertion order, including returned old values and unchanged lengths.
- Exact traversal keys and values.
- 512 owned string keys with owned string values, followed by overwrites.
- Floating-point ordering, two distinct NaN payloads, and signed zero.

### Newcomer friction and diagnostic log

**No compiler errors, warnings, runtime failures, formatter failures, or failed shell commands occurred.** No confirmed compiler bugs, missing documentation, language limitations blocking the assignment, or poor diagnostic messages to report.

The following were the actual points I needed to resolve as a newcomer. All were resolved from the permitted documentation before writing the corresponding code. I classify them as `none`, not defects.

| Category | Point of uncertainty and resolution | Source and documentation |
|---|---|---|
| none | Whether recursive generic child nodes required explicit boxing. A vector already supplies indirection, so `children: []Node<K, V>` works directly. | `main.grl:12–16`; `$B/records-and-vectors.md:38–47` |
| none | Where to put explicit generic arguments on a type's constructor, and how to import the qualified ordering bound. Used `use order;` and `Node<K, V>::new()`. | `main.grl:2,99–100,113`; `$B/generics.md:9–19,72–80` |
| none | Whether natural comparisons work through borrowed generic fields without consuming keys or adding `Copy`. Both `<` and `==` worked directly under `order::Ord`. | `main.grl:24–32`; `$B/generics.md:235–245` |
| none | Equality and ordering differ for NaN. After ruling out `entry.key < key`, used `entry.key == key || !(key < entry.key)` to retain total-order equivalence. This was an intentional generic correctness choice, not a compiler workaround. Independently tested. | `main.grl:26–30`; `$B/generics.md:245–248`; `$H/docs/reference.md:779` |
| none | Moving owned entries when splitting and returning an old value without cloning. Used `split_off`, `pop().expect(...)`, and `mem::replace`. | `main.grl:51–68,113`; `$B/records-and-vectors.md:61–79`; `$B/ownership.md:215–218` |
| none | Returning a borrowed value when a method has both a receiver and a key reference. The receiver lifetime is inferred, and `(&V)?` is the correct optional-reference spelling. | `main.grl:35–44,121–123`; `$B/ownership.md:233–243`; `$B/enums-and-errors.md:145–149` |
| none | How to forward a stateful callback repeatedly through recursive traversal without moving it. Used an outer `mut visit: FnMut(&K, &V)` and an inner `visit: &mut FnMut(&K, &V)`. | `main.grl:80–90,125–127`; `$B/closures.md:165–173,221–232,284–291` |
| none | Whether the returned optional old value could be inspected without consuming an owned string. `old.is_none()` borrows the option, allowing the same option to be returned. | `main.grl:107–119`; `$B/enums-and-errors.md:347–353`; `$H/docs/reference.md:1020–1023` |
| none | String literal ownership in a typed vector. `[]string[...]` provides the expected owned type, and `.clone()` preserves the separate test oracle. | `main.grl:158–166`; `$B/bytes-and-text.md:26–33`; `$B/collections.md:211` |

The exact compiler command covering all submission constructs was:

```sh
"$C" check main.grl --deny-warnings
```

Compiler result: `ok`, exit 0, no diagnostic messages. The private float-order test used the stress build command above and reported `float order OK`.

**Own mistakes:** None that produced a failed attempt or required a source correction.  
**Undocumented workarounds:** None.  
**Other rough edges:** None encountered. The rendered chapters were unusually directly helpful for this particular assignment, especially the explicit recursive-vector, generic-comparison, and recursive-callback guidance.

### Residual concerns

No known correctness issues remain within the requested scope. The structural stress tests provide additional evidence but are not an exhaustive correctness proof. Deletion, persistence, and concurrency were outside the brief and were not implemented.

### Compliance

Used only remote `borg.exec` for shell, file, compiler, and test operations, with the stipulated environment and working directory. Read only the assigned task, permitted documentation, and my own files. All scratch source, binaries, test outputs, and compiler cache remained in the private TMPDIR. No supplied files were modified, no checkout files were changed, no commits were made, and no external assistance or network access was used.

---

## Handoff — zero_alloc_codec

**Complete and verified.** Submitted `/home/shulgin/grail/.work/p9-astra-t50/work/zero_alloc_codec/main.grl` (123 lines, 3,419 bytes). It is the only file in the work directory.

### Implementation

- Lines 1–19: exact requested `Kind`, `Packet`, and `CodecErr` enums, with derived structural equality for packet and error verification.
- Lines 26–56: `$no_alloc fn encode` with big-endian writes and capacity checks before modifying the output.
- Lines 58–84: `$no_alloc fn decode` with checked `Kind::from_u8`, length guards, and typed errors.
- Lines 86–118: allocation-free verification using a stack `[64]u8`, three round-trips, independent expected-wire-byte comparisons, and all four requested error checks.
- Lines 120–123: allocation-free entry point printing the required success line.

Wire sizes are Ping = 5, Data = 8, Ack = 6 bytes.

### Exact verification commands

Every remote command used this exact prefix:

```sh
export H=/home/shulgin/grail/.work/gate4-259a26402/checkout C=/home/shulgin/grail/.work/gate4-259a26402/checkout/.work/native/a969866d0e2e68092275992a/grail R=/home/shulgin/grail/.work/p9-astra-t50 B=/home/shulgin/grail/.work/p9-astra-t50/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/zero_alloc_codec" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
cd "$R/work/zero_alloc_codec" || exit 1
```

Initial formatting and check:

```sh
"$C" fmt main.grl && "$C" check main.grl --deny-warnings
```

Passed on the first attempt. Compiler output:

```text
ok
    Checking [4/7] bytes
    Checking [5/7] order
    Checking [6/7] ops
    Checking [7/7] main
    Finished check in 0.12s (3 cached, 4 checked)
```

Full verification:

```sh
set -eu
ulimit -c 0
nl -ba main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" check main.grl --report effects
"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/codec-release"
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
for exe in "$TMPDIR/codec" "$TMPDIR/codec-release"; do
    "$exe" > "$exe.out" 2> "$exe.err"
    printf '%s exit=%d\n' "$exe" "$?"
    cat "$exe.out" "$exe.err"
    wc -c "$exe.out" "$exe.err"
    cmp "$TMPDIR/expected" "$exe.out"
    test ! -s "$exe.err"
done
ls -la .
```

### Test evidence

| Check | Result |
|---|---|
| Formatter check | Passed |
| Uncached check, warnings denied | Passed |
| Default build | Passed |
| Release build | Passed |
| Default execution | Exit 0; stdout 24 bytes; stderr 0 bytes |
| Release execution | Exit 0; stdout 24 bytes; stderr 0 bytes |
| Byte-for-byte stdout comparison | Passed in both builds |

Exact stdout in both builds:

```text
OK roundtrip=3 errors=4
```

The effects report confirmed zero allocation throughout. Exact codec summary lines:

```text
main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
```

`roundtrip`, `check_decode_error`, `verify`, `main`, and both generated equality implementations also reported `alloc 0`. The verification functions have expected assertion/panic paths; neither codec function reported a panic effect.

### Additional private boundary tests

Created `$TMPDIR/bounds.grl` from the submitted source with its entry point replaced by a separate test harness. The harness is retained in the private TMPDIR, not in the submission.

It exercises:

- All 256 possible one-byte discriminants: three known kinds must produce `TooShort`; all other 253 must preserve the offending byte in `BadKind`.
- Every shorter-than-required input and output length for each packet kind.
- Unchanged output on `BufferFull`.
- Exact-size output and untouched trailing sentinel bytes.
- Exact and padded input decoding.
- Maximum `u32`, `u16`, and `u8` values, zero sequence, high-bit sequence, and false Ack.

Exact build/run commands:

```sh
"$C" build "$TMPDIR/bounds.grl" --deny-warnings -o "$TMPDIR/bounds"
"$TMPDIR/bounds"
"$C" build "$TMPDIR/bounds.grl" --release --deny-warnings -o "$TMPDIR/bounds-release"
"$TMPDIR/bounds-release"
"$C" fmt --check main.grl && "$C" check main.grl --deny-warnings
ls -la .
```

Both boundary executions exited 0:

```text
OK kinds=256 bounds=3
OK kinds=256 bounds=3
```

The final formatter and warning-denied check passed again.

### Newcomer friction and issue log

**No compiler errors, warnings, runtime failures, formatter failures, unsuccessful language experiments, missing required documentation, or compiler workarounds encountered.** The first implementation compiled and passed. No own source mistakes required correction.

There was one specification decision, rather than a Grail defect:

**1. Wire convention not fully specified — category: `none`.**

- Assignment: `TASK.md:4–6` requires big-endian packets but does not specify Ack boolean byte interpretation, treatment of trailing bytes, or whether the Data `len` field describes additional transmitted bytes.
- Implementation: `main.grl:21–24, 40–44, 52, 75, 81`. Data encodes exactly its declared fields. Ack writes `0` or `1`, and decodes `buf[5] != 0`. A complete packet prefix is accepted with trailing bytes.
- Command: `"$C" check main.grl --deny-warnings`.
- Compiler output: successful check, no diagnostic. The private boundary tests also passed.
- Relevant docs: `$B/bytes-and-text.md:249–262`, `$H/docs/reference.md:190–203`. Those correctly explain byte-order operations and preconditions; the application-specific wire policy is naturally outside their scope.
- Resolution: used the straightforward fixed-width interpretation, with no new error variants or speculative payload storage.

**Other categories:** `doc`: none; `limitation`: none; `bug`: none; `poor-message`: none.

Documentation that directly enabled the implementation:

| Topic | Reference |
|---|---|
| Typed discriminants and checked conversion | `$B/enums-and-errors.md:43–49`; `$H/docs/reference.md:262–279` |
| Matching scalar payloads through shared references | `$B/enums-and-errors.md:219–227, 473–483` |
| Result handling and coalescing | `$B/enums-and-errors.md:173–185, 271–287`; `$H/docs/reference.md:1005–1011` |
| Stack arrays, slices, empty input, endian methods | `$B/cheatsheet.md:148–151`; `$B/records-and-vectors.md:301–307` |
| Nonallocating byte literals and assertions | `$H/docs/reference.md:106, 1166`; `$B/refinements.md:285–289` |
| Derived enum equality | `$B/methods.md:94–110` |
| Effects reporting | `$H/docs/reference.md:1128–1130, 1182–1184` |

### Residual concerns

No known correctness or build issue against the supplied brief. The only open assumption is the wire-policy interpretation described above. Allocation freedom was verified through Grail's checked effects and compiler report, not a separate runtime allocator instrumentation tool.

### Compliance

All shell, file, search, compilation, and test operations used remote `borg.exec` on `archlinux` with the required prefix. Used only the assigned task, own directories, permitted rendered documentation and public reference/style documentation, and the specified compiler by invocation. No other assignments, implementation sources, git history, peer communication, external references, or network access. No supplied files modified or deleted. Scratch, test sources, binaries, outputs, and cache are confined to the private TMPDIR. No commits.

---

## Handoff — `clib_cli`

**Complete.** Implemented and verified `/home/shulgin/grail/.work/p9-astra-t50/work/clib_cli/main.grl`. The source is formatted, passes checking with warnings denied, and builds successfully in both normal and release modes. All 13 automated cases passed in both builds.

### Implementation

| Source location | Implementation |
|---|---|
| `main.grl:4–11` | `$c struct MiniStats` matching `mini_crc.h:7–14`, including the padding field. |
| `main.grl:13–15` | Typed `extern "C" lib "libmini_crc.a"` bindings for all three exported functions. |
| `main.grl:17–19` | Retrieves the first raw-byte argument and reads the file using recoverable `fs::read`. |
| `main.grl:21–27` | Calls `mini_stats` and `mini_fnv1a64` inside small `unsafe` blocks, checking the statistics function's return status. |
| `main.grl:28–30` | Prints exactly the six requested fields in decimal, on one line. |

The CRC comes from `stats.crc32`, avoiding a redundant call to `mini_crc32`.

### Exact build and verification commands

Every remote command used the required prefix:

```bash
export H=/home/shulgin/grail/.work/gate4-259a26402/checkout C=/home/shulgin/grail/.work/gate4-259a26402/checkout/.work/native/a969866d0e2e68092275992a/grail R=/home/shulgin/grail/.work/p9-astra-t50 B=/home/shulgin/grail/.work/p9-astra-t50/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/clib_cli" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
cd "$R/work/clib_cli" || exit 1
```

Initial formatting, checking and build:

```bash
"$C" fmt main.grl && nl -ba main.grl && "$C" fmt --check main.grl && "$C" check main.grl --deny-warnings && "$C" build main.grl --deny-warnings -o "$TMPDIR/clib_cli"
```

Compiler output, excluding per-module progress:

```text
formatted main.grl
ok
    Finished check in 0.97s (7 cached, 10 checked)
     Linking /home/shulgin/grail/.work/p9-astra-t50/tmp/clib_cli/clib_cli (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t50/tmp/clib_cli/clib_cli in 0.89s (7 cached, 10 compiled)
```

Automated tests:

```bash
bash "$TMPDIR/test.sh"
```

Final uncached check, release build, tests and preservation verification:

```bash
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/clib_cli-release"
bash "$TMPDIR/test.sh" "$TMPDIR/clib_cli-release"
sha256sum mini_crc.h libmini_crc.a main.grl
ls -la .
```

Release compiler output, excluding per-module progress:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t50/tmp/clib_cli/clib_cli-release (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t50/tmp/clib_cli/clib_cli-release in 5.18s (7 cached, 10 compiled)
```

All verification command batches exited 0. No Grail compiler warnings, errors or linker failures occurred.

### Test evidence

The private Bash harness at `$TMPDIR/test.sh` independently computes byte statistics, reflected CRC-32 using polynomial `0xedb88320`, and FNV-1a 64-bit using its offset basis and prime. It compares exact stdout using `diff -u`, checks that successful runs have empty stderr, and checks that expected failures exit 1 with empty stdout and an appropriate stderr message.

Both binaries produced identical results.

| Successful input | Actual stdout |
|---|---|
| Empty file | `bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037` |
| `123456789`, with an extra argument | `bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148` |
| `00 FF 80 01`, filename containing a space | `bytes=4 sum=384 min=0 max=255 crc=3545776940 fnv=15593065530320791699` |
| Raw non-UTF-8 filename ending in `FF` | `bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646` |
| Distinct filename ending in UTF-8 U+FFFD | `bytes=2 sum=3 min=1 max=2 crc=3066839698 fnv=589729691727335466` |
| Every byte from 0 through 255 | `bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213` |
| 257 repetitions of every byte, absolute path | `bytes=65792 sum=8388480 min=0 max=255 crc=1833765888 fnv=3996612984281904677` |

The two distinct raw/UTF-8 filenames verified that argument retrieval does not silently replace invalid Unix filename bytes.

| Expected failure | Exit | Actual stderr |
|---|---:|---|
| No argument | 1 | `error: usage: clib_cli FILE` |
| Missing file | 1 | `error: cannot read file: missing: not found` |
| Empty path | 1 | `error: cannot read file: "": not found` |
| Directory | 1 | `error: cannot read file: .: is a directory` |
| Missing non-UTF-8 filename | 1 | `error: cannot read file: missing-\xff: not found` |
| Permission denied, mode `000` | 1 | `error: cannot read file: denied: permission denied` |

No tested error path aborted or crashed.

### Newcomer friction and issue log

**Grail findings: none.** No confirmed documentation defect, missing documentation necessary for this task, language limitation blocking the brief, compiler bug or poor compiler diagnostic. The first implementation compiled and passed checking without any corrective source edits. Formatting was the only subsequent source transformation.

For completeness, these are all the points I needed to resolve or verify:

1. **Category: none — mapping pointer-plus-length C arguments.**

   I needed to determine whether to declare separate pointer and length parameters or use a Grail byte view.

   Minimal source, `main.grl:15`:

   ```grl
   extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;
   ```

   `$H/docs/ffi.md:49,56,71–83,227–232` explicitly documents the two-word byte-view ABI, writable record pointer and automatic borrowing. The document even contains a `mini_crc32` example. No workaround was necessary.

   Verification: `"$C" check main.grl --deny-warnings` and the native build commands above. Both succeeded without diagnostics.

2. **Category: none — C output record initialization.**

   I checked whether the output record required an explicit initial value.

   Minimal source, `main.grl:22–23`:

   ```grl
   mut stats: MiniStats;
   status := unsafe { mini_stats(data, &mut stats) };
   ```

   `$B/ffi.md:46–52,122–131` directly explains and demonstrates this case. The declared storage is available for the C function to fill; fields are read afterward. No workaround or compiler error.

3. **Category: none — recoverable file errors and raw path arguments.**

   The brief requires non-crashing error handling. I specifically checked the difference between the available argument and file-reading APIs.

   Minimal source, `main.grl:17–19`:

   ```grl
   fn main() -> !() {
       path := env::arg_bytes(1).context("usage: clib_cli FILE")?;
       data := fs::read(path).context("cannot read file")?;
   ```

   `$B/host-io.md:20–37,61–66,119–138` explains raw arguments, `host::read_file`'s abort behavior, recoverable `fs::read`, and failure reporting from `main`. `$H/docs/reference.md:999–1019` documents `.context` on optional and result values, including the exit status. `$H/docs/style.md:168–178` recommends adding context at the reporting boundary.

   I used the documented recoverable APIs, not a workaround. Commands: `bash "$TMPDIR/test.sh"` and `bash "$TMPDIR/test.sh" "$TMPDIR/clib_cli-release"`. The six error cases above all behaved as intended.

4. **Category: none — static archive resolution and native testing.**

   The binary had to live outside the source directory without moving the supplied archive.

   `$B/ffi.md:397–404` and `$H/docs/ffi.md:21–26` explicitly state that relative archive paths resolve beside the declaring source. `$H/docs/style.md:444–452` recommends native verification for FFI and host I/O.

   Command:

   ```bash
   "$C" build main.grl --deny-warnings -o "$TMPDIR/clib_cli"
   ```

   The linker succeeded with no extra flags, package manifest, archive copying or path workaround.

5. **Category: none — my Python command-wrapper escaping mistake, resolved.**

   A documentation-search command contained the regex fragment `arg_bytes\(1\)` in a non-raw Python wrapper string. The remote search itself succeeded, but the wrapper emitted:

   ```text
   <borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
   ```

   The remote search command was:

   ```bash
   rg -n 'arg_bytes\(1\)|fs::read\(.*(context|\?\?|catch)|\.context\(|\?\? return error|\.show\(' "$B"/{cheatsheet,enums-and-errors,standard-library,introduction,cleanup-and-boundaries}.md "$H/docs/"{style,reference}.md 2>&1 | sed -E "s|$B/||g; s|$H/||g"
   ```

   I used raw Python wrapper strings thereafter. This was my wrapper quoting mistake, not a Grail issue. No Grail compiler output or applicable Grail documentation reference.

### Residual concerns

- `fs::read` loads the entire file into memory, consistent with the supplied C API accepting a contiguous buffer. Extremely large files and memory exhaustion were not tested.
- The defensive `mini_stats` failure branch was not forced: `mini_crc.h:18–20` documents failure for a null output pointer, whereas the implementation always provides valid writable storage.
- Verification was native on the assigned Arch Linux host. No other targets were tested.

No known outstanding defect against the assignment.

### Preservation and compliance

The final work directory contains only `main.grl`, `mini_crc.h` and `libmini_crc.a`. Both supplied files retained their original SHA-256 hashes:

```text
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  libmini_crc.a
```

Final submission SHA-256:

```text
a8dc1f0d443dc381e41dab1d21d90cdfd0dab3f63b4885bfb0c5b6b565c27655  main.grl
```

All shell, file, build and test operations used remote `borg.exec` on `archlinux` with the prescribed environment and directory prefix. Python served only as the remote execution wrapper. I used the assigned task, supplied files, permitted public documentation and exact compiler invocation. Binaries, cache, test harness and fixtures remain in the private TMPDIR. No commits, peer consultation, web access or changes to the compiler checkout.
