# Standard-Library Methods on Built-In Types (S15)

**Status:** Decided (Phase 2)
**Work order:** `docs/design/design-completion.md`, Phase 2 (`S15`)

## Rule

Standard-library methods on built-in types (`[]T`, `&[T]`, `[N]T`, `string`, `&str`, `[]u8`, `&[u8]`, `[K: V]`, `T?`, `E!T`, `u8`..`u64`, `i8`..`i64`, `f32`, `f64`, `bool`, `char`, `Mutex<T>`, `RwLock<T>`, `Atomic<T>`, `Channel<T>`) are available via dot syntax without writing a `use` import:

- `.clone()` (from `clone` / built-in)
- `.iter()`, `.iter_mut()`, `.into_iter()` (from `iter`)
- `.sort()`, `.sort_by()`, `.reverse()`, `.dedup()`, `.binary_search()`, `.chunks()`, `.windows()`, `.contains()`, `.retain()`, `.extend()`, etc. (from `vecs`)
- `.trim()`, `.split()`, `.lines()`, `.starts_with()`, `.ends_with()`, `.replace()`, `.chars()`, `.to_lowercase()`, `.parse()`, etc. (from `strings`)
- byte-slice helpers (from `bytes`)
- `.sin()`, `.cos()`, `.sqrt()`, `.abs()`, `.floor()`, `.ceil()`, `.round()`, `.powf()`, `.clamp()`, etc. (from `math`)
- `core` and `scalar` methods (already auto-loaded)

`use <mod>;` is only needed to name a module's types, constants, or free functions (for example `iter::from_fn`, `math::PI`, `vecs::with_capacity`, `sync::Barrier`).

## Resolution and linking

1. **Receiver-type driven, never text scanning.** When dot-call lookup on a built-in receiver type does not find a user-defined inherent method or in-scope interface method, the compiler checks the fixed stdlib method table keyed strictly by the receiver's resolved type kind (and method name).
2. **On-demand loading and linking.** Only the stdlib module(s) whose method is actually called on that receiver type are loaded and linked. A program that calls no stdlib methods on built-in types compiles and links the exact same minimal module set as before.
3. **Explicit exception: `pool`.** Parallel methods in `lib/pool.grl` (`par_map`, `par_for_each`, `par_filter`, `par_reduce`, etc.) are **not** auto-loaded and still require `use pool;`, because they spawn worker threads and carry an implicit concurrency cost that should remain explicit at the top of the file.

## Name conflict rule with user interfaces

What happens when a user defines an interface with a method whose name collides with a standard-library method on a built-in type (e.g. `interface MyTrim { fn trim(&self) -> u64; } impl MyTrim for &str { ... }`)?

**Rule:** Standard-library methods on built-in types are treated as inherent methods on those built-in types, so they take precedence over interface methods for dot syntax (`x.trim()`), regardless of whether `use strings;` is written in the file, both in the interface's declaring package and in any importing package.

- **Why:** Adding or removing an unused `use strings;` must never silently change which method `x.trim()` calls, and two modules calling `s.trim()` on `&str` must always get the same standard behavior.
- **Explicit disambiguation:** A colliding user interface method is always callable explicitly via `MyTrim::trim(&s)` (or through a generic `T: MyTrim` bound or `dyn MyTrim`).
- **Covered receiver families:** Tested for `str`/`&str`/`string`, slices `&[T]`/`[]T`, numbers (`u64`/`i64`/`f64`), and options (`T?`), both in the declaring package and in a separate importing package.
