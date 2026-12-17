# Simplifying contracts: name the relationship, not every input

Use the existing elision and inference rules. Keep the parts of a signature that tell a caller
what it may mutate, keep, consume or rely on. No new syntax, implicit cleanup or effect defaults.

## Ownership: what changed

Across two compiler snapshots, 4,063 headers in 24 modules had lifetime lists. Sixteen binders
weren't even mentioned in the signature after the list:
`ir::label_number<a, b, d>` used `&a [u8]` and `&d [u8]` but never `b`.

| Previous header | Replacement |
| --- | --- |
| `pub fn restore<a, b>(s: &a mut State, saved: &b State)` | `pub fn restore(s: &mut State, saved: &State)` |
| `fn trim<a>(s: &a [u8]) -> &a [u8]` | `fn trim(s: &[u8]) -> &[u8]` |
| `fn jfield<a, b>(v: &a Json, key: &b [u8]) -> &a Json` | `fn jfield<a>(v: &a Json, key: &[u8]) -> &a Json` |

- **4,059 headers without a borrowed result.** Each elided input gets a fresh lifetime. In
  `ownership::restore` the exclusive state and shared snapshot are still explicit. In 261 of these
  headers a name was repeated across inputs. We checked those separately: plain references, no
  nested or stored borrows, no result carrying the relationship. Independent input lifetimes
  suffice. Don't generalize this to a function storing one argument's borrow in another.
- **Three single-source results.** `machine::trim`, `asm_x86::name_of` and `pkg::jat` have only
  one reference input. The result still borrows it; elision doesn't copy a slice or extend a loan.
- **One ambiguous result.** In `pkg::jfield` a temporary key can die before the returned field.
  Keep `a` on the JSON value and result only. Omitting both names is ambiguous; using one name
  for both inputs would needlessly tie the result to the key.

## Resources, generics and effects: what stays explicit

Three headers mix type and lifetime parameters. For example, `native.grl` can replace
`vec_set_borrowed<a, b, T>(dst: &a mut T[], src: &b T[])` with
`vec_set_borrowed<T>(dst: &mut T[], src: &T[])`. The inputs still agree on the element type;
this says nothing new about the unsafe pointer operations inside. There were no checked effect
attributes to shorten in the reviewed headers.

- **Consumption.** `fs::File: linear` needs a consuming operation. `file.close()` returns
  `Error!()`; replacing it with implicit scope cleanup would hide a failure and its timing.
  Conversely, `compiler/bindgen.grl` emits `impl Drop` for an explicitly specified owned pointer
  with a destructor. Keep that distinction rather than guessing a destructor from a name.
- **Generics.** `compiler/tests/generic_functions.grl` exercises both `identity(17)` and
  `identity<u64>(18)`. Prefer inference when an argument fixes the type. Keep `none<u8[]>()`
  where neither arguments nor context identify the payload. Keep `T: linear` when a forwarding
  helper must accept linear values: plain `T` allows dropping and is not interchangeable.
- **Effects.** In `@no_alloc fn apply(f: Fn(u64) -> u64, n: u64) -> u64`, the unbounded
  callable already inherits `no_alloc` for invocation **and** cleanup. Repeating
  `Fn<no_alloc, drop(no_alloc)>` buys nothing here. Keep the outer promise: removing it would
  stop checking future edits. Explicit callable bounds override inheritance; don't erase a
  difference between invocation and cleanup or infer a foreign guarantee from a call site.

## Migration and cost

Migrate one signature at a time, starting with unused names and independent inputs. Review the
result, borrowed fields, callbacks and writes through references before removing a shared name.
Keep names for ambiguous sources and stored borrows. Existing explicit spelling remains valid;
no caller rewrite is required. Recheck callers and regenerate source-derived interfaces as usual.

The two passes together remove 31,027 source bytes without changing bodies or line counts.
With `GRAIL_HOME` set to the repository root, `.work/simp/base` compiled each before/after pair
using the `compilerSources` order in `tools/native.mjs`, identical paths and `GRAIL_JOBS=2`.

| Isolated comparison | Headers | Bytes saved | x86-64 assembly (`cmp`) |
| --- | ---: | ---: | --- |
| First 19 modules, including ownership and backends | 1,466 | 11,810 | identical, 78,770,741 bytes |
| `native`, `cli`, `lexer`, `fmt`, `explain` | 2,597 | 19,217 | identical, 78,818,888 bytes |

The second snapshot includes other concurrent work. Compare **within** each pair only. No
generated-code cost appeared in either build. Single wall-clock pairs on a shared host (26.5 s
→ 27.3 s and 27.9 s → 17.9 s) do not establish a compile-time trend.

`compiler/tests/lifetime_elision.grl` ran and printed `7` twice. Focused checks rejected an
ambiguous result and a return from the wrong input (E0010), a leaked linear value (E6202), a
linear argument to plain `T` (E6201) and an allocating callback to `apply` (E6150). The forwarder with
explicit consumption (then `T: any`, now `T: linear`) and both spellings of `apply` with an
identity callback ran.
