# Grail · Gate 5 newcomer trial 53

**Verdict: NOT CLEAN** · Independent blind evaluation · 29 December 2026 UTC · `archlinux` / Linux x86-64

All four newcomers delivered working programs. All four passed the official grader, the independent suites, and clean builds. **Four documentation findings and one misleading diagnostic location fail the zero-friction gate.** None required editing a submission. The most consequential is the FFI guide’s use of `labs` as an example of a function safe for every input: the absolute value of the minimum signed `long` is not representable.

| Gate | Result | Requirement |
|---|---:|---:|
| Official grader | 4/4 | 4/4 |
| Independent functional, contract and safety checks | 4/4 | 4/4 |
| Format / check / build | 4/4 · 4/4 · 4/4 | 12 passes |
| Quality-check warnings / unexpected cache or target events | 0 / 0 | 0 / 0 |
| Model, blindness, execution or read-only violations observed | 0 | 0 |
| `doc` / `limitation` / `bug` / `poor-message` | **4 / 0 / 0 / 1** | **0 / 0 / 0 / 0** |

A pass on a program does not cancel a public-documentation failure. Findings count distinct actionable causes, not the number of people, lines, examples or commands affected. D1 alone is sufficient to determine the verdict.

## 1. Identity and custody

- Trial coordinator `01a2c3b8-2a82-7f74-a110-9baba186f2c4` (`/root/phase9-astra-t53`); no development changes or commits. The trial root, not the checkout, holds the artifacts. All relative links and reproduction paths below start at that root unless noted.
- Pinned Git commit `54706e26c429e899d8c89a56041aa9b70d9a8b0d`. Grail `0.9.0` development executable, SHA-256 `025b259166c79d2baf658c55285813f2e24df87f3c26e455e6ed85e3a7263811`.
- Python 3.14.10; GCC 16.2.1; Bun 1.4.5; Valgrind 3.25.1. No cross-target claim.
- All trial shell, file, compiler and test operations used `borg.exec(..., host="archlinux")`. Borg session orchestration and transcript inspection were control-plane operations. No local shell or local trial-file tooling. No system `/tmp` used as a trial directory.

### Remote environment and paths

Each command used the corresponding isolated environment from the outset. To reproduce an individual coordinator probe use the following prefix with a new `stage`. The official and independent runners select per-task subdirectories. Tester prompts used literal absolute `W`, `TASK` and temporary paths and changed into their own `W`.

```sh
export H=/home/shulgin/grail/.work/gate4-259a26402/checkout
export R=/home/shulgin/grail/.work/p9-astra-t53
export B="$R/_book_rendered" C="$H/.work/native/a969866d0e2e68092275992a/grail"
stage=replay
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/$stage"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export DEBUGINFOD_CACHE_PATH="$TMPDIR/debuginfod" XDG_CACHE_HOME="$TMPDIR/xdg"
cd "$R" && mkdir -p "$TMPDIR"
```

The first remote inventory found the pre-rendered book, but not all stated empty staging directories. I created missing directories under `R` only. `hostname` was absent; `uname -n` confirmed `archlinux`. An orchestration-only title change was rejected for this non-top-level session. Neither affected trial inputs. The checkout already contained the compiler; I did not rebuild the pin.

### Pin and manifests

`GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain` were checked directly. [control.py](audit/control.py) records the root and every descendant, including ignored entries, without following symlinks. Sorted JSON lines contain relative path, mode, device, inode, link count, UID, GID, rdev, size, mtime and ctime in ns and link target. Atime is deliberately excluded: reading files is not an edit. These are endpoint comparisons, not claims of continuous filesystem surveillance. Content hashes independently cover the executable, public documents and staged inputs.

| Snapshot (UTC) | HEAD | Status bytes | Compiler SHA | Entries | Added / changed / removed |
|---|---|---:|---|---:|---|
| Pre-launch 21:33:41 | match | 0 | match | 13,659 | baseline |
| Post-testers 21:39:13 | match | 0 | match | 13,659 | 0 / 0 / 0 |
| Close 21:53:58 | match | 0 | match | 13,659 | 0 / 0 / 0 |

All three `audit/{before,after,close}.lstat` files have SHA-256 `41c1043673b04eba0a04a91a30de2aaa61d1903b4e9515e2b7e4c0ff4daab62c`. [Before](audit/before.txt) · [after testers](audit/after.txt) · [close](audit/close.txt).

| Manifest | Entries | SHA-256 of manifest |
|---|---:|---|
| [Public documents](audit/public.sha256) | 35 | `c0b6450996c14fbb327db32234482f5b4fadc1cce990481e70115b3f0c4a272a` |
| [Staged inputs](audit/input.sha256) | 6 | `7dfd20f3ae5edae6dffd8ff433111abee79fe1b38dcb66e2920639fe08f57cf1` |
| [Handoff files](audit/handoff.sha256) | 6 | `ebfdc5b5962a746904c35594c6b4b89d06bed5e21e90dee8ddabf37291f673d9` |

Before launch, `B/*.md` had **27** regular chapters and **0** `{{(example|source|perf):` markers. The only other public material was `H/docs/{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md`. Below, **book** means rendered `B`, **docs** means the eight files. The six staged inputs are four `TASK.md` files, one public header and one archive. Each task contains exactly a Markdown title and its brief from `H/tests/design-completion/newcomer-p5/tasks.json`; no grading rules, hints, or internal links were added. I staged the fixture before launch:

```sh
t="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$t/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
cp "$t/mini_crc.h" work/clib_cli/
```

The object stayed in `tmp/setup`. Neither implementation nor grader was available in the tester’s task or work directory. All four work directories still match these handoff hashes:

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
cf6e286debb138db4981a84777fa88cb24b618796226e992bd61051ee9e97420  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
112178760582459130c134c3cc0f44b912c0f9859838ed2bfa08ed9a4aeac8a8  work/generic_btree/main.grl
15c0c8dce814d3b0550463ca96be5f1c7b368970e7a7d163825df971b706ae74  work/http_server/main.grl
e65679fa0315ec75fab2d5547c3904d98b19cfe5c972e058b790499d1bf002e2  work/zero_alloc_codec/main.grl
```

## 2. Blind-session audit

The model catalog supported the lock. A single concurrent batch of four direct `spawn_agent` calls requested `provider=openai`, `model=gpt-6.3-astra`, `effort=max`, `speed=standard`. Four fresh children completed; no retries, helpers, fallbacks, reconfiguration, follow-ups or inter-tester messages. Blocking `wait_agent` calls collected completions; no polling or sleep loop. After all completed I ran `list_agents()` and `inspect_agent(target=session_id, include_tools=True, limit=500)` for each. The launch, list and inspection fields agree on each ID, direct path and setting.

| Task / brief | Session ID | Model / effort / speed | Messages / tool calls | Result |
|---|---|---|---:|---|
| [http_server](tasks/http_server/TASK.md) | `01a2c3b9-7113-7004-b966-55602d748ab9` | openai/gpt-6.3-astra · max · standard | 35 / 16 | completed |
| [generic_btree](tasks/generic_btree/TASK.md) | `01a2c3b9-7149-7767-aedd-1ded423c6e55` | openai/gpt-6.3-astra · max · standard | 37 / 17 | completed |
| [zero_alloc_codec](tasks/zero_alloc_codec/TASK.md) | `01a2c3b9-715b-7bd2-9c72-fd50a6a5ec01` | openai/gpt-6.3-astra · max · standard | 27 / 12 | completed |
| [clib_cli](tasks/clib_cli/TASK.md) | `01a2c3b9-7166-7a7b-b890-9ffbc634f6ab` | openai/gpt-6.3-astra · max · standard | 23 / 10 | completed |

[Launch packets](audit/launch.json) · [session checks](audit/sessions.json) · [wrapper verification](audit/sessions.py). The `audit/<task>.session.json` records retain the relevant configuration, public tool calls and final text. Inspection clips long tool arguments; I recovered the corresponding complete calls from each child’s session-specific journal, matched tool counts, and reviewed commands, scripts and read paths. Across 122 messages and 55 calls, the remote wrappers used `prefix + command` and `host="archlinux"`; the prefixes match the four individual launch instructions. Each tester was confined by instructions to its own assignment, work and scratch, the exact executable by invocation, and the 35 public documents. The audit found **0** forbidden reads, **0** local shell/file operations, **0** cross-talk, **0** edits to `H`, and **0** model or control violations. No checkout history, hidden tests, raw templates, implementation paths from diagnostics, other workspaces or earlier trials were consulted by testers. Compiler-internal dependency resolution via `GRAIL_HOME` is distinct from a tester reading implementation files. This is a transcript and integrity audit, not an assertion of an OS sandbox.

## 3. Submission quality and official grading

| Task | `fmt --check` rc | `check --no-cache` rc | `build --no-cache` rc | Warnings | Diagnostic JSONL bytes | Grader rc | Independent |
|---|---:|---:|---:|---:|---:|---:|---|
| `http_server` | 0 | 0 | 0 | 0 | 0 | 0 | PASS |
| `generic_btree` | 0 | 0 | 0 | 0 | 0 | 0 | PASS |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | 0 | 0 | PASS |
| `clib_cli` | 0 | 0 | 0 | 0 | 0 | 0 | PASS |

[Quality records](audit/quality.json) include cwd, temp directory, exact argv, stdout, stderr, status and inotify events. In each original `work/<task>` I ran:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$R/verify/bin/$task"
```

Each format check was silent. Each check printed `ok`; build stderr was link/finish progress, not warnings. The no-cache runs started with absent per-task cache roots; before/after checks and inotify on their parents, work and output locations showed no `cache` or `target` creation, rename or write events. Separate `check --no-cache --deny-warnings --diagnostics-json` runs produced zero-length files. [Quality runner](audit/quality.py) · [as executed](audit/quality.as-run.txt).

I copied each whole handoff to `grading/<task>` **after** the blind phase. The unmodified grader, SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`, ran with the explicit compiler, never the default compiler builder:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$task" --dir "$R/grading/$task" --compiler "$C"
```

```text
PASS [http_server]: port=46687, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

[Exact grader records](audit/grade.json). The grader does not request `--no-cache`; its four `tmp/grade-<task>/cache` roots and two `grading/{generic_btree,zero_alloc_codec}/target` directories are expected and isolated. Its CLI path re-creates the C fixture in the grading copy. The independent CLI checks instead used the original staged archive. No grader artifacts were written to `work`.

## 4. Independent verification

Run `bash verify/run.sh` under the remote prefix above to repeat the six coordinator scripts (four suites plus two sets of reproductions) against the quality binaries. It rewrites verification artifacts, not submissions. [Common harness](verify/common.py) records argv, return codes, cwd, temporary path and output for subprocesses in `verify/logs/*.json`; the HTTP client records its assertions and run summaries separately. Testers’ own extra tests are not counted as independent evidence. For white-box drivers, I kept the submitted implementations unchanged and supplied new entry points in `verify/src`; original binaries were also run. The line references below are to the frozen submissions, not their formatted reproductions.

### HTTP — PASS

[Brief](tasks/http_server/TASK.md) · [source](work/http_server/main.grl) · [suite](verify/server.py) · [results](verify/logs/server.txt) · [Valgrind trace](verify/logs/http.massif.vg)

- Lines 87–97 bind exactly `127.0.0.1:0`, print the kernel-selected port, spawn scoped handlers, join before the final close, and propagate listener close failure. The harness read a single matching line from a pipe **before** opening any socket. Lines 53–85 produce the status, byte length, close header and exact body. Checks read to EOF, comparing HTTP/1.1 status and reason, headers, payload and absence of surplus bytes, including missing/wrong-method routes. Lines 8–51 bound and accumulate a request. Tests include fragmented headers and body, premature EOF, invalid length, the 65,536-byte boundary, empty/long/UTF-8 echo, queries, abandoned peers and a partial request timing out at approximately 3 seconds.
- With a 64-descriptor process limit, 320 sequential and 480 concurrent-workload exchanges across 24 client threads completed. Before and after this load, the same six descriptor classes remained: stdin, two pipes, two anonymous reactor resources and only the listening socket. A separate health request completed while other clients were stalled. After `POST /shutdown` returned `bye`, a new connection was refused while the server remained alive; held clients finished in reverse order. The suite exercised 16 + 8 + 8 + 8 + 3 = **43 held requests** over five clean shutdowns. All exited 0 with no extra stdout or stderr.
- Removing either the stream’s deferred close (61) or the listener’s close (96) in separate copies caused **E6202**, rc 1, as required by docs/reference.md:879–881. The server follows book/concurrency.md:462–486 and book/standard-library.md:114–118,134–141. The instrumented run matched every successful socket creation/accept to a successful close, counting descriptor reuse. See the trace and the last lines below.

```text
http_server diagnostic file empty; effects 3 lines
negative http.no_listener_close error[E6202]: linear value must be consumed
negative http.no_stream_close error[E6202]: linear value must be consumed
routes, 65536-byte request, fragments, short reads and abandoned peers OK
partial deadline 3.0
stable native FDs ['/dev/null', 'anon_inode', 'anon_inode', 'pipe', 'pipe', 'socket']
fd limit 64, 320 sequential, 480 across 24 threads OK
shutdown refused new, drained 16 held header/body clients
drained 41417 exit 0; stderr empty
shutdown refused new, drained 8 held header/body clients
drained 38625 exit 0; stderr empty
shutdown refused new, drained 8 held header/body clients
drained 44917 exit 0; stderr empty
shutdown refused new, drained 8 held header/body clients
drained 37869 exit 0; stderr empty
shutdown refused new, drained 3 held header/body clients
drained 44373 exit 0; stderr empty
listener 3 accepted [4, 4, 4, 5, 4, 6, 9, 9] closed [4, 4, 4, 9, 9, 6, 4, 5, 3] reactor only [8, 7]
Massif: FD open/inherited 5 3 samples 62 peak mapped bytes 651710464
PASS http_server
```

**Instrumentation boundary.** Initial `valgrind --vgdb=no` Memcheck failed before the dynamic binary reached `main`: this host’s `ld-linux-x86-64.so.2` lacked the required `memcmp` symbol ([startup log](verify/logs/http.first.vg)). The configured debug-symbol service did not supply it. No installation, binary rewrite or suppression was used. I ran the same executable under `valgrind --vgdb=no --tool=massif --pages-as-heap=yes --track-fds=yes --trace-syscalls=yes` instead. An initial all-FDs-equal-inherited assertion revealed two non-socket descriptors at exit. The trace identifies them exactly as `io_uring_setup` and `eventfd2`; the final check allows **only** those identified descriptors and still matches the full socket close multiset. The two process-wide reactor resources stayed bounded under load; no listener or client remained open. The peak is mapped address space, not live heap. Native cleanup at normal exit is documented at book/cleanup-and-boundaries.md:186–189. This is a pass on the linear-handle and exit requirements, **not** a Memcheck pass for the server.

### Generic B-tree — PASS

[Brief](tasks/generic_btree/TASK.md) · [source](work/generic_btree/main.grl) · [suite](verify/tree.py) · [driver](verify/src/treetest.grl) · [results](verify/logs/tree.txt)

- Lines 4–16,24–83,86–120 establish minimum degree 2, up to 3 keys and 4 children, real splitting and promotion, `new`, `len`, owned replacement, optional borrowed `get`, recursive in-order traversal and natural `<`/`==` under `order::Ord`. No manual comparison interface, extra generic clone bound or library tree. In the submitted entry point (122–168), the permutation is `(i * 37 + 13) % 50` for 50 indices. Five multiples of ten are replaced and old strings verified; all lookups and traversal ranks are checked, then 10 distinct out-of-order string keys are checked against the sorted list. Exact stdout `OK u64=50 str=10 sorted=true` plus LF, empty stderr, rc 0.
- Independently inserted 8,192 distinct odd keys per ascending, descending and full-period permuted workload. Validated separator ranges recursively, strict ordering, 1–3 key occupancy, arity, equal leaf depth and length. Checked adjacent misses, every old and new value, replacement twice for every key, unchanged cardinality/height and complete callback order. Heights **12, 8, 8**. An independent Python-sorted, seeded permutation of 100 owned string pairs exercised empty, prefix, Unicode and replacement cases. Two different NaNs and signed zeros tested order-equivalence, per book/generics.md:241–248. Both driver build modes agreed.
- Holding a `get` borrow across mutation and reading it afterwards failed **E0008**, rc 1, consistent with docs/reference.md:839–840. [Original](verify/logs/tree.mem.vg) and [stress](verify/logs/tree.stress.vg) Memcheck: 0 errors, 0 outstanding heap bytes, 3/3 inherited FDs. `--fast` also built and ran the unmodified submission correctly.

### Zero-allocation codec — PASS

[Brief](tasks/zero_alloc_codec/TASK.md) · [source](work/zero_alloc_codec/main.grl) · [suite](verify/codec.py) · [driver](verify/src/wiretest.grl) · [results](verify/logs/codec.txt) · [effects](verify/logs/zero_alloc_codec.effects.txt)

- Lines 1–25 give the exact enum shapes and numeric tags. Lines 27–86 implement the required borrowed signatures, `Kind::from_u8`, size guards and big-endian fields. Lines 88–122 exercise all variants through a typed `[64]u8` stack array and explicitly match empty input, 99, two-byte Data and a tiny output. Exact stdout `OK roundtrip=3 errors=4` plus LF, empty stderr, rc 0.
- Python generated independent `bytes([kind]) + struct.pack(...)` vectors (`>I`, `>IHB`, `>IB`), covering zero, high bit, maxima, asymmetric byte patterns, seeded data and both bool values. 48 vectors × 200 iterations, all 256 one-byte discriminants, **60,800** truncated inputs and **60,800** short destinations, exact and oversized slices at a nonzero offset, guard bytes, unchanged failure buffers and exact returned counts. Native and release drivers passed. Trailing-byte and noncanonical-flag behavior were checked as choices, not mandated wire policy.
- `check --strict-refinements --no-cache --deny-warnings` and the effects report passed. All five functions have `alloc 0` and `promises no_alloc`. Encoder and decoder also have `panic 0 entry 0 block 0 suspend 0 host 0`; helper assertions may panic, and printing in `main` can block. No broader effect claim is made. A deliberately allocating control under `$no_alloc` failed **E6221**. A separate unguarded `load_u32_be(1)` on four bytes failed strict proof and produced the documented **SIGABRT** in both ordinary and release builds without strict mode; those expected signals affected **only** the negative controls. See docs/reference.md:199–203,1130–1138,1166 and book/bytes-and-text.md:257–262.
- [Original](verify/logs/codec.mem.vg) and [stress](verify/logs/codec.stress.vg) Memcheck: zero tracked allocations, zero errors and no residual heap blocks. That statistic alone misses custom arenas. Syscall tracing showed only the 4,096- and 65,536-byte startup mappings, identical to a [minimal program](verify/logs/codec.base.vg); the [positive allocating control](verify/logs/codec.positive.vg) additionally mapped 2,097,152, 135,168, 266,240 and 262,144 bytes. No additional mapping, `brk` or `mremap` appeared for the codec workloads. Static effects and the controls make the allocation check meaningful.

### C-library CLI — PASS

[Brief](tasks/clib_cli/TASK.md) · [source](work/clib_cli/main.grl) · [header](work/clib_cli/mini_crc.h) · [suite](verify/cli.py) · [results](verify/logs/cli.txt)

- Lines 4–15 declare the record and three static bindings. Lines 17–31 take the first path as raw bytes, use recoverable `fs::read`, borrow the buffer for `mini_stats` and `mini_fnv1a64`, propagate status and print the six fields in order. **21 successful invocations** compared full stdout including LF, stderr and status with Python `zlib.crc32`, explicit unsigned 64-bit FNV-1a, length, sum and extrema. Cases include empty input, `123456789`, all byte values, seeded lengths around boundaries, raw and Unicode filenames, spaces, extra arguments, relative paths and 17 MiB of `0xff` (sum **4,545,576,960**). Six error paths — no argument, absent file, directory, empty path, raw missing path and permission denial — each gave rc 1, empty stdout and specific stderr. No signal exits. Four successful and two failing paths under Memcheck all had 0 errors, 0 outstanding heap bytes and only 3 inherited descriptors.
- A C11 [layout check](verify/src/abi/layout.c) asserts size 24, alignment 8 and field offsets 0, 8, 16, 20, 21, 22. It checks empty input, nonempty fields, CRC, padding and the header’s null-output status −1. A separate [Grail ABI driver](verify/src/abi/abicheck.grl) asserts size/alignment, exercises all three bindings and reads all fields in ordinary and release modes. A separate archive double returning −7 verified the submission’s otherwise unreachable status branch (`error: mini_stats failed with status -7`, exit 1), **not** the real library’s contract. Removing `unsafe` from the ordinary FNV call produced **E0020**; reading `stats` before the out-call produced **E0006**. Both rc 1, as documented at docs/ffi.md:225–232,614–619 and book/ffi.md:46–52.

**Scope.** These are finite native tests, not proofs for arbitrary loads, hardware or schedules. The three static binaries were tested with `valgrind --vgdb=no --track-fds=yes --error-exitcode=97 --leak-check=full --show-leak-kinds=all --errors-for-leak-kinds=definite,indirect,possible`. Grail’s native exit check and, for the codec, allocation effects and mapping controls supplement tool-visible heap counts. A coordinator-only unused loop binding in the first codec driver produced W0005 under warnings-as-errors; the suggested `_rep` corrected the driver, not the submission. The final suites passed again after formatting. No diagnostic from a deliberately invalid control is charged as a submission warning.

## 5. Adjudication: five counted findings

[Reproduction program](verify/reproduce.py) · [run log](verify/logs/reproduce.txt). The complete tester texts follow in the appendix. The following rulings, not the testers’ suggested classifications, determine the totals. Reproduction commands use the remote prefix in §1, from `R`. Each finding is assigned one category.

### D1 · `doc` · The reference excludes valid constant expressions

**Reported by:** codec §2. **Also affects:** the size constants in HTTP:5 and tree:5. Docs/reference.md:388–393,399 says initializers accept “literals and direct calls only” for `const` and `static`. Book/compile-time.md:13–14,60–67,78–88 explicitly permits operators, references to constants and folded integer conversions. This is not a request for arbitrary method evaluation.

```sh
for k in const static; do
  "$C" check "verify/probes/$k.grl" --no-cache --deny-warnings
  "$C" build "verify/probes/$k.grl" --no-cache --deny-warnings -o "$TMPDIR/$k"
  "$TMPDIR/$k"
done
```

[Probe lines 1–6](verify/probes/const.grl) include `const KIND_COUNT: u64 = 1 << 8;`, `PAGE = 4 * 1024`, `MASK = PAGE - 1` and `WIDE = SMALL.u64() * 2` with explicit types. The [second probe](verify/probes/static.grl) uses `static` for `MASK`. Both checks: `ok`; both executions: `256 4096 4095 42`, rc 0. **One cause**, not one per operator or binding. Replace the exclusive list with the supported constant-expression grammar and distinguish folded conversions from unsupported arbitrary calls.

### D2 · `doc` · No help view advertises two working development flags

**Reported by:** tree §7 and codec §3. [Captured help](audit/help.txt):4–5 omits `--fast` for build and `--strict-refinements` for check. The omissions matter because requesting command-specific help shows the same usage text, not a more complete flag list. Docs/reference.md:1783–1784, book/cheatsheet.md:164, book/performance.md:17 and book/bytes-and-text.md:257–262 document the flags correctly.

```sh
"$C" --help
"$C" build --help
"$C" check --help
"$C" build work/generic_btree/main.grl --no-cache --deny-warnings --fast -o "$TMPDIR/tree-fast"
"$TMPDIR/tree-fast"
"$C" check work/zero_alloc_codec/main.grl --no-cache --deny-warnings --strict-refinements
"$C" check verify/probes/codec.short.grl --no-cache --strict-refinements
```

All three help outputs are byte-identical (rc 0) with neither token anywhere; the fast tree prints the expected line and strict codec check returns `ok`. The short-field control exits 1 with `cannot prove the refinement` as it should. This is **one discoverability issue** in built-in usage documentation, not two missing features, and not a poor error message. Include both options in the relevant synopsis or provide a discoverable complete option listing.

### D3 · `doc` · Unsafe-call guidance omits the direct-call exception

**Reported by:** CLI §4. Docs/style.md:436 says “Every raw foreign call is `unsafe`, including calls through C function pointers.” Docs/reference.md:1568–1572 also lists `extern "C"` calls without qualification there. A reader can interpret “raw” as excluding declarations already vouched for, but that distinction is not defined there. Docs/defaults.md:24, docs/reference.md:320 and docs/ffi.md:234–249,598–601,614–619 explicitly provide the exception. This is a guidance gap, not a compiler rejection of valid code.

```sh
"$C" check verify/probes/safe.grl --no-cache --deny-warnings
"$C" build verify/probes/safe.grl --no-cache --deny-warnings -o "$TMPDIR/safe"
"$TMPDIR/safe"
"$C" check verify/probes/ordinary.grl --no-cache
```

[Safe](verify/probes/safe.grl):1–6 copies the FFI example and calls `distance(7, 9)`; check/build/run exit 0 and print `2`. [Ordinary](verify/probes/ordinary.grl):1–6 removes only `$safe`; the call on line 4 produces `error[E0020]: extern C call requires an unsafe block`, rc 1, with help explaining `$safe`. See P1 for the diagnostic span. The CLI’s ordinary pointer-reading declarations were correctly left unannotated. State explicitly: direct foreign calls need `unsafe` by default unless the **declaration** carries a sound `$safe` promise; C function pointers still need `unsafe` (docs/ffi.md:348). Count once across the wording locations.

### D4 · `doc` · The guide’s `$safe` example violates its own all-inputs condition

**Coordinator-discovered** while reproducing D3. Docs/ffi.md:236–249 gives `$safe extern "C" lib "c" fn labs(x: i64) -> i64;` and then `labs(a - b)`. Docs/reference.md:320 requires soundness **whatever the arguments**. Even on this native LP64 target, C’s `labs` is not defined when the result cannot be represented (ISO C11 §7.22.6.1 ¶2). This is separate from the missing qualification in D3: correcting that sentence cannot make this example valid.

```sh
cc -std=c11 -Wall -Werror verify/probes/domain.c -o "$TMPDIR/domain-c"
"$TMPDIR/domain-c"
"$C" build verify/probes/domain.grl --no-cache --deny-warnings -o "$TMPDIR/domain-grl"
"$TMPDIR/domain-grl"
```

[Native assertions](verify/probes/domain.c):4–5 verify `LONG_MIN == INT64_MIN` and `LONG_MAX == INT64_MAX` and print `-9223372036854775808 9223372036854775807`. [Grail](verify/probes/domain.grl):1 computes the example’s argument for `a = i64::MIN`, `b = 0`, printing `-9223372036854775808` with no subtraction overflow. Its mathematical absolute value is **9223372036854775808**, one greater than `LONG_MAX`. All probes exited 0; no out-of-domain call to C was necessary or executed. The author, not the compiler, owns this unchecked promise. Replace the example with a genuinely total, ABI-matched function, or use an ordinary declaration and a checked wrapper. Do not mark the partial function `$safe`.

### P1 · `poor-message` · E0020 points after the foreign call

**Coordinator-discovered** in the D3 negative control and independently present in the CLI mutation. The rejection is required (docs/ffi.md:614–619), but the highlighted token is **not the operation**. Changing only whitespace and a comment after the call moves the primary span away from the unchanged expression. There is no related location pointing back to it. This impedes both a reader and an editor.

```sh
for k in tail binding multiline; do
  "$C" check "verify/probes/loc_$k.grl" --no-cache
  "$C" check "verify/probes/loc_$k.grl" --no-cache --json
done
```

All six invocations exited 1. [Reproducer](verify/locations.py) · [plain and JSON outputs](verify/logs/locations.txt).

| Source | Offending expression | Actual primary span (1-based) |
|---|---|---|
| [Tail](verify/probes/loc_tail.grl) | `labs(a - b)` at 4:5 | 5:1 `}` |
| [Tail plus comment and blank line](verify/probes/loc_multiline.grl) | same expression at 4:5 | 7:1 `}` |
| [Binding](verify/probes/loc_binding.grl) | `labs(a - b)` at 4:15 | 4:26 `;` |
| [CLI without one unsafe block](verify/probes/cli.unsafe.grl) | `mini_fnv1a64(data)` at 27:12 | 27:30 `;` |

```text
error[E0020]: extern C call requires an unsafe block
 --> /home/shulgin/grail/.work/p9-astra-t53/verify/probes/loc_tail.grl:5:1
  |
5 | }
  | ^
```

For the first case JSON reports `line:5`, `col:1`, `col_end:2`, byte range `[97,98)` and `related:[]`. Highlight the callee or whole call rather than the following token. This is **one** source-location finding, not separate text, JSON and compiler-correctness findings. No unapproved FFI call executed.

## 6. Other candidates and exclusions

The numbering below maps to the tester sections in the appendix. Successful tests are described in §4; `none` means no verified Grail defect, not that the tester’s question was unimportant.

| Candidate | Independent evidence and decision |
|---|---|
| HTTP 1–2: networking choice and flush | **None.** Book/standard-library.md:77–118 and docs/reference.md:107,1442–1454 resolve the public API and pipe behavior. `server.py:14–48,180–194` verified `LISTEN` before any connection. |
| HTTP 3: linear ownership and shutdown | **None.** Book/concurrency.md:440–447,462–486 and docs/reference.md:879–881. Multiple drains, stable descriptors, exact trace and both E6202 controls confirm the documented pattern. |
| HTTP 4–5: fragmented TCP, time budget, byte formatting | **None.** Book/standard-library.md:124–133, book/bytes-and-text.md:140–153,228–235. Fragment, deadline and byte-accurate payload tests passed. |
| HTTP 7–8: bounds and error policy | **Non-Grail**, below. Verified timer, length guard, early close, ignored-result sites and error-loop policy by execution and source inspection. No promise of exhaustive OS fault testing. |
| Tree 1: generic comparisons and NaNs | **None.** Book/generics.md:241–248 and docs/reference.md:779 match the independent NaN, signed-zero and order tests. |
| Tree 2–3: recursive ownership, split, replace, output borrow | **None.** Book/records-and-vectors.md:38–47,63–79, book/ownership.md:122–123,235–243 and docs/reference.md:416–418,839–840. Owned-string and deep split tests passed; the deliberately overlapping borrow was rejected. |
| Tree 4–5: visitor forwarding, literal versus owned key | **None.** Book/closures.md:221–232 and book/bytes-and-text.md:29–39,140–142. Exact traversal and both key forms work without extra generic bounds. |
| Tree 6: language-server companion | **Environment, not a verified Grail limitation.** `"$C" lsp </dev/null` in `work/generic_btree` exited 127; `grail-lsp` was not on PATH. The launcher names the missing companion and installation/configuration choices. Docs/reference.md:1789 describes launching `grail-lsp`, not an embedded server in a lone development binary. No installation or source-tool fallback was appropriate. The compiler’s own JSON diagnostics were empty. [Receipt](verify/logs/lsp.json). |
| Codec 1: moved packet | **None.** `"$C" check "$R/tmp/zero_alloc_codec/edges_move.grl" --no-cache --deny-warnings` returned 1, E0006 at 110:23, with move at 105 and suggestions. The corrected `edges.grl` returned `ok` (0). This is the documented non-Copy move rule (book/ownership.md:3–5,26–48; docs/reference.md:837–838). |
| Codec 5: trailing bytes and bool | **Non-Grail**, below; both behaviors verified by the independent driver. |
| CLI 1–3: C views, out storage and recoverable path I/O | **None.** Header:7–20; docs/ffi.md:225–232,472–478,494–504; book/ffi.md:46–52,397–404; book/host-io.md:61–74,119–138. The independent C/Grail ABI, pre-initialization rejection, raw paths and I/O tests resolve these. |
| CLI 6: memory scales with file length | **Non-Grail**, below. The staged API has no incremental state; Grail itself documents streaming reads. |
| HTTP 6, tree 8, codec 4, CLI 5: orchestration | **None.** Parsing the exact recorded wrappers with Python reproduced one invalid-escape warning per tester (`\.`, `\(`, `\$`, `\.` respectively). These strings were Python search wrappers, not Grail. The tree tester’s rejected title operation is confirmed in its tool result and the same non-top-level restriction was independently encountered by the coordinator. No local shell ran. |

### Submission-only observations (non-Grail)

- **HTTP:** `main.grl:5–6,8–50,53–85,91–96` imposes a 64 KiB total request cap and 3-second read/write limits, handles declared lengths but does not implement chunked decoding, `Expect: 100-continue`, pipelining, persistent connections or general malformed-header validation. Echo keeps the raw suffix and strips the query. The loop ends on any accept error; per-stream write/close and shutdown results are deliberately ignored. The final listener close propagates. These limits and policies are not extra route requirements or evidence of Grail failure. All specified routes, bounded drain, refusal and close behavior passed. No exhaustive transient OS-error injection was attempted.
- **Codec:** `main.grl:21–25,59–85` treats Data length as a field, ignores trailing bytes and interprets a nonzero Ack byte as true. The brief does not specify payload bytes beyond these fields, canonical-bool rejection or a trailing-data policy.
- **CLI:** `main.grl:18–27` loads the file as one buffer. The fixture takes a complete byte span, not an incremental checksum state. Book/host-io.md:65–74 documents streaming APIs. The 17 MiB case passed; unbounded inputs and exhaustion are not promised. The task allowed handwritten bindings; `bindgen` was not required.
- **Tree:** no deletion, persistence or concurrent mutation was requested. No in-brief omission was observed in any submission.

## 7. Evidence and handoffs

The [supporting manifest](audit/evidence.sha256) identifies the test scripts, probes, logs, receipts and handoff files. Recheck with `sha256sum -c --quiet audit/evidence.sha256` from `R` **before** rerunning tests that regenerate logs. The report digest is computed separately to avoid self-reference. The following four messages are the unedited `final_text` from the inspected sessions, cross-checked against the listed final outputs. Their classifications are preserved even where the rulings above differ. Each message is delimited by a task heading and a horizontal rule; byte counts exclude those delimiters.

| Handoff | UTF-8 bytes | SHA-256 |
|---|---:|---|
| [http_server](audit/http_server.handoff.md) | 10,654 | `67ece483680d842ae30136a7f82923ff74cbe9ba4fd7ba19bf3708c29daf4967` |
| [generic_btree](audit/generic_btree.handoff.md) | 12,520 | `a0412ce146edefefd9357b9075662e7b287da65335dfae8d5af47860c125623f` |
| [zero_alloc_codec](audit/zero_alloc_codec.handoff.md) | 9,518 | `2a20ae18c00f404002d1c63a624c83706668a149f2e7f9d1226afe42e1c08a31` |
| [clib_cli](audit/clib_cli.handoff.md) | 7,795 | `efcb5bfb117e06f8ce250f19ac1ccf8ada48bdafda383fa8d747ab99bf3d68cd` |

---

# Appendix 1 · `http_server` · `01a2c3b9-7113-7004-b966-55602d748ab9`

## Delivered

**`/home/shulgin/grail/.work/p9-astra-t53/work/http_server/main.grl`** — a standalone, formatted, 97-line Grail server. It is the only file in the deliverable directory.

All assignment requirements passed my tests, including concurrent request handling, graceful shutdown, and linear resource cleanup. Both default and optimized builds passed.

### Implementation

- Binds specifically to `127.0.0.1:0` and immediately prints `LISTEN <port>` through unbuffered stdout.
- Handles each accepted stream in a separate scoped task.
- Reads fragmented requests, including declared `Content-Length` bodies.
- Produces HTTP/1.1 responses with byte-accurate `Content-Length` and `Connection: close`.
- Stops accepting connections on shutdown without cancelling existing handlers.
- Closes each stream using `defer`, and closes the listener after the task scope drains.

The central shutdown pattern is in `main.grl:74–77,87–97`:

```grail
listener.shutdown().ignore();
reply(&mut stream, "200 OK", b"bye");
```

```grail
task_scope([&listener] |handlers| {
    while Ok(stream) := listener.accept(0) {
        handlers.spawn([move stream, &listener] || handle(stream, &listener));
    }
});
listener.close()?;
```

## Verification

All shell commands ran on `archlinux` with the exact requested prefix. Commands below omit that repeated prefix.

### Formatting, checking and building

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/server"
"$C" build main.grl --release --no-cache --deny-warnings -o "$TMPDIR/server-release"
```

Every command exited **0**. The first check, even before formatting, passed with warnings denied.

Relevant compiler output:

```text
formatted main.grl
ok
```

`fmt --check` was silent. Default build:

```text
    Linking /home/shulgin/grail/.work/p9-astra-t53/tmp/http_server/server
   Finished /home/shulgin/grail/.work/p9-astra-t53/tmp/http_server/server in 2.06s (1 compiled)
```

Release build, after its 16 codegen progress entries:

```text
   Finished server-release.s.ll in 0.20s (16 compiled)
    Linking /home/shulgin/grail/.work/p9-astra-t53/tmp/http_server/server-release
   Finished /home/shulgin/grail/.work/p9-astra-t53/tmp/http_server/server-release in 3.89s (1 compiled)
```

No Grail compiler errors or warnings occurred.

### Runtime tests

The reusable Python test clients remain in the designated scratch directory, not in the deliverable directory.

```sh
ulimit -c 0
python3 "$TMPDIR/smoke.py" "$TMPDIR/server"
python3 -u "$TMPDIR/test.py" "$TMPDIR/server"
python3 -u "$TMPDIR/limits.py" "$TMPDIR/server"
python3 -u "$TMPDIR/test.py" "$TMPDIR/server-release"
```

All four invocations exited **0**.

The smoke test captured these exact response bytes:

```text
stdout: b'LISTEN 33231\n'
b'HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok'
b'HTTP/1.1 200 OK\r\nContent-Length: 4\r\nConnection: close\r\n\r\nhere'
b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found'
b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye'
exit: 0 more stdout: b'' stderr: b''
```

The concurrency test passed on both builds, on separate ephemeral ports (`44275` and `41161`):

```text
method/path, queries, long echo, UTF-8 bytes: OK
fragmented head and body: OK
early EOF, incomplete/invalid body, abandoned peers: OK
256 requests, 24 client threads: OK
new client refused after bye; all 12 in-flight tasks drained: OK
exit: 0 more stdout: b'' stderr: b''
```

The shutdown test deliberately held 12 requests incomplete, completed a separate health request, issued shutdown, confirmed that a fresh connection was refused, then completed all 12 held requests and verified their individual responses.

The resource and deadline test produced:

```text
stdout: b'LISTEN 36691\n'
512 sequential responses with 64-descriptor process limit: OK
exact-limit complete and unterminated requests: OK
idle and partial connections timed out after 3.002s
exit: 0 more stdout: b'' stderr: b''
```

## Friction and findings

### 1. Choosing the networking API — **none**

Initially I needed to distinguish `net`, `socket`, and the authority-based networking API.

The rendered documentation resolved this directly:

- `$B/standard-library.md:77–89` — public `socket` versus legacy `net`.
- `$B/standard-library.md:98–118` — binding, selected port, timed I/O and shutdown.
- `$H/docs/reference.md:1442–1454` — corresponding signatures.

Working source, `main.grl:88–90`:

```grail
local := ip::Ip::parse("127.0.0.1") ?? return error("invalid loopback address");
listener := socket::bind(&local, 0, false)?;
println(f"LISTEN {listener.port()}");
```

No workaround or diagnostic was needed.

### 2. Flushing stdout — **none**

I specifically checked whether `println` requires a separate flush when stdout is a pipe. It does not.

- `$B/host-io.md:26`
- `$B/standard-library.md:439`
- `$H/docs/reference.md:107`

The smoke test waits for the startup line through a pipe **before** making any TCP connection. This worked on every invocation.

### 3. Shutdown and linear ownership — **none**

My main initial uncertainty was how to interrupt a blocking accept without cancelling in-flight handlers or moving the linear listener into each handler.

The rendered concurrency chapter provides an unusually applicable example:

- `$B/concurrency.md:440–447` — scoped task lifetime.
- `$B/concurrency.md:462–486` — direct listener shutdown and the shared-borrow pattern.
- `$B/concurrency.md:524–530` — capture restrictions.
- `$B/standard-library.md:173–190` — deferred stream close.
- `$H/docs/reference.md:1366–1375,1418–1425` — task ownership and cancellation.

I used that documented pattern, including:

```grail
defer stream.close().ignore();
```

The checker accepted it immediately, and the concurrency and descriptor-limit tests passed. No compiler workaround was necessary.

### 4. Handling TCP fragmentation and idle clients — **none**

A single `read` is not guaranteed to return a whole HTTP request. This is a networking consideration, not a Grail defect.

The implementation searches for the header terminator across read boundaries and uses a total deadline rather than restarting a full timeout on each fragment:

```grail
remaining := TIMEOUT_MS.saturating_sub(started.elapsed_ms());
if remaining == 0 {
    return None;
}
start := used.saturating_sub(3);
n := stream.read(&mut buf[used..], remaining) ?? return None;
```

The zero check matters because the documented socket timeout of zero means *wait indefinitely*.

References:

- `$B/standard-library.md:91–95,124–133,249–265`
- `$B/concurrency.md:520–522,565–574`
- `$H/docs/reference.md:495`

The fragmented and idle-client tests verified this behavior.

### 5. Byte-oriented parsing and formatting — **none**

I needed to distinguish text f-strings from raw byte formatting to preserve echo bytes and calculate the correct length.

The documented byte sink worked directly:

```grail
response.write_fmt(f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\n");
response.write_fmt(f"Connection: close\r\n\r\n{body}");
```

References:

- `$B/bytes-and-text.md:140–153,228–235`
- `$H/docs/reference.md:209–225`

Tests included non-ASCII UTF-8 bytes, an empty echo, percent-encoded text, nested path components, and a 50,000-byte echo. All passed.

### 6. Python orchestration warning — **none** (my mistake, not Grail)

While searching the permitted documentation, I initially used a non-raw Python string containing regex escapes in the orchestration wrapper. The relevant form was:

```python
run('rg -n "\.find\(|\.split|\.strip_prefix|..." ...')
```

The orchestration runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The remote search still succeeded. I used raw Python strings for subsequent regex-containing shell calls. No Grail source or compiler invocation was affected. There is no applicable Grail documentation reference for this Python warning.

### 7. Request bounds and HTTP feature coverage — **limitation** (my implementation)

`main.grl:5–6` deliberately defines:

```grail
const MAX_REQUEST: u64 = 64 * 1024;
const TIMEOUT_MS: u64 = 3000;
```

Consequences:

- Requests larger than 64 KiB, including their declared body, are not supported.
- An incomplete request is closed after its three-second total read deadline.
- Writes have a separate three-second timeout.
- The parser supports the assignment’s request shapes and `Content-Length`, not general chunked transfer decoding, `Expect: 100-continue`, comprehensive malformed-header validation, persistent connections, or HTTP pipelining.
- Echo returns the raw path suffix without percent-decoding; query strings are excluded.

The assignment does not require those additional HTTP features. The exact-size and incomplete-request tests exercised the chosen bounds. The idle-client bound follows the advice at `$B/concurrency.md:520–522`.

### 8. Error handling and verification limits — **limitation** (my implementation/testing)

The accept loop follows the documented `while Ok(stream) := listener.accept(0)` example. Consequently, an unexpected accept error also ends the loop; it does not distinguish every possible transient OS failure from intended shutdown.

Per-client write, stream-close and shutdown results are deliberately ignored after being handled with `.ignore()`. The listener's final close is propagated with `?`. See `$B/standard-library.md:103–118` and `$B/concurrency.md:462–486`.

I verified normal operation, abandoned peers, descriptor reuse under a constrained limit, graceful draining and successful process exit. I did **not** perform exhaustive OS-error injection or independent heap-leak instrumentation. The descriptor-limit test is strong practical evidence of stream cleanup, not a formal proof of every possible resource path.

## Final assessment

I encountered **no Grail compiler bug, poor compiler diagnostic, or actionable public-documentation defect** in this assignment. The initial source checked successfully; formatting only expanded three compact `else { return; };` blocks. All attempted server tests passed without source corrections.

The assignment, public documentation and supplied fixtures were untouched. Build products, test clients and the pre-format scratch copy are confined to the requested `TMPDIR`. No commits were made.

---

# Appendix 2 · `generic_btree` · `01a2c3b9-7149-7767-aedd-1ded423c6e55`

## Delivered

**`/home/shulgin/grail/.work/p9-astra-t53/work/generic_btree/main.grl`**

This is the only file in the deliverable directory. It contains a standalone generic B-tree with minimum degree 2 (order 4), recursive nodes, bottom-up splitting, root promotion, replacement of existing values, borrowed lookup, and in-order traversal.

All requested methods are implemented. The generic implementation uses natural `<` and `==` operators, without manual comparison-interface calls, a library B-tree, `unsafe`, or additional `Copy`/`Clone` bounds.

Both requested workloads pass. **Normal and release builds produce exactly:**

```text
OK u64=50 str=10 sorted=true
```

Both exit 0. Each produces 29 bytes on stdout, including the terminating newline, and zero bytes on stderr.

## Verification

The following commands are relative to the exact shell prefix supplied in the request, which I used for every remote shell invocation.

### Formatting, checking and building

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/tree"
"$C" build main.grl --no-cache --deny-warnings --release -o "$TMPDIR/release"
```

| Command | Observed result |
|---|---|
| `fmt` | Exit 0; no changes to the original source |
| `fmt --check` | Exit 0; no output |
| `check --no-cache --deny-warnings` | Exit 0; `ok` |
| Normal build | Exit 0; linked successfully |
| Release build | Exit 0; linked successfully |

I also checked the machine-readable diagnostics:

```sh
"$C" check main.grl --no-cache --deny-warnings \
    --diagnostics-json "$TMPDIR/diagnostics.jsonl"
wc -c "$TMPDIR/diagnostics.jsonl"
```

Result: **0 bytes**.

### Exact output verification

```sh
set -e
ulimit -c 0
printf 'OK u64=50 str=10 sorted=true\n' > "$TMPDIR/expected"
for exe in tree release; do
    "$TMPDIR/$exe" > "$TMPDIR/$exe.out" 2> "$TMPDIR/$exe.err"
    cmp "$TMPDIR/expected" "$TMPDIR/$exe.out"
    test ! -s "$TMPDIR/$exe.err"
    cat "$TMPDIR/$exe.out"
done
wc -c "$TMPDIR"/{tree,release}.{out,err}
```

Both `cmp` comparisons and both empty-stderr tests passed.

### Additional tests

I left two independent scratch test programs in the assigned temporary directory. They use the actual delivered implementation with a different `main()`.

```sh
"$C" check "$TMPDIR/stress.grl" --no-cache --deny-warnings
"$C" build "$TMPDIR/stress.grl" --no-cache --deny-warnings -o "$TMPDIR/stress"
"$TMPDIR/stress"

"$C" check "$TMPDIR/extra.grl" --no-cache --deny-warnings
"$C" build "$TMPDIR/extra.grl" --no-cache --deny-warnings -o "$TMPDIR/extra"
"$TMPDIR/extra"
```

Both checks reported `ok`. Both executables exited 0.

Observed stress-test output:

```text
mode=0 n=4096 height=11
mode=1 n=4096 height=8
mode=2 n=4096 height=8
```

These are ascending, descending and permuted insertions respectively. I checked node occupancy, internal child counts, equal leaf depths, immediate and subsequent lookups, absent keys between present keys, replacement of every key, unchanged length and height after replacements, and exact traversal order and values.

Observed extra-test output:

```text
owned pairs=11
float keys=4
```

This checked `BTree<string, string>` with empty and common-prefix keys and owned-value replacements, plus `BTree<f64, u64>` with signed zero and distinct NaN payloads.

## Newcomer friction and findings

**The first complete Grail source passed checking and execution.** I did not encounter a Grail source compilation error, incorrect native result, borrow-checker rejection, formatting failure or compiler crash. I preserved that first source in `$TMPDIR/first.grl`; `cmp "$TMPDIR/first.grl" main.grl` succeeded.

Below are all the points of uncertainty, friction and errors I encountered, including non-Grail tooling issues.

### 1. Generic comparison semantics, especially NaN

**Primary category: none.**

I initially needed to establish whether `K: order::Ord` alone permitted both requested operators, including when comparing a generic record field with a borrowed key.

The working source is `main.grl:24–33`:

```grl
fn locate(&self, key: &K) -> (u64, bool) {
    for i, entry in &self.entries {
        if entry.key < key {
            continue;
        }
        // Ord also groups keys like NaNs that compare unequal under ==.
        return (i, entry.key == key || !(key < entry.key));
    }
    (self.entries.len(), false)
}
```

Public documentation:

- `$B/generics.md:17–19` — qualified interface bounds require naming the module.
- `$B/generics.md:241–248` — comparison operands borrow, `Ord` extends `Eq`, and floating-point equality differs from total-order equivalence.
- `$H/docs/reference.md:779` — `Ord`, automatic `Eq`, NaN ordering and signed zero.

The second part of the equality condition is deliberate: the preceding branch has already established that the stored key is not less than the search key. Testing the reverse direction also handles order-equivalent NaNs.

Reproduction: the delivered `check` and the `extra.grl` commands above. Both succeeded. No manual interface workaround was required.

### 2. Recursive generic storage and splitting owned entries

**Primary category: none.**

I needed to establish whether recursive generic nodes required explicit boxing, and whether splitting could move owned keys and values without cloning them.

Working source, `main.grl:13–16,44–54`:

```grl
struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}
```

```grl
child := &mut self.children[i];
mut right := Node<K, V>::new();
right.entries = child.entries.split_off(DEGREE);
middle := child.entries.pop().expect("overflowing child has a separator");
if !child.children.is_empty() {
    right.children = child.children.split_off(DEGREE);
}
self.entries.insert(i, middle);
self.children.insert(i + 1, right);
```

Public documentation:

- `$B/records-and-vectors.md:38–47` — a recursive vector already provides heap indirection.
- `$B/records-and-vectors.md:63–79` — vector insertion, optional popping and moving split tails.
- `$B/generics.md:72–80,100–106` — explicit generic constructors and affine generic types.
- `$H/docs/reference.md:182–185` — vector mutation semantics.

All of this worked as documented, including the mutable child borrow ending before insertion into the parent's child vector. The owned-pairs scratch test also passed.

### 3. Returning old owned values and borrowed lookup results

**Primary category: none.**

The important distinction was returning an owned `V?` from replacement, versus a borrowed `(&V)?` from lookup.

Working source, `main.grl:35–40,57–60`:

```grl
return Some(mem::replace(&mut self.entries[i].value, value));
```

```grl
if found {
    return Some(&self.entries[i].value);
}
self.children.get(i)?.get(key)
```

Public documentation:

- `$B/ownership.md:122–123,215–216` — moving the previous value out using `mem::replace`.
- `$B/ownership.md:235–243` — elided method output lifetimes.
- `$B/enums-and-errors.md:147–149,349–353` — optional references and non-consuming option predicates.
- `$H/docs/reference.md:416–418` — `use mem;` and replacement semantics.

No explicit lifetime annotations, copying or additional bounds were necessary. All lookups and replacements passed.

### 4. Forwarding a mutable traversal callback recursively

**Primary category: none.**

My initial uncertainty was whether passing a visitor recursively would consume it, and whether traversal would require collecting references with explicit lifetimes.

I used the documented borrowed-callback pattern, `main.grl:73–83,117–119`:

```grl
fn in_order(&self, mut visit: FnMut(&K, &V)) {
    self.root.walk(&mut visit);
}
```

The recursive helper accepts:

```grl
fn walk(&self, visit: &mut FnMut(&K, &V))
```

and forwards `visit` to child calls.

Public documentation:

- `$B/closures.md:167,221–232` — unit return and recursive `FnMut` forwarding.
- `$H/docs/reference.md:758–763` — passing a callback by value moves the binding.
- `$B/ownership.md:296–314` — alternative traversal returning a vector of borrowed keys.

The callback approach worked on the first attempt and avoided allocating a traversal collection. No workaround was needed.

### 5. Owned strings, borrowed string keys and literals

**Primary category: none.**

I needed to distinguish `string`, `&string`, and `&str`, particularly for `BTree<string, u64>::get`.

Working source, `main.grl:150–159`:

```grl
ordered := []string["ant", "bee", "cat", "dog", "elk", "fox", "gnu", "hen", "jay", "yak"];
for i in [7, 3, 5, 0, 9, 1, 6, 2, 4, 8] {
    assert(words.insert(ordered[i].clone(), i).is_none());
}
assert(words.get("bat").is_none());
for i, word in &ordered {
    assert(words.get(word).expect("missing word") == i);
}
```

Public documentation:

- `$B/bytes-and-text.md:29–39` — owned string literal contexts, generic `&K` with `K = string`, and borrowed text.
- `$B/bytes-and-text.md:140–142` — content comparison.

Both a literal and a borrowed owned string worked as lookup arguments. The `.clone()` above is solely in the test fixture, to preserve its independent expected-order list; the generic implementation does not clone keys.

### 6. Language server unavailable in the pinned environment

**Primary category: limitation.**

After successful compilation and execution, I attempted an additional editor-style diagnostic pass through the pinned executable. It could not start its language-server companion.

Minimal reproduction:

```sh
"$C" lsp </dev/null
```

Exact output:

```text
grail lsp: could not start `grail-lsp` (install with `just install`, set `GRAIL_LSP`, or run `bun tools/lsp.mjs`)
```

Exit status: **127**.

Documentation: `$H/docs/reference.md:1789` describes `grail lsp` as starting `grail-lsp` on stdio.

I did not follow the installation or source-tool suggestions because those were outside the permitted resources. I used the compiler's documented JSON diagnostic command instead, `$H/docs/reference.md:1784`, which reported an empty diagnostic file.

This is an unavailable optional diagnostic facility in the pinned environment, not evidence of a source failure or compiler defect.

### 7. CLI help versus the public build reference

**Primary category: doc.**

While establishing the available build commands, I noticed that the build usage line produced by:

```sh
"$C" --help
```

includes:

```text
[--release [--lto=thin|off] [--cpu=x86-64|x86-64-v2|x86-64-v3|x86-64-v4|native]] [--debug|--no-debug-info] [--split] [--cache|--no-cache] [--deny-warnings]
```

but does not advertise `--fast`, which is documented in `$H/docs/reference.md:1783` and `$B/cheatsheet.md:164`.

This is a discoverability discrepancy only. I did not test `--fast` and cannot say whether the pinned compiler supports it. It did not affect the required builds.

### 8. My orchestration mistakes, not Grail problems

**Primary category: none** for each.

- I attempted to set a session title despite this being a non-top-level assignment. The orchestration layer rejected it with `borg_sdk.BorgError: only a top-level session can change its own title`. This happened before the accompanying shell read executed; I subsequently performed the read through the requested remote `borg.exec` call.
- One Python orchestration string containing the remote search regex used a non-raw string literal. The orchestration layer emitted:

  ```text
  SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
  ```

  The remote search completed successfully. I used raw command strings afterward.

Neither issue involved Grail source, compiler behavior or a public Grail documentation defect.

## Remaining gaps

- The language-server diagnostic pass was unavailable as described above.
- I verified native default and release builds, not other compilation targets or the checking interpreter.
- The additional tests are finite runtime and structural checks, not a formal proof for all possible key types or insertion sequences.
- No deletion, persistence or concurrency support was added; none was requested.

The deliverable is complete, formatted, warning-clean, and verified against the assignment. All scratch programs and build/test outputs remain in the specified temporary directory. No assignment, documentation or supplied fixture was edited, and no commit was made.

---

# Appendix 3 · `zero_alloc_codec` · `01a2c3b9-715b-7bd2-9c72-fd50a6a5ec01`

## Delivered

**`/home/shulgin/grail/.work/p9-astra-t53/work/zero_alloc_codec/main.grl`**

This is the only file in the deliverable directory. It implements the requested enums, checked `Kind::from_u8` conversion, `$no_alloc` encoder and decoder, and self-checks for all three round-trips and four error cases.

Both default and release binaries exited **0**, with empty stderr and exactly 24 bytes of stdout, including the terminating newline:

```text
OK roundtrip=3 errors=4
```

The implementation also compares the encoded packets against independently specified wire bytes, rather than relying solely on encoder/decoder agreement.

## Verification

All shell commands below used the exact supplied prefix, on `archlinux`, with the supplied `$C`, `$W`, and `$TMPDIR`.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" check main.grl --no-cache --deny-warnings --strict-refinements
"$C" check main.grl --no-cache --deny-warnings --report effects
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/codec"
"$C" build main.grl --release --no-cache --deny-warnings -o "$TMPDIR/codec-release"
```

- Initial formatting reported `formatted main.grl`; subsequent formatting checks passed silently.
- Both ordinary and strict-refinement checks reported `ok`.
- Both builds succeeded, without warnings.
- The deliverable passed its first compiler check. No Grail compiler errors occurred in `main.grl`.

Relevant exact effects output:

```text
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::expect_decode_error: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via rt_fail block-via rt_print_seq promises no_alloc
```

Thus the compiler reports **zero allocation throughout**, including the verification helpers, and zero potential panic paths in the two codec functions. The helpers deliberately contain assertions. The report's numeric fields are explained in `docs/reference.md:1127–1138`.

Exact output comparison:

```sh
set -e
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
for name in codec codec-release; do
    "$TMPDIR/$name" > "$TMPDIR/$name.stdout" 2> "$TMPDIR/$name.stderr"
    printf '%s exit=%d\n' "$name" "$?"
    cmp "$TMPDIR/expected" "$TMPDIR/$name.stdout"
    test ! -s "$TMPDIR/$name.stderr"
    wc -c "$TMPDIR/$name.stdout" "$TMPDIR/$name.stderr"
    cat "$TMPDIR/$name.stdout"
done
```

Both comparisons passed. Both binaries reported exit 0, stdout 24 bytes and stderr zero bytes.

### Additional boundary testing

I retained a separate scratch harness at `$TMPDIR/edges.grl`, built from the delivered functions with a different test entry point.

```sh
"$C" fmt --check "$TMPDIR/edges.grl"
"$C" check "$TMPDIR/edges.grl" --no-cache --deny-warnings
"$C" build "$TMPDIR/edges.grl" --no-cache --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
```

Observed:

```text
ok
OK edges
```

Exit 0. This checked all 256 possible one-byte discriminants, every truncated input and undersized output length for six additional packets, unchanged destination bytes on failure, exact-fit writes, zero and maximum field values, both Ack boolean values, and trailing bytes.

## Friction and findings

### 1. Moving a packet in the additional test harness — **none**

My mistake, not a compiler bug. I passed a `Packet` by value to `roundtrip` and then tried to borrow it later.

Reproducing source, retained at `$TMPDIR/edges_move.grl`:

```grl
$no_alloc fn edges(pkt: Packet, wire: &[u8]) {
    roundtrip(pkt, wire);
    mut buf: [9]u8 = [0xA5; 9];
    n := wire.len();
    for i in n {
        expect_decode_error(wire[..i], CodecErr::TooShort);
        match encode(&pkt, &mut buf[..i]) {
            Ok(_) => panic("undersized buffer accepted"),
            Err(e) => assert(e == CodecErr::BufferFull),
        }
```

Original failing command, before saving the failing version and correcting the scratch harness:

```sh
"$C" check "$TMPDIR/edges.grl" --no-cache --deny-warnings
```

Exact compiler diagnostic:

```text
error[E0006]: use of moved, borrowed or partially initialized value: `pkt` was moved, so it cannot be read here
   --> /home/shulgin/grail/.work/p9-astra-t53/tmp/zero_alloc_codec/edges.grl:110:23
    |
105 |     roundtrip(pkt, wire);
    |               --- `pkt` was moved here
...
110 |         match encode(&pkt, &mut buf[..i]) {
    |                       ^^^
    |
    = help: borrow it (`&pkt`), keep the value the move produced, or add `$derive(Clone)` to `Packet` to copy it
```

Exit 1. Reproduce now with:

```sh
"$C" check "$TMPDIR/edges_move.grl" --no-cache --deny-warnings
```

I moved `roundtrip(pkt, wire);` to the end of `edges`, after its last borrow. No cloning or change to the deliverable was necessary. The diagnostic correctly identified both locations.

References: rendered `ownership.md:3–5,26–42`; `docs/reference.md:300–306,837–838`.

### 2. Constant initializer documentation is too restrictive — **doc**

`docs/reference.md:388–393` says:

> Initializers accept literals and direct calls only

However, the following constant compiled and executed correctly in the additional harness:

```grl
const KIND_COUNT: u64 = 1 << 8;
```

```sh
"$C" check "$TMPDIR/edges.grl" --no-cache --deny-warnings
```

Exact output:

```text
ok
```

The rendered `compile-time.md:13–14,60–67` explicitly demonstrates arithmetic expressions, references to constants, and folded integer conversions. This is a wording inconsistency in the reference, not a failure of constant evaluation. No workaround was needed.

### 3. Strict-refinement flag discoverability — **doc**

`"$C" --help` presented the check command as:

```text
  grail check [FILE.grl] [--json] [--no-cache] [--deny-warnings]   type-check without building
```

That summary omits `--strict-refinements`. The flag is documented in `docs/reference.md:1783–1784` and rendered `bytes-and-text.md:257–262`, and worked:

```sh
"$C" check main.grl --no-cache --deny-warnings --strict-refinements
```

```text
ok
```

Minor discoverability issue only; no blocked work.

### 4. Orchestration string escaping — **none**

My own non-Grail mistake. One runtime orchestration string containing a shell search regex used a non-raw string with `\$`. The orchestration runtime warned:

```text
<borg-runtime>:1: SyntaxWarning: "\$" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\$"? A raw string is also an option.
```

The affected remote documentation-search command included:

```sh
rg -n 'const |enum |\$no_|assert\(|(eq|Eq)\)' "$H/docs/style.md"
```

The remote command itself succeeded. I used raw orchestration strings subsequently. This was not a Grail diagnostic or a public-doc issue; no Grail source was affected.

### 5. Wire-format choices left unspecified — **none**

`TASK.md:4–6` specifies the field types and big-endian encoding, but does not state trailing-byte policy or the treatment of noncanonical boolean bytes.

I used:

| Packet | Wire layout | Bytes |
|---|---|---:|
| Ping | `01` + big-endian `u32` | 5 |
| Data | `02` + big-endian `u32` + big-endian `u16` + `u8` | 8 |
| Ack | `03` + big-endian `u32` + `00` or `01` | 6 |

`Data.len` is a field, not a request for additional payload bytes. Decoding consumes the first complete packet logically, accepting trailing bytes. Ack decoding treats any nonzero flag as true. These are implementation decisions, not additional requirements attributed to the assignment.

The relevant implementation is `main.grl:21–85`. The extra harness verifies the chosen behavior.

## Newcomer assessment and gaps

The most useful public documentation was:

- Rendered `enums-and-errors.md:43–49,173–185,219–227,473–483` — checked integer-backed enums, results, patterns, and borrowing scalar payloads.
- Rendered `bytes-and-text.md:245–262` — empty byte literals, nonallocating endian helpers and their bounds requirements.
- Rendered `cheatsheet.md:148–152` — particularly helpful distinction between a typed stack array and inferred heap vector.
- `docs/reference.md:263–279,774–778,1166–1167` — struct-variant equality derivation and checked effects.

I found no reproducible compiler bug or misleading Grail diagnostic blocking this assignment. The built-in byte-order helpers, checked conversion, and derived equality all worked together without manual bit shifting, allocation, unsafe code, or special compiler workarounds.

The allocation evidence is Grail's checked effects and report, not independent allocator instrumentation. Testing covered the pinned native compiler's default and release builds; I did not test other architectures or exhaustively enumerate all `u32` payloads.

Only `main.grl` remains in the deliverable directory. Scratch sources, failed-harness reproduction, binaries, and captured test output remain isolated in the requested temporary directory. No assignment, documentation, or fixtures were edited, and no commits were made.

---

# Appendix 4 · `clib_cli` · `01a2c3b9-7166-7a7b-b890-9ffbc634f6ab`

## Delivered

**`/home/shulgin/grail/.work/p9-astra-t53/work/clib_cli/main.grl`** — 31 lines of formatted, working Grail.

The implementation declares the complete `MiniStats` layout and all three C bindings, reads the first argument as raw path bytes, calls `mini_stats` and `mini_fnv1a64`, and prints the requested decimal fields. It handles missing arguments, read failures and a nonzero `mini_stats` status through recoverable errors.

The supplied header and archive are unchanged. The work directory contains only `main.grl`, `mini_crc.h` and `libmini_crc.a`. All binaries, test inputs and test scripts are in `$TMPDIR`.

## Verification

These are the exact commands following the required shell prefix:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/clib_cli"
"$C" build main.grl --release --no-cache --deny-warnings -o "$TMPDIR/clib_cli_release"
python3 -I -B -S "$TMPDIR/test_cli.py" "$TMPDIR/clib_cli" "$TMPDIR/clib_cli_release"
```

| Command | Observed result |
|---|---|
| `fmt` | `formatted main.grl`, exit 0 |
| `fmt --check` | No output, exit 0 |
| `check --no-cache --deny-warnings` | `ok`, exit 0 |
| Native build | Linked successfully, exit 0 |
| Release build | Linked successfully, exit 0 |
| Test script | **15 cases passed on each binary, 30/30 total**, exit 0 |

The test harness independently computes CRC32 using Python's `binascii.crc32`, FNV-1a using an explicit unsigned 64-bit loop, and the remaining statistics from the input bytes. It compares complete stdout, stderr and exit status.

### Representative exact results

Reproduce the smoke tests with:

```sh
cd "$TMPDIR" || exit 1
: > empty
printf 123456789 > digits
printf '\000\377\200\001' > binary
./clib_cli empty
./clib_cli digits
./clib_cli binary
```

Observed stdout, respectively:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=4 sum=384 min=0 max=255 crc=3545776940 fnv=15593065530320791699
```

All exited 0 with empty stderr.

Additional successful cases covered a single `0xff` byte, every possible byte value, a filename containing spaces, non-UTF-8 filename bytes, a Unicode filename with an extra argument, an absolute path, and a 17 MiB input whose byte sum exceeds 32 bits.

The latter produced:

```text
bytes=17825792 sum=4545576960 min=255 max=255 crc=1857776997 fnv=3408065805683925797
```

Error cases, run from `$TMPDIR`, all exited **1 with empty stdout**, without crashing:

| Invocation | Exact stderr |
|---|---|
| `./clib_cli` | `error: missing file path` |
| `./clib_cli absent` | `error: cannot read file: absent: not found` |
| `./clib_cli .` | `error: cannot read file: .: is a directory` |
| `./clib_cli ''` | `error: cannot read file: "": not found` |
| `./clib_cli $'raw_\xff'` | `error: cannot read file: raw_\xff: not found` |
| `./clib_cli denied` with mode `000` | `error: cannot read file: denied: permission denied` |

## Complete newcomer friction report

**There were no Grail compiler errors, warnings, linker errors, runtime failures on valid inputs, or failed test assertions.** The first implementation compiled successfully. I did not need to work around a Grail compiler defect.

Here are all the points of uncertainty, documentation observations and limitations I encountered, including resolved ones.

### 1. C pointer-plus-length representation — `none`

My initial question was whether to declare separate `CPtr` and `u64` parameters. The documentation answered this directly.

```grl
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;
```

- `$H/docs/ffi.md:43–57,71–86,225–232` explicitly documents the two-word C ABI and automatic borrowing. It even uses `mini_crc32` as an example.
- `$B/ffi.md:397–404` explains relative static archive resolution.

Verified with the check and build commands above. No explicit pointer extraction, separate length argument or linker flag was needed.

### 2. C-filled struct initialization — `none`

I needed to establish whether the output record required an explicit initializer.

```grl
mut stats: MiniStats;
status := unsafe { mini_stats(data, &mut stats) };
```

- `$B/ffi.md:46–52,122–131` explains zeroed output storage and the initialization rule.
- `$H/docs/ffi.md:472–478,494–504` documents this precise out-parameter shape.
- `$H/docs/reference.md:1568–1574` confirms that `unsafe` blocks yield their tail expression.

The shorter expression form worked directly. All field values, including the narrow unsigned fields, matched the independent expectations.

### 3. Recoverable file I/O and raw paths — `none`

There are several superficially plausible entry and file-reading APIs. The distinction matters because `host::read_file` would violate the assignment's no-abort requirement, and `env::args()` would lose invalid UTF-8 path bytes.

The working implementation is:

```grl
fn main() -> !() {
    path := env::arg_bytes(1).context("missing file path")?;
    data := fs::read(path).context("cannot read file")?;
```

- `$B/host-io.md:20–37,61–66,119–138` explains the alternatives and their consequences.
- `$H/docs/reference.md:999–1016,1677–1687` documents recoverable entry errors, context propagation and raw arguments.

The documentation was sufficient. The tests confirmed that both successful and failing non-UTF-8 paths behave correctly.

### 4. Minor unsafe-call documentation wording — `doc`

`$H/docs/style.md:436` says:

> Every raw foreign call is `unsafe`, including calls through C function pointers.

`$H/docs/ffi.md:234–249,598–601` describes the `$safe` exception. The style statement would be clearer with that qualification. This was not a blocker, and I did not test `$safe`: the functions here read through pointers, so the FFI guide specifically advises against that annotation.

I used small explicit `unsafe` expressions:

```grl
fnv := unsafe { mini_fnv1a64(data) };
```

No compiler diagnostic occurred.

### 5. My orchestration string-escaping mistake — `none`

One documentation-search call used a non-raw Python orchestration string containing the `rg` regex `\.context\(`. The orchestration runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The remote documentation search still succeeded. Subsequent regex-containing orchestration used raw strings. This was my Python string-literal mistake, **not** a Grail diagnostic or a defect in the delivered code.

### 6. Whole-file memory requirement — `limitation`

The implementation uses `fs::read`, so memory consumption scales with file size. `$B/host-io.md:65–74` also documents streaming reads, but the supplied checksum API takes a complete byte buffer and provides no incremental state interface.

The 17 MiB test passed. I did not test memory exhaustion, multi-gigabyte files or indefinitely growing special files. No such handling was requested.

## Remaining verification gaps

- I could not naturally exercise the `mini_stats` failure branch: `mini_crc.h:18–20` documents failure for a null output pointer, whereas the Grail binding supplies valid writable storage.
- Verification was native on the specified `archlinux` host, using both ordinary and release builds. No cross-target claims.
- I did not use or evaluate `bindgen`; the assignment permits handwritten bindings, and `$B/ffi.md:354–358` recommends them for a small interface.

**Final status: complete, formatted, warning-clean, linked, and tested.**
