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
