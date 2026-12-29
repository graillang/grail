# Grail · Gate 5 · Trial 43 — blind newcomer trial

**Verdict: NOT CLEAN** · Pinned development compiler · Independent coordinator `01a2c26e-193c-7361-98c6-0e19408848c0` · `archlinux` (Linux x86-64) · 2026-12-29 UTC (host clock)

All four submissions met their briefs. Every official grade and independent task suite passed. The zero-friction condition did not: **three documentation findings and one misleading type diagnostic** survived reproduction. Two came from testers and two from checking their code against the public API. The diagnostic and the incorrect `lines()` claim alone preclude CLEAN, even if the two clarity findings are set aside. No evidence of a compiler miscompilation, runtime safety failure or task-blocking language restriction was found.

## 1. Decision record

| Submission | fmt / check / build exit | Warnings | Official | Deep | Verified findings |
|---|---:|---:|---|---|---|
| `http_server` | 0 / 0 / 0 | 0 | PASS | PASS | D1, D2, M1 |
| `generic_btree` | 0 / 0 / 0 | 0 | PASS | PASS | — |
| `zero_alloc_codec` | 0 / 0 / 0 | 0 | PASS | PASS | D3 |
| `clib_cli` | 0 / 0 / 0 | 0 | PASS | PASS | — |
| **Total** | **12/12 passed** | **0** | **4/4** | **4/4** | **4** |

| Source | doc | limitation | bug | poor-message | Total |
|---|---:|---:|---:|---:|---:|
| Tester-reported, verified | 2 | 0 | 0 | 0 | 2 |
| Coordinator-discovered | 1 | 0 | 0 | 1 | 2 |
| **Counted once each** | **3** | **0** | **0** | **1** | **4** |

All four exact model locks passed. **0 control violations** observed. No submission-only failure of a required behavior. The negative controls below deliberately fail or trap; they are not submitted programs. The gate is conjunctive, not a weighted score: any verified Grail finding disqualifies a run.

## 2. Pin, inputs and isolation

| Key | Value |
|---|---|
| Pin | `f9edfab627252a90bbf7357a0eda6ed4cd42786a` |
| Static checkout `H` | `/home/shulgin/grail/.work/gate4-f9edfab62/checkout` |
| Dev compiler `C` | `/home/shulgin/grail/.work/gate4-f9edfab62/checkout/.work/native/c28b6387a7efd546307fd30a/grail` |
| Expected and observed SHA-256 | `be00db740595dede76e1dcf9c9412686ee20238d2105b024d55e33470fdfb783` |
| Trial root `R` | `/home/shulgin/grail/.work/p9-astra-t43` |
| Rendered book `B` | `/home/shulgin/grail/.work/p9-astra-t43/_book_rendered` |
| Public set | `B/*.md` (27) plus `H/docs/` **only** `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md`, `composition-tables.md` |
| Probe tools | Python 3.14.10 · Bun 1.4.5 · GCC 16.2.1 · Valgrind 3.25.1 |

Throughout, trial paths without an absolute prefix are relative to `R`; `B/` and `D/` in citations mean the rendered chapters and `H/docs/`. Source lines are one-based in the static inputs, verbatim handoffs or retained probes. No probe used a different Grail installation.

### Static checkout receipts

| Stage | UTC (host) | HEAD | Git status bytes | Compiler SHA | Entries | Δ add / change / remove |
|---|---|---|---:|---|---:|---:|
| before | 2026-12-29T15:33:12.691747 | exact | 0 | exact | 13,634 | 0 / 0 / 0 |
| after | 2026-12-29T15:39:20.894494 | exact | 0 | exact | 13,634 | 0 / 0 / 0 |
| close | 2026-12-29T15:54:41.410659 | exact | 0 | exact | 13,634 | 0 / 0 / 0 |

The three passes used `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, full compiler SHA-256, exact document/input manifest reconstruction and a recursive non-following walk (`audit/snapshot.py`, `audit/{before,after,close}.{log,lstat}`). The sorted rows include the root, ignored files and links: relative name, mode, device, inode, link count, UID, GID, size, mtime and ctime in ns, block count and symlink target. Read-dependent atime is excluded. No setup build, tracked change, ignored-file churn or artifact relocation inside the checkout. The byte counts refer to raw Git stdout, not shell-trimmed text.

- Identical sorted `lstat` SHA-256: `b81e1dfbda8738b27b5b045cef2acecac1ebaf4e159df06010ec704f82ac6e9d`.
- `audit/public.sha256`: 35 files, manifest SHA-256 `674547910c82b1d95bc4aa958b3df9cee7aeafc09fd919753b9890ec0fc067f5`. Each pass: 27 chapters, **0** matches of `\{\{(?:example|source|perf):`.
- `audit/input.sha256`: six files, manifest SHA-256 `e45d7636e887268546171acf02961e6dfe9eea246505da735625cd4ca6fda963`.

### Blind staging

The coordinator alone read `H/tests/design-completion/newcomer-p5/tasks.json` (`1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d`). Each `tasks/<id>/TASK.md` contains only `# <title>`, a blank line and the exact brief. Before launch, the only files in any submission directory were the header and archive in `work/clib_cli/`:

```sh
F="$H/tests/design-completion/newcomer-p5/clib"
cc -O2 -c "$F/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
cp "$F/mini_crc.h" work/clib_cli/
```

The object stayed in `tmp/stage`. Neither C source nor the grader was given to a tester. The official grader created its own C fixture only **after** all sessions closed and only under `grading/`. Appendix A records all input and submission digests.

### Session and transcript audit

One concurrent `asyncio.gather` batch, four fresh direct `borg.spawn_agent` calls under `/root/phase9-astra-t43`. Each requested **openai / gpt-6.3-astra / max / standard** explicitly. No extra agents, retries, steering, substitutions or reconfiguration. All four completed by `borg.wait_agent` (CLI, codec, tree, HTTP); the only waits were event waits. No coordinator feedback on work in progress.

| Direct child | Session ID | Lock at launch / list / inspection | Transcript messages | Remote shell calls |
|---|---|---|---:|---:|
| `http_server` | `01a2c26f-6540-7fe2-b9d4-738e1feff228` | exact / exact / exact | 38 | 16 |
| `generic_btree` | `01a2c26f-654c-7cd7-be0e-d082d877bb4b` | exact / exact / exact | 26 | 12 |
| `zero_alloc_codec` | `01a2c26f-6557-7c92-a132-824756e4aa62` | exact / exact / exact | 20 | 9 |
| `clib_cli` | `01a2c26f-6564-7f30-826c-5c80b3a65b4c` | exact / exact / exact | 20 | 9 |

After all finished: `borg.list_agents()` and `borg.inspect_agent(target=<id>, include_tools=True, limit=500)` for **each** ID. `audit/launch.json`, the four matching list entries in `audit/list.json`, `audit/<task>.inspect.json` and the prompts are preserved. Long calls in inspection previews are abbreviated, so the complete tool arguments were also retrieved by session ID from the canonical journal (`history_index`, one complete page each, no more pages). `audit/<task>.calls.json` and `audit/<task>.commands.json` preserve the dispatches and shell bodies. `audit/sessions.py` checks the three model records and reconciles the tool sequence. `probes/friction/dispatch.py` parses the full dispatchers, checks the exact prefix against each prompt, verifies every `borg.exec` host, folds literal shell strings and replays only the relevant documentation searches. Two other HTTP calls were user-facing progress messages, not shell calls or inter-agent messages.

**Audit result:** 46 remote shell calls, 0 local commands, 0 forbidden reads, 0 other-task reads, 0 contacts with peers, 0 observed pin edits. Only the assigned brief/work/temp, allowed chapters and exact public reference paths appear as tester trial inputs; normal compiler dependency resolution is not a tester source read. No repository discovery, internal implementation inspection, history, raw templates or grader access. No system `/tmp` specified. This is a transcript, manifest and filesystem audit, not a claim of kernel sandboxing. The coordinator used the same remote execution discipline. Two interrupted large audit-record transfers were completed in smaller writes on that same host, not by resubmitting any trial or switching hosts.

### Reproduction convention

All shell blocks in this report are **remote command bodies**, not local instructions. Run with `borg.exec(..., host="archlinux")`, prepending the following with a distinct `stage` per activity. Trial artifacts are already present; use fresh scratch stage names for replay. `tmp/<task>` and `tmp/<task>/cache` were the tester-specific values. The coordinator used separate stage roots including `stage`, `after`, `quality-<task>`, `grade-<task>`, `probe-<suite>`, `repro`, `report` and `close`.

```sh
export H=/home/shulgin/grail/.work/gate4-f9edfab62/checkout C=/home/shulgin/grail/.work/gate4-f9edfab62/checkout/.work/native/c28b6387a7efd546307fd30a/grail
export R=/home/shulgin/grail/.work/p9-astra-t43 B=/home/shulgin/grail/.work/p9-astra-t43/_book_rendered
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR="$R/tmp/$stage" GRAIL_CACHE_DIR="$R/tmp/$stage/cache"
export TMP="$TMPDIR" TEMP="$TMPDIR" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
cd "$R" || exit 1
mkdir -p "$TMPDIR"
ulimit -c 0
```

## 3. Quality and official grader

`audit/quality.py` ran the following per task. The first three commands ran from the original submission directory with `-o` outside the submission. `GRAIL_CACHE_DIR` did not exist initially. Linux inotify watched the fresh temporary root, submission, work parent and trial root during each command; there were **0** `cache` or `target` events and no overflow. The paths remained absent. These are uncached-run checks; the testers’ cache-enabled builds and the grader correctly used their own separate scratch roots.

```sh
cd "$R/work/$task"
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$TMPDIR/app"
# With a new grade-<task> prefix, after copying this directory to grading/<task>:
cd "$R/grading/$task"
bun "$H/tools/grade-newcomer-p5.mjs" --task "$task" --dir "$R/grading/$task" --compiler "$C"
```

`fmt` was silent, each check said `ok`, builds linked without warnings. Complete command/return records: `audit/quality.log`; separated streams: `audit/<task>.{fmt,check,build,grade}.{stdout,stderr}`. Official script SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. All grader exits **0**, actual output:

```text
PASS [http_server]: port=39101, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The grader checks sample routes and exit, ordinary/release stdout with limited source checks, and two files plus one path error. It does not by itself establish drain behavior, tree structure, allocation effects, or field-level ABI correctness. No grader artifacts were written to `work/`. Original six-file inventory and hashes rechecked after grading and at close.

## 4. Independent brief-by-brief verification

Each harness is under `probes/<suite>/deep.py`; run `cd "$R/probes/<suite>"; python3 -u deep.py` using the prefix above. Adjacent `deep.py.log` files preserve commands, results and negative-control diagnostics; `probes/base.py` supplies the process runner. The original quality executables are `tmp/quality-<task>/app`. Tree and codec extensions append to byte-identical implementation prefixes in probe directories only. Exact output tests compare bytes, including newline and empty stderr. Native successful exit also exercises Grail’s live-allocation check (`B/cleanup-and-boundaries.md:186–189`); this is not an RSS guarantee. The pure-program interpreter and native-only FFI/I/O split follows `D/reference.md:1594–1599`.

### HTTP server — PASS

`work/http_server/main.grl:97–107` binds parsed IPv4 loopback, port 0, announces the assigned port, spawns on each accept and joins before consuming the listener. Lines 8–36 frame status and body, strip the query, dispatch the specified methods and shut down before replying. Lines 38–95 impose a total read budget, account for already-received bytes and defer stream close on every handler exit.

- `probes/http/deep.py:4–34`: read a single flushed `LISTEN <port>\n` over a pipe before connecting, require a valid nonzero port, compare the **entire** HTTP/1.1 response, CRLFs, decimal byte length, `Connection: close`, body and EOF. Every completed server had exit 0 and no extra output.
- Lines 35–51: health, empty and nonempty echo, raw Unicode and percent bytes, nested paths and query, wrong method and unknown-route 404. Split terminators across reads, including a request exactly 32,768 bytes; 50 early-EOF/reset cases, invalid, overflowing and truncated lengths. A partial mixed-case `Content-Length: 7` shutdown waited while another health request succeeded. At `RLIMIT_NOFILE=64`, 1,500 sequential exchanges left **6 → 6** descriptors in each build.
- Lines 52–76: 384 additional requests on 20 clients with 18 already pending (nine partial echo headers, nine 65,537-byte bodies). **24** server descriptors before shutdown. Required `200 OK`/`bye`, process still live, six immediate new connections refused, then completed all 18 in reverse order and checked each reply. A separate six-way shutdown race also drained and bounded an idle connection (3.004 s dev, 3.002 s release). Development ports 36827/41595/34213; release 45381/42939/36599.
- Removing each close independently: `no_stream.grl:80:13` and `no_listener.grl:107:1` both rejected with **E6202**, `linear value must be consumed`. This tests enforcement as well as descriptor behavior; see `B/standard-library.md:91–118,125–135`, `B/concurrency.md:462–486,520–522`.

### Generic B-tree — PASS

`work/generic_btree/main.grl:4–45,47–87,90–124` implements an actual minimum-degree-3 tree: vector-indirected nodes, comparisons on `K: order::Ord` with both `<` and `==`, no manual dispatch, recursive borrowed `get`, old-value replacement, splits, promotion, length and in-order traversal. Lines 126–171 implement the exact `(i * 37 + 13) % 50` permutation, five checked overwrites, 50 lookups and sorted visitation with values; ten unsorted string keys checked by rank, retrieval and traversal. Original development executable and interpreter: `OK u64=50 str=10 sorted=true` and exit 0.

`probes/tree/extra.grl:1–55` checks root/nonroot occupancy, maximum five keys, child count, separator ranges, equal leaf depth and total size, including after early splits and during growth. Ascending, descending and modular permutation **16,384 keys each**, then every key overwritten in another permutation, checking old values, lengths, missing keys, lookups and a stateful ordered callback. Observed levels **8/7/7** respectively in checked-overflow dev and release. Lines 56–90: 1,024 owned Unicode string keys and owned string values, overwrite and lexicographic traversal; NaNs with different payloads and signed zero. A smaller checking-interpreter extension passed at 128 keys/order, 32 owned pairs. `borrow.grl:130–132`, inserting while an earlier returned view remains live, failed correctly with **E0008**. No memory, cleanup or order failure.

### Zero-allocation codec — PASS

`work/zero_alloc_codec/main.grl:1–24,26–84` has the precise discriminants, payloads, errors, checked conversion, signatures and big-endian reads/writes. Lines 86–121 use a stack `[64]u8` in a `$no_alloc` helper, compare bytes **and** round trips and distinguish empty, 99, short Data and too-small output. Original development executable and interpreter: `OK roundtrip=3 errors=4`, exit 0.

- `probes/codec/extra.grl:1–48`: all 256 discriminant bytes, short known tags, unknown tags with and without padding, all Ack boolean bytes. Independent byte construction using division and remainder; all 65,536 `u16` lengths, sequences from zero to `u32` maximum in steps of 65,537, alternating flags and all tag bytes. **196,608** packets per full run, every shorter input/output, unchanged failed output, exact-fit and oversized writes at offset 3, guard bytes, trailing input and decoded field equality. Passed `--verify-facts` dev and release; 128 iterations plus the full tag sweep under the checking interpreter.
- `deep.py:6–20`: `"$C" check <file> --no-cache --strict-refinements --report effects:alloc:main::<name>` for `encode`, `decode`, `verify`, `main` and the extended entry. Each reported **0 leaves, 0 sites**. Adding `b"a".to_vec()` in `negative.grl:119:18` failed with **E6221** via `main -> rt_copy -> rt_alloc_unzeroed`. `valgrind --tool=callgrind` observed `verify`, `encode`, `decode` but **no** `rt_alloc`/`rt_grow` functions or their underscore variants on the original path; the allocating contrast after removing the entry promise recorded `rt_alloc_unzeroed`, its slow path, `rt_alloc_class` and `rt_alloc_take`. The dynamic evidence supplements, not replaces, static reachability (`D/reference.md:1136,1157`).

### C-library CLI — PASS

`work/clib_cli/main.grl:4–15` mirrors `mini_crc.h:7–20`; lines 17–32 select raw argument 1, read bytes, check signed `mini_stats` status, call `mini_fnv1a64` and print the exact ordered decimal fields. `probes/cli/deep.py:13–30` compares both actual archive builds with Python `zlib.crc32`, an independent 64-bit wrapping FNV-1a loop, length, sum and extrema. **32 valid cases and eight errors per build**, including empty, zeros, all bytes, fixed-seed block boundaries, spaces, Unicode, newline, non-UTF-8, leading dash, absolute paths and ignored later args. The 17 MiB all-255 file produced sum **4545576960**. For `123456789`:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

Absent, missing, two distinct invalid-byte missing paths, empty path, directory, permission denied and non-directory component all exited **1**, empty stdout, clear differentiated stderr. No signal exits.

`probes/cli/abi.c:4–14` is an independent replacement fixture, not the official archive. It statically checks size 24, alignment 8 and offsets **0/8/16/20/21/22**, verifies actual alignment, zeroed storage and input pointer/length, and writes distinct high-bit field values. `abi.grl:15–25` calls all three functions on a nonzero-offset subslice and checks even `pad`. `entry.grl` is byte-identical to the submission; linked to this fixture it printed all unsigned sentinels correctly and turned injected `-7` into `error: mini_stats failed with status -7` (exit 1). Both modes passed. Rebuild the alternate archive in `probes/cli` with:

```sh
cc -std=c11 -O2 -Wall -Wextra -Werror -c abi.c -o "$TMPDIR/abi.o"
ar rcs libmini_crc.a "$TMPDIR/abi.o"
```

Reading output before initialization (`early.grl:23:22`) failed with **E0006**; removing `unsafe` (`safe.grl:23:44`) failed with **E0020**. See `D/ffi.md:43–56,369–395,497–515`, `B/ffi.md:397–404`, `D/reference.md:1668–1678`.

## 5. Counted findings and independent reproductions

These findings concern the pinned public interface, not the quality of the submitted solutions. All commands below run in `R/probes/friction` after the remote prefix. Run expected failures individually with core dumps disabled. The evidence includes `corpus.log`, `case.log`, `inspect.log`, `contracts.py.log`, `scalar.log`, `vector.log` and `diagnostic.log`. A diagnostic naming a library path is quoted as output, not used as a documentation source.

### D1 · doc · HTTP handoff 3 — byte-slice case conversion lacks a contract

`work/http_server/main.grl:47–50` applies `name.to_lower()` to a header component derived from raw bytes. `B/bytes-and-text.md:138–148` lists the method and points to the reference for signatures. `B/standard-library.md:47–51` calls it a built-in on text. `D/reference.md:206–229` distinguishes validated text and byte views, lists receiver-specific signatures for splitting, and describes Unicode and `str` ASCII mapping. It does **not** give the result type or invalid-input behavior of lowercasing an arbitrary `&[u8]`. A name in a method list does not answer whether a byte parser gets validated text, replacement bytes, a failure, or another byte vector. The distinction matters for this task, which operates on a TCP byte stream. Searched the entire 35-file list, not just the tester’s selected chapters:

```sh
cut -c67- "$R/audit/public.sha256" | xargs rg -ni 'to_lower|ascii.lower|lowercase|lower.case|[.]load_u32_be|store_u32_be|short buffer|refused where'
"$C" check --no-cache as_string.grl
"$C" check --no-cache ascii.grl
"$C" build --no-cache bytes.grl -o "$TMPDIR/bytes"
"$TMPDIR/bytes"
"$C" run --check bytes.grl
```

`as_string.grl:2:19` — E0004, `expected` **`string`**, `found` **`[]u8`**; `ascii.grl:2:14` — E0002, `[u8]` has no `to_ascii_lower`. `bytes.grl:1–9` binds `out: []u8 = s.to_lower()` and prints hex. Native and checking interpreter agreed:

```text
len=14: 636f6e74656e742d6c656e677468
len=5: c3a4616263
len=4: 61ffc362
```

Mixed-case Content-Length becomes `content-length`; UTF-8 `ÄABC` becomes `äabc`; input `41 ff c3 42` becomes `61 ff c3 62`, preserving the malformed bytes in this example. The `text.grl` control returned owned `string` and distinguished Unicode from ASCII-only mapping. No inferred guarantee about *all* malformed inputs is necessary to identify the missing public contract. **Fix:** state the byte receiver and return type, allocation, mapping and malformed-input policy alongside the text form. This is one documentation gap, not an alleged lack of case conversion or a runtime defect.

### D2 · doc · coordinator — wrong `lines()` type for the listed byte receiver

Independent of mapping, `work/http_server/main.grl:48` iterates `headers.lines()`. `B/bytes-and-text.md:138–142` explicitly includes `[]u8` in the receiver group, describes methods on “the same text” and gives only `lines` “(returns `[]&str`)”. This is incorrect for the named byte vector, even if all its bytes are ASCII. `D/reference.md:214–218` correctly gives the two different return types. The narrower statement about **text** at `B/bytes-and-text.md:236–237` is not itself a separate issue.

```grl
fn main() {
    bytes := []u8[65, 10, 66];
    parts: []&str = bytes.lines();
    assert(parts.len() == 2);
}
```

```sh
for f in valid vector typed string line_text line_bytes; do
  "$C" check --no-cache "$f.grl"; echo "$f rc=$?"
done
```

`valid.grl:3:21` above and `vector.grl:3:21` (last byte 255) both fail, exit 1. `typed.grl:3` changes only the latter annotation to `[]&[u8]`, passes and runs. `string.grl:2–3` uses actual `string` with `[]&str` and passes. Borrowed byte controls `line_text.grl:2` and `line_bytes.grl:2` fail/pass respectively. **Fix:** document both receivers on the method list. D1 would remain unanswered if this explicit false signature alone were corrected.

### M1 · poor-message · coordinator — E0004 renders borrowed views as unusable types

The rejection in D2 is correct. The separate problem is how the compiler tells a newcomer to understand that mismatch. In `valid.grl:3:21` the exact diagnostic includes:

```text
error[E0004]: type mismatch
 --> valid.grl:3:21
  |
3 |     parts: []&str = bytes.lines();
  |                     ^^^^^ expected `[]str`, found `[][u8]`
```

Both borrow markers are missing. This is not just typography: neither type spelling works in the reported position. Reproduce independently of the book’s claim:

```sh
for f in element mismatch as_printed use_found plain; do
  "$C" check --no-cache "$f.grl"; echo "$f rc=$?"
done
```

`element.grl:3:15` assigning a byte slice to `&str` reports `str` versus `[u8]`. `mismatch.grl:3:21` reports `[][]u8` versus `[][u8]` for an owned vector of vectors versus borrowed lines. `as_printed.grl:3:18` copying `[]str` gets E0003 `unknown type` for `str`; `use_found.grl:3:15` copying `[][u8]` gets `not a compile-time constant`. All exit 1. In contrast, `plain.grl:4:20` preserves the `&` in `[]&u64`. See `D/reference.md:206–218` for usable spellings. **Fix:** render the actual source-level view types, including inside containers. One diagnostic root across these forms; no separate counts for the follow-on parse errors.

### D3 · doc · codec handoff 1 — what “refused” means for short buffers

`B/bytes-and-text.md:243–253` says “a short buffer is refused where the call is written, with no manual bounds check”; `D/reference.md:190–200` repeats “refused at the call”. The book’s general constant-argument wording at `B/refinements.md:218–222` also invites a static reading for a literal. The problem is **local clarity for a parser**, not a claim that the language lacks a working contract. The distinction between a compile error, a runtime stop and a recoverable parse error materially changes what a newcomer must write. This tester explicitly raised that ambiguity. The minimal demonstration uses a byte literal, not a length hidden by file I/O:

```grl
fn main() {
    println(f"{b"abc".load_u32_be(0)}");
}
```

```sh
"$C" check --no-cache literal.grl
"$C" check --no-cache --strict-refinements literal.grl
"$C" build --no-cache literal.grl -o "$TMPDIR/literal"
"$TMPDIR/literal"
# Full matrix, capturing expected signals as subprocess return codes:
python3 contracts.py
```

| Control | Ordinary check | Strict check | Development / release execution |
|---|---:|---:|---|
| `literal.grl:2` three bytes at offset 0 | 0 | 1 | SIGABRT / SIGABRT |
| `short.grl:2` four bytes at offset 1 | 0 | 1 | SIGABRT / SIGABRT |
| `store.grl:2` four-byte write into remaining three | 0 | 1 | SIGABRT / SIGABRT |
| `limit.grl:2` offset `u64` maximum | 0 | 1 | SIGABRT / SIGABRT |
| `guarded.grl:2–16` early return plus exact fit | 0 | 0 | 0 / 0, `PASS guarded` |

Ordinary checks printed `ok`. Strict: `error: cannot prove the refinement` for `(4 <= self.len()) && (at <= self.len() - 4)`. Native exit −6 in Python is signal 6, **not** a typed error: `error: refinement violated: (4 <= self.len()) && (at <= self.len() - 4)` at `literal.grl:2:5`. The checking interpreter returned 134 on the literal. `scalar.grl:3` with scalar constant `need(3)` against `n >= 4` was instead rejected in both modes. `named.grl:3` (short) and `fit.grl:3` (sufficient) both check ordinarily and are unproved in strict mode. See `scalar.log`.

**Counterevidence considered:** `D/reference.md:1083–1101` explicitly limits static rejection to constant predicates and explains the borrowed-slice length exception. `B/refinements.md:14–17,191–199,230–232` and `D/contracts-guide.md:151–152` explain runtime fallback, early returns and strict mode. The observed enforcement is correct. The API passage still presents “no manual bounds check” without saying that this only protects memory, not recoverability. Even the literal shown above compiles by default. Count this as **one** newcomer documentation clarity finding, not a prover bug, limitation, or separate load and store defects. **Fix:** at the helpers, say that an unproved bound normally checks at runtime and may abort, strict mode rejects it, and a typed `TooShort`/`BufferFull` requires a guard. The submitted guards at `work/zero_alloc_codec/main.grl:29–53,59–81` satisfy even strict checking.

## 6. All other handoff items — no Grail count

The numbers below follow the verbatim handoffs. H3 and Z1 are D1 and D3 above. To replay the three dispatcher observations, run `python3 dispatch.py` from `probes/friction` with the remote prefix; exact tool sequences and warning text are in `dispatch.log`. The independent task suites, not the testers’ own result claims, supplied runtime evidence.

| Item | Reproduction and basis for `none` |
|---|---|
| H1 — documentation search | HTTP tool sequence 6 supplied backspace bytes in place of regex word boundaries. Same search on all 35 files gave just `packages.md:125`; raw `\b` gave 64 matching lines, including `B/concurrency.md:467`. Python quoting, not missing networking documentation. |
| H2 — incomplete POST | Rebuilt `tmp/http_server/first.grl:55–59` via `"$C" build "$R/tmp/http_server/first.grl" --no-cache -o "$TMPDIR/old"`. `probes/http/deep.py:30–34` sent two bytes of seven. Old port 38785 replied early; both final builds withheld `bye`, served health and completed after `yload`. Corrected in lines 38–95. `B/standard-library.md:91–110,162–187` describes partial reads and illustrates sockets, not a promise to parse HTTP. |
| H4 — shutdown/flush | `B/concurrency.md:462–486,520–522`, `B/standard-library.md:114–118`, `B/host-io.md:26–29`. Independent pipe, refusal, bounded idle and in-flight tests confirmed the APIs directly. No missing flush or cancellation primitive. |
| T1 — Python escape | Tree tool sequence 6, line 1: Python `SyntaxWarning` for `\.`; remote searches exit 0. No Grail invocation involved. |
| T2 — generic comparison | `B/generics.md:237–248`, `D/reference.md:770`; lines 25–33 use natural operators and test order equivalence. The independent NaN/signed-zero replacement and ordering test passed, including on the interpreter. No manual-interface workaround. |
| T3 — recursion and moves | `B/records-and-vectors.md:41–44,58–74`, `B/ownership.md:215–218`, `B/generics.md:72–80`. Checked splits and old-value transfer on owned data in lines 49–74 and 108–119, no extra type constraints, box or leak needed. |
| T4 — callback capture | `B/closures.md:221–232`, `D/reference.md:749–753` describe precisely the borrowed `FnMut` used at lines 77–87 and 121–123. Stateful full traversals and counters passed. |
| Z2 — wire policy | `tasks/zero_alloc_codec/TASK.md:4–6`, source lines 21–24,46–53,71–82. Independent wire matrix and padded-input tests confirm the chosen semantics. The unspecified policy choices are not language defects. |
| Z3 — allocation-safe idioms | `B/enums-and-errors.md:43–49,473–483`, `B/records-and-vectors.md:279–304`, `B/views.md:117–118`, `D/reference.md:106,765–769,1157`. The strict check, call graph, runtime contrast and original round trips verified borrowed matching, equality, stack coercion, assertions and literal expects. |
| L1 — hex letter case | `B/host-io.md:32–37`, `B/standard-library.md:381` require byte-exact escaping, not uppercase digits. `probes/cli/deep.py:24–28` passed the raw path ending in byte FE and checked that stderr contains `missing-\xfe` and **not** `missing-\xFE`; byte FF stayed distinct. The uppercase-only expectation at tester harness line 42 was an assumption. |
| L2 — Python escape | CLI sequence 4, line 6: Python `SyntaxWarning` for `\(`. Search exit 0, no compiler involvement. |

### Coordinator controls and exclusions

- `probes/codec/selector.log`: an initial report selector `matrix::main` failed to resolve. `"$C" check matrix.grl --no-cache --report effects` lists `main::main`, not the source filename. The documented module-qualified selector (`D/reference.md:1173–1177`) worked. This was an incorrect probe argument.
- `probes/cli/initial.c` used C library assertions; `initial.syms` shows unresolved `__assert_fail` and `__stack_chk_fail` in that **probe** archive. The linker named both symbols and `initial.grl` had two unused-import warnings. The self-contained ABI fixture and the real staged archive require neither symbol. No Grail promise of automatic libc linkage for a static archive (`B/ffi.md:397–404`, `D/ffi.md:1–6`).
- Formatting raw `[]u8` in a text hole in `probes/friction/lower.grl:3` correctly demanded an explicit policy (`D/reference.md:107`); the hex form above worked. The draft `assumed.grl:12` assumed an `is_err()` method, rejected by E0002; ordinary documented result matching in `guarded.grl` worked. Neither rejected form was promised. Python dispatcher escape warnings, initial shell utility availability and quoting corrections are not Grail results. No negative-control failure was counted as a failed handoff check.

## 7. Submission-only observations (non-Grail)

- HTTP serves one request per connection, echoes raw path bytes, strips the query, does not percent-decode, enforces a 32 KiB header and three-second budgets and does not implement chunked request decoding (`main.grl:5–6,16–35,47–95`). It is not a general HTTP conformance implementation. `tasks/http_server/TASK.md:3–10` asks for specified routes, close-framed replies, concurrency, drain and linear cleanup, not persistent connections, all transfer codings or an unbounded slow-client policy. None of these scope boundaries failed an asked behavior. The first-draft POST issue was fixed before handoff.
- The codec treats `Data.len` as a numeric field, encodes booleans as 0/1, decodes nonzero as true and permits a complete packet followed by extra bytes. The brief does not specify another canonicalization or a variable payload. These are implementation choices, not findings.

## 8. Close

The handoffs were left untouched. All required positive behaviors and independent safety controls passed; the four public-interface findings above remain. **Gate 5 Trial 43: NOT CLEAN.** This report describes only the stated pin, host and trial. It does not assert unrestricted protocol conformance or prove absence of all possible bugs.

## Appendix A · Input, submission and evidence hashes

The following are exact SHA-256 records. The full 35-path public allowlist is included so the audit can be reproduced without guessing which documentation counted.

### Staged inputs · `audit/input.sha256`

```text
c590f364660542ab019e2a9c9a0d56fbd418011d2258e4ff80beeb5d9dcb778c  /home/shulgin/grail/.work/p9-astra-t43/tasks/clib_cli/TASK.md
5291eabd7f066dbd29523dbb9eb750c028e87f73773568a18d53101cefff57dd  /home/shulgin/grail/.work/p9-astra-t43/tasks/generic_btree/TASK.md
340a44594b55181e439093b1cd48005c45669d0c8e2c8ba70d4a61c9f55c063c  /home/shulgin/grail/.work/p9-astra-t43/tasks/http_server/TASK.md
30a0f901bf20d5005ac847377b028732f47c6c42262d3fcb34fe4b54ed98a289  /home/shulgin/grail/.work/p9-astra-t43/tasks/zero_alloc_codec/TASK.md
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  /home/shulgin/grail/.work/p9-astra-t43/work/clib_cli/libmini_crc.a
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /home/shulgin/grail/.work/p9-astra-t43/work/clib_cli/mini_crc.h
```

### Handoff inventory · `audit/handoff.sha256`

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
365874dbb9ec694b96a01d9d5e020df85c86b4bec3ef9fb2d0007ea3c36debba  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
62be32251c6159327e88563ca07705a2cf6347cf1729158c83defe1e98608414  work/generic_btree/main.grl
aec85f8862baf6a11c000e77d4bf15eff9a3533e6c7e31380b211dd8c620f487  work/http_server/main.grl
340b56368920b9762ff831b82ad5b4bce7da79bef833c528b0c3a0c31e64146f  work/zero_alloc_codec/main.grl
```

### Public documentation · `audit/public.sha256`

```text
21fe0be0416ebb4d5db87d7ae6bef7dd632a7c87e06e94db3afcd72677844f83  /home/shulgin/grail/.work/gate4-f9edfab62/checkout/docs/composition-tables.md
773bf791c2a5a9481afd9450ff699529add71cab594967691c65a87bc64f4bc1  /home/shulgin/grail/.work/gate4-f9edfab62/checkout/docs/contracts-guide.md
7a6f4174b80d3cd3bf975d8844fc4b95b6a8298f466701c83775556b405cd625  /home/shulgin/grail/.work/gate4-f9edfab62/checkout/docs/defaults.md
7da7f845b78ba32d87389f4a423bea1813fcfdffe0cc84622410846dee97af8f  /home/shulgin/grail/.work/gate4-f9edfab62/checkout/docs/design-rules.md
1a788789e2a2fab420c92b30736ad58bda00a266d38367029bd5efdf29cb3d7f  /home/shulgin/grail/.work/gate4-f9edfab62/checkout/docs/ffi.md
4b8cb46c8f89914cfdf10ced6f2aa3e4a98148aebeb3987ea59801f0d1d98b90  /home/shulgin/grail/.work/gate4-f9edfab62/checkout/docs/packages.md
d632b1970681d87e4750325cc86685663adc8ae6bf7c39a8ae8d02c6b1d71f3d  /home/shulgin/grail/.work/gate4-f9edfab62/checkout/docs/reference.md
e585c4a9aa8aa556919f701148a23b67d8a310fde998336f69812d06d0945fd7  /home/shulgin/grail/.work/gate4-f9edfab62/checkout/docs/style.md
74788b8be1778f02e0b18c0b54c0c421244374a2b4f3226b2926f912ae082f8b  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/bindings.md
7c93f68373fca452b0c7fce4de0f9cb8d1a9b221d73774fbb6d6993976fe8797  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/bytes-and-text.md
e80137fd172cb3150ea427c2e0a84a7c573a6a1d8e2080c2fa86e109e5f33ff3  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/cheatsheet.md
d4dd3cf42f9b8d22bd9d2ac16e21c9c288e39a6064e5743012d0dcff5acc51b0  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/cleanup-and-boundaries.md
f39885103a729880f8f9dd44bfcb56a7f4cb98f958cafd565b70a23a1972bd06  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/closures.md
f4772319c4230eea307711f4fcdbb99bd7a5bb9b3619bef314fcae12046812e1  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/collections.md
ff7ac66e11a28141178d53b7067a7f9115868ff0e4738cef0d6f3c7a95dbd511  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/compile-time.md
bed02225db7316aafb0b7c3cf29fc582ff27444fb2844aff883af0161320dbcc  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/concurrency.md
14ea842d0b41e9dc16b65a835ac7b519d7ff240fb2b5b488f881400182e5c48b  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/control-flow.md
c43cea025bcf4d33ba48f1dcf71e664453e3fcdbb71d0ed7b3cca573e252b2da  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/enums-and-errors.md
3cba272ad22063a08cad6cf3c42defb73f64625f4e22a912f50c9d046d47c02a  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/ffi.md
24129b9f709bd1864966bfdad5073460710878ff99975a082dad6ffb6ea27a13  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/functions.md
5a7d22fe29c4fea98b8afcdf9511eaa57ac6e02c2e9894b687978c7a20f9a979  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/generics.md
c91f2ebf22f91213f63357b7390c0c94ae092f6ae1c493ae5647d745c4ad02d2  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/host-io.md
a2b620d0892366928940bca4f3db1112144313aad08fe6c0e1ad4bba4735e467  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/hot-reload.md
90c19b5d4b73209050123b70c7fb07bef23486b1b53e20c4293202c2591cff93  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/introduction.md
9cb1425cba477c7f53dd4c3f49f22bbb208111f9e554c6f2a374662631a3653e  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/iteration.md
1d17bb2312d9f311010c8d9ae9fcf8af2054fbfb89ad693c2ea1da5d16d126cb  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/methods.md
ad4c34c8edfba837d913481fccd05bc1df3ded926119f3d4a6f49df0109b94ce  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/modules.md
1a53469519fd52f2d368640000439fac73d2e200ca11cfbf7c466b3bc4c43a40  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/numbers.md
9e8c158c4b55b7f3ddac9bd749ad257f98962bf3fc29b7c79e1ef36deb888cea  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/ownership.md
51794bd217f4d5ec622da43a84d96d0571a189c95e3ffa6fef3a771c43c35233  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/packages.md
d93cdc2afc51ef22e4068335fd11306438d977d1c88db926fdefabc0eb59ea18  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/performance.md
1580878a5d3c9a041e94734fbe546c6d0e6ed5bf099728f0c94d7ba48f91f6f6  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/records-and-vectors.md
f35144c7239610144d39be9815d4cf3a94977390ce4d5859c1f425de6d9d41b9  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/refinements.md
d4b70b8c4f3e177040b82ff238276831f958a5b8d0d53e91d83fa4d6dd438e00  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/standard-library.md
e30f6f0ac2db0681f9aee24298e393a103d12c007dbb58109befcebc8fc8d6fe  /home/shulgin/grail/.work/p9-astra-t43/_book_rendered/views.md
```

### Key receipts · `audit/evidence.sha256`

```text
8ed6a048fd1f0bc21e8b1eadc590c621a1e63b531a8de80ba706de6a700e7ec6  audit/http_server.final
0c8771b9bae7b797fb134fac11e46d3327ee07d95dc3e4bf922a09059e8deabe  audit/http_server.calls.json
d1cbd4ea537e32038c36a35833fe0c2f2922a40ce89fb6544307b2b31fc7986e  audit/generic_btree.final
fe7be8b9a1dd53450a18bfb0efc6240f2512fafca892d179a4c14e9545b820a3  audit/generic_btree.calls.json
cb17fb13c16bd43cfbb44a6c7542f79a22db1190b8c312f7e1ccef754ec4efc3  audit/zero_alloc_codec.final
40dde5d5adae4a3d84baf50a2e11658f392a55381fb554c49ed58dd175c09ccf  audit/zero_alloc_codec.calls.json
e42996e727cfa8cb0bc1816907748763db593383d4a7aee6944265f7af8a36c7  audit/clib_cli.final
31af7b90a4d9e0178ba1f5bcf5d096897b35b553bcbf32d58a54d4c953858c46  audit/clib_cli.calls.json
ee5eb8b56d983767eeac894ca64dd4a5847f2db4a62684888bec7471469edb24  audit/quality.log
ecac6eae8f7b96b62aa518143be35010dac477400c814aa251eaeb645d31da45  audit/launch.json
f99a6de5f17e9047c78a53e2d93d945807fc3c96380236b332128d101b663b10  audit/list.json
c007b95f32b684086d75d20d14d6b9c9d633ac1f1af711b68f9a973fb730ff19  audit/snapshot.py
eea94430ad242fffdc1bdf90cacaf4c51646aee41e1adba8c24ca72080c16e61  audit/quality.py
860c8dc21e2ccdcd2542296582c3f19bc5ddbf60d7c5777ce0a704f9429cdbe8  audit/sessions.py
275eb84dc11c9340e75cffef8a9a4d192e88b5f26b6ab9b9f1a7365cc83a030e  probes/cli/deep.py
b34c25f3a979c0a731f0bcf2c675f84f6160a020a816b73afef93456fb60601b  probes/cli/deep.py.log
bd1e83620d5e44e7fb22f4434b094dfd788153eab28a60ad16c7c9945356b52c  probes/codec/deep.py
5b9f2b6e33c66804a7516791c573106d01562f076b7f755f673c6d8d60d6f991  probes/codec/deep.py.log
64dda5bc471a61929249380208e22205ff69cfee44f50a3c25cab56942f36f2a  probes/http/deep.py
dcca5ebff6eb4c1370f855f3c6be53918acde0792e873ee051071e4186ad89a1  probes/http/deep.py.log
3ec667d51d2fe06a654149031eb794737d5966b923c2c59097bc4793c4ebc3d6  probes/tree/deep.py
fa4cfd62ba5be2d04aac5983c3c68011b276813c8b618cc5f60e5dd4899988af  probes/tree/deep.py.log
b1577853b4800d347c691ef1d22c9e7b0d58d09ec11257084ba54883bdd153f3  probes/friction/case.log
9e17cf6010133ea6af97cf63dcc1b430bef5751c0082822c8de67c4fb9262cb4  probes/friction/contracts.py.log
3902256702cbaf46d4c79424ef5cd348f81ca8419f1d4913be2603eb78bf68ad  probes/friction/corpus.log
e5b0775abeb1a5731cf6adee4743ec322a5d2e187c6d1d71f0bc41bbbf334fc9  probes/friction/diagnostic.log
c39fe494a578c5a8aad3a04e9a7ba85b6e64b891456ca265fe59d16d98b369f0  probes/friction/dispatch.log
4e8eea59e1ac44b2c7cb1510ea69cea1c8597f19af10acfc6c5ba6d81c0112c8  probes/friction/inspect.log
387aff9c58d87727016f7359f15645ea2656a47bf3a36d7086860b9bbfe8be74  probes/friction/scalar.log
4318d129d41e15ccc72a3bd6c8d04814e8163596688537fd459bc0ecda153142  probes/friction/vector.log
```

## Appendix B · Verbatim tester handoffs

Each fenced block contains the complete final message, including original formatting, caveats, commands and any tester judgments. The earlier coordinator rulings govern the counts.

### http_server · `01a2c26f-6540-7fe2-b9d4-738e1feff228`

~~~~markdown
## Delivery

Implemented and verified `/home/shulgin/grail/.work/p9-astra-t43/work/http_server/main.grl`.

**All requested functionality passed testing.** The submission directory contains only `main.grl` (3,703 bytes). There were no original inputs to preserve. All test scripts, binaries, intermediate source versions and compiler caches are in the designated temporary directory.

The server uses Grail's `socket` API and `task_scope`. Each handler owns its stream and closes it with `defer`. Shutdown wakes the listener's pending `accept` without cancelling handlers; the listener is closed after all handlers finish.

## Verification

All commands were dispatched through `borg.exec` on `archlinux` with the exact mandatory export/CD prefix. The following are the exact command bodies following that prefix in my final verification run:

```sh
set -e
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/release"
for exe in "$TMPDIR/server" "$TMPDIR/release"; do
    python3 -IBS "$TMPDIR/lifecycle.py" "$exe"
    python3 -IBS "$TMPDIR/bodies.py" "$exe"
    python3 -IBS "$TMPDIR/stress.py" "$exe"
done
ls -la "$W"
```

**Overall exit status: 0.** The formatter reported no differences; the checker printed `ok`. Both native builds succeeded without warnings or errors.

| Test | Result, both builds |
|---|---|
| Flushed `LISTEN <port>` received through a pipe | Pass |
| Health, echo, shutdown, unknown paths and wrong methods | Pass |
| Exact HTTP status, CRLF framing, byte-counted `Content-Length`, `Connection: close`, body and EOF | Pass |
| Empty, nested, percent-encoded, Unicode and 20,000-byte echo messages | Pass |
| Fragmented request headers and terminators | Pass |
| Early client disconnects and TCP resets | Pass |
| 256 requests from 24 concurrent clients while 12 other requests were incomplete | Pass |
| Refusing new connections after `bye`, then successfully finishing all 12 outstanding requests | Pass |
| Fragmented POST body while another client receives health response | Pass |
| 1,024 sequential connections with `RLIMIT_NOFILE=64` | Pass |
| Large, truncated and invalid-length request bodies; header-size boundaries | Pass |
| Eight concurrent shutdown requests alongside eight incomplete GETs | Pass |
| Idle client during shutdown | Pass; exited after 3.003 s and 3.007 s respectively |
| Clean shutdown, exit status 0, no unexpected stdout or stderr | Pass |

The low-descriptor-limit test provides additional practical evidence against descriptor leakage, alongside Grail's linear ownership checking.

## Friction report

### 1. Initial documentation search missed the networking material — **none**

This was my own search-string escaping mistake, not a Grail problem.

My initial search was dispatched using an ordinary Python triple-quoted string containing:

```sh
rg -n -i 'listen(er)?\b|\btcp\b|http server|tcp_' "$B"/*.md "$H"/docs/{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md | sed -e "s|$B/||g" -e "s|$H/docs/||g"
```

The Python string interpreted `\b` as a backspace rather than preserving the regex word boundary. The only result was the `net` grant row in `packages.md:125`, initially making the socket documentation look absent.

I broadened the search to include `socket`, then confirmed the original expression worked when dispatched as a raw Python string.

The relevant documentation was actually extensive:

- `$B/standard-library.md:77–137` — socket API, timeouts, shutdown and descriptor ownership.
- `$B/standard-library.md:162–187` — complete read/write/close example.
- `$B/concurrency.md:440–486` — task lifetime and direct listener shutdown pattern.

Compiler output: not applicable.

### 2. First implementation replied before receiving a complete POST body — **none**

This was my implementation oversight. The initial version considered a request complete as soon as the header terminator arrived.

Original source, preserved in `$TMPDIR/first.grl:55–59`:

```grl
if buf[start..used].contains(b"\r\n\r\n") {
    if Some((line, _)) := buf[..used].split_once(b"\r\n") {
        route(&stream, listener, line);
    }
    return;
}
```

The initial compiler commands succeeded:

```sh
"$C" check main.grl --deny-warnings
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
```

Initial check output included:

```text
ok
Finished check in 1.02s (9 cached, 9 checked)
```

There were no compiler diagnostics, appropriately: this was a protocol-level issue.

Exact reproduction:

```sh
cp "$TMPDIR/server" "$TMPDIR/first-server"
python3 -IBS "$TMPDIR/bodies.py" "$TMPDIR/first-server"
```

The client declared a seven-byte request body but initially sent only two bytes:

```python
s.sendall(b'POST /shutdown HTTP/1.1\r\nHost: local\r\ncOntEnt-LeNgTh: 7\r\n\r\npa')
```

Observed output:

```text
startup LISTEN 43099
response before last 5 bytes: b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye'
clean shutdown, status 0
```

I added case-insensitive `Content-Length` parsing, bounded body draining, and a shared deadline for the entire request (`main.grl:38–95`).

Retest:

```sh
python3 -IBS "$TMPDIR/bodies.py" "$TMPDIR/server"
```

```text
startup LISTEN 45599
body pending; still serving clients
clean shutdown, status 0
```

Relevant documentation: `$B/standard-library.md:91–110,162–187` explains partial reads and gives a minimal HTTP example; `$H/docs/reference.md:214–220` documents splitting, trimming and integer parsing. The example is illustrative rather than a complete HTTP parser, so I would not classify this as a documentation defect.

### 3. Byte-slice case conversion was slightly unclear — **doc**

For HTTP header matching, I wanted to lowercase a borrowed byte slice without needing to turn arbitrary network input into validated text first.

I searched with:

```sh
rg -n 'to_lower\(|to_ascii_lower\(|ignore_ascii_case|[Cc]ase.insensitive|ascii_lower|[Tt]ime::Instant|\.elapsed_ms\(' "$B"/{bytes-and-text,cheatsheet,standard-library,concurrency}.md "$H/docs/"{style,reference}.md | sed -e "s|$B/||g" -e "s|$H/docs/||g"
```

`$B/bytes-and-text.md:138–148` lists the available byte-text methods, and `$H/docs/reference.md:228–229` distinguishes ASCII and Unicode case mapping, but I did not find an equally explicit signature and semantics for `to_lower()` on `&[u8]`.

I used this directly (`main.grl:49`):

```grl
if Some((name, value)) := field.split_once(b":") && name.to_lower() == b"content-length" {
```

Command:

```sh
"$C" check main.grl --deny-warnings
```

Output:

```text
ok
Checking [18/18] main
Finished check in 0.15s (17 cached, 1 checked)
```

Mixed-case header tests passed. This was minor documentation uncertainty, not a compiler failure or a demonstrated runtime bug. An explicit byte-slice example or signature would have removed the uncertainty.

### 4. Shutdown and output-flushing API choices — **none**

Initially I needed to establish whether graceful shutdown required cancellation, an atomic flag with timed polling, or a listener operation, and whether stdout needed an explicit flush. Both questions were answered by the allowed materials:

- `$B/concurrency.md:462–486` explicitly shows the borrowed listener and moved stream pattern.
- `$B/concurrency.md:520–522` recommends read timeouts to prevent idle clients holding shutdown open.
- `$B/standard-library.md:114–118,125–135` distinguishes shutdown from consuming `close()`.
- `$B/host-io.md:26–29` and `$B/standard-library.md:434–435` explicitly explain unbuffered stdout.

No workaround or failed compiler invocation was necessary. The first implementation of the task-capture and linear-close pattern compiled unchanged.

### Remaining limitations and negative findings

The implementation deliberately handles one request per connection, uses a 32 KiB header limit and three-second request/write deadlines, and echoes raw path bytes without percent-decoding. It is a server for the specified routes, not a general-purpose HTTP implementation; it does not implement chunked request decoding or persistent connections.

**No Grail compiler bugs, runtime bugs, poor diagnostic messages, or blocking language limitations were encountered.** There were no failed Grail compiler invocations, formatter failures, unexpected process aborts, or unresolved test failures.
~~~~

### generic_btree · `01a2c26f-654c-7cd7-be0e-d082d877bb4b`

~~~~markdown
**Completed and verified.** The submission is `/home/shulgin/grail/.work/p9-astra-t43/work/generic_btree/main.grl`. It is the only file in the submission directory; there were no original inputs.

### Implementation

- Generic `BTree<K: order::Ord, V>` with minimum degree 3, recursive nodes, median promotion, and root splitting.
- All requested methods, including borrowed `get`, replacement returning `Some(old)`, and in-order traversal through a mutable callback.
- Natural `<` and `==` comparisons on generic keys, without manual comparison-interface calls.
- Both required test cases in `main()`, including all five overwrites, all lookups, and exact traversal order.

The implementation does not delegate to a standard-library tree.

### Verification

Every test passed. Native development, native release, and checking-interpreter executions all exited **0** and produced byte-for-byte identical stdout:

```text
OK u64=50 str=10 sorted=true
```

All commands were executed through `borg.exec` on `archlinux`, with the exact mandatory export/CD prefix supplied in the request. The following are the command bodies after that prefix.

**Formatting and checking:**

```sh
"$C" check main.grl --deny-warnings
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" check main.grl --no-cache --deny-warnings
cmp "$TMPDIR/first.grl" main.grl
```

All exited 0. Checks reported `ok`, without warnings. `first.grl` was a temporary copy of the original implementation before formatting; `cmp` confirmed the formatter did not need to change it.

**Native and interpreter execution:**

```sh
set -eu
ulimit -c 0
cd "$TMPDIR"
printf 'OK u64=50 str=10 sorted=true\n' > expected.txt

"$C" build "$W/main.grl" --deny-warnings -o "$TMPDIR/tree"
./tree > native.out
cmp expected.txt native.out

"$C" run --check "$W/main.grl" > checked.out
cmp expected.txt checked.out

"$C" build "$W/main.grl" --release --deny-warnings -o "$TMPDIR/tree-release"
./tree-release > release.out
cmp expected.txt release.out
```

All three comparisons passed.

**Additional structural stress tests:**

I wrote a separate test harness, `extra.grl`, in the designated temporary directory, retaining the submitted tree implementation unchanged and substituting the test entry point.

```sh
set -eu
ulimit -c 0
cd "$TMPDIR"
sed '/^fn main()/,$d' "$W/main.grl" > stress.grl
cat extra.grl >> stress.grl
"$C" check stress.grl --deny-warnings
"$C" build stress.grl --overflow=checked --deny-warnings -o "$TMPDIR/stress"
./stress
```

Exact test output:

```text
mode=0 size=2048 depth=6
mode=1 size=2048 depth=5
mode=2 size=2048 depth=4
extra checks passed
```

These covered:

- 2,048 ascending, descending, and permuted keys per run.
- Node occupancy, child counts, equal leaf depths, and total entry counts.
- Empty-tree traversal and lookup misses.
- Overwriting every inserted key, checking the previous value and unchanged length.
- Strictly ordered traversal with corresponding updated values.
- 256 owned string keys with owned string values.
- Floating-point NaN replacement and signed-zero equivalence.

The harness and build products remain outside the submission directory, under `$TMPDIR`.

### Candid friction report

**No Grail compiler errors, warnings, failed Grail attempts, documentation defects, unsupported requirements, or misleading diagnostics were encountered.** The first complete implementation passed the checker and native execution without source corrections.

There was one minor non-Grail issue, plus several language details worth recording as a newcomer.

#### 1. Python dispatcher escape warning — category: `none`

My documentation-search dispatcher initially used a non-raw Python string containing regular-expression escapes. The exact invocation was:

```python
run('''rg -n 'recursive|split_off|\.insert\(|\.pop\(|get<a>|get\(&self|elision|is_none|\.replace\(|mem::replace|FnMut|^#.*[Gg]eneric' "$H/docs/reference.md"; rg -n 'recursive|split_off|\.insert\(|\.pop\(|get<a>|get\(&self|elision|is_none|\.replace\(|mem::replace|FnMut' "$B"/{methods,ownership,records-and-vectors,enums-and-errors,views,closures}.md; rg -n 'grail (fmt|check|build|run)|--out| -o |--cache' "$B/introduction.md" "$H/docs/style.md"''')
```

Dispatcher warning:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The remote search succeeded with exit 0. I used raw Python command strings subsequently. This was my dispatcher quoting mistake, unrelated to Grail; no Grail compiler diagnostic or applicable Grail documentation reference.

#### 2. Generic comparison and floating-point equivalence — category: `none`

I needed to establish whether `order::Ord` alone supplied equality, and whether comparing owned fields against borrowed generic keys would consume anything.

The relevant documentation was explicit:

- `$B/generics.md:237–248` — borrowing operator operands, `Ord` implying `Eq`, and NaN ordering.
- `$H/docs/reference.md:770` — `Ord` derivation and total ordering.

The submitted source at `main.grl:25–33` uses:

```grl
if entry.key < key {
    continue;
}
return (i, entry.key == key || !(key < entry.key));
```

The second disjunct handles total-order equivalence where IEEE equality is false. This is intentional behavior, not a compiler workaround. The generic comparison compiled directly, and the additional NaN test passed.

#### 3. Recursive ownership and moving entries during splits — category: `none`

Initially I needed to determine whether recursive nodes required explicit boxing, and how to split without copying generic keys or values.

The answers were available in:

- `$B/records-and-vectors.md:35–45` — vectors already provide the required recursive indirection.
- `$B/records-and-vectors.md:58–76` — `insert`, `pop`, and `split_off`.
- `$B/ownership.md:215–218` — `mem::replace` for moving an owned value out of a mutable place.
- `$B/generics.md:72–80` — generic constructor type arguments and inference.

These documented forms worked directly in `main.grl:49–59`, `61–74`, and `108–119`. No `Copy` or `Clone` bound on the tree was needed.

#### 4. Recursive traversal callback ownership — category: `none`

The unfamiliar point was how to forward a stateful callback through multiple recursive calls without consuming it.

- `$B/closures.md:221–232` explicitly describes the recursive traversal pattern.
- `$H/docs/reference.md:749–753` explains borrowing and repeatedly forwarding a callback.

The resulting signatures are:

```grl
fn walk(&self, visit: &mut FnMut(&K, &V))
fn in_order(&self, mut visit: FnMut(&K, &V))
```

Both worked as documented, including closures mutating captured counters.

#### Overall newcomer assessment

The rendered documentation was unusually well matched to this task. In particular, its examples of recursive child vectors, generic constructor syntax, ordered comparisons, and recursive `FnMut` traversal eliminated several potential ownership and inference pitfalls before they became errors.

**Candidate totals:** `doc` 0, `limitation` 0, `bug` 0, `poor-message` 0. The only actual warning was the ordinary Python dispatcher mistake described above.

No brief or documentation edits, project commits, or additional submission files were made.
~~~~

### zero_alloc_codec · `01a2c26f-6557-7c92-a132-824756e4aa62`

~~~~markdown
## Delivered

Implemented and verified `/home/shulgin/grail/.work/p9-astra-t43/work/zero_alloc_codec/main.grl`.

The submission directory contains **only `main.grl`**. It was initially empty. All build artifacts, test harnesses and captured output are in the designated temporary directory.

The implementation includes the requested enums, checked `Kind::from_u8` conversion, `$no_alloc` encoder and decoder, and all seven required verification cases using a stack `[64]u8` buffer. It also checks the actual encoded bytes, independently of round-trip equality.

| Packet | Wire format | Size |
|---|---|---:|
| Ping | Kind, big-endian `u32` | 5 bytes |
| Data | Kind, big-endian `u32`, big-endian `u16`, tag | 8 bytes |
| Ack | Kind, big-endian `u32`, boolean byte | 6 bytes |

## Verification results

| Test | Result |
|---|---|
| Formatter check | PASS |
| Compiler check with warnings denied | PASS |
| Strict refinement check | PASS |
| Allocation effect report | PASS — zero offending paths |
| Native build and execution | PASS, exit 0 |
| Byte-for-byte stdout comparison | PASS |
| Empty stderr | PASS |
| Additional boundary tests | PASS |

Exact program stdout, including a terminating newline:

```text
OK roundtrip=3 errors=4
```

The compiler's allocation report was:

```text
offending call paths for $no_alloc from main::main (0 leaves, 0 sites)
  clean (no offending call paths)
```

The additional temporary harness tested all 256 possible one-byte kind values, every insufficient input and output length for the tested packets, exact-fit output slices, unchanged buffers after failed writes, surrounding sentinel bytes, trailing input bytes, maximum integer values, and both boolean values.

Its stdout was `OK edges`, exit 0.

## Exact test commands

All commands were dispatched through `borg.exec` on `archlinux`, with the required prefix on every invocation:

```sh
export H=/home/shulgin/grail/.work/gate4-f9edfab62/checkout C=/home/shulgin/grail/.work/gate4-f9edfab62/checkout/.work/native/c28b6387a7efd546307fd30a/grail B=/home/shulgin/grail/.work/p9-astra-t43/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t43/work/zero_alloc_codec TASK=/home/shulgin/grail/.work/p9-astra-t43/tasks/zero_alloc_codec/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t43/tmp/zero_alloc_codec GRAIL_CACHE_DIR=/home/shulgin/grail/.work/p9-astra-t43/tmp/zero_alloc_codec/cache
export TMP="$TMPDIR" TEMP="$TMPDIR" PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
cd "$W" || exit 1
```

Formatting and initial check:

```sh
"$C" fmt main.grl && "$C" check main.grl --deny-warnings
```

Native execution and exact-output verification:

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --report effects:alloc:main::main
"$C" build main.grl --deny-warnings -o "$TMPDIR/codec"
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
"$TMPDIR/codec" > "$TMPDIR/actual" 2> "$TMPDIR/err"
cat "$TMPDIR/actual" "$TMPDIR/err"
cmp "$TMPDIR/expected" "$TMPDIR/actual"
test ! -s "$TMPDIR/err"
```

Additional boundary tests, with the original temporary test source retained at `$TMPDIR/edges.grl`:

```sh
set -e
"$C" build "$TMPDIR/edges.grl" --deny-warnings -o "$TMPDIR/edges"
"$TMPDIR/edges"
```

Final strict check and formatting verification:

```sh
set -e
"$C" check main.grl --deny-warnings --strict-refinements
"$C" fmt --check main.grl
ls -A "$W"
```

The final check printed `ok`; the formatter check was silent; the directory listing contained only `main.grl`.

## Candid newcomer friction report

**No compilation failures, runtime failures, warnings, formatter failures, or required workarounds occurred.** The first implementation passed compilation after formatting. I encountered the following minor interpretation and discovery points.

### 1. Endian helper preconditions — primary category: doc

The wording in `$B/bytes-and-text.md:243–253`, particularly:

> so a short buffer is refused where the call is written, with no manual bounds check

initially left a question about whether an insufficient buffer would be rejected statically or checked dynamically, and whether an ordinary early-return length guard would suffice for the compiler's proof.

`$H/docs/reference.md:190–200` documents the individual preconditions. `$H/docs/contracts-guide.md:151–152` clarifies the distinction between ordinary runtime checking and strict proof requirements.

Relevant successful source (`main.grl:36–44`):

```grl
.Data { seq, len, tag } => {
    if out.len() < DATA_SIZE {
        return CodecErr::BufferFull;
    }
    out[0] = Kind::Data.u8();
    out.store_u32_be(1, seq);
    out.store_u16_be(5, len);
    out[7] = tag;
    DATA_SIZE
},
```

Verification:

```sh
"$C" check main.grl --deny-warnings --strict-refinements
```

Compiler result:

```text
ok
```

**Resolution:** Ordinary early-return guards work and are sufficient even under strict refinement checking. No extra assertions, unsafe operations or manual bit shifting were necessary.

This is a minor documentation clarity candidate, not a compiler defect. An example combining a length guard, typed error return and endian helper would have made the intended usage immediately obvious.

### 2. Wire-layout details not specified by the brief — primary category: none

`TASK.md:4–6` specifies the packet fields and big-endian encoding, but does not explicitly define a boolean's wire representation, whether `Data.len` implies trailing payload bytes, or whether the decoder must reject trailing bytes.

I used declaration-order fields, encoded booleans as `0`/`1`, decoded nonzero as true, treated `Data.len` as the declared numeric field only, and accepted trailing bytes after a complete packet.

Relevant source: `main.grl:21–24,46–53,71–82`.

This is ordinary protocol interpretation, not a Grail language or documentation issue. The additional harness verified these chosen semantics. There was no compiler error or failed attempt.

### 3. Allocation-safe verification idioms — primary category: none

As a newcomer, I needed to establish whether derived structural equality, matching borrowed packet payloads, array-to-slice conversion, and assertion/expect operations could all be used inside `$no_alloc` functions. The information was spread across several documents, but it was available and accurate:

- `$B/enums-and-errors.md:43–49,473–483` — checked discriminant conversion and scalar bindings through shared references.
- `$B/records-and-vectors.md:279–304` — fixed-array initialization and allocation-free slice conversion.
- `$B/views.md:117–118` — slice equality.
- `$H/docs/reference.md:253–257,763–769` — structural equality derivation for enum variants.
- `$H/docs/reference.md:106,1157` — binary byte literals and allocation-safe assertions/expectations.

Relevant successful source (`main.grl:86–92`):

```grl
$no_alloc fn roundtrip(pkt: Packet, out: &mut [u8], expected: &[u8]) {
    n := encode(&pkt, out).expect("packet fits in the test buffer");
    wire := out[..n];
    assert(wire == expected);
    decoded := decode(wire).expect("encoded packet is valid");
    assert(decoded == pkt);
}
```

The allocation-report command above confirmed zero offending call paths, including verification and printing. This was normal introductory API discovery, not a limitation or workaround.

### Remaining categories

- **Bug:** None encountered.
- **Limitation:** None encountered.
- **Poor-message:** None encountered; no diagnostic errors were produced.
- **Ordinary coding mistakes or failed attempts:** None.
- **Other workarounds or unresolved issues:** None.

No brief or documentation edits, project commits, or changes inside the compiler checkout were made.
~~~~

### clib_cli · `01a2c26f-6564-7f30-826c-5c80b3a65b4c`

~~~~markdown
## Handoff — completed

Delivered **`/home/shulgin/grail/.work/p9-astra-t43/work/clib_cli/main.grl`**.

The submission directory contains exactly:

- `main.grl` — new Grail implementation, 32 lines.
- `mini_crc.h` — original, unchanged.
- `libmini_crc.a` — original, unchanged.

The implementation declares all three C bindings and the matching `$c struct MiniStats`, reads byte-exact file paths, calls `mini_stats` and `mini_fnv1a64`, checks the C return status, and prints the requested decimal fields. Missing arguments and unreadable files produce recoverable errors on stderr.

**Formatting, warning-free checking, development build, release build, and all 28 final runtime checks passed.**

### Exact verification commands

All commands were dispatched through `borg.exec` on `archlinux`, with the exact mandatory export/CD prefix from your instructions.

```sh
sha256sum mini_crc.h libmini_crc.a | tee "$TMPDIR/inputs.sha256"

"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl -o "$TMPDIR/clib_cli" --deny-warnings

python3 -B "$TMPDIR/test_cli.py" "$TMPDIR/clib_cli"

"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
"$C" build main.grl -o "$TMPDIR/clib_cli-release" --release --deny-warnings
python3 -B "$TMPDIR/test_cli.py" "$TMPDIR/clib_cli-release"

sha256sum -c "$TMPDIR/inputs.sha256"
ls -1A "$W"
```

The independent test harness remains in `$TMPDIR/test_cli.py`, outside the submission. It calculates expected CRC32 using Python's `zlib.crc32`, performs its own FNV-1a 64-bit calculation, and checks exact stdout bytes, stderr, and exit status.

Compiler results:

```text
Finished check in 0.99s (7 cached, 10 checked)
Finished /home/shulgin/grail/.work/p9-astra-t43/tmp/clib_cli/clib_cli in 0.90s (7 cached, 10 compiled)
```

The subsequent uncached check returned `ok`. Release compilation reported:

```text
Finished /home/shulgin/grail/.work/p9-astra-t43/tmp/clib_cli/clib_cli-release in 3.39s (7 cached, 10 compiled)
```

No compiler warnings or errors.

### Runtime results

| Test case | Development | Release |
|---|---|---|
| Empty file | Pass | Pass |
| `123456789` | Pass | Pass |
| Single `0xff` byte | Pass | Pass |
| Binary data, spaces and Unicode filename | Pass | Pass |
| All 256 byte values | Pass | Pass |
| Non-UTF-8 filename with extra CLI argument | Pass | Pass |
| 262,403-byte binary file | Pass | Pass |
| 17 MiB file, byte sum exceeding 32 bits | Pass | Pass |
| Missing argument | Pass | Pass |
| Missing file | Pass | Pass |
| Missing non-UTF-8 filename | Pass | Pass |
| Empty filename | Pass | Pass |
| Directory instead of file | Pass | Pass |
| Permission-denied file | Pass | Pass |

Both harness runs reported `14 checks passed`.

Representative exact successful output for `123456789`:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

Empty file:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

The six error cases all exited with status 1, empty stdout, and these respective stderr messages:

```text
error: missing file path (usage: clib_cli FILE)
error: cannot read file: missing.bin: not found
error: cannot read file: missing-\xfe: not found
error: cannot read file: "": not found
error: cannot read file: .: is a directory
error: cannot read file: denied: permission denied
```

### Friction report

**No Grail compiler bugs, language limitations, poor diagnostics, or confirmed documentation defects encountered.** The Grail implementation formatted, checked, compiled, linked and produced correct checksums on its first attempt. There were two minor non-Grail issues, recorded below.

#### 1. Hexadecimal escape letter case in my test expectation

**Primary category: none — ordinary test-author assumption.**

Command:

```sh
python3 -B "$TMPDIR/test_cli.py" "$TMPDIR/clib_cli"
```

Original test source, line 42:

```python
run([b'missing-\xfe'], error=b'missing-\\xFE')
```

Actual result:

```text
clib_cli [b'missing-\xfe'] exit 1 out b'' err b'error: cannot read file: missing-\\xfe: not found\n'
```

The harness stopped with:

```text
File ".../test_cli.py", line 42, in <module>
    run([b'missing-\xfe'], error=b'missing-\\xFE')
File ".../test_cli.py", line 19, in run
    assert p.returncode == 1 and not p.stdout and p.stderr.startswith(b'error: ') and error in p.stderr
AssertionError
```

References:

- `$B/host-io.md:32–37` describes byte-exact escaping with `\xHH`.
- `$B/standard-library.md:381` describes the same behavior.

I initially assumed uppercase hexadecimal letters from the notation `HH`. The documentation does not actually require uppercase. The emitted lowercase `\xfe` represents the exact correct byte.

Corrected the harness only:

```sh
sed -i '42s/xFE/xfe/' "$TMPDIR/test_cli.py"
python3 -B "$TMPDIR/test_cli.py" "$TMPDIR/clib_cli"
```

Result: `14 checks passed`. No Grail source change was necessary.

#### 2. Python dispatcher string-escape warning

**Primary category: none — ordinary dispatcher quoting mistake.**

During the initial documentation search, I used a normal Python triple-quoted string containing this shell command:

```sh
rg -n 'read_bytes|read_file_bytes|file_read|arg_count|arg_at|args\(|stderr|u64_to_str|u64\.to_str|\.as_ptr|bytes_ptr|\.ptr\(' "$H/docs/reference.md"
```

The dispatcher's Python parser emitted:

```text
<borg-runtime>:6: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The remote search succeeded with status 0. I used raw Python command strings for subsequent dispatches. This was not a Grail diagnostic, and no Grail documentation applies.

### Documentation usability

The following references were sufficient to complete the implementation without guessing at compiler internals:

- `$H/docs/ffi.md:43–56,71–86,225–232` — direct `(const uint8_t *, size_t)` binding through `&[u8]`.
- `$H/docs/ffi.md:369–395,472–518` — C-compatible struct layout and mutable output parameters.
- `$B/ffi.md:95–132,397–404` — practical record-filling example and relative archive resolution.
- `$B/host-io.md:20–37,61–66,119–138` — raw CLI arguments, recoverable reads, and stderr behavior.
- `$H/docs/reference.md:1003–1010,1559–1565,1668–1678` — `.context(...)`, expression-valued unsafe blocks, and fallible entry points.
- `$H/docs/reference.md:1774–1778` — build, check, and format commands.
- `$H/docs/style.md:428–452` — small documented unsafe boundaries and native FFI testing.

The FFI documentation was particularly effective: it explains the exact buffer ABI and output-record pattern needed here. I did not need bindgen, manual pointer arithmetic, separate length arguments, a C shim, or undocumented compiler switches.

### Input preservation

Final verification:

```text
mini_crc.h: OK
libmini_crc.a: OK
```

The original SHA-256 digests are:

```text
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  libmini_crc.a
```

All test fixtures, executables, and test harness files are in the assigned temporary directory. No project commits, brief changes, or documentation edits were made.
~~~~
