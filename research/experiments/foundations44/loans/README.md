# Loans: make control-flow edges matter, not spelling

**Decision:** target local, edge-sensitive loans, not textual last use, a mandatory
entry API, or inference from callees’ bodies. Keep exclusive access and explicit
result/capture contracts. This is a design gate, not an implementation.

From repo root (Linux x86_64, source `2d7da2a1`):

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/loans/run.py
```

Python 3 stdlib; needs local Rust 1.98.0 (`88d9e12ae`, rustup `1.98.0` or matching
`stable`). Optional nightly-2026-10-29 in `research/experiments/rust_next20/.work/rustup`;
absence prints SKIP, not evidence about Polonius. Direct binaries, no downloads.
Grail check / Rust metadata only, plus LLVM emission for the valid alias control.

## Observations

Sample: 17 cases × 4 configurations. `susp` = suspended/expired, `edge` = backedge
storage rejection, `both` = E0505 + E0506. `!` marks seven intended violations;
all rejected everywhere. Nightly `92ffebece` holds `-Znext-solver=no` fixed:

| Valid shape | Grail 0.6 | stable and nightly `-Zpolonius=no` | nightly `next` |
|---|---|---|---|
| Return child v first / parent x first | ok / susp | E0505 / E0499 | ok / ok |
| Borrow before branch, use v on one side, x on other and after | susp | ok | ok |
| BTreeMap get-or-insert: match / early if-let / retry loop | susp / ok / ok | E0499 each | ok each |
| Loop: read prior capture, write x, store &x: replace record / field only | edge / edge | ok / E0506 | ok / E0506 |

Sinking the borrow into its arm passes everywhere. Reusing v **after** the join
instead is invalid. Map `match` fails on `None` in Grail; inserting on `Some`
before returning v fails on the hit. In the loop, moving the write before the
read conflicts only from iteration two. Grail's blanket barrier doesn't show it
found that conflict; even Polonius doesn't erase the field/record distinction.
See [prior Rust controls](../../rust_next20/) and [capture joins](../../joins43/).

## Proposed fast path and vetoes

Use stable local place/loan IDs and a single live-set scan for straight-line
non-escaping borrows. At forks compute backward holder liveness per successor
(including drops/defer); forward-propagate possible loans only through live
carriers, including result payloads on applicable variant edges. Union at joins;
freeze ancestors while any descendant survives. Iterate cyclic regions in fixed
block order with finite site bitsets, entry/zero trips and `continue` backedges;
route breaks to exits, not returns. Strong-kill only proven whole overwrites,
never saved copies or opaque writeback. Reject unresolved cases on budget exhaustion.

Before widening: `compiler/native.grl:signature_fact` feeds `compiler/llvm.grl`
parameter masks. The probe requires `audit(ptr noalias, ptr)` and rejects passing
one object twice. Preserve call-wide exclusivity. `pv_lent` kills owner facts;
`pv_loop_facts` feeds descriptor hoisting. Check all possible mutation roots,
including captured calls; don't revive length/range proofs when loans end.
Require differential optimized bounds/growth and drop tests before shipping.

A changed cell or LLVM signature falsifies this snapshot. Veto the design if it
accepts any `!`, depends on arm ordering, or needs private callee bodies for these
positives. No runtime, speed, general soundness or full optimizer audit implied.
