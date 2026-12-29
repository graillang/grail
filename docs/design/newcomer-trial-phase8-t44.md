# Grail · Gate 5 · Newcomer Trial 44

**Verdict: NOT CLEAN** · Blind, adversarial, independent trial · `archlinux` / Linux x86-64 · 2026-12-29 UTC (remote clock)  
**Commit:** `5145f63648c7e4d97b1ebb9f0eaa84dee8c11f43` · **Coordinator:** `01a2c292-18dc-73b8-b259-b80b6c3e5146`  
**Window:** 2026-12-29T16:12:30.002068+00:00 to 2026-12-29T16:37:44.418795+00:00 · **Report:** `/home/shulgin/grail/.work/p9-astra-t44/trial44-report.md`

All four newcomers delivered working programs. **Six verified Grail findings prevent a clean result.** The most consequential is source loss: an ambiguous diagnostics invocation erased the B-tree tester’s file. The tester restored it; independent experiments on disposable files confirmed destructive behavior even with explicit, identical input and output operands. None of the four frozen deliveries failed a required functional or safety check.

| Gate | Result | Required |
|---|---:|---:|
| Fresh direct testers, exact lock, completed | 4/4 | 4/4 |
| Official grader | 4/4 PASS | 4/4 |
| Independent requirement and safety probes | 4/4 PASS | 4/4 |
| Format / uncached check / uncached build | 4/4 · 4/4 · 4/4 | all 12 |
| Quality warnings / stray target / quality cache writes | 0 / 0 / 0 | 0 |
| Model, isolation or read-only violations | 0 | 0 |
| Verified Grail findings | **6** | **0** |

| Primary category | Count | Unique finding IDs |
|---|---:|---|
| doc | 2 | G2 diagnostics usage; G4 option example |
| limitation | 1 | G3 named-slice final read |
| bug | 1 | G1 destructive diagnostics output |
| poor-message | 2 | G5 borrow after move; G6 release location |
| **Total** | **6** | Four tester-originated, two coordinator-originated |

The verdict is conjunctive, not a weighted score. No passing grade offsets a verified newcomer problem. The failed category is friction; the negative tests did **not** show a missed safety check. Sections 1–3 cover controls, grading and probes; §4 gives independent reproductions; §5 reconciles every other candidate and records non-Grail observations. The appendices preserve hash receipts and unedited handoffs.

## 1. Pin, isolation and session audit

### Execution boundary

All trial commands, including file creation, builds, grading, test clients, evidence processing and hashing, ran through `borg.exec(..., host="archlinux")`. Peer ID `192ede2b6597f0d7eee809c74e3b194b`. The orchestration runtime handled Borg metadata, command transport and transcript review. No trial shell or trial filesystem operations ran on `shulgin-asus-rogstrix`. Remote versions: Python 3.14.10, Bun 1.4.5, GCC 16.2.1, GNU ar 2.47, Git 2.56.1, Valgrind 3.25.1.

Common shell context for the receipts below (`stage` is a distinct tester or coordinator stage, not a shared cache). Paths without an absolute prefix are relative to `$R` unless a section specifies another directory.

```sh
export H=/home/shulgin/grail/.work/gate4-5145f6364/checkout
export R=/home/shulgin/grail/.work/p9-astra-t44
export B="$R/_book_rendered" C="$H/.work/native/e485fc907659a52d0762245f/grail"
export GRAIL_HOME="$H" SDL_AUDIODRIVER=dummy PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMPDIR="$R/tmp/$stage" GRAIL_CACHE_DIR="$R/tmp/$stage/cache"
export TMP="$TMPDIR" TEMP="$TMPDIR" PYTHONDONTWRITEBYTECODE=1 GIT_OPTIONAL_LOCKS=0
cd "$R" || exit 1
mkdir -p "$TMPDIR"
```

Tester prefixes set those audio, path, Grail and temp variables before the first shell operation and entered only their own work directory. `GIT_OPTIONAL_LOCKS=0` was a coordinator safeguard; testers did not use Git. The evidence records include a few unsuccessful coordinator transport sends when saving the long launch record; smaller writes succeeded and were read back on the same host. No local fallback, extra agents or model changes. `uname -n` identified the host (`hostname` was absent); an initial quoting error in the staging Python snippet failed at parse time before writing briefs. Only the successful, verified stage was shown to testers.

### Static checkout receipts

`audit/pin.py` invoked `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, retaining raw `audit/{before,after,close}.status`. Every HEAD matched the full commit above and every compiler SHA-256 matched **`e74aa0bfa2df4d60c95ce87a541a93a5284435d9d9bd85a540d3d1dc75b91f6f`**. The prebuilt compiler was never rebuilt or replaced.

| Phase (UTC) | HEAD / compiler | Porcelain bytes | `lstat` entries | Added / modified / removed | Public / inputs |
|---|---|---:|---:|---:|---|
| before · 16:12:30 | match / match | 0 | 13,635 | 0 / 0 / 0 | 35/35 · 6/6 |
| after · 16:21:26 | match / match | 0 | 13,635 | 0 / 0 / 0 | 35/35 · 6/6 |
| close · 16:37:44 | match / match | 0 | 13,635 | 0 / 0 / 0 | 35/35 · 6/6 |

All three `audit/*.lstat` snapshots have SHA-256 `b9d83c94750799e70a184c48b488515a3cf91f143507f31f9756643add822f89`. Each file is JSON lines sorted by relative path, including `.` and ignored build products: path, mode/type, uid, gid, size, mtime_ns, ctime_ns, device, inode, link count, symlink target. No symlink traversal. Access time is excluded because reads can change it. Deltas compare rows against the first snapshot; `.diff` files are empty. This is a metadata comparison corroborated by specific content hashes and the command audit, not a claim of continuous syscall surveillance.

### Blind stage

The coordinator read `$H/tests/design-completion/newcomer-p5/tasks.json` and staged exactly `# <title>`, a blank line and `<brief>` plus final newline at `tasks/<task>/TASK.md`. `audit/controls.py` compares all four to the JSON. No rules, hints, prior work or grader source were included. The fixture was prepared with `P="$H/tests/design-completion/newcomer-p5"`, stage `setup`:

```sh
cp "$P/clib/mini_crc.h" work/clib_cli/
cc -O2 -c "$P/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
```

Only the header and archive were visible to the CLI tester as fixture inputs. The other three work directories were empty. The book check found **27** regular Markdown chapters and **0** matches of `\{\{(?:example|source|perf):`. The public manifest adds only `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` under `$H/docs`. Public and input checks cover **35** and **6** files respectively. Manifest hashes and frozen file hashes are in Appendix A.

### Sessions and commands

One concurrent `borg.batch` of exactly four fresh direct `borg.spawn_agent` calls. Each request and response, the post-completion `borg.list_agents()` roster and `borg.inspect_agent(target=<session_id>, include_tools=True, limit=500)` agreed on **`openai/gpt-6.3-astra`, effort `max`, speed `standard`**. All completed. Four blocking `borg.wait_agent` events delivered CLI, codec, tree and HTTP in that order. No polling, retries, helpers or reconfigurations. Each inspected final text matched the corresponding wait result.

| Task | Direct child session ID | Inspected messages | Tool calls | Remote invocations |
|---|---|---:|---:|---:|
| `http_server` | `01a2c293-65df-73c5-ae6c-aceb941f7d7b` | 54 | 26 | 21 |
| `generic_btree` | `01a2c293-6608-70e1-8e17-a7ec76d4624e` | 48 | 23 | 19 |
| `zero_alloc_codec` | `01a2c293-6621-7cbb-b240-4379162799d0` | 26 | 12 | 11 |
| `clib_cli` | `01a2c293-6637-7c67-955f-d8bd49fe753f` | 18 | 8 | 7 |

The supplied boundaries were explicit: one brief, one work directory, one temp/cache subtree, the executable, and the 35 public files. The checkout was otherwise off limits, including implementation paths mentioned by diagnostics or books. The `inspect_agent` tool previews abbreviate long arguments, so the review also obtained complete `tool_use` command payloads from each child’s own Borg journal. `audit/spawn.json`, `audit/sessions.json`, `audit/commands/*.json`, `audit/controls.log` and `audit/sessions.sha256` retain the launch, model, command, wrapper and handoff evidence. No other trial or prior solution was consulted.

Across **146 messages, 69 tool calls and 58 remote shell invocations**, the only Borg actions were host discovery, remote execution and the testers’ own goal/plan bookkeeping. The review traced helper definitions, prefixes, read paths, shell bodies, Python clients, generated test files, LSP attempts and recovery commands. **Zero** forbidden reads, cross-task access, cross-talk, local commands, checkout edits, additional testers, substitutions or reconfigurations were found. Compiler-internal dependency resolution is not a tester source read. These are command/transcript and filesystem checks, not a claim of per-process sandbox enforcement.

## 2. Quality and official grader

`audit/quality.py` ran each command in `work/<task>`, with independent `tmp/{fmt,check,build}-<task>` roots. All 12 operations are recorded in `audit/quality.json`, per-command `.out`, `.err` and `.events` files, and `audit/quality.log`.

```sh
"$C" fmt --check main.grl
"$C" check --no-cache --deny-warnings main.grl
"$C" build --no-cache --deny-warnings -o "$TMPDIR/exe" main.grl
```

| Task | fmt rc | check rc | build rc | Warnings | Quality target / cache writes | Grader rc | Deep |
|---|---:|---:|---:|---:|---|---:|---|
| `http_server` | 0 | 0 | 0 | 0 | none / none | 0 | PASS |
| `generic_btree` | 0 | 0 | 0 | 0 | none / none | 0 | PASS |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | none / none | 0 | PASS |
| `clib_cli` | 0 | 0 | 0 | 0 | none / none | 0 | PASS |

Format checks were silent, checks printed `ok`, builds linked only to the requested output. Inotify watched the working directory and the fresh temp parent during each operation, with before/after path checks for `target` and `cache`. No creation or write of either path occurred in the quality runs. Cached tester commands, separate probe outputs and the official grader’s **default cached** commands are not uncached quality runs. They used their assigned roots; in particular each `tmp/grade-<task>/cache` was created as expected.

The coordinator froze `audit/handoff.sha256`, ran `cp -a work/. grading/`, compared copies byte for byte, and used this invocation from `grading/` with each task’s separate environment:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$task" --dir "$R/grading/$task" --compiler "$C"
```

Unmodified grader SHA-256: `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. The explicit compiler bypassed compiler construction. The grader rebuilds its C fixture in the grading copy, **not** in the handoff; the independent CLI tests use the original staged archive. `audit/official.json` and `audit/grade-*.out` record:

```text
PASS [http_server]: port=33313, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

All four graded `main.grl` hashes matched the frozen files after grading. All six work files still match the original handoff manifest, with no extras. The official grader alone does not establish exact whitespace, structural correctness, ABI, allocation or concurrency; those were independently exercised next.

## 3. Independent deep-probe receipts

The coordinator wrote these harnesses **after all four handoffs**. No tester harness, self-reported pass or grader output was used as the independent oracle. The source references below are to `work/<task>/main.grl`. `audit/probes.sha256` indexes the retained probe files, including negative inputs. Scripts assume the context in §1 and the quality binaries; run replays in a disposable copy to preserve original logs. Evidence paths are under `probes/` unless otherwise identified.

| Stage | Command from `$R` | Receipt | Result |
|---|---|---|---|
| `http-probe` | `python3 -u probes/http.py` | `http.log` | 0 |
| `pure` | `bash probes/pure.sh` | `pure.log` | 0 |
| `tree` | `bash probes/tree.sh` | `tree.log`, `tree.mem` | 0 |
| `codec` | `bash probes/codec.sh` | `codec.log`, `codec.mem`, `codec.tsv` | 0 |
| `abi` | `bash probes/abi.sh` | `abi.log`, `abi/{c,grl}.txt` | 0 |
| `cli` | `python3 -u probes/cli.py` | `cli.log` | 0 |
| `contracts` | `python3 -u probes/contracts.py` | `contracts.log`, `contracts/*.log` | 0; one wrong diagnostic code, G5 |
| `diagnostics` | `python3 -u probes/diagnostics.py` | `diagnostics.log` | 0; G5, G6 reproduced |
| `friction` | `bash probes/friction.sh` | `friction.log`, `friction/` | 0; individual exits in log |

A zero driver exit is not treated as sufficient by itself. The control matrix records raw compiler and process statuses; deliberately invalid inputs are expected to fail. `audit/crosscheck.sh` checks receipts and exact source-copy relationships. The one `False` in `contracts.log` is retained: **expected E0006, received E0008, rejection still enforced**. The first draft of the coordinator’s codec probe dereferenced a copied byte at `codec.grl:127:41` (`* requires a typed reference`, `codec.first.log`). Removing `.*` in the harness, not the submission, corrected the probe. No delivery was patched for a test.

### HTTP server — PASS

- **Source coverage:** lines 111–121 parse `127.0.0.1`, bind port 0, print the actual port, accept within `task_scope`, move each stream into a handler and close the listener after joining. Lines 83–109 defer stream close on every path, dispatch methods/targets, shut down the listener without cancelling siblings and send the appropriate body. Lines 9–71 handle input, 73–81 construct CRLF-framed responses with byte length and close semantics.
- **Wire checks:** eight fresh processes under `RLIMIT_NOFILE=96` announced ports **43817, 45233, 42307, 37531, 35993, 38499, 34635, 36661**. Every startup had to print precisely `LISTEN <port>\n` to a pipe *before* any connection. The harness connected to loopback, parsed the exact HTTP/1.1 reason/status line, demanded one correct `Content-Length` and `Connection: close`, and checked exact body and socket EOF. The route sweep included two health targets, nine echoes (empty, encoded, nested, multibyte and up to 60,000 bytes), eight misses/wrong methods, seven split headers of 8,191–8,195, 16,384 and 65,536 bytes with half-close, and a 98,304-byte declared body. Replies were `200 OK` / `ok`, exact echo or `bye`, and `404 Not Found` / `not found`.
- **Concurrency and drain:** three independent waves each held 28 incomplete echo requests while 24 client threads completed 384 distinct echoes. Across the waves, **1,152** concurrent echoes completed; the **84** older handlers finished only *after* shutdown acknowledgement in their respective waves. In each wave the last byte of a 32,769-byte POST was withheld, a health request completed, and no premature shutdown response appeared. Then `bye`, four new connections refused, old requests resumed in reverse send order and all bodies verified. Wave durations observed: 0.087, 0.095 and 0.099 s; not benchmarks. Another run finished 12 overlapping shutdown responses. Idle and trickling peers were released at 3.002 s.
- **Lifetime:** 200 resets, 200 partial EOFs and 200 invalid-length requests interleaved with 600 successful health calls left the server’s socket descriptor count at **1 → 1** (`/proc/<child>/fd`). Every process exited **0** with zero additional stdout or stderr. Removing either close produced E6202 (`unclosed_stream.grl:85:42`, `unclosed_listener.grl:120:5`); using a closed stream was also refused (G5). No resource leak or abort observed in the requested handling. The descriptor test and static linear checks do not constitute a proof for all schedules.

### Generic B-tree — PASS

- **Source coverage:** degree 2 / maximum three entries (4–7), genuine recursive nodes (9–17), natural `<` and `==` on `K: order::Ord` (25–34) with no manual interface calls, borrowed descent (36–45), splitting and ownership transfer (49–75), recursive in-order traversal (77–89), requested `BTree<K: order::Ord,V>` API and root growth (91–126). `insert` replaces a value with `mem::replace`, not a clone. Root splits lift all leaves. Lines 136–162 instantiate `u64,string`, use exactly `(i * 37 + 13) % 50` over `0..50`, check all fresh insertions, the five previous values at 0/10/20/30/40, length, all 50 lookups, a miss and strict traversal including values. Lines 164–195 check ten distinct out-of-order string keys with numeric payloads, lookups, strict order and count.
- **Oracle:** `tree.sh` took the first 126 lines byte for byte and added `tree.body`. A separate recursive verifier checked root/non-root occupancy, strict separator bounds across entire subtrees, arity, equal leaf depth and total size after the first 128 inserts, periodically thereafter and after overwrites. Ascending, descending and affine permutation (step 3,571, start 812) each grew a tree of **8,191** odd keys, reaching heights **8, 12, 8**. Each run checked empty lookup/traversal, new-insert `None`, every hit, every intervening miss, two successive returned old owners per key, unchanged length and complete traversal against an independent arithmetic/string oracle. Additional cases used owned strings on both sides (empty, prefixes, Unicode), signed zeros and two NaNs, with the documented total-order equivalence.
- **Execution:** native, `--release` and `run --check` each produced exactly `OK u64=50 str=10 sorted=true\n` (29 bytes), rc 0, zero stderr. The full stress suite also ran under Memcheck, zero reported errors; the checking interpreter ran all three 79-key reduced cases (heights 4, 5, 4) and the extra types. Keeping `get`’s result live across insertion correctly failed E0008 (`contracts/tree_mutation.grl:132–134`).

### Zero-allocation codec — PASS

- **Source coverage:** lines 1–19 supply `Kind: u8` with 1/2/3 and the exact `Packet` and `CodecErr` shapes. Lines 26–56 and 58–83 provide the requested `$no_alloc` signatures, short-buffer guards, checked `Kind::from_u8(raw)` at 63, typed error propagation and big-endian fields. Lines 85–115 verify all variants, literal wire bytes, structural equality, empty input, 99, two-byte Data and a tiny output inside nonallocating helpers using stack `[64]u8`. Lines 117–120 provide exact output. Native, release and checking interpreter: `OK roundtrip=3 errors=4\n` (24 bytes), rc 0, zero stderr.
- **Oracle:** `codec.py` retains the delivered code through line 116, calls `verify()` and generates independent Python `struct.pack` references (`>BI`, `>BIHB`, `>BIB`). Sixty seeded tuples plus zero, maxima, high bits and a patterned case yield **192** vectors; both booleans occur. All **1,216** truncated inputs returned `TooShort`; all **1,216** short destinations returned `BufferFull` with every sentinel unchanged. Exact-size writes to an offset slice matched the oracle without touching adjacent bytes; decoding the independently generated bytes returned the expected variant and fields. All **253** invalid tags at eight lengths (**2,024** cases) preserved the tag in `BadKind`. Native, interpreter and Memcheck runs all passed.
- **Effects and memory:** `check main.grl --deny-warnings --no-cache --strict-refinements --report effects` succeeded. All eight published rows show `alloc 0`; `encode` and `decode` also show `panic 0`, `block 0`, `suspend 0`, `host 0`. Assertions in verification code legitimately admit panic, not allocation. Adding `$no_panic` to both codec functions still passed strict checking. The heap vector mutant failed E6221; weakening the Data capacity guard failed strict proof at `unproved.grl:42:30`. An intentional four-byte read at offset 1 of length 4 trapped with SIGABRT in both builds, as required; this was **not** submitted code (G6). `valgrind --trace-syscalls=yes` showed the same 4,096- and 65,536-byte startup mappings for the minimal print control, actual codec and extended run, no extra heap mappings and zero reported errors. A static runtime may not expose all allocations to malloc instrumentation; the checked effect summaries, negative control and interpreter are the primary evidence, not the Memcheck heap counter alone.

### C-library CLI — PASS

- **Source coverage:** lines 4–15 match `mini_crc.h:7–20`, including `pad`, exact integer widths and all three `extern "C" lib "libmini_crc.a"` declarations. Lines 17–31 take raw argument 1, use recoverable `fs::read`, call `mini_stats` on a writable record, check status, call `mini_fnv1a64` and print exactly one decimal line in the requested order. The CRC comes from `mini_stats`. No extra call was required.
- **Independent data and failure oracle:** `cli.py` used `zlib.crc32`, a byte-wise masked FNV-1a recurrence and independent length/sum/min/max. Both uncached native and release programs passed **27 successes + 9 failures each** (72 processes), with exact stdout including newline, zero success stderr and zero failure stdout. Cases included empty, NUL, high bytes, all bytes both ways, raw non-UTF-8 paths, whitespace, a leading dash, absolute paths, an ignored extra argument, sizes around six powers of two, and 17,000,000 bytes of `ff` (sum **4,335,000,000**, CRC **2,892,964,047**, FNV **17,165,225,163,002,272,741**). No argument, empty path, ordinary and raw-byte missing paths, directory, permission denial, symlink loop, non-directory component and overlong name each returned **1** with clear usage or file error on stderr, no signal. The checking interpreter explicitly returned 98 at the filesystem boundary, as documented; it was not used as a native FFI oracle.
- **ABI and error boundaries:** against the staged archive, independent C11 `sizeof`, `_Alignof`, `offsetof` and Grail `size_of`, `align_of`, `offset_of` on the submitted declarations agreed byte for byte: **24 8 0 8 16 20 21 22** (size, alignment, six offsets). C checked null-out status −1, empty input and the `123456789` vector; Grail called all three functions directly. A separate C test double under `abi/mock/` used an identical source copy, checked pointer/length, alignment, initial zero storage, call sequence, high unsigned outputs and a forced status −23. Expected output matched and the forced failure produced `error: mini_stats failed (status -23)` with empty stdout and rc 1. This double did not replace the real fixture. Negative controls rejected removing `unsafe` (E0020), reading the record before the out-call (E0006) and omitting `$c` (invalid extern out-parameter). No Memcheck error in the original native CLI smoke run (`audit/mem-clib_cli`).

## 4. Counted findings and independent reproductions

IDs are local to this report. Categories count **causes**, not occurrences. “HTTP F1” and “Tree F1” refer to the testers' own numbering. Source coordinates refer to the frozen submission or a retained reproduction, never to an inferred implementation location. `D` means `$H/docs`, `B` means `$B`. Commands below omit the common environment in §1. Use fresh scratch copies for experiments; do not run output-path experiments against valuable files.

### G1 · bug — `check` destroys source before it has a valid input (Tree F1)

**Impact:** real source loss. Tree command sequences 40–44 show the mistaken invocation, the empty file and recovery. The tester restored a prior copy, reapplied the test refinement, checked the tree prefix and retested. The final source hash agrees with the handoff; the grader and probes used that hash. No supplied file was lost.

**Independent evidence:** `probes/friction.sh:8–20`, `probes/friction.log`, `probes/friction/alias.grl:1–2`. In a directory without a Grail project, use two *new disposable files only*:

```sh
mkdir "$TMPDIR/loss-repro" && cd "$TMPDIR/loss-repro" || exit 1
printf 'fn main() {}\n' > disposable.grl
wc -c disposable.grl
"$C" check --diagnostics-json disposable.grl || echo "rc=$?"
wc -c disposable.grl
printf 'fn main() {}\n' > alias.grl
"$C" check alias.grl --diagnostics-json alias.grl || echo "rc=$?"
wc -c alias.grl
```

First case: **13 → 0 bytes**, status 1, `error: no grail.toml in . (or any parent directory)`. The filename is an output operand, not a positional source; the mistaken spelling is acknowledged. Even so, an unsuccessful project lookup leaves that file empty. The stronger control supplies an explicit, valid input **and** names the same file for output: **13 → 1,644 bytes**, status 1. Its replacement JSON reports no `main` and then a parse error on the JSON itself. With distinct paths `check separate.grl --diagnostics-json diag.jsonl --deny-warnings` gives 0, retains the 13-byte input and writes zero diagnostics; an invalid 28-byte input stays intact and produces a 450-byte diagnostic, status 1. Reject input/output identity and validate inputs before opening a destructive destination. The two loss cases are one finding, not two.

### G2 · doc — ambiguous input versus output in the diagnostics synopsis (Tree F2)

`"$C" --help` (captured `probes/friction/help.txt:5,10`) shows both:

```text
grail check [FILE.grl] [--json] [--no-cache] [--deny-warnings]   type-check without building
grail check --diagnostics-json FILE   diagnostics as JSON records, nothing printed
```

`D/reference.md:1781–1782` reuses `FILE` as positional input and flag operand. `B/modules.md:277–283` describes diagnostic records, not this invocation. The 35-file search (`audit/doc-search.txt`) found no standalone example distinguishing the destinations. It was reasonable to read the second help line as a complete single-file check. The separate-path control in G1 proves the actual direction. Show `grail check INPUT.grl --diagnostics-json OUTPUT.jsonl`, say that the output is replaced, and distinguish a project check without an input. **Why separate:** even a protected/atomic writer would still have this misleading usage contract; correcting the synopsis would not prevent G1's same-file loss with explicit operands. This is one documentation issue across help and reference, not a second count for the error emitted after the loss.

### G3 · limitation — last scalar read through a named slice blocks mutation (HTTP F1)

From `probes/friction`, run `"$C" check borrow.grl --deny-warnings`. The entire `borrow.grl:1–5` is:

```grl
fn main() {
    mut head := []u8[65, 66];
    line := head[..1];
    head.truncate(line.len());
}
```

Status 1, `error[E0008]: mutation conflicts with live borrow`, `borrow.grl:4:5`; help: “finish using `line` before you modify `head`, or borrow it again afterwards”. The full server with just that spelling restored also fails, `server.grl:61:13`, with the loan at 58. Same check on `direct.grl` (`head.len() - 1`), `inline.grl` (`head[..1].len()`) and `saved.grl` (`n := line.len(); head.truncate(n);`) returns **0/0/0**. `live.grl` deliberately uses the slice *after* truncating and correctly fails E0008. The delivery saves the scalar at `work/http_server/main.grl:61–62`.

`B/ownership.md:95–100,107–129` acknowledges conservative tracking but describes argument reads before exclusive borrowing; `D/reference.md:837–845` describes last-use loans. No slice escapes the rejected scalar expression. The safe inline and saved forms establish a concrete restriction that cost a source change. Count it once as a limitation, not an unsoundness bug or another message finding. The message here identifies both operations.

### G4 · doc — style example teaches the wrong fallback for a normal option (HTTP F2)

`D/style.md:31–48` twice shows a header lookup followed by `.unwrap_or("text/plain")` (38, 45). `D/style.md:143–144`, `D/reference.md:1008–1009` and the Rust-to-Grail row `B/cheatsheet.md:157` instead give `??`. The formatter does lay out the demonstration as shown (`chain.before` → `chain.grl`); it does not type-check the chain. From `probes/friction`:

```sh
"$C" check fallback.grl --deny-warnings   # 1: fallback.grl:3:30, E0002, u64?
"$C" check opt.grl --deny-warnings        # 1: opt.grl:3:19, E0002, (&str)?
"$C" run fallback_ok.grl                 # 0: 7
"$C" run opt_ok.grl                      # 0: text/plain
```

The first uses `target.find(b"?").unwrap_or(target.len())`; the second uses `value: (&str)? = None; text := value.unwrap_or("text/plain");`. Both report “has no method `unwrap_or`”. The controls replace only the fallback with `??`. A custom lookup result could define that method; the snippet supplies no such type or qualification. This is **misleading public example code**, not a claim that arbitrary user methods are illegal, a formatter failure or a missing option API. Label it custom or use real Grail option syntax.

### G5 · poor-message — passing a moved owner as `&mut` reports a fictitious active access (coordinator)

Removing `defer` but keeping the close at `probes/contracts/dead_stream.grl:84` makes the next read invalid. `"$C" check dead_stream.grl --no-cache` from `probes/contracts` rejects at `85:37` with only `error[E0008]: borrow conflicts with active access`. The reduced socket case `after_close.grl:4–5` points at `5:17`, not the consuming close. A reduction with no network types, `mut.grl:1–7`:

```grl
fn take(x: []u8) { assert(x.len() == 1); }
fn inspect(v: &mut []u8) { v.push(2); }
fn main() {
    mut bytes := []u8[1];
    take(bytes);
    inspect(&mut bytes);
}
```

`"$C" check mut.grl --no-cache` → 1, E0008 at `6:23` (the closing parenthesis), no move site, no active loan identified. Substitute `assert(bytes.len() == 1);` or `bytes.push(2);` on line 6 (`shared.grl`, `mut2.grl`): both exit 1 with E0006 and explicitly mark `take(bytes)` at 5. `D/reference.md:835–839,888–896` and `"$C" explain E0006`/`E0008` distinguish a consumed value from a live loan. The checker prevents misuse, but tells the user to investigate the wrong problem. Point to the move as in both controls. This is not G3: there is no live shared slice, and the program genuinely cannot be accepted.

### G6 · poor-message — release refinement failure identifies the wrong source statement (coordinator)

`D/reference.md:190–203` specifies a checked byte range. `probes/contracts/bad_read.grl:2–3` has `buf := b"1234";` then `v := buf.load_u32_be(1);`. The four-byte field at offset one cannot fit. In `shift.grl` the same call is at **6**, separated from its input declaration at **2** by a comment and blank lines. From `probes/contracts` (intentional contract traps on disposable binaries only):

```sh
ulimit -c 0
"$C" build shift.grl --no-cache -o "$TMPDIR/dev"
"$C" build shift.grl --no-cache --release -o "$TMPDIR/rel"
"$TMPDIR/dev"   # SIGABRT; shift.grl:6:5
"$TMPDIR/rel"   # SIGABRT; shift.grl:2:5
```

Both print `error: refinement violated: (4 <= self.len()) && (at <= self.len() - 4)` and name `load_u32_be`; both trap as specified (Python return code −6). The development location follows the failed operation **3 → 6**; the release location stays **2 → 2**, including `--release --lto=off` on the shifted variant. This is a positively wrong location in the emitted error, not merely absent debug information. Preserve the call location in the release diagnostic. A diagnostic control requesting `--release --debug` was refused, status 1, explicitly because that backend writes no line tables (`probes/contracts/flag.out`; distinct build modes in `B/introduction.md:36–38`). No such mode combination is needed or promised for these tasks; not a separate finding. See `probes/diagnostics.py` and `probes/diagnostics.log` for G5–G6.

## 5. Remaining adjudications

The four handoffs identify **39** items (11 HTTP, 9 tree, 9 codec, 10 CLI). Four count in §4. The other 35 are resolved below, including two reports of the same environmental condition. G5–G6 were independently discovered. `audit/citations.txt` retains line-numbered extracts; `audit/doc-search.txt` covers searches of the exact 35-file allowlist. Control commands and wrapper issues can be checked against `audit/commands/<task>.json` and `audit/controls.log`. Tester opinions in Appendix B are not coordinator verdicts.

### Two contested classifications

**Codec 1 — slice-equality discoverability → none.** The tester searched for “equality”, comparison method names and `== b"` patterns. The omitted plain-language phrasing matters: `B/views.md:117` explicitly states “A slice compares with `==` against any vector or slice of the same element type.” `B/bytes-and-text.md:138` also describes byte-vector content comparison; `D/reference.md:106` establishes the `&[u8]` literal. Search `rg -n 'A slice compares|compare by content' "$B/views.md" "$B/bytes-and-text.md"`. In `probes/friction`, `"$C" check equality.grl --deny-warnings` and `"$C" run equality.grl` both returned 0 (`byte slices OK`). Lines 2–8 compare independent fixed-array subslices, byte literals, unequal lengths, unequal elements and empty slices. Delivered codec line 88 and all 192 independent vectors agree. The relevant slice chapter gives the rule; the original search missed it. An extra example might help but there is no verified gap here.

**HTTP F3 + Tree F3 — optional LSP unavailable → environment, none.** In `probes/friction`, `"$C" lsp </dev/null` reproduced **127**, before any protocol exchange:

```text
grail lsp: could not start `grail-lsp` (install with `just install`, set `GRAIL_LSP`, or run `bun tools/lsp.mjs`)
```

This explains both client outcomes: HTTP’s wrapper reported the child status; the tree wrapper raised because it required success. `D/reference.md:1787` names the separate `grail-lsp`; `B/introduction.md:36–38` distinguishes the installed toolchain. This trial supplies a pinned development compiler, not a full installation. Neither source checking nor the briefs require an installed editor helper. The launcher accurately identified the missing dependency; no evidence showed a defect with that dependency present, or a promise to bundle it in the pinned binary. No implementation path was followed and no install/configuration was attempted. This is a real availability constraint in the trial environment, not two language limitations or a claim that the LSP works.

### HTTP F4–F11 → none

| Item | Independent resolution |
|---|---|
| F4 networking choice | `B/standard-library.md:77–118`, `D/reference.md:888–894` explicitly distinguish `socket` from `net`; bind, port, TCP, timed operations and close worked in eight runs. |
| F5 sharing and shutdown | `B/concurrency.md:440–447,462–487`, `B/standard-library.md:114–118` directly describe non-consuming shutdown plus scope join plus close. Refusals while older handlers were still live, exact replies and E6202 controls confirm the distinction. |
| F6 per-call versus total budget | `B/standard-library.md:107–110,124–135,245–264` distinguishes zero as infinite. Source 29–38 computes remaining time after guarding exhaustion. Idle/trickle experiment ended at 3.002 s, not three seconds after the last byte. |
| F7 parsing and byte formatting | `B/bytes-and-text.md:136–151,204–210,226–233`, `D/reference.md:209–223`; exact multibyte and long echoes, fragmented delimiters and body drains passed. Only the separate G3 read spelling caused trouble. |
| F8 flush | `B/standard-library.md:434–441`, `D/reference.md:107`; pipe readiness observed before any client on every startup, no flush needed. |
| F9 formatter wrap | `D/style.md:25,31–34`; restoring the one-line `write_fmt` and running `"$C" fmt format.grl` reproduced the wrap and `cmp` matched the entire handoff (friction log). Expected layout. |
| F10 escaping | Remote `ast.parse` of wrapper sequence 18 reproduced the invalid `\.` escape warning. The command removed the tentative chapter name before execution. Python command transport, not Grail. |
| F11 duplicate plan ID | Static replay found the same identifier twice in action 54. The update was rejected by the plan validator, not the compiler; corrected in 56. No test files affected. |

### Generic tree F4–F9 → none

| Item | Independent resolution |
|---|---|
| F4 generic operators and NaN | `B/generics.md:235–248`, `D/reference.md:682–685`; the generic comparisons borrowed non-Copy keys, ±0 replaced the same entry and two NaNs mapped to one final entry. No extra bound or manual comparison call. |
| F5 recursive ownership | `B/records-and-vectors.md:35–45,58–76,99–129`, `B/ownership.md:215–229`; recursive vectors, split-off, removal and replacement passed range, height and old-owner checks and the checked reduced run. |
| F6 callback ownership | `B/closures.md:221–232`, `D/reference.md:755–761`; a single mutable callback forwarded recursively visited exactly the oracle sequence in all cases. |
| F7 construction and result lifetime | `B/generics.md:72–80`, `B/methods.md:48–55`, `D/reference.md:848–854`; explicit construction and receiver-tied `(&V)?` compiled, live result prevented mutation. |
| F8 two quoting mistakes | Static parsing of actions 12 and 32 reproduced the invalid `\.` escape and mismatched parenthesis/triple-quote syntax error. Action 32 never reached the shell; 34 used a corrected delimiter. Neither error came from Grail. |
| F9 traversal oracle | Source 128–134,150–162 now uses an independent expected value, not `get` during traversal. `tree.body` checks its own arithmetic and string oracle. The clarified inclusive occupancy comment matches the implementation. Test design, not compiler friction. |

### Codec 2–9 → none

| Item | Independent resolution |
|---|---|
| 2 stack or vector | `B/cheatsheet.md:148`, `D/reference.md:163–180`; the exact `[64]u8` spelling passed. Converting to a vector failed E6221 with specific stack-array advice. |
| 3 mutable/shared slices | `B/views.md:47–48,98,148–161`; encoding into offset ranges then reading the shared bytes passed, including zero-capacity and exact-fit guards. |
| 4 endian preconditions | `B/bytes-and-text.md:247–260`, `D/reference.md:190–203`; guards yielded typed errors, strict checking succeeded, a weakened guard was refused. The trap behavior matches the contract. The separate release diagnostic defect G6 emerged only in a deliberate violation. |
| 5 checked conversion | `B/enums-and-errors.md:43–49,173–186,347–353`, `D/reference.md:260–274`; checked conversion and `ok_or(...)?` preserved all 253 invalid discriminants with no allocation. |
| 6 borrowed variants and equality | `B/enums-and-errors.md:219–226,473–483`, `D/reference.md:770–776`; scalar bindings, derived packet and error equality verified by independent wire vectors and all partial prefixes. |
| 7 effect terminology | `D/reference.md:1164,1173–1186`; “inferred, not declared” labels dependencies, not an allocation. The summaries and deliberately allocating negative case distinguish these. |
| 8 wire policy | See non-Grail observations below. No required error variant or layout was missing. |
| 9 regex wrapper | Parsing action 8 reproduced Python’s invalid `\[` escape warning. The search ran remotely; this is not a Grail diagnostic. |

### CLI candidates in handoff order → none

| # | Independent resolution |
|---|---|
| 1 pointer and length | `D/ffi.md:71–83,227–232`: a borrowed byte view supplies two C words. The real archive and four-byte mock with embedded NUL agreed. |
| 2 storage and initialization | `B/ffi.md:46–52,95–133,283–288`: the mock observed zeroed storage; a premature field read failed E0006. |
| 3 archive location | `D/ffi.md:21–27`, `B/ffi.md:397–404`: both original and separate mock builds linked when launched from other directories, with the archive beside the declaring source. |
| 4 raw first argument | `B/host-io.md:20–24,119–138`, `D/reference.md:1680–1685`; `arg_bytes(1)` handled arbitrary Unix bytes, a leading dash and extra arguments. |
| 5 recoverable reads | `B/host-io.md:59–66` explicitly warns about aborting `host::read_file`. All nine failure classes with the implemented entry and `fs::read` exited normally. |
| 6 option/result context | `D/reference.md:997–1017`, `B/host-io.md:26–37`; usage and filesystem error chains, including `bad\xff`, were clear and went only to stderr. |
| 7 expression-valued unsafe | `D/reference.md:1566–1572`, `D/ffi.md:75–80`; immediate values worked. Removing the block failed E0020. |
| 8 integer formatting | `D/style.md:499–504`, `D/reference.md:107`; tested high bytes, sums beyond u32, CRC up to 4,294,967,295 and FNV up to 18,446,744,073,709,551,615. |
| 9 unused CRC binding | `B/ffi.md:399–404`; warning denial passed. The mock intentionally lacked `mini_crc32` and still linked, while the separate layout program called the real symbol. |
| 10 interpreter subset | `D/style.md:444–449`, `D/reference.md:1601–1606`; `run --check` exited 98 at the filesystem operation, as documented. Native builds tested the actual calls. |

### Submission-only observations (non-Grail)

- **HTTP:** `http.log` also records two explicitly non-gating requests. A transfer-encoded chunked request was closed without a reply, and `HEAD /health` received the catch-all 404 with `not found` bytes, not special HEAD body suppression. That is not full HTTP conformance. The trial specified the listed method/path behaviors, a catch-all body, close framing and graceful drain, not a general chunked request decoder or HEAD-specific semantics. These observations are not attributed to the runtime. The submission also caps headers at 65,536 bytes, has three-second reads and two-second writes, handles one request per connection, omits `100-continue`, strips the query without percent decoding and ends the accept loop on any error. The tested normal routes and in-flight work succeeded within those limits.
- **Codec:** permissive trailing bytes, nonzero-as-true decoding and a fixed Data record carrying `len` rather than a following payload were exercised. `TASK.md` does not define alternate malformed-boolean or trailing-data errors or a variable payload. No extra policy was imposed.
- **Tree and CLI:** fixed degree two, no deletion/persistence, whole-file loading and ignoring extra arguments are consistent with the briefs. No cross-platform, memory-exhaustion or all-schedules guarantee is inferred.

**Decision:** all delivery and integrity gates pass, but G1–G6 violate the zero-friction requirement. **NOT CLEAN**. Address source protection first; retest both output-operand patterns and all reduced cases on a new pin. No change was made to this pin.

## Appendix A · Evidence index

All file hashes below are SHA-256. Paths are relative to `$R`; full paths are retained in the manifests. The report digest is computed externally after publication, not embedded in itself.

```text
b4754779e9a8a06442f24363514c1279cfcdf824fb8fa78ae41c92506f3f2ba8  audit/input.sha256
b9b5cabb4f086e7846b83b2a22470bb262cfdbc52dde29c9525c7633edd30ae7  audit/public.sha256
52fa679c43adf4823bb7603901604ce55c37871a844bfaabe390905b7d73dd46  audit/handoff.sha256
beb9b7b05c9ceb5d25072c7904586f3fa06052e473b734169854d814154e8d68  audit/spawn.json
661068fd61af9ddd622d581c50f553adb6a9bddc65872bc36dddc0e6eee97e6a  audit/sessions.json
688f52f4338fb08c57df4006f1eb68596f06fc45c875093b839899af2332a009  audit/sessions.sha256
04e2f0816feaa4440475bb28fcba8cc1297a83f61dcab9b9e65e5959a5fd2550  audit/quality.json
5051cb8b4eda6a149f225025a2a2683487f03ff4f92c0722bbc0ca28c05831e1  audit/official.json
50afb049beaa01ce1c6b0b9012cc18d1f694aec0507601d1bb43caea15a568e6  audit/probes.sha256
```

**Frozen files, including the original C fixture**

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
798a60aa0b8c1f086f764095ab0cf0ed76f52ad6f5b5f2c207468be049b30e53  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
1ba092752c9d95598be6142756c80055975701d3f6ac5e91b2ebbe04c6fa4b39  work/generic_btree/main.grl
0837a93f833e8327307de95f40bdb038a29de2ea18ece084629b80fcf79eb1e5  work/http_server/main.grl
e6737184caf208f3db65ece18af8ff991c224cd36c626b3b26ffaac78e32e318  work/zero_alloc_codec/main.grl
```

**Staged task text**

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  tasks/zero_alloc_codec/TASK.md
```

**Public corpus** · `B/` = rendered chapters; `D/` = the eight permitted checkout documents.

```text
21fe0be0416ebb4d5db87d7ae6bef7dd632a7c87e06e94db3afcd72677844f83  D/composition-tables.md
773bf791c2a5a9481afd9450ff699529add71cab594967691c65a87bc64f4bc1  D/contracts-guide.md
7a6f4174b80d3cd3bf975d8844fc4b95b6a8298f466701c83775556b405cd625  D/defaults.md
7da7f845b78ba32d87389f4a423bea1813fcfdffe0cc84622410846dee97af8f  D/design-rules.md
1a788789e2a2fab420c92b30736ad58bda00a266d38367029bd5efdf29cb3d7f  D/ffi.md
4b8cb46c8f89914cfdf10ced6f2aa3e4a98148aebeb3987ea59801f0d1d98b90  D/packages.md
a2b01f14e0917c336c52545e5997dad996a5eb9fc1197e229c482bcd17a2c588  D/reference.md
e585c4a9aa8aa556919f701148a23b67d8a310fde998336f69812d06d0945fd7  D/style.md
74788b8be1778f02e0b18c0b54c0c421244374a2b4f3226b2926f912ae082f8b  B/bindings.md
056681ba9ef3ed20197be91aa1b60ca44187ea921ece5c9efb3928cee99d2a4e  B/bytes-and-text.md
e80137fd172cb3150ea427c2e0a84a7c573a6a1d8e2080c2fa86e109e5f33ff3  B/cheatsheet.md
d4dd3cf42f9b8d22bd9d2ac16e21c9c288e39a6064e5743012d0dcff5acc51b0  B/cleanup-and-boundaries.md
f39885103a729880f8f9dd44bfcb56a7f4cb98f958cafd565b70a23a1972bd06  B/closures.md
f4772319c4230eea307711f4fcdbb99bd7a5bb9b3619bef314fcae12046812e1  B/collections.md
ff7ac66e11a28141178d53b7067a7f9115868ff0e4738cef0d6f3c7a95dbd511  B/compile-time.md
bed02225db7316aafb0b7c3cf29fc582ff27444fb2844aff883af0161320dbcc  B/concurrency.md
14ea842d0b41e9dc16b65a835ac7b519d7ff240fb2b5b488f881400182e5c48b  B/control-flow.md
c43cea025bcf4d33ba48f1dcf71e664453e3fcdbb71d0ed7b3cca573e252b2da  B/enums-and-errors.md
3cba272ad22063a08cad6cf3c42defb73f64625f4e22a912f50c9d046d47c02a  B/ffi.md
24129b9f709bd1864966bfdad5073460710878ff99975a082dad6ffb6ea27a13  B/functions.md
5a7d22fe29c4fea98b8afcdf9511eaa57ac6e02c2e9894b687978c7a20f9a979  B/generics.md
c91f2ebf22f91213f63357b7390c0c94ae092f6ae1c493ae5647d745c4ad02d2  B/host-io.md
a2b620d0892366928940bca4f3db1112144313aad08fe6c0e1ad4bba4735e467  B/hot-reload.md
90c19b5d4b73209050123b70c7fb07bef23486b1b53e20c4293202c2591cff93  B/introduction.md
9cb1425cba477c7f53dd4c3f49f22bbb208111f9e554c6f2a374662631a3653e  B/iteration.md
1d17bb2312d9f311010c8d9ae9fcf8af2054fbfb89ad693c2ea1da5d16d126cb  B/methods.md
ad4c34c8edfba837d913481fccd05bc1df3ded926119f3d4a6f49df0109b94ce  B/modules.md
1a53469519fd52f2d368640000439fac73d2e200ca11cfbf7c466b3bc4c43a40  B/numbers.md
9e8c158c4b55b7f3ddac9bd749ad257f98962bf3fc29b7c79e1ef36deb888cea  B/ownership.md
51794bd217f4d5ec622da43a84d96d0571a189c95e3ffa6fef3a771c43c35233  B/packages.md
d93cdc2afc51ef22e4068335fd11306438d977d1c88db926fdefabc0eb59ea18  B/performance.md
1580878a5d3c9a041e94734fbe546c6d0e6ed5bf099728f0c94d7ba48f91f6f6  B/records-and-vectors.md
f35144c7239610144d39be9815d4cf3a94977390ce4d5859c1f425de6d9d41b9  B/refinements.md
736449b50986c16b4dd9651742711526cc7cc05305b128f83d3e28d19324a1bc  B/standard-library.md
e30f6f0ac2db0681f9aee24298e393a103d12c007dbb58109befcebc8fc8d6fe  B/views.md
```

## Appendix B · Verbatim tester handoffs

The fenced blocks are the complete final answers in launch order, without edits. The labels, hashes and delimiters are outside those answers. Commands here are historical records, not instructions to rerun destructive experiments.

### http_server · `01a2c293-65df-73c5-ae6c-aceb941f7d7b`

SHA-256 `735497721f32d7db5ba67ea0f60e8253974c05bf3c86ce3b7bb88e7d70dd6f9a` · 25,694 bytes

~~~~~~markdown
# HTTP server — handoff

**Completed successfully.** The standalone Grail server is implemented, formatted, clean-checking with warnings denied, compiled, and tested against real loopback TCP connections.

## 1. Deliverable

| Item | Result |
|---|---|
| Source | `/home/shulgin/grail/.work/p9-astra-t44/work/http_server/main.grl` |
| Size | 121 lines, 3,819 bytes |
| SHA-256 | `0837a93f833e8327307de95f40bdb038a29de2ea18ece084629b80fcf79eb1e5` |
| Formatting | PASS |
| Uncached compiler check | PASS, no warnings |
| Uncached native build | PASS |
| Integration tests | PASS, all seven groups |
| Graceful shutdown | PASS, including concurrent in-flight requests |
| Language-server diagnostics | Unavailable; separate issue documented below |

`main.grl` is the **only file** in the work directory. All binaries, compiler caches, intermediate versions, diagnostic reproductions and test scripts are under the supplied `$TMPDIR`. No supplied input was changed. No separate handoff file was written.

## 2. Implementation

The server uses the public `ip`, `socket` and `time` modules, with built-in structured concurrency. No external dependencies or handwritten FFI are needed.

| Requirement | Implementation | Result |
|---|---|---|
| Bind ephemeral loopback port | `ip::Ip::parse("127.0.0.1")`, `socket::bind(&addr, 0, false)` | PASS |
| Announce readiness | `println(f"LISTEN {listener.port()}")` | PASS, observable immediately through a pipe |
| `GET /health` | `200 OK`, `ok` | PASS |
| `GET /echo/<msg>` | `200 OK`, exact message bytes | PASS |
| `POST /shutdown` | `200 OK`, `bye` | PASS |
| Other routes | `404 Not Found`, `not found` | PASS |
| Response framing | HTTP/1.1, CRLF, byte-accurate `Content-Length`, `Connection: close` | PASS |
| Concurrent handling | One scoped task per accepted stream | PASS |
| Graceful shutdown | Non-consuming listener shutdown followed by scope drain | PASS |
| Linear cleanup | Deferred stream close and listener close after scope completion | PASS |

### Shutdown and ownership design

The central logic is at `main.grl:83–121`.

Each handler receives its stream by ownership and the listener by shared reference. It immediately registers:

```grail
defer stream.close().ignore();
```

The shutdown handler calls `listener.shutdown().ignore()` before sending `bye`. This wakes the pending `accept(0)` and refuses new connections without cancelling sibling handlers.

The outer scope is:

```grail
task_scope([&listener] |handlers| {
    while Ok(stream) := listener.accept(0) {
        handlers.spawn([move stream, &listener] || handle(stream, &listener));
    }
});
listener.close()?
```

The listener remains alive until the scope has finished waiting for every handler. It is then consumed exactly once.

The request reader also handles fragmented headers and drains declared request bodies. A three-second total read deadline prevents an idle or slowly transmitting client from indefinitely holding shutdown open. Response writes have a two-second timeout.

## 3. Commands and verification

All shell operations, file operations, compilation, test execution and diagnostic reproductions were performed through `borg.exec(..., host="archlinux")`, using the specified environment and `cd` prefix for every invocation.

Remote discovery was:

```python
borg.list_instances(query='archlinux')
```

The peer was online and reachable.

The exact prefix used was:

```bash
export H=/home/shulgin/grail/.work/gate4-5145f6364/checkout C=/home/shulgin/grail/.work/gate4-5145f6364/checkout/.work/native/e485fc907659a52d0762245f/grail B=/home/shulgin/grail/.work/p9-astra-t44/_book_rendered TASK=/home/shulgin/grail/.work/p9-astra-t44/tasks/http_server/TASK.md W=/home/shulgin/grail/.work/p9-astra-t44/work/http_server GRAIL_HOME=/home/shulgin/grail/.work/gate4-5145f6364/checkout SDL_AUDIODRIVER=dummy TMPDIR=/home/shulgin/grail/.work/p9-astra-t44/tmp/http_server GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t44/tmp/http_server/cache PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
export TMP="$TMPDIR" TEMP="$TMPDIR"
cd "$W" || exit 1
```

### Initial inspection

```bash
nl -ba "$TASK"
ls -la "$W" "$TMPDIR"
wc -l "$B"/*.md "$H"/docs/{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md
"$C" --help
```

Both the work directory and scratch directory started empty.

### Development checks

```bash
"$C" check main.grl --deny-warnings
```

The first attempt encountered E0008, documented in section 5. After correcting that borrow:

```text
    Checking [18/18] main
    Finished check in 0.10s (17 cached, 1 checked)
ok
```

Then:

```bash
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
```

The formatter wrapped one long formatter call. No semantic change was necessary.

Compiler output:

```text
formatted main.grl
   Compiling [10/18] clone
   Compiling [11/18] vecs
   Compiling [12/18] strings
   Compiling [13/18] hash
   Compiling [14/18] io
   Compiling [15/18] time
   Compiling [16/18] ip
   Compiling [17/18] socket
   Compiling [18/18] main
     Linking /home/shulgin/grail/.work/p9-astra-t44/tmp/http_server/server (18 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t44/tmp/http_server/server in 1.04s (9 cached, 9 compiled)
```

### Final clean verification

Exact commands:

```bash
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/server-final"
python3 "$TMPDIR/test.py" server-final basic fragments concurrency lifetime disconnects simultaneous idle
ls -la "$W"
sha256sum main.grl
```

Result: **exit 0**.

Final compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t44/tmp/http_server/server-final
    Finished /home/shulgin/grail/.work/p9-astra-t44/tmp/http_server/server-final in 1.94s (1 compiled)
```

No warnings or errors.

## 4. Integration tests

The reusable test harness is retained at:

```text
/home/shulgin/grail/.work/p9-astra-t44/tmp/http_server/test.py
```

It uses Python's standard-library subprocess and socket facilities solely as an external client and test harness. The actual server is entirely Grail.

The harness starts a fresh server process for each group, captures stdout and stderr, parses the announced ephemeral port, connects to `127.0.0.1`, examines the raw HTTP responses, checks EOF, and verifies a successful process exit with no additional stdout or stderr.

### Test coverage

| Group | Cases | Result |
|---|---|---|
| `basic` | Health; seven echo cases including empty, escaped, multibyte, nested path and 48,000-byte messages; seven missing/wrong-method routes | PASS |
| `basic` shutdown | Partially transmit an echo request, issue health and shutdown separately, verify new connection refused, finish the previous echo | PASS |
| `fragments` | Split request at six positions, including within the final CRLF delimiter | PASS |
| `fragments` boundaries | Total request-header lengths 8,193, 8,194, 8,195 and 65,536 bytes | PASS |
| `fragments` body | 94,500-byte shutdown body with mixed-case `Content-Length`, hold last byte back while serving health | PASS |
| `concurrency` | 180 echo requests over 24 client threads while 24 other clients hold incomplete requests | PASS |
| `concurrency` drain | Complete all 24 older requests after shutdown has been acknowledged | PASS |
| `lifetime` | 250 incomplete connections interleaved with 250 successful health requests, server descriptor limit set to 64 | PASS |
| `disconnects` | 60 client resets, interspersed health checks, malformed/incomplete messages, invalid and duplicate lengths, normal half-close | PASS |
| `simultaneous` | Eight already-accepted shutdown requests completed together, all receive `bye` | PASS |
| `idle` | Idle and trickling clients remain connected during shutdown, then reach bounded timeout | PASS |

Every ordinary response check verifies the HTTP/1.1 status line, header terminator, expected content length, connection-close header, exact body bytes and eventual socket EOF.

### Exact test invocations during development

```bash
python3 "$TMPDIR/test.py" server basic
python3 "$TMPDIR/test.py" server fragments concurrency lifetime idle
python3 "$TMPDIR/test.py" server disconnects simultaneous
```

All passed.

### Final uncached-build test output

```text
LISTEN 35883
b'HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok'
health + 7 echo + 7 misses including wrong verbs OK
b'HTTP/1.1 200 OK\r\nContent-Length: 7\r\nConnection: close\r\n\r\ndrained'
concurrent health, shutdown, refused new connection, drained old OK
clean exit 0
LISTEN 37777
fragmentation + header boundaries OK
fragmented 94500 byte POST, health before final byte, shutdown OK
clean exit 0
LISTEN 39315
180 echo (24 threads) alongside 24 slow readers: 0.031 seconds
all 24 old connections completed after shutdown
clean exit 0
LISTEN 35603
250 EOFs interleaved with 250 health probes; server RLIMIT_NOFILE=64 OK
clean exit 0
LISTEN 35879
60 client resets, interspersed health OK
malformed, incomplete headers/body, invalid or duplicate lengths dropped OK
normal client half-close OK
clean exit 0
LISTEN 44501
8 overlapping shutdown requests OK
clean exit 0
LISTEN 35743
idle and trickling peers closed, shutdown after 3.003 seconds
clean exit 0
```

The first development concurrency run completed the 180 requests in 0.028 seconds. These timings are observations, not controlled performance benchmarks.

The low-descriptor-limit test is useful evidence against a per-connection descriptor leak, in addition to the compiler's linear-handle checking. I did not perform separate operating-system descriptor instrumentation or heap-leak profiling.

## 5. Complete friction report

### F1 — A named slice's final length read conflicts with mutation

**Primary category: limitation.** Reproduced independently. Resolved in the deliverable.

This was the only compilation failure encountered while implementing the actual server.

The original request reader contained:

```grail
(line, fields) := head[..end].split_once(b"\r\n")?;
length := content_length(fields)?;
received := head.len() - end;
head.truncate(line.len());
```

I expected the scalar length to be evaluated before the modification began. Instead:

```bash
"$C" check main.grl --deny-warnings
```

produced:

```text
error[E0008]: mutation conflicts with live borrow
  --> main.grl:61:13
   |
58 |             (line, fields) := head[..end].split_once(b"\r\n")?;
   |                                          - `line` borrows `head` here
...
61 |             head.truncate(line.len());
   |             ^^^^
   |
   = help: finish using `line` before you modify `head`, or borrow it again afterwards

    Checking [10/18] clone
    Checking [11/18] vecs
    Checking [12/18] strings
    Checking [13/18] hash
    Checking [14/18] ip
    Checking [15/18] io
    Checking [16/18] socket
    Checking [17/18] time
    Checking [18/18] main
      Failed main in 0.13s
```

Exit 1.

I fixed it by explicitly finishing the read before the truncation:

```grail
line_len := line.len();
head.truncate(line_len);
```

Exact edit:

```bash
sed -i 's/head\.truncate(line\.len());/line_len := line.len();\n            head.truncate(line_len);/' main.grl
```

#### Minimal reproduction

Retained as `$TMPDIR/borrow.grl`:

```grail
fn main() {
    mut head := []u8[65, 66];
    line := head[..1];
    head.truncate(line.len());
}
```

Command:

```bash
"$C" check "$TMPDIR/borrow.grl" --deny-warnings
```

Output:

```text
error[E0008]: mutation conflicts with live borrow
 --> /home/shulgin/grail/.work/p9-astra-t44/tmp/http_server/borrow.grl:4:5
  |
3 |     line := head[..1];
  |                     - `line` borrows `head` here
4 |     head.truncate(line.len());
  |     ^^^^
  |
  = help: finish using `line` before you modify `head`, or borrow it again afterwards

    Checking [4/4] main
      Failed main in 0.01s
```

#### Differential checks

I compared four scratch programs:

| File | Relevant spelling | Exit |
|---|---|---:|
| `borrow.grl` | `line := head[..1]; head.truncate(line.len());` | 1 |
| `direct.grl` | `head.truncate(head.len() - 1);` | 0 |
| `inline.grl` | `head.truncate(head[..1].len());` | 0 |
| `saved.grl` | `line := head[..1]; n := line.len(); head.truncate(n);` | 0 |

Exact checking loop:

```bash
for name in borrow direct inline saved; do
  cat "$TMPDIR/$name.grl"
  "$C" check "$TMPDIR/$name.grl" --deny-warnings >"$TMPDIR/$name.log" 2>&1
  result=$?
  cat "$TMPDIR/$name.log"
  echo "$name: $result"
done
```

All three successful variants printed:

```text
    Checking [4/4] main
    Finished check in 0.01s (3 cached, 1 checked)
ok
```

**Public references:**

- `$B/ownership.md:52–56` — borrow lifetime through last use.
- `$B/ownership.md:95–100` — conservative last-use analysis.
- `$B/ownership.md:107–129` — argument evaluation and two-phase mutable borrowing, including `v.push(v.len())`.
- `$B/introduction.md:112` — two-phase borrow example.
- `$H/docs/reference.md:837–845` — aliasing rules and per-path loan lifetimes.
- `$H/docs/style.md:238–252` — loan ending and reading bounds during a mutating operation.

**Assessment:** The named-slice spelling is unexpectedly more restrictive than the equivalent inline slice. The documentation explains two-phase reads and also acknowledges conservative analysis, but I did not find an explicit explanation of this distinction. I classify it as a borrow-checker limitation rather than asserting a confirmed compiler bug.

The diagnostic did identify both the borrow and the conflicting operation correctly. A suggestion to save the scalar length first would have made it even easier for a newcomer.

---

### F2 — Style guide demonstrates an unavailable option fallback method

**Primary category: doc.** Verified with a scratch compiler check.

While deciding how to remove the query component of a target, I noticed that the style guide uses `.unwrap_or(...)`, whereas the language's fallback spelling elsewhere is `??`.

- `$H/docs/style.md:38`:

  ```grail
  trimmed := request.headers().get("content-type").unwrap_or("text/plain").split(";").first().trim();
  ```

- `$H/docs/style.md:42–48` repeats `.unwrap_or("text/plain")` in the formatted example.

I tested the analogous option fallback for the server's target parsing.

`$TMPDIR/fallback.grl`:

```grail
fn main() {
    target := b"/health";
    end := target.find(b"?").unwrap_or(target.len());
    println(f"{end}");
}
```

Command:

```bash
"$C" check "$TMPDIR/fallback.grl" --deny-warnings
```

Output:

```text
error[E0002]: `u64?` has no method `unwrap_or`
 --> /home/shulgin/grail/.work/p9-astra-t44/tmp/http_server/fallback.grl:3:30
  |
3 |     end := target.find(b"?").unwrap_or(target.len());
  |                              ^^^^^^^^^

    Checking [13/13] main
      Failed main in 0.17s
```

Exit 1.

The delivered code already uses the supported spelling:

```grail
path := target[..target.find(b"?") ?? target.len()];
```

**Public references:**

- `$H/docs/style.md:38,45` — confusing example.
- `$H/docs/style.md:143–144` — supported `??` fallback.
- `$H/docs/defaults.md:16` — default absence handling.
- `$B/enums-and-errors.md:76–78,347–353` — fallback and option combinators.
- `$H/docs/reference.md:1005–1011` — propagation and coalescing.

**Assessment:** The style example strongly suggests an option method which is not available on the built-in optional type tested here. A hypothetical custom header object could implement such a method, so the complete example is not independently falsified, but it is misleading as a general idiom. The compiler's E0002 itself is accurate.

---

### F3 — Language-server command unavailable in the supplied environment

**Primary category: limitation.** Environment/tool availability, not a server-source failure.

`"$C" --help` advertised:

```text
grail lsp                         start the Grail language server on stdio
```

I attempted an additional diagnostics pass with a scratch LSP client:

```bash
python3 "$TMPDIR/lsp.py"
```

The script invokes the permitted compiler executable with argument `lsp`, using only the supplied workspace as its root and `main.grl` as the document.

Output:

```text
lsp exit 127
```

Compiler stderr:

```text
grail lsp: could not start `grail-lsp` (install with `just install`, set `GRAIL_LSP`, or run `bun tools/lsp.mjs`)
```

The wrapper script printed the subprocess exit status but itself exited 0; **the LSP subprocess failed with 127**.

I did not install anything, change configuration, or follow the diagnostic's suggested implementation paths. The documented native compiler check was available and passed, including the final uncached check with warnings denied.

---

### F4 — Choosing the correct networking API

**Primary category: none.** Initial newcomer uncertainty, resolved by good documentation.

The initial search found both `net` and `socket`, as well as `authority::Net`. I needed to determine which one had loopback binding, ephemeral port reporting, timeout-bearing reads and graceful shutdown.

The answer was explicit in:

- `$B/standard-library.md:77–89`
- `$B/standard-library.md:98–118`
- `$H/docs/reference.md:888–894,1434–1453`

The public materials identify `socket` as the preferred API and explain why the older `net` API is inappropriate for this server. I encountered no compiler failure here. No documentation defect to report.

---

### F5 — Shutdown mechanism and sharing a linear listener

**Primary category: none.** Design uncertainty resolved by an unusually relevant public example.

Initially there were several plausible designs: an atomic stop flag, a channel, cancelling the accepting task, or directly shutting down the listener. I was especially concerned that cancelling the entire scope would interrupt in-flight writes, or that a handler could not safely borrow a linear listener.

The concurrency chapter directly addressed this:

- `$B/concurrency.md:440–447` — dropped task handles versus scope joining.
- `$B/concurrency.md:462–487` — direct listener shutdown and nearly the exact necessary ownership pattern.
- `$B/concurrency.md:520–530` — handler timeouts and shared-capture restrictions.
- `$H/docs/reference.md:1364–1373,1416–1425` — scoped task capture and cancellation.
- `$B/standard-library.md:114–118,128–135` — shutdown wakes accept but does not release the descriptor.

The documented pattern compiled and worked as advertised. In particular, the distinction between `shutdown()` and `close()` was clear enough to implement correctly without trial-and-error.

---

### F6 — Read timeout versus an overall request deadline

**Primary category: none.** Application-design issue, not a Grail defect.

A per-call read timeout alone would let a trickling client repeatedly reset its wait and hold shutdown open. The public socket and time material provided sufficient APIs to avoid that.

References:

- `$B/standard-library.md:91–96,124–135,245–264`
- `$B/concurrency.md:520–522,565–574`
- `$H/docs/reference.md:1445–1453`

I used `time::now()` and `elapsed_ms()` to calculate the remaining read budget on each call. The idle/trickling test subsequently finished in 3.003 seconds.

I also noticed the important documented distinction that timeout zero means **infinite wait**, not immediate expiry. The code checks for elapsed deadline before subtraction.

---

### F7 — Byte-oriented request parsing and formatting

**Primary category: none.** Initial API discovery, resolved by public material.

The server needs to echo byte-exact messages while emitting textual HTTP headers. I had to distinguish borrowed byte views, owned byte vectors and validated text, particularly for message length, fragment accumulation and formatting.

The useful sections were:

- `$B/bytes-and-text.md:26–49` — byte views, text and appending slices.
- `$B/bytes-and-text.md:136–151` — `split_once`, `strip_prefix`, `find` and other byte operations.
- `$B/bytes-and-text.md:204–210` — borrowed pieces and lifetime implications.
- `$B/bytes-and-text.md:226–233` — byte-oriented `write_fmt`.
- `$B/records-and-vectors.md:56–71` — `truncate` and `append`.
- `$H/docs/reference.md:209–223` — exact byte-method signatures.

The solution formats headers into an owned `[]u8` and appends the body as a byte slice. The multibyte and long-echo tests passed. No Grail issue here beyond the separate borrow limitation in F1.

---

### F8 — Flushing the readiness announcement

**Primary category: none.** Potential uncertainty explicitly resolved by documentation.

I initially needed to determine whether `println` required an explicit stdout flush for a subprocess-based test.

`$B/standard-library.md:434–441` explicitly says printing uses unbuffered `write(2)` and no explicit flush is needed. The test harness observed the readiness line from a pipe before making any connection, on every server start.

---

### F9 — Formatter changed the header-writing call

**Primary category: none.** Expected formatter behavior.

`"$C" fmt main.grl` changed:

```grail
response.write_fmt(f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n");
```

to:

```grail
response.write_fmt(
    f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n"
);
```

References:

- `$H/docs/style.md:25,31–34`
- `$B/cheatsheet.md:168`

Subsequent `fmt --check` invocations passed.

---

### F10 — My command-wrapper escaping warning

**Primary category: none.** My mistake, unrelated to Grail.

One documentation-search invocation embedded a regular expression containing `\.` in a non-raw Python command string. The command-passing runtime emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The remote search succeeded with exit 0. I used raw command strings for subsequent regular-expression and source-containing commands.

In the same search construction, I caught an initially included `style` chapter name and removed it before execution; the style guide is in the permitted named docs rather than the rendered chapter set. No missing-file access resulted.

---

### F11 — My progress-tracking update used a duplicate item ID

**Primary category: none.** My bookkeeping mistake, unrelated to Grail or the remote files.

One completion-status update accidentally repeated a plan item identifier. Its response was:

```text
borg_sdk.BorgError: plan update refused (stale revision, unknown or duplicate item id, or content over 500 characters)
```

I corrected the identifier and completed the status update. It did not affect the implementation, remote commands, test results or delivered files.

## 6. Limitations and untested behavior

The implementation satisfies the requested route and shutdown behavior in the tests above. It is intentionally a small standalone server, not a comprehensive HTTP implementation.

- **Request-header limit:** 65,536 bytes including the header delimiter.
- **Read deadline:** Three seconds total per request, including a declared body. Clients exceeding that deadline are closed.
- **Write deadline:** Two seconds per response. A peer that stops reading indefinitely cannot hold the server open forever.
- **One request per connection:** No persistent connections or pipelining, consistent with the required `Connection: close`.
- **Request bodies:** Supports ordinary `Content-Length` bodies. It rejects transfer-encoded requests rather than implementing chunked decoding. `Expect: 100-continue` is not implemented.
- **Malformed requests:** Incomplete messages, invalid lengths and duplicate lengths can be closed without a separately formatted HTTP error response. Valid unknown routes receive the required 404.
- **Echo interpretation:** The path suffix is echoed as received, without percent decoding; the query component is excluded. Empty suffixes and additional slashes are supported.
- **Protocol scope:** No special HEAD semantics, exhaustive header validation, TLS, or full HTTP conformance testing.
- **Accept errors:** The direct public-example accept loop terminates on any accept error. It does not distinguish an unexpected persistent listener failure from the normal listener-shutdown error.
- **Resource guarantees:** The linear checker, explicit cleanup structure, successful process exits and low-descriptor-limit test provide positive evidence. They are not exhaustive proofs against every resource-exhaustion or runtime failure scenario.
- **Platforms:** Tested only with the supplied native executable on the specified `archlinux` host.
- **Editor diagnostics:** Not established because the optional LSP executable was unavailable. Native compiler verification succeeded.

## 7. Overall newcomer assessment

The public socket and concurrency chapters were sufficient to solve the task without inspecting implementation sources. Their concrete shutdown, ownership and timeout examples were particularly valuable.

The main technical friction was the narrower-than-expected handling of a named slice's final read inside a mutating method call. The separate `.unwrap_or` style-guide example is also worth correcting or qualifying.

I found **no confirmed compiler crash, runtime abort, failed socket-library behavior, or unresolved build failure** in the delivered solution. All seven integration groups passed against the final uncached native build.
~~~~~~

### generic_btree · `01a2c293-6608-70e1-8e17-a7ec76d4624e`

SHA-256 `cc3e3550e4c98dc0c9d99b4223d1ca237156f98c85c7298010622db090dd17c1` · 18,326 bytes

~~~~~~markdown
## Result: PASS

Delivered the standalone, formatted Grail program at:

`/home/shulgin/grail/.work/p9-astra-t44/work/generic_btree/main.grl`

The work directory contains **only `main.grl`** (196 lines, 5,349 bytes). All build products, additional tests, recovery copies and scratch scripts are in the designated `$TMPDIR`. No supplied inputs were modified.

Both development and release builds exited **0**, produced zero bytes of stderr, and printed exactly:

```text
OK u64=50 str=10 sorted=true
```

The output was compared byte-for-byte, including the terminating newline.

## 1. Implementation

| Requirement | Result | Source lines |
|---|---|---|
| Generic `BTree<K: order::Ord, V>` | Implemented | 91–126 |
| Genuine balanced B-tree | Minimum degree 2, order 4 | 4–89 |
| `new()` and `len(&self) -> u64` | Implemented | 97–103 |
| `insert(&mut self, key: K, value: V) -> V?` | Implemented, including old-value ownership transfer | 61–75, 109–121 |
| `get(&self, key: &K) -> (&V)?` | Implemented without cloning | 36–45, 105–107 |
| In-order traversal | Borrowing callback receiving `&K` and `&V` | 77–88, 123–125 |
| Natural generic comparisons | `<` and `==`, no manual interface calls | 25–34 |
| Required numeric-key tests | Passed | 136–162 |
| Required string-key tests | Passed | 164–194 |
| Exact output | Passed | 195 |

Entries own their keys and values. Nodes recursively own vectors of children. Insertion descends to the appropriate leaf, then splits overflowing nodes on the way back up, promoting the upper median. Root splitting increases all leaf depths together. An overwrite uses `mem::replace`, returning the previous value without changing the tree's size.

The implementation does not wrap an existing map, require `Copy` or `Clone` bounds on the tree's type parameters, or use unsafe code.

The delivered source SHA-256 is:

```text
1ba092752c9d95598be6142756c80055975701d3f6ac5e91b2ebbe04c6fa4b39
```

## 2. Verification and exact commands

All shell operations used the supplied environment and `cd "$W" || exit 1` prefix on `archlinux`. Commands below omit that repeated prefix.

### Formatting and checking

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" check main.grl --diagnostics-json "$TMPDIR/diagnostics.jsonl" --deny-warnings
test ! -s "$TMPDIR/diagnostics.jsonl"
```

The formatter printed:

```text
formatted main.grl
```

The format check succeeded silently. The uncached compiler check printed:

```text
ok
```

No warnings or errors. The diagnostics file was zero bytes.

The first complete implementation also passed its first Grail check, before the subsequent test-quality refinement.

### Development and release builds

```sh
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/tree"
"$C" build main.grl --deny-warnings --release --lto=off -o "$TMPDIR/release"

printf '%s\n' 'OK u64=50 str=10 sorted=true' > "$TMPDIR/expected"

for exe in tree release; do
    "$TMPDIR/$exe" > "$TMPDIR/$exe.out" 2> "$TMPDIR/$exe.err"
    printf '%s exit=%s\n' "$exe" "$?"
    cat "$TMPDIR/$exe.out"
    test ! -s "$TMPDIR/$exe.err"
    cmp "$TMPDIR/expected" "$TMPDIR/$exe.out"
done

wc -c "$TMPDIR/expected" "$TMPDIR/"{tree,release}.{out,err}
```

Final execution output:

```text
tree exit=0
OK u64=50 str=10 sorted=true
release exit=0
OK u64=50 str=10 sorted=true
29 /home/shulgin/grail/.work/p9-astra-t44/tmp/generic_btree/expected
29 /home/shulgin/grail/.work/p9-astra-t44/tmp/generic_btree/tree.out
 0 /home/shulgin/grail/.work/p9-astra-t44/tmp/generic_btree/tree.err
29 /home/shulgin/grail/.work/p9-astra-t44/tmp/generic_btree/release.out
 0 /home/shulgin/grail/.work/p9-astra-t44/tmp/generic_btree/release.err
87 total
```

The first release compilation completed with:

```text
Finished /home/shulgin/grail/.work/p9-astra-t44/tmp/generic_btree/release in 2.82s (0 cached, 13 compiled)
```

The final development compilation completed with:

```text
Finished /home/shulgin/grail/.work/p9-astra-t44/tmp/generic_btree/tree in 0.71s (1 compiled)
```

### Required in-program tests

The numeric-key instance:

- Inserts all 50 keys using `(i * 37 + 13) % 50` for `i` in `0..50`.
- Checks that fresh inserts return `None`.
- Overwrites keys `0`, `10`, `20`, `30`, and `40`, extracting and checking each old string.
- Checks that length remains 50.
- Verifies all 50 lookups against independently calculated expected strings.
- Checks a missing key.
- Traverses in order, asserting that successive keys are exactly `0` through `49`, that their values are correct, and that exactly 50 entries were visited.

The string-key instance:

- Inserts `fig`, `lime`, `kiwi`, `plum`, `pear`, `date`, `grape`, `apple`, `melon`, and `berry` in that order.
- Checks every fresh insert and all ten lookups.
- Checks the key/value association during traversal.
- Checks strict lexical ordering of adjacent visited keys and the traversal count.

### Additional scratch testing

I wrote two independent test bodies in `$TMPDIR`, retaining the actual delivered tree implementation.

The exact command sequence used in final verification was:

```sh
for case in stress floats; do
    sed '/^fn expected_value(/,$d' main.grl > "$TMPDIR/$case.grl"
    cat "$TMPDIR/$case.body" >> "$TMPDIR/$case.grl"
    (
        cd "$TMPDIR" &&
        "$C" fmt --check "$case.grl" &&
        "$C" check "$case.grl" --deny-warnings &&
        "$C" build "$case.grl" --deny-warnings -o "$TMPDIR/$case" &&
        "$TMPDIR/$case"
    )
done
```

Results:

```text
ok
step=1 n=1009 height=6
step=1008 n=1009 height=9
step=37 n=1009 height=6
owned text OK
ok
floats OK
```

The stress test exercised three separate trees containing 1,009 even-numbered keys each:

| Insertion order | Formula parameters `(step, start)` | Final height |
|---|---|---:|
| Ascending | `(1, 0)` | 6 |
| Descending | `(1008, 1008)` | 9 |
| Permuted | `(37, 13)` | 6 |

The key formula was `2 * ((step * i + start) % 1009)`.

After **every insertion**, a recursive structural check verified maximum occupancy, minimum non-root occupancy, internal child count, and equal leaf depth. The test also checked empty-tree behavior, all intervening missing odd keys, overwriting every existing key, unchanged height and length after overwrites, and exact traversal order and values.

Additional instances tested:

- `BTree<string, string>` with empty strings, prefix-related strings, non-ASCII strings, and replacement of every value.
- `BTree<f64, u64>` with signed zero and two distinct NaN bit patterns. Verified replacement behavior and NaN-last traversal.

For convenience, the complete final verification script is retained in scratch and can be rerun with:

```sh
bash "$TMPDIR/verify.sh"
```

That script exited 0 after the final source restoration described below.

## 3. Friction and findings

### F1 — Destructive diagnostics-output handling on unsuccessful check

**Primary category: bug**

This was the most consequential issue encountered.

After the language-server attempt failed, I wanted compiler diagnostics in JSON form. I misinterpreted the following help entry:

```text
grail check --diagnostics-json FILE   diagnostics as JSON records, nothing printed
```

I ran:

```sh
"$C" check --diagnostics-json main.grl
```

**Do not run that command on valuable source.** The compiler treated `main.grl` as the diagnostics output destination, not the source input.

It reported:

```text
error: no grail.toml in . (or any parent directory)
```

Exit status was 1. My newly written `main.grl` was truncated to zero bytes.

I verified the truncation with the file size and hash:

```text
-rw-r--r-- 1 shulgin shulgin 0 Dec 29 16:17 main.grl
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  main.grl
```

I subsequently reproduced the behavior on a disposable file in scratch:

```sh
(
    cd "$TMPDIR"
    printf 'fn main() {}\n' > disposable.grl
    wc -c disposable.grl
    rc=0
    "$C" check --diagnostics-json disposable.grl || rc=$?
    printf 'exit=%s\n' "$rc"
    wc -c disposable.grl
)
```

Exact output:

```text
13 disposable.grl
error: no grail.toml in . (or any parent directory)
exit=1
0 disposable.grl
```

**Why I classify this as a bug:** I supplied the wrong argument, and accept responsibility for that mistake. However, the compiler destructively modifies an existing file even when it cannot establish a valid input or project to check. The output modification occurs on a failed operation without a warning about overwriting the file. The disposable reproduction confirms it was not a problem with the B-tree source.

A safer behavior would validate the input/project first and avoid silently truncating a Grail source file in this failure case.

**Public references:** `docs/reference.md:1781–1782`; rendered `modules.md:277–283`.

**Correct invocation:**

```sh
"$C" check main.grl --diagnostics-json "$TMPDIR/diagnostics.jsonl" --deny-warnings
```

**Recovery:** I had retained my initial formatted implementation in scratch. I restored it and reapplied the same refinement:

```sh
cp "$TMPDIR/initial_formatted.grl" main.grl
python3 "$TMPDIR/refine.py"
"$C" fmt main.grl
cp main.grl "$TMPDIR/final.grl"
```

I checked that the restored implementation matched the tree used in the independent stress tests:

```sh
sed '/^fn expected_value(/,$d' main.grl |
    cmp - <(sed '/^fn height(/,$d' "$TMPDIR/stress.grl")
```

That comparison succeeded. I repeated formatting, uncached type checking, native and release builds and execution, byte comparisons, structural tests and float tests successfully. The final script also checked the delivered file against the recovery copy before and after the tests.

No supplied input was involved in the truncation.

### F2 — Ambiguous description of `--diagnostics-json FILE`

**Primary category: doc**

Related to F1, but a separate documentation problem.

The command:

```sh
"$C" --help
```

includes both:

```text
grail check [FILE.grl] [--json] [--no-cache] [--deny-warnings]   type-check without building
grail check --diagnostics-json FILE   diagnostics as JSON records, nothing printed
```

The second line is particularly easy to read as a complete invocation for checking a single file. It does not label `FILE` as an output file.

`docs/reference.md:1782` lists `grail check [FILE] [flags]` and `--diagnostics-json FILE`, which makes the intended distinction somewhat easier to infer, but still does not specify output versus input in the flag's placeholder. Rendered `modules.md:277–283` discusses the diagnostics facility without providing a standalone-file invocation.

An explicit example would have prevented my mistake:

```text
grail check INPUT.grl --diagnostics-json OUTPUT.jsonl
```

I would also explicitly state that the output destination is overwritten.

### F3 — Language-server helper unavailable

**Primary category: limitation**

I attempted an additional language-server diagnostic pass using a scratch Python client that sends standard initialization, document-open, shutdown and exit messages to the supplied executable's `lsp` command.

Exact invocation:

```sh
python3 "$TMPDIR/diagnose.py"
```

The script invokes `"$C" lsp`. The compiler reported:

```text
grail lsp: could not start `grail-lsp` (install with `just install`, set `GRAIL_LSP`, or run `bun tools/lsp.mjs`)
```

The underlying executable exited 127, and the Python subprocess client reported `CalledProcessError`.

**Public reference:** `docs/reference.md:1787`, which lists `grail lsp` and names `grail-lsp`.

I did not follow the implementation path, inspect additional checkout files, install anything, or change configuration. Compiler checking and its JSON diagnostics were used instead.

This is a tooling availability limitation of the permitted setup, not evidence that the program fails checking.

### F4 — Generic comparison semantics, particularly NaN

**Primary category: none**

Initially I needed to determine whether `K: order::Ord` actually supplied `==` as well as comparison operators and whether comparing owned generic fields would accidentally require a `Copy` bound.

Rendered `generics.md:235–248` directly answered both questions:

- Operators borrow their operands.
- `order::Ord` extends `ops::Eq`.
- Generic fields and references can be compared naturally.
- Floating-point equality and ordering differ for NaN.

The first implementation using natural generic operators compiled successfully. The search code also accounts for total-order equivalence after the first `<` comparison has failed:

```grl
return (i, entry.key == key || !(key < entry.key));
```

The supplemental float test confirmed this behavior.

No manual `ops::Eq::eq`, `order::less`, or additional generic bound was needed. This was a useful documented distinction rather than a defect.

### F5 — Recursive nodes and ownership during splitting

**Primary category: none**

I initially considered whether the recursive type required boxed children and how to move entries between nodes without cloning generic owners.

The public documentation resolved this:

- Rendered `records-and-vectors.md:35–45` explicitly explains `children: []Node<K, V>` as sufficient indirection.
- `records-and-vectors.md:58–76` documents indexed insertion, removal, and `split_off`.
- `records-and-vectors.md:99–129` explains borrowed indexed places and mutation.
- `ownership.md:215–229` documents `mem::replace`.
- `docs/reference.md:182–184` confirms the relevant vector operations.

These operations worked directly. Splitting moves entries and child nodes; it does not clone them. No compiler rejection or workaround was required.

### F6 — Traversal callback ownership

**Primary category: none**

I considered returning a vector of borrowed keys, then chose a callback traversal so that walking the tree does not allocate a result vector.

The potential difficulty was forwarding the same mutable callback recursively without moving it at the first recursive call.

Rendered `closures.md:221–232` directly describes the required signature pattern. `docs/reference.md:755–761` and `docs/style.md:321–325` corroborate it.

The outer method takes:

```grl
fn in_order(&self, mut visit: FnMut(&K, &V))
```

The recursive method takes:

```grl
fn walk(&self, visit: &mut FnMut(&K, &V))
```

The documented direct forwarding worked. No workaround was needed.

### F7 — Generic construction and borrowed lookup results

**Primary category: none**

I checked in advance how to spell a generic type's associated constructor and whether the borrowed result of `get` would require explicitly named lifetimes given its two reference parameters.

Relevant public references:

- Rendered `generics.md:72–80`: type arguments precede `::new()` and generic construction does not infer from later uses.
- Rendered `methods.md:48–55`: implicit receiver borrowing and output lifetime behavior.
- Rendered `ownership.md:233–251`: an elided method output follows the receiver's lifetime.
- `docs/reference.md:650–656, 848–854`.

The requested `get(&self, key: &K) -> (&V)?` compiled as written. Explicit generic constructors, including `Node<K, V>::empty()`, also worked directly.

### F8 — Two command-wrapper mistakes

**Primary category: none**

Both were my own quoting mistakes in the command-passing wrapper, not Grail compiler failures.

1. An early documentation-search command used a non-raw Python string containing regular-expression backslashes. It still completed, but the wrapper emitted:

   ```text
   SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
   ```

   I used raw command strings afterward.

2. A later source-refinement command accidentally nested matching triple-quoted strings. The command wrapper rejected it before invoking the remote shell:

   ```text
   SyntaxError: closing parenthesis ')' does not match opening parenthesis '{' on line 13
   ```

   I changed the outer quoting delimiter and reran the command successfully. No source was modified by the rejected command.

### F9 — Initial traversal test was unnecessarily dependent on lookup

**Primary category: none**

My first working version checked the numeric traversal's values against `numbers.get(key)`. It passed, but that rechecked data through another method of the implementation under test.

I replaced it with a separate `expected_value(key)` calculation shared by the lookup and traversal assertions. This removes the redundant lookups and makes the traversal-value check independent of `get`.

I also clarified an initial source comment saying `1..3 entries`, since Grail's range notation excludes its upper endpoint; the final comment says `1 to 3 entries`.

These were test-quality and clarity improvements, not compiler issues.

## 4. Newcomer assessment and limitations

The actual Grail implementation was straightforward using the permitted public materials. In particular, the generic operator, recursive vector, constructor inference, ownership and recursive callback documentation contained unusually relevant examples for this exact task. **I encountered no Grail parsing, typing, borrow-checking, specialization, formatting, native execution or release execution failure attributable to the tree implementation.**

The significant problem was the diagnostics-output command's destructive behavior following my incorrect invocation. The separate language-server executable was also unavailable.

Remaining scope limitations:

- The implemented minimum degree is fixed at 2; runtime-selected degree was not requested.
- No deletion, persistence, concurrent mutation or iterator object is provided; none was requested.
- The additional structural and floating-point tests were run using the native development build. The required program was verified in both development and release configurations.
- I did not perform cross-platform, memory-instrumentation or external language-server verification.
- The structural tests are empirical evidence, not a formal proof.

**Final state:** the requested program is present, formatted, warning-free under uncached compiler checking, independently exercised, and produces the required exact stdout with exit status 0.
~~~~~~

### zero_alloc_codec · `01a2c293-6621-7cbb-b240-4379162799d0`

SHA-256 `d2b11dd7345a3ab818ea2ee18acbf8aa42ee19d7e4d6d14919f4ba12d00047a7` · 15,834 bytes

~~~~~~markdown
## Result: PASS

Delivered the standalone, formatted Grail program at:

`/home/shulgin/grail/.work/p9-astra-t44/work/zero_alloc_codec/main.grl`

The work directory contains only `main.grl` (120 lines, 3,348 bytes). All test sources, executables, compiler cache and captured output are in the designated scratch directory. No supplied inputs were modified.

**Development build, release build and checking interpreter all exited 0**, produced empty stderr and emitted exactly 24 bytes of stdout, including the final newline:

```text
OK roundtrip=3 errors=4
```

## Implementation

| Requirement | Implementation | Result |
|---|---|---|
| Typed `Kind` with checked conversion | Lines 1–5, 62–63 | Pass |
| `Packet` with positional and named-field variants | Lines 7–12 | Pass |
| `CodecErr` with payload-bearing `BadKind` | Lines 14–19 | Pass |
| `$no_alloc fn encode` | Lines 26–56 | Pass |
| `$no_alloc fn decode` | Lines 58–83 | Pass |
| Stack `[64]u8` and all three round trips | Lines 85–91, 100–105 | Pass |
| Four required error cases | Lines 93–98, 107–114 | Pass |
| Exact stdout and successful exit | Lines 117–120 | Pass |

The wire layout is:

| Variant | Bytes | Contents |
|---|---:|---|
| Ping | 5 | `01` + big-endian `u32` |
| Data | 8 | `02` + big-endian `u32` + big-endian `u16` + `u8` |
| Ack | 6 | `03` + big-endian `u32` + boolean byte |

Encoding checks the complete required capacity before writing anything. Decoding validates the kind before checking the payload length, so a one-byte unknown kind correctly returns `BadKind` rather than `TooShort`.

The self-tests compare encoded bytes against independent byte-string literals before decoding, rather than relying solely on symmetric encode/decode behavior. `$derive(Eq)` checks structural equality of decoded packets and expected error values.

All six handwritten functions, including `main`, have `$no_alloc` annotations.

## Commands and verification

All remote commands used the exact environment and `cd "$W" || exit 1` prefix supplied in the request, through `borg.exec(..., host="archlinux")`. The commands below are the portions following that prefix.

### Formatting and checking

```sh
"$C" fmt main.grl && "$C" check main.grl --deny-warnings
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --report effects:main::main
"$C" check main.grl --deny-warnings --report effects
"$C" check main.grl --deny-warnings --strict-refinements
"$C" check main.grl --deny-warnings --strict-refinements --no-cache
```

First formatting/check output:

```text
formatted main.grl
ok
    Checking [4/7] bytes
    Checking [5/7] order
    Checking [6/7] ops
    Checking [7/7] main
    Finished check in 0.06s (3 cached, 4 checked)
```

The formatter check was silent and successful. The strict check also returned `ok`, including the final no-cache invocation. No Grail errors or warnings occurred.

### Allocation and effect evidence

The complete relevant output of `"$C" check main.grl --deny-warnings --report effects` was:

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::encode -> &[u8]::store_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::encode -> &[u8]::store_u16_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> T?::ok_or<main::Kind, main::CodecErr> (inferred, not declared) [5 callers]
  $no_alloc: main::decode -> &[u8]::load_u32_be (inferred, not declared) [5 callers]
  $no_alloc: main::decode -> &[u8]::load_u16_be (inferred, not declared) [5 callers]
published summaries: non-std modules (computed effects, format 31; 0 = absent, 1 = may happen; execution = hazard bitmask, nondeterministic = reason code)
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::check_decode_error: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via verify block-via rt_print_seq promises no_alloc
  main::Packet::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
  main::CodecErr::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
```

Both codec functions therefore have **`alloc 0` and `panic 0`**. Every reported function has `alloc 0`. The verification functions intentionally contain assertions and failure paths, explaining their `panic 1`.

### Native development build

```sh
set -e
"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
"$TMPDIR/codec" > "$TMPDIR/out" 2> "$TMPDIR/err" || {
    cat "$TMPDIR/err"
    exit 1
}
cat "$TMPDIR/out"
cmp "$TMPDIR/expected" "$TMPDIR/out"
test ! -s "$TMPDIR/err"
```

Compilation and linking succeeded, with the compiler reporting `0.23s (0 cached, 7 compiled)`. Both output checks passed.

### Release build and checking interpreter

```sh
set -e
"$C" build main.grl --release --strict-refinements --deny-warnings -o "$TMPDIR/codec-release"
"$TMPDIR/codec-release" > "$TMPDIR/release.out" 2> "$TMPDIR/release.err"
cmp "$TMPDIR/expected" "$TMPDIR/release.out"
test ! -s "$TMPDIR/release.err"
cat "$TMPDIR/release.out"

"$C" run main.grl --check > "$TMPDIR/checked.out" 2> "$TMPDIR/checked.err" || {
    cat "$TMPDIR/checked.err"
    exit 1
}
cat "$TMPDIR/checked.out" "$TMPDIR/checked.err"
cmp "$TMPDIR/expected" "$TMPDIR/checked.out"
```

Release compilation succeeded, reporting `1.45s (0 cached, 7 compiled)`.

Final output-size verification:

```sh
wc -c "$TMPDIR"/{out,err,release.out,release.err,checked.out,checked.err}
```

| Execution | stdout | stderr | Exit |
|---|---:|---:|---:|
| Native development | 24 bytes | 0 bytes | 0 |
| Native release | 24 bytes | 0 bytes | 0 |
| Checking interpreter | 24 bytes | 0 bytes | 0 |

All three `cmp` comparisons succeeded.

## Test coverage

### Required in-program tests

| Test | Expected wire bytes or result | Result |
|---|---|---|
| `Ping(0x12345678)` | `01 12 34 56 78` | Pass |
| `Data { seq: 0x89ABCDEF, len: 0x0123, tag: 0xFF }` | `02 89 AB CD EF 01 23 FF` | Pass |
| `Ack { seq: 42, ok: true }` | `03 00 00 00 2A 01` | Pass |
| Empty input | `TooShort` | Pass |
| `63` | `BadKind(99)` | Pass |
| `02 00` | `TooShort` | Pass |
| Encode Ping into one byte | `BufferFull` | Pass |

Each successful case checks the returned byte count, exact byte contents and structural round-trip equality.

### Additional scratch-only boundary tests

I created a separate harness in `$TMPDIR/edges.grl`, copying the delivered definitions and verification functions but replacing `main`:

```sh
sed '/^\$no_alloc fn main()/,$d' main.grl > "$TMPDIR/edges.grl"
```

I appended a `$no_alloc` boundary-test helper and test entry point, then ran:

```sh
"$C" build "$TMPDIR/edges.grl" --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
```

Output:

```text
edges passed
```

This harness also reruns the original `verify()` and additionally tests:

- Ping with zero and maximum `u32`.
- Data with all-zero and maximum-width field values.
- Ack with `false` and `true`, and zero and maximum sequence numbers.
- Every truncated prefix shorter than each of those six valid packets.
- Every insufficient output capacity for those packets, including zero.
- Unchanged sentinel-filled storage following each `BufferFull` result.
- Exact-fit output slices and unchanged following sentinel bytes.
- Exact-length decoding and decoding with trailing bytes.
- Every undeclared `u8` kind, both as a one-byte input and as an eight-byte input, checking that the original invalid discriminant is preserved in `BadKind`.

The harness and executable remain in the permitted scratch directory for reproduction. Neither is part of the deliverable.

## Friction inventory

I encountered **no Grail compiler errors, compiler warnings, formatter failures, runtime failures, or failed tests**. The first implementation passed checking and execution. Below are all the points of uncertainty or friction I encountered, including those resolved without changing the source.

### 1. Byte-slice equality discoverability — **doc**

I wanted to verify the actual wire bytes with:

```grl
assert(buf[..n] == wire);
```

I found documentation for slice creation, structural equality derivation and byte-string literals, but did not find an explicit explanation of content equality between byte slices in the public materials I searched.

Search included:

```sh
rg -n 'equality|\.eq\(|equal\(|\] == b"|== b"|\.equals\(' \
    "$B"/*.md "$H/docs/reference.md"
```

Relevant references:

- `views.md:3–13,47–48` — borrowed slices and range syntax.
- `reference.md:106` — nonallocating byte-string literals.
- `reference.md:682,776` — equality operators and derived equality.

The straightforward `==` expression worked without adjustment, including equality between independently backed byte sequences. The sentinel and expected-wire tests also passed.

**Suggested improvement:** include a short example such as `assert(buf[..n] == b"\x01\x02");` in the byte or slice chapter, explicitly stating the content-comparison semantics.

### 2. Array versus vector construction — **none**

The repeated-literal syntax resembles both stack-array initialization and vector construction. I specifically checked how to avoid accidentally allocating.

`cheatsheet.md:148` directly answers this, including the exact relevant example:

```grl
x: [64]u8 = [0; 64]
```

It distinguishes this from an untyped repeated literal, which constructs a heap vector. `reference.md:163–180` corroborates the distinction.

I used `mut buf: [64]u8 = [0; 64];`. The compiler accepted it on the first attempt and reported zero allocation. This is a potential newcomer trap, but the documentation is explicit and sufficient.

### 3. Mutable versus shared slice spelling — **none**

I checked whether the stack buffer should be passed as `&mut buf`, `&mut buf[..]`, or another spelling, and whether a shared subslice could be obtained after encoding.

Relevant references:

- `views.md:47–48,98,148–161`
- `reference.md:172–175`

The explicit mutable range spelling `&mut buf[..]`, shorter `&mut buf[..1]`, and subsequent shared `buf[..n]` all worked directly. No borrow-checker workaround was necessary.

### 4. Endian helper preconditions — **none**

The built-in endian helpers have preconditions rather than returning recoverable errors. I needed to establish whether explicit length guards would suffice for the required codec error behavior and strict checking.

Relevant references:

- `bytes-and-text.md:247–260`
- `reference.md:190–203`
- `cheatsheet.md:151`

These clearly explain the preconditions, default runtime abort behavior on violation, and strict compile-time checking. Guarding lengths before the operations worked under both normal and strict checking. The codec effect report additionally confirmed `panic 0`.

This was a design consideration, not a compiler or documentation defect.

### 5. Checked enum conversion and error propagation — **none**

I checked whether the typed conversion and optional-to-result conversion could be composed without allocation:

```grl
kind := Kind::from_u8(raw).ok_or(CodecErr::BadKind(raw))?;
```

Relevant references:

- `enums-and-errors.md:43–49,173–186,347–353`
- `reference.md:260–274`
- `style.md:173`

The documented combination worked immediately, preserved invalid discriminants, and satisfied `$no_alloc`. All invalid-kind boundary tests passed.

### 6. Matching borrowed struct variants and deriving equality — **none**

I initially needed to establish whether matching `&Packet` would yield borrowed integer fields requiring explicit dereferences, and whether equality derivation covered named-field enum variants.

Relevant references:

- `enums-and-errors.md:219–226,473–483`
- `reference.md:260–264,770–776`

The documentation correctly describes copied scalar bindings through a shared reference and derivation support for all variant forms. Direct field use and `$derive(Eq)` both worked.

### 7. Allocation-effect report terminology — **none**

The report describes endian helpers and `ok_or` as:

```text
(inferred, not declared)
```

This initially merited checking to distinguish an allocation problem from an inferred effect guarantee. `reference.md:1173–1186` explains the inferred-dependency reporting and `--report effects` command.

The actual summaries show `computed alloc 0` and `promises no_alloc`. There was no warning or failed guarantee. No workaround was needed.

### 8. Unspecified wire-policy details — **none**

The brief specifies big-endian ordering and the variants, but not every decoding policy. In particular it does not prescribe:

- Handling of trailing input bytes.
- Handling of boolean bytes other than zero or one.
- Additional payload bytes determined by the Data `len` field.

I implemented declaration-order fields, fixed packet sizes, canonical boolean encoding (`0`/`1`), nonzero-as-true decoding, and acceptance of trailing bytes. Data `len` is encoded as a `u16` field, not used to consume an additional payload absent from the requested `Packet` definition.

These are explicit implementation choices where the brief leaves latitude, not Grail defects.

### 9. Command-wrapper escape warning — **none**

One documentation search used a non-raw Python string to pass an `rg` regular expression through the runtime. The wrapper emitted:

```text
<borg-runtime>:1: SyntaxWarning: "\[" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\["? A raw string is also an option.
```

The remote search itself succeeded with status 0. I used raw Python command strings for subsequent regex-containing commands. This was my quoting mistake in the command wrapper, not Grail syntax, the Grail compiler, or the remote shell.

## Particularly useful public documentation

In addition to the references above:

- `enums-and-errors.md:271–287,490–498,550–558` — mandatory result handling; motivated explicit `Ok` and `Err` arms in negative tests.
- `reference.md:104–107` — byte escapes, byte-string storage and allocation-free literal printing.
- `reference.md:1164` — `$no_alloc` semantics, including literal `.expect`, assertions and panic reasons.
- `reference.md:1781–1785` — standalone build output selection, checking, interpreter execution and formatting.
- `style.md:14–27,53–69` — formatting, naming, visible failure behavior and explicit costs.

## Limitations and final assessment

- Allocation verification is based on Grail's checked effect system and compiler reports, not an external heap profiler.
- The additional tests cover all invalid kind values and the specified boundary families, not every possible packet field combination.
- The fixed wire-policy choices above are not an extensible framing or streaming protocol.

**Overall:** the requested standalone codec is complete, formatted, warning-clean, strict-refinement-clean, and verified in three execution modes. I found one minor documentation discoverability gap, no demonstrated Grail bugs or language limitations, and no poor compiler messages. No source-level workaround was required.
~~~~~~

### clib_cli · `01a2c293-6637-7c67-955f-d8bd49fe753f`

SHA-256 `850da8f7b3063e639414e08ecceaaaa67fc68a9e1230b8d223503d9d9b7fa8b2` · 12,383 bytes

~~~~~~markdown
## Result: PASS

Implemented and verified the checksum CLI in:

`/home/shulgin/grail/.work/p9-astra-t44/work/clib_cli/main.grl`

The **first implementation passed formatting, checking with warnings denied, native compilation, and all functional tests**. The release build also passed every test. No source revisions were necessary.

The work directory contains exactly:

```text
libmini_crc.a
main.grl
mini_crc.h
```

Both supplied inputs are unchanged. All build products, caches, test fixtures and the verification script are confined to the assigned scratch directory.

## Implementation

The 32-line Grail program:

- Declares `$c struct MiniStats` matching every field in `mini_crc.h`, including `pad`.
- Declares all three foreign functions against the supplied static archive.
- Uses `env::arg_bytes(1)` to preserve arbitrary Unix filename bytes.
- Uses recoverable `fs::read` rather than the aborting low-level file API.
- Calls `mini_stats` with a writable C-layout record and checks its return status.
- Calls `mini_fnv1a64` directly, retaining its unsigned 64-bit result.
- Prints the specified fields in order, in decimal, with exactly one terminating newline.
- Uses `fn main() -> !()` and `.context(...)` for clear stderr diagnostics and exit status 1.

`mini_crc32` is declared but does not need a separate call because `mini_stats` already supplies the CRC.

## Exact build and verification commands

Every remote shell invocation used the required environment prefix and `cd "$W" || exit 1`. Remote discovery was performed first with `borg.list_instances(query='archlinux')`. All subsequent operations used `borg.exec(..., host="archlinux")`.

Initial input integrity snapshot:

```sh
sha256sum mini_crc.h libmini_crc.a > "$TMPDIR/inputs.sha256"
```

Compiler usage inspection:

```sh
"$C" --help
```

Formatting, checking and native build:

```sh
"$C" fmt main.grl &&
"$C" fmt --check main.grl &&
"$C" check main.grl --deny-warnings &&
"$C" build main.grl --deny-warnings -o "$TMPDIR/clib_cli"
```

All exited successfully. Compiler output:

```text
ok
    Checking [ 8/17] order
    Checking [ 9/17] ops
    Checking [10/17] clone
    Checking [11/17] vecs
    Checking [12/17] strings
    Checking [13/17] time
    Checking [14/17] io
    Checking [15/17] fs
    Checking [16/17] env
    Checking [17/17] main
    Finished check in 1.07s (7 cached, 10 checked)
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
     Linking /home/shulgin/grail/.work/p9-astra-t44/tmp/clib_cli/clib_cli (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t44/tmp/clib_cli/clib_cli in 1.06s (7 cached, 10 compiled)
```

Native functional verification:

```sh
python3 "$TMPDIR/test_cli.py" "$TMPDIR/clib_cli"
```

Final formatting, checking, release build, functional verification and preservation checks:

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/clib_cli-release"
python3 "$TMPDIR/test_cli.py" "$TMPDIR/clib_cli-release"
sha256sum -c "$TMPDIR/inputs.sha256"
ls -A "$W"
```

Release compiler output:

```text
ok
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
     Linking /home/shulgin/grail/.work/p9-astra-t44/tmp/clib_cli/clib_cli-release (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t44/tmp/clib_cli/clib_cli-release in 3.45s (7 cached, 10 compiled)
```

There were no compiler warnings, errors or linker diagnostics.

## Functional tests

The reusable test harness is at:

`/home/shulgin/grail/.work/p9-astra-t44/tmp/clib_cli/test_cli.py`

It independently computes expected values using Python's byte operations, `binascii.crc32`, and this FNV-1a calculation:

```python
fnv = 14695981039346656037
for b in data:
    fnv = ((fnv ^ b) * 1099511628211) & ((1 << 64) - 1)
```

For successes it asserts exact stdout bytes, including whitespace and newline, empty stderr, and status 0. For failures it asserts status 1, empty stdout, and the expected diagnostic phrase in stderr. Both binaries completed all cases within the per-process timeout.

### Successful inputs

| Case | Exact input | Result |
|---|---|---|
| Empty file | `b''` | PASS |
| Standard CRC vector | `b'123456789'` | PASS |
| Single NUL | `b'\x00'` | PASS |
| Single maximum byte | `b'\xff'` | PASS |
| Every byte value | `bytes(range(256))` | PASS |
| UTF-8 filename with spaces | `b'\x00\x01\xff\xfe\x80\x00\n'` | PASS |
| Non-UTF-8 filename `b'raw-\xff'` | `b'\x80\x81\xa0\xfd\xfe'` | PASS |
| Leading-dash filename and extra argument | `b'abc'`, arguments `-first missing` | PASS |
| Absolute path and large binary | `bytes(range(256)) * 4096 + b'abc'` | PASS |

Exact stdout, respectively:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=1 sum=0 min=0 max=0 crc=3523407757 fnv=12638153115695167455
bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646
bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213
bytes=7 sum=648 min=0 max=255 crc=4211955805 fnv=1533150062392171859
bytes=5 sum=924 min=128 max=254 crc=5147482 fnv=15556287692907215797
bytes=3 sum=294 min=97 max=99 crc=891568578 fnv=16654208175385433931
bytes=1048579 sum=133693734 min=0 max=255 crc=2873459329 fnv=12553450955306260299
```

These cases explicitly exercise CRC values above signed 32-bit range and FNV values above signed 64-bit range.

### Failure cases

Every case exited normally with status 1 and empty stdout; no abort, signal, crash or stack trace occurred.

| Arguments / condition | Exact stderr |
|---|---|
| No arguments | `error: usage: clib_cli FILE` |
| Nonexistent `missing` | `error: cannot read file: missing: not found` |
| Empty path argument | `error: cannot read file: "": not found` |
| Directory `.` | `error: cannot read file: .: is a directory` |
| Nonexistent raw-byte path | `error: cannot read file: missing-\xff: not found` |
| File `denied` with permissions `000` | `error: cannot read file: denied: permission denied` |

The permission test restores the scratch file's permissions in a `finally` block.

Both test invocations reported:

```text
PASS: 9 success and 6 failure cases
```

**Total: 30 passing executions across two builds.**

## Newcomer friction report

I encountered no actual compiler failures, unsuccessful implementation attempts, inaccurate diagnostics or required workarounds. The following are the complete points where I had to investigate a language choice or confirm a potentially surprising behavior.

| Candidate | Primary category | Experience and resolution |
|---|---|---|
| Mapping a C pointer and length to Grail | **none** | Initially needed to determine whether to supply explicit pointer and length arguments. `docs/ffi.md:71–81` provides precisely the `mini_crc32` signature needed here, explaining that one `&[u8]` expands to two C argument words. `docs/ffi.md:227–232` also documents automatic borrowing of owned bytes. The example removed the uncertainty completely. |
| C record initialization and output parameters | **none** | Needed to establish whether `MiniStats` required an explicit initializer before C filled it. Rendered `ffi.md:46–52,95–133,283–288` explains zeroed storage, the distinction between storage and an initialized value, and `&mut` output parameters. The documented form worked immediately. |
| Static archive location | **none** | The binary is built outside the source directory, so resolution of `libmini_crc.a` was important. Rendered `ffi.md:397–404` and `docs/ffi.md:21–27` clearly specify resolution relative to the declaring source. Both builds linked without copying the archive or adding linker flags. |
| Choosing a CLI argument API | **none** | The rendered chapter initially introduces `main(argument: &[u8])`, whose entry shim enforces argument count. That was less suitable for a custom missing-path diagnostic and first-argument semantics. Rendered `host-io.md:20–24,119–138` and `docs/reference.md:1680–1685` directly explain the alternative `env::arg_bytes(1)` and why it preserves Unix path bytes. |
| Recoverable file errors | **none** | The first simple file-reading example uses `host::read_file`, which would violate the no-abort requirement on failure. However, the same chapter explicitly warns about this at rendered `host-io.md:59–66` and recommends `fs::read`. The recoverable example follows at lines 119–138. I used the documented recoverable API from the outset. |
| Reporting both missing arguments and filesystem errors | **none** | I checked whether `.context(...)` would work for both an option and a typed result, and whether it retained the original filesystem diagnostic. `docs/reference.md:997–1017,1684–1685`, rendered `host-io.md:26–37`, and `docs/style.md:166–178` explain these behaviors. Both cases worked, including escaped invalid filename bytes. |
| Returning values from unsafe blocks | **none** | The rendered record example uses mutable temporaries assigned inside `unsafe` blocks. I wanted to avoid unnecessary mutable results. `docs/reference.md:1566–1572` explicitly confirms expression-valued unsafe blocks; `docs/ffi.md:75–80` illustrates the same feature. Both immediate assignments worked. |
| Decimal formatting of narrow and unsigned integers | **none** | I wanted to confirm that byte fields would print numerically and that large unsigned checksums would not print as negatives. The ordinary f-string spelling from `docs/style.md:499–504` worked without conversion or format specifiers. The high-bit test vectors verified it. |
| Uncalled `mini_crc32` declaration | **none** | I considered whether declaring the entire supplied API might cause an unused-declaration warning with `--deny-warnings`. It did not. The documented link behavior in rendered `ffi.md:399–404` is consistent with permitting unused foreign declarations. |
| Native testing versus checking interpreter | **none** | `docs/style.md:444–449` explicitly states that foreign calls and host filesystem I/O are outside the checking interpreter's subset. Native builds were appropriate and sufficient, so I did not attempt an unsupported interpreter run. |

There were **zero confirmed doc defects, language limitations blocking the brief, compiler bugs, or poor-message findings**. No transient command errors occurred either. The six intentional runtime error cases above were expected test outcomes, not implementation mistakes.

The most helpful public material was `docs/ffi.md`, particularly its directly applicable checksum example, followed by the rendered host-I/O chapter. Together they covered nearly the entire assignment.

## Limitations and untested behavior

- The CLI reads the entire file into memory, so memory usage scales with input size. This matches the single-buffer C function signatures and the task requirements. I did not test memory exhaustion or multi-gigabyte inputs.
- The largest tested file was 1,048,579 bytes.
- Verification was native on the supplied Arch Linux host using the supplied prebuilt archive. No cross-target compatibility claim is made.
- The defensive `mini_stats` failure branch was not forced. According to `mini_crc.h:18–20`, its failure condition is a null output pointer, whereas the Grail code supplies a valid writable record.
- Additional arguments are ignored after the first path, consistent with the task's first-argument requirement.
- Bindgen was not needed or tested; the three small bindings were written manually.

## Input preservation

Initial SHA-256 values:

```text
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  libmini_crc.a
```

Final verification:

```text
mini_crc.h: OK
libmini_crc.a: OK
```

**The deliverable is complete, formatted, warning-clean and verified.** No separate handoff or test files were placed in the work directory.
~~~~~~
