# Direct native compiler — Linux x86-64, ARM64 and RISC-V 64; macOS x86-64 and ARM64; Windows x86-64

`native.grl` checks Grail source and emits a closed word-machine stream. `machine.grl` performs
static target instruction selection for ARM64 and RISC-V; x86-64 retains the stream's original
register spelling. This is direct native compilation: no C source, LLVM IR, JIT or interpreter.
The compiler, checker, lowering and trusted runtime are all Grail. An assembler and linker encode
instructions and produce static Linux ELF executables; no libc is linked.

See [README.md](README.md) for seed-free builds and cross execution. Generated bootstraps exist
for all three CPUs and are accepted only after execution and byte-for-byte self-compilation.
The Rust seed and unchecked C compiler have been removed, not retained as alternative build routes.

## Invocation and entry

Invocation: `native [--target x86_64|aarch64|riscv64|macos-x86_64|macos-aarch64|windows-x86_64] [--overflow=checked|wrap] OUT.s ENTRY.grl [MODULE.grl...]`. All modules are supplied as source files, including `compiler/runtime.grl` and then the target's platform module (`compiler/os-linux.grl` for Linux, `compiler/os-windows.grl` for PE, `compiler/darwin.grl` for Mach-O).
One platform module is compiled per target — `compiler/os-linux.grl`, `compiler/os-windows.grl` or
`compiler/darwin.grl` — each in `unsafe module runtime`, and they define the same ported operations.
A named `main` in the entry file takes priority and needs no `pub`. Its result defaults to
`()`, with an implicit return at the end. The entry file may omit its `module` declaration;
dependency files still declare their modules explicitly.

```grl
fn main() {
    println("Hello, world!");
}
```

`print(value)` and `println(value)` are builtin operations for integers of every width, `bool`,
`char`, floats, text, byte owners and views, vectors of those, any type with a `show` method, and
any record whose fields print (its default text is `Name { field: value }`). The first argument may
be a format string: `{}` takes the next argument, `{:>8.2}` pads and rounds, `{{`/`}}` are braces,
and `format(...)` builds a `string` the same way. A name or field path in braces (`{n}`,
`{p.x}`) reads that binding in scope; `f"..."` holes take any expression. `println()` emits an empty line. Output takes a
checked readonly borrow for the call and does not consume the owner. The names `print`/`println`
are reserved. Ordinary `()`-returning functions may omit the result annotation and final return.

Named `main` never prints its return value. A `()` main exits with status 0; explicit `->u64`
sets the OS exit status (low eight bits on Linux). A main may accept one readonly argv view;
an incorrect argument count exits with status 2. All cleanup and zero-live-allocation checks still
run before normal process exit.

Existing bootstrap/regression sources without named main retain their first-public-function
entry protocol: zero parameters or one argv view, explicit `u64` result, printed by the legacy
numeric harness. This is not the recommended application entry convention.

## Implementation boundary

| Target | Object format | Argument registers (up to six word values) | Result | Runtime |
| --- | --- | --- | --- | --- |
| x86_64 | ELF | rdi, rsi, rdx, rcx, r8, r9 | rax | Linux syscall ABI |
| aarch64 | ELF | x0–x5 | x0 | Linux AArch64 syscall ABI |
| riscv64 | ELF | a0–a5 | a0 | Linux RV64 syscall ABI, RV64IMA / LP64 |
| macos-x86_64 | Mach-O | rdi, rsi, rdx, rcx, r8, r9 | rax | libSystem via `_main` / `_exit` |
| macos-aarch64 | Mach-O | x0–x5 | x0 | libSystem via `_main` / `_exit` |
| windows-x86_64 | COFF / PE32+ | rdi, rsi, rdx, rcx, r8, r9 | rax | kernel32 imports at the boundary |

- Uniform one-word value representation and eight-byte local slots; calls have 16-byte-aligned
  frames and architecture-specific return-address/callee-save handling. Recursion works.
- Target lowering preserves unsigned comparison, carry/borrow overflow checks, byte accesses,
  division/remainder, long branches, address relocation and frame constants. Unsupported emitted
  operations fail instead of silently dropping instructions.
- Foreign calls: `extern "C"` declarations resolve to host linker symbols and use the C
  argument/result registers listed above; the compiler emits its own link inputs as `// grail-link:`
  notes. Calls require an explicit `unsafe { ... }` block. See [../docs/ffi.md](../docs/ffi.md) for
  the supported type slice and the remaining limits.
- Typed references, generic layouts, records, enums, vectors, text and views share the same checked
  language semantics on each target. `optimize.grl` rewrites each function's word stream before
  target lowering (see *Optimization* below); there is no general register allocator.
- Allocation, UTF-8, collection operations, numeric printing, arguments/environment, file I/O,
  PATH search and process commands are implemented in `runtime.grl`. Its syscall-operation boundary
  maps to native Linux numbers, including openat and clone where open/fork syscalls do not exist.
- Raw memory, mapping and native syscalls are confined to `unsafe module runtime`; safe modules
  cannot call its raw functions or intrinsics. Raw native syscall numbers are architecture-specific;
  portable runtime code calls `rt_syscall` instead. This trusted boundary is not a memory-safety proof.
- Runtime allocation guards, checked size arithmetic, bounds checks and UTF-8 validation remain
  enabled under user `--overflow=wrap` mode. Large allocation unmapping is verified with mincore.
- `macos-x86_64` and `macos-aarch64` emit Mach-O objects and executables: underscored C symbols,
  `.build_version macos, 11, 0`, `__TEXT,__const` literals, `__DATA,__bss` state, `@PAGE`/`@PAGEOFF`
  addressing and a `_main` entry that takes `argc`/`argv`/`envp` in the Apple C argument registers
  and exits through `_exit`. Frames already satisfy the 16-byte stack alignment both ABIs require.
  `compiler/darwin.grl` owns the libSystem boundary (read/write/open/close, mmap/munmap/mprotect,
  mremap emulation, poll, pipe, mkdir/unlink, directory entries, clock, sleep, yield, process
  identity and control) and translates Darwin flag bits, `struct dirent` layout and `errno`.
  Link with `ld64.lld -platform_version macos 11.0 11.0 -lSystem -e _main`. See
  [macOS backend](../docs/design/macos-backend.md).
- Everything above the object format is shared. Windows x86-64 has its own OS layer
  (`compiler/os-windows.grl`: files, processes, threads, green tasks on fibers, wide-character
  paths) and its images are executed under Wine by `tools/windows.mjs check`; the compiler itself
  runs there (`tools/windows.mjs selfhost`). Mach-O images are linked and their load commands and
  signatures checked, but nothing in this repository executes them, so macOS runtime behaviour is
  unverified until it runs on that hardware; Windows ARM64 objects are built and their unwind
  tables checked, and are not executed either. See [platform status](../docs/platform-status.md).

## Ownership and cleanup checkpoint

Move/initialization checks reject use after move/drop, conditional use of possibly moved storage,
repeating-edge consumption and uninitialized owned values. Type checks preserve lifetime arguments
and shared/mutable modes, and validate argument/return/field shapes. `ownership.grl` also has a
field/loan graph tested independently for disjoint borrowing, reborrow authority and branch joins.

Owned values have runtime live flags. Generated destructors recursively release records, active
enum payloads and vector elements; moves clear source flags/fields. Lexical exits, returns, `?`,
`break` and `continue` perform guarded cleanup. The entry shim checks `rt_live()==0` after program
cleanup and numeric printing, before unmapping cached arenas. This check runs during native
self-compilation as well as application tests. Abort paths do not unwind.

Source-level loans and return-lifetime checks are now connected: live shared/unique borrows
exclude conflicting moves and writes; last-use ending respects lexical scopes, shadows and loop
backedges. Lifetime guards retain captured origins separately from access capabilities. Opaque
reference returns conservatively retain whole input frames, so interior projections cannot free or
replace a still-borrowed object. Unsafe programs fail before replacing an existing output file.

Declarations use `name := value` for immutable bindings and `mut name := value` for mutable
bindings (`name: T = value` / `mut name: T = value` when typed); `=` only assigns an existing
mutable binding. Owned mutation or mutable borrowing
requires `mut`, while a fixed explicit mutable reference/view may use its referent capability.
Parameters are fixed bindings; a by-value owner can be moved into a mutable local. `let` and `var` are not declaration keywords.

Unsigned arithmetic includes `/`, `%`, right-associative `**`, and numeric compound assignments
`+=`, `-=`, `*=`, `/=`, `%=` and `**=`. Addition, subtraction, multiplication and powers abort on
overflow/underflow by default on every target; `0 ** 0` is 1. Explicit `a.wrap_add(b)`,
`a.wrap_sub(b)`, `a.wrap_mul(b)` and `a.wrap_pow(b)` compute modulo the operand width. Their
operands run once, left to right.
Division/remainder by zero abort. `^` remains XOR. Compound targets must be initialized numeric
storage; the target stays valid while the right-hand side runs once, and conflicting mutation
is rejected. Power policy is implemented in the Grail runtime, not handwritten assembly.

Generic functions use a specialization worklist and body replay. Unused templates are checked
with opaque affine type variables; specializing to `u64` does not make `T` copyable or numeric.
Calls infer type arguments or accept explicit `identity<u64>(...)` forms, including cross-module
calls and regular recursion. Expanding polymorphic recursion is rejected at definition (E6117).
  Instance names use complete typed keys. Alias drop helpers preserve the delegation layer in
  their keys without recording a run-local alias number. Generic records/enums
support nested/borrowed type arguments, constructor inference and specialized recursive drops.
Lifetimes precede `T` parameters in declarations.

Captured storage supports assignment, `.replace(v)`, vector push/pop and
caller-side writeback. External writes are checked against declared data-lifetime bounds; weak
updates retain historical guards across control-flow joins. Opaque writes with retained local
frame witnesses propagate incoming guards into every possible frame owner, not just the temporary
reference. **Conservative limit:** opaque external-frame writes without a recoverable invariant
contract are rejected. Whole-frame guards and weak updates may retain borrows longer than needed.
This is not a soundness proof; the explicitly unsafe runtime is trusted.

## LLVM backend

`--backend=llvm` (Linux x86-64) skips `optimize.grl` and hands the raw stream to `llvm.grl`, which
writes LLVM IR to `PATH.ll` for each function made only of understood instructions and native
assembly for everything else to `PATH`; `clang -O2 -c PATH.ll` and the usual assembly are linked
together. Grail-internal calls between the two keep the private convention (six argument words,
the rax:rdx pair back), which on SysV x86-64 is the C convention. See
[../docs/design/llvm-backend.md](../docs/design/llvm-backend.md).

## Optimization

`optimize.grl` runs on every function of the x86-64-spelled word stream before `machine.grl`
lowers it, so all three targets share it. It is not a general optimizing middle end. Per function:

- forwards frame-slot values already held in a register or known constant within a basic block,
  folds small constants into instructions and propagates register copies;
- removes stores to slots that are never read and register definitions that are dead under
  function-wide liveness; `jcc L; call rt_abort; L:` checks are transparent because `rt_abort`
  never returns;
- promotes the hottest non-escaping slots (weighted by loop depth) into the callee-saved registers
  (rbx, r12–r15 / x19–x23 / s1–s5), saved below the frame and restored before each `leave`;
- fuses `set/test/branch` sequences, replaces division by a power-of-two constant with shift/mask,
  expands the leaf runtime accessors `rt_slot`, `rt_at`, `rt_atb`, `rt_len` and `rt_xchg` inline,
  inlines the fast path of `push` (a runtime call only grows the buffer), and compacts the frame to
  the slots still referenced; small frames are cleared with direct stores instead of `rep stosq`;
- inlines small leaf functions (no calls but `rt_abort`, no callee-saved registers, at most 24
  instructions): their slots move to free scratch registers and each call site gets a copy with
  its own labels. The function itself is still emitted for indirect calls.

A slot is one word unless the front end records it as the first word of a **`DynPair`**, the
16-byte `{data, vtable}` value a borrowed interface object is (`docs/design/fat-dyn.md`). That is a
typed-IR fact about the function's body (`llvm::fact_dyn_pair`, keyed by the body symbol), not a
directive in the stream: the stream carries instructions only. The pass turns the fact into one
value with one identity - both words are opaque to the value passes (never promoted, never
forwarded, their stores never dead), the frame compaction reserves both and keeps them adjacent and
in order, so the handle still names word 0 with word 1 eight bytes above it. `llvm::fact_dyn_result`
declares the other place a two-word value lives - the result registers - and keeps `%rdx` live at a
`ret` that a one-word result would leave dead. A pass that cannot reason about the second word is
conservative for both words, and a function that builds a pair is not inlined (its slots would move
to registers).

Two slot conventions meet at that fact and they differ by one: the front end indexes slots by the
number `fresh` hands out (slot `k` lives at `-8(k+1)(%rbp)`), while this pass indexes them by
address (`k+1`, from a `-N(%rbp)` operand as `N/8`). `llvm.grl` uses the front end's numbering and
`optimize.grl` converts; the fact itself carries the front end's.

Since the average function builds no pair, the model costs nothing there: with no fact the pass
reads none of the pair state and the emitted code of a pair-free function is byte-identical, and a
pair-building function compiles to the same instructions it did when the pair was declared with a
directive (the assembly of `opt2-dyn-pair-loop` is byte-identical).

The compiler also emits sized-integer comparisons, `& | ^`, checked `+ - *` (8–32 bit, and `+ -` on
`i64`) and division/remainder inline instead of calling `rt_int`, and drops the bounds check of
`v[i]` inside `for i in a..v.len()` / `for i in v.len()` when the body names `v` only as `v[..]` or
`v.len()` and never redeclares `i` or `v`.

Functions whose prologue, epilogue or frame accesses it does not recognize are copied unchanged.
Self-compilation must still reproduce its own assembly byte for byte. There is no loop-invariant
motion, vectorization or instruction scheduling.

## Storage

`u8[]`, `string` and byte views store one byte per element (`rt_pushb`, `rt_atb`, `rt_popb`,
byte-offset views and slices); `T[]` stores eight-byte words. Allocations from fresh arena
memory are not re-zeroed, and blocks of at least 512 KiB grow in place with `mremap`.

Failed assertions and guards abort without unwinding.
`--overflow=wrap` opts user arithmetic into modulo 2⁶⁴, including powers and compound assignments;
checked runtime arithmetic, bounds, UTF-8 and ownership checks remain enabled.

## Verification and artifact regeneration

```sh
bun tools/test-native.mjs x86_64
bun tools/test-native.mjs aarch64
bun tools/test-native.mjs riscv64
bun tools/test-macos.mjs            # static Mach-O objects, executables and ELF non-regression
bun tools/bootstrap.mjs verify all
bun tools/book.mjs check
```

`test-macos.mjs` builds each sample for both Mach-O targets, then checks the objects with
`llvm-objdump`/`llvm-nm` (cputype, sections, sections' segments, underscored symbols, the exact
libSystem import set) and the linked executables (`LC_BUILD_VERSION`, `LC_MAIN`,
`LC_LOAD_DYLIB /usr/lib/libSystem.B.dylib`, `NOUNDEFS`). Nothing is executed.

Cross execution uses QEMU user emulation when the target differs from the host. Tests preserve
existing output on rejection, execute runtime/ownership/generic audits, check guarded failure and
both arithmetic policies, and compare target self-compilation output byte-for-byte. To regenerate
bootstraps, run `bun tools/bootstrap.mjs update all`; failed checks do not replace an artifact.
`manifest.json` records uncompressed bootstrap SHA-256 hashes and Grail source provenance.

## Borrowing and byte indexing syntax

Use `mut name := value` for mutable declarations and `name := value` for fixed bindings.
`&value` creates a readonly byte view; `&mut value` creates an exclusive writable byte view.
The latter requires mutable owned storage or an existing writable capability. Prefix borrowing
binds tighter than binary operators, including bitwise `&`; postfix indexing binds tighter still.
A call's `&mut place` argument, and a `&mut self` receiver, is borrowed after the other arguments
are evaluated (Rust's two-phase borrows), so those arguments may still read the place:
`bump(&mut c, c.pos)`, `ty_kind(&mut c, ty_arg(&mut c, t))` and `c.bump(c.pos)` compile, and the
read sees the state from before the call. There is no need for a temporary: write the read where
it is used. `replace` follows the same rule, so `c.pos.replace(c.pos + 1)` stores the old
position plus one and returns the old position, while the place itself as the value
(`a.replace(a)`) is refused. One shape keeps a temporary: a read through a borrowed vector
element (`c.rows[i].field` of a record element) is a loan, not a copy.
`borrow(value)` / `borrow_mut(value)` are removed; `&value` / `&mut value` are the only references.

Byte buffers, strings and views support `value[index]` and readonly `value[start..end]` slices.
Either slice bound may be omitted. Indexing implicitly borrows its source readonly and retains
normal lifetime, conflict and bounds checks; a slice is not an owning copy. Bounds run once,
left to right. String u8[] cannot be mutably borrowed. Vectors use the same `v[i]` syntax: numeric elements copy, while non-numeric elements remain
borrowed. `&v[i]` and `&mut v[i]` explicitly borrow element slots. Byte writes are `v[i] = x`
through mutable storage or a writable view.

The old `var` declaration and `read(...)`, `mut(...)`, `at(...)`, `slice(...)` and `write(...)`
builtins are removed, as are the `read<a>` / `mut<a>` byte-view types: write `&a [u8]` or
`&a mut [u8]`.

## Collection expressions and generic parameters

Collection literals are `[10, 20, 30]` (a vector whose element type is the first element's, or the
vector type the context expects), `T[...]` with the element type leading, `[v; n]` for `n` copies,
and `["key": value]` for a map - the colon is what makes it a map. The empty forms `[]` and `[:]`
name no element and need an expected type; `T[]` and `[K: V]()` say it themselves. A `[` after an
expression is indexing. Use postfix `.push(value)`, `.pop()`, `.len()`, `.copy()` and `.text()`;
strings append with `.append(source)`. `.pop()` answers `T?` - `None` from an empty collection -
and `.pop()!` insists. Generic user functions and types are checked and specialized
by the Grail-written compiler.

`true` and `false` are the `bool` literals; `bool` does not mix with integers (`&&`, `||` and `!`
are the logical operators, `&`, `|`, `^` and `~` are bitwise on integers). Generic type parameters
are uppercase names without a `type` keyword, e.g. `fn identity<T>` and `fn replace<a,T>`;
lowercase names are lifetimes, which precede type parameters. Existing universal checking remains.

## Callable and concurrency foundations

Function values, capturing closures (`Fn` and `FnMut`), structural `Send`/`Share` bounds,
`Atomic<u64>` and `Mutex<T>` are implemented in the sole compiler, including cross-target lowering.
See [callables and transfer](../docs/design/callables-and-transfer.md) and
[closures](../docs/design/closures.md). Task scopes run on an M:N work-stealing scheduler with
guarded stacks ([scheduler](../docs/design/scheduler.md)), and a failed task is a value its parent
joins ([task failure](../docs/design/task-failure-containment.md)).

User-defined interfaces share the bound syntax with the structural capabilities, with generic
interfaces, associated types, interface inheritance, generic methods and dynamic objects (`dyn I`
owned, `&dyn I` borrowed without allocation). See [interfaces](../docs/design/interfaces.md) for
dispatch and coherence.

Real worker threads (`parallel_map`), `mutex<T>`, hash maps and a sharded concurrent map are
described with their limits in [structured parallelism](../docs/design/structured-parallelism.md).

Sized integers, `bool`, the full operator set and capturing closures are described in
[integers](../docs/design/integers.md) and [closures](../docs/design/closures.md).
