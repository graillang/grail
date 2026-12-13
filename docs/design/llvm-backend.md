# LLVM backend

Status: stage 1 integrated (`compiler/llvm.grl`, `--backend=llvm`) on Linux x86-64, AArch64 and RISC-V 64, 2026-11-09. Approved direction: LLVM is the optimizing backend; the native
backend stays for fast debug builds and bootstrap. The LLVM version is pinned (system 23.x).

## Why

Measured on the cluster LOD builder (`grail-meshopt` `clod::build`, four builds of a 4 600-triangle
mesh, identical output): C++ `-O2` 0.027 s, Grail 6.3 s, about 230x. The optimised Grail code for
`clod::edge_sq` (three subtractions and a sum of squares) is about 220 instructions:

- every value lives in an 8-byte frame slot and is reloaded around each operation; `optimize.grl`
  promotes only a few hot slots to callee-saved registers and has no register allocator;
- every floating-point operation is a call: `rt_f64_op(op, a, b)` dispatches on an operation code
  to `raw_fadd`/`raw_fmul`/..., and every `f32` result is rounded by a further `rt_f32_round` call
  (998 and 772 call sites in that program; only ten float instructions are inline);
- every element of a non-byte vector is an 8-byte word, so `f32[]` and `u32[]` use twice the
  memory and bandwidth of C;
- index arithmetic is overflow-checked and every access is bounds-checked, with nothing hoisted
  out of loops.

Baseline from `tools/bench.mjs` (native backend, best of three, outputs identical to C):

| benchmark | C `-O2` | Grail native | ratio |
| --- | --- | --- | --- |
| fnv (byte loop, wrapping multiply) | 0.682 s | 50.155 s | 73.6x |
| matmul (256x256 `f32`) | 0.268 s | 84.363 s | 315.0x |
| nbody (`f64`) | 0.147 s | 3.960 s | 26.9x |
| sieve (bytes, bounds checks) | 0.805 s | 14.019 s | 17.4x |
| sort (`u64` merge sort) | 1.207 s | 3.491 s | 2.9x |

## Where LLVM plugs in

The front end emits a closed word-machine instruction stream spelled as x86-64 (NATIVE.md,
*Implementation boundary*). `optimize.grl` rewrites it and `machine.grl` lowers it to AArch64 and
RV64. The LLVM backend is a third lowering of the same stream, in `compiler/llvm.grl`, emitting
textual LLVM IR that `clang -O2 -c` turns into an object for any target LLVM supports.

Stage 1 lowers the stream as it is:

- each Grail function becomes an LLVM function; machine registers and the frame become allocas
  that `mem2reg`/SROA promote, so LLVM's register allocator, inliner, GVN and loop passes apply;
  a frame whose accesses are all constant slots gets one alloca per slot, except a **`DynPair`**
  (a borrowed interface object's 16-byte `{data, vtable}`, recorded as a typed-IR fact for the body
  that builds one - `docs/design/fat-dyn.md`), which is one `[2 x i64]` alloca: its address is
  taken as an integer and both words must be one object, or the second word's store would have no
  reader in the IR and would be dropped as dead;
- flags are modelled explicitly: a compare records its operands and the following `jcc`/`setcc`
  becomes an `icmp`; checked `+ - *` sequences become `llvm.*.with.overflow` plus a branch to the
  abort path, so the checks stay but become cheap and hoistable;
- memory accesses are `load`/`store` of the stream's widths through `inttoptr`; no `nsw`/`nuw`,
  no fast-math flags, `-ffp-contract=off` semantics (no FMA formation), so results stay
  bit-identical with the native backend;
- the private calling convention (up to six words in, one or two out) becomes LLVM's C
  convention for Grail-to-Grail calls; extern C calls keep the ABI lowering the front end already
  performs;
- atomics map to LLVM atomics; `raw_syscall`, `raw_win32` and the thread pointer become
  target-specific inline asm; functions that switch stacks (`raw_switch`, `raw_thread_clone`)
  stay native assembly linked alongside.

### Prototype results (2026-11-09)

A throwaway Python lowering of the raw stream (no `optimize.grl`) to LLVM IR, compiled with
`clang -O2` and linked with the functions it could not lift (stack switching, `%rsp` users,
indirect calls, jump-table targets) as native assembly, produced identical output on all five
benchmarks:

| benchmark | C `-O2` | native | LLVM | LLVM vs native | LLVM vs C |
| --- | --- | --- | --- | --- | --- |
| nbody | 0.147 s | 3.960 s | 1.339 s | 3.0x faster | 9x |
| matmul | 0.268 s | 84.363 s | 1.393 s | 61x faster | 5x |
| sort | 1.207 s | 3.491 s | 2.590 s | 1.3x faster | 2.1x |
| sieve | 0.805 s | 14.019 s | 3.567 s | 3.9x faster | 4.4x |
| fnv | 0.682 s | 50.155 s | 4.903 s | 10x faster | 7x |

What mattered, in order:

1. Lifting the runtime too (drop helpers, allocator, atomics as LLVM atomics, `syscall` as inline
   asm) so LLVM can inline element access and push; until then hot loops called native code and
   LLVM was slower than the native backend.
2. Check failures as a `noreturn cold` call: with six-argument `rt_abort` calls, the element
   accessor `rt_slot` cost 260 against an inline threshold of 225.
3. `internal` linkage for functions native code does not name.
4. `rt_f32_round` (a 199-line software rounding routine called after every `f32` operation) as
   `fptrunc` + `fpext`, which rounds identically: matmul 9.76 s -> 1.39 s.

Requirements found on the way: LLVM may emit `memset`/`memcpy` calls, so the backend supplies
them (Grail programs have no libc); `.L` data labels and inline constant pools must be renamed or
hoisted before two objects can link; debug sections that name function-local labels keep those
functions native.

The remaining gap to C is front-end output: a view allocated and freed per byte access in some
loops (fnv), 8-byte elements for `f32[]`, and bounds checks without loop versioning.

### Integrated backend (stage 1)

`compiler/llvm.grl` implements the prototype's lowering in Grail. Through it every executable
native case (209) produces the same output and exit status, and the benchmarks run:

| benchmark | C `-O2` | native | `--backend=llvm` |
| --- | --- | --- | --- |
| fnv | 0.651 s | 50.155 s | 6.574 s |
| matmul | 0.255 s | 84.363 s | 2.142 s |
| nbody | 0.117 s | 3.960 s | 1.213 s |
| sieve | 0.718 s | 14.019 s | 3.718 s |
| sort | 1.071 s | 3.491 s | 2.674 s |

Self-compilation: the compiler built through `--backend=llvm` (1 053 of its functions lifted)
compiles the full compiler source to output byte-identical with the native-built compiler's
(28 851 897 bytes) in 7.9 s instead of 35.3 s. Lowering the compiler takes 597 s and `clang -O2`
190 s on the loaded build machine; making `llvm.grl` itself faster is the next item, since it
runs in the native-built compiler during bootstrap. Allocation-free register lookup took it to
499 s; sampling the rest shows allocator traffic, not lowering logic: every `view(x)` allocates and
later frees a heap descriptor (`rt_view`/`rt_slice`/`.D4`), and `view("...")` rebuilds and
UTF-8-checks its literal each time (`rt_string_lit`). Passing views as a pointer/length pair
without allocation is the first stage-2 item: it speeds every Grail program on both backends,
the compiler included, and is the same cost that dominates the fnv benchmark.

### After the first front-end and lowering fixes (2026-11-09)

Three changes after stage 1 closed most of the gap to C:

- `bytes[i]` with a simple index reads the sequence directly instead of building, borrow-tracking
  and freeing a temporary view per access (front end; both backends benefit);
- repeat literals `T[v; n]` replace push loops for zero-filled buffers (language);
- one `alloca` per frame slot when every frame access is a constant offset below rbp, so taking
  one local's address no longer pins the whole frame in memory (LLVM lowering).

| benchmark | C `-O2` | `--backend=llvm` | ratio |
| --- | --- | --- | --- |
| fnv | 0.581 s | 0.679 s | 1.2x |
| sieve | 0.616 s | 0.747 s | 1.2x |
| sort | 0.985 s | 1.458 s | 1.5x |
| nbody | 0.109 s | 0.248 s | 2.3x |
| matmul | 0.204 s | 0.657 s | 3.2x |

What remains is mostly `f32`: elements are 8-byte words holding binary64 values, so LLVM cannot
narrow `fptrunc(fmul double)` to a float multiply or vectorize 4-byte lanes. Storing `f32[]`
elements in 4 bytes (stage 2) fixes both.

On AArch64 and RISC-V the word machine returns rax:rdx in x9:x2 (t0:a2) while C returns in x0:x1
(a0:a1), so IR functions are defined as `NAME.ll`, native code reaches them through a thunk named
`NAME`, and IR reaches native functions through `NAME.c`; function addresses always name the
native-convention entry.

### Signatures, linkage and indirect calls (call ABI S1-S2, docs/design/call-abi.md)

Lifted bodies used to be `define {i64, i64} @f(i64 x 6)`, and every call passed whatever the six
argument registers held. A register a body never wrote was passed through to its callees, so LLVM
kept those words alive across every call (fib: rsi, r8 and r9 in three callee-saved registers, five
pushes per frame), and the second result word made the high half of a `mul` and the callee's
`%rdx` part of every result. Nearly every lifted function was also external, because the native
remainder carried its `.type NAME,@function` line and that counted as a use.

- `.type` lines are not uses: a lifted function native code does not call is internal (505 of 590 in
  a small program, where 1 was before).
- The front end records a **signature fact** per body (kind 5: argument words, at most six). The
  lifter defines the body with exactly those parameters, returns `i64` unless a `dyn_result` fact
  makes the result two words, and passes exactly that many words at every direct call; a native
  body with a fact is declared the same way. A function whose address is taken (`NAME(%rip)`, a
  data word) keeps the six-word form, because an indirect call cannot know its target.
- A wrong fact is caught, not trusted: a body that reads an argument register past its fact before
  writing it (`sig_prologue`), or a caller that reads `%rdx` after a call the fact says returns
  one word, drops that fact everywhere and the module is lowered again in the six-word form. Under
  `--verify-facts` it is a compile error naming the fact. `--forge-signature=SYMBOL:WORDS[:1]` is the
  test aid that shows both firing (tools/test-facts.mjs).
- `call *%rax`, the Grail-convention call through a code pointer (closure, vtable slot, function
  value), is lifted on x86-64 as a six-word call through the pointer. A C call through a `cfn` value
  is spelled `call *%r11` and stays native with the import thunks, which use the C ABI. AArch64 and
  RV64 keep indirect calls native: a code pointer names the native-convention entry.

Measured (fib(32), user instructions): 112.8 M before, 74.9 M after, clang -O2 67.1 M. LLVM now emits
clang's own shape (one recursive call, the other turned into a loop, two pushes).

Stage 2 carries type information into the stream so both backends benefit: inline float
arithmetic (no `rt_f64_op`), real `f32` values instead of rounded binary64 words, 4-byte
elements for `f32[]`/`u32[]`/`i32[]`, and pointer-typed loads so LLVM's alias analysis works.

### Stage 2a: 4-byte elements

`f32[]`, `u32[]` and `i32[]` become narrow vectors: the same `{data, len, cap}` header, with `len` and
`cap` counted in elements and a 4-byte stride. Values in registers do not change (an `f32` is still
held as its binary64 value, integers as words), so only the element boundary moves:

- load: a 32-bit load, then `cvtss2sd` for `f32`, sign extension for `i32`, zero extension for `u32`;
- store: `cvtsd2ss` for `f32` (exact, because every held `f32` is already representable), the low
  32 bits for the integers; then a 32-bit store.

The element width is a property of the static type, so the compiler picks the narrow runtime routines
(`rt_push4`, `rt_fill4`, `rt_at4`, ...) the way it already picks `rt_pushb` for bytes; the header
carries no width. Ordering and equality compare the 32-bit units, which order exactly as the words
the same values occupy in a word vector.

References. Every element stays borrowable (`&mut v[i]`, `for x in &mut v`, a `&mut` to a narrow
field of an `extern "C"` record, and a byte of `u8[]`). A reference to a sub-word type (`f32`, `i32`,
`u32`, `i16`, `u16`, `i8`, `u8`) is a pointer whose top bit (63) says how its target is stored:

- clear: a word slot (a local, a Grail record field, a map value), read and written as 8 bytes, as
  every reference was before;
- set: narrow storage (a 4-byte element, a byte, a narrow C field), at the pointer with the bit
  cleared, read and written with the type's width and encoding.

User-space addresses have bit 63 clear on every supported target (Linux, Windows and macOS on
x86-64, AArch64 and RISC-V 64), whatever their alignment (a byte's address may be odd, so the low
bit is not free), and Grail never exposes a reference's address, so the bit is free. Only the three narrow places produce tagged references; every other reference is
untagged, exactly as before. Reading or writing through a sub-word reference tests the bit (a shift,
a `test` and a branch, which LLVM removes wherever the origin is visible). References to word types
are never tagged and their accesses are unchanged.

In the LLVM lowering a narrow load is `load float` + `fpext`, and a store is `fptrunc` + `store float`.
LLVM then narrows `fptrunc(fmul(fpext a, fpext b))` to `fmul float` and vectorises 4-byte lanes.

Measured (x86-64, `--backend=llvm`, loaded machine): matmul (256x256 `f32`) 0.605 s -> 0.239 s, 3.2x
-> 1.3x of C `-O2`; the `f64` benchmarks are unchanged. The runtime's narrow routines (push, fill,
copy, ...) reach memory through `raw_load32`/`raw_store32`, one 32-bit access each, exactly as
compiled element reads and writes do.

Verification: the native suite on all three Linux targets and Windows, the package suites (meshopt and
clod are `f32[]`-heavy and bit-exact against C), the Abundance suite, and the benchmarks; output is
byte-identical before and after, because only storage changes.

Stage 3, only if measurements still demand it: a typed SSA IR emitted directly by the front end.

### Stage 2b: where the remaining gap is (measured)

After stage 2a the benchmarks stand at 1.0--1.2x of C except the two that mutate sequences in their
hot loop (`tools/bench.mjs`, x86-64, best of three). The gap there is not arithmetic, not loads and
not conversions: it is the per-element validation the front end emits for every checked access.

Two of the three checks are not bounds checks at all: they are the front end's *overflow* checks on
the address arithmetic (`s + 8` for the length field, `data + idx * 8` for the element), folded to a
constant compare where the addend is known. They are also the two the compiler can be told not to
emit, because the source that asks for them is the runtime, which knows they are addresses of an
allocation it handed out -- see *the runtime's own address arithmetic* below.

An element access is a fixed instruction sequence in the stream, and the lowering emits it as it
stands:

| stream | IR | purpose |
| --- | --- | --- |
| `movq <slot>,%rax; cmpq $-8,%rax; jae abort` | `load desc` / `icmp ult %desc, -8` / `br` | the descriptor is a real object pointer |
| `cmpq 8(%rax),%idx; jae abort` | `load len` / `icmp ult %idx, %len` / `br` | index in bounds |
| `movq (%rax),%rsi; addq %rsi,%off; jb abort` | `load data` / `add` / `icmp ult %addr, %data` / `br` | the element address does not wrap |

That is eight to nine machine operations per access, each with a dependent load (`slot -> header ->
element`) and three compare/branch pairs, against C's one addressing mode. `nbody` performs eight
such accesses per inner iteration and `sort` three to four per element moved.

To size the cost, the emitted IR was compiled with every branch to a check-failure block removed (a
measurement only: the outputs stay identical because no check fires on these programs):

| benchmark | `--backend=llvm` | checks removed | share of run time | floor vs C |
| --- | --- | --- | --- | --- |
| nbody | 0.256 s | 0.142 s | 44% | 1.34x |
| sort | 1.477 s | 1.172 s | 21% | 1.16x |
| fnv | 0.623 s | 0.601 s | 4% | ~1.0x |
| sieve | 0.660 s | 0.663 s | 0% | memory bound |
| matmul | 0.264 s | 0.425 s | none -- removal is *slower* | latency bound on the `addss` chain |

So `fnv`, `sieve` and `matmul` are already at their floor. `fnv`'s hash chain is a serial
`xor`/`imul` dependent chain, `sieve` stores with stride `i` and is memory bound, and `matmul`'s
inner loop is the serial single-precision `s += a * b` chain; deleting the check branches changes
nothing for the first two and actively mis-schedules the third (0.425 s), which is what a loop that
is latency bound and not issue bound looks like. Everything left is `nbody`
and `sort`, and it is all validation.

#### Why the lowering cannot remove the checks

The checks become cheap only if LLVM hoists them out of the loop, which needs the `len` and `data`
loads loop-invariant. Two things stand in the way, and both are properties of the stream, not of the
IR the lowering writes:

1. *Aliasing*: a store to an element could, as far as LLVM knows, write the descriptor it came from,
   so the header loads cannot be merged across a store. Element and descriptor storage are separate
   allocations by construction, but the word stream carries no type, so the lowering cannot say so.
   Tagging the accesses to model it was tried and does not work (below).
2. *Speculation*: even with perfect alias information LICM will not hoist a `load` from an
   `inttoptr` pointer, because it cannot prove the pointer dereferenceable, and without a hoisted
   `len` the bounds test is not loop-invariant, so no loop unswitching happens either.

Both are exactly the "type information carried into the stream" item that stage 2 introduced and
that stage 3 (a typed SSA IR emitted by the front end) is meant to supply. Loop versioning --
`if len >= 15` in front of the loop, the form a typed backend would use -- needs the same
information: with `i*3+k` derived from `for i in 5 { for k in 3 }`, the front end knows the largest
index, but it does not know the length at that point.

#### The runtime's own address arithmetic

The two address-overflow guards are removed at the source that asks for them rather than in the
lowering: the sequence accessors of `compiler/runtime.grl` (`rt_slot`, `rt_at`, `rt_slotb`, `rt_atb`,
`rt_write`, `rt_len`, `rt_push`, the `4`-wide and byte variants, and the slice/view helpers) now
compose addresses with `wrapping_add`/`wrapping_mul` and read the length field at
`wrapping_add(s, 8)`. The front end then emits a plain add for them and the `cmpq $-8` and `jb`
guards disappear from every element access in every program. The bounds check -- the one that has
meaning, `idx < len` -- is untouched, and user arithmetic stays checked.

This is sound because a real sequence's `data` block cannot cross the top of the address space:
user-space addresses have bit 63 clear on every supported target, the same axiom stage 2a's tagged
references rest on, so neither guard can fire for a sequence the runtime created. A *corrupted*
descriptor -- only reachable by writing through raw memory -- now wraps into a wild access instead of
aborting. Every out-of-range index still stops, including the ones whose byte offset would wrap:
`u64[1,2,3][2305843009213693952]` and `[...][18446744073709551615]` abort on both backends, and four
cases in `tests/native-cases.json` pin that.

Measured by compiling the five benchmarks with the same compiler and only `compiler/runtime.grl`
swapped, then timing the two sets interleaved on the same machine (best of five; `--backend=llvm`,
x86-64):

| benchmark | before | after | change | vs C `-O2` before | after |
| --- | --- | --- | --- | --- | --- |
| nbody | 0.261 s | 0.196 s | **-25%** | 2.3x | **1.7x** |
| sort | 1.522 s | 1.337 s | **-12%** | 1.4x | **1.3x** |
| matmul | 0.266 s | 0.251 s | -6% | 1.2x | 1.1x |
| sieve | 0.709 s | 0.666 s | -6% | 1.2x | 1.1x |
| fnv | 0.646 s | 0.618 s | -4% | 1.0x | 1.0x |

The native backend reads the same stream, so the same two guards disappear there; its timings are
dominated by its own instruction selection and were not measured here.

What is left is the bounds check itself, one compare and one branch per access, plus the sequence
representation (slot load, header load, element access where C has one addressing mode). Removing
the bounds check needs a loop guard -- `if len >= max index` in front of the loop -- which needs the
range facts a typed front end has, i.e. stage 3.

#### Measured and rejected

Each of these was applied to the emitted IR (or the driver) and measured on the five benchmarks;
none moved the numbers, so none is in the tree:

- `!tbaa` nodes separating element from descriptor accesses, and `!alias.scope`/`!noalias` on the
  same pair: no effect, for reason 2 above -- the loads are never hoisted even when they provably do
  not alias, and a `mem2reg` failure is not involved (`sort`'s descriptors already live in
  registers).
- `align 8`/`align 4` on word and narrow accesses instead of `align 1`: no effect anywhere
  (`-O2` already folds the address arithmetic into the operand; nothing vectorises differently).
- `nounwind` on every lifted function definition: no effect.
- `!prof` branch weights marking the check branches as cold: no effect.
- `llvm.loop.unroll.full` and `llvm.loop.unroll.count(N)` on the loop latches: ignored. The lowering
  emits a stream loop as a header with the exit test and an unconditional branch back, and this
  LLVM (23.x) drops the pragma from an unconditional latch.
- `-O3` instead of `-O2` for the `.ll`: 2--5% slower on `nbody` and `sort` (more inlining and
  unrolling of check-heavy code), so the level stays `-O2`.

What does move them is the unroller, which is both a cost and a size question and therefore a
policy decision rather than a lowering fix: `-mllvm -unroll-threshold=200000` fully unrolls the
`for i in 5 { while j < 5 { for k in 3 } }` nest of `nbody` (ten copies of the pair body, three of
the inner one), which lets LLVM CSE the `p[i*3+k] - p[j*3+k]` the source computes twice, merge the
redundant header loads and checks, and schedule the remaining dependent loads together: nbody
0.263 s -> 0.209 s (21% faster) and sort 1.549 s -> 1.448 s (6%), with `fnv` and `sieve` unchanged.
It is not adopted: `nbody`'s main function grows fivefold (513 -> 2493 instructions) and `clang`
takes several times longer on the module (the `matmul` module did not finish inside a ten-minute
budget), for a 21% win on one benchmark.

The lowering's own share of the loop is small. With the checks removed the only overhead left
against C is the representation: a sequence value is a pointer to a `{data, len, cap}` header, so an
access costs a slot load, a header load and the element access where C has one addressing mode
(that is the 1.34x floor of `nbody`); `sort`'s floor is 1.16x. A one-guard-per-straight-line-region
form (all the conditions of a run of accesses ANDed into one branch, the element loads after it)
would cut the block count per iteration without removing the compares, but it needs the same
"an element store cannot write the descriptor" fact to move a later access's check in front of an
earlier store, so it is blocked by the same missing type information.

### Stage 2c: re-measured on a shared machine, and the two facts still missing (2026-11-10)

The stage 2b numbers were best-of-three on an idle machine. Re-measured with `tools/bench.mjs
--rounds 9`, which interleaves the two binaries round by round and reports the median of each, on
the same 24-core host under a load average of 17 (`nbody` C time `0.107 s`, `sort` `1.004 s`):

| benchmark | C `-O2` | `--backend=llvm` | ratio | checks' branches removed | ... and `-unroll-threshold=2000` |
| --- | --- | --- | --- | --- | --- |
| fnv | 0.570 s | 0.600 s | 1.05x | 1.01x | 1.00x |
| sieve | 0.682 s | 0.726 s | 1.07x | 1.09x | 0.99x |
| matmul | 0.210 s | 0.274 s | 1.30x | 1.95x | 1.73x |
| sort | 1.004 s | 1.469 s | 1.46x | 1.21x | 1.20x |
| nbody | 0.107 s | 0.259 s | 2.42x | 1.48x | 1.25x |

Pairing and a median matter here: an earlier 7-round paired run, at a load average of 9.5, gave
1.05/1.14/1.24/1.55/2.29, while single runs of `sieve`'s C baseline moved between `0.55 s` and
`0.89 s` depending on what else was running on the host. The two paired runs agree within 7% on
every ratio (`sieve` 1.07x against 1.14x), so a difference smaller than that is not a result on
this machine. The "checks removed" column deletes the branch
of every check (measurement only: no check fires on these programs, so the output is unchanged),
and bounds what removing the validation entirely could buy.

Re-tested this round, all with no measurable effect, so none is in the tree:

- `!alias.scope`/`!noalias` over *three* disjoint regions -- frame slots (allocas), sequence
  headers (the `i64` accesses through `inttoptr`) and element storage -- rather than the
  header/element pair of stage 2b. The metadata verifies and reaches the IR; still nothing is
  hoisted and no benchmark moves. This is the strongest form of the "say the aliasing facts
  explicitly" experiment, and it confirms the stage 2b reading: non-aliasing is not what is
  missing.
- `llvm.loop.unroll.full` on every loop-closing branch (the latch), re-confirmed: ignored.
- `-funroll-loops`, and `-mllvm -inline-threshold=500` / `2000`: no benchmark improves; `sort` and
  `nbody` are up to 3% slower with more inlining.
- `-mllvm -unroll-threshold=2000`: `nbody` 2.42x -> 1.77x (22%), everything else unchanged, at
  +5-42% `clang` time and +27-51% object size on these five modules (measured per module). On the
  compiler's own module -- 190 s of `clang` at `-O2` -- that cost is not defensible for one
  benchmark, so the level stays `-O2` with the default threshold. Recorded rather than adopted.

#### Why "removing the checks" makes `matmul` slower

Stage 2b called this "latency bound on the `addss` chain". It is not. The kernel after the branches
are removed is unrolled by two, and the unrolled pair carries the `f32` accumulator **as a double**:

    2051a0: movss (%r10),%xmm2          ; a[i*4+k]
    2051a5: mulss (%r11),%xmm2
    2051b0: cvtss2sd %xmm2,%xmm2
    2051b4: addsd %xmm0,%xmm2           ; the sum, in binary64
    2051bb: cvtsd2ss %xmm2,%xmm0        ; round back to f32
    2051c8: addss %xmm0,%xmm1           ; second element of the pair, narrow
    2051cf: cvtss2sd %xmm1,%xmm0        ; widen for the next iteration

A convert per element, plus a binary64 add and a convert back per pair, all on the accumulator's
dependency chain, where the un-unrolled loop has a single `addss`. That is why the "no checks"
build takes 56% *longer* rather than less (`0.274 s` -> `0.427 s`): the value in the word is a
binary64, the round to `f32` is `fptrunc`+`fpext`, and once the loop-carried `phi` is `double`
`InstCombine` can no longer narrow `fptrunc (fadd double)` to `fadd float`, because the
accumulator operand is a `phi double` and not visibly an `fpext` of a float. The stage 2a
narrowing of `fptrunc (fmul (fpext a), (fpext b))` works precisely because both operands are; the
second element of the unrolled pair narrows for the same reason, and only the carried one does
not.

#### The two facts the lifter cannot supply

Everything left is one of two pieces of type information. Both are cheap to state and both are
outside what a lowering of the untyped word stream can derive, however it is written, because the
fact is destroyed before the lifter sees it.

**F1 -- "this word is a pointer to a 24-byte sequence header `{data, len, cap}`, and element storage
is a separate allocation."** It would let the header loads (`len` at +8, `data` at +0) be emitted as
loads through a real `ptr` carrying `dereferenceable(24)`, with element accesses in a different
alias scope. Unblocks: hoisting `len`/`data` and with them the bounds compare out of the loop, and
only then does the per-access cost fall from three dependent loads and three compare/branch pairs
(the `movq slot,%rax; cmpq $-8; jae ... cmpq 8(%rax),%idx; jae ... movq (%rax); addq; jb` sequence
of stage 2b) to one addressing mode. Worth: the whole of the checks column above -- 44% on `nbody`,
22% on `sort`, and it is the only route to the representation floor (1.3x on `nbody` with the
checks already gone) because that floor *is* the un-hoisted header load. Why the lifter cannot:
it sees `i64` words, so every access is `inttoptr`; alias metadata alone changes nothing
(measured above), and a load through `inttoptr` is never provably dereferenceable, so there is
nothing to hoist on. The `cmpq $-8` that validates the descriptor proves the property to a human
and to nothing else.

**F2 -- "this word holds an `f32`".** It would let an `addsd` whose operands are both `f32`-valued
be emitted as `fadd float` plus an `fpext`, which is bit-identical (the double add is exact for two
floats, and `fptrunc` of it is the correctly rounded float sum: with `53 >= 2*24+2` double rounding
is safe, the same argument stage 2a already uses for `fmul`). That keeps the loop-carried value a
`float`, so the accumulator never becomes a `phi double` and narrowing survives unrolling. Worth:
on `matmul`'s kernel it removes two conversions and a binary64 add from the accumulator's chain --
the unrolled kernel that pays them is measured at 1.95x against the un-unrolled 1.30x. What the
narrowed *and* unrolled kernel would run at has not been built, so it is an extrapolation: there is
no reason for it to be slower than the un-unrolled loop, and the widening is the whole of what the
unrolled version added, but the number is not measured. What is measured is that the widening is
the entire regression, and that this fact is what makes the unroll lever usable for `f32` code at
all. Why
the lifter cannot: `rt_f32_round`, `cvtss2sd` and narrow element loads each establish "`f32`" in
the block that produces them, but the value then crosses a frame slot (and, for `matmul`'s `s`, the
loop), and the front end's `rt_slot4`/`rt_f64_op` inlining happens in `clang`, after the lifter has
finished, so the word's `f32`-ness is not visible where the arithmetic is emitted.

Ranked next steps: F2 first (self-contained, one benchmark at 1.3x, and it unblocks unrolling for
all `f32` code); then F1 (the larger prize, but it changes the sequence ABI the lifter emits and
touches every access). Both are stage 3 -- a typed SSA IR emitted by the front end -- and neither
is reachable by further work inside `llvm.grl` alone, which is what this stage set out to test.

#### What was not attempted

Eliding the address-overflow check (`addq %rsi,%off; jb`) or the descriptor-validity check
(`cmpq $-8`) by pattern-matching the access idiom was considered and dropped: it is sound under the
same axiom as the tagged references of stage 2a, but recognising the idiom needs per-value
provenance ("this is the `data` field of a descriptor whose `len` bounding this index"), and a
change that elides a check it should have kept violates the bit-identical requirement. It is a
front-end job, for the same reason as F1.

## Small triangular loops

`compiler/llvm.grl` recognises the word-stream shape of
`for i in N { mut j := i + 1; while j < N { ...; j += 1; } }`. It asks for
`llvm.loop.unroll.full` on **both** backedges. With only the outer hint LLVM 23 left
part of the inner loop rolled; the inner hint alone could not resolve the variable
trip count. Together, unrolling the outer loop exposes constant counts for the
inner copies. No global unroll thresholds, arithmetic flags or safety checks change.
The match is a cost heuristic, not a trip-count assertion. LLVM must still establish
legality and can decline the hints.

The filter admits one nest per function, a literal N of 2–6, at most 640 raw
stream lines including both latches, and at most one additional counted dimension
of 2–4. It skips other branches and calls outside a short list of numeric and
fixed-array helpers. These limits bound the requested expansion, not final machine bytes.
`bun tools/test-facts.mjs` checks the hints, guard cases and exact nbody energies.

Compared with `6d205982` on a Ryzen 9 7900X, clang 23.1.5, Linux x86-64,
`grail build --release bench/nbody.grl` (default ThinLTO), unchanged input:

- Median of 15 alternating runs pinned to one CPU after one warm-up each:
  103.35 → 66.52 ms on a shared host (36% less time). Quieter runs were about
  93 → 59 ms. Both energy lines matched byte for byte, also with `--lto=off`.
- GNU `size` text: 249,975 → 252,724 bytes (+1.1%). Seven alternating builds
  per compiler with empty build caches: median 1.03 → 1.00 s. Build times varied
  considerably; no clear compile-time change.
- `matmul`, `sieve`, `dot_f64`, `sort` and `simd_mat4` emitted byte-identical
  LLVM IR to baseline and matched its outputs and text sizes.

## Verification

- A benchmark suite (`tools/bench.mjs`) times Grail against C `-O2` on meshopt simplify, clod,
  JPEG/PNG decode, zlib inflate and the Borg wire codec, and records the ratio per backend.
- The LLVM backend must pass the full native suite (`tests/native-cases.json` - 855 cases at the
  time of writing, and the count is not a target) and every package suite, and produce
  byte-identical program output to the native backend.
- Self-compilation through LLVM must produce a compiler whose output matches the native-built
  compiler's output byte for byte.

## Not in scope here

LLVM does not change Grail's semantics: overflow and bounds checks, ownership checks and the
deterministic float rules all stay.

## RISC-V bitcode links

Every RV64 module has the error-on-conflict `target-abi=lp64d` LLVM flag.
The function attributes and LLD target machine both select M, A, F and D:
Clang's `-march` and `-mabi` alone do not survive a ThinLTO link. Run
`python3 tools/test-rv64.py` with `GRAIL` set to the compiler to compare
mixed C calls across native, non-LTO and ThinLTO and reject a soft-float provider.
