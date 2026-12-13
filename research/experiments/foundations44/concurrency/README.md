# Concurrency: race freedom by type, borrows that end before their frame

**Decision.** Keep Grail's structural, Rust-like sharing capabilities (`Send`, `Share`, `Owned`)
and structured scopes. Do not switch to Pony's reference capabilities or to Swift's actors and
region isolation. Make five guarantees, and fix the seven 0.6.0 defects below that break the first
three:

1. **Data-race freedom for safe code (DRF-SC).** A safe program has no data races. Code without races
   behaves sequentially consistently, except for operations the programmer explicitly marks
   relaxed, acquire or release. A race is possible only behind an audited `unsafe` declaration.
2. **Thread affinity.** A value whose type isn't `Send` never runs on another OS thread, including
   when a task resumes on a different worker after it parks.
3. **Borrowed work ends before its frame.** Every execution that borrows from a frame finishes
   before that frame is released on any exit: return, contained failure or cancellation.
4. **No lock-order deadlock, atomic critical sections.** A `lock_with` callback is `no_block`. It
   cannot lock, join, park or sleep. Take several locks with `sync::lock_all` in canonical order.
   *General deadlock freedom is not promised.* A channel receive, a condition, a latch or a join
   with no producer can still wait forever.
5. **Opt-in determinism.** A structured `pool` operation is deterministic when its callbacks have an
   effect bound that excludes synchronization (atomics, locks and channels), clocks, I/O and
   randomness. Then its result doesn't depend on worker count or schedule, and a failure reports
   the lowest failing piece index. Tasks and threads make no determinism promise.

This fits every wave-1 decision. It relies on two of them: effect bounds on callables (guarantees
4 and 5, and the park sites behind guarantee 2) and interface-derived change records (`Send` and
`Share` become interface facts). One wave-1 decision does conflict with 0.6.0, though: checked
arithmetic. `Atomic::fetch_add` wraps silently (C6).

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/concurrency/run.py
```

The script uses Python 3's standard library and takes about 2 seconds. It runs `grail check`
for the probes, emits LLVM for one valid atomics function, and builds and runs one valid program.
No rejected or suspect program is ever built or run. Rust 1.98 (`rustc` on `PATH`) checks three
programs and runs one valid one. Without `rustc` or `ld.lld` those rows print `SKIP`. The script exits
nonzero if any row differs from the results below, so fixing a defect will make this study fail
until its expected outcome is changed on purpose.

## Results (0.6.0, compiler sha256 `dc3a73b5f674`)

```text
compiler sha256 dc3a73b5f674
Grail 32 checks; 16 rejected; suspect accepts: slice poison freed key nest ledger record migrate
LLVM: 9/9 atomic operations and orders, including both CAS failure orders
Run: Atomic<u8> 255 fetch_add 1 under --overflow=checked prints 255 0 (silent wrap)
Rust (1.98.0): rejects &[Cell] to scope, Rc across .await, &mut thread-local; scope joins child before poison (prints 1)
Model: transfer (unsound accepts!/safe accepts/safe programs)
  Grail 0.6      move 0!/51/82  excl 0!/51/82  share 0!/48/52  slice 3!/48/52
  Rust/Grail fix move 0!/51/82  excl 0!/51/82  share 0!/48/52  slice 0!/48/52
  Swift 6        move 0!/82/82  excl 0!/0/82  share 0!/48/52  slice 0!/48/52
  Pony           move 0!/33/82  excl 0!/0/82  share 0!/13/52  slice 0!/13/52
Model: locks, atomicity, determinism
  deadlocking accepted pairs of 16: {'Grail 0.6/Rust': 2, 'leaf+lock_all': 0}
  Swift actor (reentrant): final (balance, withdrawals) [(-20, 2), (40, 1)]
  lock_with no_block/Pony: final (balance, withdrawals) [(40, 1)]
  float reduce over 4 pieces: index-order merge 1 result, completion order 5
```

### What 0.6.0 gets right

All 16 rejection controls fail at the intended rule:

- **Scoped threads:** the body can't write what a spawned thread borrowed, a spawn can't borrow a
  body-local value, and a second `join` is a move error.
- **Unscoped work:** detached threads and `pool::spawn` jobs can't capture a borrow. A thread
  can't capture an unclassified handle.
- **Erased closures:** an erased `FnMut<Owned>` can't be passed where `Send` is required.
- **Pool operations:** `par_chunks_mut` can't alias its slice, and `parallel_map` can't share a
  handle that is only transferable.
- **Tasks:** a task can't take an unclassified item or result, or borrow its spawn argument.
- **Locks:** `lock_with` can't return a borrow of the payload.
- **Atomics:** `load_release` and `store_acquire` don't exist.

The valid controls check: scoped borrows, an `&[H]` of a shareable `H`, an owned detached thread
or job, an explicit `Fn<Send, Owned>`, in-place parallel chunks, and `Mutex<H>` as `Share` for a
transferable `H` (Rust's rule). LLVM receives exactly the orders the source names:
`seq_cst`, `release`, `monotonic`, `acq_rel`, and both failure orders that compare-exchange derives.

### Defects (check-only repros are in `run.py`; nothing invalid was executed)

| # | Defect | Repro (`run.py` row) | Severity |
|---|---|---|---|
| C1 | `thread::scope` joins its threads only when the body returns normally (`lib/thread.grl:410`). A contained failure in the body discards the frame. `rt_contain_tail` (`compiler/runtime.grl:587`) releases and poisons held mutexes, then a thread frees its stack (`rt_os_body_free`, `:5119`; task stacks are recycled). Nothing waits for the scope's threads. Pool forks get this drain (`rt_job_fail`, `:7669`); scoped threads don't. In `freed`, a scoped thread reads `&x` from a thread stack that has been freed. In `poison`, a scoped thread writes a `Mutex` payload while `sync::recover_with` writes it after the poisoned release. Rust's `thread::scope` joins before the guard drops: the `drain` control prints `1`. | `freed`, `poison` | **memory safety** |
| C2 | `Send` for a read-only `&[T]` asks `Send(T)`, not `Share(T)` (`compiler/native.grl:15636`). The checker refuses `&H[]` for a `transferable`-only `H` but accepts `&a[0..1]` while parent and child both use the elements. In the model this is the only unsound cell (`slice 3!`). Rust rejects the `&[Cell]` analogue. | `slice` (controls `vector.ref`, `slice.share`) | **data race** |
| C3 | `thread::Threads` and `ScopedThread` have public fields (`lib/thread.grl:349-356`). Safe code can build `ScopedThread { record: 1, .. }`, whose `join` writes and reads raw words near address 1. It can also overwrite the scope's join ledger (`t.records[0] = 0`). `Thread<R>` keeps its field private (`private` control). | `record`, `ledger` | **memory safety** |
| C4 | `thread::Local` has public fields, and `with` lends `&mut T` through a shared `&Ctx` (`lib/thread.grl:287-308`). `Local { key: a.key, make: vec }` reads a `u64` cell as `u64[]`. With `a.same()`, nested `with` calls create two live `&mut` values for one cell. Rust's `LocalKey::with` gives only `&T` (the `local` control fails to assign). | `key`, `nest` | **memory safety** (type confusion; aliasing breaks `noalias`) |
| C5 | Tasks move between workers when they park (`docs/design/concurrency-model.md:351`), but values live across a park aren't classified. A task can hold an unclassified handle across `host::sleep_ms` and use it afterward. Rust rejects the analogue: an `Rc` held across `.await` in a `Send` future. | `migrate` | thread affinity |
| C6 | `Atomic` read-modify-write wraps silently under `--overflow=checked` (`255 0`). The book documents this behavior, but it contradicts the wave-1 rule that wrapping is always explicit. | `Run:` row | silent behavior |
| C7 | The book says `thread::scope` isn't available yet and the compiler doesn't refuse borrowing or affine `spawn` captures (`book/chapters/concurrency.md:286`, `lib/thread.grl:30`). All three exist in 0.6.0. | `scope`, `detach.borrow`, `affine` | docs |

C1-C4 belong with A1-A3 and A10 as release blockers.

## Rivals

The transfer model enumerates 84 value shapes up to depth 3. Their leaves are plain data, a
transferable-only handle (`file`), a thread-affine handle (`pin`) and an atomic. The wrappers are
`data`, non-atomic `rc`, `arc` and `mutex`. Each `rc` or `arc` node may also be aliased by the
sender. That gives 172 cases per mode, of which 82 are safe as moves and 52 as shared borrows. Each shape is
moved, lent exclusively, lent shared, or lent as a shared slice. Ground truth comes from
reachability: a race is a non-atomic `rc` count or a `file` reachable from both threads, or a `pin`
reachable from the other thread. Each design then accepts or rejects the program from its own rules.
Swift and Pony aren't installed here. Their rules are encoded from the language documentation and
mapped onto Grail's runtime: a Pony `val` cannot contain Grail's non-atomic `rc`.

| | Rust Send/Sync + scoped threads (= Grail fixed) | Swift 6 Sendable, actors, region isolation | Pony reference capabilities |
|---|---|---|---|
| Sound in the model | yes | yes | yes |
| Safe moves accepted | 51/82 | **82/82**: a disconnected value that isn't `Sendable` can move | 33/82: no locks or atomics |
| Scoped `&mut` lent to a worker | **51/82** (rule: `&mut T` is `Send` when `T` is) | 0: a child task can't borrow `inout` | 0 |
| Shared borrows accepted | 48/52 | 48/52, with one `Sendable` instead of `Send` plus `Share` | 13/52: only `val` |
| Critical-section atomicity | a std `MutexGuard` held across `.await` makes the future non-`Send` (Clippy warns); an async mutex allows it | actor reentrancy loses it: overdraft to -20 with 2 withdrawals | behaviours run to completion |
| Deadlock | lock order is unchecked (2/16 pairs deadlock) | unchecked for `Mutex`; actors don't block | no blocking at all |
| Annotation burden | auto traits; `unsafe impl` to opt in | `Sendable` on public types, `sending` and `@Sendable` on parameters | a capability on every reference type, plus `consume` and `recover` |

Why the Rust shape wins for Grail:

- **Scoped exclusive borrows pay off at runtime.** The book measures an in-place `par_chunks_mut`
  at about 44 ms and the owned `into_par_chunks` split at about 100 ms (3M `u64`). Swift and Pony
  can't lend `&mut` to a worker, so they pay for a move or copy.
- **Swift's region isolation adds little here.** It accepts 31 more safe moves, all of them a
  unique `rc` or an `arc` of a value that isn't `Share`. In `lib/`, `examples/` and
  `book/examples/`, `rc::Rc` appears in only 2 files: its own module and the cheatsheet. The cost is
  a flow-sensitive alias analysis at every transfer site and a `sending` contract in signatures.
  **Defer**, and revisit if code that moves `Rc` graphs across threads shows up.
- **Actors as a language feature are rejected.** Reentrancy breaks the invariant that a critical
  section is supposed to protect. A non-blocking `lock_with`, like Pony's behaviours, keeps it.
  Message passing remains a library pattern (`chan`, `Executor`).

## Proposal and costs

| Change | Compile time | Runtime | Annotations | Checker |
|---|---|---|---|---|
| **C2:** read-only `&[T]` and `&T` are `Send` iff `Share(T)`. `&mut [T]` is `Send` iff `Send(T)`. | none | none | none | one branch |
| **C3/C4:** make handle and key fields private, with internal constructors only. `Local::with` takes `&mut Ctx`, so nesting is a borrow error, or it lends `&T`. | none | none | none | none |
| **C1:** each execution keeps a list of borrowers. Pool forks, `thread::scope`, and future task scopes push an entry on entry and pop it on exit. Containment waits for the borrowers last-in, first-out (LIFO) before it settles locks or frees or recycles the stack. | none | about 2-4 stores per scope; the wait happens only on failure | none | runtime only |
| **C5:** a value live across a park point in a task must be `Send`. Park points come from inferred effects; the `@no_block` check already finds blocking chains. (Implemented: E6139 refuses a thread-affine value live across a possible park; a C call or a print is never a park.) | liveness at each parking call | none (pinning the task instead would cost latency) | none; thread-affine work goes to a `thread` plus `Executor` | moderate |
| **G4:** `lock_with` and `RwLock` callbacks are bounded `no_block`. Add `sync::lock_all`, ordered by address. `Condition::wait_with` keeps its built-in release. | one bound check (needs wave-1 effect bounds) | none; `lock_all` sorts n addresses | none at call sites; nested locks become `lock_all` | small |
| **G5:** a deterministic variant of the `pool` bounds, with failure at the lowest piece index. | one bound check | only on the failure path: wait for lower pieces, which the drain already does | one bound in library signatures | small |
| **C6:** `fetch_wrap_add`, `fetch_wrap_sub`, plus a checked `fetch_add` that returns `None` without storing. | none | checked form is a CAS loop instead of one `lock xadd`; wrap form unchanged | renames | none |

Migration scale: `lock_with` appears on 31 lines of `tests/native-cases.json`, `lib/chan.grl` (14), `lib/sync.grl` (12)
and `book/examples/concurrency.grl` (2). That's the audit for G4. `Send`, `Share` and `Owned`
appear 152 times in `lib/` and 0 times in `examples/` and `book/examples/`. Inference already
carries application code, and the proposal keeps that.

## Interactions with other tracks

- **Effects:** guarantees 2, 4 and 5 consume callable effect bounds: park, block, sync, clock and
  I/O. Suspension and blocking must be distinct effects, as wave 1 noted. Capture capabilities
  must survive erasure, which 0.6 already enforces (`erase` row).
- **Failure and drop:** containment discards frames without running drop code. That makes C1
  structural, so every primitive that lends frame memory must register with the drain. Dropping a
  `Thread` or `Job` waits, so it is a blocking cleanup effect.
- **Async:** there is no `async` syntax. If it arrives, a suspension point is a park, and the C5
  rule (live state is `Send`) applies unchanged.
- **FFI:** handles stay default-deny. `handle H: transferable` is an audited claim, like
  `unsafe impl Send`, and C-created threads stay restricted to atomics, `try_` operations and
  `post`. Callback failures discard C frames (documented), so C code must not hold Grail locks.
- **Closures and generics:** capabilities are structural and checked at instantiation, so they
  belong in interfaces. Losing `Send` by adding a field is then flagged as a signature change.
  This is the Rust auto-trait leak, turned into a reviewable fact.
- **Memory model and allocation:** use C++20 orders without `consume`. Out-of-thin-air values remain
  as unspecified as they are in C++. `Atomic<T>` is still an 8-byte heap cell, which adds an
  allocation and a pointer chase and lets neighbouring cells share a cache line. Make it inline,
  move-only (never `Copy`) and aligned, with padding as a library type. Contained failures leak
  what the discarded frames owned.
- **GPU:** `par_split` constructs disjoint pieces, which map directly to dispatch ranges. Device
  atomics and the host/device wire schema (wave 1) are separate. There is no Grail kernel
  language to type.
- **Places and loans:** a scoped spawn keeps the region of the caller's loan, so the
  edge-sensitive loan work must keep `noalias` sound for each `&mut` given to a worker.

## Falsifiers

- A C1 fix that still lets a scoped child run after its frame is freed under ASan or TSan, once
  `freed` and `poison` become runnable.
- A large share of current `lock_with` callbacks that need a lock chosen from guarded data, so
  `lock_all` can't express them. That would mean ranked locks instead of G4.
- Real code that moves `Rc` graphs between threads. That would revive Swift-style regions.
- Common task code that needs a thread-affine value across a park. That would favour pinning over C5.
- A checked atomic `fetch_add` that measurably slows contended pool counters. Then keep the
  wrapping form as the explicit default name.

## Limits

This is one machine (Linux x86-64) and one compiler build. Defects are shown by check-only
acceptance, and runtime consequences come from reading `runtime.grl` and `lib/thread.grl`. The
transfer model encodes my reading of Swift's and Pony's rules. Neither compiler was run. The
deadlock and atomicity models are two-thread textbook cases, not a corpus. The proposal's runtime
costs are estimates; none of the changes is implemented.
