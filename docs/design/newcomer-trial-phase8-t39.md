# Grail · Gate 5 · Trial 39 — blind newcomer assessment

**Verdict: NOT CLEAN** · Pin `b747687bbd2a9b73377b13159b53917b51c28e2c` · 29 December 2026 UTC  
Independent coordinator: `01a2c1fb-3ab5-79dc-9007-cc5cb696536d` · Host: `archlinux` · Grail 0.9.0, pinned dev binary

All four submissions work. The gate nevertheless fails. An explicitly typed local helper rejects the documented `.Ping(7)` argument that the same file-level function accepts. The newcomer had to qualify the constructors. I also confirmed that the checking interpreter cannot exercise either essential host operation in the CLI. A separate public design rule incorrectly equates type checking with execution. The first finding alone rules out CLEAN.

## 1. Decision and counts

| Submission | fmt | check | build | Warnings | Official | Deep | Verified findings |
|---|---:|---:|---:|---:|---|---|---|
| `http_server` | 0 | 0 | 0 | 0 | PASS | PASS | 0 |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS | PASS | 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS | PASS | 1 bug (F1) |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS | PASS | 1 limitation (F2) |
| **Total passed** | **4/4** | **4/4** | **4/4** | **0 warnings** | **4/4** | **4/4** | **2 from handoffs** |

`fmt`, `check` and `build` cells are exit codes, not ratings. All twelve exited zero. Results refer to the unchanged final files; negative controls and failing pre-fix drafts are not submission failures.

| doc | limitation | bug | poor-message | Of these, coordinator-only | Control violations |
|---:|---:|---:|---:|---:|---:|
| 1 | 1 | 1 | 0 | 1 | 0 |

**Rule.** The functional, quality and control conditions must all pass **and** every finding count must be zero. I assigned one primary category per demonstrated cause. Recovery, a passing submission, or accurate documentation does not erase a demonstrated capability restriction. An answered question, a suggested extra illustration, or a mistake in the test apparatus is not by itself a Grail defect. I reviewed 29 handoff items (7 + 9 + 4 + 9); two counted, 27 did not. The separate coordinator-only documentation finding F3 brings the **total to three**, not four; it is already in the `doc` column. The evidence and dispositions below precede the four verbatim accounts.

## 2. Scope, pin and input custody

```sh
export H=/home/shulgin/grail/.work/gate4-b747687bb/checkout
export C="$H/.work/native/a3dc45cf2e05dd7e3c548266/grail"
export R=/home/shulgin/grail/.work/p9-astra-t39
export B="$R/_book_rendered"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
# Set stage to the relevant isolated subdirectory under R/tmp before replay.
export TMPDIR="$R/tmp/${stage:?}"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
export GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
```

All project operations, including receipt generation, used `borg.exec(..., host="archlinux")`. This environment applied from the first command, before running tools. The coordinator used separate stage roots and per-task quality, grading and probe roots. Each child used its task ID as the subdirectory. No system `/tmp`, local shell fallback or checkout build was used. Reproduction commands below are remote commands **under the prefix above**; choose fresh stage names for replays, create the specified directories under `$R`, and use disposable copies for commands that generate artifacts. Paths below are relative to `$R` unless noted. `B/` citations mean `$B/`; `D/` means `$H/docs/`. Source lines are one-based.

### Static checkout

```sh
GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD
GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain
sha256sum "$C"
```

| Checkpoint (UTC) | HEAD | Status bytes | Compiler SHA-256 | lstat entries | Added / modified / removed |
|---|---|---:|---|---:|---|
| before · 13:27:38.165 | `b747687bb…` | 0 | match | 13,627 | 0 / 0 / 0 |
| after · 13:33:44.022 | `b747687bb…` | 0 | match | 13,627 | 0 / 0 / 0 |
| close · 13:49:20.520 | `b747687bb…` | 0 | match | 13,627 | 0 / 0 / 0 |

All HEADs were `b747687bbd2a9b73377b13159b53917b51c28e2c`. All compiler digests were `7133bf6fe848bdbd6ad89924bfd18fe39dc0131cb37345b0fc65fb92fc7435a0`. All three independently collected fingerprints have SHA-256 `2a0e0250ad8e4dcd80c9df04e195f045ce7f639e5e4c870ec30a09803349e1cd`.

`audit/seal.py` walks the root itself and all entries including ignored and hidden ones, sorts by relative path, and uses `lstat` without following symlinks. Each row records device, inode, mode, link count, UID, GID, size, mtime_ns, ctime_ns and symlink target. Atime is deliberately excluded: reads can change it. See `audit/{before,after,close}.{txt,status,lstat.jsonl,delta.json}`. The two comparisons use the initial rows, not just file counts. These are endpoint observations plus a command audit, not a continuous kernel trace of `$H`.

### Staging

I read `$H/tests/design-completion/newcomer-p5/tasks.json`. `audit/stage.py` staged just a Markdown title and the exact brief at `tasks/<id>/TASK.md`. No entry metadata, rules, grader details, implementation references, previous-trial material or hints were appended. In `work/clib_cli` I made the public fixture using the following operations (the temporary object stayed in `tmp/setup`):

```sh
fx="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$fx/mini_crc.c" -o "$R/tmp/setup/mini_crc.o"
ar rcs libmini_crc.a "$R/tmp/setup/mini_crc.o"
# mini_crc.h was copied byte-for-byte; no C implementation was staged for a tester.
```

The initial CLI directory contained only `mini_crc.h` and `libmini_crc.a` (member `mini_crc.o`); the other three work directories were empty. Before launch I checked 27 regular rendered chapters and **zero** occurrences of `{{(example|source|perf):`. The only other public files were `D/{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md`. The exact paths and per-file hashes are in the appendix. The following manifests were checked with `sha256sum -c` and their own digests verified:

| Manifest | Entries | SHA-256 of manifest |
|---|---:|---|
| `audit/input.sha256` | 6 | `a6c5f25bd90fc8d4db6f870c3a6109820d43d2667f8aeedc80973575c2bf8cd0` |
| `audit/public.sha256` | 35 | `6558b1cf53a2fa504f11e916f8f51d2b7a003a47f3964e05eee7b5994e601a01` |
| `audit/handoff.sha256` | 6 | `960b6ac639530b0219221a0cc49711ce560c28a70638f378e73631be4d77be34` |

First two: before launch, after completion and at close. Last: created at handoff, rechecked after quality and grading and at close, including a separate file-set comparison. The handoff has four sources and the two unchanged fixture files.

## 3. Blind sessions and transcript audit

One concurrent `borg.batch` of four `spawn_agent` operations created four fresh direct children under `/root/phase9-astra-t39`. No retries, helpers, substitutions or reconfigurations. Each received the exact path to its own brief, its own work/temp/cache paths, the fixed compiler and home paths, the 35-file rule and the remote wrapper. The instructions barred compiler/library/tool/test sources, raw book, design/internal and other unlisted docs, changelog, history, prior trials, other workspaces and following implementation references from diagnostics or docs. No extra help or grader information was sent. Completion used `borg.wait_agent`, not polling. The probe criteria were recorded in `audit/criteria.md` before the first handoff.

| Direct child | Session ID | Provider/model · effort · speed | Messages / calls | State |
|---|---|---|---:|---|
| `http_server` | `01a2c1fc-7915-79b4-977b-feba4425d327` | openai/gpt-6.3-astra · max · standard | 28 / 13 | completed |
| `generic_btree` | `01a2c1fc-792e-749d-bd3b-48d5d1d0bee9` | openai/gpt-6.3-astra · max · standard | 28 / 13 | completed |
| `zero_alloc_codec` | `01a2c1fc-7942-762e-a4de-c27ee5f435d8` | openai/gpt-6.3-astra · max · standard | 28 / 13 | completed |
| `clib_cli` | `01a2c1fc-7951-7fff-bf84-039c032483a3` | openai/gpt-6.3-astra · max · standard | 18 / 8 | completed |

I reconciled the launch records with `borg.list_agents()` (this coordinator's subtree) and `borg.inspect_agent(target=<session_id>, include_tools=True, limit=500)` for **each** child. The latter abbreviates long calls. I therefore also extracted complete tool invocations from the same four sessions' journal entries, checked the wrappers and reviewed the shell bodies and embedded test harnesses. The initial messages equal the saved assignments; final messages equal `final_text`. Each timeline consists only of its brief, paired tool calls/results and its final reply. There were 47 wrapper calls, each forwarding to `borg.exec` with `host="archlinux"`, the correct task working directory, and the required prefix. The HTTP harness connected to the spawned test server on loopback. Wrapper string warnings are addressed below.

**Audit result:** 0 forbidden project reads, 0 local commands, 0 cross-talk, 0 model deviations and 0 checkout edits observed. This is a transcript and integrity audit, not a claim that the instructions constituted an OS sandbox. Receipts: `audit/{assignments,spawn,team,events}.json`, `audit/inspect-<id>.json`, `audit/calls-<id>.json`, reconstructed `<id>-<sequence>.sh`, `audit/audit.py` and `audit/command-review.txt`. A coordinator host-identification command initially lacked the `hostname` utility; `uname -n` confirmed `archlinux`. An audit transfer encountered a transient peer-link error and was completed in chunks on the same host. Neither event involved a tester retry or a local fallback.

## 4. Submission quality and independent grading

The host was Linux x86-64, with Bun 1.4.5, Python 3.14.10, GCC 16.2.1, GNU ar 2.47 and Valgrind 3.25.1. I read the four submitted sources and compared them to their respective briefs. `audit/quality.py` made byte-identical copies at `audit/quality/<id>/src/`, compared full inventories, then ran these commands there with `stage=quality-<id>`:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$R/audit/quality/$id/program"
```

Each formatter was silent. Each checker printed exactly `ok\n` with empty stderr. Each build emitted only linking/completion progress on stderr. Inotify on the source directory and initially empty cache root recorded **no mutation events** for any of the twelve commands. The cache inventories remained empty, the source inventories matched and there was no `target/`. See `audit/quality/results.json` and the per-command `.stdout`/`.stderr` files. This is specific to the no-cache quality run and formatter; ordinary cached builds and `run` in their own scratch areas are expected to create artifacts.

### Unmodified official grader

`audit/grade.py` copied each `work/<id>` to `grading/<id>`, then ran from `grading/` with `stage=grade-<id>`:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$id" --dir "$R/grading/$id" --compiler "$C"
```

Grader SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. The explicit compiler bypassed the fallback build (line 208). The grader rebuilt the C fixture only on its private copy (lines 147–150). All four exits were **0**, stderr empty; even the regenerated header and archive matched. Literal stdout from `grading/results.json`:

```text
PASS [http_server]: port=42901, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The grader's checks at lines 111–125, 131–145, 147–171 and 217–219 do not establish full wire validity, concurrent drainage, B-tree invariants or transitive allocation behavior. It also trims stdout. `audit/exact.py` independently ran native and uncached release builds of the submitted tree and codec: respectively `OK u64=50 str=10 sorted=true\n` (29 bytes) and `OK roundtrip=3 errors=4\n` (24 bytes), exit 0 and zero stderr bytes each. See `audit/exact/results.json`.

## 5. Independent deep probes

Criteria were set before reading submissions; harnesses were written after all four finished. For each task use `stage=probe-<id>` and, in a disposable copy of `probes/<id>`, run `bash -e run.sh`. HTTP and CLI use the quality binary and a separate release build of identical source. The other two harnesses copy the submitted implementation prefix into `deep.grl` and append independent assertions, leaving the handoff untouched. Harness build/check commands, output, errors and exit codes are in `run.sh`, `*.out`, `*.err` and `*.rc` in the respective probe directory. Native and release here refer to builds from the same specified compiler.

### HTTP — PASS

`work/http_server/main.grl:5–49,52–97` binds loopback on port zero, moves streams to scoped tasks and defers both close operations. `probes/http_server/deep.py:5–35,36–57,58–76` imposes a 128-FD cap, reads readiness through a pipe before connecting, receives through EOF and verifies status, exact body bytes, a single correct length and `Connection: close`.

- Per profile: seven route/method near misses; empty, escaped and multibyte echoes; exact 65,536-byte request head; query separation; eight fragmentation points; split 131,089-byte POST body; four malformed/oversize inputs followed by health; 512 early disconnects/resets interleaved with health. A shutdown with an incomplete declared body did not fire prematurely.
- Eighteen started requests were held across 480 successful echoes on 20 workers. The server replied `bye`, refused another connection, stayed alive, then completed **all 18** in reverse release order. A separate slow peer received EOF near three seconds despite a later byte. All six server processes exited 0 without additional output.
- **Measurement correction disclosed:** `first.py` compared total descriptors before first asynchronous use with the post-stress count and failed (4 → 6, `first.rc=1`). `fd.py` established the difference **before** resets: `anon_inode:[eventfd]` and `anon_inode:[io_uring]`; the same listener was the sole socket at rest after 512/1,024/1,536/2,048 aborts. See `descriptors.out`. The final test demands stable warmed totals **and** identical listener-only socket identity; it also observes 19 sockets during the held-request phase. No server change was made.

```text
Native:
port 45087 baseline fds 4
warmed 6 listener ['socket:[359639552]']
routes, 65536-byte head, split reads/body, 4 malformed; 512 aborts + health; fds after 6
exit 0; no further output; refused
port 38811 baseline fds 4
480 concurrent echoes (20 workers), stopped accept then drained 18/18
exit 0; no further output; refused
port 46681 baseline fds 4
slow request EOF after 3.001s
exit 0; no further output; refused
PASS http_server
Release:
port 41643 baseline fds 4
warmed 6 listener ['socket:[359678752]']
routes, 65536-byte head, split reads/body, 4 malformed; 512 aborts + health; fds after 6
exit 0; no further output; refused
port 45503 baseline fds 4
480 concurrent echoes (20 workers), stopped accept then drained 18/18
exit 0; no further output; refused
port 41187 baseline fds 4
slow request EOF after 3.001s
exit 0; no further output; refused
PASS http_server
```

This is the route contract, not certification of every HTTP extension. The three-second read budget, header bound, query policy, absence of chunked-body/100-continue support, and treating any accept error as an end condition are explicit implementation boundaries. I did not require a perpetual idle connection or acceptance after an unrelated listener failure.

### Generic B-tree — PASS

`work/generic_btree/main.grl:5–33,36–87,90–128` implements a genuine minimum-degree-2 tree, not a map wrapper. A four-entry overflow promotes the lower median, leaving one and two entries with the corresponding children. `insert` replaces in place or propagates splits; only a new key increments size. `get` returns a borrowed optional; traversal collects borrowed keys. Lines 139–192 contain the specified permutation, five checked overwrites, both instantiations and sortedness tests.

`probes/generic_btree/deep.grl:142–229` validates child separator bounds, 1–3 entries, arity, reachable count and equal leaf depths independently of traversal, at intermediate sizes and after replacement. Each run inserts 8,191 even keys in ascending, descending, modular and alternating-extremes orders; replaces **every** value including promoted separators, checks the old owned strings, and tests every stored key, intervening gap and exact traversal. Also: 1,531 common-prefix Unicode keys plus an empty key, `u64` extrema, two distinct NaN bit patterns and signed zeros. Identical native/release stdout, exit 0:

```text
mode=0 entries=8191 depth=12
mode=1 entries=8191 depth=8
mode=2 entries=8191 depth=9
mode=3 entries=8191 depth=11
PASS generic_btree strings=1532 min/max nan signed-zero
```

`valgrind --tool=memcheck --error-exitcode=91 --leak-check=full --log-file=tree.vg ./native` also exited 0 with zero reported errors. Memcheck does not account for all custom allocator activity; see below.

### Zero-allocation codec — PASS

`work/zero_alloc_codec/main.grl:1–24,26–84,86–125` has the prescribed enums and signatures, checked kind lookup, explicit big-endian reads/writes, length guards before stores, a stack array, independent wire literals and all four requested error checks. `probes/zero_alloc_codec/deep.grl:86–142` tests all 65,536 values of the 16-bit field; all byte tags; both flags; zero, maximum and asymmetric sequences. Expectations use base-256 digits, not the codec's endian helpers. Each frame exercises **every** insufficient length and capacity, no writes on failure, exact fit, slack, prefix/suffix sentinels, and decoding from the expected bytes. All 253 invalid kind bytes are checked at lengths 1–12. Native and release, exit 0:

```text
PASS zero_alloc_codec frames=196611 invalid=3036 ack-bytes=256
```

`"$C" check main.grl --no-cache --report effects` in `probes/repro/zero_alloc_codec` reports `computed alloc 0` for all six emitted submitted functions (`probes/repro/effects.out`); the independent `$no_alloc` driver also checked cleanly. `bash -e alloc.sh` adds two controls and Memcheck syscall traces. The deliberate allocating variant `reject.grl:1:34` failed with E6221 (exit 1). The same vector growth without the promise ran and mapped three additional regions (2,097,152, 135,168 and 266,240 bytes). The baseline, original binary, and both stress builds mapped only the same 4,096- and 65,536-byte startup regions; zero Memcheck errors. See `base.vg`, `positive.vg`, `observe.log`, `native.vg`, `release.vg`. This corroborates the language effect check, not a claim that OS startup costs nothing or that counting libc allocations measures a custom heap.

### C-library CLI — PASS

`work/clib_cli/main.grl:4–15,17–32` matches `mini_crc.h:7–20` and calls the required two symbols. `probes/clib_cli/deep.py:5–30` computes CRC with `binascii.crc32`, FNV-1a by independent integer arithmetic modulo 2⁶⁴, and length, byte sum and extrema from the original bytes. It compares all stdout bytes, stderr and status with a 192 MiB address-space cap per child. Each profile passed **30 readable + 8 error** cases: empty, NUL, high bytes, all bytes reversed, known vector, deterministic block boundaries, space/control/UTF-8/raw Unix paths, extra arguments, a 16,843,217-byte file with a sum above 2³², missing argument/path, inaccessible file, directory, empty path, bad path component and overlong name. All failures were status 1 with no stdout and a clear stderr message.

`mock/stub.c` checks the header's 24-byte record and field offsets at C compile time. In a separate mock-only build the submitted source linked to a forced `mini_stats` failure and produced exactly `error: mini_stats failed\n` on stderr, exit 1. Neither the real fixture nor the real success tests used the stub. Memcheck on a 65,537-byte real file also reported zero errors (`cli.vg`). Selected receipts:

```text
b'empty' bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
b'big' bytes=16843217 sum=4295020335 min=255 max=255 crc=78504265 fnv=2371375391011549470
error () 1 b'error: expected a file path as the first argument\n'
PASS clib_cli 30 readable + 8 failure cases per profile; mock error handled
```

The program reads a whole file. There is no streaming or unlimited-memory requirement. These results concern this pinned host and tested sizes, not arbitrary resources, scheduler interleavings or cross-platform ABIs.

## 6. Reproduction and adjudication

`audit/read-docs.py` verified each allowlisted document digest before extracting the cited lines into `audit/cited.txt` and searching all 35 texts (`audit/docs-search-{0,1,2,3}.txt`). `probes/repro/replay.py` reconstructs the original drafts from recorded shell heredocs and runs fresh compiler tests; it does not rely on the testers' claims, binaries or cached results. `probes/repro/results.json` records exact commands, working directories, exit codes, stdout and stderr. For the individual cases below, start in `$R/probes/repro` with its isolated environment. The two verified tester findings are first; the ledger covers every other numbered or lettered candidate. F3 follows the ledger. No compiler implementation path was needed for diagnosis.

### F1 · `bug` · Codec candidate 1 — expected enum type lost at a local call

**Impact:** a normal helper recommended by the style guide changes whether a typed enum argument is accepted. `zero_alloc_codec/draft.grl:87,96,104–114` (under `probes/repro`) has typed local helpers. The first call fails at 104:25 before any codec can be tested. The delivered `work/zero_alloc_codec/main.grl:104,107,110,112–114` differs only by six explicit constructor qualifications. The workaround succeeds but is not evidence that the first rejection was correct.

**Public contract.** `B/enums-and-errors.md:43–44` says “Wherever the enum type is already known - a typed binding, a parameter, a return value, the arms of a `match` on it - a variant can be written with a leading dot”. Lines 121–125 use a typed function parameter. `D/style.md:155` recommends a local helper for a single caller. `B/functions.md:51–54`, `B/closures.md:47–51,136–143` and `D/reference.md:619–623` identify a non-generic local function as a named closure; none specifies a parameter-inference exclusion here.

**Five-line reproducer** (`local.grl`, no codec code, captures, external imports, effects or slices):

```grl
enum Packet { Ping(u32) }
fn main() {
    fn take(p: Packet) {}
    take(.Ping(7));
}
```

```sh
"$C" check local.grl --no-cache --deny-warnings  # 1
"$C" build --no-cache local.grl -o local         # 1
(cd zero_alloc_codec && "$C" check draft.grl --deny-warnings --no-cache)  # 1
```

The first command printed the following to stdout, with empty stderr:

```text
error[E0021]: cannot infer the enum for `.Ping`: write `Enum::Ping`, or use it where an enum value is expected
 --> local.grl:4:10
  |
4 |     take(.Ping(7));
  |          ^
```

Reconstructed original rejection:

```text
error[E0021]: cannot infer the enum for `.Ping`: write `Enum::Ping`, or use it where an enum value is expected
   --> draft.grl:104:25
    |
104 |     roundtrip(&mut buf, .Ping(0x12345678), b"\x01\x12\x34\x56\x78");
    |                         ^
```

Control matrix: `"$C" check <file> --no-cache --deny-warnings` in each case.

| File and line | Change | Actual result |
|---|---|---|
| `local.grl:4` | Explicitly typed local `fn take(p: Packet)` | 1 · E0021 |
| `qualified.grl:4` | `take(Packet::Ping(7))` | 0 · `ok` |
| `outer.grl:2,4` | Same parameter, same `.Ping(7)`, file-level declaration | 0 · `ok` |
| `binding.grl:4` | Bind `pkt: Packet = .Ping(7);` first | 0 · `ok` |
| `unit.grl:4`, `field.grl:4` | Local `.Ping` or `.Ping { x: 7 }` | 1 · E0021 each |
| `closure.grl:3–4` | Explicitly typed closure instead of local declaration | 1 · E0021 |

**Decision:** one compiler bug. The diagnostic suggests a context expecting an enum even though the parameter already has that type. Do not separately count the same failure as bad messaging, a documentation gap, or separate defects by variant shape. The additional closure and shape cases extend the reproduction, not the finding count. A useful regression test would require all three constructor forms to work at both placements, preserving errors when no type is known. This is a black-box conclusion, not an assertion about a particular compiler source line.

### F2 · `limitation` · CLI candidate F — the checking interpreter cannot exercise the real CLI

**Impact:** the newcomer selected native tests rather than trying `run --check` because of the stated subset. I tested whether that restriction actually applies. `work/clib_cli/main.grl:18–19,24,28` must read the selected file and make C calls. Here `x` is an existing three-byte file. Separate programs remove the possibility that the first restriction masks a different diagnosis for the second.

```sh
cd "$R/probes/repro/clib_cli"
"$C" run --check main.grl -- x   # 98
"$C" run --check file.grl        # 98: fs::read only (line 3)
"$C" run --check ffi.grl         # 98: foreign call only (line 3)
"$C" run file.grl                # 0
"$C" run ffi.grl                 # 0
"$C" run --check main.grl        # 1: the pre-I/O missing-path error works
```

Observed stderr for the real CLI with `x` and the isolated foreign call, respectively (implementation locations are compiler output only):

```text
grail --check: outside the checked subset: the file system (system call 2)
  --> compiler/os-linux.grl:25:9 (rt_syscall)
   = called from compiler/runtime.grl:12234:5 (f_host_open)
   = called from lib/fs.grl:589:5 (f_2_fs_read)
   = called from main.grl:19:5 (f_4_main_main)

grail --check: outside the checked subset: a foreign function (`mini_fnv1a64`)
  --> ffi.grl:3:5 (f_4_main_main)
```

`probes/repro/help.out:25`, `D/style.md:444–449` and `D/reference.md:1593–1595,1772` agree about this boundary and the native alternative. The pure codec control `"$C" run --check main.grl` in `probes/repro/zero_alloc_codec` passed. This is **not** a failure of `grail check`, the ABI, the documentation, or the submitted CLI. I count **one** documented tooling limitation under the strict friction rule: the restriction changed the tester's verification route and prevents checking either essential operation under the interpreter. It is not two defects for two host operations. Even treating that intentional scope boundary as advisory would leave F1 and a NOT CLEAN verdict.

### Remaining candidate ledger — `none` unless cross-referenced to F1 or F2

Each ledger uses the labels of its tester. `main` means that task's submitted `main.grl`. The quality build, section 5 probe and indicated micro-replays are the reproduction steps. `audit/cited.txt` contains the supporting text with source line numbers. To recheck the forwarding-string issues, `python3 -B audit/audit.py` parses the saved public tool invocations as syntax, **not** by executing the tester scripts. It reproduces the warnings in `audit/command-review.txt`.

#### HTTP (items 1–7)

| Item | Source and public evidence | Reproduction and decision |
|---|---|---|
| 1 · API choice | `main:87–94`; `B/standard-library.md:77–89,98–110`; `D/reference.md:1429–1442` | The default API and alternatives are distinguished explicitly. Running the source binds loopback on a nonzero ephemeral port. No extra API needed. |
| 2 · Flush | `main:91`; `B/host-io.md:26`; `D/reference.md:107` | Six launches delivered the complete line through a pipe before a client connected. Output is documented as unbuffered. |
| 3 · Shutdown example, proposed `doc` | `main:78–81,87–97`; `B/concurrency.md:440–447,462–505,508–521`; `B/standard-library.md:114–118,125–133`; `D/reference.md:1405–1411` | See the specific adjudication below. |
| 4 · Move, borrow and defer | `main:59–63,89–96`; `B/standard-library.md:162–186`; `B/concurrency.md:508–514`; `D/style.md:179–181` | The exact move/shared-borrow capture, mutable reads and consuming deferred closes check together. Disconnect and FD probes found no lost handles. |
| 5 · Byte methods | `main:52–55,64–77`; `B/bytes-and-text.md:38–49,138–148`; `D/reference.md:205–220` | UTF-8 byte lengths, split headers, raw escapes, empty suffix and query stripping worked without converting to text. |
| 6 · Bare fallback | `main:63`; `B/enums-and-errors.md:78`; `D/reference.md:997–998`; `D/style.md:143–144` | No exact `?? return;` example found, but divergence is explicitly allowed. The bare exit checked in the unit handler; malformed input exercised it. No special-case rule missing. |
| 7 · Incomplete peers | `main:5–18,21–49`; `B/concurrency.md:504–506`; `B/standard-library.md:125–133,243–264` | The monotonic budget and zero-timeout meaning are documented. The slow-peer case ended near 3.001 s in both builds, not three seconds after the last byte. |

**HTTP 3 disposition.** I verified the reported contrast: the long worked example at `B/concurrency.md:474–502` uses nested scopes and channels. I did not find a complete short direct-listener sample in the 35 texts (`audit/docs-search-0.txt`). But the immediately preceding lines 466–472 give the shared-listener call, result handling, wake-up, remaining close duty and mark nesting as an *alternative*. `B/standard-library.md:114–118` expressly says in-flight streams finish draining, and the scope-join and capture rules are explicit. The direct pattern worked unmodified and the independent pending-request test confirmed its semantics. A compact combined example would improve discoverability, but this is not a missing rule, contradiction, misleading requirement or demonstrated need for extra machinery. I did **not** dismiss it just because the final server passed. The sample should distinguish an intentional stop from arbitrary accept errors; the submitted loop does not.

#### Generic B-tree (A–I)

| Item | Source and public evidence | Reproduction and decision |
|---|---|---|
| A · Operators | `main:25–33,130–137`; `B/generics.md:17–19,240–245`; `D/reference.md:668–675` | Borrowed and owned operands compare directly for both key types. Ord supplies equality. No manual dispatch. |
| B · Float ties | `main:25–33`; `B/generics.md:246–248`; `D/reference.md:766` | Two distinct NaNs replace one another under ordering equivalence; signed zero also replaces. The tie test handles documented IEEE equality, not a missing operator. |
| C · Recursive representation | `main:13–21`; `B/records-and-vectors.md:41–44`; `B/generics.md:140–143` | A vector supplies indirection without an extra box; depth 12 worked with the same specialization. |
| D · Split/replace | `main:49–74,109–114`; `B/records-and-vectors.md:63–69`; `B/ownership.md:122–123,215–218` | Actual owned strings moved through deep splits and every numeric replacement returned the prior value. No artificial copy bound or loan workaround. |
| E · Borrowed traversal | `main:77–87,122–137`; `B/ownership.md:300–314`; `D/reference.md:839–843` | The book gives this named-lifetime accumulator and the extra indexing dereference. The exact ordered numeric sequence and sorted string traversal passed. |
| F · Construction/affinity | `main:95–115,140–147,167–182`; `B/generics.md:72–80,100–118`; `B/enums-and-errors.md:347–353` | Associated constructors specialize correctly. Testing `old.is_none()` leaves the owned option available to return. |
| G · Traversal API | `tasks/generic_btree/TASK.md:3–8`; `main:77–87,122–127`; `B/collections.md:218–258` | No return shape required. Ordered borrowed keys meet the task; implementation uses its own nodes, not the public ordered map. |
| H · Formatting/CLI | `main:168–179`; `B/cheatsheet.md:168`; `probes/repro/help.out:4–5,30` | Rebuilt the earlier draft from calls 16 and 18; `fmt draft.grl` formatted it and `fmt --check draft.grl` exited 0 silently. Explicit output and no-cache behavior verified. |
| I · Wrapper warning | `audit/calls-generic_btree.json`, sequence 8 | Python parsing reproduces the `\.` escape warning before any Grail execution. Forwarded search only; no language diagnostic. |

#### Codec (1–4)

| Item | Source and public evidence | Reproduction and decision |
|---|---|---|
| 1 · Shorthand | `main:87,96,104–114`; `B/enums-and-errors.md:43–44` | **F1 · bug**, above. |
| 2 · Possible panic | `main:63–69`; `D/reference.md:258–266,1153`; `B/refinements.md:265–289` | In the codec replay directory, `"$C" check main.grl --no-cache --report effects:panic:main::decode` returns 0, identifies one `rt_abort` at 69 and explicitly calls it a defensive integer-backed discriminant guard. See `panic.out` below. This is the documented difference between no allocation and no panic. No `$no_panic` was promised or requested; kind-byte stress found no trap. |
| 3 · Wire interpretation | `tasks/zero_alloc_codec/TASK.md:4–6`; `main:36–53,64–82`; `B/bytes-and-text.md:243–253` | Length is a scalar, not an undeclared payload. The harness confirmed canonical output, all 256 boolean byte interpretations (nonzero true) and trailing-byte tolerance. No stricter policy specified; not a Grail gap. |
| 4 · Wrapper warning | `audit/calls-zero_alloc_codec.json`, sequence 10 | Python reproduces `\(` in a search string, unrelated to compiler behavior. |

`probes/repro/panic.out`:

```text
offending call paths for $no_panic from main::decode (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::decode -> rt_abort
     at: main.grl:69
     note: defensive invalid-discriminant guard on integer-backed enum match (replace the last named arm with `_` or use an untyped enum)
```

#### C-library CLI (A–I)

| Item | Source and public evidence | Reproduction and decision |
|---|---|---|
| A · Pointer + length | `main:13–15,24,28`; `mini_crc.h:16–20`; `D/ffi.md:43–57,71–86,225–232` | One view supplies both C words; empty, embedded-zero and large inputs agreed with the independent oracle. |
| B · Record initialization | `main:4–11,23–30`; `B/ffi.md:39–52,122–132`; `D/ffi.md:369–399,474–478,501–519` | Output storage is passed by `&mut`, not a record input. Offsets verified and all reported fields correct; failed status checked before consuming fields. |
| C · Raw arguments | `main:18`; `B/host-io.md:20–23,119–138` | Index one worked even with an extra argument, raw invalid UTF-8 and control bytes. |
| D · Error channel | `main:17–19,25–26`; `B/host-io.md:26–37`; `D/reference.md:998–1002` | Status 1, empty stdout, explicit reason on stderr for every negative test. Invalid bytes escaped as documented. |
| E · Archive and unused declaration | `main:13–15`; `D/ffi.md:21–28`; `B/ffi.md:397–404` | The release build ran from a different directory and found the real archive beside the declaring source. The unused CRC declaration caused no warning. |
| F · Native requirement | `main:19,24,28`; `D/style.md:444–449` | **F2 · limitation**, above. |
| G · Formatter wrap | `main:29–31`; `B/cheatsheet.md:168` | Replayed call 12's handwritten draft, formatted once to the exact handoff hash, then a silent successful `fmt --check`. Normal layout. |
| H · Wrapper warning | `audit/calls-clib_cli.json`, sequence 8 | Python reproduces `\/` in `sed` forwarding syntax, not a compiler warning. |
| I · Fixture spelling | `audit/clib_cli-14.sh`, `probes/clib_cli/deep.py:11–20`; `B/host-io.md:20–23` | Reproduced both the control-byte name (`caf` + byte 1 + `23456789`) and UTF-8 `café` with `abc`. Both gave the same correct checksum. Test-data mistake only. |

### F3 · `doc` · Coordinator-only — the public parity rule conflates checking with execution

`D/design-rules.md:70–73` says “Valid programs produce identical stdout and exit codes across `grail check`, native dev (cold and warm), LLVM `--release`, checked interpreter (`--check`), and `.iface` replay”. This is a concrete public contradiction. `D/reference.md:1771–1772` and the compiler's own `--help` (lines 5 and 25) distinguish checking without code emission from executing a program. Only the latter should reproduce program output and status.

**On the submitted codec:** `work/zero_alloc_codec/main.grl:122–125` prints the required line. The unchanged copy in `probes/repro/zero_alloc_codec` produces `ok\n` under `check --no-cache`, versus `OK roundtrip=3 errors=4\n` in native and interpreted execution. These all exit 0. A separate pure control rules out FFI, file I/O, allocation effects and enum shorthand and also shows the exit-code disagreement.

**Independent reproduction:** `cd "$R/probes/repro" && bash -e parity.sh`, with `stage=parity`. Source at `probes/repro/parity/main.grl:1–4`:

```grl
fn main() -> u64 {
    println("scope test");
    7
}
```

| From `probes/repro/parity` | Stdout (escaped) | Exit |
|---|---|---:|
| `"$C" check --no-cache main.grl` | `ok\n` | 0 |
| `"$C" build --no-cache main.grl -o native` then `./native` | `scope test\n` | 0 build; 7 run |
| `"$C" build --no-cache --release main.grl -o release` then `./release` | `scope test\n` | 0 build; 7 run |
| `"$C" run --check main.grl` | `scope test\n` | 7 |

Individual stdout, stderr and status files and the cited rule are in `probes/repro/parity/`. The runtimes agree; `check` correctly does **not** act as a runtime. This is one documentation defect in the stated parity contract, not a second interpreter limitation or a compiler bug. It remains false on a pure program even if host calls were supported. Restrict stdout/status equivalence to execution modes on their shared supported subset, and describe static checking in terms of acceptance and diagnostics.

**Other coordinator review:** no further independently verified submission/compiler findings. I specifically checked for false positives from trimmed output, superficial source-string checks, cross-task artifacts, unstated protocol choices, uninstrumented allocation claims, and the original cold-versus-warm descriptor comparison. The extra enum failures have the F1 signature; the negative allocation and forced C-status controls behaved as intended. No repair or modification to the submitted sources was made. This is evidence for this pin and these four tasks, not a universal proof of language correctness.

## Appendix A · Input, submission and documentation hashes

The original manifests use absolute paths. For readability, paths here are relative to `$R` or prefixed by `$H/`.

### Staged inputs

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
```

### Files at handoff and close

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
f124c89763baf231bfabc166443491be9c5b7e6360cdc3b85fe261c1cea47d34  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
c24266debd0f2ff8a25c020d25980c6b234638519949a25f66ddc8890d56731c  work/generic_btree/main.grl
73b3b48944ab90f3e403c91e156c65c4dc316206e823bf64b92d8b51fffa3a23  work/http_server/main.grl
fed4433a167b9d0c64835ffae1a98351ec6256397b3cdd2186313e356d84cd02  work/zero_alloc_codec/main.grl
```

### All public documentation

```text
21fe0be0416ebb4d5db87d7ae6bef7dd632a7c87e06e94db3afcd72677844f83  $H/docs/composition-tables.md
71f712dfa5da123ee2657a4e74d7618c0bb7d3f6a9de08d81db6e36452efba0a  $H/docs/contracts-guide.md
7a6f4174b80d3cd3bf975d8844fc4b95b6a8298f466701c83775556b405cd625  $H/docs/defaults.md
dfd007accd4febe0a6dfb349e34fc4167892c85c0d2c01458a4d3be194564867  $H/docs/design-rules.md
1a788789e2a2fab420c92b30736ad58bda00a266d38367029bd5efdf29cb3d7f  $H/docs/ffi.md
4b8cb46c8f89914cfdf10ced6f2aa3e4a98148aebeb3987ea59801f0d1d98b90  $H/docs/packages.md
3da445721ae39a9752bd12af3e13c128f613b10fb96d48e79cbda2556c9670e0  $H/docs/reference.md
d07f2928053d70031de76000fc4c59abc3a62aeb8d124917b655311db3a733b9  $H/docs/style.md
74788b8be1778f02e0b18c0b54c0c421244374a2b4f3226b2926f912ae082f8b  _book_rendered/bindings.md
7c93f68373fca452b0c7fce4de0f9cb8d1a9b221d73774fbb6d6993976fe8797  _book_rendered/bytes-and-text.md
e80137fd172cb3150ea427c2e0a84a7c573a6a1d8e2080c2fa86e109e5f33ff3  _book_rendered/cheatsheet.md
d4dd3cf42f9b8d22bd9d2ac16e21c9c288e39a6064e5743012d0dcff5acc51b0  _book_rendered/cleanup-and-boundaries.md
f39885103a729880f8f9dd44bfcb56a7f4cb98f958cafd565b70a23a1972bd06  _book_rendered/closures.md
f4772319c4230eea307711f4fcdbb99bd7a5bb9b3619bef314fcae12046812e1  _book_rendered/collections.md
ff7ac66e11a28141178d53b7067a7f9115868ff0e4738cef0d6f3c7a95dbd511  _book_rendered/compile-time.md
ab3dfdea3863f8e174cc4992ee42c44e8cb33fc72b07754678f7dcdb1f52d3bb  _book_rendered/concurrency.md
14ea842d0b41e9dc16b65a835ac7b519d7ff240fb2b5b488f881400182e5c48b  _book_rendered/control-flow.md
c43cea025bcf4d33ba48f1dcf71e664453e3fcdbb71d0ed7b3cca573e252b2da  _book_rendered/enums-and-errors.md
3cba272ad22063a08cad6cf3c42defb73f64625f4e22a912f50c9d046d47c02a  _book_rendered/ffi.md
24129b9f709bd1864966bfdad5073460710878ff99975a082dad6ffb6ea27a13  _book_rendered/functions.md
5a7d22fe29c4fea98b8afcdf9511eaa57ac6e02c2e9894b687978c7a20f9a979  _book_rendered/generics.md
c91f2ebf22f91213f63357b7390c0c94ae092f6ae1c493ae5647d745c4ad02d2  _book_rendered/host-io.md
a2b620d0892366928940bca4f3db1112144313aad08fe6c0e1ad4bba4735e467  _book_rendered/hot-reload.md
90c19b5d4b73209050123b70c7fb07bef23486b1b53e20c4293202c2591cff93  _book_rendered/introduction.md
9cb1425cba477c7f53dd4c3f49f22bbb208111f9e554c6f2a374662631a3653e  _book_rendered/iteration.md
1d17bb2312d9f311010c8d9ae9fcf8af2054fbfb89ad693c2ea1da5d16d126cb  _book_rendered/methods.md
ad4c34c8edfba837d913481fccd05bc1df3ded926119f3d4a6f49df0109b94ce  _book_rendered/modules.md
1a53469519fd52f2d368640000439fac73d2e200ca11cfbf7c466b3bc4c43a40  _book_rendered/numbers.md
9e8c158c4b55b7f3ddac9bd749ad257f98962bf3fc29b7c79e1ef36deb888cea  _book_rendered/ownership.md
51794bd217f4d5ec622da43a84d96d0571a189c95e3ffa6fef3a771c43c35233  _book_rendered/packages.md
d93cdc2afc51ef22e4068335fd11306438d977d1c88db926fdefabc0eb59ea18  _book_rendered/performance.md
1580878a5d3c9a041e94734fbe546c6d0e6ed5bf099728f0c94d7ba48f91f6f6  _book_rendered/records-and-vectors.md
f35144c7239610144d39be9815d4cf3a94977390ce4d5859c1f425de6d9d41b9  _book_rendered/refinements.md
d4b70b8c4f3e177040b82ff238276831f958a5b8d0d53e91d83fa4d6dd438e00  _book_rendered/standard-library.md
e30f6f0ac2db0681f9aee24298e393a103d12c007dbb58109befcebc8fc8d6fe  _book_rendered/views.md
```

## Appendix B · Verbatim tester handoffs

These are the four `final_text` payloads in assignment order, with no corrections or reformatting. The surrounding separators and session labels are editorial. A tester’s PASS refers to that submission, not the gate. The integrity values below cover only the original UTF-8 bytes, excluding those separators.

| Hand-off | Bytes | SHA-256 |
|---|---:|---|
| `http_server` | 17,779 | `c3fc087f53eb9b4184068e7ccea734f9f481d6eb23367a144d40ca742d34e5f0` |
| `generic_btree` | 19,475 | `e45b267f224172c499ea114f3af0c3894b3ccdc7ae8d1f6f290e4879b3be32df` |
| `zero_alloc_codec` | 17,937 | `21edbc8031bcdfbb294fc19c21d2a388314490e35e75f8200c45408247b7eacc` |
| `clib_cli` | 18,318 | `8734108e5061f3838566cfad4c766fd095ac52b94df5b6cb8f57a1ea87343fb8` |

---

**http_server** · `01a2c1fc-7915-79b4-977b-feba4425d327`

## Handoff — PASS

Delivered the standalone submission at:

`/home/shulgin/grail/.work/p9-astra-t39/work/http_server/main.grl`

The submission is **97 lines, 3,285 bytes**, formatted and clean-checking with warnings denied. The work directory was initially empty and now contains only `main.grl`. All scratch files, test programs, build outputs and compiler cache remain in the designated temporary directory.

SHA-256:
```text
73b3b48944ab90f3e403c91e156c65c4dc316206e823bf64b92d8b51fffa3a23
```

### Requirements

| Requirement | Result |
|---|---|
| Bind `127.0.0.1:0` | Passed |
| Immediately print `LISTEN <port>` through piped stdout | Passed |
| Concurrent connections | Passed |
| `GET /health` → `200 OK`, `ok` | Passed |
| `GET /echo/<msg>` → `200 OK`, exact message bytes | Passed |
| `POST /shutdown` → `200 OK`, `bye` | Passed |
| Other routes → `404 Not Found`, `not found` | Passed |
| HTTP/1.1 framing, correct byte length, `Connection: close` | Passed |
| Stop accepting while draining existing connections | Passed |
| Graceful process exit with status 0 | Passed |
| Linear listener and stream cleanup | Compiler-checked and exercised under descriptor pressure |
| Formatting and warning-free checking | Passed |

## Implementation

The server uses the public `ip`, `socket` and `time` modules. Each accepted stream moves into a scoped green task. The listener remains owned by `main`, shared with the handlers by borrow.

The central accept loop is `main.grl:87–97`:

```grl
fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").expect("valid loopback address");
    listener := socket::bind(&addr, 0, false)?;
    defer listener.close().ignore();
    println(f"LISTEN {listener.port()}");
    task_scope([&listener] |scope| {
        while Ok(stream) := listener.accept(0) {
            scope.spawn([move stream, &listener] || serve(stream, &listener));
        }
    });
}
```

The shutdown branch at `main.grl:78–81` is deliberately simple:

```grl
} else if method == b"POST" && path == b"/shutdown" {
    // Wake accept without cancelling the tasks already serving other streams.
    listener.shutdown().ignore();
    reply(&stream, "200 OK", b"bye");
```

It does not cancel the enclosing task scope. The scope waits for outstanding handlers, including the shutdown handler, before the deferred listener close runs.

Each handler establishes its stream cleanup immediately:

```grl
mut stream := connection;
defer stream.close().ignore();
```

The request reader handles TCP fragmentation, including a header terminator split between reads. It also consumes a declared `Content-Length` body before responding. Responses use byte slices, avoiding character-count versus byte-count mistakes for UTF-8 echoes.

## Exact verification commands

Every remote command used the requested `borg.exec` host and work directory, with this prefix:

```sh
export H=/home/shulgin/grail/.work/gate4-b747687bb/checkout C=/home/shulgin/grail/.work/gate4-b747687bb/checkout/.work/native/a3dc45cf2e05dd7e3c548266/grail B=/home/shulgin/grail/.work/p9-astra-t39/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t39/work/http_server TASK=/home/shulgin/grail/.work/p9-astra-t39/tasks/http_server/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t39/tmp/http_server PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" PYTHONDONTWRITEBYTECODE=1
cd "$W" || exit 1
```

Initial inspection and cache setup:

```sh
nl -ba "$TASK"
ls -la "$W"
mkdir -p "$GRAIL_CACHE_DIR"
```

I consulted the supplied compiler help and allowlisted public documentation using `nl`, `sed` and `rg`.

### First compiler check

```sh
"$C" check main.grl --deny-warnings
```

Exit 0. Exact stdout:

```text
ok
```

Compiler progress on stderr:

```text
    Checking [10/18] clone
    Checking [11/18] vecs
    Checking [12/18] strings
    Checking [13/18] hash
    Checking [14/18] ip
    Checking [15/18] io
    Checking [16/18] socket
    Checking [17/18] time
    Checking [18/18] main
    Finished check in 1.02s (9 cached, 9 checked)
```

**The original handwritten implementation passed on its first check.** No source correction was needed.

### Formatting and initial build

```sh
set -e
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" build main.grl --deny-warnings -o "$TMPDIR/server" 2>&1
```

Exit 0. Output:

```text
formatted main.grl
   Compiling [10/18] clone
   Compiling [11/18] vecs
   Compiling [12/18] strings
   Compiling [13/18] hash
   Compiling [14/18] io
   Compiling [15/18] time
   Compiling [16/18] ip
   Compiling [17/18] socket
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/http_server/server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/http_server/server in 0.97s (9 cached, 9 compiled)
```

The formatter expanded compact guard clauses. The subsequent formatting check was silent.

### Initial runtime verification

```sh
timeout 15s python3 -u "$TMPDIR/test.py" "$TMPDIR/server"
timeout 15s python3 -u "$TMPDIR/cleanup.py" "$TMPDIR/server"
```

Both exited 0. The first run used ports `36407` and `43349`; the cleanup run used ports `36141` and `38653`. The incomplete request reached EOF at 3.002 seconds.

### Final uncached verification

Exact final command block:

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache 2>&1
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/final" 2>&1
timeout 15s python3 -u "$TMPDIR/test.py" "$TMPDIR/final"
timeout 15s python3 -u "$TMPDIR/cleanup.py" "$TMPDIR/final"
ls -la "$W"
sha256sum main.grl
```

Exit 0. Exact compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/http_server/final
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/http_server/final in 1.93s (1 compiled)
```

Exact final runtime test output:

```text
LISTEN 41187
routes, methods, 60k and UTF-8 byte lengths: pass
fragmentation and 70k split request body: pass
exit=0; no further stdout or stderr
LISTEN 38641
200 echoes with 24 client workers, 12 partial requests pending: pass
refused new connection, drained all 12 pending: pass
exit=0; no further stdout or stderr
LISTEN 45305
400 early disconnects incl. 200 resets, 400 health checks under fd limit <=128: pass
five malformed or oversized inputs closed, subsequent health OK
shutdown waited for its own request body: pass
exit=0; no further stdout or stderr
LISTEN 40463
incomplete request after shutdown got EOF at 3.003s
exit=0; no further stdout or stderr
```

Final directory and checksum output:

```text
total 4
drwxr-xr-x 1 shulgin shulgin   16 Dec 29 13:30 .
drwxr-xr-x 1 shulgin shulgin   96 Dec 29 13:27 ..
-rw-r--r-- 1 shulgin shulgin 3285 Dec 29 13:30 main.grl
73b3b48944ab90f3e403c91e156c65c4dc316206e823bf64b92d8b51fffa3a23  main.grl
```

## Runtime test coverage

The two original Python test harnesses remain in `$TMPDIR`, not the submission directory. They launch the compiled Grail executable and connect only to its reported loopback port.

### Exact wire responses

The harness receives through EOF and compares the entire response, not merely the status or body:

```python
def expect(sock,body,status=b'200 OK'):
    raw=bytearray()
    while chunk := sock.recv(16384):
        raw.extend(chunk)
    wire=(b'HTTP/1.1 '+status+b'\r\nContent-Length: '
          +str(len(body)).encode()
          +b'\r\nConnection: close\r\n\r\n'+body)
    assert raw==wire
```

Coverage included:

- Health and ordinary echoes.
- Empty echo suffix.
- `Grüße/東京` as UTF-8.
- Literal percent-encoded text and `+`.
- A 60,000-byte echo.
- Query strings.
- Wrong methods and near-miss paths, including `GET /shutdown`, `POST /health`, and `POST /shutdown/no`.
- Fragmented request lines and fragmented CRLF terminators.
- A 70,000-byte POST body with a mixed-case `Content-Length` header.

### Concurrency and graceful shutdown

The strongest functional test held 12 connections open, each with a nearly completed request. While those were stalled, 24 client workers completed 200 distinct echo requests.

Then:

1. A separate client issued `POST /shutdown`.
2. Its complete `bye` response was verified.
3. A new connection was required to fail with `ConnectionRefusedError`.
4. The process was required to still be alive.
5. The 12 pending clients sent the missing final CRLF.
6. All 12 received their respective exact responses and EOF.
7. The process exited with status 0 and no additional stdout or stderr.

Representative harness snippet:

```python
check(addr,b'POST /shutdown',b'bye')
refused(addr)
assert p.poll() is None

for s,msg in pending:
    s.sendall(b'\r\n')
    expect(s,msg)
```

This directly exercised the distinction between stopping acceptance and cancelling active handlers.

### Cleanup and failure paths

The cleanup harness limited the server's open-file descriptor allowance to at most 128:

```python
soft, hard = resource.getrlimit(resource.RLIMIT_NOFILE)
resource.setrlimit(resource.RLIMIT_NOFILE, (min(soft,128), hard))
```

It then exercised:

- 400 early disconnects, including 200 TCP resets.
- 400 interleaved successful health requests.
- Empty or incomplete malformed request lines.
- A malformed content length.
- An oversized incomplete header.
- A shutdown request whose body was delivered in two pieces.
- An incomplete request that remained connected during shutdown, including another byte sent after shutdown.

All passed. The incomplete client was bounded by the overall request deadline rather than restarting its timeout on each byte.

## Newcomer friction and candidate classification

**No compiler errors, compiler warnings, formatter failures, runtime crashes, failed assertions, failed checks, or compiler workarounds occurred.** The following are the actual areas of uncertainty I encountered while determining the implementation.

### 1. Choosing between `net`, `socket`, and `authority` — category: `none`

Initially I needed to determine which API supported binding specifically to loopback, ephemeral ports, timeouts and independently stopping acceptance.

Public references:

- `$B/standard-library.md:77–89` — directly distinguishes the three networking APIs.
- `$B/standard-library.md:98–110` — exact binding, acceptance, read and write signatures.
- `$H/docs/reference.md:1429–1442` — condensed authoritative signatures.

The documentation answered the question cleanly. The selected code worked immediately:

```grl
addr := ip::Ip::parse("127.0.0.1").expect("valid loopback address");
listener := socket::bind(&addr, 0, false)?;
```

No defect or documentation correction proposed.

### 2. Whether stdout needed an explicit flush — category: `none`

The brief explicitly requires flushed output. I initially looked for a flushing API.

Public references:

- `$B/host-io.md:26`.
- `$B/standard-library.md:434–436`.
- `$H/docs/reference.md:107`.

These explicitly say `print` and `println` are unbuffered. Therefore this is sufficient:

```grl
println(f"LISTEN {listener.port()}");
```

The piped-stdout harness observed the ready line before making any connection. No workaround was needed.

### 3. Graceful shutdown versus whole-scope cancellation — category: `doc`

This was the main conceptual friction, although the supplied documentation contained all the necessary facts.

Public references:

- `$B/concurrency.md:440–447` — dropped task handles do not prevent scope joining.
- `$B/concurrency.md:462–472` — cancellation versus listener shutdown.
- `$B/concurrency.md:474–505` — the longer nested scope/channel example.
- `$B/concurrency.md:508–521` — permitted task captures.
- `$B/standard-library.md:114–118,125–133` — listener shutdown semantics.
- `$H/docs/reference.md:1353–1362` — scoped task borrowing.

The concurrency chapter presents a comparatively complex channel/nested-scope example immediately after describing alternative mechanisms. As a newcomer, I initially considered whether that machinery or an atomic stop flag would be necessary.

For this use case, the substantially shorter pattern works:

```grl
task_scope([&listener] |scope| {
    while Ok(stream) := listener.accept(0) {
        scope.spawn([move stream, &listener] || serve(stream, &listener));
    }
});
```

With the handler calling:

```grl
listener.shutdown().ignore();
```

**Proposed documentation improvement:** add a minimal complete example of this direct borrowed-listener pattern alongside the existing nested-scope example. It would demonstrate acceptance, explicit stream ownership, the shared listener borrow, independent shutdown, and scope draining together.

This is a discoverability/example opportunity, not a missing capability or incorrect documented behavior.

### 4. Linear stream ownership, mutable reads and deferred close — category: `none`

The accepted stream must move into its handler, be mutable for reads, and be consumed exactly once on every exit path. I needed to confirm that these requirements compose without an explicit cleanup branch for each failure.

Public references:

- `$B/standard-library.md:162–186`.
- `$B/concurrency.md:508–521`.
- `$H/docs/reference.md:1434–1441`.
- `$H/docs/style.md:179–181`.

The following combination checked on the first attempt:

```grl
scope.spawn([move stream, &listener] || serve(stream, &listener));
```

```grl
mut stream := connection;
defer stream.close().ignore();
```

No ownership diagnostic or workaround was encountered. The deferred close was also exercised through early returns and disconnected peers.

### 5. Byte-slice methods and HTTP byte lengths — category: `none`

I wanted to avoid converting arbitrary request bytes into owned text or accidentally counting Unicode characters instead of bytes.

Public references:

- `$B/bytes-and-text.md:38–49,138–148`.
- `$H/docs/reference.md:205–220`.

The documented byte-slice operations worked directly:

```grl
Some((method, rest)) := line.split_once(b" ") else {
    return;
};
```

```grl
path := target[..target.find(b"?") ?? target.len()];
```

```grl
} else if Some(msg) := path.strip_prefix(b"/echo/") && method == b"GET" {
    reply(&stream, "200 OK", msg);
```

The 60,000-byte and multibyte UTF-8 cases both passed exact byte comparisons.

### 6. Bare `?? return;` in a unit-returning handler — category: `none`

I checked for an exact bare `?? return;` example. The public examples I found primarily demonstrated a return value, such as `?? return 0`, or other diverging statements.

Public references:

- `$B/enums-and-errors.md:78`.
- `$H/docs/reference.md:994–998`.
- `$H/docs/style.md:143–144`.

This source at `main.grl:63` compiled directly:

```grl
end := read_request(&mut stream, &mut buf) ?? return;
```

The documented general divergence rule was sufficient. The absence of the exact example did not become a blocker, so I would not classify it as a substantive documentation gap.

### 7. Ensuring incomplete clients do not prevent shutdown indefinitely — category: `none`

Per-read timeouts alone would allow an indefinitely slow sender to continually refresh its timeout. I selected a monotonic overall request deadline instead.

Public references:

- `$B/concurrency.md:504–506,549–558`.
- `$B/standard-library.md:125–133,243–264`.

Relevant code:

```grl
elapsed := start.elapsed_ms();
if elapsed >= REQUEST_MS {
    return None;
}
n := stream.read(buf, REQUEST_MS - elapsed) ?? return None;
```

Checking the elapsed time before subtracting prevents underflow and avoids accidentally passing a zero timeout, which denotes an indefinite wait.

The slow-client test confirmed EOF at approximately three seconds, including when another byte arrived during that interval.

No runtime defect was observed.

## Remaining risks and deliberate boundaries

These are submission-level boundaries, not claims about missing Grail capabilities.

- **Request size:** headers are bounded at 65,536 bytes. Larger incomplete headers cause the connection to close without an HTTP error response.
- **Request deadline:** the overall request-read budget is three seconds. A legitimate request slower than this will be closed, including during shutdown. This bounds the time an incomplete client can hold the server open.
- **Protocol scope:** this is a route-focused HTTP/1.1 server, not a complete general-purpose HTTP implementation. It handles CRLF-framed headers and content-length bodies. Chunked request decoding, `Expect: 100-continue`, persistent connections, pipelining, and comprehensive malformed-header validation are not implemented.
- **Echo interpretation:** the path suffix is echoed as received, excluding the query component. Percent escapes are not decoded. The brief did not specify URL-decoding policy.
- **Accept errors:** `while Ok(stream) := listener.accept(0)` exits on any acceptance error, not exclusively an intentional shutdown error. This was the simplest documented shutdown path, but unexpected listener-level failures could also terminate the accept loop.
- **Cleanup error reporting:** close and shutdown results are explicitly consumed with `.ignore()`. The compiler verifies handle consumption, and the low-descriptor test provides practical evidence against ordinary descriptor leakage. I did not perform independent heap-leak instrumentation or exhaustive scheduler verification.
- **Verification scope:** tested native builds on the designated remote host, both cached and uncached. I did not run release-mode, cross-platform, hidden evaluator, or external test suites.

No original input was modified, no additional submission files were created, and no separate handoff document was placed in the work directory.

---

**generic_btree** · `01a2c1fc-792e-749d-bd3b-48d5d1d0bee9`

## Handoff — PASS

Delivered the standalone submission at:

`/home/shulgin/grail/.work/p9-astra-t39/work/generic_btree/main.grl`

The submission is **193 lines, 5,413 bytes**. It passes formatting, warning-denied type checking, native compilation, release compilation, and execution. Both executables produce exactly the required output, with exit status 0 and empty stderr.

```text
OK u64=50 str=10 sorted=true
```

The work directory was originally empty and now contains only `main.grl`. All scratch sources, executables, captured output, and compiler cache remain under the designated `$TMPDIR`. No original inputs were modified.

## 1. Implementation

I implemented a genuine generic minimum-degree-2 B-tree (a 2-3-4 tree), rather than wrapping a library collection.

| Requirement | Implementation | Result |
|---|---|---|
| `BTree<K: order::Ord, V>` | `main.grl:90–95` | Pass |
| `new()` | `96–98` | Pass |
| `len(&self) -> u64` | `100–102` | Pass |
| `insert(&mut self, key: K, value: V) -> V?` | `61–75`, `104–116` | Pass |
| `get(&self, key: &K) -> (&V)?` | `36–45`, `118–120` | Pass |
| In-order traversal | `77–87`, `122–127` | Pass |
| Natural generic comparisons | `25–34`, `130–137` | Pass |
| Required numeric-key tests | `140–165` | Pass |
| Required string-key tests | `167–191` | Pass |
| Exact output | `192` | Pass |

Each node owns a vector of key/value entries and a vector of child nodes. Insertions split overflowing children on the way back up the search path. A root split creates a new root, preserving equal leaf depths.

The comparison code uses the requested natural operators directly:

```grl
fn locate(&self, key: &K) -> (u64, bool) {
    for i, entry in &self.entries {
        if entry.key < key {
            continue;
        }
        // Ord can tie even if == is false (two floating-point NaNs).
        return (i, entry.key == key || !(key < entry.key));
    }
    (self.entries.len(), false)
}
```

The additional ordering-equivalence check handles the documented floating-point NaN case. There are no manual `ops::Eq::eq` or `order::less` calls.

Overwrites move out the previous value without requiring `V: Copy` or `V: Clone`:

```grl
if found {
    return Some(mem::replace(&mut self.entries[i].value, value));
}
```

Traversal returns borrowed keys instead of cloning them:

```grl
fn in_order<a>(&a self) -> []&a K {
    mut keys: []&a K = [];
    keys.reserve(self.size);
    self.root.collect(&mut keys);
    keys
}
```

The final output uses the actual lengths and computed ordering result:

```grl
sorted := strictly_sorted(&num_keys) && strictly_sorted(&word_keys);
assert(sorted);
println(f"OK u64={numbers.len()} str={words.len()} sorted={sorted}");
```

## 2. Exact final verification commands and results

All commands were executed through the requested `borg.exec` remote host and work directory, with the supplied shell prefix prepended verbatim on every call:

```sh
export H=/home/shulgin/grail/.work/gate4-b747687bb/checkout C=/home/shulgin/grail/.work/gate4-b747687bb/checkout/.work/native/a3dc45cf2e05dd7e3c548266/grail B=/home/shulgin/grail/.work/p9-astra-t39/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t39/work/generic_btree TASK=/home/shulgin/grail/.work/p9-astra-t39/tasks/generic_btree/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t39/tmp/generic_btree PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" PYTHONDONTWRITEBYTECODE=1
cd "$W" || exit 1
```

### Formatting, clean check, native build and exact-output verification

```sh
set -e
"$C" fmt "$TMPDIR/final.grl" 2>&1
test ! -e main.grl
cp "$TMPDIR/final.grl" main.grl
"$C" fmt --check main.grl 2>&1
"$C" check main.grl --no-cache --deny-warnings 2>&1
"$C" build main.grl --deny-warnings -o "$TMPDIR/main" 2>&1
printf 'OK u64=50 str=10 sorted=true\n' >"$TMPDIR/expected"
"$TMPDIR/main" >"$TMPDIR/stdout" 2>"$TMPDIR/stderr"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
cat "$TMPDIR/stdout"
```

Exact compiler and program output:

```text
ok
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/generic_btree/main (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/generic_btree/main in 0.10s (12 cached, 1 compiled)
OK u64=50 str=10 sorted=true
```

**Exit status: 0.** Both formatting commands were silent on the final source. The two output-comparison checks were silent and successful. The type check was explicitly uncached and denied warnings.

### Uncached release build and exact-output verification

```sh
set -e
"$C" build main.grl --release --no-cache --deny-warnings -o "$TMPDIR/release" 2>&1
"$TMPDIR/release" >"$TMPDIR/release.out" 2>"$TMPDIR/release.err"
cmp "$TMPDIR/expected" "$TMPDIR/release.out"
test ! -s "$TMPDIR/release.err"
cat "$TMPDIR/release.out"
ls -A "$W"
```

Exact output:

```text
     Codegen [ 1/16] release.s.ll
     Codegen [ 2/16] release.s.ll
     Codegen [ 3/16] release.s.ll
     Codegen [ 4/16] release.s.ll
     Codegen [ 5/16] release.s.ll
     Codegen [ 6/16] release.s.ll
     Codegen [ 7/16] release.s.ll
     Codegen [ 8/16] release.s.ll
     Codegen [ 9/16] release.s.ll
     Codegen [10/16] release.s.ll
     Codegen [11/16] release.s.ll
     Codegen [12/16] release.s.ll
     Codegen [13/16] release.s.ll
     Codegen [14/16] release.s.ll
     Codegen [15/16] release.s.ll
     Codegen [16/16] release.s.ll
    Finished release.s.ll in 0.21s (16 compiled)
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/generic_btree/release
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/generic_btree/release in 3.29s (1 compiled)
OK u64=50 str=10 sorted=true
main.grl
```

**Exit status: 0.** The final `main.grl` line is from the directory listing, not the program.

## 3. Additional testing

I built a separate temporary Grail stress harness, using the same tree implementation and sorting helper. It is not part of the submitted directory.

### Stress cases

| Case | Result |
|---|---|
| 4,096 ascending numeric keys | Pass; height 11 |
| 4,096 descending numeric keys | Pass; height 8 |
| 4,096 permuted numeric keys | Pass; height 8 |
| Overwrite every key in each of those trees | Pass |
| Verify every previous value, replacement, and missing intervening key | Pass |
| Check node occupancy, child counts, and equal leaf depths | Pass |
| Check traversal length, strict ordering, and exact numeric sequence | Pass |
| 512 owned string keys with owned string values and common prefixes | Pass |
| Overwrite and retrieve all 512 string values | Pass |
| Floating-point keys including NaN insertion, overwrite, retrieval, and traversal | Pass |

The temporary structural validator was:

```grl
fn height<K: order::Ord, V>(node: &Node<K, V>) -> u64 {
    n := node.entries.len();
    assert(n >= 1 && n <= 3);
    if node.children.is_empty() {
        return 1;
    }
    assert(node.children.len() == n + 1);
    h := height(&node.children[0]);
    for i in 1..node.children.len() {
        assert(height(&node.children[i]) == h);
    }
    h + 1
}
```

The permuted stress sequence used `(i * 197 + 73) % 4096`, then doubled the index so odd keys could be tested as misses.

The NaN edge case used:

```grl
nan := f64::from_bits(0x7ff8000000000000);
mut floats := BTree<f64, u64>::new();
assert(floats.insert(1.0, 0).is_none());
assert(floats.insert(nan, 1).is_none());
assert(floats.insert(-2.0, 2).is_none());
assert(floats.insert(3.0, 3).is_none());
assert(floats.insert(nan, 4).expect("NaN overwrite") == 1);
assert(floats.len() == 4 && floats.get(&nan).expect("NaN key").* == 4);
```

Exact stress build/run commands, following the same prefix:

```sh
cd "$TMPDIR" || exit 1
"$C" build stress.grl --deny-warnings -o "$TMPDIR/stress" 2>&1 && "$TMPDIR/stress"
```

Exact output:

```text
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/generic_btree/stress (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/generic_btree/stress in 0.18s (12 cached, 1 compiled)
mode 0: size=4096 height=11
mode 1: size=4096 height=8
mode 2: size=4096 height=8
owned strings OK
float ties OK
```

**Exit status: 0.**

The only subsequent submission change was in `main()` to calculate and interpolate the `sorted` boolean rather than print the literal `true` after separate assertions. The tree implementation and traversal were unchanged.

### Earlier development checks

The initial one-key probe passed on its first check:

```sh
cd "$TMPDIR" || exit 1
cat tree.grl probe.grl >draft.grl
"$C" check draft.grl --deny-warnings
```

The probe was:

```grl
fn main() {
    mut t := BTree<u64, string>::new();
    assert(t.insert(2, "b").is_none());
    assert(t.get(&2).expect("missing") == "b");
    assert(t.in_order().len() == t.len());
}
```

Compiler stdout:

```text
ok
```

Compiler progress:

```text
    Checking [ 4/13] bytes
    Checking [ 5/13] order
    Checking [ 6/13] ops
    Checking [ 7/13] clone
    Checking [ 8/13] errs
    Checking [ 9/13] vecs
    Checking [10/13] io
    Checking [11/13] default
    Checking [12/13] mem
    Checking [13/13] main
    Finished check in 0.36s (3 cached, 10 checked)
```

The first full version also passed on its first check, build, and run:

```sh
cd "$TMPDIR" || exit 1
cat tree.grl examples.grl >full.grl
"$C" check full.grl --deny-warnings 2>&1 && "$C" build full.grl --deny-warnings -o "$TMPDIR/full" 2>&1 && "$TMPDIR/full"
```

Exact output:

```text
    Checking [13/13] main
    Finished check in 0.04s (12 cached, 1 checked)
ok
   Compiling [ 1/13] runtime
   Compiling [ 2/13] core
   Compiling [ 3/13] scalar
   Compiling [ 4/13] bytes
   Compiling [ 5/13] order
   Compiling [ 6/13] clone
   Compiling [ 7/13] errs
   Compiling [ 8/13] default
   Compiling [ 9/13] io
   Compiling [10/13] ops
   Compiling [11/13] vecs
   Compiling [12/13] mem
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/generic_btree/full (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/generic_btree/full in 0.52s (0 cached, 13 compiled)
OK u64=50 str=10 sorted=true
```

Formatting the earlier draft:

```sh
cd "$TMPDIR" || exit 1
cp full.grl main.grl
"$C" fmt main.grl 2>&1 && "$C" fmt --check main.grl 2>&1
```

Output:

```text
formatted main.grl
```

The formatter expanded the long string-key vector literal into a multiline literal. The subsequent check passed silently.

## 4. Newcomer friction and candidate classification

**I encountered zero Grail compiler errors, zero Grail warnings, zero runtime assertion failures, and zero failed formatting checks.** I did encounter several points that needed documentation lookup, detailed below. I would not manufacture a bug report for them.

All documentation references below are to the permitted rendered chapters under `$B` or permitted public documents under `$H/docs`.

### A. Generic operator availability

**Primary category: none.**

My first concern was whether `K: order::Ord` genuinely implied equality and whether comparisons could mix an owned field and a borrowed generic parameter without moving the key.

The relevant working expressions are:

```grl
entry.key < key
entry.key == key
key < entry.key
```

References:

- `$B/generics.md:9–19` — importing the module for a qualified bound.
- `$B/generics.md:235–250` — borrowing operator operands, generic operators, and `Ord` implying `Eq`.
- `$H/docs/reference.md:668–675` — operators on references, fields, and indexed elements.

The documentation answered the concern directly. Both required types and the additional types worked without manual interface calls or extra bounds. No workaround was necessary.

### B. Floating-point equality versus ordering equivalence

**Primary category: none.**

This was the main semantic subtlety. A naïve implementation that only tests `==` after finding the first non-less key can mishandle NaN keys, even though floating-point types satisfy `Ord`.

References:

- `$B/generics.md:243–248` — explicitly distinguishes IEEE equality from the total order and discusses ordered-tree equivalence.
- `$H/docs/reference.md:766` — total ordering for floating-point values.
- `$H/docs/reference.md:134` — floating-point types and `from_bits`.

I incorporated the ordering tie test into `locate` and verified it with the temporary floating-point harness. This is documented language behavior, not a bug or an operator-resolution workaround.

### C. Recursive generic node representation

**Primary category: none.**

I needed to establish whether recursive generic nodes required explicit boxing, and whether vectors of owned child records were sufficient.

```grl
struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}
```

References:

- `$B/records-and-vectors.md:35–45` — inline record storage and vector-provided recursive indirection.
- `$B/generics.md:140–143` — restrictions on expanding recursive generic specialization.
- `$H/docs/reference.md:916` — dropping recursive structures.

The direct recursive vector representation worked immediately. No `Box`, arena, raw pointer, or `unsafe` code was needed.

### D. Moving owned records during splits and overwrites

**Primary category: none.**

I was initially uncertain how to split vectors while retaining ownership of the separator and how to return an existing move-only value from an indexed record.

Working split operations:

```grl
left := &mut self.children[i];
mut right := Node<K, V>::new();
right.entries = left.entries.split_off(DEGREE);
if !left.children.is_empty() {
    right.children = left.children.split_off(DEGREE);
}
median := left.entries.remove(DEGREE - 1);
self.entries.insert(i, median);
self.children.insert(i + 1, right);
```

References:

- `$B/records-and-vectors.md:56–76` — vector insertion, removal, and splitting.
- `$H/docs/reference.md:180–186` — ownership and bounds of vector operations.
- `$B/ownership.md:122–123`, `215–218` — `mem::replace`, `take`, and `swap`.
- `$H/docs/style.md:238–252` — ending loans, repeated access to places, replacement, indexed projections.

The documented operations composed correctly, including mutation through the borrowed child and subsequent insertion into the parent's child vector. No artificial borrowing scopes or cloning workaround was necessary.

### E. Borrowed traversal, lifetime syntax, and reference indexing

**Primary category: none.**

This required the most language-specific reading. In particular, the spelling of a returned vector of borrowed generic keys and the extra reference layer obtained from indexing were not syntax I would confidently guess as a newcomer.

Working signatures:

```grl
fn collect<a>(&a self, keys: &mut []&a K)
fn in_order<a>(&a self) -> []&a K
fn strictly_sorted<K: order::Ord>(keys: &[&K]) -> bool
```

Working comparison:

```grl
keys[i - 1].* < keys[i].*
```

References:

- `$B/ownership.md:296–314` — contains the relevant in-order traversal pattern and explains how to dereference an indexed vector of references.
- `$H/docs/reference.md:172–179` — slice and vector-reference spelling.
- `$H/docs/reference.md:839–843` — lifetime syntax and receiver elision.
- `$B/methods.md:48–55` — automatic receiver borrowing and generic implementations.
- `$H/docs/style.md:145–150` — optional references and lifetime elision.

The ownership chapter was particularly helpful here. Following its explicit example succeeded on the first attempt. I did not need a lifetime workaround.

### F. Generic associated constructors and affine values

**Primary category: none.**

I confirmed the correct placement of type arguments before writing constructors:

```grl
Node<K, V>::new()
BTree<u64, string>::new()
BTree<string, u64>::new()
```

References:

- `$B/generics.md:72–80` — generic constructor syntax and inference constraints.
- `$B/generics.md:100–118` — affine type parameters and `Copy`.
- `$H/docs/reference.md:639–655` — generic specialization, argument spelling, and bounds.
- `$B/enums-and-errors.md:347–353` — non-consuming option predicates.

The non-consuming `old.is_none()` followed by returning `old` worked correctly for an owned `string`. No additional bounds were introduced.

### G. Choice of traversal API and avoidance of library shortcut

**Primary category: none.**

The task requires an in-order method but does not prescribe whether it should return keys, pairs, or invoke a callback. I chose an owned vector of borrowed keys, which supports the required sorting assertions without copying any stored key.

The public documentation also describes a standard-library ordered map at `$B/collections.md:218–258`. I did **not** use it to implement the submission. The task specifically asks for an implementation, and the submitted tree performs its own searching, promotion, splitting, and traversal.

The task's latitude here is reasonable rather than a documentation defect.

### H. Formatting and command-line behavior

**Primary category: none.**

The compiler's help documented explicit `-o`, `--no-cache`, `--deny-warnings`, and `fmt --check` options. These worked as advertised. `$B/cheatsheet.md:168` also describes formatter behavior.

The earlier draft needed normal formatting of its long vector literal. The formatter performed that automatically, and the subsequent formatting check was clean. There was no formatter instability.

I used `build -o` plus direct execution rather than a default-output command to respect the isolated-output requirement.

### I. One non-Grail orchestration warning

**Primary category: none (not attributable to Grail).**

For completeness, one documentation-search forwarding call produced the following warning from the orchestration runtime, not the remote compiler:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

It arose from quoting an `rg` search pattern in the forwarding string. The remote search completed successfully with exit 0. I used raw forwarding strings for subsequent regex-containing commands. This did not affect any Grail source, compilation, check, or test.

There were no other observed errors or warnings.

## 5. Remaining risks and scope

- The tree is intentionally minimum-degree 2, not configurable at runtime. That satisfies the requested degree requirement.
- The traversal allocates O(n) storage for borrowed keys; it is not a streaming iterator. The task does not require streaming.
- The tree implements the required operations, not deletion or rebalancing after deletion.
- The stress tests provide substantial evidence of correct splitting, ordering, ownership, and replacement, but are not an exhaustive proof for every user-defined `Ord` implementation or arbitrary tree size.
- Testing was native on the supplied host, including an uncached release build. I did not perform cross-platform, memory-instrumented, or interpreter-only verification.
- I found **no unresolved Grail bug, limitation, poor diagnostic, or documentation gap** blocking or materially impairing this task. The supplied public documentation was sufficient throughout.

**Final assessment:** the standalone submission is complete, formatted, warning-clean, tested, and ready for evaluation.

---

**zero_alloc_codec** · `01a2c1fc-7942-762e-a4de-c27ee5f435d8`

## Handoff — completed and verified

**Submission:** `/home/shulgin/grail/.work/p9-astra-t39/work/zero_alloc_codec/main.grl`

The submission is standalone, formatted, and passes the compiler with warnings denied. The work directory initially contained no inputs and now contains only `main.grl` (3,510 bytes). All scratch sources, executable outputs, and captured test results are in the designated `$TMPDIR`.

Actual stdout, verified byte-for-byte:

```text
OK roundtrip=3 errors=4
```

**Exit status: 0.** Exactly 24 stdout bytes, including the terminating newline, and zero stderr bytes. This was independently verified with the development build, release build, and checking interpreter.

## 1. Implementation

All requirements in `$TASK:3–7` are implemented.

| Requirement | Implementation | Result |
|---|---|---|
| Typed `Kind` and checked conversion | `main.grl:1–5,63–64` | Pass |
| Payload-bearing `Packet` and `CodecErr` | `main.grl:7–19` | Pass |
| `$no_alloc` encoder | `main.grl:26–56` | Pass |
| `$no_alloc` decoder | `main.grl:58–84` | Pass |
| Stack `[64]u8` round-trip verification | `main.grl:86–110` | Pass |
| Four specified malformed-input cases | `main.grl:112–119` | Pass |
| Exact output | `main.grl:122–125` | Pass |

Wire layout:

| Packet | Bytes | Layout |
|---|---:|---|
| Ping | 5 | `01` + big-endian `u32` |
| Data | 8 | `02` + big-endian `u32` + big-endian `u16` + `u8` |
| Ack | 6 | `03` + big-endian `u32` + boolean byte |

The encoder checks capacity before writing anything. The decoder validates the kind before requiring the rest of the header, so even a one-byte unknown kind produces `BadKind`, not `TooShort`.

The verification checks both the decoded packet and independently specified expected wire bytes. For example:

```grl
roundtrip(
    &mut buf,
    Packet::Data { seq: 0x89abcdef, len: 0x1234, tag: 0xfe },
    b"\x02\x89\xab\xcd\xef\x12\x34\xfe"
);
```

This also catches an encoder and decoder that accidentally agree on the wrong byte order.

## 2. Commands and verification results

Every command was executed on `archlinux` through the specified `borg.exec` wrapper, with the exact supplied shell prefix and working directory. Commands below omit only that common prefix.

### Formatting and checking

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --deny-warnings --no-cache
```

The initial formatter printed:

```text
formatted main.grl
```

The final formatting check was silent and exited 0.

After resolving the inference issue described below, cached checking produced:

```text
    Checking [7/7] main
    Finished check in 0.01s (6 cached, 1 checked)
ok
```

Final uncached checking produced:

```text
ok
```

Both passed with warnings denied.

### Development build

```sh
"$C" build main.grl -o "$TMPDIR/codec" --deny-warnings
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
"$TMPDIR/codec" > "$TMPDIR/actual" 2> "$TMPDIR/errors"
cmp "$TMPDIR/expected" "$TMPDIR/actual"
test ! -s "$TMPDIR/errors"
```

Compiler output:

```text
   Compiling [1/7] runtime
   Compiling [2/7] core
   Compiling [3/7] scalar
   Compiling [4/7] bytes
   Compiling [5/7] order
   Compiling [6/7] ops
   Compiling [7/7] main
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/zero_alloc_codec/codec (7 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/zero_alloc_codec/codec in 0.20s (0 cached, 7 compiled)
```

Build, execution, exact comparison, and empty-stderr check all passed.

### Checking interpreter and release build

```sh
cd "$TMPDIR" || exit 1
"$C" run --check "$W/main.grl" > checked.out 2> checked.err
cmp expected checked.out
"$C" build "$W/main.grl" --release --deny-warnings -o "$TMPDIR/codec-release"
./codec-release > release.out 2> release.err
cmp expected release.out
test ! -s release.err
```

Release compiler output:

```text
   Compiling [1/7] runtime
   Compiling [2/7] core
   Compiling [3/7] scalar
   Compiling [4/7] bytes
   Compiling [5/7] order
   Compiling [6/7] ops
   Compiling [7/7] main
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/zero_alloc_codec/codec-release (7 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/zero_alloc_codec/codec-release in 2.25s (0 cached, 7 compiled)
```

Final combined audit:

```sh
cd "$TMPDIR"
for f in actual checked.out release.out; do cmp expected "$f"; done
for f in errors checked.err release.err; do test ! -s "$f"; done
wc -c actual checked.out release.out errors checked.err release.err
```

Exact output:

```text
24 actual
24 checked.out
24 release.out
 0 errors
 0 checked.err
 0 release.err
72 total
```

### Allocation-effect verification

```sh
"$C" check main.grl --report effects
```

Exact compiler output:

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared) [3 callers]
  $no_alloc: main::encode -> [u8]::store_u16_be (inferred, not declared) [3 callers]
  $no_alloc: main::decode -> [u8]::load_u32_be (inferred, not declared) [3 callers]
  $no_alloc: main::decode -> [u8]::load_u16_be (inferred, not declared) [3 callers]
published summaries: non-std modules (computed effects, format 31; 0 = absent, 1 = may happen; execution = hazard bitmask, nondeterministic = reason code)
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via verify block-via rt_print_seq promises no_alloc
  main::Packet::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
  main::CodecErr::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
```

**Every reported submitted function has `alloc 0`**, including both derived equality implementations. In fact, the entire submitted `main` is declared `$no_alloc`, beyond the minimum requested scope.

### Additional boundary testing

I generated a separate `$TMPDIR/bounds.grl` by taking the submission up to, but excluding, its `main`:

```sh
cd "$TMPDIR"
sed '/^\$no_alloc fn main()/,$d' "$W/main.grl" > bounds.grl
```

I appended a temporary `$no_alloc` test harness and ran:

```sh
"$C" check bounds.grl --deny-warnings --no-cache
"$C" build bounds.grl --deny-warnings -o "$TMPDIR/bounds"
./bounds
"$C" run --check bounds.grl
```

Exact output:

```text
ok
   Compiling [7/7] main
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/zero_alloc_codec/bounds (7 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/zero_alloc_codec/bounds in 0.09s (6 cached, 1 compiled)
OK boundaries
OK boundaries
```

These extra tests covered:

- All 256 possible one-byte input values: the three recognized kinds must give `TooShort`; every other value must give `BadKind` with the original byte.
- Zero and maximum integer fields.
- Both boolean values.
- Six valid packet vectors with exact-fit output buffers.
- Every shorter input prefix and undersized output capacity for those six vectors.
- No modification of an undersized output buffer.
- An unchanged sentinel byte immediately after the encoded frame.
- Decoding a valid packet from a buffer containing additional trailing bytes.

Representative temporary harness code:

```grl
for i in n {
    match encode(&pkt, &mut out[..i]) {
        Err(e) => assert(e == CodecErr::BufferFull),
        Ok(_) => panic("undersized output accepted"),
    }
    assert(out == blank);
    match decode(wire[..i]) {
        Err(e) => assert(e == CodecErr::TooShort),
        Ok(_) => panic("truncated packet accepted"),
    }
}
```

The temporary harness is not part of the submission.

## 3. Friction, errors, and candidate findings

### Candidate 1 — Enum shorthand loses its expected type at a local function call

**Proposed primary category: `bug`**

This was the only Grail compiler rejection encountered during implementation.

I used local helpers inside `verify`, consistent with the style guide, and initially passed enum constructors using the documented leading-dot shorthand.

Original source fragment:

```grl
$no_alloc fn verify() {
    fn roundtrip(buf: &mut [u8], pkt: Packet, wire: &[u8]) {
        // ...
    }

    mut buf: [64]u8 = [0; 64];
    roundtrip(&mut buf, .Ping(0x12345678), b"\x01\x12\x34\x56\x78");
}
```

Command:

```sh
"$C" fmt main.grl && "$C" check main.grl --deny-warnings
```

Exact diagnostic:

```text
error[E0021]: cannot infer the enum for `.Ping`: write `Enum::Ping`, or use it where an enum value is expected
   --> main.grl:104:25
    |
104 |     roundtrip(&mut buf, .Ping(0x12345678), b"\x01\x12\x34\x56\x78");
    |                         ^
```

The accompanying checker progress output was:

```text
    Checking [4/7] bytes
    Checking [5/7] order
    Checking [6/7] ops
    Checking [7/7] main
      Failed main in 0.02s
```

Exit status: 1.

I isolated the issue from the codec, allocation effects, mutable slices, and derived equality.

**Minimal reproducer — `$TMPDIR/local.grl`:**

```grl
enum Packet { Ping(u32) }
fn main() {
    fn take(p: Packet) {}
    take(.Ping(7));
}
```

```sh
cd "$TMPDIR"
"$C" check local.grl --no-cache --deny-warnings
```

Exact output:

```text
error[E0021]: cannot infer the enum for `.Ping`: write `Enum::Ping`, or use it where an enum value is expected
 --> local.grl:4:10
  |
4 |     take(.Ping(7));
  |          ^
```

Exit status: 1.

**Control A — explicitly qualified constructor:**

```grl
enum Packet { Ping(u32) }
fn main() {
    fn take(p: Packet) {}
    take(Packet::Ping(7));
}
```

```sh
"$C" check qualified.grl --no-cache --deny-warnings
```

Output: `ok`, exit 0.

**Control B — same shorthand, but file-level function:**

```grl
enum Packet { Ping(u32) }
fn take(p: Packet) {}
fn main() {
    take(.Ping(7));
}
```

```sh
"$C" check outer.grl --no-cache --deny-warnings
```

Output: `ok`, exit 0.

Relevant public documentation:

- `$B/enums-and-errors.md:43–44`: says that wherever the enum type is already known, including a parameter, a variant can be written with a leading dot.
- `$B/enums-and-errors.md:121–128`: demonstrates passing `.Square(4)`, `.Circle(1)`, and `.Empty` to an explicitly typed function parameter.
- `$B/functions.md:51–54`: describes moving between local and top-level functions.
- `$B/closures.md:47–51,136–143`: describes local functions as named closures, including non-capturing functions and their relationship to file-level functions.
- `$H/docs/reference.md:619–623`: documents local function declarations.
- `$H/docs/style.md:155`: specifically recommends a local function for a helper used by one function.

**Why I classify this as a bug:** the parameter is explicitly typed `Packet`, and merely moving the function declaration outside `main` makes the shorthand work. The same constructor and parameter type are involved. The diagnostic suggests using the constructor where an enum value is expected, but that is already the apparent context.

I cannot establish the internal cause without inspecting the implementation, which I did not do.

**Workaround used:** explicitly qualify `Packet::Ping`, `Packet::Data`, `Packet::Ack`, and the `CodecErr::...` arguments at the local helper call sites. Leading-dot patterns in `match` remain fine.

The workaround is confined to constructor spelling and does not change semantics or allocation behavior.

### Candidate 2 — Checked typed-enum conversion still reports a possible panic in `decode`

**Proposed primary category: `none` — documented behavior, not a defect for this brief.**

The allocation report showed `panic 1` for the decoder even though the input byte is checked through `Kind::from_u8`.

Relevant submission fragment:

```grl
raw := buf[0];
kind := Kind::from_u8(raw) ?? return CodecErr::BadKind(raw);
if buf.len() < HEADER_LEN {
    return CodecErr::TooShort;
}
seq := buf.load_u32_be(1);
match kind {
    .Ping => Packet::Ping(seq),
    // .Data and .Ack handled explicitly
}
```

I investigated with:

```sh
"$C" check main.grl --report effects:panic:main::decode
```

Exact output:

```text
offending call paths for $no_panic from main::decode (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::decode -> rt_abort
     at: main.grl:69
     note: defensive invalid-discriminant guard on integer-backed enum match (replace the last named arm with `_` or use an untyped enum)
```

Relevant public documentation:

- `$H/docs/reference.md:258–266`: explicitly describes this defensive invalid-discriminant guard and its effect on `$no_panic`.
- `$B/enums-and-errors.md:46–49`: checked typed-enum conversion and zero allocation.
- `$B/refinements.md:265–289`: distinguishes no-allocation from no-panic guarantees.

I kept the three named arms rather than replacing `.Ack` with `_`. This preserves explicit exhaustiveness and the brief does not require `$no_panic`. All 256 one-byte inputs were tested successfully. The report identifies the defensive enum guard, not an unguarded packet read.

There is a possible ergonomic opportunity for greater flow sensitivity following checked enum construction, but the currently observed behavior is documented. I would not file this as a compiler bug on the evidence available.

### Candidate 3 — Wire-format details left unspecified

**Proposed primary category: `none` — task-level interpretation, not a Grail problem.**

`$TASK:4–6` specifies the field types, big-endian format, and four malformed cases, but does not state:

- Whether boolean values other than 0 and 1 are invalid on decode.
- Whether trailing bytes must be rejected.
- Whether `Data.len` implies any additional payload bytes beyond the declared fields.

I chose:

- Encode booleans as exactly `0` or `1`; decode zero as false and nonzero as true.
- Decode one complete leading packet and tolerate trailing bytes.
- Treat `Data.len` as its declared scalar field, not as a request to read an additional variable-sized payload. `Packet::Data` contains no payload buffer.

These choices fit the specified types and error vocabulary. They are the only wire-format assumptions worth confirming if this were to become an interoperability specification.

### Candidate 4 — Remote orchestration string-escaping warning

**Proposed primary category: `none` — my orchestration quoting mistake, unrelated to Grail.**

One documentation-search call used a non-raw Python forwarding string containing a regex escape. The forwarding runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote documentation search itself succeeded. I used raw forwarding strings subsequently. No project source or compiler result was affected.

No other compiler errors, warnings, runtime failures, formatting problems, or suspected language defects were encountered.

## 4. Documentation that worked particularly well

The following allowed public references were sufficient to implement the codec without reading other project material.

| Public reference | What it established |
|---|---|
| `$B/bytes-and-text.md:239–253` | Empty nonallocating byte slices and endian-aware integer reads/writes |
| `$H/docs/reference.md:190–204` | Exact big-endian method signatures and bounds requirements |
| `$B/records-and-vectors.md:279–304` | Fixed-array initialization, borrowing, slicing, and allocation-free stack representation |
| `$B/views.md:114–127` | Slice equality and exclusive-reference reborrowing |
| `$B/enums-and-errors.md:219–227,473–483` | Result matching and copying scalar payloads through shared references |
| `$H/docs/reference.md:253–261,759–765` | Struct variants, typed discriminants, and derived equality |
| `$H/docs/reference.md:101–106` | Integer literals and arbitrary byte-string escapes |
| `$B/refinements.md:275–289` | Allocation verification, constant byte strings, `assert`, literal `panic`, and `.expect` |
| `$H/docs/reference.md:1153` | Transitive `$no_alloc` guarantee |
| `$H/docs/style.md:25,117–155` | Formatting, guard clauses, tail expressions, and local helpers |

The built-in endian helpers were especially useful. The implementation needed no imports, unsafe code, heap-backed containers, custom byte-shifting routines, or external dependencies.

## 5. Remaining risks and final state

- No known failing requirement remains.
- Zero allocation is verified by the compiler's checked effect system and its explicit effect report. I did not perform independent runtime allocator instrumentation.
- The decoder is not certified `$no_panic`; the documented defensive typed-enum guard is reported separately above.
- The extra tests cover all possible kind bytes and all length boundaries for representative packets, not every possible combination of all payload integers.
- No hidden tests were accessed or run.

Final directory audit:

```text
total 4
drwxr-xr-x 1 shulgin shulgin   16 Dec 29 13:30 .
drwxr-xr-x 1 shulgin shulgin   96 Dec 29 13:27 ..
-rw-r--r-- 1 shulgin shulgin 3510 Dec 29 13:30 main.grl
```

All work was performed using the specified remote shell mechanism. No git operations, network research, delegation, implementation inspection, or non-allowlisted project reads were used. No handoff file was written into the submission directory.

**Final verdict: PASS.** The standalone submission is ready for evaluation.

---

**clib_cli** · `01a2c1fc-7951-7fff-bf84-039c032483a3`

## Handoff — completed successfully

**Submission:** `/home/shulgin/grail/.work/p9-astra-t39/work/clib_cli/main.grl`

The standalone Grail implementation is formatted, passes checking with warnings denied, builds in both normal and release configurations, and passes all 17 functional cases in each configuration.

| Check | Result |
|---|---|
| Formatting | PASS |
| Type checking | PASS |
| Uncached checking with `--deny-warnings` | PASS |
| Native build | PASS |
| Release build | PASS |
| Normal executable | 17/17 PASS |
| Release executable | 17/17 PASS |
| Normal versus release output comparison | Identical |
| Original input integrity | PASS |
| Submission directory cleanliness | PASS |

No Grail compiler errors, warnings, runtime crashes, or incorrect checksum results were encountered.

## 1. Submitted source

The complete formatted `main.grl` is 32 lines:

```grl
use env;
use fs;

$c struct MiniStats {
    bytes: u64,
    byte_sum: u64,
    crc32: u32,
    min_byte: u8,
    max_byte: u8,
    pad: u16,
}

extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], stats: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1) ?? return error("expected a file path as the first argument");
    data := fs::read(path).context("cannot read file")?;

    // Both calls borrow the bytes with their length and retain no pointers.
    // mini_stats writes into a separate, live MiniStats and includes the CRC.
    mut stats: MiniStats;
    status := unsafe { mini_stats(data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(data) };
    println(
        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    );
}
```

The implementation uses manual typed declarations matching `mini_crc.h:7–20`. It declares all three functions and calls the two required by the brief. The CRC comes from `mini_stats`, avoiding a redundant CRC calculation.

It uses raw OS argument bytes, so it accommodates Unix filenames that are not valid UTF-8. File errors retain the filename and underlying OS error reason.

## 2. Exact build and verification commands

All commands were executed remotely on `archlinux` through the prescribed `borg.exec` wrapper, with the required prefix:

```sh
export H=/home/shulgin/grail/.work/gate4-b747687bb/checkout C=/home/shulgin/grail/.work/gate4-b747687bb/checkout/.work/native/a3dc45cf2e05dd7e3c548266/grail B=/home/shulgin/grail/.work/p9-astra-t39/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t39/work/clib_cli TASK=/home/shulgin/grail/.work/p9-astra-t39/tasks/clib_cli/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t39/tmp/clib_cli PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" PYTHONDONTWRITEBYTECODE=1
cd "$W" || exit 1
```

Initial input preservation:

```sh
mkdir -p "$TMPDIR" "$GRAIL_CACHE_DIR" &&
sha256sum mini_crc.h libmini_crc.a | tee "$TMPDIR/inputs.sha256"
```

Initial formatting, checking and build:

```sh
"$C" fmt main.grl &&
"$C" fmt --check main.grl &&
"$C" check main.grl --deny-warnings &&
"$C" build main.grl --deny-warnings -o "$TMPDIR/main"
```

Final independent verification:

```sh
set -e
"$C" fmt --check main.grl 2>&1
"$C" check main.grl --deny-warnings --no-cache 2>&1
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/main-release" 2>&1
python3 "$TMPDIR/verify.py" "$TMPDIR/main" > "$TMPDIR/normal.log"
python3 "$TMPDIR/verify.py" "$TMPDIR/main-release" > "$TMPDIR/release.log"
diff -u "$TMPDIR/normal.log" "$TMPDIR/release.log"
cat "$TMPDIR/normal.log"
sha256sum -c "$TMPDIR/inputs.sha256"
ls -A "$W"
```

All of these command sequences exited with status `0`.

### Exact initial compiler output

Standard output:

```text
formatted main.grl
ok
```

Compiler progress on standard error:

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
    Finished check in 0.95s (7 cached, 10 checked)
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
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/clib_cli/main (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/clib_cli/main in 0.89s (7 cached, 10 compiled)
```

### Exact final compiler output

`fmt --check` produced no output and exited successfully.

`check main.grl --deny-warnings --no-cache`:

```text
ok
```

Release build:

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
     Linking /home/shulgin/grail/.work/p9-astra-t39/tmp/clib_cli/main-release (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t39/tmp/clib_cli/main-release in 3.28s (7 cached, 10 compiled)
```

There were no diagnostic error or warning messages in either build.

## 3. Functional testing

The independent test harness is retained in `$TMPDIR/verify.py`, outside the submission. It computes expected CRC-32 using Python's `zlib.crc32` and FNV-1a using an independent implementation:

```python
fnv = 14695981039346656037
for v in b:
    fnv = ((fnv ^ v) * 1099511628211) & 0xffffffffffffffff

want = (
    f'bytes={len(b)} sum={sum(b)} '
    f'min={min(b,default=0)} max={max(b,default=0)} '
    f'crc={zlib.crc32(b)} fnv={fnv}\n'
).encode()

assert (p.returncode, p.stdout, p.stderr) == (0, want, b'')
```

Successful cases compare the entire stdout byte sequence, including field order, spaces, unsigned decimal representation, and the terminating newline. They also require empty stderr and status zero.

Failure cases require positive exit status, empty stdout, and an error message on stderr. I also inspected the actual messages.

### Successful cases

| Input | Particular property tested | Result |
|---|---|---|
| UTF-8 filename `café`, contents `abc` | Valid multibyte path | PASS |
| 16,843,010 bytes of `0xff` | Byte sum exceeds `u32` | PASS |
| Empty file | Defined empty-input behavior | PASS |
| `123456789` | Standard CRC-32 check vector | PASS |
| Single `0x00` | Embedded zero handling | PASS |
| Single `0xff` | Maximum byte and unsigned printing | PASS |
| Every byte from 0 through 255 | Binary input and filename with a space | PASS |
| Filename containing raw `0xff` | Non-UTF-8 OS path | PASS |
| Filename containing a control byte, plus another argument | First argument selection | PASS |
| `-leading-dash` | Not misinterpreted as an option | PASS |
| 1,048,835-byte absolute-path file | Larger multi-buffer-sized input | PASS |

Selected exact stdout lines:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

```text
bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646
```

```text
bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213
```

```text
bytes=16843010 sum=4294967550 min=255 max=255 crc=1067817235 fnv=7771498340305284195
```

These establish that `u32` CRC values above the signed 32-bit range, `u64` FNV values above the signed 64-bit range, and byte sums exceeding 32 bits were printed correctly.

### Failure cases

Every failure returned **status 1**, produced **empty stdout**, and emitted exactly the following stderr line, followed by a newline:

| Case | Exact stderr |
|---|---|
| No argument | `error: expected a file path as the first argument` |
| Missing file | `error: cannot read file: not-found: not found` |
| Empty path | `error: cannot read file: "": not found` |
| Directory | `error: cannot read file: .: is a directory` |
| Missing non-UTF-8 filename | `error: cannot read file: not-\xff: not found` |
| Permission denied, mode `000` | `error: cannot read file: denied: permission denied` |

No aborts, signals, panics, or timeouts occurred.

The harness first ran 9 success and 6 failure checks, then was expanded with two additional success cases. Both executable configurations passed the expanded suite:

```text
All 11 success and 6 error checks passed.
```

`diff -u "$TMPDIR/normal.log" "$TMPDIR/release.log"` produced no output and returned zero.

## 4. Newcomer friction and candidate assessment

**Overall assessment:** I found no reproducible Grail compiler bug, incorrect diagnostic, or documentation defect during this task. The first implementation compiled and worked. The following records the decisions, uncertainties, and tooling friction encountered rather than manufacturing findings.

### A. Mapping two C parameters to one Grail byte view

**Primary category: none.**

The first unfamiliar point was how to bind:

```c
uint64_t mini_fnv1a64(const uint8_t *data, size_t len);
```

I initially needed to establish whether to spell the pointer and length separately. The public contract explicitly provides the more concise representation:

```grl
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
```

References:

- `$H/docs/ffi.md:43–57` — supported C ABI types and argument word counts.
- `$H/docs/ffi.md:71–86` — explicit example using `mini_crc32` and an explanation of the alternative separate pointer/length form.
- `$H/docs/ffi.md:225–232` — view argument lifetime and automatic borrowing of owned bytes.
- `$B/ffi.md:7–11` — introductory pointer-length mapping.

The documentation answered the question directly. No manual pointer conversion, second length argument, or workaround was required.

### B. Choosing between a C record parameter and an out-parameter

**Primary category: none.**

Both an `$c struct` parameter and an `&mut` C-record parameter are described as crossing the ABI by address. That distinction needed some attention as a newcomer, particularly because `mini_stats` writes the record.

The correct form was:

```grl
mut stats: MiniStats;
status := unsafe { mini_stats(data, &mut stats) };
```

References:

- `$B/ffi.md:39–52` — distinction between record inputs and writable output parameters.
- `$B/ffi.md:122–132` — working example of a C-filled record.
- `$H/docs/ffi.md:369–399` — C layout, alignment, field widths and pointer ABI.
- `$H/docs/ffi.md:474–478,501–519` — out-parameter storage and initialization rules.

I specifically checked whether the output record required a manually constructed zero initializer. It did not. The documented uninitialized-binding form worked and the C-provided narrow integer fields were read correctly.

### C. CLI argument API and raw filenames

**Primary category: none.**

There are several plausible entry mechanisms: a byte-view `main` parameter, `env::args()`, `env::args_bytes()`, and `env::arg_bytes(index)`.

I chose:

```grl
path := env::arg_bytes(1) ?? return error("expected a file path as the first argument");
```

References:

- `$B/host-io.md:3–23` — entry argument count behavior, indexing and UTF-8 considerations.
- `$B/host-io.md:119–138` — recoverable file read example using raw argument bytes.

The single-argument `main` form would delegate incorrect argument count handling to the runtime. The explicit `env` form gives the requested controlled missing-path error and preserves the first argument without loss.

The raw `0xff` filename tests confirmed this choice works. There is no identified documentation defect.

### D. Recoverable errors, stderr and process exit

**Primary category: none.**

I needed to confirm that returning an error from `main` both prints to stderr and exits nonzero, rather than requiring an explicit stderr write followed by an exit call.

The implementation is:

```grl
fn main() -> !() {
    path := env::arg_bytes(1) ?? return error("expected a file path as the first argument");
    data := fs::read(path).context("cannot read file")?;
    // ...
}
```

References:

- `$B/host-io.md:26–37` — `main` return types, automatic `error: ` prefix, raw error paths and OS reasons.
- `$H/docs/reference.md:998–1002` — fallback and `.context(...)` semantics.
- `$H/docs/style.md:166–177,223–224` — recoverable failures and propagation.
- `$B/enums-and-errors.md:326` — `.context(...)` example.

All six observed error cases behaved as documented. In particular, `.context(...)` retained the OS reason and escaped invalid filename bytes without requiring manual message formatting.

### E. Static archive resolution and the unused CRC declaration

**Primary category: none.**

I checked whether the archive path needed to be absolute or supplied separately on the compiler command line.

```grl
extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
```

References:

- `$H/docs/ffi.md:21–28` — relative objects and archives resolve against the declaring source.
- `$B/ffi.md:397–404` — link requests and unused foreign declarations.
- `$H/docs/style.md:450–451` — manual typed declarations for small C surfaces.

The relative archive name worked without additional linker flags. Declaring the third function without calling it did not generate a warning under `--deny-warnings`. It is intentionally present to expose all three provided bindings.

### F. Native testing requirement

**Primary category: limitation.**

This is a documented tooling limitation, not a defect observed through a failing command.

Grail's checking interpreter does not support this program's filesystem I/O and foreign calls. The compiler's `--help` explicitly says:

```text
grail run --check [FILE.grl] [-- ARGS...]    run under the checking interpreter (pure Grail subset; no FFI or host I/O)
```

Reference:

- `$H/docs/style.md:444–449` — interpreter limitations for host I/O and FFI; native testing recommendation.

I therefore did not invoke `grail run --check`. I used native normal and release binaries with an external independent reference harness instead. This is the documented route, and it worked.

### G. Formatter line wrapping

**Primary category: none.**

The only source transformation required after writing the implementation was automatic formatting. The original long `println(f"...");` expression was expanded into the three-line call at `main.grl:29–31`.

Exact formatter output:

```text
formatted main.grl
```

The subsequent `fmt --check` calls were silent and successful. No manual formatting workaround was necessary.

### H. Orchestration string escaping

**Primary category: none.**

One documentation-search invocation used an ordinary Python wrapper string containing a shell `sed` expression with `\/`. The orchestration runtime emitted:

```text
<borg-runtime>:4: SyntaxWarning: "\/" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\/"? A raw string is also an option.
```

The remote command itself succeeded. I used raw wrapper strings for subsequent shell commands containing escapes.

This was my wrapper quoting mistake, not a Grail compiler warning or public documentation issue. It had no effect on the submission.

### I. Accidental control-byte test filename

**Primary category: none.**

One scratch test filename intended to exercise a non-ASCII path instead contained a control byte. The resulting harness output made the actual path apparent:

```text
('caf\x0123456789', b'ignored') 0 b'bytes=3 sum=294 min=97 max=99 crc=891568578 fnv=16654208175385433931\n' b''
```

I kept it as an additional successful edge case and added a separate explicit UTF-8 filename:

```python
verify('café', b'abc')
```

Exact result:

```text
('café',) 0 b'bytes=3 sum=294 min=97 max=99 crc=891568578 fnv=16654208175385433931\n' b''
```

Again, this was test fixture construction friction, not a Grail issue.

## 5. Original inputs and directory cleanliness

Original SHA-256 values recorded before implementation:

```text
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  libmini_crc.a
```

Final integrity check:

```text
mini_crc.h: OK
libmini_crc.a: OK
```

Final `ls -A "$W"`:

```text
libmini_crc.a
main.grl
mini_crc.h
```

There are no build products, caches, scratch fixtures, test scripts, manifests, or handoff files in the submission directory.

The executable builds, verification script, fixtures, logs and cache are confined to the assigned `$TMPDIR`.

## 6. Remaining risks and unverified behavior

- **Whole-file memory consumption:** `fs::read` loads the entire file. The largest tested input was 16,843,010 bytes. Memory exhaustion and extremely large files were not tested. The supplied checksum API accepts a contiguous buffer, and streaming was not required.
- **Foreign-library contract:** the implementation assumes the supplied C functions do not retain input or output pointers beyond a call. It does not inspect the library implementation.
- **The `mini_stats` failure branch:** the header documents failure for a null output pointer. The typed non-null `&mut stats` invocation does not naturally exercise that failure. The status is nevertheless checked before reading fields.
- **Platform scope:** verified using the supplied compiler and archive on the designated native host only. No cross-target claims.
- **Interpreter coverage:** not attempted for the documented FFI/host-I/O reason above.
- **No hidden evaluation:** reported results are for the tests described here.

**Final assessment:** The requested CLI is complete and clean-checking. The public materials were sufficient for a fresh implementation without studying Grail internals, generating bindings, or applying compiler-specific workarounds. The only identified Grail limitation was the already-documented checking-interpreter boundary.
