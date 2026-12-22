# Decision: Remove `keep` from Callable Types

**Status:** Decided (Phase 2)
**Work order:** `docs/design/design-completion.md`, Phase 2 (`keep` removal)

## Question

Once `S1` makes boxing explicit (`Box<Fn<..>(..) -> R>`) and thread/task spawns take `FnOnce`, does the `keep` marker inside `Fn<keep, ...>` / `FnMut<keep, ...>` still have a distinct job?

## Audit across the repository and all three apps

Every occurrence of `keep` across `lib/`, `compiler/`, `mothership`, `agent/borg`, and `abundance` fell into exactly two buckets:

1. **Erased stored closures** (`lib/pool.grl:321`, `lib/thread.grl:129,425`, `lib/iter.grl:238`, `abundance/src/job_scheduler.grl` 7 sites; 0 in `mothership`, 0 in `agent/borg`):
   - Every single one is a heap-stored closure whose type already states its lifetime or ownership (`Box<Fn<Owned, Send>(..)>`, `Box<FnOnce<s, Send>(..)>`).
   - With `S1`, callers explicitly box these via `Box::new(...)`, so retention is already visible at the call site and in the parameter type.
2. **Generic combinators returning a struct holding `F`** (`lib/iter.grl` 12 sites: `map`, `filter`, `filter_map`, `flat_map`, `take_while`, `skip_while`, `find`, etc.):
   - `keep` here existed solely to satisfy `refuse_unmarked_retention` in `compiler/native.grl`.
   - Generic `F: FnMut(...)` already propagates capture loans accurately whenever `F` appears in the return type or an `&mut` destination (`return_bonds` / `writeback_source`), and stays lent when `F` does not appear there.
   - No caller safety property depended on the `keep` bit: borrow checking tracks the actual capture loans regardless of `keep`.

## Decision

**Remove `keep` in Phase 2** (in the single mechanical rewrite and single 3-target reseed):
- Removes one axis from callable types and removes 1 feature from the tracked feature budget.
- Stored erased closures spell their lifetime/ownership directly in `Box<Fn<...>>`.
- Generic combinators (`F: FnMut(...)`) retain `F` in their return type without writing `keep`; capture loans propagate through the return type normally.
- Writing `keep` in a callable type becomes a compile error naming the removal.

## What would reopen this decision

A concrete program where a generic callee stores a closure without the closure type appearing in the return type or any `&mut` output parameter (which is already rejected by lifetime checking because the closure's captures cannot outlive the call).
