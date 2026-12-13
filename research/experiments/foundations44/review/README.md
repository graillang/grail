# Change review from compiler interfaces

**Decision:** generate architectural change records from checked compiler artifacts, never from an
agent's description. Interfaces are sufficient to separate contract changes from implementation-only
changes. They cannot detect a wrong answer, so every record also needs behavioral evidence.

```sh
GRAIL=$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler \
GRAIL_HOME=$PWD GRAIL_JOBS=2 python3 research/experiments/foundations44/review/run.py
```

The script builds six versions of one public function, writes `grail check --interface`, dumps
`step.iface` and diffs every row except source hashes, paths and digests. Any row it can't classify
fails the run.

| Change | Interface delta | Correct for review? |
|---|---|---|
| Loop replaced by closed form, same claims | none | yes: implementation only |
| `@deterministic @no_alloc @no_block` removed | claims | yes: contract weakened |
| Clock read added | authority, claims, inferred | yes |
| Parameter added | signature | yes |
| Wrapping `+` replaced by checked `+` (no claims) | inferred (`fail-via`) | yes: new failure path |
| Wrong constant, same claims | **none** | **no**: behavior changed silently |

The `inferred` facts row is present even for unannotated functions, so newly introduced allocation,
failure, blocking or host input shows up without anyone having claimed it.

## What this establishes for review

A change record can classify, mechanically:

- public signature changes;
- weakened or added claims;
- newly inferred allocation, failure, blocking and nondeterminism;
- new host or unsafe authority.

It cannot establish that results are unchanged. That evidence must come from tests, captured-input
replay, or proofs, and the record must say which.

Falsified if a contract-relevant change produces no interface delta, or an implementation-only
change produces one, on a broader corpus (generics, interface templates, drop behavior, effects of
callbacks).

## Limits

One module and one function. Generic templates, dynamic interfaces, records, drops, and
cross-module inlining are untested. Interface row formats are 0.6.0 internals, not a stable API.
