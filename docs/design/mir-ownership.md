# MIR ownership checks

## Shared return origins

`fn pick(x: &a u64, y: &b u64) -> &a u64` may return `x`, but not `y`.
Giving `y` the same lifetime `a` permits either. With `return x` both
versions compile to identical MIR **and** identical direct output. The
front end rejects `return y` in the first version with E0010. A verifier
that only reads the optimized MIR cannot reconstruct this difference.

[The origin check](../../tools/audit-mir-origins.mjs) reads **two** inputs:
the source contracts and the actual final MIR. It checks a closed subset
of standalone functions with explicit shared `u64` lifetimes, Boolean flags
and an empty `main`. For these functions it:

1. Matches every body, name, ABI lane and parameter ordinal to the source
   declaration. Reject missing definitions. In the linked test, inspect the
   entire `main` module, not the linked standard library. Calls outside this
   module have no contract and are refused.
2. Tracks possible input roots of each shared reference in the control-flow
   graph. At joins only registers available on **all** paths remain live
   in the analysis. For a PHI, read each argument on its own predecessor
   edge and take the union of possible origins.
3. Checks every direct call against the callee signature and includes every
   argument allowed by its declared output lifetime, even if the body
   currently returns only one. Checks the callee body too.
4. Requires every possible origin on every return to have the declared
   result lifetime. A wrong origin reports the function, block, returned
   register and offending input. Missing PHI arms, cycles and unsupported
   operations are errors in this subset, not evidence of success.

This is an offline check of the return contract, not a reconstruction of
source-body events. It does not check exclusive reborrows, mutation,
projection, storage validity, moves or destruction. It does not run inside
the compiler or certify optimization passes. In particular it cannot prove
that a deleted read was legal before dead code elimination.

## Reproduction

```sh
bun test tools/audit-mir-origins.test.mjs
bun tools/audit-mir-ownership.mjs "$GRAIL_COMPILER" --test
bun tools/test-composition.mjs --strict --table t16
```

Use an absolute compiler path. `--test` requires **both** the existing
blockers and the new positive/negative controls. Omit it for a readiness
check: the unflagged command still exits 1. `--keep` retains the dumps.

On `368396a51` the development and release runs printed the same results.
Before this change the audit demonstrated the missing information but did
not check a real permissive lowering against a restrictive contract. Now
that cross-check rejects returning `y` on `mir-native` and `mir-llvm`.
[The shared-reference fixture](../../tests/mir/borrow-origins.grl) adds
six return edges, two calls and one PHI per backend. Swapping the call
arguments also fails. Unit controls: 38 assertions. Both linked t16 cases
check the same inventory before execution.

## Why B2.3 remains open

The four source distinctions in the original audit still erase to identical
MIR pairs. On `drop_branches`, three functions lower but four native drop
helpers remain. In the closure fixture seven closure bodies and eight
helpers remain native. A locally emitted helper called as if it were an
external function is not evidence that the helper has been verified.

The [audit](../../tools/audit-mir-ownership.mjs) lists the missing data
for an in-compiler verifier: complete bodies and boundaries, contracts,
logical places, loans and ordered pre-optimization events. The offline
subset is not a substitute for that verifier or for sole MIR lowering.
