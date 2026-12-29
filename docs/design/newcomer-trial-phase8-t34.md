# Grail · Gate 5 · Trial 34 — **NOT CLEAN**

**Independent blind newcomer trial** • `archlinux` • 2026-12-29 UTC (host clock)  
**Commit** `11c054fba81e8350b237ac31f3b12d451a192499`  
**Coordinator** `01a2c12f-2115-7d7d-8e79-5eec9040c610` • **Window** 09:44:44–10:04:49 UTC

## Decision

All four newcomers delivered working programs that passed the official grader. **The read-only control failed.** Between the baseline and the post-tester observation, 57 entries appeared and 82 changed in the pinned checkout. Git porcelain remained empty. This alone prevents certification. The evidence does not establish who wrote those files.

Two independent reasons also prevent a clean result: the HTTP implementation failed protocol-boundary tests, and an isolated variation of the B-tree traversal produced an unhelpful lifetime diagnostic. The latter is the only finding attributed to Grail itself. No implementation was repaired, replaced or regraded to improve the result.

| Task | `fmt --check` | `check --no-cache` | `build --no-cache` | Warnings | Official | Independent deep suite |
|---|---:|---:|---:|---:|---|---|
| `http_server` | 0 | 0 | 0 | 0 | PASS | FAIL · HTTP/1.1 |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS | PASS |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS | PASS |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS | PASS |
| **Passes** | **4/4** | **4/4** | **4/4** | **0** | **4/4** | **3/4** |

Numbers in individual check columns are exit statuses. Official PASS means exit 0. The independent suite is stricter than the grader: HTTP/1.1 wire semantics are tested in addition to the four ordinary requests. If only the ordinary origin-form, length-framed route subset were scored, HTTP would also pass that subset. Neither that narrower interpretation nor discounting every application finding would make this trial clean.

| Attribution | doc | limitation | bug | poor-message | Total |
|---|---:|---:|---:|---:|---:|
| Grail compiler / public docs | 0 | 0 | 0 | 1 | 1 |
| Submitted HTTP application | 0 | 2 | 3 | 0 | 5 |
| **Distinct verified findings** | **0** | **2** | **3** | **1** | **6** |

- **First identified by coordinator:** G1, H1 and H2. **Disclosed by tester as implementation boundaries, independently reproduced:** H3, H4 and H5. No tester alleged a Grail defect. First-discovery counts overlap the table; they are not added again. One primary class per distinct cause. The corrected split-POST error, ordinary learning and wrapper mistakes are `none`.
- **Separate control failure C1:** one non-static checkout, not 139 product findings. No observed forbidden tester reads, local project commands, cross-talk, substitutions, reconfiguration, or tester-directed edits to the pin. This is a transcript conclusion, not an assertion that the filesystem was static.

## 1. Pin, isolation and custody

The following symbols are used throughout; relative evidence paths are under `R`. All project shell execution and file I/O, including hashing, compilation, tests and report generation, went through `borg.exec(..., host="archlinux")`. Borg metadata, message transfer and session orchestration are distinct from shell execution. Linux `7.3.7-arch1-1` x86_64; GCC 16.2.1; Python 3.14.10; Bun 1.4.5; Valgrind 3.25.1.

```sh
export H=/home/shulgin/grail/.work/gate4-11c054fba/checkout
export R=/home/shulgin/grail/.work/p9-astra-t34
export C="$H/.work/native/71498e5e12fe2389ea4dda78/grail" B="$R/_book_rendered"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMPDIR="$R/tmp/<stage-or-task>"  # substitute the isolated stage before use
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" PYTHONDONTWRITEBYTECODE=1
export GIT_OPTIONAL_LOCKS=0
```

The first command already had the required exports. No system temporary directory was selected. At first listing only the rendered book and the temp tree were present, not the stated empty `work`, `tasks`, `probes` directories. They were created under `R` before staging. `hostname` was absent; `uname -n` confirmed the host. Two peer send attempts during evidence transfer returned link-offline errors; the peer was rediscovered and the resulting JSON records verified. No tester was relaunched and there was no local fallback.

### C1 — Static-pin test failed

At each observation: `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain` with raw bytes saved, SHA-256 of `C`, and `python3 audit/pin.py PHASE`. HEAD equaled the full commit above and the compiler equaled **`3971592bfd6b7c0f8bf946c5b47fe051b858361d5eff7032aa1c957e5a0395c4`** at all three checkpoints. Public and input manifests verified at all three; the handoff manifest verified after delivery and at close.

| UTC checkpoint | HEAD / compiler | Porcelain bytes | Entries | Added / modified / removed vs. before | `lstat` list SHA-256 |
|---|---|---:|---:|---|---|
| before · 09:44:44 | match / match | 0 | 16,443 | baseline | `ac6d38c328082ee0eed4ccbb420688ea6633dd99b411b48160ee6441c8eaef5b` |
| after · 09:50:58 | match / match | 0 | 16,500 | 57 / 82 / 0 | `2a355af966b956e7f70704dbba7ff69cafbdb67e8ce3db06500545ca596e7b8c` |
| close · 10:04:49 | match / match | 0 | 16,500 | 57 / 82 / 0 | `2a355af966b956e7f70704dbba7ff69cafbdb67e8ce3db06500545ca596e7b8c` |

`audit/pin.py` includes the root, directories, ignored/build files and symlinks, never follows symlinks, and sorts by relative path. Per-entry JSON: path, device, inode, mode, link count, UID, GID, rdev, size, mtime_ns, ctime_ns, block count and symlink target. Access time is excluded because reads can update it. Raw lists: `audit/{before,after,close}.lstat`; path sets: `audit/{after,close}.delta.json`. A modification denotes changed metadata, not necessarily different file bytes.

The changes were confined to `target` and its children. The 57 additions were 19 executable/`.o`/`.s` sets, e.g. `target/bug_chain_end_valid_false_reject` and `target/g3_06_authority_cli_deny_ambient`. The 82 modifications were the directory and 27 analogous `p7_*` sets. Observed changed-entry ctimes span 09:45:05.797068–09:45:41.372193 UTC. The earliest tester command was at 09:45:12.159; the earliest source format/check/build submission was 09:46:18.462 (CLI). Earlier compiler requests were help only. The names and timing do not support blaming the testers. No process attribution is possible from `lstat` alone. These changes were not erased or normalized away.

For grading, probes and compiler reproductions the host additionally enforced a read-only mount of the checkout using `bwrap --ro-bind / / --dev-bind /dev /dev --proc /proc --bind "$R" "$R" --chdir "$R" --die-with-parent -- bash -euo pipefail -c …` (`audit/ro.mount`). This protects against writes from those commands, not other host processes. Post-tester, graded, reviewed and close fingerprints agree. A future certification run needs a static pin exclusive to the trial **before** the baseline and throughout the blind phase.

### Inputs and blind handling

I read `H/tests/design-completion/newcomer-p5/tasks.json` as coordinator. `audit/stage.sh:4–7` extracts **only** each title and brief into `tasks/<task>/TASK.md`. Lines 9–12 compile the fixture with `cc -O2 -c "$F/mini_crc.c" -o "$TMPDIR/mini_crc.o"` and `ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"` (`F=$H/tests/design-completion/newcomer-p5/clib`, stage `coord-stage`). Only `mini_crc.h` and the archive were in that work directory at launch. No `.c`, object, or grader was given to a tester. Three work directories were empty.

The 27 regular, non-symlink Markdown chapters in `B` had **0** `{{example:`, `{{source:` or `{{perf:` markers combined. The remaining eight public files under `H/docs` were `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md`. No other Grail documentation was used. Paths in public text did not confer read permission. The public materials themselves contain relevant examples (notably `generics.md:72–80`, `ownership.md:300–314`, `ffi.md:75` in `H/docs`); they were not edited out or augmented. This is a test with those materials, not unaided language discovery.

| SHA-256 manifest | Files | SHA-256 of manifest |
|---|---:|---|
| `audit/input.sha256` | 6 | `15336bc94dbbc795bc801f9e231ce7ab3b1c305d62e8f19449b7944d3d20d0a0` |
| `audit/public.sha256` | 35 | `59cb1d634109b61af8fca2b2102e7c3c44f26e6ee1aa7d91c254b88b2bb001e9` |
| `audit/handoff.sha256` | 6 | `5623fceae614fdde853e52375211047d63944c28a0349741d3a93b1e812dc322` |

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
```

### Direct-child audit

A single concurrent batch of four `borg.spawn_agent` calls followed the baseline. Each was a fresh, direct, non-scout child of the coordinator. Exact launch, list and inspection metadata agreed: `openai/gpt-6.3-astra`, effort `max`, speed `standard` for **each**. No reconfiguration, substitution, additional agent, approval or follow-up. `borg.wait_agent` collected completion events (including team-message delivery); four completed, zero failed or interrupted. No polling of live agents or sleep loops.

| Task | Child session ID | Messages | Tool calls / results | Remote shell submissions | Status |
|---|---|---:|---:|---:|---|
| `http_server` | `01a2c130-637b-7099-bb9b-82e5a5ea5b4f` | 40 | 19 / 19 | 16 | completed |
| `generic_btree` | `01a2c130-6392-7322-8108-af21c9360abf` | 28 | 13 / 13 | 12 | completed |
| `zero_alloc_codec` | `01a2c130-639b-70cc-bf49-40cae0735c47` | 24 | 11 / 11 | 11 | completed |
| `clib_cli` | `01a2c130-63a6-7577-b023-3b21754ecd0a` | 18 | 8 / 8 | 8 | completed |

`borg.list_agents()` was filtered to the four IDs for archival. `borg.inspect_agent(target=<session_id>, include_tools=True, limit=500)` was called for all four. `audit/{launch,list-children,inspect}.json` retain the launch, list and inspection receipts. Inspection snippets can truncate long commands, so I also reviewed the full call payloads from each child's scoped history, using expanded tool records for long results. No other session's work was used. `audit/calls.json`, `result-notes.json`, `<task>.cmd.json`, `transcript.py` and `transcript.log` retain the 51 calls, outcome notes, extracted command bodies, wrapper verification and session checks. Each child has one assignment message. All seven definitions of shell wrappers have the correct host, working directory, pinned binary, dummy audio, PATH, temp triple and per-task cache from first use. All remote work and test paths were task-local. Apart from remote commands, the records show session bookkeeping and peer discovery, not local project operations. There was no steering or exchange between testers. The two HTTP wrapper failures were before dispatch. Ordinary tester builds used their assigned caches, which were allowed. No direct attempt to access nonpublic project sources, history, another tester's files, grader or implementation paths was found. This is not a syscall audit of the remote machine during the blind phase.

### Frozen submissions

`audit/handoff.sha256` was taken before grading. These were **all** regular files in `work`, with no other nested artifacts or links. Verification included a final inventory comparison, not just checks of paths known at handoff.

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
2a4f5e06ac3d22a7b838f9763d023d68750a558eff498edae0979fabec60c2b5  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
6da0dc0b883fc29dcd475603bc07afa4738e060e10f61d818f85532f5a91901d  work/generic_btree/main.grl
2760b79df123fd6ffd137a7468d86df08483d6636bee3836a96ceb2fd98df23a  work/http_server/main.grl
eeee54f05f49db6c89255e65fdc34e9ad5e01378617efa6f2f8c93c27ebe1120  work/zero_alloc_codec/main.grl
```

## 2. Quality and official grader

`python3 audit/quality.py` ran each command in its original `work/<task>` directory with a fresh `TMPDIR=$R/tmp/quality-<task>-<fmt|check|build>` and `GRAIL_CACHE_DIR=$TMPDIR/cache`:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$TMPDIR/program"
```

All formatter streams were empty, all checks printed `ok`, and the only build output was link/completion progress. Exit codes and warning counts are in the opening table. Directory inotify watches on both work and temp parents plus before/after absence checks found **0** events for a submission `target/` or the designated cache path across 12 commands. Build outputs beside the explicit `-o` path in temp are expected. See `audit/quality.json`, `audit/quality.log`, `audit/quality/*.{stdout,stderr,events.json}`. This does not confuse checkout drift or normal cached grader runs with a `--no-cache` failure.

`bash audit/grade.sh` copied each directory into `grading/<task>` and compared the entry byte-for-byte before running the unmodified pinned grader. It set `TMPDIR=$R/tmp/official-<task>` and refreshed `TMP`, `TEMP` and `GRAIL_CACHE_DIR` per task. The explicit `--compiler` avoids the fallback build. The grader itself rebuilds the C library in the copy (`grade-newcomer-p5.mjs:147–151`), never in the submission. Independent CLI probes also used the original staged archive. Grader SHA-256: `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`.

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C"
```

```text
[rc=0] PASS [http_server]: port=35179, 4 routes + graceful exit 0 PASS
[rc=0] PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
[rc=0] PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
[rc=0] PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

Raw receipts: `audit/<task>.grade.{log,rc}`. The grader checks route snippets and exit (lines 110–124), runs trimmed-output tasks in both profiles (131–145, 216–219), and exercises two CLI files plus a missing path (147–170). It is not a complete HTTP parser, B-tree invariant checker, allocation monitor or ABI audit.

## 3. Independent deep-probe receipts

Coordinator-authored drivers live in `probes/<task>` (abbreviated `P` for that task). The original work files stayed frozen. Each `run.sh` is run from `R` using `bash -euo pipefail probes/<task>/run.sh` under the environment in §1. `coord-probe-{http,tree,codec,cli}` are distinct temp stages. For the CLI use a fresh probe directory for the two symlinks. `audit/quality.py` produced the native `tmp/quality-<task>-build/program` binaries used below. Extra build and check controls live in `probes/review` (`V`). A result described as negative is intentional; the diagnostic, not compilation success, is the subject of that control.

### HTTP server — **FAIL** on protocol boundaries

The normal operations passed in both native and release builds. The probe checked flushed piped startup, exact status, byte length, close and EOF; empty/nested/percent/UTF-8/15,000-byte echo data; wrong methods; query removal; five request splits; a 16,384-byte header; refusal of the next larger one; invalid, duplicate and out-of-range lengths; 128 early disconnects; and four waves of 300 echoes with 12 workers under a 96-descriptor limit. Twelve accepted partial requests completed **after** a split, mixed-case, 70,000-byte shutdown POST. The server waited for the final byte, rejected new connections after the acknowledgement, drained all 12 and exited 0. An idle client drained after 3.001 s. See `P/check.py:51–88`, `native.log`, `release.log`.

In each mode `/proc` showed 4 descriptors after warmup, 6 after each wave, 18 with 12 outstanding clients. Peak sampled wave RSS was 11,820 KiB native and 9,456 KiB release. A separate ten-echo-plus-shutdown trace (`P/fd.trace`, `--tool=none --track-fds=yes --trace-syscalls=yes`) ended with **3 open, 3 inherited** and exit 0. That supports the socket cleanup claim, not a proof of bounded heap use. HTTP Memcheck could not start because mandatory dynamic-loader redirection was unavailable (`P/deep.mem`); no heap result is claimed. The initial oversized-header check expected EOF only; a TCP reset with surplus unread input is also a close, so the final harness accepts either for this out-of-range case and verifies health afterward. Original logs are retained. The final protocol deviations at `P/check.py:89–100` caused **rc 1** in each profile, not a server crash (`native.rc`, `release.rc`); the descriptor trace had rc 0.

```text
native LISTEN 44059
resource warm fds 4 RSS_KiB 5176
over-limit closed via reset
resource wave0 fds 6 RSS_KiB 9516
resource wave1 fds 6 RSS_KiB 9656
resource wave2 fds 6 RSS_KiB 9696
resource wave3 fds 6 RSS_KiB 11820
resource held fds 18 RSS_KiB 11820
PASS routes, cut points, sizes, invalid framing, disconnects, 1200 echoes, 12 held drained, refused new, split body
clean exit=0 stderr=empty
native LISTEN 45845
idle drain seconds 3.001
clean exit=0 stderr=empty
native LISTEN 36737
HEAD missing: b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found'
absolute /health: b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found'
chunked shutdown: b''
still serving health; sending ordinary shutdown
clean exit=0 stderr=empty
HTTP/1.1 boundary deviations: ['HEAD includes message body', 'absolute-form /health not routed', 'chunked shutdown not honored']
==1714725== FILE DESCRIPTORS: 3 open (3 inherited) at exit.
```

### Generic B-tree — **PASS**

`work/generic_btree/main.grl:5–6,24–44,48–86,94–125,127–183` implements order 4 / minimum degree 2, natural comparison, lower-median promotion, recursive split propagation, owned replacement, count and borrowed traversal. The stated permutation, five overwrites, 50 numeric lookups, ten string keys, sorted checks and output are real, not a print-only solution. The coordinator copied only the implementation before `fn main` and appended `P/driver.txt` to form `P/exercise.grl`. Native and release both passed recursive 1–3 key occupancy, arity, separator range, uniform leaf depth and total count checks, including during growth. Ascending, descending, permuted and alternating-edge inserts of 8,192 distinct keys each were followed by full permutation overwrites with exact old/new owned strings, misses, count and traversal checks. Also: 2,048 owned UTF-8 string key/value pairs, signed-zero ties, distinct NaN bit patterns, and `u64` extrema. `P/run.log`:

```text
mode=0 keys=8192 depth=12
mode=1 keys=8192 depth=8
mode=2 keys=8192 depth=8
mode=3 keys=8192 depth=11
PASS tree distinct keys, overwrites, depth, range, owned strings, NaNs, signed zero, extrema
```

`P/deep.mem`: zero Memcheck errors. `P/deep.trace`: all six mappings beyond the two startup mappings had matching unmaps. The fixed degree and O(n) borrowed-key vector are allowed. There was no deletion, persistence or concurrency requirement.

### Zero-allocation codec — **PASS**

`work/zero_alloc_codec/main.grl:1–23,26–83,85–121` has the requested enums, checked conversion, big-endian reads/writes, full size guards, 64-byte stack helper and four specific negative checks. `P/driver.txt` replaces only the entry point, retains `verify()` and adds **196,610** frames per build: 65,536 independent integer-derived byte patterns for each kind and two extrema. All lengths of the `u16` field, all 256 discriminants, 253 invalid values with payload checks across nine input lengths, all 256 flag bytes, every short input and undersized output per frame, exact and spare capacity, offset 3, canaries and unchanged output on errors were exercised. `P/run.log`, `effects.txt`, `deep.effects`, `deep.mem`, `*.maps`:

```text
  main::encode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via verify block-via rt_print_seq promises no_alloc
  main::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
PASS codec: 196610 frames, 256 kinds, 256 flags, prefixes and canaries
==1691586== ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
PASS codec: 196610 frames, 256 kinds, 256 flags, prefixes and canaries
control
sys_mmap ( 0x0, 4096, 3, 34, -1, 0 )
sys_mmap ( 0x0, 65536, 3, 34, -1, 0 )
PASS no incremental mappings
```

All original and extended effect rows had `alloc 0`. Under Valgrind syscall tracing, a minimal print-only `$no_alloc` control, the submitted native executable and the stress executable all made the same two startup maps (4,096 and 65,536 bytes), with no incremental mappings or `brk`. This corroborates the compiler proof; a trace cannot rule out every suballocation. The static executables report no intercepted malloc activity even for the allocating tree, so this is not inferred from that misleading counter. A negative allocation control is given below. A first result-filter assumption about indentation/module naming was corrected in the coordinator script, not the source.

### C-library CLI — **PASS**

`work/clib_cli/main.grl:4–15,17–32` matches `mini_crc.h:7–20`, uses byte-exact argument 1, passes the view and a mutable C layout, checks status before reading fields, and reports decimal values. `P/check.py` compares each complete line (including newline) against Python `zlib.crc32`, an independent FNV-1a loop, sum and extrema. Each build passed 25 successes and 10 stderr-only failures: empty, power-of-two boundaries, all bytes, spaces, newline, invalid UTF-8 paths, leading dashes, symlink, extra argument, no path, empty path, missing paths, directory, permission denied, broken link, non-directory parent and an overlong component. `P/run.log` and `P/deep.mem`:

```text
OK b'f16900001' bytes=16900001 sum=4309500255 min=255 max=255 crc=3095733436 fnv=2214728994953481422
EXPECTED - 1 b'error: missing file path (usage: main FILE)'
PASS 25 success + 10 clean errors per mode, 70 executions; peak child KiB 31652
==1667236== FILE DESCRIPTORS: 3 open (3 inherited) at exit.
==1667236== ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
```

The 16,900,001-byte file forces the sum above 2³². All error exits were 1, not signals. Memcheck found zero errors, with only three inherited descriptors at exit. `bash -euo pipefail probes/review/errors.sh` also verified `sizeof=24`, alignment 8 and field offsets 0,8,16,20,21,22 using the supplied header and archive. Real `mini_stats` returned −1 for null out and 0 for an empty valid call. A separate **test double**, not the graded library, forced status −1 on an identical copy of `main.grl`: `error: mini_stats failed (status -1)`, empty stdout, exit 1 (`V/errors.log`). Whole-file buffering is appropriate for the supplied call shape; no claim about out-of-memory behavior or other targets.

## 4. Counted findings and exact reproduction

The scope of **G1** is Grail's own diagnostic. **H1–H5** are failures or missing capabilities in the submitted server, **not** claims that the language cannot implement them. H1–H4 apply ordinary HTTP/1.1 wire semantics to `tasks/http_server/TASK.md:3–9`; the protocol labels below explain those expectations, not extra Grail documentation supplied to the tester. H5 is a robustness finding on the submitted code, not an expectation that it serve beyond a resource ceiling. The ordinary four routes passed. Changing the numerical limits or excluding optional extensions would not fix the diagnostic or restore the pin control.

### G1 · `poor-message` · B-tree accumulator lifetime (coordinator-only)

**Location.** `work/generic_btree/main.grl:76,81`, reproduced by eliding the relationship at **only line 76** in `probes/review/collector.grl`. Instead of `collect<a>(&a self, out: &mut []&a K)`, write `collect(&self, out: &mut []&K)`. The program should be rejected: the two elided input lifetimes need not coincide. The original implementation is valid.

```sh
cd "$R/probes/review"
"$C" check --no-cache collector.grl  # exit 1, 81:33
"$C" check --no-cache push.grl       # exit 1, 5:27
"$C" check --no-cache named.grl      # exit 0, ok
"$C" check --no-cache result.grl     # exit 0, ok
```

Minimal independent case (`push.grl`), with no closure or generic type:

```grl
struct Bag { items: []u64 }
impl Bag {
    fn collect(&self, out: &mut []&u64) {
        for item in &self.items {
            out.push(item);
        }
    }
}
fn main() {
    b := Bag { items: [7] };
    mut out: []&u64 = [];
    b.collect(&mut out);
    assert(out.len() == 1);
}
```

```text
error[E0010]: captured writeback violates invariant lifetime
 --> push.grl:5:27
  |
5 |             out.push(item);
  |                           ^
```

The diagnostic points at the semicolon, does not identify the incompatible input and stored borrow, refers to “captured writeback” without any visible capture, and gives no repair. `named.grl:3` changes only the signature to `fn collect<a>(&a self, out: &mut []&a u64)`. This checks, builds and runs. `$B/ownership.md:235–243,296–314` gives the correct explanation and pattern. Eliding just `in_order`'s receiver/result annotations and local vector type (`result.grl:120–121`) with the named collector **also** builds and prints the expected line. The visitor needs the relationship, not every annotation the tester used. A helpful diagnostic would identify the borrow from `self`, the reference stored in `out`, and the shared lifetime required between them. **One** message issue, not a bug in rejecting the code or a second documentation finding.

### HTTP replay setup

Under the isolated exports in §1, from `R`:

```sh
cd "$R/probes/http_server"
native="$R/tmp/quality-http_server-build/program"
"$C" build --release --no-cache --deny-warnings "$R/work/http_server/main.grl" -o "$PWD/release"
python3 -u check.py "$native" native     # rc 1, H1–H3
python3 -u check.py ./release release     # rc 1, same outcomes
python3 -u expect.py "$native" native   # rc 0 records H4; repeat with ./release release
python3 -u descriptor.py "$native" control
python3 -u descriptor.py "$native" native  # rc 0 verifies H5 reproduction
python3 -u descriptor.py ./release release
```

Each server uses its own advertised loopback port. In the following raw request examples, `\r\n` denotes actual CRLF, and `p` in a host:port is the emitted port. Observations hold for **both** profiles; the duplicate observations are not duplicate counts.

### H1 · `bug` · HEAD response carries forbidden body (coordinator-only)

`work/http_server/main.grl:9–15,37–39`; `P/check.py:92–93`. Send `HEAD /missing HTTP/1.1\r\nHost: localhost\r\n\r\n`. The 404 status and length metadata describe the ordinary response, but the server also transmits nine bytes `not found`. HEAD ends at the header terminator regardless of status (HTTP/1.1 message length, RFC 9112 §6.3). The brief's fallback body is correct for normal methods, not an exception to that wire rule. The sender needs to suppress content for HEAD; the result is not a request-routing failure.

### H2 · `bug` · Absolute-form request target misrouted (coordinator-only)

`work/http_server/main.grl:22–31`; `P/check.py:94–95`. Send `GET http://127.0.0.1:p/health HTTP/1.1\r\nHost: 127.0.0.1:p\r\n\r\n`. This is the same origin and resource as `/health`. Expected `200 OK` / `ok`; actual `404 Not Found` / `not found`. The parser strips a query but compares the entire absolute target against the path. HTTP/1.1 origin servers also accept absolute form (RFC 9112 §3.2.2). This requires path extraction, independent of HEAD serialization.

### H3 · `limitation` · Chunked shutdown not supported (disclosed)

`work/http_server/main.grl:42–58,86`; `P/check.py:96–98`. `POST /shutdown HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n` is a complete, empty chunked request. Line 54 rejects any transfer encoding. The connection closes with **zero** response bytes. A new health check succeeds; an ordinary length-framed POST is needed to shut down. This is absent chunk decoding (RFC 9112 §7.1), not the earlier split-POST error.

### H4 · `limitation` · No 100-continue handshake (disclosed)

`work/http_server/main.grl:47–56,61–71,86–92`; `P/expect.py:45–53`. Send only `POST /shutdown HTTP/1.1\r\nHost: localhost\r\nContent-Length: 4\r\nExpect: 100-continue\r\n\r\n`. A waiting client gets neither an interim response nor a final response; first read returns EOF at 3.001 seconds, and health remains reachable (`P/{native,release}.expect.log`). A control sending `done` after 100 ms without waiting for the interim response gets `bye`. The missing expectation handling (RFC 9110 §10.1.1) is independent of chunk decoding: this request has a valid fixed length.

### H5 · `bug` · Non-shutdown accept failure exits as success (disclosed)

`work/http_server/main.grl:109–115`; `P/descriptor.py:44–53`, `P/descriptor.log`. A controlled resource-limit test applied a seven-descriptor ceiling **only to the new test server** after two health checks. Three partial local requests were opened and closed. Both builds exited **0** with empty stderr before any POST. The unchanged-limit control stayed live and answered health, then required a POST. No assertion about a particular OS errno is needed: `listener.accept(0) ?? break` collapses every failure into the intentional shutdown path. The issue is silent success on an unexpected stop, not refusal to exceed a finite limit or evidence of a stream leak. Distinguish intentional shutdown from an I/O failure and report the latter. See `$B/standard-library.md:111–115,125–130` and `$B/concurrency.md:467–470` on waking accept during shutdown.

## 5. Remaining handoff adjudications — `none`

References below use `B` for the book and `D` for `H/docs`. Relevant line-numbered excerpts are retained in `audit/docs.txt`; the complete 35-file list is `audit/public.sha256`. The stage-specific repro scripts run from `R` via `bash -euo pipefail probes/review/{recheck,diag,extra,errors}.sh` **one script at a time**. Negative checks have their own `.log` files and exit receipts. Scratch inputs came from the retained first attempts or coordinator-only copies. The following observations do not add findings.

### HTTP handoff

1. **Early reply in first implementation — reproduced, resolved.** `tmp/http_server/first-formatted.grl:59–62` routed on the terminator alone. From `probes/http_server`, run `"$C" build --no-cache --deny-warnings "$R/tmp/http_server/first-formatted.grl" -o "$PWD/first"` then `python3 -u check.py ./first early` and `python3 -u check.py "$R/tmp/quality-http_server-build/program" fixed`. With length 4 and the body withheld for 200 ms, `split POST readable before body True` became `False`; both servers returned `bye` and exited 0 (`first.log`, `fixed.log`). Submitted lines 42–59 and 85–92 now drain the bytes. This was application logic, not the socket API or a Grail error. `B/standard-library.md:88–93,100–115`; `D/reference.md:214–220`.
2. **Graceful shutdown and ownership.** Submitted lines 33–36, 97–116 follow `B/concurrency.md:440–470,504–514`, `B/standard-library.md:111–115,125–134,159–183`, `D/reference.md:1353–1362,1405–1415,1429–1441`. The in-flight test and fd trace support the documented `shutdown`/`close` distinction. Removing only the deferred stream close (`V/linear.grl:98`) gives exit 1 `error[E6202]: linear value must be consumed` at 103:1, naming the stream and suggesting `defer`. Unexpected accept failures are separate (H5).
3. **Flushing and bytes.** Lines 9–16 and 108 worked through a pipe without an extra flush; byte lengths and raw echo content matched. `B/host-io.md:26`, `D/reference.md:107`, `B/bytes-and-text.md:38–49,138–148,223–230`, `D/style.md:499–504`. One request per connection is consistent with close. The tested 16 KiB header cap, three-second deadlines (lines 5–7), query handling and non-decoded echo are stated policy choices; no unbounded input or percent-decoding contract was specified. Other wire limitations were not dismissed merely because they were disclosed.

### Generic B-tree handoff

1. **Inference.** `B/generics.md:72–80` states precisely what `Node::empty()` can infer. `V/inference.grl:50` elides the arguments; `"$C" check --no-cache inference.grl` exits 1 with `error[E0021]: cannot infer function type argument` at 50:28 and help to use `Node<K, V>::empty(...)`. The real line passes. Normal, actionable inference rule; no workaround.
2. **Recursive ownership and values.** Lines 13–16,48–73,107–117 use vector indirection, `split_off`, `pop`, `insert`, and `mem::replace` exactly as `B/records-and-vectors.md:41–44,60–69` and `B/ownership.md:215–218` describe. The owned-key/value workload confirmed correct replacement without copying bounds or unsafe code.
3. **Borrowed traversal.** Named collector and indexing as submitted work (`B/ownership.md:296–314`). The tester did not see a compiler error. Removing the extra dereference in comparisons gives `V/direct.grl:180:30`, exit 1 ``error[E0004]: type mismatch: operator `<` cannot be applied directly to `&&string` ``, with help to dereference with `.*`. The separate accumulator diagnostic is counted only in G1.
4. **Ordering.** Lines 24–32 compare generic keys naturally and handle order ties. Distinct signed NaNs overwrite one key and both zeros share one key, as `B/generics.md:240–248` predicts. Both profiles passed, with no `ops::Eq::eq` / `order::less` workaround.
5. **Formatting and comment.** Formatting the retained first source (`V/recheck.sh`, `V/recheck.log`) changed just the long string vector at line 158 into a multiline literal; the subsequent check passed (`B/cheatsheet.md:168`). Comparing that result with the delivery showed only the clarified line-4 comment, `1..3` / `2..4` → `1 to 3` / `2 to 4`. No operational change. `B/methods.md:52` illustrates half-open ranges.

### Codec handoff

1. **Pattern binding.** Shared `&Packet` at lines 26–55 yielded the scalar values used directly in stores. `B/enums-and-errors.md:219–227`, `D/style.md:561–565` explain why. Checked `Kind::from_u8` at line 63 held over all byte values (`B/enums-and-errors.md:43–49`). `B/views.md:114–127`, `D/reference.md:500–501,759–765` support slice reborrows, error guards and derived equality.
2. **Endian support.** `B/bytes-and-text.md:243–253`, `D/reference.md:190–200` match lines 32–52 and 67–80. The independent byte oracle avoids testing paired encode/decode mistakes against each other. No hand-coded shifts or heap helper needed. Accepting trailing bytes and interpreting any nonzero ACK as true were verified, not specified as errors.
3. **Effect flags.** `"$C" check --no-cache --deny-warnings --report effects "$R/work/zero_alloc_codec/main.grl"` succeeds. `panic 1` is a possible trap path, not proof of allocation or an observed panic (`D/reference.md:1117–1125,1153–1154`). `V/conditional.grl:27` inserts a reachable conditional `panic(f"size: {out.len()}")` into `encode`; exit 1 `error[E6221]` names `encode -> rt_fmt_new -> rt_alloc_unzeroed`. The initial unconditional insertion produced an earlier correct unreachable-statement diagnostic at `V/allocation.grl:28`; the conditional isolates allocation. No promise of `$no_panic` was made.

### CLI handoff

The tester alleged no Grail friction. `B/host-io.md:20–37,119–138`, `D/ffi.md:21–26,71–86,227–232,377–389,501–519` and `D/reference.md:999–1006,1554–1560` agree with the code and independent evidence in §3. Linking relative to the source file, pointer/length passing, zero-initialized C storage, status handling, failure context and first-argument selection all worked. The test double and ABI check cover the disclosed unreachable-in-normal-use branch without exposing the implementation to the tester.

### Wrapper-only events

`python3 audit/transcript.py` parsed, but did not dispatch, the exact recorded wrapper inputs on `archlinux`. It reproduced Python `SyntaxWarning` for `\(` (HTTP and codec sequence 8) and `\.` (tree sequence 10, CLI sequence 8). These were non-raw regex strings, not compiler diagnostics. The HTTP sequence-16 plan payload repeated item `01a2c130-b43f-7c0f-818b-fb543ab25288`; the original sequence-17 tool error says `plan update refused (stale revision, unknown or duplicate item id, or content over 500 characters)`. The duplicate is independently detectable; mutating a finished session to replay it would violate the trial. HTTP sequence 32 independently fails Python parsing at line 5 with `SyntaxError: invalid syntax. Is this intended to be part of the string?` before dispatch. No Grail repro applies to these host-language/metadata events. Their successful replacements and final Grail checks are recorded. The coordinator also saw non-raw command-string warnings; these are not Grail findings.

### Publication checks and reading the archive

The evidence tree is separate from the checkout. Exact executed Python drivers for the quality, HTTP and CLI runs were retained under `audit/as-run/` before making type assumptions explicit in replay versions. Reproduction logic and submission hashes did not change. `audit/pyright-final.log` covers the coordinator replay tools, not the Grail compiler. Raw outputs take precedence over prose. A SHA-256 for the report is supplied externally to avoid a self-referential digest. The following handoffs are byte-preserved `final_text` from inspection, checked against the list results. Their claims are testimony; the preceding sections are the coordinator's decision.

## Appendix · Verbatim tester handoffs

### http_server · `01a2c130-637b-7099-bb9b-82e5a5ea5b4f`

Original text SHA-256: `a81b11b8db3c853d003dab357add44df4d7cbdf5f6bacccccddd983b8263673b`

````markdown
## Handoff — http_server

**Implemented and verified successfully.**

Delivered `/home/shulgin/grail/.work/p9-astra-t34/work/http_server/main.grl` (116 lines, 3,745 bytes). It is the only file in the work directory. No commits.

The server binds `127.0.0.1:0`, prints the assigned port, handles connections concurrently, implements all requested routes, and drains in-flight handlers during shutdown. Each stream has a deferred close, and the listener closes after the task scope finishes.

## Verification

All final commands ran remotely on `archlinux` with the prescribed exports and working directory:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/server"
ulimit -n 64
python3 -Bu "$TMPDIR/test_server.py" "$TMPDIR/server"
python3 -Bu "$TMPDIR/test_lifecycle.py" "$TMPDIR/server"
python3 -Bu "$TMPDIR/test_framing.py" "$TMPDIR/server"
```

**Exit status: 0.** No compiler warnings or errors.

Final compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t34/tmp/http_server/server
    Finished /home/shulgin/grail/.work/p9-astra-t34/tmp/http_server/server in 1.26s (1 compiled)
```

| Test | Result |
|---|---|
| Flushed `LISTEN <port>` through piped stdout | Pass |
| Health, echo, shutdown, unknown routes and wrong methods | Pass |
| Exact status, byte content length, connection close and EOF | Pass |
| Empty, UTF-8, nested-path and 12,000-byte echo messages | Pass |
| Fragmented requests and premature disconnects | Pass |
| 128 echo requests with 8 incomplete connections outstanding | Pass |
| New connection refused after shutdown acknowledgement | Pass |
| All 8 outstanding requests completed after shutdown | Pass |
| Idle request timeout and clean process exit | Pass |
| 500 client disconnects under a 64-descriptor limit | Pass |
| 16,384-byte header boundary | Pass |
| Mixed-case Content-Length, 65,537-byte body | Pass |
| Invalid lengths and incomplete shutdown requests | Pass |
| Split 50,000-byte shutdown POST and exit code 0 | Pass |

Full output is retained at `$TMPDIR/final.txt`. The three test scripts and compiled executable are also retained there.

## Friction and findings

### 1. Initial implementation responded before consuming a POST body — **none** (my implementation mistake, resolved)

My first version routed immediately upon finding the end of the headers. A POST whose body arrived separately could therefore receive `bye` prematurely.

Reproduction:

```sh
python3 -Bu "$TMPDIR/test_lifecycle.py" "$TMPDIR/first-server"
```

Observed:

```text
Shutdown response already readable before POST data
POST split, exit 0
```

The final version parses `Content-Length` and consumes the declared body within the request deadline before routing.

Final output:

```text
Waited for POST data
POST split, exit 0
```

Retained evidence: `$TMPDIR/first-formatted.grl`, `$TMPDIR/first-server`, `$TMPDIR/lifecycle-first.txt`, `$TMPDIR/body-test.txt`.

Relevant documentation: `standard-library.md:88–93,100–115`; `reference.md:214–220`.

### 2. Graceful shutdown and handle ownership — **none**

Initially needed to determine whether shutdown required task cancellation, an atomic flag, or a separate acceptor. The public documentation explicitly describes the necessary operation: `listener.shutdown()` wakes `accept` without cancelling handlers, and the listener must subsequently be closed.

The implementation uses a shared listener borrow and moves each accepted stream into its handler.

References:

- `concurrency.md:440–470,504–514`
- `standard-library.md:111–115,125–134,159–183`
- `reference.md:1353–1362,1405–1415,1429–1441`

The documented behavior worked as described.

### 3. Flushing stdout and constructing byte responses — **none**

No explicit flush was necessary. `println` writes directly to stdout, including through a pipe. Responses use byte-vector `write_fmt` for headers and `append` for the raw body, avoiding UTF-8 conversion of echo data.

References: `host-io.md:26`; `reference.md:107`; `bytes-and-text.md:38–49,138–148,223–230`; `style.md:499–504`.

### 4. Tool-wrapper mistakes — **none** (my errors, not Grail)

- One Python command wrapper emitted a `SyntaxWarning` for an invalid `\(` escape in a documentation-search expression. Subsequent search strings used raw literals.
- One session-plan update used a duplicate item UUID and was rejected. I corrected the UUIDs.
- One attempted command submission had conflicting nested Python triple quotes and produced `SyntaxError: invalid syntax. Is this intended to be part of the string?` before remote execution. I replaced it with a remote shell heredoc. It did not modify the source.

**No Grail compiler bug, poor diagnostic, or documentation defect encountered.** Both implementation versions passed the pinned compiler on their first submitted check.

## Limitations

These are implementation choices, not identified Grail limitations:

- One request per connection, as required by `Connection: close`.
- Maximum header size of 16 KiB; three-second total request deadline and three-second write timeout. An idle client can therefore delay shutdown by up to the request deadline.
- Supports Content-Length bodies, not chunked transfer encoding or `Expect: 100-continue`.
- Echo returns raw path bytes after `/echo/`, excluding the query string, without percent decoding.
- Malformed, incomplete, oversized, or timed-out requests close without an HTTP error response.
- An unexpected accept error also ends the accept loop; it is not distinguished from listener shutdown.
- The linear checker and repeated low-descriptor-limit tests passed, but I did not perform independent descriptor instrumentation or heap-leak profiling.

## Boundary disclosure

All project commands, source edits, builds, and tests used the specified remote `borg.exec` environment. No outside source material, compiler internals, other assignments, agents, web access, or git operations were used.

The runtime was also used for Borg session goal/plan bookkeeping and initial peer discovery, beyond merely submitting remote commands. Those were harness metadata operations, not local project computation or file access. No local shell or local filesystem tools were used.
````

### generic_btree · `01a2c130-6392-7322-8108-af21c9360abf`

Original text SHA-256: `f4df49765fad57952b891c0771c1ab3c11c99a5fe403b0889754ea25c92a7def`

````markdown
## Delivered

`/home/shulgin/grail/.work/p9-astra-t34/work/generic_btree/main.grl`

Implemented a standalone order-4 B-tree (minimum degree 2) with the requested generic API, recursive node splitting, value replacement, borrowed lookups and in-order traversal. Comparisons use natural `<` and `==` operators on `K: order::Ord`.

Both required test cases pass. The work directory contains only `main.grl`. No commits made.

## Verification

All commands ran remotely on `archlinux` with the prescribed environment and working-directory prefix.

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | `formatted main.grl` |
| `"$C" fmt --check main.grl` | Exit 0, no output |
| `"$C" check main.grl --deny-warnings --no-cache` | `ok`, exit 0 |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/tree"` | Successful, exit 0 |
| `"$TMPDIR/tree" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr"` | Exit 0 |
| `cmp "$TMPDIR/expected" "$TMPDIR/stdout"` | Identical |
| `test ! -s "$TMPDIR/stderr"` | Passed |

Exact program stdout, including a terminating newline:

```text
OK u64=50 str=10 sorted=true
```

**Additional verification:** The retained scratch program `$TMPDIR/stress.grl` exercises ascending, descending and permuted insertions of 1,024 keys each, checks node occupancy, child counts, uniform leaf depth, overwrites, missing lookups and traversal, and separately tests owned string keys and values and floating-point NaN keys.

```sh
"$C" build "$TMPDIR/stress.grl" --deny-warnings -o "$TMPDIR/stress"
"$TMPDIR/stress"
```

Output:

```text
structure and overwrite checks passed
float checks passed
```

## Friction and findings

**No Grail compiler errors, warnings, runtime failures, documentation defects or suspected compiler bugs encountered.** The initial implementation passed its first type-check and native execution.

| Primary category | Observation |
|---|---|
| none | Generic construction needed explicit type arguments for empty nodes. `$B/generics.md:72–80` explained this before implementation. `Node<K, V>::empty()` worked directly. |
| none | Recursive ownership, moving entries during splits and replacing owned values required attention. `$B/records-and-vectors.md:41–44,60–69` and `$B/ownership.md:215–218` documented the necessary operations accurately. No unsafe code or copying bounds were needed. |
| none | Returning borrowed traversal keys required explicit lifetime annotations, and indexing the resulting vector required understanding the extra reference layer. `$B/ownership.md:296–314` provided the applicable pattern. It worked without modification. |
| none | Generic equality versus floating-point total ordering was a potential edge case. `$B/generics.md:240–248` explains it. The implementation uses natural equality and ordering-equivalence checks; the additional NaN test passed. |
| none | The formatter wrapped the long string-key vector literal. This was expected behavior under `$B/cheatsheet.md:168`. Subsequent formatting checks passed. |
| none | **My own tooling mistake:** one documentation-search submission used a non-raw Python string containing `\.`. The runtime emitted `SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.` The remote search succeeded; subsequent submissions used raw strings. This was not a Grail diagnostic. |
| none | I clarified my initial source comment describing inclusive node-size ranges, replacing `1..3` and `2..4` with `1 to 3` and `2 to 4` to avoid confusion with half-open Grail ranges. No behavioral change. |

## Limitations and retained evidence

- The tree has a fixed minimum degree of 2. Deletion, persistence and concurrent mutation are not implemented or requested.
- Traversal returns a vector of borrowed keys, requiring O(n) auxiliary storage.
- Verification covers the pinned native compiler, not other targets or compilation profiles.

The original pre-format source, compiler logs, stress-test source and binaries, expected output and captured stdout/stderr are retained under `/home/shulgin/grail/.work/p9-astra-t34/tmp/generic_btree`.

No supplied inputs were present in the initially empty work or scratch directories. No project file operations outside the permitted remote trees, forbidden source inspection, collaboration or model changes occurred. Session goal and plan bookkeeping used the orchestration interface; all shell commands, source work, compilation and testing used the prescribed remote execution wrapper.
````

### zero_alloc_codec · `01a2c130-639b-70cc-bf49-40cae0735c47`

Original text SHA-256: `07d80f7aa75c9442bb9bce66699333ed90bb4bfeff5846c58c9911cd708cadf2`

````markdown
## Handoff — zero_alloc_codec

**Complete.** Delivered the standalone, formatted Grail program at:

`/home/shulgin/grail/.work/p9-astra-t34/work/zero_alloc_codec/main.grl`

The work directory contains only `main.grl`. No commits.

### Verification

Both normal and release builds exited **0**, produced exactly 24 bytes of stdout (including the terminating newline), and produced empty stderr:

```text
OK roundtrip=3 errors=4
```

All three round trips verify the encoded bytes against independent big-endian byte literals as well as checking decoded packet equality. All four requested error cases verify their specific variants, including the `BadKind(99)` payload.

| Check | Result |
|---|---|
| Formatter check | Passed |
| Uncached check with warnings denied | `ok` |
| Native build and execution | Passed |
| Release build and execution | Passed |
| Exact stdout comparison | Passed |
| Compiler allocation-effect report | `alloc 0` for all functions |
| Additional boundary tests | `edges OK` |

The additional scratch tests covered all 256 possible one-byte discriminants, every truncated prefix and undersized output length for each packet type, unchanged output on `BufferFull`, exact-fit buffers, maximum integer values, and `Ack(false)`.

### Commands

Executed remotely on `archlinux` with the exact supplied environment prefix and working directory. Verification commands included:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" check main.grl --deny-warnings --report effects > "$TMPDIR/effects.txt"
"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/codec-release"
"$TMPDIR/codec" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr"
"$TMPDIR/codec-release" > "$TMPDIR/stdout-release" 2> "$TMPDIR/stderr-release"
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
cmp "$TMPDIR/expected" "$TMPDIR/stdout-release"
test ! -s "$TMPDIR/stderr"
test ! -s "$TMPDIR/stderr-release"
"$C" build "$TMPDIR/edges.grl" --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
```

Selected actual compiler effect output:

```text
main::encode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_abort promises no_alloc
main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_fail promises no_alloc
main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via verify block-via rt_print_seq promises no_alloc
```

### Friction and candidate findings

**No Grail compiler errors, warnings, bugs, documentation defects, or required language workarounds encountered.** The first implementation passed the pinned compiler's check with warnings denied.

| Primary category | Finding |
|---|---|
| `none` | Initially needed to establish whether matching `&Packet` yielded scalar values or references. `$B/enums-and-errors.md:219–227` and `$H/docs/style.md:561–565` explain this directly. Scalar bindings worked by value. |
| `none` | Needed to establish whether explicit endian shifts were necessary. `$B/bytes-and-text.md:243–253` and `$H/docs/reference.md:190–200` document the slice endian operations. They worked directly under `$no_alloc`. |
| `none` | The effect report marks the codec `panic 1` despite `alloc 0`. This is not a failure of the requested allocation guarantee. `$H/docs/reference.md:1117–1125,1153–1154` distinguishes these effects. No `$no_panic` guarantee is claimed. |
| `none` | My own command-wrapper mistake: one documentation search used a non-raw Python string containing `\(`, generating `SyntaxWarning: "\(" is an invalid escape sequence.` The remote search still succeeded. I used raw command strings afterward. Not a Grail diagnostic or harness defect. |

Other particularly useful references were `$B/enums-and-errors.md:43–49` for checked numeric-enum conversion, `$B/views.md:114–127` for slice comparison and reborrowing, and `$H/docs/reference.md:500–501,759–765` for pattern guards and derived equality.

### Limitations and retained evidence

- The wire sizes are 5 bytes for Ping, 8 for Data, and 6 for Ack. The decoder accepts trailing bytes and interprets a nonzero Ack flag as true; the assignment did not prescribe stricter handling.
- Zero allocation was verified through compiler-enforced `$no_alloc` annotations and computed effect reports, not an external heap profiler.
- The additional tests and evidence remain under `/home/shulgin/grail/.work/p9-astra-t34/tmp/zero_alloc_codec`, including `edges.grl`, `effects.txt`, both binaries, captured stdout/stderr, and the original pre-format source `first.grl`.

**Boundary issues:** None encountered. All command execution, source writes, compilation, and tests used the specified remote environment. No outside sources, collaboration, compiler-internal inspection, or model changes were used.
````

### clib_cli · `01a2c130-63a6-7577-b023-3b21754ecd0a`

Original text SHA-256: `ec29d63f6b5fb37982a55bf5dcc7f747bd3bd8c39d97207e08fa0bd1f2e4ecc2`

````markdown
## Handoff: clib_cli — complete

Delivered **`/home/shulgin/grail/.work/p9-astra-t34/work/clib_cli/main.grl`** (32 lines). The supplied `mini_crc.h` and `libmini_crc.a` are preserved. No commits.

The CLI declares all three C bindings and the exact `MiniStats` layout, reads the first argument as a raw OS path, calls `mini_stats` and `mini_fnv1a64`, and prints the requested unsigned decimal values. Recoverable errors go to stderr with exit status 1.

### Verification

All checks passed with the pinned compiler. Commands below used the required environment prefix and working directory:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/main"
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/main-release"
python3 -I -S -B "$TMPDIR/verify.py" main
python3 -I -S -B "$TMPDIR/verify.py" main-release
```

Compiler results: formatting and checks exited 0, with no warnings or errors. Both native builds linked successfully.

**All 13 automated cases passed on both builds**, independently checking the exact output using Python's CRC32 and a separately calculated FNV-1a. Cases included empty files, arbitrary binary bytes, all 256 byte values, a 1,048,577-byte file, non-UTF-8 filenames, spaces, extra arguments, missing arguments, missing files, empty paths, and directories. A separate permission-denied test passed on the release build.

Actual output for `123456789`:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

Empty file:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

No argument, stderr only, exit 1:

```text
error: missing file path (usage: main FILE)
```

Retained test script, fixtures, binaries and logs under `/home/shulgin/grail/.work/p9-astra-t34/tmp/clib_cli/`, including `verify.py`, `check.log`, `format.log`, `build-release.log`, `verify-release.log`, and `deny.err`.

### Friction and candidate findings

| Category | Finding |
|---|---|
| **none** | No Grail compiler errors, unexpected diagnostics, formatter problems, documentation discrepancies, or source workarounds encountered. The first implementation compiled and passed the tests. |
| **none** | My own command-wrapper mistake: a non-raw Python string containing a search regex produced `SyntaxWarning: "\." is an invalid escape sequence.` The remote documentation search still succeeded. I used raw strings afterward. This was not a Grail issue. |

The most useful documentation was `$B/host-io.md:20–37,119–138` for raw arguments and recoverable file I/O; `$H/docs/ffi.md:21–26,71–86,227–232,377–389,501–519` for archive linking, pointer/length views, C layout and output records; and `$H/docs/reference.md:999–1006,1554–1560` for `.context()` and value-producing unsafe blocks. The FFI documentation even gives a `mini_crc32` declaration at line 75.

### Limitations and boundaries

- The implementation reads the whole file into memory, as appropriate for the supplied one-shot C API. Memory-exhaustion behavior was not tested.
- The `mini_stats` failure branch is handled but was not deliberately triggered: the supplied header states its failure condition is a null output pointer, whereas the implementation passes valid mutable storage.
- Verification was native on the supplied remote environment, not cross-platform.

**No boundary violations encountered.** All shell commands, file operations, builds, and tests used the specified remote execution wrapper. No compiler internals, unauthorized source trees, other assignments, agents, web resources, or git history were consulted.
````
