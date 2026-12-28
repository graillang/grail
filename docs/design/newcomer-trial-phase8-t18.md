# Grail Phase 9 · Gate 5 · newcomer trial 18

Owner authorization `2yes` · 2026-12-28 · Independent coordinator · paired peer `archlinux`. The report filename retains the requested Phase 8 naming.

## Executive summary

**Trial 18: NOT CLEAN.** Four accepted submissions passed the official grader on the first and only invocation each. All four passed `fmt --check` and `check --deny-warnings --no-cache`. Gate 5 additionally requires zero newcomer failures, not just working final programs. **No Trial 19; clean streak 0/2.**

| Graded task | Official | fmt exit | check exit | Doc | Limitation | Compiler/runtime bug | Poor message |
|---|---|---:|---:|---:|---:|---:|---:|
| clib_cli (fresh `-2`) | PASS | 0 | 0 | 0 | 0 | 0 | 0 |
| generic_btree | PASS | 0 | 0 | 1 | 1 | 0 | 1 |
| zero_alloc_codec | PASS | 0 | 0 | 1 | 0 | 0 | 1 |
| http_server | PASS | 0 | 0 | 1 | 1 | 0 | 1 |
| **Total** | **4/4** | **4/4** | **4/4** | **3** | **2** | **0** | **3** |

The B-tree visitor moved on forwarding; its suggested `.clone()` did not exist. The codec's static effect report used `fail` where the public hazard is `panic`. The HTTP handler had to precompute a read-only bound for a mutable slice, and the diagnostic code led to the wrong explanation. These are three episodes with distinct documentation, forced implementation and diagnostic findings, not eight separate failed programs. No compiler misexecution, crash, allocation violation or runtime defect was established.

One aborted CLI session was excluded by explicit instruction from `/root`; its independent replacement was graded. All four accepted testers remained on `openai/gpt-6.3-astra` · `max` · `standard` in the available receipts. See below for the original session's two automatic switches, fresh staging, identity checks and full journals.

## Independence and model receipts

Coordinator `/root/phase9-astra-t18`, `01a2bdea-aa4d-77a0-b347-1372176a4eab`; `openai/gpt-6.3-astra`, effort `max`, speed `standard`. Four independent, concurrent original turns plus one authorized, fresh replacement; exact task-specific `brief` strings from the pinned JSON plus procedural and environmental constraints only. No coaching, replies, follow-ups or manual edits. Collected with `wait_agent`.

| Tester | Session | Launch, list & inspect route | Start → finish (UTC) | Tool calls | Status |
|---|---|---|---|---:|---|
| `t18-clib_cli-2` | `01a2bdf0-7c67-7f07-80fe-af2de2fb5a2b` | openai/gpt-6.3-astra · max · standard | 2026-12-28T18:36:24.050+00:00 → 2026-12-28T18:39:00.949+00:00 | 10 | completed |
| `t18-generic_btree` | `01a2bdeb-7477-7501-b876-db4a24a23006` | openai/gpt-6.3-astra · max · standard | 2026-12-28T18:30:54.330+00:00 → 2026-12-28T18:35:05.942+00:00 | 15 | completed |
| `t18-zero_alloc_codec` | `01a2bdeb-7484-7955-8f37-79f763ac755f` | openai/gpt-6.3-astra · max · standard | 2026-12-28T18:30:54.343+00:00 → 2026-12-28T18:34:17.045+00:00 | 13 | completed |
| `t18-http_server` | `01a2bdeb-7491-758f-b755-664291b4ace6` | openai/gpt-6.3-astra · max · standard | 2026-12-28T18:30:54.357+00:00 → 2026-12-28T18:36:28.694+00:00 | 21 | completed |

**Excluded, not graded:** original t18-clib_cli, session `01a2bdeb-7461-7e9d-8cf8-b8734545f101`. Launched on the required settings (original parallel cohort). Two automatic `[models] fallback` transitions, documented in `receipts/fallback-notices.json`:
- Subagent /root/phase9-astra-t18/t18-clib_cli switched from gpt-6.3-astra to claude-opus-5-6 after invalid_request_error: Request blocked. ([models] fallback).
- Subagent /root/phase9-astra-t18/t18-clib_cli switched from claude-opus-5-6 to gemini-4-neon after rate limited (usage_limit_reached): This account's usage limit is reached; it resets in 1d 4h. Switch account or model, or wait for the reset. ([models] fallback).
`wait_agent`, `list_agents` and `inspect_agent` showed gemini/gemini-4-neon xhigh standard. Interrupted, not resumed; see `receipts/fallback.json`. No files from that workspace were frozen, graded, used as input or passed to the replacement. The parent confirmed the upstream request block at sequence 43 and authorized one independent replacement (`receipts/replacement-authorization.json`). The replacement started later, not in the original parallel wave, with only the unchanged brief and constraints adjusted for new paths. Original launch: `receipts/launch.json`. These switches were outside the graded cohort and are not Grail findings.


For the four accepted testers: zero fallback or route changes observed, zero delegated work, zero additional descendants. `receipts/accepted-launch.json` contains spawns, initial list and inspection metadata and exact messages. `receipts/final-agents.json` contains the final list, inspection metadata, event summaries and wait receipts. These are Borg-visible records, not external provider telemetry.

## Isolation and identity

All shell, file, build, verification and grade operations on `archlinux` via Borg with `SDL_AUDIODRIVER=dummy`, `GRAIL_HOME=/home/shulgin/grail/.work/gate4-ca4f0d026/checkout`, `GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail`. Checkout read-only throughout; Git optional locks disabled for coordinator reads. Trial root `/tmp/p9-astra-t18`. Per-task workspaces `/tmp/p9-astra-t18-<task>`; distinct `TMPDIR`, `XDG_CACHE_HOME`, `GRAIL_CACHE_DIR` at `<root>/<task>/{tmp,xdg,cache}` respectively. The C fixture was compiled with `cc -O2 -c` into `stage/mini_crc.o` outside the tester directory, archived by `ar rcs`; only the header and archive were staged. Other workspaces began empty. For the graded CLI, substitute `clib_cli-2` in the workspace and scratch paths only. Its C fixture was rebuilt from the pin with a new object and new archive. A transient Borg peer disconnect affected coordinator receipt transfer; the completed receipt was verified remotely.

### before-staging

~~~~~~~~~~~~text
2026-12-28T18:30:26Z
HEAD=ca4f0d0261935a6495a6e7bbba71cec7e2b6beba
git status --porcelain=v1 --untracked-files=all=''
35f1b4652cf6b3de362b0a6abdb7e8194272e2bdc0964f065dd6ed022de3cbb4  /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail
verified clean
total 8
-rw-r--r-- 1 shulgin shulgin 1069 Dec 28 18:29 mini_crc.c
-rw-r--r-- 1 shulgin shulgin  562 Dec 28 18:29 mini_crc.h
1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d  tests/design-completion/newcomer-p5/tasks.json
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  tests/design-completion/newcomer-p5/clib/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  tests/design-completion/newcomer-p5/clib/mini_crc.h
d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35  tools/grade-newcomer-p5.mjs
/usr/bin/bun
/usr/bin/cc
/usr/bin/ar
/usr/bin/python3
~~~~~~~~~~~~

### staged

~~~~~~~~~~~~text
06f14ce87ded0cb4ac16642830d4d547f1ead318ff72fdb722d189ea62066d48  stage/mini_crc.o
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  /tmp/p9-astra-t18-clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /tmp/p9-astra-t18-clib_cli/mini_crc.h
/tmp/p9-astra-t18-clib_cli
libmini_crc.a
mini_crc.h
/tmp/p9-astra-t18-generic_btree
/tmp/p9-astra-t18-zero_alloc_codec
/tmp/p9-astra-t18-http_server
2026-12-28T18:30:39Z
HEAD=ca4f0d0261935a6495a6e7bbba71cec7e2b6beba
git status --porcelain=v1 --untracked-files=all=''
35f1b4652cf6b3de362b0a6abdb7e8194272e2bdc0964f065dd6ed022de3cbb4  /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail
verified clean
~~~~~~~~~~~~

### during

~~~~~~~~~~~~text
2026-12-28T18:33:16Z
HEAD=ca4f0d0261935a6495a6e7bbba71cec7e2b6beba
git status --porcelain=v1 --untracked-files=all=''
35f1b4652cf6b3de362b0a6abdb7e8194272e2bdc0964f065dd6ed022de3cbb4  /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail
verified clean
~~~~~~~~~~~~

### replacement-pins

~~~~~~~~~~~~text
2026-12-28T18:36:23Z
HEAD=ca4f0d0261935a6495a6e7bbba71cec7e2b6beba
git status --porcelain=v1 --untracked-files=all=''
35f1b4652cf6b3de362b0a6abdb7e8194272e2bdc0964f065dd6ed022de3cbb4  /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail
verified clean
~~~~~~~~~~~~

### replacement-staged

~~~~~~~~~~~~text
06f14ce87ded0cb4ac16642830d4d547f1ead318ff72fdb722d189ea62066d48  clib_cli-2/stage/mini_crc.o
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  /tmp/p9-astra-t18-clib_cli-2/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /tmp/p9-astra-t18-clib_cli-2/mini_crc.h
total 8
drwx------   2 shulgin shulgin    80 Dec 28 18:36 .
drwxrwxrwt 633 root    root    29520 Dec 28 18:36 ..
-rw-------   1 shulgin shulgin  1932 Dec 28 18:36 libmini_crc.a
-rw-------   1 shulgin shulgin   562 Dec 28 18:36 mini_crc.h
~~~~~~~~~~~~

### replacement-during

~~~~~~~~~~~~text
2026-12-28T18:37:02Z
HEAD=ca4f0d0261935a6495a6e7bbba71cec7e2b6beba
git status --porcelain=v1 --untracked-files=all=''
35f1b4652cf6b3de362b0a6abdb7e8194272e2bdc0964f065dd6ed022de3cbb4  /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail
verified clean
~~~~~~~~~~~~

### grading-pins

~~~~~~~~~~~~text
2026-12-28T18:39:14Z
HEAD=ca4f0d0261935a6495a6e7bbba71cec7e2b6beba
git status --porcelain=v1 --untracked-files=all=''
35f1b4652cf6b3de362b0a6abdb7e8194272e2bdc0964f065dd6ed022de3cbb4  /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail
verified clean
~~~~~~~~~~~~

### post-grade-pins

~~~~~~~~~~~~text
2026-12-28T18:39:26Z
HEAD=ca4f0d0261935a6495a6e7bbba71cec7e2b6beba
git status --porcelain=v1 --untracked-files=all=''
35f1b4652cf6b3de362b0a6abdb7e8194272e2bdc0964f065dd6ed022de3cbb4  /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail
verified clean
~~~~~~~~~~~~

### after-audit

~~~~~~~~~~~~text
2026-12-28T18:43:08Z
HEAD=ca4f0d0261935a6495a6e7bbba71cec7e2b6beba
git status --porcelain=v1 --untracked-files=all=''
35f1b4652cf6b3de362b0a6abdb7e8194272e2bdc0964f065dd6ed022de3cbb4  /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail
verified clean
~~~~~~~~~~~~

## Audit method and findings

I read all four complete frozen journals and programs, compared the relevant public passages, and examined the accepted sessions' initial messages, Borg tool records and reported diagnostic sites. `receipts/tools.json` indexes the 59 accepted tool calls (10/15/13/21 in the table's task order). One user message each, exact initial-message match each, no truncated tool calls. Each uses a peer-exec wrapper with the assigned cwd, pinned binary, dummy audio and dedicated scratch; no evidence of local command execution, a forbidden Grail source lookup, consultation, configuration change or delegation in the accepted sessions. A compiler-emitted path to `compiler/runtime.grl` is not a tester lookup. The excluded session is not covered by this attestation.

Scoring is by distinct defect within each category. A single episode can expose a missing contract, force an implementation change and yield bad advice; those have different remedies. No multiplication for repeated mentions, specializations, docs repeating one claim, or coordinator-only controls. **Bug** means a demonstrated Grail compiler/runtime correctness failure, not a bad help line, a conservative borrow restriction, or an error in the tester's program. Replays use isolated copies and reduce or reverse the relevant change, not reconstructed historical submissions. All source lines below are within the named task's `main.grl` unless stated otherwise.

### Generic B-tree — journal §§4–6

- **D1 — forwarding contract missing a qualification.** `book/chapters/closures.md:194–199` describes a callback parameter as “lent for the call” and passable onward; `docs/style.md:319–322` repeats that formulation. `docs/reference.md:726–732` puts lending in the retention/boxing discussion. The missing distinction is between the callee not retaining an erased callback and the forwarding caller keeping its local binding. A call *through* the callback can repeat; passing that same binding *by value* to a callback parameter consumes it, even when the recipient never stores it. The tester explicitly relied on the lending wording. Reduced `pass-fn` and `pass-fnmut` both rejected reuse on line 4 after a single forward. The general move rule exists (`docs/reference.md:802–803`), and the book does show the kept-callback signature at `closures.md:133–141`; this is not a claim that the signature or the ability to forward once is absent. The public forwarding guidance needs to state the consumption rule alongside the lending promise.
- **L1 — recursive visitor had to change ownership strategy.** In `visitor-by-value`, the recursive call at 77 moves `visit` and the next invocation at 79:18 fails with E0006 (exit 1). The actual repair changes the node helper to `&mut FnMut(&K, &V)` (74), adds a mutable owner in the outer method and passes `&mut callback` (118–121). `visitor-reference` exits 0. This is a real interface/body redesign following rejection, even though explicit borrowing is supported and documented. No failure of natural generic comparisons.
- **P1 — unusable clone advice.** E0006 correctly identifies the move and later use but offers “or copy it (`visit.clone()`)”. `visitor-clone-help` applies that exact suggestion to the forwarding site. It fails at 77:55: ``error: `FnMut(&K, &V) -> ()` has no method `clone` ``. The tester did not try the hint; this is a coordinator verification. Suggest borrowing a single mutable visitor rather than an unavailable or semantically different copy. Count the bad hint once, not the expected control rejection as a second issue.

### Zero-allocation codec — journal §§7–10

- **D2 — missing public effect-field mapping.** `docs/reference.md:1088–1106,1114–1115,1123–1124,1138–1143` describes published computed effects, the primitive named `panic`, and the `panic` filter. It does not say that the printed `fail` bit and `fail-via` field refer to that potential failure path, not a failed build or a failed test. Searches across the permitted docs and book, and `guide-effects`, found no legend for those labels. The tester had to work out this mapping using the primitive table and an additional filtered command. This is a narrow CLI contract gap, not missing coverage of the `$no_alloc` guarantee itself.
- **P2 — ambiguous successful report.** `codec-effects-main` exits 0 printing `computed alloc 0 fail 1 ... fail-via verify ... promises no_alloc`. The heading and fields do not disambiguate `fail 1` for the newcomer. `codec-effects-panic-main` also exits 0; it prints two possible trap leaves (`rt_abort`, `rt_fail`, 25 sites), including the explicit negative-test panic at 102. The very same interface uses `panic` to request this detail. Use the same name or show a short “may reach a trap” legend in the output. The tester explicitly recorded the resulting detour. `fail 1` and `fail-via` are one message finding, not two. The printed effects are not evidence of an actual failure or an allocation.

### HTTP server — journal §§4–6

- **D3 — read-only bound guidance is too broad.** `book/chapters/records-and-vectors.md:77–81` includes slice bounds when describing the base being held and says “An index that only reads its base is fine”. `docs/style.md:247–250` identifies writes, moves and drops in a bound as conflicts. Neither gives the exception needed here: for a mutable slice, even reading the base's length from its own bound can be refused. `book/chapters/views.md:11–13,66–68` gives order and exclusivity, not this concrete boundary. Two-phase handling of *other arguments* in `ownership.md:44–57` is not a promise about a bound inside the same argument. The book's simple read-index example does work. `bound-read-index` and `bound-read-slice` both exit 0; `bound-write-slice` changes to an exclusive slice with a read-only bound and exits 1. Qualify the public guidance and show a hoisted bound.
- **L2 — mutable-slice self-read required a temporary.** The server's `stream.read(&mut buf[..left.min(buf.len())], 0)?` is rejected at 62:49 in `http-inline` with E0006 (exit 1), before any socket interaction. The reduced `put(&mut buf[..buf.len()])` independently fails at 5:23. `count := left.min(buf.len());` before `stream.read(&mut buf[..count], 0)?` (62–63) passes, as does the reduced hoist (`http-hoist`, `bound-write-hoist`, both 0). This is a forced workaround, not a networking fault or evidence of incorrect running code.
- **P3 — borrow diagnostic routes to move-only guidance.** The primary message, source labels and “split the borrows into separate statements” advice were accurate and useful, as the tester said. The code leads elsewhere: no `buf` move occurred, but `grail explain E0006` describes only an ownership move, a new owner and cloning. `docs/diagnostics.md:75–89` and `docs/reference.md:802–806` associate E0006 with use after move and E0008 with borrow conflicts; `grail explain E0008` covers exclusive access. Both `explain-*` controls exit 0. This is a misleading diagnostic cross-reference, not a mislocated caret. Count the routing mismatch once, not again as an independent documentation error: the table and both explanations agree on the code meanings. Either choose the borrow code or broaden E0006's explanation to cover this actual use.

## Submission review and non-failures

- **CLI** (`clib_cli-2`, §§1–8): lines 4–15 match the header's C record, pad and symbols. The view lowers to pointer plus size. Lines 17–31 select raw argument 1, use typed recoverable `fs::read`, check `mini_stats`, obtain FNV separately and print the ordered decimal fields. The low-level host API's abort-on-read-error behavior was noted *before* selecting an API. `book/chapters/host-io.md:8–25,29–43,48–50` explicitly recommends the recoverable path. No low-level call failed and there was no workaround, rewrite or crash. The two official inputs and missing file passed. The journal additionally records six successes and six intended exit-1 errors, including missing argument, byte-exact filenames and permission denial. Expected application stderr is not a poor compiler message.
- **B-tree** (§§1–4,6–10): real recursive order-4 nodes, search with `<` and `==` (24–41,58–62), median promotion at four entries with balanced subtree distribution (43–72), root split, replace/length behavior, borrowed lookups and in-order traversal (74–121). Numeric permutation, five checked overwrites, 50 lookups and exact traversal; ten out-of-order string keys, expected values/order and both miss cases (131–184). No manual ordering detour. Test tightening and using explicit type arguments before coding were not failures. The underlying move check enforces ownership; no miscompile established.
- **Codec** (§§1–11): exact enum shapes (1–18); checked `Kind::from_u8`, guarded big-endian closed packet forms of 5/8/6 bytes (25–83), stack `[64]u8`, exact byte assertions, structural equality and all four malformed cases in `$no_alloc` code (85–119). The first `fmt --check` exited 1 for compact guards, printed a concrete diff and passed after formatting. Normal formatting feedback, not language friction. Static `alloc 0` and inferred dependencies are consistent with the final code; no rejected promise, unexpected trap or release discrepancy.
- **HTTP** (§§1–6): loopback ephemeral bind and unbuffered announcement (96–99), one task per stream and outer drain before listener close (100–119), deferred stream close on early returns (72–94), headers/routes/shutdown (5–32) and body draining (34–70). `book/chapters/standard-library.md:95–113,119–128` covers these operations and `host-io.md:14` the output behavior. The first header-only implementation closed with unread POST data and the client saw a reset; consuming outstanding body bytes fixed the same probe. This was the tester's application defect, not a Grail runtime failure. The tester's final concurrency, split-request, idle and shutdown tests complement the official four-route test. Scope is one request per connection, a five-second deadline, 64 KiB header limit and Content-Length body handling, not a general chunked-upload or exhaustive HTTP conformance claim. No observed handle leak or abort.
- **Trial mechanics**: wrapper Python escape warnings, peer transport interruption, automatic provider fallback in the discarded session, and using the actual pinned grader interface are not Grail language or runtime defects. No waiver for friction solely because a tester eventually passed.

## Grading and integrity receipts

One official invocation per accepted task against its frozen `main.grl`. Pinned `tools/grade-newcomer-p5.mjs:206–212` accepts `--task` and `--dir`, not two positional arguments. It appends `main.grl` and would call `buildCompiler()` without `--compiler`. The supported flags explicitly selected the pinned binary; no positional probe, rebuild, self-test, grader edits, or regrade. CWD was `$GRAIL_HOME` for Bun and the frozen task directory for the two supplemental checks. Each invocation had fresh `<root>/checks/<task>/<official|fmt|check>/{tmp,xdg,cache}`. Only the two required regular files were copied from each workspace; checked with `cmp` and SHA-256, then made read-only. Files emitted by the tools were moved to `checks/<task>/derived/` after each task. The streams below are the raw parent-process streams; the grader does not expose every successful child stream. Empty streams are labeled explicitly.

### workspaces (SHA-256)

~~~~~~~~~~~~text
6305919f3b6582e706e5747b97bd080f78ef7a52a1dd08fc42e6836dc5c8529c  /tmp/p9-astra-t18-clib_cli-2/main.grl
02a479493e0ec5069131fde4d859baa8857e14004ad6bb6f74a3f39199fb8a90  /tmp/p9-astra-t18-clib_cli-2/friction.md
f46371163cf116333c5b69e9d4b51f1e03ce7f8a16d6bf0491ed1b1736c5d715  /tmp/p9-astra-t18-generic_btree/main.grl
642c0d9ae07af16f2c2cca7261b2e3a3cd473f28594f696c8d2573a392d91799  /tmp/p9-astra-t18-generic_btree/friction.md
99080660f2f3e51526535b248d14ffc10fc08bf06b3ab9bd20df8351cb950ddf  /tmp/p9-astra-t18-zero_alloc_codec/main.grl
b6e6051fb58e2bf840a24d99feadd05411d962ea427f33b84b25924737c22007  /tmp/p9-astra-t18-zero_alloc_codec/friction.md
bded6d3b72ecbd27e2fd35bb4867fcfa20dc982e3d38f5fdf6b2d7eaa88c1b34  /tmp/p9-astra-t18-http_server/main.grl
c90c979ce482fc196127061062225c501d7278140e223b096c9b62d8476ab6a5  /tmp/p9-astra-t18-http_server/friction.md
~~~~~~~~~~~~

### frozen (SHA-256)

~~~~~~~~~~~~text
6305919f3b6582e706e5747b97bd080f78ef7a52a1dd08fc42e6836dc5c8529c  graded/clib_cli/main.grl
02a479493e0ec5069131fde4d859baa8857e14004ad6bb6f74a3f39199fb8a90  graded/clib_cli/friction.md
f46371163cf116333c5b69e9d4b51f1e03ce7f8a16d6bf0491ed1b1736c5d715  graded/generic_btree/main.grl
642c0d9ae07af16f2c2cca7261b2e3a3cd473f28594f696c8d2573a392d91799  graded/generic_btree/friction.md
99080660f2f3e51526535b248d14ffc10fc08bf06b3ab9bd20df8351cb950ddf  graded/zero_alloc_codec/main.grl
b6e6051fb58e2bf840a24d99feadd05411d962ea427f33b84b25924737c22007  graded/zero_alloc_codec/friction.md
bded6d3b72ecbd27e2fd35bb4867fcfa20dc982e3d38f5fdf6b2d7eaa88c1b34  graded/http_server/main.grl
c90c979ce482fc196127061062225c501d7278140e223b096c9b62d8476ab6a5  graded/http_server/friction.md
~~~~~~~~~~~~

### derived (SHA-256)

~~~~~~~~~~~~text
5f7440688b0b4753180d98f72c7b8c8aa8ef11d1ffa2a66d89b927bf7d737012  checks/clib_cli/derived/crc_cli
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  checks/clib_cli/derived/libmini_crc.a
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  checks/clib_cli/derived/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  checks/clib_cli/derived/mini_crc.h
06f14ce87ded0cb4ac16642830d4d547f1ead318ff72fdb722d189ea62066d48  checks/clib_cli/derived/mini_crc.o
15e2b0d3c33891ebb0f1ef609ec419420c20e320ce94c65fbc8c3312448eb225  checks/clib_cli/derived/sample1.bin
78828af67d7238c1c9bd1973f8b4da227d395ee2e7967aa800b3dd5f9506840b  checks/clib_cli/derived/sample2.bin
59cb0f09b9efd3b8bd892a3f5857654c48e20fd4195e58842f971d807966227c  checks/http_server/derived/http_srv
~~~~~~~~~~~~

### clib_cli

**official** · exit 0 · 2026-12-28T18:39:14Z – 2026-12-28T18:39:16Z

~~~~~~~~~~~~text
bun tools/grade-newcomer-p5.mjs --task clib_cli --dir /tmp/p9-astra-t18/graded/clib_cli --compiler /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail 
~~~~~~~~~~~~

`receipts/clib_cli/official.stdout` · 62 bytes · SHA-256 `e7c8ff2dd2109c91d64a3eadb0d63442711139f5eed9a6e5092fc8f28c08a010`

~~~~~~~~~~~~text
PASS [clib_cli]: 2 data files + missing-file clean error PASS
~~~~~~~~~~~~

`receipts/clib_cli/official.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**fmt** · exit 0 · 2026-12-28T18:39:16Z – 2026-12-28T18:39:16Z

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail fmt --check /tmp/p9-astra-t18/graded/clib_cli/main.grl 
~~~~~~~~~~~~

`receipts/clib_cli/fmt.stdout` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

`receipts/clib_cli/fmt.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**check** · exit 0 · 2026-12-28T18:39:16Z – 2026-12-28T18:39:17Z

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache /tmp/p9-astra-t18/graded/clib_cli/main.grl 
~~~~~~~~~~~~

`receipts/clib_cli/check.stdout` · 3 bytes · SHA-256 `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

~~~~~~~~~~~~text
ok
~~~~~~~~~~~~

`receipts/clib_cli/check.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

### generic_btree

**official** · exit 0 · 2026-12-28T18:39:17Z – 2026-12-28T18:39:21Z

~~~~~~~~~~~~text
bun tools/grade-newcomer-p5.mjs --task generic_btree --dir /tmp/p9-astra-t18/graded/generic_btree --compiler /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail 
~~~~~~~~~~~~

`receipts/generic_btree/official.stdout` · 77 bytes · SHA-256 `5657917d0fc20a5f1e5f81e79370a9d177b117ef45b994b0297ad2cc47c90f8c`

~~~~~~~~~~~~text
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
~~~~~~~~~~~~

`receipts/generic_btree/official.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**fmt** · exit 0 · 2026-12-28T18:39:21Z – 2026-12-28T18:39:21Z

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail fmt --check /tmp/p9-astra-t18/graded/generic_btree/main.grl 
~~~~~~~~~~~~

`receipts/generic_btree/fmt.stdout` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

`receipts/generic_btree/fmt.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**check** · exit 0 · 2026-12-28T18:39:21Z – 2026-12-28T18:39:21Z

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache /tmp/p9-astra-t18/graded/generic_btree/main.grl 
~~~~~~~~~~~~

`receipts/generic_btree/check.stdout` · 3 bytes · SHA-256 `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

~~~~~~~~~~~~text
ok
~~~~~~~~~~~~

`receipts/generic_btree/check.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

### zero_alloc_codec

**official** · exit 0 · 2026-12-28T18:39:21Z – 2026-12-28T18:39:24Z

~~~~~~~~~~~~text
bun tools/grade-newcomer-p5.mjs --task zero_alloc_codec --dir /tmp/p9-astra-t18/graded/zero_alloc_codec --compiler /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail 
~~~~~~~~~~~~

`receipts/zero_alloc_codec/official.stdout` · 75 bytes · SHA-256 `aed21ee990a68233b36139dc4c9891b442b65865b3a78799be7b03fd83a3996a`

~~~~~~~~~~~~text
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
~~~~~~~~~~~~

`receipts/zero_alloc_codec/official.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**fmt** · exit 0 · 2026-12-28T18:39:24Z – 2026-12-28T18:39:24Z

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail fmt --check /tmp/p9-astra-t18/graded/zero_alloc_codec/main.grl 
~~~~~~~~~~~~

`receipts/zero_alloc_codec/fmt.stdout` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

`receipts/zero_alloc_codec/fmt.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**check** · exit 0 · 2026-12-28T18:39:24Z – 2026-12-28T18:39:24Z

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache /tmp/p9-astra-t18/graded/zero_alloc_codec/main.grl 
~~~~~~~~~~~~

`receipts/zero_alloc_codec/check.stdout` · 3 bytes · SHA-256 `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

~~~~~~~~~~~~text
ok
~~~~~~~~~~~~

`receipts/zero_alloc_codec/check.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

### http_server

**official** · exit 0 · 2026-12-28T18:39:24Z – 2026-12-28T18:39:26Z

~~~~~~~~~~~~text
bun tools/grade-newcomer-p5.mjs --task http_server --dir /tmp/p9-astra-t18/graded/http_server --compiler /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail 
~~~~~~~~~~~~

`receipts/http_server/official.stdout` · 64 bytes · SHA-256 `5c114ece989c46924cb3bd9bd578288c053a96ec52ff0b848ae6c598360ef37d`

~~~~~~~~~~~~text
PASS [http_server]: port=43553, 4 routes + graceful exit 0 PASS
~~~~~~~~~~~~

`receipts/http_server/official.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**fmt** · exit 0 · 2026-12-28T18:39:26Z – 2026-12-28T18:39:26Z

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail fmt --check /tmp/p9-astra-t18/graded/http_server/main.grl 
~~~~~~~~~~~~

`receipts/http_server/fmt.stdout` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

`receipts/http_server/fmt.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**check** · exit 0 · 2026-12-28T18:39:26Z – 2026-12-28T18:39:26Z

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache /tmp/p9-astra-t18/graded/http_server/main.grl 
~~~~~~~~~~~~

`receipts/http_server/check.stdout` · 3 bytes · SHA-256 `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

~~~~~~~~~~~~text
ok
~~~~~~~~~~~~

`receipts/http_server/check.stderr` · 0 bytes · SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

## Coordinator controls (not additional grades)

All controls are in `replay/<case>/` with separate `tmp`, `xdg`, `cache`. See `receipts/control*.txt` for the precise derivations and `receipts/replay.sha256` for hashes. `main.grl`, where present, is a separate control, never a modification of a frozen file.

### bound-read-index · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 3 bytes · `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

~~~~~~~~~~~~text
ok
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### bound-read-slice · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 3 bytes · `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

~~~~~~~~~~~~text
ok
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### bound-write-hoist · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 3 bytes · `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

~~~~~~~~~~~~text
ok
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### bound-write-slice · exit 1

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 417 bytes · `98d6aefe67080275bf50d856ae273ba457923d99db7ffc5d8494575e1040b807`

~~~~~~~~~~~~text
error[E0006]: use of moved, borrowed or partially initialized value: `buf` is borrowed exclusively, so it cannot be read here
 --> main.grl:5:23
  |
5 |     put(&mut buf[..buf.len()]);
  |                 - the earlier borrow of `buf` starts here
5 |     put(&mut buf[..buf.len()]);
  |                       ^
  |
  = help: end the earlier borrow before you read `buf`, or split the borrows into separate statements
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### codec-effects-main · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check main.grl --deny-warnings --no-cache --report effects:main
~~~~~~~~~~~~

stdout: 845 bytes · `3a4f150cdb0ea1d13d040be666a0574cc2a71b9820934e6f3e98f6edfcf75e61`

~~~~~~~~~~~~text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::main -> main::verify -> main::decode -> T?::ok_or<main::Kind, main::CodecErr> (inferred, not declared)
  $no_alloc: main::main -> main::verify -> main::decode -> [u8]::load_u32_be (inferred, not declared)
  $no_alloc: main::main -> main::verify -> main::decode -> [u8]::load_u16_be (inferred, not declared)
  $no_alloc: main::main -> main::verify -> main::encode -> [u8]::store_u32_be (inferred, not declared)
  $no_alloc: main::main -> main::verify -> main::encode -> [u8]::store_u16_be (inferred, not declared)
published summaries: non-std modules (computed effects, format 31)
  main::main: computed alloc 0 fail 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 fail-via verify block-via rt_print_seq promises no_alloc
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### codec-effects-panic-main · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check main.grl --deny-warnings --no-cache --report effects:panic:main
~~~~~~~~~~~~

stdout: 556 bytes · `16a6af5e3380253428acedd62e2ad5ae787ff5fa4c16940a416d6cff98f63197`

~~~~~~~~~~~~text
offending call paths for $no_panic from main::main (2 leaves, 25 sites)
branches (worst first):
  1. main::verify: 2 leaves (20 sites) worst [trap] rt_abort
  2. rt_print_seq: 1 leaf (5 sites) worst [trap] rt_abort
offending leaves (worst first):
  1. [trap] rt_abort (17 sites, 9 callers, depth 2)
     path: main::main -> rt_print_seq -> rt_abort
     at: /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/compiler/runtime.grl:4215
  2. [trap] rt_fail (8 sites, 4 callers, depth 2)
     path: main::main -> main::verify -> rt_fail
     at: main.grl:102
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### explain-E0006 · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail explain E0006
~~~~~~~~~~~~

stdout: 421 bytes · `4e9eb19526930e2c14139d9f857f0c6638c9b0f13917d37e353de78043712d9d`

~~~~~~~~~~~~text
E0006: use of a moved value

A value that owns storage (a vector, a string, a struct holding one) moves when it is assigned,
passed or returned; the old binding can no longer be used.

    v := []u64[1, 2];
    w := v;                    // `v` moves into `w`
    println(f"{v.len()}");     // error: `v` was moved

Borrow instead of moving (`&v`, a `&T` parameter), clone explicitly (`v.clone()`), or use the new
owner.
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### explain-E0008 · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail explain E0008
~~~~~~~~~~~~

stdout: 504 bytes · `7aa7b92145994deed069da73a74fd37298bdf9b7725b5197515852ac0c1a1af4`

~~~~~~~~~~~~text
E0008: borrow conflict

While a reference to a value is live, the value cannot be changed through another path, and a
mutable reference excludes every other access.

    mut v := []u64[1];
    first := &v[0];
    v.push(2);               // `first` still borrows `v`
    println(f"{first.*}");

End the borrow before the change (use `first` earlier, or copy the element), or restructure so
only one path changes the value at a time. The error shows where the borrow was taken and where
it is still used.
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### guide-closures · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail guide closures
~~~~~~~~~~~~

stdout: 520 bytes · `600d9d96ba54f25ff79f2ba1edbefade70df8baf08ebdaca4042b36daf9d1412`

~~~~~~~~~~~~text
closures: |x| expr, captures, Fn/FnMut/FnOnce, Send/Share/Owned
  f := |x: u64| -> u64 { x + k };       // captures &k by default when shared
  [copy i] || work(i)                    // copy capture for tasks/threads
  [move data] || consume(data)           // move capture
  [&mut st] || st.n += 1                 // exclusive borrow capture
  Fn<R> / FnMut<R> / FnOnce<R> take (args) -> R; bounds: FnOnce<Owned, Send>() -> R
  Send: safe to move to another thread; Share: safe to read from several; Owned: no borrows.
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### guide-effects · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail guide effects
~~~~~~~~~~~~

stdout: 591 bytes · `73236b98581c0938b8437719faffaa1e9d4b1fcec935e56c6802403568edb4f7`

~~~~~~~~~~~~text
effects: checked claims on declarations
  $no_alloc   no heap allocation (calls only $no_alloc code)
  $no_panic   no panic, failed check or abort in the function
  $no_block   no blocking wait / no suspension? $no_block allows yields; $no_suspend forbids suspension
  $no_suspend function never suspends a worker thread
  $no_host    no ambient host calls (use explicit authority grant)
  $deterministic  same inputs and host answers -> same result
  $linear, $thread_affine, $safe, $test, $deprecated ("reason")
  Check guarantees with `grail check --report effects` and `--verify-facts`.
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### http-hoist · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 3 bytes · `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

~~~~~~~~~~~~text
ok
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### http-inline · exit 1

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 531 bytes · `0fdb40232c643eeb0cc94cd4c6875d2510acf064569f23d0873f6e30200ad1b6`

~~~~~~~~~~~~text
error[E0006]: use of moved, borrowed or partially initialized value: `buf` is borrowed exclusively, so it cannot be read here
  --> main.grl:62:49
   |
62 |         n := stream.read(&mut buf[..left.min(buf.len())], 0)?;
   |                                  - the earlier borrow of `buf` starts here
62 |         n := stream.read(&mut buf[..left.min(buf.len())], 0)?;
   |                                                 ^
   |
   = help: end the earlier borrow before you read `buf`, or split the borrows into separate statements
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### pass-fn · exit 1

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 323 bytes · `a43ce86563e0dcef5c8f9fb77f712c9b4d0a382e90e96afad2ab4a64e9e6ce9f`

~~~~~~~~~~~~text
error[E0006]: use of moved, borrowed or partially initialized value: `step` was moved, so it cannot be read here
 --> main.grl:4:9
  |
3 |     pass(step);
  |          ---- `step` was moved here
4 |     step(2);
  |         ^
  |
  = help: copy it (`step.clone()`), borrow it (`&step`), or keep the value the move produced
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### pass-fnmut · exit 1

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 323 bytes · `a43ce86563e0dcef5c8f9fb77f712c9b4d0a382e90e96afad2ab4a64e9e6ce9f`

~~~~~~~~~~~~text
error[E0006]: use of moved, borrowed or partially initialized value: `step` was moved, so it cannot be read here
 --> main.grl:4:9
  |
3 |     pass(step);
  |          ---- `step` was moved here
4 |     step(2);
  |         ^
  |
  = help: copy it (`step.clone()`), borrow it (`&step`), or keep the value the move produced
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### visitor-by-value · exit 1

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 447 bytes · `488e10bdac7835482f59b3335b0016167372b7064cd4aac182351b54bab89460`

~~~~~~~~~~~~text
error[E0006]: use of moved, borrowed or partially initialized value: `visit` may have been moved on another path
  --> main.grl:79:18
   |
77 |                 self.children[i].in_order(visit);
   |                                           ----- `visit` was moved here
...
79 |             visit(&self.entries[i].key, &self.entries[i].value);
   |                  ^
   |
   = help: move it on every path or on none, or copy it (`visit.clone()`)
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### visitor-clone-help · exit 1

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 201 bytes · `0edc605917419e0321b47d27522c1b3b43e1427f7d54d20b3ec07da9727701df`

~~~~~~~~~~~~text
error: `FnMut(&K, &V) -> ()` has no method `clone`
  --> main.grl:77:55
   |
77 |                 self.children[i].in_order(visit.clone());
   |                                                       ^
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

### visitor-reference · exit 0

~~~~~~~~~~~~text
/home/shulgin/grail/.work/gate4-ca4f0d026/checkout/.work/native/0a349ef04c3326893008917d/grail check --deny-warnings --no-cache main.grl
~~~~~~~~~~~~

stdout: 3 bytes · `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

~~~~~~~~~~~~text
ok
~~~~~~~~~~~~

stderr: 0 bytes · `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

## Receipt manifests

### grading.sha256

~~~~~~~~~~~~text
033f79e6e77caae72dc1a02dcc519886b29152d2b9c05e55bbc94836ae8ecbef  receipts/clib_cli/check.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/clib_cli/check.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/clib_cli/check.stderr
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/clib_cli/check.stdout
b058e5535622d2f34be8ef449fc9c253deef72a0639a4e8694ed4da05aa9fb0b  receipts/clib_cli/check.time
46ec455a78f70f5b6763c2173cf795b03d888cedd38708b94a985511216bdf9e  receipts/clib_cli/fmt.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/clib_cli/fmt.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/clib_cli/fmt.stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/clib_cli/fmt.stdout
e7ef82c8feaad00e0fb655bcda7ae98561068b1c8840cca6fe2c04bd4d6ccf2e  receipts/clib_cli/fmt.time
444cf5ed520210d95aa9de66a4b7f997abec9be27ce26e520ab22809c1ac71b3  receipts/clib_cli/official.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/clib_cli/official.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/clib_cli/official.stderr
e7c8ff2dd2109c91d64a3eadb0d63442711139f5eed9a6e5092fc8f28c08a010  receipts/clib_cli/official.stdout
beccfdf29aa2b5f9d12b396bacfcc72bcafdf02c4977c50e22dfef8da49ebc8b  receipts/clib_cli/official.time
53d95729d917317bf2298231545dd0acafda306e621aa596fcb3abf61dd766a0  receipts/generic_btree/check.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/generic_btree/check.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/generic_btree/check.stderr
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/generic_btree/check.stdout
433f2b4c60d71f2a3e6b49705caae86f4e99a9762bcd5c7919d29758023badf6  receipts/generic_btree/check.time
3112fd85a3e009e91a6fe28266e78f95bf767306b168793d710674621ccb8e8b  receipts/generic_btree/fmt.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/generic_btree/fmt.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/generic_btree/fmt.stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/generic_btree/fmt.stdout
433f2b4c60d71f2a3e6b49705caae86f4e99a9762bcd5c7919d29758023badf6  receipts/generic_btree/fmt.time
151094ff777cc27de2ef4359e992b09eb520bbd4cf25a565044a23478021f50a  receipts/generic_btree/official.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/generic_btree/official.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/generic_btree/official.stderr
5657917d0fc20a5f1e5f81e79370a9d177b117ef45b994b0297ad2cc47c90f8c  receipts/generic_btree/official.stdout
334f3de95d5eb496068c49d5cb0092df6e5759cbb2c33ee8b02d7628ee93610b  receipts/generic_btree/official.time
cf642cf28edff35da0e3a6a3da7a53a3e73f6c4a80064695b2ed8db5189a5f94  receipts/http_server/check.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/http_server/check.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/http_server/check.stderr
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/http_server/check.stdout
a84dfc751a46526524a5b2daa74240ba7127729bf194be732bf4f15ab6d11bef  receipts/http_server/check.time
91271338d95b736b6ce81403e23fb8a1d5a725ba7963b667cca4066ba71b1b6f  receipts/http_server/fmt.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/http_server/fmt.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/http_server/fmt.stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/http_server/fmt.stdout
a84dfc751a46526524a5b2daa74240ba7127729bf194be732bf4f15ab6d11bef  receipts/http_server/fmt.time
906ce9d64333e66f591ae8e0eef18a6f29ea556213a01cbe161d05721d38c908  receipts/http_server/official.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/http_server/official.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/http_server/official.stderr
5c114ece989c46924cb3bd9bd578288c053a96ec52ff0b848ae6c598360ef37d  receipts/http_server/official.stdout
d6354acfbb49f5317203d49ec52aa52046f31da7e19b365f05ac6e06849b5628  receipts/http_server/official.time
80dd3f41f133ed220c92a19457b36b532b86f4315f7936188661746c8ed44be1  receipts/unused/freeze-available.sh
ac131e5f30cd58e2e2c2aeeece1f50cbe0acf907fc0320369212d23cdbe90719  receipts/unused/freeze-grade.sh
df0b31bb597b88a54abfb9b1aa2b6886b69aef110852e62fb3a030bbfc53d117  receipts/zero_alloc_codec/check.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/zero_alloc_codec/check.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/zero_alloc_codec/check.stderr
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/zero_alloc_codec/check.stdout
13009e535c0fcdd7b17f2ab575a9dec493f17b4c0ff761961827bad3b39d9299  receipts/zero_alloc_codec/check.time
a7677d1338939667e4867d14c3f4dad60200fde876f6652aeedfa58995208b0b  receipts/zero_alloc_codec/fmt.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/zero_alloc_codec/fmt.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/zero_alloc_codec/fmt.stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/zero_alloc_codec/fmt.stdout
13009e535c0fcdd7b17f2ab575a9dec493f17b4c0ff761961827bad3b39d9299  receipts/zero_alloc_codec/fmt.time
296016b6bc0b18bf457a69f3d7bab5dbadccaeefb81b81cbee64fe386d3e2744  receipts/zero_alloc_codec/official.cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/zero_alloc_codec/official.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/zero_alloc_codec/official.stderr
aed21ee990a68233b36139dc4c9891b442b65865b3a78799be7b03fd83a3996a  receipts/zero_alloc_codec/official.stdout
5fd435cef66e006ba63ef778ea996433ed42c4386b7320e1fd63a55050f2fd66  receipts/zero_alloc_codec/official.time
~~~~~~~~~~~~

### replay.sha256

~~~~~~~~~~~~text
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/bound-read-index/cmd
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/bound-read-slice/cmd
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/bound-write-hoist/cmd
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/bound-write-slice/cmd
a0e57fa71582187393111645ecba0b9ef6f429238a1a47419d6cd58ed78165ca  replay/codec-effects-main/cmd
b8822db3cf7dc6cd4a7d49c491f44544818cc8e7f3e2a88b01a1b37adf0e76de  replay/codec-effects-panic-main/cmd
7780f9df7dd55db08c3645f5a4e423ed64302c438fec7916be5da393c73e9897  replay/explain-E0006/cmd
a60fd42b96ad25793d9b3778e69465f846d9fc977226e5cf9a39a556e999c242  replay/explain-E0008/cmd
ebb5808fd9ccd2be30524669af63d376ebcb011e32a66de69ee57f8fee4996cf  replay/guide-closures/cmd
788146bdb2dc7f21b656b8963e706cee90c869f4c69231401001ab0740346f3f  replay/guide-effects/cmd
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/http-hoist/cmd
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/http-inline/cmd
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/pass-fn/cmd
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/pass-fnmut/cmd
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/visitor-by-value/cmd
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/visitor-clone-help/cmd
95164b87b508a7f43369d737a72b008b00d679794a1a6547479b7fe168778d7c  replay/visitor-reference/cmd
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/bound-read-index/exit
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/bound-read-slice/exit
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/bound-write-hoist/exit
4355a46b19d348dc2f57c046f8ef63d4538ebb936000f3c9ee954a27460dd865  replay/bound-write-slice/exit
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/codec-effects-main/exit
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/codec-effects-panic-main/exit
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/explain-E0006/exit
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/explain-E0008/exit
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/guide-closures/exit
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/guide-effects/exit
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/http-hoist/exit
4355a46b19d348dc2f57c046f8ef63d4538ebb936000f3c9ee954a27460dd865  replay/http-inline/exit
4355a46b19d348dc2f57c046f8ef63d4538ebb936000f3c9ee954a27460dd865  replay/pass-fn/exit
4355a46b19d348dc2f57c046f8ef63d4538ebb936000f3c9ee954a27460dd865  replay/pass-fnmut/exit
4355a46b19d348dc2f57c046f8ef63d4538ebb936000f3c9ee954a27460dd865  replay/visitor-by-value/exit
4355a46b19d348dc2f57c046f8ef63d4538ebb936000f3c9ee954a27460dd865  replay/visitor-clone-help/exit
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  replay/visitor-reference/exit
21b88ea852e98d021f1805505e469f6dd6173e78b92bdc1c50b337e7d844e164  replay/bound-read-index/main.grl
88ea6c1e63c2ed8a2bf600b51b303ae56c5780df0f0af2dd00e8c245f14166cc  replay/bound-read-slice/main.grl
f93eb6f471e57f436a1741745d6bd693d077736aa530e683716a11817d3b5295  replay/bound-write-hoist/main.grl
b73e9a01803e107777b11ed494fc9f22191806b2902319c520d16c8742595aec  replay/bound-write-slice/main.grl
99080660f2f3e51526535b248d14ffc10fc08bf06b3ab9bd20df8351cb950ddf  replay/codec-effects-main/main.grl
99080660f2f3e51526535b248d14ffc10fc08bf06b3ab9bd20df8351cb950ddf  replay/codec-effects-panic-main/main.grl
bded6d3b72ecbd27e2fd35bb4867fcfa20dc982e3d38f5fdf6b2d7eaa88c1b34  replay/http-hoist/main.grl
6f7a6e8a859ce8ae883c6dde24af42b985266c0f3d22862bd67d2c67af05e969  replay/http-inline/main.grl
18d25b35a01b2364183bb924a84cd5f270d8ed96d9352b5069d92346c22a5ee7  replay/pass-fn/main.grl
8e6827d70c710c543164a8ad5b88bba0e1407f2b5bcd041855622e1621618795  replay/pass-fnmut/main.grl
c88f8831f35849998860593c1a540180537359e06b9d2c3f4dac10b455ebdd80  replay/visitor-by-value/main.grl
1188e47075c18b166dc061acde9392b22f0c3bcf045769367aa62dafa765fdde  replay/visitor-clone-help/main.grl
f46371163cf116333c5b69e9d4b51f1e03ce7f8a16d6bf0491ed1b1736c5d715  replay/visitor-reference/main.grl
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  replay/bound-read-index/stdout
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  replay/bound-read-slice/stdout
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  replay/bound-write-hoist/stdout
98d6aefe67080275bf50d856ae273ba457923d99db7ffc5d8494575e1040b807  replay/bound-write-slice/stdout
3a4f150cdb0ea1d13d040be666a0574cc2a71b9820934e6f3e98f6edfcf75e61  replay/codec-effects-main/stdout
16a6af5e3380253428acedd62e2ad5ae787ff5fa4c16940a416d6cff98f63197  replay/codec-effects-panic-main/stdout
4e9eb19526930e2c14139d9f857f0c6638c9b0f13917d37e353de78043712d9d  replay/explain-E0006/stdout
7aa7b92145994deed069da73a74fd37298bdf9b7725b5197515852ac0c1a1af4  replay/explain-E0008/stdout
600d9d96ba54f25ff79f2ba1edbefade70df8baf08ebdaca4042b36daf9d1412  replay/guide-closures/stdout
73236b98581c0938b8437719faffaa1e9d4b1fcec935e56c6802403568edb4f7  replay/guide-effects/stdout
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  replay/http-hoist/stdout
0fdb40232c643eeb0cc94cd4c6875d2510acf064569f23d0873f6e30200ad1b6  replay/http-inline/stdout
a43ce86563e0dcef5c8f9fb77f712c9b4d0a382e90e96afad2ab4a64e9e6ce9f  replay/pass-fnmut/stdout
a43ce86563e0dcef5c8f9fb77f712c9b4d0a382e90e96afad2ab4a64e9e6ce9f  replay/pass-fn/stdout
488e10bdac7835482f59b3335b0016167372b7064cd4aac182351b54bab89460  replay/visitor-by-value/stdout
0edc605917419e0321b47d27522c1b3b43e1427f7d54d20b3ec07da9727701df  replay/visitor-clone-help/stdout
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  replay/visitor-reference/stdout
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/bound-read-index/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/bound-read-slice/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/bound-write-hoist/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/bound-write-slice/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/codec-effects-main/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/codec-effects-panic-main/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/explain-E0006/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/explain-E0008/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/guide-closures/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/guide-effects/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/http-hoist/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/http-inline/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/pass-fnmut/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/pass-fn/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/visitor-by-value/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/visitor-clone-help/stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  replay/visitor-reference/stderr
~~~~~~~~~~~~

### coordinator.sha256

~~~~~~~~~~~~text
674bc96c805d11a90a282fe2af24987b592c6c7c67900af694d0c2c0d6ab9ccf  receipts/accepted-launch.json
2a8611c9e9d12527655f2d0018a2cf524886ec0eaed4959ec340cde064cc3847  receipts/fallback.json
686820750f56fe939ada9d22ac2c19c32bfd4089c5b4dc46b4b79fa9a9e6ee71  receipts/fallback-notices.json
c9224104271a8b0e033102ef98be785f515ba7fab1f9849586e3b9266e3a1dcf  receipts/final-agents.json
79c3a5a4256395ae96a66d2a9bdb6df4abbb4b55bfdc643d9891fa1f556f091d  receipts/launch.json
a337c6ee23f47fe70d1af67654c2aeb4699d07ce4562faf0810040425f2460ab  receipts/replacement-authorization.json
bf776441e7ee3f95e66a97b52705d09eeb8dd8a1997a4fb1a0f13ccf41775064  receipts/tools.json
41d9be1e30b1a86fed566bfc1e1b832495eee70e9b31878cf218af0fec2143e6  receipts/audit.md
bc6d75bf0eb0fa60edf967bb39674cb39a1f1d5105b4f99c51fa4254dfee81ff  receipts/summary.md
d396bc0c5dd478450dae1f37dbf2bb71688bf5902fcb6736a8fa5ceb8eda3606  receipts/freeze-accepted.sh
cd8ac8c2a4fef6e2fcc79deb7b91ce683728663a9f835cc8141e3f6cca19cd78  receipts/after-audit.txt
b0e813a4f025ad5b585af14de26b8949651aa0e679e0cb79943f9e80934bfd3f  receipts/before-staging.txt
c008775f09de8bb7fc2922b161a6fb888a4fcbc922a207ea03276629b261865d  receipts/control-base.txt
4c58a4f1c4ae5cae85bfdfb9bcebc551be0da5424a33fcbd4327d629aeea7c64  receipts/control-compare.txt
905aaeb1b4552a27e232da32e67fb8236b82c8172e77512d251d0454fab83430  receipts/control-core.txt
e4cac06b93937a9d589f6412e5f51afada1f22fab7d3e621b69c29c9dfb31124  receipts/during.txt
520d4c7c12c0a633ff2d221bf3dc44ea56c8ec48e96eda02661ce7d94135eac9  receipts/grading-pins.txt
954b81c1ac274d100a8acd4d27fc3dd449cad81a72cc0d23e2fc339a95ad3c15  receipts/post-grade-pins.txt
dd4a7c21c1c8d3981511a103015f025302fe9647df5ccd04f503c35e7a063e38  receipts/replacement-during.txt
5eb0ece3a39bbfd1fbfef6988cea373b9c05ae6aa5af5797762d36d0f9c83a21  receipts/replacement-pins.txt
e1551c9c1f3459052cc0085c3a8de23e40c3315ac5fec5afd260620a50f66b84  receipts/replacement-staged.txt
8e50c641a4971377d3a6cc17e640e8bed6875663c9e873afcf0d86af5c3be73c  receipts/report-generator.txt
75e11c088a1fd6700c469c8c432bf234bcd86b019850f05c2b07401aedb66e97  receipts/staged.txt
1661c846ba3853eecdc5a12b287d838fef32523eba2791a5c67968fc259c94e5  receipts/citations.sha256
71856611230ac395048eb1c74e76e220db003eef101ae6b5d6f6f51778b86514  receipts/derived.sha256
c5f53dd71d81bbd34667990ea3f367003675586e893bf998a13790da6ecbe917  receipts/frozen.sha256
7145a6bc435c2e837701fa859c20ec0d30cf31e33a4b45b13c8c158ea2e40bbf  receipts/grading.sha256
2190beb67077579bd52e1e08e7082c8375f2313d994e738dca74f1518908a502  receipts/replay.sha256
2006a03a0c5b1abcf753f73916adb6d857e8bca8a6d470ca083a15e1ec3d8068  receipts/workspaces.sha256
~~~~~~~~~~~~

## Appendix — complete verbatim friction journals

Journal bytes follow the opening fences without alteration. The enclosing headings, fences and any separator newline are not part of the originals.

### clib_cli · 9870 bytes · SHA-256 `02a479493e0ec5069131fde4d859baa8857e14004ad6bb6f74a3f39199fb8a90`

~~~~~~~~~~~~text
# Mini CRC CLI — newcomer journal

Chronological notes for `/tmp/p9-astra-t18-clib_cli-2` on archlinux. Paths starting with `book/` and `docs/` below are relative to the supplied read-only `$GRAIL_HOME`. Grail commands use the pinned `"$GRAIL_COMPILER"` with the supplied environment. I distinguish normal questions, checks and expected CLI errors from friction (`doc`, `limitation`, `bug`, `poor-message`).

## 1. Inputs and starting points — uneventful

- Is the peer available, am I in the right place, and what was supplied? The paired peer was online. `pwd; ls -la` showed the assigned directory with only `mini_crc.h` and `libmini_crc.a`. No existing Grail project to modify.
- What is the ABI and where does the CRC come from? Read `mini_crc.h`. Keep the exact field order: two u64s, a u32 CRC, two u8 extrema, and the explicit u16 pad. All three functions take a const byte pointer and `size_t`; `mini_stats` also takes an output pointer and returns i32 (0 success, -1 for a null output). It supplies the CRC, so no need for a second CRC pass. The header defines empty extrema and counts as zero. Need to check the actual unsigned hashes, including empty input.
- Where to start? Listed `book/` and searched headings in `docs/ffi.md`; found declaration syntax, types, pointer lifetimes, views, records, out-parameters, unsafe boundary, effects and bindgen. No errors.

## 2. C boundary — uneventful

- How should a local `.a` be linked, and should I generate bindings? Read `docs/ffi.md:1–86,834–905`. Link inputs are relative to the declaring file; identical inputs are deduplicated. `bindgen` can attach a library, but maps these pointers to separate raw arguments. Chose three manual declarations: the document even uses `mini_crc32` for the one-view form. Use the actual archive filename rather than the example's bare library name.
- How do I avoid a raw pointer and a separate length? `docs/ffi.md:88–252` (bare data pointers, records by pointer, lifetimes, views, safe declarations) explains that `&[u8]` passes pointer then size, auto-borrowing an owned byte array for the call. No data copy or pointer retained. Do not promise `$safe` for a pointer-reading call.
- How to match the struct and get a writable output slot? `docs/ffi.md:369–411,472–596` covers C layout, out-parameters and calling convention. Use `$c struct`, natural layout, `mut stats: MiniStats;` and `&mut stats`. The slot starts zeroed but must be filled before field reads; check status first. `docs/ffi.md:597–619,667–702` covers lexical `unsafe` and trusted effect claims; only the calls need `unsafe`, no claims needed. Listed `book/chapters/` to find the CLI and I/O chapters. No compiler invocation yet.

## 3. Arguments and reads — documented choices, no failed attempt

- Which argument is the first path, and how to report missing input? Read `book/chapters/host-io.md:1–117`, especially 3–25 and 48–67. Searched for args, file APIs, stderr and CLI commands in `docs/reference.md` (hits at 1615, 1712) and `book/chapters/{introduction,cheatsheet,standard-library}.md` (hits in standard-library at 375, 423–451). The executable is index 0. Prefer `env::args_bytes()` with a length guard or `env::arg_bytes(1)` over lossy `env::args()`; the single-view `main` handles wrong counts itself, but I want my own usage error. Use `fn main() -> !()` and `return error(...)` for stderr and a normal nonzero exit; do not duplicate `error:`.
- Can a failed read abort? **limitation** (documented, not a crash encountered here): `book/chapters/host-io.md:29–43` warns that the low-level host file-read API aborts on failure. This rules it out. Use the same chapter's typed `fs::read` for owned binary bytes. The sample formats the path lossily; `err.show()` is documented to preserve invalid bytes as escapes and include the reason. Next question: how to keep that typed reason rather than discard it with `??`?

## 4. Entry point, formatting, build and error syntax

- Read `docs/reference.md:1608–1623,1712–1755` (the latter range ends at the end of the document): entry module declaration optional, `!()` failure status 1, raw arguments available. The CLI table gives `check FILE`, `build FILE -o OUT`, `run FILE -- ARGS`, `fmt --check`. Read `book/chapters/standard-library.md:375–438` to confirm `fs::Error`, `env` and stderr behavior, including the distinction between directory reads and empty files. All as expected.
- How to propagate an error with context, and can output interpolate struct fields? Searched for `fs::read`, `.context`, `catch`, `?? return`, `err.show`, f-strings/interpolation and CLI commands in `docs/{reference,style,testing}.md`, `book/chapters/{enums-and-errors,bytes-and-text,numbers,control-flow}.md` and `book/README.md`. `docs/reference.md:107` and `book/chapters/bytes-and-text.md:105–111` show streamed integer holes and field expressions. Found `.context` in the reference, style guide and errors chapter. Need to check its exact syntax and how `??` works with an optional path.
- Tooling note (my quoting, not Grail friction): the Python wrapper for this search emitted `SyntaxWarning: "\(" is an invalid escape sequence` and suggested a raw string. The remote search succeeded; use raw Python strings for regex backslashes. No Grail diagnostics so far.

## 5. Final syntax lookups and first implementation — uneventful

- Read `docs/reference.md:960–997`, `book/chapters/enums-and-errors.md:38–63,178–225` and `docs/style.md:132–178`. `.context(message)?` handles **both** optional absence and a typed failure; the latter keeps the original cause. That means no indexing, no `??` fallback or manual `err.show()` needed: take just `env::arg_bytes(1)` and add usage context, then read the file and add read context. Avoid `expect`, which traps. `book/chapters/bytes-and-text.md:100–145` distinguishes formatting a byte buffer from printing integer fields. I'll test that individual `u8` fields are decimal.
- Can I bind an `unsafe` call's result directly instead of predeclaring a mutable status? Searched for unsafe blocks/expressions in `docs/reference.md` and `book/chapters/ffi.md`; `docs/reference.md:1507–1516` shows `count := unsafe { f() }`. Keep just the two foreign calls unsafe.
- Wrote `main.grl` with these choices. Declared all three bindings, checked the signed status before using `stats`, took CRC from that record, and split the one output line across `print` and `println` to keep the source readable. Next: check, format check and native build.

## 6. First compiler pass — no diagnostics or retries

- `"$GRAIL_COMPILER" check main.grl` returned 0 (`ok`; 7 modules cached, 10 checked). `"$GRAIL_COMPILER" fmt --check main.grl` returned 0 silently. `"$GRAIL_COMPILER" build main.grl -o mini_crc` returned 0 (7 cached, 10 compiled; linked 17 modules). No warnings, errors, or extra link flags. `ls -la` showed the executable, `mini_crc.modules/` and `target/` in addition to the inputs and deliverables; remove these build products after testing.
- Remaining questions: Do u8 extrema and high-bit u32/u64 results print unsigned? Do empty, binary and multi-block files and byte-exact paths work? Do missing arguments or OS failures exit normally without stdout? Planned a local Python subprocess check of status, streams and exact output against independent calculations, not a grader.

## 7. Runtime verification — 12/12 passed on first run

- Ran `./mini_crc` directly under `python3 -B` with `subprocess.run`, separate stdout/stderr capture and a 10-second timeout per case. Created the fixtures in this directory and removed each after use. For each success I required status 0, empty stderr and **exact** stdout including field order, spaces and one trailing newline. Calculated the expected line with `len`, `sum`, `min` and `max` (both defaulting to 0), `zlib.crc32`, and an independent FNV-1a loop starting at 14695981039346656037, XORing each byte then multiplying by 1099511628211 modulo 2^64.
- Successes, in order: empty; `123456789` without newline; one byte `ff`; `00 80 ff 0d 0a 00 41` under `space in name.tmp` with an ignored second argument; all 256 byte values under a name containing raw `ff`; and 4096 repetitions of 0–255 followed by `foo` (1,048,579 bytes). No text conversion, signedness or extra-newline problems. Representative stdout:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646
```

- Negative cases, in order: no argument, nonexistent path, directory, empty path, removed non-UTF-8 path, and a mode-000 file. These were **expected CLI errors**, not compiler/test failures. Every process exited normally with status 1 (no signal), empty stdout and the following respective stderr lines:

```text
error: missing file path; usage: mini_crc FILE
error: cannot read file: does not exist: not found
error: cannot read file: .: is a directory
error: cannot read file: "": not found
error: cannot read file: raw-\xff.tmp: not found
error: cannot read file: noaccess.tmp: permission denied
```

- The path and reason survived `.context` as documented. No failures to debug or retries. The `mini_stats` failure guard is defensive: the header's only documented failure requires a null output, which the named `&mut` slot does not supply.

## 8. Cleanup and review — uneventful

Removed the generated `mini_crc`, `mini_crc.modules/` and `target/`. Reviewed `main.grl` and the journal and checked the directory listing: only the two supplied files plus `main.grl` and `friction.md` remain. No edits to the checkout or supplied C files. The documented host-read limitation was avoided before coding; no Grail compiler diagnostics, confusing messages, observed bugs or implementation retries.
~~~~~~~~~~~~

### generic_btree · 10493 bytes · SHA-256 `642c0d9ae07af16f2c2cca7261b2e3a3cd473f28594f696c8d2573a392d91799`

~~~~~~~~~~~~text
# Grail newcomer journal — generic B-tree

I worked in `/tmp/p9-astra-t18-generic_btree` on `archlinux`. Commands below abbreviate the prescribed export prefix; `grail` in command descriptions means `"$GRAIL_COMPILER"`. Paths to public text are relative to `$GRAIL_HOME`. Entries are in attempt order. I label friction **doc**, **limitation**, **bug**, or **poor-message**; ordinary questions, design choices and successful checks are not failures. Diagnostic codes mentioned in reading are not diagnostics I received.

### 1. Orientation — uneventful

- Is this the right peer and is there any work to preserve? Located the paired peer, checked `pwd` and listed the assigned directory: correct path, empty. No project setup needed. Listed `book/`, searched the section headings in `docs/reference.md`, then listed `book/chapters/` and `book/examples/` to locate material on generics, storage and methods.
- How are methods, bounds, callbacks, imports and a standalone entry written? Read `docs/reference.md:582–714,1609–1700` (§5 and start of §12). `impl`, ordinary `&self`/`&mut self`, `K: order::Ord`, `Type<K, V>::new()` (no turbofish), monomorphization with affine type checking, borrowing operators, `FnMut`, `use` and a module-less `fn main()` all fit. Standard vector and string methods are available directly.

### 2. Storage and commands — uneventful

- Can a recursive node own other nodes without explicit pointers, and can splitting move entries rather than clone them? Read `book/chapters/records-and-vectors.md` (especially the opening layout paragraphs, vector method table, indexing and nested updates, and tuple/record sections), and `book/examples/generic-types.grl`. A pleasant surprise: `children: []Node<K, V>` is the book's own example of sufficient indirection. `[]` works with context, `insert(i,x)` shifts, `remove(i)` gives back the owner, and field/index paths are places. The example also shows `Some`/`None`, `assert` and `println`.
- What is available for replacement, and how do I check or run one file? Searched `docs/reference.md`, `book/chapters/{collections,standard-library}.md` for recursion, replacement, vector operations and CLI commands. Useful hits: reference §3 lines 386–390 (`mem::replace`), §6 lines 808 and 894 (cursor descent and recursive drop), §12 lines 1716–1718 (`check`, `build`, `run`, `run --check`); standard-library line 9 also uses `build main.grl`. I don't need a library collection implementation. Searched `book/chapters/generics.md` for `Ord`, `Eq` and operators to locate the exact bound rules.

### 3. Comparisons, borrowed results and options — uneventful

- Is `Ord` alone enough, even with move-only keys? Read `book/chapters/generics.md:1–57,177–193`: `use order;` enables `order::Ord`, which includes equality. Operators borrow, including references and fields. No `Copy` bound needed. The book cautions about IEEE NaN, not a feature of either requested key type. The note about `Node::empty()` not inferring types from later use suggested spelling `Node<K, V>::...` from the start.
- How do I return a value reference despite the additional key borrow, and get the old owner on update? Revisited `docs/reference.md:379–391` for `use mem;` and replacement; read `:800–846,933–958` for last-use loans, receiver lifetime elision and `(&V)?`. The result lifetime follows `&self`; parentheses put the option outside the reference.
- For concrete syntax read `book/examples/{methods,lifetimes,fnmut}.grl` (constructor, range, formatting, borrow, mutable capture). Searched `book/chapters/{enums-and-errors,views}.md` and `docs/reference.md` for option predicates, unwrapping and lifetime elision. Reference lines 985–988 and enums-and-errors lines 94, 231–232 confirm non-consuming `.is_none()` and `.expect("reason")`. No compiler invocations yet.

### 4. How should the traversal and test data work? — uneventful

- Searched `book/chapters/closures.md` for `FnMut`, forwarding and callback borrowing. Looked for lifetime/vector, callable and generic `impl` spellings in `docs/reference.md` and `book/chapters/{methods,generics,views}.md`; read `book/examples/closures.grl`. Then read `book/chapters/closures.md:93–151,194–200`, `book/chapters/methods.md:1–30` and `docs/reference.md:714–739`. `FnMut(&K, &V)` can omit the unit result and a callback parameter can be passed on. This seemed a good way to visit key/value pairs without cloning or returning a collection of borrows. `impl<T> Stack<T>` illustrates a generic inherent impl.
- How are `&string`, `&str`, owned literals and interpolation different? Read `book/chapters/bytes-and-text.md:1–64`: literals adapt to owned `string` context, generic `&K` instantiated with `string` takes a borrowed string, `f"..."` builds text, `println` adds a newline. Spot-checked `book/examples/{loops,text,operators,comptime}.grl` for `const`, `while` and comparisons; loops lines 4–12, operators lines 14–15 and comptime lines 3–5 were useful.
- Design decision: order 4 (minimum degree 2), with a vector of key/value records and a vector of subtrees. Find the first key not less than the search key. Insert at a leaf and split on the way back, so an overwrite doesn't split even a full node. At four entries, promote index 2, leaving two keys on the left and one on the right. Only root overflow increases height. Check traversal against the entire known ascending sequence in each test, not just lengths or endpoints.

### 5. First compiler check — forwarding a visitor

- Wrote `main.grl` (tree first, then both tests). I used `FnMut(&K, &V)` on both traversal methods and forwarded `visit` to a child before calling it on the separator. Would lending a callback to a recursive call leave it callable afterwards?
- **limitation** — `grail check main.grl` #1, exit 1. ``error[E0006]: use of moved, borrowed or partially initialized value: `visit` may have been moved on another path`` at `main.grl:79:18` (the subsequent call); `77` marked `visit` in `self.children[i].in_order(visit)` as moved. Passing a bare mutable callable onward consumes it here. The language's move rule, not a generic key comparison, was the problem. The book's “lent for the call” (`closures.md:194–196`) did not mean I could reuse a forwarded `FnMut` by value.
- **poor-message** — Same diagnostic, help: “move it on every path or on none, or copy it (`visit.clone()`)”. The source and use sites were helpful but copying does not describe the shared mutable visitor needed for accumulating results. A suggestion to take `&mut FnMut(...)` would have saved the detour. I did not try cloning. Instead, following `closures.md:133–141` already read, I kept the public callback by value, bound it locally as mutable, and changed only the recursive helper to take a mutable reference.

### 6. Recheck — visitor fixed

- `grail check main.grl` #2 exited 0 (`ok`; 12 cached, main rechecked). No Grail warnings. The explicit `&mut FnMut(&K, &V)` worked on the first retry. Both natural generic comparisons, indexed `mem::replace`, recursive nodes, lifetime elision, string lookups and inferred closure parameters passed checking.
- Journal tooling slip (not a Grail failure): while writing the preceding entry, my command wrapper emitted a Python `SyntaxWarning` for a backslash before a Markdown backtick. It did not affect the shell command or program. Replaced that quoting with a double-backtick code span.

### 7. First executions — both passed

- The Markdown edit worked (verified with `rg`), although the wrapper also warned about a backslash before `[` in my Python string containing the `sed` pattern. Another journal tooling `SyntaxWarning`, not a Grail diagnostic. I used raw strings where escapes mattered thereafter.
- `grail run main.grl` #1, exit 0. Native build compiled and linked 13 modules; progress on stderr only. Stdout was `OK u64=50 str=10 sorted=true` and one newline. All assertions passed: 50 fresh inserts, 5 returned previous values, 50 hits after overwrites, 10 string keys with distinct values, misses in both trees, both traversal sequences and counts.
- Would the ownership-heavy splits and borrowed callbacks also work under the interpreter? `grail run --check main.grl` #1, exit 0, same stdout, empty stderr. No runtime, memory or comparison failure.

### 8. Source review and test tightening — not a failure

- Reviewed the generated files (`ls` showed a compiler-created `target/` in the formerly empty directory) and reread `main.grl`. Splitting after insertion gives 3 and 2 subtrees when an internal node overflows; both child groups stay at the same depth. Replacing just the value preserves the existing key and leaves the count unchanged.
- Should mutations depend on assertion evaluation, and can I run a formatting check? Searched `docs/reference.md` and `docs/testing.md` for `assert(`, `--release` and `grail fmt`. Testing line 38 describes a failing condition stopping the program. Reference lines 1716 and 1720 document release builds and `fmt --check`. No observed assertion problem. As a clarity precaution I moved fresh inserts out of assertions. Strengthened the numeric traversal from checking non-empty text to comparing the full expected value, sharing that expectation with the lookup test. Added an adjacent strict comparison for strings alongside the fixed ascending sequence.

### 9. Final static checks — uneventful

- `grail fmt --check main.grl` exited 0 with no output. `grail check main.grl --deny-warnings` (third type check overall, first on the stronger tests) exited 0, `ok`, no diagnostics. No need to reformat or relax warnings.

### 10. Exact output and handoff — passed

- Ran `grail run main.grl` #2 and `grail run --check main.grl` #2 under `set -e`, redirecting stdout separately. Both exited 0. `cmp` against `printf 'OK u64=50 str=10 sorted=true\n'` succeeded separately for each file; `wc -c` confirmed 29 bytes in each including the final newline. The native run's compile/link progress was on stderr. No additional compiler diagnostics.
- Reread the final tests and this journal. Added blank lines between journal entries, removed the generated `target/` (including my two stdout captures), and checked the workspace for the two requested files. No changes to the source after the final checks. The only Grail failure was the initial moved visitor; the documented explicit mutable borrow resolved it. No workaround was needed for `<` or `==` on `K`.
~~~~~~~~~~~~

### zero_alloc_codec · 14565 bytes · SHA-256 `b6e6051fb58e2bf840a24d99feadd05411d962ea427f33b84b25924737c22007`

~~~~~~~~~~~~text
# Newcomer journal — zero-allocation packet codec

Entries are in work order. **Lookup** and **check** mark ordinary steps, not problems. I label friction separately as `doc`, `limitation`, `bug` or `poor-message` and record the outcome. Paths to docs are relative to `$GRAIL_HOME`. Compiler commands below use the pinned `"$GRAIL_COMPILER"` with the supplied environment on `archlinux`.

## 1. Starting point — check / lookup

Was I in the assigned directory, and where were the public language rules? `pwd` gave `/tmp/p9-astra-t18-zero_alloc_codec`; `ls -la` showed it was empty. Listed `book/` and scanned the `##` headings in `docs/reference.md`. The reference has separate sections for types (§2), control flow (§4), errors (§7), checked effects (§8) and CLI (§12). No project setup to preserve.

## 2. Representation, byte order and fallibility — lookup

Read `docs/reference.md:126–333,933–998` (§§2,7).

- Which integer and array types? Sizes/indices use `u64`. `[64]u8` is a value; use a typed repeat initializer and borrow slices, not `[]u8` (a vector). For empty input, `b""` or `[..0]` works without a zero-length fixed array. A `bool` is not implicitly an integer.
- Must I hand-shift each field? No: lines 185–195 list `load_u32_be`, `store_u32_be`, `load_u16_be` and `store_u16_be` on byte slices. They require a long enough buffer, so guard sizes before reading/writing; a short output should not receive a partial packet.
- Are the requested enum forms supported? Lines 241–253 and 270–280 give named/tuple variants, checked `Kind::from_u8(raw) -> Kind?`, `.u8()` in the other direction, automatic copy for the integer-backed kind and move by default for ordinary enums. Ordinary enums can be typed errors; `Eq` can be derived.
- How to avoid error allocation and unwrap the checked kind? Use `CodecErr!T` (not erased `!T`), `Ok`/`Err` for result matching, and consider `opt.ok_or(CodecErr::BadKind(raw))?` or `?? return` for an absent kind. `.expect` can guard expected successes. No failures so far.

## 3. Borrowed patterns, error checks, literals and CLI — lookup

Read `docs/reference.md:334–360,452–548,998–1044` (§§3,4,7) and searched that file for `$no_alloc`, `assert`, `$derive(Eq`, byte strings, borrowed matches/patterns, check/build/run and `--deny-warnings`.

- How to match an `&Packet`? §4:485–526 says shared matches copy primitive payloads and support named-field patterns. Use `match pkt` without copying the whole enum. `mut name: T = expr;` makes the array writable. Block tails can yield values. All result paths must be handled; §7:1012–1042 shows returning a bare variant in a concrete typed result. Nested patterns and `Pat := expr else { ... };` with a diverging `else` look suitable for the exact negative cases (including the payload of `BadKind`).
- Is it safe to test errors and bytes in a `$no_alloc` function? Lines 105–107 give static strings and `b"\xFF"`-style byte literals. §8:1123 includes `assert`, literal `.expect` and literal `panic` in the no-allocation guarantee, which covers the call graph. §12:1716–1717 lists `check [FILE]`, `--report effects`, `build [FILE] -o OUT`, `--release` and `--deny-warnings`.
- Tooling note (not a Grail diagnostic or a failed lookup): the Python command wrapper warned `SyntaxWarning: "\$" is an invalid escape sequence` for the search regex. The remote search still exited 0 with the expected hits. Use raw strings for backslashes from now on.

## 4. Equality, automatic imports and test commands — lookup

Read `docs/reference.md:35–55,397–431,737–784,1622–1658,1710–1722` and searched `book/chapters/` plus the reference for `load_u32_be`, `store_u32_be`, slice equality, deriving `Eq` on an enum and byte-string comparisons. The search found the byte helpers in `book/chapters/cheatsheet.md:41` and `book/chapters/bytes-and-text.md:132,135` as well as §2. For equality I got the general rule directly in §5:739–755: `$derive(Eq)` on `Packet` should give structural comparison; `&[u8]` also supports `==`. No `use` for the standard byte methods (§12:1634–1641); the cheatsheet confirms no allocation. Checked comment, borrow/index and call syntax, and the CLI entries for `run --check` (memory-checking interpreter) and `fmt --check` as additional checks. No failed builds or language issues yet.

## 5. Final syntax questions and first implementation — lookup / design

- Are `out` and `len` reserved? How do match arms end? `docs/reference.md:54–73,548–579` shows neither in the keyword lists and uses commas after match arms. Checked slice syntax via `book/chapters/bytes-and-text.md:109–174` and a search for `&buf[..n]` / `&mut name[..]` in `book/chapters/*.md` (hits: `records-and-vectors.md:49`, `bytes-and-text.md:32` for the shared prefix). For the mutable full range, §2:172–175 and §3:346 already show `&mut v[..]`. The bytes chapter confirms bounds requirements and empty byte literals.
- What is the wire layout? Use the discriminant at offset 0, the Ping value or sequence at 1–4, then Data length at 5–6 and tag at 7, or Ack flag at 5 (write 0/1, read nonzero as true). Total 5/8/6 bytes respectively. Treat `len` as a field, not a trailing payload: no byte payload is part of `Packet`. Decode the kind before the variant length check, so a lone 99 is `BadKind(99)`, not `TooShort`.
- Wrote `main.grl` with explicit guards, `.ok_or(...)?`, and `$no_alloc` throughout, including `main`. One stack array in `verify` feeds a `roundtrip` helper that checks count, independent big-endian byte literals (including high-bit bytes), then `Packet` equality after decoding just the written prefix. For each expected error I used a nested `Err(...) := ... else` with literal panic on mismatch; stdout only after verification. First question for the compiler: do these patterns, automatic byte methods, comparisons and no-allocation checks all work together?

## 6. First compiler check — check, passed

`check main.grl --deny-warnings` exited 0 with `ok` on the very first source version. The other lines were build progress (`bytes`, `order`, `ops`, `main`; 3 cached, 4 checked), not diagnostics. No warning, type error, borrow error or effect error. Next: does the layout match the formatter, what does the effect report actually show, and do the checks run under the interpreter?

## 7. Format check, effects and interpreted run — one formatting mismatch, no language failure

1. `fmt --check main.grl` **exited 1**. Diagnostic (stdout, no stderr):

```text
would reformat main.grl
  first difference at line 28
  -             if out.len() < PING_SIZE { return CodecErr::BufferFull; }
  -             out[0] = Kind::Ping.u8();
  -             out.store_u32_be(1, value);
  -             PING_SIZE
  - ...
  +             if out.len() < PING_SIZE {
  +                 return CodecErr::BufferFull;
  +             }
  +             out[0] = Kind::Ping.u8();
  +             out.store_u32_be(1, value);
  +             PING_SIZE
  + ...
```

I had kept short guards on a single line. This is normal formatter feedback, not a bug or a missing language feature. Resolution to try: apply `fmt main.grl`, inspect, then retry `--check`.

2. `check main.grl --deny-warnings --report effects:main` exited 0 with this report, not warnings:

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::main -> main::verify -> main::decode -> T?::ok_or<main::Kind, main::CodecErr> (inferred, not declared)
  $no_alloc: main::main -> main::verify -> main::decode -> [u8]::load_u32_be (inferred, not declared)
  $no_alloc: main::main -> main::verify -> main::decode -> [u8]::load_u16_be (inferred, not declared)
  $no_alloc: main::main -> main::verify -> main::encode -> [u8]::store_u32_be (inferred, not declared)
  $no_alloc: main::main -> main::verify -> main::encode -> [u8]::store_u16_be (inferred, not declared)
published summaries: non-std modules (computed effects, format 31)
  main::main: computed alloc 0 fail 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 fail-via verify block-via rt_print_seq promises no_alloc
```

The `inferred, not declared` lines for the byte helpers and `ok_or` were new to me. The summary shows `alloc 0` and `promises no_alloc`. Does `fail 1` indicate a test failure or the possibility of a trap? I will check the public effect docs before interpreting it.

3. `run main.grl --check` exited 0 with just `OK roundtrip=3 errors=4` and one newline, empty stderr. The seven cases succeeded in the memory-checking interpreter before formatting.

## 8. Effect terminology and formatting retry — lookup / resolved

Searched `docs/reference.md`, `docs/contracts-guide.md`, `docs/diagnostics.md` and `book/chapters/` for the report wording, `fail 1`, reporting commands and panic/trap semantics. Hits: `docs/reference.md:1093,1124,1139–1141,1147,1717`, `docs/contracts-guide.md:146`. No literal explanation of `fail 1` among those search hits.

Ran `fmt main.grl` (`formatted main.grl`) and retried `fmt --check main.grl` (silent success). Inspected `main.grl`: the formatter expanded the one-line guards and error `else` bodies, as expected. No need to change the codec. Next I read the matched effect sections and checked the formatted file before native execution.

## 9. Complete effect report and native builds — check, passed

Read `docs/reference.md:1087–1099,1107–1149` and `docs/contracts-guide.md:139–156`. Effect reports are static summaries, not test results. Within a package the checker can infer a callee's properties. `no_alloc` is separate from `no_panic`. For a check on the whole formatted program, ran `check main.grl --deny-warnings --report effects`, exit 0, no stderr:

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::encode -> [u8]::store_u16_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> T?::ok_or<main::Kind, main::CodecErr> (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u16_be (inferred, not declared) [4 callers]
published summaries: non-std modules (computed effects, format 31)
  main::encode: computed alloc 0 fail 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 fail-via rt_abort promises no_alloc
  main::decode: computed alloc 0 fail 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 fail-via rt_abort promises no_alloc
  main::roundtrip: computed alloc 0 fail 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 fail-via rt_fail promises no_alloc
  main::verify: computed alloc 0 fail 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 fail-via rt_fail promises no_alloc
  main::main: computed alloc 0 fail 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 fail-via verify block-via rt_print_seq promises no_alloc
  main::eq: computed alloc 0 fail 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
```

All five source functions have `computed alloc 0` and `promises no_alloc`, and the generated `eq` also has `alloc 0`. The report also shows `fail-via rt_abort` and `fail-via rt_fail`; the reference talks about a `panic` hazard, so I will check its primitive table and use the documented `effects:panic:FUNCTION` filter to relate that wording to the output.

- `build main.grl --deny-warnings -o codec`: exit 0.
- `build main.grl --release --deny-warnings -o codec-release`: exit 0.

Both compiled and linked seven modules; just progress on stderr, no compiler warnings or errors. Next question: do both binaries actually return 0 and emit only the required line, even in release?

## 10. Run results and the effect label — check / `poor-message` (resolved)

- Ran `./codec` and `./codec-release` under `set -eu`, redirecting stdout and stderr separately. Both returned 0; `printf 'OK roundtrip=3 errors=4\n' | cmp - actual.stdout` and `test ! -s actual.stderr` passed for each. The 24 stdout bytes are the line including a single LF. Listed the workspace: the builds also produced `codec.modules/`, `codec-release.modules/` and `target/` in this initially empty directory. Those and the two executables and captures are disposable build/test artifacts, not deliverables.
- Repeated `run main.grl --check` on the formatted source, exit 0 with the same exact stdout and no stderr. No failed assertions or error-case mismatches.
- Read the primitive table, `docs/reference.md:1100–1106`. Line 1103 calls reaching a failure entry such as `rt_abort` or `rt_fail` the `panic` hazard. Ran `check main.grl --deny-warnings --report effects:panic:main` to confirm (exit 0, empty stderr). Here is the informational report; the runtime path was printed by the tool, **not** opened:

```text
offending call paths for $no_panic from main::main (2 leaves, 25 sites)
branches (worst first):
  1. main::verify: 2 leaves (20 sites) worst [trap] rt_abort
  2. rt_print_seq: 1 leaf (5 sites) worst [trap] rt_abort
offending leaves (worst first):
  1. [trap] rt_abort (17 sites, 9 callers, depth 2)
     path: main::main -> rt_print_seq -> rt_abort
     at: /home/shulgin/grail/.work/gate4-ca4f0d026/checkout/compiler/runtime.grl:4215
  2. [trap] rt_fail (8 sites, 4 callers, depth 2)
     path: main::main -> main::verify -> rt_fail
     at: main.grl:102
```

**`poor-message`**: The successful effect report says `fail 1` / `fail-via`, but the reference and filter call this `panic`. I initially had to determine whether “fail” described an actual failed check. The primitive table and filtered call paths resolve it: this is possible reachability of a trap, including the deliberate test failure branches, not an observed failure or an allocation. The program promises `$no_alloc`, not `$no_panic`. Calling the field `panic` or giving a short legend would have saved that detour. No code change required. The inferred dependency lines are ordinary reporting, not a bug.

## 11. Cleanup — check

Removed the generated native binaries, their adjacent module directories, local `target/` and the two output captures. Final directory and file review: retain `main.grl` and `friction.md` only. No rejected Grail code, compiler warnings, language limitations or correctness bugs encountered. The formatter retry was a layout correction, not a language workaround.

~~~~~~~~~~~~

### http_server · 14659 bytes · SHA-256 `c90c979ce482fc196127061062225c501d7278140e223b096c9b62d8476ab6a5`

~~~~~~~~~~~~text
# Grail HTTP server — newcomer journal

Chronological notes from the assigned archlinux workspace. Locations are relative to `$GRAIL_HOME`; `chapters/` and `examples/` below mean `book/chapters/` and `book/examples/`. I use **doc**, **limitation**, **bug**, or **poor-message** for friction, not for successful lookups, design decisions, or ordinary test cases. The only Grail executable I use is `"$GRAIL_COMPILER"`. No grader.

## 1. Starting from an empty directory

- **Setup, no failure.** Confirmed the paired peer and `pwd`, listed the assigned directory (empty), `book/` and the size of `docs/reference.md` (1,742 lines). `rg` and `python3` are available for documentation search and a client-side test harness. No project scaffolding to preserve or modify.
- **Discovery, no Grail failure.** Where are the introductions, real sockets and task examples? Listed `chapters/` and `examples/`, searched reference headings and TCP/task_scope/flush/HTTP, and located matching chapters/examples. This found reference §§6 and 10, `standard-library.md`, `concurrency.md`, etc. The Python command wrapper warned `SyntaxWarning: "\." is an invalid escape sequence` for my search string. It ran successfully; used raw strings for such escapes subsequently. This was my quoting, not a Grail diagnostic.
- **Lookup, no failure.** Which network interface, how to flush, and how to interrupt accept? Searched the chapters, examples and all nine permitted `docs/*.md` files for TCP/socket/HTTP/flush/stdout/poll/reactor/nonblock/timeout. Relevant hits: `docs/authority.md:55–63` distinguishes the grant with no accept timeout from `socket`; `chapters/host-io.md:14` explains unbuffered output. The search also surfaced simulated networking, FFI details and package authority rules; not needed here. Read `docs/reference.md:846–878,1319–1389`: linear close consumes even on error, tasks can own moved values and share outer borrows, scope waits even for dropped task handles, traps are not normal cleanup. Avoid panics in handlers; shutdown can wake accept independently of scope cancellation.
- **Lookup, no failure.** Exact signatures and shutdown order? Read `chapters/standard-library.md:69–185,425–435`. Use `ip::Ip::parse`, IPv4 `socket::bind(&addr, 0, false)`, infallible `port()`, unbuffered `println`, `accept(0)` (0 means wait indefinitely), timed slice reads (0 bytes = EOF), `write_all` (fallible bool, false on disconnect, SIGPIPE ignored on Linux), `shutdown().ignore()` to stop listening, `close().ignore()` still required. `serve_one` shows a deferred close with `?`. `chapters/concurrency.md:295–380` shows the scope captures, moving each stream to a task, shutdown vs cancellation and why to bound idle reads. I plan to borrow one outer listener, not cancel the whole scope. `chapters/introduction.md:1–70` and `examples/hello.grl` confirmed the entry point, printing and general run/fmt workflow. Did not follow links outside the allowed documentation.

## 2. Syntax and design lookups

- **Lookup, no failure.** Can a handler share the listener and also own a stream? `chapters/concurrency.md:374–402` shows how to repeat the borrow on both capture lists. How to build a single file? Searched `chapters/modules.md` and `docs/reference.md` for build/check/fmt, `.grl` and `-o`. `modules.md:24–30` and reference §12, esp. 1716–20: no manifest necessary, `check main.grl`, `build main.grl -o ...`, `fmt [--check] main.grl`. No need to search implementation files.
- **Lookup, no failure.** Can the request line and echo stay bytes? Searched `chapters/bytes-and-text.md` for split/find/prefix/equality/append and read `examples/bytes.grl`, `examples/text_methods.grl`. Then read `bytes-and-text.md:18–140` in two passes and searched chapters/examples, `docs/reference.md` and `docs/style.md` for find/strip/split_once/get/starts_with/extend/append/parse_u64. Byte slices avoid UTF-8 conversion and let Content-Length count exact bytes; `.find` and `.starts_with` are available, `.append` rather than `extend`. A plain f-string can't interpolate arbitrary bytes as text. Use a formatted header plus raw body bytes. `examples/text-format.grl` confirmed interpolation and literals. Followed up in `chapters/standard-library.md:1–57`: implicit methods on byte views, `.find` gives an optional byte index, `.parse_u64` optional number, `use` finds standard modules via GRAIL_HOME.
- **Lookup, no failure.** How to slice, branch on optional results, return from main and avoid unhandled results? Searched `chapters/enums-and-errors.md` and reference for `while` patterns, `ignore`, `?` and main. Read `docs/reference.md:172–215,500–539,944–980,1004–1019`. Vectors borrow as slices, patterns must handle linear/error alternatives, `?` propagates, `.context` can report startup errors via `main() -> !()`. Searched `chapters/concurrency.md` for atomic/deadline/timeout in case explicit signalling is needed. No compiler invocations yet.

- **Follow-up, no failure.** Are deadlines absolute or relative? `chapters/concurrency.md:180–201,403–426` (and deadline search of chapters/reference) clarifies atomic operations and that `task_scope(body, ms)` is relative; inside a task it covers the body's waits too. `chapters/enums-and-errors.md:197–222` shows a fallible main with `.context(...) ?`. No shutdown flag needed in my first version: accept indefinitely until an error, wake it with shutdown.

## 3. First implementation

- **Design / questions to test.** Wrote `main.grl` directly. One scope spawns a task for each stream, with an inner five-second deadline for all I/O. Move into the handler, defer close, explicitly consume I/O failures per connection. Wait for CRLF-CRLF (including fragmented requests), cap the buffer at 64 KiB, use the method and path, leave the echo suffix byte-exact and exclude query strings. One response and close, not keep-alive. Initially just read through the headers; will check normal POST and whether to drain any declared body. Intend shutdown to refuse new connections even before sending `bye`, while still servicing previously accepted streams. Will test compiler acceptance of nested captures, `?` in the write condition, and byte-slice methods.

- **Check 1, success.** `"$GRAIL_COMPILER" check main.grl --deny-warnings` reported `ok` (9 cached, 8 checked). No warnings or errors, including the two `[move stream, &listener]` capture lists, `.context`, byte slicing and fallible writes. Next, format and build the native binary.

- **Format/build 1, success.** Ran `fmt main.grl` (`formatted main.grl`), `fmt --check main.grl` (silent success), `build main.grl -o server --deny-warnings` (linked 17 modules; no diagnostics). Inspected formatted source and workspace. Build also made `server.modules/` and `target/`; these and the binary are my generated artifacts to remove at the end.

## 4. First wire tests

- **Test setup.** Using inline Python only as an external client via the prefixed peer shell. Start `./server` with stdout/stderr piped, require a prompt `LISTEN <positive integer>\n` without sending input, open loopback sockets, read through EOF and compare the entire response (including CRLF, length, close and exact body), check clean process exit and empty stderr. Kill in cleanup only if a test leaves a server running.

- **Wire test 1, passed** (`LISTEN 34127`). Exact matches for health, echo (`hello`, empty suffix, slash and percent escapes, UTF-8 `café`, 18,000 bytes), echo with query excluded, and 404 for `/`, `/not-found`, `/healthz`, wrong methods and near-miss shutdown. Held a partial echo open while health and shutdown with `Content-Length: 0` succeeded. New connection refused after `bye`; process still alive. Completed the partial request including the terminator split across sends and got the correct response and EOF. Exit 0, no extra stdout/stderr. Next question: do descriptors accumulate or waits stall under concurrency, peer resets and an idle socket?

- **Concurrent and idle tests 1, passed.** `LISTEN 46143`: set the harness/server soft FD limit to 128, held 12 partial echoes, made 80 early closes (partial requests and resets with `SO_LINGER`), then verified 600 distinct responses via 24 client threads. Shutdown refused a new connection and all 12 held requests completed afterwards. `LISTEN 44091`: held a fully idle connection through health and shutdown; idle peer received EOF at 5.00s. Both servers exited 0 with no extra output. This exercises repeated descriptor reuse (not a proof about all failure paths); nested deadline worked. Next: does the first version's header-only approach suffice when an ordinary POST has a split or large body?

- **bug — my implementation, not evidence of a Grail bug.** POST probe (`LISTEN 44133`): the 404 was already readable within 150 ms for `POST /missing` before sending its declared eight-byte body. A 180,000-byte `POST /shutdown` produced `ConnectionResetError(104, 'Connection reset by peer')` at the client even though the server exited 0 with empty stderr. Closing a TCP socket with unread data can reset the peer. The header-only shortcut in my first implementation isn't enough for these requests. Fix plan: consume outstanding Content-Length bytes in bounded pieces before routing; do not shut down on an incomplete body. Keep the per-exchange deadline and the same deferred close.

## 5. Fix and retry

- **Lookup, no failure.** How to case-fold field names, use optional parsing and limit reads to the outstanding byte count? Searched chapters/examples, `docs/reference.md`, `docs/style.md` for `to_lower`, `write_fmt`, `min`, trim/parse and `?? continue` / `?? return`; re-read my formatted file. Followed up in reference 209–222,457–469 (prefer validated text and `to_ascii_lower` for header names, `saturating_sub` for delimiter overlap, `min` for clamping reads), `chapters/standard-library.md:52–68` (digit parsing, formatting, errors), `docs/style.md:481–496` (raw byte vs text formatting; kept separate header and byte body writes). No need to decode the echo as text.
- **Revision 2.** Use the delimiter offset to count already buffered body bytes; validate numeric length and read the rest in at most 8 KiB chunks. Handle `Expect: 100-continue` for a client waiting to send a body. Do not act on premature body EOF. Kept a single deadline for the exchange. Questions for the checker: does the borrow in the slice bound work, and can `?? continue` handle fallible byte-to-text conversion?

- **limitation — borrow ordering, not a bad diagnostic.** `check main.grl --deny-warnings` failed (exit 1), so the chained fmt/build did not run. Only diagnostic:

  ```text
  error[E0006]: use of moved, borrowed or partially initialized value: `buf` is borrowed exclusively, so it cannot be read here
    --> main.grl:62:49
  62 |         n := stream.read(&mut buf[..left.min(buf.len())], 0)?;
     |                                  - the earlier borrow of `buf` starts here
  62 |         n := stream.read(&mut buf[..left.min(buf.len())], 0)?;
     |                                                 ^
     = help: end the earlier borrow before you read `buf`, or split the borrows into separate statements
  ```

  I expected the length calculation might finish before the mutable slice borrow, but Grail starts that borrow first. The help is actionable. Retry with `count := left.min(buf.len());` before `&mut buf[..count]`.

- **Retry passed.** `check main.grl --deny-warnings` reported `ok`, `fmt main.grl` formatted, `build main.grl -o server --deny-warnings` linked cleanly (16 cached, 1 compiled). E0006 resolved without a cast or unsafe code. `?? continue` worked. Reran the same body probe (`LISTEN 42951`): no early reply during 150 ms, sent the eight bytes then got a clean 404. The 180,000-byte shutdown POST got exact `bye` and EOF. Exit 0, no extra output. The observed reset is resolved. Next questions: what if the peer disconnects mid-body, requests `100 Continue`, uses mixed-case names, sends minimal/oversized headers, or multiple accepted clients request shutdown?

- **Edge cases passed** after inspecting the formatted revision. `LISTEN 36393`: an incomplete shutdown body followed by EOF didn't stop the server. Mixed-case Content-Length and Expect headers gave the interim 100 response; health remained available while only 40,000 of 70,000 bytes were sent, then 404 and EOF after the rest. Minimal header terminator worked, a full unterminated 65,536-byte header got 431, and an echo containing byte `ff` round-tripped. A shutdown POST split across two body sends returned `bye` and refused new connections. `LISTEN 41957`: six previously accepted POSTs completed together; all six received `bye` despite repeated shutdown calls. Both runs exited 0 with no extra output.

## 6. Final regression

- **Verification plan.** Recheck formatting, warning-strict type/borrow checking and native build on the final formatted file, then rerun the original wire, descriptor/concurrency and idle tests on that same version. Review the journal and generated workspace files before cleanup.

- **Final regression passed.** `fmt --check main.grl` silent success, `check main.grl --deny-warnings` reported `ok`, `build main.grl -o server --deny-warnings` linked successfully (17 cached). Repeated full route/framing and split-request drain (`LISTEN 38403`), 600 exchanges with 24 client threads plus 80 early closes and 12 held requests at FD limit 128 (`LISTEN 46855`), idle deadline (`LISTEN 46715`, 5.00s). In each case shutdown refused new connections, previously accepted streams finished or timed out as intended, exit 0, no extra stdout/stderr. No more Grail diagnostics or runtime surprises. Reviewed journal and directory listing.
- **Boundaries / non-failures.** This is a one-request-per-connection server for the requested HTTP/1.1 routes, not a general HTTP stack. I tested no-body and Content-Length requests, not chunked uploads. It uses a 64 KiB header limit and five-second per-connection deadline. An accept error ends the loop; a connection error does not cancel other connections. Each stream has one deferred close on normal and propagated-error paths; the listener is shut down separately and closed once after all its borrowers finish. No compiler bug or unclear diagnostic encountered; the notable issues were my initial body-handling bug and the borrow-ordering limitation above.
- **Cleanup.** Removed only the generated binary `server` and generated directories `server.modules/` and `target/` from this initially empty workspace. Final check: only `main.grl` and `friction.md` should remain. No official grader run.
~~~~~~~~~~~~

