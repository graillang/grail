# Decision Record: Mutual `use` Cycles Between Modules

**Status:** Decided (Phase 1, P1.14)

## Decision

Mutual `use` cycles between modules (`module ma; use mb;` and `module mb; use ma;`) are **allowed**, and every CLI and compiler command (`check`, `build`, `build --release`, `run`, `run --check`, `test`, `test --check`, `--interface`, `--whole-program`, and direct compiler invocation) agrees on accepting them.

- Acyclic module graphs continue to compile per-module through `.iface` separate compilation and the incremental function cache with zero overhead.
- When the driver (`compiler/cli.grl`) detects a cycle in the resolved module `use` graph (`groups_have_cycle`), it automatically compiles the program through the whole-program path instead of failing with an internal `--per-module` error.

## Rationale

1. **Existing language and compiler reliance:** Grail's multi-pass compiler (`resolve_modules` in `compiler/native.grl`) already resolves cyclic `use` graphs by inserting each module into the resolved set before scanning its `use` lines (`tests/useres/cycle_a.grl` / `useres-cycle-compiles-once`), and the compiler itself uses mutual module references (`cli <-> native`, `asm_x86 <-> asm_a64 <-> asm_rv64`).
2. **Consistency across commands:** Previously, `grail run --check`, `--whole-program`, and direct compiler invocations accepted cyclic modules while `grail check`, `grail build`, `grail build --release`, and `grail run` failed with `grail: --per-module found a cycle of use between modules; build without --per-module` — exposing an internal flag the user never passed.
3. **Predictable performance boundary:** Breaking a cycle between modules restores per-module `.iface` incremental caching without changing semantics.

## Alternatives Considered

- **Forbid cyclic `use` between modules (DAG only, like Go):** Rejected because Grail's compiler already handles cyclic modules cleanly in whole-program and `--interface` passes, the compiler's own modules use mutual imports, and `useres-cycle-compiles-once` already locked in cyclic `use` support.
- **SCC-level per-module `.iface` compilation:** Deferred; whole-program fallback is simpler, deterministic, and matches `--interface` verification without adding multi-module `.iface` SCC emission complexity.

## What Would Reopen This Decision

- Evidence that accidental cycles in large multi-hundred-module packages silently degrade incremental build latency enough to warrant either (a) SCC-level per-module caching or (b) a package-level lint/opt-in `forbid_module_cycles` check.
