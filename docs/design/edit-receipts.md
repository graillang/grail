# Conditional edits and receipts

This is the definition store ([synthesis](../../research/experiments/foundations44/synthesis/README.md),
"Definition store and edit receipts"): every definition has separate identities (below), `grail
edit` changes one declaration only when the request still matches what the requester saw and then
reports which identities the change moved, and tests are reused only for an unchanged program. The
edit itself reuses nothing: the base and edited programs are both checked in full.

## Listing

`grail edit FILE.grl [--module-root DIR]` prints, one record per line:

```
grail-edit 1
root <digest>                         every source the check reads: path and content, in order
file <path> <version>                 each of the program's own files and the digest of its bytes
decl <key> <kind> <module>::<name> <path>:<line>:<col>
```

A declaration key is a nominal anchor: a versioned, length-delimited digest of the module, the
declaration kind, the qualified name (`Shape::area` for a method in `impl Shape`) and its ordinal
among equal anchors. It does not depend on position, so a leading comment or an edit to another
declaration leaves every key unchanged. The standard library and runtime contribute to the root,
but they are not editable and are not listed.

## Editing

```
grail edit FILE.grl --base ROOT --decl KEY --version V --with NEW [--test TEST.grl]... [--dry-run]
```

The edit is refused (`status rejected`, exit 3) unless the current root is `ROOT`, `KEY` still names
a declaration, and that declaration's file is at version `V`. Otherwise the declaration's text is
replaced by `NEW`, and two copies of the program's own files and their `comptime embed` assets are written
under `target/edit.<pid>`, one unedited and one edited. Both are checked, and each writes its module
interfaces. If the edited check fails, the receipt is a failed preview (exit 1) and nothing is
written. A dry run stops after the preview. Otherwise the root is compared again and the file is
replaced by rename, so an edit that raced with another writer is refused instead of overwriting it.

## The receipt

```
grail-edit-receipt 1
base-root, root                       before and after
target, toolchain                     the target and the compiler (version and file identity)
file <path> <old> -> <new>
decl <key> interface|implementation|positions|added|removed <kind> <module>::<name>
trust <name> unsafe A -> B host C -> D    `unsafe` and `host` words in the declaration
affected <kind> <module>::<name> reads <kind> <module>::<name>
contract - LINE / contract + LINE      the edited module's checked interface (grail iface dump),
contract unchanged                    without its source names and digests
diagnostic <json>                     the edited check's diagnostics, with staged paths removed
test <file> <evidence>                executed:passed|reused:passed|executed:failed|build-failed|not-run:unaffected
tests selected N ran R reused U unaffected K failed F, or not-run: ... when there are none
review <kind> <module>::<name> proved checked|failed tested P/N assumed unsafe U host H [effects E] measured none
status published|preview|failed-preview|rejected
```

`review` is the edited definition's review record. `proved` says whether the checker accepted the
edited program, so that types, ownership, effects and the declared contract are proved. `tested`
counts the selected tests that passed, run or reused. `assumed` counts the `unsafe` and `host` words
in the declaration as it was before the edit, the places where the checker relies on the author,
and for a foreign declaration the effect claims it makes after the edit (`effects no_alloc+no_panic`):
trusted, never proved.
Nothing is measured: no benchmark is linked to a definition yet.

`decl` names every definition of the program whose own text the edit changed, by the identity the
change moved: `interface` when the declared contract changed (a signature, a type's fields, a
constant's value, all of a generic function), `implementation` when only a body did, and `positions`
when only where its tokens are did (a comment above it). `affected` lists every definition whose own
text is unchanged but whose code identity moved, once per definition it reads that moved: the reason
edges, transitively, through the definition graph (`trace_graph`). A changed constant leaves the
contract unchanged but changes what its readers compute, and they are listed. The `contract` rows
include the inferred `facts` of each function (what it can fail with, block on or allocate), so an
implementation change that moves a caller-visible effect shows there.

The tests are those named with `--test`, else every program under `tests/`. A test is not run when
the edit cannot reach it: its program does not contain the edited module, or no definition of the
test's own file has a different code identity with the edited text. The receipt says
`not-run:unaffected` rather than claiming a pass. Any other test is copied into the edited copy and
run there through `grail test --reuse` with the edit's module roots: a test whose exact program
already passed is reused, any other is built and run. A failing test makes the receipt a failed
preview, so nothing is written, even when the contract is unchanged. Missing evidence stays
visible: with no tests, the receipt says the tests were not run.

## Definition nodes

`grail check FILE.grl --trace-reads OUT` writes the definition store of the program beside an
ordinary check. Every declaration, including the standard library's, is a node with four
identities and its absent lookups:

```
grail-nodes 2
env <digest>                          runtime and standard-library versions, compiler stamp
node <code> <anchor> <kind> <module>::<name> group <digest> slot <n> own 0|1 iface <key> impl <key> pos <key>
absent <name>                         a name in the node that no declaration has
```

| Identity | Covers | Changes when |
|---|---|---|
| anchor | module, kind, qualified name, ordinal among equal anchors | the declaration is renamed or moved to another module |
| interface (`iface`) | the declared contract: a function's tokens up to its body, all of a generic function, type, constant or `impl` header; and the interfaces of the names it uses | the contract or a contract it names changes |
| implementation (`impl`) | all its own tokens, and the interfaces of the names it uses | its own text changes, or the contract of something it names does |
| code (`code`) | all its own tokens, and the code of everything it can name, transitively | anything it can reach changes |
| position (`pos`) | the file, and every token's line and column | a token of it moves |

Tokens are encoded without positions or comments. For every name a node uses, in order of first
use, the encoding lists every declaration the name can resolve to. Resolution is by name only, so it
is never narrower than the compiler's: a method call reads every method of that name, and a local
reads any declaration it shares a name with. A name with no candidate is recorded as absent, so
adding a declaration of that name later changes the reader's identities. Reading a type also reads
each `impl` whose header names it (the applicable impl set). An `impl` reads its methods, and each
method reads its `impl`, so an operator or a call through a value's type reaches the method body.

Interface and code identities are computed bottom-up over strongly connected groups (Tarjan). A
group's members are ordered by anchor; an edge inside the group is encoded by slot and an edge out
of it by the target's key; a member's key is the group digest followed by its slot. Mutual recursion
is therefore keyed as one group. Reads with no name in the source, such as a `for` loop's iterator
protocol or formatting, use the runtime and standard library, so their versions are in `env`.

Each identity has a consumer. The code identity decides test reuse and test selection. The interface
and implementation identities classify an edit in a receipt. The position identity is what a comment
edit moves and nothing else does; a release build keeps its compiled parts across such an edit by
keying them without positions (`ad2e30a6`). Inside the compiler, the function cache keys each body by
its own text and the records of the declarations it names (`fn_dep_surface`), the same split of
implementation from interface, and each module run by the surfaces of the interfaces it reads.

### The veto suite

`tools/node-veto-test.mjs` checks every identity against what the compiler produces, for one
program across each kind of edit the synthesis names: a leading comment, a body edit and its undo,
a signature edit, a constant read by a function, a constant captured by a closure, an edit inside
the closure, a transitive field default, an `unsafe` bit on a callee, mutual recursion, and a method
reached through a value. For each edit it builds before and after with `--no-error-sites
--no-debug-info` and compares each function's machine code, without addresses, and it places each
new diagnostic in its declaration: every function whose code or diagnostics changed must have a new
code identity. It writes and dumps module `a`'s checked interface before and after. A change to a
**declared** record (including an effect promise) must change the node's interface identity. A
change to a `computed` effect row must change its transitive code identity: inferred effects are
published in the module interface but can change without a single edit to the signature. The suite
checks this by adding an allocation to a function body. A body edit must move the edited function's
implementation identity and leave every other implementation identity alone; a leading comment must
move positions and nothing else; undoing an edit must restore every identity; and an edit that
changes nothing observable fails the suite because it tests nothing. Reuse may only depend
on these identities while this suite passes in CI on every change.

## Test reuse

`grail test --reuse` files each passing, closed test under the key of its exact program, and on
later runs reports a matching test as `reused:passed` (JSON evidence) or `... ok (reused)` instead of
building and running it. The key covers the definition node trace of the test's whole program
(including `env`: runtime, standard library and compiler), the target, the build flags and the
package rules. A comment changes no node key and keeps the record. Undoing an edit returns to a key
that already has a record. A test is closed only when the compiler's whole-program fail-closed purity proof
(`grail check --report reuse`) outputs `reuse: allow`: every function reachable from `main`
(including `Drop` hooks) has a Grail body, `main` takes no external parameters, and no reachable
function performs unsafe operations, `static` reads, `Atomic` operations, raw float-bit reads,
suspending/concurrent runtime calls, foreign C calls (even when marked `$no_host` or
`$deterministic`), indirect/`dyn`/unknown calls, or `host::` calls other than `exit` and console
printing. Other tests, failures and build failures always run and are never filed. Without
`--reuse`, every test runs. `tools/test-reuse-test.mjs` covers each of these cases.

Reuse is enabled only because the veto suite above passes. A test that reads something the node
trace does not see, other than the host inputs the report finds, would be a false hit. A test that
does that should not be considered closed: report it and widen the trace.

## Measured: warm checks after a private edit

`tools/warm-check-perf.mjs` is the gate (it runs in the landing service's suites,
`tools/landsvc/suites.txt`). Its workload is the Borg port's aggregates test: `borg/tests` and the 18
modules of `borg/src`, 25 modules with the standard ones. After a cold check fills a private store,
each round saves one edit to `borg_json` as an editor does (a temporary file renamed over the
source), checks, and restores the file. The rows are a private function's body edit, a comment
inserted at the top of the file, a private function added, and a check with nothing changed. A row is
the fewest user-space instructions of its rounds, counted for the driver and its module run
together. The work is deterministic except that a file whose time is too close to when its stamp
was taken is read again to compare content, which some rounds hit; added work shows in every round. Instruction counts do not move with load, so the gate works on a shared host: it fails
when a row is more than 4% above `bench/results/warm-check.json` or an edit costs more than 6% of the
cold check. `--wall` (or `GRAIL_PINNED_HOST=1`) also fails an edit row whose wall-clock p95 is over
32 ms, the foundations target, which is meaningful only on a pinned, quiet host.

Instructions per check, single job, the same stage-1 compiler build for both columns:

| Borg check after | Before (29bce3fd) | After |
|---|---:|---:|
| a private body edit | 421.8 M | 210.1 M |
| a comment at the top of the file | 277.1 M | 203.4 M |
| a private function added | 422.1 M | 210.3 M |
| the cold check | 6,577 M | 5,508 M |

Four changes account for this:

- The function cache's declaration surface and the interface surfaces in it are hashed with the
  store's `fast_hash`, not SHA-256, and an interface's surface is hashed in place instead of copied.
  This is most of the cold check's 16%.
- A body's key is the module's base surface plus the records of the names it uses
  (`fn_dep_surface`) also when the module imports declarations from other modules. Only imports or
  re-exports that rename this run's own declarations, and caller-compiled defaults or predicates of
  this run's functions, still fall back to the whole surface. A private function added no longer
  re-checks every body of its module.
- A template check that passes its type parameters to another template is now a unit: the
  instance-flow edges it records for `check_instance_cycles` travel as unit registration 9 and are
  replayed on a hit. These were 48 of the 131 template checks of every `borg_json` check, replayed
  in full each time ([template checks](template-check-cache.md)). Gate row S06 has a warm history
  in which a replayed template's edge closes a growing cycle; without registration 9 that check
  runs forever.
- A validating replay takes one fixed ordinal, since its text is thrown away. A template check's key
  therefore does not depend on how many bodies of the module come before it.

The remaining cost on this workload is the module run's declarations and names (about a third), the
template checks' replay of their units, and process start.

## Limits

Only a named entry file is supported, not a `grail.toml` project. The definition scan is syntactic,
so it over-approximates reads (by name) and cannot see a call through a function value except as a
read of the name that produced it. Receipts do not compare resolved binding graphs. Inferred effect
summaries (`facts`) are reported as contract rows, not as a separate identity: a caller that depends
on one is covered by its code identity. `tools/edit-test.mjs` exercises each receipt status and
field.
