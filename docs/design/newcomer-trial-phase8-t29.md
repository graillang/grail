# Grail · Gate 5 · Newcomer Trial 29

**Verdict: NOT CLEAN** · Independent blind trial · 2026-12-29 UTC (host clock)  
**Pin:** `0dcf5029405936c51f1d5f0486bfb82ce1a7a2cb` · **Host:** `archlinux` (Linux 7.3.7-arch1-1, x86_64)  
**Coordinator:** `01a2c069-d95c-7c68-afd1-890987fce8c9` · **Compiler:** Grail 0.9.0, prebuilt dev binary · **Grader runtime:** Bun 1.4.5

All four newcomers delivered working programs, and all four passed the pinned grader. **The CLI failed the independent memory check**: a conditional branch in the default native file-read path used an uninitialized value. The same report survived removal of the checksum library and the entire CLI argument path. Separately, the published bounds example does not prove its advertised contract. Either result alone rules out CLEAN.

## 1. Decision and counts

| Submission | fmt / check / build (exit) | Warnings | Official | Independent deep suite | Counted: tester / coordinator |
|---|---:|---:|---|---|---:|
| `http_server` | 0 / 0 / 0 | 0 | PASS | PASS | 1 / 0 |
| `generic_btree` | 0 / 0 / 0 | 0 | PASS | PASS | 1 / 0 |
| `zero_alloc_codec` | 0 / 0 / 0 | 0 | PASS | PASS | 2 / 2 |
| `clib_cli` | 0 / 0 / 0 | 0 | PASS | **FAIL — memory** | 0 / 1 |
| **Total** | **12/12 pass** | **0** | **4/4** | **3/4** | **4 / 3** |

| Origin | doc | limitation | bug | poor-message | Distinct findings |
|---|---:|---:|---:|---:|---:|
| From tester candidates | 3 | 1 | 0 | 0 | 4 |
| Coordinator only | 1 | 0 | 2 | 0 | 3 |
| **Total** | **4** | **1** | **2** | **0** | **7** |

**Controls:** four exact-model completions; zero observed control, isolation, substitution, reconfiguration or read-only violations. The three coordinator findings are included in seven, not added to seven. The CLI memory failure and finding C3 are the same event. The codec's two coordinator findings concern the public guide and a separate language control, not a failure of its submitted codec. Four of four passed the behavioral tests without instrumentation.

**Decision rule.** CLEAN requires every official grade, every deep suite, all three quality checks for all four tasks, intact controls and no verified friction or independent findings. A correct workaround does not erase real friction. Conversely a proposed enhancement, a tester typo, or an expectation refuted by a positive control does not by itself establish a defect. Count one primary category per independent cause. Even excluding all discoverability and floating-point judgments, this is NOT CLEAN.

## 2. Scope, pin and chain of custody

In the commands and file citations below, relative paths start at `$R`; `B/` denotes `$B/` and `D/` denotes `$H/docs/`. Source lines are one-based on this pin or on the final submission. All shell activity, staging, compiler invocations, file operations and grading ran through `borg.exec(..., host="archlinux")`, not on the coordinator's local machine. The following is the replay environment; select a distinct `stage` per task and phase. The first remote invocation already had the exports. `GIT_OPTIONAL_LOCKS=0` was in effect for every Git command.

```sh
export H=/home/shulgin/grail/.work/gate4-0dcf50294/checkout
export C="$H/.work/native/fb951738b2428cda267a2065/grail"
export R=/home/shulgin/grail/.work/p9-astra-t29
export B="$R/_book_rendered"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" GIT_OPTIONAL_LOCKS=0
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMPDIR="$R/tmp/${stage:?choose a fresh stage}"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
mkdir -p "$TMPDIR" && cd "$R"
```

The checkout was never built, cleaned, checked out again, or used for outputs. The compiler binary, including all its pre-existing build products in `$H`, was treated as static input. No attempt to change permissions or clean the pin. The baseline was taken after staging and before launch. The coordinator ran `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain` and `sha256sum "$C"` at preflight. `audit/integrity.py` repeats the Git operations with the same environment, hashes the binary, and walks the full directory tree without following symlinks.

| Checkpoint UTC | HEAD | Porcelain bytes | Compiler | Entries | Added / modified / removed | Public / inputs / handoff OK |
|---|---|---:|---|---:|---|---|
| before · 06:09:08.343 | exact | 0 | exact | 16,306 | baseline | 35 / 6 / — |
| after · 06:14:20.335 | exact | 0 | exact | 16,306 | 0 / 0 / 0 | 35 / 6 / 6 |
| close · 06:29:01.444 | exact | 0 | exact | 16,306 | 0 / 0 / 0 | 35 / 6 / 6 |

All rows use the full pin in the header and these exact SHA-256 values:

```text
compiler        d1fdc8e496ed967c2ae6ba5dc6698c227c123916f4913d61163ceb230ddca42a
sorted lstat    81f6586b08890686a882adc16697a2afcec08a2c94e5f3b6a9bcb3709ba8d26d
input.sha256    7dfd20f3ae5edae6dffd8ff433111abee79fe1b38dcb66e2920639fe08f57cf1
public.sha256   8986fc2400b41fdbb06e7537465251b541b2d8c776ee61f5ea4d645b0568b393
handoff.sha256  dbc62cc13a1ef3a8e2879f1e8002f9ec34b30d2a6884235afe9d5654a8f2dc1e
```

The sorted JSON-lines inventory includes `.` itself, hidden, ignored and tracked entries, and records relative path, device, inode, mode, link count, UID, GID, size, mtime_ns, ctime_ns and symlink target. It omits access time, which reads can update. See `audit/{before,after,close}.{lstat,json,porcelain,delta.json}` and the `*.check` receipts. These are endpoint comparisons supplemented by the command audit, not a claim of continuous kernel tracing.

### Staging

Only the coordinator read `tests/design-completion/newcomer-p5/tasks.json` under `$H` to stage the four `tasks/<id>/TASK.md` files: `# ` + title, blank line, brief, newline. No hints, grader, rules or internal examples were appended. The original C fixture was compiled outside the pin:

```sh
T="$H/tests/design-completion/newcomer-p5"
cc -O2 -c "$T/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs "$R/work/clib_cli/libmini_crc.a" "$TMPDIR/mini_crc.o"
cp "$T/clib/mini_crc.h" "$R/work/clib_cli/"
```

Only the archive and header were initially in the CLI work directory. All three other work directories were empty. Every task got its own private `work/<id>` and `tmp/<id>` with cache `tmp/<id>/cache`. Public surface: all 27 regular rendered `.md` chapters, **0** remaining `{{example:`, `{{source:` or `{{perf:` markers; exactly eight `D/` files: `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md`, `composition-tables.md`. The 35 exact paths and individual digests are in `audit/public.sha256`. All six inputs and final files are inventoried below.

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h

2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
7487cc0f0c938fad93df71b20f7d255d4bb4ea1c9497bdc950727e6ea7d061dd  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
cf16d8cbd17c2e2cd90426046b5285f24d39dc8394b7377ee86adf76fb1800fd  work/generic_btree/main.grl
411c6362024e145d3127f4d1e322b44502671463abf111b8ad2865dc90e257b3  work/http_server/main.grl
ceddddbcfdcd51e11b0509a026e8ec182222060621dc68712626fd9b9e3b2f0a  work/zero_alloc_codec/main.grl
```

## 3. Blindness, sessions and tool audit

One concurrent `asyncio.gather` batch of four fresh direct `borg.spawn_agent` calls; **each** explicitly `provider="openai", model="gpt-6.3-astra", effort="max", speed="standard"`. There were no additional testers, helpers, retries, substitutions or reconfigurations. Four blocking `borg.wait_agent` returns in completion order CLI → codec → tree → server; no polling. No evaluation or tester transcript inspection until all four finished.

| Direct child | Session ID | Model / effort / speed at launch, listing and inspection | Messages / tool calls / remote commands |
|---|---|---|---:|
| `http_server` | `01a2c06a-fdc4-7ade-8f52-3ad27ebe9bfc` | openai/gpt-6.3-astra / max / standard | 30 / 14 / 13 |
| `generic_btree` | `01a2c06a-fdd1-7d3e-8cd9-1b75178c6c5e` | openai/gpt-6.3-astra / max / standard | 28 / 13 / 12 |
| `zero_alloc_codec` | `01a2c06a-fddf-7799-92b6-63af5988de4c` | openai/gpt-6.3-astra / max / standard | 20 / 9 / 9 |
| `clib_cli` | `01a2c06a-fded-7149-ba5e-7413f27e0ad6` | openai/gpt-6.3-astra / max / standard | 18 / 8 / 8 |

`borg.list_agents()` plus `borg.inspect_agent(target=<session_id>, include_tools=True, limit=500)` for **each** showed `completed`. Some tool previews are shortened, so I also resolved the full `runtime_exec` inputs from each session's journal. The 96 messages account for four initial instructions, 44 tool calls, 44 results and four final messages. The difference between 44 and 42 is two goal/plan-only calls. Each returned `final_text` matched the corresponding wait output. Records: `audit/launch.json`, `listing.json` (team subset), `<id>.inspection.json`, `<id>.calls.json`, `<id>.commands` and `<id>.final.md` under `audit/`. Here `<id>` is a task name.

I reviewed the wrappers, commands, embedded shell/Python tests and writes, not just the testers' claims. `audit/review.py` independently checks prompt correspondence, settings, wrapper calls, path and cross-session indicators and decodes the command bodies. The four wrappers use `host='archlinux'`, task-specific absolute working directories and the exports above from the first command. All public document paths and expanded globs were in the 35-file list. The only other project reads were the assigned task and the tester's own files/fixture. Compiler invocation is not a tester source read. No access to implementation paths mentioned by diagnostics or docs, raw templates, designs, tests, tools, changelog, history, other workspaces or prior trials was observed. No local shell calls, inter-tester messaging, outside research, or writes into `$H`. Isolation was by explicit instructions, disjoint directories and audited commands, not OS-level access controls.

Two post-completion coordinator transfers reported a peer link error. No agent was restarted or tasks rerun; the remote audit records were sent in smaller chunks and checked against the session records. A missing `hostname` utility at coordinator preflight was replaced with `uname -n`. Neither was a tester/compiler symptom.

## 4. Quality checks and official grading

`audit/evaluate.py` stores full argv, cwd, tmp, stdout, stderr, status, elapsed time and filesystem events in `audit/<id>-{fmt,check,build,grade}.json`. Quality checks ran in the **handed-off** directories with fresh `tmp/<step>-<id>` roots. For each task, the commands were:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$TMPDIR/exe"
```

| Task | fmt rc | check rc | build rc | Build seconds¹ | Warnings | Work writes / target / cache |
|---|---:|---:|---:|---:|---:|---|
| `http_server` | 0 | 0 | 0 | 1.889 | 0 | 0 / absent / absent |
| `generic_btree` | 0 | 0 | 0 | 0.881 | 0 | 0 / absent / absent |
| `zero_alloc_codec` | 0 | 0 | 0 | 0.488 | 0 | 0 / absent / absent |
| `clib_cli` | 0 | 0 | 0 | 1.937 | 0 | 0 / absent / absent |

¹ Elapsed wall time of the build invocation. `fmt` was silent; all checks printed `ok`; build stderr contained normal linking/finish progress only. The coordinator used Linux inotify on the work directory, stage temp parent of `cache`, and `$R`, with before/after existence checks. No creation, renaming or deletion of `target` or `cache`, no submission writes and no leftover artifacts in these checks. This claim is for the twelve quality commands, not for normal cached tester builds or the grader.

I copied the six files into `grading/<id>` by task. No tester files were replaced by grader outputs. Exact official command per copy, run from that copy with `tmp/grade-<id>`:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$id" --dir "$R/grading/$id" --compiler "$C"
```

Grader SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. The explicit compiler bypasses `buildCompiler()` (line 208). The official CLI grader reconstructs its C inputs (lines 58–68, 147–149); this is why only **copies** were graded. Normal grader caches were confined to the grade temp roots and the two `run` targets to the tree/codec grading copies. Original handoff hashes matched after grading. Official stdout, each **exit 0**, empty stderr:

```text
PASS [http_server]: port=41613, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

## 5. Independent deep-probe receipts

These are my own harnesses and oracles, not the testers' supplemental programs. From `$R`, use `python3 -u probes/<script>.py` with the stage-specific exports in §2. `probes/{server,tree,codec,cli}.{log,rc}` store results. `probes/shared.py` supplies common commands. Reproduction assumes the quality binaries at `tmp/build-<id>/exe`. Edits to exercise additional specializations replaced the entry point only in **probe copies**, never in `work/`.

### Server — PASS · `probes/server.py` · rc 0

The harness used piped `LISTEN`, ephemeral loopback sockets, exact status, CRLF, unique and correct length, connection-close, literal body and EOF. It tested wrong methods/paths, empty and nested echoes, percent and query behavior, arbitrary bytes, one-byte writes, and an exact 32 KiB header. It sent 75 resets, partial headers and truncated declared bodies. After each of three groups of 256 echoes (32 workers), `/proc/<pid>/fd` showed just the original listener socket. While 24 connections awaited their last header bytes, a mixed-case 98,305-byte shutdown POST was withheld; the server still served health and did not answer the POST early. After `bye`, four new connections were refused and all 24 already accepted requests completed in reverse order. A separate pair of idle/stalled clients drained within the deadline. The server exited 0 without residual stdout or stderr. Valgrind 3.25.1 `--tool=none --track-fds=yes` independently reported only three inherited descriptors after ten health requests and shutdown.

```text
LISTEN 38205
framing, routes, 32 KiB exact, byte fragments OK
round 0 sockets 1
round 1 sockets 1
round 2 sockets 1
75 abrupt/short inputs, 768 echoes /32 workers, listener only
live during POST, rejected 4 connections after bye, completed 24 in flight
exit 0 b'' b''
LISTEN 40847
bounded drain 3.021
exit 0 b'' b''
LISTEN 33233
exit 0 b'' b''
```

The initial and repeated runs agree (`server-first.log`, `server.log`). No claim of full dynamic heap verification for this executable: the **additional** Memcheck tool could not redirect `memcmp` in the stripped system loader for this dynamically linked binary and stopped before program entry (`probes/http/server.mem`). No loader packages were installed. This did not affect the native descriptor tests or Valgrind's separate FD tracing. The other three quality binaries were statically linked.

### B-tree — PASS · `probes/tree.py` · rc 0

The original stdout matched `OK u64=50 str=10 sorted=true\n` byte for byte with no stderr. The implementation (`work/generic_btree/main.grl:6–7,26–81,84–121`) uses degree two, owned recursive nodes, a median lift, direct `<`/`==`, a borrowed lookup, and replacement by `mem::replace`. No auxiliary map or manual comparison helper. In the independent harness I inserted 16,384 distinct keys per order (ascending, descending, alternating extremes and a modular permutation), then performed 32,768 overwrites per order against an independent indexed oracle. Checked missing keys, old values, length, each lookup, traversal and value pairing. The validator recursively checked strict ancestor bounds, occupancy 1–3, arity, equal leaf depth and total node-key count during growth and after replacement. Also tested 3,000 owned UTF-8 string key/value pairs with replacement, and lifetime allocation counts before/after dropping all trees.

```text
Dev and release (both rc 0):
mode=0 n=16384 height=13
mode=1 n=16384 height=9
mode=2 n=16384 height=12
mode=3 n=16384 height=9
string/string=3000 live=0->0
```

`task::containment_stats().live_allocations` is documented in `D/reference.md:1383–1384`. The smaller Memcheck build (256 keys per order plus all strings) returned 0, zero errors, three inherited FDs. Initial harness mistake: passing an owned f-string to `get(&K)` produced accurate E0004; using a bound local and `&lookup` fixed only my harness (`tree-harness-v1.log`).

### Codec — PASS · `probes/codec.py` · rc 0

Original stdout exactly `OK roundtrip=3 errors=4\n`, empty stderr. `work/zero_alloc_codec/main.grl:1–23,25–82,84–120` supplies the exact enums, signatures, checked tag conversion, pre-write guards and annotated stack-buffer tests. `probes/codec/wire.grl` kept the codec and added an entirely `$no_alloc` test path. A division/remainder oracle, independent of the endian built-ins, covered all **65,536** `u16` lengths, varied 32-bit sequences and tags, 512 further Ping/Ack pairs, and zero/maximum examples. Every shorter frame and output capacity was checked, with canaries, nonzero slice offset, exact and extra capacity and post-frame bytes. All 253 unassigned kinds × eight lengths preserved the offending byte. All 256 Ack byte representations followed the implementation's policy. Dev/release both printed `codec stress OK`, rc 0. Reduced Memcheck run: 0 errors, 3 inherited FDs.

Static check: `"$C" check --no-cache --report effects --json "$R/work/zero_alloc_codec/main.grl"` → `probes/claims/effects.json`. A growing vector negative control (`grow.grl:2`) failed E6221. Valgrind's malloc summary alone is **not** an oracle for Grail's own allocator. I therefore traced calls (`probes/codec/{codec,subset,tree}.cg`): the original codec and reduced additional suite executed both `encode` and `decode`, with no matched `rt_alloc`, `rt_alloc_*`, `rt_new`, growth or slow-push entry. A tree positive control hit `rt_alloc_unzeroed`, `rt_new`, `rt_grow_raw`, etc. A preliminary overly broad regex matched `rt_allocator_lock`/`unlock` as if they allocated; I corrected the classifier, checked the actual symbols and reran (`codec-harness-v1.log`, `codec.log`).

### C CLI — FAIL (memory only) · `probes/cli.py` · rc 1

Original archive and original quality binary. I compared the complete newline-terminated output against Python byte statistics, `zlib.crc32`, and an independent 64-bit FNV-1a loop. **32/32** success cases plus one symlink passed, including repeated randomized lengths around block boundaries, an extra argument, dash names, UTF-8, raw invalid UTF-8, spaces/control characters, all byte values, empty, and a 255-byte name. A 16,843,013-byte case forced the sum past 32 bits. Eight errors (no argument, empty, invalid-byte missing name, directory, overlong component, missing parent, symlink loop, non-directory parent) exited 1 with empty stdout and clear stderr. A separate synthetic C library returned −1 from `mini_stats` and would trap if FNV were called; the copied CLI instead returned 1 and `error: mini_stats failed`. No synthetic library was used to grade or diagnose the original.

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=16843013 sum=4294967934 min=1 max=255 crc=2904892604 fnv=1890881456235584989
noarg valgrind rc 1 errors 0 fd=3/3 inherited
empty valgrind rc 87 errors 1 fd=3/3 inherited
data valgrind rc 87 errors 1 fd=3/3 inherited
missing valgrind rc 87 errors 1 fd=3/3 inherited
```

`87` is the specified Memcheck **error exit**, not an uninstrumented process status. The suite returns 1 for the recorded memory errors. See C3 for the independent reduction and build-mode comparison.

## 6. Reproduction and adjudication

`bash probes/citations.sh` searches only paths from the public manifest and prints numbered context. `bash probes/replay.sh` replays the original search commands, including the distinction between Python string escapes and the displayed shell regex. `python3 probes/claims.py` creates the controls below under `probes/claims/`; its per-case JSON files contain exact argv, stdout, stderr and return codes for check, build and execution. Unsuccessful **controls** here were deliberate unless otherwise identified; none were failures of a tester's quality commands.

### Counted tester findings

**T1 · doc · server · byte-view operations are absent from the book's method guide.** `B/bytes-and-text.md:136–146,199–205` lists the everyday and remaining string methods, explains borrowed splits, but omits both optional operations the tester sought. `work/http_server/main.grl:27,42,82` uses them. Reproduction from `$R`:

```sh
rg -n 'split_once|strip_prefix' "$B"/*.md             # no matches (1)
rg -n 'split_once|strip_prefix' "$H/docs/reference.md" # 215–216 (0)
cd "$R/probes/claims"
"$C" check --no-cache operations.grl
"$C" build --no-cache operations.grl -o "$TMPDIR/ops" && "$TMPDIR/ops"
```

The full signatures are correct in `D/reference.md:214–220`. `operations.grl:7–12` checks explicit optional byte-view types, one split leaving `b"b:c"`, and both no-match paths; all exit 0. The issue is the real detour from a broad method inventory with no pointer to these operations, **not** absence from the public set. Count both methods once. Add them or link to that reference paragraph.

**T2 · limitation · tree · equality is not reflexive over all `Ord` keys.** `B/generics.md:243–248` and `D/reference.md:134,766` document the policy. `work/generic_btree/main.grl:26–31,102–105` uses generic `<` to find the slot, then `==` to detect the same key. The newcomer had to choose a policy and added a reflexivity assertion. Reproduce in `$R/probes/claims` (disable core files for the intentional assertion):

```sh
ulimit -c 0
"$C" build --no-cache nan.grl -o "$TMPDIR/nan" && "$TMPDIR/nan"
"$C" build --no-cache nan_tree.grl -o "$TMPDIR/nan_tree" && "$TMPDIR/nan_tree"
```

`nan.grl:2–11` compares a finite value with a quiet NaN, NaN with itself, and the two signed zeros. The first pair also distinguishes a concrete IEEE `<` from comparison under a generic `Ord` bound:

```text
direct: x<nan=false, nan<x=false, nan==nan=false
generic: a<b=true, b<a=false, eq=false, less=true, reverse=false
generic: a<b=false, b<a=false, eq=false, less=false, reverse=false
generic: a<b=false, b<a=false, eq=true, less=false, reverse=false
```

The probe using the **unchanged tree implementation** accepts signed-zero replacement but `nan_tree.grl:129` reaches the guard at `104:9` → `error: assertion failed`, SIGABRT (subprocess −6). This is the submitter's deliberate guard, not a compiler crash. `bash probes/edges.sh` also builds `nan_equiv.grl` and `nan_map.grl:26–31,123–135`: using ordering equivalence in the already located slot allows two different NaN bit patterns to overwrite a single key and survive splits, with ordinary operators only (rc 0). Thus it is **not** impossible to support NaNs, and both requested types work. Count the narrower, documented limitation once: the `Ord` bound does not make `==` a same-key relation for all accepted types. Using equality alone requires a domain restriction or extra equivalence logic. It affected the actual generic implementation. No separate doc, diagnostic or tree-task failure.

**T3 · doc · codec · missing endian search vocabulary.** No case-insensitive occurrence of `endian` anywhere in the 35-file surface (`cut -c67- audit/public.sha256 | xargs rg -ni endian` produces no matching lines). `B/bytes-and-text.md:241–250`, `B/cheatsheet.md:151` and `D/reference.md:190–200` use “byte-order” and `_be`/`_le` without expanding the suffixes. A newcomer following the exact “big-endian” term in `tasks/zero_alloc_codec/TASK.md:5` needs to guess the convention. The claims probe `operations.grl:2–6` confirms the functions work: `be=16909060 le=67305985` for `01 02 03 04`.

I did **not** accept the search narrative uncritically. Replay of the handoff's shell regex (`probes/endian-user.txt`) finds the methods directly via `_be\b`. The original non-raw orchestration string had turned `\b` into backspace, so the actual search (`probes/zero_alloc_codec.search`) found the cheatsheet but not those signatures. That extra miss is a Python error, not another Grail finding. The independent absence of the assignment's standard vocabulary and suffix definitions is genuine discoverability friction. Add “big-endian (`_be`) / little-endian (`_le`)” in the dedicated section. This would not by itself correct C1's inaccurate translation.

**T4 · doc · codec · the length-only proof is false at a variable offset.** `B/cheatsheet.md:172` says the guard below lets `data.load_u32_le(at)` be proved in a `$no_panic` function. `B/bytes-and-text.md:248–250` and `D/reference.md:199–200` correctly require room at the offset as well. In `probes/claims/length.grl:1–4`:

```grl
$no_panic fn read(data: &[u8], at: u64) -> u32? {
    if data.len() < 4 { return None; }
    Some(data.load_u32_le(at))
}
```

`cd "$R/probes/claims"; "$C" check --no-cache length.grl` → exit 1, stdout:

```text
error[E6221]: `$no_panic` function `read` can fail: it calls read -> load_u32_le
 = a callee leaves a runtime check, so the whole chain has to be check-free
 --> length.grl:3:29
  |
3 |     Some(data.load_u32_le(at))
  |                             ^
  |
  = help: the effect of `load_u32_le` is inferred; it does not declare `$no_panic`
```

Four bytes at offset one would need a fifth byte. `offset0.grl:3` uses constant 0; `both.grl:3–4` adds `if at > data.len() - 4 { return None; }` after the minimum-length guard. The same check, native build and run each exit 0 on both controls. `B/refinements.md:291–293` explains the residual runtime check. The diagnostic names the call, check and inferred effect; an explicit offset hint would help, but this is not a second false diagnostic. Fix the example, not the sound refusal.

### Coordinator-only findings

**C1 · doc · codec · Rust-to-Grail row has no equivalent little-endian load.** `B/cheatsheet.md:118,151` puts Rust `x.to_be_bytes(), u32::from_le_bytes(b)` opposite Grail `b.load_u32_be(0), b.store_u32_be(0, x)`. Even if read as unordered examples, both Grail calls are big-endian and neither performs the listed little-endian read. Reuse `operations.grl:2–6` above: `store_u32_be(0, 0x01020304)` writes `01 02 03 04`, but the listed BE load returns 16,909,060 rather than 67,305,985 for the LE interpretation. In the Rust column's order, show `b.store_u32_be(0, x)` (into a four-byte destination) and `b.load_u32_le(0)`. This is incorrect translation, distinct from search terminology or the proof guard.

**C2 · bug · codec-adjacent control · a read-only emptiness query changes promised static storage into a heap allocation.** `B/refinements.md:283–286` explicitly says a never-mutated constant vector such as `[]u8[1, 2]` lives in static storage and is accepted under `$no_alloc`. `B/records-and-vectors.md:60` lists `len` and `is_empty` as count queries. `python3 probes/matrix.py` writes the exact controls and checks them. In `probes/claims/literal/a01.grl:1–4`:

```grl
$no_alloc fn main() {
    a := []u8[1, 2];
    assert(!a.is_empty());
}
```

`cd "$R/probes/claims/literal"; "$C" check --no-cache a01.grl` and `"$C" build --no-cache a01.grl -o "$TMPDIR/a01"` both exit 1:

```text
error[E6221]: `$no_alloc` function `main` performs a heap allocation: it calls main -> rt_new -> rt_alloc_unzeroed
 = this vector literal allocates on the heap: an untyped `[..]` literal is a `[]T`; declare `x: [N]T = [..]` for a fixed stack array
 --> a01.grl:2:15
  |
2 |     a := []u8[1, 2];
  |               ^
```

Replacing just line 3 with `assert(a.len() > 0);` (`a00.grl`) passes check/build/run. Indexing and slicing also pass, as does `is_empty()` on a byte-string view; the same split occurs on a three-element typed vector. Untyped vectors are a separate, properly rejected case. I removed only the effect annotation in copies to distinguish a checker false positive from an actual allocation:

```sh
for s in a00 a01; do
  sed 's/^\$no_alloc //' "$s.grl" >"${s}_run.grl"
  "$C" build --no-cache "${s}_run.grl" -o "${s}_run"
  valgrind --enable-debuginfod=no --tool=callgrind --callgrind-out-file="$s.cg" \
    --log-file="$s.cal" "./${s}_run"
  rg 'fn=.*rt_(alloc|new|free|grow|push)' "$s.cg"
done
```

`a00.cg`: allocator locking only. `a01.cg`: `rt_new`, `rt_alloc_unzeroed`, `rt_grow_raw`, `rt_free` among others. This is actual native allocation behavior contrary to the documented constant case; **not** a bypass of `$no_alloc`. The message's generic “untyped” suggestion is ill-suited to the explicit `[]u8` form. I count the behavior, contradictory promise and associated hint once, not as three issues. The submitted codec uses a fixed array, not this vector.

**C3 · bug · CLI · uninitialized conditional in the default compiled `fs::read` path.** `work/clib_cli/main.grl:18–19` obtains a byte path and calls `fs::read`, as prescribed by `B/host-io.md:22,61–66,119–138`. The first C call is not until line 23. The following default native build emitted correct file statistics but failed the memory invariant. From `$R`:

```sh
valgrind --enable-debuginfod=no --track-origins=yes --track-fds=yes \
  --error-exitcode=87 "$R/tmp/build-clib_cli/exe" "$R/work/clib_cli/mini_crc.h"
# Same fault, without arguments, C, a static archive, an output slot or checksum logic:
cd "$R/probes/claims"
"$C" build --no-cache plain_read.grl -o "$TMPDIR/plain_read"
valgrind --enable-debuginfod=no --track-origins=yes --error-exitcode=87 "$TMPDIR/plain_read"
```

The second program reads a fixed file relative to this working directory (`plain_read.grl:3`):

```grl
use fs;
fn main() -> !() {
    data := fs::read(b"plain_read.grl").context("cannot read file")?;
    assert(!data.is_empty());
}
```

Reduced diagnostic (`probes/claims/plain_read.orig`, default rc 87):

```text
==2444200== Conditional jump or move depends on uninitialised value(s)
==2444200==    at 0x2A527C: rt_view_free (runtime.grl:3579)
==2444200==    by 0x2C83B8: f_host_open (runtime.grl:12200)
==2444200==    by 0x322158: f_2_fs_read (fs.grl:589)
==2444200==    by 0x2954FA: f_4_main_main (plain_read.grl:3)
==2444200==    by 0x3498F8: ??? (plain_read.grl:0)
==2444200==  Uninitialised value was created by a stack allocation
==2444200==    at 0x322016: f_2_fs_read (fs.grl:588)
==2444200==
```

The corresponding submitted path is `main.grl:19 → fs.grl:589 → runtime.grl:12200 → runtime.grl:3579`, with a stack origin at `fs.grl:588` (`probes/cli/data.mem`). These internal filenames/lines come from emitted debug information, **not** from consulting those sources. The branch in the reduced executable compares a loaded word before a view to a marker. Memcheck reports an undefined value in the comparison; the same result holds with expensive definedness checks. No proof of a leak, wrong digest, crash or misbehavior in the C fixture is claimed. This is a reproducible initialized-memory failure, not a claim about a particular source-level implementation fix.

| Control | Default dev | `--fast` | `--release` |
|---|---:|---:|---:|
| Rebuilt submission reading the same header | 87 (one error) | 0 | 0 |
| Five-line `fs::read` reduction | 87 (one error) | 0 | 0 |

`python3 probes/contrast.py` and `probes/contrast/{dev,fast,release}.mem` give the first row; `probes/claims/plain_read.{default,expensive,fast}.mem` and `plain_release.mem` give the second. For each comparison change only build mode before running the same Valgrind invocation. All three original-program builds printed `bytes=562 sum=46581 min=10 max=125 crc=2871845383 fnv=281504733986520642`. On the quality binary the usage-only path, which never calls `fs::read`, gave the intended exit 1 and zero memory errors. Repeated inputs and compiler modes are one finding.

### Complete disposition of remaining observations

- **Server 1, 2, 4 and 5 — none.** Task scope and listener borrow (`main.grl:100–112`, `B/concurrency.md:440–459,508–522`), shutdown before acknowledgement (`31–34`, `B/standard-library.md:80–86,95–115,121–134`), unbuffered print (`103`, same chapter `432–434`) and shared deadline (`49–60,62–97`, same chapter `88–93,242–260`) are supported by the successful build, pipe, timeout, overlap, refusal, drain and live-FD checks. The tester consolidated duplicate elapsed-time logic; that was self-authored repetition. Item 3 is T1; item 6 is addressed below.
- **Server scope.** `probes/contrast.log` records `/health?x=3`, raw `%2F` and empty echo behavior, a 32,768-byte header success versus connection reset at 32,769, and empty response on invalid content length. The extra-byte reset ended the first exploratory script (`contrast-v1.log`); the completed observation explicitly records, rather than suppresses, the reset. A chunked POST header followed by EOF was acknowledged without waiting for chunks. There is no chunk decoder or blanket HTTP conformance claim. These are boundaries of this submitted one-request, connection-close implementation, not evidence that Grail cannot handle them. I tested the stated routes, response framing, concurrency, shutdown and linear handles, not unspecified oversized/malformed-body behavior. `main.grl:105` ends acceptance on any error; no independent transient-accept fault was induced. Timeout and write-error policy (`7,14,55–59`) is visible, not evidence of a failed required response.
- **Tree 1 and 2 — none.** Real non-copy keys and values, natural comparisons, recursive vectors, split-off, median pop and replacement passed independent behavioral and lifetime checks. See `B/generics.md:100–118,235–248`, `B/records-and-vectors.md:35–76`, `B/ownership.md:215–223` and §5.
- **Tree 3 — not sustained as a doc defect.** `B/closures.md:282–289`, `D/reference.md:744–749` and `D/style.md:321–324` allow the reported `&mut visit`. In `probes/claims/borrow.grl:1–3` the already borrowed recursive argument is literally `walk(depth - 1, &mut visit)`; `forward.grl` passes `visit`. Both `"$C" check --no-cache <file>`, `"$C" build --no-cache <file> -o <out>` and execution passed, including repeated mutation of captured state. `reborrow_tree.grl:74,79` also substitutes `.walk(&mut visit)` at both recursive sites of the actual tree while retaining the outer borrow at 119. It printed the required success line, exit 0. No forced distinction or undocumented workaround; a fuller example would be optional. Tree 4 is T2; tree 5 is below.
- **Codec 3 — none.** The brief lists scalar fields, not a data payload, trailing-byte policy or noncanonical boolean rejection. The implementation uses field order, serializes `len` without an extra payload, allows trailing bytes and treats any nonzero Ack byte as true (`main.grl:35–53,63–81`). My exhaustive/extra-byte controls confirm those choices. There is no contradictory required wire behavior. Codec 1 and 2 are T3/T4.
- **Server 6, tree 5, codec 4 — none.** `probes/replay.sh` runs Python's compilation of the recorded orchestration strings and repeats the reviewed read-only `rg` commands. It reproduced invalid-escape warnings for `\(`, `\(` and `\$`, respectively, and each remote search returned 0 (`probes/replay.log`). These are host-language string escapes, not Grail warnings. The impact of the separate `\b` interpretation is recorded in T3.
- **CLI — no tester candidate.** The original submission reverified the byte-slice ABI and out-slot handling (`D/ffi.md:71–86,225–232,369–397,472–512`), relative archive linking (`D/ffi.md:21–28`), lossless argument paths, typed errors (`B/host-io.md:20–37,59–66,119–138`) and fallible entry point. Empty and invalid-byte paths, decimal `u64`, failure reporting and FFI status handling were independently exercised. The private control C stub was compiled only after handoff under `probes/cli/`. C3 was not reported by the tester.

## 7. Evidence and handoff policy

`audit/input.sha256`, `audit/public.sha256` and `audit/handoff.sha256` can be checked from `$R` using `sha256sum -c`. For the complete reviews and logs use the named files under `audit/` and `probes/`; compiler stdout and stderr were retained separately in quality/grade JSON. The primary deep scripts are `server.py`, `tree.py`, `codec.py` and `cli.py`. Additional controls (`claims.py`, `matrix.py`, `edges.sh`, `replay.sh`, `citations.sh`, `contrast.py`) are diagnostic, not extra testers. The evidence includes expected failures and investigation logs. No submitted source was corrected, reformatted or otherwise rewritten by the coordinator.

The following four records are verbatim `inspect_agent.final_text`, each confirmed in its `wait_agent` return. The surrounding four-backtick fences and labels are editorial; the UTF-8 bytes between them are the complete original handoffs. Their judgments are not the coordinator's verdict.

### Appendix 1 · `http_server` · verbatim (10,179 bytes)

SHA-256 `bb01fdfc9772fa8e71256f38ad052c25c0216e6cf40932f4938709c96e1ffa46`

````markdown
## Handoff: HTTP/1.1 Server with Graceful Shutdown

**Implemented, formatted, compiled, and tested successfully.**

Submission:
`/home/shulgin/grail/.work/p9-astra-t29/work/http_server/main.grl`

The submission directory contains exactly one file, `main.grl` (112 lines, 3,578 bytes). It was initially empty. The assignment is untouched, and there are no build products in the submission directory.

### What works

| Requirement | Result |
|---|---|
| Bind `127.0.0.1:0` | Pass |
| Immediately print `LISTEN <port>` | Pass |
| Concurrent connection handling | Pass |
| `GET /health` → `200 OK`, `ok` | Pass |
| `GET /echo/<msg>` → `200 OK`, message | Pass |
| `POST /shutdown` → `200 OK`, `bye` | Pass |
| Other routes → `404 Not Found`, `not found` | Pass |
| Correct `Content-Length` and `Connection: close` | Pass |
| Refuse new connections during shutdown | Pass |
| Complete already accepted requests during shutdown | Pass |
| Clean process exit with status 0 | Pass |
| Linear stream and listener cleanup | Pass |

The implementation uses `socket::Listener`, `task_scope`, and a separate spawned task owning each accepted stream. Each stream has a deferred close. The shutdown handler calls `listener.shutdown()` before sending its acknowledgement, waking the accept loop without cancelling other handlers. The enclosing scope waits for those handlers before the listener is closed.

Request parsing handles fragmented headers, counts response bytes rather than characters, and drains declared request bodies. A three-second total read deadline prevents stalled clients from indefinitely delaying shutdown.

## Exact verification commands

All shell commands ran through the specified remote `borg.exec` configuration and exact environment prefix.

The initial formatting and check:

```sh
"$C" fmt main.grl && "$C" check main.grl --deny-warnings
```

Initial build:

```sh
"$C" fmt --check main.grl && "$C" build main.grl --deny-warnings -o "$TMPDIR/server"
```

After consolidating the duplicated read-deadline logic, I ran:

```sh
"$C" fmt main.grl &&
"$C" fmt --check main.grl &&
"$C" check main.grl --deny-warnings &&
"$C" build main.grl --deny-warnings -o "$TMPDIR/server" &&
python3 -B "$TMPDIR/test.py" "$TMPDIR/server"
```

Final independent, uncached check and directory inspection:

```sh
"$C" fmt --check main.grl &&
"$C" check main.grl --no-cache --deny-warnings &&
nl -ba main.grl &&
ls -la
```

Every command succeeded with exit status 0.

The first check completed in 1.50 seconds and the initial build in 1.51 seconds. The final incremental check completed in 0.12 seconds and build in 0.13 seconds. The final uncached check reported `ok`.

## Runtime tests

I wrote an independent raw TCP test harness in the authorized private scratch directory:

`/home/shulgin/grail/.work/p9-astra-t29/tmp/http_server/test.py`

It can be rerun with:

```sh
python3 -B "$TMPDIR/test.py" "$TMPDIR/server"
```

The harness starts fresh server processes, reads the announcement from piped stdout, verifies complete response bytes and EOF, checks process status, and rejects unexpected stderr output.

Tests included:

- All required routes and multiple incorrect methods and paths.
- Empty echo messages, nested paths, percent-encoded text, query strings, multibyte UTF-8, and raw non-UTF-8 message bytes.
- Exact status line, CRLF framing, declared content length, connection-close header, body and EOF.
- An incomplete request held open while another request completes.
- Shutdown while an earlier request is incomplete, followed by verification that new connections are refused and the earlier request can still finish.
- 300 echo requests across 24 concurrent client workers while 20 additional requests are partially transmitted.
- Completion of all 20 partial requests after shutdown.
- Early disconnects, incomplete headers, and connection resets.
- A request transmitted one byte at a time.
- A request filling the 32 KiB header buffer exactly.
- A fragmented 70,000-byte POST body with mixed-case `Content-Length`.
- Idle and partially transmitting clients during shutdown.

**Exact final runtime test output:**

```text
LISTEN 39335
routes, framing, EOF passed
overlap, shutdown, refusal and drain passed
clean exit 0
LISTEN 42917
300 echoes over 24 workers while 20 were incomplete passed
20 late completions passed
clean exit 0
LISTEN 42861
early EOF, incomplete headers and peer reset passed
single-byte sends and 32 KiB header passed
split 70,000-byte body, mixed-case header passed
clean exit 0
LISTEN 36475
idle and stalled client timeout passed, 3.020 s
clean exit 0
```

The earlier implementation also passed the complete suite before the deadline refactoring.

## Friction report

### 1. Grail compilation and ownership checking — **none**

The first complete implementation formatted, type-checked with warnings denied, built, and passed its initial runtime tests without requiring any compiler-error-driven changes.

The subsequent refactoring also compiled and passed on its first attempt.

There were **no Grail compiler errors, warnings, runtime aborts, unsuccessful Grail builds, or failed test assertions** to report.

In particular, I expected that borrowing the listener into the scope and then into spawned handlers while moving linear streams might require some experimentation. The documented syntax worked directly:

```grail
task_scope([&listener] |scope| {
    while Ok(stream) := listener.accept(0) {
        scope.spawn([move stream, &listener] || {
            handle(stream, &listener).ignore();
        });
    }
});
```

Relevant documentation:

- `concurrency.md:440–459`: scope lifetime and automatic joining.
- `concurrency.md:508–522`: captures and shared borrows into tasks.
- `reference.md:1353–1362`: structural task and capture rules.
- `standard-library.md:159–183`: deferred linear stream cleanup.

### 2. Selecting a shutdown mechanism — **none**

The documentation offers several approaches: individual task cancellation, nested scopes and cancellation, timed acceptance with a flag, and listener shutdown.

The considerably simpler `listener.shutdown()` approach was directly suitable here. The documentation explains that it interrupts pending acceptance without releasing the descriptor and without cancelling accepted client streams. This was confirmed by the runtime tests.

Relevant documentation:

- `standard-library.md:80–86, 95–115, 121–134`.
- `concurrency.md:462–471, 504–505`.
- `reference.md:1405–1411`.

No workaround was required.

### 3. Finding the exact byte-processing APIs — **doc**

Minor discoverability friction rather than incorrect documentation.

The rendered bytes chapter explains `find`, `split`, byte views, and raw byte formatting well, but I needed the language reference to find the convenient `split_once` and `strip_prefix` signatures, particularly their optional byte-view return types.

Relevant documentation:

- `bytes-and-text.md:136–146, 199–205, 221–228`.
- `reference.md:214–220`.

The reference resolved this fully. A short mention of `split_once` and `strip_prefix` in the rendered bytes chapter's everyday-methods overview would make this task more straightforward for a newcomer.

### 4. Flush semantics — **none**

I specifically checked whether Grail requires an explicit stdout flush. `standard-library.md:432–434` explains that `print` and `println` use unbuffered writes.

Consequently, no flush API or workaround was necessary. The harness successfully read each announcement through a pipe before sending a request.

### 5. Duplicate deadline logic in my first implementation — **none**

My first implementation repeated the elapsed-time calculation in the header and body read loops. This was my own code-quality issue, not a language or compiler issue.

I extracted `read_more` in the final implementation, sharing one monotonic deadline across all reads.

Relevant documentation:

- `standard-library.md:242–260`: monotonic time and `elapsed_ms`.
- `standard-library.md:88–93, 121–129`: socket read timeout behavior.

The refactoring did not change the observed test results.

### 6. Orchestration string escaping warning — **none**

One documentation-search orchestration call used a non-raw Python string containing the regular expression escape `\(`. The remote search itself succeeded, but the orchestration runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The relevant remote search was:

```sh
rg -n "(starts_with|split_once|strip_prefix|index_of|find\(|slice eq|equals|ascii|trim\(|ends_with|parse_u64|u64::parse)" "$B/standard-library.md" "$H/docs/reference.md"
```

I used raw Python strings for subsequent orchestration calls. This was my quoting mistake, unrelated to Grail or its documentation.

## Scope and limitations

For completeness, this is a standalone implementation of the requested routes, not a general-purpose HTTP framework.

- Request headers are bounded at 32 KiB.
- Requests have a three-second total read budget; response writes also have a timeout.
- Echo preserves the path suffix without percent-decoding and excludes the query string.
- The parser supports `Content-Length` request bodies, not chunked transfer decoding.
- It handles one request per connection, consistent with the required `Connection: close`.
- An accept error ends the accept loop. This covers the documented shutdown wakeup; I did not implement recovery from unrelated transient listener errors.
- Linear cleanup was verified through Grail's checker, explicit ownership paths, repeated connection tests, EOF checks, and clean process exits. I did not perform separate external descriptor or heap instrumentation.

**Final assessment:** The requested server is implemented and verified. I found no Grail compiler or runtime bugs, no poor compiler diagnostics, and no blocking language limitations during this assignment. The only minor Grail-facing friction was locating two byte-processing methods in the reference rather than the introductory chapter.
````

### Appendix 2 · `generic_btree` · verbatim (8,414 bytes)

SHA-256 `052b4412cb8a23923b2299fa49c02f3a68eeea0a736e46452c4d9376bb0bcb63`

````markdown
## Handoff — complete

**Submission:** `/home/shulgin/grail/.work/p9-astra-t29/work/generic_btree/main.grl`

The program is implemented, formatted, compiled, and tested successfully. The submission directory contains only `main.grl` (179 lines, 5,274 bytes). It was initially empty. The assignment is unchanged, and all build products and supplemental tests are in the designated private scratch directory.

### What works

- A genuine generic `BTree<K: order::Ord, V>` with minimum degree 2 (a 2-3-4 tree).
- `new()`, `len()`, `insert()`, `get()`, and callback-based `in_order()` traversal.
- Recursive, owned nodes with bottom-up splitting, median promotion, and root growth.
- Natural `<` and `==` comparisons on generic keys, without manual interface calls or additional `Copy` or `Clone` bounds.
- Value replacement returns the previous owned value without changing the tree's length.
- No dependency on an existing B-tree implementation, unsafe code, or external packages.

The required program produces exactly:

```text
OK u64=50 str=10 sorted=true
```

**Exit status:** 0. **Stdout:** 29 bytes, including the final newline. **Stderr:** 0 bytes.

### Commands and verification

All shell operations used the specified remote `archlinux` host, working directory, environment prefix, and exact `$C` compiler. The following commands are shown after that common prefix.

The first complete implementation passed its initial check:

```sh
"$C" check main.grl --deny-warnings
```

Formatting, checking, building, and execution:

```sh
set -e
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/tree"
"$TMPDIR/tree"
ls -la .
```

Exact-output verification:

```sh
set -e
printf '%s\n' 'OK u64=50 str=10 sorted=true' > "$TMPDIR/expected"
"$TMPDIR/tree" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
wc -c "$TMPDIR/stdout" "$TMPDIR/stderr"
```

Final uncached verification:

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
ls -la .
```

All commands succeeded. The checks reported `ok`; formatting checks produced no differences. There were no Grail compiler warnings or error diagnostics.

### Tests

**Required tests in `main.grl`:**

| Test | Result |
|---|---|
| Empty numeric tree has length zero | Pass |
| Insert 50 numeric keys using `(i * 37 + 13) % 50` | Pass |
| Fresh insertions return `None` | Pass |
| Overwrite keys 0, 10, 20, 30, and 40, checking previous strings | Pass |
| Length remains 50 after overwrites | Pass |
| Verify all 50 numeric lookups, including updated values | Pass |
| Numeric traversal yields exactly 0 through 49 in order | Pass |
| Insert 10 distinct string keys out of order | Pass |
| Verify all ten string lookups and their values | Pass |
| Verify strictly sorted string traversal and associated values | Pass |
| Missing numeric and string keys return `None` | Pass |
| Exact stdout and successful exit | Pass |

**Additional scratch-only stress tests:**

I extracted the implementation before `main()` into a separate scratch source, added structural and behavioral tests, and ran:

```sh
sed '/^fn main()/,$d' main.grl > "$TMPDIR/stress.grl"
# Appended the independent stress-test main and structural validator.
"$C" build "$TMPDIR/stress.grl" --deny-warnings -o "$TMPDIR/stress"
"$TMPDIR/stress"
```

The validator checked that each populated node held one to three entries, entries were strictly ordered, internal nodes had exactly one more child than entries, and all leaves had equal depth. The tests also checked empty traversal, missing keys, repeated replacement, old and new values, length, and complete traversal order.

Exact stress-test output:

```text
start=0 step=1 size=4096 height=11
start=4095 step=4095 size=4096 height=8
start=13 step=2531 size=4096 height=8
string/string size=1000 height=6
```

All four cases passed, covering ascending, descending, and permuted numeric insertions, plus an additional specialization with owned strings for both keys and values.

## Candid friction log

### 1. Generic ownership and comparisons — **none**

The most consequential uncertainty on reading the brief was whether a generic key could be compared directly through a vector element without moving it or requiring `Copy`.

The documentation resolved this explicitly:

- `$B/generics.md:9–19` — qualified interface bounds and imports.
- `$B/generics.md:72–80` — generic constructor syntax and inference.
- `$B/generics.md:100–118` — affine generic parameters.
- `$B/generics.md:235–248` — borrowing operator operands and `Ord` providing equality.

The implementation uses direct comparisons in `main.grl:26–31`. Both compiled and behaved correctly on the first attempt. No operator workaround was needed.

### 2. Recursive owned node representation — **none**

I initially considered whether child nodes would require explicit boxing or an index-based arena. The documentation directly addressed the intended representation:

- `$B/records-and-vectors.md:35–45` — `children: []Node<K, V>` provides sufficient recursive indirection.
- `$B/records-and-vectors.md:56–76` — vector insertion, popping, and splitting.
- `$H/docs/reference.md:176–189` — vector mutation and optional access.
- `$B/ownership.md:215–223` — moving values through `mem::replace`.

These operations worked together without additional ownership tricks. No compiler rejection, memory-management workaround, or duplicated key/value storage was necessary.

### 3. Mutable traversal callback forwarding — **doc**

There is a small potential ambiguity in the recursive callback guidance.

`$B/closures.md:282–289` and `$H/docs/reference.md:744–749` explain that recursive traversal should take a reference to the callback and pass `&mut visit`. That is helpful, but the wording does not explicitly distinguish the initial borrow of a by-value callback from forwarding a callback that is already an exclusive reference.

The working distinction is:

```grl
fn in_order(&self, mut visit: FnMut(&K, &V)) {
    self.root.walk(&mut visit);
}
```

and, within the recursive method taking `visit: &mut FnMut(&K, &V)`:

```grl
self.children[i].walk(visit);
```

I used this successfully on the first attempt. A short complete recursive example would make the distinction clearer for a newcomer. This was a documentation clarity observation, not a compiler failure.

### 4. Floating-point equality and ordering — **limitation**

`$B/generics.md:243–248` documents that floating-point `Ord` gives NaN an ordering position while `==` retains IEEE semantics. A generic ordered map using natural equality therefore cannot treat NaN as an ordinary reflexively equal key.

Following the documented recommendation to reject such keys, `main.grl:103–104` contains:

```grl
// Keys must compare equal to themselves (in particular, no NaNs).
assert(key == key);
```

This does not affect either required specialization. It avoids introducing an explicit ordering-helper workaround forbidden by the brief. I did not independently test floating-point specialization.

### 5. Documentation-search orchestration warning — **none**

One mistake was in my orchestration code rather than Grail. A Python string containing the remote `rg` search pattern used `\(` without being declared raw. The orchestration runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote documentation search itself succeeded with exit status 0. I used raw Python strings for the subsequent shell command payloads. This did not affect the Grail source, compiler, or test results.

### Compiler failures and unsuccessful attempts

**None.** The first complete source passed checking with warnings denied. The formatted source built and ran correctly on its first build. The separate stress program also built and passed on its first attempt.

I encountered no Grail compiler bugs, crashes, misleading diagnostics, formatter failures, or missing functionality that blocked the assignment.

**Final state:** ready for evaluation. Only the requested `main.grl` remains in the submission directory; no build products, extra test files, or handoff files were left there.
````

### Appendix 3 · `zero_alloc_codec` · verbatim (9,269 bytes)

SHA-256 `34dcc181f85ef6e765d2bb11ad2cff9fa0ac1c9da26dd15b20b7be0ddd30989f`

````markdown
## Handoff — complete

Implemented and verified the standalone submission at:

`/home/shulgin/grail/.work/p9-astra-t29/work/zero_alloc_codec/main.grl`

The submission directory contains **only `main.grl`**. It was initially empty. The assignment is unchanged, and all build products and supplemental tests are in the designated private scratch directory.

### Results

| Requirement | Result |
|---|---|
| `Kind: u8`, `Packet`, `CodecErr` with requested variants | Pass |
| Checked `Kind::from_u8` conversion | Pass |
| `$no_alloc` encode and decode with exact signatures | Pass |
| Big-endian encoding and correct byte counts | Pass |
| Three round trips using a stack `[64]u8` buffer | Pass |
| Four required malformed-input/error checks | Pass |
| Formatting check | Pass |
| Uncached check with warnings denied | Pass |
| Development and release native builds | Pass |
| Exact stdout, empty stderr, exit status 0 | Pass |

Both native builds produced exactly:

```text
OK roundtrip=3 errors=4
```

### Implementation

The codec uses Grail's built-in `store_u32_be`, `store_u16_be`, `load_u32_be`, and `load_u16_be` slice methods. All output capacity checks happen before the first write, so an unsuccessful encode leaves the buffer unchanged.

The wire layout is:

| Variant | Bytes | Layout |
|---|---:|---|
| Ping | 5 | `01` + big-endian `u32` |
| Data | 8 | `02` + big-endian `seq` + big-endian `len` + `tag` |
| Ack | 6 | `03` + big-endian `seq` + boolean byte |

Ack encodes false as `0` and true as `1`; decoding treats nonzero as true. The brief did not specify handling of other boolean representations.

The round-trip helper checks the returned byte count, compares the encoded slice against independently specified literal wire bytes, and then compares the decoded packet to the original using `$derive(Eq)`. Thus, a symmetric endian mistake would not pass merely because encode and decode agreed with each other.

Every function, including `verify`, `roundtrip`, and `main`, is annotated `$no_alloc` and accepted by the compiler's effect checker.

### Exact commands and tests

All commands ran through the required remote `borg.exec` host and workdir, with the supplied shell prefix.

Initial formatting and checking:

```sh
"$C" fmt main.grl && "$C" check main.grl --deny-warnings
```

Compiler output:

```text
formatted main.grl
ok
    Checking [4/7] bytes
    Checking [5/7] order
    Checking [6/7] ops
    Checking [7/7] main
    Finished check in 0.11s (3 cached, 4 checked)
```

Development build and exact-output test:

```sh
set -e
"$C" fmt --check main.grl
"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
"$TMPDIR/codec" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr" || {
    rc=$?
    cat "$TMPDIR/stderr"
    exit "$rc"
}
cat "$TMPDIR/stdout"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
```

The build finished successfully in 0.28s, with all seven modules compiled. The executable and both output checks exited 0.

The embedded verification cases are:

- Ping with `0x12345678`.
- Data with `seq = 0x89abcdef`, `len = 0x1234`, `tag = 0xfe`.
- Ack with `seq = 0x01020304`, `ok = true`.
- Empty byte slice → `TooShort`.
- Single byte `0x63` → `BadKind(99)`.
- Two bytes `0x02 0x00` → `TooShort`.
- One-byte output slice for Ping → `BufferFull`.

**Additional scratch-only boundary tests:** I created `$TMPDIR/edges.grl` from the submitted source with its entry point replaced by a supplemental test entry point, using:

```sh
sed '/^\$no_alloc fn main()/,$d' main.grl > "$TMPDIR/edges.grl"
```

The supplemental test exercised:

- All 253 undeclared `u8` kind values, checking that the error preserves the original byte.
- Every truncated prefix length of each of the three packet layouts.
- Every insufficient output capacity for each layout, checking that no partial write occurred.
- Exact-sized output buffers for all three variants.
- Maximum `u32` Ping value.
- Zero sequence, maximum `u16` length and maximum `u8` tag in Data.
- False Ack with zero sequence.

Commands:

```sh
"$C" build "$TMPDIR/edges.grl" --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
```

Both exited 0. The supplemental executable produced no output.

Release and final clean checks:

```sh
set -e
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/codec-release"
"$TMPDIR/codec-release" > "$TMPDIR/release.stdout" 2> "$TMPDIR/release.stderr"
cmp "$TMPDIR/expected" "$TMPDIR/release.stdout"
test ! -s "$TMPDIR/release.stderr"
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
ls -la .
```

Release compilation finished in 2.13s, with seven modules compiled. The final uncached check printed `ok`. All commands exited 0.

Final directory contents, excluding `.` and `..`:

```text
-rw-r--r-- 1 shulgin shulgin 3243 Dec 29 06:10 main.grl
```

## Friction report

### 1. Byte-order helper documentation discoverability — **doc**

My initial documentation search for endian operations used:

```sh
rg -n 'endian|\b(be|le)\b|from_be|to_be|_be\b|\$no_alloc|\bassert\(' \
    "$B"/*.md "$H/docs/"{reference,style,contracts-guide,composition-tables,defaults}.md
```

The cheatsheet was the useful initial discovery point. The dedicated byte documentation calls these “Byte-order helpers” rather than using the words “big-endian” and “little-endian” in its explanatory heading or prose. I subsequently located the exact signatures by searching for the method names.

Relevant documentation:

- `$B/cheatsheet.md:151` — names the endian operations, widths, slice receiver types and allocation behavior.
- `$B/bytes-and-text.md:241–250` — complete method signatures and bounds requirements.

This was minor discoverability friction, not missing functionality. Once found, the methods worked directly without workarounds.

### 2. Slightly incomplete bounds example — **doc**

`$B/cheatsheet.md:172` says:

> An early length check satisfies the byte-order helpers' `requires`: `if data.len() < 4 { return None; }` lets `data.load_u32_le(at)` be proved in a `$no_panic` function.

For an arbitrary `at`, a four-byte minimum length alone does not establish that the offset fits. The more precise explanation is in `$B/bytes-and-text.md:248–250`, which also requires the offset to be within the remaining length.

I used constant field offsets and checked the corresponding packet lengths before accessing them. No compiler issue occurred. An example using offset `0`, or explicitly constraining `at`, would remove that ambiguity.

### 3. Wire-format details left implicit by the assignment — **none**

The brief specifies big-endian encoding and packet fields but does not explicitly define boolean byte semantics, treatment of trailing bytes, or whether the Data `len` field implies additional payload storage.

I used the listed fields in declaration order, treated Data `len` as a serialized field without adding an unrequested payload, and allowed trailing input bytes after a complete packet. This is an interpretation of the brief, not a Grail problem.

### 4. Orchestration string escaping warning — **none**

During the documentation search quoted in point 1, I initially put the shell regex containing `\$` inside a non-raw Python orchestration string. The orchestration runtime emitted:

```text
<borg-runtime>:2: SyntaxWarning: "\$" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\$"? A raw string is also an option.
```

The remote command itself succeeded. I used raw Python orchestration strings for subsequent regex-containing calls. This was my own quoting mistake, unrelated to Grail, and did not affect the submission.

### Other compiler and language experience

**No Grail compiler errors, warnings, unsuccessful Grail builds, failed runtime tests, compiler bugs, poor diagnostics or required language workarounds occurred.** The first implementation passed formatting and type/effect checking, and both native builds passed without source corrections.

The following documentation was particularly effective:

| Reference | What it resolved |
|---|---|
| `$B/enums-and-errors.md:43–49` | Typed enum discriminants and checked `from_u8` |
| `$B/enums-and-errors.md:76–78` | `?? return` fallback |
| `$B/enums-and-errors.md:219–227` | Result matching and nested patterns |
| `$B/enums-and-errors.md:473–483` | Scalar payload binding through a shared reference |
| `$B/records-and-vectors.md:279–304` | Fixed array initialization, mutation, slice coercion and stack allocation |
| `$B/views.md:75–116` | Mutable subslice syntax |
| `$H/docs/reference.md:105–106` | Static escaped byte literals |
| `$H/docs/reference.md:253–266` | Named-field enum variants and typed enum behavior |
| `$H/docs/reference.md:759–778` | Derived structural equality and slice comparison |
| `$H/docs/reference.md:1153` | `$no_alloc` coverage, including assertions and literal panic messages |
| `$H/docs/style.md:115–145` | Guard clauses and tail expressions |

Overall, the task was straightforward once the byte-order methods were located. The checked effects, fixed-size arrays, borrowed enum matching and typed result patterns all worked together as documented.
````

### Appendix 4 · `clib_cli` · verbatim (6,454 bytes)

SHA-256 `494c717945c186f2ed3d715b94a74b963cb7676de816fe7211b36ea8850c2b65`

````markdown
## Completed — C-Library Checksum CLI Tool

Implemented the full assignment in `main.grl` at:

`/home/shulgin/grail/.work/p9-astra-t29/work/clib_cli`

The submission is formatted, passes clean checking with warnings denied, builds successfully, and passed all 13 runtime tests.

### Implementation

- Declared `$c struct MiniStats` matching the supplied C header, including the padding field.
- Declared all three foreign functions using `extern "C" lib "libmini_crc.a"`.
- Used `env::arg_bytes(1)` to preserve arbitrary Unix filename bytes.
- Used `fs::read` for recoverable binary file reading.
- Called `mini_stats` and `mini_fnv1a64` directly, using Grail byte views for the C pointer-length arguments.
- Printed the six requested fields in the specified order, including full unsigned decimal representations.
- Used fallible `main` and `.context(...)` for stderr reporting and nonzero exits without aborting.

### Exact verification commands

All commands ran remotely on `archlinux` with the required shell prefix and working directory.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/main"
```

All succeeded on the first attempt. The compiler reported:

```text
Finished check in 1.47s (7 cached, 10 checked)
Finished /home/shulgin/grail/.work/p9-astra-t29/tmp/clib_cli/main in 1.32s (7 cached, 10 compiled)
```

Final uncached verification:

```sh
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
sha256sum -c "$TMPDIR/initial.sha256"
ls -la
```

Result:

```text
ok
mini_crc.h: OK
libmini_crc.a: OK
```

All commands exited 0. No compiler warnings or error diagnostics.

### Runtime tests

I wrote an independent Python verification script in private scratch and ran:

```sh
python3 -B "$TMPDIR/test_cli.py" "$TMPDIR/main"
```

The script calculated expected CRC32 using `zlib.crc32`, calculated FNV-1a64 independently using the standard offset basis and multiplication modulo 2⁶⁴, and calculated the other fields directly from the input bytes. It asserted exact stdout, stderr and process exit status.

| Test | Result |
|---|---|
| Empty file | Pass |
| ASCII `123456789` | Pass |
| First path followed by an extra argument | Pass |
| Single byte `0xff` | Pass |
| All 256 byte values, filename containing a space | Pass |
| Binary data containing NUL and invalid UTF-8 bytes, UTF-8 filename | Pass |
| Non-UTF-8 Unix filename | Pass |
| 1,048,579-byte binary file | Pass |
| No arguments | Pass |
| Nonexistent file | Pass |
| Empty path argument | Pass |
| Directory instead of file | Pass |
| Nonexistent non-UTF-8 filename | Pass |

Representative exact successful output:

**Empty file**
```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

**`123456789`**
```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

**Single byte `0xff`**
```text
bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646
```

**Large binary file**
```text
bytes=1048579 sum=133693734 min=0 max=255 crc=2873459329 fnv=12553450955306260299
```

Each successful invocation returned 0, emitted exactly one newline-terminated stdout line and emitted nothing on stderr.

Exact error-test stderr:

```text
error: usage: main FILE
error: cannot read file: not-here: not found
error: cannot read file: "": not found
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t29/tmp/clib_cli: is a directory
error: cannot read file: missing-\xff: not found
```

Each returned status 1 with empty stdout. No aborts or crashes.

### Candid newcomer friction report

**Primary category: none.** I encountered no unsuccessful compilation attempts, mistakes requiring correction, undocumented workarounds, misleading diagnostics, or apparent compiler bugs. The initial implementation compiled and passed every runtime test without source revisions.

Specific documentation observations:

| Area | Category | Experience |
|---|---|---|
| C pointer-length parameters | none | `$H/docs/ffi.md:71–86,225–232` explicitly explains how `&[u8]` supplies both C arguments. The `mini_crc32` example was particularly helpful. |
| C record layout | none | `$H/docs/ffi.md:369–397` clearly specifies layout, integer widths and alignment. The supplied header was sufficient to declare the record manually. |
| C output parameter | none | `$H/docs/ffi.md:472–512` and `$B/ffi.md:95–133` explain the initially uninitialized record binding and `&mut` output parameter. Worked exactly as documented. |
| Static library linkage | none | `$H/docs/ffi.md:21–28` and `$B/ffi.md:397–404` explain source-relative archive resolution and deduplication. No manual linker flags were needed. |
| CLI arguments | none | `$B/host-io.md:20–29` clearly distinguishes lossless byte arguments from decoded strings. The distinction proved useful in the non-UTF-8 filename test. |
| Recoverable file I/O | none | `$B/host-io.md:32–37,59–66,119–138` explicitly warns that `host::read_file` aborts and directs CLI authors to `fs::read`. That prevented a potential wrong implementation. |
| Error propagation | none | `$H/docs/reference.md:986–1006,1663–1673` and `$H/docs/style.md:166–178` explain `.context(...)`, optional conversion and fallible entry-point reporting sufficiently. |
| Unsafe expressions | none | `$H/docs/reference.md:1554–1560` documents the tail-value form, allowing small, focused unsafe expressions without temporary initialized variables. |
| Testing method | none | `$H/docs/style.md:444–452` explicitly states that interpreter checking excludes host filesystem I/O and FFI. Native build testing was therefore the appropriate documented route, not a workaround for an encountered failure. |

I did not need bindgen, additional dependencies, C glue, implementation sources, or undocumented language features. The public documentation was unusually well matched to this particular assignment.

### Final directory hygiene

The working directory contains exactly:

```text
libmini_crc.a    1932 bytes   original, unchanged
main.grl          944 bytes   submission
mini_crc.h        562 bytes   original, unchanged
```

SHA-256 verification confirmed both original inputs are unchanged. The executable, test harness, fixtures and cache are confined to private scratch. No build products were left in the submission directory. The assignment was not edited, and no commit was made.
````
