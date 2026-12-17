# Grail design audit: decisions and first changes

Start with the [first wave](../audit45/README.md), its [decision record](../audit45/decisions.md)
and the [replay commands](../audit45/README.md#reproduce). The baseline is deliberately
historical: a corrected behavior should change an observation. Do not silently change the
expected result to match new code. The handoff is `034188c98`, with the same language as
`1538d1266` on Linux x86-64. No application source is a dependency of the core replay.

## What changed

The reports below record **the handoff revision**, not necessarily current behavior. This
is the decision record after the first implementation pass, through `0610d91ff` on Linux
x86-64. The rules did not need new syntax, looser ownership defaults or a runtime ABI change.

| Area | Change and executable evidence |
|---|---|
| Text views, `9aabb0b48` | An empty separator cuts text at Unicode scalar boundaries, bytes at byte boundaries. [Views and owned copies](../../../compiler/tests/text_views.grl) test individual pieces, not only round trips. No grapheme segmentation. |
| Forwarding, `1a563fa01` | `core::identity`, the vector `fold` accumulator and `ok_or_else`'s lazy error can carry must-consume values. [Positive cases](../../../tests/linear/forward_results.grl) cover failure, empty input and ordinary values. Three discarded results still fail E6200. No widening of eager fallbacks or job handles. |
| Pool and returns, `2c1aac057`, `0610d91ff` | `with_class` uses caller storage through the join. [Task and plain-thread controls](../../../tests/pool/from_task.grl) check complete results, reference counts, discarded values and failure. Independent review exposed a second bug: spilling a nonexistent word from **any** empty-record return overwrote slot zero. The regression keeps an argument live through ordinary and pool calls. |
| Callback proof, `3cef47f1a` | A function with a checked parameter could pass as an unconditional `no_panic` callback and trap. Check the entry as well as the body. Plain, explicitly bounded and erased conversions now fail; an [adapter that proves the precondition](../../../book/chapters/refinements.md) and unrestricted calls still work. |
| Teaching, `39315e21a` | [Bindings](../../../book/chapters/bindings.md) now teaches `x: T = v` and distinguishes `mut x: T` from `x: &mut T`. Typed `:=` was already rejected; no compatibility form was added. |

## What the deeper studies change

1. **P0: lock callbacks.** [Migration and proposed semantics](effects.md). Fix cold-check
   parity first. Both policies built 29/29 positives and refused 32/32 negatives. Stock
   accepted 23 positives on first check, the stricter signatures 17; both accepted 29
   after building. A warm check hides the difference. Do not ship a blanket bound.
   A consuming call must account for destruction of the captures it leaves behind; a
   transferred owner is different from one destroyed under the lock. Keep uncalled
   disposal separate. Require skip, conditional transfer, early return and erased wrapper
   controls before claiming this is solved. The original blocking witness still runs.
2. **P1: guarantees crossing a boundary.** [Concepts](concepts.md) found the refined-entry
   hole above and showed why later shadowing is not a redundant spelling: it can change
   destruction order. [Error translation](surface.md) found 9/11 local conversions in
   two selected workflows. Keep the conversion explicit: the same type pair had two
   policies. Compare the lost `@no_alloc` proof for a named converter with the working
   closure before considering implicit conversions. Keep the [earlier recovery and
   public contract questions](../audit45/README.md#what-to-do-in-what-order) open.
3. **P2: storage.** [Allocation experiment](allocation.md) and [runnable example](allocation.grl).
   Direct emission used the fewest release instructions; retained scratch made fewer
   allocator calls. Rolling back bytes did not roll back capacity. Try a caller-provided
   destination alongside the owning API before adding any ambient allocator. This is
   a synthetic workload, not evidence of an application speedup.

## Replay and limits

From the repository root, use a freshly built tree compiler, **not** the installed CLI:

```sh
unset GRAIL_COMPILER
export GRAIL_COMPILER="$(bun tools/native.mjs build)" GRAIL_HOME="$PWD"
python3 -B -m research.experiments.audit46.compare
python3 -B research/experiments/audit45/contracts.py
filter='fx-|refine|pool|frame|empty-record|linear|no-panic|callback|vecs-|strings-|utf8|sync-|v10-|v04-reject-.*typed'
bun tools/test-native.mjs --jobs 4 --filter "$filter"
small='empty-record-return|pool-from-green-task|fx-no-panic-refined|linear-forward-results|strings-views-split'
GRAIL_BACKEND=llvm bun tools/test-native.mjs --jobs 3 --filter "$small"
```

- [Comparison](compare.py): 52/52 accounted for in **each** profile. The unmodified
  [historical replay](../audit45/run.py) should instead report exactly three changes:
  `forward.identity.result` and `fold.result` run and print 2 and 3 instead of E6201;
  `text.split` now gives three text views and zero invalid pieces for either multibyte
  sample. All 49 other observations, including open defects, remain reproducible.
- The [11 package edits](../audit45/contracts.md) matched the prior matrix. The selected
  native run reported 427 passed, 0 failed, 5 skipped. All eight focused cases passed on
  both native and LLVM. These include new cases **outside** the original 52. The original
  pool tuple, scalar, direct tuple and empty-record return controls ran in both profiles.
- This is not a full gate, other-target runtime run, stress test, app migration or 1.0
  qualification. The next acceptance test is a clean **check → build → check** comparison
  on the 61 sync cases plus the capture probes, not a change to the historical baseline.

**Follow-up:** [consuming callback implementation and verification](../audit47/README.md)
records the cold-check comparison, transfer controls and the new expected delta.

## Original work order

1. Fix text splitting and pool result transport independently. Test the properties callers
   rely on, not just the reproducing inputs. Don't expand pool result obligations in this step.
2. Compare callback cleanup policies on the same cases, including ownership transfer and
   failure to acquire. Measure migration before committing to an effect-system redesign.
3. Test simpler library contracts and idioms against both useful code and necessary errors.
   A reduction in syntax does not justify hiding allocation, failure, or lifetime requirements.
4. Run the deeper concept, effects, allocation and everyday-code studies. Challenge their
   conclusions with counterexamples. A language change needs evidence that a smaller
   library, diagnostic or documentation change cannot meet the goal.
5. Separate shipped changes, disposable experiments and open decisions. Replay both profiles,
   account for every delta and preserve the unresolved tests for qualification.
