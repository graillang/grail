# Grail 1.0 Surface Inventory & Zero-App-Use Audit (Phase 8 Prep)

**Prepared at:** Phase 3 (`a64e1b2d3`) against all three real Grail applications (`mothership` DAW, `agent/borg`, `abundance` 3D engine — ~1.33M LOC) plus `lib/` and `compiler/`.
**Maps to:** `docs/design/design-completion.md` Phase 8 (L261, L262, L264, L270, L271) and Gate 2 (L282).
**Surface budget (`tests/design-completion/surface-budget.json`):** `53 / 57` active after Phase 2 (`-4` removed: `byval`, `cfn`, `keep`, `with`; plus extra surface removals `$pure`, `$bounded`, `core::using*`), leaving 4 slots for the approved S17–S20 additions (with `$deterministic` and simulation attributes recommended for removal below to bring the finished surface well under 57).

---

## 1. Complete Core Grammar Inventory

### 1.1 Hard Keywords (`is_keyword` — 16 total)
| Keyword | Role | App / Core Status | 1.0 Verdict |
|---|---|---|---|
| `if`, `else` | Conditional branching & `if Pat := expr` | Ubiquitous | **Keep (core)** |
| `for`, `in` | Iteration (`for x in iter`) | Ubiquitous | **Keep (core)** |
| `while`, `loop` | Condition & infinite loops (`while Pat := expr`) | Ubiquitous | **Keep (core)** |
| `match` | Exhaustive pattern dispatch | Ubiquitous | **Keep (core)** |
| `break`, `continue`, `return` | Control flow (unbraced arm bodies in Phase 3) | Ubiquitous | **Keep (core)** |
| `mut` | Mutable local bindings and `&mut` borrows | Ubiquitous | **Keep (core)** |
| `true`, `false` | Boolean literals | Ubiquitous | **Keep (core)** |
| `defer`, `errdefer` | Scope exit & error-path cleanup | Active in apps & `lib` | **Keep (core)** |
| `unsafe` | Call-site opt-in for raw pointers / unverified FFI | Active in apps & `lib` | **Keep (core)** |

*(Contextual declaration/clause keywords parsed outside `is_keyword`: `module`, `use`, `pub`, `fn`, `struct`, `enum`, `interface`, `impl`, `type`, `const`, `static`, `extern`, `as`, `requires`, `ensures`, `move`, `copy`, `dyn`, `some` [Phase 4 S17].)*

### 1.2 Sigils & Operators
| Sigil / Form | Role | 1.0 Verdict |
|---|---|---|
| `:=`, `=` | New binding / assignment | **Keep (core)** |
| `?`, `??` | Error propagation / `Option` (`T?`) and fallback coalesce | **Keep (core)** |
| `!` | Logical not; error-union type `E!T` / `!T` | **Keep (core)** |
| `&`, `&mut`, `.*` | Shared/mutable references and postfix dereference | **Keep (core)** |
| `*`, `*mut` | Raw pointers (inside `unsafe`) | **Keep (core)** |
| `[]T`, `[N]T`, `[K: V]`, `&[T]` | Vector, fixed array, map, slice | **Keep (core)** |
| `\|args\| body`, `[captures] \|args\|` | Closures and explicit capture lists | **Keep (core)** |
| `$attr` | All attributes, derives, and effect annotations | **Keep (core — unified in Phase 2)** |
| `@form` | Compile-time evaluation (`@if`, `@for`, `@assert`, `@embed`, `@N` const generics) | **Keep (core — unified in Phase 2)** |
| `..`, `..=` | Half-open & inclusive ranges, struct update/rest, slice pattern rest (Phase 3 S16) | **Keep (core)** |
| `f"..."`, `b"..."`, `r"..."` | F-string interpolation, byte-slice literal, raw string | **Keep (core)** |
| `^` | Bitwise XOR only (removed from boxing in Phase 2 S1 -> `Box<T>`) | **Keep (bitwise XOR only)** |

### 1.3 Attributes (`$...`) and Effects
| Attribute | Apps (1.33M LOC) | `lib/` | Role | 1.0 Verdict |
|---|---:|---:|---|---|
| `$no_alloc` | 2,416 | 113 | Forbids heap allocation across call chain | **Keep (core effect)** |
| `$no_block` | 491 | 115 | Forbids OS blocking calls | **Keep (core effect)** |
| `$no_panic` | 40 | 32+ | Forbids runtime traps/aborts (verified by prover) | **Keep (core effect)** |
| `$no_suspend` | 0 | 2 | Forbids task suspension (lock critical sections, audio) | **Keep (core effect, 1.0 commitment)** |
| `$no_host` | 0 | 0 (tests) | Forbids ambient host/OS calls (capability discipline) | **Keep (core effect, 1.0 commitment)** |
| `$blocking` | active | active | Marks blocking `extern "C"` FFI calls | **Keep (core effect)** |
| `$deterministic` | **0** | **0** (1 comment) | Determinism effect marker | **DROP in Phase 8 (L270)** — see §2 |
| `$strict` | 0 | 0 (tests) | Requires callers to prove `requires` statically | **Gated on Phase 7 prover pass mark (L256)** |
| `$copy` | 3,649 | 71 | Opt-in bitwise copy semantics | **Keep (core)** |
| `$c` | 641 | 6 | C ABI struct layout | **Keep (core FFI)** |
| `$derive(...)` | 503 | 26 | Derived `Eq`, `Ord`, `Hash`, `Clone`, `Debug`, `Default`, `Error` | **Keep (core)** |
| `$linear` | 0 | 79 | Must-consume resource types (unlocked in spawns in Phase 6) | **Keep (core ownership)** |
| `$non_exhaustive` | 0 | 11 | Forward-compatible public enums | **Keep (1.0 commitment)** |
| `$deprecated` | 0 | 4 | Library API deprecation warning | **Keep (1.0 commitment)** |
| `$align(N)` | 1 | 0 | Explicit struct alignment for SIMD/FFI | **Keep (core FFI/SIMD)** |
| `$packed` | 0 | 0 (tests) | Packed C-layout struct for wire/hardware structs | **Keep (core FFI)** |
| `$thread_affine` | 0 | 0 (tests) | Non-`Send` thread-bound handles/contexts | **Keep (core concurrency)** |
| `$action`, `$invariant`, `$witness` | **0** | **0** | Simulation / model-checking attributes | **REMOVE from core grammar in Phase 8 (L261)** |
| `$safe` *(Phase 8 S19)* | planned | planned | Safe `extern "C" fn` callable outside `unsafe` | **Add in Phase 8 (+1 budget)** |
| `$test` *(Phase 8 S20)* | planned | planned | Inline test function discovered by `grail test` | **Add in Phase 8 (+1 budget)** |

### 1.4 Builtins (`builtin_id` — 62 unique slots)
- **12 active user-facing builtins:** `println`, `print`, `panic`, `todo`, `unreachable`, `alloc`, `alloc_uninit`, `task_scope`, `fence`, `fence_acquire`, `fence_release`, `spin_hint` (plus 1 removed-spelling diagnostic slot `format` at `compiler/native.grl:61195` pointing callers to `f"..."`).
- **49 internal stdlib/runtime intrinsics (raw/unsafe only):** `raw_atomic_*` (11), `raw_f*` / `raw_i64_from_f64` (7), `raw_syscall*` / `raw_win*` (6), `raw_load*`/`raw_store*`/`raw_byte`/`raw_putbyte`/`raw_call*`/`raw_import`/`raw_map`/`raw_sites`/`raw_state`/`raw_switch`/`raw_target`/`raw_thread_clone`/`raw_tp_*` (20), `parallel_class`/`parallel_map`/`parallel_spawn`/`parallel_with`/`thread_spawn_raw` (5).

---

## 2. Zero-App-Use Feature Audit & Recommendations

### 2.1 `$deterministic` — **Recommend DROP in Phase 8 (L270)**
- **App usage across 1.33M LOC:** `mothership` = **0**, `agent/borg` = **0**, `abundance` = **0**.
- **`lib/` usage:** **0** code uses (only 1 stale doc comment at `lib/pool.grl:48` still mentioning `@deterministic`).
- **Why drop:** Unlike `$no_alloc`/`$no_block`/`$no_suspend`/`$no_panic`/`$no_host`, `$deterministic` duplicates `$no_host` for ambient entropy/clocks while adding 26 lines of compiler plumbing and a sixth effect bit that no application or library uses. Deterministic simulation/PRNGs are better expressed explicitly with `rand::Rng::from_seed(...)` and `$no_host`.

### 2.2 Simulation attributes (`$action`, `$invariant`, `$witness`) & Lean export — **Remove from core grammar (L261)**
- **Usage:** **0** across all three apps, `lib/`, `book/`, and `examples/`. Moving `grail sim` / Lean export out of the core parser removes 3 attributes and dedicated grammar rules cleanly.

### 2.3 `@for` — **Keep (1.0 commitment: typed reflection & field/variant unrolling without macros)**
- **Usage:** `0` app uses, `1` use in `lib/bitset.grl:23` (`@for _ in variants(E)`), `7` in `book/` (`@for f in fields(Self)`).
- **Why keep:** `@for` over `fields(T)` / `variants(E)` is Grail's macro-free compile-time reflection mechanism (`docs/deliberate-limits.md` §2) and shares the evaluator already required for `@if` (89 app uses) and `@assert` (2,467 app uses).

### 2.4 `requires`, `ensures`, `$strict` — **Gated on Phase 7 pass mark (L256)**
- **Usage:** `0` app uses today, `32` `requires` + `35` `ensures` in `lib/`.
- **Decision rule (already locked in `design-completion.md:256`):** Keep if Phase 7 passes the 12 DAW functions (<= 12 contract lines), >= 4/5 unseen DAW+engine functions, and <= 5% `grail check` overhead; otherwise freeze prover and remove `ensures` and `$strict`.

---

## 3. Budget Projection Through Phase 9
- **Baseline (Phase 0):** `57` tracked features (`docs/design/design-completion-usage.json`)
- **Removed in Phase 2:** `-4` (`byval`, `cfn`, `keep`, `with`) -> **`53 / 57`** (+ `$pure`, `$bounded`, `core::using*` removed outside the 57 baseline)
- **Approved additions (S16–S20):** `+4` (`S16` is 0 net budget — unifies patterns; `+1` S18 interface const, `+1` S17 `-> some Interface`, `+1` S19 `$safe extern "C" fn`, `+1` S20 `$test fn`) -> **`57 / 57`**
- **Phase 8 removals (`$deterministic`, `$action`/`$invariant`/`$witness`):** keeps finished surface strictly **<= 57** with zero duplicate spellings and every item justified.
