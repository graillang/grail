# Grail Standard Library Naming Audit (B1.6)

Full audit of all **1,100 `pub fn` declarations** across all **58 `lib/*.grl` modules** (as of `196f4b86a`), focused on the four pre-1.0 naming consistency rules agreed in `docs/design/blood-dialectic/joint-decision.md` §12.

## 1. Convention Table (Target 1.0 Rules)

| Prefix / Name | Target 1.0 Meaning | Return Shape | Status Today |
|---|---|---|---|
| `get` / `get_mut` | Non-panicking lookup by key or index (trapping form is `x[i]`) | `(&T)?` / `(&mut T)?` | **11/12 modules consistent**; outlier: `bump.grl` |
| `try_*` | Non-blocking **or** fallible non-trapping counterpart to a trapping/blocking op | `T?` or `E!T` (never bare `bool` for capacity failure) | **Overloaded** between non-blocking (`chan`/`sync`/`Mutex`), fallible-blocking (`thread::try_join`), and `bool` (`bump::try_push`) |
| `find*` | Search returning byte/element index | `u64?` (`None` when absent) | **1 outlier**: `bytes::find_byte` returns `self.len()` sentinel |
| `as_*` | Zero-cost borrowed view (`&self -> &U` or `(&U)?`), no allocation | `&U` / `(&U)?` | **10/10 consistent** (1 minor type nit: `json::as_str`) |
| `into_*` | Consuming ownership transfer (`self -> U`) | `U` | **13/13 consistent** |
| `from_*` | Static constructor (`Type::from_*(...) -> Self` or `E!Self`) | `Self` / `E!Self` | **10/11 consistent**; outlier: `tz::Zone::from_local(&self, ...)` |
| `to_*` | Converting/owned transformation (`&self` or `Copy self -> U`) | `U` / `E!U` | **26/31 consistent**; 5 minor spelling/location nits |

## 2. Specific Outliers & Recommended Phase 8 Actions

### A. `bump::get` / `bump::get_mut` (`lib/bump.grl:412,417,647,651`)
- **Finding:** Every indexed/keyed container in `lib/` (`core` slices, `arena`, `btree`, `hashmap`, `json`, `process`, `sync::OnceCell`, `mem::Device`) returns `Option` from `get` / `get_mut`. `bump::RegionSlice` and `bump::RegionVec` are the **only** indexed containers where `get` / `get_mut` **trap** on out-of-bounds and `try_get` / `try_get_mut` return `(&T)?`. (`Rc::get` / `Arc::get` / `OccupiedEntry::get` are infallible single-element accessors and are fine.)
- **App impact:** 0 app sites (`RegionSlice`/`RegionVec` unused in mothership, agent, abundance).
- **Recommendation:** Flip `RegionSlice`/`RegionVec` `get`/`get_mut` to return `(&b T)?`/`(&b mut T)?`, delete redundant `try_get`/`try_get_mut`, and change `try_push`/`try_extend_from_slice` (`bump.grl:579,606`) from `-> bool` to `-> AllocError!()` (matching `vecs::try_reserve` and `FixedVec::push`).

### B. `try_join` vs `try_recv` / `try_lock` (`lib/thread.grl:238,485`, `lib/chan.grl:575,589`, `lib/sync.grl:563`)
- **Finding:** `chan::try_send`, `chan::try_recv`, `sync::Semaphore::try_acquire`, and built-in `Mutex::try_lock` / `RwLock::try_read` / `try_write` all mean **non-blocking** (return immediately with `None` or `Refused` if contended/empty). By contrast, `Task::try_join` and `Job::try_join` **block** until the worker finishes and catch child task traps as `TaskFailure!R` (whereas `join` re-aborts on child trap).
- **App impact:** 5 app sites across mothership/agent/abundance.
- **Recommendation:** Either rename `try_join` -> `join_checked` (or `join_result`) so `try_*` on concurrency primitives unambiguously means **non-blocking** (and `try_join` could later mean non-blocking poll if ever needed), OR document the two senses explicitly on `docs/defaults.md` and `grail guide concurrency`. Keeping `try_*` = non-blocking on concurrency types (`join_checked` for blocking fallible join) is the cleanest 1.0 rule.

### C. `bytes::find_byte` length sentinel (`lib/bytes.grl:46`)
- **Finding:** `find_byte(&self, from: u64, b: u64) -> u64 ensures result <= self.len()` returns `self.len()` when `b` is not found (and takes `b: u64` instead of `u8`), while `strings.grl:162,520` `find` returns `u64?`.
- **Call sites:** 16 internal sites (`compiler/optimize.grl` 11, `lib/strings.grl` 3, `compiler/llvm.grl` 2), 2 test files, and **1 stdlib app site** (`agent/borg/src/net/net_http.grl:877`; 3 files in `abundance` define their own local `fn find_byte` helpers).
- **Recommendation:** Change `find_byte(&self, from: u64, b: u8) -> u64?` (or `find_byte(&self, b: u8) -> u64?` on `&[u8]` slices with `s[from..].find_byte(b)`), eliminating the C-style length sentinel before 1.0 (or keep `find_byte_or_len` strictly internal to `compiler/`/`lib/strings.grl` if the SWAR fast path needs branchless `self.len()`).

### D. `as_` / `to_` / `into_` / `from_` Consistency (65 `pub fn`s)
- **`as_*` (10/10 borrowed views):** Consistent. Minor nit: `json::Value::as_str` (`lib/json.grl:878`) returns `(&string)?`; prefer `(&str)?` so callers do not depend on `string` representation.
- **`into_*` (13/13 consuming):** 100% consistent.
- **`from_*` (10/11 static constructors):** `tz::Zone::from_local(&self, local: &LocalTime) -> Resolution` (`lib/tz.grl:183`) takes `&self`; rename to `resolve_local(&self, ...)` to match its return type `Resolution`.
- **`to_*` (26/31 owned conversions):**
  1. `strings.grl:148`: `to_str(&self) -> Error!&str` returns a borrowed `&str` (aligns with `as_str` / `utf8::from_bytes`).
  2. `strings.grl:361` (`to_text_lossy`) & `json.grl:649` (`to_text`) use `text` where the rest of stdlib uses `string` (`to_string_lossy`, `to_string`).
  3. Case helpers split across three spellings: `strings::to_ascii_upper`/`lower`, `scalar::char::to_ascii_uppercase`/`lowercase`, and `utf8::to_upper`/`lower` — unify on `to_ascii_uppercase`/`to_ascii_lowercase` (or `to_ascii_upper`/`lower`).
  4. `hash.grl:549,581` defines `f64::to_bits` / `f32::to_bits` while `scalar.grl:897,923` defines `f64::from_bits` / `f32::from_bits` — move `to_bits` into `scalar.grl` beside `from_bits` so `f64::to_bits` is auto-loaded in the prelude.
  5. `fs.grl:229,882` has both `Path::to_bytes` and `to_path` returning `[]u8` — verify whether one is redundant.

## 3. Landing Status (Phase 8, B1.6)

Landed on `main`:
- **A (`bump::get` / `try_push`):** `RegionSlice::get`/`get_mut` and `RegionVec::get`/`get_mut` now return `(&T)?` / `(&mut T)?` (matching every other container); `try_get`/`try_get_mut` removed; `RegionSlice` gained `as_slice`/`as_mut_slice`; `RegionVec::try_push`/`try_extend_from_slice` return `vecs::AllocError!()`.
- **C (`bytes::find_byte`):** now `find_byte(&self, from: u64, b: u8) -> u64?` (`None` when absent), removing the length sentinel; all `compiler/`, `lib/` and test callers updated.
- **D (`tz::Zone::from_local`):** renamed to `resolve_local` (returns `Resolution`, not a `Self` constructor); book and tests updated.
- **B (`try_join` vs `try_recv`):** documented in `docs/defaults.md` D14 and `grail guide tasks` (`try_join` blocks and delivers `TaskFailure!R`; `try_recv`/`try_lock` are non-blocking).
- `to_bits` on `f64`/`f32` is already a compiler builtin (not in `hash.grl`, which only defines `CanonicalF64::to_bits`/`CanonicalF32::to_bits`), so no move was needed.
