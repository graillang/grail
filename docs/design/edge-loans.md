# Edge-sensitive loans and the optimizer facts that depend on them

Status: **implemented** (2026-12-13): branches, rejoin, `match` get-or-insert, loop holder replacement and reference walks. The design is the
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

## The analysis

`expire_locals` asks `lv_live` whether any control-flow path from the current statement or block
start can still use a holder, before its scope ends or a statement-level `holder = value` replaces
it. A per-body table of what each `{` opens drives the walk: the other arms of an `if` chain or a
`match` are not successors of the taken arm; a statement `return`, `break` or `continue` ends a
path (a `return` inside an expression such as `x ?? return e` does not); loop bodies flow back to
their head and out. Closures, `defer` bodies and literals are scanned only for uses. The walks are
charged to the body's liveness budget ([analysis budgets](analysis-budgets.md)); a body that
outruns it is refused with E6210. A walk's first straight stretch is remembered per holder, so the
query repeated at every statement of straight-line code does not walk again.

At a block's start only this path analysis ends loans, and so does an arm's hidden scrutinee when
its pattern binds nothing (`None => {`). Holders made by the compiler (`__iterator`) are left to the
textual rule. So are holders declared outside the loop being checked: the loop body is checked
once, and its backedge state must match its entry. A scope with a `defer` keeps its holders live.

Ending a loan early can only reject more programs later. Every use of a holder is still checked
against its loan, so a path the walk misses causes a rejection, not an unchecked access.

A loop body is checked once from its entry state, so the backedge state must not hold loans the
entry did not, unless the next iteration provably agrees with them (`lv_backedge_ok`):

- an entry loan that ended in the body is acceptable when each holder bonded to it, or the whole
  value containing it, holds a live loan now: the old bond belongs to an overwritten value;
- a loan made in the body is replayed over the loop's tokens (condition and body). Each access to
  its source local that conflicts with it, any use for an exclusive loan and a write, `&mut` or
  method call for a shared one, must find every holder dead (`lv_live`). A shared loan of a binding
  that is not `mut`, or of storage behind a shared reference, meets no write. A reborrow, a holder
  reached through a reference or a holder declared in the body keeps the refusal.

A missed `if let` or `let ... else` pattern binds nothing from its subject. On that path the
loans taken while evaluating the subject (a receiver such as `m` in `m.get(&k)`, an element
reference) end, and so does the subject itself when it is a temporary whose drop reads none of its
loans. The `else` may then write `m`. A subject that is an owned temporary holding no loans
(`v[i].free.pop()` is a `u64?`) ends those loans as soon as it is evaluated, in `if let`, `let ...
else` and `match` alike. A named subject keeps its loans, as any local does.

The refusal now says what happened: "a borrow made in the loop is still held when it repeats, and
the next iteration would conflict with it".

Accepted now: the child returned on one path and the parent on another, a reborrow used on one
branch while the owner is used on the other and after the join, `match` get-or-insert, a loop that
reads the previous capture before writing the captured local and replacing the holder whole, and
walking a tree by rebinding a reference (`node = &v[node.next]`). Still rejected: all seven invalid
study shapes, the field-only loop update, and the three optimizer guards.

## Tests

`bun tools/loan-facts-test.mjs` (`just test-loan-facts`, CI job `loan-facts`) compiles every
program in `tests/loans` six ways: native `-O0`, native, native `--verify-facts`, LLVM, LLVM with
range facts (release), and release with `--verify-facts`. Each build must print the same expected
output. `--verify-facts` keeps every check a proof removed, so a wrong fact traps instead of passing
silently. The programs cover branch-dependent growth, a rejoin followed by indexing, returning the
parent on one path, map get-or-insert, loop holder replacement, indexing beside a grown vector,
drop order across branches, exclusive/shared parameter pairs and writes through a `mut` literal.

Each edge-sensitive shape is in `tests/loans` beside its sunk or reordered twin. A shape the
analysis does not accept yet can be marked `pending` in `tests/loans/cases.json`, together with the
diagnostic it gets today. The harness fails if a pending shape is accepted before the marker is
removed, and an accepted shape must pass all six builds. For `alias_noalias` the LLVM builds
must also keep `ptr noalias` on the exclusive parameter and plain `ptr` on the shared one. A generated case checks that a very long
else branch is decided, not given up on, and `tools/budget-test.mjs` checks the E6210 refusal. The study's seven invalid controls, the field-only loop update and the
two optimizer guards above are `loans-control-*` cases in `tests/native-cases.json`.
