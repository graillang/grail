# Grail pre-1.0 simplification and implementation: closure ledger

**Status:** closure record for the pre-1.0 work from `1538d1266` through `0047c576f` on Linux
x86-64. The audit decisions are implemented or explicitly declined on the stated evidence; the
remaining limits are listed below. This is a qualification record, **not** a 1.0 release or a
claim that untested platforms, hardware and workflows are qualified.

The earlier [first wave](../audit45/README.md), [second wave](../audit46/README.md) and
[consuming-callback study](../audit47/README.md) remain the historical records and baselines.
This file records what changed afterwards, how to check it, and what was not checked.

## Decisions and closure

| Track / question | Decision and implementation | Evidence and limits |
|---|---|---|
| **G. Text and byte views** | Empty-separator splitting cuts `text` at Unicode scalar boundaries and bytes at byte boundaries. Keep one `split` API; do not add grapheme clusters. | `9aabb0b48`; [view tests](../../../compiler/tests/text_views.grl); `audit48/compare.py` records the intentionally changed observation without changing the historical snapshot. Empty, ASCII, multibyte and nonempty separators were exercised; text input is already validated UTF-8. |
| **C/F. Generic result transport** | Return generic pairs, records and owned results through caller-owned storage and the joined `pool::with_class` path. Keep bounds at the generic boundary. | `2c1aac057`, `0610d91ff`; [pool controls](../../../tests/pool/from_task.grl) and the audit replay. Pair results, discarded values, drop counts and contained failure were covered; `with_class` callbacks may transfer owned results, while droppable job handles still require a droppable result. |
| **B/E. Cleanup under a lock** | Keep `FnOnce<no_block>` on lock callbacks and charge destruction of captures left live at each consuming exit. Do not add blanket `drop(no_block)` to every lock API and do not move destructors past unlock. Suspension (`_suspend`) stays distinct from voluntary `yield`, which keeps the lock held but is not blocking. | `1b15d29b2`, `62cebe967`, `d96416905`, `b88a4af93`; [callback decision and replay](../audit47/README.md), [parity matrix](../audit47/parity.md), original capture witness now E6150, returned ownership still accepted, and the pinned Abundance scheduler check/build/check. |
| **F. Recovery, completion and publication** | A trap is not unwinding. Observe completion without consuming a handle through `Thread.is_finished()`; keep `try_join` as the one result consumer. Explain the three independent questions: worker finished, parent can reuse a resource, bytes became visible. Preserve `fs::write_atomic` close-once, first-error and never-unlink-after-rename behavior. | `45381de36`, `9d15aee0f`, and the thread/publication regression cases. [Publication faults](#publication-faults) confirm a directory-sync failure after rename reports an error while the new bytes are already visible. This is visibility, not power-loss durability or unwind cleanup. |
| **E. Public promises crossing edits** | Separate inferred interface effects from declared `@no_alloc`/`@no_panic` promises. A broken producer promise names the producer and keeps the dependent caller chain; cached generic instantiations keep the dependency. Include refined entry checks in `no_panic` callback conversion obligations. | `3cef47f1a`, `e884767e7`, `a7d6c452e`, `e1ef3b044`; [12 package-edit scenarios](#package-edit-matrix). C01–C12 agree in cold/warm check/build and explicit-interface paths; a proved direct call remains valid, while converting a function with an unchecked refined parameter is refused. |
| **C. Generic obligations** | Widen forwarding where a value is actually passed through: `core::identity`, vector `fold`'s accumulator, lazy `ok_or_else`, and join-returned results in `pool::with_class`. Keep eager fallbacks, discarding job handles and discarded must-consume values rejected with E6200/E6201. | `1a563fa01`, `89e85997a`; [forwarding tests](../../../tests/linear/forward_results.grl) and both `forward.*`/`fold.*` audit controls. No global generic-default change. |
| **D. Errors at typed and erased boundaries** | Preserve typed failure sets on internal boundaries; erasure is explicit at reporting/task boundaries. Name the actual type or boundary in diagnostics instead of treating every erased value as transferable. | `d62a9576b`, `a7d6c452e`; `erase.*` and `spawn.*` replay rows and interface tests. `Fault!u64` forwarding works; a named erased result still refuses allocation proof loss and non-transferable spawn use. |
| **A. Surface and refactoring** | Keep grouping for result types inside nested positions and outside closure parameter bars. Keep one typed binding form, `x: T = v`; `mut x: T` marks a mutable by-value parameter. No new sugar or postfix error operator. | `39315e21a`, `d62a9576b`, `aae2d4fcd`; `syntax.*` and binding cases. Existing `:=` with a separate annotation remains rejected; examples and migration notes use `=`/`mut`. |
| **E. Proof predictability** | Prove simple unsigned subtraction from `u64::MAX`; classify `rt_error` as an errno observation rather than a trap; prove whole-view loops without slicing borrowed text; accept `@no_panic` subtraction where the proof holds. Keep refusal for unknown overflow, invalid bounds and unproved refinements. | `57a49ff1b`, `cdeac6449`; [effects notes](../../../docs/design/effects.md) and the proof/view audit rows. |
| **E. Optimizer and fact validity** | Hoist a sequence header only when its binding is live at loop entry, stop fixed-frame scans at function boundaries, check null/misaligned fact headers before loading through them, and report the failing statement without borrowing another function's location or the runtime's frames. | `03c82bb23`, `c14aa31db`, `0047c576f`; [typed-IR notes](../../../docs/design/typed-ir.md), `test-facts`, release-position/debug-lines checks and the diagnostics matrix. `--verify-facts` is a consistency check, not proof that a forged pointer is live memory. |
| **H. Applications and costs** | Use shared checked parsing where the policies agree, and borrow/storage reuse where ownership is not required. Keep differing failure policies local. Do not introduce an ambient allocator or implicit error converter on this evidence. | Agent/Mothership/Abundance changes in [the application table](#application-boundaries). The direct-destination and retained-scratch allocation experiment is preserved in [audit46/allocation.md](../audit46/allocation.md); it is not an application speedup claim. |

## Additional implementation and simplifications

- **One byte-helper surface.** `ab49af618` migrates compiler callers to methods and retires the
  three forwarding helpers `bytes::find_byte`, `bytes::load_u64` and `bytes::copy_back`; the
  migration is documented in [simplification.md](../../../docs/design/simplification.md) and
  `CHANGELOG.md`, with the rule left in `CHANGELOG` history. `aae2d4fcd` refreshes the
  forwarding, suspension and byte-method migration advice.
- **Correct lowering and order.** `a2ee9c656` replays generic destructor requests in order after
  body retries; `03c82bb23` closes optimizer scans at fixed-frame boundaries; `c14aa31db` keeps
  loop header facts to live bindings; `d61081abf` checks a second LLVM result at return only
  when the body actually produces a pair; `0047c576f` keeps fact failures located and prevents
  null/unchecked header loads before verification.
- **Runtime and ABI safety.** `213f421bd` checks slab membership before reading a vector literal
  marker during destruction; `76d221d43` keeps Windows join handles with their thread and waits
  without the allocator lock; `5307c5c5b` returns `GRAIL_E_UNSUPPORTED` consistently for Windows
  nonblocking disk mode; `668a3cc75` validates built-in SIMD vector reads/guarded stores without
  trusting user calls; `25e9ed24a` links Linux cross-target FFI fixtures against the sysroot
  glibc and loader; `8aa31b986` builds FFI wrappers with `errs` and compares captured stdout as
  bytes.
- **Persistent builds and tools.** `a98bf6181` restores supervised `grail run --reload` and
  covers worker arguments/status; `e1ef3b044` distinguishes zero claim bits from inferred
  interface facts; `44cf7b497` lints numeric LLVM Fact tags apart from MIR RelFact rows;
  `b93f75d8f` borrows package rules and deduplicates search directories; `02a5c1f6b` encodes
  Borg CPU-port journal records directly into the request buffer; `0a4943ef7` detects module
  entries in Windows fixtures; `4b269ced6` exercises cache/visibility with typed constants and
  error enums.
- **Test and gate maintenance.** `7905fd9c5` spreads shards evenly, snapshots inputs per shard
  and clears successful corpus outputs; `e7cb4cac0` runs the 100k-task checksum with the long
  interpreter budget; `0e8a74747` makes `just gate` fail on a missing/failed leg and keeps
  application parity suites in their owning trees. These change the test harness, not product
  behavior.
- **Kept simplifications.** The closure implements the small, evidence-backed improvements:
  one bounded checked parser at each matching application policy, borrowed delimiter/URL and
  request-buffer text where ownership was unnecessary, direct journal encoding in Borg, and
  fewer forwarding wrappers. It does not introduce implicit error conversion, a new allocator
  context, grapheme segmentation, a general exception/unwind runtime, or a blanket lock cleanup
  bound.

## Application boundaries

All named commits are on each application's `origin/main` at the time of this record.

| Tree | Changes | Verification and gaps |
|---|---|---|
| **Borg Agent** | `c692bc71` borrows Markdown delimiters and autolink text while rendering inline spans. `ebec8896` records worker undo images without temporarily replacing/removing published files. `7e357dc5` stops nested Linux shell jobs on timeout using the command's session and pidfd, without following detached sessions. `0eb8885f` carries long Linux shell commands across `execve` without splitting source and rejects embedded NULs. | Renderer: 267 checks, each pin emitted 48,795 identical bytes. Undo: 455 checks per pin plus inotify visibility. Timeout: 457 checks per pin, including ACP timing retries, ASAN and release. Long commands: 97 tool checks and 256 daemon checks on both pins. **Not restarted**; no full Agent application release build was rerun for this record. |
| **Mothership** | `b43d16e` pins Grail `45381de36` and collects failed exports/scans without a success-only flag, so an unexpected worker failure cannot leave the editor waiting forever. `ea75411` skips damaged project list rows and uses checked decimal parsing for library numbers. `bbeabf7` is the merged remote state. | Release build: 212 modules and 8 Grail + 8 Python checks, including Xvfb SIGKILL recovery, trap retry/shutdown, Save→Blank→Recent, 153 BPM rack, triplet renders and Save Copy to an unwritable destination. Three identical stereo 48 kHz WAV24 renders were .367/.344 s, Tide dummy .460 s, starvation 0. These are headless/pinned automation checks, not owner hardware, audio-device quality or interactive UI qualification. |
| **Abundance** | `80513d948` uses shared checked decimal parsing for save loading and robot module slots, preserves full-width unsigned saves and positive-slot policy, and adds missing/malformed wiring coverage. The stale worktree was removed. | Five suites on both save and missing-value paths, including 152 robot lines, 20 private-slot checks, engine 563 modules and 274 shaders. The local checkout is behind remote after the push; the fix is on `origin/main`. This is headless engine/tool coverage, not a full GPU/gameplay pass. |

## Verification

### Final compiler and replay checks

The final Grail revision `0047c576f` was built from an extracted tree and exercised on Linux
x86-64, with patched QEMU for AArch64 and the available RISC-V emulator for cross-target
checks. The following were run after the final source edits (compiler/runtime, LLVM verifier,
tests and docs were hash-matched to the commit):

- `release-positions-test.mjs` passed: comment insertion moves no code objects; traps, entry
  sites and DWARF rows follow their source; ThinLTO summaries stay on split release objects.
- `test-debug-lines.mjs` passed: DWARF source rows, typed rbp-relative locals, gdb and host
  line checks, Windows x86-64 PDB rows/unwind entries and cross-target DWARF checks.
- `test-selfhost.mjs` reached a fixpoint: **stage 2 and stage 3 identical, 87,770,253 bytes**.
- `test-facts.mjs` passed, including the forged scalar header (SIGABRT with the failing line,
  not a null load optimized away) and the forged stable slice length (aborts at the first
  out-of-date use without a spurious caller). Negative cases use `--f1-what=2/5` and assert
  the actual signal/location.
- `test-atomics-litmus.mjs` passed on the final compiler under the patched AArch64 emulator
  (`qemu-aarch64 11.1.3 (grail-stlr-rcsc)`): native and LLVM store-buffering checks recorded
  zero forbidden outcomes, plus the width and target checks.
- The final LLVM `vec` selection passed on both emulated targets: AArch64 **99 passed, 0 failed,
  7 skipped** and RISC-V **99 passed, 0 failed, 7 skipped** (3,408 not selected by the vec
  filter).
- The runtime/facts diagnostic filter passed on native and LLVM for all three targets:
  native x86-64/ARM64/RISC-V **21/13/13** passed, LLVM x86-64/ARM64/RISC-V **13/7/7** passed
  (corpus skips recorded in the logs).

The broader corpus matrix was gathered across the fix series (through `c14aa31db` for the
emulated LLVM shards); it is evidence for those runs, not a claim that one final binary reran
every shard after the last diagnostics-only/verify-only commit. Those runs used 22/24 shard
counts for native x86-64, 24 for unit replay, 18 for fact verification/oracle, and 14 per
native target; zero failures remained after reruns. Its last successful totals:

| Suite | Shards / selection | Passed | Failed | Skipped |
|---|---|---:|---:|---:|
| Native x86-64 | 14/14 | 3,490 | 0 | 23 |
| Native AArch64 | 14/14 | 3,294 | 0 | 219 |
| Native RISC-V | 14/14 | 3,294 | 0 | 219 |
| LLVM x86-64 | 14/14 | 3,252 | 0 | 261 |
| Assembler oracle x86-64 | 18/18 | 3,490 | 0 | 23 |
| LLVM + range/verify facts x86-64 | 18/18 | 3,252 | 0 | 261 |
| Unit identity x86-64 | 24/24 | 3,490 | 0 | 23 |
| LLVM AArch64 gate shard 1/3 | 8 stripes | 1,038 | 0 | 134 |
| LLVM RISC-V gate shard 1/3 | 8 stripes | 1,038 | 0 | 134 |

The LLVM cross-target gate runs cover the selected one-third, not the entire cross-target
corpus; `vec` is a separate selection and is reported separately from the final verification
above. Skipped/not-selected entries and the documented `--unit-identity` native-only guard are
exclusions, not passes. Earlier qualified checks also covered the interpreter (1,342/1,390
checked, 48 outside the checked subset with zero other errors), FFI (105+36 wrappers; 4 Linux,
4 host, 7 Wine/C-ABI and macOS compile checks), and targeted suites: parity 683, LSP 299,
SIMD/loan 88, vtable 40, modules 36, cache/link and reload 12, CLI 642, packages 90, port 14,
LLVM 94, stress 160, lock stress 120, pool/Thread 33+1, recovery 19, publication 7, split 125
plus 3 drivers, and formatter corpus 3,542 with 7 fixed/refused cases. These are targeted or
sharded runs, not a new CI run on an unshared host.

### Audit replay

Against the preserved audit45 baseline, `python3 -B -m research.experiments.audit48.compare`
printed **dev 52/52 accounted for** and **release 52/52 accounted for** on the final compiler.
The intentional changes are enumerated in
[`compare.py`](compare.py): corrected forwarding/views/proof results and improved diagnostics
are accepted expectations, not skips; the historical `audit45/run.py` is left unchanged.

`python3 -B -m research.experiments.audit48.contracts` printed **12/12 rows match** on the final
compiler. It checks the original C01–C11 edit matrix plus `C12-bothDrop`, including C07 and C11
producer blame and explicit-interface behavior.

### Package-edit matrix

The replayed 12 rows include cold/warm check and build, explicit interface emission, and
imported-interface verification. C07 (declared client and producer promises) and C11 (plain
wrapper) attribute failure to the provider/promised chain as recorded in `contracts.py`; benign
edits, reverts, unclaimed code and source refresh still show stale outcomes where expected.
This is an audit matrix with temporary packages, not a rebuild of every downstream application.

### Publication faults

`research/experiments/audit48/publication.py` injects faults into the real `fs::write_atomic`
body and checks trace ordering, return text and visible bytes:

| Case | Observed phases | Result |
|---|---|---|
| success | `write sync close rename dir` | `ok`, new bytes |
| directory sync unsupported | `write sync close rename dir` | `ok`, new bytes |
| short write | `write close remove` | old bytes, error 1 reported |
| file sync failure | `write sync close remove` | old bytes, os error 5 |
| close failure | `write sync close remove` | old bytes, os error 28 |
| rename failure | `write sync close rename remove` | old bytes, is-a-directory |
| late directory-sync failure + temp reuse | `write sync close rename reused dir` | new bytes visible, os error 9 |

This confirms visibility is distinct from durability: a late `dir` failure is reported without
hiding the already-published bytes or deleting a reused temporary name. Power loss and
filesystem corruption were not simulated.

### Performance notes

On the recorded host, the compiler CPU release comparison in `fperfs.py` (dummy audio, no
installing) showed medians for the tracked cases: 84.046→37.837 ms (one 160k-task scale),
139.841→16.950 ms (a 2,400×128 case), and the Markdown pair 47.623→46.533 ms. The paired
view-vs-copy probe in audit45 was 27.679→17.827 ms median for one synthetic search kernel; the
allocation experiment found direct emission uses fewer instructions/allocator calls in its
scenarios while retained scratch uses fewer calls and costs copy loops. These do not establish
end-to-end speedups for Agent, Mothership or Abundance. Any benchmark ratio is informational;
correctness is enforced only by matching outputs, not by timing.

### Limits and external blockers

- **Not a 1.0 release or release qualification.** No version bump, release, install, service
  restart, seed publication or hardware/firmware pass was performed. Existing deferred
  foundations-plan decisions remain: generic associated types, native Metal backend, Grail GPU
  kernel subset, and owner-hardware GPU claims. The owner's hardware pass and production
  crash/durability testing are outside this session.
- **Platforms.** Host is Linux x86-64. Windows was exercised through Wine/C-ABI fixtures and
  header/codegen checks, macOS through cross-compilation/ABI checks; there is no native Windows
  or macOS runtime qualification here. AArch64/RISC-V runtime results are under QEMU (AArch64
  with the stlr-rcsc patch), not physical hardware. Emulator exclusions for unsupported
  store-buffering semantics are called out in test logs (`0x00` implementer) and not counted
  as assertion tests; the patched AArch64 run recorded zero forbidden outcomes.
- **Corpus limits.** The LLVM cross-target gate runs are one selected third plus `vec`, not the
  full corpus; the unit-identity check is explicitly native x86-64 only. Large stress,
  fuzz/crash-recovery and GPU/audio-device paths are outside this closure unless named in the
  application table. The `runtime-bench` and rivals reports were not rerun on every final edit;
  no timing regression is waived for a correctness failure.
- **Application gaps.** Agent was not restarted or release-built as a whole; Mothership's GPU
  rendering/audio hardware and Abundance's full engine/GPU gameplay are not qualified by their
  headless suites. Pinned-tree results are meaningful only for the named revisions and
  workflows.
- The only long-lived scratch created for this audit is under the session temporary directory;
  source changes and the reproducibility scripts are tracked in Git. No external blocker was
  encountered beyond the documented platform/hardware and emulation limits.

## Reproduce

From `/home/shulgin/grail` with a freshly built tree compiler and the pinned drivers:

```sh
export GRAIL_HOME="$PWD" SDL_AUDIODRIVER=dummy AUDIODRIVER=dummy
export GRAIL_COMPILER="$(bun tools/native.mjs build)"
python3 -B -m research.experiments.audit48.compare
python3 -B -m research.experiments.audit48.contracts
python3 -B research/experiments/audit48/publication.py
bun tools/test-facts.mjs
bun tools/test-selfhost.mjs
bun tools/test-debug-lines.mjs
bun tools/release-positions-test.mjs
```

For the full matrix use `tools/gate.sh [LOGDIR]` on a clean checkout (it runs native x86-64,
emulated AArch64/RISC-V, LLVM, facts, assembler oracle, unit identity, tool suites and the
platform checks). To reproduce only a changed leg, use the `tools/test-native.mjs` shard or
filter commands and the `GRAIL_BACKEND=llvm`/`GRAIL_RANGE_FACTS=1 GRAIL_VERIFY_FACTS=1`
environment described in [docs/testing.md](../../../docs/testing.md). Do not run two suites in
one worktree at once; verify an emulator's version before treating store-buffering assertion
results as strict.
