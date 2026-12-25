# SIMD types: the decision record

Status: S1-S4 built. S5 and S6 approved and staged below. This supersedes the
SIMD parts of `simd-layout-parallel-loops.md` where they differ (marked), and the
pre-design note of the same name from commit ac15c72.

## The decisions

The director approved these on 2026-11-17. The four marked ⚠ change earlier decisions.

- **Types.** `f32x4` `f32x8` `f64x2` `f64x4` `i32x4` `i32x8` are built in (S1). `u8x16` `u8x32`
  `u32x4` `i64x2` come in S2. Masks `m32x4` `m32x8` `m64x2` `m64x4` (and `m8x16` `m8x32` in S2) are
  the result of a comparison.
  - A vector is a plain value. It is Copy, has no drop, and is a frame aggregate of 16 or 32 bytes
    with its lanes packed.
  - `align_of` is the element's, so `[f32x4; N]` overlays `[f32; 4N]`.
  - The 256-bit types exist on every target. A 128-bit-only target computes them as two halves.
- **Arrays are storage; vectors are values** (`fixed-arrays.md` §6). Getting lanes in and out is
  explicit:
  - `T::load(src, i)` and `v.store(dst, i)` take a slice (`&[T]`, `&mut [T]`) or an array reference
    (`&[T; N]`, `&mut [T; N]`).
  - Unless [proved in range](#proving-a-whole-vector), there is one bounds check per vector: the last lane's index is checked as `src[i + lanes - 1]`
    would be. An `i` so large that the sum wraps fails the same check.
  - A vector of elements (`T[]`) is reached through `&v[:]`.
- **⚠ Aligned loads** (supersedes §2.1, "no aligned form"). `load_aligned`/`store_aligned` exist
  from S2 as a checked contract: one test and branch, and a misaligned address aborts with the
  address. It is never undefined behaviour.
- **Operations** (S1):
  - lane-wise `+ - * /` on floats, checked `+ - *` on integers, `& | ^` on integers and masks;
  - `min`/`max`;
  - compares `eq ne lt le gt ge` returning masks;
  - `mask.select(a, b)`, `mask.any()`, `mask.all()`, `mask.not()`;
  - `splat`, `new(lanes...)`, `lane(K)` with K a literal;
  - `sum`.
  - S2 adds shuffles, swizzles, conversions, `bits()`, and mask construction from bits.
  - A comparison operator on vectors is an error naming the method. A lane-wise compare is a mask,
    and `a < b` reading as a bool would be wrong.
- **Semantics are the scalar operation's, lane by lane**:
  - Compares are ordered except `ne`.
  - `min`/`max` follow the scalar rule (a NaN operand gives the other; a tie gives the first, so
    `min(+0.0, -0.0)` is `+0.0`).
  - Integer arithmetic checks each lane, including each reduction intermediate.
  - `sum` is the fixed halving tree: lane i of each level is `l[i] + l[i + n/2]`, down to one lane.
    It is what an SSE/NEON horizontal add does, and it is bit-identical on every target and
    backend.
- **⚠ `mul_add`**, approved for S4. It is fused and exact everywhere. Baseline x86-64 (no FMA) uses
  a correct software sequence, as C's `fma()` does through libm, documented as slow there. A
  `--cpu` level with FMA uses `vfmadd`.
- **⚠ ABI timing.** Inside Grail a vector is a frame aggregate.
  - A 16-byte vector is returned as two words in `%rax:%rdx`. The words cross through
    `simd.topair`/`simd.frompair`, so the storage stays vector-typed.
  - A 32-byte vector is returned through the destination the caller passes.
  - Arguments are passed by hidden pointer.
  - Lifted LLVM functions see SSA `<N x T>` values. Native register passing comes in S5;
    `extern "C"` vector types (`__m128` and friends, `float32x4_t`) in S4.
- **⚠ Runtime dispatch** (S6). A `comptime target(avx2) fn` is reachable only from another such function or
  under `if cpu::has(.avx2)`, a compiler-checked guard. Before that, S4 has build-wide `--cpu`
  levels exposed as `target.features`.

## As built (S1)

The front end writes each operation as one stream line, `simd.OP SHAPE [K]`, with fixed registers:
- the destination vector's address in `%rdi`;
- the operands' addresses in `%rsi`, `%rdx` and `%rcx`;
- a scalar in or out in `%rax`.

The lowerings:
- **LLVM** (`llvm.grl` `lift_simd`) turns each line into vector IR: `load <4 x float>`, `fmul`, a
  `select` chain for min/max, `fcmp`+`sext` for masks, `shufflevector` halving for `sum`. clang then
  picks SSE2, AVX or NEON.
- **Native** (`machine.grl` `simd_expand`) lowers each line to scalar lanes on x86-64, AArch64 and
  RV64. It uses only the instructions scalar code already uses, so the internal assemblers need
  nothing new.
  - On x86-64 the lines are expanded as the text is written, or by the in-process assembler as it
    reads them.
  - On AArch64 and RV64 they are expanded in `machine::lower`.

Packed SSE2/NEON for the native backend is S3.

A `simd.` line is an unknown instruction to the text optimiser's general passes (`ir.grl`), as an
`atom.` line is: nothing is forwarded or moved across it. One pass reads it, `vec_regs` (S5a below),
which knows what each packed line reads and writes.

**What it took to keep vectors in registers** (`tools/test-simd.mjs` pins the result):
1. Assignment copies lanes into the variable's own storage (`simd.copy`). Rebinding to fresh words
   made the variable's address a phi of two allocas.
2. Frame copies of vectors are `simd.copy` lines, not word moves, so every access to the storage is
   `<N x T>`.
3. The lifter forgets a `simd.` line's address registers after it. Otherwise it passes them to every
   later call as arguments, the cold `rt_trap` of an overflow check included, and the allocas
   escape.
4. 16-byte results cross as `topair`/`frompair` bitcasts, not i64 stores into the vector's storage.
5. Slice loads use the typed accessors with their header fact. The front end can now skip the
   checked accessor before either backend runs (see below).

### Proving a whole vector

For a bare slice local `x` and `u64` local `i`, the front end asks the existing difference
prover for `i - x.len() <= -lanes` **over the integers**. This proves both that the last lane
fits and that adding the lane count cannot wrap. `i < x.len()` alone proves too little.
`i + 4 <= x.len()` need not bound `i` either: in wrap mode even `u64::MAX` can pass it.
Instead `bench/simd_dot.grl` checks each length is at least four before comparing `i` with
both `nx - 4` and `ny - 4`. It processes only complete groups in the common prefix.

For a fixed array, the length is part of the type. A single unsigned literal index can skip the
check if `lanes <= length` and `index <= length - lanes`, even for an array field. This removes
four checks in `tests/simd/array_field_loop.grl`, letting clang inline its summing helper.

Writes and mutable loans invalidate slice facts. Computed indices, unproved bounds and
`--verify-facts` keep the normal last-lane check, including carry detection. Aligned operations
still check alignment. `bun tools/test-simd.mjs --bounds-only` checks emitted IR and runs
exact-fit and out-of-bounds cases on x86-64.

Dot on Linux x86-64 (Ryzen 9 7900X, clang 23.1.5): median ns/element over 11 interleaved runs
on CPU 5 after one warmup, using the rounds from `tools/bench-simd.mjs`. The control builds
the revised source with the old compiler.

| Backend / overflow | e98ce851 | Control | New |
| --- | ---: | ---: | ---: |
| LLVM / wrap | 0.14635 | 0.14344 | 0.14195 |
| LLVM / checked | 0.14315 | 0.14254 | 0.14282 |
| Native / wrap | 1.04698 | 1.05016 | 1.03015 |
| Native / checked | 1.04017 | 1.05038 | 1.02896 |

In `f_main_dot`, both bounds failures disappear from emitted LLVM IR (two in both old builds).
In wrap mode `objdump -d` shows two `cmp`/`jae` exits before the packed loads on the original,
none on the control or new build: clang already optimises the revised guard. Native retains
both last-lane checks on the control but neither with the proof. The timing differences are
small; checked LLVM in particular was essentially unchanged.

### Earlier S1 measurements

**Measured** (x86-64, `bun tools/bench-simd.mjs`): the dot product of two 4096-element `f32`
slices, one accumulator, against `bench/simd_dot.c` with SSE2 intrinsics and the same horizontal
sum (clang -O2, heap arrays, a length clang cannot see). Both are one `movups`×2 / `mulps` / `addps`
loop.
- On one core of the shared machine (load 65), the fastest of 21 runs: Grail with LLVM 0.179 ns per
  element, C 0.171 (1.046×); medians 0.194 and 0.184 (1.054×). That is within S1's interim 10%;
  S2's target is 5%.
- The native backend's scalar lanes take 3.5 ns per element, about 20×. That is S1's expected cost,
  until S3.
- The three builds compute the same dot product.

**Tested**:
- `tests/simd/oracle.grl` checks every S1 operation on every S1 type lane by lane against the scalar
  operation, on signed zeros, infinities, NaN, subnormals, the largest finite values and i32
  wraparound. 0 lanes differ, and the checksum of every lane's bits is identical on x86_64, aarch64
  and riscv64 with both backends. A copy with one wrong reference reports 100 differing lanes.
- The corpus has `simd-*` (basics, oracle, the inlined loop, the bounds check, five rejections).
- `tools/test-simd.mjs` fails on any stack access in the loop. The compiler before change 4 above
  fails it.

Found on the way: `same_type` did not compare an `Atomic<T>`'s element, so an `Atomic<u8>` passed
for an `Atomic<u64>` (`atomic-element-is-part-of-the-type`).

## As built (S2)

**Types added.** `u8x16` `u8x32` `u32x4` `u32x8` `i64x2` `i64x4`, and the masks `m8x16` `m8x32`.
- Unsigned lanes compare and order as unsigned: `lt`/`le`/`gt`/`ge`, `min`/`max`.
- A lane is read zero-extended, as a `u8` or `u32` word is held.
- `u8` lanes check at 8 bits, `sum` included. Only `wrap_add`, `wrap_sub`, `wrap_mul` and `wrap_sum` truncate.

**Operations added.**
- **Shuffles & byte slides.** `v.shuffle(i0, .., iN-1)` makes lane j v's lane i_j. `v.shuffle2(w, ..)`
  indexes v followed by w, so indices are below 2N. `cur.slide_prev(prev, k)` shifts `cur` right by `k`
  lanes pulling the top `k` lanes of `prev`, and `cur.alignr_128(prev, k)` (on `u8x16`/`u8x32`, `0 <= k <= 16`)
  performs the same shift inside each 128-bit lane (`vpalignr`/`ext`). Indices and distances are literals
  checked at compile time; all lower to `simd.shuffle` (`shufflevector` in LLVM IR).
- **Byte swizzle, shifts, and horizontal sum.** On `u8x16`/`u8x32`, `lut.swizzle(idx)` performs an in-lane
  128-bit byte LUT lookup where `(idx[j] & 0x80) != 0` yields `0` and otherwise `lut[(j/16)*16 + (idx[j] & 15)]`
  (lowering to `vpshufb` on AVX2, `pshufb` on x86-64-v2, masked `tbl1` on AArch64 NEON, and portable IR on
  baseline SSE2/RV64/wasm32), and `v.sad_zero()` sums each 8-byte group into `i64x2`/`i64x4` (`vpsadbw`/`psadbw`
  on x86-64, `uaddlp`+`addp` on AArch64). On all integer vectors, `v.shl(k)` and `v.shr(k)` (`0 <= k < bits`)
  perform lane-wise immediate shifts (logical on unsigned lanes, arithmetic on signed lanes).
- **Conversions.**
  - `f32()` on i32 lanes gives the nearest f32.
  - `i32()` on f32 lanes truncates toward zero, trapping on NaN or overflow. `sat_trunc_i32()`
    clamps instead and maps NaN to zero. LLVM masks invalid lanes before `fptosi`.
  - `bits()` reinterprets f32 lanes as u32 and f64 lanes as i64. `T::from_bits` goes back.
- **`load_aligned`/`store_aligned`** (decision 1 above). One `and`/`cmp`/`je` on the address, and a
  misaligned address fails with `address A is not N-byte aligned` (`rt_fail` kind 20). Only then is
  the access an aligned one to LLVM (`copya`, `copyd`: the source, respectively the destination,
  aligned to the vector's size; the frame side keeps the element's alignment).
- **Arrays.** Agreed with /root/fixed_arrays: an array keeps its element's alignment. An
  alignment request on an array field waits for a benchmark that needs one (AVX loads splitting
  cache lines, S4); until then aligned access stays the user's checked contract.

**Measured** (x86-64; `bun tools/bench-simd.mjs` for time, callgrind for instructions; the machine
was at load 50-77, where instruction counts are the steadier figure). The twins are
`bench/simd_{dot,mat4,aos}.c`: SSE2 intrinsics, the same operations in the same order, heap arrays
and a count clang cannot see. Every build computes the same result.

| benchmark | Grail LLVM / C, instructions | time, fastest of 21 | time, median |
|---|---|---|---|
| mat4: 1024 column-major 4x4 products | 74.0 / 71.0 per matrix = 1.04 | 0.71x | 1.10x |
| aos2soa: 4096 xyzw records to 4 arrays | 7.0 / 6.0 per record = 1.17 | 1.12x | 0.98x |
| dot (S1): 4096 elements | 2.09 / 1.19 per element = 1.75 (clang unrolls 4x around the same dependency chain) | pinned in S1: 1.046x | 1.054x |

- mat4's inner loop is clang's for the intrinsics: `movups` ×5, `shufps` ×4, `mulps` ×4, `addps` ×3
  per column.
- aos2soa's loop is C's instruction for instruction: four loads, `unpcklps`/`unpckhps`/`movlhps`/
  `movhlps`, four stores. It adds one bound compare and the overflow branch of `j += 16`, three
  instructions per four records. Both bounds are stated in the loop condition, each in the form its
  accesses index by (`j + 16 <= src.len()`, `i + 4 <= n`). A bound written through `src.len() / 4`
  leaves four checks in the loop, because LLVM cannot carry it through the division.
- The native backend's scalar lanes are 20-37x C, as expected until S3.

**Tested.**
- `tests/simd/oracle2.grl`: u8x16, u32x4 and i64x2 against the scalar operations on edge values;
  shuffles against their index tables; `to_i32` against the truncate/saturate/NaN rule and `to_f32`
  against the scalar conversion; `bits`/`from_bits` round trips. 0 lanes differ on all three targets
  and both backends, and a broken reference reports 284.
- Corpus: `simd-s2-surface`, `simd-oracle-s2`, `simd-load-aligned-checks-the-address`, and three
  rejections.

## As built (S3a: native SSE2 on x86-64)

`machine.grl` `simd_x86_packed` lowers each `simd.` line to packed SSE2 when SSE2 gives exactly the
result the scalar lanes give, and otherwise falls back to the lanes.
- **Packed:** lane arithmetic (`addps`/`subps`/`mulps`/`divps`, the `pd` forms, `paddb`/`paddd`/
  `paddq` and the subtracts), `andps`/`orps`/`xorps` for bitwise ops and masks, compares
  (`cmpps`/`cmppd`, signed `pcmpgtd`/`pcmpgtb`, `pcmpeq`), select and mask `not`, `splat`
  (`shufps`/`pshufd`/`movlhps`), the float `sum` as the same halving tree
  (`movhlps` + `add`, then `shufps $85` + `addss`), copies, `any`/`all` through `movmskps`/
  `pmovmskb`, and `to_f32` (`cvtdq2ps`).
- **min/max** on floats keep the scalar rule: `cmpps $1` selects the smaller, then two `cmpps $3`
  (unordered) masks give a NaN operand's partner. `minps` would return the second operand for a NaN
  and for ±0 ties, so it is not used. Unsigned bytes use `pminub`/`pmaxub`; i32 uses
  `pcmpgtd` + blend.
- **4x32 shuffles** are one `shufps` when each half of the result comes from one operand, and two
  through a gathered register otherwise. That covers broadcasts, `unpck`-style interleaves and
  `movlhps`/`movhlps`.
- **Still scalar lanes** (SSE2 has no exact instruction): i32/i64 multiplies, unsigned and 64-bit
  integer compares, `to_i32` (saturating), lane reads, 8-lane or 64-bit shuffles.

Every load is a `movups` into a register: a legacy SSE memory operand must be 16-byte aligned, and
a vector's storage is aligned to its element. The internal assembler encodes the new forms. The 42
forms in the test file, including high registers and immediates, are byte-identical to clang
(`tools/asm-oracle.mjs`). The corpus's SIMD cases pass with `GRAIL_ASM_ORACLE=1`.

**Measured** (native, x86-64, fastest of 7 runs against the C twins, at load ~60):

| benchmark | S1/S2 scalar lanes | S3a SSE2 |
|---|---|---|
| dot | ~20x C | 8-10x C |
| mat4 | 37x C | 7.5x C |
| aos2soa | 25x C | 10-17x C |

The remaining gap is that every native vector op goes through memory: two `movups` loads and one
store per operation, and the stream's vectors live in frame slots. Keeping vectors in xmm registers
across ops is S5 (S5a below). The LLVM backend is unchanged.

## As built (S3b: native NEON on AArch64)

`machine.grl` `simd_a64_packed` is the AArch64 counterpart of S3a, with the same coverage. It uses
`ldr q`/`str q` and v0..v5 as scratch: the optimiser keeps floats in v17..v23 and the conversions
use d16.
- **Packed:** lane arithmetic (`fadd`/`fsub`/`fmul`/`fdiv`, `add`/`sub`, `mul` for 8- and 32-bit
  lanes), `and`/`orr`/`eor`, compares (`fcmeq`/`fcmgt`/`fcmge`, `cmeq`/`cmgt`/`cmge`, unsigned
  `cmhi`/`cmhs`, `not` for `ne`), select (`bsl`), splat (`dup`), copies, `to_f32` (`scvtf`),
  integer min/max for 8- and 32-bit lanes (`smin`/`smax`/`umin`/`umax`).
- **Float min/max** use `fcmgt` + `bsl`, then `fcmeq a,a` + `bsl` for a NaN `a`. NEON's `fmin`
  propagates NaN, which the scalar rule does not.
- **`any`/`all`:** `umaxv`/`uminv` over the mask's bytes. A mask lane is all ones or all zeros, so
  that answers for any lane width.
- **The float `sum`:** `ext #8` + `fadd`, then `faddp`. That is `(l0 + l2) + (l1 + l3)`, the same
  tree as every other lowering.
- **Still scalar lanes:** 64-bit multiplies and min/max, `to_i32`, lane reads, shuffles. NEON's `tbl`
  needs an index vector from memory; the shuffles the benchmarks use (`zip`/`uzp`/`ext`/`dup`) are
  the next step if AArch64 native shuffles matter.

`asm_a64` learned the `q` registers, `vN.T` and `vN.T[K]` operands, and these forms. The 41 forms of
the test file are byte-identical to clang's, and so is the aarch64 SIMD corpus
(`tools/asm-oracle.mjs --target aarch64`). Both SIMD oracles and every `simd-*` case give the same
results under qemu-aarch64 as on x86-64 and with LLVM. RV64 stays on scalar lanes (the V extension
is not in the RV64GC baseline).

There are no native timings for AArch64: under qemu-user they measure the emulator, not the code.
The x86-64 numbers above show what packed code buys over the lanes.

## As built (S4a: `mul_add`)

`a.mul_add(b, c)` on f32 and f64 vectors computes `a * b + c` in each lane with one rounding, and
gives the same bits on every target and backend:
- **AArch64:** NEON `fmla`.
- **RV64:** `fmadd.s`/`fmadd.d` per lane. RV64GC has them in F and D.
- **LLVM on those two:** `@llvm.fma.v4f32` and friends, which lower to the same instructions.
- **Baseline x86-64:** it has no fused instruction, so each lane calls the runtime's software fused
  multiply-add, `rt_fma32`/`rt_fma64`. That is what C's `fma()` does there through libm. Calling
  per lane also keeps LLVM from turning `llvm.fma` into a call to a libm the program does not link.

The software routine uses integers only:
- the exact product of the significands is 128 bits, built from 32-bit halves;
- `c` is aligned to it with a sticky bit;
- the sum is rounded once to nearest-even, with subnormals and overflow;
- infinities, NaN and zero products are decided on the bits, and exact cancellation gives +0.

It is slow, tens of instructions per lane, and documented as such. `--cpu` levels with FMA use
`vfmadd` (S4b).

**Tested.** `tests/simd/fma.grl` runs 200,000 f32 and 100,000 f64 lanes against
`tests/simd/fma_reference.c` (C's `fmaf`/`fma` on the host): random bit patterns, edge values
(zeros, infinities, NaN, subnormals, the largest finite values) and `c = -(a * b)`. With that `c`
the result is exactly the product's rounding error, so an unfused multiply-add gives 0 and fails.
The checksum is identical on x86_64, aarch64 and riscv64 with both backends. `fmla` and the RV64 R4
`fmadd` encodings are in `tests/asm/simd-aarch64.s` and `simd-riscv64.s` (byte-identical to clang),
together with S3b's NEON forms.

## As built (S4b: `--cpu` levels)

`grail build --cpu=x86-64|x86-64-v2|x86-64-v3|x86-64-v4|native`. `native` reads the machine's flags
from /proc/cpuinfo.
- The driver packs the level into the build flags. The compiler receives `--cpu=x86-64-vN`, which is
  in the cache key. A release build's clang gets `-march=x86-64-vN`.
- Every lifted function says `"target-cpu"="x86-64-vN"`, because a ThinLTO link's code generation
  does not see `-march`; without it `llvm.fma` became calls to libm's `fma`/`fmaf`. At the baseline
  it says `x86-64`, which `--lto=off` gets from clang (performance-1.0.md).
- `comptime if target.features.NAME` answers by target and level: x86-64-v2/v3/v4 per the psABI, `neon` and
  `fma` on AArch64, `d` and `fma` on RV64. An unknown name is an error that lists the known ones.
- At v3 and above, `mul_add` is `vfmadd231ps`/`pd` natively (VEX-encoded by the internal assembler,
  in `tests/asm/simd-x86_64.s`) and `llvm.fma` under LLVM. `tests/simd/fma.grl` still matches C on
  both.
- Other targets refuse `--cpu`.


## As built (S4c: vectors by value across `extern "C"`)

An `extern "C"` declaration may take and return SIMD vectors by value:
`extern "C" lib "x.o" fn f(a: f32x4, b: f32x4) -> f32x4;`. Each vector is passed the way C passes
the intrinsic type of the same size:
- **x86-64 SysV:** `__m128`, `__m128d`, `__m128i` and friends travel in one xmm register. `__m256`
  travels in one ymm register, so a 256-bit vector needs `--cpu=x86-64-v3` (AVX); without it the
  call is refused rather than passed some other way.
- **AAPCS64:** `float32x4_t`, `float64x2_t`, `int32x4_t` travel in one `q` register.
- **The register count:** vectors share it with float arguments, so the eighth float-or-vector
  argument is the last that fits. A ninth vector is refused (stack-passed vectors are not built).
- **Results:** come back in xmm0/ymm0/q0 and are stored into a frame vector.
- **Not built:** Windows x64 passes `__m128` by reference, RV64 has no C vector type here, and
  AArch64 C has no 256-bit vector. Each is refused with a diagnostic that says to pass a pointer.
  Variadic vectors and C callbacks taking vectors are refused too.

How it is lowered:
- Two stream ops move the vectors: `simd.cvarg SHAPE K` (the vector at `%rax` into argument register
  K: `movups`/`vmovups` on x86-64, `ldr qK` on AArch64) and `simd.cvret SHAPE` (`movups`/`vmovups`
  plus `vzeroupper`, `str q0`).
- The internal x86 assembler learned the ymm registers, VEX `vmovups` (two- or three-byte prefix, as
  clang writes it) and `vzeroupper`, under named ids with `tests/asm` lines.
- The LLVM lifter's call lowering carries 8-byte float registers, so a function that makes such a
  call stays native under `--release`. That is correct, but it is not lifted.

**Tested.** `tools/test-ffi.mjs` has two fixtures against real intrinsics C:
- `vectors` (x86-64 and AArch64, `tests/ffi/vector_shim.c`): vectors mixed with doubles and
  integers, eight vector arguments, `i32x4`/`f64x2` results.
- `vectors256` (x86-64, `vector_avx_shim.c` built with `-mavx`, the program with
  `--cpu=x86-64-v3`). A function-level `target("avx")` does not change clang's convention in a
  translation unit built without AVX: such a callee reads `__m256` arguments from the stack, which is
  why the AVX shim is its own object.

**Measured** (x86-64, one core, load 57): a 4-lane dot product in C called a million times, with
the vectors passed by value (`c_dot4(a: f32x4, b: f32x4)`) against the only way before S4c, eight
scalar `f32` arguments (`c_dot4s`). Both print the same total.

| | instructions per call (callgrind) | ns per call, fastest of 7 (median) |
|---|---|---|
| by value | 72.5 | 6.4 (14.8) |
| eight scalars | 143.5 | 11.9 (16.8) |

## As built (S5a: native vectors in SSE registers, x86-64)

A frame vector lives in an SSE register for the whole function when the optimiser can see every use
of its address (`optimize.grl` `vec_regs`, development builds):
- **Its address goes only to whole-operand SIMD lines.** The address may be taken by `leaq`, copied
  between registers and parked in slots that are not themselves address-taken. Every line that uses
  it has a packed form that moves the operand with one 16-byte `movups` and nothing else
  (`machine::simd_x86_access`, computed by expanding the line once). A forward analysis over the flow
  graph tracks which frame addresses each register and slot may hold; any other use (arithmetic on
  the address, a store into memory, a call argument, a scalar-lane line such as `lane`) lets the
  vector escape. One that a SIMD line escaped through may reach 32 bytes from its address; one that
  escaped any other way may be a record or array holding every vector above it, which then stay in
  memory too.
- **It is written before it is read** on every path (the frame clearing's zero is never observed),
  and it is not live across a call that returns, which clobbers every SSE register.
- **Registers:** %xmm6, %xmm7 and %xmm10..%xmm14, less any the body names (the f32 sequences' %xmm8
  and %xmm9, %xmm15) and %xmm6/%xmm7 when a vector goes to C in an argument register. Vectors whose
  live ranges overlap get different registers; a copy's two ends share one when they can, so
  `acc = acc + x` is one `addps`. More live vectors than registers leaves the lightest in memory.
  `xmm_choose` and `loop_consts` keep their float registers off the vectors'.

The line then carries its registers, `simd.mul f32x4 @8,8,15,0` (per operand %rdi, %rsi, %rdx,
%rcx: the register + 1, or 0 for memory), and `simd_x86_packed` moves between registers where it
loaded and stored; a copy is one `movaps` or nothing, and a binary operation works in the
destination's register (`mulps %xmm14,%xmm7`). The address setups no line reads any more are deleted
with the slots they were parked in. The SIMD loop of `bench/simd_dot.grl` becomes

```
movups (%rsi),%xmm7       # f32x4::load(x, i)
movups (%rsi),%xmm14      # f32x4::load(y, i)
mulps %xmm14,%xmm7
addps %xmm7,%xmm6         # acc, in %xmm6 for the whole loop
```

plus the index and bound arithmetic. Only x86-64 does this (the flag travels in `optimize::Shared`
and the optimiser's memo key); AArch64 and RV64 keep their vectors in memory.

**Measured** (x86-64, dev builds, best of 7 runs on a loaded host, instructions from callgrind):

| benchmark | before | S5a | release (LLVM) |
|---|---|---|---|
| dot, ns per element | 1.39 | 0.39 | 0.16-0.39 |
| dot, instructions (2,000 rounds) | 140.2 M | 44.0 M | 14.6 M |
| mat4, ns per matrix | 72.8 | 28.4 | 4.4 |
| aos2soa, ns per record | 11.3 | 6.5 | 0.51 |

What is left in dot is the index and bound arithmetic around the loads; in aos2soa, the loads' bounds
checks the native prover does not remove; in mat4, the shuffles, which still go through %xmm0 and
%xmm1.

**Tested.** The corpus case `simd-vectors-in-registers` runs loop-carried accumulators, a vector set
on two branches, ten live vectors, masks, selects, integer, byte and double lanes, shuffles and
conversions beside scalar floats, and vectors passed to a function, held in a record or array or live
across a call. Old and new development builds and the release build print the same, and the pins fail
on the compiler before (a stored vector result in `dot`). The SIMD corpus passes with the internal
assembler checked against clang (`GRAIL_ASM_ORACLE=1`).

## Stages

Each stage lands through the landing service.
- **S1 (this):** the types above; arithmetic, compare, select, min/max, splat/new, load/store, sum,
  lane, mask any/all/not; LLVM vectors; native scalar lanes; the oracle; the dot benchmark.
- **S2 (built):** `u8x16` `u8x32` `u32x4` `i64x2` `m8x*`; shuffles; conversions and `bits()`;
  `load_aligned`/`store_aligned`; the mat4 and AoS-to-SoA benchmarks. Swizzle sugar (`.xyzw`) is
  left for when a program wants it; `shuffle` covers it.
- **S3 (built):** native packed SSE2 (S3a) and NEON (S3b) for `simd.` lines (the internal assemblers
  learn their encodings); RV64 stays scalar lanes.
- **S4:** `extern "C"` vector ABI; `--cpu` levels and `target.features`; `mul_add`.
- **S5:** native vector registers (S5a, x86-64, built) and register passing.
- **S6:** `@target` with `cpu::has` dispatch.
