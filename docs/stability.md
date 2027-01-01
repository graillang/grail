# Stability and Compatibility Policy (`0.7` → `1.0`)

This document defines Grail's compatibility guarantees across the pre-1.0 stabilization releases
(`0.7.x` → `0.y`) and the `1.0.0` release line, classifies every module currently under `lib/`,
and specifies the stability rules for manifests, lockfiles, CLI flags, machine-readable JSON
protocols, deprecations, and the self-hosted runtime/bootstrap chain.

Related documents: [Language Reference](reference.md), [Style Guide](style.md),
[Packages](packages.md), [Diagnostics](diagnostics.md), [Releases](releases.md),
[Platform Status](platform-status.md), [Foundations Plan](design/foundations-plan.md).

---

## 1. Versioning Model: Pre-1.0 (`0.x`) vs `1.0`

Grail follows [Semantic Versioning 2.0.0](https://semver.org/) (`MAJOR.MINOR.PATCH`), with
distinct compatibility promises before and after `1.0.0`:

- **`0.6.x` (retired prototype):** `0.6` was the exploratory prototype. As recorded in
  [CHANGELOG.md](../CHANGELOG.md) and the [foundations plan](design/foundations-plan.md), no
  source or binary compatibility with `0.6` is retained in `0.7` / `1.0`.
- **`0.7.x` – `0.y.z` (pre-1.0 stabilization line):**
  - Each `0.minor` series is its own **compatibility line** in `grail.toml` (`grl-version` and
    `^0.minor` dependency requirements).
  - **Patch releases (`0.7.0` → `0.7.1`):** Bug fixes, soundness fixes, diagnostic improvements,
    and performance work only. No intentional source-breaking changes are made in a patch release
    except where required to close a safety or soundness defect.
  - **Minor releases (`0.7` → `0.8`):** May introduce breaking changes while finalizing `1.0`
    contracts (including extracting extra `lib/` modules to standalone packages). Every breaking
    change is documented in `CHANGELOG.md` with migration steps and, where practical, a targeted
    compiler diagnostic naming the replacement.
- **`1.0.0` and beyond (`1.y.z`):**
  - **Strict backwards compatibility** for every stabilized surface below across all `1.y.z`
    releases. Code written against `1.0` compiles and runs on `1.y` without source changes.
  - Breaking changes require a new major version (`2.0.0`), with one narrow exception:
    **soundness and security fixes** (for example, rejecting a previously accepted borrow,
    concurrency, or `unsafe` violation, or fixing a miscompilation of invalid code).

### Compatibility Matrix

| Surface | `0.7.x` (Pre-1.0) | `1.0.x` (Stable) |
|---|---|---|
| Language syntax & semantics | Stabilizing; breaking changes allowed on `0.minor` bumps with migration notes | **Frozen** for `1.x` (additive changes on minor; breaking only on `2.0` or soundness fixes) |
| Core standard library (`lib/`, 48 modules) | Stabilization track; APIs may tighten on `0.minor` | **Stable** for `1.x`; breaking changes require `2.0` |
| Extra / Unstable `lib/` modules (9 domain-codec & specialized modules) | **Unstable** — extraction candidates to standalone packages before `1.0` | Not part of the `1.0` stdlib guarantee (distributed as standalone packages or explicitly versioned) |
| Low-level target plumbing (`lib/sys/*`, 1 module) | **Unstable / internal** — tracks `runtime/abi` | **Internal / target-specific** — not part of the portable `1.0` user API |
| `grail.toml` & `grail.lock` | Strict TOML subset; `grail.lock` format 2 | **Stable**; additive manifest keys on minor; lock schema versioned explicitly (`"lock": N`) |
| CLI subcommands & primary flags | Stabilizing | **Stable** for documented user-facing subcommands and flags |
| `--json` / `--diagnostics-json` | Protocol version 1 | **Versioned**; additive fields backwards-compatible within a protocol version |
| Grail-to-Grail ABI, `.iface` (format 32), build caches | **Unstable** (toolchain-version-scoped) | **Unstable in `1.0`** by design — packages ship as source; C exports use explicit `extern "C" as "..."` names (versioned `_vN` by convention) |
| Exported C library symbols (`pub extern "C" as "name"`) | Explicit C identifier (`_vN` recommended) | Explicit C identifier; C ABI contract in `docs/ffi.md` |

---

## 2. Language Syntax and Semantics

### Stabilized for `1.0`

The language surface specified in [docs/reference.md](reference.md) is on the `1.0` freeze track:

- Lexical rules (UTF-8 source, nested `/* */`, integer/float/char/byte/raw/f-string literals and
  type suffixes).
- Ownership, per-path borrow checking, lifetimes (`<a>`, `&a T`, `&a mut T`, `&static`), linear
  types (`$linear`), Rust-order destruction on constant stack, and trap-without-unwind semantics.
- Checked integer arithmetic and narrowing in every build profile (with explicit `wrap_*`,
  `checked_*`, `saturating_*`; no global wrapping mode).
- Strict IEEE 754 `f32`/`f64`, explicit `mul_add` and `round_ties_even`, and canonical NaN
  observation under `$deterministic`.
- UTF-8 `&str` / `string` separation from `&[u8]` / `[]u8`, boundary-checked slicing, and
  f-string-only interpolation.
- Tagged `T?`, `E!T` (including generic `E == T` with `Ok`/`Err`), `(E1 | E2)!T`, erased `!T` (private
  and public signatures), `?`, `??`, `.expect(...)`, `.ignore()`, and must-handle enforcement (E6200/E6201).
- Exhaustive pattern matching, `$non_exhaustive` public enums, `if Pat :=` / `while Pat :=` /
  `Pat := expr else` / `let` chains, and reference-mode payload binding.
- Generics, value generics (`<@N: u64>`), interfaces, coherence/orphan rules, explicit owning
  erasure (`Box<dyn I>`, `Box<Fn>`), explicit `Box::new(...)`, and `$derive(Eq, Ord, Hash, Clone, Debug, Default)`.
- Refinements (`where`, `requires`) and checked effects (`$no_alloc`, `$no_panic`, `$no_block`,
  `$no_suspend`, `$no_host`)
  with callable effect polymorphism and package-boundary declared effect promises.
- Single bounded compile-time interpreter (`@(expr)`, `@if`, `@for`, `@assert`, `@embed`, `size_of`,
  `align_of`, `offset_of`).
- Structured stackful concurrency (`task_scope`, `Scope`, `Task`, `TaskFailure`, `Mutex`, `Atomic`,
  `Send`/`Share`/`Owned`, `$thread_affine`, `Send`/`Share`).
- Explicit `unsafe` boundaries (`unsafe { ... }`, `unsafe fn`, `unsafe struct`, `unsafe = "forbid"`),
  pointer provenance (`expose`/`from_exposed`/`with_addr`), and `extern "C"` FFI.

### Experimental

These work and are tested, but are **not** part of the `1.0` compatibility guarantee: a minor release
may change or remove them, with a changelog entry. Nothing else depends on using them.

| Feature | Why it is not frozen yet |
|---|---|
| `ensures` | Barely used outside the compiler and standard library. |
| `$strict`, `--strict-refinements` | What the prover can discharge still changes between releases, so which programs pass does too. |
| `$deterministic` | No application relies on it yet. |

### Surface Counts (round 2)

The language surface is counted from the compiler's own tables and published here; to `1.0` the
counts are non-increasing (a removal lands only in a hard-removal minor with a replacement-naming
error, never by silent drift):

| Surface | Count | Basis |
|---|---|---|
| Reserved keywords (cannot be bound) | 16 | `is_keyword` in `compiler/native.grl` (`comptime` unreserved) |
| Declaration attributes (`$...`) | 20 | the attribute-form parsers in `compiler/native.grl` (`$linear` and `$blocking` added; `$pure` and `$bounded` removed) |
| Checked effects | 6 | `$no_alloc`, `$no_panic`, `$no_block`, `$no_suspend`, `$no_host`, `$deterministic` (`$pure` and `$bounded` removed) |
| Builtin dispatch slots | 60 active | the `builtin_id` table (slot 36 stays reserved for the removed `format`) |

### Explicit Non-Guarantees (Even in `1.0`)

The following are **not** compatibility guarantees in `1.0` and may change in any release:

- **No stable Grail-to-Grail ABI or plugin ABI:** Non-`$c` struct/enum layouts, vtable layouts,
  internal calling conventions, `.iface` files (currently format 32), and compiler caches are
  internal to a single compiler version. Packages are distributed as source and built with one
  pinned toolchain (see [docs/toolchains.md](toolchains.md)). Cross-binary boundaries use versioned
  C exports (`pub extern "C" as "name_v1"`).
- **Built-in container layout:** The size, alignment and layout of `string`, `[]T`, `Box<T>` and maps,
  and of any non-`$c` struct that holds them, can change in any release.
- **Task and thread interleaving order:** Portable programs rely on structured join/scope/sync
  contracts, never on scheduler interleaving order. Use `grail test --schedule SEED` for
  deterministic task tests or `$deterministic` with `pool` data-parallel operations.
- **Arithmetic NaN bit payloads:** Bit patterns of NaNs produced by arithmetic are unspecified;
  use `.canonical_bits()` / `.canonicalize_nan()` when deterministic code inspects float bits.
- **Human-readable diagnostic prose:** Error codes (`E0001`–`E0020`, `E6101`+) and structured JSON
  fields are stable; the human-facing `rendered` message text and `help:` wording may improve.
- **Analysis step-budget limits:** Per-function analysis budgets (E6210) are deterministic for a
  given compiler version, but budget constants may be adjusted across releases.
- **Unimplemented features:** Constructs not implemented in the compiler (such as generic
  associated types) are
  explicitly rejected rather than silently approximated; if added later, they enter as additive
  minor-release features.

---

## 3. Standard Library Stability Tiers (`lib/`)

All **59 source files** currently under `lib/` are classified into three explicit tiers below.

### Tier A: Core Standard Library — `1.0` Stabilization Track (48 modules)

These modules form the Grail standard library targeting `1.0` stability. Their APIs may still be
refined across `0.7.x` → `0.y` minor releases (with migration notes in `CHANGELOG.md`), and will
freeze under `1.0` SemVer guarantees at `1.0.0`. Library records keep their fields private (using
constructors, accessors, and declared defaults with `..`), and extensible enums use
`$non_exhaustive`.

| Area | Modules in `lib/` | Role |
|---|---|---|
| **Auto-loaded prelude** | `core.grl`, `scalar.grl` | Automatically linked without `use`: `T?` combinators, `core::identity`, and inherent methods on integers, `char`, `f32`, and `f64`. |
| **Language protocols & derives** | `clone.grl`, `debug.grl`, `default.grl`, `errs.grl`, `hash.grl`, `iter.grl`, `ops.grl`, `order.grl` | Core interfaces (`Clone`, `Debug`, `Default`, `Error`, `Hash`/`Hasher`/`CanonicalF64`/`CanonicalF32`, `Iter`/`Iterator`, operator traits `ops::*` including canonical `ops::Eq`, `Ord`). |
| **Memory, allocators & collections** | `arena.grl`, `bitset.grl`, `btree.grl`, `bump.grl`, `concurrent_map.grl`, `hashmap.grl`, `mem.grl`, `pool.grl`, `rc.grl`, `vecs.grl` | `arena::Pool<T>`, `BitSet`, `BTreeMap`, `bump::Region`, `concurrent_map::Map`, `hashmap::Map` (`[K: V]`), `mem::{swap, Uninit, FixedVec, FixedString, Device, DeviceRegion}`, work-stealing `pool`, `Rc`/`Weak`/`Arc`, vector capacity/allocation errors. |
| **Text, bytes & formats** | `bytes.grl`, `json.grl`, `span.grl`, `strings.grl`, `utf8.grl` | Byte search/copy, strict RFC 8259 JSON, `Span`, byte/text helpers and checked UTF-8 conversion gates (`from_bytes`, `strings::validate`, `slice_chars`). |
| **Math, hashing & randomness** | `float.grl`, `math.grl`, `rand.grl`, `sha256.grl`, `xxhash.grl` | Correctly-rounded decimal float parsing, `math` (the public math API: fdlibm elementary math & reduction trees), OS CSPRNG & deterministic Xoshiro256** `Rng`, FIPS 180-4 SHA-256, XXH64/XXH3. |
| **OS, filesystem, time & authority** | `authority.grl`, `env.grl`, `fs.grl`, `io.grl`, `process.grl`, `time.grl`, `tz.grl` | Statically typed capabilities (`Root`, `DirRead`, `DirWrite`, `Dir`, `Proc`, `Net`, `Env`), CLI args & env vars, filesystem & linear `File`, `io::Error`, subprocesses & linear `Child`, monotonic/wall clocks & `WaitError`, TZif/POSIX time zones. |
| **Networking & TLS** | `dns.grl`, `ip.grl`, `socket.grl`, `tls.grl` | Stub DNS resolver, IPv4/IPv6 parsing & formatting, `socket` (the unambiguous public TCP/UDP API over IPv4/IPv6), and OS-backed TLS client/streams over `socket`. (`net.grl` is classified under Tier B as internal/advanced static-link IPv4 transport.) |
| **Concurrency & scheduling** | `chan.grl`, `sched.grl`, `sync.grl`, `task.grl`, `thread.grl` | Bounded MPMC channels & `select`, scheduler configuration, `RwLock`/`Condition`/`Latch`/`Barrier`/`Semaphore`/`Once`/`lock_pair`, task cancellation & `shield`, dedicated OS threads, `thread::scope`, and `thread::Local`. |
| **Testing & hot reload** | `property.grl`, `reload.grl` | Generated property tests with shrinking and replay; versioned hot-reload state schemas and worker sessions. |

### Tier B: Extra / Unstable Modules — Extraction Candidates Before `1.0` (10 modules)

The following **10 domain-codec, geometry, reference-math, and internal-transport modules** currently live in `lib/` to
support in-tree applications and parity testing, and carry **no `1.0` stability guarantee**:

| Module | Purpose | Pre-1.0 Status |
|---|---|---|
| `lib/bc7_decode.grl` | BC7 GPU block texture decoder | Extra / Unstable — candidate for extraction to a standalone package before `1.0`. |
| `lib/bc_encode.grl` | BC4/BC5 GPU block texture encoder/decoder | Extra / Unstable — candidate for extraction to a standalone package before `1.0`. |
| `lib/clipper2.grl` | 2D polygon clipping and offsetting (Clipper2 port) | Extra / Unstable — candidate for extraction to a standalone package before `1.0`. |
| `lib/earcut.grl` | 2D polygon ear-clipping triangulation (earcut port) | Extra / Unstable — candidate for extraction to a standalone package before `1.0`. |
| `lib/jpeg.grl` | Baseline and progressive JPEG decoder | Extra / Unstable — candidate for extraction to a standalone package before `1.0`. |
| `lib/math_glibc.grl` | glibc 2.44 reference implementation behind `math`'s exact parity tests | Extra / Unstable — not a second public math API; candidate for extraction to a standalone package before `1.0`. |
| `lib/net.grl` | Internal/advanced static-link IPv4 transport | Extra / Unstable — not a second public networking API; user code should use Tier A `socket`. |
| `lib/png.grl` | PNG decoder and encoder | Extra / Unstable — candidate for extraction to a standalone package before `1.0`. |
| `lib/zlib.grl` | DEFLATE / zlib compression, decompression, CRC32, Adler32 | Extra / Unstable — candidate for extraction to a standalone package before `1.0`. |
| `lib/zstd.grl` | Zstandard frame decompression (RFC 8878) | Extra / Unstable — candidate for extraction to a standalone package before `1.0`. |

Extracting these modules into standalone packages before `1.0` keeps the `1.0` standard library
focused, portable, and maintainable. Users who depend on them during `0.x` should expect import
paths or package boundaries to move in a pre-1.0 minor release (documented with package migration
instructions in `CHANGELOG.md`).

### Tier C: Low-Level Target Plumbing (`lib/sys/*` — 1 module)

| Module | Purpose | Stability |
|---|---|---|
| `lib/sys/grail_ffi.grl` (`module sys_grail`) | Explicit-import Grail wrapper over the versioned C OS ABI (`runtime/abi`) | **Low-level target plumbing.** Not auto-loaded and not part of the portable `1.0` user stdlib guarantee; evolves alongside `runtime/abi` (`include/grail/*`) and target OS bring-up. |

---

## 4. `grail.toml`, `grail.lock`, and Registry Compatibility

- **`grail.toml`:** Parsed as a strict TOML subset that rejects unknown tables and unknown keys so
  typos never fail silently. Documented tables (`[package]`, `[dependencies]`, `[dev-dependencies]`,
  `[exports]`, `[registry]`) and keys (`name`, `version`, `grl-version`, `entry`, `unsafe`, `trap_policy`, `ambient_host`,
  `inferred_public_effects`, `description`, `license`, `repository`) stabilize at `1.0`. New optional tables/keys may be added
  in minor releases; packages using them declare the required compiler range via `grl-version`
  (enforced with E6107).
- **`grail.lock` (currently format 2):** Deterministic JSON carrying `"lock": 2`, parsed-manifest
  SHA-256 digests, source descriptors (`root`, `path`, `git`, `registry`), archive hashes, and
  unpacked tree checksums. Builds only validate and replay locks (stale lock: E6108) and never
  silently rewrite them. Incompatible lockfile schema changes increment `"lock"`; `grail update`
  migrates lockfiles to the current schema.
- **Registry index protocol:** Append-only git index of JSON version lines; unknown fields are
  ignored so index metadata can evolve compatibly.
- **Compatibility-line resolution:** Registry dependencies must stay within one SemVer
  compatibility line (`1.x`, `0.minor`, or exact `0.0.patch`; `*` and cross-major ranges are
  refused).

---

## 5. CLI Flags, `--diagnostics-json`, and Tooling Protocols

- **User-facing CLI subcommands:** `build`, `check`, `run`, `test`, `fmt`, `doc`, `explain`,
  `edit`, `bindgen`, `debug`, `profile`, `cache`, `iface`, `sim`, `verify`, `new`, `add`, `remove`,
  `update`, `fetch`, and `tree` are the documented CLI surface. Primary flags (`-o`, `--target`,
  `--release`, `--lto`, `--fast`, `--debug`, `--no-debug-info`, `--shared`, `--staticlib`,
  `--check`, `--watch`, `--json`, `--diagnostics-json`, `--strict-refinements`,
  `--deny-ambient-host`, `--report checks`, `--report inputs`, `--report reuse`, `--report effects`, `--schedule`, `--reload`, `--affected`, `--reuse`,
  `--offline`) stabilize for `1.0`.
- **Internal / diagnostic flags:** Compiler-testing and internal flags (such as `--verify-facts`,
  `--range-facts`, `--fn-cache*`, `--forge-*`, `--f1-what=*`, and raw assembly invocation mode
  `grail OUT.s ENTRY.grl ...`) are **unstable** developer/CI flags and may change or be removed in
  any release.
- **Machine-readable JSON protocols (version 1):**
  - `grail check --json`, `grail build --json`, `grail test --json`, `grail fmt --json`,
    `--diagnostics-json FILE`, and the LSP share a single **version 1** JSON protocol
    ([docs/diagnostics.md](diagnostics.md)).
  - Within protocol version 1, new fields may be added compatibly; tools must ignore unknown fields
    and must not parse the human-facing `rendered` string.
  - Breaking changes to the JSON structure increment the protocol version field.
- **Diagnostic error codes:** Documented codes (`E0001`–`E0020`, `E6101`+, inspectable via
  `grail explain CODE`) keep their meaning once assigned and are not repurposed for unrelated
  errors.

---

## 6. Deprecation Window Policy

Deprecations are marked in source with `$deprecated` or `$deprecated("reason")`, which emits `warning[W0001]` (explained by `grail explain W0001`) across module boundaries and can be promoted to a hard error in CI with `--deny-warnings` or `GRAIL_DENY_WARNINGS=1`.

- **During `0.7.x` → `0.y` (pre-1.0):**
  - Grail prioritizes clean, final `1.0` contracts over carrying compatibility shims.
  - Removed or renamed syntax and APIs are documented in `CHANGELOG.md` migration sections and,
    where feasible, diagnosed by the compiler with an explicit message naming the replacement
    (for example, legacy `[T; N]`, prefix `*r`, postfix `!`, and `--overflow=wrap`).
  - Extra/Unstable modules (Tier B) and `lib/sys/*` (Tier C) may be extracted or modified in any
    `0.minor` release with a changelog migration note.
- **From `1.0.0` onward (`1.x`):**
  - Deprecated language features, Core standard library APIs (Tier A), or user-facing CLI flags
    remain functional with a deprecation warning for **at least two minor releases and six months**
    (whichever is longer), and are not removed until the next major release (`2.0.0`), unless
    earlier removal is necessary to fix a documented soundness or security vulnerability.
  - Versioned C library exports (`pub extern "C" as "name_v1"`) are never modified in place;
    breaking C signature changes publish a new versioned symbol (`name_v2`) while retaining
    `name_v1` during the library's own deprecation window.

### Pre-1.0 closure notes

The [pre-1.0 audit closure ledger](../research/experiments/audit48/README.md) records the
compatibility-relevant changes made while resolving its decisions. For source built against an
earlier compiler in this line, rebuild generated `.iface` files (current format 32), then:

- Replace the retired byte forwarders with methods: `bytes::find_byte(s, from, b)` becomes
  `s.find_byte(from, b)` (returning `u64?`, `None` when absent), `bytes::load_u64(s, at)` becomes `s.load_u64_le(at)`, and
  `bytes::copy_back(&mut v, d, n)` becomes `v.copy_back(d, n)`.
- Keep `$no_block FnOnce` on lock callbacks. A callback that transfers ownership is valid; one
  that leaves a blocking destructor for cleanup while the lock is held is rejected (`effect` or
  `cleanup` property diagnostic, E6220). Yielding is not blocking and keeps the lock held.
- Keep the type on forwarded results and handle them at the caller. `pool::with_class` can
  return owned results; eager fallbacks, discarded results and transfer of erased failures keep
  their existing restrictions. Error erasure carries an allocation or transfer cost where
  declared.
- Write one typed binding form (`x: T = v`, with optional `mut`), and group nested result types
  as `(E!T)` where required; do not add implicit error converters.
- `Thread.is_finished()` is an additive completion query; `try_join` remains the consuming
  result. `fs::write_atomic` can report a directory-sync error after the new bytes are already
  visible; inspect the error rather than assuming the old name is still present. A trap does
  not unwind or clean up locks.
- Windows callers receive `GRAIL_E_UNSUPPORTED` when asking the C ABI to switch a disk file to
  or from nonblocking mode.

Unchanged guarantees are not relaxed by these notes: unproved overflow and bounds checks stay,
typed failure sets remain distinct from erased `!T`, and 1.0 compatibility obligations begin
only at the 1.0 freeze described above.

---

## 7. Runtime, Target Tiers, and Bootstrap Policy

### Target Support Tiers

Aligned with [docs/platform-status.md](platform-status.md), [docs/releases.md](releases.md), and
[docs/design/foundations-plan.md](design/foundations-plan.md):

| Tier | Targets | Release Policy |
|---|---|---|
| **Tier 1 (Release-blocking)** | `linux-x86_64`, `linux-aarch64`, `windows-x86_64`, `windows-aarch64`, `macos-aarch64` | Every release ships a runnable native compiler toolchain qualified by running the native corpus on hosted CI runners for that OS and architecture. A Tier 1 failure blocks publication. |
| **Tier 2 (Tested, non-blocking)** | `linux-riscv64`, `macos-x86_64` | `linux-riscv64` is cross-built and tested under `qemu-riscv64-static`; `macos-x86_64` ships statically checked Mach-O object bundles (native execution requires an Intel Mac owner pass). |

Hardware-only claims (GPU Vulkan/D3D12/MoltenVK layout and readback gates, audio latency) are
qualified separately by the owner hardware pass ([docs/hardware-pass.md](hardware-pass.md)); if
unrun for a release, those claims are withheld rather than assumed.

### Runtime and Hot-Reload Policy

- The compiler (`compiler/*.grl`) and runtime (`compiler/runtime.grl` plus the target platform
  module `os-linux.grl`, `os-windows.grl`, or `darwin.grl`) are self-hosted in Grail and
  **co-versioned**: a `grail` binary expects matching runtime sources beside it or under
  `GRAIL_HOME`. Mixing a compiler binary with runtime sources from a different version is
  unsupported.
- `runtime/abi` (`include/grail/*`) defines a versioned C ABI contract for host integration.
- Hot reload (`grail run --reload` + `lib/reload`) migrates versioned, schema-checked state
  snapshots into a fresh worker process running the new build rather than patching live stack
  frames.

### Bootstrap and Reproducibility Policy

- **Self-hosted bootstrap only:** There is no Rust seed, no C-backend bootstrap, and no downloaded
  development compiler in release builds (`tools/release.mjs` refuses `GRAIL_COMPILER`).
- **Checked-in seed verification:** Releases build from `compiler/bootstrap/` (`manifest.json`
  schema 2, covering `x86_64`, `aarch64`, and `riscv64`), verifying both compressed and
  uncompressed SHA-256 digests. Tagged releases require a fresh seed matching the current
  `compiler/` sources (`bun tools/release.mjs seed --require-fresh`), verified by byte-identical
  self-compilation.
- **Reproducible builds:** Compiling the same sources with the same toolchain produces
  byte-identical binaries independent of project directory or stale `PWD` (gated by
  `tools/test-repro.py`).
- **Toolchain pinning:** Applications pin exact compiler commits or versions via
  `.grail-toolchain` and `bun tools/toolchain.mjs` ([docs/toolchains.md](toolchains.md)).
