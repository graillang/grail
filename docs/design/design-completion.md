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

Unchanged: `x.*`, `T?`, `E!T`, `:=` and `if Pat :=`, `[]T`, `[N]T`, `[K: V]`, lifetimes without a tick, `$` for attributes and `@` for compile time, capture lists, `x.u32()` conversions.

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
- [ ] Commit this file.
- [ ] Copy every program and script you need out of `/tmp/grail-dialectic-01a29afd` and `/tmp/grail-review` into the repo. `/tmp` does not survive a reboot.
- [ ] Turn the feature tables into a test that generates one program per cell. A cell's expected result is "works" or "refused, with this code, for this language reason". Generators and programs to start from: `/tmp/grail-dialectic-01a29afd/matrix`, `matrix2`, `probes`. Tables:
  - [ ] pattern forms x positions
  - [ ] variant kinds x patterns, exhaustiveness, derives, integer conversion, `Atomic`
  - [ ] automatic conversions x positions (170 cells: 161 work, 7 refused, 2 crash)
  - [ ] captured value x capture form x nesting x consumer (call, generic, spawn, thread, pool, box)
  - [ ] effects x how the callee is reached, with a harmless and a violating callee
  - [ ] contracts x how the callee is reached
  - [ ] generics x operators, bounds, `dyn` conversion, interface methods
  - [ ] containers x element kinds
  - [ ] borrowed types x containers, closures, iterators, results
  - [ ] errors and linear values x `?`, `??`, `defer`, `errdefer`, containers, spawn, both trap policies
  - [ ] literals and defaults x contexts
- [ ] A crash, a wrong result or an internal error in any cell fails the test, whatever was expected.
- [ ] Record today's failing cells as the baseline, and give each one a box in the right phase.
- [ ] Canary script: convert scratch copies of the three apps and build them with the tree's compiler.

### Phase 1: defects
- [ ] Memory safety: a closure returned directly as the success value of `E!T` or `!T` is not boxed, and calling it reads unmapped memory (`crash/`). Check every other implicit conversion through `E!T` at the same time.
- [ ] `$no_alloc` / `$no_block` code calling integer `clamp` with provable bounds is refused, because the effects of `clamp.proved` are unknown across modules. Fix it for every contract function, not only `clamp`.
- [ ] `Mutex::try_lock` is refused in `$no_suspend` code, with no call chain in the message.
- [ ] `[K: Box<dyn I>]` cannot be inserted into; replacing a boxed interface object fails.
- [ ] A value does not convert to a boxed interface object through `E!T` or as a closure result.
- [ ] A value captured by an explicit list cannot be captured again by a nested closure.
- [ ] An effect parameter on an interface method crashes the compiler (`native.grl:23719`).
- [ ] `for x in v` over a vector of references: "reference target is not tracked".
- [ ] Integer literals at a generic call: `make(-2, 8, |x| x)`.
- [ ] `grail run missing.grl` aborts inside the compiler instead of saying the file is missing. `grail check a.grl b.grl` ignores the second file silently.
- [ ] Modules that use each other fail with "--per-module found a cycle", a flag the user never passed. Decide whether cycles are allowed, and make every command agree.
- [ ] Messages: internal names (`Result2_1`, `.interface_18`), E6200 pointing into derived code, unknown bound reported at end of file, "removed in 0.10.0", `unknown enum` for `sync::Mutex::new`, a misspelled variant reported at `=>`. Every borrow error has a code, both locations and a help line.
- [ ] Docs: the types example in reference section 2 (duplicate `UserId`); `[workspace]` "is refused" in reference and stability; "Tail-expression returns are deliberately absent" and "never listed in `<...>`" in the book; effect parameters missing from reference sections 5 and 8; `--report checks` missing from the CLI table; the book's "Not implemented yet" list (closing over a struct that holds a borrow already works).
- [ ] `$derive(Ord)` refuses floats while the library orders them. Pick one rule and state it.

### Phase 2: one mechanical rewrite
- [ ] S1, S2, S5 to S12 and S14, with one converter and one reseed of all three targets.
- [ ] Converter in `tools/`, tested on compiler, lib, tests, benchmarks, examples, book and the three app copies. Delete it once the apps have moved.
- [ ] Every removed spelling has an error naming its replacement, with a test.
- [ ] Formatter, language server, VS Code grammar, `bindgen`, `doc` and `explain` follow.
- [ ] Reference, style guide, book and stability counts follow. Every code block in the reference compiles in a test.
- [ ] Printing a literal f-string allocates nothing and is accepted in `$no_alloc` code.
- [ ] The unused-binding warning is reviewed by hand on compiler, lib and the app copies, and every hit is fixed or explained.

### Phase 3: enums and patterns
- [ ] One pattern parser that builds a small tree, and one lowering that tests everything first and binds or moves second.
- [ ] Forms: name, `_`, literal, range, text, tuple, struct with literal fields and `..`, variant, or-pattern, type pattern, nested to any depth, owned payloads included.
- [ ] Positions: match arms at top level and nested, `if`, `while`, `else` bindings, `for`, `:=`, and parameters where the pattern cannot fail.
- [ ] `match (a, b)`.
- [ ] S3, S4 and S13.
- [ ] Exhaustiveness and unreachable arms across tuples, structs and nested variants, naming a missing case.
- [ ] `return`, `break` and `continue` as an arm body without braces.
- [ ] In every position, a miss leaves the value with its owner. Linear and must-handle values stay enforced.
- [ ] Variants with several fields and with named fields: construction, patterns, derives, reflection, `.iface`, debug output.
- [ ] Checked integer to enum conversion (`Mode::from_u8(x)` gives `Mode?`), `Atomic` of a fieldless enum, ordering through `$derive(Ord)`.
- [ ] Delete `pattern_loop`, `scalar_match`, `record_match`, `let_else_stmt`, `text_match`, `sub_pattern` and the old `match_statement` paths. Report lines before and after.

### Phase 4: generics, effects and `dyn`
- [ ] `T: Copy`, and `$copy struct W<T: Copy>`.
- [ ] Comparisons and arithmetic on elements, fields and references of a generic type borrow their operands. Replace the 16 `ops::Eq::eq` and `order::less` calls in `lib`.
- [ ] A generic `T: I + Owned` boxes to `Box<dyn I>`.
- [ ] Effect promises on interface methods, checked in each impl, usable through `dyn` and generics, carried in `.iface`.
- [ ] Effect parameters on interface methods, and through boxed closures.
- [ ] Expected types reach closure results, `E!T` and map values.
- [ ] Decide whether `keep` still has a job once boxing is explicit and spawns take `FnOnce`. Remove it if not.

### Phase 5: values and containers
- [ ] `s.* += "x"` works through `&mut string`, and compound assignment works through any exclusive reference.
- [ ] Constructors and literals accept borrowed element types where an annotation does: `[]&str()`, `[&str: u64]()`, `[]View[..]`.
- [ ] Fixed arrays hold any element kind (references, boxes, closures), and can be consumed by value, linear elements included.
- [ ] Value generics work in nested arrays (`[R][C]f64` with literals), and array lengths accept constant expressions (`[N * 2]T`).
- [ ] `m["a"]["b"] = 2` works, and `for k, v in m` consumes a map.
- [ ] Range values work for every integer type and for negative bounds: `(0i32..3i32)`, `(-2..3)`.
- [ ] An emptied vector of linear values can be let go without a dead loop.
- [ ] A trap the compiler can already see is a compile error: `3 - 5`, `1 << 64`.

### Phase 6: closures and threads
- [ ] `thread::spawn`, scoped spawn and `pool::spawn` take `FnOnce`.
- [ ] Linear values can be captured by a closure that runs once, and can cross `task_scope` into a spawn.
- [ ] E0006 suggests a field capture such as `[&mut st.a]`.
- [ ] An accept thread owns a linear listener with no raw descriptor.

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
- [ ] Questions for the owner, with a recommendation and evidence for each: whether everyday methods such as `.iter()`, `.sort()` and `.trim()` should need an import; whether sleeping should return a result that must be handled (Borg has 139 `.ignore()` calls).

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
- [ ] Final report to the owner: what changed, what was struck out and why, and the plan for moving the real apps.

Not in scope: an SMT solver in the compiler, macros, GATs, allocator parameters.
