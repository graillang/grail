# Wave 0b Report — Root Effects (`$no_block` on Borg) & Abundance Frame-Time Budget

**Date:** 2026-12-26  
**Spec:** [joint-decision.md](joint-decision.md) §2 Wave 0b  
**Gate:** Apply `$no_block` at Borg's event-loop root and measure Abundance's frame-time budget; report offending call paths worst-first. Exit: finds `>= 1` real blocking violation in Borg (e.g. SQLite / `fsync` / stalled pipe), or stops cleanly.

---

## 1. Compiler & Standard-Library Changes Shipped

1. **Inherent/written-type method selectors in `--report effects` and `--report inputs` (`compiler/native.grl` `fx_report_target`):**
   - Previously, `grail check --report effects:rt_daemon::Daemon::step` failed with `cannot resolve` because inherent methods live in private `.method_*` modules while `--report effects` prints `module::Type::method`.
   - `fx_report_target` now falls back to matching `fx_report_label` (`module::Type::method` and entry-module-relative `Type::method`) and uses the declaration's own module unit when resolving generic method specializations.
2. **Worst-first offending call-path analyzer (`--report effects:<effect>:<function> [--json]` + `$no_block` multi-offender refusal summary):**
   - Added `grail check --report effects:block:FUNCTION` (and `alloc`, `panic`, `suspend`, `host`, plus `--json`). Single-colon `<effect>:<target>` never collides with Grail module paths (`block::helper` still resolves module `block`).
   - Walks the solved effect call graph from the target root, classifies offending leaves worst-first by severity tier (`wait` > `sync` > `io` > `ffi` > `fs` > `callee`/`indirect`/`undeclared`/`unknown`), then by call-site count, distinct callers, shortest depth, and deterministic name order.
   - Reports both **per-branch blast radius** (every immediate callee of the root ranked worst-first by worst severity, distinct leaves, and total sites) and **distinct offending leaves** with shortest call chain and `file:line` call site.
   - When a `$no_block` function fails compilation with multiple offending leaves, `error[E6221]` now appends a worst-first top-5 offending summary (resolving imported `.iface` callees to clean Grail names + `via <witness>` causes) and points directly to `grail check --report effects:block:<root>`.
3. **Runtime & stdlib `$no_block` precision fixes uncovered by auditing Borg:**
   - `compiler/runtime.grl`: switched fatal/diagnostic stderr writes in `rt_block_give`, `rt_foreign_lost`, and `rt_thread_no_libc_threads` from `rt_write_std` (a blocking root) to `rt_write_all_low` (explicitly designated for failure/diagnostic paths), eliminating spurious `[io] rt_write_std` pollution on every unmarked `extern "C"` call.
   - `lib/sync.grl`: strengthened `Mutex::try_lock`, `RwLock::try_read`, and `RwLock::try_write` closure cleanup bounds from `drop($E)` to `drop($no_block, $E)` so calling `m.try_lock(|v| ...)` inside a `$no_block` function passes cleanly without manual effect annotations.

---

## 2. Borg Event-Loop Audit (`rt_daemon::Daemon::step`) — **PASS (Real Violations Found)**

Running `grail check --report effects:block:rt_daemon::Daemon::step` on the staged Borg daemon scratch copy (`.work/canary/borg/src/bin/borgd_main.grl`) surfaced **185 distinct blocking leaves across 368 call sites** below `Daemon::step` (44 immediate branches), ranked worst-first. Applying `$no_block` directly to `Daemon::step` in an 80-module separate-compilation `grail check` immediately refused it with `error[E6221]` and surfaced the top 5 `[wait]` leaves right in the diagnostic.

### Confirmed Real Production Blocking Violations on Borg's Single-Threaded `poll(2)` Loop

| Rank / Class | Offending Leaf | Sites | Confirmed Shortest Path from `rt_daemon::Daemon::step` | Impact on Event Loop |
|---|---|---|---|---|
| `[wait]` | `rt_park_until` | 3 | `step -> step_user_cells -> tool_cells::Cells::poll -> Mutex::lock -> rt_park_until` | Contended mutex lock blocks the daemon loop while a worker thread holds the lock. |
| `[wait]` | `rt_thread_join` | 3 | `step -> peer_inbound -> on_frame -> on_invoke -> user_cell -> Cells::start -> thread::spawn -> rt_thread_join` | Synchronous OS thread startup handshake/join on the event loop. |
| `[wait]` | `rt_wait_fd_until` | 2 (5 `.iface` callers) | `step -> step_warm_acp -> prov_router::Child::write_line -> host::write_fd -> rt_wait_fd_until` (also `AcpProcess::send_cancel`, `AcpProcess::pump_nowait`, `AcpProcess::start_new_session`, `AcpProcess::answer_permission`) | **Stalled pipe:** blocking write to an ACP child stdin pipe freezes all clients/turns if the child stops reading (even inside a method named `pump_nowait`!). |
| `[wait]` | `host::wait` | 2 | `step -> peer_inbound -> on_frame -> on_invoke -> rpc_call -> start_dictation_install -> process::Child::wait -> host::wait` | Synchronous `waitpid` on a child process directly inside an RPC handler on the event loop. |
| `[wait]` | `rt_sleep_for` | 1 | `step -> step_gemini_usage -> prov_router::Child::close -> host::sleep_ms -> rt_sleep_for` | Synchronous sleep directly on the daemon event loop whenever a Gemini usage child closes. |
| `[sync]` | `host::sync_dir` & `host::sync_fd` | 2 | `step -> peer_inbound -> on_frame -> on_invoke -> rpc_call -> rpc_extension_set_enabled -> borg_config::save_config -> fs::write_atomic -> sync_data / sync_dir_of` | **Synchronous `fsync` + directory `fsync`** stalling the event loop on disk flush. |
| `[io]` | `host::spawn` & `host::ready` | 4 | `step -> step_login -> push_login_events -> finish_gemini_login -> drop_gemini_home -> process::run -> process::run_with` | Full synchronous subprocess run (`process::run`) on the event loop. |
| `[ffi]` | `getaddrinfo` | 2 | `step -> relay_step -> relay_connect -> net_tunnel::TcpStream::open -> net_tunnel::resolve -> getaddrinfo` | Synchronous blocking DNS lookup inside the poll loop (5–30 s stall on slow/blackholed DNS). |
| `[ffi]` | `borg_store_*` & `sqlite3_step` / `sqlite3_prepare_v2` | 25+ | `step_peers -> PeerStore::put_peer -> sqlite3_step`; `step_cache_warming -> PromptProjector::save_snapshot -> borg_store_save_snapshot`; `commit_command`, `append_event`, `upsert_session`, `put_blob`, `snapshot_file`, `search`, `save_undo_checkpoint`, `restore_file_checked` | **Synchronous SQLite writes & queries** directly on the event loop. |
| `[ffi]` | `borg_dict_transcribe_managed`, `borg_ipc_connect`, `recv`, `send` | 4 | `step_dictation -> Dictation::transcribe -> borg_dict_transcribe_managed`; `advance_turn -> cua_connect -> tool_cua::attach -> borg_ipc_connect / read_line (recv) / write_all (send)` | Synchronous dictation transcription and blocking CUA control-socket IPC on the event loop. |

**Stdlib observation for follow-up:** `chan::Channel::try_recv` (`lib/chan.grl:589`) delegates to `recv_with(.Never)`, which statically references `park_receiver` -> `Condition::wait` even though `.Never` never parks; splitting non-blocking `try_recv` from the parking path would keep `try_recv` free of `Condition::wait` false positives.

**Verdict for Borg:** Wave 0b's hypothesis holds strongly — putting `$no_block` at a single root (`Daemon::step` / post-poll dispatch) immediately surfaces real `sleep_ms`, `waitpid`, `fsync`, stalled-pipe `write_fd`, `getaddrinfo`, synchronous SQLite, and blocking IPC stalls across 80 modules.

---

## 3. Abundance Frame-Time Budget Measurement (`ab-engine-grail`)

Ran the staged scratch build `.work/canary/abundance/out/ab-engine-grail` (dev build) headlessly on the GPU for 60 frames with `AB_GPU_PROFILE=1 AB_PERF_LOG=/tmp/wave0b_ab_perf.csv SDL_AUDIODRIVER=dummy` (`--headless --smoke --quality low --no-menu --skip-intro --skip-drop --no-overlay --fly --drift -0.6 0.0 --drift-start 10 --frames 60`; 640×360 smoke profile):

### Steady-State Frame Budget Summary (`world_frame >= 10`, 50 frames)

| Metric / Phase | Mean (ms) | p50 (ms) | p95 (ms) | Max (ms) | Notes |
|---|---:|---:|---:|---:|---|
| `wall_ms` (total frame) | 75.68 | 78.35 | 103.69 | 155.87 | 42/49 steady frames hitched (`>= 16.7 ms` 60 fps budget) |
| `cpu_wait_ms` (GPU fence wait) | 38.35 | 44.23 | 65.77 | 66.28 | Driven by GPU terrain bake (`23–56 ms`) + `g_geo` (`24.1 ms`) + GI (`16–19 ms`) |
| `cpu_input_sim_ms` (CPU sim) | 28.00 | 25.62 | 37.34 | 98.32 | Exceeds full 16.67 ms budget on CPU alone |
| `cpu_terrain_pool_ms` | 5.16 | 4.14 | 11.25 | 12.97 | Per-frame terrain pool update |
| `cpu_record_ms` | 3.87 | 2.33 | 5.11 | 49.82 | Spikes up to `49.8 ms` |

### Worst CPU Hitch Buckets (`engine_perf::HitchReport`, steady state, worst first)

| Bucket | Hitch Frames | Mean (ms) | p95 (ms) | Max (ms) | Class |
|---|---:|---:|---:|---:|---|
| `gpu wait (previous frame)` | 41 | 44.42 | 65.80 | 66.30 | GPU pipeline stall |
| `record water` | 3 | 21.47 | 45.10 | 45.10 | CPU command-recording spike |
| `factory & world systems` | 42 | 16.07 | 23.20 | 27.40 | **Chronic every-frame CPU budget overrun** |
| `sites` | 10 | 8.57 | 67.70 | 67.70 | **CPU spike (4× 60 fps budget in one frame)** |
| `terrain pool update` | 42 | 5.17 | 11.10 | 12.70 | Chronic CPU streaming work |
| `pod mesh, sun, audio` | 42 | 4.46 | 7.30 | 7.90 | Chronic CPU update |
| `ui` | 42 | 2.63 | 5.90 | 10.20 | Periodic UI spike |

*(Boot also recorded one-shot initialization hitches: `boot stage 11 GROWING LANDSCAPE` `98.4 s`, `post-boot setup` `25.4 s`, `boot stage 23 PREPARING CHARACTER` `11.3 s`.)*

**Verdict for Abundance:** Confirms Opus's Round 2 finding — Abundance's frame-budget violations are dominated by unbounded per-frame **CPU simulation spikes** (`sites` up to `67.7 ms`, `record water` `45.1 ms`, chronic `factory & world systems` `16.1 ms/frame` in dev builds) and GPU fence waits (`44.4 ms`), rather than hidden blocking OS waits. Static `$no_block` cannot catch CPU budget overruns; they are directly addressed by per-frame work budgets, async offloading, and faster dev/release codegen (Wave 0 alias tag + Waves 3–4).
