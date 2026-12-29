# Phase 9 generator evidence

## Differential paths

`bun tools/fuzz-differential.mjs --count 28 --invalid 24 --jobs 3 --seed 700001 --start-index 256 --modes all --batch 10 --json /tmp/grail-summary.json` runs a smoke sweep. Use `--grail PATH` to pin the compiler, and set `GRAIL_HOME` to its matching source checkout.

Each valid program or batch must pass `check`, then run with identical stdout on native cold and warm builds, the checked interpreter and LLVM release cold and warm builds. Each tier starts in its own empty cache and writes the warm build to another path. The CLI compiles modules separately via `--use`/`--emit-interface`/`--separate`. Every all-mode case, including a one-file replay, also emits and verifies its interfaces. A separate `build --interface DIR` consumes those interfaces in an independent cache and the resulting binary must print exactly the source build’s output. `--modes fast` is not gate evidence. `--keep-failures DIR` saves the generated input and diagnostic, including the complete batch driver for a failed batch.

Each generated entry runs between numbered markers. Missing, duplicated or reordered entries fail the batch. If a batch fails, rerunning each entry separately is for diagnosis only. A successful replay never clears the original failure or credits that batch. The regression `bun tools/test-fuzz-differential.mjs` injects a batch-only refusal, a missing entry and an LLVM warm-cache mismatch in both singleton and batch modes, alongside a clean control.

The 28-family smoke on `56e952302` (compiler SHA-256 `1142a840fa94c9fae84934dceccd192fa74d38dda8999b4c864ec145b9aac366`) agreed on all 28 and refused 24/24 invalid controls with codes. This is not a million-program run.

## Paired diagnostic mutations

The long-run unit is a valid generated source and the same index with one deterministic edit. Each valid program carries a small checked probe. One change to that probe produces an invalid binding, a size overflow, a false effect promise, a vector mutation during a loan, an ignored result or a private cross-module call. The expected codes are respectively `E0004`, `E0015`, `E6221`, `E0008`, `E6200` and `E0002`; the rejection must also point at the intended line of `main.grl`. A diagnostic on an unrelated line is a finding. The original standalone negative templates still run as additional controls, not additional programs toward the million. The JSON reports `paired: true` for this generator; count paired gate rounds only when both requested halves are equal and there are no findings.

Use the preceding smoke command with `--invalid 28` for 28 complete pairs. At the same compiler pin, both halves passed 28/28. `--count 0 --invalid 168` checked all six classes over six rotations of the 28 families: 168/168, plus the standalone controls. The latter is a diagnostic-only run, not gate credit. `tools/test-fuzz-differential.mjs` also substitutes a wrong code and a wrong location to test the oracle.

## Cache and diagnostic evidence

At compiler `29a06a561` the 28-pair all-mode smoke passed again (seed 700001, start 256, batch 10). Each build tier must start without a cache, name each generated module as a cold miss, and show at least as many hits as generated modules with zero warm misses. A single cold invocation may already have hits: auto-std resolution can restart part of that build. Requiring zero such hits would incorrectly reject the clean 28-family sweep. Interface checks now require a nonempty manifest and a nonempty `.iface` for every generated module, both after emission and after verification. Rejection locations must come from the first diagnostic, not a later unrelated error. Three extra fake-compiler controls remove the cache report, recompile on the warm build, or omit the interfaces; each must fail.

The explicit interface build passed the 28-pair sweep above (compiler binary `17806e63a59320d01ff42607c6208efd94b2e31ff6738027e332d0d94fdb3dae`). An isolated two-module test printed `314`; deliberately changing only the helper digest in the manifest made `check --interface DIR --verify` reject it. The fake compiler additionally refuses only the interface link or emits a wrong client program; both are findings, even when the source build is correct.

Changing these checks changes the runner's input hash. Receipts from the `c90069fc2` baseline are useful for diagnosis but cannot satisfy a new pin.

## First warm build after standard-library discovery

The `9bc46e9e3` baseline stopped at 1,024 after seed 700003. The native
warm builds missed `h_583`, `c_583`, `h_584` (batch 576) and `h_695`,
`c_695`, `h_696` (688). Even though all 47/48 modules of the **final** graph
hit, earlier discovery attempts had recompiled three each. A third build hit
77/77 and 82/82. Repeating the warm build until it hits would hide the bug.

Cache `map/discovery/` records only the requested standard-library edges of a
retry, never success, emitted code or a new type-check decision. A record is
specific to the compiler, target, roots, flags, ordered graph, raw source
contents, paths, working directory and tracked assets, not the output filename.
The ordinary resolver applies these edges and validates the resulting graph;
all final units go through their normal dependency and artifact checks. Check
and verification requests, untracked assets, and diagnostic-output builds do
not take this shortcut. Corrupt records are discarded. Pruning and size-based
GC include the new records.

`GRAIL_COMPILER="$G" bun tools/test-composition.mjs --strict --table t17`
reconstructs both original batches (27 and 28 files). Each runs with a new
store, a second output filename and one build job. It checks the cold stdout
against the saved digest and requires first-warm hits with **no** misses,
then identical execution. Both cells failed before, both pass after (47/47
and 48/48). `bun tools/test-cache-discovery.mjs "$G"` additionally checks a
corrupt edge record, a changed transitive function body and removed demand.

For the complete replay run the following twice with `i=576` and `i=688`:

```bash
GRAIL_JOBS=1 bun tools/fuzz-differential.mjs --grail "$G" --seed 700003 \
  --start-index "$i" --batch 16 --count 16 --invalid 16 --jobs 2 --modes all
```

32/32 valid programs agreed and 32/32 mutations were refused with the expected
code and line. Diagnostic runs do not contribute to a new Gate 4 pin.

## Paired diagnostic integrity

`bun tools/test-fuzz-differential.mjs` independently reconstructs all 28 × 6
edits (seed 701000). The only changed file must differ by the exact
replacement, and the expected diagnostic line must contain the use. Before
this fix, an `E0004` with no arrow followed by an unrelated error with the
right arrow passed. So did an arrow ending in `:line:`. The paired oracle
now requires a coded first error followed immediately by its own location,
including a positive column, in one output stream. It never joins unrelated
diagnostics to get a match. Both counterexamples now fail the simulated
run. This changes the generator pin.

`GRAIL_COMPILER="$G" bun tools/test-composition.mjs --strict --table t18`
checks the six real pairs, seed 700001, indices 0–5, on **both** whole
source (`--no-cache`) and separate compilation (`--cache`). Positive cells
link and execute. Every refusal has its own language reason, required first
code and file/line. The first whole-source run was 11/12: the private
helper at `main.grl:7` reports `E0017` there, not `E0002`. Replaying both
`check` and `build` with and without `--module-root` showed the cause:
whole source sees the private declaration; the generated public interface
intentionally does **not** export the unreferenced helper. An importer sees
an unknown name (`E0002`). See [visibility](separate-compilation.md#visibility).
The 24 cells require **the specific code for each path**, not either code.

Compiler `a9c700cab`, `GRAIL_JOBS=1`: the all-mode smoke above (`--invalid
28`, seed 700001, start 256) passed both halves 28/28. `--count 0 --invalid
168 --seed 701000 --jobs 3` passed all paired negatives plus their separate
controls. Neither run counts toward Gate 4.

## Checked arithmetic pin

`066ab3ae9`, Linux x86-64, `bun tools/native.mjs release`. Output comparison
and compiler corpus slice passed. The pinned checkout matched `compiler/`,
`lib/` and `tools/fuzz-differential.mjs` in the build tree. Release SHA-256
`d5b0369c32c11dd82035a146b523fe238916ebc7dfeea7f586e8796b97a19ac2`.

[Runner](../../tools/gate4.md) protocol tests: 5 passed. Separate 32-program
smoke with batch 16 and two jobs passed; resume reported 32/32. The million
started **from zero** with eight jobs, batch 16, all modes and paired
refusals. Neither the smoke nor the 19,456 completed cases on the retired
`6b8f20615` pin count. The start of a run is not a pass. Inspect validated
round receipts under `.work/gate4-066ab3ae9/run/logs/` for the actual count.

## Predicate dump pin

`368396a51`, Linux x86-64, release SHA-256
`a613a707430c1ab54b077a1832e35b3efe5c1c658556d7669b829113cc90cc95`.
The release build passed its output comparison and corpus slice. The
separate checkout matched `compiler/`, `lib/` and the generator. The
32-case smoke and restart passed in a separate directory. Neither that
control nor the retired `066ab3ae9` pin's 9,728 cases count for this pin.

The [runner](../../tools/gate4.md) started from zero with batch 16,
12 jobs, all modes and paired refusals. Its target is 1,000,000. Only
validated receipts under `.work/gate4-368396a51/run/logs/` count. This
records the start of the run, not a pass.

## Edge proof and text hint pin

Linux x86-64 `489cb62ea`, release SHA-256
`245c88db4514dd057087d81edb60fe96bf576462812c2e77946448f9a9b5bb6e`.
The release passed its output comparison and corpus slice, and a separate
32-case smoke resumed at 32/32. The dedicated checkout matched `compiler/`,
`lib/` and the generator. The [runner](../../tools/gate4.md) started from
zero with 12 jobs, batch 16, all modes and paired coded refusals. Only
validated receipts under `.work/gate4-489cb62ea/run/logs/` count toward
the million. The 10,752 cases on `368396a51` and the smoke run do not.
This is a new run, not a pass.

## Validator shadowing and skip pin

Linux x86-64 `ddc99b93a`, release SHA-256
`b342134bd1b351e740ba06204ff78f4b69b30a7690663a24b6992b1c8467bbb5`.
The release build passed its output comparison and corpus slice, `bun test tools/gate4.test.mjs` passed 5/5 (3,969 assertions), and a separate 32-case smoke resumed at 32/32. The dedicated checkout matched `compiler/`, `lib/` and the generator. The [runner](../../tools/gate4.md) started from zero with 12 jobs, batch 16, all modes and paired coded refusals. Only validated receipts under `.work/gate4-ddc99b93a/run/logs/` count toward the million. The 12,800 clean cases (0 failures) on the retired `489cb62ea` pin and the 32-case smoke run do not. This records the start of the run, not a pass.

## SWAR and match-budget pin

Linux x86-64 `53944bc25` (including the `a0bde54a6` `lib/strings.grl` SWAR carry-borrow fix, `a82e69a82` `AB_COVERAGE` match-exhaustiveness work-budget restoration, and `53944bc25` tool-test updates), release SHA-256
`57f647613e864e19cce7a7673717f1e08097682168c14bdc5a0a36dd284808a7`.
The release build passed its output comparison and corpus slice, `bun test tools/gate4.test.mjs` passed 5/5, `bun tools/test-fuzz-differential.mjs` passed all 168 exact pairs and synthetic fault controls, and a separate 32-case smoke resumed at 32/32 (`e4fdddcb8324bc5a0f90bac7e960eba084228ed5df0f701109ce1ebdbc14427b`). The dedicated checkout matched `compiler/`, `lib/` and the generator. The [runner](../../tools/gate4.md) started from zero (`3283f710afe8bf626a3d9de70cb705df0fafb4050f65298928af8feaf4d9523a`) with 8 jobs (resumable to 12 jobs when idle), batch 16, all modes and paired coded refusals. Only validated receipts under `.work/gate4-53944bc25/run/logs/` count toward the million. The 6,656 clean cases (0 failures) on the retired `ddc99b93a` pin and the 32-case smoke runs on `a0bde54a6` and `53944bc25` do not. This records the start of the run, not a pass.

## Static-pool lifter and sub-word race pin

Linux x86-64 `709ebb4ab` (preserving the 3rd `.quad` capacity word when lifting const-promoted
`static_seq_object` `[]u8[...]` headers in `compiler/llvm.grl`, adding on-demand split-word byte
granularity to `compiler/interp.grl` `race_access`, and tagging `m1-fast-fs-mmap-uring` `x86_64`-only),
release SHA-256
`f10b2eff39aa1ee1a02e11bc4af8d287fe3e24bb1d8d55d6bfe45b13d9f57ef0`.
The release build passed its output comparison and corpus slice, `bun test tools/gate4.test.mjs` passed 5/5,
`bun tools/test-fuzz-differential.mjs` passed all 168 exact pairs and synthetic fault controls, and a separate
32-case smoke resumed at 32/32 (`c80725c804f2099c967519fb2c173a71479ad4735f9535b40286c543e1d80ca4`). The
dedicated checkout matched `compiler/`, `lib/` and the generator. The [runner](../../tools/gate4.md) started
from zero (`5763ef7cc079716b3d28af10595735bf832c3a8596a3ef04f1f94e926e55dfd7`) with 10 jobs, batch 16, all
modes and paired coded refusals. Only validated receipts under `.work/gate4-709ebb4ab/run/logs/` count toward
the million. The 24,576 clean cases (0 failures) on the retired `53944bc25` pin and the 32-case smoke run do
not. The `709ebb4ab` run accumulated **41,984 clean validated cases** across 82 complete rounds (0 failures)
before being paused cleanly on user directive; on the same `709ebb4ab` pin, 58/58 tool/design/probe/doc/sanitizer/Windows/Z3
suites plus `test-mir-coverage`, `property-test`, and post-`a50f44065` `test-rv64`/`test-ffi-host`/`test-ffi-runtime`
passed `rc=0`, `tools/test-differential.mjs` 6/6 shards agreed on 1,684/1,684 supported cases (0 differences,
0 build errors; only the 2 known 300 s live-task stress timeouts on `task-stacks-stay-guarded-past-4096-live-tasks`
and `phase2a-12000-live-tasks-and-timer-scale`), and 8/12 `x86_64` LLVM `--range-facts --verify-facts` shards
(all 5 formerly failing shards `1, 4, 6, 7, 8/12` plus `10, 11, 12/12`) passed 2,719/0. Because a subsequent
WIP MIR commit lands compiler changes onto `main` after `709ebb4ab`, any future Gate 4 1,000,000-program run
on top of `HEAD` must re-pin and restart from zero (the 41,984 `709ebb4ab` receipts do not transfer).

## MIR reconciliation and debug-loc pin

Linux x86-64 `5aba198c6` (reconciling WIP commit `491ef15a9` to restore `00b300218`, `21cfb6fa0`,
`6a961a6b1`, `4dab048be`, and `039a36b06` while keeping `ref_check`/`emit_refine_fail`, `f32`,
`seq_elem_load`, `structural_eq`/`structural_lt`, and `Box` MIR lowerings, debug-gating `default_loc`/`set_loc`
with unknown check `loc_id=0` preserved, attaching line-0 `!DILocation` to debug-mode calls in
`compiler/llvm_mir.grl`, and fixing unsigned 64-bit `OP_INT_TO_FLOAT` plus 32-bit float slot
zero-extension in `compiler/native_mir.grl`), release SHA-256
`84e3f436cf71418b92d703d11869628f9b297dd48081ab4c6b514c1879cbcbce` (dev SHA-256
`d6e41d7f90c7021a2e63636c1179057bf382702be48c0bb6aadc1b767bc361d3`).
The release build passed its output comparison and corpus slice; on the clean `5aba198c6` checkout,
`bun test` passed 142/142 (including `tools/gate4.test.mjs` 5/5), `bun tools/test-fuzz-differential.mjs`
passed all 168 exact pairs and synthetic fault controls, all 26 `tests/mir/*.mjs` (including
`c-fields.mjs`, `check-sites.mjs`, and `refine-structural-box.mjs`), both `tests/simd/mir_*.mjs`,
6/6 `compiler/tests/mir_*.grl`, `test-mir-warning.mjs`, `audit-mir-ownership.mjs --test`,
`test-mir-coverage.py`, `test-debug-lines.mjs`, `test-composition --strict` (2,398/2,398),
`gen-composition-doc --check`, `test-design-rules`, `audit-surface-budget`, `test-gate3 --strict` (6/6),
`test-selfhost` (stage 2 == stage 3, 111,741,457 bytes), and release prover suites
(`test-prover-attacks` 128/128, `test-phase7-prover --strict` 28/28, `test-phase7-round2-attacks` 34/34)
all passed, and a separate 32-case smoke resumed at 32/32
(`08c370dbf484dece1c53446d1c0e2e3ccc90b10176488aaace000fb256e020bd`). The dedicated checkout matched
`compiler/`, `lib/` and the generator. The [runner](../../tools/gate4.md) started from zero
(`ce5911f9f18a02ba590c1baf41a69b128c34cca1fdd22c3b64ffa15fe1e6207e`) with 8 jobs (resumable to 10 jobs
when idle), batch 16, all modes and paired coded refusals. Only validated receipts under
`.work/gate4-5aba198c6/run/logs/` count toward the million. The 41,984 clean cases (0 failures) on the
retired `709ebb4ab` pin and the 32-case smoke run do not. Across the same `5aba198c6` compiler pin
(unchanged `compiler/`, `lib/`, and generator after `97d2571f7`'s `tools/test-macos.mjs` stub update),
the full multi-target verification sweep passed: `x86_64` native (12/12 shards: 4,322 passed, 0 failed,
24 skipped), `x86_64` LLVM `--range-facts --verify-facts` (12/12 shards: 4,081 passed, 0 failed,
265 skipped), `aarch64` native under patched `qemu-aarch64-static` (6/6 shards: 4,112/0, 234 skipped),
`riscv64` native under `qemu-riscv64-static` (6/6 shards: 4,112/0, 234 skipped), `x86_64` `--unit-identity`
(6/6 shards: 4,322/0; 2,186 programs compiled three ways, 2,477,335 units filed and replayed), `x86_64`
`GRAIL_ASM_ORACLE=1` (4,322/0), cross-target LLVM `vec` + 1/3 corpus shards (`aarch64` `vec` 127/0 and
shards 1–2/6 1,316/0; `riscv64` `vec` 127/0 and shards 1–4/12 1,320/0), `tools/test-differential.mjs`
(12/12 shards: 1,684/1,684 supported cases agree [1,544 native+release+check, 140 native+check], 79 outside
interpreter subset, 0 differences, 0 build errors, 0 known races, and only the 2 known 300 s `--check`
live-task stress timeouts on `task-stacks-stay-guarded-past-4096-live-tasks` and
`phase2a-12000-live-tasks-and-timer-scale`), 33/33 design/probe suites (`pin5aba-design`), `test-ffi` +
`test-rv64` + `test-ffi-host` + `test-ffi-runtime`, `test-cli` (865 checks), `interface-test` (27 checks),
`cache-test`, `test-cache-discovery`, `split-test`, `test-facts`, `test-optimiser-jumps`,
`test-optimiser-atomics`, `test-atomics-litmus`, `test-simd`, `borg-test` (14/14), `grammar-test` (396 checks),
`lsp-test` (299 checks), `fmt-corpus-test` (4,388 fixed points), `overflow-parity-test` (872/872, 0 differ),
`semantic-consistency-test` (27/27), `jobs-test`, `pkg-test`, `abi-test`, `windows check` (81 checks),
`test-windows`, `test-macos` (4 Mach-O objects & 4 executables across `macos-x86_64`/`macos-aarch64`),
`book.mjs check` (83 Grail + 83 Rust examples), `test-doc-apis` (57 doc files, 603 stdlib refs, 61/61 explain
codes, 0 rot), `ci.mjs lint` (156 checks), `test-repro`, `property-test`, `bench-phase7-daw`,
`z3-prover-oracle` (200/200: 125 safe proved, 75 unsafe rejected, 0 soundness bugs), `test-sanitize`
(ASan+UBSan abi/graphics/ffi), and `test-mir-parity` (`mir-native` 1,526/1,526; `mir-llvm` 1,524/1,528 with
the 4 known missing `"no-builtins"` `memset` link errors). The pinned Gate 4 run on `5aba198c6` completed **666,624** clean validated cases across **1,302**
complete rounds (333,312 valid programs across native, LLVM, interpreter, dev, release, source, and
`.iface` cold/warm + 333,312 paired 1-edit invalid programs refused with coded diagnostics; **0 real
compiler findings**; round 52's load-51 `SIGKILL`, round 186's load-48 batch timeout, and round 202's
load-46 180 s `runCmd` timer race—which exited `rc=0` with `image linked` and replayed standalone in
6.0 s with identical output—all replayed cleanly at lower concurrency with 0 failures; migrated cleanly
at round 409 [209,408 cases] to paired x86_64 peer `archlinux` [identical `clang 23.1.5` / `glibc 2.44`
/ `bun 1.4.5`, verified identical `grail-release` SHA-256 `84e3f436...` and `manifest.json`
`ce5911f9...`], where rounds 410–1,302 ran uninterrupted with 0 retries). On 2026-12-28 the owner
accepted this 666,624-case clean sample as sufficient for Gate 4 on `5aba198c6` and capped future
re-pin runs at 100,000 maximum (*"thats sufficient. i think no more than 100k max in future"*);
`tools/gate4.mjs` now defaults to and caps `GATE4_TARGET` at `100_000` (195 rounds of 256+256 plus
80+80). Any subsequent change to `compiler/`, `lib/`, or the generator still requires a fresh run from
zero on the new pin.

On 2026-12-29 the owner lowered the re-pin Gate 4 bar to **5,000** (*"what about 5k"* -> *"yes"*).
The final compiler/library pin `259a26402` (`259a264024f809eeaeb061ed6b47387fd97b000a`, verified
`grail-release` SHA-256 `22a2c0766193f3b2031cd4a42a0fe91e3efabc39fbfca6120503534e588be3c3`,
release prover checks + 32-case smoke+resume PASS) ran on `archlinux` (`GATE4_JOBS=16`) from zero
to **38,400 clean generated programs** (75 complete rounds of 256 valid + 256 paired 1-edit
invalid programs; **0 failures**, 0 retries — >7.6x the approved 5,000 bar, on top of the prior
666,624-program run on `5aba198c6`). Gate 4 (`L352`) is **CLOSED**.

Subsequent polish pins on `archlinux` (`GATE4_JOBS=14`, release prover checks + 32-case smoke+resume
PASS on each) re-verified Gate 4 from zero above the 5,000 bar:
- `862e3882c` (`862e3882c0c414ab6aeae5d744c9b7a05458b409`, `grail-release` SHA-256
  `c6c55316f73babce63289b10750bab47a2edb52a0f7b2d14cc3a523245980224`): **5,120 clean generated
  programs** (10 rounds, **0 failures**, 0 retries).
- `f61b6891b` (`f61b6891be2839d840a203b68df6754a3693ca66`, `grail-release` SHA-256
  `87a3642271689e33ef25e2d794f362ceeceeecfc4ede8c50374c8c2ceea9af53`): **5,120 clean generated
  programs** (10 rounds, **0 failures**, 0 retries). Gate 4 (`L352`) is **CLOSED** on `f61b6891b`.
