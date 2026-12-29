# Grail Gate 5 · Trial 28 — NOT CLEAN

**Independent blind newcomer trial · 2026-12-29 UTC · `archlinux`**  
Coordinator `01a2c035-27ac-794b-bf4d-b4e217e7c6b8` · `/root/phase9-astra-t28`  
Pin `69f1b5c86ead015d5704da768abb070ed0486691` · Grail 0.9.0 dev · Linux 7.3.7-arch1-1 x86_64 · Bun 1.4.5 · Python 3.14.10

## Decision

All four submissions passed the official grader and all twelve quality checks. **That is not a clean gate.** The HTTP server failed valid HTTP/1.1 boundary requests. Six distinct Grail documentation, tooling or diagnostic findings survived independent reproduction. Further, four tester release builds populated ignored cache files inside the read-only pin. I failed to contain those compiler writes at launch. An empty `git status` does not cure that breach, and no later rerun restores the original control.

| Task | `fmt --check` | `check --no-cache` | `build --no-cache` | Warnings | Official | Independent deep probe |
|---|---:|---:|---:|---:|---|---|
| `http_server` | 0 | 0 | 0 | 0 | PASS · 0 | **FAIL · 1** — chunked requests, HEAD |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 0 |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 0 |
| **Passes** | **4/4** | **4/4** | **4/4** | **0 total** | **4/4** | **3/4** |

Numbers are process exit codes. The official column is the cache-isolated run of the unmodified grader; the earlier unsuccessful infrastructure run is disclosed below.

| Counted root causes | doc | limitation | bug | poor-message | Total |
|---|---:|---:|---:|---:|---:|
| Tester friction, independently verified (F1–F4) | 2 | 1 | 0 | 1 | 4 |
| Additional coordinator Grail findings (F5–F6) | 0 | 0 | 1 | 1 | 2 |
| **Grail subtotal** | **2** | **1** | **1** | **2** | **6** |
| Coordinator probe failures in submitted code (S1–S2) | 0 | 0 | 2 | 0 | 2 |
| **All distinct findings** | **2** | **1** | **3** | **2** | **8** |

One primary category per cause. The four reports of `target/` are one limitation. F5 is also the cause of one failed control (three sessions, four invocations), **not** a ninth finding. The two HTTP bugs are not compiler bugs. S1 tests the consequence of a boundary disclosed by the tester; the tester did not count it as a failure. The two additional Grail findings and both submission failures are coordinator adjudications beyond the testers' friction lists. We require every gate condition, not a majority. Even discounting both HTTP boundaries, the tester-originated findings alone rule out CLEAN.

## Pin, public surface and staging

All trial shell, search, I/O, fixture creation, builds, tests, grading and publication used `borg.exec(..., host="archlinux")`. No local project operations, system temporary directory or alternate compiler were used. Session orchestration and transcript retrieval used Borg metadata APIs. Reproduction commands below are remote-only, with this common Bash prefix; paths in the report are relative to `$R` unless qualified. `$B/file` denotes a rendered chapter; `docs/file` denotes `$H/docs/file`.

```bash
export H=/home/shulgin/grail/.work/gate4-69f1b5c86/checkout
export R=/home/shulgin/grail/.work/p9-astra-t28
export C="$H/.work/native/e9d59f167cd27c42804c2131/grail" B="$R/_book_rendered"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/coord"
export TMP="$TMPDIR" TEMP="$TMPDIR" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
cd "$R"
```

Each tester instead used `TMPDIR=$R/tmp/<task>` and `cd $R/work/<task>`. Only the coordinator read `$H/tests/design-completion/newcomer-p5/tasks.json`. Each `tasks/<task>/TASK.md` contains `# ` plus the JSON title, a blank line and its brief. There were no hints or grader details. The initially empty work trees exposed no other material except, for the CLI, these two supplied files:

```bash
F="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$F/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
cp "$F/mini_crc.h" work/clib_cli/
```

The CLI tester saw no fixture implementation or grader. The object stayed in coordinator scratch. All 27 regular `$B/*.md` chapters had zero `{{(example|source|perf):` markers. The only other authorized public files were `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` under `$H/docs/`. No internal links expanded the allowlist. `audit/input.sha256` covers four briefs, header and archive; `audit/public.sha256` covers exactly 35 files. Full digests are reproduced in Appendix A.

### Pin checks and scope of the read-only assurance

```bash
GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD
GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain > "$TMPDIR/status"
wc -c < "$TMPDIR/status"
sha256sum "$C"
sha256sum --quiet -c audit/input.sha256 audit/public.sha256
```

| Remote UTC | HEAD | Porcelain | Compiler SHA-256 | Inputs / public | Checkout entries below root |
|---|---|---:|---|---|---:|
| 05:11:20 before spawn | exact | 0 B | exact | 6/6 · 35/35 | 16,268 |
| 05:17:57 all testers done | exact | 0 B | exact | 6/6 · 35/35 | 17,520 |
| 05:26:32 close after grading and probes | exact | 0 B | exact | 6/6 · 35/35 | 17,520 |

“Exact” means the full pin in the header and compiler SHA-256 `6b6b63a680421468742db8c3159e79a0ede8c926cbc447a7135b49a0d676562c`. Dates, results and the SHA-256 over sorted `lstat` observations (path, mode, size, mtime_ns, ctime_ns, not atime) are in `audit/{before,after-testers,closed}.txt`. Final Git and manifest checks were also repeated at publication. The last two metadata fingerprints match, **not** the first. The checkout already existed and was not exclusively mounted by this trial. I did not remove, repair, reset or stage any checkout files.

## Session and transcript audit

One concurrent `borg.batch` of four fresh `spawn_agent` direct children. Each requested and returned exactly **`openai / gpt-6.3-astra / max / standard`**. No substitutions, reconfiguration, additional agents or retries. I waited via blocking `borg.wait_agent` events, never by polling. Only after completion did I call `borg.list_agents()` and `borg.inspect_agent(target=session_id, include_tools=True, limit=500)` for **each** ID. The spawn, listing and inspection agree. All four ended completed. HTTP and codec each had an automatic goal-continuation turn within the same session, not a new tester or a coordinator hint.

| Task | Exact child session ID | Inspected messages | Tool calls | Remote batches | Release cache writes |
|---|---|---:|---:|---:|---:|
| `http_server` | `01a2c036-16c5-7596-979b-ff5a7f05ce64` | 40 | 18 | 17 | 0 |
| `generic_btree` | `01a2c036-16d3-7f06-a300-54470ad98da2` | 34 | 16 | 15 | 2 builds |
| `zero_alloc_codec` | `01a2c036-16df-79f8-a082-26f0fff083a2` | 32 | 14 | 11 | 1 build |
| `clib_cli` | `01a2c036-16eb-7e8d-9db8-973288fc37d0` | 20 | 9 | 9 | 1 build |

I supplemented abbreviated inspection entries with complete tool arguments and public response text from the same sessions' `query_history` records. The four first instructions matched the staged prompts. All six responses in Appendix B matched the journal text. `audit/spawn.json`, `audit/agents.json`, `audit/inspect.py`, `audit/inspect.log` and `audit/<task>.{calls,commands}` preserve the model records and command audit. Each wrapper supplied the remote host, pin, assigned paths and required exports. I examined the expanded shell arguments, including here-documents, reads, file destinations, compiler invocations, and loopback tests. **Zero forbidden tester reads, local project commands, cross-talk, direct edits to the checkout or model changes observed.** The disclosed own-session goal/plan calls and peer discovery were orchestration metadata, not local shell work, implementation help or access to another tester. Normal compiler resolution of its own runtime is not tester inspection of implementation files.

**Failed control: indirect writes to `$H`.** I instructed the testers to use `--no-cache` but did not enforce a read-only mount or redirect the separate LLVM object cache in their launch environment. The compiler wrote into `$H/cache/build/llvm-parts`. No explicit shell redirection by a tester targeted the checkout. The absolute no-write requirement includes compiler side effects. These are one systemic containment failure with four observed build events, not four separate language findings.

| Command record (`audit/*.commands`) | Start UTC | Cache ctime UTC | Evidence for the 16 objects per group |
|---|---|---|---|
| `clib_cli:175` | 05:13:23 | 05:13:26 | 16/16 SHA-256 matches to retained `clib_cli_release.s.ll.*.o` |
| `zero_alloc_codec:161` | 05:13:34 | 05:13:35 | 16/16 to retained `codec-release.s.ll.*.o` |
| `generic_btree:372` | 05:14:46 | 05:14:48 | 16/16 to first-source replay, including 16/16 cache keys |
| `generic_btree:428–450` | 05:15:44 | 05:15:47 | 16/16 to retained `release.s.ll.*.o` |

`audit/objects.log` and `audit/confirmed.{py,log}` compare actual object bytes by SHA-256 with multiplicity; each group also had 16 `.sha` sidecars. The final tree build replaced its initial intermediates. Rebuilding the initial draft at a different path did not match; `audit/early.sh` used private bind mounts to give copies the original absolute source and output names while directing all writes to coordinator scratch and a fresh cache. That matched the remaining group. This is strong attribution by hashes, timing and reproduction, not a syscall trace. `audit/changed.list` also contains 1,122 paths at or under `$H/target`, including unrelated module/test names starting at 05:11:29, before the first child tool calls. No corresponding trial commands were found. I do not attribute that separate activity to the testers or claim an unchanged filesystem.

## Verification and official grading receipts

Before any quality checks I hashed the six files in `work/` (`audit/work.sha256`). Each grade ran on a fresh byte-identical copy so that the CLI grader's mandatory `buildClib` (`tools/grade-newcomer-p5.mjs:58–69,147–151`) could never expose or leave `mini_crc.c` in a tester directory. Both grader-created copies, objects, samples, executables and any generated source were confined directly to `grading/`; no after-the-fact move into it was necessary. The rebuilt archive also matched the staged digest. At closure the **entire** sorted file manifest, not just four source hashes, compared equal. The only post-handoff directories created under `work/` were empty `target/` directories removed with `rmdir`.

For grading and probes I used a private `bwrap --die-with-parent --ro-bind / / --bind "$R" "$R" --dev /dev --proc /proc --chdir "$R"` mount namespace. I verified the checkout mount read-only and the trial root writable. Unless otherwise noted, the commands in the remainder of this report run **inside** that protection, with the common prefix above. Replays should use a fresh output directory to avoid overwriting evidence. Never run the grader with a writable checkout and its default cache. Tester commands in Appendix B are historical records, not safe replay instructions.

```bash
# Exact quality commands, once per t, cwd $R/work/$t; grading/$t already created.
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$R/grading/$t/native"
# Exact official command, cwd $R/grading; d is a copy in $R/grading/official/$t.
export GRAIL_CACHE_DIR="$TMPDIR/grail-build-cache"
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$d" --compiler "$C"
```

`grading/check.py:14–23` ran on the originals, without the cache override. Each `fmt` was silent; each check returned `ok` with empty stderr. Each build had empty stdout and only `Linking` / `Finished` on stderr, no warnings. See `grading/<task>/{fmt,check,build}.{json,out,err}`. Results, argv, cwd, timings and stream byte counts are preserved individually.

**Infrastructure exception, not hidden passes.** The first grader invocation for each task ran with the read-only mount but no cache override (`grading/check.py:24–27`). All four exited 1. HTTP and CLI printed PASS but the grader import's cleanup failed with `EROFS` removing `$H/.work/build-cache/run-<pid>`; tree and codec additionally reported release ELF link failures, with LLVM's cache-directory error visible in the codec log. These are not four passing processes. `tools/native.mjs:28–41` chooses that internal store only without an external `GRAIL_CACHE_DIR`. The helper was examined by the coordinator solely to run the grader, **not** to adjudicate public guidance. I set that one variable, created fresh grade directories and repeated the same official command, pin, compiler and source. No source patches, skipped modes, tester retries or timeout changes. Compare `grading/<task>/grade.*` and `grading/check.log` against `grading/official.py:14–18`, `grading/official/<task>/grade.*` and `grading/official.log`. The second run returned exit 0 with empty stderr for all four:

```text
PASS [http_server]: port=37511, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The official HTTP grader checks four sequential requests and exit (`:85–129`); the two stdout tasks use native and release with a source check (`:131–145,215–219`); CLI checks two files and a missing path (`:147–170`). These do not replace independent boundary tests.

## Independent probes

The scope was written to `audit/protocol.txt` before I reviewed submissions or the grader. All probe sources and receipts are under `probes/`. The tree and codec drivers use the exact source prefixes through lines 134 and 120 respectively, verified by `cmp`, followed by independent test entry points. `probes/native.sh` checks with `--no-cache --deny-warnings`, then builds with those flags and `--overflow=checked` in both default and `--release` modes. In addition, `"$C" run --check main.grl` on the unmodified tree and codec copies returned 0 and the expected single lines (`probes/repro/<task>/check.*`). This checked interpreter is appropriate for pure Grail, not host I/O or FFI (`docs/reference.md:1588–1593,1770`).

### HTTP · FAIL, probe rc 1

`python3 -u probes/http.py` against `grading/http_server/native` (`http.py:1–81`, `http.log`). Real IPv4 sockets, pipe, EOF and exact status/header/body checks. The core suite passed: 7 fallbacks; empty, encoded, nested and long echoes up to a 65,536-byte request head; bytewise fragmentation; 80 reset/health pairs; 1,500 sequential echoes; then 300 concurrent echoes while 16 partial requests remained open. With a 96-descriptor ceiling the process held 6 descriptors at each 500-connection checkpoint, 22 during the pending requests. RSS samples were 5,540 / 7,596 / 7,600 KiB. No growing descriptor count was observed. A 131,072-byte split POST waited for its final byte; after `bye`, a new connection was refused during drain and 16/16 pending echoes completed. Idle EOF was 3.0 s. These checks complement the consuming deferred closes at `work/http_server/main.grl:72,109`, not a proof of leak freedom. All five servers, including the three boundary runs below with cleanup shutdowns, exited 0 with empty stderr. S1 and S2 caused **the probe** to exit 1.

#### S1 · `bug` · submission — valid chunked requests never reach routing

`tasks/http_server/TASK.md:3–10` requires an HTTP/1.1 server, including POST shutdown and a fallback. `work/http_server/main.grl:43–50,86–88` rejects *any* transfer encoding before `route` at line 101. `probes/http.py:83–94` sent these complete requests on separate connections to each of three fresh servers (escapes denote literal wire bytes):

```text
POST /other HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\n\r\n3\r\nabc\r\n0\r\n\r\n
POST /shutdown HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n
```

In **3/3** repetitions both requests produced EOF with zero bytes, not `404 ... not found` / `200 ... bye`. A following health check succeeded: the server was still listening. A normal `Content-Length: 0` shutdown then succeeded. Chunked framing, even for an empty body, is valid HTTP/1.1 (protocol rule: RFC 9112 §7.1). The brief's response `Content-Length` is not a request-framing restriction. The handoff correctly disclosed rejecting transfer encoding, but that does not make these malformed requests. One cause, not separate charges for each route or failure to stop. Decode valid chunked bodies within the same bounds before dispatch.

#### S2 · `bug` · submission — HEAD sends forbidden content

`probes/http.py:83–86` sent `HEAD /other HTTP/1.1\r\nHost: localhost\r\n\r\n`. All three servers returned `HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found`. `work/http_server/main.grl:10–13,38–40` always appends the representation. For the brief's “valid HTTP/1.1” fallback, a HEAD response must end at the blank line (RFC 9110 §9.3.2; RFC 9112 §6.3). The nine-byte **length** can describe the GET representation; the nine **content bytes** cannot be sent. Suppress content for HEAD regardless of status. This is separate from request framing. I used the HTTP semantics named in the brief, not an extra Grail documentation source. No requirements for keep-alive, TLS or a general web framework were imposed.

### B-tree · PASS

`bash probes/native.sh tree` → `probes/tree/deep.log`, rc 0 twice. `work/generic_btree/main.grl:4–34,47–80,95–133` implements a degree-2 recursive tree using natural comparisons, median promotion and root growth. The original `main:135–183` does the actual permutation, overwrites and both specializations. `probes/tree/deep.grl:136–196` folds the node graph independently of `get` and `in_order`: 1–3 entries, strictly ordered separators, child count, subtree extrema, equal leaf depth and total size. Ascending, descending, modular and alternating-end streams each inserted 16,384 even keys, replaced every key three times, added and replaced the maximum `u64` by literal, and checked all hits and interleaved misses. Heights were **13, 9, 9, 12** for 16,385 keys in both modes. Lines 198–227 exercised six owned `string → []string` trees with 2,048 Unicode-prefix keys each over three passes. `task::containment_stats().live_allocations` returned **0 → 0** each build (`docs/reference.md:1382–1383`); this measures net live allocations, not all transient activity.

### Codec · PASS

`bash probes/native.sh codec` → `probes/codec/deep.log`, rc 0 twice. `work/zero_alloc_codec/main.grl:1–84,86–124` implements checked kind conversion, three wire layouts, capacity checks before mutation and a stack-only verification path. `probes/codec/deep.grl:122–184` generated independent bytes with integer division and explicit narrowing. Per build: **196,608** frames spanning every `u16` length, all tags and both booleans, every shorter prefix and capacity, offset/sentinel checks, exact and oversized output, trailing bytes, 253 invalid kind bytes × 9 input lengths = **2,277** errors, all **256** raw Ack values. These are structured tests, not exhaustive `u32` enumeration.

For `encode`, `decode`, `verify`, `main`, `check_round_trip` and `check_decode_error`, `"$C" check main.grl --no-cache --deny-warnings --report "effects:alloc:$fn"` returned **0 leaves, 0 sites** for each (`probes/repro/log`). Deep `main` was likewise clean. The allocating control `"$C" check negative.grl --no-cache` in `probes/codec` returned **1, E6221 at 2:23** with `main -> rt_new -> rt_alloc_unzeroed`. This tests Grail's transitive allocation contract (`docs/reference.md:1152,1166–1172`), not an external heap trace.

### CLI · PASS

`(cd probes/cli && python3 -u test.py)` → `cli.log`, rc 0. `test.py:5–16` checks header layout at compile time (offsets 0/8/16/20/21/22, size 24, alignment 8), then independently computes CRC with `binascii.crc32`, FNV-1a by masked integer multiplication and the other fields from raw bytes. `test.py:17–40` compares exact stdout, empty stderr and rc 0 for **282 files**, including every single byte, empty, binary boundary sizes, non-UTF-8 and long names, and a 16,843,010-byte all-255 file (`sum=4294967550`). A second bogus argument was ignored. All **9** error paths returned 1, empty stdout and clear stderr: missing argument, empty path, absent, permission-denied, symlink loop, dangling link, directory, invalid-byte missing path and overlong component. This checks whole-buffer operation and ABI bounds, not arbitrary-size streaming or recovery from OOM. No FFI interpreter behavior was required.

## Reproduction and adjudication of Grail findings

No tester opinion was counted automatically. The main replay is `bash probes/repro/verify.sh` (`probes/repro/log`). It uses copies of the saved attempts plus independent minimal controls. In `probes/repro/`, the shorthand **check X** means `"$C" check X.grl --no-cache --deny-warnings`. **Run X** means `"$C" build X.grl --no-cache --deny-warnings --overflow=checked -o "$PWD/X" && ./X`. The following rulings use the pinned binary and allowlisted public text, not compiler internals.

### F1 · poor-message · Boolean guard before pattern binding

HTTP friction 1. Check `http_first` and `http_guard`. Both exit 1. `http_first.grl:23:39` reproduces the original `else if`; `http_guard.grl:4:32` isolates the cause:

```text
error[E0001]: undefined name `msg`
 --> http_guard.grl:4:32
  |
4 |     if method == "GET" && Some(msg) := path.strip_prefix("/echo/") {
  |                                ^^^
```

Check and run `http_guard_ok` with `if Some(msg) := path.strip_prefix("/echo/") && method == "GET" {` → `ok`, `hello`, rc 0. See the final `work/http_server/main.grl:30`, `$B/enums-and-errors.md:229–233`, `docs/reference.md:496–498`, `docs/style.md:528–532`. The docs start with a pattern; I do not infer a guarantee of boolean-first syntax. The error treats the intended binding as an unexplained lookup instead of identifying the pattern position. Suggest leading with the pattern. One diagnostic finding, not a second language limitation.

### F2 · limitation · empty source-side `target/`

HTTP 2, tree 3, codec F1 and CLI F1 are the same effect. On **each** delivered source, from an initially target-free work directory, `grading/check.py:18–23` ran the three quality commands in order, inspected the directory immediately after each and removed it only if empty:

```text
fmt   rc=0  no target/
check rc=0  ok; created target/ []
build rc=0  external -o honored; created target/ []
```

`grading/check.log` has all twelve observations. The independent build is not merely inheriting the directory from `check`. `docs/reference.md:1768–1769,1772` says checking emits no code and documents explicit and default output. It does not promise no directory creation. `probes/ro/test.sh:3–6` additionally checked and built the codec from a read-only source copy with output under `$TMPDIR`: rc 0 twice and no directory. Not a correctness defect or a required source write. Nevertheless every tester had to inspect and remove an unnecessary directory for a source-only handoff. That repeatable output-isolation friction counts once, even though two testers proposed `none`. Defer directory creation until needed. It is not the nonempty release cache in F5.

### F3 · doc · contradictory instructions for deriving equality

Tree 2. `docs/reference.md:765` says “also derive or implement `Eq` on the type”; `$B/generics.md:243–245` says `$derive(Ord)` derives `Eq` automatically. `probes/repro/derive.grl:2–11` derives only `Ord` on a record containing a string and integer, then checks direct equality and a generic `<`/`==` comparison. Check and run `derive` → `ok`, `derived equality works`, rc 0. Check and run `tree_audit` (`:206–242`) also produced `owned records=200` and `audit passed`. The book describes the observed derive behavior. Distinguish the interface prerequisite for a handwritten implementation from the automatically generated equality; do not tell newcomers to add a redundant derive.

### F4 · doc · incomplete match-arm guidance

Codec F2. `docs/style.md:524–526` lists unbraced `return`/`break`/`continue` and says to use braces for other statements. `docs/reference.md:512` and `$B/enums-and-errors.md:415–421` explicitly include unbraced `assert(...)` as well. This is a guidance gap, not a claim that style and grammar must always coincide. The “Live” wording makes a supported, formatter-preserved arm look excluded without identifying a deliberate style distinction.

`probes/repro/arm.grl:5` has `Some(v) => assert(v == 3),`; `codec.grl:94–99,117` has the actual error assertions. For each, `"$C" fmt NAME.grl`, `"$C" fmt --check NAME.grl`, check and run succeeded with no warning. `cmp` confirmed the codec remained identical. Include `assert` in the list or label a stricter stylistic preference explicitly. One documentation issue, no compiler issue.

### F5 · bug · `--no-cache` release writes persistent LLVM cache entries

Coordinator-only. This is separate from the empty working-directory artifact. The handoffs saw no cached **contents there**; the wider audit identified actual populated objects elsewhere. `docs/reference.md:1768` offers `--cache` / `--no-cache`. `$B/modules.md:238–257` describes the build store and the distinction from uncached builds. Searching all 35 files for `GRAIL_CACHE_DIR` and `--no-cache` turned up no release partition exception or override instructions. I count the observed cache-write behavior, not an additional documentation issue for the same cause. This does **not** establish erroneous reuse or wrong code.

Independent repro with `work/zero_alloc_codec/main.grl` copied to `probes/cache/main.grl` (`probes/cache/probe.sh:3–18`; use a new cache directory for every invocation):

```bash
cd probes/cache
export GRAIL_CACHE_DIR="$(mktemp -d "$TMPDIR/isolated.XXXXXX")"
"$C" build main.grl --no-cache --deny-warnings --release -o "$PWD/fresh"
find "$GRAIL_CACHE_DIR" -type f -printf '%P\n'
```

`probes/cache/results.log`: default 0 files; `--release --lto=off` 32 files; `--release` 32 files. All builds and binaries exited 0. Both release stores held 16 objects and 16 sidecars under `llvm-parts`, each object matching a newly emitted numbered intermediate by SHA-256. These are persistent cache copies, not merely files next to `-o`. The first experiment used separate empty stores, ruling out stale cache contents; the actual checkout attribution is above. Honor `--no-cache` through the partition stage. Regardless of a compiler fix, enforce read-only mounts and per-tester cache roots from the very first command in future trials.

### F6 · poor-message · compact postfix dereference followed by equality

Coordinator-only. `probes/tree/draft.grl:191:45` originally used `keys[TOTAL].*==mx` and received `&& and || need bool operands`. `bash probes/repro/syntax.sh` isolated the following pair (`probes/repro/syntax.log`):

```grl
fn main() {
    n := 7u64;
    p := &n;
    assert(true && p.*==7);
}
```

`"$C" check tight.grl --no-cache` → rc 1 at **4:23**, `error: && and || need bool operands`. Removing `true && ` in `noand.grl` yields rc 1 at **4:15**, `error: a condition must be a bool; compare explicitly (n != 0)` despite the apparent comparison. Changing just `p.*==7` to `p.* == 7` → rc 0. `"$C" fmt tightfmt.grl` on a copy of the rejected input made exactly that repair, and the same check returned `ok`. `docs/reference.md:390–393,445–457` gives postfix `.*`, equality, logical and assignment operators; `$B/ownership.md:312–314` shows spaced comparisons. The adjacent operator tokens can be ambiguous. I do not assume every adjacency is promised; the misleading type advice fails to identify the token boundary or suggest whitespace. One diagnostic root for both forms, not a bug in the final tree.

## Other candidates — no additional count

- **Tree 1 — float ties.** Check and run `tree_ties` and `tree_tied` (`:24–35`, test at `:136–150` / `:135–149`). Both check and run successfully. First: `len=3 nan_old=0 zero_old=2`, `nan_hit=false zero_hit=true`. Revised: `len=2 nan_old=1 zero_old=2`, `nan_hit=true zero_hit=true`. `$B/generics.md:243–248`, `$B/numbers.md:179–181,195–198`, `docs/reference.md:765` explain NaN ordering versus IEEE equality. A tester algorithm mistake, corrected at `work/generic_btree/main.grl:24–34` by testing order ties; neither a Grail defect nor a remaining submission failure.
- **Tree 4 — ownership and recursion.** Check `tree_first` → `ok`. The original question about recursive vectors, split tails, old values, borrowed traversal, receiver lifetime elision and natural generic comparisons is answered in `$B/records-and-vectors.md:41–44,58–76`, `$B/ownership.md:215–218,296–314`, `$B/methods.md:48–55`, `$B/generics.md:17–19,72–80,241–245`, `docs/reference.md:403–407,670–673`. Rechecked in `main.grl:12–34,52–92,109–132` and the owned deep probe. No rejected workaround.
- **Codec F3 — application policy.** `tasks/zero_alloc_codec/TASK.md:4–6` leaves trailing bytes and noncanonical flags unspecified and provides no additional payload. `main.grl:21–84` reads a first complete frame, maps nonzero to true, encodes 0/1 and treats `len` as a field. Check and run `wire` → `PASS frames=774 raw-flags=256 unknown-kinds=253`. The independent sweep agrees. See `docs/reference.md:190–200`, `$B/bytes-and-text.md:241–250`, `$B/control-flow.md:29–30`. These document language operations, not this application protocol.

- **CLI interpretation notes.** `work/clib_cli/main.grl:4–28` follows `mini_crc.h:7–20`, `docs/ffi.md:71–86,225–232,472–478,501–512` and `$B/ffi.md:46–52,122–131` for the C-layout record, slice pointer/length pair and writable out slot. It checks the return before reading fields. `main.grl:30–34` uses the documented byte-exact first argument, recoverable read, context and fallible main (`$B/host-io.md:20–37,61–66,119–138`, `docs/reference.md:985–1005,1664–1672`, `$B/enums-and-errors.md:308–333`). The native ABI and process tests confirm the interpretation; `docs/style.md:444–452` and the checked-subset references above support native testing. No requirement to call the CRC function twice or force a null out-pointer failure.
- **HTTP 3 and tree 5 — routing escapes.** `python3 audit/inspect.py` parses the exact recorded Python call text, without executing the tester commands. Parsing HTTP sequences 7/12 and tree sequence 7 independently reproduced the invalid escapes `\/`, `\.` and `\(`. The resulting HTTP command at `audit/http_server.commands:7` contains a control byte 0x02 instead of the intended backreference; compare `:10` and `tmp/http_server/routing.txt:1–11`. Raw literals address the Python quoting problem. No Grail runtime or public-language-documentation fault. The coordinator likewise encountered non-raw routing literal warnings, not compiler warnings.
- **CLI F2 — awk.** `probes/repro/verify.sh:44–45` reruns both searches against `docs/ffi.md`. The first reports `warning: regexp escape sequence` for `\&`, rc 0; plain `&` removes it, rc 0, byte-identical matches. Shell tooling, not Grail.
- **Coordinator harness drafts.** `probes/codec/draft.log` E6200 at 128:13 and 179:17 correctly explains that `_` hides an error; explicit `Ok(_)` and `Err(_)` arms resolved it (`docs/reference.md:1027`, `$B/enums-and-errors.md:549–555`). `probes/tree/draft.log` W0005 at 222:9 correctly suggests an underscore for an unused index. These are not submission warnings. The independent F6 issue is recorded separately. Two transient remote transport errors during audit-record transfer were resolved by smaller remote writes; no other execution host or additional tester was used.
- **Scope.** The server's finite request and write budgets, percent-preserving echo, no keep-alive and single-response policy are not separate charges. Neither are deletion or persistence absent from the tree, codec policies left open by the brief, the CLI's in-memory file read, nor the choice to test on the assigned platform only. The runtime suites are finite evidence, not proofs for all inputs.

## Disposition

Do not certify Gate 5 on this trial. Fix the contradictory guidance and diagnostics, remove avoidable output side effects, and address the HTTP framing and response boundaries. For a future blind trial, enforce a read-only checkout at the mount level and private caches from launch, not merely a clean status check at closure. This report does not alter the pin, rewrite the delivered source or retroactively replace the testers' evidence.

## Appendix A · Evidence digests

`audit/work.sha256` is relative to `work/`. The public and input manifests use absolute paths. Other paths below are relative to the trial root.

```text
b5a69efdbace234d2bb5f015eec0d227cd6d767a431b368daf8048afdbeea9e5  audit/input.sha256
31746c9408bafeaa21dd11bcb7ad2d5489ffbfa45d37e30e5a411e11a9d46b91  audit/public.sha256
56a50bd291eeff7582e82869abb7160c91b5579e0dd34cd18558eeeab85a2146  audit/work.sha256
3816ab24114dbfd6fbba2889d7afe90b16132bf29b2f16ba35a4fd735d5e90fb  audit/spawn.json
5eee467bb392574aa43573edf21288d658f7ee798093243ccd191655c7364cdc  audit/agents.json
4ef2cd034686e2564b017fe52158f56e18710c0c100b5057321a3a966c8c60b0  audit/protocol.txt
d3d56b5b62fc091a3691c457963345ce80a6cd2aa347ac43a17b378ba1282c08  audit/before.txt
395a4d02d1e6bf2cd2f86671df2f06f90ecbbfa678509f064a4448224d54da97  audit/after-testers.txt
6710c8b7687c0576f93198e6d1b408149f1ae77b012cd9d0c6e48327f78268ab  audit/closed.txt
d62b19d873ecc6763debd3055630b3108d1cd5be58d1c99b037857b7aebb5a38  audit/confirmed.log
fd5aa51e4ef1a342f277e98d2003012c7d87ffdb8cabc1165a2736ef706c9c0b  audit/objects.log
```

### Tester handoff files

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  ./clib_cli/libmini_crc.a
91fe001166224d2de6f3603a5addac9cf6c4edfb1c2f7755cb3517b0c1ee1dc5  ./clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  ./clib_cli/mini_crc.h
9f0a1dafe8a6bc5ec1a192901265d13538da866379596f7608fd106d911820c1  ./generic_btree/main.grl
bb16d9df54796e001d7a968194d62be81fb58750432d8cd4a2ae03b57c97796e  ./http_server/main.grl
8443a78cdad501eae4eca39a1dbce0076fabba32b1e940f9b52fa721f83074cf  ./zero_alloc_codec/main.grl
```

### Staged inputs

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  /home/shulgin/grail/.work/p9-astra-t28/tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  /home/shulgin/grail/.work/p9-astra-t28/tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  /home/shulgin/grail/.work/p9-astra-t28/tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  /home/shulgin/grail/.work/p9-astra-t28/tasks/zero_alloc_codec/TASK.md
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /home/shulgin/grail/.work/p9-astra-t28/work/clib_cli/mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  /home/shulgin/grail/.work/p9-astra-t28/work/clib_cli/libmini_crc.a
```

### Public allowlist

```text
74788b8be1778f02e0b18c0b54c0c421244374a2b4f3226b2926f912ae082f8b  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/bindings.md
25acb6890bc702f32819929a6fb7af482570879bc524667395b701fc41ab766e  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/bytes-and-text.md
16d676906c6d4ef595fbe1a836332a69fc9720285126e7817d90c4b5a187d71a  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/cheatsheet.md
d4dd3cf42f9b8d22bd9d2ac16e21c9c288e39a6064e5743012d0dcff5acc51b0  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/cleanup-and-boundaries.md
cd3ee174434217bb19bf1721b860365783bd421cf2cd321817f2220c65d5a713  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/closures.md
f4772319c4230eea307711f4fcdbb99bd7a5bb9b3619bef314fcae12046812e1  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/collections.md
ff7ac66e11a28141178d53b7067a7f9115868ff0e4738cef0d6f3c7a95dbd511  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/compile-time.md
5a960def90c746c29d05791f6dbcbb968d0cd5075eda5f620715589c9ab763d7  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/concurrency.md
14ea842d0b41e9dc16b65a835ac7b519d7ff240fb2b5b488f881400182e5c48b  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/control-flow.md
5bb0e4e4b040890872ef481f35e5d229853120514e8e80280051011c4f7ce2e4  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/enums-and-errors.md
3cba272ad22063a08cad6cf3c42defb73f64625f4e22a912f50c9d046d47c02a  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/ffi.md
24129b9f709bd1864966bfdad5073460710878ff99975a082dad6ffb6ea27a13  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/functions.md
eb12c9b7f4c7ffdec93cc8f8e6553f1d06d38ee3791c29c44302d04870a72e6e  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/generics.md
c91f2ebf22f91213f63357b7390c0c94ae092f6ae1c493ae5647d745c4ad02d2  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/host-io.md
a2b620d0892366928940bca4f3db1112144313aad08fe6c0e1ad4bba4735e467  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/hot-reload.md
90c19b5d4b73209050123b70c7fb07bef23486b1b53e20c4293202c2591cff93  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/introduction.md
9cb1425cba477c7f53dd4c3f49f22bbb208111f9e554c6f2a374662631a3653e  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/iteration.md
1d17bb2312d9f311010c8d9ae9fcf8af2054fbfb89ad693c2ea1da5d16d126cb  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/methods.md
ad4c34c8edfba837d913481fccd05bc1df3ded926119f3d4a6f49df0109b94ce  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/modules.md
1a53469519fd52f2d368640000439fac73d2e200ca11cfbf7c466b3bc4c43a40  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/numbers.md
9e8c158c4b55b7f3ddac9bd749ad257f98962bf3fc29b7c79e1ef36deb888cea  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/ownership.md
51794bd217f4d5ec622da43a84d96d0571a189c95e3ffa6fef3a771c43c35233  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/packages.md
d93cdc2afc51ef22e4068335fd11306438d977d1c88db926fdefabc0eb59ea18  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/performance.md
5d0b288e2a8d0a8f48d7a339beb33d48de6e0d6a83b51bba71d1474191524f7e  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/records-and-vectors.md
f35144c7239610144d39be9815d4cf3a94977390ce4d5859c1f425de6d9d41b9  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/refinements.md
efa6d5b48a458a9f5ce293223eb60cdc5430b9258b0ffff8544c6a9217a30d67  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/standard-library.md
e30f6f0ac2db0681f9aee24298e393a103d12c007dbb58109befcebc8fc8d6fe  /home/shulgin/grail/.work/p9-astra-t28/_book_rendered/views.md
b9b2cdee0ad0bd491967bdc8cde574ab3edf39d4492bed97f8fac0905c702db7  /home/shulgin/grail/.work/gate4-69f1b5c86/checkout/docs/reference.md
058f0031bc814fd1e91951522790382df57c33bfa3811433597da5b11c3516a7  /home/shulgin/grail/.work/gate4-69f1b5c86/checkout/docs/style.md
1a788789e2a2fab420c92b30736ad58bda00a266d38367029bd5efdf29cb3d7f  /home/shulgin/grail/.work/gate4-69f1b5c86/checkout/docs/ffi.md
b62fba5a34263633c7923c30fec1cf2b1b63d5ed297ab8a608da3ba7312a48fc  /home/shulgin/grail/.work/gate4-69f1b5c86/checkout/docs/contracts-guide.md
4b8cb46c8f89914cfdf10ced6f2aa3e4a98148aebeb3987ea59801f0d1d98b90  /home/shulgin/grail/.work/gate4-69f1b5c86/checkout/docs/packages.md
7a6f4174b80d3cd3bf975d8844fc4b95b6a8298f466701c83775556b405cd625  /home/shulgin/grail/.work/gate4-69f1b5c86/checkout/docs/defaults.md
dfd007accd4febe0a6dfb349e34fc4167892c85c0d2c01458a4d3be194564867  /home/shulgin/grail/.work/gate4-69f1b5c86/checkout/docs/design-rules.md
21fe0be0416ebb4d5db87d7ae6bef7dd632a7c87e06e94db3afcd72677844f83  /home/shulgin/grail/.work/gate4-69f1b5c86/checkout/docs/composition-tables.md
```

## Appendix B · Verbatim tester handoffs

The original responses follow as fenced Markdown source. Session labels, UTF-8 digests and fences are editorial; the text inside is unchanged. The two automatic closing replies are included separately. Tester assessments are not the coordinator’s rulings.

### `http_server` — original handoff

`01a2c036-16c5-7596-979b-ff5a7f05ce64` · message SHA-256 `698d41203fcfd82a69d787203fa67a81cae2bd9e37cf5e3d548dea530aa48080`

````markdown
# HTTP server — completed and verified

**Delivered:** `/home/shulgin/grail/.work/p9-astra-t28/work/http_server/main.grl`

The work directory contains only `main.grl` (131 lines, 4,270 bytes). All test programs, compiler outputs, diagnostic reproductions, logs and binaries are in `/home/shulgin/grail/.work/p9-astra-t28/tmp/http_server`.

Final source SHA-256:

```text
bb16d9df54796e001d7a968194d62be81fb58750432d8cd4a2ae03b57c97796e
```

## Implementation

- Binds `127.0.0.1:0` and announces the assigned port through unbuffered `println` (`main.grl:106–110`).
- Uses `task_scope` with an independently owned stream per handler (`main.grl:112–130`).
- Implements the requested health, echo, shutdown and fallback routes (`main.grl:10–41`).
- Accumulates fragmented request headers, recognizes the header terminator across reads, and consumes declared request bodies (`main.grl:43–104`).
- Uses an atomic shutdown flag and `listener.shutdown()` before acknowledging shutdown. The scope drains existing handlers without cancelling them.
- Uses deferred, consuming `close()` calls for every accepted stream and the listener (`main.grl:72,109`).

## Build and formatting receipts

With the supplied environment and working-directory prefix:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/server"
```

Final verification:

```text
fmt --check status=0
ok
check status=0
     Linking /home/shulgin/grail/.work/p9-astra-t28/tmp/http_server/server
    Finished /home/shulgin/grail/.work/p9-astra-t28/tmp/http_server/server in 1.26s (1 compiled)
build status=0
```

No compiler warnings or errors in the delivered source. Receipt: `$TMPDIR/final-build.log`.

## Genuine runtime tests

I launched the compiled executable as a subprocess on archlinux and exercised it using real TCP sockets on IPv4 loopback. The harnesses check response status, exact body bytes, `Content-Length`, `Connection: close`, EOF and process termination.

Commands:

```sh
python3 "$TMPDIR/wire.py"
python3 "$TMPDIR/drain.py"
(ulimit -n 64 && python3 "$TMPDIR/edges.py")
```

All three suites passed both their initial runs and their final reruns.

| Test | Final result |
|---|---|
| Listening announcement through a stdout pipe | PASS |
| Health, echo, shutdown and nine fallback cases | PASS |
| Empty echo, nested paths, encoded text and UTF-8 byte lengths | PASS |
| Health and 192 echoes while 14 other requests remained incomplete | PASS |
| Immediate refusal of connections after shutdown acknowledgement | PASS |
| Completion of all 14 previously accepted requests after shutdown | PASS |
| Second, already-in-flight shutdown request | PASS |
| Idle client cannot indefinitely prevent shutdown | PASS — EOF at 3.001 s |
| Byte-at-a-time fragmented UTF-8 request | PASS |
| 65,536-byte request head, 65,496-byte echo | PASS |
| 128,000-byte request body | PASS |
| Nine incomplete, malformed or unsupported request cases followed by health | PASS |
| 128 peer resets, each followed by a successful health request | PASS |
| 1,024 sequential echo connections under a 64-descriptor limit | PASS |
| Shutdown waits for a fragmented declared body | PASS |

Representative actual wire responses from `$TMPDIR/final-wire.log`:

```text
LISTEN 38801
b'HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok'
b'HTTP/1.1 200 OK\r\nContent-Length: 5\r\nConnection: close\r\n\r\nhello'
b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found'
b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye'
exit 0 extra stdout b'' stderr b''
```

Actual graceful-drain receipt from `$TMPDIR/final-drain.log`:

```text
LISTEN 39461
14 incomplete; concurrent health + 192/192 echoes; 0.014s
shutdown + immediate refusal 0.000s; process still draining
14/14 complete after shutdown; 0.101s total after POST
exit 0 extra stdout b'' stderr b''
PASS drain
LISTEN 38731
idle client EOF 3.001s
exit 0 extra stdout b'' stderr b''
PASS bounded idle shutdown
```

The refusal test actually attempted another TCP connection while the server process was still alive and draining. It required `ConnectionRefusedError`; merely observing process termination would not pass it.

Every final server invocation exited with status 0, no additional stdout and empty stderr. The descriptor-limit test provides behavioral evidence against stream descriptor leakage, in addition to the compiler's linear-handle checking. I did not perform independent heap or kernel descriptor instrumentation.

Reproduction files:

- `$TMPDIR/wire.py:9–35,42–79` — subprocess management, framing assertions and route cases.
- `$TMPDIR/drain.py:5–53` — concurrent traffic, in-flight requests, shutdown and idle timeout.
- `$TMPDIR/edges.py:4–45` — boundary cases, disconnects, repeated connections and fragmented bodies.
- `$TMPDIR/final-{wire,drain,edges}.log` — final runtime receipts.

## Friction and diagnostic report

### 1. Boolean-first pattern chain reports an undefined binding

**Primary category: poor-message. Resolved.**

My first implementation put the method comparison before the pattern binding:

`$TMPDIR/first.grl:23`

```grl
} else if method == "GET" && Some(msg) := path.strip_prefix("/echo/") {
    reply(stream, "200 OK", msg);
```

Original command:

```sh
"$C" check main.grl --no-cache --deny-warnings
```

Actual diagnostic, preserved in `$TMPDIR/first.check`:

```text
error[E0001]: undefined name `msg`
  --> main.grl:23:39
   |
23 |     } else if method == "GET" && Some(msg) := path.strip_prefix("/echo/") {
   |                                       ^^^
```

Exit status 1.

I isolated it independently in `$TMPDIR/guard.grl:1–7`:

```grl
fn main() {
    method := "GET";
    path := "/echo/hello";
    if method == "GET" && Some(msg) := path.strip_prefix("/echo/") {
        println(msg);
    }
}
```

```sh
"$C" check "$TMPDIR/guard.grl" --no-cache --deny-warnings
```

Actual output:

```text
error[E0001]: undefined name `msg`
 --> /home/shulgin/grail/.work/p9-astra-t28/tmp/http_server/guard.grl:4:32
  |
4 |     if method == "GET" && Some(msg) := path.strip_prefix("/echo/") {
  |                                ^^^
```

Exit status 1.

Changing only the condition order in `$TMPDIR/guard_ok.grl:4`:

```grl
if Some(msg) := path.strip_prefix("/echo/") && method == "GET" {
```

```sh
"$C" check "$TMPDIR/guard_ok.grl" --no-cache --deny-warnings
```

Output: `ok`, exit status 0.

The delivered source uses this order at `main.grl:30`.

Public references:

- `$B/enums-and-errors.md:229–233`
- `$H/docs/reference.md:496–498`
- `$H/docs/style.md:528–532`

The public examples all begin with a pattern. The book specifically describes continuing an `if Pat :=` with further conditions. Consequently I am **not** claiming that boolean-first chains are promised syntax or that the compiler accepts an invalid program. The friction is that `undefined name` points to the intended declaration without explaining the problematic ordering. A diagnostic suggesting that the pattern precede the boolean guard would have made this immediately understandable.

### 2. Empty `target/` directory created during no-cache checking

**Primary category: none — observable tooling side effect, not a demonstrated compiler defect. Resolved.**

I noticed an unexpected empty `target/` in the work directory despite explicitly selecting a binary destination in scratch. I isolated its creation on the final pass.

Reproduction against the delivered `main.grl:1–131`, starting without `target/`:

```sh
"$C" fmt --check main.grl
ls -A .
"$C" check main.grl --no-cache --deny-warnings
ls -A .
```

Observed:

```text
fmt --check status=0
main.grl
ok
check status=0
main.grl
target
```

The subsequent build succeeded. `ls -la target` showed only `.` and `..`.

Public references:

- `$H/docs/reference.md:1768–1769` — build destinations and no-cache checking.
- `$H/docs/reference.md:1772` — formatter invocation.

The stated checking contract is that it does not emit code; it does not explicitly promise that no directory will be created. I therefore would not categorize this as a bug or documentation contradiction. It was friction because of the strict source-only delivery requirement.

Resolution:

```sh
rmdir target
```

Final `ls -A .` produced only `main.grl`. Evidence is in `$TMPDIR/final-build.log`.

### 3. Routing-string escaping during documentation searches

**Primary category: none — my own command-routing mistake, not Grail. Resolved.**

Two Python routing literals for remote documentation searches were initially non-raw strings. The exact original commands, corrected search and warning text are preserved at `$TMPDIR/routing.txt:1–11`.

First warning, lines 3–5:

```text
<borg-runtime>:2: SyntaxWarning: "\/" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\/"? A raw string is also an option.
```

The command included a `sed` replacement written as `\2` inside the routing string, which became a control byte and spoiled the displayed filename/line labels. The remote search itself exited 0. I reran the search using a raw routing string with a corrected `sed` expression (`routing.txt:6–7`).

Second warning, lines 9–11:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

That remote search also exited 0, and its displayed results remained usable. I used raw routing literals thereafter.

No Grail compiler diagnostic or applicable Grail public documentation reference exists for this Python quoting mistake. The searches concerned, among other authorized passages, `$B/standard-library.md:77–134` and `$H/docs/reference.md:1422–1440`. No source files were affected.

### Other documentation experience

I encountered no additional failed compiler commands, failed runtime assertions, undocumented API substitutions or confirmed language/runtime bugs. In particular, the following public documentation was sufficient and agreed with the observed behavior:

- `$B/standard-library.md:95–115,121–134,159–175` — ephemeral listener, timeouts, socket shutdown, disconnected writes and consuming close.
- `$B/standard-library.md:432–439` — unbuffered stdout and fallible `main`.
- `$B/concurrency.md:440–470,504–521` — draining scoped tasks, shared listener shutdown and permitted captures.
- `$H/docs/reference.md:214–220` — text splitting, prefix removal, finding and parsing.
- `$H/docs/style.md:253–259` — linear handles and close results.

## Implementation limitations

These are intentional boundaries of this standalone implementation, not claims about missing Grail capabilities:

- `main.grl:6–8,61–104`: maximum request head of 65,536 bytes, three-second total request-read budget and three-second write timeout. An indefinitely incomplete request is closed rather than allowed to prevent shutdown forever.
- `main.grl:22–30,86–88`: expects an HTTP/1.1 request line and UTF-8 request head. Echo returns the path suffix without percent-decoding; query parameters are excluded.
- `main.grl:43–59`: supports absent or single valid `Content-Length` framing; rejects transfer encoding and duplicate lengths. No chunked decoder or `100 Continue` implementation.
- Malformed, incomplete or unsupported framing can cause connection closure without an HTTP error response. Valid unmatched routes receive the required 404.
- `main.grl:114–125`: timed-out accepts retry; an unexpected non-timeout accept failure outside shutdown propagates rather than being silently retried forever.
- One request per connection, as required by `Connection: close`. No production admission-control limit, keep-alive, TLS or general-purpose HTTP framework.
- Tested on the assigned archlinux host with the exact pinned compiler, not on other platforms or compilers.

The brief did not require a general HTTP implementation beyond the specified behavior. All specified route and graceful-drain tests passed.

## Control disclosure

All task filesystem operations, shell commands, documentation reads, searches, edits, compiler invocations and runtime tests were routed through `borg.exec(..., host="archlinux")` using the assigned prefix. I used the exact pinned compiler and `--no-cache` for checking and building. I did not use other checkout inputs, external sources, Git, other Grail binaries, agents or team-state inspection. All TCP testing was against my own loopback server. Supplied inputs remain unchanged.

**One control exception to report:** in addition to the permitted `borg.list_instances(query="archlinux")` discovery, the orchestration harness required own-session goal/plan bookkeeping. I invoked `borg.get_goal()`, `borg.create_goal(...)`, `borg.get_plan()` and `borg.update_plan(...)` during startup. These are non-exec metadata calls outside the user's literal exec-only whitelist. They did not read task files, perform project computation, access another agent, change agent settings or supply implementation assistance. I am reporting them rather than claiming unconditional compliance with that restriction.

The only delivered work artifact is the formatted, warning-clean `main.grl` identified above.
````

### `http_server` — automatic continuation · closing response

`01a2c036-16c5-7596-979b-ff5a7f05ce64` · message SHA-256 `445ba70fdd09d6b2e57098af48f314804b2154481430344399f31ed2ed711c1c`

````markdown
**Goal complete.** I independently reverified the delivered `main.grl` on archlinux using the pinned compiler. No source changes were necessary.

- Source SHA-256 matched the original handoff before and after verification.
- `fmt --check`: passed.
- `check --no-cache --deny-warnings`: passed.
- Fresh `build --no-cache --deny-warnings`: passed in 2.05 seconds.
- All three real TCP client suites passed again.
- All four server processes exited with status 0 and empty stderr.
- The work directory contains only `main.grl`.

Fresh concurrency results:

```text
14 incomplete; concurrent health + 192/192 echoes; 0.026s
shutdown + immediate refusal 0.000s; process still draining
14/14 complete after shutdown; 0.101s total after POST
PASS drain
idle client EOF 3.001s
PASS bounded idle shutdown
```

The 128 peer-reset cases and 1,024 sequential connections under the 64-descriptor limit also passed again.

**Additional verification receipt:** `/home/shulgin/grail/.work/p9-astra-t28/tmp/http_server/reverify.g1J8pwi7/receipt.log`

The original handoff's diagnostic reproductions, friction classifications, implementation limitations and control disclosure remain applicable. No additional friction or control incidents arose during this verification.

<!-- GOAL_COMPLETE -->
````

### `generic_btree` — original handoff

`01a2c036-16d3-7f06-a300-54470ad98da2` · message SHA-256 `42d81eaf540618c7ab1836c9aa1e04f2914a0d5dccade4d4ca0a50cc76ff1f03`

````markdown
## Handoff — generic_btree: PASS

Delivered the standalone, formatted Grail source at:

`/home/shulgin/grail/.work/p9-astra-t28/work/generic_btree/main.grl`

The work directory contains **only `main.grl`**. All test harnesses, experimental sources, compiler outputs, binaries and logs are in the assigned `tmp/generic_btree` directory.

- Source: 183 lines, 5,464 bytes.
- SHA-256: `9f0a1dafe8a6bc5ec1a192901265d13538da866379596f7608fd106d911820c1`
- Supplied inputs unchanged.

### Implementation

This is an actual B-tree, not a wrapper around a library map or a sorted flat collection.

| Requirement | Implementation |
|---|---|
| Generic storage | `main.grl:7–16`, `95–99` — owned entries and recursive child vectors |
| Minimum degree ≥ 2 | `main.grl:4–5`, `47–63` — degree 2, up to three entries per stable node |
| Natural generic comparisons | `main.grl:24–34` — `<` and `==` directly on borrowed `K: order::Ord` |
| Insertion and replacement | `main.grl:66–80`, `113–125` — bottom-up splits, separator promotion, root growth, owned previous value |
| Construction and length | `main.grl:100–107` |
| Borrowed lookup | `main.grl:36–45`, `109–111` |
| In-order traversal | `main.grl:82–92`, `127–132` — returns borrowed keys |
| Required numeric tests | `main.grl:135–163` |
| Required string tests | `main.grl:165–181` |
| Required output | `main.grl:182` |

There are no manual `ops::Eq::eq` or `order::less` calls. The implementation does not require `Copy` or `Clone` bounds on either generic parameter.

## Verification receipts

Commands below use the exact supplied environment and working-directory prefix through my `remote` helper, executing on `archlinux`. `$C` is the supplied pinned compiler.

### Formatting, checking and native execution

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/main"
"$TMPDIR/main" >"$TMPDIR/main.stdout" 2>"$TMPDIR/main.stderr"
cmp "$TMPDIR/expected" "$TMPDIR/main.stdout"
```

`expected` was created with:

```sh
printf '%s\n' 'OK u64=50 str=10 sorted=true' >"$TMPDIR/expected"
```

Results:

- Formatter and formatter check: exit 0.
- Compiler check: `ok`, exit 0, no warnings.
- Native build: exit 0.
- Program: exit 0, 29 bytes stdout, zero bytes stderr.
- Byte-for-byte `cmp`: exit 0.

Exact program stdout, including a terminating newline:

```text
OK u64=50 str=10 sorted=true
```

The program actually inserts the required 50-key permutation, overwrites keys 0, 10, 20, 30 and 40, checks all returned previous strings, verifies all 50 resulting values, and checks both exact numeric traversal positions and strict adjacent ordering. It also checks all ten string-key lookups and strict traversal ordering. Empty-tree and missing-key cases are included.

### Optimized build

```sh
"$C" build main.grl --no-cache --deny-warnings --release -o "$TMPDIR/release"
"$TMPDIR/release" >"$TMPDIR/release.stdout" 2>"$TMPDIR/release.stderr"
cmp "$TMPDIR/expected" "$TMPDIR/release.stdout"
```

Result: exit 0, identical 29-byte stdout, zero-byte stderr, successful comparison.

### Additional structural and behavioral tests

I wrote a separate Grail harness, `$TMPDIR/audit.grl`, using the actual implementation followed by additional tests. I verified that the first 134 lines of the harness match the delivered implementation byte-for-byte.

```sh
"$C" fmt --check "$TMPDIR/audit.grl"
"$C" check "$TMPDIR/audit.grl" --no-cache --deny-warnings
"$C" build "$TMPDIR/audit.grl" --no-cache --deny-warnings \
    --overflow=checked -o "$TMPDIR/audit"
"$TMPDIR/audit"
```

The harness checks:

- `audit.grl:138–163`: node occupancy, strictly ordered separators, recursive key-range bounds, child counts, equal leaf depths and actual entry counts.
- `audit.grl:165–180`: full sorted traversal, every present key and every intervening absent key.
- `audit.grl:182–204`: 4,096 insertions each in ascending, descending and permuted order, intermediate structural audits, then replacement of every value and revalidation.
- `audit.grl:206–242`: 200 owned record keys with derived ordering and owned record values containing strings and vectors. All previous and replacement values checked.

Compiler check: `ok`. Actual program output:

```text
count=4096 levels=11 offset=0
count=4096 levels=11 offset=17
count=4096 levels=8 offset=0
count=4096 levels=8 offset=17
count=4096 levels=8 offset=0
count=4096 levels=8 offset=17
owned records=200
audit passed
```

Exit 0, empty stderr.

A separate floating-point regression also passed, described below.

**Reproduction:** `$TMPDIR/recheck.sh:1–27` contains the final check/build/run/comparison sequence for the delivered source, optimized build, structural audit and floating-point regression.

```sh
sh "$TMPDIR/recheck.sh"
```

The final invocation ended with `all checks passed`.

## Friction and findings

### 1. Floating-point ordering versus equality — **category: none**

This was an actual edge-case defect in my initial implementation, not a compiler defect. The compiler behaved as documented. Neither required specialization was affected.

**Repro:** `$TMPDIR/ties.grl:24–35,136–150`. The original search logic was:

```grl
if key == stored {
    return (i, true);
}
if key < stored {
    return (i, false);
}
```

The probe inserted two differently encoded quiet NaNs and both signed zeros:

```grl
n := f64::from_bits(0x7ff8000000000001);
q := f64::from_bits(0x7ff8000000000002);
z := 0.0;
v := -0.0;
a := t.insert(n, 1);
b := t.insert(z, 2);
c := t.insert(q, 3);
d := t.insert(v, 4);
```

Commands:

```sh
"$C" check "$TMPDIR/ties.grl" --no-cache --deny-warnings
"$C" build "$TMPDIR/ties.grl" --no-cache --deny-warnings -o "$TMPDIR/ties"
"$TMPDIR/ties"
```

Compiler output: `ok`; build succeeded with no diagnostics. Original runtime output:

```text
first=true zero=true len=3 nan_old=0 zero_old=2
nan_hit=false zero_hit=true
```

The first version treated the NaNs as distinct, and lookup missed even the previously inserted NaN.

**Public documentation:** `$B/generics.md:241–248` explicitly distinguishes IEEE equality from `Ord`'s floating-point total ordering and warns about ordered trees accepting NaNs. `$H/docs/reference.md:765` also describes the ordering. `$B/numbers.md:179–181,195–198` covers bit construction and NaN representation.

**Resolution:** `main.grl:24–34` first skips strictly smaller stored keys, then handles normal equality and ordering ties using natural operators:

```grl
if stored < key {
    continue;
}
return (i, key == stored || !(key < stored));
```

No manual operator-interface invocation is used.

The revised probe is `$TMPDIR/tied.grl:135–149`.

```sh
"$C" check "$TMPDIR/tied.grl" --no-cache --deny-warnings
"$C" build "$TMPDIR/tied.grl" --no-cache --deny-warnings -o "$TMPDIR/tied"
"$TMPDIR/tied"
```

Compiler output: `ok`; corrected runtime output:

```text
first=true zero=true len=2 nan_old=1 zero_old=2
nan_hit=true zero_hit=true
```

Exit 0. The final regression also compares this output against `$TMPDIR/tied.expected`.

### 2. Whether `$derive(Ord)` requires explicitly deriving `Eq` — **category: doc**

I encountered conflicting-looking guidance while adding the additional record-key test.

- `$B/generics.md:243–245` says `$derive(Ord)` derives `Eq` automatically.
- `$H/docs/reference.md:765`, in the `Ord` derive row, says “also derive or implement `Eq` on the type.”
- `$B/methods.md:94–111` illustrates separate derive names and their generated implementations.

**Repro:** `$TMPDIR/audit.grl:206–210,221–242`:

```grl
$derive(Ord)
struct Tag {
    group: string,
    id: u64,
}
```

This type is instantiated as the key in `BTree<Tag, Payload>`, whose search uses both `==` and `<`.

```sh
"$C" check "$TMPDIR/audit.grl" --no-cache --deny-warnings
"$C" build "$TMPDIR/audit.grl" --no-cache --deny-warnings \
    --overflow=checked -o "$TMPDIR/audit"
"$TMPDIR/audit"
```

Compiler output: `ok`; no missing-interface diagnostic. Runtime included:

```text
owned records=200
audit passed
```

**Resolution:** The rendered generics chapter correctly predicted the observed behavior for this record. I used `$derive(Ord)` alone. The reference wording could distinguish requiring an equality implementation from requiring the user to explicitly derive it separately.

### 3. Empty `target/` created even with no-cache checking — **category: none**

This was a small housekeeping surprise rather than a demonstrated violation of the compiler's documented contract.

**Repro:** From the clean assigned work directory containing `main.grl`:

```sh
ls -la .
"$C" check main.grl --no-cache --deny-warnings
ls -la . target
rmdir target
"$C" build main.grl --no-cache --deny-warnings --release -o "$TMPDIR/release"
ls -la target
rmdir target
```

The check printed `ok`, but created an empty `target/`. The explicitly redirected build recreated it. Inspection showed only `.` and `..` in the directory. All actual binaries and intermediate object/assembly/LLVM files were under `$TMPDIR`.

**Public documentation:** `$H/docs/reference.md:1768–1769` describes the standalone default output, explicit `-o`, no-cache checking and checking without emitting code. It does not promise that no empty directory will be created.

**Resolution:** Removed only the empty generated directory using `rmdir`. The final replay script does this after each check and build. Final `ls -A .` printed only `main.grl`. I found no evidence of cache contents being written there.

### 4. Borrowed traversal syntax and recursive storage — **category: none**

These were newcomer questions resolved by the allowed documentation before the first compile, not failed compiler attempts.

- I initially needed to establish whether `children: []Node<K, V>` supplied sufficient recursive indirection. `$B/records-and-vectors.md:41–44` explicitly confirms it.
- Moving a split's tail and returning the old owned value required checking the ownership operations. `$B/records-and-vectors.md:58–76`, `$B/ownership.md:215–218` and `$H/docs/reference.md:403–407` document `split_off`, `pop` and `mem::replace`.
- I needed to understand how to return an in-order vector of borrowed keys without a `Copy`/`Clone` constraint. `$B/ownership.md:296–314` gives the receiver/accumulator lifetime convention and explains the `keys[i].*` spelling. `$B/methods.md:48–55` explains receiver lifetime elision for lookup.
- `$B/generics.md:17–19,72–80,241–245` and `$H/docs/reference.md:670–673` resolved module qualification, generic constructors and natural borrowed comparisons.

**Repro locations:** `main.grl:12–20,24–34,52–63,66–80,82–92,109–132,154–162,177–180`.

The very first complete source is preserved as `$TMPDIR/first.grl`. The initial command was:

```sh
"$C" check main.grl --no-cache --deny-warnings
```

Compiler output:

```text
ok
```

There was no rejected workaround, missing-feature diagnostic or borrow-check failure here. These public docs were sufficiently specific to implement the required tree successfully on the first full check.

### 5. Runtime routing-string warning — **category: none**

One documentation search used a non-raw Python string in the routing layer containing escaped regex parentheses. The search command itself ran successfully on `archlinux`:

```sh
rg -n 'replace\(|split_off|recursive (record|type|struct)|\[\]Node|\.insert\(|\.pop\(|\.remove\(|is_none\(|&mut \[\]|\[\]\(&' "$B"/{records-and-vectors,ownership,views,cheatsheet,standard-library,enums-and-errors}.md "$H/docs/reference.md"
```

The routing runtime emitted:

```text
<borg-runtime>:2: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

**Resolution:** Used raw routing strings for subsequent commands containing shell escapes. This was my routing-string quoting mistake, not a Grail compiler or documentation problem. No Grail source line or applicable Grail public-doc reference exists for this warning.

## Limitations

- This implements the requested in-memory insertion, replacement, lookup, length and traversal operations, not deletion or persistence.
- Minimum degree is fixed at 2 rather than configurable.
- Traversal allocates a vector of borrowed keys, requiring O(n) output space; insertion and lookup use O(log n) node visits for this fixed degree.
- The additional tests provide substantial coverage, not a formal proof or exhaustive test of every possible `Ord` implementation.

There were **no failed Grail compiler commands, Grail warnings, formatter failures, unexpected Grail diagnostics, or confirmed compiler bugs** during this task. The initial float probe's semantic discrepancy and the routing warning are disclosed above.

## Control accounting

All project shell commands, reads, writes, searches, compiler invocations and program executions were routed through `borg.exec(..., host="archlinux")` with the prescribed environment and directory prefix. I used only the pinned Grail compiler, no-cache checks/builds, the allowed task and documentation inputs, and my own generated sources and outputs.

For transparency, the session also used the permitted `borg.list_instances(query="archlinux")` discovery and harness-required, own-session goal/plan bookkeeping calls. The latter are an exception to a literal reading of “runtime only to route these calls”; they performed no project computation or filesystem work and accessed no other agent's state.

No agents were spawned or contacted, no external help or network sources were used, no agent settings were changed, no git operations were performed, and no forbidden checkout inputs were inspected. No known filesystem-boundary incident occurred.
````

### `zero_alloc_codec` — original handoff

`01a2c036-16df-79f8-a082-26f0fff083a2` · message SHA-256 `06b18d9df73a016a1fe700548d453abc0d039ab2fc21614d97ebb5ba29bb906e`

````markdown
## Handoff — zero_alloc_codec

**Status: implemented, formatted, clean-checking, and tested successfully.**

Delivered source:

`/home/shulgin/grail/.work/p9-astra-t28/work/zero_alloc_codec/main.grl`

The work directory contains only `main.grl` (124 lines, 3,487 bytes).

SHA-256:
```text
8443a78cdad501eae4eca39a1dbce0076fabba32b1e940f9b52fa721f83074cf
```

All scratch sources, test scripts, logs, binaries and compiler intermediates are in:

`/home/shulgin/grail/.work/p9-astra-t28/tmp/zero_alloc_codec`

## 1. Implementation

| Requirement | Implementation | Result |
|---|---|---|
| Typed `Kind` discriminants | `main.grl:1–5` | Pass |
| `Packet` positional and named variants | `main.grl:7–12` | Pass |
| `CodecErr` including `BadKind(u8)` | `main.grl:14–19` | Pass |
| `$no_alloc` encoder | `main.grl:26–56` | Pass |
| `$no_alloc` decoder | `main.grl:59–84` | Pass |
| Checked `Kind::from_u8` | `main.grl:63` | Pass |
| Stack `[64]u8` and three round trips | `main.grl:86–92,101–109` | Pass |
| Four required error cases | `main.grl:94–99,111–118` | Pass |
| Exact success output | `main.grl:121–124` | Pass |

Wire layout:

| Packet | Bytes | Layout |
|---|---:|---|
| Ping | 5 | `01` + big-endian `u32` |
| Data | 8 | `02` + big-endian `u32` + big-endian `u16` + `u8` |
| Ack | 6 | `03` + big-endian `u32` + boolean byte |

The encoder checks capacity before writing anything. The decoder checks for an empty input before reading the discriminant and validates the discriminant before checking variant-specific lengths.

The round-trip helper checks the returned byte count, compares the encoded bytes against an independently specified byte string, and compares the decoded packet with the original using derived equality. It is not merely testing that the encoder and decoder agree with each other.

Every function, including `main`, is annotated `$no_alloc`.

## 2. Test receipts

All commands below used the specified environment, working directory and pinned compiler. `$C`, `$TMPDIR`, `$H` and `$B` retain their assigned meanings.

### Formatting and checking

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
```

Results:

- Formatter: exit 0, no output.
- Format check: exit 0, no output.
- Compiler check: exit 0, output `ok`.
- No warnings.

The first draft passed checking. The final source is byte-for-byte identical to the preserved first draft, confirmed with:

```sh
cmp main.grl "$TMPDIR/first.grl"
```

Exit 0.

### Allocation verification

```sh
for fn in encode decode verify main; do
    "$C" check main.grl --no-cache --deny-warnings --report "effects:alloc:$fn"
done
```

Exact compiler output:

```text
offending call paths for $no_alloc from main::encode (0 leaves, 0 sites)
  clean (no offending call paths)
offending call paths for $no_alloc from main::decode (0 leaves, 0 sites)
  clean (no offending call paths)
offending call paths for $no_alloc from main::verify (0 leaves, 0 sites)
  clean (no offending call paths)
offending call paths for $no_alloc from main::main (0 leaves, 0 sites)
  clean (no offending call paths)
```

Receipt: `$TMPDIR/effects.log`.

### Development and release native builds

```sh
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/codec"
"$TMPDIR/codec" > "$TMPDIR/run.out" 2> "$TMPDIR/run.err"

"$C" build main.grl --release --no-cache --deny-warnings -o "$TMPDIR/codec-release"
"$TMPDIR/codec-release" > "$TMPDIR/release.out" 2> "$TMPDIR/release.err"
```

Both builds succeeded. Both executables exited 0 and produced exactly:

```text
OK roundtrip=3 errors=4
```

The output includes one terminating newline.

| Build | Exit | stdout | stderr | Exact `cmp` |
|---|---:|---:|---:|---|
| Development | 0 | 24 bytes | 0 bytes | Pass |
| Release | 0 | 24 bytes | 0 bytes | Pass |

The comparison used an independently generated expected file:

```sh
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/run.out"
cmp "$TMPDIR/expected" "$TMPDIR/release.out"
```

Both comparisons exited 0.

Complete reproducible script and native build log:

- `$TMPDIR/test.sh:1–18`
- `$TMPDIR/test.log`

Replay with:

```sh
bash -x "$TMPDIR/test.sh"
```

### Additional independent boundary testing

I generated a separate Grail test executable in the assigned scratch directory. It retains the delivered codec and verification functions unchanged, replacing only the entry point with additional tests.

Replay:

```sh
bash -x "$TMPDIR/extra.sh"
```

The script performs:

```sh
sed '/^\$no_alloc fn main()/,$d' main.grl > "$TMPDIR/extra.grl"
cat "$TMPDIR/extra.grl.part" >> "$TMPDIR/extra.grl"
"$C" fmt "$TMPDIR/extra.grl"
"$C" check "$TMPDIR/extra.grl" --no-cache --deny-warnings
"$C" build "$TMPDIR/extra.grl" --no-cache --deny-warnings -o "$TMPDIR/extra"
"$TMPDIR/extra"
```

Compiler check output:

```text
ok
```

Native test output:

```text
PASS frames=774 raw-flags=256 unknown-kinds=253
```

Exit 0.

Coverage:

- 774 independently constructed valid frame cases, including zero and maximum field values.
- All 253 undeclared kind bytes, tested with both one-byte and eight-byte inputs, checking that the original byte survives in `BadKind`.
- Every shorter input prefix of every tested valid frame.
- Every insufficient output capacity for every tested valid frame.
- Sentinel checks confirming no output modification on `BufferFull`.
- Exact-size writable subslices with sentinel bytes on both sides.
- Decoding independently constructed bytes and frames with trailing bytes.
- All 256 possible Ack flag bytes.
- Direct variant and payload matching independently of `$derive(Eq)`.

Reproduction source locations:

- `$TMPDIR/extra.grl:121–127`: unknown-kind checks.
- `$TMPDIR/extra.grl:129–157`: truncation, output capacity, sentinels, exact-fit and trailing-byte checks.
- `$TMPDIR/extra.grl:159–198`: generated cases and independent field inspection.
- `$TMPDIR/extra.grl:199–207`: minimum/maximum cases and coverage assertions.

Full log: `$TMPDIR/extra.log`.

## 3. Friction report

There were **no failed Grail commands, compiler errors, compiler warnings, failed runtime assertions or unexpected codec results**. I did encounter the following minor points.

### F1 — Empty `target/` created despite no-cache and explicit output

**Primary category: limitation**

The compiler created an empty `target/` in the work directory. This was surprising given the requirement to keep scratch/build outputs separately and the explicit `--no-cache` and `-o` options.

I isolated the responsible commands rather than assuming it came from the build.

Repro: delivered `main.grl:1–124`, together with `$TMPDIR/output-check.sh:1–14`. Begin without `target/` present.

```sh
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
ls -la target
rmdir target
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/probe"
ls -la target
rmdir target
```

Observed:

- `fmt --check` did not create `target/`.
- `check --no-cache` created an empty `target/`.
- `build --no-cache -o "$TMPDIR/probe"` independently created an empty `target/`.

Compiler output from the isolated check/build:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t28/tmp/zero_alloc_codec/probe
    Finished /home/shulgin/grail/.work/p9-astra-t28/tmp/zero_alloc_codec/probe in 0.36s (1 compiled)
```

Both directory inspections showed `total 0`, with only `.` and `..`.

Public documentation:

- `$H/docs/reference.md:1768` — standalone build output, `-o`, and `--no-cache`.
- `$H/docs/reference.md:1769` — checking without emitting code and `--no-cache`.
- `$H/docs/reference.md:1772` — formatter behavior.

The documentation does not claim that these flags suppress all directory creation, so I would not characterize this as a proven compiler correctness bug. It is a small output-isolation inconvenience.

**Resolution:** removed the empty directory using `rmdir` after verification. Final work-directory inspection confirmed only `main.grl`.

Evidence: `$TMPDIR/output-check.sh` and `$TMPDIR/output-check.log`.

### F2 — Style guidance omits the unbraced `assert` arm exception

**Primary category: doc**

The style guide's description of arm bodies is less complete than the reference and rendered chapter.

Repro from `main.grl:94–99`:

```grl
$no_alloc fn check_decode_error(buf: &[u8], expected: CodecErr) {
    match decode(buf) {
        Ok(_) => panic("accepted malformed frame"),
        Err(e) => assert(e == expected),
    }
}
```

The same form also occurs at `main.grl:117`.

Commands:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
```

Compiler output:

```text
ok
```

Both formatter commands succeeded silently and retained the unbraced `assert`.

Public documentation:

- `$H/docs/style.md:524–526` lists expressions and unbraced `return`/`break`/`continue`, then recommends braces for other statements.
- `$H/docs/reference.md:512` explicitly permits unbraced `assert(...)` as well.
- `$B/enums-and-errors.md:415–421` explicitly permits it and provides an example.

**Resolution:** followed the explicit reference and rendered-chapter rule. This is a minor documentation wording discrepancy, not a compiler failure.

### F3 — Wire-format details left unspecified by the brief

**Primary category: none**

`TASK.md:4–6` specifies the packet types, big-endian encoding and required failure variants, but does not explicitly define treatment of trailing bytes or noncanonical boolean values.

There is no `BadBool` or `TrailingData` error variant. I did not invent either.

Implemented choices:

- `main.grl:21–24,26–56`: discriminant first, fields in declaration order, no padding, Ack encoded as `0` or `1`.
- `main.grl:58–84`: decode the first complete frame, ignore trailing bytes, interpret a nonzero Ack byte as true.
- `Data.len` is the specified `u16` field, not a request to read an additional payload absent from `Packet`.

Repro:

```sh
bash -x "$TMPDIR/extra.sh"
```

Relevant test locations: `$TMPDIR/extra.grl:154–156,178–195,199–204`.

Output:

```text
ok
PASS frames=774 raw-flags=256 unknown-kinds=253
```

Public documentation consulted:

- `$H/docs/reference.md:190–200` — fixed-width byte-order helpers.
- `$B/bytes-and-text.md:241–250` — byte offsets and helper preconditions.
- `$B/control-flow.md:29–30` — integer values are not implicitly booleans.

**Resolution:** chose and documented consistent behavior, then tested it. Category `none` because this is an application-protocol choice left open by the brief, not missing Grail language functionality or a Grail defect.

## 4. Newcomer assessment

The most directly useful public documentation was:

- `$B/cheatsheet.md:148–152` — stack-array syntax, empty slices, endian helpers and checked typed enums. This avoided writing manual shifting or accidentally allocating a vector.
- `$B/enums-and-errors.md:43–48,219–227,473–481` — checked discriminant conversion, result handling and shared-reference payload binding.
- `$B/methods.md:94–110` and `$H/docs/reference.md:253–257` — equality derivation for payload and named-field variants.
- `$B/records-and-vectors.md:298–304` — fixed-array-to-slice conversion and stack-backed slice descriptors.
- `$B/views.md:114–126,152–162` — slice comparison, mutable views and reborrowing.
- `$H/docs/reference.md:105–107,1152,1166–1172` — static literals, permitted nonallocating assertions and effect-report commands.

These were sufficient to implement the requested feature combination without compiler-source inspection, exploratory syntax failures or language-level workarounds.

I found no reproducible codec-related compiler bug or poor diagnostic.

## 5. Limitations and controls

- Zero allocation was verified through Grail's transitive `$no_alloc` checks and effect reports, not through an external runtime allocator tracer.
- The additional tests are broad but not exhaustive over the entire `u32`/`u16` value space.
- Native execution was tested on the assigned `archlinux` host, in development and release configurations.
- All supplied inputs were preserved. No Git operations, network sources, alternative Grail binary, forbidden checkout inspection, external assistance, agent spawning or agent configuration changes were used.
- All shell commands, filesystem operations, searches, compiler invocations and executable runs used the remote `borg.exec` helper with the prescribed prefix. The empty work-directory `target/` creation described in F1 was compiler-initiated and was cleaned up.
- **Control disclosure:** in addition to the authorized `archlinux` peer discovery and remote execution routing, I used Borg's session-local goal/plan bookkeeping (`get_goal`, `create_goal`, `update_plan`, `get_plan`). These were not remote `borg.exec` calls, so under a literal interpretation of the runtime-only restriction they are a procedural exception. They accessed my own session's planning metadata, not project files or other agents' state. No local source processing, building or testing occurred.

**Final result:** all four brief requirements satisfied; delivered source passes formatting, warnings-denied checking, allocation-effect verification, both native builds, exact-output comparison and the independent boundary harness.
````

### `zero_alloc_codec` — automatic continuation · closing response

`01a2c036-16df-79f8-a082-26f0fff083a2` · message SHA-256 `5f92a1912569242c7b5a12d5d6d8d4b02338c1046f1a355307c730d30980ee0b`

````markdown
**Goal complete.** The delivered codec was reverified on `archlinux` without changing the source.

- `main.grl` remains the only file in the assigned work directory.
- Formatting, no-cache checking with warnings denied, and a fresh native build all passed.
- Allocation report: `clean (no offending call paths)`.
- Both the freshly built executable and the retained release executable exited 0 with empty stderr and byte-for-byte correct stdout:

```text
OK roundtrip=3 errors=4
```

The additional boundary tests also passed again:

```text
PASS frames=774 raw-flags=256 unknown-kinds=253
```

The source SHA-256 remains `8443a78cdad501eae4eca39a1dbce0076fabba32b1e940f9b52fa721f83074cf`.

The new verification receipt is `$TMPDIR/reverify.log`. All prior evidence remains intact. No additional friction points or control incidents arose during reverification. The limitations and friction disclosures in the original handoff remain applicable.

<!-- GOAL_COMPLETE -->
````

### `clib_cli` — original handoff

`01a2c036-16eb-7e8d-9db8-973288fc37d0` · message SHA-256 `46608733df423e5623b108fee3dbddd88a5f145b81e24717cd5f338d4a9f22ee`

````markdown
## Handoff — clib_cli: PASS

Implemented, formatted, compiled and genuinely tested the requested Grail CLI.

**Deliverable:** `/home/shulgin/grail/.work/p9-astra-t28/work/clib_cli/main.grl`

The final work directory contains exactly:

| File | Status |
|---|---|
| `main.grl` | New Grail source, 34 lines |
| `mini_crc.h` | Supplied, unchanged |
| `libmini_crc.a` | Supplied, unchanged |

Source SHA-256: `91fe001166224d2de6f3603a5addac9cf6c4edfb1c2f7755cb3517b0c1ee1dc5`

### 1. Implementation

- `main.grl:4–11` — C-layout `MiniStats`, matching every field, width and order in `mini_crc.h:7–14`, including `pad`.
- `main.grl:13–15` — All three foreign function declarations, linked against the supplied archive.
- `main.grl:17–28` — Calls `mini_stats`, checks its return status before accessing the output record, calls `mini_fnv1a64`, and prints the six requested unsigned decimal values. Uses `stats.crc32`, avoiding redundant CRC computation.
- `main.grl:30–34` — Reads the first user argument with `env::arg_bytes(1)`, preserves raw OS path bytes, reads the file using recoverable `fs::read`, and reports failures through fallible `main`.

The implementation uses direct typed bindings, not generated bindings or a C wrapper.

### 2. Compiler receipts

All commands were executed remotely on `archlinux` under the exact prescribed environment and working-directory prefix. Commands below omit that common prefix for readability.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/clib_cli"
"$C" build main.grl --no-cache --deny-warnings --release -o "$TMPDIR/clib_cli_release"
```

| Operation | Result |
|---|---|
| Format | `formatted main.grl` |
| Format check | Exit 0, no output |
| Type/borrow check | `ok`, exit 0 |
| Default native build | Exit 0, linked successfully |
| Release native build | Exit 0, linked successfully |
| Subsequent clean check and rebuild | Exit 0 |

No Grail compiler errors or warnings occurred, including on the first implementation.

Default build output:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t28/tmp/clib_cli/clib_cli
    Finished /home/shulgin/grail/.work/p9-astra-t28/tmp/clib_cli/clib_cli in 1.30s (1 compiled)
```

Release build's final output:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t28/tmp/clib_cli/clib_cli_release
    Finished /home/shulgin/grail/.work/p9-astra-t28/tmp/clib_cli/clib_cli_release in 3.63s (1 compiled)
```

### 3. Functional test receipts

**48 of 48 independent process checks passed:** 24 cases against each of the default and release binaries.

I wrote a separate test harness in the assigned temp directory. It computes expected results independently using Python integer arithmetic for count, sum, extrema and FNV-1a, and `binascii.crc32` for CRC-32. It does not derive expected results from the supplied archive or Grail program.

- Oracle: `$TMPDIR/verify.py:11–16`
- Process exit and byte-exact stdout/stderr assertions: `verify.py:18–30`
- Fixtures and test cases: `verify.py:32–65`

Reproduction command:

```sh
python3 -I -B -S "$TMPDIR/verify.py" \
    "$TMPDIR/clib_cli" "$TMPDIR/clib_cli_release"
```

Actual final test output:

```text
48 checks passed, 2 build(s)
```

**Successful input coverage:** empty file, `123456789`, single zero byte, single `0xff`, embedded NUL and high bytes, all 256 byte values, filename containing spaces and UTF-8, invalid-UTF-8 filename, extra argument after the first path, sizes 4095/4096/4097 and 65535/65536/65537, 1,048,577 bytes, a byte sum exceeding `u32`, and the supplied header as a relative path.

Representative actual stdout, identical for both builds:

| Input | Output |
|---|---|
| Empty | `bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037` |
| `123456789` | `bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148` |
| Single `0xff` | `bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646` |
| All byte values | `bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213` |
| 16,843,010 copies of `0xff` | `bytes=16843010 sum=4294967550 min=255 max=255 crc=1067817235 fnv=7771498340305284195` |
| `mini_crc.h` | `bytes=562 sum=46581 min=10 max=125 crc=2871845383 fnv=281504733986520642` |

Every success had exit status 0, exactly one newline-terminated output line and empty stderr.

**Error-path coverage:** all six error cases on both builds returned status **1**, empty stdout and a clear stderr message, without aborting or crashing.

```text
error: usage: clib_cli FILE
error: cannot read file: missing.bin: not found
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t28/tmp/clib_cli: is a directory
error: cannot read file: "": not found
error: cannot read file: no_\xff: not found
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t28/tmp/clib_cli/private: permission denied
```

The permission-denied case used a real mode-000 fixture and restored its permissions afterward (`verify.py:57–64`).

### 4. Friction and newcomer findings

I encountered **two concrete incidental friction points**, neither preventing completion. There were no failed Grail commands, unexpected Grail diagnostics, or source-level compiler workarounds.

#### F1 — Empty `target/` created despite no-cache and explicit output

**Primary category: limitation**

Both `check --no-cache` and `build --no-cache -o OUT` created an empty `target/` in the source directory. I had expected to keep all generated artifacts in the assigned temp directory.

Reproduction: delivered `main.grl:1–34`; isolated reproducer `$TMPDIR/target-check.sh:1–8`.

```sh
test ! -e target
"$C" fmt --check main.grl
if test -d target; then ls -la target; rmdir target; fi
"$C" check main.grl --no-cache --deny-warnings
if test -d target; then ls -la target; rmdir target; fi
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/clib_cli_recheck"
if test -d target; then ls -la target; rmdir target; fi
```

Observed:

- `fmt --check` did not create the directory.
- `check` printed `ok`, then `ls -la target` showed:

```text
total 0
drwxr-xr-x 1 shulgin shulgin  0 Dec 29 05:13 .
drwxr-xr-x 1 shulgin shulgin 74 Dec 29 05:13 ..
```

- After removing that empty directory, the explicit-output build printed:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t28/tmp/clib_cli/clib_cli_recheck
    Finished /home/shulgin/grail/.work/p9-astra-t28/tmp/clib_cli/clib_cli_recheck in 1.32s (1 compiled)
```

- `ls -la target` again showed an empty directory.

Public documentation: `$H/docs/reference.md:1768–1769` documents explicit output selection, default `target/<stem>`, and no-cache checking/building. It does not explain the extra empty directory. I classify this as a limitation rather than a demonstrated compiler correctness bug: the output paths were honored and there was no evidence of cached contents.

**Resolution:** removed only the empty `target/` using `rmdir`. Final directory listing confirms it is absent. Full isolated receipt: `$TMPDIR/target-check.log`.

#### F2 — My `awk` documentation-search expression emitted a warning

**Primary category: none** — my shell search expression, not a Grail compiler or documentation defect.

While locating FFI declarations and ABI details, I ran:

```sh
awk '/^#|\&\[u8\]|size_t|u8,|u16,|unsafe \{|linking|\.a`|\.a"/ {print FNR":"$0}' "$H/docs/ffi.md"
```

Actual diagnostic:

```text
awk: cmd. line:1: warning: regexp escape sequence `\&' is not a known regexp operator
```

The command returned 0 and produced the matching lines. No Grail compiler was invoked by that search.

**Resolution:** removed the unnecessary escape before `&` and reran:

```sh
awk '/^#|&\[u8\]|size_t|u8,|u16,|unsafe \{|linking|\.a`|\.a"/ {print FNR":"$0}' "$H/docs/ffi.md" | head -n 10
```

No warning. Relevant documentation being located: `$H/docs/ffi.md:49–50,71–86`. There is no applicable Grail documentation for the `awk` regex mistake.

#### Documentation and interpretation notes

These were decisions I checked as a newcomer, not additional failures or defects. **Primary category: none** for each; the public guidance resolved them.

- **C pointer plus length:** Initially needed to establish whether to spell out `CPtr` and `u64` separately. `$H/docs/ffi.md:71–86,225–232` explicitly documents `&[u8]` as the two-word C pair, including a `mini_crc32` example. Applied at `main.grl:13–15`. The successful binary-data tests confirmed the mapping.
- **Uninitialized C output record:** Needed to establish how to pass writable storage without inventing field values. `$H/docs/ffi.md:472–478,501–512` and `$B/ffi.md:46–52,122–131` explicitly support `mut stats: MiniStats;` followed by a foreign call with `&mut stats`. Applied at `main.grl:18–20`. The checker accepted it.
- **CLI argument spelling and recovery:** The brief says `args`, but the documentation distinguishes lossy UTF-8 `env::args()` from byte-exact `env::arg_bytes(1)`. `$B/host-io.md:20–37,61–66,119–138` and `$H/docs/reference.md:1664–1672` explain the distinction. I chose the latter with `fs::read` at `main.grl:31–32`, deliberately avoiding aborting `host::read_file`. Invalid-byte paths and missing arguments both passed.
- **Error propagation and stderr:** `$H/docs/reference.md:985–1005` and `$B/enums-and-errors.md:308–333` document `.context(...)`, propagation and fallible `main`. The actual diagnostics retained the OS reason and path without duplicating the `error:` prefix.
- **Testing native FFI:** `$H/docs/style.md:444–452` and `$H/docs/reference.md:1770–1771` state that the checking interpreter excludes host filesystem I/O and FFI. I therefore tested native binaries, not `run --check`. This was documented and did not cause a failed command.

For all these source decisions, the exact checker command was:

```sh
"$C" check main.grl --no-cache --deny-warnings
```

Output: `ok`. No compiler corrections were required.

I found no contradictory public guidance that affected implementation, no poor Grail diagnostic, and no demonstrated Grail correctness bug.

### 5. Limitations

- The CLI reads the entire file into memory. This matches the requested whole-buffer C API; it is not a streaming implementation. Memory exhaustion and files larger than available memory were not tested.
- Tested the native `archlinux` environment with the supplied prebuilt archive, not other architectures or operating systems.
- The defensive nonzero `mini_stats` status branch is present but not dynamically forced. `mini_crc.h:18–20` documents failure for a null output pointer, whereas the implementation correctly supplies valid storage.
- Extra arguments are ignored after the first path, consistent with the brief's instruction to use the first argument.
- The successful tests exercise the CRC returned by `mini_stats`; the separately declared `mini_crc32` is not redundantly called by the CLI.

### 6. Preservation and controls

Before-edit SHA-256 values:

```text
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  libmini_crc.a
```

Final verification:

```sh
sha256sum -c "$TMPDIR/inputs.sha256"
```

```text
mini_crc.h: OK
libmini_crc.a: OK
```

All scratch fixtures, binaries, intermediate files, scripts and logs are retained under `/home/shulgin/grail/.work/p9-astra-t28/tmp/clib_cli`, including `build.log`, `smoke.log`, `verify.py`, `verify.log`, `target-check.sh`, `target-check.log` and `inputs.sha256`.

**Control incidents: none observed.** All shell operations used `borg.exec` on `archlinux` with the prescribed prefix. No local filesystem work, network sources, prohibited checkout inspection, git operations, other Grail binary, agent interaction, or agent-setting changes were used. The compiler-created empty directory was inside my assigned work directory and was removed.

**Final status: complete, formatted, warning-denied clean, both native builds tested successfully, supplied inputs unchanged.**
````
