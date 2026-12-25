# Round 1 memo: Grail vs. Blood runtime speed

## Bottom line

**Fix the runtime, the stdlib and a few LLVM alias facts first. Do not start with a new backend or a new vector representation.**

- **Suite A is already at parity.** The G/B geomean is 1.04 in cycles. Only `hashmap`, `json` and `iterchain` are clearly behind.
- **Suite B is far worse than the packet shows.** It is about 3.7× slower by geomean, not 1.5×, and Grail wins none of the packet's 15 rows.
- **Small scratch prototypes closed much of that gap** without touching representation or backend.
- **One goal conflict needs a human decision.** Short-string map rows cannot match Blood's unseeded map while Grail keeps SipHash.

## Disclosure

- **Prior advice:** I did not read `neon-round1.md` or any proposal, plan, history or team message. Source comments in both trees carry earlier design reasoning. Blood's comment on by-value buffer growth directly prompted one of my experiments.
- **Beyond the listed inputs, I read:**
  - `/tmp/head-to-head/run_bench.py`
  - Blood's `bench/bvr` sources
  - Grail's `bench/*.grl`
  - the headers of two test tools
  - three commit subjects
- **Prebuilt binaries:** I ran the existing Grail and Blood benchmark binaries. I did not read the port sources.
- **Experiments:** I compiled what-ifs in a private scratch directory. Both trees are unchanged. A 96 KB reproduction set remains in `/tmp/speed-dialectic-r1-scratch`.
- **Noise:** load average was about 16. "Matched" below means interleaved on one P-core, best of 3–7 rounds, in user cycles unless stated.

## 1. Observations and root causes

### The packet's timings mislead (verified)

- **Suite A:** the raw JSON implies clocks from 1.4 to 4.9 GHz. `dot_f32` (1.20×), `xform_f32` (1.13×) and `xform_f64` (1.36×) have equal cycle counts, so those gaps are clock noise.
- **Suite B:** rerunning the same Blood binary gave identical checksums and near-identical instruction counts, but a median 2.5× faster than the packet's column. I don't know why the original run was slow.
- **Coverage:** the packet has 15 of Blood's 41 rows.
- **Port faults:** in the Grail Suite B binary, `vec_sum_i64` and `bytes_eq` report 0.00 ms, so the work was optimised away. `u64_to_str` fails its checksum.

### Matched Suite A (G-v3 / B-v3 cycles)

| Row | Ratio |
|---|---:|
| `hashmap` | 1.60 |
| `json` | 1.39 |
| `iterchain` | 1.36 |
| `ecs` | 1.06 |
| `nbody` | 0.66 |
| all others | 0.92–1.04 |

### Matched Suite B (in-process ms)

| Row | Packet | Matched | Main cause |
|---|---:|---:|---|
| `vec_sort_u64` | 6.49 | 15.2 | `sort_by` merges an index permutation through a closure (`vecs.grl:220`) |
| `sha256_16mb` | 7.41 | 11.4 | Blood uses SHA-NI; Grail uses scalar code on heap vectors |
| `map_count_words` | 2.56 | 7.3 | Streaming SipHash per byte, byte-wise key compare |
| `str_push` | 2.45 | 7.1 | Byte-loop `memmove` |
| `zstd_decompress` | 4.48 | 6.2 | One symbol and one byte pushed at a time |
| `vec_push` | 3.05 | 5.8 | Page faults, header reloads |
| `vec_push_pop` | 2.21 | 4.2 | Same |
| `map_insert_u64` | 1.14 | 3.4 | Branch mispredicts, double probe, large-block churn |
| `str_join` | 0.76 | 2.2 | Not isolated |
| `bytes_push` | 0.84 | 2.1 | Probably header reloads |
| `alloc_churn_mixed` | 1.03 | 2.0 | Allocator path, push loops |
| `vec_sort_str` | 0.66 | 2.0 | Same `sort_by` |
| `str_to_u64` | 0.72 | 1.9 | Not isolated |
| `vec_index_write` | 0.52 | 1.4 | Not isolated |
| `closure_hof_chain` | 0.39 | 1.3 | Not isolated |

I also ported six rows the packet omits. Five match Blood's golden checksums; my `utf8` port returns a different quantity, so it has no checksum match.

| Row | Cycles vs Blood |
|---|---:|
| `u64_to_str` | 3.5× |
| `utf8_validate` (includes setup) | ≥3.3× |
| `json_parse` | 2.4× |
| `heapsort` | 1.31× |
| `fails_propagate` | 1.02× |
| `particles` | 0.75× |

### Structural facts (verified in source and IR)

- **Lifting:** the release backend lifts x86-spelled native text back into LLVM IR (`llvm.grl:7`). Values are i64 words, and most pointers go through `inttoptr`.
- **Memory routines:** every module defines weak, `no-builtins`, byte-loop `memcpy`, `memmove` and `memset` (`llvm.grl:12867`).
- **Push:** growth passes the header's address to `rt_push_slow`, so LLVM must reload the header each iteration.
- **Large blocks:** Grail unmaps blocks over 2 MiB on free (`runtime.grl:1785`). Blood raises glibc's mmap threshold to keep them (`std/rt/buf.blood:892`).
- **`mir-llvm`:** I reproduced 64,280M instructions on `iterchain`. Closure bodies and the whole runtime, including `rt_slot`, come from unoptimised native code. That is missing integration, not evidence against typed IR.

### Scratch what-ifs (outputs unchanged)

| Change | Row | Before → after | Blood |
|---|---|---|---:|
| Overlapping-load `memmove` | `str_push` | 55 → 23M cycles | 13M |
| `MADV_HUGEPAGE` after growth | `vec_push` | kernel 82 → 9 ms | 7 ms |
| By-value growth plus `noalias` allocation | `vec_push` | 89 → 28M cycles | 34M |
| Clamp in `SliceIter::fold` plus zeroed trap operands | `iterchain` | 662 → 517M cycles | 507M |
| One-shot SipHash (same output), word compare | `map_count_words` | 1,089 → 568M instructions | 176M |
| Safe-code radix sort | `vec_sort_u64` | 344 → 63M cycles | 24M |
| 32-bit frame slots | u32 SHA rounds | 367 → 307M cycles | C: 254M |
| LLVM-built runtime in dev builds | `bintrees` dev | 2,240 → 1,768M cycles | 1,649M |
| Same | `json` dev | 1,641 → 1,294M cycles | 996M |

**These had little or no effect:**
- `-O2` instead of `-O1` before linking
- `dereferenceable` closure pointers
- forced inlining, once the fold clamp was in
- single-probe map insert (about 5%)

**Two matched C twins:**
- **Vector headers:** boxed versus inline headers cost only 1.11× on the allocation-churn workload.
- **Map index:** with Grail's own seeded hash, a SIMD control-byte index takes 196M cycles on `hashmap`. Robin Hood takes 266M and Blood takes 195M.

## 2. Directions

**A. Targeted fixes on the current pipeline.** Runtime primitives, stdlib algorithms, and a few more typed facts for the lifter.

**B. Typed MIR→LLVM as the release backend.** Real pointers and widths replace lifting.
- Measured headroom on the most favourable loop (u32 rounds) is about 1.55× against C.
- Narrow slots alone recover roughly half of that.

**C. Unboxed vectors, strings and enums.** This removes pointer hops and header allocations.
- It touches the 117k-line front end, the runtime, FFI, the debugger, and stdlib code that assumes the layout (`iter.grl:674`).

## 3. Strongest choice and roadmap

Choose **A**, with **B** and **C** behind explicit gates.

1. **Repair measurement.** Interleave all 41 rows, gate on checksums, and report cycles, instructions and user+sys time. Fix the three faulty ports.
2. **Runtime primitives.**
   - Real `memcpy`-family routines and word-wise compare.
   - Huge pages for blocks of at least 4 MiB, plus bounded large-block and slab retention.
   - Faster integer formatting.
3. **Lifter facts.**
   - By-value growth that returns null on failure, with the trap in a cold exit.
   - `noalias` allocation results.
   - Zeroed trap operands for traps without a source site. `merge_failures` already does this, but skips closures.
   - Narrow integer slots.
4. **Stdlib algorithms.**
   - Integer sort.
   - SIMD-indexed map that keeps the seed and insertion order.
   - One-shot SipHash.
   - UTF-8, zstd, JSON and number parsing.
   - SHA-NI with runtime dispatch. Scalar C is still about 5× slower than Blood here.
5. **Dev builds.** Link LLVM-compiled runtime and std objects.
6. **Decide on B and C** using the gates in section 5.

Combined prototypes, whole-process user+sys time relative to Blood:

| Row | Before | After |
|---|---:|---:|
| `vec_push` | 3.28 | 1.09 |
| `vec_push_pop` | 2.46 | 1.49 |
| `str_push` | 2.96 | 1.47 |
| `vec_sort_u64` | 12.0 | 2.37 |
| `map_insert_u64` | 3.53 | 2.87 |
| `map_count_words` | 6.85 | 3.80 |

**Decision needed:** one-shot SipHash costs about 26 cycles on a 7-byte key. Blood's entire `map_count_words` operation takes about 17. There are two options:
- compare against Blood's seeded `SecureMap`, where Grail already wins `hashmap` (about 0.6×); or
- approve a faster keyed hash after a security review.

## 4. Costs, risks and failure modes

- **New trusted facts.** `validate.grl` checks source-level check removal. It does not see alias, width or `noalias` claims made to LLVM. Each new fact needs `--verify-facts` coverage where it can be checked, plus adversarial tests.
- **Possible existing hazard (hypothesis, untested).**
  - Grail tags headers and elements as non-aliasing, yet marks its allocator `inlinehint`.
  - Blood avoids a similar split because a freed element block can come back as a header (`compiler/llvm/buf.blood:13`).
  - Resolve this before adding alias facts.
- **Unsound shortcut.** Marking growth `willreturn` was fastest on `vec_push_pop`, but growth can abort on out-of-memory. Don't ship it.
- **Memory use.** Huge pages and retention raise RSS. Hosts with THP set to `never` gain nothing. Reused blocks must still honour the zeroing contract.
- **Semantics.** `sort` is documented as stable and move-only, so restrict radix sort to built-in integers. Maps must keep insertion order. Public hash values must not change.
- **Portability.** Memory routines and SIMD need AArch64, RISC-V, Windows and macOS versions.
- **Dev runtime objects.** Failure locations, backtraces and trap policy must still work.
- **Cost of B.** Closures, runtime and indexing must all lower through LLVM before it can even be judged.
- **Cost of C.** It is an ABI change across nearly every component, for a gain I measured at 11% on one workload.

## 5. Falsifiable tests

| Test | Control | Decides |
|---|---|---|
| Rerun all 41 rows, matched | Same binaries, interleaved | If the Suite B geomean is under 1.5×, my priority order is wrong |
| Free an element buffer, reuse it as a header, inline everything | Same program with TBAA stripped | Any output difference blocks all new alias facts |
| By-value growth in-tree | Boxed header unchanged | If `vec_push` stays above 1.15× cycles, C gains weight |
| SIMD map index with seeded hash | Same hash, Robin Hood index | Adopt at ≤1.15× Blood on `hashmap` with under 0.5M mispredicts |
| Typed twins of five kernels: SHA rounds, JSON parse, zstd Huffman, iterator chain, string-key map | Grail after A | Start B only if typed wins by ≥1.25× on at least three |
| Boxed versus inline twins: JSON parse, nested vectors, string-key map | Same algorithm and allocator | Start C only if inline wins by ≥1.3× on at least two |
| LLVM runtime in dev builds | Same user objects | Adopt at ≤1.1× on `bintrees` with failure reports unchanged |

Each landed step should also pass both backend suites, the prover-attack test and the check-removal test.

**Least certain:** the causes marked "not isolated", the TBAA hazard, and whether `json_parse` (2.4×) yields to A alone. My string-scan prototype did not help that row, so it is the best early signal for B or C.