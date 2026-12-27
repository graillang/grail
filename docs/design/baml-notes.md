# BAML architecture and design study

> **Study note.** Bounded review of [BAML](https://github.com/BoundaryML/baml) (`BoundaryML/baml` commit `794143a`, `2026-12-27`, shallow clone at `/tmp/baml-study`), documenting concrete ideas worth adopting or adapting for Grail (post-Phase-9 / v1.x roadmap) and ideas that do not fit Grail. BAML does not become a Grail dependency.
>
> **Primary sources reviewed:** `baml_language/ARCHITECTURE.md`, `baml_language/TYPE_SYSTEM.md`, `baml_language/docs/native-toolchain.md`, `CONTRACTS.md`, `TELEMETRY.md`, `MIR_OPTIMIZER_LEDGER.md`, `MIR_OPTIMIZER_LEDGER.scalar_replace.md`, `MIR_OPTIMIZER_LEDGER.loops.md`, `MIR_OPTIMIZER_LEDGER.fused.md`, `baml_language/architecture/README.md`, `baml_language/tools/type_quiz/README.md`, plus crate headers and implementations in `baml_compiler2_mir/src/optimize/{contract,inline,scalar_replace,loops,effects}.rs`, `bex2_scheduler/src/{stack,park,sync}.rs`, `baml_bcu/src/{deterministic,validate}.rs`, `baml_native_plan/src/reach.rs`, `baml_test_impact/src/lib.rs`, `std_sap/src/lib.rs`, `bex_sap/src/lib.rs`, `tools_size_gate/src/main.rs`, and `tools_stow/src/main.rs`.

---

## 1. What BAML (`compiler2` / `bex2`) is

BAML has evolved from an LLM prompt-template DSL into a general-purpose, garbage-collected, gradually-typed / union-typed application and AI-workflow language (`baml_language/`, 119 Rust workspace crates):

- **Frontend:** Salsa-backed incremental query pipeline (`Lexer/CST -> AST -> HIR -> TIR -> MIR`), designed for both IDE responsiveness and batch compilation (`baml_language/ARCHITECTURE.md`).
- **Backends:** Dual execution targets from the same MIR: a stack-based register/bytecode VM (`BexVm`) and a Cranelift-based native AOT compiler (`baml_cranelift` / `baml_native_compiler`) linking against `bex2_runtime` + `bex2_scheduler` + `bex2_heap`.
- **Type & memory model:** GC/heap-allocated `Object` graph (`bex2_heap`), equirecursive structural subtyping (`type A = A[]`), algebraic unions (`A | B`) with literal types, flow narrowing, checked/open `throws` clauses, and runtime type-slot monomorphization (`let type T = e;`).
- **Domain specialty:** Schema-Aligned Parsing (`bex_sap` / `std_sap`) — tolerant parsing and coercion of noisy LLM/JSON/Markdown output into typed values, recently moved to pure BAML backed by two small native helpers (`794143a`).

Because Grail is a **zero-GC, value-type, affine/linear systems language** targeting C-level performance (`native`, `llvm`, `mir-native`, `mir-llvm`), BAML's core language semantics (GC objects, equirecursive subtyping, runtime type tags) are fundamentally different from Grail. However, BAML's **compiler engineering, MIR verification discipline, M:N task scheduler, incremental build/test tooling, and AI-output parsing library design** contain several unusually sharp ideas directly applicable to Grail.

---

## 2. Highest-value ideas worth adopting or adapting for Grail

### 2.1 Gradual, count-tracked MIR contract verifier (`baml_compiler2_mir/src/optimize/contract.rs`)
- **What BAML does:** Separates *structural MIR validity* (`verify_mir`, always panics) from a 24-rule **consumer contract** (`Rule::ALL`, e.g. `RetypingCopy`, `UntestedNarrow`, `CleanupKeepAlive`, `OperandKind`, `InlinedIntrinsic`). Every rule reports exact violation counts (`count_violations`) instead of immediately panicking, so new invariants can be landed *before* every lowering path satisfies them and their counts act as a live burn-down ledger. Once a rule reaches zero violations, flipping `Rule::is_asserted` promotes it into a hard verifier panic everywhere.
- **Why it fits Grail:** Directly applicable to Grail's MIR-as-sole-backend and `B2.3` MIR ownership-verification track (`tools/audit-mir-ownership.mjs`, `compiler/mir_validate.grl`). Turning ownership, borrow-origin, and drop-edge invariants into a single numbered rule table with `count_violations` + per-rule `is_asserted` locks down every closed gap permanently while giving exact burn-down visibility for the remaining gaps.

### 2.2 Slab-mapped virtual task stack arenas, `madvise` scavenging & sharded cancellation (`bex2_scheduler/src/{stack,park,sync}.rs`)
- **What BAML does:**
  - **1 OS VMA per 256 tasks (`stack.rs`):** Instead of calling `mmap` + `mprotect` per spawned task (which hits Linux `vm.max_map_count` at scale), `BexStackArenaPool` carves `256 × 256 KiB` stacks from contiguous `64 MiB` virtual arenas, backed by a per-worker 32-stack LIFO cache (zero atomics/syscalls on hot task churn) and central `madvise(MADV_DONTNEED)` physical-page scavenging. Stack overflow safety uses prologue stack-limit checks (`fp < worker.stack_limit`), while `BAML_STACK_GUARD_PAGES=1` switches to per-stack hardware guard pages for debug/fuzz testing.
  - **Single-word parking protocol (`park.rs`):** Packs `num_searching`, `need_searching`, LIFO `idle_head` + ABA counter, and `poller_parked` into a single `AtomicU64` (`SchedulerParkState`), paired with 128-byte-aligned per-worker parkers, a wait-free Vyukov intrusive MPSC global queue, a 4-ary min-heap `TimerHeap`, and exhaustive `loom` model-checking of the exact production park/wake state machine.
  - **Auto-sharded cancellation trees (`sync.rs`):** Embeds an inline intrusive `CancelNode` directly inside each task (zero extra allocation for typical fanout) and automatically promotes to 8 cache-line-padded child shards once a parent exceeds 8 live children, giving $O(1)$ contention-free high-fanout spawn/unlink/cancel.
- **Why it fits Grail:** Grail's M:N runtime (`compiler/runtime.grl`) already tests 4,096–12,000+ live tasks (`task-stacks-stay-guarded-past-4096-live-tasks`, `phase2a-12000-live-tasks-and-timer-scale`). Arena-slabbing (with a `--guard-pages`/debug toggle), `madvise` scavenging, 4-ary timer heaps, and auto-sharded `task_scope` child lists are clean, self-contained runtime upgrades that avoid `max_map_count` pressure and lock contention at high fanout.

### 2.3 Zero-cost inline-frame side tables for panic backtraces (`MIR_OPTIMIZER_LEDGER.md` D2, `optimize/inline.rs`, `optimize/loops.rs`)
- **What BAML does:** When the MIR inliner copies a callee's blocks into a caller, it appends to a compact function-local side table mapping `(pc/block -> inline_frame)` and `inline_frames(callee, file, call_line, parent)`. Hot execution pays zero instructions; only panic/error backtrace capture walks the side table to reconstruct full logical call stacks across arbitrarily nested inlined calls (and loop rotation preserves inline scope metadata).
- **Why it fits Grail:** Grail's native/MIR backends and debug info (`compiler/mir.grl`, `compiler/native_mir.grl`, `compiler/llvm_mir.grl`) benefit directly from emitting a compact read-only inline-frame side table alongside line tables so `--release` panic traces stay readable without disabling inlining or paying runtime cost.

### 2.4 Over-approximating, fail-closed test impact analysis (`baml_test_impact/src/lib.rs`)
- **What BAML does:** Builds a per-revision `ImpactGraph` snapshotting, for every test and global initializer, a content fingerprint of everything transitively reachable from it. Comparing base vs. head snapshots selects only tests whose reachable graph changed — and **fails closed** (runs all tests) on syntax errors, toolchain/dependency changes, or unanalyzable edits.
- **Why it fits Grail:** Much sounder than file-import heuristics for speeding up `grail test` and CI on large Grail apps (`Abundance`, `Borg`, `Mothership`), while guaranteeing no false-negative skips.

### 2.5 Deterministic module canonicalization & MIR reachability pruning (`baml_bcu/src/deterministic.rs`, `baml_native_plan/src/reach.rs`, `docs/native-toolchain.md`)
- **What BAML does:**
  - `baml_bcu/src/deterministic.rs` canonicalizes module dependency/import tables into a deterministic byte order (so cache keys are content-identical regardless of traversal order) while strictly preserving source declaration order where semantics depend on it.
  - `baml_native_plan/src/reach.rs` computes exact MIR reachability so unused stdlib capability archives link **0 bytes** into binaries that do not reference them.
  - `docs/native-toolchain.md` ships self-contained musl CRT / `libc.a` / `compiler-rt` / `libunwind.a` sysroots inside release toolchain archives for zero-setup static Linux cross-linking.
- **Why it fits Grail:** Directly strengthens Grail's `fncache` / incremental build determinism (`tools/test-repro.py`), dead-stdlib elimination for small static binaries, and zero-prerequisite cross-compilation archives (x86-64 / aarch64 / riscv64).

### 2.6 Span-free incremental query firewalls & `WillExecute` invalidation tests (`baml_language/ARCHITECTURE.md`)
- **What BAML does:** Separates span-free semantic item data (`*_data`) from parallel `*_source_map` queries so editing comments or whitespace triggers exact early cutoff without ever serving stale diagnostics spans. Unit tests wrap the query database in a `WillExecute` event counter and assert exact query re-execution counts on comment edits, body edits, and renames.
- **Why it fits Grail:** Strong blueprint for Grail's LSP (`compiler/lsp.grl`) and incremental `fncache` tests — testing *actual re-compilation counts* rather than only output equivalence catches silent cache-invalidation regressions immediately.

### 2.7 Compiler engineering hygiene: `SPEC_GAPS`/`COMPILER_DIVERGENCE` tripwires, MIR optimizer ledgers, `tools_size_gate`, and `tools_stow`
- **Spec-vs-compiler drift tripwires (`baml_language/tools/type_quiz/README.md`):** Generates conformance cases from the type-system spec (`TYPE_SYSTEM.md`), requires unaddressed holes to cite `SPEC_GAPS.md`, and requires known compiler bugs to cite `COMPILER_DIVERGENCE.md` — **failing CI the moment the compiler stops diverging** so the ledger entry must be closed.
- **Optimizer decision ledgers & defensive pass rules (`MIR_OPTIMIZER_LEDGER*.md`, `optimize/scalar_replace.rs`):** Every MIR optimization pass ships with an explicit decision ledger (including incidents and "left undone"), **allow-list** op handling (new MIR ops block scalar replacement by default instead of silently miscompiling), **idempotency tests** (`opt(opt(f)) == opt(f)`), and finalizer/`Drop` preservation guards (`can_discard`) so DCE never deletes an unused value with a destructor.
- **Workspace hygiene gates (`tools_size_gate`, `tools_stow`):** Automated binary-size ceiling checks with per-platform baselines and automated module dependency-boundary linting + SVG graph generation (`architecture/README.md`). Relevant for Grail's compiler module layering (preventing regressions of the B0.1 compiler import-cycle fixes) and compiler/runtime binary size budgets.

---

## 3. Worth watching (carefully, post-1.0 or as library patterns)

1. **Schema-Aligned Parsing as a pure-Grail library (`bex_sap` / `std_sap`):** BAML's signature feature — extracting and coercing messy LLM output (Markdown fences, trailing commas, unquoted keys, partial streaming frames, union disambiguation, fuzzy enum/accent matching) into strongly typed structs — works cleanly in **userland code** (BAML itself just moved it into pure BAML + 2 tiny native helpers in `794143a`). For Grail's AI-agent ecosystem (e.g. `Borg`), a `lib/` or package-level tolerant JSON/LLM parser built on Grail's existing `@derive` / typed structs gives 90% of BAML's practical value with **zero** changes to Grail's compiler or type system.
2. **Partial error clauses (`throws AppError | _`, `TYPE_SYSTEM.md`):** Lets a function declare its domain errors explicitly while leaving infrastructural error propagation open/inferred instead of erasing to a top type. Worth keeping in mind if Grail ever evaluates ergonomic sugar for compositional `E!T` error unions post-1.0, though Grail's explicit `E!T` already prioritizes local diff readability.
3. **Flow-narrowing conservatism (`TYPE_SYSTEM.md:236`):** BAML refuses to flow-narrow struct fields, array/map indices, or closure-captured locals (only uncaptured locals) because concurrent tasks or aliases can mutate them between test and use. This independently validates Grail's conservative narrowing/refinement discipline.
4. **Union-receiver shared-interface dispatch (`TYPE_SYSTEM.md`):** Calling a method on `A | B` is permitted only when both members implement the same trait/interface at a shared instantiation, never ad-hoc inherent methods with matching names. Good sanity check if Grail ever expands anonymous union ergonomics.

---

## 4. Deliberately NOT taking from BAML

1. **GC / heap-object model & runtime type tags (`bex2_heap`, `BexVm`, `let type T = e;`):** Universal boxed `Object` representation and runtime-monomorphized generics conflict directly with Grail's zero-GC, value-type, affine/linear ownership, borrow-checked memory model and C-competitive native codegen.
2. **Equirecursive structural subtyping & ACI union coherence (`TYPE_SYSTEM.md`):** Infinite recursive structural types (`type A = A[]`) and algebraic union coherence (which reduces generic trait overlap checks toward 3-SAT) add severe type-checker complexity and subtle error messages with poor fit for systems programming.
3. **`null` as unit / `void` alias:** Grail's explicit `?T` optionals and `()` unit type avoid null-coercion hazards by construction.
4. **Embedded / opt-out cloud telemetry (`TELEMETRY.md`, `baml_cli/src/embed_telemetry.rs`):** Shipping PostHog / cloud telemetry inside compiler wrappers and runtime binaries is an anti-feature for a local-first systems toolchain like Grail.
5. **119-crate Rust + Cranelift + multi-SDK workspace weight:** Grail's self-hosting single-binary compiler with direct native backends (`x86_64`, `aarch64`, `riscv64`) plus LLVM/MIR-LLVM is dramatically simpler to build, audit, and maintain.

---

## 5. Actionable backlog candidates for Grail (post-Phase-9)

None of these alter Phase 9's scope or invalidate the active `5aba198c6` Gate 4 pin. Ranked by payoff-to-complexity:

1. **MIR contract rule table with `count_violations` + `is_asserted`** (high payoff, small): unify `audit-mir-ownership.mjs` and `compiler/mir_validate.grl` invariants into a single counted burn-down table for the MIR-sole transition.
2. **Inline-frame side tables for `--release` panic backtraces** (high payoff, small-medium): preserve callee names/lines across MIR/native inlining with zero hot-path overhead.
3. **Arena-slabbed task stacks (`madvise` scavenging + debug guard-page toggle) & auto-sharded `task_scope` cancel lists** (high payoff for 12k+ task scaling, medium): directly addresses Linux `vm.max_map_count` and high-fanout contention in `compiler/runtime.grl`.
4. **Compiler module-dependency boundary lint + binary-size ceiling check** (medium payoff, small): lightweight Grail equivalents of `tools_stow` and `tools_size_gate` in `tools/ci.mjs`.
5. **Fail-closed reachable-graph test impact selector + `WillExecute`-style incremental cache-hit tests** (medium payoff, medium): faster, sounder `grail test` and regression-proof `fncache`/LSP early cutoff.
6. **Userland Schema-Aligned Parsing library (`sap`)** (ecosystem/Borg payoff, zero compiler cost): tolerant Markdown/JSONish -> typed Grail struct coercion package for LLM outputs.
