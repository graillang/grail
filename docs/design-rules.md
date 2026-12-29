# Grail Design Rules (One Page)

Every language decision in Grail follows twelve small rules. When a design question arises, these
rules settle it; every rule is pinned by automated tests in `tools/`.

1. **Affine ownership, explicit aliasing, zero GC.**
   Every owned value has one owner and drops deterministically at scope exit (`defer`/`errdefer` run
   in LIFO order). Borrows are shared (`&T`) or exclusive (`&mut T`), statically checked for aliasing
   and lifetime escape (`E0006`–`E0010`). Linear types (`$linear struct`) and must-handle results
   (`E!T`, `!T`) cannot be silently discarded (`E6200`–`E6202`).
   *Tests:* `tools/test-composition.mjs` (`t09`, `t10`), `tools/loan-facts-test.mjs`, `tools/test-cli.mjs`, `book/examples/file-chunks.grl`.

2. **One spelling per intent — costs and boundaries are visible.**
   Heap allocation (`Box::new(v)`, `[]T::with_capacity`, `f"..."` values), copying (`.clone()`,
   `.to_vec()`, `.to_string()`), wrapping (`wrap_add`), traps (`.expect("why")`), and unchecked code
   (`unsafe`) are written explicitly where they happen. `println(f"...")` streams literals and
   scalar/`&str` holes without allocating.
   *Tests:* `tools/test-removed-spellings.mjs`, `tools/test-reference.mjs`, `tools/test-mistakes.mjs`.

3. **Explicit typed errors, no exceptions, no hidden control flow.**
   Fallible functions return `E!T`, `(E1 | E2)!T`, or erased `!T`, propagated explicitly with `?`.
   Integer arithmetic traps on overflow and out-of-bounds indexing traps in both dev and release
   builds unless proved away or explicitly wrapped (`--trap-policy=abort` by default).
   *Tests:* `tools/test-composition.mjs` (`t10`), `tools/overflow-parity-test.mjs`.

4. **Checked effects are upper-bound promises, verified transitively across `.iface` boundaries.**
   Functions and callables promise `$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`, `$no_host`,
   or `$deterministic` in front of `fn`/`Fn`/`extern "C" fn`; cleanup obligations sit in
   `drop($...)`. Effects propagate generically through `<$E>` and are enforced across module
   boundaries without whole-program compilation.
   *Tests:* `tools/test-composition.mjs` (`t05`), `tools/interface-test.mjs`, `tools/test-cli.mjs`.

5. **Ambient authority is separable from computation.**
   Modules can opt into capability-gated OS access (`authority::Root` split into
   `DirRead`/`DirWrite`/`Dir`, `Net`, `Proc`, `Env`, `Clock`, `Rand`, `Stdio`) and enforce
   `--deny-ambient-host` / `$no_host` statically across the call graph.
   *Tests:* `tools/test-authority.mjs`, `tools/test-cli.mjs`.

6. **Structured concurrency by default; closures name what they capture.**
   `task_scope` guarantees child tasks finish before borrowed data expires. Every capturing closure
   that moves, copies, or borrows across a boundary writes an explicit capture list (`[move x]`,
   `[copy n]`, `[&mut st.a]`), and `Send`/`Share`/`Owned` are checked statically.
   *Tests:* `tools/test-composition.mjs` (`t04`), `tools/test-native.mjs`.

7. **Composition without special cases.**
   Type equality is structural and fail-closed across wrappers, generics (`T: Copy`, `$copy W<T: Copy>`,
   borrowed `ops::*`, `ops::Num`, S18 interface `const`, S17 `-> some Interface`), value generics,
   arrays, closures (`Fn(&P) -> &R` elision), and `dyn` objects (`T: I + Owned -> Box<dyn I>`).
   All built-in containers implement `Eq`/`Ord`/`Hash`/`Clone`/`Debug` whenever their parts do, and
   `$derive` accepts any all-default interface. One unified two-phase pattern engine with Maranget
   exhaustiveness covers every position (`match`, `if`, `while`, `:= else`, `for`, `:=`, and
   irrefutable parameters) across unit, multi-payload tuple, and struct variants, slices, open
   ranges, and `as` bindings.
   *Tests:* `tools/test-composition.mjs` (`t01`–`t14`), `tools/test-phase3-probes.mjs`, `tools/semantic-consistency-test.mjs`.

8. **Everyday standard methods resolve on demand from receiver type (S15).**
   Standard methods in `strings`, `vecs`, `iter`, `math`, `bytes`, `clone`, `default`, `sync`, and
   `chan` resolve automatically without `use`, linking only modules actually called. `pool`,
   `sha256`, and `xxhash` remain explicit `use` imports. Inherent methods always take precedence
   over user interface methods on dot-calls; `Iface::method(...)` dispatches explicitly.
   *Tests:* `tools/modules-test.mjs`, `tools/test-reference.mjs`.

9. **Fast separate compilation via `.iface` files and unit caching.**
   Every acyclic module compiles independently against dependency `.iface` summaries, with function-
   and module-level caching; native dev builds target instant edit-check-run loops while LLVM
   `--release` optimizes the same semantics. Cyclic `use` graphs fall back automatically to
   whole-program compilation so every command agrees.
   *Tests:* `tools/interface-test.mjs`, `tools/split-test.mjs`, `tools/cache-test.mjs`, `tools/test-mir-parity.mjs`, `tools/test-cache-discovery.mjs`, `tools/test-composition.mjs` (`t17`).

10. **Native and LLVM backends, checked interpreter subset, and source vs `.iface` agree.**
    `grail check`, source builds, and `.iface` replay agree on whether a program is valid and on
    diagnostic codes for invalid programs; valid executables produce identical stdout and exit
    codes across native dev (cold and warm) and LLVM `--release`, and programs within the pure
    Grail subset agree identically under the checking interpreter (`grail run --check`, whereas
    host filesystem I/O and `extern "C"` calls intentionally exit 98 outside that subset).
    *Tests:* `tools/fuzz-differential.mjs`, `tools/test-mir-parity.mjs`, `tools/semantic-consistency-test.mjs`, `tools/test-composition.mjs` (`t16`, required bodies in the MIR dump; `t18`, paired source and interface refusals), `tools/test-fuzz-differential.mjs`.

11. **Refinements and facts are checked by a deterministic, bounded prover and an independent validator.**
    No external SMT solver sits in the compiler. Every optimization fact and proved check removal is
    re-checked by `--verify-facts` and audited against an independent oracle.
    *Tests:* `tools/test-facts.mjs`, `tools/check-removal-test.mjs`, `tools/test-prover-attacks.mjs`, `tools/test-cli.mjs`, `docs/contracts-guide.md`.

12. **Deliberate non-goals keep the language small.**
    Grail deliberately omits allocator parameters, macros, GATs / lending iterators, single-threaded
    interior mutability (`RefCell`), lock guards, colored `async`, function overloading, implicit
    error conversion in `?`, automatic integer widening, and `unsafe interface`. Every refusal has a
    documented reason and diagnostic.
    *Tests:* `docs/deliberate-limits.md`, `docs/stability.md`, `tools/test-mistakes.mjs`, `tools/test-removed-spellings.mjs`.
