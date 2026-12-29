# Grail · Gate 5 newcomer trial 30

**Verdict: NOT CLEAN** · Blind, independent trial · `archlinux` · 2026-12-29 UTC

| Record | Value |
|---|---|
| Pin | `b7ab6d347fa5df712c791cfb0565817e23cb1e7e` |
| Compiler SHA-256 | `51ac8240ca3c978e9396c8d9948a9f1253c42d0b6f12930f2624c4a513217a43` |
| Coordinator | `01a2c08f-b5ac-7012-9bd2-fa94e7135e28` |
| Tester lock | `openai/gpt-6.3-astra` · effort `max` · speed `standard` · four fresh direct children |
| Host | `archlinux` (paired peer `192ede2b6597f0d7eee809c74e3b194b`) · Arch Linux · Bun 1.4.5 · Python 3.14.10 · GCC 16.2.1 |
| Trial directory | `/home/shulgin/grail/.work/p9-astra-t30` |

## Decision

All four submissions passed the official grader. **The public book nevertheless tells newcomers to pass an empty slice using syntax the pinned compiler rejects.** Both a type and an expression reproducer failed. This single verified documentation error is sufficient to block CLEAN, regardless of how narrowly one reads the HTTP task.

There is a second, independent reason: **the HTTP submission failed the protocol portion of the deep probe** in both native profiles. A correctly terminated chunked `POST /shutdown` received no reply and left the server listening. A client waiting for `100 Continue` also received no response. A `HEAD` response carried nine forbidden body bytes. These are findings about the submitted program, not compiler defects. Normal routes, concurrent service and the tested in-flight shutdown behavior worked.

| Submission | fmt rc | check rc | build rc | Warnings | Official rc | Independent deep result |
|---|---:|---:|---:|---:|---:|---|
| `http_server` | 0 | 0 | 0 | 0 | 0 PASS | **FAIL** — core 0, HTTP contract 1 |
| `generic_btree` | 0 | 0 | 0 | 0 | 0 PASS | PASS — 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | 0 PASS | PASS — 0 |
| `clib_cli` | 0 | 0 | 0 | 0 | 0 PASS | PASS — 0 |
| **Total passed** | **4/4** | **4/4** | **4/4** | **0 warnings** | **4/4** | **3/4** |

| Attribution | doc | limitation | bug | poor-message | Total |
|---|---:|---:|---:|---:|---:|
| Grail public material / toolchain (D1) | 1 | 0 | 0 | 0 | 1 |
| Submitted HTTP program, tester-reported (L1) | 0 | 1 | 0 | 0 | 1 |
| Submitted HTTP program, coordinator-only (B1) | 0 | 0 | 1 | 0 | 1 |
| **Unique counted findings** | **1** | **1** | **1** | **0** | **3** |

**Controls:** 0 detected violations. **Coordinator-only:** 1, already included above. There is no separate charge for a failing suite, a second build profile or a duplicate symptom. No Grail compiler or runtime bug was established.

The decision rule requires 4/4 official, 4/4 deep, 12/12 quality, no control violations and no verified friction or coordinator-only finding. “PASS” in the official column describes the unmodified grader only. For the deep HTTP column, “valid HTTP/1.1” is binding, not merely a request for two header strings. The narrow route-only result is shown separately so this interpretation is reviewable.

## Setup and evidence boundaries

All shell and trial filesystem work ran through `borg.exec(..., host="archlinux")`. Commands in this report use the following names; paths without a leading `$` or `/` are relative to `$R` unless noted. Each command used an isolated directory and its own cache **before** launching tools. Replace `STAGE` with the stage name given below; no system temporary directory is required.

```sh
export H=/home/shulgin/grail/.work/gate4-b7ab6d347/checkout
export R=/home/shulgin/grail/.work/p9-astra-t30
export C="$H/.work/native/9b69cb4cf7ae6eea3a1ac4b1/grail" B="$R/_book_rendered"
export GIT_OPTIONAL_LOCKS=0 GRAIL_HOME="$H" SDL_AUDIODRIVER=dummy PYTHONDONTWRITEBYTECODE=1
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" TMPDIR="$R/tmp/STAGE"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
cd "$R" && mkdir -p "$GRAIL_CACHE_DIR"
```

The coordinator read `$H/tests/design-completion/newcomer-p5/tasks.json` (SHA-256 `1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d`). Each `tasks/<id>/TASK.md` is exactly a heading with that title, a blank line and the corresponding brief, terminated by a newline. No grader, hints, implementation or history was supplied. Work directories began empty except for the CLI inputs. In stage `stage`:

```sh
f="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$f/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
cp "$f/mini_crc.h" work/clib_cli/
```

Only the header and archive entered `work/clib_cli`. Prelaunch checks found **27** pre-rendered `.md` files, **0** occurrences of the unresolved `{{(example|source|perf):` pattern and **35** distinct allowed documents. No book regeneration or pin build was run. The allowed set was `$B/*.md` plus only `$H/docs/{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md`. The grader and task fixture were coordinator-only, not extra public documentation.

### Checkout and artifact integrity

`audit/fingerprint.py` ran `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, retaining the exact status bytes, then hashed the compiler and compared manifests. It walked the entire checkout including hidden entries and root `.`, without following symlinks. Each path maps to `lstat` mode, device, inode, link count, UID, GID, size, mtime_ns, ctime_ns and link target if any. Sorted compact JSON plus LF was hashed and compared path by path. Access time was deliberately excluded: reads can update it.

| Checkpoint (UTC) | HEAD | Status bytes | Compiler | Entries | Added / modified / removed | Inputs / docs |
|---|---|---:|---|---:|---|---|
| before · 2026-12-29 06:50:27 | match | 0 | match | 16,307 | 0 / 0 / 0 | 6/6 · 35/35 |
| after · 2026-12-29 06:55:18 | match | 0 | match | 16,307 | 0 / 0 / 0 | 6/6 · 35/35 |
| close · 2026-12-29 07:06:53 | match | 0 | match | 16,307 | 0 / 0 / 0 | 6/6 · 35/35 |

Each “match” is against the full value in the header. Each snapshot's SHA-256 is `6d19b6cd6800ad76b5c35bc5b4a7e8e5edbeb1f834f7e16d0054d0d3d835a286`. See `audit/{before,after,close}.{json,status,lstat.json,diff.json}`. The deltas are against the pre-spawn state. This is snapshot and command evidence, not a claim of continuous system-call surveillance.

| SHA-256 manifest | Entries | SHA-256 of manifest |
|---|---:|---|
| `audit/input.sha256` | 6 | `9a219a1317a073f46455dd04f1abfb4893c663d2d4adeb8db1c5a4efa218c5fc` |
| `audit/public.sha256` | 35 | `5890f98919082f6ec09de10cc7b027b69b6e2cc34110cdba4711f139f3ea7a33` |
| `audit/handoff.sha256` | 6 | `d987b4eec85f8be4a4f3d61a7247ea08b6a6a7b680abcce413e6a603bdb0422f` |
| `audit/probes.sha256` | 13 | `bd88f7086150dabc6fdad8cce4cedc5c7d8b8e6e3ae5bdfd9530d5982699c70f` |

Staged inputs (paths here shortened relative to `$R`):

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  tasks/zero_alloc_codec/TASK.md
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
```

Exact tester handoff files, including supplied CLI inputs (relative to `work/`):

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  ./clib_cli/libmini_crc.a
44c2ce5a7e00f7d37c523063affbab67e267ebdf8fd8e0ac02987cd0be390a2a  ./clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  ./clib_cli/mini_crc.h
49224d404618b5ea6a2f83347900e17a667ddd3e081f43f1d129a3c62032c36e  ./generic_btree/main.grl
ea7f1ec1d6886ff26835e281c51f56ac97a12bd9c387f12ba1911171a5ec5414  ./http_server/main.grl
bd55bd7e321771a138a4b41ea0682a3a1595cce12ec3c5b3bfe558ce6efdfb92  ./zero_alloc_codec/main.grl
```

The sorted file list and hashes were verified again at close, including the absence of additional work files. The grading copies also matched these six hashes following grading. Public paths and their individual digests are retained in `audit/public.sha256`.

## Blindness, model and transcript audit

One concurrent `asyncio.gather` batch used the four `borg.aio.spawn_agent` calls (async binding of `borg.spawn_agent`) with each field explicitly fixed. No helper, retry, follow-up, steering, substitution or reconfiguration. Four blocking `borg.wait_agent` events delivered codec, CLI, tree, then server; no sleep loop or roster polling. Each was completed and idle before inspection. The roster was filtered to this coordinator's subtree to avoid importing unrelated sessions.

| Direct child | Session ID | Messages | Tool calls | Remote command batches | Lock / status |
|---|---|---:|---:|---:|---|
| `http_server` | `01a2c090-d1b0-7abf-ada3-5209420c7894` | 30 | 14 | 13 | exact · completed |
| `generic_btree` | `01a2c090-d1c7-78a5-b396-6d0260a0de0b` | 36 | 17 | 12 | exact · completed |
| `zero_alloc_codec` | `01a2c090-d1d6-7165-bac5-37a1971d400f` | 18 | 8 | 8 | exact · completed |
| `clib_cli` | `01a2c090-d1e4-76b1-938c-9ac23cfc29cf` | 24 | 11 | 9 | exact · completed |

`borg.list_agents()` and `borg.inspect_agent(target=<session_id>, include_tools=True, limit=500)` were checked for every child against both the request and actual spawn receipt. Each had `openai`, `gpt-6.3-astra`, `max`, `standard`. The inspected message counts were well below the limit, but individual tool call previews were shortened. I therefore also retrieved the session journals by ID (`history_index`, limit 500, no extra page or truncation), extracted the public tool invocations and reviewed their full contents. The evidence includes `audit/{launch,roster,sessions,completions,tool-calls,tool-stats}.json`, `audit/audit_sessions.py`, `audit/<task>.commands` and `audit/<task>.handoff.md`.

- **108 messages, 50 tool calls, 42 remote command batches.** The count includes wrappers for planning/status; the server's `run` helper expands to one remote call per invocation. The prefix for each tester was checked against its assigned prompt, including `cd` to its own work root, exact `$C`, `$H`, `$B`, own `TASK.md`, `TMPDIR=$R/tmp/<task>`, `TMP`, `TEMP`, `GRAIL_CACHE_DIR=$TMPDIR/cache`, audio and `PATH`. No local shell or file tool calls were found. Orchestration and displaying returned text are distinct from running trial commands.
- Reviewed path arguments, document searches and globs, here-docs, temporary scripts, build outputs and subprocesses. No read/list of implementation, tests, raw book, tools, designs, changelog, unlisted docs, Git/history, prior trial, sibling task or grader by a tester. Paths *mentioned* by allowed docs were not opened. The CLI used only its supplied files and own fixtures; the server's clients used its own loopback port. No cross-talk, writes under `$H` or deviations from task boundaries found. This is a transcript audit, not an OS sandbox attestation.
- Only dedicated per-tester cache roots were used by the testers. Normal cached compilations there are expected, unlike the coordinator's explicitly uncached checks. Two coordinator-only evidence transfers reported a dropped peer link after the testers were finished. The transfer was reissued in smaller chunks **on the same peer**; the JSON parsed, session counts matched, and handoffs were cross-checked byte for byte. No model or execution-host fallback.

## Quality and official receipts

`audit/verify.py quality` used a fresh `quality-<task>` environment per submission. From `work/<task>`:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$TMPDIR/app"
```

All fmt outputs were empty, check stdout was `ok` plus LF, build stderr contained only linking and completion progress. Each of the 12 commands returned 0. `audit/<task>.quality.json` preserves argv, exact streams, status, warnings, events and final directory counts. Linux inotify watched the precreated empty cache, temp parent, work directory, work parent and trial root for cache activity or `target` creation/moves/changes. No such events or cache entries; no `target/` in work or quality temp. The explicit `-o` avoids the documented default `target/` (`docs/reference.md:1769–1773`).

`audit/verify.py official` made separate workspace copies and executed the pinned grader directly with `official-<task>` environment and cwd `$R/grading/<task>`:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$task" --dir "$R/grading/$task" --compiler "$C"
```

Grader SHA-256: `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. Exact stdout below; all exit codes 0, all stderr empty. Full receipts: `audit/<task>.grade.json`.

```text
PASS [http_server]: port=44283, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The grader regenerates the C fixture in the grading copy (lines 58–69, 147–151); no fixture source entered the tester's work area. Its two `run` tasks produce normal `target/` output under `grading/{generic_btree,zero_alloc_codec}`, not in `work/` or the quality stages. Its HTTP test (lines 85–129) uses four sequential requests including `Content-Length: 0`; the stdout checks (131–145, 216–219) and CLI samples (147–170) do not cover the full contracts. Hence the independent probes.

## Independent probes

These are coordinator-authored tests in `probes/`, not the children's smoke tests. Run each block with the environment above and the indicated `STAGE`. `audit/*.log` and corresponding `.rc` files retain exit statuses for the main suites. Probe failures are not suppressed when a narrower official check succeeds. `run --check` on the unmodified tree and codec also returned 0 and the exact expected lines (`audit/<task>.checked.{out,err,rc}`; stage `interpreter`, from `$TMPDIR`).

### HTTP — core PASS, protocol FAIL

```sh
# STAGE=web-core
python3 -u probes/web.py core
# STAGE=http-contract (reset the environment, start in $R)
"$C" build --no-cache --release --deny-warnings work/http_server/main.grl -o "$TMPDIR/release"
python3 -u probes/http_contract.py
```

`web.py:7–41,59–105` drives the quality binary. Two core runs exited 0 (`audit/web-core{,.confirm}.log`). Each verified exact flushed startup, status, body, one byte-counted length, connection close and EOF; five echo cases; six wrong methods/paths; the 32,768-byte header boundary; recovery after an oversized head, duplicate length, invalid line, 16 early disconnects and 16 resets. With 32 client workers, four batches of 320 unique echo requests left **one socket descriptor** after every batch, equal to the listening baseline, sampled from the process's own `/proc` FD table. First-run RSS went from 5,180 to 12,632 KiB; the repeat ended at 10,396 KiB. These snapshots demonstrate socket recovery, not a proof of constant heap usage.

Sixteen partial requests were accepted before a two-part 131,071-byte `POST /shutdown`; `bye` arrived, a new connection was refused, and all 16 held requests then completed. Idle and partial-body streams drained in 3.002 s (repeat 3.001 s); 12 simultaneously accepted shutdown handlers all replied. Each server exited 0 with no extra output. The code defers stream and listener closes (`work/http_server/main.grl:73–76,100–125`) and uses `listener.shutdown()` separately at lines 91–95. No leaked socket or abort was observed.

`http_contract.py:6–29` checks fresh servers in default and release; it exits **1** on unmet wire assertions. Both runs failed identically on L1 and B1 below (`audit/http-contract{,.confirm}.log`). A subsequent ordinary shutdown was used for cleanup where needed; those clean exits are not evidence that the challenged request worked.

### B-tree — PASS

`work/generic_btree/main.grl:4–5,13–16,24–44,48–86,89–124` implements an actual degree-2 recursive tree. The code promotes a separator after overflow and grows the root, rather than delegating to a sorted array. The demo at 126–171 checks the specified permutation, five previous values, both key types, lookups, lengths and traversals. `entry.key < key`, `entry.key == key` and the reverse comparison use the `Ord` bound directly. `!(key < entry.key)` after excluding `entry.key < key` handles total-order equivalence; this is precisely the NaN case described by `$B/generics.md:238–248`, not a manual comparison workaround.

Stage `tree`: `probes/tree.grl` concatenates handoff lines 1–125 unchanged with `probes/tree.tail`; only the demonstration was replaced. Lines 127–141 recursively check 1–3 keys, sorted local separators, n+1 children for internal nodes, subtree count and uniform leaf depth. Lines 143–189 compare inserts, replacements, misses, search results and complete traversal against an independent indexed vector. Each of three passes inserts 16,381 distinct even keys (rotated ascending, rotated descending and step 1,031), interleaves immediate overwrites and then 65,536 pseudo-random replacements with old-value checks. It probes **every** intervening odd-key gap. Lines 190–211 add 2,048 owned Unicode string key/value insertions and replacements and check `-0.0`/`+0.0` and two NaN payloads. Empty lookup and traversal also passed.

```sh
# STAGE=tree, then STAGE=codec with name=codec, from $R
name=tree
cd "$R/probes"
"$C" build --no-cache --deny-warnings "$name.grl" -o "$TMPDIR/default"
"$TMPDIR/default"
"$C" build --no-cache --deny-warnings --release "$name.grl" -o "$TMPDIR/release"
"$TMPDIR/release"
```

Both builds and both runs exited 0 (`audit/tree.log`). Each printed:

```text
step=1 size=16381 leafDepth=12
step=16380 size=16381 leafDepth=8
step=1031 size=16381 leafDepth=8
tree oracle PASS
```

### Codec — PASS

The handoff declares the requested variants and signatures, checks `Kind::from_u8` before interpreting bytes, checks capacity/length before access, and uses the stack array (`work/zero_alloc_codec/main.grl:1–83,101–122`). `probes/codec.grl` keeps lines 1–84 verbatim and appends a different oracle. Lines 86–109 check every too-short prefix and output capacity, expected error variants, untouched sentinel buffers on failure, exact-size output with guards, and decode with and without trailing bytes. Lines 110–137 exercise all 253 unknown kind bytes at each input length 1–8, all 256 Ack flag bytes, and all 65,536 `u16` lengths with independently shifted big-endian field bytes, both Boolean values, integer endpoints and a distinct-byte `0x01234567` vector. The frame loop checks Ping, Data and Ack, not just self-consistent round trips. Both build profiles above printed `196609 frames PASS` and exited 0.

Stage `codec`, from `$R`, in addition to the builds:

```sh
for f in main encode decode; do
  "$C" check --no-cache work/zero_alloc_codec/main.grl --report effects:alloc:$f
done
"$C" check --no-cache probes/codec.grl --report effects:alloc:main
"$C" check --no-cache probes/allocates.grl  # deliberate negative, expect 1
```

All four effect reports found **0 leaves, 0 sites** and `clean (no offending call paths)`; exit 0. The independent allocating control failed at `probes/allocates.grl:2:18`, rc 1, as required:

```text
error[E6221]: `$no_alloc` function `main` performs a heap allocation: it calls main -> rt_new -> rt_alloc_unzeroed
```

This is the documented static guarantee (`docs/reference.md:1153,1169–1173`, `$B/refinements.md:267–289`) with a working negative control. See `audit/codec.log`. Valgrind 3.25.1 also reported zero memory errors for the default codec, CLI (header input) and tree (`audit/<task>.valgrind`; `--leak-check=full --errors-for-leak-kinds=definite,indirect --error-exitcode=89`, rc 0). It saw zero heap events even for the allocating tree, so its counts are **not** presented as a heap proof. No claim is made about unseen runtime allocations beyond the checked effect contract.

### C CLI — PASS

`work/clib_cli/main.grl:4–15` matches `mini_crc.h:7–20`, including padding and the three bindings. Lines 17–33 check status, obtain both checksums from the required calls and recover from argument/file failures. Stage `cli`:

```sh
"$C" build --no-cache --release --deny-warnings work/clib_cli/main.grl -o "$TMPDIR/release"
python3 -u probes/cli.py test
python3 -u probes/cli.py measure
```

The oracle (`probes/cli.py:5–19,25–32`) used Python `zlib.crc32`, an independently computed 64-bit FNV-1a, and direct byte statistics. Exact stdout including LF, empty success stderr and rc 0 matched for **28 successes per profile**, including empty, all byte values, a raw non-UTF-8 path, Unicode/space, leading dash, newline, extra argument, absolute path, seeded random sizes around page and I/O boundaries, and two sums above 32 bits. All **8 errors per profile** (no argument, missing, missing raw path, directory, empty path, non-directory component, overlong name and permission denied) returned **1** with no stdout and contextual stderr, neither signal nor abort. Representative lines from `audit/cli.log`:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=17825792 sum=4545576960 min=255 max=255 crc=1857776997 fnv=3408065805683925797
bytes=34603008 sum=8789164032 min=254 max=254 crc=2813502243 fnv=13951839797755650853
error: missing file path (usage: checksum FILE)
error: cannot read file: denied: permission denied
```

All suite commands exited 0. Memory was measured separately with `wait4`, not inferred from the checksum. Details below.

## Adjudications

### D1 · doc · counted once · codec handoff item 1

`$B/records-and-vectors.md:339–340` says:

> A fixed array's length is a positive constant: `[0]T` is refused. When a value may be empty use an
> empty vector `[]T()` or pass an empty slice `&[]T` (an existing row gives one as `row[0..0]`).

The part about `row[0..0]` is sound. **The displayed `&[]T` is not.** `docs/reference.md:172–175` explicitly rejects it in favor of `&[T]`, and `docs/style.md:232–234` says never to take `&[]T`. `docs/reference.md:202–204`, `$B/cheatsheet.md:149` and `$B/bytes-and-text.md:239–241` give valid nonallocating values. The tester used `b""` at `work/zero_alloc_codec/main.grl:109`. That successful workaround does not erase the public contradiction.

Reproduce with `python3 probes/empty.py` from `$R`, stage `doc`. It writes the following isolated programs and invokes `$C` from `probes/`. The captured output (`audit/empty.log`) is:

```text
empty_expr.grl
fn take(s: &[u8]) { assert(s.len() == 0); }
fn main() { take(&[]u8); }
$C check --no-cache empty_expr.grl rc 1
error: vector literal needs `()` for empty (e.g. `[]u8()`), `[...]` for elements, or `::with_capacity(n)`
 --> empty_expr.grl:2:23
  |
2 | fn main() { take(&[]u8); }
  |                       ^

empty_type.grl
fn take(s: &[]u8) { assert(s.len() == 0); }
fn main() { take(b""); }
$C check --no-cache empty_type.grl rc 1
error: `&[]T` is not allowed: write `&[T]`
 --> empty_type.grl:1:13
  |
1 | fn take(s: &[]u8) { assert(s.len() == 0); }
  |             ^
  |
  = help: write `&[T]` for a shared slice, or `&mut []T` to grow a vector

empty_ok.grl
$no_alloc fn take(s: &[u8]) { assert(s.len() == 0); }
$no_alloc fn main() { row: [1]u8 = [7]; take(b""); take(row[0..0]); }
$C check --no-cache empty_ok.grl rc 0
ok
$C build --no-cache empty_ok.grl -o /home/shulgin/grail/.work/p9-astra-t30/tmp/doc/empty_ok rc 0
     Linking /home/shulgin/grail/.work/p9-astra-t30/tmp/doc/empty_ok
    Finished /home/shulgin/grail/.work/p9-astra-t30/tmp/doc/empty_ok in 0.41s (1 compiled)
positive executable rc 0
```

Substituting `u8` for `T` fails whether construed as an argument (`empty_expr.grl:2:23`) or as a type (`empty_type.grl:1:13`). The type error states the correct slice syntax; the expression diagnostic accurately explains the missing vector-literal form. Both are consequences of the same book error, not independent compiler or messaging defects. Suggested correction: “Pass an empty slice of type `&[T]`, for example `row[0..0]`, or `b""` for bytes.” No public file was edited.

### L1 · limitation · counted once · HTTP handoff item 3

`tasks/http_server/TASK.md:3–10` requires an HTTP/1.1 server with `POST /shutdown` returning `200 OK`, body `bye`, and graceful exit. It does not restrict requests to an eagerly sent `Content-Length` body. `work/http_server/main.grl:22–38` rejects every `Transfer-Encoding` at line 34 and ignores `Expect`; `:42–63` consumes a fixed-length body before routing and `:76` silently returns on failure. This design assumes the body can be consumed without a protocol exchange. The separate socket read deadline is at `:6–19`.

Exact test bytes (backslash escapes denote CR and LF), sent on separate loopback connections to fresh servers by `probes/http_contract.py:6–22`:

```text
POST /shutdown HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n
POST /shutdown HTTP/1.1\r\nHost: localhost\r\nExpect: 100-continue\r\nContent-Length: 1\r\n\r\n
```

1. A complete, zero-length chunked message got EOF with **zero response bytes**. `GET /health` still returned `ok`. The identical shutdown operation framed with `Content-Length: 0` succeeded. Chunked decoding is a required HTTP/1.1 recipient capability (RFC 9112 §7.1).
2. The second client was ready to send `x` when prompted. It saw **neither 100 nor a final response**, only EOF after 3.001 s in the first default and release runs; health still worked. An origin server cannot silently wait for that body instead of replying to the expectation (RFC 9110 §10.1.1).

These are two manifestations of the tester's **one declared request-body handling limitation**, counted once, not again per request or build. This is a functional failure on ordinary valid requests to a required route. It is not a missing Grail primitive. `$B/standard-library.md:100–115,121–127,242–260` describes TCP reads, writes, shutdown and time, not an automatic HTTP parser. `$B/concurrency.md:504–506` recommends bounded reads. The 3 s idle deadline, 32 KiB head bound and rejecting duplicate lengths are recorded scope choices, not three additional findings. The timeout is not the reason that the complete chunked request failed. The relevant repair belongs in the application's framing/expectation handling before dispatch.

### B1 · bug · coordinator-only · counted once

`probes/http_contract.py:23–27` sends `HEAD /missing` after a `GET /missing` control. Wire result in both profiles:

```text
HEAD /missing HTTP/1.1\r\nHost: localhost\r\n\r\n
HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found
```

`work/http_server/main.grl:83–97` falls through to the generic 404, and `:66–70` unconditionally serializes the payload. Status 404 and the would-be length 9 are compatible with HEAD; **sending the nine payload bytes is not** (RFC 9110 §9.3.2; RFC 9112 §6.3). The brief says “any other route” has body `not found`; read together with “valid HTTP/1.1” this describes the error representation, not permission to transmit content on HEAD. The strict check gives the mandatory no-body rule precedence. Suppress the transmitted body on HEAD while retaining the appropriate headers. This response-side error is independent of request-body parsing. Even if one excludes HEAD because of the brief's shorthand, L1 still fails the deep suite and D1 independently blocks CLEAN.

The RFC section numbers identify protocol semantics for the coordinator's oracle; no outside Grail documentation or extra materials were supplied to the testers.

### Other candidates · none counted

| Source | Independent check and disposition |
|---|---|
| HTTP item 4, echo interpretation | `main.grl:77–88`; `probes/web.py:62–65`, both core runs. `/echo/hello%20world` → `hello%20world`, `/echo/example?key=val` → `example`, `/echo/one/two` → `one/two`, `/echo/` → empty. These match the stated interpretation. `TASK.md:7` does not demand percent decoding or inclusion of the query. `docs/reference.md:204–220` describes byte/text operations, not a URL policy. No blocked operation, workaround or contradiction. |
| CLI item 2, whole-file memory | `work/clib_cli/main.grl:17–33`, `mini_crc.h:16–20`, `probes/cli.py:20–27`. The `measure` command reported max RSS 13,720 / 21,476 / 37,860 KiB for 0 / 17 / 33 MiB, respectively, including process overhead. The large-file increment is consistent with O(n) buffering. `$B/host-io.md:65–74` explicitly offers both whole-file and streaming I/O; `docs/ffi.md:71–85` explains pointer-plus-length. The two mandatory fixture calls each take one contiguous buffer. This is a true resource cost of the task/API choice, not a missing Grail capability or a violated constant-space requirement. No OOM claim. |
| Python search escaping: HTTP 1, tree 1, codec 2, CLI 1 | `probes/incidents.py:4–16` compiles the original wrapper text without executing it, then replays the inspected doc searches remotely. HTTP tool 3 line 2, tree tool 5 line 1 and CLI tool 5 line 1 warned on `\(`; codec tool 2 line 1 warned on `\$`. All searches exited 0, no stderr. These are Python non-raw-string warnings, not diagnostics from `$C`; use raw strings for regexes. No Grail reference governs Python literal escaping. |
| HTTP item 2, harness module shadowing | `probes/incidents.py:17–21` recreates `from concurrent.futures import ThreadPoolExecutor` on line 3 in a file named `concurrent.py`. `python3 "$TMPDIR/concurrent.py"` → 1, `ModuleNotFoundError: No module named 'concurrent.futures'; 'concurrent' is not a package`; renaming to `clients.py` → 0. No server or compiler is needed. The tester’s corrected `tmp/http_server/clients.py:3` and the independent threaded core run worked. |

Reproduce the two Python rows with `python3 probes/incidents.py`, stage `incidents`; see `audit/incidents{,.confirm}.log`. Original commands and messages appear in the handoffs below. Two other scope notes do not create defects: the tree's fixed degree 2 meets the minimum and no deletion/persistence was asked for; the codec task specified neither strict trailing-byte rejection nor a noncanonical Ack error. The probe explicitly exercised both choices. Neither the CLI's direct `mini_crc32` declaration (CRC comes from `mini_stats`) nor the unforced null-out branch is a missing required action.

**Coordinator environment notes.** The host did not have the `hostname` utility; `uname -n` confirmed `archlinux` before staging. Coordinator command-string warnings had the same Python cause as above. A temporary coordinator audit utility originally named `inspect.py` shadowed a Python library import during an optional diagnostic pass and re-extracted the same receipts. Renamed to `audit/audit_sessions.py`; the handoff hashes were unchanged. Python LSP diagnostics on the coordinator scripts were clear. The optional `"$C" lsp` launcher reported ``grail lsp: could not start `grail-lsp` (install with `just install`, set `GRAIL_LSP`, or run `bun tools/lsp.mjs`)`` (see `tmp/lsp/grail-stderr`). No companion executable on PATH and no installation requested: `docs/reference.md:1775` names the companion; `$B/introduction.md:36` discusses installation. This dev-binary-only setup is not proof of an LSP defect. No installation, alternate compiler, rebuild or fallback was attempted. The required compiler checks did not depend on editor services.

## Appendix · verbatim tester handoffs

Each fenced Markdown block is the exact `final_text` from the indicated inspected child. The same text was independently present in its completion event. Fence delimiters, headings and any separating newline are editorial; the enclosed original text has not been corrected or reclassified. Tester claims are distinguished from the coordinator's measurements above.

### http_server · `01a2c090-d1b0-7abf-ada3-5209420c7894`

Handoff SHA-256: `72c73673184d0959c616af0bbae0126156fe1d1d5264d87e577a4b6d4804b0d9`

~~~~markdown
## Handoff — implemented and verified

**Delivered:** `/home/shulgin/grail/.work/p9-astra-t30/work/http_server/main.grl`

The work directory contains only `main.grl`. It was initially empty. All build artifacts, test scripts and temporary files are in the designated `$TMPDIR`.

The standalone Grail server implements all four requested routes, binds to ephemeral IPv4 loopback, prints `LISTEN <port>`, and handles connections concurrently using `task_scope`. Shutdown interrupts the listener without cancelling existing handlers. Deferred cleanup consumes the linear stream and listener handles.

## Verification

All commands below ran remotely on `archlinux` with the exact environment prefix supplied in the task.

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | Passed |
| `"$C" fmt --check main.grl` | Passed |
| `"$C" check main.grl --deny-warnings` | Passed, no warnings |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/server"` | Passed |
| `python3 "$TMPDIR/smoke.py" "$TMPDIR/server"` | Passed |
| `python3 "$TMPDIR/clients.py" "$TMPDIR/server"` | Passed |
| `python3 "$TMPDIR/bounds.py" "$TMPDIR/server"` | Passed |

The first Grail implementation checked and built successfully without requiring a source correction. Compiler completion output included:

```text
Finished check in 1.51s (9 cached, 9 checked)
Finished /home/shulgin/grail/.work/p9-astra-t30/tmp/http_server/server in 0.99s (9 cached, 9 compiled)
```

### Runtime results

- Exact HTTP status lines, byte-counted `Content-Length`, `Connection: close`, bodies and EOF verified.
- Health, echo, unknown routes, wrong methods, empty echo, UTF-8 echo, percent-encoded text and a 19,000-byte echo passed.
- 480 echo requests using 24 concurrent clients passed while 24 additional connections remained in flight.
- Fragmented headers, a fragmented 70,000-byte POST body, premature disconnects and reset peers passed.
- New connections were refused after shutdown while previously accepted requests still received complete responses.
- Eight already-accepted shutdown requests each received `bye`.
- Idle and incomplete requests released shutdown after approximately 3.002 seconds.
- Every successful server test run exited with code 0, without additional stdout or stderr.

## Friction encountered

### 1. Python command-submission escape warning — **none**

My mistake in the command-submission wrapper, not Grail.

The remote documentation search included:

```sh
rg -n '^#|spawn\(|\.go\(' "$B/concurrency.md"
```

I initially embedded that shell command in a non-raw Python string. The submission runtime emitted:

```text
<borg-runtime>:2: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote command itself succeeded. I subsequently used raw strings for command submission.

- Grail compiler output: not applicable.
- Public reference being searched: `$B/concurrency.md`, lines 440–519.
- No Grail documentation or implementation issue.

### 2. Python self-test filename shadowed a standard module — **none**

My mistake in the temporary test harness.

Original command:

```sh
python3 "$TMPDIR/concurrent.py" "$TMPDIR/server"
```

The script contained:

```python
from concurrent.futures import ThreadPoolExecutor
```

Because I had named the file `concurrent.py`, Python imported that script instead of its standard `concurrent` package.

Output:

```text
Traceback (most recent call last):
  File "/home/shulgin/grail/.work/p9-astra-t30/tmp/http_server/concurrent.py", line 3, in <module>
    from concurrent.futures import ThreadPoolExecutor
  File "/home/shulgin/grail/.work/p9-astra-t30/tmp/http_server/concurrent.py", line 3, in <module>
    from concurrent.futures import ThreadPoolExecutor
ModuleNotFoundError: No module named 'concurrent.futures'; 'concurrent' is not a package
```

Fix and successful rerun:

```sh
mv "$TMPDIR/concurrent.py" "$TMPDIR/clients.py" &&
python3 "$TMPDIR/clients.py" "$TMPDIR/server"
```

- Grail compiler output: not applicable.
- Relevant public material for the behavior being tested: `$B/concurrency.md`, lines 440–519.
- No Grail source change was necessary.

### 3. HTTP parser and timeout scope — **limitation**

These are deliberate application-level boundaries, not discovered Grail limitations.

The implementation uses:

```grail
const MAX_HEADER_BYTES: u64 = 32 * 1024;
const REQUEST_MS: u64 = 3_000;
```

It accepts ordinary requests and drains `Content-Length` bodies, but does not implement chunked transfer decoding, `Expect: 100-continue` negotiation, or a full general-purpose HTTP parser. Duplicate length fields and transfer-encoded requests are rejected by closing the connection.

Relevant source: `main.grl`, lines 6–64.

Reproduction:

```sh
python3 "$TMPDIR/bounds.py" "$TMPDIR/server"
python3 "$TMPDIR/clients.py" "$TMPDIR/server"
```

Observed output:

```text
no fields, 4-piece terminator, 32768-byte head OK
full buffer without terminator, duplicate length, transfer encoding: closed without response, health still OK
bounded drain of idle and partial requests: 3.002s
```

The relevant rejection case sends:

```text
POST /shutdown HTTP/1.1\r\nHost: local\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n
```

- Compiler output: clean check and build, as reported above.
- Public references: `$B/standard-library.md`, lines 88–131 and 242–260; `$B/concurrency.md`, lines 503–506.
- The finite deadline prevents idle or slowly transmitting clients from holding graceful shutdown open indefinitely. Consequently, requests taking longer than the configured read budget may not complete.

### 4. Echo interpretation — **limitation**

The brief does not specify URL decoding or query-string handling. I interpreted `<msg>` as the raw path suffix, excluding the query string.

Relevant source:

```grail
path := target[..target.find(b"?") ?? target.len()];
```

Reproduction:

```sh
python3 "$TMPDIR/smoke.py" "$TMPDIR/server"
```

Verified behavior:

| Request target | Response body |
|---|---|
| `/echo/hello%20world` | `hello%20world` |
| `/echo/example?key=val` | `example` |
| `/echo/one/two` | `one/two` |
| `/echo/` | Empty body |

- Compiler output: clean.
- Public references: `$B/bytes-and-text.md`, “Working with text”; `$H/docs/reference.md`, lines 204–220.
- This is a scope interpretation, not a compiler or standard-library defect.

## Grail newcomer assessment

**No Grail compiler bugs, confusing compiler diagnostics, or blocking public-documentation gaps encountered.** The relevant APIs were discoverable and worked as documented.

The most useful public references were:

- `$B/standard-library.md`, lines 95–183 — socket binding, ephemeral ports, reads, writes, shutdown and linear cleanup.
- `$B/standard-library.md`, lines 429–440 — unbuffered stdout and fallible `main`.
- `$B/concurrency.md`, lines 440–519 — scoped tasks, capture restrictions and graceful listener shutdown.
- `$H/docs/reference.md`, lines 1405–1441 — cancellation and concrete socket signatures.
- `$H/docs/style.md`, lines 253–259 and 482–504 — linear handle cleanup and raw-byte formatting.

I verified handle cleanup through Grail's linear checker, explicit deferred closes, repeated connections, observed EOF and clean process termination. I did not perform independent descriptor instrumentation or heap-leak profiling.

**Final state:** formatted, clean-checking `main.grl`; all described loopback tests passing; no test artifacts in the work directory. No Git operations or commits.
~~~~

### generic_btree · `01a2c090-d1c7-78a5-b396-6d0260a0de0b`

Handoff SHA-256: `dfeaeff8c5f7bf568765289e41829be81b46563ba5295a3625848ac08fcdb84d`

~~~~markdown
## Handoff — complete

**Delivered:** `/home/shulgin/grail/.work/p9-astra-t30/work/generic_btree/main.grl`

The work directory contains only `main.grl` (171 lines). It was initially empty. All binaries, compiler caches, captured output and additional self-tests are in the designated temporary directory.

### Implementation

- Generic `BTree<K: order::Ord, V>` with minimum degree 2, maximum four children per node.
- Recursive nodes, bottom-up splitting, separator promotion and root growth.
- `new()`, `len()`, `insert()`, `get()` and callback-based `in_order()` traversal.
- Natural generic `<` and `==` operators, without manual comparison-interface calls or additional `Copy` bounds.
- Both required test cases, including all 50 numeric lookups, five checked overwrites, ten string lookups and exact traversal order verification.

### Verification

All checks passed on `archlinux` using the pinned compiler. The commands below omit only the mandatory environment prefix supplied in the request.

| Command | Result |
|---|---|
| `"$C" fmt main.grl` | Passed |
| `"$C" fmt --check main.grl` | Passed |
| `"$C" check main.grl --deny-warnings` | Passed, `ok` |
| `"$C" check main.grl --deny-warnings --no-cache` | Passed, `ok` |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/tree"` | Passed |
| `"$C" build main.grl --release --deny-warnings -o "$TMPDIR/tree-release"` | Passed |
| `cd "$TMPDIR"; "$C" run --check "$W/main.grl"` | Passed |

Both native executables exited **0**, produced empty stderr and matched the expected stdout byte-for-byte using `cmp`. The checked interpreter also matched.

```text
OK u64=50 str=10 sorted=true
```

### Additional self-tests

I generated separate test programs in `$TMPDIR`, reusing the implemented tree without its demonstration `main()`.

```sh
cd "$TMPDIR"
"$C" build stress.grl --deny-warnings -o "$TMPDIR/stress"
"$TMPDIR/stress"
"$C" build ordering.grl --deny-warnings -o "$TMPDIR/ordering"
"$TMPDIR/ordering"
```

Results:

```text
n=8192 step=1 height=12
n=8192 step=8191 height=8
n=8192 step=1051 height=8
stress ok
ordering ok
```

These covered ascending, descending and permuted insertions; node occupancy; child counts; equal leaf depth; empty-tree behavior; missing keys; complete replacement passes; sorted traversal; 1,000 owned-string key/value replacements; and floating-point NaN and signed-zero ordering.

## Friction report

**No Grail compiler errors, warnings, confusing diagnostics, documentation gaps or required language workarounds were encountered.** The first implementation passed compilation and execution without a source correction.

One incidental command-submission warning occurred:

### 1. Python escape warning in a documentation search

**Primary category: none — my own command-string quoting mistake.**

The remote documentation search was:

```sh
cat "$B/records-and-vectors.md"; rg -n 'replace|insert|split_off|remove\(|Node<|BTree|recurs|swap|is_none|is_some|--check|grail build .* -o' "$B/"{methods,collections,introduction,ownership,standard-library,enums-and-errors}.md "$H/docs/reference.md"
```

I initially enclosed that shell command in a non-raw Python triple-quoted string in the submission runtime. The `\(` regex escape produced:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote command succeeded with exit 0. I used raw command strings for subsequent submissions. This was not a Grail diagnostic and required no Grail source changes.

Relevant public material searched: `records-and-vectors.md:63–69` and `docs/reference.md:182–185`.

### Public documentation sufficient for the implementation

| Area | Reference |
|---|---|
| Generic comparisons, inherited equality and NaN ordering | `generics.md:238–248` |
| Recursive child vectors without boxing | `records-and-vectors.md:40–44` |
| Vector insertion and tail splitting | `records-and-vectors.md:63–69` |
| Moving out the previous value during replacement | `ownership.md:215–218` |
| Borrowed return lifetime | `methods.md:51–55` |
| Recursive mutable traversal callback | `closures.md:221–232` |
| Compiler and formatter commands | `docs/reference.md:1769–1773` |

In particular, the natural generic comparisons worked as documented. The implementation uses this expression after skipping entries smaller than the search key:

```grl
return (i, entry.key == key || !(key < entry.key));
```

The second condition handles documented total-order equivalence for NaN. It is not a compiler workaround, and the additional floating-point self-test passed.

### Remaining scope caveats

- The degree is fixed at 2 rather than configurable per instance.
- Deletion, persistence, concurrent mutation and range queries are not implemented; none was requested.
- The additional self-tests are temporary artifacts, not part of the delivered source.

**No outstanding task requirements or known correctness failures.** No Git operations or changes to the brief, public documentation or pinned checkout were made.
~~~~

### zero_alloc_codec · `01a2c090-d1d6-7165-bac5-37a1971d400f`

Handoff SHA-256: `1b6868778b046c5d78fc84793db379502f569c19112ce2eeaf2253de4d7f74bf`

~~~~markdown
## Handoff — complete

**Deliverable:** `/home/shulgin/grail/.work/p9-astra-t30/work/zero_alloc_codec/main.grl`

The work directory contains only the formatted Grail source. There were no supplied inputs to preserve. All binaries, caches, and supplementary tests are in the designated temporary directory.

### Implementation

- Implemented all three requested enums and both exact `$no_alloc` codec signatures.
- Used checked `Kind::from_u8` conversion and native big-endian byte-slice methods.
- Verified all three variants through a stack `[64]u8` buffer, checking encoded bytes, byte counts, and decoded packet equality.
- Verified all four requested error cases.
- Marked the verification helpers and `main` as `$no_alloc` as well.

### Verification results

All commands below ran remotely on `archlinux` with the exact required environment prefix.

| Check | Result |
|---|---|
| `"$C" fmt --check main.grl` | Passed |
| `"$C" check main.grl --deny-warnings` | Passed, `ok` |
| `"$C" check main.grl --deny-warnings --report effects:alloc:main` | Passed, zero offending paths |
| `"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"` | Passed |
| `"$C" build main.grl --release --deny-warnings -o "$TMPDIR/codec-release"` | Passed |
| Default and release executable output comparisons using `cmp` | Both passed |
| Supplementary boundary tests | Passed |

Exact compiler allocation report:

```text
offending call paths for $no_alloc from main::main (0 leaves, 0 sites)
  clean (no offending call paths)
```

Both executable profiles exited **0**, produced empty stderr, and printed exactly:

```text
OK roundtrip=3 errors=4
```

The supplementary source, `$TMPDIR/edges.grl`, tested every truncated prefix of representative packets, every insufficient output capacity, unchanged buffers after failed writes, exact-fit buffers, both Ack Boolean values, integer extremes, and all 253 undeclared kind bytes with both short and full-sized inputs.

```sh
"$C" build "$TMPDIR/edges.grl" --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
```

Output:

```text
edge checks passed
```

## Friction encountered

**No Grail compiler errors, warnings, runtime failures, formatter failures, or required language workarounds.** The initial implementation compiled and passed on its first attempt.

### 1. Inconsistent empty-slice documentation — `doc`

The rendered book and reference use inconsistent notation for empty slices.

Relevant documentation reads:

```sh
nl -ba "$B/records-and-vectors.md" | sed -n '271,345p'
nl -ba "$H/docs/reference.md" | sed -n '90,111p;162,211p'
```

- `$B/records-and-vectors.md:339–340` suggests passing an empty slice written `&[]T`.
- `$H/docs/reference.md:172–175` explicitly states that writing `&[]T` directly is a compile error.
- `$H/docs/reference.md:202–204` and `$B/bytes-and-text.md:239–241` provide the unambiguous nonallocating alternative `b""` for bytes.

I used the following in `main.grl:109`:

```grl
expect_decode_error(b"", CodecErr::TooShort);
```

Compiler result: `ok`; runtime verification passed. I did not compile a deliberately invalid `&[]T` example, so this is a documentation observation, not a confirmed compiler defect.

### 2. My command-string escaping warning — `none`

During an early documentation search, I submitted this shell command through a non-raw Python string in the persistent runtime:

```sh
cat -n "$B/enums-and-errors.md"; rg -n '\$no_alloc|from_u8|big.endian|_be\b|\bbe_|>>|as u8' "$B"/{bytes-and-text,numbers,performance,standard-library,functions,cheatsheet,views}.md
```

The submission wrapper produced:

```text
<borg-runtime>:1: SyntaxWarning: "\$" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\$"? A raw string is also an option.
```

The remote command exited 0. I used raw Python command strings for subsequent submissions so regex escapes were preserved correctly.

This was my own wrapper-string mistake, unrelated to Grail. No Grail compiler output or applicable Grail documentation reference exists for it.

## Scope caveats

- The brief specifies big-endian encoding without defining additional framing rules. The implemented wire sizes are Ping **5 bytes**, Data **8 bytes**, and Ack **6 bytes**, with the kind byte first and fields in declaration order.
- Ack encodes `false` as `0` and `true` as `1`; decoding accepts any nonzero flag as true. The decoder accepts trailing bytes after a complete packet. Both behaviors were tested. The brief does not specify stricter validation or corresponding error variants.
- `Data.len` is encoded as the specified `u16` field, not followed by payload bytes, since the specified packet type contains no payload buffer.
- Allocation freedom was verified using the compiler's checked effects and allocation-path report, not an external heap profiler. The relevant public references are `$H/docs/reference.md:1153,1169–1173` and `$B/refinements.md:267–289`.

No outstanding implementation issues or known unmet requirements. No Git operations or changes to the pinned checkout were made.
~~~~

### clib_cli · `01a2c090-d1e4-76b1-938c-9ac23cfc29cf`

Handoff SHA-256: `a86b4a67282c829ff1dc03b3a36f76826845c0a467775c1a984c0ef3ceba10d6`

~~~~markdown
## Handoff — complete

Implemented **`/home/shulgin/grail/.work/p9-astra-t30/work/clib_cli/main.grl`** (34 lines).

The program declares `MiniStats` with the C field layout and all three foreign bindings, reads the first argument as a byte-exact path, calls `mini_stats` and `mini_fnv1a64`, and prints the requested unsigned decimal values. It handles missing arguments and file-read errors without aborting.

Both supplied files, `mini_crc.h` and `libmini_crc.a`, remain unchanged, verified by comparing their SHA-256 checksums before and after the work. The work directory contains only those two files and `main.grl`.

## Checks and results

All commands below ran remotely on `archlinux` with the prescribed environment prefix and working directory.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/checksum"
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/checksum-release"
python3 "$TMPDIR/verify.py" ./checksum ./checksum-release
```

| Check | Result |
|---|---|
| Formatter | Passed |
| Type and borrow checking with warnings denied | Passed |
| Uncached checking | Passed |
| Default native build | Passed |
| Release native build | Passed |
| Default executable self-tests | 16/16 passed |
| Release executable self-tests | 16/16 passed |
| Supplied input integrity | Passed |

The compiler reported `ok` for checking and no warnings or errors. The self-test's final output was:

```text
PASS: 10 valid + 6 invalid per executable: ['./checksum', './checksum-release']
```

The self-test independently calculated expected CRC32 using Python's `zlib.crc32`, FNV-1a using an unsigned 64-bit implementation, and the remaining statistics directly from the input bytes. It compared exact stdout, stderr and process exit status.

Successful cases included empty input, ASCII digits, NUL, `0xff`, mixed binary data, a Unicode filename containing a space, a non-UTF-8 filename, a dash-prefixed filename, an absolute path, an extra argument, and a 17 MiB input whose byte sum exceeds 32 bits.

### Representative output

For `123456789`:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

For an empty file:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

For 17 MiB of `0xff`:

```text
bytes=17825792 sum=4545576960 min=255 max=255 crc=1857776997 fnv=3408065805683925797
```

### Error handling

Each of these deliberate negative tests exited **1**, produced empty stdout, and wrote the following to stderr:

| Input | Stderr |
|---|---|
| No argument | `error: missing file path (usage: checksum FILE)` |
| Nonexistent file | `error: cannot read file: absent: not found` |
| Directory | `error: cannot read file: .: is a directory` |
| Empty path | `error: cannot read file: "": not found` |
| Nonexistent non-UTF-8 path | `error: cannot read file: no-\xff: not found` |
| Permission-denied file | `error: cannot read file: denied: permission denied` |

These are expected application errors, not compiler or runtime failures.

## Friction report

**No Grail compiler errors, confusing compiler diagnostics, documentation gaps, incorrect generated results, or Grail-specific workarounds encountered.** The first implementation formatted, checked, linked and ran successfully without source corrections.

There was one incidental mistake in my command submission, plus a scope limitation worth recording.

### 1. Python command-string escaping warning — category: `none`

My mistake, unrelated to Grail. I submitted a documentation search in a non-raw Python triple-quoted string containing regex escapes. The relevant remote command was:

```sh
rg -n 'fs::read\(|\.context\(|arg_bytes\(|\.show\(|return error\(' "$B"/{enums-and-errors,standard-library,cleanup-and-boundaries,cheatsheet}.md "$H/docs/reference.md"
```

The submission runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote search succeeded with exit status 0. I used raw Python string literals for subsequent command submissions. No Grail source was affected, and there was no Grail compiler output for this incident.

Public Grail documentation relevance: none; this was solely my command-string quoting mistake.

### 2. Whole-file memory requirement — category: `limitation`

The implementation uses the documented whole-file API:

```grl
data := fs::read(&path).context("cannot read file")?;
print_checksums(&data)
```

The supplied C functions accept a contiguous byte buffer and length. Consequently, the CLI requires memory proportional to file size. I did not implement streaming, invent incremental C APIs, or test memory exhaustion.

Reproduction of the largest verified case:

```sh
python3 "$TMPDIR/verify.py" ./checksum ./checksum-release
```

The relevant fixture source in `verify.py` is:

```python
success('wide-sum', b'\xff' * (17 * 1024 * 1024))
```

Both builds succeeded and produced the exact expected result shown above. No compiler error or warning occurred. This is a scope limitation, not an observed failure or a requirement shortfall.

Public references:

- `$B/host-io.md:65–74` — whole-file versus streaming file APIs.
- `$H/docs/ffi.md:71–85` — contiguous byte views crossing the C boundary as pointer and length.
- Supplied `mini_crc.h` — one-shot checksum signatures.

## Public documentation assessment

The following references were sufficient to implement the task independently:

- `$B/ffi.md:7–52, 95–133, 397–404` — foreign declarations, C record storage, writable out-parameters and source-relative archive linking.
- `$H/docs/ffi.md:21–26, 43–59, 71–80, 501–512` — exact ABI mappings, including a directly applicable `mini_crc32` binding example.
- `$B/host-io.md:20–37, 61–66, 119–138` — byte-exact argument access, recoverable file reading and stderr reporting.
- `$H/docs/reference.md:986–1006, 1663–1673` — fallible `main`, `.context(...)`, propagation and argument indexing.
- `$H/docs/style.md:428–452, 499–504` — small documented unsafe boundaries, handwritten bindings, native verification and formatting.
- `$H/docs/reference.md:1769–1773` — build, check and formatter commands.

The C out-parameter and byte-view documentation was particularly effective: neither required experimentation to discover the correct syntax.

## Remaining scope caveats

- The supplied archive was tested on the designated remote native target only.
- The defensive `mini_stats` failure branch was not force-tested: the supplied header specifies failure for a null output pointer, whereas the implementation always supplies valid writable storage.
- The standalone `mini_crc32` binding is declared, but the CLI obtains CRC32 from `mini_stats` rather than redundantly computing it twice.
- All binaries, fixtures, compiler cache and `verify.py` are confined to the designated temporary directory. No handoff file was added to the work directory.

**Final status: implemented, formatted, warning-clean, built and independently verified on both default and release builds.**
~~~~
