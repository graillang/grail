# Grail foundations plan

Status: **complete for review**. Covers all three research waves (32 studies) and the owner's
platform decisions. Evidence for every decision is in
[research/experiments/foundations44](../../research/experiments/foundations44/README.md); the
[synthesis](../../research/experiments/foundations44/synthesis/README.md) has the full defect
ledger, the minimal semantic core and the gates. `python3
research/experiments/foundations44/run_all.py` reruns all of it against Grail 0.6.0.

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
  bytes, about 59× slower.) An index expression that modifies the base it indexes is a borrow
  conflict; code that wants the old value binds it explicitly first.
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

### Patterns

- Matches are exhaustive and every arm must be reachable, including nested payloads and integer
  ranges. Public enums are closed unless declared extensible.
- A match inspects its value without taking it. A guard runs at most once per arm; bindings take
  ownership only after the guard succeeds. Patterns use the ordinary rules for borrows, partially
  moved values, linear values and destruction; there is no separate pattern rule.
- Guarded arms never count toward exhaustiveness. (0.6 accepts `true if ok => .., false => ..`,
  which has no arm for `true` when `ok` is false.)
- A 4,096-variant exhaustive match checked in 138 ms; duplicate detection must become linear.
- A `Result` must be handled on every normal exit: propagated, matched, returned or explicitly
  discarded, including when it is moved into a tuple, record or vector.
- Wait operations return `Result<T, WaitError>`, with cancellation and timeout distinct from
  end-of-file.

### Numbers

- Integer arithmetic and narrowing casts are checked in every build profile, including release
  and SIMD. Wrapping is always explicit (`wrap_add`, `wrap_u8` and so on), including for atomics.
- Floating point is strict IEEE binary32/64. Moving bits (copies, arrays, SIMD lanes) preserves
  them exactly. Arithmetic NaN results are always quiet, but their payload is unspecified, as in
  Rust and WebAssembly. **Owner decision during implementation:** canonicalizing every operation
  cost four extra SIMD instructions per operation and stopped hot loops inlining, so determinism
  is enforced where bits are observed instead: inside `@deterministic` code, `to_bits`, hashing
  and serialization of floats use the canonical NaN form (`canonical_bits()`), and the checker
  rejects raw `to_bits` there.
- No fast-math switch. Fused multiply-add is an explicit `mul_add`. Parallel and SIMD reductions
  name their tree shape, so results are reproducible. A checked fixed-tree dot product ran 6.2×
  faster than the serial loop and within noise of Clang's fast-math build.
- Relaxed operations, where offered, are explicit, bounded and not allowed in deterministic code.
  GPU arithmetic needs its own evidence.

### Text

- One validated UTF-8 string type pair (`&str` and `string`), separate from bytes. Text is
  validated once where it enters the program and then borrowed; no revalidation. In the parsing
  test that was 6.6 ns per record versus 538 ns with repeated validation.
- Slicing uses byte offsets checked against character boundaries. Text has no integer subscript.
  Character and grapheme iteration are separate.
- String literals are static, never heap allocations. Interpolation writes into a typed sink; only
  the owning form allocates its result.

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

- Callback parameters are non-escaping by default. In the scoped-callback benchmark they had no
  measurable overhead over plain code.
- Captures borrow by default; `copy` and `move` are explicit. Closures are `Fn`, `FnMut` or
  `FnOnce` by how they use their environment.
- A concrete closure can escape inline, as an opaque value. Owning type erasure (storing
  different closures behind one type) requires explicit boxing, which allocates.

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

### Binary interfaces

- No stable Grail-to-Grail ABI and no standard plugin ABI in 1.0: packages are distributed as
  source and built with one pinned toolchain, so the compiler stays free to improve layouts and
  calling conventions.
- Stable binary boundaries are explicit, versioned C exports, qualified per target.
- Hot reload for games, audio and agents moves state into a fresh worker running the new code,
  rather than replacing code under live stack frames.
- Reproducible builds are a separate, tested guarantee: the same sources and toolchain give the
  same bytes regardless of directory.

### Platforms

Owner decision: maximise support; a target's cost is verification, not code.

| Tier | Targets | Evidence each release |
|---|---|---|
| 1, release-blocking | Linux x86-64, Linux ARM64, Windows x86-64, Windows ARM64, macOS Apple silicon | Hosted native CI runners running the same safety and output gates |
| 2, tested, not blocking | Linux RV64, macOS Intel | RV64 under QEMU; Intel macOS natively on the owner's Intel MacBook (promotable to tier 1 as a self-hosted runner) |

Hosted runners have no GPU or real-time audio, so each release also gets a hardware pass on the
owner's machines: Vulkan on Linux, D3D12 on Windows and Metal on both Macs for the GPU layout and
readback gates, native Windows beyond Wine, and Abundance and Mothership smoke tests including
audio latency. Native runners for macOS and Windows
are required work for 0.7: release CI cross-builds Windows x86-64 and macOS objects, Windows
ARM64 isn't built at all yet, and full native release qualification is outstanding.

### Modules and packages

- Every declaration, import and field is private to its module by default. A package has one
  explicit export table.
- Each interface/type implementation pair is owned by the package of the interface or the type,
  and there is only one.
- Error sets may be inferred inside a module, but a public function's errors are always declared.
  (In 0.6, editing a leaf function's body silently changed a public error contract.)
- Dependencies: one version per compatibility line, resolved by a deterministic bounded search and
  recorded in a lock file that builds only validate and replay. In 216 modeled dependency
  diamonds this resolved 212, against 84 for a greedy single-version resolver.

### Compile-time evaluation

- One bounded interpreter of checked Grail, with the target's semantics, runs all compile-time
  code in both `check` and builds. Native compile-time probes are removed.
- Kept: static branches, value generics, typed reflection over fields, and opt-in hygienic derives.
- Rejected: token macros, compiler plugins, code strings, and compile-time access to files,
  environment or the compiler process except declared, hashed inputs such as embedded files.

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

- **Test tools report their evidence.** A checked edit is not a passed test, a reused result is
  not an execution, and sampling is not proof. `grail test --affected` reuses a result only when
  every input to the test is unchanged.
- **1.0 tooling:** one test protocol; generated property tests and fuzz replay; the deterministic
  task scheduler; an opt-in checking interpreter of the core (the reference for its portable
  subset, though the written rules, not the interpreter, define the language); sanitizer and
  differential jobs; and one versioned diagnostic and edit protocol shared by the CLI, formatter,
  LSP and review tools.

## 5. Releases

**Owner decision:** there is no separate 0.6.1 release. Every defect below is fixed directly with
its final 1.0 semantics instead of a temporary refusal, and the 0.6.1 acceptance gate is the first
milestone on the way to 1.0. Where a gate row expected a temporary refusal, the row is updated to
the final behavior, keeping its safety assertion.

### First milestone: the containment gate

Fix the 47 blocking defects in the
[defect ledger](../../research/experiments/foundations44/synthesis/README.md) (115 entries in
all), or refuse the unsafe path with a clear diagnostic where a full fix needs a language change.
They include:

- borrows escaping through generic callbacks and through destructors;
- `unsafe fn` callable as a safe value, including after import;
- warm cache checks accepting code a clean check rejects;
- generic instance names truncated at nesting depth 16 (segfaults and wrong results);
- release builds wrapping on overflow by default;
- forgeable handles in `thread`, `Local` and `lib/bump`; scoped threads not joined on failure;
  shared slices crossing threads with only `Send`;
- cancellation tokens outliving their scope; cancelled reads reporting end-of-file; unclassified
  handles accepted across waits where the task may resume on another thread;
- raw-pointer defects in unsafe code: tagged addresses, pointers that drop their borrow, and
  wrong-type writes;
- dropping an uncalled closure bypassing effect checks;
- bindgen producing wrong C layouts and calling conventions; unchecked calls through C function
  pointers; GPU layout checking accepting mismatched shader layouts;
- `pool` operations on `f32`: packed inputs risk reading past the end, and misencoded outputs sum
  four ones to 3.75; signaling NaNs changing between builds;
- forgeable validated strings, and malformed source bytes reaching strings unchecked;
- omitted fields bypassing module-private or package visibility; stale lock files accepted;
  dependency compiler requirements ignored; import order silently changing which name is bound;
- compile-time results that ignore edited embedded files or absorb printed output;
- `grail test` reporting failing tests as passing or skipped, and LSP rename changing behavior;
- guarded boolean patterns making an incomplete `match` count as exhaustive;
- macOS builds linking against C symbols that don't exist;
- the `GRAIL_TASKS=thread` scheduler fallback, which lets two tasks mutate the same memory.

The order, owners, refusal diagnostics and an executable acceptance gate are in
[0.6.1-containment.md](0.6.1-containment.md).

Release gate: every blocker passes the acceptance gate; uncached, fresh and warm checks agree on
every edit-and-undo case; native and release builds give the same output for valid programs on
Linux x86-64; scoped failures pass under sanitizers; and modes or targets not qualified for 0.6.1
are refused rather than shipped silently.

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

When the language contracts above are specified, implemented and frozen, and the release gates
hold natively on all five tier-1 targets. The owner's hardware pass gates the claims it covers
(GPU, native Windows, application behavior); a personal machine being unavailable doesn't block
a release, but the affected claims are withheld.

## 6. Considered and rejected or deferred

| Option | Decision | Why |
|---|---|---|
| `async`/`await`, futures, `Pin` | Rejected | Function colouring, pinning, and slower builds (a 64-deep async chain built 5× slower in Rust); Grail's stackful tasks avoid them. Memory density is the cost. |
| General algebraic effect handlers | Rejected as the core | Open dispatch cost more; dedicated features plus shared suspension cover the uses. |
| Allocator parameters or allocator types | Rejected | Annotation cost (Rust's `allocator_api` version mentioned the allocator 30 times in 158 lines); the global heap was not the bottleneck. |
| Shared generic code by default | Rejected | Shared bodies ran about 3× slower; at 1,024 instances, generic specialization matched hand-written copies in size and build time (explicit `dyn` code was 10% smaller but built 1.7× slower). |
| Generic associated types | Deferred | Bought code reuse, not safety, in the lending test. |
| Swift-style actors and region isolation | Rejected | Can't lend `&mut` to child tasks; actor reentrancy produced an overdraft in the model. |
| Pony reference capabilities | Rejected | Sound, but accepted the fewest safe programs and has no scoped borrows. |
| Generational references (Vale, jkindrix Blood) | Rejected as replacement | Runtime checks where loans prove safety statically; kept for pools and the checking mode. |
| Multiple dispatch | Rejected | Open runtime dispatch conflicts with specialization and visible costs. |
| Language-level struct-of-arrays layout | Rejected | The best layout changed with the workload; containers already express all three. |
| Wider typed IR for code quality | Deferred | Same final function size in the test; may still simplify proofs. |
| Unwinding on failure | Rejected | 1.70× code size in Rust for no safety gain; traps end the task. |
| Token macros, compiler plugins | Rejected | Typed reflection, value generics and derives cover the uses; arbitrary code at compile time defeats caching and determinism. |
| Native compile-time probes | Removed | Produced stale and wrong constants; one interpreter gives the same answer on every host. |
| Fast-math switch | Rejected | Reproducibility lost for little gain: named reduction trees matched Clang's fast math. |
| Integer subscript on text | Rejected | Ambiguous between bytes, characters and graphemes; byte offsets are explicit. |
| Stable Grail ABI, plugin ABI | Rejected for 1.0 | Freezes layouts and calling conventions; C exports and state-migrating reload cover the needs. |
| Inferred public error sets | Rejected | A body edit silently changed a public contract. |

## 7. Open questions

- The measured cost of checked arithmetic in release builds, and how much the range-proof work
  recovers. Checked arithmetic is required either way; this is about performance work, not the
  default.
- Packing task stacks to reduce per-task memory, if 100,000-connection servers become a target.

- Whether Intel macOS becomes tier 1 through a self-hosted runner, and for how long after Apple
  stops shipping macOS for Intel.
- Whether Mothership or Abundance need targets beyond these (WebAssembly for Mothership's
  browser editor, mobile).

## 8. Who did the work

Research waves were run by GPT-6.3 Astra (high) agents, with Claude Opus 5.5 (xhigh) taking over
eight studies and one review through the configured model fallback. The coordinating session
wrote three studies (`builds`, `review`, `overflow`). Attribution per study is listed in the
[research record](../../research/experiments/foundations44/README.md). Adversarial reviewers
checked the wave records, the synthesis and this plan against the studies.
