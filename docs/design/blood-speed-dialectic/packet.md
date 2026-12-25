# Neutral Evidence Packet — Grail vs. Blood Runtime Speed

## Goal
Bring Grail's runtime performance (`/home/shulgin/grail-speed`, branch `perf/blood-runtime-speed`, commit `79dfd8f9a`) to match or beat Blood lang (`/tmp/anomalyco-blood`, commit `3c31a60`, compiled with Blood `v0.0.22` + HEAD `std/`) across a fair, checksum-verified head-to-head benchmark suite covering both Grail's benchmarks and Blood's own benchmarks, across release (LLVM) and dev (native) builds.

## Hard Constraints
- Preserve all Grail safety guarantees (memory safety, checked overflow, checked narrowing, bounds checks & always-on independent check-removal validation `compiler/validate.grl`, seeded HashDoS-safe default maps, determinism/effects, no silent UB).
- Must pass both native and LLVM test suites (`bun tools/test-native.mjs`, `bun tools/test-native.mjs --backend=llvm`, `tools/test-prover-attacks.mjs`, `tools/check-removal-test.mjs`).
- Exclusive working tree: `/home/shulgin/grail-speed`. `/tmp/anomalyco-blood` is read-only reference.
- Host CPU: Intel Core i9-14900HX (CPUs 0–15 P-cores 5.6–5.8 GHz, CPUs 16–31 E-cores 4.1 GHz). All single-threaded measurements pinned to P-core 8 (`taskset -c 8`) with ABBA interleaving and `perf_event_open` user-space retired instructions.

## Build Configurations Measured
- **Grail-nat**: `grail build` (native backend, `--overflow=checked`)
- **Grail-LL**: `grail build --release` (LLVM backend, clang `-O3`/ThinLTO `--lto-O3`, default baseline x86-64)
- **Grail-v3**: `grail build --release --cpu=x86-64-v3` (LLVM backend, `x86-64-v3`)
- **Grail-mir-llvm**: `grail build --release --cpu=x86-64-v3 --backend=mir-llvm` (probed on `iterchain`: 14,327 ms / 64,280M insts vs `Grail-v3` 184 ms / 3,672M insts)
- **Blood-dev**: `blood build --dev`
- **Blood-gen**: `BLOOD_CPU=generic blood build` (LLVM `-O3`, baseline x86-64)
- **Blood-v3**: `blood build` (default release: LLVM `-O3`, `x86-64-v3`)
- **Blood-lto**: `blood build --lto thin` (LLVM `-O3`, `x86-64-v3`, ThinLTO)
- **C-v3**: `clang -O3 -march=x86-64-v3 -ffp-contract=off`

## Raw Baseline 1 — Suite A (15 Grail `bench/*.grl` ported 1-to-1 to Blood, 100% output parity)

### CPU Time (ms, best of 3 ABBA rounds, pinned P-core 8) & Dev Backend
| Benchmark | G-nat | B-dev | G-LL | G-v3 | B-gen | B-v3 | B-lto | C-v3 | G-v3/B-v3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `dot_f32` | 358.5 | 515.9 | 104.0 | 100.6 | 93.1 | 84.1 | 86.1 | 97.3 | 1.20x |
| `dot_f64` | 117.7 | 370.7 | 128.4 | 150.9 | 121.0 | 161.2 | 185.4 | 136.5 | 0.94x |
| `xform_f32` | 1618.5 | 5634.7 | 434.4 | 407.2 | 325.8 | 360.4 | 330.2 | 550.3 | 1.13x |
| `xform_f64` | 514.4 | 3707.0 | 362.4 | 477.3 | 523.2 | 351.5 | 339.2 | 402.3 | 1.36x |
| `matmul` | 656.3 | 1247.2 | 201.1 | 166.7 | 162.8 | 175.0 | 190.1 | 220.7 | 0.95x |
| `nbody` | 160.3 | 462.4 | 69.2 | 63.1 | 98.7 | 96.8 | 83.3 | 95.7 | 0.65x |
| `sieve` | 849.5 | 1400.0 | 713.3 | 965.1 | 812.7 | 919.9 | 916.8 | 892.8 | 1.05x |
| `sort` | 1255.0 | 2803.4 | 1028.1 | 1009.4 | 1121.6 | 1283.1 | 1077.7 | 946.9 | 0.79x |
| `fnv` | 540.6 | 1112.4 | 521.4 | 524.4 | 535.9 | 545.1 | 533.6 | 539.9 | 0.96x |
| `hashmap` | 178.0 | 410.1 | 103.6 | 98.7 | 69.2 | 72.7 | 78.3 | 97.7 | 1.36x |
| `hashmap` (vs Blood `SecureMap`) | — | — | — | 98.7 | — | 176.2 | 175.0 | — | 0.56x |
| `bintrees` | 555.0 | 448.9 | 266.4 | 295.5 | 290.0 | 356.3 | 313.3 | 338.3 | 0.83x |
| `text` | 439.8 | 875.8 | 152.7 | 147.2 | 165.3 | 158.8 | 158.3 | 273.3 | 0.93x |
| `json` | 377.0 | 463.6 | 126.0 | 124.7 | 112.6 | 113.0 | 115.3 | 184.2 | 1.10x |
| `iterchain` | 336.9 | 1683.7 | 155.6 | 159.9 | 138.8 | 128.5 | 129.5 | 121.1 | 1.25x |
| `ecs` | 2510.2 | 5415.2 | 597.1 | 469.0 | 436.3 | 445.3 | 403.3 | 376.3 | 1.05x |

### Noise-Free Retired User-Space Instructions (Millions) — Suite A
| Benchmark | G-nat | B-dev | G-LL | G-v3 | B-gen | B-v3 | B-lto | C-v3 | inst G-v3/B-v3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `dot_f32` | 3472 | 4482 | 775 | 697 | 736 | 687 | 687 | 681 | 1.01x |
| `dot_f64` | 2461 | 4482 | 776 | 701 | 734 | 687 | 687 | 682 | 1.02x |
| `xform_f32` | 30089 | 82111 | 3279 | 964 | 2895 | 859 | 859 | 853 | 1.12x |
| `xform_f64` | 14075 | 41112 | 3278 | 965 | 2891 | 857 | 857 | 852 | 1.13x |
| `matmul` | 8423 | 15500 | 1862 | 1358 | 1358 | 1190 | 1189 | 1187 | 1.14x |
| `nbody` | 4131 | 4432 | 831 | 613 | 1420 | 1128 | 904 | 1086 | 0.54x |
| `sieve` | 5186 | 7200 | 2887 | 2887 | 2878 | 3228 | 3228 | 3128 | 0.89x |
| `sort` | 8343 | 21233 | 4361 | 4348 | 6197 | 6197 | 6329 | 4164 | 0.70x |
| `fnv` | 8188 | 19398 | 3288 | 3087 | 3041 | 2831 | 2822 | 2534 | 1.09x |
| `hashmap` | 1277 | 2239 | 471 | 470 | 311 | 308 | 313 | 240 | 1.53x |
| `hashmap` (vs `SecureMap`) | — | — | — | 470 | — | 716 | 715 | — | 0.66x |
| `bintrees` | 10624 | 7573 | 4550 | 4528 | 5774 | 5774 | 5761 | 5088 | 0.78x |
| `text` | 7134 | 9130 | 3047 | 3020 | 2543 | 2544 | 2612 | 4059 | 1.19x |
| `json` | 4867 | 2932 | 1849 | 1862 | 1137 | 1133 | 1143 | 1639 | 1.64x |
| `iterchain` | 8700 | 11784 | 3684 | 3672 | 2416 | 2339 | 2406 | 693 | 1.57x |
| `ecs` | 32023 | 59582 | 4299 | 1511 | 4286 | 1500 | 1500 | 1500 | 1.01x |

Note on `json` phase timing (ms):
- Grail-v3: `gen=32ms parse=93ms walk=6ms encode=46ms`
- Blood-v3: `gen=36ms parse=75ms walk=9ms encode=45ms`

## Raw Baseline 2 — Suite B (Blood's own `bench/bvr` workloads ported 1-to-1 to Grail, exact golden checksums from `sums.tsv`)

Median of 5 in-process samples, pinned P-core 8:
| Workload | G-nat ms | G-LL ms | G-v3 ms | B-v3 ms | B-v3 insts (M) | G-v3/B-v3 |
|---|---:|---:|---:|---:|---:|---:|
| `str_to_u64` | 7.85 | 2.72 | 2.20 | 3.04 | 10.8 | 0.72x |
| `str_push` | 18.58 | 4.89 | 3.89 | 1.59 | 14.0 | 2.45x |
| `str_join` | 54.96 | 31.74 | 26.91 | 35.22 | 141.1 | 0.76x |
| `bytes_push` | 4.38 | 3.68 | 2.66 | 3.18 | 36.0 | 0.84x |
| `vec_index_write` | 2.31 | 1.40 | 1.05 | 2.01 | 17.5 | 0.52x |
| `vec_push_pop` | 33.50 | 16.28 | 13.64 | 6.18 | 46.4 | 2.21x |
| `vec_push` | 19.39 | 13.96 | 10.58 | 3.46 | 24.0 | 3.05x |
| `vec_sort_u64` | 34.99 | 19.42 | 15.30 | 2.36 | 17.9 | 6.49x |
| `vec_sort_str` | 7.64 | 3.71 | 3.36 | 5.09 | 32.6 | 0.66x |
| `map_insert_u64` | 154.28 | 78.03 | 72.29 | 63.17 | 483.3 | 1.14x |
| `map_count_words` | 137.81 | 92.96 | 53.70 | 20.99 | 176.1 | 2.56x |
| `closure_hof_chain` | 2.41 | 1.18 | 1.20 | 3.09 | 4.0 | 0.39x |
| `alloc_churn_mixed` | 69.31 | 39.32 | 40.34 | 39.05 | 404.6 | 1.03x |
| `sha256_16mb` | 209.31 | 76.63 | 136.72 | 18.45 | 33.6 | 7.41x |
| `zstd_decompress` | 67.03 | 20.33 | 37.62 | 8.41 | 44.8 | 4.48x |

Isolated retired-instruction measurements on Suite B outliers:
- `vec_push` (1x 4M `u64`): Grail-v3 `40.06M insts`, `u_ms=7.48, s_ms=12.87, minflt=8312`; Blood-v3 (5x 4M `u64`): `24.01M insts/iter`, total 5-iter `u_ms=13.72, s_ms=22.14, minflt=8317`.
- `sha256_16mb`: Grail-LL `2,562.5M insts (89.1ms)`, Grail-v3 `2,562.5M insts (164.1ms)` vs Blood-v3 `33.55M insts (18.45ms)`.
- `zstd_decompress`: Grail-LL `338.3M insts (17.8ms)`, Grail-v3 `330.2M insts (17.6ms)` vs Blood-v3 `44.78M insts (8.41ms)`.

## Raw Assembly Extracts (Pinned Evidence)

### `vec_push` (4M `u64` pushes)
Grail-v3 inner loop:
```asm
  24d590: mov %rbx,%rdi; mov %r14,%rsi; call <rt_push_slow>
  ...
  24d5a7: mov 0x8(%rbx),%rax; cmp 0x10(%rbx),%rax; je 24d590
  24d5b1: mov (%rbx),%rcx; mov %r14,(%rcx,%rax,8); inc %rax; mov %rax,0x8(%rbx)
  24d5bf: inc %r14; cmp $0x3d0900,%r14; jne 24d5a7
```
Blood-v3 inner loop:
```asm
  9e30: cmp %rsi,%r15; jae 9e47
  9e35: mov %r15,(%rdi,%r15,8); inc %r15; cmp $0x3d0900,%r15; jne 9e30
  9e47: mov $0x8,%ecx; mov %rsi,%rdx; mov %r15,%rsi; mov %r14,%r8; call <buf_grow_val>; mov %rax,%rdi; mov %rdx,%rsi
```

### `iterchain` inner loop
Grail-v3 (`f_36_.impl$iter$Iterator$..._fold`):
```asm
  251910: xor %r11d,%r11d; add %r11,%rbx; inc %r8; add $0x8,%rsi; cmp %r8,%r9; je 25194a
  251922: cmp %r8,%rax; je 251988
  251927: mov %rcx,-0x18(%rbp); mov 0x10(%rcx),%r11; mov (%r11),%r11
  251932: add (%rsi),%r11; jb 25195b; js 25195b
  251939: mov %r11,%r14; imul %r10,%r14; cmp %r10,%r14; jae 251910; add %r11,%r11; jmp 251913
```
Blood-v3 (`main`, 2x unrolled):
```asm
  9f06: mov -0x8(%rax,%rdi,8),%r9; add %rdx,%r9; jb a07b; js a07b
  9f1a: mov %r9,%r10; imul %rcx,%r10; cmp %rcx,%r10; jb 9f40
```

### `dot_f32` (Grail-native vs `dot_f64` Grail-native)
Grail-native `dot_f32`:
```asm
  2b6d24: movaps %xmm9,%xmm0; mulss %xmm10,%xmm0; movd %xmm0,%eax; movq %rax,%xmm9
  2b6d36: movaps %xmm8,%xmm0; addss %xmm9,%xmm0; movd %xmm0,%eax; movq %rax,%xmm8
```

### Standalone `xform_f32` `scale_add` (Grail-v3, un-inlined function body)
```asm
  24d600: mov 0x8(%rsi),%rdx; cmp %rdx,%rax; jae 24d62c
  24d609: mov (%rsi),%rdx; mov (%rdi),%r8
  24d60f: vmulss (%r8,%rax,4),%xmm0,%xmm1; vaddss (%rdx,%rax,4),%xmm1,%xmm1; vmovss %xmm1,(%r8,%rax,4)
```

## Key Read-Only Paths to Inspect
- Grail compiler & runtime: `/home/shulgin/grail-speed/compiler/` (`llvm.grl`, `llvm_mir.grl`, `optimize.grl`, `native.grl`, `asm_x86.grl`, `runtime.grl`, `cli.grl`, `validate.grl`)
- Grail stdlib: `/home/shulgin/grail-speed/lib/` (`vecs.grl`, `hashmap.grl`, `hash.grl`, `json.grl`, `strings.grl`, `iter.grl`, `sha256.grl`, `zstd.grl`)
- Blood reference (read-only): `/tmp/anomalyco-blood/` (`compiler/llvm/`, `compiler/emit/`, `std/`)
- Raw JSON baseline: `/tmp/head-to-head/baseline-suite-a.json`, `/tmp/blood_bvr_baseline.txt`
