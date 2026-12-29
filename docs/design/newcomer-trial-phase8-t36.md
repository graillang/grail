# Grail · Gate 5 newcomer trial 36

**Verdict: NOT CLEAN** · Independent, blind, four-session trial · **29 December 2026 UTC**, `archlinux` clock  
**Commit:** `a42e729480844ae5ee94f6e5af3a8c00dadf62dc` · **Coordinator:** `01a2c185-fc5c-7e50-826b-5a32c2180525`  
**Compiler:** pinned dev binary, SHA-256 `5199135fe69c5efe6a711c1fec57028dfb6832a212dbba85520c002f384aae90`  
**Host:** `archlinux` · Linux `7.3.7-arch1-1` x86_64 · Bun 1.4.5 · GCC 16.2.1 · GNU ar 2.47 · Python 3.14.10

All four newcomers delivered working programs. All four passed the official grader, the independent contract probes and each of the three quality checks. **The zero-friction condition failed.** A newcomer could not tell why the codec's allocation report repeated one dependency. The repetition is real. Two further checks exposed an unselectable pair of generated equality methods and a bounds proof lost when an arithmetic expression is named as a constant. These findings affect inspection and static proof; none shows an allocation in the codec or a wrong program result.

## 1. Decision record

| Submission | fmt / check / build (exit) | Warnings | Official | Deep | doc | limitation | bug | poor-message |
|---|---:|---:|---|---|---:|---:|---:|---:|
| `http_server` | 0 / 0 / 0 | 0 | PASS | PASS | 0 | 0 | 0 | 0 |
| `generic_btree` | 0 / 0 / 0 | 0 | PASS | PASS | 0 | 0 | 0 | 0 |
| `zero_alloc_codec` | 0 / 0 / 0 | 0 | PASS | PASS | 0 | 1 | 1 | 1 |
| `clib_cli` | 0 / 0 / 0 | 0 | PASS | PASS | 0 | 0 | 0 | 0 |
| **Total** | **12/12 passed** | **0** | **4/4** | **4/4** | **0** | **1** | **1** | **1** |

**Controls:** 4/4 exact fresh launches, 4/4 completed; 0 observed isolation, pin, model or execution violations. **Findings:** 3 distinct, including 2 coordinator-only, not 3 plus 2. No confirmed documentation defect. CLEAN required every test and control to pass **and** no verified finding in any category. Even the tester-originated finding alone disqualifies this run. Neither a workaround nor a successful build removes a verified problem.

## 2. Reproducibility and blind controls

Paths in this report are relative to `$R` unless qualified. `B/foo.md` denotes a rendered chapter, `docs/foo.md` the corresponding allowlisted file under `$H`. A submission line number refers to `work/<task>/main.grl`. Use the following environment on **every** command, substituting a distinct stage name for `STAGE`. All trial shell, file, compiler and measurement work used `borg.exec(..., host="archlinux")`; team/session control used Borg orchestration, not a local shell. The snippets below omit the common prefix.

```bash
export H=/home/shulgin/grail/.work/gate4-a42e72948/checkout
export R=/home/shulgin/grail/.work/p9-astra-t36
export C="$H/.work/native/4c354cee6c164cd28fce57db/grail" B="$R/_book_rendered"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/STAGE" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" PYTHONDONTWRITEBYTECODE=1 GIT_OPTIONAL_LOCKS=0
cd "$R" && mkdir -p "$TMPDIR"
```

### Static checkout and inputs

The existing rendered book was used as-is. The stated empty `work/`, `tasks/` and `probes/` were missing on first listing and created under `$R` before staging. Only the coordinator read the task JSON, under `tests/design-completion/newcomer-p5/` on the pin. Each `TASK.md` contains only an H1 title, blank line and the original brief. The CLI received a copy of `mini_crc.h` and a static archive, with the fixture object built outside the task tree:

```bash
F="$H/tests/design-completion/newcomer-p5/clib"
cp "$F/mini_crc.h" work/clib_cli/
cc -O2 -c "$F/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
```

The 35-file public set was exactly the 27 rendered Markdown chapters, plus `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` under `H/docs/`. No other text served as a Grail reference. Zero matches for `\{\{(?:example|source|perf):`. The input and public manifests were made before launch and verified again after completion and at close, including set equality.

| Receipt | SHA-256 |
|---|---|
| `audit/input.sha256` · 4 briefs, header, archive | `a5af3f5c3fdb526912608685855c3af05d465ed7c8ca76b7a4c3576c67591709` |
| `audit/public.sha256` · 35 files | `0e8aad58ebe5874454799e588a834f804de63ef677981666f625c59ec4f2a4f7` |
| Each sorted `audit/*.lstat` | `4fcb015e48c4c5360bd2c6a298ad211b984a34cade6924a0ed50e6e882acfe66` |

| Phase (UTC) | HEAD / compiler | Porcelain bytes | Entries | Δ added / modified / removed |
|---|---|---:|---:|---:|
| before 2026-12-29T11:19:37.300061+00:00 | exact / exact | 0 | 13,791 | baseline |
| after 2026-12-29T11:25:25.461747+00:00 | exact / exact | 0 | 13,791 | 0 / 0 / 0 |
| close 2026-12-29T11:38:49.244166+00:00 | exact / exact | 0 | 13,791 | 0 / 0 / 0 |

`audit/snapshot.py` used `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, retaining the exact status bytes; HEAD and compiler SHA matched the header on all three passes. It recursively recorded the root and all descendants including hidden/ignored paths, without following symlinks. Each row is relative path, mode, uid, gid, device, inode, link count, size, nanosecond mtime and ctime, and link destination or null; no atime (reads may change it). Rows were sorted by path, serialized as compact JSON lines, hashed and compared by path and full row. Snapshots and the command audit are evidence, not continuous forensic tracing.

### Session and transcript audit

One concurrent batch of four direct `spawn_agent` calls, all fresh. No other tester or helper, no retry, follow-up, steering, substitution or configuration change. Every launch receipt, final roster and inspection agreed on **`openai/gpt-6.3-astra` · effort `max` · speed `standard`**. No fast/ultrafast flag. All four completed normally. `wait_agent` delivered the handoffs; no status polling. The shorter receipt files were saved to the remote host after a peer-link error on two larger transfers; no alternate execution host was used.

| Child | Exact session ID | Inspected messages | Tool inputs | Shell dispatches | Result |
|---|---|---:|---:|---:|---|
| `http_server` | `01a2c187-4885-7ba2-9de7-4a1a276b031c` | 38 | 18 | 16 | exact · completed |
| `generic_btree` | `01a2c187-48b1-7ea4-b2ab-c8c11ef66682` | 32 | 15 | 12 | exact · completed |
| `zero_alloc_codec` | `01a2c187-48c7-7059-859e-b626eef30c6a` | 26 | 12 | 10 | exact · completed |
| `clib_cli` | `01a2c187-48e0-7d44-9146-e82be0ce3d63` | 28 | 13 | 11 | exact · completed |

Post-completion `list_agents()` and `inspect_agent(target=id, include_tools=True, limit=500)` covered all four. Because inspection previews shorten long calls, the review also used complete `history_index` tool inputs for each session (none truncated). The exact task prompt matched the first message; the last message, final text and wait handoff agreed. `audit/launch.json`, `sessions.json`, `*.prompt`, `*.tools.json` (sequence, action, dispatcher code), `dispatch.py`, `dispatch.txt` and `team.sha256` preserve the evidence under `audit/`.

All 58 tool inputs were reviewed, including the remote helpers, heredocs, inline programs and redirections. The 49 shell dispatches went through `prefix + cmd`, `host='archlinux'`. Parsing the archived inputs checked the literal host, helper expression, prefix equality and orchestration API set. Each tester had only its own `TASK.md`, `work/<id>`, `tmp/<id>` and private `cache` there, the exact compiler, `GRAIL_HOME` and the public allowlist. No local trial commands, forbidden reads, implementation lookups, Git/history queries by testers, inter-task traffic, fixture source or grader exposure, or pin edits were observed. This was transcript-enforced isolation, not a claim of OS-level sandboxing. Invoking the compiler with its home is not a tester source read. Normal cached tester builds used separate private caches; they are not the no-cache checks below.

### Exact handoff files

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
06a53b0d74d39e07e5b164abf678765b435db1e255dadc783a9f2c5f341cb711  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
214dbea4115c830f6f787147701ecf69972183f31d01a0d94d1ba3f3460776e9  work/generic_btree/main.grl
f50ba4b9b16d5287698f16eae0cdbecc54f1bd7b47863ce235149f78b1a50064  work/http_server/main.grl
d431e5ccd877d498390ac9f1d21c9b0f93335bc55bc9067bf25e1376bb22c455  work/zero_alloc_codec/main.grl
```

## 3. Verification and official grade

`audit/quality.py` ran each of the following from the corresponding untouched `work/<id>`, with `STAGE=quality-<id>`:

```bash
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$TMPDIR/app"
```

Each formatter was silent; each check returned `ok` and empty stderr. Builds wrote only link/finish progress on stderr, no warnings. Exact argv, streams, status and filesystem observations are in `audit/quality.json` and `audit/<task>.{fmt,check,build}.{out,err}`. Per-task cache and `target` paths began absent. Linux inotify monitored the work and temporary parents across each command for `cache`/`target` events, backed by presence checks: **0 events, 0 residual directories, 0 warnings**. No output was built in the pin.

`audit/quality.py` then used separate physical copies `grading/<id>` with `STAGE=grade-<id>`, from each copy:

```bash
bun "$H/tools/grade-newcomer-p5.mjs" --task "$id" --dir "$R/grading/$id" --compiler "$C"
```

Grader SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. The explicit compiler avoids any pin build. The grader rebuilds its C fixture in the grading copy, not the CLI handoff. The four graded source hashes matched. Each `audit/<id>.grade.rc` is **0**, grader stderr empty:

```text
PASS [http_server]: port=35551, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The grader exercises four server routes, dev/release output for the tree and codec, and two files plus a missing path for the CLI. Its checks are not a proof of tree structure, allocation freedom or concurrent draining. Those were tested independently.

## 4. Independent contract probes

Run `python3 probes/suite.py` from `$R` under the common prefix. It assigns per-stage environments and captures `audit/probes.json` and `probes/<id>/*.receipt`. Final run: all four task commands plus both auxiliary controls exited **0**. For tree and codec the harness preserves the submitted declarations and helpers before `fn main()`, substituting only a new test driver. The official grader tested the original mains. HTTP and CLI probes execute the actual uncached quality builds. Nothing in `work/` was edited.

| Task | Independent check and reproducible receipt | Observed result |
|---|---|---|
| HTTP | `probes/http_server/deep.py:6–75`, `deep-http_server.receipt` | `LISTEN` visible before connecting, loopback ports 45393 and 46159. Exact status, length, close, body, CRLF and EOF; 8 fallback routes, empty/UTF-8/escaped/nested echo, query exclusion, exact 65,536-byte header, 3 terminator splits, 196,615-byte split body, 4 malformed/incomplete sends and 32 resets. Socket FDs were 1 → 1 after 512 sequential replies; 25 with 24 stalled during 384 exchanges on a 24-worker pool. Split shutdown waited for its body; new connect refused and 24/24 drained in reverse order after `bye`. Idle close 3.001 s. Both exits 0, no extra output. |
| Tree | `probes/generic_btree/tree.grl:136–206`, `deep-generic_btree.receipt`, `limit.receipt` | Dev and release: 8,192 keys, ascending, descending, modular and alternating extremes; five passes per order, 163,840 numeric inserts per build. Every old value, lookup, count, miss and exact traversal checked against an array oracle. Recursive key bounds, 1–3 entries, child arity, equal leaf depth; heights 8/12/9/11. 32,768 owned string-pair inserts over 16 lifetimes plus 0, high bit and maximum u64. Dev repeat under 192 MiB address-space cap: peak RSS 12,412 KiB. |
| Codec | `probes/zero_alloc_codec/codec.grl:117–161`, `deep-zero_alloc_codec.receipt`, `alloc.receipt` | Dev and release each: 196,608 packets (65,536 per kind), arithmetic reference bytes, every u16 length, extrema, all short input/output sizes, unchanged failed writes, exact-fit nonzero-offset slices and sentinels. 253 invalid tags × 9 sizes = 2,277 exact `BadKind` checks, three valid single-byte tags too short, all 256 Ack flag bytes, trailing data. `sweep`: `alloc 0`, `promises no_alloc`. |
| CLI | `probes/clib_cli/deep.py:5–28`, `deep-clib_cli.receipt` | 279 exact successes vs Python byte extrema/sum, `binascii.crc32` and an independent masked FNV-1a loop. Includes every singleton, empty, page boundaries, binary files, dash/space, newline, UTF-8 and raw-byte paths, extra arg and 16,843,216 bytes with sum 4,295,020,080. Eight failures (no argument, empty path, absent, dangling link, directory, permission denied, invalid-byte missing, overlong) all rc 1, empty stdout, explanatory stderr. Peak child RSS 31,112 KiB. |

**Allocation control.** `probes/zero_alloc_codec/alloc.sh` stopped at the dev probe's `sweep` entry, then armed 22 Grail `rt_alloc*`/`rt_grow*` entry breakpoints selected from the executable. The full sweep reached normal exit without a hit. An independent growing-vector control stopped at `rt_alloc_unzeroed` (breakpoint 12). This supplements the compiler's call-graph check, not a claim about all system allocations. A debugger source-location warning on the positive control was not a compiler warning. The memory cap and descriptor samples bound these runs, not all possible workloads.

**Scope.** This is a task-level test, not full HTTP conformance. The server implements close-after-one-response, a header bound and read/write deadlines (`main.grl:5–6,18–56,58–65`), not persistent connections or chunked decoding. No unstated requirement for those features or percent decoding was added. The codec's byte order and required errors are contractual; a separate trailing-data or noncanonical-Boolean rejection policy is not. Deliberate out-of-contract cases were checked for behavior, not used to invent new failures.

## 5. Counted findings and independent reproductions

All three start from the unmodified codec. `probes/effects/main.grl` is byte-identical to it. Run the following in that directory with the environment in §2 and a fresh stage cache. Paths below in this section are relative to `probes/effects/`. Where examples alter an annotation or expression they do so **only on probe copies**.

### F1 · `poor-message` · Tester-originated · Indistinguishable inferred dependencies

**Where.** `zero_alloc_codec/main.grl:27–57`, in particular stores at 34, 42, 43 and 52. `docs/reference.md:1114–1125,1160–1176` describes declared vs inferred effects and how to inspect dependencies. The interface is supposed to show where a claim relies on inference.

```bash
"$C" check main.grl --report effects:main::encode
"$C" check main.grl --no-cache --report effects:main::encode --json
"$C" check main.grl --no-cache --report effects:main::verify
```

All exit 0. First command, exact:

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared)
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared)
  $no_alloc: main::encode -> [u8]::store_u16_be (inferred, not declared)
published summaries: non-std modules (computed effects, format 31; 0 = absent, 1 = may happen; execution = hazard bitmask, nondeterministic = reason code)
  main::encode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via store_u32_be promises no_alloc
```

The first two records are also identical in JSON, including `callers:1`:

```json
{"root":"main::encode","effect":"no_alloc","declared":false,"status":"computed","path":["main::encode","[u8]::store_u32_be"],"callers":1}
```

There are **three** source calls but **two** identical rows, with neither locations nor a distinguishing property. This is not a usable call-site count or a list of unique displayed paths. `verify` repeats it transitively. `replay.sh` and `confirm.sh` compared all nine combinations of `encode`, `decode`, `verify` and no-cache, ordinary and repeated checks byte-for-byte against the tester logs. All matched. `query.sh` records text/JSON results. `reduce.py` reproduces without either derive or the decoder. `controls.py` shows one to four identical straight-line stores give one row, not one per source call.

**Separation from F2.** `extra.py` → `test-genuine/main.grl:3–6` guards length ≥5, then checks stores at 1 and 2. Only the first is guaranteed to fit; the two different proof situations still render as identical dependencies (`test-genuine/main.out`). This check-only example needs no computed size guard. We do not infer an internal compiler cause or a wrong allocation effect. A reader needs either a unique row per displayed dependency, or enough source/proof information to distinguish them. One presentation finding across callers, formats and cache states.

### F2 · `limitation` · Coordinator-only · Named arithmetic size defeats a bounds proof

**Where.** `zero_alloc_codec/main.grl:22–24,38–43,47–52`. The tester correctly distinguished `panic 1` from allocation. Independent reduction showed a separate, avoidable proof loss behind the reported store witness. On a copy changing only `encode`'s `$no_alloc` to `$no_panic`, the checker points to `strict.grl:42:36`, `encode -> store_u32_be` (`proof-sub/strict.out`). Replacing the two computed size initializers with `8` and `6` changes the witness to `rt_abort`, not a whole-encoder proof. The following eliminates the match, derives, arithmetic on runtime inputs and every other store.

`proof-mcst/strict.grl:1–7`:

```grl
const N: u64 = 5;
const M: u64 = N + 1;
$no_panic fn send(out: &mut [u8]) {
    if out.len() < M { return; }
    out.store_u32_be(1,42);
}
fn main() { mut buf: [16]u8 = [0;16]; send(&mut buf); }
```

```bash
python3 proof.py
"$C" check proof-mcst/strict.grl --no-cache       # rc 1
"$C" check proof-mexpr/strict.grl --no-cache      # rc 1: initializer 5 + 1
"$C" check proof-mlit/strict.grl --no-cache       # rc 0: initializer 6
"$C" check proof-minline/strict.grl --no-cache    # rc 0: compare with N + 1
```

Exact first rejection:

```text
error[E6221]: `$no_panic` function `send` can fail: it calls send -> store_u32_be
 = a callee leaves a runtime check, so the whole chain has to be check-free
 --> proof-mcst/strict.grl:5:26
  |
5 |     out.store_u32_be(1,42);
  |                          ^
  |
  = help: the effect of `store_u32_be` is inferred; it does not declare `$no_panic`
```

Offset 1 plus 4 bytes needs 5 bytes. Every reaching path has ≥6 bytes. Literal and inline forms print `ok`. `guards.py` also checks an actually insufficient guard, correctly rejected. The same issue appears in the inferred row on a `$no_alloc` function even without demanding `$no_panic` (`proof.log`). See `B/compile-time.md:13–15,60–65` (composed module constants), `B/cheatsheet.md:172` (early guards), `docs/reference.md:190–200,1153–1154`, `B/refinements.md:191–199,291–293` and `B/introduction.md:127–129` (conservative proof). The language may safely retain a check; this is a **limitation** in proving equivalent basic size expressions, not unsound execution, a false claim of heap use or a separate documentation defect. The isolated one-store example has one report row, so F1 is not needed to observe F2.

### F3 · `bug` · Coordinator-only · Derived equality rows cannot be selected separately

**Where.** `zero_alloc_codec/main.grl:7–19` derives `Eq` on `Packet` and `CodecErr`, used at 90 and 95. See `docs/reference.md:759–765` (generated `ops::Eq`), `1114–1118` and `1168–1173` (per-function summaries and `module::Type::method` selection).

```bash
"$C" check main.grl --no-cache --report effects
for k in eq Packet::eq CodecErr::eq; do
  "$C" check main.grl --no-cache --report "effects:main::$k"
done
```

Full report exits 0. `all.log:13–14`:

```text
  main::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
  main::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
```

All three selectors exit **1**, also with `--json` (`confirm.log`):

```text
grail: effect report needs a declaration or one emitted instance; cannot resolve `main::eq`
grail: effect report needs a declaration or one emitted instance; cannot resolve `main::Packet::eq`
grail: effect report needs a declaration or one emitted instance; cannot resolve `main::CodecErr::eq`
```

**Controls.** Run `python3 controls.py`. At `single/main.grl:1–3`, a single `$derive(Eq)` on `A` produces one row selectable as `main::eq` (0). At `double/main.grl:1–5`, adding `B` produces two `main::eq` rows, and neither the displayed selector nor `main::A::eq` nor `main::B::eq` resolves (1). `manual/main.grl:1–3`, an ordinary inherent method, is selectable as `main::A::eq` (0). These programs have no codec stores. Unlike F1, this prevents a documented query from returning a single summary; it is not just untidy display. Count one selection/identity bug, not separate bugs per name or output format.

## 6. Complete friction adjudication

`none` means the candidate was checked but did not establish a Grail defect. It does not erase the experience. The probe drivers in §4 and `bash probes/replay/replay.sh` from `$R` (fresh `STAGE=replay`) provide the behavioral reproductions. `python3 probes/replay/extract.py` validates paths against the 35-file manifest and emits the referenced line ranges (`probes/replay/refs.txt`). The original wording and commands appear in §7. Source line references below are to the named handoff unless otherwise specified.

### HTTP server

| Candidate | Independent check | Decision |
|---|---|---|
| H1. API search | Replayed the tester's exact `rg -in` pattern across the manifest: 0 matches, rc 1. `socket\|listen\|network` as regex alternatives returned 96 matching lines, rc 0. `B/standard-library.md:77–86,95–115` explicitly selects `socket`, distinguishes `net`, explains port 0 and graceful shutdown. `docs/reference.md:1429–1441` gives TCP signatures used at 58–98. | `none` — missed guessed spelling; direct API guidance exists. |
| H2. Shutdown/captures | `B/concurrency.md:440–446,462–470,504–522`, `B/standard-library.md:111–115,125–130`, `docs/reference.md:1353–1362,1405–1411`. Lines 67–80, 91–98 move each stream, defer close, share a listener borrow, wake accept and drain the scope before final close. §4 exercised refusal and 24 held connections. | `none` — no cancellation workaround or handle failure. |
| H3. Flush | `B/host-io.md:26`, `B/standard-library.md:432–434` specify direct unbuffered writes. The probe read line 89 through a pipe before creating clients on each launch. | `none`. |
| H4. Reading complexity | `B/closures.md:45–51`, `B/standard-library.md:240–257`, `B/bytes-and-text.md:136–148`, `docs/style.md:138–155`. Checked and built copies `probes/replay/http/{first,refactor}.grl` uncached with warnings denied. The first passed the independent HTTP suite too. Formatting the refactor gave the exact final file. Lines 8–56 factor the deadline and length handling. | `none` — ordinary refactor, not a language constraint. |
| H5. Python escape | Tool input sequence 12, line 3; see dispatcher table. | `none`. |

### Generic B-tree

| Candidate | Independent check | Decision |
|---|---|---|
| T1. Generic comparison | `B/generics.md:235–248`, `docs/reference.md:671–675` cover borrowed fields, natural operators and the Eq superinterface. Lines 24–32 pass numeric, owned-string and float runs; no manual comparison call or extra bound. | `none`. |
| T2. Recursive storage | `B/records-and-vectors.md:41–44` explicitly gives the indirect child vector used at 12–16. Deep traversal verified nontrivial balanced heights. | `none`. |
| T3. Moving entries | `B/records-and-vectors.md:60–69`, `B/ownership.md:215–218`. Lines 46–74,107–119 use `split_off`, `pop`, `insert`, `mem::replace`; exact old strings, stable length and repeated ownership cycles verified. | `none`. |
| T4. Borrowed lookups/traversal | `B/ownership.md:235–243,296–314` gives receiver and accumulator lifetimes and slot dereference. Lines 35–44,76–86,103–105,121–134 pass lookups, misses and sorted traversals in both modes. | `none`. |
| T5. Constructors | `B/generics.md:72–80` gives type-qualified construction. Lines 50,96,114,137,163 compiled directly. | `none`. |
| T6. Float equality | `B/generics.md:245–248` distinguishes IEEE equality and total order. Rebuilt and ran `probes/replay/tree/floats.grl` with two distinct NaN payloads, ±0, ±1. The reverse-order test at 30 handled both ties: `float keys ok`, rc 0. | `none`. |
| T7. Formatter | `docs/style.md:25`, `B/cheatsheet.md:168`. Rebuilt and ran the pre-format copy; `fmt` on its duplicate expanded only the line 164 vector (`probes/replay/tree/fmt.diff`), output byte-identical to the handoff. `fmt --check` then silent. | `none`. |
| T8. Python escape | Input sequence 14, line 2. | `none`. |

### Zero-allocation codec

| Candidate | Independent check | Decision |
|---|---|---|
| Z1. Repeated dependencies | §5 F1; exact filtered repro, text and structured output, no-cache and private cache, reduced call tests. | `poor-message`, once. |
| Z2. `panic 1` alongside `alloc 0` | `docs/reference.md:1117–1125,1132–1133,1153–1154`, `B/cheatsheet.md:172`, `B/bytes-and-text.md:243–253`. `encode`, `decode`, `verify` each report `alloc 0 panic 1` and `promises no_alloc`. Runtime stress and allocation control passed. A may-trap path is not a heap effect. | `none` for mixing up the flags. The narrower proof limitation uncovered by a new `$no_panic` experiment is F2 only. |
| Z3. Wire policy | `tasks/zero_alloc_codec/TASK.md:4–6`, lines 33–54,63–81. Independently assembled Ping/Data/Ack bytes and checked trailing bytes and flags 0 through 255. Zero encodes false, 1 true; decoding accepts nonzero as true. No required error variant for those extensions. | `none`. |
| Z4. Python escape | Input sequence 12, line 1. | `none`. |

Additional decisions were checked rather than counted as problems. `B/enums-and-errors.md:43–49,473–483` covers discriminant conversion and scalar payload matching; `B/records-and-vectors.md:298–304`, `B/cheatsheet.md:148–152` cover stack-to-view conversion. `docs/reference.md:190–200,253–257,759–776,1153` covers endian methods, derives and literal failures. They worked at lines 7–19,29–54,64–81,86–114. Structural equality itself passed; asking the compiler to select its generated summaries is the different issue in F3.

### C-library CLI

| Candidate | Independent check | Decision |
|---|---|---|
| C1. Uppercase-only `\xHH` expectation | `B/host-io.md:32–37`, `B/standard-library.md:379` specify lossless hexadecimal escaping, not forced uppercase. `python3 -I -B verify-uppercase.py "$R/tmp/quality-clib_cli/app"` from `probes/replay/cli` failed at line 40 as reported (rc 1). The actual bytes displayed `raw_\xff`, not `raw_\xFF`. The corrected `verify.py` passed all 16 cases (rc 0). Deep tests also read raw-byte filenames. | `none` — faulty assertion. |
| C2. Python escape | Input sequence 14, line 2. | `none`. |

`work/clib_cli/mini_crc.h:7–20` matches the field order and foreign signatures at lines 4–15. `docs/ffi.md:21–28,71–86,225–232,472–518` and `B/ffi.md:46–52,122–131` describe source-relative linking, the pointer/length pair and the output slot. `B/host-io.md:20–37,59–66`, `docs/reference.md:999–1006` and `docs/style.md:168–178` address recoverable I/O and context. Reading bytes, checking C status, retaining path and reason, and linking outside the work directory were verified using the staged archive, not just the grader's copy. No missing API or workaround was required.

### Dispatcher warnings and coordinator controls

`python3 audit/dispatch.py` parsed, **without executing**, the exact archived input strings with Python warnings enabled. This independently reproduced every dispatcher warning in `audit/dispatch.txt`. Line here means line within the tool input, not a Grail source line.

| Task | Sequence:line | Escape producing Python `SyntaxWarning` |
|---|---|---|
| HTTP | 12:3 | `\.` |
| Tree | 14:2 | `\.` |
| Codec | 12:1 | `\$` |
| CLI | 14:2 | `\(` |

All were own-language string quoting errors during document searches. The searches reached the peer. None is a Grail diagnostic or a documentation gap. As a cross-check on coordinator attribution: an initial probe-control `println(x.len())` was correctly rejected with instructions to use an f-string (`B/host-io.md:26` for output, `docs/reference.md:107` and `B/bytes-and-text.md:218–219` for formatting); the corrected allocating control worked. Coordinator setup or tooling errors (including a manifest-script placeholder corrected before establishing the baseline and a malformed follow-up search corrected with fixed-string matching) are not tester failures. The CLI probe was rerun on its own with rc 0. No changed Grail submission or patched grader was used to obtain a pass.

### Evidence map

The complete receipts stay beside this report. `audit/{before,after,close}.txt` and `.lstat`, the two delta JSON files and empty `.status` files cover the pin. `audit/input.sha256`, `public.sha256`, `handoff.sha256` and `team.sha256` cover the staged files, reference set, six submitted files and session records. `audit/probe-files.sha256` indexes the independent scripts, generated inputs and probe logs. Verify from `$R` with `sha256sum -c --quiet audit/{input,public,handoff,team,probe-files}.sha256`. The publication hash is external to this document.

## 7. Verbatim tester handoffs

Each block below contains the tester's final message, not a reconstruction. The outer fences, task headings and message hashes are editorial. Statements inside are the testers' own assessments; the independent decisions above control the verdict.

### http_server

Message SHA-256: `7ebddf66ef708f4255676c7d2d1dc59f2d3fc71f00f8a8191a086fcce4924dad`

````markdown
## Handoff — implemented and verified

**Completed:** `/home/shulgin/grail/.work/p9-astra-t36/work/http_server/main.grl`

The work directory was initially empty. It now contains only `main.grl` (99 lines, 3,111 bytes). All test files, executable outputs, logs and intermediate source versions are in the assigned private `$TMPDIR`.

### What works

| Requirement | Result |
|---|---|
| Bind `127.0.0.1:0` and announce `LISTEN <port>` | Passed, including immediate visibility through a stdout pipe |
| `GET /health` | `200 OK`, body `ok` |
| `GET /echo/<msg>` | `200 OK`, exact message bytes |
| `POST /shutdown` | `200 OK`, body `bye`, graceful exit |
| Other routes and unsupported methods | `404 Not Found`, body `not found` |
| Valid HTTP framing | Exact status line, CRLF, byte-accurate `Content-Length`, `Connection: close`, and EOF verified |
| Concurrent handling | 120 successful parallel exchanges while another request remained incomplete |
| Graceful shutdown | New connections refused; 20 previously accepted incomplete requests subsequently completed |
| Linear resources | Each stream is closed by `defer`; listener closes after the task scope drains |
| Formatting and checking | Passed, including `--deny-warnings` |
| Exit status | 0, with no unexpected stdout or stderr |

The server uses `socket::Listener`, a shared listener borrow inside `task_scope`, and an owned stream moved into each handler. Listener shutdown wakes the accept loop without cancelling the other handlers.

### Exact verification commands and results

All commands were dispatched through `borg.exec(..., host="archlinux")` after the requested host discovery and with the full supplied environment prefix. The following are the command portions after that prefix.

```sh
set -o pipefail
"$C" fmt main.grl 2>&1 | tee "$TMPDIR/fmt.log" &&
"$C" fmt --check main.grl 2>&1 | tee "$TMPDIR/fmt-check.log" &&
"$C" check main.grl --deny-warnings 2>&1 | tee "$TMPDIR/check.log" &&
"$C" build main.grl -o "$TMPDIR/server" 2>&1 | tee "$TMPDIR/build.log" &&
python3 "$TMPDIR/test.py" "$TMPDIR/server" 2>&1 | tee "$TMPDIR/test.log"
```

**Exit status: 0.** Exact compiler and formatter output:

```text
formatted main.grl
    Checking [18/18] main
    Finished check in 0.09s (17 cached, 1 checked)
ok
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t36/tmp/http_server/server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t36/tmp/http_server/server in 0.13s (17 cached, 1 compiled)
```

`fmt --check` itself produced no output and succeeded.

Exact integration-test output:

```text
startup: LISTEN 36549
routes: exact status, length, close, body, EOF OK
fragmentation: OK
split body: OK
early EOF / reset: OK
parallel: 120 exact replies while a header was stalled
shutdown: bye, refused new connection, drained stalled echo
exit: 0, no extra stdout or stderr
```

Additional shutdown and repeated-connection testing:

```sh
set -o pipefail
python3 "$TMPDIR/drain.py" "$TMPDIR/server" 2>&1 | tee "$TMPDIR/drain.log"
```

**Exit status: 0.** Exact output:

```text
startup: LISTEN 37667
512 sequential responses including EOF: OK
20 accepted incomplete requests drained after bye: OK
exit: 0, no extra stdout or stderr
startup: LISTEN 44685
exit: 0, no extra stdout or stderr
idle EOF and shutdown after 3.003s
```

The tests also covered a 48,000-byte echo, UTF-8 bytes, empty echo, query exclusion, fragmented header terminators, split request bodies, early client disconnects and reset connections.

### Friction report

I encountered **no Grail compiler errors, warnings, runtime aborts, or failed integration tests**. The first implementation checked and built successfully. I subsequently simplified its nested read logic and retested the resulting implementation.

Every friction point I encountered follows.

#### 1. Finding the networking API — `none`

My initial documentation search was too narrowly phrased:

```sh
rg -n -i 'http.server|http_server|tcp.listener|tcp_listen|tcp_accept|net::tcp|http::serve|tcp.bind' \
  "$B"/*.md \
  "$H/docs/"{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md
```

It produced no matching lines. I had guessed the API naming incorrectly. A broader search including `socket|listen|network` found the appropriate documentation immediately.

Relevant public references:

- `standard-library.md:77–86` — selecting `socket` rather than `net`.
- `standard-library.md:95–115` — binding, stream signatures and listener shutdown.
- `reference.md:1429–1441` — precise TCP signatures.

**Assessment:** My search vocabulary, not a missing API or defective documentation. No compiler diagnostic involved.

#### 2. Choosing a shutdown mechanism and capture strategy — `none`

There were several documented approaches: cancelling one task, nesting scopes, polling a flag, and shutting down the listener directly. Initially I needed to establish which approach would allow the listener to remain owned outside the scope while handlers could stop acceptance without cancelling siblings.

The successful pattern is in `main.grl:78–80,86–98`:

```grl
task_scope([&listener] |handlers| {
    loop {
        stream := listener.accept(0) ?? break;
        handlers.spawn([move stream, &listener] || handle(stream, &listener));
    }
});
listener.close()?;
```

Relevant public references:

- `concurrency.md:440–446` — scope waiting and dropped task handles.
- `concurrency.md:462–470` — targeted cancellation versus listener shutdown.
- `concurrency.md:504–522` — handler timeouts and permitted shared captures.
- `reference.md:1353–1362,1405–1411` — task ownership and cancellation.
- `standard-library.md:111–115,125–130` — waking `accept` and subsequently closing the listener.

**Assessment:** This required reading across sections, but the documentation was sufficient and the documented mechanism worked. No workaround or compiler error.

#### 3. Determining whether stdout required an explicit flush — `none`

The task explicitly requires flushed startup output, so I checked whether a separate flush operation was needed.

`host-io.md:26` and `standard-library.md:432–434` specify that `println` writes unbuffered. The implementation therefore uses:

```grl
println(f"LISTEN {listener.port()}");
```

The test harness waits for this line through a pipe before opening any client connection. It succeeded on every run.

**Assessment:** Resolved by the documentation; no missing feature or diagnostic.

#### 4. Request-reading complexity — `none`

My first implementation accumulated header bytes correctly but placed the body-draining code inside several nested conditions and duplicated deadline calculations. It worked, but was unnecessarily difficult to read.

I preserved it as `$TMPDIR/first.grl`. The final implementation extracts `content_length` and a local `read_some` function, sharing one monotonic deadline across reads.

Relevant public references:

- `closures.md:45–51` — capturing local functions.
- `standard-library.md:240–257` — monotonic timing.
- `bytes-and-text.md:136–148` — byte-slice searching and splitting.
- `style.md:138–155` — guard clauses and local helpers.

Exact first-check output:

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
    Finished check in 1.26s (9 cached, 9 checked)
ok
```

Exact first-build output:

```text
   Compiling [10/18] clone
   Compiling [11/18] vecs
   Compiling [12/18] strings
   Compiling [13/18] hash
   Compiling [14/18] io
   Compiling [15/18] time
   Compiling [16/18] ip
   Compiling [17/18] socket
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t36/tmp/http_server/first (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t36/tmp/http_server/first in 1.58s (9 cached, 9 compiled)
```

Exact pre-format refactor check:

```text
    Checking [18/18] main
    Finished check in 0.09s (17 cached, 1 checked)
ok
```

**Assessment:** My own implementation quality issue, resolved by refactoring. Both versions worked.

#### 5. Escape warning in my command-dispatch string — `none`

During a documentation search I put a regex containing `\.` into a non-raw Python string used to dispatch the remote shell command. The dispatcher emitted:

```text
<borg-runtime>:3: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The remote documentation search still succeeded. I used raw string literals for subsequent dispatches.

**Assessment:** My Python string-escaping mistake, not a Grail diagnostic. No Grail public-file reference applies.

### Implementation boundaries

These are deliberate application limits, not identified Grail limitations:

- Request headers are bounded at 64 KiB.
- Request reading has a three-second total deadline; writes also have a three-second timeout. An idle client therefore cannot prevent shutdown indefinitely.
- The server handles one request per connection. It drains declared `Content-Length` bodies, but does not implement chunked request decoding, persistent connections or general-purpose HTTP protocol extensions.
- Echo returns the path suffix without percent-decoding; query parameters are excluded.
- Linear closure was checked by the compiler and exercised dynamically through EOF, repeated requests and shutdown. I did not perform independent descriptor instrumentation.

### Preserved private artifacts

Under `/home/shulgin/grail/.work/p9-astra-t36/tmp/http_server`:

| File | Purpose |
|---|---|
| `server` | Verified final executable |
| `test.py`, `drain.py` | Reproducible integration tests |
| `test.log`, `drain.log` | Final test results |
| `fmt.log`, `fmt-check.log`, `check.log`, `build.log` | Final compiler and formatter logs |
| `first.grl`, `first` | Original working implementation and executable |
| `first.log`, `first-build.log`, `first-test.log` | Original verification results |
| `refactor.grl`, `refactor.log` | Simplified implementation before formatting and its check |
| `cache/` | Private compiler cache |

There are no failing Grail snippets to preserve because no Grail invocation failed.

**Final status: complete.** The requested `main.grl` is formatted, clean-checking, built and independently exercised against the specified HTTP and graceful-shutdown behavior.
````

### generic_btree

Message SHA-256: `e7e833eeded66c96c92eb360108603cd4697195d2b759f295b6f566e3195aadf`

````markdown
## Handoff: complete

Implemented and verified `$W/main.grl` on `archlinux`. It is the only file in the work directory. There were no supplied files to preserve.

Both development and release executables exited **0**, produced zero bytes of stderr, and printed exactly:

```text
OK u64=50 str=10 sorted=true
```

### Implementation

- **Order-4 B-tree, minimum degree 2**, with recursive child vectors, median promotion, bottom-up splitting, and root growth.
- `BTree<K: order::Ord, V>` implements `new`, `len`, `insert`, `get`, and `in_order` (lines 89–127).
- Generic comparisons use natural `<` and `==` operators (lines 24–32). No manual comparison-interface calls or additional `Copy`/`Clone` bounds.
- Overwrites return the previous owned value using `mem::replace`, without changing the length.
- In-order traversal returns a vector of borrowed keys.
- Both required instantiations and their assertions are in `main()` (lines 136–185), including the exact numeric permutation, five overwrites, all lookups, and strict traversal ordering.

### Verification

All shell commands ran through `borg.exec(..., host="archlinux")` with the full supplied environment prefix. The following are the exact substantive verification commands after that prefix, with log redirections omitted for readability:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/main"
"$TMPDIR/main"
"$C" build main.grl --release --no-cache --deny-warnings -o "$TMPDIR/release"
"$TMPDIR/release"
```

Every command succeeded.

- Initial formatter output: `formatted main.grl`
- Subsequent `fmt --check`: silent, exit 0.
- Cached compiler check:

```text
    Checking [13/13] main
    Finished check in 0.07s (12 cached, 1 checked)
ok
```

- Uncached compiler check:

```text
ok
```

Both executable outputs were also compared byte-for-byte:

```sh
printf 'OK u64=50 str=10 sorted=true\n' > "$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/main.out"
cmp "$TMPDIR/expected" "$TMPDIR/release.out"
test ! -s "$TMPDIR/main.err"
test ! -s "$TMPDIR/release.err"
```

Both stdout files contained 29 bytes; both stderr files contained zero bytes.

### Additional private tests

Preserved in `$TMPDIR`, outside the deliverable.

**`probe.grl`** — initial standalone numeric insertion, traversal and lookup probe.

```sh
"$C" check "$TMPDIR/probe.grl" --deny-warnings
"$C" build "$TMPDIR/probe.grl" -o "$TMPDIR/probe" --deny-warnings
"$TMPDIR/probe"
```

Output: `50`, exit 0.

**`stress.grl`** — ascending, descending and permuted insertion of 4,096 numeric keys each, missing-key lookups, replacement of every value, exact traversal contents, node occupancy, child counts, and equal leaf depths. Also exercised 1,000 owned string keys with owned string values.

```sh
"$C" build "$TMPDIR/stress.grl" --deny-warnings -o "$TMPDIR/stress"
"$TMPDIR/stress"
```

Exact output:

```text
mode=0 n=4096 height=8
mode=1 n=4096 height=11
mode=2 n=4096 height=8
strings n=1000 height=6
```

Exit 0.

**`floats.grl`** — additional generic ordering verification with two distinct NaN payloads, signed zero, ordinary floating-point keys, replacement, lookup, and traversal.

```sh
"$C" build "$TMPDIR/floats.grl" --deny-warnings -o "$TMPDIR/floats"
"$TMPDIR/floats"
```

Output: `float keys ok`, exit 0.

Complete compiler logs are preserved as `probe.log`, `probe-build.log`, `check.log`, `clean-check.log`, `build.log`, `release-build.log`, `stress-build.log`, and `floats-build.log` in `$TMPDIR`.

### Friction report

**No Grail compiler errors, warnings, runtime failures, or failed assertions occurred.** The first implementation passed its initial compiler check and native probe. The subsequent complete program and additional tests also passed without source corrections.

The following records the points I needed to resolve as a newcomer, including the one mistake outside Grail.

| Candidate | Primary category | Experience and resolution |
|---|---|---|
| Generic comparison operators | `none` | Initially needed to establish whether `order::Ord` also provided equality and allowed comparisons of borrowed, non-copyable generic keys. `$B/generics.md:235–248` and `$H/docs/reference.md:671–675` explicitly document both. The direct expressions at `main.grl:26,30` compiled and worked. |
| Recursive generic node storage | `none` | Needed to establish whether recursive children required boxes. `$B/records-and-vectors.md:41–44` explicitly documents `children: []Node<K, V>` as sufficient indirection. Used that representation directly at `main.grl:12–16`. |
| Moving entries during splitting | `none` | Needed ownership-preserving operations rather than copying keys or values. `$B/records-and-vectors.md:60–69` documents `split_off`, `pop` and `insert`; `$B/ownership.md:215–218` documents `mem::replace`. These worked together without a workaround, including for owned string pairs. |
| Borrowed lookup and traversal | `none` | The distinction between receiver lifetime elision and stored reference lifetimes required attention. `$B/ownership.md:235–243,296–314` gives the relevant rules, including the traversal accumulator and dereferencing vector entries. Applied them at `main.grl:35–44,76–86,103–105,121–134`. No borrow-checker rejection. |
| Generic constructor syntax | `none` | `$B/generics.md:72–80` explains explicit type arguments on the type rather than on the constructor. `Node<K, V>::new()` and both concrete `BTree` constructors worked as written. |
| Floating-point ordered-key equality | `none` | `$B/generics.md:245–248` explains why IEEE NaN equality differs from total-order equivalence. After the first less-than comparison, the implementation also checks reverse ordering when equality is false. The private `floats.grl` test confirmed the documented behavior. |
| Formatter behavior | `none` | The original long string-vector literal was expanded over multiple lines, consistent with `$H/docs/style.md:25` and `$B/cheatsheet.md:168`. Subsequent format checks were clean. The pre-format source is preserved as `$TMPDIR/first.grl`. |
| Dispatcher quoting mistake | `none` | My own Python string escaping mistake while dispatching a documentation search, not a Grail or remote-shell defect. A non-raw dispatcher string contained `\.`. Subsequent dispatches used raw strings. The remote search itself succeeded. |

The exact dispatcher warning was:

```text
<borg-runtime>:2: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

No Grail failing snippets exist to preserve because none of the Grail compilation or execution attempts failed. I found no substantiated `doc`, `limitation`, `bug`, or `poor-message` candidate in this exercise.

**Final state:** formatted, clean-checking `main.grl`; required behavior verified in development and release builds; all test sources, logs, caches and executable outputs confined to the private `$TMPDIR`.
````

### zero_alloc_codec

Message SHA-256: `ad7fa7ea358dedd73cccc70407b0c2816bca5e33792bedcbb31fbb635ef2b362`

````markdown
## Handoff — complete

Implemented and verified `/home/shulgin/grail/.work/p9-astra-t36/work/zero_alloc_codec/main.grl` on `archlinux`. The work directory was initially empty and now contains only `main.grl`. All test programs, executables, logs, and compiler cache files are in the private `TMPDIR`.

**Final result:** formatting clean, checker clean with warnings denied, native build successful, exit status 0, empty stderr, and exact stdout:

```text
OK roundtrip=3 errors=4
```

### Implementation

| Requirement | Location | Result |
|---|---|---|
| Typed `Kind`, payload-bearing `Packet`, `CodecErr` | `main.grl:1–19` | Pass |
| `$no_alloc` big-endian encoder | `main.grl:27–57` | Pass |
| `$no_alloc` decoder with checked `Kind::from_u8` | `main.grl:59–84` | Pass |
| Round-trip and independent wire-byte comparisons | `main.grl:86–91` | Pass |
| All three variants through one stack `[64]u8` | `main.grl:100–108` | Pass |
| All four required error cases, including exact `BadKind(99)` payload | `main.grl:110–114` | Pass |
| Required output and normal exit | `main.grl:117–120` | Pass |

Wire layout: Ping is 5 bytes, Data is 8 bytes, Ack is 6 bytes. Each begins with its one-byte discriminant, then a big-endian `u32`. Data adds a big-endian `u16` and tag byte. Ack adds a Boolean encoded as 0 or 1.

The encoder checks capacity before writing anything. The decoder checks the discriminant before requiring the remainder of the header, so even a one-byte unknown kind correctly returns `BadKind`.

### Exact verification commands and results

All commands below were run through the prescribed remote `borg.exec` dispatch, with the supplied full environment prefix and `cd "$W"`.

Initial formatting and checking:

```sh
"$C" fmt main.grl && "$C" check main.grl --deny-warnings
```

Combined compiler output:

```text
ok
    Checking [4/7] bytes
    Checking [5/7] order
    Checking [6/7] ops
    Checking [7/7] main
    Finished check in 0.10s (3 cached, 4 checked)
```

Initial native build:

```sh
"$C" fmt --check main.grl
"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"
```

`fmt --check` succeeded silently. Build output:

```text
   Compiling [1/7] runtime
   Compiling [2/7] core
   Compiling [3/7] scalar
   Compiling [4/7] bytes
   Compiling [5/7] order
   Compiling [6/7] ops
   Compiling [7/7] main
     Linking /home/shulgin/grail/.work/p9-astra-t36/tmp/zero_alloc_codec/codec (7 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t36/tmp/zero_alloc_codec/codec in 0.26s (0 cached, 7 compiled)
```

Output verification:

```sh
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
status=0
"$TMPDIR/codec" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr" || status=$?
printf 'exit=%d\n' "$status"
cat "$TMPDIR/stdout" "$TMPDIR/stderr"
test "$status" = 0
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
```

```text
exit=0
OK roundtrip=3 errors=4
```

Both comparisons succeeded silently. A final repeated formatting/check/build/run verification also passed; its exact transcript is in `$TMPDIR/verification.log`.

### Additional independent boundary tests

Preserved in `$TMPDIR/boundaries.grl`. This is a separate test program using the same codec, not a change to the deliverable.

```sh
"$C" build "$TMPDIR/boundaries.grl" --deny-warnings -o "$TMPDIR/boundaries"
"$TMPDIR/boundaries"
```

```text
   Compiling [7/7] main
     Linking /home/shulgin/grail/.work/p9-astra-t36/tmp/zero_alloc_codec/boundaries (7 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t36/tmp/zero_alloc_codec/boundaries in 0.08s (6 cached, 1 compiled)
OK boundaries
```

Passed:

- All 256 possible one-byte inputs: kinds 1–3 yielded `TooShort`; every other byte yielded `BadKind` carrying that exact byte.
- Every truncated length of six representative valid packets.
- Every insufficient output capacity for those packets, confirming no output bytes were changed.
- Exact-fit output slices and unchanged sentinel bytes beyond the encoded packet.
- Zero and maximum integer field values, both Ack Boolean values, and high-bit-set sequences.
- Successful decoding from exact-size input and input containing additional trailing bytes.

### Allocation verification

Ran:

```sh
for fn in encode decode verify; do
    "$C" check main.grl --report "effects:main::$fn" > "$TMPDIR/$fn.log" 2>&1
    cat "$TMPDIR/$fn.log"
done
```

Exact published summary rows:

```text
  main::encode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via store_u32_be promises no_alloc
  main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via load_u16_be promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via roundtrip promises no_alloc
```

**All three report `alloc 0` and `promises no_alloc`.** This is compiler effect verification, not a runtime heap profiler measurement. I did not claim or require `$no_panic`.

## Friction and candidate findings

The first Grail implementation formatted, checked, built, and ran successfully. I encountered no Grail compiler rejection, runtime failure, or required language workaround. The additional test program also compiled and passed on its first attempt.

### 1. Repeated, indistinguishable effect-report dependency lines — `poor-message`

Repro:

```sh
"$C" check main.grl --report effects:main::encode
```

Exact output:

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared)
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared)
  $no_alloc: main::encode -> [u8]::store_u16_be (inferred, not declared)
published summaries: non-std modules (computed effects, format 31; 0 = absent, 1 = may happen; execution = hazard bitmask, nondeterministic = reason code)
  main::encode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via store_u32_be promises no_alloc
```

`store_u32_be` appears twice identically, without call-site locations. There are three corresponding source calls at `main.grl:34,42,52`. The same duplicated dependency appears in `verify`'s report.

I could not tell from the report whether these are intentionally distinct inferred dependencies or redundant display entries. Source locations or deduplication would make the report easier to interpret. I am **not** claiming an incorrect effect calculation.

Public reference: `$H/docs/reference.md:1160–1176`, describing inferred dependencies and effect reports.

Preserved: `$TMPDIR/encode.log`, `$TMPDIR/verify.log`.

### 2. Allocation and panic effects are separate — `none`

The `panic 1` rows above initially warranted a second look because the codec explicitly guards buffer lengths. However, the task requires allocation freedom, not a proof of panic freedom.

The public reference explicitly distinguishes the two promises and describes defensive checks for integer-backed enum matching.

- `$H/docs/reference.md:1153–1154`
- `$B/cheatsheet.md:172`
- `$B/bytes-and-text.md:243–253`

No source workaround was needed. All malformed-input and boundary executions passed. I have no evidence of a compiler defect here.

### 3. Wire-format details left to the implementer — `none`

`$TASK:4–6` specifies the field types and big-endian order, but does not specify whether trailing bytes must be rejected or how to classify noncanonical Boolean bytes.

I used declaration-order fields, accepted trailing bytes, encoded Boolean values as 0/1, and interpreted a nonzero Ack byte as true. The supplied error enum has no separate invalid-Boolean or trailing-data case.

This is an implementation choice, not a Grail problem. No compiler diagnostic was involved.

### 4. My dispatch-string escaping mistake — `none`

During a permitted documentation search, I used a non-raw Python dispatch string containing `\$`. The Borg runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\$" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\$"? A raw string is also an option.
```

The remote documentation search still succeeded. I used raw dispatch strings thereafter. This was my own command-construction mistake, not a Grail diagnostic or a documentation issue. No Grail repro file is applicable.

### Documentation that resolved newcomer uncertainties

These were useful enough that no experiment or workaround was necessary:

- Checked discriminant conversion and its zero-allocation behavior: `$B/enums-and-errors.md:43–49`.
- Matching shared-reference payloads as copied scalar values: `$B/enums-and-errors.md:473–483`.
- Stack arrays versus heap vectors, empty slices, endian helpers: `$B/cheatsheet.md:148–152`.
- Allocation-free stack-array-to-slice conversion: `$B/records-and-vectors.md:298–304`.
- Big-endian method signatures: `$H/docs/reference.md:190–200`.
- Struct-variant support for derived equality: `$H/docs/reference.md:253–257,759–776`.
- Allocation-free assertion and literal-message failure paths: `$H/docs/reference.md:1153`.
- Standalone compiler and formatter commands: `$H/docs/reference.md:1769–1773`.

I encountered no confirmed missing or misleading language documentation, compiler bug, or implementation limitation blocking this assignment. There were no failing Grail snippets to preserve.

**Final state:** only the formatted, verified `main.grl` is in the work directory. All supplementary artifacts remain under `/home/shulgin/grail/.work/p9-astra-t36/tmp/zero_alloc_codec/`.
````

### clib_cli

Message SHA-256: `e278f712b42dc192f08ae4a51191147462688af0e50d55c3a4eeea6682830493`

````markdown
## Handoff — `clib_cli` complete

Implemented and verified **`/home/shulgin/grail/.work/p9-astra-t36/work/clib_cli/main.grl`**.

The work directory contains exactly:

```text
libmini_crc.a
main.grl
mini_crc.h
```

Both supplied inputs are unchanged, verified against SHA-256 checksums recorded before implementation. All executable outputs, test fixtures, compiler logs and temporary work are in the designated private `$TMPDIR`.

### What works

- Declares the C-compatible `MiniStats` record and all three foreign functions.
- Accepts the first command-line argument as a byte-exact filesystem path, including non-UTF-8 Unix filenames.
- Reads binary files through recoverable `fs::read`.
- Calls `mini_stats` and `mini_fnv1a64`, checks the C status, and prints the six requested unsigned decimal values.
- Handles empty files, missing arguments, missing files, directories and permission failures without aborting.

### Exact verification commands and results

All commands ran on `archlinux` with the prescribed full environment prefix and working directory.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/checksum"
```

All exited **0**. Both formatter commands produced no output. The final cached compiler check produced exactly:

```text
ok
```

Initial build stderr, preserved in `$TMPDIR/build.err`:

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
     Linking /home/shulgin/grail/.work/p9-astra-t36/tmp/clib_cli/checksum (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t36/tmp/clib_cli/checksum in 0.96s (7 cached, 10 compiled)
```

No compiler errors or warnings occurred, including on the first implementation.

Input preservation:

```sh
sha256sum -c "$TMPDIR/inputs.sha256"
```

```text
mini_crc.h: OK
libmini_crc.a: OK
```

### Runtime verification

```sh
cd "$TMPDIR" || exit 1
python3 -I -B verify.py ./checksum
```

**16/16 tests passed**, exit 0. The test independently calculates byte statistics, CRC-32 using Python's `zlib.crc32`, and FNV-1a using an explicit 64-bit implementation. It compares exact stdout, stderr and exit status.

The ten successful-input tests covered empty data, ASCII digits, single zero and `0xff` bytes, embedded NULs, mixed binary data, spaces and leading hyphens in filenames, UTF-8 and non-UTF-8 paths, extra arguments, multi-page data, and a byte sum exceeding `u32`.

Selected exact outputs:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=16843010 sum=4294967550 min=255 max=255 crc=1067817235 fnv=7771498340305284195
```

All six error tests returned status **1**, with empty stdout and the following respective stderr messages:

```text
error: missing file path
error: cannot read file: absent: not found
error: cannot read file: .: is a directory
error: cannot read file: "": not found
error: cannot read file: raw_\xff: not found
error: cannot read file: private-file: permission denied
```

Full results are preserved in `$TMPDIR/verify.out`; `$TMPDIR/verify.err` is empty.

## Friction inventory

### 1. Hexadecimal escape capitalization — **none** (my test mistake)

I initially interpreted the documentation's `\xHH` notation as requiring uppercase hexadecimal digits. Grail actually produced lowercase digits. The escaping was lossless and correct; capitalization was not required by the task.

**Public references:** `$B/host-io.md:32–37`, `$B/standard-library.md:379`.

**Preserved failing reproduction:**

```sh
cd "$TMPDIR" || exit 1
python3 -I -B verify-uppercase.py ./checksum
```

The original assertion at line 40 expected `raw_\xFF`. Exact failure:

```text
AssertionError: ([b'raw_\xff'], (1, b'', b'error: cannot read file: raw_\\xff: not found\n'), (1, b'', b'error: cannot read file: raw_\\xFF: not found\n'))
```

Corrected the expectation in `verify.py` to lowercase. No Grail source change was necessary. No compiler diagnostic was involved.

### 2. Python dispatch-string escaping — **none** (my tooling mistake)

One documentation-search dispatch used a regular Python string containing the regex escape `\(` instead of a raw string. The remote search succeeded, but the dispatch runtime emitted:

```text
<borg-runtime>:2: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\(" ? A raw string is also an option.
```

The actual warning had no space before the question mark following `"\\("`. Subsequent dispatches used raw strings. This was unrelated to Grail and had no effect on the implementation or test results.

### Documentation and implementation experience

These were the principal decisions I needed to resolve as a newcomer, all adequately covered by the permitted public material:

| Decision | Public reference | Outcome |
|---|---|---|
| Whether C pointer and length require separate Grail parameters | `docs/ffi.md:71–86,225–232` | One `&[u8]` supplies both ABI words. |
| How to allocate and pass `MiniStats` safely | `docs/ffi.md:472–518`; rendered `ffi.md:46–52,122–131` | `mut stats: MiniStats;` followed by `&mut stats` worked directly. |
| How the relative static archive is located | `docs/ffi.md:21–28` | Resolves relative to the declaring source; private executable output worked. |
| How to avoid aborting on unreadable files | Rendered `host-io.md:20–37,59–66` | `env::arg_bytes(1)` and `fs::read` with recoverable errors worked. |
| How to retain the filesystem failure reason | `docs/reference.md:999–1006`; `docs/style.md:168–178` | `.context("cannot read file")?` retained path and OS reason. |

**No confirmed Grail bug, limitation, poor diagnostic, missing documentation, or misleading documentation was encountered.** The two resolved friction points were my own test and dispatch mistakes. There were no failed Grail snippets to preserve.

The implementation is formatted, clean-checking, built and verified.
````
