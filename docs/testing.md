# Running the tests locally

Every suite runs from the repository root with Bun. The compiler is built on demand and cached by
content under `.work/native/<hash>/`; the tools print the compiler path when `GRAIL_COMPILER` is not
set.

## Tests beside the code

`$test fn name() { .. }` in any source file is a test. It takes nothing, returns nothing, and passes when it
returns. It can use the private items of its own module:

```grl
module math;

fn halve(n: u64) -> u64 { n / 2 }

$test fn halves_round_down() {
    assert(halve(7) == 3);
}
```

`grail test` runs every one it finds under `src/` and `tests/`, along with the programs in `tests/`. Each is
reported as `FILE::NAME`, which is also what `--filter` matches:

```
test src/math.grl::halves_round_down ... ok
```

- The tests of a package's modules are built as one program. A file without a `module` line cannot be
  imported, so its tests are a program of their own.
- A test that stops the program (a failed `assert`, a trap, `host::exit`) is one failure. The program is
  started again with the tests after it.
- Tests of one program share its process, so a `static` keeps what an earlier test left in it.
- A file in `tests/` that has `$test fn`s is not also run as a program.

## Assertions

`assert(condition);` stops the program when the condition is false. When the condition is one comparison,
the failure prints both sides first:

```
  left: 41
 right: 42
error: assertion failed
 --> tests/sum.grl:4:5
```

Numbers, `bool` and `char` always show. Text, vectors and values whose type has `$derive(Debug)` show when
the operand is a name or a constant; the result of a call other than a number does not, because it may
already be gone. An `assert` in `$no_alloc` code keeps that promise: the text is built only once the program
is stopping.

## Generated properties and byte replay

Use `property` from a project program. For example:

```grail
use property;
fn identity(n: u64) -> bool { return (n ^ n) == 0; }
fn main() { property::property("xor", 7, 1000, property::integer, identity); }
```

`property(name, seed, trials, generate, check)` calls `generate(bits)` with the independent
`choice(name, seed, trial)` for each zero-based trial. A false predicate reports that seed,
trial and choice before failing. A zero budget fails. `integer` biases towards 0, 1 and u64 max.
A passing sample is not a proof.

`property::check(trials, seed, prop)` runs `trials` generated `u64` inputs and returns a
`CheckResult` whose `Verdict` is one of `Proved`, `Bounded`, `Sampled`, `Violated` or `Unknown`:
`passed()` is true for `Proved`, `Bounded` and `Sampled`; false for `Violated` and `Unknown`. On a
failure `check` shrinks the value while `prop` still fails (`witness()`), and `replay_token()` is
`seed:value`; `property::replay_check(token, prop)` re-runs that input. `check_bounded(limit, seed,
prop)` exhausts `0..limit` (`Bounded`), and `check_all(&values, prop)` covers an explicit list
(`Proved`). Distinct verdict variants make "sampled only" and "violated" visible in types, not
messages.

`property::fuzz(name, seed, trials, corpus, originalPath, reducedPath, check)` first tests the
corpus bytes unchanged, then makes bounded seeded mutations. Return 0 for success or a stable
nonzero failure-site ID. Use a deterministic callback and distinct writable output paths per
case. On failure the adapter writes and verifies the original, tries up to 1,024 deletions and
byte simplifications preserving that ID, saves and verifies the reduced input, then fails.
`property::replay(path, expectedId, check)` asserts reproduction; a changed result is divergence.
A trap inside the callback ends the process; to reduce a failure return its ID instead.

## Simulation

`grail sim MODEL.grl --steps 30 --traces 500 --seed 1` samples a state machine. Model files are
outside the core grammar and use `$action`, `$invariant` and `$witness` annotations, which
`grail sim` and `grail verify --lean` read directly from tokens (`grail check`/`build`/`run`
reject them). A model defines `fn init() -> State`; each `$action fn` takes the state as its
first parameter and at most four extra parameters and returns `bool` (`false` declines the
step); `$invariant fn` and `$witness fn` take the state and return `bool`. A minimal model:

```grl
struct Counter { n: u64 }

fn init() -> Counter { return Counter { n: 0 }; }

$action
fn inc(s: &mut Counter) -> bool {
    if s.n >= 10 { return false; }
    s.n = s.n + 1;
    return true;
}

$invariant
fn n_bounded(s: &Counter) -> bool { return s.n <= 10; }

$witness
fn reached_five(s: &Counter) -> bool { return s.n >= 5; }
```

`grail sim counter.grl --steps 30 --traces 500 --seed 1` prints `PASS invariant n_bounded`,
`PASS witness reached_five (reached in 5 steps)` and a `summary:` line with sampled checks, trace
steps and rate; `grail verify --lean counter.grl -o counter.lean` exports the same model. Both
counts must be positive decimal integers and the worst-case check count (`traces × (steps + 1) ×
invariants`) and rate numerator (`traces × 1,000,000`) must fit in u64. Each trace checks the
initial state; a model needs at least one invariant. A pass reports sampled checks, not an
exhaustive proof.

## Deterministic task schedules

Set `GRAIL_TEST_SCHED_SEED=N`, a decimal u64, to make task interleavings reproducible:

- One scheduler worker runs tasks. At every dispatch a seeded generator picks one runnable task.
- The thread outside the scheduler, normally `main`, never runs alongside a task. Spawned tasks
  wait in the queue; that thread dispatches one task at each join, lock or latch wait, sleep and
  yield.
- Sleeps, timed waits and `host::now_ms`, `now_us` and `now_ns` use virtual time starting at 0.
  It jumps to the earliest deadline only when no task is runnable.
- `GRAIL_TEST_SCHED_STEPS=N` bounds the dispatches (default 100,000).
- A deadlock or an exhausted budget exits with status 1 and names each task's wait: a timer, a
  join, a synchronization queue, or runnable or external.
- `GRAIL_TEST_SCHED_TRACE=PATH` writes one line per dispatch: `choice time runnable task`.
  `choice` is the chosen offset in the runnable queue and `task` the spawn number.
  `GRAIL_TEST_SCHED_REPLAY=PATH` makes the same choices under any seed and checks every field. A
  mismatch or unused line exits with status 1.

The seed does not control real I/O, `thread::spawn` threads or pool jobs. Those can still make
runs differ. A task that busy-waits without yielding holds the only worker. Before reporting a
deadlock, the scheduler gives real I/O and OS threads one second to finish an outside wait.

### Deterministic simulated I/O (`lib/sim`)

To make file, network and subprocess I/O deterministic under `GRAIL_TEST_SCHED_SEED` (with zero
libc dependencies and instantaneous virtual-clock advance), import `sim`:

- **Seed & virtual clock:** `sim::env_seed(default_seed)` reads `GRAIL_TEST_SCHED_SEED` with the
  same decimal parser as the scheduler; `sim::now_ms()` and `sim::sleep_ms(ms)` use the active
  virtual clock and wake on `Task::cancel()` / `scope.cancel()`; `sim::SimRng` provides seeded
  `next_u64`, `range`, `chance_pct`, and `fork`.
- **Crash-consistent filesystem (`sim::SimFs`):** separates volatile page cache from durable disk
  (`write_file`, `write_all`, `sync_file`, `rename`, `sync_dir`, `write_atomic`, `read_file`,
  `exists`, `remove_file`, `crash`) with configurable `sim::FsFaults` (`short_write_pct`,
  `enospc_pct`, `io_err_pct`, `max_latency_ms`, `reorder_unsynced`). `crash()` drops unsynced data
  and can leave seeded torn prefixes on dirty files, while `write_atomic` commits atomically.
- **Fault-injecting virtual network (`sim::SimNet`):** `listen`/`connect`, `sim::SimListener`
  (`accept`, `accept_timeout`, `shutdown`), `sim::SimStream` (implements `io::Read` and
  `io::Write`, plus `read_timeout`, `try_read`, `close_write`, `reset`, `close`), `partition`/
  `heal`, and `sim::NetFaults` (`min_delay_ms`, `max_delay_ms`, `chunk_split_pct`, `reset_pct`,
  `accept_delay_ms`) with monotonic virtual-time delivery and `Task::cancel()` wakeup.
- **Bounded-pipe subprocess simulator (`sim::SimPipe` & `sim::run_sim_child`):** models bounded
  POSIX pipe backpressure (`write_all`, `read`, `try_read`, `close_write`, `close_read` ->
  `ERR_EPIPE`) and seeded interleaved stdout/stderr emission under `sim::ProcFaults`
  (`pipe_cap_bytes`, `chunk_max_bytes`, `max_chunk_delay_ms`, `stall_pct`).

`bun tools/test-dst.mjs` builds and runs `tests/dst/borg_dst_test.grl` (reproducing past Borg
ordering, crash-consistency, and bounded dual-pipe bugs plus a full simulated daemon shutdown loop)
and verifies byte-identical replay across repeated runs, native vs LLVM release, and
`GRAIL_TEST_SCHED_TRACE` / `GRAIL_TEST_SCHED_REPLAY`.

## `grail test`: one command, two corpora

`grail test` runs project programs by default. The suite is explicit:

- **`grail test --corpus`** forwards the remaining arguments to `tools/test-native.mjs`.
  The semantics of `grail test --corpus --filter ffi- --jobs 8` and `bun tools/test-native.mjs --filter ffi- --jobs 8`
  are the same by construction, and every gate that calls the tool directly keeps working.
- **In a project** (`grail new`, a `grail.toml` and programs under `tests/`) it compiles each selected
  program and runs it; a non-zero exit is the failure. Paths on the command line are files or
  directories, and the default is `tests/`.

The native corpus counts exclusions and unstarted fail-fast cases only in the selected shard and worker. The merged counts, including resumed and not-selected, must cover the corpus exactly once.

Both print the same report: one `test NAME ... ok` line per case, a `FAIL NAME` block for each
failure (the name, its source path, the exit status and signal, and what the program printed), and a
final `passed X failed Y skipped Z` line. The exit status is 0 when nothing failed, 1 when something
did, so `grail test` is a gate in a script.

| flag | meaning |
|---|---|
| `--filter TEXT` | only cases whose name (corpus) or path (project) contains TEXT |
| `--list` | print the selected names and run nothing |
| `--shard i/n` | run shard i of n, by position |
| `--jobs N` | run N in flight: the corpus engine starts N child processes, one stripe of cases each, and a project starts one child per test with a per-test log. The report is still in case order, `--fail-fast` included |
| `--fail-fast` | stop at the first failure. With `--jobs N` the tests already running finish, and the ones that never started are reported as `skipped` |
| `--affected` | project only: rerun every case whose inputs are not closed (see below) |
| `--update` | corpus only: rewrite the expectations of the selected cases that differ, and nothing else |
| `--schedule SEED` | project only: run each test under the seeded single-worker scheduler ([deterministic task schedules](#deterministic-task-schedules)). Optional `--schedule-steps N`, and for exactly one selected case either `--schedule-trace PATH` or `--schedule-replay PATH`, neither with `--reuse` |
| `--reuse` | project only: skip building and running a test whose exact program (definition trace, runtime/stdlib/compiler, target, flags and package rules) previously passed and is closed (no host inputs, threads, processes, clocks, unsafe/static/atomic, foreign or indirect calls), reporting `reused:passed` / `ok (reused)`; failures and open tests always run. Not with `--check`, `--schedule-trace` or `--schedule-replay`; see [test reuse](design/edit-receipts.md#test-reuse) |

`grail test --json` outputs JSON Lines version 1 for execution. The `start` record names the run,
target, selected count, selection policy and, under `--schedule`, `scheduleSeed`. Each `case` names its path (`id`), combined `output`,
process `status` (null if unavailable) and `evidence`: `executed:passed`, `executed:failed`,
`build-failed`, `infrastructure:E6102` or `skipped:fail-fast`. The `terminal` counts must match
the plan; its `outcome` is `success` only when no case failed or was skipped. Missing records, missing terminal or a nonzero exit never establish a passing run.

Project tests freeze a sorted plan of distinct paths, filter before sharding and reject empty
runs. Each run claims a fresh directory under `target/tests`, then assigns numeric slots.
The coordinator joins every worker and checks its complete, exclusive terminal record against
the run, slot, path and observed status. Missing, malformed and duplicate results are failures,
not skips. Only fail-fast can skip a case the coordinator never launched.

`--affected` may use quiet build caching. Every project program currently has an open execution
environment: the runner cannot seal files (including absence), clocks, process inputs or other
providers. It therefore always executes the selection. A matching binary alone is not evidence
that a previous answer still holds. Full CI must still use plain `grail test`.

`--update` rewrites a case's `stdout` and `status`, because those are what a run observes exactly. A
`stderr` pin and a `signal` pin are contracts of their own (a rejection's diagnostic above all), so a
case whose other pins still disagree is reported as not rewritten instead of being made to pass.
Nothing is rewritten without `--update`, and the file keeps its generated formatting (JSON escapes for
non-ASCII, two-space indent, one trailing newline).

The `GRAIL_TEST_FILTER`, `GRAIL_TEST_SHARD`, `GRAIL_TEST_RESUME=1` and `GRAIL_TEST_JOBS` environment
knobs still work and mean what they always did; the flags are the same selections spelled on the
command line. The runner removes inherited `GRAIL_TEST_SCHED_*` variables, so a test executable is
scheduled only when `--schedule` asked for it and the report names the seed.

## Application checks

Abundance owns the engine recipes and C++ parity suite in its **separate** repository.
They are not part of Grail's standalone gate. In an Abundance checkout with its test assets,
shims and `abundance/` link set up as in that project's instructions, use
`SDL_AUDIODRIVER=dummy bun tools/abundance-test.mjs` for parity and `just ab-engine-build`
for the engine. Use the [application pin](toolchains.md) for the baseline. To test a Grail
branch, unset `GRAIL_COMPILER` and `GRAIL_BIN` and set `GRAIL_HOME` to the absolute path
of the Grail checkout. Report the application revision and compiler separately.

## The full gate

```sh
export PATH="$HOME/.local/qemu-static/usr/bin:$PATH"     # qemu-user for the cross targets
C=$(bun tools/native.mjs build 2>&1 | tail -1)
export GRAIL_COMPILER=$C GRAIL_FFI_COMPILER=$C

for t in 'test-native.mjs x86_64' test-cli.mjs 'book.mjs check' test-selfhost.mjs \
         borg-test.mjs test-ffi.mjs 'ci.mjs lint' test-debug-lines.mjs \
         'windows.mjs check' lsp-test.mjs test-profile.mjs test-authority.mjs test-facts.mjs \
         split-test.mjs 'test-native.mjs aarch64' 'test-native.mjs riscv64'; do
  echo "== $t"; bun tools/$t 2>&1 | tail -2
done
for t in x86_64 aarch64 riscv64; do GRAIL_BACKEND=llvm bun tools/test-native.mjs $t; done
```

The typed-IR facts (two of them, F1 and F2) can be checked on top of that: `GRAIL_BACKEND=llvm
GRAIL_VERIFY_FACTS=1 bun tools/test-native.mjs x86_64` makes the lifter assert `fpext(fptrunc(d)) ==
d` at every word a fact treats as an `f32` (F2), and check `cap >= len` on every word a fact treats
as a sequence header (F1), so a wrongly typed slot or call aborts instead of printing a plausible
wrong number. It is off by default because the check costs a compare per fact use.

`ci.mjs lint` is the cheapest check and catches most documentation and workflow drift.

## The aarch64 emulator

The aarch64 legs run under the repository's own `qemu-aarch64-static`: QEMU 11.1.3 with
`tools/qemu/stlr-rcsc.patch`, built by `tools/qemu/build.sh` into
`.work/architectures/toolchain/usr/bin/`, which `runner()` in `tools/native.mjs` uses ahead of
`PATH` (only `GRAIL_QEMU_AARCH64` comes first). Stock 11.1.3 puts a barrier before a store-release
and after a load-acquire but none between them, so on an x86 host an `stlr` followed by an `ldar`
can pass each other, which ARMv8 forbids (both are RCsc). The store-buffering litmus test
(`tests/atomics/litmus_sb.grl`) caught it: at 200,000 rounds stock qemu let through 31-704
forbidden outcomes for the native backend and 2,469-7,458 for LLVM, and the patched build none.
Two barriers, one after each store-release form, close it, with no measurable cost on the filtered
corpus. The build script fetches the tarballs, checks their sha256, builds a static zlib (the host
has no `libz.a`) and QEMU, and needs no root; it does nothing when the installed binary is already
this one, so `tools/gate.sh` runs it every time and prints the version line of the emulator its legs
use. Check a binary with `--version`: it must end in `(grail-stlr-rcsc)`.
`bun tools/test-atomics-litmus.mjs` asserts store buffering under that binary, and only reports
under any other qemu.

## Two traps worth knowing

**Do not set `GRAIL_SYSROOT_*` unless you have a real glibc sysroot.** The cross targets link
statically by default, which needs no libc. Without a sysroot, a case that declares
`extern "C"` cannot link on aarch64/riscv64 (there is no `-lc` to find), so those fixtures carry
`"targets": ["x86_64"]` and the runner counts them in the summary's `skipped`. Pointing
`GRAIL_SYSROOT_AARCH64` at a tree that only holds QEMU binaries *causes* the `-lc` failure, because
it switches the link to dynamic.

## Reseeding: how and when

**When.** Reseed after a landing that changes what the compiler's own sources may use - a new syntax
form (`static`), a new builtin or `raw_` intrinsic, a runtime layout the compiler itself depends
on - and whenever `bun tools/ci.mjs preflight` (with `GRAIL_COMPILER` unset) reports the published
bootstrap stale for a while: an old seed means every branch has to be built from somebody's
compiler instead of from the clone. Reseed from **main**, on a branch of its own, and land it alone;
never fold a reseed into a feature branch.

**How.** The seed is the compiler's own output for each target, proved by self-hosting: the
compiler built from main compiles the sources (`first`), that output is assembled and run to compile
the sources again (`second`), and `first` must equal `second` byte for byte (`bootstrap.mjs`).

```sh
git checkout -b gaps-reseed origin/main
G=$(GRAIL_COMPILER=$PWD/.work/base/grail-c6 bun tools/native.mjs build | tail -1)   # main's compiler
GRAIL_JOBS=1 GRAIL_COMPILER=$G bun tools/bootstrap.mjs stage x86_64     # here, one job, ~5 min
# aarch64 and riscv64 run under QEMU (up to an hour each): on the build host, not here
git push root@borg.ml:/srv/grail/repo.git HEAD:refs/heads/gaps-reseed
ssh root@borg.ml 'git -C /srv/grail/agents/NAME fetch -q && git -C /srv/grail/agents/NAME checkout -qf origin/gaps-reseed'
rsync -az $G root@borg.ml:/srv/grail/agents/NAME.grail
ssh root@borg.ml 'GRAIL_LEG_TREE=/srv/grail/agents/NAME GRAIL_LEG_COMPILER=/srv/grail/agents/NAME.grail \
  nohup setsid /srv/grail/run-leg.sh NAME/stage-riscv64 env GRAIL_JOBS=1 bun tools/bootstrap.mjs stage riscv64 >/dev/null 2>&1 &'
#   GRAIL_JOBS=1: under a loaded host the emulated compiler's parallel optimiser workers can time out
#   ("an optimiser worker did not finish") after an hour of work; one process is slower but finishes
#   aarch64 the same, with the patched QEMU first on PATH:
#   sh -c "PATH=/srv/grail/w/.work/architectures/toolchain/usr/bin:\$PATH exec bun tools/bootstrap.mjs stage aarch64"
# when /srv/grail/logs/NAME/stage-*.log end in exit=0, bring the staged seeds home
rsync -az 'root@borg.ml:/srv/grail/agents/NAME/.work/bootstrap/staged/*' .work/bootstrap/staged/
bun tools/bootstrap.mjs publish                # installs all three and the manifest, or refuses
git add compiler/bootstrap && git commit -m "Reseed the bootstrap"
GRAIL_COMPILER= bun tools/bootstrap.mjs verify x86_64   # the clone's view: the seed builds the tree
```

**Under the landing lock**, after the rebase, `bun tools/native.mjs selfcheck` builds the tree's
compiler and has it check its own sources with its front end (`--check`: no code generated; seconds
once the compiler is built): it catches two separately green changes that combine into compiler
sources the new compiler rejects.
`bun tools/test-selfhost.mjs` remains the full fixed-point check.

**On one machine.** `tools/reseed.sh` does all of the above here, with the `qemu-user` binaries in
`$HOME/.local/qemu-static/usr/bin` (or `GRAIL_QEMU_PATH`): it builds main's compiler with the
checked-in seed, stages x86_64 and then aarch64 and riscv64 side by side (one compiler job each;
about an hour on a loaded host), publishes, checks that the new seed alone builds and self-hosts the
tree (`GRAIL_COMPILER` unset), and commits `compiler/bootstrap` naming the source commit. Run it in a
fresh worktree on a branch made from `origin/main`, as a unit of its own so that neither a session's
child reaping nor a closed terminal ends it:

```sh
systemd-run --user --collect --unit=grail-reseed --working-directory=$PWD \
  --setenv=PATH=$PATH --setenv=HOME=$HOME sh -c 'tools/reseed.sh > .work/reseed.out 2>&1'
```

After an interruption (a reboot) run it again: targets already staged from this commit are kept.
Land the commit alone after the usual checks (selfhost and the full suite, built from the new seed
with `GRAIL_COMPILER` unset).

**Asking for a reseed.** A stream whose change needs a newly landed feature *inside* `compiler/` or
`lib/xxhash.grl`/`lib/bytes.grl` (the compiler's own sources) lands the feature first, then asks
`/root` for a reseed naming the landed commit, and makes the switch once the reseed is on main. A
feature used only by programs or by the rest of `lib/` needs no reseed.

`stage` parks each target's seed under `.work/bootstrap/staged/<target>.<sources key>.seed`;
`publish` refuses unless all three were staged from the same compiler sources, so seeds from
different trees cannot be mixed. Do not edit `compiler/*.grl` while a stage runs: it hashes the
sources at the start and refuses at the end if they changed. Use your own tree on the build host
(`/srv/grail/agents/NAME`), never `/srv/grail/w` (the post-landing legs run there), and at most two
stages at a time there. `tools/gate.sh --reseed` runs the same `stage`/`publish` steps on one machine.

**A new intrinsic lands one reseed before its first use.** The runtime and the compiler's own sources
are compiled by the seed, so they may use only what the seed knows. A new `raw_` intrinsic, builtin or
syntax form therefore lands in two steps: first the compiler learns it (and nothing in
`compiler/*.grl` uses it yet), then a routine reseed, then the runtime or the compiler switches to it.
This is the one exception to reseeding only at publication points below: the source switch waits
for that reseed.
`raw_sites` (the site-table helper called by name) is in that state: it landed before its first use;
`rt_sites_fill` moves to it from its `raw_call2` at the next reseed, deleting the named-edge special
case for that call. For the same reason the compiler's own sources use only constant-tier statics
and constants (`ci.mjs lint` checks it): a run-tier value would run a compile-time probe, a compile of
the whole compiler, on every cold build of it.

**The bootstrap reseed needs QEMU on `PATH` too.** `bun tools/bootstrap.mjs update all` compiles the
compiler for every target and *runs* the aarch64/riscv64 results to check self-hosting, so without
`$HOME/.local/qemu-static/usr/bin` on `PATH` it fails with `compiler execution failed (null)` and a
`qemu-aarch64-static: not found` line in the captured output. It also hashes the compiler sources as
it starts and refuses to publish if they change mid-run, so do not edit `compiler/*.grl` while it
runs. Expect up to an hour per emulated target.

**The seed is checked in compressed.** `compiler/bootstrap/native.s.zst` (and `aarch64.s.zst`,
`riscv64.s.zst`) is the same assembly zstd-compressed, so a reseed adds a few megabytes instead of
50 or 160. It is the file a clone assembles: `bootstrap.mjs update` writes it, and every reader
(`tools/native.mjs buildCompiler`, `ci.mjs preflight`, `bootstrap.mjs verify`) goes through
`seedAssemblyPath`, which decompresses once into `.work/bootstrap-seeds/<compressed-digest>.s` and
holds the result to the manifest. `manifest.json` records the digest of the compressed bytes *and*
the digest and size of the assembly they decompress to, so a stale or corrupt seed is refused by
exactly the same check as before. It is plain zstd (Bun's `node:zlib` compresses and decompresses it,
so no tool or package is needed), and the `zstd` CLI can read it too - `zstd -dc
compiler/bootstrap/native.s.zst | sha256sum` must print the `sha256` in the manifest. Never edit a
seed by hand; `bun tools/bootstrap.mjs update <arch>` rewrites it.

The seed carries no path from the machine that built it: a call-site table names each file relative to
the working directory (`compiler/native.grl`, the form a runtime error prints), so `bootstrap.mjs
verify` matches in any clone and a reseed is a change in the compiler, not in where it was run.
`tools/native.mjs` pins `PWD` to the tree root for the compiler runs that produce a seed, so running
the tools from a subdirectory cannot reintroduce absolute names.

**A host builtin that the compiler itself calls needs a two-step bootstrap.** The checked-in seed
(`compiler/bootstrap/native.s.zst`) *is* the compiler, including its table of `host::` builtins in
`compiler/native.grl` — so a seed recorded before the builtin existed cannot compile a
`compiler/*.grl` that calls it:

```text
compiler/cli.grl:1623:40: unknown function at byte 50438 near '('
  |     mut environment = host::environment();
```

The cycle is closed in two steps, and both of them need `GRAIL_COMPILER` set to a compiler that
already knows the builtin (build one from the same sources with an older seed that does not call it,
or with a seed that has been reseeded once):

```sh
unset GRAIL_COMPILER                            # the trap: an explicit stage0 is accepted as-is
bun tools/ci.mjs preflight                      # sub-second; names a stale seed in its blockers
export GRAIL_COMPILER=/path/to/staged/grail      # a compiler that knows the new builtin
bun tools/native.mjs build                      # -> echoes GRAIL_COMPILER: the tree is buildable
bun tools/bootstrap.mjs verify x86_64           # ~20 s, works with GRAIL_COMPILER set: "checked-in
                                                #   bootstrap is stale" if the seed predates the builtin
bun tools/bootstrap.mjs update all              # reseeds every target from these sources
unset GRAIL_COMPILER
rm -rf .work && bun tools/native.mjs build       # the check CI runs: a fresh clone with no dev compiler
```

`ci.mjs preflight` is the cheapest check of all: it compares the source digests recorded in
`compiler/bootstrap/manifest.json` with the working tree and blocks with `published bootstrap is
stale for: compiler/…`. **It only says that with `GRAIL_COMPILER` unset** — an explicit stage0 is
accepted as-is, which is exactly how a branch can be green in every suite and still fail CI.
`bootstrap.mjs verify <host>` is the slower exact version: it compiles the compiler with whatever
compiler is available, proves the result self-hosts to identical assembly, and compares that against
the checked-in seed, so it reports the staleness even when `GRAIL_COMPILER` is set.

`bootstrap.mjs` calls `buildCompiler()`, which honours `GRAIL_COMPILER`, so both of its steps must
run with the same variable set; without it, `update all` re-enters the stale seed and fails the same
way. A builtin used *only* by user code (a program, `lib/`, a fixture) does not need any of this: it
is resolved when that program is compiled by a compiler that has the new table, and the seed is only
ever asked to compile the compiler's own sources. If the compiler's own sources must call the
builtin, a reseed on the same branch is part of the change, not a follow-up.

**A source change the seed cannot read needs the same two steps, with no new builtin.** The seed
also carries the rules it was built with, so a `compiler/*.grl` written in a rule a later compiler
added is rejected although every name resolves. Two-phase `exchange` arguments are the case that
has now needed this twice in one round: `exchange(&mut c.pos, c.pos + 1)` is accepted by a compiler
with the two-phase builtin and refused by a seed recorded before it, as an ordinary borrow error
rather than an unknown name:

```text
error: reference access conflicts with active borrow
    --> compiler/native.grl:5727:32
     |
5727 |     exchange(&mut c.pos, c.pos + 1);
     |                                ^
```

The steps do not change - a `GRAIL_COMPILER` built from these sources with a seed it can still
read, `bootstrap.mjs stage <target>` (or `update all`) with that variable set, `verify`, and the
reseed committed on the same branch - and neither does the reason: the checked-in seed is the
compiler as it was, so a branch first written in a newer rule can only reseed itself through a
compiler that reads it.

The fresh-clone step is the one to run before pushing such a change. `GRAIL_COMPILER` makes every
suite pass while the published seed still cannot build the compiler, so a branch can be green locally
and still fail CI's clean-clone preflight; `ci.mjs` already refuses a stale seed, it just never ran
here.

**An abort case is host-only.** qemu reports an abort as a delivered signal (`qemu: uncaught target
signal 6`), while natively the process exits 134 (128+SIGABRT) - the B5 policy. A case that pins the
exit *status* of an abort therefore carries `"targets": ["x86_64"]`, and the policy is verified natively
(plus on Windows under Wine, with its own case), not through emulation.

**Full matrix per batch, not per merge.** A full gate is 860 cases on three backends plus two
emulated targets; running it for every branch makes each merge cost an hour. The budget that works:

| when | what |
|---|---|
| every merge | the suites for the area that changed, **one shard** (`GRAIL_TEST_SHARD=1/4`) |
| every batch | the full matrix once, in CI rather than here |
| publication (a release, or a batch of compiler work is done) | reseed the bootstrap, then fresh-clone build + full matrix |

**Reseed at publication points only.** The published seed exists so a clone with no development
compiler can build; development uses a tree-built compiler (`GRAIL_COMPILER`) and does not need a
fresh seed. A stale seed makes `preflight` red, which is correct and expected between publications -
reseed when you publish, not when you merge. The exception is the two-step new-intrinsic case above:
when `compiler/` or `lib/xxhash.grl`/`lib/bytes.grl` needs a newly landed intrinsic, builtin or
syntax form, reseed before that source switch (on its own branch, from main, as described above). A
reseed regenerates three targets by self-compiling the compiler, and the aarch64/riscv64 halves run
under qemu: budget ~90 minutes, and do not start one while agents are gating, because both want the
same cores.

**Cross-target legs belong in CI.** aarch64 and riscv64 under qemu are 40+ minutes each for the full
corpus; a native arm64 runner does them in minutes. Run them locally when the target is what you are
changing, not as part of every gate.

**Slice a suite instead of waiting for it.** A full native run is minutes per backend, so the runner
takes opt-in selection and reporting flags (a plain invocation is unchanged; the older environment
knobs, `GRAIL_TEST_FILTER` / `GRAIL_TEST_SHARD` / `GRAIL_TEST_RESUME=1` / `GRAIL_TEST_JOBS`, still mean
the same thing):

    bun tools/test-native.mjs x86_64 --filter '^ffi-'                # one area, seconds
    bun tools/test-native.mjs x86_64 --shard 2/4                     # a quarter, for parallel gates
    bun tools/test-native.mjs x86_64 --jobs 8 --filter '^ffi-'        # the same area, eight stripes
    bun tools/test-native.mjs x86_64 --list --filter 'doc-'           # what a filter selects
    GRAIL_TEST_RESUME=1 bun tools/test-native.mjs x86_64             # skip cases that already passed

`--jobs N` splits a selection into N stripes, one child process each, with separate case
folders and snapshots. Resume markers are shared. The parent merges reports in case order.
`--shard` first partitions the corpus for *separate* gates; jobs then take turns within a
shard. For example, `--shard 2/4 --jobs 4` uses all four children for that quarter.

A case with `--jobs` runs one level deeper in `.work/native-tests/<target>/stripe-<i>-<n>/<case>`.
Corpus paths in `args` that refer back to the repository are made absolute before execution.
Expect **zero failures**, including the compression and image fixtures. Native and interface
corpus runs remove each successful case directory as they go. To inspect generated files,
rerun an individual case with `--filter` (or a name fragment for `test-native`).

Different shards of the **same partition** can run in parallel. Each gets a separate
input snapshot and owns disjoint case directories. Native, LLVM and verification runs
use separate directories too (`x86_64`, `x86_64-llvm`, `x86_64-llvm+facts`). Do not overlap
selections of the same cases in one directory, for example a filtered run with a full
run of the same target and backend. Resume markers are keyed by the compiler's
content-addressed directory and backend, not by the shard or job count.

**Long suites can outlive their shells.** After an interruption, check the inner
processes before retrying. Inspect the process tree and working directory to distinguish
your run from other people's jobs. Stop only the PIDs you own and confirm that the
children have exited; a broad name match can also kill unrelated builds.

    ps -eo pid,ppid,etime,args | rg 'tools/test-nativ[e]\.mjs'
    readlink /proc/PID/cwd   # Linux; substitute the PID above

**Check memory before a long run.** The LLVM and `--verify-facts` passes compile and link every case;
on a machine that is also building something large, the kernel's OOM killer ends them as
`exit=137` / `compiler crashed (SIGKILL)`, which is not a compiler failure. `free -g` first: below
about 30 GB available, wait.

**Run one suite per worktree at a time.** `test-native.mjs` and the other runners use
`.work/native-tests/<target>/<case>/` inside the worktree, so two suites started in the same
checkout delete each other's intermediate files. The symptom is a bogus clang failure such as
`unable to rename temporary … .o.tmp: No such file or directory`, which looks like a backend bug and
is not. Use a separate worktree per concurrent run, or serialize them.

## Timing

On a loaded machine the x86-64 native suite is roughly 10–20 minutes, the aarch64 and riscv64 suites
are slower because every case runs under QEMU, and the LLVM legs recompile the whole corpus. A full
gate is 2–3 hours; run it in a watched job that logs to a file rather than holding a terminal.

## The checked subset

`bun tools/test-check.mjs` runs every runnable corpus case under `grail run --check`
([checking-interpreter.md](design/checking-interpreter.md)) and holds its output and status to the
case's pins. Every case ends one of two ways, and CI fails on anything else (a mismatch, a memory
error, a timeout, or a construct the interpreter reports as `unsupported`, which is a gap to close):

- **checked**: the interpreter ran the program to the pinned result with every memory, aliasing,
  race and leak check passing. Cases longer than the default budget of 800 million instructions
  (exhaustive float sweeps, million-node drops, lock stress tests) are on the long-case list in
  `tools/test-check.mjs` and run with a budget of 20 billion.
- **outside the checked subset**: the program reaches something a checked run deliberately does not
  model, and the interpreter stops with `grail --check: outside the checked subset: KIND (detail)`
  (status 98) at the statement that reached it. The kinds, and why each is outside:

| kind | why it is outside | example cases |
| --- | --- | --- |
| a foreign function | a C function's body is machine code outside the program: there is nothing in the typed IR to check, and calling the host's would mix unchecked memory into the run | `ffi-no-block-call-is-bare`, `v04-1b-ffi-methods` |
| a call through a pointer to code outside the program | the same, reached through an `extern "C" fn` value or `dlsym` | |
| the file system | files, directories, permissions and links are the host's state, not the program's memory; a checked run models memory, threads and the standard streams only, so the same run replays anywhere | `fsx-text-handles-and-errors`, `host-chmod-sets-permission-bits` |
| a child process | `fork`, `exec` and `wait` start and observe other programs, which run unchecked | `command-with-env-carries-its-entries`, `fsx-process-capture-and-status` |
| the network | sockets talk to other processes and hosts | `net-loopback-connect-accept-read-write`, `stdmap-dns-stub-resolver` |
| longer than the instruction budget | a case on the too-long list of `tools/test-check.mjs`, with its size: interpreting costs about a thousand times native, so a benchmark-sized program would take hours | `f32-constant-op-is-binary32` |

A descriptor the run never opened (`close(12345)`) is not outside: it fails with `EBADF`, as it would
natively. The run reports how many cases are outside, by kind; the counts at the time of writing are
in [checking-interpreter.md](design/checking-interpreter.md).

## Sanitizer and differential lanes

Two CI lanes look for bugs the corpus pins cannot see: memory errors that happen not to change the
output, and builds that agree with a pin but not with each other.

**Sanitizers.** `bun tools/test-sanitize.mjs [abi|graphics|ffi]` builds the C in the tree with
AddressSanitizer and UndefinedBehaviorSanitizer (`-fsanitize=address,undefined
-fno-sanitize-recover=all`) and runs its tests; any report fails the step.

- `abi`: the C runtime ABI (`runtime/abi`) through `tools/abi-test.mjs` with `GRAIL_SANITIZE=1`.
  The tests are ordinary C programs, so LeakSanitizer runs at their exit too.
- `graphics`: the graphics library and its null-backend suites, `make -C graphics test` into
  `.work/graphics-sanitize`.
- `ffi`: the FFI shims (`tests/ffi`) through `tools/test-ffi.mjs` with `GRAIL_SANITIZE=1`: the shims
  and the loader and thread fixtures' C are built by the host C compiler with the sanitizers, and
  each Grail program that calls them links the compiler's shared ASan and UBSan runtimes
  (`cc -print-file-name=libasan.so`). Host only, native backend only. A Grail program leaves through
  `exit_group` without running `atexit`, so LeakSanitizer does not run there; out-of-bounds,
  use-after-free and undefined behaviour in a shim do stop the fixture.

Grail code is sanitized by the checking interpreter instead: `bun tools/test-check.mjs`
([checking-interpreter.md](design/checking-interpreter.md)) runs every runnable corpus case
interpreted, which reports use after free, double free, out-of-bounds through a pointer's own block,
uninitialized reads, aliasing violations, data races and leaks, and holds the output to the pins
(see "The checked subset" above for what it covers).
CI runs the two as the `sanitize-c` and `sanitize-grail` jobs (30 and 60 minutes).

**Differential.** `bun tools/test-differential.mjs [--filter REGEX] [--shard i/n] [--jobs N]` takes
every runnable corpus case (one x86-64 program with a pinned output; the selection and staging are
shared with `test-check.mjs` in `tools/corpus-cases.mjs`) and runs it three ways: a native
development build, an LLVM release build (`--backend=llvm` and `clang -O2`) and `grail run --check`.
The three must agree on standard output and exit status, a signal counting as 128 plus its number.
The pins hold each build to the case; this holds the builds to each other, so a difference shows up
even where a pin is loose (a stderr fragment, an unpinned status), and the report names the build
that differs and the first byte where it does. A case scoped to the native backend is compared
native against the interpreter only. A case whose program reaches something outside the
interpreter's subset (an unmodelled system call or C symbol) is counted by reason, not compared;
so is a case on the known-race list. Any difference, build error or timeout fails the run.
CI runs it as the `differential` job in four shards of at most an hour each (`--shard i/4 --jobs 4`).

## What each suite covers

- `test-native.mjs <target>` — compile, run and compare `tests/native-cases.json` (execution,
  diagnostics and intentional rejections). `GRAIL_BACKEND=llvm` runs the same corpus through the
  LLVM backend. `--backend=llvm` is a flag of the compiler, not of `grail build`: the driver has no
  LLVM path (it assembles and links only `OUT.s`, never the `OUT.s.ll` the backend writes beside it),
  so an LLVM build is `compileProgram` in `tools/native.mjs` — what this corpus does — or the
  compiler plus `clang -O2 -c OUT.s.ll`. A case that asserts something the LLVM backend does not
  emit is scoped instead of guessed at: the statement table is native only
  (`docs/design/task-failure-containment.md`, Limits), so the cases that read a failure's `site`
  name `"backends": ["native"]`.
- `test-check.mjs` — the checking interpreter (docs/design/checking-interpreter.md) against every
  runnable corpus case and its own `tests/check-cases.json`: interpreted output and status must match
  the case's pins, and the run reports how many cases the interpreter covers.
- `test-sanitize.mjs` — the sanitizer lane (above).
- `test-differential.mjs` — the differential lane (above): native, LLVM release and interpreted runs
  of every interpreter-supported corpus case must agree.
- `test-selfhost.mjs` — the compiler compiles itself twice and the two outputs must be identical.
- `split-test.mjs` — per-module emission: the parts must concatenate to the single assembly file, the
  objects must match it outside relocations, and the linked programs must behave identically. It also
  covers `grail build --split` itself, and proves that the default per-module build (`--per-module`
  included) makes the same program as `--whole-program` on x86-64, AArch64 and RISC-V.
- `book.mjs check` — every book example compiles, runs, and matches its expected output next to an
  equivalent Rust program.
- `borg-test.mjs` — compare the Borg port byte for byte against its committed reference outputs.
- `test-optimiser-jumps.mjs` — the text optimiser follows its jumps: a loop with a branch keeps its
  state in registers across the back edge, and over the compiler's own sources (`GRAIL_OPT_STATS=1`
  writes `# grail-jumps <known> <unknown>` before each body) at least 99% of the direct jumps have a
  target the passes know.
- `test-facts.mjs` — both typed-IR facts (docs/design/typed-ir.md): F2's `f32` fixtures' exact values
  with and without `--verify-facts` and the round-trip check in the module, F1's header facts on a
  vector read through its own header (the fact table in the module, the slots and call arguments
  that carry one, and that the native backend's answer is unchanged), and the address-taken slot the
  lifter must drop. F1 is consumed only where the hoist it performs is provably usable, which on this
  corpus is nowhere, so its numbers are about the fact table rather than speed.
- `test-ffi.mjs` — C interop fixtures, reporting how many are executed versus cross-compiled only.
- `windows.mjs check` — PE/COFF cross-builds plus the executed subset under Wine. All tasks use the green scheduler.
- `lsp-test.mjs`, `test-profile.mjs`, `test-authority.mjs` — the language server, the sampling
  profiler and the capability model.
- `fmt-corpus-test.mjs` — `grail fmt` over the standard library, the compiler's test programs, the
  book's examples, the formatter fixtures and every inline corpus program: one pass is a fixed point
  (`fmt(fmt(x)) == fmt(x)`), a source the formatter refuses (it does not scan) is left byte for byte,
  and every reformatted source the compiler accepted as written still checks. `--extra DIR` (or
  `GRAIL_FMT_EXTRA=DIR:DIR`) adds every `.grl` file of an outside tree, such as a copy of Abundance's
  sources, read but never written.

## The full gate

`tools/gate.sh [--reseed] [LOGDIR]` runs every leg the merge gate needs: the corpus on x86-64,
AArch64 and RISC-V, the LLVM backend plain and with range facts verified on x86-64 and on the
emulated targets (below), and every tool suite
(self-host, FFI, CLI, interface, cache, split, facts, debug lines, Borg, grammar,
Windows under Wine, the book, lint). `--reseed` first republishes the bootstrap; `bootstrap.mjs
update all` already proves self-hosting and assembly identity on every target, so no separate
`verify` follows. At most three legs run at once - this machine has crashed under more - and
independent legs overlap within that cap. Each leg logs to `LOGDIR/<leg>.log` ending in `exit=N`;
`LOGDIR/summary.txt` lists failures first, and `LOGDIR/DONE` is written last. `DONE` means
finished, not passed. The script exits nonzero if a requested leg failed or lacks a final
`exit=0`. Only reuse the log directory for the same source tree and toolchain.

The LLVM backend on AArch64 and RISC-V is two legs per target: `llvm_<arch>_vec`, the `vec` cases
(about a minute each), and `llvm_<arch>_shard<i>of3`, one third of the corpus (about 25 minutes
under qemu). The third is not rotated by date: `i` is the first hex digit of
`git rev-parse HEAD^{tree}` mod 3, plus 1, so the same tree always runs the same cases and the leg's
name says which. Reproduce a failure with `GRAIL_BACKEND=llvm GRAIL_TEST_SHARD=<i>/3 bun
tools/test-native.mjs <arch>`. `ci.mjs lint` checks that the legs are there.

### Two builds of the same compiler must not share a path

`buildCompiler` names its intermediates after the hash of its inputs, not after the process, so two
tools that build the compiler at once in one worktree used to write the same `compiler.s` and
`grail.pending.o` and destroy each other: the symptoms were clang's "no preprocessable inputs" and
ld's "cannot open ...grail.pending.o" inside `command()`, which read like a broken build rather than
a collision. The intermediates now carry the process id and the final name is claimed by `rename`,
which is atomic, so a second caller either finds the finished binary or builds its own copy and
loses the race harmlessly. That is what makes `GATE_JOBS > 1` safe for the tool legs.

## Landing on main

Every branch lands through one service: `bash tools/land.sh BRANCH` (or `just land BRANCH`) queues
it and returns; `--wait` blocks until the verdict, `--status` shows the queue. The service
(`tools/landsvc/landd.py`, run as a daemon on the build host from `$HOME/grail-landsvc`) takes up to
four queued branches, merges each onto current `origin/main` in its own worktree (a clean merge, or
one whose only conflicts are corpus cases and prose, which `tools/merge-cases.mjs` settles), and runs
the fast gate once on the combined tree: the build, the self-host fixed point, the x86_64 corpus in
three shards and every tool suite, each failure retried once on its own. Green fast-forwards main and
each branch; a red train is retried one branch at a time, so one bad branch cannot block the others;
a branch that does not merge is refused with its conflicting files. Results are in the service's
`results/BRANCH.txt` and in `landings.txt`. The emulated aarch64/riscv64 legs then run on the remote
build host and are fixed forward. `tools/land-known.txt` lists the failures that do not block, each
with an owner; it only ever shrinks. Killing the process that queued a branch does not stop its
landing: the service owns the gate.
The build host's half is `tools/land-remote.sh`, run there from its checkout of main
(`/srv/grail/w`) after each landing: the service's `remote_legs()` calls it when the tree has it. It
runs `tools/qemu/build.sh` first, so the emulated legs use the patched qemu-aarch64 (see "The
aarch64 emulator"; the first build takes several minutes, later ones are a no-op), then starts the
six aarch64/riscv64 legs detached, and beside them the front-end fuzzer at 2000 cases (ten times the
lint's seed) against the compiler that landed, seeded from the landing's stamp so each landing tries
new inputs and a front-end hang is found within hours. Logs are in `/srv/grail/logs/STAMP/`, where
STAMP also names the landing's local log directory; the fuzzer's `report.json` and the shrunk input
of every bug it finds are kept in `STAMP/fuzz/`, and `bun tools/fuzz-frontend.mjs --seed SEED
--cases 2000` reproduces a run. Its baseline check compiles a source unmutated when a mutated case of
it is refused at another file, and counts a refusal of the original as a bug; a fixture meant to be
refused as it stands (a rejection case's own input, a strict-mode refusal) says `fuzz: refused` on
its first line - a trailing `// fuzz: refused`, or the words inside the comment already there, so no
pinned line number moves - and the check skips it. `tools/land.sh --remote-status` (`just land-status-remote`; the
service's client, `tools/landsvc/land.sh`) prints the newest landing's emulator version, each leg's
verdict - running, ok with its pass count, or FAIL with the failing cases - and the fuzzer's seed
and summary, and exits 0 when all passed, 1 when one failed, 3 while any is running. Once every leg
has a verdict it adds one `remote STAMP GREEN|RED` line to the service's `post.txt`, beside the
post-landing gate's own lines. The host needs the build dependencies `build.sh` names when one is
missing (on Ubuntu: `build-essential ninja-build pkg-config libglib2.0-dev libpcre2-dev flex bison
python3-venv`).

### Windows before landing

A change that can reach Windows output (the compiler's lowering or assembler, `os-windows.grl`,
the runtime, the PE/COFF tools or `tests/windows-cases.json`) runs the fast Windows check on Linux
before it lands, about four minutes on a loaded host:

```sh
GRAIL_TEST_FILTER='^(hello|empty-function-unwind|ffi-com-slot|ffi-call-abi|thread-join)$' \
  GRAIL_COMPILER=$(bun tools/native.mjs build) bun tools/windows.mjs check
```

It builds x86-64 PE images and runs them under Wine, and checks the ARM64 COFF objects and images
statically: calls with stack arguments, COM pointer calls, worker threads, unwind records and the
assembler's `.seh_*` diagnostics. Without the filter the same command runs every Windows case (about
fifteen minutes). Any corpus case runs as a Windows program under Wine too:
`bun tools/test-native.mjs windows-x86_64 --filter REGEX --jobs 2`. ARM64 execution needs the
`windows-11-arm` CI lane.
