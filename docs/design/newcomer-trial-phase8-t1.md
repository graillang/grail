# Gate 5 Newcomer Trial — Phase 8, trial 1 (`912f781c1`)

*Run by session `01a29afd` on 2026-12-24 against `main` `912f781c1` (compiler build `93fb4b81`), per
`docs/design/design-completion.md` L323/L341.*

## Protocol
- Four fresh tester agents, one per task, using the session's own model
  (`newcomer-p8-t1-{http_server,generic_btree,zero_alloc_codec,clib_cli}`), each in an empty directory
  under `/tmp/newcomer-p8-t1/`.
- Readable material: a copy of `book/` and `docs/` (without `docs/design/`) at `/tmp/newcomer-p8-t1/reading`,
  plus a `grail` wrapper around the `912f781c1` compiler. Reading `compiler/`, `lib/`, `tests/`, `tools/`,
  `examples/`, the repository, other testers' folders and the web was forbidden.
- Tasks and wording: `tests/design-completion/newcomer-p5/tasks.json` (unchanged from Phase 5).
  `clib_cli` got only `mini_crc.h` and the prebuilt `libmini_crc.a`.
- Each tester ran `grail check --deny-warnings` and `grail fmt --check`; every solution was then graded by
  `tools/grade-newcomer-p5.mjs`.

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS (4 routes + graceful exit 0) | 1 | 1 | 0 | 1 | 3 |
| generic_btree | PASS (native + `--release`) | 1 | 1 | 0 | 2 | 4 |
| zero_alloc_codec | PASS (native + `--release`) | 0 | 2 | 0 | 3 | 5 |
| clib_cli | PASS (2 data files + missing-file error) | 0 | 0 | 1 | 1 | 2 |
| **Total** | **4 / 4** | **2** | **4** | **1** | **7** | **14** |

Phase 5 had 23 items; this trial has 14 (11 distinct after merging duplicates). **Not clean**: Gate 5 needs two
consecutive trials with zero items. Trial 2 runs with new testers after the items below are fixed.

## Items (each reproduced by `01a29afd` on `93fb4b81` unless marked)

1. **poor-message (3 of 4 testers): `grail fmt --check` says only `would reformat FILE`.** No line, no diff;
   `--json` replaces the whole file; `grail fmt --help` is refused (`unknown option --help`). Wanted: the first
   differing line(s) or a unified diff, and `--help` that exits 0.
2. **bug (cosmetic): `grail check`/`grail build` progress counters restart** (`[1/9]..[5/9]`, then
   `[ 1/12]..[ 7/12]`, then `[ 1/13]..[13/13]`, relisting runtime/core). The final line is right. Tester report only.
3. **limitation (http_server): no way to wake a pending `listener.accept` for graceful shutdown.**
   `scope.cancel()` would also cancel in-flight responses. Workaround: `accept(50)` in a loop polling a flag.
   Wanted: a documented pattern (close/cancel only the accept loop, or an accept that a shutdown signal wakes).
4. **doc (http_server): `socket` API incompletely described** — `socket::bind`'s full signature, `port()`
   (only in an example), what the third `bind` argument (`IPV6_V6ONLY`) means for an IPv4 address, the error
   `accept` returns on timeout, and the `net` section's `read(&mut stream, &mut buffer)` vs `socket`'s
   `stream.read(&mut buf, timeout_ms)`.
5. **limitation + doc (generic_btree): `K: order::Ord` does not allow `==`.** The message is now good
   (`E0014: K does not implement ops::Eq ... add the bound`), but the docs never say `Ord` excludes `Eq`, and
   the task (and Rust, where `Ord: Eq`) expects it. Decision needed: make `order::Ord` require `ops::Eq`
   (recommended; every `Ord` type in lib already has `Eq`) or state the split in generics.md and the cheat sheet.
6. **poor-message (generic_btree): a bound naming a module that is not imported.** `K: Ord + ops::Eq` without
   `use ops;` gives `unknown interface in generic bound: Eq` (and bare `Ord` gives `... : Ord`) with no
   "add `use ops;`" / "write `order::Ord`" help, unlike `module mem is not in scope ... add use mem;` in bodies.
   generics.md's "Without the import, the same bound is written `T: order::Ord`" also reads as if no import is needed.
7. **doc (generic_btree): `mem::replace` shown without `use mem;`** in the cheat sheet (L46) and ownership.md
   (L59, L105), next to the cheat-sheet line saying standard methods need no `use`. The compiler needs `use mem;`.
8. **poor-message (codec): `as` cast inside parentheses.** `(b[0] as u32) << 24` → `expected ')', found as`
   with no "Grail has no `as` cast; write `.u32()`" hint (the top-level form gets the hint per the tester;
   test-mistakes `rust_13_as_cast` covers only that form).
9. **poor-message (codec): `std::process::exit(1)` → `E0003 unknown type process in std`.** Calls a module a
   type and doesn't point to `process::exit` or `fn main() -> E!()`.
10. **limitation/poor-message (codec): `_ => {}` on a must-handle result** in `match f() { Ok(v) => .., _ => {} }`
    is refused with `E6200 result must be handled` at the `_`, with no "write `Err(_) => {}`" help, and only the
    first of four identical sites is reported.
11. **limitation (codec): no zero-length arrays** (`e: [0]u8 = []` → "an array length is a positive integer
    constant"). Documented; the tester needed an empty slice and used `one[0..0]`. Wanted: a documented empty
    slice idiom (or `[0]T`).

## Rest of the independent review at `912f781c1`
- Composition tables 2188/2188, 15 tables, 0 crashes (run with `TMPDIR` on the home disk: the tool keeps every
  cell's binary until it finishes and hits the per-user `/tmp` quota, `EDQUOT` at `test-composition.mjs:882` —
  cleaning each cell dir after it is graded would fix that).
- Gate 3 6/6; Phase 8 probes 34/34; Round-2 attacks 34/34; prover attacks 39/39 (+21 forged, B1.1 3/3);
  mistakes 90/90 with fix guidance.
- New attacks, all held: fn-pointer elision (`fn(&u64) -> &u64` result tied to its one input; escape from a
  scope or a function refused; two inputs refused); patterns through references (`match &o` blocks `o = None`,
  `match &v[..]` blocks `v.push`, `&mut` struct pattern writes through two fields, guards that mutate);
  Option-of-Drop dropped exactly once on every build since `94dcc66cd`; the closure-lifetime UAF family
  (8 variants) stays refused.
- L290 random functions: not redrawn. The Phase 7 Round-2 draw (1/5, `docs/design/phase7-unseen-draw.md`) was
  the last permitted attempt, and the stop rule is waiting on the owner; a third draw would be a retry.
- Mothership `flow.grl:287` stack overflow (L334), reduced: a ~132 KB struct returned by value into a binding in
  N disjoint blocks makes the frame grow ~264 KB per call (N=60 → 15,858,288 bytes, refused as over the 8 MiB
  task stack; N=200 → 52,860,848), with or without `--release`. Each call gets its own return slot plus its own
  binding slot, and dead block-scoped slots are never reused. Suggested fix: construct into the binding's slot and
  share slots across disjoint scopes. Repro: `struct Graph { scope: u64 = 0, nodes: [128]u64 = [0; 128],
  tape: [16384]f64 = [0.0; 16384] }`, `fn new(scope: u64) -> Graph { Graph { scope, .. } }`, then 60 copies of
  `{ g := new(i); s = s.wrap_add(g.scope); }` in `main`.
