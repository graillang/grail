# Gate 5 Newcomer Trial — Phase 8, trial 2 (`dab11c679`)

*Run by session `01a29afd` on 2026-12-24 against `main` `dab11c679` (compiler build `e61494a5`), after all 11
trial-1 items landed. Same protocol, tasks and grader as trial 1 (`newcomer-trial-phase8-t1.md`); four new
testers (`newcomer-p8-t2-*`) in `/tmp/newcomer-p8-t2/`, reading only `book/` and `docs/` (no `docs/design/`).*

## Trial-1 fixes spot-checked first (all hold)
`(b[0] as u32)` gets the no-`as` hint; `std::process::exit` points to `use process;`; an un-imported `Ord` bound
says "lives in `order`"; `_ => {}` on a must-handle result suggests `Err(_) => {}`; `fmt --check` shows the
differing lines; `grail fmt --help` exits 0; progress counters count once (`[1/4]..[4/4]`).

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS (4 routes + graceful exit 0) | 1 | 2 | 1 | 1 | 5 |
| generic_btree | PASS (native + `--release`) | 1 | 1 | 0 | 0 | 2 |
| zero_alloc_codec | PASS (native + `--release`) | 1 | 1 | 0 | 0 | 2 |
| clib_cli | PASS (2 data files + missing-file error) | 0 | 0 | 0 | 0 | **0** |
| **Total** | **4 / 4** | **3** | **4** | **1** | **1** | **9** |

Trial 1: 14 items. Trial 2: 9. **Not clean**; `clib_cli` is the first task with zero items. Trial 3 runs with
new testers after the items below are fixed (Gate 5 needs two clean trials in a row).

## Items
1. **bug (http_server), reproduced: a `[move a]` capture of an `Atomic` silently copies it and the original
   stays usable.** Only `Atomic` does this: `[move p]` of a plain struct and `b := a` of an `Atomic` are
   both refused with E0006, and a loop moving a `string` hits "loop backedge consumes entry storage".
   Repros (all compile and run, `e61494a5`):
   - `a := Atomic::new(1u64); f := [move a] || { a.store(5); }; f(); println(f"{a.load()}");` prints `1`.
   - `task_scope(|sc| -> u64 { c := Atomic::new(0u64); for i in 4u64 { sc.spawn([move c] || { c.fetch_add(1); }); } c.load() })`
     gives `0`.
   - `while !stop.load() { sc.spawn([move stop] || { stop.store(true); }); ... }` never ends (the tester's
     shutdown flag; 51 iterations until a guard broke it).
   The compiler's own help for item 4 suggests exactly this `move stop`. Wanted: `Atomic` moves like every
   other non-`$copy` type (E0006 / loop-backedge error), and the help suggests sharing it instead.
2. **limitation (http_server): a task spawned from a named helper can't borrow anything.**
   `fn serve(sc: &Scope, stop: &Atomic<bool>) { ... sc.spawn([move stream, &stop] ..) }` (or `copy stop`) →
   "a task may only borrow shared captures of the enclosing task_scope body". The concurrency chapter only
   shows inline bodies. Workaround: the accept loop written inline in `main`'s `task_scope` body.
3. **limitation (http_server): an explicit capture list on the `task_scope` closure** (`[move listener]`)
   turns every outer value into a body-local one, so the inner `sc.spawn([move stream, &stop] ..)` is refused;
   `copy flag` (a copied `&Atomic`) and `Listener?` + `.take()` failed too. Workaround: keep the listener
   outside and close it after `task_scope` returns (new connections wait in the backlog during the drain).
4. **poor-message (http_server): the "task may only borrow" error** points at the spawn's closing `});`, not the
   capture; its help suggests `move stop` (which hits item 1); in the `copy` cases there is no help; and the text
   calls a value body-local that was not created in the body.
5. **doc (http_server): `text.lines()` returns a vector (`[]str`), not an iterator.** `lines().next()` →
   "`[]str` has no method `next`"; the text chapter compares it to Rust's `&str` pieces without saying it is a vector.
6. **limitation (generic_btree): `order::Ord` does not imply `ops::Eq`** (now documented). The tester needed
   `K: order::Ord + ops::Eq` and `use ops;`; the message was good. The task asks for `K: order::Ord` with `==`;
   this stays a finding until the owner decides (`Ord: ops::Eq`, as in Rust, or keep the split).
7. **doc (generic_btree), confirmed: garbled paragraph in generics.md "Operators" (L175-178).** The new
   sentence "The two are separate interfaces: `order::Ord` does not imply `ops::Eq` ..." was pasted into the
   middle of another: "`order::Ord` (`<`, ...), The two are separate ... (`K: order::Ord + ops::Eq`). so generic
   code can compare ...".
8. **limitation (zero_alloc_codec): no `[0]u8`.** Documented in records-and-vectors.md L201, but the tester
   looked in the cheat sheet and bytes-and-text.md for an empty, non-allocating `&[u8]` and found nothing; used
   `one[..0]`. Wanted: the empty-slice idiom also in bytes-and-text.md / cheat sheet (or allow `&[]u8` literals
   that don't allocate, if they don't already).
9. **doc (zero_alloc_codec), confirmed: the byte-order helpers are undocumented** outside migration-0.9.md:
   `load_/store_ u16/u32/u64 _le/_be` on `[u8]` appear nowhere in the book, reference or bytes-and-text.md, so
   the tester wrote shift-based `put_u32`/`get_u32` by hand.
