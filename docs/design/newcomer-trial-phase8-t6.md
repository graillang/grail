# Gate 5 Newcomer Trial — Phase 8, trial 6 (`82d6c3382`)

*Run by session `01a29afd` on 2026-12-24 against `main` `82d6c3382` (compiler build `4a748a43`), after the trial-5
fixes. Same protocol, tasks and grader; four new testers (`newcomer-p8-t6-*`) in `/tmp/newcomer-p8-t6/`.*

Spot-checked first: `B::<u64>::new()` now hints `Type<u64>::new()`; `.extend(..)` on `[]u8` hints `.append(slice)`.

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS | 1 | 0 | 1 | 0 | 2 |
| generic_btree | PASS | 1 | 1 | 0 | 0 | 2 |
| zero_alloc_codec | PASS | 0 | 1 | 0 | 0 | 1 |
| clib_cli | PASS | 0 | 1 | 0 | 1 | 2 |
| **Total** | **4 / 4** | **2** | **3** | **1** | **1** | **7** |

Trials 1-6: 14 / 9 / 8 / 7 / 5 / 7 items. **Not clean.** New testers keep finding a different handful of small
gaps; only `Ord`/`==` recurs every time.

## Items
1. **bug (http_server), reproduced: `lines.get(0) ?? ""` on `text.lines()` is refused** — `E0004 type mismatch
   ... expected &str, found str` (and `?? &""` → `expected &str, found &string`). The same `v.get(0) ?? ""` on a
   `["x"].to_vec()` vector compiles and prints `[x]`, and `v.get(5) ?? &0` on `[]u64` works. So the `[]str` that
   `lines()` returns types its `get` result differently from other `&str` vectors. Workaround: a `match`.
2. **doc (http_server): concurrency.md says an unprovable index in a task that owns a linear value gives W0003,**
   but under the default `--trap-policy=abort` there is no warning (only docs/reference.md says so). The tester's
   `text.lines()[0]` passed `check --deny-warnings` and one empty connection then aborted the whole server (exit 134).
3. **limitation (generic_btree): `order::Ord` does not include `ops::Eq`** — owner decision (6th tester in a row).
4. **doc (generic_btree): no list of vector methods with signatures** — `insert`/`remove` appear only in passing in
   records-and-vectors.md, without return types; the tester guessed `remove(i) -> T`.
5. **limitation → discoverability (zero_alloc_codec): Rust's `x.to_be_bytes()` / `from_be_bytes`.** The slice
   helpers `load_/store_ u32 _be` *are* documented (bytes-and-text.md L130, reference.md L174), but a tester
   searching for the Rust names finds nothing, and `to_be_bytes` gets a bare "has no method". Wanted: a cheat-sheet
   row and a hint naming `store_u32_be` / `load_u32_be`.
6. **poor-message (clib_cli): `return ok(());` in `fn main() -> !()`** → `E0002 unknown function ok in main`, with
   no hint that a `!()` function succeeds by reaching its end (or `return ();`).
7. **limitation (clib_cli): `grail bindgen` output** — `a0..a2` instead of the header's parameter names, and
   `CPtr, u64` / `CMutPtr` instead of `&[u8]` / `&mut MiniStats`, so the generated declarations need unsafe calls.
   (Documented since trial 3; the tester still wrote declarations by hand.)
