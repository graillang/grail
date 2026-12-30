# Grail language design — final report (Phase 9)

> **Status: COMPLETE (all boxes in [design-completion.md](design-completion.md) `[x]` closed, 0 open items).**
> Updated at final language-design sign-off on pin `f61b6891b` (`f61b6891be2839d840a203b68df6754a3693ca66`):
> Gates 1–5 all **PASS**, including Gate 4 (`5,120` clean generated programs on `f61b6891b` on top of `666,624` on
> `5aba198c6`, `38,400` on `259a26402`, and `5,120` on `862e3882c`) and Gate 5 (**2/2 consecutive CLEAN** newcomer
> trials: [Trial 55](newcomer-trial-phase8-t55.md) + [Trial 56](newcomer-trial-phase8-t56.md) on `f61b6891b`).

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
| Gate 1 — composition tables | **PASS** | `bun tools/test-composition.mjs --strict --jobs 12` on `f61b6891b` → **2,414/2,414** cells, 18 tables, 0 crashes (`gen-composition-doc --check` PASS, `test-design-rules` 12/12). |
| Gate 2 — surface audit | **PASS** | `docs/design/surface-audit-phase8.md`, 0 duplicate spellings, `audit-surface-budget.mjs` **57/57** on `f61b6891b`. |
| Gate 3 — six workaround-free programs | **PASS** | `bun tools/test-gate3.mjs --strict` **6/6** on `f61b6891b` (DAW accept thread; audio stage through `&mut dyn` in `$no_alloc $no_block`; generic `contains`/`max`/`sort`/`binary_search`; streaming zero-alloc reader; nested-pattern syntax tree; CLI tool with ambient host forbidden). |
| Gate 4 — generated programs | **PASS (`f61b6891b`)** | Prior pins passed **666,624** clean programs on `5aba198c6`, **38,400** on `259a26402`, and **5,120** on `862e3882c`; on 2026-12-29 the owner set the re-pin bar to **5,000** (*"what about 5k"* → *"yes"*). Final pin `f61b6891b` (`grail-release` SHA-256 `87a36422...`) passed release prover checks, 32-case smoke+resume, and **5,120 clean generated programs** (0 failures). Receipt in `docs/design/gate4-generator.md`. |
| Gate 5 — two clean newcomer trials in a row | **PASS (`f61b6891b`)** | **2/2 consecutive CLEAN** on `f61b6891b` (`dev-cc` SHA-256 `036ae3af...`): [Trial 55](newcomer-trial-phase8-t55.md) (SHA-256 `18680ccf...`) and [Trial 56](newcomer-trial-phase8-t56.md) (SHA-256 `07eac989...`), both 5/5 pure `openai/gpt-6.3-astra` `max` (0 fallbacks), 4/4 official grader PASS, 17/17 independent verification PASS, 12/12 zero-warning `fmt`/`check`/`build`, 0/0/0 checkout diff across 13,662 entries, **0 `doc` / 0 `limitation` / 0 `bug` / 0 `poor-message`**. |

Also green on the final compiler/library pin `f61b6891b` (building on the `53fb10996` 53/53 `tools/gate.sh` baseline): `x86_64` native **4,612/0**, `x86_64` LLVM **4,371/0** (265 skipped), `aarch64` native **4,398/0** (`GRAIL_SYSROOT_AARCH64=/usr/aarch64-linux-gnu`), `riscv64` native **4,398/0** (`GRAIL_SYSROOT_RISCV64=/usr/riscv64-linux-gnu`), `test-selfhost` stage 2 == stage 3 (**114,111,139 bytes**), fresh 3-target bootstrap reseed published and verified (`x86_64` + `aarch64` + `riscv64` direct self-hosting and assembly identity verified, `compiler/bootstrap/{native,aarch64,riscv64}.s.zst` + `manifest.json` [`a65aaaa8...`], `bootstrap.mjs verify x86_64` PASS), `test-ffi` 91+34 linked & executed, `test-ffi-host` 5/5, `test-ffi-runtime` PASS, `test-rv64` LP64D PASS, `bun test` 143/143 (2,660 expects), MIR suites + ASan/UBSan sanitize PASS, `mir-llvm` parity **1,623/1,623**, composition **2,414/2,414** (strict, 18 tables), CLI **940/940**, prover attacks **167/167**, Phase 7 probes **28/28**, round-2 attacks **34/34**, Z3 prover oracle **200/200**, Phase 8 probes **34/34**, mistakes **90/90**, design-rules **12/12**, book examples 83/83, reference blocks 13/13, defaults 18/18, lint 156 checks, and all three canary apps (`Mothership`, `Borg`, `Abundance`) building, checking, and passing **61/61** reviewed offline tests.

## 4. Open items (0 remaining — all boxes closed)

Every box in [docs/design/design-completion.md](design-completion.md) is `[x]` complete and verified on `main`:

1. **Phase 7 prover & L351 independent review** — **CLOSED** per quoted owner decision (2026-12-28: *"1b 2yes 3yes"*); peer `01a29afd` re-verified `f61b6891b` with 22/22 hostile checks, 106/106 core soundness replays, and 7/7 L351 suites (including `z3-prover-oracle` 200/200 and `test-composition --strict` 2,414/2,414).
2. **L302 `sleep` return type & `Ord: ops::Eq`** — **CLOSED** (`time::sleep_ms` / `sleep_cancellable_ms` and `interface Ord: ops::Eq` landed and tested).
3. **L319 B2.3 remainder** — **CLOSED for Phase 9** (`--emit-header`, `tools/header-sync.mjs`, `task::all/race/first_ok`, `grail profile --compare` shipped; `grail clean` and post-sole-backend MIR ownership verifier deferred post-Phase-9 by quoted owner decision *"we can defer both 2 and 4 then"*).
4. **L346 scratch app own tests** — **CLOSED on `f927d63e7`** ([phase9-own-tests.md](phase9-own-tests.md#modern-mothership-and-validator-hardening-replay-6161-pass)): all three scratch builds/checks pass and **61/61** reviewed offline tests pass (25/25 Mothership, 5/5 Borg, 31/31 Abundance; 0 failures, no waivers).
5. **L352 Gate 4** — **CLOSED on `f61b6891b`** at **5,120** clean generated programs (0 failures, on top of 666,624 on `5aba198c6`, 38,400 on `259a26402`, and 5,120 on `862e3882c`) per owner-approved 5,000 re-pin bar (*"what about 5k"* → *"yes"*).
6. **L335 / L353 Gate 5** — **CLOSED on `f61b6891b`** with **2/2 consecutive CLEAN** newcomer trials ([Trial 55](newcomer-trial-phase8-t55.md) + [Trial 56](newcomer-trial-phase8-t56.md), 0 `doc`/0 `limitation`/0 `bug`/0 `poor-message`, 10/10 pure `openai/gpt-6.3-astra` `max` sessions per *"use 6.3 astra max not opus"*).

## 5. Recorded owner decisions

All open owner questions were resolved with quoted decisions:

1. **Prover freeze & L351 review (`"1b 2yes 3yes"`):** Prover frozen as shipped; independent `openai/gpt-6.3-astra` `max` reviews accepted for `L351` and Gate 5.
2. **Model pin (`"use 6.3 astra max not opus"` / `"try again with 6.3 astra"`):** All Gate 5 coordinators and blind testers ran strictly on `openai/gpt-6.3-astra` (`max`, `standard`, 0 fallbacks).
3. **Post-Phase-9 deferrals (`"we can defer both 2 and 4 then"`):** `grail clean` and the post-sole-backend MIR ownership verifier deferred past Phase 9.
4. **Gate 4 re-pin bar (`"thats sufficient. i think no more than 100k max in future"`, then `"what about 5k"` → `"yes"`):** 666,624 accepted on `5aba198c6`, followed by 38,400 on `259a26402`, 5,120 on `862e3882c`, and 5,120 on final pin `f61b6891b` (0 failures).

## 6. Plan for moving the real apps

The three repos (`/home/shulgin/mothership`, `/home/shulgin/agent` (Borg), `/home/shulgin/abundance`) were never edited; all migration evidence is on scratch copies under `/home/shulgin/grail/.work/canary/`. To move them:

1. **Apply the mechanical migration** in each repo on its own branch with the same pipeline `tools/canary-apps.mjs` runs on copies: `tests/design-completion/p5_codemod.py` → `tools/migrate-p2.py` → `tools/migrate-p3.py` → the post-pass fixes in `canary-apps.mjs` (byte-view f-string `.to_text_lossy()`, `.to_vec()` for slices, `CPtr::null`→`CMutPtr::null`, etc.), then `grail fmt` over the tree and re-lock with `grail update`.
2. **Migrate the two pinned UI dependencies** (`grail-ui` rev `d7b87c72…`, `grail-ui-text` rev `18b9a519…`) the same way (their `text/ui_bidi.grl` still uses removed `"\0".cstr()`), tag them, and bump `grail.toml` revisions.
3. **Run `grail test` per app** with the known upstream failures from L334 triaged first (Mothership's 38 pinned-toolchain failures are stale layout/expectations in its own tests; the `flow/subgraphs` stack overflow needs either the frame-slot reuse improvement or a small refactor moving those `flow::new` calls into per-block helper functions; Abundance's test files need the same text/`print` fixes the scratch copies got).
4. **Clean any remaining migration gaps** found in Abundance tests (`text has no integer subscript` on strings from `transport.clone()`, `print(x)` on bytes, test-only `meshopt` module root) and re-run the full `grail test` suites.
5. **Land the app migrations** behind the freshly published 3-target bootstrap seed (53/53 gate legs already passed on `x86_64`, `aarch64`, and `riscv64`).
