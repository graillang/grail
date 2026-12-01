# Built-in `T?`, `S |? F`, and `!T`

Grail originally backed `T?` with a stdlib `result::Option<T>` enum in `lib/result.grl` alongside
`result::Result<T, E>`:

- **`T?` (`Some(v)` / `None`):** now synthesized directly by the compiler (`.option::Option`,
  matching `.union`, `.result`, `.outcome`, and `.infer`), so `T?` works with no stdlib dependency.
  Its combinators (`is_some`, `is_none`, `unwrap`, `unwrap_or`, `map`, `ok_or`) live directly in
  `impl<T> T?` inside `lib/core.grl`.
- **Seed-bootstrap bridge:** `lib/result.grl` currently holds only a 1-line `Option` stub (and
  `lib/core.grl` keeps `use result;` + `some`/`none`) solely so the checked-in bootstrap seed can
  compile `compilerSources`; the new compiler never uses them and rejects `result::Option` in user
  code. They can be deleted immediately after the next 3-target bootstrap reseed.
- **Explicit results:** `S |? F` (closed) and `!T` (inferred open error unions, see
  [inferred-errors.md](inferred-errors.md)).
