# Parking: one way to wait

Stage 3 of [concurrency-model.md](concurrency-model.md): the parking operation; `Mutex<T>` on it with
poison; `thread::join` on it; and `lib/sync.grl` - `RwLock`, `Condition`, `Once`, `Latch`,
`Barrier`, `Semaphore` - with a deadline and cancellation for every wait.

## The waiter block and the queue

Everything that waits - a task, a job in its runner task, a thread - links its **waiter block** on
the queue of what it waits for and sleeps until a waker sets the block's state. One execution waits
for one thing at a time, so the block belongs to the waiter's record and nothing is allocated to
wait: a task's is the tail of its record (`rt_task_record_size()`, used by `rt_task_spawn` and
`rt_runner_new`), a thread's hangs off thread-record word 96 (one `rt_alloc` the first time it
waits or locks, freed when the thread ends), the main thread's is in process state
(`rt_main_waiter`, rounded to 16 because process state is only 8-byte aligned).

Block: `{next, state (0 waiting / 1 woken / 2 granted), request, last-in-queue, held list, owner
task (0 for a thread)}`. A queue is one word: four flag bits (bit 1 is the queue's lock) and the
first block.

**Protocol.** Wait: take the queue lock, look at the condition again (a release may have happened
while deciding to wait), link the block, drop the lock, sleep until the state is non-zero - a task
in `rt_suspend` (which does not lose a wake that came first), a thread on the state word with the
kernel checking it is still 0. Wake: under the queue lock, unlink, set the state, `rt_wake` the task
or futex-wake the thread. **Handshake:** the waiter then takes and drops the queue lock once before it
returns; the waker did its wake under that lock, so afterwards no waker can be touching the block or
the task record (a finished task is freed at scope exit; an idle runner must never be woken). Then
the waiter clears a wake still pending on its task (`CAS(task + 24, 3, 0)`, as `rt_job_park` does),
so its next sleep does not return early. A task that migrates while it waits is no different: the
block names the task record, never a thread. `rt_task_wait` (a task joining a task) is not on the
parking operation and keeps its single-joiner word; it was not changed.

The queue lock is a spin lock an OS-preempted thread can hold, so nobody spins on it without bound:
64 tries, then the OS thread is yielded each time round (`rt_q_lock`).

## `Mutex<T>`

Block `{word, payload, next held, poison site}`. Uncontended lock and unlock are one CAS each. A held
lock is tried 40 times more, then the caller parks - no yield loop, so eight tasks waiting through a
300 ms hold use under 100 ms of CPU between them (`mutex-waiters-park-burn-no-cpu`).

Unlock is **barging with a bound**: it frees the lock and wakes the first waiter, which competes; a
waiter that is woken and loses queues at the front and sets "owed" (bit 3), and the next unlock
hands the lock to it directly. A waiter loses at most once. Strict hand-off - the lock idle from the
unlock until the woken waiter actually runs - measured worse (`bench/mutex.grl`, 20000 short holds
per contender, Ryzen 7900X under load, best of two):

| contenders | barging with a bound | strict hand-off |
|---|---|---|
| 2 | 7 ms | 76 ms |
| 8 | 735 ms | 954 ms |
| 24 | 2344 ms | 2593 ms |

The CPU column of that benchmark (2.7 s for 735 ms at 8 contenders) is the 40-try spin plus the
queue lock under a lock that is held for a few hundred nanoseconds and taken 160000 times; it is a
pathological row on purpose, and tuning the spin is left for measurements on a frame workload.

`lib/sync.grl` implements `lock` (lock, call, unlock), `try_lock`, `recover`, `is_poisoned`
and `lock_until` on the built-in `Mutex<T>`.

## Failure while holding: poison, drain, release

A failed check discards its stack whole, so no unlock in it runs. Each execution keeps a **held
list** (block word 32; a mutex's link is word 16 of its own block - one holder, no allocation).
`rt_contain_tail` and `rt_job_fail`, the places a failing task, thread or job leaves its stack, settle
it in two steps around the drain of scoped threads, task scopes and outstanding job forks:

1. Before the drain, `rt_held_poison(block, site)` marks every mutex on the list **poisoned** with the
   failing statement's site and wakes every waiter without the lock. The next `lock`,
   `try_lock` or `lock_until` fails its caller - contained like any failure - with `mutex
   poisoned: its holder failed at FILE:LINE:COL`, and so does a woken waiter (it asks for the lock
   with flag 2, which answers 5 for a poisoned lock that is still held). A borrower the drain waits
   for may be one of those waiters; it fails instead of waiting for a release that comes after the
   drain (`sched-fail-holding-mutex-while-borrower-waits`).
2. After the drain, `rt_held_settle(block, site)` releases everything on the list. Only then may
   `m.recover`, which waits for the release, expose the guarded data to recovery, or the
   stack be discarded; it gives access and clears the poison when its callback returns.

Neither step allocates or parks: they unlink, flag, wake and release, and a release takes the queue
lock (bounded spin) and wakes a waiter. They are therefore safe from a stack that is about to park.
Only mutexes are poisoned early. A borrower waiting for an `RwLock`, semaphore permits or a `Once`
the failing stack holds still waits for the release, so it delays the recovery until it gives up
(a deadline, `_until`) or for good.

`rt_holds_any()` answers whether the current execution holds any lock; the scheduler's help decision
asks it (an execution that holds a lock parks instead of helping).

## `thread::join`

A joiner parks on the thread record's queue (word 136); the thread publishes "finished" and wakes
every joiner under that queue's lock. No offload helper thread per join any more
(`thread-join-parks-without-helper-threads`).

## Deadlines and cancellation (`rt_park_until`)

Cancellation is an answer, never a discarded stack: every long wait of a task returns
`time::WaitError` (`Cancelled`, `TimedOut`) through a must-handle result, and no wait ends its task.
`rt_park_until` takes a deadline on the monotonic clock and a "cancellable" flag. A task's deadline
is the scheduler's timer (the one `sleep_ms` parks on); a thread's is the kernel wait's timeout
(`rt_os_wait_ms`: a futex with a timeout on Linux, `WaitOnAddress` with one on Windows). Where no
timer can be armed for a task (Windows) it yields and looks at the clock.

A task's word 72 names the innermost scope (or shield) its waits answer to, and every scope names
the one it nests in (scope word 48): the scope a task was spawned in, and the scopes its own body
opened since. A scope's deadline (word 56, `task_scope(body, ms)`) is fixed when it opens. A cancellable wait walks that chain (`rt_stop`): a cancelled scope answers Cancelled,
a passed deadline TimedOut, and a shield ends the chain. The wait also gives up at the earliest
deadline on the chain, so its timer is armed for that. Both answers are sticky: once a scope is
cancelled, every later wait under it answers at once. The waiting task sets its "in a cancellable
wait" word; `rt_cancel` sets the scope's flag and then wakes every such task under the scope - its
children, the task running its body, and the same in every scope nested in it - and on any wake the
loop walks the chain again. Giving up takes the block off the queue under the queue lock - if a
waker got to it first the grant stands and the wait succeeds.

What the waiter sees:

- A LONG wait (`time::sleep_ms`, `thread::sleep_until`, `Condition.wait`, `Latch.wait`,
  `Barrier.wait`, `Semaphore.acquire`, `Once.get_or_init` while another initialises, a
  channel's `send`, `recv` and `select`) answers `R |? time::WaitError`, and the `_until` forms also
  stop at a deadline of their own. The task goes on: it returns normally, so the values in its
  frames are dropped and a mutex it holds is released, not poisoned.
- A descriptor wait (`host::read_fd`, `host::write_fd`) that is stopped reads nothing or writes a
  short count, and `host::task_status()` says why (3 timed out, 4 cancelled); an OS read/write error
  on the descriptor is recorded in `host::io_error()` (cleared on each call, stored per green task
  or OS thread). `io::last_error()` checks both so the library (`fs`, `authority`, `net`, `socket`,
  `tls`, `process`, `dns`) reports scope stops (`Cancelled`, `TimedOut`) and OS errors (`EISDIR`,
  `EIO`, `EBADF`, `ENOSPC`, etc.) as errors — never as end of file, a closed peer, or a silent short
  write. `host::tcp_accept` and `host::tcp_connect` answer -ETIMEDOUT or -ECANCELED.
- `task::check()` and `task::cancelled()` read the same chain without waiting.
- `task::shield(ms, f)` runs cleanup that must still wait: a shield record ends the chain, so
  `f`'s waits ignore the scopes' cancellation and deadlines and answer TimedOut `ms` after the shield
  began. A task that fails inside a shield frees it as it ends.
- A plain LOCK wait (`lock`, `read`, `write`) is not cancellable: it is bounded by its
  holder's progress, and cancelling a task that holds lock A while it waits for B would leave A
  poisoned. `m.lock_until`, `read_until`, `write_until` are the cancellable forms.
- `join` (of a task or a thread) is not cancellable: it is how a scope winds down.
- A thread has no scope and is never cancelled; it has deadlines.
- A job (any wait inside a parallel region) does not wake for its scope's cancellation: a job runs
  inline on its forker's stack or stolen on a runner, and both must behave alike; it asks
  (`pool::cancelled()`), and a failing stack's drain is never cut short.

## The `sync` types

| type | blocks on | failure while holding | Send / Share |
|---|---|---|---|
| `Mutex<T>` (builtin) | lock | released, poisoned | as before |
| `sync::lock_pair(&a, &b, f)` | both locks, taken in address order | both released, poisoned | - |
| `RwLock<T>` | read / write, writer-preferring | writer: released, poisoned; reader: released | `unsafe struct ...: transferable, shareable` - each type argument must classify too, so Share needs `T: Share` |
| `Condition` | `wait(&m, ready, then)` | holds the mutex for `ready` and `then` | transferable, shareable |
| `Latch`, `Barrier` | until zero / until a round completes (one leader) | - | transferable, shareable |
| `Semaphore` | FIFO permits | permits returned | transferable, shareable |
| `Permit` (from `try_acquire`) | - | returned | neither: it holds a private unclassified handle, so the permits stay with the execution whose failure returns them |
| `Once<T>` | until the first initialiser finishes | back to empty; the next caller initialises | transferable, shareable |

Callbacks borrow for the call only (plain `Fn` / `FnMut` parameters) and results are `R: Owned`, so
the guarded payload cannot leave a callback. No callback that runs while a lock is held can block
(G4): `lock`, `sync::lock_pair`, `try_lock`, `lock_until` and `recover`; `RwLock`'s
`read`, `write`, their `try_` and `_until` forms and `recover`; and both callbacks of
`Condition::wait` and `wait_until`. Their parameters are `Fn<no_block>` / `FnOnce<no_block>`,
so the compiler proves it where the callback is passed, and no lock is held across a wait. Only
`sync::lock_ordered` (unsafe) is unbounded. Closure-bounds note 2.10: none of these types stores a
closure, behind a raw pointer or otherwise - each callback is called inside the method that
received it - so neither rule is needed; `Thread<R>` is `Owned` by construction.

Held-list entries other than a mutex are 48-byte nodes (kind 2 permits, 3 read, 4 write, 5 a Once
being initialised); `rt_held_settle` handles each kind, frees the nodes, and still never allocates
or parks.

`concurrent_map`'s shards are `RwLock`s. Measured first (`bench/shard_read.grl`, 24 tasks, one
4096-entry map, one write in 64): an RwLock shard took 1684-1796 ms where a Mutex shard took
2775-2932 ms. The price is the bound: `K, V: Send + Share` (DashMap's Send + Sync), and `V: Owned`
because `insert` and `remove` return the old value out of the shard lock. No caller in lib/, the
corpus, abundance/ or borg/ had to change.
