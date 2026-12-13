# Share suspension machinery, not one universal handler

**Decision: keep dedicated semantics.** Keep `Result`/`Option`, structural `next`, explicit
allocator and OS grants, and checked effect bounds. Add a common *compiler-owned*, typed,
one-shot suspend/resume/destroy path for scoped async and generators. Don't add general
user-defined handlers (retain [P09](../../../../docs/design/decisions.md)). Use evidence
passing where it buys something: shared generic code over a policy, not a new ambient
way to obtain permissions. No wave-1 decision needs reversing.

The case **for** handlers is good: known handlers can erase completely here, even an open
tail handler needs no continuation allocation, and a client can replace a clock deep inside
an algorithm without threading a value through each call. The reason against a universal
core is what it **doesn't** replace. Error values can outlive the handler. Suspending code
must retain loans and cleanup. Answering a request doesn't license an OS action or prove
replay. The best closed lowering in the experiment *recovers* dedicated operations; the
shared version adds dispatch but removes none of these checks.

## Reproduce

From repo root, Linux x86-64, Python 3 stdlib. Optional `rustc` (tested 1.98.0; SKIP if
absent). Only the Python model executes. No linked Grail/Rust program, even for controls.

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/core/run.py
```

```text
0.6.0: ? + discard, next, grant, no_block/yield_now pass; sleep, clock and 4 new forms refused
DEFECT: 4/4 loud drops rejected directly, 4/4 accepted via owned Fn; x86 slot chains present
Rust: Send future with live ticket: Arc accepted, Rc rejected
IR dedicated=closed/open/slots/saves: arena:4/7/3/0 parse:4/5/1/0 pair:6/8/1/2 load:7/11/3/1
33 traces match; 0 tail frames; missing/spurious ? and double take refused
64 budgets: 27 safe; false accepts if masking all facts: 37; omitting cleanup: 9
```

## 0.6.0 inventory and a missed cleanup edge

`check --no-cache --overflow=checked` accepts propagation of `Bad!u64` and a caller
discarding the result (known [A6](../semantics/)), `for` over a `next(&mut self) -> u64?`
record, and `can_read()` through `&authority::Authority`. It refuses `host::now_ns()`
under `@deterministic`, `host::sleep_ms(1)` under `@no_block`, but accepts
`host::yield_now()` under `@no_block`. Thus **do not use that claim as no-suspend**;
this is not by itself a bug. `@no_suspend`, `async fn`, `yield 1;` and `effect Ask { … }`
are rejected spellings. These are surface checks, not evidence against green tasks or
library encodings. See [concurrency](../../../../book/chapters/concurrency.md),
[iteration](../../../../book/chapters/iteration.md) and [authority](../../../../docs/authority.md).

**New defect: dropping an uncalled owned closure can violate a checked claim.** Save
this exact example as `p.grl` in a scratch directory; with the same environment,
`"$GRAIL" check --no-cache --overflow=checked p.grl` returns 0. Do not run it.

```grl
use host;
struct Token { x: u64 }
impl Drop for Token { fn drop(&mut self) { host::sleep_ms(self.x); } }
@no_block
fn sink(f: Fn() -> u64) -> u64 { return 0; }
fn main() -> u64 { t := Token { x: 1 }; return sink(|| t.x); }
```

Change `Fn() -> u64` to `Token` **and** `|| t.x` to `t`: exit 1, witness
`sink -> .P… -> drop -> f_host_sleep_ms -> rt_sleep_for`. Same matrix, each 0 vs 1,
when replacing claim and method body together:

| Claim | `drop` body | direct witness after `drop` |
|---|---|---|
| `@no_alloc` | `mut b := u64[]; b.push(self.x);` | `rt_new -> rt_alloc` |
| `@no_panic` | `assert(self.x == 0);` | `rt_abort` |
| `@deterministic` | `println(self.x);` | `rt_print_number` |

`"$GRAIL" --target x86_64 --overflow=checked p.s p.grl` shows `main` installing a
capture destructor, `sink` calling a drop helper, that helper calling slot +8, and
the installed helper reaching `Token::drop` through the box glue. The script matches
symbols along this chain (assert selects `rt_trap` in this output). Constructing the box
in `main` is **not** the violation. In [native.grl](../../../../compiler/native.grl),
`kind == 20` dispatches via `call_dispatch_out`, which counts the call but doesn't
connect caller to targets. Recording the targets elsewhere doesn't propagate their
facts. This is the [documented slot limitation](../../../../docs/design/effects.md)
turned into a false proof, not evidence of memory corruption.

**Fix before relying on claims:** treat unresolved environment destruction as unknown,
then carry and validate the separate [cleanup bound D](../effects/) through conversion,
aggregate glue and interfaces. All four captured cases must flip; keep refusing the
direct cases. Eventually accept an uncalled loud callback with **proved quiet cleanup**.
Run these cold, imported and after a capture-only edit; this study probes uncached only.

## The serious alternatives

* **D, Rust-like**: tagged return and `?`, explicit grant and storage parameters,
  `Iterator::next`, and a stackless [Future](https://doc.rust-lang.org/std/future/trait.Future.html)
  with a destroy path. Keep Grail's stronger must-handle, not Rust's warning. A
  suspended future isn't just its result: `rustc --emit=metadata` accepts a `Send`
  `load` holding `Arc<u64>` through `.await?` and refuses the `Rc<u64>` substitution
  though the signatures and effects of `read` and `wait` didn't change. This checks
  transfer, not performance or Rust generator syntax.
* **H, typed requests with one-shot handlers**: borrow inferred effect rows and
  evidence passing from [Koka](https://koka-lang.github.io/koka/doc/book.html)
  (Xie & Leijen, *Generalized Evidence Passing for Effect Handlers*); pass a lexical
  slot for each required operation rather than search the stack. As in
  [Effekt](https://effekt-lang.org/), distinguish a required capability from a
  value a block can capture. An instance such as `read@assets` must not be confused
  with `read@logs` at identical types. Take the resume-at-most-once constraint
  from [OCaml 5](https://ocaml.org/manual/5.3/effects.html), **not** its lack of
  static effect tracking or a reliance on runtime checks. Require linear disposition
  (resume once **or** destroy once), scoped deep handling (resume reinstalls the same
  evidence), no copying. This hybrid is a candidate for Grail, not a claim about
  any one implementation. A segmented stack instead of a state machine would also
  allow suspension across unknown-depth calls but needs stack ownership, precise
  cleanup of every abandoned frame and a foreign-frame barrier.

### Four programs, one small lowering

Pseudocode; one implicit owned guard witnesses exit in each. `U = u64`,
`R = Result<U,U>`. `read` requests a ticket under a grant; actual completion is
`wait`. `pair` exposes two items and a final value (a plain iterator can ignore the
final value). `arena` models one capacity check, not a real allocator.

```text
D                                                     H: same body with requests; public row
arena(clock, arena) -> R { Ok(arena.reserve(clock())?) }    { Clock, Reserve, Fail }
parse(c) -> R { Ok(digit(c)? + 1) }                        { Fail }
gen pair(x) { yield x; x += 1; yield x; return x }          { Yield }
async load(grant, key) -> R {                               { Read, Wait, Fail }
    t := grant.read(key)?; Ok(t ^ wait(t).await?)
}
```

H's inner success type is `U`; the enclosing `run` reifies failure into `R`.
`?` still tests a **tag**; only `Err` requests abortive `Fail`, never an arbitrary
resumption with a substitute success. `run` here constructs `Err` on failure and
`Ok` on normal completion. E.g. the open `load` takes evidence `e`:

```text
switch e.read(key) { Err(b) => exit_via(e.fail,b), Ok(t) => ... }
frame = {pc:after, t}; transfer e.wait(t, move frame)
after(move frame, reply):
    switch reply { Err(b) => exit_via(e.fail,b), Ok(x) => finish(Ok(frame.t ^ x)) }
destroy(move frame): after_quiescence { cleanup_live(frame) }
```

`exit_via` uses a pure error constructor here; cleanup runs before the driver sees
an outcome. For a tail request, `Clock(_,k) => resume(k,tick)` becomes an ordinary
return of `tick` from the evidence function; the caller just continues. This needs
a **checked mode**: no access to `k` except one final resume on every returning
path, no surrounding pending cleanup after resume, no suspension in the clause.
One-shot alone is insufficient: storing `k` to call once tomorrow still needs
storage. An unknown mode cannot use the tail ABI.

`run.py` type-checks the U/R chain, assigns dense slots by first use, emits and
interprets straight-line instructions. Each operation (including `?`), `save` and
final return counts one. D names primitives directly. H-closed erases known evidence
to those primitives **by construction**; H-open adds a slot load at each request
site, even before testing the tag here. This is a specific ABI, not a lower bound.

| body | D = H-closed ops | H-open ops | distinct evidence slots | save sites |
|---|---:|---:|---:|---:|
| arena | 4 | 7 | 3 | 0 |
| parse | 4 | 5 | 1 | 0 |
| pair | 6 | 8 | 1 | 2 |
| load | 7 | 11 | 3 | 1 |

Total 21 vs 31 **model** ops, not CPU instructions. Hoist/reuse slots, sink Fail
loads into error arms, or fix Fail to local return and the gap shrinks; dynamically
erased policy arguments in D can pay the same indirect calls. No heap primitive is
required for control: borrow the table, keep it live at the driver, return directly
for tail and failure. At most one reusable continuation frame per activation here
(PC + one live word, not counting driver, evidence, guard or drop flags); `pair`
saves twice, not two boxes. Escaping futures would have to carry retained evidence
and may require owned storage. This says nothing about allocations **by** a clause,
Python objects, or Grail's current [task stacks](../../../../docs/design/scheduler.md).

11 hand-specified outcomes × 3 translations: reserve success/full, digit valid/invalid,
two yields and cancellation at either, denied grant **without waiting**, completed,
failed or cancelled wait. Check events, result, frame use and one common cleanup
marker. Double consumption fails in the interpreter; missing/spurious `?` fails at
lowering. No proof of linearity or real scheduling: the driver resumes synchronously
or destroys at a nominated transfer, assuming work has stopped.

## Proposed contract and costs

1. **Two kinds of information.** A request is something a handler can answer. A
   *fact* is what the implementation can do, including destruction. For H, remove
   only the answered instance from the request row; union in the clause's requests,
   invocation facts and effects of every actual cleanup, including cancellation.
   The outer budget must include those facts. A handler using `now_ns` is still
   nondeterministic. A replay value and a preallocated bump region need imply neither
   clock access nor heap growth. In `bounds()` vary clock (recorded/live), reserve
   (bump/growing), owned handler drop (quiet/blocking) against every budget over
   those three bits. Of 8 × 8 cases, 27 safe; treating a closed row as quiet would
   falsely accept 37, charging invocation alone 9. These are combinations, not rates
   or bugs attributed to Koka. This also explains why D needs checked summaries.
2. **D's public API.** Publish invocation and cleanup upper bounds with distinct
   `suspend`, `block`, `allocate`, `trap` and replay exclusions (host inputs,
   uncontrolled shared state, etc.); missing = top. Preserve the existing conservative
   replay contract, not a claim of termination or purity. Add `@no_suspend`, separate
   from `@no_block`. Infer private summaries; permit named callback-bound dependencies.
   Keep `unsafe fn` and inner `unsafe` blocks orthogonal. A checked error is a value,
   not a trap. Catching an operation must never turn overflow into a recoverable
   policy; arithmetic remains checked in every profile. Preserve tagged `?`/`??`/
   `expect`, including `Option`, and track unhandled Results through moves and into
   suspended state. A cancel path can't silently discard a pending Result: require
   an explicit disposition or reject the suspension.
3. **Suspension.** Use internal `step(frame, input) -> Done | Pending | Item` with
   unique frame ownership, typed reply and private resumption PC. A lowered `await`
   or generator `yield` splits the CFG, not every effectful call. Never re-evaluate
   earlier operands: spill the live place/loan and already evaluated indices in order
   or reject if storage won't remain valid. On resume invalidate facts about possibly
   changed memory. Keep `next` as a pull protocol, including early break and reborrow;
   use scoped callbacks or the [lending](../lending/) rule for a borrowed item, never
   advance while its loan is live. Don't require new frames for ranges or ordinary
   `next`. Keep green tasks for unknown-depth direct-style waits; an implicit park
   inside one is still a suspension fact. Don't promise a stackless rewrite through
   arbitrary recursion or an unmarked ABI.

**Annotation burden.** Counting explicit policy parameters in D's sketches gives
2/0/0/1, plus `gen`/`async` on the last two and three fallible returns. H has
3/1/1/3 public request labels (8 occurrences; 6 different operations), no policy
parameters in the body, but somebody supplies handlers and describes their capture
and control modes. Both versions show four `?` sites for review. H could infer all
private rows: in a chain of ten private forwarders for `arena`, D threads two extra
arguments per edge (or one context), H can thread zero **written** arguments. This
is H's strongest advantage. Conversely changing a helper to suspend must be visible
in both interfaces; emit a change record from the checked signature and include
bounds, captures and mode in cache identity. Show a call/drop witness to humans
and tools. Don't silently grant capabilities by import or hidden default.

**Compile costs.** In this straight-line fragment both passes visit 14 source ops;
H adds 10 row insert/lookups (8 distinct per-body entries in total). `lower` uses
fixed modes and one instance per label, expected O(n) with hashing. In D the
additional proof work over current summaries is more bits and edges: with finite
facts, a worklist propagates each newly set bit over each edge at most once. Both
pay suspension liveness, resume/destroy CFG edges and transfer checks. Full H also
needs row variables/substitution and subtraction, fresh instance scopes, evidence
layout across modules, clause answer types and an all-path linear-use proof for
user code. A fixed mask cannot implement those rules. No asymptotic claim about
that solver. Bound local loan analysis with deterministic work counters, fail closed
and report the exhausted obligation; no inference from imported bodies. Specialize
only for measured code quality, not to prove effects.

## Integration gates

* **Closures/generics:** preserve callable-local lifetime binders, `Send/Share/Owned`,
  safety, invocation and cleanup facts through erasure. Check retained handlers as
  captures too. An open callback can suspend unless its bound says otherwise.
* **Concurrency, async and memory model:** move between workers only with `Send`
  live state and `Share` shared roots; pin address-sensitive frames and forbid
  migration with thread-affine state. Scope-borrowed frames must finish in scope;
  detached work requires ownership. Resume and cancel race for one owner; require
  release publication, acquire takeover, and no stale wakeup after frame reuse.
  This doesn't make shared writes deterministic.
* **Drop and FFI:** cancellation requests aren't acknowledgments. Keep a scope
  registry until **every** outstanding user releases the loan (see
  [cleanup06](../../cleanup06/)); only then destroy remaining live values once in
  established order. Keep potentially suspending joins outside drop glue. Preserve
  [normal error cleanup](../../propagate33/), not unwinding on task traps. No capture,
  unwind or resumption across a foreign frame; finish or translate to an explicit
  status/owned callback at the boundary.
* **Authority and allocation:** require an actual grant at the primitive. Inject a
  fake reader without granting OS access. Today `host` remains ambient; a restricted
  boundary must also exclude bypass via host, unknown code and FFI. Preserve arena
  identity, deallocation policy and lifetime on escape; charge real growth and
  closure/frame boxing even through a handler. `no_alloc` is not a stack-size bound.
* **CPU/GPU:** keep direct CPU loops, validate optimizer facts after resumption. For
  future device lowering require closed, inlineable policies, no suspension, OS or
  arbitrary evidence dispatch, explicit buffers and a defined checked-failure path;
  retain offline HLSL/DXC and [per-target layout checks](../gpu/). A CPU proof does
  not measure divergent lanes, occupancy or device ABI.

## What would change the decision?

Prototype H against D on a real parser, a cancellable streaming reader and a replayable
frame loop with swappable scratch storage. Reopen if it removes material forwarding or
adapter code **without** hiding contract changes, passes imported/warm negative tests
(including the defect above, cancel vs wake, grant shadowing and loans across yield),
and matches D on cold and edit builds, code size, peak live storage and throughput
within measurement noise. Verify zero continuation allocations for tail sites and no
indirect calls in device loops in generated code. Conversely a required capture on a
proved tail path refutes that lowering; any double destruction or accepted stale loan
blocks the shared suspend proposal too.

Limits: four fixed programs, not arbitrary nested handlers, stacked prompts,
open-row inference, multi-shot control, foreign callbacks, scheduler progress or an
implementation of cancellation. No timings, GPU runs, allocation profiler or end-to-end
soundness proof. Diagnostic, assembly or Rust version changes may also fail this runner.
