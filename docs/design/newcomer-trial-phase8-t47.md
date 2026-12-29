# Grail · Gate 5 · Trial 47

**Verdict: CLEAN** · Blind newcomer evaluation · 29 December 2026 UTC (remote host clock)

All four unedited submissions passed the official grader, their independent specification suites and every required quality check. The audit found **no verified Grail friction** and **no breached trial controls**. This verdict applies to these four briefs, this public corpus and this exact pin, not to all Grail programs or all HTTP features.

| Task | `fmt --check` | `check --no-cache` | `build --no-cache` | Warnings | Official | Independent | Grail findings |
|---|---:|---:|---:|---:|---|---|---:|
| `http_server` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 5/5 | 0 |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 3/3 | 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 4/4 | 0 |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 3/3 | 0 |
| **Total** | **4/4** | **4/4** | **4/4** | **0** | **4/4** | **4/4 · 15/15** | **0** |

Numbers in the first three columns and after official PASS are exit statuses. Each independent suite exited 0. No success is inferred from a tester's self-report or a stdout substring alone.

| `doc` | `limitation` | `bug` | `poor-message` | Control violations | Failed brief requirements |
|---:|---:|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 | 0 | 0 |

**Evidence boundary.** Valgrind Memcheck ran for the three static programs. It could not initialize with the host's stripped dynamic loader for HTTP. The server instead ran under Valgrind Massif with page profiling and descriptor tracking, complemented by a socket-free control, post-close descriptor inspection, Grail live-allocation counts and negative linear checks. This is a positive check of the required cleanup invariants, not a claim that HTTP passed Memcheck. Details and the failed startup receipt appear below.

## 1. Identity, provenance and integrity

- Coordinator: `01a2c2f9-c4c5-7be4-b773-1491a503f161`. Execution: `archlinux`, Linux x86-64. Python 3.14.10, Bun 1.4.5, GCC 16.2.1, GNU ar 2.47, Valgrind 3.25.1.
- Pin: `fb9203c2a1bd3bd7b6327f446a91f76203a5d8c9`. No pin build, checkout change, commit or compiler substitution.
- Compiler SHA-256: `5e5f5fcff0f259d3a652c3f1d1cff79b2c25bd8935004bed31ff3dbd57d72336`.
- All evidence paths are relative to `$R` unless qualified. `$W` in an appendix means that tester's own `$R/work/<id>`.

```sh
H=/home/shulgin/grail/.work/gate5-fb9203c2a/checkout
R=/home/shulgin/grail/.work/p9-astra-t47
B="$R/_book_rendered"
C="$H/.work/native/69c89f1f58aa6fd62b8327f7/grail"
export H R B C SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" GIT_OPTIONAL_LOCKS=0
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
# Use a fresh stage identifier for each replay, before running any tools.
export TMPDIR="$R/tmp/$stage"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
mkdir -p "$TMPDIR"
cd "$R"
```

All shells, reads, writes, probes, builds and grading used `borg.exec(..., host="archlinux")`. The Borg session layer handled only coordination, message/audit retrieval and transport. Every execution was prefixed with the required audio, home, PATH, temp and cache environment. The tester prefix and commands are archived, not reconstructed from the handoffs. The staging root initially lacked the expected empty `work/`, `tasks/` and `verify/` directories; the coordinator created them **outside** the checkout before launch. The host lacked `hostname`; `uname -n` identified it.

### Three-way read-only check

`audit/pin.py` ran `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, retaining the status bytes. It hashed the compiler, checked both manifests, counted markers, and recorded a sorted JSON-lines `lstat` inventory, including root, hidden and ignored entries. Rows contain relative path, mode/type, UID, GID, device, inode, link count, size, nanosecond mtime and ctime, and any symlink target. No symlink traversal. Access time is excluded because reads can change it. This is a metadata census, not a recursive content hash.

| Phase | UTC | HEAD and compiler | Status bytes | Entries | Added / modified / removed vs. baseline |
|---|---|---|---:|---:|---|
| before | 18:05:46 | both match | 0 | 13,644 | baseline |
| after | 18:10:17 | both match | 0 | 13,644 | 0 / 0 / 0 |
| close | 18:31:26 | both match | 0 | 13,644 | 0 / 0 / 0 |

Each snapshot has SHA-256 `adcf1e9368e6abe206f1c447f3325d5dbe1697fabe80048ee0575ca27e3046a0`. See `audit/{before,after,close}.{log,lstat,status}`, the per-stage `.checks` files and the `added`, `modified`, `removed` lists. No change was observed across either interval.

### Blind inputs

The coordinator read `$H/tests/design-completion/newcomer-p5/tasks.json`; each `tasks/<id>/TASK.md` contains only the title as a heading, a blank line and the unaltered brief. For the CLI the coordinator ran, from its work directory:

```sh
D="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$D/mini_crc.c" -o "$R/tmp/coord-pre/mini_crc.o"
ar rcs libmini_crc.a "$R/tmp/coord-pre/mini_crc.o"
```

The header was copied byte-for-byte. The work directory initially exposed only `mini_crc.h` and `libmini_crc.a`; the object, C implementation and grader were not supplied. The public set was exactly 27 top-level rendered `$B/*.md` chapters, zero `{{(example|source|perf):` matches, plus `$H/docs/{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md`. No raw book or other document was authorized. Counts and hashes were verified before launch, after handoff and at close (work hashes from handoff onward).

| Receipt | Contents | SHA-256 of receipt |
|---|---|---|
| `audit/public.sha256` | 35 public documents | `e0a1cb0fcbe754297e7eeddad22a47bbe9252b417d5d5cc31552c9374149093a` |
| `audit/input.sha256` | four briefs, header, archive | `afc926fb2601879e1a352103d337f94a1d5f337154da20add60aeb7685bfe5da` |
| `audit/work.sha256` | four sources plus two original CLI inputs | `36d0dc79fa3d2e666291e9f9c75c14be9a11da9c2546caa37597926ebab8371a` |
| `audit/launch.json` | requests and spawn receipts | `bc00ddcb57558ae2f9d4834bd57e38ba73ac1f67f69f0e5431f3eb6e641b199c` |
| `audit/sessions.json` | selected registry and inspection fields, complete tool-call code, handoff texts | `cc5854c98e9b432284ad9484c79f16dd5f557319a811f8a130d1bade07e9030e` |
| `audit/quality.json` | command lines, CWD, environment roots, exits, streams and filesystem observations | `4d2967faaaa908b02fcdc7fc0007975f5b443a9f7017afebd7349b471433a0ba` |

**Handoff SHA-256** (paths shortened relative to `$R`)

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
5a3234af7092b04773d08a56b18e737bef1a20575b5e527a0adb0f235317f8fd  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
601822948ed93bf8130baa4c910bbb7f955ac5f9c82890b01cc9d3c17772b8be  work/generic_btree/main.grl
71c041a96927682ac1b8465f2a83f0ffb91f4a7244029a485fe772e20dc81939  work/http_server/main.grl
e22731a9d86d27fcc351e1d62490310490ae8a0305dfe4d56adc760c81479662  work/zero_alloc_codec/main.grl
```

## 2. Session and isolation audit

One concurrent `borg.batch` of four fresh direct `spawn_agent` calls; no other tester, helper, replacement, extra trial, retry or reconfiguration. All four requested and returned **`openai/gpt-6.3-astra`, effort `max`, speed `standard`**. Completion was collected by event-driven `borg.wait_agent` and delivered team results, not by inspecting ongoing work. Inspection, grader access and submission review began after all four finished.

| Direct child | Exact session ID | State | Inspection messages | Tool calls | Remote shells | Deviations |
|---|---|---|---:|---:|---:|---:|
| `http_server` | `01a2c2fb-1d33-7405-99a7-ba9b970e9b30` | completed | 36 | 16 | 13 | 0 |
| `generic_btree` | `01a2c2fb-1d6d-7266-bdfc-20fa95f155f2` | completed | 22 | 10 | 8 | 0 |
| `zero_alloc_codec` | `01a2c2fb-1d79-7621-ac8e-c2d669644e6d` | completed | 20 | 9 | 8 | 0 |
| `clib_cli` | `01a2c2fb-1d84-775d-9e69-75f01bf10df6` | completed | 20 | 9 | 7 | 0 |

I matched `borg.list_agents()` to the four launch IDs and `borg.inspect_agent(target=<id>, include_tools=True, limit=500)` for **each**. Because that view abbreviates tools, I expanded the same four sessions' call and result events via `borg.query_history`. Each wrapper in event 4 uses the exact assigned prefix and `borg.exec(...,host='archlinux')`. I reviewed all 44 calls and corresponding results, including the 36 shell invocations; the other operations were Borg session controls. The HTTP session's goal mechanism continued once in the **same** session to repeat its checks, not to receive feedback. Both handoff messages are preserved below.

- Only the tester's own `TASK.md`, work and temp areas, the executable, and allowlisted documents were used. All testers received explicit prohibitions against implementation, raw templates, unlisted docs, design/history/changelog, other workspaces and following implementation references. The only other supplied files were the CLI header and archive. No grader or scoring details were provided.
- Observed forbidden reads, local commands, peer communication between testers, hints, model changes, edits under `$H` and cross-directory work: **0 each**. Normal compiler resolution via `GRAIL_HOME` is distinct from a tester reading implementation files. This is a transcript and filesystem audit, not a claim of kernel-enforced isolation.
- Namespaces: `tmp/<id>` and `tmp/<id>/cache` for tester scratch and ordinary cached operations. Coordinator stages have separate `tmp/coord-*` roots. No cache of the checkout was used as an output. The original CLI inputs remained byte-for-byte unchanged. No work directory contained a `target/` or a generated executable at handoff or close.

## 3. Quality checks and official grader

`audit/quality.py` records each invocation, including exact `-o` paths. For each task from `work/<id>` with fresh `coord-{fmt,check,build}-<id>` stages:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$R/tmp/coord-build-$id/main"
```

All 12 exited 0; formatting was silent, each check printed `ok`, builds emitted link/completion progress, no warnings. For each command Linux inotify watched the work and fresh temp parents for creation, writes, moves and deletion of `target` and `cache`, plus a final existence check. **0 matching events**, **0 remaining paths** in this pass. `-o` selects the output location; `--no-cache` is not a request to change the default output path (`reference.md:1781–1785`).

The coordinator copied the full frozen directories to `grading/<id>` and ran the unmodified pinned grader (SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`) with explicit compiler selection, not the self-test or an automatic compiler build:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$id" --dir "$R/grading/$id" --compiler "$C"
```

```text
PASS [http_server]: port=35629, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The official grader uses normal caching, creating four isolated `tmp/coord-grade-<id>/cache` roots and two `target` directories **inside the grading copies** (B-tree and codec). It rebuilds the C fixture there. These are expected grader products, not stray no-cache writes. Original work files were rehashed before and after grading, and the grader's four sources compared equal to the frozen sources. Independent CLI checks used the actual staged archive, not the grader rebuild.

## 4. Independent verification

I read the frozen sources and wrote the tests independently of the testers' scripts. The common harness is `verify/common.py`. Positive runs exercise original executables; deeper tests reuse the implementation unchanged with new test entry points or add observation points in separate verification copies. Negative controls mutate **only** copies. A compiler refusal or a signal counts as success only for a specifically documented negative control, never for a submission. `verify/<id>/{suite.rc,suite.log,runs.jsonl}` contain exit, test and subprocess receipts; HTTP server launches and network observations are in `test_http.py` and its suite log. Debug and release refer to default native and `--release` builds. Pure programs also ran in `grail run --check`; host files and C calls are outside that interpreter's scope (`reference.md:1601–1606`).

Replay from `$R/verify` using a fresh remote stage per invocation, the environment above, `ulimit -c 0`, and the retained build outputs. To preserve the archived logs, replay on a separate verification copy or archive them first.

```sh
python3 -u -m unittest -v test_http
python3 -u -m unittest -v test_tree
python3 -u -m unittest -v test_codec
python3 -u -m unittest -v test_cli
```

The concrete Memcheck settings are `valgrind --vgdb=no --track-fds=yes --leak-check=full --show-leak-kinds=all --errors-for-leak-kinds=definite,possible,indirect --error-exitcode=97 --log-file=…`. Every completed Memcheck receipt has zero errors, zero reported bytes in use at exit and only inherited descriptors. Grail manages its own arenas: even an allocating B-tree can show zero libc allocations. I did **not** treat Memcheck's counter as proof of the language-level no-allocation property. Native cleanup semantics are documented in `$B/cleanup-and-boundaries.md:73–76,186–189`.

### 4.1 HTTP server — PASS

`tasks/http_server/TASK.md:4–10` → `work/http_server/main.grl:5–29,31–40,42–79`; `verify/test_http.py:19–154,155–241`.

1. Source binds the literal IPv4 loopback on port zero and prints the actual port. Reading a strict `LISTEN [1-9][0-9]*` line from a pipe **before** sending requests tests flushing. Clients used only `127.0.0.1`. The runner checked a legal port, an exact HTTP/1.1 status line, unique header fields, correct byte length, `Connection: close`, no conflicting transfer encoding, exact body and EOF. It required exit 0 with no extra stdout or stderr.
2. Each full route pass covered 20 cases, including health, empty and nested echoes, literal escaped bytes, multibyte text, query exclusion, a 59,000-byte echo, an exactly 65,536-byte header block, wrong methods and near-miss paths, a POST with body, half-close and recovery after ten abandoned requests. Default and release each ran 512 additional echo requests on 48 workers **while 16 other sockets were held incomplete**. Request-line and CRLF terminator splits exercised the scanner. None received a premature response. After `POST /shutdown` returned `200 OK` / `bye`, a fresh connection was refused, the process was still alive, and all 16 requests completed correctly in reverse order. A separate idle client got EOF after 5.001 s without delaying the shutdown reply.
3. `defer stream.close()` at line 40 covers all exits. `shutdown()` at 62 wakes `accept` without consuming the listener. `task_scope` at 74–78 joins before line 79 consumes it. Removing either close yields E6202, not a silently dropped owner. See `$B/standard-library.md:91–118,162–186`, `$B/concurrency.md:440–443,470–479,520–522`, `$B/host-io.md:26` and `reference.md:1440–1453`.
4. `verify/http_server/records.py` observed the original process after successive batches of 10, 100 and 500 completed health requests; only one socket (the same listener) remained at each sample. `live.grl` adds `task::containment_stats().live_allocations` measurements around that implementation and a short observation window after close. With 128 echos, eight draining requests and the route checks it printed `DRAINED 0 0`; `/proc/<own child>/fd` then held no sockets. Only the scheduler's `eventfd` and `io_uring` anonymous descriptors remained above stdio. This matches the socket-free `control.grl` timer. See `reference.md:1394–1395` and the instrumentation adjudication below.

### 4.2 Generic B-tree — PASS

`tasks/generic_btree/TASK.md:3–9` → `work/generic_btree/main.grl:4–16,24–87,90–134,136–180`; `verify/test_tree.py:9–end`, `verify/tree_cases.grl:1–82`.

- This is a node-based minimum-degree-three tree. A six-entry overflow promotes a separator, retains two entries on the left and three on the right, and splits child vectors at three. Root growth replaces and moves the full root. The implementation has `new`, `len`, `insert -> V?`, `get -> (&V)?` and borrowed in-order traversal. `locate` uses natural `<` and `==` on generic borrowed keys; neither forbidden manual dispatch occurs. `mem::replace` returns the previous owner without incrementing length.
- Lines 136–156 implement the specified permutation of 50 keys, replace 0/10/20/30/40 with old-value checks and exercise all lookups plus a miss. Lines 158–179 exercise ten distinct out-of-order strings. Both traversals assert strict order and count. Independent verification checked the permutation, names, API and exact `OK u64=50 str=10 sorted=true` plus LF, empty stderr and exit 0 in native, release and checked modes.
- Additional default/release harnesses exercise empty, ascending, descending and full-cycle permuted insertions (4,096 keys per populated tree), overwrite **every** key, check owners and exact traversal, and insert/replace 1,024 owned string keys. Recursive checks cover maximum five entries, non-root minimum two, internal arity, equal leaf depth, total count, multi-level growth and sorted projection. Two distinct NaN bit patterns and signed zeros exercise the documented total-order equivalence. Both original and stress native programs passed Memcheck. Mutating while a lookup or traversal is live is rejected. See `$B/generics.md:235–248`, `$B/records-and-vectors.md:38–47,61–74`, `$B/ownership.md:122–123,296–314`.

### 4.3 Zero-allocation codec — PASS

`tasks/zero_alloc_codec/TASK.md:3–7` → `work/zero_alloc_codec/main.grl:1–24,26–84,86–125`; `verify/test_codec.py:15–end`.

- Checked discriminants 1/2/3, required payload and error declarations, checked `Kind::from_u8` at line 63, exact borrowed signatures and pre-write/read length guards were verified. The stack `[64]u8` helper compares independent expected wires, round-trips all three variants and checks empty, kind 99, two-byte Data and insufficient output. Exact output: `OK roundtrip=3 errors=4` plus LF, no stderr, exit 0 in all three modes.
- Python `struct.pack` with `>BI`, `>BIHB` and `>BIB` supplied 35 independent wires across 0, 1, mixed-endian-sensitive, high-bit and maximal sequence values, length/tag extremes and both booleans. Each pass checked 245 proper prefixes and 245 short capacities, exact fit, extra room, offset slices, sentinels, lengths, decoded values and **all 253** unknown kind bytes. The exercise ran 100 times per native mode under Memcheck, separately from the original.
- `"$C" check --no-cache --deny-warnings --strict-refinements --report effects "$R/work/zero_alloc_codec/main.grl"` succeeded. The five promised functions report `alloc 0`; both codec functions also report `panic 0`. The assertions in test helpers can fail, so those helpers are not claimed panic-free. A copy adding `$no_panic` to both codec functions passed. See `verify/zero_alloc_codec/{effects.txt,proved.grl}`.
- Same-executable page control (`memory.grl`, `memory_entry.grl`): `valgrind --vgdb=no --enable-debuginfod=no --tool=massif --pages-as-heap=yes --time-unit=B --detailed-freq=1` with separate logs and profiles for `B` (baseline), `C` (codec), `P` (allocating vector). All 21 baseline and codec page samples matched; both peaked at 3,477,504 bytes. The positive control peaked at 4,526,080 bytes. This detects page growth, not individual slab allocations. The compiler proof and allocating mutation establish the stronger contract. See `$B/bytes-and-text.md:243–260`, `reference.md:260–277,1164–1165,1171–1184`.

### 4.4 C-library CLI — PASS

`tasks/clib_cli/TASK.md:3–7` → `work/clib_cli/main.grl:4–15,17–31` and `mini_crc.h:7–19`; `verify/test_cli.py:22–end`.

- The C11 driver built with `cc -std=c11 -O2 -Wall -Wextra -Werror driver.c libmini_crc.a -o driver` and used the public header and staged archive. C reported size 24, alignment 8 and offsets `0 8 16 20 21 22` for `bytes byte_sum crc32 min_byte max_byte pad`. The Grail copy checked each via compile-time `size_of`, `align_of`, `offset_of` assertions. The driver exercised the documented null output status and all three symbols. The Grail copy additionally called `mini_crc32` and checked it against the returned record; the original appropriately calls `mini_stats` and `mini_fnv1a64`. C, Grail and Python agreed on a binary fixture. See `ffi.md:21–26,71–83,369–389,472–512` and `reference.md:1295`.
- The oracle independently computed length, byte sum, min/max (zero for empty), `zlib.crc32`, and byte-by-byte FNV-1a modulo 2⁶⁴. Default and release each matched all six unsigned decimal fields, order, separators, LF, exit 0 and empty stderr on nine files. Fixtures included empty, standard digits, single 0/255, non-UTF-8 path and binary data, a Unicode name with whitespace and all byte values, a leading dash, seeded 1 MiB + 53 and 17,000,001 high bytes (sum 4,335,000,255). An extra argument confirmed first-path selection.
- No argument, missing file, empty path, directory, invalid-byte missing path, denied mode and non-directory path component all had exit **1**, empty stdout and clear error stderr in both modes. Raw path escapes and empty quotes were checked. Memcheck covered successful, empty, binary, error and ABI paths. See `$B/host-io.md:20–37,61–66,119–138` and `reference.md:997–1014,1675–1685`.

### Final independent receipts

**`http_server` · exit 0**

```text
test_idle (test_http.Server.test_idle) ... LISTEN 38555; idle EOF in 5.001
clean exit 0
ok
test_linear (test_http.Server.test_linear) ... stream error[E6202]: linear value must be consumed
listener error[E6202]: linear value must be consumed
ok
test_liveness (test_http.Server.test_liveness) ... LISTEN 45981; 20 route/boundary checks and 10 early disconnects OK; 128 echos/24 workers; 8 drained after bye + refusal; live and post-close b'DRAINED 0 0\n' ['anon_inode:[eventfd]', 'anon_inode:[io_uring]']
clean exit 0
ok
test_native (test_http.Server.test_native) ... LISTEN 41691; 20 route/boundary checks and 10 early disconnects OK; 512 echos/48 workers; 16 drained after bye + refusal; clean exit 0
LISTEN 35531; 20 route/boundary checks and 10 early disconnects OK; 512 echos/48 workers; 16 drained after bye + refusal; clean exit 0
ok
test_valgrind (test_http.Server.test_valgrind) ... LISTEN 46427; 20 route/boundary checks and 10 early disconnects OK; 12 echos/4 workers; 3 drained after bye + refusal; clean exit 0
68 page snapshots, peak 643375104
server and socket-free timer control: 2 matching reactor descriptors above stdio
ok

----------------------------------------------------------------------
Ran 5 tests in 18.369s

OK
```

**`generic_btree` · exit 0**

```text
test_borrow (test_tree.BTree.test_borrow) ... lookup error[E0008]: borrow conflicts with active access
order error[E0008]: borrow conflicts with active access
ok
test_invariants (test_tree.BTree.test_invariants) ... stress Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
3 x 4096 numeric, 1024 string, duplicates, NaN and signed zero OK
ok
test_original (test_tree.BTree.test_original) ... original Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
exact dev/release/interpreter rc=0 stdout b'OK u64=50 str=10 sorted=true\n'
ok

----------------------------------------------------------------------
Ran 3 tests in 7.357s

OK
```

**`zero_alloc_codec` · exit 0**

```text
test_contract (test_codec.Codec.test_contract) ... load error: cannot prove the refinement `(4 <= self.len()) && (at <= self.len() - 4)`
load False -6 b'error: refinement violated: (4 <= self.len()) && (at <= self.len() - 4)\n --> load_runtime.grl:1:31\n = called from load_runtime.grl:2:32\n = required by load_u32_be at lib/bytes'
load True -6 b'error: refinement violated: (4 <= self.len()) && (at <= self.len() - 4)\n --> load_runtime.grl:1:31\n = called from load_runtime.grl:2:13\n = required by load_u32_be at lib/bytes'
store error: cannot prove the refinement `(4 <= self.len()) && (at <= self.len() - 4)`
store False -6 b'error: refinement violated: (4 <= self.len()) && (at <= self.len() - 4)\n --> store_runtime.grl:1:35\n = called from store_runtime.grl:2:36\n = required by store_u32_be at lib/by'
store True -6 b'error: refinement violated: (4 <= self.len()) && (at <= self.len() - 4)\n --> store_runtime.grl:1:35\n = required by store_u32_be at lib/bytes.grl:172:9\n'
ok
test_effect_guards (test_codec.Codec.test_effect_guards) ... alloc error[E6221]: `$no_alloc` function `verify` performs a heap allocation: it calls verify -> rt_new -> rt_alloc_unzeroed
ok
test_original (test_codec.Codec.test_original) ... original Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
exact dev/release/interpreter rc=0 stdout b'OK roundtrip=3 errors=4\n'
ok
test_packets (test_codec.Codec.test_packets) ... vectorsFalse Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
vectorsTrue Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
35 struct.pack vectors 245 prefixes and short capacities each, 253 invalid tags; x100 per mode
page profiles: baseline == codec; 21 samples; peaks {'B': 3477504, 'C': 3477504, 'P': 4526080}
ok

----------------------------------------------------------------------
Ran 4 tests in 13.765s

OK
```

**`clib_cli` · exit 0**

```text
test_files (test_cli.CLI.test_files) ... fileemp Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
filedig Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
fileraw Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
bytes=17000001 sum=4335000255 min=255 max=255 crc=4101484545 fnv=2344335936159763758
9 exact reference outputs x both modes
missing0 Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
[] 1 b'error: missing file path (usage: main FILE)'
missing1 Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
[b'absent'] 1 b'error: cannot read file: absent: not found'
[b''] 1 b'error: cannot read file: "": not found'
[b'.'] 1 b'error: cannot read file: .: is a directory'
[b'absent-\xff'] 1 b'error: cannot read file: absent-\\xff: not found'
[b'denied'] 1 b'error: cannot read file: denied: permission denied'
[b'digits/child'] 1 b'error: cannot read file: digits/child: not a directory'
ok
test_invalid_ffi (test_cli.CLI.test_invalid_ffi) ... init error[E0006]: use of moved, borrowed or partially initialized value: `stats` holds no value yet
unsafe error[E0020]: extern C call requires an unsafe block
outparam error: an extern C out-parameter must be &mut a handle, CPtr, CMutPtr or `$c struct`
ok
test_records (test_cli.CLI.test_records) ... abi Memcheck OK  0 allocs, 0 frees, 0 bytes allocated
MiniStats: size align offsets 24 8 0 8 16 20 21 22 ; C, Grail, Python agree across all three calls
ok

----------------------------------------------------------------------
Ran 3 tests in 11.964s

OK
```

The 64-file test and receipt index is `audit/verification.sha256` (SHA-256 `9ff47a816aa2c10f6b209172465af366942043bb02d1429247b9611fc9c5a127`). Verify from `$R` using `sha256sum -c audit/verification.sha256`.

## 5. Adjudication ledger

One primary category per verified root cause. `none` is not a fifth defect category. A task failure would independently block CLEAN even if no Grail cause existed. No independent failure of a specified task behavior remained.

### Tester reports and independent reproduction

- **HTTP — none.** Neither handoff identified a defect or workaround. The report's implementation limits were checked against `TASK.md:4–10`, source lines 5–29, 49–62 and observed behavior, not counted as public API restrictions. The native server drained correctly. The first and continuation handoffs are distinct messages, not independent votes.
- **Tree — none (Python quoting).** Session event 10, result 11. `verify/probes/search.txt:1` is the actual wrapper call. An ordinary Python literal containing `\.insert\(` produces the `SyntaxWarning` below under Python 3.14; prefixing the triple-quoted command with `r` removes it. Reproduction: compile the saved wrapper with `python3 -Wall -c` and a `def remote(cmd,limit): print(cmd)` stub; run the printed command using `/bin/sh -c` under the stage exports. Both searches exited 0 with 63 lines of matches, identical after sorting. `verify/probes/{plain,raw}` retain the output. The warning arose before any compiler call, not from `$C` or a missing Grail reference. The same source then passed all compiler checks and the relevant Ord and traversal examples matched behavior.
- **Codec — none (informational dependency rows).** Repeated `--report effects` against the pinned source: `verify/zero_alloc_codec/effects.txt:1–10` names four inferred, not declared, endian dependencies. `reference.md:1171–1184` allows inferred facts within a package and explains the report. The checked guarantees hold; no edit or warning was required. Rejection of an actual allocation is shown below.
- **CLI — none.** There was no tester-reported error to reconstruct. Rechecked the claimed path, recoverable error and ABI behavior rather than relying on the absence of a complaint. Negative CLI cases are required behavior, not compiler friction.

### Diagnostic and contract controls — all expected, zero findings

Relative to `verify/<id>/`, use `"$C" check --no-cache FILE.grl` (add `--strict-refinements` for load/store). Each rejection below exited 1. The archived `.diag` files contain the full compiler messages, and `runs.jsonl` captures exact arguments and output. The ledger records the offending mutation, not a purported error in the original.

| Probe and site | Reproduction / expected boundary | Observed and ruling |
|---|---|---|
| `http_server/stream.grl:43:9`, `listener.grl:80:1` | Omit respectively source line 40 or 79 | E6202 `linear value must be consumed`, identifies the unconsumed owner, exit and cleanup advice. Correct (`reference.md:862–880,1442–1453`). |
| `generic_btree/{lookup,order}.grl:156–158` | Retain `get` value or traversal, insert, use retained borrow | E0008 `borrow conflicts with active access` at 157:5, identifying the origin and use. Correct (`ownership.md:296–314`). |
| `zero_alloc_codec/alloc.grl:103:21` | Replace stack buffer with `mut buf := []u8[0; 64];` | E6221 names `verify -> rt_new -> rt_alloc_unzeroed` and recommends fixed stack storage. Correct (`reference.md:1164`). |
| `zero_alloc_codec/{load,store}.grl:1:50` | Access a four-byte field without proving the offset | Strict rejection names `(4 <= self.len()) && (at <= self.len() - 4)` and the relevant helper. Correct (`bytes-and-text.md:255–260`). |
| `clib_cli/init.grl:23:22` | Read `stats.bytes` before C fills the slot | E0006 `` `stats` holds no value yet ``; zeroed storage is not an initialized Grail value (`ffi.md:507–512`). |
| `clib_cli/unsafe.grl:27:30`, `outparam.grl:15:72` | Remove the unsafe block, or use `&mut i64` as a C out-slot | E0020 explicitly requires unsafe; separate rejection lists legal out-parameter types. Both correct (`ffi.md:494–505`, `reference.md:1571`). |

For the runtime contract boundary, `"$C" build --no-cache --deny-warnings [--release] <op>_runtime.grl -o <out>` followed by `<out>` for `op=load,store` exercised a four-byte access at offset one of a four-byte slice. All four **deliberately invalid probe binaries** terminated by SIGABRT (Python return code −6), naming the violated precondition at `load_runtime.grl:1:31` / `store_runtime.grl:1:35`. In contrast, the guarded codec handled every short input and output via its documented error values. No delivered program aborted.

### Instrumentation and coordinator observations — non-Grail

- **Dynamic loader.** `verify/http_server/startup.vg` records the failed default Memcheck start: mandatory `memcmp` redirection in `ld-linux-x86-64.so.2` unavailable. The loader build ID was `e2f2bc1f76f8a89c05a7a8a30d489412d05d9ef1`. The platform lookup for matching debug info found no symbols (a zero-byte negative entry was observed in the host's debuginfod cache; this is separate from all Grail caches). No packages or system settings were changed. This happened before application startup, not in Grail. No suppressions or mismatched symbols were used.
- **Two descriptors.** The initial all-inherited-only expectation was too broad for a scheduler process. Reproduce using `test_http.Server.test_valgrind` at `verify/test_http.py:155` with `valgrind --vgdb=no --enable-debuginfod=no --tool=massif --pages-as-heap=yes --track-fds=yes --log-file=… --massif-out-file=…`. Both original server and socket-free timer control exit 0 showing `5 open (3 inherited)`, with identical two runtime origins, `rt_os_uring_open` and `rt_syscall`. Compare `server.massif.vg` and `baseline.massif.vg`. Post-close observation identifies the two anonymous reactor resources and verifies no live socket, no growth with request count and no live Grail allocations. They last for the process, do not accumulate per connection, are not linear stream/listener leaks and violate no cited guarantee. The page peak is a mapping measurement, not live object bytes. Neither a runtime bug nor an ignored failed task check.
- **QA development.** The coordinator corrected quoting in the Python probe generator, a numeric `println` (compiler requested an f-string) and an empty entry fragment from a source extraction pattern (compiler correctly diagnosed missing `main`). All were in the verification harness only. A large audit transfer failed before the file was staged; the coordinator transferred smaller pieces and verified their contents. A later staging timeout was resolved by splitting and verifying the report transfer. No testers were rerun. Final Pyright/LSP and clangd checks of the remote harness were clean (`audit/{pyright,lsp,clangd}.log`).

### Submission-only observations (non-Grail)

- The HTTP submission is a one-request, connection-close service. It caps headers at 64 KiB, uses five-second read/write limits, and routes on path bytes up to `?` without percent decoding (`main.grl:5–29,36,49–62`). It dispatches after complete headers, not after parsing a general request body, and does not implement a general-purpose HTTP stack. For example, `/echo/a%20b` returns the literal `a%20b`. The brief does not require request-body processing, percent decoding or persistent connections. The stated route bodies, lengths, close behavior and drain all passed.
- The codec accepts trailing data and treats any nonzero Ack flag as true (`main.grl:65–82`). The brief defines neither trailing-byte rejection nor a separate invalid-boolean error. It emits canonical 0/1 and correctly implements the required errors. No extra protocol rule was scored.

**Decision.** Every mandatory pass condition was met, with zero verified Grail defects in the four categories. The instrumentation qualifications above are disclosed independently of the verdict. The verdict is **CLEAN**.

## Appendix · Verbatim tester handoffs

Outer four-backtick fences preserve each message as Markdown source, including its original inner fences. The HTTP session's original handoff and same-session revalidation are both included. No text inside the outer fences was edited.

### `http_server` · initial handoff

````markdown
## Delivered

Implemented the standalone HTTP/1.1 server in **`$W/main.grl`** (80 lines, 2,686 bytes). It is the only file in the supplied work directory.

- Binds to `127.0.0.1:0` and prints `LISTEN <port>` immediately.
- Handles concurrent connections using `task_scope`.
- Implements all requested routes, status codes, bodies, `Content-Length` and `Connection: close`.
- Stops accepting connections on shutdown, drains existing handlers and exits successfully.
- Closes every stream through `defer` and closes the listener after the task scope finishes.

## Checks and results

All commands ran remotely on `archlinux` with the exact supplied prefix.

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | Passed |
| `"$C" fmt --check main.grl` | Passed, exit 0 |
| `"$C" check main.grl --deny-warnings` | `ok`, exit 0 |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/http_server"` | Passed, 18 modules linked |
| `"$C" check main.grl --deny-warnings --no-cache` | `ok`, exit 0 |
| `ls -la "$W"` | Only `main.grl` present |

### Runtime verification

Command:

```sh
python3 "$TMPDIR/verify.py" "$TMPDIR/http_server"
```

Actual output:

```text
LISTEN 42555
PASS 12 route/byte/framing cases; each response verified through EOF
PASS abandoned request and 256 echo requests with 32 workers while two clients were waiting
PASS bye, new connection refused, both in-flight responses finished after shutdown
PASS exit 0, no extra stdout or stderr
```

The tests included UTF-8 echo content, an empty echo, a 48,000-byte echo, incorrect methods, unknown routes, fragmented requests, concurrent clients and graceful shutdown.

Additional command:

```sh
python3 "$TMPDIR/idle.py" "$TMPDIR/http_server"
```

Actual output:

```text
LISTEN 36947
PASS idle request closed after 5.002s; exit 0 with no extra output
```

Both test scripts and the executable remain in the assigned `$TMPDIR`, not the source directory.

## Friction report

**Primary category: none.**

No compiler errors, warnings, formatter failures, failed runtime tests, misleading diagnostics, missing documentation, language workarounds or self-errors occurred. The initial implementation passed its first compiler check and required no corrective source edits.

The following documentation directly supported the implementation:

| Allowlisted document | Lines | Guidance used |
|---|---:|---|
| `$B/standard-library.md` | 77–118, 162–186 | Socket binding, timeouts, shutdown and linear stream cleanup |
| `$B/concurrency.md` | 440–486, 524–537 | Scoped handlers, shared listener borrowing and graceful shutdown |
| `$B/host-io.md` | 26–29 | Unbuffered stdout |
| `$B/bytes-and-text.md` | 138–151, 226–232 | Byte-oriented parsing and response formatting |
| `$B/standard-library.md` | 243–261 | Monotonic elapsed time |
| `$H/docs/reference.md` | 1440–1453 | Concrete TCP signatures and ownership requirements |
| `$H/docs/reference.md` | 1781–1785 | Build, check and formatter commands |

There are no failure reproductions or diagnostic workarounds to report.

**Implementation boundaries:** The server accepts headers up to 64 KiB, applies a five-second total header-read deadline and a five-second write timeout, and handles one request per connection. Echo preserves the supplied path bytes without percent-decoding and excludes the query string. These are implementation choices, not Grail limitations.

No project configuration changes, commits or outside resources were used.
````

### `http_server` · same-session revalidation

````markdown
**Completed and reverified.** The delivered `$W/main.grl` remains unchanged and is the only file in the work directory.

All final checks ran on `archlinux` with the supplied prefix:

| Command | Result |
|---|---|
| `"$C" fmt --check main.grl` | Passed |
| `"$C" check main.grl --deny-warnings` | `ok` |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/http_server"` | Linked successfully |
| `python3 "$TMPDIR/verify.py" "$TMPDIR/http_server"` | Passed all 12 route/framing cases, 256 concurrent echo requests and graceful shutdown |
| `python3 "$TMPDIR/idle.py" "$TMPDIR/http_server"` | Passed; idle connection closed after 5.001 seconds |

The shutdown test confirmed that new connections were refused, both outstanding requests completed successfully, and the server exited with code 0 without additional stdout or stderr.

**Friction category: none.** No new errors, warnings, documentation gaps or workarounds arose during revalidation. The original implementation and friction report remain accurate. All test and build artifacts remain outside the work directory in `$TMPDIR`.

<!-- GOAL_COMPLETE -->
````

### `generic_btree`

````markdown
## Delivered

`$W/main.grl` — 180 lines of formatted, standalone Grail source. It is the only file in the supplied work directory.

Implemented a genuine in-memory B-tree with minimum degree 3, recursive child nodes, overflow splitting, median promotion, and root growth.

- `BTree<K: order::Ord, V>` with `new`, `len`, `insert`, `get`, and `in_order` (lines 90–126).
- Natural generic `<` and `==` comparisons, without manual interface dispatch (lines 24–34).
- Both required instantiations and their assertions (lines 136–180).
- All 50 numeric insertions in the specified order, five overwrites checking the returned old values, all 50 lookups, and strictly increasing traversal.
- Ten distinct out-of-order string insertions, all ten lookups, and strictly increasing traversal.

## Verification

All commands ran remotely on `archlinux` with the supplied prefix. The following are the exact verification commands after that prefix:

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | Exit 0, `formatted main.grl` |
| `"$C" check main.grl --deny-warnings` | Exit 0, `ok`; 3 cached, 10 checked |
| `"$C" fmt --check main.grl` | Exit 0, no output |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/main"` | Exit 0, 13 modules compiled |
| `"$TMPDIR/main" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr" \|\| { rc=$?; cat "$TMPDIR/stderr"; exit "$rc"; }` | Exit 0 |
| `printf 'OK u64=50 str=10 sorted=true\n' \| cmp - "$TMPDIR/stdout"` | Exit 0, byte-for-byte match |
| `test ! -s "$TMPDIR/stderr"` | Exit 0, empty stderr |

**Actual program stdout:**
```text
OK u64=50 str=10 sorted=true
```

The compiler's check completion message was:
```text
    Finished check in 0.65s (3 cached, 10 checked)
```

The build completion message was:
```text
    Finished /home/shulgin/grail/.work/p9-astra-t47/tmp/generic_btree/main in 0.66s (0 cached, 13 compiled)
```

## Friction and findings

**No Grail compiler errors, warnings, bugs, missing documentation, or compiler workarounds encountered.** The first complete source passed the checker and native execution.

The following documentation was particularly useful:

| Source location | Allowlisted documentation | Finding |
|---|---|---|
| `main.grl:13–16` | `$B/records-and-vectors.md:38–47` | Recursive child vectors provide sufficient indirection without `Box`. |
| `main.grl:24–34` | `$B/generics.md:235–248` | `order::Ord` supplies natural equality and ordering operators on borrowed generic keys. The documented total-order treatment of NaN is accounted for. |
| `main.grl:48–59` | `$B/records-and-vectors.md:61–74` | `split_off`, `pop`, and `insert` support moving entries and children during splits. |
| `main.grl:64,109` | `$B/ownership.md:122–123` | `mem::replace` permits value replacement and root growth without copying owned data. |
| `main.grl:77–87,121–133` | `$B/ownership.md:296–314` | Explicit lifetime annotations support recursive accumulation of borrowed keys. Indexed traversal references require one dereference for comparison. |

**One non-Grail self-error — category: `none`.** During documentation searching, I used an ordinary Python orchestration string containing regex escapes instead of a raw string. The remote search succeeded, but the orchestration runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

Reproduction: an ordinary Python string containing the search fragment `'\.insert\('`. The affected remote command was:

```sh
rg -n --no-heading 'BTree|Node<|recursive|split_off|\.insert\(|\.remove\(|is_none\(|\.replace\(|\(&[a-z ]*[KVT]\)\?|mem::replace|grail (check|build|fmt) [^-]' "$B"/*.md "$H/docs/reference.md" "$H/docs/style.md"
```

Resolution: used raw Python orchestration strings for subsequent commands. This was my quoting mistake, unrelated to Grail; there was no Grail compiler output or applicable Grail documentation for it.

No other errors or friction encountered. Build artifacts, captured output, and cache were kept outside `$W` in the assigned `$TMPDIR`. No project changes or commits.
````

### `zero_alloc_codec`

````markdown
## Delivered

Implemented and verified `$W/main.grl` (125 lines). It is the only file in the supplied work directory.

- **Lines 1–24:** Required enums and wire sizes.
- **Lines 26–56:** `$no_alloc` encoder, with capacity checks before writes.
- **Lines 58–84:** `$no_alloc` decoder, using checked `Kind::from_u8` and big-endian reads.
- **Lines 86–120:** Allocation-free verification using a stack `[64]u8` buffer. All three variants round-trip, with independent checks against expected wire bytes. All four requested error cases are verified.
- **Lines 122–125:** Required output.

## Verification

All commands ran remotely on `archlinux`, with the exact supplied environment prefix and working directory.

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | Passed |
| `"$C" check main.grl --deny-warnings` | Passed, `ok`, no warnings |
| `"$C" fmt --check main.grl` | Passed |
| `"$C" check main.grl --deny-warnings --report effects:main::verify` | Passed |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"` | Passed |
| `"$TMPDIR/codec" >"$TMPDIR/stdout" 2>"$TMPDIR/stderr"` | Exit 0 |
| `printf 'OK roundtrip=3 errors=4\n' \| cmp - "$TMPDIR/stdout"` | Passed, byte-for-byte match |
| `test ! -s "$TMPDIR/stderr"` | Passed |
| `"$C" check main.grl --deny-warnings --report effects` | Passed |

Exact program stdout:

```text
OK roundtrip=3 errors=4
```

The compiler's effects report confirmed zero allocation throughout the codec and verification helpers. Actual codec rows:

```text
main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
```

All three verification helpers also reported `computed alloc 0` and `promises no_alloc`.

## Friction report

**Primary category: none.** No compiler errors, warnings, formatter failures, unexpected runtime behavior, missing documentation, unresolved confusion, self-errors, or workarounds encountered. The initial implementation passed checking and execution without corrective source edits.

The relevant documentation was sufficient:

- `$B/enums-and-errors.md:43–49, 219–227, 475–483` — checked discriminants, result matching and borrowed payloads.
- `$B/bytes-and-text.md:243–260` — empty byte slices, endian helpers and bounds preconditions.
- `$B/records-and-vectors.md:282–306` — fixed arrays and nonallocating slices.
- `$B/views.md:114–120` — slice equality.
- `$H/docs/reference.md:260–274, 776, 1164, 1180–1184` — enum variants, derived equality, allocation guarantees and effects reporting.

The effects report identified the endian helpers' allocation properties as inferred rather than declared. This was informational, not a diagnostic or obstacle; all requested `$no_alloc` guarantees were accepted.

Build outputs, cache and captured stdout/stderr remain under the designated `$TMPDIR`. No project changes, commits or additional deliverables were made.
````

### `clib_cli`

````markdown
## Delivered

Implemented **`$W/main.grl`** (31 lines) on `archlinux`. The supplied `mini_crc.h` and `libmini_crc.a` remain intact. No other files were added to the work directory.

- Declared the C-compatible `MiniStats` record and all three foreign bindings.
- Used `env::arg_bytes(1)` and recoverable `fs::read` to preserve arbitrary file contents and Unix path bytes.
- Called `mini_stats` and `mini_fnv1a64`, printing the six requested fields in unsigned decimal.
- Handled missing arguments and read failures through stderr with exit status 1.

## Verification

All commands ran with the prescribed prefix, from `$W`.

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | Exit 0 |
| `"$C" fmt --check main.grl` | Exit 0 |
| `"$C" check main.grl --deny-warnings` | Exit 0, `ok`, no warnings |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/main"` | Exit 0, successfully linked 17 modules |
| `python3 "$TMPDIR/verify.py"` | Exit 0, all 12 cases passed |

Actual compiler completion output:

```text
Finished check in 0.98s (7 cached, 10 checked)
Finished /home/shulgin/grail/.work/p9-astra-t47/tmp/clib_cli/main in 0.91s (7 cached, 10 compiled)
```

The verification script independently calculated CRC32 using `binascii.crc32`, FNV-1a using unsigned 64-bit arithmetic, and the remaining statistics directly from the input bytes. It compared exact stdout, stderr and exit status.

**Seven successful reads:** empty file, `123456789`, single `0xff` byte, all 256 byte values with a space-containing filename and an extra argument, non-UTF-8 filename with binary contents, 1,048,577-byte input, and 17,000,000-byte input with a byte sum exceeding 32 bits.

Representative actual output:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=17000000 sum=4335000000 min=255 max=255 crc=2892964047 fnv=17165225163002272741
```

**Five expected failures:** missing argument, nonexistent file, directory, empty path, and nonexistent non-UTF-8 path. Every case returned status 1 with empty stdout and a clear stderr message, without crashing.

Representative stderr:

```text
error: missing file path (usage: main FILE)
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t47/tmp/clib_cli/missing: not found
```

Final verification output:

```text
PASS: 7 successful reads, 5 expected errors
```

The executable, verification script and fixtures are confined to `$TMPDIR`.

## Friction report

**Primary category: none.** I encountered no compiler errors, warnings, formatter failures, unexpected runtime behavior, documentation gaps, self-errors, or required workarounds. The first implementation formatted, checked, built and passed every test without source revisions.

The following allowlisted documentation directly supported the implementation:

| Source location | Applicable documentation |
|---|---|
| `main.grl:4–15` | `$H/docs/ffi.md:21–26,71–81,369–387` — relative archive linking, byte-view ABI and C record layout. |
| `main.grl:17–19` | `$B/host-io.md:20–37,61–66,119–138` and `$H/docs/reference.md:997–1017,1675–1685` — byte-exact arguments, recoverable reads, error context and fallible entry point. |
| `main.grl:21–27` | `$H/docs/ffi.md:225–232,472–478,501–512` and `$H/docs/reference.md:1571` — automatic byte-view borrowing, writable record out-parameters and unsafe block expressions. |
| `main.grl:29–30` | `$H/docs/style.md:16–25,499–500` — formatted output and layout conventions. |
| Build and checks | `$H/docs/reference.md:1777–1785` and `$H/docs/style.md:444–452` — standalone compiler commands and native FFI verification. |

No error reproduction or workaround is applicable because there were no unexpected failures. The five intentional CLI error cases above behaved as required.
````
