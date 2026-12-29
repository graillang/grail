# Phase 9 · Gate 5 · Newcomer Trial 22 — NOT CLEAN

**Decision: stop. Trial 23 was not launched.** All four submitted programs passed the official grader, the three independent compiler checks and the behavioral probes. Two genuine Grail issues remain: **1 doc, 0 limitation, 1 bug, 0 separate poor-message findings**. No forbidden reads or model fallbacks were found. Fixing a test label or successfully compiling the codec does not remove either finding. This trial cannot count toward the two consecutive clean trials required by the gate.

## Provenance and isolation

- Trial root `T = /home/shulgin/grail/.work/p9-astra-t22` on paired host `archlinux` (`192ede2b6597f0d7eee809c74e3b194b`); coordinator artifacts in `T/_audit`. The report retains the requested `phase8` filename; the gate under review is Phase 9. Paths to `book/`, `docs/`, `compiler/`, `tools/`, `tests/` below are relative to the read-only checkout. Other file citations are relative to T.
- Checkout `GRAIL_HOME = /home/shulgin/grail/.work/gate4-860f2e07e/checkout`, exact `HEAD = 860f2e07e2a2ab1176843a4d2f1c654e4a97e565`.
- Dev executable `GRAIL_COMPILER = /home/shulgin/grail/.work/gate4-860f2e07e/checkout/.work/native/1cd6a910d45f8dbb2624f3c2/grail`, SHA-256 `9fa05416c72845f6af7e0742988af9b36475394f74c4a5eb59119d4782d42045`.
- `git --no-optional-locks -C "$GRAIL_HOME" rev-parse HEAD`, exact string equality and `sha256sum -c` against the pinned compiler passed before spawning, before grading and at close (UTC peer times below). No edits/builds in the checkout. The coordinator alone read the briefs, grader, and implementation evidence cited below.
- All shell/file operations, builds, checks, grading and executable tests used `borg.exec(..., host="archlinux")`, `ulimit -c 0; export SDL_AUDIODRIVER=dummy`. No local build, check, grading, or playback. `GRAIL_CACHE_DIR`, `TMPDIR`, `XDG_CACHE_HOME` were respectively `cache`, `tmp`, `xdg_cache` under the relevant task directory for that tester and under `_audit` for coordinator work, including Bun and all child processes. Bun 1.4.5; Python 3.14.10; GCC 16.2.1; GNU ar 2.47.
- Each fresh task directory initially contained only its three writable subdirectories, plus `clib_cli/clib` for the C task. Only the two `mini_crc` source files from `tests/design-completion/newcomer-p5/clib/` were copied. The archive was prepared as in `tools/grade-newcomer-p5.mjs:58–68`: `cc -std=c99 -O2 -Wall -Wextra -Werror -c "$d/mini_crc.c" -o "$d/mini_crc.o"; ar rcs "$d/libmini_crc.a" "$d/mini_crc.o"; rm "$d/mini_crc.o"` where `d=T/clib_cli/clib`. Archive SHA-256 `2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab`. The official grader also stages its own C files and archive at the task root after submission (`:147–152`); they compared identical, its extra transient C object was removed. The submitted code links the original `clib/` copy.

### Pin records (before spawn / before grade / close)

```text
2026-12-29T00:38:59Z
archlinux
860f2e07e2a2ab1176843a4d2f1c654e4a97e565
/home/shulgin/grail/.work/gate4-860f2e07e/checkout/.work/native/1cd6a910d45f8dbb2624f3c2/grail: OK
9fa05416c72845f6af7e0742988af9b36475394f74c4a5eb59119d4782d42045  /home/shulgin/grail/.work/gate4-860f2e07e/checkout/.work/native/1cd6a910d45f8dbb2624f3c2/grail
2026-12-29T00:45:24Z
archlinux
860f2e07e2a2ab1176843a4d2f1c654e4a97e565
/home/shulgin/grail/.work/gate4-860f2e07e/checkout/.work/native/1cd6a910d45f8dbb2624f3c2/grail: OK
9fa05416c72845f6af7e0742988af9b36475394f74c4a5eb59119d4782d42045  /home/shulgin/grail/.work/gate4-860f2e07e/checkout/.work/native/1cd6a910d45f8dbb2624f3c2/grail
2026-12-29T00:51:08Z
archlinux
860f2e07e2a2ab1176843a4d2f1c654e4a97e565
/home/shulgin/grail/.work/gate4-860f2e07e/checkout/.work/native/1cd6a910d45f8dbb2624f3c2/grail: OK
9fa05416c72845f6af7e0742988af9b36475394f74c4a5eb59119d4782d42045  /home/shulgin/grail/.work/gate4-860f2e07e/checkout/.work/native/1cd6a910d45f8dbb2624f3c2/grail
```

### Immutable task and grader inputs (SHA-256)

```text
1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d  /home/shulgin/grail/.work/gate4-860f2e07e/checkout/tests/design-completion/newcomer-p5/tasks.json
d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35  /home/shulgin/grail/.work/gate4-860f2e07e/checkout/tools/grade-newcomer-p5.mjs
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  /home/shulgin/grail/.work/gate4-860f2e07e/checkout/tests/design-completion/newcomer-p5/clib/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /home/shulgin/grail/.work/gate4-860f2e07e/checkout/tests/design-completion/newcomer-p5/clib/mini_crc.h
```

### Blind reading surface

Before spawning, `ls -1 _book_rendered/*.md` returned 27 paths; `rg '\{\{(example|source|perf):' _book_rendered/` returned status 1 (zero matches, no search error). Per the explicit pre-spawn correction, `cheatsheet.md` is a rendered chapter and the ninth public user doc is `docs/agents.md`, **not** `docs/cheatsheet.md`. Each message enumerated exactly the same 36 absolute Markdown paths. The chapter names under `T/_book_rendered/` were:

`bindings.md`, `bytes-and-text.md`, `cheatsheet.md`, `cleanup-and-boundaries.md`, `closures.md`, `collections.md`, `compile-time.md`, `concurrency.md`, `control-flow.md`, `enums-and-errors.md`, `ffi.md`, `functions.md`, `generics.md`, `host-io.md`, `hot-reload.md`, `introduction.md`, `iteration.md`, `methods.md`, `modules.md`, `numbers.md`, `ownership.md`, `packages.md`, `performance.md`, `records-and-vectors.md`, `refinements.md`, `standard-library.md`, `views.md`.

The nine under `GRAIL_HOME/docs/`: `agents.md`, `authority.md`, `contracts-guide.md`, `diagnostics.md`, `ffi.md`, `packages.md`, `reference.md`, `style.md`, `testing.md`. `_audit/public.sha256` records all 36 absolute paths and digests, checked again before grading and at close. Each tester read all 27 chapters; consulting every additional user doc was not required.

## Independent tester and model audit

The coordinator (`/root/phase9-astra-t22`, `01a2bf3b-b781-7568-9a58-3d94d82574bd`) and four fresh concurrent sessions ran `provider="openai", model="gpt-6.3-astra", effort="max", speed="standard"`. Those parameters were explicit on every spawn. Each tester received only its own verbatim brief, environment and task-local paths, permitted commands/verification, blind rules and public file list. No trial history, coaching, grader details, further instructions or follow-ups. Completion was event-driven via `wait_agent` and delivered completion messages, not polling.

| Tester / session | History docs / tool calls | Book / docs read¹ | Forbidden reads | Fallbacks / switches | Friction |
|---|---:|---|---:|---:|---|
| `t22-http_server` / `01a2bf3c-be4b-7d66-be79-eb38d2ed1fc8` | 48 / 23 | 27 / agents, authority, reference, style, testing | 0 | 0 | 0 |
| `t22-generic_btree` / `01a2bf3c-be65-77cb-b28c-a362374e0d5a` | 50 / 24 | 27 / agents, style | 0 | 0 | 1 bug |
| `t22-zero_alloc_codec` / `01a2bf3c-be76-7570-980a-be43582e2f7d` | 52 / 25 | 27 / agents, contracts-guide, reference, style, testing | 0 | 0 | 1 doc |
| `t22-clib_cli` / `01a2bf3c-be88-7ad5-9ee0-8adeb888b083` | 40 / 19 | 27 / agents, ffi, reference | 0 | 0 | 0 |

¹ **Read audit.** `inspect_agent(target=…, limit=1000, include_tools=True)` for each child, full paginated `history_index` and `list_agents` matched the spawn identities, settings and completed states. Expanded truncated history documents by sequence via `query_history`; no command was left truncated. Reviewed every call including path generators, `cd`, `rg`, ranges, conditionals, heredocs, Python scripts, subprocess arguments and cleanup. Inspected coverage: 190 canonical documents, 91 calls with 91 results, four initial prompts and four final messages. The HTTP session included one progress message call, not a filesystem operation. The B-tree session had one unterminated Python string at sequence 31; no shell ran for that attempt. These are not Grail findings. Session records and transcripts show no model error, reconfiguration, fallback, rate-limit switch or unapproved agent. This is a tool/session audit, not a claim of OS syscall tracing.

- HTTP: sequences 8–24 assembled explicit chapter paths; 26/28 consulted the listed user docs. Source and temporary scripts were local to this task. All network clients targeted the submitted server on loopback. `tmp/verify.py`, its imports, process invocation, resource limits and cleanup stayed within the stated test purpose.
- Tree: chapter index ranges 0–27 across sequences 7–26; user docs at 28. Local source, `tmp` stress and label controls, and `target` only. `explain E0008` was permitted. No internal code or grading input was read.
- Codec: chapter groups 7–36, with `concurrency.md` split into lines 1–425 and 426–end. User docs 38/41/43. Compiler help and `check --report` were allowed; extra boundary tests were derived solely from its own source.
- CLI: exact chapter groups 8–24; user docs 26/29; only its own `clib/mini_crc.h`, `clib/mini_crc.c`, supplied archive and local files. The absolute path in the Python tests was built from the task CWD, and error fixtures were task-local.

The compiler was invoked as an executable, not read as source. No broad external glob, traversal, forbidden directory, sibling, raw book file, repository history or external lookup was used by a tester. Paths printed in examples and diagnostics were not followed. Each batch of chapter reads matched its source byte count (433,556 bytes per tester in total). `_audit/verify-audit.py` and `verify-audit.log` cross-check counts, session settings, prompt allowlists and briefs. `_audit/sessions.json`, `*.commands.txt`, `*.prompt.txt`, `journals.sha256` retain session metadata, sequence-numbered commands and prompts. Two oversized coordinator transcript-save requests returned the Borg transport message “link went offline”; the peer remained available and smaller writes succeeded on the same host. This was the 16 KiB encoded frame limit, not a tester/model event or Grail issue.

## Grading and integrity

| Submission | Official | `fmt --check` | `check --no-cache --deny-warnings` | `build --no-cache` | Independent behavior |
|---|---|---|---|---|---|
| `http_server` | PASS | PASS | PASS | PASS | PASS |
| `generic_btree` | PASS | PASS | PASS | PASS | PASS |
| `zero_alloc_codec` | PASS | PASS | PASS | PASS | PASS |
| `clib_cli` | PASS | PASS | PASS | PASS | PASS |
| **Total** | **4/4** | **4/4** | **4/4** | **4/4** | **4/4** |

**Invocation detail.** For each task the requested literal `bun "$GRAIL_HOME/tools/grade-newcomer-p5.mjs" --compiler "$GRAIL_COMPILER" --dir "$dir" "$task"` returned usage (exit 2, no grade). The pinned script parses only `opt('--task')` and exits on a missing flag (`tools/grade-newcomer-p5.mjs:206–213`). The unmodified official grader was therefore run with `--dir "$dir" --task "$task"`, same executable, files, environment and pinned `--compiler`. Only that real execution counts. The independent checks directly invoked the compiler on `main.grl` from each task CWD, without rewriting the files. See `_audit/grade.sh`, `grade.log`, and per-operation logs. This command-line correction is not a tester finding.

```text
PASS [http_server]: port=43121, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

### Submission SHA-256 before grading = after grading = at close

```text
7ade78812afe1aa9b31fbbff2a409fed92b255c1bed3016d44aaee3e10470f75  /home/shulgin/grail/.work/p9-astra-t22/http_server/main.grl
9abb4ac0dba394cbc4183371c6ee2383014ba14dca92a72ccdc5f613205d5a5a  /home/shulgin/grail/.work/p9-astra-t22/http_server/friction.md
18f507f76e3ea86546532920804d301eca466f148a3250b98eab0d89bbcb0efb  /home/shulgin/grail/.work/p9-astra-t22/generic_btree/main.grl
6ed3d7595ba979bc7b8ba675d4a36804073f0ed230fa5eb5756a83a7b479bc80  /home/shulgin/grail/.work/p9-astra-t22/generic_btree/friction.md
0292bec48e2cf24976408ddce5d8a43f3e09e2beef5ef10cb9b62b61030294d2  /home/shulgin/grail/.work/p9-astra-t22/zero_alloc_codec/main.grl
43f6dd6579680de74040a3d50570c8f427764046108d3bdf50a72b0998686679  /home/shulgin/grail/.work/p9-astra-t22/zero_alloc_codec/friction.md
ccdfcb3cf70bd1b4393fbaf0ec21470216c0aa41d85f67f585dffc7be2d192c9  /home/shulgin/grail/.work/p9-astra-t22/clib_cli/main.grl
c70e26853f9d838ac036dc2c7a9589ae8302fbf52e915ee3860afcd4d22dbacd  /home/shulgin/grail/.work/p9-astra-t22/clib_cli/friction.md
```

`_audit/before.sha256`, `after-grading.sha256` and `final.sha256` compare byte-for-byte identical. The eight paths were regular non-redirected files. No tester source or friction log was changed. Additional probes were built exclusively from copies or new files under `_audit`.

## Independent source and behavior audit

The grader does not prove all requirements: it compares output in two modes for the tree and codec and samples HTTP routes and CLI cases (`tools/grade-newcomer-p5.mjs:85–170,215–219`). I inspected the programs as submitted and exercised their independently rebuilt `target/main` executables with `_audit/spot.py`, then tested the implementations separately. All spot checks below passed.

### HTTP server

- `http_server/main.grl:5–57` reads fragmented headers with a 64 KiB cap and 3 s request deadline, consumes declared content length, and extracts the request line. `:59–92` builds the HTTP/1.1 status, byte length, close header and body, defers each stream close, routes by method and path, and signals the listener on shutdown. `:94–118` binds IPv4 loopback on port zero, prints the selected port, spawns scoped handlers and closes the listener after joining. Shutdown stops the acceptor, not already accepted handlers.
- Tested a partial request held open while later health, missing-route, wrong-method, and concurrent echo requests completed. Required CRLF framing, exact status/reason, byte length, body, `Connection: close` and EOF. Sent shutdown, then completed the held request. Second run (`_audit/http_drain.py`) also checked refusal **during** drain and zero exit with no additional stdout/stderr. These are brief-specific checks, not a general HTTP conformance claim.

```text
server: LISTEN 40383
PASS health + 3x404 + 18 concurrent echoes with partial request held open; status, framing, lengths, EOF
PASS shutdown bye, held request finishes after shutdown, clean exit 0, no listener
server: LISTEN 36037
PASS health + 3x404 + 18 concurrent echoes with partial request held open; status, framing, lengths, EOF
PASS refused new connection while draining
PASS shutdown bye, held request finishes after shutdown, clean exit 0, no listener
```

### Generic B-tree

- `generic_btree/main.grl:4–43` defines degree 3, at most 5 keys per settled node and naturally ordered generic lookup. `:46–75` splits 6 entries into 2, a promoted median and 3, partitions children at 3 and uses `mem::replace` to return the prior value. `:77–127` provides recursive in-order traversal, size accounting and root splitting with the requested API. `:129–182` checks the required permutation, five overwrites, 50 lookups, 10 string keys, misses, both exact traversals and strict ordering. No manual comparison workaround.
- Independent driver `_audit/tree_probe.grl` kept the submitted implementation and substituted a `u64,u64` test with 257 sparse keys inserted in a permutation, overwritten in reverse order, and checked by lookup, gap misses and full traversal. Both the driver's strict check and run passed. The larger restored test and negative/positive controls are below. The failing label is in an extra test, **not** submitted `main.grl`.

```text
PASS exact line, silent stderr, rc=0: OK u64=50 str=10 sorted=true
ok
     Linking tree_probe
    Finished tree_probe in 0.64s (1 compiled)
PASS tree independent: 257 sparse inserts, replacements, misses, traversal
```

### Zero-allocation codec

- `zero_alloc_codec/main.grl:1–28` defines the required types and sizes 5/8/6. `:30–73` checks capacity before writing, performs BE loads/stores, uses checked `Kind::from_u8` and rejects truncation. `:75–112` checks exact wire bytes and values for all three variants in a `[64]u8` array and matches the four requested errors; the codec, helpers and entry carry `$no_alloc`.
- `_audit/codec_probe.grl` kept the codec and independently checked an offset exact-fit `Data` with non-symmetric fields and guard bytes, all shorter input/output lengths for that packet, `Ack(false)`, maximum `Ping`, and the 253 invalid tags including their payload. These checks complement the compiler effects analysis; the latter is not a dynamic allocator trace.

```text
PASS exact line, silent stderr, rc=0: OK roundtrip=3 errors=4
ok
     Linking codec_probe
    Finished codec_probe in 0.34s (1 compiled)
PASS codec: BE guard bytes, prefixes, Ack(false), Ping(max), 253 invalid tags
```

### C-library CLI

- `clib_cli/main.grl:4–17` matches the header layout including the pad, asserts 24 bytes, and binds all three C functions to `clib/libmini_crc.a`. `:19–33` gets argument 1 as bytes, reads raw data, calls `mini_stats` (which computes the CRC) and `mini_fnv1a64`, handles failure, and emits all six decimal fields. The absence of a *direct* CRC call is correct: `clib_cli/clib/mini_crc.c:24–28` computes it inside `mini_stats`.
- Compared exact stdout (including newline), stderr and status with an independent Python `zlib.crc32`, explicit 64-bit FNV-1a loop, and byte statistics. Used an empty file, a single 0xff byte, 257 cycles of all byte values, and a short mixed binary fixture at a filename containing whitespace and Unicode. No argument, missing input and a directory each returned 1 with empty stdout and a clear error on stderr.

```text
PASS bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
PASS bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646
PASS bytes=65792 sum=8388480 min=0 max=255 crc=1833765888 fnv=3996612984281904677
PASS bytes=6 sum=458 min=0 max=255 crc=1184227254 fnv=17823390468216011071
args [] 1 b'' b'error: usage: main FILE\n'
args [PosixPath('/home/shulgin/grail/.work/p9-astra-t22/_audit/no-such-input')] 1 b'' b'error: cannot read file: /home/shulgin/grail/.work/p9-astra-t22/_audit/no-such-input: not found\n'
args [PosixPath('/home/shulgin/grail/.work/p9-astra-t22/_audit')] 1 b'' b'error: cannot read file: /home/shulgin/grail/.work/p9-astra-t22/_audit: is a directory\n'
```

## Finding triage and reproduction

### B1 · bug · `generic_btree` — literal text falsely keeps a borrow live

**Confirmed.** Report `generic_btree/friction.md:8–32,35–91`. The actual last use of `keys` in the reduced case is the `u64` copy on line 4 of `_audit/tmp/label.grl:1–7`. Only `n` is interpolated on line 6. Nevertheless `check --no-cache --deny-warnings` rejects `v.push(2)` on line 5 with E0008 and labels the f-string “the borrow is still in use here”. This is a false rejection, not a request for an unsafe alias or a tester's B-tree mistake. Compare `_book_rendered/ownership.md:51–55`, `_book_rendered/bytes-and-text.md:219` and `docs/reference.md:107`.

**Replay.** In `_audit` with the environment above, `sh tree-repro.sh` extracted the seven lines from the log and restored the original stress test by combining the unchanged implementation with the tester's archived sequence 42 heredoc. Both failing diagnostic streams matched the tester log byte for byte. `_audit/tmp/stress.grl:190–197,207` has the same trigger with `keys := tree.in_order()`, the last real read at 192, mutation at 197 and the literal label at 207.

| Probe under `_audit/tmp/` | Strict check | Result |
|---|---:|---|
| `label.grl` (`keys` borrow, `f"keys={n}"`) | 1 | E0008 at 5:5, purported use at 6 |
| `control.grl` (only `keys=` → `count=` in the literal) | 0 | Run exits 0: `count=1` |
| `renamed.grl` (rename binding and real read to `data`, leave literal alone) | 0 | Run exits 0: `keys=1` |
| `real.grl` (actual later dereference `{keys.*}`) | 1 | Correct E0008; real use provides a negative control |
| `stress.grl` | 1 | E0008 at 197:9, purported use at 207 |
| `changed.grl` (only ` keys=` → ` count=`) | 0 | Run exits 0: 4,096 keys per order, depths 6/5/5, owned text and record-key tests pass |

**Implementation evidence.** `compiler/lexer.grl:3–6` identifies token kind 8 as an entire f-string. `compiler/native.grl:9600–9603` and `:10056–10065` call `text_mentions` with `braced = false` for kind 8. `:9274–9303` then accepts a whole word outside interpolation braces: a quote (or space) and `=` are word boundaries. `:10296–10297` treats that hit as live. `:76953–76973` labels the resulting last use. The incorrect guidance is a direct consequence of this liveness bug, not an independent wording failure. A precise check must distinguish literal spans from genuine expression reads, retaining the rejection for a real post-mutation use. See `_audit/tree-repro.log`, `label.check.log`, `stress.check.log` and the controls.

### D1 · doc · `zero_alloc_codec` — obsolete fixed-array slice allocation guidance

**Confirmed.** `zero_alloc_codec/friction.md:5–33` quotes `_book_rendered/records-and-vectors.md:306–308`, exactly matching the relevant words in `book/chapters/records-and-vectors.md:187–189`: “Until views are pairs in the frame, making a slice from an array allocates its `{pointer, length}` record, so a hot path takes `&[N]T`.” The premise is stale. The problem is not the distinction between a one-word array reference and a two-word slice; it is the assertion that these slice pairs are not yet frame-backed. `docs/reference.md:1151` defines `$no_alloc` as excluding heap allocation.

**Replay.** In `zero_alloc_codec`, `check --no-cache --deny-warnings main.grl` returned `ok`; the two `check --no-cache --report effects:alloc:main::verify main.grl` and `check --no-cache --report effects:alloc:main::main main.grl` commands produced the following results, followed by the built program. All exited 0.

```text
offending call paths for $no_alloc from main::verify (0 leaves, 0 sites)
  clean (no offending call paths)
offending call paths for $no_alloc from main::main (0 leaves, 0 sites)
  clean (no offending call paths)
OK roundtrip=3 errors=4
```

**Independent proof.** `_audit/slice_probe.grl:1–16` passes whole-array shared/mutable borrows, non-empty offset subslices and an empty slice in `$no_alloc` code. Strict check, `check --no-cache --report effects:alloc:main::main slice_probe.grl`, `build --no-cache slice_probe.grl -o slice_probe` and `./slice_probe` all succeeded (`slice_probe.log`). The entry module is `main`; an initial coordinator request for `slice_probe::main` selected no emitted function and was corrected, not counted as evidence. `objdump -d -Mintel slice_probe` in `_audit/slice_probe.asm:81–95,200–216` shows stack destinations `[rbp-0x50]` and `[rbp-0xa0]` passed to `rt_aslice_into_ok` and `rt_aslice_into`; `:17234–17249` shows the two stores for the whole-array view. `compiler/runtime.grl:3555–3567` writes the pointer and length into the supplied destination. `:3568–3570` explicitly distinguishes the legacy heap record from the newer two frame words. These cases do not require a heap record or a workaround. The finding is a documentation contradiction, not an allocator bug, and makes no claim that every unrelated view operation is allocation-free.

### No additional findings

`http_server/friction.md:3–6` and `clib_cli/friction.md:3–7` explicitly report zero items. Their tool histories and independent checks support that outcome. Deliberate invalid requests, missing-file errors, and a correctly rejected real borrow were controls, not additional defects. No logged item was dismissed as tester misunderstanding. There were no other confirmed limitations or independent poor diagnostics. The two confirmed items above are counted once each.

## Verbatim tester friction logs

The contents between each outer four-backtick fence are the original file, including its own code fences.

### `http_server/friction.md`

````markdown
# Grail HTTP server: friction log

**Zero friction items.** I encountered no documentation issue, limitation, bug,
or poor diagnostic while implementing or testing this server. There were no
failed attempts or workarounds to report. Both the initial implementation and
the refactored read loop passed on their first check and build.

## Verification

The final pinned-compiler commands all exited 0:

```text
$ "$GRAIL_COMPILER" fmt main.grl
formatted main.grl
$ "$GRAIL_COMPILER" fmt --check main.grl
$ "$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
ok
$ "$GRAIL_COMPILER" build --no-cache main.grl
     Linking main
    Finished main in 1.26s (1 compiled)
```

I ran `./target/main` with piped stdout and stderr and used loopback TCP clients
without waiting for process exit to read `LISTEN`. The clients checked the exact
status line, CRLF framing, byte count, `Connection: close`, body and EOF. Tests
included fragmented requests, a split POST body, empty and multi-byte echoes,
wrong methods, resets, incomplete requests and idle timeouts.

For the drain test I left 32 requests incomplete, verified a later health request
succeeded, then sent shutdown. New connections were refused after `bye` while the
process was still running. All 32 clients could finish their requests and read
their own replies. This worked with one, two and the default number of workers.
Selected output from the final run:

```text
concurrent drain (workers=1): status 0, stdout=b'LISTEN 45943\n', stderr=b''
concurrent drain (workers=2): status 0, stdout=b'LISTEN 46675\n', stderr=b''
concurrent drain (workers=default): status 0, stdout=b'LISTEN 46303\n', stderr=b''
2048 requests / 32 clients: exact status, headers, body and EOF
parallel client batches (workers=default): status 0, stdout=b'LISTEN 35889\n', stderr=b''
1024 connections including EOF, partial sends, resets and half-close under RLIMIT_NOFILE=96
low descriptor limit (workers=2): status 0, stdout=b'LISTEN 40421\n', stderr=b''
```
````

### `generic_btree/friction.md`

````markdown
# Generic B-tree — friction report

One Grail issue, encountered in an extra stress test. Commands below use the
pinned `$GRAIL_COMPILER` in the task directory with the supplied environment.
`main.grl` itself passed on its first Grail check; the generic `<` and `==`
operators, recursive child vectors, and borrowed traversal all worked directly.

## Bug — literal f-string text kept an unrelated borrow live (E0008)

After checking `keys := tree.in_order()` I reinserted entries to test every
overwrite. The last read of `keys` was `assert(keys[i].* == 2 * i);` at line
192. The checker instead pointed to a later status message. `keys=` there is
literal text, not an interpolation. The rendered `ownership.md` says:
“The compiler can end a borrow at its last use, not only at the closing brace.”

Original stress check (exit 1):

```text
$ "$GRAIL_COMPILER" check --no-cache --deny-warnings tmp/stress.grl
error[E0008]: borrow conflicts with active access
   --> tmp/stress.grl:197:9
    |
190 |     keys := tree.in_order();
    |                          - `keys` borrows `tree` here
...
197 |         assert(tree.insert(key, f"new{i}").expect("replaced") == f"v{i}");
    |         ^^^^^^
...
207 |     println(f"order={ordering} keys={n} depth={depth} OK");
    |             --------------------------------------------- the borrow is still in use here
    |
    = help: finish using `keys` before you borrow `tree`, or borrow it again afterwards
```

Minimal reproduction, independent of the tree:

```sh
cat > tmp/label.grl <<'GRAIL'
fn main() {
    mut v := []u64[1];
    keys := &v[0];
    n := keys.*;
    v.push(2);
    println(f"keys={n}");
}
GRAIL
"$GRAIL_COMPILER" check --no-cache --deny-warnings tmp/label.grl
```

Output (exit 1):

```text
error[E0008]: mutation conflicts with live borrow
 --> tmp/label.grl:5:5
  |
3 |     keys := &v[0];
  |                 - `keys` borrows `v` here
...
5 |     v.push(2);
  |     ^
6 |     println(f"keys={n}");
  |             ----------- the borrow is still in use here
  |
  = help: finish using `keys` before you modify `v`, or borrow it again afterwards
```

Only `n`, a copied `u64`, is interpolated. Changing just the literal label
passes (exit 0; `ok` from check, `count=1` from program stdout):

```text
$ sed 's/keys={n}/count={n}/' tmp/label.grl > tmp/control.grl
$ "$GRAIL_COMPILER" check --no-cache --deny-warnings tmp/control.grl
ok
$ "$GRAIL_COMPILER" run --no-cache tmp/control.grl
count=1
```

The same one-word change resolved the stress test without changing a borrow
or the tree. These are the check output and program stdout (both exit 0):

```text
$ sed 's/ keys={n}/ count={n}/' tmp/stress.grl > tmp/changed.grl
$ "$GRAIL_COMPILER" check --no-cache --deny-warnings tmp/changed.grl
ok
$ "$GRAIL_COMPILER" run --no-cache tmp/changed.grl
order=0 count=4096 depth=6 OK
order=1 count=4096 depth=5 OK
order=2 count=4096 depth=5 OK
owned text OK
record keys OK
```

The three orders were ascending, descending and permuted. I checked node
occupancy, child counts, equal leaf depth, total size, strict traversal order,
lookups, misses and overwrites. The extra test files were temporary.
````

### `zero_alloc_codec/friction.md`

````markdown
# Zero-allocation packet codec

One friction item.

## doc — Array-to-slice allocation guidance

`_book_rendered/records-and-vectors.md:306–308`, “Fixed-size arrays”:

> Until views are
> pairs in the frame, making a slice from an array allocates its `{pointer, length}` record, so a
> hot path takes `&[N]T`.

This made it unclear whether the required slice signatures could be called
from a `$no_alloc` helper with a stack array. I kept the slice signatures.
`verify` uses `mut buf: [64]u8 = [0; 64];`, passes `&mut buf` to `roundtrip`,
and uses `buf[..0]`, `buf[..1]` and `&mut buf[..1]` directly. The pinned
compiler accepted these uses and reported no reachable heap allocation:

```console
$ "$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
ok
$ "$GRAIL_COMPILER" check --no-cache --report effects:alloc:main::verify main.grl
offending call paths for $no_alloc from main::verify (0 leaves, 0 sites)
  clean (no offending call paths)
$ "$GRAIL_COMPILER" check --no-cache --report effects:alloc:main::main main.grl
offending call paths for $no_alloc from main::main (0 leaves, 0 sites)
  clean (no offending call paths)
$ ./target/main
OK roundtrip=3 errors=4
```

All exited 0. No workaround was needed. The book should distinguish
these accepted array borrows and subslices from cases that need heap storage.
````

### `clib_cli/friction.md`

````markdown
# Grail CLI friction report

**Zero friction items** (doc: 0, limitation: 0, bug: 0, poor-message: 0).
The first implementation passed without a workaround. The documented `&[u8]`
pointer/length pair and `&mut MiniStats` out-parameter matched `clib/mini_crc.h`.
`env::arg_bytes(1)` preserved raw filenames, and `fs::read` with `.context(...)` in
`fn main() -> !()` reported the path and reason on stderr as documented.

## Verification

All four commands exited 0 in the supplied environment:

```sh
"$GRAIL_COMPILER" fmt main.grl
"$GRAIL_COMPILER" fmt --check main.grl
"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
"$GRAIL_COMPILER" build --no-cache main.grl
```

290 success cases matched the exact line, including the newline, with empty stderr.
I checked the fields against byte counts, sums, extrema, Python's `zlib.crc32`,
and a separate FNV-1a loop with 64-bit wrapping. Cases included empty data, all
256 single bytes, binary buffers at read boundaries, non-UTF-8 paths, and a
17,000,000-byte file whose sum exceeds `u32::MAX`.

Seven error cases exited 1 with empty stdout: no argument, missing file,
directory, empty path, permission denied, missing non-UTF-8 path, and a file
used as a directory. Sample runs (first output on stdout; last two on stderr):

```text
$ printf '123456789' > tmp/digits
$ ./target/main tmp/digits
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
$ ./target/main
error: usage: main FILE
$ ./target/main clib
error: cannot read file: clib: is a directory
```
````

## Final disposition

**NOT CLEAN — stop after Trial 22.** Four official passes and twelve independent compiler passes do not override B1 and D1. No Trial 23 workspace, testers or report were initiated by this coordinator.
