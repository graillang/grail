# Neon Locked Round 1 Proposal — Grail vs. Blood Runtime Speed

Recorded BEFORE dispatching `claude-opus-5-6` (`max`).

## Observations from Raw Evidence
1. **Grail is already ahead of or tied with Blood on ~half of both suites**, including `nbody` (0.65x), `sort` (0.79x), `bintrees` (0.83x), `text` (0.93x), `fnv` (0.96x), `matmul` (0.95x), `closure_hof_chain` (0.39x), `vec_index_write` (0.52x), `vec_sort_str` (0.66x), `str_to_u64` (0.72x), `str_join` (0.76x), `bytes_push` (0.84x), and 14/15 dev-vs-dev benchmarks (`grail-native` vs `blood --dev`, 0.14x–0.81x except `bintrees` 1.24x).
2. **Default target-CPU asymmetry accounts for the largest single gap on numeric code**: Grail `--release` defaults to baseline x86-64 (SSE2), while Blood defaults to `x86-64-v3` (AVX2/BMI2/FMA). On `xform_f32`/`xform_f64`/`ecs`, baseline Grail executes 2.9–3.8x more instructions than Blood-v3; passing `--cpu=x86-64-v3` immediately cuts `ecs` from 4,299M to 1,511M (parity with C-v3's 1,500M) and `xform_f32` from 3,279M to 964M.
3. **At matched `x86-64-v3`, Grail's remaining losses cluster cleanly into 4 independent root causes**:
   - **(A) LLVM IR / codegen & aliasing gaps (`compiler/llvm.grl`, `compiler/native.grl`)**:
     - `rt_push_slow` / `rt_push4_slow` / `rt_pushb_slow` pass the heap-allocated Vec header pointer `%rbx` to an escaping slow call inside the push loop. Even with `!tbaa !1` vs `!tbaa !3`, LLVM cannot promote `ptr`, `len`, `cap` to registers across a call that receives `h` (10 insts/iter vs Blood's 6 insts/iter using by-value `buf_grow_val(ptr, len, cap) -> {new_ptr, new_cap}`).
     - In `iterchain`, three stacked IR bugs add ~5–7 insts/iter (3,672M vs Blood 2,339M): (1) immutable `$copy` capture `r: u64` is captured by reference (`&r`) causing double pointer dereference every iteration, (2) a dead stack store `mov %rcx, -0x18(%rbp)` on the hot path feeds the cold trap block `lea -0x18(%rbp)`, creating an alias barrier, and (3) `SliceIter::fold` fails to propagate `end <= len` to eliminate the per-iteration bounds check, and `fold` isn't inlined into `main`.
     - Standalone slice parameters (`&mut [f32], &[f32]`) in `compiler/llvm.grl` do not get `noalias` / `readonly` on slice headers/data, preventing auto-vectorization of non-inlined functions like `scale_add`.
     - `xform_f32` / `xform_f64` / `matmul` / `fnv` emit +9–14% more instructions than Blood-v3/C-v3; `llvm_mir` (`--backend=mir-llvm`) is currently 73x slower on `iterchain` (unoptimized/un-inlined).
   - **(B) Runtime allocator large-block caching (`compiler/runtime.grl`)**:
     - `large_free` caches freed blocks only up to 2 MiB, so repeated 32 MiB allocations (`vec_push` / `vec_push_pop`) `munmap`/`mmap` and incur ~8,300 kernel minor page faults (~10–13 ms sys time) per iteration, whereas Blood/glibc retains large blocks with 0 faults on subsequent rounds.
   - **(C) Stdlib algorithm & data-structure gaps (`lib/`)**:
     - `lib/sha256.grl`: uses heap-allocated `[]u64` vectors for `w`, `k`, `h` and 64-bit masked shifts instead of stack `[64]u32`/`[8]u32` (and optional SHA-NI / SIMD) -> **2,562M insts vs Blood's 33.5M (76x!!)**. Also check why `--cpu=x86-64-v3` did not change `sha256` instructions (`2,562.5M` identical!) — likely stdlib cache key or missing `--cpu` propagation to cached stdlib `.o` units!
     - `lib/vecs.grl::sort`: allocates 2 index arrays (`idx`, `tmp`) and merges indirectly via `self[idx[j]]` -> **6.49x slower** on `vec_sort_u64` (15.30 ms vs 2.36 ms). Specializing integer slice sort (`radix_sort` / insertion+pdqsort) and improving generic `sort_by` (insertion cutoff + direct merge/pdqsort) closes this completely.
     - `lib/zstd.grl`: 330M insts vs Blood's 44.8M (7.4x) — heavy bit-reader / FSE / match-copy inner-loop overhead and bounds checks.
     - `lib/hashmap.grl` & `lib/hash.grl`: `map_count_words` is 2.56x slower (53.7 ms vs 21.0 ms) and `hashmap` is 1.53x more insts vs Blood's unseeded `Map` (though Grail beats Blood's `SecureMap` by 1.52x). Double-check: (1) `get_mut` / `entry` / `probe` fast paths + SipHash-1-3 single-word fast path for `u64` and short strings, (2) Robin Hood probe & tag checking + inline `codes`/`keys`/`values` layout / reduced bounds checks, (3) `lib/strings.grl` missing `string.clear()` (causing `str_push` 2.45x gap because capacity can't be reused!).
     - `lib/json.grl`: 1,862M insts vs Blood's 1,133M (1.64x); `parse` is 93 ms vs 75 ms due to per-string heap allocations, `parse_object` linear scan / `Member` layout, and byte-by-byte scanning instead of SWAR/SIMD string scanning.
   - **(D) Native dev backend (`compiler/native.grl`, `compiler/asm_x86.grl`, `compiler/optimize.grl`)**:
     - `f32` operations bounce `xmm -> eax -> xmm` on every single arithmetic op (`dot_f32` 3x slower than `dot_f64`, `xform_f32` 3.1x slower than `xform_f64`). Fixing `f32` XMM register residency in the native backend is a huge surgical win.

## Rival Explanation
A rival hypothesis is that Grail's fundamental representation choices — specifically **heap-boxed 24-byte `Vec`/`string` headers** (requiring 2 heap allocations and double indirection, vs Blood's inline 24-byte value `Vec` and 23-byte SSO `str`) and **seeded SipHash-1-3 on every map** (vs Blood's unseeded `Map`) — are the true ceiling, and incremental LLVM IR + stdlib fixes won't close `json`, `text`, `hashmap`, `map_count_words`, `str_push`, and `vec_push` without first changing Grail's ABI (`Vec`/`string` inline value representation + SSO) or migrating to `mir-llvm`.

## Recommendation (Prioritized Waves)
Do NOT start with a risky ABI rewrite (`[]T`/`string` unboxed layout) or `mir-llvm` migration before harvesting the massive, low-risk, ABI-preserving compiler/runtime/stdlib wins that explain 80–95% of every measured gap:
1. **Wave 1 — Core Compiler & Runtime Codegen (broad, multiplies EVERY benchmark)**:
   - By-value vector grow helper (`rt_push*_grow_val(ptr, len, cap) -> {ptr, cap}`) in `compiler/llvm.grl` so `h` doesn't escape inside push loops (target: `vec_push` 40M -> ~24M insts, matching Blood's 6 insts/iter!).
   - Expand allocator `large_free` reuse cache up to 64 MiB (with bounded total retained bytes, e.g. 128 MiB) so repeated multi-MB Vec allocations avoid 8,000+ kernel page faults per round (target: `vec_push` 10.6ms -> ~3ms, `vec_push_pop` 13.6ms -> ~5ms).
   - Fix `iterchain` closure/iterator codegen: (a) capture immutable `$copy` values by value instead of `&r` (or promote immutable ref captures in LLVM IR), (b) sink trap-frame stack stores into the cold trap block (eliminating `mov %rcx,-0x18(%rbp)` from hot loops!), (c) propagate `SliceIter` `end <= len` invariant to eliminate the per-element bounds check & enable `fold` inlining.
   - Add sound `noalias`/`readonly` attributes on `&mut [T]`/`&[T]` slice headers/pointers in `compiler/llvm.grl` (fixing standalone `scale_add` auto-vectorization) and verify `--cpu=x86-64-v3` propagates cleanly into cached stdlib units (investigating why `sha256_v3` had identical instructions to `sha256_ll`).
   - Fix `f32` XMM↔GPR roundtrips in `grail-native` (`compiler/native.grl` / `asm_x86.grl` / `optimize.grl`) for a ~3x speedup on `dot_f32`/`xform_f32` dev builds.
2. **Wave 2 — High-Impact Stdlib Algorithms (4x–15x wins on Suite B + Suite A)**:
   - `lib/vecs.grl`: Specialized radix sort for `[]u64`/`[]i64`/`[]u32`/`[]i32` + faster generic `sort_by` (insertion-sort cutoff, direct runs, less indirection) -> target `vec_sort_u64` 15.3ms -> <=2.3ms.
   - `lib/sha256.grl`: Rewrite with stack `[64]u32` / `[8]u32`, native `u32` rotations, unrolled rounds, and SIMD/SHA-NI where supported (or fast 4-way/scalar `u32`) -> target `sha256_16mb` 76–136ms -> <=18ms.
   - `lib/zstd.grl`: Fast 64-bit bit-buffer refill, flat FSE/Huffman tables, 8-byte/overlap-aware match copy, hoisted bounds checks -> target `zstd_decompress` 17.6ms -> <=8ms.
   - `lib/strings.grl`: Support `string.clear()` / `truncate(0)` reusing buffer capacity + fast `append` / `write_fmt` -> target `str_push` 3.89ms -> <=1.5ms.
3. **Wave 3 — HashMap & JSON (`hashmap`, `map_count_words`, `map_insert_u64`, `json`, `text`)**:
   - `lib/hashmap.grl` & `lib/hash.grl`: Faster SipHash-1-3 fast paths for `u64` & short slices (preserving exact seeded HashDoS security!), eliminate bounds checks in probe loops, optimize `get_mut`/`entry` & slot layout (test SwissTable/tag-byte SIMD probing vs tuned Robin Hood!).
   - `lib/json.grl`: SWAR/SIMD string & whitespace scanning, fast integer parsing, arena/compact Member storage, faster duplicate-key check for small objects, and faster `to_text`.
4. **Wave 4 — Evaluate Default CPU Level / Remaining Gaps (SSO / Unboxed Vec / `mir-llvm` / Concurrency)**:
   - Re-measure after Waves 1–3! Only if `json`/`text`/`hashmap`/`alloc_churn_mixed` still trail Blood meaningfully after Waves 1–3, evaluate SSO for `string`, unboxed `Vec`, or `mir-llvm` optimization via a second dialectic.

## What Would Change My Mind
- If profiling `rt_push` with by-value grow shows LLVM *still* fails to promote `len`/`cap`/`ptr` due to the heap-boxed header escaping elsewhere (e.g. initialization or drop calls), then unboxed value `Vec` becomes higher priority.
- If `lib/json.grl` spends >50% of `parse` time inside `rt_alloc`/`rt_free` for short key/value strings (verified via `libcnt.so` / allocation profiling), then SSO for `string` (or `json::Value` inline small-string / string-arena) becomes essential earlier.
- If `compiler/llvm.grl` is being deprecated in favor of `compiler/llvm_mir.grl`, investing heavily in `llvm.grl` vs fixing `llvm_mir.grl` must be weighed against `mir-llvm`'s actual completeness and test pass rate.
