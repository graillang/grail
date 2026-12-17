# Decision record: what work crosses a callback boundary?

Research at `1538d1266`. See the [audit index](README.md) for commands and priorities.

## Can a generic call preserve a result the caller must handle?

**Two checks, in order:** Can the implementation transport this representation? On every
normal exit where a value exists, does someone consume it or pass the obligation along?
A function that returns its argument should not demand permission to drop it. A call that
never constructs a fallback has no fallback to drop. Traps are a separate recovery question.

| Same caller, `2` → `parse(2): Fault!u64` | Scalar | Typed | Interpretation |
|---|---|---|---|
| `Mutex.lock`, `task::shield`, scoped spawn + join | 2 | 2 | Positive controls; keep these working through effect changes. |
| `Option.map_or_else` | 2 | 2 | Only a selected callback runs. |
| `Option.map_or` | 2 | E6201 | On `Some`, an already constructed fallback would be lost. Keep refusal. |
| `pool::spawn(...).join()` | 2 | E6201 | The same handle can instead be [dropped](../../../lib/pool.grl#L319-L327); that joins and discards. Keep refusal unless the handle contract changes. |
| `core::identity` | 2 | E6201 | Forwards; compare `forward.linear` and `forward.discard`. |
| `vecs.fold` seeded with 2 over `[1]` | 3 | E6201 | Transfers accumulator each step or returns the initial value. No claim about the element type. |
| `pool::with_class` | 2 | E6201 | Joined, but **not** just a type bound. See below. |

**Counterexperiment, not a patch.** In a disposable copy of `lib/`, change only
[`identity<T>`](../../../lib/core.grl#L102) to `identity<T: linear>` and
[`fold<A,`](../../../lib/vecs.grl#L54) to `fold<A: linear,`. Point `GRAIL_HOME` at the
copy's parent, with `compiler/` and `runtime/` available there. Generate the individual
sources with `run.py --show NAME`; save each as `example.grl`. Use `grail run example.grl`
and `grail run --release example.grl` there, **not** the snapshot runner, which selects
this checkout's library. Observed in both profiles:

- `forward.identity.result` → 2; `fold.result` → 3. Substitute `parse(0)` for `parse(2)`:
  both → 0. Empty `u64[]` with the good seed → 2. Remove the final `println` of `r`,
  or make the `fold` call a bare statement: E6200. Scalar controls still pass.
- `forward.eager.result`, `forward.job.result` and `forward.class.result` still E6201.
  The lazy version still works. No compiler, syntax or global generic-default change needed.
- Independent review found another candidate: [lazy `ok_or_else`](../../../lib/core.grl#L60)
  can forward a must-handle error when widened. Check `Some`, `None` and nested handling
  before expanding this edit; its eager neighbor is not equivalent. Use the rule, not a whitelist.

### Stop before widening `with_class`

The original proposal grouped this with identity. A reviewer challenged that assumption.
This is a **separate manual observation** on the unmodified compiler and library, not an
expected failure encoded as a passing check in `run.py`:

```grail
use pool;
fn main() {
    p := pool::with_class(pool::Class::Normal, || (2, 3));
    println(p.0);
}
```

Both dev and release build on Linux x86-64. Running the binary terminated with SIGSEGV
(shell 139) in two independent checks of the default build and also in release.
`p := (2, 3)` directly and the class returning just `2` both printed `2` in both profiles.
The reviewer also saw typed success and failure check but not run correctly after widening
only `with_class`. The [runtime bridge](../../../compiler/runtime.grl#L9289-L9303) returns
one word and the [compiler](../../../compiler/native.grl#L59256-L59264) treats the return
as the result; [join](../../../lib/pool.grl#L271-L282) already discusses a similar issue.
That is a lead, not proof of the precise cause. Require correct values and exactly-once
disposal for scalar, pair, large and owning results on ordinary and scheduled paths, or
a clear type restriction until supported. Check failures separately.

## Does a lock callback cover all work under the lock?

**No.** The [book](../../../book/chapters/concurrency.md#L124-L136) says no sleeping.
`capture.residual` sleeps while a try-lock of the same mutex still fails. `capture.local`
moves the same capture into a body local and is rejected. [`FnOnce` releases what is
left](../../../compiler/native.grl#L55462-L55471) after the body but before
[`mutex_unlock`](../../../lib/sync.grl#L108-L118). The type system already distinguishes
[call and cleanup](../../../book/chapters/refinements.md#L292-L312); the API checks the former.

| Alternative | What it fixes | What argues against it |
|---|---|---|
| Require `no_block, drop(no_block)` at entry | E6122 for sleeping capture; borrowed version accepted. | Also E6122 for `capture.transfer_strict`. `capture.transfer` returns the owner and drops it after printing 3. Erased wrappers with only a call bound lose compatibility. |
| Include **remaining** capture destruction in a consuming invocation | Matches the whole critical section, permits an owner returned to the caller or transferred into storage. | Must handle partial and conditional moves, generic/erased summaries, cleanup on early return and the uncalled path. No working implementation measured yet. |
| Move all destruction past unlock | Avoids this particular sleep under lock. | Changes observable ordering, including when a second operation can observe state. Reject as a silent optimization. |

**Preferred experiment:** compare the first two rules; prefer the second if viable. Test the
11 `FnOnce<no_block>` sites in `lib/sync.grl`, the ordinary `Fn` readers, `try_lock` miss,
condition cancellation, poison/recovery and a moved result on both branches. No permission
to block while held; do not require guarantees on work done outside. Keep `Limit!u64`
forwarding. If the precise rule needs a new global analysis, measure the conservative rule's
real migration cost before choosing. A fixed-string search for `.lock([move ` at the
[workflow pins](workflows.md) found 119 matching lines in Abundance `src`, two in Agent
`borg/src`, none in Mothership `src`. These are neither a complete census nor counts of breaks.

**Different question:** `lock.yield` passes, `lock.wait` fails E6150, `lock.suspend` rejects
an explicit `@no_suspend` violation. This matches [two distinct effects](../../../book/chapters/concurrency.md#L269-L275)
but not the stronger [plan](../../../docs/design/foundations-plan.md#L182). Decide whether
locks also prohibit migration; don't globally equate blocking and suspension. No deadlock
was demonstrated by the yield case.
