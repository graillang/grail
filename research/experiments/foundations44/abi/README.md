# Binary boundaries: rebuild Grail, version the edge

**Decision for 1.0: no stable Grail ABI and no standard plugin ABI.** Distribute Grail packages
as source. Compile and link a checked set with one pinned toolchain. Even patch releases may
change the private ABI. Promise interoperable, explicitly named **C exports** on independently
qualified targets, not that a particular library will keep exporting yesterday's functions.
Let an application version a small C protocol today. For agents and games, reload a **state
snapshot into a new worker**, not code into live frames. Make reproducible artifacts a separate,
testable toolchain guarantee. No decision in [the synthesis](../synthesis/README.md) needs reversing.

## Reproduce

From the repository root:

```sh
GRAIL=$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler \
GRAIL_HOME=$PWD GRAIL_JOBS=2 python3 research/experiments/foundations44/abi/run.py
```

[run.py](run.py) is the exact repro, including all generated files, argv and diagnostic checks.
Linux x86-64; compiler SHA-256 `dc3a73b5f6749e3deb29a32f1f3c51a6abbd650e4fbaeb4c99b3e00ea820e952`,
clang/lld 23.1.5, GNU binutils 2.47, rustc 1.98.0, Zig 0.14.1. Missing tools print SKIP;
CI claiming these rows must require them. Each invocation gets a fresh temporary `GRAIL_CACHE_DIR`
([V11](../drop/README.md)); no warm hits masquerading as determinism. Snapshot assertions should
flip deliberately during repairs. Only known matching C calls run. No invalid Grail client, mismatched
object pair or stale function pointer is run.

## What 0.6.0 produces

### Calling convention and identity

- `symbols()` compiles two modules. `sim::seven(f64,u64,u64,u64,u64,u64,u64) -> f64`
  uses only `a + g.f64()`. Native `sim.o` saves `%rdi` to the first frame slot, takes argument
  seven from `16(%rbp)`, computes in SSE and moves the result from `%xmm0` to `%rax`. Not the
  platform C convention: SysV would use `%xmm0` for the double and have six integer registers
  left. See [call ABI, **Progress**](../../../../docs/design/call-abi.md#progress), not its
  historical heap-overflow-arguments description. This is not a claim about optimized LLVM calls.
- `pub fn field(r: &Row) -> u64 { r.x }` with public `u64` fields `x,y` then `y,x`:
  same `f_sim_field`, same getter source and nominal signature, load at byte **0 then 8**.
  Named initialization `x:31,y:7` works as source in both. Reusing the first offset on second
  storage would read 7. This is not a demonstrated cache hit or cross-version miscompile.
- `interfaces()` checks `use sim;` and `fn main() { print(sim::tick(4)); }` against
  `module sim; pub fn tick(x: u64) -> u64 { x + 3 }`. `check --module-root . main.grl
  --interface i` writes `i/sim.iface`: magic `GRIF`, byte 4 = 17. `iface dump` reports checked
  overflow, target, six registers then stack, inline plain records, `dyn` size 16 align 8
  (data, vtable), signatures, facts, source hash and digest. `iface roundtrip` identical;
  `build --interface i --verify` succeeds. A stale `3 → 5` fails verification. `iface dump`
  rejects version-byte 16 and 18 with distinct format messages, one byte edited at offset 10
  with a trailer digest error, first 30 bytes alone as truncated. These are mutations, not old
  compilers. A digest detects damage, not a missing semantic field or a dishonest writer.

### Reproducibility and debugging

`repro()` recreates just `sim.grl` and `main.grl` above (one declaration per line) under `aa`,
`aa` again, then sibling `bb`, deleting the whole build directory between runs. Same compiler,
stdlib location, relative paths, output basename, jobs and tools. `PWD` follows actual cwd.
`build [flags] --module-root . main.grl -o app`; compare **entire ELF bytes**, no normalization.
`readelf` checks for a decoded `sim.grl:2` row and for `DW_TAG_variable` anywhere in the file.

Flags | Clean repeat | Moved | Line row | Variable DIE
---|---|---|---|---
default | equal | different | yes | no
`--debug` | equal | different | yes | yes
`--no-debug-info` | equal | equal | no | no
`--release` (ThinLTO) | equal | equal | yes | no
`--release --no-debug-info` | equal | equal | yes | no
`--release --lto=off` | equal | equal | yes | no

Both differing profiles contain the project root; `objcopy --strip-debug` makes each triple
identical. That's a localization control, **not** a fix. `--no-debug-info`, release and release
plus that flag still embed the absolute `$GRAIL_HOME/lib/scalar.grl`. A fourth clean build at
`aa`, changing only the nominal `PWD` to `$GRAIL_HOME` in the build environment (as with an
inherited environment and `subprocess(..., cwd=...)`, still fresh cache), drops that absolute
path in favor of `lib/scalar.grl` in both native no-debug and ThinLTO. Both binaries differ.
See `site_relative` in `compiler/native.grl:3511` and the separate [position churn](../builds/README.md).

### Libraries

`libraries()` builds `plug.grl` via `build --shared` and `build --staticlib`, each development
and release. `nm -Dg --defined-only` on `.so` and `nm -g --defined-only` on `.a` give exactly
`step_v1` (`pub extern "C" as "step_v1" fn tick`) **and `private_cb`** (`extern "C" fn`, no
`pub`); no ordinary `pub fn plain` or runtime globals. The driver localizes a merged archive
member or generates an ELF version script with a local wildcard and uses `-Bsymbolic`
(`compiler/cli.grl:4938–5050`). This controls visibility, not API version negotiation.

A single Python `ctypes` host loads separate paths and calls `uint64_t step_v1(uint64_t)` once
per provider: **40 → 41 (Grail dev) → 42 (Grail release) → 43 (Rust cdylib) → 44 (Zig)**.
Each adds one on these inputs. Host owns the word. Providers stay mapped. See also
`tools/test-lib-export.mjs` for existing C and Grail host tests, [docs/ffi.md](../../../../docs/ffi.md)
for `dlopen`/`dlsym`, thread adoption and TLS switching. This path demonstrates a useful subset,
not safe general dynamic calls (B01), a stable runtime across DSOs or safe `dlclose`.

## Defects and regression rows

Using the [ledger](../synthesis/README.md#1-defects-and-release-vetoes) notation; only S03 is a
release veto here. X = hard build failure, M = memory safety, D = documentation, P = policy/API gap;
Y = safe input, C = safe caller of a marked target, T = artifact/boundary. New IDs local to this study.

ID | Severity / safe? | Exact trigger, baseline → required regression
---|---|---
ABI1 | X / Y | `symbols()`: `a.grl` exports `b_c`, `a_b.grl` exports `c`, both `pub fn (x:u64)->u64` adding 1 and 2 respectively. `both.grl` imports both on separate lines, prints each at 1. Modular check passes; native and release link fail `duplicate symbol: f_a_b_c`, `--whole-program` assembler `symbol defined twice`. Require two distinct definitions, builds and results 2,3 in all modes; keep `c → z` control. Not S05: no generics, truncation or observed silent merge.
ABI2 | P/D / T | `libraries()` above: even the non-public callback is exported on all four builds. The [changelog](../../../../CHANGELOG.md#L82) describes public exports but `docs/ffi.md` treats an extern definition as a C symbol. Not a demonstrated bypass of Grail source privacy. Require an explicit export list; keep `step_v1`, hide callback, ordinary public function and runtime. Test internal callback via address separately.
ABI3 | D/P / Y | `repro()` release rows vs “no debug information” in `book/chapters/cleanup-and-boundaries.md` and `cheatsheet.md`, and driver `compiler/cli.grl:1673`. Tables are intentional ([changelog](../../../../CHANGELOG.md#L189), `compiler/llvm.grl:14052`); correct prose. Require explicit no-debug to remove DWARF everywhere or reject the combination, keep release lines otherwise. Not a promise to redact trap paths.
ABI4 | P / Y | `repro()` moved roots and stale `PWD` above. No general cross-root promise found; a reproducibility gap and machine path disclosure, not proof of incorrect code. Require all six triples plus both stale-`PWD` controls byte-identical per profile with mapped roots. Keep accurate positions.
S03 | **M / C** | `interfaces()`: change `pub fn` to `pub unsafe fn`. Fresh modular `check --module-root . main.grl` accepts the direct call; add `--no-cache` and it rejects. Require the latter diagnostic on all paths and retain ordinary call. No execution. [Checker](../checker/README.md) isolates missing function safety metadata; digest and format checks above cannot detect this.

## Rival designs on a concrete edit

An old renderer scans `x` of three provider-owned particles. The provider originally stored
`[x,y]`, now reorders or adds `z,w`. `evolution()` enumerates every permutation of prefixes
of length 2, 3 and 4 (2 + 6 + 24), using distinct values. No width, endianness, meaning or
ownership changes. This deliberately favors resilience. Counts are possibilities, not frequencies.

Old client's rule | Correct without rebuilding | Cost in this model
---|---:|---
Guess from symbol, keep offsets | 1/32 | 31 wrong scans, no diagnostic. Reject this rule.
Freeze the record or check exact layout | 1/32 | Refuse the other 31 or keep v1 storage/converters. Direct indexed loads; no metadata reads.
Swift-like resilient layout | 32/32 | Ask for stride and offset once per scan, then variable-stride loads. No extra buffer. Best case, not a Swift benchmark.
C `read_x_v1` on opaque provider | 32/32 | One boundary call, three output stores (24 B) plus client reads; producer knows its own layout. Could instead move the reduction into the provider.

- [Rust linkage](https://doc.rust-lang.org/reference/linkage.html) separates compiler-dependent
  artifacts from `cdylib`; a `cdylib` alone doesn't stabilize Rust types or export names. Take
  the rebuild freedom plus explicitly named C entries. [Zig](https://ziglang.org/documentation/0.14.1/#extern-struct)
  likewise makes external layout an explicit choice (`extern struct`, `export fn`). Neither
  solves evolution for a by-value C record: adding a field can change even the register class.
- [Swift library evolution](https://www.swift.org/blog/library-evolution/) is a serious option
  for independently shipped frameworks. Distinguish ABI stability from module stability (textual
  import surface) and library resilience. Non-frozen types can evolve behind metadata/accessors;
  `@frozen` buys layout knowledge by constraining evolution. The model approximates the best
  hoistable case, not Swift's actual lowering. A general Grail version also needs stable value
  operations, unknown enum cases, witness and dispatch evolution, metadata lifetimes, and rules
  for old inlined/generic bodies and effects. **Even zero dispatch overhead** would not make
  outstanding loans, suspended frames or compiled-in constants upgradeable. No requirement here
  for independently updated system frameworks justifies freezing those contracts.
- Prefer source rebuild internally and **application-specific**, coarse C operations where
  rebuilding the consumer is impossible. Use frozen C structs only with a new version for a
  changed schema. Per-element C callbacks would make a poor rendering loop. No claim C copies
  always win: a hot direct shared scan is a reason to rebuild together, or specify a separate
  fixed column format. The two successful models solve the same narrow problem differently.

## Proposed contract and cost

### 1. Private by default, including `pub`

`pub` controls source access. No cross-toolchain linking of Grail objects, serialized compiler
IR, interfaces or archives of private definitions. No guarantee for register assignment, padding,
field offsets, tag/niche choice, `dyn`, closure, task, exception/error, allocator, drop or TLS
representations, synthesized names or debug encodings. Keep language-level guarantees (e.g.
fixed-array contiguity and `distinct` representation equivalence within its target), honor layout
queries and key their consumers. No raw snapshots or host pointer sharing with GPU. A compiler
can unbox, reorder private storage where semantics permit, scalarize, use SIMD registers, inline
or remove arguments without exporting these decisions. Destruction order remains semantic.

- **Contain now:** restore S03's required bit, bump GRIF (e.g. 18), invalidate old records
  and disable unsound replay as in S04. Refuse collisions before emission with both origins.
  Reject an explicit incompatible interface; a private cache miss rebuilds. No migration
  that guesses missing safety data. Re-run uncached, fresh modular and warm with edits and undo.
- **After contract parity:** use [the six identities](../synthesis/README.md#5-cross-study-redesigns-to-test).
  Version envelope grammar separately from checker rules, producer build digest and target mode.
  Require exact supported versions, lengths, mandatory fields, source and dependency roots,
  canonical digest and package trust pins **before** installation. Hash full contracts, including
  scoped binders, move, defaults, safety, retention, invocation and cleanup effects, grants and
  negative lookups. Generic bodies and inline/constant reads are separate dependencies. Publish
  a versioned review projection for agents, not a second path to import unchecked declarations.
- Each private link requirement names a nominal definition, complete specialization, observed
  contract and **lowered** ABI (target/features, layout, passing and return modes, glue, compiler,
  backend, flags, runtime). Require exactly one matching provider; close over thunks, descriptors,
  sites and native inputs before atomic publication. Rebuild changed dependents, not every caller
  on a private body edit. Use length-prefixed tagged components (e.g. `1:a3:b_c` vs `3:a_b1:c`)
  in the canonical key; spell a compact reserved ASCII digest in objects, compare full keys on
  hits and reject distinct keys sharing a symbol, even across modules. Never depth truncate.
  Keep readable qualified names and a demangling map for tooling; stop splitting on `_`
  (`compiler/cli.grl:10351`). Do not encode positions or whole implementation hashes in call names.

### 2. Make C exports deliberate

Require an audited export manifest (exact external name, prototype, convention, schema and
contract digest). Export *only* listed public C definitions. A private callback can have a
C-callable address without a globally discoverable name. Reject duplicate names or collisions
with reserved internals. Generate a header and target C assertions; verify actual export set,
prototype, layout and calling behavior against the built artifact, not a header alone. Refuse
unverified modes per [FFI](../ffi/README.md) B01–04. Guarantee the same verified fixed contract
across compiler upgrades **on that platform ABI**, not across triples or arbitrary libc versions.
Keep existing versioned [OS headers](../../../../include/grail/grail_abi.h) and graphics RHI
as separate customers, not the Grail runtime layout or a plugin namespace.

Example application protocol, **not** another language ABI: a fixed `game_query_v1` C function
returns status and fills caller-sized scalar metadata (major, minor, supported bits, state schema).
Check pinned binary, dependency closure, target and prototype evidence *before loading*; loader
constructors already execute code. Query only a trusted provider. Reject unknown major, missing
required features, wrong sizes or absent required exports before dispatch. Add optional functions
under fresh names; keep every old contract intact or use a new major. Authorize only explicitly
reviewed versions. Batch `step_v1` work. Use checked byte spans, fixed-width integers, opaque
provider-owned handles, same-provider destruction, explicit status → `Result`, no borrowed storage
past return, suspension or unwinding across C. A matching name/version cannot prove behavioral
compatibility. Raw calls remain unsafe; generated wrappers and grants stay subject to package policy.

### 3. Reload data, not code pointers

Keep the host, editor and GPU owner alive. Build a candidate in parallel; give it no live grants.
At a tick barrier close admission, drain issued work, checkpoint versioned logical data with schema,
length and digest, migrate a copy and replay a deterministic test tick without external effects.
Atomically switch routing and authority to a fresh generation only on success. Before commit,
on failure discard the candidate and resume the old state; do not promise rollback after external
writes. Reject stale replies; recreate resources from descriptions. Include old/new roots, schema,
trust delta, migration and replay result in the agent receipt. Never deserialize native frames,
handles, loans, closures, vtables or return addresses. Process separation alone is not a sandbox.

For trusted native extensions keep images pinned until process exit. Even logical retirement needs
an admission gate plus counted tickets acquired **before** enqueue, released on completion or
confirmed cancellation, including retained callbacks and GPU fences. `evolution()` permutes begin,
end, fence, close, retire after one CPU and one GPU submission, requiring begin before end and close
before retire. Late use means retirement precedes end or fence. Close alone: **18/30** bad; no
currently running callback: **8/20**; require zero tickets: **0/12**. A queued callback can begin
later. Timeouts do not establish quiescence. Also drain child tasks, registrations, TLS cleanup and
destructors before storage reuse; if proof is missing, don't reuse. Respect trap containment and
[GPU](../gpu/README.md) per-binary wire checks. This model proves neither unloading nor progress.

### 4. Reproducible builds, not frozen output across upgrades

For each qualified target, require identical **unsigned** binaries, libraries, debug companions
and exported manifests from the same locked sources and generated inputs, toolchain (including
linker, sysroot, native libraries and shader tools), target features, logical output names,
profile, semantic options and declared environment. Vary checkout, tool installation and cache
roots, jobs, traversal order, warm history, locale, clock and `PWD`. Remap project, dependency
and stdlib paths to disjoint virtual roots before emitting *any* table or LLVM metadata. Sort
by canonical keys, pin seeds and epoch, normalize archive names/headers, disallow undeclared
build inputs. Derive a deterministic debug ID over canonical sections excluding the ID itself;
bind final file digests in the receipt. Sign separately. No byte promise across different inputs,
versions, platforms or for private cache internals.

Keep V19: code references stable site slots, regenerate span tables separately. Emit debug line,
inline and variable-location data from the final lowering; mark optimized-out values unavailable.
Keep runtime checks and trap reporting independent of DWARF policy. Debuggers resolve virtual
paths via source digests and locate the matching image **and generation**, never a guessed name.

### Costs, falsifiers and limits

- Compile: hashing, sorting and validating contracts and link closure consume build time and
  storage; tool upgrades rebuild the graph. No public resilience thunks or metadata on every
  type. Shadow against cold checks, measure clean/edit p50 and p95 plus memory and text size;
  coarsen reuse if checking the keys costs more than rebuilding. Never relax equivalence.
- Runtime: no required indirection inside the program. C marshalling, ownership checks and TLS
  transitions at the edge; IPC, snapshot copies, drains and two live generations during reload.
  Batch once per tick, not per entity. Measure frame-tail latency, peak memory and time to first
  replacement tick against restart and pinned in-process providers before choosing a game default.
- Annotation/checker: zero ABI annotations for internal functions. Exporters pay for manifests,
  wrapper contracts, migrations and header tests. One checked interface encoder, link validator
  and target-specific FFI audit rather than general resilient layout and version subtyping.
- Stop on any mixed-provider acceptance, cold/warm disagreement, hidden export, bad migration,
  stale reply, lost trap location, unequal pinned artifacts or wrong C result. Test a full
  old-host/new-provider and reverse matrix before certifying any target. Reopen a standard plugin
  ABI if multiple independent applications need the same services and version negotiation, can
  pass upgrade, failure and drain tests across compilers, and worker reload misses measured budgets.
  Reopen native resilience if real binary-only frameworks need idiomatic Grail types and outperform
  the batched edge at acceptable build and checker cost.
- One compiler, one host, small programs. No cross-version binary execution, actual unload,
  Swift build, GPU dispatch, multi-host determinism or timings here. Only the executable matrix
  tests reproducibility; the archive tests check symbols. The models omit real synchronization,
  TLS and device behavior. Costs above are design consequences and proposed measurements.
