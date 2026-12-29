# Grail · Gate 5 · Newcomer Trial 35

**Verdict: NOT CLEAN** · Independent blind trial · 29 December 2026 (UTC, `archlinux` clock)

**Pin:** `dd83b983aacec1ecf50425526da066a7b77b0e23`  
**Coordinator:** `01a2c15d-e9ee-72e9-908f-0635f4026903`  
**Testers:** four fresh direct children, `openai/gpt-6.3-astra`, effort `max`, speed `standard`  
**Execution:** `archlinux`, Linux 7.3.7-arch1-1 x86_64, Bun 1.4.5, Python 3.14.10, Valgrind 3.25.1

All four submissions passed the official grader and all twelve quality commands. That is not enough for this gate. In the rendered book, `bytes-and-text.md:290` says tuple destructuring is not available in a loop header. `iteration.md:90–93` says it is. The very collection in the disputed example works in the checking interpreter and in both native profiles. This single verified public documentation defect independently defeats CLEAN. In addition, the submitted HTTP server closed a valid chunked `POST /shutdown` without a response and remained available for new requests.

## 1. Decision record

| Task | `fmt --check` | `check --no-cache` | `build --no-cache` | Warnings | Official | Independent deep suite |
|---|---:|---:|---:|---:|---|---|
| `http_server` | 0 | 0 | 0 | 0 | PASS · 0 | **FAIL · 1** — HTTP/1.1 boundaries; core concurrency and drain passed |
| `generic_btree` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 0 |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 0 |
| `clib_cli` | 0 | 0 | 0 | 0 | PASS · 0 | PASS · 0 |
| **Passes** | **4/4** | **4/4** | **4/4** | **0 warnings** | **4/4** | **3/4** |

Numbers in the task rows are exit statuses. The HTTP probe's 1 is the test driver's verdict, not a server crash. **Control violations: 0 observed.** No aggregate score, compensation for task success, or allowance for a nonblocking contradiction.

| Attribution | doc | limitation | bug | poor-message | Unique | Of which coordinator-only |
|---|---:|---:|---:|---:|---:|---:|
| Grail public book / compiler / tools | 1 | 2 | 0 | 1 | 4 | 2 |
| Task specification, outside the 35 public files | 1 | 0 | 0 | 0 | 1 | 0 |
| Submitted application, not Grail | 0 | 1 | 2 | 0 | 3 | 2 |
| **All verified trial findings** | **2** | **3** | **2** | **1** | **8** | **4** |

**Counting rule.** Count one primary category per independent verified point. An unavailable checking mode is a limitation even if documented; an incorrect explanation is not excused by correct rejection. A brief-level gap is not a second language-documentation defect. An application failing a valid protocol case is not evidence that the compiler miscompiled it. The four coordinator-only points are a subset, not four more findings. Ordinary choices, documented syntax that worked, test-harness mistakes, speculative risks and repaired errors in superseded drafts are accounted for separately. The decision is unchanged even on a narrow reading that excludes all protocol extensions, task ambiguities and documented limitations.

## 2. Pin, inputs and isolation

All relative receipt paths below start at `R`. `B/foo.md` denotes a rendered chapter; `docs/foo.md` denotes an allowlisted file under `H`. Task source lines mean `work/<task>/main.grl`. The scratch directories and report are not edits to the checkout.

```sh
export H=/home/shulgin/grail/.work/gate4-dd83b983a/checkout
export C="$H/.work/native/4df14e99850b5f2253792c33/grail"
export R=/home/shulgin/grail/.work/p9-astra-t35
export B="$R/_book_rendered"
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" GIT_OPTIONAL_LOCKS=0
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
# Set a distinct stage before doing any work, e.g. stage=deep-codec.
export TMPDIR="$R/tmp/${stage:?set an isolated stage}"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
cd "$R" && mkdir -p "$TMPDIR"
```

All shell and trial file work used `borg.exec(..., host="archlinux")`. The control runtime dispatched remote commands and handled session records; no local shell, build, grader or workspace file operations. No system `/tmp` was selected. Each tester used its task name as stage from its first command; the coordinator used separate stages, including `qa-<task>`, `grade-<task>` and `deep-<suite>`. Ordinary tester/grader builds may use their own caches. No pin build, documentation regeneration, Git history read or pin repair was performed.

**Input boundary.** Only the book was present at the expected root on first inspection apart from scratch setup; missing empty `work`, `probes` and `tasks` were created there, not in `H`. The coordinator read `H/tests/design-completion/newcomer-p5/tasks.json` and emitted only `# <title>`, a blank line and the original brief, per task. The only extra tester inputs were the CLI header and archive. With `D=$H/tests/design-completion/newcomer-p5` and stage `prep`:

```sh
cc -O2 -c "$D/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"
ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"
cp "$D/clib/mini_crc.h" work/clib_cli/
```

`ar t` showed only `mini_crc.o`. The fixture implementation and grading script were not given to the tester. `audit/input.sha256` has six entries. `audit/public.sha256` has the 27 `B/*.md` chapters and exactly `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` under `H/docs/`. Zero residual `{{example:`, `{{source:` or `{{perf:` markers. Both manifests were checked again after the handoffs and at close.

### Static checkout receipts

`GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD` and `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain` ran at all three checkpoints. Status was measured as raw bytes. SHA-256 of `C` at every checkpoint, equal to the expected digest:

`a53c28ee72dc6ad82a1044f5d62d77d01d9363e0c52195b714a1d21c43d922c6`

| Checkpoint | UTC | HEAD | Status bytes | Entries | Added / modified / removed |
|---|---|---|---:|---:|---|
| before | 10:35:50 | exact | 0 | 13,790 | 0 / 0 / 0 |
| after | 10:45:37 | exact | 0 | 13,790 | 0 / 0 / 0 |
| close | 10:58:13 | exact | 0 | 13,790 | 0 / 0 / 0 |

`audit/pin.py` takes `lstat` for `.` and all descendants, including ignored artifacts, without following symlinks. Sorted JSONL rows contain relative name, mode, device, inode, link count, UID, GID, rdev, size, nanosecond mtime and ctime, allocated blocks and link target. Read-sensitive atime is excluded. File-by-file comparison against baseline, not just Git cleanliness. See `audit/{before,after,close}.{txt,status,lstat.jsonl,delta.json}`. Identical sorted fingerprint SHA-256:

`0f5bf6d2e7a390c2bdafc068e6bc4b3bd7c9e96d5569339a8473e328cd7459ed`

### Blind session audit

One concurrent `borg.batch` of four `spawn_agent` requests; all successful, no retry, fallback, helper, steering or reconfiguration. Completion via blocking `borg.wait_agent` events, never a polling or sleep loop. After completion: `borg.list_agents()` plus `borg.inspect_agent(target=<session_id>, include_tools=True, limit=500)` for **each** child. The initial messages exactly matched the isolated instructions. All launch, listing and inspection tuples matched the locked configuration.

| Child | Exact session ID | Messages | Runtime calls | Remote shell dispatches | State |
|---|---|---:|---:|---:|---|
| `http_server` | `01a2c15f-2671-72c3-a3bf-39e27ef3c5e1` | 52 | 25 | 23 | completed · exact lock |
| `generic_btree` | `01a2c15f-2689-7a64-91d8-024cc0a17eb1` | 32 | 14 | 14 | completed · exact lock |
| `zero_alloc_codec` | `01a2c15f-2696-70ee-9f11-c2e1b5110e3f` | 26 | 12 | 11 | completed · exact lock |
| `clib_cli` | `01a2c15f-26a3-7ac0-90f0-ebda9343b785` | 24 | 11 | 10 | completed · exact lock |

The 500-message cap bound none of the transcripts. Because inspection previews shorten tool arguments, I also retrieved the actual tool-call bodies from each child's session journal and reviewed the wrappers, nested scripts, path arguments, edits and destinations, not just self-attestations. `audit/launch.json`, `list.json` (trial rows), `<task>.inspect.json`, `<task>.calls.json`, `audit.py` and `audit.log` are under `audit/`. The B-tree child additionally sent one progress note, not a task exchange. Goal/plan bookkeeping was not shell execution. Three invalid Python dispatches never reached a shell; one HTTP runtime call dispatched two commands. No tester used another task's directory, imported an external solution, followed diagnostic source paths, read forbidden project paths, wrote `H`, invoked a local shell, or communicated with another tester. This is a transcript and filesystem audit, not a claim of kernel sandbox enforcement.

Two large coordinator audit transfers returned a peer link error before a file appeared. Smaller remote writes succeeded and the resulting JSON, exact prompts and final texts were verified. No tester was re-run. A missing `hostname` utility was replaced by `uname -n`; an initial coordinator staging string quoting error was corrected before the briefs were created. These were setup/transport events, not Grail outcomes.

## 3. Submission integrity and grader receipts

The six handoff files were hashed immediately after the testers completed, then compared after grading and at close. These are the **originals**, not rebuilt sources:

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
3da5b80791be6250805e69729622eff5cc80f6802310d8714884b72bc8cf8dde  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
bd34b097572c355657913e2d4271b39ddaceafff1f7c07d06626859504ee0666  work/generic_btree/main.grl
e33924728712b6c9a2a430b5e7dd54d46a58e824e89a9182d67f870101276474  work/http_server/main.grl
b3594d49b732c43be928ea58c05eefe3f575ed5e5aaf15a6418486d06ac75ee9  work/zero_alloc_codec/main.grl
```

`audit/quality.py` ran from `R` with a fresh stage per task and phase. For each `t` the actual quality command shapes were:

```sh
cd "$R/work/$t"
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$R/tmp/qa-$t/app"
```

`fmt` was silent; every `check` wrote `ok` and a newline; each build reported only linking and finishing on stderr. No suppression. Exact argv, cwd, exit status, warning count, cache root and inotify events: `audit/quality.json`. Streams: `audit/<task>.{fmt,check,build}.{out,err}`. Across all commands, zero write events in work directories, zero `cache` or `target` creation/mutation events in the monitored parents, no remaining cache or target in these QA roots. Build products (`app`, `app.o`, `app.s`) were outside `work`. Intentional default `run` targets under probe/grading copies do not contaminate the submissions.

Official grader `H/tools/grade-newcomer-p5.mjs`, SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. Invoked unmodified, with the compiler explicit, on fresh copies of each handoff under `R/grading/<task>` and stage `grade-<task>`. The grader rebuilds its C fixture in the copy; its resulting archive matched the original hash. No grader artifacts went into the tester trees.

```sh
cd "$R/grading/$t"
bun "$H/tools/grade-newcomer-p5.mjs" --task "$t" --dir "$R/grading/$t" --compiler "$C"
```

```text
PASS [http_server]: port=45265, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

All four exited 0 with empty stderr (`audit/grades.json`, `audit/<task>.grade.{out,err}`). The grader's HTTP calls at lines 111–118 are origin-form and its shutdown has `Content-Length: 0`. Its two stdout tasks use trimmed output in dev and release with a source filter (lines 130–145, 217–218). The CLI grade uses two short files and one missing path (lines 148–172). These results do not prove concurrency, tree structure, zero allocation, framing coverage or byte-exact errors.

## 4. Independent deep probes

The following are coordinator-authored tests. For each row, use the environment in §2 with the indicated stage, and run from `R`; the `deep.sh`, generated source, `deep.log` and `deep.rc` for each suite are retained. The CLI and HTTP probes drive the exact uncached QA executables. The other suites keep the original definitions byte-for-byte, replacing only the program's test driver in a separate probe. Full original programs were also checked and executed.

| Stage | Reproduce | Exit |
|---|---|---:|
| `deep-http` | `bash probes/http/deep.sh` | 1 |
| `deep-btree` | `bash probes/btree/deep.sh` | 0 |
| `deep-codec` | `bash probes/codec/deep.sh` | 0 |
| `deep-cli` | `bash probes/cli/deep.sh` | 0 |
| `replay` | `bash probes/repro/replay.sh` | 0; expected failures recorded individually |
| `extra` | `bash probes/repro/extra.sh` | 0; negative checks and live allocation controls |
| `guard` | `bash probes/repro/bounds.sh` | 0; individual results below |

### HTTP — FAIL at the protocol boundary

`probes/http/deep.py:1–80` verified kernel loopback binding, readiness through a pipe, exact HTTP bytes and EOF, wrong methods and paths, empty and 32,000-byte echo, byte-exact nested/non-ASCII echoes with queries, split terminators, the exact 32,768-byte header cap and a byte over, and incomplete or invalid lengths. No partial shutdown. The process under a 96-descriptor ceiling completed 1,500 requests in five batches with 24 workers, then 200 while 16 other clients had partial requests outstanding. A mixed-case `Expect` got `100 Continue`; shutdown waited for byte 98,304, refused new connections after `bye`, then served all 16 held clients. A separate idle client bounded drain at 3.001 s. Both exited 0 without stray output.

**Harness correction:** `initial.py:61` initially failed a too-strong total-FD bound (4 → 6). Repeating with descriptor identities showed the same single listener socket and one each of `anon_inode:[io_uring]` and `anon_inode:[eventfd]` in every post-batch sample; no retained client sockets. RSS in the traced run was 5,188 KiB initially and 8,544 KiB after the last batch. This is finite-run evidence, not proof of constant memory. The corrected test checks the actual socket count. `initial.log` and `deep.log` retain both observations. No application edits.

`deep.py:81–96` then started three more server processes and exercised four standard HTTP/1.1 cases per process. All twelve results disagreed with the expected protocol behavior (three independent root causes, §5). After each silent chunked shutdown, `/health` still succeeded; count-framed shutdown was used for cleanup. All three of those processes exited 0. No unsupported malformed-request behavior is needed to reproduce the failure.

### B-tree — PASS

Original `main.grl:1–126` plus `probes/btree/tree.grl:128–228`. `validate` recursively checked one to three entries, strict local order, every child's key interval, zero or exactly `m+1` children, equal leaf depth and the summed entry count. It checked the first 80 inserts, periodic intermediate states, and final and replacement states. Full traversal checked values and order, not a banner. Empty/missing, every old value, stable size, owned `string` keys **and** values (1,024 replacements plus the empty key), two distinct NaN bit patterns and signed zeros passed. A deterministic mixed workload used an independent 4,096-slot array oracle. Dev output was byte-identical to release:

```text
n=16384 stride=1 height=9
n=16384 stride=16383 height=13
n=16384 stride=1019 height=9
mixed=100000 unique=4096
PASS owners/NaN/zero
```

`run --check` passed on the submitted main and a smaller structural driver (three 128-key orders, 512 mixed operations, 466 distinct keys, ownership and float checks). The full native workload also passed under Memcheck. The independent wrapper `probes/repro/control/btree.grl:230–236` measured `live before=0 after=0` via `task::containment_stats()`.

### Codec — PASS

Unchanged declarations, `encode` and `decode` (`main.grl:1–84`), plus `probes/codec/stress.grl:86–139`. The oracle built big-endian bytes by division/remainder and manually assigned bytes, not the submitted endian helpers. All 65,536 length values, paired extremal sequences, all tag and flag bytes, a separate asymmetric sequence, and all 253 undeclared kinds were exercised. **196,609** packet cases per full run, including every shorter input prefix and insufficient output length for each case, exact-fit writes into offset slices, no partial write, both canaries, and decoded equality. Trailing and noncanonical bytes were characterized, not used to invent an extra error variant. Dev and release printed `PASS codec`; the submitted and reduced suites passed `run --check`.

Both `main.grl` and `stress.grl` gave this result with `"$C" check --no-cache --deny-warnings FILE --report effects:alloc:main`:

```text
offending call paths for $no_alloc from main::main (0 leaves, 0 sites)
  clean (no offending call paths)
```

The negative control `probes/codec/negative.grl:2` changed the storage idiom to untyped `[0u8; 64]` under `$no_alloc`. Check exited 1, `E6221`, named `main -> rt_new -> rt_alloc_unzeroed` and suggested an explicitly typed fixed array. The wrapper `probes/repro/control/codec.grl:141–147` gave `live before=0 after=0`. Both wrappers are **net** allocation tests; the effect analysis plus negative control test the stronger no-allocation property.

### C CLI — PASS

`probes/cli/deep.py:1–26` compared full stdout bytes (including newline), stderr and status against an independent byte-statistics, `binascii.crc32`, and integer FNV-1a oracle. Seed 350235, 23 sizes around boundaries through 1 MiB + 1, 256 byte triplets and six special files: **285/285** exact. Tested first-argument selection, leading hyphen, tab/Unicode, undecodable Unix path, empty input, and sums above 32 bits. The 17,000,011-byte all-255 case produced:

```text
bytes=17000011 sum=4335002805 min=255 max=255 crc=2665914044 fnv=1538729405338342092
```

**10/10** negative cases returned 1, empty stdout and clear stderr: no argument, empty path, absent, directory, permission denied, invalid-UTF-8 missing, dangling link, link loop, non-directory component, overlong name. The main probe uses the real archive. A separate test double (`probes/cli/failure/stub.c`, `deep.sh`) forced `mini_stats` to return −1; unmodified CLI source returned 1 and `error: mini_stats failed`. Independent `probes/repro/control/abi.grl` compared `mini_crc32` and all relevant `MiniStats` fields on `123456789`. A premature field read in `early.grl:8` was correctly rejected (`E0006`).

**Memory evidence and limits.** Native Memcheck on the tree, codec and CLI (`memory.log` in each suite) reported zero detected errors. The statically linked programs also reported zero intercepted heap calls even on the allocating B-tree. I do **not** interpret that as zero actual allocations. The checking interpreter, compiler effects, explicit Grail live counts (`docs/reference.md:1383–1384`), descriptor observations and native oracles carry different evidentiary weight. None establishes a universal absence of leaks or other faults.

## 5. Adjudicated findings and reproductions

### D1 · doc · public book · B-tree F1

`B/bytes-and-text.md:286–292` iterates `text.char_indices().collect()` with a temporary pair. The code is valid; the **comment on line 290** is not:

```grl
(at, c) := pair; // A binding destructures a tuple; a `for` header does not yet.
```

`B/iteration.md:90–93` explicitly supports opening tuple elements in the header. To exclude a vector-versus-iterator distinction, I used the same `collect()` as the disputed chapter. `probes/repro/header.grl:1–6`:

```grl
fn main() {
    text := "aé€👋".to_string();
    for (at, c) in text.char_indices().collect() {
        println(f"{at} {c.u64()}");
    }
}
```

From `R/probes/repro`, `"$C" check --no-cache header.grl` → `ok` (0). `"$C" run --check header.grl`, `"$C" run --no-cache header.grl` and `"$C" run --no-cache --release header.grl` all exited 0 with identical stdout:

```text
0 97
1 233
3 8364
6 128075
```

This is one contradicted statement in a public example, not three defects and not a failure of the B-tree. Remove the negative claim or show the tuple header. No pinned file was edited.

### D2 · doc · task brief only · codec F5

`tasks/zero_alloc_codec/TASK.md:4–6` specifies the types, endianness and four malformed cases, but no noncanonical boolean or trailing-data policy. It provides no errors dedicated to those cases. `work/zero_alloc_codec/main.grl:49–53,58–81` emits 0/1, interprets every nonzero byte as true and checks minimum lengths. `probes/codec/stress.grl:104–105,110–121` confirms the behavior for **every** flag byte and trailing sentinel bytes. For example `03 00 00 00 00 02` becomes `Ack { seq: 0, ok: true }`; `01 00 00 00 00 A7` yields `Ping(0)`. Run `bash probes/codec/deep.sh` (0). `B/bytes-and-text.md:243–253` specifies integer primitives, not this application protocol.

Count one reported specification ambiguity because interoperating readers cannot infer these acceptance rules. This is **not** an error in the 35 public files and not grounds to fail this codec: no required case was violated. A clarification could explicitly give the designer discretion or state canonical encoding and decoder acceptance. No extra payload was assumed for the metadata field `Data.len`.

### L1 · limitation · checking interpreter · CLI F9

The checking interpreter cannot exercise either required host operation. The tester chose native verification based on `docs/style.md:444–449` and `docs/reference.md:1589–1594,1771`; it did **not** claim to have executed this failure. I isolated both boundaries in `probes/repro/cli`:

```sh
"$C" run --check main.grl -- digits   # exit 98, main.grl:30:5
"$C" run --check foreign.grl         # exit 98, foreign.grl:3:5
"$C" run --no-cache foreign.grl      # exit 0, 12638214688346347271
```

```text
grail --check: outside the checked subset: the file system (system call 2)
grail --check: outside the checked subset: a foreign function (`mini_fnv1a64`)
```

Full stderr: `interp.err`, `foreign.err` in that directory. The messages and documentation are accurate. Count the **one verification-mode restriction**, not a compiler bug, a CLI failure or two new defects for the two operations. Ordinary `grail check` is not `grail run --check`.

### L2 · limitation · literal slice length in strict proofs · coordinator-only

`probes/repro/control/literal4.grl:2` calls `b"1234".load_u32_be(0)`; `enough.grl:2–3` binds the same four-byte view first. Both are valid, but `"$C" check --no-cache --strict-refinements FILE` fails at column 30 with `cannot prove the refinement (4 <= self.len()) && (at <= self.len() - 4)` (predicate backticks omitted). Three-byte and four-byte inputs produce the same unresolved obligation. `bash probes/repro/bounds.sh` records this matrix in `probes/repro/bounds.log`:

| Control | Default check | Strict check | `run --check` | Native `run --no-cache` |
|---|---:|---:|---|---|
| `literal3.grl`, `short.grl` | 0 | 1 | 134 · refinement violated | 134 · refinement violated |
| `literal4.grl`, `enough.grl` | 0 | 1 | 0 · 825373492 | 0 · 825373492 |

Adding `assert(b.len() >= 4);` to the valid binding (`guarded.grl:3`) makes strict checking succeed. A scalar `need(3)` under `n >= 4` (`scalar.grl:5`) is rejected even in default mode. `docs/reference.md:106,190–200,1084–1087,1094–1097` explicitly distinguishes borrowed-view lengths from proved scalar constants; read `B/refinements.md:218–232` with that qualification. Count the demonstrated need for an extra fact on a valid literal as one prover limitation, **not** unsound execution or a second documentation contradiction. The actual submitted codec, with explicit capacity guards, even passed the optional strict check (`strict.diag`).

### P1 · poor-message · advice on an impossible caller branch · coordinator-only

This diagnostic defect is independent of literal slice lengths. `probes/repro/control/caller.grl:1–10` uses ordinary scalar facts:

```grl
fn need(n: u64 requires n >= 4) {
    println(f"{n}");
}
fn invoke(n: u64) {
    if n < 4 {
        need(n);
    }
}
fn main() {
    invoke(3);
}
```

From that directory, `"$C" check --no-cache --strict-refinements caller.grl` returns 1. Exact excerpt from `advice.log`:

```text
error: cannot prove the refinement `n >= 4`
 = required by need at caller.grl:1:1
 = the facts at the call do not settle it
 = the facts in scope were:
   n < 4
 = goal packet for `n >= 4`: copy names from the facts in scope, never guess one; never weaken the contract to pass.
   next: prove the goal from the known facts (assert a known fact, or strengthen a requires); if it truly cannot hold, the contract is wrong - say so in review, do not edit it away.
 --> caller.grl:6:13
  |
6 |         need(n);
  |             ^
```

The call should fail. The stated fact **contradicts** the goal, rather than merely failing to settle it. In particular, “if it truly cannot hold, the contract is wrong” directs the newcomer away from the actual error. Changing **only** the caller branch to `if n >= 4` in `correct.grl:5` gives `ok` (0) with the same contract. `docs/contracts-guide.md:160–169` and `B/refinements.md:243–246` support checking the call-site facts. Prefer an explicit conflicting-facts message and a suggestion to check the branch or argument before questioning the contract. Count the misleading advice once, not the rejection. No slice or FFI is involved in this control.

### L3 · limitation · HTTP chunked requests · HTTP residual 1

`tasks/http_server/TASK.md:3–10` specifies HTTP/1.1 and does not restrict request framing to `Content-Length`. The latter is a **response** requirement. The tester explicitly disclosed non-support. `main.grl:33–36` rejects every `Transfer-Encoding`; lines 64–66 and 106–109 silently close. This affects even an empty, valid chunked body (HTTP/1.1 chunked framing, RFC 9112 §§6.1, 7.1). Reproduce with `bash probes/http/deep.sh`, lines 88 and 92–94 of `deep.py`:

```text
POST /shutdown HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n
```

Expected `200 OK`, length 3, close, `bye`, stop accepting. Actual: zero response bytes and a successful subsequent `/health`, **3/3**. The nonempty chunked unknown route likewise returned zero bytes instead of 404 in all three runs. One unsupported framing path, not separate findings per route or process. This alone fails the strict HTTP deep suite. A narrower origin-form, length-framed teaching subset passed; that subset was not stated in the brief.

### B1 · bug · HTTP request-target handling · coordinator-only

`main.grl:116–125` compares the raw target up to `?` to `/health`, without extracting the path of a valid absolute-form target (RFC 9112 §3.2.2). `probes/http/deep.py:89–90` substituted the server's own authority for both target and Host. First run, literal escaped CRLF:

```text
GET http://127.0.0.1:34069/health HTTP/1.1\r\nHost: 127.0.0.1:34069\r\n\r\n
```

Expected the same `200 OK` / `ok` as origin-form health. Received `404 Not Found`, `Content-Length: 9`, `Connection: close`, `not found`, **3/3**, ports 34069, 42393, 45203. No transfer coding. This is a target parsing defect in the submission.

### B2 · bug · HTTP response body on HEAD · coordinator-only

`main.grl:91–96,123–136` unconditionally sends the fallback body. `probes/http/deep.py:91` sent `HEAD /missing HTTP/1.1\r\nHost: localhost\r\n\r\n`. The 404 status and length metadata are reasonable; **nine actual body bytes** `not found` followed the header separator in every run. A HEAD response must end after the header section (RFC 9110 §9.3.2; RFC 9112 §6.3). This check enforces valid HTTP/1.1 on the catchall, not an extra success route. The brief's generic 404 body instruction is in tension with HEAD semantics; the strict protocol reading is explicit here. Even disregarding this case would not change the HTTP result or the gate decision.

The RFC section numbers identify protocol semantics used by the coordinator, not extra Grail documentation supplied to any tester. All HTTP observations came from raw loopback traffic to the submitted program. No outside source was consulted.

## 6. Complete tester-candidate ledger

Numbers correspond to the tester sections in the verbatim appendix. `none` is an adjudication, not an omission. The replays below used `$C` when Grail was involved, and an isolated Python or shell control for pre-Grail failures. No compiler outputs are attributed to commands that never reached the compiler. See `probes/repro/replay.sh` for exact copy, format, replay and capture commands, `replay.log` and the individual `.out`, `.err`, `.rc` files for actual results; `extra.sh`, `bounds.sh` and `control/` hold additional independent controls. Reproduction used the 35-file Grail documentation allowlist, not the implementation paths printed in diagnostic traces.

### HTTP server

| Point | Primary | Independent adjudication |
|---|---|---|
| F1 · API selection | none | `B/standard-library.md:77–93,305–313`, `docs/reference.md:877–883`; source 139–146. Actual socket bound only `127.0.0.1`, pipe and kernel checks passed. The advanced transport was not required. |
| F2 · shutdown / ownership | none | `B/concurrency.md:440–447,467–470,504–513`, `B/standard-library.md:111–115`. Lines 104, 131–134, 144–163 match the documented shutdown/close distinction. The held clients and descriptor observations confirm it for the supported requests. |
| F3 · flushing | none | `B/host-io.md:26–29`, `docs/reference.md:107`. Line 143 was visible before the first connect in each probe. |
| F4 · fragmentation | none | `B/standard-library.md:88–93` promises a count, not a whole request. Lines 57–86 handled all four split points and the long body. Ordinary protocol work. |
| F5 · Python escape | none | Recompiled the archived fourth runtime input with warnings enabled: invalid escape `\.` warning, not a Grail command failure (`syntax.err`). |
| F6 · import shadow | none | `python3 -B shadow/concurrent.py`, line 1, exit 1: `No module named 'concurrent.futures'; 'concurrent' is not a package`. The local-to-probe Python filename, not the server. The independent pool test ran normally. |
| F7 · client FD limit | none | `(ulimit -n 24; python3 -B both-limited.py "$TMPDIR/v1")` failed at client `connect()` line 7 with errno 24, child killed by cleanup (`-9`). Keeping that cap on the child alone isolates F8. |
| F8 · early accept exit | none | Rebuilt `v1.grl` (138–142: unconditional `break`); `python3 -B recovery.py "$TMPDIR/v1"` reported `process status after clients left: 0`, assertion at line 14, driver 1. Same test against QA app: `None` then normal shutdown, driver 0. `B/concurrency.md:467–470` advises checking the flag. Real earlier application error, fixed at 152–158; neither a remaining bug nor Grail friction. |
| F9 · interim response | none | Rebuilt `retry.grl:56–65`; `python3 -B continue.py "$TMPDIR/retry"` reported `interim response available: False`, assertion line 13, driver 1. QA application: `True`, driver 0; independent 98,304-byte case also passed. Implemented at 27–32 and 68–71. Not the unfixed transfer-coding issue. |
| F10 · dispatch quoting | none | Compiled archived inputs 19 and 20 without executing them: Python `unterminated string literal` on lines 13 and 23 respectively (`syntax.out`). No remote edit from either. |
| F11 · formatter/compiler | none | Replayed original `first.grl` with `check --deny-warnings --no-cache` (0, `ok`) and `fmt` (0, `formatted first.grl`); formatted file matched v1. Final QA also clean. `docs/style.md:25`. |

**Residuals 1–8:** (1) **L3**. (2) The explicit cap and 3 s deadline (6–7, 47–54, 74–79) reproduced; finite bounds are reasonable here, `B/concurrency.md:504–506`. (3) Some malformed inputs closed silently (e.g. invalid length); no dispatch, no requirement to produce a dedicated error page in this trial. (4) Empty and raw nested/escaped echo, stripping a query, were exercised; the task does not specify decoding. (5) Retry/backoff at 153–158 has no permanent-error threshold; persistent OS failure is a risk, not an observed failure. (6) No explicit cap at 148; no exhaustion failure in the final bounded load/recovery probes. See `B/concurrency.md:572–577`. (7) Cleanup evidence is finite, not an exhaustion proof. (8) `ignore()` on close/shutdown, 104 and 133, matches the documented policy; `listener.close()?` at 163 propagates. No unobserved syscall failure is counted. B1 and B2 are additional to these disclosures.

### Generic B-tree

| Point | Primary | Independent adjudication |
|---|---|---|
| F1 · tuple `for` | doc | **D1**, verified against both chapters and three execution modes. |
| F2 · recursive children | none | `B/records-and-vectors.md:35–45`; 13–17 store child vectors without boxes. Deep splits and recursive validation passed. |
| F3 · generic operators | none | `B/generics.md:240–248`, `docs/reference.md:766`; 25–34 use natural borrowed comparisons. The additional ordering check groups NaNs; it is not manual dispatch. Two NaN patterns, signed zero, numeric and owned keys passed. |
| F4 · moving and replacing | none | `B/ownership.md:122–124,215–218`, `B/records-and-vectors.md:60–69`; 49–76, 110–121 move the median, split children and return the old value. All replacement oracles and post-drop counts passed. |
| F5 · recursive callback | none | `B/closures.md:284–291`; 79–89, 123–125 forward a mutable visitor. Empty traversal, complete in-order enumeration and captured count passed. |
| F6 · release assertions | none | `docs/contracts-guide.md:31–35` describes reporting, not a guarantee inferred from the banner. Native and release deep output matched. Separate `control/release-assert.grl` increments a counter inside an assertion and prints `assert body evaluated 1 time(s)` under `build --no-cache --release`. |

A fixed degree of 2 satisfies the brief. Deletion, persistence, configurable order and comparator policies are not requested. No universal proof over all input orders or ill-behaved user orderings is claimed.

### Zero-allocation codec

| Point | Primary | Independent adjudication |
|---|---|---|
| F1 · dispatch null byte | none | Python compilation of archived input 6 reproduced `source code string cannot contain null bytes` before dispatch. Not a Grail error. |
| F2 · effect layout | none | `docs/style.md:25,367–370`; formatting the original scratch source (`effect.grl`) printed `formatted effect.grl` and produced a byte-identical submission. |
| F3 · array versus vector | none | `B/cheatsheet.md:148–149`, `B/records-and-vectors.md:298–304`. Typed array at 103 passes; the untyped-vector control failed at `negative.grl:2:14` with actionable `E6221`. |
| F4 · recoverable errors | none | `B/bytes-and-text.md:243–253`, `B/introduction.md:96–105`, `docs/reference.md:190–200,1084–1087`. Entire-frame guards, 26–84, return typed errors before any invalid read/write. All prefixes, capacities and sentinel checks passed. **L2/P1** arose from separate coordinator controls, not this implementation. |
| F5 · wire convention | doc | **D2**, task scope only. No rejection invented for values outside the specified examples. |

### C-library CLI

| Point | Primary | Independent adjudication |
|---|---|---|
| F1 · ABI word order | none | `docs/ffi.md:71–83,227–232`, `mini_crc.h:16–20`; bindings 13–15. The direct CRC and stats control, real data and empty-file cases agreed without a redundant length argument. |
| F2 · writable record | none | `B/ffi.md:46–52,122–131,283–288`, `docs/ffi.md:377–389`, header 7–14. `mut stats` at 18 accepted after fill. Before fill, `early.grl:8:14` was rejected with an initialization hint. |
| F3 · raw argument | none | `B/host-io.md:20–24`, `docs/reference.md:1665–1673`. Line 29 selected argument 1 even with an extra argument; non-UTF-8 filenames verified. |
| F4 · recoverable read | none | `B/host-io.md:26–34,59–73`. Line 30 uses the recommended fallible API. Ten status-1 failures without panic, signal or stdout. |
| F5 · unsafe expressions | none | `docs/reference.md:1552–1560`, `docs/style.md:430–433`. Lines 17–25, 31 use narrow unsafe value expressions and tuple extraction. Both the real success path and forced status branch worked. |
| F6 · narrow integers | none | `B/bytes-and-text.md:32–35`, `docs/style.md:499–504`. Plain numeric holes at 33 are not byte-sequence interpolation. Decimal 255 and unsigned wide values matched. |
| F7 · long f-string | none | `B/cheatsheet.md:168`, `docs/reference.md:1773`. Reconstructed the initial one-line call, ran `fmt long.grl` (0, `formatted long.grl`), `cmp` matched. |
| F8 · whole-file storage | none | Confirmed O(file length) storage at 30, and successful 17,000,011-byte input. `mini_crc.h:16–20` supplies only whole-buffer functions; `B/host-io.md:65–74` explicitly exposes streaming alternatives. The brief mandates those two whole-file C calls and has no bounded-memory requirement. This is a cost of the chosen design and fixture, not an unavailable requested operation or a language defect. No OOM claim. |
| F9 · interpreter | limitation | **L1**. Confirmed both code-98 boundaries in isolation, not a native build failure. |

The native CLI stress used the supplied ABI on this host. The error branch was exercised with a separate substitute fixture, never misrepresented as failure of the real archive. No conclusion about other platforms, machine exhaustion, mid-read races or nonterminating input streams.

## 7. Evidence index and disposition

`audit/receipts.sha256` indexes the probe and audit evidence (source, transcripts, scripts, output and checks; intentionally excludes the report itself and transient binaries). Essential SHA-256 receipts:

```text
c91b92da9cf81aa1e2c0b52d67870320abd1e25460b6196f2e853e5350355b09  audit/public.sha256
7dfd20f3ae5edae6dffd8ff433111abee79fe1b38dcb66e2920639fe08f57cf1  audit/input.sha256
7be5b0e257174d5cd84dc9a69f3b5451149cabf75a4017da0b83ee283098ceb2  audit/handoff.sha256
85ecb8ad0e239ebeeb081be9474329555ca6e4ab2fb69e6f9016d7c498204e73  audit/receipts.sha256
8dd6ee1697b6c913709883350fe0a6f0375c5fe7c3daecffc7349443674a3190  audit/launch.json
2cc2ef25b424976cb98356e4cbdbf5d8ea1946c6de8a01e982405435ae71e71c  audit/quality.json
f5ef195883090d903edadd10adce2d08a215f178765a1f80c6cc59033dade6ab  audit/grades.json
8c11cb7c3828285dc94f05f8e0c49c759f55cc63ab1488fa9bd2d86f88f9c743  probes/http/deep.log
f452dd56f64e89524da63d1b23663422c01863369513a4cd54dbdead1eebb4ea  probes/btree/deep.log
7558d0e208c2fef541edaaab6ddfa7e3cefea12c84ee696b5a4274d70f8abe74  probes/codec/deep.log
b611ad6f4057932cbec1f6b098ad3a7e7c0b3f3342c52ed369a120825a741381  probes/cli/deep.log
```

The gate requires every condition. The HTTP boundary failure and verified nonzero findings independently prevent acceptance. Before another trial, correct the tuple example, clarify the codec policy, address or explicitly account for the two verification limits, correct the strict proof advice, and test the server against the valid framing and method cases above. Do not repair these submissions in place. **Trial 35 remains NOT CLEAN.**

## Appendix · Verbatim tester handoffs

Each expandable section contains the child's original final text, unchanged. Headings, command prefixes, interpretations, self-assessments and any differing classifications are the tester's own. They are evidence, not overrides of the independent adjudications. The byte counts and hashes refer to the enclosed text alone.

<details>
<summary><strong>http_server</strong> · 27,469 UTF-8 bytes</summary>

SHA-256: `e8402d497cd5222780de77690289adcfdcdc6c30921725b9181152cf87629ae2`

## Handoff — HTTP/1.1 server with graceful shutdown

**Status: implemented, formatted, clean-checking, built and tested successfully.**

The submission is at:

```text
/home/shulgin/grail/.work/p9-astra-t35/work/http_server/main.grl
```

The work directory was initially empty and now contains only `main.grl`. No supplied inputs were modified. All build outputs, earlier versions, test clients and command records are in the designated scratch directory.

| Submission property | Result |
|---|---|
| Source | 164 lines, 5,243 bytes |
| Formatter check | PASS |
| Default compiler check | PASS |
| Uncached check with warnings denied | PASS |
| Uncached native build with warnings denied | PASS |
| Final integration tests | PASS |
| Final server processes | 7/7 exited 0, with empty stderr |

SHA-256 of the submitted source:

```text
e33924728712b6c9a2a430b5e7dd54d46a58e824e89a9182d67f870101276474
```

## 1. Implementation

The server:

- Binds `127.0.0.1:0` using `socket::bind`.
- Reports the kernel-assigned port using unbuffered `println`.
- Spawns a structured task per accepted connection.
- Reads fragmented requests, waits for complete headers, and consumes declared `Content-Length` bodies.
- Supports `Expect: 100-continue` for outstanding request bodies.
- Calculates response length in bytes, including for non-ASCII echo messages.
- Stops the listener before replying to a shutdown request, while allowing accepted handlers to finish.
- Closes each stream using `defer`, and closes the listener after its task scope has drained.
- Bounds incomplete requests and slow writes with timeouts.

Relevant final source locations:

| `main.grl` lines | Functionality |
|---|---|
| 6–7 | Header size and request timeout limits |
| 9–40 | Request body metadata |
| 42–89 | Incremental header and body reads |
| 91–97 | HTTP response construction |
| 99–137 | Connection ownership, routing and shutdown |
| 139–164 | Binding, port announcement, concurrent acceptance and listener cleanup |

The core shutdown logic is:

```grl
if method == b"POST" && path == b"/shutdown" {
    stopping.store(true);
    listener.shutdown().ignore();
    return reply(&mut stream, "200 OK", b"bye");
}
```

The enclosing `task_scope` is not cancelled. Its completion waits for the existing handlers, after which `listener.close()?;` consumes the listener.

## 2. Commands and reproduction

All shell work was dispatched to `archlinux` with the specified work directory. I used the following reusable prefix on every shell invocation:

```sh
export H=/home/shulgin/grail/.work/gate4-dd83b983a/checkout C=/home/shulgin/grail/.work/gate4-dd83b983a/checkout/.work/native/4df14e99850b5f2253792c33/grail B=/home/shulgin/grail/.work/p9-astra-t35/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t35/work/http_server TASK=/home/shulgin/grail/.work/p9-astra-t35/tasks/http_server/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t35/tmp/http_server PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
cd "$W" || exit 1
```

**Complete command record:** `$TMPDIR/commands.sh` — 433 lines, including the documentation searches, source creation, edits, test script creation, failed attempts that reached the shell, and verification commands. The initial discovery commands are grouped under the common prefix; subsequent commands include their individual prefixes. This is a chronological record, not a script to execute wholesale, since it includes explicit exits, earlier source versions and intentionally reproduced failures.

### Formatting and development checks

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/server"
```

### Final uncached verification

Exact command body:

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache > "$TMPDIR/final-check.log" 2>&1 || { cat "$TMPDIR/final-check.log"; exit 1; }
cat "$TMPDIR/final-check.log"
"$C" build main.grl --deny-warnings --no-cache -o "$TMPDIR/final" > "$TMPDIR/final-build.log" 2>&1 || { cat "$TMPDIR/final-build.log"; exit 1; }
cat "$TMPDIR/final-build.log"
ls -la "$W"
```

The format check succeeded silently. Exact uncached compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t35/tmp/http_server/final
    Finished /home/shulgin/grail/.work/p9-astra-t35/tmp/http_server/final in 1.44s (1 compiled)
```

Exit status: **0**.

### Final integration tests

The test clients are preserved in `$TMPDIR`. They use raw loopback TCP connections and independently compare the complete received response with the expected HTTP bytes.

```sh
set -e
for test in smoke edges drain recovery continue; do
    python3 -B "$TMPDIR/$test.py" "$TMPDIR/final"
done
(ulimit -n 64 && python3 -B "$TMPDIR/reuse.py" "$TMPDIR/final")
"$C" fmt --check main.grl && "$C" check main.grl
wc -l -c main.grl; sha256sum main.grl; ls -la "$W"; wc -l "$TMPDIR/commands.sh"
```

Exit status: **0**.

The final ordinary `check` also printed `ok`, with progress output:

```text
    Checking [10/18] clone
    Checking [11/18] vecs
    Checking [12/18] strings
    Checking [13/18] hash
    Checking [14/18] ip
    Checking [15/18] io
    Checking [16/18] socket
    Checking [17/18] time
    Checking [18/18] main
    Finished check in 1.02s (9 cached, 9 checked)
```

### Run the submitted server manually

After the required prefix:

```sh
"$C" build main.grl --deny-warnings -o "$TMPDIR/final"
"$TMPDIR/final"
```

The server announces its ephemeral port and runs until `POST /shutdown`.

## 3. Verification results

### Exact HTTP smoke-test output

```text
stdout: b'LISTEN 45759\n'
b'HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok'
b'HTTP/1.1 200 OK\r\nContent-Length: 8\r\nConnection: close\r\n\r\nhi/there'
b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found'
b'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbye'
new connection refused
b'HTTP/1.1 200 OK\r\nContent-Length: 9\r\nConnection: close\r\n\r\nin-flight'
exit: 0 extra stdout: b'' stderr: b''
```

The last response is important: that client had sent only `GET /echo/in-` before shutdown. It completed its request **after** the shutdown response and after a new connection was refused. The existing connection still received its complete response.

### Additional tests

| Test | Result |
|---|---|
| `GET /health` | Correct 200, body and headers |
| `GET /echo/<msg>` | Correct 200, exact message bytes |
| `POST /shutdown` | Correct 200 and `bye`, followed by clean exit |
| Unknown paths and incorrect methods | Correct 404 and `not found` |
| Piped stdout readiness | `LISTEN` observed before issuing any request |
| Empty echo, nested paths and escaped characters | PASS |
| UTF-8 echo | PASS |
| 32,000-byte echo | PASS |
| Header delimiter split over separate sends | PASS |
| Exactly 32,768 bytes of request headers | PASS |
| Incomplete and malformed shutdown requests | Did not trigger shutdown |
| 50 clients resetting connections | Server remained healthy |
| 180 concurrent echo requests through 24 client workers | PASS |
| 12 incomplete requests held throughout concurrent work | All 12 completed after shutdown |
| Shutdown with 70,000-byte request body | Waited for complete body |
| `Expect: 100-continue` | Correct interim response and final response |
| Idle connection during shutdown | Bounded exit after 3.001 seconds |
| 400 requests plus shutdown with a 64-descriptor limit | PASS |
| Server-only 24-descriptor limit, 28 attempted concurrent clients | Recovered and continued serving |
| Further connections after shutdown | Refused while previous handlers drained |

Exact additional final test output:

```text
stdout: b'LISTEN 35755\n'
wrong method/path, case, empty echo, query, raw escapes, UTF-8 bytes, 32k echo OK
header-end splits, exact cap OK
incomplete/invalid requests did not shut down server
healthy after 50 clients reset
exit: 0 extra stdout: b'' stderr: b''
stdout: b'LISTEN 37265\n'
180 echoes with 24 client workers, 12 partial requests held
new connection refused
shutdown waited for 70000-byte body, 12/12 drained after bye
exit: 0 extra stdout: b'' stderr: b''
stdout: b'LISTEN 41867\n'
new connection refused
idle client bounded exit after 3.001s
exit: 0 extra stdout: b'' stderr: b''
stdout: b'LISTEN 41251\n'
process status after clients left: None
exit: 0 extra stdout: b'' stderr: b''
stdout: b'LISTEN 34699\n'
interim response available: True
exit: 0 extra stdout: b'' stderr: b''
stdout: b'LISTEN 34859\n'
400 requests plus shutdown OK
exit: 0 extra stdout: b'' stderr: b''
```

## 4. Candid friction and failure log

I distinguish my own implementation and testing errors from Grail issues. **I encountered no Grail compiler rejection, compiler crash, formatter failure, or compiler warning during this task.** That includes the first complete source version. There were nevertheless several real failures during testing and command preparation.

### F1. Choosing the correct networking API

**Primary category: none.**

There are multiple TCP APIs, and initially I needed to determine which one actually honored loopback binding and provided shutdown and timeout behavior.

The distinction matters here: the advanced `net` transport would not have been an interchangeable choice for this task.

Relevant documentation:

- `$B/standard-library.md:77–86` — recommends `socket` for graceful server shutdown.
- `$B/standard-library.md:95–115` — bind, listening port, stream operations and shutdown signatures.
- `$B/standard-library.md:263–274,305–313` — advanced `net` transport differences, including interface binding.
- `$H/docs/reference.md:877–883` — public versus advanced networking handles.

Resolution:

```grl
local := ip::Ip::parse("127.0.0.1").expect("valid loopback address");
listener := socket::bind(&local, 0, false)?;
```

The public documentation answered the question correctly. This was newcomer orientation, not a documentation defect.

### F2. Understanding shutdown, cancellation and ownership

**Primary category: none.**

My principal design concern was how to interrupt acceptance without killing in-flight handlers or violating linear handle ownership.

There are several documented mechanisms: cancelling an individual task, a nested scope, timed acceptance, and shutting down the listener. I chose shared listener shutdown plus an atomic flag and bounded acceptance. I deliberately avoided cancelling the outer scope.

Relevant documentation:

- `$B/concurrency.md:440–447` — dropped task handles and scope draining.
- `$B/concurrency.md:462–472` — cancellation versus listener shutdown.
- `$B/concurrency.md:504–522` — idle client timeouts and shared captures.
- `$B/concurrency.md:313–326` — atomic operations.
- `$H/docs/reference.md:1353–1369,1405–1415` — task ownership, joining and cancellation.
- `$B/standard-library.md:111–130` — shutdown waking `accept` with a platform-dependent error.

The final shared-capture and stream-move pattern compiled immediately. The drain tests demonstrated the intended behavior. No compiler workaround was needed.

### F3. Flushing stdout

**Primary category: none.**

The task expressly requires a flushed readiness line. I checked whether Grail required an additional flush operation rather than assuming newline buffering.

Relevant documentation:

- `$B/host-io.md:26–29`.
- `$B/standard-library.md:433`.
- `$H/docs/reference.md:107`.

These state that `print` and `println` are unbuffered. Accordingly:

```grl
println(f"LISTEN {listener.port()}");
```

The pipe-based startup test confirmed that the line was available before the client made a connection. No explicit flush was necessary.

### F4. Reading complete HTTP requests rather than one TCP packet

**Primary category: none.**

The public TCP example demonstrates accepting a connection, performing one read and writing a reply. That is useful for learning the API, but a single successful TCP read is not necessarily a complete HTTP request.

Relevant documentation:

- `$B/standard-library.md:88–93,159–183`.
- `$B/bytes-and-text.md:136–148`.
- `$H/docs/reference.md:214–220`.

I implemented incremental reads with a three-byte overlap for the four-byte delimiter:

```grl
start := used.saturating_sub(3);
used += n;
Some(offset) := buf[start..used].find(b"\r\n\r\n") else {
    continue;
};
```

I also bounded the entire read operation rather than resetting an unlimited waiting period for every fragment.

This was necessary application logic. The public TCP example did not claim to be a complete HTTP parser, so I would not classify it as a documentation error.

### F5. Python dispatch warning during documentation search

**Primary category: none.**

One command-dispatch string used a non-raw Python string containing regex escapes. The runtime warned:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

The shell command still ran successfully. I used raw Python literals for subsequent regex-containing command strings.

Minimal reproduction: a Python string literal containing `"\."` instead of `r"\."`.

No Grail compiler invocation was involved in this warning. There is no applicable Grail documentation reference.

### F6. Concurrency test script shadowed a Python standard-library package

**Primary category: none.**

I initially named my test script `concurrent.py`, then imported `concurrent.futures` inside it.

Exact failure:

```text
Traceback (most recent call last):
  File "/home/shulgin/grail/.work/p9-astra-t35/tmp/http_server/concurrent.py", line 2, in <module>
    from concurrent.futures import ThreadPoolExecutor
  File "/home/shulgin/grail/.work/p9-astra-t35/tmp/http_server/concurrent.py", line 2, in <module>
    from concurrent.futures import ThreadPoolExecutor
ModuleNotFoundError: No module named 'concurrent.futures'; 'concurrent' is not a package
```

Exit status: **1**.

The server test had not started. The problem was entirely in my test harness.

Exact correction:

```sh
mv "$TMPDIR/concurrent.py" "$TMPDIR/drain.py" && python3 -B "$TMPDIR/drain.py" "$TMPDIR/server"
```

The corrected test passed, including all 180 concurrent requests and all 12 held connections.

The relevant Grail behavior being tested is documented at `$B/concurrency.md:440–447,462–470`; the Python naming error itself has no Grail documentation connection.

### F7. Descriptor-pressure test initially limited the client as well as the server

**Primary category: none.**

I initially ran:

```sh
(ulimit -n 24 && python3 -B "$TMPDIR/recovery.py" "$TMPDIR/v1")
```

That also restricted the Python client, which was supposed to open 28 connections.

Exact failure:

```text
stdout: b'LISTEN 39313\n'
exit: -9 extra stdout: b'' stderr: b''
Traceback (most recent call last):
  File "/home/shulgin/grail/.work/p9-astra-t35/tmp/http_server/recovery.py", line 7, in <module>
    c=held.enter_context(connect()); c.sendall(b'GET /echo/')
                         ~~~~~~~^^
  File "/home/shulgin/grail/.work/p9-astra-t35/tmp/http_server/smoke.py", line 14, in connect
    c=socket.socket(); c.settimeout(4); c.connect(('127.0.0.1',port)); return c
  File "/usr/lib/python3.14/socket.py", line 236, in __init__
    _socket.socket.__init__(self, family, type, proto, fileno)
    ~~~~~~~~~~~~~~~~~~~~~~~^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
OSError: [Errno 24] Too many open files
```

The `-9` was the test harness killing the still-running child during exception cleanup, **not an autonomous Grail server crash**.

I preserved the original test as `$TMPDIR/both-limited.py`. The corrected client sets its soft descriptor limit to 24 before launching the server and restores its own limit immediately afterward:

```python
soft, hard = resource.getrlimit(resource.RLIMIT_NOFILE)
resource.setrlimit(resource.RLIMIT_NOFILE, (24,hard))
with running() as (p,connect):
    resource.setrlimit(resource.RLIMIT_NOFILE, (soft,hard))
```

The correction exposed a separate real defect in my initial server, described next.

### F8. Initial server exited on a transient accept error

**Primary category: none — my implementation defect, not an observed Grail defect.**

This was the most consequential failure.

The initial source contained:

```grl
Err(io::Error::TimedOut) => {},
Err(_) => {
    break;
}
```

That incorrectly interpreted every other accept error as shutdown. With descriptor pressure, the server could exit successfully even though no shutdown request had been made.

Reproduction using the preserved initial executable:

```sh
python3 -B "$TMPDIR/recovery.py" "$TMPDIR/v1"
```

The corresponding source is `$TMPDIR/v1.grl`, particularly lines 138–142.

Exact failure:

```text
stdout: b'LISTEN 34041\n'
process status after clients left: 0
exit: 0 extra stdout: b'' stderr: b''
Traceback (most recent call last):
  File "/home/shulgin/grail/.work/p9-astra-t35/tmp/http_server/recovery.py", line 14, in <module>
    assert p.poll() is None, 'left accept loop on reaching descriptor limit'
           ^^^^^^^^^^^^^^^^
AssertionError: left accept loop on reaching descriptor limit
```

The compiler had accepted the original code without warnings. This was a semantic error in my error-handling policy, not a compiler error.

Relevant documentation:

- `$B/standard-library.md:88–93,121–129`.
- `$B/concurrency.md:467–470`.

In particular, the latter recommends breaking on an accept error **when the stop flag is set**. I had initially failed to preserve that distinction.

Final correction, `main.grl:152–158`:

```grl
Err(io::Error::TimedOut) => {},
Err(_) => {
    // A transient accept error (e.g. descriptor pressure) is not shutdown.
    if !stopping.load() {
        time::sleep_ms(10);
    }
}
```

The loop condition checks the stop flag. Other errors receive a short backoff instead of immediately terminating the server.

Retest:

```sh
python3 -B "$TMPDIR/recovery.py" "$TMPDIR/final"
```

```text
stdout: b'LISTEN 41251\n'
process status after clients left: None
exit: 0 extra stdout: b'' stderr: b''
```

The process remained running after the clients disconnected, answered `/health`, and then performed normal requested shutdown.

### F9. Missing HTTP `100 Continue` response in the earlier implementation

**Primary category: none — application protocol omission, outside the explicitly enumerated route tests.**

The earlier implementation waited for declared request bodies but could leave a client waiting for an interim response. I tested this separately with:

```text
POST /shutdown HTTP/1.1\r\n
Host: local\r\n
Expect: 100-continue\r\n
Content-Length: 4\r\n
\r\n
```

The test waits up to 0.5 seconds for the interim reply, confirms a separate health request still succeeds, and then supplies the four body bytes.

Reproduction:

```sh
python3 -B "$TMPDIR/continue.py" "$TMPDIR/retry"
```

The earlier source is `$TMPDIR/retry.grl`.

Exact failure:

```text
stdout: b'LISTEN 41717\n'
interim response available: False
exit: 0 extra stdout: b'' stderr: b''
Traceback (most recent call last):
  File "/home/shulgin/grail/.work/p9-astra-t35/tmp/http_server/continue.py", line 13, in <module>
    assert ready, 'client waiting for 100 Continue'
           ^^^^^
AssertionError: client waiting for 100 Continue
```

The underlying Grail APIs worked as documented. Relevant API references:

- `$B/standard-library.md:88–107`.
- `$H/docs/reference.md:214–220`.
- `$B/bytes-and-text.md:193–207`.

Correction: parse `Expect` case-insensitively and, when there is an outstanding body, send the interim response before reading further:

```grl
if expect && !stream.write_all_timeout(b"HTTP/1.1 100 Continue\r\n\r\n", REQUEST_MS)? {
    return 0;
}
```

Retest on the final executable:

```text
stdout: b'LISTEN 34699\n'
interim response available: True
exit: 0 extra stdout: b'' stderr: b''
```

### F10. Two quoting errors while dispatching the `100 Continue` edit

**Primary category: none.**

I made two independent Python command-wrapper quoting mistakes while preparing the preceding correction.

First, the outer and inner triple-single-quoted strings collided:

```text
  File "<borg-runtime>", line 13
    // Don't treat an unsupported transfer coding as an empty body.
          ^
SyntaxError: unterminated string literal (detected at line 13)
```

Second, I changed the outer quote type, but the final shell double quote joined the Python closing triple quotes:

```text
  File "<borg-runtime>", line 23
    "$C" fmt main.grl && "$C" check main.grl --deny-warnings && "$C" build main.grl --deny-warnings -o "$TMPDIR/server" && python3 -B "$TMPDIR/continue.py" "$TMPDIR/server"""" )
                                                                                                                                                                              ^
SyntaxError: unterminated string literal (detected at line 23)
```

Neither attempted edit reached the remote shell, and neither changed any files or invoked Grail. I corrected the quoting by using different outer and inner delimiters and moving the closing outer delimiter onto a separate line.

The successful edit command is recorded in `$TMPDIR/commands.sh`. The two Python parser failures necessarily precede shell dispatch and therefore do not appear in that shell record.

### F11. Compiler and formatter experience

**Primary category: none.**

There were no Grail diagnostic failures to reproduce, including on the first implementation. For completeness, the first check was:

```sh
"$C" check main.grl --deny-warnings > "$TMPDIR/first.log" 2>&1
```

Exact output:

```text
    Checking [10/18] clone
    Checking [11/18] vecs
    Checking [12/18] strings
    Checking [13/18] hash
    Checking [14/18] ip
    Checking [15/18] io
    Checking [16/18] socket
    Checking [17/18] time
    Checking [18/18] main
    Finished check in 1.19s (9 cached, 9 checked)
ok
```

The first formatting command printed:

```text
formatted main.grl
```

The subsequent format check passed. The first unformatted source is preserved as `$TMPDIR/first.grl`.

Relevant documentation:

- `$H/docs/style.md:16–26` — layout and style conventions.
- `$B/introduction.md:36–40` — basic tool and formatter workflow.
- `$B/standard-library.md:3–10` — standalone standard-library resolution.
- `$H/docs/reference.md:849–888` — linear ownership requirements.
- `$B/standard-library.md:166–183` — deferred stream close.
- `$B/enums-and-errors.md:325–335` — fallible main and error propagation.

I did not need compiler-specific syntax workarounds, access to implementation files, handwritten FFI, or warning suppression. Since the compiler never rejected my source, this task provides **no negative or positive evidence about the quality of Grail's rejection diagnostics** beyond successful recognition of the documented constructs.

## 5. Residual limitations and risks

These are deliberately disclosed rather than inferred away from the passing tests.

1. **HTTP transfer codings — limitation of this submission.**  
   `main.grl:33–36` rejects `Transfer-Encoding` rather than implementing a chunked body decoder. Such a request closes without a response. Ordinary empty requests and `Content-Length` requests are supported. This is not a general-purpose complete HTTP/1.1 implementation.

2. **Bounded header size and read deadline — limitation of this submission.**  
   Headers are capped at 32 KiB. The request reading deadline is 3,000 ms, including body consumption. An accepted but sufficiently slow request can be closed instead of serviced. The timeout prevents idle clients from indefinitely blocking graceful shutdown. See `$B/concurrency.md:504–506` and `$B/standard-library.md:88–107`.

3. **Malformed input behavior — limitation of this submission.**  
   Incomplete or invalid requests generally close silently rather than receiving a dedicated `400` or `431` response. The specified valid-route behavior was tested. I did not implement full HTTP header grammar validation.

4. **Echo interpretation — none; application choice.**  
   The server returns the raw path suffix, excluding the query component. It does not percent-decode the path. Empty suffixes return an empty 200 response. The task does not specify those distinctions.

5. **Permanent accept failures — limitation of this submission.**  
   The retry with a 10 ms backoff fixes the observed transient error. A persistent non-timeout accept failure when shutdown has not been requested will also keep retrying. I did not implement an errno-specific policy or permanent-failure termination threshold.

6. **Resource limits — limitation.**  
   There is no explicit simultaneous-handler cap. Very high concurrency can still exhaust available system resources. The documented green-task stack/resource limits are relevant at `$B/concurrency.md:572–577`. The descriptor reuse and recovery tests provide evidence for normal cleanup, not a proof of arbitrary-load safety.

7. **Cleanup evidence — none; verification boundary.**  
   Grail's linear checker accepted the ownership paths, repeated requests passed under a low descriptor cap, the recovery test passed, and the final runs exited without observable runtime errors. I did not perform a separate allocator leak audit or OS-level descriptor tracing. See `$H/docs/reference.md:866–888,1372–1404` for the distinction between ordinary cleanup and runtime traps.

8. **Close and shutdown error reporting — limitation of this submission.**  
   Per-stream cleanup and listener shutdown use `.ignore()` because peer errors must not take down unrelated handlers. The final listener close propagates its failure. I did not independently induce OS-level `close` or `shutdown` syscall failures.

## 6. Preserved evidence

All of the following are outside the submission directory, within the assigned `$TMPDIR`:

| File | Purpose |
|---|---|
| `commands.sh` | Chronological command record, including source creation and edits |
| `first.grl`, `first.log` | First source and its successful compiler check |
| `v1.grl`, `v1` | Version reproducing the accept-loop defect |
| `retry.grl`, `retry` | Version reproducing the missing interim response |
| `final-check.log`, `final-build.log` | Final uncached compiler output |
| `final` | Final verified native executable |
| `smoke.py` | Exact HTTP response and post-shutdown drain verification |
| `edges.py` | Fragmentation, lengths, methods, early closes and resets |
| `drain.py` | Concurrent clients, in-flight draining and idle timeout |
| `both-limited.py` | Original incorrectly limited test harness |
| `recovery.py` | Corrected server-only descriptor pressure test |
| `continue.py` | Interim HTTP response verification |
| `reuse.py` | Repeated connection cleanup under descriptor limit |

**Overall assessment:** the requested standalone server is delivered and passed the final verification. The meaningful failures I observed were in my initial application logic and my testing/dispatch code, not in Grail compilation. The allowed public documentation was sufficient for implementing this task without consulting private implementation material.

</details>

<details>
<summary><strong>generic_btree</strong> · 14,997 UTF-8 bytes</summary>

SHA-256: `322f957a56629b9f160f3e97a3f0b1e293db2e72c74bcd70ae682709dfb4206c`

## Handoff — generic_btree

**Completed successfully.** The submission is implemented, formatted, warning-free, and verified in native, memory-checking, and release execution modes.

**Deliverable:** `/home/shulgin/grail/.work/p9-astra-t35/work/generic_btree/main.grl`

The work directory was initially empty and now contains only `main.grl` (182 lines, 5,242 bytes). All scratch sources, build products, verification outputs, and command records are in the assigned `$TMPDIR`.

### 1. Implementation

Implemented an actual order-4 B-tree with minimum degree 2, using recursive nodes with owned entry and child vectors. Insertion splits overflowing nodes on the return path, promoting the median into the parent. Existing keys update their values without changing the tree's size or structure.

| Requirement | Implementation | Result |
|---|---|---|
| `BTree<K: order::Ord, V>` | `main.grl:92–126` | Pass |
| `new()` and `len(&self) -> u64` | Lines 98–104 | Pass |
| `insert(&mut self, key: K, value: V) -> V?` | Lines 63–77, 110–121 | Pass |
| `get(&self, key: &K) -> (&V)?` | Lines 36–45, 106–108 | Pass |
| In-order traversal | Borrowed `FnMut(&K, &V)` visitor, lines 79–89, 123–125 | Pass |
| Natural generic `<` and `==` | Lines 25–34 | Pass |
| 50 numeric keys, required permutation, five overwrites | Lines 136–161 | Pass |
| Ten distinct out-of-order string keys | Lines 163–180 | Pass |
| Exact stdout and exit status | Line 181 | Pass |

The tree implementation does not require `Copy` or `Clone` bounds on either type parameter. It does not delegate to a standard-library tree or map. There are no manual `ops::Eq::eq` or `order::less` calls.

Both traversals verify the entire expected ascending sequence, including associated values and total number of visits, rather than merely checking the first and last keys.

### 2. Verification results

| Verification | Result |
|---|---|
| Initial `check --deny-warnings` | Exit 0, `ok` |
| `fmt` | Exit 0; source unchanged |
| `fmt --check` | Exit 0 |
| Repeated `check --deny-warnings` | Exit 0, `ok` |
| Final `check --deny-warnings --no-cache` | Exit 0, `ok` |
| Native build | Exit 0 |
| Native execution | Exit 0, exact stdout, empty stderr |
| `run --check` | Exit 0, exact stdout, empty stderr |
| Release build | Exit 0 |
| Release execution | Exit 0, exact stdout, empty stderr |
| Additional structural and generic stress tests | Exit 0 |
| Final work-directory inspection | Only `main.grl` |

All three execution modes produced exactly:

```text
OK u64=50 str=10 sorted=true
```

Each output was 29 bytes, including the terminating newline. Each was compared byte-for-byte against the expected output using `cmp`.

**Exact initial compiler output:**

```text
    Checking [ 4/13] bytes
    Checking [ 5/13] order
    Checking [ 6/13] ops
    Checking [ 7/13] clone
    Checking [ 8/13] errs
    Checking [ 9/13] vecs
    Checking [10/13] io
    Checking [11/13] default
    Checking [12/13] mem
    Checking [13/13] main
    Finished check in 0.36s (3 cached, 10 checked)
ok
```

The final uncached check printed exactly:

```text
ok
```

The native build completed in 0.50 seconds and the release build in 2.21 seconds. Neither emitted any warnings or errors.

### 3. Additional testing

I generated a separate scratch program from the generic implementation before `expected_value`, leaving the submitted file untouched.

It exercised:

- Empty traversal.
- 4,096 ascending integer insertions.
- 4,096 descending integer insertions.
- 4,096 permuted integer insertions.
- Node occupancy, child counts, and equal leaf depth during construction.
- Overwriting every inserted key, checking every old value, every subsequent lookup, unchanged length and height, and complete traversal.
- `BTree<string, string>` with 256 distinct owned keys and values, followed by 256 overwrites.
- `BTree<f64, u64>` with NaN, positive and negative numbers, and signed zero.

**Exact stress-test compiler output:**

```text
   Compiling [13/13] main
     Linking /home/shulgin/grail/.work/p9-astra-t35/tmp/generic_btree/stress (13 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t35/tmp/generic_btree/stress in 0.14s (12 cached, 1 compiled)
```

**Exact execution output:**

```text
n=4096 step=1 height=8
n=4096 step=4095 height=11
n=4096 step=1733 height=8
extra cases passed
```

All assertions passed. The differing heights are consistent with the asymmetric distribution when splitting four entries around their upper median.

The complete independently reproducible scratch source is `$TMPDIR/stress.grl`, with its generation and test commands in `$TMPDIR/stress.sh`.

### 4. Friction, errors, and documentation findings

**There were no failed shell commands, compiler rejections, warnings, runtime failures, assertion failures, or formatting failures during this attempt.** The original program passed on its first check. I did not need to modify the implementation after writing it.

I encountered one confirmed documentation discrepancy, plus several questions that the permitted documentation resolved.

#### F1. Stale statement about tuple destructuring in loop headers

**Primary category: doc**

The rendered `bytes-and-text.md:289–291` contains:

```grl
for pair in text.char_indices().collect() {
    (at, c) := pair; // A binding destructures a tuple; a `for` header does not yet.
```

However, `iteration.md:90–93` explicitly describes tuple destructuring in a `for` header.

I tested the conflicting statement using the same collection operation:

```grl
fn main() {
    text := "aé€👋".to_string();
    for (at, c) in text.char_indices().collect() {
        println(f"{at} {c.u64()}");
    }
}
```

Command, from the assigned temporary directory:

```sh
"$C" run --check header.grl >header.out 2>header.err
```

Exact output:

```text
0 97
1 233
3 8364
6 128075
```

Exit 0. Compiler diagnostics and stderr were empty.

**Conclusion:** the comment in `bytes-and-text.md:290` is stale. The newer statement in `iteration.md` matches actual behavior. This discrepancy did not block the B-tree implementation.

Reproduction files: `$TMPDIR/header.grl`, `$TMPDIR/header.sh`, `$TMPDIR/header.out`, `$TMPDIR/header.err`.

#### F2. Whether recursive generic nodes require explicit boxes

**Primary category: none**

Initially I needed to determine whether recursive generic nodes could directly own their child records rather than separately boxing each child.

`records-and-vectors.md:35–45` answers this explicitly, including the matching `children: []Node<K, V>` spelling. The vector itself supplies the necessary indirection.

The submitted declaration works directly:

```grl
struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}
```

No workaround was required. The initial checker output above and all subsequent executions confirm this representation worked.

Related references: `records-and-vectors.md:60–76,99–114,124–130` for vector operations and indexed places.

#### F3. Comparing affine generic keys, including floating-point key equivalence

**Primary category: none**

The principal question was whether `K: order::Ord` genuinely permitted both natural comparison operators on borrowed, non-copyable generic keys.

`generics.md:235–250` explains that the operators borrow their operands and that `Ord` extends `Eq`. `reference.md:766` corroborates this.

The implemented comparison is:

```grl
if entry.key < key {
    continue;
}
return (i, entry.key == key || !(key < entry.key));
```

The second ordering test accounts for the documented distinction between IEEE equality and total ordering of NaN keys. It is not a workaround for a rejected generic operator. Both `<` and `==` compiled naturally on the first attempt.

The additional floating-point test checked insertion, overwrite, and retrieval of NaN and replacement of positive zero by negative zero.

No compiler diagnostic, operator limitation, or extra interface bound was encountered.

#### F4. Moving owned values during replacement and splitting

**Primary category: none**

A generic B-tree must transfer keys and values during splitting without accidental copies or double ownership. I needed to determine the appropriate Grail operations.

The relevant documentation was:

- `ownership.md:122–124,215–218` — `mem::replace`.
- `records-and-vectors.md:7–10,58–76` — partial moves, `split_off`, `pop`, and `insert`.
- `style.md:230–252` — ownership, borrowing, and replacement idioms.

The implementation uses:

```grl
entries := left.entries.split_off(DEGREE + 1);
median := left.entries.pop().expect("overflow has a median");
```

and:

```grl
return Some(mem::replace(&mut self.entries[i].value, entry.value));
```

These compiled and ran as documented. The additional `BTree<string, string>` test specifically exercised non-copyable storage on both sides.

No borrow-checker workaround, unsafe operation, or generic clone requirement was necessary.

#### F5. Recursive traversal callback ownership

**Primary category: none**

I considered both collecting borrowed keys and forwarding a mutable callback through recursive calls. The documentation describes both routes:

- `ownership.md:296–314` — returning vectors of references, explicit lifetimes, and indexed reference slots.
- `closures.md:162–167,221–232,284–291` — unit-returning callbacks and recursive mutable callback forwarding.
- `reference.md:744–751` and `style.md:321–325` — callback retention and borrowing.

I selected the callback approach:

```grl
fn in_order(&self, mut visit: FnMut(&K, &V)) {
    self.root.walk(&mut visit);
}
```

The recursive helper takes `visit: &mut FnMut(&K, &V)` and repeatedly forwards `visit` to child calls.

This worked on the first attempt, including mutation of captured traversal counters. It avoids allocating a traversal-results vector. There was no compiler error or need to change the requested API.

#### F6. Release execution and assertion-based tests

**Primary category: none**

Because several insertions are checked directly inside assertions, I wanted to confirm that the submitted program also behaved correctly in release execution rather than relying exclusively on the development build.

Relevant references: `reference.md:1769–1773` for build, check, run, and formatting commands; `contracts-guide.md:33` concerning release check reporting.

The release binary produced the identical expected output, with exit 0 and no stderr. No assertion-related problem was observed.

This was a verification concern, not a confirmed documentation or implementation defect.

### 5. Exact commands and reproduction record

All shell operations were dispatched through:

```python
borg.exec(cmd, host="archlinux",
          workdir="/home/shulgin/grail/.work/p9-astra-t35/work/generic_btree")
```

Each call began with the supplied prefix:

```sh
export H=/home/shulgin/grail/.work/gate4-dd83b983a/checkout C=/home/shulgin/grail/.work/gate4-dd83b983a/checkout/.work/native/4df14e99850b5f2253792c33/grail B=/home/shulgin/grail/.work/p9-astra-t35/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t35/work/generic_btree TASK=/home/shulgin/grail/.work/p9-astra-t35/tasks/generic_btree/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t35/tmp/generic_btree PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
cd "$W" || exit 1
```

**The complete command record**, including documentation reads and searches, original source-writing heredoc, scratch program generation, and verification commands, is preserved at:

```text
/home/shulgin/grail/.work/p9-astra-t35/tmp/generic_btree/commands.txt
```

The exact individual command bodies are additionally retained in:

| File under `$TMPDIR` | Contents |
|---|---|
| `first.sh` | Original source creation and first compiler check |
| `native.sh` | Formatting, repeated check, native build and output validation |
| `memory.sh` | Memory-checking interpreter execution |
| `stress.sh` | Complete structural and generic stress-test generation and execution |
| `header.sh` | Documentation discrepancy reproduction |
| `final.sh` | Source comparison, format check, uncached check, release build and output verification |

The principal verification commands, in execution order, were:

```sh
"$C" check main.grl --deny-warnings >"$TMPDIR/first.log" 2>&1

"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings
"$C" build main.grl --deny-warnings -o "$TMPDIR/tree"

printf '%s\n' 'OK u64=50 str=10 sorted=true' > "$TMPDIR/expected"
"$TMPDIR/tree" > "$TMPDIR/tree.out" 2> "$TMPDIR/tree.err"
cmp "$TMPDIR/expected" "$TMPDIR/tree.out"
test ! -s "$TMPDIR/tree.err"
```

Memory checking, using an identical copy inside the temporary directory:

```sh
cp main.grl "$TMPDIR/main.grl"
cd "$TMPDIR"
"$C" run --check main.grl > memory.out 2> memory.err
cmp expected memory.out
```

Additional tests, from the temporary directory after generating their sources:

```sh
"$C" build stress.grl --deny-warnings -o "$TMPDIR/stress" >stress.log 2>&1
./stress
"$C" run --check header.grl >header.out 2>header.err
```

Final verification from the work directory:

```sh
cmp main.grl "$TMPDIR/first.grl"
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache > "$TMPDIR/check.log" 2>&1
"$C" build main.grl --release --deny-warnings -o "$TMPDIR/release" > "$TMPDIR/release.log" 2>&1
"$TMPDIR/release" > "$TMPDIR/release.out" 2> "$TMPDIR/release.err"

for x in tree memory release; do
    cmp "$TMPDIR/expected" "$TMPDIR/$x.out"
    test ! -s "$TMPDIR/$x.err"
done

wc -c "$TMPDIR/expected" "$TMPDIR/tree.out" "$TMPDIR/memory.out" "$TMPDIR/release.out"
ls -la "$W"
```

The first-source comparison passed, confirming that the final submission is byte-for-byte identical to the initially checked source.

### 6. Residual risks and scope

- The implementation uses a fixed compile-time minimum degree of 2. Configurable degree was not requested.
- Deletion, root contraction, persistence, concurrent mutation, and custom comparators were not requested and are not implemented.
- The additional structural tests covered three 4,096-key insertion orders, but they are not an exhaustive proof over all insertion permutations.
- The required program was tested under the memory-checking interpreter. The larger scratch stress test was run natively.
- User-defined `Ord` implementations must provide a consistent ordering; the tree cannot enforce that semantic contract.
- The documentation discrepancy in `bytes-and-text.md:290` remains unresolved upstream. I did not modify any documentation.

**Final assessment:** The requested generic B-tree task is complete. There were no transient implementation or compiler failures to conceal, no language workaround required, and one independently reproduced documentation defect outside the submitted functionality.

</details>

<details>
<summary><strong>zero_alloc_codec</strong> · 18,109 UTF-8 bytes</summary>

SHA-256: `ce871d1ba5b7d358eb6c90b4b2fae487acdad98b9a9cd949ca89b61fe3cd7295`

## Handoff — Zero-Alloc Binary Packet Codec

**Completed successfully.** The working, formatted submission is at:

```text
/home/shulgin/grail/.work/p9-astra-t35/work/zero_alloc_codec/main.grl
```

The work directory contains only `main.grl` (125 lines, 3,462 bytes). There were no supplied inputs to preserve. All scratch files, compiler caches, executables, and captured output are confined to the assigned temporary directory.

### 1. Verification results

| Requirement | Result |
|---|---|
| `Kind: u8` with discriminants 1, 2, 3 | PASS |
| Checked `Kind::from_u8` conversion | PASS |
| Packet positional and named-field variants | PASS |
| Exact `CodecErr` variants | PASS |
| Required `encode` and `decode` signatures | PASS |
| Big-endian encoding and decoding | PASS |
| Three round-trips through stack `[64]u8` | PASS |
| Empty input → `TooShort` | PASS |
| Unknown kind 99 → `BadKind(99)` | PASS |
| Two-byte Data → `TooShort` | PASS |
| Tiny output → `BufferFull` | PASS |
| Compiler-verified `$no_alloc` | PASS |
| Canonical formatting | PASS |
| Uncached check with warnings denied | PASS |
| Native build with warnings denied | PASS |
| Exact stdout, empty stderr, exit 0 | PASS |

Actual executable stdout:

```text
OK roundtrip=3 errors=4
```

Verified byte-for-byte, including the terminating newline: **24 bytes stdout, 0 bytes stderr, exit status 0.**

The allocation effect report also passed independently:

```text
offending call paths for $no_alloc from main::main (0 leaves, 0 sites)
  clean (no offending call paths)
```

### 2. Implementation

The submission uses the following wire layout:

| Packet | Wire fields in order | Size |
|---|---|---:|
| Ping | `01`, big-endian `u32` | 5 |
| Data | `02`, big-endian `u32`, big-endian `u16`, `u8` | 8 |
| Ack | `03`, big-endian `u32`, boolean byte | 6 |

The encoder checks the entire required capacity before writing. The decoder checks for an empty input, performs checked kind conversion, and then checks the corresponding frame length before accessing payload fields.

The checked conversion is:

```grl
raw := buf[0];
kind := Kind::from_u8(raw).ok_or(CodecErr::BadKind(raw))?;
```

The implementation uses the built-in `store_u32_be`, `store_u16_be`, `load_u32_be`, and `load_u16_be` methods rather than manual arithmetic or temporary vectors.

The round-trip helper checks an independently specified wire representation as well as equality of the decoded packet:

```grl
$no_alloc fn roundtrip(pkt: Packet, wire: &[u8], buf: &mut [u8]) {
    n := encode(&pkt, &mut buf).expect("packet fits in test buffer");
    assert(n == wire.len());
    frame := buf[..n];
    assert(frame == wire);
    decoded := decode(frame).expect("encoded packet is valid");
    assert(decoded == pkt);
}
```

The submitted test inputs produce these expected bytes:

| Packet | Expected hexadecimal bytes |
|---|---|
| `Ping(0x12345678)` | `01 12 34 56 78` |
| `Data { seq: 0x89ABCDEF, len: 0x1234, tag: 0xFE }` | `02 89 AB CD EF 12 34 FE` |
| `Ack { seq: 0x01020304, ok: true }` | `03 01 02 03 04 01` |

All six functions, including `main`, are annotated `$no_alloc`.

Source map:

- `main.grl:1–19` — enum declarations.
- `main.grl:21–24` — frame-size constants.
- `main.grl:26–56` — encoder.
- `main.grl:58–84` — decoder.
- `main.grl:86–100` — round-trip and error-check helpers.
- `main.grl:102–120` — stack buffer and required verification cases.
- `main.grl:122–125` — entry point and success output.

### 3. Exact execution environment and commands

Every dispatched shell command used `borg.exec` with:

```text
host="archlinux"
workdir="/home/shulgin/grail/.work/p9-astra-t35/work/zero_alloc_codec"
```

Every dispatched command was prefixed with the supplied reusable prefix, exactly:

```sh
export H=/home/shulgin/grail/.work/gate4-dd83b983a/checkout C=/home/shulgin/grail/.work/gate4-dd83b983a/checkout/.work/native/4df14e99850b5f2253792c33/grail B=/home/shulgin/grail/.work/p9-astra-t35/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t35/work/zero_alloc_codec TASK=/home/shulgin/grail/.work/p9-astra-t35/tasks/zero_alloc_codec/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t35/tmp/zero_alloc_codec PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
cd "$W" || exit 1
```

Below are the command bodies, with that common prefix omitted.

#### Task and documentation inspection

```sh
nl -ba "$TASK"; ls -la "$W" "$TMPDIR"; printf "%s\n" "$B"/*.md
```

```sh
wc -l "$B"/{enums-and-errors,bytes-and-text,numbers,views,introduction,cheatsheet,performance}.md "$H/docs/"{reference,style}.md; nl -ba "$B/enums-and-errors.md"
```

```sh
rg -n --no-heading -i 'endian|_be\b|be_bytes|read_be|write_be|big.end|from_be|to_be|_be_' "$B"/*.md "$H/docs/"{reference,style,ffi,contracts-guide,packages,defaults,design-rules,composition-tables}.md; nl -ba "$B/views.md"; nl -ba "$B/introduction.md" | sed -n '1,120p'
```

```sh
rg -n 'enum.*(equal|==)|[eE]quality.*enum|derive\(Eq|derive\(Equal|fixed (array|size|length)|\[64\]u8|\[0; [0-9]|^.*[Aa]ssert.*(alloc|release)|grail fmt|grail check|grail build|\$no_alloc' "$H/docs/"{reference,style}.md "$B/"{bindings,bytes-and-text,numbers,performance,control-flow,records-and-vectors,cheatsheet}.md
nl -ba "$B/bytes-and-text.md" | sed -n '236,270p'; "$C" --help
```

```sh
nl -ba "$H/docs/reference.md" | sed -n '94,109p;182,207p;240,267p;757,787p;1166,1174p'; nl -ba "$H/docs/style.md" | sed -n '1,30p;337,376p'; nl -ba "$B/records-and-vectors.md" | sed -n '289,341p'; rg -n -F '\x' "$B/"{bytes-and-text,numbers,bindings}.md "$H/docs/reference.md"
```

```sh
rg -n '^(pub )?(const|@[A-Z]|@const)|[Cc]onstant|shorthand|\bout\b|[Ss]nake' "$H/docs/"{style,reference}.md "$B/"{bindings,compile-time}.md | head -65; rg -n 'Err\(\.|Ok\(\.|\$derive\(Eq\)' "$B/"*.md | head -40
```

One attempt at dispatching that last search failed in the runtime before any shell command was executed. Details are in the friction log below.

#### Source creation, formatting, and first check

I wrote the complete original source using a literal shell heredoc:

```sh
cat > "$TMPDIR/initial.grl" <<'GRL'
```

The heredoc body is preserved verbatim in `$TMPDIR/initial.grl`. It is also exactly reconstructible from the submitted file by placing each `$no_alloc` attribute on the preceding line. I verified that reconstruction with `cmp` in the final check below.

The heredoc terminator and subsequent commands were:

```sh
GRL
cp "$TMPDIR/initial.grl" main.grl && "$C" fmt main.grl && "$C" check main.grl --deny-warnings
```

Exact stdout:

```text
formatted main.grl
ok
```

Exact stderr:

```text
    Checking [4/7] bytes
    Checking [5/7] order
    Checking [6/7] ops
    Checking [7/7] main
    Finished check in 0.06s (3 cached, 4 checked)
```

Exit status: **0**.

There were no Grail source corrections between that first check and the final submission.

#### Native build and exact-output verification

```sh
nl -ba main.grl
printf 'OK roundtrip=3 errors=4\n' > "$TMPDIR/expected"
"$C" fmt --check main.grl && "$C" build main.grl --deny-warnings -o "$TMPDIR/codec" && "$TMPDIR/codec" > "$TMPDIR/out" 2> "$TMPDIR/err" && cmp "$TMPDIR/expected" "$TMPDIR/out" && test ! -s "$TMPDIR/err" && cat "$TMPDIR/out"
```

Exact compiler stderr:

```text
   Compiling [1/7] runtime
   Compiling [2/7] core
   Compiling [3/7] scalar
   Compiling [4/7] bytes
   Compiling [5/7] order
   Compiling [6/7] ops
   Compiling [7/7] main
     Linking /home/shulgin/grail/.work/p9-astra-t35/tmp/zero_alloc_codec/codec (7 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t35/tmp/zero_alloc_codec/codec in 0.21s (0 cached, 7 compiled)
```

The formatter check and both output checks were silent successes. Exit status: **0**.

#### Allocation report

```sh
"$C" check main.grl --deny-warnings --no-cache --report effects:alloc:main && ls -la "$W" && wc -c "$TMPDIR/out" "$TMPDIR/err"
```

Exact compiler output:

```text
offending call paths for $no_alloc from main::main (0 leaves, 0 sites)
  clean (no offending call paths)
```

Output sizes:

```text
24 /home/shulgin/grail/.work/p9-astra-t35/tmp/zero_alloc_codec/out
 0 /home/shulgin/grail/.work/p9-astra-t35/tmp/zero_alloc_codec/err
24 total
```

Exit status: **0**.

### 4. Additional boundary testing

I tested a temporary copy, leaving the submitted executable's three round-trips and four malformed cases unchanged.

Additional coverage:

- All 256 possible one-byte discriminants.
- All 253 undeclared discriminants returned the original byte in `BadKind`.
- The three declared discriminants, when supplied alone, returned `TooShort`.
- All 19 truncated prefixes across the three packet sizes.
- All 19 insufficient output capacities, including zero.
- Output unchanged after insufficient-capacity failures.
- Exact-fit output slices with an untouched sentinel byte immediately afterward.
- Zero-valued Ping.
- Maximum `u32` sequence and `u16` length in Data.
- False-valued Ack.

Exact temporary test construction and execution:

```sh
sed '/^    verify();/a\    extra();' main.grl > "$TMPDIR/edges.grl"
cat >> "$TMPDIR/edges.grl" <<'GRL'

$no_alloc fn limits(pkt: Packet, wire: &[u8]) {
    mut out: [9]u8 = [0xA5; 9];
    before := out;
    for i in wire.len() {
        check_decode_error(wire[..i], .TooShort);
        match encode(&pkt, &mut out[..i]) {
            Ok(_) => panic("unexpected success"),
            Err(err) => assert(err == CodecErr::BufferFull),
        }
        assert(out == before);
    }
    n := wire.len();
    roundtrip(pkt, wire, &mut out[..n]);
    assert(out[n] == 0xA5);
}

$no_alloc fn extra() {
    limits(.Ping(0), b"\x01\x00\x00\x00\x00");
    data := Packet::Data { seq: u32::MAX, len: u16::MAX, tag: 0 };
    limits(data, b"\x02\xFF\xFF\xFF\xFF\xFF\xFF\x00");
    ack := Packet::Ack { seq: 0xFF00AA00, ok: false };
    limits(ack, b"\x03\xFF\x00\xAA\x00\x00");
    mut tag: [1]u8 = [0];
    for i in 256 {
        tag[0] = i.u8();
        if i >= 1 && i <= 3 {
            check_decode_error(&tag, .TooShort);
        } else {
            check_decode_error(&tag, .BadKind(i.u8()));
        }
    }
}
GRL
"$C" build "$TMPDIR/edges.grl" --deny-warnings -o "$TMPDIR/edges" && "$TMPDIR/edges" > "$TMPDIR/edges.out" 2> "$TMPDIR/edges.err" && cmp "$TMPDIR/expected" "$TMPDIR/edges.out" && test ! -s "$TMPDIR/edges.err" && cat "$TMPDIR/edges.out"
```

Exact compiler stderr:

```text
   Compiling [7/7] main
     Linking /home/shulgin/grail/.work/p9-astra-t35/tmp/zero_alloc_codec/edges (7 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t35/tmp/zero_alloc_codec/edges in 0.06s (6 cached, 1 compiled)
```

Exact executable stdout:

```text
OK roundtrip=3 errors=4
```

Exit status: **0**. Executable stderr was empty.

The temporary program retained the original success message; the supplemental assertions run before that message.

#### Final clean verification

```sh
sed 's/^\$no_alloc fn /$no_alloc\nfn /' main.grl | cmp - "$TMPDIR/initial.grl" && rg -n 'extra\(' "$TMPDIR/edges.grl" && "$C" fmt --check main.grl && "$C" check main.grl --deny-warnings --no-cache && "$TMPDIR/codec" > "$TMPDIR/out" 2> "$TMPDIR/err" && cmp "$TMPDIR/expected" "$TMPDIR/out" && test ! -s "$TMPDIR/err" && cat "$TMPDIR/out" && ls -A "$W"
```

Exact stdout:

```text
124:    extra();
144:$no_alloc fn extra() {
ok
OK roundtrip=3 errors=4
main.grl
```

Stderr: empty. Exit status: **0**.

### 5. Candid friction and failure log

#### F1 — My runtime dispatch typo

**Primary category: none.** This was my own command-construction error, not a Grail compiler or documentation defect.

While constructing a documentation search in the dispatch runtime, I accidentally encoded a dollar-sign escape using `\u000024`, which introduced a null byte into the runtime source.

Exact error:

```text
SyntaxError: source code string cannot contain null bytes
```

The runtime rejected the call before executing `borg.exec`. No shell command, compiler invocation, or file access occurred in that failed attempt.

**Resolution:** I rewrote the search using a raw runtime string and ordinary regex escaping, including:

```sh
rg -n 'Err\(\.|Ok\(\.|\$derive\(Eq\)' "$B/"*.md | head -40
```

The corrected dispatch succeeded. There is no relevant Grail documentation line because this happened outside Grail.

#### F2 — Formatter placement of effect attributes

**Primary category: none.** Expected canonical formatting, not a defect.

I initially wrote:

```grl
$no_alloc
fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64 {
```

The formatter normalized it to:

```grl
$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64 {
```

Exact formatter output:

```text
formatted main.grl
```

This applied to all six functions. The final reverse-transformation `cmp` confirmed that this was the only source change made by the formatter.

Relevant documentation:

- `$H/docs/style.md:25` — canonical formatter.
- `$H/docs/style.md:367–370` — checked effect declarations.
- `$H/docs/reference.md:1234–1242` — same-line effect syntax.
- `$B/cheatsheet.md:168` — formatting and `--check`.

No workaround was required.

#### F3 — Fixed-array versus vector syntax

**Primary category: none.** A newcomer distinction I needed to look up, documented clearly.

The stack requirement made this distinction consequential:

```grl
mut buf: [64]u8 = [0; 64];
```

The documentation explicitly distinguishes that declaration from an untyped repeated literal that constructs a heap vector.

Relevant documentation:

- `$B/cheatsheet.md:148–149` — stack arrays versus vector literals, and empty slices.
- `$B/records-and-vectors.md:298–304` — conversion of a stack array into shared or mutable slices without allocation.
- `$B/views.md:114–126` — slice borrowing and exclusive access.

I used the documented declaration directly. No compiler error occurred and no alternate vector-based implementation was attempted.

#### F4 — Bounds preconditions versus recoverable codec errors

**Primary category: none.** This was an implementation consideration resolved from the public documentation.

The endian methods have bounds preconditions. Those preconditions alone would not implement the requested `TooShort` and `BufferFull` result behavior. I therefore explicitly checked whole-frame capacity before each set of reads or writes.

Representative source:

```grl
if out.len() < DATA_SIZE {
    return CodecErr::BufferFull;
}
out[0] = Kind::Data.u8();
out.store_u32_be(1, seq);
out.store_u16_be(5, len);
out[7] = tag;
```

Relevant documentation:

- `$B/bytes-and-text.md:243–253` — endian helpers and their preconditions.
- `$H/docs/reference.md:190–200` — corresponding method signatures and required bounds.
- `$B/introduction.md:96–105` — refinement checking and effect verification.

All tested short-buffer cases returned the requested typed errors without aborting. No compiler error or workaround was encountered.

#### F5 — Wire behavior not completely specified by the task

**Primary category: doc.** This is a minor specification gap in `$TASK:4–6`, not an observed contradiction in the Grail language documentation.

The task specifies big-endian serialization and the fields but does not explicitly define boolean representation, treatment of noncanonical boolean values, or trailing bytes.

I used these conventions:

```grl
out[5] = if ok { 1 } else { 0 };
```

```grl
Packet::Ack { seq: buf.load_u32_be(1), ok: buf[5] != 0 }
```

The decoder accepts trailing bytes because it checks minimum packet size rather than requiring exact input length.

No compiler diagnostic occurred. I retained the specified error enum rather than adding an unrequested invalid-boolean or trailing-data error.

### 6. Other documentation that directly informed the implementation

| Reference | Use |
|---|---|
| `$B/enums-and-errors.md:3–5,35–49` | Packet declarations, variant patterns, typed discriminants, checked conversion |
| `$B/enums-and-errors.md:173–185` | Typed results, `.ok_or(...)`, and `?` |
| `$B/enums-and-errors.md:219–227,473–483` | Matching borrowed enums and receiving scalar payloads by value |
| `$B/enums-and-errors.md:271–287,550–558` | Explicit handling of failure results |
| `$H/docs/reference.md:101–107` | Hexadecimal integers, zero-allocation byte literals, printed output |
| `$H/docs/reference.md:253–266` | Struct variants and typed enums |
| `$H/docs/reference.md:759–765` | Derived structural equality |
| `$H/docs/reference.md:1153,1169–1173` | Allocation-free assertions, `.expect`, and effect reporting |
| `$H/docs/reference.md:1769–1773` | Build output location, check flags, and formatter |
| `$B/compile-time.md:13–15,60–63` | Module-level frame-size constants |

### 7. Residual risks and verdict

- The decoder interprets every nonzero Ack boolean byte as true. It does not reject values 2–255.
- The decoder accepts trailing bytes. A protocol requiring exact frame lengths would need an explicit policy.
- `Data.len` is serialized as the specified metadata field; the task does not define a following variable-length payload.
- Allocation freedom is supported by the compiler-checked annotations and the clean effect report. I did not perform independent runtime allocator instrumentation.
- Verification used the supplied compiler and native host build. I did not cross-compile or independently validate another backend.
- The supplemental boundary-test source remains in the assigned temporary directory rather than becoming an additional deliverable.

**Grail-specific failure count: zero.** The first formatted implementation checked, built, and ran successfully. I encountered no Grail compiler errors, warnings, runtime failures, incorrect-code observations, or poor compiler diagnostics. The one actual failed tool call was my runtime escaping mistake, reported above.

No helpers, agents, other sessions, web resources, outside materials, or changes to provider/model/effort/speed were used.

</details>

<details>
<summary><strong>clib_cli</strong> · 25,164 UTF-8 bytes</summary>

SHA-256: `7fa0eec9ca15c5484c1da812187d929179c28aa637f53571d71e24e29b60841f`

# Handoff — C-library checksum CLI

**Completed successfully.** The submission is in `/home/shulgin/grail/.work/p9-astra-t35/work/clib_cli/main.grl`. It is formatted, passes both cached and uncached checking with warnings denied, builds against the supplied archive, and passed all 14 verification cases.

There were **no unexpected compiler errors, warnings, build failures, crashes, or test failures**, including during initial implementation. The first implementation compiled successfully. The six deliberately invalid-input tests produced the expected recoverable errors.

## 1. Deliverables

Final working-directory contents:

| File | Size | Status |
|---|---:|---|
| `main.grl` | 1,039 bytes | New, formatted submission |
| `mini_crc.h` | 562 bytes | Supplied, unchanged |
| `libmini_crc.a` | 1,932 bytes | Supplied, unchanged |

Final SHA-256 checksums:

```text
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  libmini_crc.a
3da5b80791be6250805e69729622eff5cc80f6802310d8714884b72bc8cf8dde  main.grl
```

The two supplied-file hashes matched their initial values.

The executable, verification script, fixtures, and compiler cache are in the assigned `$TMPDIR`, not the submission directory.

## 2. Final source

```grl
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

extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;

fn checksums(data: &[u8]) -> !(MiniStats, u64) {
    mut stats: MiniStats;
    // Both calls borrow the bytes only for the call. Only mini_stats writes to stats.
    status := unsafe { mini_stats(data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(data) };
    (stats, fnv)
}

fn main() -> !() {
    path := env::arg_bytes(1).context("usage: clib_cli FILE")?;
    data := fs::read(&path).context("cannot read file")?;
    (stats, fnv) := checksums(&data)?;
    println(
        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    );
}
```

### Implementation choices

- Handwritten bindings reproduce all three functions and the entire `MiniStats` layout, including the `pad` field.
- Grail's `&[u8]` supplies the two C arguments `const uint8_t *` and `size_t`. There is no separate length argument in the Grail declarations.
- `mini_stats` fills typed, writable C-layout storage. Its return code is checked before consuming the fields.
- `mini_fnv1a64` operates on the same borrowed bytes.
- The standalone `mini_crc32` binding is declared to cover the supplied API, but the CLI takes the CRC from `mini_stats` rather than performing a redundant third checksum calculation.
- Raw argument bytes preserve non-UTF-8 Unix filenames.
- Fallible `main` and `.context(...)` provide recoverable stderr reporting without a panic or abort.

## 3. Verification results

| Verification | Result |
|---|---|
| `fmt main.grl` | Passed |
| `fmt --check main.grl` | Passed twice |
| `check main.grl --deny-warnings` | Passed |
| `check main.grl --deny-warnings --no-cache` | Passed |
| Native build with `--deny-warnings` | Passed |
| Basic known-vector smoke tests | 2/2 passed |
| Independent successful-input checks | 8/8 passed |
| Recoverable error checks | 6/6 passed |
| Supplied-input integrity | Passed |
| Submission-directory cleanliness | Passed |

The two smoke-test inputs were also included in the eight-case independent verification suite.

### Successful inputs

Each case returned status **0**, produced exactly one newline-terminated stdout line, and produced empty stderr. The verification script independently calculated the byte statistics, CRC-32 using Python's standard-library `zlib.crc32`, and FNV-1a using an explicit integer implementation with 64-bit wrapping.

| Case | Bytes | Sum | Min | Max | CRC-32 | FNV-1a 64 |
|---|---:|---:|---:|---:|---:|---:|
| Empty file | 0 | 0 | 0 | 0 | 0 | 14695981039346656037 |
| `123456789` | 9 | 477 | 49 | 57 | 3421780262 | 492395637191921148 |
| Single `00` byte | 1 | 0 | 0 | 0 | 3523407757 | 12638153115695167455 |
| Single `ff` byte | 1 | 255 | 255 | 255 | 4278190080 | 12638352127299873646 |
| Mixed binary, Unicode/space filename, extra argument | 6 | 458 | 0 | 255 | 1085941930 | 14401188824452871945 |
| All 256 byte values, non-UTF-8 filename | 256 | 32640 | 0 | 255 | 688229491 | 4774620800949106213 |
| Multi-megabyte-boundary fixture | 1048577 | 133693457 | 0 | 255 | 3993361336 | 6542131459586642268 |
| Large all-`ff` fixture | 16843216 | 4295020080 | 255 | 255 | 2041392223 | 4817315073859489685 |

The large fixture specifically verifies that `byte_sum` is not truncated to 32 bits. Several cases verify unsigned decimal formatting above the signed 32-bit and signed 64-bit maxima.

Exact smoke-test stdout:

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

### Error inputs

Each case returned status **1**, produced empty stdout, and produced the following stderr. The lines below include the exact visible text; each ended with a newline.

| Input | Exact stderr |
|---|---|
| No argument | `error: usage: clib_cli FILE` |
| Missing file | `error: cannot read file: missing: not found` |
| Empty path argument | `error: cannot read file: "": not found` |
| Directory | `error: cannot read file: .: is a directory` |
| Missing non-UTF-8 path | `error: cannot read file: bad-\xfe: not found` |
| Permission-denied file | `error: cannot read file: locked: permission denied` |

The permission-denied fixture was created in scratch space, chmodded to mode `000`, and restored to mode `600` in a `finally` block.

None of these processes terminated by signal or printed a panic, abort, or stack trace.

## 4. Friction, errors, and newcomer observations

I distinguish the decisions that required documentation lookup from actual failures. I did not encounter a confirmed Grail bug, incorrect diagnostic, or blocking documentation defect.

All book references below are to the permitted rendered `$B/*.md` chapters. All `docs/` references are to the permitted `$H/docs/` documents.

### F1 — Mapping the C pointer/length pair

**Primary category: none.**

The main ABI question was whether to declare separate data-pointer and length parameters or use a Grail byte view. An incorrect choice here could have shifted the `MiniStats *out` argument.

The documentation answered this directly, including an example with the same `mini_crc32` function name:

- `docs/ffi.md:45–50` — C integer types and byte-view mapping.
- `docs/ffi.md:71–83` — explicit pointer-then-length calling convention and `mini_crc32` example.
- `docs/ffi.md:227–232` — borrowing and no-copy behavior.
- `ffi.md:9–11` — introductory parameter shapes.
- `mini_crc.h:16–20` — supplied C prototypes.

Reproduction:

```grl
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;
```

The declaration worked unchanged on the first attempt. No separate pointer manipulation, length conversion, or bindgen workaround was needed.

**Compiler diagnostic:** none.

### F2 — Writable C records and initialization

**Primary category: none.**

The distinction between an uninitialized Grail value and zero-filled C-compatible output storage required attention. I needed to confirm that the following was legal and that the compiler recognized initialization through the foreign call:

```grl
mut stats: MiniStats;
status := unsafe { mini_stats(data, &mut stats) };
```

Relevant references:

- `ffi.md:46–52` — writable record out-parameter and initialization rules.
- `ffi.md:122–131` — concrete fill-and-read example.
- `ffi.md:283–288` — distinction between storage and initialized values.
- `docs/ffi.md:377–389` — natural C layout and permitted field types.
- `mini_crc.h:7–14,18–20` — exact record layout and status contract.

The checker accepted the initialized record and its subsequent return in a tuple. Empty-input behavior matched the supplied contract.

**Compiler diagnostic:** none.

### F3 — Choosing the correct CLI argument API

**Primary category: none.**

The most obvious entry point, `fn main(argument: &[u8])`, was not the right fit for controlling the missing-argument error. The documented native shim rejects the wrong argument count itself. The text-oriented `env::args()` also loses arbitrary Unix filename bytes.

Relevant references:

- `host-io.md:3–4,20–24` — single-argument entry behavior, raw argument APIs, and indexing.
- `host-io.md:119–138` — recoverable CLI file-reading example.
- `standard-library.md:427–432` — raw versus lossy argument decoding.
- `docs/reference.md:1663–1673` — entry points, argument indexing, and raw file reads.

Resolution:

```grl
path := env::arg_bytes(1).context("usage: clib_cli FILE")?;
```

The tests confirmed missing-argument handling, a filename containing `0xff`, a missing filename containing `0xfe`, spaces, Unicode, and use of the first argument when another argument is supplied.

**Compiler diagnostic:** none.

### F4 — Avoiding aborting file reads

**Primary category: none.**

The introductory file example first presents `host::read_file`. That function would be unsuitable for the requested recoverable error behavior. The same chapter explicitly warns about its aborting behavior and provides the appropriate alternative.

Relevant references:

- `host-io.md:40–49` — introductory low-level read example.
- `host-io.md:59–67` — explicit abort warning and recoverable `fs::read`.
- `host-io.md:26–37` — fallible main and useful path-aware errors.
- `docs/reference.md:986–1003` — status 1 reporting, propagation, and `.context`.
- `docs/reference.md:1671–1673` — filesystem errors already include the path.

Resolution:

```grl
data := fs::read(&path).context("cannot read file")?;
```

The existing filesystem error provided the path and OS reason without manually converting bytes into text. This also avoided duplicate `error:` prefixes.

I did not deliberately invoke the aborting API. All six negative cases exercised the recoverable implementation.

**Compiler diagnostic:** none.

### F5 — Unsafe expressions and returning the two results

**Primary category: none.**

The rendered FFI examples frequently use mutable scalar bindings initialized before an `unsafe` block. I checked whether the block itself could yield a value instead, which made it possible to keep both unchecked operations narrow.

Relevant references:

- `docs/reference.md:1552–1560` — unsafe blocks yield their tail value.
- `docs/reference.md:239,361` — tuple types and destructuring.
- `docs/reference.md:964–979` — result types and error erasure.
- `docs/style.md:428–438` — localize unsafe operations and document preconditions.

The following worked as written:

```grl
status := unsafe { mini_stats(data, &mut stats) };
fnv := unsafe { mini_fnv1a64(data) };
```

Likewise, `(stats, fnv) := checksums(&data)?;` was accepted without additional annotations or manual result matching.

**Compiler diagnostic:** none.

### F6 — Raw byte fields versus decimal output

**Primary category: none.**

The style documentation distinguishes raw byte sequences from text formatting. I needed the `u8` minimum and maximum fields to print as decimal integers, not characters, hexadecimal, or escaped byte values.

Relevant references:

- `docs/style.md:499–504` — f-string formatting and raw byte-sequence restrictions.
- `bytes-and-text.md:34` — integer formatting.
- `bytes-and-text.md:217–224` — interpolation syntax.
- `ffi.md:18–27` — narrow integer normalization.

The direct interpolation in the submitted source produced `min=255 max=255` for the one-byte `ff` fixture and `min=0 max=255` for mixed binary data. No widening cast was required.

**Compiler diagnostic:** none.

### F7 — Formatter and the long output literal

**Primary category: none.**

This was the only source transformation after the initial write. The initial `println` occupied one long line. The formatter placed the function call over multiple lines but retained the complete f-string literal on one line.

Initial spelling:

```grl
    println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
```

Formatted spelling:

```grl
    println(
        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    );
```

Relevant references:

- `cheatsheet.md:168` — explicitly states that a long literal is never split and may remain over 100 columns.
- `docs/reference.md:1773` — formatter command and layout policy.

Exact first formatter output:

```text
formatted main.grl
```

The subsequent format checks succeeded. I left the formatter's canonical output rather than manually breaking the output into separate print operations.

### F8 — Whole-file storage and testing scope

**Primary category: limitation.**

The implementation holds the entire input in memory. This is a scope and API limitation of the chosen implementation, not a demonstrated Grail defect.

The supplied checksum functions accept a single contiguous pointer/length pair. The header does not expose an incremental checksum state API. Grail provides streaming reads, but using them alone would not satisfy the requirement to call these particular C functions on the complete file without retaining its bytes.

Relevant references:

- `mini_crc.h:16–20` — whole-buffer function signatures.
- `host-io.md:65–74` — whole-file versus streaming filesystem interfaces.
- `docs/ffi.md:71–83,227–232` — contiguous byte views crossing the C boundary.

The largest verified file was 16,843,216 bytes. I did not force memory exhaustion.

**Compiler diagnostic:** none.

### F9 — Native versus interpreter verification

**Primary category: limitation.**

The documented checking interpreter does not support the combination of foreign calls and host filesystem I/O required by this task.

Relevant references:

- `docs/style.md:444–449` — interpreter subset and native verification recommendation.
- `docs/reference.md:1594` — verification using native builds.

I therefore used static checking followed by native compilation and execution. I did not run `grail run --check` and did not observe a status-98 failure; the limitation was established from the documentation.

**Compiler diagnostic:** none.

### Negative-evidence summary

- Failed source revisions: **0**.
- Unexpected compiler diagnostics: **0**.
- Compiler warnings: **0**.
- Failed builds or links: **0**.
- Unexpected runtime failures: **0**.
- Verification assertion failures: **0**.
- Confirmed documentation errors: **0**.
- Confirmed compiler/runtime bugs: **0**.
- Misleading compiler messages encountered: **0**.
- Manual compiler-error workarounds: **0**.

There was no failed attempt omitted from this report. The API questions above were resolved through the permitted documentation before writing the source.

## 5. Exact commands

All shell operations were dispatched through:

```python
borg.exec(
    prefix + cmd,
    host="archlinux",
    workdir="/home/shulgin/grail/.work/p9-astra-t35/work/clib_cli"
)
```

The exact reusable shell prefix for every invocation was:

```sh
export H=/home/shulgin/grail/.work/gate4-dd83b983a/checkout C=/home/shulgin/grail/.work/gate4-dd83b983a/checkout/.work/native/4df14e99850b5f2253792c33/grail B=/home/shulgin/grail/.work/p9-astra-t35/_book_rendered W=/home/shulgin/grail/.work/p9-astra-t35/work/clib_cli TASK=/home/shulgin/grail/.work/p9-astra-t35/tasks/clib_cli/TASK.md
export SDL_AUDIODRIVER=dummy GRAIL_HOME="$H" TMPDIR=/home/shulgin/grail/.work/p9-astra-t35/tmp/clib_cli PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
export TMP="$TMPDIR" TEMP="$TMPDIR" GRAIL_CACHE_DIR="$TMPDIR/cache"
cd "$W" || exit 1
```

The following are the command bodies appended to that prefix, in execution order.

### A. Task and permitted documentation inspection

```sh
nl -ba "$TASK"; ls -la; printf "%s\n" "$B"/*.md
```

```sh
nl -ba mini_crc.h; sha256sum mini_crc.h libmini_crc.a; wc -l "$B"/{ffi,host-io,bytes-and-text,introduction,standard-library}.md "$H"/docs/{ffi,reference,style}.md; nl -ba "$B/ffi.md"
```

```sh
nl -ba "$B/host-io.md"; rg -n 'args|eprint|read_.*byte|read_file|fmt|grail (build|check)|stderr|main\(' "$B"/{introduction,cheatsheet,standard-library}.md "$H"/docs/reference.md
```

```sh
rg -n '\&\[u8\]|size_t|lib "|packed|C layout' "$H/docs/ffi.md"; nl -ba "$H/docs/reference.md" | sed -n '960,1003p;1663,1676p'; rg -n 'context\(|return error\(|\?\? return' "$B/enums-and-errors.md"; rg -n 'unsafe|extern|f-string|binding|^#' "$H/docs/style.md"
```

```sh
nl -ba "$H/docs/style.md" | sed -n '1,14p;53,87p;166,206p;428,455p;481,510p'; nl -ba "$H/docs/ffi.md" | sed -n '16,39p;71,84p;227,237p;376,390p'; rg -n 'initializer|initializ|unsafe' "$B/bindings.md" "$H/docs/reference.md" | head -40
```

```sh
rg -n 'tuple|\(.*?, .*?\) := |!\(\w+, \w+\)' "$B"/{functions,bindings,enums-and-errors,cheatsheet}.md "$H/docs/reference.md" | head -35; nl -ba "$H/docs/reference.md" | sed -n '1552,1560p'
```

### B. Initial implementation, formatting, and checking

```sh
cat > main.grl <<'GRL'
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

extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;

fn checksums(data: &[u8]) -> !(MiniStats, u64) {
    mut stats: MiniStats;
    // Both calls borrow the bytes only for the call. Only mini_stats writes to stats.
    status := unsafe { mini_stats(data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(data) };
    (stats, fnv)
}

fn main() -> !() {
    path := env::arg_bytes(1).context("usage: clib_cli FILE")?;
    data := fs::read(&path).context("cannot read file")?;
    (stats, fnv) := checksums(&data)?;
    println(f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}");
}
GRL
"$C" fmt main.grl && "$C" fmt --check main.grl && "$C" check main.grl --deny-warnings
rc=$?; nl -ba main.grl; exit "$rc"
```

Exact compiler stdout, excluding the subsequent `nl` source listing:

```text
formatted main.grl
ok
```

Exact compiler stderr:

```text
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
    Finished check in 1.17s (7 cached, 10 checked)
```

Exit status: **0**.

### C. Native build and smoke tests

```sh
set -e
ulimit -c 0
"$C" build main.grl --deny-warnings -o "$TMPDIR/clib_cli"
printf %s 123456789 > "$TMPDIR/digits"
: > "$TMPDIR/empty"
"$TMPDIR/clib_cli" "$TMPDIR/digits"
"$TMPDIR/clib_cli" "$TMPDIR/empty"
ls -la
```

Exact compiler stderr:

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
     Linking /home/shulgin/grail/.work/p9-astra-t35/tmp/clib_cli/clib_cli (17 modules)
    Finished /home/shulgin/grail/.work/p9-astra-t35/tmp/clib_cli/clib_cli in 1.26s (7 cached, 10 compiled)
```

Exit status: **0**.

### D. Independent verification script and execution

The following command creates the complete reproducible test harness in the assigned scratch directory. It does not modify any supplied input.

```sh
ulimit -c 0
cat > "$TMPDIR/verify.py" <<'PY'
import os, subprocess, sys, zlib
os.chdir(os.environ['TMPDIR'])
def cli(*args):
    p = subprocess.run([sys.argv[1], *args], capture_output=True, timeout=10)
    print(args, p.returncode, p.stdout, p.stderr)
    return p.returncode, p.stdout, p.stderr
def check(name, data, *extra):
    with open(name, 'wb') as f:
        f.write(data)
    h = 14695981039346656037
    for b in data:
        h = ((h ^ b) * 1099511628211) & ((1<<64)-1)
    line = (f'bytes={len(data)} sum={sum(data)} min={min(data,default=0)} '
            f'max={max(data,default=0)} crc={zlib.crc32(data)} fnv={h}\n').encode()
    assert cli(name, *extra) == (0, line, b''), line
check('empty', b'')
check('digits', b'123456789')
check('zero', b'\0')
check('high', b'\xff')
check('café file', b'\xff\0A\n\x80\0', 'missing')
check(b'raw-\xff', bytes(range(256)))
check('multi', bytes(range(256))*4096 + b'\x11')
check('wide', b'\xff'*(2**24+66000))
with open('locked', 'wb') as f:
    f.write(b'locked')
os.chmod('locked', 0)
try:
    for args in [(), ('missing',), ('',), ('.',), (b'bad-\xfe',), ('locked',)]:
        code, out, err = cli(*args)
        assert code == 1 and not out and err.startswith(b'error: cannot read file' if args else b'error: usage:')
finally:
    os.chmod('locked', 0o600)
PY
python3 -I -S -B "$TMPDIR/verify.py" ./clib_cli
```

Exact verification stdout:

```text
('empty',) 0 b'bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037\n' b''
('digits',) 0 b'bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148\n' b''
('zero',) 0 b'bytes=1 sum=0 min=0 max=0 crc=3523407757 fnv=12638153115695167455\n' b''
('high',) 0 b'bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646\n' b''
('café file', 'missing') 0 b'bytes=6 sum=458 min=0 max=255 crc=1085941930 fnv=14401188824452871945\n' b''
(b'raw-\xff',) 0 b'bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213\n' b''
('multi',) 0 b'bytes=1048577 sum=133693457 min=0 max=255 crc=3993361336 fnv=6542131459586642268\n' b''
('wide',) 0 b'bytes=16843216 sum=4295020080 min=255 max=255 crc=2041392223 fnv=4817315073859489685\n' b''
() 1 b'' b'error: usage: clib_cli FILE\n'
('missing',) 1 b'' b'error: cannot read file: missing: not found\n'
('',) 1 b'' b'error: cannot read file: "": not found\n'
('.',) 1 b'' b'error: cannot read file: .: is a directory\n'
(b'bad-\xfe',) 1 b'' b'error: cannot read file: bad-\\xfe: not found\n'
('locked',) 1 b'' b'error: cannot read file: locked: permission denied\n'
```

Verification-script stderr: empty.

Verification-script exit status: **0**.

### E. Final uncached check and integrity inspection

```sh
set -e
"$C" fmt --check main.grl
"$C" check main.grl --deny-warnings --no-cache
sha256sum mini_crc.h libmini_crc.a main.grl
ls -la
rg -n 'integer|decimal|f-string' "$B/bytes-and-text.md" | head -20
```

Exact combined compiler stdout:

```text
ok
```

Compiler stderr: empty.

Exit status: **0**.

Final directory listing:

```text
total 12
drwxr-xr-x 1 shulgin shulgin   62 Dec 29 10:37 .
drwxr-xr-x 1 shulgin shulgin   96 Dec 29 10:35 ..
-rw-r--r-- 1 shulgin shulgin 1932 Dec 29 10:35 libmini_crc.a
-rw-r--r-- 1 shulgin shulgin 1039 Dec 29 10:37 main.grl
-rw-r--r-- 1 shulgin shulgin  562 Dec 29 10:35 mini_crc.h
```

## 6. Residual risks and unverified behavior

1. **Memory consumption:** Whole-file reading requires memory proportional to file size. Allocation exhaustion and extremely large inputs were not tested.
2. **Foreign failure branch:** `mini_stats` is documented to return `-1` for a null output pointer. The implementation always passes valid writable storage, so this branch was not dynamically forced. The nonzero-status check is present.
3. **Target portability:** Verification was native on the assigned `archlinux` host using the exact supplied compiler and static archive. Other platforms, alternate ABIs, and other compiler builds were not tested.
4. **Exceptional filesystem behavior:** Missing files, empty paths, directories, invalid UTF-8 filenames, and permission errors were tested. Mid-read device failures, changing files, nonterminating streams, and filesystem races were not.
5. **Extra arguments:** The task says to take the first path argument. The implementation ignores subsequent arguments, which was explicitly tested. It does not enforce an exactly-one-argument policy.
6. **Build configuration:** The ordinary native build was exercised with warnings denied. No separate release, debug, or interpreter execution was performed.

**Final assessment:** The requested CLI is complete for the specified task. The supplied documentation was sufficient to implement it without trial-and-error compiler fixes. The native tests establish correct C interoperation, exact output formatting, unsigned numeric handling, byte-exact filename handling, and recoverable file-error behavior.

</details>
