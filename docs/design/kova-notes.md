# Kova architecture and design study

> **Study note.** Bounded review of [Kova](https://kovalang.org/) (`https://github.com/kovalang-org/kova`, shallow clone at `/tmp/kova` on `2026-12-26`), documenting what is worth adopting or taking inspiration from for Grail, and what does not fit Grail. Kova does not become a Grail dependency.
>
> **Sources reviewed (18 files, all pre-compaction reads):** `README.md`, `docs/overview.md`, `docs/ownership.md`, `design/README.md`, `design/build.md`, `design/doc.md`, `design/tooling.md` (lines 1–200), `design/effects.md` (lines 1–120), `design/compiler/README.md`, `design/compiler/later-checks.md`, `design/compiler/facts.md`, `design/compiler/core.md`, `design/compiler/optimiser.md` (lines 1–135), `design/compiler/machine.md` (lines 1–160), `design/compiler/build.md` (lines 1–46), `bench/core-llvm.md`, `bench/results/SWARM-HEADLINE.md` (lines 1–120), plus directory layout of `src/`, `design/`, `bench/`, `lib/`.

---

## 1. What Kova is & headline measurements

Kova is a self-hosted (~421,000 LOC in `.kova`, compiling itself in release mode in ~13s on 1 core, 37× faster than its earlier Zig implementation), memory-safe native systems language with **no GC and no LLVM** in user builds. Its design brief (`design/README.md`) optimizes the entire stack around three premises:

1. **Agents write the code** (length costs nothing; agents carry habits from C/Rust/Zig/Go/TS, so every rejected habit must carry a diagnostic naming the exact fix).
2. **Humans review diffs without a compiler at hand** (what a line mutates, moves, allocates, or can fail on must show on the line).
3. **Many agents build concurrently in separate git worktrees on one machine** (driving compile speed, peak memory, and disk footprint to priority #1 and #2, ahead of peak C `-O3` runtime speed).

Architecture overview (`design/compiler/README.md`):
- Single binary (`kova`) covering formatting, checking, native codegen (x86-64, arm64, `browser-wasm`), built-in ELF/Mach-O/WASM linker, in-memory runner/test harness, package manager (`kova add`), and offline docs (`kova doc`).
- Two-tier native backend sharing one target-independent Core SSA IR (`src/core/`), one target-parameterized selector (`src/mir/select.kova`), and one write-once Machine MIR (`src/mir/mir.kova`): fast allocation for dev, optimising Core passes + full allocation for `--release`.
- Only external compiler component is `libkova_cread.a`, a vendored Aro C front end (written in Zig) for zero-invocation `c.h` header reading; system `$CC` is invoked only when compiling package C sources, C libraries, or `--sanitize`.
- `--internal-llvm` is explicitly **not** a user build mode; it exists strictly as a differential/benchmarking oracle against Clang `-O2`.

### Headline benchmarks (as reported in `/tmp/kova`)

#### Real programs (cold release build CPU & runtime CPU, `README.md`)

| Domain | Kova | Blood | Rust | C | Zig | Go |
|---|---|---|---|---|---|---|
| JSON filtering (38 filters geomean) | `kjq`: **0.308s** build / **0.050s** run (38/38) | `bjq`: 34.4s (112×) / 0.176s (3.51×, 32/38) | `jaq`: 53.0s (172×) / 0.172s (3.43×, 38/38) | `jq`: 12.2s (40×) / 0.365s (7.25×, 37/38) | — | `gojq`: 3.33s (11×) / 0.368s (7.30×, 37/38) |
| Markdown → HTML (25× Pro Git) | `kmark`: **0.104s** / **0.333s** | `bmd`: 10.6s (102×) / 0.427s (1.28×) | `pulldown-cmark`: 5.46s (52×) / 0.717s (2.16×) | `md4c`: 1.96s (19×) / 0.657s (1.97×) | `md4x`: 8.59s (83×) / 0.828s (2.49×) | `goldmark`: 1.19s (11×) / 1.50s (4.49×) |
| Terminal emulation (12× `vtebench`) | `kvt`: **0.076s** / **0.080s** | `blood-vt`: 9.54s (126×) / 0.104s (1.29×) | `alacritty_terminal`: 23.0s (304×) / 0.284s (3.53×) | `foot`: 2.68s (35×) / 0.240s (2.98×) | `libghostty-vt`: 53.5s (709×) / 0.134s (1.66×) | `cvt`: 3.35s (44×) / 0.991s (12×) |

#### 9-workload runtime geomean (`sort`, `map`, `lru`, `trees`, `sieve`, `raytrace`, `nbody`, `spectralnorm`, `mandelbrot`, checks ON)
- CPU time relative to Kova: Kova `1.00×`, Zig `0.98×`, Rust `1.00×`, C `1.06×`, C++ `1.13×`, Go `1.51×`.
- Peak memory relative to Kova: Zig `0.73×`, Kova `1.00×`, C `1.59×`, Rust `1.59×`, C++ `1.68×`, Go `1.93×`.

#### 16 concurrent agent worktrees on a 50k-LOC / 501-test repo (`bench/results/SWARM-HEADLINE.md`)
Each of 16 concurrent tasks on a 12-thread Ryzen 5 8600G adds a `git worktree`, runs tests, performs 20 edits (12 leaf-body, 4 core-body, 4 core-signature) running tests after each edit, and finishes with 1 release build:

| Metric (K=16, 3-round median) | Kova | Blood | Rust | Zig | C++ | Go |
|---|---|---|---|---|---|---|
| Dev loop wall time | **7.79 s** (1×) | 43.0 s (5.5×) | 68.6 s (8.8×) | 101 s (13×) | 252 s (32×) | 411 s (53×) |
| Dev loop total CPU | **85.5 s** (1×) | 483 s (5.6×) | 778 s (9.1×) | 1,130 s (13×) | 2,860 s (33×) | 4,640 s (54×) |
| Peak process memory | **974 MiB** (1×) | 4,520 MiB (4.6×) | 4,770 MiB (4.9×) | 2,430 MiB (2.5×, OOM on release) | 12,200 MiB (13×) | 5,100 MiB (5.2×) |
| First test run in new worktree (wall / tests run) | **0.0952 s** (0/501) | 8.19 s (501/501) | 12.3 s (501/501) | 7.93 s (501/501) | 38.3 s (501/501) | 38.1 s (501/501) |
| Leaf-body edit → test (wall / tests run) | **0.326 s** (11/501) | 1.52 s (11/501) | 2.75 s (501/501) | 4.62 s (501/501) | 9.07 s (501/501) | 12.1 s (11/501) |
| Core-signature edit → test (wall / tests run) | **0.369 s** (101/501) | 1.70 s (101/501) | 2.97 s (501/501) | 4.59 s (501/501) | 16.5 s (501/501) | 28.4 s (101/501) |
| Final release build (wall / CPU) | **1.39 s** / 1.05 s | 48.9 s / 35.6 s | 140 s / 102 s | OOM (3/3) | 99.9 s / 72.3 s | 0.440 s / 0.319 s |
| Total disk after dev loop (uncompressed / btrfs) | **35.3 MiB** / 4.05 MiB | 1,930 MiB / — | 2,140 MiB / 980 MiB | 10,200 MiB / 14.6 GiB | 962 MiB / 188 MiB | 6,490 MiB / 891 MiB |
| Total disk after release (uncompressed / btrfs) | **65.8 MiB** / 9.30 MiB | 3,760 MiB / 1,170 MiB | 2,220 MiB / 1,000 MiB | — | 1,100 MiB / 207 MiB | 6,570 MiB / 971 MiB |

*Methodological caveats Kova itself documents:* single-crate Rust layout (no workspace split, though also zero external crate deps which favors Rust); pure tests (no `Io`), allowing Kova's cross-worktree test replay; Go `-trimpath` was tested separately; release builds use each language's default release tier (not matched optimization levels).

---

## 2. Compiler IR, Verified Check Removal & Native Backend

This is the section with the highest direct payoff for **Grail Wave 1 (Shadow MIR Prover + Independent Checker)** and **Wave 4 (Direct-MIR Fast Dev Backend)**.

### 2.1 Checked facts boundary (`design/compiler/facts.md`)
- **Single authority, sealed columnar facts:** The AST checker is the sole authority for typing, narrowing, borrow/move/view safety, and cleanup order. During the body walk, it writes packed immutable columnar rows (`FactRows`, keyed by `(BodyKey, OccId)` — never source spans or AST pointers) that lowering consumes via a narrow `TypedValue = { type, repr, place? }` API. Lowering **cannot** inspect producer expression kinds or re-infer moves/borrows from syntax; missing facts on accepted bodies are internal compiler errors.
- **Explicit value-type constructors vs representation:** `unit`, `data(T, copy | own)`, `view(T, read | write)`, `place(V, read | write)`, `optional(V)`, `result(ok, err)`, `callback(F)`, `item_run(T)`, `group_handle`. One total query `layout(value_type)` maps each to a symbolic shape without consulting flow state or target ABI.
- **Ordered cleanup plan + independent ownership inventory:** Cleanup points are keyed by `(OccId, role, ordinal)` with explicit guards (unconditional, live-flag, part-flag, active sum arm) and explicit empty unwind on fatal panic.
  - Plain `kova check` skips writing facts because emitting them adds **18% instructions** to a clean check of the compiler.
  - Opt-in `KOVA_INTERNAL_FACTS_CENSUS` and `tools/test.py full --only facts` independently inventory every ownership acquisition, transfer, and exit across the corpus and verify that every root/part is discharged once on the exact right edge (catching wrong-edge and swapped-action bugs even when total drop counts match).
  - Under `--internal-verify-lowered`, `core/action_audit.kova` audits that lowering actually emitted every non-vacuous action onto live blocks (not merely echoing the input plan).
- **Release stack-frame packing from checker extents:** Compiler homes `>= 32 B` with `expression`/call extent get `Lifetime` begin/end markers in release (unsanitized) builds. Frame layout checks once that every direct slot access and visible derived address is live on all incoming paths before sharing disjoint byte envelopes across homes/spills.

### 2.2 Core SSA (`design/compiler/core.md`)
- **Flat typed lanes, no `Word` lane:** `Lane = Bool | Int{ bits, signed } | Ptr | F32 | F64 | Vec` (128-bit `Vec`, 256-bit = two `Vec`s; no unit/aggregate/sum SSA values). Target pointer/word width is carried on `Graph.width`, and words are concrete `Int{ bits: 32|64 }` — never an unsized `Word` lane — so mixing `u64` and `usize` fails verification immediately on 32-bit `wasm` (`src/opt/word_widths.test.kova`).
- **Block arguments instead of PHI nodes:**
  - `Basic { insts, params, term }` and **`Jump { to, args }` is the ONLY terminator carrying arguments**.
  - Consequence: **zero critical edges ever carry arguments** (a block with parameters has only `Jump` predecessors; `Branch`/`Switch`/`Check` targets have no parameters). Backedges perform a single parallel bind of all arguments.
  - `MAX_PARAMS = 8` (lowering budget that degrades cleanly by leaving remaining values in cells rather than refusing).
  - Fast allocation handles block parameters trivially (stable spill slots + parallel-move `argument` edits loading all args to regs before storing to param slots).
- **Checks as CFG terminators with typed `Predicate` + witness-replayed check deletion:**
  - `Term::Check { pred: CheckId, success, failure, fatal: bool }` with exact typed predicates: `Fits` (incl. signed `MIN / -1`), `Nonzero`, `Conversion`, `UnsignedLimit` (shift), `Index`, `Slice`, `ByteOrder`.
  - Every checked op (`Add`, `Div`, `Load` via slice receipt, `NumericConvert`) names its dominating `Check` block (`overflow_at`, `checked_at`). There is **no unchecked proof bit** (except whole-graph `Graph.checked = false` under `checks = false`, which no pass may ever set).
  - When an optimizer pass deletes a fatal `Check`, it attaches a **witness of premises** (never an asserted answer or destination). **In every build** (not only debug/verify), the core verifier replays that witness against the frozen input graph before accepting the deletion.
  - **Local fact rules in the witness verifier:**
    1. **Taken edge:** entered block has exactly one incoming edge and dominates the check/use (unsigned `<` / `<=` normalized; dominance of a branch block alone is never enough).
    2. **Mathematical interval arithmetic:** literal bits, type bounds, widening/checked conversions, `x < n` capping `x <= n - 1`, exact add/sub/mul/pos-div intervals, bitmask/shift/mod bounds (`x & 63`, `x >> 58`, `x % 64`, `|`/`^` non-negatives), `Select` union, `bool ∈ [0,1]`, constant-offset base comparisons (`b + k < b + c`, `(q+k) - (q+j) == k - j`), and checked unsigned square (`p*p` bounding `p <= isqrt(max)` and `p <= p*p`).
    3. **Same descriptor word + `Apart(items, header)` receipt from ownership:** Two loads of a slice/list `count` or `items` word through the same base pointer along a single-predecessor chain are proven equal even across element stores when the intervening stores go through an address certified by a descriptor receipt of that same list/slice. Because ownership guarantees a list's buffer cannot contain its own header (that would be self-ownership) and a slice is never a field/item, **`Apart(items, header)` holds with zero alias table**, and the observation is built only for descriptors actually loaded twice.
- **Frame-view escape verifier (`core/frame_views.kova`):**
  - Runs on **every build** before inlining on every translated body returning/yielding a view `in` a formal. Walks backwards (linear time, capped by a fixed multiple of body rows) through address arithmetic, block params, selects, calls returning views, and slot stores/copies; any path reaching a local frame slot's address is an internal compiler error.

### 2.3 Core Optimiser (`design/compiler/optimiser.md`, `bench/core-llvm.md`)
- **Immutable, rebuild-with-value-map passes:**
  - Zero in-place IR mutation, zero persistent def-use chains, zero transaction/version-tag machinery.
  - Each pass reads a frozen graph plus one shared `Index` (defs, use counts, preds, RPO, iterative immediate dominators + O(1) DFS intervals, natural loops, closed slots) reused across consecutive no-op passes.
  - When a pass edits, it writes into a preallocated "next" graph buffer (columns retain up to 128 KiB capacity and swap on edit) via one exhaustive operand/block/witness remapper (`core/rebuild.kova` — adding a new IR tag fails to compile until mapped).
- **Evidence from Core-to-LLVM oracle (`bench/core-llvm.md`) & LLVM pass ablation (`optimiser.md`):**
  - Comparing Core SSA sent through Clang `-O2` against matched C cleanly isolated gaps:
    - **`sort` comparator boundary:** replacing 13 indirect callback calls with direct calls to the known comparator removed **95–97% of excess user cycles** (`1.659× → 1.021×` matched C; 11.044G → 6.971G instructions).
    - **`map` / `set` / `lru`:** 40–48% of cycles spent in out-of-line `get`/`contains` passing tagged results through memory.
    - **`trees`:** 18–21% of cycles in table-driven generic cleanup walk + `kova_resize(null)` realloc entry vs direct `malloc`.
  - LLVM pass ablation on benchmark C lowered from Kova: scalar replacement alone leaves 1.4–8.5× Clang `-O2`; +inlining brings 1.15–2.0×; +folding & CFG cleanup 1.1–1.8×; jump threading is the next biggest lever (`&&`/`||` threading cut LOC CPU by 9.5%); select formation cut `sort` cycles from 215% to near parity on random data; TBAA changed no row by more than ~1%.
- **12-pass release pipeline (fixed order, no fixed-point loops):**
  1. `promote` (SSA promotion + overlapping-access integer-cell promotion + closed private slice-receipt promotion; **off in dev** because `promote + simplify` added +24.5% dev compile instructions at 100k LOC).
  2. `specialise` (binds known callback code lanes to constant native code addresses).
  3. `forward-snapshots` (forwards original bytes through single-use plain-data snapshots to read-only direct calls).
  4. `inline` (callee-first DFS postorder with 32-frame recursion cap; small variants kept unconditionally past the image-wide variant budget; admission priced in **post-splice** terms deducting closed argument/result home traffic and literal-decided branch/switch arms; special browser-WASM guard refusing to inline a loop-containing callee into a single-entry root loop so V8/SpiderMonkey can tier-up on the next call!).
  5. `memory` (single dominator-tree preorder walk forwarding stored/loaded/copied values and constant fills, moving still-needed copies to only the paths that read them, and building copied-out homes directly at the destination — **record placement in general**, e.g. `Object{..., entries: Map.new()}`). On frontend, LLVM's equivalent removed **37% of the gap to Clang `-O2`** without inlining; gating `memory` to bodies with copies cut its compile cost from 10% to **1.25%** of 100k-LOC instructions.
  6. `promote-after-inline` (promotes newly closed call homes).
  7. `simplify-after-promote` (single run — dropping an earlier pre-promote simplify saved 5–7% release compile instructions with zero runtime loss; folds constants, reuses loads along single-pred chains, folds non-null `SlotAddr` cleanup checks, threads `known-joins` & `branch-bools`, places hash-seed loads; **off in dev** for whole bodies because it cost +11% dev compile CPU for ~2% runtime).
  8. `switches` (equality chains → `switch`).
  9. `select` (small scalar diamonds/triangles → eager `Select`).
  10. `combine-loads` (byte-shift-OR → single LE load; literal-length byte-run comparisons → word compares).
  11. `hoist-invariants` (read-only float/vector lanes & splats to loop preheader).
  12. `lookup-table` (constant-return bodies keyed by one input → read-only table).
- **Hard-won micro-architectural lessons documented in `optimiser.md`:**
  - **Store-to-load forwarding stalls (>10 cycles):** Small Kova record copies split padded words at field boundaries and skip padding, AND release widens narrow scalar field stores over trailing padding (zero-extended) so any subsequent word copy hits a single wide store in the store buffer (fixing stalls in UTF-8 decode, `std::regex`, `{u64, u32}` list loops). Conversely, do **not** split full packed words (`{u32, u32}` handles: +10% instructions) and do **not** split sum-arm storage across every arm's fields (Lox +20–30%, JSON +10%).
  - **Do not forward scalar loads across CFG joins** into SSA values: forwarding raytrace sphere fields across a join extended live ranges and spilled the ray inside the loop (+17% instructions). Forward copies/fills across joins instead so readers reload where needed.
  - **Cap copy-into-slot promotion at 4 cells:** eagerly loading >4 fields at a copy point (e.g. a 128-byte `Rules` struct) pinned too many values live and increased spills (+7% instructions).
  - **Plain-load lock-free invariant (`std::regex` DFA tables):** Aligned loads/stores `<= 8 B` through `Ptr` must remain single machine accesses (never split, merged, or hoisted over a call).

### 2.4 Write-Once Machine MIR (`design/compiler/machine.md`)
- **Immutable MIR + out-of-band allocation edit stream:**
  - Selection writes MIR once into contiguous arrays (`Func`); **no pass ever mutates MIR** (no MIR peepholes, no instruction scheduling).
  - Register allocator (`mir/allocate.kova`, fast or full mode — zero target branches!) outputs a per-operand location plus an out-of-band stream of **edits at program points** (`move`, `spill`, `reload`, `rematerialise`, `swap`, like Cranelift's `regalloc2`) merged by the emitter on the fly.
  - Packed 32-bit operands (`21b vreg`, `use/def`, `early/late`, 3b constraint `any | reg | stack | fixed | reuse`, 6b arg), 64-bit register-set bitmasks (`abi/regs.kova`), target data strictly in `RegEnv` + `Rules`.
  - **No flags register class:** compares/checks set and consume flags inside one MIR instruction, except a same-block compare feeding a scalar select / chained compare (and allocation edits never clobber flags: `mov $0` not `xor r, r`, `add` not `adds`).
  - **Symbolic allocation verifier (`mir/check.kova`) + encoder write-mask assertions (`X86Encoder.require_writes`):** checks allocation by propagating symbolic vreg identities through moves, spills, merges, and clobbers; encoder panics if any emitted instruction writes a register outside its declared defs/clobbers.
- **Development-tier zero-pass wins:**
  - `mir/unread.kova`: single pass dropping stores to non-address-taken homes that no load in the body ever reads → **−21% dev code size and −0.3% dev compile instructions** at 100k LOC.
  - `mir/frame_words.kova`: tracks partial field stores in a block's frame cache and assembles subsequent whole-word loads directly from registers, killing dev store-forwarding stalls without running an optimizer.
- **Target encoding & selection measurements:**
  - Canonical-once extended constants + immediate-to-memory stores: **−3.1% frontend instructions**, up to −18% on `sieve`, −0.16% compile instructions.
  - Tree-covering selection + short-jump relaxation + RIP-relative texts/jump tables: **−6.8% frontend instructions, −3–4% cycles, −15% I-cache misses, −10% op-cache misses, −12.6% code size** at +0.8% release compile instructions.
  - arm64 `stp` store pairing helped, while **`ldp` load pairing regressed Lox `trees` by +10%** on Apple M4 due to store-forwarding stalls when the upper word was recently stored.
  - Win64 C-call clobber awareness (`rsi`/`rdi`/`xmm6–15` preserved across C calls): −1.5% code, −6% spills, **−9% loop-weighted spills**.
  - Keeping frame pointers (`rbp`/`x29`) on non-leaf bodies enables zero-allocation panic stack traces and `perf`/`gdb` unwinding without DWARF tables.

---

## 3. Incremental Checking, Cross-Worktree Sharing & Test-Pass Caching

This is the architecture behind Kova's 5.5×–53× lead on the 16-worktree agent swarm benchmark (`design/build.md`, `design/compiler/later-checks.md`, `design/compiler/build.md`, `design/tooling.md`).

### 3.1 Why Kova *deleted* its per-function cache store
From `design/build.md` ("Alternatives considered"):
- Kova originally built a per-body summary and compiled-fragment store. They **removed it** after measuring:
  - Saved nothing on edits to programs `< 10,000` LOC or in `kova test`.
  - Slowed cold builds and most checks.
  - Consumed **120 MiB** for one build of the compiler itself.
  - Only helped edits on huge programs (6.4s vs 8.4s on the compiler) at the cost of keys, serialization, dependency tracking, and stale-result risk.

### 3.2 Compact program index + whole/small worktree delta files (`later-checks.md`)
- For dev packages `>= 64 KiB` (skipped in `--release`, single files, and `--fixes`), Kova keeps **one compact fixed-width binary index + machine-code store** shared across git worktrees via the git common directory (atomic write-temp + rename, no background daemon, up to 16 newest per compiler, checksummed).
- **Exact 4-channel invalidation rule:** a body is checked from other declarations' heads alone and can observe another declaration only via: (1) a written name, (2) a call/value use, (3) a value's type *nature* (one digest of all `TypeFact`s in `tables/natures.kova`: plain/copy, cleanup, thread-safe, etc.), or (4) whole-table lookup (`Sought`, permitted **only** for bodies that emit diagnostics). Compiler-synthesized operations (`==`, hash, clone, cleanup, `serialize`) are handled by `slice/derived.kova` checking every type whose head/fields/methods changed.
- **Whole + small delta code store (`src/code_store/`, `src/reuse/`):**
  - First build writes a *whole* file (index + machine code for every definition).
  - Subsequent worktree edits write a *small* delta file referencing one whole file by digest (never small-on-small): full index, 1 bit per unchanged definition, binary patches for definitions differing only in line numbers or field offsets, and full bytes only for changed code. Promotes to whole if >25% of code differs.
  - Check/build output is guaranteed **byte-for-byte identical** to a clean build (including C side-file assertions and runtime eligibility derived from the finished image).
- **Automated soundness proof for incremental checking:**
  - `KOVA_INTERNAL_RECORD_TYPES` records every checker table query (`cells::Question`) made by every silent body, simulates edits changing each answer, and asserts `slice/stale.kova` marks that body stale (`reuse.py KOVA itself` verifies the 421k-LOC compiler in ~4 minutes).
  - `reuse.py KOVA questions` mutates a copy of the compiler to plant new table queries, `TypeFact`s, and package passes and fails if the compiler/proof fails to catch them.

### 3.3 Single-blob, package-scoped test-pass cache (`compiler/build.md`, `tooling.md`)
- Stored in `$XDG_CACHE_HOME/kova/store-v1/` (256-way sharded by first byte of SHA-256; shared/exclusive shard lock + merge-on-write + atomic rename without `fsync`; 4 MiB/shard budget, 7-day expiry).
- **One sorted set blob per package name** (never per directory path!), storing `(32-byte reachable-code digest, 4-byte last-used timestamp)` sorted by key, capped at 32,768 entries (1.1 MiB max) with LRU eviction.
- Keyed strictly on the digest of all **linked code reachable from each test** (including kept code). Tests reaching `std::Io`, raw pointers (`Made.raw_pointer`), pointer formatting, or run with `--seed=N` are never cached.
- A test run reads the blob once before running, and writes the merged union at most once at the end (and skips writing if all reused entries were touched within the last minute).
- **Measured impact:** 20 edits to a 50k-LOC / 501-test program added **56 KiB** (77 KiB total blob) and **115 `statx` calls/run**, versus **6.1 MiB** of 4 KiB blocks and **1,616–4,703 `statx` calls/run** for one-file-per-pass. A fresh `git worktree` replays 501/501 pure tests in **0.095s** with 0 re-runs.

### 3.4 Test runner, `std` image & build receipts
- **In-memory loaded image + `fork()` per test (`link/load.kova`, `tooling.md`):** Pure Kova tests load code into memory once and `fork()` each test into its own OS process in parallel up to CPU affinity (shared code pages + crash/env/cwd/signal isolation, source-order deterministic output). Tests running `> 60s` print a stderr notice at 60s, 120s, 240s, ... without imposing flaky wall-clock timeouts.
- **Skip `.test.kova` in `build` and `run`:** Saved **14% dev / 8% release** compile instructions on a 10k-LOC library with 2.1k lines of tests, and editing tests never invalidates binary build receipts.
- **Exact dev executable receipt (`design/build.md`):** Hashes published executable under directory lock; an unchanged repeat build replays saved warnings and prints the path without re-checking or relinking.
- **Immutable versioned installs + mmap'd pre-checked closed `std` image + demand-gated `std` reach (`checker/std_reach.kova`):**
  - Releases install into `~/.kova/versions/<ver>/` and swap `~/.local/bin/kova` atomically (running commands never fault on mmap'd files mid-upgrade).
  - Hello maps ~400 KiB of the pre-checked `std` image; `std_reach.kova` keeps `serde::Serialize` impls on `List` and `testing::expect_wire` dormant until user code reaches `std::serde` / `std::json`.
- **Vendored Aro C header reader + cached `c_table` + C side-file layout assertions (`c_build/side.kova`):** Reads `c.h` without spawning Clang, caches transitive include closures, and verifies every C struct layout/constant against the real C compiler via a cached side file when linking C.

---

## 4. Agent-First Docs, Diagnostics, CLI & Dev-Loop Ergonomics

From `design/doc.md`, `design/tooling.md`, and `design/build.md`:

- **Offline `kova doc` with cross-language BM25 search (`design/doc.md`):**
  - Guides (`docs/*.md` with YAML frontmatter `id`, `title`, `section`, `summary`, `aliases`, `section_aliases`) + `std` index are embedded directly in the compiler binary.
  - Bare `kova doc` prints a single-read agent bootstrap sheet (identity, annotated Rosetta Stone snippet, command table, topic index, `std` map).
  - `kova doc --search <words...>` uses lexical BM25 (splitting on `_`, `::`, `.`, `->`, camelCase; boosting titles/lead lines) plus a **curated cross-language synonym table** (`vec → List`, `dict → Map`, `goroutine → spawn`, `exception → T!E`, `trait → interface`, `fs::Metadata → fs::Stat`). Prints top 10 matches + full body of match #1 if `<= 25` lines.
  - Exact lookup (`kova doc <target>`) **exits 1** on miss and prints top-5 ranked suggestions on stderr (never silently falling back to search).
  - `kova doc --src <symbol>` prints source **including compiler-synthesized bodies** (`Order.serialize`).
  - `kova doc --json` exports topics, APIs, resolved links, and lexer `syntax` (reserved words/tokens) so websites, `/llms.txt`, and editor grammars stay synchronized with releases.
  - **Broken-package tolerance:** `kova doc` still answers from `docs/`, `std`, and whichever package/dep files parse cleanly, noting skipped files on stderr.
  - **Compiler-checked doc fences:** every `kova` block passes `kova check --release` + runs, and every `kova error[<code>]` block must fail with that exact diagnostic code.
- **CI-verified machine-applicable fixes (`--apply=code,...`):**
  - Every code-rewriting diagnostic fix is actually applied and re-checked in CI so broken suggestions cannot ship.
  - Generated local names avoid shadowing any name anywhere in the function (`b_ptr2`).
  - `--apply=code,...` iterates up to 50 passes, prints `passes N, applied M, left K, J other errors`, and exits 1 if any error remains.
  - Habits from other languages (`println`, `let mut`, `while`, `0..n`, `kova new`, `kova fmt`, `--filter`/`-k`, `-o`) produce errors naming Kova's exact equivalent.
- **Dev ergonomics vs strict `--release` gate:**
  - `debug_print(expr)`: zero-import, zero-`io` built-in statement printing `file:line: <expr> = <literal-value>` to real stderr (bypassing simulated `Io`). **Unconditionally rejected in `--release`** (never silently stripped, so release never behaves differently from tested code).
  - In dev builds, unused warnings and **errors inside unreached function bodies** downgrade to warnings so tests still run mid-refactor; `--release` turns every warning and unreached error into a hard error.
  - `kova build` writes into `kova-out/<mode>/` (`dev`, `release`, `dev-sanitize`, etc.) with an auto-generated `.gitignore` containing `*`, publishes output sets atomically under a directory lock, and prints **only the relative output paths on stdout** (`bin=$(kova build --release)`).
  - `browser-wasm` zero-config `kova run` serves on `127.0.0.1:<path-hashed port 20000–29999>` and rebuilds on page reload; `kova test --target=browser-wasm` runs headless in the first installed real browser (Chrome/Chromium/Edge/Firefox/macOS WebKit).
- **Sanitizers, checking heap & panic traces (`design/build.md`, `compiler/build.md`):**
  - `--sanitize` (ASan+LSan+UBSan) and `--sanitize=thread` (TSan) instrument native Kova pointer loads/stores against ASan shadow memory / TSan hooks (with 32Ki call-depth cap under TSan).
  - Separate checking heap tracks live allocations, catches invalid frees, and samples guarded blocks; development PC table records raw-pointer access offsets so UAF reports the exact Kova line.
  - Hidden `std` frames attribute panics to the caller's line by default; `--internals=std::tls` reveals `std` frames on demand.

---

## 5. Runtime, Concurrency, Ownership & Standard-Library Gems

From `docs/ownership.md`, `design/effects.md`, and `design/compiler/build.md`:

- **Atomic & safe file I/O (`design/effects.md`):**
  - `fs::Draft`: must-finish (linear-checked) atomic replacement (`write` → `fsync` → `rename` → `sync_dir`, or `.discard()`); `fs::Draft.open_private(path, io)` creates `0o600` from byte 0 and replaces symlinks rather than following them.
  - `fs::sync_dir(path, io)` directly by path (no dummy open-dir handle).
  - Directional file types: `FileReader`, `FileWriter` (taking intent enum `fs::IfExists::{Truncate, Append, Fail}` — no ambiguous `Create`), and `RandomAccessFile` (offset-only `read_exact_at`/`write_at`, no `seek`, so tasks share it read-only without a mutex).
  - `from->read(mut buf, io) -> ?[]u8!IoError in buf`: returns the filled prefix slice (`#must_use`) rather than a byte count, preventing stale-tail misuse and letting borrow rules block reusing `buf` while the slice is live.
  - `read_all(limit, io)` requires an explicit byte limit (`TooLarge` if exceeded, never returning a truncated prefix).
- **`std::HandleMap<T>` (`compiler/build.md`, `docs/ownership.md`):**
  - Single allocation of `(Handle<T>, T)` slots (measured **1.32×** plain `List` vs **3.1×** for split arrays on `binary-trees`), with a `used` watermark cursor so `clear()` touches only live slots (0.29s vs 313s on naive full walk).
  - **Per-map even XOR salt** (`next_id * 2654435769 << 1`) XORed onto stored & returned generations: catches cross-map handle mix-ups almost always with **0 extra bytes** on the 8-byte `(u32 index, u32 gen)` handle, while preserving odd/even liveness parity. Slots reaching `u32::MAX` retire permanently instead of wrapping.
- **SwissTable `Map` / `Set` & hashing (`compiler/build.md`):**
  - Insertion-ordered `List<MapEntry<K, V>>` + 8-slot control-word SwissTable (40–42% faster and 23% lower peak RSS vs linear probing); removal bitmap allocated lazily only on first delete.
  - Wyhash-style 16-byte-step `hash_bytes` with 4 seed-derived keys (~14 cycles for 43B keys vs FNV-1a).
  - Process hash seed stored in a runtime word read as a **pure hoistable load** (no clobbering function call: −2.1% `bench/map` instructions).
  - **Per-test deterministic hash seed** derived from test name (so `Map` tests are deterministic and cacheable) + copy-pasteable `replay: ... --seed=N` line on failure.
- **`List<T>` 4-word layout (`items, count, capacity, gap`) & `String.append` inline fast path:**
  - `gap` enables O(1) front consumption without shifting live elements.
  - Inline capacity check in `String.append`/`push` (with `kova_os_string_append` taking `(ptr, len)` lanes rather than descriptor address so string literals/views stay in registers) cut `bench/json` instructions by **15%**.
- **`std::stack::is_low()` (`kova_stack_asked`):**
  - Single unsigned range check against a per-thread cached `(stack_end + 256 KiB, headroom)` — zero writes on fiber switch, also used to keep CPU work-stealing joiners above 7 MiB remaining stack.
- **Deterministic simulation (`testing::World`) & randomness split (`design/effects.md`, `compiler/build.md`):**
  - `std::random` splits OS-backed `random::fill/below/token(io)` from explicit `PredictableGenerator.new(seed)` (never shared across tasks; parent derives per-child seeds on `spawn`).
  - Simulated concurrency runs POSIX threads taking deterministic SplitMix64 turns via single-word lock-free baton passing (`kova_baton_give`, waking one thread per switch).
  - Idle OS thread pool (up to 64 threads) eliminates LeakSanitizer teardown races (`Unable to get registers from thread`: dropped from 52/4520 failures to 0).
- **Small ergonomic language features:** `#also_mut` generating a paired mutable method from a read-only view method (`m.get(k)` / `m->get(k)`), `hold <guard> { ... }` scoped drop blocks (with `spawn-in-hold` preventing tasks from escaping the guard), and read-only borrowing of struct/array literal parts without moving or cloning.

---

## 6. Concrete Assessment for Grail

### Tier 1 — Highest-leverage ideas to consider adopting

1. **Wave 1 MIR Prover (`mir_prove.grl` / `mir_check.grl`):**
   - Adopt Kova's **`Apart(items, header)` ownership receipt** for slice/Vec descriptors: lets the MIR prover preserve `len` across element stores inside loops without building a full alias analysis.
   - Adopt **witness-replayed check elimination** (prover emits premises; independent checker replays against the frozen input MIR) + **`core/frame_views`-style linear escape sanity check** on lowered MIR.
   - Keep using Grail's existing LLVM backend as a **MIR-to-LLVM differential oracle** (`bench/core-llvm.md` style) to isolate where our native backend vs MIR lowering leaves cycles on the table.
2. **Wave 4 Fast Dev Native Backend:**
   - Adopt **write-once Machine MIR with an out-of-band regalloc edit stream** (single selector, no target branches in allocator/frame layout, symbolic allocation verifier + encoder write-mask assertions) and **immutable rebuild-with-value-map passes** (no in-place mutation or def-use chains).
   - Adopt **block arguments on `Jump` only** (zero critical edges carrying arguments).
   - Adopt the measured dev micro-wins (`unread.kova` dead-home-store trim: −21% dev code; `frame_words.kova` word assembly) and release **padding-widened scalar field stores** to avoid >10-cycle store-forwarding stalls.
3. **Multi-Agent Builds & `grail test --reuse`:**
   - Upgrade `grail test --reuse` to Kova's **single-blob, package-scoped, reachable-code-digest cache** shared across git worktrees (one sorted blob per package instead of one file per test, avoiding `statx` amplification and giving instant 0-test replay in fresh agent worktrees).
   - Add **per-test deterministic hash seed** + copy-pasteable `replay:` command on failure + **60s/120s hung-test stderr notice**.
   - Heed Kova's negative result on per-function cache stores (120 MiB overhead, slower cold builds); if Grail expands incremental compilation beyond unit caching, prefer a compact shared index + worktree delta with **`KOVA_INTERNAL_RECORD_TYPES`-style automated invalidation soundness testing**.
   - Skip compiling/reading test files in `grail build` / `grail run` when not testing.
4. **Gate 5 / Agent UX (`grail doc` & machine-applicable fixes):**
   - Add an offline **`grail doc --search`** with BM25 + a **cross-language synonym table** (Rust/Go/Zig/C++ terms → Grail concepts), `--src`, `--json`, broken-package tolerance, and compiler-verified `error[E...]` doc blocks.
   - Verify every machine-applicable fix (`checks.json` / `grail fix` / `--apply`) by applying and re-checking it in CI, with hygienic non-shadowing generated local names.

### Tier 2 — Small, high-craft stdlib & tooling gems
- **`fs::Draft` + `open_private` + `sync_dir`**: ideal showcase for Grail's `$linear` types.
- **Slice-returning `read` (`?[]u8`)** and mandatory-cap `read_all(limit)` options.
- **Per-map salted `HandleMap` generations** (0 extra bytes per handle) and **`std::stack::is_low()`** single-compare stack guard.
- **`debug_print(expr)`** unconditionally rejected in `--release` (never silently compiled out).
- **`build` stdout printing only relative output paths** + mode-separated output dirs with auto-`.gitignore`.
- **Optional `#also_mut`** if method duplication between `&self` and `&mut self` accessors becomes noisy in stdlib/apps.

### Tier 3 — What *not* to copy (where Grail is stronger or intentionally different)
- **Dropping LLVM for release builds:** Kova explicitly accepts 1.5–2.0× C `-O2` and no auto-vectorization on checked loops (`design/build.md`). Grail's real workloads (Abundance 3D engine, Mothership real-time audio DAW, `ggrep`/`gjson`, `wasm32+simd128`) need LLVM `-O3`, ThinLTO, and SIMD auto-vectorization. Keep Grail's dual architecture: fast direct-MIR native backend for dev (Wave 4) + LLVM MIR backend (`llvm_mir`, Wave 3) for release and `wasm32`.
- **Banning lifetimes / views in structs and `var`s:** Kova's `in param` views cannot be stored in structs or mutable locals without falling back to `HandleMap`/cloning (`docs/ownership.md`). Grail's `&a T` region/borrow system is strictly more expressive and required by Borg, Mothership, and Abundance.
- **Replacing Grail's transitive root effects and SSA prover:** Kova's `Io`/`Cpu` parameters do not enforce `$no_alloc`, `$no_block`, `$no_panic`, or `$deterministic` (critical for audio callbacks, event loops, and deterministic simulation), and Kova relies on local peephole check removal plus a `checks = false` UB escape hatch rather than `requires`/`ensures` + an SMT-free SSA prover. These remain Grail's core differentiators.
- **Surface syntax & auto-rewriting `check`:** Mandatory local type annotations, `own`/`->`/`try`, and `check` silently rewriting source files conflict with Grail's settled Phase 1–8 surface.
- **Dropping comptime:** Grail's bounded `@if`/`@for`/CTFE is already landed and proven clean.
