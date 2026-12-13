# Targets: certify the compiler, the execution target and each foreign boundary separately

**Decision.** Make Linux x86-64 the required 1.0 host. Aim for Linux AArch64 on the
same terms, initially on 4 KiB pages. Require real hardware on every supported ABI.
Keep Linux RV64 and Windows x86-64 as tested ports and both Macs as build research
until promoted. **None** earns a soundness certificate from 0.6.0. Do not reduce the
language on weaker ports or infer support from an object, a CI job name or an emulator.
Even `println(42)` breaks RV64 release linking here, and an absent C symbol “links”
on both Macs. Adopt [synthesis §6](../synthesis/README.md#6-dependency-order-and-stop-conditions)
including default rejection of unsupported targets. No earlier decision needs reversing.

## Reproduce from the root on Linux x86-64

```sh
ulimit -c 0
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/targets/run.py
```

[run.py](run.py) is a **snapshot**, not a release gate. Python 3 stdlib; fresh temporary
project, output and `GRAIL_CACHE_DIR` per compile, two workers at run time. A changed
answer (including a fix), timeout or wrong image fails. Optional missing tools give
`SKIP`, not evidence. Here: compiler SHA-256 prefix `dc3a73b5f674`, compiler sources
`2d7da2a1`, 4 KiB pages, 16 MiB shell stack limit, Clang/LLD 23.1.5 including
`ld64.lld`, `lld-link`, `llvm-nm`, QEMU static 11.1.3 (`$HOME/.local/qemu-static/usr/bin`
then PATH), Wine 11.23 Staging in an empty temporary prefix. No SDK. A few minutes;
not timing evidence. No execution of invalid inputs: `borrow` is check-only,
`absent` link-only; misalignment, recursion and overflow are **defined runtime checks**
in otherwise legal programs. No Mach-O execution.

## What shipped, what ran

Compare [platform status](../../../../docs/platform-status.md), [native backend](../../../../compiler/NATIVE.md),
[release policy](../../../../tools/release.mjs) (`POLICY`, `build`, `verify`),
[release jobs](../../../../.github/workflows/release.yml) and [CI jobs](../../../../.github/workflows/ci.yml).
Jobs below are configured checks, not testimony they ran. Inventory of the local
`dist/release-v0.6.0-01a26d93` and this Linux compiler's `build --target T`:

T | Package / workflow claim | Default native backend here | LLVM `--release` here
---|---|---|---
`x86_64` | supported ELF, native release suite + CLI | ELF64 host | links and runs
`aarch64` | supported ELF, native Arm release suite | ELF64 QEMU | links and runs QEMU
`riscv64` | supported ELF, QEMU compiler smoke + compile-only release check | ELF64 double-float QEMU | **fails ThinLTO**; runs with `--lto=off`
`windows-x86_64` | build-only; PE compiler `.exe`, zip **and** objects; separate windows-latest native job | PE32+ x64, Wine | explicit refusal
`macos-aarch64` | build-only Mach-O objects; separate macos-15 native job | arm64 MH_EXECUTE via stub | explicit refusal
`macos-x86_64` | build-only Mach-O objects; signing dry-run, not Arm job | x64 MH_EXECUTE via stub | explicit refusal

The **programs** in the table were built by the released Linux x86-64 compiler, not
by a CI compiler. As a separate manual compiler smoke, for `t=aarch64` and `t=riscv64`,
from a fresh temporary directory with the root as `GRAIL_HOME`, the corresponding
`dist/.../linux-$t/grail-0.6.0-linux-$t-compiler` under `qemu-$t-static` reported
`--version` = `grail 0.6.0` and wrote assembly with `--target "$t" out.s p.grl
"$GRAIL_HOME/compiler/runtime.grl" "$GRAIL_HOME/compiler/os-linux.grl"` (hello,
private cache). Not a hosted build, install or bootstrap test. Windows ARM64 is outside
these six: static backend code exists, not a published lane.

## Results by guarantee (not proofs)

13 positive images per native backend, 13 more per **checked** Linux LLVM backend
(`--release --overflow=checked`, RV throughout this paragraph adds `--lto=off`).
The Linux profiles run all 13 each; Windows runs 11 in Wine; the Macs only link.
Another three Linux builds test implicit release overflow. Thus 120 positive links,
92 executions with all tools, excluding build/check negatives and manual probes.
The runner checks machine type, PE stack reserve and RV ELF float ABI, not just exit status.

Guarantee / witness | x86-64, AArch64, RV64 Linux (native backend and checked LLVM) | Win64 native backend under Wine | Both macOS backends
---|---|---|---
`hello` | 42 | 42 | static only
Ordinary u64 MAX + dynamic zero + 1 | named arithmetic overflow, SIGABRT; **implicit release prints 0** | named overflow, exit 134 | unverified
Atomics | widths, orders, litmus exact | same | unverified
SIMD `load_aligned` | named 16-byte failure, SIGABRT | named failure, exit 134 | unverified
C layouts, byval and register exhaustion | all 37 output lines match | same | static only
`thread::spawn` owned closure | 13 | 13 | linked; unsupported in source
`thread::spawn` captures local borrow | Owned diagnostic | same | same (both)
Recursion 1,000 | 1000 | 1000 | static only
Main / task exhaustion | both print `before`, `error: stack overflow`, exit 134; **main location only on native** | linked, no reliable result | static only

Witness names in [runner](run.py): `rows` selects exact sources from
[tests/native-cases.json](../../../../tests/native-cases.json). `align` uses two adjacent
indices, at least one misaligned however the base is placed. This tests the public
checked operation, **not** arbitrary unsafe loads or over-aligned allocation.
[Atomics](../../../../tests/atomics) `widths`, `orders`, `litmus` match `.expected`
(59 + 4 + 11 lines): narrow wrap even checked (V03), release/acquire message passing
(0 bad in 20,000 rounds), contested CAS, weak CAS and add (48,000 each). Not proof
of SC, progress or optimal fences; neither store-buffering nor the patched emulator
used here. See [book caveat](../../../../book/chapters/concurrency.md#atomics-and-memory-orderings).
[FFI](../../../../tests/ffi) `byval_records` (25, 4–40 B, mixed/HFA, stack, indirect,
copy and return), `abi_edges` (7), `extern_records` (5, mixed offsets 0/4/6/8, size 16)
use Clang-built `shim.c`, `-O1 -ffreestanding -fno-stack-protector` for the matching triple,
and fixed [oracles](../../../../tools/test-ffi.mjs). Hand declarations inside explicit
unsafe boundaries, not bindgen approval. This resolves [D06](../ffi/README.md) for the
sample: Win64 byval **calls work**, not blanket refusal as in [book:134](../../../../book/chapters/ffi.md#L134).
It says nothing about byval callbacks, other shapes, shared libraries or B01–04.

**Stack inventory.** Main follows the environment on Linux (QEMU supplies a guest stack;
not measured); Windows PE reserve reads 8 MiB; no Mac main size inferred. Default task
reservations, not promised usable bytes: [Linux](../../../../compiler/os-linux.grl#L736)
8 MiB with 4096 excluded; [Darwin](../../../../compiler/darwin.grl#L685) code for 8 MiB
with 16384 excluded; [Win64](../../../../compiler/os-windows.grl#L2471) `CreateFiberEx`
64 KiB initial commit, 8 MiB reserve. Dedicated threads separately request guarded
body stacks (8 MiB default; [design](../../../../docs/design/threads.md)); `thread`
tests join, not capacity. [Main diagnostic algorithm](../../../../docs/design/main-stack-overflow.md)
is heuristic, not a general defense against jumping a guard. Exploratory Wine only:
build `main` and `task` as in the runner, `timeout 25 wine ./out.exe` in the same
private prefix; observed `before` then exit 1 without report on main and timeout on task.
Not stable gates or attributed to Windows; runner deliberately only links those two PE cases.

## Defect / regression ledger

Use `run.py` for exact inputs and flags. Individually, from a fresh temporary directory,
write `sources[name]` as `p.grl` and run `GRAIL_CACHE_DIR="$PWD/cache" "$GRAIL" build
-o out.exe --target T [flags] p.grl` with the environment above. Y = safe Grail alone,
N = unsafe, T = tooling. Target vetoes bar that claim, not unrelated ports.

* **T1 X/Y — RV64 release build veto.** `hello` = `fn main() { println(42); }`,
  `--release`: `ld.lld: ... cannot link object files with different floating-point ABI`;
  driver misleadingly says it needs ld.lld. Also observed with explicit `--lto=thin`,
  `--whole-program` or `--overflow=checked`. In `out.exe.modules`, assembled
  `runtime.o.s.o` has ELF `e_flags & 6 = 4`; `ld.lld -r runtime.s.ll.0.o -o lift.o`
  gives 0. Both parts feed the link. [cli.grl](../../../../compiler/cli.grl#L1582)
  passes `-march=rv64imafd -mabi=lp64d` but a lifted bitcode member (`llvm-dis`)
  lacks the `target-abi=lp64d` module flag Clang emits for C. Preserve ABI **and** ISA
  through LTO, check every member; don't just patch ELF headers. Until then refuse
  ThinLTO by name on this toolchain. Flip to hard-float on both, `42` and checked
  corpus including mixed C calls under ThinLTO; keep native/no-LTO and deliberately
  mismatched-object rejection. Not claiming all LLVM versions fail.
* **T2 W/N — false Mac link success.** `absent` declares and calls
  `extern "C" fn absent_probe(x:u64)->u64;` in `unsafe`. With no SDK the driver
  exits 0 on both Macs: `_absent_probe` appears in the executable **and in its own
  generated `libSystem.tbd`**; `llvm-nm -u out.exe` confirms the import. All four
  other targets refuse. [Stub generation](../../../../compiler/cli.grl#L1305) is
  documented scaffolding, not a real provider. No crash asserted. Block runnable
  packaging; allow mock link only as explicitly marked inspection output. Flip to
  real-SDK missing-provider rejection; retain valid `shim.o` and SDK hello.
* **T3 X/Y — Mac scheduler veto, source inference only.** `litmus` and `task`
  link; no claim they execute. [Scheduler startup](../../../../compiler/runtime.grl#L6095)
  spawns workers, [thread start](../../../../compiler/runtime.grl#L4977) aborts on clone
  failure; [Darwin lowering](../../../../compiler/native.grl#L49751) calls
  [rt_thread](../../../../compiler/darwin.grl#L435) returning −38. Dedicated `thread`
  instead has an Unsupported path (`rt_os_threads() == 0`, runtime:5062), not a
  working scheduler. Reject target; require real worker start/join, contention,
  task guard, cancellation and TLS tests before enabling. Keep Owned rejection.
* **T4 X/Y — larger Linux pages, conditional source defect.** `task` on 16/64 KiB-page
  AArch64: `rt_os_stack_reserve` calls mprotect with base + 4096, not page aligned,
  then aborts on error. Not reproduced on hardware. Gate even otherwise green builds
  by supported page set; derive page/guard size from OS, audit protection, recycling,
  signal matching and dedicated stacks. Require shallow task success and named deep
  trap on 4/16/64 KiB systems before claiming them.
* **T5 P/Y — `main` location loss**, not a new safety veto. Require nonempty,
  correct source site on checked release as on native, preserve stack failure status
  and `shallow`. Do not turn an unrelated fault into a stack report.
* **T6 D/T — stale policy.** Compare table, `release-*.json`, PE imports/sections
  (`llvm-readobj --coff-imports --sections out.exe` on `thread`) and fixtures to
  [status](../../../../docs/platform-status.md), [Windows](../../../../docs/design/windows-backend.md),
  [Mac](../../../../docs/design/macos-backend.md), [scheduler](../../../../docs/design/scheduler.md)
  and [compiler README](../../../../compiler/README.md#L110). Windows is not objects-only;
  release-policy claims of missing worker support are stale, as are 256 KiB and
  single-worker descriptions (source has worker pool, fibers and completion port;
  [os-windows.grl](../../../../compiler/os-windows.grl)). Mac **emission** exists.
  Generate docs and artifact labels from the same evidence; never promote from prose.
* **Existing S21 W/Y, global veto:** `overflow` repeats [A10](../overflow/README.md)
  across the Linux profiles above; require trap everywhere and explicit `wrap_add`
  control. V03 is distinct, documented; require checked atomic overflow to return
  None without a store, named wrap for today's [widths](../../../../tests/atomics/widths.grl).

## Design competition

Three defensible policies: require a complete platform bundle (minimum state and no partial
support), certify a host then trust its SDK and driver for all optional features (easy
cross-builds, one badge), or **require the full host gate and separately pinned boundary
evidence**. Don't split ordinary language semantics into capabilities. Host alone loses
on `absent`, [strict `edit(R)`](../ffi/README.md) and [DXIL-only](../gpu/README.md);
all-or-nothing would hold back a checked CPU compiler because of an unrelated shader.

`policy_model()` enumerates all 16 subsets of four matching receipts for one hypothetical
port: H (entire host), C (one audited strict binding), V and D (one SPIR-V and DXIL
package respectively). Five requests: plain `hello`, C checksum, either GPU through
already trusted runtime primitives, or an editor using all three extensions. **5/80**
bundle admits vs **40/80** host-only vs **21/80** with the exact requirements
(8 + 4 + 4 + 4 + 1). Thus 16 needless refusals vs 19 missing-proof approvals relative
to that contract. With another ABI's C receipt and DXIL substituted for SPIR-V,
only hello and D pass. A policy truth table, not a defect frequency or artifact verifier.

### 1.0 tiers and promotion matrix

* **1, supported host and target:** Linux x86-64 required; Linux AArch64 first promotion
  candidate, ship as 2 unless it clears exactly the same gates. Each needs H below
  for the actual release bits on native runners. Missing H for x86 blocks the release;
  otherwise demote or delay. No emulator waiver, no `--release` alias to dev.
* **2, executed research only:** Linux AArch64 pending H, RV64, Windows x86-64.
  Require format/ABI checks, clean builds, repeatable output/trap/negative corpus on
  hardware or a named emulator, explicit profile gaps and pinned failures. RV must
  fix T1; test RV64IMAFD/LP64D on silicon. Windows must supply a checked optimizing path,
  real Windows stack, unwind, TLS and concurrency results. Wine isn't a substitute.
* **3, inspection only:** macOS Arm and Intel separately. Require machine, section,
  symbol and relocation checks and reproducible tool provenance; mock links marked.
  Need real SDK imports, signing/loader and execution on each architecture to leave 3;
  require working threads and both backends for 1. No promotion by CPU family.
  No evidence = no listed port. This study alone does not qualify even all static checks.

Only 1 may be selected by `build`, `run`, package install or agent defaults. Keep 2/3 in
compiler research CI with explicit artifact inspection and isolated test harnesses; never
ship their compiler as runnable. This preserves synthesis's fail-closed 0.6.1 requirement.

Gate | Required on **each** claiming row, against the same source and shipped binaries | Missing or divergent
---|---|---
H: compiler host | clean install + CLI, native bootstrap fixed point, same imported/local/transitive positives and negatives, code/message/span uncached vs fresh modular vs warm reuse off/on through edits and undo | no host label
H: execution target | supported OS, CPU baseline/features, loader, page sizes, TLS and calling ABI pinned; native and optimizing checked suites, supported LTO modes, ledger veto flips and controls, correct values, error paths, trap kind/order/site and cleanup, feature floor on minimum hardware | no target label
H: layout and runtime | independent layout and alignment audit incl. narrow fields, SIMD and unaligned controls, stack probes across large frames, guard/limit and shallow/deep tests main/worker/task/dedicated; hardware ordering litmus, lowering audit, affinity, join/drain, cancellation and wake/reuse stress with sanitizers | no target label
Cross edge | certified compiler host **and** target plus build here, inspect architecture/ABI/imports, run there against native oracle (including target conditionals); never equate host with target | reject that pair
C per mode | target C compiler checks prototypes, sizes, offsets, alignments, enums, byval, calling convention, register exhaustion, callbacks and linked provider; reject wrong twins; reviewed ownership/retention, TLS and drain tests | refuse unverified binding/mode
GPU per binary/permutation | match host wire layout/stride/order and artifact hash separately for SPIR-V and DXIL, reject mutated packages, dispatch on real Vulkan/D3D12 and fence CPU-oracle readback | no verified package or typed launch

### Implementation, costs and falsifiers

Issue versioned receipts for host build, target runtime and cross edge. Bind to compiler,
source closure, runtime, ABI and feature floor, OS/SDK/sysroot, linker/LLVM version,
flags and providers. Include binary, entry, layout, compiler options and permutation
for each GPU claim. Transitive requirements come from checked imports, target branches,
generated glue and link closure, **not** caller assertions. Reject unknowns before
emission or launch; name missing gate, target, site, dependency and mismatched key in
the agent receipt. No implicit emulation, CPU-specific tuning, unsafe opt-out or hidden
fallback. Keep OS page and CPU feature checks at startup where deployment can differ.

* [Blood](../blood/README.md), generics and builds: share target-independent checks
  only when observed declarations, lookups and `@if`/CTFE facts agree. Key specializations,
  layout, literal pools, link providers and tests separately. Cold CI pays each cross edge,
  hardware lane, C compilation and shader permutation; cache validated facts by complete key.
  Ordinary edit overhead should scale with changed dependencies, not installed targets.
* One gate resolver over those records, no per-expression target subtyping. No annotations
  on `hello`, atomic or task code. Pin target/profile once in the build; explicit reviewed
  contracts per foreign binding, wire schema per package. Trade manifest and verifier
  complexity for no feature dispatch at each call or per GPU lane.
* [Memory](../memory/README.md), loans and SIMD: validate alignment, addressability and
  range proofs for actual target lanes, never borrow proof from x86 unaligned success.
  Keep cold guard checks, page probing on large frame growth and checked arithmetic;
  benchmark removal only against checked baselines. [Async](../async/README.md), drop and
  concurrency: stationary stack ≠ affinity; preserve live loans, publish/acquire handoffs,
  drain borrowers before reuse even on traps. No `GRAIL_TASKS=thread` certification.
* Veto on a changed SDK, stale contract, wrong ABI/ISA, skipped hardware lane or bad shader
  still being approved; mutate one input at a time. Merge gates if an allegedly optional
  mode can break ordinary code while disabled. Compare cold/edit p50/p95, bytes, peak RAM,
  throughput and GPU readbacks on pinned hardware before adding paths; reject speedups
  that lose trap/order parity or regress outside noise. A complete passing lane promotes
  a port regardless of this ranking. No cache parity suite, sanitizers, real weak-memory,
  GPU, SDK, installer or cross-OS performance study here: this runner alone promotes none.
