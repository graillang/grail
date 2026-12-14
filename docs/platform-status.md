# Cross-platform status

Last verified: 2026-11-13 on branch `gaps-native-platforms` (base `b336d65`). The Windows and macOS
rows below are new evidence: the compiler itself now runs natively on both, and both operating
systems have a native CI lane. The FFI, tooling and language rows were re-checked on `main` at
`ca88104` (`bun tools/book.mjs check`, `bun tools/test-ffi.mjs`, `bun tools/ci.mjs lint`); the
graphics numbers are the earlier evidence, which these increments do not change.

This page distinguishes what has actually been built and executed from scaffolding and
static inspection. A cross-built object is not platform support. A header parsing is not a
backend. A project that has a port plan is not a port.

## Target matrix

The compiler emits for the six target rows below: the three Linux ELF targets, Windows x86-64,
Windows AArch64, and macOS x86-64/AArch64, and the *compiler itself* is a native program on Windows
x86-64, Windows ARM64 and both macOS targets. The native lanes in
[CI](../.github/workflows/ci.yml) use `windows-latest`, `windows-11-arm`, `macos-15`,
`ubuntu-24.04` and `ubuntu-24.04-arm`. The Linux cross runs use qemu-user; hardware results
are separate evidence, not inferred from static tests.

| Target | Compiler output | Execution evidence | Status |
| --- | --- | --- | --- |
| Linux x86-64 | ELF | native tests, CLI checks, book checks, byte-identical self-host | **Executed (native)** |
| Linux AArch64 | ELF native and cross images | native corpus on `ubuntu-24.04-arm` (CI and release); qemu-static used for cross-checks, bootstrap self-host and FFI fixtures | **Tier 1: native corpus on ubuntu-24.04-arm (CI and release)** |
| Linux RISC-V 64 | ELF cross-image | cross-build and ELF machine checks; qemu-static used for self-host and the FFI fixtures | **Cross-build + qemu checks** |
| Windows x86-64 | PE32+ console images, COFF objects, kernel32 imports, Win32 OS layer; the **compiler itself** as `grail.exe` | `bun tools/windows.mjs check` (the `tests/windows-cases.json` programs execute under Wine: thread join, wake, FFI out-parameters, seven-word calls, a C callback abort); `bun tools/windows.mjs selfhost` runs the native compiler under Wine: it builds hello end to end, and its stage 2 is byte-identical to the Linux compiler's; `grail build` on this host links a PE image with lld-link that runs under Wine | **Tier 1: native corpus on windows-latest (CI and release)** |
| Windows AArch64 | PE32+ compiler and programs, COFF objects, Win64 imports | Checked native and LLVM images; the shipped compiler runs the native corpus on `windows-11-arm` | **Tier 1: native corpus on windows-11-arm** |
| macOS AArch64 | Mach-O objects and executables, libSystem layer, platform-module runtime; the **compiler itself** as a Mach-O binary | `bun tools/test-macos.mjs` statically; the compiler object is linked with Xcode clang on `macos-15`, where the shipped compiler runs the native corpus | **Tier 1: native corpus on macos-15** |
| macOS x86-64 | the same Mach-O output for Intel | `bun tools/test-macos.mjs` statically; the Intel Mac owner pass below | **Object bundles; not executed** |

Linux x86-64 runs the full compiler and runtime suites locally and in CI; Linux AArch64 runs its
native corpus on `ubuntu-24.04-arm` in CI and release. Linux RISC-V 64 builds, passes ELF checks,
and uses `qemu-riscv64-static` for self-hosting, the FFI fixtures and the nightly corpus suite. Windows x86-64 has `.pdata`/`.xdata`, a
Win32 console/files/argv/time layer, Win32 threads and address waits (`CreateThread`, joins through
`WaitForSingleObject`, futex operations mapped to `WaitOnAddress`/`WakeByAddress*`), the same
green `Scope`/`Task` scheduler Linux runs, with Win32 fibers; `spawn`, `task_scope`, `parallel_map`, sleeps and offloaded file I/O execute
under Wine, and so do the other executed programs. Windows AArch64 has PE/COFF images and `.pdata`/`.xdata` frame records,
and its threads, processes and sockets run on `windows-11-arm`. COM has a
22-check/11-Wine branch implementation that is not yet integrated on `main`; its remaining limits
stay open. Grail-internal calls still use the private register convention;
Win64 is used at import boundaries. The Windows release ships both compilers as toolchains,
each published only after it has run the native corpus on its hosted runner (docs/releases.md).

### Porting a program from Linux to Windows

Task semantics carry over unchanged: `spawn`, `join`, `task_scope`, `parallel_map`, cancellation
and the blocking host operations behave the same, a task runs until it yields or blocks, and a
task parked in `sleep_ms`, `read_fd`/`write_fd` or an offloaded file operation does not stop the
others. Three things a Linux program may have relied on by accident do not carry over:

- **Interleaving order.** Linux works the run queue with one scheduler thread per CPU (clamped to
  4-64), so two ready tasks can run at the same time. Windows has one scheduler thread, so its
  queue is FIFO and an interleaving is deterministic - but portable code must not depend on either.
  Depend on "runs until it yields or blocks", on scope/join, and on the blocking handoff.
- **Cost, not behaviour.** A task costs a fiber (64 KiB committed inside 256 KiB reserved) instead
  of a 256 KiB mapping, and a blocked task costs the only scheduler thread instead of one of the
  pool's.

The Windows machine-level gaps this increment closed were found by running the compiler itself on
it, and each one made a real program fail:

- **`mremap` emulation.** The allocator keeps every block of 512 KiB or more in a mapping of its own
  and grows it in place with `mremap`. Windows now moves the payload to a fresh mapping and releases
  the old one, as the Darwin module already did, so a vector or string can pass 512 KiB.
- **Freeing a large block.** The unmap path reaped a joined thread's handle and took the allocator
  lock to do it, while the allocator's own free of a large block already holds that lock - a
  self-deadlock, so the process hung at scope exit.
- **`host::exe_path`.** It read `/proc/self/exe`, so on Windows it answered with nothing and `grail
  build` could not re-invoke itself. It is now a platform hook: `GetModuleFileNameW` on Windows,
  `_NSGetExecutablePath` on macOS, `/proc/self/exe` on Linux.
- **Stack reserve.** A PE image reserved 1 MiB of stack (Linux gives 8 MiB) and the compiler
  overflowed it. `tools/windows.mjs` and `grail build` link with `/stack:8388608`.
- **Paths and the console.** `grail build` treats `\` as a separator and `C:` as an absolute path,
  so source paths, module search and link inputs work in both spellings, and the Win32 console is
  set to UTF-8 (`SetConsoleOutputCP`) so a Grail string prints as UTF-8 rather than as ANSI.
- **Wide-character paths.** Every file and process entry point is the `-W` one, so a name outside
  the system code page is no longer mangled: `CreateFileW`, `CreateDirectoryW`, `DeleteFileW`,
  `RemoveDirectoryW`, `GetFileAttributesW`, `GetCurrentDirectoryW`, `GetModuleFileNameW`,
  `CreateProcessW`, `GetCommandLineW` and `GetEnvironmentStringsW`, plus `FindFirstFileW` for
  directory streams (which `host::list_dir` never had on Windows). Conversion happens in one place:
  the platform layer takes UTF-8 and produces UTF-16 in a fixed arena, refuses a path that is not
  UTF-8 with `EINVAL` instead of replacing bytes, and turns a wide result back into UTF-8. A child
  process gets a UTF-16 command line (MSVC quoting rules applied to units) and a UTF-16 environment
  block with `CREATE_UNICODE_ENVIRONMENT`. `bun tools/windows.mjs check` runs
  `win-unicode-paths` under Wine: Latin-1, CJK and emoji file names, a non-ASCII directory and
  working directory, a non-ASCII argument, and the `EINVAL` refusal. `tools/test-windows.mjs` also
  fails the suite if any case's object imports an ANSI entry point.

- **TCP sockets.** Winsock is started once per process, sockets are overlapped, a receive or a send
  is settled from the request's own event by an offload thread (a task parks and a worker stays
  free), `connect` is ConnectEx (with `SO_UPDATE_CONNECT_CONTEXT`), and an accept is a blocking
  `accept` on an offload thread. `lib/net.grl` works unchanged: `win-sockets-echo` runs a full loopback echo under Wine,
  non-ASCII text included. UDP has no portable operation to reach it and stays unimplemented, and a
  server task that accepts in a loop while other tasks connect does not finish under Wine - see
  *Sockets: what is verified, and what is not* in docs/design/windows-backend.md.

Still open on Windows: UDP and file metadata beyond existence. A task blocked reading a socket or
an anonymous pipe ends its wait when its scope is cancelled (CancelIoEx; PeekNamedPipe polling).

macOS has a libSystem layer and a platform-module runtime, and links frameworks and ad-hoc
signatures with static LC_LOAD_DYLIB/CodeDirectory verification. It also emits shared Mach-O
dylibs with explicit `--export` symbol lists, `@rpath/...` install names and `LC_RPATH` entries;
`tools/macos.mjs` reads back `LC_ID_DYLIB`, the export/import sets and RPATHs. Cross-linking from
Linux (`grail build --target macos-aarch64|x86_64`) requires a real SDK (`GRAIL_SDK` or `SDKROOT`);
on a Mac the compiler uses Apple's `ld` and the SDK of Xcode or its command-line tools by itself.
Apple-silicon execution evidence comes from the hosted `macos-15` runners; an ad-hoc signature proves
integrity, not trust - the Developer ID and notarization steps run when the owner configures them.
Grail-internal calls still use the private register convention; the C ABI is used at imports. The
macOS images must not be run on Linux.

## Native qualification

`GRAIL_TEST_COMPILER` names the host executable, not a Linux cross compiler. Run
`bun tools/test-native.mjs TARGET --jobs 2` from a clean checkout with that variable set.
The same suite checks exact output, traps and diagnostics using the platform runtime;
`SIGABRT` maps to Windows process status 134. Report failures and skipped counts with the
commit, runner image, architecture, SDK and compiler SHA-256. Cross-built packages are not
certified by that build alone. Windows ARM64 `grail build --release` lifts the program to
LLVM and uses Clang -O2 and lld-link ThinLTO; `--lto=off` keeps separate COFF objects.

For Intel Mac tier 2, repeat the `native-toolchains` Mach-O object build with
`target="macos-x86_64"` and output `grail-intel.o`. On an actual Intel Mac confirm
`uname -m` is `x86_64`, install Bun and Xcode command-line tools, and run:

```sh
export GRAIL_SDK=$(xcrun --sdk macosx --show-sdk-path) GRAIL_LINKER=ld
clang -arch x86_64 grail-intel.o -o grail-intel
export GRAIL_TEST_COMPILER=$PWD/grail-intel
bun tools/test-native.mjs macos-x86_64 --jobs 2
```

Do not count Rosetta or a signature check as this pass. RV64 tier 2 runs the sharded
`linux-cross` corpus on QEMU in the nightly workflow; run `GRAIL=$(bun tools/native.mjs build) python3 tools/test-rv64.py`
for the positive and negative mixed-C ABI controls.

## Runtime ABI

`runtime/abi` has a versioned C contract for errors, handles, paths, files, directories, time,
environment, processes, sockets, threads and dynamic loading, plus a tested Linux reference
backend. All **95 public ABI functions** are now defined on Windows and macOS; the fail-closed
stub translation units are gone. `bun tools/abi-test.mjs` cross-compiles seven objects per target
with 95/95 symbols and pinned layouts. A C harness executes 47 Windows metadata, symlink,
non-blocking and DNS checks under Wine; 11 COM checks execute separately; macOS calls remain compile-only.

`lib/sys/grail_ffi.grl` is the first Grail-language wrapper over this ABI: explicit `File` handles,
`FileStat`, byte views, `CStr`, `T|?Error`, and stat/time/env plus loopback TCP socket calls, executed on x86-64 and
assembly-checked on AArch64/RISC-V by `bun tools/test-ffi-runtime.mjs`. It is explicit-import,
not auto-loaded.

## FFI and v3 ABI

The FFI is implemented and executed (`docs/ffi.md` is the contract): `extern "C"` declarations with
`unsafe` calls, symbol renaming and link notes; scalar, float (by call and by callback) and
narrow-integer parameters and results, extended and re-extended per target;
`f32`/`f64` and narrow C-layout record fields written at their own width; byte/string views, `CStr`
and bare `.cptr()`/`.cptr_mut()`/`CPtr::null()`; the address of a Grail-owned `@c struct` as a value
(`r.cptr()`/`r.cptr_mut()`), so a struct can point at another struct and a record of embedded
records is an array of structs; opaque handles, nameable across modules and comparable by identity,
including a record of handle fields as an array of handles; C-layout `@c struct` values by
pointer and as by-value *results* (SysV eightbyte classes, AAPCS64 HFAs, RV64 flattening, nested
records and float fields included); records passed by value as *arguments* spelled `v: byval R` on
SysV x86-64, AAPCS64 and RV64; out-parameter slots (`slot: &mut H`) for handles, bare pointers and
`extern "C"` records, the last being the C `R *` a callee fills in place; calls of seven to nine
word arguments through the target's registers and then the outgoing stack; variadic C calls; C
callbacks and `cfn` function pointers including the COM-shaped seven-argument slot; and
`dlopen`/`dlsym`/`dlclose` on the three Linux targets through a per-thread host-TLS bridge (any runtime thread)
or, on Windows x86-64, through ordinary `LoadLibraryA`/`GetProcAddress` imports.

`bun tools/test-ffi.mjs` holds 19 executable fixtures; on a host with the qemu runners all 57
fixture instances execute (19 on x86-64 alone, 38 reported link-only without a runner), and the
`ffi-out-params`, `ffi-call-words` and callback-abort sources are also `tests/windows-cases.json`
cases that execute under Wine on Windows x86-64.

Still refused with a diagnostic rather than approximated: a `byval` record parameter on a C
callback; variadic callbacks; callback results that are function pointers; the address of a
*temporary* record (`cptr needs a named record`); and dynamic loading on macOS. `byval` works on
every ABI, Win64 included (executed under Wine; Windows ARM64 follows AAPCS64 and is cross-built). The C headers under `include/grail` are the runtime ABI contract.

## Graphics and shaders

Implemented and tested: the versioned C RHI ABI, the null and SDL3 window backends, wire
structures, offline HLSL→SPIR-V/DXIL reflection, shader permutation enumeration and real
per-combination compilation, key→bytecode library resolution, a headless Vulkan device probe,
and a Vulkan backend with device/queues, bindless layouts, buffers, textures, command buffers,
submission, graphics and compute pipelines, indexed and indirect draws, depth and MSAA resolves,
offscreen readbacks, and a swapchain with acquire/present and a draw path. `make -C graphics
test` runs 450 host checks; `vk-surface` runs 162 checks on a real 320×240 swapchain, and
`vk-smoke` 613 and `vk-cache` 47 on hardware, with zero validation messages through teardown.

D3D12: built for x86_64-windows with `zig cc` (MinGW-w64 headers) and executed by
`make -C graphics d3d12-smoke` under Wine with vkd3d-proton on the host GPU (Wine's built-in
vkd3d stops at shader model 6.2; the offline DXIL is 6.6). It covers a headless device and its
feature level, one direct queue and its fence timeline, 2D render-target textures and views,
command lists, tracked-state barriers, clears, viewport/scissor, submit, texture readback, DXIL
shaders, graphics pipelines on the contract root signature (push constants as root constants,
frame constants as a root CBV), frame-constant slots, upload/readback/device buffers, vertex
and index buffers with input layouts matched to the shader's reflected semantics, reverse-Z
depth attachments and depth state, and plain and indexed draws: 162 checks, including exact
clear readbacks, a 64x64 draw of the offline `core/fullscreen` + `core/solid` DXIL that matches
the shader on every pixel, and an indexed `core/triangle` drawn near then far where the depth
test keeps the near colour and the depth buffer reads back exactly 0.75. The bindless tables
are one shader-visible resource heap (sampled images, storage buffers) and one sampler heap
holding the thirteen fixed samplers; `core/frame_setup` runs as a compute pipeline and writes
all 256 storage-buffer words exactly, and `core/tonemap` samples an uploaded HDR texture within
1/255 of ACES: 221 checks. Flip-model swapchains on an SDL3 window's HWND: `make -C graphics d3d12-present` (on a
display, with DXVK's DXGI) acquires, clears, reads back exactly, presents and resizes: 319 checks.
4x MSAA with a resolve at end of pass matches the single-sample draw byte for byte (241 checks
in the smoke test). Storage
images, indirect draws and dispatches, mesh pipelines, semaphores and compute/copy
queues return `GR_ERROR_UNSUPPORTED`. No real Windows host has run it.

Not implemented: Metal (returns `GR_ERROR_UNSUPPORTED`), mesh and ray-tracing pipelines, and a
complete renderer. The null backend validates contracts only.

## Reproducing Linux compiler output

Build from the project root and set `GRAIL_HOME` to the toolchain root. Runtime site
records and debug source paths use the actual working directory rather than the
inherited `PWD`. Sources under the project and toolchain are named relative to those
roots, e.g. `src/main.grl` and `lib/scalar.grl`; the DWARF compilation directory is `.`.
Open the debugger from the project and add the toolchain root to its source search path.
External absolute inputs outside both roots keep their spelling.

`GRAIL=$(bun tools/native.mjs build) python3 tools/test-repro.py` checks complete ELF
bytes on Linux x86-64 across clean builds and project moves with the same tools,
output basename and inputs. It checks stale `PWD` separately, runs each image and
verifies the program's decoded source row and debug variable information.

## Tooling

Implemented: deterministic native/cross build runner, platform matrix, packaging and checksums,
signing hooks, install scripts, CI plan/lint; DWARF `.debug_line` tables plus typed parameter and
local locations for Linux x86-64 and CodeView line tables with typed symbols for Windows x86-64
(`grail build --debug`; the default optimised `grail build` carries the line tables and function
ranges, also on AArch64 and RISC-V; read back with `grail debug lines` and `grail debug info`); the language
server `tools/lsp/main.grl` (JSON-RPC over stdio, full-text sync, compiler-sourced diagnostics,
same-file definition) with its stdio test; the sampling profiler `grail profile` for Linux x86-64
(ITIMER_PROF in the program's own runtime, ELF `.symtab` attribution, no `perf`); `grail build`
one compiler run per module on Linux x86-64, AArch64 and RISC-V (`--split` keeps the older parts
shape, x86-64 only); and the authority model (`lib/authority.grl`, `--deny-ambient-host`). Not implemented: debugger attach, breakpoints and DAP; profiling on other
targets; hosted macOS release artifacts.

## Applications

Abundance and Borg Agent have landed port inventories and staged boundaries. Abundance CPU
math, FNV-1a, world envelope, landscape digest, ABWCACH8/9 containers, full cache-body decode,
the ABCP2 checkpoint container, the entity table, the job-priority policy and the deterministic
job executor, asset dependency ordering and the RHI wire framing and a Vulkan host that returns an exact 64/128/191/255 clear readback are ported with bit-exact C++ parity:
**313 exact values across nine programs**
(the older 237 figure covered the increments before the job executor). Borg Agent has JSON,
wire, TOML/config, local-session ownership, JSON-RPC dispatch and local-IPC
addressing/lifecycle rules and journal persistence/cursor rules: **921 reference lines across eleven suites**; the socket syscalls themselves are still open. RHI/renderer/editor and remaining Borg OS services are still open.

## Bootstrap seed set

The compiler/bootstrap seed set `42efb7f` is published and verify-green, but it predates the
compiler increments that landed on 2026-11-10 (strict bool, `FnMut`, `byval`, out-parameters, the
sampler, per-module emission), so a refresh is in progress before it can be called current. Until it
lands, every suite builds stage 0 from that seed and recompiles the current `compiler/` sources, which
is what the verification commands below do.

## Verification commands

```sh
bun tools/test-native.mjs       # Linux native/rejection corpus
bun tools/abi-test.mjs          # runtime C ABI and reference backend
bun tools/windows.mjs check     # Windows COFF/PE static checks + the Wine executions
bun tools/windows.mjs selfhost   # grail.exe under Wine: hello end to end, self-compile == Linux
bun tools/windows.mjs compiler   # the compiler as grail.exe (PE), cross-built
bun tools/native.mjs compiler --target macos-aarch64   # the compiler as Mach-O
bun tools/test-macos.mjs        # Mach-O objects/images, frameworks, signatures, driver links
bun tools/test-ffi.mjs          # @c structs/handles/callbacks/byval/out-params
bun tools/test-ffi-runtime.mjs  # Grail File/Error wrapper over the C ABI
bun test tools/platforms.test.mjs tools/archive.test.mjs tools/sign.test.mjs
bun tools/test-debug-lines.mjs  # Linux x86-64 DWARF line rows and `grail debug lines`
bun tools/book.mjs check        # every book example, Grail and Rust, with expected output
bun tools/test-authority.mjs    # capability values and `--deny-ambient-host`
bun tools/lsp-test.mjs          # the language server over stdio
bun tools/test-profile.mjs      # sampling profiler attribution (Linux x86-64)
bun tools/split-test.mjs        # the per-module build agrees with --whole-program, on every Linux target
make -C graphics test           # RHI C ABI, null/SDL window, shader library, graph (450)
make -C graphics vk-surface     # swapchain, acquire, draw, present (GPU; 162)
make -C graphics vk-smoke       # Vulkan device core, shader modules, pipeline cache (GPU)
make -C graphics vk-probe       # Vulkan device/capability probe (GPU)
make -C graphics shader-check   # real DXC/SPIR-V artifacts and reflection
make -C graphics perm-test      # shader permutations
just abundance-test             # Abundance bit-exact parity (313 values, 9 programs)
just borg-test                  # Borg reference-line parity (1014 lines, 12 suites)
```

## Windows ARM64: unwind records and the frame-constant table

An ARM64 PE object carries one `.xdata` unwind record per function, and the windows suite checks
them (length positive and 4-aligned, frame-pointer pair saved, `mov fp, sp` present). Each record's
frame is the function's own frame constant: the prologue loads `.F<unit>_<n>` into `x10` and
subtracts it, and the unwind pass writes that same value as `.seh_stackalloc`. The suite therefore
requires the table one-to-one with the functions and compares every record against its entry, so a
table that disappears fails the build instead of skipping the comparison. A frame constant is named
in its unit's namespace (`.F<unit>_<n>`, not `.F<n>`) so two units' sizes cannot decide each
other's displacements.
