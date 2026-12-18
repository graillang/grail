# Can a reader predict the result before running Grail?

This exercise tests two decisions: what a consuming callback releases on
**each exit**, and which owners survive until a failed worker stops. It uses
small examples from the native conformance suite rather than a second set of
language rules. It measures no one's performance until someone takes it.

## Try it

From the repository root, run `python3 research/experiments/audit49/predict.py quiz`.
For each snippet, predict **pass** (clean check), **warn** (accepted) or
**reject** (error) under ordinary `grail check`, without `--deny-warnings`.
Write down the deciding expression, owner or exit before answering. The key
appears after your last prediction. The quiz neither runs the snippets nor
stores answers. For a group, distribute `sheet` and keep `key` separate.

Before interpreting results, verify the key with a compiler built from this
checkout. Use an absolute path for the binary:

```sh
GRAIL_COMPILER=/path/to/grail python3 research/experiments/audit49/predict.py check
```

`check` uses the same snippets as the quiz and compares both exit status and
all warning/error codes. A changed diagnostic, unexpected warning or compiler
failure is a mismatch, not a correct prediction. Panic message strings are
normalized so they don't hint at an expected answer.

## What to record

Count first-try outcomes separately from correct explanations. Note which
exit, destructor, remaining field or recovery boundary a reader missed. Keep
first exposure separate from a repeat after reading the diagnostics. An
unexpected warning can mean either a confusing rule or an imprecise compiler;
minimize that example and compare it with a neighboring accepted case before
proposing new syntax. Don't use retakes of these cards as evidence of transfer.

## Check the underlying behavior

* [Consuming callbacks](../audit47/README.md): a reusable borrow is different
  from handing an owner to a one-shot callee. Inspect the destructor on early
  return as well as success. A promise about disposal without calling is
  independent of either invocation path.
* [Effect boundaries](../audit48/README.md): use `grail check --report effects`
  to inspect inferred dependencies before changing a package contract.
* [Task cleanup](../../../examples/task_cleanup.grl): handle recoverable errors
  with results. A contained panic is not unwinding. A worker that can abandon
  a linear resource must release or transfer it **before** the trap, not rely
  on a deferred close. See [close before trap](../../../tests/linear/close_before_trap.grl)
  and [fallible close](../../../tests/linear/fallible_close.grl).

At `15c667a19`, all 12 ordinary compiler checks matched on Linux x86-64.
No independent human predictions have been collected. The warning for a
possible trap is conservative; absence of a warning is not proof for erased
worker targets, indirect calls or foreign code. These examples are not a
runtime cleanup guarantee or a score for the language.
