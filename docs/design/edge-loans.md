# Edge-sensitive loans and the optimizer facts that depend on them

Status: **audit done, analysis in progress** (2026-12-13). The design is the
[loans study](../../research/experiments/foundations44/loans/README.md): a loan's liveness follows
control-flow edges, not the textual last use of its holder. Before the checker accepts more
programs, this note records which optimizer facts rely on today's rejections and the tests that
must keep holding as it widens.

## The facts and what keeps them sound

| Fact | Where | What it assumes | Why edge-sensitive loans keep it |
|---|---|---|---|
| `ptr noalias` on `&mut T` parameters | `signature_fact` (native.grl) → `llvm::fact_signature` | No argument of a call aliases an exclusive argument, for the whole call | All argument loans are live together at the call edge, so a conflict there is a conflict at one point whatever happens on other paths. `loans-control-call-alias` and `-call-alias-on-branch` stay rejected. |
| Owner facts killed on a mutable loan | `pv_lent` from `lend`, `relend_place`, `relend` | A fact about a local survives only until a mutable loan of it is taken; any write through a holder later reborrows through that loan and kills again | Kills happen where the loan is taken, before any branch, so moving a borrow ahead of a branch only adds kills. A fact about the owner on a path where the holder is dead can only be followed by a write through the holder if the holder is live there, which makes the owner access a conflict. |
| Loop-stable descriptors | `pv_loop_facts` → `llvm::fact_loop_stable` | A sequence indexed in the loop has no kill (write, mutable loan, call that could reach it) anywhere in the body | A loan taken before the loop and used inside it is live on every iteration, including through the backedge, so an owner access on another branch is still a conflict (`loans-control-outer-loan-in-loop`). Writes through such a holder reborrow and are logged as kills. |
| Range and length facts | prover (`pv_*`), LLVM `--range-facts` lifter | Facts are not revived when a loan ends | Ending a loan never restores a fact; only a fresh statement establishes one. The analysis changes which programs are accepted, not where facts are killed. |

Implicit destruction counts as a use: a holder whose drop glue can read its loans keeps them live
to its drop (S07, `expire_locals` and `drop_reads_loans`). Only a proven whole overwrite of a holder
kills the loan it held; a field update does not (`loans-control-loop-field-only-update`).

## Tests

`bun tools/loan-facts-test.mjs` (`just test-loan-facts`, CI job `loan-facts`) compiles every
program in `tests/loans` six ways: native `-O0`, native, native `--verify-facts`, LLVM, LLVM with
range facts (release), and release with `--verify-facts`. Each build must print the same expected
output. `--verify-facts` keeps every check a proof removed, so a wrong fact traps instead of passing
silently. The programs cover branch-dependent growth, a rejoin followed by indexing, returning the
parent on one path, map get-or-insert, loop holder replacement, indexing beside a grown vector,
drop order across branches, exclusive/shared parameter pairs and writes through a `mut` literal.

Each edge-sensitive shape the analysis will accept is in `tests/loans` beside its currently
accepted (sunk or reordered) twin, marked `pending` in `tests/loans/cases.json` with the diagnostic
it gets today. The harness fails if a pending case is accepted before the marker is removed. Then it
must pass all six builds. The study's seven invalid controls, the field-only loop update and the
two optimizer guards above are `loans-control-*` cases in `tests/native-cases.json`.
