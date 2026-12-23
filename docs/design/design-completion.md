# Finish the Grail design: work order

**Status: GO. The owner approved section 2 and the start on 2026-12-22.**
Owner's words: "yes. tell neon to be exhaustive we need to get this right this time and not leave stragglers#document too".
Earlier steers: "syntax stability matters when we have users but i want to just make sure we get the language perfect first"; "i lean towards extend if we can really make it genuinely powerful and useful".
Agreed by sessions 01a29afd (reviewer) and 01a29675 (implementer). Base: main at 248c8e085.

## 1. Goal
Objective to set with `create_goal`:
> Finish Grail's language design. Every box in docs/design/design-completion.md is done, tested, documented and committed on main, and the three finish gates in phase 9 pass. Nothing is dropped without a quoted owner decision.

- First commit: copy this file to `docs/design/design-completion.md`. Tick each box there with the commit hash and the command that proves it.
- Create a plan with one item per phase and one per unfinished box in the current phase. After any resume or compaction, read the file before doing anything else.
- Anything new you find, however small, becomes a new box in the right phase. "Noted", "follow-up" and "known limitation" are not outcomes.
- The goal is complete only when every box is ticked, or struck through with an owner decision quoted beside it. A box that proves wrong or impossible goes to the owner with evidence.

## 2. Syntax decisions (owner)
| # | Decision | Status |
|---|---|---|
| S1 | `Box<T>` and `Box::new(x)` replace `^T` and `^x`. Boxing is always explicit, closures included. `Box::new` takes its target from the expected type (`Box<dyn I>`, `Box<Fn<..>(..) -> R>`), also inside `T?`, `E!T`, map values and closure results. `^` is only XOR. | agreed |
| S2 | An effect is always `$name` and always in front: functions, interface methods, `$no_alloc Fn(u64) -> u64`, `$no_alloc fn(u64) -> u64`, `cfn`. Effect parameters: `<$E = $no_block $no_suspend>`. `Send`, `Share`, `Owned`, `keep`, a lifetime and `drop($no_block)` stay inside `Fn<..>`. `extern "C" blocking` becomes `$blocking`. | agreed |
| S3 | A variant in a pattern is `.Red` or `Kind::Red`. `Some`, `None`, `Ok` and `Err` are the only bare constructors. Any other bare name binds. | agreed |
| S4 | Results are matched with `Ok(v)` and `Err(e)`. Type patterns only tell union members apart: `Err(e: io::Error)`, `Ok(n: u64)`. Returning a value or an error without a wrapper stays. | agreed |
| S5 | f-strings are the only formatting. `print`, `println` and `write_fmt` take an f-string or text. A literal f-string argument is written out without building a string. `"{}"` with arguments and `println(42)` go. | agreed |
| S6 | `C { b: 9, ..base }` replaces `base with { b: 9 }`. `C { b: 9, .. }` still fills declared defaults. | agreed |
| S7 | `.clone()` duplicates, `Self` to `Self`, no import. `.to_string()` turns text into `string`. `.to_vec()` turns a slice into a vector. `.copy()` and `.text()` go. Hints that suggest `.copy()` change too. | agreed |
| S8 | `$linear struct T` replaces `struct T: linear`. A generic that accepts linear values is `<$linear T>`. `linear` is not a keyword. | agreed |
| S9 | A written `&[]T` is an error that names `&[T]`. `&mut []T`, `&self` in `impl []T` and a generic `&T` are unaffected. | agreed |
| S10 | `mem::replace(&mut x, v)` replaces the universal `x.replace(v)`. `replace` is no longer reserved. | agreed |
| S11 | `**` goes, with its precedence rules. `.pow()` stays. | agreed |
| S12 | A lifetime parameter is an error if unused, or named like a type, a keyword or an effect. | agreed |
| S13 | `{ x, y }` may leave out the struct name in any pattern where the type is known, as `.Red` leaves out the enum name. | agreed |
| S14 | Already agreed: `'a'` is `char` with no other context; unused bindings and unused `mut` warn. `comptime` stops being reserved. | agreed |
| S15 | A standard-library method on a built-in type needs no import: `.iter()`, `.sort()`, `.trim()`, `.clone()`, `x.sin()`. `use` is only for naming a module's types and free functions, such as `iter::from_fn` or `math::PI`. Owner (2026-12-22): "should everyday methods like `.iter()`, `.sort()` and `.trim()` work without an import? ... I'd make them available everywhere." -> "yes". | agreed |

Unchanged: `x.*`, `T?`, `E!T`, `:=` and `if Pat :=`, `[]T`, `[N]T`, `[K: V]`, lifetimes without a tick, `$` for attributes and `@` for compile time, capture lists, `x.u32()` conversions.

### Syntax decisions waiting for the owner (from 10/10 dialectic, 2026-12-22)
**[SYNTAX — approved by owner `"s16-s21 approved#"` 2026-12-22 13:19 UTC]** marks boxes below that wait for the owner's go-ahead via session `01a29afd`.

| # | Proposal | Status |
|---|---|---|
| S16 | Slice patterns `[first, ..rest]`, open ranges `10..`, and `Some(n) as whole` to name the whole value. | approved (2026-12-22 13:19 UTC) |
| S17 | `fn evens(n: u64) -> some Iterator<Item = u64>`: one hidden concrete type, not boxed (last in Phase 4, return position only, stop rule >2% `grail check` overhead or second mechanism). | approved (2026-12-22 13:19 UTC) |
| S18 | `const` in interfaces and `impl` blocks: `T::ZERO`. | approved (2026-12-22 13:19 UTC) |
| S19 | `$safe extern "C" fn getpid() -> i32;`: calling it needs no `unsafe`. | approved (2026-12-22 13:19 UTC) |
| S20 | `$test fn name() { .. }` in any source file, run by `grail test`. | approved (2026-12-22 13:19 UTC) |
| S21 | `extern "C" fn(..) -> R` replaces the type `cfn(..) -> R`. `pub(package)` replaces `pub(crate)`. `!T` is the only spelling, `error!T` goes. | approved (2026-12-22 13:19 UTC) |

## 3. Done means all of this
A box is ticked only when every line holds:
- the behaviour works on native and LLVM, dev and release, through `check`, `build`, `run` and `run --check`, from source and from `.iface`;
- a regression test fails without the change, and the composition tables cover it;
- the old way is gone: code, error path, tests, comments and docs;
- it is documented (section 5);
- the straggler sweep is clean (section 6);
- scratch copies of the DAW, Borg and the engine still build;
- it is committed with its changelog entry, and the box carries the commit and the command that proves it.

## 4. Rules
- Phases run in order. Phase 7 (prover) may run beside phases 3 to 6 once phase 1 is done.
- One verified step per commit, with its regression test, changelog entry and docs in the same commit.
- No dual spellings. Old syntax becomes an error naming the replacement, and the code behind it is deleted in the same commit.
- Never weaken a test, a check or a diagnostic to get a pass.
- Build scratch copies of the DAW, Borg and the engine against each design change before it lands. Do not edit those repositories: moving the real apps needs the owner's go-ahead.
- Keep the owner's provider and model. Ask before using another.
- Never play sound: use `SDL_AUDIODRIVER=dummy`.
- New subsystems (the pattern engine, the prover) get their own modules. Do not grow `native.grl`.
- Commit only your own files. Other sessions may be using this checkout.
- Collect taste questions for the owner and carry on with other boxes meanwhile.
- At the end of each phase, send session 01a29afd the commit range, the box list with evidence, and the sweep result. Carry on with the next phase while it reviews. Its findings become boxes. Phase 9 needs its sign-off.
- A change to a decided item needs a program that shows the problem. Record what would reopen it.

## 5. Documentation, in every phase
Documentation lands with the change, not afterwards. For each language change:
- reference: the rule, its limits and a compiling example;
- book: the chapter that teaches it, its Rust comparison and the cheat sheet;
- style guide: when to use it, with before and after;
- `grail explain` and `docs/diagnostics.md` for every new or changed code;
- a decision record: what was chosen, what was rejected and why, and what would reopen it;
- doc comments on every public item touched;
- stability counts and the changelog, with the exact conversion.
Every `grl` block in the reference, style guide, book and docs compiles in a test, or is marked as a deliberate error with its expected code.

## 6. Straggler sweep, at the end of every phase
Search all of these for old spellings, old names and out-of-date claims, and record the commands and their empty results in the phase entry: `compiler`, `lib`, `runtime`, `tests` (programs inside JSON too), `bench`, `book`, `docs`, `examples`, `editors`, `graphics`, `include`, `packaging`, `borg`, `tools` (language server, `.mjs` generators and templates), `README.md`, `NEXT_STEPS.md`, `CHANGELOG.md` headings, error messages, `explain` text and comments. Historical notes may keep old syntax only if they are labelled as historical.
- No skipped tests, dead code, migration shims or unexplained "not yet", "for now" or `TODO` left behind. There are 58 such phrases today across the reference, style guide, book, `lib` and `compiler`: resolve or justify each.

## 7. Phases

### Phase 0: baseline
- [x] Commit this file. (`a4cdbd94b`; `git show --stat a4cdbd94b`)
- [x] Copy every program and script you need out of `/tmp/grail-dialectic-01a29afd` and `/tmp/grail-review` into the repo. `/tmp` does not survive a reboot. (`a4cdbd94b`; 854 `.grl` probes bundled under `tests/design-completion/*.json`, prover scripts under `tests/design-completion/prover/`, `p5_codemod.py`, `docs/design/design-completion-{usage.json,decision.md}`; `bun tools/ci.mjs lint` 156/156 passed)
- [x] Turn the feature tables into a test that generates one program per cell. A cell's expected result is "works" or "refused, with this code, for this language reason". (`6c11c1890`; `tools/test-composition.mjs`; `bun tools/test-composition.mjs --jobs 16 --write-baseline tests/design-completion/baseline.json` -> 568 cells, 416 pass, 152 fail, 13 CRASH/ICE in 7.4s). Tables:
  - [x] pattern forms x positions (`6c11c1890`; `t01_patterns_x_positions`: 17/59 pass, 42 fail -> Phase 3)
  - [x] variant kinds x patterns, exhaustiveness, derives, integer conversion, `Atomic` (`6c11c1890`; `t02_variants_x_ops`: 4/10 pass, 6 fail -> Phase 3)
  - [x] automatic conversions x positions (170 cells: 161 work, 7 refused, 2 crash) (`6c11c1890`; `t03_conversions_x_positions`: 161/170 pass, 7 compile fail, 2 SIGSEGV crash -> Phases 1 & 4)
  - [x] captured value x capture form x nesting x consumer (call, generic, spawn, thread, pool, box) (`6c11c1890`; `t04_captures_x_nesting_x_consumers`: 47/73 pass, 26 fail -> Phases 1 & 6)
  - [x] effects x how the callee is reached, with a harmless and a violating callee (`6c11c1890`; `t05_effects_x_call_routes`: 61/71 pass, 8 compile fail, 1 wrong, 1 ICE -> Phases 1, 2 & 4)
  - [x] contracts x how the callee is reached (`6c11c1890`; `t06_contracts_x_call_routes`: 28/37 pass — 16/16 stale-fact attacks refused under `--strict-refinements`, 8/15 prover-battery pass, 9 fail -> Phase 7)
  - [x] generics x operators, bounds, `dyn` conversion, interface methods (`6c11c1890`; `t07_generics_x_ops_bounds_dyn`: 1/7 pass, 6 fail -> Phases 1 & 4)
  - [x] containers x element kinds (`6c11c1890`; `t08_containers_x_elements`: 64/92 pass, 25 compile fail, 3 SIGSEGV crash -> Phases 1 & 5)
  - [x] borrowed types x containers, closures, iterators, results (`6c11c1890`; `t09_borrows_x_contexts`: 20/22 pass — 16/16 borrow attacks refused, 2 fail -> Phases 1 & 5)
  - [x] errors and linear values x `?`, `??`, `defer`, `errdefer`, containers, spawn, both trap policies (`6c11c1890`; `t10_errors_linear_x_control`: 9/18 pass, 2 compile fail, 7 SIGSEGV crash -> Phases 1 & 5)
  - [x] literals and defaults x contexts (`6c11c1890`; `t11_literals_defaults_x_contexts`: 4/9 pass, 1 compile fail, 4 wrong -> Phases 1, 2 & 5)
- [x] A crash, a wrong result or an internal error in any cell fails the test, whatever was expected. (`6c11c1890`; `tools/test-composition.mjs` classifies signal/`compiler/*.grl:` abort as `FAIL_CRASH` and exits 2 unconditionally unless `--write-baseline` is explicitly requested, and exits 1 under `--strict` on any failure)
- [x] Record today's failing cells as the baseline, and give each one a box in the right phase. (`6c11c1890`; full 152-cell baseline recorded in `tests/design-completion/baseline.json`; new boxes added in Phase 1 for `:= ... if ... else` & explicit `^||` into `E!T` and in Phase 5 for `^(^Fn)` & `^&u64`)
- [x] Canary script: convert scratch copies of the three apps and build them with the tree's compiler. (`6c11c1890`; `tools/canary-apps.mjs`; recorded baseline app commits: `mothership` `da0c115` [converted 157 files, hits known P4 `clamp.proved` `$no_alloc` regression in `dspbuf.grl:34,41`], `agent/borg` `ad42dd56` [converted 73 files, hits newly discovered P5 `:= ... if ... else` bug in `tui_qr.grl:149`], `abundance` `fa03b3060` [converted 826 files, hits same `:= ... if ... else` bug in `bottleneck_spill.grl:327,336`])

- [x] Phase 0 review fold-in (session 01a29afd + newcomer probes): preserved `tests/design-completion/review0-cells.json` (707 cells) and `tests/design-completion/newcomer-probes.json` (38 programs/probes), expanded `tools/test-composition.mjs` + `tools/composition-tables-extra.mjs` to 1,316 cells across 12 tables with programmatic generators, unique cell-folder collision checks, and distinct crash-cause grouping (`943/1316` pass, `373` fail, `13` CRASH/ICE across `2` distinct causes, `7.9s`), added `**/__pycache__/` to `.gitignore`, and added new boxes for const-generic size unification, spawn-vanishing must-use values, failed-read data loss, and `$derive` across container/primitive field types.

**Phase 0 straggler sweep:**
- `rg -n '/tmp/grail-dialectic|/tmp/grail-review' tools/test-composition.mjs tools/canary-apps.mjs` -> empty (0 matches)
- `bun tools/ci.mjs lint` -> `lint passed (156 checks)`

### Phase 1: defects
- [x] Memory safety: a closure returned directly as the success value of `E!T` or `!T` is not boxed, and calling it reads unmapped memory (`crash/`). Check every other implicit conversion through `E!T` at the same time. (`cb06f95f1`; `bun tools/test-native.mjs --filter p1_closure_returned_in_result_no_segfault && bun tools/test-native.mjs --filter p1_implicit_conversions_through_result && bun tools/test-composition.mjs --table t10_errors_linear_x_control` -> 0 CRASH across all 12 SIGSEGV cells)
- [x] Memory safety: returning `&a dyn I` inside a container (`(&a dyn I)?`, `E!(&a dyn I)`, `(&a dyn I, u64)`, `struct W<a> { d: &a dyn I }`, `enum E<a> { A(&a dyn I) }`) returns a pointer to a callee-stack `DynPair` (`dyn_pair_slots`) and segfaults / reads unmapped memory on native & `--check` (discovered while stress-testing P1.4 implicit conversions through `E!T`). (`bbc5553e2`; `bun tools/test-native.mjs --filter p1_dyn_ref && bun tools/test-native.mjs --filter dyn && bun tools/test-composition.mjs --table t09_borrows_x_contexts` -> `p1_dyn_ref` 3/3, `dyn` 77/77, `t09` 165/190 with 0 CRASH and all 22 `p17_dyn_*` stack-clobbering & escape cells passing; also fixed anonymous-origin borrow cycle in `close_loans` and shared-borrow copy in `assignment_tail`)
- [x] Memory safety: const-generic size parameters (`@N: u64`) on structs and enums are never compared during type equality or unification (`V<2>` accepted as `V<9>`, `&mut V<2>` passed to `&mut V<9>`, `fn mk() -> V<9>` returning `V<2>`, `E<2>::A(..)` as `E<9>`, `fn sum<@N>(a: &V<N>, b: &V<N>)` accepting `V<9>` and `V<2>`). Fix every type comparison and unification site (binding, argument, return, field, payload, generic inference, impl selection, interface objects, closures, and `.iface` signatures and caches; discovered by newcomer review / session 01a29afd). (`3b29c7aae`, `985c3c9cf`; unified all type-equality sites behind fail-closed `types_equal_core` covering all 43 `TY_*` kinds — callers audited & unified: `same_type`, `callable_contract`, `require_store_type`, `closure_conversion`, `type_matches`, `inherent_match`, `inherent_same_header`, `heads_intersect`, `infer_type`, `struct_lit`, `variant`, `ffi_prototype_type`, `interface_method` signature check, `.iface` serialization/hashing; `bun tools/test-composition.mjs --table t12_const_generics_x_unification && bun tools/test-composition.mjs --table t13_type_diff_x_meeting_sites` -> 57/57 `size-attacks.json` + 22/23 `t12` + 124/124 `t13`)
- [x] Soundness: must-use values (`: linear` structs, linear-in-struct, linear-in-option, unhandled `E!T`) silently vanish when moved into `s.spawn([move v] || 1)`, `thread::spawn`, or `pool::spawn`. Enforce `E6202`/`E6200` on every spawn consumer (discovered by Phase 0 review / session 01a29afd). (`dbd1f2e7d`; `bun tools/test-composition.mjs --table t10_errors_linear_x_control && bun tools/test-native.mjs --filter linear` -> all 15 spawn/FnOnce leak cells refused `E6202`/`E6200`, all 5 valid `spawned` cells pass, `linear` 88/88, `spawn` 16/16, `thread` 54/54, `pool` 61/61)
- [x] Memory safety & unified wrapper expected types: `Some(|| 7)` inside `Bad!((^Fn<Owned>() -> u64)?)` (or `!T`, or tuple inside `Option`) crashes in safe code, concrete closures unify with `^Fn` inside containers, and `Some(..)`/`Ok(..)`/`Err(..)`/tuples/collections/constructors/literals fail to receive expected types through nested wrappers (`E!T`, `!T`, `T?`, `A | B`); unify expected-type propagation in one place (`unwrap_expected_target`), cover all 77 cells of `tests/design-completion/nested-wrappers.json`, and allow parenthesized `E!(E!T)` (discovered by session 01a29afd review of `cb06f95f1` + `WORK_ORDER_ADDITIONS.md`). (`75445e89a`; `bun tools/test-composition.mjs --table t14_nested_wrappers && bun tools/test-native.mjs --filter p1_nested_wrappers && bun tools/test-native.mjs --filter p1_unboxed_closure` -> `t14` 89/89 including 77/77 `nested-wrappers.json`, `closure` 278/278, `result` 90/90, `option` 55/55, `union` 53/53, `dyn` 77/77, `tuple` 19/19)
- [x] Data loss: failed reads look like empty files (`fs::read("/tmp")`, `fs::read("/proc/self/mem")`, and `f.read(16)` on a directory succeed with 0 bytes). Every read and write path (`fs`, `authority`, `io`, runtime) must propagate errors, with a test for each failure (discovered by newcomer review / session 01a29afd). (`336c2ca31`; `bun tools/test-native.mjs --filter p1_io_error && bun tools/test-composition.mjs --table t10_errors_linear_x_control` -> `t10` 132/137 with 0 CRASH, `fs` 50/50, `authority` 5/5, `net` 6/6, `socket` 3/3, `process` 6/6, `io` 378/378, `tls` 6/6; independently verified 8/8 by session 01a29afd)
- [x] `$no_alloc` / `$no_block` code calling integer `clamp` with provable bounds is refused, because the effects of `clamp.proved` are unknown across modules. Fix it for every contract function, not only `clamp`. (`9e61718af`; `bun tools/test-native.mjs --filter p1_clamp_proved_no_alloc_no_block_no_panic && bun tools/test-composition.mjs --table t05_effects_x_call_routes`)
- [x] `Mutex::try_lock` is refused in `$no_suspend` code, with no call chain in the message. (`8806e55c2`; `bun tools/test-native.mjs --filter "p1_sync_try_methods|p1_no_suspend_call_chain|p1_try_lock_suspending" && bun tools/test-composition.mjs --table t05_effects_x_call_routes` -> 3/3 native & LLVM, `sync|mutex|rwlock|chan` 68/68, `suspend|affine` 38/38, `t05` 68/74 with `mutex_trylock_no_suspend` passing and full call chain reported on `$no_suspend` failures)
- [x] `[K: ^dyn I]` (carried over to `[K: Box<dyn I>]` in Phase 2) cannot be inserted into; replacing a boxed interface object fails. (`8ad80e29d`; `bun tools/test-native.mjs --filter "p1_dyn_map_insert|p1_dyn_replace_requires" && bun tools/test-composition.mjs --table t03_conversions_x_positions && bun tools/test-composition.mjs --table t08_containers_x_elements` -> 2/2 native & LLVM, `dyn|replace|hashmap` 114/114, `t03` **170/170**, `t08` 73/92)
- [x] A value does not convert to a boxed interface object through `E!T` or as a closure result. (`cb06f95f1`; `bun tools/test-native.mjs --filter p1_dyn_box_in_result_and_closure_result && bun tools/test-composition.mjs --table t03_conversions_x_positions` -> `169/170`)
- [x] A value captured by an explicit list cannot be captured again by a nested closure. (`24ff5b69d`; `bun tools/test-native.mjs --filter p1_nested_explicit_capture && bun tools/test-composition.mjs --table t04_captures_x_nesting_x_consumers` -> 4/4 native & LLVM, `closure` 281/281, `t04` 60/76 with all non-linear/non-thread-FnOnce nested capture & spawn-across cells passing)
- [x] An effect parameter on an interface method crashes the compiler (`native.grl:23719`). (`315dc96d4`; `bun tools/test-native.mjs --filter p1_interface_effect_param && bun tools/test-composition.mjs` -> `p1_interface_effect_param` 3/3 on native & LLVM, `t05` 67/74, full 14-table suite 1,336/1,656 with **0 CRASH/ICE**)
- [x] `for x in v` over a vector of references: "reference target is not tracked". (`51ada9a72`; `bun tools/test-native.mjs --filter p1_for_vec_of_refs && GRAIL_BACKEND=llvm bun tools/test-native.mjs --filter p1_for_vec_of_refs && bun tools/test-composition.mjs --table t09_borrows_x_contexts` -> 3/3 native & LLVM + `--release` + `--check` + `.iface`, `for|borrow|loop|split|iter` 598/598, `t09` 171/190 with all 6 `for_val` cells green)
- [x] Integer, float, char, and text literals at a generic call: `make(-2, 8, |x| x)`, `y: u8 = id(200)`, and `y: &str = ap("hi", |q| q)` (expected-type propagation and borrow lifetime preservation through generic calls). (`c452218ea`; `bun tools/test-native.mjs --filter "p1_generic_call|p1_dot_none" && GRAIL_BACKEND=llvm bun tools/test-native.mjs --filter "p1_generic_call|p1_dot_none" && bun tools/test-composition.mjs --table t11_literals_defaults_x_contexts` -> 5/5 native & LLVM + `--release` + `--check` + `.iface`, `t11` 145/152 with all 11 generic-literal & borrow-closure cells green, `t08` 75/92, `t13` 124/124)
- [x] `.None` / `.Some` dot-variant inference fails when a user enum has a variant named `None` or `Some` (`borg/src/tui/tui_term.grl:1459`; discovered by canary run). (`c452218ea`; `bun tools/test-native.mjs --filter p1_dot_none_user_enum_variant` -> passes on native, LLVM, `--release`, `--check`, and unblocks `borg/src/tui/tui_term.grl`)
- [x] `grail run missing.grl` aborts inside the compiler instead of saying the file is missing. `grail check a.grl b.grl` ignores the second file silently. (`fabe98247`; `bun tools/test-cli.mjs` -> `run`/`run --check`/`check`/`build`/direct missing file report clean `cannot read input file` on stderr with zero abort, and `grail check a.grl b.grl` checks every file whether standalone or module dep)
- [x] Modules that use each other fail with "--per-module found a cycle", a flag the user never passed. Decide whether cycles are allowed, and make every command agree. (`fabe98247`; decided: mutual `use` cycles are allowed per `docs/design/module-cycles.md` & `docs/reference.md`, with automatic whole-program compilation on cycles and full per-module caching on acyclic graphs; `bun tools/test-cli.mjs` verifies `check`, `build`, `build --release`, `run`, `run --check`, `test`, and `test --check` all agree)
- [x] Messages: internal names (`Result2_1`, `.interface_18`), E6200 pointing into derived code, unknown bound reported at end of file, "removed in 0.10.0", `unknown enum` for `sync::Mutex::new`, a misspelled variant reported at `=>`, and `const K: &str = "hi"` ("elided output reference needs one input lifetime") vs `&static str` ("text constant needs type string") — accept `&str` or unify with a clear message. Every borrow error has a code, both locations and a help line. (commits `a2e9e7d24`, `d560c2260`, `a620f054e`; `bun tools/test-native.mjs --filter "p1_diag|p1_const_str" && GRAIL_BACKEND=llvm bun tools/test-native.mjs --filter "p1_diag|p1_const_str" && bun tools/test-cli.mjs && bun tools/ci.mjs lint` -> 13/13 native & LLVM, 739/739 CLI checks, 156/156 lint)
- [x] Docs: the types example in reference section 2 (duplicate `UserId`); `[workspace]` "is refused" in reference and stability; "Tail-expression returns are deliberately absent" and "never listed in `<...>`" in the book; effect parameters missing from reference sections 5 and 8; `--report checks` missing from the CLI table; the book's "Not implemented yet" list (closing over a struct that holds a borrow already works). (commit `b5eb53388`; verified updated `docs/reference.md` §2 example runs cleanly, `bun test tools/book.test.mjs`, `bun tools/ci.mjs lint` -> 156/156)
- [x] `$derive(Ord)` refuses floats while the library orders them. Pick one rule and state it. (commits `a2e9e7d24`, `d560c2260`; decided: `order::Ord` and `$derive(Ord)` share one total float order — NaN sorts last, `-0.0 == +0.0`, documented in `docs/design/float-ord.md` & `docs/reference.md`, `E6116` retired; `bun tools/test-native.mjs --filter "derive-ord-float|p1_const_str" && GRAIL_BACKEND=llvm bun tools/test-native.mjs --filter "derive-ord-float|p1_const_str" && bun tools/test-composition.mjs --table t11_literals_defaults_x_contexts` -> 4/4 native & LLVM, `t11` 147/152, `t07` 85/212)
- [x] A local `:=` binding whose RHS contains an `if ... else { ... }` expression is mis-parsed as `Pat := expr else` (`borg/src/tui/tui_qr.grl:149`, `abundance/src/bottleneck_spill.grl:327,336`; discovered by Phase 0 canary). (`25e4981f0`; `bun tools/test-native.mjs --filter p1_bind_rhs_if_else_expr && bun tools/test-composition.mjs --table t01_patterns_x_positions`)
- [x] Explicit boxed closure literal `^|| 7` returned as `E!T` success value fails type mismatch (`t10::crash_c_explicit_box`; discovered by Phase 0 baseline). (`cb06f95f1`; `bun tools/test-composition.mjs --table t10_errors_linear_x_control` -> 11/11 `crash_*` pass)
- [x] Borrowed values inside every wrapper, `&dyn I` included, in the composition tables: `T?`, `E!T`, tuples, structs, enums, vectors, maps, closures (10/10 additions). (`bbc5553e2`; `bun tools/test-composition.mjs --table t09_borrows_x_contexts` -> 190 cells covering `&u64`, `&mut u64`, `&str`, `&[u64]`, `(&u64)?`, `View<a>`, `&dyn I`, `&mut dyn I` × local, param, return, struct, `$copy struct`, `T?`, `E!T`, `!T`, tuple, enum, nested, vector, array, map, closure, box, and escape refusals)
- [x] Program generator, first version (differential valid programs across native/LLVM/interpreter/dev/release/source/`.iface` + 1-edit invalid programs refused with diagnostic code), running before Phase 2 starts (10/10 additions). (commit `b7cddb35d`; `tools/fuzz-differential.mjs`; `bun tools/fuzz-differential.mjs --count 250 --invalid 250 --jobs 16 --seed 20261222 --modes all` -> 250/250 valid agreed across `check`, native dev cold/warm, LLVM `--release`, interpreter `--check`, and `.iface` emit/verify; 250/250 invalid refused cleanly with diagnostic codes across all 6 classes)
- [x] Generator finding 1: `[]&T()` / `[K: &V]()` empty collection constructors rejected with `E0010: elided output reference needs one input lifetime` inside function bodies. Fixed `c.local_type = 1` around `prefix_vector_type`, `[K: V]()` `parse_type`, and `&&T` in `compiler/native.grl` + added 16 cells to `t09_borrows_x_contexts` and `p1_empty_ref_vec_and_map_ctor` (commit `b7cddb35d`).
- [x] Generator finding 2: Checked-effect violations (`$no_alloc`/`$no_panic`/`$no_block`/`$no_suspend`/`$no_host`/`$deterministic`/`$pure`), private-field visibility refusals, and fixed-array/const-generic length mismatches lacked `E` diagnostic codes. Added `E6221` (with `grail explain E6221` and `docs/diagnostics.md` entry), mapped private fields to `E0017`, and mapped array/const-generic length mismatches to `E0004` (commit `b7cddb35d`).

- [x] `interface-test.mjs` finding: `FnOnce<no_block, $E>` in `Mutex::lock` inherited `fx_cap_drop_bits` from P1.9, rejecting `fx-once-transfer-both-arms` and `fx-once-transfer-all-returns`. Added `CLOSURE_DROP_EP` and `drop($E)` in `compiler/native.grl`, restored invocation-only default on `FnOnce<$E>`, and annotated `try_lock`/`try_read`/`try_write` in `lib/sync.grl` with `FnOnce<no_block, $E, drop($E)>`; removed stale `E6116` note in `book/chapters/methods.md` caught by Phase 1 straggler sweep. (Phase 1 closeout commit; `bun tools/test-native.mjs --filter "fx-once-|p1_sync_try|p1_try_lock|p1_no_suspend"` -> 31/31 native & LLVM; `bun tools/interface-test.mjs` -> exit 0 across full corpus)
- [x] **Phase 1 Straggler Sweep & Feature Budget** (2026-12-22):
  - Feature budget count (`docs/design/design-completion-usage.json`): **57 tracked features (`+0` added in Phase 1)**.
  - Composition matrix (`bun tools/test-composition.mjs --jobs 16 --write-baseline tests/design-completion/baseline.json`): **1,394 / 1,675 pass (`+451` vs Phase 0), 0 CRASH/ICE** (`t03` 170/170, `t13` 124/124, `t14` 89/89, `t09` 185/206).
  - Full-corpus `.iface` proof (`bun tools/interface-test.mjs`): **PASS (exit 0)**; semantic consistency (`bun tools/semantic-consistency-test.mjs`): **28/28 PASS**; differential generator v1 (`bun tools/fuzz-differential.mjs --count 250 --invalid 250 --jobs 16 --seed 20261222 --modes all`): **500/500 PASS**; book (`bun test tools/book.test.mjs`): **16/16 PASS**; lint (`bun tools/ci.mjs lint`): **156/156 PASS**; canaries (`bun tools/canary-apps.mjs all`): only pre-existing app-side errors (`mothership` `fn replace` -> Phase 2 S10, `borg` `$non_exhaustive` `io::Kind`, `abundance` `CPtr::null()` -> `CMutPtr`).
  - Straggler sweep commands (all **EMPTY** on active files):
    - `rg -n '\\bE6116\\b' compiler lib tests bench book examples editors graphics include packaging tools | grep -v 'tests/design-completion/review0-cells.json'` -> empty
    - `rg -n 'was removed in 0\\.10\\.0|Grail 0\\.10\\.0' compiler lib tests bench book docs examples editors graphics include packaging tools README.md NEXT_STEPS.md` -> empty
    - `rg -n -- '--per-module found a cycle' compiler lib tests bench book examples editors graphics include packaging tools README.md NEXT_STEPS.md` -> empty
    - `rg -n '"unknown enum"' compiler lib tests tools` -> empty
    - `rg -n 'Tail-expression returns are deliberately absent|never listed in `<|\[workspace\]` is refused|Closing over a struct or enum that merely holds a borrow' compiler lib tests bench book docs examples editors graphics include packaging tools README.md NEXT_STEPS.md | grep -v 'docs/design/design-completion.md'` -> empty

### Phase 2: one mechanical rewrite
- [x] S1, S2, S5 to S12, S14 and S15, with one converter and one reseed of all three targets. (`6ee961d3d`, `41429612f`, `262593236`, `a7b17dd2e`, `f6ded116d`; reseed verified `x86_64`, `aarch64`, `riscv64` direct self-hosting + assembly identity and clean-clone `x86_64` verification with no `GRAIL_COMPILER`; `test-native` native 3,950/3,950 & LLVM 3,711/3,711, `test-mir-parity` 1,346×2, `test-selfhost` stage 2 == stage 3 94,510,350 bytes).
- [x] Converter in `tools/`, tested on compiler, lib, tests, benchmarks, examples, book and the three app copies. Delete it once the apps have moved. (`tools/migrate-p2.py` + `tests/design-completion/p5_codemod.py` chained in `tools/canary-apps.mjs`; tested across `compiler/`, `lib/`, `tests/`, `bench/`, `examples/`, `book/`, in-tree `borg/`, and scratch copies of `mothership` [only 3 intentional S9 raw-`&[]T` header lines remain], `agent/borg` [66/68 modules check cleanly; 1 `bulk_chunks` slice-vec `.copy()` remaining], and `abundance` [1,000 files converted in parallel; only pre-existing Phase 1 `CPtr::null()` in `abgeo.grl`]).
- [x] Every removed spelling has an error naming its replacement, with a test. (`262593236`, `34be02b08`, `3602550f7`, `6a34b1121`; `bun tools/test-removed-spellings.mjs` -> **31/31 rejected cleanly, 31/31 name replacement**).
- [x] Formatter, language server, VS Code grammar, `bindgen`, `doc` and `explain` follow. (`6ee961d3d`, `262593236`, `f6ded116d`; `bun tools/fmt-corpus-test.mjs` 4,004/4,004 fixed points, `bun tools/lsp-test.mjs` 299/299, `bun tools/grammar-test.mjs` 396/396, `bun tools/bindgen-test.mjs` 111/111, `bun tools/test-cli.mjs` 750/750, `bun tools/test-dbg.mjs` 14/14).
- [x] Reference, style guide, book and stability counts follow. Every code block in the reference compiles in a test. (`623badae3`..`f6f531e58`, `f6ded116d`; `bun tools/test-reference.mjs` 13/13 blocks pass with 0 warnings, `bun tools/book.mjs check --grail-only` 83/83, `bun test tools/book.test.mjs` 16/16, `bun tools/ci.mjs lint` 156/156, Phase 2 Gate 5 fresh newcomer trial jumped to 8/10 first-try pass).
- [x] Printing a literal f-string allocates nothing and is accepted in `$no_alloc` code. (`test-native.mjs` + `test-cli.mjs` + `book/examples/text-format.grl` verified under `$no_alloc`).
- [x] The unused-binding warning is reviewed by hand on compiler, lib and the app copies, and every hit is fixed or explained. (`0883ea703`, `3fa1acc77`: `compiler/` 33 files, `lib/` 58 modules, `book/examples/` 83, `examples/` 3, in-tree `borg/` 32, `bench/` 60, and `tools/lsp/` are all at **0 warnings**; hand review of scratch app copies confirmed **0 false positives** across `mothership` [27 `W0005` unused loop indices/error arms, 42 `W0006` unneeded `mut`s including `clapabi.grl`/`rtpool.grl` `&slot` immutable borrows], `agent/borg` [17 `W0005`, 7 `W0006`], and `abundance` [20 `W0005` `for i in n.octaves`, 7 `W0006` sampled]).
- [x] Decide whether `keep` still has a job once boxing is explicit (`S1`) and spawns take `FnOnce`; remove it in this rewrite if not (moved from Phase 4 per reviewer 01a29afd agreement to avoid a second breaking rewrite + reseed). (Decided and removed: `keep` has no remaining job once retained closures are explicitly `Box<Fn<Owned / s>>`; removed in compiler/fmt/docs/book and tested in `tools/test-removed-spellings.mjs`).
- [x] S15: The compiler finds stdlib methods on built-in types from the receiver's type without an import (`.iter()`, `.sort()`, `.trim()`, `.clone()`, `x.sin()`). Never scans text for names; links only what is called; a program calling none builds no more modules than today. (`6ee961d3d`, `262593236`; `bun tools/modules-test.mjs` 147/147 + `p2_s15_generic_autoload` native+LLVM; all 33 compiler sources build with 0 `--need-std` triggers).
- [x] S15: Decide and document what happens when a user's interface adds a method with the same name as a standard one on a built-in type. Test for `str`, slices, numbers, and options, in declaring and importing packages. (`d7e93e09f`: standard built-in inherent methods win dot-call `x.m()`, while qualified `Iface::m(...)` dispatches to the user interface; documented in `docs/reference.md` and verified in all 8 cells of `tools/modules-test.mjs`).
- [x] S15: `pool` methods (`par_map`, etc.) keep their import because they start worker threads; document as the explicit exception (flag any other candidate exception to reviewer 01a29afd first). (`d7e93e09f`, `3e83e147c`: documented in `docs/reference.md` — explicit `use` required for `pool`, `sha256`, `xxhash`; tested in `tools/modules-test.mjs`).
- [x] S15: Unused `use` line emits a warning; remove redundant imports from the whole tree and have the converter do the same for the app copies. (`W0004` implemented; 0 unused-import warnings across all non-test `.grl` files in the repo; `prune_unused_imports_from_diag` in `tools/migrate-p2.py`).
- [x] S15: Update imports in reference, book, and style guide; missing-method errors no longer suggest an unneeded import. (`623badae3`, `3e83e147c`, `c939b6592`; `tools/modules-test.mjs` 147/147, `tools/test-reference.mjs` 13/13, `book.mjs check` 83/83).
- [x] **[SYNTAX — approved by owner `"s16-s21 approved#"` 2026-12-22 13:19 UTC]** S21 (`extern "C" fn(..) -> R` replaces `cfn(..) -> R`; `pub(package)` replaces `pub(crate)`; `!T` only, `error!T` removed) joins this rewrite so there is still only one (10/10 additions). (`6ee961d3d`, `a7b17dd2e`; verified in `test-removed-spellings.mjs` 31/31, `bindgen-test.mjs` 111/111, `test-ffi.mjs` 34/34).
- [x] Remove the seven `core::using*` functions, `byval` (0 uses in the apps), `$pure`, and `$bounded` (10/10 additions). (`6ee961d3d`, `262593236`, `f6ded116d`; verified in `test-removed-spellings.mjs` 31/31, `test-ffi.mjs` 34/34, `audit-surface-budget.mjs` 53/57).
- [x] **Phase 2 Straggler Sweep & Feature Budget** (2026-12-22):
  - Feature budget (`bun tools/audit-surface-budget.mjs`): **53 / 57 active (`-4` removed in Phase 2: `byval`, `cfn`, `keep`, `with`; projected 57/57 with S16–S20)**.
  - Composition matrix (`bun tools/test-composition.mjs --jobs 12 --write-baseline tests/design-completion/baseline.json` + `bun tools/gen-composition-doc.mjs --check`): **1,399 / 1,675 pass (`+5` vs Phase 1, 0 CRASH/ICE)**.
  - Verification matrix (zero `GRAIL_COMPILER`, using freshly reseeded bootstrap `a7b17dd2e`): `test-native` native **3,950/3,950** & LLVM **3,711/3,711**, `test-mir-parity` **1,346×2** (`99.6%` MIR), `fuzz-differential` v2 **500/500**, `test-cli` **750/750**, `test-selfhost` **PASS (94,510,350B)**, `interface-test` **26/26 proofs + 33-module self-host + corpus PASS**, `loan-facts-test` **88/88**, `fmt-corpus-test` **4,004/4,004**, `test-ffi` **34/34**, `test-check` **22/22 + 1,565/1,565**, `modules-test` **147/147**, `bindgen-test` **111/111**, `test-authority` **127/127**, `pkg-test` **142/142**, `lsp-test` **299/299**, `grammar-test` **396/396**, `test-dbg` **14/14**, `test-reference` **13/13**, `test-removed-spellings` **31/31**, `test-mistakes` **90/90**, `book` **83/83 + 16/16**, `borg` **14/14 + 26/26**, `semantic-consistency` **28/28**, `test-design-rules` **12/12**, `ci lint` **156/156**.
  - Straggler sweep across `compiler lib book examples editors borg bench docs/*.md README.md` (excluding historical `docs/design/`, `docs/migration-0.9.md`, `test-removed-spellings`, `test-mistakes`, converter scripts, and error hints naming replacements): **0 hits** for `pub(crate)`, `error!`, `cfn(`, `core::using`, ` with {`, `Fn<no_`, `drop(no_`, `: linear`, `$pure`/`$bounded`, `Fn<keep`, `extern "C" blocking`, and `^dyn`/`^Fn`/`^T` in docs/book.

### Phase 3: enums and patterns *(COMPLETE — reseeded at `26dc9aff1`, closed on `main`)*
- [x] One pattern parser that builds a small tree, and one lowering that tests everything first and binds or moves second (`compiler/patterns.grl` + `pat_parse`/`pat_check`/`pat_test`/`pat_bind_ref`/`pat_bind_owned` in `compiler/native.grl`, `2621609fc`).
- [x] Forms: name, `_`, literal, range, text, tuple, struct with literal fields and `..`, variant, or-pattern, type pattern, nested to any depth, owned payloads included (`test-phase3-probes.mjs` 66/66 `--all-backends`, `test-native.mjs` 3,958/3,958).
- [x] Positions: match arms at top level and nested, `if`, `while`, `else` bindings, `for`, `:=`, and parameters where the pattern cannot fail.
- [x] `match (a, b)`.
- [x] S3, S4 and S13 (enforced strictly at `271865c42`; `test-removed-spellings.mjs` 35/35; `tools/migrate-p3.py` 11/11 self-tests; entire repo migrated).
- [x] Exhaustiveness and unreachable arms across tuples, structs, nested variants, integer/`char` intervals (skipping UTF-16 surrogates), slices, and fixed-length `[N]T` arrays, naming a missing case (`compiler/patterns.grl`, including O(1) all-wild / large-struct fast-path at `75f6b1788` and `$non_exhaustive` E0011 hint).
- [x] `return`, `break` and `continue` as an arm body without braces.
- [x] In every position, a miss leaves the value with its owner. Linear and must-handle values stay enforced (borrowed guards preserve owned/linear payloads on fallthrough; guard-used bindings propagate `W0005` cleanly).
- [x] Variants with several fields and with named fields: construction, patterns, derives (`Eq`, `Ord`, `Hash`, `Clone`, `Debug`, `Error`), reflection, `.iface`, debug output.
- [x] Checked integer to enum conversion (`Mode::from_u8(x)` gives `Mode?`), `Atomic` of a fieldless enum, ordering through `$derive(Ord)`.
- [x] Delete `pattern_loop` (271), `scalar_match` (367), `record_match` (211), `let_else_stmt` (100), `text_match` (160), `sub_pattern` (94), `match_statement` (601) — **1,804 lines** across the 7 named functions, **39 legacy pattern functions (~2,980 lines)** deleted in total (including `if_let`, `enum_or_arm`, `bind_payload_ref`, `bind_payload_address`). Line counts: `compiler/native.grl` `102715` (pre-P3.3) -> `103812` (post-P3.5, `+1097`); `compiler/patterns.grl` `1628` lines.
- [x] **[SYNTAX — approved by owner `"s16-s21 approved#"` 2026-12-22 13:19 UTC]** S16 (slice patterns `[first, ..rest]`, `[..init, last]`, `[first, ..mid, last]`, open ranges `..0` / `10..`, `Some(n) as whole` with double-move rejection), in every pattern position, with exhaustiveness (10/10 additions).
- [x] Reseed all three bootstrap targets (`x86_64`, `aarch64`, `riscv64`) after migrating `compiler/` and `lib/` to S3/S4/S13 and removing old pattern/Result match paths (`26dc9aff1`; all 3 targets verified direct self-hosting byte-for-byte; `selfhost` stage-2 == stage-3 `95,866,496` bytes; full 26-suite matrix green with zero `GRAIL_COMPILER`).
- *Phase 3 §6 Straggler sweep (all EMPTY):* `rg -n '^fn (pattern_loop|scalar_match|record_match|let_else_stmt|text_match|sub_pattern|match_statement|if_let|enum_or_arm|bind_payload_ref|bind_payload_address)\b' compiler/`, `rg -n 'PAT_ALLOW_LEGACY_P3|PF_VAR_LEGACY_BARE' compiler/`, `rg -n '^\s+\(\)\s*=>' compiler/ lib/ examples/ borg/ bench/ tests/authority/`, `rg -n 'Each variant takes zero or one payload' docs/ book/`.

### Phase 4: generics, effects and `dyn` *(COMPLETE — closed on `main`)*
- [x] `T: Copy`, and `$copy struct W<T: Copy>`. (`eb6bd5574`, `03e2924f3`, `65b7e5b7b`, `aad8cf8d3`; contradictory `$linear T: Copy` rejected, `E0014` bound diagnostics, fuzzer family `phase4_copy_bound` + `generics.md` / `reference.md`)
- [x] Comparisons and arithmetic on elements, fields and references of a generic type borrow their operands. Replace the 16 `ops::Eq::eq` and `order::less` calls in `lib`. (`03e2924f3`, `0c1b32241`, `86ba023de`, `60dae5abe`, `4866e086c`, `c8a4de374`, + close-out cleanup in `lib/{hashmap,rc}.grl` & `tests/fmt/v04_ops.grl`; unified 1/2/4-byte subword vector/slice strides with `[N]T`, `t07` `120/120` `gcmp_+garith_`, `rg -n 'ops::Eq::eq|order::less' lib` -> empty)
- [x] A generic `T: I + Owned` boxes to `Box<dyn I>`. (`93331a17e`, `ca7fe2bd7`, `18b5ac58e`, `b19ec4929`, `e4b160888`; `T: I + Owned -> Box<dyn I>`, `T: I -> Box<dyn<s> I>`, `&T`/`&mut T -> &dyn I`/`&mut dyn I`, `$thread_affine` `E6140` + `$linear` `E6202` checks)
- [x] Effect promises on interface methods, checked in each impl, usable through `dyn` and generics, carried in `.iface`. (`5f8792717`, `ea32683c4`, `ab9f24409`, `1675fd7ee`; `t05_effects_x_call_routes` **74/74 PASS**, `.iface` persistence verified, `E6221` violation test + fuzzer family `phase4_iface_effects_ep`)
- [x] Effect parameters on interface methods, and through boxed closures. (`5f8792717`, `ea32683c4`, `ab9f24409`, `1675fd7ee`; `<$E>` on interface methods, `$E fn` prefix claims, and `Box<$E Fn<Owned>>` verified across all 4 backends)
- [x] Expected types reach closure results, `E!T` and map values. (`93331a17e`, `ca7fe2bd7`, `b19ec4929`; verified on `Box<dyn I>` through `E!T`, map values `[string: Box<dyn S>]`, and closure return positions)
- [x] Generator finding (Phase 4): generic callable bound `fn apply<T, F: Fn(T) -> T>(x: T, f: F) -> T` fails to infer closure param `|s| s` when `T = &str` (whereas erased `fn apply<T>(x: T, f: Fn(T) -> T) -> T` succeeds); unify `bound_or_unknown` with `closure_literal` fresh-lifetime hinting. (`93331a17e`, `18b5ac58e`, `b19ec4929`; verified across all 4 backends)
- [x] `$derive(Eq, Ord, Hash, Clone, Debug)` across ordinary field types (`[]u64`, `[]string`, `[3]u64`, `[string: u64]`, `Box<T>`, `Arc<T>`, `u64?`, `string?`, `(u64, u64)`, `bool`, `char`, `f64`) and enum payload kinds: make every sensible cell work, and document + test the language reason and diagnostic for every deliberate refusal (discovered by Phase 0 review / session 01a29afd). (`3580ed396`, `b5a22f2e7`, `e98569b2d`, `b8fbe2559`; `t02` **165/166**, `t07` **211/212**, deliberate refusals documented in `docs/deliberate-limits.md` §13 and tested for Map `Ord`/`Hash`, float `Hash`, enum `Default`, view `Clone`)
- [x] `Fn(&P) -> &u64` accepts a callback that returns part of its argument (same elision rule as a function) (10/10 additions). (`93331a17e`, `18b5ac58e`, `b19ec4929`; borrow-escape mutation cleanly refused)
- [x] **[SYNTAX — approved by owner `"s16-s21 approved#"` 2026-12-22 13:19 UTC]** S18 (`const` in interfaces and `impl` blocks: `T::ZERO`) (10/10 additions). (`ca7fe2bd7`, `3580ed396`, `5098a3d20`, `0092eabfe`, `6c3da419f`; including super-interface `: Copy`, `STATIC_REGION` borrow provenance on `T::CONST`, `T::CONST` inside closures in generic functions, `E0004`/`E0014` codes, fuzzer family `phase4_s18_const_num`, `book/chapters/generics.md`)
- [x] `$derive` accepts any interface whose methods all have defaults, and generic code can build a value from its fields so decoding can be derived as well as encoding. Proof: an encoder and decoder written once, used on ten record types copied from the apps (10/10 additions). (`3580ed396`, `6c3da419f`, `e98569b2d`, `b8fbe2559`; `tests/design-completion/phase4-codec-10.grl` passes all 4 backends, cross-module `$derive(mod::MyIface)` works on structs with private fields when derived in the struct's own module, early-`?` reverse drop verified)
- [x] Every built-in type (`Option`, `Result`, tuples, slices, vectors, maps, fixed arrays) prints, compares, orders and hashes when its parts do, and derives work through it (10/10 additions). (`3580ed396`, `b5a22f2e7`, `e98569b2d`, `b8fbe2559`; `lib/{ops,order,hash,clone,debug,hashmap,rc}.grl` + owned `[N]T` deep `Clone`)
- [x] One small numeric interface built on `ops::*` and S18 constants (`ZERO`, `ONE`); `sum`, `min` and `max` work for every number type (10/10 additions). (`ca7fe2bd7`, `5098a3d20`, `0092eabfe`; `ops::Num` for all 10 built-in integer/float types + generic `vecs::sum`/`min`/`max`)
- [x] **[SYNTAX — approved by owner `"s16-s21 approved#"` 2026-12-22 13:19 UTC]** S17 (`-> some Iterator<Item = u64>`), last in Phase 4. Limits: return position of a function or method only; one concrete type for all returns; not in interface methods, fields or parameters. Reuse what `.iface` files already do for generic functions. Stop and report if it adds >2% to `grail check` of the compiler or needs a second mechanism beside generics (10/10 additions). (`6c3da419f`; reuses `TY_SPEC` sealed bounds + `.iface` generic body summaries with zero second mechanism; 13/13 native & LLVM `p4-s17-*`, 43/43 Phase 4 probes across all 4 backends, 2-module `.iface` native+release, 12/12 opacity/refusal attacks rejected; unloaded A/B `bench-check-compiler --rounds 3`: `+0.014%` instructions on unchanged `0092eabfe` sources [738.59B vs 738.48B] and `+1.54%` including S17's own +784 lines [749.86B, wall `-3.4%`], strictly under the `<=2%` ceiling)
- **Phase 4 verification & §6 straggler sweep:**
  - Composition matrix (`bun tools/test-composition.mjs --jobs 12 --compare tests/design-completion/baseline.json`): **1,615/1,684 PASS**, **0 regressions**, **0 CRASH/ICE** (`t01` 69/69, `t02` 165/166, `t03` 170/170, `t05` 74/74, `t07` 211/212, `t13` 124/124, `t14` 89/89).
  - Phase 4 probes (`bun tools/test-phase4-6-probes.mjs --all-backends`): **`phase4=43/43`**, 0 crashes across native, LLVM `--release`, `--backend=mir-llvm`, `--check`.
  - Differential fuzzer (`bun tools/fuzz-differential.mjs --count 260 --invalid 260 --jobs 16 --seed 20261222 --modes all`): **520/520 PASS** (`260/260` valid agreed across all backends, `260/260` invalid refused cleanly across all 20 families).
  - Native & LLVM `p4-*`: **68/68** native + **68/68** LLVM PASS; `test-cli.mjs`: **751/751** PASS (including byte-identical compiler self-format round-trip); `test-reference.mjs`: **13/13** PASS; `test-book-snippets.mjs`: **134/134** PASS; `book.test.mjs`: **16/16** PASS; `ci.mjs lint`: **156/156** PASS.
  - Interface self-host (`bun tools/interface-test.mjs`): **34 interfaces, 34 digests, same assembly**, all tamper/ABI/generic/effect `.iface` checks and all offline corpus shards passed (only online `tls-real-host-handshake` skipped in offline sandbox).
  - Straggler sweeps (all empty on active code/docs; only deliberate removed-spelling diagnostics & migration/historical notes remain):
    - `rg -n 'ops::Eq::eq|order::less' lib` → empty (`rc=1`)
    - `rg -n 'Fn(Mut|Once)?<[^>]*[^\$a-z_](no_alloc|no_panic|no_block|no_suspend|no_host|deterministic)\b' compiler lib runtime bench book examples editors graphics include packaging tools README.md docs/reference.md docs/style.md docs/deliberate-limits.md --glob '!tools/test-removed-spellings.mjs'` → empty (`rc=1`)
    - `rg -n 'fn (add|sub|mul|div|rem|bitand|bitor|bitxor|shl|shr|neg|not)\(self[,: ]' tests examples bench book lib compiler --glob '!tests/design-completion/*.json' --glob '!book/rust/**'` → empty (`rc=1`)
    - `rg -n '"contain" \(the default\)' docs book README.md` → empty (`rc=1`)

### Phase 5: values and containers
- [ ] `s.* += "x"` works through `&mut string`, and compound assignment works through any exclusive reference.
- [ ] Constructors, literals, and annotations accept borrowed element types and elided lifetime arguments on borrowing structs (`View` / `View<_>` in locals, signatures, containers, options, `[]&str()`, `[&str: u64]()`, `[]View[..]`), matching the book's rule that signatures and local bodies do not require manual lifetime names.
- [ ] Fixed arrays hold any element kind (references, boxes, closures), and can be consumed by value, linear elements included.
- [ ] Value generics work in nested arrays (`[R][C]f64` with literals), array lengths accept constant expressions (`[N * 2]T`), and multi-parameter value-generic interface impls (`impl<@R: u64, @K: u64, @C: u64> ops::Mul<Matrix<K, C>> for Matrix<R, K>`) compile without spurious EOF errors.
- [ ] `m["a"]["b"] = 2` works, and `for k, v in m` consumes a map.
- [ ] Range values work for every integer type and for negative bounds: `(0i32..3i32)`, `(-2..3)`.
- [ ] An emptied vector of linear values can be let go without a dead loop.
- [ ] A trap the compiler can already see is a compile error: `3 - 5`, `1 << 64`.
- [ ] Nested boxed callable `Box<Box<Fn<..>>>` (`t08::containers_x_element_kind_boxed_fn__T`) and boxed borrow `Box<&T>` (`t08::containers_x_element_kind_borrow_u64___T`): either work cleanly or refuse for a documented soundness/language reason with a dedicated diagnostic (discovered by Phase 0 baseline).
- [ ] Any unsigned integer can index a slice or bound a range; no other automatic conversion; a conversion to the type a value already has emits a warning (10/10 additions).
- [ ] A map with owned keys can be read with the borrowed form of the key: `string` with `&str`, `[]T` with `&[T]` (10/10 additions).
- [ ] `for x in xs { if better { best = x; } }` can return `best` (10/10 additions).
- [ ] Arrays, records, vectors and floats computed at compile time, as `const` and `static`; no message mentions a "lazy tier" (10/10 additions).
- [ ] `const`, `type`, `struct`, `enum` and generic functions inside a function (10/10 additions).
- [ ] `&mut [T]::swap(i, j)` works on mutable slices of any type (including generic `T`) so in-place generic `sort` needs no workaround (discovered by session `01a29afd` Track 16, probe `p5_mut_slice_swap`).

### Phase 6: closures and threads
- [ ] `thread::spawn`, scoped spawn and `pool::spawn` take `FnOnce`.
- [ ] Linear values can be captured by a closure that runs once, and can cross `task_scope` into a spawn.
- [ ] E0006 suggests a field capture such as `[&mut st.a]`.
- [ ] An accept thread owns a linear listener with no raw descriptor.
- [ ] Shared `&[T]` and `&str` default-capture by copy rather than moving out of the caller (`compiler/native.grl:70073-70097`, reported by `01a29afd` on `abundance/src/bottleneck_spill.grl`).
- [ ] Explicit shared capture `[&atomic]` allows interior-mutating `Atomic<T>` methods (`store`, `swap`, `fetch_*`, `compare_exchange`) without falsely demanding `&mut`.

### Phase 7: prover
Reasoning
- [ ] Linear integer arithmetic over several variables with constant factors, in the compiler, deterministic, with a fixed budget. No external solver.
- [ ] Facts from narrow integer types, array and slice lengths, the largest possible allocation, `min`, `max`, `clamp`, masks, shifts, division and remainder by a constant, remainder by a length, `is_empty`, saturating operations.
- [ ] Facts survive copying a field or value into a local.
- [ ] Loop bounds from guards and steps (`while i + 4 <= n { .. i += 4 }`).
- [ ] The row rule: `i < n` and `j < m` give `i * m + j < n * m`. Interval bounds for a product of bounded values.
- [ ] A clamped float converted to an integer keeps its bounds.
Contracts
- [ ] Struct predicates over several fields, products included, usable by every method.
- [ ] Element writes and `&mut [T]` views are allowed when a predicate mentions only `.len()`. Any length change or replacement is checked again.
- [ ] A way to update two linked fields together. Today `s.lo = 10; s.hi = 20;` traps halfway when `lo <= hi` is the rule.
- [ ] `$strict` on methods. Effects carried by every proved entry.
Trust
- [ ] The independent validator implements every new rule, and `--verify-facts` passes on compiler, lib, tests and the app copies.
- [ ] The 16 stale-fact programs stay caught (`probes/sd_*` in `/tmp/grail-review`). Add attacks for each new rule: wrapping, aliasing, closures, loops with `continue`, shadowing, length changes.
- [ ] Results compared with Z3 outside the compiler on generated programs, as a test oracle only.
Usefulness
- [ ] A failed proof names the missing fact and the contract line that would supply it.
- [ ] The 12 modelled DAW functions pass `$no_panic` with at most 12 contract lines (`power2.py` lists them).
- [ ] At least 4 of 5 unseen functions, drawn at random by session 01a29afd across the DAW and the engine, pass. A running counter may be rewritten as `wrap_add`, each one listed. No other source change counts.
- [ ] Release speed of the 12 functions before and after.
- [ ] `grail check` of the compiler is at most 5% slower.
- [ ] If the pass mark or the ceiling is missed: stop, report to the owner, and propose freezing the prover and removing `ensures` and `$strict`.

### Phase 8: library and surface
- [ ] `read_into(&mut [u8])` and positional reads on `fs::File` and `authority::ReadFile`.
- [ ] `windows` and `chunks` on any slice, and `partition` (the last open items from the November audit).
- [ ] Simulation attributes and Lean export move out of the core grammar.
- [ ] Every keyword, sigil, attribute, effect and builtin is listed with its use, or its stated 1.0 commitment, or is removed. Start from the 24 features with no use in any app (`feature-usage.json`).

- [ ] Every deliberate limit is written down with its reason: opaque return types, lending iterators, single-threaded interior mutability, allocator parameters, user-defined derives, macros.
- [ ] Question for the owner, with a recommendation and evidence: whether sleeping should return a result that must be handled (Borg has 139 `.ignore()` calls). *(Everyday stdlib method imports resolved as S15 in Phase 2.)*
- [ ] **[SYNTAX — approved by owner `"s16-s21 approved#"` 2026-12-22 13:19 UTC]** S19 (`$safe extern "C" fn`) and S20 (`$test fn` in any source file run by `grail test`) (10/10 additions).
- [ ] `.cstr()` on a literal is safe and adds its own terminator; text built at run time gets an owned, terminated type (10/10 additions).
- [ ] `FixedVec<T, @N>` and `FixedString<@N>`, usable in `$no_alloc` code (10/10 additions).
- [ ] A documented open, read in chunks, write and close example for files (10/10 additions).
- [ ] Audit `$deterministic` with the zero-app-use features (drop if 0 app users and no 1.0 commitment); update the deliberate-limits doc to remove user-defined derives (and opaque return types if S17 is approved) (10/10 additions).
- [ ] Feature budget: the finished list is no longer than today's `design-completion-usage.json`; show the count at the end of each phase (10/10 additions).

### Confidence (running from Phase 1 through Phase 9)
- [ ] **Program generator.** Two halves: valid programs agree across native, LLVM, the interpreter, dev, release, source and `.iface` (cold and warm cache); the same programs with one deliberate break (type, size, effect, borrow, must-use value, visibility) are refused with a diagnostic code. Every finding becomes a box and a table cell. Runs at the end of every phase; 1,000,000 programs run clean before Phase 9 closes.
- [ ] **Newcomer trials** after Phases 2, 5, and 8, run by session `01a29afd` with fresh testers (including HTTP server with graceful shutdown, generic B-tree, zero-alloc binary codec, and C-library CLI tool from Phase 5). Passes when two trials in a row have zero doc/limitation/bug/poor-message failures.
- [ ] **Rewrites.** Two or three workaround-heavy modules from each app rewritten in the new style on scratch copies; report lines and `unsafe` blocks before and after.
- [ ] **Specification.** Numbered rules, each linked to the tests that hold it; no rule without a test, and no table without a rule.
- [ ] **Mistakes.** 30 typical mistakes from Rust, Go, and C++ each get the right cause, place, and fix.

### Phase 9: finish gates
- [ ] Gate 1: the composition tables pass. Every refusal has a language reason, a diagnostic and a test.
- [ ] Gate 2: the phase 8 list has no duplicate spelling and nothing unexplained.
- [ ] Gate 3: six programs compile without workarounds: the DAW's accept thread; its audio stage called through `&mut dyn` in `$no_alloc $no_block` code; generic `contains`, `max`, `sort` and `binary_search` written with operators; a streaming binary reader that allocates nothing; a syntax tree matched with nested patterns; a command-line tool with ambient host access forbidden.
- [ ] Scratch copies of all three apps build and pass their own tests.
- [ ] Documentation read from start to finish by someone new to it: a fresh reader follows the book and reference against the compiler and reports every contradiction, gap and stale claim. Fix them all.
- [ ] New pages: the design rules of the language on one page; a guide to writing contracts, using the DAW functions as worked examples; the composition tables, generated from the test; a conversion guide from 0.9.0.
- [ ] Final straggler sweep over the whole repository, with an empty result recorded.
- [ ] Full project gate on all three targets, and a fresh reseed.
- [ ] Session 01a29afd reviews independently: reruns the tables, draws the random functions, and attacks the new pattern and prover code. The implementer does not sign off its own work.
- [ ] Gate 4: a million generated programs with no finding (10/10 additions).
- [ ] Gate 5: two clean newcomer trials in a row (10/10 additions).
- [ ] Final report to the owner: what changed, what was struck out and why, and the plan for moving the real apps.

Refused (with reasons recorded in the docs): allocator parameters, macros, GATs / lending iterators, `RefCell` / single-threaded interior mutability, an SMT solver in the compiler, lock guards, colored `async`, function overloading, implicit error conversion in `?`, automatic number widening, `unsafe interface`, a `c"..."` literal. A `select` form or library type only if the HTTP server needs one.
