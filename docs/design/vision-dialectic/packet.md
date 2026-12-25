# Neutral Evidence Packet — Grail Long-Term Architecture, Differentiation, Proving System & Speed

## Owner's Prompt (Verbatim)
1. "are you sure it's worth giving up rather than trying to rework it so it can be as useful as what we envisioned?"
2. "there is no rush to launch 1.0 man id rather take the time to actually make a language that can really shine"
3. "before carrying on kick off a blind dialectic with opus 5.6 max on what actually delivers utility and differentiation that can really be helpful in our projects were working on and others / future ones even if our current projects dont use those techniques or whatever, and thinking about whether getting this proving system and others fleshed out properly and rearchitected to be done right for maximum utility and composability and what that'd actually bring, and further big improvements left vs blood and others on run time and compile speed etc. lets really be ambitious and brainstorm every angle of how this language can really live up to its name and be as pareto and maximally powerful as possible for many tassks"

## Factual Baseline of Grail Today (`/home/shulgin/grail`, HEAD `5fabe5650`)

### Language & Runtime Snapshot
- **Core model:** Affine/linear ownership, explicit aliasing (`&T`, `&mut T`), zero GC, deterministic `Drop`/`defer`/`errdefer`, explicit typed errors (`E!T`, `(E1 | E2)!T`, `!T`), checked integer overflow and checked narrowing casts in both dev and release builds, unified Maranget pattern matching, structural generics + interfaces + `dyn` + value generics (`@N`), first-class closures with explicit capture lists (`[move x, copy y, &z, &mut w]`).
- **Concurrency:** Colorless structured concurrency (`task_scope`), lightweight green tasks on a work-stealing scheduler with guarded stacks, `Send`/`Share`/`Owned` checks, scoped mutexes (`m.lock(|v| ...)`), channels, `pool`, `thread`.
- **Effects & Capabilities:** Static transitive negative effects checked across `.iface` boundaries: `$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`, `$no_host`, `$deterministic`, `$linear`. Explicit OS capabilities (`authority::Root` split into `Dir`/`Net`/`Proc`/`Env`/`Clock`/`Rand`/`Stdio`, fakeable in-memory backends `MemFs`, `Clock::fixed`, `Rand::seeded`, `Stdio::captured`, `Env::captured`), `--deny-ambient-host`, default-deny capabilities on fetched packages (`grail.lock`), compiler-proved deterministic test caching (`grail test --reuse`).
- **Current Prover & Contracts:**
  - `requires` (fn params, fn-level, struct/field invariants), `ensures` (return postconditions), `$strict`, `--strict-refinements`, `--verify-facts`, `--report checks`.
  - In-compiler prover (`pv_*` inside `compiler/native.grl`) + always-on independent token-level check-removal validator (`compiler/validate.grl`, 7,885 LOC) with B1.1 Farkas multiplier checking.
  - Phase 7 results: 12/12 modelled DAW kernels pass `$no_panic` (1.52×–1.54× faster release); two blind unseen 5-function draws across Mothership & Abundance scored **1/5** (Round 1) and **1/5** (Round 2) — full details in `/home/shulgin/grail/docs/design/phase7-unseen-draw.md`.
  - Recent audit caught 4 soundness bugs (3 in prover/validator/contracts: stale `if`-join facts, typed-rebinding shadowing, fixed-size arrays skipping validator, unsafe `--contracts=assume`; 1 in unguarded 16 KiB task stacks), all fixed on `main`.
  - Raw residual check count collected on Borg app code (`grail build --report checks`, deduplicated across 5 binaries): 11,222 checks (`index`: 5,978, `overflow`: 3,687, `other`: 1,489, `divide`: 42, `refinement`: 24, `assertion`: 1, `conversion`: 1).
- **Current Deliberate Limits:** See `/home/shulgin/grail/docs/deliberate-limits.md` (no allocator params on standard collections, no proc macros, no GATs/lending iterators, no `RefCell`/`Cell`, no in-compiler SMT, no lock guards, no colored `async`, no overloading, no implicit error conversion, no `[0]T`).
- **Current Newcomer Friction (Phase 8 Trial 12):** 4/4 tasks pass; sole remaining repeated limitation across trials 11–12 is `&mut` cursor descent in a loop (e.g., walking down a B-tree with `mut cur := &mut self.root; while ... { cur = &mut cur.kids[i]; }`).

### Compiler Architecture Snapshot (250,625 LOC total under `compiler/`)
- `compiler/native.grl`: 118,064 LOC (single file containing parser, resolver, typechecker, borrow checker, effect checker, prover `pv_*`, `.iface` serialization, and direct x86-64/AArch64/RV64 text-assembly emission).
- `compiler/llvm.grl`: 16,833 LOC (assembly-to-LLVM-IR lifter: lifts emitted native text assembly into LLVM IR text `.ll`, compiled via `clang` + ThinLTO).
- `compiler/runtime.grl`: 16,400 LOC (`[]T` and `string` currently use a 1-word pointer to a heap-allocated header `{data_ptr, len, cap}`, plus green-task scheduler, allocator, I/O).
- `compiler/cli.grl`: 16,004 LOC (module build graph driver, spawns per-module compiler processes, `.iface`-based unit cache, `grail test`, `grail fmt`, `grail doc`, `grail pkg`).
- `compiler/optimize.grl`: 11,986 LOC (assembly peephole/CFG optimizer).
- `compiler/validate.grl`: 7,885 LOC (independent check-removal validator scanning source tokens).
- `compiler/pkg.grl` (7,505), `asm_x86.grl` (6,112), `bindgen.grl` (5,024), `machine.grl` (4,941), `interp.grl` (4,735, checking interpreter), `verify.grl` (2,640, offline sim/Lean), `fmt.grl` (2,624), `ir.grl` (2,299), `ownership.grl` (1,848).
- Secondary typed SSA MIR pipeline (incomplete / not default): `compiler/mir.grl` (2,923), `llvm_mir.grl` (2,290), `mir_bridge.grl` (1,723), `native_mir.grl` (1,632). Note: earlier probe on `iterchain` measured `--backend=mir-llvm` at 14,327 ms / 64,280M insts vs `llvm.grl` 184 ms / 3,672M insts.

### Current Projects Built in Grail (~1.92M LOC)
1. **Mothership** (`/home/shulgin/mothership`, 442 `.grl` files, ~191K LOC): real-time audio DAW (hard real-time SIMD DSP graph, lock-free/no-alloc audio callbacks, UI, plugin host).
2. **Borg** (`/home/shulgin/agent/borg`, 135 `.grl` files, ~219K LOC): multi-agent orchestration daemon, TUI, compositor/display/capture, networking, MCP, tooling, 48-export C ABI.
3. **Abundance** (`/home/shulgin/abundance`, 2,012 `.grl` files, ~1.51M LOC): 3D simulation/game engine (ECS, multi-vector SoA worlds, rendering/shaders, physics, multiplayer, scripting, animation).
4. **Grail itself** (`/home/shulgin/grail`, 829 `.grl` files, ~374K LOC compiler + stdlib + tests).
5. **Future/other domains explicitly in scope:** general systems software, CLI/agent performance tools, distributed systems/databases, compilers, servers, embedded/RT, web/WASM plugins, GPU/compute/ML workloads, etc.

### Current Speed Baselines
- **Runtime vs Blood (`29f23ddee`, after `perf/blood-runtime-speed` merge, pinned P-core, `x86-64-v3`, exact checksums):**
  - Suite A (15 Grail benchmarks ported 1:1 to Blood): geomean **0.875× Blood** / **0.817× C -O3**.
  - Suite B (18 ported Blood `bvr` workloads): geomean **1.083× Blood** (down from 3.76× pre-merge; full pre-merge details in `/home/shulgin/grail/docs/design/blood-speed-dialectic/packet.md` and `joint-decision.md`).
  - `bench/results/bench-rivals.json`: `ffi_call` 0.829 vs C 0.428 / Rust 0.854; `sort` 1.015 vs C++ 0.714; `matmul` 0.188 vs Rust 0.170.
  - `bench/results/sched-rivals.json`: `join from main` 199 ns vs oneTBB 142 ns / Rayon 10,408 ns; `spawn+wait` 824 ns vs oneTBB 176 ns; `fib(32) nested join` 3,864 us vs Rayon 857 us / oneTBB 1,153 us; `frame p99` 896 us vs Rayon 1,856 us / oneTBB 1,570 us; `I/O task worst lateness` 441 us vs Rayon 1,098 us / oneTBB 2,109 us.
- **Compile speed (`bench/results/compile.json`, single-process instructions & 4-job wall time):**
  - `syn4000 check edited` (4 jobs): Grail **56 ms** vs C clang 42 ms, gcc 21 ms, Go 157 ms, Rust 190 ms, Zig 290 ms.
  - `syn4000 build edited` (4 jobs): Grail **165 ms** vs C clang 160 ms, Go 406 ms, Rust 336 ms, Zig 1,664 ms.
  - `syn4000 build cold` (1-process instructions): Grail **76.2B** vs C 16.2B, Zig 17.5B, Go 32.4B, Rust 44.0B, C++ 57.1B.
  - `syn4000 build cold` (4 jobs wall): Grail **2.09 s** vs Go 0.71 s, C 0.82 s, Zig 1.69 s, Rust 2.00 s.
  - Compiler self-check after cycle split (`B0.1`): unchanged check ~0.001–0.04 s; 1-line edit in `native.grl` ~1.07 s check / ~4.2 s dev build; Abundance full cold scratch build ~143 s (611 inputs).
  - Reference Blood (`/tmp/anomalyco-blood`, commit `3c31a60`): README reports ~0.2 s incremental check on 3.6M LOC, native + WASM targets (25–27% smaller gzipped WASM than Rust), `needs`/`provide` service injection, `Tasks.Deterministic`, property shrinking + model checking, batteries-included std/apps.

## Key Read-Only Paths Available for Inspection
- Grail repo: `/home/shulgin/grail` (especially `docs/design-rules.md`, `docs/deliberate-limits.md`, `docs/design/phase7-unseen-draw.md`, `docs/design/check-removal.md`, `docs/design/blood-dialectic/joint-decision.md`, `docs/design/blood-speed-dialectic/joint-decision.md`, `docs/design/final-report.md`, `compiler/`, `lib/`, `bench/results/`).
- Blood reference: `/tmp/anomalyco-blood` (read-only).
- Real apps (read-only): `/home/shulgin/mothership`, `/home/shulgin/agent/borg`, `/home/shulgin/abundance`.

## Constraints
- **Read-only Round 1:** Do NOT edit any files in `/home/shulgin/grail` or any app repo. Do NOT read `/tmp/vision-dialectic/neon-round1.md` or consult other agents.
- Ground claims in inspectable code, measurements, or primary PL/compiler sources; distinguish observations, hypotheses, and verified claims.
- Be ambitious, deep, and brutally honest about tradeoffs, engineering costs, complexity budgets, and failure modes.
