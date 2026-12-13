# Escape: a callable bound's fresh lifetime lost by region-number collision

**Verdict: confirmed unsound, with a different cause.** `grail check` accepts a generic
result `R` that carries the bound's fresh parameter borrow. In 17 of the 43 invalid probes this
lets the borrow outlive its source, including std `T[]::filter_map`. The cause is not "the callee
has no lifetime parameter". `callable_tied_param` compares region *numbers* from two lifetime
namespaces, the callee's bound and the argument's own signature. Adding `<s>` only moves the
collision; it is not a workaround.

From the repository root (Linux x86_64, source `2d7da2a1`, release compiler `dc3a73b5f674`):

```sh
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/escape/run.py
```

Python 3 stdlib only. It runs only `grail check`, in a scratch directory with its own
`GRAIL_CACHE_DIR`. Nothing is built or run. `GRAIL=` overrides the compiler, but the script refuses
any binary whose SHA-256 is not the baseline's. It prints one row per case and exits 1 if any result
differs from the 0.6.0 column, so a fix lands as a deliberate table edit.

## Results (0.6.0)

`sound` is what the higher-ranked bound requires. `bound` means the existing "does not meet the
callable bound … fresh on every call" error. `lt<n>` means the callee
`scoped<…, R, F: Fn(&[u8]) -> R>` declares `n` lifetime parameters.

| Pair | 0.6.0 | Note |
|---|---|---|
| direct `pull` kept across `pull` / returned from local | E0008 / E0010 | control |
| finding: `scoped(&mut d, identity)` kept / returned from local | ok / ok | **hole** |
| `lt0` / `lt1` / `lt2` with named `identity` | ok / bound / bound | |
| … typed closure `\|s: &[u8]\| s` | bound / **ok** / bound | `<s>` *opens* this one |
| … bare closure `\|s\| s` | **ok / ok / ok** | never caught |
| … `fn via_b<a, b>(s: &b [u8]) -> &b [u8]` | bound / **ok** / bound | falsifier, below |
| `F: Fn(&a [u8]) -> &a [u8]` (concrete tied result) | E0008 / E0010 | sound |
| `R: Owned` | rejected | sound mitigation |
| closure-typed param `f: Fn(&[u8]) -> R` (named, closure) | E0010 | caught in callee body |
| `fn(&[u8]) -> R` pointer | E0004 | fn types are not higher-ranked |
| interface `type Out = &a [u8]` lending impl | E0010 | impl rejected |
| `&u64` instead of `&[u8]`, `lt0` / `lt1` | ok / bound | same hole |
| `&Decoder` instead of `&mut`, `lt0` / `lt1` | ok / bound | same hole |
| two arguments, returning first / second, `lt0` / `lt1` | ok / bound (both) | same hole |
| callee returns `f(v[..])` of its own local `v`, F bound | **ok** (named and closure) | callee-side hole |
| same with closure-typed param | E0010 | |
| std `u8[..].filter_map(some_ref)` / `(\|x\| Some(x))` | **ok / ok** | std hole |
| std `filter_map(\|x: &u8\| Some(x))` | bound | |

Every valid control is accepted: `score`, `|s| s.len()`, the concrete tied result, `R: Owned`, fn
pointer, interface, owned `filter_map`, `par_chunks_reduce`, and `v.iter().map(|x| x)`. There are
0 false rejects.

## Cause (`compiler/native.grl`)

1. **Numbering.** Regions are indexes into the declaration's `rnames` (`fresh_lifetime`, 20820).
   A function header runs `lifetime_parameters` (28095), then `resolve_callable_bounds` (28103).
   That parses each bound with `parsing_input = 1` (15432) before the parameter list. So the elided
   `&[u8]` in `F: Fn(&[u8]) -> R` gets region `n+1`, where `n` is the number of declared lifetimes.
   A named argument numbers its own signature from 1: `identity` uses #1, and `via_b` uses #2. A
   closure literal also restarts at 1: `env` is #1, so its first elided parameter is #2 (55628–55632).
   An unannotated closure parameter copies the bound's type verbatim, `ty = hint_params[index]`
   (55661), so `|s| s` carries `n+1` on both sides.
2. **Inference.** `infer_from_callables` (15248) / `infer_callable` (43780) set
   `R := the argument's result type` (`map[arg] = actual`, 43804), still carrying the argument's
   region number.
3. **The check.** `meets_requirement` (15366–15367) and the call-site check (17024, 17035) call
   `callable_tied_param(actual, bind_types(bound, map))`. `callable_tied_param` (15269) first asks
   whether the bound's parameter region is "free" by comparing it with the regions of the bound's
   other parameters and result (15299, 15306). Those come from the substituted bound, so they include
   `R`'s foreign number. When that number equals `n+1`, the parameter counts as already tied by the
   bound, and the loop `continue`s. The argument-side test, where the parameter region reaches the
   result (15338), is skipped.

Every row in the table follows from this. `lt0`+`identity` collides as 1 = 1. `lt1`+typed closure
collides as 2 = 2. `lt1`+`via_b` collides as 2 = 2. The bare closure always collides at `n+1`. The
same comparison would mis-read a context type parameter `C` instantiated with the caller's regions.

After the bound passes, nothing else catches the escape. `captured_bonds` (47858, comment at 47899)
treats a reference argument as "lent for the call only", so the caller never ties `R` to `&mut d`.
That is correct only if the bound check holds. On the callee side, a call through the
specialisation's `F` (`callable_calltype`, 15530) does not make `validate_return` (8872) see the
callee-local loan in `keep(identity)`, while the closure-typed-parameter version does. I did not
root-cause that second gap.

## Proposed minimal rule

**R1 (required, bound side).** A region in a callable bound's parameter is higher-ranked when both
of these hold:

- it was minted for an elided reference while that bound was parsed (not a declared lifetime of the
  fn or impl);
- the *declared, unsubstituted* bound names it in no other parameter and not in its result.

Type parameters (`R`, `U`, `C`) name no region of the bound. The caller instantiates them outside
the binder, so they can never make the region tied. Decide freeness on `id - CALLABLE_BOUND` before
`bind_types`, and record the minted set in `resolve_callable_bounds`. Keep the existing
argument-side test, which compares regions within one signature. That test errs conservative even
for hinted closure parameters. Do not compare region numbers across the callee/argument boundary.

**R2 (defence in depth).** In a specialisation, give a call through a callable-bound `F` the same
result bonds and `validate_return` that a closure-typed parameter gets, so `callee-local.*` fails
in the callee even if R1 regresses.

The suggested caller-side rule, "tie an instantiated borrowed `R` to every reference argument", is
**not sufficient on its own**. It would catch `finding.*`, `u64`, `shared` and `two.*`. It cannot
catch `callee-local.*` or `filter_map`, because there the borrowed item is the callee's own local.
`filter_map` pops `value` and passes `&value`, so the source is gone before the caller sees the
result.

**Regression cases** are the `run.py` rows. The fix must flip every `HOLE` row to a rejection
(`bound` is expected) and leave the 10 `accept` rows accepted, especially `std.iter.SliceIter.map`.
That row uses a *declared* `a` in `G: FnMut((&a T)) -> V`, which R1 must keep non-fresh.

## Exposure of other generic constructs

- **Exposed:** std `vecs::filter_map<U, Cb: FnMut(&T) -> U?>`, and any user API with
  `F: Fn(&X) -> R` where `R` is not `Owned`. That covers named fns, bare closures, `&T` or
  `&mut T`, and any arity.
- **Same function, impl bounds:** `impl_bindings` → `meets_requirement` uses the same check, so it
  is exposed by construction. I have not probed it (see limits).
- **Not exposed in these probes:**
  - `pool` (`reduce`, `par_chunks_reduce`, `range`, `run`, `join`, `spawn`) and every `sync *_with`:
    their `R` is `Owned`, and `reduce`'s leaf takes no reference.
  - The `iter` adapters: their reference parameters use the declared `a`, or they return
    `bool`/`u64`.
  - `thread::with_current` and `Local::with`: these are closure-typed parameters. They are rejected
    (E0010 in the callee body; "no declared frame source").

A scan of `lib/` (`rg` for reference-taking callable types with a capitalised result) found no other
`F:`-bound case.

## Falsifier

This snapshot is falsified if any of the following happens:

- a cell changes;
- `lt1.via_b.alive` is rejected while `lt0`/`lt2` are rejected. The numbering cause predicts that
  exactly `n = 1` slips; a "no lifetime parameter" cause predicts that `n ≥ 1` all reject;
- the bare-closure rows are rejected under the current code.

A fix that only special-cases `n = 0`, or that tells users to add `<s>`, is refuted by
`lt1.typed-closure` and `lt*.closure`.

## Limits

- Check-only. No program was built or executed, so the use-after-free is inferred from the accepted
  types and the callee bodies; it was not observed.
- One release binary and its stdlib.
- I proposed the fix but did not implement it in the compiler, so R1 is not verified to have zero
  fallout beyond these rows and the `lib/` scan.
- Impl-level callable bounds and `FnMut<…, Owned>` variants were not probed.
- The second gap (`callee-local.*`) is localised only to the call-through-`F` path, not to a line.
