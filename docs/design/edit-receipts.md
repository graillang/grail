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
grail edit FILE.grl --base ROOT --decl KEY --version V --with NEW [--dry-run]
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
file <path> <old> -> <new>
decl <key> changed|added|removed <module>::<name>
trust <name> unsafe A -> B host C -> D    `unsafe` and `host` words in the declaration
contract - LINE / contract + LINE      the edited module's checked interface (grail iface dump),
contract unchanged                    without its source names and digests
affected <module> ...                 the edited module, and modules that use it when its contract moved
reads <who> names <module>::<name>    declarations and files that name the edited declaration
diagnostic <json>                     the edited check's diagnostics, with staged paths removed
tests not-run: ...                    no test evidence yet
status published|preview|failed-preview|rejected
```

`reads` is the reason list for tests: a changed constant leaves the contract unchanged but changes
what its readers compute. Methods are reached through a value's type, which this scan does not
resolve, so every module that uses the method's module is listed instead. A same-named local also
counts. The list can include unaffected code, but it does not omit a direct reader. Missing evidence
stays visible: tests are reported as not run rather than passing.

## Limits

Only a named entry file is supported, not a `grail.toml` project. The scan of declarations is
syntactic, so it cannot see indirect calls. Receipts include no test selection or execution, and do
not compare resolved binding graphs. Those depend on the shadow read-set trace over canonical
definition nodes, which comes next. Definition and test reuse will not be enabled until the veto
suite (capture edits, unsafe bits, transitive defaults, edit and undo, leading comments) passes.
`tools/edit-test.mjs` exercises each status and receipt field above.
