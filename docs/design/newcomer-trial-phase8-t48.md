# Grail · Gate 5 · Trial 48 — NOT CLEAN

**Independent blind newcomer evaluation** · 29 December 2026 UTC · `archlinux` · coordinator `01a2c313-6843-7773-916c-489d495f927f`  
**Pinned commit:** `fb9203c2a1bd3bd7b6327f446a91f76203a5d8c9` · prebuilt dev compiler · no checkout rebuild

All four submissions passed the official grader, the independent suites, and every format, check and build gate. **One independently reproduced Grail diagnostic problem prevents CLEAN.** When a newcomer uses `assert(...)` as the short body of a closure, the compiler sends them looking for an unknown function. A statement block fixes it without changing any names. This arose during independent verification, not in a tester's delivered program.

| Task | `fmt --check` | `check --no-cache` | `build --no-cache` | Warnings | Official | Independent, confirmed | Tester issues counted |
|---|---:|---:|---:|---:|---|---|---:|
| `http_server` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 4/4 | 0 |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 3/3 | 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 3/3 | 0 |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 3/3 | 0 |
| **Total** | **4/4** | **4/4** | **4/4** | **0** | **4/4** | **4/4 suites · 13/13 methods** | **0** |

| Origin | `doc` | `limitation` | `bug` | `poor-message` | Unique counted |
|---|---:|---:|---:|---:|---:|
| Testers (27 numbered observations reviewed) | 0 | 0 | 0 | 0 | 0 |
| Coordinator | 0 | 0 | 0 | 1 | 1 |
| **Total** | **0** | **0** | **0** | **1** | **1** |

**Controls:** four exact-model direct completions; no observed model, blindness, host, isolation or checkout violations. No failed brief. The decision is conjunctive: 4/4 official, 4/4 independent, 12/12 quality gates, intact controls **and zero** verified Grail issues. Only the last predicate fails. Multiple instances of the same diagnostic are counted once. Successful workarounds do not erase genuine friction.

## 1. Counted finding PM-1 — assertion in a short closure body

**Primary:** `poor-message` · **Source:** coordinator's socket-free scheduler control, `verify/http_server/expression.grl:5:21`. Also reproduced on the actual generic B-tree implementation at `verify/diagnostics/visit_tree.grl:128:23`. No failed tester submission or change to a submitted file.

From `verify/diagnostics/` with the environment in §2, `"$C" check --no-cache expr.grl` on the following file exits **1**:

```grl
fn main() {
    task_scope(|sc| {
        sc.spawn(|| assert(true));
    });
}
```

```text
error[E0002]: unknown function `assert` in `main`
 --> expr.grl:3:21
  |
3 |         sc.spawn(|| assert(true));
  |                     ^^^^^^
```

`"$C" check --no-cache visit_tree.grl` exits **1**:

```text
error[E0002]: unknown function `assert` in `main`
   --> visit_tree.grl:128:23
    |
128 |     t.in_order(|k, v| assert(k == 42 && v == "ok"));
    |                       ^^^^^^
```

The latter keeps `work/generic_btree/main.grl:1–124`, creates the tree and inserts key 42. A plain `Fn(u64)` callback in `visit.grl:3:15` also produces E0002. Replace the short body with `|| { assert(true); }` or `|k, v| { assert(k == 42 && v == "ok"); }`. The `block`, `visitblock` and `tree_block` controls check, build uncached and run with exit 0. `ordinary.grl` uses a real function `verify` as a short closure body and also passes. `arm.grl` checks with an unbraced `assert` in a `match` arm. Exact sources, `.grl.log` and `.grl.rc` files are in `verify/diagnostics/`.

**Why count it:** `B/closures.md:3–10` describes short *expressions*; `B/refinements.md:194` identifies `assert` as a statement. `docs/reference.md:524` and `B/enums-and-errors.md:417–424` expressly allow that statement in an unbraced **match arm**. These sources do not promise it as a closure expression. Rejection is therefore not a demonstrated semantic bug, missing feature or separate doc defect. But the only diagnostic suggests a missing function in the module; it never identifies the relevant syntactic distinction or tells the reader to put the assertion in a block. This is a practical dead end for an assertion that works immediately above it in the same scope. The independent coordinator encountered it while testing the concurrency requirement; it is not an unrelated language probe.

**Suggested diagnostic:** “`assert` is a statement here. Use a block for the closure body: `|| { assert(condition); }`.” Preserve ordinary function lookup for real user-defined functions. Regression checks should cover both closure arities and the accepted `match` case.

## 2. Pin, inputs and controls

All paths below are on `archlinux`. Relative evidence paths are under `R`; `B/` denotes the rendered book and `docs/` the eight public files under `H`. All test execution, writes, reads, hashes, compiles and probes were through `borg.exec(..., host="archlinux")`; the orchestration service managed sessions and passed command text and receipts. No local shell, build, test, filesystem or LSP work. Baseline environment, substituting a distinct stage or tester name for `S`:

```sh
export H=/home/shulgin/grail/.work/gate5-fb9203c2a/checkout
export R=/home/shulgin/grail/.work/p9-astra-t48
export C="$H/.work/native/69c89f1f58aa6fd62b8327f7/grail" B="$R/_book_rendered"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/$S"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
cd "$R" && mkdir -p "$TMPDIR" "$GRAIL_CACHE_DIR"
```

Linux x86-64 `7.3.7-arch1-1`; GCC 16.2.1, GNU ar 2.47, Python 3.14.10, Bun 1.4.5, Valgrind 3.25.1. No system `/tmp` used as trial scratch. Dev compiler SHA-256, expected and measured at all three checkpoints: `5e5f5fcff0f259d3a652c3f1d1cff79b2c25bd8935004bed31ff3dbd57d72336`.

| Checkpoint (UTC) | HEAD | Porcelain bytes | Entries | Added / modified / removed vs baseline | Public / inputs |
|---|---|---:|---:|---|---|
| before · 2026-12-29 18:33:42 | match | 0 | 13,644 | 0 / 0 / 0 | 35/35 · 6/6 |
| after · 2026-12-29 18:39:24 | match | 0 | 13,644 | 0 / 0 / 0 | 35/35 · 6/6 |
| close · 2026-12-29 18:56:21 | match | 0 | 13,644 | 0 / 0 / 0 | 35/35 · 6/6 |

`GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` matched the full pin every time; `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain` produced the three empty `.status` files. `audit/static.py` walks the root and every entry, including ignored/prebuilt files and `.git`, without following symlinks. Sorted JSON lines record relative path, mode/type, UID/GID, device/inode, links, size, blocks, nanosecond mtime and ctime, and symlink target. Access time is excluded because reads can change it. All three `.lstat` files have SHA-256 `b3e75a250eb7d04a6f187e90d8ef74d520ad25a33beea9eaaa1f46f6f59d6702`. Comparison is by path and all recorded fields, not just totals. See `audit/{before,after,close}.{log,lstat,status,diff.json}`.

### Staging, sessions and isolation

The remote root had the rendered book but not the advertised `work/`, `tasks/` or `verify/` subdirectories at inspection. The coordinator created empty directories there before staging. Each of the four `tasks/<task>/TASK.md` files contains only an H1 title and the matching brief from `H/tests/design-completion/newcomer-p5/tasks.json`. No grader, hints, history or prior-trial references were included. C staging used:

```sh
fixture="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$fixture/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
cp "$fixture/mini_crc.h" work/clib_cli/
```

Only the header and archive were in the CLI work directory at launch. The other three work directories were empty. `audit/input.sha256` has six entries. `audit/public.sha256` covers exactly 27 `B/*.md` chapters, with **0** `{{example:`, `{{source:` or `{{perf:` markers, plus only `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` under `H/docs/`. Both manifests were rechecked after handoff and at close. `audit/staging.sh` is a historical record, **not** a command to rerun over completed work.

All four fresh direct children were submitted in one concurrent `borg.batch` of `spawn_agent` calls. Exact per-child request, launch response, list record and inspection agree: **`openai/gpt-6.3-astra`, `effort=max`, `speed=standard`**. No substitution, retry, extra tester/helper, model switch or intervention. Waits used `borg.wait_agent`; no polling of the team. All four completed before coordinator grading or inspection of work.

| Task | Direct child session | Status | Messages | Tool calls | Remote batches |
|---|---|---|---:|---:|---:|
| `http_server` | `01a2c314-b408-7791-a540-a60d81abae41` | completed | 28 | 13 | 13 |
| `generic_btree` | `01a2c314-b417-7069-a589-13130c76fcaf` | completed | 36 | 17 | 15 |
| `zero_alloc_codec` | `01a2c314-b425-7d89-9edd-52648c6aca43` | completed | 24 | 11 | 9 |
| `clib_cli` | `01a2c314-b433-7544-b8a4-034e9cdf5855` | completed | 26 | 12 | 12 |

**Audit method.** After completion: `borg.list_agents()` and `borg.inspect_agent(target=<session_id>, include_tools=True, limit=500)` for each child. Because inspection previews shorten tool entries, full command bodies were also recovered from each child's session-specific journal. Each initial message matched the recorded assignment, every tool call was available untruncated, and all four final texts matched the corresponding journal endings. `audit/launch.json`, `audit/sessions.json`, `audit/review.py`, `audit/review.log` and `audit/<task>/<sequence>.sh` preserve requests, lock records, tool calls and extracted command bodies. The `.sh` files omit the shared prefix and are records, not independent scripts.

In 53 tool calls, 49 remote command batches used a supplied prefix with `host="archlinux"`, the exact compiler, the child's own `W`, `TASK`, `TMPDIR` and `cache`, dummy audio and the required PATH. The other four calls were orchestration metadata only. Inspection of the wrappers, shell arguments and embedded scripts found no local commands, forbidden reads, sibling access, cross-talk, writes under `H`, history lookups or consultation of paths named by examples or diagnostics. Automatic compiler loading of its own runtime is not tester source inspection. This is a command and snapshot audit, not a claim of kernel-enforced sandboxing or complete syscall surveillance.

### Hash receipts

SHA-256 of the manifests and the launch/audit records:

```text
7dfd20f3ae5edae6dffd8ff433111abee79fe1b38dcb66e2920639fe08f57cf1  audit/input.sha256
198cfa98af9bd643ee73463ed9777c192d7e1979c7d08c6b2404cf650d84b435  audit/public.sha256
f76199e718dc0d604da345af24d24ad704c4fd851987b5fb6acc11845f427c5f  audit/handoff.sha256
799303c5b73f39ebaae4ce74be4dbf63984da738c5ada1bf0328c009dba57ff0  audit/verbatim.sha256
e829067799dc07b6e3d232a5b2cdfae0ce57c6af98a4b86900d9ac3310dfbd9f  audit/launch.json
1a8a5a06c3edc147557152a4cec5e6a35d6a4314752d5e4eb2c8cd51e3310c66  audit/sessions.json
```

Exact six-file handoff at `work/` (no additional files or directories under the four task directories at close):

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
9979250a217a331fdef55867379fd7ecaac5aa4053ffc4cd5dc343ecfe2b1eea  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
a35abe929fd94dffff0607edb9d95358f50de39cd17a294b23d9281913c6eeaf  work/generic_btree/main.grl
0f5f494431391ba832d5772d7067ee8ac729554537214051fa83a2a654da686c  work/http_server/main.grl
4843afd18c7c9b0e3e2586db45bfdddda73af66f1a706840cb90c20c2a5a5800  work/zero_alloc_codec/main.grl
```

## 3. Quality gates and official grader

`audit/gates.py` ran each command in its corresponding `work/$task`, directing output outside it. See `audit/as-run/gates.py` for the execution-time source; subsequent Python cleanup initialized conditional monitor locals and formatted the script. `verify/$task/{fmt,check,build}.json` records command, cwd, temp path, exit code, stdout, stderr, warnings, monitor events and inventory. All format checks were silent, all checks returned `ok`, all builds linked and finished. Per task:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$R/verify/$task/main"
```

Each had a fresh `tmp/<stage>-<task>/cache`. Linux inotify watched the work and cache roots for writes, create/delete, move and attribute events; the temp root was also checked for `target` and `cache` activity. **0 relevant events, 0 cache entries, 0 stray `target/` directories** in the 12 quality commands. Grading was deliberately separate: the unchanged pinned script (SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`) ran on copies in `grading/` with an explicit compiler, never its compiler bootstrap:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$task" --dir "$R/grading/$task" --compiler "$C"
```

```text
PASS [http_server]: port=39455, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The grader's own cached builds populated **only its stage caches** for Grail cache data. Its `run` invocations created expected `target/` directories in `grading/generic_btree` and `grading/zero_alloc_codec`; its CLI fixture rebuild and samples remained in `grading/clib_cli`. All four graded source copies equal the originals. Grader JSON receipts are `grading/<task>/grade.json`; consolidated outputs are in `audit/gates.log`.

## 4. Independent verification

Python `unittest` cases in `verify/<task>/test.py`, with `verify/support.py`, exercised the actual uncached binaries, separate release builds, and where needed the complete implementation with an independent test entry point replacing `main`. No delivered code was edited or repaired. `verify/confirm.sh` reproduces the four suites from the staged artifacts, including the timer control. Run `bash verify/confirm.sh` from `R` with §2's exports. This regenerates verification outputs, not the blind trial. Each `confirm.log` and `confirm.rc` is the recorded second full pass; per-command logs, generated `.grl`, `.out`, `.err`, and `.vg` files are adjacent. Negative tests deliberately exercise documented diagnostics, **not** failed submitted builds.

| Task | Test cases | Confirmation elapsed | Process exit | Log |
|---|---:|---:|---:|---|
| `http_server` | 4 | 17.387 s | 0 | `verify/http_server/confirm.log` |
| `generic_btree` | 3 | 14.215 s | 0 | `verify/generic_btree/confirm.log` |
| `zero_alloc_codec` | 3 | 11.000 s | 0 | `verify/zero_alloc_codec/confirm.log` |
| `clib_cli` | 3 | 17.359 s | 0 | `verify/clib_cli/confirm.log` |

### HTTP server — PASS

- `main.grl:99–109` parses `127.0.0.1`, binds port 0 and prints the actual port. `test.py:54–127,277–309` reads the exact `LISTEN <port>\n` from a pipe **before** sending any request and connects only to that loopback endpoint. Confirmation dev/release ports: 39381 / 37603. No extra stdout or stderr, exit 0.
- `main.grl:10–48,60–97`; `test.py:17–53,128–184`: exact HTTP/1.1 status text, CRLF framing, unique length in bytes, `Connection: close`, exact body and EOF. Health `ok`, echo (including empty, nested, UTF-8 bytes, percent escapes and 60,000 bytes), shutdown `bye` and eight unrelated/near-miss/wrong-method requests `404 Not Found` / `not found`. Split delimiter, fragmented 102,400-byte body, mixed-case length, early EOF and reset did not break service.
- `test.py:185–221,277–328`: **1,536** echoes through 32 client threads per native mode. Held 48 accepted requests, finished 24, acknowledged a fragmented 72,000-byte shutdown, required immediate refusal while the child remained alive, then completed the other **24** in reverse order. Refusal again after clean exit. Separate idle, incomplete-header and incomplete-body connections timed out at **3.010 s** even with an intervening fragment, consistent with `main.grl:51–58`. A health response during pending requests rules out serial handling.
- Ownership: deferred stream close (`:61`), move capture (`:105`), scope join before listener close (`:103–108`). Omitting stream cleanup or final listener close independently produced `E6202: linear value must be consumed`, `no_close.grl:67:13` and `no_listener.grl:109:1`, exit 1. See `docs/reference.md:888–899,1440–1453`, `B/concurrency.md:440–443,462–486` and `B/cleanup-and-boundaries.md:261–284`.

#### HTTP memory and descriptor adjudication

`verify/http_server/pilot.vg` records Valgrind's inability to start on the stripped host loader (glibc 2.44+r78, mandatory `memcmp` redirection; matching build ID unavailable from the configured debug service). This is not a Grail diagnostic. Native traffic, timing and live FD tests ran on that host installation. For **Memcheck only**, `vgsetup.sh` with `TMPDIR=$R/tmp/vg-symbols` fetched Arch's matched `glibc` and `glibc-debug` 2.44+r95+ga19add984c22-1 packages into trial scratch. GnuPG verified both signatures against the system Arch public keyring before extraction. No packages installed, no system configuration changed. `symbol-pair.log` records hashes and equal binary/debug build IDs for the loader and libc. The same submitted binaries were passed to this loader, not recompiled for a different compiler. The first dynamic launch used the host's default debuginfod lookup (a zero-byte negative cache entry was visible there); subsequent symbol work used explicit `DEBUGINFOD_CACHE_PATH` and `XDG_CACHE_HOME` under trial temp. All Grail cache paths were isolated throughout.

`test.py:222–254,329–338` and `verify/confirm.sh` retain **unsuppressed** Memcheck with `--vgdb=no --leak-check=full --show-leak-kinds=all --errors-for-leak-kinds=definite,indirect,possible --track-fds=yes --trace-syscalls=yes`. The initial `--error-exitcode=91` run (`pairtest.vg`) flagged five contexts. These were investigated, not silently waived. Confirmation kept the same checks, inspected the full summary against a control instead of translating every context to exit 91, and required clean program exit. Each memory run also tested all routes with 12 pending clients and 6 post-`bye` completions.

| Workload / `.vg` | Inherited + other FDs at exit | Definite / indirect lost | Possible loss | Raw contexts |
|---|---|---|---|---:|
| Socket-free `control.grl` / `control` (one nonwaiting task) | 3 + 0 | 0 / 0 B | 7,200 B · 25 blocks | 2 |
| Socket-free `timer.grl` / `timer` (one sleeping task) | 3 + 2 | 0 / 0 B | 7,488 B · 26 blocks | 5 |
| HTTP dev / `memorymain` | 3 + 2 | 0 / 0 B | 7,488 B · 26 blocks | 5 |
| HTTP release / `memorymain_opt` | 3 + 2 | 0 / 0 B | 7,488 B · 26 blocks | 5 |

The only open extras match `sys_io_uring_setup` and `sys_eventfd2` return values exactly (timer: 3/4, servers: 5/6), **not sockets**. Three possible-loss records match the timer control, with `calloc`/`allocate_dtv`/`pthread_create` scheduler stacks and 288 bytes per worker-related block. The other two contexts are the reactor FDs. Stack-switch warnings are visible for Grail tasks. No additional contexts, invalid accesses, definite or indirect loss, runtime leak report, or remaining client/listener descriptors. Live native FD samples before/after each burst showed two anonymous inodes plus **one** socket, the listener. `B/concurrency.md:581–584,751–755` distinguishes worker execution from joined user tasks; `B/cleanup-and-boundaries.md:186–189` describes live Grail allocations, not zero retained OS resources at process termination. The socket-free comparison, stable counts and direct descriptor identity support process-lifetime runtime state, not per-request leakage. This is **not** a claim of zero raw Valgrind reports.

### Generic B-tree — PASS

- `main.grl:4–32,35–87,89–123`: order 4 / minimum degree 2; generic `Entry`, recursive vector-backed `Node` and `BTree<K: order::Ord, V>`. Actual `new`, borrowed `len` and optional borrowed `get`, mutating `insert` returning the old owned value, and `in_order` visitor. Overflow promotes the lower median, leaving one and two entries; the child counts split two and three. Direct `<`/`==` and the reverse comparison implement order equivalence; no forbidden manual operator dispatch.
- `:125–152` uses `(i * 37 + 13) % 50` for the required 50 keys, overwrites 0/10/20/30/40 with old-value assertions, checks all lookups, order and length. `:154–186` inserts the ten distinct names out of order, checks all values, misses and sorted visits. Checked interpreter and both native modes returned exactly `OK u64=50 str=10 sorted=true\n` and no stderr.
- `verify/generic_btree/test.py:111–177`, `structural.grl`: singleton, 50 and three 8,192-key workloads (ascending, descending and jump 5791 from 107). Recursive audits enforce 1–3 entries, child arity, inherited key bounds, equal leaf depth and total count; replace **every** key and check value, length, misses and traversal. Heights were **1, 4, 12, 8, 9** respectively in both modes. A Python-sorted, shuffled 523-string oracle, empty and Unicode strings, high unsigned keys, distinct NaNs and signed zero also passed. Empty traversal invokes no visitor. Checked interpreter on the submission and Memcheck on both native submissions and both structural stress builds passed; no errors, only inherited FDs.
- `live.grl:128–130` keeps the borrowed value alive across replacement. Check exits 1 with `E0008: borrow conflicts with active access`. The primary mark spans the enclosing `assert`, but the diagnostic names both the loan and its later use, shows the only mutation on the intervening line and gives a valid remedy. No additional misleading guidance identified.

### Zero-allocation codec — PASS

- `main.grl:1–18,26–83` has the exact discriminants, payloads, errors, borrowed signatures and checked `Kind::from_u8`. `:85–118` round-trips the three variants through a typed `[64]u8` stack array and explicitly checks empty, kind 99, two-byte Data and tiny output. `:120–123`: exact `OK roundtrip=3 errors=4\n`, empty stderr, exit 0 in dev, release and checked interpreter.
- `verify/zero_alloc_codec/test.py:11–74,117–158`, `vectors.grl`: Python `bytes([kind])` plus `struct.pack` formats `>I`, `>IHB`, `>I?` produced **32** independent vectors, including zero/high-bit/maxima and both booleans. Checked exact-fit and oversized subviews with guard bytes, **200** truncated prefixes, **200** insufficient output capacities with no partial writes, **253 × 64 = 16,192** bad-kind/length pairs with exact payload, plus trailing input and nonzero flags. All passed in dev and release.
- `check --no-cache --deny-warnings --strict-refinements --report effects` reports `alloc 0 panic 0` for both codec functions and `alloc 0 panic 1` for the two asserting helpers; all four promise `no_alloc`. See `check_main.out` and `check_vectors.out`. Checked helpers `compare` and `exercise` also have `alloc 0`. Negative `wrongalloc.grl:86:21` substitutes a heap vector, exits 1 with E6221 identifying the allocation and suggesting a fixed array. `unproved.grl:1` calls `load_u32_be(1)` without a sufficient length guarantee: strict check exits 1, printing the required predicate. With only four bytes, default and release intentionally terminate with SIGABRT (`-6` in Python) and `refinement violated`, as `docs/reference.md:190–203` specifies. No submitted-code abort.
- `submitted{False,True}.vg` and `stress{False,True}.vg`: 0 Memcheck errors, 0 tracked allocs, only inherited FDs. Grail's own allocator is not generally counted by Valgrind's malloc intercepts, so this alone is insufficient. Syscall tracing matched the empty control (`base.vg`): exactly **4,096** and **65,536** byte mappings, no `brk`. The positive vector control (`allocated.vg`) still showed zero intercepted allocations but added mappings of **2,097,152**, **135,168** and **266,240** bytes. Combined with strict effects and the rejected vector substitution this supports the no-allocation conclusion.

### C checksum CLI — PASS

- `main.grl:4–15,17–31` declares `$c struct MiniStats` and all three archive bindings, reads `env::arg_bytes(1)` and `fs::read`, borrows live storage for `mini_stats`, checks status before reading fields, then calls `mini_fnv1a64`. It uses the CRC from the returned record; the brief does not require recalculating it.
- `verify/clib_cli/test.py:64–112`: `cc -Wall -Werror -std=c11 -O2` on `layout.c` with the staged archive verified NULL output → −1 in C, success and empty-input conventions. `sizeof`/alignment and offsets output **`24 8 0 8 16 20 21 22`**, matching Grail `@assert` checks on `size_of`, `align_of` and all six `offset_of` values. `fill.c` verifies a nonzero-offset byte slice, length, zeroed out-slot and every returned field using distinguishable values. `abi.grl` additionally calls all three real archive functions. Both modes printed `abi ok`. Omitting `unsafe` at `no_unsafe.grl:27` gives E0020, and a pre-call field read at `early.grl:23` gives E0006 and initializer guidance, both exit 1. See `docs/ffi.md:49–50,225–232,377–385,472–478,501–512,614` and `docs/reference.md:1295`.
- `test.py:56–61,113–192`: independent `binascii.crc32`, explicit 64-bit FNV-1a, byte counts/sum/min/max and exact one-line stdout, exit 0 and empty stderr. **23 successes per mode** include empty, `123456789`, all 256 byte values, seeded data bracketing 64 / 4096 / 65536, 1,048,583 bytes, embedded zeros, byte-distinct non-UTF-8 names, Unicode, newline, leading dash, absolute first argument plus ignored second argument, and 16,843,010 bytes of `ff` with sum 4,294,967,550. Example:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

- **Eight errors per mode**: absent argument, empty name, missing file, directory, non-directory component, permission denied and two distinct missing invalid-UTF-8 paths. All exited 1 normally with no stdout and one clear `error:` line on stderr, including `error: usage: clib_cli FILE` and `error: cannot read file: missing: not found`. Valgrind covered both ABI tests, five file successes per mode and every error exit; 0 memory errors and only inherited FDs.

## 5. Handoff adjudications

The four complete handoffs follow in the appendix. The IDs below are the original numbered observations, not extra counts. **All 27 have primary classification `none`.** `verify/recheck.py` reads only allowlisted Grail documentation, rechecks initial private sources on copies, repeats formatting and relevant shell failures, and compares final bytes. See `audit/replay.log`, `verify/friction/evidence.md` (numbered public excerpts), `verify/friction/<task>/` and the test receipts in §4. From `R`, `python3 verify/recheck.py` with §2's exports reproduces the recheck. The four first-source checks and final warning-denied uncached checks returned 0. Non-Grail tool mistakes were separated from compiler diagnostics.

| HTTP | Location and references | Independent result / why not counted |
|---|---|---|
| H1 | `:1–4,99–108`; reference 888–894,1440–1453; standard-library 77–118 | `socket` is explicitly public. Ephemeral bind and acceptance worked without an internal API. |
| H2 | `:102`; host-io 26; reference 107 | Immediate pipe read before traffic confirms unbuffered output. |
| H3 | `:33–36,103–108`; concurrency 440–486; standard-library 114–132 | Post-ack refusal and ongoing responses confirm listener-only shutdown and scope drain. |
| H4 | `:60–61,105`; reference 888–899; concurrency 473–481,524–530 | Move + shared borrow accepted. Both missing-close variants rejected, exits and descriptor checks clean for sockets. |
| H5 | `:17–31,41–48,76–81`; reference 208–236,1005–1012; bytes-and-text 135–151 | Raw slice parsing preserves tested suffix bytes; no unnecessary text conversion or undocumented borrowing. |
| H6 | `:51–58,69,88`; standard-library 124–131,245–264; concurrency 520–522 | Measured total deadline despite a later fragment. Extracting a helper was a refactor, not a required workaround. |
| H7 | `:14`; reference 1445–1450; standard-library 105–113 | Concrete `Error!bool` is documented separately from generic write. Reset and early EOF left the service responsive. No claim about an unobserved return value. |
| H8 | Journal 8, `audit/http_server/08.sh` | Python parsing reproduced the regex escape warning; search itself ran. No Grail invocation caused it. |
| H9 | `first.grl`, final `:51–97`; style 25 | First check and unchanged initial formatting reproduced. Final refactored file passes all gates. |

| B-tree | Location and references | Independent result / why not counted |
|---|---|---|
| T1 | `:24–32`; generics 241–248; reference 682–685 | Ord supplies equality; natural borrowed comparisons and total-order ties for signed zero and NaNs tested. |
| T2 | `:13–20,48–72`; records-and-vectors 44–56,60–75; reference 176–186 | Recursive vector indirection, contextual empty vector and ownership-transferring splits survived all structural audits. |
| T3 | `:35–44,75–86,103–105,120–122`; ownership 233–245; closures 178–232; style 321–324 | Receiver-elided output and borrowed recursive visitor work. Conflict control E0008 enforces the returned borrow. PM-1 is a different short-body diagnostic. |
| T4 | `:154–175`; bytes-and-text 29–39 | Owned string insertion, borrowed lookup and literal miss all checked, including the independent string corpus. |
| T5 | `:154–165`; reference 1785; cheatsheet 168 | First-source `fmt` expanded the long vector. `fmt --check` then exited 0; expected layout. |
| T6 | `:23,46–47`; journal 32/34 | Python escape warning and malformed multiline `sed` reproduced on a copy: exit 1, `no previous regular expression`, unchanged bytes. Correct substitutions restored the exact submitted hash. |

| Codec | Location and references | Independent result / why not counted |
|---|---|---|
| Z1 | `:20–24,52,80`; brief items 1–3 | Packet fields, big-endian order and four required errors hold. Application framing choices below are not missing Grail documentation. |
| Z2 | `:26–83`; reference 190–203; bytes-and-text 247–260 | Early guards satisfy strict proofs. The separate failing boundary probe demonstrated documented rejection/trapping. |
| Z3 | `:27–54,63,85–117`; cheatsheet 148–149; reference 545–555,1003–1024,1164 | Typed fixed array, borrowed matching and divergent typed error arms all pass. Heap-vector mutation elicited actionable E6221. |
| Z4 | `check_main.out`; reference 1119–1136 | Inferred dependency labels and reason code 4 are distinct from `alloc`. All four claims verified; no inference failure. |
| Z5 | Journal 8, `audit/zero_alloc_codec/08.sh` | Python reproduced the dollar-sign escape warning; not emitted by Grail. |
| Z6 | Journal 24/27 | `completed` was rejected by the orchestration goal enum; `complete` succeeded. Confirmed from the API contract and actual response, not by altering a finished tester. No Grail expression to reproduce. |

| CLI | Location and references | Independent result / why not counted |
|---|---|---|
| C1 | `:13–15,23,27`; ffi 49–50,71–86,225–232 | Verified view → pointer + length including nonzero slice offset; three archive symbols exercised. |
| C2 | `:21–26`; ffi 472–478,501–512 | Initially zeroed, C-written out-slot verified; premature Grail read correctly rejected. |
| C3 | `:17–19`; host-io 20–37,59–73,119–138 | Raw bytes preserved, typed failure context works; all success and error paths tested. |
| C4 | `:29–31`; style 25; cheatsheet 168 | First-source formatter wrapped the call but left the f-string intact. The literal exception is explicit. |
| C5 | reference 1781; `verify/friction/clib_cli/{inline,space,anchored}.txt` | Inline pattern missed; space-prefixed search found unrelated `bindgen`/Go examples, not the build row. Corrected boundary search found the documented `-o OUT`; all explicit output builds worked. |
| C6 | Journal 28/30 | Python reproduced the hyphen escape warning; raw command text preserved the regex boundary. No Grail diagnostic. |

### Submission-only observations (non-Grail)

- HTTP `main.grl:6–8,17–48,60–95` bounds request headers at 64 KiB, uses three-second read/write limits, echoes raw path bytes before the query, and drains declared Content-Length bodies. It is not a general HTTP implementation: it does not implement chunked request decoding, `Expect: 100-continue` handling or general malformed-request responses. These are scope boundaries, not claims of complete HTTP conformance. The brief names the routes, response framing, concurrency, drain and linear handles, not those optional extensions. No counted Grail cause or observed breach of those named requirements.
- Codec `main.grl:20–24,58–83` treats `Data.len` as the declared field rather than a following payload, accepts bytes beyond a complete packet, writes 0/1 and reads nonzero as true. The brief defines neither additional payload framing nor extra error variants. The independent suite characterizes, but does not impose, those choices as language requirements.
- No separate submission-only concern for the B-tree or CLI. These assessments concern the supplied briefs; they are not production-readiness or universal safety certifications.

### Coordinator and tooling observations (non-Grail)

Large launch-record transfers failed before execution and were sent in smaller pieces. No tester was restarted. Host setup and symbol retrieval are described above. Python command escaping, a missing `hostname` utility (`uname -n` succeeded), and the CLI logger's inability to encode surrogate filenames were harness issues, not Grail results. The codec pilot used an inferred vector inside an allocation-free test, expected the wrong trap phrase and assumed a filename-based module prefix. The diagnostic correctly advised a fixed array; the actual text was `refinement violated`, and the standalone program was reported under `main::`. The CLI search replay initially assumed the second regex returned no lines at all rather than no *relevant* lines. Corrected harnesses and original pilot logs were retained. No submission was changed to obtain a pass. The final nine Python coordinator scripts passed Pyright; both C probes passed `clangd --check`. PM-1 is the one exception to otherwise successful diagnostic adjudication.

## 6. Verbatim tester handoffs

The four sections below reproduce the complete `final_text` from the inspected sessions, unedited. The headings and boundary comments identifying each handoff are editorial, outside the message. Hashes refer to the exact UTF-8 bytes between boundaries, excluding editorial separators. Tester assessments are not the coordinator's verdict.

```text
46267e5c15f5f60ffeaa8b9f5a4de7c10073ab4b9c967ca61b7acb82382ccd7e  audit/clib_cli/handoff.md
17890f93439b96762baa6a6c77636743f919f2546ccd5d46a2458e85d5b78885  audit/generic_btree/handoff.md
e4d9f1b1a6e3cd6af62cc424cd293f86f028b3901b621d51f29b2a8474cf32dd  audit/http_server/handoff.md
4ec5d5f177a8963032b5f000d7c7c10f81f676c5a6512f4c5efe1391c8fdb7e7  audit/zero_alloc_codec/handoff.md
```

---

# Tester handoff: `http_server` · `01a2c314-b408-7791-a540-a60d81abae41`

<!-- BEGIN 01a2c314-b408-7791-a540-a60d81abae41 -->
## Delivery: complete

Implemented and verified the standalone server at:

`/home/shulgin/grail/.work/p9-astra-t48/work/http_server/main.grl`

The work directory contains **only `main.grl`**, 109 lines, 3,532 bytes. All test scripts, binaries, intermediate copies, and compiler cache files are in the assigned private temporary directory. No commits were made.

### Requirements

| Requirement | Result |
|---|---|
| Bind `127.0.0.1:0` and announce the assigned port | PASS |
| Immediately readable `LISTEN <port>` on stdout | PASS |
| Concurrent connection handling | PASS |
| `GET /health` → `200 OK`, `ok` | PASS |
| `GET /echo/<msg>` → `200 OK`, exact message bytes | PASS |
| `POST /shutdown` → `200 OK`, `bye` | PASS |
| Other routes → `404 Not Found`, `not found` | PASS |
| Correct HTTP/1.1 framing, Content-Length and Connection: close | PASS |
| Refuse new connections during shutdown | PASS |
| Finish existing requests before exiting | PASS |
| Clean exit with status 0 | PASS |
| Formatting and warning-free compiler checks | PASS |

## Final verification

All commands below ran through `borg.exec(...,host="archlinux")` with the supplied environment prefix and working directory.

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/server"
(cd "$TMPDIR" && python3 -I -S check.py ./server test burst idle)
ls -la
nl -ba main.grl
```

**Exit status: 0.**

Final compiler output:

```text
ok
```

```text
     Linking /home/shulgin/grail/.work/p9-astra-t48/tmp/http_server/server
    Finished /home/shulgin/grail/.work/p9-astra-t48/tmp/http_server/server in 1.61s (1 compiled)
```

`fmt --check` was silent and successful. There were no Grail warnings or errors.

Final loopback test output:

```text
LISTEN 44413
routes and exact framing passed
fragmentation and body drain passed
early close and peer reset passed
32 concurrent; 16 completed after bye; listener refused new connection
exit 0; stdout/stderr clean
LISTEN 46273
1000 echo responses + split shutdown body passed
exit 0; stdout/stderr clean
LISTEN 35733
idle + two partial requests timed out at 3.002s
exit 0; stdout/stderr clean
```

The private test harness remains at `$TMPDIR/check.py` for reproduction.

### Test coverage

The tests use real IPv4 TCP connections exclusively to the server's own loopback address. They compare complete response bytes against expected responses and require EOF.

They cover:

- Startup announcement through a pipe, before sending any request.
- All required routes, wrong methods, near-matching paths and unrelated headers.
- Empty echo messages, UTF-8 bytes, percent-encoded text, nested paths and a 50,000-byte echo.
- Request headers fragmented across multiple TCP writes, including fragmentation inside the terminating CRLF sequence.
- A fragmented 80,000-byte request body with mixed-case `Content-Length`.
- Peer disconnects and resets.
- Thirty-two simultaneous partially submitted requests, including sixteen completed **after** receiving the shutdown response.
- Refusal of new TCP connections while those sixteen handlers were still draining.
- One thousand additional echo requests in batches of forty.
- Shutdown with a fragmented request body.
- Idle and incomplete requests during shutdown.
- Exit status, unexpected stdout, and stderr.

Every executed test run passed.

## Implementation notes

- **`main.grl:10–15`** — Builds responses using byte-counted content lengths and writes them with a finite timeout.
- **`main.grl:17–39`** — Routes requests using borrowed byte slices. The shutdown handler stops the listener before acknowledging shutdown.
- **`main.grl:41–58`** — Parses declared content lengths and calculates the remaining request deadline.
- **`main.grl:60–97`** — Owns each accepted stream, immediately registers `defer stream.close().ignore()`, accumulates fragmented headers and drains declared request bodies.
- **`main.grl:99–109`** — Binds the listener, announces its port, transfers each stream into a separate scoped task, waits for all handlers to finish and consumes the listener with `close()`.

The server deliberately uses `listener.shutdown()` rather than cancelling the whole task scope. Cancelling the scope would also interrupt the handlers that must be allowed to finish.

## Complete friction and newcomer log

**Summary:** No Grail compiler errors, compiler warnings, runtime failures, failed tests, or confirmed documentation defects occurred. The initial implementation passed the compiler check on its first attempt. There was one incidental Python orchestration warning, documented below. The remaining entries are genuine newcomer questions or noteworthy discoveries, not manufactured defects.

### 1. Choosing the networking API

**Category: none**

The public materials mention `net`, `socket` and `authority::Net`. I needed to determine which API supported explicit loopback binding, ephemeral ports, timeouts and graceful shutdown.

Reproduction:

```sh
rg -n -i 'listen|tcp|http|task_scope' "$H/docs/reference.md"
rg -in -l 'listen|tcp|http server|task_scope' "$B"/*.md
sed -n '1358,1485p' "$H/docs/reference.md"
sed -n '77,187p' "$B/standard-library.md"
```

Relevant documentation:

- `reference.md:888–894`, `1434–1453`
- `standard-library.md:77–118`, `139–186`

Resolution: The documented `socket` API provides exactly the necessary operations. Used `ip::Ip::parse`, `socket::bind`, `listener.port()`, `listener.accept(0)`, and `listener.shutdown()`.

Relevant source: `main.grl:1–4, 33–36, 99–108`.

Compiler output: no diagnostic. No workaround was necessary.

### 2. Whether stdout requires an explicit flush

**Category: none**

The task explicitly requires flushed output. I initially needed to establish whether `println` was buffered or required a separate flushing operation.

Reproduction:

```sh
rg -n -i 'stdout|flush|println' \
    "$B/host-io.md" "$B/standard-library.md"
```

Relevant documentation:

- `host-io.md:26`: "`print` and `println` write directly to stdout (unbuffered)."
- `standard-library.md:435`: unbuffered `write(2)` semantics.

Resolution: `main.grl:102` uses:

```grl
println(f"LISTEN {listener.port()}");
```

No explicit flush is needed. The test harness verified that this line becomes readable through a subprocess pipe before any request is sent.

Compiler output: no diagnostic.

### 3. How to stop accepting without cancelling existing handlers

**Category: none**

The concurrency documentation presents both individual task cancellation and direct listener shutdown. The distinction matters because a scope-wide cancellation would invalidate the desired graceful-drain behavior.

Reproduction:

```sh
sed -n '1416,1453p' "$H/docs/reference.md"
sed -n '440,488p;518,526p' "$B/concurrency.md"
sed -n '104,137p' "$B/standard-library.md"
```

Relevant documentation:

- `concurrency.md:440–443`: dropping a task handle does not wait; scope exit does.
- `concurrency.md:462–486`: direct listener shutdown and the `serve_direct` example.
- `standard-library.md:114–118, 128–132`: shutdown wakes pending accepts, refuses new connections and does not consume the listener.

The particularly useful discovery was that the public book already demonstrates the exact structured-ownership pattern needed here.

Resolution: The shutdown handler calls:

```grl
listener.shutdown().ignore();
```

The accept loop terminates when `accept(0)` returns an error. The enclosing scope drains all outstanding handlers before `listener.close()?`.

Relevant source: `main.grl:33–36, 103–108`.

Runtime confirmation:

```text
32 concurrent; 16 completed after bye; listener refused new connection
exit 0; stdout/stderr clean
```

Compiler output: no diagnostic.

### 4. Linear stream ownership across task boundaries

**Category: none**

I needed to establish whether the stream could be moved directly into a task while retaining shared access to the listener, and whether deferred cleanup covered propagated read errors.

Reproduction:

```sh
sed -n '885,919p;1360,1406p' "$H/docs/reference.md"
sed -n '473,486p;520,530p' "$B/concurrency.md"
sed -n '162,186p' "$B/standard-library.md"
```

Relevant documentation:

- `reference.md:888–899`: linear OS handles and fallible close semantics.
- `concurrency.md:473–481, 524–530`: explicit task capture lists and shared outer-scope borrows.
- `standard-library.md:169–186`: mutable stream and deferred close.

Resolution:

```grl
handlers.spawn([move stream, &listener] || handle(stream, &listener).ignore());
```

Each handler immediately registers cleanup:

```grl
defer stream.close().ignore();
```

Relevant source: `main.grl:60–61, 103–108`.

The initial implementation was accepted directly. No lifetime workaround, unsafe code, FFI, or descriptor manipulation was necessary.

Compiler output: no diagnostic.

### 5. Byte slices versus UTF-8 text during HTTP parsing

**Category: none**

I needed to determine which string-like operations worked directly on borrowed bytes, especially `split_once`, `strip_prefix`, `find`, `lines`, case conversion and integer parsing. Converting the entire request to UTF-8 text would have been unnecessary and potentially lossy.

Reproduction:

```sh
sed -n '208,236p' "$H/docs/reference.md"
sed -n '25,49p;135,151p' "$B/bytes-and-text.md"
sed -n '1004,1018p' "$H/docs/reference.md"
```

Relevant documentation:

- `reference.md:208–236`: string and byte-slice borrowing and methods.
- `bytes-and-text.md:138–151`: byte-receiver method behavior.
- `reference.md:1005–1012`: propagation and divergent coalescing fallbacks.

Resolution: Request parsing and echoing operate directly on `&[u8]`. Only the response header is formatted as text; its bytes are appended to the response buffer with the raw body.

Relevant source: `main.grl:10–15, 17–31, 41–48, 76–81`.

The compiler accepted tuple destructuring and early-return coalescing directly:

```grl
(method, rest) := line.split_once(b" ") ?? return;
```

Compiler output: no diagnostic. UTF-8 and large-byte-count echo tests passed.

### 6. Per-call timeout versus total request deadline

**Category: none**

The socket API uses relative per-call timeouts. Giving every read a fresh three seconds would allow a client that sends occasional fragments to extend shutdown repeatedly. The book explicitly advises bounding handler reads.

Reproduction:

```sh
sed -n '121,137p;245,264p' "$B/standard-library.md"
sed -n '520,522p' "$B/concurrency.md"
sed -n '1434,1453p;1475,1479p' "$H/docs/reference.md"
```

Relevant documentation:

- `standard-library.md:124–131`: zero means an indefinite wait.
- `standard-library.md:245–264`: monotonic clock and elapsed milliseconds.
- `concurrency.md:520–522`: idle clients can delay shutdown indefinitely.

Resolution: The initial passing implementation tracked elapsed time separately in its two read loops. I subsequently simplified it to a shared `remaining` helper, preserving the total request deadline.

Relevant source: `main.grl:51–58, 69, 88`.

Reproduction of the behavior:

```sh
(cd "$TMPDIR" && python3 -I -S check.py ./server idle)
```

Observed final result:

```text
idle + two partial requests timed out at 3.002s
exit 0; stdout/stderr clean
```

Compiler output: no diagnostic. This was an intentional robustness improvement, not a response to a failed test.

### 7. Socket write result and disconnected peers

**Category: none**

The concrete socket write operation returns `io::Error!bool`, unlike the generic `io::Write` operation returning `Error!()`. A disconnected peer can therefore produce an ordinary `Ok(false)`, not necessarily an error variant.

Reproduction:

```sh
sed -n '1434,1453p' "$H/docs/reference.md"
sed -n '103,118p;182,186p' "$B/standard-library.md"
```

Relevant documentation:

- `reference.md:1445–1450`
- `standard-library.md:105–113, 184–185`

Resolution: `main.grl:14` explicitly discards the terminal write outcome because nothing remains to send or recover on that connection. Deferred stream cleanup still runs. Read failures similarly terminate only the associated task.

Runtime confirmation:

```text
early close and peer reset passed
```

Compiler output: no diagnostic.

### 8. Incidental Python string-escape warning in the orchestration wrapper

**Category: none — my mistake, not Grail**

While submitting a documentation search through the orchestration runtime, I used a regular Python triple-quoted string containing regex backslashes rather than a raw string.

The triggering command fragment was submitted in this form, with `r` being the remote-command wrapper applying the required environment prefix:

```python
r('''rg -n 'starts_with|ends_with|split_once|strip_prefix|find\(|\.split\(|byte slice|trim\(|parse_u64|eq_ignore|ascii_|\.bytes\(|\]u8\.filled|fn main\(' "$H/docs/reference.md"''')
```

Exact orchestration warning:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote documentation search itself succeeded with exit status 0.

Resolution: Subsequent command submissions used raw Python string literals, `r'''...'''`, where appropriate.

Relevant Grail source: none.  
Relevant Grail documentation: none; this was purely the orchestration wrapper's Python syntax.  
Grail compiler output: none.

### 9. Formatting and compilation history

**Category: none**

There were no unsuccessful compiler iterations.

The initial source, preserved privately as `$TMPDIR/first.grl`, passed:

```sh
"$C" check main.grl --deny-warnings
```

Exact initial check output:

```text
ok
```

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
    Finished check in 1.12s (9 cached, 9 checked)
```

The first formatting pass made no changes, confirmed by comparing the private initial copy with the formatted source.

After simplifying the read loop and extracting `remaining`, I ran:

```sh
"$C" fmt main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
```

Output:

```text
formatted main.grl
ok
```

```text
    Checking [18/18] main
    Finished check in 0.16s (17 cached, 1 checked)
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t48/tmp/http_server/server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t48/tmp/http_server/server in 0.13s (17 cached, 1 compiled)
```

Relevant documentation: `style.md`, Principles and control-flow/error-handling guidance, especially the recommendations concerning formatter use, early returns, and explicit error discards.

No workaround was required.

## Boundaries and remaining limitations

This is a focused implementation of the requested server, not a general-purpose HTTP stack.

- Header storage is bounded at 64 KiB.
- Request reads have a three-second total deadline. Writes have a three-second timeout.
- Echo returns the raw path suffix without percent decoding; query strings are excluded.
- Declared `Content-Length` bodies are drained. Chunked request-body decoding and `Expect: 100-continue` handling are not implemented.
- Malformed or incomplete requests can be closed without a response.
- Validation was through the supplied Grail compiler and real loopback clients, not an external grader or separate leak-analysis tool. Linear ownership was compiler-checked, and all executed server processes exited without leak reports, aborts, or unexpected stderr.

**Final assessment:** The requested behavior is implemented, formatted, warning-free, and verified. I found no confirmed Grail bug, language limitation blocking this task, misleading compiler diagnostic, or missing public documentation necessary to complete it.
<!-- END 01a2c314-b408-7791-a540-a60d81abae41 -->

---

# Tester handoff: `generic_btree` · `01a2c314-b417-7069-a589-13130c76fcaf`

<!-- BEGIN 01a2c314-b417-7069-a589-13130c76fcaf -->
## Handoff: complete and verified

**Delivered:** `/home/shulgin/grail/.work/p9-astra-t48/work/generic_btree/main.grl`

The workspace contains only the formatted Grail source (187 lines, 5,337 bytes). All incidental tests, executables and compiler caches are in the assigned private temporary directory. No commits were made.

The final executable exited **0**, with exactly 29 bytes on stdout, including the terminating newline, and zero bytes on stderr.

```text
OK u64=50 str=10 sorted=true
```

## Implementation

Implemented an actual order-4, minimum-degree-2 B-tree, not a wrapper around a library map.

| Requirement | Implementation | Result |
|---|---|---|
| Generic storage | `Entry<K, V>` and recursive `Node<K: order::Ord, V>` with owned vectors, lines 8–16 | Pass |
| Natural comparisons | `entry.key < key`, `entry.key == key` and `key < entry.key`, lines 24–32 | Pass |
| Balanced insertion | Bottom-up overflow splitting and median promotion, lines 46–72 and 107–118 | Pass |
| `new()` and `len()` | Lines 95–101 | Pass |
| `get(&self, key: &K) -> (&V)?` | Lines 35–44 and 103–105 | Pass |
| Overwrite with owned previous value | `mem::replace`, line 62 | Pass |
| In-order traversal | Borrowed `FnMut(&K, &V)` visitor, lines 75–86 and 120–122 | Pass |
| Required numeric-key workload | Lines 125–152 | Pass |
| Required string-key workload | Lines 154–185 | Pass |
| Exact output | Line 186 | Pass |

New insertions repair overflows as recursion unwinds. When the root overflows, the tree grows by one level. Replacements return the previous value without increasing `len()`.

The numeric traversal checks that every visited key equals its consecutive expected rank from 0 through 49, which verifies both strict ordering and completeness. The string traversal checks exact expected keys, associated values and adjacent ordering.

Neither keys nor values require `Copy` or `Clone` bounds in the tree implementation.

## Final commands and results

All shell commands below were submitted through `borg.exec(..., host="archlinux")` with the supplied environment prefix and initial `cd "$W"`.

```sh
set -e
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/main"
"$TMPDIR/main" > "$TMPDIR/stdout" 2> "$TMPDIR/stderr"
printf 'OK u64=50 str=10 sorted=true\n' > "$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
cat "$TMPDIR/stdout"
wc -c "$TMPDIR/stdout" "$TMPDIR/stderr"
ls -la "$W"
```

| Command | Result |
|---|---|
| `fmt` | Exit 0 |
| `fmt --check` | Exit 0, no differences |
| `check --deny-warnings --no-cache` | Exit 0, `ok` |
| `build --deny-warnings --no-cache` | Exit 0 |
| Executable | Exit 0 |
| Exact stdout comparison | Exit 0 |
| Empty stderr check | Exit 0 |

Final compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t48/tmp/generic_btree/main
    Finished /home/shulgin/grail/.work/p9-astra-t48/tmp/generic_btree/main in 0.73s (1 compiled)
```

Final output measurements:

```text
29 /home/shulgin/grail/.work/p9-astra-t48/tmp/generic_btree/stdout
 0 /home/shulgin/grail/.work/p9-astra-t48/tmp/generic_btree/stderr
29 total
```

## Additional independent tests

I created two separate Grail test programs in `$TMPDIR`, using the actual tree implementation with a replacement test entry point. The only subsequent changes to the tree source were comments.

### Structural stress test

Reproduce with:

```sh
cd "$TMPDIR"
"$C" build stress.grl --deny-warnings -o "$TMPDIR/stress"
"$TMPDIR/stress"
```

This tested three insertion orders, each with 4,096 distinct keys, followed by replacement of every value:

- Ascending.
- Descending.
- A modular permutation with multiplier 1273.

The recursive audit checked:

- Every populated node has between one and three keys.
- Internal nodes have exactly one more child than entries.
- Keys satisfy their inherited subtree bounds.
- All children have equal subtree height.
- The total number of entries agrees with the maintained length.
- Present and absent lookups behave correctly.
- Every overwrite returns the correct old value.
- Complete traversal remains strictly ordered after replacements.
- Traversal of an empty tree invokes no visitor.

Exact program output:

```text
n=4096 step=1 height=11 passed
n=4096 step=4095 height=8 passed
n=4096 step=1273 height=8 passed
```

Exit 0.

### Additional generic specializations

Reproduce with:

```sh
cd "$TMPDIR"
"$C" build types.grl --deny-warnings -o "$TMPDIR/types"
"$TMPDIR/types"
```

The additional tests covered:

- `BTree<Tag, string>`, where `Tag` is a non-`Copy`, string-owning record with `$derive(Ord)`. Inserted and replaced 256 entries and verified complete lexicographic traversal.
- `BTree<f64, u64>`, including different NaN payloads, signed zero, ordinary numeric ordering, and replacements of order-equivalent keys.

Exact program output:

```text
owned records passed
float ties passed
```

Exit 0.

## Complete friction and newcomer log

**Summary:** I encountered no Grail compiler errors, compiler warnings, runtime failures, failed assertions, or undocumented language blockers. The first complete implementation passed both checking and native execution. I did encounter one genuine command-construction mistake during a later comment-only edit, documented below. I also record the non-obvious language details I needed to understand rather than reporting them as defects.

### 1. Generic comparison semantics — `none`

**Location:** `main.grl:24–32`.

My initial question was whether `order::Ord` alone would permit natural equality and ordering on borrowed generic keys, particularly through a field of an affine record.

The actual implementation uses:

```grl
if entry.key < key {
    continue;
}
return (i, entry.key == key || !(key < entry.key));
```

**Public references:**

- `$B/generics.md:241–248`, Operators.
- `$H/docs/reference.md:682–685`, generic operator operands.
- `$B/generics.md:17–19`, qualified bounds and module imports.

The public documentation explicitly explains that `order::Ord` extends `ops::Eq` and that comparison operators borrow their operands. It also explains the distinction between floating-point equality and total ordering.

**Verification:**

```sh
"$C" check main.grl --deny-warnings
```

Exact first checker output, separating the success message from progress output:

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
    Finished check in 0.56s (3 cached, 10 checked)
```

**Resolution:** No workaround or additional bound was necessary. The reverse-order comparison after `==` handles order-equivalent NaNs, as described in the book. This also passed the additional float test. No manual operator-interface invocation is present.

### 2. Recursive generic storage and splitting owned entries — `none`

**Locations:** `main.grl:13–20`, `48–55`, `59–72`.

I needed to establish whether recursive children required boxes and whether splitting a vector of generic owned records required cloning.

The decisive declarations and operations were:

```grl
children: []Node<K, V>,
```

```grl
left := &mut self.children[i];
entries := left.entries.split_off(DEGREE);
middle := left.entries.pop().expect("overflowing node has a median");
```

**Public references:**

- `$B/records-and-vectors.md:44–47`, recursive vector indirection.
- `$B/records-and-vectors.md:60–75`, vector mutation operations.
- `$H/docs/reference.md:176–186`, `insert`, `pop` and `split_off`.
- `$B/ownership.md:215–219`, replacing owned values.

**Verification:**

```sh
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/first"
"$TMPDIR/first"
```

The first checker output was the successful output recorded in item 1. The first executable output was:

```text
OK u64=50 str=10 sorted=true
```

No compiler error or warning.

**Resolution:** Recursive vectors already supply heap indirection, and `split_off` transfers ownership of the suffix. The compiler also accepted mutating the parent vector after the last use of the borrowed child. No boxes, manual allocation, unsafe operations or cloning were necessary.

One small positive surprise was that line 52 inferred the empty vector's type from the other branch:

```grl
children := if left.children.is_empty() { [] } else { left.children.split_off(DEGREE) };
```

The book explains that `[]` needs an expected vector type (`records-and-vectors.md:53–56`). This conditional supplied sufficient context without a separate annotation. It compiled on the first attempt.

### 3. Borrowed lookup return and recursive mutable visitor — `none`

**Locations:** `main.grl:35–44`, `75–86`, `103–105`, `120–122`.

Two details mattered:

- `get` has both a borrowed receiver and a borrowed lookup key, but the result must borrow the receiver.
- A traversal callback that mutates captured state must be passed repeatedly through recursion without moving it.

**Public references:**

- `$B/ownership.md:233–245`, output lifetime elision.
- `$B/methods.md`, receiver lifetime rules.
- `$B/closures.md:178–232`, mutable callbacks and recursive forwarding.
- `$H/docs/reference.md:756–760`, callback retention and borrowing.
- `$H/docs/style.md:322–324`, forwarding a borrowed callback.

The book gives particularly useful direct guidance for recursive visitors. I used:

```grl
fn walk(&self, visit: &mut FnMut(&K, &V))
```

and:

```grl
fn in_order(&self, mut visit: FnMut(&K, &V)) {
    self.root.walk(&mut visit);
}
```

The lookup signature needed no explicitly named lifetime:

```grl
fn get(&self, key: &K) -> (&V)?
```

**Verification:**

```sh
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/main"
"$TMPDIR/main"
```

Exact checker and program stdout:

```text
ok
OK u64=50 str=10 sorted=true
```

No diagnostics.

**Resolution:** The documented receiver lifetime rule and borrowed `FnMut` forwarding worked directly. Both visitors mutate captured counters, and the numeric visitor also performs a shared lookup against the tree being traversed. No lifetime workaround was needed.

### 4. Owned string keys versus string literals — `none`

**Locations:** `main.grl:154–175`.

I needed to distinguish a literal's `&str` type from the instantiated lookup parameter `&string`.

**Public references:**

- `$B/bytes-and-text.md:29–39`, owned string literals, conversions and generic `&K` lookup arguments.
- `$B/ownership.md:201–215`, comparisons through references.
- `$B/control-flow.md`, “Looping over a vector.”

The program inserts independent owned string keys while preserving the original vector for verification:

```grl
old := words.insert(names[i].clone(), i);
```

Both forms of lookup compiled:

```grl
words.get(name)
words.get("plum")
```

**Verification:**

```sh
"$C" check main.grl --deny-warnings
"$TMPDIR/main"
```

The checker succeeded without diagnostics; program stdout was exactly:

```text
OK u64=50 str=10 sorted=true
```

**Resolution:** The documented literal conversion worked. The clone is confined to the test's input preparation, not the generic container implementation.

### 5. Formatter expanded the string vector — `none`

**Location:** original line 154, final lines 154–165.

The first version had the ten-element string vector on one long line.

**Commands:**

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
diff -u "$TMPDIR/first.grl" main.grl
```

The formatter's exact output on its first application:

```text
formatted main.grl
```

The subsequent format check returned 0 with no output.

**Public references:**

- `$B/cheatsheet.md`, final formatting notes.
- `$H/docs/reference.md:1785`, formatter CLI and 100-column layout.

**Resolution:** The formatter expanded that literal to one element per line. At that stage it was the only source difference. This was expected formatting behavior, not a defect.

### 6. Failed comment-edit command — `none` (my mistake)

**Location:** intended comment changes at `main.grl:23,46–47`. No Grail program logic was involved.

During final review I attempted to clarify the lower-median split comment with a multiline `sed` command embedded in a non-raw orchestration string. I incorrectly escaped the replacement text and newline.

The resulting remote `sed` command was equivalent to:

```sh
sed -i '23c\    // Return the lower-bound index and whether the key is present.
46,47c\    // Promote the lower median of four entries. One entry stays on the left
    // and two move right, with two and three children respectively if internal.' main.grl
```

Exact orchestration warning:

```text
<borg-runtime>:2: SyntaxWarning: "\ " is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\ "? A raw string is also an option.
```

Exact remote command error:

```text
sed: -e expression #1, char 0: no previous regular expression
```

Exit 1. Because the command batch used `set -e`, no compiler command ran in that failed batch. There was therefore **no Grail compiler output** associated with this error.

**Public documentation reference:** Not applicable. This was a shell/string-escaping error, unrelated to Grail or its documentation.

**Resolution:** I confirmed the original comments were unchanged:

```sh
sed -n '23p;46,47p' main.grl
```

Then used a raw orchestration string containing three separate substitutions:

```sh
sed -i '23s|.*|    // Return the lower-bound index and whether the key is present.|
46s|.*|    // Promote the lower median of four entries. One entry stays on the left|
47s|.*|    // and two move right, with two and three children respectively if internal.|' main.grl
```

The corrected edit succeeded. I then repeated the complete formatting, uncached checking, uncached building, execution and byte-for-byte output verification reported above.

## Overall newcomer assessment

| Primary category | Findings |
|---|---:|
| `doc` | 0 |
| `limitation` | 0 |
| `bug` | 0 |
| `poor-message` | 0 |
| `none` | 6 logged observations, including one actual operator mistake |

The rendered chapters were unusually directly applicable to this assignment. In particular, the explanations of generic comparison operands, recursive node vectors, ownership-transferring vector splits, receiver lifetime elision and recursive `FnMut` forwarding removed the principal uncertainties before compilation.

I did not encounter a missing public API description that blocked implementation, and I did not need to consult implementation sources or use prohibited comparison workarounds. The first complete Grail source passed; the subsequent changes were formatting and comments only.

**Final status: all requested functionality implemented, formatted, warning-clean, independently stress-tested, and delivered in the assigned workspace.**
<!-- END 01a2c314-b417-7069-a589-13130c76fcaf -->

---

# Tester handoff: `zero_alloc_codec` · `01a2c314-b425-7d89-9edd-52648c6aca43`

<!-- BEGIN 01a2c314-b425-7d89-9edd-52648c6aca43 -->
## Handoff: complete

Delivered `/home/shulgin/grail/.work/p9-astra-t48/work/zero_alloc_codec/main.grl` on `archlinux`.

The work directory contains **only `main.grl`** (3,274 bytes, 123 lines). All incidental source copies, tests, executables, captured output and compiler caches are in the designated private temporary directory. No commits were made.

The program produces exactly:

```text
OK roundtrip=3 errors=4
```

Both native builds exited **0**, with empty stderr and byte-for-byte matching stdout.

## Implementation

| Location in `main.grl` | Implementation |
|---|---|
| Lines 1–18 | `Kind`, `Packet`, and `CodecErr` with the requested discriminants and payloads |
| Lines 20–24 | Wire-format documentation and packet sizes |
| Lines 26–56 | `$no_alloc fn encode` with capacity checks before any writes |
| Lines 58–83 | `$no_alloc fn decode` with checked `Kind::from_u8`, length checks, and big-endian reads |
| Lines 85–93 | `$no_alloc fn roundtrip` using a stack `[64]u8`, exact expected-byte comparison and structural packet equality |
| Lines 95–118 | `$no_alloc fn verify` exercising all three variants and all four requested error cases |
| Lines 120–123 | Entry point and exact success output |

The wire layout is:

| Variant | Bytes | Layout |
|---|---:|---|
| Ping | 5 | `01` + big-endian u32 |
| Data | 8 | `02` + big-endian u32 + big-endian u16 + u8 |
| Ack | 6 | `03` + big-endian u32 + boolean byte |

Ack encodes `false` as zero and `true` as one, and decodes nonzero as true. The task did not specify a separate invalid-boolean error. Decoding accepts trailing bytes after a complete packet.

## Final commands and results

All remote commands used the supplied environment prefix and `borg.exec(..., host="archlinux")`. The following commands assume that prefix, including `cd "$W"`, has been applied.

### Formatting and checking

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --strict-refinements --no-cache --report effects
```

All exited 0. Formatting reported `formatted main.grl`; the subsequent formatting check was silent. There were no Grail warnings or errors.

Exact final effects report:

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::encode -> &[u8]::store_u32_be (inferred, not declared) [3 callers]
  $no_alloc: main::encode -> &[u8]::store_u16_be (inferred, not declared) [3 callers]
  $no_alloc: main::decode -> &[u8]::load_u32_be (inferred, not declared) [3 callers]
  $no_alloc: main::decode -> &[u8]::load_u16_be (inferred, not declared) [3 callers]
published summaries: non-std modules (computed effects, format 31; 0 = absent, 1 = may happen; execution = hazard bitmask, nondeterministic = reason code)
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::Packet::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
```

Both codec functions have **`alloc 0 panic 0`**. Both verification helpers have `alloc 0`; their panic paths are intentional assertions and explicit failures when a test does not hold.

### Native builds and exact-output verification

```sh
set -e

"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"
"$C" build main.grl --release --strict-refinements --deny-warnings \
    -o "$TMPDIR/codec-release"

printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"

for exe in codec codec-release; do
    "$TMPDIR/$exe" > "$TMPDIR/$exe.out" 2> "$TMPDIR/$exe.err"
    cmp "$TMPDIR/expected" "$TMPDIR/$exe.out"
    test ! -s "$TMPDIR/$exe.err"
    printf '%s: ' "$exe"
    cat "$TMPDIR/$exe.out"
done
```

Result:

```text
codec: OK roundtrip=3 errors=4
codec-release: OK roundtrip=3 errors=4
```

Both comparisons and stderr checks passed.

### Checked interpreter

```sh
cp main.grl "$TMPDIR/main.grl"
cd "$TMPDIR"
"$C" run main.grl --check
```

Exit 0:

```text
OK roundtrip=3 errors=4
```

### Additional private boundary tests

I created `$TMPDIR/edges.grl` by taking the delivered source up to, but excluding, `fn main()` and appending an independent test entry point and additional `$no_alloc` test functions.

```sh
cd "$TMPDIR"
"$C" build edges.grl --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
"$C" build edges.grl --release --deny-warnings -o "$TMPDIR/edges-release"
"$TMPDIR/edges-release"
```

Both exited 0 and printed:

```text
OK edges
```

These tests covered:

- All 253 undeclared kind bytes, at every input length from 1 through 8, checking the precise `BadKind` payload.
- Every truncated prefix of six valid boundary-case packets.
- Every insufficient output capacity for those packets, including zero, with checks that failure left the entire destination unchanged.
- Exact-fit output slices with surrounding sentinel bytes.
- Zero and maximum u32, u16 and u8 values.
- Both boolean values and decoding a noncanonical nonzero flag.
- Complete packets with trailing bytes.
- Independent expected wire bytes, not just mutual encode/decode agreement.

## Complete friction log

**No Grail compiler errors, warnings, runtime failures, formatter failures, or confirmed documentation defects occurred.** The first implementation passed its first compiler check without source corrections. The formatter was the only operation that subsequently modified the delivered source.

The following records the points I needed to resolve as a newcomer, plus two incidental orchestration issues.

### 1. Wire-format details not fully prescribed

**Primary category: none**

- **Location:** `$TASK`, requirements 1–3; `main.grl:20–24, 52, 80`.
- **Reproduction:** `cat "$TASK"`
- **Observation:** Big-endian order and the field types were specified, but the treatment of noncanonical boolean bytes, trailing bytes, and whether `Data.len` implied additional payload storage were not separately prescribed.
- **Relevant documentation:** `$H/docs/reference.md:190–203`; `$B/bytes-and-text.md:247–260` describe the integer field primitives, not an application-specific packet framing policy.
- **Resolution:** I treated the declared enum fields as the complete packet, used the conventional one-byte boolean representation, and accepted trailing bytes. I documented the flag policy in the source and tested these choices privately.
- **Compiler output:** None related to this decision. No workaround was required.

### 2. Establishing safe zero-allocation endian operations

**Primary category: none**

- **Location:** `main.grl:26–83`.
- **Reproduction:**
  ```sh
  nl -ba "$H/docs/reference.md" | sed -n '187,207p'
  nl -ba "$B/bytes-and-text.md" | sed -n '243,260p'
  "$C" check main.grl --deny-warnings --strict-refinements --report effects
  ```
- **Observation:** The endian helpers have checked preconditions rather than returning an optional or a typed error. Calling them directly on malformed input would therefore not satisfy the requested error behavior.
- **Relevant documentation:** `reference.md:190–203`; `bytes-and-text.md:247–260`; `style.md:138–144`.
- **Resolution:** Explicit early length checks precede every affected access. Checking the kind before the minimum common packet size also preserves the required `BadKind(99)` result for a one-byte unknown kind.
- **Compiler output:** No diagnostic. The exact successful effects report is reproduced above, including both `panic 0` codec summaries.
- **Assessment:** The public documentation explained this behavior clearly. I did not encounter a failed refinement proof or have to implement manual shifting.

### 3. Fixed-array initialization, borrowed enum matching, and typed errors

**Primary category: none**

- **Locations:** `main.grl:27–54, 63, 85–92, 103–117`.
- **Reproduction:**
  ```sh
  rg -n 'fixed array|\[64\]u8' "$B/cheatsheet.md"
  nl -ba "$H/docs/reference.md" | sed -n '260,277p;545,555p;1003,1024p;1164p'
  nl -ba "$B/enums-and-errors.md" | sed -n '473,503p'
  "$C" check main.grl --deny-warnings
  ```
- **Observation:** I needed to establish whether matching a borrowed enum copied scalar bindings, whether a repeat initializer selected stack or heap storage, and whether nested error patterns with diverging `else` branches satisfied result handling.
- **Relevant documentation:** `cheatsheet.md:148–149` was especially useful for distinguishing a typed fixed array from an inferred vector. The matching rules are in `reference.md:545–555` and `enums-and-errors.md:473–503`. The allocation properties of assertions and literal panic messages are explicit in `reference.md:1164`.
- **Resolution:** Used `mut buf: [64]u8 = [0; 64];`, direct borrowed enum patterns, `?? return` for checked conversion, `.expect(...)` for success tests, and nested `Err(...) := ... else { panic(...); };` patterns for error tests.
- **Exact first-check output**, before formatting, with original source retained privately as `$TMPDIR/first.grl`:

  stdout:
  ```text
  ok
  ```

  stderr:
  ```text
      Checking [4/7] bytes
      Checking [5/7] order
      Checking [6/7] ops
      Checking [7/7] main
      Finished check in 0.11s (3 cached, 4 checked)
  ```

- **Assessment:** These were learning questions, not compiler or documentation failures. All of these constructs worked on the first attempt.

### 4. Inferred allocation dependencies in the effects report

**Primary category: none**

- **Reproduction:**
  ```sh
  "$C" check main.grl --deny-warnings --strict-refinements --no-cache --report effects
  ```
- **Observation:** The compiler identifies the endian helpers as `(inferred, not declared)` dependencies and reports `nondeterministic 4` on the calling functions. These initially warranted distinguishing the report's separate effect dimensions from an allocation failure.
- **Relevant documentation:** `$H/docs/reference.md:1119–1136, 1164`. In particular, `nondeterministic` is a reason code, with 4 indicating an indirect or unclaimed call; it is not the allocation flag.
- **Exact compiler output:** Included in full under Final commands and results.
- **Resolution:** No source change. The compiler established `alloc 0` for every reported function and accepted the explicit `$no_alloc` declarations with strict refinements and denied warnings.

### 5. Incidental orchestration-string escaping warning

**Primary category: none — my mistake, not Grail**

The Python orchestration string for one remote documentation query was a non-raw triple-quoted string containing `\$` in the ripgrep expression. The relevant command submitted remotely was:

```sh
rg -n '(^##|[u_](32|16)_be|from_u8|\$no_alloc|match &)' \
    "$B"/{bytes-and-text,enums-and-errors,views,performance}.md
```

The remote command itself succeeded. The orchestration runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\$" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\$"? A raw string is also an option.
```

**Fix:** Used raw Python strings for subsequent remote command submissions. No Grail source or compiler change was involved. Public Grail documentation is not applicable.

### 6. Incidental goal-status spelling error

**Primary category: none — my mistake, not Grail**

After verification, the orchestration metadata call:

```python
borg.update_goal(status='completed')
```

returned:

```text
borg_sdk.BorgError: status must be active, paused, complete, blocked, or cleared
```

**Fix:** `borg.update_goal(status='complete')` succeeded. This was unrelated to the remote program, files, or compiler. Public Grail documentation is not applicable.

## Final assessment

The task is complete. The public documentation was sufficient for this implementation, including the native big-endian operations, checked discriminant conversion, borrowed struct-variant matching, typed result handling, stack initialization, and checked allocation effects.

I encountered no Grail defect, missing language feature, misleading compiler diagnostic, or unresolved problem that I can substantiate from this attempt.
<!-- END 01a2c314-b425-7d89-9edd-52648c6aca43 -->

---

# Tester handoff: `clib_cli` · `01a2c314-b433-7544-b8a4-034e9cdf5855`

<!-- BEGIN 01a2c314-b433-7544-b8a4-034e9cdf5855 -->
## Result: complete and verified

Delivered **`/home/shulgin/grail/.work/p9-astra-t48/work/clib_cli/main.grl`**.

The implementation passed formatting, compilation, uncached checking with warnings denied, and all 18 functional tests in both development and release builds.

- The original `mini_crc.h` and `libmini_crc.a` are unchanged, verified by SHA-256.
- `main.grl` is the only new file in the work directory.
- All test inputs, test scripts, binaries, intermediate builds, and compiler cache are in the designated private temporary directory.
- No commits were made.

## Implementation

| Location in `main.grl` | Implementation |
|---|---|
| Lines 4–11 | `$c struct MiniStats` matching the header's field order, widths, and padding |
| Lines 13–15 | All three `extern "C" lib "libmini_crc.a"` bindings |
| Lines 17–19 | Byte-exact first argument, recoverable file read, and descriptive errors |
| Lines 21–27 | `mini_stats` with a mutable output record and checked status, followed by `mini_fnv1a64` |
| Lines 29–31 | Single-line output in the exact requested field order |

The program obtains CRC32 from `stats.crc32`, avoiding a redundant checksum calculation. It preserves arbitrary Unix filename bytes rather than converting paths through potentially lossy UTF-8 decoding.

## Final commands and results

All commands below use the supplied environment prefix, working directory, and `archlinux` host.

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl -o "$TMPDIR/clib_cli"
"$C" build --release main.grl -o "$TMPDIR/clib_cli-release"
```

| Command | Result |
|---|---|
| `fmt` | `formatted main.grl`, exit 0 |
| `fmt --check` | No output, exit 0 |
| `check` | `ok`, exit 0 |
| `check --deny-warnings --no-cache` | `ok`, exit 0 |
| Development build | Linked successfully, exit 0 |
| Release build | Linked successfully, exit 0 |

The initial development build finished in 1.31 seconds and the release build in 5.44 seconds. Both reported 17 modules, with seven cached and ten compiled.

Final cached development rebuild output:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t48/tmp/clib_cli/clib_cli (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t48/tmp/clib_cli/clib_cli in 0.03s (17 cached, 0 compiled)
```

### Functional verification

I created a private test harness using Python's `binascii.crc32` and an independent FNV-1a 64-bit implementation. It compares exact stdout bytes, stderr, and exit status.

Reproduce with:

```sh
python3 "$TMPDIR/verify.py" clib_cli
python3 "$TMPDIR/verify.py" clib_cli-release
```

Both runs concluded:

```text
PASS: 11 output comparisons, 7 error exits
```

Successful cases included:

- Empty file
- Standard `123456789` CRC test vector
- Single zero byte
- All 256 byte values
- High-bit bytes and a filename beginning with `-`
- Unicode filename
- Two distinct non-UTF-8 filenames
- File larger than 64 KiB
- 16,843,010 bytes of `0xff`, producing a sum greater than `u32` maximum
- Absolute path with an additional argument, verifying first-argument selection

Representative exact outputs:

**Empty file**
```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

**`123456789`**
```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

**All 256 byte values**
```text
bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213
```

**Sum exceeding 32 bits**
```text
bytes=16843010 sum=4294967550 min=255 max=255 crc=1067817235 fnv=7771498340305284195
```

Every successful case returned 0 with empty stderr.

### Error handling

All seven error cases returned **1**, produced no stdout, and terminated normally.

| Case | Exact stderr, excluding trailing newline |
|---|---|
| No argument | `error: usage: clib_cli FILE` |
| Missing file | `error: cannot read file: missing: not found` |
| Directory | `error: cannot read file: .: is a directory` |
| Empty filename | `error: cannot read file: "": not found` |
| Non-directory path component | `error: cannot read file: digits/bad: not a directory` |
| Non-UTF-8 missing filename | `error: cannot read file: missing\xff: not found` |
| Permission denied | `error: cannot read file: digits: permission denied` |

## Complete newcomer friction log

**Overall:** There were no Grail compiler errors, warnings, linker failures, incorrect runtime results, or required source-level workarounds. The first implementation compiled and passed the functional tests. The only source change after writing it was automatic formatting.

I encountered the following learning points and minor operational friction.

### 1. Mapping C pointer-and-length parameters to Grail — `none`

**Location:** `mini_crc.h`, `main.grl:13–15,23,27`.

My initial question was whether to declare separate pointer and length parameters or use a byte view.

Reproduction:

```sh
cat mini_crc.h
nl -ba "$H/docs/ffi.md" | sed -n '41,86p;225,232p'
```

**Documentation:** `docs/ffi.md:49–50,71–86,225–232`; rendered `ffi.md:7–11`.

The documentation explicitly explains that one `&[u8]` supplies both C argument words, and even includes a `mini_crc32` example. This resolved the question before writing the bindings.

```grl
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;
```

Compiler result: `ok`. No workaround or missing documentation.

### 2. Initializing a C-written structure — `none`

**Location:** `main.grl:21–26`.

I needed to establish whether a complete initializer was required before passing the output record to C.

Reproduction:

```sh
nl -ba "$H/docs/ffi.md" | sed -n '472,512p'
nl -ba "$B/ffi.md" | sed -n '122,134p'
```

**Documentation:** `docs/ffi.md:472–478,501–512`; rendered `ffi.md:46–52,122–134`.

The documented idiom worked directly:

```grl
mut stats: MiniStats;
status := unsafe { mini_stats(&data, &mut stats) };
```

The foreign call initializes the value, allowing subsequent field reads. I check the returned status before accessing those fields.

Compiler result: `ok`. No workaround.

### 3. Choosing recoverable file I/O and byte-exact arguments — `none`

**Location:** `main.grl:17–19`.

The distinction between the low-level aborting file interface and typed recoverable file I/O was important for this task.

Reproduction:

```sh
nl -ba "$B/host-io.md" | sed -n '20,37p;59,73p;119,138p'
nl -ba "$B/enums-and-errors.md" | sed -n '310,335p'
```

**Documentation:** Rendered `host-io.md:20–37,59–73,119–138`; rendered `enums-and-errors.md:310–335`; `docs/style.md:166–174`.

I used:

```grl
path := env::arg_bytes(1) ?? return error("usage: clib_cli FILE");
data := fs::read(&path).context("cannot read file")?;
```

This avoided both `host::read_file`'s documented abort behavior and `env::args()`'s documented lossy decoding of invalid UTF-8.

Compiler result: `ok`. All seven error cases behaved as intended. No workaround.

### 4. Formatter retained a long interpolated string — `none`

**Location:** `main.grl:29–31`.

The required output string exceeds the standard formatting width. The formatter moved the argument onto its own line but appropriately left the string literal intact.

Reproduction:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
nl -ba main.grl | sed -n '29,31p'
```

Original formatter output:

```text
formatted main.grl
```

Resulting code:

```grl
    println(
        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    );
```

**Documentation:** `docs/style.md:25`; rendered `cheatsheet.md:168`, which explicitly explains the long-string exception.

The subsequent formatter check produced no output and returned 0. Expected behavior; no source workaround.

### 5. Initially missed the documented build output flag — `none`

**Location:** Build command, not Grail source.

I initially searched for an inline example of `grail build ... -o` and did not find one:

```sh
rg -n 'grail build[^`]* -o\b|\bbuild +[^`]*--output\b' \
  "$B"/*.md \
  "$H/docs/"{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md
```

That search produced no matching lines because the reference's CLI table puts the command and its flags in separate Markdown code spans. A second search requiring a space before `-o` also missed the backtick-delimited flag.

The conventional `-o` spelling worked on the first build. I subsequently confirmed the documentation directly:

```sh
nl -ba "$H/docs/reference.md" | sed -n '1777,1785p'
```

**Documentation:** `docs/reference.md:1781` explicitly documents `-o OUT`, the default output path, and the release flags.

This was my search-pattern mistake, not missing documentation or a compiler problem.

### 6. Python command-submission escape warning — `none`

**Location:** Orchestration string used for a documentation search, not `main.grl`.

While broadening the preceding search, I used a normal Python triple-quoted command string containing the regex `(^|[^a-zA-Z\-])-o\b|--output\b`. Python warned about the invalid escape, and the non-raw `\b` also failed to preserve the intended regex word boundary.

Exact orchestration warning:

```text
<borg-runtime>:2: SyntaxWarning: "\-" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\-"? A raw string is also an option.
```

I resubmitted the command as a raw string, preserving the intended remote command:

```sh
rg -n -- '(^|[^a-zA-Z\-])-o\b|--output\b' \
  "$B"/*.md \
  "$H/docs/"{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md
```

The corrected search found `docs/reference.md:1781`.

This was my command-quoting mistake. It was unrelated to Grail and produced no Grail compiler diagnostic.

## Final file integrity

```text
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  libmini_crc.a
9979250a217a331fdef55867379fd7ecaac5aa4053ffc4cd5dc343ecfe2b1eea  main.grl
```

The first two hashes match their values before implementation.

**Final assessment:** The public documentation was sufficient to implement this particular CLI without consulting implementation sources. I found no reproducible Grail defect, undocumented language limitation, or poor compiler diagnostic during this attempt. The delivered program is formatted, warning-clean, and verified against the supplied archive.
<!-- END 01a2c314-b433-7544-b8a4-034e9cdf5855 -->
