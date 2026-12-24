# Checked effects: `$deterministic`, `$no_alloc`, `$no_panic`, `$no_block`, `$bounded(n)`

Status: implemented (gaps round, G26); effects moved from the emitted text to the call graph the
front end records, per specialisation, with drop glue followed through dispatch (gaps2 round); the
proof is per run, against per-function summaries carried in interfaces (gaps12, *Summaries*).

## Deterministic boundaries

`$deterministic` checks a conservative subset for replayable state transitions. Annotate the
boundary, not every helper. For example:

```grl
struct State { x: u64, v: u64 }
fn step(x: u64, v: u64) -> u64 { return x + v; }

$deterministic
fn tick(s: &mut State, input: u64) {
    s.x = step(s.x, s.v) + input;
}
```

The claim concerns returned values and updates to explicit state, **not purity**. Replay with the
same executable, initial values (including collection state), inputs and floating-point environment,
and sufficient resources. Pass time and random draws as values, or pass an explicit generator state.
There is no promise about other targets, execution time, allocation addresses, termination, or the
text of a trap. Checked failure is allowed; add `$no_panic` if failure must also be ruled out.

The compiler follows direct calls, emitted generic specialisations and recorded drops. A foreign
or indirect call, a host operation (including printing), an unsafe block or function, static access
(even immutable), atomic access, or an unverified runtime operation fails the check, and so does
reading a float's exact bits (`to_bits` on a scalar or vector): a NaN that arithmetic produced has an
unspecified payload, so the replayable view is `canonical_bits()`. The runtime
allowlist covers checked traps and a small set of value operations: scalar vector storage, filling,
copying, popping, indexing (checked or proved), slicing and destruction. This can reject otherwise
repeatable code. For instance, implicit map
construction calls `rt_random_seed`; explicit seeds remove that input but do not certify every
map operation. `--report inputs` is only a debugging aid, not this proof.

The effect solver propagates a refusal through callers, including cycles, and reports a witness.
A refused claim is blamed on the body it was proved for, so the rerun that looks for the next error
skips that body; it used to skip whichever body was emitted last, and the rerun then reported an
echo of the first refusal under a mangled symbol name.
An imported function needs a verified summary even if the declaration has an annotation. Format 17
interfaces carry both the declaration obligation and the inferred effect for unannotated helpers;
regenerate older interfaces. A cached function unit stores the local cause and replays its edges,
not a previously solved answer. No runtime checks are added by the annotation.

### Deterministic pool operations (G5)

Determinism is opt-in, per boundary: the structured `pool` operations - `run`, `range`, `reduce`,
`par_map`, `into_par_chunks`, `par_chunks_reduce`, `par_chunks_mut` and `zip2`..`zip4` - can run
inside a checked boundary. Each takes its callbacks as type parameters, so
the specialisation calls the closure the caller wrote, and each fork (`rt_parallel_mapw`,
`rt_parallel_split_at`, `rt_parallel_zip`) is recorded with its callback as a call edge: the proof
passes through the fork into the callback, and a callback that synchronizes (atomics, locks,
channels) or reads the outside world (clocks, I/O, randomness) is refused with the chain to it. A
fork's pieces depend on the length and the grain alone, and a failure is the lowest failing piece's
(`rt_job_split` joins the lower half first), so a proved call's result and its failure do not depend
on the worker count or the schedule. An in-place form that fails leaves its slice partly written,
and which higher pieces finished is not specified. `join`, `spawn` and `wait`, tasks and threads make
no determinism promise.

Give the compiler a concrete closure for every callback. For example, with `use pool;` and a
deterministic `piece(lo, hi)`:

```grl
$deterministic
fn sum(n: u64) -> f64 {
    return pool::reduce<f64>(n, 4093, 0.0,
        |lo: u64, hi: u64| -> f64 piece(lo, hi),
        |a: f64, b: f64| -> f64 a + b);
}
```

The worker writes a result per range. The caller joins and left-folds those results in index
order, starting with the initial value (also the result for empty input). Changes to worker
count or completion order do not regroup additions. **Changing the grain can change the bits.**
The solver follows the worker callback as well as the merge, including captured closures and
cached bodies. Passing `piece` as an erased function value instead of wrapping a direct call
is still allowed outside a checked boundary, but an unresolved call fails the proof.

## Existing claims

`$no_alloc` and `$no_panic` on a function, and `$bounded(n)` on a loop, are claims the compiler
proves. None of them is trusted.

## How the proof works

The compiler does not have a separate statement IR: `compiler/native.grl` emits the checked word
stream statement by statement, and that stream is its IR. The effect facts are recorded **where a
statement is emitted**, not by reading the assembly back:

- `call_out` / `call_proved_out` emit a direct `call` and record an edge to the callee's linker
  symbol - a user function, a specialisation, a runtime entry (`rt_new`, `rt_push`, `rt_free`, ...),
  or a drop helper the compiler itself named.
- `call_slot_out` emits `call *%rax` / an import thunk in **user code**: a closure call, a function
  value, a `dyn` method slot. Nothing names what it reaches, so it is an **unknown** edge, and an
  unknown call both allocates and may fail. It also records **why** the target has no symbol
  (`fx_why`), because the site is the only place that knows: a `dyn` receiver's site passes
  `iface_reason(contract)`, so the edge carries "interface `Shape` of module `m`", and the other
  sites say "a closure call", "a function value", "an imported function" or "a call through a value
  the compiler did not name". A refusal therefore reads "it makes an indirect call the compiler
  cannot follow (the target is interface `Shape` of module `m`)".
- `call_import_out` emits a call through the import table to a named operating-system function
  (`call *__imp_CreatePipe(%rip)`). In the runtime it is what a `syscall` instruction is on Linux:
  the OS does the work, so it neither allocates on the Grail heap (whose roots are `rt_alloc` and
  `rt_grow`) nor reaches a failure entry, and it records no edge. In user code an imported function
  is code the compiler does not see, and stays an unknown edge.
- `call_dispatch_out` emits the compiler's own dispatch inside trusted code (a closure's drop through
  the slot its body installed). Every body it can reach is a body of this build already, so it is not
  an unknown.
- `call_entry_out` emits a refined parameter's check in the checked entry. That check is the
  **caller's** obligation, so it is an entry fact of the body, not an edge of it.
- `fx_vtable_drop` resolves a `dyn` value's drop through the vtable's first word to the drop helper of
  every concrete type whose vtable for that interface this build recorded (see *Drop glue* below).

These six functions are the only places a `call` line is written. `fx_end` counts the `call` lines in
the bytes each body emitted and refuses a body whose count disagrees with the calls it recorded, so a
new call site that bypasses them is a compiler error rather than a silently weaker proof.

**That count is no longer a text scan.** The typed IR (`compiler/ir.grl`) parses every body into
instructions and records its calls, so the check is made against the parse instead of the bytes:
`fx_end` records what each claiming body emitted (with the range of a replayed `.proved` prologue),
`optimize::body` hands back `Body.calls`' count per body through `ir::count_calls`, and
`fx_check_calls` holds the two together once the optimizer has walked the whole program. A call site
that bypassed the recording helpers still leaves the IR with a call the recorder never saw, so the
proof is exactly as loud as before, and nothing reads emitted bytes to decide a fact.

Two details the move had to get right, both of which produced a false refusal before they did:

- the `.proved` entry replays a byte copy of the checked entry's prologue, so the parse holds those
  `call` instructions twice while the recorder counted them once. The front end records the replay
  range per body (`fx_body_lo`/`fx_body_hi`, which used to be `fx_skip_lo`/`fx_skip_hi` for the scan)
  and `ir::count_calls` counts only calls outside it;
- `parse` re-tags nine runtime accessors (`call rt_slot`, `call rt_at`, ...) into pseudo-instructions
  40..48, which `emit_line` may inline. They are still calls the front end wrote with `call_out`, so
  the count includes those opcodes; counting only opcode 15 refused `effects-accepted` by three calls.

The roots are the runtime's allocator (`rt_alloc`, `rt_alloc_unlocked`, `rt_grow`) and its failure
entries (`rt_abort`, `rt_fail`, `rt_trap`, `rt_refine`). `rt_error` only compares a syscall
result against the errno range. A fixpoint marks every body that
reaches one, and each claim is checked after the whole program - the runtime, the drop helpers, the
vtables' drop slots and every specialisation - has been emitted. A refusal prints the chain that
reached the root, with the position of the call that continued it.

Recording the statement instead of scanning the text matters for three reasons:

- a check the prover removed is not in the IR at all, so it is not an edge. `$no_panic` is exactly as
  strong as the refinement prover and bounds-check elimination: it fails where a check is left, and a
  function whose access the prover made check-free has nothing for the fixpoint to reach;
- the callee is the symbol the front end chose, so dispatch the compiler built itself - a vtable's
  drop slot - is resolved from recorded vtables instead of guessed from a register name;
- the count of `call` lines in a literal, or in the replayed prologue of a `.proved` entry, cannot be
  mistaken for a call, because no byte is ever read for a fact.

## Per-specialisation records

One record per **emitted body**, keyed by the symbol that body is emitted under - for a generic, the
specialisation's content-addressed symbol (`fill$<16 hex>`, the same key `specialize` deduplicates
by). A generic's declared claim is the obligation and each instance's own body is what proves or
refuses it, so:

- `fill<u8>` and `fill<File>` are judged apart: one allocating instance does not mark the other, and
  a `$no_alloc` caller that only reaches the quiet instance is accepted;
- a claim **on the generic itself** is checked once per emitted instance, and the diagnostic names the
  instance (`fill<main::File>`), because that is the code whose instantiation has to change. Before
  this, the claim sat on the template's symbol - which has no body - so an allocating instantiation of
  a claimed generic was silently accepted.

### Claimed definitions without an instance

The compiler also checks for violations that do not need a type argument. For example,
`$no_alloc pub fn make<T>(x: T) -> T[] { T[x] }` fails in the defining module even if
nobody calls `make`: the vector needs storage. In contrast, `$no_alloc pub fn discard<T>(x: T) {}`
can be exported. `discard(1)` is fine; `discard(guard)` fails if the guard's `Drop` allocates.
A concrete guard created and dropped **inside** `discard` would count at definition time,
even if the guard has no fields. Moving that guard out to the caller is not a drop.

When a run emits no instance, the ordinary validation replay with opaque parameters keeps a
private set of effect edges for a claimed template. It follows fixed non-generic calls (including
named C calls), cleanup of concrete records and selected runtime operations such as growing a
vector, explicit `panic` and printing. A unit-cache hit restores the edges, not the verdict: a
helper or destructor edit can change the result. If a run emits instances it checks their full
bodies instead, so a refusal names the actual instance and can show the caller chain.

The partial check is **not** a proof for all type arguments. It does not infer an effect promise
from a missing edge. In particular it defers generic and interface dispatch, callback invocations,
type-dependent cleanup, layout choices and checks a concrete refinement proof could eliminate.
For `F: Fn<no_alloc>(u64) -> u64` the bound constrains calling `f`, not other code around it:
allocating a vector in the wrapper still fails. Only the declaration's bounds travel in the
`template` row. The validation record is not a callable body or a report target.

## Drop glue

Dropping a value runs compiler-generated glue, and the glue is followed:

- a record's or a vector's helper calls the field's or the element's drop helper directly
  (`drop_call_out`), so the user `Drop` at the end of that chain is an ordinary edge;
- a `Vec<T>` helper drops its elements in a loop it emits itself and then frees the storage with
  `rt_drop_seq`, which only releases the two allocations - so elements are never dropped behind a
  function pointer there;
- a `dyn I` value's helper runs the vtable's first word. The vtable is the compiler's own, built from
  the entries `register_vtable` recorded at each `dyn` box site, so **the slot is resolved to the drop
  helper of every concrete type a vtable of that interface in this build holds** - one real edge each.
  It is deliberately an over-approximation: which of them the value is cannot be known, so any of them
  that allocates or fails makes the claim false.

## Summaries

Checking a call never needs the callee's body (`docs/design/compile-speed.md`, the standing rule): it
needs the callee's **summary**. Every run that emits code records every body it emits - not only
claimed ones - and solves the fixpoint over them; the solved facts of each function are its summary:

- `alloc` and `fail`: whether calling it can reach an allocation, or a failure entry;
- `entry`: whether its checked entry runs a refined parameter's check (the caller's obligation unless
  the call proved it, the edge kind 8 of `call_proved_out`);
- for each fact that is set, its **witness**: the callee the fact came through.

The summary travels three ways:

- **Interfaces.** Every function record carries its computed summary beside its declared claims
  (format 28): a status byte (`computed`, `assumed`, `template`, `interface-method`, or `unknown`),
  the fact bits (alloc, fail, entry, block, suspend, host, execution hazards, determinism cause)
  and the witness symbols (`alloc-via`, `fail-via`, `block-via`). The summary is inside the surface
  - so a changed fact is a changed surface and every run that read it runs again - and changing an
  exported function's inferred effect is a semver-visible API change (`grail iface diff` classes a
  widening as breaking). The interface is written in pass 1 with `unknown`/`template` placeholders
  and re-encoded once the bodies are solved (`iface_emit_facts`); a declaration with no body,
  summary, or applicable declaration claim is `unknown` and conservatively may allocate, fail,
  block, suspend, access host state and be non-deterministic. A foreign declaration's declared
  claims publish an `assumed` bound; a generic template publishes `template` (its declared bound,
  with instances solved where emitted); an interface method publishes `interface-method`.
  `--verify` compares declarations and ignores computed summary rows (a function of the bodies,
  which the source digest pins) and lifted signatures; the seal and trailer stay strict.
  `runtime.facts` keeps the old `facts` record (tag 20) with the same version number.
- **`runtime.facts`.** The runtime has no interface (every run knows its declarations), so the run that
  emits its bodies writes its summary beside the interfaces; every run that reads interfaces there
  reads it first. In a module's own run, `rt_push` allocates and `rt_abort` fails because the
  runtime's run said so.
- **Function units.** A unit carries its body's record - own facts, entry, call count and edges, with
  positions relative to the `fn` token - and a replay puts it back; the fixpoint runs per run over
  replayed and fresh edges alike, so a unit never carries a solved fact that could be stale. The claim
  is not in the unit: it is read from the declaration as this run parses it.

A row's facts install as the callee's own facts and its witness as the next link, so a refusal in
module A names the chain through B and the runtime exactly as a whole-program build does:
`loud -> push_one -> grow -> rt_push -> rt_push_slow -> rt_grow` (`tools/test-cli.mjs` holds the two equal).

Modules build in dependency order (a `use` cycle is refused by the per-module driver), so every
summary a run reads exists before it starts; recursion inside a run is the fixpoint's.

### The `dyn` drop

Dropping a `dyn I` value runs the drop of whichever implementation it holds. When `I` is private to
the module that drops it, every implementation and every box site is in that module, so the drop
resolves to their helpers (*Drop glue*). When `I` is public, an implementation in a module this run
cannot see may be the one dropped, so the drop is an unknown edge: a claim over it is refused,
naming the reason - "the drop of a `dyn I` value, whose implementations this module cannot see". The
answer is the same in every build shape. To claim such code, put the claim where the implementations
are known: on the implementing types' `Drop` (each proved in its own module), or on a function in the
module that declares `I` privately and does the drop.

### Follow-up: closure-parametric summaries

A closure call is an unknown edge, so `vecs::map`, `split` with a callback and every adapter that
takes one cannot carry a claim today. A summary that says "allocates if parameter *k*'s callee does"
would let an instantiation be checked against the closure literal passed there - its own summary -
instead of assuming the worst. The place for it is the closure-bounds work's region machinery
(`docs/design/closure-bounds.md`), which already tracks what a closure value carries; it is not needed
for per-module proofs and is not built.

## Blocking

`$no_block` claims that a function and everything it calls makes no blocking call, so a
frame-critical loop can be proved free of stalls as `$no_alloc` proves it free of allocation. It is a
third bit beside `alloc` and `panic`, carried the same way: own fact, solved fact and witness per
record, the claim in the interface's `effects` row (its fourth number), `block` and `block-via` in
the `facts` record, and the own fact in a function unit.

The roots are where a thread or task waits for something outside it (`fx_is_block_root`): the one
park every lock, channel, condition and join funnels into (`rt_park_until`), the waits on another
thread or job (`rt_thread_join`, `rt_task_wait`, `rt_job_park`, `rt_suspend`), the sleeps, and the
calls that do file, pipe or socket I/O (`rt_read_now`, `rt_write_now`, `rt_write_all`, `rt_wait_fd_until`,
`rt_os_poll_fd`, the host open, close, sync, directory, connect and listen calls). This includes
filesystem lookups and changes (`exists`, `stat`, `rename`, `chmod`, `symlink`), `flock` (the
operation word may request a blocking lock), polling with `ready` (the timeout may be nonzero),
spawning a process and waiting for it. These can wait
in the kernel without ever calling the scheduler. A C function that is not declared
`extern "C" nonblocking` blocks; `blocking` and unmarked count alike. A non-parking operation -
`try_lock`, `try_acquire`, an atomic - is not a root, and neither is anything reached only through
an indirect call, which is unknown and so assumed to block, as it is assumed to allocate and fail.

Not roots: the allocator's lock, a CAS spin that never parks - so `$no_block` does not imply
`$no_alloc`, and a contended allocator can still spin; a futex wake, `sched_yield`, the clock, and
mmap/munmap.

**The failure path does not propagate `block`.** A call into a failure entry (`rt_fail`, `rt_abort`,
`rt_trap`, `rt_refine`, `rt_abort_park`, `rt_abort_final`) carries `panic` but never
`block`. A failure ends the frame the claim is about: the report written and the thread parked after
it are past the guarantee, so there is no later stall to protect. `$no_alloc` decides the other way
because an allocation on the failure path happens while the program can still observe it (the
report text is built before anything ends); blocking after the failure is irrelevant to what
`$no_block` promises. Without this rule every function that indexes would block.

## Foreign declarations

A foreign declaration may carry the claims (`$no_alloc $no_panic $no_block extern "C" fn f(..);`).
They are the one place a claim is trusted rather than proved: there is no body to prove it against.
`fx_solve` seeds the C symbol's record from them, as it seeds an imported function's from its
interface row, so an edge to the symbol resolves to that record and takes its claimed facts; an
unclaimed C symbol has no record and stays an unknown edge. `$no_block` makes the call bare (the
`nonblocking` edge bit 64 is set too), and a `nonblocking` edge keeps its bit when the symbol has a
record. `$deterministic` exempts the call from the determinism refusal: the foreign call itself is
not counted as an unsafe operation (`unsafe_used`), and the edge is not a foreign cause. The
foreign-call marker's return (`rt_foreign_return`) is audited: it allocates nothing, its checks are
not a failure of the caller, and it is a deterministic value operation.

### Audited runtime entries

An edge to an audited runtime entry does not pass the callee's failure on (edge kind 16): its own
checks cannot fail for any call the compiler emits. The list (`fx_free_runtime`): `rt_free`,
`rt_drop_seq` and `rt_view_free` (only heap corruption stops them), `rt_seq_static` (classifies a
non-null sequence header without reading a slab neighbour), `rt_foreign_return` (the
foreign-call marker's return, bookkeeping on the runtime's own words), `rt_load_sized` and
`rt_store_sized` (a C field's bytes at widths 1, 2, 4 and 8), and the software float helpers
(`fx_float_runtime`: `rt_f64_op`, `rt_f64_cmp`, `rt_f32_op`, `rt_f32_from_bits`, `rt_f32_round`,
`rt_f64_trunc`, `rt_f64_floor`, `rt_f64_ceil`, `rt_f64_round`), whose shift amounts are bounded by
the exponent cases before them and whose operator dispatch fails only on a code the compiler never
passes. A backend that leaves floats and narrow fields to these helpers (the LLVM lowering, which
replaces most of them with instructions again) proves `$no_panic` exactly as the native one does.
Converting a float to an integer (`rt_int_from_f64`) is not audited: it fails on a value out of
range.

The determinism refusal for unsafe code moved from the `unsafe` block to the unsafe operations in it
(each gate that requires an `unsafe` block calls `unsafe_used`), so a block that only calls C
functions claimed `$deterministic` keeps the proof.

The claims are recorded in the declaration's interface row like any function's, shown `assumed` by
`grail iface dump`; the module's unsafe surface lists an `assumed` site per claiming declaration.
Declarations of one symbol must claim alike (`ffi_prototype`).

## Interface files

An `effects` row records declarations - the upper-bound promise - and the `computed` row beside it
records the facts. For instance a plain `pub fn size() -> u64 { 1 }` and a function that grows a
vector can both have `effects 0 0 0 0` in `grail iface dump`; their `computed` rows differ (alloc
clear for `size`, set for the grower). A caller claiming `$no_alloc` can use `size` without
demanding an annotation. If `size` or a destructor it runs starts to allocate, the interface's
computed row changes, the surface digest changes, dependents are rechecked, and the report or
`grail iface diff` shows the widened fact. There is no promise to preserve unless the exported
function declares it.

The execution byte distinguishes a possible check failure from an explicit panic. The latter
bit (128) propagates over same-stack call edges even if no owner is live in the callee. If a
caller holds a linear value across that edge, the solver records explicit abandonment (64)
as well as possible abandonment (32). It never combines independent paths by testing two
unrelated facts at the function level. Launching a nested worker starts a new stack.

The format (28) records the primitive effect facts (`alloc`, `panic`, `block`, `suspend`, `host`,
determinism hazards) and the cap lattice over them: `$no_alloc`, `$no_panic`, `$no_block`,
`$no_suspend`, `$no_host` exclude their named fact; `$deterministic` excludes non-replayable state
and unclaimed foreign/indirect calls; `$pure` is `$deterministic` ∧ `$no_block` ∧ `$no_suspend` ∧
`$no_host` plus its signature restrictions. The caps are promises a reader can check against the
published facts; a declaration whose facts exceed its own promise is refused when the interface is
read. `docs/reference.md §8` holds the table.

Write the attribute on an exported definition to make it a compatibility obligation.
A generic declaration carries it to each emitted instance. If both the client and the
instantiated provider promise `$no_alloc`, `$no_panic` or `$no_block`, the compiler
follows the failure witness to a broken promise, points at the producer and includes
the client chain in the diagnostic. A cached instance can point into the named template
in `provider.iface`; an explicit interface build can point into the source. A separate
compilation that fails in the producer alone has no client chain to show. Summary-only
records do not manufacture source locations.

`tools/interface-test.mjs` checks zero and nonzero claim bits independently of facts and
refuses a changed claim on verification. `tools/test-cli.mjs` edits the destructor of a type
passed to a generic wrapper and checks the client before and after reverting the edit.
`--interface` still requires sources; a saved interface with a mismatched source digest
is stale even if the edit leaves all effects unchanged.

### Finding inferred dependencies

Use `grail check --report effects` before publishing or upgrading a dependency. A line like

```text
  $no_alloc: api::downstream -> helper::relay -> numbers::wrap<u64> (inferred, not declared)
```

means `downstream`'s promise holds **now**, not that `numbers` promises to keep `wrap`
allocation-free. Ask the provider to declare it if that property is part of its API, or
keep checking the client when upgrading. A declaration on `wrap` is enough; it need not
also annotate private helpers. Each effect is separate: `$no_alloc` does not promise
`$no_block`.

- With a project, start at published declarations in the root package and follow local
  calls, including drops, to the first other package. With a standalone file, start at
  non-standard-library `pub` declarations and use **module** boundaries instead.
  The report groups repeated uses of a dependency by effect and callee, showing an
  example path and the number of distinct calling roots when there is more than one.
- The report has two sections: the declared-promise dependency section above, and a
  `published summaries` section listing every published declaration's computed effects
  and status read from its interface row (`--report effects:declared` prints only the
  first section). `--json` emits the same data as records
  `{root, effect, declared, status, path, callers}`. An interface row with no local
  body is reported by its published facts and status (`unknown`, `template`, `assumed`,
  `interface-method`) rather than omitted.
- On a program with no `pub` API (or declared-effect functions in `main`), `grail check --report effects FILE` includes all owned declared-effect functions automatically.
- Narrow it with `grail check --report effects:api::downstream` (also accepts a private
  declaration or an emitted instance such as `'effects:api::relay<u64>'`). Bare names use
  the entry module. For a library, use `--no-entry` and qualify the selector.
- `effects:api::relay` with no type arguments queries a generic **contract**, even if
  there are no callers. Each JSON row for that query includes `callables` (direct
  callback parameter names and checked types) and `instances` (available selectors).
  Read `declared` for a `template` row: an unpromised cap is unknown, not a measured
  allocation, wait or failure. `Fn<no_block, drop(no_alloc)>` bounds blocking on
  invocation and allocation on discard, not vice versa. A bare `F: Fn(...)` can
  leave either check to specialization. The **function's** promises still have to
  hold in each instance; there is no blanket requirement to bound an unused callback.
- `effects:api::relay<u64>` asks only about that emitted body and its dependencies.
  The computed row does not change the template's interface. A different argument's
  destructor, for example, can allocate even when the `u64` version does not. A
  selector for an absent or ambiguous instance is an error, not a wildcard.
- This is a human-readable report, not an additional proof or a reason to reject a build.
  `--report effects` also works beside `--cache`, split builds, `--interface` and `--json`;
  it shows named Grail callees and published interface rows, not all possible
  specializations or loop bounds. It traces the six checked effect caps, including the
  corresponding components of `$pure`, not signature restrictions or refinement proofs.
  `grail iface diff OLD.iface NEW.iface [--json]` compares two interfaces' declarations,
  promised caps and computed rows, exiting nonzero on a breaking change.

## `$bounded(n)`

`$bounded(n)` is proved syntactically: `while i < K` (or `<=`, or with the bound on the left), where
`i` is an unsigned counter the body changes only by a positive constant step, and `K` is a constant
or a refined parameter's bound with `K <= n`. A `for i in a..b` with constant ends needs `b - a <= n`.
Anything else is refused, and the refusal names what is missing.

## Limits

- **A `dyn` value of a public interface** keeps an honest unknown: an implementation from another
  module may be the one dropped (*The `dyn` drop*).
- **Calls through function values and erased closures** are unknown edges except for what the
  callable type's invocation bound (`Fn<no_alloc, ..>`, `fn<no_alloc>(..)`) excludes. Claims add
  that bound to the function's callable parameters. A concrete closure or a function named where a
  bounded type is expected records an edge to its body, checked after solving (`E6150`).
- **Calling `FnOnce` consumes it.** The invocation bound covers both the body and destruction
  of captures that can remain when it returns. `FnOnce<no_block>() -> Slow` can return its
  captured `Slow` even if `Slow.drop` blocks: the caller owns it now. Reading `s.n` and leaving
  `s` in the environment instead is not a nonblocking invocation. A move on only one path is
  not enough. A reusable `Fn` or `FnMut` converted to `FnOnce` leaves all captures behind;
  once erased, it needs an explicit cleanup proof for the requested invocation effects.
  Invoking a reusable callback *as reusable* does not consume it.
- **A closure's environment drop** is followed to the environment's helper when the closure's type
  is concrete. An erased owned callable is an unknown edge except for what its type's cleanup bound
  `drop(no_alloc, no_panic, no_block, deterministic)` excludes. A function's claims add that bound
  to its erased callable parameters. Converting a concrete closure to a bounded type records an edge
  to its environment's helper, checked after solving (`E6122`). This is a separate obligation:
  disposing of an uncalled `FnOnce` drops the whole environment. A caller that may skip
  invocation cannot use an invocation bound as evidence about that path.
- **A `drop` of a `dyn` value is an over-approximation** over the interface's recorded vtables, so a
  `$no_alloc` function that drops a `dyn I` is refused when *any* implementation's `Drop` allocates,
  even if the value that flows there is one that does not.
- **A never-called specialisation** is not emitted. The definition check above catches independent
  violations; it cannot answer questions about a particular instance that does not exist.
- Recording happens per emitted body, so a body recompiled after a literal-hint retry drops the edges
  of the discarded attempt with its bytes.
