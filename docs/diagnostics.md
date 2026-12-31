# Diagnostics

A rejected program gets errors in the shape rustc uses: the message, an `-->` location, a numbered
excerpt with the offending code underlined, secondary labels on the other lines that explain it, and
`help:` lines.

```
error[E0005]: assignment requires mut
 --> three.grl:3:5
  |
2 |     x := 1;
  |     - `x` is declared here, without `mut`
3 |     x = 2;
  |     ^
  |
  = help: declare it mutable: `mut x := ...`
```

## Several errors per compile

An error in a function body does not end the compile. The compiler reports it, then checks the rest
of the program with that body skipped - its signature still stands for its callers - and reports the
next one, up to 20, ending with `error: aborting due to N previous errors`. The program is rejected
and nothing is written (`tests/native-cases.json`, `errors-several-per-compile`).

An error outside any body - in a declaration or a signature - ends the compile at that error: what
follows would mostly be its consequences (`errors-declaration-stops`).

Each distinct diagnostic - its file, line, column and message - is printed once and counted once. A
generic template's body is replayed for its validation and again for every specialisation, so one
compile can reach the same source line several times; only the first reach is reported, and the
count in the summary is the number of distinct errors, not of replayed bodies. A body an earlier run
reported an error in is skipped whether it is checked directly or replayed, so the next run moves on
to the next error instead of spending the 20-error budget on the same one (`diag-dedupe-*`).

## Source the scanner cannot read

A malformed literal is an error like any other, not a crash: `'ab'`, a character literal that never
closes, an unterminated string, and a raw control byte inside a string are all reported with the
usual excerpt (`diagx-char-literal-too-long`, `diagx-string-raw-control-byte`). The scanner
(`compiler/lexer.grl`) has no diagnostic channel, so it hands the front end a token for what it could
not finish and the front end renders it. Nothing in the scanner asserts on source text: an assert on
input is a compiler bug, not a refusal, and it prints a compiler source line where a refusal belongs.

## Edit previews

`grail fmt --json FILE` previews layout edits without writing. A version 1 `start` is followed
by an `edit` per changed file and a `terminal` with `status` and (on success) `changed`.
A file that is not a regular file, is not valid UTF-8 or does not scan gets a `refused`
event with a `reason` instead, is left unchanged, and makes the terminal `status` `error` with a
`refused` count. Each `edit` replaces `[start,end)` in the original file with `text`. Apply only after a successful
terminal, and only to the same unchanged bytes identified by `source` (digest below).
With `--check`, pending edits also make the exit status nonzero. Neither flag writes.

## Error codes

`grail check --json FILE` and `grail build --json FILE` produce version 1 JSON Lines: a `start`
and a `terminal` containing `status`, `outcome` (`success`, `rejected` with diagnostics, or `failure`
of the tool without one), elapsed `ms`, `count` and `diagnostics`. `grail test --json` reports
`success` only when nothing failed or was skipped. Other driver messages go to stderr. Watch repeats the pair per
cycle. Missing terminal is incomplete. The `--diagnostics-json FILE` side channel carries the
same individual `diagnostic` records: file and `source` digest (lowercase hex of XXH64 over the
original bytes with seeds 0, 1, 2 and 3 concatenated in that order), half-open byte `start`/`end`,
one-based line and byte columns, reason code, message, same-file `related` labels and `help`.
For an expression in an f-string, even a nested one, those coordinates and the digest refer
to the enclosing source, not a generated file containing only the expression.
`rendered` is for people only; editors convert byte positions to their own units at the boundary.

JSON reports preserve valid UTF-8 and spell each invalid input byte as `\xHH` in the decoded display text. Source positions still count original bytes.

The diagnostics a program most often hits carry a code, and `grail explain CODE` prints what the
error means, a small example, and the usual fix:

```
$ grail explain E0006
E0006: use of a moved value
...
```

| Code | Error |
| --- | --- |
| E0001 | undefined name |
| E0002 | unknown function or method |
| E0003 | unknown type |
| E0004 | type mismatch |
| E0005 | mutation requires `mut` |
| E0006 | use of a moved value |
| E0007 | move of an unavailable value |
| E0008 | borrow conflict (conflicting loan, or storage ends while borrowed) |
| E0009 | mutation or mutable borrow through a read-only reference |
| E0010 | a reference outlives or lacks a valid declared lifetime |
| E0011 | non-exhaustive match |
| E0012 | type is not `Send` |
| E0013 | type is not `Share` |
| E0014 | type does not satisfy an interface bound |
| E0015 | literal or constant shift count out of range |
| E0016 | drop of a moved value |
| E0017 | private item or field |
| E0018 | wrong number of arguments |
| E0019 | `@assert` failed |
| E0020 | requires an `unsafe` block |
| E0021 | cannot infer a type argument |
| E0022 | constant integer arithmetic would trap (overflow, underflow, zero divisor) |

The table and the explanations live in `compiler/explain.grl`, compiled into the `grail` binary.
`grail explain E6101` through `E6104` cover work path reservation, worker status, simulation counts and binding-safe rename respectively. See `E6113` and `E6191` for compile-time I/O and constant evaluation, `E6220` for callable property/effect mismatches, and `E6221` for checked effect violations (`$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`, `$no_host`, `$deterministic`, and forbidden ambient host access). (`E6116` was retired when `$derive(Ord)` was unified with `order::Ord`'s total float ordering.)

A diagnostic without a code is rarer, and its message says everything there is to say.

## Warnings and `$deprecated`

Non-fatal compiler warnings use the same source-excerpt format as errors (`warning[W...]: ...`)
and print to stderr at the end of the build or check (after `Linking`, `Finished`, or `Fresh`) so
they never interrupt or bury live compiler progress. When a hard compile error fails a build or
check, unrelated warnings are omitted so the error stays front-and-center. With
`--diagnostics-json FILE`, every warning and lint record is emitted with `"severity": "warning"`
(or `"severity": "error"` for hard errors).

On `grail build` and `grail run`, style lints (`W0004`–`W0007`: unused import, unused binding,
unnecessary `mut`, redundant scalar conversion) collapse by default into a single summary line at
the end (`note: N style lints hidden (W0004-W0007); run `grail check` or pass `--warnings` to
show`), while correctness and API warnings (`W0001`–`W0003`, `W0008`, `W0009`) still print in full.
Pass `--warnings` (or set `GRAIL_WARNINGS=1`), run `grail check`, or pass `--deny-warnings` to see
every warning and style lint in full (including on warm cache hits).

Items marked `$deprecated` or `$deprecated("reason")` (functions, methods, structs, enums, errors,
distinct types, interfaces, constants, statics, and `impl` blocks) emit `warning[W0001]` at every
use site outside another `$deprecated` declaration, including across separately compiled modules
(`.iface` files). Run `grail explain W0001` for details.

Unused `use` imports emit `warning[W0004]` (run `grail explain W0004` for details). Because
standard-library methods on built-in types (`.trim()`, `.sort()`, `.iter()`, `.clone()`,
`x.sin()`, etc.) resolve from the receiver's type without an import, redundant stdlib `use`
lines that are only there for built-in methods are flagged with `W0004`.

Unused local bindings emit `warning[W0005]` (prefix intentional bindings with `_`), and `mut`
bindings or parameters that are never mutated emit `warning[W0006]`, and redundant scalar
conversions to the type a value already has (e.g. `x.u64()` on a `u64`) emit `warning[W0007]`
(run `grail explain W0005`, `grail explain W0006`, or `grail explain W0007` for details).

Pass `--deny-warnings` to `grail build` / `grail check` (or set `GRAIL_DENY_WARNINGS=1`) to turn
warnings in your package's modules into a non-zero exit in CI (bundled standard-library dependencies
never emit warnings or fail a user's `--deny-warnings` in either modular or `--no-cache` mode).
Cached checks can skip warnings on already-cached user modules: a module whose check is reused from
the build cache replays no warnings, so a second `GRAIL_DENY_WARNINGS=1 grail check` of unchanged
source with the same cache can exit 0 with no warning. Use a clean cache directory or
`grail check --no-cache` in CI when relying on `--deny-warnings`.
