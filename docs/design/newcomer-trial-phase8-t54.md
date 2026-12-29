# Grail · Gate 5 newcomer trial 54

**Verdict: NOT CLEAN** · Pinned, blind, four-way trial · 29 December 2026 UTC  
Coordinator `01a2c3ef-e689-7f9d-8b4e-4e6710ed6d38` · Execution host `archlinux` (Linux x86-64)  
Commit `862e3882c0c414ab6aeae5d744c9b7a05458b409` · Development compiler SHA-256 `f7724f519c6357f964dc25e212a75dce44b3abe0b26c135672d2c8e9a39423b5`

All four newcomers delivered working programs. **The zero-friction condition failed.** A newcomer could not tell from the short command synopses how to select a function's effect summary. An independent codec control contradicted the book's promise for immutable vector literals. An independent server control elicited an irrelevant vector-construction hint for an empty closure capture list. No submitted program failed its brief. Even setting aside the two usability judgments, the literal counterexample prevents a clean verdict.

## 1. Decision record

| Submission | fmt / check / build (exit) | Warnings | Official | Independent | Counted Grail findings |
|---|---:|---:|---|---|---|
| `http_server` | 0 / 0 / 0 | 0 | PASS | PASS · 6/6 | M1, coordinator |
| `generic_btree` | 0 / 0 / 0 | 0 | PASS | PASS · 3/3 | — |
| `zero_alloc_codec` | 0 / 0 / 0 | 0 | PASS | PASS · 3/3 | D1, tester; D2, coordinator |
| `clib_cli` | 0 / 0 / 0 | 0 | PASS | PASS · 5/5 | — |
| **Total** | **12/12 passed** | **0** | **4/4** | **4/4 · 17/17** | **3 distinct** |

| Primary category | Tester-originated | Coordinator-originated | Total |
|---|---:|---:|---:|
| `doc` | 1 | 1 | 2 |
| `limitation` | 0 | 0 | 0 |
| `bug` | 0 | 0 | 0 |
| `poor-message` | 0 | 1 | 1 |
| **Total** | **1** | **2** | **3** |

**Controls:** 4/4 exact sessions; 0 observed model, isolation, local-command or checkout violations. All hashes and three filesystem snapshots agree. Passing tests do not cancel newcomer friction. Counts are by underlying issue, not by failing probe, diagnostic, documentation citation or repeated observation. Deliberately invalid controls pass a suite when correctly refused. The separate documentation/diagnostic probes test what newcomers are told, not the correctness of their submissions.

## 2. Pin, staging and preservation

All paths below are on `archlinux`. Relative evidence paths are under `$R`. `B/` citations mean the rendered book, `docs/` the eight allowed files at the pin. `main.grl` means the named task's handoff, never a modified verifier copy.

```sh
export H=/home/shulgin/grail/.work/gate4-862e3882c/checkout
export R=/home/shulgin/grail/.work/p9-astra-t54
export C="$H/.work/native/62d547cbc6fd6201584733e1/grail" B="$R/_book_rendered"
export GIT_OPTIONAL_LOCKS=0 GRAIL_HOME="$H" SDL_AUDIODRIVER=dummy
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMPDIR="$R/tmp/report-repro"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
export DEBUGINFOD_CACHE_PATH="$TMPDIR/debug" XDG_CACHE_HOME="$TMPDIR/xdg"
export PYTHONDONTWRITEBYTECODE=1
cd "$R" && mkdir -p "$GRAIL_CACHE_DIR"
```

This is the reproduction prefix, not a shared tester cache. All shell, file, fixture, compiler, probing, grading, test and reporting operations used remote `borg.exec(..., host="archlinux")`. The Borg session tools handled orchestration, handoff transfer and transcript review. Actual calls set the audio, Grail home, temp triplet, cache and PATH from their first command. Each child used its task name in place of `report-repro`; the coordinator used distinct stage roots, including `quality-<task>`, `official-<task>` and `verify-<task>`. No trial command selected system `/tmp`. No pin build, checkout edit, checkout cleanup or Git history lookup was performed.

### Integrity ledger

| Snapshot (UTC) | HEAD | Porcelain bytes | Compiler SHA | lstat entries | Added / changed / removed | Public / inputs |
|---|---|---:|---|---:|---|---|
| before · 2026-12-29T22:34:30.908592+00:00 | match | 0 | match | 13,661 | 0 / 0 / 0 | 35 / 6 match |
| after · 2026-12-29T22:40:01.787350+00:00 | match | 0 | match | 13,661 | 0 / 0 / 0 | 35 / 6 match |
| close · 2026-12-29T22:58:43.664553+00:00 | match | 0 | match | 13,661 | 0 / 0 / 0 | 35 / 6 match |

Each row used `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, SHA-256 of `$C`, and `audit/seal.py` on the remote host. The baseline was taken after staging and **before** any child. `audit/{before,after,close}.lstat` are path-sorted JSON lines including `.` and ignored entries. Each uses non-following stat: mode/type, device, inode, link count, UID, GID, size, mtime and ctime in ns, plus symlink target. Access time is deliberately excluded: reading is not a content change. Comparisons are entry by entry against the baseline. This is snapshot and transcript evidence, not a claim of continuous kernel tracing.

| Artifact | SHA-256 |
|---|---|
| `audit/before.lstat` | `74c7c6a81065130d1475741de886c9c6ab032472efb587e07a0a86ee16d73b63` |
| `audit/input.sha256` | `d70ebbe2b10bc2bd0b771067f27513ae19227984b34202268886356d171e09c7` |
| `audit/public.sha256` | `f26186bb6f2daf6d6fa9d4cd208311084e283cb4783cf1d2714c81eac608a811` |
| `audit/handoff.sha256` | `2c04b56cb3c828785bf5e9b768a06b700d4d9ef9bd0219fd49a8ff94297b704c` |
| `audit/launch.json` | `db35f789943ff7334b69245792523561dc167c3f9508d3670ba1a3bca9e688f7` |
| `audit/sessions.json` | `9bfd2a5617bb4accca9145201be6d8add202d331e3c228b8c7a1d37c7ea5e094` |
| `audit/tool-calls.json` | `ace18f48f655fc9ed5a5913eaace901edf602c3fb2bee6afb62e7f5e1978edab` |
| `audit/quality.json` | `beb1009c6fd50d80888233a4c8243130ee360bf5104935a3da35e068716794fd` |
| `audit/official.json` | `3e806714c3eca5d08db4078ec6b6fba9d17a16cbc4f0894de4973ec41ae431f5` |
| `audit/replay.log` | `4f0d5be0f9f9ea6420ad394394916359b0561f2d0b2c070402d57819bc249bcc` |
| `audit/evidence.sha256` | `9ce4a2cee5c2222813b53f74d2e9cee4d9cbcd3c35da4a91318bcd97cffa6c94` |

### Blind inputs

The staging root initially had a literal brace-named directory rather than the separate empty subdirectories described in the launch instructions. I made the missing directories under `$R` before launch, without touching that entry or the rendered book. I read `$H/tests/design-completion/newcomer-p5/tasks.json` and emitted only `# <title>`, a blank line and the exact brief into `tasks/<id>/TASK.md`. The four work directories began empty except for the CLI's copied header and prebuilt archive. The object stayed in coordinator temp:

```sh
F="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$F/mini_crc.c" -o "$TMPDIR/mini_crc.o"
cp "$F/mini_crc.h" work/clib_cli/
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
```

`audit/staging.sh` records the one-time setup; do **not** re-stage over the evidence. Neither implementation nor grader was provided to the tester. `audit/input.sha256` covers four briefs, the header and the archive. `audit/public.sha256` covers exactly 27 regular rendered `.md` chapters and `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md`, `composition-tables.md` under `$H/docs`. Before launch and at both rechecks: **27 chapters, 0 leftover `{{(example|source|perf):` markers, 35/35 documents and 6/6 inputs verified**. No raw book access. See also `audit/references.txt` for numbered excerpts used in adjudication.

### Handoff hashes

The following six files were sealed before grading and revalidated after verification, including both supplied CLI inputs. No work directory contained any other item at close.

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
57c429da7613bb2e71d015869d1312e98e50bfe05db45c322fa80251346c6e6c  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
2fe73769d8c67749774b5824078017bdf8c900874e67db8f8d17033f76b37498  work/generic_btree/main.grl
8340da37b0cd40d478822bc2a630d9d31621b25db4834a2bacf7e9a558d84a3f  work/http_server/main.grl
636e93882f0b64dc736745af4c6c5edfe502936ec3d6c847afe0c6c9860497ec  work/zero_alloc_codec/main.grl
```

## 3. Session and isolation audit

The four direct children were created in **one concurrent `borg.batch` of four `spawn_agent` calls**. Each request and response, the completed `list_agents()` result for that ID, and `inspect_agent(target=<id>, include_tools=True, limit=500)` agreed on **`openai/gpt-6.3-astra`, effort `max`, speed `standard`**. No substitution, retry, extra child, reconfiguration, follow-up, approval, steering or inter-tester message. `wait_agent` delivered the completions: CLI, codec, tree, HTTP. The final texts match those delivered to the coordinator. Work was not inspected until all four had finished.

| Direct child | Exact session ID | State | Messages / tool calls | Forbidden reads / local commands / cross-talk / pin edits |
|---|---|---|---:|---|
| `http_server` | `01a2c3f1-1d37-7491-98e3-ee5697d06484` | completed | 33 / 15 | 0 / 0 / 0 / 0 |
| `generic_btree` | `01a2c3f1-1d6c-740d-871a-68c409d72477` | completed | 25 / 11 | 0 / 0 / 0 / 0 |
| `zero_alloc_codec` | `01a2c3f1-1d76-7a64-ab93-242385265342` | completed | 25 / 11 | 0 / 0 / 0 / 0 |
| `clib_cli` | `01a2c3f1-1d81-74b6-8147-97a1dbf3eff4` | completed | 23 / 10 | 0 / 0 / 0 / 0 |

`audit/launch.json` preserves the instructions and receipts; `audit/sessions.json` records final identities and counts. Inspection previews clip long calls, so I additionally extracted the public tool arguments from each child's full session journal (`audit/tool-calls.json`). All 47 calls were `runtime_exec` dispatches. For each tester the first defined its own `borg.exec` wrapper with `host="archlinux"`, a fixed work directory, the exact exported environment and an explicit `cd`; subsequent calls supplied literal shell scripts to it. `audit/dispatch.py` checks this structure and `audit/dispatch.log` records the results. I reviewed the shell paths, script bodies, executable invocations, outputs and handoffs as well as the wrapper definitions. Message counts are below the 500-message limit.

Each child was restricted to its own brief, work and temp tree, `$C` as an executable, `$H` for `GRAIL_HOME` and the named docs only, and the 27 rendered chapters. No tester read compiler, library, tool, test, raw book, design, changelog, history, unlisted documentation or other task files. Normal compiler resolution is not an applicant source read. The CLI child saw no C implementation. Socket tests used only `127.0.0.1`. These were explicit instructions plus transcript review, not OS-level sandboxes. Python dispatch strings produced three non-Grail warnings, discussed in §7.

## 4. Quality and official grader

Toolchain: Python 3.14.10, Bun 1.4.5, GCC 16.2.1, Valgrind 3.25.1. The coordinator used the exact development compiler for every Grail invocation. For each task `t`, in `$R/work/$t`:

```sh
"$C" fmt main.grl --check
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$R/verify/$t/main"
```

All four formatting checks were silent; all checks returned `ok`; build stderr contained normal linking/progress only. Exact argv, streams, status, warning counts, directory counts and inotify events are in `audit/quality.json`. `audit/quality.py` watched the work and initially empty quality cache directories and changes to the cache entry itself, including transient creation/deletion. **0 work/cache mutation events, 0 cache entries, 0 stray `target/` directories** across the 12 commands. This assertion concerns the uncached quality runs, not the testers' or official grader's intentionally cached operations.

`audit/official.py` copied each entire handoff to `grading/<id>`, then ran the unmodified pinned grader (SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`):

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C"
```

All exits 0, all stderr empty. The grader rebuilds its own CLI fixture **only** in the grading copy. The independent suite uses the original staged archive. Exact receipt (`audit/official.json`):

```text
PASS [http_server]: port=43853, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

## 5. Independent verification

Run `sh "$R/verify/run.sh"` on the same host after the quality builds. It checks handoff hashes, establishes the reactor baseline and runs four Python `unittest` suites using the pinned compiler. **Final replay exit 0** (`audit/replay.rc`, `audit/replay.log`). The `.grl` harnesses reuse unmodified declarations or bodies, replace `main` for extra inputs or make a single stated negative-control change. They never patch the submissions. See `verify/<id>/{suite.log,suite.rc,commands.log}`, generated probes, `.diag` and `.vg` files. Command logs also retain development iterations; the final suite logs and replay are the verdict receipts. Remote Ruff LSP and clangd checked coordinator Python and C respectively; Grail itself checked Grail.

### HTTP · PASS

- `main.grl:83–93` binds loopback and port **0**, announces it via `println`, accepts in a scope, moves streams into tasks, then consumes the listener. `:9–30,50–81` form the status, byte length, close header and body, stop acceptance before replying, assemble fragments and defer stream close. `verify/test_http_server.py:16–146` read the announcement through a pipe **before** connecting and confirmed the live IPv4 loopback listener. It checked the status line including reason, CRLF framing, unique length and close headers, exact body and EOF. Health → `200 OK` / `ok`; echo → `200 OK` / original bytes; shutdown → `200 OK` / `bye`; eight wrong method/path cases → `404 Not Found` / `not found`. Empty, nested, UTF-8, raw high-byte and 62,000-byte suffixes, query and fragmentation included.
- `:147–213` sent 384 concurrent-pool requests (32 workers), 48 resets and 48 incomplete closes. The live socket set returned to the same single listener. Two profiles drained 32 pending clients each; stress drained **64**, and Massif 3. An intervening health request completed while others were held; after `bye` the process stayed alive, a fresh connection was refused, then every held request completed and it exited 0 with no extra output. Also exercised the header cap, invalid/truncated length, idle deadline and delayed last byte of a 262,145-byte body. The earlier implementation's premature response was independently replayed (§7).
- `:214–end`: omitted listener close → `E6202` at `open_listener.grl:93:1`; omitted stream close → `E6202` at `open_stream.grl:58:13`; repeated close → `E0006` at `twice.grl:93:13`. All three checks returned 1 and identified the pertinent owner. `B/standard-library.md:91–118,125–140,314–317` and `B/concurrency.md:440–447,462–488` describe these responsibilities.

### B-tree · PASS

- `main.grl:4–44,46–128`: real recursive `Node<K: order::Ord,V>` storage, minimum degree 2 / order 4. Four entries trigger median promotion; nodes retain two left and one right. Root and internal splits, `new`, `len -> u64`, consuming insert returning `V?`, `get(&self,&K) -> (&V)?`, and borrowed in-order visitation are present. Lines 26 and 30 compare naturally (`<`, `==`, reverse `<`); no manual comparator. Lines 130–176 check each `(i * 37 + 13) % 50` insert, replacements of 0,10,20,30,40 with exact old values, all 50 reads and sequence, then ten shuffled words, every lookup, and rank. Exit 0, exact `OK u64=50 str=10 sorted=true` plus LF, empty stderr.
- `verify/test_generic_btree.py:1–139` splices the implementation before `main` into a fresh harness. Empty/singleton cases and sizes 1–12, then 8,192 keys each ascending, descending and permuted (step 3571), overwrite **every** key and check size, old/new values, immediate and missing odd keys and full visitation. Recursive checks enforce 1–3 entries, key intervals between separators, `n+1` children for internal nodes, equal leaf depths and correct subtree counts. Also 1,024 owned string pairs, `u64` endpoints, two distinct NaN payloads, signed zero coalescing and total rank. Both native and release pass. `:140–end` deliberately mutates a tree before a borrowed result's final use: `live_borrow.grl:134:5` → exit 1, `E0008`, identifies borrow and later read.

### Packet codec · PASS

- `main.grl:1–24,26–84`: all specified enum tags, payloads, error variants, signatures and checked `Kind::from_u8`; length checks precede accesses. Bytes are one kind plus big-endian sequence, then big-endian length and tag for Data or one flag for Ack (5/8/6 bytes). `:86–123`: exactly three variant round trips using a stack `[64]u8` in a `$no_alloc` helper; typed matches for empty → `TooShort`, 99 → `BadKind(99)`, two-byte Data → `TooShort` and undersized encode → `BufferFull`. Exact `OK roundtrip=3 errors=4` plus LF, exit 0, empty stderr.
- `verify/test_zero_alloc_codec.py:1–100` generates 128 independent wires via `bytes` and `struct.pack` (`>I`, `>IHB`, `>I?`), including 0, maxima, high bits, distinctive endian patterns and both flags. **Per build**: 800 proper prefixes, 800 undersized destinations with sentinels, exact-fit offset and roomy buffers, payload equality and all 253 illegal kind bytes with preserved error payload. Both profiles passed.
- `:101–end` and `verify/zero_alloc_codec/effects.txt`: strict refinements; `alloc 0` on all six submitted rows including generated equality. Encoder and decoder also `panic 0 entry 0 block 0 suspend 0 host 0`; `effects:alloc:` and `effects:panic:` for each give **0 leaves, 0 sites**. Adding explicit `$no_panic` on both functions passed. Verification assertions explain `panic 1` on helpers. A bound allocating f-string in `$no_alloc` `main` was refused, exit 1, `E6221` at `alloc_disallowed.grl:122:10` via `rt_fmt_new`. This is a true positive, distinct from D2.

### C checksum CLI · PASS

- `main.grl:4–15` mirrors `mini_crc.h:7–20`, including `pad`, and declares all three symbols with source-relative linkage. `:17–31` uses raw argument 1 and recoverable file I/O, passes the live bytes to `mini_stats` and `mini_fnv1a64`, checks status and writes **exactly one** unsigned decimal line in the requested field order. CRC is already in the stats. No direct third computation is required.
- `verify/test_clib_cli.py:1–117`: C11 `sizeof`, `_Alignof`, `offsetof` agreed with Grail `size_of`, `align_of`, `offset_of`: **24, 8, fields 0/8/16/20/21/22**. Real C and Grail probes agreed on the CRC and fields for `00 01 fe ff`; C also checked the null-output failure. A separate instrumented archive checked pointer/size, initially zero output slot, unsigned sentinels including `u64::MAX`, FNV call and recoverable nonzero C status. Only the instrumented copy changed the link literal. A call outside `unsafe` → `outside_unsafe.grl:27:12` `E0020`; pre-fill read → `before_fill.grl:23:22` `E0006`, both exit 1.
- `:118–end`: Python `zlib.crc32`, explicit 64-bit FNV-1a and byte statistics, exact stdout, empty stderr and exit 0 on **18 files per profile**. Includes empty, `123456789`, all byte values, binary NULs, spaces, non-UTF-8 and Unicode names, extra arguments, power-of-two boundaries, 1,048,579 bytes and 17 MiB of `ff` (sum **4,545,576,960**). No argument, missing path, empty path, directory, missing raw name and mode-000 file: empty stdout, clear usage or read-error stderr, **exit 1**, no signal or abort.

### Memory evidence and its limits

`verify/support.py` runs **`valgrind --vgdb=no`** with full leak checking, all leak kinds, descriptor tracking and error exit 97 for the tree, codec and CLI. **17 Memcheck logs** (2 + 4 + 11) show zero errors, zero tracked bytes at exit and only inherited descriptors. On the codec, both submitted executables and both external-vector harnesses also report `0 allocs, 0 frees, 0 bytes allocated`. This is not sufficient alone: even the allocating tree can report zero through Valgrind's conventional malloc hooks. The codec's static promises, summaries, offending-path probes and refusing control are material evidence. `B/cleanup-and-boundaries.md:73–76,186–189` describes the additional native live-allocation check and distinguishes cached slabs from live objects.

**HTTP instrumentation exception, not a Memcheck pass.** The dynamically linked server's first Memcheck attempt failed in the host loader before `main` (mandatory `memcmp` redirection, stripped `ld-linux-x86-64.so.2`; `verify/http_server/startup.vg`). The host debug service returned no matching symbols. No host packages were changed. The host's automatic debug lookup had a zero-length negative cache entry outside the Grail cache; subsequent explicit symbol queries used stage-local paths and the HTTP profiler disabled lookup. The server itself ran with `valgrind --vgdb=no --enable-debuginfod=no --tool=massif --pages-as-heap=yes --track-fds=yes`, all routes, EOF, concurrent drain, exit 0. `http.massif` recorded 59 snapshots, peak 643,186,688 mapped bytes **including runtime mappings**, not a leak measurement. Massif is not an invalid-access detector.

The first assertion “only inherited descriptors” was too strong: `http.vg` shows 5 open, 3 inherited. `verify/fdtest.py` independently compared a no-socket timer to a copy paused immediately after `listener.close()` following five held streams and ten other requests, natively and under Valgrind. **Zero remaining sockets.** Both had exactly the same runtime pair: `io_uring` + `eventfd`, or `eventpoll` + `eventfd` with `GRAIL_REACTOR=epoll`. See `verify/fdtest.log`, `timer-*.vg`, `afterclose-*.vg`; the exact unmodified server showed the same two runtime origins as the timer under Valgrind. With no parked waiters the pair need not be created (`verify/without-waiters.log`). This evidence, the one-listener census, successful native exits, ownership checks and the linear negative controls support the requested no-leaked-handle conclusion; they do not prove the absence of all possible memory errors.

## 6. Counted findings and reproductions

Use the §2 environment. All file references in this section are at the pin, in the rendered public book, or in the named remote trial artifacts. No source path suggested by a diagnostic is needed to reproduce a result.

### D1 · `doc` · Effect-report selector missing from short help (codec tester)

**Evidence.** `verify/selectors/help:6` shows `grail check --report effects[:EFFECT:FUNCTION]`; `docs/reference.md:1133–1135,1791` show `effects[:FUNCTION]` / `effects[:FN]`. The more complete explanation at **1187–1192** documents both and `:declared`; `docs/contracts-guide.md:37,164` uses the offending-path form. These are **different valid queries**, not two rejected spellings. The help synopsis gives no way to discover the one-function *summary* and the short table omits the effect-specific query. The newcomer explicitly avoided either filter and piped the unfiltered listing through `rg`. I count this reproducible short-help discoverability gap once, not as a compiler defect or a failure of the detailed explanation.

```sh
cd "$R/work/zero_alloc_codec"
"$C" --help | head -110
for s in effects effects:main::encode effects:alloc:main::encode effects:declared; do
  "$C" check main.grl --deny-warnings --no-cache --report "$s"
done
```

All four return 0. `effects:main::encode` prints a computed row (`alloc 0 panic 0 … promises no_alloc`); `effects:alloc:main::encode` gives `offending call paths for $no_alloc from main::encode (0 leaves, 0 sites)` and `clean (no offending call paths)`. `effects:declared` shows only inferred dependencies. The distinction matters: an unannotated private entry alone can yield `no published declarations` by default but a computed summary when named. `verify/summaries.py` confirmed the default changes for `pub` and promised functions; no lost facts or separate bug inferred. `verify/selectors.sh`, `verify/compare.sh`, `audit/selectors.log` and `audit/compare.log` preserve output. **Fix:** show `effects[:FUNCTION|:EFFECT:FUNCTION|:declared]` with examples labelled “summary” and “offending paths” in both compact surfaces.

### D2 · `doc` · Read-only constant-vector guarantee is too broad (coordinator, codec)

`B/refinements.md:283–286` says a never-mutated vector of compile-time constants, specifically `[]u8[1, 2]`, lives in static storage and is accepted under `$no_alloc`. The actual result depends on how the read-only value is used. Minimal shared-slice reproduction, `verify/literals/pass-vec.grl:1–5`:

```grail
$no_alloc fn check_len(data: &[u8]) { assert(data.len() == 2); }
$no_alloc fn main() {
    v := []u8[2,0];
    check_len(&v);
}
```

```sh
cd "$R/verify/literals"
"$C" check pass-vec.grl --no-cache
"$C" build pass-vec.grl --no-cache --deny-warnings -o pass-vec
"$C" check pass-array.grl --no-cache --deny-warnings --report effects
"$C" build pass-array.grl --no-cache --deny-warnings -o pass-array && ./pass-array
```

The first two return 1, the last two return 0. `pass-array.grl` changes only the binding to `v: [2]u8 = [2,0];`. The shared view does not mutate or return its argument. The checker says:

```text
error[E6221]: `$no_alloc` function `main` performs a heap allocation: it calls main -> rt_new -> rt_alloc_unzeroed
 = this `[]T` vector literal allocates on the heap; declare `x: [N]T = [..]` for a fixed stack array, or keep a constant integer vector read-only
 --> pass-vec.grl:3:15
  |
3 |     v := []u8[2,0];
  |               ^
```

**Task connection and controls.** `codec-vec.grl:120–123` uses exactly the two-byte Data prefix in `Err(.TooShort) := decode(&v) else { panic("bad"); };`. Check and build fail on `:121:15`; `codec-array.grl` succeeds and runs. `plain-vec.grl:2–3` uses the book's own `[]u8[1, 2]`, reading only `println(f"{v.len()}")`: same refusal. Conversely a local `assert(v.len() == 2)` in `simple-vec.grl` succeeds. `verify/literals.py` and `verify/literals.log` cover 11 paired vector/array cases with diagnostics in `verify/literals/`. The first negative control **incorrectly assumed all vector literals allocate** and was corrected to the explicit allocating f-string in §5. The paired results, not that assumption, are the finding.

This is one overbroad public promise, not evidence that allocated work silently passed `$no_alloc`. The diagnostic's “keep a constant integer vector read-only” suggestion is already satisfied here, so it is folded into the same root. **Fix:** either support these read-only uses or state the narrower conditions, show a fixed array/byte literal for a borrowed packet and tailor `E6221` accordingly.

### M1 · `poor-message` · Empty capture list gets a vector suggestion (coordinator, HTTP)

While isolating reactor descriptors, I wrote explicit empty captures in `verify/http_server/bad_capture.grl:3–4`. The correct forms are in `B/concurrency.md:440–454`, `B/closures.md:330–340`, `docs/reference.md:722–730`. The syntax error was mine: **no claim that `[]` must be supported**. The message, however, directs a user who needs a task closure to construct a vector instead.

```grail
task_scope([] |scope| {
    scope.spawn(|| time::sleep_ms(10));
});
```

```sh
cd "$R/verify/http_server"
for f in outer_empty inner_empty hint timer; do
  "$C" check "$f.grl" --no-cache; echo "$f: $?"
done
```

```text
error: empty `[]` needs a vector expected type
 --> outer_empty.grl:3:17
  |
3 |     task_scope([] |scope| {
  |                 ^
  |
  = help: name the element type (`[]u64()`) or give the binding a type (`v: []u64 = []`)
```

`outer_empty.grl:3:17` and `inner_empty.grl:4:22` (only `scope.spawn([] || …)` malformed) both exit 1 with the same advice. Following the explicit `[]u64()` hint leads to `E0001: undefined name scope` at `hint.grl:3:25`, exit 1. Removing the brackets in `timer.grl:3–4` checks, builds and runs normally. See `verify/captures.sh`, `verify/captures.log` and the separate timer baseline. I count the non-actionable help once across both contexts, not two language limitations. **Fix:** when `[]` precedes closure parameters in a callable position, suggest omitting it for a capture-free closure, with `|scope| …` or `|| …`.

## 7. Other reported candidates and exclusions

All numbered or tabulated handoff observations are covered here or in §6. The evidence below uses the independent runs rather than relying on tester claims. Source positions refer to the unchanged handoffs unless stated otherwise.

| Candidate | Independent adjudication · `none` |
|---|---|
| HTTP 1 — body timing | `tmp/http_server/first.grl:49–52` rebuilt separately. Same delayed four-byte POST produced early response **True** there, **False** on final `main.grl:32–48,63–77`. The final also ignored truncated shutdown, waited for all 262,145 bytes, and remained responsive. A corrected application error, consistent with partial reads in `B/standard-library.md:91–96,103–110`. |
| HTTP 2, tree 4, codec 2 — Python escape warnings | `audit/dispatch.py` parsed original calls 2, 4 and 5 respectively. Non-raw strings reproduced invalid `\.`, `\(` and `\[` escapes in Python; original `rg` searches returned 0 and nonempty output with empty stderr (`audit/dispatch.log`). No Grail invocation caused those warnings. |
| HTTP 3–5 — scope, flush, raw echo | `main.grl:9–14,23–26,50–51,83–93` worked as stated. §5 held-client, pipe and binary comparisons confirm `B/concurrency.md:440–447,462–488`, `B/host-io.md:26`, `docs/reference.md:107`, `B/bytes-and-text.md:228–235`. |
| Tree 1 — natural comparisons | `main.grl:24–32` and the signed-zero/NaN tests match `B/generics.md:235–248` and `docs/reference.md:690–694`. No extra bound or manual comparison call. |
| Tree 2 — recursive storage and split | `:12–16,51–62,67,118–120`; owned replacement, split propagation and shape checks confirm `B/records-and-vectors.md:44–47,61–74`, `B/ownership.md:215–218`, `docs/reference.md:182–186,422–424`. |
| Tree 3 — callbacks and borrowed return | `:35–44,81–91,108–110,125–127`; traversals and the refusal at `live_borrow.grl:134` agree with `B/ownership.md:241–243,300–314`, `B/closures.md:221–232`, `docs/reference.md:764–769,860–862,978–982`. |
| Codec 3 — enum conversion, stack buffer, results, errors and effects | `:1–123` passed byte, strict, negative and allocation checks. See `B/enums-and-errors.md:43–49,76–78,219–227,473–483,550–558`, `B/bytes-and-text.md:245–262`, `B/records-and-vectors.md:301–307`, `B/cheatsheet.md:148`, `docs/reference.md:106,519–520,778–784,1170–1173`. D2 concerns a different literal, not the submitted fixed array. |
| CLI — pointer/length, output slot, source-relative archive, unsafe expression | `:4–15,21–27` verified in C and Grail by the real archive, independent layout comparison, zero-slot shim and failure-path controls. `docs/ffi.md:21–28,71–86,225–232,474–480,503–521`, `B/ffi.md:122–131,397–404`, `docs/reference.md:1580`. |
| CLI — recoverable file errors, raw OS arguments and unsigned decimal | `:17–19,29–30` produced correct streams, statuses and wide fields. `B/host-io.md:20–29,60–66,119–138`, `docs/reference.md:1018–1022,1684–1694`, `docs/style.md:501–506`. |

**Coordinator harness corrections.** The unsupported `hostname` utility was replaced with `uname -n`. Python's initial verification wrapper stringified byte paths as `b'empty'`; `os.fsdecode` restored the real OS bytes and the complete suite was rerun. None of those issues implicates Grail. The first HTTP profiler attempt and the initial literal assumption are explicitly accounted for above. Raw diagnostics in `verify` include failing controls by design.

## 8. Submission-only observations (non-Grail)

- HTTP `:5–7,16–30,41–48,63–80` is a one-request server with a 65,536-byte header limit (`431` on overflow), a two-second total read deadline and a two-second write timeout. The brief asks for concurrent responses and graceful drain, not a feature-complete HTTP implementation. `verify/observations.py` / `.log` confirmed that `/echo/a%20b` echoes `a%20b`, a chunked POST to an unknown path can receive the specified 404 before the chunk terminator, and a client asking for `100-continue` received no interim reply within 120 ms but got `200 bye` after sending the declared byte. No chunk decoder, percent decoding, interim response or persistence was specified; I did not treat these as Grail failures or claim full RFC conformance.
- Codec `:58–84` checks minimum lengths, maps a nonzero Ack flag to true and has no separate trailing-byte or noncanonical-boolean error. Those policies are unspecified. The required negative variants and canonical encoded flags were tested. No unrequested protocol rule was added to the pass criteria.

## 9. Evidence index and final decision

The relative paths below accompany this report. For a sealed run, prefer reading the receipts to overwriting them. The report's own SHA-256 is external to avoid a self-referential digest.

- `audit/launch.json`, `sessions.json`, `tool-calls.json`, `dispatch.log`: exact launch instructions, child configuration, tool arguments and isolation cross-checks, all in `audit/`.
- `audit/quality.json`, `audit/official.json`, `audit/replay.log`: machine receipts. `audit/evidence.sha256` indexes the durable control and verification records (not the report or mutable caches).
- `tasks/<id>/TASK.md`, `work/<id>/main.grl`, `verify/test_<id>.py`, `verify/support.py`, `verify/run.sh`, `verify/fdtest.py`: briefs, frozen submissions and replayable tests. Grade outputs are separate under `grading/`.
- `audit/{before,after,close}.log` and corresponding `.lstat`, `input.sha256`, `public.sha256`, `handoff.sha256`: integrity records in `audit/`.

**NOT CLEAN.** Every submitted program, quality check and official grade passed, but the verified documentation and diagnostic findings exceed the required zero. Prioritize a truthful read-only literal guarantee, an unambiguous effects synopsis and closure-specific help. Recheck these counterexamples on any proposed fix before commissioning another blind trial.

## Appendix A · Final independent test receipt

```text
test_body_replay (__main__.Http.test_body_replay) ... port 32951 early response: True exit 0
port 37017 early response: False exit 0
port 34607 exit 0
ok
test_deadlines (__main__.Http.test_deadlines) ... port 40507 exit 0
ok
test_linear (__main__.Http.test_linear) ... negative open_listener error[E6202]: linear value must be consumed
negative open_stream error[E6202]: linear value must be consumed
negative twice error[E0006]: use of moved, borrowed or partially initialized value: `listener` was moved, so it cannot be read here
ok
test_memory (__main__.Http.test_memory) ... port 43469 drained 3 post-bye refusal OK exit 0
massif pages peak 643186688 bytes; 59 snapshots; no FDs above timer-only reactor baseline
ok
test_routes (__main__.Http.test_routes) ... port 42843 drained 32 post-bye refusal OK exit 0
port 37419 drained 32 post-bye refusal OK exit 0
ok
test_stress (__main__.Http.test_stress) ... port 33313 socket census ['socket:[385836818]'] unchanged drained 64 post-bye refusal OK exit 0
ok

----------------------------------------------------------------------
Ran 6 tests in 10.600s

OK
test_borrow (__main__.Tree.test_borrow) ... negative live_borrow error[E0008]: borrow conflicts with active access
ok
test_exact (__main__.Tree.test_exact) ... submission 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
ok
test_structure (__main__.Tree.test_structure) ... tree 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
debug 12 small trees; 3 x 8192; 1024 owned pairs; u64 endpoints; Ord NaNs and signed zeros OK
release 12 small trees; 3 x 8192; 1024 owned pairs; u64 endpoints; Ord NaNs and signed zeros OK
ok

----------------------------------------------------------------------
Ran 3 tests in 5.721s

OK
test_effects (__main__.Codec.test_effects) ... negative alloc_disallowed error[E6221]: `$no_alloc` function `main` performs a heap allocation: it calls main -> rt_fmt_new -> rt_alloc_unzeroed
ok
test_exact (__main__.Codec.test_exact) ... submission 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
submission_release 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
ok
test_wire (__main__.Codec.test_wire) ... debug 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
debug 128 wires; 800 prefixes + same number of short destinations; 253 illegal tags
release 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
release 128 wires; 800 prefixes + same number of short destinations; 253 illegal tags
ok

----------------------------------------------------------------------
Ran 3 tests in 4.485s

OK
test_abi (__main__.Cli.test_abi) ... shim 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
ok
test_contract (__main__.Cli.test_contract) ... negative outside_unsafe error[E0020]: extern C call requires an unsafe block
negative before_fill error[E0006]: use of moved, borrowed or partially initialized value: `stats` holds no value yet
ok
test_errors (__main__.Cli.test_errors) ... error0 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
0 b'error: usage: main FILE'
error1 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
1 b'error: cannot read file: missing: not found'
error2 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
2 b'error: cannot read file: "": not found'
error3 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
3 b'error: cannot read file: .: is a directory'
error4 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
4 b'error: cannot read file: absent\\xff: not found'
error5 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
5 b'error: cannot read file: /home/shulgin/grail/.work/p9-astra-t54/verify/clib_cli/nospace: permission denied'
ok
test_files (__main__.Cli.test_files) ... file0 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
file6 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
file4097 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
18 files on each profile, 64-bit sum 4545576960
ok
test_layout (__main__.Cli.test_layout) ... layout 0 allocs, 0 frees, 0 bytes allocated 0 errors/exit bytes/extra FDs
C and Grail size alignment offsets: b'24 8 0 8 16 20 21 22'
ok

----------------------------------------------------------------------
Ran 5 tests in 9.418s

OK
```

## Appendix B · Verbatim tester handoffs

Each block below contains the exact final text returned by the named session, including its own Markdown and claims. Outer fences and session labels are editorial; the coordinator's rulings are above.

### B.1 · `http_server` · `01a2c3f1-1d37-7491-98e3-ee5697d06484`

Handoff SHA-256: `5038a93eab7a4d9b08d31a5876ccb61df690119eee34412b76175349c782e269`

````markdown
## Handoff: HTTP server — complete

Implemented and verified `/home/shulgin/grail/.work/p9-astra-t54/work/http_server/main.grl` (93 lines). It is the only file in the submission directory. There were no supplied input files to modify.

The server binds `127.0.0.1:0`, prints the assigned port, handles connections concurrently, implements all four specified responses, and gracefully shuts down with exit code 0.

### Implementation

| Source | Responsibility |
|---|---|
| `main.grl:9–14` | HTTP/1.1 response formatting, byte-accurate `Content-Length`, `Connection: close` |
| `main.grl:16–30` | Routing and listener shutdown |
| `main.grl:32–48` | Bounded reads and request body length parsing |
| `main.grl:50–81` | Fragmented request handling, body draining, deferred stream closure |
| `main.grl:83–93` | Loopback binding, unbuffered announcement, concurrent accept loop, final listener closure |

The shutdown handler calls `listener.shutdown().ignore()` rather than cancelling the entire task scope. This stops acceptance while allowing existing handlers to finish. Each stream has a deferred close, including error and timeout paths. The listener is closed after the scope drains.

## Verification

All commands ran remotely on `archlinux` with the exact requested environment prefix and working directory.

Final commands, following that prefix:

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/final-server"
python3 "$TMPDIR/test.py" "$TMPDIR/final-server"
python3 "$TMPDIR/lifecycle.py" "$TMPDIR/final-server"
python3 "$TMPDIR/framing.py" "$TMPDIR/final-server"
ls -A .
```

**Exit code: 0.** Formatting check was silent. Compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t54/tmp/http_server/final-server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t54/tmp/http_server/final-server in 0.05s (18 cached, 0 compiled)
```

The preceding build after the final source change actually compiled the changed module:

```text
    Checking [18/18] main
    Finished check in 0.10s (17 cached, 1 checked)
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t54/tmp/http_server/server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t54/tmp/http_server/server in 0.07s (17 cached, 1 compiled)
```

Final test output:

```text
LISTEN 38539
routes and byte lengths OK
fragmentation, early EOF and header cap OK
160 concurrent batch requests OK
refused new, drained old OK
exit 0
LISTEN 41875
exit 0
48 clients drained OK
LISTEN 33357
exit 0
120 early resets, idle timeout, shutdown OK after 2.00s
LISTEN 40307
Response before client sends body: False
exit 0
LISTEN 38457
Truncated shutdown body ignored
Body in initial read and no headers OK
exit 0
200001-byte body with delayed last byte OK
main.grl
```

The tests used only `127.0.0.1`. They checked exact response bytes, including CRLF framing, status, headers, body length, body content and EOF. Coverage included:

- All specified routes and incorrect methods/paths.
- Empty, multibyte, arbitrary-byte and 60,000-byte echo messages.
- Fragmented request lines and header terminators.
- 160 requests dispatched through a 24-worker client pool.
- 48 unfinished requests held across shutdown and completed afterward.
- Refusal of new connections after the shutdown response.
- 120 abrupt client resets and an idle connection.
- Delayed, truncated and large declared request bodies.
- Prompt availability of the listening announcement through a pipe.
- Clean shutdown, exit status 0 and empty server stderr.

Test scripts, earlier source snapshot, binaries and compiler cache remain exclusively in the assigned temporary directory. No test artifacts are in the submission directory.

## Friction report

### 1. Premature response to a fragmented POST body — **none** (my implementation mistake, resolved)

My first implementation waited for the complete headers but immediately routed the request without checking whether a declared body had arrived.

Initial source, `$TMPDIR/first.grl:49–52`:

```grail
if request[scan..used].contains(b"\r\n\r\n") {
    end := request[..used].find(b"\r\n") ?? return;
    route(&mut stream, listener, request[..end]);
    return;
}
```

The compiler accepted this correctly; it was a protocol-handling issue in my code, not a Grail problem.

Reproduction command for the preserved initial binary:

```sh
python3 "$TMPDIR/lifecycle.py" "$TMPDIR/first-server"
```

The original run used the same binary before it was preserved under `first-server`:

```sh
python3 "$TMPDIR/lifecycle.py" "$TMPDIR/server"
```

Relevant output:

```text
LISTEN 33933
Response before client sends body: True
exit 0
```

The client deliberately sent `Content-Length: 4` and delayed sending `done`. Although the response itself arrived successfully, the server had acted on an incomplete request.

**Resolution:** Added case-insensitive `Content-Length` parsing and drained outstanding bytes under the same read deadline before routing, reusing the request buffer. See `main.grl:32–48,63–77`.

Relevant documentation:

- `$B/standard-library.md:91–96,103–110` — partial reads, EOF and timeout semantics.
- `$B/standard-library.md:247–264` — monotonic elapsed time.
- `$B/bytes-and-text.md:140–153,241–243` — byte-slice operations and line splitting.
- `$H/docs/reference.md:219–225` — `split_once`, `trim`, `parse_u64`.

Final output:

```text
Response before client sends body: False
exit 0
Truncated shutdown body ignored
200001-byte body with delayed last byte OK
```

### 2. Python dispatcher escape warning — **none** (my command quoting mistake, resolved)

One early documentation-search dispatch used an ordinary Python triple-quoted string containing the shell regex `listener\.` rather than a raw Python string.

Remote search command:

```sh
rg -n -i 'TcpListener|tcp_listen|tcp_accept|net::listen|http::serve|listener\.|tcpbind|net.listen|tcp.listen' "$B"/*.md "$H/docs/"{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md | head -110
```

Dispatcher warning:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The remote command succeeded with exit code 0, and the intended search results were returned. I used raw Python command strings afterward. This was unrelated to Grail, its compiler, its documentation or the submitted source.

### 3. Listener shutdown and ownership — **none** (initial uncertainty, documentation resolved it)

As a newcomer, I initially needed to establish whether graceful shutdown required a cancellation flag, polling, another task or a manually coordinated channel.

The documentation answered this directly:

- `$B/concurrency.md:440–447` — scope lifetime and automatic waiting.
- `$B/concurrency.md:462–488` — direct listener shutdown with an explicit shared listener capture and moved stream.
- `$B/concurrency.md:520–530` — bounded reads and allowed task captures.
- `$B/standard-library.md:114–118,125–133` — `shutdown()` wakes `accept()` but does not consume the listener.
- `$B/standard-library.md:166–190` — deferred linear stream close.

The documented pattern compiled and worked on the first attempt. No polling, FFI, atomics, additional synchronization or compiler workaround was necessary.

Relevant source: `main.grl:23–26,50–51,83–93`.

### 4. Flushed listening announcement — **none** (documentation resolved it)

I checked whether an explicit stdout flush was needed because the task specifically requires a flushed announcement.

- `$B/host-io.md:26` explicitly states that `print` and `println` are unbuffered.
- `$H/docs/reference.md:107` specifies direct fd 1 output even when stdout is piped.

Accordingly, `main.grl:86` uses:

```grail
println(f"LISTEN {listener.port()}");
```

The tests obtained this line through a pipe before opening any client connection. No workaround was needed.

### 5. Byte-preserving response formatting — **none** (documentation resolved it)

I checked how to format arbitrary echo bytes without converting them to validated UTF-8 or accidentally counting characters instead of bytes.

`$B/bytes-and-text.md:228–235` documents the distinction between text formatting and `[]u8.write_fmt`, which accepts raw byte expressions. The resulting response code at `main.grl:9–14` compiled and worked unchanged, including multibyte and invalid UTF-8 test data.

## Remaining scope and limitations

These are deliberate application boundaries, not discovered Grail defects:

- The request-header limit is 65,536 bytes; larger headers receive `431`.
- Reads have a two-second total deadline, and writes have a two-second timeout. An abandoned client therefore cannot hold shutdown open indefinitely.
- The implementation serves one request per connection, as required by `Connection: close`. It is not a general-purpose HTTP stack: chunked request decoding, `Expect: 100-continue`, persistent connections and URL percent-decoding are not implemented.
- Linear cleanup was verified by the checker, explicit close paths and runtime lifecycle tests; I did not perform an independent OS-level descriptor census.

**Overall newcomer assessment:** No Grail compiler errors, warnings, crashes, misleading diagnostics, documentation defects or language blockers were encountered. The first version passed `check --deny-warnings`, and the revised version also passed without compiler-directed changes. The only substantive false start was my own incomplete handling of declared HTTP request bodies.
````

### B.2 · `generic_btree` · `01a2c3f1-1d6c-740d-871a-68c409d72477`

Handoff SHA-256: `5aad8a0b8f11c95906c5f1e2e09905ae54c9741cb08d74dc0741840f061acbf2`

````markdown
## Handoff — generic_btree

**Completed and verified.** Submission: `/home/shulgin/grail/.work/p9-astra-t54/work/generic_btree/main.grl` (177 lines).

The work directory was initially empty and now contains only `main.grl`. All binaries, test sources, captured output and compiler caches are in the designated temporary directory.

### Implementation

| Requirement | Source |
|---|---|
| Generic B-tree, minimum degree 2, order 4 | `main.grl:4–16,94–97` |
| Natural generic `<` and `==` comparisons | `main.grl:23–33` |
| Borrowed lookup | `main.grl:35–44,108–110` |
| Splitting and median promotion | `main.grl:46–62` |
| Insertion and value replacement | `main.grl:64–79,112–123` |
| `new()` and `len()` | `main.grl:99–106` |
| In-order traversal with borrowed key/value callback | `main.grl:81–91,125–127` |
| Required numeric-key tests and five overwrites | `main.grl:130–156` |
| Required string-key tests | `main.grl:158–175` |
| Exact output | `main.grl:176` |

This is an independently implemented B-tree, not a wrapper around a library map. Nodes own vectors of entries and child nodes. Insertions split overflowing nodes while returning up the search path; root overflow creates another level. Overwrites return the previous owned value without increasing the count.

### Verification

All commands below ran through the required remote `borg.exec` helper on `archlinux`, with the exact supplied environment and working-directory prefix. `$C` is the pinned executable and `$TMP` is the designated task temporary directory.

**Formatting and initial check:**

```sh
"$C" fmt main.grl && "$C" check main.grl --deny-warnings
```

Compiler output:

```text
ok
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
    Finished check in 0.37s (3 cached, 10 checked)
```

Exit 0. No warnings or errors.

**Native build and exact-output verification:**

```sh
set -e
"$C" fmt --check main.grl
"$C" build main.grl --deny-warnings -o "$TMP/btree"
"$TMP/btree" > "$TMP/stdout" 2> "$TMP/stderr"
cat "$TMP/stdout"; cat "$TMP/stderr" >&2
test ! -s "$TMP/stderr"
printf 'OK u64=50 str=10 sorted=true\n' | cmp - "$TMP/stdout"
ls -A .
```

Compiler output:

```text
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
     Linking /home/shulgin/grail/.work/p9-astra-t54/tmp/generic_btree/btree (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t54/tmp/generic_btree/btree in 0.90s (0 cached, 13 compiled)
```

Program stdout:

```text
OK u64=50 str=10 sorted=true
```

Exit 0, empty program stderr, byte-for-byte output comparison passed. Directory listing contained only `main.grl`.

**Additional stress verification:**

I extracted the implementation without the submission's `main()` into a temporary test source:

```sh
sed '/^fn main()/,$d' main.grl > "$TMP/stress.grl"
```

I appended an independent Grail test harness there (`$TMP/stress.grl:130–191`), then ran:

```sh
"$C" build "$TMP/stress.grl" --deny-warnings -o "$TMP/stress"
"$TMP/stress"
```

It exercised:

- Empty-tree lookup and traversal.
- 4,096 distinct integer keys in each of three insertion orders, using steps 1, 4095 and 1657 modulo 4096.
- Node occupancy, internal child counts and equal leaf depths (`stress.grl:130–142`).
- Immediate lookups, overwriting every integer key, stable lengths, complete ordered traversal, final lookups and missing keys (`stress.grl:144–172`).
- 512 owned string keys with owned string values, followed by replacement and verification of every value (`stress.grl:178–189`).

Output:

```text
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t54/tmp/generic_btree/stress (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t54/tmp/generic_btree/stress in 0.13s (12 cached, 1 compiled)
stress OK
```

Exit 0.

**Final uncached check and release verification:**

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --release --deny-warnings -o "$TMP/btree-release"
"$TMP/btree-release" > "$TMP/release.out" 2> "$TMP/release.err"
test ! -s "$TMP/release.err"
printf 'OK u64=50 str=10 sorted=true\n' | cmp - "$TMP/release.out"
cat "$TMP/release.out"
ls -A .
```

Output:

```text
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
     Linking /home/shulgin/grail/.work/p9-astra-t54/tmp/generic_btree/btree-release (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t54/tmp/generic_btree/btree-release in 3.06s (0 cached, 13 compiled)
OK u64=50 str=10 sorted=true
main.grl
```

Exit 0. Formatting check was silent. Release stdout matched exactly and release stderr was empty.

### Friction and newcomer findings

**1. Generic comparison semantics — primary category: none.**

I investigated whether `K: order::Ord` really permits direct comparisons of non-copyable fields against borrowed generic keys. This was an initial uncertainty, not a failure. The documentation explicitly covers it:

- `$B/generics.md:9–19` — importing `order` for qualified bounds.
- `$B/generics.md:235–248` — borrowed operator operands, `Ord` implying equality, and floating-point equivalence.
- `$H/docs/reference.md:690–694` — generic comparisons on values, references and borrowed fields.

The actual implementation at `main.grl:26–30` is:

```grl
if entry.key < key {
    continue;
}
// Ord puts NaNs together even though IEEE equality does not.
return (i, entry.key == key || !(key < entry.key));
```

The reverse comparison handles the documented difference between total-order equivalence and IEEE NaN equality. It uses only natural operators. No manual interface calls, extra bounds or copying were needed. I did not separately test NaN keys.

**2. Recursive generic storage and splitting — primary category: none.**

I initially considered whether individually boxed children or an indexed node arena would be necessary. The rendered book answered this directly:

- `$B/records-and-vectors.md:44–47` — a recursive `children: []Node<K, V>` field already supplies heap indirection.
- `$B/records-and-vectors.md:61–74` — vector insertion, removal and `split_off`.
- `$B/ownership.md:215–218` — `mem::replace`.
- `$H/docs/reference.md:182–186,422–424` — corresponding vector and replacement operations.

The direct recursive representation (`main.grl:12–16`), splitting (`main.grl:51–62`), replacement (`main.grl:67`) and root growth (`main.grl:118–120`) all worked on the first attempt. No borrow-checker workaround was needed.

**3. Recursive callback forwarding and borrowed lookup — primary category: none.**

I considered returning a collected vector of borrowed keys versus providing a traversal callback. I chose the callback to avoid allocating a traversal result.

Relevant references:

- `$B/ownership.md:241–243,300–314` — receiver lifetime elision and borrowed traversal results.
- `$B/closures.md:221–232,252–253` — recursive `FnMut` forwarding and omitted unit return type.
- `$H/docs/reference.md:764–769,860–862,978–982` — callable retention, receiver lifetimes and optional-reference syntax.

The documented pattern worked exactly as written: `main.grl:81–91` accepts `&mut FnMut(&K, &V)` and repeatedly forwards it, while `main.grl:125–127` accepts `mut visit: FnMut(&K, &V)`. Both `get` methods accepted the requested `(&V)?` return syntax without explicit lifetime annotations.

**4. Dispatch-string escaping warning — primary category: none (my mistake, not Grail).**

During an early documentation search I passed a regular-expression command through a non-raw Python dispatch string. The remote search itself succeeded with exit 0. The relevant shell command was:

```sh
rg -n "insert\(|replace\(|remove\(|append\(|swap\(|split_off|recursive|BTree|Node<|\.pop\(" "$B"/{records-and-vectors,methods,collections,ownership,cheatsheet}.md "$H/docs/reference.md"
```

The dispatch runtime emitted this warning:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

I used raw dispatch strings thereafter. This was unrelated to Grail, did not affect the remote command, and required no submission change.

### Overall assessment

No Grail compiler errors, warnings, runtime failures, formatter failures, misleading diagnostics, missing language features or incorrect documentation were encountered. The first complete implementation passed the checker and native execution; the additional stress program and release build also passed without source corrections. The public documentation was sufficiently specific for this task, particularly the generic comparison, recursive vector and recursive callback sections.

I found no Grail `bug`, `limitation`, `poor-message` or `doc` candidate to report from this run.
````

### B.3 · `zero_alloc_codec` · `01a2c3f1-1d76-7a64-ab93-242385265342`

Handoff SHA-256: `2f656665103c628c0212a8680f7037e1e6cac4b836142a9a3513cea8cb4f5858`

````markdown
## Handoff: zero_alloc_codec — PASS

Delivered the standalone Grail submission at:

`/home/shulgin/grail/.work/p9-astra-t54/work/zero_alloc_codec/main.grl`

The work directory initially contained no supplied files. It now contains only `main.grl`. All build products, caches, and captured test output are under the designated temporary directory.

### Implementation

| Requirement | Source | Result |
|---|---|---|
| Integer-backed `Kind`, payload-bearing `Packet`, and `CodecErr` | `main.grl:1–18` | Implemented |
| `$no_alloc` big-endian encoder | `main.grl:26–56` | Passed |
| `$no_alloc` decoder with checked `Kind::from_u8` | `main.grl:58–84` | Passed |
| Round-trip and independent expected-wire-byte comparisons | `main.grl:86–93` | Passed |
| Three variants sharing a stack `[64]u8` buffer | `main.grl:95–103` | Passed |
| Four exact error-variant checks, including `BadKind(99)` | `main.grl:105–117` | Passed |
| Exact stdout and successful exit | `main.grl:120–123` | Passed |

The wire formats are 5-byte Ping, 8-byte Data, and 6-byte Ack. All multibyte integers are big-endian. The encoder checks capacity before writing. The decoder checks input length before reading each variant's fields.

### Verification

All commands below used the required remote environment prefix and working directory.

**Formatting and initial check:**

```sh
"$C" fmt main.grl && "$C" check main.grl --deny-warnings
```

Exit 0. Output:

```text
formatted main.grl
ok
```

Compiler progress on stderr:

```text
    Checking [4/7] bytes
    Checking [5/7] order
    Checking [6/7] ops
    Checking [7/7] main
    Finished check in 0.11s (3 cached, 4 checked)
```

**Native build and exact-output verification:**

```sh
set -e
"$C" fmt --check main.grl
"$C" build main.grl --deny-warnings -o "$TMP/codec"
printf 'OK roundtrip=3 errors=4\n' > "$TMP/expected"
"$TMP/codec" > "$TMP/stdout" 2> "$TMP/stderr"
cat "$TMP/stdout"; cat "$TMP/stderr" >&2
cmp "$TMP/expected" "$TMP/stdout"
test ! -s "$TMP/stderr"
```

Exit 0. Native build finished in 0.26s, with seven modules compiled. Program stderr was empty. Exact stdout:

```text
OK roundtrip=3 errors=4
```

**Allocation and strict-refinement verification:**

```sh
"$C" check main.grl --deny-warnings --report effects > "$TMP/effects.txt"
rg '(encode|decode|roundtrip|verify|main\b)' "$TMP/effects.txt" | head -15
"$C" check main.grl --deny-warnings --strict-refinements
```

Exit 0. Strict check returned `ok`. Actual submitted-function effects:

```text
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via verify block-via rt_print_seq promises no_alloc
  main::Packet::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
```

Every submitted function has `alloc 0`. Both actual codec functions additionally have `panic 0`. The verification functions intentionally contain assertions and failure paths, reflected in their `panic 1` summaries.

**Release build and final checks:**

```sh
set -e
"$C" build main.grl --release --strict-refinements --deny-warnings -o "$TMP/codec-release"
"$TMP/codec-release" > "$TMP/stdout-release" 2> "$TMP/stderr-release"
cat "$TMP/stdout-release"; cat "$TMP/stderr-release" >&2
cmp "$TMP/expected" "$TMP/stdout-release"
test ! -s "$TMP/stderr-release"
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
ls -A
```

Exit 0. Release build finished in 1.35s, with seven modules compiled. Captured command stdout:

```text
OK roundtrip=3 errors=4
ok
main.grl
```

The release executable independently passed the byte-for-byte stdout comparison and empty-stderr check.

## Friction inventory

### 1. Effect-report argument notation differs between CLI help and reference

**Primary category: doc**

I noticed two different descriptions of the optional effect-report selector while deciding how to obtain allocation evidence.

Command:

```sh
"$C" --help | head -110
```

Relevant actual CLI output:

```text
  grail check --report effects[:EFFECT:FUNCTION] trace inferred effects or worst-first offending paths
```

In contrast, `docs/reference.md:1133–1135` describes:

```text
grail check --report effects[:FUNCTION]
```

I used the common unqualified form, `"$C" check main.grl --deny-warnings --report effects`, and selected the relevant output lines with `rg`. It worked. I did not test either optional selector spelling, so this is a documentation-notation ambiguity, **not** a confirmed compiler defect or unsupported feature.

Relevant submission lines: `main.grl:26,58,86,95,120`.

### 2. Invalid escape warning in my command-dispatch string

**Primary category: none — my mistake, not Grail**

While searching the permitted documentation, I embedded a shell regular expression in a non-raw Python dispatch string. The remote search command was:

```sh
rg -n 'fixed array|\[64\]u8|\[0; |\[[0-9]+\]u8\(' "$B"/*.md | sed -e "s|$B/||g" | head -65
```

The dispatch runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\[" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\["? A raw string is also an option.
```

The remote command succeeded, exit 0. I used raw dispatch strings thereafter. No Grail source, compiler behavior, or documentation correction was needed.

The search located the useful stack-array syntax at `cheatsheet.md:148`, applied at `main.grl:96`.

### 3. Grail implementation and compilation experience

**Primary category: none**

There were no Grail parse errors, type errors, borrow-checker errors, effect violations, warnings, failed builds, failed executions, or source-level workarounds. The first implementation passed the formatter and warning-denying checker. I did not need to revise the implementation following a compiler diagnostic.

The following documentation proved directly sufficient:

- `enums-and-errors.md:43–49` — typed discriminants, `.u8()`, checked allocation-free `from_u8`.
- `enums-and-errors.md:76–78` — early-return fallback with `??`.
- `enums-and-errors.md:219–227,473–483` — result patterns and scalar payload binding through shared references.
- `enums-and-errors.md:550–558` — nested error-variant patterns.
- `bytes-and-text.md:245–262` — empty byte slices, endian helpers, and their bounds preconditions.
- `views.md:114–126,152–162` — slice equality and mutable access.
- `records-and-vectors.md:301–307` — stack-backed array-to-slice conversion without heap allocation.
- `docs/reference.md:106` — nonallocating byte-string literals with arbitrary hexadecimal bytes.
- `docs/reference.md:519–520` — refutable binding with a diverging `else`.
- `docs/reference.md:778–784` — derived structural equality.
- `docs/reference.md:1133–1144,1170–1173` — interpreting effects and using allocation-free assertions, `.expect`, and literal panics.

In particular, the endian helpers and checked enum conversion worked together under `$no_alloc` and strict refinements without manual bit manipulation or unsafe code.

**No unresolved issue remains for this submission.**
````

### B.4 · `clib_cli` · `01a2c3f1-1d81-74b6-8147-97a1dbf3eff4`

Handoff SHA-256: `a03e26c87b244ec4c7444d4a510bb859b85f65084d9b62bf75cc6d485eb0271f`

````markdown
## Handoff — clib_cli

**Implemented and verified successfully.** The submission is in `/home/shulgin/grail/.work/p9-astra-t54/work/clib_cli/main.grl`.

The work directory contains exactly:

```text
libmini_crc.a
main.grl
mini_crc.h
```

Both supplied inputs are unchanged, verified against SHA-256 hashes recorded before implementation. All executables, test fixtures, and the independent verification script are under the assigned `$TMP` directory.

### Implementation

- `main.grl:4–11` — C-layout `MiniStats`, matching every field in `mini_crc.h:7–14`, including `pad`.
- `main.grl:13–15` — typed declarations for all three supplied C functions, linked directly against `libmini_crc.a`.
- `main.grl:17–19` — retrieves the first user argument as raw OS bytes and reads the file using recoverable I/O.
- `main.grl:21–27` — calls `mini_stats`, checks its return status, and calls `mini_fnv1a64`. Uses the CRC already computed by `mini_stats` rather than unnecessarily calling `mini_crc32` again.
- `main.grl:29–30` — prints the required single line with unsigned decimal values.

### Verification

All commands were run remotely on `archlinux` with the prescribed environment and working directory.

Exact formatting, checking, and build commands:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMP/main"
"$C" build main.grl --release --deny-warnings -o "$TMP/main-release"
```

All exited **0**. Formatting checks produced no diagnostics. The first type check reported:

```text
ok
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
    Finished check in 1.35s (7 cached, 10 checked)
```

Native build completion:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t54/tmp/clib_cli/main (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t54/tmp/clib_cli/main in 1.15s (7 cached, 10 compiled)
```

Release build completion:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t54/tmp/clib_cli/main-release (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t54/tmp/clib_cli/main-release in 3.34s (7 cached, 10 compiled)
```

#### Runtime verification

Exact commands:

```sh
printf '123456789' > "$TMP/digits"
"$TMP/main" "$TMP/digits"
python3 -B "$TMP/verify.py" "$TMP/main"
python3 -B "$TMP/verify.py" "$TMP/main" "$TMP/main-release"
sha256sum -c "$TMP/supplied.sha256"
```

The remote verification script independently calculated byte statistics, CRC-32 using `zlib.crc32`, and FNV-1a using an unsigned 64-bit multiplication loop. It compared exact stdout, stderr, and exit status.

**All 14 cases passed on both native builds.**

| Case | Result |
|---|---|
| Empty file | PASS |
| `123456789` | PASS |
| Single `0xff` byte | PASS |
| Embedded NUL and high bytes, filename containing spaces | PASS |
| All 256 byte values, UTF-8 filename | PASS |
| Non-UTF-8 filename and extra argument | PASS |
| 1,048,579-byte binary file | PASS |
| 17 MiB file with sum exceeding `u32` | PASS |
| Missing argument | PASS |
| Missing file | PASS |
| Empty path | PASS |
| Directory instead of file | PASS |
| Missing non-UTF-8 filename | PASS |
| Permission-denied file | PASS |

Representative exact successful output:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

Empty file:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

17 MiB file:

```text
bytes=17825792 sum=4545576960 min=255 max=255 crc=1857776997 fnv=3408065805683925797
```

Representative stderr, each with exit status **1** and empty stdout:

```text
error: usage: main FILE
```

```text
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t54/tmp/clib_cli/not-present: not found
```

```text
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t54/tmp/clib_cli/unreadable: permission denied
```

Input integrity verification:

```text
mini_crc.h: OK
libmini_crc.a: OK
```

### Friction report

**Primary category: none.** No compiler errors, warnings, linker failures, formatting problems, incorrect results, crashes, failed test cases, or implementation false starts occurred. The first implementation compiled and passed the independent verifier without source revisions.

The following were the actual newcomer decision points. None required a workaround or revealed a defect.

| Candidate | Primary category | Experience and references |
|---|---|---|
| C pointer/length representation | none | Initially needed to establish whether to bind separate pointer and length parameters. `$H/docs/ffi.md:71–86,225–232` explicitly explains that `&[u8]` supplies both C arguments, even giving a `mini_crc32` example. Applied at `main.grl:13–15`. |
| C output struct initialization | none | Needed to establish how to give C writable storage without manually initializing every field. `$H/docs/ffi.md:474–480,503–521` and `$B/ffi.md:122–131` clearly document the zeroed output slot and `&mut` call. Worked directly at `main.grl:22–23`. |
| Relative static archive linking | none | `$H/docs/ffi.md:21–28` and `$B/ffi.md:397–404` establish source-relative archive resolution and link-input deduplication. Repeated `lib "libmini_crc.a"` declarations worked without flags or external linking steps. |
| Recoverable file errors | none | `$B/host-io.md:60–66` explicitly distinguishes the aborting low-level `host::read_file` from recoverable `fs::read`. Used the latter immediately. `$H/docs/reference.md:1018–1022,1684–1694` documents `.context(...)`, error propagation, and the path already included in filesystem errors. Worked at `main.grl:17–19`. |
| Raw command-line paths | none | `$B/host-io.md:20–29,119–138` explains executable indexing and the distinction between lossy text arguments and raw bytes. `env::arg_bytes(1)` preserved non-UTF-8 filenames in actual tests. |
| Returning values from unsafe blocks | none | The FFI chapter examples primarily use predeclared mutable result variables, so I checked whether unsafe blocks could yield values directly. `$H/docs/reference.md:1580` explicitly confirms this. The expression form worked at `main.grl:23,27`. |
| Unsigned decimal formatting | none | No casts or custom conversion were necessary. Ordinary f-string interpolation correctly printed high-bit `u32` CRCs, high-bit `u64` FNV values, and sums exceeding 32 bits. See `$H/docs/style.md:501–506` and `main.grl:29–30`. |

No additional friction was encountered. The supplied public documentation was sufficient for the entire task, and no compiler or library internals were consulted.
````
