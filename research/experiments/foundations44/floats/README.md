# Numeric semantics: specify the bits and the reduction, not the optimization level

**Adopt strict binary32/64 with canonical arithmetic NaNs, lossless bit transport, explicit
single-round `mul_add`, and named reduction trees. No switch for ambient fast math.** Offer
relaxation only as operations with bounded permissions, outside deterministic code. Keep checked
integer arithmetic in *every* profile; extend it to SIMD and casts. Require separate evidence for
device arithmetic, not just layout. No [synthesis](../synthesis/README.md) reversal.

**Contain first:** safe `pool::reduce<f32>` sums four ones to **3.75** even with a fixed grain.
The input side of the same representation mismatch risks out-of-bounds reads (check only).
Performance does not require that risk or a global semantic waiver: a checked fixed-tree Grail
dot ran 6.2× faster than serial and within run noise of Clang fast math on this input.

## Reproduce

From repository root, Linux x86-64, 0.6.0 release (source `2d7da2a1`):

```sh
export GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler"
export GRAIL_HOME="$PWD" GRAIL_JOBS=2
python3 research/experiments/foundations44/floats/run.py
# same gates plus wall times
TIMINGS=1 python3 research/experiments/foundations44/floats/run.py
```

Python 3 stdlib. Fresh tempfile directory and private cache **per compiler invocation**. Optional
Rust, v3 benchmarks (Clang for C), DXC (`DXC`, cached 1.9.2609 or PATH) + `spirv-dis` skip if
missing; supported tools changing results fail. This pins *observations*, including bugs, not a
conformance test to keep green after repairs. All code is in [run.py](run.py); each source string
can also be saved as `p.grl`: `GRAIL_CACHE_DIR=$(mktemp -d) "$GRAIL" build p.grl -o p` in
scratch (insert flags after `build`, new cache each time). N = default native, L = `--release
--overflow=checked`, R = default `--release`. `BITS`: `./p ''`; `CAST`: `./p ''`, `./p x` through
`./p xxxx`; `ONES` and generated `POOL`: `GRAIL_WORKERS=1 ./p`, repeat with 4 and 8. Only
`check p.grl` for negative programs and suspect packed input. Runtime checked conversion failures
are legal programs with defined trap edges, not static rejections.

## Defect ledger and regression deltas

All **Y**, safe clients. `!` proposed 0.6.1 gate, severity as in synthesis. Rows name the exact
sources, current outputs and required flips. Hold controls below across profiles, cold/fresh/warm
and imported bodies. Document any temporary path-wide refusal; don't weaken an effect check.

ID | Gate | Severity | Witness → regression / containment
---|---|---|---
FP1 | ! | M risk | [packed input](run.py#L162-L164) `f32[]` of 64 ones → `par_map` to f64 checks. **Not executed.** Word loads from packed storage inferred below. Refuse unaudited packed inputs before codegen; after repair require all 64 outputs `1.0`, checked extents and sanitizer-clean reads.
FP2 | ! | W | [ONES](run.py#L151-L157) N/L every worker count prints range words `[0,0x3ff00000]` twice and sum `3.75`. Require four `0x3f800000` and `4`, or refuse packed results. Keep f64 controls. Not a scheduling race.
FP3 · S21 extension | ! | W/D | [CAST](run.py#L107-L133) `x`: `(arg.len()+255).u8()` traps N/L (`256 does not fit in u8`), **0** R. Trap all three; preserve `.wrap_u8()` → 0 and literal `256.u8()` E0015. Audit signed, unsigned and char boundaries separately.
FP4 | ! | W | [BITS](run.py#L55-L105) f32 `a=from_bits(0x7f800001)` direct `to_bits` unchanged, push/read and `splat(a).lane(0)` **0x7fc00001 N vs 0x7f800001 L**. No arithmetic. Preserve signaling bit through both copies or reject unsupported signaling input uniformly; test negative sign too. Keep quiet payload control.
FP5 | – | D/W | `BITS`: `f64::from_bits(0xfff8000000000021).to_bits()` gives `7ff8000000000000`, `exact_bits` gives original. f32 `to_bits` retains `7fc00021`; both scalar `.bits()` (f32 probed) and SIMD `.bits()` canonicalize by design. Correct “raw” wording now; unify exact bit APIs below. Not an accidental LLVM rewrite.
FP6 | – | D | `BITS` two qNaNs `b+c`, scalar and SIMD lane: N `7fc00021`, L `ffc00032` (also v3). Narrow book's unconditional bit parity now; canonical arithmetic in the new contract. Not a violation of the older payload exemption.
FP7 | – | P | [POOL](run.py#L135-L171) both f32 reducers with `@deterministic` refused (`rt_pop4_quiet`); same f64 accepted. After FP1–2 and callback/helper audit require both, reject clock/sync callbacks. This is not evidence of a race.
FP8 | – | D | [checking](run.py#L41-L52) `usize`/`isize` accepted and assignable to u64/i64 here despite “There is no” in Numbers. Resolve explicitly, don't infer pointer width on other targets.

**Why FP1–2.** [Pool](../../../../lib/pool.grl#L166-L191) maps u64 starts, reverses partials,
then pops and folds. In [native.grl](../../../../compiler/native.grl#L52181-L52221) `parallel_map`
uses `flat_bytes` (40992, arrays/records, else zero) both ways, not `narrow_code` (42339,
f32/u32/i32). [Runtime](../../../../compiler/runtime.grl#L5511-L5554) zero width means **word**:
read/write at `8*i`; nonzero means address/boxed record, not a scalar codec. `rt_parallel_mapw`
(5685) reserves words for results. The 64-bit widened representation of 1.0 is `3ff0000000000000`;
little-endian 4-byte reads see 0 then 1.875. This predicts the observed sum exactly, with no
rounding ambiguity. Conversely `rt_push4` (11701) initializes 4 bytes per value. Input index 32
starts beyond all 256 initialized bytes; index 63 needs bytes 504–511, potentially outside the
allocation (`rt_usable_bytes`, 1668: 12→28→60→124 elements, 496 bytes at 64 pushes). Source inference, not a crash or instrumented read. Don't just set width=4: pass
explicit storage/ABI codecs and checked byte counts. Audit bytes, signedness, all parallel
adapters, empty/odd/growing buffers and every tag/stride, including move/drop on failure. Keep
packed arrays; don't globally widen for this bug. Distinct from S10 shared-slice capabilities.

## Other controls on 0.6.0

* `BITS` N/L, baseline and `--cpu=x86-64-v3`: f32 `u=1+2⁻²³`, `v=1−2⁻²³`.
  Scalar `u*v-1` and vector `x*y+w` yield +0; vector `x.mul_add(y,w)` gives `a8800000`
  (−2⁻⁴⁶, exact residual). Smallest positive subnormal ×2 gives word 2. Just above a decimal
  midpoint rounds up (`3f800001`), as does u64 `2⁶³+2³⁹+1` to f32 (`5f000001`); going
  through binary64 first would lose that last bit. Negative zero equals positive, keeps sign
  on first-operand min tie (max with +0 first returns +0). One qNaN yields its partner in
  min/max, compares unordered and unequal to itself. `ls.sort()` on `[b,+0,c,-1,-0]` gives
  `[-1,+0,-0,b,c]`: [stable](../../../../lib/vecs.grl#L247) [NaNs-last](../../../../lib/order.grl#L14)
  with zero and NaN equivalence classes, not total order over encodings.
* [Numbers](../../../../book/chapters/numbers.md) overstates parity. [Scalar](../../../../lib/scalar.grl#L1074-L1110)
  and [SIMD lowering](../../../../compiler/native.grl#L57730-L57745) explain canonical reads;
  [LLVM](../../../../compiler/llvm.grl#L4404-L4427) can optimize away f32 widening/narrowing.
  A numeric conversion isn't a bit copy for sNaNs. [Typed IR](../../../../docs/design/typed-ir.md#L376)
  exempts intermediate NaN payloads, [SIMD oracle](../../../../tests/simd/oracle.grl#L17)
  ignores them, and [SIMD design Q1](../../../../docs/design/simd-layout-parallel-loops.md#L38)
  doesn't promise them. That doesn't settle *observable* encodings.
* `CAST` N/L/R: truncation **before** range check: −0.75→u8 0, −128.9→i8 −128, 255.9→u8
  255, predecessor of 2⁶⁴→u64 2⁶⁴−2048 and −2⁶³→i64 succeeds. `xx/xxx/xxxx`: qNaN→i32,
  256.0→u8, 2⁶⁴→u64 all SIGABRT (`runtime abort`; name offending cast instead). Vector
  `[NaN,1e30,-1e30,-2.9].i32()` gives `[0,MAX,MIN,-2]`; `i32x4` MAX+1 wraps even checked.
  Both are documented alternatives ([SIMD](../../../../docs/design/simd.md)), not new W bugs.
  `check` rejects mixed u32/u8 and u32/f64, u8 literal overflow, i128/u128, float wrap,
  scalar `mul_add` and `total_cmp` methods and `@no_panic` narrowing from u64/f32/f64.
* `POOL` f64 `[1e20,1,-1e20,1]` on N/L at 1/4/8 workers: grain 1 left fold gives 1,
  grain 2 gives +0. The f32x4 halving tree on these terms gives 2: `(0+2)+(1+3)` by index.
  This tests grouping, not all interleavings. [Concurrency](../concurrency/README.md#L54)
  already distinguished completion order. Worker invariance alone would miss FP2.

## What latitude buys

[Runner](run.py#L222-L260), Ryzen 9 7900X, Linux, Clang 23.1.5. Wall milliseconds per whole
process (including initialization, not build), median [min,max], five rotating trials after one
warm-up per variant. No isolation, no timing gate. Unmodified C `bench/{dot,xform}_f32.c`,
`-O3 -march=x86-64-v3` with `-ffp-contract=off`, `=on`, or `-ffast-math` respectively.
Grail L v3 `bench/dot_f32.grl` and two generated replacements of **dot only**, asserting equal
length multiple of 32, four f32x8 accumulators, `(a0+a2)+(a1+a3)` then `.sum()`, split or
explicitly fused. Same million-element inputs, 200 dot passes or 2,000 transforms.

Case | serial / off | tree / on | tree-fma / fast
---|---:|---:|---:
Grail dot | 127.14 [126.53,129.80] | 20.61 [19.17,22.66] | 19.02 [18.48,20.56]
C dot | 126.74 [124.52,131.06] | 165.99 [164.35,170.90] | 19.81 [19.10,21.95]
C transform | 158.50 [155.17,159.23] | 160.16 [151.57,173.72] | 159.81 [155.05,161.26]

All dot totals 150009675; transform 432496433.3125285 (parsed binary64). Not an equivalence
proof: dot inputs use exact small dyadics. `objdump -d` spot check: contraction enabled scalar
`vfmadd…ss` in dot and packed `vfmadd…ps` in transform. A serial dependency can make fusion
**slower** (31% here); fast math buys 6.4× on dot but no clear transform win. Changing the
reduction explicitly gets comparable throughput; the fused tree's small advantage is uncertain.
Not a Grail fast-math flag measurement; LLVM reassociation, vectorization and other relaxations
are confounded in the C fast variant. See also [lowering](../lowering/README.md): changing IR
size isn't evidence for changing arithmetic.

### Rival decisions on these programs

* [Rust](https://doc.rust-lang.org/std/primitive.f32.html) (`rustc 1.98 -O`, [run](run.py#L177)):
  same split/fused witness, `NaN as i32` 0 and `256.0 as u8` 255, `total_cmp` sorts
  `[c,-1,-0,+0,b]`. Adopt its explicit FMA and total comparator, not silent saturation
  or arithmetic NaN latitude for reproducible code. [Zig 0.14](https://ziglang.org/documentation/0.14.1/#setFloatMode)
  strict vs lexical optimized permits a local speed choice, but optimized assumptions about
  NaNs, infinities and signed zero invalidate `BITS`; invalid `@intFromFloat` is not a safe
  failure API in unchecked modes.
* [Clang C/C++](https://clang.llvm.org/docs/UsersManual.html#controlling-floating-point-behavior)
  `on` allows contraction within expressions, `fast` across statements; neither expresses
  “must fuse this operation”. C float-to-int overflow isn't a portable saturation rule.
  [Julia](https://docs.julialang.org/en/v1/base/math/) separates `fma` from `muladd`
  (fusion permitted); `Int(1.5)` raises InexactError, `trunc(Int,1.5)` spells rounding.
  Prefer named operations to `@fastmath` (even `isnan` becomes unreliable) and exceptions.
* [WGSL](https://www.w3.org/TR/WGSL/#floating-point-evaluation) permits flushing in specified
  operations, finite-math assumptions at runtime and non-fused `fma`; not a host oracle.
  [HLSL precise](https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/dx-graphics-hlsl-variable-syntax)
  constrains contributors, not [WaveActiveSum order](https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/waveallsum).
  [DXC probe](run.py#L196-L220), cached 1.9.2609 `cs_6_2 -O3`: precise `x*y+z` stays
  `fmul`/`fadd` in DXIL and `OpFMul`/`OpFAdd` with two NoContraction decorations in Vulkan
  1.2 SPIR-V; no DenormPreserve mode. Both retain wave reduction. Absence of a requested
  mode is **not** evidence of actual flushing. No dispatch; Zig, Julia, WGSL and C++ are
  specification comparisons, not measured runs.

## Proposed contract (not 0.6.0)

1. **No ambient FP state.** IEEE binary32 and binary64, RNE, gradual underflow, exceptions
   masked with no observable flags, one destination rounding per primitive `+ - * / sqrt`,
   `mul_add` rounds exactly once (scalar **and** lanes), no excess precision, reassociation,
   reciprocal substitution or implicit contraction. Preserve signed zeros including division
   to signed infinity, `sqrt(-0)`, and cancellation to +0 under RNE. `round` remains halfway
   away; name ties-even separately. Comparisons ordered except `!=`; min/max take the number
   on one NaN and first on ties. Decimal literal→destination directly, shortest round-trip
   finite display including −0, `NaN` text never a payload codec. CTFE, specialization,
   vector fallback and constant folding must use these semantics, not host `double` shortcuts.
2. **All bit patterns valid.** `to_bits/from_bits` are exact inverses, including SIMD, sign
   and signaling payloads. Remove competing aliases; offer `canonical_bits` separately. Copies,
   bit casts, `select`, shuffle, sign operations (negation flips, abs clears) are bit operations,
   not arithmetic. Use native-width SSA/packed storage or integer transport, never an FP widen
   for a bit copy. NaN results of arithmetic, rounding and FP format conversions (including
   two-NaN min/max) are `7fc00000`/`7ff8000000000000`, including invalid operations. This
   deliberately tightens Q1: unobservable payload freedom ceases to be free when a program
   serializes, sorts or branches on bits. Insert a compare/select where necessary, not LLVM
   `nnan`; sink through payload-insensitive ops only with a proof (sign operations, raw store,
   return, FFI and bit observation matter). A payload-sensitive user transports words, never
   uses arithmetic to propagate tags. Benchmark the overhead separately; today's tree numbers
   **exclude** that change.
3. **Sorting.** No ordinary float `Ord`/hashable equality derived from `==`. Supply stable
   `sort_numeric` (current NaNs-last equivalence classes; pair with normalized zero and NaN
   hashes) and `total_cmp`/`Total<F>` for lossless deterministic keys. For IEEE encodings here
   sort unsigned `bits XOR (negative ? all_ones : sign_bit)`; reverse negative payloads,
   negative NaNs first, −0 before +0, positive NaNs last. Wrapper equality/hash use all bits.
4. **Conversions encode loss.** Keep unsigned/signed 8/16/32/64, two's complement, u64
   default count/index, contextual literals range-checked, no implicit sign/width/FP mixing.
   Drop size aliases, use explicit checked target-size conversion at ABI/allocator boundaries;
   defer 128 until multiword arithmetic and ABI evidence. Integer ops including vector ops and
   horizontal sums check each intermediate (bad count, zero divisor, signed MIN/−1 included);
   report first bad lane in specified stage/index order. Name wrapping operations for modular
   math; atomic checked RMW returns None without writing per synthesis. Keep `.u8()` etc.
   trapping on unrepresentable integer; `try_u8` returns `Result` for recoverable conversion;
   explicit `wrap_u8` for integer low bits. Float→integer: spell `trunc_i32` (trap),
   `try_trunc_i32` or `sat_trunc_i32` (NaN 0, clamp infinities). Same lane rules; fallible
   vector form reports lane errors by mask in the error payload. Check truncated finite value
   against exact powers `[−2^(w−1),2^(w−1))` or `[0,2^w)` before converting; never compare
   to rounded `MAX` or let LLVM poison reach a use. Integer→FP/FP narrowing: `round_f32`
   etc., RNE, overflow to signed infinity; `try_exact` rejects value loss without a trapping
   roundtrip (integer significant bits/exponent, FP signed-zero and finite roundtrip, reject
   NaN). Widenings remain short. Preserve explicit checked `char` scalar validation.
5. **Reduction shape is an input.** Plain loops fold in source order; SIMD `.sum` uses halves
   recursively. Add library `dot_tree32` and `dot_tree32_fma`: start 32 positive zeros,
   update partial `i mod 32` in input order, no operation for absent tail terms, halve 32→16
   through 1. Never substitute for scalar `dot`. Pool deterministic variant fixes grain,
   contiguous leaves, ordered left fold from the supplied seed even with one worker, empty
   returns seed. Lowest failing index, drain first, no clock/sync/relaxed callbacks or cleanup
   as in [concurrency](../concurrency/README.md). No invariance to changing grain or tree.
6. **Opt-in speed.** Ship explicit trees/FMA first. Trial `relaxed::mad` (either exact fused
   or strict split) and `relaxed::sum` (any binary tree over those leaves once, no invented
   padding, +0 on empty), not arbitrary LLVM `fast`. Documented result set includes possible
   overflow, underflow and NaN, not an epsilon promise. No invalid values, assumptions of
   finiteness, ignored checks or crossing calls. Keep FTZ/DAZ out of these; only a separately
   named device profile can flush. Reject these operations under `@deterministic`, stronger
   than the same-executable/environment [effects](../../../../docs/design/effects.md#L22)
   rule, since otherwise a deterministic pool could change tree with worker count. Add one
   inferred `numeric_variation` bit to invocation/cleanup summaries, including erased callbacks,
   unknown = top; not a dynamic FP context, type parameter or new handler. No proof-based
   inference of associativity. Defer approximate reciprocal/transcendental intrinsics without
   per-operation error bounds and adversarial tests.

### Boundaries, cost and falsifiers

* **Hosts/FFI/async.** Guarantee identical operation bits for the strict core across supported
  CPUs and CTFE with identical types, inputs, tree and code path, not for arbitrary programs
  using feature tests, target layouts or libm. `@deterministic` still isn't whole-program
  cross-target certification. Version transcendental implementations and error contracts;
  keep target-dependent math out of portable claims (see [integers](../../../../docs/design/integers.md)
  on `pow` and trig limits). Initialize and verify FP control on each worker, callback entry
  and takeover. Require an audited C preservation contract or save/install/restore at the
  boundary; no suspension with foreign control state. Test altered rounding, FTZ/DAZ,
  exceptions, signed zeros and signaling payloads across FFI, task switches and worker pools.
* **GPU.** Keep [offline HLSL/DXC](../gpu/README.md) and B11. Default device results are
  target-specific. For a portable claim, bind a numeric manifest **per binary/permutation**
  to the wire schema: precision, operations, rounding/error, denorms, sign/NaN behavior,
  contraction, logical tree, barriers, compiler flags, driver capabilities. Verify binary and
  device support, not `precise` alone. Refuse missing evidence; use integer wire bits for raw
  NaNs. Start with fixed-index shared-memory adds (barrier per stage, multi-dispatch if
  needed), not wave sums or unordered float atomics. Verify safety checks independently of
  FP variation; require checked-integer proof or failure buffer. Fence and compare adversarial
  readbacks on Vulkan and D3D12, multiple wave sizes, against exact host bits before timing;
  unsupported divide/sqrt/FMA/denorm behavior requires emulation or no strict path. No GPU
  speed, correctness or non-x86 execution claim here.
* **Cost.** Zero annotations for ordinary arithmetic; one operation/tree name at changed
  sites. Compile: local opcode/type checks, effect bit propagated by existing fixed point,
  constant rounding and target legalization, no whole-loop associativity analysis. Include
  numeric summaries, literal bits, rounding rules, tree, target features and providers in
  [definition-store](../blood/README.md) identities and agent review diffs. Codegen complexity
  is real: exact conversion, NaN materialization, software FMA without hardware, checked SIMD
  overflow masks and ordered traps. Validate [range facts](../witness/README.md) per lane
  before removing guards. Runtime costs also include fixed-tree registers/tails, GPU barriers,
  possible software denorms and FFI state guards. No measured compiler delta for a proposed
  checker. Compare clean builds and warm p50/p95, text, throughput and exceptional paths
  against checked control before adoption, including scalar, SIMD, NaN-heavy and subnormal
  data. Preserve the synthesis warm-check gate; don't specialize generics just to prove quiet.
* **Stop conditions.** Any finite mismatch, wrong zero sign, lost transported bit, checked
  cast bypass, tree drift or worker-dependent strict output vetoes that implementation.
  Re-run FP1–8 with inverted expectations after repair, all lengths around SIMD boundaries,
  all worker counts/grains under test and independent integer/rational IEEE oracles on each
  supported target. A payload-only compiler change can invalidate this snapshot without
  violating Q1. If canonicalization dominates even after observation-based sinking, compare
  a separate explicit canonical portable boundary to unconditional strict arithmetic before
  relaxing it. Defer even the named relaxed API unless repeated isolated results beat fixed
  trees outside noise on real workloads within caller error budgets. Neither equal totals
  nor these small edge sets prove IEEE conformance or reproducibility.
