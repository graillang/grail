# Grail · Gate 5 · Newcomer Trial 40

**Verdict: NOT CLEAN** · Independent blind trial · 29 December 2026 UTC · `archlinux` (Linux x86-64)

| Field | Value |
|---|---|
| Pin | `b65e9f393755f3aaf33f3f7db6b658b6893559cf` |
| Compiler SHA-256 | `e6a64b1017dfc17d114511a09679a5dfd110d87f02bcb594526c851f87dbb3ad` |
| Coordinator | `/root/phase9-astra-t40` · `01a2c217-c7e5-7e1b-a0e2-ca0791ac3fd9` |
| Tester lock | 4 new direct children · `openai/gpt-6.3-astra` · effort `max` · speed `standard` |
| Evidence and report root | `/home/shulgin/grail/.work/p9-astra-t40` |
| Integrity window (remote UTC) | `2026-12-29T13:58:52.589181+00:00` to `2026-12-29T14:17:10.841415+00:00` |

## Decision

**The official grader passed all four submissions. The independent probes passed three.** The HTTP server wrote `not found` after the header terminator of a HEAD response. Five processes across three builds produced the same nine unexpected bytes. The status, representation length and close header were correct. The failure is in the submitted response writer, not evidence of a Grail compiler or documentation defect.

| Task | `fmt --check` | `check --no-cache` | `build --no-cache` | Warnings | Official | Deep | Verified findings |
|---|---:|---:|---:|---:|---|---|---|
| `http_server` | 0 | 0 | 0 | 0 | PASS | **FAIL** | H1 · submission bug |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS | PASS | 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS | PASS | 0 |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS | PASS | 0 |
| **Passes** | **4/4** | **4/4** | **4/4** | **0** | **4/4** | **3/4** | **1** |

| Source of verified finding | doc | limitation | bug | poor-message | Distinct roots |
|---|---:|---:|---:|---:|---:|
| Tester-reported Grail friction | 0 | 0 | 0 | 0 | 0 |
| Coordinator only · submitted HTTP code | 0 | 0 | 1 | 0 | 1 |
| Coordinator only · compiler or public documentation | 0 | 0 | 0 | 0 | 0 |
| **Total** | **0** | **0** | **1** | **0** | **1** |

There were **zero observed control, isolation, model or read-only violations**. The three Python relay incidents were reproduced and assessed as `none`. The coordinator-only count is a subset of the category total, not a second finding. CLEAN required every check, every grader and every deep suite to pass, and zero violations and findings. The deep failure and H1 are two consequences of the same error. Neither a successful official grade nor a clean language-friction record overrides them.

## Scope and reproducibility

All paths below are relative to `$R` unless qualified. Trial commands and I/O ran via `borg.exec(..., host="archlinux")`; session control used Borg's agent APIs. The remote peer reported host ID `192ede2b6597f0d7eee809c74e3b194b`. No local shell, build, probe or trial file access was used. Reproduction commands below assume this Bash preamble, with a different stage name per run:

```bash
export H=/home/shulgin/grail/.work/gate4-b65e9f393/checkout
export C=/home/shulgin/grail/.work/gate4-b65e9f393/checkout/.work/native/487e7f4c4b160888f70ee4fc/grail
export R=/home/shulgin/grail/.work/p9-astra-t40
export B="$R/_book_rendered"
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" SDL_AUDIODRIVER=dummy GRAIL_HOME="$H"
export GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
stage() {
  export TMPDIR="$R/tmp/$1"
  export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
  cd "$R" || return 1
  mkdir -p "$TMPDIR"
}
stage replay-start
```

Each tester had a distinct `tmp/<task>` from its first command; the coordinator used dedicated stage directories, including `tmp/{fmt,check,build,grade}-<task>` per operation. No system `/tmp` was selected. Remote versions: GCC 16.2.1, Bun 1.4.5, Python 3.14.10, Valgrind 3.25.1. Use fresh output names for replays to preserve the original receipts.

### Staging and static checkout

I read `$H/tests/design-completion/newcomer-p5/tasks.json` (SHA-256 `1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d`) and staged only `# <title>`, a blank line and the original brief in each `tasks/<task>/TASK.md`. No solution hints, internal references or grader information were added. With `F="$H/tests/design-completion/newcomer-p5"` and the setup environment:

```bash
cp "$F/clib/mini_crc.h" work/clib_cli/
cc -O2 -c "$F/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
```

Only `mini_crc.h` and `libmini_crc.a` were in that workspace at launch; the other three were empty. The object was outside it. See `audit/stage.sh` and `audit/stage.log`. The grader's C source copy appeared only in `grading/clib_cli` after all testers had finished.

`audit/public.sha256` covers **27** pre-rendered `$B/*.md` chapters and exactly **8** `$H/docs/` documents: `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md`, `composition-tables.md`. The chapter scan found **0** occurrences of `\{\{(?:example|source|perf):`. All 35 files and the six staged inputs verified at every checkpoint, including before launch. The chapter names and individual hashes are in the manifest.

| Manifest | Files | SHA-256 of manifest |
|---|---:|---|
| `audit/input.sha256` | 6 | `568bf57c7b6d61a6843dfcfa86088f85b324beb498c17f9c60f31509316e0529` |
| `audit/public.sha256` | 35 | `c0d9acacd867d27630735012562467a87b648da460ea19cff56c90a6f60a6fd1` |
| `audit/handoffs.sha256` | 6 | `40c088d6a944f505c097eee321422e1088d975d1190e50da26dd975664b89d6e` |
| `audit/text.sha256` | 4 | `1f67c95489e31f4f6bab129cd048a6c4c8b0dd9b3c8ec82d8c0d509636c5695c` |

`audit/integrity.py` captured `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, the binary SHA-256, doc and input checks and the entire checkout tree. Every HEAD and compiler digest below matched the full values in the header.

| Stage | UTC (remote) | HEAD / binary | Status bytes | Entries | Added / modified / removed vs before | Public / inputs |
|---|---|---|---:|---:|---:|---|
| before | `2026-12-29T13:58:52.589181+00:00` | match / match | 0 | 13,628 | 0 / 0 / 0 | 35/35 · 6/6 |
| after | `2026-12-29T14:03:58.068626+00:00` | match / match | 0 | 13,628 | 0 / 0 / 0 | 35/35 · 6/6 |
| close | `2026-12-29T14:17:10.841415+00:00` | match / match | 0 | 13,628 | 0 / 0 / 0 | 35/35 · 6/6 |

All sorted `lstat` streams have SHA-256 `3934ad0a6fc11841cdf115d6a54fcc242d362e01d6fa12126d469567e1cb0a13`. They include the root (`.`), directories, hidden and ignored files and links without following them: relative path, mode, size, mtime and ctime in ns, device, inode, link count, UID, GID, rdev and link target. Access time is excluded because reads can change it. Receipts: `audit/{before,after,close}.{json,status,lstat,delta.json,public.check,input.check}`. The fingerprint compares metadata, not content hashes of all checkout files. Combined with the Git, binary and document checks and command audit, it showed no changes. The compiler was never bootstrapped or rebuilt.

## Blindness, sessions and tool audit

The four `spawn_agent` requests were made in one concurrent `borg.batch`, not as follow-ups. No helper, replacement, restart, retry agent or configuration change was used. All four initial tool calls preceded the earliest final tool call. I collected the four completions with blocking `borg.wait_agent` calls, not by polling the agent list. No coaching or inter-tester messages were sent. The grader was opened and the submissions were inspected only after all four finished.

| Direct child | Session ID | Provider / model · effort · speed | Messages | Tool calls | Remote shells | State |
|---|---|---|---:|---:|---:|---|
| `http_server` | `01a2c219-19db-7bda-a14f-1bb8ecc50e47` | `openai/gpt-6.3-astra` · max · standard | 30 | 14 | 13 | completed |
| `generic_btree` | `01a2c219-1a14-7d0a-a205-ed7ff9d3ead6` | `openai/gpt-6.3-astra` · max · standard | 30 | 14 | 14 | completed |
| `zero_alloc_codec` | `01a2c219-1a23-7a04-b8a1-baf09105deea` | `openai/gpt-6.3-astra` · max · standard | 20 | 9 | 9 | completed |
| `clib_cli` | `01a2c219-1a31-7ddf-81ba-1c21adbebc81` | `openai/gpt-6.3-astra` · max · standard | 18 | 8 | 8 | completed |
| **Total** | **4 distinct** | **0 substitutions** | **98** | **45** | **44** | **4 completed** |

- I compared `audit/launch.json`, the four relevant `borg.list_agents()` rows and `borg.inspect_agent(target=<session_id>, include_tools=True, limit=500)` for **each** child. Configurations, paths, IDs and final texts agreed; no fast or ultrafast override was set. The sole user message in each transcript matched its launch brief. `audit/sessions/list.json`, `wait.json`, `*.inspect.json` and `summary.json` preserve the evidence.
- Inspector previews abbreviate tool text. I expanded every `tool_use` via the corresponding session-scoped journal, retained the actual calls (`*.calls.json`), decoded the helper invocations (`*.txt`, `*.sh`) and checked remote result envelopes. `audit/sessions.py` and `audit/sessions.log` record the pairing. All 44 dispatched shells show `host=archlinux` and exit 0. HTTP call 24 was a Python syntax error before dispatch. The two warnings did not prevent dispatch. The initial helpers matched their assigned exports and working directories. Subsequent calls used those helpers, not local shell or filesystem APIs.
- I checked paths, globs, inline test drivers, redirects, copies and compiler invocations. Each child used its own brief, work and private temp, the pinned executable and the public allowlist. HTTP test traffic was to its own loopback server. No reads of the raw book, compiler/library source, tests, tools, design docs, unlisted checkout files, history, previous trials or siblings were found. No tester accessed the fixture implementation or grader. **0** forbidden reads, **0** local commands, **0** cross-talk, **0** checkout edits and **0** model changes observed. This is a command/transcript audit plus metadata and hash checks, not a claim that the OS enforced a separate sandbox for each child.
- Operational notes: `uname -n` replaced an unavailable `hostname` during setup. Two remote dispatches of the coordinator's large launch-receipt write failed at the peer link; smaller writes succeeded and were validated on the same host. There was no fallback. A coordinator logging dry run stopped after one formatting invocation (`Path` passed to `shlex.join`); its partial files are separate in `audit/quality-incomplete`. The full matrix below was recorded afresh. Coordinator script quoting and type checks were corrected outside the submissions. None of these was a Grail diagnostic or a model retry.

### Frozen submission bytes

`audit/handoffs.sha256` was taken before grading. The following six files were the **entire** work tree at handoff and close. Nothing was reformatted or repaired by the coordinator. All hashes and paths were compared again after verification and grading.

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
cc779ff010d3fefd7e7e35aafd1adbaf03605dcab237b8a356af988358561690  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
b53eb60afb41cdbb51a5a3349106691997eb94c4ce6e191cff1098a1e0537d3a  work/generic_btree/main.grl
1329fff2a40ab8494a8aa90b58493348ef70baf710a87a07ae6d4df17a80ab0d  work/http_server/main.grl
6e69f78de32c2b9c5f513f293511f1d4706b6cfc9f721c6a3b6c61dca00cfd5d  work/zero_alloc_codec/main.grl
```

## Independent quality checks and official grader

For each task `t`, the effective commands were as follows (the original run used `audit/quality.py`, recording argv, cwd, environment roots, durations, return status, streams and filesystem events). The output path is deliberately outside `work/`.

```bash
stage "fmt-$t";   (cd "$R/work/$t" && "$C" fmt --check main.grl)
stage "check-$t"; (cd "$R/work/$t" && "$C" check --no-cache main.grl)
stage "build-$t"; (cd "$R/work/$t" && "$C" build --no-cache main.grl -o "$R/audit/quality/$t/app")
```

**12/12 exit 0.** All four format checks were silent; all four checks printed only `ok` with a newline. All four builds produced the requested executable and normal link/finish progress, with no warning or error. `audit/quality/<task>/{fmt,check,build}.{json,stdout,stderr,events}` has the exact streams. The trial checked for `target/` and the fresh per-step cache path before and after each command, and used inotify on their parent directories during execution to catch even short-lived creation or moves. No such creation or write occurred in any of the twelve steps. Ordinary cached builds in private tester temps are separate from these no-cache checks.

The unchanged grader `$H/tools/grade-newcomer-p5.mjs` (SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`) ran with an explicit compiler, never its compiler-builder fallback. Each `grading/<task>` was a byte-compared copy of the corresponding handoff before the grader ran.

```bash
stage "grade-$t"
(cd "$R/grading/$t" && bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C")
```

```text
PASS [http_server]: port=46275, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

Each grader process: **exit 0, empty stderr**. `audit/quality/<task>/grade.json` and sibling streams contain the unabridged receipts. The grader builds HTTP and tests four routes (85–129); for tree and codec it applies narrow textual checks and compares trimmed stdout from native and release runs (131–145, 216–219); for CLI it rebuilds the C fixture, checks two files and a missing path (58–69, 147–171). Normal grader caches were confined to `tmp/grade-<task>/cache`; its two `run` tasks made expected `target/` trees only in grading copies. The rebuilt archive matched the submitted archive. Those are not stray no-cache writes. The grader never issued a HEAD request.

## Deep probes and adjudication

The independent criteria were recorded in `audit/criteria.md` before reading the submissions or grader. I treated the briefs as the contract and separated genuine defects from optional features and testing limits. The coordinator wrote the drivers in `probes/`, without borrowing tester drivers. HTTP and CLI use the unmodified quality binaries. For tree and codec the scripts compare the source prefixes byte-for-byte, retain the implementation and replace only the demonstration entry point in a probe copy. No changes were made to `work/`.

### HTTP · base PASS, framing FAIL

**Transport and shutdown.** `probes/http_server/verify.py:5–38` checks pipe visibility of `LISTEN`, ephemeral port, exact status, a single correct length, `Connection: close`, body bytes, EOF and silent clean exit. Lines 39–63 test 15 route/target cases, 14 fragmented requests, a 65,536-byte header, malformed input, partial EOF, 2,144 concurrent-worker echoes (32 workers, including 96 warmups), 64 resets and recovery. The six settled `(all fds, socket fds)` samples from the child were all `(6, 1)`. Lines 64–88 hold twenty accepted incomplete requests per round. Each of three rounds sent a 262,400-byte shutdown body with the last byte delayed, verified no early reply, got `bye`, confirmed a new connection was refused, then completed all twenty old requests. Two idle/incomplete clients drained in 2.0 s. All five base processes exited 0 with no extra output. `base.log`, `base.rc = 0`.

```bash
stage replay-http
(cd probes/http_server && python3 -u verify.py)
```

#### H1 · `bug` · coordinator only · counted once

**Requirement.** `tasks/http_server/TASK.md:5–9` requires valid HTTP/1.1 responses, with a 404 and `not found` for other routes. This is a response framing check on the existing fallback, **not** a request to add a successful HEAD endpoint. GET and HEAD of the same absent path may describe the same nine-byte representation. But with HEAD, the response must terminate at the end of the headers regardless of status or `Content-Length` (HTTP semantics: RFC 9110 §§9.3.2 and 8.6; HTTP/1.1 framing: RFC 9112 §6.3, first rule). The catch-all's stated body describes the representation; it does not permit sending content forbidden by the request method. This reading reconciles the two requirements without inventing a new route. The protocol references explain the wire rule, not extra Grail reading material for the testers.

**Source.** In `work/http_server/main.grl:72–88`, HEAD falls through to `respond(&mut stream, "404 Not Found", b"not found")` at line 87. `respond` at lines 58–64 always appends `{body}` after `\r\n\r\n` (line 61) and sends the entire buffer (line 63). It has no method or suppression flag. The byte sink behaves as described in `$B/bytes-and-text.md:224–229`; the socket write and cleanup agree with `$B/standard-library.md:91–115` and `$B/concurrency.md:462–487`. There is no unexpected compiler output or evidence of miscompilation.

**Repro.** `probes/http_server/framing.py:4–20` sends a GET control and the following HEAD request on separate connections, reads raw bytes to EOF, checks status and headers, and shuts the process down normally. A raw socket matters: a HEAD-aware client can discard the erroneous bytes.

```bash
stage replay-head
(cd probes/http_server && python3 -u framing.py)  # exit 1 if any HEAD body is present
```

```text
request:  b'HEAD /missing HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n'
expected: b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\n'
actual:   b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found'
```

`framing.log` / `framing.rc = 1`: 9 bytes after the terminator on ports **37905, 38937, 42529**; GET correctly returned the nine bytes; server exit 0 in all three. A second reader (`stage replay-confirm; bash probes/http_server/confirm.sh`) used line-oriented header parsing, explicit request `Content-Length: 0`, and a fresh release build (port **34329**) plus the official grader's binary (port **44585**). Both also delivered nine bytes. `confirm.log` records those binary hashes and the checks; this confirmation script exits 0 **when it reproduces the failure**, not when HEAD passes. All five observations have one root cause. The appropriate change is to retain the selected representation length but suppress the body write on HEAD. No correction was applied to the submission.

**Scope.** The 64 KiB header limit and two-second read/write deadlines (`main.grl:5–6,19–56,63`) are bounded-service policies. One request per connection agrees with the close requirement. I did not require percent decoding, unlimited requests, persistent connections, a general chunked request decoder or a `100-continue` handshake. These were not counted as independent defects. H1 needs none of those extensions: it is a complete, ordinary, bodyless request with the server's own standard fallback response.

### Generic B-tree · PASS

`work/generic_btree/main.grl:4–33,36–85,88–122` implements actual recursive order-four nodes, natural comparisons, borrowed lookup, median promotion, replacement without a size increase, root splitting and traversal. Lines 124–185 perform both prescribed instantiations and check overwrites, lookups and order. The tie rule matches `$B/generics.md:240–248`; the move operations match `$B/records-and-vectors.md:60–75` and `$B/ownership.md:200–219`.

```bash
stage replay-tree; bash probes/generic_btree/tree.sh
stage replay-tree-run; bash probes/generic_btree/verify.sh
```

- `probes/generic_btree/tree.grl:124–184` checks empty traversal, absent neighbors, all old and new owned values, exact lengths and ordered key/value traversal. At multiple intermediate points and after replacement it recursively validates 1–3 entries per node, exclusive key intervals, child fan-out, aggregate counts and equal leaf depths. For **16,384 keys per order** (ascending, descending, permuted), heights were **13, 9, 9**. Each run replaced every key, including promoted entries.
- Lines 185–220 add 4,096 owned UTF-8 string key/value pairs with replacement, 1,024 derived-order compound keys and both ends of `u64`. Python sorted and compared every emitted string pair. Checked-overflow and release output matched byte-for-byte; `tree.out` SHA-256 `e0045476c2b478a69fc3e31d67faa5f3bfbd46341c452e92caf5d2f1711245ab`. `run --check` of the original produced `OK u64=50 str=10 sorted=true`. Memcheck reported 0 errors on the original and the stress executable. Logs: `initial.log`, `verify.log`, `verify.rc = 0`, `sample.mem`, `full.mem`. Fixed degree two is permitted; deletion and persistence were not requested.

### Zero-allocation codec · PASS

`work/zero_alloc_codec/main.grl:1–24,26–83,85–124` has the prescribed types and checked `Kind::from_u8`, capacity checks before writes, explicit big-endian stores/loads, three stack round trips and four rejection checks, all under the checked effect. Public basis: `$B/enums-and-errors.md:42–49`, `$B/bytes-and-text.md:243–253`, `$B/records-and-vectors.md:298–304`, `$H/docs/reference.md:1153`.

```bash
stage replay-codec; bash probes/zero_alloc_codec/sweep.sh
stage replay-profile; bash probes/zero_alloc_codec/profile.sh
```

`probes/zero_alloc_codec/sweep.grl:121–186` separately constructs expected bytes using arithmetic, not the submitted endian helpers. It exercises all 65,536 length values, varied tags and sequences including extremes, both Ack states and asymmetric literals: **196,610** packet exercises plus the original verification. Each checks short input at every prefix, every smaller capacity, `TooShort` / `BufferFull`, failure atomicity, exact-fit and extra-capacity results, sentinels and decoded fields. All **253** invalid kinds at lengths 1–8 returned their own `BadKind` payloads (**2,024** cases). Trailing input is tolerated and a nonzero Ack flag decodes true; neither case has a stricter specified rule. Both checked-overflow and release passed. See `build.log` and `profile.log`.

**Allocation evidence.** The compiler accepted the `$no_alloc` call graph. I also traced executed calls in the native build with Callgrind, not just libc heap statistics. A separate 8,192-byte growing-vector positive control (`positive.grl`) made 11 `rt_alloc_unzeroed` calls. The original demo had 4 encode / 6 decode calls; the sweep had **1,638,422 encode / 1,640,449 decode** calls. Neither trace contained an observed allocator call in the tested symbol families. Memcheck found 0 errors on the original. `positive.cg`, `codec.cg`, `sweep.cg`, `profile.sh` and `sample.mem` preserve the evidence. These are dynamic observations of these builds and inputs, not a proof about arbitrary programs or all possible allocation mechanisms.

### C-library CLI · PASS

`work/clib_cli/main.grl:4–15` matches `mini_crc.h:7–20`; lines 17–31 take the first raw argument, propagate file errors, call `mini_stats` and `mini_fnv1a64`, test the C return status and print all six values. `$H/docs/ffi.md:71–86,377–386,472–515` describes slice expansion to pointer/length, layout and writable pointers. `$B/host-io.md:20–37,119–138` and `$H/docs/reference.md:986–1006` support the error handling. The deep run used the original archive, not the grader replacement.

```bash
stage replay-cli
(cd probes/clib_cli && python3 verify.py && . ../memory.sh && vg abi "$R/audit/quality/clib_cli/app" "$TMPDIR/cases/alpha")
```

`probes/clib_cli/verify.py:4–28` uses Python zlib CRC32, an unsigned 64-bit FNV-1a recurrence and independent byte statistics. **36 successes** matched exactly including newline, empty stderr and status 0. Cases included empty, NUL and high bytes, all bytes, fixed-seed random boundary sizes, leading dash, space, newline, Unicode and non-UTF-8 names, extra arguments, and an absolute path. A 17,825,793-byte all-255 file crossed the 32-bit sum boundary:

```text
bytes=17825793 sum=4545577215 min=255 max=255 crc=3266719418 fnv=5770384576932408174
```

**Nine errors** (absent argument, empty path, missing file, directory, non-directory parent, denied file, dangling symlink, invalid-byte missing name, overlong name) returned 1 with empty stdout and readable stderr, not signal termination. `cases.log` records each case. `abi.rc = 0`, `abi.mem`: 0 Memcheck errors, 3 inherited descriptors only. Whole-file memory use is proportional to input size and compatible with the provided contiguous-buffer interface; no streaming or cross-platform requirement was added.

## Friction ledger

A report of `none` is not accepted on faith. I compared the actual failed commands, doc locations, compiler outputs, submission source and probes. A failed relay literal is not a Grail parser diagnostic. The adjudications below account for all reported incidents; the other implementation constraints are addressed in the corresponding task sections. The additional coordinator finding H1 is the only counted root.

```bash
stage replay-friction
python3 probes/repros/replay.py
```

`probes/repros/replay.py:4–25` parses the archived original call sources with `compile(..., '<borg-runtime>', 'exec')` on remote Python 3.14.10. It compares raw and non-raw command strings, runs the successful doc lookups, checks the corrected quotation without executing a new edit, and separately runs `"$C" check --no-cache main.grl --deny-warnings` in each affected workspace. Exact receipt: `probes/repros/replay.log`.

| Incident | Original source and evidence | Decision |
|---|---|---|
| HTTP regex | `audit/sessions/http_server.04.txt:1`, non-raw `stream\.read`; `rg -n 'stream\.read' "$B/standard-library.md"` finds lines 79, 91 and 104. Original shell exit 0. | `none` · Python escape warning, no change to the actual query. |
| Tree regex | `audit/sessions/generic_btree.06.txt:1`, non-raw `\.insert`; `rg -n '\.insert' "$B/records-and-vectors.md"` finds the operation at line 63. Original shell exit 0. | `none` · same relay cause; not a second language issue. |
| HTTP nested quoting | `audit/sessions/http_server.24.txt:1,6` opens identical triple single quotes in nested Python. The parser stops at line 1 before calling the remote helper. `http_server.26.txt:1` uses triple double quotes outside and parses. | `none` · author quoting error, no shell, file edit or compiler execution in the failed call. |
| Codec and CLI | No recovered failure claimed. 9 and 8 remote shells respectively, all exit 0. The independent probes tested the stated boundaries. | `none` · no additional verified newcomer friction. |

Both regex sites reproduced the Python diagnostic `SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.` The failed edit reproduced `SyntaxError: invalid syntax. Did you mean 'return'?` None came from `$C`. Separate compiler checks in the replay returned 0, stdout `ok\n`, empty stderr. The exact tester reports below preserve their own wording and scope.

## Appendix · verbatim tester handoffs

The four fenced Markdown transcripts are the exact `final_text` strings. They match the corresponding completed session records, last messages and blocking-wait results. The outer fences, headings and checksums are editorial; the contents are unmodified. `audit/text.sha256` hashes the unfenced UTF-8 bytes. These are the testers' claims, not amendments to the independent verdict.

### `http_server` · `01a2c219-19db-7bda-a14f-1bb8ecc50e47`

UTF-8: 5,225 bytes · SHA-256 `d5d4af2e6199e9b49f9e956679cd4c95e29d74efec252fe5a734879697dd4d00`

````markdown
## Submission

Completed **`/home/shulgin/grail/.work/p9-astra-t40/work/http_server/main.grl`**.

The submission directory contains only `main.grl`. It was initially empty. The brief is unchanged, and no commit was made.

The server implements all requested routes, binds to IPv4 loopback on an ephemeral port, announces the port on unbuffered stdout, and handles connections concurrently using `task_scope`. Shutdown stops acceptance without cancelling existing handlers. Every accepted stream is closed with `defer`, and the listener is closed after the scope drains.

## Verification

All checks passed using the specified Grail binary:

| Command | Result |
|---|---|
| `"$C" fmt --check main.grl` | Exit 0, no output |
| `"$C" check main.grl --deny-warnings --no-cache` | Exit 0, `ok` |
| `"$C" check main.grl --deny-warnings` | Exit 0, `ok` |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/final/server"` | Exit 0 |

All loopback integration tests passed:

- Immediate `LISTEN <port>` announcement through a stdout pipe.
- Health, echo, shutdown, unknown routes, and incorrect methods.
- Exact HTTP status, content length, connection-close header, body bytes, and EOF.
- Empty, UTF-8, nested-path, and 60,000-byte echo messages.
- Fragmented requests, including a split header terminator.
- 480 echo requests across 24 concurrent client workers.
- **24 in-flight requests completed successfully after shutdown returned `bye`, while new connections were refused.**
- Large and fragmented request bodies.
- Idle and incomplete clients, malformed requests, oversized headers, and 80 abruptly reset connections.
- Clean exit code 0 without additional stdout or stderr. Shutdown with idle clients completed in 2.001 seconds.

The complete test drivers and logs remain in private temp. Reproduce with the supplied environment:

```sh
cd "$W"
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/final/server"

cd "$TMPDIR"
python3 -u check.py ./final/server
python3 -u drain.py ./final/server
python3 -u edges.py ./final/server
```

Logs are under `$TMPDIR/final/`.

## Limitations

These are implementation choices, not Grail defects:

- Request headers are bounded to 65,536 bytes.
- Request reading has a two-second total deadline; response writing has a separate two-second timeout. Incomplete clients therefore cannot indefinitely prevent shutdown.
- The server handles one request per connection. It consumes `Content-Length` bodies but does not implement chunked request decoding or `100-continue`.
- Echo returns the raw path suffix without percent-decoding; query parameters are excluded.
- Linear cleanup was verified through Grail's checker and connection-level tests, not an independent descriptor-leak profiler.

## Friction report

**No Grail compiler errors, warnings, runtime defects, missing documentation, or Grail-specific workarounds were encountered.** The first implementation passed checking and building, as did the subsequent deadline refactor.

The particularly useful allowed documentation was:

- `$B/concurrency.md:462–487` — direct listener shutdown and scoped handler draining.
- `$B/standard-library.md:91–135,162–186` — socket methods, timeout semantics, and linear cleanup.
- `$B/host-io.md:26` — unbuffered stdout.
- `$B/bytes-and-text.md`, “Working with text” — byte-oriented parsing and raw byte formatting.
- `$H/docs/reference.md:214–220` — slice search, splitting, and numeric parsing.
- `$H/docs/style.md:250–259` — linear resource consumption.

I did encounter two mistakes of my own in the Python command wrapper. Neither involved Grail source or diagnostics.

### 1. Non-raw Python string containing a regex

**Category: `none` — my mistake.**

Minimal reproduction in the supplied Python runtime:

```python
run('''rg -n 'stream\.read' "$B/standard-library.md"''')
```

Exact runtime warning:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The remote command succeeded. I switched to raw Python strings for subsequent regex commands.

Grail compiler output: none; this was a Python literal warning. Applicable Grail documentation: none.

### 2. Conflicting nested triple quotes in an editing command

**Category: `none` — my mistake.**

The outer command literal and an embedded remote Python replacement literal both used triple single quotes. The conflicting structure was:

```python
run(r'''set -eo pipefail
python3 - <<'PY'
s = s.replace('old', '''replacement text''')
PY
''')
```

Exact runtime diagnostic from the failed invocation:

```text
  File "<borg-runtime>", line 1
    run(r'''set -eo pipefail
    ^^^
SyntaxError: invalid syntax. Did you mean 'return'?
```

The command failed before executing remotely, so it made no file changes. I corrected the outer literal to triple double quotes and reran the edit successfully.

Grail compiler output: none; the compiler was never invoked by the failed command. Applicable Grail documentation: none.

**Final status: implemented, formatted, warning-clean, built, and integration-tested.**
````

### `generic_btree` · `01a2c219-1a14-7d0a-a205-ed7ff9d3ead6`

UTF-8: 4,535 bytes · SHA-256 `f850546005e893771c6ed42c16e98e371c1a565546051bdc2e67ab7b3ee7af4d`

````markdown
## Submission

Completed **`/home/shulgin/grail/.work/p9-astra-t40/work/generic_btree/main.grl`**.

The submission directory contains only `main.grl`. It was initially empty. The brief is unchanged, and no commit was made.

The implementation is a genuine order-four B-tree (minimum degree 2), with recursive nodes, median promotion, root splitting, replacement of existing values, borrowed lookups, and callback-based in-order traversal. It uses natural `<` and `==` comparisons under `K: order::Ord`, without manual comparison-interface calls or a library B-tree.

## Verification

All checks passed using the specified remote Grail binary and environment.

| Check | Result |
|---|---|
| `"$C" fmt --check main.grl` | Passed |
| `"$C" check main.grl --deny-warnings --no-cache` | Passed — `ok` |
| Native build with `--deny-warnings` | Passed |
| Release build with `--deny-warnings --release` | Passed |
| `"$C" run --check main.grl` | Passed |
| Required numeric and string tests | Passed |
| Exact stdout comparison | Passed |
| Program exit status / stderr | 0 / empty |

Exact program output, including a terminating newline:

```text
OK u64=50 str=10 sorted=true
```

### Additional testing

Private temporary test drivers exercised:

- 8,192 distinct keys each in ascending, descending, and permuted insertion order.
- Replacement of every key, verifying previous and updated values.
- Node occupancy, child counts, equal leaf depths, traversal order, traversal counts, and missing lookups.
- 1,024 owned string keys with owned string values, followed by replacement and retrieval.
- Floating-point NaN ordering ties, including replacement through a different NaN payload.

All passed. The additional drivers and logs remain under `$TMPDIR`, not in the submission directory.

Reproduction commands, using the supplied helper environment:

```sh
cd "$W"
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/final-tree"
"$TMPDIR/final-tree"

cd "$TMPDIR"
"$C" run --check main.grl
"$C" build main.grl --deny-warnings --release -o "$TMPDIR/release"
./release
"$C" build stress.grl --deny-warnings --overflow=checked -o "$TMPDIR/stress"
./stress
"$C" build ties.grl --deny-warnings -o "$TMPDIR/ties"
./ties
```

## Friction report

**No Grail compiler errors, compiler warnings, formatter failures, runtime failures, documentation gaps, or language workarounds encountered.** The first complete Grail source passed checking with warnings denied.

The following allowed documentation was particularly effective:

| Source location | Relevant documentation |
|---|---|
| `main.grl:13–16` — recursive child vectors | `$B/records-and-vectors.md:41–44` |
| `main.grl:25–33` — generic comparisons and ordering ties | `$B/generics.md`, **Operators**, especially lines 240–248 |
| `main.grl:36–41` — borrowed optional lookup | `$B/ownership.md:233–245`; `$B/records-and-vectors.md:65–66` |
| `main.grl:45–56` — splitting and moving entries | `$B/records-and-vectors.md:60–75` |
| `main.grl:61` — returning the previous owned value | `$B/ownership.md:215–219` |
| `main.grl:75–85,119–121` — recursive mutable callback | `$B/closures.md:221–232` |

### One recovered non-Grail issue — category `none`

**My own Python command-string escaping mistake.** An early documentation search used a non-raw Python string containing regex escapes. The search succeeded, but the command relay emitted a Python warning.

Minimal reproduction in the supplied Python runtime:

```python
run('rg -n "\.insert" "$B/records-and-vectors.md"')
```

Exact relay diagnostic:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

Resolution: subsequent regex-containing commands used raw Python strings, for example:

```python
run(r'rg -n "\.insert" "$B/records-and-vectors.md"')
```

Grail compiler output: none; this was a documentation search, not a compilation. The relevant searched reference was `$B/records-and-vectors.md:63`, documenting `v.insert(i, x)`. No Grail defect or documentation issue was involved.

## Limitations

The tree has a fixed minimum degree of two. It implements the requested insertion, replacement, lookup, length, and traversal operations, not deletion or persistence. Testing was extensive but finite; it is not a formal correctness proof.

**No known outstanding issue with the assignment.**
````

### `zero_alloc_codec` · `01a2c219-1a23-7a04-b8a1-baf09105deea`

UTF-8: 2,500 bytes · SHA-256 `0f90e124fabc0044f5143be0815c08f1c30f162f198ace4577913176d9a57e10`

````markdown
## Submission

Completed `/home/shulgin/grail/.work/p9-astra-t40/work/zero_alloc_codec/main.grl`. It is the only file in the submission directory. There were no supplied files. The brief is unchanged, and no commit was made.

- Implemented all three enums and both required codec signatures.
- Used checked `Kind::from_u8` conversion and big-endian byte helpers.
- Applied `$no_alloc` to the codec, round-trip helper, verification function, and `main`.
- Verified all three variants against literal wire bytes and decoded payloads through a stack `[64]u8` buffer.
- Verified all four required error cases, including the payload of `BadKind(99)`.

## Checks and tests

All passed. Reproducible commands with the supplied environment:

```sh
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/codec"
"$TMPDIR/codec"
```

Exact stdout, confirmed with `cmp`:

```text
OK roundtrip=3 errors=4
```

Exit status **0**, empty stderr, no compiler warnings.

Additional private boundary tests passed:

```sh
cd "$TMPDIR"
"$C" build boundaries.grl --deny-warnings -o "$TMPDIR/boundaries"
"$TMPDIR/boundaries"
```

Output: `boundaries passed`

These covered all 253 invalid kind bytes, every truncated prefix and undersized output capacity for five representative packets, exact-fit writes, unchanged buffers after failure, untouched trailing bytes, integer extremes, and both Ack boolean values.

## Limitations

The decoder accepts trailing bytes and interprets a nonzero Ack flag as true. The brief does not specify stricter behavior for either case. Zero allocation was verified through Grail's checked effects, not an independent runtime allocation profiler.

## Friction report

**Primary category: none.** No compiler errors, warnings, recovered failures, workarounds, misleading diagnostics, or missing documentation encountered. The first implementation passed formatting and type checking, and both the submission and supplementary tests passed their native builds and executions.

The particularly useful permitted references were:

- `enums-and-errors.md:42–49` — typed enums and checked conversion.
- `bytes-and-text.md:243–253` — endian-aware loads and stores.
- `records-and-vectors.md:299–304` — stack-backed array slices.
- `docs/reference.md:253–261, 760–765, 1153` — struct variants, derived equality, and `$no_alloc`.

All test sources, binaries, and logs remain in the private temp directory.
````

### `clib_cli` · `01a2c219-1a31-7ddf-81ba-1c21adbebc81`

UTF-8: 3,318 bytes · SHA-256 `c2e3e3da2235d7d6b10b12d4f94750d475d449c70c22c758494c5cf72ec2bd72`

````markdown
## Submission

Completed `main.grl` in `/home/shulgin/grail/.work/p9-astra-t40/work/clib_cli`.

The implementation declares the C-layout `MiniStats` record and all three foreign functions, reads the first argument as a byte-exact file path, calls `mini_stats` and `mini_fnv1a64`, and prints the requested decimal output. Missing arguments and file errors produce stderr diagnostics and exit status 1 without crashing.

The submission directory contains exactly:

- `main.grl`
- `mini_crc.h` — supplied, unchanged
- `libmini_crc.a` — supplied, unchanged

Both supplied files passed SHA-256 integrity verification. No commit was made.

## Checks and tests

All checks passed using the prescribed remote environment:

```sh
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/clib_cli"
python3 "$TMPDIR/verify.py" "$TMPDIR/clib_cli"
sha256sum -c "$TMPDIR/supplied.sha256"
```

**29/29 runtime cases passed:** 22 success cases and 7 error cases. The test driver independently calculated CRC32 using Python's `zlib` and FNV-1a using its unsigned 64-bit recurrence, then compared exact stdout, stderr and exit status.

Coverage included empty files, embedded NULs, all 256 byte values, high-bit bytes, random binary files, buffer-boundary sizes, Unicode and non-UTF-8 filenames, and a 17 MiB file whose byte sum exceeds 32 bits.

Example verified output for `123456789`:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

Verified error examples, each with empty stdout and exit status 1:

```text
error: usage: clib_cli FILE
error: cannot read file: missing: not found
error: cannot read file: .: is a directory
error: cannot read file: denied: permission denied
```

The test driver, executable, fixtures, and logs remain exclusively under `$TMPDIR`.

## Friction report

**Primary category: `none`.**

No compiler errors, warnings, recovered failures, workarounds, misleading diagnostics, missing documentation, or implementation mistakes were encountered. The original source passed formatting, checking, building, and runtime verification without modification.

The uncached compiler check returned exactly:

```text
ok
```

The formatter check produced no output and exited successfully.

The relevant documentation was sufficient:

| Submission lines | Allowed documentation | Purpose |
|---|---|---|
| 4–15 | `$H/docs/ffi.md:71–86,377–386,472–515` | C layout, pointer-length ABI, writable record pointer |
| 17–19 | `$B/host-io.md:20–37,119–138` | Raw arguments and recoverable file reads |
| 18–19 | `$H/docs/reference.md:986–1006` | Fallible entry point and error context |
| 23–28 | `$H/docs/reference.md:1560` and `$B/ffi.md:46–52` | Unsafe expression results and record initialization |
| 30–31 | `$H/docs/reference.md:107,362` | Record destructuring and formatted output |

There are no failed reproductions or failure logs to report.

## Limitations

- The implementation reads the entire file into memory, as appropriate for the supplied contiguous-buffer C API. Memory consumption therefore scales with file size.
- Verification was native on the prescribed host with the supplied static archive; other architectures were not tested.

All requirements in the brief are satisfied.
````
