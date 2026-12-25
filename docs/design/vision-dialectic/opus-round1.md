# Grail after 0.9: independent Round 1 memo

Author: vision-dialectic/r1c (Opus). Blind: I did not open `neon-round1.md` or `agent-tools-plan.md`.
No project repo was edited. Scratch work is in `/tmp/vision-dialectic/opus-scratch/`.

Labels: **[M]** measured by me in this session, **[R]** read in the repos or their result files,
**[H]** hypothesis with a stated test, **[J]** design judgement. LOC figures for future work are my estimates.

---

## 0. The position in one page

1. **Rework the prover; don't freeze it. But stop improving the one we have.** Its problem is where it
   sits: it tracks *names and tokens*, not *values*. Half the checks it leaves behind are trivial once each
   value has an identity.
2. **The same missing representation costs us in three places.** Slices are re-read from memory through
   integer-to-pointer casts, so (a) the prover can't see that a length didn't change, (b) LLVM can't either,
   and (c) some ordinary loops run 6x to 14x slower than C. One value-based IR addresses all three.
3. **Don't sell the prover as speed.** A perfect prover is worth about 3% on our benchmark suite and about 5% on
   Mothership's SIMD path. The large run-time wins are alias facts and slice layout, and the first one
   looks like a fix of tens of lines.
4. **Don't sell it as the cure for app bugs either.** Traps, overflows and bad indices are about 2% of
   bug-like commits. Stalls, state ordering, capacity, units and parity are each about 4 times larger or more.
5. **What can make Grail stand out** is a combination no rival ships together today: transitive real-time guarantees
   declared at *roots* (audio callback, frame, event loop), replayable concurrency in the normal test runner,
   contracts that are proved where written, C-class loops, and fast verdicts for agents.

Recommendation: **Direction A, "one value graph", in gated waves**, starting with cheap wins that stand on their
own, then a value-based prover run in shadow mode over the MIR that already exists. If its first gate
fails, fall back to Direction B and freeze the prover for good.

---

## 1. Verified observations

### 1.1 What the checks cost at run time [M]

I replaced Grail's trap calls with `unreachable` in the lifted LLVM IR: the best any prover could do.
Release, x86-64-v3, best of 5 interleaved, identical outputs. Runtime-module checks stayed in.

| Workload | Cycles with no checks / today |
|---|---|
| Suite A geomean | **0.970** (instructions 0.913) |
| - `iterchain` | 0.677 |
| - everything else, geomean | about 0.995 |
| Mothership `bench_exec`, SIMD executor (`src/dsp_core`), best of 3 | 0.95 (0.91-0.95 by round) |
| Mothership `bench_exec`, scalar reference path, best of 3 | 0.82 (0.75-0.83 by round) |
| DAW-12 kernels, repo figure [R] | 1.52-1.54x faster already, from checks removed so far |

So checks matter in scalar float loops and iterator chains, and barely elsewhere.

### 1.2 Where run time really goes: missing alias facts [M]

Grail against C twins (clang -O3, same flags, same output):

| Shape | Grail / C cycles |
|---|---|
| Slice parameters, 2-8 arrays, all element types | 0.94-1.06 |
| Array of structs update (particles) | 1.06 |
| Enum bytecode VM | **0.60 (Grail wins)** |
| Biquad filter over a struct | **0.65 (Grail wins)** |
| Struct holding `[]f64`, `[]u64`, `[]u8` | 0.95-1.07 (u8 beats C by far) |
| Struct holding `[]f32` or `[]u32` | **6.1-7.8** |
| 9 `[f32]` slice parameters (position/velocity/acceleration) | **10.1** |
| 12 `[f32]` slice parameters | **9.9** |
| Indexed gather through `[]u32` | 1.9 |
| `[][]f32` stencil | **14.4** (9.5 with every check removed) |

Cause, confirmed: 4-byte element loads and stores reach LLVM without the `grail element` alias tag that 8-byte and
1-byte ones get. LLVM must assume each `f32` store may overwrite a vector header, so it reloads every data
pointer per element and never vectorizes. With few slice parameters it probably survives on run-time overlap checks **[H]**.
**Adding only that tag** in a scratch wrapper:

| Kernel | Today (Mcycles) | With tag | C |
|---|---|---|---|
| struct, 1 pair of `[]f32` | 167 | **22** | 22 |
| struct, 3 pairs | 545 | **73** | 74 |
| struct, 6 pairs | 1145 | **188** | 161 |
| 9-slice integrate | 4176 | **510** | 410 |

Outputs were identical. The tag does not fix the nested stencil; that needs header loads hoisted or slices by value.
Exposure: Abundance declares 898 `f32[]` and 303 `u32[]`/`i32[]` struct fields; Mothership 31 `f32[]` (grep count).
Relevant code: `tag_element` and `eptrs` in `compiler/llvm.grl`.

### 1.3 What the prover misses [M]

**Random checks in Borg.** Seeded sample of 60 of 9,452 residual index, overflow and divide sites (`.work/canary/checks`),
read by hand:

| What would discharge it | Count |
|---|---|
| Value identity plus the guard already in the code, or simple loop induction. No annotation | **35 (58%, 95% CI 46-70%)** |
| A summary of a callee ("does not shrink `sessions`") | 5 |
| Knowing where an index came from (`si`, `di` handles) | 6 |
| A numeric bound on outside data (timestamps, config, counters) | 5 |
| A struct invariant (`tx_off <= tx.len()`) | 4 |
| Caller precondition, or a result fact from FFI/decoder | 4 |
| Unclear | 1 |

Examples it leaves in: `for cp in customs`, `if mcp_auth.len() > 0 { mcp_auth[0] }`, `while i > 0 { i -= 1 }`,
`if ey > sy { ey - sy }`, `self.x[i].b` straight after `self.x[i].a`.

**Random functions.** 26 small functions drawn from the three apps (seed 20261225, simple signatures, no calls):
`$no_panic` proves **7 of 26**. This matches Phase 7's blind draws (1/5, then 1/5) [R]. Of the 19 failures:

- **9 are provable as written.** Worst case: `if src.len() < 2 || src[0] != v { return 0; }` fails with
  "could not prove `0 < src.len()`". So does `if a.len() != b.len() { return } for i, x in a { b[i] }`.
- **9 need a caller precondition**, such as `at + 4 <= bytes.len()` in little-endian readers.
- **1 is a real latent trap**: `fill` in Borg's `rt_daemon.grl` underflows on an empty `dst`. The 60-site sample
  found another: `read_block_page` in `rt_durable.grl` reads `back[back.len() - 1]` when `max == 0`.

**LLVM as a second opinion.** `opt -O2` over the 74 modules of Borg's main binary (release build) removes **35.6%** of the
distinct check sites Grail left (7,589 to 4,889; a different count from the 9,452 above, which covers all five binaries). That is a floor, because LLVM is handicapped by our lowering. For
`if len < 2 || src[0]`, Grail reads the length once as a tagged load, then again through
`ptrtoint -> add 8 -> inttoptr -> load, align 1, untagged`. Neither prover sees the same value.

### 1.4 Current machinery [R]

- `native.grl` parses and emits in one pass; there is no expression tree. The prover is 218 `pv_*` functions
  (8,412 lines) holding facts as strings and killing them by name. `validate.grl` (7,885 lines) re-reads tokens.
- A MIR exists (`mir.grl`, `mir_bridge.grl`, `native_mir.grl`: 6,278 lines) with mem2reg, SCCP and a check pass. On six
  benchmarks it lowered 96-100% of functions [M]. As a *code generator* it is far behind: `sort` took 11.4 s against
  0.92 s [M]. It mirrors the text path instead of replacing it.
- Blood already works this way: an SSA verifier with numeric domains, a separate check mode, fail-closed proof
  claims, and no SMT in the compiler (`compiler/prove/README.md`). **On prover architecture we are behind Blood.**

### 1.5 Compile speed [M]

Release+PGO compiler from Dec 22, standard modules warm, one job, syn4000 (116k lines):

| | Instructions | Wall | Largest shares |
|---|---|---|---|
| Cold check | 13.6 G | 0.91 s | **alloc, drop, copy: 58%**; interface and hashing 11%; prover + validator 2.5% |
| Cold build | 31.6 G | 2.62 s | **optimize, re-parse and assemble text: 54%**; alloc, drop, copy 26% |

The packet's 27.0 G and 76.2 G come from a different setup, so the two sets aren't comparable. Rivals, from the repo file's
setup [R]: Zig 3.3 G check and 17.5 G build, C 4.1 G check, Rust 20.3 G check. Re-run all of them side by side before
claiming parity with anyone.

### 1.6 What the apps use, and what breaks [M]

- `$no_alloc` / `$no_block` / `$no_panic`: **Mothership 2,523 / 548 / 41. Borg 0. Abundance 0.** Older `@` spellings: also 0.
- `requires`/`ensures`: no real uses found in any of the three apps.
- Keyword counts over 964 bug-like commits (rough; one commit can match several rows):

| Class | Mothership | Borg | Abundance | Total |
|---|---|---|---|---|
| Trap, overflow, cast, index | 1 | 3 | 14 | **18 (1.9%)** |
| Stall or block on the wrong thread | 3 | 12 | 66 | 81 |
| State, ordering, protocol | 3 | 13 | 71 | 87 |
| Capacity, exhaustion, eviction | 1 | 5 | 61 | 67 |
| Units, coordinates, rates | 4 | 1 | 81 | 86 |
| Determinism, replay, parity | 3 | 4 | 189 | 196 (inflated by porting work) |
| Layout, ABI, GPU sync | 1 | 1 | 25 | 27 |
| Allocation in a hot path | **10** | 0 | 3 | 13 |

Mothership's largest class is the one `$no_alloc` targets, and Mothership is the app that uses it.

### 1.7 Hypotheses

- **H1.** Over the MIR, a value-based prover reaches at least 15/26 on this sample with no annotations. Test: Gate 1.
- **H2.** Interned names and arenas for compiler temporaries cut a cold check to 8 G or less. Test: Gate C.
- **H3.** Most Borg and Abundance stalls sit below a small number of roots, so root-level `$no_block` finds them cheaply.
  Test: annotate one root each and count true findings.
- **H4.** Passing slices as `(ptr, len)` brings the nested stencil to 1.5x C or better. Test: a hand-lowered twin.

---

## 2. Real utility and differentiation

### 2.1 What each project needs [J, from 1.6]

| Project | What Grail does for it now | Best next step |
|---|---|---|
| **Mothership** | Real-time safety checked through every call: the one place effects are used at scale | Prove the audio callback `$no_panic`; scalar DSP gains |
| **Abundance** | Speed and C interop | Fix the `f32` cliff; a "frame thread never blocks" root; replayable simulation for parity |
| **Borg** | One static binary, fast builds | An "event loop never blocks" root; seeded, faulted runs of the daemon protocol |
| **Future domains** | Audio plugins, robotics control, trading, inference servers, edge WASM | Same pattern: hard latency roots plus C-class loops |

### 2.2 Against the alternatives

Blood is from its repo; the rest is general knowledge, not checked here.

| Language | Stronger than us | Where Grail can win |
|---|---|---|
| Rust | Ecosystem, borrow-checker maturity | Transitive no-alloc/no-block/no-panic, compile speed, schedule replay built in |
| Zig | Compile speed, simplicity | Memory safety, checked effects |
| C++ | Libraries, tools. Clang now has non-blocking function checks, so effects alone won't stay unique | Safety by default; one coherent system |
| Go | Tooling, simplicity | No GC pauses, checked latency roots |
| **Blood** | **SSA prover, verification library, services as effects** | Real-time effects proven on a shipped DAW, native speed, three demanding apps as proof |
| Mojo | GPU and Python reach | Systems and app code; stable semantics |
| SPARK, Verus | Deep functional proofs | Far lower annotation burden; whole apps |
| Koka | Effect theory | Production latency, C interop |

**The position [J]:** *Declare what a thread must never do. The compiler checks every call below it, tells an agent
exactly which call breaks it, and runs as fast as C.*

### 2.3 Traps to avoid [J]

- Whole-app `$no_panic` campaigns. That is the 2% bug class.
- SMT in the everyday compile: timeouts and version drift become build failures.
- Dependent or inferred refinement types. No app has written one contract yet.
- Another IR that *mirrors* the text path. The current MIR shows how that ends.
- Claiming "proved" where a runtime check remains. Reports must count the two separately.
- New syntax before existing guards in ordinary code are understood.

---

## 3. Rearchitecting the prover, `ensures`, refinements and validator

### 3.1 Design

**One semantic form.** Each function lowers to typed SSA MIR. Slices, strings, options and results are multi-word values,
not pointers to headers. Checks are explicit instructions with the existing site id:

```
%v = param slice<u8>            // two values: %v.ptr, %v.len
%c = check.index %i, %v.len     site=17
%x = load.elem %v.ptr[%i]       after %c
```

**Memory facts by borrow, not by name.** A vector header read through `&mut self.sessions` is versioned. A write kills it
only if it can reach the same path. Exclusive borrows rule out the rest. A call kills only what its summary says it may
write.

**Analysis, in this order, all deterministic with fixed step budgets:**
1. Copy and constant propagation, intervals, known bits, type ranges (`len < 2^57`).
2. Difference bounds with branch facts attached to values, solved on demand per check (the ABCD approach).
   Handles `||`, `&&`, early return, bool locals and `n := v.len()` without special cases.
3. Loop induction for affine counters, using guards as candidate invariants.
4. Small linear combinations with recorded multipliers: `start < s - k + 1` and `j < k` give `start + j < s`.

**Certificates and a separate checker.** Each removal records the facts used, the edges they hold on and the multipliers.
The checker shares no code with the solver. It **re-extracts every premise from the MIR**, which keeps the earlier
signed-off rule, and only then allows the removal. Target: about 1,000 lines instead of 7,885.

**One honest report.** `checks.json` lists each site as `proved`, `checked` or `refused`, with the smallest missing fact in
source terms and an edit an agent can apply: "needs `at + 4 <= bytes.len()`; add `requires at + 4 <= bytes.len()`".

### 3.2 Contracts

- **`requires`** stays: the caller proves it or checks it. This is where 9 of my 26 functions need help.
- **`ensures`** stays, with a job. On a `pub` function it is written, visible in the interface, proved or checked at return,
  and callers may rely on it. The menu starts small: `Some(i)` implies `i < self.xs.len()`; `result <= v.len()`;
  "does not shrink `self.xs`".
- **Private functions get those summaries inferred** inside their module. Never for `pub`, so a body edit cannot silently change
  an API and a caller never needs a callee's body. Both earlier rules hold.
- **Struct invariants** (`invariant tx_off <= tx.len()`), assumed on entry and proved on exit of public methods. Only after
  Wave 2, and only if the data still shows demand: 4 of 60 sites isn't enough yet.
- **Delete `$strict`** (no app uses). `$no_panic` plus `requires` already says it.
- **Handles and outside numbers** are better served by library types: `Id<Session>`, and time types with saturating
  arithmetic. The typed id stops wrong-index bugs; it does not promise check removal.

### 3.3 What it unlocks

- Leaf code in audio, render and parsers that is proved panic-free.
- Contract violations at call sites as compile errors, with the missing fact. That is direct feedback for agents.
- Vectorization where a check was the last extra exit from the loop. Removing checks alone takes the nested stencil from
  14.4x to 9.5x C; the layout fix has to do the rest.
- The same value facts feed alias information, both backends, hover text and dead-branch warnings.
- About 16,000 lines deleted once the old prover and token validator go.

### 3.4 Limits

- Products such as `dark[line * n + i]` need a `requires` or a hint; there is no general nonlinear solver.
- Nothing about termination, floating-point accuracy, cross-thread protocols or heap shapes.
- FFI results are trusted claims, listed as such.
- **New trust:** the lowering from source to MIR joins the trusted base. Today's validator reads tokens, so it catches some
  front-end mistakes the new one wouldn't. Keep it in shadow for a full release, and run a MIR interpreter against
  native output on the corpus.

---

## 4. Remaining leaps

**Run time**

| Leap | Evidence | Cost and risk |
|---|---|---|
| Tag 4-byte element accesses | 6-8x on common struct-of-vectors loops [M] | tens of lines; alias bugs are severe, so keep allocator internals excluded |
| Slices by value; hoist header loads | nested stencil 14.4x C; duplicated length loads [M] | 3-5k lines; ABI change |
| Hoist checks out of loops | scalar DSP path about 20% [M] | 0.5-1k lines after the MIR prover |
| `noalias` from exclusive borrows | C `restrict` gains about 15% on 9 slices [M] | small, but only after the `rt_free` and allocator gate |
| Nested fork-join from the main thread | fib(32) 3.9 ms against rayon's 0.86 ms [R] | low priority: frame median and p99 already beat rayon [R] |

**Compile speed**

| Leap | Evidence | Target gate |
|---|---|---|
| Arenas and interned ids in the compiler | 58% of check work is alloc, drop, copy | cold check 8 G or less (from 13.6) |
| Machine code straight from MIR; no text round trip | 54% of build work is text | cold build 17.5 G or less (from 31.6), then a side-by-side run against Zig |
| Incremental build per function | docs: an edited build still regenerates the module's text | one-function edit costs 5% of that module's cold build or less |

---

## 5. Directions, recommendation, tests

### Direction A: one value graph (recommended)
Typed SSA becomes the single source for checks, contracts, alias facts and, in the end, code generation.
**For:** one investment fixes the prover, the cliffs and the text pipeline, and lets us delete about 30k lines over time.
**Against:** the largest change, and a wrong alias or range fact miscompiles programs silently.

### Direction B: take the wins, freeze the prover
Tag fix, compiler arenas, `$no_block` roots, seeded I/O tests, libraries. Keep today's prover as is.
**For:** lowest risk, and it targets the largest bug classes. **Against:** `$no_panic` keeps failing on trivial code, which
teaches agents to ignore it, and Blood stays ahead. This is the fallback, not a bad outcome.

### Direction C: offline proofs
SMT or Lean in CI, with certificates cached and checked by the compiler.
**For:** real proofs for codecs, allocators and protocols. **Against:** no app has written a contract, so there's nothing
to prove yet; external tools enter the workflow. Revisit when at least 20 real contracts exist that A can't prove.

### Recommendation: A, in waves that each pay for themselves

| Wave | Work | Est. LOC, risk | Gate (stop if missed) |
|---|---|---|---|
| **0** | Tag 4-byte elements. Add a standing C-twin suite: 5 element types, struct, slice, nested and gather shapes | 150-400, low-medium | struct and slice shapes at most 1.25x C; Suite A no slower; alias stress tests green |
| **0b** (parallel) | Root effects: put `$no_block` on Borg's event loop and Abundance's frame; report offending paths, worst first | 0.3-1k, low | at least 5 real blocking calls found across both |
| **0c** (parallel) | Extend the existing seeded scheduler (`GRAIL_TEST_SCHED_SEED`, virtual time) to file, network and process I/O through fakes; run Borg's daemon under it | 1.5-3k, medium | reproduces 2 known past ordering bugs from a seed |
| **1** | Slices as value pairs *in the MIR only*, site ids, new solver and checker in **shadow mode**. Code generation unchanged | 4-6k, medium | **Gate 1 below** |
| **2** | Switch over; delete `pv_*` and `validate.grl`; in-module summaries; `ensures` menu; fix suggestions | +2-3k, -16k, medium | Borg sites at half of today or fewer with no app edits; 80% of suggested edits compile |
| **3** | Slices by value in the ABI, header hoisting, then `noalias` | 3-5k, high | nested stencil at most 1.5x C; typed twins win 1.25x on 3 of 5 kernels, **measured after Wave 0** |
| **4** | Development backend from MIR; retire the text optimizer path (`optimize.grl`, `ir.grl`: 14.3k lines) | 15-20k changed, high | build 17.5 G or less; run time within 5% of today |
| **C** (any time) | Compiler arenas and interned ids | 2-4k changed, medium | cold check 8 G or less |

Wave 3 re-measures its twins after Wave 0 on purpose: otherwise the IR gets credit for a win the tag already delivered.
The earlier gate on unboxed `Vec` and `string` (1.3x on 2 of 3) stands unchanged.

**Gate 1, the decision point.** All four must hold, in shadow mode:
1. At least 15/26 on my sample, **and** at least 50% on 26 functions from a new seed drawn after the code is frozen.
2. Borg's distinct sites fall from 7,589 to 4,500 or fewer with no source edits. LLVM alone reaches 4,889.
3. Every attack in the existing suites is rejected, plus deliberate bugs planted in the solver: the checker catches all of them.
4. No more than 5% extra instructions on a syn4000 cold check.

### Failure modes

| Failure | Guard |
|---|---|
| Unsound alias or range fact miscompiles an app | Shadow mode, independent checker, C twins, a flag to turn off each fact type |
| MIR and text path disagree while both exist | Differential runs over the corpus; put a hard deletion date for the old path in the wave plan |
| Another round of per-idiom patches | A missed idiom may only be fixed by a general rule; no per-idiom pattern code |
| Better proofs, same number of app bugs | Expected from 1.6. That's why 0b and 0c run in parallel |
| Waves 3-4 take over the roadmap | Each wave ships alone; stopping after Wave 2 is a success |

### What would change my mind

- Gate 1 scores under 12/26, or removes fewer than 20% of Borg's sites: the representation theory is wrong. Take Direction B.
- After Wave 0, app-level profiles show under 5% left to gain: skip Wave 3's ABI change.
- Blood proves 20 or more of the same 26 functions translated: we reach parity and compete elsewhere.
- Agents' time goes mostly to launching apps and running tests, not compiling: put 0c and test selection ahead of Wave 4.
- Root annotations in 0b find nothing real: effects are an audio feature, and the positioning in 2.2 needs rethinking.

### Falsifiable tests, cheapest first

1. **Tag fix** in the real compiler: `[]f32` struct loops within 1.25x of C. I expect 1.0-1.2x.
2. **Nested stencil** hand-lowered with slices by value: expect 1.5x C or better. If not, H4 is wrong.
3. **One root:** `$no_block` on Borg's event loop. Expect at least 3 real findings.
4. **Shadow prover on 60 known sites:** expect at least 30 of the 35 I marked as free.
5. **Fresh blind draw** after freeze: at least 13/26.
6. **Rival check:** the same 26 functions in Blood and in Verus with default settings.

---

## Appendix: how to check this

- Scratch: `/tmp/vision-dialectic/opus-scratch/`. `clangwrap.py` (`WRAP_MODE=none|checks|all|tag`), `cmpA.py`, `psample.py` (profiler),
  `llprove.py` (LLVM as prover), `unseen.py 20261225` and `unsrun.py` (26-function draw), `alias/` and `shapes/` (C twins), `moth*` (DSP).
- Compilers: `5a9420581720cc8693e2d3a0/grail` for run-time work, `aed83e124814e7b15abfb35b/grail-release` for profiles.
- Machine: i9-14900HX, P-cores, performance counters. It was shared, so treat single-run differences under 5% as noise.
- Weakest evidence here: commit classes are keyword matches; the 60 sites were classified by one reader; the 26 functions were
  filtered to simple signatures, which favours any prover. The kernel twins are small and say nothing yet about whole-app frame time.
