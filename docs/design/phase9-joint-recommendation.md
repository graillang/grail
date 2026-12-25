# Phase 9: joint recommendation

**Status: recommendation. Nothing under "Needs the owner" is decided or done.** Two reviewers worked
independently (the implementing session, and `claude-opus-5-6` at `max`), then compared notes with test
results and the public discussion of effects in hand. They agree on everything below.

## Owner direction, 2026-12-25: rework before freezing

> "are you sure it's worth giving up rather than trying to rework it so it can be as useful as what we envisioned?"
>
> "there is no rush to launch 1.0 man id rather take the time to actually make a language that can really shine"

This supersedes rows 2 and 3 below: `ensures` stays, the prover is not frozen, and L290 stays open. The
work starts by classifying every check left in the three apps by the fact that would remove it; the
rework is chosen from that. The other rows are still undecided.

## Needs the owner

| # | Question | Recommendation |
|---|---|---|
| 1 | Remove `$strict`? (L293) | Yes. 75 of its 78 test programs behave the same under `--strict-refinements`, which stays. |
| 2 | Remove `ensures`? (L293) | Yes. Deleting all 40 library clauses changed no result in 12 kernels, 440 test programs or the DAW's `grail check`. This is a judgement about cost and clarity: apps do not use `requires` either, so "no app uses it" is not the reason. |
| 3 | The prover's 4-of-5 mark (L290) | Record it as missed twice, withdraw the claim, skip a third draw, and freeze the prover. It may later prove more, never less, except to fix a soundness bug. |
| 4 | `offset_of` on a struct without `$c` | Refuse it, as the reference already says. Check Abundance's 2,132 uses first. |
| 5 | Newcomer trials and `&mut` cursors walking down a tree | Asked separately by session `01a29afd`: lift the limit, or stop counting documented limits. No joint position. |

## Agreed without a language change

- **Deferred past 1.0:** sharing stack slots between scopes, the MIR ownership verifier, `mir-llvm`,
  small-string storage.
- **Kept as a limit:** no zero-length arrays. **Dropped:** `@for` across structs.
- **Server shutdown:** no new API. Polling stays the default; a nested `task_scope` stops at once.

## Safety bugs the review found, all fixed

| Bug | Fix |
|---|---|
| The validator accepted stale facts through `if` bounds, generic calls and typed rebindings | `98f2840ef` |
| Fixed-size array indexing skipped the validator and `--verify-facts` | `98f2840ef` |
| `--contracts=assume` let safe code read out of bounds | `98f2840ef` (flag removed) |
| Past 4,096 live tasks, new tasks ran on unguarded stacks and could overwrite each other | `6c7cc3810` |

## Before 1.0 can close

1. The owner answers questions 1 to 5, and the removals land.
2. One commit is pinned. Session `01a29afd` reviews it (L339) and attacks the four fixes above.
3. Gate 4 restarts from zero on it. The old total of 183,808 mixes compilers.
4. Two clean newcomer trials in a row, then the three-target gate and reseed.
