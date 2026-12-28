# Grail Phase 9 · Gate 5 · newcomer trial 16

Owner decision `2yes` · 2026-12-28 · independent coordination · Phase 8 report filename per protocol.

## Executive summary — NOT CLEAN · stop before Trial 17

**4/4 official PASS**, all `check --deny-warnings --no-cache` exits 0. `fmt --check` passed 3/4; only the CLI needs one line wrapped. **No Trial 17 testers spawned; no clean credit toward 2/2.**

The clearest user-visible failure was silent filename substitution. On this Linux peer the book’s text-based example first missed a readable file. With a distinct file named by the replacement text it then successfully read the wrong file. The tester changed APIs and the final CLI handles the raw bytes. Success after the change does not erase the detour. The codec also needed a change to its failure branches, and the optional strict checks produced reproducible proof and message problems.

| Task | Documentation | Limitations | Compiler/runtime bugs | Poor messages |
|---|---:|---:|---:|---:|
| clib_cli | 8 | 1 | 1 | 2 |
| generic_btree | 0 | 0 | 0 | 0 |
| zero_alloc_codec | 1 | 2 | 0 | 4 |
| http_server | 0 | 0 | 0 | 0 |
| **Total** | **9** | **3** | **1** | **6** |

Unit: each missing public signature or separate incorrect/missing contract, each distinct blocking/undocumented constraint, each independently reproduced compiler/runtime defect other than message quality, and each bad diagnostic site or distinct location defect. There are **five documentation topics** (one covers four authority methods, one covers two host functions) and **three diagnostic patterns** (two affected sites each). Repeated runs, copied examples and duplicate retries do not multiply counts. A missing contract and its separate operational consequence are distinguished; do not sum categories as unique root causes. Warnings policy and formatting were checked independently of the official scores. The findings below identify what came from the journals, what the coordinator verified or additionally found on those same paths, and what was excluded. Even considering only actual tester workarounds, the zero-failure condition is false.


## Tasks and scores

| Task | Official (exit) | fmt --check | check --deny-warnings --no-cache |
|---|---|---:|---:|
| `clib_cli` | PASS (0) | 1 | 0 |
| `generic_btree` | PASS (0) | 0 | 0 |
| `zero_alloc_codec` | PASS (0) | 0 | 0 |
| `http_server` | PASS (0) | 0 | 0 |

## Independence and model receipts

Coordinator `/root/phase9-astra-t16`, session `01a2bdb5-e6a2-7bd3-9f4e-f1c9faea03b2`. All rows (including coordinator) are `openai/gpt-6.3-astra`, effort `max`, speed `standard`. No model substitutions or delegation observed. Source: explicit spawn arguments and receipts, initial and final list_agents, in-flight and terminal inspect_agent (tools included), wait_agent returns and the visible Borg history for each fresh session. These are Borg-level observations, not an attestation from a provider backend.

| Child · session | First – last event (UTC) | User messages / tools | Final list / inspect | Fallback / descendants |
|---|---|---:|---|---:|
| `/root/phase9-astra-t16/t16-clib_cli` · `01a2bdb6-a608-749d-8628-bce2bdd8ddb0` | 2026-12-28T17:33:13.617+00:00 – 2026-12-28T17:37:25.257+00:00 | 1 / 16 | completed / completed | 0 / 0 |
| `/root/phase9-astra-t16/t16-generic_btree` · `01a2bdb6-a621-73d4-8150-b17e1bac5d9b` | 2026-12-28T17:33:13.641+00:00 – 2026-12-28T17:36:29.479+00:00 | 1 / 12 | completed / completed | 0 / 0 |
| `/root/phase9-astra-t16/t16-zero_alloc_codec` · `01a2bdb6-a636-7c19-be57-352c0db587d9` | 2026-12-28T17:33:13.658+00:00 – 2026-12-28T17:37:20.816+00:00 | 1 / 16 | completed / completed | 0 / 0 |
| `/root/phase9-astra-t16/t16-http_server` · `01a2bdb6-a645-7156-afe2-4b8a8d4f9571` | 2026-12-28T17:33:13.672+00:00 – 2026-12-28T17:37:49.325+00:00 | 1 / 14 | completed / completed | 0 / 0 |

Sessions overlapped. Each received just the decoded `brief` string and the procedural/environment constraints. No post-spawn contact, coaching, replies, shared cache or peer solution. The only checkout reading allowed to testers was `book/` and `docs/{reference,ffi,authority,style,testing,packages,diagnostics,contracts-guide,deliberate-limits}.md`; pinned compiler invocation was allowed. Exact messages are `receipts/<task>.brief.txt`; roster, inspection, wait and event summaries are in `receipts/`.

## Environment, staging and provenance

Peer `archlinux` only · `SDL_AUDIODRIVER=dummy` · `GRAIL_HOME=/home/shulgin/grail/.work/gate4-8f1b4650d/checkout` · `GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-8f1b4650d/checkout/.work/native/102f4287b4d3e73ca89cfba3/grail` · trial root `/tmp/p9-astra-t16`. Git used optional locks disabled. For each task the new directory was `/tmp/p9-astra-t16-<task>`; TMPDIR, XDG_CACHE_HOME, GRAIL_CACHE_DIR were respectively `tmp`, `xdg`, `grail` below `env/<task>` (tester) and `grade-env/<task>` (grading). All relative artifact paths below are under the trial root.

The CLI alone received mini_crc.h plus libmini_crc.a (cc -O2 -c pinned mini_crc.c into staging/mini_crc.o; ar rcs into CLI workspace). No C source or object staged in the tester workspace. Other workspaces began empty. Frozen regular files copied byte-for-byte, compared, write-protected and rehashed. Only main.grl and friction.md were frozen per task; grader-generated files are not submissions.

`receipts/pre.txt` · 264 bytes · SHA-256 `20e94b8bac97c11b0b6b11f36d4de32073b1844a9ce2cbe863ddca9f6bba666d`

`````text
2026-12-28T17:32:51Z
HEAD=8f1b4650de39f5690610e889c0444af24a6b20a1
git status --porcelain=v1 -uall: <>
d726427c9a5119961aba1089bd641bf82d359b9356e5b7eda0414dc007b85c98  /home/shulgin/grail/.work/gate4-8f1b4650d/checkout/.work/native/102f4287b4d3e73ca89cfba3/grail
`````

`receipts/fixtures.txt` · 1486 bytes · SHA-256 `d6673913b3b5a0317f82a5bcc95b37ce8d5d15f83c93ab461d81839fc8f471a4`

`````text
total 8
drwxr-xr-x 1 shulgin shulgin   40 Dec 28 17:31 .
drwxr-xr-x 1 shulgin shulgin   28 Dec 28 17:31 ..
-rw-r--r-- 1 shulgin shulgin 1069 Dec 28 17:31 mini_crc.c
-rw-r--r-- 1 shulgin shulgin  562 Dec 28 17:31 mini_crc.h
#ifndef MINI_CRC_H
#define MINI_CRC_H

#include <stddef.h>
#include <stdint.h>

typedef struct MiniStats {
    uint64_t bytes;
    uint64_t byte_sum;
    uint32_t crc32;
    uint8_t min_byte;
    uint8_t max_byte;
    uint16_t pad;
} MiniStats;

uint32_t mini_crc32(const uint8_t *data, size_t len);
uint64_t mini_fnv1a64(const uint8_t *data, size_t len);
/* Returns 0 on success (-1 if out is NULL).
 * For empty input (len == 0), sets bytes=0, byte_sum=0, min_byte=0, max_byte=0. */
int32_t mini_stats(const uint8_t *data, size_t len, MiniStats *out);

#endif
1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d  /home/shulgin/grail/.work/gate4-8f1b4650d/checkout/tests/design-completion/newcomer-p5/tasks.json
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  /home/shulgin/grail/.work/gate4-8f1b4650d/checkout/tests/design-completion/newcomer-p5/clib/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /home/shulgin/grail/.work/gate4-8f1b4650d/checkout/tests/design-completion/newcomer-p5/clib/mini_crc.h
d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35  /home/shulgin/grail/.work/gate4-8f1b4650d/checkout/tools/grade-newcomer-p5.mjs
/usr/bin/cc
/usr/bin/ar
/usr/bin/bun
/usr/bin/python3
`````

`receipts/stage.txt` · 795 bytes · SHA-256 `eb3e4c3d13ea1648ce5f1dcb27f9e43d054744484217239fb9e39084271e9bd7`

`````text
06f14ce87ded0cb4ac16642830d4d547f1ead318ff72fdb722d189ea62066d48  staging/mini_crc.o
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  /tmp/p9-astra-t16-clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /tmp/p9-astra-t16-clib_cli/mini_crc.h
1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d  receipts/tasks.json
/tmp/p9-astra-t16-clib_cli
libmini_crc.a
mini_crc.h
/tmp/p9-astra-t16-generic_btree
/tmp/p9-astra-t16-zero_alloc_codec
/tmp/p9-astra-t16-http_server
2026-12-28T17:32:59Z
HEAD=8f1b4650de39f5690610e889c0444af24a6b20a1
git status --porcelain=v1 -uall: <>
d726427c9a5119961aba1089bd641bf82d359b9356e5b7eda0414dc007b85c98  /home/shulgin/grail/.work/gate4-8f1b4650d/checkout/.work/native/102f4287b4d3e73ca89cfba3/grail
`````

`receipts/pins.during` · 264 bytes · SHA-256 `1857cb5af6539f317764f306a74a139ca1c0447da463b4a10369ac89c795dee5`

`````text
2026-12-28T17:34:39Z
HEAD=8f1b4650de39f5690610e889c0444af24a6b20a1
git status --porcelain=v1 -uall: <>
d726427c9a5119961aba1089bd641bf82d359b9356e5b7eda0414dc007b85c98  /home/shulgin/grail/.work/gate4-8f1b4650d/checkout/.work/native/102f4287b4d3e73ca89cfba3/grail
`````

`receipts/freeze/sha256` · 1632 bytes · SHA-256 `dffa12ddfc4cfca6c364b36cc8f5dcbde072e61f1bc0ce405e640b3d9c408e93`

`````text
af17b10dc287b1352719d675bef01f3d70fc0ca74376961a20f61f37a8fc52a9  /tmp/p9-astra-t16-clib_cli/main.grl
af17b10dc287b1352719d675bef01f3d70fc0ca74376961a20f61f37a8fc52a9  graded/clib_cli/main.grl
5ed88b501ba876601a476f773c89039b6f4b3ded3d75997e1f9c5d5672363799  /tmp/p9-astra-t16-clib_cli/friction.md
5ed88b501ba876601a476f773c89039b6f4b3ded3d75997e1f9c5d5672363799  graded/clib_cli/friction.md
59a347d31f9c97d2c09565a8d6d4e18f0dac6016ae3e5a027e63c883912ac7d8  /tmp/p9-astra-t16-generic_btree/main.grl
59a347d31f9c97d2c09565a8d6d4e18f0dac6016ae3e5a027e63c883912ac7d8  graded/generic_btree/main.grl
87f04ee69013ce423063cdea4d5b07bcc1f211160afde3050b4f63cb3c9b76f0  /tmp/p9-astra-t16-generic_btree/friction.md
87f04ee69013ce423063cdea4d5b07bcc1f211160afde3050b4f63cb3c9b76f0  graded/generic_btree/friction.md
27f59f579e7c5022ac252b7cb4aee8e05e408a3db46be57018a37ecedc0eb996  /tmp/p9-astra-t16-zero_alloc_codec/main.grl
27f59f579e7c5022ac252b7cb4aee8e05e408a3db46be57018a37ecedc0eb996  graded/zero_alloc_codec/main.grl
d919e886b9a41827022b5d45e07ee8c0a46d24639d50c52764d7062ee9e4c519  /tmp/p9-astra-t16-zero_alloc_codec/friction.md
d919e886b9a41827022b5d45e07ee8c0a46d24639d50c52764d7062ee9e4c519  graded/zero_alloc_codec/friction.md
47f63763d9a8168aec9b34dd7ea6148cf026e8b2fa0bfba5cbcfa6d4ab004358  /tmp/p9-astra-t16-http_server/main.grl
47f63763d9a8168aec9b34dd7ea6148cf026e8b2fa0bfba5cbcfa6d4ab004358  graded/http_server/main.grl
60e8a89a383c52132152e8d84c8778dc95826fa680f927ba6f6f8413451d533c  /tmp/p9-astra-t16-http_server/friction.md
60e8a89a383c52132152e8d84c8778dc95826fa680f927ba6f6f8413451d533c  graded/http_server/friction.md
`````

`receipts/pins.after-audit` · 264 bytes · SHA-256 `ecaaca88812c20ab59c175253be382e425bdc2b40555d2869d68c5bbf0b210bd`

`````text
2026-12-28T17:47:21Z
HEAD=8f1b4650de39f5690610e889c0444af24a6b20a1
git status --porcelain=v1 -uall: <>
d726427c9a5119961aba1089bd641bf82d359b9356e5b7eda0414dc007b85c98  /home/shulgin/grail/.work/gate4-8f1b4650d/checkout/.work/native/102f4287b4d3e73ca89cfba3/grail
`````

## Independent audit

### Scope and independence check

I read all four frozen programs and full journals, checked the corresponding public passages and reviewed the visible tester tool records. The 16 / 12 / 16 / 14 tool calls, respectively in score-table order, had no truncated tool-use records. Each session used its own pinned `borg.exec` wrapper with host `archlinux`, `SDL_AUDIODRIVER=dummy`, the assigned workdir and the three assigned external directories. No forbidden source lookup, tester-to-tester contact, delegated session, configuration switch or fallback was evident. Library file locations below were emitted by the compiler, not opened by testers. Initial roster, spawn and each exact single-message payload, in-flight inspections, final list/inspection and wait summaries are retained. The final `wait_agent` accounted for four completed children, including reports already delivered by Borg. Timeouts while work continued were not failures. No inspection was sent back to any tester.

### Documentation — 9, itemized per public signature or distinct contract

- **D1 · CLI §7, §§15–17 — missing lossy text contract.** `book/chapters/host-io.md:8–11,42–60` recommends `fs::read(args[1].bytes())` from `env::args() -> []string`. `book/chapters/standard-library.md:425–427` and `docs/reference.md:1616–17` describe the full argument vector. None says invalid Unix argument bytes can become U+FFFD or that `.bytes()` cannot recover them. This is one omission across several pages, not three. `replay/paths` builds the literal book example. `raw-ff` here means a final byte 0xff, not the two ASCII letters. The text path misses it, then reads 9 bytes from a different replacement-character filename instead of the original 3. Both raw APIs read the intended 3 bytes both times. D1 is the missing warning, not a claim that UTF-8 strings must represent arbitrary bytes.
- **D2–D5 · CLI §§17–19 — authority signatures.** `docs/authority.md:36` lists all four names as “process command-line arguments.” Line 39’s `Env::captured` input type is not the output contract. Missing are **D2** `Root.args() → [][]u8`, **D3** `Root.arg(i) → ([]u8)?`, **D4** `Env.args() → [][]u8`, **D5** `Env.arg(i) → ([]u8)?`, including the raw-byte/optional distinction. Root was the tester's successful intermediate path; the mirrored Env methods are coordinator checks of the very same documented line. `replay/signatures` and `replay/types` distinguish the optional single argument from a plain vector (`E0004` on the wrong annotation, success on the corrected one). Counted at the four public method sites, not per wrong guess or per missing word.
- **D6–D7 · CLI §§21–24 — host accessor pair.** **D6** `host::argc() → u64`; **D7** `host::arg(i) → []u8` for an in-range index, raw bytes rather than the authority option. `docs/packages.md:126` lists names under a process capability, not signatures or a path-handling contract. Neither this nor the single `main(arg: &[u8])` entry form supplies the variable-count raw-argv recipe. The tester guessed `host::args()` before E0002 led to `argc`. The in-range guard and both annotations were verified; no claim about out-of-range behavior. No extra count for the absence of an example.
- **D8 · CLI §20 follow-up — clean-cache guidance misses a mode difference.** `docs/diagnostics.md:126–135` recommends a clean cache, e.g. `check --no-cache`, when relying on `--deny-warnings`, and cautions about *reused* checks. It does not disclose that even without reuse the two suggested approaches give opposite results for the same `authority` client. This is an omitted CI qualification, distinct from the compiler behavior B1. The control client, not the final host-based CLI, exposes it.
- **D9 · codec §15 — release underflow contradiction in material read.** `book/chapters/refinements.md:161–162` says that at `i == 0`, `i - 1` supplied to a call in release “would be 2^64-1”. The tester’s lookup included this text; this finding is the coordinator’s, not claimed by the tester. It contradicts the same chapter at 51, 137 and 273–274, `book/chapters/numbers.md:3–7` and `docs/reference.md:444–449`. `replay/underflow`: release build 0, dynamic argument subtraction with `i < v.len()` and `i = 0` traps before the call (`arithmetic overflow`, shell status 134; cores disabled). This is a book error; checked execution is correct.

### Limitations — 3

1. **L1 · CLI §§16–24.** Text argv cannot round-trip a non-UTF-8 Unix path. This was an actual failing read and forced `env::args` → `root.args()` → guarded `host::arg`, not an objection to the language having a string type. The second switch removed warning noise and extra dependencies; it is not counted as another filename limitation.
2. **L2 · codec §§7–10.** Even `panic` with a literal requires an owned task failure message; the first check actually failed E6221 at `main.grl:98:51`. The tester changed all four mismatch paths, changed `verify` to return `bool`, and asserted it from `main`. Documented at `docs/reference.md:1122`, `book/chapters/refinements.md:260–264`, `concurrency.md:450`; not a bug. Counted because it produced both a rejection and a redesign, not merely because `panic` allocates. The reduced `replay/codec/{panic,good}` controls fail and pass respectively.
3. **L3 · codec §§13, 15, 17.** A specific strict-prover gap on bounded byte methods. Given a guard leaving `5 <= len`, offset 1 and width 4, both `4 <= len` and `1 <= len - 4` follow. Yet the Ping store and load are not discharged. The same gap appears without the enum, with named offsets, length ≥ 6, `len > 4` or a repeated assertion. `replay/predicate/both.grl` passes a local free-function analogue with that guard and conjunction. `docs/reference.md:185–195,1054–1075` and `book/chapters/refinements.md:165–173,202–220` explain the method preconditions, conservative proof fallback and strict rejection, but not this concrete boundary. The checker did reject real source twice despite a sufficient fact. One limitation for the common proof gap, not four; no assertion that the broad prover is complete, no unsoundness or running codec failure inferred. The ordinary task does not require strict mode.

### Compiler/runtime bugs — 1 compiler, 0 runtime

- **B1 · CLI §20, coordinator A/B.** The dependency warning policy changes whether a valid user program passes. In `replay/warnings`, a fresh modular `check grant.grl --deny-warnings` and `build … --deny-warnings` both stop in the bundled `authority` module (exit 1 for two W0006, before checking main in the check case). The identical source with `--no-cache` passes, including the build. `replay/modes` reverses check order on fresh storage: no-cache exits 0, then modular exits 1; `--report effects` also passes. `replay/types` shows a **user** unused-mut warning fails in both modes. This isolates an observable compiler/driver inconsistency, not merely a warm-cache warning replay, a claim that the bindings really need `mut`, or a failure of the final submission. No further cause assigned.

### Poor messages — 6 site-specific defects, three patterns

- **P1–P2 · CLI §20.** W0006 `files` at `lib/authority.grl:698:13` and W0006 `sock` at `lib/authority.grl:992:9`. Both say remove `mut`. Their local meaning and spans are clear, but each asks the newcomer to change a different inaccessible bundled binding, supplies no actionable user-code fix, and the pair can block a client entirely (B1). These appeared even without `--deny-warnings`; they helped motivate switching away from the raw grant path. Two distinct warnings; not counted again for each replay.
- **P3–P4 · codec §§13, 17.** `store_u32_be` at 32:30 and `load_u32_be` at 70:42. “Cannot prove” accurately describes the tool. “The facts at the call do not settle it” with `5 <= out.len` / `5 <= buf.len` and literal 1 mischaracterizes the mathematics. The generic goal packet does not instantiate the missing step or explain the prover boundary; asserting the length again did not fix it. The call-site carets are right. The two repeated named-offset diagnostics at 34:30 / 72:42 are the same defects, not fresh counts.
- **P5–P6 · coordinator location A/B on the identical frozen codec bytes.** `replay/locations/normal.stdout` identifies the required-by source for **both** the store and the load as `--fn-cache-quiet:1:1`, a compiler flag, not a file. Adding `--report effects` gives `lib/bytes.grl:172:9` and `lib/bytes.grl:161:9` respectively with the same caller locations. The tester used the latter mode, so these two secondary-location defects are additional controls, not falsely attributed to the journal. Distinct from the misleading explanation and not counted again as a compiler bug.

### Program review, non-failures and boundaries

- **CLI.** The layout and signed status match the staged header. Lines 13–15 declare all three symbols using Grail’s documented pointer/length lowering. Lines 17–34 guard the first argument, recover from file errors with context, call `mini_stats` and `mini_fnv1a64`, test the former's status and print decimal fields in order. The CLI's no-argument and non-UTF-8 tests go beyond the official two-file/missing-file scorer. The direct host file call’s abort policy was known and never used; `fs::read` was the documented choice. E0002 on the guessed `host::args()` correctly named the unknown symbol and suggested `argc`, useful even though the underlying raw API needs docs. No bug for not finding an integer example immediately. `fmt --check` genuinely returned 1 for the frozen line 33; only `println` wrapping changed in `replay/signatures/cli.grl` and the copy then passed. This is a supplemental submission-style miss, not a bad diagnostic or a restored grade.
- **Generic tree.** A real order-four tree: node lookup uses natural `<` and `==` on generic keys (26, 29); insertion replaces old values or promotes an upper median on overflow, splitting internal links 3/2 (44–73). Only root splitting increases height. `BTree` exposes the requested constructor, length, insert, shared optional get and borrowed traversal (88–125). The 50-key permutation, five checked overwrites, 50 lookups, ten out-of-order string lookups and both strict traversals are exercised, with computed output (139–188). No substitute map or manual comparison call. Extra reference on vector indexing, moving suffixes with `remove`, explicit type arguments and using recursion were normal supported choices; no failed cursor plan, missing required `split_off` contract or workaround.
- **Codec.** Typed discriminants and checked `from_u8`, enum shapes and signatures, lengths 5/8/6 and big-endian reads/writes are real. Lines 87–123 compare exact byte fixtures and round trips on `[64]u8`, match the requested four errors including the 99 payload, and assert before printing. Ordinary check reports `alloc 0` for all six summaries. E6221’s suggestions about buffers were generic, but the diagnostic as a whole identified exactly the allocating `panic` span and call chain, and explicitly advised avoiding allocating calls; not a separate misleading or unlocated message. The checked-effects header says “computed effects, format 28” and `iface dump` says “grail-interface 31”, matching the **file** version documented at `docs/reference.md:1088,1727`. The different labels merit clarification; no proof that an effects-report version must equal a serialized interface-file version, so not counted as a contradiction or runtime bug.
- **HTTP.** `127.0.0.1:0`, unbuffered `println`, per-accept scoped tasks, an atomic stop flag, listener shutdown before the bye, join before deferred listener close, and one deferred stream close per handler (35–40,85–117). Response framing and dispatch at 8–44 cover the four required cases. The journal adds actual overlapping partial requests and descriptor-reuse tests beyond the official four serial routes. No failure from the documented `write_all` API lacking a per-call timeout (`book/chapters/standard-library.md:100–113`); the enclosing connection deadline was in the first design. The tester caught and corrected their own 64 KiB header-bound issue, not a Grail bug. The bounded one-request implementation is not claimed to implement arbitrary chunked bodies or 100-continue; those were not asked for. No observed handle leak or abort, not a universal proof.
- **Tooling and scope.** Wrapper quoting/escape errors, expected `diff` exits and tooling retries are not Grail failures. Checks of the same task features count; unrelated artificial syntax experiments are not additional newcomer attempts. Coordinator working directories `replay/<control>` have separate `tmp`, `xdg`, `grail` stores and raw `.command`, `.exit`, `.stdout`, `.stderr`, `sha256` receipts. `receipts/control.sha256` indexes the controls. Initial `argv` harness setup needed a relative shell path; its first auxiliary programs incorrectly printed integers directly, so the matrix stopped before running them. The corrected `paths` matrix uses f-strings and is controlling. `methods`, `interfaces`, `receivers` and `vector` are exploratory local-method variants, not further versions of the submitted codec. Some were invalid (reserved inherent built-ins, slice syntax, vector borrow); the `impl Reader for [u8]` experiment emitted a confusing constant error, and the synthetic vector-interface predicate produced repeated `self`/indirect-call messages. These are retained as off-task observations, not attributed to testers or used to infer a prover implementation cause. Relevant controls are the original bytes (`codec`, `locations`), reduced byte uses (`proofs`, `modes`), separate free predicate (`predicate`), warnings, paths, types, signatures, and release arithmetic. No official grade was retried.

### Evidence map

The selected raw control streams below are followed by the raw official and supplemental receipts, then all four complete journals. The control manifest covers all replay scripts and source files, including inconclusive probes. All receipts remain on `archlinux` under the trial root; the final report digest is in its sibling `.sha256` file (not embedded recursively).



### Selected control receipts and grading logs

Full control receipts, raw grading logs, and all four verbatim tester journals are archived on `archlinux` at `/tmp/p9-astra-t16/newcomer-trial-phase8-t16.md` (106643 bytes, SHA-256 `56a687d47a3656d2a4ee7e343f3a8d5e47d38c2dd28f99fd3b2bcd887852d818`).

### Receipt hashes (including exit files)

`receipts/grading/sha256` · 6096 bytes · SHA-256 `414585abbdaa866d767a1d75a20a5c21bd11c5619ed0c6cef426972e9b7c254b`

`````text
ed63f5f4b5e77890bb9d8506bbf082106c85d13b3f2346562fe54dbc54103040  receipts/grading/clib_cli/check.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/clib_cli/check.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/clib_cli/check.stderr
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/grading/clib_cli/check.stdout
449d40a4dd73eed0de1119cfade31936311ec6faf7f33c8e859381836a7447af  receipts/grading/clib_cli/fmt.command
4355a46b19d348dc2f57c046f8ef63d4538ebb936000f3c9ee954a27460dd865  receipts/grading/clib_cli/fmt.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/clib_cli/fmt.stderr
dd2a2c9cc887bca5b64e108cac1ee71f13a363c7c7305c8cb2563c557d208a08  receipts/grading/clib_cli/fmt.stdout
f88064e0177e9e4176e5301210269ec15606839c4dc2f1db8fc9d86f837fd549  receipts/grading/clib_cli/official.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/clib_cli/official.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/clib_cli/official.stderr
e7c8ff2dd2109c91d64a3eadb0d63442711139f5eed9a6e5092fc8f28c08a010  receipts/grading/clib_cli/official.stdout
7f85afa0ed567994161610a537df33b40b6b3f153b2e8a1e1193745307f0a566  receipts/grading/clib_cli/pins.after
b3e230520270c82617e8fd40598ac7bff73e1aed83876b67ac015223957448a5  receipts/grading/clib_cli/pins.before
cad31c3ddc7ef6c4806fef788fe86ff9d69004389ac4af1699505f18da1519fc  receipts/grading/generic_btree/check.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/generic_btree/check.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/generic_btree/check.stderr
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/grading/generic_btree/check.stdout
00f96ae993ba5f77bc0ea6d23000ba1eeac2376898905aed7f2613401062c035  receipts/grading/generic_btree/fmt.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/generic_btree/fmt.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/generic_btree/fmt.stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/generic_btree/fmt.stdout
32e9390518fbbe2892155b8745e0d1d72640463ffe435f0de30eca2f2e78a192  receipts/grading/generic_btree/official.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/generic_btree/official.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/generic_btree/official.stderr
5657917d0fc20a5f1e5f81e79370a9d177b117ef45b994b0297ad2cc47c90f8c  receipts/grading/generic_btree/official.stdout
6e326de9739614873c75f1e070e9156cc27630699116e7a7afd859de26c784bd  receipts/grading/generic_btree/pins.after
7f85afa0ed567994161610a537df33b40b6b3f153b2e8a1e1193745307f0a566  receipts/grading/generic_btree/pins.before
9d3da12779dad61de92bcb5e601ff325d3ec01ed6c90534759e7951954e615e8  receipts/grading/http_server/check.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/http_server/check.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/http_server/check.stderr
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/grading/http_server/check.stdout
205730786dcb6773b67efda872f2c07ba224da8b52e0a06b5ccb882a5cee33c2  receipts/grading/http_server/fmt.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/http_server/fmt.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/http_server/fmt.stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/http_server/fmt.stdout
b73ea7f8faec5f5725492664b4f8b4f46051e5e545824022f522258edda4e5e4  receipts/grading/http_server/official.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/http_server/official.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/http_server/official.stderr
2dc8681ed15b90616b8ef2c82b3c62e3cca310c887ae21337ed13bf272c9da99  receipts/grading/http_server/official.stdout
2695d6a8ee76e06a6a1b31674d0826882c1db6afb81b3deb73654d2e1b67e767  receipts/grading/http_server/pins.after
e8b1d93b05658452cc9c3c8f367a73dc46e0ff1be622b7ca6d56a33d6254a709  receipts/grading/http_server/pins.before
c74de28bc2937188f4c54350710ecfd236f3255e6eee403b34800ae8963da47c  receipts/grading/zero_alloc_codec/check.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/zero_alloc_codec/check.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/zero_alloc_codec/check.stderr
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/grading/zero_alloc_codec/check.stdout
6f79cc6349511d340c1e47aeabbdba5fbb04e8e1f352e32159baf1cc3306c770  receipts/grading/zero_alloc_codec/fmt.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/zero_alloc_codec/fmt.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/zero_alloc_codec/fmt.stderr
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/zero_alloc_codec/fmt.stdout
690c1ba59d2c2668d643e3ea9a09b71ae216fe2fcb432b13e607a19b6c4833e0  receipts/grading/zero_alloc_codec/official.command
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/grading/zero_alloc_codec/official.exit
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/grading/zero_alloc_codec/official.stderr
aed21ee990a68233b36139dc4c9891b442b65865b3a78799be7b03fd83a3996a  receipts/grading/zero_alloc_codec/official.stdout
e8b1d93b05658452cc9c3c8f367a73dc46e0ff1be622b7ca6d56a33d6254a709  receipts/grading/zero_alloc_codec/pins.after
6e326de9739614873c75f1e070e9156cc27630699116e7a7afd859de26c784bd  receipts/grading/zero_alloc_codec/pins.before
`````

