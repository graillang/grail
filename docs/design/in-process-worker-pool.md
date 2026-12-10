# In-Process Worker Threads & Shared Interface Arena (Tier 2 #12)

## 1. Implemented in Step 12a: In-Process Body Worker Threads

`compiler/native.grl` previously parallelized pass-3 body compilation via `host::fork()` (`par_fork`) and piped serialized `GFN2` units (~78–88 MB on self-compile) back to the parent process (`par_collect` / `par_take`), spending 400–740 ms sequentially draining pipes, copying byte slices, decoding units, and recomputing XXH64 checksums.

Step 12a replaces `fork()` + pipe IPC with dedicated OS worker threads (`thread_spawn_raw` / `host::thread_start`, Linux `clone` on 32 MiB lazily-committed guard-paged stacks, `GRAIL_BODY_THREADS=0` escape hatch):

- **Exhaustive `struct C` partitioning (563 fields)**:
  - **77 read-only pass-1/2 tables** (~35+ MB of lexed `file_cache_src`/`file_cache_toks`/`file_cache_braces`, `funcs`, `interfaces`, `implementations`, `imports`, `reexports`, and all hash indexes) are pre-synced before spawning and borrowed zero-copy via `vec_borrow` / `vec_unborrow`.
  - **90 small mutable pass-3 tables** (`types`, `decls`, `fields`, `params`, `closures`, `constants`, `statics`, `specs`, `fx_*`, `err_*`, `fnext`, flat type memos) are cloned per worker (<1 ms total).
  - **143 scratch/output fields** (`out`, `locals`, `facts`, `check`, `pv_*`, `par_*`, etc.) start empty per worker.
  - **Zero-copy `load_file` & COW `c.toks`**: while worker threads are active (`par_thr_ro != 0`), both the main thread and workers read `file_cache_*` immutably; the two desugaring helpers that temporarily push tokens (`compound_user_assignment`, `shift_assign_builtin`) copy-on-write `c.toks` on demand (`par_cow_toks`).
- **Zero-copy unit handoff**: workers move each produced `fncache::Unit` directly into a per-worker `ParItem[]` in RAM (`par_record_move`) and immediately truncate `c.out` / `c.facts` so each worker's output buffer stays L2-cache-hot. The parent joins each worker (`host::thread_wait` + `host::thread_release`) and moves `ParItem.unit` out in O(1) with zero serialization, zero pipe syscalls, and zero XXH64 re-hashing.
- **Contained error & death fallback**: worker compile errors (`fail`) and injected deaths (`GRAIL_TEST_BODY_WORKER_DIE`) trigger a contained thread panic (`assert(false)`), unwound cleanly by `rt_uthread_main`. The parent reclaims the jobserver token, cleans up `host::thread_forget_failure(rec)`, and falls back to single-thread compilation in source order (byte-for-byte identical diagnostics and exit codes).
- **Single-thread reclamation for downstream `fork()` (`compiler/runtime.grl`)**: `rt_live_threads_word` (process-state word 2696) counts live OS threads across `rt_thread_start` / `rt_thread_join`. Once all worker threads have exited (`live_threads == 0` and `detached == 0`), `f_host_fork()` retires the main thread's allocator cache (`rt_cache_retire`) and clears word `3416` back to `0`, restoring both full parallel `optimize.grl` workers and the lock-free single-threaded allocator fast path.
- **Zero-duplicate phase-2 `.iface` bytes cache**: `iface_decode` phase 1 retains raw `.iface` bytes in `c.iface_loaded_bytes` so phase 2 decodes directly from RAM with `iface_vouched = 1`, eliminating 50% of `.iface` disk reads and 50% of SHA-256 trailer verifications in every multi-module compile.

## 2. Step 12b Design: Shared In-Process Multi-Module `.iface` Arena

Multi-module builds (`cli.grl`) currently spawn one OS process per module (e.g. 476 processes for a 476-module graph), causing each process to independently open, read, SHA-256 verify, and deserialize up to 475 `.iface` files (`O(M^2)` deserialization = hundreds of MB to GBs of redundant work).

Because `cli.grl` is being updated independently in Tier 1, Step 12b is designed to layer cleanly onto `cli.grl` after Tier 0/1 integration, reusing the exact `vec_borrow` / `vec_unborrow` snapshot mechanism proven in Step 12a:

### Architecture (`grail --batch-compile <manifest>` / in-process `IfaceArena`)

1. **Level-by-level topological wave execution**:
   - In `cli.grl`, group ready modules in the dependency DAG into topological waves (all modules in a wave depend only on `.iface` files already produced by earlier waves or restored from cache).
   - For a wave of size `W >= 2`, instead of spawning `W` separate `grail` processes, `cli.grl` invokes one in-process worker pool (or `native::compile_wave`) sharing a single `IfaceArena`.

2. **One-time `IfaceArena` construction**:
   - Compute the union of `.iface` files imported by the wave (or the `--use` directory).
   - Decode each `.iface` **once** (phase 1 + cached phase 2) into a base `C` (`arena: C`), then pre-sync all lookup hash tables (`func_index_sync`, `fmod_sync`, `impl_index_sync`, `impl_param_index_sync`, `decl_index_sync`, `iface_slots`, `reexport_slots`, `import_slots`, `ty_slots`).
   - Record base lengths `base_decls`, `base_funcs`, `base_types`, `base_impls`, `base_ifaces`, `base_params`, `base_fields`.

3. **Worker threads over the shared `IfaceArena`**:
   - Spawn up to `GRAIL_JOBS` worker threads (`thread_spawn_raw` / `host::thread_start`) pulling module tasks from an atomic work index (`Atomic<u64>`).
   - Each module compilation creates a fresh `C` initialized from `arena`:
     - **Option A (Immediate, zero lookup-path changes)**: `arena_snapshot(&arena)` borrows immutable `virt_path`/`virt_text`/`iface_loaded*`/`mod_*`/`srcdig_*` via `vec_borrow` and shallow-clones the pre-parsed declaration/function/interface/type tables from RAM (~1–2 ms memcpy vs 150–400 ms of `.iface` disk reads + SHA-256 + binary decoding + `intern_type` + `iface_impl_self`).
     - **Option B (Zero-copy layered overlay for >500 modules)**: split read-only `arena` lookup (`index < base_N`) from module-local append vectors (`index >= base_N`) in `find_decl`, `find_func`, `find_interface`, `find_implementation_args`, and `intern_env`, making per-module setup O(1) (~0.01 ms) regardless of project size.
   - Each worker runs passes 0–2 + optimization/assembly for its single module (writing `<mod>.o` and `<mod>.iface`), detaches borrowed fields, and drops its local `C`.
   - When the wave finishes, newly emitted `.iface` files from this wave are decoded **once** into `arena` before launching the next wave.

### Expected Impact (476-module project)
- `.iface` disk reads & SHA-256 verifications: **476 × 475 × 2 → 475** (950× reduction with Step 12a phase-2 cache + Step 12b arena).
- `.iface` binary decoding & type interning: **~226,000 parses → 475 parses** (~476× reduction).
- Process spawn / kernel page-fault overhead: **476 processes → 1 process** (waves of `GRAIL_JOBS` OS threads).
- Determinism: each module produces the exact same `.iface`, `.o`, and diagnostics in deterministic order because every module sees an immutable snapshot of its declared dependencies and writes exclusively to its own output path.
