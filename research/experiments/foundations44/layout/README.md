# HTTP billing: keep layout a container choice

**Decision:** retain [D8](../../../../docs/design/simd-layout-parallel-loops.md#33-soa-or-aos).
No `soa` keyword or automatic default switch on this evidence. Ordinary Grail
expresses all three layouts. Columns won the narrow scan here, rows the full
scan. Investigate nested indexing before attributing blocked cost to storage.

From the repository root (Linux x86_64, Python 3 stdlib, no optional tools):

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/layout/run.py
```

Unlike `bench/unboxed`, this varies projection. One temporary `--release`
program fills 1,048,576 tenants × eight `u64` response-byte counters per layout
(64 MiB each). In the same logical order, pool GET or all methods per tenant,
round **each tenant** up to KiB, then sum. Python independently evaluates one
65,536-row input period and scales it. All 56 scans must match (34,077,696 /
91,715,872 KiB). Monotonic timer around scan only; discard one warmup per case,
rotate seven cases through seven positions. No timing gates.

Sample: 2d7da2a1 checkout, above compiler, Ryzen 9 7900X. GET address deltas
in bytes from tenant 0 to 1 and 64 are checked on live storage (`unsafe` only
to observe addresses). Times are median ns/tenant; runner also prints ranges.

| storage | deltas | GET | all |
|---|---:|---:|---:|
| rows: vector of records | 64, 4096 | 1.36 | 1.34 |
| cols: record of vectors | 8, 512 | 0.37 | 1.81 |
| tiles: vector of records of `[64]u64` | 8, 4096 | 0.98 | 3.92 |

**Same-storage control:** `data[b].gets[j]` (`indexed`) took 55.71 vs 0.98
with `tile := &data[b]` outside the inner loop. This isolates an access-form
sensitivity, not its compiler cause. No cache counters, pinned CPU, mutation,
construction costs, other widths or ABI promises. A missing crossover on repeat
would undermine the performance guidance. Reopen the language decision if real
kernels require layout-independent safe projections or synchronized mutation
that ordinary containers cannot provide without measurable extra work.
