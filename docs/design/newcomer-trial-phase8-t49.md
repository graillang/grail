# Grail · Gate 5 newcomer trial 49

**Verdict: NOT CLEAN** · Independent blind evaluation · 29 December 2026 UTC  
**Revision:** `190678c92c6f451e2554a352811fba26c4ff44e0` · **Execution:** `archlinux` (Linux x86-64)  
**Coordinator:** `/root/phase9-astra-t49` · `01a2c33b-0176-71a0-85c5-7baf2bcb3c88`  
**Window:** 19:16:53 to 19:40:21 UTC · **Protocol:** four fresh, locked direct children; no intervention

All four programs satisfied their briefs. **The zero-friction condition failed twice.** The compiler proposed a method that the codec tester’s type did not have. Separately, the opt-in worker-trap analysis could not establish safety even for a fixed byte-string split under a live stream owner. Neither finding implies that a delivered program malfunctioned. The diagnostic alone would disqualify an otherwise perfect run.

| Task | `fmt` / `check` / `build` exit | Warnings | Official grader | Independent suite | Grail finding |
|---|---:|---:|---|---|---|
| `http_server` | 0 / 0 / 0 | 0 | PASS | PASS (6 tests) | L1 · limitation |
| `generic_btree` | 0 / 0 / 0 | 0 | PASS | PASS (3 tests) | — |
| `zero_alloc_codec` | 0 / 0 / 0 | 0 | PASS | PASS (3 tests) | P1 · poor-message |
| `clib_cli` | 0 / 0 / 0 | 0 | PASS | PASS (4 tests) | — |
| **Total** | **12/12 passed** | **0** | **4/4** | **4/4 · 16/16** | **2** |

| `doc` | `limitation` | `bug` | `poor-message` | Verified brief failures | Observed control violations |
|---:|---:|---:|---:|---:|---:|
| 0 | 1 | 0 | 1 | 0 | 0 |

Warnings above are for the required commands, not deliberate negative controls or alternate policies. Each distinct Grail cause gets one primary category, regardless of how many times it appeared or who found it. A correct rejection of invalid input is not itself a finding. A documented conservative rule can still impose a verified newcomer limitation. No additional coordinator-only Grail defect was substantiated.

## 1. Pin, inputs and isolation

All relative evidence paths below start at `R` unless labeled otherwise. `B/…` means the rendered book, and `docs/…` means the eight allowed references under `H`. Source locations for each task refer to `work/<task>/main.grl`. Logs and artifacts remain on the paired host. No product files were changed.

```sh
export H=/home/shulgin/grail/.work/gate4-190678c92/checkout
export C=/home/shulgin/grail/.work/gate4-190678c92/checkout/.work/native/7107a42fb6bca37ada117881/grail
export R=/home/shulgin/grail/.work/p9-astra-t49
export B=/home/shulgin/grail/.work/p9-astra-t49/_book_rendered
# Set stage to a distinct subdirectory name per phase or tester.
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/$stage"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
```

Only `borg.exec(…, host="archlinux")` ran shell commands, file operations, builds, tests, grading and hashes. The session interface was used for orchestration, not a local shell or file system. No system `/tmp` was selected. Each task had a separate `TMPDIR` and Grail cache root from its first command; the coordinator used separate stage roots. No change of compiler, rebuild of the pin, or product-repository commit. Tools included Python 3.14.10, Bun 1.4.5, GCC 16.2.1 and Valgrind 3.25.1.

### Three integrity checkpoints

`audit/pin.py` ran `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, and SHA-256 verification. All three observed the full revision above and compiler digest below. It wrote the raw status bytes, sorted root-relative `lstat` maps and comparisons under `audit/{before,after,close}.*`. The map includes `.` and all descendants, including hidden/ignored artifacts, with device, inode, mode, link count, UID/GID, rdev, size, mtime/ctime in ns and symlink target; it never descends through a symlink. Access time is excluded because reads can update it.

| Checkpoint (UTC) | HEAD / compiler | Porcelain bytes | Entries | Added / modified / removed | Inputs / public docs |
|---|---|---:|---:|---:|---|
| before · 19:16:53 | match / match | 0 | 13,646 | 0 / 0 / 0 | 6/6 · 35/35 |
| after · 19:24:18 | match / match | 0 | 13,646 | 0 / 0 / 0 | 6/6 · 35/35 |
| close · 19:40:21 | match / match | 0 | 13,646 | 0 / 0 / 0 | 6/6 · 35/35 |

| Evidence | SHA-256 |
|---|---|
| Dev compiler | `c81b88fd86fa66febd24d2fb12513a607f5edac02a32db3f021c31604fc67762` |
| Each sorted checkout map | `8623ee32f08c8133f967f7142817cf47a17c549b84dc36d3e965ee5e0a3d72f6` |
| `audit/public.sha256` | `4d30f25c03bee381fa7f5e3f6acd2d35bf8ce6057b548cbb40629ef1da300c8e` |
| `audit/input.sha256` | `e34cfe518a3646554a979e284f98a2f5c4dcaecc2a4e54ca8c2653c03e36cb63` |
| `audit/handoff.sha256` | `852c3edaf3acf27a8770038e2f4eac25cbcee26b88f55c0399ab29239d56e56d` |
| `audit/launch.json` | `cb21fa3a2f0fabdf5022c73813167fad9bf887cd443806663a8d7ba604f38f39` |
| `H/tools/grade-newcomer-p5.mjs` | `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35` |

### Blind staging

The remote root and rendered book existed. `work/`, `tasks/` and `verify/` were absent on first inspection and were created under `R` before staging, as were isolated scratch and audit paths. `hostname` was unavailable; `uname -n` confirmed `archlinux`. `audit/stage.sh` records the one-time setup, not an instruction to overwrite the retained trial.

- The coordinator read `H/tests/design-completion/newcomer-p5/tasks.json`. Each `tasks/<task>/TASK.md` contains only `# <title>`, a blank line and the original brief, with a final newline. The six-file input manifest contains the four briefs, the public header and the archive.
- The C fixture was compiled with `cc -O2 -c "$H/tests/design-completion/newcomer-p5/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"` and archived with `ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"`. Only `mini_crc.h` and `libmini_crc.a` were staged in that work directory; the object stayed in coordinator scratch. No implementation or grader was given to a tester.
- Exactly **27** regular Markdown chapters in `B` and **0** remaining `\{\{(example|source|perf):` markers were verified before launch and rechecked. The other eight files were `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` in `H/docs/`. `audit/public.sha256` names all 35 files. `audit/citations.txt` extracts the numbered passages used in the review.

### Session audit

One concurrent `borg.batch` of four `spawn_agent` calls created the following direct children. All four requested, returned, listed and inspected configurations matched **`openai/gpt-6.3-astra`, `effort=max`, `speed=standard`**. No substitution, retry, reconfiguration, follow-up, helper or additional tester. `wait_agent` delivered all four completions; no polling or steering.

| Task | Session ID | Messages / tool calls | Handoff UTF-8 bytes | State |
|---|---|---:|---:|---|
| `http_server` | `01a2c33c-548f-7edb-8611-3e59dc13360a` | 50 / 24 | 8579 | completed |
| `generic_btree` | `01a2c33c-54d3-7a15-a690-a52dd7eda4a6` | 40 / 19 | 6306 | completed |
| `zero_alloc_codec` | `01a2c33c-54e1-711e-9fe0-33fed02f5252` | 30 / 14 | 5789 | completed |
| `clib_cli` | `01a2c33c-54ef-7f55-99e0-56b414baac76` | 24 / 11 | 5157 | completed |

After completion the coordinator used `borg.list_agents()` and `borg.inspect_agent(target=<session_id>, include_tools=True, limit=500)` for each child. Because inspection clips tool bodies, the review also used the complete `tool_use` entries of these four session journals only. `audit/agents.json` holds the scoped list; `audit/*.inspect.json`, `*.calls.json`, `*.calls.txt`, `waits.json`, `session.py`, `envelope.py` and `wrappers.json` support the cross-check. The two shell-wrapper definitions per child used `prefix + cmd` and the literal `archlinux` host. The initial prefix matched that child's assignment. The scripts and doc paths in the 68 calls were checked, including commands embedded in here-documents. A transient paired-link interruption during coordinator transcript transfer was resolved by sending smaller records; the reconstructed records parse and match message counts and final texts.

**Observed counts:** 0 forbidden reads, 0 local shell commands, 0 cross-task reads or communication, 0 edits to `H`, 0 model deviations. Each child used only its brief, own work and temp space, public materials and the specified compiler. Paths printed by diagnostics did not authorize or prompt internal file reads. These are transcript and snapshot findings, not claims of kernel-level sandbox enforcement or continuous tracing of every file access.

## 2. Handoff, quality and official grading

The handoff manifest covers precisely the four source files and the two original C inputs. No generated files, `target/` directories or grader outputs were in `work/`. The same six names and hashes were verified at close.

| Handoff file | SHA-256 |
|---|---|
| `work/clib_cli/libmini_crc.a` | `2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab` |
| `work/clib_cli/main.grl` | `6090a36dc760cb846d311d46bd364f1436ce39d3bf87a474a61ec8b05c639aac` |
| `work/clib_cli/mini_crc.h` | `acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974` |
| `work/generic_btree/main.grl` | `c76e9e03d6d333c49fb2172703f3ab1ba373122eb9f4b626e361fe1921de8021` |
| `work/http_server/main.grl` | `39614084cb122c7c24177580907f49847fb007ff38d4569a678982867eecd719` |
| `work/zero_alloc_codec/main.grl` | `e3042bb49e638c54c86a553f0686ecd1718fb436f983860cbc6577293dd4de77` |

For each task `t`, `audit/quality.py` copied every file byte-for-byte into **separate** `quality/$t` and `grading/$t` trees. From the corresponding directories, with a different stage root for each command, it ran:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$R/verify/$t"
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C"
```

All 16 exits were 0. `fmt` was silent; `check` wrote exactly `ok` and a newline; build stderr contained link/finish progress only (164, 168, 174 and 158 bytes in summary order). The 12 required quality commands generated **no** warnings, `target/` or Grail cache root. Linux inotify watched the working, temp and parent paths for creation or arrival of those directories, backed by filesystem checks. See `audit/checks.json` for exact argv, cwd, temp roots, events, byte counts and exits, and `audit/qa-<task>-<stage>.{out,err}` for streams.

Official grader stdout, unedited:

```text
PASS [http_server]: port=36703, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The grader uses ordinary cached builds, not the no-cache matrix. It created four **isolated** grader caches and `target/` in just the tree and codec grading copies. Line 138 runs both normal and release modes for those two tasks. Line 148 reconstitutes the C fixture in the grading copy. Line 208 uses the supplied compiler (no fallback build). Those expected outputs are not submission artifacts. The independent CLI checks linked the **original staged archive**, not the grader’s rebuild.

## 3. Independent verification

The coordinator wrote separate Python unit tests, native Grail harnesses and a C oracle in `verify/`. These are not tester test results. They execute the unmodified submissions and, separately, test implementations with a new driver or a single intentional negative mutation. The saved replay sources derived from tester scratch are for friction adjudication. Reproduction from `R` on `archlinux` under the environment above:

```sh
sh verify/run.sh http tree codec cli descriptors pages policy replay
```

The script uses `tmp/final-<stage>` per stage. It assumes the four quality binaries are present. Re-execution replaces logs in `verify/logs/`; preserve receipts before rerunning. All eight final scripts exited **0**. Final `logs/{http,tree,codec,cli}.txt` and `.rc` are authoritative; `*-initial` files document earlier instrumentation attempts. JSON receipts give exact commands, outputs and exits for compiler calls and executable tests; `*.process.json` covers server runs, `*.vg` and `*.massif` the Valgrind runs. All sockets were IPv4 loopback.

### HTTP server — PASS

- **Binding, dispatch, framing:** lines 103–114 bind `127.0.0.1:0` and announce the actual port. `test_http.py` waits on piped stdout before making a request, requires a sole `LISTEN <port>\n` record, and matches the child’s socket inode to an IPv4 loopback listener on that port. Lines 8–36 produce exact HTTP/1.1 status lines, a single correct byte length, `Connection: close`, body and EOF. Tests included `ok`, empty and nonempty echoes, UTF-8 bytes, literal percent escapes, embedded path segments, queries, wrong methods and near misses (`404 Not Found` / `not found`), and `bye`. No extra output or nonzero exit was accepted.
- **Read boundaries:** lines 38–100. Byte-by-byte request, 4,095 / 4,096 / 4,097 / 65,535 / 65,536-byte heads, and a fragmented 76,800-byte binary shutdown body with mixed-case length field. Malformed and overflowing lengths closed without bringing the server down. A partial idle request drained in 3.001 s.
- **Concurrency and lifecycle:** 1,600 distinct echoes across 20 workers; 20 partial disconnects and 20 resets; only the listener socket remained after recovery. In each of three trials, 24 accepted clients held **unfinished** declared bodies while a separate health check and shutdown completed. The server remained alive, refused a fresh connection after `bye`, finished all 24 replies in reverse completion order, then exited 0 with empty stderr. Four more held streams were drained under Valgrind. Lines 31, 82 and 107–112 stop acceptance, defer stream closes, join handlers and consume the listener.
- **Descriptor control:** `descriptors.py` compares a no-network scheduler program with an instrumented copy that reports `task::containment_stats().live_allocations` immediately after `listener.close()` and pauses once for an FD census. After 1 and 500 requests natively and 20 under Valgrind: **0 live allocations and 0 sockets**. Under load the unchanged executable’s final Massif run reported 5 FDs (3 inherited). The two others, 9 and 10, had been identified in that process as `anon_inode:[io_uring]` and `anon_inode:[eventfd]`. The **same pair** appeared without networking. These are runtime reactor resources of process lifetime, not a growing set of listener/stream handles. No unexplained FD was accepted. See `logs/{http,descriptors}.txt` and `logs/{http-mem,no_net_vg,after20_vg}.vg`.

### Generic B-tree — PASS

- Lines 4–16, 24–40, 45–83 and 86–120 define degree 3, five stable keys maximum, owned child vectors, natural `<` and `==` on `Ord`, a borrowed lookup, optional prior value, count, bottom-up promotions including root splits and an in-order borrowed visitor. No operator-interface workaround. A full node temporarily reaches six keys; promoting one leaves two and three.
- Lines 122–178 exercise exactly `(i * 37 + 13) % 50`, overwrites at 0/10/20/30/40 with prior-value assertions, all 50 reads, strictly increasing visits and ten distinct out-of-order string keys with lookup and sorted traversal. Native and checking interpreter both produced exactly `OK u64=50 str=10 sorted=true\n` and empty stderr.
- `test_tree.py` / `structure.grl` test empty, miss, singleton and u64 extremes; 8,192 keys in each of ascending, descending, modular permutation and alternating-extremes orders; plus 2,048 permuted string keys. Every ordinary stress key was replaced, checking the old value and unchanged length. Verified key/value order and counts, recursive separator ranges, occupancy, child arity, equal leaf depth and unchanged height on replacement. Memcheck passed on both binaries. The separate replay confirmed IEEE NaN equality versus total-order equivalence and signed-zero replacement.

### Binary codec — PASS

- Lines 1–24 define the exact discriminants, payloads, errors and lengths; lines 27–86 implement both required `$no_alloc` signatures, checked `Kind::from_u8` and big-endian fields. Lines 88–122 use a stack `[64]u8`, check three wire images and the four required failures, and output exactly `OK roundtrip=3 errors=4\n`. Native and checked executions agreed.
- `test_codec.py` generated `wire.grl` using Python `bytes` and `struct.pack` (`>I`, `>IHB`, `>I?`) rather than using the codec as its own oracle. 32 sequence values including zero, high bit and maximum × Ping/Data/Ack-false/Ack-true = **128** exact wire vectors. All **800** proper prefixes returned `TooShort`; **800** short destinations returned `BufferFull` without modifying sentinel storage. Exact fit, surplus capacity, nonzero offsets, trailing bytes, noncanonical true and all 253 unknown kinds at lengths 1–11 (2,783 `BadKind` checks) passed natively, under Memcheck and in the checking interpreter.
- `check main.grl --report effects --strict-refinements --no-cache --deny-warnings` returned 0. `encode` and `decode`: `alloc 0 panic 0`; `verify`, `main` and both derived `eq` implementations: `alloc 0`. The test assertions can trap (`panic 1` for `verify`/`main`); they are not allocations. The four inferred endian-helper dependencies are explicit in `logs/codec-effects.json`, consistent with `docs/reference.md:1126–1135,1164,1175–1184`.

### C checksum CLI — PASS

- Lines 4–15 declare `$c MiniStats` and all three `extern "C" lib "libmini_crc.a"` functions. Lines 17–31 take the first raw path, read recoverably, pass borrowed bytes to `mini_stats` and `mini_fnv1a64`, check status before using the output, and emit the six decimal fields in order.
- `test_cli.py` compares exact stdout, empty stderr and exit 0 against Python `zlib.crc32`, explicit 64-bit FNV-1a and byte statistics. **21** data cases include empty, `123456789`, all byte values, seeded file sizes through 1,048,579, a 16,843,010-byte input with sum **4,294,967,550**, spaces, leading dash, UTF-8 and distinct non-UTF-8 paths, and an ignored extra argument. The well-known vector yielded `bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148`.
- **Seven** error cases: missing argument, nonexistent file, empty path, directory, permission denied and two distinct invalid-byte missing paths. All exited 1, empty stdout, clear `error:` stderr, no signal or abort. Invalid path bytes remained distinguishable.
- `verify/ffi/layout.c` compiled via `cc -std=c11 -O2 -Wall -Werror layout.c libmini_crc.a -o layout`. Its size, alignment and six offsets matched Grail `size_of`, `align_of` and `offset_of` exactly: **24, 8; 0, 8, 16, 20, 21, 22**. `abi.grl` calls all three bindings and verifies the returned fields and checksums for `00 80 ff 01`; C independently checks success and null-output status −1. A preliminary ABI probe included two now-unused imports; W0004 correctly stopped that probe. Only the probe was corrected (`abi-initial.grl` vs `abi.grl`). Memcheck passed for the ABI driver, four valid CLI files and three error paths.

### Memory evidence and its limits

The three static programs were run with `valgrind --vgdb=no --track-fds=yes --leak-check=full --show-leak-kinds=all --errors-for-leak-kinds=definite,indirect,possible --error-exitcode=97`. The tested static executables reported 0 errors and only inherited descriptors. Their libc heap counters read zero **even for the B-tree**. Therefore the counter alone is not proof of no Grail allocation. The checking interpreter, positive and negative effect controls and `pages.py` provide independent checks. With `--tool=massif --pages-as-heap=yes --detailed-freq=1`, both codec binaries and a print-only control had 14 mapping snapshots and no Grail allocation/slab frames. A positive vector control and the tree had 23 and 21 snapshots respectively, including `rt_alloc…`, `rt_new` and `rt_slab…` frames. This corroborates, but does not replace, static effect verification.

The dynamic HTTP executable was different. **HTTP did not run under Memcheck.** The first Memcheck attempt exited 1 before program entry: the host’s stripped `ld-linux-x86-64.so.2` lacked the mandatory `memcmp` redirection symbol. The configured debug-symbol service did not supply it (`audit/symbols.err`, `logs/http-mem-initial.vg`). The initial Valgrind invocation used its default symbol lookup; an empty negative lookup entry was observed in the host debuginfod cache, separate from the specified Grail caches. Subsequent symbol/cache paths were explicitly isolated; no system package was changed. The unchanged server instead passed `valgrind --vgdb=no --tool=massif --pages-as-heap=yes --track-fds=yes --enable-debuginfod=no` and direct socket/linear/liveness checks. The first Massif assertion expected no reactor FDs; independent no-socket controls identified them, and the final test permits only the specific observed runtime FDs. Peak **mapped** pages (651,309,056 bytes in the last run) are not a live-object or leak count. The HTTP brief requires proper closure of linear streams and listener, not a particular allocator or Memcheck compatibility. Those requirements passed. No claim is made of exhaustive memory safety across every input or schedule.

### Contract and diagnostic controls

Each rejected program was a separate coordinator copy, not a failed submission. Commands were `"$C" check --no-cache <file>` with `--trap-policy=contain` only for the explicit contained trap. Each exit was **1**. Full caret/help text is in `verify/logs/<stem>.json`.

| Probe under `verify/` | Change and observed diagnostic | Basis |
|---|---|---|
| `stream-control.grl:85:62` | Remove deferred close → E6202, unconsumed stream | `docs/reference.md:877–890` |
| `listen-control.grl:113:5` | Remove listener close → E6202 | same |
| `contain-control.grl:83:39` | Explicit worker panic with deferred close → E6203 | `docs/reference.md:1399–1408` |
| `borrow-control.grl:127:5` | Insert between lookup and subsequent use of `&V` → E0008 | `docs/reference.md:837–838` |
| `alloc-control.grl:120` (`main`) | Allocate a vector within `$no_alloc` → E6221 via `rt_new` | `docs/reference.md:1164` |
| `ffi/preinit.grl:23:18` | Read output record before fill → E0006 | `docs/ffi.md:501–519` |
| `ffi/unsafe-control.grl:27:31` | Omit `unsafe` for foreign call → E0020 | `docs/ffi.md:71–86`; unsafe foreign boundary |

## 4. Friction adjudication

### P1 · `poor-message` · verified (one)

**Source:** codec tester’s extra harness, not a build failure in `main.grl`. `verify/replay/codec-original/bounds.grl:7–12` defines a move-only `Packet` with `Eq` but not `Clone`; line 88 takes it by value; lines 118–120 create, pass and then reuse `yes`. The first refusal is correct and is **not** counted separately. `docs/reference.md:300–306,774–779,835–836` and `B/ownership.md:3–5,26–27` distinguish moves, implicit copies and explicit cloning.

**Reproduction** (under the environment in §1, use a fresh scratch directory for output):

```sh
cd "$R/verify/replay/codec-original"
"$C" build bounds.grl --deny-warnings -o "$TMPDIR/bounds"  # 1
cd "$R/verify/replay/codec"
"$C" check suggestion.grl --deny-warnings                # 1
"$C" check derive.grl --deny-warnings                    # 0
"$C" build bounds.grl --deny-warnings -o "$TMPDIR/fixed"  # 0
"$TMPDIR/fixed"                                           # 0: OK boundaries
```

```text
error[E0006]: use of moved, borrowed or partially initialized value: `yes` was moved, so it cannot be read here
   --> bounds.grl:120:74
    |
119 |     boundaries(yes, b"\x03\xFF\xFF\xFF\xFF\x01");
    |                --- `yes` was moved here
120 |     assert(decode(b"\x03\xFF\xFF\xFF\xFF\xFE").expect("nonzero flag") == yes);
    |                                                                          ^^^
    |
    = help: copy it (`yes.clone()`), borrow it (`&yes`), or keep the value the move produced

error[E0002]: `Packet` has no method `clone`
   --> suggestion.grl:119:20
    |
119 |     boundaries(yes.clone(), b"\x03\xFF\xFF\xFF\xFF\x01");
    |                    ^^^^^
```

`moved.grl` is the original source under its retained name. `replay.py` asserts the sole repair delta is `boundaries(yes,` → `boundaries(yes.clone(),`. That exact recommendation cannot type-check for the type in question. Adding `Clone` to the derive makes the proposed repair work; doing the comparison **before** the move also succeeds with no derive change. The latter is the tester’s corrected `codec/bounds.grl`. The rejection, the unsuccessful repair and the two successful controls are one diagnostic issue, not an ownership bug. Recommend offering `.clone()` only when available, or spelling out the missing trait/derive and any necessary signature change. Receipts: `logs/replay-{exact,move-check,clone,derive,reorder,reordered}.json`.

### L1 · `limitation` · verified (one)

**Source:** HTTP handler owns a linear stream under opt-in worker containment. The ordinary submission checks are clean. This is not a proven trap, a runtime leak, a failure of `defer` on normal return, or an undocumented compiler rule. `docs/reference.md:1382–1415` explicitly separates default abort, known explicit traps and conservative unproved checks; `B/concurrency.md:675–679` describes why `defer` cannot run after a worker stack is discarded. `B/concurrency.md:462–486` presents the owned-handler shutdown pattern; `B/bytes-and-text.md:139–151` describes the optional byte split, not a no-panic guarantee.

**Reproduction:** `verify/replay.py` copies each `tmp/http_server/NN.grl` as `verify/replay/httpNN/main.grl`. Run in each directory:

```sh
"$C" check main.grl --trap-policy=contain --deny-warnings
```

| NN | Witness in `main.grl` | Expression | Exit |
|---|---|---|---:|
| 09 | 72:17 | `used += n` | 1 |
| 10 | 74:25 | `from + offset + 4` | 1 |
| 11 | 66:52 | `&mut buf[used..]` | 1 |
| 12 | 86:40 | `head.split_once(b"\r\n")` | 1 |

Each produced **one** W0003, promoted by `--deny-warnings`. Snapshot 12 matches the delivered source. The actual last diagnostic:

```text
warning[W0003]: linear value may be abandoned by a contained trap
  --> main.grl:86:40
   |
86 |     (line, headers) := head.split_once(b"\r\n") ?? return;
   |                                        ^^^^^^^
   |
   = help: a contained trap skips even deferred cleanup: closure -> handle -> split_once; `stream` is still owned here. Consume it first, return a typed error, or borrow from a surviving parent

error: aborting due to 1 warning (--deny-warnings)
```

In `http12`, `"$C" check main.grl --trap-policy=contain` warned but returned 0; `"$C" check main.grl --trap-policy=abort --deny-warnings` and `"$C" check main.grl --deny-warnings` both returned 0 without warnings. `verify/policy.py` independently reduced the case: compare `verify/replay/contain/{split,length}.grl` as `main.grl` under the same containment command. Splitting **literal** `b"a\r\nb"` with the option handled still produces W0003 at 14:22, tracking `closure -> prefix_len -> split_once` and the check at 4:46. Replacing only the split logic with a length check passes. The explicit-panic probe above instead produces E6203, as intended.

The original arithmetic and slice checks can legitimately need proof. The counted cost is that checked rewrites still left an ordinary fixed split unverifiable under containment, forcing a change of ownership pattern or acceptance of a warning. A single witness at a time is documented, not a second issue. A better proof or a verified library summary for safe split cases would remove that cost without relaxing the linear policy. See `logs/replay-http{09,10,11,12}.json`, `logs/replay-{warn-only,abort,default}.json`, `logs/contain-{split,length}.json`.

### Other candidates · `none`

These observations were checked rather than inferred from the four PASS labels.

| Observation | Evidence and adjudication |
|---|---|
| HTTP docs and arithmetic | `B/numbers.md:42–48`, `B/standard-library.md:91–118,162–186,434–441`, `B/concurrency.md:462–486` and `docs/reference.md:1781–1785` document checked arithmetic, socket reads, closure, unbuffered output and the tools. The zero-hit `rg -n 'socket\|Stream\|W0003' "$B/cleanup-and-boundaries.md"` was replicated (exit 1, empty output; alternation in the actual regex). Direct guidance exists in the concurrency chapter; not a missing-doc finding. |
| B-tree generics, recursion, visitor | `B/generics.md:72–80,235–248`, `B/records-and-vectors.md:38–47,61–74`, `B/closures.md:221–232`, `B/ownership.md:215–218,300–314`, `docs/reference.md:679–685` explain the constructor, natural comparisons, vector indirection and borrowed callback. `"$C" check main.grl --deny-warnings` in `verify/replay/generic_btree` exited 0; stress passed. Task-specific examples were in the allowlist. |
| B-tree floating keys | `"$C" run --check ordering.grl` there passed (`NaN and signed zero passed`), as predicted by `B/generics.md:243–248` and `docs/reference.md:777`. `locate` lines 24–32 respect total-order equivalence. No contradiction. |
| Codec ownership, stack, helpers | Correct E0006 on use after move; only the help is counted. `B/bytes-and-text.md:247–260`, `B/enums-and-errors.md:43–49,219–227`, `B/records-and-vectors.md:282–306` and `docs/reference.md:1164` support the implementation. The compiler checked the transitive `no_alloc` contract despite inferred helper summaries. |
| CLI pointer/length and zeroed storage | `docs/ffi.md:43–56,71–86,225–232,472–478,501–519` describe slice expansion and bound output storage. The C/Grail layout, direct checksum calls and E0006 pre-fill control agree. The first CLI draft hashes identically to the handoff. |
| CLI I/O and interpreter | `B/host-io.md:20–37,61–66,119–138` and `docs/reference.md:997–1014,1677–1685` cover argument bytes and recoverable errors. `"$C" run --check main.grl -- mini_crc.h` in `verify/replay/clib_cli` returned **98**, `outside the checked subset: the file system (system call 2)` at the call from line 19, exactly the boundary in `docs/reference.md:1601–1606`. Native execution is the documented route; this was not a blocked use or a newcomer workaround. |
| Orchestration | `audit/envelope.py` re-parsed the original wrapper calls without executing edits. HTTP sequences 14/38 reproduced Python’s regex escape warning and line-7 unterminated triple quote; B-tree 14/18/38 reproduced two regex escape warnings and a line-15 quote error. B-tree sequence 9 passed `text` instead of the SDK’s required `content`; sequence 11 corrected it. The recorded error matches the schema. `tmp/{http_server,generic_btree}/orchestration.txt`, `audit/envelope.txt` and the session journals contain details. These were not Grail invocations. Coordinator wrapper quoting and fixture-probe corrections likewise have no Grail cause. |

### Submission-only observations (non-Grail)

- HTTP is a bounded, single-response server, not a general HTTP implementation. It handles fixed-length bodies but does not implement chunked transfer decoding or `Expect: 100-continue`. It caps heads at 65,536 bytes, has separate 3 s read/write budgets, treats the query separately from the path and preserves literal echo bytes. Those protocol extensions or alternative policies were not requested. No required-route or drain failure was observed.
- The codec accepts trailing input and treats a nonzero Ack flag as true; it writes canonical 0/1. Neither a trailing-data rejection nor a different Boolean error policy was specified. The tree does not offer deletion or persistence. The CLI loads the file as a whole; memory exhaustion was not forced. These are scope notes, not additional defects.

**Disposition:** retain the four passing implementations and the reproductions for L1 and P1. Do not mark this pin clean. A clean rerun would need the full passing matrix **and** no verified Grail friction.

## Appendix · Verbatim tester handoffs

Each block below is the original `final_text`, without rewriting, shortening, reflowing or correcting it. The outer four-backtick fences and task headings are editorial delimiters, not part of the messages. `audit/<task>.handoff.md` contains the exact UTF-8 bytes with no appended newline. Claims inside the handoffs are the testers’ own; the adjudication above controls the verdict.

### http_server · `01a2c33c-548f-7edb-8611-3e59dc13360a`

````text
## Handoff: HTTP/1.1 server

**Implemented and verified.** The submission is `$W/main.grl`, the only file in the work directory. It passes formatting, normal checking, checking with warnings denied, and native compilation.

There is one outstanding diagnostic under the optional, non-default `--trap-policy=contain` configuration, detailed below.

### Solution

The standalone server:

- Binds `127.0.0.1:0` and immediately prints `LISTEN <port>`.
- Spawns concurrent connection handlers using `task_scope`.
- Implements all four required responses:

| Request | Status | Body |
|---|---|---|
| `GET /health` | `200 OK` | `ok` |
| `GET /echo/<msg>` | `200 OK` | `<msg>` |
| `POST /shutdown` | `200 OK` | `bye` |
| Other routes | `404 Not Found` | `not found` |

Every response includes byte-accurate `Content-Length` and `Connection: close` headers.

Shutdown calls `listener.shutdown()` without cancelling sibling handlers. The scope waits for outstanding handlers before closing the listener. Each stream has a deferred close covering normal completion, disconnects, malformed input, and timeouts.

### Verification

All the following commands succeeded against the submitted source, using the supplied environment prefix:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"

python3 -B "$TMPDIR/test.py" "$TMPDIR/server"
python3 -B "$TMPDIR/lifecycle.py" "$TMPDIR/server"
python3 -B "$TMPDIR/bounds.py" "$TMPDIR/server"
```

The uncached check printed `ok`. The formatter check produced no output. All three native test suites printed `PASS`.

| Test | Result |
|---|---|
| Flushed startup announcement and ephemeral port | Pass |
| Exact HTTP status lines, headers, bodies and EOF | Pass |
| Wrong methods and near-miss paths | Pass |
| Empty, Unicode, percent-encoded and large echoes | Pass |
| Byte-at-a-time fragmented request | Pass |
| 1,200 echoes using 16 concurrent client workers | Pass |
| 20 incomplete disconnects and 20 client resets | Pass |
| Fragmented 75,000-byte request body | Pass |
| 32 incomplete requests drained after shutdown | Pass |
| New connection refused after shutdown response | Pass |
| Idle and trickling connections bounded by deadline | Pass, 3.003 seconds |
| Request sizes spanning 4,096 and 65,536 bytes | Pass |
| Invalid and overflowing `Content-Length` | Pass |
| Three already-accepted shutdown requests | Pass |

Every final test server exited with code **0**, no additional stdout, and empty stderr.

**Evidence directory:**

```text
/home/shulgin/grail/.work/p9-astra-t49/tmp/http_server/
```

Files `13`–`22`, each with `.cmd`, `.grl`, `.log`, and `.rc` extensions, retain the exact commands, source snapshots, complete output and exit statuses. The test scripts and compiled `server` are there too. I verified the submitted source is byte-identical to these snapshots.

## Friction report

### 1. Conservative linear-resource trap analysis — **limitation**

The first ordinary Grail check succeeded without any source corrections. The friction emerged when I deliberately tested the additional containment policy.

Exact command for all four iterations:

```sh
"$C" check main.grl --trap-policy=contain --deny-warnings
```

Each returned exit 1 with:

```text
warning[W0003]: linear value may be abandoned by a contained trap
```

| Repro | Diagnostic location | Trigger and resolution |
|---|---|---|
| `09.grl` / `09.log` | `main.grl:72:17` | `used += n;` — changed to checked addition. |
| `10.grl` / `10.log` | `main.grl:74:25` | `end := from + offset + 4;` — replaced with delimiter splitting and checked subtraction. |
| `11.grl` / `11.log` | `main.grl:66:52` | `&mut buf[used..]` — replaced the dynamic slice reader with fixed-size reads and checked element access. |
| `12.grl` / `12.log` | `main.grl:86:40` | `head.split_once(b"\r\n")` — remains on submitted source under the optional policy. |

The final diagnostic is:

```text
warning[W0003]: linear value may be abandoned by a contained trap
  --> main.grl:86:40
   |
86 |     (line, headers) := head.split_once(b"\r\n") ?? return;
   |                                        ^^^^^^^
   |
   = help: a contained trap skips even deferred cleanup: closure -> handle -> split_once; `stream` is still owned here. Consume it first, return a typed error, or borrow from a surviving parent

error: aborting due to 1 warning (--deny-warnings)
```

**Documentation references:**

- `$H/docs/reference.md:1382–1415` — trap policies, linear owners, and conservative diagnostic analysis.
- `$B/concurrency.md:675–679` — deferred cleanup cannot run after a contained trap.
- `$B/concurrency.md:462–486` — the direct listener-shutdown and owned-handler pattern used by this server.
- `$B/standard-library.md:91–92,104` — documented mutable slice reads.
- `$B/bytes-and-text.md:139–151` — `split_once` on byte views.
- `$B/numbers.md:42–48` — checked integer arithmetic.

**Assessment:** The documentation explains why this warning exists. The surprising part was progressing from explicit arithmetic through documented slice operations to a standard library `split_once` call, with one witness reported at a time. Handling the returned option does not eliminate the warning about a possible internal trap.

I would classify this as an analysis limitation, not a demonstrated runtime bug. I retained the straightforward concurrent design rather than introduce additional ownership machinery solely to silence an optional policy. No warning suppression was added. The default configuration passes with `--deny-warnings`, including an uncached check.

### 2. Python orchestration mistakes — **none**

Two mistakes were mine, unrelated to Grail:

- A non-raw Python wrapper string containing an escaped regex parenthesis produced `SyntaxWarning: "\(" is an invalid escape sequence.` The remote documentation search still succeeded. I used raw strings afterward.
- A nested triple-quoted string produced `SyntaxError: unterminated triple-quoted string literal (detected at line 7)`. This failed before remote execution. I corrected the quoting and successfully performed the intended edit.

A separate negative documentation search returned exit 1 because there were no matching lines in `cleanup-and-boundaries.md`; the needed example was already available in `concurrency.md:462–486`.

Exact wrapper commands and diagnostics are retained in `$TMPDIR/orchestration.txt`. No Grail compiler output or Grail documentation applies to the two Python mistakes.

### Documentation experience

The public documentation was sufficient for the assigned task. In particular:

- `$B/concurrency.md:462–486` provides a directly applicable graceful-shutdown pattern.
- `$B/standard-library.md:98–137,162–186` clearly explains socket ownership, timeouts, and deferred stream closure.
- `$B/standard-library.md:434–441` explicitly resolves the stdout-flushing question.
- `$H/docs/reference.md:1781–1785` documents the check, build, and formatting commands.

I encountered no additional missing documentation, misleading Grail errors, confirmed compiler bugs, or runtime failures.

## Remaining concerns

- The implementation is intentionally a small HTTP server for the assigned routes, not a complete HTTP protocol implementation. It handles fixed-length request bodies but does not implement chunked request decoding or `Expect: 100-continue`.
- Request headers are limited to 65,536 bytes, with a three-second total read deadline and a separate three-second write timeout. These prevent idle clients from indefinitely delaying shutdown.
- The optional containment-policy warning remains as described above.
- Linear ownership checking and repeated native tests provide good cleanup evidence. I did not perform independent descriptor-level leak instrumentation, so I cannot claim a formal runtime leak audit.

## Isolation confirmation

I worked independently. All shell, file, compiler, computation, and testing operations used the supplied prefix through `borg.exec` on `archlinux`. I used only the assigned task, permitted public documentation, designated compiler, and my own work and scratch spaces. All network tests used IPv4 loopback.

No other agents were consulted, inspected, or spawned. No web access, history inspection, local shell or file operations, git operations, commits, changelog edits, or audio were used. No generated artifacts remain in the submission directory.
````

### generic_btree · `01a2c33c-54d3-7a15-a690-a52dd7eda4a6`

````text
## Handoff — complete

**Submission:** `/home/shulgin/grail/.work/p9-astra-t49/work/generic_btree/main.grl`

The work directory contains only the formatted, 178-line submission.

### Solution

Implemented `BTree<K: order::Ord, V>` with minimum degree 3, supporting `new`, `len`, `insert`, `get`, and `in_order`.

- Recursive nodes own vectors of entries and children.
- Insertion splits overflowing nodes bottom-up, including the root.
- Replacement returns the previous value without increasing the tree length.
- Comparisons use natural `<` and `==` operators on generic keys, without manual operator-interface calls or additional `Copy`/`Clone` bounds.
- Traversal uses a borrowed mutable visitor, avoiding a separate collection of keys.

Both required instantiations and all prescribed assertions are in `main()`.

### Verification

Every Grail invocation succeeded, including the first compilation attempt.

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | `formatted main.grl` |
| `"$C" fmt --check main.grl` | Exit 0, silent |
| `"$C" check main.grl --no-cache --deny-warnings` | `ok`, exit 0 |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/tree"` | Exit 0 |
| `"$C" run --check main.grl` | Exit 0 |
| `"$C" build main.grl --release --deny-warnings -o "$TMPDIR/tree-release"` | Exit 0 |
| `"$TMPDIR/tree"` and `"$TMPDIR/tree-release"` | Exit 0 |

All three execution modes produced exactly:

```text
OK u64=50 str=10 sorted=true
```

Byte-for-byte comparison passed: 29 stdout bytes including the newline, zero runtime stderr bytes.

**Additional scratch tests passed:**

- Empty tree, missing keys, and 4,096 insertions in each of ascending, descending, and permuted order.
- Replacement of every inserted numeric key, checking previous values and unchanged length.
- Recursive validation of node occupancy, child counts, local ordering, and equal leaf depths.
- 1,000 owned string keys with owned string values.
- Floating-point NaN equivalence and signed-zero replacement, both natively and under the checking interpreter.

### Evidence and reproducibility

All transcripts and scratch sources are retained under:

`/home/shulgin/grail/.work/p9-astra-t49/tmp/generic_btree/`

Each numbered command has `.cmd`, `.out`, `.err`, and `.status` files recording the exact invocation, working directory, output, and exit status. All 22 recorded statuses are zero.

| Files | Contents |
|---|---|
| `01-check.grl`, `01-check.*` | Original first draft and successful initial check |
| `02-fmt.grl`, `02-*` through `12-*` | Formatted source, checks, development and release builds, execution and output comparisons |
| `stress.grl`, `13-*`, `14-*` | Structural and ownership stress tests |
| `ordering.grl`, `15-*` through `17-*` | Additional ordering tests |
| `18-*` through `22-*` | Final uncached check, formatting check, source identity and output verification |
| `orchestration.txt` | Non-Grail mistakes, exact offending commands and diagnostics |

### Candid newcomer friction report

**No Grail compiler errors, warnings, misleading diagnostics, missing documentation, language limitations, or required workarounds encountered.** I did not need to modify the implementation after the first successful check; the formatter expanded one long literal.

The following points were notable:

| Observation | Evidence and documentation | Primary category |
|---|---|---|
| Generic ordering and equality worked directly on borrowed generic fields. This was the central uncertainty going in. | `"$C" check main.grl --deny-warnings` → `ok`. `$B/generics.md:235–248`; `$H/docs/reference.md:679–685`. | `none` |
| Recursive generic child vectors needed neither explicit boxing nor an arena. Splitting vectors and moving owned entries worked directly. | `"$C" build main.grl --deny-warnings -o "$TMPDIR/tree"` → exit 0; stress execution passed. `$B/records-and-vectors.md:38–47,61–74`; `$B/ownership.md:215–218`. | `none` |
| The documentation was unusually specific to this task: it explicitly demonstrates generic B-tree constructor spelling, recursive child vectors, and traversal callback forwarding. This considerably reduced newcomer uncertainty. | `$B/generics.md:72–80`; `$B/records-and-vectors.md:44–47`; `$B/closures.md:221–232`; `$B/ownership.md:300–314`. Initial check succeeded. | `none` |
| Floating-point equality differs from total-order equivalence for NaNs. I accounted for this in `locate` using natural comparisons. | `"$C" run --check "$TMPDIR/ordering.grl"` → `NaN and signed zero passed`. `$B/generics.md:243–248`; `$H/docs/reference.md:777`. | `none` |

There were also three **personal orchestration mistakes**, unrelated to Grail, all resolved:

1. Used `text` instead of `content` in my own plan metadata. Diagnostic: `borg_sdk.BorgError: each plan item needs its text in 'content'`.
2. Twice used non-raw Python wrapper strings containing regex escapes. The wrapper emitted `SyntaxWarning: "\." is an invalid escape sequence.` Both remote searches succeeded; subsequent wrappers used raw strings.
3. Misplaced closing quotes while recording these notes. Diagnostic: `SyntaxError: unterminated string literal (detected at line 15)`. Corrected the string delimiter placement and successfully wrote the notes.

**Category for each: `none`.** No Grail compiler invocation was responsible, and no Grail documentation reference applies. Exact commands and full diagnostics are in `$TMPDIR/orchestration.txt`.

### Remaining concerns

No known correctness issues within the assigned scope. The additional tests provide substantial evidence but are not an exhaustive proof for every possible user-defined `Ord` implementation. Deletion and persistence were not requested and are not implemented.

### Isolation confirmation

I worked independently. All shell, file, compiler, computation, and testing operations used `borg.exec` on `archlinux` with the supplied literal prefix. I used only the assigned task and permitted public documentation, and invoked only the specified Grail binary. Generated artifacts stayed in the assigned scratch space.

No other agents were consulted, inspected, or spawned. No history, web, local shell or file operations, prohibited source inspection, Git operations, commits, changelog edits, or audio activity occurred.
````

### zero_alloc_codec · `01a2c33c-54e1-711e-9fe0-33fed02f5252`

````text
## Handoff — complete

**Submission:** `$W/main.grl` — the only file in the work directory.

Implemented all three requested enums, checked `Kind::from_u8` conversion, and both `$no_alloc` codec functions. The wire format uses a one-byte discriminant followed by big-endian fields in declaration order: Ping is 5 bytes, Data is 8 bytes, and Ack is 6 bytes.

The `$no_alloc` verification helper uses a stack `[64]u8` buffer, checks exact wire bytes and decoded packet equality for all three variants, and verifies all four required error cases.

### Verification

All submission checks passed, including the first compilation attempt.

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | Exit 0; no changes needed |
| `"$C" fmt --check main.grl` | Exit 0 |
| `"$C" check main.grl --deny-warnings --strict-refinements` | `ok`, exit 0 |
| `"$C" check main.grl --report effects` | Both codec functions report `alloc 0 panic 0` |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"` | Exit 0 |
| `"$TMPDIR/codec"` | Exit 0, exact stdout, empty stderr |
| `"$C" run "$W/main.grl" --check` | Exit 0, exact stdout |
| `"$C" build "$W/main.grl" --deny-warnings --strict-refinements --release --lto=off -o "$TMPDIR/codec-release"` | Exit 0 |
| `"$TMPDIR/codec-release"` | Exit 0, exact stdout, empty stderr |

Verified stdout byte-for-byte, including the terminating newline:

```text
OK roundtrip=3 errors=4
```

The effects report also confirms `alloc 0` for `verify`, `main`, and both derived equality implementations.

**Additional testing:** A scratch-only harness tested all 253 unknown discriminants at input lengths 1–8, every truncated prefix and undersized output for six boundary-value packets, exact-fit buffers, unchanged output on failure, sentinel bytes, trailing input, both Boolean values, and maximum integer values. Native and checked-interpreter executions both printed `OK boundaries` and exited 0.

Commands, from `$TMPDIR`:

```sh
"$C" build bounds.grl --deny-warnings -o "$TMPDIR/bounds"
"$TMPDIR/bounds"
"$C" run bounds.grl --check
```

## Friction encountered

### 1. Use-after-move in my additional test harness — **none**

My mistake, not a Grail defect. I passed a `Packet` by value to a test helper and subsequently compared against the moved value.

Command, from `$TMPDIR`:

```sh
"$C" build bounds.grl --deny-warnings -o "$TMPDIR/bounds"
```

Compiler output:

```text
error[E0006]: use of moved, borrowed or partially initialized value: `yes` was moved, so it cannot be read here
   --> bounds.grl:120:74
    |
119 |     boundaries(yes, b"\x03\xFF\xFF\xFF\xFF\x01");
    |                --- `yes` was moved here
120 |     assert(decode(b"\x03\xFF\xFF\xFF\xFF\xFE").expect("nonzero flag") == yes);
    |                                                                          ^^^
    |
    = help: copy it (`yes.clone()`), borrow it (`&yes`), or keep the value the move produced
```

Fixed by comparing before transferring ownership. No submission changes were needed.

- Documentation: `$H/docs/reference.md:300–306,835–836`; `$B/ownership.md:3–5,26–27`.
- Original repro: `$TMPDIR/moved.grl`.
- Full transcript: `$TMPDIR/bounds-build.{cmd,out,err,status}`.
- Corrected harness: `$TMPDIR/bounds.grl`.

### 2. Inapplicable compiler repair suggestion — **poor-message**

The preceding E0006 diagnostic correctly identified my mistake, but explicitly suggested `yes.clone()`. I tried that exact repair in a separate scratch copy. `Packet` derives `Eq`, not `Clone`, so the suggestion does not work as written.

Command, from `$TMPDIR`:

```sh
"$C" check suggestion.grl --deny-warnings
```

Compiler output:

```text
error[E0002]: `Packet` has no method `clone`
   --> suggestion.grl:119:20
    |
119 |     boundaries(yes.clone(), b"\x03\xFF\xFF\xFF\xFF\x01");
    |                    ^^^^^
```

Exit 1. I recommend conditioning the clone suggestion on actual clone availability, or explicitly mentioning the required derive.

- Documentation: `$H/docs/reference.md:300–306,774–779`.
- Repro: `$TMPDIR/suggestion.grl`.
- Full transcript: `$TMPDIR/suggestion.{cmd,out,err,status}`.

**No other friction encountered.** No missing documentation, formatter problems, unexpected allocation failures, or codec compiler errors. The most useful documentation was `$B/bytes-and-text.md:247–260` for endian helpers, `$B/enums-and-errors.md:43–49,219–227` for enum conversion and matching, `$B/records-and-vectors.md:282–306` for stack arrays and slices, and `$H/docs/reference.md:1164` for allocation-free assertions.

## Remaining concerns

None blocking. Two intentionally documented wire-format choices were not specified further by the task: the decoder accepts trailing bytes, and any nonzero Ack flag decodes as true. Encoding always emits canonical `0` or `1`.

The effects report notes that the standard byte-order helpers' allocation properties are inferred rather than explicitly declared. The compiler nevertheless verified the complete submitted call graph as allocation-free.

## Evidence and isolation

All scratch sources, binaries, and transcripts are retained under:

```text
/home/shulgin/grail/.work/p9-astra-t49/tmp/zero_alloc_codec/
```

In particular, `all-effects.out`, `submission.grl`, `final-check.*`, `final-run.*`, `release.*`, `interpreter.*`, `bounds-test.*`, and `bounds-checked.*` preserve the verification evidence.

I worked independently, using only the assigned task and allowlisted public documentation. All shell, file, compiler, and testing operations ran through the paired `archlinux` host with the supplied prefix. No other agents were consulted, inspected, or spawned. No web, git, changelog, audio, or system temporary-directory operations were performed. The static checkout was not modified.
````

### clib_cli · `01a2c33c-54ef-7f55-99e0-56b414baac76`

````text
## Handoff: complete

Implemented and verified **`$W/main.grl`**. The work directory contains only the submission and the two original inputs, `mini_crc.h` and `libmini_crc.a`.

### Solution

The 31-line Grail program:

- Declares the C-compatible `MiniStats` record and all three foreign function bindings.
- Reads the first argument with `env::arg_bytes(1)`, preserving arbitrary Unix filename bytes.
- Uses recoverable `fs::read` for binary input.
- Calls `mini_stats` and `mini_fnv1a64` directly through the supplied static archive.
- Prints the required decimal fields in order, and reports errors to stderr with exit status 1.

### Verification

**Formatting, warning-free checking, and both native builds passed. All 17 tests passed on each build (34/34).**

Exact commands, following the supplied environment prefix:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/checksum"
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/checksum-release"
python3 "$TMPDIR/test_all.py" "$TMPDIR/checksum"
python3 "$TMPDIR/test_all.py" "$TMPDIR/checksum-release"
```

The formatter emitted nothing, the checker reported `ok`, and both builds linked successfully without diagnostics.

The independent test oracle used Python's `zlib.crc32`, explicit FNV-1a arithmetic, and byte statistics. Tests compared exact stdout, stderr, and exit status.

| Coverage | Result |
|---|---|
| Empty file, standard `123456789` vector | PASS |
| Binary data, null bytes, high bytes, all 256 byte values | PASS |
| Spaces, UTF-8 and non-UTF-8 filenames | PASS |
| First argument selection, including a leading dash | PASS |
| Multi-megabyte input and byte sum exceeding `u32` | PASS |
| Missing argument, nonexistent file, directory, empty path, invalid-byte missing path, permission denial | PASS |

Example actual output for `123456789`:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

Example actual stderr, each with status 1 and empty stdout:

```text
error: expected a file path as the first argument
```

```text
error: cannot read file: not-present: not found
```

### Friction and newcomer observations

**No actual compiler errors, warnings, runtime failures, missing documentation, or workarounds were encountered.** The first source draft compiled successfully, passed all initial tests, and remained byte-for-byte unchanged through final verification.

There were three points I needed to understand as a newcomer:

| Point | Resolution and documentation | Primary category |
|---|---|---|
| Whether C pointer and length parameters require separate Grail arguments | A single `&[u8]` parameter supplies both ABI words. `$H/docs/ffi.md:43–56,71–86,225–232` explicitly documents this, including a directly relevant CRC example. | `none` |
| How to allocate an output record without manually initializing every field | `mut stats: MiniStats;` followed by the foreign call with `&mut stats` is the documented pattern. `$H/docs/ffi.md:472–478,501–519`. | `none` |
| How to recover from file-reading failures without aborting or losing filename bytes | Used `env::arg_bytes(1)`, `fs::read`, `.context(...) ?` and fallible `main`. `$B/host-io.md:20–37,61–66,119–138`; `$H/docs/reference.md:997–1014,1677–1685`. | `none` |

For each of those points, the exact compiler commands are the verification commands above. There was no failing compiler output to reproduce.

The documentation also explicitly excludes foreign calls and host filesystem I/O from the checking interpreter (`$H/docs/reference.md:1601–1606`), so I used native execution for runtime validation rather than `run --check`. This was a documented testing constraint, not an encountered failure.

### Retained evidence

All scratch material is under:

`/home/shulgin/grail/.work/p9-astra-t49/tmp/clib_cli/`

| File | Contents |
|---|---|
| `first.grl` | Original first draft, identical to submission |
| `build.sh`, `first.log` | Initial exact commands and full compiler transcript |
| `test_cli.py`, `test.log` | Initial independent 15-case test harness and results |
| `test_all.py` | Final independent 17-case test harness |
| `final.sh`, `final.log` | Final commands and full compiler/test transcripts for both builds |
| `checksum`, `checksum-release` | Verified native executables |

### Remaining concerns

No known correctness defect. The implementation reads the whole file into memory, so memory consumption scales with input size. This matches the supplied one-shot C API. I did not exercise memory exhaustion or force the C library's null-output-pointer error, since the program supplies valid output storage.

### Isolation

I worked independently, using only the assigned task, original inputs, and permitted public documentation. All shell, file, compilation, and testing operations used the paired `archlinux` remote with the supplied literal prefix. I did not inspect the archive or compiler internals, consult other agents, use the web, access other tasks, perform Git operations, or edit the changelog. No generated artifacts remain in `$W`.
````
