# 0.6.1 acceptance gate

This is a **post-fix** test, the opposite of the 0.6.0 study snapshots. See the
[containment contract](../../../../docs/design/0.6.1-containment.md) for the decisions,
exact proposed errors and rollout dependencies. `accept.py` is intentionally outside
`run_all.py`'s `*/run.py` discovery. Run from the repository root:

```sh
python3 research/experiments/foundations44/gate/accept.py             # baseline, expect exit 1
GRAIL=/absolute/path/to/candidate python3 research/experiments/foundations44/gate/accept.py
python3 research/experiments/foundations44/gate/accept.py -v S03 S04 # all mismatches, selected IDs
```

Python 3.9+ standard library, Linux x86-64. Use the matching checkout: the driver sets
`GRAIL_HOME` to its root and `GRAIL_JOBS=2`, overrides ambient Grail settings, builds the LSP
from source and audits `compiler/runtime.grl`. Default compiler:
`dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler`.
Install normal Grail release and cross-link prerequisites, `nm`, and for B11: `cc`, Node,
DXC (`DXC` or the GPU study's cached 1.9.2609 binary or `dxc`), `spirv-val`, `spirv-dis`.
Use a writable executable temporary filesystem with long filename support. A missing tool,
timeout, signal instead of a diagnostic, missing check or failed control is **not** a pass.

The runner checks the [live ledger](../synthesis/README.md) for coverage: the original 46
blockers, S22 (added in `4750abe6`), and T00 (scheduler audit, **not** an observed race).
One line per ID, plus first mismatches (`-v` for all); exit zero only when every selected ID
and its controls pass. Only an unfiltered run counts for release. Controls include both
valid neighbors and established negative checks, not just successful processes. Expect zero
passing IDs and all controls green on the pinned compiler. New refusals require the proposed
code **and** message on one line, not just some compiler failure. Keep the oracle independent
of the implementation; update it and the contract together if a policy changes.

## What runs

* Every compiler invocation gets a private cache except deliberate warm histories within one
  ID. `history` runs each state whole without cache, empty modular, and through two warm stores
  (`GRAIL_FN_CACHE=0/1`) including undo, comparing primary errors and source locations. Separate
  working directories prevent `.work` leakage between these lanes. E01 additionally exercises
  value-store deletion. Q01 deliberately shares a test project across overlapping clients.
* `grail check` only for compile-negative inputs, even on unexpected success. The driver imports
  guarded study modules for source fixtures only. E02 asks the checker to refuse console effects;
  0.6.0 itself can run native probes during checking. There is no driver execution of such a
  program. S17, S09, V05 and N01 are refusals, not crash/race demonstrations. H02 requests a
  link of type-correct source, never runs the image. B02–04 only generate bindings. B11 compiles
  HLSL and inspects both binary offsets and package verdicts, **never dispatches**.
* Output oracles run valid programs including intentional checked traps, scalar task startup
  (T00 tests a forbidden **configuration** of that valid binary), test assertions and simulation
  failures. S05 first checks for two `f_main_id$` symbols with `nm` on the native non-inlined
  layout probe; never launch the known single-instance miscompile. If symbol spelling changes,
  replace that precondition with equivalent evidence, not a version check. N02 uses packed
  **output** only. Q04 checks returned edits without applying an unchecked rename.

## Required additional evidence

Every ID has a mechanical containment witness here. A pass is not proof of the following;
record compiler revision, flags, target, environment and logs separately. Report unavailable
lanes as **not run**, never as green.

* **Q01/Q02:** at the runner's status writer, suppress one started case's terminal event,
  truncate it, duplicate it, then substitute another invocation's ID in separate runs. Require
  nonzero `E6102` each time; no inferred skip. Force a work-slot collision and require `E6101`
  before launch. In fail-fast mode only unstarted tests after a real failure may be skipped.
  These need internal fault injection, not a public CLI switch.
* **S09/S13/T00/N01/N02:** inspect the scheduling call graph for residual mode-2 branches.
  Run allowed scoped joins and pool outputs with one and multiple workers on instrumented
  native runtimes, separately under ASan/UBSan and TSan. Inject failure before and after
  enqueue/start/completion in a runtime harness; hold children at a barrier and prove no
  unlock, recovery, free or stack reuse before final completion. Check worker affinity over
  parks and stale wakes. No sanitizer reports. Do not execute refused fixtures. Before lifting
  N01, prove stride/extent checks on empty, tail and boundary sizes, then require 64 mapped
  f64 ones under sanitizers. Before lifting V05, use separate writer-closed and cancelled
  empty pipes and require distinct EOF and cancellation outcomes.
* **H02/B01–04/S21:** repeat on each claimed native platform with real SDK and linker. On
  both Macs link hello and a C shim successfully; remove its provider and require an undefined
  `absent_probe` error and no image. On Windows x86-64 and ARM64 qualify each ABI separately,
  not via Wine. Compare generated prototypes, offsets, sizes, alignment and conventions with
  target C assertions and mixed by-value round trips before enabling a refused class. On each
  Linux architecture run checked native and release overflow/narrowing cases, explicit wraps
  and exact bit outputs; test claimed ARM page sizes. See [targets](../targets/README.md).
* **B11:** on Vulkan/Linux, D3D12/native Windows and Metal on both Mac architectures, verify
  digests, matrix order, strides and offsets per target and permutation. Reject column-major,
  single-target and field-swap mutations **before** launch. For verified binaries only, swap
  inputs, fence and compare readback against the CPU oracle; record OS, device and driver.
  Device qualification is separate from the CPU inspector and from the owner application and
  audio checks in synthesis §6.
