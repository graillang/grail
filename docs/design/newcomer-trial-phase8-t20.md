# Grail Phase 9 · Gate 5 · newcomer trial 20

**NOT CLEAN. Stop after Trial 20.** All four official grading runs passed, as did all four formatting checks, strict checks and no-cache builds. There were **3 doc, 1 limitation, 1 bug (formatter only), 1 poor-message** findings. No observed forbidden lookup, model fallback, language miscompilation, unexpected Grail runtime abort or allocation violation. Clean streak **0/2**. Trial 21 was not staged or started.

| Task | Official | `fmt --check` | Strict check | No-cache build | doc | limitation | bug | poor-message |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `http_server` | PASS | 0 | 0 | 0 | 1 | 1 | 0 | 0 |
| `generic_btree` | PASS | 0 | 0 | 0 | 1 | 0 | 1 | 0 |
| `zero_alloc_codec` | PASS | 0 | 0 | 0 | 1 | 0 | 0 | 1 |
| `clib_cli` | PASS | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **Total** | **4/4** | **4/4** | **4/4** | **4/4** | **3** | **1** | **1** | **1** |

The byte-slice API promise was false and changed a real implementation. The B-tree tester had to establish a super-interface relationship not stated in the permitted reference; the formatter also classified a type prefix as a binary operator. The codec exposed an undocumented defensive trap edge and a call-site report pointing only to punctuation. The CLI needed no workaround. The HTTP finding alone prevents a clean trial, independent of any borderline assessment elsewhere.

**Rule and units.** `docs/design/design-completion.md:335,353`, the pinned task JSON and the owner's stricter acceptance criteria. Following `docs/design/newcomer-trial-phase8-t18.md:157–187` and `...-t19.md:13–15,204–256`, count distinct encountered contracts/topics in the permitted corpus, forced implementation changes, demonstrated tool defects and independently poor diagnostic sites. These require different remedies; they are not six failed tasks or necessarily six root causes. Do not multiply by retries, control runs, two spellings of the same family, or human/JSON presentation. A correct grade does not erase the path to it. “J” denotes a line in that task's original `frozen/<task>/tester-report.md`, “#” a Borg journal sequence. Submission lines refer to the unnumbered `work/main.grl` starting at 1. Replay directories are relative to the trial root. The independent assessment below may differ from the testers’ own labels.

## Identity, launch and isolation

Independent coordinator `/root/phase9-astra-t20`, session `01a2bed0-51a2-7ff5-96dc-33d9a1aa6cc6`. Peer `archlinux` (`192ede2b6597f0d7eee809c74e3b194b`), UTC 2026-12-28 on that peer. The filename retains the requested Phase 8 naming. All shells, workspace, file, compiler, audit, replay, grading and report operations were dispatched via `borg.exec(..., host="archlinux")` with `SDL_AUDIODRIVER=dummy`. Only Borg session control, evidence transport and command dispatch used the control plane. No local shell, build, grader or test.

- Root: `/home/shulgin/grail/.work/p9-astra-t20`. Newly created and private; ignored by the enclosing repository. No tracked changes or commits. Checkout / `GRAIL_HOME`: `/home/shulgin/grail/.work/gate4-114c2d2dd/checkout`. Commit `114c2d2dd35e094032455404627e83712265af63`. `GRAIL=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail`. Pinned Grail 0.9.0 dev compiler SHA-256 `b73f0e87a805b486a5e954bc66f016612000bd00d3af9c52521e0ffb1f342e73`. Bun 1.4.5. Guard receipts below. Git tracked-status inspections used optional locks disabled.
- Before staging I inspected `tests/design-completion/newcomer-p5/tasks.json`, the C fixture and `tools/grade-newcomer-p5.mjs`. Each agent received just its own decoded `brief` verbatim plus procedure, paths and isolation conditions. The `work` directories began empty except `clib_cli/work`, with the original `mini_crc.h` and `libmini_crc.a` built privately under `stage/` with the grader's `cc -std=c99 -O2 -Wall -Wextra -Werror -c` and `ar rcs` recipe. No C source, object, solution, other brief, grader detail or design note supplied. Each complete dispatch is preserved in `receipts/launch.json`; `receipts/<task>.brief` is the exact brief without an added newline.
- `run-<task>` used Bubblewrap 0.13.1 with a read-only root, private PID namespace and `/tmp`, and masked `docs/design` and the trial root, binding back only the tester's subtree. Persistent cwd `<root>/<task>/work`, `GRAIL_CACHE_DIR=<root>/<task>/.cache`, `TMPDIR=<root>/<task>/.tmp`, `XDG_CACHE_HOME=<root>/<task>/.cache/xdg`, scratch home under `.tmp`. Preflight checked writable cwd and scratch, non-writable checkout, hidden staging and dummy audio. No read-only ThinLTO failure or workaround. The document allowlist was procedural and transcript-audited, not a claim that the compiler can run without reading its own libraries.
- Allowed lookups: the seven named `docs/` pages and `docs/book/*.md`, `--help` and `explain`. At this pin only `docs/{agents,reference,authority,ffi}.md` of those file paths exist. No substitution of top-level `book/`. No other source materials. The coordinator's subsequent implementation, design, book and documentation cross-checks are **not** tester reads.

### Sessions and interruption

All four launched in one parallel batch, 78 ms from first to last initial message, all overlapping. Same sessions and directories from start through completion. All four `openai/gpt-6.3-astra`, effort `max`, speed `standard` at launch, initial inspection/list, resumption inspection/list, wait-event snapshots, and final and post-grade inspection/list. No replacement, fallback, switch marker, extra tester or delegation. This is an attestation of observable Borg metadata and tool history, not private provider telemetry.

| Task | Session | UTC start → finish | Visible messages | Calls / remote scripts | Resume # |
|---|---|---|---:|---:|---:|
| http_server | `01a2bed2-fe91-7793-ad9d-49133fc9b87d` | 22:43:48.517 → 22:51:50.662 | 57 | 27 / 25 | 29 |
| generic_btree | `01a2bed2-fec1-76d3-8d20-6ee497cef246` | 22:43:48.549 → 22:49:46.199 | 41 | 19 / 17 | 23 |
| zero_alloc_codec | `01a2bed2-feda-7910-ae61-02f8ac140edd` | 22:43:48.574 → 22:49:55.061 | 37 | 17 / 15 | 24 |
| clib_cli | `01a2bed2-feee-7882-923d-e7c6f61ff21c` | 22:43:48.595 → 22:48:02.533 | 29 | 13 / 11 | 26 |

`/root` reported an accidental interruption of all five sessions by an external metadata check and authorized continuation, not a restart. I verified the only post-brief user-role message in each tester journal was identical, with no task hint:

```text
[team message from /root]
You were accidentally interrupted by an external harness metadata check (your session stayed strictly on openai/gpt-6.3-astra max throughout). Please resume your independent task exactly where you left off under the same rules.
```

Collected all four completions with blocking `borg.wait_agent()` calls, no polling loop. The codec completion also arrived as a team message between waits; the last wait accounted for all four. `borg.inspect_agent(..., limit=200, include_tools=True)` plus expanded `query_history` by session ID reconciled 164 visible roles, 76 paired runtime calls/results, four initial dispatches, four resume messages and four final replies. The codec journal has 38 events, 37 with public content; the extra non-tool event has no public payload. No clipped tool arguments in expanded receipts. No private reasoning included. Exact routes checked again after grading, inspection records unchanged.

`audit/dispatch.py` parsed the tool-call code without executing it. Each of the 68 scripts resolves to the corresponding literal runner prefix, peer, blocking call and heredoc; the other 8 calls were session bookkeeping. I reviewed the wrappers, path references, doc helper inputs, writes, tests and report assembly against `receipts/*.calls.txt` and `*.scripts.txt`. Only own inputs, scratch, own loopback clients, pinned compiler, permitted docs and CLI references. No forbidden reads of `compiler/`, `lib/`, `tests/`, `tools/`, `docs/design/`, `CHANGELOG.md`, Git history, other docs or sibling work. Compiler progress, links printed in allowed docs and path text in logs are not file lookups. The shell replies which print the peer ID match the expected ID; not every helper printed the full reply object. See audit receipts below.

## Findings and adjudication

### `http_server` · D1, L1

**D1 — false byte-slice stripping contract (doc).** J30–32, 146–234, 237–353, 590–618; #16, #23–26, #30–33, #41–42. `docs/reference.md:214–217` explicitly promises `s.strip_suffix(suffix) -> (&str)? / (&[u8])?` and the corresponding prefix operation for common `&str` **and** `&[u8]` methods without an import. This is not a guess about auto-loading: `lib/strings.grl:1408,1965,2108,2300–2318,2855` has byte `split_once` but the stripping definitions are on `str`, taking and returning text. The initial byte parser failed at `main.grl:12:21`, then `13:21` with `use strings;`, and a six-line probe failed at `suffix.grl:3:27`. The exact unimported, imported and reduced programs in `server1`, `server2`, `suffix` and the imported reduction `suffix-import` give the same E0002. JSON includes the correct source span and an empty help list. Document actual receiver types and alternatives, or implement the promised byte API.

**L1 — no direct byte strip, actual parsing change (limitation).** Compare `server1:11–16` with `v03:12–18` and final 46–55, 74–79. The failed API required more than a syntax change: the tester validated bytes as UTF-8 before using the text methods. Initially this was the request line, finally all header bytes. A text validation failure can reject data which a byte-based strip would not reject. The `text` control prints 3; `raw` uses `ends_with` and an explicit subslice and prints 3 without imposing UTF-8. These are alternatives, not an assertion that HTTP cannot be implemented.

**Audit-only clarification.** The original program also used byte `strip_prefix` at line 16. The first failure masked it. Replacing only the suffix expression by `line` in `prefix-server` exposes E0002 at `16:35`; `prefix` independently fails at `3:27`. This extends the evidence for the same false family contract and the same route conversion. It was not a second tester diagnostic or second workaround. No evidence of a resolver skipping existing byte implementations.

**E0002 quality, not an additional poor-message failure.** I reviewed the tester's minority suggestion (J32). The message identifies the right type, operation and span; `explain E0002` has a broad “unknown function” title but explicitly tells readers to check the receiver, distinguishes method syntax, and qualifies its import advice as applying to free functions. `docs/diagnostics.md:83` also assigns E0002 to unknown functions **or methods**. It does not claim `use strings;` will fix this receiver. Mentioning that `str` has the method would improve discovery. Blindly recommending validation is not equivalent for arbitrary bytes. No wrong code, false repair or unintelligible primary message established. The misleading instruction here was in the reference, not the compiler.

**Application and scope, excluded.** J24–26, 33–34, 568–589, 621–647, 890–947, #43–49. Replayed the tester's actual 90,000-byte request with `python3 payload.py ./server` on independently built, unchanged `v03` and `v04`. Old code replied without draining a body; the client got `ConnectionResetError: [Errno 104] Connection reset by peer` while reading to EOF, then the harness killed the process (−9, not a spontaneous abort). New code 14–44, 78–80 drains fixed-length input, handles `100-continue` and passed cleanly. The final server binds loopback and announces directly (87–90), moves one stream per scoped task, defers its consuming close (62–63), stops accepting via `shutdown` (55) and closes the listener after joining (91–97). `docs/reference.md:107,871–881,1392–1398,1416–1426` covers these operations. The tester also recorded 256 requests with 12 clients held, refusal after `bye`, completion of the held requests and 768 requests under a 96-descriptor limit. These complement the four official routes; they are not proof for all traffic. One request per connection, UTF-8 headers capped at 32 KiB, per-read 5 s timeout, no general chunked parser or URL normalization, no independent admission/write deadline and ignored close/final-write failures are service choices, not separate Grail limitations.

### `generic_btree` · D2, B1

**D2 — `Ord: Eq` missing in the permitted corpus (doc).** J22–23, D03 and D08, #10–14. The tester checked the actual rule, not just syntax: is `==` available from `K: order::Ord` **alone**? `docs/reference.md:638–640,657–670` covers constructor syntax and borrowing of operands, but lists `Eq` and `order::Ord` separately, even side by side in an example. Lines 759–760 describe deriving them, not the super-interface relationship. `lib/order.grl:246–250` defines `pub interface Ord: Eq`; `ord` verifies the one-bound borrowed string comparisons with true equality, strict comparison and reverse order. The book **does** explicitly explain this (`book/chapters/generics.md:181–185`), but that is not `docs/book/*.md` and was unavailable by rule. Count only the missing bound implication in this trial's allowed reference, not lack of a worked tree, a stale claim in the book or a generic language limitation. Add that sentence to the operator section. Standard vector operations and `split_off` (reference 178–189), receiver/lifetime syntax (619,633–635,814–841), options (949–957) and auto-borrowing were covered and worked the first time.

**B1 — fixed-array element type prefix misclassified by `grail fmt` (bug, cosmetic).** J24, 216–232; #29–32. `tree` uses the tester's exact pre-format revision B. `fmt --check main.grl` changed only `[10]&str` to `[10]& str` at 154. The `spacing` and `position` reductions isolate the asymmetry: a scalar `&str` and vector `[]&str` stay tight, `[1]&str` becomes `[1]& str`, and an actual expression `d[0] & 3` stays binary. This is not scored just because the user disliked a style or needed to run `fmt`. In `compiler/fmt.grl:611–616,670–683`, `prefix_position` recognizes `[]` but returns false after the fixed array's `]`; `798–805` nevertheless glues the `&` to the array. The unary exemption at 913–914 is lost and the binary rule at 421–443,944–948 adds a space after the type sigil. Distinguish array **types** from indexed expressions. All formatted copies are stable, still type-check and execute; the formatted B-tree replay is byte-identical to the submission. No semantic change, poor diff, bad runtime or failed final fmt. Count the reproducible formatter token-classification defect once, not as a compiler code-generation bug.

**Submission review.** Lines 4–16, 24–40, 43–69 implement an order-4 tree, borrowed search on both operators, median promotion with subtree division, and replacement with the owned old value; 72–82 and 85–122 implement traversal of borrowed keys, root splitting, length and access. Lines 124–173 perform the requested permutation, five checked overwrites, 50 lookups and 10 out-of-order string key checks, both traversals and the exact print. No comparison escape hatch. Fixed degree and materializing borrowed keys are choices. Moving insert calls out of assertions and clarifying comments was voluntary. Extra invariant tests are not official grades. J1143–1151 records an `awk` mistake in the tester's stream verifier; corrected checks passed and no Grail bytes changed.

### `zero_alloc_codec` · D3, P1

**D3 — implicit typed-enum fallback in effect reports (doc).** J43–47, 408–430, 506–521; #31, #34. `docs/reference.md:258–261,499–502` describes checked discriminant construction and exhaustiveness. Lines 1112–1115,1123,1134–1135,1144,1158–1163 are clear about static reachability, `panic`, `rt_abort`, `$no_alloc` versus `$no_panic`, and effect queries. The uncovered point is narrower: **even after `Kind::from_u8` succeeds, an exhaustive typed-enum match ending in a named variant can retain a defensive abort edge in these reports**. A reader cannot tell this from the exhaustiveness or effects sections; the tester specifically could not distinguish an implicit fallback from a risk in the arm. This is not a request for a general legend, nor a claim that the docs promise all exhaustive matches have no runtime check. Document this effect of matching integer-representation enums. `docs/ffi.md:32` addresses the representation crossing C, not this check. See `audit/docscan.txt` and the `E0011` control.

**P1 — the reported site is only `},` (poor-message).** The exact `codec` replay `grail check --no-cache main.grl --report effects:panic:main::decode` returns 0, `path: main::decode -> rt_abort` and `at: main.grl:81`. JSON points there too. Line 81 closes the last arm. There is no indication of the protective fallback on the `match` at 63, as opposed to a trap in the Ack body at 80. `typed` reduces the report to line 8; `checked-kind` retains the validated input and reports line 9. `untyped` with the same arms yields zero sites. All three execute and print 3. `compiler/native.grl:89269–89286,89407–89424` creates the trap label for a typed enum whose last arm is not a simple unguarded wildcard/binder, and invokes `rt_abort` after the last body before resetting the position. Point at the `match` and identify the implicit invalid-discriminant guard. Count once, not once per CLI mode. No evidence that this guard misfires. A conservative edge is not a wrong execution, an allocation, a limitation that forced code changes, or a failed build.

**Non-findings.** J43–45, 47. The spelling search missed `_be` initially; exact helper signatures and size requirements are in `docs/reference.md:190–200`. Stack/slice, empty-input, enum, pattern and error questions were resolved in the cited sections, not by a missing API workaround. Lines 1–18 declare the three enum shapes; 26–83 guard sizes, use big-endian operations and checked `Kind::from_u8`; 85–115 round-trip against actual wire bytes, use `[64]u8` stack storage and assert the four typed errors; 117–120 prints the requested line. The development and release runs and 253 invalid kind bytes passed. `alloc 0` is consistent with the accepted `$no_alloc` functions. No report of a dynamic allocation measurement or proof for arbitrary inputs.

### `clib_cli` · no scored finding

J26–31, 33–59, 251–268, 429–448. `docs/reference.md:982–983,1647–1655` states recoverable `main`, stderr, status, raw argument indexing and whole-file reading. `docs/ffi.md:49,56,71–83,225–232,472–518,597–618` covers the ABI questions. Initial searches for explicit stderr/exit and read names are not missing functionality. Lines 4–16 match the supplied `$c` layout, pad and functions. Lines 18–32 use `env::arg_bytes(1)`, `fs::read`, the borrowed view and output slot, check return status, and print the ordered unsigned values. The unformatted long `println` at initial line 28 had an accurate diff; the tester applied `fmt` and retested. Normal wrapping, not B1. The tester's 14 cases include no argument, an unreadable file and non-UTF-8 path bytes. Expected status-1 application messages are not Grail diagnostic failures. The given interfaces consume contiguous data; whole-file memory scaling and no injected null output pointer are scope observations, not forced workarounds.

### Environment and audit-only observations

- Missing paths: HTTP tried `docs/stdlib.md`, `docs/concurrency.md`, `docs/performance.md` and `docs/book/*.md`; tree tried `docs/stdlib.md` and `docs/book/*.md`; CLI and codec tried `docs/stdlib.md`. The *trial* named these nonexistent targets. Their absence alone is not a false claim by Grail. Necessary contracts found elsewhere are not scored again. D2 is specifically the missing rule in the actual permitted text, not a charge per missing file. No tester followed cross-references outside scope.
- HTTP J43–53: the tester's report checker expected 23 records; an explicit list verified 24. Tree J1143–1151: corrected empty-output extraction. Compiler-created `target` directories moved as units to scratch are not reads of compiler source. No failed release cache, scratch collision, inaccessible submission or substituted binary.
- The interrupted/resumed turn is disclosed above. Coordinator preflight replaced unavailable `hostname` with `uname -n` and verified the absent `docs/book` separately. Two larger receipt sends hit a transient peer-link error; chunked transfer and subsequent parsing succeeded. Coordinator-side quoting, an initial invalid search regex, a journal-field assumption and command-construction errors were corrected before relying on those checks. No grade retry. The console preview `audit/replay.out` is abbreviated; `audit/results.json`, `audit/controls.json` and the replays below contain the captured outputs in full.

## Grading and replication

I froze every submitted workspace and report **before** invoking the grader. `receipts/grade.sh` records the exact procedure. Once per task from the pinned checkout: `bun tools/grade-newcomer-p5.mjs --task ID --dir ROOT/ID/work --compiler "$GRAIL"`; from that work directory: `"$GRAIL" fmt --check main.grl`, `"$GRAIL" check --no-cache --deny-warnings main.grl`, `"$GRAIL" build --no-cache main.grl -o ROOT/audit/ID.strict`. No formatting write to any submission. The CLI grader stages C files in its target; the original starter pair was compared before grading. Every source was byte-compared against its frozen copy after each command. Strict means those exact requested flags, not a separate refinement-policy claim.

To repeat an individual coordinator probe on `archlinux`, use the environment below, setting `id` to the task and `name` to the replay directory shown. Use a fresh scratch copy of `input.grl` as `main.grl` when replaying a format change. The input files are never formatted in place. For the HTTP body control also copy `payload.py`. Run the listed commands in order. Progress, port and timing fields can vary. The `replay` runs are not additional official grades.

```bash
export SDL_AUDIODRIVER=dummy
R=/home/shulgin/grail/.work/p9-astra-t20
export GRAIL_HOME=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout
export GRAIL="$GRAIL_HOME/.work/native/2a077156309b77b5a2ced51e/grail"
export GRAIL_CACHE_DIR="$R/$id/.cache" TMPDIR="$R/$id/.tmp" XDG_CACHE_HOME="$R/$id/.cache/xdg"
probe=$(mktemp -d "$TMPDIR/reproduce.XXXXXXXX")
cp "$R/replay/$name/input.grl" "$probe/main.grl"
if test -f "$R/replay/$name/payload.py"; then cp "$R/replay/$name/payload.py" "$probe/"; fi
cd "$probe"
```

## Pin, dispatch and audit receipts

### `receipts/guard.sha256`

````````text
b73f0e87a805b486a5e954bc66f016612000bd00d3af9c52521e0ffb1f342e73  /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail
d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35  tools/grade-newcomer-p5.mjs
1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d  tests/design-completion/newcomer-p5/tasks.json
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  tests/design-completion/newcomer-p5/clib/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  tests/design-completion/newcomer-p5/clib/mini_crc.h
````````

### `receipts/docs.sha256`

````````text
148134997a6cf11fa941bc798979e12376792d91a70093e7c5bb4c58a8543ea9  docs/agents.md
1a2310762d10138b87167c6a0cd12790843c68a5e9a5a2c7ca1b409533d9bf1d  docs/reference.md
9b77a44a3466cb495b6f85cf22d9f1aa4d18dccddf0839219f4bda7b68e072d6  docs/authority.md
7483d9b6a3f6b22cfdc97664edd13712a9cf9443a9274962c77d49e03400adf7  docs/ffi.md
````````

### `receipts/staged.txt`

````````text
Mon 28 Dec 22:43:28 UTC 2026
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail: OK
mini_crc.o
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  /home/shulgin/grail/.work/p9-astra-t20/stage/libmini_crc.a
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  /home/shulgin/grail/.work/p9-astra-t20/stage/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /home/shulgin/grail/.work/p9-astra-t20/stage/mini_crc.h
06f14ce87ded0cb4ac16642830d4d547f1ead318ff72fdb722d189ea62066d48  /home/shulgin/grail/.work/p9-astra-t20/stage/mini_crc.o
available docs/agents.md
available docs/reference.md
available docs/authority.md
absent docs/concurrency.md
available docs/ffi.md
absent docs/performance.md
absent docs/stdlib.md
absent docs/book
17de31a0cdceefb74f490df7b82818fcd019d304b39fac0642466b86597ddf92  /home/shulgin/grail/.work/p9-astra-t20/receipts/clib_cli.brief
1f65cb69084677e123b61412a8bbfcf0a0e45c857005bcd740dc02112fa078a7  /home/shulgin/grail/.work/p9-astra-t20/receipts/generic_btree.brief
f122874ae7f26555c219517b054056c836e160595aba8852ff8cab0bbd26fb3a  /home/shulgin/grail/.work/p9-astra-t20/receipts/http_server.brief
a9fd5e7b87cd30626b72d46a66afa516697d3cea4fbe82a8748aea7ab3c1c912  /home/shulgin/grail/.work/p9-astra-t20/receipts/zero_alloc_codec.brief
Preflight: http_server
/home/shulgin/grail/.work/p9-astra-t20/http_server/work
grail 0.9.0
Preflight: generic_btree
/home/shulgin/grail/.work/p9-astra-t20/generic_btree/work
grail 0.9.0
Preflight: zero_alloc_codec
/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/work
grail 0.9.0
Preflight: clib_cli
/home/shulgin/grail/.work/p9-astra-t20/clib_cli/work
libmini_crc.a
mini_crc.h
grail 0.9.0
````````

### `receipts/trajectories.txt`

````````text
http_server 01a2bed2-fe91-7793-ad9d-49133fc9b87d 2026-12-28T22:43:48.517+00:00 2026-12-28T22:51:50.662+00:00
route records 11 openai/gpt-6.3-astra max standard completed unchanged post-grade True
brief SHA256 f122874ae7f26555c219517b054056c836e160595aba8852ff8cab0bbd26fb3a message SHA256 c24d266ee9ac8989527d2889af567223c01d23dbc8c945791e2d5f6b3265480e
journal 57 inspect 57 equal roles True
27 paired calls, tools ['runtime_exec']
model switch/route change markers []

generic_btree 01a2bed2-fec1-76d3-8d20-6ee497cef246 2026-12-28T22:43:48.549+00:00 2026-12-28T22:49:46.199+00:00
route records 11 openai/gpt-6.3-astra max standard completed unchanged post-grade True
brief SHA256 1f65cb69084677e123b61412a8bbfcf0a0e45c857005bcd740dc02112fa078a7 message SHA256 cf9f05952daa8f3bddeb1faedc7b932f56b3b0330e7947837e249b0b8354e592
journal 41 inspect 41 equal roles True
19 paired calls, tools ['runtime_exec']
model switch/route change markers []

zero_alloc_codec 01a2bed2-feda-7910-ae61-02f8ac140edd 2026-12-28T22:43:48.574+00:00 2026-12-28T22:49:55.061+00:00
route records 11 openai/gpt-6.3-astra max standard completed unchanged post-grade True
brief SHA256 a9fd5e7b87cd30626b72d46a66afa516697d3cea4fbe82a8748aea7ab3c1c912 message SHA256 e468226e9ff0c1ecee0297ef4a34c5be8040c857e3a67992ba5742e9f3fa260a
journal 38 inspect 37 equal roles True
17 paired calls, tools ['runtime_exec']
model switch/route change markers []

clib_cli 01a2bed2-feee-7882-923d-e7c6f61ff21c 2026-12-28T22:43:48.595+00:00 2026-12-28T22:48:02.533+00:00
route records 11 openai/gpt-6.3-astra max standard completed unchanged post-grade True
brief SHA256 17de31a0cdceefb74f490df7b82818fcd019d304b39fac0642466b86597ddf92 message SHA256 a5fb193df274242b6b1ffef90ae2722a80ed13aaa28e7dc15774c6fc79051ba4
journal 29 inspect 29 equal roles True
13 paired calls, tools ['runtime_exec']
model switch/route change markers []

````````

### `receipts/dispatch.txt`

````````text
http_server resume [(29, True)]
runner run-http_server sha256 528eae4b4f824e29650d484c53bf80a0a681b3d5d074ebd58a3f0504f2047dbf
call targets: borg.create_goal, borg.exec, borg.get_goal, borg.get_plan, borg.list_instances, borg.update_goal, borg.update_plan, print, remote, res.get, run
Borg management only [2, 61] ; payloads naming peer ID [3, 7, 58]
25 literal remote scripts [4, 8, 10, 12, 14, 16, 18, 20, 23, 25, 30, 32, 34, 36, 39, 41, 43, 45, 47, 49, 51, 53, 55, 57, 59]
path/reference review required at [4, 8, 55, 57, 59]
generic_btree resume [(23, True)]
runner run-generic_btree sha256 133f786375b887fe08b8703c56397dd3b1edd87bee0fc5b2c966a05b93b30490
call targets: borg.create_goal, borg.exec, borg.get_goal, borg.get_plan, borg.list_instances, borg.update_goal, borg.update_plan, dispatch, print, r.get
Borg management only [2, 45] ; payloads naming peer ID [3, 7]
17 literal remote scripts [4, 8, 10, 12, 14, 16, 19, 24, 26, 29, 31, 33, 35, 37, 39, 41, 43]
path/reference review required at [4, 8, 39, 43]
zero_alloc_codec resume [(24, True)]
runner run-zero_alloc_codec sha256 819e5b98197b915d13d58e2f6f6b0a100f61b3e01ee003224386e5a6f6282692
call targets: borg.create_goal, borg.exec, borg.get_goal, borg.get_plan, borg.list_instances, borg.update_goal, borg.update_plan, dispatch, print, remote
Borg management only [2, 42] ; payloads naming peer ID [3, 7]
15 literal remote scripts [4, 8, 10, 12, 14, 16, 18, 25, 27, 29, 31, 34, 36, 38, 40]
path/reference review required at [4, 8, 40]
clib_cli resume [(26, True)]
runner run-clib_cli sha256 60e47498bcb44d8d5b1f6fe3aa36d3a538a3b7f1a25550d6cb1cb97db45e67c7
call targets: borg.create_goal, borg.exec, borg.get_goal, borg.get_plan, borg.list_instances, borg.update_goal, borg.update_plan, dispatch, print, run
Borg management only [2, 33] ; payloads naming peer ID [3, 7]
11 literal remote scripts [4, 8, 10, 12, 14, 16, 19, 21, 27, 29, 31]
path/reference review required at [8, 27, 29]
total scripts 68
````````

### `receipts/integrity.txt`

````````text
http_server 65043 bytes ce85b1be3065989e467b9ead3131a03b94a1ddc5541374145c917d1d2f001a9e final source & tester reply matched; 24 captured streams/logs incl. empty; 9 source snapshots; all nonempty bytes embedded; live=frozen; all four grade exits 0
generic_btree 43080 bytes ba317841f3c5b3ce2cf2c25004c2574c4e50f4dc7a6ad8a8cdac075be566efef final source & tester reply matched; 30 captured streams/logs incl. empty; 14 source snapshots; all nonempty bytes embedded; live=frozen; all four grade exits 0
zero_alloc_codec 33293 bytes d72200888e800f8b4e6ca11c50aca0f83238381f4dec84293a16cab390fca560 final source & tester reply matched; 15 captured streams/logs incl. empty; 4 source snapshots; all nonempty bytes embedded; live=frozen; all four grade exits 0
clib_cli 23048 bytes 41afb851ae90c2f5f7726fce844bfa3ba1790642a0b9f35585546b6a92bc3c66 final source & tester reply matched; 17 captured streams/logs incl. empty; 7 source snapshots; all nonempty bytes embedded; live=frozen; all four grade exits 0
````````

### `receipts/postflight.txt`

````````text
2026-12-28T23:00:14+00:00
archlinux
114c2d2dd35e094032455404627e83712265af63
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail: OK
tools/grade-newcomer-p5.mjs: OK
tests/design-completion/newcomer-p5/tasks.json: OK
tests/design-completion/newcomer-p5/clib/mini_crc.c: OK
tests/design-completion/newcomer-p5/clib/mini_crc.h: OK
docs/agents.md: OK
docs/reference.md: OK
docs/authority.md: OK
docs/ffi.md: OK
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout tracked status: []
/home/shulgin/grail tracked status: []
T21 not staged
````````

## Official grading and independent checks · verbatim streams

### `http_server`

Frozen SHA-256 manifest, paths relative to `frozen/http_server`:

````````text
ce85b1be3065989e467b9ead3131a03b94a1ddc5541374145c917d1d2f001a9e  ./tester-report.md
7e09d3191df16d18ab5bb935832aea5b103d94d1c100ded569018c30e231a5f7  ./work/main.grl
````````

**grade** · exit 0

````````text
cwd=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout
bun tools/grade-newcomer-p5.mjs --task http_server --dir /home/shulgin/grail/.work/p9-astra-t20/http_server/work --compiler /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail 
````````

stdout:

````````text
PASS [http_server]: port=33957, 4 routes + graceful exit 0 PASS
````````

stderr: empty.

**fmt** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/http_server/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail fmt --check main.grl 
````````

stdout: empty.

stderr: empty.

**strict** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/http_server/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check --no-cache --deny-warnings main.grl 
````````

stdout:

````````text
ok
````````

stderr: empty.

**build** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/http_server/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build --no-cache main.grl -o /home/shulgin/grail/.work/p9-astra-t20/audit/http_server.strict 
````````

stdout: empty.

stderr:

````````text
     Linking http_server.strict
    Finished http_server.strict in 1.52s (1 compiled)
````````

### `generic_btree`

Frozen SHA-256 manifest, paths relative to `frozen/generic_btree`:

````````text
ba317841f3c5b3ce2cf2c25004c2574c4e50f4dc7a6ad8a8cdac075be566efef  ./tester-report.md
0aae57ce7ad49f51a2470c75b113c17b0213736ba0a032c8e8ae62658edbcd52  ./work/main.grl
````````

**grade** · exit 0

````````text
cwd=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout
bun tools/grade-newcomer-p5.mjs --task generic_btree --dir /home/shulgin/grail/.work/p9-astra-t20/generic_btree/work --compiler /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail 
````````

stdout:

````````text
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
````````

stderr: empty.

**fmt** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/generic_btree/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail fmt --check main.grl 
````````

stdout: empty.

stderr: empty.

**strict** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/generic_btree/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check --no-cache --deny-warnings main.grl 
````````

stdout:

````````text
ok
````````

stderr: empty.

**build** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/generic_btree/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build --no-cache main.grl -o /home/shulgin/grail/.work/p9-astra-t20/audit/generic_btree.strict 
````````

stdout: empty.

stderr:

````````text
     Linking generic_btree.strict
    Finished generic_btree.strict in 0.77s (1 compiled)
````````

### `zero_alloc_codec`

Frozen SHA-256 manifest, paths relative to `frozen/zero_alloc_codec`:

````````text
d72200888e800f8b4e6ca11c50aca0f83238381f4dec84293a16cab390fca560  ./tester-report.md
d4661cb7ea7dd4ecaa313ba9cd10e57039a5843906adeab1c36851f5b65052ae  ./work/main.grl
````````

**grade** · exit 0

````````text
cwd=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout
bun tools/grade-newcomer-p5.mjs --task zero_alloc_codec --dir /home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/work --compiler /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail 
````````

stdout:

````````text
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
````````

stderr: empty.

**fmt** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail fmt --check main.grl 
````````

stdout: empty.

stderr: empty.

**strict** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check --no-cache --deny-warnings main.grl 
````````

stdout:

````````text
ok
````````

stderr: empty.

**build** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build --no-cache main.grl -o /home/shulgin/grail/.work/p9-astra-t20/audit/zero_alloc_codec.strict 
````````

stdout: empty.

stderr:

````````text
     Linking zero_alloc_codec.strict
    Finished zero_alloc_codec.strict in 0.43s (1 compiled)
````````

### `clib_cli`

Frozen SHA-256 manifest, paths relative to `frozen/clib_cli`:

````````text
41afb851ae90c2f5f7726fce844bfa3ba1790642a0b9f35585546b6a92bc3c66  ./tester-report.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  ./work/libmini_crc.a
e38426e5ea62c786c95380ff8e365c356282b4c74259b983450302efea036151  ./work/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  ./work/mini_crc.h
````````

**grade** · exit 0

````````text
cwd=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout
bun tools/grade-newcomer-p5.mjs --task clib_cli --dir /home/shulgin/grail/.work/p9-astra-t20/clib_cli/work --compiler /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail 
````````

stdout:

````````text
PASS [clib_cli]: 2 data files + missing-file clean error PASS
````````

stderr: empty.

**fmt** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/clib_cli/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail fmt --check main.grl 
````````

stdout: empty.

stderr: empty.

**strict** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/clib_cli/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check --no-cache --deny-warnings main.grl 
````````

stdout:

````````text
ok
````````

stderr: empty.

**build** · exit 0

````````text
cwd=/home/shulgin/grail/.work/p9-astra-t20/clib_cli/work
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build --no-cache main.grl -o /home/shulgin/grail/.work/p9-astra-t20/audit/clib_cli.strict 
````````

stdout: empty.

stderr:

````````text
     Linking clib_cli.strict
    Finished clib_cli.strict in 1.46s (1 compiled)
````````

## Coordinator replays · exact inputs and output

Cases below use the per-task environment described above. Commands not starting with `python3` use the pinned `$GRAIL`. In the formatting cases `input.grl` is the original source; `main.grl` is the post-format copy. The complete JSON streams, C fixture recipe, replay drivers and expanded tool calls are retained under the trial root.

### `replay/suffix` · http_server

````````grail
fn main() {
    line: &[u8] = b"url HTTP/1.1";
    if Some(path) := line.strip_suffix(b" HTTP/1.1") {
        println(f"{path.len()}");
    }
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 1

stdout:

````````text
error[E0002]: `[u8]` has no method `strip_suffix`
 --> main.grl:3:27
  |
3 |     if Some(path) := line.strip_suffix(b" HTTP/1.1") {
  |                           ^^^^^^^^^^^^
````````

stderr: empty.

`"$GRAIL" check --json --no-cache main.grl` · exit 1

stdout:

````````text
{"version":1,"event":"start","cycle":1,"command":"check"}
{"version":1,"event":"terminal","cycle":1,"status":"error","outcome":"rejected","ms":985,"count":1,"diagnostics":[{"version":1,"event":"diagnostic","severity":"error","file":"main.grl","source":"73e7c18157baade4998f3fae8cc61ec54e1abb15d895d970167c927f40b27fa9","line":3,"col":27,"col_end":39,"code":"E0002","message":"`[u8]` has no method `strip_suffix`","start":73,"end":85,"related":[],"help":[],"rendered":"error[E0002]: `[u8]` has no method `strip_suffix`\n --> main.grl:3:27\n  |\n3 |     if Some(path) := line.strip_suffix(b\" HTTP/1.1\") {\n  |                           ^^^^^^^^^^^^\n"}]}
````````

stderr: empty.

`"$GRAIL" explain E0002` · exit 0

stdout:

````````text
E0002: unknown function

A call names a function that is not declared, in this module or in the module the call
qualifies it with.

    println(lenght(v));      // the function is `len`, a method: v.len()

Check the spelling and the receiver (`text.split(",")`, not `split(text, ",")`), and that the
module of a free function is named by a `use` and passed to the build.
````````

stderr: empty.

### `replay/suffix-import` · http_server

````````grail
use strings;
fn main() {
    line: &[u8] = b"url HTTP/1.1";
    if Some(path) := line.strip_suffix(b" HTTP/1.1") {
        println(f"{path.len()}");
    }
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 1

stdout:

````````text
error[E0002]: `[u8]` has no method `strip_suffix`
 --> main.grl:4:27
  |
4 |     if Some(path) := line.strip_suffix(b" HTTP/1.1") {
  |                           ^^^^^^^^^^^^
````````

stderr: empty.

### `replay/prefix` · http_server

````````grail
fn main() {
    line: &[u8] = b"url HTTP/1.1";
    if Some(path) := line.strip_prefix(b"url ") {
        println(f"{path.len()}");
    }
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 1

stdout:

````````text
error[E0002]: `[u8]` has no method `strip_prefix`
 --> main.grl:3:27
  |
3 |     if Some(path) := line.strip_prefix(b"url ") {
  |                           ^^^^^^^^^^^^
````````

stderr: empty.

### `replay/text` · http_server

````````grail
use strings;
fn main() {
    raw: &[u8] = b"url HTTP/1.1";
    line := strings::validate(raw) ?? return;
    if Some(path) := line.strip_suffix(" HTTP/1.1") {
        println(f"{path.len()}");
    }
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 0

stdout:

````````text
ok
````````

stderr: empty.

`"$GRAIL" run main.grl` · exit 0

stdout:

````````text
3
````````

stderr:

````````text
   Compiling [13/13] main
     Linking main (13 modules)
    Finished main in 0.14s (12 cached, 1 compiled)
````````

### `replay/raw` · http_server

````````grail
fn main() {
    line: &[u8] = b"url HTTP/1.1";
    suffix: &[u8] = b" HTTP/1.1";
    if line.ends_with(suffix) {
        prefix := &line[..line.len() - suffix.len()];
        println(f"{prefix.len()}");
    }
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 0

stdout:

````````text
ok
````````

stderr: empty.

`"$GRAIL" run main.grl` · exit 0

stdout:

````````text
3
````````

stderr:

````````text
   Compiling [4/4] main
     Linking main (4 modules)
    Finished main in 0.03s (3 cached, 1 compiled)
````````

### `replay/server1` · http_server

````````grail
use ip;
use socket;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) {
    request := line.strip_suffix(b" HTTP/1.1") ?? b"";
    (target, _) := request.split_once(b"?") ?? (request, b"");
    if target == b"GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix(b"GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == b"POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if buf[start..used].find(b"\r\n\r\n").is_some() {
            (line, _) := buf[..used].split_once(b"\r\n") ?? return;
            route(&stream, listener, line);
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 1

stdout:

````````text
error[E0002]: `[u8]` has no method `strip_suffix`
  --> main.grl:12:21
   |
12 |     request := line.strip_suffix(b" HTTP/1.1") ?? b"";
   |                     ^^^^^^^^^^^^
````````

stderr: empty.

### `replay/server2` · http_server

````````grail
use ip;
use socket;
use strings;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) {
    request := line.strip_suffix(b" HTTP/1.1") ?? b"";
    (target, _) := request.split_once(b"?") ?? (request, b"");
    if target == b"GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix(b"GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == b"POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if buf[start..used].find(b"\r\n\r\n").is_some() {
            (line, _) := buf[..used].split_once(b"\r\n") ?? return;
            route(&stream, listener, line);
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 1

stdout:

````````text
error[E0002]: `[u8]` has no method `strip_suffix`
  --> main.grl:13:21
   |
13 |     request := line.strip_suffix(b" HTTP/1.1") ?? b"";
   |                     ^^^^^^^^^^^^
````````

stderr: empty.

### `replay/v03` · http_server

````````grail
use ip;
use socket;
use strings;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) {
    text := strings::validate(line) ?? "";
    request := text.strip_suffix(" HTTP/1.1") ?? "";
    (target, _) := request.split_once("?") ?? (request, "");
    if target == "GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix("GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == "POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if buf[start..used].find(b"\r\n\r\n").is_some() {
            (line, _) := buf[..used].split_once(b"\r\n") ?? return;
            route(&stream, listener, line);
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
````````

Shared client for v03 and v04:

````````python
import concurrent.futures as cf
from contextlib import contextmanager, ExitStack
import re, select, socket, struct, subprocess, sys, time

@contextmanager
def server():
    p = subprocess.Popen([sys.argv[1]], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        assert select.select([p.stdout], [], [], 4)[0], 'stdout blocked'
        line = p.stdout.readline()
        m = re.fullmatch(rb'LISTEN ([1-9]\d*)\n',line)
        assert m, line
        addr = ('127.0.0.1', int(m[1]))
        print('server ready via stdout:',line.decode().strip(),flush=True)
        yield addr, p
        assert p.wait(3)==0
        assert p.communicate()==(b'',b'')
        print('clean exit 0; no further output')
    except BaseException:
        killed = p.poll() is None
        if killed: p.kill()
        print('cleanup:',p.communicate(),'status',p.returncode,'test killed?',killed)
        raise

def connect(addr):
    return socket.create_connection(addr,timeout=3)

def check(s, body, status=b'200 OK'):
    with s.makefile('rb') as f:
        wire = f.read() # require actual EOF, not only a complete body
    expected = (b'HTTP/1.1 '+status+b'\r\nContent-Length: '+str(len(body)).encode()
                +b'\r\nConnection: close\r\n\r\n'+body)
    assert wire == expected, (len(wire), wire[:130], len(expected), expected[:130])

def req(addr, path, body, status=b'200 OK', headers=b'', content=b''):
    with connect(addr) as s:
        s.sendall(path+b' HTTP/1.1\r\nHost: localhost\r\n'+headers+b'\r\n'+content)
        check(s,body,status)

def refuse(addr):
    try:
        with connect(addr): raise AssertionError('still listening after bye')
    except ConnectionRefusedError: pass

with server() as (addr,p):
    req(addr,b'POST /unknown',b'not found',b'404 Not Found',headers=b'ContenT-LeNgTh: 90000\r\n',content=b'q'*90000)
    print('90kB fixed body clean EOF')
    req(addr,b'POST /shutdown',b'bye')
````````

`"$GRAIL" build --no-cache main.grl -o server` · exit 0

stdout: empty.

stderr:

````````text
     Linking server
    Finished server in 1.61s (1 compiled)
````````

`python3 payload.py ./server` · exit 1

stdout:

````````text
server ready via stdout: LISTEN 33005
cleanup: (b'', b'') status -9 test killed? True
````````

stderr:

````````text
Traceback (most recent call last):
  File "/home/shulgin/grail/.work/p9-astra-t20/replay/v03/payload.py", line 46, in <module>
    req(addr,b'POST /unknown',b'not found',b'404 Not Found',headers=b'ContenT-LeNgTh: 90000\r\n',content=b'q'*90000)
    ~~~^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/home/shulgin/grail/.work/p9-astra-t20/replay/v03/payload.py", line 38, in req
    check(s,body,status)
    ~~~~~^^^^^^^^^^^^^^^
  File "/home/shulgin/grail/.work/p9-astra-t20/replay/v03/payload.py", line 30, in check
    wire = f.read() # require actual EOF, not only a complete body
  File "/usr/lib/python3.14/socket.py", line 729, in readinto
    return self._sock.recv_into(b)
           ~~~~~~~~~~~~~~~~~~~~^^^
ConnectionResetError: [Errno 104] Connection reset by peer
````````

### `replay/v04` · http_server

````````grail
use ip;
use socket;
use strings;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

// Consume a fixed-length payload before closing, including when it arrives
// separately from the headers. The routes themselves need none of its bytes.
fn drain_body(stream: &mut socket::Stream, headers: &str, buffered: u64) -> bool {
    mut length := 0;
    mut expect := false;
    for field in headers.lines() {
        if Some((name, value)) := field.split_once(":") {
            key := name.to_ascii_lower();
            if key == "content-length" {
                length = value.trim().parse_u64() ?? return false;
            } else if key == "expect" {
                expect = value.trim().to_ascii_lower() == "100-continue";
            }
        }
    }
    if length <= buffered {
        return true;
    }
    if expect {
        stream.write_all("HTTP/1.1 100 Continue\r\n\r\n").ignore();
    }
    mut remaining := length - buffered;
    mut chunk := []u8[0; 8192];
    while remaining > 0 {
        size := remaining.min(chunk.len());
        n := stream.read(&mut chunk[..size], 5000) ?? return false;
        if n == 0 {
            return false;
        }
        remaining -= n;
    }
    true
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &str) {
    request := line.strip_suffix(" HTTP/1.1") ?? "";
    (target, _) := request.split_once("?") ?? (request, "");
    if target == "GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix("GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == "POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if Some(offset) := buf[start..used].find(b"\r\n\r\n") {
            end := start + offset;
            head := strings::validate(&buf[..end]) ?? return;
            (line, headers) := head.split_once("\r\n") ?? (head, "");
            if drain_body(&mut stream, headers, used - end - 4) {
                route(&stream, listener, line);
            }
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
````````

`"$GRAIL" build --no-cache main.grl -o server` · exit 0

stdout: empty.

stderr:

````````text
     Linking server
    Finished server in 1.60s (1 compiled)
````````

`python3 payload.py ./server` · exit 0

stdout:

````````text
server ready via stdout: LISTEN 44573
90kB fixed body clean EOF
clean exit 0; no further output
````````

stderr: empty.

### `replay/codec` · zero_alloc_codec

````````grail
enum Kind: u8 {
    Ping = 1,
    Data = 2,
    Ack = 3
}

$derive(Eq)
enum Packet {
    Ping(u32),
    Data { seq: u32, len: u16, tag: u8 },
    Ack { seq: u32, ok: bool },
}

enum CodecErr {
    TooShort,
    BadKind(u8),
    BufferFull
}

// Kind byte, then a big-endian u32. Data adds a big-endian u16 and a tag;
// Ack adds a single flag byte. Data.len is a field, not a trailing payload.
const PING_SIZE: u64 = 5;
const DATA_SIZE: u64 = 8;
const ACK_SIZE: u64 = 6;

$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64 {
    match pkt {
        Packet::Ping(value) => {
            if out.len() < PING_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ping.u8();
            out.store_u32_be(1, value);
            PING_SIZE
        },
        Packet::Data { seq, len, tag } => {
            if out.len() < DATA_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Data.u8();
            out.store_u32_be(1, seq);
            out.store_u16_be(5, len);
            out[7] = tag;
            DATA_SIZE
        },
        Packet::Ack { seq, ok } => {
            if out.len() < ACK_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ack.u8();
            out.store_u32_be(1, seq);
            out[5] = if ok { 1u8 } else { 0u8 };
            ACK_SIZE
        },
    }
}

$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet {
    if buf.len() == 0 {
        return CodecErr::TooShort;
    }
    kind := Kind::from_u8(buf[0]) ?? return CodecErr::BadKind(buf[0]);
    match kind {
        Kind::Ping => {
            if buf.len() < PING_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ping(buf.load_u32_be(1))
        },
        Kind::Data => {
            if buf.len() < DATA_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Data { seq: buf.load_u32_be(1), len: buf.load_u16_be(5), tag: buf[7] }
        },
        Kind::Ack => {
            if buf.len() < ACK_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ack { seq: buf.load_u32_be(1), ok: buf[5] != 0 }
        },
    }
}

$no_alloc fn roundtrip(pkt: Packet, wire: &[u8], buf: &mut [u8]) {
    n := encode(&pkt, buf).expect("encode failed");
    assert(n == wire.len());
    bytes := &buf[..n];
    assert(bytes == wire);
    decoded := decode(bytes).expect("decode failed");
    assert(decoded == pkt);
}

$no_alloc fn verify() {
    mut buf: [64]u8 = [0; 64];
    roundtrip(Packet::Ping(0x89abcdef), b"\x01\x89\xab\xcd\xef", &mut buf[..]);
    data := Packet::Data { seq: 0x12345678, len: 0x9abc, tag: 0xde };
    roundtrip(data, b"\x02\x12\x34\x56\x78\x9a\xbc\xde", &mut buf[..]);
    ack := Packet::Ack { seq: 0xfedcba98, ok: true };
    roundtrip(ack, b"\x03\xfe\xdc\xba\x98\x01", &mut buf[..]);

    Err(CodecErr::TooShort) := decode(b"") else {
        panic("empty packet");
    };
    Err(CodecErr::BadKind(99)) := decode(b"\x63") else {
        panic("invalid kind");
    };
    Err(CodecErr::TooShort) := decode(b"\x02\x00") else {
        panic("short Data");
    };
    ping := Packet::Ping(1);
    Err(CodecErr::BufferFull) := encode(&ping, &mut buf[..1]) else {
        panic("tiny output");
    };
}

$no_alloc fn main() {
    verify();
    println("OK roundtrip=3 errors=4");
}
````````

`"$GRAIL" check --no-cache main.grl --report effects:panic:main::decode` · exit 0

stdout:

````````text
offending call paths for $no_panic from main::decode (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::decode -> rt_abort
     at: main.grl:81
````````

stderr: empty.

`"$GRAIL" check main.grl --report effects:panic:main::decode --json` · exit 0

stdout:

````````text
{"root":"main::decode","effect":"no_panic","total_leaves":1,"total_sites":1,"branches":[],"offenders":[{"rank":1,"severity":"trap","leaf":"rt_abort","sites":1,"callers":1,"depth":1,"branch":"","location":"main.grl:81","path":["main::decode","rt_abort"]}]}
````````

stderr: empty.

### `replay/typed` · zero_alloc_codec

````````grail
enum Kind: u8 { Ping = 1, Data = 2, Ack = 3 }
fn decode(kind: Kind) -> u64 {
    match kind {
        Kind::Ping => 1,
        Kind::Data => 2,
        Kind::Ack => {
            3
        },
    }
}
fn main() {
    println(f"{decode(Kind::Ack)}");
}
````````

`"$GRAIL" check --no-cache main.grl --report effects:panic:main::decode` · exit 0

stdout:

````````text
offending call paths for $no_panic from main::decode (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::decode -> rt_abort
     at: main.grl:8
````````

stderr: empty.

`"$GRAIL" run main.grl` · exit 0

stdout:

````````text
3
````````

stderr:

````````text
   Compiling [4/4] main
     Linking main (4 modules)
    Finished main in 0.03s (3 cached, 1 compiled)
````````

### `replay/untyped` · zero_alloc_codec

````````grail
enum Kind { Ping, Data, Ack }
fn decode(kind: Kind) -> u64 {
    match kind {
        Kind::Ping => 1,
        Kind::Data => 2,
        Kind::Ack => {
            3
        },
    }
}
fn main() {
    println(f"{decode(Kind::Ack)}");
}
````````

`"$GRAIL" check --no-cache main.grl --report effects:panic:main::decode` · exit 0

stdout:

````````text
offending call paths for $no_panic from main::decode (0 leaves, 0 sites)
  clean (no offending call paths)
````````

stderr: empty.

`"$GRAIL" run main.grl` · exit 0

stdout:

````````text
3
````````

stderr:

````````text
   Compiling [4/4] main
     Linking main (4 modules)
    Finished main in 0.03s (3 cached, 1 compiled)
````````

### `replay/spacing` · generic_btree

````````grail
fn main() {
    a: &str = "xy";
    b: [1]&str = [a];
    c: []&str = [];
    println(f"{b[0]} {c.len()}");
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 0

stdout:

````````text
ok
````````

stderr: empty.

`"$GRAIL" fmt --check main.grl` · exit 1

stdout:

````````text
would reformat main.grl
  first difference at line 3
  -     b: [1]&str = [a];
  +     b: [1]& str = [a];
````````

stderr: empty.

`"$GRAIL" fmt main.grl` · exit 0

stdout:

````````text
formatted main.grl
````````

stderr: empty.

`"$GRAIL" fmt --check main.grl` · exit 0

stdout: empty.

stderr: empty.

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 0

stdout:

````````text
ok
````````

stderr: empty.

`"$GRAIL" run main.grl` · exit 0

stdout:

````````text
xy 0
````````

stderr:

````````text
   Compiling [4/4] main
     Linking main (4 modules)
    Finished main in 0.03s (3 cached, 1 compiled)
````````

Post-format `main.grl`:

````````grail
fn main() {
    a: &str = "xy";
    b: [1]& str = [a];
    c: []&str = [];
    println(f"{b[0]} {c.len()}");
}
````````

### `replay/tree` · generic_btree

````````grail
use mem;
use order;

// Order 4: a non-root node holds 1 to 3 entries and either zero or n+1 children.
const DEGREE: u64 = 2;
const MAX_KEYS: u64 = 2 * DEGREE - 1;

struct Entry<K, V> {
    key: K,
    value: V,
}

struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}

impl<K: order::Ord, V> Node<K, V> {
    fn new() -> Node<K, V> {
        Node<K, V> { entries: [], children: [] }
    }

    // On a miss, i is both the insertion point and the child to descend into.
    fn locate(&self, key: &K) -> (u64, bool) {
        mut i := 0;
        while i < self.entries.len() && self.entries[i].key < key.* {
            i += 1;
        }
        (i, i < self.entries.len() && self.entries[i].key == key.*)
    }

    fn get(&self, key: &K) -> (&V)? {
        (i, found) := self.locate(key);
        if found {
            return Some(&self.entries[i].value);
        }
        if self.children.len() == 0 {
            return None;
        }
        self.children[i].get(key)
    }

    // Four entries split into one on the left, a promoted median, and two on the right.
    fn split_child(&mut self, i: u64) {
        left := &mut self.children[i];
        mut right := Node<K, V>::new();
        right.entries = left.entries.split_off(DEGREE);
        if left.children.len() > 0 {
            right.children = left.children.split_off(DEGREE);
        }
        median := left.entries.pop().expect("overflow has a median");
        self.entries.insert(i, median);
        self.children.insert(i + 1, right);
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        (i, found) := self.locate(&key);
        if found {
            return Some(mem::replace(&mut self.entries[i].value, value));
        }
        if self.children.len() == 0 {
            self.entries.insert(i, Entry<K, V> { key: key, value: value });
            return None;
        }
        old := self.children[i].insert(key, value);
        if self.children[i].entries.len() > MAX_KEYS {
            self.split_child(i);
        }
        old
    }

    fn collect<a>(&a self, keys: &mut []&a K) {
        for i in 0..self.entries.len() {
            if self.children.len() > 0 {
                self.children[i].collect(keys);
            }
            keys.push(&self.entries[i].key);
        }
        if self.children.len() > 0 {
            self.children[self.entries.len()].collect(keys);
        }
    }
}

struct BTree<K: order::Ord, V> {
    root: Node<K, V>,
    size: u64,
}

impl<K: order::Ord, V> BTree<K, V> {
    fn new() -> BTree<K, V> {
        BTree<K, V> { root: Node<K, V>::new(), size: 0 }
    }

    fn len(&self) -> u64 {
        self.size
    }

    fn get(&self, key: &K) -> (&V)? {
        self.root.get(key)
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        old := self.root.insert(key, value);
        if old.is_none() {
            self.size += 1;
            if self.root.entries.len() > MAX_KEYS {
                previous := mem::replace(&mut self.root, Node<K, V>::new());
                self.root.children.push(previous);
                self.root.split_child(0);
            }
        }
        old
    }

    // Borrow the keys in sorted order without requiring K to be copyable.
    fn in_order(&self) -> []&K {
        mut keys := []&K::with_capacity(self.size);
        self.root.collect(&mut keys);
        keys
    }
}

fn main() {
    mut numbers := BTree<u64, string>::new();
    assert(numbers.len() == 0);
    for i in 0..50 {
        k := (i * 37 + 13) % 50;
        old := numbers.insert(k, f"v{k}");
        assert(old.is_none());
    }
    assert(numbers.len() == 50);
    for i in 0..5 {
        k := i * 11;
        old := numbers.insert(k, f"updated{k}").expect("expected an overwrite");
        assert(old == f"v{k}");
    }
    assert(numbers.len() == 50);
    missing := 50;
    assert(numbers.get(&missing).is_none());
    keys := numbers.in_order();
    assert(keys.len() == 50);
    for k in 0..50 {
        expected := if k % 11 == 0 { f"updated{k}" } else { f"v{k}" };
        actual := numbers.get(&k).expect("missing numeric key");
        assert(actual.* == expected);
        assert(keys[k].* == k);
        if k > 0 {
            assert(keys[k - 1].* < keys[k].*);
        }
    }

    mut words := BTree<string, u64>::new();
    names: [10]&str = ["ant", "bee", "cat", "dog", "eel", "fox", "goat", "hare", "ibis", "jay"];
    for i in 0..10 {
        j := (i * 3 + 7) % 10;
        old := words.insert(names[j].to_string(), j);
        assert(old.is_none());
    }
    assert(words.len() == 10);
    ordered := words.in_order();
    assert(ordered.len() == 10);
    for i in 0..10 {
        name := names[i].to_string();
        actual := words.get(&name).expect("missing string key");
        assert(actual.* == i);
        assert(ordered[i].* == name);
        if i > 0 {
            assert(ordered[i - 1].* < ordered[i].*);
        }
    }
    println(f"OK u64={numbers.len()} str={words.len()} sorted=true");
}
````````

`"$GRAIL" fmt --check main.grl` · exit 1

stdout:

````````text
would reformat main.grl
  first difference at line 154
  -     names: [10]&str = ["ant", "bee", "cat", "dog", "eel", "fox", "goat", "hare", "ibis", "jay"];
  +     names: [10]& str = ["ant", "bee", "cat", "dog", "eel", "fox", "goat", "hare", "ibis", "jay"];
````````

stderr: empty.

`"$GRAIL" fmt main.grl` · exit 0

stdout:

````````text
formatted main.grl
````````

stderr: empty.

`"$GRAIL" fmt --check main.grl` · exit 0

stdout: empty.

stderr: empty.

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 0

stdout:

````````text
ok
````````

stderr: empty.

`"$GRAIL" run main.grl` · exit 0

stdout:

````````text
OK u64=50 str=10 sorted=true
````````

stderr:

````````text
     Linking main (13 modules)
    Finished main in 0.02s (13 cached, 0 compiled)
````````

Post-format `main.grl`:

````````grail
use mem;
use order;

// Order 4: a non-root node holds 1 to 3 entries and either zero or n+1 children.
const DEGREE: u64 = 2;
const MAX_KEYS: u64 = 2 * DEGREE - 1;

struct Entry<K, V> {
    key: K,
    value: V,
}

struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}

impl<K: order::Ord, V> Node<K, V> {
    fn new() -> Node<K, V> {
        Node<K, V> { entries: [], children: [] }
    }

    // On a miss, i is both the insertion point and the child to descend into.
    fn locate(&self, key: &K) -> (u64, bool) {
        mut i := 0;
        while i < self.entries.len() && self.entries[i].key < key.* {
            i += 1;
        }
        (i, i < self.entries.len() && self.entries[i].key == key.*)
    }

    fn get(&self, key: &K) -> (&V)? {
        (i, found) := self.locate(key);
        if found {
            return Some(&self.entries[i].value);
        }
        if self.children.len() == 0 {
            return None;
        }
        self.children[i].get(key)
    }

    // Four entries split into one on the left, a promoted median, and two on the right.
    fn split_child(&mut self, i: u64) {
        left := &mut self.children[i];
        mut right := Node<K, V>::new();
        right.entries = left.entries.split_off(DEGREE);
        if left.children.len() > 0 {
            right.children = left.children.split_off(DEGREE);
        }
        median := left.entries.pop().expect("overflow has a median");
        self.entries.insert(i, median);
        self.children.insert(i + 1, right);
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        (i, found) := self.locate(&key);
        if found {
            return Some(mem::replace(&mut self.entries[i].value, value));
        }
        if self.children.len() == 0 {
            self.entries.insert(i, Entry<K, V> { key: key, value: value });
            return None;
        }
        old := self.children[i].insert(key, value);
        if self.children[i].entries.len() > MAX_KEYS {
            self.split_child(i);
        }
        old
    }

    fn collect<a>(&a self, keys: &mut []&a K) {
        for i in 0..self.entries.len() {
            if self.children.len() > 0 {
                self.children[i].collect(keys);
            }
            keys.push(&self.entries[i].key);
        }
        if self.children.len() > 0 {
            self.children[self.entries.len()].collect(keys);
        }
    }
}

struct BTree<K: order::Ord, V> {
    root: Node<K, V>,
    size: u64,
}

impl<K: order::Ord, V> BTree<K, V> {
    fn new() -> BTree<K, V> {
        BTree<K, V> { root: Node<K, V>::new(), size: 0 }
    }

    fn len(&self) -> u64 {
        self.size
    }

    fn get(&self, key: &K) -> (&V)? {
        self.root.get(key)
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        old := self.root.insert(key, value);
        if old.is_none() {
            self.size += 1;
            if self.root.entries.len() > MAX_KEYS {
                previous := mem::replace(&mut self.root, Node<K, V>::new());
                self.root.children.push(previous);
                self.root.split_child(0);
            }
        }
        old
    }

    // Borrow the keys in sorted order without requiring K to be copyable.
    fn in_order(&self) -> []&K {
        mut keys := []&K::with_capacity(self.size);
        self.root.collect(&mut keys);
        keys
    }
}

fn main() {
    mut numbers := BTree<u64, string>::new();
    assert(numbers.len() == 0);
    for i in 0..50 {
        k := (i * 37 + 13) % 50;
        old := numbers.insert(k, f"v{k}");
        assert(old.is_none());
    }
    assert(numbers.len() == 50);
    for i in 0..5 {
        k := i * 11;
        old := numbers.insert(k, f"updated{k}").expect("expected an overwrite");
        assert(old == f"v{k}");
    }
    assert(numbers.len() == 50);
    missing := 50;
    assert(numbers.get(&missing).is_none());
    keys := numbers.in_order();
    assert(keys.len() == 50);
    for k in 0..50 {
        expected := if k % 11 == 0 { f"updated{k}" } else { f"v{k}" };
        actual := numbers.get(&k).expect("missing numeric key");
        assert(actual.* == expected);
        assert(keys[k].* == k);
        if k > 0 {
            assert(keys[k - 1].* < keys[k].*);
        }
    }

    mut words := BTree<string, u64>::new();
    names: [10]& str = ["ant", "bee", "cat", "dog", "eel", "fox", "goat", "hare", "ibis", "jay"];
    for i in 0..10 {
        j := (i * 3 + 7) % 10;
        old := words.insert(names[j].to_string(), j);
        assert(old.is_none());
    }
    assert(words.len() == 10);
    ordered := words.in_order();
    assert(ordered.len() == 10);
    for i in 0..10 {
        name := names[i].to_string();
        actual := words.get(&name).expect("missing string key");
        assert(actual.* == i);
        assert(ordered[i].* == name);
        if i > 0 {
            assert(ordered[i - 1].* < ordered[i].*);
        }
    }
    println(f"OK u64={numbers.len()} str={words.len()} sorted=true");
}
````````

### `replay/ord` · generic_btree

````````grail
use order;
fn compare<K: order::Ord>(left: &K, right: &K) -> bool {
    left.* < right.* || left.* == right.*
}
fn main() {
    x := "a".to_string();
    y := "b".to_string();
    assert(compare(&x, &x));
    assert(compare(&x, &y));
    assert(!compare(&y, &x));
    println("Ord OK");
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 0

stdout:

````````text
ok
````````

stderr: empty.

`"$GRAIL" run main.grl` · exit 0

stdout:

````````text
Ord OK
````````

stderr:

````````text
   Compiling [6/6] main
     Linking main (6 modules)
    Finished main in 0.03s (5 cached, 1 compiled)
````````

### `replay/checked-kind` · zero_alloc_codec

````````grail
enum Kind: u8 { Ping = 1, Data = 2, Ack = 3 }
fn decode(tag: u8) -> u64 {
    kind := Kind::from_u8(tag) ?? return 0;
    match kind {
        Kind::Ping => 1,
        Kind::Data => 2,
        Kind::Ack => {
            3
        },
    }
}
fn main() {
    println(f"{decode(3)}");
}
````````

`"$GRAIL" check --no-cache main.grl --report effects:panic:main::decode` · exit 0

stdout:

````````text
offending call paths for $no_panic from main::decode (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::decode -> rt_abort
     at: main.grl:9
````````

stderr: empty.

`"$GRAIL" run main.grl` · exit 0

stdout:

````````text
3
````````

stderr:

````````text
   Compiling [4/4] main
     Linking main (4 modules)
    Finished main in 0.02s (3 cached, 1 compiled)
````````

### `replay/prefix-server` · http_server

````````grail
use ip;
use socket;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) {
    request := line;
    (target, _) := request.split_once(b"?") ?? (request, b"");
    if target == b"GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix(b"GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == b"POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if buf[start..used].find(b"\r\n\r\n").is_some() {
            (line, _) := buf[..used].split_once(b"\r\n") ?? return;
            route(&stream, listener, line);
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 1

stdout:

````````text
error[E0002]: `[u8]` has no method `strip_prefix`
  --> main.grl:16:35
   |
16 |     } else if Some(msg) := target.strip_prefix(b"GET /echo/") {
   |                                   ^^^^^^^^^^^^
````````

stderr: empty.

### `replay/position` · generic_btree

````````grail
fn main() {
    a: &str = "xy";
    b: [1]&str = [a];
    c: []&str = [];
    d: [1]u64 = [7];
    e := d[0] & 3;
    println(f"{b[0]} {c.len()} {e}");
}
````````

`"$GRAIL" check --no-cache --deny-warnings main.grl` · exit 0

stdout:

````````text
ok
````````

stderr: empty.

`"$GRAIL" fmt main.grl` · exit 0

stdout:

````````text
formatted main.grl
````````

stderr: empty.

`"$GRAIL" fmt --check main.grl` · exit 0

stdout: empty.

stderr: empty.

`"$GRAIL" run main.grl` · exit 0

stdout:

````````text
xy 0 3
````````

stderr:

````````text
   Compiling [4/4] main
     Linking main (4 modules)
    Finished main in 0.02s (3 cached, 1 compiled)
````````

Post-format `main.grl`:

````````grail
fn main() {
    a: &str = "xy";
    b: [1]& str = [a];
    c: []&str = [];
    d: [1]u64 = [7];
    e := d[0] & 3;
    println(f"{b[0]} {c.len()} {e}");
}
````````

## Coverage controls

### `audit/docscan.sh`

````````bash
rg -n -i 'invalid (tag|discriminant)|representation enum|represented enum|typed enum|untyped enum|typed.*match|match.*(tag|abort)|(^|\b)Ord.*(Eq\b|==)|\bEq.*Ord|ops::Eq|order::Ord|strip_(suffix|prefix)|rt_abort|implicit (trap|abort)|defensive (trap|abort)|\$no_panic\b.*enum' docs/agents.md docs/authority.md docs/ffi.md docs/reference.md; rg -n -i 'pub interface Ord|requires `Eq`|pub fn (strip_suffix|strip_prefix)\b' lib/order.grl lib/strings.grl; rg -n 'order::Ord.*(requires|implies).*Eq|\[u8\].*strip_(suffix|prefix)|typed enum.*(abort|trap)' book/chapters/*.md docs/*.md | cut -c1-400
````````

### `audit/docscan.txt`

````````text
docs/ffi.md:32:  results, even when no call is emitted. A typed enum crosses as its representation, and a
docs/ffi.md:659:- `rt_abort` sends SIGABRT on POSIX, then calls the platform's cleanup-free exit: `exit_group` on
docs/reference.md:215:    `s.find(needle) -> u64?` (first byte offset), `s.strip_prefix(prefix) -> (&str)?` / `(&[u8])?`,
docs/reference.md:216:    `s.strip_suffix(suffix) -> (&str)?` / `(&[u8])?`, `s.split_once(sep) -> (&str, &str)?` /
docs/reference.md:232:  `[:]` when the type is known. Custom keys implement `hash::Hash` and `ops::Eq` (so `$derive(Eq, Hash)` works directly as a map key). IEEE `f32`/`f64` do not implement `hash::Hash`; with `use hash;` use `hash::CanonicalF64::new(f)` / `hash::CanonicalF32::new(f)` for canonical float keys. Writing a
docs/reference.md:257:    `$derive(Eq, Ord, Hash, Clone, Debug, Error)`, `@for` reflection, and `.iface` files.
docs/reference.md:258:  - **Typed enums:** `enum Mode: u8 { Opaque = 0, Alpha = 1 }`. Stored as the named integer
docs/reference.md:260:    matches a declared discriminant (fieldless untyped enums also provide `from_u8`..`from_u64`
docs/reference.md:290:Primitive values and numeric-representation enums (`enum Mode: u8`) copy automatically.
docs/reference.md:535:    `bool`, `char`, typed enums, raw pointers) and borrows non-scalar or generic `T` payloads shared.
docs/reference.md:614:  (with `$copy`, `$linear`, `$packed`, `$align`, `$c`, `$derive`, and typed enum representations), and local `fn`
docs/reference.md:659:  associated-type equalities (`interface Num: Copy + Eq + order::Ord + Add<Output = Self> + ...`).
docs/reference.md:662:- **Operators and numeric interface:** Implement interfaces from `lib/ops` (`ops::Eq`, `ops::Add`,
docs/reference.md:665:  built-in number types, powering generic `sum`, `min`, and `max` on slices and vectors) and `order::Ord`. Every operator method borrows its operands
docs/reference.md:759:| `Eq` | `impl ops::Eq` | Field-wise structural equality (auto-loads `ops`). |
docs/reference.md:760:| `Ord` | `impl order::Ord` | Lexicographic ordering via `order::Ord::less`; enums order by variant declaration order then payload; includes `f32`/`f64` (total order: NaN sorts after every number, `-0.0 == +0.0`; [decision record](design/float-ord.md)), `bool`, and `char` (auto-loads `order`). |
docs/reference.md:864:  cannot have a scalar integer representation (`: u8`, etc.) because typed enums are `Copy`.
docs/reference.md:1123:| `panic` | May reach a failure entry (`rt_abort`, `rt_fail`, `rt_trap`, `rt_refine`); a checked entry's refined-parameter check is tracked separately. |
docs/reference.md:1664:  - `use order::Ord;` / `use net::v2::codec::Kind;` / `use order::Ord as Ordering;` — imports an item.
lib/order.grl:247:// Requires `Eq` (`ops::Eq`), so a `K: order::Ord` bound also enables `==` and `!=`.
lib/order.grl:248:pub interface Ord: Eq {
lib/strings.grl:2300:    pub fn strip_prefix(&self, prefix: &str) -> (&str)? {
lib/strings.grl:2310:    pub fn strip_suffix(&self, suffix: &str) -> (&str)? {
book/chapters/generics.md:183:fields, and `a.*` without requiring `T: Copy`. `order::Ord` requires `ops::Eq` (`interface Ord: ops::Eq`), so a `K: order::Ord` bound gives
````````

`"$GRAIL" explain E0011` and `"$GRAIL" explain E0014` (both exit 0):

````````text
E0011: non-exhaustive match

A `match` must handle every variant of the enum (or every value, with a `_` arm).

Add the missing arms the message names, or a final `_ => { ... }`.
E0014: type does not satisfy an interface bound

A generic function requires its type parameter to implement an interface (`T: order::Ord`), and
the type given does not.

Implement it (`impl order::Ord for Point { ... }`), or call the function with a type that does.
````````

## Exact task inputs and submissions

### `http_server`

````````text
Write a standalone Grail HTTP/1.1 server in `main.grl` that:
1. Binds a TCP listener on `127.0.0.1:0` (ephemeral port) and prints `LISTEN <port>` on stdout (flushed) once listening.
2. Handles incoming connections concurrently (e.g. via `task_scope`) and responds with valid HTTP/1.1 (`Content-Length` + `Connection: close`) for:
   - `GET /health` -> `200 OK`, body `ok`
   - `GET /echo/<msg>` -> `200 OK`, body `<msg>`
   - `POST /shutdown` -> `200 OK`, body `bye`, triggers graceful shutdown so the server stops accepting new connections, finishes in-flight responses cleanly, and exits with code 0.
   - Any other route -> `404 Not Found`, body `not found`.
3. Properly closes every linear listener/stream handle without leaks or aborts.
````````

````````grail
use ip;
use socket;
use strings;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

// Consume a fixed-length payload before closing, including when it arrives
// separately from the headers. The routes themselves need none of its bytes.
fn drain_body(stream: &mut socket::Stream, headers: &str, buffered: u64) -> bool {
    mut length := 0;
    mut expect := false;
    for field in headers.lines() {
        if Some((name, value)) := field.split_once(":") {
            key := name.to_ascii_lower();
            if key == "content-length" {
                length = value.trim().parse_u64() ?? return false;
            } else if key == "expect" {
                expect = value.trim().to_ascii_lower() == "100-continue";
            }
        }
    }
    if length <= buffered {
        return true;
    }
    if expect {
        stream.write_all("HTTP/1.1 100 Continue\r\n\r\n").ignore();
    }
    mut remaining := length - buffered;
    mut chunk := []u8[0; 8192];
    while remaining > 0 {
        size := remaining.min(chunk.len());
        n := stream.read(&mut chunk[..size], 5000) ?? return false;
        if n == 0 {
            return false;
        }
        remaining -= n;
    }
    true
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &str) {
    request := line.strip_suffix(" HTTP/1.1") ?? "";
    (target, _) := request.split_once("?") ?? (request, "");
    if target == "GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix("GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == "POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if Some(offset) := buf[start..used].find(b"\r\n\r\n") {
            end := start + offset;
            head := strings::validate(&buf[..end]) ?? return;
            (line, headers) := head.split_once("\r\n") ?? (head, "");
            if drain_body(&mut stream, headers, used - end - 4) {
                route(&stream, listener, line);
            }
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
````````

### `generic_btree`

````````text
Write a standalone Grail program in `main.grl` implementing a generic in-memory B-Tree `BTree<K: order::Ord, V>` (order >= 3 / min-degree >= 2) with:
1. `new()`, `len(&self) -> u64`, `insert(&mut self, key: K, value: V) -> V?`, `get(&self, key: &K) -> (&V)?`, and an in-order traversal method.
2. Use natural comparison operators (`<`, `==`) on generic `K` without manual `ops::Eq::eq`/`order::less` workarounds.
3. In `main()`, instantiate and test BOTH:
   - `BTree<u64, string>`: insert 50 keys in pseudo-random order (`(i * 37 + 13) % 50` for `i in 0..50`), overwrite 5 keys checking `insert` returns `Some(old)`, verify all 50 `get` lookups and strictly sorted in-order traversal.
   - `BTree<string, u64>`: insert 10 distinct string keys out of order, verify `get` lookups and sorted order.
4. Print exactly `OK u64=50 str=10 sorted=true` on stdout and exit 0.
````````

````````grail
use mem;
use order;

// Order 4: a non-root node holds 1 to 3 entries and either zero or n+1 children.
const DEGREE: u64 = 2;
const MAX_KEYS: u64 = 2 * DEGREE - 1;

struct Entry<K, V> {
    key: K,
    value: V,
}

struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}

impl<K: order::Ord, V> Node<K, V> {
    fn new() -> Node<K, V> {
        Node<K, V> { entries: [], children: [] }
    }

    // On a miss, i is both the insertion point and the child to descend into.
    fn locate(&self, key: &K) -> (u64, bool) {
        mut i := 0;
        while i < self.entries.len() && self.entries[i].key < key.* {
            i += 1;
        }
        (i, i < self.entries.len() && self.entries[i].key == key.*)
    }

    fn get(&self, key: &K) -> (&V)? {
        (i, found) := self.locate(key);
        if found {
            return Some(&self.entries[i].value);
        }
        if self.children.len() == 0 {
            return None;
        }
        self.children[i].get(key)
    }

    // Four entries split into one on the left, a promoted median, and two on the right.
    fn split_child(&mut self, i: u64) {
        left := &mut self.children[i];
        mut right := Node<K, V>::new();
        right.entries = left.entries.split_off(DEGREE);
        if left.children.len() > 0 {
            right.children = left.children.split_off(DEGREE);
        }
        median := left.entries.pop().expect("overflow has a median");
        self.entries.insert(i, median);
        self.children.insert(i + 1, right);
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        (i, found) := self.locate(&key);
        if found {
            return Some(mem::replace(&mut self.entries[i].value, value));
        }
        if self.children.len() == 0 {
            self.entries.insert(i, Entry<K, V> { key: key, value: value });
            return None;
        }
        old := self.children[i].insert(key, value);
        if self.children[i].entries.len() > MAX_KEYS {
            self.split_child(i);
        }
        old
    }

    fn collect<a>(&a self, keys: &mut []&a K) {
        for i in 0..self.entries.len() {
            if self.children.len() > 0 {
                self.children[i].collect(keys);
            }
            keys.push(&self.entries[i].key);
        }
        if self.children.len() > 0 {
            self.children[self.entries.len()].collect(keys);
        }
    }
}

struct BTree<K: order::Ord, V> {
    root: Node<K, V>,
    size: u64,
}

impl<K: order::Ord, V> BTree<K, V> {
    fn new() -> BTree<K, V> {
        BTree<K, V> { root: Node<K, V>::new(), size: 0 }
    }

    fn len(&self) -> u64 {
        self.size
    }

    fn get(&self, key: &K) -> (&V)? {
        self.root.get(key)
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        old := self.root.insert(key, value);
        if old.is_none() {
            self.size += 1;
            if self.root.entries.len() > MAX_KEYS {
                previous := mem::replace(&mut self.root, Node<K, V>::new());
                self.root.children.push(previous);
                self.root.split_child(0);
            }
        }
        old
    }

    // Borrow the keys in sorted order without requiring K to be copyable.
    fn in_order(&self) -> []&K {
        mut keys := []&K::with_capacity(self.size);
        self.root.collect(&mut keys);
        keys
    }
}

fn main() {
    mut numbers := BTree<u64, string>::new();
    assert(numbers.len() == 0);
    for i in 0..50 {
        k := (i * 37 + 13) % 50;
        old := numbers.insert(k, f"v{k}");
        assert(old.is_none());
    }
    assert(numbers.len() == 50);
    for i in 0..5 {
        k := i * 11;
        old := numbers.insert(k, f"updated{k}").expect("expected an overwrite");
        assert(old == f"v{k}");
    }
    assert(numbers.len() == 50);
    missing := 50;
    assert(numbers.get(&missing).is_none());
    keys := numbers.in_order();
    assert(keys.len() == 50);
    for k in 0..50 {
        expected := if k % 11 == 0 { f"updated{k}" } else { f"v{k}" };
        actual := numbers.get(&k).expect("missing numeric key");
        assert(actual.* == expected);
        assert(keys[k].* == k);
        if k > 0 {
            assert(keys[k - 1].* < keys[k].*);
        }
    }

    mut words := BTree<string, u64>::new();
    names: [10]& str = ["ant", "bee", "cat", "dog", "eel", "fox", "goat", "hare", "ibis", "jay"];
    for i in 0..10 {
        j := (i * 3 + 7) % 10;
        old := words.insert(names[j].to_string(), j);
        assert(old.is_none());
    }
    assert(words.len() == 10);
    ordered := words.in_order();
    assert(ordered.len() == 10);
    for i in 0..10 {
        name := names[i].to_string();
        actual := words.get(&name).expect("missing string key");
        assert(actual.* == i);
        assert(ordered[i].* == name);
        if i > 0 {
            assert(ordered[i - 1].* < ordered[i].*);
        }
    }
    println(f"OK u64={numbers.len()} str={words.len()} sorted=true");
}
````````

### `zero_alloc_codec`

````````text
Write a standalone Grail program in `main.grl` implementing a zero-allocation binary packet codec:
1. Define `enum Kind: u8 { Ping = 1, Data = 2, Ack = 3 }` (using checked `Kind::from_u8`), a multi-payload/struct-variant `enum Packet { Ping(u32), Data { seq: u32, len: u16, tag: u8 }, Ack { seq: u32, ok: bool } }`, and `enum CodecErr { TooShort, BadKind(u8), BufferFull }`.
2. Implement `$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64` (big-endian wire format returning bytes written) and `$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet`.
3. Verify all 3 variants round-trip through a stack `[64]u8` buffer inside a `$no_alloc` helper function, AND verify malformed inputs (empty buffer -> `TooShort`, tag `99` -> `BadKind(99)`, 2-byte `Data` -> `TooShort`, tiny output slice -> `BufferFull`) return the expected error variants.
4. Print exactly `OK roundtrip=3 errors=4` on stdout and exit 0.
````````

````````grail
enum Kind: u8 {
    Ping = 1,
    Data = 2,
    Ack = 3
}

$derive(Eq)
enum Packet {
    Ping(u32),
    Data { seq: u32, len: u16, tag: u8 },
    Ack { seq: u32, ok: bool },
}

enum CodecErr {
    TooShort,
    BadKind(u8),
    BufferFull
}

// Kind byte, then a big-endian u32. Data adds a big-endian u16 and a tag;
// Ack adds a single flag byte. Data.len is a field, not a trailing payload.
const PING_SIZE: u64 = 5;
const DATA_SIZE: u64 = 8;
const ACK_SIZE: u64 = 6;

$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64 {
    match pkt {
        Packet::Ping(value) => {
            if out.len() < PING_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ping.u8();
            out.store_u32_be(1, value);
            PING_SIZE
        },
        Packet::Data { seq, len, tag } => {
            if out.len() < DATA_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Data.u8();
            out.store_u32_be(1, seq);
            out.store_u16_be(5, len);
            out[7] = tag;
            DATA_SIZE
        },
        Packet::Ack { seq, ok } => {
            if out.len() < ACK_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ack.u8();
            out.store_u32_be(1, seq);
            out[5] = if ok { 1u8 } else { 0u8 };
            ACK_SIZE
        },
    }
}

$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet {
    if buf.len() == 0 {
        return CodecErr::TooShort;
    }
    kind := Kind::from_u8(buf[0]) ?? return CodecErr::BadKind(buf[0]);
    match kind {
        Kind::Ping => {
            if buf.len() < PING_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ping(buf.load_u32_be(1))
        },
        Kind::Data => {
            if buf.len() < DATA_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Data { seq: buf.load_u32_be(1), len: buf.load_u16_be(5), tag: buf[7] }
        },
        Kind::Ack => {
            if buf.len() < ACK_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ack { seq: buf.load_u32_be(1), ok: buf[5] != 0 }
        },
    }
}

$no_alloc fn roundtrip(pkt: Packet, wire: &[u8], buf: &mut [u8]) {
    n := encode(&pkt, buf).expect("encode failed");
    assert(n == wire.len());
    bytes := &buf[..n];
    assert(bytes == wire);
    decoded := decode(bytes).expect("decode failed");
    assert(decoded == pkt);
}

$no_alloc fn verify() {
    mut buf: [64]u8 = [0; 64];
    roundtrip(Packet::Ping(0x89abcdef), b"\x01\x89\xab\xcd\xef", &mut buf[..]);
    data := Packet::Data { seq: 0x12345678, len: 0x9abc, tag: 0xde };
    roundtrip(data, b"\x02\x12\x34\x56\x78\x9a\xbc\xde", &mut buf[..]);
    ack := Packet::Ack { seq: 0xfedcba98, ok: true };
    roundtrip(ack, b"\x03\xfe\xdc\xba\x98\x01", &mut buf[..]);

    Err(CodecErr::TooShort) := decode(b"") else {
        panic("empty packet");
    };
    Err(CodecErr::BadKind(99)) := decode(b"\x63") else {
        panic("invalid kind");
    };
    Err(CodecErr::TooShort) := decode(b"\x02\x00") else {
        panic("short Data");
    };
    ping := Packet::Ping(1);
    Err(CodecErr::BufferFull) := encode(&ping, &mut buf[..1]) else {
        panic("tiny output");
    };
}

$no_alloc fn main() {
    verify();
    println("OK roundtrip=3 errors=4");
}
````````

### `clib_cli`

````````text
Given the C library `mini_crc.h` + prebuilt static archive `libmini_crc.a` in the task directory (exposing `mini_crc32`, `mini_fnv1a64`, and `mini_stats` filling `MiniStats`), write a Grail CLI tool in `main.grl` that:
1. Declares the C types (`$c struct MiniStats`) and `extern "C" lib "libmini_crc.a"` bindings (or generates bindings with `grail bindgen`).
2. Takes one file path as its first command-line argument (`args`), reads its bytes from disk, calls `mini_stats` and `mini_fnv1a64`, and prints one line:
   `bytes=<n> sum=<byte_sum> min=<min_byte> max=<max_byte> crc=<crc32_u32_decimal> fnv=<fnv1a64_u64_decimal>`
3. If no path argument is given or the file cannot be read, prints a clear error to stderr and exits non-zero (without aborting/crashing).
````````

Supplied header (archive hash above):

````````c
#ifndef MINI_CRC_H
#define MINI_CRC_H

#include <stddef.h>
#include <stdint.h>

typedef struct MiniStats {
    uint64_t bytes;
    uint64_t byte_sum;
    uint32_t crc32;
    uint8_t min_byte;
    uint8_t max_byte;
    uint16_t pad;
} MiniStats;

uint32_t mini_crc32(const uint8_t *data, size_t len);
uint64_t mini_fnv1a64(const uint8_t *data, size_t len);
/* Returns 0 on success (-1 if out is NULL).
 * For empty input (len == 0), sets bytes=0, byte_sum=0, min_byte=0, max_byte=0. */
int32_t mini_stats(const uint8_t *data, size_t len, MiniStats *out);

#endif
````````

````````grail
use env;
use fs;

$c struct MiniStats {
    bytes: u64,
    byte_sum: u64,
    crc32: u32,
    min_byte: u8,
    max_byte: u8,
    pad: u16,
}

// Each byte view supplies both the data pointer and size_t length.
extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], stats: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1).context("usage: mini_crc <file>")?;
    data := fs::read(path)?;

    mut stats: MiniStats;
    status := unsafe { mini_stats(data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(data) };
    println(
        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    );
    ()
}
````````

## Evidence hashes

SHA-256 paths relative to the trial root. Raw run-specific outputs are separate from inspector previews. The checksum for this entire Markdown file is detached to avoid a self-referential hash.

````````text
2a7df57ec6613f8cd1b19ab4155cbd3b882d9fe7d3a2f0ac932dab4fd9c49f4e  audit/assemble.py
3120e4bf5b1434b840aafbd5c065caddf5dd24ac36f43a0c3ed359b32a94b1ca  audit/clib_cli.strict
8d9a3eaae182b6767fa1b3db240da3717a26332d6d6332953f0219b618219852  audit/clib_cli.strict.o
59cc2d09d69691615e0ec247a0e2e2e76cafc14812dfd26d406a0d6b329dfb98  audit/clib_cli.strict.s
272ef0a3f4de6006c3c7c2bd9953a6f8f35cef995472fc5f74f29f414f054f08  audit/controls.json
4fe0a7eca2a595385a7b81cc04aa021fb36c6bd010b979d704aadee68c5e5d9c  audit/controls.py
bb6fcb467770356c63b870158ac2dc14198cbf8ebe71578a69579edf5a11829d  audit/dispatch.py
839749339325809e675245cfdd47b486bf388ce8bd982c77b249fc15f5847c1f  audit/docscan.sh
55a83dfeb42927dc1607c89d6e3691f9fb5349339ed4b6fdfa27e9dad28c04a1  audit/docscan.txt
14b21238ec27bad1f79e3262c0fb3e6be730a4b10a87eb65c58d0b5a86e36029  audit/evidence.py
21762c79d4dc76934048d4c5a59c481e9f45e3ef7422077fd0662dd4fd18a0ba  audit/explain.txt
dfd9de881e9edec581ba1b30fbb8bf10e371ae04c64a6d7198c6dceb57fcc856  audit/findings1.md
202a3fa7bf320ab666055c692936d68c385130703761c8d8c87cf518407d0ebd  audit/findings2.md
5d03f27e4a1ad3602bcb0f2490e863756d8a6100e33c41479280680fdd5cc008  audit/generic_btree.strict
092aaa763203426078527639089b82be055a2236320b770a97ae0be28805a896  audit/generic_btree.strict.o
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  audit/generic_btree.strict.s
0106e23e2199e2abee31998e54035fc9edcd565d416d0939c221cba6465a6d84  audit/http_server.strict
a87999ff17a57a141cac73f56baf784b89b595d99599fd242b68a1b67a3587b8  audit/http_server.strict.o
efe3a6f625099804e5b2ddb2244c5c7fc66f9ca36d5f5ef52b862b7be9711ae9  audit/http_server.strict.s
696e1dea1331ac9771b1a49403844b6cb30d84eb9693a5dddfaf2a7e20eb6dee  audit/overview.md
2ec98eb0d8e85e2316cee9329bb08b78c82352fa63dca0e8eb9d12f1cfe41339  audit/replay.out
d340316a7a146c89f6bf76021ee1e704093c3de905d2400c7c1bab53388b0321  audit/replay.py
2379cb0d6ec262200ba09903e09e60ecaca6fb99f6561d00341f73bd24cc95d6  audit/results.json
ebb872a7b04429ba69705394f41917fe5e443c7263ac6eef364b57513f27fd08  audit/trajectories.py
35cda736ed28529f66041043f6a16272d755ed96843f1a5ec18303f5d1daf5b2  audit/zero_alloc_codec.strict
89b84307d0a053892e099173a047382b1e83b077267785318a8766af64d894eb  audit/zero_alloc_codec.strict.o
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  audit/zero_alloc_codec.strict.s
9e2063a24d4d0ce3820a86d3e1dd2c3dab2568a97de9a3a2666ecc1ae7e57a7f  receipts/clib_cli-journal.json
17de31a0cdceefb74f490df7b82818fcd019d304b39fac0642466b86597ddf92  receipts/clib_cli.brief
34e74b426778f354632f813bc2b70a5580aba684783c073150be38707d8782bb  receipts/clib_cli.build.cmd
b07d0a8b3c97fd85b14e9bbf2e5461b42b3d3e534f88622d4cce941f7eb1b07a  receipts/clib_cli.build.err
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/clib_cli.build.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/clib_cli.build.rc
a2bd276cc838a66d4cbb74a676c8058c5eadbfd333d12d651ec6dfa1979c46e6  receipts/clib_cli.calls.txt
56bb1c98c2246d54ccfc0e744c1ac62f4b88cbe3a853145ed0e507db74077dd5  receipts/clib_cli.fmt.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/clib_cli.fmt.err
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/clib_cli.fmt.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/clib_cli.fmt.rc
b273e78fc16a8d5ab8c859c83e44daa79d1f18f87774e610facf2dcdf0f5487d  receipts/clib_cli.frozen
8944e8f1870f0c13b070ccd3dae7f1604217f2158e061959b68bb874cc77df38  receipts/clib_cli.grade.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/clib_cli.grade.err
e7c8ff2dd2109c91d64a3eadb0d63442711139f5eed9a6e5092fc8f28c08a010  receipts/clib_cli.grade.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/clib_cli.grade.rc
51b68f5cdfdf3f95a8c4e7c6837497af3043811d2617bd4bb7a4b88c0be7ee4b  receipts/clib_cli.scripts.txt
67564a310f57bf14e28a8bc7696c50e22aab4df88755a4854bc2eeaae67c14e9  receipts/clib_cli.signals.txt
5825e2761f78cd87fb64feab16d4b86b35a726d84a54362a82e297ca3ba4ff35  receipts/clib_cli.strict.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/clib_cli.strict.err
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/clib_cli.strict.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/clib_cli.strict.rc
52dc8e6956102ffb382f69e28cdd7ad0fa9e20a27d09ade15a6a18cc4a9144f0  receipts/dispatch.txt
af3cc323f04bc518fee341abfc833adfa62436ffe7422681a04dd2b6c9233a63  receipts/docs.sha256
78e95d884a816afb68a00c201a4b61005a9e4b63533fc33c2b0cbeb071948d32  receipts/final.json
1e5f1c5987d36875a7ec2d62a9958286ce91632a1050f03e52c2009e5d4e8ed0  receipts/generic_btree-journal.json
1f65cb69084677e123b61412a8bbfcf0a0e45c857005bcd740dc02112fa078a7  receipts/generic_btree.brief
85de40546d50a2a1b04cf718adc58317163666b804c334048c23e7b937788ba5  receipts/generic_btree.build.cmd
433f06f1f64226154494ee8fa9e3c53249da130c167942107fad361af9e68ff5  receipts/generic_btree.build.err
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/generic_btree.build.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/generic_btree.build.rc
b01d3095c1bd9c14ee7aabba747c6c79bd7a7e53af4f8904c93a19e865cead88  receipts/generic_btree.calls.txt
d5d443ec593588316d0827ff87cf4d341f29d0be24ca71fa117075f6ff141f0f  receipts/generic_btree.fmt.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/generic_btree.fmt.err
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/generic_btree.fmt.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/generic_btree.fmt.rc
2764b8fc11aebce793afc2783c868e7aa2fd7643e637b0aa2e49e04a81ee9840  receipts/generic_btree.frozen
6b34625f13951aab3a360427b60772252e952aeed08051cb0cb61aafc6a24778  receipts/generic_btree.grade.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/generic_btree.grade.err
5657917d0fc20a5f1e5f81e79370a9d177b117ef45b994b0297ad2cc47c90f8c  receipts/generic_btree.grade.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/generic_btree.grade.rc
3c90202779a42989d0cf889a4dd0c0f95136a2873b7118985e2753c2ce7c9a1d  receipts/generic_btree.scripts.txt
67fbce7d1bf7c0ac56a2e14d9cce45f127598e19f6bcb59b4a4d29205607ed7a  receipts/generic_btree.signals.txt
473ecd11f43db8d498832a01a70116eb57389cdf0306d0828c25555fd1e85823  receipts/generic_btree.strict.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/generic_btree.strict.err
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/generic_btree.strict.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/generic_btree.strict.rc
79936ddc6f599d50ce508fab2baccc39a7eb70fac1c8ffbc6eb58abad1f12a19  receipts/grade.sh
e444a181a37fdabf82ba9c0efd4f91802f96ef65c6e3ef3c357ea0d41a830d68  receipts/grade.txt
5946ad3a424624bbd7494dbfd1b406c15ed32c6abcede80a1378d0afe610c3c3  receipts/grading.after
0ad9a912d880fa773d67c9a235cd8ece615233c76da3afe9d1b820780fdde6a7  receipts/grading.before
8d46b2ac67b747af20189258d3f834d7311f6f798c3c5abedf92c1349ece3381  receipts/guard.sha256
d1f912cc79021d9c5244e2521118999c3a3e10f6184f5528d233c8753c211ca0  receipts/http_server-journal.json
f122874ae7f26555c219517b054056c836e160595aba8852ff8cab0bbd26fb3a  receipts/http_server.brief
76d94feb40522f61015ca35d0938e821545458f37bb37b0cc9eae0ef0bb207c4  receipts/http_server.build.cmd
12f100309d5b143b175256a2da8dfe56a4731e6b88705f7aaa9aa012c57f6144  receipts/http_server.build.err
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/http_server.build.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/http_server.build.rc
210a87cb580d3bfc4b22c55b65a45d1062e24e68075c4d1df3dc465640fdba09  receipts/http_server.calls.txt
161ebb7a96edbe05126794631d81989f769f8381ff84d2b185db618b44309f04  receipts/http_server.fmt.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/http_server.fmt.err
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/http_server.fmt.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/http_server.fmt.rc
56f515c38d24c49906d902783958d6241d1befc995d12b722c093170efa1368e  receipts/http_server.frozen
f1a3d6fba11f98d0577439ad09bdbbfddbc685dd5f3aa414d60f6cadef8c640a  receipts/http_server.grade.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/http_server.grade.err
bba0670f2e9054b99d5780c2c7789b95fd6ebaa924f10afefb2c5b64075a1658  receipts/http_server.grade.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/http_server.grade.rc
6dd4e80d95774ffbdf62e3e4397502047c9d9e5e4a93034acca765300b137415  receipts/http_server.scripts.txt
a5764849ebd17e9971eccc78e1712623743c54e7b33daa9c7f066bf20acdbbb8  receipts/http_server.signals.txt
2ae66f209f53c3851103a454ab80913bbfda74e5daaf1c4d4b2b45ce34bc9690  receipts/http_server.strict.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/http_server.strict.err
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/http_server.strict.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/http_server.strict.rc
8454417fa35838762b5d4eb0d785587a06ebae1ca31749944c5a12e9604ea6fe  receipts/integrity.txt
e1fed57913131e63af2de8ac8e6945e772957511e79bf65504d121c6295cf120  receipts/launch.json
c7e6f225b7430611c17e606e9d2cfcee47c57ff7d41b32e5500a127b4f276d80  receipts/post.json
10fe9070f9060269c7ca837031296e2dbc4b6fa972130b624f7b25c9ab8e89a8  receipts/postflight.txt
56e4a9a770017d6be7f7e921d649ca06f845421159d0f8b65bd17aa450a182cd  receipts/preflight.txt
f0d80610fcd773ac3f99c25c79615eae4c810aafaf09a931d6fbf60908258a67  receipts/resumed.json
4276e99cb9fffd57c4dcfbca2e348ad4983d3845330be39441d9e8020bc56b5e  receipts/stage.sh
23bfca2754cf29122a3fb54b16de787712cbf9687fb4cfce34473c95c55ca96b  receipts/staged.txt
4f99307c8d502a8ef93bb1335dd12b3fb0119647225eac42d2014e223ee7ac3c  receipts/trajectories.txt
fbbc41d8681516ac2a08f0c0793fc4bec9e08e1eb904ed369fdc84e57681bae8  receipts/wait.json
6328e674fc540a3cefaec0dcc62edaeb5d25a55f91a4bda566c1dbb9ff86b8a7  receipts/zero_alloc_codec-journal.json
a9fd5e7b87cd30626b72d46a66afa516697d3cea4fbe82a8748aea7ab3c1c912  receipts/zero_alloc_codec.brief
587d578d9bbb7b3b6922d1cc2fc44e66b345768c1e7cca09fe89e8592ff01349  receipts/zero_alloc_codec.build.cmd
8c2e3e46cd4c8db6c9fc7d5ab5358c84bd9bb0b46bf7baa497dfd0da83b56ebb  receipts/zero_alloc_codec.build.err
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/zero_alloc_codec.build.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/zero_alloc_codec.build.rc
bf6eee0faaa5951018a133be76f34dc0e45ebdfd8eaedd9bc81372b89b85b771  receipts/zero_alloc_codec.calls.txt
e6356f4a53c373cc5fd6e6e30c1e4d6dddc05cebd132856324b95bd086d6fbce  receipts/zero_alloc_codec.fmt.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/zero_alloc_codec.fmt.err
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/zero_alloc_codec.fmt.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/zero_alloc_codec.fmt.rc
62661e3517ce6720c13b15edc53a05b59c8da0fcdd7ea89d58cd12fe1b042728  receipts/zero_alloc_codec.frozen
69b112a7ffb3476ec63aa70f313f15d0aa3ffe5cf775d813f8584d878872c348  receipts/zero_alloc_codec.grade.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/zero_alloc_codec.grade.err
aed21ee990a68233b36139dc4c9891b442b65865b3a78799be7b03fd83a3996a  receipts/zero_alloc_codec.grade.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/zero_alloc_codec.grade.rc
5687083f80af9fedb349cab80b756556d22fc5f62f619901713692e1b46e9de2  receipts/zero_alloc_codec.scripts.txt
93f67fa6e64d18e2714b98c04966fd448e797e29ee19722e0e0fffcd531bc820  receipts/zero_alloc_codec.signals.txt
b3a5d8df31e684632d9b5ab3c8ee6b2898ba1566a3c8d29c65dd7f5ca0e39b13  receipts/zero_alloc_codec.strict.cmd
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  receipts/zero_alloc_codec.strict.err
dc51b8c96c2d745df3bd5590d990230a482fd247123599548e0632fdbf97fc22  receipts/zero_alloc_codec.strict.out
9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa  receipts/zero_alloc_codec.strict.rc
8224d730cdb2ea063a59a72b01613e594d94529f680ec1ea6a9a5e364e698125  replay/checked-kind/input.grl
8224d730cdb2ea063a59a72b01613e594d94529f680ec1ea6a9a5e364e698125  replay/checked-kind/main.grl
d4661cb7ea7dd4ecaa313ba9cd10e57039a5843906adeab1c36851f5b65052ae  replay/codec/input.grl
d4661cb7ea7dd4ecaa313ba9cd10e57039a5843906adeab1c36851f5b65052ae  replay/codec/main.grl
1536bd159ddfdefbc43be46a1ff41235a7d7c6b7016452c47d97642083eacf73  replay/ord/input.grl
1536bd159ddfdefbc43be46a1ff41235a7d7c6b7016452c47d97642083eacf73  replay/ord/main.grl
6e6ac7d26c290203003b983901be2ac5a800952099059a6bac002b9ad437b0d0  replay/position/input.grl
a305ccb65207bcdb0b63c22f1a314ebd1513812b84c0ce768d354e9f75b9c0b4  replay/position/main.grl
08a43a4935ee46dd6e35cf69acd3951113aa48aa1248e76c7a441f7c10cdc44d  replay/prefix/input.grl
08a43a4935ee46dd6e35cf69acd3951113aa48aa1248e76c7a441f7c10cdc44d  replay/prefix/main.grl
d30cac9aa6f44fe4b6aa3087dbea6115ad5c734e2e39c7205edde6cf6f75ed7f  replay/prefix-server/input.grl
d30cac9aa6f44fe4b6aa3087dbea6115ad5c734e2e39c7205edde6cf6f75ed7f  replay/prefix-server/main.grl
f292419961de70dbc6760f737a443202ea2f6942a4cf44e360642b466aa335db  replay/raw/input.grl
f292419961de70dbc6760f737a443202ea2f6942a4cf44e360642b466aa335db  replay/raw/main.grl
4d6a6ce19501e2857baf449369918701bba0f42d30a51b801330153b39605be6  replay/server1/input.grl
4d6a6ce19501e2857baf449369918701bba0f42d30a51b801330153b39605be6  replay/server1/main.grl
63dace99f6d8010722c3f6aa1fc557769f153c7c333cd65213c4a5c0d0a0c75b  replay/server2/input.grl
63dace99f6d8010722c3f6aa1fc557769f153c7c333cd65213c4a5c0d0a0c75b  replay/server2/main.grl
aea822c69c788467d163902d90ae499d690a8cae6ba616ee85600db647b5ee81  replay/spacing/input.grl
3c7c2abb81999f56a50238f5f147355c5fcb2c3bdeaecf7f3512b58a5765cf92  replay/spacing/main.grl
a22dfda48c29a200f2719811898ba355975908178adfe4b62e648bf47411ca8b  replay/suffix/input.grl
a22dfda48c29a200f2719811898ba355975908178adfe4b62e648bf47411ca8b  replay/suffix/main.grl
0a1467d93009a51798d72273611a2baf657d685f0b4628284129f2dcbeca7ea6  replay/suffix-import/input.grl
0a1467d93009a51798d72273611a2baf657d685f0b4628284129f2dcbeca7ea6  replay/suffix-import/main.grl
45702236e8f50c185420e75ec1993dc7e83c49e970cc0d59fc516a2d89c4e860  replay/text/input.grl
45702236e8f50c185420e75ec1993dc7e83c49e970cc0d59fc516a2d89c4e860  replay/text/main.grl
f585886c55323b342455ad77d3994e39e6f3678b618b13069bb611980eda8b71  replay/tree/input.grl
0aae57ce7ad49f51a2470c75b113c17b0213736ba0a032c8e8ae62658edbcd52  replay/tree/main.grl
e05190d09120e47fdceeef21b3c1ac5e9bb91ca7a36a329caf3d4f62aefdc89e  replay/typed/input.grl
e05190d09120e47fdceeef21b3c1ac5e9bb91ca7a36a329caf3d4f62aefdc89e  replay/typed/main.grl
6519d9002baf8bab85467901d7a6457daaaeeab99aa55f7b1aabfbb7c20b901a  replay/untyped/input.grl
6519d9002baf8bab85467901d7a6457daaaeeab99aa55f7b1aabfbb7c20b901a  replay/untyped/main.grl
0e16df106999cfe74ec778d794d371ee8b2965625787afb704f86b2df25f88ca  replay/v03/input.grl
0e16df106999cfe74ec778d794d371ee8b2965625787afb704f86b2df25f88ca  replay/v03/main.grl
6aa7213fa37d175312bcb3f12b65e807395c0b830d4f81cd870555220aeeb22c  replay/v03/payload.py
7e09d3191df16d18ab5bb935832aea5b103d94d1c100ded569018c30e231a5f7  replay/v04/input.grl
7e09d3191df16d18ab5bb935832aea5b103d94d1c100ded569018c30e231a5f7  replay/v04/main.grl
6aa7213fa37d175312bcb3f12b65e807395c0b830d4f81cd870555220aeeb22c  replay/v04/payload.py
60e47498bcb44d8d5b1f6fe3aa36d3a538a3b7f1a25550d6cb1cb97db45e67c7  run-clib_cli
133f786375b887fe08b8703c56397dd3b1edd87bee0fc5b2c966a05b93b30490  run-generic_btree
528eae4b4f824e29650d484c53bf80a0a681b3d5d074ebd58a3f0504f2047dbf  run-http_server
819e5b98197b915d13d58e2f6f6b0a100f61b3e01ee003224386e5a6f6282692  run-zero_alloc_codec
````````

## Tester appendices · verbatim

The following replies and full Markdown reports retain the testers’ own terminology, including candidate categories. The independent classification above governs. The contents of the outer fences reproduce the originals without reflow, excerpting or renumbering.

### `http_server` · final reply

````````markdown
Implemented the standalone HTTP/1.1 server in `main.grl`. It is the only file left in the workspace.

**Verification passed:**
- All four routes returned the expected status, headers and body.
- 256 concurrent test requests completed while 12 other connections were paused.
- Shutdown refused new connections, drained all 12 in-flight requests and exited with code 0.
- 768 sequential requests completed under a 96-file-descriptor limit.
- Debug and release builds passed, along with formatting and `--deny-warnings` checks.

**Findings:** Several permitted documentation files were missing. The documented byte-slice `strip_suffix` method produced a reproducible E0002 diagnostic; validating the input and using the text method resolved it. I also corrected an initial implementation issue involving unread POST bodies. No compiler warnings or runtime aborts were observed in the final implementation.

The complete report includes all documentation lookups, verbatim diagnostics, earlier source revisions, reproducers and test results.

**Report:** `/home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/tester-report.md`

No tracked Git changes, commits or changelog edits were made.
````````

### `frozen/http_server/tester-report.md`

````````markdown
# Independent Grail newcomer test — loopback HTTP/1.1

**Result: passed my request, concurrency and shutdown checks.** `main.grl` is the only submission file. The final source (revision 04 below) passed `check main.grl --deny-warnings`, `fmt --check main.grl`, normal build and `build --release`. Both binaries passed the request/response, concurrency, low descriptor limit, disconnect and body tests. No Grail warning or runtime abort was observed. This is a task-level test, not a claim of full HTTP conformance, formal leak freedom or external grading.

## Setup and boundaries

- Peer `archlinux`, working directory `/home/shulgin/grail/.work/p9-astra-t20/http_server/work`. I dispatched all scripts via `borg.exec` on that host with `blocking=True`, `export SDL_AUDIODRIVER=dummy; exec /home/shulgin/grail/.work/p9-astra-t20/run-http_server` and an outer quoted `REMOTE_SCRIPT` heredoc. The runner supplied cwd and environment on every invocation. No alternative compiler, external research, agent assistance, repository test suite or grader. No Git operations or changelog changes.
- Initial checks: `pwd`, `ls -la`, print the compiler home, binary and temporary paths; `ls -la "$TMPDIR"`. Workspace initially empty. All file creation and inspection was through that runner, including Markdown assembly. Only allowed user docs were looked up in the checkout. Code, my own test clients, command journal, snapshots and captured output were created with shell heredocs, shell utilities and remote Python 3; only `main.grl` goes in the submission. Test clients use the server's own announced loopback port. No external servers. An external session metadata interruption was followed by an instruction to resume unchanged after check-01/explain; no command needed repeating or model switching.
- Environment observation: even with `-o` in scratch the compiler workflow created `target/` in the workspace. Moved that generated directory intact to `$TMPDIR/work-target` at the end, without inspecting its contents. `cmp` confirmed the submitted file equals the snapshots for final check, format check and both builds.

Runner paths and environment:

```text
SDL_AUDIODRIVER=dummy
GRAIL_HOME=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout
GRAIL=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail
GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t20/http_server/.cache
TMPDIR=/home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp
XDG_CACHE_HOME=/home/shulgin/grail/.work/p9-astra-t20/http_server/.cache/xdg
```

## What worked, and why

- `docs/authority.md:55–62` distinguished the two listener types. `docs/reference.md:1410–1426` supplied the concrete `socket` API: parse the literal with `ip::Ip::parse`, bind port 0 on IPv4, read `port()` without unwrapping it, use a mutable read receiver and honor the boolean inside the write result. Line 107 says `println` writes directly to fd 1 without buffering; the piped readiness test saw `LISTEN <port>` before sending anything. No explicit flush call was needed.
- `docs/reference.md:695–715,1343–1359,1392–1399` resolved whether I needed to collect joins, how to move each linear stream, and how to interrupt just `accept`. Each accepted stream is moved into exactly one scoped task. `handle` immediately defers its consuming `close` so EOF, timeout, invalid data, write failure and normal paths all close it. The listener remains owned by `main`, shared with workers by borrow. `shutdown()` wakes the acceptor without cancelling any handler, including the one returning `bye`. Only after scope exit drains the handlers does `main` consume the listener via `close`. Closing is separate from shutting down. I explicitly ignore close results (even an unsuccessful close consumes the handle; see lines 871–881). No panic/expect in workers or reliance on trap cleanup.
- Headers accumulate across reads. Searching from three bytes before the last read boundary catches a split CRLFCRLF without scanning the full prefix again. The code counts bytes, not Unicode scalar values. Routing uses the request line, excluding the version and query. The echo value is the remaining raw path after `/echo/` (no percent decoding). Fixed-length payloads are discarded in bounded chunks since the routes do not need them. `Content-Length` and `Expect` names are ASCII case insensitive. One response per connection, with exact CRLF framing and no extra newline in the body.

## Friction and assessment

1. **doc / environment — missing allowed references.** `docs/stdlib.md`, `docs/concurrency.md`, `docs/performance.md` returned `rg` exit 2, no such file. The exact allowed glob `docs/book/*.md` had zero matches (no claim whether the directory exists). I did not try alternate locations or follow out-of-scope links, including example, test, design, or book links in otherwise useful docs. `docs/agents.md:20–25` suggested explaining diagnostic codes. The CLI help, `reference.md` and the listener note in `authority.md` were enough. This is availability in this checkout, not a compiler bug.
2. **doc / possible implementation mismatch — byte-slice `strip_suffix`.** `docs/reference.md:214–217` explicitly lists automatic methods for both `&str` and `&[u8]`, including `strip_suffix` with a byte-slice return. Lines 618–626 and 1669–1676 also describe auto-resolution. First I tried it on `line: &[u8]` with a byte-string suffix. E0002 at `main.grl:12:21` in check-01. Explicit `use strings;` in check-02 did not help (`13:21`). A six-line independent `$TMPDIR/suffix.grl` shows the same E0002 (`3:27`) without any socket or task code. I cannot tell from allowed sources whether a library feature is missing, resolution is wrong, or the reference is stale. Treat this as a reproducible documented-API mismatch, not a proven compiler-internal defect. Workaround: use `strings::validate` then the text method. Revision 03 validated the request line; 04 validates the complete header block, not the body. `find` on the byte buffer works. The first failing call doesn't establish whether every other listed byte method works.
3. **poor-message (minor).** The E0002 span and actual receiver type are helpful. `explain E0002` says “unknown function” and suggests spelling/receiver/import checks, but does not indicate the working text equivalent or explain a documented intrinsic missing for this receiver. A note suggesting validated text when a method only resolves on `str` would have saved a round trip. No other compiler diagnostics or warnings; successful compiler output is retained too.
4. **bug — my initial server, not Grail.** Revision 03 passed simple requests but replied before a delayed fixed-length POST body arrived (`edge-03`). Sending a 90,000-byte body to an unknown path in `payload-03` exposed a client-side `ConnectionResetError` while reading to EOF. Closing with unread bytes can cause a TCP reset. The test cleaned up the still-running process with `kill()`; status −9 in that one transcript is the test's cleanup, not a spontaneous server abort. Revision 04 counts bytes after the terminator, drains only the remaining `Content-Length` with an 8 KiB buffer, sends interim `100 Continue` when requested and necessary, and declines to act on an incomplete body. The same late-body and 90 kB tests then passed with clean EOF in both builds. A short shutdown body cut off by sender EOF no longer initiates shutdown.
5. **limitation — scope of this submission.** It is a small close-after-one HTTP/1.1 route server, not a general HTTP stack. It expects CRLF, a UTF-8 header section up to 32 KiB including the terminator (otherwise a read failure/invalid UTF-8 can simply close; a full unterminated buffer gets 431), and a body framed by Content-Length or no body. No chunked decoding, pipelining, keep-alive reuse, comprehensive malformed-header/duplicate-length validation or URI normalization. An echo suffix can be empty, nested or percent-encoded. The 5 s read timeout is per read, not an absolute drain deadline; an active slow sender can extend the wait. There is no separate write deadline or admission limit. A non-shutdown accept error also ends the accept loop. Failed shutdown/close results and final body write failures are not retried. These are service-policy limits, not observed Grail bugs. Descriptor pressure and orderly exits test handle lifetimes but are not a memory profiler or proof for arbitrary loads.

## Verification summary

- `smoke-03`: first live run read a piped announcement, printed the raw health, echo, 404 and shutdown responses; no extra output, exit 0. `verify-03` also passed. `edge-03` and `payload-03` led to the correction above. The only other nonzero commands in the compiler/test log are the three E0002 checks (two server revisions plus the small reproducer). The documentation search errors are listed separately in the lookup log.
- `verify-04` and `verify-release`: exact status line, Content-Length, Connection: close, body, and EOF; health; six echoes including UTF-8, nested, empty, escaped and 30,000 ASCII bytes; query handling; keep-alive request; nine invalid route/method combinations; byte-at-a-time request; incomplete EOF. With 12 headers still incomplete, 256 distinct echoes from 24 client threads completed. `POST /shutdown` returned `bye`; the process was still alive but new connections were refused. All 12 earlier clients completed their requests and received their exact bodies. Exit 0, no extra stdout/stderr. These ordering checks, not just throughput, are the concurrency and drain evidence.
- `cleanup-04` and `cleanup-release`: 768 sequential exchanges with soft `RLIMIT_NOFILE=96`, early EOF during shutdown body followed by successful health, full unterminated header → 431, `100 Continue` before 30,001 binary body bytes, two overlapping accepted shutdown requests each returning `bye`, exit 0. `edge` covers 32 early reader disconnects (including resets), health, shutdown with inline and delayed bodies. `payload` covers the large mixed-case Content-Length request. `idle-release`: one incomplete client observed EOF after about 5 s during shutdown; server refused new clients meanwhile and exited 0.
- All Python tests are my own scratch clients. Output below includes every compiler invocation, diagnostic and test result (not just the last revision). Source contexts are the actual pre-command inputs, not reconstructed excerpts; the unchanged format check used the same `main.grl` as check-04. The clients and minimal Grail reproducer are preserved under `$TMPDIR`.

### Report preparation note (my own bookkeeping error)

My first `python3 -B "$TMPDIR/assemble.py"` wrote the report, checked the output blocks and source snapshots, then failed on an incorrect hard-coded count of 23. This was not a compiler or server failure. I checked the labels with `rg '^### ' "$TMPDIR/commands.md" | nl -ba` and replaced that assertion with an explicit ordered list of **24** commands, including `idle-release`. The original scratch checker is saved as `assemble-initial.py`. The initial command exited 1 with:

```text
Traceback (most recent call last):
  File "/home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/assemble.py", line 43, in <module>
    assert len(records)==23
           ^^^^^^^^^^^^^^^^
AssertionError
```

## Chronological lookup and execution record

All short Markdown filenames below are relative to `$GRAIL_HOME/docs/`. Numbered ranges are inclusive reads using `nl -ba` and `sed -n`. Regex searches used `rg --no-heading -n -i -- QUERY FILE` on each named document; arrows give **all matching line numbers** or the error for that file. Nullglob expansion is recorded for the exact permitted book pattern only. Help and explain are shown in full where invoked. No other reference lookups. Commands show expanded paths and argument quoting. All commands used the workspace as cwd. Grail inputs are shown before output; stdout and stderr were captured together using `> "$TMPDIR/<label>.log" 2>&1`. The command's status is shown separately. `.src`, `.log`, `commands.md`, `journal`, and `.py` files are in the same scratch directory as this report. For a previous server revision, put the corresponding `.src` snapshot in a scratch `main.grl` to reproduce that input without replacing the submission. `server` is build-03, `server04` is build-04, `server-release` is release-04.


### cli-help

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail --help
```

Exit 0. 

Combined output, verbatim:

````text
grail - the Grail compiler and project tool

usage:
  grail build [FILE.grl] [--json] [-o OUT] [--target x86_64|aarch64|riscv64|windows-x86_64|windows-aarch64|macos-x86_64|macos-aarch64|android-aarch64|android-x86_64|ios-aarch64|ios-simulator-aarch64] [--release [--lto=thin|off] [--cpu=x86-64|x86-64-v2|x86-64-v3|x86-64-v4|native]] [--debug|--no-debug-info] [--split] [--cache] [--overflow=wrap|checked] [--interface DIR [--verify]]
  grail check [FILE.grl] [--json] [--deny-warnings]   type-check without building
  grail check --report effects[:EFFECT:FUNCTION] trace inferred effects or worst-first offending paths
  grail check --report inputs[:FUNCTION]   trace host inputs from the entry or a named function
  grail check --watch [--json] [--interval MS] [--debounce MS]   re-check on every change
  grail build --watch [--json] [--interval MS] [--debounce MS]   re-build on every change
  grail check --diagnostics-json FILE   diagnostics as JSON records, nothing printed
  grail check --interface DIR       write one checked interface per module
  grail check --interface DIR --verify   refuse an interface that disagrees with its sources
  grail edit FILE.grl [--base ROOT --decl KEY --version V --with NEW [--dry-run]]   conditional edit with a receipt
  grail debug lines|info BINARY     print DWARF line rows or .debug_info
  grail cache prune [--keep N]       drop cache entries no build used in the last N (10)
  grail cache clear                  empty the build cache
  grail cache warm [--target T]      check and build the standard library into the cache
  grail explain CODE                 what an error code means (error[E0004])
  grail guide [CARD|all]             short built-in cards for core Grail features
  grail doc [--out DIR] [FILES|DIRS] reference documentation: HTML per module + index.json
  grail lsp                         start the Grail language server on stdio
  grail bindgen HEADER.h -o OUT.grl  import a C header as extern "C" declarations [-I DIR] [-l LIB]
  grail profile [--rate N] [--out FILE] -- PROGRAM [ARGS]   sampling profile
  grail run [FILE.grl] [-- ARGS...]
  grail run --reload [FILE.grl] [-- ARGS...]   rebuild on change and hand state to the new build
  grail test [FILES or DIRS] [--json] [--affected] [--reuse] [--module-root DIR] [--filter TEXT] [--list] [--shard i/n] [--jobs N] [--fail-fast]
             [--schedule SEED [--schedule-steps N] [--schedule-trace PATH | --schedule-replay PATH]]   seeded task schedule
                                    compile and run tests/ (in the Grail tree: the regression corpus)
  grail fmt [--check] [--migrate] [--json] [FILES or DIRS]    --json previews without writing, --migrate applies token migrations without layout
  grail sim FILE.grl [--steps N] [--traces M] [--seed S]   native state-machine simulator
  grail verify --lean [--veil] FILE.grl [-o OUT.lean]      export Lean 4 / Veil verification module
  grail new NAME                    create a project (grail.toml, src/, tests/)
  grail add NAME[@REQ]              add a registry dependency (resolves and locks it)
  grail add --path DIR              add a path dependency
  grail add --git URL [--rev R]     add a git dependency (--rev, --tag or --branch)
  grail remove NAME                 drop a dependency and re-resolve
  grail update [NAME...]            re-resolve, then fetch what the lock names
  grail fetch [--force]             make the store hold exactly what grail.lock says
  grail tree                        print the resolved dependency graph
  (--offline works on add, update and fetch: no git or curl is run)
  grail iface dump FILE        render the typed records one interface carries
  grail iface roundtrip FILE   read it back, write it again, compare byte for byte
  grail iface diff OLD NEW [--json]  compare two interfaces; exit 1 on a breaking effect/API change
  grail [--target T] [--overflow=checked] OUT.s ENTRY.grl MODULE.grl...  (compiler)
````

- `agents.md`: `rg -n -i` query `^#` → 1,9,20,38,71,82,90,100
- `agents.md`: lines 20–81
- `stdlib.md`: `rg -n -i` query `tcp|\blisten(er)?\b|http|\baccept\b|socket` → rg: /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/stdlib.md: IO error for operation on /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/stdlib.md: No such file or directory (os error 2)
- `concurrency.md`: `rg -n -i` query `tcp|\blisten(er)?\b|http|\baccept\b|socket` → rg: /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/concurrency.md: IO error for operation on /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/concurrency.md: No such file or directory (os error 2)
- `reference.md`: `rg -n -i` query `tcp|\blisten(er)?\b|http|\baccept\b|socket` → 213,235,363,373,381,870,871,873,874,875,876,1124,1145,1394,1396,1397,1410,1416,1418,1419,1420,1425,1440,1450,1493,1494,1694,1732
- `ffi.md`: `rg -n -i` query `tcp|\blisten(er)?\b|http|\baccept\b|socket` → 458,753
- `authority.md`: `rg -n -i` query `tcp|\blisten(er)?\b|http|\baccept\b|socket` → 34,55,56,57,58,59,60,61,62,64,65,67,68,71,216,220
- `performance.md`: `rg -n -i` query `tcp|\blisten(er)?\b|http|\baccept\b|socket` → rg: /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/performance.md: IO error for operation on /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/performance.md: No such file or directory (os error 2)
- Expand exact `docs/book/*.md` glob (nullglob): count 0
- `agents.md`: lines 1–19
- `reference.md`: lines 1340–1453
- `reference.md`: `rg -n -i` query `stdout|println|flush|print\(|^## |task_scope` → 17,34,78,107,120,126,340,346,426,432,588,594,711,763,808,814,933,940,943,949,1056,1062,1240,1246,1299,1313,1339,1343,1358,1375,1393,1403,1518,1527,1533,1598,1635,1641
- `reference.md`: lines 115–124
- `reference.md`: lines 172–226
- `reference.md`: lines 431–484
- `reference.md`: lines 689–719
- `reference.md`: lines 949–1008
- `reference.md`: lines 1514–1530
- `reference.md`: lines 161–171
- `reference.md`: lines 347–364
- `reference.md`: lines 486–532
- `reference.md`: lines 582–591
- `reference.md`: lines 1016–1059
- `reference.md`: `rg -n -i` query `equal(ity)?|if (let|Some|Ok)|while (let|Some|Ok)|\[\.\..+\]|\[.+\.\.\]` → 173,184,203,358,380,491,493,519,578,659,759,1075,1076,1581,1665
- `reference.md`: lines 542–554
- `reference.md`: lines 866–897
- `reference.md`: lines 1641–1653
- `reference.md`: `rg -n -i` query `\\r|defer |fn main\(\) ->` → 41,55,103,104,105,553,555,888,982

### check-01

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check main.grl --deny-warnings
```

Exit 1. Input: `main.grl` (snapshot `check-01.src`). 

```text
use ip;
use socket;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) {
    request := line.strip_suffix(b" HTTP/1.1") ?? b"";
    (target, _) := request.split_once(b"?") ?? (request, b"");
    if target == b"GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix(b"GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == b"POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if buf[start..used].find(b"\r\n\r\n").is_some() {
            (line, _) := buf[..used].split_once(b"\r\n") ?? return;
            route(&stream, listener, line);
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
```


Combined output, verbatim:

````text
error[E0002]: `[u8]` has no method `strip_suffix`
  --> main.grl:12:21
   |
12 |     request := line.strip_suffix(b" HTTP/1.1") ?? b"";
   |                     ^^^^^^^^^^^^
    Checking [10/17] clone
    Checking [11/17] vecs
    Checking [12/17] strings
    Checking [13/17] hash
    Checking [14/17] io
    Checking [15/17] ip
    Checking [16/17] socket
    Checking [17/17] main
      Failed main in 0.11s
````


### explain-e0002

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail explain E0002
```

Exit 0. 

Combined output, verbatim:

````text
E0002: unknown function

A call names a function that is not declared, in this module or in the module the call
qualifies it with.

    println(lenght(v));      // the function is `len`, a method: v.len()

Check the spelling and the receiver (`text.split(",")`, not `split(text, ",")`), and that the
module of a free function is named by a `use` and passed to the build.
````

- `reference.md`: `rg -n -i` query `strip_suffix|split_once|strip_prefix|\bstrings\b` → 105,106,107,205,214,215,216,221,222,223,512,621,762,1097,1670,1691
- `reference.md`: lines 616–626
- `reference.md`: lines 1668–1686

### check-02

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check main.grl --deny-warnings
```

Exit 1. Input: `main.grl` (snapshot `check-02.src`). 

```text
use ip;
use socket;
use strings;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) {
    request := line.strip_suffix(b" HTTP/1.1") ?? b"";
    (target, _) := request.split_once(b"?") ?? (request, b"");
    if target == b"GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix(b"GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == b"POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if buf[start..used].find(b"\r\n\r\n").is_some() {
            (line, _) := buf[..used].split_once(b"\r\n") ?? return;
            route(&stream, listener, line);
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
```


Combined output, verbatim:

````text
error[E0002]: `[u8]` has no method `strip_suffix`
  --> main.grl:13:21
   |
13 |     request := line.strip_suffix(b" HTTP/1.1") ?? b"";
   |                     ^^^^^^^^^^^^
    Checking [10/17] float
    Checking [11/17] iter
    Checking [12/17] hash
    Checking [13/17] io
    Checking [14/17] ip
    Checking [16/17] socket
    Checking [17/17] main
      Failed main in 0.11s
````


### check-03

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check main.grl --deny-warnings
```

Exit 0. Input: `main.grl` (snapshot `check-03.src`). 

```text
use ip;
use socket;
use strings;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) {
    text := strings::validate(line) ?? "";
    request := text.strip_suffix(" HTTP/1.1") ?? "";
    (target, _) := request.split_once("?") ?? (request, "");
    if target == "GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix("GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == "POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if buf[start..used].find(b"\r\n\r\n").is_some() {
            (line, _) := buf[..used].split_once(b"\r\n") ?? return;
            route(&stream, listener, line);
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
```


Combined output, verbatim:

````text
    Checking [17/17] main
    Finished check in 0.10s (16 cached, 1 checked)
ok
````


### build-03

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build main.grl -o /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server
```

Exit 0. Input: `main.grl` (snapshot `build-03.src`). 

```text
use ip;
use socket;
use strings;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) {
    text := strings::validate(line) ?? "";
    request := text.strip_suffix(" HTTP/1.1") ?? "";
    (target, _) := request.split_once("?") ?? (request, "");
    if target == "GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix("GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == "POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if buf[start..used].find(b"\r\n\r\n").is_some() {
            (line, _) := buf[..used].split_once(b"\r\n") ?? return;
            route(&stream, listener, line);
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
```


Combined output, verbatim:

````text
   Compiling [ 7/17] clone
   Compiling [ 8/17] errs
   Compiling [ 9/17] vecs
   Compiling [10/17] float
   Compiling [11/17] iter
   Compiling [12/17] hash
   Compiling [13/17] io
   Compiling [14/17] ip
   Compiling [15/17] strings
   Compiling [16/17] socket
   Compiling [17/17] main
     Linking server (17 modules)
    Finished server in 0.91s (6 cached, 11 compiled)
````


### smoke-03

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/smoke.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server
```

Exit 0. 

Combined output, verbatim:

````text
b'LISTEN 38523\n'
b'GET /health' b'HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok'
b'GET /echo/Hello' b'HTTP/1.1 200 OK\r\nContent-Length: 5\r\nConnection: close\r\n\r\nHello'
b'GET /missing' b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found'
b'POST /shutdown' b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye'
process (b'', b'') rc 0
````


### verify-03

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/verify.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 39327
health, echo (empty, nested, escaped, UTF-8, 30kB), query, close and 9 negative routes OK
byte-split request and incomplete EOF OK
256 requests (24 threads) completed with 12 incomplete clients in 0.030s
after bye: refusal while alive; all 12 pre-shutdown requests completed OK
clean exit 0; no further output
````


### edge-03

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/edge.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 41473
health after early reader disconnects OK
shutdown with body in single send OK
clean exit 0; no further output
server ready via stdout: LISTEN 36303
early response to POST before body sent
shutdown with late body OK
clean exit 0; no further output
````


### suffix-repro

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/suffix.grl --deny-warnings
```

Exit 1. Input: `/home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/suffix.grl` (snapshot `suffix-repro.src`). 

```text
fn main() {
    line: &[u8] = b"url HTTP/1.1";
    if Some(path) := line.strip_suffix(b" HTTP/1.1") {
        println(f"{path.len()}");
    }
}
```


Combined output, verbatim:

````text
error[E0002]: `[u8]` has no method `strip_suffix`
 --> /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/suffix.grl:3:27
  |
3 |     if Some(path) := line.strip_suffix(b" HTTP/1.1") {
  |                           ^^^^^^^^^^^^
    Checking [13/13] main
      Failed main in 0.16s
````


### payload-03

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/payload.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server
```

Exit 1. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 33681
cleanup: (b'', b'') status -9 test killed? True
Traceback (most recent call last):
  File "/home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/payload.py", line 46, in <module>
    req(addr,b'POST /unknown',b'not found',b'404 Not Found',headers=b'ContenT-LeNgTh: 90000\r\n',content=b'q'*90000)
    ~~~^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/payload.py", line 38, in req
    check(s,body,status)
    ~~~~~^^^^^^^^^^^^^^^
  File "/home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/payload.py", line 30, in check
    wire = f.read() # require actual EOF, not only a complete body
  File "/usr/lib/python3.14/socket.py", line 729, in readinto
    return self._sock.recv_into(b)
           ~~~~~~~~~~~~~~~~~~~~^^^
ConnectionResetError: [Errno 104] Connection reset by peer
````

- `reference.md`: `rg -n -i` query `ascii|case_insens|lowercase|lower\(` → 40,103,104,226,228,229,633,833
- `reference.md`: lines 221–230

### check-04

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check main.grl --deny-warnings
```

Exit 0. Input: `main.grl` (snapshot `check-04.src`). 

```text
use ip;
use socket;
use strings;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

// Consume a fixed-length payload before closing, including when it arrives
// separately from the headers. The routes themselves need none of its bytes.
fn drain_body(stream: &mut socket::Stream, headers: &str, buffered: u64) -> bool {
    mut length := 0;
    mut expect := false;
    for field in headers.lines() {
        if Some((name, value)) := field.split_once(":") {
            key := name.to_ascii_lower();
            if key == "content-length" {
                length = value.trim().parse_u64() ?? return false;
            } else if key == "expect" {
                expect = value.trim().to_ascii_lower() == "100-continue";
            }
        }
    }
    if length <= buffered {
        return true;
    }
    if expect {
        stream.write_all("HTTP/1.1 100 Continue\r\n\r\n").ignore();
    }
    mut remaining := length - buffered;
    mut chunk := []u8[0; 8192];
    while remaining > 0 {
        size := remaining.min(chunk.len());
        n := stream.read(&mut chunk[..size], 5000) ?? return false;
        if n == 0 {
            return false;
        }
        remaining -= n;
    }
    true
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &str) {
    request := line.strip_suffix(" HTTP/1.1") ?? "";
    (target, _) := request.split_once("?") ?? (request, "");
    if target == "GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix("GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == "POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if Some(offset) := buf[start..used].find(b"\r\n\r\n") {
            end := start + offset;
            head := strings::validate(&buf[..end]) ?? return;
            (line, headers) := head.split_once("\r\n") ?? (head, "");
            if drain_body(&mut stream, headers, used - end - 4) {
                route(&stream, listener, line);
            }
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
```


Combined output, verbatim:

````text
    Checking [17/17] main
    Finished check in 0.04s (16 cached, 1 checked)
ok
````


### build-04

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build main.grl -o /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server04
```

Exit 0. Input: `main.grl` (snapshot `build-04.src`). 

```text
use ip;
use socket;
use strings;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

// Consume a fixed-length payload before closing, including when it arrives
// separately from the headers. The routes themselves need none of its bytes.
fn drain_body(stream: &mut socket::Stream, headers: &str, buffered: u64) -> bool {
    mut length := 0;
    mut expect := false;
    for field in headers.lines() {
        if Some((name, value)) := field.split_once(":") {
            key := name.to_ascii_lower();
            if key == "content-length" {
                length = value.trim().parse_u64() ?? return false;
            } else if key == "expect" {
                expect = value.trim().to_ascii_lower() == "100-continue";
            }
        }
    }
    if length <= buffered {
        return true;
    }
    if expect {
        stream.write_all("HTTP/1.1 100 Continue\r\n\r\n").ignore();
    }
    mut remaining := length - buffered;
    mut chunk := []u8[0; 8192];
    while remaining > 0 {
        size := remaining.min(chunk.len());
        n := stream.read(&mut chunk[..size], 5000) ?? return false;
        if n == 0 {
            return false;
        }
        remaining -= n;
    }
    true
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &str) {
    request := line.strip_suffix(" HTTP/1.1") ?? "";
    (target, _) := request.split_once("?") ?? (request, "");
    if target == "GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix("GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == "POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if Some(offset) := buf[start..used].find(b"\r\n\r\n") {
            end := start + offset;
            head := strings::validate(&buf[..end]) ?? return;
            (line, headers) := head.split_once("\r\n") ?? (head, "");
            if drain_body(&mut stream, headers, used - end - 4) {
                route(&stream, listener, line);
            }
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
```


Combined output, verbatim:

````text
   Compiling [17/17] main
     Linking server04 (17 modules)
    Finished server04 in 0.13s (16 cached, 1 compiled)
````


### payload-04

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/payload.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server04
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 34853
90kB fixed body clean EOF
clean exit 0; no further output
````


### edge-04

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/edge.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server04
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 36931
health after early reader disconnects OK
shutdown with body in single send OK
clean exit 0; no further output
server ready via stdout: LISTEN 36449
shutdown with late body OK
clean exit 0; no further output
````


### verify-04

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/verify.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server04
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 35599
health, echo (empty, nested, escaped, UTF-8, 30kB), query, close and 9 negative routes OK
byte-split request and incomplete EOF OK
256 requests (24 threads) completed with 12 incomplete clients in 0.025s
after bye: refusal while alive; all 12 pre-shutdown requests completed OK
clean exit 0; no further output
````


### fmt-check-04

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail fmt --check main.grl
```

Exit 0. Input: `main.grl` (snapshot `fmt-check-04.src`). No output.


### cleanup-04

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/cleanup.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server04
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 38995
768 serial health requests with RLIMIT_NOFILE=96 OK
EOF before declared length did not trigger shutdown
oversized header handled without abort
100-continue then 30001 binary bytes OK
two in-flight shutdown requests completed OK
clean exit 0; no further output
````


### release-04

```bash
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build main.grl --release -o /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server-release
```

Exit 0. Input: `main.grl` (snapshot `release-04.src`). 

```text
use ip;
use socket;
use strings;

fn respond(stream: &socket::Stream, status: &str, body: &[u8]) {
    head := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(&head) ?? false {
        stream.write_all(body).ignore();
    }
}

// Consume a fixed-length payload before closing, including when it arrives
// separately from the headers. The routes themselves need none of its bytes.
fn drain_body(stream: &mut socket::Stream, headers: &str, buffered: u64) -> bool {
    mut length := 0;
    mut expect := false;
    for field in headers.lines() {
        if Some((name, value)) := field.split_once(":") {
            key := name.to_ascii_lower();
            if key == "content-length" {
                length = value.trim().parse_u64() ?? return false;
            } else if key == "expect" {
                expect = value.trim().to_ascii_lower() == "100-continue";
            }
        }
    }
    if length <= buffered {
        return true;
    }
    if expect {
        stream.write_all("HTTP/1.1 100 Continue\r\n\r\n").ignore();
    }
    mut remaining := length - buffered;
    mut chunk := []u8[0; 8192];
    while remaining > 0 {
        size := remaining.min(chunk.len());
        n := stream.read(&mut chunk[..size], 5000) ?? return false;
        if n == 0 {
            return false;
        }
        remaining -= n;
    }
    true
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &str) {
    request := line.strip_suffix(" HTTP/1.1") ?? "";
    (target, _) := request.split_once("?") ?? (request, "");
    if target == "GET /health" {
        respond(stream, "200 OK", b"ok");
    } else if Some(msg) := target.strip_prefix("GET /echo/") {
        respond(stream, "200 OK", msg);
    } else if target == "POST /shutdown" {
        // Wake accept without cancelling the other handlers.
        listener.shutdown().ignore();
        respond(stream, "200 OK", b"bye");
    } else {
        respond(stream, "404 Not Found", b"not found");
    }
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) {
    defer stream.close().ignore();
    mut buf := []u8[0; 32768];
    mut used := 0;
    while used < buf.len() {
        count := stream.read(&mut buf[used..], 5000) ?? return;
        if count == 0 {
            return;
        }
        // A header terminator can straddle two reads.
        start := used.saturating_sub(3);
        used += count;
        if Some(offset) := buf[start..used].find(b"\r\n\r\n") {
            end := start + offset;
            head := strings::validate(&buf[..end]) ?? return;
            (line, headers) := head.split_once("\r\n") ?? (head, "");
            if drain_body(&mut stream, headers, used - end - 4) {
                route(&stream, listener, line);
            }
            return;
        }
    }
    respond(&stream, "431 Request Header Fields Too Large", b"headers too large");
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").context("invalid loopback address")?;
    listener := socket::bind(&addr, 0, false).context("bind loopback")?;
    println(f"LISTEN {listener.port()}");
    task_scope(|scope| {
        loop {
            stream := listener.accept(0) ?? break;
            scope.spawn([move stream] || handle(stream, &listener));
        }
    });
    listener.close().ignore();
}
```


Combined output, verbatim:

````text
   Compiling [ 7/17] clone
   Compiling [ 8/17] errs
   Compiling [ 9/17] vecs
   Compiling [10/17] float
   Compiling [11/17] iter
   Compiling [12/17] hash
   Compiling [13/17] io
   Compiling [14/17] ip
   Compiling [15/17] strings
   Compiling [16/17] socket
   Compiling [17/17] main
     Linking server-release (17 modules)
    Finished server-release in 3.31s (6 cached, 11 compiled)
````


### verify-release

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/verify.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server-release
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 41435
health, echo (empty, nested, escaped, UTF-8, 30kB), query, close and 9 negative routes OK
byte-split request and incomplete EOF OK
256 requests (24 threads) completed with 12 incomplete clients in 0.035s
after bye: refusal while alive; all 12 pre-shutdown requests completed OK
clean exit 0; no further output
````


### cleanup-release

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/cleanup.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server-release
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 44859
768 serial health requests with RLIMIT_NOFILE=96 OK
EOF before declared length did not trigger shutdown
oversized header handled without abort
100-continue then 30001 binary bytes OK
two in-flight shutdown requests completed OK
clean exit 0; no further output
````


### payload-release

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/payload.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server-release
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 37669
90kB fixed body clean EOF
clean exit 0; no further output
````


### edge-release

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/edge.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server-release
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 35141
health after early reader disconnects OK
shutdown with body in single send OK
clean exit 0; no further output
server ready via stdout: LISTEN 32805
shutdown with late body OK
clean exit 0; no further output
````


### idle-release

```bash
python3 -B /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/idle.py /home/shulgin/grail/.work/p9-astra-t20/http_server/.tmp/server-release
```

Exit 0. 

Combined output, verbatim:

````text
server ready via stdout: LISTEN 40805
incomplete idle request clean EOF after 5.001s
clean exit 0; no further output
````


## Reproduction clients

These files were executed on the peer, not used as part of the server. They use the binary path from the command log.

### smoke.py

```python
import re, select, socket, subprocess, sys
p = subprocess.Popen([sys.argv[1]], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
try:
    assert select.select([p.stdout],[],[],3)[0], 'no ready signal'
    line = p.stdout.readline()
    print(line)
    port = int(re.fullmatch(rb'LISTEN ([0-9]+)\n',line)[1]); assert port > 0
    for path in [b'GET /health',b'GET /echo/Hello',b'GET /missing',b'POST /shutdown']:
        with socket.create_connection(('127.0.0.1',port),timeout=2) as s:
            s.sendall(path+b' HTTP/1.1\r\nHost: localhost\r\nContent-Length: 0\r\n\r\n')
            print(path, s.makefile('rb').read())
    p.wait(2)
finally:
    if p.poll() is None: p.kill()
    print('process',p.communicate(),'rc',p.returncode)
    assert p.returncode==0
```

### verify.py

```python
import concurrent.futures as cf
from contextlib import contextmanager, ExitStack
import re, select, socket, struct, subprocess, sys, time

@contextmanager
def server():
    p = subprocess.Popen([sys.argv[1]], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        assert select.select([p.stdout], [], [], 4)[0], 'stdout blocked'
        line = p.stdout.readline()
        m = re.fullmatch(rb'LISTEN ([1-9]\d*)\n',line)
        assert m, line
        addr = ('127.0.0.1', int(m[1]))
        print('server ready via stdout:',line.decode().strip(),flush=True)
        yield addr, p
        assert p.wait(3)==0
        assert p.communicate()==(b'',b'')
        print('clean exit 0; no further output')
    except BaseException:
        killed = p.poll() is None
        if killed: p.kill()
        print('cleanup:',p.communicate(),'status',p.returncode,'test killed?',killed)
        raise

def connect(addr):
    return socket.create_connection(addr,timeout=3)

def check(s, body, status=b'200 OK'):
    with s.makefile('rb') as f:
        wire = f.read() # require actual EOF, not only a complete body
    expected = (b'HTTP/1.1 '+status+b'\r\nContent-Length: '+str(len(body)).encode()
                +b'\r\nConnection: close\r\n\r\n'+body)
    assert wire == expected, (len(wire), wire[:130], len(expected), expected[:130])

def req(addr, path, body, status=b'200 OK', headers=b'', content=b''):
    with connect(addr) as s:
        s.sendall(path+b' HTTP/1.1\r\nHost: localhost\r\n'+headers+b'\r\n'+content)
        check(s,body,status)

def refuse(addr):
    try:
        with connect(addr): raise AssertionError('still listening after bye')
    except ConnectionRefusedError: pass

notfound = b'404 Not Found'
with server() as (addr, p), ExitStack() as stack:
    req(addr,b'GET /health',b'ok')
    for msg in [b'',b'hello',b'a/b/123',b'100%25', 'é🚀'.encode(), b'z'*30000]:
        req(addr,b'GET /echo/'+msg,msg)
    for path in [b'GET /', b'GET /healthz', b'GET /echo',b'DELETE /echo/a', b'POST /health',b'GET /shutdown',b'POST /shutdown/no',b'PUT /',b'GET /missing']:
        req(addr,path,b'not found',notfound)
    req(addr,b'GET /echo/item?key=v',b'item')
    req(addr,b'GET /health',b'ok',headers=b'Connection: keep-alive\r\n')
    print('health, echo (empty, nested, escaped, UTF-8, 30kB), query, close and 9 negative routes OK')
    with connect(addr) as s:
        for b in b'GET /echo/fragments HTTP/1.1\r\nHost: local\r\n\r\n':
            s.sendall(bytes([b])); time.sleep(.001)
        check(s,b'fragments')
    with connect(addr) as s:
        s.sendall(b'GET /echo/too-early HTTP/1.1\r\nHost:')
        s.shutdown(socket.SHUT_WR)
        assert s.recv(1)==b''
    print('byte-split request and incomplete EOF OK')
    # Hold requests at different header boundaries, then wait for later connections.
    pauses = [stack.enter_context(connect(addr)) for _ in range(12)]
    for i,s in enumerate(pauses):
        s.sendall(b'GET /echo/drain-%d HTTP/1.1\r\nHost: test\r\n\r'%i)
    def one(i):
        msg = b'parallel-%d'%i
        req(addr,b'GET /echo/'+msg,msg)
    start=time.monotonic()
    with cf.ThreadPoolExecutor(24) as pool: list(pool.map(one,range(256)))
    assert not select.select(pauses,[],[],0)[0]
    print('256 requests (24 threads) completed with 12 incomplete clients in %.3fs'%(time.monotonic()-start))
    req(addr,b'POST /shutdown',b'bye',headers=b'Content-Length: 0\r\n')
    assert p.poll() is None
    refuse(addr)
    for i,s in enumerate(pauses):
        s.sendall(b'\n'); check(s,b'drain-%d'%i)
    print('after bye: refusal while alive; all 12 pre-shutdown requests completed OK')
refuse(addr)
```

### edge.py

```python
import concurrent.futures as cf
from contextlib import contextmanager, ExitStack
import re, select, socket, struct, subprocess, sys, time

@contextmanager
def server():
    p = subprocess.Popen([sys.argv[1]], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        assert select.select([p.stdout], [], [], 4)[0], 'stdout blocked'
        line = p.stdout.readline()
        m = re.fullmatch(rb'LISTEN ([1-9]\d*)\n',line)
        assert m, line
        addr = ('127.0.0.1', int(m[1]))
        print('server ready via stdout:',line.decode().strip(),flush=True)
        yield addr, p
        assert p.wait(3)==0
        assert p.communicate()==(b'',b'')
        print('clean exit 0; no further output')
    except BaseException:
        killed = p.poll() is None
        if killed: p.kill()
        print('cleanup:',p.communicate(),'status',p.returncode,'test killed?',killed)
        raise

def connect(addr):
    return socket.create_connection(addr,timeout=3)

def check(s, body, status=b'200 OK'):
    with s.makefile('rb') as f:
        wire = f.read() # require actual EOF, not only a complete body
    expected = (b'HTTP/1.1 '+status+b'\r\nContent-Length: '+str(len(body)).encode()
                +b'\r\nConnection: close\r\n\r\n'+body)
    assert wire == expected, (len(wire), wire[:130], len(expected), expected[:130])

def req(addr, path, body, status=b'200 OK', headers=b'', content=b''):
    with connect(addr) as s:
        s.sendall(path+b' HTTP/1.1\r\nHost: localhost\r\n'+headers+b'\r\n'+content)
        check(s,body,status)

def refuse(addr):
    try:
        with connect(addr): raise AssertionError('still listening after bye')
    except ConnectionRefusedError: pass

with server() as (addr,p):
    for i in range(32):
        with connect(addr) as s:
            if i%2: s.setsockopt(socket.SOL_SOCKET,socket.SO_LINGER,struct.pack('ii',1,0))
            s.sendall(b'GET /echo/'+b'X'*16384+b' HTTP/1.1\r\nHost: local\r\n\r\n')
    req(addr,b'GET /health',b'ok')
    print('health after early reader disconnects OK')
    req(addr,b'POST /shutdown',b'bye',headers=b'content-length: 3\r\n',content=b'end')
    print('shutdown with body in single send OK')
with server() as (addr,p):
    with connect(addr) as s:
        s.sendall(b'POST /shutdown HTTP/1.1\r\nHost: localhost\r\nContent-Length: 50000\r\n\r\n')
        if select.select([s],[],[],.08)[0]: print('early response to POST before body sent')
        s.sendall(b'x'*50000)
        check(s,b'bye')
        print('shutdown with late body OK')
```

### payload.py

```python
import concurrent.futures as cf
from contextlib import contextmanager, ExitStack
import re, select, socket, struct, subprocess, sys, time

@contextmanager
def server():
    p = subprocess.Popen([sys.argv[1]], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        assert select.select([p.stdout], [], [], 4)[0], 'stdout blocked'
        line = p.stdout.readline()
        m = re.fullmatch(rb'LISTEN ([1-9]\d*)\n',line)
        assert m, line
        addr = ('127.0.0.1', int(m[1]))
        print('server ready via stdout:',line.decode().strip(),flush=True)
        yield addr, p
        assert p.wait(3)==0
        assert p.communicate()==(b'',b'')
        print('clean exit 0; no further output')
    except BaseException:
        killed = p.poll() is None
        if killed: p.kill()
        print('cleanup:',p.communicate(),'status',p.returncode,'test killed?',killed)
        raise

def connect(addr):
    return socket.create_connection(addr,timeout=3)

def check(s, body, status=b'200 OK'):
    with s.makefile('rb') as f:
        wire = f.read() # require actual EOF, not only a complete body
    expected = (b'HTTP/1.1 '+status+b'\r\nContent-Length: '+str(len(body)).encode()
                +b'\r\nConnection: close\r\n\r\n'+body)
    assert wire == expected, (len(wire), wire[:130], len(expected), expected[:130])

def req(addr, path, body, status=b'200 OK', headers=b'', content=b''):
    with connect(addr) as s:
        s.sendall(path+b' HTTP/1.1\r\nHost: localhost\r\n'+headers+b'\r\n'+content)
        check(s,body,status)

def refuse(addr):
    try:
        with connect(addr): raise AssertionError('still listening after bye')
    except ConnectionRefusedError: pass

with server() as (addr,p):
    req(addr,b'POST /unknown',b'not found',b'404 Not Found',headers=b'ContenT-LeNgTh: 90000\r\n',content=b'q'*90000)
    print('90kB fixed body clean EOF')
    req(addr,b'POST /shutdown',b'bye')
```

### cleanup.py

```python
import concurrent.futures as cf
from contextlib import contextmanager, ExitStack
import re, select, socket, struct, subprocess, sys, time

@contextmanager
def server():
    p = subprocess.Popen([sys.argv[1]], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        assert select.select([p.stdout], [], [], 4)[0], 'stdout blocked'
        line = p.stdout.readline()
        m = re.fullmatch(rb'LISTEN ([1-9]\d*)\n',line)
        assert m, line
        addr = ('127.0.0.1', int(m[1]))
        print('server ready via stdout:',line.decode().strip(),flush=True)
        yield addr, p
        assert p.wait(3)==0
        assert p.communicate()==(b'',b'')
        print('clean exit 0; no further output')
    except BaseException:
        killed = p.poll() is None
        if killed: p.kill()
        print('cleanup:',p.communicate(),'status',p.returncode,'test killed?',killed)
        raise

def connect(addr):
    return socket.create_connection(addr,timeout=3)

def check(s, body, status=b'200 OK'):
    with s.makefile('rb') as f:
        wire = f.read() # require actual EOF, not only a complete body
    expected = (b'HTTP/1.1 '+status+b'\r\nContent-Length: '+str(len(body)).encode()
                +b'\r\nConnection: close\r\n\r\n'+body)
    assert wire == expected, (len(wire), wire[:130], len(expected), expected[:130])

def req(addr, path, body, status=b'200 OK', headers=b'', content=b''):
    with connect(addr) as s:
        s.sendall(path+b' HTTP/1.1\r\nHost: localhost\r\n'+headers+b'\r\n'+content)
        check(s,body,status)

def refuse(addr):
    try:
        with connect(addr): raise AssertionError('still listening after bye')
    except ConnectionRefusedError: pass

# Restrict descriptor budget only for this test and child. No /proc inspection.
import resource
limit = resource.getrlimit(resource.RLIMIT_NOFILE)
resource.setrlimit(resource.RLIMIT_NOFILE,(96,limit[1]))
with server() as (addr,p):
    for _ in range(768): req(addr,b'GET /health',b'ok')
    print('768 serial health requests with RLIMIT_NOFILE=96 OK')
    with connect(addr) as s:
        s.sendall(b'POST /shutdown HTTP/1.1\r\nHost: local\r\nContent-Length: 9\r\n\r\nshort')
        s.shutdown(socket.SHUT_WR)
        assert s.recv(1)==b''
    req(addr,b'GET /health',b'ok')
    print('EOF before declared length did not trigger shutdown')
    with connect(addr) as s:
        s.sendall(b'GET /health HTTP/1.1\r\nX-Long: '+b'a'*(32768-len(b'GET /health HTTP/1.1\r\nX-Long: ')))
        check(s,b'headers too large',b'431 Request Header Fields Too Large')
    print('oversized header handled without abort')
    with connect(addr) as s:
        s.sendall(b'POST /unknown HTTP/1.1\r\nHost: test\r\nContent-Length: 30001\r\nExpect: 100-continue\r\n\r\n')
        interim = b'HTTP/1.1 100 Continue\r\n\r\n'
        assert s.recv(len(interim),socket.MSG_WAITALL) == interim
        s.sendall(bytes(30001))
        check(s,b'not found',b'404 Not Found')
    print('100-continue then 30001 binary bytes OK')
    with connect(addr) as a, connect(addr) as b:
        for s in (a,b): s.sendall(b'POST /shutdown HTTP/1.1\r\nHost: localhost\r\nContent-Length: 1\r\n\r\n')
        req(addr,b'GET /health',b'ok')
        a.sendall(b'1'); check(a,b'bye'); refuse(addr)
        b.sendall(b'2'); check(b,b'bye')
    print('two in-flight shutdown requests completed OK')
```

### idle.py

```python
import concurrent.futures as cf
from contextlib import contextmanager, ExitStack
import re, select, socket, struct, subprocess, sys, time

@contextmanager
def server():
    p = subprocess.Popen([sys.argv[1]], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        assert select.select([p.stdout], [], [], 4)[0], 'stdout blocked'
        line = p.stdout.readline()
        m = re.fullmatch(rb'LISTEN ([1-9]\d*)\n',line)
        assert m, line
        addr = ('127.0.0.1', int(m[1]))
        print('server ready via stdout:',line.decode().strip(),flush=True)
        yield addr, p
        assert p.wait(3)==0
        assert p.communicate()==(b'',b'')
        print('clean exit 0; no further output')
    except BaseException:
        killed = p.poll() is None
        if killed: p.kill()
        print('cleanup:',p.communicate(),'status',p.returncode,'test killed?',killed)
        raise

def connect(addr):
    return socket.create_connection(addr,timeout=3)

def check(s, body, status=b'200 OK'):
    with s.makefile('rb') as f:
        wire = f.read() # require actual EOF, not only a complete body
    expected = (b'HTTP/1.1 '+status+b'\r\nContent-Length: '+str(len(body)).encode()
                +b'\r\nConnection: close\r\n\r\n'+body)
    assert wire == expected, (len(wire), wire[:130], len(expected), expected[:130])

def req(addr, path, body, status=b'200 OK', headers=b'', content=b''):
    with connect(addr) as s:
        s.sendall(path+b' HTTP/1.1\r\nHost: localhost\r\n'+headers+b'\r\n'+content)
        check(s,body,status)

def refuse(addr):
    try:
        with connect(addr): raise AssertionError('still listening after bye')
    except ConnectionRefusedError: pass

with server() as (addr,p):
    with connect(addr) as s:
        start=time.monotonic()
        s.settimeout(8)
        s.sendall(b'GET /echo/idle HTTP/1.1\r\nHost: local')
        req(addr,b'GET /health',b'ok')
        req(addr,b'POST /shutdown',b'bye',headers=b'Content-Length: 0\r\n')
        refuse(addr)
        assert p.poll() is None
        assert s.recv(1)==b''
        print('incomplete idle request clean EOF after %.3fs'%(time.monotonic()-start))
```
````````

### `generic_btree` · final reply

````````markdown
**PASS.** Implemented the standalone, minimum-degree-2 generic B-Tree in `main.grl`. Both required instantiations and all requested self-tests pass.

Normal and release builds both exited 0 with empty stderr and exactly:

```text
OK u64=50 str=10 sorted=true
```

**Findings:**
- Natural `<` and `==` comparisons worked directly on `K: order::Ord`, without workarounds.
- Additional structural tests passed for 1,024 numeric keys in three insertion orders and 256 owned string keys.
- No compiler warnings, semantic errors, or runtime bugs were encountered.
- Two permitted documentation locations were missing. The formatter requested one cosmetic spacing change, which was applied and verified.

The workspace contains only `main.grl`. No commits, tracked-file changes, or changelog edits were made.

**Full report**, including every lookup, compiler transcript, source revision, and verification result:

`/home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/tester-report.md`
````````

### `frozen/generic_btree/tester-report.md`

````````markdown
# Independent Grail newcomer test: generic in-memory B-tree

**Result: PASS.** The workspace submission is the standalone `main.grl`. Both the normal build (R10–R11) and the release build (R14–R15) exited 0, with empty program stderr and exactly this line, including a single trailing LF, on program stdout:

```text
OK u64=50 str=10 sorted=true
```

The first implementation already checked, built and ran correctly (R02–R04). No compiler errors or warnings; the only nonzero Grail command was a formatting check (R05). The final file passed `fmt --check` and `check --deny-warnings`. All commands, source revisions, exit statuses and both output streams from the compiler, formatter and binaries are recorded below, including the first `--help` and the unsuccessful format check.

## Approach and evidence

- Order 4, minimum degree 2. A node owns a vector of key/value records and a vector of child nodes. A miss in `locate` gives the child index or leaf insertion point. `get` returns a borrow, not a copy. An existing key replaces the value with `mem::replace`, returning `Some(old)`; `None` alone increments the length.
- Splitting is bottom-up. A temporary fourth entry triggers promotion of the lower median, leaving one entry to the left and two to the right. Internal children split 2/3. Only splitting the root increases the height. `in_order` visits the left child of each entry, the entry, and finally the last child. Its vector contains borrowed keys, so there is no key clone bound. For this fixed order, lookup/insertion take O(log n) node visits and traversal takes O(n) time and O(n) result space.
- Natural comparisons on `K: order::Ord` worked directly in `Node.locate` (`main.grl` lines 24–30): the borrowed record field is compared with `key.*` using `<` and `==`. No separate equality bound, manual comparison calls, specializations, unsafe code or sorting workaround.
- Main: insert 50 `u64` keys in `(i * 37 + 13) % 50` order; check new-key results, lengths, and the five old strings for keys 0, 11, 22, 33 and 44. Verify a miss and all 50 resulting values, exact traversal sequence and every adjacent strict inequality. For `string` keys, index the 10 alphabetized names by `(i * 3 + 7) % 10` (7, 0, 3, 6, 9, 2, 5, 8, 1, 4), check insertion results and length, look up all 10 with separately constructed owned keys, and check both the expected order and adjacent strict inequalities. Only then print the line using both measured lengths.
- Extra tests (R12–R13, scratch only): `sed '/^fn main()/,$d' main.grl` copied the implementation into `$TMPDIR/invariants.grl`, then I appended a separate verifier. For each of ascending, descending and permuted 1,024-key builds, it checks empty behavior and a miss, length, occupancy, child count and equal leaf depth after each insertion, then overwrites every key, checks old values and size, rechecks height/structure, and verifies traversal and every new value. It also inserts and overwrites 256 owned string keys and checks old values, length, new lookups and traversal. It printed `invariants OK` and exited 0. This is a finite test, not a proof over all key types or sequences.
- I wrote `printf 'OK u64=50 str=10 sorted=true\n' > "$E/expected"`. For R04, R11 and R15, `cmp "$E/expected" "$E/$id/stdout"`, `test ! -s "$E/$id/stderr"`, and a check for recorded exit status 0 all passed. `wc -c` and `od -An -tx1` confirm 29 bytes: `4f 4b 20 75 36 34 3d 35 30 20 73 74 72 3d 31 30 20 73 6f 72 74 65 64 3d 74 72 75 65 0a`. Compiler progress is separate from program output.

## Friction and assessment

1. **doc / environment — missing permitted locations.** D01 found `docs/agents.md` and `docs/reference.md`, but `docs/stdlib.md` was absent and `docs/book/*.md` had no matches. This is specific to the allowed paths in this checkout, not a claim about other locations. No broader search. `agents.md` primarily addresses compiler contributors and links to out-of-scope material. I did not follow those links. Its `explain` advice was not needed: no coded diagnostic was produced. The reference itself sufficed.
2. **doc — small discoverability gap, not a stale rule.** It was initially unclear whether `order::Ord` alone admitted equality for a non-copy key, whether both borrowed operands could be compared without moves, and how to spell a generic inherent constructor and an accumulator of borrowed keys. Reference lines 618–670 describe inherent methods, generic constructor syntax (even `BTree<u64, string>::new()`), bounds and automatic operator borrowing. They mention both `ops::Eq` and `order::Ord` but do not spell out the exact `K: order::Ord` plus `==` example there. Lines 172–189, 383–402, 814–841 and 953–957 supplied the vector, place, lifetime and optional syntax. I combined those rules and tested both types on the first attempt. A short worked generic lookup with borrowed fields and both operators would have removed the uncertainty. No documented semantics I used proved stale.
3. **Own edits / formatting, not a type error.** I clarified the occupancy and split comments and moved the two new-key insertions out of `assert` expressions for readability, not because of a compiler failure (A → B). I originally wrote `[10]&str` (B:154). R05 `fmt --check` returned 1 and suggested `[10]& str`. The space after `&` was surprising given the usual `&str` spelling in the reference. Both spellings passed `check --deny-warnings` (R06 and R09). I accepted `fmt` (R07); `diff -u` showed only that space changed (B → C). The next format check passed. **Assessment: minor formatter style inconsistency / possible cosmetic bug**, not a demonstrated semantic defect. The message gave file, line and both versions; it was actionable, not a poor message. The exact pre-format source and message are below.
4. **limitation / bug / poor-message assessment.** No task-blocking language or library limitation, compiler/runtime malfunction, warning, crash or unhelpful error encountered. No language workaround needed. Choosing a fixed allowed degree and a materialized vector of borrowed keys was an implementation choice. The only other nonzero lookup was `wc` on the two unavailable documentation paths. There were no failed semantic builds or program runs.
5. **Session/environment.** A harness interruption notice arrived after the first successful check. The session was reported unchanged and I resumed at the build without delegation, model changes or external input to the implementation. It did not affect the results. Building created `target/` even with the output executable in scratch. After verification I moved that generated directory intact to `$TMPDIR/build-target` without inspecting its contents. Initially `pwd; ls -la .` showed an empty work directory; the final listing showed only `main.grl`. No Git operations, tracked-file edits, commits, changelog edits, external sources or grader access.

## Execution conditions and lookup log

All shell operations, including writing this report, used the supplied `run-generic_btree` heredoc runner via blocking `borg.exec` on `archlinux` with `export SDL_AUDIODRIVER=dummy`. The compiler was invoked as `"$GRAIL"`; the expanded path appears in each transcript. Commands ran from the provided work directory. `command -v rg` returned `/usr/bin/rg`. For evidence collection I used shell functions in `$TMPDIR/log.sh` to save the commands (`printf '%q '` per argument), statuses, verbatim streams and copies of each command's input source under `$TMPDIR/evidence` (`E`). Shell file work consisted of here-docs, `sed` edits, logging and comparison/inspection of my own sources, outputs and report, including `nl -ba`, `diff -u`, `cmp`, `wc`, `od` and `sha256sum`. No cache contents were examined.

```text
cwd=/home/shulgin/grail/.work/p9-astra-t20/generic_btree/work
SDL_AUDIODRIVER=dummy
GRAIL_HOME=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout
GRAIL=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail
GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t20/generic_btree/.cache
TMPDIR=/home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp
XDG_CACHE_HOME=/home/shulgin/grail/.work/p9-astra-t20/generic_btree/.cache/xdg
```

### All reference lookups, in order

`D="$GRAIL_HOME/docs"`. `lines FILE lo,hi` used `nl -ba "$1" | sed -n "${2}p"`, inclusive, with blank lines counted. The evidence files `Dnn/{cmd,status,results}` contain the expanded command, status and complete retrieved output including errors. No alternative paths, generated docs, `guide`, `explain`, or linked documents were queried. The only CLI reference lookup was R01 below.

- **D01** `wc -l "$D/agents.md" "$D/reference.md" "$D/stdlib.md" "$D"/book/*.md` (exit 1). Full output including both misses:

```text
   105 /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/agents.md
  1777 /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/reference.md
wc: /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/stdlib.md: No such file or directory
wc: '/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/book/*.md': No such file or directory
  1882 total
```

- **D02** `lines "$D/agents.md" 1,130` (exit 0; read 1–105, EOF). Working/check loop and language tips.
- **R01** `"$GRAIL" --help` (exit 0; full output below). Single-file check/build, output, formatting and release switches.
- **D03** `rg -n '^#|\b(Ord|Eq|Vec|Box|Option)\b|\.insert\(|\.remove\(|println\(' "$D/reference.md"` (exit 0). Headings, operator and container clues, printing. Matching lines:

```text
1,17,25,34,36,47,83,97,107,120,126,128,161,168,179,182,183,232,240,241,242,257,276,277,278,282,298,334,340,346,348,368,383,426,432,434,441,454,485,497,540,588,594,596,631,651,659,662,665,688,690,692,695,714,725,747,748,753,759,760,763,768,769,771,779,798,799,805,806,808,814,816,831,843,868,901,933,940,943,949,951,954,986,1056,1062,1064,1102,1174,1179,1184,1186,1191,1217,1240,1246,1299,1313,1315,1339,1428,1527,1533,1535,1558,1578,1635,1641,1643,1664,1714,1747,1770
```

**D04–D13** each ran `lines "$D/reference.md" lo,hi` with these arguments; all exited 0:

| ID | lo,hi | Subject |
|---|---|---|
| D04 | 97,125 | literals, owned strings, f-strings, main and println |
| D05 | 150,214 | arrays, slices, vectors, split_off, pop, insert, borrowing, strings |
| D06 | 346,365 | bindings, mutability, destructuring |
| D07 | 383,405 | projections, dereference, mem::replace |
| D08 | 596,681 | methods, generics, bounds, operator borrowing |
| D09 | 814,842 | ownership, loan scope, lifetime syntax and elision |
| D10 | 237,280 | tuples, boxes, structs, enums, callables |
| D11 | 485,500 | expressions, conditionals, pattern matching |
| D12 | 540,589 | loops, ranges, examples |
| D13 | 949,1006 | optional references, Some/None, is_none, expect |

- **D14** `rg -n '\bassert\b|\bpanic\b|\bimpl<|\bstruct [[:alnum:]]+<|\.is_none\(|\.unwrap\(|\.expect\(' "$D/reference.md"` (exit 0). Looking for assertion, generic declaration and unwrap syntax. Matching lines:

```text
60,89,147,148,149,166,188,495,642,654,1001,1003,1004,1024,1053,1078,1113,1115,1123,1135,1143,1161,1259,1270,1289,1290,1293,1329,1334,1335,1336,1362,1379,1380,1524,1525
```

## Verbatim command log

R01 followed D02. R02 onward followed D14. Each record shows the actual command arguments after shell expansion, status, source key, and **complete stdout and stderr separately**. Empty streams have a 0-byte label. All source keys refer to full unnumbered originals in the appendix; count from 1. R07 is the in-place formatter, input B and output C. For a binary run the source is the corresponding build input. No diagnostic lines are filtered out.

### R01 — exit 0, source none (compiler help)

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail --help 
```

stdout (3943 bytes)

```text
grail - the Grail compiler and project tool

usage:
  grail build [FILE.grl] [--json] [-o OUT] [--target x86_64|aarch64|riscv64|windows-x86_64|windows-aarch64|macos-x86_64|macos-aarch64|android-aarch64|android-x86_64|ios-aarch64|ios-simulator-aarch64] [--release [--lto=thin|off] [--cpu=x86-64|x86-64-v2|x86-64-v3|x86-64-v4|native]] [--debug|--no-debug-info] [--split] [--cache] [--overflow=wrap|checked] [--interface DIR [--verify]]
  grail check [FILE.grl] [--json] [--deny-warnings]   type-check without building
  grail check --report effects[:EFFECT:FUNCTION] trace inferred effects or worst-first offending paths
  grail check --report inputs[:FUNCTION]   trace host inputs from the entry or a named function
  grail check --watch [--json] [--interval MS] [--debounce MS]   re-check on every change
  grail build --watch [--json] [--interval MS] [--debounce MS]   re-build on every change
  grail check --diagnostics-json FILE   diagnostics as JSON records, nothing printed
  grail check --interface DIR       write one checked interface per module
  grail check --interface DIR --verify   refuse an interface that disagrees with its sources
  grail edit FILE.grl [--base ROOT --decl KEY --version V --with NEW [--dry-run]]   conditional edit with a receipt
  grail debug lines|info BINARY     print DWARF line rows or .debug_info
  grail cache prune [--keep N]       drop cache entries no build used in the last N (10)
  grail cache clear                  empty the build cache
  grail cache warm [--target T]      check and build the standard library into the cache
  grail explain CODE                 what an error code means (error[E0004])
  grail guide [CARD|all]             short built-in cards for core Grail features
  grail doc [--out DIR] [FILES|DIRS] reference documentation: HTML per module + index.json
  grail lsp                         start the Grail language server on stdio
  grail bindgen HEADER.h -o OUT.grl  import a C header as extern "C" declarations [-I DIR] [-l LIB]
  grail profile [--rate N] [--out FILE] -- PROGRAM [ARGS]   sampling profile
  grail run [FILE.grl] [-- ARGS...]
  grail run --reload [FILE.grl] [-- ARGS...]   rebuild on change and hand state to the new build
  grail test [FILES or DIRS] [--json] [--affected] [--reuse] [--module-root DIR] [--filter TEXT] [--list] [--shard i/n] [--jobs N] [--fail-fast]
             [--schedule SEED [--schedule-steps N] [--schedule-trace PATH | --schedule-replay PATH]]   seeded task schedule
                                    compile and run tests/ (in the Grail tree: the regression corpus)
  grail fmt [--check] [--migrate] [--json] [FILES or DIRS]    --json previews without writing, --migrate applies token migrations without layout
  grail sim FILE.grl [--steps N] [--traces M] [--seed S]   native state-machine simulator
  grail verify --lean [--veil] FILE.grl [-o OUT.lean]      export Lean 4 / Veil verification module
  grail new NAME                    create a project (grail.toml, src/, tests/)
  grail add NAME[@REQ]              add a registry dependency (resolves and locks it)
  grail add --path DIR              add a path dependency
  grail add --git URL [--rev R]     add a git dependency (--rev, --tag or --branch)
  grail remove NAME                 drop a dependency and re-resolve
  grail update [NAME...]            re-resolve, then fetch what the lock names
  grail fetch [--force]             make the store hold exactly what grail.lock says
  grail tree                        print the resolved dependency graph
  (--offline works on add, update and fetch: no git or curl is run)
  grail iface dump FILE        render the typed records one interface carries
  grail iface roundtrip FILE   read it back, write it again, compare byte for byte
  grail iface diff OLD NEW [--json]  compare two interfaces; exit 1 on a breaking effect/API change
  grail [--target T] [--overflow=checked] OUT.s ENTRY.grl MODULE.grl...  (compiler)
```

stderr (0 bytes)

### R02 — exit 0, source A

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check main.grl 
```

stdout (3 bytes)

```text
ok
```

stderr (313 bytes)

```text
    Checking [ 4/13] bytes
    Checking [ 5/13] order
    Checking [ 6/13] clone
    Checking [ 7/13] errs
    Checking [ 8/13] default
    Checking [ 9/13] io
    Checking [10/13] ops
    Checking [11/13] vecs
    Checking [12/13] mem
    Checking [13/13] main
    Finished check in 0.38s (3 cached, 10 checked)
```

### R03 — exit 0, source A

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build main.grl -o /home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/btree 
```

stdout (0 bytes)

stderr (429 bytes)

```text
   Compiling [ 1/13] runtime
   Compiling [ 2/13] core
   Compiling [ 3/13] scalar
   Compiling [ 4/13] bytes
   Compiling [ 5/13] order
   Compiling [ 6/13] clone
   Compiling [ 7/13] errs
   Compiling [ 8/13] default
   Compiling [ 9/13] io
   Compiling [10/13] ops
   Compiling [11/13] vecs
   Compiling [12/13] mem
   Compiling [13/13] main
     Linking btree (13 modules)
    Finished btree in 0.58s (0 cached, 13 compiled)
```

### R04 — exit 0, source A

```sh
/home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/btree 
```

stdout (29 bytes)

```text
OK u64=50 str=10 sorted=true
```

stderr (0 bytes)

### R05 — exit 1, source B

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail fmt --check main.grl 
```

stdout (258 bytes)

```text
would reformat main.grl
  first difference at line 154
  -     names: [10]&str = ["ant", "bee", "cat", "dog", "eel", "fox", "goat", "hare", "ibis", "jay"];
  +     names: [10]& str = ["ant", "bee", "cat", "dog", "eel", "fox", "goat", "hare", "ibis", "jay"];
```

stderr (0 bytes)

### R06 — exit 0, source B

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check main.grl --deny-warnings 
```

stdout (3 bytes)

```text
ok
```

stderr (313 bytes)

```text
    Checking [ 4/13] bytes
    Checking [ 5/13] order
    Checking [ 6/13] clone
    Checking [ 7/13] errs
    Checking [ 8/13] default
    Checking [ 9/13] io
    Checking [10/13] ops
    Checking [11/13] vecs
    Checking [12/13] mem
    Checking [13/13] main
    Finished check in 0.34s (3 cached, 10 checked)
```

### R07 — exit 0, source B

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail fmt main.grl 
```

stdout (19 bytes)

```text
formatted main.grl
```

stderr (0 bytes)

### R08 — exit 0, source C

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail fmt --check main.grl 
```

stdout (0 bytes)

stderr (0 bytes)

### R09 — exit 0, source C

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail check main.grl --deny-warnings 
```

stdout (3 bytes)

```text
ok
```

stderr (77 bytes)

```text
    Checking [13/13] main
    Finished check in 0.02s (12 cached, 1 checked)
```

### R10 — exit 0, source C

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build main.grl -o /home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/final-btree 
```

stdout (0 bytes)

stderr (122 bytes)

```text
   Compiling [13/13] main
     Linking final-btree (13 modules)
    Finished final-btree in 0.08s (12 cached, 1 compiled)
```

### R11 — exit 0, source C

```sh
/home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/final-btree 
```

stdout (29 bytes)

```text
OK u64=50 str=10 sorted=true
```

stderr (0 bytes)

### R12 — exit 0, source P

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build /home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/invariants.grl -o /home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/invariants 
```

stdout (0 bytes)

stderr (120 bytes)

```text
   Compiling [13/13] main
     Linking invariants (13 modules)
    Finished invariants in 0.08s (12 cached, 1 compiled)
```

### R13 — exit 0, source P

```sh
/home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/invariants 
```

stdout (14 bytes)

```text
invariants OK
```

stderr (0 bytes)

### R14 — exit 0, source C

```sh
/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail build main.grl --release -o /home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/release-btree 
```

stdout (0 bytes)

stderr (445 bytes)

```text
   Compiling [ 1/13] runtime
   Compiling [ 2/13] core
   Compiling [ 3/13] scalar
   Compiling [ 4/13] bytes
   Compiling [ 5/13] order
   Compiling [ 6/13] clone
   Compiling [ 7/13] errs
   Compiling [ 8/13] default
   Compiling [ 9/13] io
   Compiling [10/13] ops
   Compiling [11/13] vecs
   Compiling [12/13] mem
   Compiling [13/13] main
     Linking release-btree (13 modules)
    Finished release-btree in 2.30s (0 cached, 13 compiled)
```

### R15 — exit 0, source C

```sh
/home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/release-btree 
```

stdout (29 bytes)

```text
OK u64=50 str=10 sorted=true
```

stderr (0 bytes)

## Appendix: exact source contexts and reproducers

Each source is copied byte-for-byte from the saved evidence. The files are also kept as `$TMPDIR/evidence/Rnn/source.grl` for the individual invocations. B line 154 is the formatter reproducer. C is the submission. P is a separate scratch program, not needed by C.

### A — `main.grl` (snapshot R02)

SHA-256 `187c2e8384f9e295b38824c3655444a4ad881ad8000540afc68fa7559ca0475c`

```grl
use mem;
use order;

// Order 4: a non-root node holds 1..3 entries and either zero or n+1 children.
const DEGREE: u64 = 2;
const MAX_KEYS: u64 = 2 * DEGREE - 1;

struct Entry<K, V> {
    key: K,
    value: V,
}

struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}

impl<K: order::Ord, V> Node<K, V> {
    fn new() -> Node<K, V> {
        Node<K, V> { entries: [], children: [] }
    }

    // On a miss, i is both the insertion point and the child to descend into.
    fn locate(&self, key: &K) -> (u64, bool) {
        mut i := 0;
        while i < self.entries.len() && self.entries[i].key < key.* {
            i += 1;
        }
        (i, i < self.entries.len() && self.entries[i].key == key.*)
    }

    fn get(&self, key: &K) -> (&V)? {
        (i, found) := self.locate(key);
        if found {
            return Some(&self.entries[i].value);
        }
        if self.children.len() == 0 {
            return None;
        }
        self.children[i].get(key)
    }

    // Split an overflowing child on the way back up, moving its median here.
    fn split_child(&mut self, i: u64) {
        left := &mut self.children[i];
        mut right := Node<K, V>::new();
        right.entries = left.entries.split_off(DEGREE);
        if left.children.len() > 0 {
            right.children = left.children.split_off(DEGREE);
        }
        median := left.entries.pop().expect("overflow has a median");
        self.entries.insert(i, median);
        self.children.insert(i + 1, right);
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        (i, found) := self.locate(&key);
        if found {
            return Some(mem::replace(&mut self.entries[i].value, value));
        }
        if self.children.len() == 0 {
            self.entries.insert(i, Entry<K, V> { key: key, value: value });
            return None;
        }
        old := self.children[i].insert(key, value);
        if self.children[i].entries.len() > MAX_KEYS {
            self.split_child(i);
        }
        old
    }

    fn collect<a>(&a self, keys: &mut []&a K) {
        for i in 0..self.entries.len() {
            if self.children.len() > 0 {
                self.children[i].collect(keys);
            }
            keys.push(&self.entries[i].key);
        }
        if self.children.len() > 0 {
            self.children[self.entries.len()].collect(keys);
        }
    }
}

struct BTree<K: order::Ord, V> {
    root: Node<K, V>,
    size: u64,
}

impl<K: order::Ord, V> BTree<K, V> {
    fn new() -> BTree<K, V> {
        BTree<K, V> { root: Node<K, V>::new(), size: 0 }
    }

    fn len(&self) -> u64 {
        self.size
    }

    fn get(&self, key: &K) -> (&V)? {
        self.root.get(key)
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        old := self.root.insert(key, value);
        if old.is_none() {
            self.size += 1;
            if self.root.entries.len() > MAX_KEYS {
                previous := mem::replace(&mut self.root, Node<K, V>::new());
                self.root.children.push(previous);
                self.root.split_child(0);
            }
        }
        old
    }

    fn in_order(&self) -> []&K {
        mut keys := []&K::with_capacity(self.size);
        self.root.collect(&mut keys);
        keys
    }
}

fn main() {
    mut numbers := BTree<u64, string>::new();
    assert(numbers.len() == 0);
    for i in 0..50 {
        k := (i * 37 + 13) % 50;
        assert(numbers.insert(k, f"v{k}").is_none());
    }
    assert(numbers.len() == 50);
    for i in 0..5 {
        k := i * 11;
        old := numbers.insert(k, f"updated{k}").expect("expected an overwrite");
        assert(old == f"v{k}");
    }
    assert(numbers.len() == 50);
    missing := 50;
    assert(numbers.get(&missing).is_none());
    keys := numbers.in_order();
    assert(keys.len() == 50);
    for k in 0..50 {
        expected := if k % 11 == 0 { f"updated{k}" } else { f"v{k}" };
        actual := numbers.get(&k).expect("missing numeric key");
        assert(actual.* == expected);
        assert(keys[k].* == k);
        if k > 0 {
            assert(keys[k - 1].* < keys[k].*);
        }
    }

    mut words := BTree<string, u64>::new();
    names: [10]&str = ["ant", "bee", "cat", "dog", "eel", "fox", "goat", "hare", "ibis", "jay"];
    for i in 0..10 {
        j := (i * 3 + 7) % 10;
        assert(words.insert(names[j].to_string(), j).is_none());
    }
    assert(words.len() == 10);
    ordered := words.in_order();
    assert(ordered.len() == 10);
    for i in 0..10 {
        name := names[i].to_string();
        actual := words.get(&name).expect("missing string key");
        assert(actual.* == i);
        assert(ordered[i].* == name);
        if i > 0 {
            assert(ordered[i - 1].* < ordered[i].*);
        }
    }
    println(f"OK u64={numbers.len()} str={words.len()} sorted=true");
}
```

### B — `main.grl` (snapshot R05)

SHA-256 `f585886c55323b342455ad77d3994e39e6f3678b618b13069bb611980eda8b71`

```grl
use mem;
use order;

// Order 4: a non-root node holds 1 to 3 entries and either zero or n+1 children.
const DEGREE: u64 = 2;
const MAX_KEYS: u64 = 2 * DEGREE - 1;

struct Entry<K, V> {
    key: K,
    value: V,
}

struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}

impl<K: order::Ord, V> Node<K, V> {
    fn new() -> Node<K, V> {
        Node<K, V> { entries: [], children: [] }
    }

    // On a miss, i is both the insertion point and the child to descend into.
    fn locate(&self, key: &K) -> (u64, bool) {
        mut i := 0;
        while i < self.entries.len() && self.entries[i].key < key.* {
            i += 1;
        }
        (i, i < self.entries.len() && self.entries[i].key == key.*)
    }

    fn get(&self, key: &K) -> (&V)? {
        (i, found) := self.locate(key);
        if found {
            return Some(&self.entries[i].value);
        }
        if self.children.len() == 0 {
            return None;
        }
        self.children[i].get(key)
    }

    // Four entries split into one on the left, a promoted median, and two on the right.
    fn split_child(&mut self, i: u64) {
        left := &mut self.children[i];
        mut right := Node<K, V>::new();
        right.entries = left.entries.split_off(DEGREE);
        if left.children.len() > 0 {
            right.children = left.children.split_off(DEGREE);
        }
        median := left.entries.pop().expect("overflow has a median");
        self.entries.insert(i, median);
        self.children.insert(i + 1, right);
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        (i, found) := self.locate(&key);
        if found {
            return Some(mem::replace(&mut self.entries[i].value, value));
        }
        if self.children.len() == 0 {
            self.entries.insert(i, Entry<K, V> { key: key, value: value });
            return None;
        }
        old := self.children[i].insert(key, value);
        if self.children[i].entries.len() > MAX_KEYS {
            self.split_child(i);
        }
        old
    }

    fn collect<a>(&a self, keys: &mut []&a K) {
        for i in 0..self.entries.len() {
            if self.children.len() > 0 {
                self.children[i].collect(keys);
            }
            keys.push(&self.entries[i].key);
        }
        if self.children.len() > 0 {
            self.children[self.entries.len()].collect(keys);
        }
    }
}

struct BTree<K: order::Ord, V> {
    root: Node<K, V>,
    size: u64,
}

impl<K: order::Ord, V> BTree<K, V> {
    fn new() -> BTree<K, V> {
        BTree<K, V> { root: Node<K, V>::new(), size: 0 }
    }

    fn len(&self) -> u64 {
        self.size
    }

    fn get(&self, key: &K) -> (&V)? {
        self.root.get(key)
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        old := self.root.insert(key, value);
        if old.is_none() {
            self.size += 1;
            if self.root.entries.len() > MAX_KEYS {
                previous := mem::replace(&mut self.root, Node<K, V>::new());
                self.root.children.push(previous);
                self.root.split_child(0);
            }
        }
        old
    }

    // Borrow the keys in sorted order without requiring K to be copyable.
    fn in_order(&self) -> []&K {
        mut keys := []&K::with_capacity(self.size);
        self.root.collect(&mut keys);
        keys
    }
}

fn main() {
    mut numbers := BTree<u64, string>::new();
    assert(numbers.len() == 0);
    for i in 0..50 {
        k := (i * 37 + 13) % 50;
        old := numbers.insert(k, f"v{k}");
        assert(old.is_none());
    }
    assert(numbers.len() == 50);
    for i in 0..5 {
        k := i * 11;
        old := numbers.insert(k, f"updated{k}").expect("expected an overwrite");
        assert(old == f"v{k}");
    }
    assert(numbers.len() == 50);
    missing := 50;
    assert(numbers.get(&missing).is_none());
    keys := numbers.in_order();
    assert(keys.len() == 50);
    for k in 0..50 {
        expected := if k % 11 == 0 { f"updated{k}" } else { f"v{k}" };
        actual := numbers.get(&k).expect("missing numeric key");
        assert(actual.* == expected);
        assert(keys[k].* == k);
        if k > 0 {
            assert(keys[k - 1].* < keys[k].*);
        }
    }

    mut words := BTree<string, u64>::new();
    names: [10]&str = ["ant", "bee", "cat", "dog", "eel", "fox", "goat", "hare", "ibis", "jay"];
    for i in 0..10 {
        j := (i * 3 + 7) % 10;
        old := words.insert(names[j].to_string(), j);
        assert(old.is_none());
    }
    assert(words.len() == 10);
    ordered := words.in_order();
    assert(ordered.len() == 10);
    for i in 0..10 {
        name := names[i].to_string();
        actual := words.get(&name).expect("missing string key");
        assert(actual.* == i);
        assert(ordered[i].* == name);
        if i > 0 {
            assert(ordered[i - 1].* < ordered[i].*);
        }
    }
    println(f"OK u64={numbers.len()} str={words.len()} sorted=true");
}
```

### C — `main.grl` (snapshot R08)

SHA-256 `0aae57ce7ad49f51a2470c75b113c17b0213736ba0a032c8e8ae62658edbcd52`

```grl
use mem;
use order;

// Order 4: a non-root node holds 1 to 3 entries and either zero or n+1 children.
const DEGREE: u64 = 2;
const MAX_KEYS: u64 = 2 * DEGREE - 1;

struct Entry<K, V> {
    key: K,
    value: V,
}

struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}

impl<K: order::Ord, V> Node<K, V> {
    fn new() -> Node<K, V> {
        Node<K, V> { entries: [], children: [] }
    }

    // On a miss, i is both the insertion point and the child to descend into.
    fn locate(&self, key: &K) -> (u64, bool) {
        mut i := 0;
        while i < self.entries.len() && self.entries[i].key < key.* {
            i += 1;
        }
        (i, i < self.entries.len() && self.entries[i].key == key.*)
    }

    fn get(&self, key: &K) -> (&V)? {
        (i, found) := self.locate(key);
        if found {
            return Some(&self.entries[i].value);
        }
        if self.children.len() == 0 {
            return None;
        }
        self.children[i].get(key)
    }

    // Four entries split into one on the left, a promoted median, and two on the right.
    fn split_child(&mut self, i: u64) {
        left := &mut self.children[i];
        mut right := Node<K, V>::new();
        right.entries = left.entries.split_off(DEGREE);
        if left.children.len() > 0 {
            right.children = left.children.split_off(DEGREE);
        }
        median := left.entries.pop().expect("overflow has a median");
        self.entries.insert(i, median);
        self.children.insert(i + 1, right);
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        (i, found) := self.locate(&key);
        if found {
            return Some(mem::replace(&mut self.entries[i].value, value));
        }
        if self.children.len() == 0 {
            self.entries.insert(i, Entry<K, V> { key: key, value: value });
            return None;
        }
        old := self.children[i].insert(key, value);
        if self.children[i].entries.len() > MAX_KEYS {
            self.split_child(i);
        }
        old
    }

    fn collect<a>(&a self, keys: &mut []&a K) {
        for i in 0..self.entries.len() {
            if self.children.len() > 0 {
                self.children[i].collect(keys);
            }
            keys.push(&self.entries[i].key);
        }
        if self.children.len() > 0 {
            self.children[self.entries.len()].collect(keys);
        }
    }
}

struct BTree<K: order::Ord, V> {
    root: Node<K, V>,
    size: u64,
}

impl<K: order::Ord, V> BTree<K, V> {
    fn new() -> BTree<K, V> {
        BTree<K, V> { root: Node<K, V>::new(), size: 0 }
    }

    fn len(&self) -> u64 {
        self.size
    }

    fn get(&self, key: &K) -> (&V)? {
        self.root.get(key)
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        old := self.root.insert(key, value);
        if old.is_none() {
            self.size += 1;
            if self.root.entries.len() > MAX_KEYS {
                previous := mem::replace(&mut self.root, Node<K, V>::new());
                self.root.children.push(previous);
                self.root.split_child(0);
            }
        }
        old
    }

    // Borrow the keys in sorted order without requiring K to be copyable.
    fn in_order(&self) -> []&K {
        mut keys := []&K::with_capacity(self.size);
        self.root.collect(&mut keys);
        keys
    }
}

fn main() {
    mut numbers := BTree<u64, string>::new();
    assert(numbers.len() == 0);
    for i in 0..50 {
        k := (i * 37 + 13) % 50;
        old := numbers.insert(k, f"v{k}");
        assert(old.is_none());
    }
    assert(numbers.len() == 50);
    for i in 0..5 {
        k := i * 11;
        old := numbers.insert(k, f"updated{k}").expect("expected an overwrite");
        assert(old == f"v{k}");
    }
    assert(numbers.len() == 50);
    missing := 50;
    assert(numbers.get(&missing).is_none());
    keys := numbers.in_order();
    assert(keys.len() == 50);
    for k in 0..50 {
        expected := if k % 11 == 0 { f"updated{k}" } else { f"v{k}" };
        actual := numbers.get(&k).expect("missing numeric key");
        assert(actual.* == expected);
        assert(keys[k].* == k);
        if k > 0 {
            assert(keys[k - 1].* < keys[k].*);
        }
    }

    mut words := BTree<string, u64>::new();
    names: [10]& str = ["ant", "bee", "cat", "dog", "eel", "fox", "goat", "hare", "ibis", "jay"];
    for i in 0..10 {
        j := (i * 3 + 7) % 10;
        old := words.insert(names[j].to_string(), j);
        assert(old.is_none());
    }
    assert(words.len() == 10);
    ordered := words.in_order();
    assert(ordered.len() == 10);
    for i in 0..10 {
        name := names[i].to_string();
        actual := words.get(&name).expect("missing string key");
        assert(actual.* == i);
        assert(ordered[i].* == name);
        if i > 0 {
            assert(ordered[i - 1].* < ordered[i].*);
        }
    }
    println(f"OK u64={numbers.len()} str={words.len()} sorted=true");
}
```

### P — `/home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/invariants.grl` (snapshot R12)

SHA-256 `e0cb5dcb906b173acc4bbefc70fe48929d70d0a3e8d5f01cd6f45f89d5def506`

```grl
use mem;
use order;

// Order 4: a non-root node holds 1 to 3 entries and either zero or n+1 children.
const DEGREE: u64 = 2;
const MAX_KEYS: u64 = 2 * DEGREE - 1;

struct Entry<K, V> {
    key: K,
    value: V,
}

struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}

impl<K: order::Ord, V> Node<K, V> {
    fn new() -> Node<K, V> {
        Node<K, V> { entries: [], children: [] }
    }

    // On a miss, i is both the insertion point and the child to descend into.
    fn locate(&self, key: &K) -> (u64, bool) {
        mut i := 0;
        while i < self.entries.len() && self.entries[i].key < key.* {
            i += 1;
        }
        (i, i < self.entries.len() && self.entries[i].key == key.*)
    }

    fn get(&self, key: &K) -> (&V)? {
        (i, found) := self.locate(key);
        if found {
            return Some(&self.entries[i].value);
        }
        if self.children.len() == 0 {
            return None;
        }
        self.children[i].get(key)
    }

    // Four entries split into one on the left, a promoted median, and two on the right.
    fn split_child(&mut self, i: u64) {
        left := &mut self.children[i];
        mut right := Node<K, V>::new();
        right.entries = left.entries.split_off(DEGREE);
        if left.children.len() > 0 {
            right.children = left.children.split_off(DEGREE);
        }
        median := left.entries.pop().expect("overflow has a median");
        self.entries.insert(i, median);
        self.children.insert(i + 1, right);
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        (i, found) := self.locate(&key);
        if found {
            return Some(mem::replace(&mut self.entries[i].value, value));
        }
        if self.children.len() == 0 {
            self.entries.insert(i, Entry<K, V> { key: key, value: value });
            return None;
        }
        old := self.children[i].insert(key, value);
        if self.children[i].entries.len() > MAX_KEYS {
            self.split_child(i);
        }
        old
    }

    fn collect<a>(&a self, keys: &mut []&a K) {
        for i in 0..self.entries.len() {
            if self.children.len() > 0 {
                self.children[i].collect(keys);
            }
            keys.push(&self.entries[i].key);
        }
        if self.children.len() > 0 {
            self.children[self.entries.len()].collect(keys);
        }
    }
}

struct BTree<K: order::Ord, V> {
    root: Node<K, V>,
    size: u64,
}

impl<K: order::Ord, V> BTree<K, V> {
    fn new() -> BTree<K, V> {
        BTree<K, V> { root: Node<K, V>::new(), size: 0 }
    }

    fn len(&self) -> u64 {
        self.size
    }

    fn get(&self, key: &K) -> (&V)? {
        self.root.get(key)
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        old := self.root.insert(key, value);
        if old.is_none() {
            self.size += 1;
            if self.root.entries.len() > MAX_KEYS {
                previous := mem::replace(&mut self.root, Node<K, V>::new());
                self.root.children.push(previous);
                self.root.split_child(0);
            }
        }
        old
    }

    // Borrow the keys in sorted order without requiring K to be copyable.
    fn in_order(&self) -> []&K {
        mut keys := []&K::with_capacity(self.size);
        self.root.collect(&mut keys);
        keys
    }
}

fn height(node: &Node<u64, string>) -> u64 {
    n := node.entries.len();
    assert(n >= 1 && n <= 3);
    if node.children.len() == 0 {
        return 1;
    }
    assert(node.children.len() == n + 1);
    h := height(&node.children[0]);
    for i in 1..node.children.len() {
        assert(height(&node.children[i]) == h);
    }
    h + 1
}

fn main() {
    for mode in 0..3 {
        mut t := BTree<u64, string>::new();
        missing := 1024;
        assert(t.get(&missing).is_none());
        assert(t.in_order().len() == 0);
        for i in 0..1024 {
            k := if mode == 0 { i } else if mode == 1 { 1023 - i } else { (i * 521 + 27) % 1024 };
            old := t.insert(k, f"v{k}");
            assert(old.is_none() && t.len() == i + 1);
            assert(height(&t.root) > 0);
        }
        assert(t.get(&missing).is_none());
        h := height(&t.root);
        for k in 0..1024 {
            old := t.insert(k, f"w{k}").expect("overwrite");
            assert(old == f"v{k}");
            assert(t.len() == 1024);
        }
        assert(height(&t.root) == h);
        ordered := t.in_order();
        assert(ordered.len() == t.len());
        for k in 0..1024 {
            assert(ordered[k].* == k);
            found := t.get(&k).expect("all keys");
            assert(found.* == f"w{k}");
        }
    }
    mut s := BTree<string, u64>::new();
    for i in 0..256 {
        key := f"name-{(i * 17) % 256}";
        old := s.insert(key, i);
        assert(old.is_none());
    }
    for i in 0..256 {
        key := f"name-{(i * 17) % 256}";
        old := s.insert(key, i + 1).expect("owned duplicate key");
        assert(old == i);
    }
    assert(s.len() == 256);
    names := s.in_order();
    assert(names.len() == 256);
    for i in 0..256 {
        key := f"name-{(i * 17) % 256}";
        got := s.get(&key).expect("owned key");
        assert(got.* == i + 1);
        if i > 0 {
            assert(names[i - 1].* < names[i].*);
        }
    }
    println("invariants OK");
}
```

## Report integrity check (own tooling)

All four included sources were compared with the raw snapshots using `cmp`. In a separate first pass checking the transcript blocks, my `awk` extractor failed to stop at a 0-byte stdout label and mistook the next block (stderr progress) for stdout. `cmp` exited 1 with:

```text
cmp: EOF on ‘/home/shulgin/grail/.work/p9-astra-t20/generic_btree/.tmp/evidence/R03/stdout’ which is empty
```

This was my report-checking mistake, not a Grail diagnostic or a mismatch in the report. I made the extractor exit immediately on a 0-byte label and reran `cmp` for both streams of all 15 commands. All 30 comparisons passed; no transcripts or program code needed changing.
````````

### `zero_alloc_codec` · final reply

````````markdown
**Completed and verified.** The standalone codec is in `main.grl`, the only file left in the workspace.

- All three round-trips and four required error cases passed.
- Development and release builds exited 0 with empty stderr.
- Grail confirmed zero allocation for every program function.
- Additional boundary tests passed, including all 253 invalid kind bytes.

Exact stdout:
```text
OK roundtrip=3 errors=4
```

**Findings:** `docs/stdlib.md` was missing, but the language reference documented the required byte-order helpers. The effects report also identified a potential panic at a closing brace without explaining its cause. No compiler warnings, compilation errors, or runtime failures occurred.

**Full report:** `/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/tester-report.md`

No tracked files, commits, or changelog edits were made.
````````

### `frozen/zero_alloc_codec/tester-report.md`

````````markdown
# Grail newcomer test: zero-allocation packet codec

**Result: passed.** The submission is `main.grl`. Both the default and release binaries returned 0, with 0 bytes on stderr and exactly 24 bytes on stdout (one LF after the line):

```text
OK roundtrip=3 errors=4
```

The initial source passed `check --deny-warnings` on the first attempt. The only revision was the pinned formatter's layout change. The formatted source passed `check --deny-warnings` and `fmt --check`. No compiler error, warning or failed compiler command occurred, including in the scratch test. The complete transcript below includes successes as well as the non-diagnostic effects reports. One documentation lookup failed; its exact message is in the lookup log.

## Setup and scope

I used the supplied `run-zero_alloc_codec` runner on the paired `archlinux` host, with `export SDL_AUDIODRIVER=dummy` before `exec` and the script sent by quoted heredoc. I checked the initial working directory and environment with `pwd`, `ls -la` and `printf`. The workspace was empty. These paths/values identify the run:

```text
cwd=/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/work
GRAIL_HOME=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout
GRAIL=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail
GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.cache
TMPDIR=/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp
XDG_CACHE_HOME=/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.cache/xdg
SDL_AUDIODRIVER=dummy
```

I used only the pinned binary for Grail commands. I wrote the program in the workspace by heredoc, and kept my helper script `record.sh`, transcripts, source snapshots, executables and extra test in `$TMPDIR`. I did not read generated cache contents, edit the checkout, use Git, run a grader or consult any other agent. An external session metadata interruption was reported during documentation reading. I resumed before writing the source; it did not interrupt a compiler run or change the testing procedure. I did not request any model or setting change.

## What the program checks

- `main.grl:1–24` declares `Kind: u8`, `Packet` with derived equality, `CodecErr` and the three fixed wire sizes. The first byte is the kind. The following four bytes are the Ping value or sequence number. Data adds the two-byte `len` and one-byte `tag`; Ack adds a flag, encoded as 0 or 1. Multibyte fields are big-endian.
- `encode` (26–56) checks the entire required capacity before the first write. `decode` (58–83) handles an empty slice first, then uses `Kind::from_u8` before checking the variant's size, so an unknown kind retains its actual byte even on one-byte input. The code only calls byte-order helpers for fields that fit.
- `roundtrip` (85–92) asserts the returned length, compares the actual bytes to independent literals, then decodes only that prefix and checks the whole variant and all fields using derived equality. `verify` (94–115) reuses one local `[64]u8` stack array. The cases are Ping `01 89 ab cd ef`, Data `02 12 34 56 78 9a bc de`, Ack `03 fe dc ba 98 01`. Checking literals also catches a consistent but incorrect byte order on both sides.
- The four refutable result patterns require exactly `Err(TooShort)` for empty input, `Err(BadKind(99))` for `63` hex, `Err(TooShort)` for `02 00`, and `Err(BufferFull)` for a one-byte Ping output slice. An unexpected success, variant or payload fails the check. `main` (117–120) prints the success line only after all checks return.
- **Zero allocation:** `encode`, `decode`, `roundtrip`, `verify` and `main` are all `$no_alloc`. The compiler's `effects` report shows `computed alloc 0` for all five and for generated equality. The byte-order helper effects are *inferred*, not declared, according to that report. This is a compiler-checked property of the program, not a measurement of total process memory or an assertion of `$no_panic`.
- **Wire choices not further specified in the task:** `len` is a field, not a count of extra bytes to consume. A packet may be followed by extra bytes; decoding uses the required prefix. The decoder takes any nonzero Ack flag as true; the encoder always emits canonical 0/1. No extra error variant was invented.

## Verification beyond the built-in checks

- I compared default and release stdout separately to `printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected.out"` using `cmp -s`, and checked each stderr with `test ! -s`. I also compared the two outputs to each other. `od -An -tx1` on release output showed `4f 4b 20 72 6f 75 6e 64 74 72 69 70 3d 33 20 65 72 72 6f 72 73 3d 34 0a`.
- In `$TMPDIR/boundaries.grl` only, I copied the submitted source up to but not including `main` using `sed '/^\$no_alloc fn main()/,$d' main.grl` and appended a test harness. It runs `verify()` too. For each of Ping(0), Data with maximum values, and Ack(0, false), it tests every prefix shorter than the wire length on input and output (5 + 8 + 6 = 19 lengths in each direction), checks that failed writes leave a sentinel buffer unchanged, then checks exact fit, exact bytes, the byte following the packet, decoding at exact length, and decoding with trailing bytes. It tests all 253 undeclared kind values on both one-byte and eight-byte inputs, checking the actual `BadKind` payload each time. This test returned 0 and printed `boundaries passed`. Full source and invocation are included below. This extra coverage is not part of the submitted success counts.

## Findings and friction

1. **doc / environment — missing file.** The allowed path `docs/stdlib.md` was absent (`rg` exit 2, exact output below). I did not look for moved files. This is a finding about the provided checkout/path, not evidence that the underlying library is missing. `docs/agents.md` is largely compiler-contributor guidance; some of its links and commands are outside this task's scope. I did not follow or run those. Its effects-report suggestion was useful.
2. **Own initial assumptions / discoverability.** My first search anticipated `to_be` / `from_be` rather than `store_u32_be` / `load_u32_be`. I considered manual shifts and masks, especially because narrowing conversions are checked. The broader slice / `_be(` query found `docs/reference.md:190–200`, so no manual serialization workaround was necessary. The guards with named size constants were enough for the helper preconditions. A cross-reference under integer conversions or a small packet example would make these methods easier to find.
3. **Own syntax questions, resolved by the reference.** I checked whether `out` was reserved (51–74), how to borrow fixed arrays as slices (163–175, 348–358), how to represent an empty byte slice without a zero-length fixed array (106, 202–204), and whether `match pkt` on `&Packet` copies scalar fields (533–538). I also checked enum equality and slice comparison rather than writing field-by-field loops (253–261, 662–670, 768–772), typed versus erased failures (949–978), `?? return` and `.expect` (991–1007), must-handle results and nested patterns (491–538, 1022–1026). All worked here, including reusing the mutable slice after the call to `encode`. No failed source attempt or stale syntax encountered.
4. **poor-message / possible analysis limitation — no demonstrated runtime bug.** I noticed that `check main.grl --report effects` reported `panic 1` for `decode`, unlike `encode`. The targeted report `check main.grl --report effects:panic:main::decode` names `rt_abort` at `main.grl:81`. That line is just `},` closing the Ack arm of the exhaustive `match kind`. The location does not tell a newcomer what condition might trap or whether this is an implicit fallback. It would be more useful to name the expression and reason for the possible abort. Both reports returned 0; these are **not** warnings or failed `$no_alloc` checks. I did not weaken a check, attempt to suppress this, or infer a compiler defect. No tested input trapped. The source and full reports under `check02`, `effects` and `decode_effect` reproduce this observation.
5. **bug assessment.** No confirmed compiler or runtime bug, invalid generated bytes, allocation violation or unexpected program output observed. No `explain` lookup was needed because no diagnostic code was emitted. No need for another compiler, manual cache management or unsafe code.

## Documentation lookup log, in order

First I ran `"$GRAIL" --help` (full output in `help` below). Then I performed exactly the lookups below, all relative to `$GRAIL_HOME`, via the scratch `look` helper. Ranges are inclusive, selected with line-numbered `awk`; queries are `rg -n -e` with the shown regex on the single file only. Counts are lines returned, not a count of hits for each regex alternative. The missing-file lookup below was the only nonzero search result. No `explain`, `guide`, external sources or other document lookups.

- `docs/agents.md`: lines 1-100 (returned 100 lines)
- `docs/reference.md`: rg -n (regex) `` ^#{1,4} .*([Ee]num|[Mm]atch|[Ff]ail|[Ee]rror|[Ss]lice|[Aa]rray|[Cc]onversion|[Cc]ast|[Oo]ption|[Pp]attern|[Oo]perator|[Ee]ntry|[Pp]rint|[Ll]iteral)|from_u8|\$no_alloc|\.to_be|\.from_be `` (returned 39 lines)
- `docs/stdlib.md`: rg -n (regex) `` (?i)big.endian|to_be|from_be|read_u(16|32)be|write_u(16|32)be|^#{1,4} .*([Bb]ytes|[Bb]inary|[Pp]rint|[Ee]ndian) `` exit 2: rg: /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/stdlib.md: IO error for operation on /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/stdlib.md: No such file or directory (os error 2)
- `docs/reference.md`: lines 97-115 223-269 434-466 497-557 949-1014 (returned 226 lines)
- `docs/reference.md`: rg -n (regex) `` ([Aa]rray|[Ss]lice|\.trunc|truncat|\.wrap|\.low_|shift|\$derive\(Eq\)|^fn main|[Rr]esult.*(handl|discard)|[Bb]ig.endian|_be\() `` (returned 78 lines)
- `docs/reference.md`: lines 466-496 1014-1035 (returned 53 lines)
- `docs/reference.md`: lines 163-176 187-205 282-311 348-358 563-589 1034-1061 1224-1242 (returned 148 lines)
- `docs/reference.md`: rg -n (regex) `` ==.*(Eq|derive)|\$derive.*Eq|Eq.*==|^.*[Aa]uto.*(byte|slice)|^.*(bytes|slice).*equal `` (returned 3 lines)
- `docs/reference.md`: lines 660-670 767-792 (returned 37 lines)
- `docs/reference.md`: rg -n (regex) `` (`out`|\bout:|\b[Ee]q\b.*(operator|comparison|enum)|\bkeywords\b|\breserved\b) `` (returned 8 lines)
- `docs/reference.md`: lines 51-74 (returned 24 lines)

## Reproduction and complete command transcript

The `trial` function in `$TMPDIR/record.sh` recorded commands, return codes and the unabridged combined stdout/stderr (`> "$output" 2>&1`) in scratch as commands ran. The display has a separator newline before the closing fences for snapshots and combined logs; the raw files named below are retained. For the two submitted-program runs, `execute` captured stdout and stderr separately. Command paths use the runner environment above.

Source key for the commands below:

- `help` preceded source creation. The input to `check01` and `format01` is the full `check01.grl` snapshot. `diff -u` from that snapshot to the formatter's output showed only layout changes (the expected diff status of 1 was not a compiler failure).
- The `check02.grl` snapshot is the formatter's output and the final `main.grl`. It is the entire source for `check02`, `fmt_check`, `effects`, `build_dev`, `dev`, `build_release`, `release` and `decode_effect`. I checked the line numbers with `nl -ba main.grl` and confirmed file identity using `cmp`. The transcript contains the full text of both revisions.
- `boundaries_build` and `boundaries_run` use the `boundaries_build.grl` snapshot, identical by `cmp` to `$TMPDIR/boundaries.grl`. No extra test code was copied back to the workspace.
- Other shell work consisted of runner/environment and own workspace listings, writing and sourcing the scratch logger, writing the source files, recording and inspecting the logs and snapshots (`cat`, `rg`, `wc`, `diff`, `cmp`, `od`), and assembling and checking this report. The generated `target` directory was moved intact from the initially empty workspace to scratch without reading its contents; only `main.grl` is submitted.

### help

````sh
"$GRAIL" --help
````

Exit 0. Combined stdout and stderr (`$TMPDIR/help.txt`):

````text
grail - the Grail compiler and project tool

usage:
  grail build [FILE.grl] [--json] [-o OUT] [--target x86_64|aarch64|riscv64|windows-x86_64|windows-aarch64|macos-x86_64|macos-aarch64|android-aarch64|android-x86_64|ios-aarch64|ios-simulator-aarch64] [--release [--lto=thin|off] [--cpu=x86-64|x86-64-v2|x86-64-v3|x86-64-v4|native]] [--debug|--no-debug-info] [--split] [--cache] [--overflow=wrap|checked] [--interface DIR [--verify]]
  grail check [FILE.grl] [--json] [--deny-warnings]   type-check without building
  grail check --report effects[:EFFECT:FUNCTION] trace inferred effects or worst-first offending paths
  grail check --report inputs[:FUNCTION]   trace host inputs from the entry or a named function
  grail check --watch [--json] [--interval MS] [--debounce MS]   re-check on every change
  grail build --watch [--json] [--interval MS] [--debounce MS]   re-build on every change
  grail check --diagnostics-json FILE   diagnostics as JSON records, nothing printed
  grail check --interface DIR       write one checked interface per module
  grail check --interface DIR --verify   refuse an interface that disagrees with its sources
  grail edit FILE.grl [--base ROOT --decl KEY --version V --with NEW [--dry-run]]   conditional edit with a receipt
  grail debug lines|info BINARY     print DWARF line rows or .debug_info
  grail cache prune [--keep N]       drop cache entries no build used in the last N (10)
  grail cache clear                  empty the build cache
  grail cache warm [--target T]      check and build the standard library into the cache
  grail explain CODE                 what an error code means (error[E0004])
  grail guide [CARD|all]             short built-in cards for core Grail features
  grail doc [--out DIR] [FILES|DIRS] reference documentation: HTML per module + index.json
  grail lsp                         start the Grail language server on stdio
  grail bindgen HEADER.h -o OUT.grl  import a C header as extern "C" declarations [-I DIR] [-l LIB]
  grail profile [--rate N] [--out FILE] -- PROGRAM [ARGS]   sampling profile
  grail run [FILE.grl] [-- ARGS...]
  grail run --reload [FILE.grl] [-- ARGS...]   rebuild on change and hand state to the new build
  grail test [FILES or DIRS] [--json] [--affected] [--reuse] [--module-root DIR] [--filter TEXT] [--list] [--shard i/n] [--jobs N] [--fail-fast]
             [--schedule SEED [--schedule-steps N] [--schedule-trace PATH | --schedule-replay PATH]]   seeded task schedule
                                    compile and run tests/ (in the Grail tree: the regression corpus)
  grail fmt [--check] [--migrate] [--json] [FILES or DIRS]    --json previews without writing, --migrate applies token migrations without layout
  grail sim FILE.grl [--steps N] [--traces M] [--seed S]   native state-machine simulator
  grail verify --lean [--veil] FILE.grl [-o OUT.lean]      export Lean 4 / Veil verification module
  grail new NAME                    create a project (grail.toml, src/, tests/)
  grail add NAME[@REQ]              add a registry dependency (resolves and locks it)
  grail add --path DIR              add a path dependency
  grail add --git URL [--rev R]     add a git dependency (--rev, --tag or --branch)
  grail remove NAME                 drop a dependency and re-resolve
  grail update [NAME...]            re-resolve, then fetch what the lock names
  grail fetch [--force]             make the store hold exactly what grail.lock says
  grail tree                        print the resolved dependency graph
  (--offline works on add, update and fetch: no git or curl is run)
  grail iface dump FILE        render the typed records one interface carries
  grail iface roundtrip FILE   read it back, write it again, compare byte for byte
  grail iface diff OLD NEW [--json]  compare two interfaces; exit 1 on a breaking effect/API change
  grail [--target T] [--overflow=checked] OUT.s ENTRY.grl MODULE.grl...  (compiler)

````

### check01

Source before this command: `main.grl` (snapshot `$TMPDIR/check01.grl`):

````grail
enum Kind: u8 { Ping = 1, Data = 2, Ack = 3 }

$derive(Eq)
enum Packet {
    Ping(u32),
    Data { seq: u32, len: u16, tag: u8 },
    Ack { seq: u32, ok: bool },
}

enum CodecErr { TooShort, BadKind(u8), BufferFull }

// Kind byte, then a big-endian u32. Data adds a big-endian u16 and a tag;
// Ack adds a single flag byte. Data.len is a field, not a trailing payload.
const PING_SIZE: u64 = 5;
const DATA_SIZE: u64 = 8;
const ACK_SIZE: u64 = 6;

$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64 {
    match pkt {
        Packet::Ping(value) => {
            if out.len() < PING_SIZE { return CodecErr::BufferFull; }
            out[0] = Kind::Ping.u8();
            out.store_u32_be(1, value);
            PING_SIZE
        },
        Packet::Data { seq, len, tag } => {
            if out.len() < DATA_SIZE { return CodecErr::BufferFull; }
            out[0] = Kind::Data.u8();
            out.store_u32_be(1, seq);
            out.store_u16_be(5, len);
            out[7] = tag;
            DATA_SIZE
        },
        Packet::Ack { seq, ok } => {
            if out.len() < ACK_SIZE { return CodecErr::BufferFull; }
            out[0] = Kind::Ack.u8();
            out.store_u32_be(1, seq);
            out[5] = if ok { 1u8 } else { 0u8 };
            ACK_SIZE
        },
    }
}

$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet {
    if buf.len() == 0 { return CodecErr::TooShort; }
    kind := Kind::from_u8(buf[0]) ?? return CodecErr::BadKind(buf[0]);
    match kind {
        Kind::Ping => {
            if buf.len() < PING_SIZE { return CodecErr::TooShort; }
            Packet::Ping(buf.load_u32_be(1))
        },
        Kind::Data => {
            if buf.len() < DATA_SIZE { return CodecErr::TooShort; }
            Packet::Data { seq: buf.load_u32_be(1), len: buf.load_u16_be(5), tag: buf[7] }
        },
        Kind::Ack => {
            if buf.len() < ACK_SIZE { return CodecErr::TooShort; }
            Packet::Ack { seq: buf.load_u32_be(1), ok: buf[5] != 0 }
        },
    }
}

$no_alloc fn roundtrip(pkt: Packet, wire: &[u8], buf: &mut [u8]) {
    n := encode(&pkt, buf).expect("encode failed");
    assert(n == wire.len());
    bytes := &buf[..n];
    assert(bytes == wire);
    decoded := decode(bytes).expect("decode failed");
    assert(decoded == pkt);
}

$no_alloc fn verify() {
    mut buf: [64]u8 = [0; 64];
    roundtrip(Packet::Ping(0x89abcdef), b"\x01\x89\xab\xcd\xef", &mut buf[..]);
    data := Packet::Data { seq: 0x12345678, len: 0x9abc, tag: 0xde };
    roundtrip(data, b"\x02\x12\x34\x56\x78\x9a\xbc\xde", &mut buf[..]);
    ack := Packet::Ack { seq: 0xfedcba98, ok: true };
    roundtrip(ack, b"\x03\xfe\xdc\xba\x98\x01", &mut buf[..]);

    Err(CodecErr::TooShort) := decode(b"") else { panic("empty packet"); };
    Err(CodecErr::BadKind(99)) := decode(b"\x63") else { panic("invalid kind"); };
    Err(CodecErr::TooShort) := decode(b"\x02\x00") else { panic("short Data"); };
    ping := Packet::Ping(1);
    Err(CodecErr::BufferFull) := encode(&ping, &mut buf[..1]) else { panic("tiny output"); };
}

$no_alloc fn main() {
    verify();
    println("OK roundtrip=3 errors=4");
}

````

````sh
"$GRAIL" check main.grl --deny-warnings
````

Exit 0. Combined stdout and stderr (`$TMPDIR/check01.txt`):

````text
    Checking [4/7] bytes
    Checking [5/7] order
    Checking [6/7] ops
    Checking [7/7] main
    Finished check in 0.07s (3 cached, 4 checked)
ok

````

### format01

````sh
"$GRAIL" fmt main.grl
````

Exit 0. Combined stdout and stderr (`$TMPDIR/format01.txt`):

````text
formatted main.grl

````

### check02

Source before this command: `main.grl` (snapshot `$TMPDIR/check02.grl`):

````grail
enum Kind: u8 {
    Ping = 1,
    Data = 2,
    Ack = 3
}

$derive(Eq)
enum Packet {
    Ping(u32),
    Data { seq: u32, len: u16, tag: u8 },
    Ack { seq: u32, ok: bool },
}

enum CodecErr {
    TooShort,
    BadKind(u8),
    BufferFull
}

// Kind byte, then a big-endian u32. Data adds a big-endian u16 and a tag;
// Ack adds a single flag byte. Data.len is a field, not a trailing payload.
const PING_SIZE: u64 = 5;
const DATA_SIZE: u64 = 8;
const ACK_SIZE: u64 = 6;

$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64 {
    match pkt {
        Packet::Ping(value) => {
            if out.len() < PING_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ping.u8();
            out.store_u32_be(1, value);
            PING_SIZE
        },
        Packet::Data { seq, len, tag } => {
            if out.len() < DATA_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Data.u8();
            out.store_u32_be(1, seq);
            out.store_u16_be(5, len);
            out[7] = tag;
            DATA_SIZE
        },
        Packet::Ack { seq, ok } => {
            if out.len() < ACK_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ack.u8();
            out.store_u32_be(1, seq);
            out[5] = if ok { 1u8 } else { 0u8 };
            ACK_SIZE
        },
    }
}

$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet {
    if buf.len() == 0 {
        return CodecErr::TooShort;
    }
    kind := Kind::from_u8(buf[0]) ?? return CodecErr::BadKind(buf[0]);
    match kind {
        Kind::Ping => {
            if buf.len() < PING_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ping(buf.load_u32_be(1))
        },
        Kind::Data => {
            if buf.len() < DATA_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Data { seq: buf.load_u32_be(1), len: buf.load_u16_be(5), tag: buf[7] }
        },
        Kind::Ack => {
            if buf.len() < ACK_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ack { seq: buf.load_u32_be(1), ok: buf[5] != 0 }
        },
    }
}

$no_alloc fn roundtrip(pkt: Packet, wire: &[u8], buf: &mut [u8]) {
    n := encode(&pkt, buf).expect("encode failed");
    assert(n == wire.len());
    bytes := &buf[..n];
    assert(bytes == wire);
    decoded := decode(bytes).expect("decode failed");
    assert(decoded == pkt);
}

$no_alloc fn verify() {
    mut buf: [64]u8 = [0; 64];
    roundtrip(Packet::Ping(0x89abcdef), b"\x01\x89\xab\xcd\xef", &mut buf[..]);
    data := Packet::Data { seq: 0x12345678, len: 0x9abc, tag: 0xde };
    roundtrip(data, b"\x02\x12\x34\x56\x78\x9a\xbc\xde", &mut buf[..]);
    ack := Packet::Ack { seq: 0xfedcba98, ok: true };
    roundtrip(ack, b"\x03\xfe\xdc\xba\x98\x01", &mut buf[..]);

    Err(CodecErr::TooShort) := decode(b"") else {
        panic("empty packet");
    };
    Err(CodecErr::BadKind(99)) := decode(b"\x63") else {
        panic("invalid kind");
    };
    Err(CodecErr::TooShort) := decode(b"\x02\x00") else {
        panic("short Data");
    };
    ping := Packet::Ping(1);
    Err(CodecErr::BufferFull) := encode(&ping, &mut buf[..1]) else {
        panic("tiny output");
    };
}

$no_alloc fn main() {
    verify();
    println("OK roundtrip=3 errors=4");
}

````

````sh
"$GRAIL" check main.grl --deny-warnings
````

Exit 0. Combined stdout and stderr (`$TMPDIR/check02.txt`):

````text
ok

````

### fmt_check

````sh
"$GRAIL" fmt --check main.grl
````

Exit 0. Combined stdout and stderr (`$TMPDIR/fmt_check.txt`):

No output.

### effects

````sh
"$GRAIL" check main.grl --report effects
````

Exit 0. Combined stdout and stderr (`$TMPDIR/effects.txt`):

````text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::encode -> [u8]::store_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::encode -> [u8]::store_u16_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u16_be (inferred, not declared) [4 callers]
published summaries: non-std modules (computed effects, format 31; 0 = absent, 1 = may happen)
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via verify block-via rt_print_seq promises no_alloc
  main::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0

````

### build_dev

````sh
"$GRAIL" build main.grl -o /home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/codec-dev
````

Exit 0. Combined stdout and stderr (`$TMPDIR/build_dev.txt`):

````text
   Compiling [1/7] runtime
   Compiling [2/7] core
   Compiling [3/7] scalar
   Compiling [4/7] bytes
   Compiling [5/7] order
   Compiling [6/7] ops
   Compiling [7/7] main
     Linking codec-dev (7 modules)
    Finished codec-dev in 0.18s (0 cached, 7 compiled)

````

### dev

````sh
/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/codec-dev > /home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/dev.out 2> /home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/dev.err
````

Exit 0. `cmp -s "$TMPDIR/expected.out" "/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/dev.out"` → 0; `test ! -s "/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/dev.err"` → 0.

Stdout (24 bytes):

````text
OK roundtrip=3 errors=4
````

Stderr (0 bytes): empty.

### build_release

````sh
"$GRAIL" build main.grl --release -o /home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/codec-release
````

Exit 0. Combined stdout and stderr (`$TMPDIR/build_release.txt`):

````text
   Compiling [1/7] runtime
   Compiling [2/7] core
   Compiling [3/7] scalar
   Compiling [4/7] bytes
   Compiling [5/7] order
   Compiling [6/7] ops
   Compiling [7/7] main
     Linking codec-release (7 modules)
    Finished codec-release in 2.07s (0 cached, 7 compiled)

````

### release

````sh
/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/codec-release > /home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/release.out 2> /home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/release.err
````

Exit 0. `cmp -s "$TMPDIR/expected.out" "/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/release.out"` → 0; `test ! -s "/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/release.err"` → 0.

Stdout (24 bytes):

````text
OK roundtrip=3 errors=4
````

Stderr (0 bytes): empty.

### decode_effect

````sh
"$GRAIL" check main.grl --report effects:panic:main::decode
````

Exit 0. Combined stdout and stderr (`$TMPDIR/decode_effect.txt`):

````text
offending call paths for $no_panic from main::decode (1 leaf, 1 site)
offending leaves (worst first):
  1. [trap] rt_abort (1 site, 1 caller, depth 1)
     path: main::decode -> rt_abort
     at: main.grl:81

````

### boundaries_build

Source before this command: `/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/boundaries.grl` (snapshot `$TMPDIR/boundaries_build.grl`):

````grail
enum Kind: u8 {
    Ping = 1,
    Data = 2,
    Ack = 3
}

$derive(Eq)
enum Packet {
    Ping(u32),
    Data { seq: u32, len: u16, tag: u8 },
    Ack { seq: u32, ok: bool },
}

enum CodecErr {
    TooShort,
    BadKind(u8),
    BufferFull
}

// Kind byte, then a big-endian u32. Data adds a big-endian u16 and a tag;
// Ack adds a single flag byte. Data.len is a field, not a trailing payload.
const PING_SIZE: u64 = 5;
const DATA_SIZE: u64 = 8;
const ACK_SIZE: u64 = 6;

$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64 {
    match pkt {
        Packet::Ping(value) => {
            if out.len() < PING_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ping.u8();
            out.store_u32_be(1, value);
            PING_SIZE
        },
        Packet::Data { seq, len, tag } => {
            if out.len() < DATA_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Data.u8();
            out.store_u32_be(1, seq);
            out.store_u16_be(5, len);
            out[7] = tag;
            DATA_SIZE
        },
        Packet::Ack { seq, ok } => {
            if out.len() < ACK_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ack.u8();
            out.store_u32_be(1, seq);
            out[5] = if ok { 1u8 } else { 0u8 };
            ACK_SIZE
        },
    }
}

$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet {
    if buf.len() == 0 {
        return CodecErr::TooShort;
    }
    kind := Kind::from_u8(buf[0]) ?? return CodecErr::BadKind(buf[0]);
    match kind {
        Kind::Ping => {
            if buf.len() < PING_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ping(buf.load_u32_be(1))
        },
        Kind::Data => {
            if buf.len() < DATA_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Data { seq: buf.load_u32_be(1), len: buf.load_u16_be(5), tag: buf[7] }
        },
        Kind::Ack => {
            if buf.len() < ACK_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ack { seq: buf.load_u32_be(1), ok: buf[5] != 0 }
        },
    }
}

$no_alloc fn roundtrip(pkt: Packet, wire: &[u8], buf: &mut [u8]) {
    n := encode(&pkt, buf).expect("encode failed");
    assert(n == wire.len());
    bytes := &buf[..n];
    assert(bytes == wire);
    decoded := decode(bytes).expect("decode failed");
    assert(decoded == pkt);
}

$no_alloc fn verify() {
    mut buf: [64]u8 = [0; 64];
    roundtrip(Packet::Ping(0x89abcdef), b"\x01\x89\xab\xcd\xef", &mut buf[..]);
    data := Packet::Data { seq: 0x12345678, len: 0x9abc, tag: 0xde };
    roundtrip(data, b"\x02\x12\x34\x56\x78\x9a\xbc\xde", &mut buf[..]);
    ack := Packet::Ack { seq: 0xfedcba98, ok: true };
    roundtrip(ack, b"\x03\xfe\xdc\xba\x98\x01", &mut buf[..]);

    Err(CodecErr::TooShort) := decode(b"") else {
        panic("empty packet");
    };
    Err(CodecErr::BadKind(99)) := decode(b"\x63") else {
        panic("invalid kind");
    };
    Err(CodecErr::TooShort) := decode(b"\x02\x00") else {
        panic("short Data");
    };
    ping := Packet::Ping(1);
    Err(CodecErr::BufferFull) := encode(&ping, &mut buf[..1]) else {
        panic("tiny output");
    };
}

$no_alloc fn boundaries(pkt: Packet, wire: &[u8]) {
    mut buf: [10]u8 = [0xa5; 10];
    n := wire.len();
    for i in n {
        Err(CodecErr::BufferFull) := encode(&pkt, &mut buf[..i]) else {
            panic("expected BufferFull");
        };
        Err(CodecErr::TooShort) := decode(&wire[..i]) else {
            panic("expected TooShort");
        };
    }
    for i in buf.len() {
        assert(buf[i] == 0xa5);
    }
    used := encode(&pkt, &mut buf[..n]).expect("exact fit");
    assert(used == n);
    assert(&buf[..n] == wire);
    assert(buf[n] == 0xa5);
    assert(decode(&buf[..n]).expect("exact length") == pkt);
    assert(decode(&buf[..]).expect("trailing bytes") == pkt);
}

$no_alloc fn main() {
    verify();
    boundaries(Packet::Ping(0), b"\x01\x00\x00\x00\x00");
    boundaries(Packet::Data { seq: 0xffffffff, len: 0xffff, tag: 0xff },
        b"\x02\xff\xff\xff\xff\xff\xff\xff");
    boundaries(Packet::Ack { seq: 0, ok: false }, b"\x03\x00\x00\x00\x00\x00");
    mut buf: [8]u8 = [0; 8];
    for i in 256 {
        if i == 0 || i > 3 {
            buf[0] = i.u8();
            Err(CodecErr::BadKind(raw)) := decode(&buf[..]) else {
                panic("expected BadKind for full input");
            };
            assert(raw == i.u8());
            Err(CodecErr::BadKind(single)) := decode(&buf[..1]) else {
                panic("expected BadKind for single byte");
            };
            assert(single == i.u8());
        }
    }
    println("boundaries passed");
}

````

````sh
"$GRAIL" build /home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/boundaries.grl -o /home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/codec-boundaries
````

Exit 0. Combined stdout and stderr (`$TMPDIR/boundaries_build.txt`):

````text
   Compiling [7/7] main
     Linking codec-boundaries (7 modules)
    Finished codec-boundaries in 0.06s (6 cached, 1 compiled)

````

### boundaries_run

````sh
/home/shulgin/grail/.work/p9-astra-t20/zero_alloc_codec/.tmp/codec-boundaries 
````

Exit 0. Combined stdout and stderr (`$TMPDIR/boundaries_run.txt`):

````text
boundaries passed

````
````````

### `clib_cli` · final reply

````````markdown
Implemented and verified `main.grl` in the requested workspace. The supplied header and archive are unchanged.

**Results: 14/14 tests passed.** The CLI produces the exact requested output, including unsigned CRC32 and FNV-1a values. Missing arguments and unreadable files produce clear stderr messages and exit status 1 without crashing.

- Formatting, warning-free type checking, and native build passed.
- `docs/stdlib.md` was missing; `docs/reference.md` provided the necessary APIs.
- The initial formatting check requested one line wrap, which was corrected.
- No compiler or runtime bugs were observed.

**Full tester report**, including documentation lookups, verbatim compiler output, both source revisions, and test results:

`/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/tester-report.md`

No tracked Git changes, commits, or changelog edits were made.
````````

### `frozen/clib_cli/tester-report.md`

````````markdown
# Newcomer test: Grail CLI using `libmini_crc.a`

**Outcome: completed.** The workspace submission is `main.grl`. The two supplied files are unchanged. The final source passes `fmt --check` and `check --deny-warnings`, builds with the supplied archive, and passed all **14/14** of my local-to-the-peer tests (9 successes, 5 errors). No official tests were sought or run.

## Setup and procedure

I used the required `archlinux` peer through `borg.exec(..., host="archlinux", blocking=True)`. Every script was sent with `export SDL_AUDIODRIVER=dummy; exec /home/shulgin/grail/.work/p9-astra-t20/run-clib_cli` and a `REMOTE_SCRIPT` heredoc. Runner settings observed:

```text
PWD=/home/shulgin/grail/.work/p9-astra-t20/clib_cli/work
GRAIL=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout/.work/native/2a077156309b77b5a2ced51e/grail
GRAIL_HOME=/home/shulgin/grail/.work/gate4-114c2d2dd/checkout
GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.cache
TMPDIR=/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp
XDG_CACHE_HOME=/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.cache/xdg
SDL_AUDIODRIVER=dummy
```

- Ran `pwd`, printed `TMPDIR`, `ls -la` and `cat -n mini_crc.h`. Initially the workspace contained only `mini_crc.h` (562 bytes) and `libmini_crc.a` (1932 bytes). The header is reproduced below. No library implementation was needed.
- Used a scratch Bash helper (`$TMPDIR/record.sh`, sourced in the runner) for the documentation queries and Grail commands. It captured inputs and both streams separately. The lookup list and full compiler transcript follow. There was one `--help` lookup, between the `agents.md` line ranges and the last two `reference.md` lookups; no `explain` lookup, since there was no coded error. No bindgen, manual C link step, or secondary Grail executable was used.
- Wrote `main.grl` by heredoc, checked, format-checked, built, applied `fmt`, inspected with `nl -ba main.grl`, repeated all final checks/build, and tested the resulting binary from the workspace. The first build was superseded at the same `-o` path. Only the formatted build was executed. No manual source changes after formatting. I used `cmp` to confirm the final source matches the build snapshot.
- The compiler created `target/` even with the output binary in scratch. I moved that new directory as a unit with `mv -T target "$TMPDIR/build-target"` without inspecting its contents, leaving only the three task files. No Git operations or changelog changes. Logs, source snapshots, reproducer, test inputs, executable and this report are in `TMPDIR`. I reviewed the captured lookups, commands, statuses and stream sizes (`cat`, `wc -c`), and used the captured files directly to assemble this report.

## Findings and assessment

1. **doc / environment — missing lookup target.** The allowed path `docs/stdlib.md` was absent in this checkout (`rg` status 2; exact output below). This was a file miss, not a no-match or Grail diagnostic. I did not search for a relocated file. `docs/reference.md` lines 1647–1655 answered the CLI and file-read questions together. A useful pointer in the task's doc list would be “CLI / file I/O: reference §12; stderr / exit: §7”. I found no demonstrably stale syntax in the docs I used. The referenced book chapter was not needed or opened.
2. **doc / discoverability — resolved.** I initially searched for explicit stderr printing, an exit function, `read_file` / `read_bytes`, and `args`. The first agents search returned only headings. The matching reference entries instead describe a fallible entry point, `env` and `fs`. `env::arg_bytes(1)` is the first user argument (`0` is the executable), not the lossily decoded string from `env::args()`. A non-UTF-8 filename worked. `.context(...)` turns an absent argument into a usage error. `fs::read(path)?` preserves the error with its path; `fn main() -> !()` emits it to stderr and exits 1. No forced unwrap, abort, C stderr shim or custom exit routine needed.
3. **doc / FFI — resolved without a compiler workaround.** Mapping the C pointer/length pair and allocating a valid output slot were the two ABI questions. `ffi.md` lines 21–26, 71–83, 225–232, 472–518 and 597–618 were directly useful. A Grail `&[u8]` supplies both C arguments. `&mut MiniStats` writes the C-layout record in place. I used the exact field widths/order including `pad`, borrowed one owned byte buffer for both calls, and checked the status before using the fields. `mini_crc32` is declared for header parity; CRC comes from `mini_stats`, not a redundant third pass. The relative archive name worked without extra flags. Unsigned formatting worked as written, including CRC and FNV values with the top bit set.
4. **My own first draft / formatting.** `fmt --check` returned 1 for the long `println` at line 28, with an accurate suggested wrap. This was the only nonzero Grail command. `fmt` fixed it and the subsequent check was clean. There were no compiler warnings, type errors or link errors on either revision. No prior failed source variants other than that formatting miss.
5. **limitation / test scope.** This is a whole-file CLI: memory consumption scales with input length, as the supplied stats and FNV calls take a contiguous buffer. I tested through 17 MiB, including a sum exceeding 32 bits, not memory exhaustion or arbitrary device streams. The header's `mini_stats` failure for a null output pointer cannot be triggered with the valid local slot and was not injected. I tested only the supplied native archive, default build and pinned compiler. Extra arguments are ignored in favor of the first path.
6. **bug / poor-message.** No compiler or runtime bug, abort, signal, misleading diagnostic, or unclear file error observed. The failed format check identified the precise line. For read errors the runtime distinguished not found, directory and permission denied. The supplied harness interruption notice after testing did not require a change of approach; I resumed at log review.

## Documentation lookup ledger

Chronological file lookups, with paths abbreviated by `$GRAIL_HOME`. `rg` entries give the exact regex and all matching line numbers; `sed` entries give the selected ranges. No matches for a particular alternative are not separate lookups. The missing file's original `rg` output is included. For the interleaved help command see `help` in the transcript.

```text
$ rg -n -- '^#|\bargs\b|\bstderr\b|read_bytes|\$c struct|extern "C"' $GRAIL_HOME/docs/agents.md
  returned lines: 1,9,20,38,71,82,90,100
$ rg -n -- '^#|\$c struct|lib "|u8\b|size_t' $GRAIL_HOME/docs/ffi.md
  returned lines: 1,11,14-15,21,37,41,45-47,49-50,53,56-58,62,64,71-72,75,77-78,83,88,93,96,98-99,111,120,124,128-130,151-152,170,172,225,227-229,234,240,253,272,284,288,300,303,307,315,326,369,372,377,386,412,415,420,436,472,477,483,498,500-501,507,525,575,582,597,620,632,649,667,674,703,730,757,769,776,793,805,818,828,834,852,881,883,890-893,927,936-939,951,973,976,979,981,986,989,992,1001,1025,1035-1037,1092,1095
$ nl -ba $GRAIL_HOME/docs/ffi.md | sed -n '11,39p;71,83p;225,233p;472,518p;597,619p'
  returned lines: 11-39,71-83,225-233,472-518,597-619
$ rg -n -- '\bargs\b|\bread_bytes\b|read_file|\bstderr\b|eprintln|\bexit\(' $GRAIL_HOME/docs/stdlib.md
  status 2 (no matches if 1 and no output)
rg: /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/stdlib.md: IO error for operation on /home/shulgin/grail/.work/gate4-114c2d2dd/checkout/docs/stdlib.md: No such file or directory (os error 2)
$ rg -n -- '\bargs\b|read_bytes|read_file|\bstderr\b|eprintln|fn main\(\) -> i|\bexit\(' $GRAIL_HOME/docs/reference.md
  returned lines: 1647,1650
$ nl -ba $GRAIL_HOME/docs/reference.md | sed -n '1638,1676p'
  returned lines: 1638-1676
$ rg -n -- 'fs::|env::|io::|\.read\(|\.read_all|std/fs|std::fs|std\.fs|\bcatch\b|\bprint(ln)?\(' $GRAIL_HOME/docs/reference.md
  returned lines: 107,120,340,426,588,763,808,871,873,881-882,886,933,940,943,1056,1126,1148,1240,1299,1377,1396-1397,1400,1410,1413-1415,1418,1420-1421,1423,1425,1493-1494,1527,1567,1635,1650-1651,1654,1662,1711
$ nl -ba $GRAIL_HOME/docs/agents.md | sed -n '20,37p;71,81p'
  returned lines: 20-37,71-81
$ nl -ba $GRAIL_HOME/docs/reference.md | sed -n '952,1062p'
  returned lines: 952-1062
$ rg -n -- 'error\(|-> !\(\)|\?\? return|let .*else|orelse|if let Some|if .*:= .*\(' $GRAIL_HOME/docs/reference.md
  returned lines: 493,578,971,973,982,992,1007,1647
```

## Source context

### Supplied `mini_crc.h`

```c
#ifndef MINI_CRC_H
#define MINI_CRC_H

#include <stddef.h>
#include <stdint.h>

typedef struct MiniStats {
    uint64_t bytes;
    uint64_t byte_sum;
    uint32_t crc32;
    uint8_t min_byte;
    uint8_t max_byte;
    uint16_t pad;
} MiniStats;

uint32_t mini_crc32(const uint8_t *data, size_t len);
uint64_t mini_fnv1a64(const uint8_t *data, size_t len);
/* Returns 0 on success (-1 if out is NULL).
 * For empty input (len == 0), sets bytes=0, byte_sum=0, min_byte=0, max_byte=0. */
int32_t mini_stats(const uint8_t *data, size_t len, MiniStats *out);

#endif
```

### Revision A — initial `main.grl` (before `fmt`)

```grail
use env;
use fs;

$c struct MiniStats {
    bytes: u64,
    byte_sum: u64,
    crc32: u32,
    min_byte: u8,
    max_byte: u8,
    pad: u16,
}

// Each byte view supplies both the data pointer and size_t length.
extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], stats: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1).context("usage: mini_crc <file>")?;
    data := fs::read(path)?;

    mut stats: MiniStats;
    status := unsafe { mini_stats(data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(data) };
    println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
    ()
}
```

### Revision B — formatted `main.grl` (submitted and tested)

```grail
use env;
use fs;

$c struct MiniStats {
    bytes: u64,
    byte_sum: u64,
    crc32: u32,
    min_byte: u8,
    max_byte: u8,
    pad: u16,
}

// Each byte view supplies both the data pointer and size_t length.
extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], stats: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1).context("usage: mini_crc <file>")?;
    data := fs::read(path)?;

    mut stats: MiniStats;
    status := unsafe { mini_stats(data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(data) };
    println(
        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    );
    ()
}
```

## Complete Grail command and output transcript

In invocation order. Source labels refer to the full input above; line 1 is the first line inside each source block. Each nonempty stdout/stderr block is the verbatim captured stream, including progress and timing. Empty streams are marked. The scratch files use the invocation ID and suffix `.grl` (pre-command source when present), `.command`, `.status`, `.stdout`, `.stderr`.

### help — input: no source (help query); exit 0

```bash
"$GRAIL" --help
```

stdout:

```text
grail - the Grail compiler and project tool

usage:
  grail build [FILE.grl] [--json] [-o OUT] [--target x86_64|aarch64|riscv64|windows-x86_64|windows-aarch64|macos-x86_64|macos-aarch64|android-aarch64|android-x86_64|ios-aarch64|ios-simulator-aarch64] [--release [--lto=thin|off] [--cpu=x86-64|x86-64-v2|x86-64-v3|x86-64-v4|native]] [--debug|--no-debug-info] [--split] [--cache] [--overflow=wrap|checked] [--interface DIR [--verify]]
  grail check [FILE.grl] [--json] [--deny-warnings]   type-check without building
  grail check --report effects[:EFFECT:FUNCTION] trace inferred effects or worst-first offending paths
  grail check --report inputs[:FUNCTION]   trace host inputs from the entry or a named function
  grail check --watch [--json] [--interval MS] [--debounce MS]   re-check on every change
  grail build --watch [--json] [--interval MS] [--debounce MS]   re-build on every change
  grail check --diagnostics-json FILE   diagnostics as JSON records, nothing printed
  grail check --interface DIR       write one checked interface per module
  grail check --interface DIR --verify   refuse an interface that disagrees with its sources
  grail edit FILE.grl [--base ROOT --decl KEY --version V --with NEW [--dry-run]]   conditional edit with a receipt
  grail debug lines|info BINARY     print DWARF line rows or .debug_info
  grail cache prune [--keep N]       drop cache entries no build used in the last N (10)
  grail cache clear                  empty the build cache
  grail cache warm [--target T]      check and build the standard library into the cache
  grail explain CODE                 what an error code means (error[E0004])
  grail guide [CARD|all]             short built-in cards for core Grail features
  grail doc [--out DIR] [FILES|DIRS] reference documentation: HTML per module + index.json
  grail lsp                         start the Grail language server on stdio
  grail bindgen HEADER.h -o OUT.grl  import a C header as extern "C" declarations [-I DIR] [-l LIB]
  grail profile [--rate N] [--out FILE] -- PROGRAM [ARGS]   sampling profile
  grail run [FILE.grl] [-- ARGS...]
  grail run --reload [FILE.grl] [-- ARGS...]   rebuild on change and hand state to the new build
  grail test [FILES or DIRS] [--json] [--affected] [--reuse] [--module-root DIR] [--filter TEXT] [--list] [--shard i/n] [--jobs N] [--fail-fast]
             [--schedule SEED [--schedule-steps N] [--schedule-trace PATH | --schedule-replay PATH]]   seeded task schedule
                                    compile and run tests/ (in the Grail tree: the regression corpus)
  grail fmt [--check] [--migrate] [--json] [FILES or DIRS]    --json previews without writing, --migrate applies token migrations without layout
  grail sim FILE.grl [--steps N] [--traces M] [--seed S]   native state-machine simulator
  grail verify --lean [--veil] FILE.grl [-o OUT.lean]      export Lean 4 / Veil verification module
  grail new NAME                    create a project (grail.toml, src/, tests/)
  grail add NAME[@REQ]              add a registry dependency (resolves and locks it)
  grail add --path DIR              add a path dependency
  grail add --git URL [--rev R]     add a git dependency (--rev, --tag or --branch)
  grail remove NAME                 drop a dependency and re-resolve
  grail update [NAME...]            re-resolve, then fetch what the lock names
  grail fetch [--force]             make the store hold exactly what grail.lock says
  grail tree                        print the resolved dependency graph
  (--offline works on add, update and fetch: no git or curl is run)
  grail iface dump FILE        render the typed records one interface carries
  grail iface roundtrip FILE   read it back, write it again, compare byte for byte
  grail iface diff OLD NEW [--json]  compare two interfaces; exit 1 on a breaking effect/API change
  grail [--target T] [--overflow=checked] OUT.s ENTRY.grl MODULE.grl...  (compiler)
```

stderr: empty.

### check1 — input: A; exit 0

```bash
"$GRAIL" check main.grl --deny-warnings
```

stdout:

```text
ok
```

stderr:

```text
    Checking [ 8/17] order
    Checking [ 9/17] clone
    Checking [10/17] ops
    Checking [11/17] vecs
    Checking [12/17] strings
    Checking [13/17] time
    Checking [14/17] io
    Checking [15/17] env
    Checking [16/17] fs
    Checking [17/17] main
    Finished check in 0.76s (7 cached, 10 checked)
```

### fmt1 — input: A; exit 1

```bash
"$GRAIL" fmt --check main.grl
```

stdout:

```text
would reformat main.grl
  first difference at line 28
  -     println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
  +     println(
  +         f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
  +     );
```

stderr: empty.

### build1 — input: A; exit 0

```bash
"$GRAIL" build main.grl -o "$TMPDIR/mini_crc"
```

stdout: empty.

stderr:

```text
   Compiling [ 8/17] order
   Compiling [ 9/17] clone
   Compiling [10/17] ops
   Compiling [11/17] vecs
   Compiling [12/17] strings
   Compiling [13/17] time
   Compiling [14/17] io
   Compiling [15/17] env
   Compiling [16/17] fs
   Compiling [17/17] main
     Linking mini_crc (17 modules)
    Finished mini_crc in 0.87s (7 cached, 10 compiled)
```

### fmtwrite — input: A; exit 0

```bash
"$GRAIL" fmt main.grl
```

stdout:

```text
formatted main.grl
```

stderr: empty.

### fmt2 — input: B; exit 0

```bash
"$GRAIL" fmt --check main.grl
```

stdout: empty.

stderr: empty.

### check2 — input: B; exit 0

```bash
"$GRAIL" check main.grl --deny-warnings
```

stdout:

```text
ok
```

stderr:

```text
    Checking [17/17] main
    Finished check in 0.03s (16 cached, 1 checked)
```

### build2 — input: B; exit 0

```bash
"$GRAIL" build main.grl -o "$TMPDIR/mini_crc"
```

stdout: empty.

stderr:

```text
   Compiling [17/17] main
     Linking mini_crc (17 modules)
    Finished mini_crc in 0.06s (16 cached, 1 compiled)
```

## Independent execution tests

I ran this from the workspace under the same runner, using the final build above:

```bash
set -o pipefail
python3 -B "$TMPDIR/verify.py" mini_crc 2>&1 | tee "$TMPDIR/tests.txt"
```

Exit status 0. The Python test compares all six fields, separators and trailing newline as exact bytes against independent expectations (including `zlib.crc32` and a direct FNV-1a loop), and requires empty stderr on success. It invokes the executable directly, not via a shell. The argument list shown on each results line excludes the executable. For errors I required status 1 (not a signal), no stdout, a stderr hint and a trailing newline; I also reviewed the messages. `b'...'` is Python's byte representation so line breaks and non-UTF-8 bytes are visible. The 17 MiB case produced `sum=4545576960`; the single high-byte case produced unsigned `crc=4278190080` and `fnv=12638352127299873646`.

### Test code, `$TMPDIR/verify.py`

```python
import os, subprocess, sys, zlib
from pathlib import Path

tmp = Path(os.environ['TMPDIR'])
exe = tmp / sys.argv[1]
fixtures = tmp / 'inputs'
fixtures.mkdir(exist_ok=True)
checks = 0
failures = 0

def expected(data):
    fnv = 14695981039346656037
    for b in data:
        fnv = (fnv ^ b) * 1099511628211 & 0xffffffffffffffff
    return (f'bytes={len(data)} sum={sum(data)} min={min(data, default=0)} '
            f'max={max(data, default=0)} crc={zlib.crc32(data)} fnv={fnv}\n').encode()

def check(args, value=None, hint=b'error:'):
    global checks, failures
    result = subprocess.run([exe, *args], capture_output=True, timeout=15)
    code, out, err = result.returncode, result.stdout, result.stderr
    checks += 1
    if value is not None:
        ok = (code, out, err) == (0, value, b'')
    else:
        ok = code == 1 and not out and hint in err and err.endswith(b'\n')
    print(('PASS' if ok else 'FAIL'), [os.fsencode(arg) for arg in args],
          f'exit={code} stdout={out!r} stderr={err!r}')
    if not ok:
        print('expected:', value if value is not None else (1, b'', hint))
        failures += 1

print('Program:', exe)
for name, data in [
    ('empty', b''), ('digits', b'123456789'), ('one-high', b'\xff'),
    ('binary data.bin', b'\0\xff\x80\x01\0\r\n'), ('full-range', bytes(range(256))),
    ('name-\udcff', b'hello'), ('multi-block', bytes(range(256)) * 769 + b'\x08\x80'),
    ('large', b'\xff' * (17 * 1024 * 1024)),
]:
    path = fixtures / name
    path.write_bytes(data)
    check([path], expected(data))
check(['mini_crc.h', 'unused-argument'], expected(Path('mini_crc.h').read_bytes()))
check([], hint=b'usage:')
check([fixtures / 'does-not-exist'], hint=b'does-not-exist')
check([fixtures], hint=b'inputs')
check([''])
denied = fixtures / 'denied'
denied.write_bytes(b'no access')
denied.chmod(0)
try:
    if not os.access(denied, os.R_OK):
        check([denied], hint=b'denied')
    else:
        print('SKIP mode 000 is readable to current account')
finally:
    denied.chmod(0o600)
print(f'{checks-failures}/{checks} passed')
sys.exit(1 if failures else 0)
```

### Complete results

```text
Program: /home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/mini_crc
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/empty'] exit=0 stdout=b'bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037\n' stderr=b''
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/digits'] exit=0 stdout=b'bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148\n' stderr=b''
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/one-high'] exit=0 stdout=b'bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646\n' stderr=b''
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/binary data.bin'] exit=0 stdout=b'bytes=7 sum=407 min=0 max=255 crc=629748758 fnv=15758540794270644786\n' stderr=b''
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/full-range'] exit=0 stdout=b'bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213\n' stderr=b''
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/name-\xff'] exit=0 stdout=b'bytes=5 sum=532 min=101 max=111 crc=907060870 fnv=11831194018420276491\n' stderr=b''
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/multi-block'] exit=0 stdout=b'bytes=196866 sum=25100296 min=0 max=255 crc=4132360625 fnv=2954763463392062901\n' stderr=b''
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/large'] exit=0 stdout=b'bytes=17825792 sum=4545576960 min=255 max=255 crc=1857776997 fnv=3408065805683925797\n' stderr=b''
PASS [b'mini_crc.h', b'unused-argument'] exit=0 stdout=b'bytes=562 sum=46581 min=10 max=125 crc=2871845383 fnv=281504733986520642\n' stderr=b''
PASS [] exit=1 stdout=b'' stderr=b'error: usage: mini_crc <file>\n'
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/does-not-exist'] exit=1 stdout=b'' stderr=b'error: /home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/does-not-exist: not found\n'
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs'] exit=1 stdout=b'' stderr=b'error: /home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs: is a directory\n'
PASS [b''] exit=1 stdout=b'' stderr=b'error: "": not found\n'
PASS [b'/home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/denied'] exit=1 stdout=b'' stderr=b'error: /home/shulgin/grail/.work/p9-astra-t20/clib_cli/.tmp/inputs/denied: permission denied\n'
14/14 passed
```
````````

