# Writing Contracts in Grail (Worked Examples from Audio DSP)

Grail checks integer overflow, division by zero, and slice/vector bounds in both dev and release
builds. When a hot path — such as a real-time audio callback marked `$no_alloc $no_block $no_panic`
— cannot afford runtime aborts or per-sample bounds checks, **contracts** (`requires`, `ensures`,
struct predicates, and `$strict`) let the compiler's deterministic prover settle those checks at
compile time and verify every removal with `--verify-facts`.

This guide uses real kernels from the Mothership DAW (`dspbuf` planar audio buffers and `flowdsp`
delay/oversampling filters) as worked examples.

## 1. Inspect residual checks first

Never guess which checks remain in a function. Ask the compiler directly:

```bash
grail build src/main.grl --report checks
grail build src/main.grl --release --report checks
```

Each line prints `function`, `file:line:col`, and check kind (`index`, `overflow`, `divide`,
`conversion`, `refinement`). Any check the prover settled disappears from the listing.

## 2. State structural invariants once on the struct

A planar audio bus stores `channels * stride` contiguous samples in `data`, with `frames <= stride`:

```grl
pub struct PlanarBus {
    pub data: []f64,
    pub channels: u64,
    pub stride: u64,
    pub frames: u64,
}
```

Without a contract, every function taking `b: &PlanarBus` has to re-check
`b.data.len() >= b.channels * b.stride` (or guard the product against overflow) before indexing
`b.data[ch * b.stride + i]`. With a struct invariant / precondition:

```grl
requires b.channels <= 64
requires b.stride <= 65536
requires b.channels * b.stride <= b.data.len()
```

three facts immediately follow inside every loop `for ch in b.channels` and `for i in n` (where
`n := frames.min(b.stride)`):

1. `ch < b.channels` and `i < b.stride`.
2. By the row rule (`ch < channels` and `i < stride` implies `ch * stride + i < channels * stride`),
   `ch * b.stride + i < b.data.len()` — **zero index checks inside the inner sample loop**.
3. Since `channels <= 64` and `stride <= 65536`, `ch * b.stride + i` cannot overflow `u64` — **zero
   overflow checks on index arithmetic**.

## 3. Worked example: planar bus clear & dry/wet mix (`dspbuf`)

In `dspbuf::mix_dry_wet(dst, dry, wet, frames, mix)`:

- **Before contracts:** `--report checks` lists 26 residual checks (index checks on `dst.data`,
  `dry.data`, `wet.data`, plus overflow checks on `ch * stride + i`).
- **Preconditions needed (one per buffer shape):**
  - `b.stride <= 65536 && b.channels <= 64` (rules out `ch * stride` overflow)
  - `b.channels * b.stride <= b.data.len()` (proves every `ch * stride + i` in bounds)
- **Result:** All inner-loop index and address-overflow checks are proved away at compile time; the
  remaining function checks only the single entry precondition when called from unproved callers,
  and calls from proved callers jump straight to the proved entry point with **zero checks**.

## 4. Worked example: power-of-two ring buffer (`flowdsp::ring_read_ch`)

Audio delay lines index a circular buffer with a bitmask:

```grl
ring[base + ((pos - delay) & mask)]
```

Here the prover needs two facts:

1. **Bitmask upper bound:** for any `u64` `x`, `(x & mask) <= mask`.
2. **Precondition on the ring slice:** `requires base + mask < ring.len()` (with `mask <= 1_048_576`
   and `base <= ring.len()`).

From those two lines, `base + ((pos - delay) & mask) <= base + mask < ring.len()`, proving every
tap in a 4-point Hermite interpolator or 32-tap halfband FIR (`ring[base + ((n + k) & 31)]` with
`requires base + 31 < ring.len()`) without a single runtime bounds check inside the filter.

## 5. Worked example: monotonic write cursors and intentional wrapping

Sometimes an arithmetic check is **not** a missing bound — it is a genuinely unbounded counter that
wraps over long sessions (for example, a running sample clock `t.written += samples` or a monotonic
tag counter). Do **not** invent a fake upper bound to silence an overflow check on a free-running
counter; state the wrapping intent explicitly with `.wrap_add(...)`:

```grl
t.written = t.written.wrap_add(samples);
```

This keeps `$no_panic` honest: every remaining `+` is proved not to overflow, and every wrapping
counter is visible in source.

## 6. Enforcing proofs with `$strict` and `$no_panic`

- Put `$no_panic` on a kernel to guarantee that **no path** inside it can trap on overflow,
  division by zero, or out-of-bounds indexing.
- Put `$strict` on a function (or pass `--strict-refinements`) when calling contracted helpers so
  any unproved obligation becomes a compile error instead of a runtime check at the call site.
- Run `--verify-facts` in tests so the independent fact validator double-checks every emitted proof
  fact against the lowered IR.

## 7. Checklist when a proof fails

1. Run `grail build --report checks` to see the exact file:line:col and check kind (`index`,
   `overflow`, `divide`).
2. Check whether the value is bounded by a **caller invariant** (add `requires`), a **type/clamp
   bound** (`.min(...)`, `.clamp(...)`, `& mask`), or **intentionally wraps** (`.wrap_add(...)`).
3. Keep preconditions minimal: one line per structural invariant (buffer capacity, mask span,
   non-zero divisor), never redundant assertions inside inner loops.
