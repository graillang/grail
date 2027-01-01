# Writing Contracts in Grail (Worked Examples from Audio DSP)

Grail checks integer overflow, division by zero, float-to-integer bounds, and slice/vector bounds
in both dev and release builds. When a hot path — such as a real-time audio callback marked
`$no_alloc $no_block $no_panic` — cannot afford runtime aborts or per-sample bounds checks,
**contracts** (`requires`, `ensures`, struct predicates, and `$strict`) let the compiler's
deterministic in-compiler prover settle those checks at compile time and verify every removal with
the independent validator (inspect it with `grail build --verify-facts`, which keeps runtime
checks emitted).

This guide uses audio kernels adapted from `tests/design-completion/phase7-daw-12.grl` (extracted
from Mothership's `dspbuf` and `flowdsp` modules) as worked examples. Across the fixture's 12
kernels, **12 contract lines** (1 struct predicate + 11 function `requires`) discharge most
bounds and overflow checks. On the current compiler, `grail build ... --report checks` still
reports residual checks: 403 across all included functions in dev (including 12 lines on the six
`f_4_main_*` kernels, e.g. `f_4_main_shp_interp` has an `overflow` at 298:25 and a `refinement`,
and `f_4_main_ring_read_ch` has three `overflow` entries at 364:25 plus a `refinement`), and 416
after optimisation in release (including 10 checks across those six kernels). The checked-in
baseline for comparison is 262 dev / 89 release checks in the 12 kernels; `bun
tools/bench-phase7-daw.mjs` records the per-kernel counts and release timing.

## 1. Inspect residual checks first

Never guess which checks remain in a function. Ask the compiler directly:

```bash
grail build src/main.grl --report checks
grail build src/main.grl --release --report checks
```

Each dev line prints `function`, `file:line:col` (or `(no location)` for a refinement), and
check kind (`index`, `overflow`, `divide`, `conversion`, `refinement`, `check`, `other`, or
`assertion`). With `--release`, each line is a per-function aggregate: `function`, total count,
and comma-separated `kind count` pairs, with no location. Any check the prover settled disappears
from the listing. When a `$no_panic` function fails to prove, `E6221` points at the failing site and,
for recognized index, division, shift, overflow, and typed-enum checks, names the missing bound or
contract; because `--report checks` (and `--report effects:panic:<fn>`) require a compiling build,
temporarily remove `$no_panic` when running `grail build --report checks` to list every unproved
site and check kind.

## 2. State structural invariants once on the struct

A planar audio bus stores `channels * stride` contiguous samples in `data`. Attach the invariant
directly to the struct field declaration:

```grl
pub struct PlanarBus {
    pub channels: u64,
    pub stride: u64,
    pub frames: u64,
    pub data: []f64 requires channels <= 64 && stride <= 65536 && data.len() >= channels * stride,
}
```

Every function and method taking `b: &PlanarBus` or `b: &mut PlanarBus` automatically receives all
three facts without repeating them:

1. `ch < b.channels` and `i < b.stride` (from `for ch in b.channels` and `n := frames.min(b.stride)`).
2. **Row rule:** `ch < channels` and `i < stride` implies `ch * stride + i < channels * stride <= data.len()` — **zero index checks inside the inner sample loop**.
3. **Product interval bound:** `channels <= 64` and `stride <= 65536` implies `ch * stride + i` cannot overflow `u64` — **zero overflow checks**.
4. **Element writes and mutable slices:** Because the predicate only constrains `data.len()`, mutating elements (`b.data[base + i] = 0.0`) and borrowing `&mut b.data[..]` are allowed directly without re-checking the predicate; replacing `b.data` or changing its length re-checks it automatically.

## 3. Worked example: SIMD 4-wide planar loop (`dspbuf::clear`)

Step-bounded `while` loops propagate `i + 4 <= n <= b.stride` into SIMD loads/stores:

```grl
$no_alloc $no_panic $no_block pub fn clear(b: &mut PlanarBus, frames: u64) {
    n := frames.min(b.stride);
    b.frames = n;
    if n == 0 || b.data.len() < b.channels * b.stride {
        return;
    }
    z := f64x4::splat(0.0);
    for ch in b.channels {
        base := ch * b.stride;
        mut i: u64 = 0;
        while i + 4 <= n {
            z.store(&mut b.data[..], base + i);
            i += 4;
        }
        while i < n {
            b.data[base + i] = 0.0;
            i += 1;
        }
    }
}
```

- **Contract lines added to `clear`:** `0` (inherited entirely from `PlanarBus`'s 1 struct predicate).
- **Result:** `0` dev checks, `0` release checks.

## 4. Worked example: simplified power-of-two ring lookup

This simplified lookup follows the mask indexing of `flowdsp::ring_read_ch`; the fixture's real
`ring_read_ch` is longer (six parameters including `delay_smp: f64` and `ch: u64`, with a larger
`requires`). Audio delay lines index a circular buffer with a bitmask:

```grl
$no_alloc $no_panic $no_block pub fn ring_read_ch(
    ring: &[f64],
    base: u64,
    mask: u64,
    pos: u64,
    delay: u64
) -> f64 requires mask <= 1048576 && base + mask < ring.len() {
    ring[base + (pos.wrap_sub(delay) & mask)]
}
```

Because `(x & mask) <= mask` holds for every `u64` `x`, `base + (pos.wrap_sub(delay) & mask) <= base + mask < ring.len()` settles both the addition overflow and the slice index check in a single line.

## 5. Worked example: clamped float-to-integer LUT (synthetic)

`phase7-daw-12.grl` has no `lut_sample`; its `shp_interp` is a 32-tap ring interpolation. This
synthetic LUT lookup shows the clamping rule. Converting a float to `u64` traps on `NaN`,
infinities, or negative values, and `f64::clamp(lo, hi)` preserves `NaN`. State finiteness
explicitly:

```grl
$no_alloc $no_panic pub fn lut_sample(x: f64, lut: &[f64]) -> f64
    requires x.is_finite() && lut.len() >= 1024 {
    idx := x.clamp(0.0, 1023.0).u64();
    lut[idx]
}
```

Because `x.is_finite()` rules out `NaN` and `0.0 <= 1023.0`, `x.clamp(0.0, 1023.0)` is finite in
`[0.0, 1023.0]`, `.u64()` cannot trap and produces `0 <= idx <= 1023 < lut.len()`.

## 6. Linked struct fields & monotonic counters

- **Joint update of linked fields:** If `struct Span { lo: u64, hi: u64 requires lo <= hi }`, assign
  both fields together on a mutable reference (the `.*` place requires a typed reference or
  `Box<T>`): `fn set(s: &mut Span) { s.* = Span { lo: 10, hi: 20 }; }`. The predicate is checked
  once on the completed value instead of trapping halfway; a by-value `s` is rejected.
- **Intentional wrapping counters:** Do **not** invent a fake upper bound to silence an overflow
  check on a free-running sample clock or occurrence counter; write `.wrap_add(...)` explicitly:

```grl
n = n.wrap_add(1);
```

This keeps `$no_panic` honest: every remaining `+` is proved not to overflow, and every wrapping
counter is visible in source.

## 7. Enforcing and verifying proofs

- **`$no_panic`** guarantees no path inside the function can trap on overflow, division by zero,
  float conversion, or out-of-bounds indexing.
- **`$strict`** ([experimental](stability.md#experimental); on functions or methods, or `--strict-refinements` globally) turns any unproved
  `requires` call obligation into a compile error instead of a runtime check. Proved entry points
  (`.proved`) carry the callee's effects across `.iface` boundaries.
- **Independent IR validator (`compiler/validate.grl`, always on):** Every compile independently
  re-extracts premises from the lowered IR and verifies linear-arithmetic certificates via
  overflow-checked non-negative Farkas multipliers (B1.1). Passing `--verify-facts` to
  `grail build` / `grail check` additionally keeps runtime verification checks emitted so executing
  tests catches any unsound proof dynamically. (`--verify-lin-cert` is not accepted by `grail
  build` / `grail check`; it is a direct-compiler positive control used by
  `tools/test-prover-attacks.mjs`.)

## 8. Checklist when a proof fails

1. If `$no_panic` rejects compilation with `E6221`, temporarily remove `$no_panic` and run `grail build --report checks` (or `grail check --report effects:panic:<fn>`) to see exact `file:line:col` and check kind (`index`,
   `overflow`, `divide`, `conversion`, `refinement`, `check`, `other`, `assertion`); add
   `--release` for per-function totals.
2. Decide whether the missing fact is a **struct invariant** (state once on the struct), a
   **loop invariant** (`while`/`for`/`loop ... invariant <pred> { ... }`), a **caller
   precondition** (add `requires`), a **value clamp/mask** (`.min(...)`, `.clamp(...)`,
   `& mask`), or an **intentional wrapping counter** (`.wrap_add(...)`).
3. Keep preconditions minimal — one line per real invariant, never redundant guards inside inner
   loops.
