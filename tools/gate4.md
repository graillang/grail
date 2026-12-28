# Gate 4 runner (Linux, Bun, `flock`)

Use a dedicated checkout with the **matching** compiler, `lib/`, runtime and
`tools/fuzz-differential.mjs`. Choose an executable and record its SHA-256
once, e.g. after `bun tools/native.mjs build`. Keep the original binary and
that digest; do not recalculate a new expected digest on each restart.

```sh
export GATE4_COMPILER=/path/to/pinned/grail
export GATE4_COMPILER_SHA256=...   # 64 lowercase hex digits
# Quick control, NOT credited to the gate:
GATE4_TARGET=32 GATE4_JOBS=1 GATE4_DIR="$PWD/.work/gate4-smoke" bash tools/gate4.sh
# Start or resume the full run in a new or matching directory:
GATE4_DIR="$PWD/.work/gate4-pinned" GATE4_JOBS=1 bash tools/gate4.sh
```

- Default directory: `.work/gate4` relative to the script's checkout. Use a
  local filesystem with `flock` and atomic rename. Do not move the directory
  mid-run. A second writer fails immediately. Old unpinned totals cannot be
  imported. `pin/manifest.json` binds the binary, library (including Linux
  runtime), generator and its imports, host, target and check settings. A
  different pin or target needs a new directory and starts at zero.
- `GATE4_JOBS` (1–16, default 16) controls generator concurrency, not checks.
  Each compiler gets one job. Increase concurrency only with headroom for
  the generator timeouts. You can change `GATE4_JOBS` on restart.
- `GATE4_TARGET` counts **both** halves (default and maximum **100,000** per
  owner decision 2026-12-28: *"thats sufficient. i think no more than 100k max
  in future"*); smaller targets require an explicit directory and multiples of
  twice the batch size. The 100,000 run uses 195 rounds of 256+256, then 80+80.
  `GATE4_BATCH` is pinned (default 16; 8 or
  4 also supported). No automatic retry or change of batch size. Always all
  modes and paired one-edit invalid cases with coded refusals. Additional negative
  controls must pass but do not count.
  Seeds can skip numbers to avoid generator state collisions. This counts
  tested cases, **not** distinct source texts.
- On error inspect `progress.txt` and `attempt-*/` (log, JSON if written,
  failure sources if available). Investigate findings **before** restarting;
  never swap in a fix under the same pin. Restart with the same settings.
  Only `logs/round_N.json` receipts count, after revalidation. `total` is
  rebuilt from them, not trusted as input. Uncommitted attempts are ignored
  and their index range retried; failed logs are not overwritten. Stop the
  whole foreground process group on interruption to avoid orphaned workers.
- `bun test tools/gate4.test.mjs` exercises the protocol and production seed
  schedule without running the full 100,000.

## Invalid programs and failure retention

Each negative pool starts with a new cache, separate from the valid
programs. A paired program and its control are always written to different
source directories and each gets its own `grail check`. Only successful
dependency checks may be reused. A stale primary diagnostic from a sibling
path fails the paired oracle. The generator saves each retained finding
under a freshly created directory, even when the kind, class and index are
identical or the same case is replayed. The existing limit is 50 saved
source bundles per attempt; a failure still stops the gate.

`bun tools/test-fuzz-differential.mjs` exercises the four independent
checker calls for two pairs, stale diagnostic source, unexpected success and
the two colliding findings on two runs. Before the fix a second finding
could overwrite the first one's source. `bun test tools/gate4.test.mjs`
checks the runner separately. On the `c7eb22dd3` compiler, seed 701000
passed 168 negative cases plus their controls. An isolated one-worker
32-program run (seed 700001, batch 16) passed both halves in 160.40 s;
resuming did not change its receipt. These measurements do **not** count
toward Gate 4. The generator hash changed, so existing pinned runs
keep their original checker and counts.
