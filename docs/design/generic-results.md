# Built-in `T?`, `F!S`, and `!T`

> **Historical record.** This note records the compiler, evidence or plans at the time it was written. Its syntax, APIs and status claims are not a description of Grail 1.0: current behaviour is in the [book](../../book/chapters/introduction.md), and the decisions are in the [foundations plan](foundations-plan.md).

Grail originally backed `T?` with a stdlib `result::Option<T>` enum in `lib/result.grl` alongside
`result::Result<T, E>`:

- **`T?` (`Some(v)` / `None`):** now synthesized directly by the compiler (`.option::Option`,
  matching `.union`, `.result`, `.outcome`, and `.infer`), so `T?` works with no stdlib dependency.
  Its combinators (`is_some`, `is_none`, `unwrap`, `unwrap_or`, `map`, `ok_or`) live directly in
  `impl<T> T?` inside `lib/core.grl`, and `lib/result.grl` has been removed completely.
- **Explicit results:** `F!S` (closed, including unparenthesized `F1 | F2!S`) and `!T` (inferred
  open error unions, see [inferred-errors.md](inferred-errors.md)).
