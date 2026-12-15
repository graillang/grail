# The Grail compiler

The compiler, ownership checker, machine lowering, and target runtimes are written in Grail:

- `native.grl`: syntax, types, generic checking/specialization, ownership and word-machine emission.
- `ownership.grl`: loan/place graph and control-flow joins.
- `lexer.grl`: tokenization.
- `optimize.grl`: per-function slot forwarding, dead-code removal, register promotion and peepholes.
- `machine.grl`: direct ARM64 / RISC-V instruction selection from the internal word stream.
- `runtime.grl`: allocation, UTF-8, collections and process I/O; `os-linux.grl` / `os-windows.grl`
  / `darwin.grl` provide the target's syscall, Win32 or Darwin boundary.

There is no Rust seed or unchecked C compiler. Generated assembly bootstraps are the only
bootstrap inputs; the hash manifest records their source provenance and uncompressed contents.

## The `grail` tool

The compiler binary is also the project tool:

```sh
just install                  # grail -> ~/.local/bin, runtime/std -> ~/.local/lib/grail
grail new hello && cd hello   # grail.toml, src/main.grl, tests/smoke.grl
grail check                   # type-check only (fast feedback, no assembler needed)
grail run                     # build target/hello and run it (arguments after --)
grail test                    # compile and run every program in tests/ (exit 0 = pass)
grail fmt                     # format every .grl file; grail fmt --check for CI
grail build --target aarch64  # cross-compile (x86_64, aarch64, riscv64)
grail add NAME[@REQ]          # registry dependency, resolved and locked
grail add --path ../lib        # local dependency
grail add --git URL --tag v1.0 # git dependency, locked to the commit the tag named
grail update                  # re-resolve and fetch; grail fetch fills the store from the lock
```

A project is a directory with `grail.toml` (`[package]` name and version, `[dependencies]`,
optional `[dev-dependencies]` and `[registry] index`). `grail update` resolves the manifest
against the registry index, path directories and git repositories, and writes `grail.lock`:
exact versions, sources, commit ids and checksums. `grail build`, `check`, `run` and `test`
read the lock, verify the content-addressed store, and compile the module set it names — they
never resolve and never use the network. `docs/design/package-manager.md` is the design and
`docs/packages.md` is the user-facing reference. The runtime/standard library are found through
`GRAIL_HOME`, `PREFIX/lib/grail` next to an installed binary, or the source tree.

`grail fmt` produces the canonical layout: 4-space indentation, one statement per line, braces
on the header line, spaces around binary operators, struct/enum fields one per line, short struct
literals on one line, at most one blank line, comments preserved, and lines over 100 columns
broken at the outermost bracket with one argument per line (long strings/comments are kept).
Formatting also migrates recognizable legacy optional type declarations to the grouped spelling
(see the [migration guide](../docs/design/simplification.md)). Formatting is idempotent and
does not change meaning: formatted compiler sources compile to
byte-identical assembly. It is a token-level pretty-printer, not yet an expression reflow engine
(e.g. it does not split long operator chains).

### Typed references and the u64 default

Compiler and standard-library source use typed `&value` / `&mut value` references and
`&[u8]` / `&mut [u8]` byte views (named lifetimes precede `mut`), and an unsuffixed integer
literal is a `u64` unless its context types it otherwise. Both are the language's only modes. The
removed dialect
(`borrow(x)`, `borrow_mut(x)`, `read<a>`, `mut<a>`, `&mut a T`) is rejected by name everywhere,
including the deliberate removed-syntax rejection inputs of the native corpus.

### Two-phase borrows

A call's `&mut place` argument and a `&mut self` receiver are borrowed after the other arguments are
evaluated, so an argument may still read that place: `bump(&mut c, c.pos)`,
`ty_kind(&mut c, ty_arg(&mut c, t))`, `c.push(c.len())`. Keep such a read in the argument list -
hoisting it into a temporary reads as if the order mattered, and it does not. `replace` is
two-phase the same way: `c.pos.replace(c.pos + 1)` reads the position from before the swap,
and only the place itself as the value, `a.replace(a)`, is refused. Only a plain path is
deferred (`&mut x`, `&mut x.f`). A scalar read through a vector element (`c.rows[i].field`) ends the
element's loan when it is read, so it may stay in the argument list too - but the bootstrap seed
predates that rule, so the compiler's own sources keep a temporary there until the seed is updated.

An index expression may not mutate the base it indexes: `c.decls[ty_arg(&mut c, t)]` is a borrow
conflict (the index takes `&mut c` while `c.decls` is held). Index the compiler's tables with
`type_decl(&c, t)` and `distinct_decl(&c, t)`, which read through a shared borrow.

The native runner also checks that `compiler/*.grl` and `lib/*.grl` contain no legacy
borrow calls or byte-view type spellings.

## Build

On Linux x86-64, ARM64 or RISC-V 64, install Bun, Clang (used **only as an assembler**) and LLD:

```sh
bun tools/native.mjs build
```

The printed path is the compiler executable. It self-compiles the Grail sources from the delivered
bootstrap. Normal compilation uses no Rust compiler, C source, C compiler backend, or LLVM IR.
The compiler writes assembly; assemble and link it with the corresponding tools:

```sh
GRAIL=$(bun tools/native.mjs build)
"$GRAIL" --target aarch64 hello.s book/examples/hello.grl compiler/runtime.grl
clang --target=aarch64-linux-gnu -c hello.s -o hello.o
ld.lld -m aarch64elf hello.o -o hello
```

Targets: `x86_64`, `aarch64`, `riscv64`. The default is the architecture the compiler itself was
built for. RV64 requires the integer multiply/divide and atomic extensions (RV64IMA), uses the LP64D ABI (Grail code itself keeps floats in integer registers), and
needs `-march=rv64imafd -mabi=lp64d` (the Linux hard-float ABI, which C libraries use) when assembling. These three target **Linux ELF**.

`--target windows-x86_64` selects the PE/COFF backend on the same x86-64 instruction stream, and
`--target windows-aarch64` selects the ARM64 PE/COFF backend through the shared AArch64 selector:
MSVC `.def` function records, a `grail_entry` PE entry point, Win64 import calls through
`raw_win32`, direct/indirect Windows-ABI calls (`raw_win_local`/`raw_win_call`) for COM vtables,
and COFF short-import libraries written by `tools/windows.mjs`, linked with
`lld-link`. Both Windows x86-64 and Windows ARM64 run the native corpus in CI and release
(`windows-latest` and `windows-11-arm`), and x86-64 also runs under Wine
(`bun tools/windows.mjs check`). The portable runtime is shared and the OS boundary selects
`compiler/os-linux.grl`, `compiler/os-windows.grl` or `compiler/darwin.grl`. x86-64 frames get
`.pdata`/`.xdata` descriptions from `.seh_*` directives and ARM64 frames get full `.xdata` records
from the ARM64 assembler (the packed form cannot encode a lone `x29/x30` save); neither has an
exception personality. Both Windows targets implement threads, address waits, sockets, directory
streams and `mremap` emulation; see
[docs/design/windows-backend.md](../docs/design/windows-backend.md).
`--target macos-aarch64` and `--target macos-x86_64` emit Mach-O objects and executables through
`compiler/darwin.grl`; Apple silicon runs the native corpus on `macos-15` (see
[docs/platform-status.md](../docs/platform-status.md)).

## Debug info

Development builds carry line tables and function ranges by default (DWARF on
Linux x86-64, AArch64 and RISC-V 64; CodeView PDB on Windows x86-64; pass
`--no-debug-info` to omit them). `grail build --debug` turns optimization off
and emits typed parameter and local variable info as well, so debuggers can
inspect records, strings and enums directly:

```sh
grail build --debug
grail debug lines target/hello        # llvm-dwarfdump --debug-line (readelf fallback)
```

`grail debug lines` requires `llvm-dwarfdump` or `readelf` on `PATH`
(`GRAIL_DWARFDUMP`/`GRAIL_READELF` override them). See
[docs/tooling/debugging.md](../docs/tooling/debugging.md) and
[docs/tooling/agent-debugging.md](../docs/tooling/agent-debugging.md).

## Checks and profiles

Ordinary `+`, `-`, `*`, `**` and their compound assignments check overflow on every target
and in every profile, including release. The `.wrap_add(b)`,
`.wrap_sub(b)`, `.wrap_mul(b)` and `.wrap_pow(b)` methods remain available for local modular
arithmetic without changing the entire application.

## Verification

```sh
bun tools/test-native.mjs x86_64
bun tools/test-native.mjs aarch64
bun tools/test-native.mjs riscv64
bun tools/bootstrap.mjs verify all
bun tools/book.mjs check
bun tools/book.mjs check --target=aarch64 --grail-only
```

Cross execution needs the matching `qemu-ARCH-static` executable (including `qemu-x86_64-static`
when cross-running x86-64 from another host), or an executable path in `GRAIL_QEMU_X86_64`,
`GRAIL_QEMU_AARCH64` or `GRAIL_QEMU_RISCV64`. Native hosts execute their own architecture directly.
The tooling preserves arguments as argv entries, validates targets, rejects failed compilation,
and checks that a rejected program cannot overwrite an existing output artifact.

`bun tools/bootstrap.mjs update all` regenerates bootstrap artifacts only after each compiled
compiler executes and reproduces its assembly byte-for-byte. ARM64 and RISC-V bootstraps are
compressed assembly, not opaque executables. Use `gzip -dc` to inspect them.

The regression corpus in `tests/native-cases.json` preserves checked language cases from the
retired independent implementation, supplemented by runtime/ownership/generic audits and all
book examples. Historical research records describe earlier compiler experiments, not supported
build paths.
