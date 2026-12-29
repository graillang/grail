# Grail · Gate 5 newcomer trial 52

**Verdict: NOT CLEAN** · Independent blind evaluation · 2026-12-29 UTC · `archlinux` (Linux x86-64)

| Record | Value |
|---|---|
| Pin | `1b009c2b038c5f4371a315885bba1d064bfe6aaf` |
| Compiler | Prebuilt development binary · SHA-256 `025b259166c79d2baf658c55285813f2e24df87f3c26e455e6ed85e3a7263811` |
| Tester lock | `openai/gpt-6.3-astra` · effort `max` · speed `standard` |
| Coordinator | `01a2c3a1-0811-73a0-9232-d85bb97494a4` |
| Evidence root | `/home/shulgin/grail/.work/p9-astra-t52` on `archlinux`; paths below are relative to that root unless prefixed |
| Measurement window | 21:08:30 to 21:31:41 (UTC; baseline through closing snapshot) |

## Decision

All four newcomers delivered working programs. **One independently reproduced book error prevents a clean gate.** In `records-and-vectors.md:54`, the book presents the vector type `[]T` as an empty-vector expression. The compiler correctly requires `[]T()` or a context-typed `[]`. The B-tree tester spotted the contradiction and avoided it. A successful workaround does not erase the documentation defect.

| Task | `fmt --check` | `check --no-cache` | `build --no-cache` | Warnings | Official | Independent | Counted findings |
|---|---:|---:|---:|---:|---|---|---|
| `http_server` | 0 | 0 | 0 | 0 | PASS | PASS (7/7) | 0 |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS | PASS (3/3) | D-01 · doc |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS | PASS (3/3) | 0 |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS | PASS (4/4) | 0 |

The first three columns are exit codes. The four independent suites ran **17 test methods**; none was skipped. The numbers refer to the final, audited runs. Initial harness issues and the limit of server Memcheck coverage are disclosed below.

| Gate condition | Result |
|---|---:|
| Official grader | 4/4 PASS |
| Independent functional, specification and applicable invariant checks | 4/4 PASS |
| Format / uncached check / uncached build | 4/4 each; 12/12 overall |
| Model substitutions, isolation failures, pin changes | 0 / 0 / 0 |
| Verified Grail `doc` / `limitation` / `bug` / `poor-message` | **1 / 0 / 0 / 0** |
| Additional coordinator-only Grail findings | 0 |
| Handoff observations adjudicated | 26: 1 counted, 25 `none` |

CLEAN requires every pass **and** zero control violations **and** zero verified Grail findings. Counts are by underlying cause, not by symptoms, reports or number of failed commands. The sole failing condition is the documentation count. No submission was repaired for grading.

## D-01 · Empty vector expression missing parentheses

**Primary category: `doc`.** Source: `generic_btree` handoff §1. Affects constructing empty, explicitly typed vectors such as the ones needed for node storage. Reproduced on this pin with and without compiler caching.

- `$B/records-and-vectors.md:50–56`, specifically line 54: “also lead the literal: `[]T` creates an empty vector, `[]u64[10, 20, 30]` initializes one, and”. The paragraph is describing literals, not just naming the vector type.
- The same chapter at line 343 says `[]T()`. `$H/docs/reference.md:176–178` gives `[]T()` or `[]` with an expected type; `$B/bytes-and-text.md:245–247` gives `[]u8()`.
- `work/generic_btree/main.grl:19–20,121–123` uses typed context, not the failed spelling. Correct behavior of the submitted tree and a precise diagnostic do not resolve the contradictory instruction.

With the environment below, in `$R/verify/repro`, `empty.grl` is byte-identical to the tester's example:

```grail
fn main() {
    values := []u64;
    assert(values.is_empty());
}
```

```sh
"$C" check empty.grl --deny-warnings
"$C" check empty.grl --no-cache --deny-warnings
```

Both exit **1**. Uncached output:

```text
error: vector literal needs `()` for empty (e.g. `[]u8()`), `[...]` for elements, or `::with_capacity(n)`
 --> empty.grl:2:20
  |
2 |     values := []u64;
  |                    ^
```

| `verify/repro` control | Line 2 | Cached check | Uncached check |
|---|---|---:|---:|
| `with_parens.grl` | `values := []u64();` | 0 | 0 |
| `contextual.grl` | `values: []u64 = [];` | 0 | 0 |

Receipts: `verify/repro/{empty,with_parens,contextual}.{check,rc,uncached.log,uncached.rc}`. These are separate runs, not transcribed tester output. The message names the missing syntax and gives a valid example; it is **not** a second `poor-message` finding. The language supports both correct forms, so this is not a limitation. **Recommended edit:** change only the constructor phrase to “`[]T()` creates an empty vector”. No book or checkout file was edited.

## Provenance and isolation

### Remote execution and staging

The shell template below describes the command environment. The SDK dispatched shell/file operations with `borg.exec(..., host="archlinux")`; session, plan, transcript and delegation operations used the Borg control plane. No trial shell or workspace file operations ran on `shulgin-asus-rogstrix`. Substitute the assigned phase or task in `stage` before execution. The four task directories and caches were disjoint.

```sh
export H=/home/shulgin/grail/.work/gate4-259a26402/checkout
export C=/home/shulgin/grail/.work/gate4-259a26402/checkout/.work/native/a969866d0e2e68092275992a/grail
export R=/home/shulgin/grail/.work/p9-astra-t52
export B=/home/shulgin/grail/.work/p9-astra-t52/_book_rendered
stage=syntax
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMPDIR="$R/tmp/$stage" GRAIL_CACHE_DIR="$R/tmp/$stage/cache"
export TMP="$TMPDIR" TEMP="$TMPDIR" PYTHONDONTWRITEBYTECODE=1 GIT_OPTIONAL_LOCKS=0
cd "$R"
mkdir -p "$GRAIL_CACHE_DIR"
```

`$R` existed with `_book_rendered/` only, not the four expected empty directories. The coordinator created `tmp/`, `tasks/`, `work/`, `verify/` and `audit/` under `$R` before staging. The first dispatch already specified the isolated environment. The unavailable `hostname` utility and absent staging directories were resolved with `uname -n` and `mkdir -p`; neither touched the pin. There was no compiler rebuild. Tools included Bun 1.4.5, GCC 16.2.1, Python 3.14.10 and Valgrind 3.25.1.

`audit/stage.py` extracted just `# <title>`, a blank line and the exact brief from `$H/tests/design-completion/newcomer-p5/tasks.json` for each `tasks/<task>/TASK.md`. For `clib_cli` the coordinator ran:

```sh
src="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$src/mini_crc.c" -o "$R/tmp/stage/mini_crc.o"
ar rcs "$R/work/clib_cli/libmini_crc.a" "$R/tmp/stage/mini_crc.o"
```

Both exited 0. Only the original header (byte copy) and the static archive were present for that tester. The `.o` stayed in coordinator scratch. No C implementation or grader was in a tester's allowlist or working directory. Official C fixture regeneration occurred **after** testing in `grading/clib_cli/` only.

The public allowlist was exactly 27 top-level rendered `*.md` chapters in `$B` and `$H/docs/{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md`. All were regular files. There were **zero** `{{(example|source|perf):` matches. Hashes of the manifests:

| File | Entries | SHA-256 |
|---|---:|---|
| `audit/input.sha256` | 6 | `76e2942af7bde92e56286d6ee79d7b6106aebe00efb248a96610b9e8da971800` |
| `audit/public.sha256` | 35 | `6c4a33e5072baf590b8063e6ebf43bfc59787df3eb8a37c8b23fbedf52224102` |
| `audit/handoff.sha256` | 6 | `d6a3152d6f60196223c89b12444732fb346a786419817dc33922cb9dc9ebeeaa` |

### Read-only proof

Each checkpoint used `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, the compiler digest, public and staged manifests, and `audit/static.py`'s sorted recursive `lstat` serialization. HEAD and compiler matched the full values above at all three checkpoints. Status files are raw, not trimmed strings.

| Stage | UTC | Status bytes | Entries | Added | Modified | Removed | Inputs / public |
|---|---|---:|---:|---:|---:|---:|---|
| before | 21:08:30 | 0 | 13,658 | 0 | 0 | 0 | 6/6 · 35/35 |
| after | 21:14:15 | 0 | 13,658 | 0 | 0 | 0 | 6/6 · 35/35 |
| close | 21:31:41 | 0 | 13,658 | 0 | 0 | 0 | 6/6 · 35/35 |

All three `audit/{before,after,close}.lstat.json` files hash to `4c29437ce9800306dbc224cca90bd538853eaca54be935ccd572e946aab27fe1`. The map includes the root, directories, dotfiles, untracked build artifacts and symlink targets without following symlinks. Fields are mode, UID, GID, device, inode, link count, size, mtime and ctime in ns, and link text where applicable. Access time is excluded because reads can change it. See `audit/<stage>.{json,status,delta.json}`. This is snapshot and transcript evidence, not a claim of continuous kernel write interception across the checkout.

### Blind session audit

One concurrent `borg.batch` of four fresh direct `spawn_agent` calls, four blocking `wait_agent` completions, no helper, retry, substitution, follow-up, approval, polling loop or configuration change. Every row matched **openai / gpt-6.3-astra / max / standard** at launch and completion. The coordinator filtered `list_agents()` to this trial's children and called `inspect_agent(target=<session_id>, include_tools=True, limit=500)` separately for each. The inspectors abbreviate long tool text; full public tool-use arguments were also retrieved by session ID from the journal, with no tool payload truncation. No unrelated session's output was used.

| Child | Exact session ID | Inspector messages | Full tool calls | Status |
|---|---|---:|---:|---|
| `http_server` | `01a2c3a2-5f4b-7076-a06d-641fea8f784a` | 43 | 20 | completed |
| `generic_btree` | `01a2c3a2-5f7c-7537-b3ff-2d2eaa74c1bd` | 41 | 19 | completed |
| `zero_alloc_codec` | `01a2c3a2-5f84-78ae-b91e-dffffb7c4583` | 29 | 13 | completed |
| `clib_cli` | `01a2c3a2-5f8c-72af-9dbb-2a97f9e7d547` | 31 | 14 | completed |

The 66 calls were SDK orchestration or calls through the remote wrappers. Review covered wrapper definitions and every use, permitted paths, commands embedded in test scripts, and unsuccessful SDK calls. `audit/transcript.py` also checks the fixed prefixes, explicit host, allowed SDK methods, task boundaries, launch and completion metadata and byte-equivalent final text in the wait receipts. No local shell, cross-task access, outside Grail source/history read, prohibited document read, cross-talk, reconfiguration or edit to `$H` was found. Compiler-internal dependency resolution via `GRAIL_HOME` is distinct from a tester reading implementation files. Scratch caches for normal compiler invocations were permitted; no-cache runs are audited separately below.

Evidence: `audit/launch.json`, `audit/wait.json`, `audit/roster.json` (four trial children), `audit/<task>.{inspect,calls}.json`, `audit/transcripts.json` and the handoffs in Appendix C. Isolation was enforced by scope and checked against the transcript, not by creating OS user accounts.

## Submission integrity and grader receipts

The handoff manifest was captured before coordinator builds. `work/` still contains exactly the four submissions, header and archive. `sha256sum -c audit/handoff.sha256` passed after grading and at close.

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
585d8b61a17ee0a81a12fe1accbbca2cafd84c45076f54aa812f671e76549ff0  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
3143b67cad0260adae678cb7ea47abd927973f7ad6e73bc9046ec435d12cc052  work/generic_btree/main.grl
36dfc930ac62b15cccb0a81c4fd790cf064b088fd659f931ad1a438375613a68  work/http_server/main.grl
29ca752c95c1c4d605b35929e1eb143a22f3e1f5b960a0bbc6c1ada017b36790  work/zero_alloc_codec/main.grl
```

From `work/<task>/` the coordinator ran, with one empty cache per task and phase (`tmp/{fmt,check,build}-<task>/cache`):

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$R/verify/bin/$task"
```

Format checks were silent; all checks printed `ok`. Builds reported linking and completion only. `audit/<task>.{fmt,check,build}.json` contains the exact argv-equivalent command, working directory, output, warnings, exit and elapsed time. Linux inotify watched each working directory and empty cache for content, metadata, move, create, delete and write-close events. **0 event bytes** on all 12 invocations; **0** cache entries and **no** `target/` afterwards. The explicit `-o` kept intended native outputs and sidecars in `verify/bin/`. Repeating `check --report effects --no-cache --deny-warnings` gave exit 0 for each (`verify/effects/`); only the codec declares effect promises.

The official script was run unmodified, with a supplied compiler so no compiler build was requested. Each source was copied to a fresh `grading/<task>` before invoking the script, with scratch `tmp/official-<task>`. The script's normal cached builds are distinct from the twelve checks. `main.grl` hashes were compared again after grading. Script SHA-256: `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`.

```sh
cd "$R/grading/$task"
bun "$H/tools/grade-newcomer-p5.mjs" --task "$task" --dir "$R/grading/$task" --compiler "$C"
```

| Task | Exit | Verbatim grader line |
|---|---:|---|
| `http_server` | 0 | `PASS [http_server]: port=35181, 4 routes + graceful exit 0 PASS` |
| `generic_btree` | 0 | `PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)` |
| `zero_alloc_codec` | 0 | `PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)` |
| `clib_cli` | 0 | `PASS [clib_cli]: 2 data files + missing-file clean error PASS` |

See `audit/quality.as-run.txt` (executed Python), `audit/quality.py` (same logic with a defensive file-descriptor initializer for static checking), `audit/quality.log` and the four `audit/<task>.official.json` receipts. Do not rerun staging or grading over these preserved directories. The official grader samples outcomes; its stdout matching alone cannot establish data structure, wire layout, effects, ownership or drain behavior.

## Independent verification

The tests in `verify/` are separate from the tester scripts. They use the uncached binaries for black-box checks. Additional Grail probes in `verify/` preserve the submitted implementation bodies they exercise; positive drivers replace or wrap the entry point, while negative controls deliberately change one condition. None of these probes was submitted to the grader. Source line references below are to the corresponding `work/<task>/main.grl`.

| Suite | Methods | Final exit | Log | SHA-256 of test source |
|---|---:|---:|---|---|
| `verify/test_http.py` | 7 | 0 | `verify/http.log` | `7a059bea1d799f870b2293d6b8cadd5f2c7cc5f874d19566012ad88fc8ec31e1` |
| `verify/test_tree.py` | 3 | 0 | `verify/tree.log` | `4f71355b12d4248a70dcec8523746bdf2cc6e2b618e1e554677e9a09b52f4c07` |
| `verify/test_codec.py` | 3 | 0 | `verify/codec.log` | `bea93118b679e64a3b02ddf933fe19b02579cc9f50b0b3931e5c2cca92d2f974` |
| `verify/test_cli.py` | 4 | 0 | `verify/cli.log` | `e27bba3953366d6b7c36e37d1a50843c0957d083be2b9634e2e7b405042112f7` |

Replay in a fresh evidence copy with the environment above and a separate `stage=suite-<name>` for each of `http`, `tree`, `codec`, `cli`:

```sh
cd "$R/verify"
python3 -u "test_$name.py"
```

The harness (`verify/harness.py`) records argv, working directory, exit, stdout and stderr in named JSON receipts for compiler invocations and non-interactive cases. `*.rc` and `*.log` at the top of `verify/` are the suite receipts; `*-initial.*` and `http-w0005.log` document exploratory runs, **not** substitutions for final receipts. The underlying data and expected values, including Python network-order serialization and integer checksum arithmetic, are in the test sources.

### HTTP · 7 methods · PASS

- **Readiness and protocol** (`main.grl:5–39,103–113`; `test_http.py:44–87`): confirmed loopback literal, port 0 and a readable, exact `LISTEN <port>\n` over a pipe **before** connecting. Each check requires CRLF framing, status and reason, one accurate decimal `Content-Length`, `Connection: close`, exact bytes, EOF, no stray process output, exit 0. Health, seven echoes (empty, nested, escaped, UTF-8 and 60,000 bytes among them), query separation, nine not-found or wrong-method cases and bytewise request fragmentation preceded shutdown.
- **Drain** (`main.grl:33–36,42–78,80–112`; `test_http.py:89–108`): on each of three fresh processes 24 partially sent requests remained held while 192 requests completed in a 32-thread pool. A mixed-case Content-Length request with a fragmented 16,387-byte body received no early acknowledgement. After `bye`, the server was still alive, a new loopback connection was refused, then all 24 held requests completed in reverse order. Totals: 576 active, 72 held, 72 drained. No task cancellation or forced termination on passing runs.
- **Cleanup** (`test_http.py:109–149`): 32 client resets, empty and incomplete input, truncated body, full unterminated header buffer, 640 health checks, and an idle connection spanning shutdown. The process had one socket after warmup and one after churn (the listener). Unconsumed listener/stream and double-close controls were rejected. A separate wrapper around the unmodified serving body (`counter_http.py`) saw `live=0,0 failed=0 abandoned=0` after 256 echoes and shutdown. Another (`cycles_http.py`) repeated 16 complete server lifecycles in one process with a held request and 16 echoes per cycle. Every cycle returned to zero live allocations, failures and abandoned stacks. `verify/counters/cycle-report.txt` records each restart.
- **Dynamic instrumentation**: Valgrind 3.25.1 Memcheck could not start the dynamically linked server because this host's stripped `ld-linux-x86-64.so.2` lacked the mandatory `memcmp` symbol. Matching loader debug data was not available via the configured service (404); no software was installed. `verify/http/initial.vg` is retained. The successful server run used **Valgrind Massif**, `--vgdb=no --enable-debuginfod=no --tool=massif --pages-as-heap=yes --track-fds=yes`, on the exact uncached binary with health, not-found, held echo and drain. It produced 51 snapshots, peak 626,270,208 mapped bytes; page mappings include worker stacks and reservations, not just live user data. This is **not** a server Memcheck no-invalid-access claim.
- **Attribution of descriptors**: Massif reported 5 at exit, 3 inherited. A socket-free `task_scope` timer (`verify/http/timer.grl`, `timer.vg`) reproduced the same two runtime descriptors. `verify/http/fdcheck.py` and `fdcheck.log` identify `anon_inode:[io_uring]` and `anon_inode:[eventfd]` under native and instrumented execution. The reactor is documented at `$B/standard-library.md:134–141`. The two descriptors remained fixed across all restarts; **no** listener or stream persisted. A process-scoped reactor pair is not an unconsumed per-request handle. The final assertion checks the timer control, reactor origin and absence of open sockets rather than assuming a process can only use standard descriptors. See `server-massif.log` and `server.massif`. Grail's own live counters are documented at `$H/docs/reference.md:1396–1399`.

### B-tree · 3 methods · PASS

- **Source and exact run** (`main.grl:4–126,128–186`): order 5, generic `K: order::Ord, V`, no extra `Copy` bound, recursive node vectors, median promotion, cascading splits and root growth. `new`, `len`, borrowed `get`, old-value-returning `insert`, and an explicitly lifetime-bound borrowed traversal are present. Lines 24–32 compare generic keys using `<` and `==`; no manual equality/order dispatch. The shipped entry point uses `(i * 37 + 13) % 50`, overwrites keys 0, 10, 20, 30 and 40, checks old values, all lookups and strict order, then ten distinct unsorted strings and their sorted order. Exact stdout `OK u64=50 str=10 sorted=true\n`, empty stderr, exit 0.
- **Independent oracle** (`test_tree.py:10–96,104–109`): a recursive walk over nodes, not the submitted traversal, checks every key's rank, 2–4 entries per non-root node, root bounds, internal arity and equal leaf depth. Empty, singleton, 4/5-entry split boundary and 50-key cases precede ascending, descending and permuted 8,192-key histories. Heights were 8, 8 and 7. Every value was replaced and checked, with counts and shape audited before/after. An independent Python sort supplies the expected result for 17 additional owned strings (empty, prefixes, case and Unicode); two NaNs and signed zeros exercise documented total-order equivalence. Native, release and Memcheck stress outputs matched. The borrow controls below reject invalidating active views.

### Codec · 3 methods · PASS

- **Shape** (`main.grl:1–83,85–121`): exact three enums, checked `Kind::from_u8`, requested `$no_alloc` signatures, guarded widths, big-endian stores and loads, fixed `[64]u8` in a `$no_alloc` verifier. It checks all three packets and the four named failures, including the payload of `BadKind(99)`. Exact stdout `OK roundtrip=3 errors=4\n`, empty stderr, exit 0.
- **Independent wire oracle** (`test_codec.py:11–57,74–80`): Python `struct.pack('!BI' / '!BIHB' / '!BI?')` supplies 64 golden vectors across zero, sign boundary, maximum, mixed and seeded values; both boolean values. Checks compare encoding to Python and decoding to the input packet, not just to each other. All 400 shorter prefixes and 400 undersized capacities failed with the right variants; sentinels detect partial writes and overrun. Exact-fit and padded slices passed. All 253 undeclared discriminants returned their actual `BadKind` byte with both one and eight input bytes. Checked interpreter, native Memcheck and release agreed.
- **Effects** (`test_codec.py:60–73,81–95`): strict refinements with warnings denied passed. `encode` and `decode` report `alloc 0 panic 0`; `roundtrip`, `verify` and `main` report `alloc 0`. Panic possibilities on assertion helpers and stdout effects in `main` are expected. Memcheck counted no heap calls. Because static Grail programs can use a separate allocator, Valgrind Callgrind was also run with `--vgdb=no`: both encoding and decoding executed without a runtime allocation/free function. The tree positive control executed `rt_alloc_unzeroed`, `rt_alloc_take`, `rt_free` and others (`verify/codec/{original,tree_control}.cg`). A deliberately growing vector was refused under `$no_alloc`. See the exploratory control discussion below.

### C-library CLI · 4 methods · PASS

- **Bindings and calls** (`main.grl:4–15,17–31`): `$c struct MiniStats`, all three archive declarations and `unsafe` calls for the stats and FNV operations. The CRC comes from the filled struct. `test_cli.py:41–74` compares a C11 `sizeof`/`_Alignof`/`offsetof` driver with Grail layout queries on the submitted declarations. Size 24, alignment 8; offsets **0, 8, 16, 20, 21, 22** for `bytes, byte_sum, crc32, min_byte, max_byte, pad`. Direct CRC agrees with `mini_stats`, all output fields were checked on the known vector, and the C fixture's documented null out-parameter returned −1. The original staged archive was used in independent checks.
- **Inputs** (`test_cli.py:11–40`): 19 file vectors plus a first-path-wins case. Empty input, `123456789`, singletons, embedded zeros, high bytes, all 256 values, spaces, leading dash, UTF-8, raw non-UTF-8 path, 4/64 KiB boundaries, seeded multiblock data and 17 MiB of `0xff`. Exact one-line output, empty stderr, exit 0; `zlib.crc32`, explicit 64-bit FNV-1a, independent length/sum/min/max. For the large input the sum was `4545576960` and FNV `3408065805683925797`; the small binary vector produced unsigned FNV `1240742947121985612`. The empty vector produced `14695981039346656037`, above signed 64-bit range.
- No argument, missing file, directory, empty path, missing raw-byte path and permission denial each produced an appropriate stderr error, empty stdout and status 1 (not an abort). Memcheck covered successful empty/binary, no-argument, missing-file and Grail ABI driver runs. The compiler rejected missing safety/layout/initialization steps.

### Safety and diagnostic controls

All rows are **expected rejections**, each exit 1. Run from the indicated `verify/<directory>` with `"$C" check <stem>.grl --no-cache` and the flag shown, if any. The matching `<stem>.json` contains full commands and messages. No compiler error in a deliberately invalid control was treated as a failed submission.

| Probe under `verify/` | Location | Reason observed |
|---|---|---|
| `http/no_listener_close` | 113:1 | E6202, linear listener must be consumed |
| `http/no_stream_close` | 88:13 | E6202, unconsumed stream on early exit; suggests cleanup with `defer` |
| `http/double_close` | 113:13 | E0006, listener already moved |
| `tree/borrow_get`, `tree/borrow_order` | 133:5 each | E0008, mutation conflicts with a still-live result borrow |
| `codec/grow` | 119:19 | E6221, allocating call path `main → rt_new → rt_alloc_unzeroed` |
| `codec/guard --strict-refinements` | 67:28 | Cannot prove the four-byte load contract at offset 1 from a two-byte guard |
| `codec/kind` | 63:22 | E0002, no such `u8` method `Kind`; actual program uses the checked constructor |
| `cli/no_unsafe` | 23:43 | E0020, extern C call requires unsafe block |
| `cli/no_layout` | 15:78 | Extern out parameter must be a permitted handle, pointer or `$c struct` |
| `cli/uninit` | 23:22 | E0006, `stats` holds no value yet |

For the three statically linked programs, all nine final Memcheck receipts (`verify/{tree,codec,cli}/*.vg`) show 0 errors, 0 bytes in use at exit, and only the three inherited descriptors. Options: `--vgdb=no --track-fds=yes --leak-check=full --errors-for-leak-kinds=definite,indirect,possible --error-exitcode=89`. Memcheck's libc heap count alone cannot show whether Grail's runtime allocated; `$B/cleanup-and-boundaries.md:186–189` describes native exit checks and distinguishes cached slabs from live allocations. The codec's effects and allocation-path contrast and the server's live counters address this explicitly.

## Adjudication register

Numbers correspond to the individual tester's numbered friction list, not to occurrences in tool output. `B` denotes a rendered chapter in `$B`; `D` denotes one of the eight `$H/docs` files. Every finding has one primary category. The observed environment and test-instrument issues below do not change the submitted source or create further Grail findings.

| Handoff item | Independent check and ruling | Category |
|---|---|---|
| HTTP 1 · API selection | B `standard-library.md:77–118`; the documented `socket` API bound ephemeral loopback, accepted streams and shut down. | none |
| HTTP 2 · blocked accept | B `concurrency.md:462–488`, D `reference.md:1366–1375`; all paused streams finished after shutdown and no new connection was accepted. | none |
| HTTP 3 · stdout | B `standard-library.md:438–439`; pipe yielded readiness before any request. | none |
| HTTP 4 · byte operations | B `bytes-and-text.md:138–153,228–235`, D `reference.md:219–225`; split, suffix, decimal parsing and raw byte sink worked with fragmented and multibyte data. | none |
| HTTP 5 · slow clients | B `concurrency.md:520–522`, `standard-library.md:91–95,249–262`; bounded idle drain worked. Specific budgets are application policy. | none |
| HTTP 6 · formatting | D `style.md:25–26`, B `cheatsheet.md:168`; `verify/repro/draft.diff` shows two wraps. The first draft checked, `fmt` reported `formatted draft.grl`, the repeat check exited 0 and matched the tester's formatted candidate. | none |
| HTTP 7 · simplifying reads | D `reference.md:494–500`; original check and replacement code both accepted; `min` and `saturating_sub` worked across bytewise headers and a multi-read body. | none |
| HTTP 8–9 · title / string escape | SDK and Python, not Grail. Transcript replay below. | none × 2 |
| Tree 1 · empty literal | D-01 above. Exact contradiction and negative/positive controls, one underlying book error. | **doc** |
| Tree 2 · generic comparisons / traversal | B `generics.md:237–248`, `records-and-vectors.md:44–47,65–72`, `ownership.md:296–314`; owned keys, borrowed results, total order and conflicting mutation controls behaved as documented. | none |
| Tree 3–4 · title / string escape | SDK and Python only. | none × 2 |
| Codec 1 · endianness | B `cheatsheet.md:151`, `bytes-and-text.md:249–262`, D `reference.md:190–203`; Python wire comparisons and strict contract control passed. | none |
| Codec 2 · stack array | B `cheatsheet.md:148`, D `reference.md:163–179`; typed `[64]u8` and stack slices accepted, including zero-length views. | none |
| Codec 3 · references and results | B `enums-and-errors.md:219–227`, D `reference.md:516–551,772–790`; scalar bindings, equality and explicit errors worked across the complete discriminant domain. | none |
| Codec 4 · unspecified wire choices | `tasks/zero_alloc_codec/TASK.md:4–7`; canonical packets and all specified errors were correct. See non-Grail observations. | none |
| Codec 5–6 · title / string escape | SDK and Python only. | none × 2 |
| CLI 1 · pointer and length | D `ffi.md:21–26,49–50,71–86,225–232`; a byte view correctly supplies two C words. Static linking and both direct and out-parameter checks passed. | none |
| CLI 2 · out slot | D `ffi.md:369–397,472–478,501–513`; exact layout and write/read sequence verified. Premature read refused. | none |
| CLI 3 · fallible I/O | B `host-io.md:20–37,61–66,119–138`, D `reference.md:999–1016,1679–1687`; raw paths work and the six errors exit 1 with diagnostics. | none |
| CLI 4 · formatting / unsigned values | D `style.md:499–504`; `verify/repro/cli.diff` shows one formatter wrap, formatted source matches handoff. Large unsigned outputs matched Python exactly. | none |
| CLI 5 · leading dash | In `verify/repro`, `diff -u -dash.expected stdout` exited 2 with `diff: invalid option -- '.'`; `diff -u -- -dash.expected stdout` exited 0. The CLI itself read `-dash` correctly. | none |
| CLI 6–7 · string escape / title | Python and SDK only. | none × 2 |

**Non-Grail replay.** For HTTP and CLI formatting, coordinator scratch copies came from the archived first drafts, not the submissions. The commands in `verify/repro` were `"$C" check <stem>.grl --deny-warnings --no-cache`, `"$C" fmt <stem>.grl`, `"$C" fmt --check <stem>.grl` and `diff -u <stem>-before.txt <stem>.grl` for `draft` and `cli`. The anticipated diff exit 1 is not a compiler error. `audit/transcript.py` parsed the original Python wrappers without executing them, independently reproducing the `\?`, `\.`, `\[` and `\(` invalid-escape warnings (HTTP, tree, codec and CLI respectively). The same top-level-only SDK title restriction returned `only a top-level session can change its own title` for the coordinator and all four children. No SDK title change or provider setting change occurred. Neither is a Grail diagnostic.

**Coordinator checks, not new findings.** The first codec negative control in `verify/codec/heap.grl:119–120` constructed a constant vector and read only its length. It was accepted and reported `alloc 0`. Under `valgrind --vgdb=no --tool=callgrind --callgrind-out-file=heap.cg ./heap` there was no runtime allocation call, only allocator locking/unlocking. `$no_alloc` is a heap-effect contract (D `reference.md:1166`), not a ban on vector syntax. A genuinely growing vector in `grow.grl` did produce E6221. The original, failed harness expectation is preserved in `codec-initial.log`. In the first cycle probe the coordinator's unused loop index produced the correct W0005 denial and suggested `_i`; `verify/counters/unused-index.json` records it. The probe was corrected, not the submission. Unexpected initial Massif descriptor counts were investigated against the socket-free control described above. No checker failure, defective diagnostic or per-connection leak was reproduced. Remote Pyright and clangd checks of coordinator test code are recorded in `audit/pyright.log` and `audit/clangd.log`.

### Submission-only observations (non-Grail)

- The HTTP implementation has a 64 KiB header limit, 2.5 s total read budget and 2 s write budget. It consumes declared Content-Length bodies and serves one response per connection. It does not implement chunked body decoding or an `Expect: 100-continue` handshake. It treats the echo suffix as raw path bytes, excluding query text. Malformed or oversized input can be closed without a response. These are boundaries of this example, not a claim of full HTTP conformance; the task did not ask for those extensions. The specified exchange, drain and handle requirements passed.
- The codec serializes just the declared fields; the Data length is not followed by an undeclared payload. The encoder emits 0/1 booleans. The decoder accepts nonzero as true and ignores trailing bytes; those behaviors were observed, not imposed as universal protocol requirements. No corresponding canonicality or trailing-data error was specified.
- The CLI reads a whole file into memory for the one-shot C API. The largest independent input was 17 MiB. No streaming, out-of-memory or multi-gigabyte guarantee is inferred. No out-of-brief observation was counted as a Grail defect.

## Appendix A · Input and public SHA-256 manifests

For readability, absolute prefixes in this appendix are abbreviated as `$H`, `$R` and `$B`; the actual `.sha256` files use absolute names.

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  $R/tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  $R/tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  $R/tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  $R/tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  $R/work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  $R/work/clib_cli/mini_crc.h
```

```text
21fe0be0416ebb4d5db87d7ae6bef7dd632a7c87e06e94db3afcd72677844f83  $H/docs/composition-tables.md
773bf791c2a5a9481afd9450ff699529add71cab594967691c65a87bc64f4bc1  $H/docs/contracts-guide.md
7a6f4174b80d3cd3bf975d8844fc4b95b6a8298f466701c83775556b405cd625  $H/docs/defaults.md
7da7f845b78ba32d87389f4a423bea1813fcfdffe0cc84622410846dee97af8f  $H/docs/design-rules.md
b9eedb7992369ebc541c4df7580d79e7a76ab8549f0e551ce8965b16865b2beb  $H/docs/ffi.md
4b8cb46c8f89914cfdf10ced6f2aa3e4a98148aebeb3987ea59801f0d1d98b90  $H/docs/packages.md
e1b00756e4127a12dc20f9f9a1aec7b4a2779e7f2bcf34dcaf33ea77785099a8  $H/docs/reference.md
33c799c78b71848de532a165cbe4adfb14bbb932ff6e1ec57f24941e29649aa0  $H/docs/style.md
74788b8be1778f02e0b18c0b54c0c421244374a2b4f3226b2926f912ae082f8b  $B/bindings.md
f7371e212f4d5b3c4af2bc5049ad01ed92c4078f239fbf3b0ae1d67531de9736  $B/bytes-and-text.md
e80137fd172cb3150ea427c2e0a84a7c573a6a1d8e2080c2fa86e109e5f33ff3  $B/cheatsheet.md
d4dd3cf42f9b8d22bd9d2ac16e21c9c288e39a6064e5743012d0dcff5acc51b0  $B/cleanup-and-boundaries.md
ac3bcd5f762cf6f0e4571a73c3f6e1c34cd3b9407bf3e6539ec6d3ba59660656  $B/closures.md
f4772319c4230eea307711f4fcdbb99bd7a5bb9b3619bef314fcae12046812e1  $B/collections.md
ff7ac66e11a28141178d53b7067a7f9115868ff0e4738cef0d6f3c7a95dbd511  $B/compile-time.md
bed02225db7316aafb0b7c3cf29fc582ff27444fb2844aff883af0161320dbcc  $B/concurrency.md
14ea842d0b41e9dc16b65a835ac7b519d7ff240fb2b5b488f881400182e5c48b  $B/control-flow.md
c43cea025bcf4d33ba48f1dcf71e664453e3fcdbb71d0ed7b3cca573e252b2da  $B/enums-and-errors.md
3cba272ad22063a08cad6cf3c42defb73f64625f4e22a912f50c9d046d47c02a  $B/ffi.md
24129b9f709bd1864966bfdad5073460710878ff99975a082dad6ffb6ea27a13  $B/functions.md
5a7d22fe29c4fea98b8afcdf9511eaa57ac6e02c2e9894b687978c7a20f9a979  $B/generics.md
c91f2ebf22f91213f63357b7390c0c94ae092f6ae1c493ae5647d745c4ad02d2  $B/host-io.md
a2b620d0892366928940bca4f3db1112144313aad08fe6c0e1ad4bba4735e467  $B/hot-reload.md
90c19b5d4b73209050123b70c7fb07bef23486b1b53e20c4293202c2591cff93  $B/introduction.md
9cb1425cba477c7f53dd4c3f49f22bbb208111f9e554c6f2a374662631a3653e  $B/iteration.md
1d17bb2312d9f311010c8d9ae9fcf8af2054fbfb89ad693c2ea1da5d16d126cb  $B/methods.md
cc78b7fd849a620e9a084231ecbab605934fb0343b44b6088e170b02690f7cfe  $B/modules.md
1a53469519fd52f2d368640000439fac73d2e200ca11cfbf7c466b3bc4c43a40  $B/numbers.md
9e8c158c4b55b7f3ddac9bd749ad257f98962bf3fc29b7c79e1ef36deb888cea  $B/ownership.md
51794bd217f4d5ec622da43a84d96d0571a189c95e3ffa6fef3a771c43c35233  $B/packages.md
d93cdc2afc51ef22e4068335fd11306438d977d1c88db926fdefabc0eb59ea18  $B/performance.md
9b64064f3882244f56420ae7c2d078e6ccf419960c6ff30b901e430e47ded4a5  $B/records-and-vectors.md
f35144c7239610144d39be9815d4cf3a94977390ce4d5859c1f425de6d9d41b9  $B/refinements.md
a66199ef21632fd8c120b8b7c74b862412019dfa7cbe4897fd4b6d69a70ac0f7  $B/standard-library.md
e30f6f0ac2db0681f9aee24298e393a103d12c007dbb58109befcebc8fc8d6fe  $B/views.md
```

## Appendix B · Independent test logs

These are the final method-level receipts. Source hashes are listed above; machine-readable evidence remains alongside the tests on `archlinux`.

### `http_server`

```text
test_cycles (__main__.Http.test_cycles) ... 16 cycles 0 15 35081 ['anon_inode:[eventfd]', 'anon_inode:[io_uring]', 'socket'] b'live=0,0 failed=0 abandoned=0\n' b''
ok
test_drain (__main__.Http.test_drain) ... ready 37209 vg False
192 active, 24 held; fragmented body, refused during drain, 24/24 completed
ready 36831 vg False
192 active, 24 held; fragmented body, refused during drain, 24/24 completed
ready 46645 vg False
192 active, 24 held; fragmented body, refused during drain, 24/24 completed
ok
test_linear (__main__.Http.test_linear) ... no_listener_close error[E6202]: linear value must be consumed
no_stream_close error[E6202]: linear value must be consumed
double_close error[E0006]: use of moved, borrowed or partially initialized value: `listener` was moved, so it cannot be read here
ok
test_live (__main__.Http.test_live) ... 0 b'live=0,0 failed=0 abandoned=0\n' b''
ok
test_massif (__main__.Http.test_massif) ... ready 44847 vg True
Valgrind Massif page snapshots: 51 peak 626270208 bytes; 3 inherited + reactor pair matching timer-only control
ok
test_resources (__main__.Http.test_resources) ... ready 36563 vg False
socket FDs 1 1
ok
test_routes (__main__.Http.test_routes) ... ready 44317 vg False
19 non-shutdown routes incl fragmentation and 60k; shutdown with empty body
ok

----------------------------------------------------------------------
Ran 7 tests in 12.522s

OK
```

### `generic_btree`

```text
test_borrow (__main__.Tree.test_borrow) ... borrow_get error[E0008]: borrow conflicts with active access
borrow_order error[E0008]: borrow conflicts with active access
ok
test_exact (__main__.Tree.test_exact) ... exact | FILE DESCRIPTORS: 3 open (3 inherited) at exit. | in use at exit: 0 bytes in 0 blocks | total heap usage: 0 allocs, 0 frees, 0 bytes allocated | ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
ok
test_stress (__main__.Tree.test_stress) ... mode=0 n=0 height=1
mode=0 n=1 height=1
mode=0 n=4 height=1
mode=0 n=5 height=2
mode=2 n=50 height=3
mode=0 n=8192 height=8
mode=1 n=8192 height=8
mode=2 n=8192 height=7
owned key and total-order checks passed
stress_mem | FILE DESCRIPTORS: 3 open (3 inherited) at exit. | in use at exit: 0 bytes in 0 blocks | total heap usage: 0 allocs, 0 frees, 0 bytes allocated | ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
ok

----------------------------------------------------------------------
Ran 3 tests in 7.380s

OK
```

### `zero_alloc_codec`

```text
test_effect_contrast (__main__.Codec.test_effect_contrast) ... grow error[E6221]: `$no_alloc` function `main` performs a heap allocation: it calls main -> rt_new -> rt_alloc_unzeroed
guard error: cannot prove the refinement `(4 <= self.len()) && (at <= self.len() - 4)`
kind error[E0002]: `u8` has no method `Kind`
original runtime calls []
tree_control runtime calls ['rt_alloc_class', 'rt_alloc_take', 'rt_alloc_unzeroed', 'rt_alloc_unzeroed_slow', 'rt_free', 'rt_free_slab_st']
ok
test_exact (__main__.Codec.test_exact) ... exact | FILE DESCRIPTORS: 3 open (3 inherited) at exit. | in use at exit: 0 bytes in 0 blocks | total heap usage: 0 allocs, 0 frees, 0 bytes allocated | ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
strict: encode/decode alloc 0 panic 0, verifier and main alloc 0
ok
test_vectors (__main__.Codec.test_vectors) ... vectors_mem | FILE DESCRIPTORS: 3 open (3 inherited) at exit. | in use at exit: 0 bytes in 0 blocks | total heap usage: 0 allocs, 0 frees, 0 bytes allocated | ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
64 wire vectors; 400 short prefixes and capacities each; 253*2 unknown kinds
ok

----------------------------------------------------------------------
Ran 3 tests in 3.206s

OK
```

### `clib_cli`

```text
test_abi (__main__.CLI.test_abi) ... g_layout | FILE DESCRIPTORS: 3 open (3 inherited) at exit. | in use at exit: 0 bytes in 0 blocks | total heap usage: 0 allocs, 0 frees, 0 bytes allocated | ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
matching C and Grail size/alignment/offsets: b'24 8 0 8 16 20 21 22'
ok
test_binary (__main__.CLI.test_binary) ... b'empty' bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
vg0 | FILE DESCRIPTORS: 3 open (3 inherited) at exit. | in use at exit: 0 bytes in 0 blocks | total heap usage: 0 allocs, 0 frees, 0 bytes allocated | ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
b'digits' bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
b'bin' bytes=9 sum=741 min=0 max=255 crc=1015848324 fnv=1240742947121985612
vg4 | FILE DESCRIPTORS: 3 open (3 inherited) at exit. | in use at exit: 0 bytes in 0 blocks | total heap usage: 0 allocs, 0 frees, 0 bytes allocated | ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
b'large' bytes=17825792 sum=4545576960 min=255 max=255 crc=1857776997 fnv=3408065805683925797
19 independent vectors + trailing argument
ok
test_errors (__main__.CLI.test_errors) ... exit 1: b'error: usage: main FILE'
fail0 | FILE DESCRIPTORS: 3 open (3 inherited) at exit. | in use at exit: 0 bytes in 0 blocks | total heap usage: 0 allocs, 0 frees, 0 bytes allocated | ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
exit 1: b'error: cannot read file: not-here: not found'
fail1 | FILE DESCRIPTORS: 3 open (3 inherited) at exit. | in use at exit: 0 bytes in 0 blocks | total heap usage: 0 allocs, 0 frees, 0 bytes allocated | ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
exit 1: b'error: cannot read file: .: is a directory'
exit 1: b'error: cannot read file: "": not found'
exit 1: b'error: cannot read file: missing-\\xff: not found'
exit 1: b'error: cannot read file: denied: permission denied'
ok
test_rejections (__main__.CLI.test_rejections) ... no_unsafe error[E0020]: extern C call requires an unsafe block
no_layout error: an extern C out-parameter must be &mut a handle, CPtr, CMutPtr or `$c struct`
uninit error[E0006]: use of moved, borrowed or partially initialized value: `stats` holds no value yet
ok

----------------------------------------------------------------------
Ran 4 tests in 6.086s

OK
```

## Appendix C · Verbatim tester handoffs

Each block contains the complete `final_text` from the identified child, checked against its wait receipt. Byte counts and SHA-256 values refer to that exact UTF-8 string, without the surrounding fence or its separator newlines. Tester conclusions below are their own; the coordinator's ruling is in the decision and adjudication sections.

### `http_server` · `01a2c3a2-5f4b-7076-a06d-641fea8f784a`

11,552 bytes · SHA-256 `bb960e897894a4bbef8b5f35e33f4c5f41a0f83dedf080be8d9c4f0c52b9ac15`

~~~~markdown
## Handoff: PASS

Implemented and verified the standalone server at:

`/home/shulgin/grail/.work/p9-astra-t52/work/http_server/main.grl`

The work directory contains **only `main.grl`** (113 lines, 3,584 bytes). It was initially empty. All build artifacts, experiments, test scripts and logs remain under the assigned scratch directory.

SHA-256: `36dfc930ac62b15cccb0a81c4fd790cf064b088fd659f931ad1a438375613a68`

### Verification results

| Test | Result |
|---|---|
| `fmt --check` | PASS |
| `check --deny-warnings` | PASS |
| Uncached `check --deny-warnings --no-cache` | PASS |
| Native build | PASS |
| Ephemeral loopback port and immediately readable `LISTEN <port>` | PASS |
| Health, echo, unknown routes and wrong methods | PASS |
| Empty, UTF-8 and 48,000-byte echo messages | PASS |
| HTTP status, byte-accurate Content-Length, Connection: close and EOF | PASS |
| 80 concurrent clients while 32 other requests were incomplete | PASS |
| Fragmented shutdown request with 9,000-byte declared body | PASS |
| Refusal of new connections during shutdown | PASS |
| All 32 incomplete requests finishing after shutdown | PASS |
| Idle and incomplete connection cleanup | PASS |
| One-byte-at-a-time request transmission | PASS |
| Empty connections, truncated requests and header-buffer exhaustion | PASS |
| 64 client resets followed by 1,024 successful health requests | PASS |
| Graceful process exit, status 0, no stderr | PASS |

All tests ran on `archlinux` against `127.0.0.1`.

The implementation uses a shared listener borrowed by a `task_scope`, with each accepted linear stream moved into its own handler. Each handler registers `defer stream.close().ignore()` immediately. Shutdown calls `listener.shutdown()` before acknowledging the request, allowing the accept loop to terminate without cancelling sibling handlers. The listener is closed after the entire scope drains.

### Exact reproduction commands

I used the supplied environment prefix for every remote command. The final verification can be reproduced with:

```bash
export H=/home/shulgin/grail/.work/gate4-259a26402/checkout C=/home/shulgin/grail/.work/gate4-259a26402/checkout/.work/native/a969866d0e2e68092275992a/grail B=/home/shulgin/grail/.work/p9-astra-t52/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t52/tmp/http_server GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t52/tmp/http_server/cache PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" PYTHONDONTWRITEBYTECODE=1
cd /home/shulgin/grail/.work/p9-astra-t52/work/http_server || exit 1

set -e -o pipefail
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl -o "$TMPDIR/http_server" --deny-warnings
ls -A .
sha256sum main.grl

cd "$TMPDIR"
for script in verify.py drain.py cleanup.py; do
    python3 -u "$script" ./http_server
done
```

**Actual final compiler output:**

```text
    Checking [18/18] main
    Finished check in 0.10s (17 cached, 1 checked)
ok
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t52/tmp/http_server/http_server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t52/tmp/http_server/http_server in 0.24s (17 cached, 1 compiled)
```

The uncached check printed `ok`. `fmt --check` succeeded silently.

**Actual final test output:**

```text
stdout: b'LISTEN 39451\n'
b'HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok'
routes: 17 passed
b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye'
exit 0; no further output
stdout: b'LISTEN 41693\n'
held 32 incomplete requests
80 clients got distinct responses and EOF in 0.013s
b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye'
new connection refused while draining
32/32 held requests finished after shutdown
exit 0; no further output
stdout: b'LISTEN 35797\n'
idle and incomplete closed after 2.502s
exit 0; no further output
stdout: b'LISTEN 40695\n'
one-byte sends: OK
empty, truncated headers/body, full buffer without complete headers: closed
64 early resets, then 1024 successful health requests
exit 0; no further output
```

The scratch directory retains `verify.py`, `drain.py`, `cleanup.py`, the original draft `v1.grl`, formatted intermediate `candidate.grl`, final copy `final.grl`, binaries and compiler/test logs including `final.check`, `final.build`, `final.uncached` and `final.tests`.

## Complete friction report

**No Grail compiler errors, warnings, runtime aborts, failed server tests or required language workarounds occurred.** The first complete draft passed the compiler check on its first attempt. I did encounter the following discovery questions, implementation choices and two unrelated orchestration mistakes.

### 1. Choosing the networking API — **none**

Initially needed to determine which of `socket`, `net` and capability-based networking to use.

Resolved directly by `$B/standard-library.md:77–89`, which explicitly recommends `socket` for ordinary new TCP servers and explains why `net` is unsuitable for graceful shutdown. Lines 98–118 provide the precise signatures, ephemeral-port behavior and shutdown semantics.

No misleading documentation or API problem encountered.

### 2. Shutting down a blocked accept without cancelling handlers — **none**

This was the main concurrency concern. Cancelling the entire task scope would risk interrupting outstanding responses.

`$B/concurrency.md:462–488` contains an almost exact implementation pattern for this task, particularly lines 473–481. `$B/standard-library.md:114–118,128–133` explains the distinction between shutdown and closing the descriptor. `$H/docs/reference.md:1366–1375` confirms that the scope waits for tasks even if their handles are dropped.

The documented pattern worked without modification to its ownership model. The paused-request test verified its runtime behavior.

### 3. Explicit stdout flushing — **none**

The brief explicitly required a flushed readiness message, so I initially looked for a stdout flush operation.

`$B/standard-library.md:438–439` explicitly states that `print` and `println` use unbuffered `write(2)` and require no explicit flush. The test read the readiness announcement through a pipe before making any connections.

No workaround needed.

### 4. Parsing HTTP as bytes rather than text — **none**

Needed to establish whether byte views supported splitting, prefix removal, comparison, numeric parsing and raw response formatting without converting the whole request to UTF-8 text.

The relevant documentation was:

- `$B/bytes-and-text.md:138–153`: byte and text methods.
- `$B/bytes-and-text.md:206–212`: borrowed pieces and byte/text conversions.
- `$B/bytes-and-text.md:228–235`: raw bytes in `[]u8.write_fmt`.
- `$H/docs/reference.md:219–225`: `find`, `split_once`, `strip_prefix`, `trim` and `parse_u64`.

These methods worked as documented, including the borrowed byte slices returned from `split_once`. No compiler friction.

### 5. Handling slow or fragmented clients during shutdown — **none**

A single read would not reliably capture a complete request, and an indefinite read could hold the process open during graceful shutdown.

`$B/concurrency.md:520–522` specifically warns about idle clients holding shutdown open. `$B/standard-library.md:91–95,249–262` documents timed reads and monotonic elapsed milliseconds.

I implemented a total 2,500 ms read budget per request rather than restarting a full timeout on every byte. This was an application design choice, not a Grail workaround.

### 6. Formatting changes — **none**

The first draft was valid but had two long constructs requiring canonical wrapping: the response f-string call and `consume_body` signature.

Commands, from scratch after the supplied prefix:

```bash
cd "$TMPDIR" || exit 1
cp v1.grl candidate.grl
"$C" fmt candidate.grl
"$C" fmt --check candidate.grl
diff -u v1.grl candidate.grl
```

Formatter output:

```text
formatted candidate.grl
```

The formatter wrapped both constructs correctly. The `diff` naturally found differences; this was expected, not a failed check. Subsequent formatting verification succeeded.

Reference: `$H/docs/style.md:25–26`, `$B/cheatsheet.md:168`.

### 7. First-draft cleanup and simplification — **none**

My initial body-consumption loop had a redundant success branch, and delimiter overlap used a manual conditional subtraction. Neither caused a compiler or runtime failure.

I simplified these using `left.min(scratch.len())` to limit the final body read and `used.saturating_sub(3)` to calculate the delimiter scan offset. These are documented at `$H/docs/reference.md:494–500`.

The initial check command was:

```bash
cd "$TMPDIR" || exit 1
"$C" check v1.grl --deny-warnings
```

Actual output:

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
    Finished check in 1.72s (9 cached, 9 checked)
ok
```

The refinements also checked and passed all tests.

### 8. SDK session-title error — **none** (my orchestration mistake)

I attempted the following SDK operation in a non-top-level session:

```python
borg.update_session_title(title='Grail HTTP server · graceful shutdown')
```

It returned:

```text
borg_sdk.BorgError: only a top-level session can change its own title
```

The accompanying documentation read had not executed, so I repeated that remote read separately. No title was changed, and this did not involve Grail or affect the implementation.

### 9. Python wrapper escape warning — **none** (my orchestration mistake)

One SDK wrapper string containing a ripgrep expression used `\?` in a non-raw Python string. The wrapper emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\?" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\?"? A raw string is also an option.
```

The remote documentation search still succeeded. I used raw Python command strings subsequently. This was not a Grail diagnostic.

## Scope and remaining limitations

The delivered server implements the requested routes and connection behavior, not a general-purpose HTTP library. Its deliberate boundaries are:

- Maximum request header buffer: 64 KiB.
- Total request read budget: 2.5 seconds; response write budget: 2 seconds.
- One request per connection, always closed after responding.
- Echo returns the path suffix without percent-decoding and excludes the query string.
- Explicit Content-Length request bodies are consumed; chunked transfer decoding and `Expect: 100-continue` handling are not implemented.
- Malformed, incomplete or oversized requests may be closed without a response.

I verified linear ownership through successful compiler checking and exercised connection cleanup through repeated requests, disconnects, resets and successful shutdown. I did not perform independent descriptor-count or memory profiling, so I do not claim a separate dynamic leak proof.

**Overall Grail newcomer assessment:** unusually straightforward for a concurrent server involving linear resources. The public networking and concurrency documentation covered the essential implementation directly. I found no reproducible Grail bug, poor compiler message, misleading documentation or task-blocking language limitation.
~~~~

### `generic_btree` · `01a2c3a2-5f7c-7537-b3ff-2d2eaa74c1bd`

6,857 bytes · SHA-256 `eac24b89db11dc068cd4ac05be6a04fa34194c3fd0ee6285a770b09ade7e8b07`

~~~~markdown
## Delivered

`/home/shulgin/grail/.work/p9-astra-t52/work/generic_btree/main.grl`

**All requirements passed.** The work directory contains only `main.grl` (186 lines, 5,068 bytes). All experiments, compiler logs and binaries remain in the assigned scratch directory.

The implementation is a genuine order-five B-tree, with recursive nodes, median promotion, cascading splits, root growth, replacement of existing values, borrowed lookups and an in-order traversal returning borrowed keys. It uses natural `<` and `==` operators on generic `K: order::Ord`, without manual comparison helpers or extra `Copy` bounds.

### Verification

| Test | Result |
|---|---|
| `fmt --check` | Pass |
| Uncached check with warnings denied | Pass |
| Native build | Pass |
| Release build | Pass |
| 50 prescribed numeric insertions and five overwrites | Pass |
| All numeric lookups and strictly sorted traversal | Pass |
| 10 out-of-order string insertions, lookups and traversal | Pass |
| Empty tree and absent-key lookups | Pass |
| Exact stdout, empty stderr, exit 0 | Pass |

Actual stdout, byte-for-byte verified including the final newline:

```text
OK u64=50 str=10 sorted=true
```

### Additional stress tests

I independently tested ascending, descending and permuted insertions of 4,096 numeric keys each, followed by replacement of every value. The structural audit checked occupancy bounds, child counts and equal leaf depths. I also tested 1,000 owned string keys with owned string values.

```text
mode=0 size=4096 height=7
mode=1 size=4096 height=7
mode=2 size=4096 height=7
owned keys and values: size=1000 height=6
exit=0
```

A separate floating-point test checked the documented distinction between IEEE equality and total ordering of NaN keys:

```text
count=2 nan=45 zero=8 first=true new=true replaced=true
exit=0
```

## Friction report

### 1. Empty-vector constructor spelling — **doc**

**Reference:** `$B/records-and-vectors.md:54`

The text says:

> `[]T` creates an empty vector

That conflicts with `$H/docs/reference.md:176–178`, which correctly specifies `[]T()` or context-typed `[]`.

I noticed the discrepancy while determining how to initialize empty nodes. The implementation already used context-typed `[]`, so this did not break the tree. I separately reproduced the misleading spelling.

Reproducer, retained as `$TMPDIR/empty.grl`:

```grl
fn main() {
    values := []u64;
    assert(values.is_empty());
}
```

Command after the prescribed environment prefix:

```sh
cd "$TMPDIR" || exit 1
"$C" check empty.grl --deny-warnings
```

Actual compiler output:

```text
error: vector literal needs `()` for empty (e.g. `[]u8()`), `[...]` for elements, or `::with_capacity(n)`
 --> empty.grl:2:20
  |
2 |     values := []u64;
  |                    ^

    Checking [4/4] main
      Failed main in 0.01s
```

Exit 1.

Corrected reproduction:

```sh
sed 's/\[\]u64;/[]u64();/' empty.grl > with_parens.grl
"$C" check with_parens.grl --deny-warnings
```

```text
    Checking [4/4] main
    Finished check in 0.01s (3 cached, 1 checked)
ok
```

Exit 0. The compiler diagnostic itself is excellent. Recommended fix: change the rendered book wording to **`[]T()` creates an empty vector**.

### 2. Generic borrowing and traversal syntax — **none**

These were unfamiliar as a newcomer, but the documentation provided sufficient guidance:

- `$B/generics.md:72–80` — generic constructor specialization.
- `$B/generics.md:237–248` — borrowed comparison operators, inherited equality and NaN ordering.
- `$B/records-and-vectors.md:44–47` — recursive vector-backed nodes without boxes.
- `$B/records-and-vectors.md:65–72` — insertion, removal and `split_off`.
- `$B/ownership.md:296–314` — explicit traversal lifetime, recursive accumulator and dereferencing vector-held references.
- `$B/bytes-and-text.md:36–38` — borrowed string keys in generic containers.

The first complete tree draft passed compilation and execution without any Grail errors or warnings. No ownership workaround, manual comparison dispatch or compiler-specific implementation detour was necessary.

### 3. SDK session-title attempt — **none**, my orchestration mistake

Before the first remote command, I attempted:

```python
borg.update_session_title(title='Grail generic B-tree blind test')
```

The SDK rejected it:

```text
borg_sdk.BorgError: only a top-level session can change its own title
```

I omitted that call and continued. No remote command ran during the failed attempt. This was unrelated to Grail.

### 4. Python wrapper escape warning — **none**, my orchestration mistake

A documentation-search command assembled using a non-raw Python string containing regex `\.` produced:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The remote search succeeded. I used raw Python strings for subsequent regex-containing command bodies. This was unrelated to Grail.

**No other friction encountered.** In particular, I observed no Grail compiler bugs, implementation limitations, misleading compiler diagnostics, formatter failures or runtime failures.

## Reproduction commands

All shell commands were executed remotely through `borg.exec(...,host="archlinux")` with the exact supplied four-line environment prefix. The following are the command bodies after that prefix.

Final verification:

```sh
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/final"
"$TMPDIR/final" > "$TMPDIR/final.out" 2> "$TMPDIR/final.err"
test ! -s "$TMPDIR/final.err"
cmp "$TMPDIR/expected" "$TMPDIR/final.out"
cmp "$TMPDIR/main.grl" main.grl
```

Final check output:

```text
ok
```

Final build output:

```text
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t52/tmp/generic_btree/final (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t52/tmp/generic_btree/final in 0.13s (12 cached, 1 compiled)
```

The formatter check and both `cmp` commands succeeded silently.

Scratch verification commands:

```sh
cd "$TMPDIR" || exit 1
"$C" check draft.grl --deny-warnings
"$C" build draft.grl --deny-warnings -o draft
./draft
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" build main.grl --release --deny-warnings -o release
./release
"$C" build stress.grl --deny-warnings -o stress
./stress
"$C" build float.grl --deny-warnings -o float
./float
```

The final release source was byte-identical to the delivered file. Its build completed in 2.60 seconds with 13 modules compiled and no warnings.

All reproducer sources and captured build/check logs remain under `/home/shulgin/grail/.work/p9-astra-t52/tmp/generic_btree`. No handoff file, binaries or auxiliary sources were placed in the work directory.
~~~~

### `zero_alloc_codec` · `01a2c3a2-5f84-78ae-b91e-dffffb7c4583`

11,977 bytes · SHA-256 `976e312b739d4120d48d427e13fc2608ddc2a1e66357557ae0750f4295a0185f`

~~~~markdown
## Result: PASS

Delivered `/home/shulgin/grail/.work/p9-astra-t52/work/zero_alloc_codec/main.grl` on `archlinux`.

The work directory contains only `main.grl` (3,223 bytes, 121 lines). It was initially empty. All experimental sources, executables, logs and compiler caches are confined to the assigned scratch directory.

**Actual program stdout**, verified byte-for-byte, including the final newline:

```text
OK roundtrip=3 errors=4
```

Exit status: **0**. Runtime stderr was empty.

### Implementation

- Implemented all three requested enums and both exact `$no_alloc` codec signatures.
- Used `Kind::from_u8(raw)` for checked discriminant conversion.
- Used the built-in big-endian byte-slice load/store methods.
- Checked output capacity before writing any bytes and input length before reading each field.
- Verified all three round trips through a stack-allocated `[64]u8`, including independent expected wire-byte comparisons and structural packet equality.
- Verified all four requested error cases, including the precise `BadKind(99)` payload.
- Applied `$no_alloc` to the verification helpers and `main` as well as the codec.

The wire layout is:

| Variant | Layout | Bytes |
|---|---|---:|
| Ping | `01` + big-endian u32 | 5 |
| Data | `02` + big-endian u32 + big-endian u16 + u8 | 8 |
| Ack | `03` + big-endian u32 + boolean byte | 6 |

### Verification

| Check | Result |
|---|---|
| First-draft compiler check | PASS |
| Formatter and `fmt --check` | PASS |
| `check --deny-warnings` | PASS |
| `check --strict-refinements` | PASS |
| Native default build and execution | PASS |
| Checked interpreter execution | PASS |
| Native release build and execution | PASS |
| Exact stdout comparison | PASS |
| Additional scratch boundary tests, release | PASS |
| Additional scratch boundary tests, interpreter | PASS |

The first draft passed compilation without any source corrections. Its contents also matched the formatted version byte-for-byte.

The separate scratch test, `edges.grl`, additionally exercised:

- Every truncated prefix of each packet kind.
- Every undersized output length for each packet kind, checking that the destination remained unchanged.
- Exact-fit output slices and an untouched sentinel byte beyond the packet.
- Decoding with trailing padding.
- Zero and maximum integer values.
- The false Ack encoding.
- All 253 undeclared kind bytes, with both one-byte and eight-byte inputs.

Both executions printed `boundaries OK` and exited 0.

### Exact reproduction commands

All shell commands were executed remotely through `borg.exec(..., host="archlinux")`, beginning with the following prefix:

```sh
export H=/home/shulgin/grail/.work/gate4-259a26402/checkout C=/home/shulgin/grail/.work/gate4-259a26402/checkout/.work/native/a969866d0e2e68092275992a/grail B=/home/shulgin/grail/.work/p9-astra-t52/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t52/tmp/zero_alloc_codec GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t52/tmp/zero_alloc_codec/cache PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" PYTHONDONTWRITEBYTECODE=1
cd /home/shulgin/grail/.work/p9-astra-t52/work/zero_alloc_codec || exit 1
```

The following commands reproduce the final work-directory verification after that prefix:

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --deny-warnings --strict-refinements --report effects
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/release"
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/want"
"$TMPDIR/release" > "$TMPDIR/release.out" 2> "$TMPDIR/release.err"
cmp "$TMPDIR/want" "$TMPDIR/release.out"
test ! -s "$TMPDIR/release.err"
cat "$TMPDIR/release.out"
ls -la .
```

The additional scratch verification commands were:

```sh
cd "$TMPDIR" || exit 1
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --report effects
"$C" check main.grl --deny-warnings --strict-refinements
"$C" build main.grl --deny-warnings -o codec
./codec > out
"$C" run main.grl --check > checked.out 2> checked.err
cmp first.grl main.grl
"$C" fmt edges.grl
"$C" check edges.grl --deny-warnings
"$C" build edges.grl --release --deny-warnings -o edges
./edges
"$C" run edges.grl --check
```

The initial compiler check produced:

```text
    Checking [4/7] bytes
    Checking [5/7] order
    Checking [6/7] ops
    Checking [7/7] main
    Finished check in 0.12s (3 cached, 4 checked)
ok
```

The final work-directory check and release compilation produced:

```text
ok
    Finished check in 0.00s (7 cached, 0 checked)
   Compiling [7/7] main
     Linking /home/shulgin/grail/.work/p9-astra-t52/tmp/zero_alloc_codec/release (7 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t52/tmp/zero_alloc_codec/release in 0.54s (6 cached, 1 compiled)
```

`fmt --check` succeeded silently.

### Allocation evidence

The actual compiler effects report was:

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::encode -> &[u8]::store_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::encode -> &[u8]::store_u16_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> &[u8]::load_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> &[u8]::load_u16_be (inferred, not declared) [4 callers]
published summaries: non-std modules (computed effects, format 31; 0 = absent, 1 = may happen; execution = hazard bitmask, nondeterministic = reason code)
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::expect_error: template promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via roundtrip promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 16 nondeterministic 4 panic-via rt_print_seq block-via rt_print_seq promises no_alloc
  main::Packet::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
  main::CodecErr::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
```

Both codec functions have **`alloc 0` and `panic 0`**. The verification functions intentionally contain assertions and invariant checks. Their reported panic possibilities are expected, not observed runtime failures.

This is compiler-checked allocation evidence, not an independent runtime heap-profiler measurement.

## Candid newcomer friction report

**Overall primary category: `none`.** I encountered no Grail compiler errors, warnings, runtime failures, incorrect results, formatter problems, or documentation contradictions. There were a few points requiring documentation lookup and two unrelated SDK-orchestration mistakes, detailed below.

### 1. Finding the big-endian API — `none`

Initially I did not know whether I would need to implement byte shifting manually or import a byte-processing module. Searching the permitted documentation resolved this immediately.

Exact discovery command after the environment prefix:

```sh
rg -ni 'endian|read_be|write_be|to_be|from_be' \
  "$B"/*.md \
  "$H"/docs/{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md
```

Relevant references:

- `$B/cheatsheet.md:151`
- `$B/bytes-and-text.md:249–262`
- `$H/docs/reference.md:190–203`

The documented `store_u32_be`, `store_u16_be`, `load_u32_be`, and `load_u16_be` methods worked directly without explicit imports. The length guards also satisfied strict refinement checking.

No workaround or diagnostic.

### 2. Stack arrays versus heap vectors — `none`

As a newcomer, the distinction between array syntax and vector syntax was important to establish before writing the verification helper. An untyped repeat literal would not meet the allocation requirement.

The decisive reference was `$B/cheatsheet.md:148`, which gives the exact `[64]u8` stack-array example. Also relevant:

- `$H/docs/reference.md:163–179`
- `$B/views.md:47`
- `$B/collections.md:333–343`
- `$B/bytes-and-text.md:245–247`

The following worked as documented:

```grl
mut buf: [64]u8 = [0; 64];
```

I used `&mut buf[..]`, `&mut buf[..1]`, and `b""` rather than attempting a zero-length fixed array.

No failed experiment or misleading documentation.

### 3. Borrowed enum destructuring and result handling — `none`

I needed to establish whether matching `&Packet` would produce borrowed scalar payloads requiring explicit dereferences, and whether result failures required separate handling.

References:

- `$B/enums-and-errors.md:219–227`
- `$B/enums-and-errors.md:473–483`
- `$B/enums-and-errors.md:550–559`
- `$H/docs/reference.md:262–279`
- `$H/docs/reference.md:516–551`

The documentation correctly explained that shared-reference matching copies concrete scalar payloads, and that results must explicitly handle failure alternatives.

The following approaches worked on the first attempt:

```grl
kind := Kind::from_u8(raw) ?? return CodecErr::BadKind(raw);
```

```grl
match result {
    Ok(_) => assert(false),
    Err(err) => assert(err == expected),
}
```

Structural equality derived successfully for both payload-bearing enums, as described in `$H/docs/reference.md:772–790`.

No workaround or diagnostic.

### 4. Wire-format details left implicit by the task — `none`

`TASK.md:4–6` specifies the types and big-endian requirement but does not explicitly define boolean validation, whether extra bytes are allowed, or whether the Data `len` field implies an additional variable payload.

I used these interpretations:

- Serialize declared fields only; Data has no undeclared payload.
- Encode boolean values as `0` or `1`; decode nonzero as true.
- Accept trailing bytes after a complete packet.
- Report an unknown kind immediately, even when the remaining header is absent.
- Do not partially modify an undersized output buffer.

These are interpretation choices, not Grail defects. There is no requested error variant specifically for a noncanonical boolean or trailing data.

### 5. SDK session-title attempt — `none` (my orchestration mistake)

Before the enum documentation read, I attempted the SDK operation:

```python
borg.update_session_title(title='Grail zero-allocation packet codec')
```

It returned:

```text
borg_sdk.BorgError: only a top-level session can change its own title
```

The documentation-read operation sharing that SDK invocation did not execute. I repeated the remote read without the title operation, successfully. No Grail command failed, no title was changed, and no project file was affected.

### 6. Python wrapper escape warning — `none` (my orchestration mistake)

One SDK wrapper invocation used an ordinary Python triple-quoted string containing a shell regular expression with `\[`.

The SDK runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\[" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\["? A raw string is also an option.
```

The remote documentation search itself succeeded. I used raw Python command strings for subsequent regular expressions. This was unrelated to Grail and required no change to the implementation.

### Final assessment

The public documentation was sufficient for this task, particularly the cheatsheet, enums-and-errors chapter, byte-order API descriptions, and effects reference. All relevant language features composed successfully without compiler-specific workarounds.

**No unresolved Grail issues. No additional files in the work directory.**
~~~~

### `clib_cli` · `01a2c3a2-5f8c-72af-9dbb-2a97f9e7d547`

8,784 bytes · SHA-256 `7decf6f65a607038ea0169f059b851fd895318edec9a08622ebc4a1810b1b587`

~~~~markdown
## Delivery: PASS

Implemented and verified `/home/shulgin/grail/.work/p9-astra-t52/work/clib_cli/main.grl` on `archlinux`.

The work directory contains exactly:

```text
libmini_crc.a
main.grl
mini_crc.h
```

Both supplied inputs passed their original SHA-256 checks. All test fixtures, executables, scripts, logs and compiler caches are under the assigned scratch directory.

### Implementation

The 31-line program:

- Declares `$c struct MiniStats` matching all six fields in `mini_crc.h`, including padding.
- Declares all three foreign functions against `libmini_crc.a`.
- Uses `env::arg_bytes(1)` to preserve arbitrary Unix filename bytes.
- Uses recoverable `fs::read` and `fn main() -> !()` for error reporting.
- Calls `mini_stats`, checks its return status, and calls `mini_fnv1a64`. It uses the CRC already computed by `mini_stats`.
- Prints all six requested values in unsigned decimal.

The first implementation compiled successfully. The formatter adjusted the long `println` layout; no Grail source corrections were necessary.

## Verification

All commands below were run remotely with the exact environment prefix in the request.

Initial scratch compilation:

```sh
cd "$TMPDIR"
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/main"
```

The initial formatter reported `formatted main.grl`. The initial check and build completed with:

```text
Finished check in 1.51s (7 cached, 10 checked)
Finished /home/shulgin/grail/.work/p9-astra-t52/tmp/clib_cli/main in 1.55s (7 cached, 10 compiled)
```

Final uncached verification from the delivery directory:

```sh
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/uncached"
bash "$TMPDIR/verify.sh" "$TMPDIR/uncached"
sha256sum -c "$TMPDIR/input.sha256"
ls -A
```

Compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t52/tmp/clib_cli/uncached
    Finished /home/shulgin/grail/.work/p9-astra-t52/tmp/clib_cli/uncached in 1.96s (1 compiled)
```

No compiler errors or warnings. Formatting check passed.

### Functional results

**13 successful invocation tests and six error-path tests passed**, both with the default cached build and the uncached build.

Success cases used independently computed Python reference values on `archlinux`, with `zlib.crc32`, explicit FNV-1a 64-bit arithmetic, and byte statistics. Comparisons included exact stdout, its terminating newline, exit status, and empty stderr.

Coverage included empty input, ASCII, embedded NULs, high bytes, all 256 byte values, single-byte input, filenames containing spaces, UTF-8 filenames, non-UTF-8 filenames, leading-dash filenames, multiblock data, a 17 MiB input exceeding 32-bit byte-sum capacity, and an additional command-line argument.

Representative actual output:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=5 sum=511 min=0 max=255 crc=548648832 fnv=15958281680487647492
bytes=17825792 sum=4545576960 min=255 max=255 crc=1857776997 fnv=3408065805683925797
```

All error cases exited **1**, with empty stdout and the following stderr respectively:

```text
error: usage: main FILE
error: cannot read file: missing: not found
error: cannot read file: .: is a directory
error: cannot read file: "": not found
error: cannot read file: missing-\xff: not found
error: cannot read file: denied: permission denied
```

No aborts or crashes occurred.

Complete reproducible test material is retained in scratch:

- `$TMPDIR/verify.sh` — fixture generation, independent expected results and assertions.
- `$TMPDIR/final.sh` and `$TMPDIR/final.log` — default verification.
- `$TMPDIR/uncached.sh` and `$TMPDIR/uncached.log` — uncached verification.
- `$TMPDIR/input.sha256` — original input checksums.

To repeat the final suite after the prescribed environment prefix:

```sh
bash "$TMPDIR/uncached.sh"
```

## Newcomer friction report

### Grail-specific observations

**1. C pointer-plus-length representation — category: none.**

Initially I needed to establish whether `const uint8_t *data, size_t len` required two explicit Grail parameters or a single byte view. The documentation answered this directly.

- `$H/docs/ffi.md:49–50,71–86` explains the two-word ABI and includes a particularly relevant `mini_crc32` example.
- `$H/docs/ffi.md:225–232` confirms owned byte-vector auto-borrowing.
- `$H/docs/ffi.md:21–26` explains relative static archive resolution.

The single-view declarations worked without casts, manual pointers, allocation, or a C shim. No misleading guidance encountered.

**2. Struct out-parameter initialization — category: none.**

The distinction between zeroed storage and an initialized value needed attention because the C function fills a struct.

- `$B/ffi.md:46–52,122–131` provides the relevant pattern.
- `$H/docs/ffi.md:369–397,472–478,501–513` specifies layout and initialization.
- `$H/docs/reference.md:1568–1574` confirms that `unsafe` blocks yield values.

The following worked directly:

```grl
mut stats: MiniStats;
status := unsafe { mini_stats(data, &mut stats) };
```

No compiler friction.

**3. Recoverable file I/O and argument handling — category: none.**

There were several possible entry-point and file-reading APIs. The rendered chapter clearly distinguishes them.

- `$B/host-io.md:20–37` explains raw arguments and fallible `main`.
- `$B/host-io.md:61–66` explicitly warns that `host::read_file` aborts on failure and recommends `fs::read`.
- `$B/host-io.md:119–138` gives a recoverable CLI example.
- `$H/docs/reference.md:999–1016,1679–1687` documents `.context`, stderr reporting, status 1, raw path arguments, and preservation of paths in filesystem errors.

I chose:

```grl
path := env::arg_bytes(1).context("usage: main FILE")?;
data := fs::read(path).context("cannot read file")?;
```

This worked exactly as documented, including non-UTF-8 paths, directory inputs, and permission errors. No workaround was needed.

**4. Formatting and unsigned output — category: none.**

The formatter broke the long output expression across lines automatically. F-string interpolation printed `u8`, `u32`, and `u64` correctly without explicit conversion, including FNV results above the signed 64-bit maximum.

Relevant reference: `$H/docs/style.md:499–504`.

### Transient issues outside Grail

**5. My shell test harness mishandled a leading-dash filename — category: none (tester mistake).**

The program successfully read `-dash`, but my first expected-output comparison invoked:

```sh
diff -u "$expected" stdout
```

With `expected=-dash.expected`, the exact output was:

```text
diff: invalid option -- '.'
diff: Try 'diff --help' for more information.
```

Exit status was 2. This was not a compiler or generated-program failure.

Reproduction after the prescribed prefix:

```sh
cd "$TMPDIR/cases"
"$TMPDIR/uncached" -dash >stdout
diff -u -dash.expected stdout
```

Correction:

```sh
diff -u -- "$expected" stdout
```

The complete suite passed after this correction. The original failure log is retained at `$TMPDIR/before-fix.log`.

**6. Python SDK command-string escaping — category: none (tester mistake).**

An orchestration string containing a regular expression with `\(` used an ordinary Python triple-quoted string rather than a raw string. The SDK runtime emitted:

```text
SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote documentation search still succeeded. I used raw Python command strings subsequently. This was unrelated to Grail.

**7. Session-title operation unavailable — category: none (orchestration context).**

An attempted SDK metadata operation:

```python
borg.update_session_title(title='Grail CLI for mini_crc checksums')
```

returned:

```text
borg_sdk.BorgError: only a top-level session can change its own title
```

I omitted that operation and repeated the intended remote documentation read. No title was changed, and there was no impact on the implementation.

### Overall assessment

**Primary Grail category: none.** I encountered no Grail compiler bugs, poor diagnostics, missing documentation, misleading documentation, or blocking language limitations for this brief. The supplied public FFI and host-I/O documentation was sufficient to get a working implementation on the first attempt.

The delivered program reads the complete file into memory, as appropriate for the supplied one-shot checksum APIs. The largest tested file was 17 MiB; I did not test memory exhaustion or multi-gigabyte inputs.
~~~~
