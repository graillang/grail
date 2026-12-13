# One SIMD removal: validate the site, not a “proved” bit

**Decision:** keep the check unless the consumer can reconstruct the bound for
this exact access. A hint `(a,b,lanes)` need not be trusted or persisted. Even
swapping two safe functions can preserve check counts but change results.

From repo root (baseline `2d7da2a1`, Linux x86-64; Python 3 stdlib and the
release compiler only; temporary assembly, never linked or executed):

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/witness/run.py
```

```text
wrap: 78/256 removals validated, 178 checks retained; 65536 oracle states
verify-facts retained; rejected forged hints, 9 code swaps/edits and 6 source replays
```

`run.py` isolates the `copy_group` load from `tests/simd/ranges.grl`, varying
`a,b` in 0..15. It tests the observable decision of `pv_simd_range` /
`simd_elements` in `compiler/native.grl`, not an exported compiler certificate.
The validator independently expands the hint into **both** the exact Grail
fragment and the full expected unchecked native function. Two unsigned `jb`
branches and a `jz` gate the load. Slots −8 and −24 still hold the original
slice and index; `movups` reads 16 bytes at `data + 4*i`. Unknown shapes fail
closed. Retention uses only a carry/saturation, comparison and trap pattern;
`--verify-facts` is a positive control for that pattern at (4,4).

For unsigned length `n`, the guard is `a <= n && i <= n - b` (wrap).
If `a >= b >= 4`, subtraction is exact and `i + 4 <= n` over the integers.
Conversely if `a < b`, choose `n=a, i=(n-b) mod 2^64`: subtraction
wraps and `i > n`. If `a >= b` but `b < 4`, take `n=a, i=n-b`.
Each violates a lane bound. The separate four-bit oracle enumerates every
`(a,b,n,i)` and checks lanes directly, including hypothetical unchecked code
for every retained case.

**Falsifiers:** an accepted out-of-range lane, wrong operand, stale write or
replayed claim defeats the gate. A changed compiler decision or harmless
instruction/label drift also fails the run, not necessarily a soundness bug.
Assumes valid stable slice, ABI, stack and instruction semantics; the template
is manually audited, not a machine proof. No general parsing, alias analysis,
store/loop rule, other backend, full lowering or binary correctness claim.
