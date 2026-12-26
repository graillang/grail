# Layout pilot: cloth prediction on preallocated storage

**Records won at flag size.** At 135 particles the typed column view lost to records in every pair, even on the narrow update. At 540,000 particles the same narrow update took about a quarter of the records time in release. The view tracked *bare slices* much more closely than it tracked direct indexing of the owning vectors. This is a reason to try a small library API over existing columns, not a reason to change the language or convert the app.

## What the probe copies and what it leaves out

Read-only reference: Abundance `a8eee284465d58ce37ca4a862dfa0264c890d793`, `src/cloth_sim.grl` (`ClothSim`, lines 142–162; `step`, lines 2103–2120) and `src/world_cloth.grl` (`k_flag_cols`, `k_flag_rows`, `init_flag`). The app **already uses columns**. Its prediction loop saves previous positions even for pinned particles, skips integration for nonpositive inverse mass, then updates velocities before positions. The flag grid is 15 × 9 with the first column pinned.

[Probe](../../../bench/layout/cloth.grl): ten `f64` fields per particle (position, previous position, velocity, inverse mass). Synthetic initial values; every fifteenth particle is pinned, starting with index zero. The **xyz** control uses all ten fields, with constant acceleration instead of aerodynamic and external inputs. The **z** experiment projects the same equations onto one axis, touching four fields; it is not a separate pass found in the app. No constraint solver, collisions, rendering or GPU waits. Compare layouts **within** an update, not z time to xyz time as though they did equal work.

- **AoS**: one vector of records, one mutable borrow per item.
- **Columns**: direct indexing on ten owning vectors, as in the app.
- **Slices**: same vectors, ten local slice borrows at kernel entry. This controls for changing the indexing idiom.
- **View**: [Motion](../../../bench/layout/motion.grl) borrows those columns, checks all lengths once, and exposes a bulk method over private, lifetime-bound slices. No copies of the arrays. The method reborrows the slices into locals just like the slices control. Writing `self.prev_z[i]` directly in this loop hit the checker's backedge restriction (`E0008`); local reborrows worked without unsafe code.

All kernels are `$no_alloc $no_block`, with ordinary checked indexing, checked overflow and strict float operations. Each process allocates full lengths and initializes all fields, constructs the view if applicable, and runs two warm-up sweeps **before** timing. `host::now_ns()` brackets one bulk call including local reborrows and all timed sweeps. No growth, reduction, validation or output in the interval. Disassembly of both builds showed the kernel calls between the clock reads; the release loops used separate scalar multiplies and adds/subtracts. This does **not** price creating a view per step or per item.

## Results

Both sizes do 4,320,000 timed particle visits: 135 × 32,000 sweeps (10,800 bytes of field payload), or 540,000 × 8 (43,200,000 bytes). The latter is a synthetic streaming stress case, **not** a measured in-game batch. Size also changes loop overhead and reuse. Neither sweep count models a frame.

[Runner](../../../bench/layout/pairs.py): two runs of the same binaries on one host. Each shuffles groups and layout order within groups, discards one complete warm-up round, then records 11 rounds. Each cell below is the median of within-round time ratios, **run I / run II**; below 1 favors the numerator. A = AoS, C = columns, S = bare slices, V = typed view.

| Build | Particles | Axes | C/A | V/A | V/C | V/S | V beats A |
|---|---:|---|---:|---:|---:|---:|---:|
| release | 135 | z | 1.848 / 1.859 | 1.279 / 1.295 | 0.691 / 0.697 | 1.025 / 1.027 | 0/22 |
| release | 135 | xyz | 2.687 / 2.953 | 1.558 / 1.554 | 0.584 / 0.574 | 1.017 / 1.017 | 0/22 |
| release | 540,000 | z | 0.325 / 0.316 | 0.253 / 0.246 | 0.781 / 0.780 | 1.004 / 1.004 | 22/22 |
| release | 540,000 | xyz | 0.877 / 0.853 | 0.663 / 0.625 | 0.747 / 0.742 | 0.993 / 1.024 | 22/22 |
| dev | 135 | z | 1.391 / 1.412 | 1.228 / 1.236 | 0.882 / 0.879 | 1.008 / 1.012 | 0/22 |
| dev | 135 | xyz | 1.487 / 1.509 | 1.422 / 1.434 | 0.973 / 0.948 | 1.015 / 0.995 | 0/22 |
| dev | 540,000 | z | 0.809 / 0.764 | 0.697 / 0.670 | 0.862 / 0.859 | 1.007 / 1.004 | 22/22 |
| dev | 540,000 | xyz | 1.320 / 1.290 | 1.251 / 1.222 | 0.947 / 0.944 | 0.998 / 0.992 | 0/22 |

Median elapsed **ms per timed batch**, run I (not used to compute ratios):

| Build | Particles | Axes | AoS | Columns | Slices | View |
|---|---:|---|---:|---:|---:|---:|
| release | 135 | z | 2.664 | 4.917 | 3.340 | 3.544 |
| release | 135 | xyz | 5.595 | 14.950 | 8.551 | 8.701 |
| release | 540,000 | z | 17.862 | 5.460 | 4.248 | 4.266 |
| release | 540,000 | xyz | 20.484 | 17.395 | 13.030 | 13.087 |
| dev | 135 | z | 11.947 | 16.617 | 14.494 | 14.667 |
| dev | 135 | xyz | 21.055 | 31.576 | 29.738 | 30.399 |
| dev | 540,000 | z | 21.122 | 17.092 | 14.622 | 14.689 |
| dev | 540,000 | xyz | 24.994 | 33.108 | 31.540 | 31.288 |

Two cautions: the large xyz result changes direction between dev and release. And the V/S medians range from 0.992 to 1.027, not evidence that the view is free. The V/C gap includes indexing, bounds code and optimizer decisions, not a storage change. One machine, no isolated cache or bandwidth attribution, no frame-time claim. A next test would time the full step at observed batch sizes including view creation and the other passes.

## Checks and replay

Every invocation verifies **all ten fields of every particle by `to_bits()`** against an untimed particle-at-a-time scalar replay including warm-up. This checks pins and untouched fields, not just a sum. The runner also exercises lengths 0, 1 and 17. The column cases assert rejection of an unequal length after timing. In scratch controls, changing the columns' previous-z source to y tripped the assertion in both builds; trying `c.px.push(0.0)` while the view still had a later use was rejected (`E0006`). The replay uses the same compiler, not an independent physics oracle.

Linux x86-64, Core i9-14900HX, logical P-core CPU 12, Bun 1.4.5, Clang 23.1.5, Python 3.14.10. Grail base `047144e63`, tree compiler SHA-256 `813f388094802caf9bca0a0f32c437184bc81068992cd7a281bf2ec8f98edc85`. One build of the combined probe per mode took 1.315 s / 67,028 KiB peak RSS (native dev) and 3.404 s / 254,156 KiB (LLVM release), wall clock and Linux `wait4` max RSS, not summed concurrent memory. Fresh probe cache, seven of fifteen modules reported cached in each; compiler bootstrap excluded.

From the Grail root, choose an allowed CPU if 12 is unavailable. CSV stdout records order and nanoseconds, stderr the per-run summary.

```bash
set -euo pipefail
export PATH="$HOME/.bun/bin:$PATH" SDL_AUDIODRIVER=dummy
unset GRAIL_COMPILER
out="$PWD/.work/layout"
mkdir -p "$out/tmp"
export TMPDIR="$out/tmp" GRAIL_CACHE_DIR="$out/cache"
cc=$(bun tools/native.mjs build | tail -1)
src=(bench/layout/cloth.grl bench/layout/motion.grl)
"$cc" check --deny-warnings --overflow=checked "${src[@]}"
"$cc" build --overflow=checked "${src[@]}" -o "$out/dev"
"$cc" build --overflow=checked --release --cpu=x86-64 "${src[@]}" -o "$out/release"
for seed in 4721 4722; do
  python3 bench/layout/pairs.py "$out/dev" "$out/release" 12 "$seed" > "$out/$seed.csv"
done
```

Raw paired timings: [seed 4721](cloth-4721.csv) and [seed 4722](cloth-4722.csv).
