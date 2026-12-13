# Postfix error propagation

> **Historical record.** Postfix `!` and `unwrap()` have been removed: `expect(reason)` gives the value or fails the task, and `?`, `??` and `expect` select by tag on `T?`, `E!T`, `!T` and task outcomes only. See [Enums and errors](../../book/chapters/enums-and-errors.md).

`value := parse(input)?;` consumes a Result/Option-shaped enum. On Ok/Some, execution continues
with its payload. On Err/None, the enclosing function returns its matching failure alternative,
dropping remaining owners by the usual reverse-binding / recursive-field rules. `!` still aborts
instead. Both operators have higher precedence than arithmetic and may chain.

Postfix `?` accepts `T?` (optional) and
result unions such as `F!S`, including unions with several success or failure types. Plain
unions and user-defined enums have no failure contract; handle them with `match` or change the API
to return an explicit result. The enclosing result must accept the failure unchanged: its success
payload may differ, but the error type and mode must match. There is no implicit `From` conversion.
Captured error origins must satisfy the enclosing written lifetime contract. See
[generic results](generic-results.md) for enum specialisation and interface details.

The parser emits existing checked Match/Variant/Return operations directly, not an unlowered
operator stub or special exception runtime. It allocates the success binding and failure return
registers, then the ordinary liveness/ownership pass supplies cleanup. Consequently each generated
return is independently producer-checked, and a continuing success arm alone determines the state
following `?`. No new interface schema or native ABI is needed.

This composes with nested expressions, call argument evaluation, constructors, loop bounds and
repeated while conditions. Earlier arguments/fields are evaluated and moved first; if a later
expression propagates, those pending owned temporaries are destroyed exactly once. Failure while
evaluating a loop condition also destroys enclosing function owners. A failed operation does not
roll back prior writes or other side effects.

## Retained validation

The source-hidden number → annotation → client pipeline returns an owned error string through
separate nominal result types and preserves borrowed input spans on success. clang/TinyCC compose
in both directions. An independent allocator wrapper checks complete release traces for ordinary
success/failure, an earlier pending call argument, repeated while-condition failure, Option None,
and mutation before propagation. Wrapper trace access is test-only and retains its first 4096
release IDs; actual live-allocation and total-release counters still cover the whole run.

`research/experiments/propagate33/check.py` also executes Rust controls. The pending-argument case
independently confirms release order **3, 2, 4, 1** (pending argument, enclosing local, propagated
error, outer source). Rust and Grail both preserve the preceding mutation (9), and reject mismatched
error payloads/lifetimes. Negative controls compile only and are never executed.

Costs retain the expanded source/checked C sizes and host release-seed timings. The measured scalar
state-cloning overhead is now addressed in [checker state](checker-state.md); live-resource graphs
can still be expensive and no general complexity bound is claimed. This is not full generic error
handling, a complete stdlib/compiler port or self-hosting evidence.
