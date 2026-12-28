# Working on Grail as an agent

A skill-shaped guide for coding agents (and the humans reviewing them) changing
Grail code. The language is defined by the [Language Reference](reference.md);
compatibility by the [Stability & Compatibility Policy](stability.md); what the
compiler does and does not guarantee by the [Threat Model](threat-model.md).
Read those first; this page is the working loop.

## Build and test

- Build the compiler: `bun tools/native.mjs build` (prints the binary path).
  During a bootstrap transition, point `GRAIL_COMPILER` at the newest built
  binary first — the checked-in seed lags the tree by design.
- Corpus: `GRAIL_COMPILER=<bin> bun tools/test-native.mjs --jobs 3`
  (one case: append its name). CLI checks: `bun tools/test-cli.mjs`.
  Book examples: `bun tools/book.mjs check`. Grammar: `bun tools/grammar-test.mjs`.
- Never claim a fix from a targeted run alone when the change touches shared
  frontend code: run the full corpus.

## The check loop

1. Most diagnostics carry a stable code (see [docs/diagnostics.md](diagnostics.md)).
   `grail explain E6200` prints what a code means and how to fix it. Use
   `grail check --json` for structured output, and read any code's explanation
   before editing — most codes name the repair.
2. Refinement failures under `$strict` / `--strict-refinements` print a
   **goal packet**: the goal, the facts in scope, the function's contract,
   and the next step. Work from it literally:
   - Copy names from the facts in scope; never guess a name or a lemma.
   - Prove the goal from known facts (assert a known fact, or strengthen a
     `requires`). If it cannot hold, the contract is wrong — say so in
     review; do not edit the predicate away to get a pass.
   - Never weaken a contract (`requires`/`ensures`/field predicate) to make
     a build green. A weakened predicate is a silent behavior change.
3. Expect several rounds. A wrong guess costs one compile; a design guess
   costs a review cycle. Prefer the smallest change the diagnostic names.

## Before writing a generic or resource-owning call

- **Audit root effects worst-first before annotating.** To audit an event-loop or
  frame-loop root before (or while) applying `$no_block`, `$no_alloc`, `$no_panic`,
  `$no_suspend`, or `$no_host`, run
  `grail check --report effects:block:module::Type::method [--json]` (substituting
  `alloc`, `panic`, `suspend`, or `host`). The report ranks immediate call-graph
  branches and distinct offending leaves worst-first by severity tier (`wait` >
  `sync` > `io` > `ffi` > `fs` > `indirect`/`undeclared`) and call-site count, with
  shortest call paths and source `file:line` sites.
- **Ask what is promised, then what was proved.** For `api::relay<T>`, run
  `grail check --json --report effects:api::relay` in the client project. A
  `template` row is a contract, not a measurement. Inspect `declared` and
  `callables`; take an exact selector from `instances` and quote it in the
  shell, e.g. `grail check --report 'effects:api::relay<u64>'`. That result
  says nothing about another type's destructor. A library with no caller
  can report the contract with `--no-entry`, not invent a specialization.
- **Account for both callback exits.** `$no_block FnOnce<drop($no_alloc)>`
  forbids blocking during the call and allocating on uncalled discard.
  Moving a capture into the result can shift cleanup to the caller. Passing
  a constant that usually makes a callback run does not relax its type.
- **Keep iteration concrete.** Import `iter` directly. Chain adapters without
  `.erased()` unless an API needs the uniform `iter::Iter<T>` type. Erasure
  may allocate and does not end a borrow. A collection only releases a loan
  if its elements no longer carry it.
- **Decide who owns each failure.** Put `errdefer` safety nets in a work
  block. End that scope before checking fallible closes in reverse order.
  Decide which fault wins and who consumes a pending linear success if close
  fails. [Two handles and a ticket](../examples/resource_outcomes.grl) shows
  both first-fault and all-outcome policies. W0003 is different: a worker
  trap skips even deferred cleanup. Check the named operation while the
  owner is live, or borrow from a parent that survives the worker.

## Surface rules since Round 2

- `@` is compile time only (`@if`, `@for`, `@assert`, `@expr`, `@embed`,
  `<@N: u64>`, `x.@f`). `$` is attributes and effects (`$derive(...)`,
  `$no_alloc`, `$strict`). `Box<T>` boxes values; `^` is XOR. `?` is absence/failure.
- Deleted spellings stay deleted: the `comptime` keyword, `<const N>`,
  `f.get(x)`, the `keep` prefix, `format()` (use f-strings), `utf8::valid_view`,
  `strings::decode`, module `$strict;`. Diagnostics for them name the
  replacement — follow it, do not resurrect the spelling.
- Capture lists keep brackets: `[copy n, move buf] |x| ...`.

## Migrations

- Codemods are token/parser-based (`grail fmt` migration modes), never text
  substitution: `sed` cannot see strings, comments, or scopes.
- Migrate generators and templates first, then generated output, then tree.
- Dual acceptance is a transition state with a pre-committed removal; new
  code writes only the canonical spelling.

## Caches and trust

- Caches are untrusted input. Refinement/proof cache keys include prover and
  validator versions (`compiler/fncache.grl`); a stale cache must never turn
  a false goal into a pass. `--recheck` with a fresh cache is the audit path.
- `.proved` entries mean a specific prover+validator pair proved them —
  nothing more (see Threat Model).
- Bootstrap reseeds are verified by byte-identical rebuilds
  (`tools/test-repro.py`); never hand-edit a seed.

## Commits

- Commit per coherent, verified step; only your own files/hunks.
- Update the changelog in the same commit as any user-visible change.
- Delete dead code found on the way (retired aliases, stubs, unread fields)
  with its tests and docs in the same change.
