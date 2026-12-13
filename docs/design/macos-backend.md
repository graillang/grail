# macOS backend: Mach-O, Apple ABIs and libSystem

`macos-x86_64` and `macos-aarch64` are the two Mach-O targets. They reuse the same checked word
stream, optimizer and instruction selection as the Linux ports (`compiler/native.grl`,
`compiler/machine.grl`); only the object format, the process entry, the symbol spelling and the
system boundary differ. Everything below is implemented in this tree and checked statically by
`tools/test-macos.mjs`. **Nothing in this section has been executed on macOS hardware.**

## Target selection

```
grail [--target macos-x86_64|macos-aarch64] OUT.s ENTRY.grl MODULE.grl... runtime.grl darwin.grl
```

The CPU remains `target` (0 x86-64, 1 AArch64, 2 RISC-V); the object format is a separate
`plat` flag (0 ELF, 1 Mach-O). `target` is 0 x86-64, 1 AArch64, 2 RISC-V and 3 Windows x86-64
(COFF/PE, which has no `plat` variant); `raw_target()` reports the combination as 0/1/2 for ELF,
3 for Windows and 10/11 for Mach-O. That is how the portable runtime decides to hand operation
numbers straight to the Darwin bridge instead of remapping Linux syscall numbers. RISC-V has no Mach-O
form; `macos-riscv64` is rejected.

## Emitted assembly

Mach-O differences from the ELF output, all in `compiler/native.grl` and `compiler/machine.grl`:

| Concern | ELF output | Mach-O output |
| --- | --- | --- |
| Build metadata | — | `.build_version macos, 11, 0` |
| Function symbols | `f_mod_name`, `rt_*` | `_f_mod_name`, `_rt_*` (leading underscore) |
| ELF-only directives | `.type sym,@function`, `.note.GNU-stack` | omitted |
| Read-only data | `.pushsection .rodata` | `.pushsection __TEXT,__const` |
| Zero-fill state | `.bss` + `rt_state: .zero 4096` | `.section __DATA,__bss` + `.space 4096` |
| AArch64 page address | `adrp x13,sym` + `:lo12:sym` | `adrp x13,sym@PAGE` + `sym@PAGEOFF` |
| Entry symbol | `_start` (kernel entry) | `_main` (C `main`, called by libSystem) |

Symbol underscores are applied in one place: `mangle` for Grail functions, `sym` for imported
libSystem names and data, and a final line pass (`darwinify`) for direct calls and address
materialisation that the compiler emits from string literals. Imported names are C names
(`raw_import("write", ...)` becomes `call _write`); a name that already begins with `_` is used
as the final symbol, which is how libc internals such as `__error` (Mach-O `___error`) are
reached.

## Process entry and Apple calling convention

`_main` is entered by libSystem with `argc`, `argv`, `envp` in the C argument registers
(`rdi`/`rsi`/`rdx`, or `x0`/`x1`/`x2`) and a 16-byte-aligned stack whose guard page is already
installed. The emitted stub stores the three words in `_rt_state`, calls `_rt_thread_init`, calls
the Grail entry function and finishes through `_exit`, so the runtime's balanced-allocation check
and `rt_shutdown` still run before exit:

```
_main: pushq %rbp        # x86-64: 16-byte-align the frame
       movq %rsp,%rbp
       movq %rdi,_rt_state(%rip)      # arm64: str x0,[x13] via adrp/add
       movq %rsi,_rt_state+8(%rip)
       movq %rdx,_rt_state+16(%rip)
       call _rt_thread_init
       ...  program, rt_live check, rt_shutdown, call _exit
```

Grail's own convention already matches the Apple ABIs for uniformly word-sized arguments and
results: six word arguments in `rdi,rsi,rdx,rcx,r8,r9` / `x0-x5`, result in `rax` / `x0`,
callee-saved `rbx,r12-r15` / `x19-x23`, `rbp`/`x29` frames. Frames are sized to a multiple of 16
and every prologue preserves 16-byte stack alignment (`div(n+1,2)*16`, `stp x29,x30,[sp,#-16]!`),
so a call into libSystem is ABI-clean at the call instruction. x18 is never allocated, and no
red zone is used.

Limitations: the ABI is word-only, so no argument is passed in vector registers and no value is
returned in `xmm0`/`d0` (floating-point values travel as IEEE bit patterns in words). Variadic C
functions are therefore not callable, and `char`/`short`-typed parameters are not widened by the
caller as C requires; the boundary only calls fixed-signature libSystem entry points whose
parameters the runtime passes as full words.

## libSystem boundary

`compiler/darwin.grl` is the Mach-O **platform module**: it declares `unsafe module runtime` and
provides the same `rt_syscall`, `rt_syscall4`, `rt_readlinkat`, `rt_faccessat`, `rt_accept4` and
`rt_os_init` set as `compiler/os-linux.grl`, so exactly one platform module is compiled per target
(`os-linux.grl` on Linux, `os-windows.grl` on Windows, `darwin.grl` on Mach-O). Compiling two of
them is a duplicate definition. Because the module *is* the runtime, `rt_syscall` calls `rt_call`
directly: a normal in-module call into the libSystem boundary, with no compiler-emitted bridge
symbol. It decodes the runtime's stable operation numbers into libSystem calls and converts
`(-1, errno)` back into the runtime's negative-errno convention (`raw_import("___error")`).

| Operation | libSystem | Notes |
| --- | --- | --- |
| read, write, open, close | `read`, `write`, `open`, `close` | `O_CLOEXEC`/`O_DIRECTORY`/`O_NONBLOCK`/`O_EXCL`/`O_TRUNC`/`O_APPEND` bits are translated |
| mprotect, munmap, mmap, madvise | `mprotect`, `munmap`, `mmap`, `madvise` | anonymous maps use `MAP_ANON|MAP_PRIVATE` (0x1002) |
| mremap | `mmap` + copy + `munmap` | macOS has no `mremap`; the arena chain is updated with the new address |
| sched_yield, nanosleep, clock_gettime | same names | `CLOCK_MONOTONIC` is 6 on Darwin, 1 on Linux |
| exit / exit_group | `_exit` | no atexit chain or stdio flush |
| getpid, kill, fork, execve, wait4 | same names | `fork` is allowed but discouraged by Apple |
| mkdirat, unlinkat | `mkdir`, `rmdir`/`unlink` | `AT_REMOVEDIR` selects `rmdir` |
| ppoll | `poll` | `NULL` timeout maps to `-1` (infinite) |
| pipe2, getdents64, sched_getaffinity | `pipe`, `getdirentries64`, `sysconf` | directory records and the cpu-set mask are rewritten in the Linux shapes the runtime parses |
| threads | `pthread_create`, `pthread_join`, `pthread_detach` | pthread-key worker records, guarded dedicated stacks |

## Linking

`tools/native.mjs` assembles with `clang --target=x86_64-apple-macos11` or
`--target=arm64-apple-macos11` and links with `ld64.lld`:

```
ld64.lld -arch x86_64|arm64 -platform_version macos 11.0 11.0 -syslibroot <sdk> <sdk>/usr/lib/libSystem.tbd -e _main obj -o out
```

Set `GRAIL_SDK=$(xcrun --sdk macosx --show-sdk-path)` (or `SDKROOT`) and export it.
On macOS use `GRAIL_LINKER=ld` for the system linker. Both the compiler and tooling
pass `-syslibroot` and the SDK's `usr/lib/libSystem.tbd` directly. The SDK is a trusted
input. Missing SDKs fail with E6146; undefined symbols must resolve at link time. For
SDK-free inspection use `compileOnly` and `assembleObject`; the static tests use a fixed,
inspection-only fixture, never a library inferred from undefined symbols.

### Frameworks

`compileProgram(..., { frameworks })` accepts framework requests as `{ name, symbols }`:

- with `$GRAIL_SDK` set, the SDK's real `-F <sdk>/System/Library/Frameworks` and
  `-framework <name>` are used;
- without an SDK, the driver writes `<name>.framework/<name>.tbd` under the build directory with
  Apple's install location (`/System/Library/Frameworks/<name>.framework/Versions/C/<name>`) and
  the caller's export list. A framework named without an export list and without an SDK is
  rejected, because the driver has no way to know what it exports: silently inventing a stub would
  hide a misspelled or unavailable framework.

`tools/macos.mjs` then parses the linked image and reports its dependencies, so a framework link is
only accepted when the expected `LC_LOAD_DYLIB` entry is really present. The tests cover a real
framework load (Foundation), the driver's refusal of an unlisted framework, and `ld64.lld`'s own
`framework not found` error when the stub path is bypassed.

### Shared libraries

`assembleDylib(assembly, output, target, { installName, exports, rpath })` links a Mach-O dylib
with `-dylib -install_name <name>` (including `@rpath/...` names) and restricts its export set with
`-exported_symbols_list`; `rpath` adds `LC_RPATH` entries. A Grail program always needs an entry
function, so the image still contains the local `_main` stub; the export list is what makes the
library's surface explicit, and a dylib without an install name or without exports is rejected by
the driver rather than linked with defaults.

The compiler owns the symbol promotion: `--export NAME` marks the definition with that declared
name `.globl` at its own label and errors with `export 'NAME' is not defined by any function` when
no definition matches, so a misspelled export can never become a global undefined reference. The
driver passes `--export` through `compileOnly`; it no longer rewrites `.globl` into the assembly.
Without the flag, no module function becomes global, which is what the ELF check asserts.

`tools/macos.mjs` reads the result back: `dylibId` reports `LC_ID_DYLIB`, and `exportedSymbols` /
`undefinedSymbols` parse `LC_SYMTAB` and its `nlist_64` entries directly (no `llvm-nm` dependency).
An executable linked against the dylib must record the install name as `LC_LOAD_DYLIB` and resolve
the symbol; a symbol outside the export list is an `undefined symbol` at link time, and exporting a
symbol the object does not define fails the same way.

### Ad-hoc signatures

`compileProgram(..., { sign: true })` asks for an ad-hoc signature. On a macOS host with `codesign`
available the driver runs `codesign --force --sign - <binary>`; elsewhere `ld64.lld` writes the
signature itself via `-adhoc_codesign` (already the default for arm64, opt-in for x86_64).

The signature is validated statically by `tools/macos.mjs`: it walks the load commands to
`LC_CODE_SIGNATURE`, parses the embedded SuperBlob and its CodeDirectory, checks the SHA-256 hash
type, the `CS_ADHOC` flag and the code limit, recomputes every page hash, and derives the cdhash
from the CodeDirectory. `bun tools/macos.mjs inspect|verify BINARY` prints or gates on that verdict;
`verify` exits non-zero when a page hash no longer matches, which the tests exercise by flipping a
byte in a signed image. A valid ad-hoc signature here means the CodeDirectory covers the image —
not that the binary is trusted, notarized, or runnable on this host.

## What still needs macOS hardware or an SDK

- Execution of any emitted binary, and therefore all runtime, ownership and self-hosting checks.
- Refreshing `compiler/bootstrap/*` for this revision (`bun tools/bootstrap.mjs update all`
  needs the ELF/AArch64/RV64 runs plus QEMU) and a real `libSystem`/framework link.
- Real macOS verification of `_exit`, `poll`, `getdirentries64`, `mremap` emulation and the
  `errno` translation; the code paths mirror the documented Darwin ABI but are unexecuted.
- Verify startup, contention, guard faults, cancellation, TLS and joins on hardware.
  Scheduler and reactor pthreads are detached. Dedicated threads signal completion,
  then the joining thread (or detached-thread reaper) waits for `pthread_join` before
  freeing the record. Pinned affinity and requested priorities are refused on macOS.
- Sockets are not mapped (Darwin `sockaddr_in` carries `sin_len`, and `SOCK_CLOEXEC` is not a
  socket-type flag), so `host::tcp_*` returns `ENOSYS`.
