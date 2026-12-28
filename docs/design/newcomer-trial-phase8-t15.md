# Gate 5 · Phase 8 newcomer trial 15 · 2026-12-28

**NOT CLEAN. Official grader 4/4 PASS. Streak 0/2. Stop before Trial 16.** No T16 testers were started. The parent was notified. Two successive clean trials are still required under `docs/design/design-completion.md:335,353`; successful retests are not new trials.

| Task | Official | `fmt --check` | `check --deny-warnings --no-cache` | Counted observations |
|---|---|---|---|---|
| `clib_cli` | PASS | exit 1, line 32 wrapping only | PASS | D1 |
| `generic_btree` | PASS | PASS | PASS | D2 |
| `zero_alloc_codec` | PASS | PASS | PASS | D3, P1 |
| `http_server` | PASS | PASS | PASS | D4, D5, D6, B1/L1, P2 |

**Trial counts:** 6 documentation failures, 1 forced limitation (L1), 1 compiler bug (B1), 0 runtime bugs, 2 poor messages. **Nine distinct trial findings:** B1 and L1 are the same rejection, counted for the bug and for the forced workaround, not two independent defects. No other limitation failure. P2 is a separate failure of the diagnostic, not another rejection. An additional poor message found only in the coordinator's control is recorded below as A1, not attributed to a newcomer. The gate fails even on documentation alone.

## Independence and environment

- Independent coordinator `01a2bd9c-2b46-7028-904a-9dd0f9b83866`, authorized by owner decision `2yes` (2026-12-28); see also design-completion line 351. Coordinator and testers: `openai/gpt-6.3-astra`, effort `max`, speed `standard`. **Zero fallback observed in Borg**. All four fresh sessions launched concurrently, no follow-ups or coaching. One user message (exact assigned brief and procedural/environment restrictions) and one final answer per tester; all completed. All four initial delivered messages compared equal to the intended messages, containing the verbatim decoded `brief` strings from `tests/design-completion/newcomer-p5/tasks.json`.
- Evidence: spawn receipts, `wait_agent`, 8 sets of `inspect_agent` observations including completion, and review of the tester journals of Borg events (60 tool calls, no provider/model change, reconfiguration, delegation or extra input). This is verification at Borg's reported session level, not hidden provider telemetry. See `receipts/launch.json`, `trial.json`, `waits.json`, `prompts.json` under this trial root. Tool calls used workspace-prefixed `borg.exec` on `archlinux`; no grader, prior solution or implementation-source access by testers. The docs whitelist was `book/`, `docs/reference.md`, `docs/ffi.md`, `docs/authority.md`, `docs/style.md`, `docs/testing.md`, `docs/packages.md`, `docs/diagnostics.md`, `docs/contracts-guide.md`, `docs/deliberate-limits.md`.

| Session | Borg ID | First–last journal event (UTC) | Tool calls |
|---|---|---|---:|
| `t15-clib_cli` | `01a2bd9d-1c87-73fa-b6f8-21315ca4e28a` | 17:05:20.010–17:07:48.748 | 11 |
| `t15-generic_btree` | `01a2bd9d-1c9a-79ab-88b6-d0755f48183f` | 17:05:20.029–17:08:46.859 | 14 |
| `t15-zero_alloc_codec` | `01a2bd9d-1ca8-7aab-8858-c947d9a8b7c7` | 17:05:20.043–17:08:44.390 | 14 |
| `t15-http_server` | `01a2bd9d-1cb4-720a-beb1-59b0ba5a4b02` | 17:05:20.055–17:10:33.962 | 21 |

- Only paired peer `archlinux`, `SDL_AUDIODRIVER=dummy`. Read-only `GRAIL_HOME=/home/shulgin/grail/.work/gate4-424e98b66/checkout` at `424e98b66930ba9bccb05539e12b82dcc47f3bab`. Dev `GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail`, SHA-256 `b29d85bce74f6ac117e8b1f5c417c129d5ab988419eb3d7a3b88b6d202fd512f`. Pin verified before staging, at grading and after audit. All work outside the checkout: `/tmp/p9-astra-t15-<task>` with isolated `tmp/` and `cache/`; CLI had only the header and prebuilt archive in addition, built with `cc -O2 -c` and `ar rcs` using the pinned fixture. Object staged outside its workspace. See `receipts/setup.sh` and pin/setup receipts below.
- After all four finished, copied only `main.grl` and `friction.md` to `/tmp/p9-astra-t15/graded/<task>/`. No formatting, patching or second submissions. Official grader and both supplemental commands ran once on each copy. Raw streams, statuses, paths, timestamps and file hashes follow. `receipts/grading.py` contains the exact procedure. A peer send for the session metadata briefly failed before the grading copies existed; checked the remote directory and retransmitted the metadata. No graded command was retried or moved to another host.
- Adjudication: count real doc errors and absent signatures even if resolved, limitations that were undocumented or forced a change, incorrect compiler/runtime behavior, and unhelpful or misleading diagnostics. Attribute tester errors separately without waiving bad secondary messages. The numbered journal references below are line numbers within the original files. `book/chapters/` is abbreviated to the chapter filename.

## Counted findings

### Documentation (6)

**D1 · CLI §02, L22 — FFI calls are unsafe by default, not without exception.** `docs/ffi.md:598,611–616` requires `unsafe` for every foreign call and says going without it is an error. The same document at 234–249 shows a `$safe extern "C"` declaration and explicitly permits unguarded calls. `replay/safe.grl` passes; removing `$safe` alone gives E0020 with a hint naming that very exception. Qualify the blanket rule. The tester correctly kept the pointer-reading calls inside `unsafe` and built on the first attempt. That does not erase the contradiction.

**D2 · B-tree L20–30,64,280 — optional predicate receiver/ownership signature missing.** `enums-and-errors.md:228–232` lists `is_none`/`is_some` by name. `numbers.md:36` shows one call on a temporary, `docs/style.md:223` mentions `is_none()` and the optional reference section does not give the binding semantics. A search of the full allowed corpus found no receiver/return signature explaining whether they consume `T?`. The tester had to check empirically whether `old.is_none()` followed by `return old` works for `V?` containing a move-only value. It does (graded `generic_btree/main.grl:109–118`, including `string`). State the non-consuming behavior, boolean result and receiver spelling for both. This is one missing predicate-family contract, not a bug in the tree.

**D3 · Codec §02, L16–32 — byte-order helper signatures missing.** `docs/reference.md:185–188` compresses names to e.g. `store_u32_le`/`_be`, gives width/bounds but no typed call signature or argument order. `bytes-and-text.md:130–134` and `cheatsheet.md:41` rescue parameter order and actual spelling, but not a full typed signature. The problem is not a missing Rust synonym. Give searchable examples such as `load_u32_be(&self, at: u64) -> u32` and `store_u32_be(&mut self, at: u64, value: u32) -> ()` with the analogous widths/endian forms. `replay/byte_order.grl` verifies those types and order; after submissions the coordinator also checked `lib/bytes.grl:139,150,161,172`. There was no packing workaround or allocation failure.

**D4 · HTTP §1, L18–20 — shutdown guidance reads as mandatory polling.** `standard-library.md:122–124` says a loop that must notice a shutdown request calls `accept` with a short timeout. Its own lines 109–113 describe immediate listener shutdown, and `concurrency.md:329–339` explicitly makes polling an alternative. Qualify the first direction as the flag-only case. A blocking `accept(0)` was woken with `listener.shutdown()` and the server drained without flag polling. Also distinguish the generic `Err(io::Error)` wake on socket shutdown from the specified `Cancelled` on task cancellation. No portable specific OS error variant is promised; the instruction to handle `Err` exists, so no separate missing-variant failure. This is a wording/scope issue, not a polling limitation.

**D5 · HTTP §2–2a, L26–56 — false raw-byte stdout advice.** `docs/style.md:490–492` says `println` to stdout takes raw bytes. `bytes-and-text.md:105–117` says it is text-only and distinguishes `write_fmt` on `[]u8`. With `b := b"echo";`, both `println(f"{b}")` (tester) and `println(b)` (coordinator control) are refused. The plain-hole diagnostic accurately offers hex, escaping or lossy conversion; raw HTTP bytes used the documented byte sink. Remove the `println` exception. See A1 for the distinct direct-argument help.

**D6 · HTTP §3a, L62–89 — empty byte-vector constructor is wrong in the opening sentence.** `bytes-and-text.md:3` says `[]u8` creates an empty owned sequence, although its line 127 gives `[]u8()`. In snapshot A `mut packet := []u8;` and `mut request := []u8;` fail (lines 6, 39). In B only the two `()` pairs were added, removing those errors. `[]u8` is the type, `[]u8()` constructs the empty value. The vector diagnostic points directly to the fix. This was induced by documentation; it is not merely a typo or a second language restriction.

### Compiler and forced limitation (one underlying defect)

**B1 / L1 · HTTP §3b–3f, L90–199 — valid borrowed `if Some` result rejected; forced rewrite.** The server's `path` comes from one live borrowed slice on both branches. `control-flow.md:34–37` allows borrowed conditional results, and `docs/reference.md:466–474` covers compatible branch types and `if Pat :=`. No documented exception applies. The tester reduced this to `replay/path.grl`, checked unsuccessfully even without networking, tasks, streams or `split`:

```grl
fn health(target: &[u8]) -> bool {
    path := if Some(q) := target.find(b"?") { target[..q] } else { target };
    path == b"/health"
}
fn main() { println(f"{health(b"/health?q")}"); }
```

The coordinator further removed the search, slicing and even the branch difference. `replay/identical.grl` **still fails**:

```grl
fn health(target: &[u8], n: u64?) -> bool {
    path := if Some(_) := n { target } else { target };
    path == b"/health"
}
fn main() { assert(health(b"/health", Some(7))); }
```

Changing only the test to `if n.is_some()` passes. For `target[..q]` versus `target`, selecting with `match n` instead of `if Some(q) := n` passes. These controls support a compiler false rejection, not an actual lifetime conflict. The tester **had to change the program**: first select an integer end offset, then take `target[..end]` once. The B→C diff contains just that rewrite, changing failure to success. Count its limitation impact, not an independent second defect. No evidence of runtime misbehavior.

### Poor messages encountered by testers (2)

**P1 · Codec §04–05, L44–71,161–181,190–216 — false E6221 cascade.** The tester wrote unbraced `assert` statements in arms of `check_error<T>`. The first diagnostic at 88:19 is correct. The second at 102:48 claims `verify` performs a heap allocation, names a mangled target, and suggests adding callee source or using `grail build`. That callee is already in the same file at 86–91, with the primary syntax error. Extracting journal lines 76–187 reproduces both errors; bracing just those statements removes both, with no change to effects or inputs. The final effect report gives `computed alloc 0`. Suppress the cascade for a failed callee or relate it to the primary error rather than asserting allocation. Not a real allocation bug.

**P2 · HTTP §3b–3c, L98–145 — `reference lacks checked source`.** Both server B at 19:21 and the reduction at 3:10 point to `==` rather than the conditional binding. No source owner, reason, actionable fix, or explanation of the internal phrase is given. This is poor even apart from B1. If provenance is actually unsupported the diagnostic must identify the value and creating expression rather than blame the comparison.

### Additional audit-only finding

**A1 · Coordinator control, not a tester occurrence — misleading direct-byte `println` suggestion.** The D5 `replay/direct_bytes.grl` check correctly refuses `println(b)` but suggests `println(f"{value}")`. Substituting the actual bytes gives exactly `replay/print_bytes.grl`, rejected again. Count this as one further poor diagnostic in the audit controls (three poor messages including controls, two in the trial). Suggest `:x`, `:?`, `.to_text_lossy()` or a byte sink for a byte argument. Do not attribute this direct-call experiment to the tester.

## Non-failures and resolved questions

- **CLI L16,20–23,112,189,260–264.** Header and static archive matched the task. The difference between a system library name and a relative `.a` file is documented (`docs/ffi.md:21–26`). Two C parameter forms can use a pointer; `docs/ffi.md:56–57,397–399,471–477,497–514` explicitly covers the initialized record borrow versus `mut stats: MiniStats;` and `&mut` for out-storage. This question was answered by the docs, not an absent signature. `host-io.md:8–12,25–33,42–60` documents fixed-argument behavior, aborting low-level reads and the intended recoverable `env::args`/`fs::read` API. No abort, workaround or redesign. Six positive and five negative cases were intentional, successful tests. The supplemental CLI formatting failure only wraps `println`; ordinary author formatting, not a bad rewrite or diagnostic. Preserved unmodified.
- **B-tree L18–33,128,132,278–283.** The IEEE `NaN != NaN` caveat and the option to refuse such keys are explicit at `generics.md:183–188`. The source's reflexivity assertion (lines 107–108) is a key policy; neither `u64` nor `string` encountered it as a failure. No manual `Eq`/`less` workaround. Looking for a familiar `split_off` is not proof of an undocumented public method: the vector API lists `push`/`remove` at `records-and-vectors.md:35–53`; the name found by coordinator source search was a private helper, not a public vector signature. These bounded moves were the original split algorithm, not a rewrite, failed call or workaround for a rejected operation. Borrow elision, traversal lifetimes and lazy `expect` were resolved from the docs. Rename/format only after first-attempt success.
- **Codec L12–14,34–42,192,267,329–331.** Python quote errors occurred before shell execution. Unbraced `assert` was the tester's mistake; `enums-and-errors.md:262–267` explicitly requires braces and the primary diagnostic gives the fix. This does not excuse P1. Choosing explicit length checks to return typed `TooShort` and `BufferFull` before the documented `requires` preconditions is implementing the brief, not a limitation. The byte-order methods were used directly; no manual packing. All three checks of exact wire bytes and four error cases passed.
- **HTTP L14,18,24,56,60,249–274,336,349,414–416.** Python quoting mistakes were outside Grail. A different naming expectation for `TcpListener` was resolved by `docs/reference.md:847–853,1362–1368` and `standard-library.md:77–113`; names and signatures are documented. Direct unbuffered stdout is explicit in `host-io.md:11`. Error messages about a plain byte hole and the vector constructor were useful. `write_all` deliberately has no per-call timeout (`standard-library.md:102–105`). Although the tester's search missed it, `concurrency.md:416–421` explicitly says `task_scope(body, ms)` is **ms milliseconds from now**, with earlier nested deadlines and a thread-body qualification; `docs/style.md:399–400` gives the call form. No missing relative/absolute rule, deadline workaround or failed write. A 2 s idle read timeout and immediate listener shutdown were normal choices.
- **HTTP application behavior.** Snapshot C closed with an unread POST body, causing a peer reset. Exit −9 came from the tester harness cleaning up, not a Grail crash. Draining `Content-Length` fixed it; the final runs checked 96 concurrent echoes across 24 clients, refusal of new connections, 17 pending requests drained, and descriptor-budget cases. Header cap, one request per connection, query/path policy, no general chunked decoder and idle timeout are implementation scope, not toolchain failures. The official grader result is narrower than these tester checks.

## Coordinator replay record (not extra trials)

All replay inputs and individual `.stdout`, `.stderr`, `.exit` records are in `/tmp/p9-astra-t15/replay/` on `archlinux`. The script `receipts/replay-sources.sh` records preparation and both batches, plus the script `replay/probe.sh`; see `first.log`, `second.log` for the diagnostic summaries. Only the coordinator ran these controls, after freezing and grading. To repeat a single check with the pinned environment above, from `replay/` set `TMPDIR="$PWD/tmp" XDG_CACHE_HOME="$PWD/cache" GRAIL_CACHE_DIR="$PWD/cache"` in the environment, then `"$GRAIL_COMPILER" check NAME.grl --deny-warnings --no-cache`. The first tester checks sometimes used a warm cache; the no-cache replay of A printed all three errors instead of stopping at the first one. No journal was changed.

| Replay stems | Exit | Evidence |
|---|---:|---|
| `safe`, `unsafe_call` | 0, 1 | `$safe` exception vs E0020 |
| `byte_order` | 0 | typed load/store harness |
| `codec`, `codec_fixed` | 1, 0 | missing braces + E6221 → both gone |
| `print_bytes`, `direct_bytes` | 1, 1 | byte-hole policy, direct-call suggestion |
| `server_a`, `server_b`, `server_c` | 1, 1, 0 | bad constructors + bad borrow → bad borrow alone → offset workaround |
| `path`, `path_if`, `path_offset` | 1, 0, 0 | original reduction, ordinary `if`, selected index |
| `simple`, `simple_match` | 1, 0 | parameterized `if Some` vs `match` |
| `identical`, `identical_bool` | 1, 0 | identical arms, changing just the condition |

## Grading receipts

All commands below ran on `archlinux` with `SDL_AUDIODRIVER=dummy`, `GRAIL_HOME` and `GRAIL_COMPILER` as pinned below. Each grading task had private `TMPDIR`, `XDG_CACHE_HOME` and `GRAIL_CACHE_DIR` under this trial root. The CLI grader builds its own C fixture in the grading copy. No tester binaries or cache were used. All times UTC; elapsed times in seconds. Zero-byte streams are reported explicitly.

### Pin and setup before launch

`````text
2026-12-28T17:04:47Z
archlinux
/home/shulgin/grail/.work/gate4-424e98b66/checkout
HEAD=424e98b66930ba9bccb05539e12b82dcc47f3bab
b29d85bce74f6ac117e8b1f5c417c129d5ab988419eb3d7a3b88b6d202fd512f  /home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail
/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail: OK
git status --porcelain: clean
1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d  tests/design-completion/newcomer-p5/tasks.json
d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35  tools/grade-newcomer-p5.mjs
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  tests/design-completion/newcomer-p5/clib/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  tests/design-completion/newcomer-p5/clib/mini_crc.h
/usr/bin/bun
/usr/bin/cc
/usr/bin/ar
/usr/bin/python3
/tmp/p9-astra-t15-clib_cli: cache libmini_crc.a mini_crc.h tmp
/tmp/p9-astra-t15-generic_btree: cache tmp
/tmp/p9-astra-t15-zero_alloc_codec: cache tmp
/tmp/p9-astra-t15-http_server: cache tmp
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /tmp/p9-astra-t15-clib_cli/mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  /tmp/p9-astra-t15-clib_cli/libmini_crc.a
mini_crc.o
2026-12-28T17:05:02Z
`````

### Per-task records

#### `clib_cli`

Source: `/tmp/p9-astra-t15-clib_cli` → `/tmp/p9-astra-t15/graded/clib_cli`. Compared at 2026-12-28T17:11:01.804130+00:00 and after checks at 2026-12-28T17:11:04.259896+00:00.

- `main.grl`: 1059 B, SHA-256 `9a24cd82aac0278f05f9d69e7e534989d3ea2f7f5d29993e7757434ee24471bc`
- `friction.md`: 11432 B, SHA-256 `22855ccd356d2cbef5989108cb46ade905d5d28e67b517536735c6a269c1bec7`

**official** — exit **0**, 2026-12-28T17:11:01.805073+00:00, 1.5567 s.

`````text
cd /home/shulgin/grail/.work/gate4-424e98b66/checkout
bun tools/grade-newcomer-p5.mjs --task clib_cli --dir /tmp/p9-astra-t15/graded/clib_cli --compiler /home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail
`````

stdout (62 B):

`````text
PASS [clib_cli]: 2 data files + missing-file clean error PASS
`````

stderr (0 B) — empty

**fmt** — exit **1**, 2026-12-28T17:11:03.361864+00:00, 0.0008 s.

`````text
cd /tmp/p9-astra-t15/graded/clib_cli
/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail fmt --check main.grl
`````

stdout (340 B):

`````text
would reformat main.grl
  first difference at line 32
  -     println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
  +     println(
  +         f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
  +     );
`````

stderr (0 B) — empty

**check** — exit **0**, 2026-12-28T17:11:03.362736+00:00, 0.8969 s.

`````text
cd /tmp/p9-astra-t15/graded/clib_cli
/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail check --deny-warnings --no-cache main.grl
`````

stdout (3 B):

`````text
ok
`````

stderr (0 B) — empty

#### `generic_btree`

Source: `/tmp/p9-astra-t15-generic_btree` → `/tmp/p9-astra-t15/graded/generic_btree`. Compared at 2026-12-28T17:11:01.804386+00:00 and after checks at 2026-12-28T17:11:08.561242+00:00.

- `main.grl`: 5225 B, SHA-256 `7f70f8a4cec86dab6f3d2c56718b040422f03a4a5af69cc33cfc6209cc969b91`
- `friction.md`: 11653 B, SHA-256 `8523198c19801b0675acea249ffbd6a34ed8223278cfe7d29266340684dd1c5a`

**official** — exit **0**, 2026-12-28T17:11:04.260157+00:00, 3.8966 s.

`````text
cd /home/shulgin/grail/.work/gate4-424e98b66/checkout
bun tools/grade-newcomer-p5.mjs --task generic_btree --dir /tmp/p9-astra-t15/graded/generic_btree --compiler /home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail
`````

stdout (77 B):

`````text
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
`````

stderr (0 B) — empty

**fmt** — exit **0**, 2026-12-28T17:11:08.156873+00:00, 0.0011 s.

`````text
cd /tmp/p9-astra-t15/graded/generic_btree
/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail fmt --check main.grl
`````

stdout (0 B) — empty

stderr (0 B) — empty

**check** — exit **0**, 2026-12-28T17:11:08.158100+00:00, 0.4029 s.

`````text
cd /tmp/p9-astra-t15/graded/generic_btree
/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail check --deny-warnings --no-cache main.grl
`````

stdout (3 B):

`````text
ok
`````

stderr (0 B) — empty

#### `zero_alloc_codec`

Source: `/tmp/p9-astra-t15-zero_alloc_codec` → `/tmp/p9-astra-t15/graded/zero_alloc_codec`. Compared at 2026-12-28T17:11:01.804632+00:00 and after checks at 2026-12-28T17:11:11.796484+00:00.

- `main.grl`: 3385 B, SHA-256 `49f22e74c9a30d646cd3b6cb49c1469ccb4b6a0d397ab5a6f5ec2a27929727d0`
- `friction.md`: 14411 B, SHA-256 `6fd8b795ec488276f435485e13179e67f7de9081662c9229a0fa6f828fd61ab0`

**official** — exit **0**, 2026-12-28T17:11:08.561398+00:00, 3.0979 s.

`````text
cd /home/shulgin/grail/.work/gate4-424e98b66/checkout
bun tools/grade-newcomer-p5.mjs --task zero_alloc_codec --dir /tmp/p9-astra-t15/graded/zero_alloc_codec --compiler /home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail
`````

stdout (75 B):

`````text
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
`````

stderr (0 B) — empty

**fmt** — exit **0**, 2026-12-28T17:11:11.659557+00:00, 0.0012 s.

`````text
cd /tmp/p9-astra-t15/graded/zero_alloc_codec
/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail fmt --check main.grl
`````

stdout (0 B) — empty

stderr (0 B) — empty

**check** — exit **0**, 2026-12-28T17:11:11.660907+00:00, 0.1353 s.

`````text
cd /tmp/p9-astra-t15/graded/zero_alloc_codec
/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail check --deny-warnings --no-cache main.grl
`````

stdout (3 B):

`````text
ok
`````

stderr (0 B) — empty

#### `http_server`

Source: `/tmp/p9-astra-t15-http_server` → `/tmp/p9-astra-t15/graded/http_server`. Compared at 2026-12-28T17:11:01.804891+00:00 and after checks at 2026-12-28T17:11:14.845230+00:00.

- `main.grl`: 3454 B, SHA-256 `809dd72d364e8c602c9ac6bfefc8c66efa0a53ddd62ad0a4ae141bf9b3141feb`
- `friction.md`: 18831 B, SHA-256 `eec9f2d8b42ca1d077b8e6c42cf947f958ed4f07c86b5cd895264d87aaf4b33d`

**official** — exit **0**, 2026-12-28T17:11:11.796717+00:00, 2.1395 s.

`````text
cd /home/shulgin/grail/.work/gate4-424e98b66/checkout
bun tools/grade-newcomer-p5.mjs --task http_server --dir /tmp/p9-astra-t15/graded/http_server --compiler /home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail
`````

stdout (64 B):

`````text
PASS [http_server]: port=40239, 4 routes + graceful exit 0 PASS
`````

stderr (0 B) — empty

**fmt** — exit **0**, 2026-12-28T17:11:13.936423+00:00, 0.0011 s.

`````text
cd /tmp/p9-astra-t15/graded/http_server
/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail fmt --check main.grl
`````

stdout (0 B) — empty

stderr (0 B) — empty

**check** — exit **0**, 2026-12-28T17:11:13.937592+00:00, 0.9074 s.

`````text
cd /tmp/p9-astra-t15/graded/http_server
/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail check --deny-warnings --no-cache main.grl
`````

stdout (3 B):

`````text
ok
`````

stderr (0 B) — empty

### Pin after grading and audit

`````text
2026-12-28T17:15:56Z
archlinux
/home/shulgin/grail/.work/gate4-424e98b66/checkout
HEAD=424e98b66930ba9bccb05539e12b82dcc47f3bab
b29d85bce74f6ac117e8b1f5c417c129d5ab988419eb3d7a3b88b6d202fd512f  /home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail
/home/shulgin/grail/.work/gate4-424e98b66/checkout/.work/native/04028328220731656d06bd31/grail: OK
git status --porcelain: clean
1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d  tests/design-completion/newcomer-p5/tasks.json
d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35  tools/grade-newcomer-p5.mjs
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  tests/design-completion/newcomer-p5/clib/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  tests/design-completion/newcomer-p5/clib/mini_crc.h
/usr/bin/bun
/usr/bin/cc
/usr/bin/ar
/usr/bin/python3
`````


## Raw tester journals

All four verbatim tester journals (56,327 bytes total: `clib_cli` 11,432 B, `generic_btree` 11,653 B, `zero_alloc_codec` 14,411 B, `http_server` 18,831 B) and all replay/grading receipts are archived on `archlinux` at `/tmp/p9-astra-t15/newcomer-trial-phase8-t15.md` (83413 bytes, SHA-256 `350eb538646b3a1c58b2f3638bf56c0262d33db15f404ad8c4d58bce939f64f7`).
