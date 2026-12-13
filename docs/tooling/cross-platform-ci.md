# Cross-platform build, test and distribution foundation

This document is the design and operating manual for Grail's cross-platform
foundation: it describes targets, detects host tools, builds, packages and signs
artifacts, and gates CI. The compiler backends live in `compiler/native.grl`,
`compiler/darwin.grl` and the `os-*` platform modules.

Tier 1 - gated on every push to `main` and shipped as runnable toolchains - is
**linux-x86_64**, **linux-aarch64**, **windows-x86_64**, **windows-aarch64** and
**macos-aarch64**, each executed on its own hosted runner. Tier 2 runs nightly:
**linux-riscv64** (cross-built, executed under qemu-user) and **macos-x86_64**
(Mach-O object bundles, statically checked).

## Support matrix

| Platform id | Tier | OS / CPU | Executed on | Artifact |
| --- | --- | --- | --- | --- |
| `linux-x86_64` | 1 | Linux / x86-64 | `ubuntu-24.04` | `grail-VERSION-linux-x86_64.tar.gz` |
| `linux-aarch64` | 1 | Linux / AArch64 | `ubuntu-24.04-arm` (and qemu nightly) | `grail-VERSION-linux-aarch64.tar.gz` |
| `windows-x86_64` | 1 | Windows / x64 | `windows-latest` | `grail-VERSION-windows-x86_64.zip` |
| `windows-aarch64` | 1 | Windows / ARM64 | `windows-11-arm` | `grail-VERSION-windows-aarch64.zip` |
| `macos-aarch64` | 1 | macOS / Apple silicon | `macos-15` | `grail-VERSION-macos-aarch64.tar.gz` |
| `linux-riscv64` | 2 | Linux / RISC-V 64 | qemu-user, nightly | `grail-VERSION-linux-riscv64.tar.gz` |
| `macos-x86_64` | 2 | macOS / x86-64 | not executed | `grail-VERSION-macos-x86_64-objects.tar.gz` |

`runnable` is an explicit field on every platform and on every lane result.
`windows-x86_64` and both macOS targets are `build-only`/`runnable: false`.
Wine may execute Windows test programs, but that does not make the object bundle
an executable release.

## Build lanes

| Lane | Host | Target | Execution | Required |
| --- | --- | --- | --- | --- |
| `native-linux-x86_64` | `linux-x86_64` | `linux-x86_64` | native | yes |
| `native-linux-aarch64` | `linux-aarch64` | `linux-aarch64` | native | yes |
| `cross-linux-aarch64` | `linux-x86_64` | `linux-aarch64` | qemu-user | yes |
| `cross-linux-riscv64` | `linux-x86_64` | `linux-riscv64` | qemu-user | yes |
| `native-linux-riscv64` | `linux-riscv64` | `linux-riscv64` | native | optional (self-hosted) |
| `cross-windows-x86_64` | `linux-x86_64` | `windows-x86_64` | static | yes (build/static) |
| `native-windows-x86_64` | `windows-x86_64` | `windows-x86_64` | static | optional |
| `cross-windows-aarch64` | `windows-x86_64` | `windows-aarch64` | native | optional |
| `native-windows-aarch64` | `windows-aarch64` | `windows-aarch64` | native | optional |
| `cross-macos-aarch64` | `linux-x86_64` | `macos-aarch64` | static | yes (objects) |
| `cross-macos-x86_64` | `linux-x86_64` | `macos-x86_64` | static | yes (objects) |
| `native-macos-aarch64` | `macos-aarch64` | `macos-aarch64` | static | optional |
| `native-macos-x86_64` | `macos-x86_64` | `macos-x86_64` | static | optional |
| `cross-macos-x86_64-native` | `macos-aarch64` | `macos-x86_64` | static | optional |

Linux cross lanes build the target compiler with the host compiler
(`grail --target ... compiler/*.grl`), assemble with `clang --target=...` and
link with `ld.lld -m ...`. Execution needs `qemu-ARCH-static`; when it is
missing, `bun tools/ci.mjs test --compile-only` still compiles, assembles,
links and verifies the ELF machine type, and the missing runner is reported.

The Windows lane uses `tools/windows.mjs`: it compiles the same compiler
sources with `--target windows-x86_64`, assembles COFF with `clang
--target=x86_64-pc-windows-msvc`, generates the short-import `kernel32.lib`
with `llvm-ar`, and links with `lld-link`. It never executes the image.

The macOS lanes compile with `--target macos-x86_64|macos-aarch64`, the
`darwin.grl` platform module and Mach-O assembly (`x86_64-apple-macos11` /
`arm64-apple-macos11`). Objects are inspected with `llvm-objdump --macho` and
`llvm-nm`; no macOS binary is executed.

## CI workflow and gating

`.github/workflows/ci.yml` gates every push to `main`. It holds `main`'s
concurrency group (a newer push waits, it does not cancel the run), so a run has
to finish in about an hour: no job may run past 50 minutes (`bun tools/ci.mjs
lint` enforces it). Its layers:

1. **tooling**: unit tests for the matrix, archives, packaging and signing,
   `bun tools/ci.mjs lint`, and the matrix/plan report.
2. **preflight**: checks the bootstrap seed; a seed whose source manifest
   predates the tree is a note, a seed whose bytes do not match is a blocker.
3. **language and tool suites**: runtime ABI, sanitizers, differential, LLVM
   backend (three shards), self-host, split emission, check removal, budgets,
   loans, interfaces, build cache, graphics, DWARF, LSP, profiler, formatter.
4. **tier-1 native corpora**, each with `GRAIL_TEST_SLOWEST` so a slow runner
   says where its time goes:
   - Linux x86-64 and AArch64: the whole corpus, four processes each;
   - Windows x64: the whole corpus in four parts; Windows ARM64: a fixed sixth
     (`GRAIL_TEST_SAMPLE=1/6`, chosen by case name) in five parts, because each
     case's compile and clang assembly take about 35 s on that runner;
   - macOS Apple silicon: a fixed half in four parts;
   - book examples, the C ABI fixtures and (Windows x64) the self-compile.
5. **static target checks**: Windows cross images, object bundles, Mach-O.

`.github/workflows/nightly.yml` runs once a day and on demand, in its own
concurrency group: the qemu suites (Linux AArch64 in three shards, RISC-V 64 in
twelve), the whole corpus on Windows ARM64 (sixteen parts) and macOS (eight),
the self-compile on both Windows CPUs, and the Intel macOS detection lane.

Release signing happens in the tag workflow when `RELEASE_SIGNING=true` (docs/releases.md, "Signing").
`.github/workflows/release.yml` is the tag-driven artifact pipeline described in
[docs/releases.md](../releases.md): it builds every target from the checked-in
bootstrap seed, runs the whole native corpus with each shipped tier-1 compiler on
its own runner, and publishes one GitHub release with per-target artifacts,
`SHA256SUMS`, `release.json` and a generated `RELEASE-README.md`.

## Windows cross lane (static)

`bun tools/ci.mjs build|test|package --platform windows-x86_64` cross-builds the
PE32+ compiler on Linux x86-64 and checks it statically: COFF machine,
`grail_entry`, every `__imp_*` slot backed by a short-import object, a
`kernel32.dll` import descriptor, console subsystem and a non-zero entry RVA.
Execution evidence comes from the `windows-native` lane on Windows itself (and
from `bun tools/windows.mjs check` under Wine on Linux).

## Target object bundles (non-executable)

```sh
GRAIL_COMPILER=/path/to/host/grail bun tools/ci.mjs objects --platform macos-aarch64
# dist/grail-0.1.0-macos-aarch64-objects.tar.gz
```

Each bundle contains `objects/grail.obj|.o`, `objects/hello.obj|.o`, gzipped
emitted assembly, `share/grail/objects.json` and
`share/doc/grail/OBJECTS-BUILD-ONLY.txt`. `objects.json` records
`kind: relocatable-object`, `executable: false`, `runnable: false`, the target
triple, object format (`coff`/`macho`), architecture, commit, stage0 digest,
compiler source digests and per-file SHA-256. The archive contains no
executable, dylib or `bin/grail`; verification rejects such entries. A
top-level `SHA256SUMS` sits next to the artifact.

Static checks before packaging:

- COFF: `Format: COFF-x86-64`, `IMAGE_FILE_MACHINE_AMD64`.
- Mach-O: `MH_MAGIC_64` with the expected `ARM64`/`X86_64` cputype,
  `LC_BUILD_VERSION` for macOS, and `_main` defined in `.text`.

No target binary is executed by this lane.

## Runtime ABI and graphics lanes

Two independent suites run on every push and do not need a Grail stage0:

```sh
bun tools/abi-test.mjs
make -C graphics test
bun test graphics/tests/shader_permutations.test.mjs
```

- `tools/abi-test.mjs` compiles and runs the OS ABI contract tests with the
  host C compiler: core/error/Unicode, the hosted Linux reference backend,
  generation-checked handles, POSIX and Windows path rules, and
  `-fsyntax-only` parsing for Linux x86-64/AArch64/RISC-V64, Win64 and Apple
  ARM64 headers. It reports the Linux oracle's check count and zero tracked
  allocations at shutdown.
- `make -C graphics test` builds the C RHI/null backend and runs the ABI,
  device and wire suites (219 checks). `shader_permutations.test.mjs` invokes
  `graphics/tools/shader.mjs` per permutation; without the pinned DXC it skips
  with an explicit reason instead of failing.

## Artifact naming

One scheme, generated by `tools/platforms.mjs`:

```
grail-VERSION-PLATFORM[-compiler][-notary].EXT
```

| Kind | Example |
| --- | --- |
| toolchain package | `grail-0.1.0-linux-aarch64.tar.gz` |
| raw compiler | `grail-0.1.0-linux-aarch64-compiler` |
| Windows compiler | `grail-0.1.0-windows-x86_64-compiler.exe` |
| cross-build assembly | `grail-0.1.0-linux-riscv64-compiler.s.gz` |
| Windows object bundle | `grail-0.1.0-windows-x86_64-objects.zip` |
| macOS object bundle | `grail-0.1.0-macos-aarch64-objects.tar.gz` |
| notarization input | `grail-0.1.0-macos-aarch64-notary.zip` |

`VERSION` (repository root) is the single version source; `GRAIL_VERSION`
overrides it for release builds. `SHA256SUMS` sits next to every artifact set.
`artifactPattern()` is the validation contract used by lint, packaging and CI.

## Package layout and installers

Every package uses the layout the compiler already expects:

```
grail-VERSION-PLATFORM/
  bin/grail[.exe]
  lib/grail/runtime.grl
  lib/grail/std/*.grl
  share/doc/grail/{README.md,LICENSE,CHANGELOG.md}
  share/grail/package.json          # version, commit, target, file SHA-256s
  install.sh                        # POSIX (Linux/macOS)
  install.ps1                       # PowerShell (Windows)
  share/doc/grail/WINDOWS-BUILD-ONLY.txt   # build-only Windows packages
```

Linux/macOS produce `tar.gz`; Windows produces `zip`. Both writers are internal
(`tools/archive.mjs`), sort entries, use `SOURCE_DATE_EPOCH` (default 0) and
write identical bytes for identical inputs, so packaging does not depend on the
host's `tar`/`zip`.

Install:

```sh
./install.sh "$HOME/.local"        # or DESTDIR=... ./install.sh /usr/local
powershell -File .\install.ps1 -Prefix "$env:LOCALAPPDATA\Grail" [-AddToPath]
```

The installers copy `bin/grail` plus `lib/grail/{runtime.grl,std/}` so an
installed binary finds its runtime without `GRAIL_HOME`.

## Toolchain and SDK detection

`bun tools/ci.mjs detect --all` reports, per platform:

- required build tools (`clang`, `ld.lld`, `ld64.lld`), with version when the
  tool supports `--version`;
- the SDK: system glibc on Linux, `xcrun --sdk macosx --show-sdk-path` on
  macOS, MSVC/mingw-w64 sysroot on Windows;
- signing tool and credentials by **name** only;
- the backend status (`implemented` or `blocked`) and missing tools.
- the QEMU runner for Linux cross lanes, including the local
  `.work/architectures/toolchain/usr/bin` fallback.

Environment overrides already used by the compiler are honoured:
`GRAIL_ASSEMBLER`, `GRAIL_LINKER`, `GRAIL_QEMU_X86_64`, `GRAIL_QEMU_AARCH64`,
`GRAIL_QEMU_RISCV64`, plus `GRAIL_COMPILER` for a tree-built stage0.

## Signing and notarization hooks

`bun tools/ci.mjs sign ...` is a dry-run by default: it prints the exact
commands and never resolves secrets. `--execute` resolves env values only for
the child process and never logs them.

- **Linux (optional)**: `GRAIL_GPG_KEY` enables
  `gpg --batch --yes --detach-sign --armor --local-user $GRAIL_GPG_KEY <archive>`.
  Without it the artifact is explicitly `unsigned`.
- **Windows Authenticode**: `WINDOWS_CERT_FILE`, `WINDOWS_CERT_PASSWORD`,
  `WINDOWS_TIMESTAMP_URL`; uses `signtool sign /fd SHA256 /td SHA256 /tr ...`
  or `osslsigncode sign -pkcs12 ...`. Archives are signed after extraction
  (`--binary <tree>/bin/grail.exe`).
- **macOS**: `APPLE_SIGNING_IDENTITY`, `APPLE_NOTARY_PROFILE`;
  `codesign --force --options runtime --timestamp`, then `ditto` to build the
  notarization zip and `xcrun notarytool submit ... --wait`. Stapling is only
  emitted for a `.dmg` (`--dmg`), because notarization tickets do not attach to
  bare CLI binaries.

## Reproducibility

- `SOURCE_DATE_EPOCH` controls archive timestamps (default `0`).
- Entries are sorted; tar uses ustar, zip uses stored entries with UTF-8 names.
- `share/grail/package.json` records version, platform, target, commit and the
  SHA-256 of every file.
- `build` writes `*.build.json` with the stage0 digest, source digests and
  observed binary format.

## Local commands

```sh
bun test tools/platforms.test.mjs tools/archive.test.mjs tools/sign.test.mjs
bun tools/ci.mjs lint
bun tools/ci.mjs matrix
bun tools/ci.mjs plan
bun tools/ci.mjs detect --all
bun tools/ci.mjs preflight --json

# With a working stage0 (published bootstrap or GRAIL_COMPILER):
GRAIL_COMPILER=/path/to/grail bun tools/ci.mjs build --platform linux-x86_64
GRAIL_COMPILER=/path/to/grail bun tools/ci.mjs build --platform linux-aarch64
GRAIL_COMPILER=/path/to/grail bun tools/ci.mjs test --platform linux-x86_64
GRAIL_COMPILER=/path/to/grail bun tools/ci.mjs test --platform linux-riscv64 --compile-only
GRAIL_COMPILER=/path/to/grail bun tools/ci.mjs package --platform linux-x86_64
GRAIL_COMPILER=/path/to/grail bun tools/ci.mjs build --platform windows-x86_64
bun tools/ci.mjs test --platform windows-x86_64
bun tools/ci.mjs package --platform windows-x86_64
bun tools/ci.mjs sign --platform linux-x86_64 --artifact dist/grail-0.1.0-linux-x86_64.tar.gz
bun tools/abi-test.mjs
make -C graphics test
bun test graphics/tests/shader_permutations.test.mjs
```

Exit codes: `0` ok, `1` usage/internal, `2` not applicable to this host,
`3` blocked (backend or stage0), `4` missing dependency, `5` failure.

## Current gaps

1. **Windows ARM64 is slow to compile.** Each corpus case takes about 35 s on
   `windows-11-arm` (14 s compiling, 20 s in clang's assembler, which the
   internal assembler would replace once it writes COFF for ARM64), so `main`
   gates on a sixth of the corpus there and the nightly run takes all of it.
2. **No hosted RISC-V 64 runner.** RISC-V 64 runs under qemu-user nightly;
   native RISC-V 64 remains an optional self-hosted lane.
