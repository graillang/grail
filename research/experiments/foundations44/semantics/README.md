# Surface decisions without compatibility constraints

**Use tagged sums, exhaustive match and ordinary returns as the core.** Keep propagation
as checked shorthand, not a convention inferred from declaration order or spelling.

From the repo root (Linux x86_64, baseline `2d7da2a1`, Python 3 stdlib, no optional tools):

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/semantics/run.py
```

## 0.6.0 observations

- Reverse two alternatives carrying distinct records A and B. `!` changes A → B on
  plain unions and Left/Right enums, stays A on Ok/Err and Some/None enums. Both
  `?` and `??` reject **all four**. `B!A`, `!A`, `A?` and either ordering of two
  failures yield A. `?` refuses to forward a failure as success.
- Input 7 on each path prints **8 / 107** (increment success, add 100 to observed
  error) with `?`, manual match/return, either plain union order and either generic
  enum order. The last needs no wrapper record even for identical payload types;
  structural `u64!u64` is rejected.
- `fail();` for `Fault!u64` and `!u64` prints **19 then 42**: called, failed,
  continued without warning. An unused binding also checks. `try_join` rejects
  both discards but permits `.ignore_failure()`.
- Plain numeric record reuse checks; adding a string or `@move` breaks it; borrowing
  works. Missing `limit` fails; `..` fills zero and declared retries (**0/3**);
  writing only limit gives **9/3**. `..` respects field privacy.
- Raw reads need a block or `unsafe fn`; foreign calls are gated. A harmless
  `unsafe fn` identity call fails directly outside a block but checks via ordinary
  `Fn(u64)->u64`. Even inside a block, double move fails.
- Function reuse off above. With it on, identical `@move` double use fails cold,
  **passes after checking the plain declaration** at the same path, fails again
  changing a literal in the body. Require cold/warm agreement on policy edits.

## Proposed rules (not implemented)

1. Only designated `Result<T,E>` and `Option<T>` support `?`, `??` and explicit
   `expect(reason)` instead of postfix `!`. Require `Ok`/`Err` constructors even
   for `Result<T,T>`; select by tag identity, never by payload. Represent several
   errors as one named sum; require explicit mapping between different E types.
   Evaluate once: `?` returns Err unchanged (None only into Option) with normal
   cleanup; `??` lazily handles failure; `expect` aborts. Other sums require match.
2. Make Result must-handle on every normal exit. Transfer the obligation on moves;
   reject implicit drop, unused locals and overwrites. Return, explicit handling,
   propagation or an explicit discard discharges it. Keep ordinary values and
   absence distinct from failures. Prefer explicit public error types over `!T`.
3. Private fields, move by default; opt into Copy only with copyable fields and
   no Drop or loans. Require all fields unless `..` requests declared defaults
   for accessible fields; no synthesized zero. This costs annotations but makes
   adding a field a declaration-site check for Copy and exposes missing policy.
4. Separate caller obligation (`unsafe fn`, preserved in callable types, never
   coercible to safe `Fn`) from implementation permission (local `unsafe` block
   even inside that function). Keep ownership checks. Export a checked wrapper
   only when it establishes the preconditions.

## Falsification and limits

A changed witness type, diagnostic, warning, cache contrast or output fails this
release snapshot. Divergent outputs under reordering or manual expansion would
undercut the smaller-core argument. Only safe positives execute; extraction with
`!`, unsafe/FFI, task and negative cases are check-only. No proof of runtime
safety, cache cause, cleanup equivalence or general expressiveness. See earlier
`propagate33`, `enums32` and `records30` for historical ownership controls.
