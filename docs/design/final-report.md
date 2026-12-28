# Grail language design — final report (Phase 9)

> Historical report, written after Trial 10. For current evidence and open
> gates use [the checklist](design-completion.md). The owner subsequently
> approved `Ord: Eq`. [Trial 11](newcomer-trial-phase8-t11.md) and
> [Trial 12](newcomer-trial-phase8-t12.md) both passed the four tasks but
> neither was clean. The later cursor change does not alter those scores.

## 1. What changed

Grail finished the design pass that started from the owner's 2026-12-22 GO (`"yes. tell neon to be exhaustive we need to get this right this time and not leave stragglers#document too"`). The outcome is a language with one spelling per idea, a mechanical migration, an SMT-free refinement/prover path, explicit capabilities, and three production apps proven on scratch copies.

### 1.1 Syntax and surface (Phases 2–4, owner-approved S1–S21)
One mechanical rewrite brought the surface to its final spelling: `:=` bindings, postfix `r.*` dereference, `[N]T` fixed arrays, `[]T` vectors, `T?` options, `E!T` results (`Ok`/`Err`, `?`, `??`, `.ignore()`), `!T` alone for never (`error!T` removed), `$test`/`$derive`/`$no_alloc`-style attributes, `extern "C" fn(..) -> R` callables (`cfn` removed), `pub(package)` (`pub(crate)` removed), `distinct` newtypes, `$c struct` for C layout, typed enums (`enum Mode: u8` with `from_u8`), `$non_exhaustive`, structural unions, `dyn` interfaces, one pattern grammar everywhere (`match`, `if Pat :=`, `while Pat :=`, `Pat := expr else`, `for Pat in`, parameters), slice patterns, or-patterns, `as`-binding, `-> some Iterator`, `const` in interfaces and impls, and S21's cleanup. `keep` was removed (no remaining job once boxing is explicit and spawns take `FnOnce`).

The standard library gained the everyday method surface: S15 (no `use` for methods on built-in types), `ops::*`/`order::Ord`/`hash::Hash`/`iter::Iterator` interfaces, `FixedVec`/`FixedString`, `hashmap`, `btree`, `bitset`, `bump`, `pool`, `thread`, `task` scopes/deadlines/cancellation, `sync` atomics/mutex/channel, `mem::take`/`replace`, `strings`/`utf8`, `fs`/`net`/`socket`/`io`, `authority` capability model, `tls`, `json`, `reload` versioned state.

### 1.2 Ownership, effects, and verification (Phases 5–7)
- **Ownership**: one borrow-checking model over values, references, views, closures and patterns, with two-phase receiver borrows, NLL, closure capture lists (`[move x, copy y, &z, &mut w]`), `Fn`/`FnMut`/`FnOnce` with region bounds, boxed owning closures, fixed arrays as first-class values, and a single diagnostic family `E6220` for closure value placement.
- **Effects and capabilities**: `$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`, `$no_host`, `$linear`, `$deterministic` proved by a fixpoint over the call graph; `authority::*` grants make ambient host access explicit; `unsafe` is a narrow, audited escape hatch (raw pointers, C calls, checked conversion helpers).
- **Prover**: a bounded, axiom-free fact solver (`--verify-facts`, `--strict-refinements`, `--contracts`, `requires`/`ensures`, `--report checks`). Phase 7 closed with an independent validator covering every rule and `--verify-facts` green across the compiler, lib and tests.

### 1.3 Concurrency, failure containment, packages, FFI (Phase 8 / Blood Dialectic B1–B2)
- `task_scope` structured concurrency with cancellation as an answer (`WaitError::Cancelled`), deadlines, `task::race`/`first_ok`/`all` with documented join semantics, trap policy (`abort` default, `contain` opt-in) with `TaskFailure` reporting and pool workers; `pool` scopes; `thread` threads; `channel`/`mutex`/`atomic`.
- Packages: `grail.toml`/`grail.lock`, `.iface` separate compilation with interfaces versioned (format 31), path/git/registry dependencies, capability default-deny for fetched packages; `grail new/add/remove/fetch/update/tree/install`.
- FFI: C declarations, `extern "C"` callbacks and exports, `--shared`/`--staticlib`, `grail bindgen`, `--emit-header`, and the new `tools/header-sync.mjs` ABI-level check (Borg's `borg_client.h` matches its module 48/48 exports).
- In-crate stdlib pieces added for B1.4/B2.x: `authority::MemFs`/`Clock::fixed`/`Rand::seeded`/`Stdio::captured`/`Env::captured`, `authority::Net::resolve`/`connect_host`, `io::Read`/`io::Write`, generic `tls::TlsStream<t, T>` with `tls::dial`, `socket::Stream` I/O impls, `task::all/race/first_ok`, `grail profile --compare`, `FixedVec`/`FixedString`, `mem::take`, `assert` left/right values, fixed arrays with `$copy`, `contains`/`max`/`sort`/`binary_search` on slices and vectors written with operators.

## 2. What was struck out, and why

| Removed | Reason / decision |
|---|---|
| `keep` (closure keyword) | No job left once retained closures are explicit `Box<Fn<...>>` and spawns take `FnOnce`. |
| `error!T` | `!T` alone is the one spelling (S21, owner-approved `"s16-s21 approved#"`). |
| `cfn(..) -> R` | `extern "C" fn(..) -> R` is the one spelling (S21, owner-approved). |
| `pub(crate)` | `pub(package)` (S21, owner-approved). |
| `drop(no_...)`/`Fn<no_...>`/`fn<no_...>` | Effects are `$`-attributes; callable types carry their effect prefix. |
| `: linear` type marker, `$pure`, `$bounded` | `$linear` on declarations; effects are `$no_*`; bounds are interfaces. |
| `&mut static`, `static mut` | A static is immutable; put the mutable part in a `Mutex` or `Atomic`. |
| `with { ... }` record update | Record update is `S { f: v, ..base }`. |
| `extern "C" blocking` | `$blocking extern "C"`. |
| Refused designs (deliberate limits, `docs/deliberate-limits.md`) | allocator parameters, macros, GATs/lending iterators, `RefCell`/single-threaded interior mutability, an SMT solver in the compiler, lock guards, coloured `async`, function overloading, implicit error conversion, `$derive(SoA)` built-in, `--state-type` flag, `$no_panic` `try_join` under `abort`, zero-length fixed arrays `[0]T`, and frame-slot reuse across scopes. |

Strategies rejected on measurement or design grounds during Phase 9: cross-struct `@for` SoA (`soa.@f.push(row.@f)`) was implemented, measured at −91 lines over 5 of Abundance's 82 multi-vector files (−0.008% of the app; `grail check` unchanged within 2%) and reverted — code did not shrink meaningfully, and the documented rule (`x.@f` names the exact field of `T`) stands. Refill-rule slicing and witness replay were rejected in the Blood Dialectic; the prebuilt stdlib sysroot was rejected (first build already 0.82 s).

## 3. Finish gates (Phase 9)

| Gate | State | Evidence |
|---|---|---|
| Gate 1 — composition tables | **PASS** | `bun tools/test-composition.mjs --jobs 12` → 2188/2188 cells, 15 tables, 0 crashes (re-run after the tool fix that deletes each cell dir after grading). |
| Gate 2 — surface audit | **PASS** | `docs/design/surface-audit-phase8.md`, 0 duplicate spellings, `audit-surface-budget.mjs` 57/57. |
| Gate 3 — six workaround-free programs | **PASS** | `bun tools/test-gate3.mjs` 6/6 (DAW accept thread; audio stage through `&mut dyn` in `$no_alloc $no_block`; generic `contains`/`max`/`sort`/`binary_search`; streaming zero-alloc reader; nested-pattern syntax tree; CLI tool with ambient host forbidden). |
| Gate 4 — generated programs (owner-adjusted cap) | **PASS (`5aba198c6`)** | Pinned `5aba198c6` (`ce5911f9...`, release SHA-256 `84e3f436...`) accumulated **666,624** clean validated cases across **1,302** complete rounds (333,312 valid across check/native cold+warm/interpreter/LLVM release/`.iface` + 333,312 paired 1-edit invalid refused with coded diagnostics, **0 real compiler findings**). On 2026-12-28 the owner accepted this sample as sufficient and set a 100,000 max cap for future re-pins (*"thats sufficient. i think no more than 100k max in future"*); `tools/gate4.mjs` now caps/defaults at 100,000. Any subsequent compiler/lib edit requires a fresh <=100,000 re-pin. |
| Gate 5 — two clean newcomer trials in a row | **NOT YET** | Ten trials run by `01a29afd` with fresh testers: all 4/4 tasks PASS the grader, friction items 14 → 9 → 8 → 7 → 5 → 7 → 4 → 5 → 4 → 5. Trial 8 had 1 bug (fmt split a long `if` condition; fixed) and trials 7–8 had poor-message items; trials 9–10 had 0 bugs and at most 1 minor poor message. The trials are not clean because of small documentation gaps (fixed the same day) and two persistent items: the **owner decision** that `order::Ord` does not imply `ops::Eq` while the generic B-tree task asks for `K: order::Ord` with `==` (logged by every B-tree tester), and graceful-shutdown polling (now documented as the intended design). Reports: `docs/design/newcomer-trial-phase5.md`, `newcomer-trial-phase8-t1.md` … `-t10.md`. |

Also green at the close of Phase 9 work: full 3-target project gate (`tools/gate.sh`) **53/53 legs `exit=0`** (`x86_64` 4197/0, `aarch64` 3992/0, `riscv64` 3992/0, `unit-identity` 4197/0, `asm-oracle` 4197/0, LLVM + `--verify-facts` across all three targets) plus fresh 3-target bootstrap reseed published and verified (`bootstrap.mjs verify x86_64` + `test-selfhost` stage 2 == stage 3, 108,626,182 bytes); composition 2188/2188, phase4/5 probes 43/43 + 34/34 (strict), prover attacks 39/39, round-2 attacks 34/34, mistakes 90/90, book examples 83/83, book snippets 143 blocks 0 failures, reference blocks 13/13, defaults 18/18, design-rules 12/12, lint 156 checks, lib-export PASS, selfhost fixpoint identical, canary apps `grail check` PASS (Mothership, Borg 5 bins, Abundance 611 inputs).

## 4. Open items (10 boxes after this report, each with why it is open)

1. **L290 / L339 unseen functions and independent review** — the peer reviewer (`01a29afd`) re-ran the tables, probes, attacks and fuzzers at `912f781c1` (all pass) but declined to redraw the 5 random functions: Phase 7 Round 2 was the last permitted attempt and the stop rule is the owner's. A redraw is the peer's call if the owner asks.
2. **L293 Phase 7 stop rule (owner)** — awaiting the owner's answer: freeze the prover at `be82c321b` and keep `requires`, `--verify-facts`, `--report checks`, `$no_panic`, B1.1 and the sound BCE/overflow prover, removing `ensures` and `$strict` (recommended: yes), or keep the full prover.
3. **L302 `sleep` return type (owner)** — recommendation: plain `sleep_ms(ms) -> ()` plus a cancellable `sleep_cancellable_ms(ms) -> WaitError!()`; today `time::sleep_ms` returns `time::WaitError!()` and Borg has 139 `.ignore()` calls.
4. **L319 B2.3 remainder** — **CLOSED for Phase 9** (`--emit-header` ✓, header-sync check ✓ `tools/header-sync.mjs` `borg_client.h` 48/48, `task::all/race/first_ok` ✓, `grail profile --compare` ✓); the **MIR ownership verifier** (conditioned on MIR becoming the sole backend) and `grail clean` were deferred after Phase 9 sign-off by quoted owner decision (2026-12-28: *"we can defer both 2 and 4 then"*).
5. **L333 / L352 program generator and Gate 4** — **CLOSED on `5aba198c6`** at **666,624** clean validated cases across **1,302** complete rounds (0 real compiler findings) by quoted owner decision (2026-12-28: *"thats sufficient. i think no more than 100k max in future"*); `tools/gate4.mjs` now caps/defaults at 100,000 for any future re-pin (see §3).
6. **L323 / L341 Gate 5** — two clean trials in a row: ten trials run (`newcomer-trial-phase8-t1..t10.md`, 4/4 grader PASS on every trial, 0 bugs in trials 9–10); trial 11 waits for the owner's `Ord: ops::Eq` decision (or the task brief accepting `K: order::Ord + ops::Eq`, also an owner decision).
7. **L346 scratch app own tests** — **CLOSED on `f927d63e7`** ([phase9-own-tests.md](phase9-own-tests.md#modern-mothership-and-validator-hardening-replay-6161-pass)): all three scratch builds and `grail check`s pass (Mothership `6f627e5` 21.3s/42.0s, Borg `aa036118-p3` 5 bins 17.0s/48.1s, Abundance `a8eee2844-p3` 611 inputs 89.0s/231.1s), and **61/61** reviewed offline tests pass (`25/25` Mothership including `controls.grl`, `sources.grl`, `voicing.grl`; `5/5` Borg; `31/31` Abundance; 0 failures, no waivers).

## 5. Questions for the owner (with recommendations)

Each needs a quoted answer before the related box can close, per the design ("nothing is dropped without a quoted owner decision").

1. **Prover stop rule (L293).** Recommendation: **yes** — freeze the prover at `be82c321b`, keep `requires`/`--verify-facts`/`--report checks`/`$no_panic`, remove `ensures` and `$strict`. Evidence: the unseen-function draw was 1/5 at Round 2; the independent validator and `--verify-facts` pass everywhere; removing `ensures` eliminates the last unproven contract surface (4 `ensures` in `lib/mem.grl` were removed in `c888ddcc9` for this reason).
2. **`sleep` (L302).** Recommendation: Option A — plain `sleep_ms(ms) -> ()` for ordinary use, plus `sleep_cancellable_ms(ms) -> WaitError!()` for tasks; removes 139 `.ignore()` calls in Borg.
3. **`order::Ord` and `ops::Eq` (Gate 5).** Recommendation: make `order::Ord` require `ops::Eq` (`interface Ord: ops::Eq`, as Rust's `Ord: Eq`); every `Ord` type in `lib` already implements `Eq`, and it makes the generic B-tree task's `K: order::Ord` with `==` work without a second bound. Alternative: keep the split and change the task brief to `K: order::Ord + ops::Eq`.
4. **Mk-derived tooling (`grail fix`, multi-seed task testing).** Recommendation: yes for multi-seed task-scheduling tests (they caught real schedule bugs); `grail fix` optional.
5. **Unseen-function redraw (L290).** If a third draw is wanted as information only (not a retry), say so and the peer will run one.

## 6. Plan for moving the real apps

The three repos (`/home/shulgin/mothership`, `/home/shulgin/agent` (Borg), `/home/shulgin/abundance`) were never edited; all migration evidence is on scratch copies under `/home/shulgin/grail/.work/canary/`. To move them:

1. **Apply the mechanical migration** in each repo on its own branch with the same pipeline `tools/canary-apps.mjs` runs on copies: `tests/design-completion/p5_codemod.py` → `tools/migrate-p2.py` → `tools/migrate-p3.py` → the post-pass fixes in `canary-apps.mjs` (byte-view f-string `.to_text_lossy()`, `.to_vec()` for slices, `CPtr::null`→`CMutPtr::null`, etc.), then `grail fmt` over the tree and re-lock with `grail update`.
2. **Migrate the two pinned UI dependencies** (`grail-ui` rev `d7b87c72…`, `grail-ui-text` rev `18b9a519…`) the same way (their `text/ui_bidi.grl` still uses removed `"\0".cstr()`), tag them, and bump `grail.toml` revisions.
3. **Run `grail test` per app** with the known upstream failures from L334 triaged first (Mothership's 38 pinned-toolchain failures are stale layout/expectations in its own tests; the `flow/subgraphs` stack overflow needs either the frame-slot reuse improvement or a small refactor moving those `flow::new` calls into per-block helper functions; Abundance's test files need the same text/`print` fixes the scratch copies got).
4. **Clean any remaining migration gaps** found in Abundance tests (`text has no integer subscript` on strings from `transport.clone()`, `print(x)` on bytes, test-only `meshopt` module root) and re-run the full `grail test` suites.
5. **Land the app migrations** behind the freshly published 3-target bootstrap seed (53/53 gate legs already passed on `x86_64`, `aarch64`, and `riscv64`).
