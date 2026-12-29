# Grail · Gate 5 newcomer trial 31

**Verdict: NOT CLEAN** · Independent blind trial · Arch Linux, x86-64 · 29 December 2026 (peer UTC)

| Record | Value |
|---|---|
| Pin | `dd2774ebcfd949fd7d790fff4740bdd8f5418180` |
| Compiler | Prebuilt development binary · SHA-256 `52ad64913299ae52926917a3e70f9f835974e357b2604d5c6ba83f04b68e0e74` |
| Coordinator | `01a2c0a2-c5b7-75c3-8d1d-056f82d60ef4` |
| Tester lock | `openai/gpt-6.3-astra` · effort `max` · speed `standard` |
| Execution | `archlinux` · four direct children · one concurrent launch · no retries or helpers |
| Evidence | Paths below are relative to `$R` unless qualified. `$B` means rendered book; `docs/` means the eight admitted files under `$H/docs/`. Source lines are one-based. |

## Decision

All four testers completed their briefs without a verified Grail defect during their sessions. Their **unmodified** submissions passed formatting, uncached checks, uncached builds, the official grader and independent behavioral probes. The checkout did not change. **Two misleading compiler diagnostics** surfaced in coordinator-only negative controls. One points to an interpolated read as the declaration; the other fails to identify the unconsumed stream at an early return. The compiler correctly rejects the invalid code in both cases. These are message failures, not runtime failures or defects in the four submitted solutions.

| Task | `fmt` rc | `check` rc | `build` rc | Warnings | Official rc | Deep tests | Coordinator finding |
|---|---:|---:|---:|---:|---|---|---|
| `http_server` | 0 | 0 | 0 | 0 | PASS · 0 | PASS | D2 · E6202 |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS · 0 | PASS | — |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS · 0 | PASS | — |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS · 0 | PASS | D1 · E0006 |
| **Total passing** | **4/4** | **4/4** | **4/4** | **0** | **4/4** | **4/4** | **2** |

| Origin | doc | limitation | bug | poor-message | Verified roots |
|---|---:|---:|---:|---:|---:|
| Tester-reported | 0 | 0 | 0 | 0 | 0 |
| Coordinator only | 0 | 0 | 0 | 2 | 2 |
| **Total** | **0** | **0** | **0** | **2** | **2** |

**Controls:** 0 model, substitution, isolation, local-command or read-only violations. **Decision rule:** the gate requires all passes, zero violations and zero verified findings, including coordinator-only findings. A correct rejection can still have an incorrect or unusable explanation. The two counts above are not added a second time for their JSON renderings, reductions or control variants. No points were deducted for unsupported features outside the briefs.

## 1. Pin, staging and isolation

All shell, file and test operations ran through `borg.exec(..., host="archlinux")`. The following shell preamble expresses the environment for replay. Set `stage` to a new name per operation. The coordinator used absolute paths in each initial export; child `stage` was exactly the child's task ID. All command blocks below assume that preamble on the peer, not the local workstation.

```sh
H=/home/shulgin/grail/.work/t31-checkout-dd2774ebc
R=/home/shulgin/grail/.work/p9-astra-t31
C="$H/.work/native/9b69cb4cf7ae6eea3a1ac4b1/grail"
B="$R/_book_rendered"
export H R C B SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" GIT_OPTIONAL_LOCKS=0
export TMPDIR="$R/tmp/${stage:?choose an isolated stage}"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
cd "$R" && mkdir -p "$TMPDIR"
```

The only compiler was the prebuilt `$C`; no bootstrap, builds into `$H`, checkout writes, configuration changes or Git history queries. Git 2.56.1, Python 3.14.10, GCC 16.2.1, Bun 1.4.5, Valgrind 3.25.1. The remote preflight used `uname -n` after the `hostname` utility was unavailable. A failed transfer of the coordinator's launch receipt was completed in smaller pieces on the same peer; no tester was resent or replaced.

### Static checkout

At each checkpoint `audit/pin.py` checked `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, captured the untrimmed bytes of `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, hashed `$C`, checked both SHA-256 manifests and repeated the chapter and marker checks. Entries include the checkout root, directories, ignored build products and symlinks, sorted by relative name, without following directory symlinks. `lstat` fields are mode, device, inode, link count, UID, GID, size, mtime_ns, ctime_ns, blocks and symlink target where applicable. Access time is deliberately excluded: merely reading a file can update it.

| Snapshot | UTC | HEAD | Git bytes | Compiler | Entries | Added / modified / removed | Docs / inputs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| before | 07:11:17 | =  | 0 | = | 23,422 | 0 / 0 / 0 | 35/35 · 6/6 |
| after | 07:16:27 | =  | 0 | = | 23,422 | 0 / 0 / 0 | 35/35 · 6/6 |
| close | 07:28:14 | =  | 0 | = | 23,422 | 0 / 0 / 0 | 35/35 · 6/6 |

SHA-256 of each sorted `lstat` record set: `bac9e310bf1de53d77ec5b90f22191b67fe1cebcdf90eeb25f9e3ed689fb0313`.

`audit/{before,after,close}.{json,status,lstat,delta.json}` retain the three receipts, raw status streams, sorted records and differences against the pre-spawn set. `=` means an exact match to the full header value. This is snapshot and transcript evidence, not an assertion of continuous kernel tracing.

### Blind inputs

The coordinator read `$H/tests/design-completion/newcomer-p5/tasks.json`. Each `tasks/<task>/TASK.md` contains only a heading from `title`, a blank line and `brief`. For the CLI the coordinator ran, with `D="$H/tests/design-completion/newcomer-p5/clib"`:

```sh
cc -O2 -c "$D/mini_crc.c" -o "$TMPDIR/mini_crc.o"
cp "$D/mini_crc.h" work/clib_cli/mini_crc.h
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
```

Only the header and archive entered the tester's work directory. Its initial listing and the other three empty listings agree. No grader or C implementation was provided. The 35-file allowlist was exactly 27 regular `$B/*.md` chapters, **0** remaining `{{(example|source|perf):` markers, and `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md`, `composition-tables.md` under `$H/docs/`. The public examples were allowed even when directly useful. A reference from those pages did not extend the allowlist.

| SHA-256 list | Files | SHA-256 of list |
| --- | --- | --- |
| `audit/input.sha256` | 6 | `7dfd20f3ae5edae6dffd8ff433111abee79fe1b38dcb66e2920639fe08f57cf1` |
| `audit/public.sha256` | 35 | `3dbd2361fa017186aabc9b4e54a16e0eaa6ff9ead37bd1c400f172b2b8a3d0ab` |
| `audit/handoff.sha256` | 6 | `1c9c5a3617a13fc1b3d49d6a5cee972a25a37e92fd984f698411df45f4a34691` |
| `audit/handoffs-text.sha256` | 4 | `e6d69e71073f1a53829287626f556dacc61c2a2be5cd4b23468cc35976e3aca6` |

Staged input receipts:

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
```

### Session audit

The coordinator launched four fresh `borg.spawn_agent` calls concurrently in a single batch, then collected completions with `borg.wait_agent`. No sleep polling, task steering, extra agents, reconfiguration, retries or fallback. After the last completion, `borg.list_agents()` was filtered to this coordinator's children. For **each** ID, `borg.inspect_agent(target=ID, include_tools=True, limit=500)` was compared with the roster and launch receipt. All three sources agree on the same ID, path, provider, model, effort and speed. All children finished `completed`.

| Task | Direct child session ID | Lock | Messages | Tool calls | Remote shells |
| --- | --- | --- | --- | --- | --- |
| `http_server` | `01a2c0a3-eb8a-7295-a515-e88b24f54faa` | exact | 30 | 14 | 12 |
| `generic_btree` | `01a2c0a3-eb9d-7833-af32-e6118352b3a4` | exact | 24 | 11 | 9 |
| `zero_alloc_codec` | `01a2c0a3-eba7-7281-ab11-399324f54493` | exact | 20 | 9 | 8 |
| `clib_cli` | `01a2c0a3-ebb1-705e-bfce-8dd57f180bdb` | exact | 18 | 8 | 7 |

The message counts include the original task and final handoff. Some inspection tool previews were shortened. For all 42 tool calls I also used the task-scoped journal to recover the complete submitted `runtime_exec` arguments. `audit/launch.json`, `audit/sessions/roster.json`, `*.calls.json`, extracted `*.bodies.json`, `summary.json` and `audit/calls.py` preserve the evidence. I reviewed the command bodies, not just the self-reports. There were **36** remote shell submissions through eight wrapper definitions. Each used the required `host`, workdir and isolation exports from the first command. No forbidden input reads, other-task paths, raw templates, internal or unlisted sources, history queries, delegation, cross-talk, local commands or edits to `$H` were observed.

HTTP and B-tree disclosed using session goal/plan calls. These and peer discovery were administrative metadata operations, not shell, project computation or file access. They went beyond the children’s literal “only submit commands” shorthand but did not violate the trial’s remote-compute or blind-access controls. The coordinator did not treat them as Grail friction.

## 2. Quality checks and official grader

I froze `audit/handoff.sha256` immediately after the children finished. It covers **all six files** in the four work directories; only the four `main.grl` files were new. The source and fixture hashes below were rechecked after quality checks, after grading and at close.

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
615ea0bbafab9a318719092dab628a1120daa5a6bc1b5f0a10171612bb8e377b  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
bbbc0347c4c51f9a1dcad9419aae9974aa7d54944f76734fa30e6eb50d8af4ce  work/generic_btree/main.grl
aeae056e7b2cfafefb48ca9a5657b3748d88d0534e5f3463a119a6521f08fd65  work/http_server/main.grl
ad9f3bb216b4cf7255fa726533d51238b812786f2786affc225c37f63d16ebd7  work/zero_alloc_codec/main.grl
```

### Uncached quality pass

`audit/quality.py` ran each command in `$R/work/$task` with a separate stage `quality-$task-$phase` (`fmt`, `check`, `build`). No test program or negative control was added there.

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$TMPDIR/main"
```

Each formatter returned silently; each check printed `ok`; build stderr contained normal linking/completion progress only. The summary gives all 12 individual exit codes. `audit/quality/<task>.<phase>.json` contains the exact command, cwd, stage, return code, seconds, stdout, stderr and path checks. Corresponding `.events` files record inotify activity in both the workdir and fresh stage directory. The cache paths and `target/` did not exist before or after and were not transiently created. Only the expected temporary/build output paths under the isolated build directories had events. A separate, truncated shell preview of the event logs produced SIGPIPE in `cat` after the checks; it was not a compiler or check exit code.

### Official result

I copied the inputs to `grading/<task>` and compared their hashes before running the original script. From each copy, `audit/official.py` used the explicit compiler so the grader did not bootstrap one:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$task" --dir "$R/grading/$task" --compiler "$C"
```

Grader SHA-256: `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. All four stderr streams were empty. Verbatim stdout from `audit/official/<task>.json`:

```text
PASS [http_server]: port=45935, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The grader's own `build`/`run` commands are **not** the uncached quality pass. Each wrote its own `tmp/grade-<task>/cache`; only the tree and codec `run` copies acquired `target/` directories. The grader rebuilt the C fixture only in `grading/clib_cli` (script lines 58–69, 147–152); the resulting archive matched the staged digest. The grader never ran in a tester work directory. Its basic HTTP checks (110–128), stdout/source checks (131–145, 216–219) and CLI checks (153–170) do not by themselves establish all the contracts below.

## 3. Independent deep probes

I recorded `audit/probe-plan.md` from the briefs before reading the submissions or grader. The probes under `probes/` use the quality-pass executables or preserve the submitted implementation and replace only `main` for direct API access. All four positive suites ran to completion with exit 0. Deliberate invalid-source variants are separate diagnostic controls, **not** failed handoffs. Commands assume the remote environment above and a separate stage per suite. The saved files are evidence; replay in scratch copies to avoid overwriting receipts.

### HTTP server — PASS

`work/http_server/main.grl:8–36,39–91,93–110` constructs a byte response, reads one request with a single elapsed-time budget, closes each stream by `defer`, wakes the acceptor on shutdown, waits out the scope and closes the listener. `cd "$R/probes/http_server"; python3 -u run.py` tested the exact binary `tmp/quality-http_server-build/main`. See `run.py:1–41` for process and socket checks, `:42–78` for stimuli. The oracle checked a flushed startup line from a pipe, HTTP/1.1 status, exactly one correct content length and close header, exact bytes and EOF, not substring matches.

```text
listen ('127.0.0.1', 37885)
routes, exact response headers and EOF, split delimiter, 65535/65536 headers, incomplete body PASS
1,000,041-byte body last byte gated shutdown; refusal PASS
exit=0; extra output and stderr empty
listen ('127.0.0.1', 41339)
warmed sockets 1
1200 connections including 300 early closes; sockets after 1
exit=0; extra output and stderr empty
listen ('127.0.0.1', 39371)
during pending 41
384 parallel echoes; 40 pre-accepted streams drained after refusal PASS
exit=0; extra output and stderr empty
listen ('127.0.0.1', 42683)
idle EOF in 3.000 seconds
exit=0; extra output and stderr empty
PASS http_server
```

Eight wrong method/path combinations, five echo shapes (including empty, UTF-8 and 60,000 bytes), every interior delimiter split, and headers at 65,535 and 65,536 bytes passed. A short shutdown body ending in EOF did **not** stop the service. A mixed-case length header and the delayed last byte of a 1,000,041-byte body exercised the opposite boundary. The socket counts are `/proc/<child>/fd` socket links: one listener after warmup and again after 900 completed requests plus 300 early closes. With 40 partial requests pending, 384 other echoes ran through a 24-worker client pool; the count was 41 before shutdown. New connections were refused before the original 40 completed in reverse order. A fourth process bounded an idle peer. This is a route-and-drain test, not a general HTTP conformance claim; the brief specifies close, not persistence, and does not ask for a chunked-body implementation.

### Generic B-tree — PASS

Source `work/generic_btree/main.grl:4–17,24–46,48–91,93–130` is a degree-two tree, not a flat map. It promotes medians and rechecks the promoted key. `stored < key`, `stored == key` and the reverse comparison implement total-order equivalence. There are no manual comparator calls or added copy bounds. Lines 132–176 contain the requested permutation, overwrites, point checks, two key types and strict traversal checks.

```sh
cd "$R/probes/generic_btree"
sed '/^fn main()/,$d' "$R/work/generic_btree/main.grl" > tree.grl
cat harness.grl >> tree.grl
"$C" check tree.grl --no-cache --deny-warnings
"$C" build tree.grl --no-cache --deny-warnings -o "$TMPDIR/tree"
"$TMPDIR/tree"
"$C" build --no-cache --deny-warnings --release tree.grl -o "$TMPDIR/tree-release"
"$TMPDIR/tree-release"
valgrind --error-exitcode=98 --leak-check=full "$TMPDIR/tree"
```

`harness.grl:1–63` checks separator ranges recursively, one to three entries, internal fanout, common leaf depth, total population, and exact order and values against arithmetic expectations. Per run: 8,192 distinct spaced keys in each of ascending, descending, permuted and alternating-extremes orders; **32,768 initial inserts and 98,304 replacements**, with three overwrite epochs returning previous owned values. Sixteen full sweeps checked every hit and both adjacent misses. Heights were 10–13 levels; splits on replacement preserved all invariants. `:64–102` also tests opposite-sign NaN payloads, signed zero, empty/prefix/embedded-NUL and multibyte string keys with owned string values. Native, release and Memcheck stdout matched through `PASS btree`; no detected memory errors. See `result.txt`, `release.txt`, `release.err`, `mem.txt`, `tree.vg`. Native exit also checks live Grail allocations (`$B/cleanup-and-boundaries.md:186–189`). This is not a claim that tree operations allocate nothing.

### Zero-allocation codec — PASS

`work/zero_alloc_codec/main.grl:1–18,25–82,84–117` uses the requested variants, checked `Kind::from_u8`, typed errors, guarded big-endian reads/writes, stack buffer and checked effects. `gen.py` retains lines 1–113 and generates the oracle with Python `struct.pack` (`>BI`, `>BIHB`, `>BIB`, seed 310077), independent of the codec. In `stress.grl:114–146` each vector is checked with every too-short source and destination, unchanged sentinels, a three-byte offset, exact capacity and spare capacity up to 11. All 253 invalid tags at 16 lengths must preserve the offending byte. The 48 vectors (zero, maximum, high-bit, mixed and seeded cases; both booleans) ran 512 times: **24,576 vector exercises** plus **4,048** unknown-kind cases. No rule was invented for noncanonical boolean or trailing input bytes.

```sh
cd "$R/probes/zero_alloc_codec"
python3 gen.py
"$C" check --no-cache --report effects "$R/work/zero_alloc_codec/main.grl"
"$C" check --no-cache --deny-warnings stress.grl
"$C" build --no-cache --deny-warnings stress.grl -o "$TMPDIR/stress"
"$TMPDIR/stress"
"$C" build --release --no-cache --deny-warnings stress.grl -o "$TMPDIR/release"
for p in empty allocated; do "$C" build --no-cache --deny-warnings "$p.grl" -o "$TMPDIR/$p"; done
for bin in "$TMPDIR"/{empty,allocated,stress,release} "$R/tmp/quality-zero_alloc_codec-build/main"; do
  valgrind --tool=memcheck --trace-syscalls=yes --error-exitcode=98 "$bin"
done
"$C" check --no-cache negative.grl  # intentional rc 1
```

Both modes printed `PASS codec`; the submitted executable printed `OK roundtrip=3 errors=4`. `effects.txt` reports `computed alloc 0` for encode, decode, roundtrip, verify and main. `panic 1` is a separate reachability flag, not an allocation (`docs/reference.md:1117–1124,1153`). The deliberately allocating `negative.grl:115` was refused, E6221, with a call path and advice to use slices or fixed arrays. `result.txt`, `negative.txt`, `memory.txt`, `release.log` and the `.vg` logs retain the evidence. All Memcheck runs reported zero errors. The submitted program, stress, release and empty control each mapped only 4,096 and 65,536 bytes at startup; the allocating control added four maps and four unmaps. **A static binary's malloc counter alone is not proof**: the allocation conclusion combines effect analysis, negative enforcement, source inspection and the comparative trace. The trace alone could miss allocation inside an existing slab.

### C-library CLI — PASS

`work/clib_cli/main.grl:4–15,17–32` declares the C record and three bindings, consumes the first raw path, propagates I/O failures and uses `mini_stats` plus `mini_fnv1a64`; the CRC comes from the filled struct. `cd "$R/probes/clib_cli"; python3 run.py` used the quality binary linked against the staged archive. `run.py:6–12` compiled a layout probe against the public header: size 24, alignment 8, field offsets 0/8/16/20/21/22. `:13–30` compared the entire newline-terminated stdout to independent Python aggregates, `zlib.crc32` and a masked FNV-1a loop, plus return code and stderr. It covered binary and empty content, all octets, newline/space/Unicode/raw 0xff paths, 255-byte names, extra arguments, size boundaries around 4 KiB and 64 KiB, and a sum above 2³². All seven error cases exited **1**, empty stdout and clear stderr: no argument, empty path, ordinary and non-UTF-8 missing paths, directory, non-directory component and oversized component. `cli0.vg`–`cli2.vg` show three inherited descriptors only and zero detected errors for success, usage and missing path.

Selected lines from `probes/clib_cli/result.txt` (full log contains all cases):

```text
sizeof align offsets: b'24 8 0 8 16 20 21 22'
0 b'empty' bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
26 b'wide-sum' bytes=17000001 sum=4335000255 min=255 max=255 crc=4101484545 fnv=2344335936159763758
bad path [] 1 b'error: usage: main FILE\n'
bad path [b'no such'] 1 b'error: cannot read file: no such: not found\n'
PASS 27 success 7 failure path 3 memcheck
```

## 4. Adjudication

The unit of count is one reproducible newcomer problem, not one observed symptom, tool invocation, or file. The primary category describes the defect a user experiences. Both counted problems are diagnostic-quality defects. I did not classify the same rejection as a compiler bug, as a missing language capability, or as a documentation defect. No change was made to any submission or to the compiler.

### D1 · `poor-message` · E0006 calls the interpolated read the declaration

**Found by the coordinator, CLI contract boundary.** `work/clib_cli/main.grl:23–25` correctly declares `mut stats: MiniStats;` then fills it through an unsafe C call before use. `docs/ffi.md:472–478,501–512` distinguishes zeroed storage from an initialized record and explicitly promises refusal of a premature read. I inserted `println(f"{stats.bytes}");` *before* that call, in a copy only. `probes/clib_cli/unfilled.grl:23–25` holds the declaration, new read and call. The compiler correctly rejects the read, but its secondary label asserts that the read on line 24 **is the declaration**. The blame location is wrong even without the C call, archive or any imports.

Minimal file `probes/clib_cli/reduced.grl`:

```grl
$c struct MiniStats {
    bytes: u64,
}

fn main() {
    mut stats: MiniStats;

    println(f"{stats.bytes}");
}
```

```sh
cd "$R/probes/clib_cli"
for f in unfilled.grl reduced.grl direct.grl; do
  "$C" check --no-cache "$f"; echo "text rc=$?"
  "$C" check --no-cache --json "$f"; echo "json rc=$?"
done
python3 offsets.py
```

Run negative examples in a shell without `errexit`. Each check exits 1. Minimal text output:

```text
error[E0006]: use of moved, borrowed or partially initialized value: `stats` holds no value yet
 --> reduced.grl:8:27
  |
8 |     println(f"{stats.bytes}");
  |                ----- `stats` is declared here without an initial value
8 |     println(f"{stats.bytes}");
  |                           ^
  |
  = help: write it (`stats = ...`) before reading it
```

**Expected:** identify the read as the error, and either point the declaration label at `mut stats` on line 6 or omit the label. **Observed:** the primary location is 8:27 (the end of the interpolation); the related label is 8:16 at the read, on the same line twice. In the retained JSON, zero-based half-open byte ranges are `[95,100)` for the purported declaration versus `[61,66)` for the real one. The full CLI variant mislabels `[695,700)` on line 24 instead of `[662,667)` on line 23. `direct.grl:8` makes the equivalent read `value := stats.bytes;` outside interpolation; E0006 now locates the declaration at `[61,66)` on line 6. See `*.grl.text`, `*.grl.json` and `offsets.log` in that directory. The correct help to initialize the value does not undo a false statement about *where* it was declared.

**Disposition:** one `poor-message`. The actual CLI succeeds; the deliberate negatives fail as specified. Preserve the original declaration span when diagnosing a field read inside formatting, and regression-test both renderings against the direct-read control.

### D2 · `poor-message` · E6202 loses the stream owner on early exit

**Found by the coordinator, HTTP linear-resource boundary.** The handoff at `work/http_server/main.grl:47–55` receives `stream`, installs a deferred close at line 48 and may return at line 54. In `probes/http_server/no_stream_close.grl` I replaced only the deferred close with a comment, keeping the line numbers. `docs/reference.md:866–868,1431–1440`, `$B/cleanup-and-boundaries.md:278–282` and `$B/standard-library.md:159–183,308–311` require every normal exit to consume the stream. The compiler correctly refuses the missing close.

```sh
cd "$R/probes/http_server"
for f in no_stream_close no_listener_close left right both; do
  "$C" check --no-cache "$f.grl"; echo "text rc=$?"
  "$C" check --no-cache --json "$f.grl"; echo "json rc=$?"
done
```

First variant, actual output:

```text
no_stream_close: exit 1
error[E6202]: linear value must be consumed
  --> no_stream_close.grl:55:9
   |
55 |         }
   |         ^
   |
   = help: `socket::Stream` holds a linear value: pass it on, return it, or consume it with a function that takes it apart
```

**Expected:** name the still-live binding and identify its declaration or the return that loses it. **Observed:** the only excerpt is an isolated closing brace, `55:9`, after the return; the generic help names a type, not a binding. The JSON has `related: []`. The missing distinction is observable, not just a preference for more verbose help. `left.grl:4–11` uses this helper:

```grl
fn serve(first: socket::Stream, second: socket::Stream, stop: bool) {
    if stop {
        first.close().ignore();
        return;
    }
    first.close().ignore();
    second.close().ignore();
}
```

`right.grl` changes **only** line 6 to `second.close().ignore();`. The outstanding obligation reverses from `second` to `first`. Both still report the same bare brace at `8:5`, empty `related` and identical text apart from filename. Closing both before returning (`both.grl`) passes. In contrast, the separate listener omission in `no_listener_close.grl:95,109–110` includes the useful label “`listener` is never handled” at the binding. All four omissions return 1, the both-closed control 0. `*.log` and `*.json` preserve the evidence. The two-stream controls are check-only; no sockets were opened by them.

**Disposition:** one `poor-message`. The resource rule works, but the diagnostic discards exactly the information needed to tell which of two owners to fix. Propagate the tracked parameter's name and span to the early-exit diagnostic; mark the return and, where possible, recommend a deferred close. This is separate from D1: absent owner identity at linear exit versus a factually incorrect declaration location in interpolation.

### Non-findings and tester friction ledger

The following covers the full set of observations in the handoffs and additional controls. References below are within the 35-file surface; links out of it were not used for adjudication.

| Observation and location | Independent reproduction and decision |
|---|---|
| HTTP A: graceful shutdown/ownership, source 29–32,47–48,93–110 | **none.** `$B/standard-library.md:95–115,121–134,159–183`, `$B/concurrency.md:440–470,504–522`, `docs/reference.md:1405–1441` describe the exact shutdown, remaining close and capture model. The real server passed the drain/refusal and descriptor tests. D2 applies only to reporting the omitted close. |
| HTTP B: no explicit flush, source 96 | **none.** `$B/host-io.md:26` and `$B/standard-library.md:433` state stdout is unbuffered. The probe received a newline from a pipe before opening any client, four times. |
| HTTP C: byte formatting, source 8–14,20–28 | **none.** `$B/bytes-and-text.md:138–148,223–230` distinguishes byte-vector sinks from text. The 60,000-byte and UTF-8 echoes had exact lengths and bodies. |
| HTTP D and B-tree: Python `SyntaxWarning` for `\(` | **none.** Python 3.14.10 parsing of the exact wrapper arguments in `audit/calls.py` reproduced it at HTTP journal sequence 7 line 2 and tree sequence 10 line 1. These were ordinary Python literals holding regex searches, not Grail source. Both original search bodies replayed successfully (rc 0, no stderr); see `audit/sessions/{http_server,generic_btree}.search.json`, `summary.json` and the verbatim commands below. The HTTP command also invokes `"$C" --help`; the tree search does not call Grail. No public-doc fix is implied. |
| Generic operators, equivalence and traversal, source 24–46,63–91,124–130 | **none.** `$B/generics.md:235–248`, `$B/ownership.md:205–218,296–314`, `$B/records-and-vectors.md:35–45,108–130` explain these patterns. NaNs, signed zeros, non-Copy strings and recursive splits all worked. Mutation while keys remained borrowed (`probes/generic_btree/live_borrow.grl:147–155`) was correctly refused with E0008, rc 1, both ends of the live borrow and actionable help (`$B/ownership.md:54,95`). |
| Codec conversion, errors, byte order and no allocation, source 25–117 | **none.** `$B/enums-and-errors.md:41–49,173–195,219–227`, `$B/bytes-and-text.md:243–253`, `docs/reference.md:253–266,1014–1032,1153` support these operations. The independent wire oracle and effects controls confirm them. The tester made no claim of heap instrumentation. |
| CLI binding, formatting, path and error handling, source 4–32 | **none.** `docs/ffi.md:21–28,45–56,71–86,369–389,472–478,501–512`, `$B/host-io.md:20–37,61–66,119–133` match the results. Raw paths, C layout, archive linkage and recoverable errors were reproduced. Intentional failures returning 1 were expected, not friction. The normal formatter wrap was not a warning. D1 concerns only the pre-fill diagnostic. |
| Coordinator scratch probe, `probes/zero_alloc_codec/initial-coordinator.txt` | **none.** The first generated harness used `for i in 512` without reading `i` (`stress.grl:146`); `--deny-warnings` stopped it with W0005 and specifically suggested `_i`. I used that suggestion only in the probe, regenerated it, and reran successfully. None of the 12 handoff checks had warnings. |

The full trial evidence, including `audit/verify.py`, lives beside this report. For a non-mutating check of the stored results, use `python3 audit/verify.py` from `$R` under the remote preamble and `sha256sum -c --quiet audit/evidence.sha256`. The report's own SHA-256 is external to this document to avoid a self-reference.

## 5. Verbatim tester handoffs

The following four fenced blocks are the complete `final_text` values, not coordinator summaries. They agree with the roster and are preserved byte-for-byte inside the fences. Their own “PASS” statements refer to their tasks, not the gate decision. The hashes in `audit/handoffs-text.sha256` cover the original payloads without the surrounding fences.

### http_server · `01a2c0a3-eb8a-7295-a515-e88b24f54faa`

````markdown
**Completed successfully.** The standalone Grail server is implemented, formatted, compiled without caching, and tested on `archlinux`. All five integration-test groups passed.

## 1. Delivered solution

File:

```text
/home/shulgin/grail/.work/p9-astra-t31/work/http_server/main.grl
```

110 lines, 3,637 bytes. SHA-256:

```text
aeae056e7b2cfafefb48ca9a5657b3748d88d0534e5f3463a119a6521f08fd65
```

The work directory contains **only `main.grl`**.

The implementation:

- Binds `127.0.0.1:0` and immediately prints `LISTEN <port>` using unbuffered `println`.
- Runs each accepted connection in its own scoped task.
- Accumulates fragmented request headers, recognizes `Content-Length`, and consumes declared request bodies.
- Produces byte-accurate HTTP/1.1 responses with `Content-Length` and `Connection: close`.
- Uses `listener.shutdown()` to stop accepting without cancelling existing handlers.
- Closes each stream through `defer stream.close().ignore()` and closes the listener after the task scope drains.
- Bounds incomplete requests to three seconds, preventing an idle client from holding shutdown open indefinitely.

The central accept loop is:

```grl
fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope([&listener] |scope| {
        loop {
            match listener.accept(0) {
                Ok(stream) => {
                    scope.spawn([move stream, &listener] || serve(stream, &listener));
                }
                Err(_) => {
                    break;
                }
            }
        }
    });
    listener.close()?
}
```

## 2. Exact verification commands

Every shell invocation used `borg.exec` with `host="archlinux"` and the specified working directory, beginning with:

```sh
export SDL_AUDIODRIVER=dummy GRAIL_HOME=/home/shulgin/grail/.work/t31-checkout-dd2774ebc TMPDIR=/home/shulgin/grail/.work/p9-astra-t31/tmp/http_server TMP=/home/shulgin/grail/.work/p9-astra-t31/tmp/http_server TEMP=/home/shulgin/grail/.work/p9-astra-t31/tmp/http_server GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t31/tmp/http_server/cache PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" C=/home/shulgin/grail/.work/t31-checkout-dd2774ebc/.work/native/9b69cb4cf7ae6eea3a1ac4b1/grail B=/home/shulgin/grail/.work/p9-astra-t31/_book_rendered TASK=/home/shulgin/grail/.work/p9-astra-t31/tasks/http_server/TASK.md
cd /home/shulgin/grail/.work/p9-astra-t31/work/http_server || exit 1
```

The first unformatted implementation passed:

```sh
"$C" check main.grl --no-cache --deny-warnings
```

Verbatim output:

```text
ok
```

The formatting and final build commands were:

```sh
set -e
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/server"
```

Verbatim compiler output, stdout:

```text
formatted main.grl
ok
```

Build output, stderr:

```text
    Linking /home/shulgin/grail/.work/p9-astra-t31/tmp/http_server/server
    Finished /home/shulgin/grail/.work/p9-astra-t31/tmp/http_server/server in 1.81s (1 compiled)
```

All commands exited 0. `fmt --check` was silent on success, including a separate final repeat.

## 3. Integration tests

I wrote an independent Python socket test harness in the assigned scratch directory, retained at `$TMPDIR/test.py` for reproduction. It starts the compiled executable, reads the startup announcement from a pipe, connects to the announced loopback port, compares complete HTTP responses byte-for-byte, checks EOF, and verifies process exit and stderr.

Exact command:

```sh
python3 -I -B -S "$TMPDIR/test.py" "$TMPDIR/server"
```

Final run, verbatim:

```text
LISTEN 37959
PASS: startup, exact four responses including headers and EOF, refused, exit 0
LISTEN 34127
PASS: routing, 0 to 60000 byte echoes, split delimiter, partial POST with Content-Length
LISTEN 37621
PASS: 64 current requests, shutdown and refusal while 24 earlier requests drain, exit 0
LISTEN 44829
PASS: 1024 sequential checks interleaved with 128 disconnects, incomplete/limit EOF, exit 0
LISTEN 35245
PASS: idle deadline 3.00s; new connections refused during drain; exit 0
```

Test command exit status: **0**. No unexpected server stdout or stderr.

| Test | Result |
|---|---|
| Flushed startup announcement and ephemeral port | Pass |
| `GET /health` → `200 OK`, `ok` | Pass |
| `GET /echo/<msg>` → exact echo bytes | Pass |
| `POST /shutdown` → `200 OK`, `bye` | Pass |
| Unknown routes and incorrect methods → `404 Not Found` | Pass |
| Correct length, close header, and EOF | Pass |
| Empty, UTF-8, nested-path, and 60,000-byte echoes | Pass |
| Request delimiter fragmented across writes | Pass |
| Fragmented 100,000-byte declared request body | Pass |
| 64 requests completed while 24 others remained incomplete | Pass |
| New connections refused while existing handlers drained | Pass |
| All 24 earlier requests completed after shutdown began | Pass |
| 1,024 sequential requests with 128 early disconnects | Pass |
| Idle connection bounded during shutdown | Pass |
| Clean process exit | Pass |

The linear ownership checker accepted every path with warnings denied. Repeated connection and disconnect testing found no aborts or observable handle-exhaustion symptoms. I did not independently measure descriptor counts through OS inspection.

## 4. Newcomer friction and diagnostics

**No Grail compiler errors, compiler warnings, failed builds, confusing compiler diagnostics, or confirmed documentation gaps encountered.** The initial implementation passed type-checking on its first attempt. Formatting changed layout only.

The following details were useful in reaching that result.

### A. Graceful shutdown and task ownership — category: `none`

This was the main design question, but the public documentation answered it directly.

Relevant implementation:

```grl
listener.shutdown().ignore();
return reply(stream, "200 OK", b"bye");
```

```grl
defer stream.close().ignore();
```

```grl
scope.spawn([move stream, &listener] || serve(stream, &listener));
```

Documentation:

- `$B/standard-library.md:95–115` — bind, port, stream operations, shutdown, and final close.
- `$B/standard-library.md:121–134` — indefinite accept and waking it through shutdown.
- `$B/standard-library.md:159–183` — linear stream cleanup with `defer`.
- `$B/concurrency.md:440–470` — scoped waiting and shutdown without cancelling handlers.
- `$B/concurrency.md:504–522` — idle-request timeout and permitted shared captures.
- `$GRAIL_HOME/docs/reference.md:1353–1362,1405–1441` — task captures, cancellation, and concrete socket signatures.

Verification:

```sh
"$C" check main.grl --no-cache --deny-warnings
```

Output:

```text
ok
```

No workaround required.

### B. Flushing stdout — category: `none`

I specifically looked for an explicit flush API because the startup line must reach a controlling process immediately. The documentation explains why none is necessary.

Relevant code:

```grl
println(f"LISTEN {listener.port()}");
```

Documentation:

- `$B/host-io.md:26`
- `$B/standard-library.md:433`

Both describe unbuffered stdout. The piped startup test confirmed this behavior. No compiler diagnostic or workaround.

### C. Byte-preserving HTTP responses — category: `none`

The printable-text versus raw-byte distinction matters for constructing an echo response. The documented byte-vector formatting operation handles this directly:

```grl
mut out := []u8();
out.write_fmt(
    f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n{body}"
);
stream.write_all_timeout(&out, REQUEST_MS).ignore();
```

Documentation:

- `$B/bytes-and-text.md:26–49` — bytes, strings, and byte lengths.
- `$B/bytes-and-text.md:138–148` — byte-slice searching and splitting.
- `$B/bytes-and-text.md:223–230` — `write_fmt` on byte vectors.
- `$GRAIL_HOME/docs/reference.md:214–220` — searching, splitting, trimming, and integer parsing.

This worked on the first attempt, including the UTF-8 and long echo tests.

### D. Command-submission warning — category: `none` (not Grail)

One warning occurred in the Python runtime used to submit a remote documentation search. The remote shell command was:

```sh
printf "%s\n" "$B"/*.md; rg -n -i "tcp|http|task_scope|flush\(" "$GRAIL_HOME/docs/reference.md"; "$C" --help
```

I initially supplied that command using an ordinary Python string containing `\(` instead of a raw string.

Verbatim runtime warning:

```text
<borg-runtime>:2: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote command still succeeded. I used raw Python command strings subsequently. This was my submission-string escaping mistake, not a Grail compiler or documentation issue.

## 5. Scope and boundary disclosure

- All source reading, writing, compilation, shell execution, and integration testing took place on `archlinux`.
- No other participant was consulted, spawned, or inspected. No external searches, history, implementation sources, or other tasks were accessed.
- Only the assigned task and permitted public documentation were read as project inputs.
- The checkout was not modified. The solution directory contains only `main.grl`; build and test artifacts remain in the assigned scratch directory.
- **Boundary exception:** I used Borg's session-level goal and plan bookkeeping calls in addition to peer discovery and remote execution. These were session metadata operations, not local project or file access, but they went beyond the literal instruction to use the runtime solely for remote command submission and retrieval.
- The implementation is scoped to the requested HTTP routes, not a general-purpose HTTP stack. It uses a 65,536-byte request-header limit and a three-second request budget; it does not implement chunked request-body decoding or persistent connections.

**Final status: all requested routes, concurrency, graceful draining, linear cleanup, formatting, uncached checking, and uncached building are implemented and verified.**
````

### generic_btree · `01a2c0a3-eb9d-7833-af32-e6118352b3a4`

````markdown
## Handoff — PASS

Implemented and verified the standalone generic B-tree in:

`/home/shulgin/grail/.work/p9-astra-t31/work/generic_btree/main.grl`

The work directory contains **only `main.grl`**, 176 lines, 5,315 bytes.

SHA-256: `bbbc0347c4c51f9a1dcad9419aae9974aa7d54944f76734fa30e6eb50d8af4ce`

### Implementation

The solution is an actual B-tree, not a wrapper around a library collection.

| Source lines | Implementation |
|---|---|
| 4–17 | Minimum degree 2, maximum three entries per node, recursively owned child vectors |
| 24–46 | Generic key comparison and borrowed lookup |
| 48–78 | Median promotion, child splitting, insertion and replacement |
| 80–91 | Recursive in-order traversal |
| 93–130 | `BTree<K: order::Ord, V>` and all requested methods |
| 132–176 | Both requested test cases |

The key comparison uses natural operators directly:

```grail
stored := &self.entries[i].key;
if stored < key {
    continue;
}
return (i, stored == key || !(key < stored));
```

The additional ordering-equivalence check accommodates the documented floating-point NaN behavior. Neither manual comparison interface calls nor extra `Copy` or `Clone` bounds are required.

### Verification results

| Test | Result |
|---|---|
| Formatting check | PASS |
| Uncached check, warnings denied | PASS |
| Uncached native build, warnings denied | PASS |
| 50 numeric keys in prescribed permutation | PASS |
| Five overwrites returning correct previous strings | PASS |
| All numeric lookups and strict traversal order | PASS |
| Ten distinct string keys inserted out of order | PASS |
| All string lookups and strict traversal order | PASS |
| Exact stdout comparison | PASS |
| Empty program stderr | PASS |
| Exit status | 0 |

**Actual program stdout:**

```text
OK u64=50 str=10 sorted=true
```

### Exact commands

All shell submissions used `borg.exec` on `archlinux` with the designated work directory and this prefix:

```sh
export SDL_AUDIODRIVER=dummy GRAIL_HOME=/home/shulgin/grail/.work/t31-checkout-dd2774ebc TMPDIR=/home/shulgin/grail/.work/p9-astra-t31/tmp/generic_btree TMP=/home/shulgin/grail/.work/p9-astra-t31/tmp/generic_btree TEMP=/home/shulgin/grail/.work/p9-astra-t31/tmp/generic_btree GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t31/tmp/generic_btree/cache PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" C=/home/shulgin/grail/.work/t31-checkout-dd2774ebc/.work/native/9b69cb4cf7ae6eea3a1ac4b1/grail B=/home/shulgin/grail/.work/p9-astra-t31/_book_rendered TASK=/home/shulgin/grail/.work/p9-astra-t31/tasks/generic_btree/TASK.md
cd /home/shulgin/grail/.work/p9-astra-t31/work/generic_btree || exit 1
```

Initial formatting and checking:

```sh
"$C" fmt main.grl && "$C" check main.grl --no-cache --deny-warnings
```

Output:

```text
ok
```

Final verification:

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/btree"
"$TMPDIR/btree" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr"
printf 'OK u64=50 str=10 sorted=true\n' | cmp - "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
cat "$TMPDIR/stdout"
sha256sum main.grl
ls -A .
```

Final compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t31/tmp/generic_btree/btree
    Finished /home/shulgin/grail/.work/p9-astra-t31/tmp/generic_btree/btree in 0.98s (1 compiled)
```

All commands succeeded.

### Additional stress testing

I created a scratch-only `"$TMPDIR/stress.grl"` using the submitted implementation without its `main()`:

```sh
sed '/^fn main()/,$d' main.grl > "$TMPDIR/stress.grl"
```

I appended an independent Grail assertion harness that inserted 4,096 distinct even-numbered keys in each of three orders: ascending, descending and permuted. It checked:

- Every node holds between one and three keys.
- Internal nodes have exactly one more child than entries.
- All leaves have equal depth.
- Every stored key is returned in strict ascending order.
- Every expected lookup succeeds and every intervening odd-key lookup misses.
- Replacing all 4,096 values returns the correct old values without changing length.
- All invariants still hold after replacement.

The complete scratch test remains in the designated temporary directory. Exact execution commands:

```sh
"$C" check "$TMPDIR/stress.grl" --no-cache --deny-warnings
"$C" build "$TMPDIR/stress.grl" --no-cache --deny-warnings -o "$TMPDIR/stress"
"$TMPDIR/stress"
```

Output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t31/tmp/generic_btree/stress
    Finished /home/shulgin/grail/.work/p9-astra-t31/tmp/generic_btree/stress in 0.66s (1 compiled)
stress OK
```

Exit status 0.

### Newcomer friction report

**Primary category: none — no Grail issues encountered.**

The first complete implementation passed formatting and uncached checking, and the first native build produced the required result. The additional stress test also passed on its first check and build. There were no Grail compiler errors, warnings, runtime failures, confusing diagnostics, required workarounds or identified documentation gaps.

The following documentation was particularly effective for this task:

| Documentation | What it resolved |
|---|---|
| `$B/generics.md:9–19,72–80` | Qualified interface bounds and generic constructors |
| `$B/generics.md:235–248` | Natural comparisons through generic references and total-order equivalence |
| `$B/records-and-vectors.md:35–45` | Recursive child vectors without explicit boxing |
| `$B/records-and-vectors.md:58–76,108–130` | Moving elements during splits and mutating nested vector elements |
| `$B/methods.md:48–55` | Receiver lifetime elision and generic inherent methods |
| `$B/ownership.md:205–218` | Reference comparisons and `mem::replace` |
| `$B/ownership.md:296–314` | Returning and comparing borrowed keys from in-order traversal |
| `$B/bytes-and-text.md:26–38` | Owned string literals and generic string-key borrowing |
| `$B/enums-and-errors.md:349–350` | Non-consuming optional predicates |

In particular, the traversal documentation directly addressed the lifetime pattern necessary for this implementation.

**One non-Grail tooling warning — category: none.** During a documentation search, the Python command-submission wrapper used a non-raw multiline string containing a regex fragment `replace\(`. The wrapper emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The relevant remote search was:

```sh
rg -n 'replace\(|split_off|recursive (struct|type)|recursive.*vector|\.insert\(i|inherent.*generic|elision|lifetime.*self|is_none\(|is_some\(' "$GRAIL_HOME/docs/reference.md" "$B/ownership.md" "$B/generics.md" "$B/views.md" "$B/enums-and-errors.md" "$B/standard-library.md"
```

The search succeeded. Subsequent wrapper submissions used raw strings. This was a Python quoting warning, not a Grail diagnostic; no Grail documentation reference applies.

### Boundary disclosure

All task-file reading, source writing, compilation, execution, testing and filesystem verification took place on `archlinux` through the prescribed remote execution route. No external searches, implementation sources, other tasks, history, agent inspection, delegation, configuration changes or model changes were used.

The runtime was also used for peer discovery and mandatory session-level goal/plan bookkeeping. That bookkeeping is an exception to the literal instruction to use the runtime solely for submitting remote commands; it did not inspect project files, perform project computation or involve another agent.

No supplied input was edited. No build products or scratch files were left in the work directory.
````

### zero_alloc_codec · `01a2c0a3-eba7-7281-ab11-399324f54493`

````markdown
## Handoff: PASS

Implemented and verified the standalone Grail codec on `archlinux`.

**Solution:** `/home/shulgin/grail/.work/p9-astra-t31/work/zero_alloc_codec/main.grl`

The work directory contains only `main.grl` (117 lines, 3,251 bytes).

### Implementation

| Source lines | Implementation |
|---|---|
| 1–18 | Required `Kind`, `Packet`, and `CodecErr` enums, with derived structural equality for `Packet`. |
| 20–55 | `$no_alloc fn encode` with capacity checks before writes and big-endian stores. |
| 57–82 | `$no_alloc fn decode` with checked `Kind::from_u8`, length guards and big-endian loads. |
| 84–90 | Allocation-free round-trip verification, including independent expected wire bytes. |
| 92–112 | All three round trips through a shared stack `[64]u8` buffer and all four required error checks. |
| 114–117 | `$no_alloc fn main()` running verification and printing the required success line. |

Wire formats:

- **Ping:** `01 | u32 BE` — 5 bytes.
- **Data:** `02 | seq:u32 BE | len:u16 BE | tag:u8` — 8 bytes.
- **Ack:** `03 | seq:u32 BE | ok:u8` — 6 bytes, encoding false as `0` and true as `1`.

### Verification commands

Every command used the prescribed exports, working directory and remote host. The following are the exact command bodies after that prefix.

**Formatting and initial check:**

```sh
"$C" fmt main.grl && "$C" fmt --check main.grl && "$C" check main.grl --no-cache --deny-warnings
```

Output:
```text
formatted main.grl
ok
```

Exit status: `0`.

**Final format check, uncached check, uncached build and execution:**

```sh
set -e
nl -ba main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/codec"
"$TMPDIR/codec" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr"
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
cat "$TMPDIR/stdout"
ls -la .
```

Compiler output:
```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t31/tmp/zero_alloc_codec/codec
    Finished /home/shulgin/grail/.work/p9-astra-t31/tmp/zero_alloc_codec/codec in 0.40s (1 compiled)
```

Program stdout:
```text
OK roundtrip=3 errors=4
```

**Exit status: `0`.** Empty program stderr. Byte-for-byte stdout comparison passed.

### Test results

| Test | Result |
|---|---|
| Ping round trip and expected wire bytes | PASS |
| Data round trip and expected wire bytes | PASS |
| Ack round trip and expected wire bytes | PASS |
| Empty input → `TooShort` | PASS |
| Unknown kind 99 → `BadKind(99)` | PASS |
| Two-byte Data → `TooShort` | PASS |
| One-byte output slice → `BufferFull` | PASS |
| Formatting check | PASS |
| Uncached check with warnings denied | PASS |
| Uncached native build with warnings denied | PASS |

### Additional scratch-only boundary tests

I also tested all 19 shorter input lengths and all 19 shorter output lengths across the three variants, unchanged destination bytes on failed encoding, exact-capacity encoding, zero and maximum integer values, and an Ack with `ok: false`.

Exact scratch test generation and execution:

```sh
set -e
sed '/^\$no_alloc fn main()/,$d' main.grl > "$TMPDIR/edges.grl"
cat >> "$TMPDIR/edges.grl" <<'GRAIL'
$no_alloc fn edges(pkt: Packet, wire: &[u8]) {
    mut buf: [8]u8 = [0xaa; 8];
    for i in wire.len() {
        Err(.TooShort) := decode(wire[..i]) else { panic("bad short read"); };
        Err(.BufferFull) := encode(&pkt, &mut buf[..i]) else { panic("bad short write"); };
        assert(buf[..] == b"\xaa\xaa\xaa\xaa\xaa\xaa\xaa\xaa");
    }
    roundtrip(pkt, wire, &mut buf[..wire.len()]);
}
$no_alloc fn main() {
    verify();
    edges(.Ping(0), b"\x01\x00\x00\x00\x00");
    edges(.Data { seq: u32::MAX, len: u16::MAX, tag: u8::MAX }, b"\x02\xff\xff\xff\xff\xff\xff\xff");
    edges(.Ack { seq: 1, ok: false }, b"\x03\x00\x00\x00\x01\x00");
}
GRAIL
cd "$TMPDIR"
"$C" check edges.grl --no-cache --deny-warnings
"$C" build edges.grl --no-cache --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
```

Compiler output:
```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t31/tmp/zero_alloc_codec/edges
    Finished /home/shulgin/grail/.work/p9-astra-t31/tmp/zero_alloc_codec/edges in 0.51s (1 compiled)
```

Exit status: `0`. All additional assertions passed.

### Friction report

**Primary category: none.**

No compiler errors, warnings, confusing diagnostics, implementation limitations, documentation gaps or workarounds encountered. The first implementation passed formatting and checking, and its first native build executed successfully. The additional scratch test also passed on its first attempt.

The following documentation was sufficient for the implementation:

| Feature | Documentation |
|---|---|
| Typed discriminants and checked conversion | `$B/enums-and-errors.md:41–49`; `docs/reference.md:253–266` |
| Named variant patterns and shared-reference payload binding | `$B/enums-and-errors.md:219–227`; `docs/reference.md:539–544` |
| Typed results and nested error patterns | `$B/enums-and-errors.md:173–195,219–227`; `docs/reference.md:1014–1032` |
| Early-return fallback and pattern guards | `docs/reference.md:490–501,994–998` |
| Big-endian loads and stores | `$B/bytes-and-text.md:243–253`; `docs/reference.md:190–200` |
| Fixed arrays and empty slices | `docs/reference.md:163–175,202–204` |
| Slice borrowing and equality | `$B/views.md:114–127` |
| Structural equality | `docs/reference.md:759–765,774–778` |
| Allocation-free assertions and panic literals | `docs/reference.md:1153` |
| Compiler and formatter commands | `docs/reference.md:1765–1773` |

In particular, the checked discriminant conversion worked directly:

```grl
kind := Kind::from_u8(raw) ?? return CodecErr::BadKind(raw);
```

And the nested error-pattern check worked without extra matching or conversion:

```grl
Err(.BadKind(99)) := decode(b"\x63") else {
    panic("expected BadKind(99)");
};
```

Zero-allocation enforcement was verified through Grail's checked `$no_alloc` effect, including the verification helpers and `main`. I did not independently instrument heap allocation.

### Boundary disclosure

No boundary problems encountered. All command execution, source creation, document reading, compilation and testing occurred on the specified `archlinux` peer. Temporary source, binaries and captured output stayed under the assigned `$TMPDIR`. No supplied inputs or checkout files were modified, and no external sources, other tasks, agents, history or prohibited implementation files were consulted.
````

### clib_cli · `01a2c0a3-ebb1-705e-bfce-8dd57f180bdb`

````markdown
## Handoff — `clib_cli` complete

**Result: PASS.** Implemented `main.grl` on `archlinux`. Formatting, uncached checking, uncached native compilation, and all 12 runtime tests passed. No compiler warnings, unexpected failures, or workarounds.

### Final solution

The work directory contains exactly:

| File | Size | Status |
|---|---:|---|
| `main.grl` | 1,015 bytes | New, formatted solution |
| `mini_crc.h` | 562 bytes | Supplied, unchanged |
| `libmini_crc.a` | 1,932 bytes | Supplied, unchanged |

Exact final `main.grl`:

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
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1).context("usage: main FILE")?;
    data := fs::read(&path).context("cannot read file")?;

    // Both calls borrow the byte pointer and length only for the call.
    // mini_stats writes to a separate, non-null record and includes the CRC.
    mut stats: MiniStats;
    status := unsafe { mini_stats(&data, &mut stats) };
    if status != 0 {
        return error(f"mini_stats failed with status {status}");
    }
    fnv := unsafe { mini_fnv1a64(&data) };
    println(
        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    );
}
```

The implementation binds all three C functions directly. It gets CRC32 from the record populated by `mini_stats`, avoiding a redundant CRC calculation. Raw path bytes preserve arbitrary Unix filenames, and recoverable file I/O propagates the underlying error to stderr.

### Exact verification commands

Every remote shell invocation used the required prefix:

```sh
export SDL_AUDIODRIVER=dummy GRAIL_HOME=/home/shulgin/grail/.work/t31-checkout-dd2774ebc TMPDIR=/home/shulgin/grail/.work/p9-astra-t31/tmp/clib_cli TMP=/home/shulgin/grail/.work/p9-astra-t31/tmp/clib_cli TEMP=/home/shulgin/grail/.work/p9-astra-t31/tmp/clib_cli GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t31/tmp/clib_cli/cache PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" C=/home/shulgin/grail/.work/t31-checkout-dd2774ebc/.work/native/9b69cb4cf7ae6eea3a1ac4b1/grail B=/home/shulgin/grail/.work/p9-astra-t31/_book_rendered TASK=/home/shulgin/grail/.work/p9-astra-t31/tasks/clib_cli/TASK.md
cd /home/shulgin/grail/.work/p9-astra-t31/work/clib_cli || exit 1
```

Formatting and compilation:

```sh
set -e
"$C" fmt main.grl
nl -ba main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/main"
```

Compiler and formatter output, excluding the source listing:

```text
formatted main.grl
ok
     Linking /home/shulgin/grail/.work/p9-astra-t31/tmp/clib_cli/main
    Finished /home/shulgin/grail/.work/p9-astra-t31/tmp/clib_cli/main in 1.88s (1 compiled)
```

All commands exited 0. The formatter automatically wrapped the long `println` call. Both checking and building succeeded on the first attempt.

The executable and independent test harness remain in the assigned scratch directory. Exact test command, following the same prefix:

```sh
set -e
python3 -IBS "$TMPDIR/test_cli.py"
ls -la
```

The harness uses Python's `zlib.crc32`, an independently implemented FNV-1a 64-bit calculation, and ordinary byte aggregates as its expected values. It compares the complete success output including the terminating newline, checks stderr separately, and checks process status.

### Runtime results

**Successful reads: 7/7 passed.** Every case returned 0 with empty stderr.

| Input | Bytes | Sum | Min | Max | CRC32 | FNV-1a 64 |
|---|---:|---:|---:|---:|---:|---:|
| Empty file | 0 | 0 | 0 | 0 | 0 | 14695981039346656037 |
| `123456789` | 9 | 477 | 49 | 57 | 3421780262 | 492395637191921148 |
| Single `0xff` | 1 | 255 | 255 | 255 | 4278190080 | 12638352127299873646 |
| Binary, embedded NUL, filename with space | 6 | 649 | 0 | 255 | 1852887396 | 15670376957487746702 |
| Non-UTF-8 filename, extra argument | 3 | 294 | 97 | 99 | 891568578 | 16654208175385433931 |
| Every byte value | 256 | 32640 | 0 | 255 | 688229491 | 4774620800949106213 |
| Multi-megabyte-boundary fixture | 1048579 | 133693803 | 0 | 255 | 1978628388 | 9731110161983403040 |

For example, the exact output for `123456789` was:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

**Expected failure cases: 5/5 passed.** Every case returned status 1, produced empty stdout, and exited normally rather than aborting.

| Input | Verbatim stderr |
|---|---|
| No argument | `error: usage: main FILE` |
| Missing file | `error: cannot read file: no-such-file: not found` |
| Missing non-UTF-8 filename | `error: cannot read file: no-such-\xff: not found` |
| Empty path argument | `error: cannot read file: "": not found` |
| Directory instead of file | `error: cannot read file: .: is a directory` |

The tests also establish that unsigned CRC32 and FNV-1a values above their corresponding signed ranges print correctly.

### Newcomer friction report

**Primary category: none.** I encountered no unexpected errors, compiler bugs, confusing diagnostics, missing documentation, or necessary workarounds during this task.

The following documentation resolved the relevant implementation decisions directly:

| Decision | Documentation consulted | Finding |
|---|---|---|
| Static archive linkage | `$GRAIL_HOME/docs/ffi.md:21–28` | Relative `.a` inputs resolve against the declaring source file. |
| Binding C pointer-plus-length arguments | `$GRAIL_HOME/docs/ffi.md:45–56,71–86` | `&[u8]` supplies both C arguments. The documentation even includes a `mini_crc32` example. |
| Matching the C record | `$GRAIL_HOME/docs/ffi.md:369–389` | `$c struct` provides the required alignment, padding and integer widths. |
| C output record initialization | `$GRAIL_HOME/docs/ffi.md:472–478,501–512`; `$B/ffi.md:46–52,122–131` | `mut stats: MiniStats;` followed by `&mut stats` worked directly. |
| Unsafe call expressions | `$GRAIL_HOME/docs/reference.md:1559`; `$GRAIL_HOME/docs/style.md:430–431` | Small, value-producing unsafe blocks allowed direct status and hash bindings. |
| Raw command-line paths | `$B/host-io.md:20–24,119–133` | `env::arg_bytes(1)` handled missing arguments and non-UTF-8 paths correctly. |
| Recoverable disk I/O | `$B/host-io.md:27–37,61–66` | `fs::read` provides a recoverable error rather than the aborting low-level operation. |
| Error propagation and stderr | `$B/enums-and-errors.md:310–335`; `$GRAIL_HOME/docs/reference.md:999–1002` | `.context(...)?` and `fn main() -> !()` produced the desired process behavior. |
| Handwritten bindings versus generation | `$GRAIL_HOME/docs/style.md:450–452` | Handwritten declarations are recommended for small C interfaces. |

The only formatting change was ordinary automatic wrapping. I do not classify that as friction. The five runtime error messages above were intentional test outcomes, not problems.

### Boundary disclosure

No boundary problems encountered. All project reading, writing, compilation and testing occurred on `archlinux` through the prescribed remote execution interface. I used the supplied compiler and permitted documentation only. No other agents, external searches, implementation sources, history, local workspace tools, or configuration changes were involved.

The checkout and supplied inputs remain untouched. All generated executables, test fixtures and scratch test code are under the assigned `$TMPDIR`; only `main.grl` was added to the work directory.
````
