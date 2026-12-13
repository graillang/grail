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

The idiomatic `checked_*` chain is now *cheaper* than the manual guard it was measured against in
both profiles: the guard compares against a precomputed limit and then repeats the check `*` and `+`
make, where `checked_mul(10)?` is one multiply and one branch on its carry.

## What changed

### Constant expressions over named constants (backlog 1)

`const K: u64 = 3000;` used as `x * (K / 1000) + (N - 1)` emitted a `divq` and a `subq` at run time:
only two *untyped literals* were folded. Now an operand that is a named integer constant, a value
parameter (`fn f<@m: u64>`) or a constant expression already folded from them marks its token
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
inline: the product of the magnitudes must fit in 64 bits (`mulq` and its carry) and then in the
result's sign range; no call and no division.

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

## Backlog

| # | Gap (as reported) | State |
|---|---|---|
| 1 | Named constants not folded in dev builds | Done (above) |
| 2 | `checked_mul(10)?.checked_add(d)?` 2.5× a manual guard in dev, +18% release | Done (above): now below the guard in both |
| 3 | 4-word record with a `&mut self` helper (SipRound) doubles dev instructions | Partly done (above): 1.83× → 1.40× the hand-inlined form in dev; equal in release |
| 4 | Native SIMD dot product ~7× slower than release: vectors round-trip through memory | Open |
| 5 | map/filter/fold chain over 64-element batches ~1.7× a loop | Reproduced: 335 M vs 157 M instructions in release, 958 M vs 312 M dev; each pipeline boxes the two composed closures (`rt_flat_box`) and calls the fold out of line. A single fold matches the loop (167 M) |
| 6 | Checked-arithmetic cost in release on `bench/` | Open |
