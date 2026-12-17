# Fewer choices without slower builds or programs

Applies to the next minor after 0.7.1. See the [reference](../reference.md),
[style guide](../style.md), [contracts](simplify-contracts.md) and
[library migration](simplify-library.md). The [performance report](simplify-speed.md) gives
paired build, run and check times with reproduction commands. This is a decision record, not a
second grammar.

## Review rule

Show a real call site before and after, including the common case and the hard case.
If two forms have the same contract, cost, failure behavior and useful contexts, prefer one.
If they differ, state the difference in one sentence. Don't add punctuation to save a few
letters or a keyword for something the compiler can unambiguously infer. Prefer an existing
construct or library operation to a language feature. For a removal, document a mechanical
migration and test wrong as well as right spellings.

**Build time and execution time are independent requirements.** For front-end changes compare
uncached checking and compilation on the same hardware, sources and options; for code generation
or library changes compare real execution and results, including errors. Measure a representative
hot path, not just an empty program. Repeat with interleaved builds and report spread. Investigate
repeatable regressions before accepting a shorter spelling. Identical machine code is stronger
evidence than a small timing difference. Neither fast compilation nor a faster microbenchmark
pays for a regression in the other dimension.

## Decisions by surface

| Surface | Preferred form and real example | Alternative and decision |
| --- | --- | --- |
| Syntax | `Map.get` now reads `-> (&V)?`, like `Vec.get`. | Reject `&V?` rather than teach two equivalent return types or require `Option<&V>`. A reader can locate the optional without knowing prefix precedence. |
| Types | `(^Node)?` in `tests/interfaces/v04_syntax.grl` is an optional box. `^(Node?)` owns an optional. | These are different storage contracts. Use parentheses around the operand that would otherwise be ambiguous. Keep `u64?`, `u64[]` and `[3]f32` short. No new type or representation. |
| Ownership | Use `restore(s: &mut State, saved: &State)` in `compiler/ownership.grl`. | Names on independent borrows add no information. `pkg::jfield` still names which input supplies the output. Do not erase ties between stored borrows. |
| Errors | `fs::read_text` propagates `read(path)?` and matches decoding to add path information. | `??` deliberately loses the failure, so it cannot replace that match. Use `expect(reason)` for an invariant and `.ignore()` for intentional disposal, not interchangeable unwrap methods. |
| Resources | `lib/chan.grl` defers a counter decrement; `fs::File` requires consumption. | `Drop` destroys ordinary owned data; `linear` enforces resolution, `defer` schedules scope work, `errdefer` rolls back on error. Merging them would hide failure or run rollback on success. Traps do not unwind. |
| Generics | `identity(17)` in `compiler/tests/generic_functions.grl` needs no explicit argument. | Keep explicit arguments when they select a type, e.g. `none<u8[]>()`. A `T: linear` forwarder can carry obligations that a plain `T` may discard. Neither inference nor erasing a bound is universally correct. |
| Effects | An `@no_alloc` function taking `Fn(u64) -> u64` already constrains calling **and dropping** the callback. | Do not repeat matching bounds. `lib/sync.grl` requires `no_block` on a `read` callback, not on acquiring the lock. A voluntary yield keeps the lock held; require `no_suspend` separately to forbid the yield. |
| Control flow | `lib/reload.grl` uses `header_word(snapshot, 0) ?? return bad`. | Use `??` for one fallback, including a single early exit; `let … else` for patterns or a recovery block; `match` for distinct branches. Don't add a family of lazy/eager fallback methods. |
| Library | `Xxh3::new(seed)` constructs a streaming state. `sha256::digest(data)` hashes a complete input. | Remove exact constructor forwarders and the duplicate timestamp accessor. Keep one-shot operations: they eliminate a state-management protocol, not just a name. See the library audit for remaining live call sites. |
| Keywords and operators | `??` is always fallback, `(T?)?` nests types, `(x?)?` propagates twice. | Keep postfix `?` for one layer in types and expressions. Remove the second meaning of `??` from the type parser rather than introducing `try`, another keyword or a new operator. |

## Upgrading

Run `grail fmt` on a clean checkout and review the diff. It migrates recognizable declarations,
including parameters, returns and fields. Run `grail check` and group remaining complex or
generated types at their source. Old `&mut T?` becomes `(&mut T)?`, `&a T?` becomes `(&a T)?`,
`^T?` becomes `(^T)?`, and `T??` becomes `(T?)?`. Never globally replace `&x?`: in an
expression that still propagates before borrowing. Migrate [library aliases](simplify-library.md) by
receiver type. With `use bytes;`, change `bytes::find_byte(s, from, b)` to
`s.find_byte(from, b)`, `bytes::load_u64(s, at)` to `s.load_u64(at)`, and
`bytes::copy_back(&mut v, d, n)` to `v.copy_back(d, n)`. Rebuild generated interfaces
from source.
