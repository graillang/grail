# Single optional (`T?`) and result (`S |? F`) forms

Grail originally experimented with public `result::Result<T, E>` and `result::Option<T>` enums
alongside `S |? F` and `T?`. Having two incompatible result types (`Result<T, E>` and `S |? F`)
and two spellings for optionals (`Option<T>` and `T?`) split APIs without adding capability.

The public surface is now unified:

- **Optionals:** `T?` (`Some(v)` / `None`), backed internally by `result::Option<T>` in
  `lib/result.grl` (hidden from external modules in `find_decl`, matching `hashmap::Map` behind
  `[K: V]`). Combinators on `T?`: `is_some`, `is_none`, `unwrap`, `unwrap_or`, `map`, and `ok_or`
  (returning `T |? E`).
- **Results:** `S |? F` (explicit result unions), with no separate public `result::Result<T, E>`
  enum.
- **Postfix `?`:** accepts only `T?` and explicit result unions (`S |? F`). Plain unions and
  custom enums must be handled with `match`.
