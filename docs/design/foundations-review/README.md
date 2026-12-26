# Grail foundations review — first experiments

**Follow-up on main.** The measurements below are the original baseline. The [large record result](storage.md) and [mutable cursor](../../deliberate-limits.md#17-mutable-cursor-descent-in-a-loop) reductions now run; `replay.py` still targets the old compiler. See [final iterator timings](iterator.md#final-implementation), [cloth layouts](layout.md) and [length facts across interfaces](facts.md) for the other three tracks. No general layout change, unchecked indexing or new prover rule was needed.

**Recommendation: investigate storage lifetime first, then small-batch abstractions.** We have a concrete program whose ability to run depends on how its temporaries are spelled. We also have a case where the safer idiom wins on both compiler paths. Neither calls for sacrificing expressive power. The layout results justify an application experiment, not a new layout keyword.

This is evidence for choosing a direction, **not** a new roadmap, a benchmark gate, or permission to change semantics. No wave, owner decision or completion criterion has been changed. The [original brainstorm](../foundations-brainstorm.md) is the verbatim public reply from journal event 30723. Its links were written relative to the repository root: [unboxed values](../unboxed-values.md), [performance](../performance-1.0.md), [deliberate limits](../../deliberate-limits.md).

## What the language lets us express

### 1. Storage: a sharper boundary than the 60-value example

[Replay source](replay.py): a `Big` holds `[16384]u64` (128 KiB). `make(i)` returns one by value. `main` adds its first element to a sum in each of N **separate, non-overlapping** `if true` blocks, versus doing the same work in one loop. Stack limit 8,192 KiB.

| Source shape | Check | Native dev | LLVM release |
|---|---|---|---|
| 30 blocks | accepts | 465 | 465 |
| 31 blocks | accepts | stack overflow at `make`, exit 134 | 496 |
| 32 blocks | rejects | frame 8,393,008 B | same rejection |
| 60 blocks | rejects | frame 15,736,848 B | same rejection |
| 60 iterations in one loop | accepts | 1,830 | 1,830 |

The 31-block failure repeated. On this host `objdump -d --disassemble=f_4_main_main` shows a `0x7c0130` stack reservation and `f_4_main_make` reserves `0x60030`. Together that is **8,520,032 B**, already 131,424 B over budget before other live frames. With a 16 MiB process stack the same native binary printed 496. The [compiler's check](../../../compiler/native.grl) is per function, not a whole-call-chain bound. This is a resource limit, not evidence of memory corruption or an arithmetic miscompile. Release can optimize the accepted 31-block case but never gets to optimize 32.

**Experiment to fund first:** on this exact family, isolate (a) constructing into the destination instead of a separate return temporary and (b) reusing dead slots across scopes. Measure both separately and together. Require the 60-block sum on both paths at the original stack limit with no heap fallback, and examine the actual frame sizes as N grows. A single surviving address, early drop, stale read, changed fault order or clobbered live value disqualifies reuse. Include controls with overlapping live values, references, closures, cleanup, conditional initialization, and two records live simultaneously. Keep rejecting genuinely oversized live storage. Recheck the real Mothership constructor that motivated [limit 15](../../deliberate-limits.md); this is a reduction, not that application.

### 2. A useful fact already survives the checker

```grl
$no_alloc $no_block $no_panic fn add(dst: &mut [u64], src: &[u64]) {
    if dst.len() != src.len() { return; }
    for i in dst.len() { dst[i] = dst[i].wrap_add(src[i]); }
}
```

This **passes today**. Equal-length `[1, 2]` and `[4, 6]`, followed by a too-short source `[8]`, printed `5 8` on both paths. An alternative with `src: &[u64] requires src.len() == dst.len()` and no early return passes the definition check too. Its caller obligation is different; it is not a drop-in replacement. Omitting the guard, or returning only when `dst.len() < src.len()`, fails with `E6221` on `src[i]`. Borrowing the same buffer for both arguments fails with `E0008`.

This is evidence for the expressive value of a one-time check, **not** a count of machine branches removed. Before adding a shape type or expanding the solver, test this fact through a helper, generic callback and separate interface. Try resize, rebind, escaping aliases and a callback with unknown effects as invalidations. Track the source predicate and the exact access after lowering. For ordinary trapping code, an early return would change semantics: preserve the original first failure and preceding writes on any fallback path.

### 3. Mutable cursor descent remains a real restriction

The loop that reassigns `node = &mut node.kids[0]` fails `E0008`. The recursive spelling on the same one-edge tree prints 3 on both paths. See also `t11-loop-mut-cursor-descent-refused-e0008` in the [corpus](../../../tests/native-cases.json). This demonstrates friction, not a measured recursion penalty. Test a last-use rule against saved parent references, captured aliases and container changes before accepting a new loop. Do not waive the backedge check.

## What actually ran faster

Numbers are **median paired elapsed-time ratios**, A divided by B within each round, not ratios of unrelated best times. Below 1 favors A. Two same-host runs, 11 measured rounds each; timings include startup, construction and output. Dev and release are different production paths, not a matched-MIR experiment.

| A / B | Release I | Release II | A faster (release) | Dev I | Dev II |
|---|---:|---:|---:|---:|---:|
| Checked decimal / manual guard | 0.902 | 0.878 | 22/22 | 0.822 | 0.821 |
| Stock chain / stock loop (64) | 1.182 | 1.270 | 1/22 | 2.544 | 2.550 |
| Single fold / stock loop (64) | 1.219 | 1.282 | 0/22 | 1.211 | 1.217 |
| Same helper: chain / loop (64) | 1.322 | 1.091 | 2/22 | 2.611 | 2.637 |
| Same helper: chain / loop (1,024) | 1.007 | 1.017 | 6/22 | 1.550 | 1.552 |
| Columns / records (u64) | 0.752 | 0.897 | 22/22 | 0.632 | 0.623 |
| Columns / records (f32) | 0.874 | 0.894 | 22/22 | 0.814 | 0.809 |
| Grail / Clang records (f32) | 0.954 | 0.939 | 22/22 | — | — |
| Grail / Clang records (u64) | 1.081 | 0.857 | 11/22 | — | — |

- **Decimal parsing:** the original fixed literal in [checked_parse](../../../bench/micro/checked_parse.grl) and [checked_guard](../../../bench/micro/checked_guard.grl) disappeared into arithmetic in release disassembly. We discarded those timings. Keeping each parse body, we used two million moving 19/20-digit windows over runtime-generated digits. The idiomatic `checked_mul(10)?.checked_add(d)?` took 22.67 ms vs 25.11 ms in the first release run (medians). Both returned wrapping sum `8617476305603968319` and 319,926 overflows, also checked with Python integer arithmetic. **Keep the idiom.** This does not measure general parsing or non-digit handling.
- **Iterators:** the [stock chain](../../../bench/micro/adapter_chain.grl) lives in `main`; the [loop](../../../bench/micro/adapter_loop.grl) has a `batch` helper. To control this, we also changed just the helper body, processing 38.4 million items in either 600,000 small batches or 37,500 larger ones. The release gap nearly vanishes for large batches. In the first build, `f_4_main_batch` on the chain path retained a call to a specialized fold plus two helper calls. This suggests per-batch work; it does not identify which call costs how much. The single-fold control also trails the loop. Test construction, cleanup and inlining separately before proposing general fusion. The different batch sizes also change the working set.
- **Layout:** the [record and column variants](../../../bench/unboxed/) initialize one million triples, update and reduce them over 20 passes. Columns won all pairs within each type. Allocation, growth, bounds code and reduction are included; do not attribute the entire difference to caches. The integer Grail/C result **reversed** between runs. Neither case establishes a general language lead. Check a preallocated steady-state version and actual component access patterns before buying a storage abstraction.

## What to try next, without committing to a redesign

| Question | Least change | More ambitious | Only if the simpler approach fails | What would decide it? |
|---|---|---|---|---|
| Ownership | Keep the cursor workaround | End a loan on proven last use | Place-based loan analysis across control flow | Real traversal works; saved aliases and invalidations still fail. |
| Values and layout | Report largest live slots | Direct returns and lifetime-based slot reuse | Separate storage planning from lowering | Pass the frame experiment above; count stack, heap and copies. |
| Abstractions | Keep explicit loops for now | Remove measured per-batch setup | General iterator fusion | Match work and failure order; sweep batch sizes on unseen inputs. |
| Proofs | Existing length guard | Preserve checked facts across calls | Proof-carrying views | New provable real hot path, replayable evidence and no missed kills. |
| Data access | Explicit records/columns | Library view over synchronized columns | Select a physical layout independently of the logical API | Preallocate both, vary field subsets, then reproduce a frame-time win. |
| Concurrency and real time | Existing root effects | Validate prepared processing blocks | Verified compositional resource summaries | Actual scheduling and callback tails, not merely a clean static report. |
| Compiler | Retain fastest qualified release | Shared checked MIR feeding two paths | Independently optimized native releases | Compare identical MIR, checks, target and floating semantics without silent fallback. |
| Simplicity | Document the working idiom | One reusable library operation | A new primitive | Multiple distinct callers, less ceremony, no loss of diagnostics or guarantees. |
| Runtime competitiveness | Matched kernels | Replay application traces | Profile-driven specialization | End-to-end wins including tail latency and working set on held-out traces. |
| Pre-1.0 commitments | Inventory observable behavior | Isolate explicit layout and failure boundaries | Change semantics only by owner decision | ABI, address identity, drop order, rounding and first-fault compatibility tests. |

**First real workloads.** On isolated copies, replay Mothership's constructor and a silent processing block (stack high-water mark, allocations, deadlines). For Abundance compare an actual component update with identical inputs and final state, separating CPU work from GPU wait. For Borg stall a child reader and measure unrelated-client p99 through real handlers. [Wave 0b](../vision-dialectic/wave0b-report.md) gives starting points, not measurements from this review. No applications were changed or timed here.

Record build time and peak compiler memory alongside, not in place of, executable performance. A check count is not a speedup, and a faster build does not compensate for a missed audio deadline. No result here warrants removing a source feature, replacing LLVM, relaxing checks or extending the prover stop rule.

## Reproduce

Linux x86-64, Core i9-14900HX, logical P-core CPU 4, Clang 23.1.5, Python 3.14.10, Bun 1.4.5. Pinned compiler sources `93ec08f271351d5dd67d2c230306d76df078f669` (no Wave 1 worktree edits); bootstrap-built compiler SHA-256 `c8d66674eaed9da82fbb14e9d22cb58e4cc37ea2cabd786fc4451e669dbfdc26`. Default native development build and LLVM `--release --cpu=x86-64`, both `--overflow=checked`; C `-O3 -march=x86-64 -ffp-contract=off -fno-fast-math`. The C float printer alone changes to nine significant digits for binary32 round-trip comparison. The integer C twin uses unsigned arithmetic on these bounded inputs; it is not a proof of equivalent contracts.

From the current repository root, with Bun, Clang, Python 3 and Git available (choose an allowed performance CPU instead of 4 if necessary):

```bash
set -euo pipefail
unset GRAIL_COMPILER GRAIL_ROOT GRAIL_CACHE_DIR
script="$PWD/docs/design/foundations-review/replay.py"
mkdir -p .work/canary
pin=$(mktemp -d "$PWD/.work/canary/foundations.XXXXXXXX")
git archive 93ec08f271351d5dd67d2c230306d76df078f669 compiler lib tools VERSION bench | tar -xf - -C "$pin"
(
  cd "$pin"
  compiler=$(bun tools/native.mjs build | tail -1)
  export GRAIL_CACHE_DIR="$pin/.work/probe-cache" SDL_AUDIODRIVER=dummy
  ulimit -s 8192
  python3 "$script" "$compiler" 4 > run.csv
)
echo "$pin/run.csv"
```

[First samples](samples.csv) · [rebuild and repeat](repeat.csv) · [replay and controls](replay.py). Each CSV contains 28 rows × 11 elapsed times in ms. One untimed warm-up round per family is excluded. Variant order is shuffled within each round with a fixed seed; compare the same column within a family. Each result must match the expected output. The stack-sensitive 31-block result is logged, not required to fail. The replay targets this revision; diagnostic assertions describe its behavior, not permanent design requirements. Both runs share one machine and seed, not independent hosts. Small differences are provisional.
