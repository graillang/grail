# Can a fresh reader predict the cost and the cleanup?

## Parcel handoff — 2026-12-20

**Result:** yes for this exercise, on both versions. Do not attribute any gain to the
new diagnostics. Nobody needed a second attempt and nobody saw a failing diagnostic.

A separate author prepared a three-module exercise, nine independent prediction
probes, a baseline answer key, a controller and an independent path model. The kit
and the grading rules were frozen before the first reader. The task was to implement
a dispatch operation against unfamiliar modules: acquire two linear handles, use a
generic routing function, send a receipt, then dispose of both handles in reverse
order. Both disposals could fail. Return the first fault without skipping the second
disposal; on complete success return the real receipt. The checked entry point must
neither allocate nor block. Text width was in UTF-8 bytes, not code points.

Each reader got only the supplied text, with three sealed phases: predict and explain
(6 min), write code and make five claims (7 min), then take one `check` transcript
and revise or confirm (4 min). No compilation, other tools or moderator coaching in
the first two phases. Assignment to a compiler affected only that last transcript.
The initial cohort was GPT-6.3 Astra; the Neon High replication was separately
registered after those responses closed and before scoring. No missing responses or
observed protocol violations. Replayed all unchanged submissions against **both**
`d3a1f3326` (A) and `a2ffb1667` (B); no verdict drift. These revisions identify the
trial, not a claim to have exposed readers to subsequent changes.

| Cohort / feedback | Readers | Correct predictions | Full reasons | Draft accepted | Final accepted | Claims verified, draft / final |
|---|---:|---:|---:|---:|---:|---:|
| Initial / A | 5 | 45/45 | 42/45 | 5/5 | 5/5 | 25/25 · 25/25 |
| Initial / B | 5 | 45/45 | 43/45 | 5/5 | 5/5 | 25/25 · 25/25 |
| Replication / A | 2 | 18/18 | 18/18 | 2/2 | 2/2 | 10/10 · 10/10 |
| Replication / B | 2 | 18/18 | 16/18 | 2/2 | 2/2 | 10/10 · 10/10 |

- **Reasons:** blind second reading, shuffled identities, one point only for a
  correct verdict with the required causal explanation. Omissions, not contradictions:
  three answers didn't say why destruction could block; one didn't distinguish the
  missing discard bound; one didn't explain when the guard expires; two didn't explain
  why a constant condition cannot relax a callback contract. A verdict alone can hide
  these distinctions. Don't infer an effect of compiler assignment on pre-feedback scores.
- **Acceptance:** every draft and final passed as submitted, with neither promise and
  with each promise separately. Every build ran successfully and matched both result and
  event journal on 384/384 rows (six data inputs × all 64 failure masks). Those rows
  are not independent trials: later faults can be unreachable. Manual checks also
  covered allowed edits, real data flow, consumption once in the right order, and first
  fault preservation. No failed-to-passed transitions. No claimed guarantees were false,
  unsupported or missing in either phase. Every reader supplied both path and effect
  evidence for the five claims: compilation, ownership, allocation, blocking and result.
  These are static effects, not timing measurements.
- **What transferred:** seven byte-distinct drafts, one strategy. Readers ended each
  `errdefer` scope before explicitly checking its disposer. Secondary failures were
  ignored only while propagating an earlier fault. This supports teaching the
  [scoped idiom](../../book/chapters/cleanup-and-boundaries.md) first. It doesn't
  justify an automatic error priority or show what happens with a *linear receipt*.
  See [the executable example](../../examples/resource_outcomes.grl) for that case.
- **Limits:** simple local effects, named hazards, two model families, correlated
  solutions and a ceiling on first attempts. No evidence here about diagnosing bad
  code, discovering unfamiliar APIs in a large repo, or predicting the cost of implicit
  erasure. The next comparison should start from a broken provider and a client with
  an escape through a callback, and score completion *after* a diagnostic separately.

Frozen kit manifest SHA-256: `fd86f36bc6f7f596847dbbcd024fa58887e101e2654698dba242443788633b34`.

## Meter handoff — 2026-12-20

**Result:** on the broken escaping-iterator seed, baseline `d3a1f3326` (`L`) silently
accepted an unsound borrow escape while candidate `666a6b8fa` (`C`) rejected it,
making `C`'s compiler verdict match reader predictions (`3/3` vs `0/3`). Both arms
repaired the code on the first attempt (`3/3` each), so this trial still does not
measure recovery after a failing first draft.

A second three-module exercise (`meter`, `bridge`, `main`) tested a broken seed that
chained `tags.keys().map(|key| key.len()).take(limit)` over an owned map parameter
and returned it through generic `bridge::handoff(widths, |it| it)` as
`iter::Iter<u64>`. Six fresh Neon High readers were assigned three each to `L`
(`d3a1f3326`, direct `Iter::map`/`Iter::take` with no `.erased()`) and `C`
(`666a6b8fa`, concrete `Iterator` adapters plus explicit `.erased()` and erased-loan
tracking through callbacks), using the same three sealed phases (predict before
seeing compiler output, write a repair after the seed's `grail check` transcript,
confirm or revise after checking the repair).

| Arm / compiler | Readers | Compiler verdict predicted | Soundness / boxes / laziness | First repair accepted | Runtime parity (30 cases) | Final unchanged |
|---|---:|---:|---:|---:|---:|---:|
| `L` (`d3a1f3326`) | 3 | 0/3 (seed accepted `ok`) | 3/3 · 3/3 · 3/3 | 3/3 | 3/3 | 3/3 |
| `C` (`666a6b8fa`) | 3 | 3/3 (seed rejected) | 3/3 · 3/3 · 3/3 | 3/3 | 3/3 | 3/3 |

- **Compiler predictability and soundness:** every reader on both arms identified the
  seed as unsound (dangling borrow of dropped `tags`), predicted the exact boxed-step
  count (`2` additional boxed steps on `L`, `0` on `C`), and placed the first
  `key.len()` call inside `main`'s `.count()`. All three `L` readers expected
  `grail check` to reject the dangling borrow, but `L` printed `ok`. All three `C`
  readers predicted rejection and cited both the concrete-adapter type mismatch and
  the escaping borrow.
- **Repairs:** all six first repairs passed `grail check` and matched the reference
  oracle across 30 cases (empty and non-empty maps, multi-byte UTF-8 keys, and
  `limit` extremes up to `u64::MAX`) without retaining the map or scanning past
  `limit`. On `C`, all three readers converged on one bounded-snapshot implementation
  using `v.into_iter().erased()` (2 boxed steps total: 1 transient from `keys()`,
  1 returned). On `L`, all three had to wrap `v.into_iter()` manually in
  `iter::from_fn([move k] || -> u64? k.next())` (4 boxed steps total: 3 transient,
  1 returned).
- **Diagnostics and limits:** the raw `C` transcript on `666a6b8fa` pointed at the
  closing `}` (`meter.grl:8:1`) and printed the closure's internal environment record.
  The subsequent diagnostic improvements (pointing return errors at the returned
  expression, printing nested closure signatures, and adding `.erased()` /
  erased-escape help) were motivated by that transcript and landed *after* this trial;
  do not attribute the `3/3` repair rate to them. Cohort size is small (6 readers,
  one model family), and readers already diagnosed the bug before seeing the
  compiler transcript.

Frozen kit manifest SHA-256: `519b8bf0c82a6465a19c9f9701d0e0f458b74b6cbc7a4b85b8682d49934c6091`.
