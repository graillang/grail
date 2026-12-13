# Allocation: one global heap, storage as values, allocation as a checked effect

**Decision.** Keep one implicit process heap behind every owned type (`T[]`, `string`, maps,
`^T`, enum payloads). **Reject** allocator parameters (Zig), an allocator type parameter on
collections (Rust `allocator_api`), an ambient context allocator (Odin) and region types
(Cyclone, Vale's region borrowing). Get arena-class speed from storage values that the loan
checker already bounds: retained buffers, spans into input, fixed capacity, and index pools.
Make allocation a precise, checked effect bit. A budget is a capacity that returns a
must-handle `Full`, never a static byte count. Running out of heap is a named fatal error,
not an error result on every allocation. Separately, fix two memory-safety defects in
`lib/bump.grl` (D1, D2) and the string-literal copy (D3) before any further release.

The reason: on these workloads, changing the representation beat changing the allocator in all
three languages. An index pool in Grail runs fewer instructions than a same-code arena in Rust or
Zig. Grail's global heap already performs like Zig's general-purpose allocator. Zig's model would
add 11 `try`s to a 30-line parser; Rust's would add 30 mentions of `A` to a 158-line file.

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/allocation/run.py
```

About 20 s. Python 3 stdlib only. `valgrind`, `rustc` (the nightly `allocator_api` through
`RUSTC_BOOTSTRAP=1`) and `zig` (0.14) are optional and their rows print `SKIP` when missing. Probes
for invalid programs are check-only. The only programs that run are valid ones: the workload, and
an OOM program run under a 512 MiB `RLIMIT_AS`. The script exits nonzero if an inventory row, a
digest, a block count or one of the ordering falsifiers below changes.

## Results

Sample (Linux x86-64, 0.6.0 `2d7da2a1`, rustc 1.98, zig 0.14.1 `-mcpu=baseline`, valgrind 3.25):

```text
no_alloc accepted: record tuple enum option closure fixed-array literal-arg
no_alloc refused (allocates): literal-len literal-eq task_fail fstring vec-literal box | refused (imprecise): clear-u64 push-u64 bump-alloc | no vector reserve
lib/bump memory-safety defects accepted (check only): D1 pub fields x3, D2 stale mark; control use-after-reset rejected
oom under 512 MiB address space: exit 134, 'error: runtime abort', task failure not contained
median of 3 timed runs (wall clock); Ir = callgrind instructions per request (2000-1000 difference)
grail owned           267 ns/req      6338 Ir/req
grail region          196 ns/req      4814 Ir/req
grail view            138 ns/req      3196 Ir/req
grail fixed            76 ns/req      2044 Ir/req
grail tree           2087 ns/req     45154 Ir/req
grail pool            665 ns/req     14081 Ir/req
grail keys           5470 ns/req    110297 Ir/req
grail box             103 ns/req      1352 Ir/req
grail bump             86 ns/req      1692 Ir/req
grail heap blocks/request (dev build, rt_alloc + rt_alloc_unzeroed calls): owned=27 region=0 view=0 fixed=0 tree=382 pool=0 box=24 bump=0
grail tree: drop glue 57% of Ir, allocator entry 11%; lib/bump 71 Ir per value vs global box 56
literal `s := "abc"; s.len()`: 1 rt_lit and 1 heap block per evaluation
rust  owned           378 ns/req      7986 Ir/req
rust  arena           150 ns/req      3830 Ir/req
rust  view             91 ns/req      2012 Ir/req
rust  fixed            66 ns/req      1914 Ir/req
rust  tree           2997 ns/req     71073 Ir/req
rust  tree-arena     1493 ns/req     18199 Ir/req
zig   general         294 ns/req      6234 Ir/req
zig   arena           185 ns/req      4651 Ir/req
zig   budget          152 ns/req      3892 Ir/req
zig   tree           1849 ns/req     35493 Ir/req
zig   tree-arena     1183 ns/req     26933 Ir/req
OK 0 unexpected
```

**The workload** ([workload.grl](workload.grl), [rival.rs](rival.rs), [rival.zig](rival.zig)).
Each request parses a 170-byte HTTP-like line: the method, six path segments, four query pairs and
four headers. Every mode in every language prints the same digest, and `run.py` checks it against a
Python oracle. Modes:

- `owned`: idiomatic owned values (`Req { method: u8[], segs: u8[][], params: Param[] }`), built and
  dropped per request. 27 heap blocks per request in Grail, and also 27 under Rust's counting
  allocator.
- `region`: the same copies, appended to one retained byte buffer with token spans and cleared per
  request. This is what an arena buys for the same data.
- `view` keeps spans into the input line in retained vectors. `fixed` keeps spans in `[16]Tok`
  arrays: its parser is checked `@no_alloc`, and overflowing it returns `false` rather than
  stopping the program.
- `tree`, `pool` and `keys` build a binary tree of depth 7 or 8 per request (the AST shape), with
  nodes as an enum on the heap, as `PNode { left: u64, right: u64 }` in a retained vector addressed
  by index, or through `lib/arena` generational keys.
- `box` and `bump` place 24 small values per request: boxed and dropped on the global heap, or in
  `lib/bump` with a reset per request.
- Rivals: Rust's `arena` and `tree-arena` run *the same generic code* with every `Vec` and `Box` in
  a bump arena (`allocator_api`), reset through `&mut`. Zig runs one `parse(allocator, line)` on
  `smp_allocator` (freed per request), an `ArenaAllocator` reset with `.retain_capacity`, and a 4
  KiB `FixedBufferAllocator` (`budget`: when the buffer is exhausted, `error.OutOfMemory` is counted,
  not a crash).

**What the numbers say.** Instruction counts are deterministic and carry the decision. Wall times
are medians of three runs on an unisolated machine and only confirm the direction.

1. **Grail's global heap is not the bottleneck.** An allocate/free pair costs 56 instructions (`box`).
   The owned parse runs 6,338 instructions per request against Zig `smp_allocator`'s 6,234 and
   Rust/glibc's 7,986, for the same 27 blocks. Removing all 27 allocations while keeping the same
   copies (`region`) saves 24% (4,814). That is the ceiling for any allocator swap on this code.
2. **Same-code arenas pay in the rivals because their general allocators cost more.** Rust saves 52%
   (2.5× wall time) moving from glibc to the arena, and Zig saves 25% (1.6×).
3. **Representation beats the allocator in every language.** `view` and `fixed` cut Grail to 3,196
   and 2,044 instructions, about where Rust lands (2,012 and 1,914). The tree is the case
   that most favors arenas, yet the Grail index pool (14,081 Ir, 665 ns) is ahead of both same-code
   arenas: Rust at 18,199 Ir and 1,493 ns, Zig at 26,933 Ir and 1,183 ns.
4. **Grail's tree cost is drop glue and boxing, not the allocator.** `.D…` drop glue is 57% of the
   enum tree's instructions, and allocator entry is 11%. Each `Tree::Node(Branch { .. })` costs *two*
   heap blocks, from `rt_enum` and `rt_flat_box` (382 per tree of 191 nodes; Rust and Zig use one).
   Those are compiler fixes, independent of any allocator model.
5. **Annotation burden.** Zig's parser needs 11 `try`s in 30 lines plus a separate `deinit`, and every
   `try` is a failure path that overcommit almost never exercises. Rust's `allocator_api` version
   mentions `A` 30 times in a 158-line file, and its collection code is monomorphized per allocator.
   The Grail version mentions allocation nowhere.

## Defects in 0.6.0

| # | Defect | Exact repro (run.py row) | Severity |
|---|---|---|---|
| D1 | `lib/bump.grl` makes the fields its `unsafe` blocks rely on `pub`. Safe code can write `b.cap = 1000; b.alloc_slice(100, 7)` (800 bytes into an 8-byte buffer), `s.count = 2; s.get_mut(1)` (out of bounds), or build a second `BumpSlice { owner: &b, first: s.first, .. }` that aliases a live `&mut`. All three check. | `D1-cap`, `D1-count`, `D1-alias` | **memory safety** |
| D2 | `Bump::rewind` accepts a mark that splits a live allocation. Take `m := b.mark()` at 8, `reset()`, `alloc_slice(2, "x".text())`, then `rewind(m)` and `alloc(5)`: slot 1 now holds the integer 5, while the slice's drop record still drops it as a `string`. A fabricated `rewind(8)` does the same. The checks only cover `mark > used`. | `D2-stale-mark` | **memory safety** |
| D3 | Binding a string literal or using it as a receiver copies it to the heap on every evaluation (`rt_lit`). Affected: `s := "abc"; s.len()`, `"abc".len()`, `s == "abd"` and `task_fail("…")`. Each evaluation makes one `rt_lit` call and one heap block, and the release IR contains `call @"rt_lit"`. The book (bytes-and-text) says a literal "is never an allocation". Passing a literal to a `&str` parameter does not copy. | `literal-len`, `literal-eq`, `task_fail`, `literal …` line | contract, performance, false `@no_alloc` refusals |
| D4 | `@no_alloc` imprecision. `v.clear()` on `u64[]` is refused as an "indirect call" because `rt_vec_truncate` is judged through its dropper argument, which is 0. A push can never be proven quiet, even into spare capacity. A failure message from a literal counts as allocation (D3). | `clear-u64`, `push-u64` | precision |
| D5 | Vectors have no capacity API: `` `u64[]` has no method `reserve` ``, and there is no `with_capacity`, `capacity` or `try_reserve`. Programs cannot pre-size storage or ask for fallible growth. | `reserve` | missing API |
| D6 | Heap exhaustion prints `error: runtime abort` and exits 134, the same text as allocator corruption, with no "out of memory" and no requested size. It also ends the process from inside a task joined with `try_join`. That is consistent with "internal aborts are never contained", but undiagnosable. | `oom` | diagnostics |
| D7 | The library arenas are slower than the heap they are meant to avoid. `lib/arena` stores each value in a one-element vector, so every insert allocates: 110,297 Ir per tree against 45,154 for plain enums and 14,081 for a pool. `lib/bump` takes 71 Ir per value against 56 for a global box plus free, because it appends a drop record even for `u64`. It cannot be used from `@no_alloc` code either. | `keys`, `bump`, `bump-alloc` | performance |

D1 and D2 belong with A1-A3: they are memory unsafety reachable from safe code through the
standard library. A fix flips the four `D…` rows to rejections or to checked failures.

## Proposal

1. **One heap, no allocator in types or signatures.** Runtime work stays where it is: thread caches,
   alignment promises, the leak check at exit.
2. **Allocation is one bit of the callable effect bounds adopted in wave 1** (invocation `E` and
   cleanup `D`). `@no_alloc` remains the checked claim. Fixes needed:
   - literals are static views (D3);
   - truncating or clearing drop-free elements is quiet (D4);
   - a failure message never allocates;
   - every public function's inferred bit goes in its interface, so a change record can report
     "new allocation path", as it already does for new clock reads.
3. **Capacity is the budget.** Add `T[]::with_capacity(n)`, `reserve`, `capacity`, and
   `try_reserve(n) -> AllocError!()`. Add `push_within(x) -> Full<T>!()`, which is `@no_alloc` and
   hands the value back. Add a standard `Bounded<T, @N>` (an inline `[N]T` plus a length). Reject
   static byte budgets (`@alloc_budget(n)`): beyond zero they need bounds on every loop and size,
   and `fixed` shows that zero plus capacity covers the hot path. Runtime budgets are `Bounded`,
   `Region::new(bytes)` and `try_reserve`. All return must-handle results, like Zig's `budget` mode
   but only where the program asks.
4. **Storage values, not allocators.**
   - Rewrite `lib/arena` as `Pool<T>`: values stored in place in one vector, `u32` `Id<T>` handles,
     and a generation check where stale ids must be detected. That is the `pool` mode, generalised,
     and Vale's generational reference as a library type.
   - Rewrite `lib/bump` as `Region`: private fields, an opaque `Mark` with an epoch, and only
     drop-free (`Plain`) values. Allocation is then a bounds check and an add, with no drop log.
     `reset` and `rewind` take `&mut self`, so the existing loan checker keeps rejecting use after
     reset (row `use-after-reset`).
   - D1 argues for a language rule as well: a field that an `unsafe` block relies on must be
     non-`pub` or declared `unsafe` to write.
5. **OOM is fatal and named.** Print `error: out of memory (requested N bytes)` from process-state
   scratch, with its own exit status, as the stack-overflow report already does. Do not put
   `!OutOfMemory` on every allocation. Containing it as a task failure is deferred: the shared
   refill path fails while holding the allocator lock, which `task-failure-containment.md`
   identifies as a deadlock, and a contained OOM would also leak the dead stack's owners.
6. **Compiler work exposed here:** one heap block per enum node instead of `rt_enum` plus
   `rt_flat_box`, and cheaper recursive drop glue (57% of the tree).

**Deferred: scratch-region blocks.** A `region { … }` block would route the heap to a bump and
make frees no-ops for *unchanged* code. Its escape rule would need three new things: a `Freeze`-like
auto trait (no interior mutability that reaches owned data), an effect against static and
thread-local writes in every callee, and a runtime-owned bypass for the runtime's own long-lived
allocations. From attribution, the ceiling is 24% of `owned` and at most 68% of `tree` (drop glue 57% plus allocator entry 11%). Item 6
recovers much of the tree's share without any of that. Reopen only if a runtime-only prototype
(alloc → bump, free → no-op, behind a flag) still gives ≥ 1.3× after item 6, on both `grail check`
of the 104k-line program and a server workload.

**Cost.**
- *Compile time:* none for the default. The effect bit is already computed per body. No
  monomorphization per allocator.
- *Runtime:* the default is unchanged, D3 removes a copy per literal use, and `Region` and `Pool`
  are faster than today's libraries (D7).
- *Annotations:* zero by default, opt-in capacity where bounded memory matters.
- *Checker:* precision fixes in the effect solver, and no new type-system feature (no region
  variables, no allocator parameters).

## Rivals compared

| | Rust global + `allocator_api` | Zig explicit `Allocator` | Odin `context.allocator` | Cyclone / Vale regions | Proposal |
|---|---|---|---|---|---|
| Same code, other storage | yes, with `A` in every type | yes, allocator passed to every call | yes, implicit and dynamically scoped | yes, region-polymorphic types | no: change the representation (measured faster) |
| Use after reset | rejected (lifetimes) | undefined behaviour | undefined behaviour | rejected statically / runtime generation check | rejected (loans); `Pool` ids checked |
| OOM | abort; `try_reserve` | `error.OutOfMemory` everywhere | returned error / nil | n/a | named abort; `try_*` and capacity results on request |
| Burden here | 30 `A` | 11 `try` + `deinit` | none visible (hidden state) | region annotations | 0 |
| Allocation visible to tools | no | in signature | no | in type | effect bit in interface |

Odin, Cyclone and Vale are not installed. Their columns come from their documented semantics,
not from runs.

## Interactions with other tracks

- **Concurrency.**
  - Thread caches belong to the OS thread, and a task moving between workers is fine because the
    allocator is not a park point.
  - `Region` is thread-affine (neither `Send` nor `Share`). `Pool<T>` is `Send` when `T` is.
  - `pool::join` still heap-allocates closures and results (performance chapter): a stack-placed job
    would make join `@no_alloc`.
  - OOM containment needs the allocator to release its lock before it fails.
- **FFI.**
  - Foreign-allocated memory must never reach `rt_free`, which reads a 16-byte header.
  - Memory from Grail's `alloc(T, n)` must never reach C's `free`.
  - Wrap foreign buffers in types whose `Drop` calls the foreign free, and publish the 16/64-byte
    alignment promise in the ABI.
- **Drop.** Drop glue dominates allocation-heavy code (57%). `Region` accepts only drop-free values.
  The exit leak check aborts on a live allocation, so process-lifetime storage must be static or
  dropped.
- **Async / suspension.** A `Region` or `Pool` borrowed across a suspension pins it to that task.
  `no_block` is not `no_alloc`, and the two bits stay independent.
- **Closures.** A local closure does not allocate (`closure` row). Escaping closures do, and a
  callback's allocation must be in its effect bound or callers lose `@no_alloc` (wave-1 effects study).
- **Generics.** Effects are judged per instance today. With no allocator parameter there is no
  extra monomorphization axis. `Bounded<T, @N>` uses value generics, which already exist.
- **Memory model / layout.**
  - Records are inline in vectors and fixed arrays (`fixed-array`, `record` rows are quiet).
  - Enum payloads are boxed twice when returned (item 6).
  - The reuse path zeroes only the requested bytes, and callers rely on that.
- **Allocation × GPU.** Device memory is explicit storage, never the heap. Staging buffers are
  capacities.

## Falsifiers

- Scratch regions are reconsidered if a runtime-only prototype gives ≥ 1.3× on both the compiler's
  check and a server workload *after* item 6.
- `run.py` fails if any of these stops holding:
  - an index pool runs more instructions than a same-code Rust or Zig arena;
  - Grail's `owned` parse exceeds 1.5× Zig's general-allocator instructions;
  - either rival's arena stops beating its own general allocator;
  - the orderings owned > region > view > fixed and keys > tree > pool change.
- If a target domain needs per-allocation recovery with deterministic OOM (kernels, no-MMU
  embedded), whole modules there would need allocator handles. Revisit for that target, not for the
  language default.
- Any D1–D7 row flipping means the defect was fixed. Update the row and the claim together.

## Limits

- One machine (Linux x86-64), one parser and one tree shape, small requests.
- Instruction counts ignore cache misses, so wall time differs. Zig's tree arena runs more
  instructions than Rust's but takes less time.
- Rust's `owned` includes an atomic counter in its global allocator, and uses the nightly API
  through `RUSTC_BOOTSTRAP=1`.
- The scratch-region ceiling is attribution, not a prototype.
- The OOM run uses `RLIMIT_AS`. A cgroup limit or the kernel OOM killer would end the process
  differently.
- The probes show what 0.6.0 accepts. They do not prove D1 and D2 would crash: they were never run.
