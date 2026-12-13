# Carry types to LLVM? A dot-product countertest

**No-go on widening the IR for code quality on this evidence.** Direct SSA
eliminates substantial intermediate work, but the release lifter already recovers
strict floating operations and the relevant bounds distinction. After optimization
there's no function-size or scalar arithmetic advantage here. Keep a narrow typed
path as a candidate for simplifying proofs, not a demonstrated speedup.

From repo root (baseline `2d7da2a1`, Linux x86-64), Python 3 stdlib plus required
`clang`, matching `opt`, GNU `nm` and `objdump`:

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/lowering/run.py
```

`run.py` takes `dot` verbatim from `bench/dot_f{32,64}.grl`. **Lift** uses the
released compiler's separate-unit LLVM path (`--range-facts`, wrap, no entry),
not the build driver, cache, or ThinLTO. **Direct** recognizes just this loop,
checks widths and lowers a typed reduction to LLVM. Both use the same word ABI,
LLVM verifier and clang `-O2 -ffp-contract=off`. See `docs/design/typed-ir.md`
for the prior fact-table approach; the flags follow `compiler/cli.grl`.

Sample (LLVM 23.1.5, binutils 2.47), lift → direct, `f_main_dot` only:

| kernel | raw IR | allocas / bitcasts | O2 IR | x86 instructions | bytes |
|---|---:|---:|---:|---:|---:|
| f32 xy | 163→28 | 8/18→0/1 | 86→81 | 62→62 | 230→230 |
| f64 xy | 123→27 | 8/6→0/1 | 87→80 | 58→61 | 226→226 |
| f32 xx | 170→18 | 8/18→0/1 | 67→62 | 46→46 | 159→159 |

Static counts (one instruction per IR line; x86 includes padding and cold code),
not execution counts or compile times. All six have five scalar multiplies and
five adds. Both routes match all 132 serial, per-operation rounded oracle results
as widened binary64 bits, including empty, shared-data, longer-y and cancellation
cases. Mixed f32/u32 is rejected at compile time only.

`i < x.len()` covers x, **not** y: one `rt_fail` site before/after O2, zero for
the xx control. Only valid finite inputs run; the separately linked trap stands
in for an uncalled runtime failure. Counting sites doesn't prove guard correctness.
Assume live immutable 8-aligned `{data,len}` prefixes, valid storage, nonreturning
failure and default rounding. Direct uses align 1 element loads, no `inbounds`,
`noalias` or fast math. No NaN payload, mutation, cleanup or full-frontend claim.

A bit mismatch, lost guard or verifier failure disqualifies the rival. Reopen the
wider decision if more kernels (especially changing bounds and calls) show
repeatably less optimized loop work or lower matched end-to-end compilation cost
with equivalent safety. A smaller input to LLVM alone isn't that test.
