# Gate 5 Newcomer Trial Report — Phase 5 (`e0ae88ae0`)

*Conducted by session `01a29afd` on `2026-12-23` against Phase 5 close-out `e0ae88ae0` per `docs/design/design-completion.md` (Confidence L288).*

## Protocol & Isolation
- Four independent fresh tester agents (`newcomer-p5-{http_server,generic_btree,zero_alloc_codec,clib_cli}`) ran in parallel using the session's own model, each given an isolated empty workspace (`/tmp/newcomer-p5-run/<task>`) plus the `mini_crc.h`/`libmini_crc.a` fixture for `clib_cli`.
- **Strict isolation:** Testers were allowed to read **only** `book/`, `docs/`, and invoke the `grail` compiler binary; reading `compiler/`, `lib/`, `tests/`, `tools/`, or `examples/` was strictly forbidden.
- Each finished solution was verified both by the tester (`--deny-warnings`, `grail fmt --check`) and by the automated end-to-end grader (`tools/grade-newcomer-p5.mjs`).

## Summary Scorecard

| Task | Automated Grader (`tools/grade-newcomer-p5.mjs`) | `--deny-warnings` | `doc` | `limitation` | `bug` | `poor-message` | Total Friction |
|---|---|---:|---:|---:|---:|---:|---:|
| 1. `http_server` (HTTP/1.1 + graceful shutdown) | **PASS** (4 routes + live TCP graceful exit 0) | PASS | 3 | 1 | 3 | 1 | 8 |
| 2. `generic_btree` (`BTree<K, V>`, `u64` & `string`) | **PASS** (native + `--release`) | PASS | 1 | 3 | 0 | 3 | 7 |
| 3. `zero_alloc_codec` (`$no_alloc` binary codec) | **PASS** (native + `--release`, verified `$no_alloc`) | PASS | 0 | 1 | 0 | 2 | 3 |
| 4. `clib_cli` (`libmini_crc.a` C99 CLI tool) | **PASS** (2 data files + missing-file error exit) | PASS | 3 | 0 | 2 | 0 | 5 |
| **Total** | **4 / 4 PASS** | **4 / 4 PASS** | **7** | **5** | **5** | **6** | **23** |

**Gate 5 Verdict (Phase 5):** Functional completion is **4/4**, but Gate 5 requires **two consecutive trials with zero `doc`/`limitation`/`bug`/`poor-message` failures**. Every item below is triaged and routed for resolution before the Phase 8 re-trial.

## Friction Triage

### 1. Documentation Gaps (`doc`: 7 items — FIXED immediately in P6-Track 3)
1. `book/chapters/bytes-and-text.md`: removed stale `use strings;` guidance that triggered `W0004` under `--deny-warnings` after S15.
2. `book/chapters/standard-library.md`: documented exact `socket` TCP signatures (`connect`, `accept`, `read`, `read_all`, `write_all` without `timeout_ms`, `close`) and that `timeout_ms == 0` waits indefinitely.
3. `book/chapters/standard-library.md` & `book/chapters/host-io.md`: documented `env::args() -> []string` (`args[0]` = executable path), `env::var(name: &str) -> string?`.
4. `book/chapters/standard-library.md` & `book/chapters/host-io.md`: documented `fs::read(path: &[u8]) -> fs::Error![]u8` alongside `fs::read_text`.
5. `book/chapters/standard-library.md` & `book/chapters/host-io.md`: documented unbuffered stdout (`print`/`println` write via `write(2)`) and stderr options (`fn main() -> E!()`, `authority::Root::stderr()`, `host::write_fd(2, ...)`).
6. `book/chapters/closures.md`: documented explicit `-> ()` return type required on unit-returning callable types (`FnMut(&K, &V) -> ()`).

### 2. Phase 6 Targets (closures, linearity, concurrency — 5 items)
- **`[&state]` / `[&ch]` interior-mutability capture (`bug`, `http_server`):** rejects `Atomic::store` AND `chan::Channel::close` with `"the closure writes a capture its list lends shared: list it with &mut"` despite `&self` receivers.
- **`task_scope` capturing `$linear` `socket::Listener` (`bug`, `http_server`):** fails `E6202` both implicitly and with `[move listener, ...]`.
- **Capturing local `[]&str` in non-escaping `FnMut` closure (`limitation` + `poor-message`, `generic_btree`):** even with `[&expected_words]`, fails `E0010: stored capture lifetime missing` pointing at `;` with no variable name or help text.
- **Helper `fn accept_loop(scope: &Scope, ..., state: &ServerState)` spawning borrowing `state` (`limitation`, `http_server`):** refused with `"a task may only borrow shared captures of the enclosing task_scope body"`.

### 3. Diagnostics & Ergonomics (Phase 6 / Phase 8 — 7 items)
- **`==` on `K: order::Ord` without `ops::Eq` (`poor-message` + `limitation`, `generic_btree`):** reports `E0004: expected u64, found &K` (and points at closing `}` in tail expr) instead of missing `ops::Eq` bound; also consider `pub interface Ord: ops::Eq`.
- **`E0018` method arity counts implicit `self` (`poor-message`, `http_server`):** `stream.write_all("ok", 5000)` says `takes 2, this call passes 3`.
- **`FnMut(&K, &V)` missing `-> ()` (`poor-message`, `generic_btree`):** bare `expected '->', found ')'` with no hint (or allow omitting `-> ()`).
- **Unbraced `Ok(_) => assert(false),` (`poor-message`, `zero_alloc_codec`):** hardcodes `write Pat => { if ... }` instead of `{ ... }`.
- **`grail check --report effects main.grl` (`poor-message`, `zero_alloc_codec`):** without `:FUNCTION` prints `no declared effects on the selected functions` even when 7 functions declare `$no_alloc`.
- **Recursive accumulator `fn collect<a, b>(&a self, out: &b mut [](&a K, &a V))` (`limitation`, `generic_btree`):** loop calling `self.children[i].collect(out)` hits `loop backedge consumes entry storage`.

### 4. Tooling, Runtime & Stdlib (Phase 8 — 4 items)
- **`grail bindgen mini_crc.h --print -l libmini_crc.a` (`bug`, `clib_cli`):** emits ~90 glibc `<stdint.h>` constants and mis-emits `UINT64_MAX`, `SIZE_MAX`, `UINTPTR_MAX` as `i64 = -1`.
- **`grail bindgen --help` (`bug`, `clib_cli`):** exits `1` instead of `0`.
- **`--trap-policy=contain` spurious `W0003` (`bug`, `http_server`):** flags `method == "GET"` via `rt_seq_cmp` while linear `stream` is live.
- **Big-endian / little-endian `$no_alloc` integer helpers (`limitation`, `zero_alloc_codec`):** no documented `bytes` / `scalar` BE/LE read/write helpers yet.
