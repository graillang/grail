# Small-batch iterator costs

On top of the [first experiment](README.md#what-actually-ran-faster), two changes: skip an in-place cleanup call only when a bounded walk proves that all its inline fields have no work to do; let the reverse loop return early within the same method. Extracting that loop into a helper failed the borrowed-accumulator regression (`iter-default-consumers-and-slice`); it was removed. This does **not** make a move-only record copyable, remove the ownership checks, assume that every iterator has empty cleanup or reorder callbacks. Unknown, boxed, captured-owner or user-defined cleanup stays on the normal path. The compiler abandons the proof after 32 fields in total.

## Linux x86-64, CPU 10, checked overflow

### Final implementation

The integrated sources at `2f77c6c19` against `047144e63`, including the lifetime fix. These are medians of **paired** elapsed times (after / before), lower is better. Same binaries in two shuffles: [seed 711](iterator-711.csv) · [seed 732](iterator-732.csv), 11 pairs per row per shuffle, one discarded warm-up, checked checksums. The machine was also running compiler tests, particularly during the first sweep. The hand-loop timings show noise; small differences are not evidence of a stable win or loss. Timings include process launch.

| Batch | Dev I | Dev II | Release I | Release II |
|---|---:|---:|---:|---:|
| 8 | 0.766 | 0.774 | 0.598 | 0.601 |
| 16 | 0.846 | 0.859 | 0.622 | 0.584 |
| 32 | 1.055 | 0.885 | 0.778 | 0.680 |
| 64 | 0.938 | 0.909 | 1.015 | 1.021 |
| 1,024 | 1.017 | 0.985 | 0.969 | 0.991 |
| Different callback, 37 | 0.935 | 0.829 | 1.007 | 1.046 |
| Reverse callback, 37 | 0.832 | 0.819 | 0.902 | 0.856 |
| Stock chain in main | 0.870 | 0.895 | 0.829 | 0.686 |
| Stock fold | 1.116 | 0.988 | 0.975 | 0.971 |

The strongest result is at 8 and 16 items: about 40% less release time, with 22/22 and 21/22 paired wins respectively. This is not a general iterator speedup. At 64 the release medians were **1.5% and 2.1% slower**, and the alternate forward callback did not improve in release. At 1,024, the release difference was small. Do not apply the discarded helper's timings or stack reservations to the final implementation.

### Discarded helper experiment

**Historical candidate, not final results.** These figures include the discarded helper. Measured on the isolated patch against `047144e63`, matching library and compiler each time. Ratios are median **paired** elapsed times (after / before), not ratios of two separately chosen best samples. [First run](iterator-1.csv) · [rebuilt repeat](iterator-2.csv). Each row contains 11 timings in milliseconds following a discarded warm-up, checked by checksum. Process launch is included. The repeat saw more system contention. Do not compare absolute times across runs.

| Batch | Dev I | Dev II | Release I | Release II |
|---|---:|---:|---:|---:|
| 8 | .824 | .770 | .693 | .689 |
| 16 | .839 | .834 | .610 | .616 |
| 32 | .864 | .864 | .698 | .709 |
| 64 | .895 | .883 | .814 | .799 |
| 1,024 | .991 | .983 | .980 | .988 |
| Different callback, 37 | .863 | .869 | .812 | .843 |

For 64 items (38.4 million total), first-run medians were 101.46 → 90.76 ms dev and 20.48 → 16.69 ms release. Three empty cleanup calls disappear from the release chain; the helper stack reservation falls from 640 to 544 bytes dev and 312 to 176 release. Dev remains about 2.3 times the hand loop. The largest batch benefits little. **Not a universal speedup**: moving the stock chain into `main` gave release ratios 1.060 then .676, and the isolated stock fold .822 then 1.099. Layout sensitivity and run-to-run variation remain.

### Reproduction

To repeat the batch sweep, take the `chain64` and `loop64` programs from [replay.py](replay.py), replace `for i in 64 {` with the batch size and `200000` with `12800000 // size`; use its generated 1,024 case directly. Compile both source revisions with their own `lib` and binaries via `build --overflow=checked`, also `--release --cpu=x86-64`. Use two dummy command-line arguments (`argc = 3`), pin one CPU, shuffle all four variants within each round (`before`, `after`, `loop`, `loop2` for the rebuilt loop) and check the same output each time. The 37-item control uses this independent kernel (reverse the slice iterator for `heldrev`):

```grail
use host;
fn batch(v: &[u64], r: u64) -> u64 {
    v.iter().map(|x: &u64| -> u64 x.* ^ r)
        .filter(|x: &u64| -> bool x.* & 7 < 5)
        .fold(1, |a: u64, x: u64| -> u64 a.wrap_add(x * 3))
}
fn main() {
    mut v := []u64();
    for i in 37 { v.push((i * 13 + host::argc()) % 59); }
    mut sum := 0;
    for i in (host::argc() * 350_000) { sum = sum.wrap_add(batch(&v, i % 16)); }
    println(f"{sum}");
}
```

Run `bun tools/test-native.mjs --filter 'iter-fold-|iter-reverse-'` and repeat with `GRAIL_BACKEND=llvm` for callback counts, reverse order, partial consumption, captured-owner cleanup and first checked overflow.
