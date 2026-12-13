# Patterns: inspect first, commit once

**Decision for 1.0.** Require exhaustive matches and useful arms, including nested payloads
and finite integer intervals. Public enums are closed unless explicitly extensible. Test a
place without taking it; run a guard at most once per arm, then commit the selected bindings.
Reuse the ordinary loan, initialized-part, linear and cleanup rules. No implicit discard of a
Result, speculative move or second destruction rule for patterns.

**0.6.1 veto:** guarded boolean literals can certify a match with a hole. Fix coverage or
refuse that path. No invalid program was executed.

## Reproduce

From the repository root on Linux x86-64 (Python 3, rustc 1.98.0, ocamlc 5.5.0):

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/patterns/run.py
```

[run.py](run.py) sets home and jobs as above and a new private `GRAIL_CACHE_DIR` per
invocation. 70 Grail snapshots (`check --no-cache main.grl`, except four fresh package
`check`s), five separate valid `run` traces, rival compiler probes and 60 timed checks.
Only the five traces and the two valid rival overlap examples execute. A changed status,
primary diagnostic fragment or trace fails the study; flip repaired rows deliberately.
Timings aren't pass criteria. Author: OpenAI assistant.

## 0.6.0 results and regressions

### Defects

```grl
fn f(x:bool,ok:bool)->u64 { match x { true if ok=>1, false=>2 } }
fn main(){}
```

`guard-param` checks. For `(true,false)` neither arm applies. In release source `2d7da2a1`,
`compiler/native.grl:69741–48` rejects duplicates and pushes a literal into `seen` **before**
the guard at 69778; 69827 treats two seen booleans as complete. The fallthrough emits
`rt_abort` (69840), not a value. Source inference, not an observed trap. The comment at
69611 explicitly excludes guarded arms from coverage. The same bookkeeping rejects the
obvious repair: `true if ok=>1, true=>0, false=>2`.

Local IDs, [synthesis](../synthesis/README.md) severity; all reachable from safe source (Y).
Only PAT1 should block 0.6.1.

ID | Gate / kind | Minimal repro and regression direction
---|---|---
PAT1 | ! W/Y false proof | Reject `guard-param`, `guard-hole` (literal `false` guard), `or-hole` (`true \| false if false` alone). Keep `bool-hole`, `guard-name` rejected and `bool-total`, `guard-default` accepted. Count only unguarded patterns; until fixed require an unguarded catch-all with guarded boolean literals.
PAT2 | – P/Y | Accept `retry-bool`, `retry-u8` (guarded literal then same unguarded literal); keep both `duplicate-*` unguarded twins rejected. `guard-name` also misdiagnoses bool as “an integer”; name the missing booleans instead.
PAT3 | – P/Y | `r:=&v; match 1 { _ if see(r)=>{v.push(1);}, _=>{} }` with `see(&u64[])->bool` and no later use rejects. Accept `named-hit` and `named-miss` (push in fallback) like `temporary` (`see(&v)`); still reject `still-live` (reads `r` after push). Precision gap, not evidence of a dangling loan.

### Inventory, not additional safety claims

- `coverage()`: duplicate enum tags, missing tags and `_` after all tags are rejected.
  `A(_) | B(_)` works; even identical payload types cannot bind `b` across alternatives.
  An enum arm guard hits “expected `=>`”. `A(true)` and `A(Inner(v))` fail to parse as
  nested tests. An explicit inner `match` checks and omitting `S` names it. On `u8`,
  `0..128,128..=255` and the version missing 127 both need a catch-all. Empty and
  out-of-domain patterns fail. `0..20` followed by `3`, or `_` followed by `3`, checks,
  as does useful partial overlap. This is weaker than the proposed usefulness rule.
- `packages()`: an offline path dependency, distinct manifests and lock. Imported public
  `E { A, B }` needs no wildcard; adding `C` breaks the unchanged client by name, `_`
  repairs it, undo restores the original. `@non_exhaustive pub enum` is an unknown form,
  not a tested resilience feature. No warm-cache inference.
- `ownership()`: vector payloads bind by value from `x` (second match rejected), as
  `&u64[]` from `&x`, as `&mut u64[]` from `&mut x`. Only the latter reference permits
  push. Replacing the enum before the final payload read fails, afterward passes. A bool
  payload through `&x` binds as bool and the scalar-only enum survives repeated by-value
  matches. `R{a,..}` consumes the whole two-vector record; neither `x.a` nor `x.b` remains
  readable. `a:move v`, `a:copy v`, `a:&v`, `a:&mut v` are not supported mode syntax.
  A user Drop record must be matched through a borrow to destructure it.
- `let A(a)=x else {return;};` checks, falling through fails, a borrowed binder blocks
  replacement until last use. Both `let` and `if let` by value lose `x` even on miss.
  Nested `if let`s work; `&& let` gets an operand error. Neither `@linear` nor the
  [drop](../drop/README.md) study's `struct T: linear` checks. A discarded `!u64`
  still checks (existing V02). A guard that consumes an unrelated vector prevents
  use of that vector on the fallback edge (`guard-move`).

### Guard and destruction traces

`guard-order` prints `0 1 2 3`: evaluate the scrutinee once (0), skip the nonmatching
arm's guard (9), test overlapping `1..5|2..6` with **one** failing call (1), run the
next guard (2), print the bound value (3). Failed guard effects persist.

For `P{a,b,c}`, fields print 1,2,3 respectively on Drop. The body prints 0, the next
statement 9. Each trace below starts from a named owner, no explicit early drop.

Row | Pattern / body | Observed | Proposed 1.0
---|---|---|---
`record-drop` | `P{b,..}` | 1 3 0 2 9 | 0 2 9 1 3
`enum-part` | `Full(p)` then `b:=p.b` | 0 2 1 3 9 | 0 2 1 3 9
`enum-ignore` | `Full(_)` | 0 1 2 3 9 | 0 9 1 2 3
`enum-any` | `_` | 1 2 3 0 9 | 0 9 1 2 3

All parts dropped once here, but changing how you ignore the payload changes when.
In the proposal `Full(p)` transfers the entire payload into an arm local; `Full(P{b,..})`
instead leaves `a,c` at the named owner's scope, like `record-drop`.

### Rival designs, same inputs

`rivals()` checks Rust 2024 and OCaml (promote warnings 8 and 11 to errors). Both catch
`None | Some(true)` missing `Some(false)` and the guarded boolean hole. Both cover a byte
with adjacent ranges (Rust `u8`; OCaml character intervals, **not** arbitrary integer
ranges). OCaml flags a literal hidden by a range. Rust rejects matching just `A,B` on a
separate crate's `#[non_exhaustive] E` but accepts adding `_`. Rust also accepts using
`x.b` after moving `x.a` by pattern, and rejects `drop(s)` in a guard on `Some(s)`
(E0507). Adopt these ownership constraints rather than treating bindings as unrestricted
aliases; OCaml's coverage analysis is useful without adopting GC semantics.

The distinguishing program is `(x,1) | (2,x)` on `(2,1)` with guard “print x; x == 1”,
body `x`, fallback `-1`:

- Rust prints `2 1 1`: after failure it tries the other binding and calls the guard again.
- OCaml prints `2 -1`: the left binding wins even when the guard fails. Adopt this
  once-per-arm behavior, as in Grail's scalar trace. Make overlap with different binding
  paths a diagnostic note; split into two arms to request two calls. This sacrifices
  Rust's search over candidate bindings, but adding an alternative can't repeat I/O.

### Large flat enums

`scale()`: median wall ms, five fresh CLI checks per cell, rotating order. Same enum,
`f(x:E)->u64`, constant arm bodies, no derives. Last column must diagnose the exact last tag.

Tags | `_` only | all named | omit last
---:|---:|---:|---:
256 | 30.6 | 29.9 | 30.3
1,024 | 31.8 | 38.8 | 39.1
2,048 | 33.9 | 60.9 | 63.5
4,096 | 42.9 | 138.2 | 158.4

At 2,048 and 4,096 tags the full-minus-wildcard differences are 27.0 and 95.3 ms.
These include parsing and arm checking, not just exhaustiveness. There is a specific
quadratic loop: `native.grl:73251–56` walks all prior `seen` tags per ordinary arm
(8,386,560 comparisons for 4,096 distinct arms). Replace repeated scans with a tag-indexed
bitset and indexed name lookup. Don't apply an expanding product algorithm to flat enums.

## 1.0 proposal (syntax illustrative)

### Coverage is structural, not a theorem about guard code

Require a proof for both statement and expression matches. Specialize a matrix of prior
**unguarded** patterns by constructor (bool, sum tag, product fields in declaration order).
Check a candidate for a witness not covered by that matrix. Reject a useless row and each
useless `|` alternative, testing alternatives also against earlier ones *in this row*.
Check guarded rows for usefulness but never add them, even `if true`. Test `_` at the end:
if useful, reject and print a missing pattern, e.g. `Some(false)`. No dependence on
predicate solving, declaration order of variants or the optimizer. Structural tests invoke
no user code. Text literals need a residual case; no floating ranges or custom equality.

Split integers only at sorted interval boundaries, using widened mathematical endpoints
(including `MAX+1` internally). `a..b` excludes `b`, `a..=b` includes it. Reject empty and
out-of-type patterns. `range-total` should pass without `_`; report 127 on `range-hole`;
reject `range-hidden`, `after-default` and the now redundant `_` in `range-default`;
keep `range-overlap`. Share repeated submatrices and specialize alternatives lazily.
Meter states, edges, interval splits and storage deterministically, including on reuse.
On exhaustion reject with the site and suggestion to split the match, never infer totality.

Import exact nominal tags, payloads, visibility, ownership and extensibility from the
checked interface. Closed public additions are breaking. For `@non_exhaustive pub enum`,
add a synthetic unknown constructor **outside the defining package**, including through
re-exports. Require an unguarded residual pattern (`_` or whole binding); inside, check
as closed. This is source evolution, not an open binary ABI. Do not reveal private fields
in patterns or witnesses. Keep hidden data opaque under `..`. Changing any checked shape
or policy invalidates dependent matches. New variants still owe the declared Copy,
droppability, transfer and cleanup contracts; a linear open type needs a public consuming
path for unknown cases, not `_` as an escape hatch.

### From test to arm

1. Resolve a [place](../indexing/README.md) once, left to right, including indices and
   checks. Protect the base through projection. Inspect tags before payloads. Try arms in
   source order; within an arm take the first structurally matching alternative. Require
   identical names, types, modes and local mutability, no duplicate names. Origins may
   differ: keep each alternative's exact place and variant on its incoming edge; union
   possible origins, not permissions, at joins. Use the first alternative's binder order
   for arm locals, independent of which alternative won.
2. Hold shared inspection loans on tested and prospective binding places, including the
   discriminants and storage needed to reach them, through the guard. Guard access to
   prospective owners or exclusive binders is read-only (shared view, or Copy read).
   No taking them, mutating through them, invalidating the base or leaking a provisional
   loan. No speculative `&mut`, not even a call reservation. An ordinary bool guard may
   log, borrow or change unrelated state under its declared effects. Charge calls and
   guard cleanup on both edges; apply normal suspension restrictions. Close guard
   temporaries before transfer; on false keep unrelated moves/writes and resume at the
   **next arm**, not another alternative. On early return or `?` check the original
   owner's obligations; a trap doesn't unwind. Never reuse a test across invalidation.
3. On success end inspection, then install the bindings together. Check conflicts against
   surviving loans and each other. Apply [edge-sensitive liveness](../loans/README.md)
   through last use including `defer` and Drop. In particular a guard-only borrow need
   not bar a later write; a loan stored into an outer holder still can. Reading a tag
   cannot authorize replacing it while a payload reference survives.

Binding | Default or explicit rule
---|---
`x` | From owned storage, ordinary value read: move unless Copy. Matching through `&T` or `&mut T` defaults to shared or exclusive **reborrow**, even for scalar fields. No implicit strength increase across a shared edge. `mut x` changes local assignability only.
`move x`, `copy x` | Take an owned non-Copy place, or read only a Copy leaf, respectively. Require `copy` for a scalar snapshot through a borrowed subject. No move out of borrowed or dynamically indexed storage. Copy is opt-in without Drop or held loans.
`&x`, `&mut x` | Shared or immediately exclusive loan of the projected place on commit, subject to parent authority. Disjoint fields may mix modes. `P{a:move a,b:&mut b}` needs owned writable `P` without user Drop.
`_`, `..`, literals | No binding or implicit move. Ignore only in the pattern, never erase a cleanup obligation. `..` here doesn't construct defaults.

Use the [destruction trial](../drop/README.md): for rvalues the scrutinee temporary
lasts through selection and binding transfer, not through the arm. Drop its initialized
remainder before entering the body; to lend from that storage into the arm, name it first.
Moving out a reference to independently live storage preserves its original loan.

### Partial and linear ownership

- Track initialized projections per successor and active tag. After taking `p.a`, permit
  intact `p.b` but not `p.a` or the whole until definitely restored. Keep variant-specific
  flags for the actual remainder; no reading a moved payload by rematching. Never extract
  a part by move through a user Drop owner. Copy, borrow or move the whole instead.
- Arm locals and defers exit last first. At the original owner's cleanup point drop only
  initialized fields in declaration order, recursively within the active payload. On
  replacement evaluate the new value before destroying the old remainder. Error returns
  also run active `errdefer`; traps skip user cleanup. Include destructor effects and
  held loans even for omitted fields. Reverse construction is for failed construction,
  not a completed but partially moved record.
- A linear obligation follows its place. Testing, borrowing and ignoring don't consume it.
  Committing a by-value constructor decomposition accounts for the outer obligation and
  exposes the active parts' obligations (only where decomposition is authorized). Thus
  `Result` needs actual handling: `Ok(v)` and `Err(e)` with explicit disposition, or
  forward the whole. `Err(_)` can acknowledge a droppable error; `_` alone doesn't
  handle the Result. Authorized discard cannot silently discard a linear payload.
  For `Some(Ticket)` with linear `Ticket`, transfer or finish it on every normal path;
  `None` owes none. A named omitted ticket may remain for later consumption, but an
  unnamed leftover at temporary cleanup is an error. Check overwrite, loop, return,
  `?` and cancellation-answer edges; no linear Drop, no generic sink for `T:any`.
- Plain binding requires an irrefutable pattern. `let P=e else {…};` needs a diverging
  else. `if let P=e && condition && let Q=f(...)` short-circuits left to right; each
  success **commits immediately** and scopes its bindings over the suffix and then-body.
  A miss doesn't take from a named subject. Unlike a guard, a later false conjunct
  cannot roll back an earlier move. Clean prior bindings before else; no success-only
  names there. Check each incoming edge, including failed rvalue cleanup. For example,
  reject `if let Some(t)=tickets && ready(&t)` when false loses a linear `t`; borrow
  in the test or use a match guard with a consuming fallback. On `let Ok(v)=r else
  {return ...;}`, account for `r` on failure too: propagate, handle or return it.

## Falsifiers and release gates

- Compare witnesses and usefulness against enumeration of small nested sums × bool × u8,
  including a one-value hole at each endpoint. Any false total, spurious dead alternative,
  or accepting on budget exhaustion blocks the checker. Repeat public tag addition,
  openness toggle, alias/re-export and undo uncached, fresh and warm. Reject stale clients.
- Compare valid reference, native and checked release traces: the overlap example must
  give `2 -1`, the four drop rows the proposed column. Add a false guard then consume in
  the fallback; a logging guard must neither duplicate nor undo its effects. Reject mutation
  through a provisional binder, different modes across `|`, and a live exclusive alias at
  commit. A borrow into a scrutinee temporary escaping selection must fail; revisit the
  temporary boundary if naming it cannot express common lending code.
- Exercise `Ticket` in a record rest, each variant and an open fallback. Reject an implicit
  loss on **any** normal edge, pass transfer to a verified consumer on all edges. Require
  once-only remainder cleanup on return, `?`, chained failure and overwrite; no user drops
  after a trap. No widening loans before checking optimizer alias and invalidation facts.
- On a pinned host double flat sizes through 16K. Instrument work separately from CLI time:
  reject a fast path still scanning all prior tags or allocating a tag × arm matrix.
  Stress nested or-pattern products separately; require bounded failure, not a wall timeout.

## Limits

One release, one Linux x86-64 host, no CPU isolation. Timings include startup and diagnostics;
no claim about peak memory, cached builds or general nested complexity. A syntax refusal
only tests the spelling shown. The traces don't establish optimized parity, and the 1.0
rules and gates are proposals, not implemented linear checking or a proof of soundness.
