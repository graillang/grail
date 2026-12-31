# Check removal: an independent validator for every removed check

Status: **implemented** (2026-12-13) for every check the compiler removes: bounds checks on
indexing, SIMD lane ranges, overflow checks on `+`, `-` and `*`, zero checks on `u64`
`/`, `%` and their compound assignments, `for x in v` element reads,
refinement obligations at calls, assignments and returns, and the accessor checks the LLVM
lifter's range facts remove in release builds.

The [foundations plan](foundations-plan.md) asks for "untrusted optimizer facts": an optimisation
that removes a check hands its reasoning to a small validator that recomputes it for the exact
access, or the check stays. The [witness study](../../research/experiments/foundations44/witness/README.md)
showed why a "proved" bit is not enough. Swapping two safe functions keeps the check counts and
still changes results, and a hint is only worth what the consumer can rebuild from the code itself.

## Shape

`compiler/validate.grl` (module `validate`, about 1,300 lines) does not read the prover's facts,
atoms or IR. At each removal site, `compiler/native.grl` passes the claim: which sequence, which
index or operand tokens, how many lanes, which relation of which terms, and at which token. The
validator then rereads the token stream around that exact access:

- **Dominance.** It walks out through the enclosing blocks and collects what holds at the access.
  That is the conditions of `if`/`while` headers, the negated condition of a plain `else`, `for v in
  A..E` bounds, `for i, x in v`, `match` arms with literal patterns and guards, early exits
  (`if C { return; }`), refined parameters (`i: u64 requires i < s.len()`), and the left operands of
  `&&` and `||` in the same expression. It stops at closures, `defer` bodies and function
  boundaries.
- **Definitions.** It reads bindings (`n := v.len()`, `m: u64 = 8`), literal vectors and `T[v; N]`
  lengths, `v.copy()`, clamps (`if b.len() < n { n = b.len(); }`), push loops (`for i in N {
  v.push(..) }` after `mut v := T[];`), `a - e <= a`, literal arithmetic, module constants and
  refined record fields. With contracts checked (the default), it also reads a function's
  `requires` and, for `x := f(..)` with `f` in the same file, `f`'s `ensures` about `result`.
- **No intervening change.** Between where a fact starts to hold and the access, the names it
  relates must not be written or lent. That rules out assignments and compound assignments, `&mut`,
  new bindings (patterns, `for` variables, closure parameters), method calls other than `len()`
  and `copy()`, and passing a sequence as a bare argument except to a built-in vector load.
  For a SIMD access with two bare operands, check at the first operand: the current store isn't
  an intervening call. A loop between the two, or the loop a `for` bound comes from, is
  scanned as a whole: its next iteration runs the code after the access
  too. Clamping writes keep upper bounds, `push` keeps lower bounds on a length, and a swap of two
  sequences known to be the same length keeps both lengths.
- **Arithmetic.** It runs its own difference-bound closure (shortest paths over `x - y <= c`, every
  term at least 0, every length at most 2^57) and an interval reading for `+`, `-`, `*`, `/`, `%`
  and `&` with literals. Arithmetic is checked in every build, so a subtraction that ran did not
  trap: `a - k` in a guard also says `a >= k`.

Anything else fails closed and the check stays. Under `@strict` the obligation is then reported
as unproved, as for any other refinement the build cannot discharge.

`GRAIL_REMOVALS=1` prints `removals A/P ...` per compiler process: accepted and proposed removals by
kind (index, SIMD, arithmetic, `for x in v`, refinement, fixed-array SIMD). `GRAIL_REMOVALS=2` also
names each site where a proposed removal was kept.

## Agreement with `--verify-facts`

`--verify-facts` now counts the same accepted removals at every site (it used to skip SIMD and
`for x in v`) and keeps each of their checks. `bun tools/check-removal-test.mjs` compiles the
bench programs both ways and requires the same accepted counts, kind by kind. Today: 31 programs,
1,706 of 1,775 proposed removals accepted.

## Negative tests

`tests/native-cases.json`, `check-removal-*`: each uses `--forge-index-facts`, which claims a proof
for every index and lets only the validator decide. These cases keep the check and trap:

- a forged fact with no guard;
- a write between guard and access;
- the index reassigned between guard and access;
- a mutable loan passed to a call between them;
- a guard on another sequence (a code swap);
- a guard whose block does not contain the access (stale source);
- a guard over wrapping arithmetic (`i.wrap_add(1) <= v.len()` with `i = u64::MAX`);
- a write later in a `for` body that reaches the next iteration.

A positive control shows that a forged claim backed by a real guard is still removed.

## What stays checked

| Program | Checks kept | Instructions (cachegrind) |
|---|---|---|
| 18 bench programs (`bench/*.grl`) | the same residual checks as before in every program (`--report checks`) | matmul 8,423 M, sieve 5,177 M, sort 8,343 M, ecs 44,623 M, fnv 8,188 M, dot_f32 3,472 M: unchanged |
| bench removals | 444 of 446 proposed accepted; one each kept in `sort` (merge `else` branch) and `sieve` (`count += 1`) | |
| the compiler's own sources | 5,344 of 6,160 index and 3,035 of 3,525 overflow removals accepted (87% and 86%) | |

The prover has reasoning the validator deliberately does not repeat: lengths of statics evaluated
at compile time, `par_for_zip` chunk lengths, loop-carried bounds such as `count += 1` in a sieve,
and merge-sort's `else` branch, where the bound follows from a loop invariant over three counters.
Those checks stay.

## Cost

Measured on Linux x86-64 against the compiler without the validator (same base commit), on a
shared, loaded host:

- **Build time.** Compiling the compiler's 26 source files took 19.0 s before and 18.6 s after
  (median of three interleaved runs). The difference is below the host's noise. Each validator query
  walks only the enclosing blocks of one access.
- **Instructions.** Six bench programs run with exactly the same instruction count (table above):
  the validator accepted every removal on their hot paths.
- **Kept removals.** About 13% of the compiler's own removals are kept, mostly in long functions
  with loop invariants. Bench and corpus programs keep about 4% (1,706 of 1,775 in
  `check-removal-test`).

## The LLVM lifter's range facts

The `--range-facts` lifter (`compiler/llvm.grl`, release builds) derives its own interval facts from
the native instruction stream. It used to remove an accessor's bounds check whenever its fact
proved the index. Now each accessor call carries the validator's verdict for the source access it
implements, in the same per-call header fact the lifter already reads (`fact_header_arg`, keyed by
the call's ordinal among calls to that accessor). The check goes only when both the lifter's fact
and the validator agree, so a wrong range fact alone removes nothing. `--verify-facts` re-emits
the check as before. `tools/test-facts.mjs` covers the lifter's fixtures under both verdicts.

## Unsigned division and remainder

The unsigned word path only needs a nonzero right operand. For a literal,
`validate::positive_literal` reads the digits directly (including binary,
octal, hexadecimal and separators). For a named term, `validate::terms_ok`
reconstructs `d != 0` at the divisor, not before the left operand: evaluating
`clear(&mut d) / d` can invalidate the guard. Prove the whole operand, not
its first token. In `n / (d - 1)` the fact `d != 0` is insufficient. This
rule does not remove a signed overflow check or any other check performed
while computing the operands.

## Arithmetic inside interpolations

An interpolation has its own tokens. Find the operands there, not at the same
indices in the outer file. For a whole binary operation on immutable `u64`
locals and literals the validator can reconstruct the facts at the surrounding
string token: `for i in n { println(f"{i + 1}"); }` cannot overflow. This
does not prove `i + 2` or the successor at an inclusive upper bound. Earlier
holes may run arbitrary code. In `f"{clear(&mut d)}:{12 / d}"`, even a
nonzero guard on entry is insufficient. Mutable operands, nested holes, calls
and subexpressions do not get the outer environment.

## Interface for new facts

A new prover fact that removes a check calls the validator at its removal site: `validate::index_ok`
for an index, `validate::terms_ok` or `validate::bound_le_ok` for each bound of a slice, `validate::lanes_ok` for a SIMD range, `validate::arith_ok` for an operation,
`validate::vlin_call_ok` for a linear call-site `requires` check, `validate::float_cast_ok` /
`validate::float_cmp_ok` for clamped/finite float proofs, and `validate::terms_ok` for a relation
between named terms. Count the call with `vd_count` and take the removal only if it returns true.
If the validator does not recognise the new shape, add the rule to `compiler/validate.grl`, keep it
local and syntactic, and add a forged negative test next to the existing ones.

## Linear-arithmetic multiplier checking (B1.1)

For bounded linear integer proofs (`pv_lin_entails` -> `validate::vlin_entails_mode`), the
independent validator **always** re-extracts every premise independently from source/IR — it never
trusts solver-supplied premises. Alongside the proof, `pv_lin_entails` records a compact Farkas
multiplier certificate (`validate::LinCert`: `goal_mult` plus `(vars, coefs, rhs, mult)` terms for
each premise row with a positive weight). `validate::vlin_check_cert` verifies the certificate
fail-closed in $O(k)$ time before running Fourier-Motzkin:

1. Every multiplier (`goal_mult` and every `term.mult`) must be non-negative (strictly positive on
   terms).
2. Every referenced term must structurally match a row in `validate.grl`'s own independently
   extracted premise table (unknown variables or non-existent facts are rejected immediately).
3. The overflow-checked weighted sum (`vlin_mul` / `vlin_add`, failing closed on any `i64`
   overflow) over `goal_mult * (-goal)` plus each `term.mult * rows[matched]` must cancel every
   variable coefficient to `0` with strictly negative right-hand side (`0 <= acc_rhs < 0`).

`tools/test-prover-attacks.mjs` pins all three forged-multiplier controls
(`--forge-lin-mult=neg`, `--forge-lin-mult=overflow`, `--forge-lin-mult=missing`, all rejected with
`E6221`) alongside a zero-fallback positive control (`--verify-lin-cert`), in addition to 38 pinned
adversarial attacks and 21 `--forge-index-facts` controls.

### Independent per-file & per-settle indexing

To stay within the Phase 7 compile-speed budget without weakening validator independence,
`validate::append_index(&t, &src, &mut braces)` appends a flat `u64` scan index (top-level `fn`
declarations carrying `ensures`, `struct` declarations and whether they carry `requires`, `const` /
`static` declarations, and whether `as u64` appears) directly after `braces[0..t.len()]`, computed
purely from raw tokens and source bytes. Inside `validate::settle`, `build_write_index` scans the
enclosing range once to collect candidate write/binding/mut-borrow token positions so every fact's
kill check binary-searches only candidate sites instead of rescanning the full function body. Both
structures are owned entirely by `compiler/validate.grl` and transparently fall back to direct token
scans when an unindexed `braces` slice is passed.
