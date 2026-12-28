# Phase 9: running the apps’ own tests

`--with-tests` on [canary-apps](../../tools/canary-apps.mjs) **stages** tests; it does not run them. [canary-tests](../../tools/canary-tests.mjs) runs an explicit, reviewed offline selection. This is diagnostic work toward the app gate, **not** a substitute for passing the suites.

## Pinned baseline

Linux x86-64, Grail `56e952302`, binary SHA-256 `1142a840fa94c9fae84934dceccd192fa74d38dda8999b4c864ec145b9aac366`, migrated copies:

| Application | Selected / discovered | Built | Passed execution |
|---|---:|---:|---:|
| Mothership `46bb968-p3` | 5 / 248 | 5 | 4 |
| Borg `aa036118-p3` | 5 / 31 | 5 | 5 |
| Abundance `a8eee2844-p3` | 3 / 993 | 3 | 3 |

Mothership: `wave`, `rackview`, `flow`, `band_order` passed. `tests/controls.grl:302:5` asserted `studio::wave_worker_tasks(&worker) > 0` and exited 134. A separate fresh pre-migration copy using the original manifest, lock, cached UI sources and pinned compiler/runtime `d3a1f332666ade1e06a738d8ac1974e26848a07d` compiled 232 units with no reused result and failed at the same assertion with the same status. The two test files both hash to `c045d152ac1eb1abdec76e8812b94e8a6782e8e6bacb1f2f672a06d18a72b2f1`. This is a reproduced baseline failure, **not** a pass or a waiver. Neither test nor application was patched for the run.

Borg: core state machines, core config, accounts CLI, TUI core and rendering passed (1,562 checks). Abundance: circuit, claim beacon and character garment finish passed. Results refer to the selected entries, not all discovered files or every application binary.

## Replay

Use separate clean scratch worktrees with matching compiler sources. The canary builder snapshots the generated Borg protocol and Abundance engine manifest together with their source trees. Warm runs reject older, unfrozen stages, and requesting tests after a build-only run restages them. `bun test tools/canary-inputs.test.mjs` mutates the originals after staging to verify that the snapshots stay fixed. Run `bun tools/canary-apps.mjs all --resync --with-tests` in the staging tree, then copy the regular-file inputs listed at the top of the runner to the **test** tree. Materialize generated sources; do not bind original checkouts, devices or package caches. For the historical comparison populate `.work/baseline/` as described there. Linux requires `bwrap` and GNU `timeout`.

```sh
export SDL_AUDIODRIVER=dummy GRAIL_BIN=/absolute/path/to/the/pinned/grail
ulimit -c 0
bun test tools/canary-tests.test.mjs
bun tools/canary-tests.mjs mothership --list
bun tools/canary-tests.mjs borg --sample
bun tools/canary-tests.mjs abundance --sample
bun tools/canary-tests.mjs mothership --sample
bun tools/canary-tests.mjs mothership --baseline controls.grl
```

Each invocation gets its own `.work/canary-tests/` directory, private cache, plan, exact case records, raw diagnostics and summary. The runner restricts inputs to reviewed names, distinguishes build, execution and infrastructure failures, and refuses links or reused, skipped, partial or mismatched Mothership records. A failing command is expected to return nonzero. No network, daemon or device-dependent runs are inferred from the samples.

## Build-only cross-check

At `56e952302` all scratch builds passed: Mothership, all five Borg binaries, Abundance (611 inputs). The compiler sources through `58b0320e0` passed the same builds and `grail check` for all three apps on the pinned sources. A first Abundance attempt had inadvertently used a newer 612-entry manifest and failed with missing `src/oil_slick.grl`. Replaying the saved 611-entry manifest with the original scratch inputs passed. This is the regression covered by the input-freezing tests. The checks are not execution of app tests, and these results predate the later enum patch.

At `6a961a6b1`, the compiler used for the [paired coverage report](vision-dialectic/mir-coverage.md) passed all three scratch builds (Mothership 46.2 s, Borg 5 bins 77.8 s, Abundance 611 inputs 359.2 s) and the corresponding checks (0.9, 4.9 and 7.8 s). The offline tests above were a separate run, not part of those build times.

## Expanded offline selection

On `a8eee2844-p3`, `bun tools/canary-tests.mjs abundance --sample` built and executed **31/31** in the sandbox with compiler SHA-256 `17806e63a59320d01ff42607c6208efd94b2e31ff6738027e332d0d94fdb3dae`. The other 962 are unselected. The 28 additions exercise fixed-input terrain, NPC simulation, circuits, hazards, motion, arithmetic, geometry and streaming hashes. These check Grail assertions, not a C++ parity oracle. The runner keeps a shared in-batch compiler cache, uses two build jobs, and discards each executable after its run. The ordinary 60 s execution limit is unchanged.

The selection comprises 31 unmodified test inputs and 71 application sources from their `use` closures. SHA-256 of concatenated records sorted by relative path, each `<lowercase file SHA-256>  <tests/... or src/...>\n` with two spaces and LF, is `e973689536f5715ee185a6bc80543444a6f75573f70d3bce1b23c9095dfff035`. List exact filenames with `bun tools/canary-tests.mjs abundance --list`.

A separate `taskset -c 24-31` check of `controls.grl` on Mothership `46bb968-p3` with Grail `29a06a561` and the unmodified `d3a1f33` baseline failed on both at line 302, status 134. `dispatch_wave_unified` lets the render thread claim work; only background workers increment `worker_tasks`. This alone does not establish why the observed count is zero. No test expectations were changed.

## Discovery fix

`a61cf5b5f`, binary `71c43cf352b07016efd3194a9bf1a19f1e9c20b4d2f8a4d6d20830295c51c16c`, passed all three scratch builds (Mothership 47.2 s, Borg 5 bins 70.3 s, Abundance 611 inputs 282.5 s) and checks (2.3, 5.1 and 12.1 s). This is not a claim about their own test suites. See [the two unchanged-input cache regressions](gate4-generator.md).

## MIR integration replay

`1446121ff`, binary `45cd646521e78913210d807674cfcfb6eb28f51b1f1b933445c3f1ed80282ab5`.
Matching compiler and runtime; all three scratch builds and checks passed,
then the unchanged offline selections ran separately in the isolated runner.

| Snapshot | Build | Check | Own tests built | Passed | Not selected |
|---|---:|---:|---:|---:|---:|
| Mothership `46bb968-p3` | 92.9 s | 0.8 s | 5 | 4 | 243 |
| Borg `aa036118-p3`, five binaries | 124.7 s | 9.8 s | 5 | 5 | 26 |
| Abundance `a8eee2844-p3`, 611 inputs | 454.3 s | 7.0 s | 31 | 31 | 962 |

Replay with the three `--sample` commands above. Mothership's `controls.grl`
again exited 134, both operands zero at 302:5, called from 340:5. The other
four selected programs ran successfully. This is 40/41 selected executions,
not a pass of the app gate.

### Separate compiler regression baselines

With `SDL_AUDIODRIVER=dummy GRAIL_JOBS=1`, run `bun tools/test-native.mjs x86_64 --jobs J --shard i/12` for `i` from 1 through 12. All 12 processes
exited zero on each baseline. The position stripes partition the same 4,340
entries: eight stripes of 362 and four of 361, counting skips.

* `GRAIL_BACKEND=llvm`, J=8, compiler and corrected corpus as at `91e78c277`:
  4,075 passed, 0 failed, 265 skipped.
* `GRAIL_BACKEND=native`, J=5, `GRAIL_TEST_COMPILER` pinned to the earlier
  integration `2f7cfe43a06bbcb5cb1941cc4a0d14031ccfbc1eee01758a9d7775964d3646e1`:
  4,316 passed, 0 failed, 24 skipped.

These are not a two-backend result for a single pin. Neither baseline
substitutes for the release gate.

## Checked atomic replay

`c7eb22dd3`, binary `fbf5e69a02ae9ba8e48bb2ff76c5551a9b68c5080fb068cf48bbae2389919360`.
Same staging stamps and inputs. Matching runtime and compiler, with no
second migration or refresh during these runs.

| Application | Build | Check | Own tests built | Passed | Not selected |
|---|---:|---:|---:|---:|---:|
| Mothership | 50.7 s | 6.8 s | 5 | 4 | 243 |
| Borg (five binaries) | 96.8 s | 13.2 s | 5 | 5 | 26 |
| Abundance (611 inputs) | 342.8 s | 27.7 s | 31 | 31 | 962 |

The three offline `--sample` runs above again produced 40 successes and one
failure. The compiled `controls.grl` test exited 134, with zero on both
sides at `302:5`, called from `340:5`. Keep this as a failure even though the
assertion also fails in the pinned app. No application edits or changes to
the test selections.

## Channel replay

`16826f654`, compiler `c642b7844c373d0902ccc45ceb95994754362fba4ab069a3c76d00ab4c644cf0`.
After building and checking the same staged projects, diff the frozen
sample inputs against the checked-atomic run, then rerun the three
`--sample` commands with fresh build scratch and the matching runtime.

| Application | Build | Check | Own tests built | Passed | Not selected |
|---|---:|---:|---:|---:|---:|
| Mothership | 60.7 s | 1.0 s | 5 | 4 | 243 |
| Borg (five binaries) | 112.4 s | 15.2 s | 5 | 5 | 26 |
| Abundance (611 inputs) | 357.8 s | 8.6 s | 31 | 31 | 962 |

Same failure: `controls.grl:302:5`, left and right both 0, called from
`340:5`, exit 134. The other 40 selected tests passed. No claim for
unselected tests or for passing the app gate.

## Worker priority prerequisite

The audio test `controls.grl:302` needs a **background** worker to have
performed work. On `46bb968-p3`, `studio::set_threads` records the requested
thread count. `rtpool::new` requests `Priority::High` for each of the other
three participants but uses `?? continue` on spawn failure. Its pool can
therefore be present, with `worker.threads == 4`, but have no background
worker. The render thread does not increment `worker_tasks`.

With the same read-only staging as above, check the prerequisite separately:

```sh
bun test tools/canary-tests.test.mjs
bun tools/canary-tests.mjs mothership --worker-probe
bun tools/canary-tests.mjs mothership --baseline --worker-probe
```

[The probe](../../tests/design-completion/worker-priority.grl) makes three
high and three normal spawn/join attempts in the same isolation as the
app tests. It uses syntax understood by both compilers. It writes
`probe.json`, **not** `results.jsonl`. Status 1 means not all high-priority
attempts succeeded. Status 2 is an infrastructure or control failure. Even
status 0 does not imply a worker will claim work in the app test.

On this Linux host all four runs (dev and release, binary
`2c969ac5a5cd293cd45874bb145d7193e0f91a4fb342505a9b4eaf5263b09875`
and Mothership’s `d3a1f33`) reported **high 0/3, normal 3/3**. Separately
matching the current `thread::spawn` result instead of `?? return 0`
reported `Refused::Priority`, errno 13 (`EACCES`), all three times in
both modes. [Linux](../../compiler/os-linux.grl) requests nice −10 for
`High`; the host has a zero nice resource limit and the test process cannot
raise priority. Changing affinity does not address this. Re-run the
unchanged app tests on an appropriately provisioned worker. Do not ignore
the thread contract, grant privileges to this runner, or score the failure
as a pass. No app, runtime or test expectation changed for this probe.

## Checked arithmetic replay

`066ab3ae9`, native compiler
`f2ca972475689d6dcbf59c7061972638292cca09754230719803d1d5360204a5`.
The staged inputs for the offline tests matched [the channel replay](#channel-replay)
byte for byte. Run the three `--sample` commands above with fresh build
scratch. All 41 selected tests built. Execution:

| Application | Build | Check | Selected tests passed | Not selected |
|---|---:|---:|---:|---:|
| Mothership | 29.7 s | 0.8 s | 4/5 | 243 |
| Borg (five binaries) | 53.9 s | 11.9 s | 5/5 | 26 |
| Abundance (611 inputs) | 216.7 s | 5.1 s | 31/31 | 962 |

`tests/controls.grl:302:5` failed again (called from `340:5`, both sides
zero, status 134). See the [priority prerequisite](#worker-priority-prerequisite).
The fast `check` timings are after builds, not a cold-cache benchmark.
The unchanged failure and unselected tests still preclude sign-off.

## Expanded Mothership comparison

Use the [checked arithmetic compiler](#checked-arithmetic-replay) with
`46bb968-p3` and the unconverted tests with the original `d3a1f33`
toolchain. The runner now selects 25/248 tests instead of 5. The 20
additions cover offline DSP buffers and parity, synthesis, timing, meter
math and routing. No device, service or benchmark runs. Selection is
explicit: `bun test tools/canary-tests.test.mjs tools/canary-inputs.test.mjs`
checks the list, retains the failing tests and rejects unrelated inputs.

```sh
bun tools/canary-tests.mjs mothership --sample
bun tools/canary-tests.mjs mothership --baseline --sample
```

Both commands exited 1. Each built 25/25, ran 25/25 without reusing test
results and passed 22/25. The same 223 remain unselected. These failures
had the same locations, callers and status (134) on both toolchains:

| Test | Assertion | Caller | Observation on `066ab3ae9` |
|---|---|---|---|
| `controls.grl` | 302:5 | 340:5 | Zero tasks; see [worker priority](#worker-priority-prerequisite). |
| `sources.grl` | 31:5 | 149:5 | The combined buffer-equality and energy assertion failed. It does not report which clause. |
| `voicing.grl` | 132:13 | 142:5 | Left-channel absolute error `0.44762673696443067`, required below `0.00003`. |

Only the new compiler prints operand values. Do not infer bit-identical
results or a root cause from the matching assertion sites. The two added
failing test sources differ only in vector and slice spelling. Neither
app nor expectation was patched. Together with the same compiler's Borg
and Abundance selections, 58/61 offline tests passed. This is not a
passing app gate.

## Predicate dump replay

`368396a51`, native SHA-256
`64f2ed12fd5e47d8f1ca346c719073654f132ca74f87412acc635635546980d5`.
Separate scratch builds and post-build checks passed on all three apps.
The staged inputs for the `--sample` commands were byte-identical to the
[expanded selection](#expanded-mothership-comparison). All 61 cases built.

| Application | Build | Check | Selected tests passed | Not selected |
|---|---:|---:|---:|---:|
| Mothership | 33.9 s | 0.8 s | 22/25 | 223 |
| Borg (five binaries) | 75.8 s | 10.1 s | 5/5 | 26 |
| Abundance (611 inputs) | 331.6 s | 7.0 s | 31/31 | 962 |

The same `controls`, `sources` and `voicing` assertions failed as above,
with the same exit codes, locations, callers and printed values as on
`066ab3ae9`. This is 58/61 selected cases, not a pass of the app gate.

## Mothership phase diagnostic

Separate diagnostic copies only. The original and migrated app tests above
still fail. These probes are **not** tests passed toward the gate.

`synth::new` uses `generator::primary` (`src/dsp_core/synth.grl:853`).
The fundamental of its rising saw has phase **0.5 cycles** by design
(`src/dsp_core/generator.grl:66–70,141–144`). Both tests set the amplitude
of the fundamental to one, leaving the phase unchanged. Their references
expect phase zero. A half-cycle shift reverses the sign of a sine.

On both `368396a51` and the unmodified `d3a1f33` toolchain, diagnostic
prints immediately before the failed assertions showed:

* `sources.grl:31`: `energy(&a, 300, 3600)` and the corresponding energy
  for `b` were both 0.023904829993621965 (threshold 0.01). All 8,192
  entries differed. For every index `a[i] == -b[i]`. The **equality**
  clause fails, not the energy threshold.
* `voicing.grl:132`: first block after attack, first frame, two voices,
  spread 70. Left `0.2238135` versus expected `-0.22381323298379407`;
  right `-0.119191974` versus expected `0.11919179503645588`. The left
  error after negation is about 0.000000271, below 0.00003.

For a one-change control, start with two more clean, separate scratch
copies (one per toolchain). Do **not** use these for the gate. Immediately
after the unique `e.sources[0].amp[0] = 1.0;` in each of `tests/sources.grl`
(line 28) and `tests/voicing.grl` (line 98) insert:

```grail
e.sources[0].phase[0] = 0.0;
```

Keep all assertions and tolerances. Run each file with `grail test
--affected --jobs 1 --json tests/FILE.grl` in the same sandbox as the
[replay](#replay). Both entire files passed on both toolchains. The only
changes in those diagnostic trees were the two added assignments; there
was no change to the synth, the compiler, the app checkout, or the frozen
gate inputs. The result supports an app test setup issue, not changing
Grail's floating-point semantics. The official sample remains **58/61**.

## Edge proof and text hint replay

`489cb62ea`, native SHA-256
`6faf77bc79fa763cf9e935537db4e29e92eba448b336e30c5adb0a9bf735be83`.
Builds and checks on all three scratch copies passed. An initial attempt
to run `--sample` from a worktree without staged tests failed before
running any case. For the actual replay, copy the frozen migrated inputs
from the [predicate replay](#predicate-dump-replay) to a fresh scratch
location. `diff -qr` on the trees and byte comparison of all three
`--list` inventories found no differences. Run `--sample` there as above.

| Application | Build | Check | Selected tests passed | Not selected |
|---|---:|---:|---:|---:|
| Mothership | 50.8 s | 1.0 s | 22/25 | 223 |
| Borg (five binaries) | 84.1 s | 18.9 s | 5/5 | 26 |
| Abundance (611 inputs) | 414.1 s | 10.0 s | 31/31 | 962 |

All 61 cases built. The same three Mothership assertions failed with
exit 134 and identical locations and callers. Neither diagnostic phase
reset was applied. **58/61 selected; the gate remains open.**

## Validator shadowing and skip replay

`ddc99b93a`, native SHA-256
`021549039a29e647b825a48e752e9635fb653d83e268fbe836c9aaca52b6fff6`.
Scratch builds and `grail check` passed on all three applications. For the offline test replay, the frozen migrated scratch inputs from `368396a51` / `489cb62ea` were copied into the clean `ddc99b93a` checkout (`diff -qr` empty and all three `--list` inventories byte-identical to the prior replay), and `bun tools/canary-tests.mjs <app> --sample` was run against `ddc99b93a`:

| Application | Build | Check | Selected tests passed | Not selected |
|---|---:|---:|---:|---:|
| Mothership | 51.4 s | 0.9 s | 22/25 | 223 |
| Borg (five binaries) | 98.9 s | 9.8 s | 5/5 | 26 |
| Abundance (611 inputs) | 287.9 s | 7.1 s | 31/31 | 962 |

All 61 selected cases built. The same three Mothership assertions (`controls.grl`, `sources.grl`, `voicing.grl`) failed with exit 134, line-for-line identical to `489cb62ea`. Neither diagnostic phase reset was applied. **58/61 selected; the gate remains open.**

## SWAR and match-budget replay

`53944bc25`, native SHA-256
`1789e24505b6258444472a24a0441e52ce36da6f7bf2814f68538480e9196175`.
Scratch builds and `grail check` passed on all three applications. For the offline test replay, the frozen migrated scratch inputs from `368396a51` / `489cb62ea` / `ddc99b93a` were copied into the clean `53944bc25` checkout (`diff -qr` empty and all three `--list` inventories byte-identical to the prior replays), and `bun tools/canary-tests.mjs <app> --sample` was run against `53944bc25`:

| Application | Build | Check | Selected tests passed | Not selected |
|---|---:|---:|---:|---:|
| Mothership | 41.2 s | 0.8 s | 22/25 | 223 |
| Borg (five binaries) | 70.5 s | 12.4 s | 5/5 | 26 |
| Abundance (611 inputs) | 319.5 s | 4.7 s | 31/31 | 962 |

All 61 selected cases built. The same three Mothership assertions (`controls.grl`, `sources.grl`, `voicing.grl`) failed with exit 134, line-for-line identical to `ddc99b93a`. Neither diagnostic phase reset was applied. **58/61 selected; the gate remains open.**

## Static-pool lifter and sub-word race replay

`709ebb4ab`, native SHA-256
`bbf415aa29bdd6d9e083581d28026c835c16a6c1f1a6cf816d29ae0bc4544f24`.
Scratch builds and `grail check` passed on all three applications. For the offline test replay, the frozen
migrated scratch inputs from `53944bc25` were copied into the clean `709ebb4ab` checkout (with read-only
`native/dist/lib` and Abundance read-only asset/third_party symlinks restored; all three `--list` inventories
byte-identical to `53944bc25`), and `bun tools/canary-tests.mjs <app> --sample` was run against `709ebb4ab`:

| Application | Build | Check | Selected tests passed | Not selected |
|---|---:|---:|---:|---:|
| Mothership | 34.1 s | 0.5 s | 22/25 | 223 |
| Borg (five binaries) | 72.2 s | 6.2 s | 5/5 | 26 |
| Abundance (611 inputs) | 4.1 s warm (209.1 s compile) | 4.2 s | 31/31 | 962 |

All 61 selected cases built. The same three Mothership assertions (`controls.grl`, `sources.grl`,
`voicing.grl`) failed with exit 134, line-for-line identical to `53944bc25`. Neither diagnostic phase reset
was applied. **58/61 selected; the gate remains open.**

## MIR reconciliation and debug-loc replay

`5aba198c6`, native SHA-256
`d6e41d7f90c7021a2e63636c1179057bf382702be48c0bb6aadc1b767bc361d3`.
Scratch builds and `grail check` passed on all three applications. For the offline test replay, the frozen
migrated scratch inputs from `709ebb4ab` were moved into the clean `5aba198c6` checkout (with canary build
cache cleared; all three `--list` inventories byte-identical to `709ebb4ab`), and
`bun tools/canary-tests.mjs <app> --sample` was run against `5aba198c6`:

| Application | Build | Check | Selected tests passed | Not selected |
|---|---:|---:|---:|---:|
| Mothership | 39.7 s | 0.7 s | 22/25 | 223 |
| Borg (five binaries) | 83.0 s | 10.2 s | 5/5 | 26 |
| Abundance (611 inputs) | 313.2 s | 6.0 s | 31/31 | 962 |

All 61 selected cases built. The same three Mothership assertions (`controls.grl`, `sources.grl`,
`voicing.grl`) failed with exit 134, line-for-line identical to `709ebb4ab`. Neither diagnostic phase reset
was applied. **58/61 selected; the gate remains open.**

## Modern Mothership and validator-hardening replay (61/61 PASS)

`f927d63e7`, native SHA-256
`6f6a7891d5d0f4e1c0b9958938257919fe4829d45dc3f83807d87ed6db1872b8` (run on paired `archlinux`, `SDL_AUDIODRIVER=dummy`).
Following the owner decision (`"fix failures."`, 2026-12-28), Mothership was staged from unmodified modern Mothership `6f627e5` (which upgraded to modern Grail syntax, pinned `grail-ui` `e460ba3bf754` and `grail-ui-text` `f139c11439e2` with `[allow] grail-ui-text = ["c_unsafe"]`, and fixed the three upstream app test failures in `controls.grl`, `sources.grl`, and `voicing.grl` — no Grail workarounds, no waivers, and no test expectations relaxed). Borg (`aa036118-p3`, with matching `aa036118` native `.a` libraries) and Abundance (`a8eee2844-p3`, 611 inputs) were staged cleanly from read-only git archives.

All three applications passed `grail check`, `grail build`, and their complete reviewed offline test selections (`bun tools/canary-tests.mjs <app> --sample`):

| Application | Snapshot | Check | Build | Selected tests passed | Not selected |
|---|---|---:|---:|---:|---:|
| Mothership | `6f627e5` (unmodified) | 21.3 s | 42.0 s | **25/25** | 243 |
| Borg (five binaries) | `aa036118-p3` | 17.0 s | 48.1 s | **5/5** | 26 |
| Abundance (611 inputs) | `a8eee2844-p3` | 89.0 s | 231.1 s | **31/31** | 962 |

All 61 selected cases built and executed cleanly in the `bwrap` offline sandbox (**61/61 PASS**, 0 failures, including `controls.grl`, `sources.grl`, and `voicing.grl`). `tools/canary-apps.mjs` (`stageMothership`) was updated to support both modern post-B0.3 Mothership manifests (`[allow]` + manifest-pinned `grail-ui`/`grail-ui-text` revisions) and legacy `-p3` checkouts. **App gate `L346` closed.**
