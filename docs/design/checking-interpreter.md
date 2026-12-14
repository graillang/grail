# The checking interpreter

Status: **implemented** (the core, SIMD, heap checks, pointer provenance, leases for the references
made from pointers, threads and tasks, data races between threads, `grail run --check`,
`grail test --check`, the corpus sweep with every runnable case checked or outside the checked
subset). See [Stages](#stages) for what the checks do not cover yet.

`grail run --check FILE.grl` and `grail test --check` run a program in an interpreter instead of
building it. The interpreter executes the program's **checked typed IR**: the word-machine stream
the front end emits once a program has passed every check, before the optimiser
([typed-ir.md](typed-ir.md), "A typed IR with SSA values"), with the runtime compiled into it. That
stream is the closed instruction set every native target is lowered from (`machine.grl`), so a
checked run executes the program as every backend is told to execute it, and nothing else. It is
the reference the foundations plan asks for: the unsafe memory model is defined by rules, and the
interpreter is where those rules are checked against real programs
([foundations-plan.md](foundations-plan.md), "Memory model for unsafe code";
[research](../../research/experiments/foundations44/memory/README.md)).

## What a run does

The compiler (`--interpret`, set by the two commands) checks the program as a build does, keeps the
stream before the optimiser, applies the two lowerings every native stream gets (binary32
constants, the statement table a failure report reads) and hands it to `compiler/interp.grl`:

1. **Decode.** One pass over the text records labels, data (`.quad`, `.asciz`, `.zero`, ...),
   thread-local layout, `.set` frame sizes and statement positions (`.loc`/`.file` after the site
   table, `.gpos`/`.gbase` before it). A second pass decodes every instruction into an opcode, a
   width and three operands, with symbol expressions resolved. A line the interpreter cannot decode
   costs nothing unless it is executed.
2. **Execute.** Sixteen general registers, sixteen SSE registers, the flags, `%fs`, a stack laid out
   as the kernel lays it (argc, argv, envp, an auxiliary vector) and anonymous mappings for the
   runtime's own `mmap`s. The portable atomics (`atom.load`, `atom.cas`, ...) execute with the
   register convention `machine.grl` documents. System calls the runtime makes on one thread are
   emulated (write, read of stdin, mmap, clocks, `getrandom`, signal set-up, exits). Threads are
   emulated too: `clone` makes a thread with its own registers, stack and `%fs`; `futex` waits and
   wakes, the clear-child-tid word a join waits on, `epoll` over the scheduler's `eventfd` fences,
   `membarrier`, guard pages (touching one is that stack's overflow, reported as the native handler
   reports it) and `munmap` of finished task stacks. One host thread runs them all, round robin: a
   thread runs until it waits, spins (`pause`, `atom.spin`), yields, or uses its 4096-instruction
   turn, so a run is deterministic. Time is virtual: the host clock at the start plus one
   microsecond per thousand instructions, and when every thread waits it jumps to the earliest
   deadline, so `sleep` costs nothing and is still seen. Every thread waiting with no deadline is a
   **deadlock**, reported as an error.
3. **Check.** Every block the runtime's allocator hands out (`rt_alloc` and its slow paths) is an
   allocation with a size, a generation (its index) and the program statement that asked for it.
   A block the program frees is held back from the allocator - its address is never reused while
   the program runs - and given back before the runtime counts live blocks at exit. A load or store
   the program's own code makes into a freed block is a **use after free**; freeing a block twice
   is a **double free**; both name the access, the allocation and the free. When the runtime fails
   a program for blocks live at exit, the interpreter names each one by its allocation site.

4. **Provenance.** Every word - in a register, an SSE register or memory - carries the block it was
   derived from. An allocation gives its result a fresh tag; moves, loads, stores, pushes and
   copies (`rep movs`, 16-byte moves) carry it; address arithmetic keeps it while the value stays
   near its block (a pointer plus or minus an offset, or masked for alignment), and anything else -
   two pointers combined, a product, an offset far from the block - is not a pointer and carries
   none. A load or store the program makes through a tagged address must lie inside that block and
   the block must be live: otherwise it is **out of bounds** or a **use after free**, even when the
   address lands in a live neighbour, which an address-only check cannot tell. A block's extent is
   the allocator's usable size (a vector fills its block's capacity without growing), except for a
   block the program asked for itself (`alloc(T, n)`), which is exactly what it asked for. Growth
   (`rt_grow`) ends the old block even when the new one starts at the same address.

5. **Leases.** A reference made from a pointer (`p.as_ref()`, `p.as_mut()`, the slot and plain
   forms) leases the pointee's bytes under the pointer's own lease; under `--interpret` the front
   end marks each with a `lease.mut`/`lease.shared` line, which the native stream never carries.
   Making the reference is an access through the pointer - a write for `as_mut`, which is exclusive
   from creation. Every checked access through lease L to a range ends each other live lease of the
   block that overlaps the range and is not L or above it: an exclusive one always, a shared one
   when the access writes. An access through an ended lease is an **aliasing violation**, reported
   with where the reference was made and the access that ended it. Two `&mut` made from one
   pointer to one place, or a write through the raw pointer while a `&mut` made from it is still
   used, are violations; disjoint `&mut`s and any number of shared references to one place are not.
   The safe checker already rejects these patterns among references it can see; the leases cover
   the references it takes on trust from a pointer.

6. **Data races.** Each thread has a vector clock. A thread start gives the new thread its parent's
   clock; a futex wake, a thread's exit (the clear-child-tid word its join waits on) and a write to
   an eventfd publish the thread's clock at that word, and the waiter, the joiner and the reader take
   it; every atomic (`atom.*`, and the locked `xchg`, `cmpxchg` and `xadd`) reads and publishes at its
   cell, as if sequentially consistent. Each 8-byte word the program's own code touches remembers
   the last write and the last read, as a thread and its clock. A write after another thread's read
   or write, or a read after another thread's write, that the thread's clock does not cover is a
   **data race**, reported with both accesses. On the first corpus sweep this found one in the
   standard library: `Arc::drop` reads and writes the word holding the count cell with plain
   accesses (`lib/rc.grl`), which two handles dropping on two threads do at once.

7. **Initialized bytes.** A block from `alloc_uninit(T, n)` holds no value until it is written: under
   `--interpret` the front end marks it with an `uninit` line, every byte of it starts unwritten, any
   write (the runtime's too) writes its bytes, and a read the program makes of a byte not written
   since is an **uninitialized read**. The allocator returns zeroed memory, so natively such a read
   quietly gives 0. Inline `Uninit<T>` storage is zero-filled by its own `new()`, so it is not
   tracked.

The runtime's own code (functions of `runtime.grl` and `os-linux.grl`) is executed but not checked:
it is what implements allocation. A failure the program itself reports (a bounds check, an
assertion, a refinement, a stack overflow) is reported exactly as the native program reports it,
with the same status.

## Outcomes and status

| status | meaning |
| --- | --- |
| the program's own | it ran to its end (or its own failure), with every check passing |
| 98 | `grail --check: outside the checked subset: KIND (detail)` - the program reached something a checked run deliberately leaves to the host: a foreign function, the file system, a child process, the network, or more instructions than the budget (docs/testing.md, "The checked subset") |
| 98 | `grail --check: unsupported: ...` - a construct the interpreter does not model yet: a gap, which the corpus sweep fails on |
| 99 | `grail --check: ...` - a memory check failed |

Neither is ever a guess: the run stops and says which, with the statement that reached it.
`GRAIL_CHECK_BUDGET=N` bounds a run to N instructions; reaching it is outside the checked subset, so
a sweep is decided by the program and not by the load on the host. A vector operation (`simd.`
line) runs as the scalar x86-64 lanes `machine.grl` defines it by (`simd_x86_scalar`), the same
lowering the native backend falls back to.

```console
$ grail run --check uaf.grl
grail --check: use after free: read of 8 bytes at offset 0 of a 8-byte block, through a pointer derived from it
  --> uaf.grl:6:9 (f_4_main_main)
   = the block was allocated at uaf.grl:3:9 (f_4_main_main)
   = and freed at uaf.grl:5:9 (f_4_main_main)
```

The same program built natively prints the stale value and exits 0. A write two words past
`a := alloc(u64, 2)` that lands inside a second live block `b` is reported as
`out of bounds: write of 8 bytes at offset 48 of a 16-byte block`; natively it silently changes `b`.

## Conformance and coverage

`bun tools/test-check.mjs` runs every runnable case of `tests/native-cases.json` (one program on
x86-64 with a pinned output) through the interpreter and holds its stdout, status and stderr pins to
the case's - the expectations the native suite holds the native program to - so each case is a
differential test of the interpreter against the native build. It also runs the interpreter's own
cases (`tests/check-cases.json`: the memory errors, leak sites, stack overflow and an unsupported
construct). A mismatch, a memory error in a corpus case, a timeout or a failing own case fails the
run; an unsupported case is counted. A corpus case on the `knownRaces` list of `test-check.mjs` must
keep reporting its race (the list names the cause); one that stops is a failure until it is removed.
CI runs it on Linux x86-64.

Coverage (2026-12-14, x86-64; every runnable case is checked or outside the checked subset, and CI
gates on that):

| | cases |
| --- | --- |
| runnable corpus cases | 1283 |
| checked, to the pinned result | 1239 (96.6%) |
| outside: a foreign function | 13 |
| outside: the file system | 18 |
| outside: a child process | 8 |
| outside: the network | 4 |
| outside: longer than the instruction budget | 1 |
| unsupported, mismatched, memory errors | 0 |

Fourteen long cases run with a budget of 20 billion instructions (`tools/test-check.mjs`).

No corpus case reports an error: the interpreter's checks agree with the corpus that its programs
are clean (the two `Arc::drop` races it found are fixed).

`GRAIL_INTERP_TRACE=1` prints a line every 4M instructions: which thread runs where, the thread
states, and the sizes of the interpreter's own tables - what to look at when a run is slow.

## Speed

About 19 million instructions a second of CPU on the development host (the stream is the
unoptimised one: every value goes through its frame slot). A corpus case takes well under a second;
the slowest take minutes, which is what the budget is for.

## Stages

1. **The core (done).** Scalars, records, vectors, slices, strings, calls, closures, generics,
   `dyn`, refinements, the runtime's failure reports; heap generations, use after free, double free
   and leak sites; `grail run --check`, `grail test --check`, the corpus sweep.
2. **Unsafe raw pointers (done).** (a) A shadow tag beside every word gives a pointer the
   allocation it was derived from, so an access outside its own block is out of bounds even when it
   lands in a neighbour. (b) A range-scoped lease tree per allocation for the references made from
   pointers, as above. (c) Initialized-byte maps for `alloc_uninit` blocks. Not yet: leases for
   references the safe checker made (it already proves them), the call-argument reservation (it only
   matters for those), and strict `expose`/`from_exposed` (an address keeps its tag through the
   round trip, because the value is moved, not recomputed).
3. **Tasks (done).** (a) Threads, the task scheduler's workers and reactor, futexes and epoll as
   interpreter threads under a deterministic schedule. (b) Happens-before tracking over threads, as
   above. Not yet: two tasks that run one after the other on the same worker share that worker's
   clock, so a race between them is only seen when they land on different workers (the interpreter
   reports two CPUs: one worker beside the main thread); relaxed atomics are treated as sequentially
   consistent, which can hide a race but never invents one; and a word keeps only its last read, so
   a write racing with an earlier reader that a later, ordered read replaced is missed.
