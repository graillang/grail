# Grail foundations plan

Status: **draft, wave 3 in progress** (modules and packages, compile-time evaluation, floating
point, strings and Unicode, ABI stability, targets, tooling). Sections marked *pending* are filled
in when those studies land. Evidence for every decision is in
[research/experiments/foundations44](../../research/experiments/foundations44/README.md), and
`python3 research/experiments/foundations44/run_all.py` reruns all of it against Grail 0.6.0.

This document is the plan for the language Grail 1.0 will be. 0.6 is treated as a prototype: no
source or binary compatibility with it is promised.

## 1. What Grail is for

A systems language that is, at the same time:

1. **Fast to run** on CPU (scalar, SIMD, threads) and GPU, with costs visible in the source.
2. **Fast to build**, especially optimized release builds and small edits to large programs.
3. **Sound**: safe code cannot cause memory errors, data races or silent wrong results, and the
   compiler's own guarantees (effects, determinism, bounds-check removal) are checked, not
   assumed.
4. **Reviewable at the architecture level** by people and agents who don't read every line: the
   compiler reports what a change did to contracts, effects, permissions and costs.

When these conflict, soundness wins, and performance is recovered by making the compiler prove
more, never by quietly weakening a guarantee.

## 2. Principles the evidence produced

The 0.6.0 defects found in this review share a few causes. Each became a rule:

- **No obligation is lost at a boundary.** Converting a function to a value, caching a result,
  instantiating a generic, crossing into C, dropping a closure or cancelling a task must carry
  every requirement with it: unsafety, effects, borrows, cleanup, sharing rules. Missing
  information means *unknown*, never *safe*.
- **Identity is semantic.** Caches, generic instances, lifetimes and compiled objects are keyed
  by complete declared meaning, never by truncated, positional or compiler-local numbers.
- **Library invariants can't be forged.** Fields are private by default; types whose safety
  depends on their fields have sealed constructors.
- **One meaning per program.** Behavior doesn't depend on build profile, declaration order or
  scheduler. Checked arithmetic is checked in release builds too.
- **The optimizer is untrusted.** A removed check is rechecked against the exact code, or kept.
- **Costs are visible.** Allocation, boxing, copying, suspension and blocking are either explicit
  in the source or reported by the compiler.

## 3. The language

### Values, places and ownership

- Values move by default. `Copy` is opt-in, only for types without destructors or borrows.
- A projection such as `a[i].f[j]` is a *place*: indices are evaluated and checked once, left to
  right, and only the value finally read is copied. (0.6 copies a whole 4 KB record to read 8
  bytes, about 59× slower.)
- Record literals fill omitted fields only from declared defaults (`..`), never with zero.
- Some types can be **linear**: they must be consumed explicitly on every normal exit. Results and
  task outcomes use the same rule, so ignoring a failure is a compile error. Most types stay
  affine (dropping them is fine).

### Borrowing

- Borrows are checked locally, per path through the function: a borrow used on one branch doesn't
  block the other branch. This accepts patterns Rust's Polonius accepts, without lifetime
  annotations in ordinary code and without reading other functions' bodies.
- Analysis has a fixed, deterministic work budget. Code that exceeds it is rejected with a
  diagnostic, never accepted on a timeout.
- A destructor counts as a use of everything its value borrows.
- Lifetimes in a callable type belong to that type. (0.6 compared lifetime numbers across two
  signatures and let borrows escape.)
- Rust-style generic associated types are deferred: lending uses concrete borrowed results, fixed
  lending interfaces and scoped callbacks.

### Errors and results

- `?`, `??` and `expect(reason)` work only on `Result<T, E>` and `Option<T>`, and choose the
  branch by tag, never by declaration order or payload type. Other sums use `match`.
- A `Result` must be handled on every normal exit: propagated, matched, returned or explicitly
  discarded, including when it is moved into a tuple, record or vector.
- Wait operations return `Result<T, WaitError>`, with cancellation and timeout distinct from
  end-of-file.

### Arithmetic

- Integer arithmetic is checked in every build profile. Wrapping is always explicit
  (`wrap_add` and so on), including for atomics. *Floating point: pending.*

### Unsafe

- `unsafe fn` is a caller obligation that survives conversion to function values, generic
  instantiation and interface files. It never converts to a safe callable type.
- Unchecked operations need an `unsafe` block, even inside an `unsafe fn`.
- A package can declare that it contains no `unsafe`, and the build enforces it.

### Memory model for unsafe code

- Pointers carry provenance: a raw pointer has exactly the authority of the reference it came
  from and keeps its borrow alive until last use.
- `&mut` is exclusive from creation (with a short reservation while call arguments are
  evaluated, so `v.push(v.len())` stays valid). This makes the `noalias` facts Grail gives LLVM
  sound.
- Integer-to-pointer casts go through explicit expose/recover operations; uninitialized,
  unaligned and volatile accesses have their own operations. References are plain addresses (no
  tag bits).
- A checking interpreter over the typed IR, like Rust's Miri, is the reference for what unsafe
  code may do.

### Closures

- Callback parameters are non-escaping by default and cost the same as plain code.
- Captures borrow by default; `copy` and `move` are explicit. Closures are `Fn`, `FnMut` or
  `FnOnce` by how they use their environment.
- Escaping requires explicit boxing, which allocates.

### Generics

- Every instantiation is specialized; there is no hidden boxing, dictionary or indirect call.
  Sharing one body across types is explicit, with `dyn`.
- Bounds are checked where a generic is called. Polymorphic recursion whose types grow is
  rejected at the definition.
- Owned interface objects are spelled `^dyn I`, making the allocation visible.

### Effects

- Functions and callable types carry checked effect sets: allocation, failure, blocking,
  suspension, synchronization, clock, I/O and randomness. Calling a callback and dropping it are
  tracked separately, because a closure's destructor can have effects even if it's never called.
- Effects are inferred inside a module and published in interfaces. Unknown means "might do
  anything".
- `@deterministic` excludes external inputs and uncontrolled sharing.
- There is no general algebraic-effect handler system. Async and generators share one internal
  suspension mechanism; failure, iteration, allocation and authority keep dedicated features.

### Concurrency

- Safe code is free of data races. Sharing is typed with `Send`, `Share` and `Owned`; a shared
  slice needs `Share`, not just `Send`.
- Scoped threads and tasks may borrow from their parent, and the parent always waits for them,
  including when it fails.
- Lock callbacks can't block or suspend; several locks are taken together through one call.
  General deadlock freedom is not promised.
- Atomics use sequential consistency by default with explicit weaker orders.
- Determinism is opt-in for `pool` operations whose callbacks don't synchronize or read the
  outside world.

### Tasks and suspension

- Tasks stay stackful and structured: no `async`/`await`, futures or `Pin`, and no split between
  async and ordinary functions.
- Suspension is an inferred effect. Code that holds a thread-bound value can't suspend.
- Cancellation is an answer returned at waits, never a forced unwind. Deadlines belong to scopes.
- Tests can run on a deterministic, seeded scheduler with a virtual clock.
- The tradeoff: about 8.6 KiB per parked task (0.9 GB at 100,000 idle connections). Servers with
  that many idle connections should hold them as readiness records, not parked tasks.

### Destruction and resources

- Values are destroyed at scope end in Rust's order (locals in reverse, fields in declaration
  order). There is no unwinding: a trap stops execution without running destructors. Where a
  task boundary contains the failure, scoped children and other borrowers are drained before any
  lock is released or storage reused.
- `defer` and `errdefer` remain. Recursive types are destroyed without deep recursion.
- Leaks and out-of-memory are reported by name.

### Allocation

- One implicit global heap; no allocator parameters in types or signatures.
- Speed comes from storage shape: capacity reservation (`reserve`, `try_reserve`,
  `push_within`), fixed-capacity `Bounded<T, N>`, value pools and drop-free regions.
- Running out of the default heap is fatal; running out of a fixed capacity is a result.

### C and other foreign code

- Bindings are generated and then checked by the target C compiler, so layouts and calling
  conventions can't silently disagree.
- Every raw foreign call is `unsafe`, including calls through C function pointers.
- Safe wrappers are generated from short per-function contracts (nullability, lengths,
  ownership, lifetimes, error codes, callbacks); only the raw call and the contract are trusted.

### GPU

- Shaders stay in HLSL, compiled offline by DXC, for now.
- Host and device data use an explicit layout schema, checked against every compiled target and
  permutation before any launch.
- A Grail kernel subset is deferred until that validation exists and hardware results justify it.

### Data layout

- Layout is a container choice (rows, columns, blocks, pools), not a language feature.

### Modules, compile-time evaluation, text, ABI

*Pending wave 3.*

## 4. The compiler and tools

- **Definition store.** Each definition has separate identities for its interface,
  implementation, generic instances, source positions, link artifacts and tests. A comment edit
  changes only positions; diagnostics still report the moved line. Agents get a machine-readable
  receipt of what each edit changed.
- **Cache invariant.** An uncached check, a fresh modular check and a warm check must give the
  same result. This is a test, not an assumption.
- **Untrusted optimizer facts.** Optimizations that remove checks hand their reasoning to a small
  validator that recomputes it for the exact access, or the check stays.
- **Review records** are generated from checked interfaces and say which properties are proved,
  tested, measured or assumed. They can't detect a wrong answer under an unchanged contract, so
  every record also points at tests or replay.
- **Incremental speed target**: correct warm checks of small private edits within milliseconds
  (p95 ≤ 32 ms on a pinned host), never by accepting a stale result.
- No wider typed intermediate representation for code quality alone: in the dot-product test it
  gave LLVM much less input but the same final code size.

*Tooling and targets: pending wave 3.*

## 5. Releases

### 0.6.1: safety containment

Fix the 26 blocking defects in the
[defect ledger](../../research/experiments/foundations44/synthesis/README.md), or refuse the unsafe
path with a clear diagnostic where a full fix needs a language change. They include:

- borrows escaping through generic callbacks and through destructors;
- `unsafe fn` callable as a safe value, including after import;
- warm cache checks accepting code a clean check rejects;
- generic instance names truncated at nesting depth 16 (segfaults and wrong results);
- release builds wrapping on overflow by default;
- forgeable handles in `thread`, `Local` and `lib/bump`; scoped threads not joined on failure;
  shared slices crossing threads with only `Send`;
- cancellation tokens outliving their scope; cancelled reads reporting end-of-file; tasks moving
  to another thread while holding a thread-bound handle;
- raw-pointer defects in unsafe code: tagged addresses, pointers that drop their borrow, and
  wrong-type writes;
- dropping an uncalled closure bypassing effect checks;
- bindgen producing wrong C layouts and calling conventions; unchecked calls through C function
  pointers; GPU layout checking accepting mismatched shader layouts.

Release gate: uncached, fresh and warm checks agree on every edit-and-undo case, and scoped
failures pass under sanitizers.

### 0.7: the new contracts

1. Specify the control-flow graph with normal, error and trap exits; places; leases; linear
   consumption; tagged outcomes. Implement them, with the memory-checking interpreter.
2. Specify callable contracts (safety, effects, capabilities, retention), wait results and
   cancellation. Restore the functionality 0.6.1 refused, under these contracts.
3. Scheduler fixes: one timer heap, fair yields, no huge-page stacks.

### Then: compiler architecture and performance

1. Definition store and the check-removal validator; audit optimizer aliasing facts before
   widening borrow acceptance.
2. Performance work against checked baselines: projected reads, checked SIMD slice loads,
   destination-first construction, enum boxing and drop glue.
3. GPU: validate layouts on Vulkan and D3D12 hardware before any performance comparison.

### 1.0

When the language contracts above are specified, implemented, and frozen, and the release gates
hold on every tier-1 target. *Target tiers: pending wave 3.*

## 6. Considered and rejected or deferred

| Option | Decision | Why |
|---|---|---|
| `async`/`await`, futures, `Pin` | Rejected | Function colouring, pinning, and slower builds (a 64-deep async chain built 5× slower in Rust); Grail's stackful tasks avoid them. Memory density is the cost. |
| General algebraic effect handlers | Rejected as the core | Open dispatch cost more; dedicated features plus shared suspension cover the uses. |
| Allocator parameters or allocator types | Rejected | Annotation cost (Rust's `allocator_api` version mentioned the allocator 30 times in 158 lines); the global heap was not the bottleneck. |
| Shared generic code by default | Rejected | Shared bodies ran about 3× slower; specialization cost nothing extra in size or build time at 1,024 instances. |
| Generic associated types | Deferred | Bought code reuse, not safety, in the lending test. |
| Swift-style actors and region isolation | Rejected | Can't lend `&mut` to child tasks; actor reentrancy produced an overdraft in the model. |
| Pony reference capabilities | Rejected | Sound, but accepted the fewest safe programs and has no scoped borrows. |
| Generational references (Vale, jkindrix Blood) | Rejected as replacement | Runtime checks where loans prove safety statically; kept for pools and the checking mode. |
| Multiple dispatch | Rejected | Open runtime dispatch conflicts with specialization and visible costs. |
| Language-level struct-of-arrays layout | Rejected | The best layout changed with the workload; containers already express all three. |
| Wider typed IR for code quality | Deferred | Same final code in the test; may still simplify proofs. |
| Unwinding on failure | Rejected | 1.70× code size in Rust for no safety gain; traps end the task. |

## 7. Open questions

- Whether an index expression that modifies the indexed data is rejected, or keeps today's
  snapshot behavior.
- The measured cost of checked arithmetic in release builds, before making it the only default.
- Packing task stacks to reduce per-task memory, if 100,000-connection servers become a target.

*Wave 3 will add its open questions here.*
