# Grail foundations plan

Status: **adopted; implementation status per decision in [section 9](#9-implementation-status)**. Covers all three research waves (32 studies) and the owner's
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

- The [simplification review](simplification.md) requires one default per intent and separate
  compile-time and runtime evidence. Group optional references `(&T)?`, boxes `(^T)?` and nested
  optionals `(T?)?`; `??` never constructs a type.

- `?`, `??` and `expect(reason)` work only on results (`E!T`, erased `!T`) and optionals (`T?`),
  the only spellings of those types, and choose the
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
- Wait operations return `WaitError!T`, with cancellation and timeout distinct from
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
- String literals are static `&str` views. **Implemented as** a promotion rule (V12): a literal is
  copied into an owned `string` only where the expected type is `string` (an annotation, parameter,
  return or element type); binding a literal or calling a method on it never allocates.
  Interpolation happens only in f-strings, writes into a typed sink, and only the owning form
  allocates its result.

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
owner's machines (`tools/owner-pass.mjs`, docs/hardware-pass.md): Vulkan on Linux, D3D12 on
Windows and Vulkan through MoltenVK on both Macs for the GPU layout and readback gates, native Windows beyond Wine, and Abundance and Mothership smoke tests including
audio latency. Native runners for macOS and Windows were required work: the hosted native corpus
now runs on Windows x64 and ARM64 and Apple silicon, Windows ARM64 compilers are built, and the
owner's hardware pass remains outstanding (section 9).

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
| Native Metal backend | Deferred past 1.0 | No owner app needs the GPU on macOS yet; the macOS hardware pass runs the layout and readback gate through Vulkan on MoltenVK. |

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

## 9. Implementation status

Audited against `main` for 1.0. **Implemented** means built and tested on `main` (commit links
below; gate rows refer to `research/experiments/foundations44/gate/accept.py`). **Partial** says which
part exists. **Deferred** and **Not implemented** give the reason. The containment gate passes all 49
rows on `main`, with every control.

### Values, places and ownership

| Decision | Status | Evidence |
|---|---|---|
| Values move by default; `Copy` is opt-in | Implemented | Language rule; the book's [ownership chapter](../../book/chapters/ownership.md) |
| Projections are places: indices checked once, only the final value copied; a mutating index is a borrow conflict | Implemented | [b4a02f27](https://github.com/graillang/grail/commit/b4a02f27), [9175cfca](https://github.com/graillang/grail/commit/9175cfca) |
| Record literals fill omitted fields only from declared defaults | Implemented | [02968ee0](https://github.com/graillang/grail/commit/02968ee0) (M01, M02) |
| Linear types; results and task outcomes must be handled | Implemented | [5cfcc25b](https://github.com/graillang/grail/commit/5cfcc25b), [38b52a15](https://github.com/graillang/grail/commit/38b52a15), [0493f01e](https://github.com/graillang/grail/commit/0493f01e), [d5843af4](https://github.com/graillang/grail/commit/d5843af4), [395d53a9](https://github.com/graillang/grail/commit/395d53a9) (V02; files, processes and sockets are linear) |

### Borrowing

| Decision | Status | Evidence |
|---|---|---|
| Per-path borrow checking without lifetime annotations in ordinary code | Implemented | [ec72fa2b](https://github.com/graillang/grail/commit/ec72fa2b), [2ff48695](https://github.com/graillang/grail/commit/2ff48695) (edge-sensitive and loop loans) |
| A fixed, deterministic analysis budget; over-budget code is rejected | Implemented | One rule and one diagnostic (E6210) for liveness, exhaustiveness, range proofs, effects, instantiation and compile-time evaluation; the check-removal validator keeps the check instead ([analysis budgets](analysis-budgets.md), `tools/budget-test.mjs`, CI `budgets`) |
| A destructor counts as a use of what its value borrows | Implemented | [26866a02](https://github.com/graillang/grail/commit/26866a02) (S07) |
| Lifetimes in a callable type belong to that type | Implemented | [844a90c9](https://github.com/graillang/grail/commit/844a90c9) (S01 gate row) |
| Generic associated types | Deferred | By decision: lending uses concrete borrowed results, fixed lending interfaces and scoped callbacks |

### Errors, patterns and waits

| Decision | Status | Evidence |
|---|---|---|
| `?`, `??` and `expect(reason)` only on results and options, choosing by tag; postfix `!` removed | Implemented | [a41ae3ba](https://github.com/graillang/grail/commit/a41ae3ba) (V01) |
| Exhaustive, reachable matches including nested payloads and integer ranges; extensible public enums | Implemented | [f0c05da6](https://github.com/graillang/grail/commit/f0c05da6), [6f01594a](https://github.com/graillang/grail/commit/6f01594a), [54af7422](https://github.com/graillang/grail/commit/54af7422) |
| A match inspects without taking; bindings own only after the guard | Implemented | [7ea5e210](https://github.com/graillang/grail/commit/7ea5e210), [2272f197](https://github.com/graillang/grail/commit/2272f197) |
| Guarded arms never count toward exhaustiveness | Implemented | [165eeebc](https://github.com/graillang/grail/commit/165eeebc) (S22) |
| Wait operations return `WaitError` results; cancelled reads are not end-of-file | Implemented | [5860cc23](https://github.com/graillang/grail/commit/5860cc23), [a3e276d0](https://github.com/graillang/grail/commit/a3e276d0) (V04, V05) |

### Numbers

| Decision | Status | Evidence |
|---|---|---|
| Checked arithmetic and narrowing in every profile, SIMD and atomics included; wrapping is explicit | Implemented | [2a92161b](https://github.com/graillang/grail/commit/2a92161b), [153aecad](https://github.com/graillang/grail/commit/153aecad), [1f734666](https://github.com/graillang/grail/commit/1f734666) (S21, C6) |
| Strict IEEE floats; moving bits preserves them; NaN payloads unspecified, canonicalized where deterministic code observes bits | Implemented | [b08f1c98](https://github.com/graillang/grail/commit/b08f1c98), [3082dfde](https://github.com/graillang/grail/commit/3082dfde), [43e20aa6](https://github.com/graillang/grail/commit/43e20aa6) (N04; owner decision recorded in [d9aa3b49](https://github.com/graillang/grail/commit/d9aa3b49)) |
| No fast-math switch; explicit `mul_add`; named reduction trees | Implemented | [3082dfde](https://github.com/graillang/grail/commit/3082dfde) |

### Text

| Decision | Status | Evidence |
|---|---|---|
| `&str`/`string` separate from bytes; validated once; boundary-checked slicing; no integer subscript | Implemented | [c89d360a](https://github.com/graillang/grail/commit/c89d360a), [01fe1c03](https://github.com/graillang/grail/commit/01fe1c03), [49b51e5e](https://github.com/graillang/grail/commit/49b51e5e) |
| Static string literals; interpolation only in f-strings | Implemented | [9af009a8](https://github.com/graillang/grail/commit/9af009a8), [fcb72143](https://github.com/graillang/grail/commit/fcb72143) (V12) |

### Unsafe and the memory model

| Decision | Status | Evidence |
|---|---|---|
| `unsafe fn` obligation survives function values, generics and interfaces | Implemented | [d94eb235](https://github.com/graillang/grail/commit/d94eb235), [fb201d14](https://github.com/graillang/grail/commit/fb201d14) (S02, S03) |
| Unchecked operations need an `unsafe` block inside an `unsafe fn` too | Implemented | [d21caa6f](https://github.com/graillang/grail/commit/d21caa6f) |
| A package can declare that it contains no `unsafe` | Implemented | `[package] unsafe = "forbid"`: every unsafe block, `unsafe fn`, capability claim, foreign declaration and link request in the package's sources and tests is its own E6134; dependencies keep their own policy; interfaces and edit receipts show the policy and unsafe surface ([packages](../packages.md#unsafe-code), `tools/pkg-test.mjs`) |
| Pointer provenance; raw pointers keep their source borrow to last use | Implemented | [cafd5e05](https://github.com/graillang/grail/commit/cafd5e05), [27bbc3ca](https://github.com/graillang/grail/commit/27bbc3ca) (S18) |
| Expose/recover, uninitialized, unaligned and volatile operations; plain addresses | Implemented | [5a9050dd](https://github.com/graillang/grail/commit/5a9050dd), [034fa35c](https://github.com/graillang/grail/commit/034fa35c), [7bdfcaff](https://github.com/graillang/grail/commit/7bdfcaff), [73f18a12](https://github.com/graillang/grail/commit/73f18a12) (S17, S19) |
| A checking interpreter over the typed IR is the reference for unsafe code | Implemented | [4cf35477](https://github.com/graillang/grail/commit/4cf35477), [5dada1cd](https://github.com/graillang/grail/commit/5dada1cd), [b0a2eccb](https://github.com/graillang/grail/commit/b0a2eccb), [da89542d](https://github.com/graillang/grail/commit/da89542d), [7367efb1](https://github.com/graillang/grail/commit/7367efb1), [db3ae583](https://github.com/graillang/grail/commit/db3ae583): every runnable corpus case is checked to its pinned output (1239 of 1283) or outside the checked subset by design with a documented reason (foreign functions, the file system, child processes, the network, one benchmark-sized run), and CI fails on anything else ([docs/testing.md](../testing.md#the-checked-subset)) |

### Closures and generics

| Decision | Status | Evidence |
|---|---|---|
| Non-escaping callback parameters by default; retention marked with `keep` | Implemented | [be140350](https://github.com/graillang/grail/commit/be140350); unmarked retention refused (E6212), a kept erased closure states what it borrows (E6213) |
| Captures borrow by default; `copy`/`move` capture lists; `Fn`, `FnMut`, `FnOnce` | Implemented | [6edff074](https://github.com/graillang/grail/commit/6edff074), [89c4dc17](https://github.com/graillang/grail/commit/89c4dc17), [a12bfe77](https://github.com/graillang/grail/commit/a12bfe77) |
| Owning type erasure is explicit and boxed (`^Fn`, `^dyn`) | Implemented | [be140350](https://github.com/graillang/grail/commit/be140350), [a7f4b8b7](https://github.com/graillang/grail/commit/a7f4b8b7); unboxed `Fn` fields, results and elements refused (E6211) |
| Every instantiation specialized; complete instance identity; growing polymorphic recursion rejected | Implemented | [0058e918](https://github.com/graillang/grail/commit/0058e918), [c8f5bd01](https://github.com/graillang/grail/commit/c8f5bd01) (S05, S06) |

### Effects, concurrency and tasks

| Decision | Status | Evidence |
|---|---|---|
| Checked effect sets on functions and callable types, invocation and cleanup separately | Implemented | [9acd9af3](https://github.com/graillang/grail/commit/9acd9af3), [cbca0061](https://github.com/graillang/grail/commit/cbca0061), [2b284aae](https://github.com/graillang/grail/commit/2b284aae) (S08) |
| `@deterministic`; opt-in deterministic `pool` operations | Implemented | [29701f2e](https://github.com/graillang/grail/commit/29701f2e), [39c48ede](https://github.com/graillang/grail/commit/39c48ede) (G5) |
| `Send`/`Share`/`Owned`; a shared slice needs `Share` | Implemented | [e469d129](https://github.com/graillang/grail/commit/e469d129) (S10) |
| Scoped threads and tasks borrow from the parent, which always waits, failure included | Implemented | [8d478da5](https://github.com/graillang/grail/commit/8d478da5), [b9cf2992](https://github.com/graillang/grail/commit/b9cf2992), [4c1047f8](https://github.com/graillang/grail/commit/4c1047f8) (S11, S09, D02) |
| Lock callbacks cannot block; several locks through one call | Implemented | [a7ff21cd](https://github.com/graillang/grail/commit/a7ff21cd), [d1ce8fd7](https://github.com/graillang/grail/commit/d1ce8fd7), [e44aac7b](https://github.com/graillang/grail/commit/e44aac7b) (G4) |
| Stackful structured tasks; suspension inferred; thread-affine values cannot cross a possible park | Implemented | [af1900f9](https://github.com/graillang/grail/commit/af1900f9), [c54bf1dd](https://github.com/graillang/grail/commit/c54bf1dd), [c9e04045](https://github.com/graillang/grail/commit/c9e04045) (S13); affinity is its own capability with `@thread_affine` ([6af300b0](https://github.com/graillang/grail/commit/6af300b0)) and is checked where a task or pool job starts, so `main` and thread bodies may hold affine values across waits |
| Cancellation answered at waits; deadlines belong to scopes | Implemented | [ceb01f62](https://github.com/graillang/grail/commit/ceb01f62), [01645a6d](https://github.com/graillang/grail/commit/01645a6d) (S14) |
| Deterministic seeded test scheduler with a virtual clock | Implemented | [071ce612](https://github.com/graillang/grail/commit/071ce612), [a91229bd](https://github.com/graillang/grail/commit/a91229bd) |
| Scheduler fixes: one timer heap, fair yields, no huge-page stacks; no thread-per-task mode | Implemented | [7b8e7e59](https://github.com/graillang/grail/commit/7b8e7e59), [499a4577](https://github.com/graillang/grail/commit/499a4577), [6ad90676](https://github.com/graillang/grail/commit/6ad90676), [6c07af18](https://github.com/graillang/grail/commit/6c07af18) (V06-V08, T00) |

### Destruction and allocation

| Decision | Status | Evidence |
|---|---|---|
| No unwinding; borrowers drained before locks are released or storage reused | Implemented | [b9cf2992](https://github.com/graillang/grail/commit/b9cf2992), [4c1047f8](https://github.com/graillang/grail/commit/4c1047f8) |
| Recursive types destroyed without deep recursion | Implemented | [aefdbe5f](https://github.com/graillang/grail/commit/aefdbe5f), [4f459d30](https://github.com/graillang/grail/commit/4f459d30), [73ddf380](https://github.com/graillang/grail/commit/73ddf380) (V09) |
| Capacity reservation, `Bounded<T, N>`, value pools and drop-free regions | Implemented | [a0c01274](https://github.com/graillang/grail/commit/a0c01274), [0630ddbe](https://github.com/graillang/grail/commit/0630ddbe), [0b4074d8](https://github.com/graillang/grail/commit/0b4074d8), [e2d73abb](https://github.com/graillang/grail/commit/e2d73abb) (S15, S16) |

### C, GPU and binary interfaces

| Decision | Status | Evidence |
|---|---|---|
| Generated bindings checked by the target C compiler | Implemented | [991ce2ff](https://github.com/graillang/grail/commit/991ce2ff) (B02-B05) |
| Every raw foreign call is `unsafe`, through C function pointers too | Implemented | [6eaa0dd8](https://github.com/graillang/grail/commit/6eaa0dd8), [9eea9eed](https://github.com/graillang/grail/commit/9eea9eed) (B01) |
| Safe wrappers generated from per-function contracts | Implemented | [e7112cf2](https://github.com/graillang/grail/commit/e7112cf2) |
| Shader layouts checked against a host schema before launch | Partial | Offline schema checks pass the B11 gate row; on hardware, `tools/owner-pass.mjs` runs the gate on Vulkan (passing on the Linux build host) and D3D12, and through MoltenVK on macOS. It is pending the owner's machines. |
| Native Metal backend | Deferred | Past 1.0 (section 6): macOS runs the GPU gate through Vulkan on MoltenVK |
| A Grail kernel subset | Deferred | By decision, until layout validation exists on hardware |
| No stable Grail ABI; explicit versioned C exports | Implemented | [820daae0](https://github.com/graillang/grail/commit/820daae0) |
| Hot reload by moving state into a fresh worker | Implemented | [6d5a6aff](https://github.com/graillang/grail/commit/6d5a6aff): `grail run --reload` (supervisor, one worker process per build) and `lib/reload.grl` (versioned, typed snapshots checked by the new worker before its code runs; the old worker keeps running on a refusal); `tools/test-reload.mjs` edits a running program and checks its state survives, a version mismatch is refused and a migration is accepted; [book](../../book/chapters/hot-reload.md). Policy: [443c83d0](https://github.com/graillang/grail/commit/443c83d0) |
| Reproducible builds independent of directory | Implemented | [c9cff3b4](https://github.com/graillang/grail/commit/c9cff3b4) (ABI4) |

### Platforms

| Decision | Status | Evidence |
|---|---|---|
| Tier 1 natively: Linux x86-64/ARM64, Windows x86-64/ARM64, macOS Apple silicon | Implemented (hosted) | [bf3a782e](https://github.com/graillang/grail/commit/bf3a782e), [8e8427e7](https://github.com/graillang/grail/commit/8e8427e7), [b92f6cd4](https://github.com/graillang/grail/commit/b92f6cd4), [68eefb34](https://github.com/graillang/grail/commit/68eefb34); the first fully green main run had native corpus jobs on all five targets ([run 49178015485](https://github.com/graillang/grail/actions/runs/49178015485), 46/46 jobs) and the full `release.yml` rehearsal passed across all targets including 16 native `windows-aarch64` shards and the dry-run publish check ([run 49184744335](https://github.com/graillang/grail/actions/runs/49184744335), 43/43 jobs). The owner's hardware pass is outstanding and gates only the GPU and application claims |

### Modules and packages

| Decision | Status | Evidence |
|---|---|---|
| Private by default; one explicit export table | Implemented | [402ccab6](https://github.com/graillang/grail/commit/402ccab6) |
| Each implementation owned by the package of the interface or type | Implemented | See CHANGELOG, *Implementation ownership* |
| Typed results declare their failure set; `!T` is `error!T` at every boundary | Implemented | [23d82091](https://github.com/graillang/grail/commit/23d82091) |
| One version per compatibility line; bounded deterministic resolution; validated lock files | Implemented | [7e3ef326](https://github.com/graillang/grail/commit/7e3ef326), [3ffc7c11](https://github.com/graillang/grail/commit/3ffc7c11), [84c70353](https://github.com/graillang/grail/commit/84c70353), [dc3fe0af](https://github.com/graillang/grail/commit/dc3fe0af), [d3310f06](https://github.com/graillang/grail/commit/d3310f06) (M03-M05) |

### Compile-time evaluation

| Decision | Status | Evidence |
|---|---|---|
| One bounded interpreter for all compile-time code; native probes removed | Implemented | [1d1dd779](https://github.com/graillang/grail/commit/1d1dd779), [7aa8767c](https://github.com/graillang/grail/commit/7aa8767c), [758fa424](https://github.com/graillang/grail/commit/758fa424) (E01-E03) |
| Static branches, value generics, typed reflection and hygienic derives | Implemented | [6f81128b](https://github.com/graillang/grail/commit/6f81128b), [cfe045a6](https://github.com/graillang/grail/commit/cfe045a6), [0033193b](https://github.com/graillang/grail/commit/0033193b) (E04) |

### Compiler and tools

| Decision | Status | Evidence |
|---|---|---|
| Definition store with separate identities; positions-only edits keep compiled parts | Implemented | [3db2feee](https://github.com/graillang/grail/commit/3db2feee), [ad2e30a6](https://github.com/graillang/grail/commit/ad2e30a6), [ccba49af](https://github.com/graillang/grail/commit/ccba49af): interface, implementation, code and position identities per definition (`grail check --trace-reads`), each checked against the compiler's machine code and checked interfaces by `tools/node-veto-test.mjs`; compiled parts are kept across position-only edits (release parts keyed without positions, function units by their own text and the records they name); tests are reused by code identity |
| Cache invariant: uncached, fresh and warm checks agree | Implemented | S04 gate row (84 probes) |
| Untrusted optimizer facts rechecked by a validator | Implemented | Fact invalidation on raw stores [3714d87d](https://github.com/graillang/grail/commit/3714d87d), [9bd351b7](https://github.com/graillang/grail/commit/9bd351b7); every removed bounds, overflow and SIMD check goes through an independent validator [a52dcaf4](https://github.com/graillang/grail/commit/a52dcaf4), including LLVM range-fact removals [cc41bd85](https://github.com/graillang/grail/commit/cc41bd85) |
| Review records and edit receipts | Implemented | [ac1a84b6](https://github.com/graillang/grail/commit/ac1a84b6), [498df28e](https://github.com/graillang/grail/commit/498df28e), [ccba49af](https://github.com/graillang/grail/commit/ccba49af): receipts name each changed definition by the identity it moved, the affected definitions with reason edges, the contract and trust deltas, every selected test with its evidence (run, reused or not run and why), and a review record (proved, tested, assumed; nothing is measured yet) |
| Warm private-edit checks within p95 32 ms | Implemented | [d2af0c40](https://github.com/graillang/grail/commit/d2af0c40), [5dde6b57](https://github.com/graillang/grail/commit/5dde6b57): gated in the landing suites by `tools/warm-check-perf.mjs` (instructions on a pinned Borg workload, 4% band); wall p95 26.0, 28.5 and 30.7 ms for a body edit, a comment and an added function at 2 jobs on a shared 24-core host; `--wall` enforces 32 ms on a pinned host |
| One test protocol; evidence-reporting test tools; `--affected`; reuse only when every input is unchanged | Implemented | [d24a80fb](https://github.com/graillang/grail/commit/d24a80fb), [9f54bb20](https://github.com/graillang/grail/commit/9f54bb20), [55a5794a](https://github.com/graillang/grail/commit/55a5794a) |
| Generated property tests and fuzz replay | Implemented | [239a3a25](https://github.com/graillang/grail/commit/239a3a25) |
| Sanitizer and differential CI jobs | Implemented | `tools/test-sanitize.mjs` (ASan and UBSan over the C runtime ABI, the graphics library and the FFI shims), the checking-interpreter corpus as Grail's memory sanitizer, and `tools/test-differential.mjs` (native development, LLVM release and `run --check` must agree); CI jobs `sanitize-c`, `sanitize-grail` and `differential` ([docs/testing.md](../testing.md#sanitizer-and-differential-lanes)) |
| One versioned diagnostic and edit protocol for CLI, formatter, LSP and review tools | Implemented | [71db2f86](https://github.com/graillang/grail/commit/71db2f86), [41775f07](https://github.com/graillang/grail/commit/41775f07), [5b712080](https://github.com/graillang/grail/commit/5b712080) |

### Pre-1.0 audit closure

The pre-1.0 cross-feature audit that started at `1538d1266` closed at `0047c576f`.
The [closure ledger](../../research/experiments/audit48/README.md) records each decision from
[the first wave](../../research/experiments/audit45/README.md),
[the second wave](../../research/experiments/audit46/README.md) and
[the consuming-callback study](../../research/experiments/audit47/README.md), the changes in
Grail and the pinned Agent, Mothership and Abundance workflows, reproducible checks and the
remaining platform, emulator, hardware and release limits. The 1.0 status below is unchanged by
that record: deferred and owner-hardware items stay deferred until their own evidence exists.
