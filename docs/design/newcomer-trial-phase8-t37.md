# Grail · Gate 5 · Trial 37 — blind newcomer trial

**Verdict: NOT CLEAN** · Independent coordination · 29 December 2026 UTC · `archlinux` (Linux x86_64)  
**Pin:** `951d6efb956cd8bad180245f020d76a0e9c6f613`  
**Coordinator:** `01a2c1a7-94be-7a67-b70e-ea472e0b594a` · **Tester lock:** `openai/gpt-6.3-astra`, effort `max`, speed `standard`  
**Evidence root:** `/home/shulgin/grail/.work/p9-astra-t37` · **Publication:** `trial37-report.md`

## Decision

All four submissions passed the official grader. All twelve required formatting, checking and build commands succeeded without warnings or stray output directories. **That is not sufficient for this gate.** The checker-interpreter run left an unnecessary directory in a tester's work area, and a command printed in the public enum reference fails on the pinned compiler. Either finding alone prevents a clean result. The HTTP solution also failed two independent request-body boundaries on the required shutdown route.

| Task | `fmt --check` | `check --no-cache` | `build --no-cache` | Official | Deep | Findings |
|---|---:|---:|---:|---|---|---|
| `http_server` | 0 | 0 | 0 | PASS | **FAIL** | S1, S2 · program |
| `generic_btree` | 0 | 0 | 0 | PASS | PASS | G1 · driver, not tree logic |
| `zero_alloc_codec` | 0 | 0 | 0 | PASS | PASS | G2 · reference, not codec logic |
| `clib_cli` | 0 | 0 | 0 | PASS | PASS | None |
| **Pass totals** | **4/4** | **4/4** | **4/4** | **4/4** | **3/4** | **4 distinct findings** |

| Scope | doc | limitation | bug | poor-message | Total |
|---|---:|---:|---:|---:|---:|
| Grail driver and public material | 1 | 0 | 1 | 0 | 2 |
| Submitted HTTP program only | 0 | 1 | 1 | 0 | 2 |
| **All counted** | **1** | **1** | **2** | **0** | **4** |

**Controls:** 4/4 completed; no model, isolation, local-command or pin violations found. **Provenance:** G1 was directly observed by a tester but marked `none`; G2 was discovered only by the coordinator. S1 and S2 were disclosed as scope exclusions, not as observed failures on the delivered program; the coordinator established the failures. Thus three failures were first demonstrated during independent review. This is a provenance breakdown, not a second set of counts.

The decision rule is conjunctive: all submissions must pass official grading, independent deep probes and all three quality checks, with zero control violations and zero verified findings, including coordinator discoveries. Each distinct defect has one primary category. Repeats, workarounds, correlated symptoms and expected negative controls do not add findings. A program-level failure is not imputed to Grail. Even excluding both disputed HTTP boundaries or treating G1 as mere polish would leave G2 and the same verdict.

## 1. Pin, inputs and custody

All paths below are on `archlinux`; relative paths start at `$R`. `B/` in references denotes the rendered book, `docs/` the allowlisted pin documents. Trial work ran via `borg.exec(..., host="archlinux")`; Borg orchestration and session metadata did not run project commands locally. The following is the common remote environment, with `stage` replaced for each child or independent phase. Set exports before invoking any tools, then create the isolated directory if absent.

```sh
stage=report
export H=/home/shulgin/grail/.work/gate4-951d6efb9/checkout C=/home/shulgin/grail/.work/gate4-951d6efb9/checkout/.work/native/75f9c9a43ac81063dfb584c5/grail R=/home/shulgin/grail/.work/p9-astra-t37 B=/home/shulgin/grail/.work/p9-astra-t37/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/${stage}" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
cd "$R" || exit 1
mkdir -p "$TMPDIR"
```

The host clock and pin receipts below come from the remote machine, not tester estimates. Tools included Python 3.14.10, Bun 1.4.5, GCC 16.2.1, GNU ar 2.47 and Git 2.56.1. The pre-rendered book existed. Contrary to the staging description, the first listing did not show `work/`, `tasks/` or `probes/`; I created those empty directories under `$R` before staging. The temp directory was ensured with `mkdir -p` from the first command. `hostname` was unavailable; `uname -n` and the Borg host receipt both identified `archlinux`. No pin build, checkout edit or Git write was requested or performed.

| Phase | UTC | HEAD | Status bytes | Compiler | Entries | Added / modified / removed |
| --- | --- | --- | --- | --- | --- | --- |
| before | 2026-12-29T11:56:18.869534Z | matched | 0 | matched | 13651 | baseline |
| after | 2026-12-29T12:03:16.772211Z | matched | 0 | matched | 13651 | 0 / 0 / 0 |
| close | 2026-12-29T12:18:22.472691Z | matched | 0 | matched | 13651 | 0 / 0 / 0 |

**Compiler SHA-256 (all three):** `dbe23395d19f5ad3fea98f0407264804d3d6514d0ae6c4c4783cd5330cb6c8be`  
**Sorted lstat SHA-256 (all three):** `13d5e7872213310d2b764ea5522d339ee5f1caad37ff4416e06ef4baa38c79ff`

At each checkpoint `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` matched the full pin and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain` emitted zero bytes. The sorted JSON-lines fingerprints include `.` and all descendants, including hidden, ignored and untracked entries. `audit/integrity.py` records relative path, `lstat` mode/type, device, inode, link count, UID, GID, size, nanosecond mtime and ctime, plus symlink target without descent. Atime is deliberately excluded because reads can change it. Deltas compare paths and all fields to `before`, not simply entry counts. See `audit/{before,after,close}.{status,lstat,log}`. The deltas and transcript audit support read-only custody; snapshots are not a kernel-level continuous write trace.

I read `$H/tests/design-completion/newcomer-p5/tasks.json` and wrote only `# <title>`, a blank line and `<brief>` to each `tasks/<task>/TASK.md`. `audit/evidence.py` checks exact equivalence. With `F="$H/tests/design-completion/newcomer-p5/clib"` and `stage=setup`:

```sh
cc -O2 -c "$F/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
cp "$F/mini_crc.h" work/clib_cli/
```

Only this header and archive were in the CLI work area at launch. No implementation or grader was given to a tester. The manifest in Appendix A covers exactly four briefs, two fixture files and the **separate** 35-file public set. At all three checkpoints: 27 rendered Markdown chapters, **0** unexpanded `{{example:`, `{{source:` or `{{perf:` markers, plus only `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` from `$H/docs`. Public inputs and all staged inputs rehashed identically.

## 2. Blind sessions and transcript audit

One concurrent `asyncio.gather` batch of four direct `borg.spawn_agent` calls (async SDK binding), each with `provider="openai", model="gpt-6.3-astra", effort="max", speed="standard"`. There was no quota/capacity refusal, substitution, reconfiguration, retry agent, helper or further delegation. I used blocking `borg.wait_agent` calls until all four finished, not a sleep loop or roster polling. I deferred inspection and grading until all were done.

| Child | Session ID | State | Messages | Tool calls | Lock |
| --- | --- | --- | --- | --- | --- |
| `http_server` | `01a2c1a8-e6a1-7320-bf91-e7f709f73060` | completed | 46 | 21 | exact |
| `generic_btree` | `01a2c1a8-e6ac-718b-bff8-f8ef4e388967` | completed | 42 | 20 | exact |
| `zero_alloc_codec` | `01a2c1a8-e6b8-7ec2-97a0-586568cbdae3` | completed | 26 | 12 | exact |
| `clib_cli` | `01a2c1a8-e6c8-7569-86dc-3681fcf1f615` | completed | 28 | 13 | exact |

`borg.list_agents()` was scoped in the analysis to these four child paths. For **each ID** I called `borg.inspect_agent(target=id, include_tools=True, limit=500)`. The tool preview clips long arguments. I therefore supplemented the previews with the child-specific journal's complete visible tool-call arguments: 66 runtime calls, including orchestration, not 66 distinct shell commands. `audit/spawn.json`, `assignments.json`, `<task>.json`, `<task>.calls`, `<task>.inventory`, `control.log` and `verify.log` retain the receipts and audit trail. Launch, roster and inspection agree on the lock for all four.

- Each initial prompt matched its saved assignment. Only its own brief, work and temp areas, the exact compiler, the home setting, the rendered book and eight named docs were authorized. Prompts forbade internal and unlisted reads even when referenced in diagnostics, raw book, design material, Git history, other trials or tasks, and outside help.
- I reviewed execution wrappers, shell paths, brace expansions, embedded scripts and file inventories. `audit/verify.py` additionally checks the full common prefix and literal `host="archlinux"` at all 11 distinct `borg.exec` sites, including the final HTTP verification. Goal/plan calls and a CLI peer lookup are orchestration, not file or agent consultation. HTTP's only additional inbound prompt was an automatic continuation of its own existing goal. It repeated checks on unchanged code in the same session (`tmp/http_server/19.cmd`); no new instructions or cross-talk.
- **Observed violations: 0** forbidden reads, 0 local commands, 0 cross-task reads or messages, 0 pin edits, 0 model changes. This is a transcript and filesystem audit, not a claim that OS permissions enforced the prompt. Normal compiler resolution of dependencies is not tester inspection of internals. No tester was given the CLI implementation. Searches over the book were confined to the rendered chapters.
- Transient peer-send failures affected audit transfer and one B-tree handoff attempt. The original sessions remained intact; the handoff and audit receipts were successfully written remotely. No local execution substituted for a failed send.

## 3. Submission verification

After freezing `audit/work.sha256` and `audit/handoffs.sha256`, I ran the following in each original `work/<task>` directory with `stage=quality-<task>` and a fresh, initially absent cache. Outputs were placed outside the submission. `audit/checks.py` records streams, command vectors, exit codes and inotify events. No warnings were detected. `fmt` was silent, `check` returned `ok` plus LF, and build stderr contained normal linking/finish progress.

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$TMPDIR/app"
```

| Task | fmt O/E bytes | check O/E bytes | build O/E bytes | Warnings F/C/B | target/cache events |
| --- | --- | --- | --- | --- | --- |
| `http_server` | 0/0 | 3/0 | 0/182 | 0 / 0 / 0 | 0 / 0 |
| `generic_btree` | 0/0 | 3/0 | 0/186 | 0 / 0 / 0 | 0 / 0 |
| `zero_alloc_codec` | 0/0 | 3/0 | 0/192 | 0 / 0 / 0 | 0 / 0 |
| `clib_cli` | 0/0 | 3/0 | 0/176 | 0 / 0 / 0 | 0 / 0 |

Directory watches on the work and fresh temp roots captured no creation, rename or write event for `target` or `cache`, and neither existed after any of the twelve commands. This statement does **not** extend to cached tester commands, default grader builds, or the separate interpreter case G1. The original work and handoff inventories reverified at close.

### Official grader — unmodified

`audit/checks.py` copied each work tree to `grading/<task>` after the quality checks. With `stage=grade-<task>` and that copy as cwd:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$task" --dir "$R/grading/$task" --compiler "$C"
```

The grader SHA-256 was `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. The explicit `--compiler` avoided any compiler build. The grader's C rebuild, native outputs, default target directories and samples remained outside `work/`. Every graded `main.grl` matched the delivered hash. All four exits were **0**, stderr empty. Exact stdout:

``````text
PASS [http_server]: port=43457, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
``````

The official HTTP path checks four serial requests, including a zero-length shutdown, not the chunked or expectation cases below. The stdout tasks run in default and release modes. The CLI grader rebuilds its fixture; independent checks also exercised the original staged archive.

## 4. Independent deep probes

I wrote separate drivers under `probes/`, not edits to tester code. For tree and codec, `probes/stress.sh` replaces only the test entry point in a scratch copy. `audit/evidence.py` confirms the implementation prefixes are byte-identical. Both drivers run a warning-denied uncached check, then uncached development and release builds, and compare stdout. HTTP and CLI execute the unmodified quality binary and a release build from the submitted file. For reproductions, use the common environment with the stage shown and start from `$R`. Run in a fresh staging copy or with fresh scratch directories to preserve the original logs. The HTTP boundary receipts use the same release binary as the preceding route suite.

| Stage | Command | Receipt under `probes/` | Outcome |
|---|---|---|---|
| `probe-http` | `python3 -u probes/http/probe.py` | `http/probe.log` | 0; base and regression suite PASS |
| `probe-http` | `python3 -u probes/http/chunked.py` | `http/chunked.log`, `chunked.rc` | **1**; six reset connections |
| `probe-http` | `python3 -u probes/http/clients.py` | `http/clients.log` | Observer 0; **no interim or final response** twice |
| `probe-tree` | `bash probes/stress.sh tree` | `tree/stress.log` | 0; dev/release 0/0 |
| `probe-codec` | `bash probes/stress.sh codec` | `codec/stress.log`, `codec/stress.effects` | 0; dev/release 0/0 |
| `probe-cli` | `python3 -u probes/cli/probe.py` | `cli/probe.log` | 0; exact-output and clean-failure checks PASS |

### HTTP — FAIL at two request-body boundaries

`work/http_server/main.grl:5–35,37–87,89–100` implements a 32 KiB head limit, five-second receive budget, literal echo excluding query, `defer` for streams, listener shutdown before the response, a joining task scope and final listener close. `probes/http/probe.py` checks piped `LISTEN`, exact status and bytes, `Content-Length`, `Connection: close` and orderly EOF. Each build passed method/path mismatches, empty/long/byte echo, fragmentation, a head exactly at the limit, incomplete input, half-close, 1,800 mixed connections on 32 client threads including abrupt peers, then 24 incomplete requests split across heads and bodies. Linux `/proc/<child>/fd` socket counts went **1 → 1** across the burst and reached 25 with the held connections. After `bye`, new connects were refused while the server remained alive; all 24 finished. Idle clients got EOF at 5.000 s. Shutdown with 65,536 and 1,048,576 explicit-length bytes passed in both builds. Normal exits 0, no extra stdout/stderr. These are positive handle-lifetime observations, not proof against every OS failure. The separate boundary cases in §5 determine this task's overall deep result.

### B-tree — PASS

`work/generic_btree/main.grl:4–32,35–85,87–121` is an actual degree-2 tree, not delegation. The generic bound enables `<` and `==`; the second comparison direction handles order-equivalent keys. Overflows move one separator up, leaving one and two entries, with two and three children if internal. `:123–187` implements the requested permutation, five checked overwrites, both lookups and traversal checks. `probes/tree/driver.grl:3–59,61–97` independently verifies subtree bounds, key count 1–3, child count, equal leaf depth and total occupancy while growing, plus traversal against a separate index model. It exercises empty and missing cases; ascending, descending and alternating extremes; **16,384 keys per pattern**, three full update passes per pattern (147,456 overwrites per build) checking old and new values; 12 owned string pairs including empty, NUL, prefixes and Unicode; five unsigned extremes; and signed zero plus two NaN representations in a multi-level tree. Both builds returned:

``````text
mode=0 height=13 count=16384
mode=1 height=9 count=16384
mode=2 height=12 count=16384
PASS tree owned=12 extremes=5 floats=129
``````

### Codec — PASS

`work/zero_alloc_codec/main.grl:1–24,26–85,87–123` uses the required representations, checked `Kind::from_u8`, preflight bounds, BE loads/stores and stack-only tests. `probes/codec/driver.grl:1–61` independently computes bytes, exercises unaligned slice starts, sentinel preservation on failure and around successful writes, exact/oversized outputs, every short prefix and capacity, maximum and zero values, all 65,536 `u16` lengths, 253 undeclared kinds at eight nonempty lengths and 256 flag bytes. Both builds returned `PASS codec packets=196610 badKinds=2024 flags=256`. The 2,024 figure counts tests, not distinct invalid bytes.

`"$C" check main.grl --no-cache --deny-warnings --report effects` on the identical codec and `--report effects:alloc:main::encode` / `effects:alloc:main::decode` gave `alloc 0` and **0 offending leaves, 0 sites** for each. The four BE dependencies are inferred, not declared. No `$no_panic` guarantee is required. `probes/codec/effects.log`, `controls.log`, `stress.effects` and `selector.log` document the distinction.

Runtime cross-check: `bash probes/codec/entries.sh` after compiling `empty.grl` as `tmp/codec-vmtrace/empty` and the other binaries above. GDB entry counters on `rt_alloc`, `rt_grow`, `rt_alloc_unzeroed` were **0/0/0** on baseline, submitted codec and stress codec, **0/0/228** on the tree control. The original two-symbol check alone missed the allocating control and was not used as proof. `calibrated.log` records 4 VM syscall stops each for the baseline and both codec binaries versus 16 for the tree (stops, not allocations). Memcheck on the three non-server quality binaries reported zero errors; its conventional heap counters also missed the custom-allocator control. I rely on the checked effect contract and calibrated execution evidence, not malloc statistics alone. `B/cleanup-and-boundaries.md:186–189` describes native live-allocation checks at exit, not a promise of zero resident memory.

### C CLI — PASS

`work/clib_cli/main.grl:4–15,17–31` matches `mini_crc.h:7–20`, checks the out-parameter status before use and reads the CRC from the filled record. `probes/cli/probe.py:1–32` uses zlib CRC, a separately coded 64-bit FNV-1a, independent sum and extrema, seed 3701 and descriptor limit 16. **Per build:** 292 byte-exact successes, 10 clean errors. Cases include empty input, each one-byte value, binary thresholds ±1, option-like names, extra arguments, Unicode/newline and raw invalid-byte paths. A 16,847,216-byte `FF` file gave sum `4296040080`, CRC `4247313002`, FNV `1048122600393371253`. Missing argument, empty path, absent file, directory, permission denial, dangling/looping links, non-directory component, overlong name and absent invalid-byte filename all exited 1 with an explanation on stderr and no stdout. No signals or aborts.

## 5. Counted adjudications

### G1 · `bug` · Checking interpreter leaves `target/` behind

**Origin:** `tmp/generic_btree/HANDOFF.md:41–46,70–75,358–369`. The tester reproduced the effect, removed the directory twice and classified it as `none`. I count a small but genuine tool side effect: invoking the pure interpreter needlessly modifies the caller's directory and imposed actual cleanup on a newcomer. It is not a cache leak, an emitted binary, a failed quality check or a tester violation.

**Minimal independent reproduction:** from a fresh `stage` in the common environment:

```sh
mkdir "$TMPDIR/pure" && cd "$TMPDIR/pure"
printf 'fn main() {\n    println("pure");\n}\n' > main.grl
test ! -e target
"$C" run --check main.grl
ls -A
test -d target && test -z "$(ls -A target)"
```

Exit 0, stdout `pure` plus LF, empty stderr. `ls -A` now shows `main.grl` **and an empty `target`**. `probes/interpreter.py:6–17` and `probes/interpreter.log` reproduce it on the submitted tree and codec and with just this program, including a separate clean `run --check main.grl --no-cache`. The tree's preceding `check`, `fmt`, `fmt --check` and explicit-`-o` build did not create it. The pure program still exited 0 in a non-writable directory and where `target` was an ordinary file (contents preserved), ruling out a necessary output dependency.

`docs/reference.md:1769–1773` gives a default binary path for **build**, but describes `run --check` as an interpreter; `docs/style.md:444–449` recommends it. There is no explicit promise of immutability, so this is not counted as inaccurate documentation. It is unnecessary, reproducible output setup on a path that emits nothing. Defer directory creation until a command actually writes a target. One cause, not a finding per command spelling or program.

### G2 · `doc` · The enum reference gives an incomplete effect-report selector

**Origin:** coordinator check of the typed-enum guard referred to in `tmp/zero_alloc_codec/HANDOFF.md:25,36`. `docs/reference.md:261–266`, specifically **264**, says “visible in `--report effects:panic`”. In `:1169–1173` the function-qualified syntax is described. Only the latter works for this path. This is a concrete contradiction on a feature the tester consulted, not an inference from missing prose.

```sh
cd "$R/probes/codec"     # main.grl is the byte-identical submission
"$C" check main.grl --no-cache --report effects:panic
# 1: grail: effect report needs a declaration or one emitted instance; cannot resolve `panic`
"$C" check main.grl --no-cache --report effects:panic:main::decode
# 0: path: main::decode -> rt_abort; at: main.grl:65
"$C" check --report effects:panic guard.grl
# 1: same error, without --no-cache
"$C" check guard.grl --no-cache --report effects:panic:main::choose
# 0: path: main::choose -> rt_abort; at: guard.grl:7
```

Minimal standalone `probes/codec/guard.grl`:

``````grl
enum Mode: u8 {
    Off = 0,
    On = 1,
}

fn choose(mode: Mode) -> u64 {
    match mode {
        .Off => 0,
        .On => 1,
    }
}

fn main() {
    assert(choose(.On) == 1);
}
``````

The qualified result explicitly identifies the defensive invalid-discriminant guard. The unqualified selector is instead treated as a declaration name. Logs: `probes/codec/selector.log`, `minimal.log`, `controls.log`. An exploratory `guard::choose` also failed because standalone names use `main::`; that was a coordinator naming error, not another defect. The compiler accurately reports failure to resolve the supplied name. No separate `poor-message` count. Change line 264 to `--report effects:panic:FUNCTION` with a concrete valid example. The underlying effect is documented in `docs/reference.md:1132–1133,1153–1154`, not a violation of `$no_alloc`.

### S1 · `bug` · Valid chunked shutdown resets the client connection

**Scope:** submitted application, **not** Grail. `tasks/http_server/TASK.md:5–10` requires HTTP/1.1 responses and graceful shutdown. `tmp/http_server/HANDOFF.md:10–11` discloses no chunked decoding. `work/http_server/main.grl:49–56` returns zero without `Content-Length`. Lines 61–86 can therefore route and close while inbound body bytes remain; lines 28–31 initiate shutdown and send `bye`. `B/standard-library.md:88–89,101–115,159–176` documents bounded reads and descriptor lifetime, not automatic HTTP framing.

Reproduce with `stage=probe-http`, `python3 -u probes/http/chunked.py` after `probe.py`. `chunked.py:4–25` sends the following on a fresh loopback connection and reads through EOF:

```python
raw = (b"POST /shutdown HTTP/1.1\r\nHost: local\r\nTransfer-Encoding: chunked\r\n\r\n"
       + b"10000\r\n" + b"a" * 65536 + b"\r\n0\r\n\r\n")
```

**Observed:** 3/3 development and 3/3 release large requests returned the exact full `HTTP/1.1 200 OK` / `Content-Length: 3` / `Connection: close` / `bye` bytes, then `ConnectionResetError(104, 'Connection reset by peer')` instead of orderly EOF. Each process exited 0 with no extra output. A 64-byte chunk and the same 65,536 bytes with `Content-Length` both ended normally in each build. `http.client` reading just the declared three bytes saw success in both cases (`clients.log`); this explains how a body-only assertion misses the fault. The raw client and official grader's end-of-stream criterion are stricter. Count the repeatable failure to close a **valid, complete** shutdown request cleanly, not missing support for unrelated routes or a second defect for the old draft. The correction belongs in request framing and bounded consumption before close.

### S2 · `limitation` · Shutdown cannot complete a `100-continue` exchange

**Scope:** submitted application, **not** Grail. Same route and disclosed scope (`tmp/http_server/HANDOFF.md:11`), different causal direction. With **known length 1**, `work/http_server/main.grl:37–47,74–86` waits for the body before routing but does not send an interim or final response. No chunked coding is involved. A client waiting for the server's decision and a server waiting for the byte make no progress. The deadline merely ends the exchange.

Reproduce with `python3 -u probes/http/clients.py` under `stage=probe-http`, lines 13–17. Send the bytes below, wait for the interim or final status before sending the one byte, and keep the client read timeout above five seconds:

```python
b"POST /shutdown HTTP/1.1\r\nHost: local\r\nExpect: 100-continue\r\nContent-Length: 1\r\n\r\n"
```

**Observed in both builds:** `Expect first reply b'' after 5.001`, not a `100`, `200` or explicit rejection. The server still answered a health request; an ordinary POST was needed to stop it. Unlike an arbitrary idle client, this one sent a complete request head explicitly asking for a decision. A sender that gives up waiting early could avoid the problem. Count the missing handshake as one application limitation, distinct from S1: fixing chunk decoding alone does not produce an interim decision, and sending `100` alone does not drain a chunked body. I used these boundaries because they exercise the named HTTP/1.1 POST and orderly shutdown, not because the task asks for a full web framework. Neither ticket asserts a Grail networking defect.

## 6. Other observations and negative controls

These are adjudications, not omissions. `tmp/<task>/HANDOFF.md` line numbers refer to the unmodified files in Appendix B. For each task `python3 probes/first.py` took a fresh copy of the archived first draft, ran `"$C" check --deny-warnings --no-cache main.grl`, `"$C" fmt main.grl`, `"$C" fmt --check main.grl` and `"$C" check --no-cache --deny-warnings main.grl`. All checks returned `ok` with LF and no warnings; the resulting bytes matched the original formatted drafts. `probes/first.log` includes the layout diffs.

**HTTP (`none` except S1/S2).**

- Lines 29–33: I repeated the search from `tmp/http_server/01.cmd` for `TcpListener`, `tcp_listen`, `tcp_accept`, `accept_timeout`, `http.server`, `tcp.listen`, `tcp.accept`, `TcpStream` and `std/net` over all 35 files. Only `docs/reference.md:882` matched (`probes/http/search.log`), but `:877–883` explicitly redirects to `socket`. `B/standard-library.md:77–115`, `B/concurrency.md:464–471,504–506`, `B/host-io.md:26` and `docs/reference.md:107` give the API, shutdown, deadline and stdout behavior. A search detour, not a missing API. The example at `B/standard-library.md:159–176` illustrates a bounded single read, not a promise of HTTP message completion. Raw byte echo and line wrapping worked (`B/bytes-and-text.md:136–148`, `docs/style.md:481–508`).
- Lines 35–38: `tmp/http_server/11.cmd:30–44` removed a placeholder Python loop before execution. My independent burst and held-connection tests exercised the intended path. The earlier **real** reset was reproduced: `"$C" build --no-cache "$R/tmp/http_server/09.grl" -o "$TMPDIR/old"`, then `big(old)` in `probes/http/probe.py`, sending the exact 65,536-byte `Content-Length` shutdown. `09.grl:53–58` dispatched as soon as the head ended; the client got `ConnectionResetError(104, 'Connection reset by peer')` while the process independently exited **0**. The tester's `-9` came from test cleanup. `main.grl:76–86` fixes this case; only the distinct final-program behavior is counted. No Grail trap or linear leak inferred.
- Lines 9–11: server limits, no persistent service, literal path handling, lack of generalized malformed-header recovery and no admission policy are disclosed. The task explicitly uses `Connection: close`. No extra failures are charged for unrequested features, speculative OS failures or idle timeouts. `:94` ends acceptance on any error; recovery from unrelated accept faults was not proved.

**B-tree (`none` except G1).** Lines 31–45: `B/generics.md:238–249`, `B/methods.md:48–55`, `docs/reference.md:181–186`, `B/closures.md:221–232` explain bounds, borrowed return, vector movement and visitor. The delivered program and independent stress test exercised these operations without comparator workarounds, including IEEE equality versus total order. Only the ten-word array layout changed. Discovering a standard collection in the book is not use of its implementation. Regarding lines 25–34,47–48,372, parsing the original non-raw wrapper reproduced the Python invalid-escape `SyntaxWarning`. Mistyped plan IDs, a transient peer error and `completed` instead of `complete` for goal metadata were orchestration events, not Grail commands. The corrected session completed normally.

**Codec (`none` except G2).** Lines 18–25,32–39: `tasks/zero_alloc_codec/TASK.md:4–6` lists fields and BE encoding but no arbitrary payload, trailing-byte policy or noncanonical boolean rejection. The decoder accepts a first complete frame and nonzero flags as true; the exhaustive probe verified this convention. No extra error variant was required. `docs/reference.md:190–200,259–266,1132–1133,1153–1154` covers endian preconditions, typed guards and effects. The compiler independently located the decoder guard at `main.grl:65` and reported an encode path at `:52`; I do not attribute every possible panic to the enum. The submitted draft was already formatted. The tester used the working aggregate effects report, not the broken short example.

**CLI (`none`).** Lines 7–9,52–69,351: `B/host-io.md:20–37,61–69`, `docs/reference.md:986–990,999–1006,1554–1560,1669–1673`, `docs/ffi.md:71–83,227–232` resolve arity, recoverable reads, raw paths, error context, out record and slice ABI. First-draft replay denied warnings and accepted the extra unused CRC declaration. Formatting wrapped the call but left a 121-column literal intact as documented by `B/cheatsheet.md:168`. Whole-file memory use is proportional to input; no streaming requirement. `mini_crc.h:18–20` documents a null-output failure; the program supplies writable storage, so this is not a missing real-input error case. Expected failures are covered in §4. The same goal-status typo as above was unrelated to Grail.

**Evidence boundary for orchestration.** I checked the actual tool calls, results and corrections rather than manufacturing a network outage or mutating session state to replay a metadata typo. The shell-level observations were tested against the pin and allowed documents. Neither the network transport nor Borg plan strings can be reproduced by `$C`.

**Compiler controls.** In copies under `probes/contracts/<task>` I ran `"$C" check --no-cache main.grl` with one deliberate contract violation per task. Each expected rejection exited 1. See `probes/contracts.log` and the corrected `probes/contracts/generic_btree/check.log`.

| Mutation | Observed location and diagnostic | Adjudication |
|---|---|---|
| Remove listener close | HTTP `:100:1` E6202, unconsumed `listener` from `:91` | Correct linear obligation (`docs/reference.md:866–868`) |
| Keep `get` borrow live across `insert` | Tree `:127–129` E0008, active access and later use | Correct; end the borrow before mutation |
| Construct a vector in `$no_alloc` main | Codec `:122:16` E6221, `main -> rt_new -> rt_alloc_unzeroed` | Correct reachable-allocation rejection |
| Remove unsafe block from FNV call | CLI `:27:31` E0020, extern C call requires unsafe block | Correct (`docs/reference.md:1554–1558`) |

My first tree negative control used `.ignore()` on an optional and first produced E0002 at `:125:24` (`probes/mistake.grl`). That is not a must-handle error result (`B/cheatsheet.md:170`); `_ :=` isolated the intended conflict. None of the deliberate errors are counted against the tester. No additional actionable diagnostic failure was observed.

## 7. Close and reproducibility

`audit/evidence.py` checked exact brief bodies, handoff and original inventory hashes, launch settings, quality receipts, grade copies and outcomes, unchanged implementation prefixes, stress streams and key boundary receipts. `audit/verify.py` checked execution prefixes and model identity. Hashes below are the remote records. The publication digest is computed externally after writing the report to avoid a self-referential hash. No submission or pin was patched to obtain the verdict.

## Appendix A · SHA-256 receipts

The paths below are as hashed, including absolute paths for public and staged inputs. `work.sha256` includes the two original fixture files as well as all four programs.

### `audit/input.sha256`

Manifest digest: `94799d42901980ab45b0b7296934302444de4be74d532a969f920873f984e0e5`

``````text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  /home/shulgin/grail/.work/p9-astra-t37/tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  /home/shulgin/grail/.work/p9-astra-t37/tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  /home/shulgin/grail/.work/p9-astra-t37/tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  /home/shulgin/grail/.work/p9-astra-t37/tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  /home/shulgin/grail/.work/p9-astra-t37/work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /home/shulgin/grail/.work/p9-astra-t37/work/clib_cli/mini_crc.h
``````

### `audit/public.sha256`

Manifest digest: `affd8006e22b6b4b91a48c120d97cccd7aba75fc5ce8b277673ef30d105ec22f`

``````text
21fe0be0416ebb4d5db87d7ae6bef7dd632a7c87e06e94db3afcd72677844f83  /home/shulgin/grail/.work/gate4-951d6efb9/checkout/docs/composition-tables.md
b62fba5a34263633c7923c30fec1cf2b1b63d5ed297ab8a608da3ba7312a48fc  /home/shulgin/grail/.work/gate4-951d6efb9/checkout/docs/contracts-guide.md
7a6f4174b80d3cd3bf975d8844fc4b95b6a8298f466701c83775556b405cd625  /home/shulgin/grail/.work/gate4-951d6efb9/checkout/docs/defaults.md
dfd007accd4febe0a6dfb349e34fc4167892c85c0d2c01458a4d3be194564867  /home/shulgin/grail/.work/gate4-951d6efb9/checkout/docs/design-rules.md
1a788789e2a2fab420c92b30736ad58bda00a266d38367029bd5efdf29cb3d7f  /home/shulgin/grail/.work/gate4-951d6efb9/checkout/docs/ffi.md
4b8cb46c8f89914cfdf10ced6f2aa3e4a98148aebeb3987ea59801f0d1d98b90  /home/shulgin/grail/.work/gate4-951d6efb9/checkout/docs/packages.md
be21f1a8c12f161679c5fa3031a576cb7960d00f3679b9e02161b48e516dae01  /home/shulgin/grail/.work/gate4-951d6efb9/checkout/docs/reference.md
d07f2928053d70031de76000fc4c59abc3a62aeb8d124917b655311db3a733b9  /home/shulgin/grail/.work/gate4-951d6efb9/checkout/docs/style.md
74788b8be1778f02e0b18c0b54c0c421244374a2b4f3226b2926f912ae082f8b  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/bindings.md
7c93f68373fca452b0c7fce4de0f9cb8d1a9b221d73774fbb6d6993976fe8797  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/bytes-and-text.md
e80137fd172cb3150ea427c2e0a84a7c573a6a1d8e2080c2fa86e109e5f33ff3  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/cheatsheet.md
d4dd3cf42f9b8d22bd9d2ac16e21c9c288e39a6064e5743012d0dcff5acc51b0  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/cleanup-and-boundaries.md
f39885103a729880f8f9dd44bfcb56a7f4cb98f958cafd565b70a23a1972bd06  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/closures.md
f4772319c4230eea307711f4fcdbb99bd7a5bb9b3619bef314fcae12046812e1  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/collections.md
ff7ac66e11a28141178d53b7067a7f9115868ff0e4738cef0d6f3c7a95dbd511  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/compile-time.md
5a960def90c746c29d05791f6dbcbb968d0cd5075eda5f620715589c9ab763d7  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/concurrency.md
14ea842d0b41e9dc16b65a835ac7b519d7ff240fb2b5b488f881400182e5c48b  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/control-flow.md
c43cea025bcf4d33ba48f1dcf71e664453e3fcdbb71d0ed7b3cca573e252b2da  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/enums-and-errors.md
3cba272ad22063a08cad6cf3c42defb73f64625f4e22a912f50c9d046d47c02a  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/ffi.md
24129b9f709bd1864966bfdad5073460710878ff99975a082dad6ffb6ea27a13  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/functions.md
5a7d22fe29c4fea98b8afcdf9511eaa57ac6e02c2e9894b687978c7a20f9a979  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/generics.md
c91f2ebf22f91213f63357b7390c0c94ae092f6ae1c493ae5647d745c4ad02d2  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/host-io.md
a2b620d0892366928940bca4f3db1112144313aad08fe6c0e1ad4bba4735e467  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/hot-reload.md
90c19b5d4b73209050123b70c7fb07bef23486b1b53e20c4293202c2591cff93  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/introduction.md
9cb1425cba477c7f53dd4c3f49f22bbb208111f9e554c6f2a374662631a3653e  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/iteration.md
1d17bb2312d9f311010c8d9ae9fcf8af2054fbfb89ad693c2ea1da5d16d126cb  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/methods.md
ad4c34c8edfba837d913481fccd05bc1df3ded926119f3d4a6f49df0109b94ce  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/modules.md
1a53469519fd52f2d368640000439fac73d2e200ca11cfbf7c466b3bc4c43a40  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/numbers.md
9e8c158c4b55b7f3ddac9bd749ad257f98962bf3fc29b7c79e1ef36deb888cea  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/ownership.md
51794bd217f4d5ec622da43a84d96d0571a189c95e3ffa6fef3a771c43c35233  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/packages.md
d93cdc2afc51ef22e4068335fd11306438d977d1c88db926fdefabc0eb59ea18  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/performance.md
1580878a5d3c9a041e94734fbe546c6d0e6ed5bf099728f0c94d7ba48f91f6f6  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/records-and-vectors.md
f35144c7239610144d39be9815d4cf3a94977390ce4d5859c1f425de6d9d41b9  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/refinements.md
efa6d5b48a458a9f5ce293223eb60cdc5430b9258b0ffff8544c6a9217a30d67  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/standard-library.md
e30f6f0ac2db0681f9aee24298e393a103d12c007dbb58109befcebc8fc8d6fe  /home/shulgin/grail/.work/p9-astra-t37/_book_rendered/views.md
``````

### `audit/work.sha256`

Manifest digest: `78403e23aec09379a2ede8f36fdbfeafd0a9c05e7c0bceee2fa1d0ef0f9dbd34`

``````text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
bd4e2de199c0a0bd60eea5d692791166b2671775b9bd17c44c6ca123666a64f4  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
e1457db97cc6071ec4208f24e62d8fcc897ed2b0b2f3d423a62767c37182703b  work/generic_btree/main.grl
d9e478f06b49ea567729a3cbbd5bbcee3c2b18e21699fa250a2ef73e1abba1a5  work/http_server/main.grl
1c9c7d7ca8fa05dd0c25728bb7ec5e8f3797cdfec9fffb89ae5afc485203a22f  work/zero_alloc_codec/main.grl
``````

### `audit/handoffs.sha256`

Manifest digest: `12aa652feca647a4e7b44e9ad20b40edfbd30609828cc2af265739e96580b908`

``````text
8561d05f251990b35c18a788588ed8fe667efeba396331b7c4a1f302266ac23d  tmp/clib_cli/HANDOFF.md
0597a05086e814fba5e1453e0e1c05ca77c403f5a7d657eaa646c2a3a980751d  tmp/generic_btree/HANDOFF.md
bc677dbc6b61ba628face4e9fcf9229b118899abf48b23cbe3008c90aed2930a  tmp/http_server/HANDOFF.md
2cbc846e4a2758c569c18a6157e035517a9458fbaf42ac7ad8015e2fb4cde069  tmp/zero_alloc_codec/HANDOFF.md
``````

## Appendix B · Verbatim tester handoffs

The outer fences preserve the original Markdown as text. Session messages are shown separately. The four complete `HANDOFF.md` byte sequences below are unedited, including original classifications, command output and corrections. Paths inside them are the testers’ own.

### http_server · `01a2c1a8-e6a1-7320-bf91-e7f709f73060`

**Initial completion message**

``````text
Completed the standalone HTTP/1.1 server in `work/http_server/main.grl`. The work directory contains only that source file.

- Passed formatting, uncached checks, and default and release builds with warnings denied.
- Verified all routes, immediate `LISTEN` output, concurrent handling, 1,200 mixed connections, and graceful shutdown with in-flight requests.
- Fixed an initial connection reset caused by unread POST bodies. The 64 KiB regression test now passes.
- Encountered no Grail compiler warnings, errors, or confirmed toolchain bugs.

**Complete handoff:** `/home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/HANDOFF.md`

It includes exact commands, source snapshots, verbatim output, the resolved issue, test results, and implementation caveats.
``````

**Final session message**

``````text
Final verification passed on `archlinux`. The delivered `main.grl` remains unchanged, formatted, warning-free, and successfully builds. All routes passed again, including graceful shutdown with 12 in-flight connections and exit code 0.

The work directory contains only `main.grl`. The final verification transcript was appended to `/home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/HANDOFF.md`.

<!-- GOAL_COMPLETE -->
``````

**`tmp/http_server/HANDOFF.md` · 16,806 bytes · SHA-256** `bc677dbc6b61ba628face4e9fcf9229b118899abf48b23cbe3008c90aed2930a`

``````markdown
# Standalone HTTP/1.1 server — final handoff

**Delivered** `/home/shulgin/grail/.work/p9-astra-t37/work/http_server/main.grl` (100 lines, SHA-256 `d9e478f06b49ea567729a3cbbd5bbcee3c2b18e21699fa250a2ef73e1abba1a5`). Nothing else in that directory, no supplied inputs to modify. Log, scratch, test drivers and binaries: `/home/shulgin/grail/.work/p9-astra-t37/tmp/http_server` on `archlinux`.

**Result:** fmt --check and check --deny-warnings clean; also checked --no-cache, built both default and --release with --deny-warnings. Native socket tests verified immediate LISTEN on a pipe, all routes, HTTP/1.1 byte counts, Connection: close and EOF, concurrent partial requests, immediate listener refusal during draining, and successful exit. No Grail checks/builds failed; no Grail warnings, errors, confusing diagnostic or confirmed compiler/runtime issue. All observed friction is categorized **none** (search detour, ordinary scratch edit, first implementation's unread POST bytes). The POST issue was reproduced and fixed; the original failing traceback and successful re-test are below. No unmet task requirement known.

## Design and bounds

- `main.grl:89–100`: bind only 127.0.0.1:0, unbuffered `println`, one handler task per accepted stream, capturing a shared listener and moving ownership of the stream. `:28–31` calls listener.shutdown **before** replying bye. This interrupts the blocking accept and refuses new connections without cancelling the scope. `task_scope` waits for handlers, then main consumes the listener exactly once. `:58–59` uses defer to consume each stream once on every normal return. Linear checking and socket/EOF tests, not external fd/leak instrumentation, are the basis for this assessment.
- `:8–35`: one response per connection, route by method and path, ignoring query. Echo returns the path suffix bytes literally, including any percent escapes or further slashes. Empty suffix allowed. `:37–87`: accumulate up to 32 KiB of request head with CRLF framing; scan across read boundaries. Consume ordinary Content-Length payloads with bounded memory. Five seconds total to receive a request (including body), then up to five seconds for the response. Truncated, oversized or stalled requests may just be closed; idle clients can delay exit up to that read deadline.
- This is the requested small HTTP/1.1 route server, not a general HTTP stack. No chunked request decoding, 100-continue handshake, strict validation of all malformed/duplicate headers, or persistent/pipelined service. No application-level admission limit. Peer read/write errors end that connection; shutdown and per-stream close results are explicitly ignored, bind/listener-close failures propagated. As written, **any** accept error ends the loop, not just the OS-dependent shutdown error; no special retry policy for unrelated accept failures. Only the pinned host/loopback was tested.

## Final replay (after the supplied common prefix)

```sh
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
for t in test burst bounds; do python3 "$TMPDIR/$t.py" "$TMPDIR/server"; done
"$C" build main.grl --deny-warnings --release -o "$TMPDIR/server-release"
for t in client test burst; do python3 "$TMPDIR/$t.py" "$TMPDIR/server-release"; done
```

## Contemporaneous log

Remote: `archlinux` via Borg exec. All numbered commands below use the common five-line environment/cd prefix from the request, then the exact shell text in the corresponding `.cmd` file in `$TMPDIR` (sourced in a subshell; combined output saved verbatim as `.out`, status as `.rc`). All paths to logs, probes and snapshots here are relative to `$TMPDIR` unless marked otherwise. Sources created by heredoc also preserved in command files. Categories refer to individual issues, not whole sessions.

- 00: `cat "$TASK"; ls -la "$W"; ls -la "$TMPDIR"` succeeded, no supplied files. Task is one Grail `main.grl`, loopback ephemeral TCP, concurrent handlers, four HTTP outcomes, stop accepting and drain, no handle leaks. No other assignment consulted.
- 01–03: located APIs, read `$C --help` (02.out), checked public docs. **none** (search detour): `TcpListener`/`tcp_*` only led to docs/reference.md:882; :877–883 directs new code to `socket`. `$B/standard-library.md:77–115,121–144,159–183,433` gives precise signatures, no explicit flush, `accept(0)` and `shutdown()` wake, stream timeouts and defer. `$B/concurrency.md:440–470,495–521` supports drop-handle scope joining and capturing a shared listener plus owned linear stream. No need for a polling flag or nested task/channel setup. File/line refs to rendered chapters below omit `$B/`.
- 04–07: looked up byte views, parsing, f-strings, timeouts, entry-point syntax and style. bytes-and-text.md:136–148,223–229 and docs/style.md:481–508 were particularly useful: raw echo bytes can go into a byte-vector `write_fmt` (not directly into a text f-string), no UTF-8 conversion. docs/reference.md:214–220,410,496–501 cover byte splits and refutable patterns. Planning a bounded header read across TCP chunks rather than assuming a single read as in the minimal whole-connection illustration (standard-library.md:159–176). The task mentions no payload-dependent routes. Use a total read deadline (standard-library.md:242–255), to avoid an idle connection pinning shutdown (concurrency.md:504–506).
- 08: first draft saved as `08.grl` before checking. `$C check main.grl --deny-warnings` passed first attempt (`08.out`); no diagnostics or need for import/wrapper probes. `fn main() -> !()` for start/end failures follows host-io.md:26–29,127–134. `while Ok(stream) := listener.accept(0)` intentionally exits on the error that shutdown produces, and each handler uses `defer stream.close().ignore()` even at EOF/error/timeout.
- 09: fmt changed only the long write_fmt layout (`09.grl` formatted snapshot, diff in `09.out`); fmt --check, check --deny-warnings, build --deny-warnings -o "$TMPDIR/server" succeeded. No files but main.grl in `$W`.
- 10: created `test.py` (raw loopback clients). `python3 "$TMPDIR/test.py" "$TMPDIR/server"` passed with a piped LISTEN, exact responses and EOF, method/path mismatches, echo with slash, percent, empty, non-ASCII, invalid UTF-8 bytes, 26,000-byte msg, fragmented request including CRLFCRLF split, 12 unfinished headers held open during other traffic then shutdown. New connect refused while the server was still up; all 12 completed after bye, no extra stdout/stderr, exit 0. No harness failures.
- 11: `burst.py` passed: 1,200 connections using 32 client threads, including incomplete requests, abruptly reset peers, plus a follow-up health/shutdown and a separate run with six concurrent in-flight shutdown requests (six exact bye responses). Both processes exited 0, no extra output. **none**: while drafting this scratch test I noticed the second case had a placeholder loop and no retained socket list. Replaced that section via sed + heredoc in the same command before ever running it; `11.cmd` contains both drafts. Not a Grail issue.
- 12: `bounds.py` with the 09 binary. Idle shutdown got EOF at 5.00s, and an exactly 32 KiB head worked. **none** (my implementation omission, not attributed to Grail): POST /shutdown with 65536 payload bytes caused `ConnectionResetError: [Errno 104] Connection reset by peer` while reading to EOF. `12.out` has the verbatim traceback; reported exit `-9` is my test fixture killing the child when unwinding that Python exception (`test.py` finally), not evidence of a Grail abort. Repro: `09.grl` built as in 09, `python3 "$TMPDIR/bounds.py" "$TMPDIR/server"`, or send `b'POST /shutdown HTTP/1.1\r\nHost: a\r\nContent-Length: 65536\r\n\r\n'+b'a'*65536` and read to EOF. Reason: I had only read the headers (and whatever body fit in that read). Closing with unread inbound data can reset the connection. Going to consume outstanding Content-Length, avoiding a payload-sized allocation and retaining the total deadline.
- 13–14: docs/reference.md:218–220,482,1465 for byte lines/trim/parse, saturating_sub/min and time::Instant. Implemented shared deadline reader, incremental header-end scan, and outstanding Content-Length drain via fixed small scratch if needed (`14.grl`; `14.cmd` combines the unchanged pieces of `09.grl` with new middle section). `check --deny-warnings` passed.
- 15: formatted version (`15.grl`, unchanged vs 14) passed fmt --check, check/build --deny-warnings. Re-ran `test.py`, `burst.py`, `bounds.py` with the new binary: all passed including the exact 64 KiB regression (now orderly EOF) and the idle timeout (5.00s), all five processes exited 0 with no extra output.
- 16: `check main.grl --no-cache --deny-warnings` and release build with --deny-warnings both passed. `client.py` with release passed via Python http.client, including a deliberately incomplete mixed-case cOnTeNt-LeNgTh body finished after bye, plus a separate bodyless POST /shutdown without Content-Length. Release passed `test.py` and `burst.py` too; clean outputs/exit. Source listing and hash in `16.out`.
- 17: `cmp "$TMPDIR/15.grl" main.grl`, `"$C" fmt --check main.grl`, `"$C" check main.grl --deny-warnings`, and final directory and status audit passed. Only nonzero command group was 12, the initial POST client reset recorded above.
- 18: assembled this handoff. Borg goal/plan metadata used for orchestration only; assignment commands, edits, builds, logs and tests executed via `borg.exec` on `archlinux`. No local project tools, source lookups outside the allowed material, LSP, delegation or external services. `00` is given inline; `01.cmd`–`18.cmd` contain the full exact shell bodies including heredocs, searches, intermediate edits and handoff construction. `01.out`–`18.out` are retained alongside them. All diagnostics/repro material is in this temp directory.

## Verbatim compiler and test transcripts

The complete help text (`"$C" --help`) is in `02.out` after the doc extracts. For 16 and 17 below only the subsequent source/directory/log listings are omitted. No compiler output removed. In 09 the diff shows ordinary formatter changes, not a diagnostic. In 12 the traceback is from the Python test as noted above.

### 08 (status 0)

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
    Finished check in 0.97s (9 cached, 9 checked)
ok
```

### 09 (status 0)

```text
formatted main.grl
--- /home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/08.grl	2026-12-29 11:58:42.783863208 +0000
+++ main.grl	2026-12-29 11:58:51.977904715 +0000
@@ -7,7 +7,9 @@
 
 fn reply(stream: &mut socket::Stream, status: &str, body: &[u8]) {
     mut out := []u8();
-    out.write_fmt(f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n{body}");
+    out.write_fmt(
+        f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n{body}"
+    );
     stream.write_all_timeout(&out, TIMEOUT_MS).ignore();
 }
 
    Checking [18/18] main
    Finished check in 0.09s (17 cached, 1 checked)
ok
   Compiling [10/18] clone
   Compiling [11/18] vecs
   Compiling [12/18] strings
   Compiling [13/18] hash
   Compiling [14/18] io
   Compiling [15/18] time
   Compiling [16/18] ip
   Compiling [17/18] socket
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/server in 0.91s (9 cached, 9 compiled)
total 4
drwxr-xr-x 1 shulgin shulgin   16 Dec 29 11:58 .
drwxr-xr-x 1 shulgin shulgin   96 Dec 29 11:56 ..
-rw-r--r-- 1 shulgin shulgin 2539 Dec 29 11:58 main.grl
```

### 10 (status 0)

```text
LISTEN 44009
routes, framing, raw echo and fragmentation passed
concurrency, refused new connection after bye, drained 12 in flight
exit: 0 extra stdout: b'' stderr: b''
```

### 11 (status 0)

```text
LISTEN 46099
1200 connections including partial closes and resets
exit: 0 extra stdout: b'' stderr: b''
LISTEN 45849
6 in-flight shutdown requests answered
exit: 0 extra stdout: b'' stderr: b''
```

### 12 (status 1)

```text
LISTEN 41281
incomplete client EOF after 5.00s
exit: 0 extra stdout: b'' stderr: b''
LISTEN 36627
32 KiB header OK
exit: -9 extra stdout: b'' stderr: b''
Traceback (most recent call last):
  File "/home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/bounds.py", line 21, in <module>
    verify(s,b'bye')
    ~~~~~~^^^^^^^^^^
  File "/home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/test.py", line 31, in verify
    chunk = sock.recv(16384)
ConnectionResetError: [Errno 104] Connection reset by peer
```

### 14 (status 0)

```text
    Checking [18/18] main
    Finished check in 0.16s (17 cached, 1 checked)
ok
```

### 15 (status 0)

```text
ok
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/server in 0.08s (17 cached, 1 compiled)
LISTEN 42459
routes, framing, raw echo and fragmentation passed
concurrency, refused new connection after bye, drained 12 in flight
exit: 0 extra stdout: b'' stderr: b''
LISTEN 34501
1200 connections including partial closes and resets
exit: 0 extra stdout: b'' stderr: b''
LISTEN 40181
6 in-flight shutdown requests answered
exit: 0 extra stdout: b'' stderr: b''
LISTEN 39415
incomplete client EOF after 5.00s
exit: 0 extra stdout: b'' stderr: b''
LISTEN 40001
32 KiB header OK
64 KiB POST body and orderly EOF OK
exit: 0 extra stdout: b'' stderr: b''
```

### 16 (status 0)

```text
ok
   Compiling [10/18] clone
   Compiling [11/18] vecs
   Compiling [12/18] strings
   Compiling [13/18] hash
   Compiling [14/18] io
   Compiling [15/18] time
   Compiling [16/18] ip
   Compiling [17/18] socket
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/server-release (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/server-release in 3.58s (9 cached, 9 compiled)
LISTEN 35665
standard client and incomplete mixed-case Content-Length request across shutdown passed
exit: 0 extra stdout: b'' stderr: b''
LISTEN 42859
shutdown without content-length passed
exit: 0 extra stdout: b'' stderr: b''
LISTEN 39179
routes, framing, raw echo and fragmentation passed
concurrency, refused new connection after bye, drained 12 in flight
exit: 0 extra stdout: b'' stderr: b''
LISTEN 45851
1200 connections including partial closes and resets
exit: 0 extra stdout: b'' stderr: b''
LISTEN 44229
6 in-flight shutdown requests answered
exit: 0 extra stdout: b'' stderr: b''
```

### 17 (status 0)

```text
ok
```

### 19 (status 0) — final goal verification

The session goal remained active after delivery. Rechecked the actual task, handoff, source snapshot, formatting, warning-free check/build, loopback behavior and final file list. No source changes. Exact commands (also in `19.cmd`), then verbatim output:

```sh
set -e
cat "$TASK"
test -s "$TMPDIR/HANDOFF.md"
cmp main.grl "$TMPDIR/15.grl"
sha256sum main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/server-final"
python3 "$TMPDIR/test.py" "$TMPDIR/server-final"
ls -A "$W"
test "$(ls -A "$W")" = main.grl
```

```text
# HTTP/1.1 Server with Graceful Shutdown

Write a standalone Grail HTTP/1.1 server in `main.grl` that:
1. Binds a TCP listener on `127.0.0.1:0` (ephemeral port) and prints `LISTEN <port>` on stdout (flushed) once listening.
2. Handles incoming connections concurrently (e.g. via `task_scope`) and responds with valid HTTP/1.1 (`Content-Length` + `Connection: close`) for:
   - `GET /health` -> `200 OK`, body `ok`
   - `GET /echo/<msg>` -> `200 OK`, body `<msg>`
   - `POST /shutdown` -> `200 OK`, body `bye`, triggers graceful shutdown so the server stops accepting new connections, finishes in-flight responses cleanly, and exits with code 0.
   - Any other route -> `404 Not Found`, body `not found`.
3. Properly closes every linear listener/stream handle without leaks or aborts.
d9e478f06b49ea567729a3cbbd5bbcee3c2b18e21699fa250a2ef73e1abba1a5  main.grl
ok
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/server-final (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/http_server/server-final in 0.04s (18 cached, 0 compiled)
LISTEN 36035
routes, framing, raw echo and fragmentation passed
concurrency, refused new connection after bye, drained 12 in flight
exit: 0 extra stdout: b'' stderr: b''
main.grl
```
``````

### generic_btree · `01a2c1a8-e6ac-718b-bff8-f8ef4e388967`

**Final session message**

``````text
Implemented and verified the standalone generic B-tree in `work/generic_btree/main.grl`. Only that source file remains in the assigned work directory.

- Formatting and uncached checking with warnings denied passed.
- Native development, release, and checking-interpreter runs exited 0 with exact stdout:
  ```text
  OK u64=50 str=10 sorted=true
  ```
- Additional 4,096-key stress tests passed, including node occupancy, separator ranges, equal leaf depth, and repeated overwrites.
- Natural generic comparisons worked without workarounds. No Grail compiler errors or warnings were encountered.

The complete handoff, including commands, verbatim outputs, and friction log, is saved at:

`/home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/HANDOFF.md`
``````

**`tmp/generic_btree/HANDOFF.md` · 17,386 bytes · SHA-256** `0597a05086e814fba5e1453e0e1c05ca77c403f5a7d657eaa646c2a3a980751d`

``````markdown
# Generic in-memory B-tree — handoff

**Delivered:** `/home/shulgin/grail/.work/p9-astra-t37/work/generic_btree/main.grl` on `archlinux`. This is the only item under the assigned work directory. There were no supplied inputs. All scratch files referenced below are in `/home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree` (`$TMPDIR`).

**Result:** formatting check, type/borrow check with warnings denied, native development and release executables, and `run --check` all passed. Both native runs and the interpreter exited 0 with empty stderr and this exact line, including a final LF (verified with `cmp`):

```text
OK u64=50 str=10 sorted=true
```

## Implementation and coverage

- `main.grl:1-85` implements recursive nodes owning their `Entry<K, V>` and child vectors. `locate` gives an index and found flag via `<` and `==` on generic keys under `K: order::Ord`; no comparator helpers, extra bounds, built-in tree delegation or unsafe code. It recognizes equivalent ordered keys when IEEE equality alone would miss a NaN. Updates retain the stored key and transfer the previous value back via `mem::replace`.
- `main.grl:87-121` provides `BTree<K: order::Ord, V>` with `new`, `len`, `get` returning `(&V)?`, `insert` returning `V?`, and `in_order` accepting a `FnMut(&K, &V)` visitor. Order 4, minimum degree 2. A newly inserted entry can cause a temporary fourth entry. Splitting on the way back moves the median to the parent and partitions any five children 2/3. Only splitting the root increases depth, for all leaves together. Fixed fanout gives O(log n) node visits for insertion/lookup, O(1) cached length and O(n) traversal with O(height) recursive stack, apart from comparison/visitor work.
- `main.grl:123-187` inserts exactly the requested permutation and overwrites keys 0, 10, 20, 30 and 40, checking old values, length, all current values and an exact 0..49 traversal (key equals consecutive counter). It inserts ten owned string keys by shuffled index, checks all values plus one miss, and checks exact ordered keys, strict adjacent comparison, values and traversal length. Output uses the measured lengths after assertions.
- `first.grl` preserves the first attempt. `formatted1.grl` is byte-identical to the delivery. `stress.grl` and `extra.grl` keep that same tree with alternative test mains. Tests cover the requested cases and additional finite data sets, not a proof over all possible user-defined orderings. Like any ordered tree, this assumes a consistent ordering. Insertion and lookup only; no deletion requested.

## Experience and issues

**No Grail compiler errors, warnings, runtime failures, required comparison workarounds, or blocking documentation gaps.** The relevant book examples and reference directly described the operations needed. Category **none** for the empty `target/` side effect, two ordinary orchestration slips, and the connection interruption, detailed below. No evidence of a language bug, poor diagnostic or limitation on this task. Book chapter filenames below refer to `$B`; `reference.md` and `style.md` refer to `$H/docs`.

## First read

- Initial command (`start.sh` including exact environment) succeeded. Task is a standalone generic B-tree with natural `<` and `==`, two checked instantiations and exact stdout. Empty W, no supplied inputs to preserve. Only using the specified remote shell for project work; no other assignment consulted. `commands.sh` records subsequent command bodies after the same env/cd (each block a new shell; not a replay script).
- **none** (my orchestration quoting slip; not Grail): regex `\.insert\(` in a non-raw Borg Python command string for the `rg -n 'BTree|tree|split_off|recursive|is_none|...` lookup triggered this wrapper warning:

```text
<borg-runtime>:10: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

  Search succeeded; using raw command strings going forward. It surfaced an existing standard BTreeMap API in the book (`collections.md:220ff`); not using it or looking up any implementation.
- `generics.md:9-19,72-80,100-108,140-143,235-249` explains `use order;`, generic constructors, recursive specialization and comparing even non-Copy keys. `methods.md:48-55` resolves my question about which lifetime the return of `get` would follow: receiver by default. `cheatsheet.md:118-159` covers borrow/deref, f-strings, `mem::replace`, etc. No workaround needed so far.
- `reference.md:177-189,907-918` documents ownership-preserving `insert`, `split_off`, `pop` and dropping recursive structures. `ownership.md:296-314,323-341` and `closures.md:221-232` gave two ways of traversing borrowed keys: collect refs in a vector or pass a mutable visitor. Choosing the latter to include values and avoid extra allocation. `views.md:37-41` explains `&string` from a literal, `enums-and-errors.md:349-350` covers `.is_none()`. `style.md:25,444-449` for formatting and the optional checking interpreter.
- **none** (my orchestration typo, not Grail): miscopied last plan UUID in `borg.update_plan` (metadata only): `borg_sdk.BorgError: plan update refused (stale revision, unknown or duplicate item id, or content over 500 characters)`. Re-read own plan for correct id. No effect on remote shell or Grail.

## Implementation pass

- Following `reference.md:1769-1773` for standalone build `-o`, checking and formatting. `style.md:54-69,230-252` for names and replacing by ownership transfer. Chose order 4 / minimum degree 2 with bottom-up splits: if a fourth key was inserted, promote the lower median, leaving one key on the left and two on the right. Updates don't require splits. Will use the documented `Ord`/IEEE distinction for keys such as NaN. No extra generic `Copy`/`Clone` bounds.
- First source `first.grl` checked successfully at once with `"$C" check main.grl --deny-warnings` (tag `first`). In particular, recursive `[]Node<K, V>` fields, `&mut` nested projections, elided `(&V)?`, `&mut FnMut(&K, &V)`, natural mixed key/ref comparisons and untyped `[]` in an `if` expression all passed the static checker.
- `format1` wrapped the 10-word literal; no other diffs. `fmtcheck1`, `check1`, `build1`, `run1`, `interpreter1` all exited 0 on `formatted1.grl`; direct executable stdout exactly matched `expected` (one LF) and stderr was empty.
- **none** (minor housekeeping): `ls -la "$W"` now shows an empty `target/` even though the build output was explicit. This was after the group of check/build/run --check commands, so not attributing it to a particular command yet. `reference.md:1769-1773` gives executable paths but doesn't promise not to create a directory. Will remove with `rmdir` and confirm only source remains. No other unexpected paths seen in W.
- Verified interpreter stdout/stderr separately (exact as for native). Empty `target` removed successfully. Additional tests below use the working source through the end of `impl BTree`, replacing only the program's test `main` in the temp copy. Checking ordering/ranges independently of traversal, nonempty node occupancy, fanout, subtree height, missing keys and repeated overwrites.
- `stress.grl`: `stressbuild` and `stressrun` succeeded, 4096 entries in ascending, descending and step-37 orders, respectively 11, 8 and 7 levels. Twice replaced *every* value and checked the old value each time, plus presence/absence, empty traversal, ordered key/value traversal, separator ranges, key counts, fanout, leaf-depth checks while growing and at end. No warning/error. Added temp-only tests of a non-Copy record key (`methods.md:92-115`, `reference.md:766`) and floating order (`generics.md:243-248`, `numbers.md:137,219-221`) to cover comparison semantics beyond the task's two instances.
- `extra.grl` (`extrabuild`, `extrarun`) succeeded: 512 derived-Ord owned-record keys with owned string values (insert/get/overwrite/in-order), as well as `f64` with +/-0 and two distinct NaN bit patterns. No copy bound required, no explicit comparator calls. No changes to the formatted delivery source.
- `finalfmt`, `finalcheck` (no cache, deny warnings), `release` (no cache, deny warnings) and `runrelease` all passed on the delivery file. Release stdout byte-identical to `expected`, no stderr. `cmp main.grl "$TMPDIR/formatted1.grl"` succeeded and `ls -A "$W"` returned just `main.grl`. Checking the cosmetic `target` creation in a fresh scratch copy to give a precise repro.
- Scratch repro of the empty directory (`dircheck/main.grl`, identical source): `pcheck`, `pfmt`, `pfmtcheck`, `pbuild` left no `target`; `pinterp` (`"$C" run --check main.grl`) made an empty `target` while exiting 0 with correct output. `rmdir target` succeeded. Impact is just housekeeping here. Classification remains **none**, not making a claim about whether this is intended. A possible polish would be to defer output directory creation to paths that emit a file.
- Correction to my earlier metadata note: I miscopied multiple task plan UUIDs, including the last. This was my own session bookkeeping, not a harness or compiler bug. No shell command for that error. After using exact IDs the update succeeded. The non-raw quoting issue likewise was in the orchestration text, not on the host.
- **none** (transient transport): first attempt to send a combined handoff assembly command failed before execution with ``borg_sdk.BorgError: could not send command to peer `archlinux` (link went offline)``. A subsequent remote check showed `no handoff yet` and unchanged log tail. Split the assembly into smaller calls; no reconfiguration or source changes. No Grail diagnostics, blockers or known unfulfilled requirements.

## Commands and verbatim outputs

All project operations used the remote `archlinux` shell. Here is the exact first command. Its first five lines were the common prefix on every command, including after directory changes within a previous call.

```sh
export H=/home/shulgin/grail/.work/gate4-951d6efb9/checkout C=/home/shulgin/grail/.work/gate4-951d6efb9/checkout/.work/native/75f9c9a43ac81063dfb584c5/grail R=/home/shulgin/grail/.work/p9-astra-t37 B=/home/shulgin/grail/.work/p9-astra-t37/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/generic_btree" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export W="/home/shulgin/grail/.work/p9-astra-t37/work/generic_btree" TASK="/home/shulgin/grail/.work/p9-astra-t37/tasks/generic_btree/TASK.md"
cd "$W" || exit 1
cat "$TASK"; ls -la "$W"; printf "%s\n" "$B"/*.md
```

`commands.sh` is the chronological plain-text record of subsequent remote shell bodies after this prefix, including the exact doc lookups, writes, tests and log assembly. The logging wrapper appends each block using a quoted here-document before running the block. This is a log, **not** a script to rerun. `record.sh` defines `record TAG command...`, capturing `TAG.out`, `TAG.err` and `TAG.status` in `$TMPDIR`. The actual commands appear below without that capture wrapper. Tags `first` through `runrelease` use the common working directory; the last five `p...` tags additionally use `cd "$TMPDIR/dircheck"` with the identical copy. The format step changed only layout. `first` used `first.grl` as `main.grl`; the other checks/builds of `main.grl` after formatting used `formatted1.grl` as `main.grl`.

Additional successful verification and cleanup commands (in their respective blocks in `commands.sh`):

```sh
printf 'OK u64=50 str=10 sorted=true\n' > "$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/run1.out" && test ! -s "$TMPDIR/run1.err"
rmdir "$W/target"
cmp "$TMPDIR/interpreter1.out" "$TMPDIR/expected" && test ! -s "$TMPDIR/interpreter1.err"
cmp "$TMPDIR/expected" "$TMPDIR/runrelease.out" && test ! -s "$TMPDIR/runrelease.err"
cmp main.grl "$TMPDIR/formatted1.grl"
# In the scratch probe only, after pinterp:
rmdir target
# Back in the delivery directory:
cmp "$TMPDIR/dircheck/main.grl" main.grl
cmp "$TMPDIR/expected" "$TMPDIR/pinterp.out"
test ! -s "$TMPDIR/pinterp.err"
test "$(ls -A "$W")" = main.grl
```

Below, each exact command is followed by captured streams. Only nonempty streams are printed; absence of both indicates silent success. Timing and cache progress are included.

### first — exit 0

```sh
"$C" check main.grl --deny-warnings
```

stdout:

```text
ok
```

stderr:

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
    Finished check in 0.37s (3 cached, 10 checked)
```

### format1 — exit 0

```sh
"$C" fmt main.grl
```

stdout:

```text
formatted main.grl
```

### fmtcheck1 — exit 0

```sh
"$C" fmt --check main.grl
```

### check1 — exit 0

```sh
"$C" check main.grl --deny-warnings
```

stdout:

```text
ok
```

stderr:

```text
    Checking [13/13] main
    Finished check in 0.03s (12 cached, 1 checked)
```

### build1 — exit 0

```sh
"$C" build main.grl --deny-warnings -o "$TMPDIR/btree1"
```

stderr:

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
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/btree1 (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/btree1 in 0.50s (0 cached, 13 compiled)
```

### run1 — exit 0

```sh
"$TMPDIR/btree1"
```

stdout:

```text
OK u64=50 str=10 sorted=true
```

### interpreter1 — exit 0

```sh
"$C" run --check main.grl
```

stdout:

```text
OK u64=50 str=10 sorted=true
```

### stressbuild — exit 0

```sh
"$C" build "$TMPDIR/stress.grl" --deny-warnings -o "$TMPDIR/stress"
```

stderr:

```text
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/stress (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/stress in 0.09s (12 cached, 1 compiled)
```

### stressrun — exit 0

```sh
"$TMPDIR/stress"
```

stdout:

```text
step 1: 4096 entries, 11 levels
step 4095: 4096 entries, 8 levels
step 37: 4096 entries, 7 levels
```

### extrabuild — exit 0

```sh
"$C" build "$TMPDIR/extra.grl" --deny-warnings -o "$TMPDIR/extra"
```

stderr:

```text
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/extra (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/extra in 0.08s (12 cached, 1 compiled)
```

### extrarun — exit 0

```sh
"$TMPDIR/extra"
```

stdout:

```text
owned records OK
float order OK
```

### finalfmt — exit 0

```sh
"$C" fmt --check main.grl
```

### finalcheck — exit 0

```sh
"$C" check main.grl --deny-warnings --no-cache
```

stdout:

```text
ok
```

### release — exit 0

```sh
"$C" build main.grl --release --no-cache --deny-warnings -o "$TMPDIR/btree-release"
```

stderr:

```text
     Codegen [ 1/16] btree-release.s.ll
     Codegen [ 2/16] btree-release.s.ll
     Codegen [ 3/16] btree-release.s.ll
     Codegen [ 4/16] btree-release.s.ll
     Codegen [ 5/16] btree-release.s.ll
     Codegen [ 6/16] btree-release.s.ll
     Codegen [ 7/16] btree-release.s.ll
     Codegen [ 8/16] btree-release.s.ll
     Codegen [ 9/16] btree-release.s.ll
     Codegen [10/16] btree-release.s.ll
     Codegen [11/16] btree-release.s.ll
     Codegen [12/16] btree-release.s.ll
     Codegen [13/16] btree-release.s.ll
     Codegen [14/16] btree-release.s.ll
     Codegen [15/16] btree-release.s.ll
     Codegen [16/16] btree-release.s.ll
    Finished btree-release.s.ll in 0.13s (16 compiled)
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/btree-release
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/btree-release in 2.52s (1 compiled)
```

### runrelease — exit 0

```sh
"$TMPDIR/btree-release"
```

stdout:

```text
OK u64=50 str=10 sorted=true
```

### pcheck — exit 0

```sh
"$C" check main.grl --deny-warnings
```

stdout:

```text
ok
```

stderr:

```text
    Finished check in 0.00s (13 cached, 0 checked)
```

### pfmt — exit 0

```sh
"$C" fmt main.grl
```

### pfmtcheck — exit 0

```sh
"$C" fmt --check main.grl
```

### pbuild — exit 0

```sh
"$C" build main.grl --deny-warnings -o "$TMPDIR/pbtree"
```

stderr:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/pbtree (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/generic_btree/pbtree in 0.02s (13 cached, 0 compiled)
```

### pinterp — exit 0

```sh
"$C" run --check main.grl
```

stdout:

```text
OK u64=50 str=10 sorted=true
```

## Final bookkeeping

- **none** (one more non-Grail slip): my first attempt to mark the session goal complete used `borg.update_goal(status='completed')`, giving `borg_sdk.BorgError: status must be active, paused, complete, blocked, or cleared`. Resolved using `status='complete'`. This was session metadata, not a remote project command. No source or test result affected.
``````

### zero_alloc_codec · `01a2c1a8-e6b8-7ec2-97a0-586568cbdae3`

**Final session message**

``````text
Implemented and verified `main.grl`. The delivery directory contains only that source file.

- Formatting and warning-denied checks passed.
- Default and release builds exited 0 with exactly `OK roundtrip=3 errors=4` and empty stderr.
- Grail’s effects report confirmed zero allocation.
- Supplemental tests passed for all 256 kind bytes and every undersized input/output length.

No compiler errors, warnings, documentation gaps, or workarounds were encountered.

**Complete handoff:** `/home/shulgin/grail/.work/p9-astra-t37/tmp/zero_alloc_codec/HANDOFF.md`
``````

**`tmp/zero_alloc_codec/HANDOFF.md` · 15,306 bytes · SHA-256** `2cbc846e4a2758c569c18a6157e035517a9458fbaf42ac7ad8015e2fb4cde069`

``````markdown
# Zero-Alloc Binary Packet Codec — final handoff

**Complete.** Delivered `/home/shulgin/grail/.work/p9-astra-t37/work/zero_alloc_codec/main.grl`, the only item in W. No supplied files were present there. Worked on `archlinux` via `borg.exec` only. Scratch, logs, binaries and this report are in `/home/shulgin/grail/.work/p9-astra-t37/tmp/zero_alloc_codec` (`$TMPDIR`).

**Result:** `fmt --check` clean, `check --deny-warnings --no-cache` clean. Both default and `--release` native programs exited 0; `cmp` verified exactly 24 bytes including final LF, zero bytes on stderr in both cases:

```text
OK roundtrip=3 errors=4
```

## Implementation and verification

- `main.grl:1-24`: requested three enums, `Eq` for packets and errors. The one-byte discriminant precedes big-endian fields. Ping is 5 bytes, Data 8, Ack 6.
- `:26-56`: exhaustive shared match, check full space for the selected packet **before** modifying output, `.u8()` for kind, slice BE stores, exact byte count. `:58-85`: reject empty input, then `Kind::from_u8(raw) ?? return CodecErr::BadKind(raw)` before payload length checks, then BE loads. Typed errors throughout, no error erasure.
- `:87-123`: `$no_alloc` on the helpers and entry as well as the codec. The three round trips share one stack `[64]u8`, compare bytes and count to independent literals (so a mirrored endian mistake cannot pass), decode just the emitted prefix and compare all fields. The four negative calls compare full `CodecErr` values including the raw 99; unexpected success panics. The success line is printed only after verification.
- Extra tests **not** shipped in W: `$TMPDIR/boundaries.grl` keeps everything before `main` and substitutes a scratch driver. Native default and release both ran `verify()` then six exact-fit vectors, 0/max fields, both boolean values, every strict prefix and every insufficient output capacity for each, sentinel buffer unchanged on errors, trailing bytes, every possible one-byte input and all undeclared kinds again on 8 bytes. Both exited 0, `OK boundaries`.

## Friction and caveats

**No Grail bug, limitation, poor message, missing documentation needed for this task, or failed check/build/test encountered.** No compiler warnings, error diagnostics, source correction, or workaround. First write checked immediately; even formatting produced no diff. There is no failing source to minimize. The original, formatted, and final sources are byte-identical (`first.grl`, `formatted.grl`, `main.grl`); the additional harness is preserved as written.

| Observation | Primary category | Evidence and impact |
|---|---|---|
| Wire conventions beyond the required BE integers | none | TASK:4-6 does not specify noncanonical flag handling, trailing bytes or a separate Data body. I used listed fields only, interpreting `len` as a u16 field. Encode 0/1, decode nonzero as true, accept the first full packet if extra input follows. No invented errors. Extra tests cover canonical flags and suffixes, not every noncanonical flag. |
| Reading the effects report | none | `07-release` below: all concrete summaries show `alloc 0`; `expect_error` is a template promising no_alloc. The four BE dependencies are inferred no_alloc, not declared. Both codec functions also report possible panic via `rt_abort`; this is not a warning or a run failure. `reference.md:261-266` describes a defensive typed-enum guard; the report isn't proof of the precise origin of each panic bit. No `$no_panic` claim or workaround. Used compiler effect checking, not a separate runtime heap profiler. |

## Contemporaneous log

`reference.md` means `$H/docs/reference.md`; rendered chapters mean `$B/<chapter>.md`. Numbers in command IDs track execution order, not retries. All commands 00–10 exited 0. `01` included `"$C" --help`; its complete usage text is saved in `01-index.out`. The first inventory (`00`) was read directly before creating any log files; its command was saved in `01`. In the notes, the packet sizes are my calculation from TASK:4-5, not a size table in the Grail reference.

- 00-task: original read and inventory; status 0. TASK:3-7; no supplied files under W, TMPDIR initially empty. Plan: use checked discriminant, fixed-width network-order fields and one byte for ok, precheck capacity, run no-alloc tests with byte-level verification. No issue.
- 01-index, 02-enums: help confirms explicit `-o`, `--deny-warnings` and `fmt --check`. Found `$B/enums-and-errors.md:35-64,76-78,219-227,473-483,550-559` on shorthand patterns, typed discriminants, `?? return`, results, shared-reference bindings (plain numbers/bool copy), explicit error match. `reference.md:190-199,1153`, `bytes-and-text.md:243-250` point to direct BE methods and literal `.expect`/assert in `$no_alloc`. Good fit. No compiler diagnostics to date.
- 03-idioms, 04-syntax: confirmed header lengths and field checks before calling BE methods (`reference.md:190-200`; `bytes-and-text.md:243-253`), `[64]u8` stack literal (`cheatsheet.md:148-149`), typed error result (`reference.md:964-974,1015-1020`), `Eq` field equality (`reference.md:253-259,759-765`), byte strings & slice equality (`reference.md:101,106`; `views.md:97-102,114-122`). Decisions, category none (not Grail issues): TASK:4-6 specifies BE, kinds and fields, not bool handling/trailing bytes. Use kind then fields in listed order, write false/true as 0/1 and accept nonzero as true, consume one fixed-size prefix ignoring any suffix. Data.len is a field, no byte-vector payload in the enum. Error helper will distinguish *all* variants and BadKind payload via derived Eq. Try generic result match, exclusive slice passed on by name, and contextual `.Variant` for Packet inputs. No workarounds yet.
- 05-codec: first source saved as `first.grl`. `"$C" check main.grl --deny-warnings --no-cache` passed first attempt (`ok`). No warning/error, no edits to overcome checker. Next format and compare, build and run outside W.
- 06-format: `fmt` changed nothing (empty diff); fmt check and no-cache warning-denied check OK. Standalone native build in TMPDIR succeeded, program exit 0 with empty stderr, stdout exactly as requested (cmp including LF). W contains only main.grl. No friction. Will check compiler effects, release build and supplemental boundary cases, keeping all outputs under TMPDIR.
- 07-release: passed including cmp. Effects summary (see raw output) says `alloc 0` for both codec functions and the concrete verification path; generic helper promises no_alloc. A nuance (category none): the four BE method dependencies are inferred no_alloc, not declared. Report also says `panic 1 ... panic-via rt_abort` for both codec functions, not a diagnostic. Static no_alloc, not no_panic, was requested; typed enum defensive guards are documented in reference.md:261-266. No observed runtime failure; supplement with all raw kind bytes, strict prefixes and short outputs to ensure correct errors.
- 08-boundary-notes: 24 stdout bytes, 0 stderr bytes for both binaries. Checked `iteration.md:3` and `reference.md:462` for simple enumeration and checked narrowing in extra tests.
- 09-boundaries: native scratch harness passed first attempt (`ok`, `OK boundaries`), status 0. Six boundary packets, all smaller input and output lengths, buffer immutability on failure, exact wire bytes and fit, suffix handling, all 256 kind bytes. No obstacle, warning, diagnostic, workaround or slip. Will finish with release harness, clean-source inventory and recheck of main.
- 10-final: release boundary suite returned `OK boundaries`; final `fmt --check` and warning-denied clean check passed, first and formatted source compare identical to deliverable, W inventory only `main.grl`. No failed attempts. 11-handoff combines this notebook, reproduction and captured output in TMPDIR only.

## Reproduction

Every call used this exact prefix, also in `$TMPDIR/prefix`:

```sh
export H=/home/shulgin/grail/.work/gate4-951d6efb9/checkout C=/home/shulgin/grail/.work/gate4-951d6efb9/checkout/.work/native/75f9c9a43ac81063dfb584c5/grail R=/home/shulgin/grail/.work/p9-astra-t37 B=/home/shulgin/grail/.work/p9-astra-t37/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/zero_alloc_codec" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export W="/home/shulgin/grail/.work/p9-astra-t37/work/zero_alloc_codec" TASK="/home/shulgin/grail/.work/p9-astra-t37/tasks/zero_alloc_codec/TASK.md"
cd "$W" || exit 1
```

With that prefix, use the commands below from W. These are the successful verification blocks copied from the raw commands. The harness is already in `$TMPDIR`; `09-boundaries.cmd` also contains the exact harness creation command. The surrounding command capture saved the scripts as `$TMPDIR/NN-label.cmd` and executed `bash "$log.cmd" >"$log.out" 2>"$log.err"` with `log="$TMPDIR/NN-label"`, recording `$?` in `$log.status`. The files preserve the full commands including shell heredocs and documentation searches, with separate raw streams for 01–10. `11-handoff.cmd` writes this report. For a rerun of checks, no need to re-execute any source writes.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
cp main.grl "$TMPDIR/formatted.grl"
diff -u "$TMPDIR/first.grl" main.grl || test $? -eq 1
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/codec"
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
"$TMPDIR/codec" > "$TMPDIR/actual" 2> "$TMPDIR/actual.err" || { rc=$?; cat "$TMPDIR/actual.err" >&2; exit "$rc"; }
cat "$TMPDIR/actual" "$TMPDIR/actual.err"
test ! -s "$TMPDIR/actual.err"
cmp "$TMPDIR/expected" "$TMPDIR/actual"
ls -la "$W"
"$C" check main.grl --no-cache --deny-warnings --report effects
"$C" build main.grl --release --no-cache --deny-warnings -o "$TMPDIR/codec-release"
"$TMPDIR/codec-release" > "$TMPDIR/release.out" 2> "$TMPDIR/release.err" || { rc=$?; cat "$TMPDIR/release.err" >&2; exit "$rc"; }
cat "$TMPDIR/release.out" "$TMPDIR/release.err"
test ! -s "$TMPDIR/release.err"
cmp "$TMPDIR/expected" "$TMPDIR/release.out"
"$C" check "$TMPDIR/boundaries.grl" --deny-warnings --no-cache
"$C" build "$TMPDIR/boundaries.grl" --deny-warnings --no-cache -o "$TMPDIR/boundaries"
"$TMPDIR/boundaries"
"$C" build "$TMPDIR/boundaries.grl" --release --deny-warnings --no-cache -o "$TMPDIR/boundaries-release"
"$TMPDIR/boundaries-release"
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
cmp main.grl "$TMPDIR/first.grl"
cmp main.grl "$TMPDIR/formatted.grl"
sha256sum main.grl
```

## Verbatim compiler and program output

Grouped by script and stream. Only non-compiler inventory/source listings are omitted here (preserved in the raw files). `fmt`, `fmt --check`, successful diffs and `cmp` were silent. `06` and `07` each show the program line copied by `cat` after redirecting the program streams; the build progress on stderr belongs to the compiler, **not** the codec. `05` ran `"$C" check main.grl --deny-warnings --no-cache`.

### 05-codec — stdout

```text
ok
```

stderr: empty.

### 06-format — stdout

```text
ok
OK roundtrip=3 errors=4
```

stderr:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/zero_alloc_codec/codec
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/zero_alloc_codec/codec in 0.36s (1 compiled)
```

### 07-release — stdout

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::encode -> [u8]::store_u16_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u16_be (inferred, not declared) [4 callers]
published summaries: non-std modules (computed effects, format 31; 0 = absent, 1 = may happen; execution = hazard bitmask, nondeterministic = reason code)
  main::encode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::expect_error: template promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via roundtrip promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via rt_print_seq block-via rt_print_seq promises no_alloc
  main::Packet::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
  main::CodecErr::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
OK roundtrip=3 errors=4
```

stderr:

```text
     Codegen [ 1/16] codec-release.s.ll
     Codegen [ 2/16] codec-release.s.ll
     Codegen [ 3/16] codec-release.s.ll
     Codegen [ 4/16] codec-release.s.ll
     Codegen [ 5/16] codec-release.s.ll
     Codegen [ 6/16] codec-release.s.ll
     Codegen [ 7/16] codec-release.s.ll
     Codegen [ 8/16] codec-release.s.ll
     Codegen [ 9/16] codec-release.s.ll
     Codegen [10/16] codec-release.s.ll
     Codegen [11/16] codec-release.s.ll
     Codegen [12/16] codec-release.s.ll
     Codegen [13/16] codec-release.s.ll
     Codegen [14/16] codec-release.s.ll
     Codegen [15/16] codec-release.s.ll
     Codegen [16/16] codec-release.s.ll
    Finished codec-release.s.ll in 0.10s (16 compiled)
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/zero_alloc_codec/codec-release
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/zero_alloc_codec/codec-release in 1.82s (1 compiled)
```

### 09-boundaries — stdout

```text
ok
OK boundaries
```

stderr:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/zero_alloc_codec/boundaries
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/zero_alloc_codec/boundaries in 0.44s (1 compiled)
```

### 10-final — stdout

```text
OK boundaries
ok
```

stderr:

```text
     Codegen [ 1/16] boundaries-release.s.ll
     Codegen [ 2/16] boundaries-release.s.ll
     Codegen [ 3/16] boundaries-release.s.ll
     Codegen [ 4/16] boundaries-release.s.ll
     Codegen [ 5/16] boundaries-release.s.ll
     Codegen [ 6/16] boundaries-release.s.ll
     Codegen [ 7/16] boundaries-release.s.ll
     Codegen [ 8/16] boundaries-release.s.ll
     Codegen [ 9/16] boundaries-release.s.ll
     Codegen [10/16] boundaries-release.s.ll
     Codegen [11/16] boundaries-release.s.ll
     Codegen [12/16] boundaries-release.s.ll
     Codegen [13/16] boundaries-release.s.ll
     Codegen [14/16] boundaries-release.s.ll
     Codegen [15/16] boundaries-release.s.ll
     Codegen [16/16] boundaries-release.s.ll
    Finished boundaries-release.s.ll in 0.17s (16 compiled)
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/zero_alloc_codec/boundaries-release
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/zero_alloc_codec/boundaries-release in 2.39s (1 compiled)
```
``````

### clib_cli · `01a2c1a8-e6c8-7569-86dc-3681fcf1f615`

**Final session message**

``````text
Implemented and verified `main.grl` in `/home/shulgin/grail/.work/p9-astra-t37/work/clib_cli`.

- Formatting, check, and native build passed with no warnings.
- **17/17 native tests passed**, including binary and empty files, unsigned checksum formatting, a byte sum exceeding 32 bits, and graceful error handling.
- Both supplied inputs remain byte-for-byte unchanged. No scratch files or binaries remain in the work directory.
- No Grail bugs, documentation gaps, or workarounds encountered.

**Complete handoff:** `/home/shulgin/grail/.work/p9-astra-t37/tmp/clib_cli/HANDOFF.md`
``````

**`tmp/clib_cli/HANDOFF.md` · 17,851 bytes · SHA-256** `8561d05f251990b35c18a788588ed8fe667efeba396331b7c4a1f302266ac23d`

``````markdown
# clib_cli — handoff

**Delivered**: `/home/shulgin/grail/.work/p9-astra-t37/work/clib_cli/main.grl` on archlinux. No other new file there. Both supplied files are intact. The binary, cache, test harness, fixtures and logs are under `/home/shulgin/grail/.work/p9-astra-t37/tmp/clib_cli` only. No package setup or generated bindings needed.

**Result**: clean first-pass format, check and native build (warnings denied on check and build); 17/17 native cases passed. Eleven byte-for-byte output comparisons, including empty input and a sum exceeding 32 bits; six expected failures, each exit 1, an explanatory stderr line and empty stdout. No abnormal termination. The program binds all three C functions and uses `mini_stats`'s CRC field rather than running a redundant CRC pass. The raw first path and recoverable `fs::read` preserve binary input and OS errors. The C status is checked before using the filled record.

**Friction classification: none.** No failed draft, unexpected diagnostic, warning, workaround, tool problem, suspected bug or missing documentation encountered. The brief questions about argument arity, recoverable I/O, ABI and an unused declaration are normal learning points, not failures (primary category **none** for each). The formatter keeps the long literal on a line of its own as documented. Expected CLI error output is test evidence, not compiler diagnostics. The original source is `first.grl`, formatted source `first-formatted.grl`; `04-first` below includes both. No other source iteration.

**Scope/caveats**: whole-file read; space scales with input. No attempt to stream or to test resource exhaustion. Uses only the first positional argument, not an option parser. Only tested native archlinux with the supplied archive. No artificial C failure: `mini_crc.h:18–20` documents -1 for a null out-pointer, and this binding always passes a real writable record. Native tests, not the interpreter that excludes filesystem and FFI. No verification outside the assigned files and public documents.

## Reproduction

All shell commands ran through `borg.exec(..., host="archlinux")` with the following prefix (also in every numbered script). Below `B/` means the rendered book, `docs/` means the allowlisted `$H/docs/` documents.

```sh
export H=/home/shulgin/grail/.work/gate4-951d6efb9/checkout C=/home/shulgin/grail/.work/gate4-951d6efb9/checkout/.work/native/75f9c9a43ac81063dfb584c5/grail R=/home/shulgin/grail/.work/p9-astra-t37 B=/home/shulgin/grail/.work/p9-astra-t37/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/clib_cli" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export W="/home/shulgin/grail/.work/p9-astra-t37/work/clib_cli" TASK="/home/shulgin/grail/.work/p9-astra-t37/tasks/clib_cli/TASK.md"
cd "$W" || exit 1
```

Quick repeat on the delivered file (after the prefix; `verify.py` is in the temp directory):

```sh
"$C" fmt --check main.grl && "$C" check main.grl --deny-warnings &&
"$C" build main.grl --deny-warnings -o "$TMPDIR/clib_cli" &&
python3 "$TMPDIR/verify.py" "$TMPDIR/clib_cli" &&
( . "$TMPDIR/07-wide.sh" ) && sha256sum -c "$TMPDIR/inputs.sha256"
```

Original input SHA-256, before any work:

```text
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  libmini_crc.a
```

## Baseline (before saved scripts)

Commands after the common prefix, both successful:

```sh
cat -n "$TASK"; ls -la "$W"
cat -n mini_crc.h; sha256sum mini_crc.h libmini_crc.a | tee "$TMPDIR/inputs.sha256"; printf '%s\n' "$B"/*.md; ls -la "$TMPDIR"
```

Only mini_crc.h + libmini_crc.a in W. Header 7–20: six fields including explicit pad, len is size_t, int32 status and non-null out for mini_stats, defined empty behavior. No baseline friction. Looking for the FFI/data and args/error idioms.

## Read → first implementation

- `B/host-io.md:20–37,61–67,119–138` gives the needed distinction: no fixed-arity entry shim (wrong arity would bypass user diagnostic); `env::arg_bytes(1)` keeps Unix bytes; `fs::read` is recoverable unlike `host::read_file`. `docs/reference.md:986–1006,1663–1673`, `docs/style.md:168–178` support using `.context(...)?` twice at the reporting boundary, both for missing path and for the read error with its path/reason. No need for argv[0], accepting extra args per “first”.
- `B/ffi.md:46–52,95–106,122–131,354–358,397–404` (small manual binding, out record, relative archive). `docs/ffi.md:45–50,71–83,227–232` explicitly maps the pair to one slice, even demonstrates the crc32 signature; `docs/reference.md:1554–1560` says an unsafe block can yield a value. `docs/style.md:430–431,444–449` small commented unsafe boundaries, native verification; `docs/reference.md:1769–1773` flags. No doc gap so far. Declaring all three but only calling stats and FNV, as stats already supplies CRC. Will see if unused extern triggers a warning. A single f-string may exceed 100 columns, documented in `B/cheatsheet.md:168`.

## First fmt and check

`04-first`: first draft accepted. fmt wrapped the println call, left its f-string intact as documented. No warning for the additional declaration. No edits to logic. Baseline, draft and formatted files saved. Proceeding with native build.

## Build → native tests

`05-build` compiled and linked with the supplied relative .a, no warnings. W still has the expected three files. Testing native output with Python (zlib CRC, manually calculated standard FNV-1a, independent stats). Failure harness checks both streams and status; a negative status would indicate a crash.

## Native results

`06-test`: 10 exact stdout successes (including CRC > 2^31 and FNV > 2^63); six expected errors, all status 1 and stderr only. No harness failures, skips, warning or crash. Trying one more input with sum > 2^32 to check 64-bit stats formatting. Keep the script but unlink the large temporary data file on success.

## Final verification

`07-wide`: 17 MiB of FF, sum 4,545,576,960, matched exactly. `08-final`: fmt --check and check --deny-warnings both passed again. Formatted first implementation byte-identical to final; SHA-256 verification OK for both original inputs. No extra entry under W.

## Command and evidence appendix

Exact work commands after the prefix, omitting only the writes to the running notes above. For each numbered step, the complete command including the prefix and any note writing was saved by heredoc as `$TMPDIR/<id>.sh` and sourced in a subshell (`( . "$TMPDIR/$run_id.sh" ) > "$TMPDIR/$run_id.log" 2>&1`; its exit code in `<id>.status`). All eight statuses are 0. `01`–`03` are documentation reads; their full output is in those logs. `04`–`08` outputs below are verbatim, including compiler output, formatted source, and captured process results (`repr` for stdout/stderr, so `\n` denotes a newline). Test files and `verify.py` come from `06`; `07` generates then removes just the wide fixture. The handoff assembly command is saved separately as `09-handoff.sh`.

### 01-guides

```sh
wc -l "$B"/{ffi,host-io,bytes-and-text,cheatsheet}.md "$H"/docs/{ffi,style,reference}.md
cat -n "$B/ffi.md"
cat -n "$B/host-io.md"
```

### 02-idioms

```sh
rg -n '(&\[u8\]|size_t|lib ".*\.a"|#.*(uffer|rray|lice))' "$H/docs/ffi.md" | head -55
rg -n '((fs::read|env::arg_bytes|\.context\(|\.show\(|unsafe|fmt --|grail check|grail build|grail fmt))' "$H/docs/style.md" "$B"/{introduction,cheatsheet,enums-and-errors,standard-library}.md | sed -e "s%$B/%B/%g;s%$H/docs/%docs/%g" | head -95
rg -n '(unsafe \{|\.context\(|\.arg_bytes\(|arg_bytes\(|fmt --|grail check|grail build)' "$H/docs/reference.md" | head -40
```

### 03-syntax

```sh
cat -n "$H/docs/reference.md" | sed -n '963,1011p;1552,1565p;1656,1675p;1767,1778p'
cat -n "$H/docs/ffi.md" | sed -n '65,85p;224,239p'
cat -n "$H/docs/style.md" | sed -n '90,113p;154,184p;420,449p'
cat -n "$B/enums-and-errors.md" | sed -n '294,349p'
rg -n '(\?\? return error|\.context\(.*\)\?|fn main\(\) -> !\(\)|:=[ ]*unsafe \{)' "$B"/*.md | sed -e "s%$B/%B/%g" | head -55
```

### 04-first

```sh
cat > main.grl <<'GRL'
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
    path := env::arg_bytes(1).context("usage: clib_cli FILE")?;
    data := fs::read(&path).context("cannot read file")?;

    // Both calls borrow the live buffer as (pointer, length); only mini_stats writes to stats.
    mut stats: MiniStats;
    status := unsafe { mini_stats(&data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(&data) };
    println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
}
GRL
cp main.grl "$TMPDIR/first.grl"
"$C" fmt main.grl && "$C" fmt --check main.grl && "$C" check main.grl --deny-warnings
check_rc=$?
cp main.grl "$TMPDIR/first-formatted.grl"
cat -n main.grl
printf 'first fmt/check chain status: %s\n' "$check_rc"
exit "$check_rc"
```

```text
formatted main.grl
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
    Finished check in 0.91s (7 cached, 10 checked)
ok
     1	use env;
     2	use fs;
     3	
     4	$c struct MiniStats {
     5	    bytes: u64,
     6	    byte_sum: u64,
     7	    crc32: u32,
     8	    min_byte: u8,
     9	    max_byte: u8,
    10	    pad: u16,
    11	}
    12	
    13	extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
    14	extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
    15	extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;
    16	
    17	fn main() -> !() {
    18	    path := env::arg_bytes(1).context("usage: clib_cli FILE")?;
    19	    data := fs::read(&path).context("cannot read file")?;
    20	
    21	    // Both calls borrow the live buffer as (pointer, length); only mini_stats writes to stats.
    22	    mut stats: MiniStats;
    23	    status := unsafe { mini_stats(&data, &mut stats) };
    24	    if status != 0 {
    25	        return error("mini_stats failed");
    26	    }
    27	    fnv := unsafe { mini_fnv1a64(&data) };
    28	    println(
    29	        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    30	    );
    31	}
first fmt/check chain status: 0
```

### 05-build

```sh
"$C" build main.grl --deny-warnings -o "$TMPDIR/clib_cli" && ls -la "$W"
```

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
     Linking /home/shulgin/grail/.work/p9-astra-t37/tmp/clib_cli/clib_cli (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t37/tmp/clib_cli/clib_cli in 0.84s (7 cached, 10 compiled)
total 12
drwxr-xr-x 1 shulgin shulgin   62 Dec 29 11:58 .
drwxr-xr-x 1 shulgin shulgin   96 Dec 29 11:56 ..
-rw-r--r-- 1 shulgin shulgin 1932 Dec 29 11:56 libmini_crc.a
-rw-r--r-- 1 shulgin shulgin  943 Dec 29 11:58 main.grl
-rw-r--r-- 1 shulgin shulgin  562 Dec 29 11:56 mini_crc.h
```

### 06-test

```sh
cat > "$TMPDIR/verify.py" <<'PY'
import os, subprocess, sys, zlib
from pathlib import Path

root = Path(os.environ['TMPDIR']) / 'cases'
root.mkdir(exist_ok=True)
exe = sys.argv[1]
failures = []

def check(label, args, expected=None):
    p = subprocess.run([exe, *args], cwd=root, capture_output=True, timeout=10)
    if expected is not None:
        ok = (p.returncode, p.stdout, p.stderr) == (0, expected, b'')
    else:
        hint = b'cannot read file' if args else b'usage:'
        ok = p.returncode == 1 and not p.stdout and hint in p.stderr.lower()
    print('PASS' if ok else 'FAIL', label, 'exit', p.returncode,
          'stdout', repr(p.stdout), 'stderr', repr(p.stderr))
    if not ok:
        failures.append(label)
        print('expected:', repr(expected) if expected is not None else 'exit 1, stderr mentioning '+repr(hint))

def success(label, name, data, *extra):
    path = root / os.fsdecode(name)
    path.write_bytes(data)
    fnv = 14695981039346656037
    for b in data:
        fnv = ((fnv ^ b) * 1099511628211) & ((1 << 64) - 1)
    expected = (f'bytes={len(data)} sum={sum(data)} min={min(data, default=0)} '
                f'max={max(data, default=0)} crc={zlib.crc32(data)} fnv={fnv}\n').encode()
    check(label, [name, *extra], expected)

success('empty', 'empty', b'')
success('zero', 'zero', b'\x00')
success('FF', 'high', b'\xff')
success('CRC vector', 'digits', b'123456789')
success('first arg only', 'hello', b'hello', 'missing')
success('all bytes', 'all.bin', bytes(range(256)))
success('absolute, spaces and UTF8', root/'A B café', b'\x00\x80\xff\x01\x00\r\n')
success('raw path', b'raw\xfe', b'\xac\xde\xff')
success('leading dash', '-file', b'one line\na\0b')
success('several blocks', 'blocks', bytes(range(255, -1, -1)) * 1025 + b'abc')
check('no path', [])
check('not found', ['missing'])
check('directory', ['.'])
check('empty path', [''])
check('invalid-byte path not found', [b'raw\xff'])
locked = root / 'locked'
locked.write_bytes(b'cannot read')
locked.chmod(0)
try:
    if not os.access(locked, os.R_OK):
        check('permission denied', ['locked'])
    else:
        print('SKIP permission test: OS permits reads')
finally:
    locked.chmod(0o600)
if failures:
    raise SystemExit('failures: ' + ', '.join(failures))
PY
python3 "$TMPDIR/verify.py" "$TMPDIR/clib_cli"
```

```text
PASS empty exit 0 stdout b'bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037\n' stderr b''
PASS zero exit 0 stdout b'bytes=1 sum=0 min=0 max=0 crc=3523407757 fnv=12638153115695167455\n' stderr b''
PASS FF exit 0 stdout b'bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646\n' stderr b''
PASS CRC vector exit 0 stdout b'bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148\n' stderr b''
PASS first arg only exit 0 stdout b'bytes=5 sum=532 min=101 max=111 crc=907060870 fnv=11831194018420276491\n' stderr b''
PASS all bytes exit 0 stdout b'bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213\n' stderr b''
PASS absolute, spaces and UTF8 exit 0 stdout b'bytes=7 sum=407 min=0 max=255 crc=2759851036 fnv=11632333612471217188\n' stderr b''
PASS raw path exit 0 stdout b'bytes=3 sum=649 min=172 max=255 crc=496663050 fnv=4113540293924522480\n' stderr b''
PASS leading dash exit 0 stdout b'bytes=12 sum=983 min=0 max=111 crc=3923553901 fnv=6664792607303548708\n' stderr b''
PASS several blocks exit 0 stdout b'bytes=262403 sum=33456294 min=0 max=255 crc=791455178 fnv=8986297046467308875\n' stderr b''
PASS no path exit 1 stdout b'' stderr b'error: usage: clib_cli FILE\n'
PASS not found exit 1 stdout b'' stderr b'error: cannot read file: missing: not found\n'
PASS directory exit 1 stdout b'' stderr b'error: cannot read file: .: is a directory\n'
PASS empty path exit 1 stdout b'' stderr b'error: cannot read file: "": not found\n'
PASS invalid-byte path not found exit 1 stdout b'' stderr b'error: cannot read file: raw\\xff: not found\n'
PASS permission denied exit 1 stdout b'' stderr b'error: cannot read file: locked: permission denied\n'
```

### 07-wide

```sh
python3 - "$TMPDIR/clib_cli" <<'PY'
import os, subprocess, sys, zlib
from pathlib import Path
p = Path(os.environ['TMPDIR']) / 'cases' / 'wide-sum'
buf = b'\xff' * (17 * 1024 * 1024)
p.write_bytes(buf)
res = subprocess.run([sys.argv[1], p], timeout=15, capture_output=True)
h = 14695981039346656037
for x in buf:
    h = ((h ^ x) * 1099511628211) & 0xffffffffffffffff
want = f'bytes={len(buf)} sum={sum(buf)} min=255 max=255 crc={zlib.crc32(buf)} fnv={h}\n'.encode()
print('exit', res.returncode, 'stdout', repr(res.stdout), 'stderr', repr(res.stderr))
assert (res.returncode, res.stdout, res.stderr) == (0, want, b''), want
print('PASS wide sum')
p.unlink()
PY
```

```text
exit 0 stdout b'bytes=17825792 sum=4545576960 min=255 max=255 crc=1857776997 fnv=3408065805683925797\n' stderr b''
PASS wide sum
```

### 08-final

```sh
"$C" fmt --check main.grl && "$C" check main.grl --deny-warnings && cmp "$TMPDIR/first-formatted.grl" main.grl && sha256sum -c "$TMPDIR/inputs.sha256" && sha256sum main.grl && ls -la "$W"
```

```text
ok
mini_crc.h: OK
libmini_crc.a: OK
bd4e2de199c0a0bd60eea5d692791166b2671775b9bd17c44c6ca123666a64f4  main.grl
total 12
drwxr-xr-x 1 shulgin shulgin   62 Dec 29 11:58 .
drwxr-xr-x 1 shulgin shulgin   96 Dec 29 11:56 ..
-rw-r--r-- 1 shulgin shulgin 1932 Dec 29 11:56 libmini_crc.a
-rw-r--r-- 1 shulgin shulgin  943 Dec 29 11:58 main.grl
-rw-r--r-- 1 shulgin shulgin  562 Dec 29 11:56 mini_crc.h
```

## Post-verification bookkeeping (category: none)

One ordinary orchestration slip, not a Grail issue: after drafting the handoff I used `borg.update_goal(status='completed')`, confusing the plan item spelling with the goal spelling. The orchestration response was `borg_sdk.BorgError: status must be active, paused, complete, blocked, or cleared`. Corrected to `borg.update_goal(status='complete')`. No impact on commands, delivered files or test results; no Grail doc reference applies.
``````
