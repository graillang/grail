# The Grail language server

`tools/lsp/main.grl` is a language server written in Grail. It speaks JSON-RPC 2.0 over
stdio with `Content-Length` framing, and it is the only language server in the tree:
`tools/lsp.mjs` is a three-line launcher that builds the Grail program from this tree and
hands it the parent's stdio. `tools/lsp/analysis.grl` is the part that reads a buffer and
answers questions about it.

```sh
grail lsp                    # installed binary (`just install` installs `grail` + `grail-lsp`)
bun tools/lsp.mjs            # from a checkout: build (cached by source digest) and serve on stdio
```

`grail lsp` locates `grail-lsp` via `GRAIL_LSP`, beside the `grail` executable, or on `PATH`, and
passes `GRAIL_LSP_COMPILER` pointing at the invoking `grail` binary automatically.

The launcher builds it the way `tools/native.mjs` builds the compiler and every other Grail program
the test harness builds: with the language's one set of modes, and no flags to select them.

## Editors

`editors/vscode/` is a VS Code extension for `.grl` files: a TextMate grammar (scope name
`source.grail`, so any grammar-based editor can use it) plus a client for this server. Its three
settings are the command above — `grail.server.path` (default `bun`), `grail.server.args` (default
`["tools/lsp.mjs"]`) and `grail.server.cwd` (default: the first workspace folder) — and it needs no
dependency beyond the editor. Installing it, pointing it at another server executable, and using
the grammar elsewhere are in [editors/README.md](../../editors/README.md).
`bun tools/grammar-test.mjs` checks the grammar itself.

Editors point their Grail client at that command. The server needs a `grail` executable to
run the compiler for diagnostics: `GRAIL_LSP_COMPILER`, then `GRAIL_COMPILER`, then `grail`
on `PATH`, in that order. The launcher passes the compiler it built from this tree, so a
checkout works with no configuration; the server itself never builds one.

## What is supported

Exactly what `initialize` advertises, plus the notifications a client must send:

| Capability | Behaviour |
| --- | --- |
| `textDocumentSync` | `openClose: true`, `change: 1` — full-text synchronisation |
| `textDocument/publishDiagnostics` | pushed after `didOpen`, `didChange` and dependent module edits, project-aware, versioned |
| `textDocument/definition` | declarations in the same file, open buffers, and on-disk project modules (`definitionProvider: true`) |
| `textDocument/hover` | the type or signature at a position, including on-disk project modules (`hoverProvider: true`) |
| `textDocument/completion` | names, fields, variants, parameters and module members, trigger characters `.` and `:` |
| `textDocument/documentSymbol` | outline of declarations, methods, record fields and enum variants (`documentSymbolProvider: true`) |
| `textDocument/references` | declaration and uses of locals, items and record fields across open and on-disk project files (`referencesProvider: true`) |
| `textDocument/rename`, `textDocument/prepareRename` | a sound rename across the open documents |
| `initialize`, `initialized`, `shutdown`, `exit` | the JSON-RPC lifecycle, with the states it implies |

Nothing else is claimed. `formatting`, `signatureHelp`, `codeAction`, `workspace/symbol`,
`inlayHint`, pull diagnostics and semantic tokens are **not** advertised and answer `-32601`.

## Positions

The protocol's positions are 0-based lines of **UTF-16 code units**; the buffer is bytes. Every
position a request names is converted through the line it lands on (`utf16_offset`), and every
range the server publishes or edits is converted back (`utf16_prefix`). A line with non-ASCII
text therefore maps exactly: `é` is one code unit in two bytes, and an emoji is two code units in
four bytes, so on `    tag := "héllo 😀"; tail := 1;` the `tail` that starts at byte 27 is at
character 24 and is reported as `{line, character: 24}`. A position past the end of the document,
or a character past the end of its line, is `-32602`, never a clamp and never a crash.

## Reading a buffer

`tools/lsp/analysis.grl` is the reader: a lexer, the declarations it can see, the bindings in
scope, and the type of an expression. It is a source-reading approximation, not a compiler, so it
answers from what the open buffers and discovered project files declare and never guesses. Three
rules follow from that:

- a name resolves to its declaration, and a local resolves to the nearest preceding binding of
  that name in an enclosing block **of the same function** — so a shadowed binding is never
  confused with the one it hides;
- open buffers take precedence over disk copies; for a real on-disk `file://` URI, definition,
  hover, completion and references also read sibling `.grl` files from the document's module roots
  (`<doc_dir>`, `<project_root>/src`, local `path = ...` dependencies from `grail.toml` /
  `grail.lock`, and `src/` directories of open workspace projects) on demand;
- a type, field, function or module not declared in those files has no answer (`null`, `[]`, or an
  empty completion list). Rename remains strictly scoped to versioned open buffers and refuses a
  module whose source is not open.

The scanner is the one deliberate divergence from `compiler/lexer.grl`. A buffer being typed is
often not lexable — an unterminated string literal, a half-typed character literal — and the strict
lexer asserts on those, which would end the server on a keystroke. The server's scanner consumes
every byte exactly once instead: an unclosed string ends at its line, an unclosed character literal
is punctuation, and the rest of the file is still read.

## Definition

`textDocument/definition` resolves declarations in the current document first, then other open
documents, then sibling and project `.grl` files on disk in the document's module roots:

- a local use resolves to the nearest preceding declaration of that name in an enclosing
  block: `NAME :=`, `mut NAME =`, `NAME: T =`, a `for NAME` binding, or a parameter of the
  enclosing function header;
- a bare use of a function, record, enum, type alias, distinct type, constant or handle resolves
  to its declaration in the current file or in an imported module (`use helper::foo;`);
- a module-qualified reference (`helper::foo`, `helper::Boxed`) jumps to the declaration in the
  defining file even when that file is not open yet; clicking the module name (`use helper;`,
  `helper` in `helper::foo`) jumps to that module's `module` declaration;
- a record field access (`value.field`), record literal label (`Point { x: 1 }` or
  `helper::Boxed { val: 1 }`), method call (`value.method()`), or enum variant
  (`Word::Second`, `Word.Second`) resolves to its declaration in the defining document.

An undeclared name or a position outside any name answers `null`.

## Hover

Markdown, in a `grail` code block, with the range of the identifier it describes:

- an identifier shows its type (`p: Point`), from the binding's annotation or from its
  initializer (`total := add(p.x, 3)` is `u64`), a literal its own type (`u64`, `f64`,
  `string`, and `char` for a non-ASCII character literal — an ASCII character literal is untyped
  and adopts its context, so it answers nothing);
- a call shows the callee's signature (`fn add(a: u64, b: u64) -> u64`), and the function's
  `///` documentation after it when the declaration has one;
- `value.field` shows `x: u64` and which record it belongs to; a method call shows its signature;
- a field written in a record literal (`Point { x: 1 }`) or a pattern shows the field's type;
- a record, enum, alias, constant or handle shows its declaration head (`struct Point { x: u64,
  y: u64 }`, `type Coord = Point`, `const LIMIT: u64`), and an enum variant shows
  `Word::Second(u64)`.

Byte `` ` `` and `&` notation is the source's own: a type is printed as the declaration wrote it
(`&a mut [u8]`), because reformatting it would be a second, unverified pretty-printer.

## Completion

`CompletionItem`s with a `kind`, a `detail` (the type or the signature) and a `sortText`, so an
editor lists parameters, locals, fields, functions and keywords in that order. The context decides
what is offered:

| Where | What |
| --- | --- |
| a bare prefix | keywords and built-in types, the bindings in scope (innermost binding of a name wins), and this file's functions, records, enums, aliases, constants and imports |
| after `.` | the fields of the receiver's record, then the `impl` methods whose receiver is that type |
| after `Type.` or `Type::` | an enum's variants, or the functions an `impl` attaches to the type |
| after `name(` | the parameters of that function or method |
| anywhere else | nothing rather than a guess: an unknown receiver, or an unknown module, answers an empty list |

The server filters by the exact prefix it is given; an editor's own fuzzy matching may show more.

## Document symbols

`textDocument/documentSymbol` returns a hierarchical `DocumentSymbol[]` outline of the document's
top-level declarations (`fn`, `struct`, `enum`, `type`, `distinct`, `const`, `handle`) and `impl`
methods in source order. Record fields are nested as `Field` children under their `struct`, and
enum variants as `EnumMember` children under their `enum`. Each symbol's `range` covers the full
declaration and encloses its `selectionRange` (the identifier name).

## References

`textDocument/references` returns a `Location[]` list of references across the current file, other
open buffers, and discovered project `.grl` files on disk:

- a local binding, `for` binding or parameter: every use in the same function that resolves to
  **that** binding (shadowed bindings are excluded);
- a module-level declaration (`fn`, `struct`, `enum`, `type`, `distinct`, `const`, `handle`):
  every unshadowed use in the defining document plus every qualified (`mod::name`) or imported
  (`use mod::name;`) use in other open or on-disk project files;
- a record field: its declaration, every `value.field` access on that record type, and every
  field label in record literals or patterns across project files.

When `params.context.includeDeclaration` is `false`, the declaration itself is omitted. Keywords
and unresolvable positions answer `[]`.

## Rename

`textDocument/prepareRename` answers the identifier's range and its text as the placeholder, and
`textDocument/rename` answers a `WorkspaceEdit` of `TextEdit`s. Clients advertising
`workspace.workspaceEdit.documentChanges` receive one versioned `TextDocumentEdit` per changed
buffer; the server refuses if any lacks a version. Other clients receive `changes`. Both answer for:

- a local binding, a `for` binding and a parameter: the declaration plus every use that resolves
  to **that** binding, so a shadowing binding's uses are untouched;
- a module-level function, record, enum, type alias, constant or handle: the declaration, every
  unshadowed use in the defining document, and — in every other open document — a use written in
  full (`mathlib::helper`) or imported by name (`use mathlib::helper;` plus a bare use);
- a record field: its declaration, every `value.field` whose receiver's type is that record, and
  the field's label in a record literal or pattern. A field of the same name in another record is
  a different field and is left alone.

A string literal and a comment are never edited: only tokens are, so a name spelled inside
`"..."` or after `//` stays as it is.

Rename refuses, with `-32001` and a message that says why (`prepareRename` answers `null`):
a keyword, `self`, a built-in such as `println`, an `extern "C"` declaration whose name is the C
symbol, an enum variant (it belongs to its enum), a method (it is named at every call site of its
type), and a name in a module whose source is not open. A `newName` that is not an identifier is
`-32602`.

Before sending edits the server applies the proposal to a private copy of the versioned open
buffers and resolves names again, including **unedited** uses. A changed binding, stale request
version, collision or incomplete evidence (e.g. interpolated strings with hidden uses) returns
`-32602` / `E6104` without edits. This check covers the open overlay, not files outside it.

## Diagnostics come from the compiler

No diagnostic is invented here. For every change the server:

1. writes the buffer to `$TMPDIR/grail-lsp-<n>/<buffer-name>.grl`, where the name is the
   uri's last segment sanitised to `[A-Za-z0-9._-]`; nothing is ever written into the user's
   source tree;
2. decodes the `file://` URI (including `%XX` escapes). Virtual or non-existent URIs are checked
   as single files; when the document lives in an existing directory on disk, the server also
   stages any other open `.grl` buffers into the scratch directory and passes `--module-root` in
   precedence order: `<scratch_dir>` first (so unsaved sibling edits shadow disk), then
   `<doc_dir>`, then `<project_root>/src` (walking up parent directories for `grail.toml`), any
   local `path = ...` dependencies from `grail.toml` / `grail.lock`, and `src/` directories of
   other open workspace projects;
3. runs `grail check --diagnostics-json RECORDS [--no-entry] [--module-root ...] <buffer-name>`
   in the scratch directory (passing `--no-entry` for library modules that declare `module ...;`
   without a top-level `fn main`), reads the records back, then removes the scratch directory;
4. reads version 1 diagnostic records, using the compiler's reason code and message unchanged and
   mapping `"severity"` (`"warning"` → `2`, `"information"`/`"info"` → `3`, `"hint"` → `4`,
   `"error"` or omitted → `1`).

When an on-disk module buffer is opened, edited or closed, other open documents in the same
directory, project or dependency graph that contain `use` imports are re-checked automatically so
unsaved edits to a sibling module immediately update diagnostics in its callers.

The server converts one-based byte columns to zero-based UTF-16 ranges. No carets or prose
are parsed. A clean check publishes `[]`, as does closing the document; diagnostics emitted for an
imported file during a check are filtered out of the checked buffer without being treated as a
compiler failure. A failed check without any valid structured diagnostic record does not clear
prior diagnostics.

The check runs under `sh -c` with both streams redirected to the scratch file: `host::command`
inherits this process's stdio and the
server's stdout is the protocol channel. If `grail check` cannot be completed — a missing
compiler, a dead `sh`, a compiler that stops without a diagnostic — the server sends one
`window/showMessage` and publishes nothing, rather than reporting an error that the compiler
did not produce.

## Robustness

Malformed input is answered, never fatal:

| Input | Reply |
| --- | --- |
| Header block without a usable `Content-Length` | `-32700`, `id: null`; the frame is discarded and the reader resynchronises on the next header line |
| Body that is not JSON | `-32700`, `id: null` |
| JSON that is not a request | ignored (the server has no outstanding requests) |
| Unknown request method | `-32601` |
| Request before `initialize` | `-32002` |
| Request after `shutdown` | `-32600` |
| Request without `params`, `textDocument` or `position` | `-32602` |
| Position outside the document | `-32602` |
| Rename of a name it will not rename | `-32001`, with the reason |
| Notification the server does not know | ignored, as the specification requires |

A frame that carried no length cannot be bounded, so bytes after it are unattributable; the
server drops them and continues from the next `Content-Length` header. There is no input —
truncated, oversized, mistyped, or a buffer that is halfway through a string literal — that
terminates the process before `exit`.

## Limits, stated plainly

- Project discovery covers sibling files, `<project_root>/src` (via `grail.toml`), local
  `path = ...` dependencies (from `grail.toml` and `grail.lock`), and `src/` directories of open
  workspace projects, plus the runtime and standard library that `grail check` always includes.
  Remote registry or git dependencies are not fetched or resolved by the server itself.
- Diagnostics are push-only, computed synchronously per change (no debounce, no background
  checking, no cancellation).
- Definition, hover, completion and references read open buffers plus `.grl` files in the
  document's module roots on demand (capped at 128 on-disk files per request). There is no
  persistent workspace index, no `workspace/symbol`, and rename stays strictly scoped to versioned
  open buffers (refusing modules whose source is not open).
- Types are inferred where a binding's initializer (or a loop's iterable) makes the answer
  certain, and not further: generics are only substituted when the receiver's arguments are
  written out, and an ASCII character literal has no type of its own.
- `rootUri`, `rootPath` and `workspaceFolders` are read at `initialize`; there is no
  `workspace/configuration` and no dynamic file-watch notifications.
- Nothing is cached across buffers: each request re-reads the relevant buffers/files, and each
  change stages a scratch tree and runs the compiler.

## Tests

`bun tools/lsp-test.mjs` (also `just lsp-test`) builds the compiler and the server from this
tree and drives a real stdio session:

- the handshake, and that the advertised capabilities are exactly the implemented ones;
- a buffer with a deliberate error publishes the compiler's diagnostic at the expected line
  and character with severity Error, and a fixed buffer publishes `[]`;
- a second error at a different line proves the mapping is not pinned to line 1;
- malformed framing, a malformed length and malformed JSON each get `-32700`, and the
  session still produces diagnostics afterwards;
- definition resolves a call to a same-file function, a local use, a use before its own
  `return`, and a parameter, and answers `null` for an undeclared name and for a position
  outside any name;
- hover answers a signature with its doc comment, a local's type, a field after `.`, a record
  literal's label, a literal, an enum variant, and a position after non-ASCII text with a
  UTF-16 range; and `null` for an undeclared name, a binding it cannot type and an empty line;
- completion answers locals, records, functions and keywords on a bare prefix with the right
  kinds, details and ordering, a record's fields and methods after `.`, an enum's variants
  after `Type.`, a call's parameters after `name(`, the innermost binding under shadowing, and
  an empty list for a receiver it cannot type;
- rename and prepareRename edit exactly a local's own uses (not a shadowing binding's), a
  parameter, a function, a record, a field (declaration, literal label and access, but not the
  same field name in another record), across two open documents, and refuse a keyword, a
  builtin and a module that is not open, with a `-32001` that says why;
- a multi-file project with `grail.toml`, `src/helper.grl`, `src/main.grl`, `tests/` and a local
  `path = ...` dependency checks with 0 diagnostics, updates `src/main.grl` diagnostics live when
  `src/helper.grl` is edited or closed in memory (without touching disk), resolves `%20`-escaped
  paths with spaces, and answers cross-file `definition`, `hover` and `completion` even before
  the target module is opened;
- diagnostic `"severity"` values (`"warning"`, `"error"`, omitted, `"information"`, `"hint"`) map
  to the corresponding LSP severities, and imported-file diagnostics do not cause false failures;
- `documentSymbol` reports declarations, methods, record fields and enum variants with enclosing
  ranges, and `references` finds local, item and field references across open and unopened project
  files (respecting `includeDeclaration`);
- a buffer with an unterminated string or character literal still answers requests;
- `shutdown`/`exit` leave the server with exit status 0 and an empty stderr.

## Why this is a program, not a `grail lsp` subcommand

A subcommand of the `grail` binary is the natural home for this server, and it was the first
design considered. It was rejected for one measurable reason: the server's JSON reader is
`lib/json.grl`, which needs `lib/core.grl` and the map module `lib/hashmap.grl` (+ `lib/hash.grl`)
to compile, so a `use json;` inside the compiler would put all four standard-library modules
into the compiler binary and, through
`compilerSources`, into every checked-in bootstrap seed. Measured on x86-64, the compiler's
assembly grows from 31,214,769 to 31,960,736 bytes (+2.4%, one target of three) for a tool
that is not part of the language, and the seeds are what gate `bun tools/ci.mjs build`. That
is not a trade worth making. Keeping the server a program also keeps
the compiler's source set — and therefore the seed digests — untouched.

The plan for the remaining language-server work — a machine-readable compiler surface,
references, symbols, formatting and pull diagnostics — is in
[lsp-debugger-profiler.md](lsp-debugger-profiler.md).
