# Grail · Gate 5 newcomer trial 38

**Verdict: NOT CLEAN** · Independent blind trial · 2026-12-29 UTC (archlinux clock)  
**Commit:** `058c6df8ed21c43fed1f4a117a4e0bc9eee4aa1f`  
**Coordinator:** `/root/phase9-astra-t38` · `01a2c1c6-c779-7a29-86d6-81578661e79e`  
**Execution host:** `archlinux` · peer `192ede2b6597f0d7eee809c74e3b194b`  
**Report:** `/home/shulgin/grail/.work/p9-astra-t38/trial38-report.md`

All four newcomers delivered working programs. **Seven verified findings** prevent a clean result: three documentation problems, a proof limitation, a type-checking bug, and two misleading diagnostics. Four came from the handoffs and three emerged during independent verification. In particular, the compiler accepts a `u64` parameter in a byte-slice assignment that rejects the same type in a fixed byte array. With the index held at zero, increasing only the value from 255 to 256 triggers “index out of bounds.” This is a reduced compiler test, not a crash of a submission.

## 1. Decision and scorecard

All gates are conjunctive. CLEAN requires four official passes, four deep passes, all twelve quality exits zero, no control violations, and no verified friction or additional findings. A working workaround does not erase friction. Test author mistakes, documented scope boundaries not impeding the task, and expected negative controls are not Grail defects. Counts below are by independently reproducible issue, not by tool invocation, profile, or number of symptoms.

| Task | `fmt --check` | `check --no-cache` | `build --no-cache` | Warnings | Official exit | Deep exit | Findings from tester / coordinator |
|---|---:|---:|---:|---:|---:|---:|---:|
| `http_server` | 0 | 0 | 0 | 0 | 0 | 0 | 2 / 1 |
| `generic_btree` | 0 | 0 | 0 | 0 | 0 | 0 | 0 / 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | 0 | 0 | 2 / 2 |
| `clib_cli` | 0 | 0 | 0 | 0 | 0 | 0 | 0 / 0 |
| **Passes** | **4/4** | **4/4** | **4/4** | **0** | **4/4** | **4/4** | **4 / 3** |

| Origin | doc | limitation | bug | poor-message | Total |
|---|---:|---:|---:|---:|---:|
| Tester, independently confirmed | 2 | 1 | 0 | 1 | 4 |
| Coordinator only | 1 | 0 | 1 | 1 | 3 |
| **Total** | **3** | **1** | **1** | **2** | **7** |

**Controls:** 4/4 model locks matched. Zero observed forbidden reads, local trial commands, cross-talk, substitutions, reconfigurations, unauthorized helpers, pin edits, input changes or work-tree contamination. The warning on a **book example** is not a warning on a **submission**. Findings are assigned to the task that exposed them, not attributed to the tester as mistakes.

## 2. Pin, inputs and controls

All paths below are on `archlinux`. Unless prefixed by `$H` or `$B`, artifact paths are relative to `$R`. `D/` in references means `$H/docs/`; `B/` means `$B/`. Lines are 1-based in this exact rendering. Every shell/file/build operation used `borg.exec(..., host="archlinux")`; session orchestration used Borg APIs. The remote shell prefix was equivalent to the following, with a different stage or tester subdirectory chosen **before** the first command. For replay, use a fresh, writable subdirectory, not an original tester scratch path.

```sh
export H=/home/shulgin/grail/.work/gate4-058c6df8e/checkout
export R=/home/shulgin/grail/.work/p9-astra-t38
export C="$H/.work/native/d5dabbf4e3cdaf4acc730d4f/grail" B="$R/_book_rendered"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMPDIR="$R/tmp/${stage:?set a fresh stage name}"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" PYTHONDONTWRITEBYTECODE=1
export GIT_OPTIONAL_LOCKS=0  # coordinator
cd "$R" && mkdir -p "$TMPDIR"
```

Tools recorded: Bun 1.4.5, Python 3.14.10, GCC 16.2.1, Git 2.56.1, Valgrind 3.25.1. No pin build, checkout change, or system temp path was requested. At first inspection the book was present but the advertised empty `work/`, `tasks/`, and `probes/` were absent; the coordinator created them under `$R` before staging. `hostname` was unavailable; `uname -n` and the peer receipt confirmed `archlinux`. A transient peer send failure while saving post-trial records was resolved by saving in smaller chunks on the same host; no agent or test was retried for it.

### 2.1 Static checkout

`audit/pin.py` repeats `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, compiler SHA-256, chapter/marker checks and `sha256sum -c` for both input manifests. It walks the entire checkout including hidden entries and root `.`, without descending through symlinks. `audit/{before,after,close}.lstat` are path-sorted JSON lines with `lstat` device, inode, mode, link count, UID, GID, rdev, size, mtime_ns, ctime_ns and symlink target. Read-sensitive atime is intentionally excluded. Differences use set and record comparisons against the before image, not just entry counts. These are endpoint observations, not a syscall trace.

| UTC snapshot | HEAD | Git status bytes | Entries | Added / changed / removed | Compiler, input and public hashes |
|---|---|---:|---:|---:|---|
| before · 12:30:14 | `058c6df8e…` | 0 | 13,651 | 0 / 0 / 0 | match |
| after · 12:37:15 | `058c6df8e…` | 0 | 13,651 | 0 / 0 / 0 | match |
| close · 12:52:10 | `058c6df8e…` | 0 | 13,651 | 0 / 0 / 0 | match |

- HEAD throughout: `058c6df8ed21c43fed1f4a117a4e0bc9eee4aa1f`.
- Compiler SHA-256 throughout (matches expected): `2bb554a305fe39cb09aa5c2e3fa0ce2ff302698ee06ff405b82cbc3b6d3e82e4`.
- All three sorted fingerprints: `3a19461790e17b13939a1de5e03766a99dfa1b547c281ca17a30ebdad315d4c3`.
- `audit/input.sha256`: `7dfd20f3ae5edae6dffd8ff433111abee79fe1b38dcb66e2920639fe08f57cf1` (6 files).
- `audit/public.sha256`: `f360a2f8027fa224bf5749db53b51f40d010e0728f57f691f37c3a5e98b02314` (35 files).

Full receipts: `audit/{before,after,close}.{log,status,diff.json,lstat}`. All three snapshots had 27 rendered Markdown chapters, **0** unresolved example/source/perf markers and exactly eight additional allowed documents: `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md`, `composition-tables.md`.

### 2.2 Blind staging

The coordinator alone read `$H/tests/design-completion/newcomer-p5/tasks.json` for staging. Each `tasks/<id>/TASK.md` is `# ` plus the title, a blank line and the unaltered brief with a final newline. No hints, internal references or grader criteria were appended. In stage `stage` the coordinator used:

```sh
T="$H/tests/design-completion/newcomer-p5"
cp "$T/clib/mini_crc.h" work/clib_cli/
cc -O2 -c "$T/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
sha256sum tasks/*/TASK.md work/clib_cli/* > audit/input.sha256
```

Only the header and archive accompanied the CLI brief. No C implementation, object or grader was in a tester directory. The archive rebuilt by the official grader later matched the staged archive. Staged input receipts:

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
```

### 2.3 Direct-child transcript audit

One concurrent `borg.batch` of four fresh `spawn_agent` calls; **each** requested and reported `provider=openai`, `model=gpt-6.3-astra`, `effort=max`, `speed=standard`. All four completed. Four blocking `wait_agent` returns yielded the full handoffs (CLI, tree, codec, HTTP); no polling, replacement, steering or retry agent. `list_agents()` was filtered to this coordinator's children after completion. For each session the coordinator called `inspect_agent(target=session_id, include_tools=True, limit=500)` and expanded the same session's `tool_use` events via `query_history` to audit abbreviated tool previews. Launch receipt, final roster and inspection match for all four fields and identities. No configuration calls occurred.

| Task | Session ID | Inspected messages | Tool calls | Remote command batches |
|---|---|---:|---:|---:|
| `http_server` | `01a2c1c7-e310-7c0e-95c6-a15e2d2ff15c` | 42 | 20 | 19 |
| `generic_btree` | `01a2c1c7-e337-7333-b53a-79d87bd8e9e2` | 36 | 17 | 13 |
| `zero_alloc_codec` | `01a2c1c7-e344-79dc-a2c1-6d90a5d475ec` | 40 | 19 | 19 |
| `clib_cli` | `01a2c1c7-e352-77a8-a43e-c8355d855ea5` | 30 | 14 | 11 |
| **Total** | **4 direct** | **148** | **70** | **62** |

Review covered wrapper definitions and every command body, including embedded scripts. All shell calls used the assigned prefix and host; other actions were status/progress or own-session bookkeeping. Each had only its task, work, temp/cache, exact compiler and the public allowlist. No source under compiler, lib, tools, tests, raw book, private design, changelog, unlisted docs, Git history, other tasks or other trials was read by testers. Compiler output containing implementation paths is not a file read by the tester. No tester followed those paths. No cross-task or helper calls were found. This is transcript and filesystem evidence, not an assertion of OS-level sandboxing.

Audit trail: `audit/launch.json`, `audit/roster.json`, `audit/<task>.json`, `audit/<task>.calls.{json,txt}`, `audit/validate.py`, `audit/validate.log`, `audit/records.sha256`. The per-session `final_text` matched the corresponding wait output; the appendix embeds it without editing.

## 3. Submission verification

At handoff the work directories contained only these six files. All hashes and the file set were rechecked after grading and at close:

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
fcd168e225a90b0ab9206ab464a94b834ee7b78c1b206c17143e579e40fd8c0e  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
8f9a086836e3dc593448bc3c9d5ed64cfee05f52a63772f30dac8118250a341a  work/generic_btree/main.grl
9292f716238504f0e3a1275cfb5240eab6d75b24a35f576fd71a58eda08e114f  work/http_server/main.grl
e6c09c93363b8f5df6accd5d9d5b29d772c568e10609db72682984b3dfcc8cbe  work/zero_alloc_codec/main.grl
```

### 3.1 Quality checks

`audit/qa.py quality` executed these commands in `work/<task>`, with `stage=quality-<task>` and a fresh temp directory per task:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$TMPDIR/main"
```

The formatter was silent; each check printed `ok`; build stderr contained normal linking/completion progress only. All 12 exits were 0. No warning suppression. An additional `check main.grl --deny-warnings --no-cache` passed on all four (`probes/cross.log`). Linux inotify watched the work and fresh temp directory during each quality command, including creation, move, modification and deletion events. No `$GRAIL_CACHE_DIR` or `target` events and no such paths afterward; native side products were in the requested temp directory. `audit/quality.jsonl` gives exact command, cwd, temp path, exit and warning list. `audit/quality-<task>-<verb>.{stdout,stderr,events}` are the raw receipts.

### 3.2 Official grader

`audit/qa.py grade` copied each whole handoff to `grading/<task>` and ran the unmodified grader from that copy's cwd, stage `grade-<task>`:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$task" --dir "$R/grading/$task" --compiler "$C"
```

Grader SHA-256: `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. Standard output (all exits 0):

```text
PASS [http_server]: port=35789, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The grader's own commands are cache-enabled; all four used isolated `tmp/grade-<task>/cache` roots. The two stdout tasks intentionally produced `target/` in their **grading copies**. The C grader rebuilt its fixture in `grading/clib_cli/` only, after all sessions finished. Each graded `main.grl` matched its handoff. No grader artifacts in `work/`. See `audit/grade.jsonl` and `audit/grade-<task>-grader.*`. A passing official grade alone does not establish a structurally valid tree, correct packet bytes, zero allocation, simultaneous handling, or clean error streams.

## 4. Independent deep probes

The coordinator wrote the drivers under `probes/`, after all testers finished. Each row has an executable `run.sh`, transcript `run.log`, and numeric `run.rc` under its indicated directory. Execute `bash probes/<dir>/run.sh` from `$R` with §2's prefix and the specified stage (use a new analogous name for a replay). HTTP and CLI use the untouched quality builds; tree and codec drivers copy the implementation verbatim and replace only the entry driver. Negative cases are labeled and are not failed submission checks.

| Directory | Stage | What was enforced | Result |
|---|---|---|---|
| `http` | `deep-http` | Wire framing, simultaneous work, stop-accept vs drain, descriptor pressure, bounded idle exit | PASS · 0 |
| `tree` | `deep-tree` | Independent index model, recursive structure, ownership, comparison ties, order, repeated overwrites | PASS · 0 |
| `codec` | `deep-codec` | Arithmetic wire oracle, guard bytes, short slices, full byte domains, allocation effects and negative control | PASS · 0 |
| `cli` | `deep-cli` | Independent statistics and checksum oracle, OS byte paths, error streams, controlled C failure | PASS · 0 |

### 4.1 HTTP/1.1 server

`probes/http/test.py` requires a flushed, single `LISTEN <port>` line before contact, loopback access, exact HTTP/1.1 status, a single correct decimal length, close header, payload bytes and EOF. It covers health, five echo suffixes including empty, percent-encoded and 32,000-byte cases, query exclusion, seven fallback routes, malformed version, invalid and overflowing lengths, delimiter fragmentation, header exhaustion and a 32,768-byte header followed by 70,001 body bytes. The original draft resets at the boundary; the submitted version passes. Under `RLIMIT_NOFILE=64`, 500 disconnected peers and paired health checks plus 2,000 echoes through a 16-worker pool did not exhaust descriptors. A partial shutdown body did not stop health requests. After `bye`, a new connection was refused **while the server was alive**, and 18 partial headers completed in reverse order. A separate idle peer hit the total time budget. Raw result:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t38/tmp/deep-http/first
    Finished /home/shulgin/grail/.work/p9-astra-t38/tmp/deep-http/first in 2.31s (1 compiled)
first ('127.0.0.1', 39139) rlimit=64
draft ConnectionResetError(104, 'Connection reset by peer')
exit=0 clean stdout/stderr
main ('127.0.0.1', 46659) rlimit=64
PASS exact status/length/body/close/EOF, 5 echoes, 7 misses, bad version, fragmented delimiter, invalid lengths, full header + delayed body and limit
stress PASS 500 disconnects, 500 paired health, 2000 parallel echoes, fd/RSS KiB [(6, 5364), (6, 8128), (6, 8304), (6, 10720), (6, 10892)]
PASS pending shutdown body, health, bye + refused while live, drained 18 partial headers in reverse
exit=0 clean stdout/stderr
main ('127.0.0.1', 38979) rlimit=64
idle EOF in 2.001 seconds
exit=0 clean stdout/stderr
HTTP PASS
```

Six descriptors at all five sampling points support handle cleanup. RSS increased from 5,364 to 10,892 KiB over the finite run; this is neither proof of an enduring leak nor a flat-memory guarantee. All normal exits were clean. Removing the stream close in a scratch copy yielded E6202, see §6.

### 4.2 Generic B-tree

`probes/tree/test.grl` uses handoff lines 1–124 plus `driver.grl`. Three sweeps of 16,384 keys with strides 1, 16,383 and 997 perform 65,536 operations each (196,608 per profile). An independent vector oracle checks old values, length, immediate lookups, all final values, absent keys and full traversal order. The recursive verifier checks one to three keys per nonempty node, key intervals bounded by parent separators, child count and equal leaf depths at selected prefixes and completion. Additional checks include empty traversal, `u64::MAX`, owned string-to-string replacements, prefix and Unicode order, two NaN bit patterns and signed-zero ties. Dev/release outputs matched; heights 13, 9, 10. The original and a smaller 128-key-per-sweep test passed `run --check`. Memcheck reported no errors.

```text
OK u64=50 str=10 sorted=true
size=16384 step=1 height=13
size=16384 step=16383 height=9
size=16384 step=997 height=10
TREE PASS
size=16384 step=1 height=13
size=16384 step=16383 height=9
size=16384 step=997 height=10
TREE PASS
size=128 step=1 height=6
size=128 step=127 height=5
size=128 step=997 height=4
TREE PASS
size=16384 step=1 height=13
size=16384 step=16383 height=9
size=16384 step=997 height=10
TREE PASS
==4135426==     in use at exit: 0 bytes in 0 blocks
==4135426==   total heap usage: 0 allocs, 0 frees, 0 bytes allocated
==4135426== ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
```

### 4.3 Zero-allocation codec

`probes/codec/test.grl` uses handoff lines 1–116 plus `driver.grl`. For each `i` from 0 to 65,535 the oracle forms the four big-endian bytes of `i * 65537` by integer division/remainder, length `65535 - i`, tag modulo 256 and alternating Boolean. All three variants are checked (196,608 packets per native profile). Every shorter encode slice must produce `BufferFull` without changing the array; every shorter proper prefix must yield `TooShort`. Exact and oversized offset slices have prefix/suffix canaries, and exact and padded inputs must decode correctly. All 253 undeclared kinds at nine lengths (2,277 checks) preserve the offending byte; all 256 Ack flag bytes were tested. Dev, release, a smaller checked-interpreter variant and Memcheck passed.

`probes/codec/final.effects` and `test.effects` report computed `alloc 0` and `promises no_alloc` for the submitted chain and probe functions. The compiler rejected the intentionally heap-allocating `negative.grl:1` with E6221, exit 1. This checks enforcement, not merely the presence of an annotation. The separate integer-backed enum panic guard is not an allocation.

```text
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::encode -> [u8]::store_u16_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u16_be (inferred, not declared) [4 callers]
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via roundtrip promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via rt_print_seq block-via rt_print_seq promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via rt_fail block-via rt_print_seq promises no_alloc
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via roundtrip promises no_alloc
  main::sweep: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::exercise: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_abort promises no_alloc
CODEC PASS
CODEC PASS
CODEC PASS
CODEC PASS
==4147018==     in use at exit: 0 bytes in 0 blocks
==4147018==   total heap usage: 0 allocs, 0 frees, 0 bytes allocated
==4147018== ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
error[E6221]: `$no_alloc` function `bad` performs a heap allocation: it calls bad -> rt_new -> rt_alloc_unzeroed
 = this `[]T` vector literal allocates on the heap; declare `x: [N]T = [..]` for a fixed stack array, or keep a constant integer vector read-only
 --> negative.grl:1:35
  |
1 | $no_alloc fn bad() -> []u8 { []u8[1, 2, 3] }
  |                                   ^

negative rc=1
```

### 4.4 C-library CLI

`probes/cli/test.py` compares complete stdout including newline, stderr and status against Python byte statistics, `zlib.crc32`, and an independent 64-bit wrapping FNV-1a loop. The 31 successes cover zero bytes, all octets, embedded NUL data, raw non-UTF-8 and whitespace paths, `-`, a symlink, extra argument, seeded data across length boundaries, and a 17,825,821-byte all-255 file (sum 4,545,584,355, above 32 bits). Eight real errors require exit 1, empty stdout and meaningful stderr. A separate ABI-compatible stub in `probes/cli/negative/` forces a nonzero `mini_stats` result in a **copy**, not in the real fixture. The explicit failure branch behaves correctly. Memcheck found no errors for empty and 1,048,583-byte inputs.

```text
     Linking /home/shulgin/grail/.work/p9-astra-t38/tmp/deep-cli/negative
    Finished /home/shulgin/grail/.work/p9-astra-t38/tmp/deep-cli/negative in 2.04s (1 compiled)
b'empty' b'bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037\n'
b'large' b'bytes=17825821 sum=4545584355 min=255 max=255 crc=1979081392 fnv=12882880654575997650\n'
b'check' b'bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148\n'
exact matches 31
error rc=1 b'error: usage: checksum FILE\n'
error rc=1 b'error: cannot read file: "": not found\n'
error rc=1 b'error: cannot read file: no such file: not found\n'
error rc=1 b'error: cannot read file: raw-none\\xfe: not found\n'
error rc=1 b'error: cannot read file: .: is a directory\n'
error rc=1 b'error: cannot read file: check/x: not a directory\n'
error rc=1 b'error: cannot read file: xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
error rc=1 b'error: cannot read file: check: permission denied\n'
error rc=1 b'error: mini_stats failed\n'
CLI PASS: 31 successes, 8 recoverable errors, 1 stub-only return-status control
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
==4115739==     in use at exit: 0 bytes in 0 blocks
==4115739==   total heap usage: 0 allocs, 0 frees, 0 bytes allocated
==4115739== ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
bytes=1048583 sum=133731533 min=0 max=255 crc=2926347835 fnv=15525308484889512364
==4115754==     in use at exit: 0 bytes in 0 blocks
==4115754==   total heap usage: 0 allocs, 0 frees, 0 bytes allocated
==4115754== ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
```

**Memory evidence:** `probes/{tree/tree,codec/codec,codec/basic,cli/empty,cli/bytes1048583}.vg` cover the specified cases, not every runtime path. Memcheck reports zero tracked heap calls even on the allocating B-tree; its counters cannot establish absence of Grail allocations. The codec conclusion rests on effect checking with a failing positive-allocation control, not that counter. Checked runs cover pure Grail where supported. Also see `B/cleanup-and-boundaries.md:73–76` on runtime exit accounting and `D/reference.md:1589–1594` on checked execution.

## 5. Counted findings and independent reproductions

Each item has one primary category. Reproduction commands use §2's prefix; all excerpt files below remain in `probes/`. The public documents and compiler black-box behavior are the evidence. No compiler implementation path was needed. `probes/friction/{prove,controls,typing,wide,isolate,scope,choose}.sh` preserve the reduction sequence and the corresponding `.log` files preserve command results. The intentional failing checks and trapping programs below are isolated controls, not tester handoffs.

### H2 · `doc` · Which TCP layer should newcomers use?

**Source:** HTTP F2. `B/standard-library.md:77–78` calls `socket` public and `net` “only the runtime's internal/advanced IPv4 transport.” Its API-selection paragraph at 80–86 immediately describes `net` as “the simpler library layer without timeouts.” Lines 263–267 again direct new code to `socket`. A shorter signature can coexist with advanced status, but the choice paragraph presents two defaults without explaining why the simpler one is not recommended. `D/reference.md:1429–1441` lists concrete TCP calls through close but omits the non-consuming shutdown operation. This omission compounds the same navigation issue; **not** a second finding.

```sh
nl -ba "$B/standard-library.md" | sed -n '77,86p;100,115p;121,130p;263,267p'
nl -ba "$H/docs/reference.md" | sed -n '1429,1441p'
nl -ba "$B/concurrency.md" | sed -n '462,471p'
"$C" check --no-cache --deny-warnings "$R/work/http_server/main.grl"
```

**Observed:** `ok`, exit 0. `B/standard-library.md:101,111–115,125–130` and `B/concurrency.md:467–470` do explain `shutdown` and final `close`. `work/http_server/main.grl:89–93,100–115` implements them; the live refusal/drain probe passed. Both transports are usable (`probes/http/api.log`). This is inconsistent guidance, not absence of shutdown. Recommend one default (`socket`), an explicit exception for `net`, and a shutdown entry in the TCP list.

### H3 · `doc` · Scope deadlines described as excluding per-call deadlines

**Source:** HTTP F3. `B/concurrency.md:549–554` says “Deadlines belong to scopes, not to calls” and describes every wait as returning `time::WaitError::TimedOut`. This is too broad even in context: lines 471 and 504–506 discuss short accepts and timed handler reads. `B/standard-library.md:100–107,121–130` explicitly describes a **per-call total write deadline**, relative socket timeouts and `io::Error` results. `D/reference.md:1433–1441,1464–1466` also distinguishes these. This is not a claim that a call can extend an enclosing task deadline.

```sh
nl -ba "$B/concurrency.md" | sed -n '504,506p;528,535p;549,554p'
cat "$R/probes/http/timeout.grl"
"$C" build --no-cache "$R/probes/http/timeout.grl" -o "$TMPDIR/timeout"
timeout 4 "$TMPDIR/timeout"
```

**Observed:** a loopback listener without incoming peers timed out after 40 ms on standalone `accept(40)`. Inside a 60 ms scope a spawned `accept(0)` returned `io::Error::TimedOut`. Both assertions passed, exit 0 (`probes/http/api.log`). The submitted `receive` at lines 9–16 checks remaining time before a read because zero means no per-call limit. Its idle connection expired at 2.001 s. Explain inherited deadlines and per-operation limits together, with the correct API-specific result types. No separate count for the well-documented zero sentinel.

### Z1 · `limitation` · Value range lost across an expression-valued conditional

**Source:** codec finding 1. `probes/friction/early.grl:53` is the first formatted source, verified by comparison; only the `1` and `0` suffixes differ from the final Ack store. Reproduction (`flag.grl:1–8`, also byte-identical to the tester reduction):

```grl
$no_alloc fn put(out: &mut [u8], ok: bool) {
    if out.len() == 0 { return; }
    out[0] = if ok { 1 } else { 0 };
}
fn main() {
    mut buf: [1]u8 = [0];
    put(&mut buf, true);
}
```

```sh
cd "$R/probes/friction"
for f in flag flag8; do
  "$C" check "$f.grl" --report effects:panic:main::put
  "$C" build "$f.grl" --report checks -o "$TMPDIR/$f"
  "$C" check --no-cache "$f-strict.grl"   # adds $no_panic; expect 1 then 0
 done
```

**Observed:** both non-strict checks/builds exit 0. `flag` has one `rt_abort` leaf at line 3; `flag8` using `1u8` and `0u8` has none. Adding `$no_panic` gives E6221 on `flag-strict.grl:3:12`, exit 1 versus `ok`, exit 0. One suffixed arm (`partial.grl`), a typed local (`local-strict.grl`) or a direct literal (`constant.grl`) also clears it. The original/final `effects:panic:main::encode` comparison yields 1/0 sites; decoder unchanged. The effect issue is real even though `$no_panic` was optional. This is **not** proof that a trap executes for values 0 or 1 or that an optimized binary retains that check.

A separate control removes indexing, slices and implicit stores entirely (`choose.grl:1–5`):

```grl
$no_panic fn choose(b: bool) -> u8 {
    v := if b { 1 } else { 0 };
    v.u8()
}
fn main() { assert(choose(true) == 1 && choose(false) == 0); }
```

`"$C" check --no-cache choose.grl` exits 1 with `choose -> rt_int_cast_fail -> rt_abort` at 3:7. `choose8.grl` (`v: u8 = ...; v`) exits 0. Without the promise both values execute correctly (`safe.grl`, exit 0). Thus a conservative range-proof limit remains independent of the byte-slice defect below. Relevant rules: `B/numbers.md:133–136`, `B/control-flow.md:59–65`, `D/reference.md:101,471–475,1153–1154`, `D/contracts-guide.md:31–37`. Neither the language nor the task promises complete range reasoning. The verified newcomer cost was needing a different, explicitly typed spelling to eliminate the check. Carry the union of the two constant ranges through the join.

### Z2 · `poor-message` · Check totals do not identify their scope

**Source:** codec finding 2. Reproduce in `probes/friction`:

```sh
printf 'fn main() {}\n' > "$TMPDIR/empty.grl"
"$C" build --no-cache "$TMPDIR/empty.grl" --report checks -o "$TMPDIR/empty"
"$C" build --no-cache --release "$TMPDIR/empty.grl" --report checks -o "$TMPDIR/empty-release"
```

`empty.grl:1` has no expressions. The actual dev heading still says `checks left in the program's own functions: 72`. `normal-empty.checks:2` names `f_6_scalar_i64_bits` at a compiler-printed `lib/scalar.grl:19:9`; the referenced source was not read. Release reports 118 after optimisation, including host routines. Cached/default and uncached dev agree:

| Dev fixture | Heading | `f_4_main_` | Library-path rows | No-location rows |
|---|---:|---:|---:|---:|
| `flag.grl` | 74 | 2 | 62 | 10 |
| `flag8.grl` | 72 | 0 | 62 | 10 |
| `empty.grl` | 72 | 0 | 62 | 10 |

See `probes/friction/{normal,uncached,release}-*.checks` and `controls.log`. `D/contracts-guide.md:14–18,31–37,162–164` distinguishes whole counts from kernel rows and explains the columns; `D/reference.md:1769` lists the flag. Neither makes the default heading a reliable application count. This is not an arithmetic discrepancy or a dynamic count. Label the scope as all included functions and break out source-module rows. The empty control shows independence from Z1.

### C1 · `doc` · Complete `net` example fails the warning-denying check

**Coordinator only.** During H2 replay the full code block at `B/standard-library.md:277–302` compiled and printed `hello`, but line 278 (`use io;`) was unused. The problem survives regardless of how the surrounding navigation text is worded.

```sh
cd "$R/probes/http"
sed -n '277,302p' "$B/standard-library.md" > "$TMPDIR/net.grl"
"$C" check --no-cache --deny-warnings "$TMPDIR/net.grl"    # exit 1
sed '2d' "$TMPDIR/net.grl" > "$TMPDIR/net-clean.grl"
"$C" check --no-cache --deny-warnings "$TMPDIR/net-clean.grl"  # exit 0
```

```text
warning[W0004]: unused import `io`
 --> net.grl:2:5
  |
2 | use io;
  |     ^^
  |
  = help: remove this unused `use` import

error: aborting due to 1 warning (--deny-warnings)
```

`probes/http/net.grl:2:5`, `net.strict`, `net-clean.log`, `api.log`. Remove the stale import; the compiler's warning itself is correct.

### C2 · `bug` · Mutable byte-slice assignment accepts an incompatible integer type

**Coordinator only.** Reducing the reported index check exposed a distinct acceptance problem with no conditional, suffix inference or effect promise. `B/numbers.md:133–136` says “Nothing converts implicitly”; `B/bindings.md:47–55` explains bare-literal context, not a typed parameter. `D/reference.md:398,461–465,471–475` distinguishes indices and checked conversions. The unsigned index is valid. The *stored parameter* is `u64`.

```grl
fn put(out: &mut [u8], x: u64) {
    if out.len() == 0 { return; }
    out[0] = x;
}
fn main() {
    mut buf: [1]u8 = [0];
    put(&mut buf, 255);
    println(f"first={buf[0]}");
    put(&mut buf, 256);
    println(f"second={buf[0]}");
}
```

```sh
cd "$R/probes/friction"
"$C" check --no-cache narrow.grl        # 0
"$C" run --check narrow.grl            # 134
"$C" run --no-cache narrow.grl         # 134
"$C" run --no-cache --release narrow.grl  # 134
for f in scalar array wider-slice; do "$C" check --no-cache "$f.grl"; done  # each 1
```

All three executions print `first=255` then `error: index out of bounds` at `narrow.grl:3:5`. Same single-byte buffer and index; only the value changed. `scalar.grl:3` binds `v: u8 = x`, `array.grl:1,3` uses `&mut [1]u8`, `wider-slice.grl:1,3` uses `&mut [u16]`; all correctly reject `u64` with E0004. Explicit `x.u8()` in `explicit.grl:3` reports `error: value 256 does not fit in u8`, as expected. No silent truncation was observed. See `wide.log`, `typing.log`, `isolate.log` and the individual `.out` files.

The width problem also masquerades as an index proof failure. E6221 at `flag-strict.grl:3:12` advises `requires 0 < out.len()` or `if 0 < out.len()`. **Both exact suggestions fail** in `req.grl:2` and `positive.grl:3`, still pointing to the same missing length proof. Even guarding both length and `x <= 255` (`bound.grl:2–3`) fails; the otherwise identical explicit `x.u8()` passes (`bound-explicit.grl`). The false index labels and advice are grouped with the byte-store mismatch, not charged as further findings. Reject incompatible nonliteral stores consistently, or explicitly specify any intentional special rule and distinguish width traps from bounds traps. C2 is separate from Z1: `narrow.grl` fails with a typed parameter and no range join; `choose.grl` reproduces Z1 with no slice at all.

### C3 · `poor-message` · Release conversion failure points to unrelated source

**Coordinator only.** Even after switching to the proper explicit conversion, `explicit.grl:3` traps at the expected value but release blames the buffer declaration on line 6. Adding three lines before that declaration moves the reported location to `offset.grl:9` while the cast stays at line 3. Repeating with 257 shows the same mismatch. A scalar-only control rules out the byte-slice issue:

```grl
fn byte(x: u64) -> u8 {
    x.u8()
}
fn main() {
    println("before");
    n := byte(256);
    println(f"{n}");
}
```

```sh
cd "$R/probes/friction"
ulimit -c 0
"$C" build --no-cache cast.grl -o "$TMPDIR/dev-cast"
"$C" build --no-cache --release cast.grl -o "$TMPDIR/release-cast"
"$TMPDIR/dev-cast"        # intentional trap: 134
"$TMPDIR/release-cast"    # intentional trap: 134
```

| Profile | Value diagnostic | Reported location | Actual expression |
|---|---|---|---|
| Dev | `value 256 does not fit in u8` | `cast.grl:2:5` | `x.u8()` |
| Release | Same | `cast.grl:5:5` | `println("before")` |

`probes/friction/isolate.log`, `cast-dev.out`, `cast-release.out`. The call is on line 6; line 5 is neither call nor cast. `D/reference.md:461–465` and `B/numbers.md:29–32` require a checked conversion, so the trap itself is correct. The actionable defect is the false location, not missing optimisation detail or absence of a full backtrace. Preserve cast provenance or point to the actual inlined call.

## 6. Other reported candidates and decisions

All entries here have primary disposition **none** for the newcomer count. H2, H3, Z1 and Z2 are counted above; the remaining entries include resolved false starts and scope questions even when no defect was alleged. The appendix preserves the original classifications.

### HTTP

- **F1 — draft buffer reuse.** `tmp/http_server/first.grl:48–49` used `end` after the complete header. With a full 32 KiB header and outstanding body, the read view has length zero. `probes/http/run.sh` rebuilt it; `test.py:boundary` produced `ConnectionResetError(104, 'Connection reset by peer')`. The identical input on `work/http_server/main.grl:43–55` uses `line_end`, frees already-parsed bytes, and yields a complete 404. Both sources check successfully. The legal slice need not implement the author's intended protocol. `B/standard-library.md:88–93`, `D/reference.md:1434–1435`. This is a fixed application mistake.
- **F4 — sharing and cleanup.** `main.grl:68–73,98–122` borrows listener and flag and moves the stream into its task. `B/concurrency.md:440–447,508–522`, `B/standard-library.md:159–183`, `D/reference.md:866–885`. The live drain and descriptor tests passed. `bash probes/cross.sh` deletes the stream defer only in `probes/cross/unclosed.grl`, producing E6202 at 71:9, exit 1, with a specific cleanup hint. No workaround or missing ownership rule.
- **F5 — Python string escape.** `audit/http_server.calls.json` call 5 and `tmp/http_server/orchestration-note.txt` capture the regex quoting. Re-parsing that orchestration code on the peer with `python3 audit/validate.py` independently emits the recorded invalid `\(` escape warning into the audit log. The remote search worked. Not a Grail diagnostic.
- **Remaining application limits.** Lines 6–16, 18–58, 61–95 impose 32 KiB and two seconds, recognize `Content-Length` but not general transfer codings, compare a literal path minus query and ignore connection-local failures after arranging cleanup. `python3 probes/http/limits.py` showed literal `a%2Fb`, one response on a pipelined connection, and `bye` on a chunked shutdown header before any chunks. This is not a general-purpose HTTP parser. The graded contract in `tasks/http_server/TASK.md:4–10` explicitly closes every response and defines the route/status/body, concurrency, drain and handle requirements; it does not prescribe general request-body decoding, persistence, URI decoding or unlimited request sizes. No claim of full HTTP conformance. The tester labeled these application limits, not missing Grail capability. Neither the finite pressure test nor an absence of aborts proves unbounded endurance.

### Generic B-tree

The first source and handoff compare byte-identically. Reproduce with `"$C" run --check "$R/work/generic_btree/main.grl"` and `bash probes/tree/run.sh`. The handoff's 50/10 key tests and the independent drivers all pass.

| Handoff item | Submission lines | Public evidence and independent decision |
|---|---|---|
| 1 · comparisons | 24–33 | `B/generics.md:235–248`, `D/reference.md:766` explicitly separate IEEE equality from total-order ties. Both the NaN overwrite and zero-sign tie tests passed without manual operator calls. |
| 2 · recursive storage | 12–16, 43–57, 103–114 | `B/records-and-vectors.md:35–45,58–69`, `D/reference.md:182–185`. Moved tails and root promotion preserved separator intervals, occupancy, arity and equal leaf depths through three insertion orders. Fixed minimum degree 2 satisfies the brief; no deletion or persistence requirement. |
| 3 · replacement and borrowed lookup | 35–40, 60–64, 116–118 | `B/ownership.md:215–223,233–243`, `B/enums-and-errors.md:142–149,173–178`. Owned string replacements returned old values and lookups borrowed the new ones. No extra generic copying bound. |
| 4 · callback forwarding | 76–85, 120–122 | `B/closures.md:165–173,221–232` gives the recursive forwarding idiom. Empty traversal produced zero visits; subsequent full traversal matched the oracle without duplicate or missing visits. |
| 5 · string ownership | 157–175 | `B/bytes-and-text.md:26–39,136–141`, `B/cheatsheet.md:129`. The clone preserves the expected-order fixture, not a bound on the tree. Empty, prefix, Unicode and missing keys behaved consistently. |
| 6 · bookkeeping | No Grail line | `audit/generic_btree.calls.json` calls 16–17 and `audit/generic_btree.json` record rejected Borg status `completed`, then accepted `complete`. The final goal and session confirm the correction. Not a compiler command; no reason to mutate another session's goal to repeat an invalid metadata request. |

### Codec

- **3 — defensive discriminant trap.** `main.grl:59–84` checks `Kind::from_u8` first. `"$C" check --no-cache "$R/work/zero_alloc_codec/main.grl" --report effects:panic:main::decode` returns one defensive guard at line 69, precisely the behavior and remedy in `D/reference.md:258–266,1153–1154` and `B/enums-and-errors.md:43–49`. `probes/cross.sh` replaces only the last named arm with `_` in copies. The panic report becomes clean and the extended sweep still passes. The brief requires `$no_alloc`, not `$no_panic`; every undeclared kind was rejected correctly. A documented, deliberate defensive guard is not a failed codec contract.
- **4 — inferred helper effects.** `main.grl:34,42–43,52,68,75`, `B/bytes-and-text.md:243–253`, `B/cheatsheet.md:151`, `D/reference.md:1160–1176`, `B/refinements.md:261–289`. `check --no-cache --deny-warnings --report effects` confirms four inferred endian-helper dependencies and zero allocation for the callers. Informational output, not a warning or missing proof.
- **5 — wire policy.** `tasks/zero_alloc_codec/TASK.md:4–6`, `main.grl:21–25,37–55,69–83`: the model has a length field but no payload, and the brief does not require rejecting trailing bytes or noncanonical flags. The independent oracle verified lengths 5/8/6, canonical 0/1 output, nonzero-as-true input and acceptance of padding. These are explicit choices, not a hidden extra protocol.

### C-library CLI

- **1 — ABI mapping.** `work/clib_cli/mini_crc.h:7–20`, `main.grl:4–15,23–28`; `D/ffi.md:21–26,43–57,71–86,369–407,501–518` and `D/reference.md:1554–1559`. The documented pointer/length lowering and separate mutable C record match the header. Independent checks of all output fields passed against the supplied archive, including high unsigned values. The CRC comes from the record; another `mini_crc32` call is not required.
- **2 — raw path and recoverable errors.** `main.grl:17–19`, `B/host-io.md:20–37,59–66,119–138`, `D/reference.md:987–1006,1665–1673`. Reproduced success on a non-UTF-8 path and clean failures including a missing invalid-byte path, permission denial, directory, empty path and no argument. `fs::read` is the documented solution, not an undocumented workaround.
- **3 — Python regex escape.** `audit/clib_cli.calls.json` call 5. Same AST replay as HTTP F5 independently reproduced the orchestration warning. No Grail failure.
- **4 — whole-file memory, defensive C failure and interpreter scope.** `main.grl:18–28` uses one-shot APIs, hence memory scales with input. `B/host-io.md:65–74` also documents streaming. The real header specifies failure for a null output pointer, which this program does not supply. The negative stub verified the branch without misrepresenting the real fixture. In `probes/cross/`, `"$C" run --check main.grl -- mini_crc.h` exited 98, `outside the checked subset: the file system`, from `main.grl:19`. This is exactly the documented boundary in `D/style.md:444–449` and `D/reference.md:1589–1594`; native tests are the prescribed method. No claim about unlimited file sizes or out-of-memory recovery.

## 7. Closure

**NOT CLEAN.** The functional passes stand. Any one of H2, H3, Z1, Z2, C1, C2 or C3 suffices to prevent certification. The highest-priority follow-up is the byte-store mismatch and its false bounds diagnosis. The release location issue reproduces without byte storage. The other actionable changes are to distinguish conditional range facts and report scope, unify transport and deadline guidance, and make the rendered example warning-clean. No repair was applied to the pinned sources or handoffs during this trial.

```text
2026-12-29T12:52:10.864298+00:00 close
HEAD 058c6df8ed21c43fed1f4a117a4e0bc9eee4aa1f status bytes 0 compiler 2bb554a305fe39cb09aa5c2e3fa0ce2ff302698ee06ff405b82cbc3b6d3e82e4
chapters 27 markers 0 total 35
input 7dfd20f3ae5edae6dffd8ff433111abee79fe1b38dcb66e2920639fe08f57cf1 0
public f360a2f8027fa224bf5749db53b51f40d010e0728f57f691f37c3a5e98b02314 0
lstat 13651 3a19461790e17b13939a1de5e03766a99dfa1b547c281ca17a30ebdad315d4c3 {'added': 0, 'modified': 0, 'removed': 0}
```

The report hash is external to this file to avoid a self-referential digest. Raw evidence and all scratch reproductions remain under `$R`.

## Appendix · Verbatim tester handoffs

Each four-backtick block contains the corresponding completed session's exact Markdown `final_text`. The fence and separator newline are not part of the handoff. The labels and hashes are coordinator metadata. Handoff claims are not substituted for the independent receipts above.

### http_server

Session `01a2c1c7-e310-7c0e-95c6-a15e2d2ff15c` · handoff SHA-256 `38a9a6fc2d77b3e277ed17e6f588a8aef411f5cdfbb2a2683ca86b780a16280d`

````markdown
# Handoff — HTTP/1.1 Server with Graceful Shutdown

**Implemented, formatted, compiled, and runtime-tested successfully.**

Deliverable:

`/home/shulgin/grail/.work/p9-astra-t38/work/http_server/main.grl`

The work directory contains only `main.grl` (123 lines, 4,072 bytes). No supplied inputs were modified.

## 1. Implementation

The standalone Grail server:

- Binds `127.0.0.1:0` and prints `LISTEN <port>` using unbuffered `println`.
- Spawns one green task per accepted connection.
- Reads fragmented HTTP requests and consumes declared `Content-Length` bodies.
- Constructs byte-exact HTTP/1.1 responses with `Content-Length` and `Connection: close`.
- Uses an atomic shutdown flag and `listener.shutdown()` to stop accepting immediately without cancelling existing handlers.
- Uses deferred, consuming `close()` calls for both linear handle types.
- Bounds incomplete requests so an idle connection cannot indefinitely prevent shutdown.

All required routes work:

| Request | Status | Body |
|---|---|---|
| `GET /health` | 200 OK | `ok` |
| `GET /echo/hello` | 200 OK | `hello` |
| `POST /shutdown` | 200 OK | `bye` |
| Other routes | 404 Not Found | `not found` |

The critical shutdown code is:

```grail
if method == b"POST" && path == b"/shutdown" {
    if !stopping.swap(true) {
        listener.shutdown().ignore();
    }
    return reply(&stream, "200 OK", b"bye");
}
```

The accept loop lives inside `task_scope`. Leaving that scope waits for outstanding handlers before the deferred listener close executes.

## 2. Compilation and formatting validation

All project commands and tests ran through `borg.exec` on `archlinux`, with the specified environment prefix and working directory. Only the supplied `$C` compiler was invoked.

The following commands are shown relative to that exact prefix:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
"$C" check main.grl --no-cache --deny-warnings
```

Actual formatter output:

```text
formatted main.grl
```

The subsequent `fmt --check` succeeded silently.

Strict check:

```text
    Checking [18/18] main
    Finished check in 0.14s (17 cached, 1 checked)
ok
```

Native build:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t38/tmp/http_server/server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t38/tmp/http_server/server in 1.36s (9 cached, 9 compiled)
```

Final uncached strict check:

```text
ok
```

**There were no Grail compiler errors, warnings, formatter failures, or linker failures, including on the initial draft.** No warning suppression was used.

## 3. Runtime validation

Test scripts and their complete outputs are saved under:

`/home/shulgin/grail/.work/p9-astra-t38/tmp/http_server/`

### Routing and response framing

```sh
python3 -u "$TMPDIR/wire.py"
```

```text
LISTEN 42247
PASS health, echo bytes (0 to 30000), query, 6 not-found routes; full wire + EOF
PASS shutdown response
exit: 0 remaining stdout: b'' stderr: b''
```

This checked the complete response bytes, including CRLFs, status, content length, connection header, body, and EOF.

### Concurrency and graceful shutdown

```sh
python3 -u "$TMPDIR/drain.py"
```

```text
LISTEN 40757
PASS 120 requests, 24 client workers, 12 partial requests, 0.023 s
PASS new connection refused after bye, process still running
PASS completed all 12 partial requests after shutdown
exit: 0 remaining stdout: b'' stderr: b''
LISTEN 37257
PASS idle stream EOF, bounded shutdown in 2.018 s
exit: 0 remaining stdout: b'' stderr: b''
```

This specifically demonstrates that shutdown did not merely terminate the process or cancel the existing handlers. Twelve incomplete requests completed successfully **after** the shutdown response and refusal of new connections.

### Fragmentation and request bodies

```sh
python3 -u "$TMPDIR/framing.py"
```

```text
LISTEN 45707
PASS split request line and CRLFCRLF
PASS 32768-byte header + delayed 70000-byte body, mixed-case length
PASS partial shutdown body; health until body complete
exit: 0 remaining stdout: b'' stderr: b''
```

### Descriptor cleanup and disconnected clients

```sh
(ulimit -n 64 && python3 -u "$TMPDIR/cleanup.py")
```

```text
LISTEN 33391
PASS 128 EOF + 128 reset peers interleaved with 256 health checks
PASS 512 more health checks
exit: 0 remaining stdout: b'' stderr: b''
```

This exercised 1,025 connections with a descriptor limit of 64, including clients disconnecting prematurely. No descriptor exhaustion, abort, unexpected stderr, or failed health response was observed.

## 4. Friction, failures, workarounds, and findings

### F1 — Initial request-body buffer boundary mistake

**Primary category: none — my implementation mistake, not a Grail defect. Resolved.**

The initial draft reused only the portion of the request buffer following the complete header:

```grail
size := left.min(buf.len() - end);
count := receive(stream, &mut buf[end..end + size], &started);
```

If the header occupied exactly the entire buffer, the resulting read destination had zero capacity despite a remaining request body.

The original draft passed:

```sh
"$C" check main.grl --deny-warnings
```

Actual output ended with:

```text
    Checking [18/18] main
    Finished check in 1.56s (9 cached, 9 checked)
ok
```

I identified the boundary mistake during source review, corrected it, preserved the original draft, and subsequently reproduced the original runtime failure against the corrected implementation.

Exact reproduction commands:

```sh
"$C" build "$TMPDIR/first.grl" --deny-warnings -o "$TMPDIR/before"
python3 -u "$TMPDIR/boundary.py"
```

Actual compiler output:

```text
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t38/tmp/http_server/before (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t38/tmp/http_server/before in 0.18s (17 cached, 1 compiled)
```

Actual runtime comparison:

```text
before header bytes: 32768 recv: [Errno 104] Connection reset by peer
server header bytes: 32768 recv: b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found'
```

Correction, now at `main.grl:48–49`:

```grail
size := left.min(buf.len() - line_end);
count := receive(stream, &mut buf[line_end..line_end + size], &started);
```

Only the request line must be preserved. The already-parsed header bytes can safely be reused for body reads.

Public documentation:

- `$B/standard-library.md:88–93` — mutable byte slices and read counts.
- `$H/docs/reference.md:1433–1435` — socket read signature and EOF semantics.

The original expression was legal and type-correct; the compiler had no reason to infer my intended HTTP buffering invariant.

Evidence: `first.grl`, `first.check`, `before.build`, `boundary.py`, `boundary.log`.

### F2 — Networking API selection and documentation placement

**Primary category: doc — minor navigation inconsistency. Resolved without a compiler workaround.**

The standard-library chapter describes `net` as the runtime-internal/advanced transport at lines 77–78, then calls it the simpler library layer at line 82. The advanced transport section at lines 263–267 again directs new TCP code to `socket`.

The language reference's concrete TCP signature list at `$H/docs/reference.md:1429–1441` does not include `listener.shutdown()`, although this operation is particularly important for this assignment.

Relevant inspection command:

```sh
nl -ba "$B/standard-library.md" | sed -n '76,92p;262,277p'
```

The rendered book nevertheless provides the necessary answer explicitly:

- `$B/standard-library.md:80–86` identifies `socket::Listener` for graceful shutdown.
- `$B/standard-library.md:111–115,122–130` documents shutdown, wake-up, and the final close obligation.
- `$B/concurrency.md:462–471` documents shutting down through a shared listener borrow.

Working source:

```grail
listener := socket::bind(&addr, 0, false)?;
defer listener.close().ignore();
```

```grail
listener.shutdown().ignore();
```

Validation command:

```sh
"$C" check main.grl --no-cache --deny-warnings
```

Output: `ok`.

I did not attempt the alternative `net` API, and encountered no failed compilation here. The issue is discoverability rather than missing functionality.

### F3 — Scope deadlines versus socket timeouts

**Primary category: doc — potentially misleading general wording. Resolved.**

`$B/concurrency.md:549–554` says deadlines belong to scopes, not calls. The socket-specific documentation separately exposes relative per-call read timeouts and `write_all_timeout`.

Inspection:

```sh
nl -ba "$B/concurrency.md" | sed -n '546,558p'
```

The socket-specific references clarified the distinction:

- `$B/standard-library.md:100–107,121–130`
- `$H/docs/reference.md:1434–1441,1464–1466`
- `$B/standard-library.md:240–255` for monotonic elapsed time.

A further important detail is that a socket timeout of zero means **infinite wait**, not immediate expiry. I therefore explicitly check the remaining read budget:

```grail
elapsed := started.elapsed_ms();
if elapsed >= REQUEST_MS {
    return 0;
}
stream.read(buf, REQUEST_MS - elapsed) ?? 0
```

This also prevents a client from continually renewing the whole timeout by sending individual bytes.

Validation:

```sh
"$C" check main.grl --no-cache --deny-warnings
python3 -u "$TMPDIR/drain.py"
```

Compiler output: `ok`.

Relevant runtime output:

```text
PASS idle stream EOF, bounded shutdown in 2.018 s
```

No compiler workaround was required.

### F4 — Linear ownership and scoped captures

**Primary category: none — necessary language constraints, adequately documented.**

The principal Grail-specific design question was how to share the listener and shutdown state while transferring ownership of each linear stream.

The documented solution worked directly:

```grail
task_scope([&listener, &stopping] |scope| -> io::Error!() {
```

```grail
scope.spawn([move stream, &listener, &stopping] || {
    handle(stream, &listener, &stopping);
});
```

```grail
defer stream.close().ignore();
```

Public documentation:

- `$B/concurrency.md:440–447,508–522` — scope joins and shared captures.
- `$B/standard-library.md:159–183` — linear stream cleanup with `defer`.
- `$H/docs/reference.md:866–885,1353–1362` — linear consumption and task ownership.

Validation:

```sh
"$C" check main.grl --deny-warnings
(ulimit -n 64 && python3 -u "$TMPDIR/cleanup.py")
```

Compiler output: `ok`.

The cleanup test passed as recorded above. There was no borrow-checker error, linearity diagnostic, or need for unsafe code, FFI, detached threads, raw descriptor access, or a polling shutdown workaround.

### F5 — Python orchestration warning

**Primary category: none — my orchestration quoting mistake, unrelated to Grail. Resolved.**

One documentation-search invocation used a normal Python orchestration string containing shell regex escapes such as `find\(`.

The warning was:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote documentation search itself succeeded. I used raw Python command strings subsequently.

The exact original orchestration call and warning are preserved in:

`$TMPDIR/orchestration-note.txt`

There is no relevant Grail compiler output or Grail documentation reference for this warning; it originated in the orchestration runtime, not the Grail source, compiler, or standard library.

## 5. Remaining concerns and explicit limits

**Primary category: limitation — application scope, not an observed Grail failure.**

- The implementation limits the HTTP header section to 32 KiB and gives each request a two-second total read budget. These are deliberate resource bounds; the assignment did not prescribe limits.
- It handles `Content-Length` request bodies, not general chunked request decoding, persistent HTTP connections, or full HTTP grammar validation. The required responses deliberately use `Connection: close`.
- Echo returns the literal path suffix, excluding the query string, without URL percent-decoding. Empty echo suffixes produce a zero-length successful response.
- Connection-local read/write and socket-close failures are intentionally discarded after cleanup. Unexpected listener acceptance errors propagate from `main`; shutdown-induced errors are treated as normal.
- The descriptor-limit test is strong practical evidence of cleanup, not a formal heap-leak proof or an indefinite endurance test.

Relevant source:

```grail
const HEADER_LIMIT: u64 = 32 * 1024;
const REQUEST_MS: u64 = 2000;
```

```grail
stream.write_all_timeout(&response, REQUEST_MS).ignore();
```

Relevant validation commands:

```sh
"$C" check main.grl --no-cache --deny-warnings
python3 -u "$TMPDIR/wire.py"
python3 -u "$TMPDIR/framing.py"
python3 -u "$TMPDIR/drain.py"
(ulimit -n 64 && python3 -u "$TMPDIR/cleanup.py")
```

Compiler output: `ok`. Runtime results are recorded in section 3.

Public references: `$B/standard-library.md:88–115,121–134`, `$B/concurrency.md:504–506`, `$B/cheatsheet.md:170`, and `$H/docs/reference.md:877–885`.

I found no remaining failure against the stated assignment, no Grail compiler bug, and no poor Grail diagnostic to report.

## 6. Supporting artifacts

All supporting files are under the designated remote scratch directory:

`/home/shulgin/grail/.work/p9-astra-t38/tmp/http_server/`

| File | Purpose |
|---|---|
| `server` | Verified native binary |
| `fmt.log`, `check.log`, `build.log`, `final.check` | Formatting, checking, compilation evidence |
| `wire.py`, `wire.log` | HTTP response and route validation |
| `drain.py`, `drain.log` | Concurrent handling and graceful shutdown |
| `framing.py`, `framing.log` | Fragmentation and body handling |
| `cleanup.py`, `cleanup.log` | Descriptor-limit and disconnected-client testing |
| `first.grl`, `first.check` | Original draft and successful initial check |
| `before`, `before.build` | Original draft executable and build evidence |
| `boundary.py`, `boundary.log` | Reproduction and correction of the buffer-boundary mistake |
| `orchestration-note.txt` | Exact Python orchestration warning and originating call |

**Final status: complete.** The delivered `main.grl` is formatted, passes an uncached warnings-as-errors check, builds with the designated compiler, and passes the recorded native loopback tests.
````

### generic_btree

Session `01a2c1c7-e337-7333-b53a-79d87bd8e9e2` · handoff SHA-256 `a55c555637cbf9049ca26b2547fd4d2c824817148f3c4234cb36e55efcacfe8a`

````markdown
## Deliverable

Completed and verified:

`/home/shulgin/grail/.work/p9-astra-t38/work/generic_btree/main.grl`

The work directory contains only `main.grl` (177 lines, 5,057 bytes). All scratch sources, binaries, compiler logs and test outputs are in the assigned temporary directory. No supplied inputs were modified.

The program implements a genuine generic, order-four B-tree with minimum degree two, not a wrapper around a library map.

- `BTree<K: order::Ord, V>` with `new`, `len`, `insert`, `get` and `in_order`.
- Recursive nodes owning vectors of entries and children.
- Bottom-up node splitting, median promotion and root growth.
- Replacement returning the previous owned value without increasing the tree length.
- Borrowed lookup results and callback-based in-order traversal.
- Natural generic `<` and `==` comparisons, without explicit comparison-interface calls or additional `Copy`/`Clone` bounds.

Both requested instantiations and their assertions are implemented directly in `main()`.

## Validation

**All validation passed.** The development executable, release executable and checked interpreter each exited 0, produced empty stderr and matched the expected stdout byte-for-byte, including its terminating newline:

```text
OK u64=50 str=10 sorted=true
```

The following commands were run on `archlinux` using the prescribed environment, working directory and compiler. Output redirections to the supporting logs are omitted here for readability.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl -o "$TMPDIR/main" --deny-warnings
"$TMPDIR/main"
"$C" run main.grl --check
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/release"
"$TMPDIR/release"
```

| Validation | Result |
|---|---|
| First complete source check | Passed, `ok` |
| Formatter | Passed; source was already byte-identical to formatter output |
| Formatter check | Passed, no output |
| Warning-denying check | Passed, `ok` |
| Uncached warning-denying check | Passed, `ok` |
| Development build and execution | Passed |
| Checked interpreter execution | Passed |
| Release build and execution | Passed |
| Exact stdout comparison | All three executions matched, 29 bytes each |
| Runtime stderr | Empty for all three executions |

Public references: `$H/docs/reference.md:1769–1773`, `$H/docs/style.md:14–26`, and `$B/cheatsheet.md:168`.

### Additional structural stress test

I saved a separate program containing the same tree implementation with a larger test driver in `$TMPDIR/stress.grl`. It checks:

- Empty-tree traversal and lookup.
- 4,096 distinct keys inserted in ascending, descending and modular-permutation orders.
- Node occupancy between one and three entries.
- Internal child count equal to entry count plus one.
- Equal leaf depths.
- Overwriting every key, checking the old value and unchanged final cardinality.
- Complete sorted traversal and corresponding values.
- Floating-point keys with two different NaN payloads.

Commands:

```sh
"$C" build "$TMPDIR/stress.grl" -o "$TMPDIR/stress" --deny-warnings
"$TMPDIR/stress"
```

Actual output:

```text
size=4096 step=1 height=11
size=4096 step=4095 height=8
size=4096 step=37 height=7
stress OK
```

Exit status: 0.

## Friction and findings

**No Grail compiler errors, warnings, rejected source attempts, formatting failures, runtime failures, misleading diagnostics or blocking documentation gaps occurred.** The first complete implementation passed the checker and executed successfully. I did not need to revise it after compilation.

The following were the noteworthy newcomer decisions and potential friction points, including resolved ones.

### 1. Generic comparison semantics — `none`

The requested natural comparisons worked directly under `K: order::Ord`. I also accounted for the documented distinction between total-order equality and IEEE floating-point equality.

Relevant source, `main.grl:24–33`:

```grl
fn position(&self, key: &K) -> (u64, bool) {
    for i, entry in &self.entries {
        if entry.key < key {
            continue;
        }
        // Ord can tie even when == is false (two NaNs).
        return (i, entry.key == key || !(key < entry.key));
    }
    (self.entries.len(), false)
}
```

Commands:

```sh
"$C" check main.grl --deny-warnings
"$C" build "$TMPDIR/stress.grl" -o "$TMPDIR/stress" --deny-warnings
"$TMPDIR/stress"
```

Actual checker result:

```text
ok
```

The additional NaN overwrite and lookup assertions passed, resulting in `stress OK`.

References: `$B/generics.md:235–248`, `$H/docs/reference.md:766`.

**Why `none`:** The behavior is explicitly documented. The additional comparison handles total-order ties and is not a workaround for missing generic operators.

### 2. Recursive generic storage and splitting — `none`

The documentation explicitly resolved the question of whether recursive child storage requires individual boxes.

Relevant source, `main.grl:12–16`:

```grl
struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}
```

The split operation moves the tail vectors rather than cloning entries:

```grl
right.entries = left.entries.split_off(DEGREE);
if !left.children.is_empty() {
    right.children = left.children.split_off(DEGREE);
}
median := left.entries.pop().expect("overflowing child has a median");
```

Commands:

```sh
"$C" check main.grl --deny-warnings --no-cache
"$C" run main.grl --check
```

Actual output:

```text
ok
```

```text
OK u64=50 str=10 sorted=true
```

References: `$B/records-and-vectors.md:35–45,58–69`, `$B/generics.md:72–80`, `$H/docs/reference.md:182–185`.

**Why `none`:** Recursive vector ownership, explicit generic constructor arguments and moving vector tails all worked as documented.

### 3. Affine generic replacement and borrowed lookup — `none`

I used `mem::replace` to return an old value without requiring `V: Copy`, and relied on receiver-lifetime elision for lookup.

Relevant source, `main.grl:35–40,60–64`:

```grl
if found {
    return Some(&self.entries[i].value);
}
self.children.get(i)?.get(key)
```

```grl
if found {
    return Some(mem::replace(&mut self.entries[i].value, value));
}
```

Commands:

```sh
"$C" check main.grl --deny-warnings
"$C" run main.grl --check
```

Actual output:

```text
ok
```

```text
OK u64=50 str=10 sorted=true
```

References: `$B/ownership.md:215–223,233–243`, `$B/enums-and-errors.md:142–149,173–178,347–353`, `$B/generics.md:100–109`.

**Why `none`:** No borrow-checker workaround, cloning of stored values, explicit lifetime annotation or unsafe operation was required.

### 4. Recursive mutable traversal callback — `none`

I selected the documented borrowed callback approach so traversal does not need to allocate a result vector or clone keys.

Relevant source, `main.grl:76–85,120–122`:

```grl
fn in_order(&self, mut visit: FnMut(&K, &V)) {
    self.root.walk(&mut visit);
}
```

```grl
fn walk(&self, visit: &mut FnMut(&K, &V)) {
    for i, entry in &self.entries {
        if !self.children.is_empty() {
            self.children[i].walk(visit);
        }
        visit(&entry.key, &entry.value);
    }
    if Some(last) := self.children.last() {
        last.walk(visit);
    }
}
```

Commands:

```sh
"$C" build main.grl -o "$TMPDIR/main" --deny-warnings
"$TMPDIR/main"
```

Actual execution output:

```text
OK u64=50 str=10 sorted=true
```

References: `$B/closures.md:165–173,221–232`, `$H/docs/reference.md:745–749`.

**Why `none`:** The book specifically explains forwarding a mutable callback through recursive tree traversal, and that form worked unchanged.

### 5. String key ownership and comparison — `none`

Owned test keys were cloned from the independent expected-order vector because insertion consumes its key. This is a property of the test fixture, not a generic tree `Clone` requirement.

Relevant source, `main.grl:158–168`:

```grl
for i in [6, 3, 0, 9, 5, 2, 8, 4, 7, 1] {
    old := names.insert(words[i].clone(), i);
    assert(old.is_none());
}
```

```grl
assert(names.get("cow").is_none());
```

Command:

```sh
"$C" run main.grl --check
```

Actual output:

```text
OK u64=50 str=10 sorted=true
```

References: `$B/bytes-and-text.md:26–39,136–141`, `$B/cheatsheet.md:129`.

**Why `none`:** Both borrowed string lookups and owned string keys behaved as documented. No conversion workaround was necessary.

### 6. Non-Grail bookkeeping error — `none`

For completeness, one orchestration bookkeeping call failed after all program validation was finished:

```python
borg.update_goal(status='completed')
```

Actual response:

```text
borg_sdk.BorgError: status must be active, paused, complete, blocked, or cleared
```

Corrected with:

```python
borg.update_goal(status='complete')
```

This succeeded. It was an incorrect status spelling on my part, unrelated to Grail, the remote compiler, source or documentation. No Grail source or Grail documentation reference applies.

## Supporting evidence

All supporting files are under:

`/home/shulgin/grail/.work/p9-astra-t38/tmp/generic_btree/`

| File | Contents |
|---|---|
| `first.grl` | Original complete implementation, byte-identical to delivered source |
| `first.check` | First compiler check output |
| `fmt.log`, `fmt-check.log` | Formatter and formatter-check output |
| `main.check`, `uncached.check` | Warning-denying check outputs |
| `main.build`, `release.build` | Native build logs |
| `expected` | Exact expected stdout |
| `main.stdout`, `main.stderr` | Development execution |
| `checked.stdout`, `checked.stderr` | Checked-interpreter execution |
| `release.stdout`, `release.stderr` | Release execution |
| `stress.grl` | Complete additional structural test program |
| `stress.build`, `stress.log` | Stress-test build and execution outputs |

**Remaining concerns:** None identified for the requested functionality. The implementation uses a fixed minimum degree of two, as permitted by the brief. Deletion and persistence are outside the assignment. The additional stress tests provide structural coverage, not a formal correctness proof.
````

### zero_alloc_codec

Session `01a2c1c7-e344-79dc-a2c1-6d90a5d475ec` · handoff SHA-256 `01807475e3359f01b0518d68021717496d701494098badb0b99bbfd0deb181ba`

````markdown
## Handoff — Zero-Alloc Binary Packet Codec

**Completed successfully.** The deliverable is:

`/home/shulgin/grail/.work/p9-astra-t38/work/zero_alloc_codec/main.grl`

It is the only file in the work directory. All experiments, compiler reports, logs and binaries are in:

`/home/shulgin/grail/.work/p9-astra-t38/tmp/zero_alloc_codec/`

No supplied inputs or documentation were modified.

### Implementation

The standalone program implements the requested `Kind`, `Packet`, and `CodecErr` enums, checked `Kind::from_u8` conversion, and both requested `$no_alloc` function signatures.

| Packet | Wire format | Size |
|---|---|---:|
| Ping | `01` + big-endian `u32` | 5 bytes |
| Data | `02` + big-endian `u32` + big-endian `u16` + `u8` | 8 bytes |
| Ack | `03` + big-endian `u32` + boolean byte | 6 bytes |

Every encoding checks available capacity before writing. Decoding validates the kind before the remaining frame length, so a single byte containing `99` correctly produces `BadKind(99)` rather than `TooShort`.

The `$no_alloc` verification helper uses one stack `[64]u8` buffer. Each round-trip independently checks the returned length, exact expected wire bytes, and decoded packet equality. All four requested error cases check the complete error value, including the `BadKind` payload.

### Validation

Both development and release executables exited **0**, produced exactly 24 bytes of stdout, and produced zero bytes of stderr.

```text
OK roundtrip=3 errors=4
```

All commands below were run remotely on `archlinux` using the required environment prefix and working directory. `$C`, `$TMPDIR`, `$B`, and `$H` retain their supplied meanings.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --deny-warnings --no-cache
"$C" check main.grl --deny-warnings --no-cache --report effects
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/dev"
"$C" build main.grl --deny-warnings --no-cache --release -o "$TMPDIR/release"
```

The formatter check was silent. The uncached check printed:

```text
ok
```

The final cached check printed:

```text
    Checking [7/7] main
    Finished check in 0.03s (6 cached, 1 checked)
ok
```

Exact-output verification:

```sh
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
for f in dev release; do
  "$TMPDIR/$f" > "$TMPDIR/$f.out" 2> "$TMPDIR/$f.err"
  cmp "$TMPDIR/expected" "$TMPDIR/$f.out"
  test ! -s "$TMPDIR/$f.err"
done
```

Both comparisons passed.

The final compiler effect report includes:

```text
main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
main::expect_error: template promises no_alloc
main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via roundtrip promises no_alloc
main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via rt_print_seq block-via rt_print_seq promises no_alloc
```

Thus the compiler verifies the allocation restriction through the codec, verification helpers and entry point. The separate panic-property observation is explained below.

**Additional validation:** I built a scratch-only extension of the final source testing every shorter input and output length for each packet type, unchanged output on insufficient capacity, exact-size output, successful decoding with trailing bytes, all 253 undeclared kind values, maximum-width Data fields, zero-valued Ping, false Ack, and a nonzero Ack byte other than one.

```sh
"$C" build "$TMPDIR/edges.grl" --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
```

Actual output:

```text
boundary checks passed
```

The extended harness is not part of the deliverable.

---

## Complete friction and findings

There were **no failed compiler invocations, compiler errors, compiler warnings, formatter failures, unsuccessful builds, runtime assertion failures, or incorrect-output runs**. The first implementation formatted, checked and executed successfully. I encountered the following issues or observations while investigating its effect reports.

### 1. Unsuffixed conditional byte values retained an unexpected runtime check

**Primary category: limitation — resolved.**

The original encoder contained:

```grl
out[5] = if ok { 1 } else { 0 };
```

This was accepted and executed correctly, but the effect report attributed a possible panic to this assignment despite the preceding length check.

Commands on the original version:

```sh
"$C" check main.grl --deny-warnings --no-cache --report effects
"$C" check main.grl --report effects:panic:main::encode
```

Actual output:

```text
offending call paths for $no_panic from main::encode (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::encode -> rt_abort
     at: main.grl:53
```

I isolated it to the following complete minimal reproduction, saved as `$TMPDIR/flag.grl`:

```grl
$no_alloc fn put(out: &mut [u8], ok: bool) {
    if out.len() == 0 { return; }
    out[0] = if ok { 1 } else { 0 };
}
fn main() {
    mut buf: [1]u8 = [0];
    put(&mut buf, true);
}
```

Comparison commands:

```sh
sed 's/{ 1 } else { 0 }/{ 1u8 } else { 0u8 }/' \
  "$TMPDIR/flag.grl" > "$TMPDIR/flag8.grl"

for f in flag flag8; do
  "$C" check "$TMPDIR/$f.grl" --report effects:panic:main::put
  "$C" build "$TMPDIR/$f.grl" --report checks -o "$TMPDIR/$f"
done
```

Actual panic reports, respectively:

```text
offending call paths for $no_panic from main::put (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::put -> rt_abort
     at: /home/shulgin/grail/.work/p9-astra-t38/tmp/zero_alloc_codec/flag.grl:3
```

```text
offending call paths for $no_panic from main::put (0 leaves, 0 sites)
  clean (no offending call paths)
```

The first build's check report also identified the assignment as an `index` check:

```text
  f_4_main_put	/home/shulgin/grail/.work/p9-astra-t38/tmp/zero_alloc_codec/flag.grl:3:5	index
  f_4_main_main	/home/shulgin/grail/.work/p9-astra-t38/tmp/zero_alloc_codec/flag.grl:3:5	index
```

Neither application check appeared with the suffixed literals.

**Resolution:** the final encoder at line 53 uses:

```grl
out[5] = if ok { 1u8 } else { 0u8 };
```

Final confirmation:

```sh
"$C" check main.grl --report effects:panic:main::encode
```

```text
offending call paths for $no_panic from main::encode (0 leaves, 0 sites)
  clean (no offending call paths)
```

**Documentation:**

- `$H/docs/reference.md:101` — unsuffixed integer literals default to `u64` and adopt narrower integer contexts where appropriate.
- `$B/numbers.md:133–136` — explicit suffixes and contextual integer types.
- `$B/control-flow.md:59–65` — expression-valued conditional arm typing.
- `$H/docs/contracts-guide.md:31–37` — remaining checks and reporting.

The documentation explains literal typing but does not explain why changing only these two suffixes affects the retained check. I classify this as an observed proof/check-elimination limitation, not a confirmed incorrect-code bug. I did not establish the compiler-internal cause.

**Evidence:** `$TMPDIR/first.grl`, `first-formatted.grl`, `effects.log`, `encode-panic.log`, `widths.grl`, `widths-effects.log`, `flag.grl`, `flag8.grl`, `flag.log`, `flag8.log`, `flag-checks.log`, `flag8-checks.log`, and `encode-final.log`.

### 2. `--report checks` totals are difficult to interpret as application-only counts

**Primary category: poor-message — resolved by examining individual rows.**

The same minimal programs and build commands from finding 1 produced these headings:

```text
checks left in the program's own functions: 74
```

```text
checks left in the program's own functions: 72
```

The first report contained two application rows; the second contained no `f_4_main_*` check rows. Both nevertheless included numerous other function rows, including:

```text
  f_6_scalar_i64_bits	/home/shulgin/grail/.work/gate4-058c6df8e/checkout/lib/scalar.grl:19:9	overflow
```

This is compiler output only. I did not access the referenced implementation file.

I isolated the application rows using:

```sh
rg -n 'checks left in|f_4_main_|warning|error\[' \
  "$TMPDIR/flag-checks.log" "$TMPDIR/flag8-checks.log"
```

The absence of application rows in the second report agrees with its clean targeted panic report.

**Documentation:**

- `$H/docs/contracts-guide.md:14–18` — distinguishes overall residual-check counts from particular kernels.
- `$H/docs/contracts-guide.md:31–37,162–164` — check-report columns and interpretation.
- `$H/docs/reference.md:1769` — `build --report checks`.

The reported totals were not useful as direct counts of checks in my tiny source. The heading and lack of an explanation in the targeted `rt_abort` report made the suffix-related issue initially less obvious. This is reporting friction, not evidence that 72 checks execute in `put`.

**Evidence:** `$TMPDIR/flag-checks.log` and `$TMPDIR/flag8-checks.log`.

### 3. Checked typed-enum decoding retains a defensive panic path

**Primary category: none — documented behavior, intentionally retained.**

Relevant final source, lines 63–70:

```grl
raw := buf[0];
kind := Kind::from_u8(raw) ?? return CodecErr::BadKind(raw);
if buf.len() < HEADER_SIZE {
    return CodecErr::TooShort;
}
seq := buf.load_u32_be(1);
match kind {
    .Ping => Packet::Ping(seq),
```

The complete match explicitly covers all three declared variants.

Command:

```sh
"$C" check main.grl --report effects:panic:main::decode
```

Actual output:

```text
offending call paths for $no_panic from main::decode (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::decode -> rt_abort
     at: main.grl:69
     note: defensive invalid-discriminant guard on integer-backed enum match (replace the last named arm with `_` or use an untyped enum)
```

**Documentation:**

- `$H/docs/reference.md:258–266` explicitly explains the defensive invalid-discriminant guard.
- `$H/docs/reference.md:1153–1154` distinguishes `$no_alloc` from `$no_panic`.
- `$B/enums-and-errors.md:43–49` documents the checked, allocation-free conversion.

I retained checked conversion and the explicit exhaustive match. Replacing the final named variant with `_` would make future variant additions less visible, and the task requires `$no_alloc`, not `$no_panic`.

Every undeclared byte was tested and returned `BadKind` with the original byte. No input-triggered abort was observed. I do not claim a compiler-proved `$no_panic` decoder.

**Evidence:** `$TMPDIR/decode-panic.log`, `decode-final.log`, `effects-final.log`, `edges.grl`, and `edges-run.log`.

### 4. Inferred allocation facts for endian helpers

**Primary category: none — informational compiler output, not a warning.**

Relevant source:

```grl
out.store_u32_be(1, seq);
out.store_u16_be(5, len);
seq := buf.load_u32_be(1);
```

Command:

```sh
"$C" check main.grl --deny-warnings --no-cache --report effects
```

Actual output:

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::encode -> [u8]::store_u16_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u16_be (inferred, not declared) [4 callers]
```

**Documentation:**

- `$B/bytes-and-text.md:243–253` — endian helpers and their bounds requirements.
- `$B/cheatsheet.md:151` — explicitly identifies these helpers as non-allocating.
- `$H/docs/reference.md:1160–1176` — inferred effects versus declared promises.
- `$B/refinements.md:261–289` — reachable-call-graph allocation proofs.

The compiler accepts these calls under the explicit `$no_alloc` contract and computes `alloc 0`. No workaround was needed.

**Evidence:** `$TMPDIR/effects-final.log`.

### 5. Wire-format details not fully prescribed by the brief

**Primary category: none — assignment interpretation, not a Grail defect.**

The brief specifies big-endian encoding and the fields but does not explicitly define boolean normalization, treatment of trailing bytes, or whether `Data.len` implies an additional payload absent from `Packet`.

I implemented:

```grl
out[5] = if ok { 1u8 } else { 0u8 };
```

```grl
Packet::Ack { seq, ok: buf[5] != 0 }
```

The decoder accepts trailing bytes, and `Data.len` is the specified two-byte field, not a request for unrepresented payload storage.

These conventions are exercised by the scratch boundary harness:

```sh
"$C" build "$TMPDIR/edges.grl" --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
```

```text
boundary checks passed
```

**References:** `$TASK:4–6`, `$B/bytes-and-text.md:243–253`, and `$H/docs/reference.md:135` for the lack of implicit boolean-to-integer conversion.

There is no remaining known failure under the supplied brief. If a stricter external wire protocol is intended, these three interpretation choices would need confirmation.

---

## Supporting evidence

All paths below are relative to `$TMPDIR`, i.e. `/home/shulgin/grail/.work/p9-astra-t38/tmp/zero_alloc_codec/`.

| Evidence | Files |
|---|---|
| Initial implementation and successful first pass | `first.grl`, `first-formatted.grl`, `first-fmt.log`, `first-check.log`, `build.log`, `stdout`, `stderr` |
| Final compiler validation | `check-final.log`, `cached-check-final.log`, `effects-final.log`, `encode-final.log`, `decode-final.log` |
| Development and release validation | `dev.log`, `release.log`, `dev.out`, `dev.err`, `release.out`, `release.err`, `expected` |
| Minimal effect-report reproductions | `flag.grl`, `flag8.grl`, `flag.log`, `flag8.log`, `flag-checks.log`, `flag8-checks.log` |
| Extended boundary validation | `edges.grl`, `edges-build.log`, `edges-run.log` |

**Final status:** formatted, clean-checking with warnings denied, allocation-verified, and passing both native build profiles and additional boundary tests. No other failed attempts, diagnostics, workarounds, or known unresolved implementation issues.
````

### clib_cli

Session `01a2c1c7-e352-77a8-a43e-c8355d855ea5` · handoff SHA-256 `f303aa8036b2865ae4ed4622928078c10b7e3b26b7b177b13e248eef28080801`

````markdown
## Handoff — C-Library Checksum CLI Tool

**Completed successfully.** The Grail implementation is formatted, passes checking with warnings denied, builds successfully, and passed all 13 runtime test cases.

**Deliverable:** `/home/shulgin/grail/.work/p9-astra-t38/work/clib_cli/main.grl`

The work directory contains only `main.grl` and the two unchanged supplied inputs, `mini_crc.h` and `libmini_crc.a`.

### Implementation

The 32-line program declares the exact C layout of `MiniStats`, including the padding field, and all three foreign functions:

```grail
extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;
```

It uses the first raw OS argument, preserving non-UTF-8 Unix filenames. It reads the file using recoverable I/O, checks the `mini_stats` return status before using its output, and obtains the CRC from the returned record rather than computing it twice.

The relevant entry-point and FFI code is:

```grail
fn main() -> !() {
    path := env::arg_bytes(1).context("usage: checksum FILE")?;
    data := fs::read(&path).context("cannot read file")?;

    // Both calls borrow the live buffer for its exact length and retain no pointers.
    // mini_stats writes to a separate, non-null output record.
    mut stats: MiniStats;
    status := unsafe { mini_stats(&data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(&data) };

    print(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte}");
    println(f" crc={stats.crc32} fnv={fnv}");
}
```

### Compiler validation

All commands below used the supplied environment prefix, working directory and exact `$C` compiler on `archlinux`.

```sh
"$C" fmt main.grl
"$C" check main.grl --deny-warnings
"$C" fmt --check main.grl
"$C" build main.grl --deny-warnings -o "$TMPDIR/checksum"
```

Both formatter commands exited successfully with no output. The original source and formatted source were byte-identical.

Actual check output:

```text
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
    Finished check in 1.37s (7 cached, 10 checked)
ok
```

Actual build completion:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t38/tmp/clib_cli/checksum (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t38/tmp/clib_cli/checksum in 1.25s (7 cached, 10 compiled)
```

There were **zero Grail compiler errors, warnings, formatting failures or linker failures**, including on the first implementation attempt.

### Runtime validation

I wrote an independent verification script in scratch storage, executed remotely:

```sh
python3 "$TMPDIR/verify.py" 2>&1 | tee "$TMPDIR/verify.log"
```

The script calculated expected values using Python's byte operations, `zlib.crc32`, and an independent FNV-1a calculation with unsigned 64-bit wrapping. It compared the entire stdout byte string, including the terminating newline, and checked exit statuses and stderr.

| Test | Result |
|---|---|
| Empty file | Pass |
| `123456789`, filename containing a space | Pass |
| Single byte `0xff` | Pass |
| All 256 byte values | Pass |
| Binary data with embedded NULs and non-UTF-8 filename | Pass |
| 1,048,577-byte binary input | Pass |
| Relative path with additional CLI argument | Pass |
| No path | Pass — exit 1 |
| Missing file | Pass — exit 1 |
| Directory instead of regular file | Pass — exit 1 |
| Empty path argument | Pass — exit 1 |
| Missing non-UTF-8 filename | Pass — exit 1 |
| Permission-denied file | Pass — exit 1 |

Representative actual successful outputs:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

```text
bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646
```

These establish that both CRC32 and FNV-1a are printed as unsigned decimal values, including values above their respective signed maxima.

Representative actual stderr outputs:

```text
error: usage: checksum FILE
```

```text
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t38/tmp/clib_cli/missing: not found
```

```text
error: cannot read file: "": not found
```

The additional permission-denial test used:

```sh
cp "$TMPDIR/high" "$TMPDIR/denied" && chmod 000 "$TMPDIR/denied" || exit 1
"$TMPDIR/checksum" "$TMPDIR/denied" >"$TMPDIR/denied.out" 2>"$TMPDIR/denied.err"
status=$?
chmod 600 "$TMPDIR/denied"
printf 'denied exit=%s\n' "$status"; cat "$TMPDIR/denied.err"
test "$status" = 1 && test ! -s "$TMPDIR/denied.out" && test -s "$TMPDIR/denied.err"
```

Actual output:

```text
denied exit=1
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t38/tmp/clib_cli/denied: permission denied
```

All expected error cases produced empty stdout, clear stderr, and exit status 1 without aborting or crashing.

### Supplied input integrity

I recorded initial SHA-256 digests before writing the implementation:

```sh
sha256sum mini_crc.h libmini_crc.a | tee "$TMPDIR/inputs.sha256"
```

Final verification:

```sh
sha256sum -c "$TMPDIR/inputs.sha256"
cmp "$TMPDIR/initial.grl" main.grl
```

Actual output:

```text
mini_crc.h: OK
libmini_crc.a: OK
```

`cmp` also exited successfully without output.

### Friction, failures, documentation and workarounds

**1. C pointer-plus-length binding and output record — category: none.**

As a newcomer, the primary question was how to represent the C signatures without manually extracting pointers or duplicating the length argument. The public documentation answered this directly.

Documentation commands:

```sh
nl -ba "$H/docs/ffi.md" | sed -n '1,169p;225,252p;369,411p'
nl -ba "$H/docs/ffi.md" | sed -n '472,521p;598,620p'
```

Relevant references:

- `$H/docs/ffi.md:21–26`: relative static-library inputs and deduplication.
- `$H/docs/ffi.md:43–57,71–86`: integer-width mappings and the exact `mini_crc32` pointer-plus-length example.
- `$H/docs/ffi.md:225–232`: automatic borrowing and byte-view ABI.
- `$H/docs/ffi.md:369–407`: C record layout and field widths.
- `$H/docs/ffi.md:472–518`: mutable record out-parameters and zeroed storage.
- `$H/docs/reference.md:1554–1559`: unsafe blocks yielding their tail value.

Minimal relevant source:

```grail
mut stats: MiniStats;
status := unsafe { mini_stats(&data, &mut stats) };
```

The compiler accepted this immediately, with the successful `check` and `build` output shown above. No workaround was needed. I did not encounter a missing or misleading documentation passage here.

**2. Recoverable errors and raw path arguments — category: none.**

The brief requires errors rather than aborts. The documentation explicitly distinguishes the aborting low-level read from the recoverable filesystem interface.

Documentation commands:

```sh
nl -ba "$B/host-io.md"
nl -ba "$H/docs/reference.md" | sed -n '987,1008p;1663,1676p'
```

Relevant references:

- `$B/host-io.md:20–37`: raw argument access, stderr, exit behavior and filesystem diagnostic formatting.
- `$B/host-io.md:59–66`: `host::read_file` aborts; `fs::read` is recoverable.
- `$B/host-io.md:119–138`: recoverable CLI file-reading example.
- `$H/docs/reference.md:987–1006`: fallible `main` and `.context(...)` on options and results.
- `$H/docs/reference.md:1665–1673`: argument indexing, raw OS bytes and filesystem errors containing the path.

Minimal relevant source:

```grail
path := env::arg_bytes(1).context("usage: checksum FILE")?;
data := fs::read(&path).context("cannot read file")?;
```

The compiler accepted both expressions immediately. The actual error outputs above confirmed the documented behavior. Selecting `fs::read` instead of `host::read_file` was the documented solution, not a workaround for a compiler defect. I did not attempt the aborting API.

**3. Python orchestration warning during a documentation search — category: none.**

There was one non-Grail warning while preparing a remote documentation search. The runtime Python string containing the shell command was initially a non-raw triple-quoted string containing regex escapes.

Exact remote shell command:

```sh
nl -ba "$B/host-io.md"; rg -n 'args\(|read_bytes|read_file|eprint|stderr|exit\(|fn main' "$B/standard-library.md" "$H/docs/reference.md"
```

The relevant orchestration spelling was `run('''...args\(...''')`.

Actual orchestration warning:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote command succeeded and returned the requested documentation. I used raw Python command strings, `run(r'''...''')`, for subsequent regex-containing calls.

This was my Python string-literal issue, not a Grail compiler warning or documentation defect. There is no applicable Grail source or Grail compiler output for it. The documentation being searched was `$B/host-io.md:20–37` and `$H/docs/reference.md:1665–1673`.

**4. Remaining scope and testing boundaries — category: none.**

- The implementation reads the whole file into memory, as implied by the supplied one-shot C functions. Memory use therefore scales with file size. The largest tested input was 1,048,577 bytes. Arbitrarily large files and memory exhaustion were not tested. See `$B/host-io.md:65–74` for whole-file versus streaming filesystem interfaces and `mini_crc.h:16–20` for the supplied C API.
- The defensive `mini_stats` failure branch was not artificially triggered. The supplied header documents failure for a null output pointer, whereas the Grail code always supplies a valid `&mut MiniStats`. See `mini_crc.h:18–20` and `$H/docs/ffi.md:501–518`.
- Native execution was used rather than the checking interpreter because `$H/docs/style.md:444–449` explicitly states that foreign calls and host filesystem I/O are outside the checking interpreter's supported subset. This is a documented testing boundary, not a failed execution attempt.

No additional failed attempts, compiler confusion, misleading diagnostics, missing documentation, language workarounds or unresolved correctness issues were encountered.

### Supporting artifacts

All scratch artifacts are under:

`/home/shulgin/grail/.work/p9-astra-t38/tmp/clib_cli/`

| File | Contents |
|---|---|
| `initial.grl` | Original implementation, identical to delivered source |
| `checksum` | Compiled native executable |
| `inputs.sha256` | Original supplied-input digests |
| `help.log` | Compiler command help |
| `fmt.log`, `fmt-check.log` | Empty successful formatter logs |
| `check.log` | Full compiler check output |
| `build.log` | Full native build output |
| `verify.py` | Independent verification script and fixture generation |
| `verify.log` | Complete 12-case verification transcript |
| `denied.out`, `denied.err` | Permission-denial test output streams |

**Final status: ready for evaluation.**
````
