# Grail Phase 9 · Gate 5 · Newcomer Trial 17

## Executive summary — NOT CLEAN

**4/4 official PASS; 4/4 format checks and 4/4 no-cache warning-strict checks passed. This is not a clean trial. Stop here. No Trial 18 tester was spawned.** All eight frozen files matched their originals before and after grading. The pinned checkout was clean and the requested compiler digest matched at each recorded checkpoint.

| Task | Official | `fmt --check` | `check --deny-warnings --no-cache` | Doc | Limitation | Compiler/runtime bug | Poor message |
|---|---|---:|---:|---:|---:|---:|---:|
| `clib_cli` | PASS | 0 | 0 | 3 | 1 | 0 | 0 |
| `generic_btree` | PASS | 0 | 0 | 0 | 0 | 0 | 0 |
| `zero_alloc_codec` | PASS | 0 | 0 | 2 | 1 | 1 | 1 |
| `http_server` | PASS | 0 | 0 | 1 | 1 | 0 | 1 |
| **Total** | **4/4** | **4/4** | **4/4** | **6** | **3** | **1** | **2** |

**Interpretation.** These are counts by criterion, not 12 failed builds. A missing contract, an actual usage restriction and a bad diagnostic can occur together. Each is counted once in its own category, not once per mention, repeated invocation or reproduction. Two first drafts failed the Grail checker; both were fixed by testers unaided. This audit includes verified discrepancies in the consulted public contracts even when a tester found a working example or rated the matter non-blocking. It does not infer a compiler fault from a tester error. Only handbook/reference material on the allowlist counts as public coverage. Implementation references below were checked by the coordinator after submission, not given to testers.

## Findings and adjudication

### `clib_cli` — official PASS

The frozen source mirrors the header including `pad`, uses C pointer-length view lowering, checks `mini_stats` before reading the result, calls `mini_fnv1a64`, and uses `env::arg_bytes(1)` and recoverable `fs::read` with a fallible entry. The official grader tested two buffers and a missing path. The tester also checked absence of argv, empty and unreadable files, high-bit results and non-UTF-8 paths (journal lines 27–46). The following are not failures of the submitted executable.

- **D1 — FFI approval rule too broad.** Journal lines 13–14 and 50 identify the package question. `docs/ffi.md:247–250` says a package declaring any `extern "C"` function needs root manifest approval. This omits the fetched-dependency qualification in `docs/packages.md:27,91–95,109–114`. In `replay/app` the root explicitly forbids its own unsafe code and has no `[allow]`; its local `path` dependency `localffi` declares the book's `$safe extern "C" lib "c" fn labs`. Update and run both returned 0 and it printed `42`. This is a concrete counterexample, not merely a request for a more prominent standalone example. State when root approval applies, distinguishing local packages and loose files.
- **D2 — `fs::Error.kind()` is not a method.** Coordinator check of the recoverable-read contract consulted in journal lines 14–17. `book/chapters/host-io.md:20–22` gives `kind()` for `fs::Error`. `replay/kind-method` rejected `e.kind()` with `record field is not callable`; `kind-field` using `e.kind` ran and printed `.missing: not found`. `lib/fs.grl:17–25` confirms the field. The tester did not attempt that call; this is a documentation error, not another tester retry.
- **D3 — missing automatic path-display contract.** `book/chapters/host-io.md:10–11,20–22,45–59` documents lossy `env::args()`, raw `arg_bytes` and an example that explicitly calls `to_text_lossy()`. `standard-library.md:377–378` says the error names the path. Neither explains that the *automatic* `fs::Error` text passed through `.context` silently replaces invalid bytes even if argv and I/O use raw paths. The documentation should distinguish the retained path bytes from their rendering. The explicit conversion in the sample is not a contract for the automatic renderer. Journal lines 44–46 encountered precisely this boundary.
- **L1 — default error text cannot distinguish some byte paths.** `replay/path-display` repeats the tester's call chain. Two distinct absent filenames ending in byte `fe` and `ff` each exited 1 with empty stdout and **identical 48-byte stderr**, including `ef bf bd` (U+FFFD); `cmp` agreed. `lib/fs.grl:23–27,35–42` retains the bytes but calls `to_text_lossy()` for display. This is an undocumented display limitation even though no workaround was needed to pass the task. D3 concerns disclosure; L1 concerns the observable loss of identity. No claim that the lookup is lossy or that the status or reason is wrong. The tester successfully opened an existing non-UTF-8 filename. No additional compiler-diagnostic charge for this application text.

### `generic_btree` — official PASS, no charged findings

The order-4 implementation compares generic fields with `<` and `==` at lines 25/28, repairs overflow by promoting entry 2, partitions child links at 3 and grows the root as needed. On replacement it returns the old value without incrementing count. The public methods, optional borrowed result and in-order callback are present. Tests exercise the requested permutation, five overwrites, exact ranks and values for both instantiations and misses. Native and release output passed. The journal's separate 2,048-key tests report occupancy, equal leaf depth and ordered traversal; these are tester evidence, not extra official grades.

- **Non-failures.** The §17 mutable-cursor restrictions in `docs/deliberate-limits.md:130–135` were read before coding. Recursive ascent fits the chosen split algorithm: no rejected descent, abandoned implementation, manual comparison substitute or forced extra bound. `docs/testing.md:36–38` and `book/chapters/bindings.md:11` state the assertion rule without a release exemption. In `replay/assert`, `run --release` printed `count=1` for the side effect in a true assertion. Binding insert results before assertions was a clarity precaution, not a required workaround. Formatter guidance on the long list was actionable. Different heights for opposite insertion orders do not indicate unequal depths within either tree.

### `zero_alloc_codec` — official PASS

The frozen solution checks `Kind::from_u8`, guards complete 5/8/6-byte frames, uses big-endian scalar loads/stores and checked error unions, and compares independent wire vectors, lengths and matching payloads. Helpers exercise all four negative cases from a typed `[64]u8` stack array. The coordinator effects check computes `alloc 0` for all six functions and both derived comparisons. The native and release programs passed.

- **D4 — shared match rule contradicts itself.** The tester noticed this at journal line 13. `book/chapters/enums-and-errors.md:135–137` says of matching through references, including `match (a, b)`, “What it binds is then borrowed.” Lines 290–300 and 327–332 and `docs/reference.md:521–526` correctly distinguish copied concrete scalars from borrowed non-scalars/generics. `replay/match` matches a tuple of two `&A` and uses the two payloads as `u32`, successfully. `match-borrow` requires `&u32` and gets E0004, found `u32`. Qualify the early sentence; count one contradiction, not another for the introductory by-value example.
- **D5 — call terminator rule absent.** Journal lines 33–47. `book/chapters/functions.md:69ff` and `docs/reference.md:593–599` discuss positional, named and defaulted arguments but do not say that the last actual argument cannot carry a comma. The allowlist search for commas and argument lists turned up manifest and match-arm rules, not a call rule. A multiline enum in the same source accepted its last comma. This is a material gap in the call syntax contract, not a claim that every list has identical grammar.
- **L2 — no trailing comma in this multiline call.** `replay/comma` is the tester's first draft extracted as text from the initial write. `replay/no-comma` deletes only the comma after the last byte literal at line 85. Warning-strict uncached checks change from exit 1 to 0. The restriction was undocumented and forced an edit. No evidence that it violates a promise to accept this syntax.
- **P1 — misleading parser error.** `expected a name here, found ` followed by the closing `)` at 86:5. A name is not required for positional arguments. No code/help, no explanation of the trailing comma or missing next argument. The JSON span marks only `)`; point back to the comma and explain its removal. One poor diagnostic, not one charge per symptom.
- **B1 — wrong format version in successful compiler output.** Journal line 78 raised the discrepancy, but did not presume a bug. In `replay/effects` one successful invocation both reports published summaries as “computed effects, format 28” and writes `main.iface` with version byte 31. `iface dump` reports `grail-interface 31`. `docs/reference.md:1087–1094,1729` is correct. The implementation comment at `compiler/native.grl:58794–58796` explicitly refers to the interface row, line 58814 hardcodes 28, while `IFACE_VERSION` at 110139 is 31. This is not evidence of two independent format versions. Count this once as a compiler report-output bug, not an additional error diagnostic or a documentation failure. No wrong allocation result, code generation or runtime failure was found.

### `http_server` — official PASS

The server binds the required loopback port, prints the port, accepts inside a scope, moves each stream to a task, defers close and shuts the borrowed listener down before the final joined close. The reply routine supplies byte length and close headers. The submitted implementation bounds headers and read time, accumulates split headers and drains declared Content-Length bodies. The official grader verified four routes and exit 0. Concurrent draining and descriptor churn are supported by the tester's additional loopback tests, not by the four sequential grader requests alone.

- **D6 — missing timed TCP buffer type.** Journal lines 30–33 and 81. `book/chapters/standard-library.md:81,88,100–102,178` gives `stream.read(&mut buf, timeout_ms: u64)` without typing `buf`. The working example at 167–168 shows a vector but does not state it is mandatory. The actual signature in `lib/socket.grl:446` is `read(&mut self, buffer: &mut []u8, timeout_ms: u64) -> io::Error!u64`, unlike untimed `io::Read` (`docs/reference.md:1389`, `lib/socket.grl:537–538`) taking a mutable slice. State the complete timed signature and distinguish the two interfaces.
- **L3 — timed read cannot fill a mutable tail slice.** The original `replay/read-initial` check fails at 38:46. Minimal `replay/slice` fails too; otherwise identical `vector` succeeds. This forced a different buffering design: a whole 4096-byte vector and append into a separate request vector in the submitted lines 51–56 and 66–74. The existence of an untimed slice method does not restore the requested timeout for this design.
- **P2 — E0004 labels the separator.** Although the tester found the expected/found types clear, the original primary span [1384,1385) is precisely the comma between the slice and the timeout, with no related span. The reduced example does the same at 5:25. The offending expression is `&mut request[used..]`, not punctuation. `docs/diagnostics.md:3–5` describes underlining offending code. Count the mislocation once; the type-check rejection itself was correct.

## Other non-failures and trial integrity

- **CLI.** The single-argument shim, lossy text argv vs byte argv, low-level aborting reads vs `fs::read`, and proper use of narrowly scoped `unsafe` are documented alternatives. No failed build, manifest addition, extra copy or binding workaround was required. The ordinary missing-file exit and null-out contract are not runtime bugs. The invalid-byte display issue above is distinct from documented text argv decoding.
- **Codec.** Typed arrays vs vectors and empty slices are explicitly covered (`docs/reference.md:185–201`); the task required a positive 64-byte buffer and a zero-length *input*, not a zero-length fixed array. Byte-string `const` restrictions are explicit at lines 358–361; passing literal vectors of wire bytes directly as slices did not rescue a failed constant declaration. Exact endian signatures and preconditions exist. Chapter example placeholders are book-source markup with corresponding files under `book/examples/`. No extra charges for initial search terms, standard formatter differences, inline effect placement, effect `fail 1` or `inferred, not declared`.
- **HTTP.** Equality and `?? break` were located, not missing. The first server's reset on unread POST data was an application defect repaired by consuming the declared length; subsequent tests covered large, delayed and in-flight bodies. The client's Python name shadowing, quoting mistakes and test-process cleanup were not Grail failures. The 64 KiB header budget, three-second read timeout and limited HTTP framing support are the submission's scope, not newly discovered language limits. Do not infer full HTTP compliance, an unbounded load guarantee or a formal leak proof from these tests.
- **Tools.** Testers' wrapper escape warnings or rejected Python snippets, ordinary progress messages and correctly localized formatter diffs are not Grail issues. A transient peer transport interruption while transferring coordinator receipts was resolved before freezing; no grade was retried and nothing was run locally. Coordinator-side quoting and receipt-script corrections did not change tester code, grade outputs or replay outputs. The compiler JSON `source` field is its own digest (`docs/diagnostics.md:62–63`), not the external SHA-256 recorded here.
- **Independence.** All four Borg identities stayed on the requested configuration in the observed startup, intermediate and final records. No observed provider/model fallback, delegation, configuration change or follow-up. All 66 tester tool calls are accounted for (11 + 16 + 16 + 23). Each execution wrapper pins `host='archlinux'`, its assigned directory, silent driver, home/compiler and unique caches. No forbidden checkout reads or cross-tester consultation found. The literal “fallback” match in the HTTP verification scan is the language's divergent `??` fallback in the journal, not a model event. A phrase about a “compiler/runtime” bug was journal text, not a source path access. Exact launch messages and public tool arguments are retained under `receipts/`.

## Replay evidence

### Coordinator control receipts

Separate from grading. Each control used its own case directory (also containing isolated `tmp`, `xdg`, `grail-cache`); `localffi` is source input to `app`. Complete command, stream and status records are under `replay/<case>/<label>.{cmd,stdout,stderr,exit}`. Command lines below strip the common compiler path for readability. Source, outputs and status files are hashed in the digest ledger.

| Case / label | Command | Exit | stdout / stderr bytes |
|---|---|---:|---:|
| `app/control` | `run` | 0 | 3 / 209 |
| `app/update` | `update` | 0 | 17 / 0 |
| `assert/control` | `run --release main.grl` | 0 | 8 / 181 |
| `comma/control` | `check main.grl --deny-warnings --no-cache` | 1 | 87 / 0 |
| `comma/span` | `check --json --no-cache main.grl` | 1 | 559 / 0 |
| `effects/control` | `check main.grl --report effects --no-cache --interface exported` | 0 | 1570 / 0 |
| `effects/iface` | `iface dump exported/main.iface` | 0 | 1593 / 0 |
| `kind-field/control` | `run main.grl` | 0 | 20 / 315 |
| `kind-method/control` | `check main.grl --no-cache` | 1 | 93 / 0 |
| `match/control` | `run main.grl` | 0 | 15 / 181 |
| `match-borrow/control` | `check --no-cache main.grl` | 1 | 137 / 0 |
| `no-comma/control` | `check main.grl --deny-warnings --no-cache` | 0 | 3 / 0 |
| `path-display/control` | `build main.grl -o cli` | 0 | 0 / 339 |
| `path-display/fe` | `./cli .absent-\xfe` | 1 | 0 / 48 |
| `path-display/ff` | `./cli .absent-\xff` | 1 | 0 / 48 |
| `read-initial/control` | `check main.grl --deny-warnings --no-cache` | 1 | 215 / 0 |
| `read-initial/span` | `check --json --no-cache main.grl` | 1 | 677 / 0 |
| `slice/control` | `check main.grl --deny-warnings --no-cache` | 1 | 157 / 0 |
| `slice/span` | `check --json --no-cache main.grl` | 1 | 615 / 0 |
| `vector/control` | `check main.grl --deny-warnings --no-cache` | 0 | 3 / 0 |

Exact diagnostic excerpts from the original-attempt replays, with tabs/spaces preserved:

```text
error: expected a name here, found `)`
  --> main.grl:86:5
   |
86 |     );
   |     ^
```

`comma` SHA-256 `e44b6e8ced08cc1ed36d052e4972c72f06cdd513d7a5011ab852cc4e5c77c5aa`; JSON primary byte range [2665, 2666) is `)`, line 86, columns [5, 6). No related span or help.

```text
error[E0004]: type mismatch
  --> main.grl:38:46
   |
38 |         n := stream.read(&mut request[used..], 3000) ?? return;
   |                                              ^ expected `&mut []u8`, found `&mut [u8]`
```

`read-initial` SHA-256 `455a80efa489e582eb37cd965360f6e9cecf1b0688b58cea64f598b9299a3740`; JSON primary byte range [1384, 1385) is `,`, line 38, columns [46, 47). No related span or help.

Effects metadata from the same check and its exported file:

```text
published summaries: non-std modules (computed effects, format 28)
grail-interface 31
main.iface header (decimal): 71 82 73 70 31 1
```

## Independence and environment receipts

Owner decision `2yes` (2026-12-28). Phase 9, Gate 5; Phase 8 report filename retained as requested. All shell work via `borg.exec` on paired `archlinux` with `SDL_AUDIODRIVER=dummy`. Trial root: `/tmp/p9-astra-t17`.

- `GRAIL_HOME=/home/shulgin/grail/.work/gate4-9179ab93f/checkout` (read only)
- `GRAIL_COMPILER=/home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail`
- Coordinator: `/root/phase9-astra-t17`; `openai/gpt-6.3-astra`, effort `max`, speed `standard`.
- Fresh workspaces: `/tmp/p9-astra-t17-<task>`. The C fixture alone used `cc -std=c11 -O2 -c` and `ar rcs` with the object in `/tmp/p9-astra-t17/stage/`; only the header and archive were staged. Other workspaces began empty.
- TMPDIR, XDG_CACHE_HOME and GRAIL_CACHE_DIR are respectively `tmp/`, `xdg/`, `grail-cache/` under `/tmp/p9-astra-t17/trial/<task>/` during the trial and `/tmp/p9-astra-t17/grading/<task>/` when grading. Coordinator controls are separate under `replay/`.
- Each input was just the task’s decoded `brief` string followed by the same procedural constraints customized for its paths. The documentation allowlist was `book/` and `docs/{reference,ffi,authority,style,testing,packages,diagnostics,contracts-guide,deliberate-limits}.md`; checkout compiler sources, libraries, tools, tests, design notes, prior solutions and reports were excluded. No coaching, messages to testers after launch, or follow-up turns. All four were launched before awaiting results via `borg.wait_agent`.

| Tester | Session ID | Final status | Provider/model | Effort | Speed |
|---|---|---|---|---|---|
| `t17-clib_cli` | `01a2bdd4-3617-7e54-bc51-3e3e7fd5b75d` | completed | openai/gpt-6.3-astra | max | standard |
| `t17-generic_btree` | `01a2bdd4-3625-76ea-8efd-9af29c568651` | completed | openai/gpt-6.3-astra | max | standard |
| `t17-zero_alloc_codec` | `01a2bdd4-3634-7d02-b5d6-68b9b3c7a231` | completed | openai/gpt-6.3-astra | max | standard |
| `t17-http_server` | `01a2bdd4-3640-723f-b527-c755cedb2908` | completed | openai/gpt-6.3-astra | max | standard |

Borg `spawn_agent`, `list_agents`, `inspect_agent` and session action records were checked for identity, settings, fallback and delegation. These receipts concern Borg-visible activity, not private provider telemetry. Paths below are relative to the trial root.

`receipts/verification.txt` — 1450 bytes, SHA-256 `e277167616684dc6b82a8e22cb24d26c4ea0da73e5b753b96a08200baba4488b`

``````text
clib_cli 01a2bdd4-3617-7e54-bc51-3e3e7fd5b75d /root/phase9-astra-t17/t17-clib_cli
  spawn/list+inspect: openai/gpt-6.3-astra max standard; completed ; descendants: 0
  user inputs 1 prompt matches: True
  public tools: 11 alerts:
  host references: 5 prompt sha256: df82656ae97fb73bcacf6171c32d1dfe312c1a8f7a3cf3739f930efc4cfa9c37
generic_btree 01a2bdd4-3625-76ea-8efd-9af29c568651 /root/phase9-astra-t17/t17-generic_btree
  spawn/list+inspect: openai/gpt-6.3-astra max standard; completed ; descendants: 0
  user inputs 1 prompt matches: True
  public tools: 16 alerts:
  host references: 4 prompt sha256: a7002777edf47277ac33dcfc61f703783bb564dc0a89912aab1b947a4617e580
zero_alloc_codec 01a2bdd4-3634-7d02-b5d6-68b9b3c7a231 /root/phase9-astra-t17/t17-zero_alloc_codec
  spawn/list+inspect: openai/gpt-6.3-astra max standard; completed ; descendants: 0
  user inputs 1 prompt matches: True
  public tools: 16 alerts:
  host references: 4 prompt sha256: bff49a241c4b28943c14b7b7be2ac752b81576e8aef7ed377c15fe9dbe0e23dd
http_server 01a2bdd4-3640-723f-b527-c755cedb2908 /root/phase9-astra-t17/t17-http_server
  spawn/list+inspect: openai/gpt-6.3-astra max standard; completed ; descendants: 0
  user inputs 1 prompt matches: True
  public tools: 23 alerts:
  16 xt`, `?`, `??` including divergent fallback; searched `control-flow.md` for loop/break a
  host references: 5 prompt sha256: e2cde66535550590516492d4b03e3d453c83041d32d57716d5c5a90f0457f839
``````


## Official and supplemental grading receipts

Full pin/freeze receipts, digest ledger, and all four verbatim tester journals are archived on `archlinux` at `/tmp/p9-astra-t17/newcomer-trial-phase8-t17.md` (109825 bytes, SHA-256 `f2090bbdbc5c3ac58d529beed7f8d00899aa51bc85b777f210c83d214d39ed0d`).


At this revision `tools/grade-newcomer-p5.mjs:206–213` reads `--task` and `--dir`, not positional arguments, and calls `buildCompiler()` without `--compiler`. The requested positional prefix was retained and these three flags appended for the **single** official invocation per task. The unchanged script grades `<dir>/main.grl`. No usage-only or repeat official run. Supplemental checks ran in the same frozen directory. Grader products (including its regenerated C fixture) were moved to `grading/<task>/products/`; only the two byte-compared files per task remain in `graded/`. Blank streams are explicitly indicated.

### clib_cli

**grade**, exit **0** | cwd `/home/shulgin/grail/.work/gate4-9179ab93f/checkout`

``````text
bun tools/grade-newcomer-p5.mjs clib_cli /tmp/p9-astra-t17/graded/clib_cli/main.grl --task clib_cli --dir /tmp/p9-astra-t17/graded/clib_cli --compiler /home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail 
``````

`receipts/official/clib_cli.grade.stdout` — 62 bytes, SHA-256 `e7c8ff2dd2109c91d64a3eadb0d63442711139f5eed9a6e5092fc8f28c08a010`

``````text
PASS [clib_cli]: 2 data files + missing-file clean error PASS
``````

`receipts/official/clib_cli.grade.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**fmt**, exit **0** | cwd `/tmp/p9-astra-t17/graded/clib_cli`

``````text
/home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail fmt --check /tmp/p9-astra-t17/graded/clib_cli/main.grl 
``````

`receipts/official/clib_cli.fmt.stdout` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

`receipts/official/clib_cli.fmt.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**check**, exit **0** | cwd `/tmp/p9-astra-t17/graded/clib_cli`

``````text
/home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail check --deny-warnings --no-cache /tmp/p9-astra-t17/graded/clib_cli/main.grl 
``````

`receipts/official/clib_cli.check.stdout` — 3 bytes, SHA-256 `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

``````text
ok
``````

`receipts/official/clib_cli.check.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

### generic_btree

**grade**, exit **0** | cwd `/home/shulgin/grail/.work/gate4-9179ab93f/checkout`

``````text
bun tools/grade-newcomer-p5.mjs generic_btree /tmp/p9-astra-t17/graded/generic_btree/main.grl --task generic_btree --dir /tmp/p9-astra-t17/graded/generic_btree --compiler /home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail 
``````

`receipts/official/generic_btree.grade.stdout` — 77 bytes, SHA-256 `5657917d0fc20a5f1e5f81e79370a9d177b117ef45b994b0297ad2cc47c90f8c`

``````text
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
``````

`receipts/official/generic_btree.grade.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**fmt**, exit **0** | cwd `/tmp/p9-astra-t17/graded/generic_btree`

``````text
/home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail fmt --check /tmp/p9-astra-t17/graded/generic_btree/main.grl 
``````

`receipts/official/generic_btree.fmt.stdout` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

`receipts/official/generic_btree.fmt.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**check**, exit **0** | cwd `/tmp/p9-astra-t17/graded/generic_btree`

``````text
/home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail check --deny-warnings --no-cache /tmp/p9-astra-t17/graded/generic_btree/main.grl 
``````

`receipts/official/generic_btree.check.stdout` — 3 bytes, SHA-256 `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

``````text
ok
``````

`receipts/official/generic_btree.check.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

### zero_alloc_codec

**grade**, exit **0** | cwd `/home/shulgin/grail/.work/gate4-9179ab93f/checkout`

``````text
bun tools/grade-newcomer-p5.mjs zero_alloc_codec /tmp/p9-astra-t17/graded/zero_alloc_codec/main.grl --task zero_alloc_codec --dir /tmp/p9-astra-t17/graded/zero_alloc_codec --compiler /home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail 
``````

`receipts/official/zero_alloc_codec.grade.stdout` — 75 bytes, SHA-256 `aed21ee990a68233b36139dc4c9891b442b65865b3a78799be7b03fd83a3996a`

``````text
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
``````

`receipts/official/zero_alloc_codec.grade.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**fmt**, exit **0** | cwd `/tmp/p9-astra-t17/graded/zero_alloc_codec`

``````text
/home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail fmt --check /tmp/p9-astra-t17/graded/zero_alloc_codec/main.grl 
``````

`receipts/official/zero_alloc_codec.fmt.stdout` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

`receipts/official/zero_alloc_codec.fmt.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**check**, exit **0** | cwd `/tmp/p9-astra-t17/graded/zero_alloc_codec`

``````text
/home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail check --deny-warnings --no-cache /tmp/p9-astra-t17/graded/zero_alloc_codec/main.grl 
``````

`receipts/official/zero_alloc_codec.check.stdout` — 3 bytes, SHA-256 `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

``````text
ok
``````

`receipts/official/zero_alloc_codec.check.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

### http_server

**grade**, exit **0** | cwd `/home/shulgin/grail/.work/gate4-9179ab93f/checkout`

``````text
bun tools/grade-newcomer-p5.mjs http_server /tmp/p9-astra-t17/graded/http_server/main.grl --task http_server --dir /tmp/p9-astra-t17/graded/http_server --compiler /home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail 
``````

`receipts/official/http_server.grade.stdout` — 64 bytes, SHA-256 `740809e2d3be61133bb083858f1fad28f1d882997a041381c3c80f7d6a09e028`

``````text
PASS [http_server]: port=42915, 4 routes + graceful exit 0 PASS
``````

`receipts/official/http_server.grade.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**fmt**, exit **0** | cwd `/tmp/p9-astra-t17/graded/http_server`

``````text
/home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail fmt --check /tmp/p9-astra-t17/graded/http_server/main.grl 
``````

`receipts/official/http_server.fmt.stdout` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

`receipts/official/http_server.fmt.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

**check**, exit **0** | cwd `/tmp/p9-astra-t17/graded/http_server`

``````text
/home/shulgin/grail/.work/gate4-9179ab93f/checkout/.work/native/758639e9f62b4d5a0ab75ac2/grail check --deny-warnings --no-cache /tmp/p9-astra-t17/graded/http_server/main.grl 
``````

`receipts/official/http_server.check.stdout` — 3 bytes, SHA-256 `dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22`

``````text
ok
``````

`receipts/official/http_server.check.stderr` — 0 bytes, SHA-256 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`

_(empty)_

