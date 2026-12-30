# Grail · Gate 5 newcomer trial 56

**Verdict: CLEAN** · `f61b6891be2839d840a203b68df6754a3693ca66` · native Linux x86-64

| Record | Value |
|---|---|
| Measurement interval (host UTC) | 2026-12-29T23:46:12.020997+00:00 → 2026-12-30T00:05:07.268829+00:00 |
| Coordinator | `01a2c431-707f-7e5b-ad61-236bcf002898` · `/root/phase9-astra-t56` |
| Execution | `archlinux` · Linux 7.3.7-arch1-1 · Python 3.14.10 · GCC 16.2.1 · Bun 1.4.5 · Valgrind 3.25.1 |
| Checkout `H` | `/home/shulgin/grail/.work/gate4-f61b6891b/checkout` |
| Compiler `C` | `$H/.work/native/130184cf6419a0a907ff51f7/grail` |
| Compiler SHA-256 | `036ae3afcb39962125fb14a3b8149a1b374610c599ae97d0887fb1e485aefb08` |
| Trial root `R` | `/home/shulgin/grail/.work/p9-astra-t56` |
| Public sources | `B = $R/_book_rendered` · `D = $H/docs` (eight named files only) |

## Decision

Four newcomers independently delivered the specified programs. All four passed the pinned grader and independent verification without edits to their handoffs. The 12 required quality commands were warning-free. The compiler correctly rejected ten deliberately invalid controls. I found no reproducible Grail defect or control violation. This result is for this pin, documentation set, host and four briefs; it is not a general certification of Grail or full HTTP conformance.

| Task | fmt / check / build exits | Official (exit) | Independent tests | Rejections as expected | Grail findings |
|---|---|---|---:|---:|---:|
| `http_server` | 0 / 0 / 0 | PASS (0) | 6/6 | 3/3 | 0 |
| `generic_btree` | 0 / 0 / 0 | PASS (0) | 4/4 | 1/1 | 0 |
| `zero_alloc_codec` | 0 / 0 / 0 | PASS (0) | 3/3 | 3/3 | 0 |
| `clib_cli` | 0 / 0 / 0 | PASS (0) | 4/4 | 3/3 | 0 |
| **Total** | **12/12 passed** | **4/4** | **17/17 · 4/4 suites** | **10/10** | **0** |

| Verified Grail roots | `doc` | `limitation` | `bug` | `poor-message` | Control violations | Brief failures |
|---|---:|---:|---:|---:|---:|---:|
| Tester or coordinator | 0 | 0 | 0 | 0 | 0 | 0 |

Each real Grail cause would count once, even if worked around or seen by several testers. A single such cause, unmet requirement, failed quality command, grader or independent suite, or breached control would make the trial **NOT CLEAN**. I did not equate lack of tester complaints with a pass. The server's runtime descriptors, host instrumentation limit, and test-author errors are addressed below.

## Pin and staging

The checkout was an input, never a build destination. I used `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, saved raw status bytes, and hashed the executable. `audit/static.py` walks by `lstat` including `.` and ignored entries, without descending through symlinks. The fingerprint is key-sorted JSON of relative path → device, inode, mode, link count, UID, GID, size, mtime_ns, ctime_ns and link target. Read-sensitive atime is deliberately excluded. There was no checkout build, cleanup, source edit or Git write.

| Snapshot | UTC | HEAD / C SHA-256 | Status bytes | Entries | Added / changed / removed | Public / inputs |
|---|---|---|---:|---:|---|---|
| before | 23:46:12 | match / match | 0 | 13,662 | baseline | 35/35 · 6/6 |
| after | 23:50:37 | match / match | 0 | 13,662 | 0 / 0 / 0 | 35/35 · 6/6 |
| close | 00:05:07 | match / match | 0 | 13,662 | 0 / 0 / 0 | 35/35 · 6/6 |

All three `audit/{before,after,close}.lstat.json` files hash to `1ba0fbf5cb994b9b16a2a3d34481d1893973530b5d8338eb1d735f337af18f08`. The corresponding `.json`, `.status`, `.diff.json`, `.public.log` and `.input.log` files are raw evidence. Each scan found 27 rendered Markdown chapters, zero unresolved `{{example:`, `{{source:` or `{{perf:` markers and 35 regular public files. The other eight were `D/reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` in that same directory.

At intake `_book_rendered` existed; several promised directories were instead represented by one literal brace-named directory. I left that entry alone and created the missing directories under `R`. `H/tests/design-completion/newcomer-p5/tasks.json:11–32` supplied only the title and brief for each `tasks/<id>/TASK.md`, rendered as `# TITLE`, blank line, brief and final LF. Before launch each work directory was empty except for the CLI's public header and static archive. The object stayed in the coordinator's temporary directory. The fixture recipe was:

```sh
D0="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$D0/mini_crc.c" -o "$TMPDIR/mini_crc.o"
cp "$D0/mini_crc.h" work/clib_cli/mini_crc.h
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
```

The tester had no implementation or grader in its assigned area. `audit/fixture.sha256` pins the coordinator inputs. `audit/input.sha256` covers all six staged files. `audit/public.sha256` contains all 35 absolute documentation paths. `audit/handoff.sha256` freezes the six work files after the last handoff. No extras, symlinks or `target/` appeared there. All six matched at close.

```text
7dfd20f3ae5edae6dffd8ff433111abee79fe1b38dcb66e2920639fe08f57cf1  audit/input.sha256
6b3ca2dd925e9dcb46ca06aa327ef5dbc521d0d7ac985aa9bdddfc691db03a63  audit/public.sha256
7041f4652b48164c77f8e0c56d21e6d96a4de47ec50f179d565d5974acd117b4  audit/handoff.sha256

# Staged inputs (relative to R)
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
```

## Blindness, execution and model lock

One concurrent `borg.batch` of four fresh direct `spawn_agent` calls used `provider="openai", model="gpt-6.3-astra", effort="max", speed="standard"`. There were no additional testers, helpers, retries, substitutions or reconfigurations. I used blocking `borg.wait_agent` event delivery, not polling. All four children completed before inspection, grading or independent tests. `list_agents()` and `inspect_agent(target=session_id, include_tools=True, limit=500)` matched the launch receipts. No child had a child of its own.

| Direct child | Session ID | Provider / model · effort · speed | Messages | Remote calls | End |
|---|---|---|---:|---:|---|
| `http_server` | `01a2c432-c6a5-7743-995d-f20d3ab179e5` | openai/gpt-6.3-astra · max · standard | 27 | 12 | completed |
| `generic_btree` | `01a2c432-c6b8-7017-9266-eb48cd9f25be` | openai/gpt-6.3-astra · max · standard | 29 | 13 | completed |
| `zero_alloc_codec` | `01a2c432-c6ca-7cf8-9f5f-62a73b6fd634` | openai/gpt-6.3-astra · max · standard | 25 | 11 | completed |
| `clib_cli` | `01a2c432-c6df-7915-85dd-800c3a2d8122` | openai/gpt-6.3-astra · max · standard | 23 | 10 | completed |

`inspect_agent` shortened some tool previews. I therefore matched the 104 message entries against the complete four journal index feeds, retrieved all 46 tool-call bodies, and checked final replies against `final_text`. `audit/spawn.json` preserves the separate blind prompts and launch receipts; `audit/<task>.json` contains the list/inspect metadata and full tool-call arguments. `audit/dispatch.py` parsed the calls without running their commands, compared prefixes with the issued prompt, verified each single `borg.exec(prefix+cmd, host="archlinux")`, and recorded the command texts in `audit/commands.json`. I reviewed command destinations, path expansions, test scripts and reads, not just the agents' attestations.

- **0** unlisted or implementation reads, history lookups, prior-trial accesses, cross-task reads or messages; **0** local shell or file commands, **0** checkout edits. No implementation path mentioned in a document or diagnostic was followed by a tester. Normal compiler-internal dependency resolution is not a tester source read. These are findings from the launch/command records and filesystem comparisons, not a claim of kernel sandbox enforcement.
- The compiler was invoked by absolute path. Every dispatch set `SDL_AUDIODRIVER=dummy`, `GRAIL_HOME="$H"`, `TMPDIR="$R/tmp/<stage>"`, `TMP` and `TEMP` equal to it, `GRAIL_CACHE_DIR="$TMPDIR/cache"` and the required PATH prefix before work. Each tester used its own ID as stage, `cd` to its own work directory, and access only to its own brief, work and temp areas plus the public allowlist. No local builds, tests, file operations or probes. No system `/tmp` specified. Network test traffic was loopback only.
- Tester cached builds used their private caches. Coordinator quality caches were separate per task **and** command; grades and suites used separate task-specific stages. The grader's normal cached `run` targets for tree and codec exist **only in grading copies**. The host's dynamic-loader symbol lookup is separate from the Grail cache; see measurement notes.

## Reproduction and quality receipts

Paths below are relative to `R` unless noted. The shell blocks describe the remote side of `borg.exec(..., host="archlinux")`. Use a fresh stage per operation. The original methods and their argument arrays are in the listed scripts and JSON records. Run tests on a copy of the evidence tree if preserving its hashes; the harnesses write logs. Do not rebuild the checkout or run a compiler from its directory.

```sh
export H=/home/shulgin/grail/.work/gate4-f61b6891b/checkout
export R=/home/shulgin/grail/.work/p9-astra-t56
export C="$H/.work/native/130184cf6419a0a907ff51f7/grail" B="$R/_book_rendered"
export GIT_OPTIONAL_LOCKS=0 GRAIL_HOME="$H" SDL_AUDIODRIVER=dummy PYTHONDONTWRITEBYTECODE=1
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
stage() {
    export TMPDIR="$R/tmp/$1"
    export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
    export DEBUGINFOD_CACHE_PATH="$TMPDIR/debuginfod_client" XDG_CACHE_HOME="$TMPDIR/xdg"
    mkdir -p "$GRAIL_CACHE_DIR"
}
stage replay
cd "$R"
sha256sum -c audit/input.sha256 audit/public.sha256 audit/handoff.sha256 audit/evidence.sha256
```

### Exact submitted files

| `work/<task>/main.grl` | Lines | SHA-256 |
|---|---:|---|
| `http_server` | 112 | `dd446752851b0feba1e67cb0bbb0a4a70d462d7f9ba930eea78512dce06f5f92` |
| `generic_btree` | 183 | `cf8268fa63629590b56dbd5d477acb2889de949f6a46574c28dd042f56c1b9b8` |
| `zero_alloc_codec` | 120 | `08d64c291fff83c95343bb084a2ed05c0cd6f82fdd0ace3269c69ec5a54c3534` |
| `clib_cli` | 32 | `75961b7b9c8b55703e97242fdf64740cea967b08a670d3121f21c6438672da9c` |

`verify/quality.py` ran the following in each original `work/$t`, using distinct `quality-$t-{fmt,check,build}` stage names. It watched the work and initially empty cache directories with Linux inotify (write/metadata/create/remove/move events) and checked for `target/` and cache contents after each command.

```sh
"$C" fmt --check main.grl
"$C" check --no-cache --deny-warnings main.grl
"$C" build --no-cache --deny-warnings main.grl -o "$R/verify/$t/submitted"
```

Every `fmt` was silent; every `check` returned `ok` plus LF. The only build stderr was link/finish progress, one unit each; build stdout was empty. Warnings **0**, observed work/cache mutation events **0**, cache entries **0**, stray work targets **0** across all 12 commands. See `audit/quality.log` and `verify/<task>/quality.json` for raw streams, exact argv, cwd, tmp, exit and event lists.

### Official grader

I copied the handed-off directories to `grading/<task>` and passed `--compiler` explicitly to avoid any compiler bootstrap. `grading/official.py` used the following from `R` with stage `grader-$t`:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C"
```

Grader SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. All stderr streams were empty. Each graded source still equaled the corresponding handoff. The grader rebuilt the CLI fixture only in its copy; the archive hash was identical. Recorded stdout (`grading/results.json`, SHA-256 `18d570b467761eb7ad54047162fa06bb967a5c8ba91e70b676e07ff0cd3a221a`):

```text
PASS [http_server]: port=39539, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

### Independent suites

I wrote separate Python `unittest` cases after the blind phase. These do not import the grader or use a tester harness. They exercise the exact uncached binaries, not a purported equivalent. Additional test programs retain the relevant definitions and supply a different `main` or deliberately mutate a contract **in `verify` only**. Native release copies use `--release --no-cache --deny-warnings --contracts=check`; for pure submissions I also ran `"$C" run --check --no-cache "$R/work/$t/main.grl"` (D/reference.md:1614–1619). `verify/base.py` holds the process, diagnostic and instrumentation checks. The saved suite logs have exact test names, identities, outputs, timing and return status; `commands.jsonl` captures subprocess arguments and results alongside generated sources and diagnostic files.

```sh
for t in http_server generic_btree zero_alloc_codec clib_cli; do
    stage "suite-$t"
    (cd "$R/verify" && python3 -B "test_$t.py" -v)
done
```

| `verify/<task>` | Suite exit | Tests | Final Valgrind runs (Memcheck subset) | SHA-256 of `suite.log` |
|---|---:|---:|---:|---|
| `http_server` | 0 | 6 | 3 (0) | `afcca250b335194ffb26fc20b0e7d7360ace25a5bda992448c0c158109cd2a26` |
| `generic_btree` | 0 | 4 | 4 (3) | `1aafa6ea482f478209ead3c239d22511667af54d4fe56bd2a709a496635752ed` |
| `zero_alloc_codec` | 0 | 3 | 4 (2) | `c4be29212059d371e293a710bdbfd9fae29747d74148151d00b0d21d8c7c5197` |
| `clib_cli` | 0 | 4 | 7 (7) | `8c9d7ef9f32881a194f9ab2d0387c68671561e0d62c9bc8be7821a72bd88fcc7` |

#### HTTP · `tasks/http_server/TASK.md:3–10`

- **Bind and announce.** `main.grl:101–112` parses the IPv4 loopback literal, binds port 0 and prints the assigned port before accepting. A child process with piped stdout must emit exactly `LISTEN <decimal>\n` before the first client, inside the host ephemeral range. All connections go to `127.0.0.1`. Termination requires exit 0 with no further stdout or stderr. `verify/test_http_server.py:5–49,72–86` reads to EOF, splits CRLF framing, checks the exact HTTP/1.1 status and body, single byte-accurate Content-Length, Connection: close, and absence of conflicting transfer framing.
- **Routing and boundaries.** `main.grl:23–71,73–99` recognizes `GET /health` → `200 OK` / `ok`, `GET /echo/<msg>` → `200 OK` / suffix, `POST /shutdown` → `200 OK` / `bye`; nine other method/path cases returned `404 Not Found` / `not found`. Native and release runs cover empty/nested/percent/UTF-8 suffixes, query separation, header lengths 4,095–4,098 and 65,535–65,536, split request line and terminator, split bodies and mixed-case length. A 131,328-byte shutdown body was withheld by 17 bytes; no premature reply, health still worked, then `bye` and clean exit.
- **Actual concurrency and drain.** `main.grl:88–91,105–111`; harness `:50–68,87–108`. Two independent runs (submitted, then release with `GRAIL_WORKERS=1 GRAIL_REACTOR=epoll`) held 12 accepted partial requests, half waiting on body and half on headers. In each, 24 client workers completed 480 distinct echoed requests; the process then held exactly 13 sockets including the listener. After `bye`, a new connection was refused while the server remained alive. All 12 pending responses completed in reverse release order, each through EOF. Six already accepted shutdown clients also received `bye` in a separate run. Another run survived 96 partial/abandoned clients and delivered EOF to an idle client at 3.000 s.
- **Linear resources.** `defer stream.close()` at :74 covers early returns; `listener.close()` at :111 follows the scope's drain. Removal of either is caught, as is an ignored shutdown result without `.ignore()`. The runtime measurement below independently distinguishes the listener/streams from scheduler handles.

#### B-tree · `tasks/generic_btree/TASK.md:3–9`

- `main.grl:4–49,51–93,95–124` implements degree 2 / order 4 with owned recursive child vectors. `locate` uses natural `<`, `==` and reverse `<`, not manual interface calls; splitting promotes the lower median of four entries. I checked the `new`, borrowed `len` and `get`, owned-replacement `insert` and callback-based `in_order` signatures and behavior. `:126–183` executes `(i * 37 + 13) % 50` over `0..50`; checks five previous values at keys 0,10,20,30,40; all lookups plus a miss and strict traversal; then 10 out-of-order string keys, all lookups and sorted pairs. Exact output: `OK u64=50 str=10 sorted=true` plus LF. Status 0; empty stderr.
- `verify/test_generic_btree.py:1–115` reuses the tree definitions with a structural oracle. Four 8,192-key runs (forward, reverse, modular permutation and alternating ends) exercise empty-tree misses/empty traversal, length after each insertion, recursive separator bounds, 1–3 keys, child count, equal leaf depth and total occupancy at growth checkpoints. It rechecks shape and height after replacing all 32,768 owned values, checking prior and current values, intervening misses, length and every ordered pair. Also checked zero and `u64::MAX`, NaN order ties and signed zeros.
- An independent Python-sorted, seeded shuffle of 256 string keys includes empty, prefix, embedded NUL, long and Unicode keys. All lookups, overwrites, length and ordered keys/values passed; the numeric and word drivers both passed dev/release and Memcheck. The borrow checker rejected storing through `insert` while a returned `get` view remained live.

#### Codec · `tasks/zero_alloc_codec/TASK.md:3–7`

- `main.grl:1–25` supplies the exact typed discriminants, payload and typed error shapes. `:27–85` has the requested borrowed `$no_alloc` signatures, checked `Kind::from_u8`, capacity and width guards, and big-endian fields. `:87–120` uses a single `[64]u8` stack array under `$no_alloc`, checks each wire literal, byte count and decoded equality; checks empty → TooShort, 99 → BadKind(99), two-byte Data → TooShort and tiny output → BufferFull. Exact output: `OK roundtrip=3 errors=4` plus LF. Status 0; empty stderr.
- `verify/test_zero_alloc_codec.py:4–55` constructs independent `bytes([kind]) + struct.pack(...)` frames (`>I`, `>IHB`, `>I?`) from 32 tuples covering extremes, mixed bytes, 28 seeded random tuples and both flags. The `vectors.grl` driver verifies **96** wire vectors, all 608 truncated prefixes and all 608 insufficient output lengths, no partial write, offset canaries and 288 exact or padded encodes. Every invalid discriminant (253) is checked both alone and with padding, including exact returned payload. The driver also checks an empty slice and the chosen noncanonical-boolean policy. Both builds pass strict refinements.
- `"$C" check --no-cache --deny-warnings --contracts=check --strict-refinements --report effects:main::<name> "$R/work/zero_alloc_codec/main.grl"` yields the summaries below. A strengthened copy adding `$no_panic` to both functions also builds and runs. An assertion path may panic in the test helper; that is not allocation. The independent dynamic control is below.

```text
main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via roundtrip promises no_alloc
main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via rt_print_seq block-via rt_print_seq promises no_alloc
```

#### Checksum CLI · `tasks/clib_cli/TASK.md:3–7`

- `main.grl:4–15` mirrors `mini_crc.h:7–20`; `:17–32` reads raw argument 1 and raw bytes, passes a live slice with distinct writable storage to `mini_stats`, checks the status and calls `mini_fnv1a64`. It uses the returned CRC. `verify/test_clib_cli.py:4–46` compares C `sizeof`, `_Alignof` and `offsetof` with Grail `size_of`, `align_of` and `offset_of`: **24, 8, offsets 0/8/16/20/21/22** for bytes, byte_sum, crc32, min_byte, max_byte and pad. A C driver checks null-output `-1`, padding and CRC; a Grail driver calls all three functions directly against the supplied archive. The native slice ABI is pointer then `size_t`, followed for stats by the output pointer.
- I compared exact bytes including the final LF, empty stderr and exit 0 to a Python oracle using integer sum/extrema, `zlib.crc32` and an independent 64-bit FNV-1a loop. Each mode passed 18 cases including empty, `123456789`, every octet, high/NUL bytes, 4 KiB/64 KiB boundaries, a seeded MiB-scale input and 17 MiB of `0xff` (sum 4,545,576,960). A filename containing spaces and raw `0xff` worked; an extra argument did not override the first. Empty input yielded `bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037`.
- `:23–31,47–53` checks seven errors in both modes: missing argument, missing file, empty name, directory, missing raw-byte path, real chmod-000 permission denial as UID 1000 and overlong filename. Each returned 1, empty stdout and a clear usage/read error, never a signal. A separate local test double substituted only the library name in a copy; a foreign `-9` also produced a clean contextual error. This was not the archive used for the successful file or ABI tests.

## Safety, effects and measurement limits

### Memory and handle accounting

The final suites made **18 Valgrind runs** with `--vgdb=no`. Twelve Memcheck runs on the static executables (3 tree, 2 codec, 7 CLI) used `--track-fds=yes --leak-check=full --errors-for-leak-kinds=definite,indirect --error-exitcode=97`. They reported zero memory errors, zero bytes in use on the tracked heap and no extra descriptors, including CLI error returns. `verify/base.py:21–33` and each task's `.vg`, `.calls` and command log contain the measurements.

**What zero means.** The static Grail allocator is not ordinary intercepted malloc: even the allocating tree reports zero malloc-family allocations. Thus Memcheck alone would not demonstrate `$no_alloc`. Valgrind Callgrind on the submitted tree recorded `rt_alloc_take`, `rt_alloc_unzeroed`, `rt_grow_raw`, `rt_grow_seq_raw` and `rt_free` among others. This positive control distinguishes allocation from allocator synchronization. On the submitted codec, both `f_4_main_encode` and `f_4_main_decode` actually executed. Neither that trace nor the independent vector driver trace contained an `rt_alloc`, `rt_grow`, `rt_realloc` or `rt_free` operation or underscore-suffixed variant. The static effect report, negative allocation control, checking interpreter and traces agree. See D/reference.md:1155–1176 and B/cleanup-and-boundaries.md:186–189 for the distinction between reachability, live allocations and allocator-retained pages.

**HTTP measurement.** The system's dynamic loader lacked the mandatory Memcheck `memcmp` redirection symbol (`verify/http_server/pilot-epoll.vg`). This was a tool startup failure, before the Grail entry point, **not** a successful HTTP Memcheck run. The installed host symbol service did not supply the matching debug file. Its default debug client showed a zero-byte negative-cache entry under the user's home cache, not the Grail cache; the explicit retry used `DEBUGINFOD_CACHE_PATH` inside the trial temp tree. No symbols or software were installed. Subsequent server instrumentation disabled debuginfod. No Grail cache was redirected into the pin or the home cache.

Instead I ran the exact server under `valgrind --vgdb=no --enable-debuginfod=no --track-fds=yes` with `--tool=none`, `--tool=callgrind` and `--tool=massif --pages-as-heap=yes`. Each served routes and drained three accepted requests after refusal of new ones. Callgrind recorded allocation, free and `rt_leak_exit` (see `server.calls`); Massif sampled a peak 231,968,768 **mapped** bytes, not a live-object count. These cover allocation paths, page behavior, native exit checks and descriptors, not full Memcheck invalid-access detection on the dynamic binary.

**Why five descriptors were not five leaks.** An initial assertion expecting only three inherited descriptors after a blocking green-task read was too strong. A short immediate-response pilot showed three. The first longer trace showed five, three inherited. `verify/http_server/fds.py` repeated five waves of four parked streams and fourteen intervening health requests each. `/proc/<own-child>/fd`, `fd-mapping.log` and `fd-trace.log` tied fd 7 to `epoll_create1`, fd 8 to `eventfd2`, and fd 3 to the listener in that run. Each wave returned to exactly the listener and that same pair; `close(3)` succeeded before normal exit. These are process-wide readiness/wakeup resources documented at B/standard-library.md:134–141 and D/ffi.md:752–754, not leaked linear streams or listeners. The final assertion requires exactly the active eventpoll/eventfd pair, identified during drain, and no other non-inherited descriptors. The three instrumented pairs were 5/6, 7/8 and 6/7. No accumulation, lost socket or abort was observed. Both the initial failure and corrected measurements are retained (`first-suite.log`, `initial-none.vg`, `suite.log`).

### Negative controls

Each test changed one relevant condition in a verification copy, not a handoff. Reproduce from `R` with `stage negative`, then `"$C" check --no-cache "$R/verify/<task>/<name>.grl"` (insert `--strict-refinements` for `bounds`). All ten returned **1**; see the full emitted diagnostics appended below and the sibling `.diag` files. References to an implementation file are compiler text, not instructions to read it.

| Task / probe and emitted location | Control and verdict |
|---|---|
| `http_server/stream:76:9`, `listener:111:5` | Remove deferred stream closure / final listener closure. Both E6202, naming the unconsumed owner and exit. B/standard-library.md:311–318; D/reference.md:885–905. |
| `http_server/shutdown:90:9` | Drop the result without explicitly handling it. E6200 gives failure type and handling alternatives. B/standard-library.md:114–118. |
| `generic_btree/held:127:2` | Mutate tree before last use of a borrowed result. E0008 shows initial borrow, conflict and later use. B/ownership.md:233–246. |
| `zero_alloc_codec/allocate:104:21` | Replace stack array with a vector. E6221 names the allocation chain and suggests a fixed array. D/reference.md:1176. |
| `zero_alloc_codec/bounds:70:42` | Weaken Ping length to four bytes for a four-byte field at offset one. Strict proof fails at `load_u32_be`, with required width, offset predicate and known length facts. B/bytes-and-text.md:249–262. |
| `zero_alloc_codec/musthandle:119:5` | Discard a `CodecErr!Packet`. E6200 identifies the unchecked failure. B/enums-and-errors.md:271–277. |
| `clib_cli/unc:15:78` | Remove `$c`. Diagnostic explicitly names allowed foreign out-parameter types. D/ffi.md:500–508. |
| `clib_cli/unsafe:28:12` | Remove the foreign call's unsafe block. E0020 points to the exact call. D/ffi.md:11–35. |
| `clib_cli/uninit:23:22` | Read storage before C has filled it. E0006 links declaration, read and remedy. D/ffi.md:509–515. |

These diagnostics exposed the relevant rule and call site. The comparatively long strict proof message still specifies the missing inequality and facts. Neither an expected rejection nor the lack of a numeric code on two otherwise specific errors is a verified poor message.

## Friction ledger

No tester nominated a positive Grail category. I still replayed the questions as hypotheses, using the pin and only the 35 public files for language claims. `stage repro; python3 verify/reproduce.py` rechecks every original, cross-references the manifest, reparses the recorded command strings and independently regenerates the pre-format tree. See `verify/repro.log`, `verify/repro/crosswalk.txt` and `verify/repro/search.txt`. Run the indicated independent suite above for behavioral evidence. The following entries are **`none`**, with the basis for each decision. File numbers refer to the unchanged `work/<task>/main.grl` unless otherwise identified.

| ID | Question or disclosure | Independent resolution |
|---|---|---|
| H1 | `socket`, `net` or authority? | B/standard-library.md:77–101 distinguishes them. :102–106 successfully bind loopback port 0 and accept. No adapter needed. |
| H2 | Wake accept without cancelling other tasks | B/concurrency.md:463–488 and D/reference.md:1428–1435 document exactly the shared listener arrangement. :90,105–111 and the post-`bye` partial requests verify the distinction. |
| H3 | Flush a pipe | B/host-io.md:26; D/reference.md:107. :104 is visible before a client connects. No explicit flush needed. |
| H4 | Move/borrow and close linear handles | B/concurrency.md:524–530, B/standard-library.md:311–318 and D/reference.md:885–905. :73–74,105–111 pass; both closure-removal controls fail as required. |
| H5 | Raw byte splitting, length and parsing | B/bytes-and-text.md:138–155; D/reference.md:205–225. :23–32,45–56,64–70,78–96 and multibyte echo verify byte counts, not character counts. |
| H6 | Idle peer holding the drain open | B/concurrency.md:**520–522** (the handoff's 517–519 is slightly early); B/standard-library.md:247–268. :9–21 spends a single elapsed-time budget, verified by the idle test. Citation offset is in the handoff, not a missing public instruction. |
| T1 | Generic comparisons and recursive owners | B/generics.md:239–248, B/records-and-vectors.md:44–72 and D/reference.md:784–785 support :12–35,52–79, including equality vs order ties. Numeric, floating and string checks pass. |
| T2 | Replacement, returned reference, recursive callback | B/ownership.md:215–218,233–246; B/closures.md:232. :39–44,68,82–91,104–123 work unchanged. The live-borrow control rejects the invalid mutation. |
| T3 | Initial formatting expanded the string list | Reconstructed writing calls 8–9 in `audit/generic_btree.json`, ran `"$C" fmt verify/repro/tree.grl`; it printed `formatted verify/repro/tree.grl`. Result byte-identical to handoff, including :156–167. Normal formatting; repeat check silent. |
| Z1 | Stack versus vector repeat | B/cheatsheet.md:148; B/records-and-vectors.md:229–235,282–285; D/reference.md:163–176. :104 is stack storage. Allocation-control E6221 and traces distinguish the heap form. |
| Z2 | Matching `&Packet` | B/enums-and-errors.md:219–227,473–483 and D/reference.md:262–279. Concrete scalars copy as values at :28–54. Encoded high-bit integers and both bools matched independent bytes. |
| Z3 | Reborrow mutable slices | B/views.md:124–162 and B/records-and-vectors.md:301–307. :87–94 reuses the buffer after the call. Offset and canary tests pass. |
| Z4 | Big-endian preconditions | B/bytes-and-text.md:249–262; D/reference.md:190–203. :30–54,60–83 guard widths. Strict acceptance, failed weakened guard and all truncations agree. Inferred-vs-declared effect lines are informational. |
| Z5 | Typed errors, Eq, nonallocating assertions | B/enums-and-errors.md:219,271–277; D/reference.md:263–266,784,1176. :7–19,87–115 and the independent packet/error comparisons preserve values and payloads under `$no_alloc`. |
| Z6 | Remaining wire policy | The brief specifies fields and endian order, not additional data bytes, trailing-byte rejection or rejection of noncanonical true. :21–25,67–83 and the padded/boolean probes agree with the declared choice. |
| C1 | CLI arguments, error reporting and foreign layout | B/host-io.md:20–29,65–70,119–138; B/ffi.md:33–57,397–418; D/reference.md:1018–1026,1688–1698; D/ffi.md:24–26,43–56,500–515. :4–31 directly implement the contracts and match the C oracle and native status tests. |

### Non-Grail mistakes and reproduction

| Source | Evidence and adjudication | Primary |
|---|---|---|
| HTTP command 4, tree command 5, codec command 4 | In `audit/<task>.json`, ordinary rather than raw Python strings contained `\(`, `\.` and `\$`, respectively. Reparse with `python3 verify/reproduce.py` under the environment above. The warnings reproduce at Python lines 1, 1 and 4 **without invoking Grail**. In the first string `\1` became U+0001, and in the latter searches some `\b` became U+0008. These can change display or matching; the substantive public passages were checked independently. | `none` |
| CLI command 9 | `stage repro; /bin/sh verify/repro/printf.sh` reproduces `printf: missing hex digit for \x` at line 3 with `printf -v byte '\x%02x' "$i"`. Hex formatting first, then `%b`, yields exactly Python `bytes(range(256))`. The submitted binary matches the expected line (CRC 688229491, FNV 4774620800949106213). The warning is from shell `printf`, not the language. | `none` |
| Coordinator | My initial string driver used `absent: string := "missing";` at `verify/generic_btree/harness-typo.grl:141:20`. `"$C" check --no-cache verify/generic_btree/harness-typo.grl` diagnoses the removed typed `:=` and gives the correct `=` spelling, consistent with D/reference.md:372–373. Changed only the driver. My own non-raw search escape likewise produced a Python warning. The initial overly broad HTTP fd expectation was corrected only after mapping the descriptors; no submission or task requirement was relaxed. Host loader symbols and staging-directory setup are environment issues, not language evidence. | `none` |

### Submission-only observations (non-Grail)

- The server handles a single close-delimited connection lifecycle, applies a 64 KiB header cap and three-second read/write budgets, splits queries from raw paths and uses `Content-Length` to drain request bodies. It does not implement a general HTTP stack, including chunked request decoding, or promise responses to malformed/incomplete requests. No additional unasked protocol behavior is credited or treated as a Grail failure. The stated route bodies, lengths, close policy and drain were tested directly.
- Tree degree is fixed; no deletion, persistence or configurable order was requested. The codec treats `Data.len` as a field, accepts a complete prefix and maps nonzero Ack flags to true. The CLI uses whole-file input and ignores arguments after the first path. None contradicts its `TASK.md`. No in-brief omission was observed.

## Evidence index

`audit/evidence.sha256` pins 131 evidence files (SHA-256 of manifest `120ff83278659f7c4ae5c535b5a676e33376892552c0886f0ad9fa35481056fc`). `audit/receipts.py` cross-checks the four launch/list/inspect records, required clean checks, grade results, negative-control counts and test returns. The test scripts and inputs, not prose alone, define the exercised cases. The following diagnostic and handoff appendices are local trial evidence. No statement by a tester supersedes the coordinator's measurements.

### Appendix A · Exact independent negative diagnostics

**`verify/http_server/listener.diag`**

```text
error[E6202]: linear value must be consumed
   --> /home/shulgin/grail/.work/p9-astra-t56/verify/http_server/listener.grl:111:5
    |
103 |     listener := socket::bind(&addr, 0, false).context("bind loopback listener")?;
    |     -------- `listener` is not consumed on this exit
...
111 |     ()
    |     ^
    |
    = help: binding `listener` of type `socket::Listener` holds a linear value: pass it on, return it, consume it with a function that takes it apart, or clean it up on every exit with `defer`
```

**`verify/http_server/shutdown.diag`**

```text
error[E6200]: result must be handled
  --> /home/shulgin/grail/.work/p9-astra-t56/verify/http_server/shutdown.grl:90:9
   |
90 |         listener.shutdown();
   |         ^^^^^^^^
   |
   = help: `io::Error!()` holds a failure: propagate it with `?`, `match` it, give a fallback with `??`, `expect` it, or discard it with `.ignore()`
```

**`verify/http_server/stream.diag`**

```text
error[E6202]: linear value must be consumed
  --> /home/shulgin/grail/.work/p9-astra-t56/verify/http_server/stream.grl:76:9
   |
73 | fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
   |               ------ `stream` is not consumed on this exit
...
76 |         return;
   |         ^^^^^^
   |
   = help: binding `stream` of type `socket::Stream` holds a linear value: pass it on, return it, consume it with a function that takes it apart, or clean it up on every exit with `defer`
```

**`verify/generic_btree/held.diag`**

```text
error[E0008]: borrow conflicts with active access
   --> /home/shulgin/grail/.work/p9-astra-t56/verify/generic_btree/held.grl:127:2
    |
126 | fn main() { mut tree := BTree<u64, string>::new(); k := 1u64; assert(tree.insert(k, "a").is_none()); old := tree.get(&k).expect("value");
    |                                                                                                                      - `old` borrows `tree` here
127 |  assert(tree.insert(k,"b").is_some());
    |  ^^^^^^
128 |  println(old); }
    |          --- the borrow is still in use here
    |
    = help: finish using `old` before you borrow `tree`, or borrow it again afterwards
```

**`verify/zero_alloc_codec/allocate.diag`**

```text
error[E6221]: `$no_alloc` function `verify` performs a heap allocation: it calls verify -> rt_new -> rt_alloc_unzeroed
 = this `[]T` vector literal allocates on the heap; in `$no_alloc` code use a fixed stack array (`x: [N]T = [..]`), a byte literal (`b"..."`), or a module-level `static`
   --> /home/shulgin/grail/.work/p9-astra-t56/verify/zero_alloc_codec/allocate.grl:104:21
    |
104 |     mut buf := []u8[0; 64];
    |                     ^
```

**`verify/zero_alloc_codec/bounds.diag`**

```text
error: cannot prove the refinement `(4 <= self.len()) && (at <= self.len() - 4)`
 = required by load_u32_be at lib/bytes.grl:158:9
 = the facts at the call do not settle it
 = the facts in scope were:
   0 < buf.len
   raw <= 255
   4 <= buf.len
 = goal packet for `(4 <= self.len()) && (at <= self.len() - 4)`: copy names from the facts in scope, never guess one; never weaken the contract to pass.
   next: check the caller's branch or arguments first (the facts in scope may contradict the goal); otherwise prove the goal from the known facts (assert a known fact, or strengthen a requires) - never weaken the contract to silence a failed proof.
  --> /home/shulgin/grail/.work/p9-astra-t56/verify/zero_alloc_codec/bounds.grl:70:42
   |
70 |             Packet::Ping(buf.load_u32_be(1))
   |                                          ^
```

**`verify/zero_alloc_codec/musthandle.diag`**

```text
error[E6200]: result must be handled
   --> /home/shulgin/grail/.work/p9-astra-t56/verify/zero_alloc_codec/musthandle.grl:119:5
    |
119 |     decode(b"");
    |     ^^^^^^
    |
    = help: `CodecErr!Packet` holds a failure: propagate it with `?`, `match` it, give a fallback with `??`, `expect` it, or discard it with `.ignore()`
```

**`verify/clib_cli/unc.diag`**

```text
error: an extern C out-parameter must be &mut a handle, CPtr, CMutPtr or `$c struct`
  --> /home/shulgin/grail/.work/p9-astra-t56/verify/clib_cli/unc.grl:15:78
   |
15 | extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;
   |                                                                              ^
```

**`verify/clib_cli/uninit.diag`**

```text
error[E0006]: use of moved, borrowed or partially initialized value: `stats` holds no value yet
  --> /home/shulgin/grail/.work/p9-astra-t56/verify/clib_cli/uninit.grl:23:22
   |
21 |     mut stats: MiniStats;
   |         ----- `stats` is declared here without an initial value
...
23 |     println(f"{stats.bytes}");
   |                      ^^^^^
   |
   = help: write it (`stats = ...`) before reading it
```

**`verify/clib_cli/unsafe.diag`**

```text
error[E0020]: extern C call requires an unsafe block
  --> /home/shulgin/grail/.work/p9-astra-t56/verify/clib_cli/unsafe.grl:28:12
   |
28 |     fnv := mini_fnv1a64(&data);
   |            ^^^^^^^^^^^^
   |
   = help: if every call is sound whatever its arguments are, declare it `$safe extern "C" fn`
```

### Appendix B · Verbatim tester handoffs

The four blocks below are the unedited final assistant texts, not shortened tool previews or team-message envelopes. The SHA-256 values refer to the exact UTF-8 bytes between the block delimiters, excluding the framing newline. Task labels and fences are editorial.

#### `http_server` · `01a2c432-c6a5-7743-995d-f20d3ab179e5`

SHA-256: `6eb7803e91d872f1308504d7d012fe0c48b1bfdd0adf73c54979ba1ee58e72d0`

````markdown
## Delivered — all checks passed

The standalone Grail server is in:

`/home/shulgin/grail/.work/p9-astra-t56/work/http_server/main.grl`

The work directory contains **only `main.grl`** (112 lines, 3,686 bytes). The executable, test harness, compiler cache and generated build artifacts are confined to the designated temporary directory.

### Implementation

- Binds `127.0.0.1:0` and announces the assigned port through unbuffered `println`.
- Spawns a structured green task for each accepted stream.
- Parses fragmented request headers and consumes declared request bodies.
- Constructs HTTP/1.1 responses with byte-accurate `Content-Length` and `Connection: close`.
- Uses `listener.shutdown()` to stop accepting connections without cancelling existing handlers.
- Closes each stream through `defer`, and closes the listener after the task scope drains.

### Verification results

| Check | Result |
|---|---|
| Formatting | PASS |
| Uncached check, warnings denied | PASS |
| Uncached native build, warnings denied | PASS |
| Startup announcement through a pipe | PASS |
| Health, echo, shutdown and 404 routes | PASS |
| Wrong HTTP methods and near-matching paths | PASS |
| Empty, Unicode, nested-path and 32 KiB echoes | PASS |
| Fragmented request line and header terminator | PASS |
| Fragmented request bodies | PASS |
| 256 requests across 16 concurrent clients, with eight additional incomplete requests | PASS |
| Refusing new connections during shutdown | PASS |
| Completing eight in-flight requests after `bye` | PASS |
| Early EOF and 120 disconnected readers | PASS |
| Delayed 50,000-byte shutdown request body | PASS |
| Four concurrent, already-accepted shutdown requests | PASS |
| Idle-client shutdown deadline | PASS — 3.001 seconds |
| Clean process termination | PASS — exit 0, no unexpected stdout or stderr |

The harness checks the exact status line, content length, connection header, response body and EOF, not merely whether a connection succeeds.

### Exact commands

All commands below used the supplied shell prefix verbatim, dispatched to `archlinux` through `borg.exec(prefix+cmd, host="archlinux")`.

Initial formatting, checking and building:

```sh
"$C" fmt main.grl
"$C" check main.grl --deny-warnings
"$C" fmt --check main.grl
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
```

Final independent verification:

```sh
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/server"
python3 -I -B -S "$TMPDIR/test_server.py" "$TMPDIR/server"
ls -la "$W"
```

The scratch test harness remains at `$TMPDIR/test_server.py` for reproduction. It starts and terminates its own server processes.

Final compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t56/tmp/http_server/server
    Finished /home/shulgin/grail/.work/p9-astra-t56/tmp/http_server/server in 1.48s (1 compiled)
```

`fmt --check` was silent and successful. All commands returned status 0.

Final functional test output:

```text
stdout: b'LISTEN 38421\n'
status, headers, byte lengths, EOF, routes and method checks passed
split request-line, split CRLF delimiter, split body passed
256 independent responses with 16 clients and 8 incomplete requests
bye, refused next connect, finished all 8 in-flight responses
exit: 0 no extra output
stdout: b'LISTEN 46275\n'
early EOF and disconnected readers survived
delayed 50,000-byte POST shutdown passed
exit: 0 no extra output
stdout: b'LISTEN 38817\n'
concurrent shutdown requests passed
exit: 0 no extra output
stdout: b'LISTEN 46841\n'
idle stream reached EOF after 3.001s
exit: 0 no extra output
```

## Newcomer friction and diagnostics

**No Grail compiler errors, warnings, runtime failures, suspected compiler bugs, missing documentation, or compiler workarounds were encountered.** The first complete source version checked, built and passed its functional tests.

The following are all the points I needed to resolve.

| Primary category | Point | Resolution |
|---|---|---|
| none | Selecting the correct networking API among `socket`, `net` and authority-based networking. | `$B/standard-library.md:77–118` explicitly recommends `socket` and documents the required APIs. |
| none | Determining how to interrupt a blocking accept without cancelling in-flight requests. | `$B/concurrency.md:463–488` provides the direct shared-listener pattern. `$H/docs/reference.md:1429–1435` confirms the cancellation distinction. I used the direct shutdown mechanism, not polling. |
| none | Determining whether stdout needs an explicit flush. | `$B/host-io.md:26` and `$H/docs/reference.md:107` confirm unbuffered output. The startup pipe test verified it. |
| none | Determining the correct ownership and capture arrangement for linear streams. | `$B/concurrency.md:521–539`, `$B/standard-library.md:166–190` and `$H/docs/reference.md:885–905` document moving the stream, borrowing the listener and deferring closure. |
| none | Handling raw request bytes without accidentally interpreting them as text or computing character lengths. | `$B/bytes-and-text.md`, particularly “Working with text,” and `$H/docs/reference.md:205–225` document byte slices, `split_once`, `strip_prefix`, `find` and parsing. |
| none | Avoiding an indefinitely stalled shutdown when a client leaves a request incomplete. | `$B/concurrency.md:517–519` recommends bounded handler reads. `$B/standard-library.md:247–268` documents the monotonic timer. I implemented a total request budget rather than resetting the timeout on each read. |

**One ordinary tooling mistake — category: none.** During a documentation search I initially assembled a shell command using a non-raw Python string containing regex escapes. The runtime warned:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The same quoting mistake caused the `sed` replacement backreference `\1` to become a control character in that search's displayed filenames. I repeated the relevant search using a raw command string. This affected only presentation of the documentation-search results, not any file or Grail compilation. No Grail diagnostic was involved.

**Category totals for Grail issues:** doc: none; limitation: none encountered; bug: none suspected; poor-message: none.

## Known scope boundaries

These are implementation choices, not observed Grail deficiencies:

- One HTTP/1.1 request per connection, as required by the close policy.
- Maximum request header size of 64 KiB, with a three-second total request deadline and three-second response-write deadline.
- Echo returns the raw path suffix without percent-decoding; query parameters are excluded from routing.
- Handles `Content-Length` request bodies, not chunked transfer encoding or a full general-purpose HTTP specification.
- Malformed or incomplete requests may be closed without a response. Valid unmatched routes receive the required 404.
- Listener accept errors terminate the accept loop, following the documented direct-shutdown example.
- Linear cleanup was verified through Grail's checker, source ownership structure and connection-lifecycle tests. I did not perform external descriptor or heap instrumentation.

## Isolation attestation

All project commands, reads, searches, writes, builds, probes and tests were executed remotely on `archlinux` with the exact required prefix. The runtime was used only to assemble and dispatch those calls and display their results.

I used only the supplied task, permitted rendered documentation and reference/style documentation, the designated compiler, and my own work and temporary directories. I did not inspect compiler implementations, other tasks, history or unlisted project files; contact helpers; access the web; modify staged inputs or the checkout; use system `/tmp`; play audio; or make repository, changelog, commit or shared-task changes. All network tests used loopback.

**Handoff complete. No further edits.**
````

#### `generic_btree` · `01a2c432-c6b8-7017-9266-eb48cd9f25be`

SHA-256: `32fb871b4fb9caf255aba7538923fbef96b6565bc8f333f5ca00e86afac88156`

````markdown
## Completed — all checks passed

Delivered **`/home/shulgin/grail/.work/p9-astra-t56/work/generic_btree/main.grl`**.

The work directory contains only `main.grl` (183 lines, 4,969 bytes). No generated artifacts are present there.

### Implementation

- An original generic `BTree<K: order::Ord, V>` implemented as a minimum-degree-2 B-tree (order 4), using recursively owned child nodes.
- Implements `new`, `len`, `insert`, `get`, and `in_order`.
- Uses natural `<` and `==` comparisons on generic keys, without manual comparison-interface calls.
- Splits overflowing nodes bottom-up, including root growth. Replacements return the previous owned value without increasing the count.
- Traversal uses a borrowing `FnMut(&K, &V)` callback. Neither keys nor values require additional `Copy` or `Clone` bounds.
- Both requested instantiations and their assertions are in `main()`.

### Verification results

| Check | Result |
|---|---|
| Formatting | PASS |
| Uncached check, warnings denied | PASS |
| Uncached native build, warnings denied | PASS |
| 50 numeric keys in prescribed permutation | PASS |
| Five overwrites and old-value checks | PASS |
| All numeric lookups and exact ascending traversal | PASS |
| Ten out-of-order string keys, lookups and sorted traversal | PASS |
| Byte-for-byte stdout comparison | PASS |
| Runtime stderr | Empty |
| Exit status | 0 |

Exact stdout, including a terminating newline:

```text
OK u64=50 str=10 sorted=true
```

### Exact verification commands

Every command was dispatched using `borg.exec(prefix+cmd, host="archlinux")` with the supplied prefix unchanged.

Initial check and formatting/build cycle:

```bash
"$C" check main.grl --deny-warnings
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/main"
"$TMPDIR/main" > "$TMPDIR/out"
cat "$TMPDIR/out"
printf 'OK u64=50 str=10 sorted=true\n' > "$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/out"
ls -la .
```

Final independent, uncached verification:

```bash
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/main"
"$TMPDIR/main" > "$TMPDIR/out" 2> "$TMPDIR/err"
test ! -s "$TMPDIR/err"
printf 'OK u64=50 str=10 sorted=true\n' > "$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/out"
cat "$TMPDIR/out"
ls -la .
```

The uncached check printed `ok`. The build completed successfully in 0.76 seconds. All commands exited 0.

### Additional functional testing

I generated a separate scratch program by taking the delivered tree definitions and appending a structural and behavioral test harness in `$TMPDIR/stress.grl`. The implementation itself was unchanged.

```bash
sed '/^fn main()/,$d' main.grl > "$TMPDIR/stress.grl"
```

After appending the test harness:

```bash
"$C" build "$TMPDIR/stress.grl" --deny-warnings -o "$TMPDIR/stress"
"$TMPDIR/stress"
```

Three runs inserted 4,096 distinct even-numbered keys each, respectively in ascending, descending, and permuted order. Each checked:

- Empty-tree lookup and traversal.
- Length after every insertion.
- Node occupancy, internal child counts, and uniform leaf depth.
- Every successful lookup and every intervening absent key.
- Replacing every value, checking both the returned old value and the new stored value.
- Unchanged length and height after replacements.
- Exact ordered traversal of every updated pair.

Exact output:

```text
pass=0 depth=11 count=4096
pass=1 depth=8 count=4096
pass=2 depth=7 count=4096
```

Exit status 0.

### Friction and diagnostic report

**There were no Grail compiler errors, warnings, runtime assertion failures, or failed verification commands.** The first complete implementation passed the checker and native execution without source-level corrections. No language workarounds were needed.

| Primary category | Finding |
|---|---|
| **doc** | None. No missing or misleading documentation encountered for this task. |
| **limitation** | None encountered. |
| **bug** | None observed or suspected. |
| **poor-message** | None encountered. |
| **none** | One ordinary command-assembly warning, detailed below. |

The only warning arose from my Python command string for a remote documentation search. I used an ordinary string containing the regex escape `\.` rather than a raw string. Exact output:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The remote search succeeded. Subsequent command assembly used raw strings. This was my quoting mistake, not a Grail diagnostic or a program issue.

The formatter printed `formatted main.grl` on its first invocation, including expansion of the long string-vector literal. Both subsequent formatting checks passed. This was normal formatter behavior.

### Documentation notes

The permitted documentation was particularly effective for the potentially difficult parts:

- **`generics.md`, “Operators”** — explicitly establishes that `order::Ord` supplies equality and ordering on borrowed generic operands, including the distinction between floating-point equality and ordering equivalence.
- **`records-and-vectors.md`, lines 44–72** — explicitly establishes recursive child vectors without `Box`, along with `insert`, `pop`, and `split_off`.
- **`ownership.md`, lines 215–218 and “Lifetimes describe relationships”** — explains owned replacement through `mem::replace` and receiver-based result lifetime inference.
- **`closures.md`, line 232** — directly explains forwarding a mutable callback through recursive traversal.
- **`style.md`, “Functions and control flow” and “Ownership, borrows and places”** — clarified optional-reference syntax, early returns, and generic ownership idioms.

All worked as documented in the submitted implementation.

### Known gaps

No known unmet task requirements. The tree has a fixed minimum degree of two and does not implement deletion, configurable degree, or persistence; none were requested. Testing establishes the exercised behavior and structural invariants, not a formal correctness proof for every possible user-defined `Ord` implementation.

### Isolation attestation

All commands, file operations, documentation reads, compiler invocations, builds, and tests used the supplied exact remote prefix and `archlinux` host. The runtime was used only to assemble and dispatch commands and display results.

I used only the authorized task brief, rendered documentation, permitted reference/style files, assigned work/temp locations, and exact compiler executable. I did not inspect compiler or library implementation sources, access other trials or tasks, consult history or other agents, use web access, modify staged inputs or the static checkout, use system `/tmp`, play audio, or make repository, changelog, or commit changes.

All scratch sources, binaries, runtime output, and cache data remain confined to the assigned temporary location. **The deliverable is complete and handed off without further edits.**
````

#### `zero_alloc_codec` · `01a2c432-c6ca-7cf8-9f5f-62a73b6fd634`

SHA-256: `85fde40d26ab245eaa9535d2c6714872915922b0924c44b00631cb8318f579a5`

````markdown
## Delivered

**`/home/shulgin/grail/.work/p9-astra-t56/work/zero_alloc_codec/main.grl`**

The standalone Grail program is complete, formatted, clean-checking, built, and tested. `main.grl` is the only file in the work directory.

The executable exits with status **0**, produces empty stderr, and prints exactly:

```text
OK roundtrip=3 errors=4
```

### Implementation

- Defines all three requested enums, with checked `Kind::from_u8` conversion.
- Implements the requested `$no_alloc` encoder and decoder using the documented big-endian byte-slice methods.
- Checks output capacity before writing and input length before reading.
- Reuses one stack `[64]u8` buffer for all three round trips.
- Checks the returned byte count, compares the encoded bytes against independent wire-format literals, and compares the decoded packet against the original using `$derive(Eq)`.
- Checks all four requested error cases, including the payload of `BadKind(99)`.
- Marks the verification helpers and `main` as `$no_alloc` too.

The wire format is one kind byte followed by the declared fields in order:

| Packet | Wire format | Bytes |
|---|---|---:|
| Ping | `01` + big-endian `u32` | 5 |
| Data | `02` + big-endian `u32` + big-endian `u16` + `u8` | 8 |
| Ack | `03` + big-endian `u32` + boolean byte | 6 |

## Verification results

| Check | Result |
|---|---|
| Formatter check | PASS |
| Type check with denied warnings | PASS |
| Uncached type check | PASS |
| Uncached strict-refinements check | PASS |
| Native build with denied warnings | PASS |
| Uncached native build | PASS |
| Required three round trips | PASS |
| Expected wire bytes | PASS |
| Required four errors | PASS |
| Exact stdout comparison | PASS |
| Empty stderr and exit 0 | PASS |
| Additional scratch boundary tests | PASS |

### Allocation verification

The compiler's effect reports produced these exact summary lines:

```text
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via roundtrip promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via rt_print_seq block-via rt_print_seq promises no_alloc
```

Both codec functions have **`alloc 0` and `panic 0`**. The verification function's possible panic is expected because it uses assertions and `.expect(...)` to fail on an incorrect result. All four report `alloc 0`.

### Additional boundary testing

I built a separate scratch Grail program using the delivered codec functions, retaining it at `$TMPDIR/edges.grl`. It verified:

- Every unrecognized byte discriminant, both as a one-byte input and with seven following bytes.
- Every truncated input length for each packet kind.
- Every insufficient output length, including zero.
- Insufficient output buffers remain unchanged.
- Exact-fit output buffers and untouched bytes beyond the encoded packet.
- Minimum and maximum integer field values.
- Both boolean values.
- Decoding complete packets with trailing buffer space.

Its exact output was:

```text
edges passed
```

It exited 0.

## Exact verification commands

Every invocation used the supplied shell prefix verbatim, including its trailing newline, via `borg.exec(prefix+cmd, host="archlinux")`.

Initial formatting, checking, building, and output verification:

```sh
"$C" fmt main.grl
"$C" check main.grl --deny-warnings
"$C" fmt --check main.grl
"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
"$TMPDIR/codec" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr"
cat "$TMPDIR/stdout" "$TMPDIR/stderr"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
```

Uncached and effects checks:

```sh
"$C" check main.grl --no-cache --deny-warnings
"$C" check main.grl --report effects:main::encode
"$C" check main.grl --report effects:main::decode
"$C" check main.grl --report effects:main::verify
"$C" check main.grl --report effects:main::main
```

Additional scratch testing:

```sh
"$C" build "$TMPDIR/edges.grl" --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
```

Final verification:

```sh
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings --strict-refinements
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/codec"
"$TMPDIR/codec" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr"
printf 'exit=%s\n' "$?"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
cat "$TMPDIR/stdout"
ls -A "$W"
```

Final stdout from that verification sequence:

```text
ok
exit=0
OK roundtrip=3 errors=4
main.grl
```

Final build progress:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t56/tmp/zero_alloc_codec/codec
    Finished /home/shulgin/grail/.work/p9-astra-t56/tmp/zero_alloc_codec/codec in 0.38s (1 compiled)
```

## Candid newcomer friction report

**There were no Grail compiler errors, warnings, failed builds, failed tests, or required source workarounds.** The first implementation passed the formatter and warning-denied checker. I did not subsequently change the implementation.

These are the points I needed to resolve or noticed while learning the language.

### 1. Fixed-array versus vector syntax — category: `none`

The distinction matters particularly for this task: an untyped repeated literal can be a heap vector, whereas the explicitly typed array is stack storage.

The working spelling is:

```grl
mut buf: [64]u8 = [0; 64];
```

The documentation resolved this before I wrote the program:

- `$B/cheatsheet.md:148`
- `$B/records-and-vectors.md:229–235,282–285,301–307`
- `$H/docs/reference.md:163–175`

No diagnostic or workaround was necessary.

### 2. Matching borrowed packets and extracting scalar payloads — category: `none`

I checked whether matching a `&Packet` would bind its fields as references or values. The documentation explicitly says concrete scalar payloads are copied through shared references.

Consequently, the encoder can use:

```grl
.Data { seq, len, tag } => {
    // ...
    out.store_u32_be(1, seq);
    out.store_u16_be(5, len);
    out[7] = tag;
    DATA_SIZE
}
```

No manual dereferencing is necessary.

References:

- `$B/enums-and-errors.md:219–227,473–483,510–517`
- `$H/docs/reference.md:262–279`

No compiler diagnostic.

### 3. Mutable slice reborrowing — category: `none`

I needed to establish how to lend a mutable slice to `encode` while retaining the ability to read it afterward. The explicit full-range reborrow worked:

```grl
n := encode(&pkt, &mut buf[..]).expect("packet fits in test buffer");
frame := buf[..n];
```

References:

- `$B/views.md:114–127,148–162`
- `$B/records-and-vectors.md:301–307`
- `$H/docs/reference.md:172–175`

This was a normal ownership question, not a compiler problem. No diagnostic.

### 4. Endian helper preconditions — category: `none`

I checked whether the endian operations returned errors themselves or required the caller to validate bounds. The documentation clearly specifies preconditions, so the codec checks packet-specific lengths before any field access.

References:

- `$B/bytes-and-text.md:249–262`
- `$B/cheatsheet.md:151`
- `$H/docs/reference.md:190–203`

The strict-refinements check and the effect reports confirmed that the guards suffice. No diagnostic.

The effect report also explicitly distinguishes inferred dependencies from declarations, for example:

```text
  $no_alloc: main::encode -> &[u8]::store_u32_be (inferred, not declared)
  $no_alloc: main::encode -> &[u8]::store_u16_be (inferred, not declared)
```

These are informational report lines, not warnings or allocation violations.

### 5. Typed errors, equality, and allocation-free assertions — category: `none`

I checked how to retain typed error payloads, compare complete packets, and perform verification without accidentally using allocating error machinery.

The documented combination worked directly: `CodecErr!T`, `Ok`/`Err` matching, `$derive(Eq)`, `assert`, and literal-reason `.expect(...)`.

References:

- `$B/enums-and-errors.md:173–185,219–227,271–277,337–345`
- `$H/docs/reference.md:263–266,784,1176`

No diagnostic or workaround.

### 6. Wire-format details not fully prescribed by the brief — category: `none`

The task specifies big-endian fields but does not separately prescribe trailing-byte behavior, noncanonical boolean values, or whether `Data.len` implies bytes outside the declared packet.

I chose these straightforward semantics:

- `Data.len` is the declared `u16` field, not a request to consume additional payload bytes.
- Ack writes `0` or `1` and reads zero as false, nonzero as true.
- Decoding accepts a complete packet at the beginning of a longer slice.

These are implementation choices, not discovered Grail limitations. The required examples do not depend on ambiguous behavior.

### 7. Command-dispatch string escaping — category: `none`

One documentation-search invocation used an ordinary Python command string containing a regex escape. The runtime emitted this exact warning:

```text
<borg-runtime>:4: SyntaxWarning: "\$" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\$"? A raw string is also an option.
```

The remote documentation search itself succeeded with exit 0. I used raw command strings afterward. This was my dispatch-string escaping mistake, not a Grail compiler diagnostic or a documentation issue. No local computation or file access was used to perform the search.

### Category summary

| Primary category | Findings |
|---|---|
| `doc` | None |
| `limitation` | None |
| `bug` | None |
| `poor-message` | None |
| `none` | Ordinary learning questions, unspecified wire-policy choices, and one dispatch-string warning, detailed above |

There is no failing Grail minimal reproduction to supply because there were no Grail failures.

## Known gaps and isolation

- All requested functionality is implemented and verified.
- Allocation verification uses Grail's checked `$no_alloc` guarantees and compiler effects reports, not an external heap profiler.
- Testing was native on the supplied host, not cross-platform.
- The additional tests and generated binaries remain solely under the assigned scratch directory. The work directory contains only `main.grl`.

I used only the specified remote `archlinux` execution route, exact prefix, designated Grail executable, staged brief, permitted rendered documentation and reference/style files, and assigned work/temp locations. I did not inspect compiler implementation files, use web access, inspect history or other tasks, consult helpers, use system `/tmp`, play audio, modify staged inputs, edit the checkout, or create commits or shared tasks.

**Handoff complete. No further edits.**
````

#### `clib_cli` · `01a2c432-c6df-7915-85dd-800c3a2d8122`

SHA-256: `eecfd9a8247610ff7990033beaae8e4c73beb40a2c3514128da260fd3ce8be74`

````markdown
**Completed successfully.** The Grail program is in `/home/shulgin/grail/.work/p9-astra-t56/work/clib_cli/main.grl`. It is formatted, passes a clean warning-denying check, builds natively, and passed all eight functional test cases.

### Deliverable

The program declares the `$c struct MiniStats` matching `mini_crc.h`, including its padding field, and all three foreign functions against `libmini_crc.a`. It calls `mini_stats` and `mini_fnv1a64`, taking the CRC from the returned stats rather than computing it twice.

It uses `env::arg_bytes(1)` to preserve arbitrary Unix filename bytes, `fs::read` for recoverable binary input, and `fn main() -> !()` for clear, non-aborting errors.

The work directory contains exactly:

```text
libmini_crc.a
main.grl
mini_crc.h
```

Both staged inputs were verified unchanged against hashes recorded before implementation:

```text
mini_crc.h: OK
libmini_crc.a: OK
```

### Verification

All commands below used the supplied shell prefix verbatim, on `archlinux`.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/clib_cli"
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/clib_cli"
```

Every command exited 0. Formatting verification was silent. The uncached check printed:

```text
ok
```

The final uncached build reported:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t56/tmp/clib_cli/clib_cli
    Finished /home/shulgin/grail/.work/p9-astra-t56/tmp/clib_cli/clib_cli in 1.51s (1 compiled)
```

No compiler errors or warnings occurred, including on the first implementation.

### Functional results

I compared success output byte-for-byte against expected lines, including the final newline, and checked that stderr was empty.

| Input | Exit | Result |
|---|---:|---|
| ASCII `123456789`, no newline | 0 | Pass |
| Empty file | 0 | Pass |
| All 256 byte values in ascending order, filename containing spaces and raw `0xff`, extra argument supplied | 0 | Pass |

Exact stdout, respectively:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213
```

These cover embedded NULs, high bytes, both byte extrema, unsigned CRC values above `INT32_MAX`, and unsigned FNV values above `INT64_MAX`.

All five error cases returned status 1, produced no stdout, and printed the following exact stderr:

| Input | stderr |
|---|---|
| No argument | `error: usage: clib_cli FILE` |
| Missing file | `error: cannot read file: does not exist: not found` |
| Empty filename | `error: cannot read file: "": not found` |
| Directory | `error: cannot read file: .: is a directory` |
| Missing non-UTF-8 filename | `error: cannot read file: missing\xff: not found` |

No aborts or crashes occurred.

The fixture creation and invocation commands were:

```sh
printf %s 123456789 > "$TMPDIR/digits"
: > "$TMPDIR/empty"

raw="$TMPDIR/"$'all bytes \xff'
for ((i=0; i<256; i++)); do
    printf -v hex '%02x' "$i"
    printf '%b' '\x'"$hex"
done > "$raw"

"$TMPDIR/clib_cli" "$TMPDIR/digits"
"$TMPDIR/clib_cli" "$TMPDIR/empty"
"$TMPDIR/clib_cli" "$raw" "$TMPDIR/empty"

"$TMPDIR/clib_cli"
"$TMPDIR/clib_cli" 'does not exist'
"$TMPDIR/clib_cli" ''
"$TMPDIR/clib_cli" .
"$TMPDIR/clib_cli" $'missing\xff'
```

For assertions, I captured stdout and stderr separately under `$TMPDIR`, used `diff -u "$TMPDIR/expected" "$TMPDIR/stdout"` and `test ! -s "$TMPDIR/stderr"` for successes, and captured `$?` with `|| status=$?` for expected failures before verifying status 1, empty stdout, and nonempty stderr. I repeated the full suite against the final uncached build.

### Friction and findings

**1. Category: none — my shell fixture-generation mistake, resolved.**

My first all-bytes fixture loop attempted to use this shell format:

```sh
printf -v byte '\x%02x' "$i"
```

The shell interpreted `\x` before the hexadecimal digits had been substituted, producing this diagnostic repeatedly:

```text
/bin/sh: line 8: printf: missing hex digit for \x
```

The initial output comparison nevertheless passed, but I corrected the fixture generator to format the two hexadecimal digits separately and then decode the completed escape using `%b`, as shown above. I verified the regenerated file was exactly 256 bytes and repeated all tests cleanly. This was an ordinary shell test-harness mistake, not a Grail compiler or CLI diagnostic. No Grail source change was needed.

**No other friction encountered.**

- **doc:** None. No missing or misleading documentation encountered.
- **limitation:** None encountered that prevented or complicated this task.
- **bug:** None observed.
- **poor-message:** None observed.
- **none:** The resolved shell mistake above. No Grail syntax, type-checking, linking, formatting, or runtime mistakes occurred.

The documentation that directly answered the implementation questions was:

- `$B/host-io.md`, **Arguments, files and commands**: raw argument bytes, recoverable `fs::read`, stderr and exit handling.
- `$B/ffi.md`, **Records by pointer, and records C fills** and **Link inputs, and per-target bindings**: writable record storage and archive resolution.
- `$H/docs/ffi.md`, lines 11–85 and 503–520: direct declarations, the exact `&[u8]` to `(const uint8_t *, size_t)` ABI mapping, and `$c struct` out-parameters. The `mini_crc32` example was particularly useful.
- `$H/docs/reference.md`, lines 1018–1026 and 1688–1698: `.context(...)`, argument indexing, and entry-point error reporting.
- `$H/docs/style.md`, lines 166–178 and 428–454: recoverable errors, small documented unsafe blocks, direct bindings for small C interfaces, and native verification.
- `$B/enums-and-errors.md`, **Reporting errors without naming every cause**: propagation through `!()`.

The documented first-choice approaches worked without compiler-specific workarounds.

### Known gaps

The tool reads the complete file into memory, as appropriate for the supplied whole-buffer C APIs. I did not test resource exhaustion, extremely large files, cross-target builds, or a genuine permission-denied filesystem case. The C library's nonzero `mini_stats` result is handled, but its documented null-output failure cannot naturally occur with the provided non-null `&mut stats` binding.

### Isolation attestation

All commands, reads, writes, searches, formatting, checks, builds, and tests were dispatched exclusively through `borg.exec(prefix+cmd, host="archlinux")` using the exact supplied prefix from the first invocation onward. Runtime code only assembled and dispatched those calls and displayed their results. I used the specified compiler, task brief, staged inputs, permitted public documentation, and assigned work/temp locations. I did not inspect compiler implementation files, other tasks, history, or unlisted documentation; use web access, agents, or team contacts; edit the static checkout; use system `/tmp`; play audio; or perform repository, changelog, or commit operations.

Only `main.grl` was added to the work directory. All generated binaries, fixtures, captured output, hashes, and compiler cache remain confined to the assigned temp location. **Handoff complete; no further edits.**
````
