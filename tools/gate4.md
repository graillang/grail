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
- `GATE4_TARGET` counts **both** halves; smaller targets require an explicit
  directory and multiples of twice the batch size. The million uses 1,953
  rounds of 256+256, then 32+32. `GATE4_BATCH` is pinned (default 16; 8 or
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
  schedule without running the million.
