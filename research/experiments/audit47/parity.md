# Sync check → build → check

Replay [audit46](../audit46/effects.md) from the repo root with the two local binaries:

```sh
p=research/experiments/audit47/parity.py
GRAIL_COMPILER=.work/native/66748ee74083ead66d65b833/grail python3 "$p" --before
GRAIL_COMPILER=.work/native/3964d3d3874cf27e544493bb/grail python3 "$p"
```

Both use `git archive 1273b27e6` for the same 58 inline + 3 file rows in manifest
order and for `lib`. Each library gets a fresh temporary home and cache, linking
`compiler/` and `runtime/`. Only the strict copy adds `drop(no_block)` to the 11
`FnOnce<no_block>` bounds in `sync.grl`. No programs run. Unexpected exits or
missing diagnostic fragments/counts make the replay fail.

| Accepted of 29 | First check | Build | Recheck |
|---|---:|---:|---:|
| Before, stock | 23 | 29 | 29 |
| Before, strict | 17 | 29 | 29 |
| Patched, either | 29 | 29 | 29 |

**Six stock first checks changed.** Without local effect claims, `emit_drops`
skipped helpers needed by callback proofs. The build supplied those helpers;
`1b15d29b2` follows invocation and cleanup edges in check mode too.

- `mutex-waiter-sees-poison-when-holder-fails`, `mutex-job-fails-holding-lock-poisons`
  and `lock-callback-truncate-drops-only-memory`: E6150 through `slow_bad`, `bad`
  and `shrink` respectively (local vector or element drops).
- `closure-owned-through-lock-runs` and `closure-owned-field-reference-param-through-lock`:
  E6150 moving `Spec` through the lock and E6122 on closure cleanup.
  `closure-record-built-at-literal-through-lock-runs` had only E6122.

**All 32 negatives exited 1 at every step.** Both old checks stopped at `shrink`
in `lock-callback-truncate-blocking-drop-refused`; strict also masked five
expected diagnostics with unresolved cleanup (E6122). `--before` checks those
specific exceptions. All builds and all patched checks match the manifest.
`sync-lock-captured-drop-cannot-block` remains E6150 (invocation) on stock and
E6122 (cleanup) on strict. This tests parity, not a new lock policy.
