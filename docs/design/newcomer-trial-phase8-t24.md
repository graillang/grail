# Phase 9 · Gate 5 · Trial 24 — NOT CLEAN

**Decision: stop after Trial 24.** All four submissions passed the official grader, all 12 independent checks and all four independent behavioral probes. Two blind testers encountered the same genuine usability problem: the build success message did not show where the executable was written. It is counted once by cause and twice by affected task. No Trial 25 was launched. This is not a clean result toward the two-trial requirement.

| Confirmed Grail findings | doc | limitation | bug | poor-message |
|---|---:|---:|---:|---:|
| Distinct causes | 0 | 0 | 0 | **1** |
| Tester occurrences | 0 | 0 | 0 | **2** |

## PM-01 — Successful standalone build reports only the basename

- **HTTP:** `http_server/friction.md:3`. After `grail build --no-cache main.grl`, the tester checked for `./main`, then consulted help and the docs to locate the binary. Journal tool calls 23 and 25.
- **B-tree:** `generic_btree/friction.md:3-10`. Independently, the tester tried `./main` and got “No such file or directory”; `./target/main` succeeded. Journal tool calls 21, 24 and 26.
- **Independent reproduction:** `_audit/http_server.build.log:1-2` and `_audit/generic_btree.build.log:1-2` show `Linking main` and `Finished main in …` with no directory. `_audit/replay.sh` also built fresh copies of the two unchanged sources in empty directories. In both, `./main` was absent and `./target/main` was executable. The B-tree invocation at the first path exited 127; at the second it printed the required line and exited 0 (`_audit/path.repro.log:1-12`). The HTTP probe independently ran the binary at the second path.
- **Cause on the pin:** The standalone build passes `output` to progress reporting (`compiler/cli.grl:2356,2368`). Both handlers take `basename(output)` and emit only `base`: `compiler/cli.grl:695-707` (especially 696, 707) and `compiler/cli.grl:710-721` (711, 721).
- **Classification:** poor-message, not a wrong output location, missing documentation, or compiler failure. `docs/reference.md:1764`, `compiler/cli.grl:13575` and `_audit/build-help.log:4` correctly specify `target/<stem>`. The operation succeeded, but the normal human-facing result omitted actionable information and caused two observed false starts. Correct help does not remove that friction. A useful remedy would be to display the actual output path at least on the final success line. No change was made to Grail.

## Pin and isolation

All paths below are on paired peer `archlinux`. Task and `_audit` paths are relative to the trial root; `docs/`, `compiler/`, `tools/` and `tests/` citations are relative to the pinned checkout.

- Trial root: `/home/shulgin/grail/.work/p9-astra-t24`
- Read-only checkout / `GRAIL_HOME`: `/home/shulgin/grail/.work/gate4-bd56f1d43/checkout`
- HEAD: `bd56f1d43f9b4916b4a3db9ed78f9b900e7557f0`
- `GRAIL_COMPILER`: `/home/shulgin/grail/.work/gate4-bd56f1d43/checkout/.work/native/d36251a1a64ab0c528bad2ee/grail`
- Compiler SHA-256: `534b03f324d2e80094140104c3a1e04e7f28876e75c5edc54735a0063330597d`
- All shell work ran via `borg.exec(..., host="archlinux")` with `ulimit -c 0; export SDL_AUDIODRIVER=dummy`. Task directories and `_audit` each had dedicated `cache/`, `tmp/`, `xdg_cache/` for `GRAIL_CACHE_DIR`, `TMPDIR`, `XDG_CACHE_HOME`. No checkout files were edited or generated there. No sound was played.
- Preflight verified 27 rendered Markdown chapters, including `cheatsheet.md`, and zero unresolved example/source/perf markers. Each prompt listed exactly those 27 absolute paths and nine explicit checkout Markdown paths. `_audit/inputs.sha256:1-36` is the complete allowlist, with digests. Entries 37–41 are coordinator input records for the task spec, grader and three CLI fixture files, **not** five additional public reading paths.
- Only `mini_crc.c` and `mini_crc.h` were copied into `clib_cli/clib/`. In that directory's terms: `cc -std=c99 -O2 -Wall -Wextra -Werror -c mini_crc.c -o mini_crc.o`, `ar rcs libmini_crc.a mini_crc.o`, then remove the object (grader lines 58–68). Both copies matched the originals. No other tester received a fixture. The official grader later creates its own separate copy in the task root (`tools/grade-newcomer-p5.mjs:147-152`); its object was moved to `_audit/official.mini_crc.o`. The solution uses the original nested archive.

## Session audit

The coordinator (`01a2bf6d-c99f-76ad-9051-41db448cdf06`) and all four new concurrent children ran **openai / gpt-6.3-astra / max / standard**. Each spawn supplied all four settings explicitly. Only the matching verbatim brief from `tests/design-completion/newcomer-p5/tasks.json`, task environment, public reading boundary, allowed CLI, deliverables and verification/logging instructions were provided. No grading criteria, prior-trial outcomes, coaching, or follow-ups. Completion collected with `wait_agent`.

Each `inspect_agent(target=…, limit=1000, include_tools=True)` was cross-checked against `history_index` through the end of the session and `list_agents`. Initial instructions matched the issued briefs and constraints. The 120 inspected entries matched 120 indexed documents; all 56 tool-call inputs were available untruncated (some long documentation *results* were shortened in the index). The audit covered the command wrappers, expansions of file lists, self-test scripts and reads, as well as model and status records. Each tester used its own task directory, the permitted public paths and allowed compiler invocations only. No fallback, model error, rate-limit switch or forbidden read was observed. This is a journal audit, not a kernel-level trace.

```text
tester	session	provider	model	effort	speed	status	inspected	history	tool_calls	forbidden_reads	model_fallbacks
t24-http_server	01a2bf6e-c971-7370-8627-678bfce695c4	openai	gpt-6.3-astra	max	standard	completed	40	40	19	0	0
t24-generic_btree	01a2bf6e-c987-7a27-849b-ba67bbecb10f	openai	gpt-6.3-astra	max	standard	completed	34	34	16	0	0
t24-zero_alloc_codec	01a2bf6e-c99b-7b60-8bae-dc3916705838	openai	gpt-6.3-astra	max	standard	completed	24	24	11	0	0
t24-clib_cli	01a2bf6e-c9d8-714b-9e02-aa91aadfe070	openai	gpt-6.3-astra	max	standard	completed	22	22	10	0	0
```

## Official grading and independent verification

| Task | Official | fmt --check | strict check | no-cache build | deep probe | Grail friction |
|---|---|---|---|---|---|---|
| `http_server` | PASS | PASS | PASS | PASS | PASS | PM-01 |
| `generic_btree` | PASS | PASS | PASS | PASS | PASS | PM-01 |
| `zero_alloc_codec` | PASS | PASS | PASS | PASS | PASS | none |
| `clib_cli` | PASS | PASS | PASS | PASS | PASS | none |

The exact positional grader invocation requested was tried for **each** task. All four printed usage and exited 2 before grading: the pinned grader parses `opt('--task')` and requires the flag (`tools/grade-newcomer-p5.mjs:206-213`). No positional run was counted as a pass. Scores above come from the same unmodified official grader, adding the required flag, not a substitute test. This is a coordinator invocation correction, not tester friction. `_audit/grade.sh`, `_audit/grade.log`, `_audit/checks.tsv:1-20` record commands, combined output and status. Using `C` for the checkout, `G` for the pinned compiler, `R` for the root and `d` for the task:

```sh
ulimit -c 0; export SDL_AUDIODRIVER=dummy
# With GRAIL_HOME, GRAIL_COMPILER and the three _audit directories exported:
bun "$C/tools/grade-newcomer-p5.mjs" --compiler "$G" --dir "$R/$d" --task "$d"
cd "$R/$d"
"$G" fmt --check main.grl
"$G" check --no-cache --deny-warnings main.grl
"$G" build --no-cache main.grl
```

Official evidence (`_audit/<task>.official.log:1` for each):

```text
PASS [http_server]: port=39183, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

### Independent behavioral probes and source review

- **HTTP.** `http_server/main.grl:16-47,91-105` frames responses, shuts down the listener, defers each stream close and closes the listener after the task scope drains. `_audit/http.py` started two loopback instances. With one request split mid-path, another client got `/health`, four unsupported method/path combinations returned the exact 404 body, and 36 echoes ran in a 12-worker batch. A second run issued shutdown before completing the split echo: `bye` arrived first, the echo still completed, and both servers exited 0 with no extra output and refused reconnection. Checked status line, CRLF framing, byte count, `Connection: close`, body and EOF (`_audit/http.probe.log:1-9`).
- **B-tree.** `generic_btree/main.grl:4-6,24-33,49-87,90-126,137-191` implements degree 2 with ordered insertion, splitting and traversal using `<` and `==`; exercises the stipulated permutation, replacements, all lookups and both key types. The coordinator copied lines 1–135 and supplied a new main and invariant checker, not a substitute tree. In both dev and release, 4,093 permuted even keys, 4,093 odd-key misses, reverse-order replacement with old-value checks, re-lookup and exact traversal passed. The probe checked node occupancy, child counts and equal leaf depths (final depth 8), plus 300 owned string key/value pairs and overwrites. See `_audit/tree_probe.grl`, `_audit/tree.probe.log:6,27`.
- **Codec.** `zero_alloc_codec/main.grl:1-83,85-123` uses checked kind conversion, typed errors, `$no_alloc` on encode, decode and test functions, and a 64-byte stack buffer. On a copy of lines 1–83 with independent `$no_alloc` tests: five explicit big-endian vectors (including both Ack values and maximal Data), offset exact-fit slices with adjacent sentinels, every shorter input/output size, and all 253 invalid kind bytes with payload preservation. Both dev and release passed (`_audit/codec_probe.grl`, `_audit/codec.probe.log:6,27`). The two Grail probes were strict-checked and built without cache (`_audit/run-probes.sh`).
- **CLI.** `clib_cli/main.grl:4-16,18-32` declares the C layout and bindings, reads the first path, calls `mini_stats` and `mini_fnv1a64`, and handles errors. `_audit/cli.py` compared exact one-line output against Python byte statistics, zlib CRC32 and independent 64-bit FNV-1a. Seven files included empty, zero, high byte, embedded NUL, all bytes, a repeated byte and 1,048,591 pseudo-random bytes, using names with spaces and Unicode. Missing argument and absent path both returned 1 with distinct helpful stderr and no stdout (`_audit/cli.probe.log:1-10`).

### Adjudication of remaining logs and controls

- `http_server/friction.md:9-10`: the tester's `concurrent.py` shadowed Python's standard package. A minimal replay reproduced the import failure without Grail, then passed after renaming the script (`_audit/python-replay.sh`, `_audit/harness.repro.log:1-9`). The non-raw `\.` search string also reproduced a Python warning; raw quoting resolves it.
- `zero_alloc_codec/friction.md:3-9`: explicitly zero Grail items; the search wrapper's `\$` warning reproduced in Python alone. Both warning controls and raw versions are in `_audit/harness.repro.log:10-14`. `clib_cli/friction.md:3-8` explicitly records zero. The B-tree and CLI journals also contained Python escape warnings and rejected plan metadata (B-tree sequence 8, CLI sequence 13 for the plan errors); these were orchestration mistakes, not compiler, model, or project errors. No extra Grail item was found in the journals.
- The first **coordinator-only** tree probe passed `ordered[i]` where `&K` was required (`_audit/tree_attempt.grl:171`). This indexes a vector of references and borrows the slot as `&&K`, exactly as `_book_rendered/ownership.md:311-313` says. `_audit/indexed.grl:5` and `_audit/indexed.log:1-5` isolate the type mismatch. The documented single dereference passed in the full probe (`_audit/tree_deref.grl:171`, `_audit/tree_deref.log:1-4`); the independent expected-key probe passed in both modes. Not a task failure or a documentation gap.

## Integrity evidence

`git -C "$C" rev-parse HEAD` and `sha256sum "$G"` matched both expected values before spawning, before grading and at the end of verification. See `_audit/pin.pre-spawn`, `_audit/pin.pre-grade`, `_audit/pin.end`. A further post-assembly check is retained in `_audit/pin.seal`.

```text
utc=2026-12-29T01:33:41Z host=archlinux HEAD=bd56f1d43f9b4916b4a3db9ed78f9b900e7557f0 compiler=534b03f324d2e80094140104c3a1e04e7f28876e75c5edc54735a0063330597d
utc=2026-12-29T01:38:50Z host=archlinux HEAD=bd56f1d43f9b4916b4a3db9ed78f9b900e7557f0 compiler=534b03f324d2e80094140104c3a1e04e7f28876e75c5edc54735a0063330597d
utc=2026-12-29T01:42:23Z host=archlinux HEAD=bd56f1d43f9b4916b4a3db9ed78f9b900e7557f0 compiler=534b03f324d2e80094140104c3a1e04e7f28876e75c5edc54735a0063330597d
```

Pre-grade SHA-256 values for all eight submitted files, unchanged after grading and probes (`_audit/artifacts.pre.sha256` and `_audit/artifacts.post.sha256` matched byte for byte):

```text
086b12d89b01be754f002a31a1cda287ab80051ed0d26cafa0a25a6158a8af13  http_server/main.grl
ca454e5fc0c0307c7fb67f4b8f18fa1f96c91c89fc596345e7b124a61302de3a  http_server/friction.md
254b2fbda56542078d16e1e5d41963258d8ce72772452c3b1b0d52e420bf4a92  generic_btree/main.grl
a6e0b7453292070c0aa65e1a2f87813ea17ccc343e8c5edb48a21889137588da  generic_btree/friction.md
216c02b23eae04946af96f32a610745713002e607d80823a1690575d1fcaed3f  zero_alloc_codec/main.grl
813e0d1190ed73ff89138bf2b3ea9c62d2daf8da5659bbb4a6c9bad222189479  zero_alloc_codec/friction.md
e36971e00093d7eb158a6c172483fa0006e61eecaefd3f614024ee4ec577a689  clib_cli/main.grl
ac728a0c6777bc21f6a98b994729cd46b993c1b625b5383553d210d2b83bd083  clib_cli/friction.md
```

The identical manifests each have SHA-256 `00dcf8bc25312fbdaec3739602a9030b548727ccb1eb4c86ab7257d63ce9218b`. All 41 recorded inputs also reverified, including the 36 public files. The report's own SHA-256 is recorded separately in `_audit/report.sha256` to avoid a self-reference.
