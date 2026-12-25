# Signed-Off Joint Decision Record — Grail vs. Blood Runtime Speed

Participants:
- **Neon** (`gemini-4-neon`, `xhigh`) — locked Round 1 memo: `neon-round1.md`
- **Opus** (`claude-opus-5-6`, `max`) — independent Round 1 memo: `opus-round1.md`, Round 2 sign-off: `opus-round2.md`
- **Neutral evidence packet:** `packet.md` (with corrected Suite B matched baseline recorded below)

Status: **SIGNED OFF (AGREE)** — Neon accepts all three of Opus's Round 2 conditions verbatim and adopts Opus's non-blocking recommendations.

## Corrected Matched Baseline (Pinned P-core 8, Interleaved, `x86-64-v3`, Exact Checksums)
- **Suite A (15 benchmarks, G-v3 / B-v3 user cycles):** geomean **1.04×** (`nbody` 0.66×, most rows 0.92–1.04×; lagging rows: `hashmap` 1.60×, `json` 1.39×, `iterchain` 1.36×, `ecs` 1.06×).
- **Suite B (18 ported Blood `bvr` rows, G-v3 / B-v3 ms, 18/18 exact golden checksums):** geomean **3.76×** (`vec_sort_u64` 16.3×, `u64_to_str` 15.1×, `sha256_16mb` 10.7×, `map_count_words` 7.5×, `str_push` 7.2×, `bytes_eq` 6.1×, `zstd_decompress` 5.8×, `vec_push` 5.3×, `map_insert_u64` 3.4×, `vec_push_pop` 3.3×, `str_join` 2.3×, `vec_sort_str` 2.1×, `alloc_churn_mixed` 2.0×, `bytes_push` 1.95×, `str_to_u64` 1.82×, `closure_hof_chain` 1.41×, `vec_index_write` 1.40×, `vec_sum_i64` 1.14×).
- **Dev-vs-dev (`grail-native` vs `blood --dev`):** Grail wins 13/15 rows (`0.14×–0.81×`); loses on `bintrees` (`1.36×` cycles) and `json` (`1.65×` cycles).

## Signed-Off Strategy: Direction A First, B & C Behind Explicit Gates
Fix runtime primitives, LLVM lifter facts (with structural soundness invariants), and stdlib algorithms first. Do not begin a typed `mir-llvm` replacement (Direction B) or unboxed `Vec`/`string` ABI rewrite (Direction C) unless the falsifiable gates below trip after Direction A.

### Mandatory Soundness Rule (Opus Condition 1 — Prerequisite Before Any New Alias Fact)
- **Finding:** Synthetic IR (`/tmp/speed-dialectic-r1-scratch/noalias_tbaa_reuse.ll`) proves LLVM's `mldst-motion` can miscompile if `noalias` allocation returns and header/element TBAA tags (`!tbaa !1` vs `!tbaa !3`) coexist with an inlined free in the same function.
- **Structural rule:** Mark `rt_free` `noinline`, keep allocator internals untagged (`!tbaa`-free), and assert both invariants on emitted IR (including a regression test in the compiler test suite).

### Wave 1 — Measurement, Runtime Primitives, & Compiler/Lifter Fixes
1. **Unified benchmark harness:** Single interleaved, pinned P-core harness reporting user cycles, retired instructions, and user+sys time with checksum parity across Suite A + ported Suite B rows (expanding coverage toward Blood's full 41-row `bvr` suite).
2. **Real `memcpy` / `memmove` / `memset` & word-wise `rt_seq_cmp` / byte equality:** Replace the byte-by-byte `#1` (`no-builtins`) weak loops in `compiler/llvm.grl:12868` with overlapping-load/word/vectorized implementations (portable across x86-64, AArch64, RISC-V), plus word-wise `rt_seq_cmp` in `compiler/runtime.grl` (and elide duplicate `[0; N]` stack-array zero-fill `memmove` chains in `compiler/native.grl`).
3. **Targeted allocator tuning (Opus Condition 2 — NO multi-MiB cache):**
   - `MADV_HUGEPAGE` on growth/alloc for blocks >= 4 MiB (`vec_push` faults: 39,404 → 2,974).
   - Retain up to 8 cached blocks per bin up to 256 KiB (`map_insert_u64` faults: 46,396 → 327).
   - Retain up to 256 empty slabs (`json_parse` faults: 9,389 → 2,612).
   - Preserve Grail's zeroing contract on every reused block.
4. **Lifter facts & trap hygiene (with structural `rt_free noinline` rule enforced):**
   - By-value vector growth helper returning `{ptr, cap}` (or null on failure with cold trap; NEVER `willreturn` since OOM can abort) so vector headers do not escape push loops.
   - `noalias` on allocation results (gated on `rt_free noinline` + untagged allocator internals).
   - `SliceIter::fold` upper-bound clamp (`if n > v.len() { n = v.len(); }`) in `lib/iter.grl` + zeroed trap operands in `merge_failures` for closures/traps without a source site.
   - Narrow 32-bit frame slots where provable (recovering ~half the scalar u32 gap vs C).
5. **Fast integer formatting (`rt_fmt_num` in `compiler/runtime.grl`):** Parallel halving (SWAR) 8-digits-at-a-time decimal formatting + direct capacity check (`u64_to_str` 15× gap).
6. **Dev builds:** Link LLVM-compiled runtime objects in dev builds (prioritized ahead of native `f32` XMM residency per Opus recommendation), gated on `bintrees` dev <= 1.1× Blood-dev and unchanged failure locations/backtraces/trap policy. Follow with native `f32` XMM residency if desired.

### Wave 2 — Stdlib Algorithms (Coordinated with `/root` on `perf/blood-stdlib-hotpaths`)
- **Landed / In-progress via `/root`:**
  - `lib/sha256.grl` (`d326afb4b`): inline `[8]u32`/`[64]u8`, static `K`, 8x-unrolled u32 compress (next: SHA-NI runtime dispatch with scalar fallback to close the remaining ~5× gap vs Blood's SHA-NI).
  - `lib/zstd.grl` + `lib/bytes.grl` (`a9218ef10`): packed Huffman/fused FSE tables, 4-stream interleaved Huffman, branchless bitreader, inline 8-byte copies.
  - `lib/vecs.grl`: MSD radix sort for built-in integer slices (with size cutoff >= 64 elements per Opus recommendation, preserving stable semantics) + faster generic `sort` / `sort_by`.
  - `lib/strings.grl` / `lib/scalar.grl` / `lib/utf8.grl` / `lib/json.grl`: `string.clear()`, fast `u64_to_str` / `str_to_u64`, UTF-8 SWAR/SIMD validation, JSON SWAR scanning & allocation reduction.
- **Owned on `perf/blood-runtime-speed`:**
  - `lib/hash.grl`: One-shot `SipHash-1-3` for slices/strings/bytes (verified bit-identical to streaming SipHash over 24,000 cases, preserving exact seeded HashDoS security and public hash values).
  - `lib/hashmap.grl`: First close the gap between Grail's Robin Hood table and matched C Robin Hood (single-probe insert, unchecked masked indexing, reduced bounds checks/header reloads, understand Blood's `map_insert_u64` lead). Only then evaluate a SIMD control-byte index preserving seed & insertion order, gated on BOTH `hashmap` (<= 1.15× Blood, < 0.5M mispredicts) and `map_insert_u64`.

### Hash Policy
Keep seeded SipHash-1-3 as Grail's default map hash. Report short-string map rows against BOTH Blood's seeded `SecureMap` and Blood's unseeded `Map`; escalate any proposal for a faster keyed hash to the human before changing hash policy.

### Acceptance & Rollback Criteria (Opus Condition 3)
- Every landed step passes: `bun tools/test-native.mjs`, `bun tools/test-native.mjs --backend=llvm`, `tools/test-prover-attacks.mjs`, check-removal/validator tests, and 100% checksum parity across benchmarks.
- **Rollback rule:** Roll back if any row's cycle regression exceeds BOTH 5% AND that row's same-binary spread and repeats on a rerun. Explain any retired-instruction increase > 1%.

### Gates for Direction B (Typed `mir-llvm`) and Direction C (Unboxed `Vec`/`string`/SSO)
- **Start B** only if after Direction A, typed twins of 5 kernels (SHA rounds, JSON parse, zstd Huffman, iterator chain, string-key map) beat Grail-after-A by >= 1.25× on at least 3 of 5.
- **Start C** only if after Direction A, inline-header/SSO twins of 3 kernels (JSON parse, nested vectors, string-key map) beat boxed Grail by >= 1.3× on at least 2 of 3.
