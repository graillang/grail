# Async and suspension

**Decision:** keep a single suspension model, stackful, colourless and structured tasks, and do not
add `async`/`await`, futures, `Pin` or user-visible effect handlers. Change what a suspension *means*
instead:

1. **Suspension is a checked effect, not a function colour.** Add a `suspend` bit beside `alloc`,
   `panic` and `block`. It is inferred, written into interfaces and carried in the callable
   effect bounds adopted in wave 1. `@no_suspend` replaces `@no_block`; it also refuses
   `yield_now`, which `@no_block` accepts.
2. **Cancellation is an answer, never a discarded stack.** Every suspension point returns
   `Cancelled` or `TimedOut` through the must-handle `Result` channel adopted in wave 1. Once a
   scope is cancelled, every later wait in it answers at once. Cleanup that must still wait runs in
   `shield(ms, f)`, which has its own short deadline. No wait ends its task.
3. **Deadlines belong to scopes.** `task_scope` takes an optional deadline, and a nested scope uses
   the earlier of its own and its parent's. A timeout around any code is a nested scope.
4. **Delete `CancelToken`.** `task::cancelled()` and `task::check()` read the current task's scope,
   so nothing that names a scope can outlive it. This also fixes D1.
5. **Deterministic tests.** `grail test` runs tasks on one worker. It picks the next ready task from
   a printed seed, keeps a virtual clock that jumps when every task waits on time, and reports a
   deadlock by naming each wait. Go's `synctest` is the precedent.
6. **Runtime.** Use one timer heap per scheduler instead of one timerfd per sleeper (D5). Queue a
   yield behind ready siblings (D4). Mark task stacks `MADV_NOHUGEPAGE` (D6). Delete
   `GRAIL_TASKS=thread`, an environment variable that its own runtime comment says lets two tasks
   mutate the same memory.
7. **I/O authority stays a value; the scheduler does not.** Zig's `Io` parameter combines two
   things. Grail already has the authority half (`lib/authority.grl`, `--deny-ambient-host`), and
   the testability half comes from point 5 without threading a parameter through every signature.

This overturns no wave-1 decision. It settles the effects study's open item ("suspension has to be
distinguished from blocking"), and it relies on must-handle results, so A6 has to be fixed for
cancellation answers too.

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/async/run.py
```

About 20 s on Linux x86-64. Rust (`rustc`), Go 1.25+ (`go`) and OCaml 5 (`ocamlfind ocamlopt`)
are optional, and each is skipped when missing. Programs that 0.6.0 should reject are only
type-checked. Valid programs run under timeouts. The script exits nonzero if any recorded behaviour
changes. Sample output (0.6.0, source `2d7da2a1`; rustc 1.98, go 1.27.4, OCaml 5.5.0):

```text
0.6 check: CancelToken escapes task_scope 3/3 ways (direct, in a record, via a child) and points into the scope record freed at its end [D1]; a Task handle is refused
0.6 check: @no_block refuses sleep, try_sleep, Job join and task try_join, but accepts yield_now: suspension is not an effect
0.6 check: no async/await; a plain Fn callback may sleep (no colouring); a discarded try_join is refused, (try_join(), 0) is accepted (A6)
0.6 run: cancelling sleep_ms discards the stack (Drop skipped, 2 allocations leak); try_sleep_ms answers and drops; cancelling inside lock_with poisons the mutex and the next lock aborts (exit -6) [D2]
0.6 run: a cancelled read_fd returns 0 bytes, exactly like end of file; TcpStream::read documents 0 as "the peer closed the connection" [D3]
0.6 run: with GRAIL_WORKERS=1 a yield_now spin-wait on a sibling never ends (killed at 3 s); with 2 workers it ends [D4]
0.6 run: 300 sleeping tasks hold 305 fds (one timerfd each); with RLIMIT_NOFILE=128 sleeps fall back to blocking and the process grows to 182 threads [D5]
0.6 run: THP=always: 303 of 303 task stacks may get 2 MiB pages; 300 sleeping tasks RSS 23 MiB now, 1 MiB with THP off (the README records 460-513 MiB when huge pages were free) [D6]
burden: 43 of 1972 lib functions call a suspending host op directly (an Io parameter reaches them and all their callers); 24 sleep call lines would gain an answer
Rust: futures leaf/mid/top 259/326/360 B (every buffer live across an await); a timeout drop lost 2 consumed items; E0277 cannot be unpinned (borrow across await), E0728 await in a sync callback; 64-deep chain builds in 0.48 s async vs 0.11 s sync, 100-deep fails to build (E0275) at the default recursion limit
Go: an unstructured goroutine outlives its caller; synctest sleeps a virtual hour in no wall time; cancellation is a context argument the callee must poll
OCaml 5: a dropped continuation never runs its Fun.protect finally; discontinue does
Kotlin, Zig std.Io: compared from their documentation, not probed; see README
parked task KiB (RSS + page tables, THP off): Grail 8.56 (4.53 + 4.03), Rust 0.05 (0.05 + 0.00), Go 2.79 (2.79 + 0.01), OCaml 0.84 (0.84 + 0.00)
yield round trip ns: Grail 83.3, Rust 3.6, Go 39.2, OCaml 55.5 (Grail: one worker; the yielder re-runs itself, D4)
model pipeline: 400 seeded runs, 400 distinct schedules, each replayed exactly; input conserved (198 runs handed back unfinished input), cleanup ran, last task ended at 41 ms (bound: deadline 35 + work slice 3 + shield 5)
model yield: spin-wait livelocks when a yield re-runs first (0.6), ends when it queues behind
model: crossed receives report ['left:recv', 'main:join', 'right:recv']; an outer 20 ms deadline ends an inner 100 ms scope at 20; a 1 h sleep takes 0 wall time
```

Timings and RSS vary between runs; the ranges below cover the four full runs made for this study.
The checks depend on behaviour, counts and error codes, and on one memory floor (a parked Grail
task costs at least 4 KiB).

## What 0.6.0 has

Tasks are green and stackful. Each task gets an 8 MiB reservation with a guard page, and pages are
committed on touch. The tasks run on one worker per CPU, so they really are parallel. (The claim
in `docs/design/task-concurrency.md` that tasks "never run concurrently" is stale.)
`task_scope` joins every child before it returns. `try_join` gives `TaskFailure!R` and must be
handled. `pool` jobs are fork/join, and dropping a `Job` waits for it. Ordinary I/O, sleeps and locks
park the task, not the thread, so no function is coloured. A plain `Fn` callback may sleep.
`@no_block` is checked transitively and treats indirect and foreign calls as blocking.
Cancellation is cooperative, through `sc.cancel()` and an optional `CancelToken` parameter. There is
no async/await syntax.

## Defects in 0.6.0

| # | Defect | Severity |
|---|---|---|
| D1 | A `CancelToken` outlives its scope. | **memory safety** |
| D2 | Cancelling a plain long wait discards the task's stack. | silent cleanup loss, process abort |
| D3 | A cancelled descriptor read looks like end of file. | silent wrong result |
| D4 | `yield_now` re-runs the yielder ahead of ready siblings. | livelock |
| D5 | Each sleeping task holds a timerfd. | fd exhaustion, thread blow-up |
| D6 | Task stacks are eligible for transparent huge pages. | memory, up to about 250× |

**D1.** `grail check --no-cache` accepts this program (never run):

```grl
fn body<s>(sc: &s Scope<u64>, c: u64) -> CancelToken { return sc.token(); }
fn main() { t := task_scope(1, body); println(t.cancelled()); }
```

`sc.token()` is `rt_scope_token(s) = s + 8`. `rt_scope_end` calls `rt_free(s)`, and
`rt_cancelled` then loads through the stale pointer. The same token also escapes inside a record
field and as a child task's result. `CancelToken` counts as sendable and owned
(`docs/design/parallelism.md`), and `task_scope`'s result check looks only for borrows and `Task`
handles. Returning a `Task` handle is refused. Fix: delete the type (proposal point 4), or give it the
scope's lifetime `s`.

**D2.** `parking.md` documents that a cancelled plain long wait (`sleep_ms`, `Latch.wait`,
`Condition.wait_with`, `Semaphore.acquire_with`, `Barrier.wait`, `Once.get_or_init`) "ends its
task" with failure kind 16. That works by discarding the stack:

- A `Guard` with `impl Drop` held across `sleep_ms` is never dropped, and the process exits 0 with
  "2 allocation(s) still live after 1 contained task failure(s)".
- The same guard across `try_sleep_ms` is dropped.
- A holder that sleeps inside `lock_with` and is cancelled leaves the mutex poisoned. The next
  `try_lock_with` aborts the process (SIGABRT, "mutex poisoned: its holder failed at ...").

`parking.md` makes `lock_with` itself uncancellable precisely to avoid poisoning.
`concurrency-v1.md` promises that cancellation "does not abandon a live stack". The `run.py`
programs `cancel` and `poison` reproduce both.

**D3.** Two tasks read 8 bytes each with `host::read_fd`, one from a pipe whose writer is closed and
one from an empty pipe. The scope is then cancelled, and both reads return 0 bytes.
`net::TcpStream::read` documents 0 as "the peer closed the connection", and `read_all` returns
what it has so far. So a cancelled download looks complete. (`compiler/tests/async_io.grl` relies on
this and has to check the token to tell the two apart.)

**D4.** `waiter` spins on `while flag == 0 { host::yield_now(); }` and its sibling `setter` stores
the flag. With `GRAIL_WORKERS=1` the program never ends; with two workers it ends at once. The
cause: `rt_worker_run` re-queues the yielded task with `rt_enqueue_in`, which pushes it onto the
worker's own deque. Line 6746 pops that deque from the tail (LIFO) before it looks at the scope's
spawn deque where `setter` waits. The book says a yield "re-queues" the task, but here it never
lets a sibling run. `lib/chan.grl` uses `yield_now` for backoff.

**D5.** `rt_os_timer` opens one timerfd per sleeping task, so 300 sleepers hold 305 descriptors.
Past `RLIMIT_NOFILE`, `timerfd_create` fails and `rt_sleep_for` falls back to `rt_sleep_plain`,
which blocks the worker thread. The monitor then starts replacement workers: with a limit of 128,
the process grows to 182 threads (4,000 sleepers at the default limit of 1,024 grew to 2,985).
Sleeping tasks also take the descriptors the program needs for its own files and sockets.

**D6.** The writable part of each task stack is `THPeligible: 1` in `/proc/PID/smaps` (302 of 302),
and the mapping carries no `nh` flag. On this host (`enabled=[always]`) 300 sleeping tasks measured
460-513 MiB RSS while free huge pages were available. That is one 2 MiB page per stack, against
1.9 MiB with `PR_SET_THP_DISABLE`. In later runs, with less free memory, the same program measured 3-33 MiB.
`run.py` asserts eligibility, which is deterministic, and only prints the RSS, which depends on the
host's free memory.

Precision notes, not defects: `@no_block` refuses `sc.spawn` through the thread-per-task path
(`rt_task_spawn -> rt_thread_spawn -> rt_reap_detached -> rt_thread_join`), even though a green
spawn never waits. `(t.try_join(), 0)` is accepted; that is wave-1 A6 again.

## Rivals, measured

Every rival ran the same shape of program: two tasks that each yield 2M times on one thread, and
K parked tasks sampled at 0.4 s with THP disabled, giving the marginal (RSS + page tables) per task
between K = 500 and 4,000.

| | Parked task | Yield round trip | Cancellation | Colouring | Borrow across suspension |
|---|---|---|---|---|---|
| Grail 0.6, stackful | 8.6 KiB (4.5 KiB RSS + 4.0 KiB page tables) | 82-124 ns* | discard (D2) or a value, depending on the API | none | free: stacks never move |
| Rust futures | 0.04 KiB empty; the state machine holds every local live across an await (259/326/360 B) | 2.6-3.6 ns | drop at any `.await`: lost 2 consumed items | yes: E0728 | needs `Pin`: E0277 |
| Go goroutines | 2.8-3.1 KiB | 38-40 ns | a `context` argument, polled | none | GC |
| OCaml 5 effects | 0.8-0.9 KiB | 53-57 ns | `discontinue` runs `finally`; a dropped continuation runs nothing | none (effects untyped) | GC |
| Kotlin coroutines | not run | - | `CancellationException` at suspension points; a catch-all can swallow it | `suspend` | GC |
| Zig `std.Io` (0.16) | not run | - | `error.Canceled` from `Io` operations | an `Io` parameter | manual |

\* One worker, and because of D4 the task resumes itself. That is a full save, scheduler and
restore, but no handoff to another task.

Compile cost of state machines (Rust): a chain of 64 async functions, each holding a buffer across
one await, builds in 0.47-0.52 s against 0.10-0.11 s for the same chain without async. At 100
levels the build fails with E0275 ("overflow normalizing the opaque type") unless the crate raises
`recursion_limit`. Each future's type nests its callee's, which is why the cost grows with depth.

## Proposal and its costs

**Why stackful.** Grail's stacks never move, so a borrow held across a suspension needs no new
loan rule and no `Pin`. Grail has raw pointers into frames and foreign calls on task stacks, so it
cannot grow stacks by copying them the way Go does. Futures would have to move, so every borrow
across an `.await` becomes the self-referential case Rust needs `Pin` for (E0277 above). Futures
also split the library into sync and async halves (E0728), and they cancel by dropping the future
at any `.await` (the probe lost two items it had already consumed). The colourless model is
already built: reactor, parking, deadlines, structured scopes and contained failures. For people
and agents, one calling convention and no `Pin` remove a whole class of errors.

**What stackful costs.** A parked task costs 8.6 KiB against Go's 2.8-3.1, OCaml's 0.8 and a Rust
future's size. A self-switch costs 82-124 ns against about 3 ns for a Rust poll. At 10⁵ idle connections
that is about 0.9 GB of task memory where Rust's futures need a few tens of MB. Half of Grail's
cost is the page table each 8 MiB reservation needs, so packing smaller reservations is the first
lever. Computing exact stack bounds for acyclic call graphs with no indirect calls, using the
effect solver's call graph, is the second; it is unmeasured. Idle connections should be data
(readiness callbacks over records), not parked tasks.

**Per point:**

- *Compile time.* `suspend` is one more bit in the fact solver that already computes `block`, with
  no per-function state-machine types. Expected to be noise; not measured.
- *Runtime.* Each suspension point compares the task's cached effective deadline and cancel flag,
  set at scope entry. The timer heap costs O(log n) per sleep and replaces a syscall and a
  descriptor. Context switches are unchanged.
- *Annotations.* A suspending call that was not already fallible gains a `?`. There are 24
  lines calling `sleep_ms`/`try_sleep_ms` in `lib/`, `examples/`, `book/examples/` and `tests/`; I/O calls
  are already fallible. `@no_suspend` is written only where it is claimed.
- *Checker.* The `suspend` bit reuses the effect machinery. Deleting `CancelToken` removes a type
  kind and the three-parameter `spawn` form. `shield` is a library function that takes a callback.
  Scope deadlines live in the runtime.

**The model.** [`model.py`](model.py) is an executable, single-worker model of points 2, 3 and 5.
Tasks are generators, every wait answers with a value, and cancellation is sticky. It has scope
deadlines, `shield`, a seeded ready-queue choice, a virtual clock and deadlock reports. Across 400
seeds of a producer, a consumer that commits in pairs and a CPU loop under a 35 ms deadline, input is
conserved and cleanup runs. The last task ends within deadline + longest stretch without a
suspension point + shield, and every seed replays its exact schedule. It also shows that a yield
which re-runs first livelocks a spin-wait (D4), and that a queued one does not.

**Rivals rejected, and what was kept from each.**

- **Rust:** rejected for colouring, `Pin`, cancel-by-drop and compile cost. Kept: the measured
  memory and switch costs are the bar stackful must keep closing.
- **Go:** rejected for unstructured `go` (one goroutine escaped its caller) and an explicit `ctx`
  on every signature. Kept: virtual time for tests.
- **Kotlin:** structured scopes are kept; Grail has them already. Cancellation as an untyped
  exception is rejected in favour of a must-handle value.
- **Zig `Io`:** rejected as the concurrency mechanism. 43 of 1,972 `lib/` functions call a
  suspending `host::` operation directly (`run.py` counts them by pattern), and every transitive
  caller of those would gain a parameter; the closure is not measured. Kept, split in two: authority as a value, and a swappable scheduler for tests.
- **OCaml effects:** rejected for user code. A dropped continuation skips cleanup (measured), a
  stored continuation would carry its whole stack's loans, and OCaml's effects are untyped.
  One-shot continuations stay a runtime-internal mechanism.

## Falsifiers

- If a target workload needs more than about 10⁵ simultaneously parked tasks per process, and
  readiness-driven records are not acceptable for it, stackful loses on memory. Then revisit
  computed stack bounds, or stackless lowering for bounded call graphs only, as a compiler choice
  that the source never sees.
- If, once Grail's per-task overhead is gone, the remaining yield cost is still far above
  Go's or OCaml's (38-54 ns), the switch path itself is the problem rather than the model.
- If `Cancelled` answers put a `?` on a large share of lines in real task code, revisit answers
  in favour of Kotlin-style unwinding with checked cleanup. That share is unmeasured.
- If the deterministic scheduler cannot reproduce bugs found under several workers, it is only a
  logic-race tool. It does not model memory-order races; those belong to the litmus and
  concurrency studies.
- Any rerun of `run.py` that changes a check exits nonzero. A fixed defect flips its row, and the
  row should then be inverted into a regression check.

## Interactions with other tracks

- **Concurrency:** a task can resume on another worker after any suspension. `@no_suspend` makes a
  "no migration here" region checkable for thread-affine handles (the `concurrency` study's
  handle-across-sleep probe). `GRAIL_TASKS=thread` should be deleted.
- **FFI:** a foreign call holds its worker; `extern "C" nonblocking` is the only exemption. An
  indirect or foreign call is assumed to suspend. A callback that C invokes must be `@no_suspend`
  or pinned, as the runtime pins now (`tests/ffi/callback_pins_task.grl`).
- **Drop:** cancellation must never skip `Drop` (D2). No async drop is needed, because cleanup can
  suspend inside a `shield`.
- **Closures and effects:** callable bounds gain `suspend`, so `Fn<no_suspend>` can describe a
  callback run under a lock or in a frame loop.
- **Generics:** suspension is not part of a type, so nothing is duplicated into async variants. The
  bit is solved per instantiation, like `alloc`.
- **Memory model:** suspension adds no ordering beyond the scheduler's own acquire and release.
  Atomics are unchanged.
- **Allocation:** each spawn allocates a task record and maps a stack, and timers move to a heap.
  `@no_alloc` code cannot spawn.
- **Must-handle results (A6):** cancellation answers are results, so the obligation has to survive
  tuples and moves.
- **GPU:** device code never suspends. Host frame loops claim `@no_suspend`.
- **Determinism:** `@deterministic` code that reads the clock sees the virtual clock in tests.

## Limits

One Linux x86-64 machine, one compiler build and small programs. Memory figures are marginal
RSS plus page tables with THP disabled; THP-enabled numbers depend on the host's free memory (D6).
Yield costs come from different harnesses: Grail's scheduler, a 20-line Rust executor, Go's
`Gosched`, and an OCaml queue of closures. Read them as orders of magnitude.

Kotlin was not installed, and installed Zig is 0.14.1, which has no `std.Io` async interface, so
both are compared from their documentation. The model has one worker and no real I/O; it checks
that the rules compose, not that Grail's runtime implements them. D1 was established by type
checking and reading the runtime source; the program was never run. The proposal has no compiler
prototype, so its compile-time and annotation costs are estimates.
