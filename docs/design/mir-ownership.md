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
   graph. At joins only registers defined on **all** paths can be used
   directly. For a PHI, read each argument on its own predecessor
   edge and take the union of possible origins.
3. Checks every direct call against the callee signature and includes every
   argument allowed by its declared output lifetime, even if the body
   currently returns only one. Checks the callee body too.
4. Requires every possible origin on every return to have the declared
   result lifetime. A wrong origin reports the function, block, returned
   register and offending input. Missing PHI arms, unreachable blocks and
   unsupported operations are errors, not evidence of success.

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
seven return edges, two calls and four PHIs per backend. Swapping the call
arguments also fails. Unit controls: 49 assertions. Both linked t16 cases
check the same inventory before execution.

## Loop backedges

`select` starts with a borrow of `x`. The loop may execute once and
assign to `chosen`. A return of `chosen` must be checked against **both**
the original value and the value from that assignment. `26005ba5a`
rejected even the legal loop as cyclic.

The reader now checks availability separately: on each use, including a
PHI's predecessor edge, the definition must be earlier in the block or
lie on every path from entry. Then propagate possible roots from the
parameters through PHIs and allowed call arguments. Each register gains
each input at most once. Only check the returns after propagation stops.
This deliberately ignores whether the path condition can be true.

The audit changes `chosen = x` to `chosen = y`. Both compilers reject
that source with E0010 when the two parameters have distinct lifetimes.
Giving `y` the same lifetime as `x` allows the change. The reader accepts
that real lowering with the shared lifetime, but rejects it against the
original contract. The wrong input reaches the exit only via a backedge.

## Copy and take at calls and joins

A declaration `distinct Ticket = u64;` moves its value. Adding `$copy`
allows reuse. The two versions of `fn call(v: Ticket) -> Ticket { return
pass(v); }` lower identically. Change the body to `_ := pass(v); return
v;` and only the copy version compiles. The original source checker
reports E0006 on the other one.

[The transfer check](../../tools/audit-mir-transfers.mjs) reads the
explicit declaration and the complete function signatures alongside the
final MIR. It accepts a closed module with one such distinct type, Boolean
flags, direct calls and an empty `main`. The same ABI word can hold a flag
or a Ticket. They are **not** interchangeable. Both kinds must match the
corresponding parameter or result. No calls without a contract.

For a non-copy Ticket, track the set of registers that may have moved.
Union predecessor sets. A call consumes each Ticket argument and creates a
fresh result. A return consumes its operand. For a PHI, consume the input
on just its own predecessor edge. Read all those inputs before defining
any PHI results. Revisit a block whenever its incoming set grows, including
on backedges. Reuse fails even if the move occurred on only one path.
Unused values are allowed here: this type is affine, not linear.

```sh
bun test tools/audit-mir-origins.test.mjs tools/audit-mir-transfers.test.mjs
bun tools/audit-mir-ownership.mjs "$G" --test
```

The [transfer fixture](../../tests/mir/ticket-transfers.grl) adds five
returns, four calls and four PHIs on each linked MIR path. The standalone
audit also runs the real copy-only lowering against the take contract
and changes the loop PHI to select the consumed input rather than its
replacement. Both fail under take and pass under copy. The two readers
share [CFG, dominance and inventory checks](../../tools/audit-mir-ssa.mjs).
The unit tests cover both contracts, missing definitions, same-word type
confusion, duplicate transfers, joins and backedges (109 assertions).

## Linear records and return paths

For `struct Ticket { id: u64 }` an unused input can be discarded. For
`$linear struct Ticket { id: u64 }` it must be consumed. Returning a
fresh `Ticket { id: 9 }` instead of the input is legal only for the
first contract. The source checker reports E6202 for the second.

[The record check](../../tools/audit-mir-linear.mjs) verifies this
particular whole-record representation, not arbitrary memory. It tracks
an input place, eight-byte aggregate slots and loaded return values. An
address cast is not a move. A full record copy consumes the old place and
fills the destination. A load for return moves the obligation into the
register until `ret` consumes it. A literal store creates a fresh value.
Missing, overlapping or partial copies, reuse after a move, overwrite of
a live slot and unrecognized instructions are rejected. Only the linear
contract additionally requires no outstanding value on **every** exit.

For this small acyclic subset the reader visits both arms of each branch,
even for a constant condition. It selects a PHI address on the actual
incoming edge, before defining any new PHI. Cycles or more than 2,048
block visits per function are refused, not silently skipped. This is not
a general alias or destructor analysis.

`bun test tools/audit-mir-linear.test.mjs`: 39 assertions. On both
MIR paths the [linked fixture](../../tests/mir/linear-obligations.grl)
checks eight exit paths and six copy executions, including a join with
different source slots. The standalone audit checks both the real affine
lowering against the linear contract and a mutation that uses the old
address on just one arm of the join. Neither is accepted.

## Reborrow reads

With `v: &mut u64`, `x := &v; _ := v.* + x.*;` reads the parent through
one operand and the shared child through the other. Replace `&v` by
`&mut v` and the parent is suspended through the last statement that
uses `x`. The source checker rejects the parent read. A parent read in
the **next** statement can be legal.

[The reborrow audit](../../tools/audit-mir-reborrows.mjs) independently
replays those source reads in straight-line, single-child functions.
For the surviving additions it checks the actual cast, load, operand
order, checked operation and return address. It reports separately:

* `erased`: a discarded read without an addition can disappear entirely.
  The two original child modes have identical MIR for `_ := x.*;`.
* `merged`: a load through an exclusive child can use the same address
  register as its parent. The source distinguishes them; the MIR does not.

`bun test tools/audit-mir-reborrows.test.mjs`: 25 assertions. The
[linked fixture](../../tests/mir/reborrow-reads.grl) on each MIR path has
six loads and three additions. Two other reads are erased and two of the
six loads have merged origins. Replacing the surviving shared child cast
by its parent fails the standalone audit. **Neither missing evidence nor
an accepted source trace certifies a loan in the optimized program.**

## Caller cleanup on both branches

[The branch fixture](../../tests/loans/drop_branches.grl) makes `a`,
updates it on two paths (one via an exclusive loan), then makes `c`.
Both paths must drop `c` before `a`. The two linked t16 cells check the
actual output as well as the MIR:

```text
made 11
drop 11
drop 10
made 21
drop 21
drop 20
```

[The caller check](../../tests/mir/drop-order.mjs) follows the two
16-byte moves from temporaries into distinct record slots. It checks
the live-byte initialization (offset 8, value 1, size 1) and the two
calls to the same in-place wrapper, in reverse order, on each path.
This fixture-specific control does not validate arbitrary stores,
prove a destructor body, or substitute for a lifetime checker.

`bun tools/audit-mir-ownership.mjs "$GRAIL_COMPILER" --test` rejects
seven mutations per MIR backend: missing call, duplicate call, reversed
order, partial move, wrong live offset, unset live byte and a return on
only one arm before cleanup. The development and release compilers at
`489cb62ea` gave the same results. The unflagged audit still refuses:
`.P` is an extern in this MIR module. The `.D` and `.P` wrappers drive
`.S` and `.Q` steps which can return a continuation and an argument.
Following only the caller's void wrapper calls cannot verify this loop.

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
