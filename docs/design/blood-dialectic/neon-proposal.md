# Locked Independent Blind Proposal — AnomalyCo Blood (`ff5993d`) vs. Grail (`b8fbe2559`)
Author: Neon (parent session, locked BEFORE dispatching Opus 5.6 `max` peer)
Status: Locked prior to seeing any peer output.

## Prior Context & Bias Disclosure
- I implemented Grail M1–M9 and Design Completion Phases 0–4 on `/home/shulgin/grail` (currently at `b8fbe2559`), and I have read Grail's active work order (`docs/design/design-completion.md`).
- **Active bias check:** Authorship creates strong "not-invented-here" / sunk-cost pressure to dismiss Blood's innovations as "out of scope" or "too big", and conversely novelty bias toward shiny features Blood advertises. Every judgment below is tied to primary source files observed directly in `/tmp/anomalyco-blood` (`ff5993d`) and `/home/shulgin/grail` (`b8fbe2559`).

---

## 1. Source-Observed Findings in AnomalyCo Blood (`ff5993d`)

### Observed Strengths (file-cited)
1. **Fail-closed prover with tiny zero-search witness replay (`compiler/prove/README.md`, `compiler/prove/witness.blood`, `compiler/prove/kernel.blood`, `compiler/prove/domain.blood`):**
   - Pure-Blood deterministic abstract interpretation (no SMT in compiler/CI; Z3 strictly offline as differential oracle), fail-closed `VerifiedUnit` token, no `assume`/`--no-prove` bypass.
   - `witness.blood` has a **97-LOC trusted replay core** (`replay_diff_witness_scoped`, zero search/recursion/allocation) that independently checks solver-emitted path/cycle edge-index witnesses with overflow-checked `i64` sums. Contrast with Grail's `compiler/validate.grl` (3,040 LOC, re-parsing source and running its own difference-bound closure).
   - `domain.blood` tracks two-pass container-element integer ranges and `CAP_LIMIT = 1 << 48` length ceilings (`buf<T>` capacity niche), plus `blood profile --static --prove` reports unproved traps.
2. **Default-deny dependency capabilities & FFI supply-chain security (`docs/guide/packages.md`, `docs/guide/ffi.md`, `.github/SECURITY.md:27-29`):**
   - External dependencies receive **zero host capabilities and zero FFI by default**; direct deps require `Dep { caps: [...], allow_ffi: true }`, transitive deps require root `Grant { via: ["http", "tls"], caps: [.Fs] }`.
   - External packages **cannot use `std.Unsafe` even when `allow_ffi: true`** (`.github/SECURITY.md:27`). Contrast with Grail's `compiler/pkg.grl`, which only has self-package opt-in `unsafe = "forbid"` / `ambient_host = "forbid"` (`pkg.grl:1950-1955`), not per-dependency default-deny grants.
3. **In-memory deterministic test layers & model-based verification library (`docs/guide/testing.md`, `skills/blood/examples/memfs.blood`, `pkg/verify/model.blood`, `docs/guide/concurrency.md`):**
   - First-class pure-memory test fakes with fresh per-block state (`std.sys.MemFs`, `Clock.Test`, `Env.Test`, `Stdio.Capture`, `Process.Test`, `Tasks.Deterministic` + `SimClock`).
   - `pkg/verify` puts property testing (shrinking locked to typed `FailureId`), BFS state-space exploration (`Model<S, A>`), liveness, conformance, linearizability, and mutation testing (`verify.breaks`) in a **library** rather than core grammar.
   - `blood test --seed / --fuzz / --replay bt1_... / --trace` runs a deterministic VM post-mortem dump (last 256 events + local values on trap).
4. **Structured concurrency combinators (`docs/guide/concurrency.md:6-10`):**
   - `scope(max_concurrency = N)`, `all { ... }`, `race { ... }`, `race_ok { ... }`, `with_timeout(d) { ... }`, cooperative cancellation tokens waking `sleep`/channels/`wait_any`.
5. **Typed `@deriver` meta-programming + `@derive(std.SoA)` / `@derive(std.BitFlags)` (`std/bit/bitflags.blood`, `docs/lexicon.md:81-88`, `pkg/sql/derive/table.blood`):**
   - Pure-Blood compile-time derivers (`Schema -> DerivePlan`, `@budget`, `quote { ... }`, `DerivePlan.Refuse { field, reason }` with field-exact diagnostics) generate companion types like `Particle.SoA` / `.View` / `.Ref` / `.Iter`, `std.Flags<E>`, `std.Json`, `sql.Table`, `abi.C`. Inspectable via `blood show --expanded`.
6. **Tooling, diagnostics, and transparency (`docs/blood-defaults.md`, `docs/lexicon.md`, `docs/guide/perf.md`, `docs/compiler-workflow.md`):**
   - `docs/blood-defaults.md`: a single, brutally honest 1-page table of every default choice, its cost, and how to override it (e.g. unseeded `Map` vs `SecureMap`, CPU baseline, comptime budgets).
   - `docs/lexicon.md` + `compiler/lint/std_naming.blood`: closed operation vocabulary (`as_`/`to_`/`into_`/`from_`, canonical modifier word-order `read_u32_le_into`, no `_opt`/`_view`/`_cloned` sprawl, no sentinels) enforced by `blood lint`.
   - Built-in `blood profile --alloc --heap-live --asm --static --prove --save/--compare` (exits 2 on regression) + `std.perf.{heap_allocs, heap_bytes, buffer_copies}` + `x.black_box()`.
   - Prebuilt `std-store` shipped beside the compiler + affected-test skipping (`blood test FILE` runs sibling tests + 1-hop callers) + `blood show --sig / --callers / --expanded` + `blood lint --dead`.
   - `blood build --emit cdylib / staticlib --emit-header out.h` + `--emit dylib --state-type app.State` for checked hot-reload state layout.
7. **Temporarily-empty `mut` places (`docs/features/ownership-spec.md` Rule 8):**
   - Moving a field out of a `mut` place and refilling it before any exit without needing `mem::replace` (`mut_place_empty` if any exit leaves it empty).
8. **Refinement type alias checking (`docs/guide/language.md:20`):**
   - `type Percent = u64 where self <= 100` with `Percent.check(n) -> Option<Percent>` (checked constructor returning `Option`).

### Observed Weaknesses / Costs in Blood (where Grail is ALREADY stronger)
1. **Ownership soundness & second-class closures (`.github/SECURITY.md:28`, `docs/features/ownership-spec.md:8-9, 129-136`, `compiler/prove/kernel.blood:34-35`):**
   - No lifetime syntax relies on inter-procedural body summaries ("an edit to a body can make a caller fail"), breaking module-boundary contract stability.
   - Ownership checker has admitted soundness gaps ("early pre-alpha and still accepts some unsafe programs").
   - **Closures are second-class**: capturing closures cannot be stored in locals, struct fields, vecs, or boxes (`RankedBlock` in `kernel.blood:34` exists solely *"because a closure cannot keep the rank table"*). Grail has first-class closures, `Box<Fn<Owned>>`, and sound elision-first lifetimes with `.iface` boundary stability.
2. **No compile-time negative hazard effects (`docs/guide/perf.md:41`, `.github/SECURITY.md:31`):**
   - Blood has **no** compile-time `$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`, `$deterministic`, or `$thread_affine`. Instead it uses runtime `@budget(max_heap_allocs: 0)` trap wrappers (which block inlining and fail only if a test executes that path).
   - `requires` / `ensures` are **runtime checks, not compile-time proofs** (`.github/SECURITY.md:31`). Grail's compile-time `$no_alloc` / `$no_panic` / `$no_suspend` / `$strict` proofs are strictly stronger for game engines (`abundance`), DSP (`mothership`), and real-time systems.
3. **Split error & view ergonomics (`docs/guide/traps.md:23-39`, `docs/lexicon.md:339-348`):**
   - Split error worlds (`fails { E }` rows + `Result<T, E>` + `Option<T>`), no arithmetic operator overloading (`language.md:40`), no `Vec.iter()`/`Map.iter()` (`traps.md:39`), mutable-by-default `let`, mandatory full dot-paths with no `use` imports, and widespread hidden-clone traps (`Map.get` / `Vec.get` / `str[a..b]` without `: view str`).
4. **Heavy stateful store complexity (`.github/SECURITY.md:30`, `docs/compiler-workflow.md`):**
   - Requires `.blood/` database store, `blood load`, `--frozen`, daemon mode, native-compiled comptime caches (`BLOOD_COMPTIME_DIFF=1`), and security warnings against untrusted `.blood/` folders.

---

## 2. Two Distinct Directions for Grail

### Direction A (Recommended): **Selective High-Leverage Adoption Aligned with Grail's Design-Completion Roadmap**
Keep Grail's core architecture untouched (first-class closures, elision-first lifetimes + `.iface` contracts, `(E1 | E2)!T` value errors, compile-time `$no_*` hazard proofs, `authority::Root`, stateless files + `fncache`, no proc-macro/AST-builder bloat). Adopt/adapt **7 high-ROI, zero-core-churn ideas** from Blood, mapped directly onto Phases 7–8 and immediate post-Phase-9 tooling:
1. **[ADAPT in Phase 7] Zero-search trusted witness replay in `compiler/validate.grl`:** have the Phase 7 prover emit compact path/cycle/linear-combination certificates and shrink `validate.grl`'s trusted core toward a tiny zero-search, zero-alloc replay kernel (inspired by `witness.blood`'s 97-LOC core), keeping fail-closed proof tokens and `MAX_LEN` / `CAP_LIMIT` ceilings.
2. **[ADOPT in Phase 8 / `pkg.grl`] Default-deny per-dependency capabilities & FFI/unsafe manifest gating:** extend `grail.toml` beyond self-package `unsafe = "forbid"` / `ambient_host = "forbid"` to default-deny external dependencies (`allow_ffi`, `allow_unsafe = false` for external deps, explicit per-dep & transitive capability grants).
3. **[ADOPT in Phase 8 / `lib/authority.grl`] First-class in-memory test fakes for `authority::Root`:** add `authority::TestRoot` with fresh in-memory `MemFs`, `TestClock`, `TestEnv`, `CaptureStdio`, `FixedRand` so strict `ambient_host = "forbid"` programs are effortless to test without OS syscalls (the biggest practical win of Blood's `provide { MemFs }` without adding an algebraic service system!).
4. **[ADAPT in Phase 8 (`$test fn`) & post-Phase-8 `lib/verify`] Deterministic test runner (`--seed`, `--replay`, `--trace` VM post-mortem via `interp.grl`) + library-level `verify` (`property` + `FailureId`-locked shrinking + `Model` BFS):** directly replaces the core-grammar `$action`/`$invariant`/`$witness` being removed in Phase 8 with something strictly more useful and zero-grammar.
5. **[ADOPT in Phase 8 docs/audit] Single-page `docs/defaults.md` + `docs/lexicon.md`-style stdlib naming checklist (and `SecureMap` / hash-DoS transparency):** audit Grail's `lib/` for consistent `as_`/`to_`/`into_`/`from_` verbs, canonical modifier order (`read_u32_le_into`), and absence contracts, and publish a brutal 1-page `docs/defaults.md`.
6. **[ADAPT post-Phase-9 tooling] Prebuilt stdlib `.iface`/object sysroot cache + affected-test skipping + `grail profile --alloc --checks --compare` + `grail build --emit-header` / `--state-type`:** huge developer-velocity and C-interop/hot-reload wins built directly on Grail's existing `.iface`, `fncache`, `bindgen`, and `measure.c` infrastructure.
7. **[EVALUATE via small probe] Targeted ergonomics:** (a) temporary-empty `mut` field refill (Blood Rule 8), (b) structured concurrency library combinators (`race`, `race_ok`, `with_timeout`, `max_concurrency`) + deterministic fiber scheduler for `task_scope`, (c) `std.Flags<E>` bitflags wrapper over Grail's typed enums + `@compile_error` in `@for`/`@if`, and (d) whether Abundance actually benefits from a built-in `$derive(SoA)` vs plain structs-of-vecs.

### Direction B (Alternative / Deeper Language Adoption): **Adopt Blood's Core Ergonomic Pillars (`service`/`needs`/`provide`, `@deriver` meta-programming, and/or field-level `mut` summaries)**
Go beyond tooling/library/prover adaptations and adopt Blood's most distinctive *language* features into Grail before 1.0:
- Add static compile-time `service`/`layer`/`provide` DI (`needs { Clock, Fs }`) to replace threading `authority::Root` everywhere;
- Add typed compile-time `@deriver` (`Schema -> DerivePlan` + `quote {}`) to unlock user-defined companion types (`SoA`, `BitFlags`, `Json`, `Sql`, `Cli`);
- Add inter-procedural field-level `mut` summaries (Rule 5) to eliminate disjoint-field borrow-splitting boilerplate.

---

## 3. Rival Explanation (Why Direction B Might Be Right — Or Why Direction A Might Be Too Conservative)
- **Case against my Direction A:** Maybe threading `authority::Root` (and sub-capabilities `Dir`, `Clock`, `Rand`, `Stdio`) through every call stack is so painful in real apps (`borg`, `mothership`, `abundance`) that nobody will actually turn on `ambient_host = "forbid"` — whereas Blood's `needs { Fs, Clock }` + `provide { MemFs }` is statically resolved (zero runtime cost!) AND makes capability discipline actually ergonomic in real codebases (Blood's own 3.6M LOC and 595-file `apps/` dogfood it everywhere!).
- **Case for `@deriver` / `$derive(SoA)`:** Grail's P4.6 custom `$derive(MyIface)` can only generate `impl` methods on an existing type, NEVER new companion types like `Particle::SoA` or `Flags<E>` or `sql::Table` column descriptors — which are huge ergonomics multipliers in a game engine (`abundance`) and application server (`mothership`).
- **Counter-argument keeping Direction A ahead for now:** Adding `service`/`layer`/`provide` or `@deriver` pre-1.0 reopens Grail's core grammar, type system, `.iface` format, and compile-time VM right in the middle of Phases 5–9 (which explicitly forbid new features until the existing design is finished and rock-solid). Worse, Blood's own 3.6M LOC compiler is an existence proof of how heavy `@deriver` + store + native comptime caches become.

---

## 4. Costs, Failure Modes, and Falsifiable Tests
- **Direction A costs:** Low-to-moderate engineering effort; zero new core keywords or grammar risk; directly accelerates Phase 7 (prover soundness/speed) and Phase 8 (surface/library/test cleanup).
- **Direction A failure modes:**
  1. If `authority::TestRoot` still feels too verbose to thread through real apps (`borg` / `mothership`), capability-strict code remains unused in practice.
  2. If Phase 7's linear-arithmetic + row-rule certificates can't be represented cleanly as a small zero-search replay witness (unlike pure difference logic), trying to force everything through a 97-LOC graph checker could stall Phase 7.
  3. If `abundance` has many hand-written SoA tables where `$derive(SoA)` would eliminate real bug-prone boilerplate, deferring companion-type derives leaves real pain on the table.
- **Falsifiable tests to settle Direction A vs B:**
  1. **Authority ergonomics test:** Take 1 real subsystem in `borg` or `mothership` using FS + Clock + Env; count signature churn & testability with `authority::Root` + `TestRoot` vs how Blood writes it with `needs { Fs, Clock }`.
  2. **SoA / companion-type demand test:** Count actual hand-written SoA/columnar tables and bitflag wrappers across `abundance`, `mothership`, and `borg`.
  3. **Witness replay feasibility test (Phase 7):** Prototype a 120-LOC zero-search witness checker for difference + linear-combination + row-rule certificates on the 12 DAW functions from `power2.py`.

## 5. What Would Change My Mind
- Concrete code evidence from `/tmp/anomalyco-blood` showing that Blood's `needs`/`provide` static service resolution compiles cleanly across separate compilation boundaries without hidden body leakage and is dramatically simpler to implement in Grail than I estimate.
- Concrete evidence from `/home/shulgin/grail` or the three apps (`abundance`, `mothership`, `borg`) that Grail's lack of companion-type derives (e.g. `SoA`/`BitFlags`), lack of field-level `mut` summaries (Rule 5), or `authority::Root` threading is a much bigger real-world bottleneck than I judged.
- Evidence that something I recommended adopting (e.g. witness replay in `validate.grl`, or `mut` temporary-empty refill, or manifest transitive `Grant`) actually has hidden soundness/UX downsides in Blood's own compiler or issue history.
