# Neon Round 1 (Locked Before Dispatch) — Making Grail Live Up to Its Name

## 0. Core Thesis
Grail is already past the hardest part of building a systems language: it has sound affine/linear ownership with zero GC, colorless structured concurrency, statically checked negative effects across `.iface` boundaries, explicit capabilities, C-parity release performance on compute kernels (`0.817×` C -O3 on Suite A), and ~1.92M LOC of three real systems applications running on it.

Yet Grail is currently sitting **just below a huge Pareto cliff** because of one unifying architectural debt and four underdeveloped superpowers:
1. **The single biggest structural tax** is that Grail's production pipeline has **no canonical Typed SSA IR as its sole source of truth**: `compiler/native.grl` (118K LOC) compiles raw tokens directly to text assembly; `compiler/llvm.grl` (17K LOC) lifts that assembly back to text LLVM IR; `compiler/validate.grl` (7.9K LOC) re-scans raw source tokens at every check site; and `pv_*` scrapes raw source tokens. This single split simultaneously bottlenecks the prover, release performance, dev performance, cold compile speed, borrow-checker precision, and multi-target reach (WASM, GPU).
2. **Grail's true unfair differentiation** — the combination NO other language (Rust, Zig, C++, Go, Blood, Mojo, SPARK, Koka) simultaneously achieves — is:
   - **Verified, compositional, zero-SMT proof-carrying systems programming** (sound ownership + static negative effects + compositional contracts/refinements over SSA + independent proof checker),
   - **First-class Deterministic Simulation Testing (DST) & capability security** (`$deterministic` + `authority::Sim*` + deterministic task scheduler + property shrinking + default-deny package caps),
   - **One unified fast-compile / peak-runtime language spanning CPU, SIMD, GPU shaders (`@shader`), and sandboxed WASM**, with Go-speed incremental feedback and C++/Rust-beating runtime speed.

---

## 1. Observations (Grounded in Code & Measurements)

### 1.1 Why the Current Prover & `ensures` Disappointed (Not Because the Idea Is Bad)
- **Raw-token identity vs SSA identity:** 3 of the 4 soundness bugs found in Phase 9 (`if`-join stale facts, typed shadowing `v: T = ...`, fixed-size array bypass) happened because `pv_*` and `validate.grl` reason over raw token spans and variable names instead of SSA values and explicit CFG/memory edges. In SSA, shadowing or reassignment creates a fresh value ID — stale-fact bugs become structurally impossible.
- **`ensures` was never connected to real call graphs:**
  - `validate.grl:3480` only looks up `fn callee(` in the *same file* — it completely ignores cross-module `m::f(...)` and methods `x.m(...)`.
  - `pv_ir_call_ensures` (`native.grl:22166`) handles `f(...)` and `m::f(...)` but ignores methods `x.m(...)` — which excludes 32 of the 40 stdlib `ensures` clauses in `lib/scalar.grl` plus `rng.u64_below`, `bitset.count`, etc.
  - `ref_result` (`native.grl:15964`) only tries to prove `ensures` when the returned expression is a bare name/constant (`term.len() != 0`), failing immediately on `return x % bound;` or `return a + b;`.
  - `ensures` has no syntax/semantics for **variant payloads** (`Some(i) => i < self.len()`, `Ok(n) => n <= buf.len()`) or **pure boolean predicate equivalence** (`is_lane_source(s) <=> ...`).
- **What the 10 unseen functions + Borg's 11,222 residual checks actually reveal:**
  - In Borg alone: 5,978 `index`, 3,687 `overflow`, 1,489 `other`, 42 `divide` checks remain.
  - In Round 2 unseen draws, **none** of the 5 failures required undecidable theorem proving! Every single one fell into 5 clean, decidable categories:
    1. *Bool-local & conditional value tracking* (`a_var := c0 < 128 && ...; if a_var`, `a_base := if a_var { ... } else { 0 }`) -> trivial on SSA CFG.
    2. *Uniform integer width / range / known-bits* (`i64 -> u64` when `>= 0`, `const u64 -> u16`, `u8` subtraction under guard, `lib/scalar.grl`'s own checks) -> trivial with a unified `(min, max, known_0, known_1)` domain on SSA.
    3. *Loop-invariant narrowing* (binary search `lo <= mid < hi`, two-pointer loops) -> standard abstract-interpretation widening + narrowing on SSA `phi` nodes.
    4. *Compositional interprocedural contracts* (`ensures` across modules/methods, `Option`/`Result` payload postconditions, pure boolean predicate unfolding) -> `.iface`-carried typed contract summaries.
    5. *Indirected indices from structs/arrays* (`pos0 := ex.delay_n_pos[n]`, ECS/DAG/AST/audio indices) -> solved cleanly with **refined value types / bounded newtypes** (`distinct Slot: u64 requires self < 128` or value-generic `Idx<@N>`) whose element invariant is checked once on write and assumed for free on every read, with zero quantifiers or SMT!

### 1.2 Where Big Runtime Speed Leaps Still Exist (vs Blood, Rust, C++)
Even after `perf/blood-runtime-speed` brought Suite A to `0.875×` Blood (`0.817×` C -O3) and Suite B to `1.083×` Blood, huge structural wins remain that hand-tuned stdlib SWAR cannot reach:
1. **Eliminating the Assembly Lifter (`llvm.grl`) via Direct Typed `MIR -> LLVM IR`:**
   - The lifter discards source types, `&T`/`&mut T` aliasing (`noalias`, `readonly`, `dereferenceable`, `nonnull`), aggregate structure, and range metadata (`!range`), forcing conservative memory assumptions and ugly workarounds (e.g., `rt_free` `noinline` + untagged allocator internals to avoid TBAA/noalias miscompilation).
   - Direct `MIR -> LLVM IR` unlocks full SROA, LICM, GVN, auto-vectorization, and cross-function inlining of iterators/closures (`iterchain` was `1.57×` instructions vs Blood and `5.3×` vs C -O3; `xform_f32`/`xform_f64`/`matmul` still trail C/Rust/Blood by 10–14% in instructions!).
2. **Value Representation & Data Layout:**
   - **Inline 24-byte `{ptr, len, cap}` `[]T` and `string` (plus zero-alloc empty / optional SSO for `string`):** Today every `[]T` and `string` is a heap-allocated header behind a 1-word pointer, causing extra pointer dereferences in hot loops (`vec_push` inner loop loads `0x8(%rbx)` len, `0x10(%rbx)` cap, `(%rbx)` data ptr, stores back to `0x8(%rbx)` every iteration — vs Blood keeping `ptr` and `cap` in registers!), extra slab allocations for every nested vector/string, and cache misses on `[]string` / `struct Node { kids: []Node }`.
   - **Enum Niche Packing & Zero-Sized Types (ZSTs) & Non-`$c` Struct Field Reordering:** `Option<&T>` should be 8 bytes (null niche), `Option<bool>` 1 byte, `Option<[]T>` 24 bytes (using non-null or sentinel niche), `()` / marker structs 0 bytes, and non-`$c` structs auto-packed by alignment. Huge cache-density win for Abundance (1.5M LOC ECS/world data), Borg (AST/JSON/UI trees), and parsers/compilers.
3. **Dev-Build Code Quality (`native_mir` Linear-Scan Register Allocation):**
   - `grail-native` currently spills almost all locals to stack slots (`dot_f32` does `movd %xmm0,%eax; movq %rax,%xmm9` round-trips; `xform_f32` executes 17.2B insts vs 2.56B on LLVM). Fast linear-scan regalloc + SSA phi lowering in `native_mir` can speed up dev binaries 2–5× (huge for Abundance interactive 60fps dev loops and Mothership dev audio!), while staying fast to compile.
4. **Work-Stealing Scheduler & FFI Overhead:**
   - `sched-rivals.json`: `fib(32) nested join` is **3,864 us vs Rayon 857 us (4.5× slower)** and `spawn+wait` is **824 ns vs oneTBB 176 ns (4.7× slower)**. Adding an inline fast-path heartbeat / lazy-stack / work-stealing deque push-pop without full task-record/guard-stack allocation for `pool::join` / `par_for` closes this gap completely while keeping full guarded stacks for general `task_scope` green tasks!
   - `bench-rivals.json`: `ffi_call` is **0.829 vs C 0.428 (1.94× slower)** due to FFI call wrapper/TLS-switching overhead on `$safe`/`$no_block` C calls — a fast-path direct call ABI for non-suspending leaf C calls brings FFI to 1.0× C!

### 1.3 Where Big Compile-Speed Leaps Still Exist (vs Blood, Go, Zig, Rust)
- Grail already beats Go (2.8×) and Rust (3.4×) on *warm incremental* `syn4000 check edited` (56 ms), **BUT**:
  - **Cold build work is 4.4× Zig / 4.7× C / 2.4× Go / 1.7× Rust** (`syn4000 build cold`: 76.2B insts vs Zig 17.5B, C 16.2B, Go 32.4B, Rust 44.0B).
  - **Per-module `fork`/`exec` + `.iface` reload tax:** On 611-module Abundance (~143s cold) and 442-module Mothership, `cli.grl` spawns hundreds of OS processes, each re-parsing shared `.iface` files from disk and serializing/re-parsing text `.s` assembly and (in release) huge text `.ll` files through external `clang`!
  - **Module-level vs Function-level incremental granularity:** A 1-line edit inside a 10K-line file (like `tui_app.grl` 13K LOC or `native.grl` 118K LOC) re-typechecks, re-proves, re-validates, and re-emits the ENTIRE module! Compare Blood's ~0.2s incremental check on 3.6M LOC via item/function-level dependency tracking.
  - **Text assembly & text LLVM IR I/O:** Emitting binary ELF/Mach-O/COFF directly from `native_mir` and linking LLVM C-API / binary bitcode `.bc` directly eliminates gigabytes of text formatting + re-parsing.

### 1.4 Where Differentiating Language Capabilities Can Make Grail Truly Pareto-Dominant
1. **Polonius / Flow-Sensitive MIR Borrow Checking:** Permanently eliminates the #1 false-positive borrow wall (`&mut` tree/graph cursor descent in loops, conditional-return borrows `if Some(v) := map.get_mut(k) { return v; } map.insert(k, ...)`), with zero loss of memory safety.
2. **First-Class Deterministic Simulation Testing (DST) + Scoped Capability Ergonomics:**
   - Combine Grail's already-unique `$deterministic` effect + `authority::*` + deterministic multi-seed task scheduler + `lib/property` shrinking + new `authority::SimNet` (partitions, latency, packet drop/reorder) and `authority::SimFs` (crash/fsync/torn-write injection) into a single turnkey `grail test --sim` / `authority::Sim` workflow!
   - Solve capability "context-drilling" cleanly WITHOUT algebraic-effect continuation overhead: **zero-cost scoped capability passing** (e.g., `using (fs: Dir, clock: Clock)` or implicit read-only/capability context bundles that compile to ordinary hidden function parameters, propagate statically in `.iface`, and can be overridden lexically in tests with `with (fs = mem_fs) { ... }`). Gives Blood's `needs`/`provide` testing ergonomics while keeping Grail's strict static `$no_host`/`$deterministic` soundness and zero runtime cost!
3. **Multi-Target Reach from One MIR (`wasm32`/WASI + GPU `@shader` -> SPIR-V/WGSL):**
   - **WASM/WASI:** Grail's zero-GC runtime + `$no_host` + `authority` + niche-packed structs make it a dream language for sandboxed agent plugins, browser apps, and edge compute (targeting <= Blood's WASM size, ~25–30% smaller than Rust).
   - **GPU Compute & Shaders (`@shader`):** Grail's `$no_alloc $no_panic $no_suspend $no_host` subset IS ALREADY the exact semantic subset of GPU kernels! Compiling annotated Grail functions straight from Typed MIR to SPIR-V / WGSL lets Abundance, DAW DSP/FFT offload, and ML/physics kernels share structs, math, and bounds proofs between CPU and GPU in one language (zero shader/host struct drift!).
4. **Typed Data-Oriented Design (`SoA<T>`, Generational Arenas, Compile-Time Type Derivation):**
   - For ECS, engines, databases, compilers, and analytics: provide first-class `@derive(SoA)` (or a `SoA<T>` built-in / typed comptime struct generator that respects `.iface` caching) + `arena::Slab<T>` / typed generational `Handle<T>` + `bump::Region` with slice-indexable `RegionVec`/`RegionSlice`.
5. **Ergonomic Verification & Agent-Native Tooling:**
   - Executable contracts (statically proved when possible; runtime-checked or property-fuzz-tested when not; `grail verify --smt` optional offline mode for critical kernels using Z3/Lean without ever polluting `grail check`/`build`!).
   - Built-in persistent LSP/build daemon, `grail fix` auto-fixes, schema-checked live hot-reload (`lib/reload`), and idiomatic `grail bindgen` (slice/`&mut` C wrappers + `--emit-header`).

---

## 2. Three Competing Architectural Directions

### Direction A — Incremental Patchwork on Current Direct-Asm Spine
- Keep `native.grl` + `llvm.grl` lifter + `validate.grl` token scanner. Patch `pv_*`/`validate.grl` for cross-module/method `ensures`, `Option` payload `ensures`, bool-local facts, narrow ints, refined `distinct` types; keep boxed `[]T`; speed up `pool::join` and FFI.
- **Cost:** Low (4–6 weeks).
- **Failure modes:** Every prover addition fights token-level aliasing/shadowing fragility; `native.grl` grows past 130K LOC; `llvm.grl` lifter remains a permanent ceiling on aliasing/niches/SROA/compile-speed; WASM and GPU `@shader` remain awkward or impossible; cold compile speed stays 4× slower than Zig/C.

### Direction B — Phased Typed-SSA-MIR Unification + Compositional SSA Prover + Representation/Speed/DST Leap (RECOMMENDED)
Execute in **5 strictly gated, shippable waves** (never a big-bang branch; main stays green at every wave):
- **Wave 1 — Modular Frontend + Canonical Typed SSA MIR Spine:**
  - Split `native.grl` along pass boundaries (`parse`, `resolve`, `typeck`, `borrow_mir`, `effects`, `lower_mir`).
  - Complete `mir.grl` -> `llvm_mir.grl` (direct typed LLVM IR with sound `noalias`/`readonly`/`nonnull`/`!range`, zero lifter) and `native_mir.grl` (fast linear-scan regalloc + direct binary object emission).
  - *Gate:* `mir-llvm` matches or beats `llvm.grl` on 100% of Suite A + Suite B (geomean <= 0.90× current Grail-v3), passes 4,236/4,236 tests + all 3 canary apps + Gate 4 fuzz parity -> retire 17K-line `llvm.grl` lifter!
- **Wave 2 — Compositional SSA Prover, Independent MIR Proof Validator & Upgraded Contracts:**
  - Replace token-scraping `pv_*` + 7,885-line `validate.grl` with:
    1. SSA Abstract Interpreter (Intervals + Known-Bits + Octagon/DBM + bounded linear inequalities + Row-Rule + Float-Class + Loop Narrowing).
    2. Small (~1,200 LOC) Independent MIR Proof Validator checking SSA facts + Farkas/invariant certificates + memory/alias kills (with `--verify-facts` runtime oracle preserved).
    3. Compositional `.iface` contracts: return-expression `ensures` across modules, methods, interfaces & generics; **variant payload `ensures`** (`ensures Some(i) => i < self.len()`, `ensures Ok(n) => n <= buf.len()`); **pure boolean predicate summaries** (`ensures result == (...)`); **refined value types / bounded newtypes** (`distinct Slot: u64 requires self < 128`, `Idx<@N>`) propagating element invariants through arrays/vecs/fields.
    4. Optional offline `grail verify --smt` (external Z3/Lean only on explicit opt-in, never in `check`/`build`).
  - *Gate:* Zero soundness bugs across 10,000 Z3 oracle programs + 100% forged-certificate rejection + >= 4/5 (target 5/5) on a fresh blind unseen 5-function draw + >= 50% automatic check reduction across Mothership/Borg/Abundance with near-zero annotation overhead + `grail check` regression <= 5%.
- **Wave 3 — Representation, Polonius Borrows, Scheduler & FFI Speed Leap:**
  - Inline 24-byte `{ptr, len, cap}` `[]T`/`string` (plus zero-alloc empty, benchmarked SSO for `string`), enum niche optimization (`Option<&T>` = 8B, `Option<[]T>` = 24B), ZSTs, non-`$c` struct field packing.
  - Polonius-style MIR borrow checker (fixes `&mut` cursor loops & conditional-return borrows cleanly).
  - Lazy-frame work-stealing `pool::join` fast path (matching/beating Rayon & oneTBB on `fib(32)` and `spawn+wait`) + zero-overhead direct FFI calls (1.0× C on `ffi_call`).
  - *Gate:* Suite A <= 0.80× Blood / <= 0.78× C -O3; Suite B <= 0.90× Blood; `fib(32)` & `spawn+wait` <= 1.2× Rayon/oneTBB; `ffi_call` <= 1.1× C; dev binaries >= 2× faster; Trial-12 `&mut` cursor descent passes with zero soundness regressions on peer's 31+ borrow attacks.
- **Wave 4 — Compile-Speed Architecture Overhaul:**
  - In-process multi-threaded compilation + optional persistent build/LSP daemon sharing interned `.iface` / type / symbol tables.
  - Function-level / item-level incremental typecheck, proof, and codegen cache (while keeping `.iface` module boundaries so body edits never invalidate dependents).
  - Direct binary object emission (no `.s` text round-trip) + direct LLVM C-API / bitcode `.bc` emission (no giant `.ll` files / `clang` spawn).
  - *Gate:* Cold `syn4000 build` <= 0.5× current Grail (matching/beating Go & Zig); Abundance cold build <= 30 s (from 143 s); 1-line body edit in a 10K-LOC file <= 50 ms check / <= 150 ms dev link; `--release` build >= 2.5× faster.
- **Wave 5 — Ecosystem & Future-Domain Superpowers:**
  - **Turnkey Deterministic Simulation Testing:** `authority::SimNet` + `authority::SimFs` + deterministic scheduler + `$deterministic` + `lib/property` shrinking + zero-cost scoped capability injection (`using`/`with` desugaring to hidden static params).
  - **Multi-Target Expansion:** `wasm32`/WASI target (beating Rust WASM size) + `@shader` GPU compute/graphics subset (`$no_alloc $no_panic $no_suspend` -> SPIR-V/WGSL).
  - **Data-Oriented Primitives:** `$derive(SoA)` / typed handle tables (`Slab<T>`/`Handle<T>`) + first-class `bump::Region` ergonomics.

### Direction C — Verification-First / Dependent-Type & Embedded-SMT Pivot
- Embed a lightweight SMT / simplex / congruence-closure solver directly into `grail check` (Verus/Flux/Liquid-Haskell style) to prove arbitrary functional specs, array quantifiers, and protocol invariants.
- **Cost:** High compile-time variance, solver maintenance, loss of determinism/predictability.
- **Why rejected as default:** Violates Grail's core Pareto point (millisecond deterministic builds, zero external solver in compiler, transparent error messages). SMT belongs strictly in optional offline `grail verify --smt`, NOT in the everyday compiler loop!

---

## 3. Rival Explanations & What Would Change My Mind

1. **Rival Explanation 1 (The "80/20 Library vs Compiler" Counter-Argument):**
   - Maybe Grail's release speed is *already* fast enough (`0.817×` C -O3 on Suite A!), and unifying MIR + inline `Vec` will take 3–6 months of grueling compiler work while yielding only 5–15% on real apps (Mothership, Borg, Abundance), whereas spending that same effort on DST, WASM, GPU shaders, Polonius borrows, and fast agent/stdlib tools would deliver 10× more real user utility.
   - *What would change my mind:* Measure real app profiles (Mothership DSP render, Abundance frame tick, Borg daemon/TUI) and `mir-llvm` prototype overhead. If boxed `[]T` + lifter account for <10% of real-app runtime AND `native_mir` dev speedup doesn't matter for interactive dev, then defer inline `[]T` and prioritize MIR-for-prover + DST + compile speed first.
2. **Rival Explanation 2 (The "Nobody Writes Contracts" Counter-Argument):**
   - Even a clean SSA prover + `ensures` might see near-zero voluntary contract annotation in everyday apps (note: 0 uses of `requires` and `ensures` across 1.92M LOC of Mothership/Borg/Abundance today!). If the prover requires users to hand-annotate invariants everywhere, it becomes a niche DSP/kernel feature rather than a universal superpower.
   - *What would change my mind:* The 3-app `--report checks` measurement (once we fix the `host::pipe` `O_NONBLOCK` bug!) will tell us the exact breakdown. If SSA abstract interpretation + stdlib `ensures` + refined types eliminate >= 50% of checks *without* heavy user boilerplate (and make `$no_panic` effortlessly pass 4–5/5 unseen real functions), Wave 2 pays off universally. If not, scope Wave 2 tightly to passive zero-annotation BCE/overflow + `ensures` on stdlib/hot-kernels and skip complex user-facing invariant syntax.
3. **Rival Explanation 3 (Scoped Capabilities vs Explicit Parameters):**
   - Adding implicit/scoped capability injection (`using`/`with`) risks recreating hidden dependencies (the exact criticism leveled at Blood's `needs` and Scala implicits), whereas explicit `authority::*` bundles (`struct AppCaps { fs: Dir, clock: Clock, net: Net }`) already solve parameter-drilling with zero new language feature!
   - *What would change my mind:* Audit Borg's actual host-call plumbing (`authority::*` adoption) and test whether a single `Caps` struct is genuinely ergonomic or still forces painful signature churn across generic/library helpers.

---

## 4. Highest-Leverage Immediate Ordering & Cost/Risk Discipline
- **Do NOT add new surface syntax before validating the spine.** Waves 1–2 (Typed SSA MIR spine + SSA Prover/Validator + working `ensures` across modules/methods/variants) pay compound interest on EVERY other goal (runtime speed, dev speed, compile speed, Polonius borrows, WASM, GPU `@shader`, soundness).
- **Non-negotiable invariants:**
  1. Never compromise memory safety, checked arithmetic, or always-on independent proof validation.
  2. Never break `.iface` separate compilation stability (no body-inferred cross-module borrows/effects).
  3. Never add an SMT solver to `grail check` / `grail build`.
  4. Keep `main` shipping and green at every wave via explicit, falsifiable acceptance gates and rollback triggers.
