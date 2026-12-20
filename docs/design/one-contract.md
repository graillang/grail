# One idiom per contract

A useful test for adding a feature: **can a caller say what would change if they
used the other spelling?** Ownership, possible exits, result type, allocation and
scheduling are good answers. Whether the caller is a script, how much machinery
happens to be linked, or which idiom a code generator prefers are not.

This is the rule for new APIs as well as generated source. The
[reference](../reference.md) specifies the language. The choices below explain
why a shorter rewrite can be wrong.

## Resolution should be local

A named type carries its methods. Calling `ticket.sort()` on a user-defined
`Ticket` is not evidence that a program needs a sorting library. For a standard
extension, import the implementing module directly, in scripts **and** in named
modules. A transitive dependency is not an import. An import suggestion may
inspect the installed library; guessing from a method name must never link it.

| Intent | Write | Import |
| --- | --- | --- |
| Borrow an element if present | `s.get(i)`, `s.first()`, `s.last()` | none |
| Assert the index is valid | `s[i]` | none |
| Take a checked UTF-8 substring | `text.get(a..b)` | none |
| Inspect one byte | `text.bytes().get(i)` | none |
| Convert a result's error | `result.map_err(convert)` | none |
| Borrow or consume a vector | `v.iter()` or `v.into_iter()` | `use iter;` |
| Loop over indices | `for i in lo..hi { … }` | none |
| Construct a range value | `(lo..hi)` | `use iter;` |
| Sort a vector | `v.sort()` | `use vecs;` |
| Trim text | `text.trim()` | `use strings;` |

`core` and `scalar` are small on purpose. The tempting alternative is to put all
common extensions in scope. On one Linux x86-64 development build, adding
`iter`, `results`, `hashmap`, `vecs` and `strings` to a program printing `42`
raised the module count from 4 to 16 and the executable size from 714,360 to
864,600 bytes. Five warm rebuilds per version had medians of 34 and 70 ms.
This was a pre-change comparison, not a performance guarantee: `results` no
longer exists. The safer operation should not need more ceremony than the
trapping operation, so optional element access belongs in the small core too.

## Keep costs visible without adding a second pipeline API

`v.into_iter()` moves the vector into a concrete iterator. Its adapter types
are inferred, and an explicit `$no_alloc` boundary checks the **whole** chain,
including callbacks. An erased source can participate in the same chain; don't
box every source just to give a function a shorter return type.

`rev()` changes direction over the remaining items without allocating.
`v.iter().rev().take(1)` reads only the last element; a pointer vector would
make that innocent-looking operation proportional to the entire input.
`v.into_iter().rev().map(f)` reuses the vector allocation and calls `f` in
reverse order as elements are requested. To call `f` forwards and then reverse
its results, write `v.into_iter().map(f).collect().into_iter().rev()`.
The explicit `collect()` matters: a forward-only source may never finish.
Never commute the operations automatically; callback order is observable.

**Generic methods and effects answer different questions.** The body can use
only the operations its bounds guarantee. A generic `it.rev()` needs
`I: iter::Iterator + iter::Reversible` even if the only caller passes a range.
The effect check runs on each specialization: `$no_alloc` on a function
returning `it.take(1).sum()` with `I: iter::Iterator<Item = u64>` succeeds
for a range, but rejects a mapped range whose callback allocates. A plain
function pointer with no effect guarantee is not proof of a non-allocating
callback; preserve the checked function type or use a direct call in a closure.

## Account for each exit

- **Inside a callback:** ask which captures it still owns at every `?`,
  `return` and fall-through. Their cleanup counts toward the invocation's
  effects. Discarding an uncalled `FnOnce` is a different exit; `drop(no_block)`
  checks *that* exit. See [lock callbacks](../../book/chapters/concurrency.md).
- **Inside a worker:** returning an error runs cleanup. A contained panic throws
  away the stack. `try_join()` reports that failure; it does not run the lost
  frame's destructors. If a release is essential, keep the owner in the joining
  frame and lend the worker a borrow, as in [task cleanup](../../examples/task_cleanup.grl).
  A known explicit panic across a live linear owner is E6203, even through a
  helper. An unproved check there is W0003. `--deny-warnings` can make that a
  build failure. Neither is a proof about unknown calls or all runtime failures.
- **When close can fail:** give the operation whose error wins the `?` and
  settle the other obligation with `errdefer` in a short block. See the
  [two policies](../../tests/linear/fallible_close.grl). If both errors are
  significant, match both and return a type that represents both.

A move does **not** automatically cancel an `errdefer`. Consider a cleanup
that both records an audit event and rolls back two acquisitions. Moving one
value cannot say whether to keep the event or release the other value. Ending
the block says exactly when the action stops applying. A universal `finish`
helper would also have to guess error precedence and the error type, and would
not handle an early exit before it was called.

## Updating generated code

1. Run `grail fmt --migrate` on the old source. `@` introduces compile-time
   evaluation (`@times<3>(14)`, `@(7 * 6)`); `$` marks declarations
   (`$copy`, `$no_alloc`). A second migration should produce no changes.
2. Check the source. Remove `use results;`. Import extensions and qualified
   modules at the point of use. Do not insert imports by searching for `.sort()`
   or other method names. Let inference name concrete iterator results. Rebuild
   precompiled interfaces with the current compiler.
3. Compare behavior, not just acceptance. The [versioned fixtures](../../tests/fmt/surface-v1.json)
   distinguish mechanical migrations from edits requiring type information.
   Run the program on an error exit too: that is where ownership or error
   priority often changes.
