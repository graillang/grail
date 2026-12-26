# Gate 5 Newcomer Trial — Phase 8, trial 12 (`9352dd0da`)

*Run by session `01a29afd` against `main` `9352dd0da` (compiler build `ca42adf7`), after the trial-11 fixes. Same
protocol, prompt, tasks and grader; four new testers (`newcomer-p8-t12-*`) in `/tmp/newcomer-p8-t12/`.*

**Tester setting:** `claude-opus-5-6` at `high`, inherited from the session. Trial 11 was the same model at `xhigh`;
trials 1-10 were `claude-opus-5-5` at `low`. Part of the drop from trial 11 may come from the lower effort.

## Checked before the trial
- `lv_backedge_ok` (shared loans of external places across a loop backedge): 31 valid attacks, all refused; the
  trial-11 programs `fp_tuple` and `opt_eq_u64` compile and run.
- Composition 2188/2188; Round-2 attacks 34/34; differential fuzz seed 20270103 (fast) 168/168 valid, 56/56 invalid.
- Reviewer finding, not a tester item: the new NaN advice in generics.md L185-188 uses `cmp` and `order::Ordering::Equal`,
  which do not exist (E0002), and calls the order IEEE `totalOrder`, which float-ord.md contradicts (`-0.0 == +0.0`).

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS | 0 | 0 | 0 | 1 | 1 |
| generic_btree | PASS | 1 | 1 | 0 | 1 | 3 |
| zero_alloc_codec | PASS | 0 | 0 | 0 | 0 | **0** |
| clib_cli | PASS | 0 | 0 | 0 | 0 | **0** |
| **Total** | **4 / 4** | **1** | **1** | **0** | **2** | **4** |

**Not clean**, so trial 13 was not started.

## Items (all reproduced or confirmed in the source)
1. **limitation (btree): a `&mut` cursor cannot walk down a tree in a loop.** Same as trial 11 item 4, now documented
   (deliberate-limits.md section 17) with a help line that names the fix. It still cost the tester a rewrite of `insert`.
   Gate 5 counts limitations, so B-tree testers can keep logging it unless it is lifted or the gate exempts it.
2. **poor-message (btree): a missing result is reported on the next function.** `fn f() -> u64 { while true { .. } }` ->
   "function may fall through without a value" with the caret on the following `fn main`, `f` not named, `loop` not suggested.
3. **doc (btree): control-flow.md ("Branches and loops") never mentions `loop`.** The tester wrote `while true` with an
   unreachable `None`.
4. **poor-message (http): a module constant without `const`** (`POLL_MS: u64 = 20;`) -> "expected `fn`, found `POLL_MS`",
   with no hint of `const NAME: T = value;`. The cheat sheet has no row for module constants.

## Follow-up: cursor replay, not a new trial

`2f77c6c19` subsequently allowed `node = &mut node.kids[i];` in a loop
for a vector field with a literal or named index. The earlier reference
must not be used again, and no saved borrow from the old node may still
be live. See [the precise limit](../deliberate-limits.md) and the
[generic tree example](../../tests/loans/cursor_generic.grl). A computed
index such as `i + 0` is still outside this rule. Bind it to a name before
the step. This change does **not** make the original trial clean.

Replay on Linux x86-64 at compiler `489cb62ea`:

```sh
export GRAIL_HOME="$PWD" GRAIL_TEST_COMPILER="$GRAIL_COMPILER" SDL_AUDIODRIVER=dummy
for backend in native llvm; do
  GRAIL_BACKEND="$backend" bun tools/test-native.mjs x86_64 --jobs 3 \
    --filter '^(t11-loop-mut-cursor|backedge-attack-|handoff-cursor12-|handoff-backedge-shared-|t12-)'
done
bun tools/test-composition.mjs --strict --table t09 --jobs 3
```

Both backends pass 48/48: 13 cursor cases, 31 backedge refusals, two
positive controls from the reviewer's archive and the two trial-12
diagnostics. Of the 31, 29 already had named cases. `scalar_hold.grl`
and `string_replace.grl` now pin E0008 and the borrowed root. The
archived `cursor12.grl` walks to the last child and prints `6`;
`r3_control_no_mutate.grl` keeps a shared view and prints `5`.
The generic tree prints `1 2 8` in dev, release and both MIR modes.
The borrowing table passes 254/254, including the stale-length trap and
an E0008 refusal on the computed-index control. These are implementer
replays, **not** the independent attack or fresh-tester sign-off.
