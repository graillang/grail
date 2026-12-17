# What must not block before unlock?

**Choose the consuming invocation, including destruction of whatever it leaves.** Do not
ship a signature-only change. Both bounds are a conservative fallback after parity, but
reject even unconditional transfers and expose a check/build discrepancy. Fix that
first. The precise rule below is a compiler proposal, **not** a measured implementation.

## Paired replay at `034188c98` (Linux x86-64)

Use the [audit45 compiler](../audit45/README.md#reproduce) and two fresh temporary homes:
`git archive 034188c98 lib | tar xf - -C "$home"`; link `compiler/` and `runtime/` from
the tree, work inside each with `GRAIL_HOME=$PWD`. In **strict** only, replace all 11
`FnOnce<no_block>` in [sync.grl](../../../lib/sync.grl) with `FnOnce<no_block, drop(no_block)>`.
Leave `Fn` readers/predicates, unsafe `lock_ordered` and `Owned + linear` results alone.

In `tests/native-cases.json` order take inline `source` containing `use sync;` or `.lock(`
(58), plus `linear/forward_callbacks.grl` and `sched/{join,fail}_holding_mutex.grl` from
`tests/`. Write each as `input.grl`; `grail check input.grl`, `grail build input.grl`,
then check again. This tests CLI acceptance, not runtime or the native harness. Count
rows, not unique lock callers: includes other sync users and repeated backend fixtures.

| Accepted of 29 positives | First check | Build | Recheck after build |
|---|---:|---:|---:|
| Stock | 23 | 29 | 29 |
| Strict | 17 | 29 | 29 |

All 32 negatives refused at every step. Both builds retained every expected diagnostic
fragment; `sync-lock-captured-drop-cannot-block` changed from invocation E6150 to cleanup
E6122. Six **additional** first-check refusals, all E6122 “cannot be followed”, include
forwarded results, deadlines, cancellation and `lock-callbacks-all-forms-accept-non-blocking`.
Do not count the six pre-existing disagreements as migration or trust a warm check alone.

```grail
use sync;
fn main() { m := Mutex::new(2); println(m.lock(|v| v.*)); }
```

Strict, fresh: two checks fail, `run` prints 2, check passes. A named getter passes cold.
So does adding unused `@no_block fn idle() {}` but not plain `fn idle() {}`. Inspect
`compiler/native.grl` at the pin: `cleanup_obligation` (17988) names a helper, `emit_drops`
(84629) can skip the walk under `check_only` with `fx_any == 0`, `fx_cleanup_report`
(44594) refuses an unresolved edge. Test forcing reachable helpers for obligations before
solving, **not** interpreting missing edges as quiet. This is a lead, not a proven fix.

## Pins: count migrations at the boundary

[Workflow pins](../audit45/workflows.md), `git show` into scratch only. Literal `.lock([move `
lines: Abundance 119, Agent 2, Mothership 0 (its two `.lock(` lines in `src/state_crdt/bank.grl`
are file locks). Neither 121 breaks nor a complete census. No application builds.

- Abundance `7289e9e21`: expose unedited `src/{job_scheduler,job_policy,math}.grl` under
  their declared module names in temporary `lib/`; main imports `abundance_job_scheduler`
  and prints its `class_edit`. Both check and build pass both ways (17 matching lines in
  scheduler). Remove just `drop(no_block)` on the boxed `Posted.body` and `post` parameter
  (1201,1971): both builds refuse. `add_post` can discard the job when stopped.
- Three reductions kept actual call lines and helpers. Agent `a1524f9fa` `borg/src/tui/tui_select.grl`
  (2054–68,2098–2109,2167–68), enqueue twice at one path → one job. Abundance `job_scheduler.grl`
  (1200–04,1920–23,1969–84; minimal scheduler/options), post once → one entry;
  `terrain_input_service.grl` (1074–83,1843), row `[0,7]` → slot 0 reads 7. Named getters.
  **3/3 run both ways**; fresh checks 3 → 1 (queue and post fail strict, pass after run).
  Insert sleep in `queue_file_job`: E6150 both. Weaken posted body as above: E6150 → E6122.

## Which destruction? Dev and release agreed (23 paired reductions/controls)

`grail run input.grl` and `--release`. Use [Slow](../audit45/cases/transfer.grl) or
[Probe](../audit45/cases/capture.grl); remove `under` and call the method directly unless
noted. `drop` prints after sleeping; Probe tries the same lock after sleeping.

| Change | Stock output in order | Strict | Required |
|---|---|---|---|
| Probe under `lock` / under `RwLock.read` (try_write in Drop) | false 5 true / true 3 | E6122 / same | Refuse only first: reader releases before dropping `f`. |
| Both-bound `under`, borrow Probe / `locked_ticket.grl` | 5 true true / 1, ticket 1, full | same | Keep both. |
| Return `s` directly or `if v.* == 2 { return s; } s` (`-> Slow`) | 3 drop | E6122 | Accept: neither exit retains it. |
| Quiet `Slow` (empty drop), original erased `under` | 3 | E6122 forwarding `f`; adding both bounds to `under` restores 3 | Don't require uncalled cleanup for unconditional invocation. |

More discriminating: `m := Mutex::new(Slow[]);` and print the result of
`m.lock([move s] |v| { if v.len() == 0 { v.push(s); } v.len() })`. Stock: `1 drop`;
change 0 to 1: `drop 0`. **Reject both programs**: one path can leave `s`. Early
`if v.len() == 0 { return 0; } v.push(s); v.len()` (`-> u64`) also gives `drop 0`.
Move two, push only `s`, read `t.n`: `drop 1 drop`. Adding `else { v.push(s); }` to
the original gives `1 drop` and **should pass**. Strict rejects all five (E6122).

Failure to invoke is a separate obligation. Inside unsafe `lock_ordered` solely to force
contention, `m.try_lock([move s] |x| s).is_some()` printed `drop false` (fresh second
mutex: `drop true`, result discarded). `Condition.wait_until` with always-false predicate,
10 ms, `[move p] |x| p.n`, fallback 17 printed `true 17`: uncalled Probe could reacquire.
Strict rejects all three. Allow the returning `try_lock` callback; charge full
disposal on miss to `try_lock` and its callers. Still reject the waiting Probe callback: **if**
invoked it leaves `p`. Don't infer safety from a timeout or promise unwinding on poison.

## Implement without moving a drop

[Nim and Mojo](../audit45/comparisons/nim-mojo.md) suggest two separate tests: propagating
`effectsOf` to an already blocking acquirer cannot prohibit waiting inside; transferring
ownership is not permission to destroy it here. Keep the prohibition on the callback.

1. At `return_exit` (80164) after result moves, and equivalent `?`/unit exits, collect
   **before** releasing `once_env` (64730–42) in `exit_cleanup`, after defers. Project capture
   `i+2` as at 64329. Union live/maybe-live (`ownership.grl` statuses 1/3) across exits.
   Use existing drop-helper effect edges for remaining owned fields; unknown/partial →
   charge the enclosing field unless proved moved. Keep ordinary local and callee drops.
2. Check body plus these edges as the `FnOnce` invocation proof at `closure_conversion`
   (18300), generic bounds and other erasures. A concrete reusable closure consumed as
   once leaves its environment; an **erased** `Fn` needs both proofs to upgrade. Keep
   `drop(...)` independent for disposal without calling. No lock-name special case.
3. Today `@no_block fn run(f: FnOnce<no_block>() -> Slow) -> Slow { f() }` fails through
   drop glue even for `[move s] || s`. At consuming release (55462) retain runtime code,
   avoid charging full cleanup again on proven-called paths only; on skip/join uncertainty
   retain it. Invalidate old proofs; require source/interface and cold/warm parity. Diagnose capture,
   exit and drop chain; migrate by borrowing or total transfer, not moving drops past unlock.
