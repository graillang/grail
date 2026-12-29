# Grail · Gate 5 · Trial 41 — NOT CLEAN

**Independent blind newcomer trial** · `archlinux` · 2026-12-29 UTC (host clock)  
**Pin** `b65e9f393755f3aaf33f3f7db6b658b6893559cf` · **Coordinator** `01a2c22a-7178-7d27-8ba2-048d32a8d109`  
**Window** 2026-12-29T14:19:07.952716+00:00 to 2026-12-29T14:37:25.865036+00:00 · **Decision rule** all gates conjunctive; one verified finding is enough to fail.

## Decision

All four submissions passed the official grader. All twelve quality commands passed. The checkout stayed static, and the session audit found no control violations. **Three of four** submissions passed the full independent probes. The HTTP server passed the ordinary route and graceful-drain checks but failed two HTTP/1.1 requirements. Separately, a checked enum match retained a panic guard and a generic-constructor diagnostic suggested the wrong arity. These are four distinct findings, not four compiler bugs.

| Task | Official (rc) | `fmt --check` | `check --no-cache` | `build --no-cache` | Independent probes | Counted roots |
|---|---:|---:|---:|---:|---|---|
| `http_server` | PASS (0) | 0 | 0 | 0 | **FAIL** — HTTP boundaries | H1, H2 |
| `generic_btree` | PASS (0) | 0 | 0 | 0 | PASS | P1 (diagnostic control only) |
| `zero_alloc_codec` | PASS (0) | 0 | 0 | 0 | PASS | L1 (effect precision, not allocation) |
| `clib_cli` | PASS (0) | 0 | 0 | 0 | PASS | — |
| **Passed** | **4/4** | **4/4** | **4/4** | **4/4** | **3/4** | **4 roots** |

| Origin | doc | limitation | bug | poor-message | Unique findings |
|---|---:|---:|---:|---:|---:|
| Tester-reported, verified | 0 | 1 | 0 | 0 | 1 |
| Coordinator only: Grail | 0 | 0 | 0 | 1 | 1 |
| Coordinator only: submitted application | 0 | 0 | 2 | 0 | 2 |
| **Total** | **0** | **1** | **2** | **1** | **4** |

The **three coordinator-only** findings are included, not added again. Grail itself accounts for two of the four findings (no demonstrated compiler miscompilation). `none` is a disposition, not a counted category. A deep-probe failure is not an extra root. Even under a narrower reading that accepts only the grader's origin-form, non-HEAD examples, all four core suites would pass but the two Grail findings would still prevent CLEAN.

## 1. Pin, inputs and isolation

All paths below are on `archlinux` (Linux 7.3.7-arch1-1 x86_64; GCC 16.2.1, Bun 1.4.5, Python 3.14.10, Valgrind 3.25.1). Relative receipt paths start at `$R`. `B:` denotes a rendered chapter and `D:` one of the eight public files under `$H/docs`. Task source lines mean `$R/work/<task>/main.grl` unless specified otherwise.

```sh
export H=/home/shulgin/grail/.work/gate4-b65e9f393/checkout
export R=/home/shulgin/grail/.work/p9-astra-t41
export B="$R/_book_rendered" C="$H/.work/native/487e7f4c4b160888f70ee4fc/grail"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
# STAGE is unique per tester or coordinator operation, chosen before issuing commands.
export TMPDIR="$R/tmp/$STAGE"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" GIT_OPTIONAL_LOCKS=0
cd "$R" && mkdir -p "$GRAIL_CACHE_DIR"
```

All shell and trial filesystem work used `borg.exec(..., host="archlinux")`. No local shell, system `/tmp` scratch, compiler rebuild, source-tree edit, commit or compiler substitution. The remote shell prefix set isolation before work began. The coordinator used `PYTHONDONTWRITEBYTECODE=1` too. Tester scratch and cache roots were `tmp/<task>` and `tmp/<task>/cache`; verification, grading and probes used separate stage roots. This was an instructions-and-transcript trial, not an OS sandbox.

### Static checkout

Ran `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, SHA-256 of `$C`, and `python3 audit/static.py STAGE` checks (the script runs the Git and hash checks itself). Script, raw sorted snapshots, empty porcelain files, JSON diffs and stage logs are in `audit/`.

| Stage UTC | HEAD | Status bytes | Compiler SHA | `lstat` count | Added / modified / removed vs before | Public / inputs |
|---|---|---:|---|---:|---|---|
| before · 14:19:07 | exact pin | 0 | match | 13,628 | baseline | 35/35 · 6/6 |
| after · 14:25:50 | exact pin | 0 | match | 13,628 | 0 / 0 / 0 | 35/35 · 6/6 |
| close · 14:37:25 | exact pin | 0 | match | 13,628 | 0 / 0 / 0 | 35/35 · 6/6 |

- `$C` SHA-256, expected and measured each time: `e6a64b1017dfc17d114511a09679a5dfd110d87f02bcb594526c851f87dbb3ad`.
- Each `audit/{before,after,close}.lstat`: `1ce39022e8aadcbe2e784f68257510884553d3dfbbbd713222b2032bf824ae55`. One JSON record per sorted relative path including `.` and ignored/untracked build material. No symlink traversal. Fields: device, inode, mode, link count, UID, GID, rdev, size, blocks, nanosecond mtime and ctime, link target. Read-sensitive atime excluded. No difference in either pairwise comparison with baseline. These are metadata fingerprints, not content hashes of the entire checkout or a continuous syscall trace.
- `audit/public.sha256` (35 rows): `fc44f256f8cc1c93ce6b6bf37a4be58c6472bc243df5b3a422509a75e01d17ca`. Exactly 27 rendered `*.md` chapters, zero matches for `\{\{(?:example|source|perf):`, plus **only** `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md`, `composition-tables.md` under `$H/docs`. All entries verified at all three stages. No raw book access by testers.
- `audit/input.sha256` (6 rows): `afbf7d9278c70e5cce22bfbd7702520c6b752e3c0e0be3224ec9b82c0340f86c`. I extracted only `# <title>`, a blank line and `<brief>` from each entry in `$H/tests/design-completion/newcomer-p5/tasks.json` into `tasks/<task>/TASK.md`. No rubric, prior trial, hints or reference solutions. Before launch I copied `mini_crc.h` to `work/clib_cli`, ran `cc -O2 -c "$H/tests/design-completion/newcomer-p5/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"` and `ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"` under `tmp/stage`, and removed the intermediate object. The tester saw only the header and archive. Other work directories were empty.

### Blind sessions

Four fresh direct children in one concurrent `spawn_agent` batch. Each: **openai / gpt-6.3-astra / max / standard**, completed; no retries, other testers, helpers, substitutions or reconfigurations. Collected with `wait_agent` and completion messages. Neither grading nor transcript inspection started before all four finished.

| Task | Child session ID | Inspected messages | Tool calls | Remote calls |
|---|---|---:|---:|---:|
| `http_server` | `01a2c22b-99ce-7509-a872-1be6b898a588` | 44 | 21 | 21 |
| `generic_btree` | `01a2c22b-99ff-7bd0-851d-aecf878c0937` | 30 | 14 | 14 |
| `zero_alloc_codec` | `01a2c22b-9a0c-7866-879f-fd6aa0d9e127` | 22 | 10 | 9 |
| `clib_cli` | `01a2c22b-9a1a-7475-a90d-d3c0004b499f` | 20 | 9 | 9 |

I called `list_agents()` and `inspect_agent(target=<session_id>, include_tools=True, limit=500)` for each child and checked launch, list and inspection identities and options. `inspect_agent` shortens some tool previews. I also used the four children's session-specific journal indexes (complete pages) to recover the full `runtime_exec` arguments. `audit/launch.json`, `listed.json`, `<task>.inspect.json`, `<task>.calls.json`, `sessions.py` and `session-check.json` record this. In all four, the only initial user message was the corresponding saved instruction; the remaining entries were tool exchanges and the final handoff. No inbound hints or peer messages.

The 54 tool calls included 53 remote shell invocations and a standalone goal lookup. Reviewed helpers and payloads, including generated scripts, doc expansions, redirections and program arguments. Each had one `borg.exec` wrapper with host `archlinux` and the assigned environment prefix; other Borg APIs were session goal/plan bookkeeping. No local project/file commands, unlisted reads, other-task access, following of diagnostic/source references, Git/history use, cross-talk, edits to `$H` or writes to someone else's scratch observed. **Control violations: 0.** This is an audit of visible commands and state, not a claim that the compiler itself never reads its installed libraries.

Coordinator operations: an unavailable `hostname` utility was replaced by `uname -n`; oversized audit transfers returned peer-link errors and were completed using smaller remote writes with JSON/identity verification. No agent was retried. The first codec harness log filter looked for `deep::` instead of the standalone module's reported `main::`; only the filter was corrected. None was a tester Grail failure.

## 2. Preserved handoffs and official verification

Files below are `audit/handoff.sha256` (manifest SHA-256 `72621e32d395da676a18e82d7651e3be9f6cb163ae4ecfed5d240cc8ad551f33`). No work-tree files were added by grading. All six matched after grading and at close.

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
473569f89cc62b3e4e32875907f363af00159237a729de57edef500c5650013c  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
b4373bb0a2693dac92a605facb1dcefe1b36101990f825939fb45023e859fd1c  work/generic_btree/main.grl
2447db293a20866b241d187da56c741ce0bd9c9703eff22c8f35c52989ef82c3  work/http_server/main.grl
19807ebee576ce0bf494936951b4f47f5c808241dd91153df6abfe03045747ce  work/zero_alloc_codec/main.grl
```

### Quality checks on the original work directories

`python3 audit/quality.py`, cwd per process `$R/work/<task>`, fresh `$TMPDIR=$R/tmp/quality-<task>-<tool>`, cache at `$TMPDIR/cache`:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$TMPDIR/app"
```

All 12 exact commands, rc, stdout, stderr and event lists: `audit/quality.json` and `audit/quality.log`. For each task: formatter silent; check printed `ok`; build stdout empty, stderr only Linking/Finished (1 compiled). All rc 0. **Warnings 0; cache writes 0; stray `target/` 0; changed work snapshots 0.** The harness watched the work, cache and stage directories with Linux inotify (including create/delete/move/modify/close-write events) and checked recursive end state. Cache directories were empty before launch of each command; expected executable writes outside cache were not counted. This claim concerns those 12 checks, not the normal caching commands testers or the official grader were allowed to run.

### Official grader

`audit/grade.sh` copied each directory with `cp -a`, checked `diff -qr`, and invoked the unmodified pinned script (SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`) with a new `tmp/grader-<task>` root. Explicit `--compiler` avoids bootstrap. The grader rebuilds its C fixture in the **grading copy**, after blind work is over. It never writes to the original handoff. Each copied `main.grl` was compared back to the original.

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C"
```

Actual output (all rc 0; `audit/grader.tsv`, `audit/<task>.grade.log`):

```text
PASS [http_server]: port=36727, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The grader exercises four basic routes, native and release stdout checks for the two data-structure/codec tasks, and two files plus one missing path for the CLI. Its PASS is not evidence that all edge cases, tree invariants, allocation promises or HTTP framing rules hold.

## 3. Independent deep probes

I wrote new probes under `probes/`, separate from the testers' own harnesses and the official grader. Run from `$R` under the environment above, selecting the corresponding stage for each line. These are replay descriptions, not instructions to overwrite the archived receipts. Use fresh scratch roots for new runs. Probe scripts resolve the recorded quality binaries by their original paths.

| Stage | Command | rc / result |
|---|---|---|
| `probe-http` | `bash -eu -o pipefail probes/http_server/run.sh` | 0, core PASS |
| `probe-http-boundary` | `python3 -B -u probes/http_server/boundary.py "$R/tmp/quality-http_server-build/app"` | **1 twice**, H1/H2 |
| `probe-tree` | `bash -eu -o pipefail probes/generic_btree/run.sh` | 0 |
| `probe-codec` | `bash -eu -o pipefail probes/zero_alloc_codec/run.sh` | 0 |
| `probe-cli` | `bash -eu -o pipefail probes/clib_cli/run.sh` | 0 |
| `probe-cli-extra` | `bash probes/clib_cli/extra.sh` | 0, including expected negative-control exit 1 |

### HTTP — FAIL at protocol boundaries, not at concurrency

`probes/http_server/core.py:1–80` uses real loopback sockets, a pipe for `LISTEN`, a 96-descriptor child limit, full status/length/connection/body and EOF checks, and an independent subprocess lifecycle. Results (`results.log`):

- Ordinary health, empty/raw/Unicode/query echo and method/route misses passed, as did a 512 KiB fixed-length POST, 18 request splits and an exact 32 KiB header. Five malformed or incomplete cases and 160 early disconnects left the server healthy.
- 1,536 requests in four groups with 12 workers. Open descriptor samples `6, 6, 6, 6, 6`; concurrent RSS samples `5316, 8028, 8348, 8392, 8516` KiB. No descriptor trend; this short run is not proof of bounded lifetime memory.
- Another 256 completed alongside 24 pending clients. Shutdown waited for the rest of an 8,193-byte POST, refused fresh connections after `bye`, then allowed all 24 older echoes to complete in reverse order. A separate idle-client drain took 2.501 s. Both processes exited 0 with no extra stdout/stderr. `main.grl:57–58,92–103` closes streams by defer and joins the scope before listener close, consistent with B:concurrency.md:462–486,520–530, B:standard-library.md:98–135 and B:host-io.md:26.
- `boundary.py:7–22` returned 1 on each run because of three failed assertions by case (two share a root). Both runs also delivered `bye` for a complete small chunked request sent in one write. That does **not** show chunk decoding; `main.grl:46–55,73–87` only drains a declared Content-Length. See H1/H2 below.

### B-tree — PASS

`probes/generic_btree/run.sh` retains lines 1–133 byte-for-byte, replacing only the demo entry with `tail.grl`. `walk` and `audit_all` (lines 4–30) check degree-three occupancy, correct child count, equal leaf depth, a global rank against every separator and key, independent length and public traversal. The expected keys are exactly twice their in-order rank, so this also tests subtree bounds. The root becomes non-leaf at six entries; the ascending run reaches three levels at 21. Empty and intermediate states, full trees before and after overwrite, and the final height sequences are in `tree.out`.

`tail.grl:32–93`: four permutations of 8,192 distinct even keys (ascending, descending, modular permutation and alternating ends); absent-before-insert, immediate and later replacement, returned old owned strings, unchanged count, intervening odd-key misses and every final value. Also 4,096 owned Unicode string key/value pairs, `u64` extremes, signed zeros and distinct NaN representations. No comparison-interface shortcut. `results.log`: `PASS tree 4x8192 + 4096 owned pairs + u64 extremes + float equivalence`. Native output matched the Memcheck run; `memory.log` reports 0 errors. The required 50/10 instantiations and exact tests are in the original lines 134–187.

### Codec — PASS

`probes/zero_alloc_codec/run.sh` keeps lines 1–84 (types, constants, encode, decode). `tail.grl:1–56` independently forms big-endian fields by integer arithmetic, rather than asking the same byte helpers to validate themselves. It checks every buffer cut below the frame length for `TooShort`/`BufferFull`, untouched output after failure, offset exact fit, surplus capacity, sentinels, trailing bytes, nonzero Ack semantics and equality. All 65,536 length values are visited by an odd-stride permutation; sequence values include 0 and the maximum plus an asymmetric byte example. The undefined kind bytes were checked at every length 1–8 with exact `BadKind` payloads. Both uncached native and release runs printed `PASS codec 196609 frames and 2024 invalid kinds/lengths`.

- `probes/repro/effects.txt`: all six submitted functions computed `alloc 0`; `effects.log` in the codec probe shows the same for the independent harness. Inserting a vector at `probes/repro/allocating.grl:27` caused `error[E6221]` (`encode -> rt_new -> rt_alloc_unzeroed`, rc 1). The contract really rejects allocation.
- Runtime cross-check: Callgrind collection restricted to the native Grail main, 3,073 frames plus all 2,024 invalid cases (`sample.cg:38,54`, `sample.out`). Both codec functions executed. No `rt_new`/`rt_alloc*` entries. Otherwise matching positive control with a vector reports `rt_new` and `rt_alloc_unzeroed` (`positive.cg:173,512`). Memcheck: 0 errors. The two startup mappings (4,096 and 65,536 bytes) in `memory.log` are not per-packet heap calls. Ordinary malloc counters alone would not establish this for a static executable with its own allocator. The separate `panic` effect is adjudicated as L1.

### C CLI — PASS

`probes/clib_cli/cli.py` tests the real no-cache handoff binary. Oracle: Python byte length, sum and extrema, `zlib.crc32`, explicit 64-bit wrapping FNV-1a, exact newline-terminated stdout, no extra stderr and rc 0. **293 successes**: 29 seeded binary sizes (including empty and boundaries around 4/64 KiB), each singleton byte, six tricky names including invalid UTF-8 vs replacement bytes, a symlink and a 16,843,010-byte all-255 file. An extra argument was ignored. The large case printed:

```text
bytes=16843010 sum=4294967550 min=255 max=255 crc=1067817235 fnv=7771498340305284195
```

**Eight handled failures**: no argument, empty path, directory, absent file, absent parent, invalid-byte missing name, overlong name and unreadable file. Each gave rc 1, empty stdout and an error on stderr. No abort or timeout. `results.log` includes error excerpts and peak child RSS 30,760 KiB; a representative binary-input Memcheck run reported 0 errors. Whole-file buffering is not a streaming or out-of-memory guarantee.

`extra.sh`, `extra.log`: compiled against the actual header, `MiniStats` size 24, offsets 0/8/16/20/21/22. Building the original from a different cwd still found the supplied relative archive and gave the correct `123456789` result. In an isolated **test double only**, a copy of the exact source linked to a status-returning stub (`control/status.c`) exited 1 with `error: mini_stats failed (status -1)` and empty stdout. The real header (`mini_crc.h:18–20`) reserves -1 for null output; the submission supplies valid storage. The stub neither replaces the real library nor contributes to the 293 successes.

## 4. Counted findings and independent adjudication

All statements about Grail behavior use the pinned binary and the public allowlist. HTTP protocol rules below interpret the brief's “valid HTTP/1.1”; they are not extra Grail documentation, nor were they sent to testers. Each root gets one primary category. Reproducer files are **copies or generated harnesses**, never edits to a handoff.

### L1 · limitation · codec · tester-reported

`work/zero_alloc_codec/main.grl:58–64,77–82`. The decoder first rejects values not produced by checked `Kind::from_u8(raw)`. Nevertheless an exhaustive typed match immediately afterward retains an invalid-discriminant trap. Under `tmp/repro-effects`, run `bash probes/repro/effects.sh`; see `probes/repro/effects.log` and `effects.txt`. From the submission:

```sh
"$C" check main.grl --deny-warnings --report effects:panic:main::decode
```

```text
offending call paths for $no_panic from main::decode (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::decode -> rt_abort
     at: main.grl:64
     note: defensive invalid-discriminant guard on integer-backed enum match (replace the last named arm with `_` or use an untyped enum)
```

The report succeeds (0). Add `$no_panic` to line 58 only; `"$C" check --no-cache named.grl` in `probes/repro` exits 1 with ``error[E6221]: `$no_panic` function `decode` can fail: it calls decode -> rt_abort`` at 64:5. Replacing `.Ack` at 77 with `_` (`wild.grl`) checks, builds and runs (all 0, `OK roundtrip=3 errors=4`). Merely appending `_` instead (`appended.grl:83:9`) is rejected as unreachable (1).

B:enums-and-errors.md:43–49 describes the checked conversion. D:reference.md:258–266,1133,1154 explicitly explains the guard, including the checked-origin case. This is **not** a doc defect, misleading message, reachable panic demonstrated by malformed inputs, or failure of `$no_alloc`. It is a real expressiveness cost: preserving all named cases and their future exhaustiveness checking cannot be combined here with the stronger promise without changing representation or match shape. The compiler does not use this immediately checked provenance to eliminate the guard. The tester encountered it; documenting a limitation does not erase it under a zero-friction rule. Count once, not again for each downstream effect or workaround.

### P1 · poor-message · B-tree · coordinator-only

`work/generic_btree/main.grl:94–101,135` declares **two** type parameters. The tester wrote the right syntax initially. I tested the inference boundary by changing only line 135 to `mut numbers := BTree::new();`. Under the prefix run `bash -eu -o pipefail probes/repro/replay.sh` (stage `repro-rest`) then `bash -eu -o pipefail probes/repro/inference.sh` (`repro-inference`). See `replay.log` and `inference.log` there.

```text
$ "$C" check --no-cache inference.grl
error[E0021]: cannot infer function type argument
   --> inference.grl:135:27
    = help: give the type's own arguments on the type: `BTree<T>::new(...)`
```

The error is expected; the **one-slot** example in the help is not valid for this type. Substituting `u64` into that shape (`one.grl`) fails at 135:29 with “expected `,`, found `>`” (rc 1). `BTree<u64, string>::new()` (`two.grl`, identical to the handoff) is `ok` (0). Independent eight-line `minimal.grl:1–8` with `Pair<K,V>` reproduces `Pair<T>::new(...)`, again rc 1/1/0 for omitted/one/two arguments. D:reference.md:644–646 and B:generics.md:72–80 give the correct two-slot spelling and inference rule. Showing `BTree<K, V>::new()` or an explicitly variadic placeholder would avoid a second error. Count the inaccurate repair guidance once, not a bug in valid generic code or a second defect for the follow-on comma error.

### H1 · bug · HTTP submission · coordinator-only

`tasks/http_server/TASK.md:3–9`; `work/http_server/main.grl:17–33`. At line 23, only the query is removed. An absolute-form target keeps the scheme and authority, so it cannot match the route tests at 24–28. Reproduce with the boundary command in §3, `probes/http_server/boundary.py:7–13`. First run, literal CRLF expressed as escapes:

```text
GET http://127.0.0.1:43981/health HTTP/1.1\r\nHost: 127.0.0.1:43981\r\n\r\n
HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found
```

The equivalent origin-form request had just returned `200 OK` / `ok`. The same mismatch occurred for `/echo/actual`, expected `200 OK` / `actual`. Repeated on port 44873 with the same results (`boundary1.log`, `boundary2.log`). RFC 9112 §3.2.2 requires an origin server to accept absolute-form, not only a proxy. The authority was the live server and matched Host. The route did not change. Count once for missing extraction of the target path, not separately for each path or run. This is application routing, not a Grail socket defect.

### H2 · bug · HTTP submission · coordinator-only

`work/http_server/main.grl:9–14,32–34` always serializes the payload, even when the method forbids a body. `boundary.py:14–16`, same two runs:

```text
HEAD /missing HTTP/1.1\r\nHost: 127.0.0.1:43981\r\n\r\n
HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found
```

The status and length metadata describe the ordinary not-found representation correctly. The extra nine **wire bytes** are the failure. RFC 9110 §9.3.2 and RFC 9112 §6.3 require no response content for HEAD, regardless of status. I interpret “any other route” as selecting the 404 representation, **not** overriding the brief's simultaneous requirement for valid HTTP/1.1. No demand to implement a new successful HEAD route. This is independent of H1: it fails with a plain origin-form target, and normalizing the path would not fix serialization.

## 5. All remaining candidate dispositions

These are `none` under the Grail newcomer counting rule. The distinction is between verified friction and a documented technique the tester used successfully, an intermediate application mistake or a non-Grail tool error. The raw handoffs follow, including each tester's own classification.

### HTTP

- **Early reply and reset — one intermediate application cause, fixed.** `probes/repro/v1.grl:37–59` routed at the header delimiter (54–57), ignoring any unread body. I rebuilt the tester's preserved `v1-formatted.grl` with `"$C" build --no-cache --deny-warnings v1.grl -o "$TMPDIR/v1"`. The `replay.sh` commands `python3 -B -u "$R/tmp/http_server/body.py" "$TMPDIR/v1"` and the same with `large-body.py` both returned 1. The first saw `bye` after only two of five bytes (`body.py:6–9`, “served before the full request body”); the second got `ConnectionResetError: [Errno 104] Connection reset by peer` (`large-body.py:6`, `smoke.py:32`). Cleanup killed the processes; those kills were not compiler or runtime aborts. The same combined `body.py` against the fresh final build returned 0 with two clean server exits. `main.grl:46–55,70–87` now drains Content-Length. B:standard-library.md:91–96,104–113,162–186 describes short reads and a one-read socket example, not a complete HTTP parser. No contradictory promise; neither earlier symptom is charged to Grail or the final fixed-length path.
- **Probe extraction, import shadowing, missing tracer.** `probes/repro/replay.sh` regenerated `sed '4,15d'` from `body.py`, compared it with the preserved mis-extraction and got `IndentationError: unexpected indent` at line 4 (1); `4,13d` retained the setup. Copying `load.py` to `concurrent.py` in isolated scratch reproduced `ModuleNotFoundError: No module named 'concurrent.futures'; 'concurrent' is not a package` at line 1 (1). `command -v strace` returned 1. These are Python/environment facts, not Grail behavior. Evidence: `probes/repro/replay.log`.
- **Scope.** The 32 KiB header bound and 2.5 s deadline (`main.grl:5–7,38–44`) are explicit policies; boundary and idle behavior passed. Query stripping and raw echo agree with the route interpretation. The brief mandates `Connection: close`, not persistence. The tester disclosed no general chunk decoder or `100-continue` handling. I did not equate the small coalesced-body test with full support or invent extra findings from unsupported extensions without an observed failing transaction. H1/H2 above are actual wrong responses to the designated routes or fallback.

### Generic B-tree

- **Construction and recursion.** `main.grl:12–21,94–102,135,161` uses explicit arguments and a vector of child nodes. The successful production and independent builds confirm B:generics.md:72–80 and B:records-and-vectors.md:35–45. The language's lack of look-ahead was not a tester obstacle. The independently observed inaccurate hint is already P1.
- **Comparison, NaNs, owned replacements and returned views.** `main.grl:24–32,65–69,81–91,126–131,155–159,181–185`; B:generics.md:235–251, D:reference.md:668–675, B:ownership.md:200–218,296–314 and B:cheatsheet.md:159. Natural generic comparisons, equality vs total-order equivalence, `mem::replace`, named traversal lifetime and slot dereference all behaved as documented. The independent stress and numeric cases in §3 exercise those operations with no manual comparison fallback or hidden Copy requirement.
- **Formatting.** `replay.sh` formats a copy of `tmp/generic_btree/first.grl` with `"$C" fmt before.grl` (0, `formatted before.grl`) and compares byte-for-byte to the submission. Expanded literal at 162–173 is consistent with B:cheatsheet.md:168. No instability, no blocker. Degree three is permitted.

### Codec

- **Inferred byte-order effects.** Source 33,41–42,69,75,81. `"$C" check main.grl --deny-warnings --report effects` returned 0. `probes/repro/effects.txt` names `store_u32_be`, `store_u16_be` (4 callers each), `load_u32_be`, `load_u16_be` (5 each) as “inferred, not declared”. B:cheatsheet.md:151 promises no allocation, not an explicit spelling in the library. B:bytes-and-text.md:243–253 documents methods and bounds. D:reference.md:1162–1173 distinguishes computed and promised facts. Both callers are accepted under `$no_alloc` and §3 confirms behavior; no defect or workaround here. The checked-match observation is counted separately as L1.
- **Wire choices.** Source 21–55,58–84. No stricter boolean rejection, trailing-byte policy or different field layout was specified. The probe verifies the actual big-endian wire, writes canonical booleans and confirms decoding of a nonzero byte and trailing bytes. No extra required error variant. The sample-based runtime check in §3 supplements, rather than replaces, the checked effects.

### C CLI

- **Pointers, output storage, linking, unsafe calls.** Source 4–15,21–28 matches `mini_crc.h:7–20`. D:ffi.md:71–81,227–232 covers one slice supplying two C arguments. B:ffi.md:46–52,122–131 describes uninitialized binding and post-call record access. D:ffi.md:21–28 and B:ffi.md:397–404 explain relative archives. D:reference.md:1555–1561 and D:style.md:428–438 describe value-producing unsafe blocks and safety comments. Layout, fresh out-of-directory link, status control and the complete oracle checks above corroborate all four points. No reading of the tester-inaccessible implementation was needed to compute expected outputs.
- **Recoverable I/O, raw paths, error propagation.** Source 17–19,25–31; B:host-io.md:20–37,61–66,119–138 and B:enums-and-errors.md:310–335. The handoff avoids the documented aborting low-level read and uses byte arguments, `fs::read`, `.context` and `!()`. Each error test returned without a signal; raw-byte filenames selected distinct data. No doc or implementation mismatch.

### Shared wrapper warnings

`probes/repro/replay.sh:13–19` reparsed each exact recorded Python command using `python3 -Walways` and `ast.parse` on `archlinux` without executing the tester's code. `audit/http_server.calls.json` seq 12 (`\(`), `zero_alloc_codec.calls.json` seq 10 (`\$`) and `clib_cli.calls.json` seq 8 (`\[`) emitted the reported invalid-escape `SyntaxWarning` at line 1. Those are host-language string escapes preceding the remote command, not Grail source, compiler warnings or hidden local commands. Raw Python strings address all three. No Grail reference applies.

## 6. Close and evidence index

At close I checked HEAD, porcelain length, compiler, all six staged inputs, 35 documents, the checkout snapshot, six work files and four verbatim texts again. `audit/close.log`, `audit/close.diff.json`, `audit/handoff.sha256`, `audit/handoffs.sha256` and `audit/probes.sha256` support the checks. Probe sources, scripts, generated controls and logs are under `probes/`; original tester scratch is under `tmp/<task>`. The report digest is external to this document to avoid a self-referential hash.

**Final verdict: NOT CLEAN.** This is a gate decision on this exact pin, not a conclusion that valid Grail code failed to build. The next verification targets are precise: eliminate or otherwise resolve L1's checked-match cost, make P1's hint arity-aware, and exercise H1/H2 with an HTTP implementation that handles absolute targets and suppresses HEAD payloads.

---

# Appendix · Verbatim tester handoffs

Each block below is the complete UTF-8 `final_text` from that child's inspection, delimited by a four-backtick fence so the tester's own Markdown, commands and line breaks stay literal. Hashes refer to the unwrapped texts, before the separator newline. Tester claims and classifications are preserved without endorsement or edits.

## http_server · `01a2c22b-99ce-7509-a872-1be6b898a588`

SHA-256 `800be43a861af571e3e1f7aedfb55fe4dc14f835e29bbf51b003c606d49b275a`

````markdown
## Delivered

**`/home/shulgin/grail/.work/p9-astra-t41/work/http_server/main.grl`**

The standalone Grail server is implemented, formatted, clean-checking, built, and tested over real TCP connections.

The work directory contains only `main.grl` (3,555 bytes). There were no supplied inputs to modify. All binaries, test scripts, intermediate sources, and evidence are in the assigned `$TMPDIR`.

The implementation uses `socket::bind`, concurrent `task_scope` handlers, deferred stream closure, and listener shutdown followed by scope completion and listener closure.

## Verification results

| Test | Result |
|---|---|
| Formatting check | PASS |
| Uncached check with warnings denied | PASS |
| Native build with warnings denied | PASS |
| Flushed `LISTEN <port>` through piped stdout | PASS |
| Health, echo, shutdown, and 404 routes | PASS |
| Exact HTTP status, Content-Length, Connection, body, and EOF | PASS |
| Empty, UTF-8, nested-path, and 24,000-byte echo messages | PASS |
| Fragmented request headers | PASS |
| Split and 128 KiB POST bodies | PASS |
| 512 requests with 24 concurrent workers while 32 requests remained incomplete | PASS — 0.081 s |
| All 32 incomplete requests finished after shutdown acknowledgment | PASS |
| New connections refused during shutdown drain | PASS |
| 64 abrupt client disconnects followed by health check | PASS |
| Idle and incomplete clients during shutdown | PASS — drained in 2.502 s |
| 1,024 health checks and 256 partial disconnects under a 64-descriptor process limit | PASS |

All six server processes in the final test suite exited **0**, with empty stderr and no extra stdout.

### Exact final commands

Using your prescribed environment block and working directory:

```sh
set -eo pipefail
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
for test in smoke body load edges; do
    python3 -B -u "$TMPDIR/$test.py" "$TMPDIR/server"
done
python3 -B -u "$TMPDIR/churn.py" prlimit --nofile=64:64 -- "$TMPDIR/server"
cmp main.grl "$TMPDIR/v2-formatted.grl"
ls -la "$W"
```

Formatting was applied earlier with `"$C" fmt main.grl`.

Final compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t41/tmp/http_server/server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t41/tmp/http_server/server in 0.04s (18 cached, 0 compiled)
```

The uncached check and all other commands exited 0.

**Evidence:** `$TMPDIR/verified.log` contains the complete final output. `$TMPDIR/REPRO.md` contains the environment prefix, commands, reproduction instructions, and references.

## Friction encountered

**Grail compiler, language, and documentation issues: none identified.** Both implementation versions passed the compiler on their first check. I encountered no Grail compiler errors, warnings, misleading diagnostics, or confirmed documentation discrepancies.

The following are all the issues I encountered, including my own implementation and tester mistakes.

### 1. Premature response to a fragmented POST body

**Primary category: none — application implementation mistake. Fixed.**

My first implementation responded as soon as the complete headers arrived, without consuming the declared request body.

Reproducer:

```sh
python3 -B -u "$TMPDIR/body.py" "$TMPDIR/server-v1"
```

Observed:

```text
early response: b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye'
AssertionError: served before the full request body
```

The request declared five bytes but initially sent only two. I added case-insensitive Content-Length parsing and bounded body draining.

Compiler output: successful check and build, no diagnostic. The problem was runtime behavior.

References: `$B/standard-library.md:91–96,104–113,162–186`. The basic example demonstrates a single read, not complete HTTP request framing.

### 2. Connection reset on large POST

**Primary category: none — same application framing mistake. Fixed.**

Reproducer:

```sh
python3 -B -u "$TMPDIR/large-body.py" "$TMPDIR/server-v1"
```

Observed:

```text
ConnectionResetError: [Errno 104] Connection reset by peer
```

A 128 KiB POST left unread bytes when the original handler closed its stream. The tester killed the still-running first-version server during failure cleanup; this was not a spontaneous server abort.

The body-draining fix resolved this case, too. Both the unknown route and shutdown route now deliver complete responses followed by orderly EOF in this test.

Compiler output: successful, no diagnostic.

References: `$B/standard-library.md:91–96,104–113,162–186,245–264`.

Both failing implementation versions are reproducible using the preserved `v1-formatted.grl`, `server-v1`, `v1-body.log`, and `v1-large.log`.

### 3. Python helper escape warning

**Primary category: none — tool-wrapper mistake. Fixed.**

An ordinary Python string containing the search expression `spawn\(` produced:

```text
SyntaxWarning: "\(" is an invalid escape sequence.
```

I changed subsequent regex-containing shell strings to raw Python strings. The original search itself worked.

No Grail compiler output or applicable Grail documentation.

### 4. Incorrect extraction of a standalone regression test

**Primary category: none — tester mistake. Fixed.**

I initially extracted the large-body test with `sed '4,15d'`, inadvertently removing two setup lines.

Reproducer:

```sh
python3 -B -u "$TMPDIR/large-body-misextract.py" "$TMPDIR/server-v1"
```

Observed:

```text
IndentationError: unexpected indent
```

Corrected the extraction to `sed '4,13d'`. The original error is preserved in `misextract.log`.

No Grail compiler output or applicable Grail documentation.

### 5. Python test filename shadowed a standard package

**Primary category: none — tester mistake. Fixed.**

Naming the concurrency tester `concurrent.py` shadowed Python's `concurrent` package.

Observed:

```text
ModuleNotFoundError: No module named 'concurrent.futures'; 'concurrent' is not a package
```

Renamed it `load.py`. The failure is preserved in `shadow.log`, with isolated reproduction commands in `REPRO.md`.

No Grail compiler output or applicable Grail documentation.

### 6. `strace` unavailable

**Primary category: none — testing environment.**

```sh
command -v strace
```

Returned no path. I used a process-specific 64-file-descriptor limit and repeated connection churn instead. This provided practical descriptor-reuse evidence without installing software or changing system configuration.

No Grail compiler output or applicable Grail documentation.

## Particularly useful public documentation

- `$B/concurrency.md:440–443,462–486,520–530` — task ownership, direct listener shutdown, and handler draining. The direct server example was especially useful.
- `$B/standard-library.md:98–135` — socket API, timeouts, shutdown semantics, and mandatory close.
- `$B/host-io.md:26` — stdout is already unbuffered; no separate flush operation is necessary.
- `$B/bytes-and-text.md:138–148,224–229` — byte-slice parsing and raw-byte formatting.
- `$H/docs/reference.md:866–885,1353–1362,1405–1411` — linear ownership, scoped borrowing, and cancellation behavior.

## Remaining caveats and deviations

- The server deliberately bounds request headers at 32 KiB and request processing reads at 2.5 seconds, preventing an idle client from holding shutdown open indefinitely.
- Echo returns the raw path suffix without percent-decoding and excludes the query string.
- This is a task-focused HTTP/1.1 server, not a general HTTP implementation. Chunked request-body decoding, persistent connections, and `Expect: 100-continue` handling are not implemented.
- Descriptor churn and linear checking passed, but I did not perform syscall tracing or a formal leak-freedom proof.
- No task-scope deviations, supplied-input changes, compiler builds, or commits. All shell commands and file operations were performed remotely using the prescribed `archlinux` invocation and environment.
````

## generic_btree · `01a2c22b-99ff-7bd0-851d-aecf878c0937`

SHA-256 `4f7395ddebed152122a80b6c938bbb532e01cf9fc0e6607f39fb5dcbd87bfb1c`

````markdown
## Delivered

**`/home/shulgin/grail/.work/p9-astra-t41/work/generic_btree/main.grl`**

The work directory contains only the formatted, 187-line submission source.

The implementation is a genuine generic, minimum-degree-3 B-tree with recursive child nodes, median promotion, root splitting, replacement of existing values, borrowed lookups, and in-order traversal. It uses `K: order::Ord` and natural `<` and `==` operators, without manual comparison-interface calls or a library B-tree wrapper.

Both requested instantiations and all required assertions are implemented in `main()`.

## Verification

**All checks and executions passed.** Both development and release executables exited 0 with exactly:

```text
OK u64=50 str=10 sorted=true
```

Both stdout files were 29 bytes, including the terminating newline. Both stderr files were empty.

### Exact commands

All commands were executed remotely on `archlinux`, with the prescribed environment block prepended.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/main"
"$TMPDIR/main" >"$TMPDIR/stdout" 2>"$TMPDIR/stderr"
```

| Command | Result |
|---|---|
| `fmt main.grl` | `formatted main.grl` |
| `fmt --check main.grl` | Exit 0, no output |
| `check main.grl --deny-warnings` | `ok`, exit 0 |
| Development build | Exit 0, 13 modules compiled |
| Development execution | Exit 0, exact expected output |

I also performed an uncached check and release build:

```sh
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings --no-cache --release -o "$TMPDIR/release"
"$TMPDIR/release" >"$TMPDIR/release.stdout" 2>"$TMPDIR/release.stderr"
```

The uncached check printed `ok`. The release build and execution both exited 0.

Output verification used:

```sh
printf '%s\n' 'OK u64=50 str=10 sorted=true' >"$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
cmp "$TMPDIR/expected" "$TMPDIR/release.stdout"
test ! -s "$TMPDIR/stderr"
test ! -s "$TMPDIR/release.stderr"
```

All comparisons and empty-stderr checks passed.

## Additional runtime testing

I built separate test programs in the assigned temporary directory, using the submission's tree implementation unchanged and replacing only `main()` with additional tests.

Exact replay commands:

```sh
sh "$TMPDIR/probe.sh" stress
sh "$TMPDIR/probe.sh" ordering
```

Actual test output:

```text
PASS step=1 size=2003 height=7
PASS step=2002 size=2003 height=6
PASS step=37 size=2003 height=5
PASS owned size=2003
PASS record keys
PASS float keys
```

These tests covered:

- 2,003 unique keys in ascending, descending, and permuted insertion orders.
- Recursive structural audits after every insertion: node occupancy, strict separator bounds, child counts, consistent leaf depth, and total entry count.
- Overwriting every key, checking returned old values and unchanged length.
- Missing keys between stored keys and beyond the largest key.
- Empty-tree traversal.
- 2,003 owned string keys with owned string values.
- A user-defined record key with derived `Ord`.
- Floating-point keys including distinct NaN bit patterns and signed zero.

All passed without compiler warnings or runtime failures.

## Friction report

**No compiler bugs, rejected implementations, misleading diagnostics, or documentation blockers encountered.** The first complete source passed `check --deny-warnings`, and its first native execution passed.

The following are the complete noteworthy language details I encountered, including ones that required deliberate syntax choices but did not cause failures.

| Primary category | Observation and resolution | Public documentation |
|---|---|---|
| **none** | Generic constructor inference does not look ahead. I used explicit `Node<K, V>::empty()` and `BTree<u64, string>::new()` directly. | `$B/generics.md:72–80` |
| **none** | Recursive generic nodes can contain `[]Node<K, V>` directly. No additional boxing or arena workaround was necessary. | `$B/records-and-vectors.md:35–45` |
| **none** | `order::Ord` supplies equality as well as ordering. Natural comparisons worked on borrowed generic keys and entry fields without `Copy` or an additional equality bound. | `$B/generics.md:235–251`; `$H/docs/reference.md:668–675` |
| **none** | Floating-point equality and total ordering differ for NaNs. I accounted for ordering-equivalent keys in `locate` using natural operators and verified this with the ordering probe. | `$B/generics.md:243–248` |
| **none** | Returning borrowed traversal keys requires a named receiver lifetime and matching recursive accumulator lifetime. Indexing the resulting vector of references requires one `.*` to access the stored reference. The public chapter documents precisely this pattern. | `$B/ownership.md:296–314` |
| **none** | Moving the old generic value out of an entry uses `mem::replace`, rather than copying or moving directly through a mutable reference. This worked for owned strings without additional bounds. | `$B/ownership.md:200–218`; `$B/cheatsheet.md:159` |
| **none** | The formatter expanded the long string-key vector literal into multiple lines. This was expected formatting behavior; the subsequent formatting check was clean. | `$B/cheatsheet.md:168` |

There are no failing-source reproducers or error diagnostics to report. Successful source and compiler output are preserved instead.

## Evidence and caveats

All scratch programs, binaries, logs, replay scripts, and cache files are under:

`/home/shulgin/grail/.work/p9-astra-t41/tmp/generic_btree`

Notable evidence:

- `first.grl`, `first.check` — first complete implementation and successful initial check.
- `verify.sh`, `verify.log` — development verification.
- `release.sh`, `release.log` — uncached release verification.
- `stress.grl`, `stress.tail`, `stress.log` — structural and ownership tests.
- `ordering.grl`, `ordering.tail`, `ordering.log` — additional generic ordering tests.
- `probe.sh` — regenerates the separate test programs from the submission.
- `expected`, `stdout`, `stderr`, `release.stdout`, `release.stderr` — byte-for-byte output evidence.

**Deviations:** None in the submission or testing workflow. No supplied inputs were modified. No additional source, evidence, or binaries were left in the work directory.

**Remaining caveat:** The degree is fixed at three rather than configurable, which satisfies the assignment. The additional validation provides runtime evidence across multiple tree shapes and key types, not a formal proof of correctness.
````

## zero_alloc_codec · `01a2c22b-9a0c-7866-879f-fd6aa0d9e127`

SHA-256 `83277576283c909557fc3cef7b3a9c7a91b972822491ab6447e6bbffc3d7d3dd`

````markdown
## Delivered

`/home/shulgin/grail/.work/p9-astra-t41/work/zero_alloc_codec/main.grl`

The submission contains only `main.grl`. All binaries, test harnesses, cache files and evidence are in the designated `$TMPDIR`. No supplied inputs were modified.

**All assignment requirements passed.** The native executable exits 0 and prints exactly:

```text
OK roundtrip=3 errors=4
```

Both native and interpreted executions produced 24 bytes of stdout, including the terminating newline, and zero bytes of stderr.

### Implementation

- All three requested enums, with checked `Kind::from_u8` conversion.
- `$no_alloc` encoding and decoding using Grail’s big-endian byte-order methods.
- Round-trip verification using a stack `[64]u8` buffer, including independent comparisons against expected wire bytes.
- All four required error checks, including validation of the `BadKind(99)` payload.
- `$no_alloc` annotations on the verification helpers and `main` as well as the codec itself.

## Verification

The following are the exact substantive commands used, following the required environment prefix on `archlinux`. Log redirections are omitted here for readability.

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | Exit 0; no changes necessary |
| `"$C" fmt --check main.grl` | Exit 0 |
| `"$C" check main.grl --deny-warnings` | Exit 0; `ok`, no warnings |
| `"$C" check main.grl --deny-warnings --report effects` | Exit 0; every submitted function reports `alloc 0` |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"` | Exit 0 |
| `cd "$TMPDIR"; ./codec` | Exit 0; exact expected output |
| `"$C" run --check "$W/main.grl"` | Exit 0; exact expected output |
| `cmp expected native.out` | Exit 0 |
| `cmp expected interp.out` | Exit 0 |

The expected-output file was created with:

```sh
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
```

Relevant compiler effects output:

```text
main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
```

The complete report is preserved in `$TMPDIR/effects.log`.

### Additional runtime tests

I created a separate scratch harness, `$TMPDIR/edges.grl`, using the actual submission’s codec functions, with a replacement test entry point.

```sh
cd "$TMPDIR"
"$C" build edges.grl --deny-warnings -o "$TMPDIR/edges"
./edges
```

Both commands exited 0. Output:

```text
OK edges
```

This additionally exercised:

- All 253 undeclared kind bytes, with both one-byte and eight-byte inputs.
- Every truncated prefix of four valid test frames.
- Every undersized output length for those frames, including zero.
- Verification that failed encodes leave the destination untouched.
- Exact-fit encodes with surrounding sentinel bytes.
- Maximum-width integer values, zero values and both Ack boolean values.
- Decoding valid frames with trailing bytes.

## Friction and observations

**No Grail compiler errors, formatting failures, unexpected runtime failures or confirmed Grail bugs were encountered.** The first implementation passed checking and execution without requiring source changes.

I did encounter the following observations, including minor surprises.

### 1. Typed-enum match reports a potential panic despite checked conversion

**Primary category: limitation — documented behavior.**

Reproducer: submitted `main.grl:63–64`.

```grl
kind := Kind::from_u8(raw) ?? return CodecErr::BadKind(raw);
match kind {
```

Command:

```sh
"$C" check main.grl --deny-warnings --report effects:panic:main::decode
```

Exact output:

```text
offending call paths for $no_panic from main::decode (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::decode -> rt_abort
     at: main.grl:64
     note: defensive invalid-discriminant guard on integer-backed enum match (replace the last named arm with `_` or use an untyped enum)
```

The defensive guard remains even though this value originates from checked conversion. This initially stood out in the effects report, but the documentation explicitly describes it.

**Public references:** `$H/docs/reference.md:258–266`; `$B/enums-and-errors.md:43–49`.

**Resolution:** No workaround needed. The assignment requires `$no_alloc`, not `$no_panic`. I retained the exhaustive named match. All undeclared input bytes returned `BadKind` in runtime tests.

Evidence: `$TMPDIR/decode-effects.log`.

### 2. Byte-order methods have inferred rather than declared allocation guarantees

**Primary category: none — informational surprise.**

Reproducer: submitted `main.grl:33,41–42,69,75,81`.

```sh
"$C" check main.grl --deny-warnings --report effects
```

Relevant exact output:

```text
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::encode -> [u8]::store_u16_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u32_be (inferred, not declared) [5 callers]
  $no_alloc: main::decode -> [u8]::load_u16_be (inferred, not declared) [5 callers]
```

The public cheatsheet identifies these methods as allocation-free. The compiler confirms that behavior, but distinguishes inferred properties from explicitly declared promises.

**Public references:** `$B/cheatsheet.md:151`; `$B/bytes-and-text.md:243–253`; `$H/docs/reference.md:1165–1173`.

**Resolution:** None needed. All four calls were accepted within explicitly annotated `$no_alloc` functions.

### 3. Command-helper Python escape warning

**Primary category: none — not a Grail issue.**

One documentation-search invocation used a Python string containing `\$` when constructing the remote shell command. The command succeeded, but the orchestration runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\$" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\$"? A raw string is also an option.
```

**Resolution:** Used raw Python strings for subsequent remote-shell text. No Grail source or compiler behavior was involved, so no Grail documentation reference applies.

## Assumptions and remaining caveats

The task does not specify a more detailed wire schema beyond big-endian encoding and the enum fields. I used:

| Variant | Wire representation | Length |
|---|---|---:|
| Ping | `01` + big-endian `u32` | 5 bytes |
| Data | `02` + big-endian `u32` + big-endian `u16` + `u8` | 8 bytes |
| Ack | `03` + big-endian `u32` + boolean byte | 6 bytes |

Ack encodes false as `0` and true as `1`; decoding treats nonzero as true. Decoding accepts trailing bytes. Neither stricter boolean validation nor rejection of trailing bytes was requested.

The allocation guarantee was verified through Grail’s checked effects and compiler report, not an independent heap-profiler measurement.

All shell commands and filesystem operations used the prescribed remote `borg.exec(..., host="archlinux")` route and environment prefix. No compiler build, repository-source inspection, local filesystem operations, external consultation or commits were performed. Harness goal/plan bookkeeping was used independently of the remote shell operations.

**Final status: complete, formatted, warning-clean, runtime-tested, and ready for evaluation.**
````

## clib_cli · `01a2c22b-9a1a-7475-a90d-d3c0004b499f`

SHA-256 `ef1d6827257668b93cacd76a75cd9d8873da734a40dac4746c2621bea48c5e1a`

````markdown
## Delivery

**Complete and verified.** The submission is at:

`/home/shulgin/grail/.work/p9-astra-t41/work/clib_cli/main.grl`

The 32-line Grail implementation declares all three C bindings and the exact `MiniStats` layout, reads the first argument as a byte-exact filesystem path, calls `mini_stats` and `mini_fnv1a64`, and prints the requested decimal fields. Missing arguments and file errors produce stderr diagnostics and exit status 1.

The work directory contains exactly:

| File | Status |
|---|---|
| `main.grl` | New submission source |
| `mini_crc.h` | Supplied, unchanged |
| `libmini_crc.a` | Supplied, unchanged |

Both supplied files passed SHA-256 verification against their initial contents.

## Commands and results

All shell operations ran remotely on `archlinux` with your exact environment preamble. The following commands are relative to `$W` after that preamble.

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | Exit 0; source already formatted |
| `"$C" fmt --check main.grl` | Exit 0 |
| `"$C" check main.grl --deny-warnings` | Exit 0, `ok` |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/clib_cli"` | Exit 0, linked successfully |
| `"$C" build main.grl --release --deny-warnings -o "$TMPDIR/clib_cli-release"` | Exit 0, linked successfully |
| `python3 -B "$TMPDIR/verify.py" "$TMPDIR/clib_cli" "$TMPDIR/clib_cli-release"` | **48/48 cases passed** |
| `"$C" check main.grl --deny-warnings --no-cache` | Exit 0, `ok` |
| `sha256sum -c "$TMPDIR/inputs.sha256"` | Both `OK` |
| `cmp "$TMPDIR/initial.grl" main.grl` | Exit 0, identical |

The compiler emitted no warnings or errors. Initial check finished in 1.32 seconds; normal and release builds finished in 1.12 and 5.28 seconds respectively.

## Runtime verification

I tested actual native executables, not just compilation. The independent Python harness calculated CRC32 using `zlib.crc32`, calculated FNV-1a64 directly with unsigned 64-bit wrapping, and independently calculated the byte statistics. It compared complete stdout, stderr, and exit status.

Each build passed 18 successful-input cases and six error cases.

Successful inputs included empty files, embedded NULs, `0xff`, all 256 byte values, deterministic random binary files around 4 KiB and 64 KiB boundaries, a larger random file, Unicode and non-UTF-8 filenames, extra arguments, and a 17-million-byte file whose sum exceeds 32 bits.

Representative exact outputs:

**`123456789`**
```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

**Empty file**
```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

**17,000,000 bytes of `0xff`**
```text
bytes=17000000 sum=4335000000 min=255 max=255 crc=2892964047 fnv=17165225163002272741
```

All successful cases exited 0 with empty stderr.

Every failure case exited 1 with empty stdout and the following stderr:

| Condition | Exact diagnostic |
|---|---|
| No argument | `error: usage: clib_cli FILE` |
| Missing file | `error: cannot read file: does-not-exist: not found` |
| Directory | `error: cannot read file: .: is a directory` |
| Empty path | `error: cannot read file: "": not found` |
| Invalid-byte missing path | `error: cannot read file: missing-\xff: not found` |
| Permission denied | `error: cannot read file: denied: permission denied` |

No aborts, crashes, or timeouts occurred.

## Friction report

**Primary category: none.** I encountered no Grail compiler bugs, blocking language limitations, misleading diagnostics, or documentation errors during this assignment. The initial source compiled and passed the runtime tests without modification. There is no failing Grail reproducer.

The following points were important for a newcomer, but the public documentation resolved them directly:

| Point | Category | Public reference and resolution |
|---|---|---|
| C pointer and length mapping | none | `$H/docs/ffi.md:71–81,227–232` explicitly explains that one `&[u8]` parameter supplies both C arguments. It even includes a `mini_crc32` example matching this assignment. No manual pointer conversion needed. |
| C output-record initialization | none | `$B/ffi.md:46–52,122–131` documents `mut stats: MiniStats;` followed by an extern call with `&mut stats`. Worked exactly as documented. |
| Static archive resolution | none | `$H/docs/ffi.md:21–28` and `$B/ffi.md:397–404` explain that relative `.a` inputs resolve beside the declaring source. Both builds linked with just `lib "libmini_crc.a"`. |
| Recoverable file errors | none | `$B/host-io.md:61–66,119–138` warns that `host::read_file` aborts on failure and recommends `fs::read`. I used the recoverable API from the outset. |
| Raw argument paths | none | `$B/host-io.md:20–23,32–37` explains byte-preserving arguments and escaped error rendering. Verified distinct raw-byte and replacement-character filenames. |
| Error propagation and stderr | none | `$B/enums-and-errors.md:310–335` and `$B/host-io.md:26–37` explain `.context(...) ?` and `!()` entry-point reporting. Actual behavior matched. |
| Unsafe expressions | none | `$H/docs/reference.md:1555–1564` and `$H/docs/style.md:428–452` document value-producing unsafe blocks and small handwritten bindings. Both foreign calls worked as expressions. |

**Non-Grail tooling friction — category: none.** One documentation-search helper invocation produced this Python runtime warning because I put a regex escape in an ordinary Python string:

```text
<borg-runtime>:1: SyntaxWarning: "\[" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\["? A raw string is also an option.
```

Minimal reproducer in the Python helper runtime: `s = "\["`. I used raw Python strings for subsequent regex-containing shell text. The remote search succeeded; this was not Grail compiler output, had no effect on the submission, and has no applicable Grail documentation reference.

## Evidence and caveats

All tester material is under:

`/home/shulgin/grail/.work/p9-astra-t41/tmp/clib_cli/`

It includes `verify.py`, `verification.log`, `smoke.log`, both native binaries, build and check logs, fixtures, initial source snapshot, and input checksums.

- The implementation reads the entire file into memory, consistent with the task and the supplied one-shot C API. I did not test memory exhaustion.
- The C failure-status branch is checked, but the header specifies that `mini_stats` returns `-1` only for a null output pointer (`mini_crc.h:18–20`); the typed binding always supplies valid storage, so this branch was not deliberately induced.
- No supplied inputs were edited. No compiler build, repository inspection, external references, agents, commits, or configuration changes were used.
- The harness's session-goal metadata was queried once before the first remote command. This was not a local shell command or project file operation. All actual project reads, writes, builds, and tests used `borg.exec` on `archlinux`.

**Final status: formatted, warning-clean, uncached-check clean, and runtime-verified on both native builds.**
````
