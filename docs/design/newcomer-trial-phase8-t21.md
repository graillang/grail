# Gate 5 Newcomer Trial 21 — Grail 17e9526c0 (Phase 8)

**Verdict: NOT CLEAN. Trial 22 was not launched.** The programs all passed; the newcomer experience did not. The four logs alone contain reproducible documentation issues and limitations. A documented alternative, a later clarification or a passing executable does not cancel those findings.

| Task | Official grader | fmt --check | check --no-cache --deny-warnings | build --no-cache | Confirmed items in the tester log |
|---|---|---|---|---|---|
| `http_server` | PASS | PASS | PASS | PASS | D1, L1 |
| `generic_btree` | PASS | PASS | PASS | PASS | D2, D3, D4, D5 |
| `zero_alloc_codec` | PASS | PASS | PASS | PASS | D2, D5, D6 |
| `clib_cli` | PASS | PASS | PASS | PASS | D2, D7, L2, L3 |
| **Total** | **4/4** | **4/4** | **4/4** | **4/4** | **13 tester observations** |

| Accounting basis | doc | limitation | bug | poor-message |
|---|---:|---:|---:|---:|
| In the four logs, one observation per task and issue | 10 | 3 | 0 | 0 |
| Distinct after merging the repeated raw-example and missing-flag reports | 7 | 3 | 0 | 0 |
| Additional coordinator findings only, not attributed to testers | 1 | 0 | 0 | 1 |
| **All distinct findings, including supplemental probes** | **8** | **3** | **0** | **1** |

**Integrity:** 0 forbidden tester reads found; 0 model changes, fallbacks or rate limits observed. No submission file changed during verification. The zero-finding gate fails on either counting basis. No Trial 22 directory, tester, build or grade was initiated by this coordinator.

## Provenance and isolation

- Peer `archlinux` only (`borg.exec(..., host="archlinux")`). Shell prelude: `ulimit -c 0`, `SDL_AUDIODRIVER=dummy`. All writes under `/home/shulgin/grail/.work/p9-astra-t21/` (below, `ROOT`); coordinator files in `ROOT/_audit`. No local file prep, project tests, builds, formatting or grading. The user-specified checkout and main checkout were not edited. Initial and final tracked-file status of the pinned checkout was empty (`GIT_OPTIONAL_LOCKS=0 git status --porcelain --untracked-files=no`).
- `GRAIL_HOME=/home/shulgin/grail/.work/gate4-17e9526c0/checkout`; `git rev-parse HEAD` = `17e9526c0a525e70878135e825715625d6963c98`. Compiler `GRAIL_COMPILER=$GRAIL_HOME/.work/native/6ca2ac811f77d6440b9b4323/grail`; SHA-256 `927af97f69c24223a1a6fffe251a531dd8b5ce10ea0171fb03d974dc9192b80a`. Verified before preparation, before grading and at the end. First host-name command `hostname` was absent; `uname -n` identified the peer. No trial work was started before pin verification.
- Read `tests/design-completion/newcomer-p5/tasks.json` and `tools/grade-newcomer-p5.mjs` in that checkout. Each independent tester was sent only its verbatim `brief`, own path, CLI fixture path if applicable, compiler/prelude, 36 verified public Markdown paths (27 chapters and 9 docs), permitted compiler usage and blind-run instructions. No history, hints, grading criteria, private examples, implementations, or other submissions supplied. No follow-up coaching. Four fresh sessions ran concurrently. `borg.wait_agent` plus asynchronous completion messages reported all four; the last wait confirmed four already reported. No child-status polling.
- Fresh subdirectories `cache`, `tmp`, `xdg_cache` per task were checked writable and exported as `GRAIL_CACHE_DIR`, `TMPDIR`, `XDG_CACHE_HOME`. Coordinator verification used the separate `_audit` equivalents, not tester caches. `--compiler` explicitly bypassed grader line 208's `buildCompiler()` fallback; each `--dir` was the actual child of `ROOT`, as required by grader lines 206–223. Bun 1.4.5. The grader runs the tree and codec in both native and release modes. Independent checks used `main.grl` relative to the task, with no `-o` or grader shortcuts.
- The checked-in C fixture contained only `mini_crc.h` and `mini_crc.c`. Only those two files were copied to `clib_cli/clib/`. Built the promised archive there using `cc -std=c99 -O2 -Wall -Wextra -Werror -c "$PWD/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"` and `ar rcs "$PWD/clib/libmini_crc.a" "$TMPDIR/mini_crc.o"` from `clib_cli/`, removing only the transient object. Flags match grader lines 58–68. Later, the official grader itself rebuilt the fixture in `clib_cli/`; the archives are byte-identical. The submission links `clib/libmini_crc.a`.
- A peer link dropped once while transferring audit metadata after grading. The same peer reconnected; HEAD, compiler and all eight pre-grade file hashes were reconfirmed before continuing. This was transport only, not a model rate limit or fallback. No other compute host or provider used.

## Tester audit

Model pin for coordinator and every tester: **openai / gpt-6.3-astra / max / standard**. Checked coordinator via `list_agents` and `list_models.current`, each spawn receipt, then `inspect_agent(target=..., limit=1000, include_tools=True)` and final team settings. Compared all 130 inspected message entries with the session journals (38/34/32/26). Inspection abbreviates long arguments, so I also reviewed the full public tool-call arguments from `history_index` and expanded outputs when needed. There were 61 calls: 60 Python orchestration calls plus one status message. `calls.log` gives session IDs, call sequences, wrapper checks, warnings and hashes of the extracted public call arguments. The wrapper counts there are static call sites, not shell subcommands; e.g. CLI log appends also route through `run`. No reconfiguration, delegation, alternate inference tool, rate-limit result or fallback notice. The zero count is based on exposed session metadata, receipts and transcript evidence, not an inference-provider internal attestation.

| Tester | Calls | Path and action review | Forbidden reads |
|---|---:|---|---:|
| `t21-http_server` | 18 | Sequence 4 fixed remote wrapper; 8–21 chapter extracts/searches including explicit 27+9 brace list for `flush`/`stdout`; 23–41 own `main.grl`, log, `tmp/command.out`, `tmp/selftest.py`, `tmp/limits.py`, `target/`, loopback clients only. | 0 |
| `t21-generic_btree` | 16 | 4 remote wrapper; 8–14, 25 public generics/methods/collections, ownership, vectors, numeric and related chapters plus reference/testing, compiler help. 17–38 own files, `target` search for `main`, `tmp/stress.grl`, local-to-task binaries and comparisons. | 0 |
| `t21-zero_alloc_codec` | 15 | 2 progress message, 6 wrapper; 9–16 and 23–30 public chapter/reference/testing/agents/packages/authority/diagnostic lookups and help. 19–34 own codec and log, effects, `target`, temporary edge harness and captures. | 0 |
| `t21-clib_cli` | 12 | 4 wrapper and own `clib/mini_crc.{h,c}`; 7–12 and 24–26 FFI, host-I/O, errors, library, cheatsheet, FFI/reference/style Markdown only. 14–28 own bindings, log, `target/`, temporary binary files and self-tests. | 0 |

I checked path expansions, command prefixes, search scopes, test helpers and file creation, not only tool names. No `docs/design`, `compiler`, `lib`, `tests`, `tools`, changelog, history, siblings or additional sources opened by testers. Literal “compiler/tool bug” in three log appends is prose, not a path; no checkout glob broader than the allowed set. Instrumentation in the appendices using `compiler/` or `lib/` is the **coordinator's** independent read-only triage, never supplied to a tester. Compiler-internal dependency resolution is not a tester source read. Log writes began during discovery and continued through verification for each agent. The initial result, source and log hashes and the exact command list are included below. The raw Markdown logs retain every byte, including the two backspaces on HTTP log line 23; use byte-oriented extraction rather than copying rendered text if necessary.

## Independent source and behavior audit

- **HTTP:** `main.grl:7–30` computes byte lengths, sends `Connection: close`, implements all routes and shuts down the listener before replying `bye`. `:41–77` defers stream close, bounds the request head at 65,536 bytes, recognizes split delimiters and drains a declared body with 3,000 ms read timeouts. `:79–93` binds loopback port 0, announces the assigned port, moves streams to tasks and joins before deferred listener close. No proof of leak freedom is inferred from a clean check. Replayed both the saved draft and the final scenario tests, including 128 echoes with a separate partial request, refusal during draining, resets and idle timeout. Final low-FD run: 512 sequential requests with limit 32 and 8/8 unfinished echoes completed after shutdown. All five final servers exited 0 with empty stderr. These are brief-specific tests, not exhaustive HTTP conformance testing.
- **B-tree:** physical recursive nodes, not a map wrapper. `main.grl:6–16,24–43,46–78` uses degree 3, natural `<`/`==`, reverse `<` for ordering equivalence, split at 3 and pop the separator (two and three entries remain), recursion and old-value return. `:80–131` traverses borrowed keys in order, maintains length and handles root split. `:133–182` actually runs the required permutation, replacements, all lookups and both key orders. Independent replay of `tmp/stress.grl` after a byte comparison of the shared 132-line implementation: 4,096 keys × 3 insertion orders, tree depths 6/5/5, record and float checks all passed.
- **Codec:** `main.grl:1–24,26–84` defines all variants and errors, checks lengths, uses big-endian stores/loads, validates via `Kind::from_u8` and returns the raw offending byte. `:86–122` checks wire bytes, equality and four errors in a `$no_alloc` path with stack `[64]u8`. Effects show `alloc 0` for computed encode, decode, roundtrip, verify and main; the generic error helper is a template promising `no_alloc`. Reconstructed and ran the logged edge tests: proper prefixes and short outputs (19 each), exact fits, sentinel checks, padding, false Ack and all 253 invalid kind bytes passed. `panic 1` is not allocation or an observed panic.
- **C CLI:** `main.grl:4–15` mirrors `clib/mini_crc.h:7–20`, including padding; `:17–31` uses raw argv, typed read errors, a C out-parameter and FNV, checking status and printing unsigned fields. The C fixture fills the CRC (`clib/mini_crc.c:28`); no extra direct CRC pass needed. Reran the logged Python checks against a copy of the independently rebuilt binary: 9 exact successes (including empty, high-bit CRC, non-UTF-8 filename and sum > 2³²), 6 expected clean failures with stderr and exit 1. No abort in the submitted CLI.

## Independent friction triage

Paths in documentation citations are relative to the pinned checkout; references to a task's files are relative to `ROOT/<task>`. All probes use the exact environment and commands reproduced below. Negative probes run on separate `_audit` copies and never count as failures of a submitted file. Source Markdown and CLI are the documentation surfaces the testers could actually use.

### Documentation findings from testers

**D1 — Worker-policy conditions are missing in the standalone rules (HTTP `friction.md:20,43,45–53`).** `docs/reference.md:1365–1374` says that under the default abort policy linear owners “do not trigger `E6203`/`W0003`”. But the peer bullets at `:1382–1391` say an explicit panic “is an error” and an unproved check “emits W0003” without that qualification. `book/chapters/concurrency.md:488–492` qualifies W0003. Repro: `_audit/http.sh` copies the submission and inserts `if listener.port() == 1 { panic("probe"); }` after line 42 in a second copy, while the stream is live with a deferred close. `check --no-cache` and explicit `--trap-policy=abort` accept both. `--trap-policy=contain` reports `warning[W0003]` at `normal.grl:51:37` (the unproved subtraction) and `error[E6203]` at `explicit.grl:43:31`. The additional index variant reports the subtraction at `indexed.grl:52:37`, not the index itself; `--deny-warnings` there makes the status 1. The W0003 primary has a code; the subsequent summary is not a second independent diagnostic. This is ambiguous documentation, not evidence of inconsistent compiler behavior. State which policies activate both bullets where they appear.

**D2 — The allowed raw book files have example markers instead of examples.** Run `rg -n '^\{\{example:' book/chapters/*.md` in the checkout (84 markers in 23 of the 27 files). The following are the actual encounters, counted once per task, not once per missing snippet:

- Tree `friction.md:20–28,38,57`: `book/chapters/generics.md:21,26,38,193`, `methods.md:9`, `collections.md:10,49`, `records-and-vectors.md:12,58`, `ownership.md:146,151`. E.g. `{{example:generic-types}}` and `{{example:operator-overloading}}`. Prose on bounds and visible lifetime examples at `ownership.md:160–174` helped.
- Codec `friction.md:41–53,61–68`: `enums-and-errors.md:7,54,151`, `bytes-and-text.md:9`, `views.md:15,64`. E.g. `{{example:errors}}` rather than code. Inline sections on checked tags, matching, byte loads and stores remained usable.
- CLI `friction.md:33,49`: `ffi.md:78,92,108,117`, `host-io.md:6,27,46,70,102`. `ffi.md:78` contains only `{{example:ffi-record-pointers}}` yet `:80` refers to “the whole contract in twelve lines”. `docs/ffi.md:71–79,477` and `host-io.md:52–64` supplied alternatives.

`tree.sh`, `cli.sh` and `support.sh` capture marker evidence. A functioning renderer elsewhere would not put code in this allowlist. This finding is about the provided reading surface, **not** a claim that the rendered website is broken. Supply expanded, verified chapters for a source-only reader.

**D3 — `split_off` is hard to discover in the vector chapters (tree `friction.md:38,47`).** `rg -n split_off book/chapters/{records-and-vectors,collections}.md` has no match. The table titled “The vector (and slice) methods and their results” at `records-and-vectors.md:35–49` covers `insert`, `remove` and `append`, not tail transfer. `collections.md:88–96` does not fill the gap. `docs/reference.md:184–185` does document `v.split_off(at: u64) -> []T`. `main.grl:53,58` uses it and `tree-probe/mixed.grl:11–13` verifies both retained and moved halves. Add a row or cross-reference. This is a local discoverability gap, not a missing capability.

**D4 — Record comparisons through references work despite “values only” (tree `friction.md:47,118`).** `book/chapters/ownership.md:104–105` states “records and vectors compare as values only.” Compare `generics.md:181–185` on borrowing operands without `Copy`. `main.grl:26,30` with `$derive(Ord) struct Tag` in `tmp/stress.grl:188–202` works. In `tree.sh`, independently checked and ran both generic mixed field/reference operations and `fn lt(a: &Tag, b: &Tag) -> bool { a < b }` plus `a == b` in `tree-probe/direct.grl:3–4`. The latter tests distinct objects with equal contents, not pointer identity. Both pass strict checking and produce `mixed operands + split_off OK` / `direct references OK`. This is a stronger counterexample than the tester claimed. Qualify or correct the record rule; no extrapolation to all vector types.

**D5 — `--no-cache` is missing from discoverable CLI usage (tree `friction.md:57,67,73`; codec `friction.md:54–59,67–68,79–80,105–107`).** `fmt --help`, `build --help` and `check --help` are byte-identical. Lines 4–5 show `[--cache]` for build and `[--deny-warnings]` for check without `--no-cache`. `rg -n -- '--no-cache' *.help` finds nothing. `docs/reference.md:1755–1756` omits it too. Both commands accept it on all four sources. `docs/diagnostics.md:131–137` explicitly recommends `grail check --no-cache` when enforcing warnings. Document the option for both commands, not just in the diagnostics discussion. Acceptance was measured, not cache internals.

**D6 — The effects report is not a row of eight binary values (codec `friction.md:105–115,127–132,151–165`).** `docs/reference.md:1115–1119` gives “`0` = absent, `1` = may happen” and lists `execution` and `nondeterministic`. `:1131` names hazards, not their numerical representation. From `zero_alloc_codec`, `"$GRAIL_COMPILER" check --no-cache --report effects main.grl` prints `execution 16 nondeterministic 4` for encode (`main.grl:26`) and `execution 144 nondeterministic 4` for verify (`:104`), both `alloc 0`. Coordinator cross-check: `compiler/native.grl:58332–58335,114681–114684` prints the fields in decimal. `:59950–59960` defines `EXEC_TRAP=16` and `EXEC_EXPLICIT=128` (144 = 16 | 128); `:57218–57223` defines `DET_CALL=4`, a reason tag, not a Boolean. Distinguish mask, reason and binary fields in the public legend. No evidence of incorrect allocation analysis.

**D7 — Overgeneralized high-bit `u32` ABI example (CLI `friction.md:178–192`).** `book/chapters/ffi.md:22–24` says “a `u32` with bit 31 set” arrives as all ones on RISC-V 64 and `0x00000000ffffffff` elsewhere. `docs/ffi.md:791–795` correctly specifies the particular input `0xffffffff`. `printf '0x%x\n' 3421780262` from the `123456789` CRC gives `0xcbf43926`. Extending that value yields `0xffffffffcbf43926` versus `0x00000000cbf43926`, preserving the low word. `cli.sh` also checks `0x80000000` and `0xffffffff`. State the input explicitly. This is an arithmetic/documentation counterexample about arguments; the submission's CRC is a field, not evidence of a cross-target ABI failure.

### Documented limitations from testers

**L1 — `socket::Stream.write_all` has no per-call timeout (HTTP `friction.md:500–502`).** `book/chapters/standard-library.md:100–105` explicitly contrasts timed reads with `stream.write_all(data: &[u8]) -> io::Error!bool`. See also `lib/socket.grl:446,496`. Change the first call at `main.grl:9` in a copy to `stream.write_all(headers.bytes(), 1000)` and run `check --no-cache` (`http.sh`). `timed.grl:9:46`: ``error[E0018]: wrong number of arguments: `write_all` takes 1, this call passes 2`` (exit 1). The message is specific and correct. A surrounding `task_scope` deadline is coarser; the tester did not cancel in-flight handlers. The absence of observed stalls does not create per-write control.

**L2 — Text argv cannot round-trip arbitrary Unix filenames (CLI `friction.md:34`).** `book/chapters/host-io.md:10–11,48–50` documents replacement with U+FFFD. In `cli.sh`, `arg.grl:3–6` receives a single argument byte `0xff`. `env::args()[1]` prints `ef bf bd` (three bytes), while `env::arg_bytes(1)` gives exactly one byte, 255. This is a limitation of the UTF-8 accessor only, not a platform-wide inability to read such paths. The implementation uses the byte-exact option at `main.grl:18`. Both successful and erroneous raw-byte paths worked in the replay.

**L3 — Low-level file read cannot return a recoverable error (CLI `friction.md:34`).** `book/chapters/host-io.md:31–36` states this boundary explicitly. `_audit/cli-repro/missing.grl:3` calls `host::read_file("absent.t21")`; the independent native probe exited via SIGABRT (Python return value −6, `ulimit -c 0`). `read-error.sh` verifies the same for a directory, with a working readable-file control. `compiler/runtime.grl:4086–4098,4116–4130` aborts on these low-level errors. `fs::read(&path).context("cannot read file")?` at `clib_cli/main.grl:19` instead allows clean exit 1. The tester deliberately did **not** attempt the abort. This is documented behavior, not a compiler crash or failed CLI submission.

### Additional coordinator findings (kept separate from tester classifications)

**D8 — Standalone binary location, doc/discoverability.** A repeatable extra navigation step, not a build failure. See `http_server/friction.md:185`, `generic_btree/friction.md:73–86,247`, `zero_alloc_codec/friction.md:117–127` and `clib_cli/friction.md:104–110`. All four independent `build --no-cache main.grl` receipts name `main` but do not print its runnable path. `test -x target/main` succeeds in each workspace. The allowlisted `docs/reference.md:1755` documents `-o OUT`, not the default destination for a standalone source. `docs/packages.md:15–17` scopes `<project>/target/` to a manifest project, and `book/chapters/modules.md:207–214` illustrates `built target/app` in watch mode. These are useful clues but not an explicit standalone rule. Testers treated locating the executable as routine; independently I count this narrow gap once, not as four tester complaints or an error diagnostic. Document the default for an explicit source outside a manifest project, or print the path.

**P1 — `poor-message`, low-level runtime read failures.** This is additional to L3: even if termination is by design, the message need not obscure the reason. `_audit/read-error.sh` runs the same native binary on `readable.t21` (success), `absent.t21` and `.`. The last two give byte-identical stderr, `error: runtime abort` then ` --> filearg.grl:3:5` and ` = called from lib/core.grl:13:21`, no path, operation, OS cause or error code. `compiler/runtime.grl:91–95` emits the generic text. The submitted CLI distinguishes `not found` and `is a directory` on those paths. Record the runtime diagnostic separately from the language/API choice: the tester saw no compiler diagnostic failure. No compiler miscompilation or unexpected tool crash was substantiated.

### Non-Grail mistakes and routine observations

- **Six Python escape warnings:** parsed the original Python call arguments on `archlinux` with `compile(..., flags=ast.PyCF_ONLY_AST)` and warnings enabled, without running their actions. `calls.sh` compares the messages and line numbers with the original tool results. HTTP `friction.md:32,43,576`: calls 12/14/38, wrapper lines 4/3/8, `\.` / `\.` / `\[`. Tree `friction.md:37,47,249–255`: calls 10/12/34, lines 2/4/9, `\(` / `\[` / `\*`. These are Python literal issues before the shell runs, not Grail warnings. Use raw strings. Other coordinator-only orchestration warnings of this kind are not tester/compiler results either.
- **Additional non-Grail quoting observation:** HTTP log line 23 contains literal byte `0x08` twice around `flush` (Python `\b` in a non-raw string). `support.sh` and `contrast.sh` reproduce 59 versus 60 matches. The missing result was `standard-library.md:431`; the later `flush|stdout` search at log line 28 and `host-io.md:14` settle the question, and piped startup passed. Preserved, not silently corrected, in the verbatim log.
- **HTTP maintainability choice:** `friction.md:334–338`. Rebuilt the original source at log lines 69–149 and ran its harness. The nested search at formatted draft line 43 rescanned the prefix; final `main.grl:32–39,51–59` uses bounded overlap and separate size parsing. Both passed. Not a compiler workaround.
- **Tree comment:** `friction.md:123,225–226`. Restoring `2..5 entries` and diffing gives only a comment change at `main.grl:4`; it checks cleanly. `methods.md:15` correctly illustrates a half-open range. The new wording avoids a possible reader misinterpretation. No defect in the range implementation.
- **Routine decisions:** using nonzero as true and decoding one prefix in the codec (`friction.md:85–86`), formatting layout, and expected invalid CLI inputs were not failed Grail operations. No tester-reported compiler failure was suppressed. No evidence that a passing test should erase any of D1–D8, L1–L3 or P1.

## Verbatim results and command receipts

### Official grader — full stdout, in task order

Each invocation exited 0 with **empty stderr**. See the combined transcript below for exact invocations, executable paths, independent stdout/stderr and status.

```text
PASS [http_server]: port=46013, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

### SHA-256 manifest at hand-in

````````text
1d049bbaad12f3db49367cc09020c048f1257dca2492b10d992ab66379dbe018  http_server/main.grl
4a40ce6b34c852de262b7546effe03153077870e0ed2c564533d1d4349ebbf56  http_server/friction.md
5ef702e7aabcf8df61e9d39ed34fbdc2b4d586871be86efb053a07878cf081ac  generic_btree/main.grl
9103763d214cebcd5f2dc13104935533d2c2e0c3f62aea8bea17df15839aa1b9  generic_btree/friction.md
4989b57e46192c8e6c963cabbc6b90f194d63405a1ec438ba2fe196d338ad4d1  zero_alloc_codec/main.grl
fc9299fcab4ce5e42639d86c6f3baa56280c831ac03b228d2e3b5f44709251a6  zero_alloc_codec/friction.md
aca7d610788374e0a69fc99236437df9123ce5996be9f6d2b48f367ae97f4435  clib_cli/main.grl
52e8795c004393e29ba9933afdc3f99edd4d489497609e00c7430c32b51e6c3f  clib_cli/friction.md
````````

### Full coordinator verification transcript

For each command the transcript preserves stdout then stderr, followed by its exit status. Formatting success was silent; status text for builds went to stderr.

````````text
2026-12-29T00:10:48Z
archlinux
17e9526c0a525e70878135e825715625d6963c98
927af97f69c24223a1a6fffe251a531dd8b5ce10ea0171fb03d974dc9192b80a  /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail
core=0 SDL=dummy
1d049bbaad12f3db49367cc09020c048f1257dca2492b10d992ab66379dbe018  http_server/main.grl
4a40ce6b34c852de262b7546effe03153077870e0ed2c564533d1d4349ebbf56  http_server/friction.md
5ef702e7aabcf8df61e9d39ed34fbdc2b4d586871be86efb053a07878cf081ac  generic_btree/main.grl
9103763d214cebcd5f2dc13104935533d2c2e0c3f62aea8bea17df15839aa1b9  generic_btree/friction.md
4989b57e46192c8e6c963cabbc6b90f194d63405a1ec438ba2fe196d338ad4d1  zero_alloc_codec/main.grl
fc9299fcab4ce5e42639d86c6f3baa56280c831ac03b228d2e3b5f44709251a6  zero_alloc_codec/friction.md
aca7d610788374e0a69fc99236437df9123ce5996be9f6d2b48f367ae97f4435  clib_cli/main.grl
52e8795c004393e29ba9933afdc3f99edd4d489497609e00c7430c32b51e6c3f  clib_cli/friction.md
http_server.grade: $ bun tools/grade-newcomer-p5.mjs --task http_server --dir /home/shulgin/grail/.work/p9-astra-t21/http_server --compiler /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail 
PASS [http_server]: port=46013, 4 routes + graceful exit 0 PASS
[exit 0]
generic_btree.grade: $ bun tools/grade-newcomer-p5.mjs --task generic_btree --dir /home/shulgin/grail/.work/p9-astra-t21/generic_btree --compiler /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail 
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
[exit 0]
zero_alloc_codec.grade: $ bun tools/grade-newcomer-p5.mjs --task zero_alloc_codec --dir /home/shulgin/grail/.work/p9-astra-t21/zero_alloc_codec --compiler /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail 
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
[exit 0]
clib_cli.grade: $ bun tools/grade-newcomer-p5.mjs --task clib_cli --dir /home/shulgin/grail/.work/p9-astra-t21/clib_cli --compiler /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail 
PASS [clib_cli]: 2 data files + missing-file clean error PASS
[exit 0]
http_server.fmt: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail fmt --check main.grl 
[exit 0]
http_server.check: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail check --no-cache --deny-warnings main.grl 
ok
[exit 0]
http_server.build: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail build --no-cache main.grl 
     Linking main
    Finished main in 1.42s (1 compiled)
[exit 0]
generic_btree.fmt: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail fmt --check main.grl 
[exit 0]
generic_btree.check: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail check --no-cache --deny-warnings main.grl 
ok
[exit 0]
generic_btree.build: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail build --no-cache main.grl 
     Linking main
    Finished main in 0.77s (1 compiled)
[exit 0]
zero_alloc_codec.fmt: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail fmt --check main.grl 
[exit 0]
zero_alloc_codec.check: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail check --no-cache --deny-warnings main.grl 
ok
[exit 0]
zero_alloc_codec.build: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail build --no-cache main.grl 
     Linking main
    Finished main in 0.39s (1 compiled)
[exit 0]
clib_cli.fmt: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail fmt --check main.grl 
[exit 0]
clib_cli.check: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail check --no-cache --deny-warnings main.grl 
ok
[exit 0]
clib_cli.build: $ /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail build --no-cache main.grl 
     Linking main
    Finished main in 1.52s (1 compiled)
[exit 0]
http_server/main.grl: OK
http_server/friction.md: OK
generic_btree/main.grl: OK
generic_btree/friction.md: OK
zero_alloc_codec/main.grl: OK
zero_alloc_codec/friction.md: OK
clib_cli/main.grl: OK
clib_cli/friction.md: OK
````````

### Coordinator verification script

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
umask 077
export GIT_OPTIONAL_LOCKS=0
ROOT=/home/shulgin/grail/.work/p9-astra-t21; AUD=$ROOT/_audit
export BUN_RUNTIME_TRANSPILER_CACHE_PATH="$XDG_CACHE_HOME/bun" BUN_INSTALL_CACHE_DIR="$XDG_CACHE_HOME/bun-install"
cd "$GRAIL_HOME"
date -u +%FT%TZ
uname -n
head=$(git rev-parse HEAD); echo "$head"; test "$head" = 17e9526c0a525e70878135e825715625d6963c98
sum=$(sha256sum "$GRAIL_COMPILER"); echo "$sum"; test "${sum%% *}" = 927af97f69c24223a1a6fffe251a531dd8b5ce10ea0171fb03d974dc9192b80a
test -x "$GRAIL_COMPILER"; echo "core=$(ulimit -c) SDL=$SDL_AUDIODRIVER"
cd "$ROOT"
: > "$AUD/submissions.sha256"
for t in http_server generic_btree zero_alloc_codec clib_cli; do
  for file in main.grl friction.md; do
    test -f "$t/$file" && test "$(realpath "$t/$file")" = "$ROOT/$t/$file" || exit 33
    sha256sum "$t/$file" >> "$AUD/submissions.sha256"
  done
done
cat "$AUD/submissions.sha256"
run() {
  local name=$1 rc; shift
  printf '%s: $ ' "$name"; printf '%q ' "$@"; printf '\n'
  if "$@" >"$AUD/$name.out" 2>"$AUD/$name.err"; then rc=0; else rc=$?; fi
  cat "$AUD/$name.out"; cat "$AUD/$name.err"; echo "$rc" > "$AUD/$name.rc"; echo "[exit $rc]"
}
for t in http_server generic_btree zero_alloc_codec clib_cli; do
  cd "$GRAIL_HOME"
  run "$t.grade" bun tools/grade-newcomer-p5.mjs --task "$t" --dir "$ROOT/$t" --compiler "$GRAIL_COMPILER"
done
for t in http_server generic_btree zero_alloc_codec clib_cli; do
  cd "$ROOT/$t"
  run "$t.fmt" "$GRAIL_COMPILER" fmt --check main.grl
  run "$t.check" "$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
  run "$t.build" "$GRAIL_COMPILER" build --no-cache main.grl
done
cd "$ROOT"; sha256sum -c "$AUD/submissions.sha256"
````````

### Preflight and fixture receipts

````````text
2026-12-29T00:05:07Z
archlinux
17e9526c0a525e70878135e825715625d6963c98
927af97f69c24223a1a6fffe251a531dd8b5ce10ea0171fb03d974dc9192b80a  /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail
core=0 SDL=dummy
   35 tests/design-completion/newcomer-p5/tasks.json
  223 tools/grade-newcomer-p5.mjs
  258 total
drwxr-xr-x 1 shulgin shulgin 40 Dec 29 00:03 tests/design-completion/newcomer-p5/clib
total 8
drwxr-xr-x 1 shulgin shulgin   40 Dec 29 00:03 .
drwxr-xr-x 1 shulgin shulgin   28 Dec 29 00:03 ..
-rw-r--r-- 1 shulgin shulgin 1069 Dec 29 00:03 mini_crc.c
-rw-r--r-- 1 shulgin shulgin  562 Dec 29 00:03 mini_crc.h
T21 root absent
/usr/bin/bun
/usr/bin/python3
book/chapters/bindings.md
book/chapters/bytes-and-text.md
book/chapters/cheatsheet.md
book/chapters/cleanup-and-boundaries.md
book/chapters/closures.md
book/chapters/collections.md
book/chapters/compile-time.md
book/chapters/concurrency.md
book/chapters/control-flow.md
book/chapters/enums-and-errors.md
book/chapters/ffi.md
book/chapters/functions.md
book/chapters/generics.md
book/chapters/host-io.md
book/chapters/hot-reload.md
book/chapters/introduction.md
book/chapters/iteration.md
book/chapters/methods.md
book/chapters/modules.md
book/chapters/numbers.md
book/chapters/ownership.md
book/chapters/packages.md
book/chapters/performance.md
book/chapters/records-and-vectors.md
book/chapters/refinements.md
book/chapters/standard-library.md
book/chapters/views.md
docs/agents.md
docs/authority.md
docs/contracts-guide.md
docs/diagnostics.md
docs/ffi.md
docs/packages.md
docs/reference.md
docs/style.md
docs/testing.md
/home/shulgin/grail/.work/p9-astra-t21/http_server: OK
/home/shulgin/grail/.work/p9-astra-t21/generic_btree: OK
/home/shulgin/grail/.work/p9-astra-t21/zero_alloc_codec: OK
/home/shulgin/grail/.work/p9-astra-t21/clib_cli: OK
/home/shulgin/grail/.work/p9-astra-t21/_audit: OK
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  clib/libmini_crc.a
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  clib/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  clib/mini_crc.h
mini_crc.o
d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35  tools/grade-newcomer-p5.mjs
1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d  tests/design-completion/newcomer-p5/tasks.json
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  tests/design-completion/newcomer-p5/clib/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  tests/design-completion/newcomer-p5/clib/mini_crc.h
````````

### Final pin and file recheck

````````text
2026-12-29T00:19:29Z
archlinux
17e9526c0a525e70878135e825715625d6963c98
927af97f69c24223a1a6fffe251a531dd8b5ce10ea0171fb03d974dc9192b80a  /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail
Tracked changes (empty is clean):
End tracked status.
d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35  tools/grade-newcomer-p5.mjs
1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d  tests/design-completion/newcomer-p5/tasks.json
http_server/main.grl: OK
http_server/friction.md: OK
generic_btree/main.grl: OK
generic_btree/friction.md: OK
zero_alloc_codec/main.grl: OK
zero_alloc_codec/friction.md: OK
clib_cli/main.grl: OK
clib_cli/friction.md: OK
````````

### Team metadata at audit (coordinator still writing)

````````json
[{"session_id": "01a2bf1c-fa29-7123-b82f-dddad168bece", "path": "/root/phase9-astra-t21", "provider": "openai", "model": "gpt-6.3-astra", "effort": "max", "speed": "standard", "status": "running", "detail": ""}, {"session_id": "01a2bf1d-fb0d-7935-a061-2de18adea4aa", "path": "/root/phase9-astra-t21/t21-http_server", "provider": "openai", "model": "gpt-6.3-astra", "effort": "max", "speed": "standard", "status": "completed", "detail": ""}, {"session_id": "01a2bf1d-fb2c-774b-af54-61c7e67a839e", "path": "/root/phase9-astra-t21/t21-generic_btree", "provider": "openai", "model": "gpt-6.3-astra", "effort": "max", "speed": "standard", "status": "completed", "detail": ""}, {"session_id": "01a2bf1d-fb41-7307-af1e-fa9ffeda4f8f", "path": "/root/phase9-astra-t21/t21-zero_alloc_codec", "provider": "openai", "model": "gpt-6.3-astra", "effort": "max", "speed": "standard", "status": "completed", "detail": ""}, {"session_id": "01a2bf1d-fb59-7b74-b63b-c7fabc43b75c", "path": "/root/phase9-astra-t21/t21-clib_cli", "provider": "openai", "model": "gpt-6.3-astra", "effort": "max", "speed": "standard", "status": "completed", "detail": ""}]
````````

### Complete call index, pins, wrapper audit and warning replay

````````text
coordinator 01a2bf1c-fa29-7123-b82f-dddad168bece {'provider': 'openai', 'model': 'gpt-6.3-astra', 'effort': 'max', 'speed': 'standard'}

 /root/phase9-astra-t21/t21-http_server 01a2bf1d-fb0d-7935-a061-2de18adea4aa completed {'provider': 'openai', 'model': 'gpt-6.3-astra', 'effort': 'max', 'speed': 'standard'} inspected: 38
http_server.calls.json SHA256 715185233d7f653dd98c8475f0e3a50f2321ccde66edd99c9c819169cb97aa9c
remote wrapper 4 borg.exec(prelude + cmd, host='archlinux', max_output_tokens=n, blocking=True)
replay 12 -> 13 line 4 SyntaxWarning "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
replay 14 -> 15 line 3 SyntaxWarning "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
replay 38 -> 40 line 8 SyntaxWarning "\[" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\["? A raw string is also an option.
tool calls: 18 wrapper invocations (sh/run AST sites): 17 wrapper warnings: 3
2:start task; 4:inspect workspace; 8:read networking; 10:check semantics; 12:check bytes; 14:prepare parsing; 16:verify guidance; 19:confirm syntax; 21:confirm returns; 23:implement server; 25:build server; 27:locate binary; 30:test server; 32:review handling; 34:simplify handler; 36:stress test; 38:final verification; 41:complete log

 /root/phase9-astra-t21/t21-generic_btree 01a2bf1d-fb2c-774b-af54-61c7e67a839e completed {'provider': 'openai', 'model': 'gpt-6.3-astra', 'effort': 'max', 'speed': 'standard'} inspected: 34
generic_btree.calls.json SHA256 643f6ad61c143554cfe80addd38ca4056a752e2b8dae0bb2bc2d7006e2572d20
remote wrapper 4 borg.exec(pre + cmd, host='archlinux', max_output_tokens=n, blocking=True)
replay 10 -> 11 line 2 SyntaxWarning "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
replay 12 -> 13 line 4 SyntaxWarning "\[" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\["? A raw string is also an option.
replay 34 -> 37 line 9 SyntaxWarning "\*" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\*"? A raw string is also an option.
match 34 'compiler/tool bug' (manually checked log prose)
tool calls: 16 wrapper invocations (sh/run AST sites): 15 wrapper warnings: 3
2:plan; 4:inspect workspace; 8:start log; 10:read syntax; 12:confirm api; 14:check lifetimes; 17:implement nodes; 19:implement tests; 21:build tree; 23:run main; 25:prepare stress; 28:stress trees; 30:record results; 32:verify submission; 34:finish log; 38:log warning

 /root/phase9-astra-t21/t21-zero_alloc_codec 01a2bf1d-fb41-7307-af1e-fa9ffeda4f8f completed {'provider': 'openai', 'model': 'gpt-6.3-astra', 'effort': 'max', 'speed': 'standard'} inspected: 32
zero_alloc_codec.calls.json SHA256 dab50eb232af8437a66e3f5d82bf27ca8065a6d1faf9dbcec7233aeeca6161b9
remote wrapper 6 borg.exec(prelude + cmd, host='archlinux', max_output_tokens=limit, blocking=True)
match 34 'compiler/tool bug' (manually checked log prose)
tool calls: 15 wrapper invocations (sh/run AST sites): 13 wrapper warnings: 0
2:message; 4:scope; 6:inspect workspace; 9:read docs; 12:check syntax; 14:log findings; 16:check declarations; 19:implement codec; 21:build codec; 23:locate binary; 25:test binary; 28:check test syntax; 30:test boundaries; 32:final verification; 34:finish log

 /root/phase9-astra-t21/t21-clib_cli 01a2bf1d-fb59-7b74-b63b-c7fabc43b75c completed {'provider': 'openai', 'model': 'gpt-6.3-astra', 'effort': 'max', 'speed': 'standard'} inspected: 26
clib_cli.calls.json SHA256 c35689bc7aca18d513a706a32e28c85ea17a5480239ff867d4004757b9a0a9b2
remote wrapper 4 borg.exec(prelude + cmd, host='archlinux')
match 28 'compiler/tool bug' (manually checked log prose)
tool calls: 12 wrapper invocations (sh/run AST sites): 3 wrapper warnings: 0
2:plan; 4:inspect fixture; 7:read docs; 10:confirm syntax; 12:check idioms; 14:implement cli; 17:verify build; 19:locate binary; 22:test cli; 24:record outcomes; 26:check wording; 28:finish log
All pin and wrapper assertions passed.
````````

### Documentation allowlist, relative to GRAIL_HOME

````````text
book/chapters/bindings.md
book/chapters/bytes-and-text.md
book/chapters/cheatsheet.md
book/chapters/cleanup-and-boundaries.md
book/chapters/closures.md
book/chapters/collections.md
book/chapters/compile-time.md
book/chapters/concurrency.md
book/chapters/control-flow.md
book/chapters/enums-and-errors.md
book/chapters/ffi.md
book/chapters/functions.md
book/chapters/generics.md
book/chapters/host-io.md
book/chapters/hot-reload.md
book/chapters/introduction.md
book/chapters/iteration.md
book/chapters/methods.md
book/chapters/modules.md
book/chapters/numbers.md
book/chapters/ownership.md
book/chapters/packages.md
book/chapters/performance.md
book/chapters/records-and-vectors.md
book/chapters/refinements.md
book/chapters/standard-library.md
book/chapters/views.md
docs/agents.md
docs/authority.md
docs/contracts-guide.md
docs/diagnostics.md
docs/ffi.md
docs/packages.md
docs/reference.md
docs/style.md
docs/testing.md
````````

## Original submissions, logs and final messages

Each source and log below is the original unmodified byte stream within an eight-backtick fence. SHA-256 and length refer to that stream alone. The extra fence delimiter newline for inputs without a terminal newline is not part of the stream.

### http_server — HTTP/1.1 Server with Graceful Shutdown

#### Verbatim task brief

Write a standalone Grail HTTP/1.1 server in `main.grl` that:
1. Binds a TCP listener on `127.0.0.1:0` (ephemeral port) and prints `LISTEN <port>` on stdout (flushed) once listening.
2. Handles incoming connections concurrently (e.g. via `task_scope`) and responds with valid HTTP/1.1 (`Content-Length` + `Connection: close`) for:
   - `GET /health` -> `200 OK`, body `ok`
   - `GET /echo/<msg>` -> `200 OK`, body `<msg>`
   - `POST /shutdown` -> `200 OK`, body `bye`, triggers graceful shutdown so the server stops accepting new connections, finishes in-flight responses cleanly, and exits with code 0.
   - Any other route -> `404 Not Found`, body `not found`.
3. Properly closes every linear listener/stream handle without leaks or aborts.

#### `http_server/main.grl` — 3117 bytes, SHA-256 `1d049bbaad12f3db49367cc09020c048f1257dca2492b10d992ab66379dbe018`

````````grl
use io;
use ip;
use socket;

const READ_TIMEOUT_MS: u64 = 3000;

fn reply(stream: &socket::Stream, status: &str, body: &[u8]) -> io::Error!() {
    headers := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(headers.bytes())? {
        _ := stream.write_all(body)?;
    }
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) -> io::Error!() {
    if Some(request) := line.strip_suffix(b" HTTP/1.1") {
        (path, _) := request.split_once(b"?") ?? (request, b"");
        if path == b"GET /health" {
            return reply(stream, "200 OK", b"ok");
        }
        if Some(msg) := path.strip_prefix(b"GET /echo/") {
            return reply(stream, "200 OK", msg);
        }
        if path == b"POST /shutdown" {
            // Wake accept without cancelling the other handlers.
            listener.shutdown().ignore();
            return reply(stream, "200 OK", b"bye");
        }
    }
    reply(stream, "404 Not Found", b"not found")
}

fn content_length(fields: &[u8]) -> u64? {
    for field in fields.lines() {
        if Some((name, value)) := field.split_once(b":") && name.to_lower() == b"content-length" {
            return value.trim().parse_u64();
        }
    }
    Some(0)
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) -> io::Error!() {
    defer stream.close().ignore();
    mut buf := []u8[0; 65536];
    mut used := 0;
    while used < buf.len() {
        n := stream.read(&mut buf[used..], READ_TIMEOUT_MS)?;
        if n == 0 {
            return Ok(());
        }
        // Only the last three old bytes can start a split header terminator.
        start := if used > 3 { used - 3 } else { 0 };
        used += n;
        offset := buf[start..used].find(b"\r\n\r\n") ?? continue;
        end := start + offset;
        head := buf[..end];
        (line, fields) := head.split_once(b"\r\n") ?? (head, b"");

        // Drain any outstanding request body before closing the connection.
        size := content_length(fields) ?? return Ok(());
        received := used - (end + 4);
        if received < size {
            mut left := size - received;
            mut chunk := []u8[0; 4096];
            while left > 0 {
                count := stream.read(&mut chunk, READ_TIMEOUT_MS)?;
                if count == 0 {
                    return Ok(());
                }
                if count >= left {
                    break;
                }
                left -= count;
            }
        }
        return route(&stream, listener, line);
    }
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").expect("valid loopback address");
    listener := socket::bind(&addr, 0, false)?;
    defer listener.close().ignore();
    println(f"LISTEN {listener.port()}");

    // The scope joins every handler before the listener is closed.
    task_scope([&listener] |scope| {
        while Ok(stream) := listener.accept(0) {
            scope.spawn([move stream, &listener] || {
                handle(stream, &listener).ignore();
            });
        }
    });
}
````````

#### `http_server/friction.md` — 24321 bytes, SHA-256 `4a40ce6b34c852de262b7546effe03153077870e0ed2c564533d1d4349ebbf56`

````````markdown
# HTTP server — newcomer friction log

Chronological, including resolved issues. Paths in the book and docs are relative to `$GRAIL_HOME`; source paths are relative to the workspace. Each command below runs on `archlinux` via `borg.exec` after this exact prelude:

```sh
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/http_server/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/http_server/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/http_server/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/http_server" || exit 1
```

Initial `ls -la` showed only cache/, tmp/, xdg_cache/; no fixture. No issues so far. Reproduction commands below omit only the common prelude and log bookkeeping.

## 1. Choosing I/O and lifetime model

No Grail error. Questions about flushing, shutdown and who owns streams answered by the docs: `book/chapters/host-io.md:14` says "`print` and `println` write directly to stdout (unbuffered)." `book/chapters/standard-library.md:109-113` says shutdown "refuses new connections immediately and wakes any pending `accept` call with an `io::Error` while in-flight handler streams finish draining" and requires a separate close. `book/chapters/concurrency.md:307-314,375-381`: "Dropping the handle does not wait, but the scope waits for every task"; borrow from outside the scope, move streams created inside. `docs/reference.md:1390-1395`: "An unproved check (for example a dynamic index) while such an owner is live emits W0003." Plan to avoid trapping indexes. Commands:

```sh
rg -n -i 'tcp|listener|http|flush' "$GRAIL_HOME"/book/chapters/{host-io,concurrency,standard-library,cheatsheet,cleanup-and-boundaries}.md "$GRAIL_HOME"/docs/reference.md
nl -ba "$GRAIL_HOME/book/chapters/standard-library.md" | sed -n '75,184p'
nl -ba "$GRAIL_HOME/book/chapters/concurrency.md" | sed -n '1,110p;205,375p'
nl -ba "$GRAIL_HOME/docs/reference.md" | sed -n '1380,1431p'
nl -ba "$GRAIL_HOME/book/chapters/concurrency.md" | sed -n '375,395p'
rg -in 'flush|stdout' "$GRAIL_HOME"/book/chapters/{bindings,bytes-and-text,cheatsheet,cleanup-and-boundaries,closures,collections,compile-time,concurrency,control-flow,enums-and-errors,ffi,functions,generics,host-io,hot-reload,introduction,iteration,methods,modules,numbers,ownership,packages,performance,records-and-vectors,refinements,standard-library,views}.md "$GRAIL_HOME"/docs/{agents,authority,contracts-guide,diagnostics,ffi,packages,reference,style,testing}.md | sed "s|$GRAIL_HOME/||"
rg -in 'split_once|strip_prefix|starts_with|find_bytes|\.find\(|\.split\(|byte slice|as_bytes|\.bytes\(|\.len\(\).*byte|take\(|\.get\(' "$GRAIL_HOME"/book/chapters/{bytes-and-text,views,cheatsheet,standard-library}.md "$GRAIL_HOME"/docs/reference.md | sed "s|$GRAIL_HOME/||"
```

**Non-Grail / self-mistake**: for the last `rg` expression above, I passed a regular Python wrapper string containing `\.` (e.g. `'\.find\('`) rather than a raw string. The orchestration layer reported `<borg-runtime>:4: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.` Shell search still succeeded; use raw Python strings for regexes. No compiler involved.

## 2. Byte parsing and worker checks

Commands:
```sh
nl -ba "$GRAIL_HOME/docs/reference.md" | sed -n '182,226p'
nl -ba "$GRAIL_HOME/book/chapters/bytes-and-text.md" | sed -n '69,126p'
nl -ba "$GRAIL_HOME/book/chapters/cheatsheet.md" | sed -n '1,129p'
rg -in 'W0003|\.get_mut\(|split_at\(|\.truncate\(|\.resize\(|\.extend\(|checked_add|\) := .*split_once|\.split_once\(' "$GRAIL_HOME"/book/chapters/{records-and-vectors,control-flow,bindings,ownership,bytes-and-text,numbers,cleanup-and-boundaries,concurrency}.md "$GRAIL_HOME"/docs/{reference,diagnostics}.md | sed "s|$GRAIL_HOME/||"
```
Same non-Grail Python quoting warning (`<borg-runtime>:3` rather than `:4`) from this `rg` regex, prepared without the raw prefix again. Results unaffected. Using `r'...'` going forward. `docs/reference.md:214-219` lists `split_once` and `strip_prefix` for `&[u8]`; use these to route by byte slices without assuming UTF-8 or character length. `book/chapters/concurrency.md:491` appeared more specific than the initial reference excerpt about W0003; checking surrounding context.

### Doc — policy qualification missing from the standalone worker bullets

```sh
nl -ba "$GRAIL_HOME/docs/reference.md" | sed -n '1358,1395p'
nl -ba "$GRAIL_HOME/book/chapters/concurrency.md" | sed -n '478,498p'
nl -ba "$GRAIL_HOME/book/chapters/records-and-vectors.md" | sed -n '32,57p'
rg -in 'while Ok\(|if Some\(\(|mut [a-z]+: .*::|fn \w+\(mut |while true|\bloop \{' "$GRAIL_HOME"/book/chapters/{bindings,functions,control-flow,concurrency,cleanup-and-boundaries,iteration}.md "$GRAIL_HOME"/docs/reference.md | sed "s|$GRAIL_HOME/||"
```
`docs/reference.md:1368-1372` explicitly says for the default abort policy "workers owning linear resources do not trigger `E6203`/`W0003`", but the separate parallel bullets at `:1382-1391` say "is an error (E6203)" and "emits W0003" without that condition. This was confusing when arriving at the latter via search. `book/chapters/concurrency.md:488-492` clarifies W0003: "under the default `--trap-policy=abort` the warning is not issued". Reading the earlier policy paragraph resolves it; not claiming wrong compiler behavior. Use normal error returns and bound slices anyway. Next lookup:
```sh
rg -in 'fn main\(\) ->|main.*!\(\)|while (Ok|Some)|if Some\(\(|if Ok\(\(|\.to_lower\(|\.eq_ignore| := .* else \{|\?\? (return|break)|^\s*defer ' "$GRAIL_HOME"/book/chapters/{control-flow,bindings,functions,enums-and-errors,cleanup-and-boundaries,standard-library,bytes-and-text}.md "$GRAIL_HOME"/docs/reference.md | sed "s|$GRAIL_HOME/||"
```

`book/chapters/standard-library.md:435-437`: "`main` may return only `()`, `u64` or `!()`; a typed `E!()` return such as `fn main() -> fs::Error!()` is rejected." Use `!()` at entry for bind errors; typed `io::Error!()` inside handlers. Checking success syntax:
```sh
nl -ba "$GRAIL_HOME/book/chapters/enums-and-errors.md" | sed -n '193,221p'
nl -ba "$GRAIL_HOME/docs/reference.md" | sed -n '978,1001p'
```

## 3. First implementation

Source for exact repro at the time of this check:
```sh
cat > main.grl <<'GRAIL'
use io;
use ip;
use socket;

const READ_TIMEOUT_MS: u64 = 3000;

fn reply(stream: &socket::Stream, status: &str, body: &[u8]) -> io::Error!() {
    headers := f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n";
    if stream.write_all(headers.bytes())? {
        _ := stream.write_all(body)?;
    }
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) -> io::Error!() {
    if Some(request) := line.strip_suffix(b" HTTP/1.1") {
        (path, _) := request.split_once(b"?") ?? (request, b"");
        if path == b"GET /health" {
            return reply(stream, "200 OK", b"ok");
        }
        if Some(msg) := path.strip_prefix(b"GET /echo/") {
            return reply(stream, "200 OK", msg);
        }
        if path == b"POST /shutdown" {
            // Wake accept without cancelling the other handlers.
            listener.shutdown().ignore();
            return reply(stream, "200 OK", b"bye");
        }
    }
    reply(stream, "404 Not Found", b"not found")
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) -> io::Error!() {
    defer stream.close().ignore();
    // Bound the request head and allow the terminator to span TCP reads.
    mut buf := []u8[0; 65536];
    mut used := 0;
    while used < buf.len() {
        n := stream.read(&mut buf[used..], READ_TIMEOUT_MS)?;
        if n == 0 {
            return Ok(());
        }
        used += n;
        if Some((head, body)) := buf[..used].split_once(b"\r\n\r\n") {
            (line, fields) := head.split_once(b"\r\n") ?? (head, b"");
            // Consume a declared body before closing, even when it arrived separately.
            for field in fields.lines() {
                if Some((name, value)) := field.split_once(b":") && name.to_lower() == b"content-length" {
                    size := value.trim().parse_u64() ?? return Ok(());
                    mut received := body.len();
                    if received < size {
                        mut chunk := []u8[0; 4096];
                        while received < size {
                            count := stream.read(&mut chunk, READ_TIMEOUT_MS)?;
                            if count == 0 {
                                return Ok(());
                            }
                            received += count;
                        }
                    }
                }
            }
            return route(&stream, listener, line);
        }
    }
}

fn main() -> !() {
    addr := ip::Ip::parse("127.0.0.1").expect("valid loopback address");
    listener := socket::bind(&addr, 0, false)?;
    defer listener.close().ignore();
    println(f"LISTEN {listener.port()}");

    // The scope joins every handler before the listener is closed.
    task_scope([&listener] |scope| {
        while Ok(stream) := listener.accept(0) {
            scope.spawn([move stream, &listener] || {
                handle(stream, &listener).ignore();
            });
        }
    });
}
GRAIL
```


```sh
"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
```

```text
ok

[exit 0]
```
`nl -ba main.grl` confirmed draft lines 32-65 (handler), 67-81 (entry). Initial strict check passed without diagnostics. Formatting and building the draft:

```sh
"$GRAIL_COMPILER" fmt main.grl
```

```text
formatted main.grl

[exit 0]
```

```sh
"$GRAIL_COMPILER" build --no-cache main.grl
```

```text
     Linking main
    Finished main in 1.36s (1 compiled)

[exit 0]
```
`ls -la` and `nl -ba main.grl`: formatter wrapped the chained condition at lines 47-48. Build output names main; locating under target/.

```sh
ls -R target | head -40
```

```text
target:
main
main.o
main.s

[exit 0]
```
## 4. Loopback self-tests

Reproducer: `tmp/selftest.py` in this workspace; runs `./target/main` as a child (never reads process internals). Checks native behavior, using a fresh child per scenario. The following is the complete harness:
```sh
cat > tmp/selftest.py <<'PY'
import concurrent.futures as cf
import contextlib, re, select, socket, struct, subprocess, time

@contextlib.contextmanager
def server():
    p = subprocess.Popen(['./target/main'], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        assert select.select([p.stdout], [], [], 3)[0], 'LISTEN timeout'
        line = p.stdout.readline()
        match = re.fullmatch(rb'LISTEN ([1-9][0-9]*)\n', line)
        assert match, line
        addr = ('127.0.0.1', int(match[1]))
        print('Piped startup:', line.strip().decode())
        yield p, addr
        assert p.wait(timeout=5) == 0, p.returncode
        out, err = p.communicate()
        assert not out and not err, (out, err)
        print('Clean exit 0; no further output')
    finally:
        if p.poll() is None:
            p.kill()
        out, err = p.communicate()
        if p.returncode or out or err:
            print('cleanup:', p.returncode, out, err)

def conn(addr):
    return socket.create_connection(addr, timeout=5)

def request(route, extra=b''):
    return route + b' HTTP/1.1\r\nHost: localhost\r\n' + extra + b'\r\n'

def read_reply(s, expected=b'ok', status=b'200 OK'):
    data = b''.join(iter(lambda: s.recv(65536), b''))
    head, sep, body = data.partition(b'\r\n\r\n')
    assert sep, data[:200]
    lines = head.split(b'\r\n')
    assert lines[0] == b'HTTP/1.1 ' + status, lines
    headers = dict((k.lower(), v.strip()) for k, v in (l.split(b':', 1) for l in lines[1:]))
    assert headers[b'content-length'] == str(len(expected)).encode(), headers
    assert headers[b'connection'].lower() == b'close', headers
    assert body == expected, (len(body), body[:100], expected[:100])

def exchange(addr, route, expected=b'ok', status=b'200 OK', extra=b''):
    with conn(addr) as s:
        s.sendall(request(route, extra))
        read_reply(s, expected, status)

def shutdown(addr):
    exchange(addr, b'POST /shutdown', b'bye', extra=b'Content-Length: 0\r\n')

with server() as (p, addr):
    exchange(addr, b'GET /health')
    for msg in [b'hello', b'', b'raw%20text/abc', 'hé🐈'.encode(), b'X'*48000]:
        exchange(addr, b'GET /echo/'+msg, msg)
    for route in [b'GET /', b'PUT /health', b'GET /shutdown', b'GET /healthz', b'POST /echo/no', b'POST /shutdownlater']:
        exchange(addr, route, b'not found', b'404 Not Found')
    print('Routes, byte lengths, UTF-8, large echo, 404s, EOF passed')
    shutdown(addr)

with server() as (p, addr), conn(addr) as slow:
    slow.sendall(b'GET /echo/in-')
    def echo(i):
        msg = ('message%d' % i).encode()
        exchange(addr, b'GET /echo/'+msg, msg)
    with cf.ThreadPoolExecutor(24) as jobs:
        list(jobs.map(echo, range(128)))
    print('128/128 concurrent echoes passed while another request was incomplete')
    slow.sendall(b'flight HTTP/1.1\r\nHost: localhost\r\n\r')
    shutdown(addr)
    assert p.poll() is None
    try:
        conn(addr).close()
    except ConnectionRefusedError:
        print('Listener refused new connection during drain')
    else:
        raise AssertionError('Still accepting after bye')
    slow.sendall(b'\n')
    read_reply(slow, b'in-flight')
    print('Fragmented request finished after bye')

with server() as (p, addr):
    for i in range(16):
        with conn(addr) as s:
            s.sendall(b'GET /echo/partial')
        with conn(addr) as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_LINGER, struct.pack('ii', 1, 0))
            s.sendall(request(b'GET /health'))
    exchange(addr, b'GET /health')
    with conn(addr) as s:
        s.sendall(request(b'POST /shutdown', b'CoNtEnT-LenGth: 12000\r\n')+b'1')
        assert not select.select([s], [], [], .08)[0], 'Replied before body'
        s.sendall(b'2'*11999)
        read_reply(s, b'bye')
    print('Early EOF, resets, split POST body passed')

with server() as (p, addr), conn(addr) as idle:
    idle.sendall(b'GET /')
    exchange(addr, b'GET /health')
    start = time.monotonic()
    shutdown(addr)
    assert idle.recv(1) == b''
    print('Idle client closed in %.2fs from shutdown' % (time.monotonic()-start))
PY
```


```sh
python3 -B -u tmp/selftest.py
```

```text
Piped startup: LISTEN 36799
Routes, byte lengths, UTF-8, large echo, 404s, EOF passed
Clean exit 0; no further output
Piped startup: LISTEN 45219
128/128 concurrent echoes passed while another request was incomplete
Listener refused new connection during drain
Fragmented request finished after bye
Clean exit 0; no further output
Piped startup: LISTEN 36575
Early EOF, resets, split POST body passed
Clean exit 0; no further output
Piped startup: LISTEN 40175
Idle client closed in 3.00s from shutdown
Clean exit 0; no further output

[exit 0]
```
Initial tests all passed. `book/chapters/concurrency.md:371-373` advises "give handler reads a timeout: one idle client otherwise holds shutdown open until it disconnects". Observed the configured 3-second timeout, not a shutdown failure. `book/chapters/standard-library.md:106-108`: "the Grail runtime ignores `SIGPIPE` at process startup"; resetting clients did not terminate this build.

## 5. Maintainability and clean-close review

Non-Grail design refinement: formatted draft `main.grl:43-63` above nested a body read under header splitting, iteration, name checks and length checks. It worked, but the control flow was hard to follow, and repeated header scanning per read is avoidable. Flatten with `Pat := expr else { continue; };` (`docs/reference.md:498`), move length handling out, and check a many-connection workload with a small descriptor limit. No Grail failure in this step.

`nl -ba main.grl`, `nl -ba tmp/selftest.py | head -68`, `ulimit -n` (524288). Used the equivalent `?? continue` coalescing form (`docs/reference.md:995-996`) with a bounded overlap, and count down remaining bytes rather than accumulating arbitrary lengths.
```sh
python3 -B - <<'PY'
from pathlib import Path
p = Path('main.grl')
s = p.read_text()
p.write_text(s[:s.index('fn handle(')] + r"""fn content_length(fields: &[u8]) -> u64? {
    for field in fields.lines() {
        if Some((name, value)) := field.split_once(b":") && name.to_lower() == b"content-length" {
            return value.trim().parse_u64();
        }
    }
    Some(0)
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) -> io::Error!() {
    defer stream.close().ignore();
    mut buf := []u8[0; 65536];
    mut used := 0;
    while used < buf.len() {
        n := stream.read(&mut buf[used..], READ_TIMEOUT_MS)?;
        if n == 0 {
            return Ok(());
        }
        // Only the last three old bytes can start a split header terminator.
        start := if used > 3 { used - 3 } else { 0 };
        used += n;
        offset := buf[start..used].find(b"\r\n\r\n") ?? continue;
        end := start + offset;
        head := buf[..end];
        (line, fields) := head.split_once(b"\r\n") ?? (head, b"");

        // Drain any outstanding request body before closing the connection.
        size := content_length(fields) ?? return Ok(());
        received := used - (end + 4);
        if received < size {
            mut left := size - received;
            mut chunk := []u8[0; 4096];
            while left > 0 {
                count := stream.read(&mut chunk, READ_TIMEOUT_MS)?;
                if count == 0 {
                    return Ok(());
                }
                if count >= left {
                    break;
                }
                left -= count;
            }
        }
        return route(&stream, listener, line);
    }
}

""" + s[s.index('fn main('):])
PY
```


```sh
"$GRAIL_COMPILER" fmt main.grl
```

```text

[exit 0]
```

```sh
"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
```

```text
ok

[exit 0]
```

```sh
"$GRAIL_COMPILER" build --no-cache main.grl
```

```text
     Linking main
    Finished main in 1.30s (1 compiled)

[exit 0]
```
`nl -ba main.grl` confirms final layout at this step: reply 7-12, route 14-30, content_length 32-39, handle 41-77, main 79-93. Additional test reuses `tmp/selftest.py:1-50`. Running with a 32-descriptor limit is a behavioral test for stream leaks, not a formal proof.
```sh
head -n 50 tmp/selftest.py > tmp/limits.py
cat >> tmp/limits.py <<'PY'
with server() as (p, addr):
    for i in range(512):
        exchange(addr, b'GET /health')
    print('512 sequential health checks; each connection closed')
    for split in (1, 2, 3):
        with conn(addr) as s:
            data = request(b'GET /echo/split')
            s.sendall(data[:-split])
            assert not select.select([s], [], [], .025)[0]
            s.sendall(data[-split:])
            read_reply(s, b'split')
    with conn(addr) as s:
        s.sendall(b'GET /health HTTP/1.1\r\n\r\n')
        read_reply(s)
    with conn(addr) as s:
        s.sendall(request(b'POST /shutdown', b'Content-Length: 9\r\n') + b'abc')
        s.shutdown(socket.SHUT_WR)
        assert s.recv(1) == b''
    exchange(addr, b'GET /health')
    print('All CRLFCRLF splits, empty header list, incomplete shutdown body passed')
    with contextlib.ExitStack() as stack:
        streams = [stack.enter_context(conn(addr)) for _ in range(8)]
        for i, s in enumerate(streams):
            s.sendall(b'GET /echo/'+str(i).encode()+b' HTTP/1.1\r\nHost: localhost\r\n')
        exchange(addr, b'GET /health')
        exchange(addr, b'POST /shutdown', b'bye')
        for i, s in enumerate(streams):
            s.sendall(b'\r\n')
            read_reply(s, str(i).encode())
    print('8/8 unfinished echoes completed after shutdown')
PY
```


```sh
ulimit -n 32 || exit 1
python3 -B -u tmp/limits.py
```

```text
Piped startup: LISTEN 35415
512 sequential health checks; each connection closed
All CRLFCRLF splits, empty header list, incomplete shutdown body passed
8/8 unfinished echoes completed after shutdown
Clean exit 0; no further output

[exit 0]
```

```sh
python3 -B -u tmp/selftest.py
```

```text
Piped startup: LISTEN 38787
Routes, byte lengths, UTF-8, large echo, 404s, EOF passed
Clean exit 0; no further output
Piped startup: LISTEN 37193
128/128 concurrent echoes passed while another request was incomplete
Listener refused new connection during drain
Fragmented request finished after bye
Clean exit 0; no further output
Piped startup: LISTEN 40695
Early EOF, resets, split POST body passed
Clean exit 0; no further output
Piped startup: LISTEN 40997
Idle client closed in 3.00s from shutdown
Clean exit 0; no further output

[exit 0]
```
### Limitation — write timeout granularity (documented, not a failed test)

While reviewing idle-client behavior against the socket signatures from step 1: `book/chapters/standard-library.md:102-105` says `stream.write_all(data: &[u8]) -> io::Error!bool` with "no per-call `timeout_ms` parameter — bound slow writes with an enclosing `task_scope` deadline"; compare `:101` for timed reads. Same `nl -ba`/`sed` command as step 1. This is a real API distinction for graceful shutdown, not a compiler bug or a missing-doc claim. `main.grl:7-12` uses the one-argument form; `:43-46,65` cap head size (and thus echo size) and use relative read timeouts. No per-write timeout was needed or requested, and no blocked response was observed. A scope deadline is the documented alternative; deliberately not cancelling in-flight handlers.

## 6. Required final verification and repeat tests


```sh
"$GRAIL_COMPILER" fmt --check main.grl
```

```text

[exit 0]
```

```sh
"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
```

```text
ok

[exit 0]
```

```sh
"$GRAIL_COMPILER" build --no-cache main.grl
```

```text
     Linking main
    Finished main in 1.39s (1 compiled)

[exit 0]
```

```sh
python3 -B -u tmp/selftest.py
```

```text
Piped startup: LISTEN 44833
Routes, byte lengths, UTF-8, large echo, 404s, EOF passed
Clean exit 0; no further output
Piped startup: LISTEN 46219
128/128 concurrent echoes passed while another request was incomplete
Listener refused new connection during drain
Fragmented request finished after bye
Clean exit 0; no further output
Piped startup: LISTEN 34265
Early EOF, resets, split POST body passed
Clean exit 0; no further output
Piped startup: LISTEN 33947
Idle client closed in 3.00s from shutdown
Clean exit 0; no further output

[exit 0]
```

```sh
ulimit -n 32 || exit 1
python3 -B -u tmp/limits.py
```

```text
Piped startup: LISTEN 33125
512 sequential health checks; each connection closed
All CRLFCRLF splits, empty header list, incomplete shutdown body passed
8/8 unfinished echoes completed after shutdown
Clean exit 0; no further output

[exit 0]
```
### Final outcome

`wc -l main.grl friction.md` (93 and 573 lines at that moment) and `rg -n '^##|^\[exit' friction.md` confirmed all recorded exit codes were 0. **Non-Grail / self-mistake**: this final `rg` used a non-raw wrapper string again, this time `<borg-runtime>:8: SyntaxWarning: "\[" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\["? A raw string is also an option.` This affected neither the shell regex nor the preceding verification. Raw wrapper string used here.

All three requested Grail commands passed; the check reported `ok`. No Grail compiler or runtime bug, poor-message diagnostic, abort, or other unresolved issue encountered. One documentation ambiguity and one documented API limitation as recorded above; wrapper quoting warnings were mine. Final server: `main.grl:25` stops the listener, `:42` defers each moved stream's close, `:82` defers the listener close until `:86-92` has joined the handlers. Tests above show refusal during drain, correct in-flight responses, low-descriptor reuse, idle timeout, and all five final child processes exiting 0 with empty stderr. No evidence of descriptor leakage.

````````

#### Tester final message

````````markdown
Implemented the standalone HTTP/1.1 server in `main.grl` and maintained the contemporaneous `friction.md` in the assigned workspace.

### Final verification

| Command | Result |
|---|---|
| `"$GRAIL_COMPILER" fmt --check main.grl` | PASS |
| `"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl` | PASS |
| `"$GRAIL_COMPILER" build --no-cache main.grl` | PASS |

### Self-tests

All passed against the final binary, `target/main`:

- Flushed `LISTEN <port>` announcement and loopback connectivity.
- All required routes, status codes, response bodies, content lengths, and connection closure.
- 128 concurrent echo requests while another request remained incomplete.
- Graceful shutdown: new connections refused, eight in-flight responses completed successfully.
- 512 sequential connections under a 32-descriptor limit, with no evidence of descriptor leakage.
- Fragmented requests, UTF-8 echoes, client resets, early disconnects, and idle-client timeout.

All five final server processes exited with **code 0**, with empty stderr and no aborts.

### Friction summary

- **Documentation:** Ambiguous qualification of worker linear-ownership diagnostics under different trap policies.
- **Standard-library limitation:** `Stream.write_all` has no per-call timeout; scope deadlines are the documented alternative.
- **Non-Grail:** Python wrapper escaping warnings, recorded separately.
- **Compiler/runtime bugs or poor diagnostics:** None encountered.

The complete log includes commands, source references, documentation quotes, reproducers, workarounds, and verification outputs.
````````

### generic_btree — Generic In-Memory B-Tree

#### Verbatim task brief

Write a standalone Grail program in `main.grl` implementing a generic in-memory B-Tree `BTree<K: order::Ord, V>` (order >= 3 / min-degree >= 2) with:
1. `new()`, `len(&self) -> u64`, `insert(&mut self, key: K, value: V) -> V?`, `get(&self, key: &K) -> (&V)?`, and an in-order traversal method.
2. Use natural comparison operators (`<`, `==`) on generic `K` without manual `ops::Eq::eq`/`order::less` workarounds.
3. In `main()`, instantiate and test BOTH:
   - `BTree<u64, string>`: insert 50 keys in pseudo-random order (`(i * 37 + 13) % 50` for `i in 0..50`), overwrite 5 keys checking `insert` returns `Some(old)`, verify all 50 `get` lookups and strictly sorted in-order traversal.
   - `BTree<string, u64>`: insert 10 distinct string keys out of order, verify `get` lookups and sorted order.
4. Print exactly `OK u64=50 str=10 sorted=true` on stdout and exit 0.

#### `generic_btree/main.grl` — 5054 bytes, SHA-256 `5ef702e7aabcf8df61e9d39ed34fbdc2b4d586871be86efb053a07878cf081ac`

````````grl
use mem;
use order;

// Minimum degree 3: a non-root node holds 2 to 5 entries and, unless a
// leaf, one more child than entries. A sixth entry triggers a split.
const DEGREE: u64 = 3;

struct Entry<K, V> {
    key: K,
    value: V,
}

struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}

impl<K: order::Ord, V> Node<K, V> {
    fn empty() -> Node<K, V> {
        Node { entries: [], children: [] }
    }

    // First entry not less than key, or the rightmost child index.
    fn locate(&self, key: &K) -> (u64, bool) {
        for i in self.entries.len() {
            if self.entries[i].key < key {
                continue;
            }
            // Ord also groups NaNs together, even though IEEE equality does not.
            return (i, self.entries[i].key == key || !(key < self.entries[i].key));
        }
        (self.entries.len(), false)
    }

    fn get(&self, key: &K) -> (&V)? {
        (i, found) := self.locate(key);
        if found {
            return Some(&self.entries[i].value);
        }
        if self.children.is_empty() {
            return None;
        }
        self.children[i].get(key)
    }

    fn overflowing(&self) -> bool {
        self.entries.len() == 2 * DEGREE
    }

    // Keep the low half in place and promote the separator into this node.
    fn split_child(&mut self, i: u64) {
        left := &mut self.children[i];
        entries := left.entries.split_off(DEGREE);
        separator := left.entries.pop().expect("overflowing child has a separator");
        children := if left.children.is_empty() {
            []Node<K, V>()
        } else {
            left.children.split_off(DEGREE)
        };
        self.entries.insert(i, separator);
        self.children.insert(i + 1, Node { entries, children });
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        (i, found) := self.locate(&key);
        if found {
            return Some(mem::replace(&mut self.entries[i].value, value));
        }
        if self.children.is_empty() {
            self.entries.insert(i, Entry { key, value });
            return None;
        }
        old := self.children[i].insert(key, value);
        if self.children[i].overflowing() {
            self.split_child(i);
        }
        old
    }

    fn collect<a>(&a self, out: &mut []&a K) {
        for i in self.entries.len() {
            if !self.children.is_empty() {
                self.children[i].collect(out);
            }
            out.push(&self.entries[i].key);
        }
        if !self.children.is_empty() {
            self.children[self.entries.len()].collect(out);
        }
    }
}

struct BTree<K: order::Ord, V> {
    root: Node<K, V>,
    count: u64,
}

impl<K: order::Ord, V> BTree<K, V> {
    fn new() -> BTree<K, V> {
        BTree { root: Node<K, V>::empty(), count: 0 }
    }

    fn len(&self) -> u64 {
        self.count
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        old := self.root.insert(key, value);
        if old.is_none() {
            self.count += 1;
            // Only a root split increases the height, for every leaf at once.
            if self.root.overflowing() {
                child := mem::replace(&mut self.root, Node<K, V>::empty());
                self.root.children.push(child);
                self.root.split_child(0);
            }
        }
        old
    }

    fn get(&self, key: &K) -> (&V)? {
        self.root.get(key)
    }

    fn in_order<a>(&a self) -> []&a K {
        mut keys: []&a K = [];
        keys.reserve(self.count);
        self.root.collect(&mut keys);
        keys
    }
}

fn main() {
    mut numbers := BTree<u64, string>::new();
    for i in 0..50 {
        key := (i * 37 + 13) % 50;
        assert(numbers.insert(key, f"v{key}").is_none());
    }
    assert(numbers.len() == 50);
    for i in 0..5 {
        key := i * 10;
        old := numbers.insert(key, f"new{key}").expect("overwriting an existing key");
        assert(old == f"v{key}");
    }
    assert(numbers.len() == 50);
    for key in 0..50 {
        expected := if key % 10 == 0 { f"new{key}" } else { f"v{key}" };
        assert(numbers.get(&key).expect("missing number") == expected);
    }
    ordered := numbers.in_order();
    assert(ordered.len() == 50);
    for i in 1..ordered.len() {
        assert(ordered[i - 1].* < ordered[i].*);
    }

    mut words := BTree<string, u64>::new();
    names := []string[
        "lime",
        "apple",
        "peach",
        "fig",
        "plum",
        "banana",
        "kiwi",
        "pear",
        "date",
        "grape"
    ];
    for i in names.len() {
        assert(words.insert(names[i].clone(), i).is_none());
    }
    assert(words.len() == 10);
    for i in names.len() {
        assert(words.get(&names[i]).expect("missing word").* == i);
    }
    sorted := words.in_order();
    assert(sorted.len() == 10);
    for i in 1..sorted.len() {
        assert(sorted[i - 1].* < sorted[i].*);
    }
    println(f"OK u64={numbers.len()} str={words.len()} sorted=true");
}
````````

#### `generic_btree/friction.md` — 16010 bytes, SHA-256 `9103763d214cebcd5f2dc13104935533d2c2e0c3f62aea8bea17df15839aa1b9`

````````markdown
# Generic B-tree — session friction log

Commands below each run on `archlinux` via `borg.exec` with this exact prefix, also used for all file operations. Doc paths are relative to `$GRAIL_HOME`; line numbers use `nl -ba`. I record issues in discovery order and separate observations from diagnoses.

```sh
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/generic_btree/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/generic_btree/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/generic_btree/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/generic_btree" || exit 1
```

## Start

`pwd; ls -la` confirmed the specified working directory, with just cache, tmp, xdg_cache subdirectories. No initial friction. No fixture. Starting from the allowlisted user documentation.

## 1. Examples not visible in the supplied raw chapters — doc (access gap)

```sh
nl -ba "$GRAIL_HOME/book/chapters/generics.md"
nl -ba "$GRAIL_HOME/book/chapters/methods.md"
nl -ba "$GRAIL_HOME/book/chapters/collections.md"
```

In the allowed Markdown, some examples are just placeholders, e.g. `book/chapters/generics.md:21,26,38,193` (`{{example:generic-types}}`, `{{example:generic-functions}}`, `{{example:affine-generic}}`, `{{example:operator-overloading}}`), `methods.md:9` (`{{example:methods}}`), `collections.md:10,49` (`{{example:collections}}`, `{{example:map-iteration}}`). I wanted to see how to write comparisons and non-copy operations in a generic method; there is no code at those markers. This is about the provided *source* docs, not a claim about a rendered book. No outside links followed. Workaround: use the prose (`generics.md:17–19,28–36,181–185` — “a `K: order::Ord` bound gives you `==` and `!=` as well as `<`, `<=`, `>`, and `>=`”; `methods.md:14,18` — “An elided result reference follows the receiver's lifetime.”, `impl<T> Stack<T> { ... }`) and inline examples. `collections.md:115–161` describes an existing ordered map; not using it, implementing the tree directly.

## 2. Finding split_off; command wrapper warning

```sh
nl -ba "$GRAIL_HOME/book/chapters/records-and-vectors.md"
rg -n 'replace\(|split_off|\.remove\(|\.insert\(|recursive (type|struct)|assert\(|assert_eq|\.is_none\(|\.expect\(' "$GRAIL_HOME"/{docs/{reference,testing},book/chapters/{standard-library,ownership,enums-and-errors,cheatsheet}}.md | sed "s|$GRAIL_HOME/||"
```

- **Non-Grail / self-mistake**: at `<borg-runtime>:2` the host call's Python command string for the `rg` regex above was a non-raw triple-quoted literal. `SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.` The shell got the intended regex and returned the matches (exit 0); use a raw string for regex commands below. This is not from the Grail compiler.
- **Doc (discoverability)**: `book/chapters/records-and-vectors.md:20–22` confirms “a vector field such as `children: []Node<K, V>` already provides that heap indirection directly”. Its table “The vector (and slice) methods and their results” (:35–49) lists `remove`, `insert`, and `append`, but not a way to move the entire upper half to a new vector. Also absent in `collections.md:88–96`. I looked in `docs/reference.md:184` and found `v.split_off(at: u64) -> []T` (“moves `v[at..]` into a new owned vector and truncates `v` to `at`”). So the capability *is* documented there; no need to repeatedly remove elements. Same placeholder issue as §1 at `records-and-vectors.md:12,58` (`{{example:records}}`, `{{example:vectors}}`).

```sh
nl -ba "$GRAIL_HOME/docs/reference.md" | sed -n '169,200p;396,415p;996,1017p'
nl -ba "$GRAIL_HOME/docs/testing.md" | sed -n '1,68p'
nl -ba "$GRAIL_HOME/book/chapters/ownership.md" | sed -n '48,78p;102,130p'
rg -n 'vector of (references|borrow)|\[\]&[a-z] |\[\]&T|output lifetime|short.circuit|\.clone\(\)|&&' "$GRAIL_HOME"/{docs/reference,book/chapters/{views,bytes-and-text,control-flow}}.md | sed "s|$GRAIL_HOME/||"
```

**Non-Grail / self-mistake** (same wrapper issue on this command, `<borg-runtime>:4`): `SyntaxWarning: "\[" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\["? A raw string is also an option.` This command was still non-raw; exit 0. `docs/reference.md:184–185,402–403,1005–1008` confirms `split_off`, `mem::replace`, `.is_none()` and `.expect(...)`; `docs/testing.md:38` documents `assert(condition);`. `book/chapters/ownership.md:104–105` (“Text compares through a reference as well; records and vectors compare as values only.”) made me wonder whether reference comparisons on a generic key would work as described by `generics.md:181–185`. Will check via compilation, including a record specialization in self-tests.

## 3. Traversal lifetime and command help

```sh
nl -ba "$GRAIL_HOME/book/chapters/ownership.md" | sed -n '125,175p'
rg -n '(^|[^a-z])lifetime|\[\]&|borrowed (references|elements)|\.\.|\[\]T\?' "$GRAIL_HOME/docs/reference.md" | rg 'lifetime|\[\]&|borrowed (references|elements)|\[\]T\?' | head -50
"$GRAIL_COMPILER" fmt --help
```

`book/chapters/ownership.md:160–174` answers the traversal question exactly: `fn in_order<a>(&a self) -> []&a K` and `fn collect<a>(&a self, out: &mut []&a K)`, with `keys[0].* < keys[1].*`. The example there is visible despite placeholders at :146,151. `fmt --help` exits 0 and prints global help, including `grail fmt [--check] [--migrate] [--json] [FILES or DIRS]`. **Doc (CLI)**: this help lists `grail check [FILE.grl] [--json] [--deny-warnings]` and `grail build ... [--cache] ...` but not the requested `--no-cache` flag. Will try the exact invocations in the task. This is a help omission if accepted, not a complaint that the flag fails.

## 4. First source and compilation

Wrote `main.grl` via `cat > main.grl <<'GRAIL'` (Node) then `cat >> main.grl <<'GRAIL'` (tree and main), each closed by `GRAIL`. Repro is the file itself. Chose to repair overflow **on return** from the recursive insert rather than pre-split on the way down: no split on overwrite. Degree 3, six entries transiently, promote index 2 to leave two and three entries (`main.grl:46–62`). In `locate` (`main.grl:24–33`), use `==` for the fast equality check and the reverse `<` for ordering equivalence in the IEEE corner case (`book/chapters/generics.md:185–188`: “`NaN` sorts last”). No direct interface comparison calls.

```sh
"$GRAIL_COMPILER" fmt main.grl && nl -ba main.grl && "$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
```

Exit 0. `formatted main.grl`, then `ok`; the compiler accepted the direct `<` and `==` operators on a generic field and borrowed key and the recursive collection of borrowed keys on the first attempt. No warning. `--no-cache` is accepted for check despite not being mentioned in help.

```sh
"$GRAIL_COMPILER" build --no-cache main.grl && ls -la
```

Exit 0. `Linking main` / `Finished main in 0.67s (1 compiled)`. Confirms §3 omission for build as well. The build summary did not give the executable path; there was a `target` directory and no `./main`, so I located the binary within `target` rather than guessing a path.

```sh
rg --files --hidden --no-ignore target -g main
exe=$(rg --files --hidden --no-ignore target -g main | head -1)
printf 'OK u64=50 str=10 sorted=true\n' > tmp/expected
test -n "$exe" && "./$exe" > tmp/stdout 2> tmp/stderr
status=$?
printf 'exit=%s\n' "$status"
cat tmp/stdout tmp/stderr
test "$status" -eq 0 && test ! -s tmp/stderr && cmp tmp/expected tmp/stdout
```

Found `target/main`. Exit 0, stdout `OK u64=50 str=10 sorted=true` plus exactly LF (byte comparison passed), stderr empty. The prescribed tests are in `main.grl:133–182`. No runtime failures.

## 5. Extra self-tests

I will exercise more than the required example in a workspace-local copy of the exact implementation with a separate main. Check occupancy and uniform leaf depth across splits and test ascending, descending and scattered keys, misses, replacements and record keys.

```sh
rg -n 'NAN|NaN|nan\(|is_nan|from_bits\(|[[:space:]]target/|--no-cache' "$GRAIL_HOME"/{docs/reference,book/chapters/{numbers,introduction,cheatsheet}}.md | sed "s|$GRAIL_HOME/||"
```

`book/chapters/numbers.md:67,82–83` includes `f64::from_bits(b)`, `is_nan`; `docs/reference.md:764` says “total order: NaN sorts after every number”. Including a special case to check that the reverse `<` in `locate` handles this when K specializes to f64.

**Reproducer and result** (full harness retained at `tmp/stress.grl`; it is not imported by the submission):

```sh
sed '/^fn main()/,$d' main.grl > tmp/stress.grl
# cat >> tmp/stress.grl <<'GRAIL' ... GRAIL (body retained as tmp/stress.grl:133–224)
nl -ba tmp/stress.grl | sed -n '133,$p'
"$GRAIL_COMPILER" check --no-cache --deny-warnings tmp/stress.grl && "$GRAIL_COMPILER" build --no-cache tmp/stress.grl -o tmp/stress && ./tmp/stress
```

Check, build and run all exited 0. `ok`, `Linking stress`, `Finished stress in 0.73s (1 compiled)`, then:

```text
sweep 1: 4096 keys, depth 6 OK
sweep 4095: 4096 keys, depth 5 OK
sweep 1571: 4096 keys, depth 5 OK
record keys OK
float keys OK
```

- `tmp/stress.grl:133–186,218–221`: checked empty len/get/traversal, 4,096 distinct keys per order (ascending, descending, permuted), occupancy, child count, within-node ordering, and common leaf depth at checkpoints. Then misses between keys plus one past the end, every lookup, every overwrite and old value, stable size and depth, exact traversal and all final values. No invariant failures.
- `tmp/stress.grl:188–202,222`: `$derive(Ord)` record with an owned string and ID, 100 reverse-order inserts, lookup and replacement by a newly constructed equal key. **Doc (wording ambiguity, §2)**: `ownership.md:104–105` could be read as precluding these mixed field/reference operations. `generics.md:181–185` is the useful rule for this context. `tmp/stress.grl:26,30` worked unchanged with K = Tag. This is not a claim about a comparison between two concrete `&Tag` variables outside generic code.
- `tmp/stress.grl:204–216,223`: NaN and signed zero keys behaved as intended; equal-by-order replacements returned the previous values and did not add keys.

## 6. Final verification

**Non-Grail / self-edit**: the comment `2..5 entries` at `main.grl:4` meant two through five inclusive, but `book/chapters/methods.md:15` notes “`for day in 1..4` counts 1, 2, 3”. Changed the comment to “2 to 5 entries” in both files to avoid suggesting an exclusive maximum. No code change. Full harness preparation for §5, including the original heredoc body (run in the workspace with the prefix above):

```sh
sed '/^fn main()/,$d' main.grl > tmp/stress.grl
cat >> tmp/stress.grl <<'GRAIL'
fn depth(node: &Node<u64, u64>, root: bool) -> u64 {
    n := node.entries.len();
    assert(n < 2 * DEGREE);
    if !root {
        assert(n >= DEGREE - 1);
    }
    for i in 1..n {
        assert(node.entries[i - 1].key < node.entries[i].key);
    }
    if node.children.is_empty() {
        return 0;
    }
    assert(n > 0);
    assert(node.children.len() == n + 1);
    d := depth(&node.children[0], false);
    for i in 1..node.children.len() {
        assert(depth(&node.children[i], false) == d);
    }
    d + 1
}

fn sweep(step: u64, start: u64) {
    mut tree := BTree<u64, u64>::new();
    assert(tree.len() == 0);
    assert(tree.get(&start).is_none());
    assert(tree.in_order().is_empty());
    n := 4096;
    for i in n {
        k := 2 * ((start + step * i) % n);
        assert(tree.insert(k, k + 1).is_none());
        assert(tree.len() == i + 1);
        if i < 128 || i % 127 == 0 {
            assert(depth(&tree.root, true) < 12);
        }
    }
    height := depth(&tree.root, true);
    assert(height >= 4);
    for i in n {
        k := 2 * i;
        odd := k + 1;
        assert(tree.get(&odd).is_none());
        assert(tree.get(&k).expect("initial") == k + 1);
        assert(tree.insert(k, k + 2).expect("replaced") == k + 1);
        assert(tree.len() == n);
    }
    assert(depth(&tree.root, true) == height);
    keys := tree.in_order();
    assert(keys.len() == n);
    for i in n {
        assert(keys[i].* == 2 * i);
        assert(tree.get(keys[i].*).expect("final") == 2 * i + 2);
    }
    println(f"sweep {step}: {n} keys, depth {height} OK");
}

$derive(Ord)
struct Tag { category: string, id: u64 }

fn records() {
    mut tags := BTree<Tag, string>::new();
    for i in 100 {
        k := Tag { category: "red", id: 99 - i };
        assert(tags.insert(k, f"tag {i}").is_none());
    }
    q := Tag { category: "red", id: 51 };
    assert(tags.get(&q).expect("tag") == "tag 48");
    assert(tags.insert(q, "new").expect("old") == "tag 48");
    assert(tags.len() == 100);
    println("record keys OK");
}

fn floats() {
    mut vals := BTree<f64, u64>::new();
    nan := f64::from_bits(0x7ff8000000000000);
    assert(nan.is_nan());
    assert(vals.insert(2.0, 1).is_none());
    assert(vals.insert(nan, 2).is_none());
    assert(vals.insert(0.0, 3).is_none());
    assert(vals.insert(-0.0, 4).expect("zero") == 3);
    assert(vals.insert(nan, 5).expect("nan") == 2);
    assert(vals.len() == 3);
    assert(vals.get(&nan).expect("nan key") == 5);
    println("float keys OK");
}

fn main() {
    sweep(1, 0);
    sweep(4095, 4095);
    sweep(1571, 11);
    records();
    floats();
}
GRAIL
```

```sh
set -e
sed -i '4s/2\.\.5 entries/2 to 5 entries/' main.grl
sed -i '4s/2\.\.5 entries/2 to 5 entries/' tmp/stress.grl
sed '/^fn main()/,$d' main.grl | cmp - <(head -132 tmp/stress.grl)
"$GRAIL_COMPILER" check --no-cache --deny-warnings tmp/stress.grl
"$GRAIL_COMPILER" build --no-cache tmp/stress.grl -o tmp/stress
./tmp/stress
"$GRAIL_COMPILER" fmt --check main.grl
"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
"$GRAIL_COMPILER" build --no-cache main.grl
./target/main > tmp/final.out 2> tmp/final.err
printf 'OK u64=50 str=10 sorted=true\n' | cmp - tmp/final.out
test ! -s tmp/final.err
cat tmp/final.out
```

**Result:** `set -e` block exited 0. Implementation matched the harness byte-for-byte; stress check printed `ok`, build `Finished stress in 0.67s (1 compiled)`, and all five OK lines from §5 repeated. On `main.grl`:

- `fmt --check` exited 0, silent.
- `check --no-cache --deny-warnings` exited 0, `ok`.
- `build --no-cache` exited 0, `Linking main` / `Finished main in 0.66s (1 compiled)`.
- `./target/main` exited 0. Exact stdout `OK u64=50 str=10 sorted=true` with one LF, no other bytes (`cmp` passed), stderr empty.

**Summary:** Documentation friction only on the Grail side: raw example markers, `split_off` discoverability, wording about borrowed record comparisons, and `--no-cache` omitted in the displayed usage. The binary path was easy to locate in `target` despite not being shown in the build summary. No Grail language/stdlib limitation, compiler/tool bug, bad error diagnostic, Grail compilation error, warning or test failure encountered. The three Python string-escape warnings and the comment clarification were mine, not Grail problems. No comparison workarounds needed.

**Non-Grail / self-mistake, final log inspection:** the same non-raw Python wrapper issue at `<borg-runtime>:9` occurred once more with the following inspection of the Markdown log:

```sh
rg -n '^(## |cat >> tmp/stress|GRAIL$|\*\*Result|\*\*Summary)' friction.md; wc -l main.grl friction.md
```

`SyntaxWarning: "\*" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\*"? A raw string is also an option.` Shell exit 0, expected headings and counts. Used a raw literal in this correction. No changes to the verified program.
````````

#### Tester final message

````````markdown
Implemented the standalone generic B-tree in `main.grl` and documented the session in `friction.md`.

**All required verification passed** using the pinned Grail compiler.

| Check | Result |
|---|---|
| `fmt --check main.grl` | PASS |
| `check --no-cache --deny-warnings main.grl` | PASS |
| `build --no-cache main.grl` | PASS |
| Executable exit code | 0 |
| Exact stdout comparison | PASS |
| Stderr | Empty |

```text
OK u64=50 str=10 sorted=true
```

The implementation uses minimum degree 3, recursive node splitting, borrowed in-order traversal, and natural generic `<` and `==` operators without manual comparison workarounds.

**Additional self-tests:** Three 4,096-key runs passed with ascending, descending, and permuted insertion orders. All checked node occupancy, balanced leaf depth, lookups, misses, overwrites, and traversal ordering. Record keys and floating-point edge cases also passed.

**Friction summary:** Documentation discoverability and wording issues were recorded, including missing raw examples, `split_off` discoverability, and the omitted `--no-cache` help flag. No Grail compiler bug, language limitation, compilation warning, or runtime failure was encountered. Non-Grail mistakes are documented separately.
````````

### zero_alloc_codec — Zero-Alloc Binary Packet Codec

#### Verbatim task brief

Write a standalone Grail program in `main.grl` implementing a zero-allocation binary packet codec:
1. Define `enum Kind: u8 { Ping = 1, Data = 2, Ack = 3 }` (using checked `Kind::from_u8`), a multi-payload/struct-variant `enum Packet { Ping(u32), Data { seq: u32, len: u16, tag: u8 }, Ack { seq: u32, ok: bool } }`, and `enum CodecErr { TooShort, BadKind(u8), BufferFull }`.
2. Implement `$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64` (big-endian wire format returning bytes written) and `$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet`.
3. Verify all 3 variants round-trip through a stack `[64]u8` buffer inside a `$no_alloc` helper function, AND verify malformed inputs (empty buffer -> `TooShort`, tag `99` -> `BadKind(99)`, 2-byte `Data` -> `TooShort`, tiny output slice -> `BufferFull`) return the expected error variants.
4. Print exactly `OK roundtrip=3 errors=4` on stdout and exit 0.

#### `zero_alloc_codec/main.grl` — 3343 bytes, SHA-256 `4989b57e46192c8e6c963cabbc6b90f194d63405a1ec438ba2fe196d338ad4d1`

````````grl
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

$derive(Eq)
enum CodecErr {
    TooShort,
    BadKind(u8),
    BufferFull
}

// One kind byte and a big-endian u32, then the variant's remaining fields.
const PING_SIZE: u64 = 5;
const DATA_SIZE: u64 = 8;
const ACK_SIZE: u64 = 6;

$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64 {
    match pkt {
        .Ping(value) => {
            if out.len() < PING_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ping.u8();
            out.store_u32_be(1, value);
            PING_SIZE
        }
        .Data { seq, len, tag } => {
            if out.len() < DATA_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Data.u8();
            out.store_u32_be(1, seq);
            out.store_u16_be(5, len);
            out[7] = tag;
            DATA_SIZE
        }
        .Ack { seq, ok } => {
            if out.len() < ACK_SIZE {
                return CodecErr::BufferFull;
            }
            out[0] = Kind::Ack.u8();
            out.store_u32_be(1, seq);
            out[5] = if ok { 1 } else { 0 };
            ACK_SIZE
        }
    }
}

$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet {
    if buf.len() == 0 {
        return CodecErr::TooShort;
    }
    raw := buf[0];
    kind := Kind::from_u8(raw) ?? return CodecErr::BadKind(raw);
    match kind {
        .Ping => {
            if buf.len() < PING_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ping(buf.load_u32_be(1))
        }
        .Data => {
            if buf.len() < DATA_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Data { seq: buf.load_u32_be(1), len: buf.load_u16_be(5), tag: buf[7] }
        }
        .Ack => {
            if buf.len() < ACK_SIZE {
                return CodecErr::TooShort;
            }
            Packet::Ack { seq: buf.load_u32_be(1), ok: buf[5] != 0 }
        }
    }
}

$no_alloc fn roundtrip(pkt: Packet, buf: &mut [u8], wire: &[u8]) {
    n := encode(&pkt, buf).expect("packet should fit");
    assert(n == wire.len());
    frame := buf[..n];
    assert(frame == wire);
    decoded := decode(frame).expect("encoded packet should decode");
    assert(decoded == pkt);
}

$no_alloc fn expect_error<T>(result: CodecErr!T, expected: CodecErr) {
    match result {
        Ok(_) => panic("expected codec failure"),
        Err(e) => {
            assert(e == expected);
        }
    }
}

$no_alloc fn verify() {
    mut buf: [64]u8 = [0; 64];
    roundtrip(.Ping(0x12345678), &mut buf[..], b"\x01\x12\x34\x56\x78");
    data := Packet::Data { seq: 0x89abcdef, len: 0x4567, tag: 0xfe };
    roundtrip(data, &mut buf[..], b"\x02\x89\xab\xcd\xef\x45\x67\xfe");
    ack := Packet::Ack { seq: 0x01020304, ok: true };
    roundtrip(ack, &mut buf[..], b"\x03\x01\x02\x03\x04\x01");

    expect_error(decode(b""), .TooShort);
    expect_error(decode(b"\x63"), .BadKind(99));
    expect_error(decode(b"\x02\x00"), .TooShort);
    ping := Packet::Ping(42);
    expect_error(encode(&ping, &mut buf[..1]), .BufferFull);
}

$no_alloc fn main() {
    verify();
    println("OK roundtrip=3 errors=4");
}
````````

#### `zero_alloc_codec/friction.md` — 12431 bytes, SHA-256 `fc9299fcab4ce5e42639d86c6f3baa56280c831ac03b228d2e3b5f44709251a6`

````````markdown
# Zero-allocation packet codec — newcomer log

The shell snippets in this log are run via `borg.exec` on `archlinux`, each
with this exact prefix (paths in doc references are relative to `$GRAIL_HOME`):

```sh
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/zero_alloc_codec/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/zero_alloc_codec/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/zero_alloc_codec/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/zero_alloc_codec" || exit 1
```

## 1. Start

`ls -la` (exit 0): fresh workspace with only `cache`, `tmp`, `xdg_cache`.
No fixture or existing source. No friction at this point. Starting with
enums, errors, byte access and checked effects in the allowed docs.

## 2. First documentation and help pass

Commands:

```sh
nl -ba "$GRAIL_HOME/book/chapters/enums-and-errors.md"
nl -ba "$GRAIL_HOME/book/chapters/bytes-and-text.md"
rg -n 'no_alloc|from_u8|[bB]ig.endian|[ub](16|32)_be|_be_(u16|u32)' "$GRAIL_HOME/docs/reference.md" "$GRAIL_HOME/book/chapters/standard-library.md"
rg -n 'enum.*(Eq|equal|comparison|==)|derive\(.*Eq|array literal|fixed array|\[0;|\.\.n\]|\\x|assert\(|assert |\bmatches\b|\$test\b' "$GRAIL_HOME/docs/reference.md" "$GRAIL_HOME/book/chapters/cheatsheet.md" "$GRAIL_HOME/book/chapters/views.md" "$GRAIL_HOME/docs/testing.md"
nl -ba "$GRAIL_HOME/docs/reference.md" | sed -n '95,120p;160,210p;250,272p'
"$GRAIL_COMPILER" fmt --help
"$GRAIL_COMPILER" build --help
nl -ba "$GRAIL_HOME/docs/reference.md" | sed -n '755,784p'
nl -ba "$GRAIL_HOME/book/chapters/views.md" | sed -n '1,64p'
nl -ba "$GRAIL_HOME/docs/testing.md" | sed -n '6,47p'
rg -n -- '--no-cache|--report effects|grail build .*grl|grail test .*grl' "$GRAIL_HOME/docs/agents.md" "$GRAIL_HOME/docs/reference.md" "$GRAIL_HOME/book/chapters/introduction.md"
```

- **doc (scope: raw book chapters available for this exercise).** I wanted
  worked examples of typed enum construction / matching and error returns.
  `book/chapters/enums-and-errors.md:7,54,151` actually show
  `{{example:enums}}`, `{{example:enum-shorthand}}`, `{{example:errors}}`;
  `book/chapters/bytes-and-text.md:9` has `{{example:bytes}}`. These are
  unexpanded template markers in these files, not a claim about a rendered
  book. Workaround: use the prose and inline snippets instead. In particular
  `enums-and-errors.md:20–23` gives `Blend::from_u8(raw) -> Blend?` with
  “zero heap allocation in `$no_alloc` code”, :50–52 `?? return 0`, :121–126
  a direct return of the failure, :293–301 the copy rule for scalars in `&`
  matches, :341–349 `Err(.TooShort)` and `Err(_)`. `bytes-and-text.md:130–139`
  gives `load_u32_be(&self, at: u64) -> u32` and the matching stores plus
  their size preconditions. No external example files needed.
- **doc (CLI discoverability).** `fmt --help` and `build --help` both printed
  the same general `grail - the Grail compiler and project tool` usage. The
  `grail build` line shows `[--cache]` but not `--no-cache`, and `grail check
  [FILE.grl] [--json] [--deny-warnings]` also omits it. The task supplies
  `--no-cache`, so I will try the exact requested commands rather than infer
  that they are unsupported. No compiler error so far.

- `book/chapters/views.md:15,64` also contains template examples only at
  those points. Its :11–13,31–32 confirm half-open `s[..e]` on arrays and
  views. `book/chapters/cheatsheet.md:38` explicitly says “`x: [64]u8 = [0; 64]`
  is a stack array”; `docs/reference.md:106,254–261,763,772–775,1147` explain
  static byte strings, `Eq` (“Field-wise structural equality”), slice
  comparison and allocation-free `assert(cond)` and `.expect("reason")`.
  This covers the test strategy. `docs/reference.md:1756` also lists
  `--deny-warnings` and not `--no-cache` for `check`.

Additional syntax/CLI check before writing:

```sh
rg -n 'const [A-Z]|^const|[A-Za-z]+::<|enum .+\{.+: .+\}|fn [a-z_]+<T>\(.*!' "$GRAIL_HOME/docs/reference.md" "$GRAIL_HOME/book/chapters/bindings.md" "$GRAIL_HOME/book/chapters/generics.md" "$GRAIL_HOME/book/chapters/cheatsheet.md"
nl -ba "$GRAIL_HOME/docs/reference.md" | sed -n '1749,1766p' 
```

## 3. Initial implementation

`docs/reference.md:374` confirms `const NAME: T = expr;` for the lengths;
:1755 also omits `--no-cache` in the build entry. Wrote `main.grl` via
`cat > main.grl <<'GRL'` with the program as the here-document. Testing the
straightforward documented forms: whole-frame length guards, enum `Eq`,
borrowed `match`, checked kind conversion first, and a generic helper to
check typed errors. No assumption of a payload after the Data fields.
The task does not specify how to treat noncanonical bool bytes or extra
bytes; write 0/1, read nonzero as true, and read a single frame prefix.

```sh
"$GRAIL_COMPILER" fmt main.grl
nl -ba main.grl
"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
```

Formatter printed `formatted main.grl`; `check` printed `ok` and exited 0
on the first attempt, including `--no-cache`. No warnings. See formatted
`main.grl:26–56` (store calls), `:58–84` (checked lookup and loads),
`:86–102` (`Eq`, result handling), `:104–122` (stack buffer, 3 wire
vectors, 4 errors, success line). Next:

```sh
"$GRAIL_COMPILER" build --no-cache main.grl && ls -la
"$GRAIL_COMPILER" check --no-cache --report effects main.grl
```

Build succeeded (`Linking main`, `Finished main in 0.40s (1 compiled)`);
both build and check accept `--no-cache` despite the usage omission. I did
not measure cache behavior. `check --no-cache --report effects main.grl`
returned 0. Excerpts: `main::encode: computed alloc 0 panic 1`,
`main::decode: computed alloc 0 panic 1`, `main::roundtrip: computed alloc 0`,
`main::expect_error: template promises no_alloc`, `main::verify: computed alloc 0`,
`main::main: computed alloc 0`. Both generated `main::eq` rows also have
`computed alloc 0`. Inferred, not declared, dependencies include `[u8]::store_u32_be`,
`[u8]::store_u16_be` and both loads. `panic 1` is not a failed `$no_alloc`
check: there are assertions, checked accesses and a typed-enum defensive
guard (`docs/reference.md:262–265`). No `$no_panic` guarantee requested.

The build messages gave a target name, not a path. Locate the executable:

```sh
ls -lR target
nl -ba "$GRAIL_HOME/docs/reference.md" | sed -n '1110,1124p'
rg -n 'target/|--no-cache' "$GRAIL_HOME/docs/packages.md" "$GRAIL_HOME/book/chapters/packages.md" "$GRAIL_HOME/book/chapters/introduction.md" "$GRAIL_HOME/docs/agents.md" || :
```

`ls -lR target` showed `target/main` and `target/main.o`. Consistent with
`docs/packages.md:17` (“writing build output under `<project>/target/`”);
no issue with finding the executable. `docs/reference.md:1115–1119` calls
the summary fields “hazard bits (`0` = absent, `1` = may happen ...)” and
includes `execution` and `nondeterministic`. The actual report also shows
values beyond 1 (`execution 16 nondeterministic 4` for encode,
`execution 144 nondeterministic 4` for verify). Checking what this means
in the allowed docs; `alloc` itself is unambiguous.

## 4. Self-tests

```sh
rg -n 'execution|nondeterministic|hazard bits' "$GRAIL_HOME/docs/reference.md" "$GRAIL_HOME/docs/agents.md" "$GRAIL_HOME/docs/authority.md"
./target/main >tmp/stdout 2>tmp/stderr
status=$?
printf 'main exit: %s\n' "$status"
cat tmp/stdout
cat tmp/stderr >&2
test "$status" -eq 0 && test ! -s tmp/stderr && printf 'OK roundtrip=3 errors=4\n' | cmp - tmp/stdout
```

`main exit: 0`, `OK roundtrip=3 errors=4`, empty stderr, `cmp` success
including the final newline. Thus all three `roundtrip` calls passed
(length, literal bytes, full decoded value) and all four actual failures
matched the expected `CodecErr`, including the value 99. No runtime issues.

The `rg` search found only `docs/reference.md:1115,1118` for the extra
report fields. Checking for a bitmask legend and range-loop spelling for
additional edge tests:

```sh
rg -n 'cast|convert|\.u8\(|0\.\.|\bas u8\b' "$GRAIL_HOME/book/chapters/numbers.md" "$GRAIL_HOME/book/chapters/iteration.md" "$GRAIL_HOME/book/chapters/cheatsheet.md"
rg -n 'nondeterministic|hazard bits|execution [0-9]|bitmask' "$GRAIL_HOME/book/chapters/performance.md" "$GRAIL_HOME/docs/diagnostics.md" "$GRAIL_HOME/book/chapters/functions.md" || :
```

**doc (effects summary).** No legend in the additional search. The 0/1
explanation in `docs/reference.md:1115–1119` does not explain the 4, 16
or 144 actually printed for the last two fields (reproduce via `check`
with `--report effects` above, `main.grl:26,104`). Used the explicit
`alloc 0` field and checked `no_alloc` promises; no need to guess those
other values. No evidence that the effect checker computed wrong values.

### Additional edge cases (temporary harness)

`book/chapters/iteration.md:3` gives `for i in 0..n`;
`book/chapters/numbers.md:14,65` describes checked casts such as
`small.u16()`. Reuse the program except for `main` and try every shorter
input/output, sentinels, exact-fit frames, padding, integer extremes,
false Ack and every invalid kind byte. Commands and full extra source:

```sh
sed '/^\$no_alloc fn main()/,$d' main.grl > tmp/edge.grl
cat >> tmp/edge.grl <<'GRL'
$no_alloc fn edges(pkt: Packet, wire: &[u8]) {
    mut buf: [9]u8 = [0xa5; 9];
    for i in 0..wire.len() {
        expect_error(decode(wire[..i]), .TooShort);
        expect_error(encode(&pkt, &mut buf[..i]), .BufferFull);
        assert(buf[..] == b"\xa5\xa5\xa5\xa5\xa5\xa5\xa5\xa5\xa5");
    }
    n := encode(&pkt, &mut buf[..wire.len()]).expect("exact fit");
    assert(n == wire.len());
    assert(buf[..n] == wire);
    assert(buf[n] == 0xa5);
    exact := decode(buf[..n]).expect("exact length");
    assert(exact == pkt);
    padded := decode(buf[..]).expect("with trailing bytes");
    assert(padded == pkt);
}

$no_alloc fn main() {
    verify();
    edges(.Ping(0), b"\x01\x00\x00\x00\x00");
    edges(.Data { seq: 0xffffffff, len: 0xffff, tag: 0xff }, b"\x02\xff\xff\xff\xff\xff\xff\xff");
    edges(.Ack { seq: 0x80000000, ok: false }, b"\x03\x80\x00\x00\x00\x00");
    mut one: [1]u8 = [0];
    for i in 0..256 {
        if i == 0 || i > 3 {
            one[0] = i.u8();
            expect_error(decode(one[..]), .BadKind(i.u8()));
        }
    }
    println("edge cases passed");
}
GRL
"$GRAIL_COMPILER" build --no-cache -o tmp/edge tmp/edge.grl && ./tmp/edge
```

Edge build and run exited 0 with `edge cases passed`. This checks 5+8+6 =
19 proper prefixes for `TooShort` and 19 corresponding capacities for
`BufferFull` without changing the sentinel bytes. Each of the 253 undeclared
kind bytes returned `BadKind` with that exact byte. All 3 exact fits and
padded reads passed, including zero Ping, max fields for Data, high-bit
sequence and false Ack. Temporary harness only; no changes to `main.grl`.

## 5. Final verification

```sh
set -e
"$GRAIL_COMPILER" fmt --check main.grl
"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
"$GRAIL_COMPILER" build --no-cache main.grl
./target/main >tmp/stdout 2>tmp/stderr
status=$?
printf 'main exit: %s\n' "$status"
cat tmp/stdout
cat tmp/stderr >&2
test "$status" -eq 0 && test ! -s tmp/stderr && printf 'OK roundtrip=3 errors=4\n' | cmp - tmp/stdout
printf 'verified exact stdout and empty stderr\n' 
```

All three required compiler commands exited 0. `fmt --check` was silent,
`check` printed `ok`, build printed `Linking main` and `Finished main in
0.41s (1 compiled)`. `main exit: 0`; `cmp` matched exactly
`OK roundtrip=3 errors=4` plus one newline, stderr empty. No post-test
source edits.

**Summary:** three documentation/discoverability points (the raw book
markers, `--no-cache` missing from help/CLI listings, and the 0/1 wording
for the last two effect fields). No language/stdlib limitation blocking or
complicating the codec, no observed compiler/tool bug, no poor or uncoded
error diagnostic and no self-mistake requiring a correction. No compile,
format or test failures. Removed only the extra test and output captures;
reproducers above recreate them:

```sh
rm -f tmp/edge tmp/edge.grl tmp/stdout tmp/stderr
wc -l main.grl friction.md
tail -n 36 friction.md
```
````````

#### Tester final message

````````markdown
Implemented `main.grl` and completed `friction.md` in the assigned workspace.

### Verification

| Command | Result |
|---|---|
| `fmt --check main.grl` | PASS |
| `check --no-cache --deny-warnings main.grl` | PASS |
| `build --no-cache main.grl` | PASS |

The compiler’s effects report confirmed **`alloc 0`** for both codec functions and the verification path.

### Self-tests

- All three variants round-tripped with exact big-endian wire bytes.
- All four required error cases returned the expected variants and payloads.
- Additional tests passed for all 253 invalid kind bytes, 19 truncated input lengths, 19 undersized output lengths, exact-fit buffers, integer extremes, and false Ack.

**Exact stdout:**
```text
OK roundtrip=3 errors=4
```

Exit code 0; stderr empty.

### Friction summary

Recorded three documentation/discoverability issues in `friction.md`: unexpanded book example markers, missing `--no-cache` help entries, and unclear effects-report bit values. No compiler bugs, diagnostic failures, language blockers, or self-mistakes requiring corrections were encountered.
````````

### clib_cli — C-Library Checksum CLI Tool

#### Verbatim task brief

Given the C library `mini_crc.h` + prebuilt static archive `libmini_crc.a` in the task directory (exposing `mini_crc32`, `mini_fnv1a64`, and `mini_stats` filling `MiniStats`), write a Grail CLI tool in `main.grl` that:
1. Declares the C types (`$c struct MiniStats`) and `extern "C" lib "libmini_crc.a"` bindings (or generates bindings with `grail bindgen`).
2. Takes one file path as its first command-line argument (`args`), reads its bytes from disk, calls `mini_stats` and `mini_fnv1a64`, and prints one line:
   `bytes=<n> sum=<byte_sum> min=<min_byte> max=<max_byte> crc=<crc32_u32_decimal> fnv=<fnv1a64_u64_decimal>`
3. If no path argument is given or the file cannot be read, prints a clear error to stderr and exits non-zero (without aborting/crashing).

#### `clib_cli/main.grl` — 975 bytes, SHA-256 `aca7d610788374e0a69fc99236437df9123ce5996be9f6d2b48f367ae97f4435`

````````grl
use env;
use fs;

$c struct MiniStats {
    bytes: u64,
    byte_sum: u64,
    crc32: u32,
    min_byte: u8,
    max_byte: u8,
    pad: u16
}

extern "C" lib "clib/libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "clib/libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "clib/libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1) ?? return error("usage: main FILE");
    data := fs::read(&path).context("cannot read file")?;

    // Both calls only borrow the bytes for the call. mini_stats fills the entire C record.
    mut stats: MiniStats;
    status := unsafe { mini_stats(&data, &mut stats) };
    if status != 0 {
        return error(f"mini_stats failed (status {status})");
    }
    fnv := unsafe { mini_fnv1a64(&data) };
    println(
        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    );
}
````````

#### `clib_cli/friction.md` — 11186 bytes, SHA-256 `52e8795c004393e29ba9933afdc3f99edd4d489497609e00c7430c32b51e6c3f`

````````markdown
# File-statistics CLI: newcomer log

Commands below are run via `borg.exec(..., host="archlinux")`; prepend this block to each shell invocation. Paths in the book and docs are relative to `$GRAIL_HOME`. All other file references are workspace-relative. Observations are in encounter order.

```sh
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/clib_cli/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/clib_cli/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/clib_cli/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/clib_cli" || exit 1
```

## 1. Fixture inspection

```sh
ls -la . clib
nl -ba clib/mini_crc.h
nl -ba clib/mini_crc.c
```

No friction. `clib/mini_crc.h:7-20` gives the field order (including `uint16_t pad;`), signatures and success convention, “Returns 0 on success (-1 if out is NULL).” `clib/mini_crc.c:15-21,24-38` uses an unsigned 64-bit FNV offset of `14695981039346656037ULL`, calls `mini_crc32` inside `mini_stats`, and initializes both extrema to zero on empty input. Plan: use the returned CRC, not a second pass for it; test empty input and high unsigned values.

## 2. Book: reading and calling C

```sh
nl -ba "$GRAIL_HOME/book/chapters/host-io.md"
nl -ba "$GRAIL_HOME/book/chapters/ffi.md"
```

- **doc — missing inline examples in the allowed Markdown.** At `book/chapters/ffi.md:78` the entire example is `{{example:ffi-record-pointers}}`, followed at :80 by “The example is the whole contract in twelve lines”. I could not read or adapt those twelve lines here. The other referenced examples at :92,108,117 and `book/chapters/host-io.md:6,27,46,70,102` likewise appear as template markers. This is a gap for a reader of the source chapters, not a finding about a rendered book. Workaround: use the prose (`ffi.md:9-11,45-51,110-112`), inline sample (`host-io.md:52-64`) and the allowed reference rather than following any links.
- **Documented limitations, not bugs** (`book/chapters/host-io.md:10-11,31-36,48-50`): `env::args()` would replace non-UTF-8 Unix bytes with `U+FFFD`, and in the low-level host interface “file-read failures abort in the current native runtime rather than returning a typed error union.” Neither would be suitable here. Use raw arguments and `fs::read(path: &[u8]) -> fs::Error![]u8`, with `fn main() -> !()` for stderr and failure status (:14-17); no deliberate crash probe. `err.show()` is documented to preserve the reason and escape invalid path bytes (:20-25).
- The archive should be `lib "clib/libmini_crc.a"` because “a relative `.o`/`.a`/`.so` resolves beside the declaring source” (`book/chapters/ffi.md:202-207`, quote spans :202-203). The same section says link inputs are requested only for emitted calls. No need to move the fixture.

## 3. Confirm ABI and error handling

```sh
rg -n '(&\[u8\]|&mut [A-Z]|\$c struct|unsafe \{|\.a`|size_t)' "$GRAIL_HOME/docs/ffi.md"
rg -n '(\?\? |\.context\(|\.show\(|return error\()' "$GRAIL_HOME/book/chapters/enums-and-errors.md" "$GRAIL_HOME/book/chapters/standard-library.md"
rg -n '^(#|.*unsafe|.*extern |.*f-string|.*println)' "$GRAIL_HOME/docs/style.md"
nl -ba "$GRAIL_HOME/book/chapters/enums-and-errors.md" | sed -n '179,225p'
nl -ba "$GRAIL_HOME/docs/ffi.md" | sed -n '68,86p;473,518p;596,616p'
nl -ba "$GRAIL_HOME/docs/style.md" | sed -n '166,196p;428,449p'
rg -n '(:= unsafe|\.context\(|arg_bytes\(1\)|fs::read\()' "$GRAIL_HOME/docs/reference.md" "$GRAIL_HOME/book/chapters/cheatsheet.md"
```

`docs/ffi.md:49,71-79` explicitly maps `&[u8]` to “the data pointer first, then the length (`size_t`)” with a `mini_crc32` example. The out slot is specifically described as `mut stats: MiniStats;` at :477, and :128-129 shows `$c struct` syntax. This resolves the practical need for the unavailable example.

`book/chapters/enums-and-errors.md:207-217` says “On failure alone, `context` saves the cause and adds a message.” `docs/reference.md:1548` gives `count := unsafe { f() }`; `docs/style.md:430-431` recommends a short block and safety comment. No diagnostic or implementation issue so far.

## 4. First source and check

```sh
cat > main.grl <<'GRAIL'
use env;
use fs;

$c struct MiniStats {
    bytes: u64,
    byte_sum: u64,
    crc32: u32,
    min_byte: u8,
    max_byte: u8,
    pad: u16
}

extern "C" lib "clib/libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "clib/libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "clib/libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1) ?? return error("usage: main FILE");
    data := fs::read(&path).context("cannot read file")?;

    // Both calls only borrow the bytes for the call. mini_stats fills the entire C record.
    mut stats: MiniStats;
    status := unsafe { mini_stats(&data, &mut stats) };
    if status != 0 {
        return error(f"mini_stats failed (status {status})");
    }
    fnv := unsafe { mini_fnv1a64(&data) };
    println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
}
GRAIL
"$GRAIL_COMPILER" fmt main.grl
nl -ba main.grl
"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
```

Output: `formatted main.grl` (the long `println` was wrapped at `main.grl:28-30`), then `ok` from the check (exit 0). No warning for binding `mini_crc32` without a direct call; `clib/mini_crc.c:28` already computes it. No workaround or correction needed.

## 5. Requested verification and executable location

```sh
set -e
"$GRAIL_COMPILER" fmt --check main.grl
"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
"$GRAIL_COMPILER" build --no-cache main.grl
ls -la .
```

All three required commands exited 0 (`set -e` reached `ls`); no formatting differences; check: `ok`; build: `Linking main`, `Finished main in 1.44s (1 compiled)`. The default build output listed the name rather than a runnable path, so I checked the new workspace `target` directory to locate it:

```sh
ls -laR target
```

The executable is `./target/main` (normal location check, not an error).

## 6. Self-tests on the built executable

Independent expected output from Python `zlib.crc32`, a direct 64-bit FNV-1a reference, and byte aggregates. Use raw argv and exact stdout/stderr comparisons on success. On failure check for positive non-signal status, no stdout, and a clear stderr message. Test files are created and removed in the workspace.

```sh
python3 -I -B -S - <<'PY'
import os, subprocess, tempfile, zlib

def expected(data):
    h = 14695981039346656037
    for b in data:
        h = ((h ^ b) * 1099511628211) & ((1 << 64) - 1)
    return (f'bytes={len(data)} sum={sum(data)} min={min(data, default=0)} '
            f'max={max(data, default=0)} crc={zlib.crc32(data)} fnv={h}\n').encode()

def check(label, args, data=None):
    p = subprocess.run([b'./target/main', *args], capture_output=True, timeout=15)
    print(label, p.returncode, 'out:', repr(p.stdout), 'err:', repr(p.stderr))
    if data is not None:
        assert (p.returncode, p.stdout, p.stderr) == (0, expected(data), b''), label
    else:
        assert 0 < p.returncode < 128 and not p.stdout, label
        assert (b'cannot read file' if args else b'usage: main FILE') in p.stderr, label

with tempfile.TemporaryDirectory(dir=b'tmp') as td:
    def path(name): return os.path.join(td, name)
    for name, data in [
        (b'empty', b''), (b'abc', b'abc'), (b'CRC test', b'123456789'),
        (b'high', b'\xff'), (b'all', bytes(range(256))),
        (b'invalid-\xff', b'\x00\xff\x80\x00\x7f\x0a'),
        ('café'.encode(), bytes(range(256)) * 4096 + b'xyz'),
        (b'wide-sum', b'\xff' * 16843010),
    ]:
        with open(path(name), 'wb') as f: f.write(data)
        check(name, [path(name)], data)
    check('first argument', [path(b'abc'), path(b'missing')], b'abc')
    check('no argument', [])
    check('missing', [path(b'missing')])
    check('missing raw path', [path(b'not-\xfe')])
    check('empty path', [b''])
    check('directory', [td])
    if os.geteuid() != 0:
        os.chmod(path(b'abc'), 0)
        check('permission denied', [path(b'abc')])
PY
```

Result: **15/15 passed**. All nine successful invocations produced exactly one expected line, no stderr and status 0, including an extra trailing argument, all byte values, NULs, a space, Unicode and an invalid UTF-8 byte in paths, and a sum above 2³². Examples of actual stdout:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=16843010 sum=4294967550 min=255 max=255 crc=1067817235 fnv=7771498340305284195
```

All six negative tests exited 1, without a signal or stdout. Exact stderr (one line per test in harness order):

```text
error: usage: main FILE
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t21/clib_cli/tmp/tmpxv0inxg9/missing: not found
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t21/clib_cli/tmp/tmpxv0inxg9/not-\xfe: not found
error: cannot read file: "": not found
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t21/clib_cli/tmp/tmpxv0inxg9: is a directory
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t21/clib_cli/tmp/tmpxv0inxg9/abc: permission denied
```

## 7. High-bit unsigned wording

The `123456789` vector produced a CRC with bit 31 set, which brought up a wording question about narrow integers in the book. Recheck the relevant text:

```sh
nl -ba "$GRAIL_HOME/book/chapters/ffi.md" | sed -n '18,26p'
rg -n 'sign-extended|zero-extended|bit 31' "$GRAIL_HOME/docs/ffi.md"
```

```sh
nl -ba "$GRAIL_HOME/docs/ffi.md" | sed -n '785,798p'
printf '0x%x\n' 3421780262
```

**doc — example missing the specific input value.** `book/chapters/ffi.md:22-24` says “a `u32` with bit 31 set arrives as `0xffffffffffffffff` there and as `0x00000000ffffffff` elsewhere.” This reads as if any value with the high bit set becomes all ones in the low word. In contrast, `docs/ffi.md:791-795` correctly specifies “a `u32` of `0xffffffff`”. Reproducer: the `printf` above gives `0xcbf43926`, also with bit 31 set. The stated sign-extension rule gives `0xffffffffcbf43926`, versus `0x00000000cbf43926` for zero extension. Use the reference’s specific example and preserve the low bits. This is a wording issue about argument passing, **not** a cross-architecture runtime test or evidence of a compiler bug. Our CRC is a `u32` record field (`main.grl:7,29`), and the executable printed the correct unsigned value without casts.

## Final status

Source unchanged since the initial formatter run. All three required checks and 15 self-tests passed. Two documentation observations and two documented API limitations above; no compiler/tool bug, poor diagnostic, self-mistake, unexpected test failure, or unresolved blocker encountered. The six deliberate input errors are expected CLI behavior.
````````

#### Tester final message

````````markdown
Implemented `main.grl` and completed `friction.md` in the assigned workspace. The executable is `./target/main`.

### Verification

| Command | Result |
|---|---|
| `"$GRAIL_COMPILER" fmt --check main.grl` | Passed |
| `"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl` | Passed |
| `"$GRAIL_COMPILER" build --no-cache main.grl` | Passed |

### Self-tests: 15/15 passed

- **9 successful cases:** Exact output matched independent CRC-32, FNV-1a, and byte-statistics calculations. Coverage included empty files, binary data, non-UTF-8 filenames, and a byte sum exceeding 32 bits.
- **6 error cases:** Missing argument, nonexistent file, invalid-byte missing path, empty path, directory, and permission denial. Each exited with status 1, clear stderr, no stdout, and no crash.

Example output for `123456789`:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

### Friction summary

Recorded in `friction.md` with commands, references, quotations, and outcomes:

- **Documentation:** Unexpanded example placeholders in the permitted Markdown chapters and imprecise wording about high-bit `u32` ABI extension.
- **Documented limitations:** Lossy `env::args()` conversion and aborting low-level file reads. Avoided both using `env::arg_bytes(1)` and recoverable `fs::read`.
- **Compiler/tool bugs, poor diagnostics, and self-mistakes:** None encountered.

No unresolved blockers.
````````

## Independent reproductions — exact commands and outputs

Run these scripts only on `archlinux` in the preserved tree. Each script is under `_audit/` with the same base name as its `.log`. The environment, input files, probes and their line numbers are explicit. `calls.sh` parses the preserved public command arguments without executing the tester calls. Coordinator source probes and local loopback self-tests are separate from the official scores. Negative diagnostics and low-level read failures in these records are intentional controls.

### `_audit/http.sh`

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
export GIT_OPTIONAL_LOCKS=0
umask 077
cd "$GRAIL_HOME"; nl -ba docs/reference.md | sed -n '1365,1374p;1381,1394p'
nl -ba book/chapters/concurrency.md | sed -n '488,492p'
nl -ba book/chapters/standard-library.md | sed -n '100,108p'
nl -ba lib/socket.grl | sed -n '446,447p;491,505p'
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit"; mkdir -p http-probe; cd http-probe
# Type-check only; do not run the intentional panic/index examples.
cp ../../http_server/main.grl normal.grl
sed '9s/write_all(headers.bytes())/write_all(headers.bytes(), 1000)/' normal.grl > timed.grl
sed '42a\    if listener.port() == 1 { panic("probe"); }' normal.grl > explicit.grl
sed '42a\    probe := b"a"; println(f"{probe[listener.port()]}");' normal.grl > indexed.grl
trial() { local rc=0; echo "check --no-cache $*"; "$GRAIL_COMPILER" check --no-cache "$@" || rc=$?; echo "exit=$rc"; }
for p in normal explicit indexed; do
  trial "$p.grl"; trial --trap-policy=abort "$p.grl"; trial --trap-policy=contain "$p.grl"
done
trial --trap-policy=contain --deny-warnings indexed.grl
trial timed.grl
````````

#### Captured output

````````text
  1365	- **Trap containment policy (`--trap-policy=contain|abort`, `[package] trap_policy`):**
  1366	  Traps never unwind; a failed check or `panic` skips `Drop`, `defer` and `errdefer` on the
  1367	  discarded stack. Two explicit policies govern worker traps:
  1368	  - `--trap-policy=abort` (default, or `[package] trap_policy = "abort"` in `grail.toml`): traps in
  1369	    tasks, pool jobs, and threads abort the process immediately instead of discarding a stack
  1370	    into a continuing process, preserving strict `$linear` conservation by default. Calling
  1371	    `try_join()` is rejected at compile time under this policy (use `join()`), and workers owning
  1372	    linear resources do not trigger `E6203`/`W0003`.
  1373	  - `--trap-policy=contain` (opt-in, or `[package] trap_policy = "contain"` in `grail.toml`): worker
  1374	    traps are contained and delivered as `TaskFailure` to `try_join()` (or re-raised at `join()` /
  1381	    back effects or catch process aborts such as out-of-memory termination.
  1382	- **Linear owners in workers:** in a known task, pool job or thread entry, an explicit
  1383	  `panic`, `todo` or `unreachable` with a linear owner on the worker stack is an error
  1384	  (E6203). Extracting the panic into a helper, even in another module, does not change
  1385	  the rule. A nested worker runs on a different stack. This includes deferred closes,
  1386	  temporaries and remaining fields. It does not
  1387	  prohibit a worker from owning resources: consume them before failing, or return a typed
  1388	  error so cleanup runs ([close first](../tests/linear/close_before_trap.grl)). An owner
  1389	  borrowed from a surviving frame does not belong to the worker.
  1390	- An unproved check (for example a dynamic index) while such an owner is live emits W0003. Use
  1391	  `--deny-warnings` to enforce it. The compiler follows known calls (including immutable
  1392	  bindings and captures of named functions) and published module facts. It does not
  1393	  reason about every path condition, mutable callback, or erased call. It reports a witness,
  1394	  not an exhaustive list or a proof of leak freedom. Code that needs reliable cleanup
   488	An explicit `panic`, `todo` or `unreachable` while a worker owns a linear value is an
   489	error (E6203), including through a known helper. Scheduling a `defer` does not help:
   490	the stack it would run on is gone. An unproved runtime check, such as an index that
   491	might be out of bounds, gives W0003 instead **when the build contains traps** (`--trap-policy=contain`, or a build whose traps a parent recovery relies on); under the default `--trap-policy=abort` the warning is not issued because a trap ends the whole process and no surviving worker can observe the abandoned value. `--deny-warnings` rejects it where it applies; prefer `s.get(i)` to handle a missing element anyway. The compiler cannot trace every erased or
   492	mutable callback, so the parent-owner rule matters even without a diagnostic.
   100	The TCP stream signatures are `socket::connect(addr: &ip::Ip, port: u64, timeout_ms: u64) -> io::Error!Stream`,
   101	`listener.accept(timeout_ms: u64) -> io::Error!Stream`, `listener.shutdown() -> io::Error!()`, `stream.read(buffer: &mut [u8], timeout_ms: u64) -> io::Error!u64` (accepts any `&mut [u8]` slice such as `&mut req[used..]` or a `&mut []u8` vector via auto-borrow, matching untimed `io::Read::read`),
   102	`stream.read_all(timeout_ms: u64) -> io::Error![]u8`, `stream.write_all(data: &[u8]) -> io::Error!bool`
   103	(no per-call `timeout_ms` parameter — bound slow writes with an enclosing `task_scope` deadline;
   104	returns `Ok(true)` when all bytes were written, `Ok(false)` when the peer closed or reset partway
   105	through, or `Err(io::Error::Cancelled | TimedOut)` if the enclosing scope stopped), `peer()`/`local() -> ip::Ip?`, and linear `close(self) -> io::Error!()`.
   106	On Linux, the Grail runtime ignores `SIGPIPE` at process startup, so writing to a disconnected
   107	peer returns `Ok(false)` (or an `io::Error` via `io::Write::write`) instead of terminating the
   108	process with a signal.
   446	    pub fn read(&mut self, buffer: &mut [u8], timeout_ms: u64) -> io::Error!u64 {
   447	        deadline := deadline_after(timeout_ms);
   491	            out.append(chunk[0..count]);
   492	        }
   493	    }
   494	
   495	    // Writes every byte; false means the connection failed partway and only a prefix was written.
   496	    pub fn write_all(&self, data: &[u8]) -> io::Error!bool {
   497	        length := data.len();
   498	        written := host::write_fd(self.fd, data);
   499	        if written != length {
   500	            if Some(stop) := scope_stop() {
   501	                return stop;
   502	            }
   503	            return false;
   504	        }
   505	        true
check --no-cache normal.grl
ok
exit=0
check --no-cache --trap-policy=abort normal.grl
ok
exit=0
check --no-cache --trap-policy=contain normal.grl
warning[W0003]: linear value may be abandoned by a contained trap
  --> normal.grl:51:37
   |
51 |         start := if used > 3 { used - 3 } else { 0 };
   |                                     ^
   |
   = help: a contained trap skips even deferred cleanup: closure -> handle. Consume it first, return a typed error, or borrow from a surviving parent
ok
exit=0
check --no-cache explicit.grl
ok
exit=0
check --no-cache --trap-policy=abort explicit.grl
ok
exit=0
check --no-cache --trap-policy=contain explicit.grl
error[E6203]: explicit panic abandons a linear value in a worker
  --> explicit.grl:43:31
   |
43 |     if listener.port() == 1 { panic("probe"); }
   |                               ^^^^^
...
89 |             scope.spawn([move stream, &listener] || {
   |                         - worker starts here
   |
   = help: a contained trap skips even deferred cleanup: closure -> handle. Consume it first, return a typed error, or borrow from a surviving parent
exit=1
check --no-cache indexed.grl
ok
exit=0
check --no-cache --trap-policy=abort indexed.grl
ok
exit=0
check --no-cache --trap-policy=contain indexed.grl
warning[W0003]: linear value may be abandoned by a contained trap
  --> indexed.grl:52:37
   |
52 |         start := if used > 3 { used - 3 } else { 0 };
   |                                     ^
   |
   = help: a contained trap skips even deferred cleanup: closure -> handle. Consume it first, return a typed error, or borrow from a surviving parent
ok
exit=0
check --no-cache --trap-policy=contain --deny-warnings indexed.grl
warning[W0003]: linear value may be abandoned by a contained trap
  --> indexed.grl:52:37
   |
52 |         start := if used > 3 { used - 3 } else { 0 };
   |                                     ^
   |
   = help: a contained trap skips even deferred cleanup: closure -> handle. Consume it first, return a typed error, or borrow from a surviving parent
error: aborting due to 1 warning (--deny-warnings)
exit=1
check --no-cache timed.grl
error[E0018]: wrong number of arguments: `write_all` takes 1, this call passes 2
 --> timed.grl:9:46
  |
9 |     if stream.write_all(headers.bytes(), 1000)? {
  |                                              ^
exit=1
````````

### `_audit/tree.sh`

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
export GIT_OPTIONAL_LOCKS=0
umask 077
cd "$GRAIL_HOME"
rg -n '^\{\{example:' book/chapters/{generics,methods,collections,records-and-vectors,ownership}.md
rg -n -- 'split_off' book/chapters/{records-and-vectors,collections}.md || echo 'split_off not found in either chapter'
nl -ba book/chapters/records-and-vectors.md | sed -n '20,22p;35,50p'
nl -ba book/chapters/collections.md | sed -n '88,96p'
nl -ba docs/reference.md | sed -n '183,185p'
nl -ba book/chapters/ownership.md | sed -n '97,105p'
nl -ba book/chapters/generics.md | sed -n '181,185p'
nl -ba book/chapters/methods.md | sed -n '14,16p'
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit"; mkdir -p tree-probe; cd tree-probe
cat > mixed.grl <<'GRL'
use order;
$derive(Ord)
struct Tag { category: string, id: u64 }
fn cmp<K: order::Ord>(xs: &[K], key: &K) -> bool {
    xs[0] < key && xs[1] == key && !(key < xs[0])
}
fn main() {
    mut tags := []Tag[Tag { category: "red", id: 1 }, Tag { category: "red", id: 2 }];
    q := Tag { category: "red", id: 2 };
    assert(cmp(&tags, &q));
    high := tags.split_off(1);
    assert(tags.len() == 1 && high.len() == 1);
    assert(tags[0].id == 1 && high[0].id == 2);
    println("mixed operands + split_off OK");
}
GRL
cat > direct.grl <<'GRL'
$derive(Ord)
struct Tag { category: string, id: u64 }
fn lt(a: &Tag, b: &Tag) -> bool { a < b }
fn eq(a: &Tag, b: &Tag) -> bool { a == b }
fn main() {
    a := Tag { category: "red", id: 1 };
    b := Tag { category: "red", id: 2 };
    c := Tag { category: "red", id: 2 };
    assert(lt(&a, &b) && !lt(&b, &a));
    assert(!eq(&a, &b) && eq(&b, &c));
    println("direct references OK");
}
GRL
for example in mixed direct; do
  echo "$example.grl"; rc=0
  "$GRAIL_COMPILER" check --no-cache --deny-warnings "$example.grl" || rc=$?
  if ((rc == 0)); then "$GRAIL_COMPILER" build --no-cache "$example.grl" -o "$example" && "./$example" || rc=$?; fi
  echo "exit=$rc"
done
cd ../../generic_btree
sed '/^fn main()/,$d' main.grl | cmp - <(head -132 tmp/stress.grl)
"$GRAIL_COMPILER" check --no-cache --deny-warnings tmp/stress.grl
"$GRAIL_COMPILER" build --no-cache tmp/stress.grl -o ../_audit/tree-probe/stress
../_audit/tree-probe/stress
````````

#### Captured output

````````text
book/chapters/ownership.md:7:{{example:moves}}
book/chapters/ownership.md:12:{{example:moved-value}}
book/chapters/ownership.md:26:{{example:borrows}}
book/chapters/ownership.md:30:{{example:borrow-conflict}}
book/chapters/ownership.md:75:{{example:borrow-temporary}}
book/chapters/ownership.md:90:{{example:references}}
book/chapters/ownership.md:146:{{example:lifetimes}}
book/chapters/ownership.md:151:{{example:escaping-local}}
book/chapters/ownership.md:188:{{example:writeback}}
book/chapters/records-and-vectors.md:12:{{example:records}}
book/chapters/records-and-vectors.md:58:{{example:vectors}}
book/chapters/records-and-vectors.md:136:{{example:newtypes}}
book/chapters/records-and-vectors.md:161:{{example:arrays}}
book/chapters/records-and-vectors.md:238:{{example:records-patterns}}
book/chapters/records-and-vectors.md:279:{{example:record-patterns}}
book/chapters/collections.md:10:{{example:collections}}
book/chapters/collections.md:49:{{example:map-iteration}}
book/chapters/collections.md:185:{{example:bitsets-and-bump}}
book/chapters/methods.md:9:{{example:methods}}
book/chapters/methods.md:178:{{example:showing}}
book/chapters/generics.md:21:{{example:generic-types}}
book/chapters/generics.md:26:{{example:generic-functions}}
book/chapters/generics.md:38:{{example:affine-generic}}
book/chapters/generics.md:193:{{example:operator-overloading}}
split_off not found in either chapter
    20	dropped. An enum can store a record inline, including in `T?`. Recursive structs and enums need heap
    21	indirection: a vector field such as `children: []Node<K, V>` already provides that heap
    22	indirection directly (no `Box` is needed for child vectors), while a single direct recursive child
    35	The vector (and slice) methods and their results:
    36	
    37	| Call | Result | Meaning |
    38	|---|---|---|
    39	| `v.len() -> u64`, `v.is_empty() -> bool` | counts | number of elements |
    40	| `v.push(x)` | nothing | append one element (may reallocate) |
    41	| `v.pop() -> T?` | `Some(x)` or `None` | remove the last element |
    42	| `v.insert(i, x)` | nothing | insert before index `i` (`i <= len`, else traps) |
    43	| `v.remove(i) -> T` | the removed element | remove at index `i` (`i < len`, else traps) |
    44	| `v.get(i) -> (&T)?`, `v.first()`, `v.last()` | option of a reference | `None` when out of range |
    45	| `v.get_mut(i) -> (&mut T)?` | option of an exclusive reference | for in-place writes |
    46	| `v.swap(i, j)`, `v.reverse()` | nothing | in place |
    47	| `v.clear()`, `v.truncate(n)` | nothing | shorten; `clear` drops all |
    48	| `v.contains(x) -> bool`, `v.sort()`, `v.binary_search(x) -> (u64)?` | | search / order (needs `Ord`) |
    49	| `v.append(other)` | nothing | append all of another slice or vector (`v.append(&buf[..n])`) |
    50	
    88	(see Iteration). The bulk operations in `vecs` include `sort`,
    89	`sort_by`, `sort_by_key`, `is_sorted`, `min`, `max`, `min_by_key`, `max_by_key`, `binary_search`,
    90	`insert_sorted`, `dedup` and, on a `[]u64`, `sum` - plus the built-in `push`, `pop`, `len`, `insert`,
    91	`remove`, `swap`, `reverse`, `truncate`, `clear`, `contains` and `is_empty`. `dedup` consumes the
    92	vector and returns a new one, so bind it back (`v = v.dedup()`) and do not use `v` afterwards;
    93	`sort`, `sort_by`, `sort_by_key` and `insert_sorted` borrow it mutably, and the rest borrow it. Nothing aborts where
    94	`None` can answer: `get`, `first`, `last`, `min`, `max`, `min_by_key`, `max_by_key` and
    95	`binary_search` all answer `None` on an empty vector or a miss, as do the iterator consumers
    96	`find`, `position` and `reduce`.
   183	  `v.remove(at: u64) -> T` (removes and returns the owned element, shifting left; traps if `at >= len`),
   184	  `v.split_off(at: u64) -> []T` (moves `v[at..]` into a new owned vector and truncates `v` to `at`;
   185	  traps if `at > len`), `v.truncate(len: u64)`, `v.clear()`, `v.swap(a: u64, b: u64)`,
    97	A comparison reads through a reference to a plain value by itself: with `n: &u64`, `n > 4`,
    98	`4 < n` and `n == m` compare the numbers when `m` is a `u64`, a `&u64` or an inferred `&&u64`
    99	(`rr := &r`), so a predicate such as `filter(|n| n > 4)` needs no `*`. An explicitly annotated
   100	`rr: &&u64 = &r` is not accepted in the comparison (the compiler reports `expected &&u64, found &u64`),
   101	so leave the reference's type inferred. Arithmetic does the same, as in Rust: `n + 1`,
   102	`map(|x| x * 2)` and `i + x` in `for (i, x) in xs.iter().enumerate()` read the number, and the result
   103	is a plain value. This holds for integers, floats, bools and chars. Assignment through a reference
   104	still names it: `n.* += 1`. Text compares through a reference as well; records and vectors compare as
   105	values only.
   181	operands (`&self` and `rhs: &Rhs`), matching `ops::Eq` (`==`, `!=`) and `order::Ord` (`<`, `<=`,
   182	`>`, `>=`), so generic code can compare or compute on `&T`, `&mut T`, slice elements `xs[i]`,
   183	fields, and `a.*` without requiring `T: Copy`. `order::Ord` requires `ops::Eq` (`interface Ord: ops::Eq`), so a `K: order::Ord` bound gives
   184	you `==` and `!=` as well as `<`, `<=`, `>`, and `>=` (and `$derive(Ord)` derives `Eq`
   185	automatically). For `f32` and `f64`,
    14	stays explicit in the signature. An elided result reference follows the receiver's lifetime. `format`
    15	builds a `string` with `{}` placeholders, `for day in 1..4` counts 1, 2, 3, and `else if` chains
    16	conditions.
mixed.grl
ok
     Linking mixed
    Finished mixed in 0.81s (1 compiled)
mixed operands + split_off OK
exit=0
direct.grl
ok
     Linking direct
    Finished direct in 0.39s (1 compiled)
direct references OK
exit=0
ok
     Linking stress
    Finished stress in 0.64s (1 compiled)
sweep 1: 4096 keys, depth 6 OK
sweep 4095: 4096 keys, depth 5 OK
sweep 1571: 4096 keys, depth 5 OK
record keys OK
float keys OK
````````

### `_audit/codec.sh`

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
export GIT_OPTIONAL_LOCKS=0
umask 077
for opt in fmt build check; do
  "$GRAIL_COMPILER" "$opt" --help > "$opt.help" 2>&1
done
sha256sum *.help
nl -ba build.help | sed -n '1,6p'; rg -n -- '--no-cache' *.help || echo 'No --no-cache match in help'
cd "$GRAIL_HOME"
nl -ba docs/reference.md | sed -n '1112,1119p;1131p;1755,1756p'
rg -n -- '--no-cache|nondeterministic|hazard bits' book/chapters/bindings.md book/chapters/bytes-and-text.md book/chapters/cheatsheet.md book/chapters/cleanup-and-boundaries.md book/chapters/closures.md book/chapters/collections.md book/chapters/compile-time.md book/chapters/concurrency.md book/chapters/control-flow.md book/chapters/enums-and-errors.md book/chapters/ffi.md book/chapters/functions.md book/chapters/generics.md book/chapters/host-io.md book/chapters/hot-reload.md book/chapters/introduction.md book/chapters/iteration.md book/chapters/methods.md book/chapters/modules.md book/chapters/numbers.md book/chapters/ownership.md book/chapters/packages.md book/chapters/performance.md book/chapters/records-and-vectors.md book/chapters/refinements.md book/chapters/standard-library.md book/chapters/views.md docs/agents.md docs/authority.md docs/contracts-guide.md docs/diagnostics.md docs/ffi.md docs/packages.md docs/reference.md docs/style.md docs/testing.md
nl -ba compiler/native.grl | sed -n '58332,58336p;59947,59967p;114681,114685p'
cd "/home/shulgin/grail/.work/p9-astra-t21/zero_alloc_codec"
"$GRAIL_COMPILER" check --no-cache --report effects main.grl > ../_audit/effects.txt
rg '^.*main::(encode:|decode:|verify:|main:|roundtrip:|expect_error:)' ../_audit/effects.txt
````````

#### Captured output

````````text
060198b62986d2c44176d15769a076e2c12cf6883934f2c9c5648c84fa4952d9  build.help
060198b62986d2c44176d15769a076e2c12cf6883934f2c9c5648c84fa4952d9  check.help
060198b62986d2c44176d15769a076e2c12cf6883934f2c9c5648c84fa4952d9  fmt.help
     1	grail - the Grail compiler and project tool
     2	
     3	usage:
     4	  grail build [FILE.grl] [--json] [-o OUT] [--target x86_64|aarch64|riscv64|windows-x86_64|windows-aarch64|macos-x86_64|macos-aarch64|android-aarch64|android-x86_64|ios-aarch64|ios-simulator-aarch64] [--release [--lto=thin|off] [--cpu=x86-64|x86-64-v2|x86-64-v3|x86-64-v4|native]] [--debug|--no-debug-info] [--split] [--cache] [--overflow=wrap|checked] [--interface DIR [--verify]]
     5	  grail check [FILE.grl] [--json] [--deny-warnings]   type-check without building
     6	  grail check --report effects[:EFFECT:FUNCTION] trace inferred effects or worst-first offending paths
No --no-cache match in help
  1112	function's computed effect changes the interface surface and invalidates dependents. `grail check
  1113	--report effects[:FUNCTION]` prints these published summaries (and `--json` emits them as records);
  1114	`grail iface dump` shows each declaration's `effects` (declared claims) and `computed` (facts)
  1115	rows. Each `--report effects` summary line reports per-function hazard bits (`0` = absent, `1` = may
  1116	happen — a static reachability fact on a successful exit-0 check, not a failed build or test):
  1117	`alloc`, `panic` (may reach a trap/abort/assert/panic path), `entry` (checked refined-parameter
  1118	entry), `block`, `suspend`, `host`, `execution`, and `nondeterministic`, followed by optional witness
  1119	chains (`alloc-via`, `panic-via`, `block-via`) and any declared `promises`.
  1131	| `deterministic` hazards | Non-replayable inputs: `static` state, `atomic`/synchronization, `unsafe` operations, non-canonical float bit inspection (`float_bits`), and unclaimed foreign or indirect calls. |
  1755	| `grail build [FILE] [flags]` | Compile executable or library (`-o OUT`, `--target T`, `--release [--lto=thin\|off]`, `--fast`, `--debug`, `--no-debug-info`, `--shared`, `--staticlib`, `--watch`, `--json`, `--diagnostics-json FILE`, `--report checks`, `--strict-refinements`, `--deny-ambient-host`, `--deny-warnings`). |
  1756	| `grail check [FILE] [flags]` | Type- and borrow-check without emitting code (`--watch`, `--json`, `--diagnostics-json FILE`, `--interface DIR [--verify]`, `--report inputs[:FN]`, `--report effects[:FN] [--json]`, `--trace-reads`, `--strict-refinements`, `--deny-ambient-host`, `--deny-warnings`). |
docs/reference.md:1115:rows. Each `--report effects` summary line reports per-function hazard bits (`0` = absent, `1` = may
docs/reference.md:1118:entry), `block`, `suspend`, `host`, `execution`, and `nondeterministic`, followed by optional witness
docs/diagnostics.md:133:never emit warnings or fail a user's `--deny-warnings` in either modular or `--no-cache` mode).
docs/diagnostics.md:137:`grail check --no-cache` in CI when relying on `--deny-warnings`.
 58332	    push_bytes(&mut line, " execution ");
 58333	    decimal(&mut line, s.execution);
 58334	    push_bytes(&mut line, " nondeterministic ");
 58335	    decimal(&mut line, s.det);
 58336	    if s.alloc_via.len() != 0 {
 59947	    }
 59948	    return;
 59949	}
 59950	// Same-stack hazards share a reverse call graph. Only a task or pool job can
 59951	// migrate; a trap can also abandon the stack of a dedicated thread. The bits
 59952	// occupy unused positions of the suspension byte in the interface facts.
 59953	const EXEC_AFFINE: u64 = 2;
 59954	const EXEC_TRAP: u64 = 16;
 59955	const EXEC_ABANDON: u64 = 32;
 59956	// Keep the two facts separate. A worker may panic *after* closing its last
 59957	// owner and also have an unrelated, unproved check while that owner is live.
 59958	// Only a path with both facts at one call edge is an explicit abandonment.
 59959	const EXEC_PANIC_EXIT: u64 = 64;
 59960	const EXEC_EXPLICIT: u64 = 128;
 59961	fn fx_same_stack(kind: u64) -> bool {
 59962	    return (kind & (FX_TASK_ENTRY + FX_THREAD_ENTRY + FX_EDGE_DROPS + FX_PRED_CALLEE)) == 0;
 59963	}
 59964	fn fx_reach(c: &mut C, work: &mut []u64, e: u64, bits: u64) {
 59965	    from := c.fx_edge_from[e];
 59966	    kind := c.fx_edge_kind[e];
 59967	    mut reached := bits;
114681	        push_bytes(&mut p.rtext, " execution ");
114682	        decimal(&mut p.rtext, summary.execution);
114683	        push_bytes(&mut p.rtext, " nondeterministic ");
114684	        decimal(&mut p.rtext, summary.det);
114685	        if summary.alloc_via.len() != 0 {
  main::encode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::expect_error: template promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via roundtrip promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via rt_print_seq block-via rt_print_seq promises no_alloc
````````

### `_audit/cli.sh`

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
export GIT_OPTIONAL_LOCKS=0
umask 077
mkdir -p cli-repro; cd cli-repro
cat > arg.grl <<'GRL'
use env;
fn main() {
    args := env::args();
    raw := env::arg_bytes(1).expect("first");
    println(args[1]);
    println(f"text bytes={args[1].bytes().len()} raw bytes={raw.len()} raw[0]={raw[0]}");
}
GRL
cat > missing.grl <<'GRL'
use host;
fn main() {
    data := host::read_file("absent.t21");
    println(f"{data.len()}");
}
GRL
for case in arg missing; do
  "$GRAIL_COMPILER" build --no-cache "$case.grl" -o "$case"
done
test ! -e absent.t21
python3 -IBS - <<'PY'
import subprocess,os
for argv in ([b'./arg',b'\xff'],[b'./missing']):
 p=subprocess.run(argv,capture_output=True,timeout=10);print(argv,'rc=',p.returncode,'stdout=',repr(p.stdout),'stderr=',repr(p.stderr))
for n in [3421780262,0x80000000,0xffffffff]:
 print(f'{n=:08x}, bit31={n>>31}, sign=0x{(n | 0xffffffff00000000):016x}, zero=0x{n:016x}')
PY
printf '0x%x\n' 3421780262
cd "$GRAIL_HOME"
nl -ba book/chapters/host-io.md | sed -n '10,11p;31,36p;48,50p'
nl -ba book/chapters/ffi.md | sed -n '18,26p;78,81p'
nl -ba docs/ffi.md | sed -n '789,795p'
rg -n '^\{\{example:' book/chapters/{ffi,host-io,enums-and-errors,bytes-and-text,views}.md
````````

#### Captured output

````````text
     Linking arg
    Finished arg in 1.35s (1 compiled)
     Linking missing
    Finished missing in 0.34s (1 compiled)
[b'./arg', b'\xff'] rc= 0 stdout= b'\xef\xbf\xbd\ntext bytes=3 raw bytes=1 raw[0]=255\n' stderr= b''
[b'./missing'] rc= -6 stdout= b'' stderr= b'error: runtime abort\n --> missing.grl:3:5\n'
n=cbf43926, bit31=1, sign=0xffffffffcbf43926, zero=0x00000000cbf43926
n=80000000, bit31=1, sign=0xffffffff80000000, zero=0x0000000080000000
n=ffffffff, bit31=1, sign=0xffffffffffffffff, zero=0x00000000ffffffff
0xcbf43926
    10	- `env::args() -> []string` returns UTF-8 command-line arguments (`args[0]` is the executable path and CLI arguments start at `args[1]`); on Unix, non-UTF-8 OS bytes are decoded lossily to `U+FFFD` and `.bytes()` cannot recover the original bytes.
    11	- `env::args_bytes() -> [][]u8` and `env::arg_bytes(index: u64) -> ([]u8)?` return the raw byte-exact OS arguments without UTF-8 decoding — use these (or `authority::Root::args()` / `host::argc() -> u64` + `host::arg(index: u64) -> []u8` for in-range `index < host::argc()`) whenever CLI paths may contain arbitrary non-UTF-8 Unix bytes.
    31	root. `&"note.txt"` is a readonly view of the literal. The low-level host interface is not a rich
    32	error-handling library; for example, file-read failures abort in the current native runtime rather
    33	than returning a typed error union.
    34	
    35	For typed, recoverable file I/O, use `lib/fs` (`fs::read(path: &[u8]) -> fs::Error![]u8` for raw
    36	bytes, `fs::read_text(path: &[u8]) -> fs::Error!string` for UTF-8 text, or streaming `fs::open`,
    48	A small recoverable read, including a raw byte-exact path from the command line (for UTF-8-only
    49	arguments `env::args()` works too, but `env::args()` replaces non-UTF-8 Unix bytes with `U+FFFD`;
    50	use `env::arg_bytes(1)` or `env::args_bytes()` when preserving arbitrary OS path bytes):
    18	A narrow integer fills a whole integer register, and the ABI decides what the rest of it holds. In
    19	Grail a `u8`..`u32`/`i8`..`i32` is a canonical word - zero-extended when unsigned, sign-extended when
    20	signed - which is exactly what x86-64 System V, Win64 and AArch64 ask of a caller (the value
    21	extended to 32 bits, the upper half the caller's to leave unspecified). RISC-V 64 LP64D is the one
    22	target that wants more: the value zero- or sign-extended to 32 bits and then *sign*-extended to 64,
    23	so a `u32` with bit 31 set arrives as `0xffffffffffffffff` there and as `0x00000000ffffffff`
    24	elsewhere. The call does that conversion; your code sees the same `u32` on every target. A narrow
    25	*result* is re-extended from the declared type, because C may leave the bits above the value in the
    26	result register untouched. `docs/ffi.md` has the rule for each target.
    78	{{example:ffi-record-pointers}}
    79	
    80	The example is the whole contract in twelve lines: `app.cptr()` is the pointer `book_create` follows
    81	to read `api_version`, and `book_fill` writes `api_version` through `&mut filled` while `flags` stays
   789	Grail holds a sized integer as a canonical word - unsigned zero-extended, signed sign-extended - so
   790	passing it as it stands satisfies the first three rows, and RISC-V 64 is the one target where the
   791	canonical word is not yet what the ABI wants: a `u32` is sign-extended at the boundary (`cext s32`).
   792	Concretely, a `u32` of `0xffffffff` arrives as `0x00000000ffffffff` on x86-64 and AArch64 and as
   793	`0xffffffffffffffff` on RISC-V 64; a `u32` with bit 31 clear, and every `u8`/`u16`/`i8`/`i16`/`i32`,
   794	arrive identical on all three. A C callee of that width reads only the low 32 bits, so both are
   795	correct for it. A callee that inspects the whole register sees exactly the word above - and an
book/chapters/bytes-and-text.md:9:{{example:bytes}}
book/chapters/bytes-and-text.md:36:{{example:text}}
book/chapters/bytes-and-text.md:65:{{example:text-format}}
book/chapters/bytes-and-text.md:79:{{example:text-methods}}
book/chapters/bytes-and-text.md:169:{{example:utf8}}
book/chapters/views.md:15:{{example:views}}
book/chapters/views.md:64:{{example:slices}}
book/chapters/views.md:81:{{example:mutable-views}}
book/chapters/enums-and-errors.md:7:{{example:enums}}
book/chapters/enums-and-errors.md:54:{{example:enum-shorthand}}
book/chapters/enums-and-errors.md:151:{{example:errors}}
book/chapters/enums-and-errors.md:242:{{example:errs}}
book/chapters/enums-and-errors.md:289:{{example:match-values}}
book/chapters/enums-and-errors.md:337:{{example:match-update}}
book/chapters/ffi.md:78:{{example:ffi-record-pointers}}
book/chapters/ffi.md:92:{{example:ffi-pointer-lifetime}}
book/chapters/ffi.md:108:{{example:ffi-handle-array}}
book/chapters/ffi.md:117:{{example:ffi-uninitialised-record}}
book/chapters/host-io.md:6:{{example:arguments}}
book/chapters/host-io.md:27:{{example:files}}
book/chapters/host-io.md:46:{{example:file-chunks}}
book/chapters/host-io.md:70:{{example:commands}}
book/chapters/host-io.md:102:{{example:authority}}
````````

### `_audit/read-error.sh`

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
export GIT_OPTIONAL_LOCKS=0
umask 077
cd cli-repro
test ! -e absent.t21
cat > filearg.grl <<'GRL'
use host;
fn main(path: &[u8]) {
    data := host::read_file(path);
    println(f"{data.len()}");
}
GRL
"$GRAIL_COMPILER" build --no-cache filearg.grl -o filearg
printf abc > readable.t21
python3 -IBS - <<'PY'
import subprocess
for program in ['./filearg','../../clib_cli/target/main']:
    for path in ['readable.t21','absent.t21','.']:
        p=subprocess.run([program,path],capture_output=True,timeout=8)
        print(program,path,'rc:',p.returncode,'out:',repr(p.stdout),'err:',repr(p.stderr))
PY
nl -ba "$GRAIL_HOME/compiler/native.grl" | sed -n '57218,57223p'
nl -ba "$GRAIL_HOME/docs/diagnostics.md" | sed -n '131,137p'
nl -ba "$GRAIL_HOME/docs/packages.md" | sed -n '15,17p'
````````

#### Captured output

````````text
     Linking filearg
    Finished filearg in 0.30s (1 compiled)
./filearg readable.t21 rc: 0 out: b'3\n' err: b''
./filearg absent.t21 rc: -6 out: b'' err: b'error: runtime abort\n --> filearg.grl:3:5\n = called from lib/core.grl:13:21\n'
./filearg . rc: -6 out: b'' err: b'error: runtime abort\n --> filearg.grl:3:5\n = called from lib/core.grl:13:21\n'
../../clib_cli/target/main readable.t21 rc: 0 out: b'bytes=3 sum=294 min=97 max=99 crc=891568578 fnv=16654208175385433931\n' err: b''
../../clib_cli/target/main absent.t21 rc: 1 out: b'' err: b'error: cannot read file: absent.t21: not found\n'
../../clib_cli/target/main . rc: 1 out: b'' err: b'error: cannot read file: .: is a directory\n'
 57218	// Direct, non-call operations which introduce state outside the explicit inputs.
 57219	const DET_UNSAFE: u64 = 1;
 57220	const DET_STATIC: u64 = 2;
 57221	const DET_ATOMIC: u64 = 3;
 57222	const DET_CALL: u64 = 4;
 57223	const DET_FLOAT_BITS: u64 = 5;
   131	Pass `--deny-warnings` to `grail build` / `grail check` (or set `GRAIL_DENY_WARNINGS=1`) to turn
   132	warnings in your package's modules into a non-zero exit in CI (bundled standard-library dependencies
   133	never emit warnings or fail a user's `--deny-warnings` in either modular or `--no-cache` mode).
   134	Cached checks can skip warnings on already-cached user modules: a module whose check is reused from
   135	the build cache replays no warnings, so a second `GRAIL_DENY_WARNINGS=1 grail check` of unchanged
   136	source with the same cache can exit 0 with no warning. Use a clean cache directory or
   137	`grail check --no-cache` in CI when relying on `--deny-warnings`.
    15	A project is a directory holding `grail.toml`. Project commands (`grail build`, `check`, `run`,
    16	`test`, `add`, `remove`, `update`, `fetch`, `tree`) look for `grail.toml` in the working directory
    17	and walk up parent directories until they find one, writing build output under `<project>/target/`.
````````

### `_audit/retest.sh`

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
export GIT_OPTIONAL_LOCKS=0
umask 077
set -o pipefail
AUD=$PWD; ROOT=${PWD%/*}
mkdir -p retest/{draft,codec,cli}/tmp retest/{draft,cli}/target
cd retest/draft
sed -n '69,149p' "$ROOT/http_server/friction.md" > main.grl
"$GRAIL_COMPILER" fmt main.grl
"$GRAIL_COMPILER" check --no-cache --deny-warnings main.grl
"$GRAIL_COMPILER" build --no-cache main.grl -o target/main
echo 'Draft vs. final HTTP parser:'
rg -n 'split_once\(b"\\r\\n\\r\\n|offset :=|start :=|size :=|fn content_length|while left' ./main.grl "$ROOT/http_server/main.grl"
python3 -IB -u "$ROOT/http_server/tmp/selftest.py"
cd "$ROOT/http_server"
echo 'Final HTTP:'
python3 -IB -u tmp/selftest.py
(ulimit -n 32; python3 -IB -u tmp/limits.py)
cd "$AUD/retest/codec"
cp "$ROOT/zero_alloc_codec/main.grl" .
sed '/^\$no_alloc fn main()/,$d' main.grl > tmp/edge.grl
sed -n '178,208p' "$ROOT/zero_alloc_codec/friction.md" >> tmp/edge.grl
"$GRAIL_COMPILER" build --no-cache -o tmp/edge tmp/edge.grl && ./tmp/edge
cd "$AUD/retest/cli"
cp "$ROOT/clib_cli/target/main" target/
sed -n '118,155p' "$ROOT/clib_cli/friction.md" | python3 -IBS -
cd "$ROOT/generic_btree"
sed '4s/2 to 5 entries/2..5 entries/' main.grl > "$AUD/retest/oldcomment.grl"
diff -u "$AUD/retest/oldcomment.grl" main.grl || test "$?" -eq 1
cmp <(tail -n +6 "$AUD/retest/oldcomment.grl") <(tail -n +6 main.grl)
"$GRAIL_COMPILER" check --no-cache --deny-warnings "$AUD/retest/oldcomment.grl"
cd "$ROOT"
for t in http_server generic_btree zero_alloc_codec clib_cli; do test -x "$t/target/main"; echo "$t/target/main executable"; done
sha256sum -c _audit/submissions.sha256
````````

#### Captured output

````````text
formatted main.grl
ok
     Linking main
    Finished main in 1.24s (1 compiled)
Draft vs. final HTTP parser:
./main.grl:43:        if Some((head, body)) := buf[..used].split_once(b"\r\n\r\n") {
./main.grl:49:                    size := value.trim().parse_u64() ?? return Ok(());
/home/shulgin/grail/.work/p9-astra-t21/http_server/main.grl:32:fn content_length(fields: &[u8]) -> u64? {
/home/shulgin/grail/.work/p9-astra-t21/http_server/main.grl:51:        start := if used > 3 { used - 3 } else { 0 };
/home/shulgin/grail/.work/p9-astra-t21/http_server/main.grl:53:        offset := buf[start..used].find(b"\r\n\r\n") ?? continue;
/home/shulgin/grail/.work/p9-astra-t21/http_server/main.grl:59:        size := content_length(fields) ?? return Ok(());
/home/shulgin/grail/.work/p9-astra-t21/http_server/main.grl:64:            while left > 0 {
Piped startup: LISTEN 36781
Routes, byte lengths, UTF-8, large echo, 404s, EOF passed
Clean exit 0; no further output
Piped startup: LISTEN 45573
128/128 concurrent echoes passed while another request was incomplete
Listener refused new connection during drain
Fragmented request finished after bye
Clean exit 0; no further output
Piped startup: LISTEN 36475
Early EOF, resets, split POST body passed
Clean exit 0; no further output
Piped startup: LISTEN 46353
Idle client closed in 3.00s from shutdown
Clean exit 0; no further output
Final HTTP:
Piped startup: LISTEN 44515
Routes, byte lengths, UTF-8, large echo, 404s, EOF passed
Clean exit 0; no further output
Piped startup: LISTEN 39069
128/128 concurrent echoes passed while another request was incomplete
Listener refused new connection during drain
Fragmented request finished after bye
Clean exit 0; no further output
Piped startup: LISTEN 43863
Early EOF, resets, split POST body passed
Clean exit 0; no further output
Piped startup: LISTEN 40243
Idle client closed in 3.00s from shutdown
Clean exit 0; no further output
Piped startup: LISTEN 41013
512 sequential health checks; each connection closed
All CRLFCRLF splits, empty header list, incomplete shutdown body passed
8/8 unfinished echoes completed after shutdown
Clean exit 0; no further output
     Linking edge
    Finished edge in 0.36s (1 compiled)
edge cases passed
b'empty' 0 out: b'bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037\n' err: b''
b'abc' 0 out: b'bytes=3 sum=294 min=97 max=99 crc=891568578 fnv=16654208175385433931\n' err: b''
b'CRC test' 0 out: b'bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148\n' err: b''
b'high' 0 out: b'bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646\n' err: b''
b'all' 0 out: b'bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213\n' err: b''
b'invalid-\xff' 0 out: b'bytes=6 sum=520 min=0 max=255 crc=3733806131 fnv=6765137204676108869\n' err: b''
b'caf\xc3\xa9' 0 out: b'bytes=1048579 sum=133693803 min=0 max=255 crc=1978628388 fnv=9731110161983403040\n' err: b''
b'wide-sum' 0 out: b'bytes=16843010 sum=4294967550 min=255 max=255 crc=1067817235 fnv=7771498340305284195\n' err: b''
first argument 0 out: b'bytes=3 sum=294 min=97 max=99 crc=891568578 fnv=16654208175385433931\n' err: b''
no argument 1 out: b'' err: b'error: usage: main FILE\n'
missing 1 out: b'' err: b'error: cannot read file: /home/shulgin/grail/.work/p9-astra-t21/_audit/retest/cli/tmp/tmp1g6by7nx/missing: not found\n'
missing raw path 1 out: b'' err: b'error: cannot read file: /home/shulgin/grail/.work/p9-astra-t21/_audit/retest/cli/tmp/tmp1g6by7nx/not-\\xfe: not found\n'
empty path 1 out: b'' err: b'error: cannot read file: "": not found\n'
directory 1 out: b'' err: b'error: cannot read file: /home/shulgin/grail/.work/p9-astra-t21/_audit/retest/cli/tmp/tmp1g6by7nx: is a directory\n'
permission denied 1 out: b'' err: b'error: cannot read file: /home/shulgin/grail/.work/p9-astra-t21/_audit/retest/cli/tmp/tmp1g6by7nx/abc: permission denied\n'
--- /home/shulgin/grail/.work/p9-astra-t21/_audit/retest/oldcomment.grl	2026-12-29 00:14:32.464293644 +0000
+++ main.grl	2026-12-29 00:09:30.051801937 +0000
@@ -1,7 +1,7 @@
 use mem;
 use order;
 
-// Minimum degree 3: a non-root node holds 2..5 entries and, unless a
+// Minimum degree 3: a non-root node holds 2 to 5 entries and, unless a
 // leaf, one more child than entries. A sixth entry triggers a split.
 const DEGREE: u64 = 3;
 
ok
http_server/target/main executable
generic_btree/target/main executable
zero_alloc_codec/target/main executable
clib_cli/target/main executable
http_server/main.grl: OK
http_server/friction.md: OK
generic_btree/main.grl: OK
generic_btree/friction.md: OK
zero_alloc_codec/main.grl: OK
zero_alloc_codec/friction.md: OK
clib_cli/main.grl: OK
clib_cli/friction.md: OK
````````

### `_audit/support.sh`

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
export GIT_OPTIONAL_LOCKS=0
umask 077
cd "$GRAIL_HOME"
nl -ba compiler/runtime.grl | sed -n '89,100p;4085,4118p'
rg -n 'target/|output path|output directory|path to the binary' book/chapters/bindings.md book/chapters/bytes-and-text.md book/chapters/cheatsheet.md book/chapters/cleanup-and-boundaries.md book/chapters/closures.md book/chapters/collections.md book/chapters/compile-time.md book/chapters/concurrency.md book/chapters/control-flow.md book/chapters/enums-and-errors.md book/chapters/ffi.md book/chapters/functions.md book/chapters/generics.md book/chapters/host-io.md book/chapters/hot-reload.md book/chapters/introduction.md book/chapters/iteration.md book/chapters/methods.md book/chapters/modules.md book/chapters/numbers.md book/chapters/ownership.md book/chapters/packages.md book/chapters/performance.md book/chapters/records-and-vectors.md book/chapters/refinements.md book/chapters/standard-library.md book/chapters/views.md docs/agents.md docs/authority.md docs/contracts-guide.md docs/diagnostics.md docs/ffi.md docs/packages.md docs/reference.md docs/style.md docs/testing.md | head -35 || :
rg -n '^\{\{example:' book/chapters/*.md | wc -l
rg -l '^\{\{example:' book/chapters/*.md | wc -l
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit"
python3 -IBS - <<'PY'
from pathlib import Path
x=Path('../http_server/friction.md').read_bytes().split(b'\n')[22]; print('HTTP log L23 original bytes:',repr(x))
assert b'\x08flush\x08' in x
PY
cd "$GRAIL_HOME"; for pattern in $'tcp|listener|http|\bflush\b' 'tcp|listener|http|\bflush\b'; do
  echo "rg pattern=$(printf '%q' "$pattern")"
  rg -n -i "$pattern" book/chapters/{host-io,concurrency,standard-library,cheatsheet,cleanup-and-boundaries}.md docs/reference.md | wc -l
done
cd "/home/shulgin/grail/.work/p9-astra-t21"
sha256sum clib_cli/clib/* clib_cli/mini_crc.{c,h} clib_cli/libmini_crc.a
cmp clib_cli/clib/libmini_crc.a clib_cli/libmini_crc.a
````````

#### Captured output

````````text
    89	        rt_abort_park();
    90	    }
    91	    buf := rt_report_buf();
    92	    mut n := rt_fail_put(buf, 0, b"error: runtime abort\n");
    93	    n = rt_fail_where(buf, n);
    94	    rt_write_all_low(2, buf, n);
    95	    return rt_abort_final();
    96	}
    97	// A task ran past the bottom of its stack into the guard page. The platform calls this from its
    98	// fault handler (a POSIX signal handler on the alternate stack, a Windows vectored exception
    99	// handler), so it may neither allocate nor take the allocator lock: the message goes into
   100	// process-state scratch and straight to fd 2, and the exit goes through the same one-reporter claim
  4085	}
  4086	fn f_host_read_file(path: u64) -> u64 {
  4087	    return rt_blocking_call(rt_read_file_blocking, path, 0);
  4088	}
  4089	fn rt_read_file_blocking(path: u64) -> u64 {
  4090	    name := rt_cstr(path);
  4091	    rt_view_free(path);
  4092	    if name == 0 {
  4093	        rt_abort();
  4094	    }
  4095	    fd := rt_syscall(2, name, 524288, 0);
  4096	    if rt_error(fd) {
  4097	        rt_abort();
  4098	    }
  4099	    // The bytes go straight into the result's storage, sized from the file (one more byte, so the
  4100	    // read that finds the end needs no growth) and doubled if the file grew meanwhile.
  4101	    mut hint := 4096;
  4102	    fields := rt_new();
  4103	    if (rt_stat(name, 1, fields) == 0) && (2 < rt_len(fields)) {
  4104	        hint = raw_load(rt_slotu(fields, 2)) + 1;
  4105	    }
  4106	    rt_drop_seq(fields);
  4107	    rt_free(name);
  4108	    out := rt_new();
  4109	    rt_reserveb(out, hint);
  4110	    while 1 {
  4111	        have := raw_load(out + 8);
  4112	        if have == raw_load(out + 16) {
  4113	            rt_reserveb(out, have + 1);
  4114	        }
  4115	        room := raw_load(out + 16) - have;
  4116	        n := rt_syscall(0, fd, raw_load(out) + have, room);
  4117	        if n == 0 {
  4118	            break;
docs/testing.md:79:nonzero failure-site ID. Use a deterministic callback and distinct writable output paths per
docs/testing.md:209:runs. Each run claims a fresh directory under `target/tests`, then assigns numeric slots.
docs/reference.md:1722:sharing a single root `grail.lock` and `target/` with `-p` / `--package <name>` selection across
docs/packages.md:17:and walk up parent directories until they find one, writing build output under `<project>/target/`.
docs/packages.md:50:`target/` at the workspace root, support transitive local `path` dependencies across members, and
book/chapters/modules.md:213:built target/app 210 ms
84
23
HTTP log L23 original bytes: b'rg -n -i \'tcp|listener|http|\x08flush\x08\' "$GRAIL_HOME"/book/chapters/{host-io,concurrency,standard-library,cheatsheet,cleanup-and-boundaries}.md "$GRAIL_HOME"/docs/reference.md'
rg pattern=$'tcp|listener|http|\bflush\b'
59
rg pattern=tcp\|listener\|http\|\\bflush\\b
60
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  clib_cli/clib/libmini_crc.a
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  clib_cli/clib/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  clib_cli/clib/mini_crc.h
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  clib_cli/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  clib_cli/mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  clib_cli/libmini_crc.a
````````

### `_audit/contrast.sh`

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
export GIT_OPTIONAL_LOCKS=0
umask 077
cd "$GRAIL_HOME"; nl -ba compiler/runtime.grl | sed -n '4114,4127p'; nl -ba book/chapters/modules.md | sed -n '201,218p'
args=(book/chapters/{host-io,concurrency,standard-library,cheatsheet,cleanup-and-boundaries}.md docs/reference.md)
diff -u <(rg --sort path -ni $'tcp|listener|http|\bflush\b' "${args[@]}") <(rg --sort path -ni 'tcp|listener|http|\bflush\b' "${args[@]}") || test $? -eq 1
nl -ba book/chapters/host-io.md | sed -n '14p'
cd "/home/shulgin/grail/.work/p9-astra-t21"; sha256sum -c _audit/submissions.sha256
````````

#### Captured output

````````text
  4114	        }
  4115	        room := raw_load(out + 16) - have;
  4116	        n := rt_syscall(0, fd, raw_load(out) + have, room);
  4117	        if n == 0 {
  4118	            break;
  4119	        }
  4120	        // EINTR, or EAGAIN from a pipe a platform layer reports before blocking (os-windows.grl
  4121	        // answers a task's read of an empty pipe so): try again after yielding.
  4122	        if (n == 0.wrap_sub(4)) || (n == 0.wrap_sub(11)) {
  4123	            if n == 0.wrap_sub(11) {
  4124	                rt_syscall(24, 0, 0, 0);
  4125	            }
  4126	            continue;
  4127	        }
   201	in a project, the plan the manifest and the lock resolve (the entry plus every module the lock
   202	names), every standard module (the watcher does not copy the resolver's answer - it watches the
   203	stdlib directory), and every file in an `--interface DIR`. Change detection is a content hash of
   204	each input, not a timestamp, so an editor that writes a file back unchanged spends no cycle and a
   205	file restored with an old timestamp still does. A burst of writes is one cycle: the loop waits for
   206	the files to go quiet (120 ms, `--debounce MS`) before it runs, and it polls every 100 ms
   207	(`--interval MS`). The first cycle runs immediately, an error does not end the process, and each
   208	cycle prints its diagnostics followed by exactly one summary line:
   209	
   210	```
   211	check ok 24 ms
   212	error 1 diagnostic 31 ms
   213	built target/app 210 ms
   214	```
   215	
   216	No lock is held between cycles, so a `grail build` in the same directory runs while the watching
   217	process waits. `--json` replaces the summary with two version 1 JSON lines per cycle: `start`, then
   218	`terminal` with `cycle`, `status`, `ms`, `output` for a build, and the full `diagnostics` array - which is what an editor or a language server reads; the compiler's own
--- /dev/fd/63	2026-12-29 00:15:23.865881770 +0000
+++ /dev/fd/62	2026-12-29 00:15:23.865881770 +0000
@@ -43,6 +43,7 @@
 book/chapters/standard-library.md:325:    cfg.add_alpn("h2,http/1.1");
 book/chapters/standard-library.md:336:            mut request: string = "GET / HTTP/1.0\r\nHost: example.com\r\n\r\n";
 book/chapters/standard-library.md:365:borrows: `tls::dial` opens the TCP socket `connect_over` wraps, or an in-memory `io::Read`/`io::Write`
+book/chapters/standard-library.md:431:`println` write directly to stdout via unbuffered `write(2)` (no explicit flush needed); for stderr
 book/chapters/cleanup-and-boundaries.md:505:  environment, loopback TCP) are on `main`.
 docs/reference.md:875:- Standard OS handles (`fs::File`, `socket::Stream`, `socket::Listener`, `socket::Datagram`,
 docs/reference.md:879:  `socket` is the public TCP/UDP API over IPv4 and IPv6; `net` is a runtime-internal/advanced
    14	`print` and `println` write directly to stdout (unbuffered).
http_server/main.grl: OK
http_server/friction.md: OK
generic_btree/main.grl: OK
generic_btree/friction.md: OK
zero_alloc_codec/main.grl: OK
zero_alloc_codec/friction.md: OK
clib_cli/main.grl: OK
clib_cli/friction.md: OK
````````

### `_audit/checkout.sh`

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
export GIT_OPTIONAL_LOCKS=0
umask 077
cd "$GRAIL_HOME"; nl -ba compiler/runtime.grl | sed -n '4128,4136p'
rg -n 'executable .*\b(name|path|target|default)\b|\btarget\b.*(director|beside)|standalone (file|source)|emits? (the |an )?(binary|executable)|build output|/target\b|single.file.*build' book/chapters/bindings.md book/chapters/bytes-and-text.md book/chapters/cheatsheet.md book/chapters/cleanup-and-boundaries.md book/chapters/closures.md book/chapters/collections.md book/chapters/compile-time.md book/chapters/concurrency.md book/chapters/control-flow.md book/chapters/enums-and-errors.md book/chapters/ffi.md book/chapters/functions.md book/chapters/generics.md book/chapters/host-io.md book/chapters/hot-reload.md book/chapters/introduction.md book/chapters/iteration.md book/chapters/methods.md book/chapters/modules.md book/chapters/numbers.md book/chapters/ownership.md book/chapters/packages.md book/chapters/performance.md book/chapters/records-and-vectors.md book/chapters/refinements.md book/chapters/standard-library.md book/chapters/views.md docs/agents.md docs/authority.md docs/contracts-guide.md docs/diagnostics.md docs/ffi.md docs/packages.md docs/reference.md docs/style.md docs/testing.md | head -32 || :
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit"; rg -n 'target/|/target|executable|binary|output' build.help || :
cd "$GRAIL_HOME"; git status --porcelain --untracked-files=no; git rev-parse HEAD; sha256sum "$GRAIL_COMPILER"
````````

#### Captured output

````````text
  4128	        if rt_error(n) {
  4129	            rt_abort();
  4130	        }
  4131	        raw_store(out + 8, have + n);
  4132	    }
  4133	    rt_syscall(3, fd, 0, 0);
  4134	    return out;
  4135	}
  4136	fn rt_write_all(fd: u64, ptr: u64, n: u64) -> u64 {
docs/reference.md:1657:  the executable name (`argv[0]`) and index `1` is the first user argument. For whole-file reads via
docs/reference.md:1755:| `grail build [FILE] [flags]` | Compile executable or library (`-o OUT`, `--target T`, `--release [--lto=thin\|off]`, `--fast`, `--debug`, `--no-debug-info`, `--shared`, `--staticlib`, `--watch`, `--json`, `--diagnostics-json FILE`, `--report checks`, `--strict-refinements`, `--deny-ambient-host`, `--deny-warnings`). |
docs/packages.md:17:and walk up parent directories until they find one, writing build output under `<project>/target/`.
docs/ffi.md:250:manifest's `[allow]` approval (`docs/packages.md`; standalone files and local `path` dependencies
docs/authority.md:36:- `root.args(&self) -> [][]u8` and `root.arg(&self, i: u64) -> ([]u8)?` (and identically `env.args(&self) -> [][]u8` and `env.arg(&self, i: u64) -> ([]u8)?` on `authority::Env`): raw byte-exact process command-line arguments (`args()[0]` is the executable path; `arg(i)` returns `None` when `i` is out of range, preserving arbitrary non-UTF-8 Unix bytes).
book/chapters/host-io.md:10:- `env::args() -> []string` returns UTF-8 command-line arguments (`args[0]` is the executable path and CLI arguments start at `args[1]`); on Unix, non-UTF-8 OS bytes are decoded lossily to `U+FFFD` and `.bytes()` cannot recover the original bytes.
book/chapters/standard-library.md:426:returns `argv` decoded lossily as UTF-8 (`args[0]` is the executable path and CLI arguments start at
17e9526c0a525e70878135e825715625d6963c98
927af97f69c24223a1a6fffe251a531dd8b5ce10ea0171fb03d974dc9192b80a  /home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail
````````

### `_audit/calls.sh`

````````bash
#!/usr/bin/env bash
set -euo pipefail
ulimit -c 0 || exit 1
export SDL_AUDIODRIVER=dummy
export GRAIL_HOME="/home/shulgin/grail/.work/gate4-17e9526c0/checkout"
export GRAIL_COMPILER="/home/shulgin/grail/.work/gate4-17e9526c0/checkout/.work/native/6ca2ac811f77d6440b9b4323/grail"
export GRAIL_CACHE_DIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/cache"
export TMPDIR="/home/shulgin/grail/.work/p9-astra-t21/_audit/tmp"
export XDG_CACHE_HOME="/home/shulgin/grail/.work/p9-astra-t21/_audit/xdg_cache"
cd "/home/shulgin/grail/.work/p9-astra-t21/_audit" || exit 1
export GIT_OPTIONAL_LOCKS=0
umask 077
python3 -IBS - <<'PY'
import json,ast,re,warnings,os,hashlib,pathlib
P=pathlib.Path
m=json.loads(P('metadata.json').read_text()); pin=dict(provider='openai',model='gpt-6.3-astra',effort='max',speed='standard')
assert m['coordinator']==pin
print('coordinator',m['sid'],pin)
for task,x in m['agents'].items():
    start,end=x['spawn'],x['end']; assert all(start[k]==end[k]==v for k,v in pin.items())
    assert end['status']=='completed' and start['session_id']==end['session_id'] and not end['detail']
    W=P.cwd().parent/task
    print('\n',end['path'],end['session_id'],end['status'],pin,'inspected:',x['inspected'])
    callsfile=P(task+'.calls.json'); print(callsfile,'SHA256',hashlib.sha256(callsfile.read_bytes()).hexdigest())
    calls=json.loads(callsfile.read_text()); assert calls.keys()==x['tools'].keys() and x['inspected']==2+2*len(calls)
    results=iter(x['results']); marks=[]; warnings_n=0; target_count=0; count=0
    for seq,p in calls.items():
        if x['tools'][seq]=='send_user_message': marks.append(seq+':message'); continue
        assert x['tools'][seq]=='runtime_exec'
        code=p['code']; marks.append(seq+':'+p['action']); outid,ok,err,fault=next(results); assert ok and not fault
        with warnings.catch_warnings(record=True) as seen:
            warnings.simplefilter('always'); tree=compile(code,'<borg-runtime>','exec',flags=ast.PyCF_ONLY_AST)
        for w in seen:
            print('replay',seq,'->',outid,'line',w.lineno,w.category.__name__,str(w.message)); assert str(w.message) in err and (':'+str(w.lineno)+':') in err; warnings_n+=1
        assert bool(err)==bool(seen)
        for n in ast.walk(tree):
            if not isinstance(n,ast.Call):continue
            fn=ast.unparse(n.func)
            if fn.startswith('borg.'):
                assert fn in ['borg.get_plan','borg.get_goal','borg.update_goal','borg.update_plan','borg.create_goal','borg.exec'],fn
                if fn=='borg.exec':
                    assert any(k.arg=='host' and ast.literal_eval(k.value)=='archlinux' for k in n.keywords)
                    print('remote wrapper',seq,ast.unparse(n)); target_count+=1
                    pre=n.args[0].left.id
                    word=next(ast.literal_eval(a.value) for a in tree.body if isinstance(a,ast.Assign) and ast.unparse(a.targets[0])==pre)
                    assert word=='\n'.join(['ulimit -c 0 || exit 1','export SDL_AUDIODRIVER=dummy',f'export GRAIL_HOME="{os.environ["GRAIL_HOME"]}"',f'export GRAIL_COMPILER="{os.environ["GRAIL_COMPILER"]}"',f'export GRAIL_CACHE_DIR="{W}/cache"',f'export TMPDIR="{W}/tmp"',f'export XDG_CACHE_HOME="{W}/xdg_cache"',f'cd "{W}" || exit 1',''])
            if fn in ('sh','run'): count+=1
        # All absolute trial paths must be confined to that task; globs and dynamic names reviewed separately.
        for hit in re.finditer(r'docs/design/|(?<!\w)(compiler|lib|tests|tools)/|CHANGELOG\.md|git (log|show)|\.\./',code):
            context=code[hit.start():hit.start()+17]
            print('match',seq,repr(context),'(manually checked log prose)')
            assert context=='compiler/tool bug' and (task,seq) in [('generic_btree','34'),('zero_alloc_codec','34'),('clib_cli','28')]
        assert all(other==task or str(W.parent/other) not in code for other in m['agents'])
    assert next(results,None) is None and target_count==1
    print('tool calls:',len(calls),'wrapper invocations (sh/run AST sites):',count,'wrapper warnings:',warnings_n)
    print('; '.join(marks))
print('All pin and wrapper assertions passed.')
PY
````````

Output included verbatim in the call index above.

## Gate decision

**TRIAL 21 — NOT CLEAN.** Four official and twelve independent checks passed. D1–D7 and L1–L3 are confirmed from the tester logs alone. D8 and P1 were identified during independent review. **Trial 22 not run.**
