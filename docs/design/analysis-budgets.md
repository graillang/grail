# Analysis work budgets

Status: **implemented** (2026-12-13). Foundations plan: "A fixed, deterministic analysis budget;
over-budget code is rejected".

## The rule

Every analysis whose work can grow faster than the code it reads counts its work in steps against
a fixed budget for the function it is checking. Steps are units of the analysis's own work (a
token walked, a fact compared, an interval copied, a type node visited, an interpreter operation),
never time. Nothing a machine, a cache or a worker count can change affects them, so a function is
accepted or refused the same way everywhere: cold or warm, in one process or across body workers,
whole-program or per module.

A function that needs more than a budget is refused with one diagnostic family:

```
error[E6210]: work budget exceeded: loan liveness of `work` needs more than 16777216 steps
 --> big.grl:1:1
  = help: the budget is fixed per function and the same on every machine; move the code between a
          borrow and its last use, or a long branch, into a function of its own
```

The message names the analysis, the function (or the instance, constant or program) and the
budget; the help line says how to split the work. The caret is at the function's declaration.

| Analysis | Charged to | Steps | Budget |
|---|---|---|---|
| loan liveness (edge-sensitive loans, `lv_*`) | the body | tokens walked, blocks reconsidered, table entries built, loop backedge comparisons | 2^24 |
| match exhaustiveness | the body | intervals copied and compared, literals checked for duplicates, pattern-space rows, variant tables | 2^24 |
| range proof (`pv_*`) | the body | facts compared, the difference-bound closure (cubic in its terms), facts settled per statement | 2^24 |
| effect analysis | the body | call edges the body records (the solve over them is linear: each fact is set once) | 2^18 |
| generic instantiation | the body that asks | the tree size of each instance's type arguments, measured with a memo | 2^16 |
| generic instantiation | the program | instances | 65,536 |
| compile-time evaluation | each evaluation root (a constant, a `comptime f()`) | interpreter operations, memoized calls replayed at their recorded cost | 2^22 |
| check-removal validation | the body | the body's tokens per claim validated | 2^24 |

The check-removal validator only decides whether an optimisation is kept. When its budget is spent
it is not consulted again for that body: the check stays, which is always correct, and the program
is accepted. Every other analysis decides acceptance, so it refuses rather than guess: an
unresolved liveness query is no longer kept live, and coverage is never assumed on exhaustion.

## What changed to make it hold

- Liveness counted a budget per query (20,000 tokens) and kept an unresolved loan live. The budget
  is now per body, and every query is charged. Two costs that were invisible are gone: the walk's
  visited set was a list scanned at every step (cubic in a run of branches); it is a table stamped
  per query. And a walk's first straight stretch is remembered per holder (`LvMemo`): a later query
  from inside it has the same answer, so straight-line code costs one walk per holder instead of one
  per statement.
- Compile-time evaluation had one 4M-step pool per compiler process, shared by every constant it
  evaluated. Whether a constant fit depended on what else the process had evaluated first, which a
  modular or warm build changes. Each evaluation root now has the budget to itself, and a constant
  first read inside another evaluation is still its own root.
- Generic instantiation walked type arguments as trees without memoization (`canonical_type`,
  `type_key_mode`): `f<(T, T)>` calling itself one level down took exponential time (17 s at depth
  21). The tree size is now measured with a memo before the walk, and charged.
- Body records replayed from the cache skip analysis only for bodies that were accepted; a refused
  body writes no record, so a warm build refuses it again in the same words.

## Tests

`bun tools/budget-test.mjs` (`just test-budgets`, CI job `budgets`) generates one deliberately huge
function per refusing analysis and checks the E6210 refusal names the analysis and the function,
identically with `--no-cache`, twice through one cache, and with one and four jobs. It then checks
the compiler's own sources, the largest functions there are, under `GRAIL_ANALYSIS_STEPS`: every
body must stay within an eighth of every budget. `GRAIL_ANALYSIS_STEPS=<dir>` makes each compiler
process write the largest spend of each analysis and the body that spent it.
