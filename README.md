# Grail

A self-hosted language/compiler exploring explicit ownership, checked arithmetic and compact,
uniform syntax. The compiler and runtime are written in Grail and emit native assembly for
Linux **x86-64, ARM64 and RISC-V 64**, Windows **x86-64 and ARM64**, and macOS **AArch64 and x86-64**.

## Performance

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/overview-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/charts/overview-light.svg">
  <img alt="Grail performance overview: compile speed (build and check), release and development run times, and scheduler against C (clang, gcc), C++, Go, Rust and Zig" src="docs/charts/overview-light.svg">
</picture>

<details>
<summary><strong>Detailed charts: compile speed (4-job wall time), release &amp; dev run times, and scheduler</strong></summary>

### Compile speed (20-unit scaling projects, 4-job wall time)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/compile-scaling-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/charts/compile-scaling-light.svg">
  <img alt="Compile speed breakdown across syn1000, syn4000 and app2000 at 4 jobs" src="docs/charts/compile-scaling-light.svg">
</picture>

### Release builds — compute &amp; engine run time

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/release-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/charts/release-light.svg">
  <img alt="Release build compute benchmarks vs C, C++, Rust, Go and Zig" src="docs/charts/release-light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/engine-release-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/charts/engine-release-light.svg">
  <img alt="Release build engine benchmarks vs C, C++, Rust, Go and Zig" src="docs/charts/engine-release-light.svg">
</picture>

### Development builds — run time

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/dev-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/charts/dev-light.svg">
  <img alt="Development build run time vs Go, Rust dev and Zig Debug" src="docs/charts/dev-light.svg">
</picture>

### Work-stealing scheduler

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/scheduler-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/charts/scheduler-light.svg">
  <img alt="Scheduler performance vs Rust rayon and C++ oneTBB" src="docs/charts/scheduler-light.svg">
</picture>

</details>

Full methodology, instruction counts, and tables are in
[book/chapters/performance.md](book/chapters/performance.md) (charts generated from
`bench/results/*.json` via `bun tools/readme-charts.mjs`).

```grl
fn main() {
    mut data := []u8[10, 20, 30];
    data.push(40);
    println(f"{data[1]}");
    println(f"{data.pop().expect("data is not empty")}");
}
```

- **Learn:** [Grail by Example](book/README.md), an offline book with runnable Rust comparisons.
- **Reference:** [docs/reference.md](docs/reference.md), authoritative Grail language reference.
- **Stability:** [docs/stability.md](docs/stability.md), pre-1.0 vs 1.0 compatibility policy and standard library tiers.
- **Style:** [docs/style.md](docs/style.md), idiomatic Grail. See the [simplification review](docs/design/simplification.md) for trade-offs and migration from 0.7.1.
- **Agents:** [docs/agents.md](docs/agents.md), the check loop for coding agents; [docs/threat-model.md](docs/threat-model.md), what the compiler trusts and does not claim.
- **Build / cross-compile:** [compiler/README.md](compiler/README.md).
- **Semantics:** [compiler/NATIVE.md](compiler/NATIVE.md).
- **Tests:** `bun tools/test-native.mjs` and `bun tools/book.mjs check`.
- **Pin an app's Grail:** `.grail-toolchain` and `bun tools/toolchain.mjs`, see [docs/toolchains.md](docs/toolchains.md).
- **Owner hardware pass:** `bun tools/owner-pass.mjs --commit SHA` on each machine, see [docs/hardware-pass.md](docs/hardware-pass.md).
- **Cross-platform CI / release tooling:** [docs/tooling/cross-platform-ci.md](docs/tooling/cross-platform-ci.md).
- **LSP / debugger / profiler plan:** [docs/tooling/lsp-debugger-profiler.md](docs/tooling/lsp-debugger-profiler.md).
- **Sampling profiler (Linux x86-64):** `grail profile --rate N -- PROGRAM`; see
  [docs/tooling/profiler.md](docs/tooling/profiler.md).
- **Verified cross-platform status:** [docs/platform-status.md](docs/platform-status.md) distinguishes executed targets from scaffolding and cross-builds.
- **Cross-platform OS ABI (proposal/scaffold):** [docs/design/runtime-abi.md](docs/design/runtime-abi.md)
  and [runtime/abi/README.md](runtime/abi/README.md); `just abi-test` runs the C contract tests.
- **First Grail wrappers over the C ABI:** [docs/design/grail-ffi-runtime.md](docs/design/grail-ffi-runtime.md);
  `just ffi-runtime-test` (with a built `GRAIL_COMPILER`) builds, links and executes the Linux
  file/time/env, loopback TCP socket and process/thread tests.
- **Windows ABI evidence under Wine:** `just abi-wine-test` cross-builds the C harness with Zig,
  runs the metadata/reparse/DNS paths under Wine, and statically checks the macOS ARM64 call sites.
- **Owner decisions on language readiness (B1-B7):** [docs/design/decisions-b2-b6.md](docs/design/decisions-b2-b6.md)
  - separate compilation, ambient authority, blocking foreign calls, Windows I/O readiness,
  abort/unwind, closure captures and C FFI records, each with its alternatives and the condition
  that would reopen it.
- **Proposed numeric types:** [docs/design/numeric-types.md](docs/design/numeric-types.md) (partly implemented: sized integers, `f64`, `f32`, `char`).

## Installing on Windows and macOS

The compiler is a native program on both: `grail.exe` (PE32+) for Windows x86-64 and ARM64, and a Mach-O
`grail` for macOS AArch64 and x86-64. You need the compiler binary, the runtime sources it looks for
beside itself, and **LLVM** - there is no C runtime, no Visual Studio and no Xcode-only path in the
build.

- **Windows (x86-64, ARM64).** Install LLVM (`winget install LLVM.LLVM`, or `choco install llvm`). That is
  the whole toolchain: `clang` assembles, `llvm-ar` writes the import library and `lld-link` links,
  so no Windows SDK, no `.lib` files from Microsoft and no Developer Command Prompt are involved.
  Put `grail.exe` where it can find its runtime - beside a `compiler/runtime.grl` (a checkout works:
  `native\grail.exe` finds `..\compiler\runtime.grl`), or install the `lib/grail` tree and point
  `GRAIL_HOME` at it. Then:

  ```powershell
  grail.exe build --target windows-x86_64 hello.grl -o hello.exe
  .\hello.exe
  ```

  Source paths, module search and diagnostics accept `/` or `\`, and drive-letter (`C:\...`) paths
  count as absolute. The console is switched to UTF-8, so a Grail string prints as UTF-8 rather than
  in the ANSI code page.
- **macOS (AArch64, x86-64).** The Xcode command-line tools give `clang` and `ld`. The driver links
  with LLVM's `ld64.lld` by default; `GRAIL_LINKER=ld` selects Apple's own ld64. Point it at the SDK
  once:

  ```sh
  export GRAIL_SDK="$(xcrun --sdk macosx --show-sdk-path)"
  ./grail build --target macos-aarch64 hello.grl -o hello
  ./hello
  ```

  With `GRAIL_SDK` unset the driver still links: it writes a libSystem `.tbd` stub from the object's
  own undefined symbols, which is the same linkage scaffolding `tools/macos.mjs` uses on a Linux
  host, so a cross-built image is a real Mach-O executable with the libSystem dependency.

The evidence behind this section, per platform, is in
[docs/platform-status.md](docs/platform-status.md); the CI lanes that run these binaries on
`windows-latest`, `windows-11-arm` and `macos-15` are in [.github/workflows/ci.yml](.github/workflows/ci.yml).

## Release artifacts

Tagging `vX.Y.Z` runs `.github/workflows/release.yml`, which builds every target from the
checked-in bootstrap seed (no development compiler, no network) and publishes a GitHub release
with the artifacts below, one `SHA256SUMS` file, `release.json` provenance and a generated
`RELEASE-README.md`. The full procedure is in [docs/releases.md](docs/releases.md).

| Target | Artifact | Runs on |
| --- | --- | --- |
| `linux-x86_64` | `grail-VERSION-linux-x86_64.tar.gz` plus the raw compiler | Linux x86-64, static ELF; executed natively in the release lane |
| `linux-aarch64` | `grail-VERSION-linux-aarch64.tar.gz` plus the raw compiler | Linux AArch64, static ELF; executed natively on the AArch64 release runner |
| `linux-riscv64` | `grail-VERSION-linux-riscv64.tar.gz` plus the raw compiler | Linux RISC-V 64, static ELF; cross-built and smoke-run under qemu, not on RISC-V hardware |
| `windows-x86_64` | `grail-VERSION-windows-x86_64.zip`, `...-compiler.exe`, `...-objects.zip` | Windows x86-64: cross-built on Linux; the shipped compiler is qualified natively on `windows-latest` |
| `windows-aarch64` | `grail-VERSION-windows-aarch64.zip`, `...-compiler.exe`, `...-objects.zip` | Windows ARM64: cross-built on Linux; the shipped compiler is qualified natively on `windows-11-arm` |
| `macos-aarch64` | `grail-VERSION-macos-aarch64.tar.gz`, `...-compiler`, `...-objects.tar.gz` | Apple silicon (macOS 11+): linked with Xcode clang and qualified natively on `macos-15` |
| `macos-x86_64` | `grail-VERSION-macos-x86_64-objects.tar.gz` | Non-executable Mach-O objects, statically checked; no Intel Mac execution is claimed |

Build the compiler with `bun tools/native.mjs build` (Bun, Clang assembler and LLD required).
There is no Rust seed or C-backend dependency. `just book` builds and opens the offline book;
Rust is needed only to verify the book's Rust counterparts.

All five Tier 1 targets — Linux x86-64, Linux ARM64, Windows x86-64, Windows ARM64 and macOS Apple
silicon — have native CI and release qualification lanes (see
[docs/design/foundations-plan.md](docs/design/foundations-plan.md) for the full 1.0 status table
and [docs/platform-status.md](docs/platform-status.md) for per-platform evidence). Linux RISC-V 64
is cross-built and tested under `qemu-riscv64-static`, and macOS x86-64 ships statically checked
Mach-O object bundles. Historical research under `research/` records earlier design experiments.
