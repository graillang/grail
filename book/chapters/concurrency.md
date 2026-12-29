# Threads, atomics and mutexes

`parallel_map(items, context, f)` runs `f(item, context)` on real worker threads and returns the
results in order. It is structured: every worker is joined before the call returns, so a worker
can safely use shared data, here `&shared`. What crosses the boundary is classified structurally -
the item, the result, the context *and* the closure's captured environment each have to be
transferable (may move to another thread) and, where several workers share them, shareable. A
foreign handle is neither until its declaration says so, so a handle captured by a closure is
refused by name, with the capture and the path that reached it in the message. A shared slice
`&[T]` lets every holder read the same elements at once, so moving one to another thread needs
shareable elements (`Share(T)`), as `&T` does. Moving owned data or an exclusive `&mut [T]` needs
only `Send(T)`. Results must hold no
borrows. The library's generic bounds are spelled `Send`, `Share` and `Owned`, and a closure
parameter states the same bounds on its type: `v.par_map(f)` takes `f: Fn<Share>(T) -> U`,
`pool::spawn` takes `f: FnOnce<Owned, Send>() -> R` (see "Saying what a closure may capture" in the
closures chapter). A wrapper that takes a bare `Fn(..)` cannot pass it on to a worker: its type no
longer shows the captures the worker would reach.

{{example:concurrency}}

Behind `parallel_map` are the scheduler's worker threads, one per CPU - the same ones that run
tasks - stealing work from each other, so a call pays no thread-creation cost, a nested call uses
the same workers, and the calling thread runs leaves itself instead of sleeping.
Packed arrays stay packed across worker boundaries. For example, mapping `[]f32` to `[]f64`
reads four bytes per input and writes eight per output. The pool checks both byte extents before
launching jobs. Reduction partials use the result type's storage, not the callback argument size.

For `[]T`-shaped work, `lib/pool.grl` wraps it in methods on the data, named after rayon's:
`items.par_map(f)` consumes the vector and returns the mapped vector, `pool::run(count, f)` gives
job `i` to `f(i)`, `data.into_par_chunks(grain, f)` consumes a vector and hands each job one
contiguous owned piece of at most `grain` elements, `pool::range(n, grain, f)` calls `f(lo, hi)` per
piece of `0..n`, `pool::reduce(n, grain, zero, leaf, merge)` folds the pieces' results in index
order, and `pool::join(a, b)` forks `a` for any worker to take, runs `b` on the calling thread, and
returns both owned results as a `pool::Pair<A, B>` with fields `first` and `second` - if no worker
took `a`, the caller runs it too, so a join costs little when there is nobody free to help. The
structured calls here (`par_map`, `into_par_chunks`, `run`, `range`, `reduce`, `join`, `with_class`)
join before returning, so their closures may borrow the caller's frame; only a job handle that can
outlive its statement (`pool::spawn`, `parallel_spawn`, below) needs owned, transferable captures.
Results come back in input order whatever order the jobs finish in. And the pieces depend on the
length and the grain only, never on the number of cores, so a floating-point `reduce` prints the
same bits on a laptop and on a 64-core server. When several pieces fail, the failure reported is the
lowest-indexed piece's, whichever failed first.

Determinism is opt-in. Inside a `$deterministic` function the compiler follows the callbacks of
`pool::run`, `range`, `reduce`, `par_map`, `into_par_chunks`, `par_chunks_reduce`, `par_chunks_mut`
and `zip2`..`zip4` into their pieces and refuses any that synchronizes (atomics, locks, channels) or
reads the outside world (clocks, I/O, randomness). Such a call's result, and its
failure, do not depend on the worker count or the schedule; an in-place form that fails leaves its
slice partly written. `join`, `spawn`, tasks and threads make no determinism promise. See
`docs/design/parallelism.md` and `docs/design/effects.md`.

### Parallel loops

A parallel loop in Grail never asks the compiler to prove that two workers touch different
elements. The library *constructs* the split instead - from the length and a grain alone, the same
pieces on any machine - and hands each worker exclusive slices of its own piece, so the ordinary
borrow rules do the rest: nothing else in the program can reach the data while the loop runs, and
an index past a piece is a bounds check, never a write into a neighbour's.

`(&mut data[a..b]).par_split(grain, f)` is the in-place form of the owned one: the compiler
splits an exclusive slice into disjoint exclusive pieces of at most `grain` elements and hands each
job `&mut [T]` over its own elements, so nothing is moved or copied - the same 3M-element pass that
costs ~100 ms through `into_par_chunks` costs ~44 ms here, as one job. Piece `k` is
`[k*grain, min(n, (k+1)*grain))`, so disjointness and coverage are arithmetic rather than a checked
property. The `&mut` slice is the whole vector's loan, so no capture in the callback can
reach that data, and the slice a callback holds has its own length, so an index past the chunk is a
bounds check rather than a write into a neighbour. `data.par_chunks_mut(grain, f)` wraps it,
passing each piece's first index too: `f(base, piece)` has `piece[i] == data[base + i]`; `grain` is
a `u64 where grain > 0`, so a zero grain is refused where it is written.

{{example:pool-split-mut}}

`pool::zip2(a, b, grain, f)`, `pool::zip3` and `pool::zip4` run one parallel loop over several
columns at once - the shape of an ECS system, positions updated from velocities. Every slice is cut
at the same indices into pieces of at most `grain` elements, and `f` gets the k-th piece of each, so
`p[i]` and `v[i]` in the callback are the same row. The slices must be equal in length (checked once,
as the call runs: `parallel_for_zip: slice argument 2 has length 4, which is not the first
slice's`); the exclusive ones are written, the shared ones read by every worker, and as with
`split_mut` the pieces depend only on the length and the grain. Each argument takes its loan at the
call, so the same vector cannot be passed twice with one `&mut`, and the callback cannot capture any
of them. The builtin underneath, `s1.par_for_zip(.., sn, grain, f)`, takes one to six slices (five when the callback is a closure).

```grl
pool::zip3(&mut pos[0..n], &vel[0..n], &mut life[0..n], 4096, |p: &mut [f32], v: &[f32], l: &mut [u32]| {
    for i in p.len() {
        p[i] = p[i] + v[i] * dt;
        l[i] = l[i] - 1;
    }
});
```

`xs.par_chunks_reduce(grain, zero, leaf, merge)` is the read-only reduction: `leaf` per piece, the results folded in index order,
so a floating-point sum has the same bits on one worker and on sixteen.

`(left, right) := split_at_mut(s, mid)` cuts one exclusive slice into its two halves, `s[0..mid]` and
`s[mid..len]`, and checks `mid <= s.len()` as it runs. Both halves can be used, written and passed on
at once - each is a disjoint piece of the same loan, which is how divide-and-conquer code (a parallel
sort, a tree build, a hand-written chunker) gets two exclusive pieces without the compiler reasoning
about indices. `s` and the vector behind it are out of reach until both halves end, and two
overlapping borrows inside one half still conflict.

```grl
fn bump(s: &mut [u64], depth: u64) {
    if (s.len() < 2) || (depth == 0) {
        for i in s.len() {
            s[i] += 1;
        }
        return;
    }
    (left, right) := split_at_mut(s, s.len() / 2);
    bump(left, depth - 1);
    bump(right, depth - 1);
}
```

`parallel_spawn(f)` returns a `Job<R>` you can wait on later with `job.join()`, or
`pool::spawn`/`job.join()`. A handle may outlive the statement that made it, and even the frame: its
captures were moved into the job and its result comes back owned, so nothing it holds is frame
memory. The compiler refuses a callback that captured a *borrow* (the handle's type records no such
lifetime; the error spells the capture list that moves the values in, such as
`[move data, copy n]`), a job that would return another handle (two waits on one record), and
sharing a handle between threads. Dropping a handle without waiting on it waits and discards the
result, so a job is never left running with no owner. Its result must therefore be droppable.

To run a callback at a chosen priority and handle its result here, use
`pool::with_class(pool::Class::Normal, || parse(input))`. `pool::Class` is `Frame`, `Normal` or
`Background` (frame work is taken first, and at most a quarter of the workers run Background jobs).
The call joins before returning, so the closure may borrow `input` and returns an owned, transferable
result `R` (including a result such as `E!T`, which the caller must still handle). It does not turn
a trap into a value: under the default `--trap-policy=abort` a trap ends the process, and inside a
task under `--trap-policy=contain` it is contained at the task's `try_join` like any other worker
trap.

{{example:pool-job-handle}}

In the `concurrency` example above, four tasks each increment an `Atomic` counter and a
`Mutex`-protected total 1000 times. The `Atomic` uses `fetch_add`. Without needing an import,
`shared.total.lock(|v| { v.* += 1; })` gives the callback exclusive access to the payload only
while the lock is held. A closure can capture the amount to add. It cannot return or stash a
reference to the guarded value, take another lock, join, park or sleep. The compiler checks
`no_block` for `lock`, `try_lock`, `recover`, `sync::lock_pair`, the `RwLock` read and write
operations, and both callbacks of `Condition.wait(&m, ready, then)`. The condition checks `ready`
under the lock, releases it while waiting, and runs `then` under the lock when ready.

The callback must also finish cleaning up **without blocking**. Suppose `item` has a
blocking `Drop`, `key` is optional, and `m` guards a vector. Compare these two bodies:

```grl
m.lock([move item, move key] |a| -> u64? { k := key?; a.push(item); k })
m.lock([move item, move key] |a| -> u64? { a.push(item); k := key?; k })
```

The first is rejected (E6220): `?` can return `None` while the callback still owns
`item`, so it might drop the item under the lock. The second transfers ownership
before either exit, but also **inserts even if the key is missing**. To skip the
insert on `None`, check the key before calling `lock`. A separate `drop($no_block)`
bound checks disposal of an *uncalled* callback: even the second closure still owns
`item` until called, so neither meets that extra bound.

`no_block` is not `no_suspend`. A task may call `host::yield_now()` under the lock; it
keeps the lock even if it resumes on another worker. Keep callbacks short. Yielding does
not let another task take that lock, so do not spin waiting for it to do so. For work
that must stay on one worker, check `$no_suspend` on the callback itself.

In `examples/locked_ticket.grl`, `reserve` returns `Limit!u64`. The line
`ticket := last.lock(reserve)?;` releases the lock before `?` propagates an error or the
caller writes to disk. If the write fails, the counter stays advanced: tickets stay unique,
but there can be gaps. Use `try_lock` only if a busy lock is a separate outcome: `None` means the callback
never ran, not that `reserve` failed.

Use `lock_until(deadline, f)`, `read_until`, `write_until` or
`wait_until(&m, deadline, ready, then)` for a cancellable wait with a deadline. A semaphore's
`acquire(n, f)` or `acquire_until(n, deadline, f)` holds permits, not a lock: `f` can block.

Waiting threads sleep in the kernel (futex) instead of spinning. To hold two locks at once, take them
together with `sync::lock_pair(&a, &b, |x, y| ...)`:
it locks them in one order (by address) whatever order they are named in, so two tasks locking the
same pair cannot deadlock each other.

### Atomics and memory orderings

`Atomic<T>` holds a `u8`, `u16`, `u32`, `u64`, `i8`, `i16`, `i32`, `i64`, `bool`, or any fieldless `enum`. Its type comes
from the value it starts with: `Atomic::new(0)` is an `Atomic<u64>`, as it always was, and a narrow
cell starts from a value of its type, `Atomic::new(0.u8())`. Every operation is a method, and its
memory ordering is part of the name. The bare name is sequentially consistent, so the short
spelling is always the safe one:

| operation | names |
|---|---|
| load | `load`, `load_relaxed`, `load_acquire` |
| store | `store`, `store_relaxed`, `store_release` |
| checked read-modify-write, returns `T?` | `fetch_add`, `fetch_sub`, each also `_relaxed`, `_acquire`, `_release`, `_acqrel` |
| read-modify-write, returns the old value | `swap`, `fetch_wrap_add`, `fetch_wrap_sub`, `fetch_and`, `fetch_or`, `fetch_xor`, `fetch_min`, `fetch_max`, each also `_relaxed`, `_acquire`, `_release`, `_acqrel` |
| compare-exchange | `compare_exchange(expected, new) -> T` returns the value it saw; `compare_exchange_weak(expected, new) -> bool` may fail spuriously and returns whether it stored; both also `_relaxed`, `_acquire`, `_release`, `_acqrel` |

A pair that makes no sense has no name, so `load_release` is a "no method" error that lists the
loads there are. `fetch_add` and `fetch_sub` return `Some(previous)` on success and `None` without
storing on overflow. They retry a strong compare-exchange on contention. `fetch_wrap_add` and
`fetch_wrap_sub` explicitly wrap at `T`'s width and return the previous value. Both forms
evaluate the operand once. The operations `fetch_min`/`fetch_max` compare as
`T` does: signed for `i*`, unsigned for `u*`. An `Atomic<bool>` has no arithmetic, and an `Atomic<Enum>` provides `load`, `store`, `swap`, `compare_exchange`, and `compare_exchange_weak` (plus their ordering variants). A
compare-exchange's failure ordering is derived as C++ derives it: acquire for `_acquire` and
`_acqrel`, relaxed for `_relaxed` and `_release`. `fence()`, `fence_acquire()` and
`fence_release()` are standalone fences, and `spin_hint()` tells the CPU that a loop is waiting
(`pause`, `yield`, or RISC-V's `pause`, which is a no-op on cores without it).

```grail
mut seen := counter.load_relaxed();
while !counter.compare_exchange_weak_acqrel(seen, seen + 1) {
    seen = counter.load_relaxed();
}
```

Each method compiles to the instructions at the call site. There is no runtime call, so none of
them allocates or fails, and every one is allowed in a `$no_alloc $no_panic` function. The ops are:

- **x86-64:** acquire loads and release stores are plain `mov`s. A sequentially consistent load is
  a `mov` as well, and a sequentially consistent store is an `xchg`. A 64-bit `fetch_wrap_add` is one
  `lock xadd`. Operations that compute the new value from the old one, such as `fetch_min` or a
  narrow `fetch_add`, are a `lock cmpxchg` loop.
- **AArch64:** `ldar`/`stlr`, and exclusive-pair loops (`ldaxr`/`stlxr` and their relaxed forms) on
  the v8.0 baseline.
- **RISC-V:** AMOs (`amoadd.d.aq` and so on), LR/SC loops, and the fences of the standard mapping.
- **LLVM backend:** `load atomic ... acquire`, `atomicrmw ... acq_rel` and `cmpxchg weak`, with the
  orderings the source asked for.

An `Atomic<T>` is inline storage one word in size (no heap cell): a narrow element is stored
extended to the 64-bit word, and `Atomic::new` does not allocate, which is why its operations are
allowed in `$no_alloc $no_panic` functions.

### Litmus tests

`bun tools/test-atomics-litmus.mjs` builds three programs for x86_64, aarch64 and riscv64, with
both backends, and runs them. The two cross targets run under qemu-user:

- `tests/atomics/litmus.grl`: message passing, with relaxed data, a release flag and an acquire
  read, over 20,000 rounds. Then 24 jobs count through `compare_exchange`, through a
  `compare_exchange_weak` retry loop, through `fetch_add`, and through a 16-bit `fetch_wrap_add` that
  wraps. They also drive `fetch_min`/`fetch_max` to the i64, u8 and i8 boundaries.
- `tests/atomics/litmus_sb.grl`: store buffering with sequentially consistent stores and loads.
- `tests/atomics/widths.grl`: every width wraps at its own size, with min/max at every boundary.

qemu-user runs the guest on the host's memory model, so on this x86 machine it is mostly stronger
than the hardware it emulates. What each test can catch therefore depends on where it runs:

| test | catches a fault under qemu (x86 host) | catches it only on real hardware |
|---|---|---|
| message passing (release store, acquire load) | a missing atomic on x86-64 itself | aarch64 and riscv64: the x86 host never reorders two stores or two loads, so a dropped `stlr`/`ldar` or fence goes unseen under qemu |
| store buffering, seq_cst | x86-64 (a seq_cst store that is a plain `mov`), riscv64 (dropped fences), aarch64 under the repository's patched qemu, a lost order anywhere | aarch64 under a stock qemu: see below |
| CAS counter, weak-CAS loop, fetch_add from 24 jobs | a read-modify-write that is not atomic, on every target | a spurious store-conditional failure, which qemu's emulated exclusives rarely produce, so the weak loop's retry path is exercised for real only on hardware |
| min/max signedness, wrap at every width | every target (no ordering involved) | - |

Store buffering is the one test that runs the other way. qemu 11.1.3 puts a barrier before an `stlr`
and after an `ldar`, but none between the two, so on an x86 host the pair can pass each other, which
ARMv8 forbids. LLVM's own `stlr`/`ldar` lowering shows the same forbidden outcomes there. The program
therefore recognises the emulator by the CPU it reports, implementer `0x00` (reserved for software,
used by no silicon vendor). Under qemu it prints the count instead of asserting. A real AArch64
machine asserts. The repository builds its own qemu with that gap closed (`tools/qemu/build.sh`, a
full barrier after each store-release). Its `--version` ends in `(grail-stlr-rcsc)`, and under it
the litmus tool asserts a count of zero, which was the result over 200,000 rounds on both backends.

Rust's `std::thread::scope` gives the same "joined before the scope ends" guarantee with closures. A
Grail closure borrows what it captures, so a scoped thread may read and write the caller's locals
directly; a detached `thread::spawn` or a pool job needs owned captures, listed with `[move x]` or
`[copy n]`. Shared state can also be passed explicitly as the `context` argument. A Rust
`MutexGuard` is a value you can hold; Grail scopes the guard to a callback instead.

The library also provides `[K: V]` maps (keyed SipHash, user key types via the `Hash` and
`ops::Eq` interfaces, imported with `use hash::Hash;` and `use ops::Eq;`) and a sharded `concurrent_map::Map` usable from many threads at once.

A task can continue on a different worker after a wait or yield, so a value bound to its OS thread
must not be live across one. That is **thread affinity**, a capability of its own beside `Send`.
These values are thread-affine:

- a foreign handle that no declaration makes `transferable` (`handle Window;`);
- a struct or enum declared `$thread_affine` - the way a safe wrapper of thread-bound C state (a
  GL context, a window, an audio device) says so;
- anything that holds one: a field, an element, a referent, a closure's capture, a type argument
  (an `Rc<Window>`).

Only tasks and pool jobs move, so affinity is checked where one starts. Every function has a fact,
worked out like an effect through everything it calls and published in its module's interface:
whether it may hold an affine value across a possible suspension - inside a record, vector or
option, through a generic function, across a file read, a sleep, a lock wait or a join. Spawning a
task (`scope.spawn`) or forking a pool job (`pool::run`, `par_map`, `pool::join`'s first branch,
`pool::spawn`) whose entry has that fact is refused (E6139), with the chain of calls down to the
wait. `main`, a thread's body, a task scope's body run from them, and everything they call never
move to another thread, so there an affine value - a game's SDL window, an audio device - may stay
live across any wait. An affine value is never `Send`, so it cannot reach another thread either.
Reading a `thread::Local` takes the thread's `thread::Ctx`, which no task can have, so thread-local
storage is reachable only on its own thread, and `with` lends its value for the call.

Some values that are not `Send` are not affine. An `rc::Rc` cannot be sent, so all its clones live
in one task and move with it when it resumes elsewhere; the hazard is state that belongs to a
thread, not a task that migrates. Raw and C pointers are not followed: what they point to is the
unsafe code's obligation, and a safe wrapper of thread-bound state declares `$thread_affine`.

An erased callable or interface object hides what it holds, so it is affine only when its type says
so: `Fn<thread_affine>(..)`, `dyn<thread_affine> I`. Erasing an affine value into one that does
not say so is refused (E6140). A call through an erased callable or a `dyn` value is a possible
suspension unless its bounds say otherwise, so in a task an affine one is called through
`$no_suspend Fn<thread_affine, drop($no_suspend)>(..)`. A task started through a function value the
compiler cannot name at the spawn (a parameter of type `fn(..)`) is not checked.
`$no_suspend` checks that a function never suspends. `$no_block` alone does not imply this:
`host::yield_now()` is a suspension without blocking a worker.

`task_scope(body)` calls a function or closure with one `&Scope`. Inside the body,
`scope.spawn(|| work())` starts a task and returns a `Task<R>`. `handle.join()` waits for its
result. Dropping the handle does not wait, but the scope waits for every task, even after
`scope.cancel()`.

A task may still be running after the body returns. In an inline body, borrow shared data from
outside the scope, and copy or move values created inside it. For example, each task below owns
its index and reads the same vector:

```grl
values := []u64[20, 22];
total := task_scope(|sc| -> u64 {
    mut jobs := []Task<u64>();
    for i in 2 {
        jobs.push(sc.spawn([copy i, &values] || values[i]));
    }
    mut sum := 0;
    while Some(job) := jobs.pop() { sum += job.join(); }
    sum
});
```

The cleanest way to stop accepting immediately without cancelling in-flight handlers is
**single-task cancellation** (`t.cancel()`, queried with `t.cancelled()`): spawn the accept loop
(or wait on `srv.accept(0)`) as one task and call `accept_task.cancel()` on shutdown. That wakes
the pending `accept(0)` immediately with `io::Error::Cancelled` while leaving the enclosing
`task_scope` and every sibling handler task uncancelled until they finish draining. If another
task or thread only holds `&socket::Listener`, `srv.shutdown() -> io::Error!()` stops accepting
new connections and wakes any pending `accept` call with an `io::Error` (handle its must-handle
result, e.g. `srv.shutdown().ignore()`, and break out of the accept loop on `Err` when the stop
flag is set) without releasing the descriptor (call `srv.close().ignore()` once the acceptor exits):

```grail
fn serve_direct(srv: socket::Listener) {
    task_scope([&srv] |handlers| {
        while Ok(stream) := srv.accept(0) {
            handlers.spawn([move stream, &srv] || handle(stream, &srv));
        }
    });
    // All spawned handlers have finished; now release the listener descriptor.
    srv.close().ignore();
}
```

When a handler (or another thread holding `&srv`) decides to stop accepting, it calls
`srv.shutdown().ignore()`; the blocked `srv.accept(0)` returns `Err(...)`, the loop exits, and the
`task_scope` waits for all in-flight handlers before `srv.close().ignore()` runs. Alternatively,
when shutdown arrives on a channel rather than from `&srv`, poll `listener.accept(50)` with a short
timeout or accept inside a nested `task_scope` (`accepting.cancel()`):

```grail
fn serve(srv: socket::Listener, stop: &chan::Channel<bool>) {
    task_scope([move srv, copy stop] |handlers| {
        mut open := true;
        while open {
            ready: chan::Channel<bool> = chan::bounded(1);
            got := task_scope([&srv, copy stop, &ready, &mut open] |accepting| -> io::Error!socket::Stream {
                t := accepting.spawn([&srv, &ready] || {
                    r := srv.accept(0);
                    ready.send(true).ignore();
                    r
                });
                match chan::select2(&ready, stop, None) {
                    Ok(.First(_)) => {},
                    Ok(.Second(_)) => { open = false; accepting.cancel(); }
                    Ok(.Closed) => { open = false; accepting.cancel(); }
                    Err(_) => { open = false; accepting.cancel(); }
                }
                t.join()
            });
            match got {
                Ok(s) => { handlers.spawn([move s] || { handle(s); }); }
                Err(_) => {},
            }
        }
        srv.close().ignore();
    });
}
```

`handle` is the program's own function, and `stop` is a channel the shutdown signal sends to. Either
way, give handler reads a timeout: one idle client otherwise holds shutdown open until it disconnects.
To enforce a deadline, cancel the outer scope when the grace period ends.

What a spawned task may capture is narrower than a plain closure's captures: an owned value moved
in (`[move value]`), or a **shared borrow the `task_scope` body itself holds** (`[&flag]` where the
body borrows `flag`). A task cannot hold a `&mut` borrow, cannot borrow a body-local value, and
cannot borrow a reference parameter of a helper function that merely takes `&Scope`: spawn from
inside the `task_scope` body instead. To share a flag with tasks, have the body borrow it and give
the task `&flag`. When the body itself has an explicit capture list, list what tasks need there too,
so the body can hand it on:

```grl
stop := Atomic::new(false);
task_scope([move server, &stop] |sc| -> u64 {
    sc.spawn([move server, &stop] || { server.serve(&stop); });
    1
});
```

For two tasks, `task::all(a, b)` returns both results as a pair, `task::race(a, b)` returns the
first to finish and cancels the other (a task that never waits or checks is joined at scope exit), and `task::first_ok(a, b)` returns the first successful
`E!A` result (or the first error if both fail).

Cancellation is an answer, never a discarded stack. Every cancellable wait in a task - `time::sleep_cancellable_ms`, the
`sync` waits, a channel's `send` and `recv`, a descriptor read or write - returns a result that
says `time::WaitError::Cancelled` once a scope the task runs in is cancelled, and every later wait
answers the same at once. `?` hands the answer up; the task returns normally, so its values are
dropped and its locks released. A read never reports a cancellation as end of file: `fs`, `net`
and `socket` answer `io::Error::Cancelled`. Code that computes without waiting polls
`task::cancelled()` or propagates `task::check()?`. Outside a task nothing is cancelled: these
report `false` and success, and waits never answer early.

```grl
fn fetch(n: u64) -> u64 {
    match time::sleep_cancellable_ms(5000) {
        Err(_) => return 0, // cancelled: return what we have
        Ok(_) => n,
    }
}
```

Cleanup that must still wait runs in `task::shield(ms, f)`: inside it, waits ignore the
cancellation and answer `TimedOut` once `ms` have passed.

Task-scope deadlines apply across a whole scope, while I/O calls can also set a tighter per-call
timeout. `task_scope(body, ms)` gives the scope a deadline `ms` milliseconds from now: once it
passes, task waits (`time::sleep_cancellable_ms`, channels, `Condvar`, `join`) answer
`time::WaitError::TimedOut` and `socket`/`io` waits answer `io::Error::TimedOut`. A scope opened
inside another keeps the earlier of the two deadlines, so a timeout around any piece of code is a
nested scope, and neither a nested scope nor a per-call timeout can extend its caller's deadline.
`socket` operations (`connect`, `accept`, `read`, `write_all_timeout`) additionally accept a
relative `timeout_ms` (`0` means no per-call limit) to bound a single call and return
`io::Error::TimedOut` when that call's own limit expires first. The scope body's own waits are
bounded when it runs on a task; on a thread (`main`) only the tasks it spawns are bounded.

`host::read_file`, `host::write_file`
and `host::command` inside a green task hand the blocking work to a dedicated OS thread and suspend
the task until it finishes, so other tasks keep running. Foreign (`extern "C"`) calls are governed by their declaration: `blocking` yields the scheduler
worker to a spare thread immediately, plain `extern "C"` hands off after 10 ms, and `$no_block`
on the declaration emits a bare C call (see [docs/reference.md](../../docs/reference.md#c-interop-extern-c)).
Each `spawn` puts the task on the current worker's deque, and idle workers steal from each other's
deques; there is one worker per CPU on every platform, Windows included. `host::worker_id()` returns
the worker a task is running on (from 1, or 0 off a worker) and `host::workers()` the worker count,
which is how a program can check that its work really spread.

What is guaranteed is that a task runs until it yields or blocks, and that a yield lets another
ready task run before the yielding one resumes, even with one worker. The *order* is not: with one
worker per CPU two tasks can be running at the same time, so two tasks that print see whatever
interleaving the host produced. For a reproducible order in a test, see
[deterministic task schedules](../../docs/testing.md#deterministic-task-schedules).

By default a task's stack is a guarded 8 MiB reservation that commits only the pages it touches,
and recursing past the bottom of it reports `error: stack overflow` (exit status 134). Every
task's stack has its own guard page, however many tasks are alive. On Linux a guarded stack takes two
memory mappings, so the common `vm.max_map_count` of 65,530 allows about 32,000 live tasks; raise that
setting for more. A `spawn` the system has no room for ends the program with `error: cannot start
another task` (exit status 71).

### A failed task is a value

`handle.join()` is "this task must have succeeded": a task that fails a check - a bounds index, a
checked overflow, a division by zero, `expect` on a missing option or a failed result, `assert` - or that calls
`panic(text)` explicitly reports that failure at the join (`panic()` and string-literal `panic("reason")` allocate nothing and work in `$no_alloc` code just like `assert(cond)` and `.expect("reason")`; dynamic `panic(f"...")` allocates a `string`), and the process ends there as it
always has. Under the default `--trap-policy=abort`, worker traps abort the process instead of
being contained, so `try_join()` is rejected at compile time (`'try_join' is unavailable under
'--trap-policy=abort'`); build or run with `--trap-policy=contain` (or set
`[package] trap_policy = "contain"` in `grail.toml`) to use it. Then `handle.try_join()` is the
containing form: it never aborts, and it returns the language's own result shape rather than a
special error type. The examples in this section use `--trap-policy=contain`.

{{example:task-failure}}

`TaskFailure!R` is the same structural union as `Error!string`, so `?` and `match` work on it
unchanged, and `TaskFailure` carries the check's `kind` (a `u64` code), its `message` and the `site`
of the statement that failed (both `[]u8`, the site spelled `file.grl:line:col`), plus
`abandoned_stacks` and `poisoned_locks` counts. The byte fields do not format into text directly:
use `f.message.to_text_lossy()` or `host::print(f.message)` (and likewise for `f.site`). The
failure never unwinds a frame - the task's stack is discarded whole, the
same rule as an abort, bounded to one task - so what the dead frames owned is not released: that
leak is the accepted cost, and the exit-time allocation check reports it instead of aborting. Like every
result, an outcome you never looked at is the failure path no one chose, so the compiler refuses to
drop one (E6200): `t.try_join().ignore()` is the explicit discard. A failure belongs to the task, not to the
scope - the siblings keep running and their joins return their values, and cancellation is still
something a program asks for with `scope.cancel()` rather than a side effect of a failure.

Before discarding a failed stack, the runtime waits for every child that could still borrow
its frames: pool forks, task scope children and scoped OS threads. The mutexes the stack held are
poisoned before that wait and released after it, so whoever waits for one, such a child included,
fails with "mutex poisoned" instead of waiting, and nobody reaches the guarded data while a child
may still borrow the failed frames. Tasks, threads and pool jobs follow the same rule. A child that
waits for something else that never comes can still delay recovery indefinitely.

**Containment is not cleanup.** For expected failures, return a typed error: a normal return
runs cleanup. If you need to recover from a worker trap, keep resources that must be released in
the joining scope. The [file cleanup example](../../examples/task_cleanup.grl) (run with `--trap-policy=contain`)
lends the worker `&fs::File` and closes the file on the surviving stack after `try_join` and scope
exit. A failed
task does not roll back its writes or release resources it owned. Keep any potentially blocking
join and cleanup off a deadline-sensitive thread.

An explicit `panic`, `todo` or `unreachable` while a worker owns a linear value is an
error (E6203), including through a known helper. Scheduling a `defer` does not help:
the stack it would run on is gone. An unproved runtime check, such as an index that
might be out of bounds, gives W0003 instead **when the build contains traps** (`--trap-policy=contain`, or a build whose traps a parent recovery relies on); under the default `--trap-policy=abort` the warning is not issued because a trap ends the whole process and no surviving worker can observe the abandoned value. `--deny-warnings` rejects it where it applies; prefer `s.get(i)` to handle a missing element anyway. The compiler cannot trace every erased or
mutable callback, so the parent-owner rule matters even without a diagnostic.

General `async`/`await` syntax is not provided; the scope and task APIs are the current surface.

### Threads of your own

A task runs on whichever scheduler worker picks it up. Some work must not: the thread that owns a
window or a GL context, an audio callback's thread, a frame loop that has to wake on time. For that
there is `thread::spawn(config, closure)`, an OS thread that runs one closure and is nothing else.

{{example:threads}}

A thread is **not a worker**. Nothing is stolen onto it, `host::worker_id()` is 0 on it, and a wait -
a lock, a sleep, a read - blocks it in the kernel instead of parking a task. That is the point: its
latency is the operating system's and yours, not the scheduler's. It reaches the scheduler the way
`main` does, by opening a `task_scope` or calling into `pool`.

- **Joined by default.** `Thread<R>` is move-only and its drop joins, as a `Job<R>`'s drop (returned by `pool::spawn`)
  waits. `t.join()` takes the owned result; `t.detach()` is the one way to let a
  thread outlive its handle, and a detached thread still running when `main` returns does not keep
  the process alive (the exit-time allocation check is not made in that case - the thread's
  allocations are still its own).
- **Polling.** Check `t.is_finished()` once per update instead of setting a flag at the end
  of the closure: a trapped worker never reaches that assignment. A true answer covers both
  return and contained failure. Take the handle and call `t.try_join()` once to distinguish
  them. Polling does not wait; joining can still involve OS teardown.
- **A failure is contained**, exactly like a task's (and `try_join` likewise needs
  `--trap-policy=contain`): the thread's stack is discarded whole, the thread ends, `try_join`
  returns the `TaskFailure` and `join` re-raises it. The runtime poisons a mutex
  held by the failed thread and releases it after outstanding borrowers finish. Use `m.recover(f)`
  to repair the payload and clear the poison. On the main thread a
  failure still ends the process.
- **`Config`** asks the OS for a stack size, a set of processors and a priority, and those are
  contracts: when the OS refuses one, `spawn` returns a `thread::Error` and the closure does not
  run. The error's fields are `what: thread::Refused` (`Stack`, `Affinity`, `Priority` or
  `Unsupported`) and `code: u64` (the OS's errno); `e.message()` is only the type name `Error`, so
  match `e.what` and print `e.code` to see which request failed and why. `stack_bytes` of 0 selects
  8 MiB; a smaller request is rounded up to 16 KiB, the mapping is rounded to whole pages with one
  guard page below it, and a request over 1 TiB is refused as `Stack` with code 12. The name is a
  label: the OS shows what it can (15 bytes on Linux) and the rest is cut. The closure always runs
  on a guard-paged stack of at least that size, and running off its end is the same named
  `stack overflow` a task reports.
- **`thread::Ctx`** is lent to the thread's closure, and `thread::with_current` lends the calling
  thread's (the main thread has one; a task or a pool job gets `None`). It can be neither sent nor
  shared. To borrow a mutable `thread::Local<T>` value, use `thread::with_current_mut` (not
  `with_current`) to get an exclusive `&mut Ctx`, then `local.with(ctx, |value| ...)`. A nested request for an exclusive
  context gets `None`, even during initialization. Only `thread::local(make)` creates keys;
  `same()` names the same key. Each thread makes its own value on first use and drops it at exit.
- **`thread::sleep_until(instant)`** sleeps to a point on the monotonic clock rather than for a
  duration, so a loop that sleeps to the next frame does not drift by the time the frame took.

Use `thread::scope` when a thread needs to borrow from its caller. The scope joins all its threads
before returning. Call `join` on a `ScopedThread` to take its result. Only the `thread` module can
create handles or change the scope's list of outstanding threads. `thread::spawn`, `Threads::spawn`, and `thread::scope` all take `FnOnce`, so a spawned thread
can take ownership of and consume a `$linear` resource (such as a `socket::Listener`) directly with
no raw descriptor escape hatch: `thread::spawn(cfg, [move listener] |_ctx| listener.close().expect("close"))`.
A standalone `thread::spawn` needs owned, transferable captures. On macOS `spawn` returns
`Unsupported`: this runtime cannot start threads there.

## What this month added

Three things, and one of them removed work rather than adding it.

- **In-place chunks.** `(&mut [T]).par_split(grain, f)` (then a chunk count, now a grain) splits the caller's own slice and
  gives each job an exclusive `&mut [T]` over its own elements, so the job that used to move every
  element into a chunk now writes the elements where they are. Measured on 3M `u64` with one job:
  about 100 ms through the owned split (`into_par_chunks`), about 44 ms in place; with eight chunks on eight workers,
  about 67 ms against 11 ms. The pass has no copy to pay for, which is where the difference comes
  from - it is not a scheduling improvement.
- **A job handle.** `parallel_spawn(f) -> Job<R>` and `h.join() -> R` are spawn-then-wait as
  two statements, with the pool's submit and wait underneath. The handle is move-only, its captures
  move into the job, its result is owned, and its drop waits - so dropping a handle is a
  wait-and-discard, not a leak and not a double free.
- **One worker per CPU, on Windows too, with guarded stacks.** Windows used to multiplex every task
  on one scheduler thread because it had no reactor; it now runs one worker per core with Win32
  fibers and an I/O completion port, so a `spawn`ned CPU-bound task really runs beside another one.
  Task stacks are reservations with a guard page (recycled on Linux and macOS), and running past the
  bottom is `error: stack overflow` with exit 134. `host::worker_id()` and `host::workers()` expose
  the scheduler; `docs/design/scheduler.md` is the mechanism.
- **Classification instead of a guess.** Transferable and shareable are derived from a type's
  structure, default-denied for foreign handles, and they reach a closure's captures, which are now
  part of the closure's type. The practical effect is that a reference to thread-affine foreign state
  cannot ride into a job inside what looks like plain data, and the diagnostic names the capture that
  denied it.

- **A task's failure became a value.** Under `--trap-policy=contain`, a green task that fails a
  check, or calls `panic(text)`, is contained at its own top frame: the stack is discarded whole,
  no frame is unwound, and `try_join` returns `TaskFailure!R` with the failure's kind, message and
  site. `join` keeps
  "must have succeeded", `.ignore()` is the explicit discard, and the compiler refuses to drop an
  outcome that was never looked at. `docs/design/task-failure-containment.md`,
  decision B5a.

A job that waits - sleeps, reads a descriptor, joins a task - does not hold a worker: it parks the
way a task does and another worker's job runs meanwhile. A thread waiting in a join helps only with work its own
forked job created, so joining while holding a `Mutex` is safe unless that work takes the same lock.

A failure inside a parallel call is contained the same way (with `--trap-policy=contain`): the
other branches finish, the failure is raised again where the call joins, and inside a task
`try_join` reports it with the statement that failed. From `main` it still ends the program, naming that statement.

What it still does not do: there are no dependency edges between jobs, and a graph of asset jobs can still starve interactive
work because there is one queue class.
`docs/design/parallelism.md` states each of those with the reason.

**Try it:** remove `shared.total.lock(|v| { v.* += 1; });` and compare the two totals.
