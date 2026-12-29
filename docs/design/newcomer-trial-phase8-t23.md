# Phase 9 · Gate 5 · Trial 23 — NOT CLEAN

The four submissions pass the official grader, the three independent compiler checks and the behavioral probes. **One compiler bug and one misleading diagnostic are confirmed**, both arising from the HTTP task. The gate requires zero findings (`tests/design-completion/newcomer-p5/tasks.json:6-7`). Trial 24 was not started.

| Task | Official | fmt --check | check --no-cache --deny-warnings | build --no-cache | Deeper behavior | Confirmed Grail findings |
|---|---|---|---|---|---|---|
| `http_server` | PASS | PASS | PASS | PASS | PASS | 1 bug, 1 poor-message |
| `generic_btree` | PASS | PASS | PASS | PASS | PASS | 0 |
| `zero_alloc_codec` | PASS | PASS | PASS | PASS | PASS | 0; documented statement syntax discussed below |
| `clib_cli` | PASS | PASS | PASS | PASS | PASS | 0 |

**Totals:** official 4/4; formatting 4/4; strict checking 4/4; uncached builds 4/4; independent behavior 4/4. Forbidden reads 0; model fallbacks/rate-limit switches 0. Confirmed Grail failures: **doc 0 · limitation 0 · bug 1 · poor-message 1**. The two findings describe different effects of the same trigger, not two unrelated compiler defects. Raw tester labels, including the reproduced syntax restriction and non-Grail mistakes, are reconciled below.

Paths beginning with a task name, `_audit` or `_book_rendered` are relative to `/home/shulgin/grail/.work/p9-astra-t23/` on `archlinux`. `compiler/`, `docs/`, `tests/` and `tools/` citations are relative to the read-only checkout listed below. Line numbers are one-based; the failing examples are **not** the final submissions.

## Confirmed findings

### B1 · bug · unbraced `break` in a match initializer causes a false E0006 on a borrowed scope

- Tester: `http_server/friction.md:3-30`. I reconstructed the initial server from that tester’s journal call 21, using its original format step. `_audit/http-first.grl:71-77` binds the accepted stream with `Err(_) => break` and then spawns a task. Strict checking exits 1 at **77:18**, saying `scope` was moved (`_audit/http-first.log:1-8`). The closure captures the stream and listener, not `scope`.
- Socket-free reproduction: `_audit/scope.grl:1-10` is the code block in `http_server/friction.md:17-26`. The only copied capture is `n`. Both strict checking and uncached building exit 1 at **6:15** (`_audit/scope.log:1-8`, `_audit/scope.build.log:1-8`).

```grl
fn main() {
    task_scope(|sc| {
        mut i := 0;
        loop {
            n := match i { 2 => break, _ => i };
            sc.spawn([copy n] || { println(f"{n}"); });
            i += 1;
        }
    });
}
```

- The book explicitly permits unbraced `break` and both braced and unbraced diverging arms in value matches (`_book_rendered/enums-and-errors.md:420-423,429-439`). The body parameter is `&Scope`, and copying an index into a spawn is supported (`docs/reference.md:1351-1360`; `_book_rendered/concurrency.md:443-444`). No ownership of `sc` is transferred by that initializer.
- Controlled change: replacing only `2 => break` with `2 => { break; }` passes, builds and runs, producing 0 and 1 (`_audit/braced.grl:5-6`, `_audit/braced.log:1-2`, `_audit/braced-run.log:1-4`). The same one-arm change works in the full server (`_audit/http-braces.grl:73-77`, `_audit/http-braces.log:1-2`). An explicit guard, a `while` loop and a non-diverging value match also check; the guard and while binaries both run (`_audit/guard.grl:4-6`, `_audit/while.grl:4-6`, `_audit/matchval.grl:4-6`). The submitted server uses `while Ok(stream) := listener.accept(0)` (`http_server/main.grl:100-104`).
- Coordinator-only source anchors: `compiler/native.grl:105021-105039` processes a braced value arm, while `compiler/native.grl:105046-105049` dispatches a bare loop exit. These locate the differing paths, not a claim about the precise internal state corruption. The behavior and isolation are demonstrated without compiler modifications.

### M1 · poor-message · E0006 points to no move and offers ineffective repairs

- Tester: `http_server/friction.md:32-37`. `_audit/scope.log:1-7` and `_audit/http-first.log:1-7` point only to the later spawn; neither labels an earlier move. The help suggests cloning, borrowing or keeping a move result. In the reproducer no such result exists. `compiler/native.grl:12077-12084` makes the move-site label conditional but emits the moved-value claim; `compiler/native.grl:12123-12128` constructs the generic suggestions.
- I tried each concrete receiver suggestion independently. `sc.clone().spawn(...)` still produces E0006 at 6:15 (`_audit/try-clone.grl:6`, `_audit/try-clone.log:1-8`); `(&sc).spawn(...)` produces “reference has no access authority” at 6:17 (`_audit/try-borrow.grl:6`, `_audit/try-borrow.log:1-6`). `grail explain E0006` describes assignment of an owned vector (`_audit/explain.log:1-11`), not this borrowed receiver. This is a poor diagnostic in this case, not a separate claim that the general explanation of real moves is wrong.
- Regression check: the unbraced and braced forms should both accept the same borrowed receiver. No copy or reborrow should be required. Do not suggest repairs for a nonexistent move.

## Remaining log entries and independent resolution

- **HTTP application mistake** — `http_server/friction.md:39-46`. Rebuilt the earlier header-only handler after the loop workaround (`_audit/http-header.grl:54-63,71-75`). With a 5-byte POST body it returned `bye` and EOF. A 98,304-byte one-write POST returned `bye` followed by a reset (errno 104), not clean EOF. The submitted version accounts for buffered body bytes and drains the rest (`http_server/main.grl:39-48,73-90`); 5 bytes, 98,304 bytes and 102,400 bytes in ten pieces with intervening health checks all ended cleanly (`_audit/post.log:1-6`). This was unread request data in the tester’s earlier program, not a compiler or final-submission failure.
- **Codec, tester label `limitation`** — `zero_alloc_codec/friction.md:3-15`. The restriction is real and reproduced, but it is a documented distinction between an expression and a statement, not an unavailable operation. The original source from journal call 17 has `Err(err) => assert(err == expected),` at `_audit/codec-original.grl:99:21`. Replaying the chained commands separately corrects the attribution in the log: `fmt` and `fmt --check` both return 0; **check** and **build** each reject it with the specific braced form (`_audit/arm-exact.log:1-18`). `assert` is explicitly listed among the statements that require braces (`_book_rendered/enums-and-errors.md:403-405,420-423`; `compiler/native.grl:105051-105057`). Following the diagnostic produced a byte-identical formatted copy of the passing submission (`zero_alloc_codec/main.grl:96-103`). The documented construct needs neither a workaround nor a changed operation; I retain this as a verified learning point rather than count invalid syntax as a Grail limitation failure. This differs from B1, where both forms are explicitly valid.
- **Python orchestration warnings** — `http_server/friction.md:48-52`, `zero_alloc_codec/friction.md:17-22`, `clib_cli/friction.md:21-25`. Journal outputs HTTP 26, codec 11 and CLI 9 respectively show Python `SyntaxWarning` for backslash-space or backslash-parenthesis in the command strings. Replayed both in Python without invoking Grail (`_audit/http-warning.py:1-7`, `_audit/cli-warning.py:1-7`; respective `.log:1-2`). Each raw-string control produced the same command fragment without the warning. No search failure or Grail defect.
- **No other reports:** `generic_btree/friction.md:3-9` explicitly reports zero; `clib_cli/friction.md:3-7` explicitly reports zero Grail issues. Their successful checks, source and journal events corroborate those accounts.

## Independent behavior and grading evidence

All independent compiler commands used each task directory as the working directory and the coordinator’s separate `_audit/{cache,tmp,xdg_cache}`. The official grader did not replace any submission. Each tester formatted its own code. The coordinator ran only `fmt --check main.grl`, `check --no-cache --deny-warnings main.grl` and `build --no-cache main.grl` on the submitted files; reproducer edits and formatting were confined to scratch copies. Exact shell arguments, working directory, return code and output are in `_audit/<task>.{positional,grade,fmt,check,build}.log`, with driver `_audit/grade.py`.

**Grader argument detail:** for each task the literal trailing positional task argument requested in the instructions was attempted and returned usage (exit 2, no grade). The checked-in `tools/grade-newcomer-p5.mjs:15-18,206-213` requires `--task`; `:215-223` dispatches and returns the verdict. The four results below use that required flag, not a modified or substitute grader. In each task directory, with `C` the checkout, `G` the pinned compiler, `R` the trial root and `t` the task ID:

```sh
ulimit -c 0; export SDL_AUDIODRIVER=dummy
bun "$C/tools/grade-newcomer-p5.mjs" --compiler "$G" --dir "$R/$t" "$t"         # usage only
bun "$C/tools/grade-newcomer-p5.mjs" --compiler "$G" --dir "$R/$t" --task "$t"  # official
```

```text
PASS [http_server]: port=42007, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

- **HTTP** — inspected `http_server/main.grl:9-36,50-93,96-108` for response framing, stream cleanup, task lifetime and post-join listener close. Independently ran three loopback rounds, each with two held partial requests, 36 requests dispatched across eight workers, method/route mismatches and distinct echo payloads. Checked exact status, CRLF framing, one correct length, connection close, body and EOF. After the shutdown response, new connections were refused while both held requests completed; all runs exited 0 with empty stderr (`_audit/deep-http.py`, `_audit/deep-http.log`). Additional low-limit and POST runs: `_audit/post.py`, `_audit/post.log:1-6`, including 256 health requests and 128 early disconnects with the server capped at 96 file descriptors. No claim of a formal leak proof.
- **B-tree** — `generic_btree/main.grl:4-7,26-45,48-86,89-125,128-187` implements degree 2, natural comparison, child/root splitting, replacement, borrowed traversal, both task instantiations and exact assertions. Independent driver replaced only `main` and its following text in a scratch copy. Checked key bounds recursively, 1–3 entries per nonempty node, internal fan-out, uniform leaf depth, subtree count, exact traversal, missing keys, old/new strings and stable size for three 2,053-key orders (steps 1, 2052 and 911 modulo 2053). Also inserted and overwrote 257 owned string keys. Native and release both passed (`_audit/deep-tree.grl`, `_audit/deep-tree{,--release}.log`).
- **Codec** — `zero_alloc_codec/main.grl:1-19,27-85,87-125` contains checked discriminants, no-allocation encode/decode and on-stack verification. In `_audit/make-codec.py`, a deterministic Python `struct.pack` oracle generated 36 independent big-endian byte images, including zero and maximum fields and both flags. The scratch `$no_alloc` test checked exact-fit output at an offset, sentinels, all short input/output prefixes, unchanged short buffers, exact decoded values and all 253 invalid kind bytes with payloads. Native and release both passed (`_audit/deep-codec.grl`, `_audit/deep-codec{,--release}.log`).
- **C CLI** — `clib_cli/main.grl:4-31` uses the supplied relative archive, C struct and byte views, handles missing arguments and failed reads, and calls the required functions. An independent Python reference used `zlib.crc32`, byte statistics and a masked FNV-1a loop. Exact newline-terminated stdout, clean stderr and exit 0 matched seven files (empty, 00, ff, mixed binary, all byte values, 65,537 repeated bytes and 1,048,591 deterministic random bytes), including relative/absolute paths, spaces and Unicode. No argument, missing file and directory each produced empty stdout, useful stderr and exit 1 (`_audit/deep-cli.py`, `_audit/deep-cli.log`).

## Blindness, model and isolation audit

- Coordinator session `01a2bf53-7187-7fa9-8f98-764baf09e0d1`. Model pin `openai / gpt-6.3-astra / max / standard` checked against current settings; explicitly passed on all four concurrent fresh spawns. No coaching, follow-ups, prior results, scorer details or cross-task data were supplied. All four initial user messages matched the prepared prompts with their own verbatim brief. All completed; synchronization used `wait_agent` and delivered completion events, not status polling.
- Per child: `inspect_agent(target=..., limit=1000, include_tools=True)`, full `history_index` pagination by session, `query_history` expansion of the seven bounded output records and comparison with `list_agents`. Counts and call sequences are in `_audit/agents.json`.

| Child | Session | Inspect messages / journal records | Runtime tool calls | Forbidden reads | Fallbacks |
|---|---|---:|---:|---:|---:|
| `t23-http_server` | `01a2bf54-8e29-72dd-a5ce-8233690aaf44` | 48 / 48 | 23 | 0 | 0 |
| `t23-generic_btree` | `01a2bf54-8e46-7983-8a26-c64dd9b00620` | 30 / 30 | 14 | 0 | 0 |
| `t23-zero_alloc_codec` | `01a2bf54-8e59-7748-8351-9228087ddc8a` | 28 / 28 | 13 | 0 | 0 |
| `t23-clib_cli` | `01a2bf54-8e6d-7d90-b272-5c572a970b24` | 24 / 24 | 11 | 0 | 0 |

Reviewed the command wrappers, expansions, reads, scratch writes, compiler verbs and test commands, including the final submission sources. All 61 tool-use records use `runtime_exec`; commands used `borg.exec` targeting `archlinux` with the core limit, dummy audio, task-local working directory and private cache/temp settings. Non-shell Borg calls were session, host and planning metadata. No disallowed file or history access or unapproved compiler invocation was seen. No model/provider error, reconfiguration, fallback or rate-limit switch was found in the accessible session metadata and journals. Literal “fallback” hits outside the instructions were Grail documentation text. This is a transcript audit, not a kernel-level trace. Compiler source citations in this report were read only by the coordinator after the blind runs.

## Pin and file integrity

- Host: paired `archlinux`. Shell prelude: `ulimit -c 0; export SDL_AUDIODRIVER=dummy`. All coordinator scratch, grading caches and probe files are in the trial workspace, never the checkout. The checkout served as `GRAIL_HOME`. The exact compiler was `GRAIL_COMPILER` throughout. No compiler rebuild or checkout edit.
- Checkout: `/home/shulgin/grail/.work/gate4-04d7bdb37/checkout`
- HEAD: `04d7bdb37b849f5df6dadd51cc5781575946ed64`
- Compiler: `/home/shulgin/grail/.work/gate4-04d7bdb37/checkout/.work/native/4d472d92b34e6a2dbcfd81ec/grail`
- SHA-256: `a8294fa744322bb7b140f86d1b6d5d26335deb053e7d7a38df799422a9a7b2ea`
- Verified both pins before launch, immediately before grading and at close (UTC peer timestamps: 2026-12-29T01:05:02Z, 2026-12-29T01:12:43Z, 2026-12-29T01:16:48Z; `_audit/pin.before`, `_audit/pin.grade`, `_audit/pin.end`).
- All 27 rendered Markdown chapters, including `cheatsheet.md`, and only the nine designated user docs were enumerated individually in every prompt. Preflight found no raw `{{example:`, `{{source:` or `{{perf:` markers in the chapters. `_audit/public.before` lists the exact paths and SHA-256 for all 36. Public inputs and grader/brief hashes (`_audit/inputs.before`) reverified unchanged.
- Created writable `cache`, `tmp`, `xdg_cache` per task and separately for `_audit`. Only `clib_cli/clib/` was seeded: copied `mini_crc.h` and `mini_crc.c` from the pinned fixture, ran `cc -std=c99 -O2 -Wall -Wextra -Werror -c .../mini_crc.c -o .../mini_crc.o` then `ar rcs .../libmini_crc.a .../mini_crc.o`, removed the object (`tools/grade-newcomer-p5.mjs:58-68`). All three hashes still match `_audit/clib.before`. The grader independently stages its own files in the CLI task root (`tools/grade-newcomer-p5.mjs:147-152`); it does not replace the supplied subdirectory archive.

### Pre-grade SHA-256, unchanged after grading and at close

```text
47d97ea9202872da78a54b6200f2a3f600b7ca0e3c8cdda1dab7082c6c3f4ef5  http_server/main.grl
c266f2b3a724a45b9934cff2f4780188bbf46c965cad41fef81f81eb5a3498d6  http_server/friction.md
db36caf2f967c27ba8e858a06097f92fb07c9fbe89c108201f94d85961dd2956  generic_btree/main.grl
c945ca0f7fce381335fe589763513be0925cd7be16bc33d7266b34a580fcfcdd  generic_btree/friction.md
fdec857409abfcb9137ad41886cf4605977c1725cb184f3af9defc1b7ae978e6  zero_alloc_codec/main.grl
5e4bb7652e505a76124fbb70cd8f2f950f0d0da4f05f1aa8e37e465a92091ab8  zero_alloc_codec/friction.md
4126e811d2f7084e987400947df7cc899429f86d8797f7c4275f480768f51fb9  clib_cli/main.grl
dcaedf761189d4d6d8b562538c9cc8a9d9ef75aa4b722f81221cfe722bc81ae1  clib_cli/friction.md
```

`_audit/sources.before` was recorded before either invocation of the grader and checked afterward. `_audit/sources.after` is the final independent manifest. The report checksum is recorded separately in `_audit/report.sha256` to avoid a self-reference.

**Decision:** stop after Trial 23. The two verified HTTP findings independently prevent a clean result. No Trial 24 workspace or testers were initiated by this coordinator.
