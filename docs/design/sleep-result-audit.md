# Phase 8 Decision Brief: Should `time::sleep_ms` Return a Must-Handle Result?

*Supports `docs/design/design-completion.md` Phase 8 (L258): "Question for the owner, with a
recommendation and evidence: whether sleeping should return a result that must be handled."*

## Question

Today `time::sleep_ms(ms: u64) -> WaitError!()` returns a must-handle result so a task cancelled
inside a `task_scope` can observe cancellation (`WaitError::Cancelled`) rather than sleeping to
completion. Because `E!T` is must-use (`E6200`), every caller outside a cancellable scope must
append `.ignore()` (or drop down to `host::sleep_ms`).

Should `time::sleep_ms` remain `WaitError!()`, or should plain sleeping return `()` while an
explicitly cancellable variant returns `WaitError!()`?

## Evidence Across All Three Production Apps (~1.33M LOC)

Measured on the read-only trees of `mothership` (`src/`), `borg` (`src/`), and `abundance` (`src/`):

| App | Total `.ignore()` | `time::sleep_ms` calls | `.ignore()` on sleep | Dummy main-thread `??` | Real task-scope cancellation handling | Raw `host::sleep_ms` bypass |
|---|---:|---:|---:|---:|---:|---:|
| `mothership` (DAW) | 26 | 9 | **9 (100%)** | 0 | 0 | 0 |
| `borg` (agent) | 139 | 27 | **27 (100%)** | 0 | 0 | **4** |
| `abundance` (engine) | 60 | 7 | **2 (29%)** | **1** (`ab_dedicated_server.grl:3198`) | **4 (57%)** | 0 |
| **Total** | **225** | **43** | **38 (88.4%)** | **1 (2.3%)** | **4 (9.3%)** | **4** |

### Key Observations

1. **88.4% of all `time::sleep_ms` calls discard the result** (38 of 43). In `borg`,
   `time::sleep_ms(...).ignore()` is the single largest source of `.ignore()` calls (27 of 139),
   ahead of `fs::remove_file` (13) and setter helpers.
2. **4 callers bypassed `time::sleep_ms` altogether** (`borg/src/tools/tool_codemode.grl:1099`,
   `prov_router.grl:2453,2463`, `rt_daemon.grl:14014`) to call raw `host::sleep_ms(...)`, which
   works around the must-handle return type at the cost of ambient-host portability.
3. **Even one `?? break` site is a dummy workaround:**
   `abundance/src/ab_dedicated_server.grl:3198` writes:
   `time::sleep_ms(sleep_ms) ?? break; // the server loop runs on the main thread: nothing cancels this wait`
   and `abundance/src/engine_probe.grl:4669` writes:
   `time::sleep_ms(2).ignore(); // the probe runs in no task scope: nothing cancels this wait`.
4. **Cancellation *is* genuinely used in 4 places** — all inside `abundance` worker/engine wait
   loops (`ab_engine.grl:17061,33687` and `job_scheduler.grl:1559,2207`), which use
   `time::sleep_ms(...) ?? break` or `?? return 0` to exit promptly when a `task_scope` cancels.

## Options & Recommendation

- **Option A (Recommended): Split plain vs cancellable sleep.**
  - `time::sleep_ms(milliseconds: u64)` returns `()` (sleeps the task; returns early without error
    if cancelled, or completes cleanly on non-scoped threads).
  - `time::try_sleep_ms(milliseconds: u64) -> WaitError!()` (or `time::sleep_cancelable_ms`)
    returns the must-handle `WaitError!()` for cooperative shutdown loops (the 4 `abundance`
    worker sites).
  - **Pros:** Eliminates 38 `.ignore()` calls, 1 dummy `?? break`, and 4 raw `host::sleep_ms`
    bypasses across the apps while preserving structured cancellation where callers opt into it.
    Matches the existing `try_*` naming convention (`try_lock`, `try_reserve`, `try_send`).
  - **Cons:** A caller inside a `task_scope` that wants to exit a loop on cancellation must choose
    `try_sleep_ms` rather than getting a compiler reminder on `sleep_ms`.

- **Option B: Keep `time::sleep_ms(milliseconds: u64) -> WaitError!()`.**
  - **Pros:** Impossible to forget cancellation inside a `task_scope`; single sleep function.
  - **Cons:** Forces `.ignore()` boilerplate on ~90% of real call sites and incentivizes raw
    `host::sleep_ms` bypasses.

*Status: Evidence collected and ready for owner decision during Phase 8.*
