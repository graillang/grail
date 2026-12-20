# Performance on the road to 1.0

Status: **in progress** (stream `impl/perf`). The [foundations plan](foundations-plan.md) fixes the
semantics this work runs under: integer arithmetic and narrowing are checked in every profile,
floats are strict IEEE, and a removed check is either proved or kept. Performance is recovered by
making idiomatic code compile to what a careful programmer would write by hand, never by weakening a
check.

## Method

- Linux x86-64, the host the gate runs on. *Dev* is `grail build` (the native backend and its
  optimizer), *release* is `grail build --release` (the LLVM backend, ThinLTO).
- Instruction counts are callgrind's `Collected` total for the whole process, run once (they are
  deterministic for these programs). Wall time is the best of five runs, on a shared machine: read
  it as a sanity check of the instruction counts, not a measurement to a few percent.
- Every program scales its work by `host::argc()`, so the compiler cannot evaluate it at compile
  time, and prints a checksum that is the same before and after. The sources are in
  [bench/micro](../../bench/micro/).

## Results

| Change | Program | Dev instructions before → after | Release instructions before → after | Wall dev / release before → after |
|---|---|---|---|---|
| Inline shifts of every integer width | `xorshift32`, 2 M steps of `x ^= x << 13; x ^= x >> 17; x ^= x << 5` on `u32` | 2,824 M → 40 M (70×) | 1,078 M → 24 M (45×) | 122 → 6 ms / 60 → 4.8 ms |
| Inline `checked_add/sub/mul`, `?` on the overflow branch | parse a 19-digit number 2 M times with `value.checked_mul(10)?.checked_add(d)?` | 3,976 M → 844 M (4.7×) | 714 M → 602 M | 219 → 65 ms / 26 → 26 ms |
| (control) the same parse with a hand-written guard | `if value > LIMIT { return None; }` | 1,340 M (now slower than the idiom) | 714 M | 65 ms / 25 ms |
| Fold constant expressions over named constants | `(x + (K - 1)) / K` and `(x & MASK) + (N - 1) / K`, 5 M calls | 150 M → 130 M (−13%) | 31.3 M → 31.3 M (LLVM folded it already) | 15.7 → 15.3 ms / 2.3 → 2.3 ms |
| Scratch registers for temporaries, fields addressed from `self` (dev only) | 5 M `compress` calls of a 4-word SipRound state, round as a `&mut self` method | 980 M → 610 M (−38%) | 95 M (unchanged: LLVM) | 231 → 111 ms (median of 15 interleaved runs, loaded host) |
| (control) the same round written out in one function with locals | `lib/hash`'s hand-inlined style | 535 M → 435 M (−19%) | 95 M | 105 → 84 ms (same) |
| Division by a constant without `divq` (dev only) | 2 M digit sums (`n % 10`, `n / 10`) plus `i % 1000`, `bench/micro/const_div.grl` | 376 M → 493 M (more, cheaper instructions) | 297 M (unchanged: LLVM) | 74 → 37 ms / 22 ms |
| Vectors in SSE registers (dev only) | `bench/simd_dot.grl`, `f32x4` dot of two 4,096-element slices, 2,000 rounds | 140.2 M → 44.0 M (−69%) | 14.6 M (unchanged: LLVM) | 1.39 → 0.39 ns per element / 0.16-0.39 |
| Signed orderings in registers (dev only) | `bench/micro/signed_scan.grl`, a disc scan with i64 offsets and bounds tests | 97.8 M → 85.8 M (−12%) | 39.7 M (unchanged: LLVM) | |
| An f32 result stored with one `movss` (dev only) | `bench/xform_f32.grl`, `x[i] = x[i] * a + y[i]` over one million f32, 2,000 passes | 38.09 G → 30.09 G (−21%) | (LLVM) | |

The idiomatic `checked_*` chain is now *cheaper* than the manual guard it was measured against in
both profiles: the guard compares against a precomputed limit and then repeats the check `*` and `+`
make, where `checked_mul(10)?` is one multiply and one branch on its carry.

## What changed

### Constant expressions over named constants (backlog 1)

`const K: u64 = 3000;` used as `x * (K / 1000) + (N - 1)` emitted a `divq` and a `subq` at run time:
only two *untyped literals* were folded. Now an operand that is a named integer constant, a value
parameter (`fn f<const m: u64>`) or a constant expression already folded from them marks its token
span as a known value, and `expr_rest` folds an operator whose two operands are known at the
operands' type. An operation that would trap at run time (`BIG + BIG` with `BIG: u8 = 200`, a zero
divisor, a shift by the width) is not folded: it still traps where it is written. Signed operands are
folded only while operands and result are non-negative.

A parenthesised constant expression stays known, so `(K - 1) * 2` folds whole. `x + N - 1` is not a
constant expression: it is `(x + N) - 1`, whose `+` can overflow where `x + (N - 1)` cannot, so the
two are different programs and only the second folds.

### Shifts of sized integers

Every shift of a `u8`, `u16`, `u32` or signed integer called `rt_int`, which built `2ⁿ` by a doubling
loop and divided for a right shift: 539 instructions per `xorshift32` step even in release, where the
call was not inlined. Shifts are now inline on every width and backend: a count of the width or
more traps, as before; a left shift drops the bits past the width and re-extends the word; a right
shift is `shrq` for unsigned types and `sarq` (rounding down) for signed ones.

### i64 multiplication

`a * b` on `i64` also went through `rt_int`, which detected overflow with a division. It is now
`imulq` and a branch on its overflow flag, which is set exactly when the signed product does not fit
in 64 bits (AArch64 and RV64 compare the high half of the product with the low half's sign; the LLVM
lifter writes `smul.with.overflow`). An earlier inline form multiplied the magnitudes with `mulq`
and restored the sign, 20 instructions where this is two: Abundance's stepped-hills planner, whose
disc scan is `dx * dx + dy * dy > rc * rc` on `i64`, runs 18.58 G → 15.19 G instructions in its
development build (−18%) and 5.62 G → 5.29 G in release (−6%), parity output unchanged.

### `checked_add`, `checked_sub`, `checked_mul` (backlog 2)

These were library methods; `checked_mul` divided to detect overflow and both returned an optional
through memory. They are now the compiler's, on every integer width: the operation and a branch on
its overflow condition. When the call is followed by `?` in a function that returns an optional, the
overflow branch is the `None` exit itself and no optional is built on either path, so
`value.checked_mul(10)?.checked_add(d)?` is a multiply, a branch, an add and a branch. The library
versions are gone (`lib/scalar.grl`).

### Short-lived temporaries and field addresses in development builds (backlog 3)

The native backend parks the left operand of every binary operator in a frame slot while the right
one is computed, and every field store goes through an address computed into a slot first:

```
movq %rbx,%rax; leaq 8(%rax),%rax; movq %rax,-16(%rbp)    # &self.v1
movq %rbx,%rax; movq 8(%rax),%rax; shlq $13,%rax
movq %rax,-24(%rbp)                                        # v1 << 13, parked
movq %rbx,%rax; movq 8(%rax),%rax; shrq $51,%rax
orq -24(%rbp),%rax
...
movq -16(%rbp),%rcx; movq %rax,(%rcx)                      # self.v1 = ...
```

Two late optimizer passes now clean this up. `scratch_temps` gives a slot written once and read once
later in the same straight run a caller-saved register the body never names (`%r11`, `%r10`, `%r9`,
`%r8`), allocating ranges first to last so two ranges that overlap never share one; a check's
`jcc L; call rt_abort; L:` and labels no live jump reaches do not end a run. `fold_bases` then
addresses memory through the register an address was computed from: after `movq %rbx,%rax` or
`leaq 8(%rbx),%rax`, and through any copy of it, `d(%rax)` is `d+8(%rbx)` while neither register is
written. The copies and `leaq`s are left to `dead_defs`. The same statement becomes

```
movq 8(%rbx),%rax; shlq $13,%rax; movq %rax,%r11
movq 8(%rbx),%rax; shrq $51,%rax; orq %r11,%rax
...
movq %rax,8(%rbx)
```

The method form is still 1.40× the hand-inlined one in development builds (it was 1.83×): `round` is
a call (its body is past the inliner's budget) and each statement reloads the fields it reads.
Release builds are identical for both.

### Division by a constant in development builds

`n / 10` and `n % 1000` compiled to `divq` in development builds: one instruction, but 26 to 40-odd
cycles of latency, and the digit loop of every number formatter is a chain of them. The optimizer
now rewrites `divq` by a constant held in `%rcx` (`const_divs`) as Granlund and Montgomery's
multiply-high: `q = (n * m) >> (64 + s)` with `m = ceil(2^(64+s) / d)` for the smallest `s` whose
error `m*d - 2^(64+s)` is at most `2^s`, which makes the quotient exact for every 64-bit `n`. An even
divisor with no such `m` (100, 1000, 3600) shifts its trailing zero bits out of both operands first,
which relaxes the bound to `2^(s+t)`; the divisors left (7, 7919) take the round-up form, a
multiply-high, a subtract, an add and two shifts. A power of two is a shift and a mask. The
remainder `n - q*d` is computed only when it is read.

```
movabsq $-3689348814741910323,%rdx; mulq %rdx; movq %rdx,%rax; shrq $3,%rax   # n / 10
```

The digit-sum loop runs more instructions than before (one `divq` becomes four to eight) and in half
the time. Every expansion was checked against Python's integer division on 2,600 generated
quotient/remainder pairs covering each form, the corpus case `const-divisor-multiply-high` pins the
four forms and that no `divq` is left, and a divisor of 19 digits or more (rare) still divides.

### Vectors in SSE registers in development builds (backlog 4)

A vector was a frame record, and every `simd.` line loaded its operands from memory and stored its
result there, with each operand's address parked in a slot and loaded into its fixed register first:
about 50 instructions per four elements of the dot product, and the accumulator's round trip through
memory on the loop's critical path. `vec_regs` now keeps a frame vector whose address only reaches
whole-operand SIMD lines in an SSE register, and deletes the setups no line reads any more
([simd.md, S5a](simd.md#as-built-s5a-native-vectors-in-sse-registers-x86-64)). The loop is two
`movups`, `mulps` and `addps` plus the index arithmetic. mat4 goes from 72.8 to 28.4 ns per matrix
and aos2soa from 11.3 to 6.5 ns per record; both are still well behind release, on their shuffles
and their loads' bounds checks.

A loop condition `a && b` left a taken jump per iteration in development builds: once its failure
jumps are threaded straight to the exit, `jmp .L10; .L9: jmp .L8; .L10:` remains, a jump over a line
no jump names. `skip_dead_runs` deletes the unreachable lines between a `jmp` and its target and the
jump with them: the dot loop above runs 44.0 M → 41.9 M instructions (2,000 rounds). The `bench/`
programs, whose hot loops test one condition, are unchanged.

### Signed orderings in development builds

`a < b` on `i64` compared the words with both sign bits flipped, and the front end flipped each
operand on its own: the mask loaded into %rcx, the left word flipped and saved to a frame slot, the
mask loaded again, the right word flipped, and both moved back, eleven instructions and a slot per
comparison. Both operands now go to registers and are flipped with one mask in %rdx before the
`cmpq` (`int_binary`); `==` and `!=` flip nothing. A terrain-style disc scan with i64 offsets and
four bounds tests a cell (`bench/micro/signed_scan.grl`, the shape of Abundance's stepped-hills
planner, where those tests were 16% of the program) runs 12% fewer instructions. The corpus case
`signed-comparisons-at-every-width-edge` runs the six orderings on i8, i16, i32 and i64 at each
width's edges on every target.

### f32 element stores in development builds

`x[i] = x[i] * a + y[i]` on f32 stored its result as `movd %xmm0,%eax; movq %rax,%r13; movq
%r13,%rax; movl %eax,(%rbx,%rsi,4)`: the value parked in a slot while the element's address was
checked, and the slot later given a register. `copy_backs` drops the second move of such a pair
(it copies a register onto its own value), and the store fold that makes `movd`..`movl` one `movss`
now also takes the element address `desc_regs` folded into the store. The loop body goes from 17
instructions to 14, `bench/xform_f32.grl` from 38.09 G to 30.09 G instructions; f64 code is
unchanged.

### Float comparisons and conversions in release builds without LTO (Mothership's render)

Mothership ships `--release --lto=off`. A headless render of its default song (eight tracks,
`studio::render_offline` per 96-frame block, sources from `~/mothership/src`) spent a fifth of its
time in `rt_f64_cmp`, and 27% in the runtime's float helpers together (`rt_f64_cmp`,
`rt_int_from_f64`, `rt_f64_is_finite`, `rt_f64_from_int`, `rt_f64_sqrt`): the LLVM lifter kept them
as calls, and without LTO nothing imports the runtime's bodies, so every `a < b` on floats was a call
and a switch on the operator. The lifter now writes them in line, each exactly as its runtime body
computes it: `fcmp olt/ole/oeq/une` on the operator the stream passes as a constant, `llvm.sqrt`, an
exponent test, `sitofp`/`uitofp`, and for the checked float-to-integer conversion the two ordered
range compares, the failure block calling `rt_fail` with the same code, then `fptosi`/`fptoui`.

| Mothership render, 3,000 blocks (release) | instructions | µs per block (best of 3, loaded host) |
|---|---:|---:|
| `--lto=off`, before | 3,926 M | 125 |
| `--lto=off`, after | 2,266 M (−42%) | 80 |
| ThinLTO (default `--release`) | 2,154 M | 78 |

A failed conversion in such a build also reports its own line now: the call's site was the line of the
conversion before it. The corpus case `float-helpers-agree-in-every-build` runs the six comparisons
over NaN, infinities, signed zeros and subnormals, `sqrt`, `is_finite` and every width's conversion
edges, and agrees between the development, `--lto=off` and ThinLTO builds. What is left in the profile
is Mothership's own code (`mixer`, `silent`, `lookup`).

### One failure block per function in release builds

Every check the LLVM lifter keeps ends in its own block, `store` of the check's site, a six-word
`call @rt_trap` or `@rt_fail`, `unreachable`, and LLVM's inliner charges each such call in full:
`hashmap::locate`, a tight probe loop with four checks, cost 385 against the threshold of 225, 180
of it in its failure blocks, so it stayed a call from `get`, `insert`, `remove` and `contains`. The
lifter now joins a function's failures to the same runtime callee (`merge_failures`): each failing
block branches to one block that takes the site and the arguments as phis, stores the site and calls
once. The report is unchanged, since the site word names the check that failed
(`merged-failure-paths-report-their-own-check`). `locate` falls to 320, still not inlined, but
`bench/hashmap.grl` runs 505.7 M → 480.0 M instructions (−5%) from the smaller failure paths in its
loops; the other `bench/` programs are within ±0.1%.

Two experiments that did not pay are recorded so they are not repeated: rewriting `hashmap`'s
probe loops to carry no distance counter (`for dist in n`, the distance recomputed in `place`)
changed nothing measurable, since LLVM already removes those checks in release builds; and
declaring the failure calls `noreturn cold` leaves the inliner's cost exactly as it was.

### The sieve at clang's speed: typed byte stores and exact call words (release)

`bench/sieve.grl` ran 23% more instructions than its C twin (3,551 M against 2,878 M). Its inner
loop was `mov (%r15),%rdx; movb $1,(%rax,%rdx); add; add; cmp; jae` against clang's `movb; add;
add; cmp; jae`, for three reasons:

- **The proved byte store was untyped.** Where the facts prove the index, native.grl writes
  `v[i] = b` on a `u8` vector as `movq (%rdi),%rax; movb %dl,(%rax,%rsi,1)`, and the lifter lowered
  both lines as plain memory accesses: a store with no TBAA tag may alias the vector's header, so
  LLVM reloaded `data` on every iteration. The pair is now lifted as the accessors are, the header's
  `data` read with the `header` tag and the byte stored with the `element` tag (`proved_byte_store`).
- **Drop helpers were called with six words.** A call with no signature fact passes all six argument
  registers, so `drop(composite)` after the loop kept the loop index's last value (in %rsi) alive:
  LLVM carried it in a register of its own through the loop. Drop helpers (`.D`/`.P`, native glue
  that reads %rdi alone) are now declared and called with one word.
- **So were runtime calls.** The same held for `rt_new` before the loop. The front end now records
  the words it passes to each runtime function it calls (`invoke`, as an imported signature), and the
  lifter declares and calls it with exactly those.

| release, instructions | before | after | |
|---|---:|---:|---:|
| sieve | 3,550.8 M | 2,893.0 M | −18.5% (C: 2,878 M) |
| iterchain | 3,417.5 M | 3,017.5 M | −11.7% |
| hashmap (with the failure blocks above) | 505.3 M | 460.0 M | −9.0% |
| bintrees | 3,302.7 M | 3,137.0 M | −5.0% |
| dyncall | 669.4 M | 652.8 M | −2.5% |
| json | 1,713.5 M | 1,701.6 M | −0.7% |
| Mothership render, `--lto=off`, 3,000 blocks | 2,273.7 M | 2,149.5 M | −5.5% |
| nbody | 966.6 M | 1,036.6 M | +7.2% (wall +2%) |
| sort, fnv, matmul, dot_f32/f64, ecs, xform_f32 | | | unchanged |

nbody's only change is `rt_print_f64` before and after its loop being called with two words
instead of six; with fewer values live across it, LLVM's SLP vectoriser and register allocator
choose a different, slightly longer schedule for the fully unrolled force loop (four callee-saved
registers instead of none). It is a heuristic's choice, not lost information, and is left as is.
The corpus case `proved-byte-stores-and-runtime-calls-in-release` runs the sieve in both backends.

### ThinLTO code generated for x86-64, not for no CPU (release)

A release build with ThinLTO (the default) ran more instructions than the same build with
`--lto=off`: matmul 2,029 M against 1,862 M, fnv 3,960 M against 3,288 M, nbody 1,037 M against
959 M. With `--lto=off` each part is compiled by clang for its target's default CPU, `x86-64`; under
ThinLTO the code is generated in the link, and the lifted functions carried no `"target-cpu"`, so
the link's backend tuned for no CPU at all, with different unrolling, vectorisation and scheduling
cost models (matmul's dot loop was not unrolled). The lifted IR now says `"target-cpu"="x86-64"` at
the baseline, as it already said `x86-64-vN` for a `--cpu` level (`with_cpu_level`).

Tuning for x86-64 turned one copy into a stall: a boxed enum with an inline payload
(`Tree::Node(Branch { .. })`) was filled by the runtime's `rt_enum_inline`, a byte copy from the
record just built in the frame, which the x86-64 model now lowers to one 16-byte load of two 8-byte
stores made a few instructions before, a store-forwarding failure (binary-trees 13% slower in wall
time at 1% fewer instructions). The lifter now writes `rt_enum_inline` with a constant payload of up
to 64 bytes itself, as the allocation and word stores: the payload goes from the values it was built
from straight into the box, and the frame record disappears (`boxed-enum-inline-payloads-in-release`).

| release, ThinLTO | instructions before | after | wall before | after |
|---|---:|---:|---:|---:|
| dot_f64 | 1,227 M | 777 M (−37%) | 127.5 ms | 125.1 ms |
| dot_f32 | 1,225 M | 775 M (−37%) | 122.5 ms | 122.4 ms |
| fnv | 3,960 M | 3,288 M (−17%) | 516.0 ms | 518.3 ms |
| matmul | 2,029 M | 1,862 M (−8%) | 192.0 ms | 187.3 ms |
| bintrees | 3,137 M | 3,025 M (−4%) | 232.8 ms | 226.2 ms |
| hashmap | 460.0 M | 460.1 M | 88.4 ms | 84.1 ms |
| iterchain | 3,018 M | 3,284 M (+9%) | 125.5 ms | 116.0 ms (−8%) |
| json | 1,702 M | 1,726 M (+1.4%) | 155.4 ms | 159.9 ms (+3%) |
| nbody | 1,037 M | 1,049 M (+1%) | 60.4 ms | 59.8 ms |
| sieve, sort, dyncall, ecs, xform_f32 | | within ±0.1% | | within ±2% |

Wall times are the best of nine runs on a shared host. The instruction counts move more than the
times: the x86-64 model unrolls and vectorises loops whose bottleneck is a dependency chain
(dot, fnv), and trades instructions for fewer stalls elsewhere (iterchain).

Two runtime calls the front end makes are also declared now with the words any call site passes:
the imported signature facts `invoke` records are merged by their maximum, not the last one seen,
and the runtime functions the lifter itself calls in six-word form (`rt_fail`, `rt_abort`,
`rt_load_sized`, `rt_store_sized`, `rt_pushwk_slow`) keep that form.

### What checked arithmetic costs in release builds (backlog 6)

`--overflow=wrap` no longer exists, so the unchecked baseline is a measurement-only compiler (not
committed) that emits `+`, `-` and `*` without their overflow branch and is otherwise the release
compiler; narrowing casts and bounds checks stay. Release builds of `bench/` with working ThinLTO
(after the A8 fix below), instructions:

| program | checked | unchecked | cost |
|---|---:|---:|---:|
| nbody | 966.6 M | 966.4 M | +0.02% |
| sort | 4,493.2 M | 4,493.2 M | 0.00% |
| dot_f64 | 1,227.1 M | 1,227.1 M | 0.00% |
| dot_f32 | 1,225.3 M | 1,225.3 M | 0.00% |
| fnv | 3,959.6 M | 3,959.6 M | 0.00% |
| matmul | 2,029.5 M | 2,029.4 M | 0.00% |
| sieve | 3,550.8 M | 3,541.8 M | +0.25% |
| json | 1,653.1 M | 1,579.9 M | +4.6% |
| strings | 2,347.6 M | 2,230.0 M | +5.3% |
| hashmap | 505.3 M | 375.0 M | +34.7% |

The numeric kernels pay nothing: the front end's interval proofs and LLVM already remove their
checks (`i * 3 + k` under `i < 5`).

**Remeasured after the release fixes below** (same measurement-only compiler, ThinLTO tuned for
x86-64, release):

| program | checked | unchecked | cost | where |
|---|---:|---:|---:|---|
| iterchain | 3,284.2 M | 2,017.5 M | +62.8% | `(x + r) * 2` on every element: two checks a lane keep the chain's loop from vectorising |
| hashmap | 460.1 M | 366.7 M | +25.5% | inlining: `locate`'s checks kept it above LLVM's inline threshold |
| dyncall | 652.8 M | 606.1 M | +7.7% | `self.w * self.h` on fields the program filled from random numbers |
| json | 1,726.0 M | 1,654.8 M | +4.3% | number parsing |
| bintrees | 3,024.7 M | 2,904.7 M | +4.1% | `1 + check(..) + check(..)` |
| sieve, nbody, sort, matmul, fnv, ecs | | | ≤ 0.3% | |

What is left is mostly checks on values that come from data (vector contents, record fields filled
at run time, recursion results), which no range fact local to the expression can bound; they are
the checks checked arithmetic exists for. `hashmap` was the exception, and the measurements locate
where its cost is. Recovering its loop-carried facts, `pos = (pos + 1) & mask` and `dist += 1` (a
validated "every definition of `pos` is `_ & mask`" rule was the plan), is worth 0.8%: LLVM already
removes those two checks after inlining `hash::equal`. The cost is `(w & LOW) - 1`, the entry index
read from a slot word: its check, with its own failure block, kept `locate` (inline cost 320 against
225) out of `get`, `insert`, `remove` and `contains`. No range fact can discharge it, since the
low word is never 0 only by the table's invariant, but it is redundant: `(w & LOW).wrap_sub(1)`
gives `u64::MAX` exactly when the subtraction would trap, and the bounds check on `keys` that
follows then fails at the same line. `lib/hashmap.grl`'s `locate` now reads the index that way:
one check instead of two, `locate` inlines, and `bench/hashmap.grl` runs 460.1 M → 409.6 M
instructions in release (−11%; development builds −0.2%). The failure for a corrupted table is
then "index out of bounds" instead of "arithmetic overflow", at the same line.

### Release builds lost cross-part inlining (found while measuring)

A release unit's LLVM module is compiled in parts, and since ad2e30a6 each cached part is written
again with the build's source positions. That rewrite ran `clang -flto=thin -O1 -Xclang
-disable-llvm-passes`, and with the pipeline disabled the module summary is not written either: the
parts reached the ThinLTO link without one, so nothing was imported or inlined across parts. The
rewrite now runs at `-O0` for ThinLTO parts (no optimisation pass, but the summary is written);
`tools/release-positions-test.mjs` checks every rewritten part has a summary and no `optnone`.

| program (release) | without summaries | with | |
|---|---:|---:|---:|
| bintrees | 4,372 M | 3,176 M | −27% |
| strings | 3,137 M | 2,348 M | −25% |
| nbody | 1,205 M | 967 M | −20% |
| json | 1,912 M | 1,653 M | −14% |
| adapter_chain (bench/micro) | 335 M | 311 M | −7% |
| hashmap, sort | | | unchanged |

## Backlog

| # | Gap (as reported) | State |
|---|---|---|
| 1 | Named constants not folded in dev builds | Done (above) |
| 2 | `checked_mul(10)?.checked_add(d)?` 2.5× a manual guard in dev, +18% release | Done (above): now below the guard in both |
| 3 | 4-word record with a `&mut self` helper (SipRound) doubles dev instructions | Partly done (above): 1.83× → 1.40× the hand-inlined form in dev; equal in release |
| 4 | Native SIMD dot product ~7× slower than release: vectors round-trip through memory | Done (above) for x86-64: 1.39 → 0.39 ns per element against 0.16-0.39 in release; mat4 2.6× and aos2soa 1.7× faster. Next: the index arithmetic around the loads, shuffles in registers, AArch64 |
| 5 | map/filter/fold chain over 64-element batches ~1.7× a loop | Allocation gone: with borrow-by-default captures the adapters' `fold`s capture their callbacks by reference, so a pipeline makes no `rt_flat_box` and `$no_alloc` accepts it (`iter-adapter-chain-no-alloc`). Release 320 M → 259 M against 157 M (loop) and 234 M (one fold); dev 958 M → 773 M against 390 M. In release the chain is one loop, every closure inlined, at 18 instructions an element against the loop's 12: the slot of the innermost `f` is stored each turn because the trap path takes its address, and that store keeps the borrowed capture `r` from being hoisted (the lifted IR's `inttoptr` addresses may alias it); about 140 instructions a batch build and copy the three closure records. Dev is one loop too: the native optimiser inlines every closure into the innermost `fold`'s loop, at about 45 instructions an element against the loop's 30 |
| 6 | Checked-arithmetic cost in release on `bench/` | Measured and remeasured (above): 0% on the numeric kernels; the rest is checks on values from data (iterchain, dyncall, json, bintrees). hashmap's +25% was `locate`'s redundant index subtraction blocking inlining: 460 M → 410 M. Its loop-carried facts would add 0.8% and were not built |

### Measured and open

What the profiles above leave, largest first, with what each would take:

- **Development builds, checked element reads.** An accessor's bounds check is expanded in place
  (`emit_line`) as `cmpq len,i; jb ok; <failure>; ok: movq (base,i,8),%rax`: the hot path takes a
  branch over the failure code on every element, and a float element then goes through %rax
  (`movq %rax,%xmmN`) where the passes that fold that pair (`xmm_loads`, `xmm_memops`) never see
  it. `bench/xform_f64.grl`'s loop is 14 instructions an element against Go's 6. Moving the failure
  code out of line needs the statement table (`site_table`, which runs before the optimiser) to keep
  naming its statement; the load fold can be done in the expansion itself.
- **`--lto=off` release builds and small library functions.** Mothership's render spends 5% in
  `f64::clamp` from `lib/scalar.grl`, called across a module boundary that only ThinLTO inlines
  over. Carrying small library bodies in interfaces ("Small library bodies across modules" in
  separate-compilation.md) now has a program that shows the sites; ThinLTO is 5% faster on this
  render than `--lto=off` (78 against 80 µs a block).
- **Checked arithmetic that blocks vectorisation.** `bench/iterchain.grl` is 63% more instructions
  checked than unchecked: `(x + r) * 2` traps per element, so the loop cannot become vector code.
  Recovering it soundly needs either range facts about vector contents or a vectorised overflow test
  (`or` of the per-lane overflow bits, one branch a vector), which keeps the failure at the same
  element.
- **Native SIMD on x86-64.** The dot loop's address arithmetic (`movq %rbx,%rsi; leaq
  (%r12,%rsi,4),%rax; movq %rax,%rsi; movups (%rsi)`) is three instructions a load that an indexed
  `movups (%r12,%rbx,4)` would not need; shuffles still go through %xmm0/%xmm1; AArch64 keeps its
  vectors in memory.

## Check removal under an independent validator

Every bounds, overflow and SIMD-range check the native front end removes is now confirmed by
`compiler/validate.grl`, which recomputes the premises for the exact access
([check-removal.md](check-removal.md)). Six bench programs (matmul, sieve, sort, ecs, fnv, dot_f32)
execute the same number of instructions as before, and all 18 keep the same residual checks.
Compiling the compiler is within noise (19.0 s → 18.6 s). The compiler's own sources keep 13% of
their proposed removals.

### The witness scenario under checked arithmetic

The [witness study](../../research/experiments/foundations44/witness/README.md) ran
`if (a <= s.len()) && (i <= s.len() - b) { f32x4::load(s, i) }` for `a, b` in `0..16` with global
wrapping, which no longer exists. `run_checked.py` reruns it under checked arithmetic. A subtraction
that would wrap now traps before the load, so the load runs only where `i + b <= s.len()` holds
exactly, and its four lanes are in bounds whenever `b >= 4`, for any `a`:

| | wrap (original) | checked (now) |
|---|---|---|
| cases whose last-lane check is safe to remove (oracle, 65,536 states) | 78 / 256 | 192 / 256 |
| removals the prover proposes | 78 | 78 |
| removals the validator accepts | 78 (the study's own validator) | 78 |
| unsafe removals | 0 | 0 |
| `--verify-facts` at (4, 4) | check kept | check kept |

The prover still reasons as if the subtraction could wrap, so it needs `a >= b` and leaves 114 safe
removals in place. The validator's rule that a subtraction that ran did not trap (`s.len() - b`
gives `s.len() >= b`) accepts all 192. Adding that fact to the prover is range-fact work (backlog 6,
`impl/perf`). It goes through the validator like any other removal.
