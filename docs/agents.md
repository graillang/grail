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
  Book examples: `bun tools/test-book.mjs`. Grammar: `bun tools/grammar-test.mjs`.
- Never claim a fix from a targeted run alone when the change touches shared
  frontend code: run the full corpus.

## The check loop

1. Every diagnostic carries a stable code. `grail explain E6200` prints what
   it means and how to fix it; `--diagnostics-json` gives the same for tools.
   Read the code's explanation before editing — most codes name the repair.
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

## Surface rules since Round 2

- `@` is compile time only (`@if`, `@for`, `@assert`, `@expr`, `@embed`,
  `<@N: u64>`, `x.@f`). `$` is attributes and effects (`$derive(...)`,
  `$no_alloc`, `$strict`). `^` is box and XOR. `?` is absence/failure.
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
