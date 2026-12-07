## Unreleased

- **Editor grammar covers Grail 0.4.0 (`editors/vscode/syntaxes/grail.tmLanguage.json`, `tools/grammar-test.mjs`)**: highlights byte strings `b"…"`, raw strings `r"…"`/`r#"…"#`/`br"…"`/`br#"…"#`, interpolated `f"…{x}…"` strings (with `{{`/`}}` escapes), loop labels (`'outer:`, `break 'outer`), `'static` lifetimes, `.Variant` enum shorthand, the operators `..=`, `??`, `.*` and compound `&=`/`|=`/`^=`, `defer`/`errdefer`, `distinct`, `pub(crate)`, `requires`/`ensures`/`where`, `use … as …`, `str`/`usize`, and attribute names (`@c`, `@move`, `@packed`, `@align`, …); drops the removed `record`/`unit` keywords and the retired `|?` operator. Eleven new grammar fixtures check them on both engines; stale `|?` prose in `editors/README.md` and `book/book.json` is gone.

## [0.3.0] (2026-12-04)

- **Dev/release compile-time & runtime performance (`compiler/runtime.grl`, `compiler/llvm.grl`, `compiler/native.grl`, `compiler/cli.grl`)**:
  - **Vectorized `memcpy`/`memset`/`memmove` & `@llvm.memmove` lowering**: propagated `--cpu=x86-64-vN` to `attributes #1` (`no-builtins`) and `-march=` in `release_optimise`, added `noalias` to weak `memcpy` (upgrading it from 128-bit SSE2 + runtime alias fallback to 4x unrolled 256-bit AVX2 128 B/iter), lowered `rt_copy_bytes` directly to `@llvm.memmove.p0.p0.i64` in LLVM IR, and removed `cold` from `rt_alloc_shared_slow`/`rt_alloc_shared_from`/`rt_free_shared_slow`.
  - **Zero-waste slab growth & unzeroed allocation fast paths**: added O(1) binary-tree bin lookup (`rt_alloc_bin`/`rt_block_bin`), TTAS spin in `rt_allocator_lock`, exact slab payload sizing (`rt_usable_bytes`), `rt_alloc_shared_from` / `rt_alloc_unzeroed` / `rt_grow_raw` to eliminate pre-zeroing bytes immediately overwritten by `rt_push*`, `rt_reserveb`, `rt_copy`, `rt_lit`, and `rt_vec_copy`, single-block inline `rt_lit` + usable inline capacity in `rt_copy`, `rt_append` fast-path skipping `rt_reserveb` on hit, and `fresh & (v == 0)` zero-skip in `rt_fillb` (measuring **1.92x faster** dev runtime and **4.07x faster** `--release --cpu=x86-64-v4` runtime on 8-thread buffer append/copy/grow workloads, and **-3.85%** compiler instructions on `syn4000`).
  - **Faster ThinLTO & incremental builds**: replaced `llvm-ar` subprocess + double-read + staging `fsync` with a deterministic in-process GNU `ar` writer, switched SHA-256-verified LLVM part cache writes to `cache_checked_write`, changed `is_archive` to read only 8 header bytes instead of slurping 200+ MB objects, replaced FIFO part waiting in `llvm_compile_command` with pipe-backed out-of-order reaping, scaled default `thin_jobs()` from 8 to `min(cpus, 32)`, and raised the default build cache cap (`GRAIL_CACHE_MAX`) from 2 GiB to 8 GiB.
- **Preserve owned `if`/`match`/block values passed to view parameters (`compiler/native.grl`)**: restrict `adopt_value` view/slice coercion (`coerce_view`) to existing reference values (`&T[]`, `&[T; N]`, `&string`, `&u8[]`), so owned `string`/`bytes` arms in `if`/`match`/block expressions passed to `&[u8]` parameters stay owned until call-site coercion instead of failing with `an `if` expression cannot produce a value that borrows`, while preserving `Some(&vec)` / `Enum::Variant(&vec)` view coercion.
- **Fixed-size arrays `[T; N]` and common types in `T?`, `enum`, and `E!T` (`compiler/native.grl`, `compiler/ownership.grl`)**:
  - Removed the stage-gate guards blocking `[T; N]` as `T?` / `enum` / `E!T` / `!T` payloads, generic type arguments, and `v.pop()` on vectors of arrays. Plain and owning fixed-size arrays (including narrow scalars like `[f32; 6]?`, `[u8; 32]?`, >32-byte moving arrays, nested arrays `[[f32; 3]; 2]?`, struct-element arrays, and owned arrays like `[string; 2]?`) now store inline in non-recursive `T?` / `enum` frames or box cleanly in recursive/`Drop` enums, with full `.P` (in-place) and `.D` (drop-and-free) drop helpers so owned arrays also work inside `Mutex<[T; N]>` and `dyn` values without leaking.
  - Added inline enum/option payload support for slices/views (`&[T]`, `&mut [T]`, `str`), raw pointers (`*T`, `*mut T`), C handles, and `CStr`, plus `value_bytes`/`member_align` support for SIMD values (`f32x4`, etc.) and clean copy-on-narrowing / drop-helper freeing for framed plain boxed payloads.
  - Fixed several related `T?` / `enum` / vector bugs uncovered during the audit: `&T[]` / `&[T; N]` to `&[T]` view coercion in `adopt_value` (fixing miscompiled `Enum::Variant(&vec)` and `Some(&vec)` payloads), expected-type propagation for `Some((lit, lit))` tuple literals, `opt == Some(None)` nested-option comparisons, and multi-element array/option vector literals (`push`/`insert`), `o![i]` temporary plain-array indexing borrow tracking, multi-error `E!T` `?` propagation ownership restoration, and `external_root` borrow-place liveness across `match` / `if` branch restore and merge (`compiler/ownership.grl`).
- **Cached module builds 10x faster (`compiler/cli.grl`)**: a build whose modules all come from the store (a new worktree or output path) spent ~40 ms per module, ~17 s for Abundance's 417, on two things. Each restore made about nine `fsync`ed writes (the object, links, interface and facts copies, an `fp/` note for each, and the record's `.used` mark), and `fsync` costs milliseconds each on a busy filesystem. And each module started by computing the `use` closure of every other module to learn whether one reads it, quadratic in the program's size. Now the closures are computed once per build. The store's own contents (blobs, records, generation) stay fsynced, but files the store checks by stamp and digest before it trusts them again (outputs put back into the build directory, `fp/` notes, `.used` marks) are still written whole through an exclusive temp file and `rename(2)`, without `fsync`. A restore whose destination already holds the artifact writes nothing, and a `.used` mark already at the current generation is not rewritten. A fully cached Abundance build to a new output path goes from 18.9-23.6 s to 1.7-3.3 s.
- **Every module named as it builds, like Cargo (`compiler/cli.grl`)**: a build now prints a `Cached [i/n] name` line for every module restored from the cache, not only with `GRAIL_VERBOSE=1`, next to the `Compiling` and `Compiled`/`Finished` lines it already printed for compiled ones; the live progress bar moves with every module instead of every 16th. `tools/test-cli.mjs` checks that a rebuild names the cached module.
- **Unified result syntax (`E!T` alongside `!T`):** added `E!T` (and unparenthesized `E1 | E2!T`, since `!` binds looser than `|`) as the explicit closed result syntax symmetric with inferred `!T`; migrated Grail stdlib, compiler (`compiler/pkg.grl`), Borg port, book examples, tests, docs, `grail fmt`, and Abundance from `T |? E` to `E!T`, reseeded all 3 bootstrap targets (`x86_64`, `aarch64`, `riscv64`), and removed legacy `|?` syntax, `lib/result.grl`, and the `core::some`/`core::none` bootstrap bridge completely.
- **Built-in compiler-synthesized `T?`:** `T?`, `Some(v)`, and `None` are now synthesized directly by the compiler (`.option::Option`) like `.union`/`.result`/`.infer`, so `T?` works with no stdlib dependency; `T?` combinators (`is_some`, `is_none`, `unwrap`, `unwrap_or`, `map`, `ok_or`) now live directly in `impl<T> T?` in `lib/core.grl`.
- **Cross-module `.iface` error-set propagation and tooling for `error` / `!T`:** added `IFACE_TAG_ERRS` to module interfaces so transitive error sets and exhaustive `match` work across separately compiled modules while intermediate `?` propagators keep byte-identical assembly; updated `grail fmt`, `docgen`, the language server (`tools/lsp/analysis.grl`), and `book/chapters/enums-and-errors.md`.
- **Inferred open error unions (`error`, `!T`, `anyerror`):** added contextual top-level `error` declarations (struct- or enum-shaped, `Owned`), uniform framed `!T` return ABI (zero heap allocation on success, zero retagging on `?`), concrete-type and `anyerror` matching with residual subtraction, bidirectional `?` composition with `S |? F`, and a post-body fixpoint solver for exhaustiveness and private-error leak checks (`docs/design/inferred-errors.md`).
- **Single optional and result forms (`T?` and `S |? F`):** retired public `result::Result<T, E>` (and `Option::to_result`) and hid `result::Option<T>` behind `T?` outside `result`/`core` (matching `hashmap::Map` behind `[K: V]`). Postfix `?` now accepts `T?` and explicit result unions only.
- **Borrowing after extraction:** `&value!` and `&value?` now borrow the extracted temporary, just like the parenthesized form. The temporary stays scoped to its block. Unknown borrowed return origins still retain whole input loans; the ownership guide shows how a field-only parameter preserves disjoint access.
- **Cleanup after a contained task failure:** added a runnable, regression-tested case showing how the joining scope retains and closes a file that a failed task used. The concurrency guide distinguishes typed returns, task containment and process aborts; no unwinding is introduced.
- **Postfix `?` requires an explicit failure contract.** It accepts the standard `Option` and `Result` types and result unions (`S |? F`), not ordinary unions or custom enums. Use `match` for those, or write the failure partition in the producer and caller types. Filesystem results and `Option.ok_or` now use `|?`; postfix `!` is unchanged.
- **`!` on an integer is a type error (`compiler/native.grl`)**: `!` needs a `bool`, as the book and the constant evaluator already said, but ordinary code accepted it on a `u64` (an exception left from the `num` era) and read it as a zero test, so a bitwise complement written `!u64(x)` silently became `0` or `1` (it broke an Abundance noise hash this way). The error now names the two meanings: `~` for a bitwise complement, `== 0` for a zero test. The compiler's own five uses are rewritten; Abundance had none left. `tests/native-cases.json`: `not-on-u64-rejected`.
- **Build cache: atomic same-directory temp + `fsync` + rename writes, part/archive/blob validation, and quarantine-on-read recovery (`compiler/cli.grl`, `compiler/fncache.grl`, `compiler/runtime.grl`, `compiler/os-linux.grl`, `compiler/darwin.grl`, `compiler/os-windows.grl`)**: LLVM part writes (`llvm-parts/*.o`) previously wrote without exclusive temp files or `fsync` and checked only `host::exists` on read, so a crash or host restart mid-write left zero-byte or truncated `.o` files that were packed into module archive blobs and failed downstream links (`not an ELF file`). Every cache write — LLVM parts and their `.sha` digest sidecars, `blob/`, `map/`, `fp/`, `tool-id/`, `inputs/`, `generation`, `.used`, `fn/` units/packs/use-lists, and restored outputs — now writes to an exclusive same-directory `.tmp.*` file (`O_CREAT|O_EXCL` via `host::open(..., 3)`, `CREATE_NEW` + `FILE_FLAG_WRITE_THROUGH` on Windows), calls `fsync` (`host::open(..., 4)` → `SYS_fsync` on Linux x86_64/aarch64/riscv64, `fsync` on Darwin), and publishes via `rename(2)`. Compiled parts and ThinLTO archives are validated (non-empty, ELF/LLVM-bitcode/Mach-O/COFF magic, `ar` archive member validation, and `.sha`/blob content digest) before caching or packing into blobs; on read, any empty, truncated, invalid, or poisoned entry (including an archive blob containing a zero-byte member) is quarantined into `<cache_base>/quarantine/` and rebuilt automatically. Regression coverage in `tools/cache-test.mjs` `(r) llvm parts` and `tools/test-cli.mjs` (`cache-llvm-part-recovery`).
- **Build cache: concurrent builds could file one build's record as another's object (`compiler/cli.grl`)**: a staging directory was claimed with `mkdir`, which succeeds when the name exists, and the names come from the shared monotonic clock, so two builds on one store in the same millisecond staged into the same directory and one build's pending file could be renamed over the other's: an `fp/` record's text filed under an object's digest, which the linker then read as a linker script ("unknown directive"). Staging directories are now claimed with `create_dir`, which fails on an existing name. `tools/cache-test.mjs` (q) holds every staging name a build can pick and requires it to leave them alone.
- **Scope-exit dead label/drop blow-up and O(labels × instructions) scan in `optimize::loop_consts` (`compiler/native.grl`, `compiler/optimize.grl`)**: closing a lexical scope (`block`, `if` conditions/arms, `if let`, `while`/`while let`, `for`, `match` guards/arms, `write`) left its ownership records in `c.resources`, and already-terminated blocks still ran post-`ret` cleanup, causing O(K²·M) dead `.L` labels and drop-flag checks across `K` early-return branches constructing `M` struct literals. Compounded with `optimize::loop_consts` scanning every instruction for every label (`O(L × N)`), compiling 45 branches × 30 struct literals took 57 s and `character_hold_profiles_current.grl` took 84.5 s. Lexical scope closes now pop their records from `c.resources` in O(1) per entry (restoring `res_last` via `res_prev`), skip unreachable cleanup on terminated paths, and fix `pattern_loop` to snapshot its `nomatch` exit state before binding the iteration payload; `optimize::loop_consts` now precomputes per-target `min_jmp`/`max_jmp` in a single O(`last`) pass. Self-host `stage2.s` shrank from 99.9 MB to 59.7 MB (-40.3%, -734k `.L` labels) with `stage2 == stage3` fixpoint verified; `repro.grl` drops from 57.17 s to ~0.3 s and `character_hold_profiles_current.grl` from 84.50 s to ~1.0 s. Regression cases `scope-exit-closed-branches-drop-order`, `scope-exit-many-struct-branches-and-loop-consts`, and a timed 45-branch × 30-struct compile-time check in `tools/test-cli.mjs`.
- **Detached threads left their OS-thread handle behind (`compiler/runtime.grl`)**: a `thread::spawn`ed thread that was detached while still running freed its record when it ended, but not its OS-thread handle (24 bytes) or the region the handle names (the 8 MiB stack mapping, or the page holding the thread record when glibc creates the thread): the thread cannot release memory it is still running in, and only a join released them. Once every detached thread had ended before `main` returned, the end-of-main leak check counted one live block per detached thread and aborted the process (Abundance's engine, which detaches its 8 terrain-input workers at shutdown, dumped core after long runs). An ending detached thread now pushes its handle onto a reap list (process-state word 2688, linked through a new fourth handle word); the next `thread::spawn` releases the handles whose threads the kernel reports gone, and the end-of-main leak check releases them all (waiting for each thread to finish ending) before it counts. Regression case `thread-detached-all-finished-before-exit-leak-check-passes`.

## [0.2.0] (2026-11-30)

- **Native optimiser: a stack-passed slice kept in registers lost its descriptor (`compiler/optimize.grl`)**: a slice promoted to two registers loaded where its slot is stored had the store taken by `late_slots` (no line read the slot any more) and the load feeding it by `dead_defs`, so for a slice passed on the stack (the 7th argument word or later) the descriptor's fields were loaded through the previous parameter's value: a segfault in native builds of Abundance's mesh packer. The store is now kept; regression case `slice-registers-loaded-at-a-stack-parameter-store`.
- **CI**: the macOS AArch64 self-compile lists `compiler/verify.grl`; `test-cli` checks `grail test --shard` without assuming which shard holds the failing test (filesystem order), and expects the CLI's bright status colours.
- **Uniform 8 MiB stacks & stack-recycle RSS trim (`compiler/os-linux.grl`, `compiler/darwin.grl`, `compiler/os-windows.grl`, `compiler/runtime.grl`, `compiler/native.grl`, `lib/thread.grl`)**:
  - Upgraded default task stacks (`rt_os_stack_size`, Windows `CreateFiberEx` reserve), static runtime thread stacks (`rt_thread_start`), dedicated `thread::spawn` default stacks (`rt_uthread_main`), and the compile-time `frame_limit` threshold uniformly from 1 MiB to 8 MiB (`8388608` bytes).
  - Added `madvise` stack trimming on free-list recycle in `rt_os_stack_give` (`MADV_DONTNEED` on Linux with x86-64 syscall `28` / generic aarch64+riscv64 syscall `233`; `MADV_FREE` on macOS via `libSystem`), leaving the guard page untouched and keeping the top 64 KiB hot so shallow tasks incur no extra page faults while deep tasks return physical pages to the OS.
- **Grail Compiler CLI (`compiler/cli.grl`)**: Upgraded live build progress UI with richer ANSI colours (bold bright green `Compiling`/`Finished`, bright cyan `Building`/`Checking`, bright magenta `Linking`, teal `Compiled`/`Checked`, green progress fill with amber arrowhead), live ticking per-module elapsed timers (`mod (1.4s)`) updated every 100 ms, and per-module compile durations printed on completion.
- **Justfile (`justfile`)**: Added `ab-engine-build` (compile without launching) and `ab-engine-silent` (`AB_MUTE=1 SDL_AUDIODRIVER=dummy`) recipes.
- **First-class function contracts (`requires` / `ensures`) and property declarations (`invariant` / `witness` / `action` / `@action` / `@pure`):**
  - Added function-signature `requires <bool_expr>` preconditions (alongside `p: T where P` and `ensures <bool_expr>` with `result`), checked at call sites / function entry under `--contracts=check` (default) and omitted under `--contracts=assume` / `--contracts=off`.
  - Fed `requires` / `where` contracts directly into both Grail's front-end prover (`--range-facts`, eliminating array/slice bounds checks) and a new `FACT_ASSUME` LLVM fact that emits `call void @llvm.assume(i1 ...)` in `--release` / `--backend=llvm` builds so LLVM `-O2` eliminates overflow, division-by-zero, and bounds checks with zero compile-time SMT overhead.
  - Propagated callee `ensures` postconditions into callers' live range facts (`pv_ir_call_ensures`), discharging downstream bounds checks and contracts across function boundaries.
  - Added first-class `invariant <name>(...) -> bool`, `witness <name>(...) -> bool`, `action <name>(...)`, `@action fn`, and `@pure fn` declarations in `compiler/native.grl`, preserved idempotently by `compiler/fmt.grl`.
- **Native executable state-machine simulator (`grail sim <file.grl> [--steps N] [--traces M] [--seed S]`):**
  - Compiles Grail state-machine models (`init()`, `action` / `@action`, `invariant`, `witness`) directly to native machine code (zero separate DSL, zero spec-to-code gap) and runs deterministic randomized + guided traces.
  - Checks every `invariant` after every transition; on violation, automatically shrinks both trace length and action arguments to report the exact minimal counterexample trace.
  - Checks every `witness` across the run, reporting `PASS (reached in K steps)` or failing on unreachable witnesses (`FAIL` — potential vacuous spec), alongside `traces/sec` throughput and step/check summaries.
- **Opt-in Lean 4 / Veil verification exporter (`grail verify --lean [--veil] <file.grl> [-o out.lean]`):**
  - Strictly opt-in (`0 ms` impact on `grail build`). Emits self-contained Lean 4 modules with `structure` / `inductive` definitions, pure transition functions (`Option State` / `State`), contract theorems (`by omega`), `Prop` invariants with `init` (`by decide`) and per-action preservation theorems (`by unfold ...; split at h_step <;> simp_all <;> omega`), `witness` predicates, and optional `--veil` relational `Step` / `Reachable` inductive safety proofs.
- Cargo-style ANSI build progress and live TTY progress bar on `stderr` in `compiler/cli.grl` (plus `pkg.grl` diagnostic polish):
  - Added automatic TTY detection on `stderr` (`isatty(2)` via `host::stat`, honoring `NO_COLOR`, `TERM=dumb`, and `GRAIL_COLOR=always|never`) with bold green (`Compiling`, `Finished`, `Fresh`, `Checked`), bold cyan (`Checking`, `Building`, `Linking`, `Codegen`, `Cached`), bold red (`Failed`), and dim secondary timings/counts.
  - Added a live single-line in-place TTY progress bar (`\r\x1b[2K`, 26-char `[=====>   ] done/total: active_mods` clamped to 79 cols so it never wraps) while printing only clean permanent `Compiling <mod>`, `Linking <output>`, and final `Finished <output> in <time> (<hit> cached, <miss> compiled)` lines above it (and clean non-ANSI `Compiling [done/total] <mod>` lines without `\r` escapes on non-TTY pipes/CI).
  - Suppressed the redundant `grail: cache:` stdout line on interactive TTYs by default (still emitted on non-TTY pipes/CI, under `--verbose`, or with `GRAIL_CACHE_LOG=1`).
  - Fixed `compiler/pkg.grl` `load_manifest_at` to report `no grail.toml in .` instead of an empty directory when `dir` is `""`.
- LLVM runtime performance & debug line tables:
  - Emitted LLVM `noalias` on exclusive `&mut` pointer parameters (`ptr noalias`) for safe Grail functions (encoded in
    `FACT_SIGNATURE` / `.iface` signatures, never on raw `CPtr` or FFI wrappers).
  - Lifted `rt_push`, `rt_push4`, `rt_pushb`, and `rt_pushb_checked` fast paths inline in `compiler/llvm.grl` with
    distinct header (`!tbaa !1`) and element (`!tbaa !3`) TBAA metadata and cold `rt_push*_slow` growth fallbacks.
  - Hoisted `--range-facts` shared-parameter lookup once per module, kept `generic_element` and `FACT_LOOP_STABLE`
    optimizations active alongside `--range-facts`, and enabled `--range-facts` by default in `--release` builds.
  - Emitted DWARF `LineTablesOnly` metadata (`!DICompileUnit`, `!DISubprogram`, `!DILocation`) from `.gsite LINE COL PATH`
    directives in `compiler/llvm.grl` so `--backend=llvm` / `--release` binaries carry exact `file:line:col` line tables
    for `gdb`, `perf`, and `llvm-dwarfdump`.
- Systems-programming language ergonomics & formatter support:
  - Added uppercase radix prefixes (`0X`, `0B`, `0O`) alongside existing `0x`/`0b`/`0o` and `_` digit separators.
  - Added `u8`-typed byte character literals (`b'a'`, `b'\n'`, `b'\\'`, `b'\xHH'`) in runtime expressions, comptime
    constants, `match` patterns (including ranges), and `grail fmt`.
  - Added unary bitwise NOT (`~x`) for signed and unsigned integer types (runtime, comptime, and `grail fmt`).
  - Added generic `size_of<T>()` / `align_of<T>()` alongside `size_of(T)` / `align_of(T)` (extended to Grail structs,
    fixed arrays, and raw pointers) plus compile-time `offset_of(T, field)` (with nested field paths) and balanced
    `@assert(...)` skipping for array types like `[f32; 4]`.

- Parallel and per-module incremental LLVM builds: quoted `@"memset"`/`@"memcpy"`/`@"memmove"`, taught `define_name_of`
  and `split_part` to handle both quoted/unquoted defines and vtable/global-initializer symbol closure, added auto-growing
  `Set` rehashing in `compiler/llvm.grl`, enabled multi-file per-module `grail build --release --cache` with implicit
  `clone`/`math`/`@derive`/qualified module dependencies in `compiler/cli.grl`, upgraded `tools/native.mjs`
  `compileProgram()` to parallel `grail llvm-compile` with shared cache support, and switched
  `abundance/tools/build-ab-engine.mjs` to the cached release compiler + per-module incremental LLVM cache.
- LLVM runtime codegen speedups: lifted >6-argument address-taken closures and cross-module native >6-argument callers
  to LLVM `-O2` (emitting `FACT_SIGNATURE` for closures and exporting >6-arg native signatures across `.iface`), and
  lifted `rt_load_sized`/`rt_store_sized`, `rt_atb`/`rt_atbu`/`rt_slotb`/`rt_slotw`, `rt_f32_bits`/`rt_f32_from_bits`,
  and IEEE-754 bit-exact `rt_f64_floor`/`rt_f64_ceil`/`rt_f64_trunc`/`rt_f64_round`/`rt_f64_min`/`rt_f64_max`.
- LLVM runtime panic locations and caller backtraces: added `"frame-pointer"="non-leaf"` to LLVM functions, emitted
  `grail_funcs` tables and registered `rt_sites` on `--backend=llvm` builds, added missing `site_hint` calls on
  `rt_pop`/`rt_aslot`/`rt_abort`/lifted byte accessors, continued `%rbp` caller-frame walking in `rt_fail_where` after
  printing ` --> file:line:col`, and made direct `rt_abort()` print `error: runtime abort` with its backtrace.
- **Breaking:** `&T?` is an optional reference, `(&T)?` (and `&mut T?` is `(&mut T)?`), the type a lookup returns.
  A reference to an optional is written `&(T?)`; `(&T)?` still works. `x == None` on an optional reference
  no longer needs the reference to have a source, and a temporary one ends at the test, so
  `find(s, a) == None || find(s, b) == None` borrows `s` twice in one condition. Migrate old `&T?` with `.work/tmp/migrate_refopt.py`.
- A program file links the standard-library modules it names without `use`: a path (`hash::fnv1a64`,
  `math::powf`), `math` for a float method (`x.tan()`, `a.hypot(b)`, `x.tanh()`), and what `@derive(...)` needs
  (`clone`, `ops`, `hash`, `order`, `debug`).
- Constants within a module fold in dependency order: `const A: u64 = B * 2;` may come before `const B`; a cycle
  is still refused.
- Record statics can be written out: `static ORIGIN: P = P { x: 1, y: 2 };` and vectors of records, computed
  while compiling like `@f()`. A `const` of record type is refused with the `static` to write.
- A shared slice parameter passed on by name is not moved (`total(rooms) + biggest(rooms)` for `rooms: &[Room]`),
  and several shared element reads through a `&mut T[]` may be live at once (`a := v[i]; b := v[j];`); a
  write beside one is still refused.
- Constants fold negative values: `const A: i32 = i32(-5);`, `const B: i64 = -3 * 4;`, `A < 0`, in checked
  signed arithmetic; a value outside the constant's type is a build error.
- Fixed arrays as aliases and vector elements: `type V3 = [f32; 3];`, `[u32; 3][]` (empty or with elements),
  `V3[[1.0, 0.0, 0.0]]`, and `[u32; 3][]` fields.
- Named captures in format strings: `format("x is {x}")`, `println("{p.name} at {p.x}")` read the binding or field
  path in scope (Rust's inline form). A lone `println` literal whose braces name nothing in scope still prints
  as written.
- A string literal passes where `&string` is expected: `greet("hi")` for `fn greet(s: &string)`.
- `grail build main.grl` and `grail run main.grl` find a module beside the named file (`use shapes;` reads
  `shapes.grl` in its directory) without `--module-root` or a `grail.toml`.
- A map literal or type (`["a": 1]`, `[string: u64]`, `[:]`) needs no `use hashmap;` in a program file.
- **Breaking:** `..` is the one range spelling. Slices are `s[a..e]`, `s[a..]`, `s[..e]` and `s[..]` (as in
  `for i in a..b`); the colon form `s[a:e]` is refused with the replacement, and `grail fmt` rewrites it.
  `[K: V]` map types and `x: T` annotations are unchanged. Fixed arrays now accept `a[lo..hi]` too.
- "has no method" now names the standard-library module that defines the method when the build does not
  include it: ``help: `digest` is defined in the `xxhash` module ... add `use xxhash;` ``.
- Arithmetic reads through a reference to a number, as comparisons already did and as in Rust: `|x| x * 2`,
  `i + x` over `enumerate()`, `n + 1` with `n: &u64`. Assignment through a reference is still `*n += 1`.
- `match` arms may qualify a variant by its enum (`Shape::Circle(r) =>`), and a block arm needs no comma before
  the next arm. A qualifier naming another enum is refused.
- Added record update: `base with { width: 1920 }` is a copy of `base` with the fields written replaced;
  fields that own storage are written out rather than shared.
- Added `use module as alias;`: the alias names the module in that file (`use geometry_shapes as gs;` then
  `gs::Box`, `gs::area(&b)`); the module's own name keeps working.
- An integer conversion folds in a constant: `const WIDE: u64 = u64(SMALL) * 2;`, and a value that does not
  fit (`u8(300)`) is a build error.
- A shift's amount may be any unsigned integer type, as in C and Rust: `x << n` with `x: u32` and `n: u64`.
  The result keeps the left operand's type, and an amount of the type's width or more still stops the program.
- A value of an optional's payload type now converts to the optional where one is expected, as `Some(value)`:
  `return P { .. };` from a `-> P?` function, `x: u64? = 5`, and `show(&a)` for a `(&P)?` parameter.
  (`x == None` and `x != None` already worked on any optional.)
- A `&mut T` argument now passes where a function takes `&T`, as a shared reborrow (`count(book)` inside
  `fn grow(book: &mut Book)`); the same reference as both `&T` and `&mut T` in one call is still refused.
- Added `clamp(low, high)` and `signum()` on `f64` and `f32` (Rust's semantics: a NaN stays NaN, bounds out of
  order are refused), next to the `min`, `max`, `clamp` and `abs` every integer type already has.
- A built-in vector's methods from `lib/vecs.grl` (`sort`, `sort_by`, `contains`, `position`, `sum`, `min`, `max`,
  `binary_search`, `dedup`, ...) and text's from `lib/strings.grl` (`split`, `trim`, `lines`, `join`, `parse_u64`,
  ...) now work without a `use` line in a program file: a source with no `module` declaration that calls one links
  the module, as `.iter()` links `iter`; a declared module (the library, a package's modules) names what it uses. Added `join(separator)` on `string[]` and byte vectors, and
  `hash::fnv1a64`.
- Added `exp_m1`, `ln_1p` and `tanh` on `f64` and `f32` (`math::expm1`, `math::log1p`, `math::tanh`), from fdlibm:
  `expm1` and `log1p` are within 0.75 ulp and `tanh` within 2 ulp; they are not bit-identical to every host libm
  (glibc 2.44's `tanh` is correctly rounded). `lib/math`'s exact float kernels `expf`, `exp2f`, `logf`, `log2f`,
  `sinf`, `cosf`, `asinf` and a `powf` function are now public, so `math::logf(x)` compiles.
- Fixed a module constant that reads another module's constant: it failed with "not a compile-time
  constant" whenever the defining module's file came later on the command line. The first pass now
  folds each file after the modules it `use`s or names with `module::`.

## 0.1.0 (2026-11-22)

- Fixed the release archives: they now ship the platform modules (`os-linux.grl`, `os-windows.grl`,
  `darwin.grl`) the compiler loads beside `runtime.grl`, and both install scripts copy them. The
  release build now unpacks each host archive with an empty `HOME` and builds and runs a program.
- Fixed Linux foreign-library linking on Debian/Ubuntu: direct `ld.lld` invocations now name the
  target's multiarch library directories, so `grail run` can resolve `-lc` on release runners.
  Shared-library paths ending in `.so` also enable the dynamic loader/libc flags.
- Fixed release workflow runner setup: the macOS object-bundle job now symlinks Ubuntu's versioned
  `ld64.lld` onto `PATH` (matching `ci.yml`), the Linux release job installs `qemu-user-static` for
  cross-target CLI checks, and `tools/test-cli.mjs` sets a repo-local git identity inside its
  temporary `mathlib` fixture so it passes on clean runners without global git config.
- **Fixed: a bare place on the right of an indexed-field assignment stored the destination's own
  value.** `v[2].a = v[0].a` left `v[2].a` at its own 3, and a parenthesised right side did the same: the
  store was skipped as a self-assignment because every element of a vector shares one place, so the
  right side's place equalled the destination's and the read never happened. A field store is now
  skipped only when the right side names exactly the path the target writes (`v[i].a = v[i].a`, including
  a parenthesised right side), so `v[2].a = v[0].a`, `v[2].a = (v[0].a)`, another element's other field, an
  operator over it, and a copy through a local all store what they read - while `v[i].a = v[i].a * 2`
  still reads the field before the target borrows its element. Pinned by
  `index-field-assignment-other-element`.
- **Fixed: compile-time code was not sandboxed on AArch64 and RISC-V.** The check that refuses files,
  the clock, the network and processes to a `comptime` probe ran only on x86-64, so on the other
  Linux targets a compile-time `now()` or file read ran instead of being refused. Every target now
  checks the operation before translating it to the target's own system call.
- The four cases that link a C library by `-l` (`extern-lib-link-only`, `fx-no-block-accepted`,
  `cross-module-handle-signatures`, `interfaces-handle-audit`) are marked `cross: false` and run
  natively rather than under qemu. A cross layout's `libc.so` is a linker script of absolute paths,
  and a linker opens a script's members literally instead of through `--sysroot`, so the emulated
  cross link cannot resolve the target's loader; the cases still run on x86-64 and on the native
  AArch64 lane, where the link-time environment exists.
- The cross lanes' tests are split into shard jobs (AArch64 three, RISC-V64 four) through
  `GRAIL_TEST_SHARD`. Running the emulated compiler for every case took 4h47m on AArch64 and reached
  GitHub's six-hour job limit on RISC-V64 as a single job; each shard now builds the compiler and runs
  its share of the suite, and shard 1 packages and uploads the platform's artifact.
- The cross lanes (`linux-aarch64`, `linux-riscv64` under qemu) pass their cross-built compiler as
  `GRAIL_TEST_COMPILER`, the compiler under test. They passed it as `GRAIL_COMPILER`, which now means
  only the bootstrap, so `test-native` built the host compiler with the AArch64 one and assembled its
  AArch64 output as x86-64.
- `tools/native.mjs` assembles with clang's warnings off (`-w`): the compiler's assembly is hundreds of
  megabytes, and clang 18 on the CI runners warned about the AArch64 output until the output buffer
  overflowed (`spawnSync clang ENOBUFS`). Errors still print.
- **The Abundance port moved out of this repository.** Its sources, tests, tools, design notes and
  benchmark results now live in a separate private repository, and the history was rewritten
  without them. Removed with it: `just abundance-test`, `just ab-engine`, `just ab-dev`, the
  Abundance benchmark in `just bench-results` and the Performance chapter, `docs/rhi.md`,
  `docs/imgui.md` and `docs/PORT_STATUS.md` (which described code under `abundance/`). The native
  suite's legacy-syntax scan covers `compiler/tests` and `book/examples`.
- **`grail fmt` formats more like rustfmt.** A slice bound sits tight (`a[3:5]`, `v[:2]`) while a
  map type or literal keeps its space (`[string: u64]`); a closure's body is spaced from its
  parameters (`|x| x * 2`); and an expression that ends in a long call keeps its head on the line
  and breaks only the arguments (`total + helper(` ... `)`), rather than splitting at the operator
  first. Method chains with two or more calls still break one call per line. `tests/fmt/messy.grl`
  pins each case; the book's examples and prose use the tight slice form.
- **The book is 26 chapters, down from 33.** *Grail by Example* now opens with why Grail exists and
  your first program; ownership, borrowing, typed references, lifetimes and replacing values that
  hold borrows are one chapter, *Ownership, borrowing and lifetimes*; and *Printing your own types*
  is part of *Methods*.
- **A non-exhaustive `match` says what it misses, and where.** E0011 named nothing and pointed at the
  closing brace. It now points at the scrutinee and lists the uncovered variants (or union member
  types), up to four and then a count - "`Tri` is not covered (add an arm for it, or a _ arm)". A
  `bool` match names the missing `true` or `false`, and an integer match says it needs a `_` arm.
  Pinned by `match-uncovered-*`.
- **Fixed: compile-time values on AArch64 and RISC-V hosts.** The probe that runs a compile-time
  expression was always built for x86-64 (`--target x86_64`, `ld -m elf_x86_64`), so on any other
  Linux host it could not execute and every `comptime`/baked `static` failed. The probe, its shared
  base object and its link now follow the host the compiler runs on. `tools/native.mjs` also allows a
  command 256 MiB of output (clang's on the cross lanes passed 16).
- The release compiler's PGO profile is used only when this clang can read it: a clang older than
  the profile's writer (Ubuntu 24.04's clang 18) refused every compile with "unsupported
  instrumentation profile format version". The build now notes it and goes on without the profile.
- Reseeded the bootstrap (x86-64, AArch64, RISC-V 64) from the current compiler sources; CI's
  preflight finds it fresh again, so the native Linux, cross and Windows-cross lanes run.
- CI's macOS lane runs sequential book examples (output checked against `book/book.json`) in place
  of `scope_tasks`: the Mach-O runtime cannot start OS threads yet, so task-parallel programs abort
  there. The lane now builds and runs hello, numbers and floats with the macOS-native compiler.
- **Fixed: listing a directory on macOS jumped to address 0.** `getdirentries64` is not exported by
  current libSystem; the darwin module imports `__getdirentries64` (the symbol Go's runtime uses too).
- **Fixed: on macOS a failed `open`, `access`, `mkdir` or other `int`-returning libSystem call read as
  success.** Their -1 arrives as `0xFFFFFFFF` (the upper half of x0 is not sign-extended), and the
  darwin module recognised only the 64-bit -1: `host::exists` answered yes for a missing file and the
  compiler aborted reading its build cache's `generation`. Both spellings of -1 are errors now, and `errno` is read as the 32-bit int it is (the word load took four more bytes, so no failure read as an error).
- **Fixed: on Apple silicon every task-stack reservation aborted.** The darwin module made a task
  stack's guard one 4 KiB page and `mprotect`ed the rest from there, which is not a page boundary
  with arm64 macOS's 16 KiB pages (`EINVAL`, then a silent abort). The guard is 16 KiB now.
- **Fixed: files created on macOS were mode 0000.** `open(2)` is variadic, and Apple arm64 passes
  variadic arguments on the stack, so the mode the darwin module passed in a register never arrived:
  every created file was unreadable, and the compiler aborted reading back what it had written. A
  file `open` creates now gets its mode (less the umask) through `fchmod`. `tools/test-macos.mjs`
  allows the libSystem imports the module really has (`_chmod`, `_flock`, `_fchmod`, `_umask`) and
  accepts the duplicate-declaration diagnostic's current wording.
- **Fixed: the macOS compiler crashed at startup on Apple hardware.** The darwin module imported
  `NSGetExecutablePath`, which became the Mach-O symbol `_NSGetExecutablePath`; libSystem's is
  `__NSGetExecutablePath` (C `_NSGetExecutablePath`). A cross-build links against a libSystem stub
  made from the object's own imports, so the misspelling linked and the call jumped to address 0 the
  first time `grail build` asked for its own path. Its length is now measured up to the terminating NUL: on success the size word is not rewritten, so the path used to carry the whole buffer and the driver's self re-invocation failed silently. `tools/test-macos.mjs`'s allowlist had the same
  spelling and now names the real symbol. Found under lldb on a macos-15 runner.
- CI: the macOS lanes run on `macos-15` (Apple silicon) and `macos-15-intel`; GitHub no longer starts
  `macos-14` or `macos-13` jobs. On a Windows host `tools/windows.mjs` assembles with clang, so the
  native Windows lane's self-host runs.
- **Fixed: `extern "C" lib "shim.o"` on Windows.** An object or archive input (`.o`, `.obj`, `.a`,
  `.lib`) was written as a DLL import note, so the image imported `shim.o.dll` and failed to start
  (`STATUS_DLL_NOT_FOUND`); it is now a link input, as on Linux. CI's Windows lane builds the shim.
- **Fixed: on real Windows, `grail.exe` faulted on its first thread-pointer access.** The x64 runtime
  read and wrote the TEB's user pointer through `%fs:40`, but 64-bit Windows reaches the TEB through
  `%gs` (`%fs` has base 0 there); under Wine `%fs` is still the Linux thread block, which hid it. The
  thread-pointer get/set and the foreign-call marker now use `%gs:40`, and the x86 assembler encodes
  the `%gs` segment override (0x65). Found by running `grail.exe` under `cdb` on a Windows runner.
- **Fixed: linking against libc on Debian and Ubuntu.** `lld` has no default search path, and the host
  link named only `/usr/lib` and `/usr/lib64`, so a program that needs libc (FFI, `lib` inputs)
  failed with `unable to find library -lc` where glibc lives in the multiarch directory
  (`/usr/lib/<arch>-linux-gnu`). CI's cross-build job also links Ubuntu's versioned `ld64.lld`.
- **Fixed: the Windows compiler (`grail.exe`) crashed at its first instruction.** Grail's own COFF
  writer stored a section's relocation count in COFF's 16-bit field without the overflow convention,
  so the compiler's `.text` (108,310 relocations) declared 42,774 and the linker left everything past
  them - the entry point among it - unrelocated. Past 0xFFFF a section now carries
  `IMAGE_SCN_LNK_NRELOC_OVFL` with the real count in a leading record, and the auxiliary count
  saturates. `tools/windows.mjs` refuses a compiler object with a saturated count and no overflow
  flag; `bun tools/windows.mjs selfhost` passes again (stage 2 byte-identical to the Linux build's).
- **`bun tools/native.mjs compiler --target T` builds the compiler for T again.** The path-printing
  form (`compiler` with no target, and `which`) had swallowed it, so the documented
  `compiler --target macos-aarch64` printed the host seed instead. CI repairs from the first runs
  the public repository could start: the tooling lint skips (and says so) the seed-path check on a
  runner with no assembler, the runtime ABI job installs `llvm` for `llvm-nm`, and the graphics
  device test no longer calls `gr_push_constant_stage_mask`, removed with its implementation in
  63318fd3.
- **`for x in s` over a typed slice borrows each element, as `for x in &v` does over a vector.** A
  `&[T]` yields `&T` and a `&mut [T]` yields `&mut T`, for every element type. Before, a slice of
  scalars copied each element out and a slice of anything else was refused without `&s`. Code that
  did arithmetic on the loop variable of a scalar slice now reads `*x`. Comparisons and method calls
  are unchanged, and byte views (`&[u8]`) still copy bytes. The book's cheatsheet, `local-functions` and
  `statics` examples now take `&[T]` as their Rust twins do, and the cheatsheet loops over elements
  instead of indexes; the `slices` example reads `*x` in its sum. Pinned by `slice-for-borrows-elements` and
  `slice-for-shared-element-not-writable`.
- **Benchmarks: strict 1/4/8 thread parity in `ecs_par` + 3-layer generic `app2000` compile benchmark**:
  - Wrapped `bench/ecs_par.grl` in `task_scope` so `main` sleeps and `GRAIL_WORKERS=W` runs strictly `W` threads total (fixing the previous `W+1` off-by-one while also cutting x8 wall time to 0.063 s), and added `noalias` slice parameters + an atomic sense-reversing barrier in `bench/rivals/ecs_par.zig` (cutting Zig x4 from 0.328 s to 0.065 s and x8 from 0.195 s to 0.041 s).
  - Added `app2000` (`tools/rivals/app-project.mjs`): a 3-layer, 20-unit dependency DAG using generics, interfaces/traits, `Option`/`std::optional`, and hash maps across all six languages, edited in mid-layer unit `mid4`, included alongside `syn1000` and `syn4000` in the Compile speed overview panels.
  - Re-measured `bench/results/parallel.json` and `bench/results/compile.json` and updated `book/chapters/performance.md`.
- **Native optimiser: targeted multi-round inlining on by default, flattening iterator chains into a single call-free loop**: replaced whole-program rounds with zero-copy `targeted_rounds` (re-optimising only bodies that call a newly discovered non-runtime candidate, +4–5% compile time on `iterchain`/`strings` and 0% on `syn4000`), extended `lea_slot_operands` through non-escaped frame slots and transparent abort checks, added exact per-line liveness interference and `zkeep`-based spans in `inline_candidate` (with `INLINE_COST = 48`), and added `rt_print_number` to `ir::call_args`. `bench/iterchain` dev drops from 1.52 s / 27.6 G (12.71x Go) to **0.290 s / 8.12 G (2.19x Go)**, beating Zig Debug (0.400 s), and Grail-native's 18-program overview mean improves to **1.30x** (within 9% of Go's 1.19x); `json` (0.88x Go) and `strings` (0.95x Go) now beat Go in dev builds.
- **Native optimiser, inlining in rounds (`GRAIL_OPT_ROUNDS=N`, default 1):** a round splices its copies into the emitter's text and optimises it again, so callers are optimised with their callees' copies in place; a copy's cap counts its cost after promotion, and slots with disjoint spans share a register. Two rounds: `bench/iterchain` 21.25 G -> 18.45 G instructions (0.99 s -> 0.84 s), other benchmarks unchanged, about 50% more optimiser time, hence opt-in.
- **Native optimiser:** a slot whose address is only read back through registers is now named directly (`lea_slot_operands`), a `testq` of a known constant folds like `cmpq $0` (dropping the zero check of a division by a constant), and `Filter::fold` steps through `filter_step` as a tail call so the copier can inline it. `bench/iterchain` development build: 27.6 G -> 21.3 G instructions (1.52 s -> about 0.95 s).
- **Release builds vectorise loops over slices again:** the LLVM backend marked element accesses through a hoisted slice data pointer (`element_address`) as unable to alias a slice header only on the generic path, so a `parallel_for_zip` callback reloaded every slice header per element and stayed scalar. `bench/ecs_par` drops from 20.7 G to 4.9 G instructions and becomes the fastest of six languages at 1 and 4 workers (2.14x C at 8, from 6.60x). `parallel_for_zip` now takes up to six slices (five with a closure callback), and `bench/ecs_par.grl` updates all six columns in one pass per frame.
- **Performance overview fairness**: split the overview compile panel into **Compile speed - build** (all 6 languages on 20-unit linked builds, so Go is no longer penalised by `go vet`) and **Compile speed - check** (5 languages without Go), excluded `chan` from the 6-language Release/Dev overview means (kept in the Engine chart below, since C/C++/Zig lack a stdlib channel), and documented the measured `grail build --debug` (0.44 s cold on `syn4000` with full variable DWARF) trade-off.
- **Compile-speed benchmark: Zig self-hosted x86-64 debug backend (`-fno-llvm -fno-lld`)**: switched Zig's debug build in `tools/compile-rivals.mjs` to Zig's self-hosted backend (matching Zig 0.15+'s default, cutting `syn4000` cold build from 4.06 s / 35.7 G to 1.69 s / 17.5 G and moving Zig from 8.68x to 5.49x in the overview), refreshed `bench/results/compile.json`, and updated `book/chapters/performance.md`.
- **Peer-review benchmark cleanup, refreshed charts & updated book**:
  - `ffi_call` now calls a separately compiled non-builtin C function (`bench/ffi_target.c` → `.work/libffi_target.a`) across all six languages so LLVM cannot inline libc `labs` in `Grail-LLVM` (now 1.00 ns across Grail-LLVM/C/C++/Rust/Zig).
  - `tools/compile-rivals.mjs` splits `syn1000` and `syn4000` into 20 Grail modules / Go packages / Rust Cargo workspace crates / C and C++ translation units so every toolchain gets parallel builds and real incremental edits; the book overview chart now puts **Compile speed** (4-job wall time on those 8 scaling rows) first.
  - Scaled sub-50 ms benchmarks (`iterchain` ×20 rounds, `xform_f32` 2,000 passes, `xform_f64` 1,000 passes, `ecs`/`ecs_par` 600 frames), aligned `sieve.cpp` to `std::vector<uint8_t>`, and gave `ecs_par.cpp`/`.zig` persistent worker pools.
  - `tools/sched-rivals.mjs` wires up Grail's `join_on_worker`, builds `sched_tbb.cpp` with `clang++ -O2` (matching LLVM across all three twins), and excludes pure-serial `fib(32)` from the Scheduler overview mean.
  - `just bench-results` now runs a curated 10-program Abundance workload suite (skipping sub-millisecond unit tests).
  - Re-measured all six `bench/results/*.json` suites, updated `book/chapters/performance.md` prose to match, and modernized/formatted all 77 `book/examples/*.grl` files and chapter `grl`/`grail` snippets with `grail fmt` (`&self`/`&mut self`, implicit tail returns, inferred closure types, `v.iter()`).
- **Benchmarks & book charts refreshed on `0ffc12e4`**: re-ran all six `bench/results/*.json` suites (`bench-rivals`, `engine`, `parallel`, `sched-rivals`, `compile`, and `abundance` on the original 10 programs). `tools/abundance-perf.mjs` now accepts optional positional `[NAME...]` arguments to filter which Abundance programs to measure.
- **Abundance: `ab-engine-grail` runs the real engine runtime on upstream's compiled shaders.** The toy
  `play_shaders/` sky/terrain/water path is gone; every pass is Abundance's own SPIR-V (vendored from upstream
  `5194b42dc4` by `vendor-shaders.mjs`, built by `build-shaders.mjs`) on real assets:
  - **Terrain:** streamed about the camera by the real residency manager and page pool: the world's inputs built on
    8 background threads (nearest first, out to 131 km), pages generated on the GPU a batch a frame into 2,048
    slices, culled (`geo_page_cull`) and drawn into the visibility buffer (`geo_page_hw` mesh shader), coastlines,
    lakes and layered ground included. `AB_TERRAIN=cull` runs the cull alone (diagnostic).
  - **Water:** the FFT ocean, caustics, the water clipmap and the displaced water surface drawn over the scene.
  - **Tree anchoring:** every planted tree stands on the drawn terrain each frame (`geo_vegetation_anchor`), on the
    lowest ground under its root flare, keeping its planted offset.
  - **Ground cover:** ferns, flowers, reeds, dry scrub, jungle broadleaf and ground cover from Abundance's near-field
    catalogue (`geo_veg_place`), placed per planted tile and stood on the drawn terrain.
  - **Grass:** the sward carpet (`geo_sward_blocks` + `geo_sward`): the baked patch meshes of the five communities from
    the asset cache, written as instances over the drawn terrain blocks within 90 m each frame.
  - **Trees:** the canopy (`geo_veg_canopy`) planted from the pages' decision records around the camera, growing
    tile by tile as it moves; near trees expand into their real part meshes (`geo_assembly_*`); `.abgeo` meshes
    stream their pages on demand with LRU eviction (`AB_GEO_POOL_MB` caps the pool).
  - **Sky, materials, lighting:** Hillaire LUTs, volumetric clouds and the composite; `.abtex` virtual textures and
    the material resolve chain; direct light, virtual shadow maps, AO, GI and reflections.
  - `--drift VX VY` flies a headless camera in a straight line.
- **Abundance: playable core engine and game loop in Grail (`ab-engine-grail`).** Wires the ported
  Grail subsystems into a single buildable, interactive and headless-testable executable
  (`just ab-engine` / `bun abundance/tools/build-ab-engine.mjs`):
  - **RHI & Swapchain:** `rhi_engine_device.grl` gains SDL3 surface-extension instance creation,
    present-family selection, binary semaphores, `submit_present`, and multi-queue `submit_with_waits`;
    `rhi_engine_swapchain.grl` adds engine-handle swapchain create/resize/acquire/present;
    `rhi_engine_memory.grl` adds 3D images, clears, fills, buffer/image copies, `upload_cptr`, and
    sync2 helpers; `rhi_engine_pipelines.grl` adds viewport/scissor, index-buffer draw, SPIR-V file
    loading, and fixes `blend_factor_src_alpha`/`blend_factor_one_minus_src_alpha` (6/7 instead of
    4/5); `rhi_engine_graph.grl` adds `body_draw`, clears/fills, and multi-segment
    `record_segment`/`submit_segment`/`wait_frame`.
  - **Core Frame Pipeline:** `core_frame.grl` (exact 816-byte `FrameConstants` matching
    `shaders/core/frame.hlsli`, `FreeFlyCamera`, reverse-Z infinite projection, Halton jitter,
    reprojection), `png_encode.grl` (pure-Grail RGBA8 PNG capture writer), and `engine_core.grl`
    running Abundance's compiled SPIR-V shaders (`debug_world`, `motion_camera`, `taa`,
    `exposure_histogram`, `taa_sharpen`, `display` AgX Filmic) with 0 Vulkan validation errors.
  - **Kinematic Movement:** `kinematic_mover.grl` ports `step_mover` and `place_mover_on_ground`
    over `collision_query`, `mover_state`, and `exact_trig` (walking, sprinting, crouching, prone,
    jumping, falling, swimming, creative flight, slope slide, step-up, depenetration, rescue).
  - **Playable World, Sky & ImGui HUD:** `engine_terrain.grl` (coherent seed terrain or `.frw`
    load, physical sky/terrain/water shaders under `abundance/play_shaders/`, matching
    `collision_query::WorldView` chunks, live terrain digging/raising), `engine_overlay.grl` (Dear
    ImGui Vulkan renderer over `shaders/core/imgui.vs/ps.spv`), and `ab_engine.grl` (windowed SDL3
    play + `--headless`/`--capture`/`--validation`/`--debug-world`/`--world`/`--camera`/`--seed`
    CLI, F1 player/free-fly, F2 HUD, F3 TAA, F4 sky time-of-day, F5/F9 quick-save/load).
- **Abundance: the stepped-hills planner is ported and bit-exact.** `src/coherent_stepped_hills.grl`
  carries `plan_stepped_hills`: the ~64 m summary grid (mean height, land share, belt uplift, lakes,
  blocking features, province), the trap/plateau/dry-climate scoring for natural sites and the
  bedded-rock scoring for forced ones, the relief/hillside/land/belt/keep-out gates, the seeded
  jitter, and the ranked keep-apart selection that gives every site its radius, province, style, dip
  and seed. Gated against Abundance's own `coherent_stepped_hills.cpp` over a synthetic 12 km
  plateau country in three configurations (natural, forced to three sites, forced limestone): 6 of 6
  lines. The natural configuration selects no site on this world, in the engine and in the port
  alike, so its scoring runs but ends below the threshold. The strata column, the site reshaping and
  the marks are the next increment.
- Fixed: the BC7/BC6H encoder gate no longer skips against a pin. The ISPC kernels are products of the
  engine build, which a pin built with `AB_BUILD_ENGINE=OFF` does not have, so the shim looked in one
  place and gave up; it now takes `ABUNDANCE_ENGINE_BUILD`, then the reference root's build, then the
  checkout's. `--only=bc_ispc` runs and matches against the pinned reference instead of reporting
  "skipped", so the encode path is gated rather than assumed.
- Fixed: a shim whose stamp is stale is removed before its builder runs, so the builder's own
  mtime-based check cannot decide "up to date" and stamp an out-of-date library as fresh — which was
  the failure the stamping exists to catch. Readiness is now computed after that removal.
- Fixed: the BC7/BC6H encoder gate no longer skips against a pin. The ISPC kernels are products of the
  engine build, which a pin built with `AB_BUILD_ENGINE=OFF` does not have, so the shim looked in one
  place and gave up; it now takes `ABUNDANCE_ENGINE_BUILD`, then the reference root's build, then the
  checkout's. `--only=bc_ispc` runs and matches against the pinned reference instead of reporting
  "skipped", so the encode path is gated rather than assumed.
- Fixed: LLVM builds for AArch64 and RISC-V passed the wrong values to functions of more than six
  argument words when the call crossed between a lifted body and a native one, including functions
  whose big result adds a hidden destination word. The thunks between the two conventions assumed
  every argument was in x0..x5 (a0..a5), which stopped being true when call ABI S3 (fc27e6e2) moved
  words past the sixth onto the stack. The word machine passes word 6 + k at 8k(sp), while LLVM
  passes words 6 and 7 in x6/x7 (a6/a7) and the rest on the stack. Native code calling a lifted body
  lost its seventh and later words (`more-than-six-parameters` printed 3015; `unboxed-big-results`
  and `refinement-wrapper-dest-result` crashed). The thunks now move these words in both directions,
  sized by the body's parameter count or the callee's signature. Covered by the new
  `many-argument-words-cross-convention` case: 10- and 12-word calls in both directions.

- **`--verify-facts` checks the loop-head hoist of loop-stable vectors.** The lifter now keeps
  FACT_LOOP_STABLE regions under --verify-facts (still not under --range-facts). The head checks the
  header it reads, and every fact-carrying access in the region, typed-sibling calls included,
  checks that the header still holds that `data`/`len`. So a loop that rewrites a header it was
  claimed stable for aborts in the vf legs, where it used to go unchecked. Fixed with it: two
  test-facts checks. The F1 element-address check had not fired since stale fields stopped being
  re-read after calls, because all of `f1_header.grl`'s accesses followed a call; the fixture gains a
  loop-stable loop. The range check counted only untyped `rt_atb` calls, missing the typed sibling
  the default build now emits in such loops. Release codegen is unchanged (sort 4.54 G
  instructions).

- **The landing service removes each leg's build cache when the leg ends.** Every gate leg and retry
  had a fresh `GRAIL_CACHE_DIR` in /tmp that nothing removed - about 17k files each - and /tmp (a
  tmpfs) ran out of inodes after two days of landings.

- Fixed: the suite rebuilds a shim library when the commit has moved since that shim was built, not
  only when the library is absent. A library built at an older commit links as a successful build and
  then fails on a symbol the port now calls (`gr_sdl_pref_path`, `gr_jolt_overlap_capsule`), which the
  mtime-based up-to-date check cannot see when a checkout moves source files without touching a
  neighbour. Each shim is now stamped with the commit it was built at.
- **Abundance port: a dispatch takes its pipeline from the render graph plan.** The executor reads
  each `Dispatch.pipeline` (the id the plan records when a body binds), falling back to the body's id
  for a plan that carries none, and rebinds the pipeline, its push-constant block and the bindless
  sets whenever the id changes - so one body can run two pipelines. `rhi_graph_probe` binds through
  `abundance_render_graph::bind` and checks the plan's id reaches the dispatch.
- Reference pin moved from `ca1f1bc05b` to `28a31e5089` (18 commits of the run's own work: held-item
  grips and first-person carry, chunk collision, edit cost, flora tile placement, terrain render
  runtime, the render graph, world spawn, cluster geometry, trail terrain). `~/abundance-pin` was
  rebuilt from the new commit, all seven reference libraries plus the `blu-mode` library that
  `abundance_gameplay_core` now links. Every parity gate therefore re-checks the port against the
  current reference rather than one a day out of date.
- **glibc's sin and cos are ported.** `lib/math_glibc.grl` gains the IBM Accurate Mathematical
  Library's `do_sin`/`do_cos` over `__sincostab` (440 doubles) and `reduce_sincos`, with the FMA
  sites the x86-64 build fuses (settled against the host's libm the way `exp`/`pow` were). The
  mover's yaw is quantized to 16 bits, so the whole domain is 65 536 angles: the gate runs every
  one of them plus a general sweep and six named inputs and matches the host bit for bit
  (`abundance/tests/libm_trig_test.grl`, 20 reference lines). glibc's `rem_pio2` branch
  (|x| >= 105414350) is not carried and the port answers NaN there rather than a wrong value.

- Fixed: `frame_loop_test.grl`'s submit callback takes `&JobScheduler` (the scheduler's bodies became
  references), and the harness no longer names `abundance/src/frame_loop.grl` twice — a module listed
  twice on one command line was compiled twice, so its constants collided ("a constant named `frames`
  is already declared"). The module list is now de-duplicated before every compile.
- **The window's overlay hook is ported: `poll(hook)` feeds ImGui's SDL3 backend its events.** The
  SDL platform shim keeps a hook slot and calls it inside its poll, before decoding, because a text
  event's string is SDL's temporary memory; the imgui platform shim supplies
  `ImGui_ImplSDL3_ProcessEvent`'s address and reads back what the overlay saw (`input_state`,
  `key_down`, `text_events`). `platform_window.grl` installs or clears it; `imgui_overlay_probe.grl`
  gates it headless: with the hook ImGui sees the motion, the button, the key and the character,
  without it nothing, and the engine's `InputState` is the same either way - a reader, not a filter.
  The synthetic pushes now carry the window id and the keycode too, which is what ImGui's backend
  matches events by.
- **PNG sources load in Grail.** `abundance/src/image_io.grl` ports `image_io.cpp`'s `decode_png`: the chunk walk,
  zlib inflate through `lib/zlib.grl`, the five row filters, 8- and 16-bit samples and the engine's grey/RGB expansion
  and 1/255 or 1/65535 scaling. `abundance/tests/png_test.grl` matches all 754 lines the engine's own loader prints
  over six fixtures (8-bit grey, grey+alpha, RGB, RGBA; 16-bit RGB and RGBA), every pixel's float bits; palette and
  interlaced PNGs are refused with the reason. EXR, JPEG and TIFF remain with the C++ importer. Content QA's sRGB
  transfer now uses `lib/math_glibc.grl`'s glibc-exact double `pow`, replacing the 256-entry table, and still matches
  its 44 lines.

- **Moving an array out of a record field no longer frees its elements twice.** `a := n.a`,
  `m.a = n.a`, `eat(n.a)` and `exchange(&mut m.a, n.a)`, with `n.a: [string; 2]` held inline in a
  record, left the field's words in place, so the record's drop and the new owner's both freed the
  same strings (an abort at exit; for the assignment, a crash on the copy). The array is now copied
  into storage of its own before anything swaps or stores through it, and the field is left zero, as
  an inline record already is. A plain `[u64; 2]` exchanged out of a field also no longer overwrites
  that field (corpus case `move-array-field`).

- **The character's traversal rules are ported (group 2b).** Low-ledge climb admission and motion
  gating, the wall-face and floor probes, landing targets and support samples, climb pace and stage
  timing, body-climb progress, and the hatch-ladder rules (module ids, reach, rotated points, grab
  geometry, hatch shape, rungs, top frame, paces, pull-up and exit readiness); 407 values match.
- **The shader pipeline reproduces the engine's CMake mirror step, and the inventory is complete.**
  `abundance/tools/vendor-shaders.mjs` now applies `engine/CMakeLists.txt`'s `abe_mirror_shaders`
  rewrites to the three mirrored source trees (`AbundanceKernel/`, `AbundanceTerrain/`,
  `world/terrain_contract/`) and commits the 49 generated files under `abundance/shaders/<prefix>/`, so
  `-I abundance/shaders` resolves the virtual include paths DXC sees in the engine's build. With that,
  the 32 entries that were recorded as skipped are vendored and built: the inventory goes from 180 to
  **211 built entries and 25,695,156 bytes of SPIR-V at pin `ca1f1bc05b`, with 69 shared structs pinned
  field by field**, covering all 212 entries of the ten areas. The one entry without a module,
  `geometry/geo_canopy_far.cs`, is excluded on purpose and recorded under `not_built`: `dxc -O3` peaks at
  about 16 GB on it at this pin and the host's OOM watchdog kills it (the engine cut that to 2.9 GB in
  `a533814a49`). The generator also waits for headroom and retries a compile the kernel killed, and the
  whole-inventory recompile moved behind `--check --recompile`, so a suite run on a shared host never
  rebuilds two hundred shaders.

- **Item content's vocabulary and starter catalogue are ported.** `abundance/src/item_content.grl`
  carries `item_content_catalog.hpp`/`item_content_fwd.hpp` and the starter definition from
  `Private/item_content_catalog.cpp`: the ten ItemContentCategories with their labels (and the
  `"Item"` default), `item_content_display_name` (the four historical keys — `part.mechanical`,
  `part.electronic`, `weapon.ak47`, `weapon.ak47_magazine` — the namespace split, capitalisation,
  underscores and hyphens collapsing to single spaces, and the 28-word acronym list, so `SMG`,
  `HDPE` and `CO2` read as acronyms), the 49 starter items (id, stable id, category,
  starter-supplied) and 49 logistics resources (density, form) generated from the engine's own
  `starter_item_content_definition()`, and the catalogue's lookups by resource id, stable id and
  resource. `abundance/tests/item_content_test.grl` prints 435 lines that match a reference
  linking the engine's own catalogue. Recipes and recipe access, machine archetypes,
  knowledge/resource nodes/salvage sources, construction materials/modules/parts, the full
  validation report and the append_* content builders are the next item_content increments.
- **Abundance: the coherent-profile coasts are ported and bit-exact.** `src/coherent_coasts.grl`
  carries `shape_coasts`: the ocean flood and shoreline frame, the exact squared distance transform
  with its nearest shore cell, the rock-resistance field (province, patch noise, hinterland relief),
  the shoreline warp with its invertibility damping, the flow to the sea and the drowned-valley
  inlets (stem tracing, thalweg and confinement measurement, trough sections, the bank rounding),
  sheer faces on resistant headlands, skerries and islets, spits, the repair that turns water cut off
  from the sea into wet land, and the final elevation clamp. Gated against Abundance's own
  `coherent_coasts.cpp` over a synthetic 5 km plateau island in two configurations (everything on;
  the warp off with a protection disc over part of the coast): 38 of 38 lines, both the heights and
  the whole report. The engine's parallel loops are reproduced serially; each writes only its own
  cell and the one shared reduction is a Boolean OR. A second fixture isolates the paths the island
  leaves dark: a straight steep-walled valley whose banks stand high within 120 m of the stem and
  whose catchment drains into it carries a drowned-valley **ria** (3158 cells carved), and a straight
  soft coast over a shallow shelf carries a **spit**. Both match, 58 of 58 lines. Still unexercised:
  the fjord trough profile (its stem must stay confined for more than 1200 m; this valley's drowned
  reach is shorter).

- **The construction-kit accumulator is ported, bit for bit.** `abundance/src/procgen_kit_acc.grl`
  carries `kit_acc.hpp`: per-slot surfaces, the Basis/Xform and its quaternion/arc/axis-angle
  constructors, the round-side quality floor, and `grid`/`grid_out`/`fan`/`lathe`/`tube` (welded
  smooth normals, metre UVs, seam duplication, parallel transport). `kitacc_test.grl` matches
  `parity/kitacc.txt`: 166 values, the reference driving the header directly.
- Abundance port: `abundance/src/tx_schema.grl` is one schema-driven codec for the 'ABTW' table
  payloads whose wire layout follows from their C++ type alone - 47 of the 51 tables the
  hand-written codecs do not cover, so with `tx_tables.grl` 62 of the 65 registered tables now
  decode and re-encode exactly. Each table carries its grammar (bool, sized integers, f32/f64 bits,
  string, byte vector, vector, array, optional, pair, struct) as data; decoding applies the field
  codec's rules exactly (strings at most 65536 and the remaining bytes, byte vectors bounded only by
  the remaining bytes, object sequences at most 2^22 and one per remaining byte, bool and optional
  tags refused above 1, exact consumption) into a token stream that re-encodes byte for byte, and
  `verdict` returns "" or the engine's "payload does not load (table N name)" text. The reference
  `abundance/tests/parity/tx_schema.cpp` reads every grammar off the engine's own types with a
  `Schema<T>` that mirrors `Writer::value` branch for branch, writes each table's default blob from
  the registry, fills a non-empty value of each type through its own fields, encodes it with the
  engine's Writer, checks it back with the engine's Reader, prints a leaf trace walked from the value
  itself, and refuses 121 truncated, trailing and over-count payloads; `tx_schema_test.grl` matches
  all 279 lines - the schema registry against the types, every blob byte for byte and every value
  leaf by leaf. The trade `CrossWorldTable` is ported too: its codec lives in a .cpp over a struct
  the headers do not show, so the reference mirrors that struct, encodes the mirror with the engine's
  Writer and requires the engine's own save to produce the same bytes, which pins the grammar
  `{b,s,{f64,f64,f64},f64,[u32],[(u64,u64)],B}`; the engine's 125-byte filled table (ledger bound to
  its world) decodes, traces and re-encodes byte for byte, with truncated and trailing refusals.
  `power.power_dispatch` became fully generic too once the reference included the private header
  that reflects its dispatch result, so 63 of the 65 registered tables are exact and 279 lines match.
  `construction.facility_site` is ported as well: its save writes one byte-blob per site (a vector of
  vectors of bytes) and each blob is the site record - 21 fields whose fuel state holds plain nested
  offer/receipt values rather than optionals (an `optional` model reads 8 bytes too many) - so the
  port decodes the book, then every site, and refuses a zero or repeated site id as the engine's
  insert() does; 282 lines match. One table remains a named boundary: `drones.fleet`, whose codec
  (`DroneFleetRegistry::encode`, drone_fleet.cpp) is a catalog-driven persistence format of its own.

- **The player field map's model is ported.** `abundance/src/field_map_presentation.grl` carries
  `ab::FieldMapPresentationModel` (Private/field_map_presentation.cpp), the root of the world map
  code: validation and normalisation of a disclosed observation (the revision, bounds, cell, player,
  per-kind caps, ids, discovery, paths inside the bounds, waterway widths, reading ranges,
  confidence), the bounded and trimmed text, undiscovered routes/waterways/landmarks dropped and
  undiscovered tiles blanked, sorting by id and duplicate refusal; the Applied/Duplicate/Conflict/
  Stale/Invalid verdicts; the query's clamps; and the view - tiles, routes, waterways with their
  stroke scale and patterns, every feature with its uncertainty and accessible label, filter and
  search, selection and focus, previous/next/pan/zoom/grid/legend navigation, the legend, the scale
  and the screen-reader summary. Its `format_number` reproduces the engine exactly, including the
  trailing-zero strip that also turns whole numbers such as 100 into "1" (an engine bug, reported,
  not corrected here). `abundance/tests/parity/field_map_presentation.cpp` (generated with the test
  from one operation list) prints 3399 lines over 70 operations and 17 observations;
  `abundance/tests/field_map_presentation_test.grl` reproduces them.
- **The coherent generator's first elevation raster is reproduced byte for byte.** `abundance/src/
  worldgen_initial.grl` runs the initial pass end to end - provinces, the preset-tilted range config,
  the macro world, coherent passes, the Saturday2d82 range field, the valley field and the landform
  plan - and then the per-cell base elevation (province datum and relief, broad and compact-ridge
  relief, the massif dome, the legacy/macro coastline blend, divide uplift and the valley pull). The
  `initial` suite compares `s00_initial` and the five fields the real `generate_world` dumps beside it
  (AB_COHERENT_STAGE_DUMP) for three worlds: 306 values, every f32 byte.
- **Crafting routes are ported, with printf's `%.6f` reproduced exactly.** `abundance/src/
  crafting_routes.grl` carries the engine's portable presentation helpers (`UsesFoodProcessor`,
  `UsesPrecisionBench`, `UsesProductionCell` over their recipe ids) and `NumberText`, whose
  `display_text::format("%.6f", v)` is ported as integer scaling by 10^6 (m * 15625 * 2^(e+6)) with
  round-half-to-even, so subnormals, ties and the largest finite value match glibc's printf.
  `abundance/tests/crafting_routes_test.grl` gates 80 lines against the engine's own module and
  formatter. Recorded boundary: a sign-set NaN spells "-nan" in glibc but Grail's `f64_from_bits`
  normalises the sign away, so that value cannot be represented to format it.
- **The kinematic mover's view queries are ported.** `abundance/src/collision_query.grl` gains the
  engine's `known_for_box` (every lattice sample a box touches finite), the trilinear `field_at`,
  the mover's `Env::field` uniform-chunk fallback, `covers` and `coverage` with its reason codes
  and problem chunk — the view half of `Env` the movement step reads. The gate is two real
  `ChunkCollisionWorld` chunk sets (flat ground; a sloped ground with a 0.3 m step) whose chunks,
  triangles and density lattices the reference dumps through the public `field_at`, then samples
  on a fixed grid and ten boxes: 2 306 lines, byte-identical.

- **The terrain page pool's bookkeeping is ported, slice / lifetime / job-order half.**
  `abundance/src/render_policy_page_book.grl` carries `terrain_gpu/page_book.cpp`: the slice atlas
  with its per-key cap and the GPU fence (a freed slice is reusable only after its serial completed),
  the page lifetime from request through generated, evicted and freed once unheld, the stable
  need-ordered job queue with the near lane's tier cut and the same-batch parent rule, the world
  envelope until a page's measurement arrives (stale stamps and non-finite bounds ignored, changes
  inside the 8 m quantum silent), lost and lost-inputs, decision passes, revival of a held evicted
  page, the PageEvents, the counters, and the NodePages queries (mapped with the drawn page and the
  real-over-foundation rule, find with the edit-delta widening, hold, release, set_drawn). 141
  reference lines from one scripted session against the engine's own `page_book.cpp`. The page hash
  table and the GPU page records (`take_upload`) are the next increment; `reset()` is not ported
  because it fences slices in an unordered_map's iteration order.
- **The derelict monument layouts are complete: the library, arms depot, factory, orchard and dam
  templates join the farm, and pieces resolve through the construction catalogue.**
  `abundance/src/monument_layout.grl` now carries the rest of `monument_layout.cpp` (`panels` and the
  five templates: the panelled library with its timber upper floor, stairwell and archive; the wired
  arms depot with its concrete bunker, garage gate and guard tower; the steel factory hall with its
  machine line, office and broken chimney; the orchard's tree rows and packing shed; the dam's breached
  wall, crest walkway and control house). Module boxes now come from
  `abundance/src/construction_catalog.grl`, with the committed ABMN table covering only the fence,
  wire and farm pieces that catalogue does not carry yet, and `catalog_crosscheck` (asserted by the
  test) proving the table, the module/material rules and the construction catalogue agree. The parity
  fixture grows from eight Farm sites to eighteen (two of each other kind): 15 587 lines match. One
  more draw-order rule found on the way: a draw in a `for` condition is redrawn on every test (the
  library's garden wall), so the port redraws it there too.
- **The material registry's block scans are ported and wired to the block decoders end to end.**
  `abundance/src/material_scan.grl` carries `scan_mean_colour` (the terrain palette's and the world
  material catalog's linear mean from the coarsest mip) and `leaf_mean_colour` (a foliage texture's
  alpha-weighted mean over the smallest tail mip of at least 8x8) from
  `engine/materials/runtime/material_registry.cpp`, decoding with `lib/bc7_decode.grl` and
  linearizing sRGB with the glibc-exact `math::powf`.
  `abundance/tests/parity/material_scan.cpp` includes that registry source unmodified — the leaf
  scan is file-local — and prints both scans and the FNV-1a of every decoded tail mip;
  `abundance/tests/material_scan_test.grl` runs the same pipeline over the committed abtex
  fixtures: the container, the scan and all three block decoders, BC7 through
  `bc7_decode::decode_bc7` (added here as the image-level form of `unpack_bc7`) and BC4/BC5 through
  `bc_encode::decode_bc4`/`decode_bc5`. Every f32 bit pattern and every mip digest matches.

- **The landform composition plan is ported bit for bit.** `abundance/src/worldgen_landform.grl`
  carries `landform_plan.cpp`: the family/preset tables, warped-ellipse regions, the ranges' real
  footprint with its chamfer distance, the priority placer (candidate sites, fit tests, province
  affinity, valley score, land budget), the gate rasters, lake mask, relief scale, owner and
  `claim_unreserved`. 552 values over four plans match the worldgen library.

- Added: `f64_bits(x)` is an f64's exact bit pattern, sign and NaN payload included, so a signaling NaN reads
  as signaling: the f64 twin of `f32_bits`. `bits(x)` is unchanged and still reads every NaN as the canonical
  quiet NaN, so results agree across targets. Fixed with it: `math_glibc::pow(sNaN, 0)` and `pow(1, sNaN)` are
  NaN, as in glibc, instead of 1 -- its signaling test went through `bits()` and saw a quiet NaN. Cases
  `f64-bits-exact-pattern` and `f64-bits-refuses-f32`.
- **`exchange` with a record field as its new value no longer crashes.** `x := exchange(&mut m.v,
  n.v)`, where `n.v` is a record held inline whose fields own storage (a `string`, a vector), returned
  a zeroed record and leaked the real one: the source was given storage of its own only after the
  swap, which copied the old value out from under the returned slot and cleared the field it still
  pointed at. The source now gets its own storage first, so the old value comes back whole and every
  string is dropped exactly once (corpus case `exchange-record-field-source`).
- **The collision model's query half is a shared module.** The chunk view, `query_box`,
  `gather_triangles`, `world_segment_hit`, the Ericson narrow phase, `sweep_capsule` and `raycast`
  move verbatim out of `abundance/src/combat_trace.grl` into `abundance/src/collision_query.grl`, so
  the kinematic mover builds on the same queries combat uses instead of re-porting them. No
  behaviour change: the combat parity cases are byte-identical (combat_core 1 548 lines,
  combat_world 374 lines).

- **The World hub's map view is ported.** `abundance/src/map_view.grl` carries `ab::ui::map_view` of
  `cmake/tx/settings_screen.cmake`: the whole-window view, clamping (zoom 1x-48x, the picture kept
  inside the window, std::clamp's NaN pass-through), the shown rectangle, cursor-anchored zoom,
  pan, centre-on, the north-up texture window, the 1-2-5 scale bar and its "%.0f km"/"%.1f km"/
  "%.0f m" label. `abundance/tests/parity/map_view.cpp` prints 1542 values over five windows and
  seven states; `abundance/tests/map_view_test.grl` reproduces them.
- **Abundance: the feature composition contract is ported and gated.** `src/feature_composition.grl`
  carries `apply_feature_heights` (bounded add, then carve toward a target, then raise toward a
  target, then the world's elevation clamp) and `compose_feature_layers` (the higher weight wins and
  a tie goes to the later pass, vegetation takes the minimum, structure flags are OR-ed, erosion
  resistance takes the maximum, records append in pass order), plus the pass and record records those
  layers carry. Gated against Abundance's own `feature_composition.cpp` over two passes composed in
  order: the second pass ties the first on feature and material weight, adds three times the
  contracted height, carves against the first pass's valley and adds a record — heights and every
  channel digest equal, 10 of 10 lines. The README's "written but ungated" note is gone; every ported
  pass can now funnel through this contract.

- **The character's look, fall, survival and hand-tool rules are ported (group 2a).** The Unreal
  angle helpers (FMath::ClampAxis/NormalizeAxis/ClampAngle and FMath::Fmod in float), the camera
  deltas and look scale, jump and hand-tool press routing, landing feel, the critically damped fall
  spring, injury movement gates, the downed hold (local and authority), the death camera, presented
  life and the R key, queued maintenance, the wind-up gauge, powered-tool hold, weapon presentation
  serials/clocks and the equipment request gates: 321 values match the pin's headers.
- **The player's map waypoint is ported.** `abundance/src/map_waypoint.grl` carries `ab::map_waypoint`
  of `cmake/tx/settings_screen.cmake`: ground distance, compass and view-relative bearings, the
  north-up map picture (usable test, world-to-screen, contains, screen-to-world, metres per pixel),
  the click / pick-up / clear / arrive state, the reading the HUD and the map share, and the
  distance and compass-point text. `abundance/tests/parity/map_waypoint.cpp` prints 225 values;
  `abundance/tests/map_waypoint_test.grl` reproduces them.
- `abundance/src/exact_trig.grl` gives the presentation code correctly rounded double `sin`, `cos`
  and `atan2` (double-double Taylor series, and one Newton step on lib/math's `atan2`), because
  glibc's are correctly rounded and lib/math's fdlibm versions land one ulp off on some arguments
  (three of the waypoint's bearings; the compass wind flow). `hud_compass.grl` now uses it in place
  of its own local sine/cosine.
- **The voice cap and the pool steal are ported and gated against the engine's own claims.**
  `platform_audio.grl` carries `ab::audio::VoiceSlot` and `claim_cue_cap`/`claim_pool_steal` (a cue's
  own `max_voices` cap first, then the pool's kind-matched steal for a strictly higher priority) -
  the last pure decision audio.cpp's `start()` makes before it takes a voice. The parity grows to
  113/113 lines over six slots and fourteen cases against `audio_cue_presentation.cpp`'s own
  functions. Two Grail traps recorded in the file: `&`/`|` do not short-circuit, so a `u64(weakest)`
  of -1 aborted under checked conversion; the conditions are nested instead.


- **Abundance: the mesa coupling and marks are ported and bit-exact.** `src/coherent_mesa.grl` gains
  `mesa_stepped_sites` (the handover to the stepped-hills pass: one Mesa-style site per built region,
  carrying the caprock, the seed and the `masked` bit that says the Mesa mask already holds the
  warped edge), `finish_mesa_marks` (flat caprock tops become `MesaTop` at weight 153) and
  `apply_mesa_biomes` (mesa country drying into Badlands in two-label stages, so the authority's
  mixture is never replaced by an invented third label and water keeps its own). Gated on the same
  world: 1 site, 27 marked cells, 1257 biome cells changed (188 Badlands, 362 Desert), all three
  array digests equal — 48 of 48 lines. The port compares the river cut-off in f32, as the engine's
  discharge channel does; comparing it in f64 changed 89 cells, which is how the difference was
  found.

- **Abundance: the mesa planner's ranked keep-apart selection is now gated on a multi-region
  world.** The mesa fixture is a 12 km plain of bedded rock with four separated basins and one
  mediocre corner basin. `mesa.multi` keeps four regions while rejecting candidates for separation
  and stopping the ranked loop on a score below the second-region threshold (0.6193); the two runs
  beside it show each rule biting on its own — with the threshold off the same world yields seven
  regions, and forced selection at the same footprint yields six — so the ranking and the separation
  rule can no longer silently differ. The builder is gated twice: as the engine runs it (the washes
  carve the landform, no cell reaches the cap) and with the wash thresholds out of reach (the tops
  reach the caprock, 74 cap cells), which exercises the cap branch too. 36 of 36 lines.
- **The room reverb node and the spatial voices' send bus land over the audio shim.** audio.cpp's
  `RoomNode` (the `ab::audio::RoomReverb` behind a generation/decay pair of atomics, continuous
  processing) is hosted by the shim, attached to the hearing path with its bus at zero the way
  `Impl()` builds it; every spatial voice's second splitter bus feeds it (`Impl::start`'s
  `room_ready && channels == 2` rule), and `platform_audio.grl` exposes `room_attach`/`room_set`/
  `room_volume`. The parity grows to 99/99 lines: a voice's send rings the room for four blocks,
  then a decay change and a generation bump clear it for two more.

- **The coherent profile's macro composition is ported bit for bit.** `abundance/src/
  worldgen_macro_world.grl` carries `macro_composition.cpp`: the six-archetype recipe, the layout
  primitives (capsules, half-planes, islets, the contained rounded-square clip), the land-fraction
  bisection on a 112x112 grid, the islet placement, the Catmull-Rom land raster and `land_at`, the
  ranges' rigid placement onto the composed land (420 scored candidates, then the edge guard), and
  the bay/valley walk to the ranges. 281 values over four compositions and one whole plan match the
  worldgen library.

- **The soundscape bed and the ambient-emitter synth run through the audio shim.** `platform_audio.grl`
  gains `bed_attach`/`ambience` (audio.cpp's 15-slot input packing) and `emitter_start`/`emitter_set`/
  `emitter_render`; the shim hosts audio.cpp's `SoundscapeNode` (a continuous node on the hearing
  path, atomics to the callback) and pulls `ab::audio::emitters::Synth` directly. The DSP is the
  engine's own code, compiled into the shim from the reference checkout by `build-audio.mjs` until the
  stage-6 port restages it - the design note's named bridge. The parity grows to 85/85 lines: the bed's
  six 1024-frame mixes (inputs set, then changed mid-run) and the emitter's two parameter sets, all
  matching the reference's own node and pull.

- **A Grail `&[u8]` argument crosses as the view's byte length, and the audio shim now honours that.**
  `gr_audio_voice_start` read its length as a float count, so a 2 048-sample block claimed 8 192
  samples (the stop time masked it in the mix, so the parity still matched); `gr_audio_bed_inputs`
  and the emitter's loop PCM had the same reading. All three divide by the sample size now, and the
  redundant Grail-side count arguments are gone.


- Diagnostics: `[Record{..}; N]` says why it is refused. Both repeat forms (`[x; N]` for an array,
  `T[x; N]` for a vector) now explain that a repeat writes N byte copies of one value, so an element
  that holds storage - a record is a frame of its own - would be shared by every element and dropped
  once per element, and name the alternative (give the elements, or push each one in a loop). Cases
  `array-repeat-record-rejected` and `vector-repeat-record-rejected`.
- Added: `core::trunc_u32(x)` (`lib/core.grl`), C's `(u32)x` for a signed value - the low 32 bits, no
  check, so `-1` is `4294967295`. A port of `static_cast<u32>(i64_value)` no longer has to reach for
  `x & 0xffffffff`; `u32(x)` itself is still the checked conversion and still traps on a negative
  value ("negative value converted to an unsigned type"), so a truncation is always written down.
  Cases `core-trunc-u32` and `u32-of-negative-i64-still-traps`.
- **Automatic doors (the pure half) are ported.** `abundance/src/automatic_doors.grl` carries
  `actions/territory/automatic_doors.hpp` and the pure half of `territory_automatic_doors.cpp`
  from `cmake/tx/territory.cmake`, with the two constexpr rules it reads from
  `compound_wall_content.hpp`: `automatable_kind`, `operable_module`, `physical_kind`,
  `automatable_module`, `tier_row`, `display_name`, `leaf_count`, `rated_w`, `kit_cost` (steel,
  copper wire and electronic parts per leaf) and the approach sensor's `open_distance_m` and
  `should_open` (the standing zone, the approach cone and the runway, clamped to the sensor's
  range). `abundance/tests/automatic_doors_test.grl` prints 995 lines that match a reference
  linking the engine's own `territory_automatic_doors.cpp`: every id in the kit's module space,
  the five tiers, the constants and the sensor's edge cases. `project_loads`, `fit_automatic_kit`
  and the action that moves the leaf need the ConstructionGrid, the access registry and the power
  grid, and are a later increment.

- **glibc-exact double `pow`**: `lib/math_glibc` gains `pow`, `e_pow.c`'s log/exp pair over
  `__pow_log_data` and `__exp_data`. Which multiply-adds fuse cannot be read off the source (GCC contracts by
  register pressure, so the same expression fuses in one instantiation and not in another): the sites were read
  from this build's own assembly, and the ones that decide the last bit are glibc's `k > 0` saturation, which
  fuses, against the subnormal reconstruction, which does not and whose zero-sign fix-up reads the `sbits` the
  branch itself mutated. Gated against the host libm on 21,120,542 pairs -- every special value with its
  neighbours, the subnormal and overflow boundaries, and a signed threshold apiece -- with no mismatch, and
  pinned by `math-glibc-pow`. `math::pow` keeps its own formulation: switching it to delegate is a decision for
  the lanes whose parities were taken against it.
- **The procedural placeholder pieces are ported, bit for bit.** `abundance/src/procgen_placeholder.grl`
  carries the kit's own Soup (convex polygons with one face normal and caller-axis UVs, boxes as six
  faces, prisms and cylinders from 2D profiles, n-gon pyramids) and all 21 shapes the dispatcher
  knows. `kit_test.grl` matches `parity/kit.txt`: 1968 values over three size sets and both windings.

- **The developer console is ported.** `abundance/src/dev_console.grl` carries `ab::ui::dev_console`
  of `cmake/tx/dev_console.cmake`: the eleven-verb catalogue with its authorities, dev gating and
  aliases, `find`/`matching`, the line parser (whitespace, `"..."` grouping, `key=value`, the
  unclosed-quote and control-character refusals), the editing operations on UTF-8 with the 511-byte
  bound, history (deduplicated, capped at 100, walking off the newest keeps the typed line), the
  bounded 200-line log, Tab completion of verbs and of an argument through the host's token source,
  and the overlay's layout (the sheet, header, rule, scrolled output, prompt with its caret and the
  footer). `abundance/tests/parity/dev_console.cpp` compiles the engine's file and prints 511
  values; `abundance/tests/dev_console_test.grl` reproduces every one.
- **The HUD's interaction-card copy is ported.** `abundance/src/hud_prompt.grl` carries
  `ab::hud_prompt` of `cmake/tx/hud.cmake`'s ABHUDPromptText.cpp: the aimed factory machine's prompt
  (held input, electrical pole and generator verbs, the panel title, the Alt-E tool turn or held
  output), the wire tool's prompt at a pole (observed reason, or the request verb), and the natural
  harvest target's status line with rubber tapping's resting, early-cut, tapped and fresh states and
  the latex-at-the-cup suffix; its `%.0f` numbers go through the exact fixed-decimal formatter.
  `abundance/tests/parity/hud_prompt.cpp` compiles the engine's file and prints 34 byte-exact
  strings; `abundance/tests/hud_prompt_test.grl` reproduces them.
- **The save now carries the host's own engine section.** `scarab`'s checkpoint gains the 'ABTX'
  half of `ab::tx::store_host_sections`: the committed clock and next engine id from the session,
  encoded by `abundance_tx_sections::encode_engine` at `host_section_schema` 3, and written on the
  reference side by a real `ab::tx::World`. Both halves produce the same 44-byte section (id
  1481916993) and the same checkpoint bytes after the encoder's id sort — 1208 lines. The 'ABTW'
  table envelope is the other half of `store_host_sections` and needs every registered table's
  payload codec (abn_mesh's `tx_tables.grl`, 9 of 65 tables so far), so it is not written yet.
- **BC7 and BC6H encode through the engine's ISPC encoders from Grail.** `abundance/src/bc_ispc.grl`
  binds a two-function C shim (`abundance/tools/bc_ispc_shim.cpp`, built by
  `abundance/tools/build-bc-ispc.mjs`) over `abe::materials::encode_bc7`/`encode_bc6h` and the
  same bc7e/ISPC-texcomp kernels the importer links, instead of porting their mode searches.
  `abundance/tests/bc_ispc_test.grl` encodes the shared fixtures through it and compares every
  block byte with the engine's committed BC7, BC7-sRGB and BC6H blocks (48 reference lines); it is
  skipped by name on a host without Abundance's materials build tree.

- **Methods on every built-in type, and integers have Rust's everyday ones.** Every program now gets
  `lib/scalar.grl` beside `core`: each integer type has `min`, `max`, `clamp`, `pow`, `abs`/`signum`
  (signed), `checked_add`/`_sub`/`_mul`/`_div` (`None` on overflow), `saturating_add`/`_sub`,
  `wrapping_add`/`_sub`/`_mul`, `count_ones`, `leading_zeros`, `trailing_zeros` and `to_string`;
  `char` gains `to_digit`, `is_digit`, the `is_ascii_*` family, `to_ascii_uppercase`/`_lowercase`,
  `eq_ignore_ascii_case`, `is_control` and `to_string`; floats have `x.to_bits()` and
  `f64::from_bits(b)` / `f32::from_bits(b)`. `use math;` gives `f64` and `f32` their functions as
  methods - `x.sin()`, `y.atan2(x)`, `x.powi(3)`, `x.hypot(y)`, `x.fmod(y)` and the rest - and the free
  `math::sin`... forms are gone, as are `math::sqrt`/`abs`/`floor`/`ceil`/`round` (the built-in
  methods) and `strings::from_u64`/`from_i64` (`x.to_string()`). The compiler lets a
  standard-library impl give methods to any built-in receiver (every integer, `char`, `*T`, `T?`,
  tuples, `Mutex<T>`; `impl u64` used to be refused), refuses one that would shadow a built-in
  method, and calls a scalar's associated function through the type's name. **Breaking:** an
  inherent impl on a built-in type is now the standard library's alone; a program writes an
  interface instead (`impl Twice for u64`), whose methods on a built-in receiver resolve only where
  the interface is in scope - declared in the module, or its module named in a `use` line - with an
  ambiguity error when two such interfaces define the name.
- **Faster `sort` in both builds: a merge loop's bounds checks and header loads leave the loop.**
  Release (`--release --overflow=wrap`) `sort` runs 4.53 G instructions instead of 6.94 G (C: 4.26 G)
  and 0.885 s of CPU time against C's 0.793 s (1.12x; it was 1.30x), Rust 0.836, Go 0.828 and C++
  0.503 (std::merge, branch-free) in the same run; development builds run 9.47 G instead of 11.21 G
  and 1.010 s against Go's 0.828 (1.22x; it was 1.43x). (1) The prover reads
  short-circuit operators: the left operand of `&&` holds while its right operand runs, and the
  negation of a single comparison on the left of `||` does too, so `(i < mid) && ((j >= hi) || (v[i]
  <= v[j]))` proves `v[i]` (`i < mid`, `mid <= n`) and `v[j]` (`j < hi`); a right operand that calls,
  takes a mutable loan or holds a block gets nothing. An `if` whose condition cannot be read whole
  (an `||` or a `!` in it) still states each `&&` conjunct it can read in its block, so the arm's
  `tmp[k] = v[i]` is proved too; its `else` gains nothing from a partial read. (2) The LLVM lifter
  uses the front end's loop-stability fact (FACT_LOOP_STABLE, until now read only by the native
  optimiser): at the head of such a loop the sequence's `data` and `len` are read once, with the
  header tag, and every accessor inside the loop uses them, when the head dominates the loop's lines
  (no jump from outside them names a label inside). The accessors' own `data` loads sat under a
  branch behind an `inttoptr` that LLVM can never prove safe to hoist, so both vectors' data
  pointers were re-read for every element. The merge loop is now the shape C's is: `v[i]` loaded
  once, ahead of the `j >= hi` test, both data pointers in registers, and one bounds check left (the
  `else` arm's `v[j]`, which needs the merge invariant; Rust keeps the same one). Also `json` runs
  4.3% fewer release instructions and `strings` 0.8% fewer; no other benchmark changes.

- **One form for named and anonymous functions.** A function literal is a named function with the
  name dropped: `fn(a: u64) -> u64 { a * 2 }` is a closure, usable wherever one is (an argument, a
  binding, a returned value, a body's tail), capturing by the closure rules. `|params| body` stays
  as its abbreviation, with the same type; parameter and result types may be left out of either
  where the call fixes them (`v.map(fn(x) { x * 2 })`, `(fn(x) { x + 1 })(41)`). The `fn` form's
  body is always a block. Inside a body, `fn name(params) -> R { body }` declares a local function -
  that literal bound to `name` - which may capture and may call itself; a recursive one writes its
  result type (refused otherwise, with a help line), may not write what it captured, and a local
  function takes no type or lifetime parameters. Top-level functions are unchanged. A closure or
  literal that captures nothing now converts to a function pointer `fn(T) -> R` where one is
  expected (it used to be refused); one that captures is refused with the captures named and
  `Fn(T) -> R` suggested as the type to take. Assigning a different closure to a binding that holds
  a closure as its own type (`mut h = |x: u64| x * 2; h = |x: u64| x * 3;`) is now refused - it used
  to store the new closure and keep calling the old one; `mut h: Fn(u64) -> u64 = ..` holds either.
  `grail fmt` lays out the new forms and writes a literal's final `return x;` as its tail. The book
  explains the one form, local functions and when to take `Fn(..)` rather than `fn(..)`
  (*Closures*, *Functions and recursion*, the Rust cheatsheet).

- **`*p` reads and writes through raw pointers.** Inside `unsafe`, `*p` is `p.read()` and `*p = v` is
  `p.write(v)` (it needs a `*mut T`); `*p += v` and the other compound assignments read, combine and
  write, and `**pp` / `**pp = v` go through a pointer to a pointer. The contract is `read`/`write`'s:
  reading an owned value duplicates ownership, and writing moves `v` in without dropping the old
  value. Outside `unsafe` both are refused exactly as `p.read()` and `p.write(v)` are, and the method
  forms stay. `*p = v` types `v` as the pointee, as `*r = v` does (a literal takes the pointee's
  width, a mismatch is refused); `p.write(v)` keeps storing its operand as it is. `grail fmt` keeps
  prefix `**` and `&&` and a `*` after `mut` together (`**r`, `&&u64`, `*mut *mut T`) instead of
  spacing them as binary operators. Book: the cheatsheet row and the raw-pointer section use `*p`.
- **Implicit returns: a block's last expression, written without `;`, is its value** (Rust's rule).
  `fn f(a: u64) -> u64 { a }` returns `a`, compiled exactly as `return a;` is (the value moves out,
  the body's locals drop). It holds for closure blocks (`|x: u64| { y := x * 2; y + 1 }`, whose
  result type the tail now gives when nothing else does), for `if`/`match` arms used as values,
  which may now hold statements before their value (`if c { t := f(); t + 1 } else { 0 }`), and for
  a plain block expression (`area := { w := 3; w * w };`, also `unsafe { ...; v }`). A final
  `if`/`match`/`{ }` in a body returns from each arm, so `if c { &p.x } else { &q.y }` ends a
  function returning a reference, and `if let` works there too. `return` stays valid everywhere.
  Refused with a diagnostic: a final `if` without `else` in a function that returns a value; a
  body that can end without a value (now naming the type it owes, and pointing at the `;` to remove
  when the last statement is `expr;` of that type); a non-unit tail in a unit body or in a
  statement block (`while ... { ...; i }`), with the help to end it with `;`. `grail fmt` writes a
  function's or closure's final `return x;` as `x` (early returns, `return;`, `return ();` and a
  returned `if`/`match`/block stay), and lays out a brace that holds statements as a block wherever
  it appears (a closure in an argument, an `if` arm). The book shows the tail form
  (*Functions and recursion*, *Branches and loops*, the Rust cheatsheet) and its examples use it.

- **Testing an optional against `None` narrows it.** Where `a != None` (or the `else` of
  `a == None`, or the rest of a block after `if a == None { return ...; }`) proves it present, `a` is
  its value, with no unwrapping: `if target == None { return 0; } return target.hp;`. It applies to
  a binding that is not `mut` holding an optional of a value that owns nothing (numbers, bools,
  references); the narrowed name carries the optional's borrows, and the optional is left as it was.
  An owned optional is still taken apart with `if let Some(s) = s`.
- **Block comments, and they nest.** `/* ... */` may span lines or sit inside one, and each `/*`
  inside a block comment needs its own `*/`, so code that already holds a comment can be commented
  out whole. An unclosed one is reported at its opening `/*`. `grail fmt` keeps block comments where
  they were written (inline or on their own lines); `grail doc`, the book's highlighter and the VS
  Code grammar know them too.
- **A loot site's life is ported.** `abundance/src/site_life.grl` carries `loot_sites/site_life.hpp`
  and `.cpp` from `cmake/tx/loot_sites.cmake`: the tuning with its per-field ranges and the
  cross-field consistency rules, the file's own draw (`mix`, the seeded `unit`, `exponential` and
  the per-decision `key`), `contest` (distinct players in the window, nearby owners, capped combat,
  `1 - exp(-raw/scale)`), `restock_interval_s`, `farm_locked`, the visit/combat records with their
  coalescing and pruning, the solo-looter streak, `plan_refill` (share and fill draws per kind, the
  partial Fisher-Yates over the slots, sorted picks, the streak's fill factor and tier drop),
  `next_event`/`apply_event` (resupply, retake or move-in after a clearing, the abandoned party's
  move-in/stash/pass-by, derelict salvage), `note_cleared`, `crew_start`, `unwatched` and
  `occupancy_decay`. `abundance/tests/site_life_test.grl` prints 334 lines that match a reference
  linking the engine's own `site_life.cpp` — the 31 tuning fields are driven through the engine's
  JSON parser, so its ranges, consistency rules and wording are the oracle.

- **The file-system primitives Abundance's content gc/heal need exist in the os layer.** `stat` now
  reports the link count (`fs::Metadata::nlink`), `host::flock(fd, operation)` is the advisory lock
  (LOCK_SH/LOCK_EX/LOCK_NB/LOCK_UN; 73 on x86-64 and 32 on the generic table), and
  `host::alive(pid)` answers exists / gone / exists-but-unsignallable; `fs` wraps both as
  `File::lock`/`unlock` and `fs::alive`. The abundance suite exercises them deterministically
  (`fs_primitives_test.grl`).
- **Abundance: the mesa planner's ranked keep-apart selection is now gated on a multi-region
  world.** The mesa fixture is a 12 km plain of bedded rock with four separated basins and one
  mediocre corner basin. `mesa.multi` keeps four regions while rejecting candidates for separation
  and stopping the ranked loop on a score below the second-region threshold (0.6193); the two runs
  beside it show each rule biting on its own — with the threshold off the same world yields seven
  regions, and forced selection at the same footprint yields six — so the ranking and the separation
  rule can no longer silently differ. The builder is gated twice: as the engine runs it (the washes
  carve the landform, no cell reaches the cap) and with the wash thresholds out of reach (the tops
  reach the caprock, 74 cap cells), which exercises the cap branch too. 36 of 36 lines.

- **The terrain page pool's bounds and cache-invalidation rules are ported.** `abundance/src/
  render_policy_page_bounds.grl` carries `terrain_gpu/page_policy.hpp`: per-quadrant page bounds and
  their range over a quadrant mask, the world envelope a page publishes until its generation pass
  measures it (with the overshoot that says the envelope is wrong), the 8 m outward quantisation that
  keeps culling stable, a drawn node's culling range (morph parent, the measured max |own - parent|,
  edge-snap targets and fade sources, the skirt and the canopy lift), the shadow invalidation
  threshold with its morph height-error model and the state that decides it, and the quantised
  ray-tracing camera a level's BLAS refits follow. With the helpers it reads from `tile_key.hpp` and
  `node_binding.hpp` (tile/cell size, parent, morph band, skirt). 206 reference lines. Also records
  the terrain server boundary in the README: its demand order is not gated, because it is not
  observable without a client-stream test hook, and its key math is private/static.
- Added: `^=` is a compound assignment, like `+=` and the rest: `x ^= 3` in a local, a record field
  (`a.n ^= 15`) and an indexed element (`v[i] ^= 3`), at the target's own integer width. It was
  "expected `=`" - the lexer's multibyte table had no `^=` token (kind 275) - and it is still refused
  on floats ("operator not defined for floats"), as the other compound forms are. Cases
  `compound-xor-assignment` and `compound-xor-assignment-on-f64-rejected`.
- **The server-side yield maps and the watershed query are ported, bit for bit.**
  `abundance/src/worldgen_yields.grl` carries `generate_server_yields` (the secret fingerprint and
  the four grade/inventory rasters), `sample_yield` (a cell's secret grade times the subsurface
  probe's indicators) and `simulate_water_diversion` (captured discharge and power, then the walk
  down the D8 receiver with the pm exp distance decay). `yields_test.grl` matches
  `parity/yields.txt`: 585 values over three worlds, three secrets, three depths and three
  diversion fractions. The ABFE fixture moves to version 3, carrying the D8 receiver the walk reads.
- **The platform window parity covers the gamepad's hotplug edges.** Two cases join
  `tests/parity/platform_window.cpp` and `tests/platform_window_test.grl`: a `GAMEPAD_REMOVED` for an
  instance the window does not hold (window.cpp's handler compares the event's id with the pad it
  has, so the open pad and its held button must survive), and a second virtual pad arriving after the
  first is detached (the `GAMEPAD_ADDED` reopens it, and the sampling reads the new pad's axis -
  then it is gone again and the axis reads zero). 100/100 lines match, up from 96. The shim gains
  `gr_sdl_push_gamepad_removed`, which names the instance a removal event is about.

- **`lib-clipper2` covers the offset branches the owner fixtures could not reach.** The first 52
  cases exercised every join and end type on well-behaved geometry, but six branches inside them
  stayed dark: the miter join's fall-back to a square join once the corner exceeds the miter limit,
  the `miter_limit <= 1` branch that uses the C++'s `temp_lim = 2`, the two-point path whose
  `EndType::Joined` becomes a square (or round) end, a 180-degree reversal where the join sees
  `cos_a` near -1, and a negative delta on an open path (where the engine takes `abs` for every
  non-polygon end) and on a closed polygon with bevel joins. Seven fixtures now pin those and match
  the vendored C++ vertex for vertex; the case is 59.

- Added: `Option` has `unwrap()` (`lib/result.grl`), on the concise `T?` and the named spelling alike:
  the value, or the same trap `x!` raises on `None` - check kind `unwrap`, so a `--report-checks`
  build counts it where it stands. Only `unwrap_or` and the free `core.unwrap_option` function existed,
  so a ported line like `v.get(k).unwrap()` had to be rewritten. Cases `option-unwrap-method` and
  `option-unwrap-on-none-traps`.
- **Job bodies take the scheduler by reference.** `submit`, `submit_deps`, `post` and
  `executor_submit` take `Fn<Share, Owned>((&JobScheduler), u64, u64) -> u64`, so a body asks
  `job_cancelled`, `job_preempt_requested` and `job_yield` through the scheduler it is lent. The
  `rc::Arc` handle the bodies took while a struct field's reference parameter was refused is gone.
- **The player character's decision rules are ported (first group).** `abundance/src/character_rules.grl`
  carries cmake/tx/character's header-only rules: interaction targeting, hit zones for bone names and
  capsules, the dig hold's refusal/end/still facts and swing schedule, the hotbar selection intent with
  the deferred primary press, and the tool-cache offer handshake. 140 values match a reference
  compiling the five headers at the pin.
- **The terrain streaming layer's demand accounting is ported.** `abundance/src/render_policy_terrain.grl`
  carries `abundance/terrain_stream`'s budgets (one generator product, samples per field-build turn),
  `stage_v3.hpp` with its implementation (which drainage level and field-raster resolution a page of
  a given LOD level reads), `gpu_kernel_schedule.hpp` (the catch-up budget's still-loading
  predicate: a short complete radius or a near ring short of full depth), `lod_camera_hold.hpp` (the
  LOD camera's stationary hysteresis, so a still player re-uploads nothing) and `input_coverage.hpp`'s
  two stand-ins with the page-ready rule they share. 262 reference lines. The page pool's own
  bookkeeping (`page_book.hpp`, `node_set.hpp`) and the residency manager's selection are their own
  increments.
- **The render graph plan now carries what the RHI executor asked for.** `Dispatch` names the
  pipeline bound when the group was issued (`Dispatch.pipeline`, a caller-defined id the executor maps
  to its own object; `abundance_render_graph::bind(g, pass, id)` reads like the engine's pass body),
  and `Pass.pipeline` carries the last bind even when nothing is dispatched; `CreateInfo` is keyed by
  resource index and stays per placed resource; each colour attachment carries its `mip` and `aspect`;
  and `submit_waits(plan, segment)` applies the empty-submit rule, dropping waits naming a queue with
  no segment this frame (`device_check().dropped_waits` counts them). The parity reference captures
  vkCmdBindPipeline before each vkCmdDispatch and resolves create names back to resource indices, so
  all four are gated: 3004 lines match.
- **BC4/BC5 decode joins the ported encoder.** `lib/bc_encode.grl` gains `decode_bc4`/`decode_bc5`
  (rgbcx unpack: the block value table plus 3-bit selectors, texels outside the extent zero, BC4
  replicated into r/g/b, BC5 keeping b zero). `abundance/tests/bc_encode_test.grl` decodes the
  engine's own committed block bytes and compares the RGBA8 texels with
  `abe::materials::decode_bc4`/`decode_bc5` on the same blocks — 64 reference lines in all, both
  directions gated on the same eight fixtures.

- **The field HUD's compass is ported, byte for byte against the engine.** `abundance/src/hud_compass.grl`
  carries `ab::hud_compass` of `cmake/tx/hud.cmake` (Public/abundance/hud/hud_compass.hpp and
  Private/hud_compass.cpp): `build_view` (the lettered heading strip with its five-degree ticks and
  end fade, the heading readout, the wind marker and its text, downed-player flare markers and the
  security cameras' intruder marks, each distance string translated), the shared marker geometry
  from `downed_flare.cpp`, and `layout` (the faded backdrop, letters, marker pills, tick strokes,
  rule, caret, diamonds and squares, wind arrow and the info line, all as one mesh plus the text
  boxes the engine draws). The engine's process-wide locale and catalog are host glue, so the text
  helpers take the catalog and the language; a missing id falls back to its English pattern. Two
  details are noted in the module: the C++'s `m.tri(m.add(a), m.add(b), m.add(c))` calls GCC
  evaluates right to left, so the vertices enter the stream as c, b, a; and lib/math's double `sin`
  is 1 ulp below glibc's on some arguments (reported - glibc's is correctly rounded), so the flow
  direction is computed with a double-double Taylor sine/cosine of the same accuracy.
  `abundance/tests/parity/hud_compass.cpp` compiles the engine's hud_compass.cpp (with
  downed_flare.cpp and localization.cpp) and prints 2559 values over eight view fixtures and five
  layout styles; `abundance/tests/hud_compass_test.grl` reproduces every one.
- **Content QA runs in Grail over a material package.** `abundance/src/content_qa.grl` ports
  `engine/materials/content_qa/content_check.cpp`'s texture side: the classification and its albedo/roughness
  envelopes, the `.abmat` reader, the texture statistics (the resident tail mip's colour, luminance percentiles, HSV,
  opacity coverage, a normal map's spread and integrability, ORM means) and the findings with the engine's wording and
  impact weights - `asset.unreadable`, `material.fallback`, `texture.semantic`, `normal.flat`, `normal.bias`,
  `normal.inverted_green`, `roughness.range`, `roughness.flat`, `metal.natural`, `licence.missing`, `albedo.range`,
  `albedo.highlights`, `albedo.neon` and `albedo.hue`. `abundance/src/bc_decode.grl` decodes BC4 and BC5 for it.
  `abundance/tests/qa_test.grl` matches all 44 lines the engine's own checker prints over nine packages written by
  `abundance/tests/parity/qa.cpp`. BC7/BC6H maps report `no CPU decoder`, and the mesh, material-set and licence-scan
  checks remain in the C++ checker.
- **The multiplayer abuse gate is ported** (`abundance/src/multiplayer_abuse.grl`): the
  transport-neutral check every client intent passes before its owning authority sees it - the
  server-owned session frame, the rate window that charges every attempt, the command-sequence and
  16-entry nonce replay windows that only a downstream commit consumes, every limit with its hard
  maximum, the outright refusal of any client claim of authority over an outcome, the lifecycle
  (disconnect, death, session rotation, rebirth) that makes a pending ticket stale, and the client
  projection that has no member for secret state. Gated by `tests/parity/multiplayer_abuse.cpp`
  compiling the engine's own `multiplayer_abuse_validation.cpp`: 115 reference lines, all matched
  by `abundance/tests/multiplayer_abuse_test.grl`.

- **The terrain chunk wire format's brick body and frame are ported**
  (`abundance/src/world_chunk_wire.grl`): the PackBits coder, the varint palette count, one- and
  two-byte cell indices, the int8 densities with their reserved `-128`, the `WorldBrick::from_cells`
  format rules (density clamped to the air floor, saturated-air substitution, air never solid, the
  uniform rule), and the chunk frame around them - version/flags, zigzag key, base identity,
  revision, brick records with their repeat runs, and the placed-cell list. Gated by
  `tests/parity/world_chunk_codec.cpp`, which compiles the engine's own `world_chunk_codec.cpp`
  and `world_chunk.cpp` and builds every fixture through `WorldBrick::from_cells`: 119 reference
  lines (eight brick fixtures with byte hashes and cell digests, five brick refusals, four chunk
  frames with re-encode identity, three frame refusals), matched by
  `abundance/tests/world_chunk_codec_test.grl`. The canonical-shape section, the server layers and
  `voxel/world_voxel_save` are the next increment.

- **`v.iter()` is every vector's, view's and slice's own method, with no `use` line.** It borrows
  `v` and yields `&T`, as Rust's `iter()` does, so `v` is still usable afterwards and stays borrowed
  while the chain or an item from it lives (`iter::of(v)` and `v.into_iter()` remain the consuming
  form). The chain is the typed one, now with `map`, `filter`, `take`, `enumerate`, `fold`,
  `collect`, `count`, `any`, `all` and `find`: `v.iter().filter(|n| **n > 4).map(|n| *n * 2).collect()`.
  The compiler brings in `iter` for a source that calls `.iter(`, and the per-module build orders it
  first. Fixed on the way: `filter` straight over reference items (its fold and `next` were refused,
  and an item it handed out had no tracked source), a generic record holding a `&[T]` built in a
  generic function (a compiler crash), a slice copied out of a record field and looped over (it read
  as empty: the copy's slot was written before its words), and a closure calling a captured `FnMut`
  is itself `FnMut`. The cheatsheet shows `fn area(&self)`, `pool::split_mut(&mut data, n, f)` and one
  `v.iter().filter(..).collect()` row.
- **Library operations on an obvious receiver are methods.** `rc::downgrade(&r)` is `r.downgrade()`;
  an `arena::Arena<T>` has `a.insert(x)`, `a.get(&k)`, `a.get_mut(&k)`, `a.remove(&k)`, `a.len()` and
  `a.is_empty()`; a `thread::Thread<R>` has `t.join()`, `t.try_join()` and `t.detach()`; a
  `hash::Hasher` has `h.write_num(x)`, `h.write_byte(b)`, `h.write_bytes(s)` and `h.finish()` (and
  `@derive(Hash)` emits them). pool's data-parallel forms are rayon-named methods on the data:
  `v.par_map(f)` (was `pool::map`), `v.into_par_chunks(grain, f)` (`pool::split`), and on a slice or a
  whole vector `d.par_chunks_mut(grain, f)` (`pool::split_mut(&mut d[0: len], ..)`),
  `d.par_chunks_mut_at(grain, f)` (`pool::chunks_mut_at`) and `d.par_chunks_reduce(grain, zero, leaf,
  merge)` (`pool::reduce_chunks`); `pool::run`/`range`/`reduce`/`zip2..4`/`spawn`/`wait`/`join` stay
  functions. The replaced free functions are deleted, as are `rc::arc_share`, `collections::push`/
  `pop`/`get`/`get_mut`, `hashmap::map_contains`/`map_remove`/`map_entry`/`value_at_mut` and
  `strings::encode_utf8` (`out.push_char(c)`); the hashmap free functions the compiler lowers map
  syntax to stay, and programs call `m.insert(k, v)`, `m.get(&k)`, `m.len()`. `Arena::get_mut` now ties
  its result to the arena's borrow, so writing through it compiles.
- **`v.contains(&x)` works for every element type with `hash::Equal`** (with `use vecs;`), on vectors
  and slices: `names.contains(&name)`. Integer and bool vectors keep the compiler's own `contains`, which
  now also takes `&x` as well as the value; `vecs::contains(&v, &x)` is gone. Without `use vecs;` the
  refusal names the module, and an element type without `hash::Equal` gets the unmet bound.
- **`s.chars()` is a lazy iterator** (`iter::Iter<char>`, Rust's `str::chars`), from `use strings;`:
  `s.chars().count()`, `s.chars().collect()` for the `char[]` the compiler's eager `.chars()` used to
  return, `for c in s.chars()`. `strings::chars(&s)` and the built-in eager version are gone; a call
  without the import says to add `use strings;`.
- **A vector reaches the impls of `[T]`.** When `T[]` has no method of a name, `v.m(..)` calls the
  `impl<T> [T]` one with the slice over the whole vector (an exclusive slice for `&mut self`, which needs
  a `mut` binding), as Rust's `Vec` derefs to a slice.
- **A development build carries debug information by default.** `grail build` (and `grail run`,
  `grail test`) now write line tables and function ranges, as `go build`, Zig Debug and cargo's dev
  profile do, with the optimiser still on: DWARF (`.debug_line`, a compile unit per object with its
  subprograms) on Linux x86-64, AArch64 and RISC-V, and CodeView linked into a PDB on Windows
  x86-64. The rows are derived after optimisation from the statement markers the runtime-error table
  is built from (`native.grl` site_table), so they follow code the optimiser moved, a function's
  prologue gets its declaration line, and code the optimiser inlined keeps the caller's statement:
  no row names a line of a function the code is not in. Because the rows come from the final text,
  the build store, the per-function cache, parallel body workers and assembler units are untouched
  and the output is deterministic per unit (pinned by `tools/test-debug-lines.mjs`: a store rebuild
  and an edit-and-revert give the same image). Each object's compile unit now names its own line
  table (`DW_AT_stmt_list` against `.debug_line`), which a program linked from several objects
  needs. Variables are not described yet in this build (`--debug` describes them). The generated
  code is unchanged; on the 26,000-line compile benchmark program the cost is within noise cold
  (22.9G against 22.8-23.3G user instructions), +5.6% on an edit's rebuild (5.45G against 5.16G),
  and the binary grows 8.3% (2.54 to 2.75 MB). `--no-debug-info` gives the old build (it is part of
  the store's key). `--debug` still means unoptimised, for stepping, with typed variables, and is
  still refused on macOS and Windows AArch64, where the default build silently has no debug
  information; `--release` has none, like cargo's release profile. A build without statement
  markers (`--no-error-sites`, `--split`) has no line tables either. The `--debug` refusal now names
  the targets it is implemented for (Linux x86-64, AArch64, RISC-V and Windows x86-64).

- **Comparisons see through references to plain values.** `==`, `!=`, `<`, `<=`, `>` and `>=` accept
  an operand that is a reference, at any depth (`&T`, `&&T`, `&mut T`), to an integer, float, bool or
  char and compare the value behind it, on either side: `iter::of(v).filter(|n| n > 4)`, `4 < n`,
  `a == b` with two `&u64`. Rust needs `**n` or `|&n|` there. Arithmetic does not read through a
  reference: `n + 1` stays a type mismatch, now with a help line naming `*n`. Records and vectors
  still compare as values only.
- **The Performance chapter reports its numbers plainly.** The rebuild with nothing changed is no
  longer measured or charted: on a one-file project every tool answers it in milliseconds, so it
  timed process start-up, and its ratio (about 44x) led the summary chart. The charts state a ratio
  and its unit (Grail's figure over the fastest rival's: CPU time, wall time or instructions) instead
  of "faster", "slower" or "met"; the summary's axis spans its data. The languages overview averages
  each panel only over the rows every language in it was measured on, and names the rows it leaves
  out (the scheduler's join on a worker, which has no Grail figure). The chapter states its four
  targets as targets, with where each stands on the commit charted - including where Grail is behind
  (development builds behind Go's, the scheduler behind oneTBB) - and a section on the limits of the
  numbers: one machine, twins written by the project, no confidence intervals, instructions are not
  time. Two wrong statements are corrected: the development build does not beat Zig Debug on every
  program (Zig is ahead on two), and it ranges from 0.67x to 2.87x Go's time, not 1.06x to 1.78x.
- **The languages overview sums up the whole Performance chapter.** Besides release and development
  run time, it has a compile-speed panel (every program and scenario of `bench/results/compile.json`,
  by user-space instructions) and a scheduler panel (`bench/results/sched-rivals.json`'s wall times:
  Grail's release build against rayon for Rust and oneTBB for C++, the importer's rounds inverted, as
  more is better there), all four on the same 1×-based logarithmic scale. Each panel names its file,
  its figure and the languages it has no bar for.
- **Compile speed measures C and C++.** `tools/compile-rivals.mjs` has `c` and `cpp` columns:
  hello world, the generated N-record programs and the engine twins (`bench/NAME.c`,
  `bench/rivals/NAME.cpp`), each one translation unit with a one-target Makefile run by `make`. A check
  is `clang -fsyntax-only` (`clang++ -std=c++20`), a build `-O0 -g` linked with `-fuse-ld=lld`; an
  edit recompiles the unit, and a rebuild with nothing changed is make finding it up to date. Grail's
  ratio in the compile tables is now to the fastest of all five.
- **The book's sidebar drops its "Find a topic" subtitle;** the search box (labelled for screen readers) sits under the title.
- **The languages overview chart reads plainly.** Its bars start at 1× (the fastest language's time)
  on one logarithmic scale shared by the release and development groups, each group lists the
  fastest first, the values are written as multiples (1.17×) with how often the language was the
  fastest beside them, and the heading says what is measured: how long each language takes against
  the fastest on each program, shorter being better.
- **The book's charts have a full-screen button.** Every chart in the Performance chapter has a
  button in its corner that shows that chart alone, scaled to the screen; the button or Esc leaves.
  Browsers without element full screen (an iPhone) get no button. The languages overview no longer
  reserves a wide empty margin for notes it does not draw, so it fills the column.
- Fixed: `frame_loop_test.grl`'s submit callback takes the scheduler's `rc::Arc<JobScheduler>` handle; the
  `SchedulerRef` wrapper it still named was deleted with the scheduler's production-surface landing, so
  `--only=frame_loop` failed to compile. The frame loop's digests are unchanged.
- **BC7 block decode is ported, gated on the engine's own decoder.** `lib/bc7_decode.grl` carries
  `bc7decomp::unpack_bc7` (bc7enc_rdo b9438627 — the `bc7decomp.cpp` that
  `engine/materials/CMakeLists.txt` builds as `abe_bc7_decode` and `material_registry.cpp` calls for
  the terrain palette's per-cell means and its per-block scan): the four integer-only unpack paths
  (three-subset modes 0/2, two-subset modes 1/3/7, dual-plane modes 4/5 with component rotation and
  mode 4's index mode, and mode 6's bit field), the anchor indices' implicit most-significant bits,
  and the engine's interpolation. The decode tables are the engine's, not transcribed:
  `abundance/tools/dump_bc7_tables.py` writes them from `bc7decomp.cpp` as packed hex into the
  module, and `abundance/tests/parity/bc7decode.cpp` compiles that file unmodified to produce the
  corpus. The 457-block corpus in `tests/lib/bc7decode` is the committed bc7e payloads of the
  encoder fixtures (the modes bc7e chooses on them: 0, 1, 2, 4, 5 and 6) plus hand-built blocks
  sweeping every subset partition of modes 0/1/2/3/7, every component rotation of modes 4/5, mode
  4's index mode, mode 6's selectors and an invalid mode tag, alpha modes included. The port
  reproduces all 64 RGBA8 bytes of every block; `bc7decode.txt` and the `lib-bc7decode` native case
  pin it, and the engine's SSE2 and scalar paths agree byte for byte on the whole corpus. BC7 and
  BC6H *encode* remain unported (bc7e's and texcomp's ISPC mode search).

- **The shader pipeline takes `ui/`, and with it every area of the inventory.** `canvas.vs`/`canvas.ps`
  (10.8 KB) at pin `ca1f1bc05b`: the pipeline now carries 180 entries and 10.56 MB of SPIR-V across all
  ten areas (core, post, sky, geometry, lighting, water, materials, characters, vfx, ui), with 64 shared
  structs pinned field by field. What remains vendorable-but-absent is only what the engine's CMake
  mirror step reaches, each entry recorded with its blocking include in
  `docs/design/abundance-shaders.md`.

- **The shader pipeline takes `materials/`, 3 of its 9 entries.** `debug_view`, `mean_albedo` and the
  screen-tile builder: 20 KB of SPIR-V at pin `ca1f1bc05b`, the layout pin growing from 61 to 64
  structs. All six `resolve*` passes stay recorded as skipped: a material resolve shades a G-buffer and
  needs the terrain page contract, so materials is the one area that is mostly blocked rather than
  mostly taken.

- **The shader pipeline takes `vfx/`, 12 of its 14 entries.** The blast, dust and glass vertex/pixel
  pairs, both sorts, the dust motion pass, the glass scene copy, surface decals and thermal heat:
  265 KB of SPIR-V at pin `ca1f1bc05b`, the layout pin growing from 54 to 61 structs. The two
  simulation compute passes stay recorded as skipped for the terrain mirror.
- **Abundance: the mesa landform builder is ported and bit-exact.** `src/coherent_mesa.grl` gains
  `build_mesa_landforms`: the per-region window, the rigid set (water, lakes, visible rivers, the
  window edge, rigid classes and extra rigid cells) with its fade, the chamfer distances to the main
  washes, slot washes and rigid ground, the warped disc with rim-growing retreat, the pre-existing
  depressions handed back to the water stage, the pediment (a 15 % quantile of the active heights)
  and the dipping caprock, the landform itself (plateau cap, escarpments retreating from every main
  wash more toward the rim, concave feet, slot canyons cut by the small washes), the isolated spires
  on the outer pediment, the pit-free closing flood, and the Mesa mask share, cap and raise counts.
  `tests/coherent_mesa_test.grl` now also matches Abundance's own `build_mesa_landforms`
  (`-ffp-contract=off`) over the same synthetic world: heights, mask and counts, 21 of 21 lines.
  Not ported yet: the Mesa-style stepped-hills site list and the Mesa mark/biome hooks.
- **The coherent generator's mountain ranges are ported bit for bit.** `abundance/src/
  worldgen_mountains.grl` carries `plan_mountain_ranges` (96-candidate placement scored on edge
  clearance, range separation, keep-out discs and the area budget), `mountain_range_along_strength`,
  `coherent_add_mountain_passes` (one pass per ~2.2 km of crest at the lowest along-strike strength)
  and the Saturday2d82 `rasterize_mountain_plan`; 654 values over four plans match the worldgen
  library, including all six field rasters.

- **`abundance/src/water_geometry.grl`: the water renderer's CPU half, ported from the engine's own
  callers.** `water_geometry.cpp` and `water_volume_split.cpp` compiled unchanged are the reference
  for `buffer_waterway_centerline` (round-join, round-cap buffering of a centreline at the caller's
  millimetre precision), `union_water_raster_cells` (whole cells unioned on the integer grid, holes
  nested), `triangulate_water_region` (earcut over outer plus holes), `water_region_area_m2`,
  `smooth_water_region_for_presentation` (the blended outline re-normalised through Clipper2, with
  its fallbacks), and the tile layer - `clip_water_region_to_rect`,
  `split_water_region_to_budget` (adaptive quadtree subdivision that returns over-budget pieces at
  the depth bound rather than dropping them) and `water_region_vertex_count`. Region order is the
  engine's area-then-first-point `std::sort`, including its permutation for equal keys, so the
  pieces come out in the same order. `abundance/tests/water_geometry_test.grl` prints 14 lines that
  match `parity/water_geometry.cpp`, which compiles both engine sources unmodified against the
  vendored Clipper2 and earcut and hashes every result canonically: 1 meander buffer, 1 hairpin
  buffer, 2 cell-union regions, the triangulations, the smoothed outline, the clipped tile, the two
  subdivision budgets, the vertex count and area, and the four refusal paths. Porting it caught one
  more arithmetic-order bug of the kind these ports keep finding: the ring area accumulated
  `(sum + a) - b` where the C++ evaluates `sum + (a - b)`.
- Fixed: a struct whose closure field is `Fn<.., Owned>` can be moved into a `lock_with` callback again.
  `struct Spec { body: Fn<Share, Owned>((&T), u64) -> u64, deps: u64[] }` was refused with "this value
  holds a borrow its type cannot show": the borrow walk counted every closure type as possibly holding
  a capture, so the reference the closure merely *takes as a parameter* looked like one. An `Owned`
  closure type names whatever it borrows (the rule `owned_walk` and `capture_hides_loan` already use),
  so it - and a record holding one - holds no hidden borrow; a call-scoped `Fn(..)` still may, and the
  `closure-hidden-loan-*` refusals are unchanged. Case
  `closure-owned-field-reference-param-through-lock-with`.
- Fixed: lib/json's duplicate-key path no longer leaks, so a parse with `allow_duplicate_keys` no longer
  aborts in `rt_leak_exit` (exit 134) - the world lane's localization catalog needs the flag, because
  the engine accepts repeated keys with the last value winning. `add_member` replaced the value of a
  duplicate through `exchange(&mut slot.value, member.value)`, which leaves a framed value's storage
  live; a plain store drops the replaced value and the duplicate's own key with the member. Case
  `json-duplicate-key-last-wins-no-leak` (both the scan and the map-index paths were checked).
- Fixed: a closure type nested in `rc::Arc<..>` is the same type wherever it is written. `struct S { b:
  rc::Arc<Fn<Owned>((&T)) -> u64> }` used as a parameter type elsewhere was refused with "type mismatch:
  expected `rc::Arc<Fn<Owned>(&T) -> u64>`, found `rc::Arc<Fn<Owned>(&T) -> u64>`": the closure's
  reference parameter carries the region its spelling was parsed in (a parameter list names one, a
  generic substitution - `s.b.clone()` - drops it), and the comparison relaxed only the direction the
  substitution produces. A closure's reference parameter is a fresh input lifetime on every call, so
  its own life is not part of the contract and the two agree; the referent still is. Cases
  `closure-type-in-arc-unifies-across-positions` and
  `closure-reference-parameter-element-still-typed`.
- **World loot's placement is ported (wild scenes; monument yards are a named boundary).**
  `abundance/src/world_loot_placement.grl` carries `world_loot_sites_in` from
  `world_loot_placement.cpp`: the jittered 160 m lattice with its mixed-axis cell hash, the
  per-biome scene mix and the coastal override, all ten scene builders with their exact draws (the
  engine's right-to-left argument order kept where two draws share a call), the ground fit (four
  corners plus the centre, dry, within the step, no hump or hollow, the lean from the corner
  heights), the footprint radii and overlap test, the 40 m centre clearance, the 24 m query margin
  and the id-sorted, deduplicated answer, with the ground as the host's callback (a scene meeting
  missing ground waits). The site's yaw/pitch/roll/distance are narrowed to f32 like the engine's
  `float` fields. `abundance/tests/world_loot_placement_test.grl` prints 88 lines that match a
  reference calling the engine's own `world_loot_sites_in` over the same synthetic ground. Monument
  yards are not ported: they need `ab::infinite::MonumentSite` and `monument_outside()` from the
  world-model lane, so callers pass no monuments and the module says so.

- **The Abundance procedural impact/predator/pickup synthesiser is ported, sample for sample.**
  `abundance/src/audio_procedural.grl` carries `ABSynthesiseProceduralImpact`,
  `ABSynthesisePredatorVoice` and `ABSynthesisePickupTick` of
  `Private/audio/procedural_synthesis_detail.cpp` (cmake/tx/character.cmake's audio side): the
  engine's FRandomStream LCG and its float construction, the impact's pitch-swept body with the
  low-passed contact crunch, the predator voice's howl and rough pulsed growl (Square of a double
  sine, harmonics through sinf), and the pickup tick's soft thump, inharmonic stone partials or
  brighter metal ring with its click, each peak-normalised and truncated to PCM16 as the C++ casts
  it. The float maths uses lib/math's glibc-exact `sinf` where the engine calls `std::sin` on a
  float and its double kernels elsewhere, with the C++'s float/double widths kept apart.
  `abundance/tests/parity/audio_procedural.cpp` compiles the engine's synthesiser with
  `-ffp-contract=off` and prints 195 values; `abundance/tests/audio_procedural_test.grl`
  reproduces every one - 7 intensities (including out-of-range and NaN) and 2 howl modes across
  three seeds each, four sound classes across three seeds, each compared by sample count, an
  FNV-1a hash over the int16 stream and its first/last/peak samples.
- **The Abundance UI design system and shape tessellator are ported, vertex for vertex.** `abundance/src/
  ui_design.grl` carries `Public/abundance/ui/design_system.hpp`: linear `Rgba` with `srgb`/`mix`/
  `fade`/`visible`, the palette (and its high-contrast variant), the type scale, the 4 px spacing
  grid, corner radii, `ShapeStyle` with its scale, the five elevations and the five grade frames.
  `abundance/src/ui_shape_mesh.grl` carries `ui/shape_mesh.hpp`: `Mesh`/`Rect`, the rounded-rectangle
  outline, `fill_rounded`, `ring` with its vertical fade, `shadow`, `glow`, `shape`, `radial`,
  `quad`, `arc`, `polyline`, `stroke_path` with mitred joins and round caps, `disc` and `bar`.
  The float maths goes through lib/math's glibc-exact `cosf`/`sinf` (a float operand in the C++ is
  the single-precision call), so vertices agree bit for bit. `abundance/tests/parity/ui_shapes.cpp`
  compiles the two headers and prints 360 values; `abundance/tests/ui_shapes_test.grl` reproduces
  every one - palette and grade colours, the elevation surfaces, the type scale, and per-shape
  vertex/index counts with FNV-1a hashes over the whole vertex stream (x, y, r, g, b, a as binary32
  patterns) and the index list, across 60 fixtures including the degenerate ones (invalid rects,
  invisible colours, a zero-length polyline, a hairpin stroke, fractional and out-of-range bar
  values).
- The skip-rebuild cache also writes a shared store (`$GRAIL_BUILD_CACHE`, default
  `~/.cache/grail-builds/<stamp>/<name>`), so twenty worktrees with identical inputs keep one copy of each
  artefact instead of twenty; `/home` filled to 100 % twice under the swarm's disk load. A build that
  cannot copy into the store still succeeds.
- **The world model's save/restore is ported on top of the section layer.** `save_sections` in
  `abundance/src/world_model.grl` builds the engine's `EngineState` from the world (canonical clock
  and registry rows) and stores it as `'ABTX'` plus `'ABTW'` with the same rows under
  `engine.entities`, through `abundance_tx_sections` (the 'ABTX'/'ABTW' section layer another lane
  already ported — not re-ported). `restore` mirrors `Session::restore`: only an empty candidate
  restores, the epoch bumps, the clock and rows come back, and the pawn components are rebuilt
  from their persisted rows (kind from the type id's fnv name, latched input from the version-2
  wire payload); `load_sections` being all-or-nothing means a wrong schema or an undecodable
  payload refuses and leaves the world untouched. `save_refusal` is `request_save`'s admission.
  The replay gates the two sections' bytes and FNVs against the engine's own `ab::tx::encode`
  of `EngineState` and the envelope (1 534 reference lines).

- **The Jolt surface closes with the overlap query.** `gr_jolt_overlap_capsule` is one `CollideShape`
  of the same capsule the cast sweeps, stopped at the first hit: `abundance/src/jolt.grl` now answers
  the core's `overlap` contract (a boolean, with `invalid_request` for a capsule shorter than its own
  caps), and the Jolt parity program grew four overlap cases - the ground, an empty column of air, a
  prop and an invalid capsule - all matching the direct-Jolt reference (381 values now). docs/jolt.md
  records the closure: `engine/physics` holds only `world.cpp` and `physics_module.cpp`, a kinematic
  capsule over terrain chunks, and **the engine has no ragdoll, articulation or vehicle physics** to
  bind. Also: the abundance suite's `--only=NAME` accepts a probe name on its own
  (`--only=jolt_layout`), where it used to fail looking for a test program to match it.
- **The abundance suite's `frame_loop` wiring no longer breaks every other port test.** `frame_loop.grl`
  names `abundance_job_scheduler`, which `portSources` deliberately leaves out (it is the one port
  module with real threads, added only for the tests that ask); `frame_loop.grl` itself was still in
  the glob, so every other test compiled it and failed with `cannot resolve module
  abundance_job_scheduler`. Two lines: `frame_loop.grl` leaves the glob and joins its own test's
  modules. Found while landing the platform OS increment (which no longer touches frame_loop, but its
  tests hit the same glob); `frame_loop_test` still matches its 83 lines.


- **Abundance's file/OS services land on Grail, matching `content_paths.hpp` 35/35 lines.**
  `abundance/src/platform_os.grl` carries the engine core's content paths (`packaged`, `root` including
  the `$HOME/.cache` and `/tmp` fallbacks, `shader_root`, `resolve`) as rules over the environment
  values a caller passes, with thin `env`-reading wrappers, plus `engine.cpp`'s save root
  (`SDL_GetPrefPath` then `saves`) and the monotonic clock. Nothing needed binding: Grail's `env`,
  `fs`, `io` and `time` already carry the services, so the increment is semantics - and the parity
  proves it against the engine's own header, compiled unmodified, over five environment cases
  (`abundance/tests/parity/platform_os.cpp`; `tests/platform_os_test.grl` matches it byte for byte,
  including the save root and the steady-clock invariants). The one shim addition is
  `gr_sdl_pref_path`: SDL allocates the pref path with SDL_malloc and Grail has no CPtr-to-CStr cast,
  so the shim copies the text out and frees the buffer.

- `abundance/PORTING.md` records the evaluation-order trap that cost a byte-identical fill: gcc
  sequences a call's arguments right to left, braced-init lists left to right, and a draw hoisted
  out of its branch changes the stream — with the grep that audits a module for it.
- **Abundance: the mesa country planner is ported and bit-exact.** `src/coherent_mesa.grl` carries
  `plan_mesa_regions` and `mesa_region_weight`: the ~128 m summary grid, the 128 m block means and
  land share, the summary slope, the two-round chamfer distance fields (sea, mountain belt,
  keep-outs), the province suitability, the warmth/dryness/elevation/ruggedness/coast/belt gates and
  the seeded jitter that score every other cell, and the ranked, kept-apart selection that seeds
  each region. `tests/coherent_mesa_test.grl` matches Abundance's own `coherent_mesa.cpp`
  (`-ffp-contract=off`) over a synthetic 8 km sedimentary world in four configurations (natural,
  forced, canyonlands, small footprint): 12 of 12 lines. The builder — the plateau cap, scarp
  retreat from the washes, slot canyons, spires and the stepped-hills coupling — and the mark and
  biome hooks are not ported yet.

- **The shader pipeline takes `characters/`, all 10 entries.** Cluster bounds, skin and cloth
  deformation, tangents, the hair strands/raster/resolve chain and the subsurface
  Burley/resolve/temporal passes, plus the fixture irradiance: 131 KB of SPIR-V at pin
  `ca1f1bc05b`, the layout pin growing from 46 to 54 structs. No character entry reaches the mirror
  trees.
- **The derelict monument layouts' M1 is ported: the builder, the derelict pass and the Farm
  template.** `abundance/src/monument_layout.grl` carries `Private/monuments/monument_layout.cpp`'s
  anonymous-namespace Builder (the site Rng, `LocalPiece`/`Bounds`, `put`, `wall` with its four-cell
  panels and door/window/garage openings, `RoomSpec`/`room`/`slab`, the gabled cottage with its loft,
  `fence`/`fence_ring` with grades and gates, `stairs`, `cache`/`wreck`/`tree`), the derelict pass
  (collapse centres, the per-role base rates, crumbled wall tops, `settle`, `settle_slabs` and
  `rubble`), `finish` (the world transform, the point rotation and `yaw + 90 T0 mod 360`),
  `monument_weathering_rgb`, the cache kind names and `build_farm`. Pieces resolve through a
  committed catalogue table (`tests/parity/monuments_catalog.bin`, magic "ABMN" v1: 266 modules'
  occupied cells and 1280 (kind, tier, turns) rows of module and material ids) that the reference
  dumps from the engine's own `ConstructionCatalog`, so this stage carries no construction domain;
  when `abundance/src/construction_catalog.grl` lands the table becomes its cross-check. 10 118
  reference lines match over eight Farm sites (three at the 1400-piece cap), each piece digested
  field by field with the first six per site printed exactly.

- **The damage domain's placed-object entry points are ported.** `abundance/src/damage_actions.grl`
  carries `actions/damage/placed_damage` (cmake/tx/damage): the book rows, `strike_placed`'s skips,
  refusal wording ("damage.placed_energy") and wreck threshold, `first_placed_hit`'s box slab test and
  the damage fraction. 135 values match a reference that drives the engine's own functions through a
  real `Engine::submit` with a bound `PlacedDamageBook` and `MvpSpatialSnapshot` (the pinned build at
  `~/abundance-pin`); the port takes the book as rows because the kernel binds no domain tables yet.
- **The rock kit's shingle mesh is ported, closing the one gap the earlier landing named.**
  `build_shingle_mesh` (the exponent-shaped sliver, its wave-softened worn faces, two relief octaves,
  the asymmetric taper, bounding-box normalisation and the UV seam duplication) rides
  `lib/math.grl`'s glibc-exact f32 `powf`/`asinf`, so it is bit for bit the engine's. 216 new parity
  values (six variants, both windings); procgen is 576.

- **World loot's deterministic roll is ported.** `abundance/src/world_loot_roll.grl` carries
  `roll_world_loot` from `world_loot_tables.cpp` and the vehicle loot table from
  `item_content/vehicle_parts.hpp`: every weighted table (crate, nailed crate, chest, toolbox,
  ammo crate, drum junk, plastic junk, the eleven context lines, the rare table, the five shipping
  manifests, cabins, cockpit, boot, bed, tractor cab, baggage, helicopter hold and the drone
  parcels), the `Roll` (mix64 of the seed, then mix64(state + 0x9E3779B97F4A7C15) per step, the
  top-53-bit uniform, the weighted pick and the unit range), the `Fill` merge rules (stacking by
  resource and compartment, the refill leanings, the distance-lifted quality and rare chances),
  the manifest selector and the rarity-weighted vehicle-part pool. Every table and id is generated
  from the engine's own source. `abundance/tests/world_loot_roll_test.grl` prints 11 722 lines
  (680 fills, all seventeen kinds) that match a reference calling the engine's own
  `roll_world_loot` exactly. The one place the port first disagreed — the Van's cargo branch —
  was C++ argument evaluation order: `f.picks(table, f.count(..), ..)` draws the count before the
  manifest pick (right-to-left), and the port now keeps that order explicitly.
- **The whole texture importer runs in Grail: source pixels to `.abtex` bytes, identical to the engine's.**
  `abundance/src/texture_build.grl` gains `build_mips` - the Kaiser-windowed sinc filter in linear light, the sRGB
  transfer through `lib/math`'s glibc-exact `sinf`/`powf`, the normal pyramid's 2x2 unnormalised means, alpha
  coverage preservation, the albedo floor and the cut-out background blend - so the port now covers
  `engine/materials/src/texture_build.cpp` end to end up to the file's zstd frames.
  `abundance/tests/texbuild_test.grl` matches all 86 lines of the engine's own `build_mips`/`build_texture`: seven
  fixtures (tiled BC4 under repeat and clamp, a cut-out mask, an sRGB-decoded mask, a random BC4 chain, an untiled
  BC5 normal with green-down, an untiled RGBA16F LUT), each chain built from its source image on both sides, then
  every encoded payload. The mip chains are committed as source images, not chains. Two byte-exactness findings from
  the filter: the 2x2 normal box accumulates in single precision, and the engine rounds a normal's length to `f32`
  before dividing by it (a double length costs 1 ulp at mip 2).

- **The frame loop is wired headless: session, job scheduler and render graph's plan in one
  frame boundary.** `abundance/src/frame_loop.grl` runs a frame as `engine/core/engine.cpp` does —
  the session's boundary commits the authority step, the frame's payload goes to one scheduler job
  that is joined before the frame ends, and the graph declares its passes, compiles (a hit from the
  second frame on) and executes with the plan's cache. `abundance/tests/frame_loop_test.grl` prints
  each frame's session digest and the value the worker computed; the reference
  (`parity/frame_loop.cpp`) drives the engine's own `ab::host::HostCore` and the real
  `ab::terrain_jobs()` with the same 16 frames, and all 83 lines match. The plan's segment/barrier
  counts are asserted in-process rather than compared: the engine's graph needs the mock device that
  `parity/render_graph.cpp` owns, so a byte comparison of the planned counts still needs that mock
  factored into a shared header with the rgraph lane.
- **Abundance: the crags and broken facets pass is ported and bit-exact.** `src/coherent_crags.grl`
  carries `apply_coherent_crags`: the steepest-descent receiver and 3x3-smoothed steepness gates,
  the D8 drainage-area channel test beside the stored discharge, the keep set (channels, lakes, the
  river / canyon / coast / karst / mesa / volcanic marks, authored sand and strata, chalk, the map
  edge, and the guard around existing pits), the belt-rock and sea-cliff gates with their margin
  easing, domain-warped ridged relief at 300/100/30 m, crest teeth, the descent cap and the
  canyon-cursed step limit — so no pit and no flat is made and every original flow path still runs.
  `tests/coherent_crags_test.grl` matches Abundance's own `coherent_crags.cpp` (`-ffp-contract=off`)
  over a synthetic coastal alpine world at 12 m cells in five configurations: the engine's own
  (596 raised, 72 teeth, 0 pits), a strong gain, the original without the step limit, a tight
  descent cap (42 capped) and a small step limit (192 step-limited) — 60 of 60 lines.

- **The shader pipeline takes `water/`, 14 of its 20 entries.** The ocean spectrum, FFT, assemble and
  mip chain, the clipmap and cull passes, caustics, reflection, ripple, the scene copy and the wetness
  passes: 185 KB of SPIR-V at pin `ca1f1bc05b`, the layout pin growing from 37 to 46 structs. Six
  entries stay recorded as skipped for the terrain mirror, including `water_surface.ms` — so water
  contributes no mesh stage to the inventory yet.
- **Job bodies are handed the scheduler as an `rc::Arc` handle.** `submit`, `submit_deps`, `post`
  and `executor_submit` take `Fn<Share, Owned>(rc::Arc<JobScheduler>, u64, u64) -> u64`, so a body
  asks `job_cancelled`, `job_preempt_requested` and `job_yield` through the handle it is given. The
  port's own `SchedulerRef` wrapper type is deleted. A plain `(&JobScheduler)` parameter is still
  blocked by two compiler gaps, both reported.
- Fixed: a compound assignment on an `f64` no longer multiplies by a float literal rounded to `f32`.
  `mut y = 0.0044444444444444444; y *= 2.03;` gave `0.009022222095065646` (bits `4576354578717423552`)
  where `y * 2.03` gives `0.009022222222222221` (bits `4576354578790724327`): the literal was rounded
  to binary32 and widened back. Only an `f32` context rounds a literal from its text now, so the
  compound forms (`*=`, `+=`, ...) agree bit for bit with `y = y * lit`; an `f32` target is unchanged.
  Case `compound-f64-literal-keeps-its-bits`.
- **Abundance port: compute passes, depth attachments and transient buffers execute through the
  render graph.** `rhi_engine_graph` now binds transient buffers at their placements, renders up to
  four colour attachments plus an optional depth attachment from the plan's per-pass state, and
  records a dispatch body against a caller-named compute pipeline and its 128-byte push block (the
  bindless sets are bound at the compute bind point first). A dispatch with no named pipeline is
  refused; the plan's own `Dispatch.pipeline` id replaces the caller table when it lands.
  `rhi_graph_probe` adds a transient buffer (filled from an image, copied back and compared), a depth
  clear pass and a real `cs_6_6` dispatch writing per-thread ids through the bindless table, read
  back exactly and validation-clean. The imgui frame probe destroys its framebuffers and semaphores
  before the device (VUID-vkDestroyDevice-device-05137).
- **The dedicated server's datagram reliability layer is ported** (`abundance/src/net_datagram.grl`):
  `ab::server::DatagramConnection` - which the engine's own header documents as pure logic with no
  sockets - with packet sequence numbers and the wrap-safe newer-than compare plus a 32-bit ack
  history, per-channel message ids, reliable-ordered Control/Terrain delivery with RTT-based
  resend, State fire-and-forget, fragmentation and reassembly, the token-bucket send budget, and
  the receive-buffer accounting that closes the connection on overflow. Gated by
  `tests/parity/net_datagram.cpp` compiling `Private/server/datagram_connection.cpp` and driving a
  scripted timeline with hand-built peer datagrams: 106 reference lines, all matched by
  `abundance/tests/net_datagram_test.grl`. The README records what stays in the engine (sockets,
  libsodium crypto, the anti-cheat wrapper, the chunk codecs, the server loop) and what a Grail
  server needs from the platform layer.

- **The offset engine's trig exactness is measured, not assumed; the sweep it ran found two engine
  bugs.** Grail's `sin`/`cos`/`acos`/`atan2` are not glibc's (over a 24,000-value probe they differ on
  3.0%, 3.3%, ~7% and 28% of inputs), and the Clipper2 arc code calls the doubles. Rather than port
  glibc's table-driven routines, `tests/lib/reference/offset-trig-sweep.sh` proves insensitivity
  directly: it builds the reference twice, the second with every `std::sin/cos/acos/atan2` in
  `clipper.offset.cpp` moved one ulp upward (and a 1e-9 variant), and the two references agree on
  all 600 randomized mixed-precision `InflatePaths` cases, so nothing in the fixture output depends
  on the last trig bit. The Grail port is then checked against the same sweep, which it now passes:
  600 mixed-precision cases and 6,500 caller-shaped ones (precision 3, round joins and ends,
  0.5-10 m half-widths, 0.05-0.5 m arc tolerance, seeds 20261118/7/99/20261231). That sweep found
  two real port bugs, both fixed and pinned as `minima-tie` and `adjacent-repair` fixtures in
  `tests/lib/clipper2`: the "stable" merge sort used for the local minima and trial horizontal
  segments took the right run on ties, inverting `std::stable_sort`'s order for coincident minima
  and equal-x segments; and the adjacent-self-intersection repair copied its new point from the
  wrong successor. `lib-clipper2` is 52 cases.
- **The macro coastline's rasterisers are ported bit for bit.** `rasterize_macro_land_field`
  (Catmull-Rom upsampling of the coarse node grid) and `rasterize_valley_field` (every valley's
  warped distance, arc position, corridor weight, rising floor and broad tilt blended by tilt^4,
  bilinearly upsampled) join worldgen_macro_coast; 816 values - four rasters over twelve plans,
  hashed cell by cell - match the worldgen library.
- Abundance port: `abundance/src/tx_tables.grl` starts the per-table payloads inside the 'ABTW'
  checkpoint envelope with six survival and gathering tables - `survival.life` (u64 character id,
  u64 respawn container), `survival.join` (string digest, u64 account, u64 character),
  `survival.wetness` (u64 character id, u32 life sequence, two f64s), `survival.habitation_water`
  (i32 x, i32 y, i64 owned quanta, f64 remainder), `gathering.harvesting` (one opaque
  `vector<u8>`), `gathering.tree_regrowth` (a vector of u64 seed + f64 remainder, then f64
  last-advanced), `inventory.hotbar_selection` (u64 character, u32 slot, u64 sequence, bool),
  `power.portable_charge` (an `optional` of seven u64s: one tag byte, refused above 1) and
  `world.block_damage` (WorldCell's three i32, u16 damage, u8 face), `gathering.hand_mining` (u64
  character, f64 last strike), `construction.furnishing` (u64 stable id, container, owner, rain lot,
  f64 rain sampled), `construction.cell_tint` (ConstructionCellCoord's three i32, u64 instance,
  u32 rgb), `gathering.wild_crop` (a vector of u64 plant ids) and `gathering.rubber_tap` (u64 tree,
  u32 cuts, nine f64). Record tables are a u32 record count then the records' fields in AB_TX_FIELDS order. Decoding is the field codec's: an object count at most 2^22 and at most one per remaining
  byte, a string a u32 length at most 65536, a `vector<u8>` bounded only by what remains (the
  harvesting book is deliberately not string-capped), exact consumption, and no key-order check
  (only put() sorts). The reference builds the tables through their own put(), saves them with the
  engine's World::encode_tables, prints every field with floats as bits and signed integers in two's
  complement, and replays sixteen mutated payloads through the engine's decode_tables, whose
  "payload does not load (table N name)" wording the port reproduces verbatim;
  `abundance/tests/tx_tables_test.grl` matches all 85 lines and re-encodes each blob byte for byte.

  checkpoint envelope with the survival record tables - `survival.life` (u64 character id, u64
  respawn container), `survival.join` (string digest, u64 account, u64 character) and
  `survival.wetness` (u64 character id, u32 life sequence, two f64s) - each a `RecordTable<T>`
  payload: a u32 record count, then the records' fields in AB_TX_FIELDS order. Decoding is the field
  codec's: an object count at most 2^22 and at most one per remaining byte, a string a u32 length at
  most 65536 and at most what remains, exact consumption, and no key-order check (only put() sorts).
  The reference builds the three tables through their own put(), saves them with the engine's
  World::encode_tables, prints every record field with floats as bits, and replays twelve mutated
  payloads through the engine's decode_tables, whose "payload does not load (table N name)" wording
  the port reproduces verbatim; `abundance/tests/tx_tables_test.grl` matches all 26 lines and
  re-encodes each blob byte for byte.
- **Abundance: the mountain sculpting pass is ported and bit-exact — the first mask solver.** 
  `src/mountain_shape.grl` carries `sculpt_mountains`: relief gain about a low-pass, the coarse and
  fine stream-power incision stages (Braun-Willett, Rho8 jitter, bilinear resampling of the incision),
  crest sharpening, cirques on shaded high slopes, tilted cliff bands, scree aprons, the closing
  Priority-Flood and the MountainCliff / Outcrop / Scree marks with their BareRock / Scree materials.
  With it come the exact kernels it needs: gradient noise with a quintic fade, the rotated fbm and
  ridged multifractals, the thrice-repeated box blur, Felzenszwalb's squared distance transform, and
  a priority queue ordered exactly as `std::priority_queue<pair<double, size_t>, greater>`. 
  `tests/mountain_shape_test.grl` matches Abundance's own `mountain_shape.cpp` (compiled at
  `-ffp-contract=off`) on a synthetic 192x192 alpine world at 8 m cells: heights, all four mask
  channels, and the pass's own counts (28,387 sculpted, 19,171 cliff, 891 scree, 383 outcrop, 0
  cirque, 0 fill, and the max raise/lower). A config-knob bisect shows every stage identical
  (relief, coarse erosion, gully erosion, crest, cirques, cliff bands, scree, fill).

- **World loot's per-fill rules are ported.** `abundance/src/world_loot_rules.grl` carries
  `world_loot_sealed_mask` (each compartment sealed when mix64(site ^ cycle<<32 ^ 0x5EA1<<8 ^
  compartment) as a double in [0,1) falls below the kind's seal chance), `world_loot_work_seconds`
  (opening by hand, or the pry seconds with the power tool's 0.6 multiplier), and
  `world_loot_respawn_seconds` plus the `world_loot_fluid` set, over the ported world_loot type
  table. `abundance/tests/world_loot_rules_test.grl` prints 482 lines that match a reference
  compiling the engine's own `world_loot_tables.cpp`: the sealed masks for every kind over four
  sites and three cycles, every compartment's three opening times, every respawn period and the
  fluid verdicts. The weighted roll tables (`roll_world_loot`) and the placement pass are the next
  increment.

- **The shader pipeline takes `lighting/`, 62 of its 63 entries.** Sun shadows and the VSM contract,
  the radiance cache and its WMMA projection (`rc_sh_wmma`, through DXC's own
  `vk/khr/cooperative_matrix.h`), GI, Fourier opacity maps, the brick BVH, the tiled deferred and
  direct-lighting passes, characters' direct lighting, foliage layers and the AO chain: 2.5 MB of
  SPIR-V at pin `ca1f1bc05b`, the layout pin growing from 23 to 37 structs. `voxel_terrain.cs` stays
  recorded as skipped for the terrain mirror. The layout resolver now reads headers at any depth
  (`lighting/common/abl_pass_common.hlsli` holds the shared push block) and structs another entry
  declares (`direct_lighting_characters.cs` binds `DirectPush` from `direct_lighting.cs`), still
  cross-checked against every block's own `OpMemberDecorate`.
- **The Faraday cage's content is ported.** `abundance/src/faraday_cage.grl` carries
  `item_content/faraday_cage` (cmake/tx/combat.cmake): the Faraday construction material (copper mesh
  on steel plate), its composition, the mesh panel's authored recipe and the piece fill fractions;
  49 values match a reference compiling `Private/item_content/faraday_cage.cpp`. The combat domain's
  tx action layer needs the pinned build's action registry and is the next increment.
- **The construction catalogue is computed and ported, with the shape monument placement
  reads.** `abundance/src/construction_catalog.grl` carries the ConstructionModule record (id,
  kind, dimensions, sorted occupied cells), the material tiers and build modules, and the
  compound-wall piece table — all generated from the engine's own
  `compound_wall_content_before_glass_tiers()` — with `find_module`, `find_tier`,
  `find_material_tier`, `allows_material`, `module_bounds(module, turns)` (the inclusive local
  cell box, computed the way `monument_layout.cpp` does), `occupied_cells_of(module, turns)`
  (rotated and sorted), and `transform_construction_offset` with the engine's exact int64
  arithmetic and int32-overflow refusal. `abundance/tests/construction_catalog_test.grl` prints
  4153 lines that match a reference built from the engine's own content and transform: every
  module's cells and bounds at turns 0 and 1, every tier and build module, every piece, the
  transforms and the lookups. The compound-wall piece→module id namespace and the build
  catalogue's content hash are the next increment.

- The command budget a build step gets (`GRAIL_COMMAND_TIMEOUT`) is 2400 s rather than 900 s: a self-host
  stage on a machine carrying a 25-way swarm took longer than 15 minutes and the land gate read the SIGTERM
  as a failed self-host, blocking a branch whose own tests were byte-identical. A slow compile is not a
  wrong one; the budget only bounds a hang.
- **The geometry runtime's wind deformation is ported.** `abundance/src/render_policy_wind.grl`
  carries `engine/geometry/runtime/wind_deformation.hpp` (a mesh's pivot table condensed into wind
  members, the member extent and axis, the member weights, the displacement bound `max_wind_m`, the
  frond-articulation gate and its bound, and the composed transform a part's skeleton applies -
  `walk_part`, `walk_chain` and `part_rotation`) together with the two kernel functions it calls
  from `abundance/flora/foliage_wind_kernel.ush` (`ab_fwk_pivot_angles`, `ab_fwk_pivot_bend`) and
  the helpers beneath them. 497 reference lines. `render_float.grl` gains `pow_f32`: the correctly
  rounded binary32 `pow` (powf), because a double `pow` narrowed to float double-rounds and
  disagreed with the members' wood-branch compliance at 3.9 m and 13 m. Two ordering traps found by
  the parity test and now documented in the port: float literals in a mixed expression are
  evaluated in binary64 unless they are `f32(...)`, and `compliance *= a * b` multiplies by the
  whole right-hand side, not left to right.
- **Abundance's megaplants_batch extraction cache is ported.** `abundance/src/megaplants_batch.grl`
  reproduces `_file_sig` (a provenance-recorded sha256, else `size:mtime`), `_variant_sig` (archive,
  atlas and traced templates, extractor bytes), the `<species>_<tag>-<sig>` entry name and `_prune`'s
  least-recently-used order to the cap. The suite imports the reference module in a driver that
  instruments `shutil.rmtree` to record the prune order; the port prints the same signatures, entry
  names, prune order, summary and held size. Extraction itself (usd_assembly.py under `usd-core`) is
  the recorded boundary; the port never extracts or deletes.
- **Inventory: the stock authority, the slot authority and the never-blocks overflow rule are
  ported.** `abundance/src/logistics_registry.grl` carries the catalog (sorted, five refusals, its
  FNV content hash, `extends`), the container/lot/crop-genome records with their acceptance rules
  (capacity and handling bounds, form masks, dedicated resources, the `player_work_ids` reserved
  band, the 48-byte UTF-8 name rule), gross usage in the engine's canonical order with its
  1e-9 kg / 1e-12 m3 margins, and every instant stock edit, each on a candidate so a refusal
  leaves the registry byte-identical. `abundance/src/inventory_hotbar.grl` adds the slot
  authority over it: rules and the FRIH1 hash, the intent/slot guards, bind at an exact lot
  revision, quick swap, selection, batched reference refresh, death and the next life, and the
  lot/container revision hashes. `abundance/src/inventory_overflow.grl` is the gameplay rule the
  economy depends on: `deliver_or_drop`/`grant_or_drop` put what fits into the pack (bulk splits
  in whole tenths of a kilogram at the 0.1 kg minimum; packaged items move whole or not at all)
  and drop the rest as one visible pile (custodian 10 770, 100 t, 1 000 m3), so a full inventory
  never refuses a delivery and nothing vanishes. References: 123 lines against the engine's own
  `logistics.cpp` (compiled from source), 81 against `inventory_hotbar.cpp`, and 36 driving the
  engine's real `deliver_or_drop` through a tx World with its own overflow fixture.
- **Abundance's audio playback path lands on Grail over a miniaudio shim, matching the engine's own
  code 57/57 lines.** `abundance/src/platform_audio.grl` carries `engine/ui/audio.cpp`'s playback
  path: the plan `world_sound`/`call`/`blast`/`ringing`/`pod_take` build (gains, pitches, distances,
  the blast's ceiling clamp and attenuation model, the ringing key's endpoint route), `start()`'s
  range culling and camera-relative position, its volume product and start/stop/fade frame
  arithmetic, `place()` for a moved listener, `hearing()`'s 250 Hz-to-20 kHz cutoff curve and the 2%
  reinit hysteresis, and `volumes()`'s clamps; `tools/platform_audio_shim.cpp` runs the miniaudio
  calls those decisions drive, in audio.cpp's order, over the pinned miniaudio 0.11.21 the engine
  vendors (fetched by `tools/build-audio.mjs`, byte-identical to
  `engine/third_party/miniaudio/miniaudio.h`). The gate is the engine's own no-device capture mode:
  `tests/parity/platform_audio.cpp` plays the same six-voice scene through audio.cpp's paths and
  `tests/platform_audio_test.grl` through the port, both at 48 kHz stereo in capture mode, and the
  six 1024-frame pulls match bit for bit - digests, hearing state, listener moves and voice states.
  No sound card, no audio driver, no window.

- **A Grail program that links a shared library by path now gets the dynamic loader.** `lib
  "../third_party/x/liby.so"` produced a NEEDED entry but no PT_INTERP and no libc, because
  `tools/native.mjs`'s `dynamicLinkFlags` only switched to a dynamic image for `-lNAME` inputs; the
  first call into such a library landed on an unrelocated PLT slot and segfaulted. One line: a `.so`
  link input now counts like `-l`. Found by the audio shim, which is the first binding linked only
  by path.

- **Programs are not rebuilt when nothing they read has changed**: `tools/native.mjs`'s `compileProgram` stamps
  each build with a digest of what can change the binary — the compiler image, every input file's size and
  mtime, the target, flags and interface mode — and skips the compile and link when the stamp still matches
  (a `name.stamp` beside the artefact; `GRAIL_NO_BUILD_CACHE=1` opts out). The parity suite builds over sixty
  programs, so a gate now pays only for what moved: a single-test run measured 176 s cold and 106 s warm on
  the loaded machine.
- **Abundance: the palette classifier is gated cell-for-cell on a generated world.** The palette
  test generates the feature pass's own world (seed 1, 64 cells of 250 m, exactly as
  `tests/parity/features.cpp` does), dumps every input the classifier reads
  (`tests/parity/feature_world.bin`) and the engine's primary at every cell centre
  (`feature_world_primary.bin`), and requires agreement at all 4096 cells: the port matches, same
  digest, 1027 soil cells. A count is not a gate; the cell is. The feature inventory fixture cannot
  gate this — it carries none of the biome, secondary-biome, feature/material-mask, rainfall,
  lake-depth or water-table inputs — and an earlier reading of that gap as stale fixtures was wrong:
  the fixtures stand and nothing in them changed.

- **The Abundance pin is reproducible**: `abundance/tools/build-pin.sh [COMMIT] [PIN_DIR]` exports a
  commit of the read-only checkout with `git archive`, symlinks the checkout's generated ISPC headers in,
  configures once and builds the seven reference libraries, so `ABUNDANCE_ROOT=<pin>/src
  ABUNDANCE_BUILD=<pin>/build` gates the suite against that commit. The README records the current pin
  (`ca1f1bc05b`, generator 123) and the invocation.
- Abundance port: `abundance/src/tx_sections.grl` carries the checkpoint section payloads of a
  host-bound `ab::tx::World` (tx/host_sections.hpp, Private/tx/tx_world.cpp): the 'ABTX' engine state
  (clock, next engine id, the entity rows, the scheduled effects and the action ledger through the
  field codec) and the 'ABTW' domain-table envelope (one id/blob per registered table, ascending),
  with store_host_sections/load_host_sections. Decoding follows the engine: paged rows strictly
  ascending by key with C++20 pair semantics (a NaN due time compares unordered, so it refuses, and
  the tie break applies only to equal seconds), unique effect ids, next_id at or above 2^62, exact
  consumption, and the engine's refusal text for the envelope ("malformed table envelope",
  "unsorted (table N )", "unknown to this build (table N )"). The reference
  `abundance/tests/parity/tx_sections.cpp` drives the engine's own test actions through
  ab::tx::Engine - three arms, a dud, two due effects run, then commits past the ledger's retention
  window so the ledger prunes into its watermark - writes the sections with store_host_sections and
  the ABCP2 checkpoint with encode_checkpoint, and mutates the payloads into a 30-case refusal
  matrix. `abundance/tests/tx_sections_test.grl` matches it line for line: 125 lines; the 376-byte
  engine state and the 1798-byte envelope re-encode byte for byte, the envelope carries all 65
  registered tables (the build's ids and names; ::ab::tx::actions::trade::CrossWorldTable registers
  under an id that is not fnv1a64 of its name), and the checkpoint's sections re-encode under the
  existing ABCP2 port. The reference links the pinned gameplay-core build whole so every table's
  static registrar is present.
- **Texture decode: enumerated, and the Basis/KTX2 premise does not hold.** The engine has no
  Basis Universal / KTX2 transcoder, no `.ktx2`/`.basis` asset and no call site; the file that
  suggested one (`engine/characters/tests/basis_decode_tests.cpp`) is the character shape-basis
  codec. The runtime decodes `abtex` containers (already ported) and block-compressed payloads:
  `bc7decomp::unpack_bc7` in `material_registry.cpp` for the terrain palette's means, and rgbcx's
  BC4/BC5 unpack. BC7 decode (679 integer-only lines, no search) is recorded in
  abundance/README.md as the real decode gap; nothing was shimmed or ported on a guess.

- **The FFT ocean's spectrum is ported.** `abundance/src/render_policy_ocean.grl` carries
  `abundance/ocean_sea_state.hpp` (JONSWAP's Phillips constant and peak with the Pierson-Moskowitz
  cap, gamma's fetch dependence, swell mapped onto the same form, Cox & Munk's mean square slope,
  Elfouhaily's short-wave branch, the omnidirectional band energy with the long-wave cutoff and the
  short-wave term, Stockdon's run-up and Monahan's whitecap coverage) and `engine/water/ocean.cpp`
  (`make_sea_state`'s record, `make_cascades`' disjoint bands and seeds, and `make_fetch_amplitudes`'
  2 x 16-step fetch envelope that reweights one realisation for a lake or a sheltered bay). 1562
  reference lines, bit exact. `render_float.grl` gains a correctly rounded `pow` (240 000 swept
  calls: one glibc boundary case) and deliberately has no integer fast path, because glibc's
  `pow(w, 5.0)` is the general algorithm's result and repeating the squaring disagreed with it.
- **The procedural rock kit's pebble and rock-node meshes are ported, bit for bit.**
  `abundance/src/procgen_rock_kit.grl` carries `build_pebble_mesh` and `build_rock_node_mesh` with
  `procgen_math.hpp`'s Rng and vector maths and the shared Soup pipeline (position-welded smooth
  normals, UV-derived tangents, winding on request). `procgen_test.grl` matches `parity/procgen.txt`:
  360 values over every variant. `build_shingle_mesh` stays unported and named: its radial shaping
  needs `powf` and its UVs `asinf`, and the Grail float library had neither (both are there now). The fixture loader's
  comment now records why the topsoil raster is carried as an input (the palette classifier needs
  inputs ABFE does not hold).
- **The logistics stock authority is ported, with its parity reference on the engine's own code.**
  `abundance/src/logistics_registry.grl` carries `logistics.hpp`/`logistics_catalog.hpp`/
  `logistics_types.hpp` and the instant stock-edit half of `Private/logistics.cpp`: the resource
  catalog (sorted, its refusals, `find`, the FNV content hash from the short world seed,
  `extends`), the container/lot/crop-genome records with their acceptance rules (capacity and
  handling bounds, form masks, dedicated resources, the `player_work_ids` reserved band — where
  harvest/craft/mining outputs and the general lot band are the only admitted ids — and the
  48-byte UTF-8 name rule), gross usage summed in the engine's canonical order (direct lots by
  lot id, then carried containers by container id, innermost first) with its 1e-9 kg / 1e-12 m3
  margins, and every instant edit `ab::tx` uses: add/remove container, custody, empty-container
  dedication, parenting with its cycle walk, container policy, add/split/move lot, and mass
  additions. Each edit runs on a candidate and commits only on success, so a refusal leaves the
  registry byte-identical, as the engine's save/restore does. `abundance/tests/
  logistics_registry_test.grl` prints 123 lines that match a reference compiling the engine's
  own `logistics.cpp` from source. Handling-calendar operations (deposit, transfer, consume,
  consolidation, exchange), the FRLG1 codec and the publication binding are later increments.
- Fixed: a closure type in a struct field can still be a vector element (`struct S { body: Fn<Share, Owned>((&T), u64) -> u64 }`
  and then `S[]`): the fresh lifetime a closure parameter takes is now its own (a new `closure_input` parser state)
  instead of an input region of the enclosing item, so the struct takes no lifetime parameter from it.
- **glibc-exact single-precision maths**: `lib/math` gains `sinf`, `cosf`, `expf`, `exp2f`, `logf` and `log2f`, the
  engine's own routines (sysdeps/ieee754/flt-32) step for step over glibc's tables as packed hex with a software
  fused multiply-add, so a result is the host libm's bit for bit (`expf`/`exp2f`/`sinf`/`cosf` exhaustive over 2^32
  inputs, all six pinned by `lib-f32-libm-glibc`). `logf_split` factors the argument split both logarithms share.
- **glibc-exact single-precision `powf` and `asinf`**: the last two of the engine's float routines join
  `lib/math`. `powf` is `e_powf.c`'s log2/exp2 pair over glibc's own tables with the fused multiply-adds the
  x86-64 FMA build performs (x86-64 libm resolves `powf` through an ifunc and this host takes the FMA arm, so a
  prototype compiled `-mfma` is what agrees with it); `asinf` is CORE-MATH's correctly rounded arc-sine over its
  b[], C0 and C1 tables, its tiny-argument `fmaf(x, 0x1p-25, x)` evaluated as one rounding the way a fused
  multiply-add is. Both are the host libm's bit for bit: `powf` over 17,000,625 pairs and `asinf` over
  29,458,001 inputs (every subnormal, both signs), special values and the range-check thresholds covered, and
  pinned by `lib-f32-libm-glibc-pow`.
- `abundance/tools/vendor-shaders.mjs`: refuses to vendor a working tree under a pin's name (`ABUNDANCE_COMMIT`
  set while `ABUNDANCE_SRC` has a `.git`), so a vendored file's recorded commit cannot be a lie.
- **The replay's session is saved through the ported ABCP2 container, and the C++ run's
  checkpoint hash matches.** After replaying the trace, `scarab` builds a `GameplayCheckpoint` in
  `abundance/src/app_session.grl` — the session's publication tick as the generation, its committed
  time, one declared `scarab.session.replay` section carrying the run digest, and the run's own
  identities in the five context slots the container requires nonzero — encodes it with
  `abundance_checkpoint` and prints the section table, byte count, outer checksum and the decoder's
  round trip. The reference builds the same save and encodes it with the engine's own
  `ab::encode_checkpoint`, so the bytes and the checkpoint hash are the engine's: 141 bytes,
  checksum 2747288393927024733, 1204 lines in total. The host's own sections (tx snapshot, world
  edits, pawn records) are the payload lane's remaining hook.
- **`abundance/PORTING.md` writes down the per-domain recipe** the lanes used: enumerating a
  domain's sources from its `cmake/tx/<domain>.cmake`, building the reference from the engine's own
  C++, the harness's reference fields and `ABUNDANCE_ROOT`/`ABUNDANCE_BUILD` overrides, the
  stale-build-tree ODR trap, the Grail shapes not to fight (copy helpers, interface dispatch,
  short-circuit guards, `.text()`), the test's mirrored stream, landing, what to skip, and the
  gameplay kernel as a worked example.
- **A cooked `.abtex` can be written without C++.** `abundance/src/texture_build.grl` ports the writer side of
  `engine/materials/src/texture_build.cpp`: `format_for`, the RGBA8 quantization, BC4/BC5 blocks through
  `lib/bc_encode.grl` (byte-exact against the engine's rgbcx path), the IEEE binary16 conversion for RGBA16F, the
  8-texel page border with wrap/clamp addressing, the 144 x 144 page slices, the descriptor's address/alpha/ORM
  flags and mip-0 average, and the container. `abundance/tests/texbuild_test.grl` matches 77 lines from
  `abundance/tests/parity/texbuild.cpp`, which links the engine's own `build_mips`/`build_texture` and writes its
  mip chains to `tests/parity/texbuild/` for the port to encode: tiled BC4 under repeat and clamp, an untiled BC5
  normal, an untiled RGBA16F LUT, a cut-out mask and a random BC4 chain, every payload byte for byte. The README's
  table records which formats the Grail writer can produce (BC4 tiled and untiled, BC5 untiled, RGBA16F, RGBA8) and
  which still need the C++ importer (BC7 and BC6H: ISPC encoders; tiled BC5: its RDO pass), and that the mip filter
  itself stays in C++ while `lib/math`'s `sin`/`pow` are a unit in the last place off glibc's.

- **The shader pipeline takes `geometry/`, the largest area.** 30 of its 46 entries (4.5 MB of SPIR-V)
  are built with the engine's pinned DXC at pin `ca1f1bc05b`: the cull, motion, HZB, software and
  hardware raster, assembly, VSM argument/cluster/SAT/settle and vegetation passes, plus the two mesh
  stages (`geo_raster_hw.ms`/`.ps`, `geo_raster_hw_masked.ms`/`.ps`) — the first mesh stages in the
  inventory. The layout pin grows from 21 to 23 structs. The 16 entries that reach the engine's
  CMake-mirrored kernel and terrain trees stay recorded as skipped with the include that blocks each
  (`docs/design/abundance-shaders.md`). Vendoring geometry also brings the material and flora headers
  its closure reaches into `abundance/shaders/`, so those areas are now header-complete.
- **The geometry runtime's demand planning is ported.** `abundance/src/render_policy_geometry.grl`
  carries `engine/geometry/runtime/root_queue.hpp` (the page pool's missing-root queues: add/remove
  with the ~0u sentinel and the resumable cursor, the ordered removal that keeps the rest in order,
  and the nearest-waiter sort with ties by mesh id) and `runtime/page_demand.hpp` (the CPU demand
  closure: coarse-first postorder over a mesh's page dependency graph, iterative, deduplicated per
  priority batch and mesh-local base, installing a page only after its children). 282 reference
  lines against the engine's own headers, driven by the fixtures of
  `tests/engine_geometry_root_queue_tests.cpp` and `tests/engine_geometry_page_demand_tests.cpp`.
- **The water area's CDLOD selection is ported.** `abundance/src/render_policy_water.grl` carries
  `engine/water/cdlod.cpp` (Strugar's continuous distance-dependent LOD around a world-fixed grid:
  the per-level ranges from the leaf size and range factor, the recursion that draws a node at its
  own level where the children's finer range does not reach it and refines where it does, the
  quarter-node fallback at the parent's lattice, the beyond-range ring out to the horizon, and the
  emitted `WaterNodeGpu` fields including the corner parity and the geomorph range), plus the pure
  constants the FFT ocean's LUTs and the caustics volume are shaped by (cascade patch sides,
  fetch steps, kCausticsN/Slices/Mips). 9573 reference lines. The FFT ocean's spectrum
  (`ocean.cpp`'s `make_sea_state`/`make_fetch_amplitudes`/`make_cascades`, riding
  `abundance/ocean_sea_state.hpp`) is a substantial portable spectrum and the water area's next
  increment, not a line item here.
- **The render graph's plan is now a complete RHI input, gated by a mock device.** `ExecPlan` carries
  the per-resource binding records an executor needs — each transient's heap, offset and create
  description, each import's handle, the heaps themselves, and whether this frame realised new
  objects (`placed`) — beside the segments, waits, barriers and dispatch groups it already had.
  `device_check()` consumes the plan exactly as an RHI would and refuses aliasing that violates a
  lifetime or a barrier naming an undeclared resource; the parity reference computes the same counts
  from its own captured plan, so the device-facing surface is gated, not just described. 2827 lines
  match.

- **The Abundance tools lane records the last five tools' boundaries.** `abundance/README.md` now
  states exactly what each remaining tool needs: ui_snapshot's engine frame-stream format and
  rasteriser arithmetic, soundscape_render's audio/sky cores and ffmpeg rain loops,
  megaplants_batch's extraction-cache signature/prune design and its usd-core extraction boundary,
  usd_assembly's USD reader, and content.py's flock/liveness/nlink-only subcommands.

- **Abundance's build_piece_meshes writer is ported: glTF, .bin and pieces.json byte-identical.**
  `abundance/src/piece_meshes.grl` reproduces the Y-up re-centred glTF text (per-surface material,
  tint, roughness, the glass transmission extensions, texture set and relative URIs), the .bin layout
  and pieces.json, including C++'s ostream %g float spelling and its sign-of-zero in the mesh arrays.
  The mesher and the entry catalogue are the stage-6 construction core: the suite compiles the tool's
  own source into a reference dumper (the shipped binary predates the current mesher) that writes the
  raw meshes, the glTF/.bin and pieces.json, and diffs six pieces across all six building surfaces.
- **Abundance: the terrain palette classifier is ported and bit-exact.** `src/terrain_palette.grl`
  implements `classify_terrain_surface` (the named primary/secondary surface that relabels the
  subsurface's top metre, the continuous colour and the six overlay layers, the bedrock colour),
  the field-grid samplers (`sample_terrain_palette` with its secondary-biome blend, the primary-only
  query, the 9-probe blended layer weights, the bilinear bedrock field) and the three small modules
  it reads: `evaluate_surface_ecology`/`resolve_surface_cover` and `derive_substrate_evidence`.
  `src/biome_ecology.grl` adds the ecology underneath: `evaluate_biome_suitability` (every
  candidate, the sub-biome transfers, the normalisation), `resolve_biome_blend`'s family-first
  label, `biome_meadow_region` and the presentation-family fold. `tests/palette_test.grl` gates 121
  digests — a 60,000-case synthetic sweep over both classifiers, a 60,000-case ecology sweep and
  every cell of the fixture world through the samplers — against Abundance's own sources built at
  `-ffp-contract=off`. Every one matches.

- **The session command surface is gated against the engine's own `abe::gameplay::Session`.**
  `abundance/src/app_session.grl` gains the refusal ladder `engine/gameplay/session.cpp` states
  itself — `player_ready`, `submit`/`action` refusing `no_world` then `player_boundary_pending`,
  an aimed action's `player_support_pending`, `submit_hud`'s `malformed_hud_intent` and
  `wrong_actor` — plus Session's `reset`. The `scarab` program's new `session` section is compared
  with a reference that compiles `engine/gameplay/session.cpp` unmodified and drives the real
  class over a canonical voxel fixture (the one the engine's own tests build), so the wording and
  the command each call reports are the engine's; calls that get past the ladder print only that
  they reached the host. 37 new lines, 1187 in total, and the recorded trace is unchanged.
- **glibc's own double precision `exp` and `log2` are in the standard library.** `lib/math_glibc.grl`
  is glibc 2.44's table-driven implementations (`sysdeps/ieee754/dbl-64/e_exp.c` and `e_log2.c`, the
  ARM optimized-routines code glibc ships) with the tables as exact bit patterns, and `math::exp` /
  `math::log2` now return its values: the engine calls the C library, so this is what a parity test
  sees, where the fdlibm formulations differed in the last bit. glibc compiles these with fused
  multiply-adds and the fused sites decide the last bit, so the module carries an exactly rounded
  software `fma` (Dekker's product, TwoSum, round-to-odd: Boldo and Melquiond 2008) at every site
  glibc fuses. Gated against this host's libm on 3,000,000 random inputs: `log2` identical
  everywhere, `exp` identical on all but one (a result at the subnormal boundary, 1 ulp).
  `pow` follows in the next increment (`math::pow` is still the double-double version).
  Pinned by `math-glibc-exp-log2`.
- **The shader pipeline's layout grammar reads the geometry tree's shapes.** `abundance/tools/shader-lib.mjs`
  now skips a `template<...> struct` wrapper whole (`ABReadOnly<T>`, the `AB_LOAD_RO` NonWritable load
  helper) and drops leading `[[...]]` attribute runs before a field's type, so
  `geometry/abgeo_layout.hlsli` parses. A struct the grammar cannot read (the `AB_F3(x)` macro fields of
  `ABGeoFrame`) is recorded with its reason and is fatal only if that struct is actually bound as a
  uniform or push-constant block, since most of the tree's records are loaded by address and never
  pinned. `docs/design/abundance-shaders.md` records the vendored/blocked inventory per area and the
  mirror-tree includes that block the rest.
- **The Abundance host composition boundary is ported** (`abundance/src/host.grl`, the engine-free
  half of `cmake/tx/host.cmake`): the dedicated store scope marker (`"ABESCP1\0"` + realm + world)
  and its created/matched/wrong-scope/unowned/corrupt/error decision, `should_compact`'s
  4x-live-plus-64-MiB threshold, the plain manufacturing panel's revision and wording, and
  `account_claim_digest` (64 hex characters, either case, to SHA-256 hex). Gated by
  `tests/parity/host.cpp`, which compiles the engine's own scope/group-commit/telemetry/claim
  sources and runs the scope against a real LocalStore: 121 reference lines, all matched by
  `abundance/tests/host_test.grl`.

- **The job scheduler port covers its production surface.** `jobsched_test.grl` and
  `parity/jobsched.cpp` now also gate:
  - `terrain_jobs_executor` forks and submits under a far flood;
  - cancellation of running jobs through their cooperative exit, and of queued ones;
  - post order;
  - keep_alive with 32 jobs under load;
  - quiesce;
  - near-first at 16 workers and determinism at 16 and 23 workers on a loaded machine.

  The two sides match on 80 lines. Job ids are no longer capped at 64 per scheduler: cancel and
  yield move from 64-bit masks to the running record, with a lock-free fast path. `quiesce` now
  matches the engine and waits for running jobs instead of cancelling them. `job_done` answers
  `Handle::done`. The determinism gate's blocker release no longer races at high worker counts.
- **The job scheduler test calls methods on captured `Arc`s directly.** Since the compiler treats a
  `&self` method on a captured value as a shared call, the free-function helpers `jobsched_test.grl`
  used to reach its shared counters are deleted.
- **The lighting area's renderer-side policies are ported.** `abundance/src/render_policy_lighting.grl`
  carries `render_policy/lighting_convergence.cpp` (the arrival-time Lumen budget policy: frame-time
  smoothing, arrival/hold/fade weight, the headroom cap that keeps a slow frame from buying more work,
  the scaled integer budgets, the settle window, and the near-arrival classifier) and
  `render_policy/light_flicker.hpp` (a flame's fractal value-noise flicker, its gust term and a failing
  lamp's dropout, as a pure function of the profile and time). 327 reference lines against the engine's
  own sources; the fixtures are the engine's `lighting_convergence_tests.cpp` cases. u32 hash
  arithmetic wraps as the C does, written out because Grail's checked arithmetic refuses the overflow
  (and refuses a negative-to-unsigned conversion, which `std::uint32_t(int64_t)` wraps in C++).
- **The post area's optics and the display's CPU half are ported.** `abundance/src/
  render_policy_optics.grl` carries `render_policy/bloom.hpp` (the paired Gaussian scatter kernel
  post.bloom uploads, its half-sample edge reflection, its sigma/scatter sanitation) and
  `render_policy/depth_of_field.hpp` (the thin-lens circle of confusion and its tile halo, the
  player's eye as a lens with its accommodation blend and autofocus kernel, the aperture coverage
  weight), plus the display's only CPU work: `kDisplayMiddleGreyScale` and the `g_frame.exposure`
  packing. `abundance/src/render_float.grl` gains a correctly rounded `tan` (100 000 inputs match
  glibc exactly), which the field-of-view focal length needs. The AgX display transform, its looks
  and night vision are shader-only (`core/display.ps.hlsl`) and the .cube grade parse writes
  straight into a Vulkan buffer, so neither is a render policy. 947 reference lines, bit exact.
- **A float literal expression in an `f32` context is computed as `f32`.** `x: f32 = 1.0 / 3.0;`
  was refused (with the mismatch reported at the next use); now a bare float literal on the left of
  arithmetic is rounded from its text to `f32`, the right operand and a grouping inherit the context,
  and precedence carries it, so `(1.0 + 2.0) / 3.0` and `1.0 + 2.0 * 3.0` are single-precision
  arithmetic like C's. An `f64` context is unchanged. Pinned by `f32-annotated-local-float-literals`.
- Fixed: a struct partly moved before a loop (`f := r.inner;`) no longer makes the loop refuse with "loop
  backedge consumes entry storage: `r` is moved out of it" when the body only reads it. The backedge check
  now counts what the body consumes: a place that dies in the body, one that was whole at entry and is
  not now, or a field of a partly-moved place that the body moves (still refused). Cases
  `loop-after-partial-move-of-local`, `loop-moves-remaining-field-rejected`.
- Fixed: a closure type written outside a parameter list (a struct field, a local's type) can take a
  reference parameter: `struct S { body: Fn<Owned>(&T) -> u64 }` was "elided output reference needs one
  input lifetime". Its elided lifetime is a fresh input of each call, as inside a function's parameter
  list. Case `closure-type-field-reference-param`.
- Fixed: a closure that calls a `self: &T` method of a captured struct is `Fn`, not `FnMut` (it was refused
  with "a closure that mutates a captured value is FnMut"): the capture scan now looks the method up
  on the struct and counts a shared receiver as a read; `&mut self`, by-value `self` and names the
  struct does not define stay writes. Cases `closure-shared-method-on-capture-is-fn`,
  `closure-mut-method-on-capture-is-fnmut`.
- **The parity references can be built against a pinned Abundance tree**: `tools/abundance-test.mjs`
  takes `ABUNDANCE_BUILD` for the native libraries and generated headers (`build/...` includes), so a
  tree exported from a pinned commit (with no `build-engine` beside it) gates every reference
  instead of whatever the checkout last built; `abundance/tools/vendor-shaders.mjs` resolves an
  include beside the including file first, as DXC does (the split far-pixel kernels need it), and
  records `ABUNDANCE_COMMIT` when the tree is an export with no `.git`.
- Fixed: module-level integer constants fold `<<` and `>>` (`pub const A: u32 = 1 << 3;` was "expected a
  compile-time constant expression"). The lexer emits a shift as two touching `<`/`>` tokens, which body
  expressions already joined; the compile-time folder now joins them the same way. Cases
  `const-int-shift-fold`, `const-int-shift-overflow`.
- `abundance/README.md`: the parity section's hand-summed totals (two "currently compares" lines
  and four "All N values match" lines left by concurrent merges) are replaced by one sentence; the
  per-test bullets carry the counts and the suite prints them.
- **Abundance: a world cache load's semantic checks are ported and gated on the engine's verdicts.**
  `valid_world_landscape` decodes the landscape world's embedded ABWLA001 (a new reader, the
  writer's inverse), rebuilds the authority, replays its reference operation and re-derives every
  published raster cell (elevation, filled elevation, slope, lake depth, the hydraulic graph's
  discharge, geology) to compare with the file. `valid_public_drainage_graph` checks the whole
  receiver raster and the public drainage DAG; `valid_biome_authority` checks the biome rasters.
  49 verdicts against Abundance's own validators on both committed caches and one-field corruptions
  of them (`validate`). Porting the check found a heap bug in the routing priority flood's sift-down
  (it promoted the later child); the filled-elevation raster now matches in every cell.

- **The parity references can be built against a pinned Abundance tree**: `tools/abundance-test.mjs`
  takes `ABUNDANCE_BUILD` for the native libraries and generated headers (`build/...` includes), so a
  tree exported from a pinned commit (with no `build-engine` beside it) gates every reference
  instead of whatever the checkout last built; `abundance/tools/vendor-shaders.mjs` resolves an
  include beside the including file first, as DXC does (the split far-pixel kernels need it), and
  records `ABUNDANCE_COMMIT` when the tree is an export with no `.git`.
- Fixed: module-level integer constants fold `<<` and `>>` (`pub const A: u32 = 1 << 3;` was "expected a
  compile-time constant expression"). The lexer emits a shift as two touching `<`/`>` tokens, which body
  expressions already joined; the compile-time folder now joins them the same way. Cases
  `const-int-shift-fold`, `const-int-shift-overflow`.
- `abundance/README.md`: the parity section's hand-summed totals (two "currently compares" lines
  and four "All N values match" lines left by concurrent merges) are replaced by one sentence; the
  per-test bullets carry the counts and the suite prints them.
- **Abundance: a world cache load's semantic checks are ported and gated on the engine's verdicts.**
  `valid_world_landscape` decodes the landscape world's embedded ABWLA001 (a new reader, the
  writer's inverse), rebuilds the authority, replays its reference operation and re-derives every
  published raster cell (elevation, filled elevation, slope, lake depth, the hydraulic graph's
  discharge, geology) to compare with the file. `valid_public_drainage_graph` checks the whole
  receiver raster and the public drainage DAG; `valid_biome_authority` checks the biome rasters.
  49 verdicts against Abundance's own validators on both committed caches and one-field corruptions
  of them (`validate`). Porting the check found a heap bug in the routing priority flood's sift-down
  (it promoted the later child); the filled-elevation raster now matches in every cell.

- **The flora placement fields are ported, bit for bit.** `abundance/src/flora_fields.grl` carries
  the one-way flora seed, scatter_clustering's CPU half (the double-precision patch noise, the grass
  tuft keep rule, lushness) and the field functions of the GPU cell kernel (`cell_kernel.ush`, the
  source the GPU pass and the CPU twin share): its lattice hashes, the f32 patch and tuft noise, the
  domain-warped grass faciation that gives each stand its species, the thicket noise, the bush
  habitat terms and species pick, the grass width rule and mesh_variant. `flora_test.grl` matches
  `parity/flora.txt` (1397 values); the reference includes the kernel source as the engine's CPU
  twin does and links the gameplay core for the exported halves.

- The feature and cave fixtures are regenerated against the Abundance pin `ca1f1bc05b` (generator
  123). Only the worlds' identity hash moved (and with it each cave network's binding hash); every
  site, entrance, region, corridor, node and passage is unchanged, and both suites match.
- **The render graph's compiled-plan cache is ported, and the engine's own cache verdicts are the
  gate.** `abundance/src/render_graph.grl` now hashes each frame's declarations (passes, accesses,
  attachments, every resource descriptor and import entry state), looks the hash up in a 16-slot LRU,
  and reuses a matching plan — culling, queues, segments, every recorded barrier and the imported
  resources' exit states — or compiles and records one. The parity reference captures the engine's
  [core.graph] line after each frame, so hits, misses and the miss reason are compared: the imports
  fixture hits on frame 3, and a new five-frame fixture walks a first-frame miss, a changed pass, a
  heap re-placement, a hit and a second re-placement. The plan output is unchanged by a replay (which
  is what ABE_GRAPH_CACHE_CHECK asserts in the engine); disabling the replay changes 6 lines.
  `abundance/tests/parity/render_graph.txt` is now 2699 lines.
- **The frame boundary's section schedule and intent-outcome window are ported.**
  `abundance/src/world_model.grl` now carries `FrameSections::update`'s decision: a frame rebuilds
  its sections when the environment, action, world, intent-count or HUD-UI revisions moved (or on
  the first update, or without a model), and otherwise refreshes the clock and — when an accepted
  body change moved `life_revision` — the life views; `invalidate()` restarts it and
  `create`/`reset` replace it as `Session` replaces `FrameSections`. The intent window is
  `Session::record`: the newest 8 outcomes out of `intent_total`, with the admission refusals
  (`no_world`, `player_boundary_pending`) returning before anything is recorded, and `publish`
  now stops before the digest and the sections while a boundary is pending (the design doc
  claimed that; the code did not). The replay gates every schedule branch and the window overflow
  on the live session (1 491 reference lines). The section producers — the JSON/HUD documents —
  remain the gameplay lanes' work, since they need the state those lanes port.

- **Abundance port: a render graph plan runs on the engine RHI, and the windowed probe is
  validation-clean.** `rhi_engine_graph` executes `render_graph`'s plan. It allocates the heaps, binds
  the aliased transients after checking the driver's requirements, binds the imports, and records the
  synchronisation2 barriers, dynamic rendering and copy bodies on the graphics timeline.
  `rhi_graph_probe` reads back two aliased transients exactly, with synchronisation validation on.
  `rhi_swapchain_probe`'s eight validation messages are fixed: the instance now asks for Vulkan 1.2
  through a real `VkApplicationInfo`, and teardown waits for the last present. The suite validates
  it against Abundance's pinned layer.
- **Abundance's localisation Catalog is ported: JSON tables and draw-time translation.** `abundance/src/
  localization_catalog.grl` carries `ab::loc::Catalog` of `cmake/tx/localization.cmake`'s
  localization.cpp: per-language tables loaded from JSON (nlohmann's accepted language over
  `lib/json` - `//` and `/* */` comments and a BOM outside strings, std::map key order, a repeated
  key keeping its last value), the loader's exact refusals ("not a JSON object", "bad plural form
