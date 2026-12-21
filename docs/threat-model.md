# Grail Threat Model

What a successful Grail build does and does not claim, what is trusted to make those
claims true, and the known holes. Grail has no soundness proof; the claims below are
enforced by construction and tests, stated precisely so they can be audited. The style
follows Rattle's threat model (`anthropics/rattle/rattle/docs/THREAT_MODEL.md`), whose
trust discipline round 2 adopts without its proof machinery
(`docs/design/surface-consolidation-round2.md`, Appendix).

## What a successful build claims

- **Memory safety modulo declared axioms.** Borrow/move/linearity checking, checked
  arithmetic (overflow traps in every build mode), and validated UTF-8 boundaries hold
  unless the program opts into `unsafe`, `extern "C"`/FFI declarations, or a foreign
  contract — each of which is an axiom the caller vouches for.
- **Refinement obligations are proved or checked.** Every `requires`/`ensures`/field
  predicate obligation is either discharged by the prover (and re-checked by the
  independent validator in `compiler/validate.grl`, recorded as a zero-overhead
  `.proved` entry), or kept as a runtime check that traps on violation. Under
  `$strict` (per declaration) or `--strict-refinements` (per build) an unproved
  obligation is a compile error instead.
- **Effects are computed and published.** `@no_alloc`/`@no_panic`/`@no_block`/
  `@no_suspend`/`@no_host`/`@deterministic` claims are checked against effect facts
  computed from bodies and recorded in `.iface` files; `grail iface diff` shows
  contract changes mechanically.
- **Errors cannot be silently dropped.** Must-handle results (`E6200`) apply on every
  normal exit path, including values inside containers.

## Trusted base

A bug in any of these voids the claims above, in whole or in part:

| Component | Trusted for |
|---|---|
| Frontend lowering (`compiler/native.grl`, `lexer.grl`, `types.grl`) | The MIR it produces really is the program the source says; a mis-lowering miscompiles silently |
| Prover + validator (`compiler/validate.grl`) | Proved obligations really hold; the validator re-derives them independently of the prover's search, but both share the predicate semantics |
| Comptime interpreter (`compiler/interp.grl`) | Compile-time evaluation (constants, statics, `@if`/`@for` unrolling) matches runtime semantics for the checked subset |
| Runtime (`compiler/runtime.grl`, `os-*.grl`) | Allocation, strings, tasks, FFI calling conventions |
| Backends (native asm, LLVM) | Emitted code preserves MIR semantics; enforced by parity/differential tests, not proof |
| Bootstrap seed (`compiler/bootstrap/`) | The seed binary that compiles the first tree compiler; the reseed chain (two byte-identical rebuilds per target) is the audit path |
| Build caches (fn-cache, module caches) | **Untrusted input.** See cache rules below |
| Library contracts (`lib/`) | `requires`/`ensures` statements in `lib/` are themselves trusted text; a wrong or vacuous contract proves wrong things convincingly |

## Not claimed

- **Liveness or termination.** A trap aborts; stack overflow is a trap at the call, so
  no contract below it is violated — the program simply stops. There is no totality
  checker.
- **Constant-time or side-channel resistance.** No timing, cache, or power claims.
- **Resource bounds.** Allocation can exhaust memory; comptime budgets (E6210) bound
  compile-time work only, not runtime work.
- **Foreign behavior.** An FFI declaration or `unsafe` block is an axiom: one false
  axiom voids memory safety for the whole program, exactly as a false `requires`
  voids the refinements that rely on it.
- **Hardware equivalence.** Code generators are tested against hardware and emulators
  across the supported targets; no machine model is proved.
- **Solver completeness.** The difference-logic prover is deliberately small: it
  rejects valid programs (felt in `$strict` mode). That is an availability limit,
  never a soundness hole — failure falls back to a runtime check or a refusal.

## Known holes and sharp edges

- **Misleading contracts succeed.** A predicate that binds a fresh variable
  (`requires x < LIMIT` where `LIMIT` is a parameter, not the intended bound), a
  vacuous `ensures`, or a `requires` restating the goal instead of restricting the
  input all check cleanly. Review contracts like code; the prover cannot tell intent.
- **Caches have poisoned builds.** Two incidents in the 0.9.0 release train: stale
  fn-cache entries survived a semantics change and produced wrong verdicts. The rule
  since round 2: cache keys carry the prover version, the validator version, and the
  semantics (scan) version; a mismatch is a miss, never a hit. Caches remain untrusted
  input — the audit path is a rebuild with a fresh cache (`--recheck` where offered,
  or an empty cache directory), and release builds run the byte-identical rebuild
  gate (two independent builds, identical bytes) so a poisoned cache cannot silently
  ship.
- **Contained traps abandon worker stacks.** Under `--trap-policy=contain`, a trap in a
  worker discards its stack without unwinding, leaking owners held on that stack and
  poisoning held mutexes; `TaskFailure` (`abandoned_stacks`, `poisoned_locks`) and
  `task::containment_stats()` report what was abandoned, and `W0003` warns heuristically
  (not a proof). Use `--trap-policy=abort` (or `[package] trap_policy = "abort"`) for
  process-fatal traps with zero stack abandonment, or keep linear owners outside
  `task_scope`.
- **Foreign calls block workers.** `extern "C"` calls run synchronously on the calling
  worker; a blocking foreign call stalls structured concurrency for that scope.
- **Ambient authority is the default.** `host::` is available without ceremony;
  `authority::Root` is the opt-in capability discipline (decision B2). Programs that
  need least authority should thread a `Root` explicitly.
- **Opaque frame writes are conservative.** Where the native backend cannot see
  through an opaque frame, programs are rejected or witnesses are required rather
  than assumed safe (see `compiler/NATIVE.md`).
- **Transformations are trusted.** `grail fmt` (including `--migrate` token rewrites)
  and derive expansions emit source that still passes the full checker, but a wrong
  rewrite changes the program you reviewed. Diffs from migrations deserve review like
  any other edit.

## Audit path

1. Rebuild twice from a clean cache; the two binaries must be byte-identical
   (the release gate, and the reseed chain for the bootstrap seed).
2. Run the corpus under `--check` (interpreter) and both backends; the differential
   suites treat the interpreter as the oracle.
3. For a suspected cache poisoning, rebuild with an empty cache and compare.
