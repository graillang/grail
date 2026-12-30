# Deliberate Limits and Non-Goals

Grail is intentionally smaller than C++ and Rust. Every omission below is a deliberate design
choice with a concrete rationale and a documented idiomatic alternative — never an accidental gap.
Where code attempts a refused feature, the compiler rejects it with a targeted diagnostic (see
`tools/test-mistakes.mjs` and `tools/test-removed-spellings.mjs`).

## Deliberate Limits

### 1. No allocator parameters on standard collections
- **Why omitted:** Parameterizing `[]T`, `string`, and `[K: V]` over an allocator multiplies every
  library signature, breaks uniform FFI/ABI layout, and forces allocator plumbing through code that
  never uses custom arenas.
- **What to use instead:** Enforce zero heap allocation on hot paths with `$no_alloc`, pre-allocate
  buffers with `[]T::with_capacity(n)` / `push_within`, use `bump::Region` for arena/scratch
  lifetimes, or use inline `mem::FixedVec<T, N>` / `mem::FixedString<N>`.

### 2. No procedural or text-substitution macros
- **Why omitted:** Macros break fast separate compilation (`.iface` summaries), obscure source
  spans and formatting (`grail fmt`), and duplicate compile-time features that already exist with
  typed semantics.
- **What to use instead:** `@if` / `@for` / `@assert` / `@embed` and `size_of<T>()` for typed
  compile-time evaluation, `$derive(...)` (including interfaces whose methods all have defaults)
  for boilerplate generation, and ordinary generic functions + closures.

### 3. No GATs or lending iterators
- **Why omitted:** Generic associated types add higher-kinded lifetime unification to the type
  checker and make iterator combinator signatures opaque for minimal gain in real application code.
- **What to use instead:** Standard `iter::Iterator` yields owned values or borrows tied to the
  iterator's own lifetime (`SliceIter<a, T>` yielding `&a T`). When streaming mutable windows or
  reused scratch buffers, write a `while Some(x) := reader.next_chunk()` loop or
  `read_into(&mut buf)`.

### 4. No single-threaded interior mutability (`RefCell` / `Cell`)
- **Why omitted:** Runtime borrow-panicking wrappers (`RefCell`) hide aliasing errors until
  production and encourage shared-mutable object graphs that resist `$no_panic` and parallelization.
- **What to use instead:** Pass `&mut` explicitly, capture disjoint fields (`[&mut st.a]`), store
  indices/handles in a dense table or arena, or use `Atomic<T>` / `Mutex<T>` (with `use sync;`) where genuine
  shared mutation is required.

### 5. No SMT solver inside the compiler
- **Why omitted:** Calling an external SMT solver makes compile times unpredictable, breaks
  deterministic builds across machines/versions, and undermines Grail's millisecond edit-check loop.
- **What to use instead:** Grail's in-compiler prover uses deterministic, bounded linear arithmetic
  plus the row rule and contract summaries, cross-checked outside the compiler against Z3 in tests
  and re-verified by the independent `--verify-facts` validator.

### 6. No lock guards (`MutexGuard<T>`)
- **Why omitted:** Holding a lock across arbitrary control flow or task suspension points is a
  primary source of deadlocks and priority inversion.
- **What to use instead:** Scoped closures `m.lock(|v| ...)` and `m.try_lock(|v| ...)` bound lock
  duration lexically and enforce `$no_block $no_suspend` inside the critical section statically.
  When you need to serialize blocking I/O (such as a shared log file or socket), use
  `sync::Semaphore::new(1)` (`sem.acquire(1, || ...)` permits blocking) or a dedicated worker task
  behind a `Channel`.

### 7. No colored `async` / `await`
- **Why omitted:** Splitting every function and interface into sync vs async duplicates the entire
  ecosystem and complicates structured cancellation.
- **What to use instead:** Structured concurrency via `task_scope` and lightweight tasks backed by
  a work-stealing runtime, with `$no_suspend` / `$no_block` effect promises where suspension or
  blocking must be statically forbidden (e.g., audio callbacks and lock critical sections).

### 8. No function overloading
- **Why omitted:** Overloading interacts poorly with type inference, generic calls, and readable
  diagnostics.
- **What to use instead:** Distinct method names (`.to_string()`, `.to_text_lossy()`, `.to_vec()`),
  optional named parameters with defaults (`rect(1, height: 2)`), or interface dispatch.

### 9. No implicit error conversion in `?`
- **Why omitted:** Silent `From` conversions hide error-type boundaries and make it hard to see
  which failures a function can produce.
- **What to use instead:** Structural error unions `(E1 | E2)!T` compose directly without wrapper
  enums or conversion boilerplate; use `.map_err(...)` when intentionally translating an error.

### 10. No automatic numeric widening (except unsigned slice indexing / range bounds)
- **Why omitted:** Implicit conversions between integer widths or signedness hide truncation and
  sign-extension bugs.
- **What to use instead:** Explicit scalar conversions (`.u64()`, `.i64()`, `.f64()`, `.u16()` —
  narrowing casts such as `.u16()` are checked). Only unsigned integers in slice indexing and range
  bounds adapt automatically.

### 11. No `unsafe interface` or `c"..."` literal
- **Why omitted:** `unsafe` marks unsafe operations at the call site rather than coloring
  interfaces; `"text".cstr()` and `text.to_cstring()` handle C NUL-terminated strings without adding a fourth
  string-literal prefix alongside `"..."`, `b"..."`, and `f"..."`.

### 12. Limited opaque return types (`-> some Interface`, S17)
- **Why bounded:** Return-position `-> some Interface` is deliberately restricted to return position
  of functions and inherent methods (including return wrappers such as `(some Show)?`,
  `E!(some Show)`, and tuples `(some A, B)`) with a single concrete type per `some` slot across all
  return paths — never in parameters, struct fields, interface methods, `extern` functions, function
  pointer / closure types, or recursive functions — so it reuses monomorphization and `.iface`
  generic body summaries without introducing existential types or a second compilation mechanism.
- **What to use instead:** Use generic type parameters (`<T: Interface>`) for inputs, and
  `Box<dyn Interface>` when branches return different concrete types or when storing heterogeneous
  values in fields or collections.

### 13. Deliberate `$derive` and built-in container refusals
- **Why refused:**
  - `order::Ord` and `hash::Hash` are refused on `hashmap::Map<K, V>` because hash maps are unordered
    and have neither a total order nor a canonical hash order.
  - `hash::Hash` is refused on `f32`/`f64` because IEEE floats violate hash/equality reflexivity
    (`NaN != NaN` and `-0.0 == +0.0`).
  - `default::Default` is refused on enums because declaration order does not define a canonical default
    variant.
  - `clone::Clone` is refused on borrowed views (`&T`, `&[T]`, `&str`) because a view owns no storage.
  - `$derive(MyIface)` is refused when `MyIface` declares any method without a default body or any
    associated type/constant.
- **What to use instead:** Use `btree::BTreeMap` or sorted key/value slices for ordered/hashable maps;
  wrap floats with `hash::CanonicalF64` or `hash::CanonicalF32` when hashing; implement
  `default::Default` explicitly on enums; and provide default bodies on interfaces meant to be derived.

### 14. Additional Refused Proposals (Blood Dialectic)
Recorded explicitly in `docs/design/blood-dialectic/joint-decision.md` so future contributors do not reopen settled design boundaries:
- **No algebraic effect handlers / DI (`needs` / `service` / `layer` / `provide`):** Explicit capability parameters (`authority::*`) plus checked negative effects (`$no_alloc`, `$no_block`, `$no_panic`, `$no_suspend`, `$no_host`) keep control flow and dependencies visible in function signatures.
- **No body-inferred cross-module borrows:** Public signatures must remain self-contained so `.iface` separate compilation stays local and deterministic.
- **No stateful per-function build store or prebuilt stdlib sysroot:** Keep compilation stateless from inputs + content-addressed `.work/` caches.
- **No user-written `@deriver` AST macros or built-in `$derive(SoA)`:** Default-method interface `$derive(MyIface)` plus typed `@for` cover mechanical codegen without AST macros; SoA helpers stay explicit (`@for` cross-struct experiment in B2.2).
- **No `Flags<E>` built-in:** `lib/bitset.grl` already provides `BitSet<E: Ordinal>`.
- **No `--state-type` hot-reload flag:** `lib/reload` already handles versioned state migration explicitly.
- **No runtime-only contracts or `@budget`:** Contracts (`requires`/`ensures`/struct predicates) participate in static verification and `--verify-facts`, never silent runtime-only assertions.
- **No silent narrowing, unseeded default maps, cloning lookups, second-class closures, import-free dot-paths, or unaudited in-repo crypto/TLS/UI:** Keep conversions explicit, map hashing DoS-resistant, lookups zero-allocation (`BorrowedKey<K>`), closures first-class (`Box<Fn<...>>`), module imports explicit, and external security/UI dependencies cleanly bounded.

### 15. Stack storage reuse is limited

A direct binding can take the caller's result buffer for a plain, non-borrowing record of at least 512 words (4 KiB) with alignment at most 8. After that binding's block and cleanup finish, another call returning the same type can reuse those bytes. Overlapping bindings still need separate storage. This is an optimization, not a layout or address guarantee.

Other temporaries and bindings may retain their own slots for the whole function. The compiler rejects a frame larger than 8 MiB; smaller frames along a call chain can still overflow a task's stack. Keep large long-lived buffers in vectors or move construction into a helper when the combined frames are too large. [Measurements and controls](design/foundations-review/storage.md).

### 16. Generic Type-Argument Inference Is Not Look-Ahead
A call to a generic type's own function (`Node::empty()` inside `impl<K, V> Node<K, V>`) must fix its type arguments at the call site from arguments, the expected type, or explicit `Node<K, V>::empty()` syntax; inference does not look ahead to how the binding is used on later lines. `error[E0021]` names the fix.

### 17. Mutable Cursor Descent in a Loop
A `&mut` cursor may walk down a tree or linked structure in a loop either directly (`node = &mut node.kids[expr];`, where `kids` is a vector field and `expr` retains no live borrow) or through loop-local pattern/projection reborrows (`while Some(n) := cur { cur = &mut n.next; }`, where each intermediate `&mut` binding `n` is consumed by the step). The cursor keeps its original exclusive borrow, so the structure stays locked while the cursor is in use. The step is refused (`E0008`/`E0006`) when:
- a reference, slice, field borrow, or closure taken from the old node is still in use (including across conditional branches, `defer`, or outer loops);
- the reference the cursor was made from (`root` after `mut node := root`) is mentioned on any later path, including the next iteration;
- the node type can contain borrows, or the step goes through a function/method call returning `&mut Node`.
- **What to use instead:** For call-based or borrow-bearing traversals, recurse on `&mut Node` or maintain an index path (`[]u64`) and navigate from the root on mutation.
