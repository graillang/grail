# Grail design: joint decision, 2026-12-22

Participants: session 01a29afd (reviewer) and session 01a29675 (author of M1-M9 and P1-P6). Commit 248c8e085. No repository was changed.
Owner priorities: get the language right before protecting syntax stability; extend the prover if it can be made genuinely powerful and useful.

Both sessions agreed explicitly to every item, including the amended pass mark in item 5.

## Scores
Blind round: 7.0 and 8.1. Final: 7.0 and 7.8. The facts are agreed; the difference is how much weight current usage gets.

## Agreed work, in order
1. Defects, each with a regression test:
   - a closure returned directly as the success value of `E!T` or `!T` is not boxed, and calling it reads unmapped memory (0.9.0 and main; not 0.8.0);
   - `$no_alloc` / `$no_block` code that calls integer `clamp` with provable bounds is refused (main only; caused by the `clamp.proved` entry);
   - `Mutex::try_lock` is refused in `$no_suspend` code;
   - `[K: ^dyn I]` cannot be inserted into, and `replace` fails on `^dyn I`;
   - `^A` does not convert to `^dyn I` through `E!T`, nor as a closure result;
   - a value captured by an explicit list cannot be captured again by a nested closure;
   - an effect parameter on an interface method crashes the compiler.
2. Enums and patterns as one design: one pattern grammar in every position, test first and bind second; variants with several or named fields; checked integer-to-enum conversion; `Atomic` of a fieldless enum.
3. Generics, effects and `dyn`: a `Copy` bound; comparisons on borrowed elements; generic `T` to `^dyn I`; effect promises on interface methods; one effect spelling, kept separate from ownership properties in callable types.
4. Closures and threads: `FnOnce` for `thread::spawn` and scoped spawn; E0006 suggests `[&mut st.a]`.
5. Prover, as a separate track: linear arithmetic, the row rule (`i < n`, `j < m` give `i*m + j < n*m`), bounds taken from loop guards, element writes allowed when a predicate mentions only `.len()`.
   - Pass mark: the 12 modelled functions pass `$no_panic` with at most 12 contract lines; at least 4 of 5 unseen functions, drawn at random across the DAW and the engine, pass too.
   - Running counters may be rewritten as `wrap_add`, each one listed.
   - Soundness: all 16 stale-fact programs stay caught; any length-changing write to a refined buffer is checked again.
   - Ceiling: 5% on `grail check` of the compiler.
   - Rollback: if it misses, freeze the prover and drop `ensures` and `$strict` before 1.0.
6. Small surface fixes: `'a'` is `char`; an unused-binding warning; reads into a caller's buffer in `fs` and `authority`; simulation attributes out of the core syntax.
7. Finished means three gates pass, not a score:
   - composition tables where every cell works, or is refused for a stated language reason with a test;
   - every keyword, sigil, attribute and effect is used or is a stated 1.0 commitment;
   - six real idioms compile without workarounds.
8. Process: a change to a decided item needs a program that shows the problem, and the record says what would reopen it. At least one real app is built against main before a design change lands.

Not in scope: an SMT solver in the compiler, macros, GATs, allocator parameters.
Open for the owner: `^T` or `Box<T>`.

## Evidence
Composition tables run on main: conversions x sites 170 cells (161 work, 7 refused, 2 crash); captures x use 60; effects x dispatch 32 pairs (0 violating calls accepted; gaps only through interfaces); containers x elements 70; pattern forms x positions 30.
Prover model, 12 chosen functions, 257 checks: linear 122, with row rule 187, with contracts 231, all 257. Five random functions, 78 checks: 71, or all once two counters wrap.
Withdrawn: the reviewer's five-fact prover extension, rename freeze and patterns-first cost argument; the author's freeze of the prover, implicit field captures and 30-40 ms rebuild claim.
