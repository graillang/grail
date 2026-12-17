# Grail audit: what a consuming callback drops

**Keep `FnOnce<no_block>` on the lock APIs.** Enforce it over the body *and what
that call destroys*, not every value the closure ever owned. No `lib/sync.grl`
change, runtime drop reorder or lock-name special case was needed.

The [original witness](../audit45/cases/capture.grl) read `p.n`, left `p` in the
closure, and printed `false` when its sleeping destructor tried to reacquire the
mutex. It now fails with **E6150**, tracing the environment through `Probe.drop` to
sleep. The [returning callback](../audit45/cases/transfer.grl) still prints `3`
then `drop`: ownership reaches the caller. Adding `drop(no_block)` to both signatures
instead would wrongly rule out the second use for an API that only needs a safe call.

## Implementation and migration

- `1b15d29b2`: cold checks follow drop helpers for both kinds of callback proof.
  [Pinned comparison](parity.md): six false refusals on the real library, twelve
  with the disposable strict policy, zero after the fix. Repeated at `62cebe967`:
  29 accepted and 32 rejected **with matching diagnostics** in each pass, both policies.
- `62cebe967`: at each consuming exit charge captures not definitely moved, including
  early returns, `?` and conditional transfers. The invocation already covers the
  resulting release. A later dead slot cannot run a destructor. A skipped callback
  or an uncertain path still needs the whole-environment proof. A reusable callback
  converted to consuming leaves every field in place. Reusable reads that finish
  before destruction are unaffected. See [effect rules](../../../docs/design/effects.md#limits).
- A function pointer must carry proof before a generic call can rely on it. Name the
  function at the call site or use a bounded pointer. Capture-free literals converted
  to bounded pointers are checked against their bodies. Rebuild old interfaces:
  format **25** and a new unit key exclude proofs with the earlier meaning.
- In a temporary module root, the [pinned scheduler](../audit46/effects.md#pins-count-migrations-at-the-boundary)
  from Abundance `7289e9e21` passed check → build → check unchanged. Removing just
  `drop(no_block)` at `job_scheduler.grl:1201,1971` gave E6122 on all three steps.
  Enqueuing can discard a job. Invocation evidence alone must not cover that path.

## Reproduce from the repository root

```sh
export GRAIL_HOME="$PWD" SDL_AUDIODRIVER=dummy
export GRAIL_COMPILER="$(bun tools/native.mjs build)"
python3 -B research/experiments/audit47/parity.py
bun tools/test-native.mjs --jobs 2 --filter '^fx-once-'
GRAIL_BACKEND=llvm bun tools/test-native.mjs --jobs 2 --filter '^fx-once-'
GRAIL_UNIT_IDENTITY=1 bun tools/test-native.mjs --jobs 2 --filter '^fx-once-'
GRAIL_TEST_FILTER='^fx-once-' GRAIL_JOBS=2 bun tools/interface-test.mjs
```

Linux x86-64: 19/19 new cases on both backends and in unit mode (seven runnable
programs; 7,342 units filed/replayed). The interface filter covered 15 eligible
cases. The 19 rows also matched in fresh projects on check → build → check.
The broader selected native run passed 921, failed 0, skipped 6. The CLI suite
passed 634 checks at the parity step. These are targeted runs, not a full gate.

The historical [wave-two comparison](../audit46/compare.py) should now report
exactly one additional change. To re-run it **without changing either baseline**:

```sh
python3 -B - <<'PY'
from research.experiments.audit46 import compare
orig = compare.run.cleanup
def cleanup():
    for c in orig():
        if c.name == 'capture.residual':
            c = c._replace(reject='E6150',stdout='')
        yield c
compare.run.cleanup=cleanup
raise SystemExit(compare.main())
PY
```

Dev and release each accounted for 52/52. The next tests should cross actual
application boundaries: exercise imported destructors after a body-only edit,
measure affected application builds, and check that a diagnostic can point to the
specific capture and exit, not just the conversion and drop chain. This is not a
claim of whole-application compatibility, unwind safety or 1.0 readiness.
