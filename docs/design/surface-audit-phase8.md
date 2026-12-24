# Phase 8 Complete Language Surface & Zero-Use Feature Audit

This audit fulfills `docs/design/design-completion.md` L299, L307, and Gate 2:
every keyword, contextual keyword, sigil/glyph, `$` attribute, checked effect, `@` compile-time
form, built-in operator/query, and baseline tracked feature from
`docs/design/design-completion-usage.json` is listed with its exact usage across the three real
applications (`mothership`, `agent/borg`, `abundance` — 1.33M code lines pinned at `d3a1f3326`),
`lib/`, and `compiler/`, together with its 1.0 disposition (`Keep`, `Remove`, `Move out`, or
`Proposed remove (pending owner)`).

## 1. Surface Budget Summary

- **Baseline budget (`docs/design/design-completion-usage.json`):** `57` tracked features.
- **Removed in Phase 2 (baseline):** `4` (`byval`, `cfn`, `keep`, `with`) -> `53` active baseline.
- **Removed in Phase 2 (extra outside baseline):** `$pure`, `$bounded`, `core::using*` (7 helpers).
- **Approved additions landed (Phases 3–4):** S16 slice/open-range/`as` patterns (`+0`, replaced 7 legacy pattern lowerers / 39 functions), S18 interface `const` (`+1`), S17 `-> some Interface` (`+1`) -> **`55 / 57` active**.
- **Approved additions planned (Phase 8):** S19 `$safe extern "C" fn` (`+1`), S20 `$test fn` (`+1`) -> **`57 / 57` active** (at budget).
- **Phase 8 core-grammar removals:**
  - Simulation attributes `$action`, `$invariant`, `$witness` and Lean export move out of core grammar -> replaced by library-level `lib/property` / `lib/verify` (B1.5).
  - Phase 7 stop-rule proposal (pending owner confirmation): remove `ensures` (`-1` baseline -> **`56 / 57`**, under budget) and `$strict` (0 app uses, 0 `lib/` uses).

---

## 2. Complete Audit of Zero-App-Use Features (L299 & L307)

Every baseline feature and extra attribute/effect with `0` uses across the 3 apps (`mothership`, `borg`, `abundance`):

| Feature | Category | 3 Apps | `lib/` | Disposition | Reason / 1.0 Commitment |
|---|---|---:|---:|---|---|
| `$deprecated` | `$` attr | 0 | 4 | **Keep** | 1.0 commitment (`docs/stability.md`, `W0001`): required for package & stdlib evolution. |
| `$no_suspend` | Effect | 0 | 16 | **Keep** | 1.0 commitment (`lib/sync.grl`, `t05`): prevents holding locks across task suspension. |
| `$non_exhaustive` | `$` attr | 0 | 11 | **Keep** | 1.0 commitment (`docs/stability.md`, `lib/io.grl`): additive enum evolution across packages. |
| `@for` | `@` comptime | 0 | 0 | **Keep** | 1.0 commitment + Phase 4 proof (`phase4-codec-10.grl`, 10 real app records) + B2.2 SoA experiment. |
| `requires` | Contract | 0 | 0 | **Keep** | 1.0 commitment + Phase 7 proof (`phase7-daw-12.grl`: 12/12 check-free kernels, `1.54×` faster). |
| `map_err` | Stdlib method | 0 | 1 | **Keep** | Zero compiler/syntax cost; standard ergonomic `E!T` transform in `lib/core.grl`. |
| `ok_or` | Stdlib method | 0 | 1 | **Keep** | Zero compiler/syntax cost; standard ergonomic `T? -> E!T` bridge in `lib/core.grl`. |
| `$no_host` | Effect | 0 | 0 | **Keep** | 1.0 commitment (`--deny-ambient-host`, `test-authority` 127/127, Gate 3 `g3_06`). |
| `$packed` | `$` attr | 0 | 0 | **Keep** | 1.0 systems/FFI layout commitment (wire headers & C packed structs; `test-ffi`, `bindgen`). |
| `$thread_affine` | `$` attr | 0 | 0 | **Keep** | 1.0 concurrency safety commitment (marks OS-thread-bound types `!Send` / no suspend; `t04`, `p4-3`). |
| `$deterministic` | Effect (L307) | 0 | 0 | **Keep (with owner check)** | 0 app uses, 0 `lib/` code uses (only a comment at `lib/pool.grl:48`). Explicitly committed in `docs/stability.md` (`pool::reduce` determinism, `canonical_bits()`, replayable simulation; verified in `t05` 74/74 & 15+ native tests). Zero ongoing maintenance cost; recommend keeping unless owner prefers dropping unused 6th effect. |
| `$action`, `$invariant`, `$witness` + Lean export | Sim attrs | 0 | 0 | **Move out / Remove (Phase 8)** | Removed from core grammar per L298; replaced by `lib/property` + `lib/verify` (B1.5). |
| `ensures` | Contract | 0 | 0 | **Proposed remove (stop rule)** | Phase 7 Round-1 (1/5) + Round-2 (1/5) blind draws triggered stop rule (`design-completion.md:293`); pending owner confirmation. |
| `$strict` | `$` attr | 0 | 0 | **Proposed remove (stop rule)** | Paired with `ensures` under Phase 7 stop rule (`design-completion.md:293`); pending owner confirmation. |
| `where` | Contextual kw | 0 | 0 | **Removed (hint only)** | Parser only emits a removed-spelling hint pointing at `requires`/`ensures` or inline bounds; removed from active keyword list in `docs/reference.md`. |

*(Note: `$blocking` is NOT zero-use — it has **3 real uses in `borg`** to mark blocking OS/FFI calls so `$no_block` catches them transitively -> **Keep**.)*

---

## 3. Complete Inventory of Core Surface Elements (Gate 2)

### 3.1 Body Keywords (16 — cannot name bindings or parameters)
All 16 are core control-flow, mutability, cleanup, literal, or safety primitives (`Keep`, 0 duplicates):
`break`, `continue`, `defer`, `else`, `errdefer`, `false`, `for`, `if`, `in`, `loop`, `match`, `mut`, `return`, `true`, `unsafe`, `while`.

### 3.2 Declaration & Contextual Keywords (27 active + 1 planned/proposed removal)
- **Declarations & modules (11):** `const`, `distinct`, `enum`, `extern`, `fn`, `impl`, `interface`, `lib`, `module`, `package`, `pub`, `static`, `struct`, `type`, `use` *(15 tokens; each has a single job, 0 duplicate spellings; `cfn` removed in Phase 2)*.
- **Types, closures, patterns, bounds (12):** `as` (pattern binding `Some(n) as whole` & `use ... as`), `dyn`, `Fn`, `FnMut`, `FnOnce`, `handle` (opaque OS handle type; 53 app uses), `None`, `Owned`, `self`, `Self`, `Send`, `Share`, `Some`, `some` (S17 return-position opaque type; landed Phase 4).
- **Contracts (2):** `requires` (**Keep**), `ensures` (**Proposed remove**, stop rule).
- **Legacy check (1):** `where` — verify whether parser only emits a removed-spelling hint; if so, remove from active keyword list in `docs/reference.md`.

### 3.3 Glyphs / Sigils (One Glyph, One Job — 0 Duplicates)
- `@` — compile-time forms only: `@if`, `@for`, `@assert(...)`, `@embed(...)`, `@(expr)`, `@call(...)`, `<@N: T>`, `x.@f`. (Legacy `comptime` keyword, `<const N: T>`, `f.get(x)`, and `@attr` removed in Phase 2.)
- `$` — declaration attributes and checked effects only.
- `^` — infix bitwise XOR (`^`, `^=`) only. (Legacy `^T`/`^dyn`/`^Fn` heap spelling removed in Phase 2 in favor of `Box<T>`.)
- `?` — absence/failure in every position: `T?`, `x?`, `x ?? y`.
- `!` — error result type `E!T` / `!T` and unary boolean negation `!x`.
- `:=` — local binding and pattern binding (`x := e`, `if Pat := e`, `while Pat := e`, `Pat := e else { ... }`; `let` removed in Phase 2).
- `.*` — postfix dereference (unified in Phase 2/5).

### 3.4 `$` Declaration Attributes & Checked Effects
- **Layout & ownership (8 — Keep):** `$c` (641 app uses), `$copy` (3,649), `$derive(...)` (503), `$linear` (50), `$align(N)` (1), `$packed` (0; 1.0 FFI), `$thread_affine` (0; 1.0 concurrency), `$blocking` (3 in `borg`).
- **API evolution (2 — Keep):** `$non_exhaustive` (11 in `lib/`), `$deprecated` (4 in `lib/`).
- **Checked effects (6 — Keep, `$deterministic` flagged for owner check):** `$no_alloc` (2,522 app / 259 `lib`), `$no_block` (548 / 246), `$no_panic` (41 / 29), `$no_suspend` (0 / 16), `$no_host` (0 / 0; `--deny-ambient-host`), `$deterministic` (0 / 0).
- **Approved Phase 8 additions (2):** `$safe` (S19: `$safe extern "C" fn`), `$test` (S20: `$test fn`).
- **Removed / Moving out (6):** `$pure` (removed P2), `$bounded` (removed P2), `$action` / `$invariant` / `$witness` (removed P8 L298), `$strict` (proposed remove, P7 stop rule).

### 3.5 Built-in Compile-Time Queries & Reserved Prelude Names
- **Layout queries (3 — Keep):** `size_of<T>()` (495 app uses), `align_of<T>()`, `offset_of<T>(field)` (2,289 app uses).
- **Comptime reflection queries (2 — Keep):** `fields(T)`, `variants(E)` (used inside `@for`).
- **Reserved prelude output names (2 — Keep):** `print`, `println` (zero-alloc streaming for f-strings).
- **Built-in assertion (1 — Keep, enhanced in B1.2):** `assert(...)`.
- **Built-in concurrency/memory types (Keep):** `Box<T>`, `Rc<T>`, `Arc<T>`, `Atomic<T>`, `Mutex<T>`, `RwLock<T>`, `Channel<T>`, `task_scope`, `thread`, `pool`, SIMD vectors (`f32x4`, `f64x4`, `i32x4`, `u8x16`, etc.).

---

## 4. All 57 Baseline Features (`docs/design/design-completion-usage.json`)

Every tracked baseline feature has an explicit status:
- **4 Removed in Phase 2:** `byval`, `cfn`, `keep`, `with`.
- **1 Proposed Remove (Phase 7 stop rule):** `ensures`.
- **45 Active with Direct Real-App Uses (`>= 1`):** `$align` (1), `$c` (641), `$copy` (3,649), `$derive` (503), `$no_alloc` (2,416), `$no_block` (491), `$no_panic` (40), `??` (3,071), `@assert` (2,666), `@call`/value generic (1), `@embed` (2), `@if` (89), `Atomic` (152), `Mutex` (99), `Owned` (13), `SIMD types` (319), `Send` (39), `Share` (62), `capture list` (186), `chan` (32), `const X: u64` (16,667), `context` (35), `defer` (20), `distinct` (39), `dyn` (252), `enum decl` (241), `errdefer` (2), `expect` (295), `extern` (1,351), `fn defs` (47,765), `fn with named lifetime` (94), `generic fn` (127), `handle` (53), `ignore` (228), `interface` (50), `linear` (50), `match` (3,324), `offset_of` (2,289), `pool` (21), `rc` (155), `size_of` (495), `static` (278), `task_scope` (4), `thread` (273), `unsafe` (2,881).
- **7 Active with 0 App Uses (all justified in §2 above):** `$deprecated`, `$no_suspend`, `$non_exhaustive`, `@for`, `map_err`, `ok_or`, `requires`.
