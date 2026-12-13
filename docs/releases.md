# Cutting a Grail release

A release is one annotated tag pushed to `main`. The tag workflow builds every
target that this tree can honestly produce, verifies what it can, and attaches
the artifacts, one `SHA256SUMS` file, `release.json` provenance and a generated
`RELEASE-README.md` to a GitHub release. Release builds start from the checked-in
bootstrap seed: no development compiler is downloaded, and `tools/release.mjs`
refuses `GRAIL_COMPILER` outright.

## Cut a release

1. Bump `VERSION` and add a `CHANGELOG.md` entry in the same commit; merge to `main`.
2. Make sure the bootstrap seed matches the compiler sources: `bun tools/release.mjs seed
   --require-fresh` must pass (the tag workflow refuses a stale seed). If it does not, reseed
   with `tools/reseed.sh` (or `bun tools/bootstrap.mjs update all` on a host where all three
   seeds execute) and land that first.
3. Check the release tool locally:

   ```sh
   bun tools/native.mjs build          # stage1 from compiler/bootstrap
   bun tools/test-cli.mjs
   bun tools/ci.mjs lint
   GRAIL_VERSION="$(cat VERSION)" bun tools/release.mjs dry-run --out dist/release
   ```

4. Optionally rehearse the whole pipeline on `main` without publishing (a stale seed is reported,
   not refused, in a rehearsal): `gh workflow run release.yml --ref main`.
5. Tag the commit and push the tag:

   ```sh
   git tag -a "v$(cat VERSION)" -m "Grail $(cat VERSION)"
   git push origin "v$(cat VERSION)"
   ```

`.github/workflows/release.yml` then:

1. validates that the tag equals `VERSION` and that the seed is fresh, runs `bun
   tools/ci.mjs lint` and the tooling unit tests;
2. builds each target from `compiler/bootstrap` with `bun tools/release.mjs build
   --platform ID` (Windows and the Apple silicon compiler object are cross-built
   on Linux);
3. links the Apple silicon compiler on `macos-15` with Xcode clang (`release.mjs
   link`), signs it (Developer ID when configured, ad hoc otherwise) and runs the
   unpacked package; Authenticode-signs the Windows compilers on their own runners
   when configured (`release.mjs repackage` rebuilds the zip around the signed image);
4. runs the native corpus with **the shipped compiler** on `windows-latest`,
   `windows-11-arm` and `macos-15`, in parts, and records each clean summary with
   `release.mjs qualify` - an unqualified Windows or macOS target fails `verify`;
5. runs the native suite on Linux x86-64 and AArch64, a qemu smoke run plus a
   compile-only ELF check on RISC-V 64, and the static COFF/PE and Mach-O checks;
6. merges the assets with `bun tools/release.mjs assemble`, recomputes every
   digest with `verify`, signs the archives with GPG when configured, and runs
   `gh release create "vVERSION"` with the generated README as the release notes.

The workflow refuses a tag that disagrees with `VERSION`, so a release cannot be
mislabelled. Nothing is published if any build or verification job fails.

## Artifacts per target

Names follow `grail-VERSION-PLATFORM[-KIND].EXT` from `tools/platforms.mjs`.

| Target | Published assets | Runs on |
| --- | --- | --- |
| `linux-x86_64` | toolchain `.tar.gz` (bin/grail, runtime, std, installers, docs), raw `-compiler`, `-compiler.s.gz`, `-compiler.build.json` | **Linux x86-64**, static ELF; built and executed natively |
| `linux-aarch64` | same layout | **Linux AArch64**, static ELF; built and executed natively on the AArch64 release runner |
| `linux-riscv64` | same layout | **Linux RISC-V 64**, static ELF; cross-built on x86-64, smoke-run under `qemu-riscv64-static` |
| `windows-x86_64` | toolchain `.zip`, raw `-compiler.exe`, assembly, build manifest and `-objects.zip` | **Windows x64**; cross-built on Linux, the shipped compiler qualified on `windows-latest` |
| `windows-aarch64` | toolchain `.zip`, raw `-compiler.exe`, assembly, build manifest and `-objects.zip` | **Windows on ARM64**; cross-built on Linux, the shipped compiler qualified on `windows-11-arm` |
| `macos-aarch64` | toolchain `.tar.gz`, raw `-compiler`, assembly, build manifest and `-objects.tar.gz` | **macOS 11+ on Apple silicon**; linked with Xcode clang and qualified on `macos-15` |
| `macos-x86_64` | `-objects.tar.gz` | **Nothing.** Non-executable Mach-O objects, statically checked; no Intel Mac execution is claimed |

The object archives contain `objects/`, emitted assembly and
`share/grail/objects.json`; `verify` rejects an Intel macOS archive that contains
`bin/grail`, a compiler or a dylib, and any release that ships the unlinked
`-compiler.o`. On macOS the compiler finds Apple's `ld` and the SDK of Xcode or its
command-line tools by itself; `GRAIL_SDK` and `GRAIL_LINKER` override them.

Every Linux toolchain archive installs with its bundled `install.sh`:
`./install.sh ~/.local` puts `bin/grail` and `lib/grail/` in place.

## What is verified where

| Check | Where |
| --- | --- |
| ELF machine type, PE/COFF static checks, Mach-O static checks, archive layout, every file SHA-256 | `tools/release.mjs build` / `assemble` / `verify`, on every build |
| Native compiler test suite and CLI regressions on x86-64 | release workflow `linux-native` job (and the required local commands above) |
| Native compiler test suite on AArch64 | release workflow `linux-native` job on `ubuntu-24.04-arm` |
| RISC-V 64 qemu smoke run + compile-only ELF check | release workflow `linux-riscv64` job |
| Windows COFF/PE static checks | release workflow `windows-images` matrix |
| Native corpus with the shipped Windows compilers | release workflow `windows-qualify` (x64 in four parts, ARM64 in sixteen) |
| Mach-O static checks; Apple silicon link, signature and package run | release workflow `macos-objects` and `macos-link` |
| Native corpus with the shipped Apple silicon compiler | release workflow `macos-qualify` (eight parts) |
| Full qemu suites, Wine execution, ABI, LLVM, self-host, LSP, DWARF | the regular `.github/workflows/ci.yml` lanes, not duplicated in the release lane |

## Local dry run

The dry run builds every target this host can build, then assembles and verifies
the release exactly as the workflow does. It writes only under `dist/` and never
publishes:

```sh
GRAIL_VERSION=0.1.0 bun tools/release.mjs dry-run --out dist/release
```

On a Linux x86-64 host it cross-builds `linux-aarch64`, `linux-riscv64`,
`windows-x86_64`, `macos-aarch64` and `macos-x86_64`, so all seven targets are
exercised. Per-target commands are the same ones the workflow uses:

```sh
bun tools/release.mjs build --platform linux-x86_64 --out dist/release/linux-x86_64
bun tools/release.mjs assemble --dir dist/release --out dist/release/upload
bun tools/release.mjs verify --dir dist/release/upload
sha256sum -c dist/release/upload/SHA256SUMS
```

`dry-run` does not run the execution suites; those run on the release runners.
Its transcript (the `verify` JSON is elided) is recorded below.

```text
$ GRAIL_VERSION=0.1.0 bun tools/release.mjs dry-run --out dist/release
release: linux-x86_64: stage0 .work/native/f2fac8450c9d2f6cb048717c/grail (ad21f97a6fce81e6…), building native
release: linux-x86_64: 4 assets in dist/release/linux-x86_64
release: linux-aarch64: stage0 .work/native/f2fac8450c9d2f6cb048717c/grail (ad21f97a6fce81e6…), building cross
release: linux-aarch64: 4 assets in dist/release/linux-aarch64
release: linux-riscv64: stage0 .work/native/f2fac8450c9d2f6cb048717c/grail (ad21f97a6fce81e6…), building cross
release: linux-riscv64: 4 assets in dist/release/linux-riscv64
release: windows-x86_64: stage0 .work/native/f2fac8450c9d2f6cb048717c/grail (ad21f97a6fce81e6…), building cross
release: windows-x86_64: 5 assets in dist/release/windows-x86_64
release: windows-aarch64: 5 assets in dist/release/windows-aarch64
release: macos-aarch64: stage0 .work/native/f2fac8450c9d2f6cb048717c/grail (ad21f97a6fce81e6…), building cross
release: macos-aarch64: 1 assets in dist/release/macos-aarch64
release: macos-x86_64: stage0 .work/native/f2fac8450c9d2f6cb048717c/grail (ad21f97a6fce81e6…), building cross
release: macos-x86_64: 1 assets in dist/release/macos-x86_64
release: assembled 19 assets for 0.1.0 in dist/release/upload

release: dry run complete for 0.1.0: 19 assets, 6 targets, verification passed
release: execution suites are not run by dry-run; the tag workflow runs them on the release runners.

$ cd dist/release/upload && sha256sum -c SHA256SUMS
...
grail-0.1.0-windows-x86_64-objects.zip: OK
grail-0.1.0-windows-x86_64.zip: OK
```

## Signing

Signing runs only when the repository variable `RELEASE_SIGNING` is `true`; the
secrets below live in the `release` environment (Settings → Environments →
release), which can require an approving reviewer before a tag's jobs read them.
Without them every artifact ships unsigned, except the Apple silicon compiler,
which is always ad-hoc signed (arm64 macOS runs nothing unsigned).

| Target | What the owner provides | What the workflow does |
| --- | --- | --- |
| Linux archives | `GRAIL_GPG_PRIVATE_KEY` (ASCII-armoured secret key, no passphrase or a dedicated signing subkey) and `GRAIL_GPG_KEY` (its fingerprint) | `publish` imports the key and writes `NAME.asc` next to each toolchain archive |
| Windows x64 / ARM64 | `WINDOWS_CERT_PFX_BASE64` (`base64 -w0 cert.pfx`), `WINDOWS_CERT_PASSWORD`; optional variable `WINDOWS_TIMESTAMP_URL` (default DigiCert) | `windows-sign` runs `signtool sign /fd SHA256 /tr ... /td SHA256` on the compiler, `signtool verify /pa`, then rebuilds the zip |
| macOS Apple silicon | `APPLE_CERT_P12_BASE64` and `APPLE_CERT_PASSWORD` (a Developer ID Application certificate), `APPLE_SIGNING_IDENTITY` (e.g. `Developer ID Application: Name (TEAMID)`), and for notarization `APPLE_ID`, `APPLE_TEAM_ID`, `APPLE_APP_PASSWORD` (an app-specific password) | `macos-link` imports the certificate into a temporary keychain, signs with the hardened runtime and a timestamp, verifies the signature, and submits the binary to `notarytool --wait` |

`bun tools/ci.mjs sign --platform ID --binary PATH` prints the exact commands
with every secret shown as `$NAME`; `--execute` runs them.

## Honest gaps

- RISC-V 64 is cross-built and smoke-run under qemu; the release lane does not
  execute it on RISC-V hardware. The full qemu suite stays in `ci.yml`.
- Intel macOS publishes static-checked Mach-O object bundles only.
- A bare command-line binary cannot carry a stapled notarization ticket: Gatekeeper
  checks the notarized Apple silicon compiler online on first run.
- The local dry run cannot reach the Windows and macOS runners: its `verify`
  lists those targets under `pendingNativeQualification` instead of failing.
