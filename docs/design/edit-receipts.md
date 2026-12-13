# Conditional edits and receipts

`grail edit` changes one declaration only when the request still matches what the requester saw,
then reports what that change touched. It is the first stage of the definition store
([synthesis](../../research/experiments/foundations44/synthesis/README.md), "Definition store and
edit receipts"). It reuses nothing: the base and edited programs are both checked in full.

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
replaced by `NEW`, and two copies of the program's own files and their `@embed` assets are written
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
decl <key> changed|added|removed <module>::<name>
trust <name> unsafe A -> B host C -> D    `unsafe` and `host` words in the declaration
contract - LINE / contract + LINE      the edited module's checked interface (grail iface dump),
contract unchanged                    without its source names and digests
affected <module> ...                 the edited module, and modules that use it when its contract moved
reads <who> names <module>::<name>    declarations and files that name the edited declaration
diagnostic <json>                     the edited check's diagnostics, with staged paths removed
test <file> <evidence>                each `--test`: executed:passed|reused:passed|executed:failed|build-failed
tests selected N ran R reused U failed F, or not-run: ... when none were named
status published|preview|failed-preview|rejected
```

`reads` is the reason list for tests: a changed constant leaves the contract unchanged but changes
what its readers compute. Methods are reached through a value's type, which this scan does not
resolve, so every module that uses the method's module is listed instead. A same-named local also
counts. The list can include unaffected code, but it does not omit a direct reader. Missing evidence
stays visible: tests are reported as not run rather than passing.

Each `--test` program is copied into the edited copy and run there through `grail test --reuse`
with the edit's module roots. A test whose exact program already passed is reused, and any other is
built and run. A failing test makes the receipt a failed preview, so nothing is written, even when
the contract is unchanged. This is how a wrong constant gets caught.

## Definition nodes

`grail check FILE.grl --trace-reads OUT` writes a shadow read-set trace before an ordinary check.
It does not change the check, and nothing reuses it yet. Every declaration in the program,
including the standard library, becomes a node:

```
grail-nodes 1
env <digest>                          runtime and standard-library versions, compiler stamp
node <key> <anchor> <kind> <module>::<name> group <digest> slot <n> own 0|1
absent <name>                         a name in the node that no declaration has
```

A node's canonical encoding is versioned and length-delimited. It contains the anchor (as above),
the node's tokens without positions or comments, and, for every name the node uses in order of first
use, every declaration that name can resolve to. Resolution is by name only, so it is never narrower
than the compiler's: a method call reads every method of that name, and a local variable reads any
declaration it shares a name with. A name with no candidate is recorded as absent, so adding a
declaration of that name later changes the reader's key. Reading a type also reads each `impl` whose
header names it (the applicable impl set). An `impl` reads its methods, and each method reads its
`impl`, so an operator or a call through a value's type reaches the method body.

Keys are computed bottom-up over strongly connected groups (Tarjan). A group's members are ordered by
anchor. An edge within the group is encoded by slot, and an edge out of it by the target's key. A
member's key is the group digest followed by its slot. Mutual recursion is therefore keyed as one
group, and a node's key changes exactly when its own tokens change, the candidates of one of its
names change, or a key it depends on transitively changes. Reads with no name in the source, such as
a `for` loop's iterator protocol or formatting, use the runtime and standard library, so their
versions are in `env`.

### The veto suite

`tools/node-veto-test.mjs` compares node keys with the compiler's actual output for one program
across each kind of edit the synthesis names: a leading comment, a body edit and its undo, a
constant read by a function, a constant captured by a closure, an edit inside the closure, a
transitive field default, an `unsafe` bit on a callee, mutual recursion, and a method reached through
a value. For each edit it builds before and after with `--no-error-sites --no-debug-info` and
compares each function's machine code, without addresses. It also places each new diagnostic in its
declaration. Every function whose code or diagnostics changed must have a new key. A leading comment
must change no key and no code, undoing the edit must restore every key, and an edit that changes
nothing observable fails the suite because it tests nothing. Reuse may only depend on these keys
while this suite passes in CI on every change.

## Test reuse

`grail test --reuse` files each passing, closed test under the key of its exact program, and on
later runs reports a matching test as `reused:passed` (JSON evidence) or `... ok (reused)` instead of
building and running it. The key covers the definition node trace of the test's whole program
(including `env`: runtime, standard library and compiler), the target, the build flags and the
package rules. A comment changes no node key and keeps the record. Undoing an edit returns to a key
that already has a record. A test is closed when `grail check --report inputs` finds no host call
except `exit` and printing, and its program uses no thread, pool, channel, process, clock, task or
network module. Other tests, failures and build failures always run and are never filed. Without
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

Only a named entry file is supported, not a `grail.toml` project. The receipt's declaration scan is
syntactic and cannot see indirect calls. The caller names the tests to run, and receipts do not
compare resolved binding graphs. Definition reuse inside the compiler is still off; tests are reused
only through `--reuse` and `--test`. `tools/edit-test.mjs` exercises each receipt status and field.
