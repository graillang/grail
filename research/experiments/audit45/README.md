# Grail before 1.0: a cross-feature audit

> Historical observations. See [the second wave](../audit46/README.md) for follow-up work and changes.

**First fix what ordinary accepted code can do.** Valid text can split into invalid
text. A tuple through a pool callback can terminate the process. A destructor can sleep
under a lock whose callback is checked as nonblocking. Only the third needs a choice
between competing semantic rules. None requires starting with new syntax.

This is a research snapshot, not a change to the [foundations plan](../../../docs/design/foundations-plan.md).
It revisits the [last broad review](../foundations44/) and [simplification criteria](../../../docs/design/simplification.md)
with working programs on Grail 0.9.0 `1538d126620fc63c1658d8940a49db393c25a7a2`,
Linux x86-64, tree compiler SHA-256 `757b303b83ee3c497c8a298acf84b37877ece48f503cdd0a3a96cc935c059811`.
Seven parallel reviews, including an independent challenge, used the same model. The
independent checks are code and runtime evidence, not independent model votes.

## Reproduce

Run from the repo root on that source plus these research files. Use a normal Linux
filesystem with advisory locks, the repo build prerequisites and Python 3.10+.

```sh
export GRAIL_HOME="$PWD"
export GRAIL_COMPILER="$(bun tools/native.mjs build)"
d=research/experiments/audit45
python3 "$d/run.py"                 # 52 observations, including negative controls
python3 "$d/run.py" --release       # same 52
python3 "$d/run.py" --show capture # print just this family, no execution
python3 "$d/contracts.py"           # 11 edit scenarios, several paths each
python3 "$d/cost.py"                # optional paired timing; see cost.md for affinity
```

**A match is not a clean bill of health.** Both profiles matched all 52 observations;
all 11 edit rows reproduced. A changed outcome exits nonzero so a fix prompts review.
The runner builds in temporary directories, then compares stdout or compiler rejection
fragments. Do not execute file-writing fixtures in a project directory. Separate
[manual pool observation and temporary signature trials](decisions.md) are not in the 52.
Port the *desired* outcomes below into product tests; don't make CI require old defects.

## What to do in what order

P0 means resolve before relying on the affected guarantee; P1 needs an explicit decision
before stabilizing the API. P2 is local work, not a reason to hold 1.0. Rank by concrete
consequence and dependency, not by how many tests mention a mechanism.

| Priority | Track and finding | Smallest proposed change and exit test |
|---|---|---|
| P0 | **G. Text × views.** `text.split`: `"é".split("")` returns four parts, two invalid. `"🌍"` gives six, four invalid. Empty, ASCII and nonempty separators pass. | Keep [byte splitting](../../../lib/strings.grl#L406) byte-based; for [text](../../../lib/strings.grl#L528) split at scalar boundaries, not grapheme clusters. Preserve empty edges, assert each part is valid **and** the original can be reconstructed. A round trip alone misses this. |
| P0 | **C/F. Generic result × execution.** An accepted pair through `with_class` fails at runtime; scalar and direct pair work. | [Check transport first](decisions.md#stop-before-widening-with_class). Require value and cleanup agreement across sizes, profiles and scheduler paths before loosening any bound there. |
| P0 | **B/E. Ownership × effects.** `capture.*` shows blocking destruction before unlock, not just a missing annotation in an example. | [Compare two rules](decisions.md#does-a-lock-callback-cover-all-work-under-the-lock). Reject actual blocking, preserve borrowed and returned owners where possible. Check real wrapper migrations. Decide suspension separately. |
| P1 | **F. Concurrency × recovery.** Joined failure, resource release and publication are different facts. | Use the three independent experiments below. Don't promise that catching a trap makes all state reusable. |
| P1 | **E. Public guarantees × edits.** A private callee or destructor can break a dependent proof. No stale acceptance in [11 package edits](contracts.md); blame differs by build path. | Surface inferred dependencies separately from promised guarantees. When a declared promise breaks, name the producer and show the client chain. Recheck C01–C11, including benign edit, revert and old interfaces. Don't ban inference by default. |
| P1 | **C. Generics × obligations.** E6201 can mean either too narrow a forwarder or a real possibility of losing the value. | [Two signature trials](decisions.md) support widening identity and vector fold's accumulator. Check lazy alternatives. Preserve rejected discards, eager fallback and droppable job controls. No global default change. |
| P1 | **D. Errors × boundaries.** `erase.*` and `spawn.*`: `Fault!u64` works in a checked forwarder and across a task; changing only the result to `!u64` loses the allocation proof and the transfer check rejects it. | Teach typed internal boundaries and explicit erasure at reporting edges. Replace `1 is unclassified foreign authority` with the actual type and boundary; don't mark every erased payload transferable. |
| P2 | **A. Surface × refactoring.** `syntax.*`: `x: Fault!u64` works in a named parameter, needs `(Fault!u64)` inside closure bars. Current error expects a comma. | First point at grouping. Compare a grammar change only with union, nested callable and closing-bar ambiguities tested. Avoid conflating this with E6201. |
| P2 | **E. Proof predictability.** `proof.*`: the same `u64::MAX - 1` expression fails `@no_panic` inline but passes as a named constant. `view.*`: wrapping byte sum works on a byte slice, not `str.bytes()` via `rt_vslice_into`. | Prove the constants and whole-range conversion locally if possible; preserve refusal of unknown overflow and invalid bounds. Separately reconcile the [panic roots](../../../compiler/native.grl#L42832) and [second table](../../../compiler/native.grl#L42919) with [`rt_error`, an errno predicate](../../../compiler/runtime.grl#L1293). Source mismatch, not proof that removing it alone changes any user diagnostic. |
| P2 | **H. Applications × cost.** Real code repeats parsing and copies search keys. Some similar-looking error handlers intentionally encode different policies. | [Reuse vs storage](workflows.md) and [paired cost](cost.md): simplify at the use site; don't conflate missing with malformed, or required with best effort. |

## Recovery: three questions, not one exception feature

1. **Did the worker finish?** `thread.flag` reads the flag *after* `try_join`. Success
   published true; checked overflow reported failure while leaving false. Mothership
   `dac2ed23f` polls similar flags (`src/ui_gpu/libraryview.grl:109–117`,
   `src/app_native/exports.grl:98–110`). This is a reduced repro, not fault injection
   into those apps. Compare a nonblocking terminal-status query with an app-level
   supervisor. Require eventual observation of success, returned failure and trap,
   and exactly one result consumer without blocking the UI.
2. **Can the parent reuse the resource?** `worker.*` takes a real file lock under
   deferred close. After ordinary return of an error, observed cancellation followed by
   return, or panic **after** close, the parent reacquired it. Panic or checked overflow
   while held gave `TaskFailure` and no reacquisition. [Discarding a stack](../../../docs/reference.md#L946-L950)
   is not unwinding. Compare parent-owned resources or process isolation with any runtime
   cleanup proposal. Don't imply the lock survives process exit or that cancellation traps.
3. **What became visible?** `publish.phase` models a returned error before and after
   a real rename: old vs new bytes. It does not force a directory-sync fault.
   [Atomic write](../../../lib/fs.grl#L634-L661) renames before directory sync. Preserve
   close-once, first-error and never-unlink-after-rename semantics. Before changing the
   API, inject a late failure and temp-name reuse; compare a phase-aware result with a
   documented reconciliation policy for retrying callers. Visibility is not durability.

## Which outside ideas earned a test?

| Evidence | Borrow | Don't import blindly |
|---|---|---|
| [Rust 1.98 and Zig 0.14.1](comparisons/rust-zig.md), **ran** paired models | Rust's distinction between ordinary return and unwind/abort; Zig's lexical error cleanup. Test five failure positions. | Drop as proof that close succeeded; widening a cleanup scope across a consuming operation or commit point. |
| [AnomalyCo Blood](comparisons/blood.md), public material **read**, Grail clock experiment **ran** | A spy can assert operation counts as well as output. A test of the wrong provider still gave `tested 1/1` after deliberately breaking the live clock. Distinguish selection from fault detection. | A second service-passing mechanism, definition hashes as identity, or advertised timings as measured compiler evidence. No public compiler source in the checked snapshot. |
| [Nim 2.4.4 and Mojo 1.3](comparisons/nim-mojo.md), **read**, Grail controls **ran** | Nim's distinction between propagating an effect and prohibiting it; Mojo's distinction between transferring and discarding a value. | Treating a callback effect as proof of capture cleanup, or changing generic defaults everywhere. |
| [Jai demonstration and Odin source](comparisons/jai-odin.md), **read**, fixture counted | Jai makes temporary allocation policy easy to scope. Test Odin-style explicit destination forwarding first in Borg framing: preserve exact bytes and one send. | Restoring a context as proof that storage was released or that a returned view remains valid. Counts aren't timings. Jai evidence isn't a current language spec. |

## Simplicity and cost controls

- [Decimal policies](cases/decimal.grl): Mothership `dac2ed23f` `src/state_crdt/library.grl:101`
  and Abundance `3bed42644` `src/manufacturing_robot_inventory.grl:396` each had a
  handwritten decimal loop. In isolated comparisons the [shared parser](../../../lib/strings.grl#L161)
  matched both originals on 20 inputs each, including Unicode, leading zeros and overflow.
  The fixture retains expected values, not external app source. Keep zero-on-failure vs
  optional-positive policy local. This uses a different Abundance pin from the save audit.
- [View vs copy](cost.md): for a million searches, median wall time 27.679 → 17.827 ms,
  view faster in all eight pairs, no clear build-time difference. One synthetic kernel,
  not an application gain. Check caller storage needs and measure end-to-end before migrating.
- Keep separate the concepts that change outcomes: text vs bytes, value transfer vs
  disposal, invoking vs dropping a closure, blocking vs suspending, typed vs erased,
  inferred vs promised, completed vs cleaned up vs committed. Prefer removing repeated
  policy code or annotations **inside** these boundaries over collapsing the boundaries.

## Exit from research

1. Turn each P0 into an expected-correct regression. The text and transport work can run
   independently. Compare the lock alternatives before changing callback contracts broadly.
2. In parallel settle worker recovery and public promises with consumer examples. Use
   their decisions for a single library/diagnostic migration. Reopen syntax only for a
   repeated, demonstrated need that existing constructs cannot address economically.
3. Replay the same controls, review every changed rejection, check cold/warm and interface
   agreement, and measure diagnostics, edits, build cost and runtime on the compiler and
   pinned Agent, Abundance and Mothership workflows. Require no unexplained regressions.
   **Not yet done:** full application builds, other OS/architectures, long stress runs,
   production crash/durability testing and human learnability studies. This is a ranked
   first pass over eight tracks, not a numerical language rating or release qualification.
