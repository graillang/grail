# Lending: concrete borrow and scoped callback vs GATs

**Decision:** do not add associated type families (`type Item<a>`, Rust GATs) to Grail yet. Use
three forms instead: a concrete borrowed result from `&mut self` (`fn next(&mut self) -> &[u8]?`), a
fixed lending interface for each item shape, and scoped callbacks. In this zero-copy example, GATs
add reuse: one consumer works for several borrowed item shapes. They do not add borrow precision.
Fix the callback freshness gap below before relying on scoped callbacks.

```sh
GRAIL=$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler \
GRAIL_HOME=$PWD GRAIL_JOBS=2 python3 research/experiments/foundations44/lending/run.py
```

**Requirements:** Python 3 standard library, the Grail compiler and stable `rustc` (tested with
1.98.0). `rustc +nightly -Zpolonius=next` is optional and skipped if absent. A run takes about 1 s
and writes scratch files only to a temporary directory.

`lending.grl` and `lending.rs` contain the same hex decoder. Each token is decoded into one reused
buffer. Items are views of that buffer: either the bytes, or a `key=value` split into two views.
Only these two valid programs are built and run, and they must print identical checksums. Each
block in `cases.grl` and `cases.rs` is appended to its program and **only type-checked**.

## Sample results (Grail 0.6.0, rustc 1.98.0; 18/18 outcomes as expected)

```text
run   grail  bytes 11829091549 | pairs 647905677 | find 235708600 | scoped 11829091549
run   rust   bytes 11829091549 | pairs 647905677 | find 235708600 | scoped 11829091549
check g_cb_escape_nolife  accepted UNSOUND accept
check g_cb_escape_life    rejected caught          fresh on every call
check g_method_sugar      rejected over-reject     captured writeback violates invariant lifetime
check r_find_concrete     rejected over-reject     E0499
  optional nightly polonius: accepted
UNSOUND accept: g_cb_escape_nolife, g_cb_alias_nolife
over-reject: g_method_sugar, r_find_concrete, r_find_gat
```

| Question | Grail 0.6.0 | Rust 1.98 |
| --- | --- | --- |
| Keep a lent item across the next call | rejected: `g_retain`, `g_retain_pair` | E0499: `r_retain` (GAT) |
| Return a lent item from a local decoder | E0010: `g_escape` | — |
| Let a scoped callback's argument escape | rejected if the callee declares a lifetime; **accepted** if it declares none (`*_nolife`); `R: Owned` also rejects it | rejected because of `for<'a>`: `r_cb_escape` |
| Return a lent item conditionally from a loop (NLL problem case 3) | `find_long` accepted; the variant that keeps an earlier item is rejected | E0499 in concrete and GAT code; Polonius accepts both |
| One generic consumer for two borrowed item shapes | not expressible: no `type Item<a>`; an ordinary associated type on `&a mut Hex` lends once (`g_assoc_once`) but cannot lend again generically (`g_assoc_twice`), so `pair_checksum` is written for one shape | one `checksum<L: Lending>` handles both |

What GATs buy is reuse of a few lines per item shape, plus future lending adaptors. They do not
reject any invalid program here that the concrete form misses. They cost new associated-family
syntax, `where Self: 'a` obligations, higher-ranked bounds and more interface checking, and they
do not solve problem case 3. This supports the existing plan in
`docs/design/complexity-reassessment.md`: a fixed `Lending` interface instead of general GATs.

**Grail defects found (repro cases are type-checked only):**

- The fresh-reference check for callable bounds does not run when the callee declares no lifetime
  parameter. With `scoped<R, F: Fn(&[u8]) -> R>` and `same(x)=x`, Grail accepts returning a view
  of a local, and replacing `d.buf` while that view is live. Adding an unused `s` rejects both.
- A generic interface call written as a method, `l.next_bytes()` with `L: LendBytes`, is refused
  when `L` has a lifetime. The qualified call `LendBytes::next_bytes(l)` is accepted.

## What would falsify this

- Any `UNEXPECTED` line, for example a compiler fix that changes these pinned outcomes. The table
  must then be reread.
- A real Grail library needs lending adaptors over two or more borrowed item shapes, and
  per-shape interfaces or callbacks either duplicate substantial code or lose a borrow relation.
- The callback gap remains after the declared-lifetime trigger is fixed, which would mean scoped
  callbacks need explicit higher-ranked syntax.
- An invalid variant on the concrete lending path is accepted, which would make `find_long`'s
  precision a hole.

## Limits of the evidence

The audit uses one example and one input, on Linux x86_64. It uses the released 0.6.0 binary,
which was not rebuilt from 2d7da2a1. Invalid cases are classified by a diagnostic substring and
are never executed. Zero-copy holds by type, but allocations and performance are not measured. The
`absent` result shows only that the parser has no GAT syntax. Higher-ranked bounds without GATs
are untested because Grail has no `for<a>` bounds. Rust GAT problems beyond one bounded family are
not exercised, including higher-ranked bounds on `L::Item<'a>` and `dyn` incompatibility.
