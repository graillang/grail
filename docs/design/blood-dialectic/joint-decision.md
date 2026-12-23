# Signed-Off Joint Decision Record — AnomalyCo Blood (`ff5993d`) vs. Grail (`b8fbe2559`)

Participants:
- **Neon** (`gemini-4-neon`, `xhigh`) — locked Round 1 memo: `/tmp/blood-dialectic/neon-proposal.md`
- **Opus** (`claude-opus-5-6`, `max`) — locked Round 1 memo: `/tmp/blood-dialectic/opus-proposal.md`, Round 2: `/tmp/blood-dialectic/opus-round2.md`
- **Status:** Explicitly signed off by both participants after 3 blind-dialectic rounds (2026-12-23). Read-only advice; neither `/home/shulgin/grail` nor `/tmp/anomalyco-blood` was modified.

## Core Conclusion (Direction A)
**Adopt Blood's trust/soundness rules and high-leverage test & verification tooling; keep Grail's core language design.**

Grail is already stronger than Blood on static guarantees (`$no_alloc`/`$no_panic`/`$no_suspend`/`$strict` compile-time proofs vs runtime `@budget`/runtime contracts), always-on independent check-removal validation (`validate.grl` vs Blood's `shadow_verify = false` in production), checked scalar narrowing (`300 -> u8` traps in Grail, wraps to `44` in Blood), first-class closures (Blood closures are second-class and cannot live in structs/vecs/boxes), stable `.iface` module boundaries (Blood infers borrows from bodies so body-only edits break callers), argument-evaluation aliasing safety (`f(p, g(mut p))`), reproducible builds, and seeded maps.

Conversely, Blood's design and live A/B probes exposed **three real security/soundness holes**, **six broken prover-attack tests**, **two compiler import cycles costing 355x on unchanged self-check**, and **several clean tooling/library wins** Grail should adopt or adapt.

---

## Tier 0 — Immediate Fixes & Velocity (Before / Alongside Phase 5)

1. **Break the 2 compiler import cycles** (`native <-> cli` and `asm_x86 <-> asm_a64/asm_rv64`) and teach the dev build script to use incremental project builds.
   - *Measured (apples-to-apples):* unchanged `grail check` of compiler drops from **14.2 s -> 0.04 s**; 1-line edit inside 107K-line `native.grl` drops to **0.43 s** (and unoptimized incremental rebuild takes **~1.5 s**, vs 55 s for a full optimized seed build).
   - *Acceptance:* clean build from checked-in seed (`GRAIL_COMPILER` unset), unchanged `grail check` <= 0.1 s, self-host `.iface` digest & assembly equivalence preserved.
   - *Rollback:* revert cycle split if `.iface` digests or reproducibility diverge.

2. **Disable unsound `grail test --reuse` immediately** (including in `grail edit`, `compiler/cli.grl:11125`, `:13743`), until replaced by compiler-computed facts (`deterministic`, no C calls, no unknown/indirect calls, no tasks/atomics/statics).
   - *Reproduced hole:* `--reuse` returned cached passes for a C file-check test, a function-pointer-in-struct host call, and a flaky task race (failed 11/40 direct runs, cached pass 11/11).
   - *Acceptance:* all 3 repros + `dyn`/static/atomic variants re-run every time; pure tests qualify only on compiler-proved facts.

3. **Default-deny capabilities, C declarations, and `unsafe` in fetched packages** (including transitive dependencies):
   - Adding a package counts as widening from nothing, so its **first** host access (plain file access, network, process, env, clock/random, C/`unsafe`) requires explicit root manifest approval (`grail add` prints the approval line).
   - Ignore fetched packages' own `$no_host` claims on C (or approving C cancels `ambient_host = "forbid"`).
   - Record exact host calls in `grail.lock`, and prompt for approval when an update widens the coarse host class (6 classes: **FS**, **Net**, **Process**, **Env** [kept separate from Clock/Random because env vars hold secrets], **Clock/Random**, **C/`unsafe`**).
   - *Acceptance:* all 4 hostile-dependency tests (declared C, hidden `$no_host` C, hidden file write, unapproved file write) refused by default; approved only by explicit root manifest entry; class widening caught on update.

4. **Close the `$linear` enum hole:**
   > An enum declared `$linear` can be built, matched by value, or matched through `&mut` only in its defining module, in every pattern position. Matching through `&` stays legal everywhere.
   - Plain enums, `Option`, and `Result` continue inheriting linearity from linear payloads, so callers can still match `AcceptOutcome::Connected(LinearSocket)` without marking `AcceptOutcome` `$linear`.
   - *Acceptance:* outside construction, by-value match, and `&mut` match (including mutating payload through `&mut`) are rejected with clear diagnostics in all pattern positions; `&` match and plain-enum linear-payload match pass all 4 backends.

5. **Fix and pin `prover-attacks.json` before Phase 7:**
   - Attacks 04, 06, 08 (syntax error), 14, 15, and 22 currently pass on the wrong failure reason. Pin exact expected diagnostic + location on every attack, verified with `--forge-index-facts` controls.

6. **Fix `docs/packages.md:28`** stale `contain` trap-policy default (contradicts `docs/reference.md:1243` `abort`).

---

## Tier 1 — Fold Cleanly Into Existing Phase 7 / Phase 8 Work

7. **Phase 7 `validate.grl` linear-arithmetic checking:**
   - Reject witness replay as a replacement for `validate.grl` (Blood's 97-LOC `witness.blood` checks arithmetic over solver-supplied facts and is off in production; Grail's `validate.grl` independently re-extracts premises from source, which caught 13/23 prover attacks and 11/11 `--forge-index-facts` cases).
   - Keep independent source/IR premise extraction in `validate.grl` (always ON); let the solver pass only **non-negative linear-combination multipliers**, and have `validate.grl` check the **overflow-checked weighted sum** fail-closed.
   - *Controls:* 13 stale-fact attacks + `--forge-index-facts` + 3 forged-multiplier cases (negative multiplier, overflowing sum, multiplier for a non-existent fact) all rejected; `grail check` <= 5% ceiling.

8. **`assert a == b` prints both sides** on failure.

9. **S20 (`$test fn`) built as one binary per package** with trap isolation/restart so one trapping test doesn't abort the rest.
   - *Measured:* 60 tiny tests took `1.92 s` (8 jobs) as 60 binaries vs `0.21 s` in one Grail binary (matching Blood's `0.18 s`). Defer affected-test selection and result caching unless a real package's full run exceeds `2 s`.

10. **Fakeable grants + generic TLS (`io::Read` / `io::Write`):**
    - Add `io::Read` / `io::Write` interfaces preserving `Cancelled` and `TimedOut`; make `lib/tls.grl` generic over `T: io::Read + io::Write` (no duplicate I/O APIs) and add a DNS route on `authority`.
    - Put fakeable in-memory backends inside the `authority::` grant types (`MemFs`, fixed `Clock`, seeded `Random`, captured `Stdio`, `Env`) so signatures don't change.

11. **Library-level property shrinking, replay tokens, and distinct verification verdicts:**
    - Add shrinking and replay tokens in `lib/property` / `lib/verify` with distinct verdicts (`proved`, `bounded`, `sampled`, `violated`, `unknown`), replacing core-grammar `$action`/`$invariant`/`$witness` removed in Phase 8 (do not extend `grail sim`).

12. **Stdlib naming audit + tested `docs/defaults.md` + short `grail guide` cards:**
    - One-page naming table before 1.0 (`try_join`/`try_recv`, `bump::get`, `find_byte` length sentinel, `as_`/`to_`/`into_`/`from_`).
    - One-page `docs/defaults.md` where every row is backed by an automated test.
    - Short compiled `grail guide` cards built into the CLI (discoverability proof: `BitSet<E: Ordinal>` at `lib/bitset.grl:16` went unused across all 3 apps and was missed even by Neon in Round 1).

---

## Tier 2 — Post-Phase-9 / Reversible Experiments

13. **`mem::take` (and `types::take` in compiler) + `Default` for maps:**
    - Of 649 `replace` sites audited by Opus, `mem::take` covers 129 (`116` in `~/agent/borg` + `13` in `lib`) and `types::take` covers 182 in `compiler/` (311 total), avoiding the `--trap-policy=contain` + `Mutex::recover` soundness risk of Blood's Rule 8 empty-and-refill rule. Reopen Rule 8 only if the remaining 98 refill sites still read badly after `take`.
14. **Cross-struct `@for` for SoA (`soa.@f.push(row.@f)`) — reversible experiment:**
    - 82 Abundance files have functions pushing to 4+ parallel vectors. Prototype cross-struct `@for` on 5 of those files instead of adding a built-in `$derive(SoA)` macro; keep only if code shrinks meaningfully and `grail check` stays within 2%.
15. **`--emit-header` / header-sync check** (for `borg_client.h`'s 48 exports), **`task_scope` `race`/`first_ok`/`all` library helpers**, **MIR ownership verifier** (once MIR is the sole backend), and **`grail profile --compare`**.

---

## Explicit Rejects (Both Participants Agreed)
- **`needs` / `service` / `layer` / `provide` algebraic effect system** (21% of non-test functions in Blood's apps carry `needs`, up to 18 services on one function in `apps/bterm/main.blood:6166`; breaks Grail's separation between operation effects and retained authority; Grail's `borg/src` passes grants to only 2.4% of functions).
- **Body-inferred borrows across module boundaries** (body-only helper edits break callers).
- **Stateful per-function `.blood/` build store** (4.1 GB store; breaking Grail's 2 import cycles already gives 0.04 s unchanged / 0.43 s edit, and on 20 modules / 88K LOC Grail already beats Blood `0.28 s / 0.04 s` vs `0.94 s / 0.07 s`).
- **User-written `@deriver` AST macros** and **built-in `$derive(SoA)`**.
- **`Flags<E>`** (already exists as `BitSet<E: Ordinal>` in `lib/bitset.grl:16`), **prebuilt stdlib sysroot** (`0.82 s` cold / `0.09 s` cached), **`--state-type`** (`lib/reload` already has schema versioning).
- **Runtime-only contracts & `@budget`**, **silent narrowing** (`300 -> u8 = 44`), **unseeded default maps**, **lookups that clone**, **second-class closures**, **import-free global dot-paths**, and **unaudited in-repo crypto/TLS/UI**.
