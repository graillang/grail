# Closures: borrow by default, own explicitly, consume at most once

**Recommend** a concrete affine environment per literal, separate from its call permission.
Infer shared or exclusive *place* loans; spell snapshot and ownership transfers. Add `FnOnce`.
Make a callback parameter non-escaping by contract, even when generic; require a retention
contract to keep it. Keep both specialized and shared code. Return a single concrete environment
inline behind an opaque type; make owning erasure an explicit allocation decision. No wave-1
reversal. **Fix the two checker failures below now**, independently of these changes.

Why: even reading one field can cost the entire owner in 0.6.0. And it is *returning an erased
closure*, not capturing a number or passing a callback, that led to a heap request in this test.
A choice between “all generics” and “all boxes” would miss the existing cheap middle.

## Reproduce

From the repository root (these are also the defaults):

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/closures/run.py
```

Python 3 stdlib, temporary directories. `rustc`, C++14 `c++` and Valgrind/Callgrind are optional
(SKIP separately). No negative input executed. A changed diagnostic, control, checksum, dispatch
shape, box site, allocation delta (with Callgrind) or specialization count fails the run. Times
and file sizes are observations, not thresholds. About 11 s here.

## 0.6.0 results

Seven executable controls, one aggregate check, 17 negative checks (including two compiler bugs).
[run.py](run.py) `probe()` contains the complete inputs. Expectations come from the
[book](../../../../book/chapters/closures.md), not the heap-only v1 design. See also
[closure bounds §6](../../../../docs/design/closure-bounds.md) and the later
[direct-call and frame work](../../../../docs/design/dyn-and-callable-bounds.md).

| Question | Observed |
|---|---|
| Whose state? | `mut n:=1` captured and incremented twice prints `2 3`, outer `1`. Through a captured `&mut x`, first increment prints `2`, outer `2` after scope. An intervening write conflicts (E0008). |
| What moves? | A vector length reader runs twice, but later reading the source fails E0006. Capturing `v.a.len()` also loses disjoint `v.b` (two vector fields). Returning the captured vector **even once** fails E0007; `FnOnce` is unknown. |
| Exclusive calls? | A writer cannot satisfy `Fn`. A by-value `FnMut` parameter needs a mutable local to call it. Reading through a captured exclusive reference does not satisfy `Share`. |
| Escape? | Returning a bare `Fn` parameter directly or inside another closure fails E0010, storing via a vector parameter fails too. `Fn<Owned>` refuses a local loan. `make<a>(&a u64) -> Fn<a>() -> u64` works. Passing a reader through `save<F: Fn()->u64>(f:F)->F` does not free its loan for assignment (E0008). Not evidence against [A1](../escape/): that concerns **input** binders, not this zero-argument environment. |
| Loop and recursion? | Push `|| i` for `i` in `3`, invoke after the loop: `0 1 2`. A local function with explicit result calling itself down to captured `k` prints `7`; adding `k+=1` is refused. |

**Book discrepancy.** `grail check` accepts `struct W<a>{p:&a u64} fn main(){x:=4;w:=W{p:&x};f:=|| {w.p.*};println(f());}`
despite “A struct or enum that merely holds a borrow is not captured”. Returning such a reader of
a local is correctly refused. Keep this safe acceptance and update the book; not a safety finding.

### Exact repros (check only)

With the same three environment variables exported, in an empty temporary directory:

```sh
echo 'fn main(){x:=1; p:=&x; f:=|| p.*; println(f());}' > range.grl
"$GRAIL" check range.grl
echo 'fn main(){mut n:=1; mut f:=|| {n+=1;n}; println(f()); println(f()); println(n);}' > infer.grl
"$GRAIL" check infer.grl
```

1. Internal `error: range 31..30 out of bounds`, stack `f_native_fn_closure_key` ←
   `f_native_emit_closures`. `|| {p.*}` succeeds (`1`). In `compiler/lexer.grl` `postfix_deref`
   moves the star token before the operand but keeps its byte position. `emit_closures` in
   `compiler/native.grl` takes the first token's start and last token's end for an expression;
   `fn_closure_key` slices that reversed span. Preserve the full original expression span before
   rewriting, or hash canonical tokens with dependencies. Don't just swap endpoints: that would
   miss the operand. Keep positions out of semantic identity (A8).
2. E0005 `assignment requires mut`, even claims `n` declared without `mut`. Inserting `-> u64`
   after `||` gives `2 3 1`. `isolated_body_type` binds would-be captures with `mutable=0`
   (`compiler/native.grl:55365`); do result inference with the same access analysis as explicit
   typing. In both fixes flip the negative to acceptance, compare against the control, test
   uncached, fresh and warm including an operand edit (A3). No new memory-safety failure claimed.

## Costs on the pinned compiler

Linux x86-64, Ryzen 9 7900X, `--release --overflow=checked --emit-ir` (avoid A10). Feed the last
result into the next call: `x=(x ^ (x >> 13)).wrap_mul(k)`, seed 7, one captured `k=1000003`.
Check every result against Python modulo 2⁶⁴. One warm round then medians of six rotations of
one million steps each, clock outside each loop. Separate small runs of the **same binary**:
Callgrind calls to `rt_alloc_unlocked` minus the plain process, one thread, one short selector
argument, identical output. This counts Grail heap requests on this path, not OS allocations.

| Form | ns/step | extra requests / 257 steps |
|---|---:|---:|
| plain expression | 0.98 | 0 |
| local captured literal | 0.98 | 0 |
| special: `F: Fn` fold | 0.98 | 0 |
| erased: `f: Fn` fold | 0.97 | 0 |
| returned: `make(k) -> Fn` once outside loop | 1.17 | 1 |
| fresh: same factory inside loop | 3.56 | 257 |

The emitted pre-LLVM-optimization IR has a direct closure call in `special`, indirect in `erased`
and `rt_flat_box(...,24,...)` only in `make` among the main module functions (code, drop, one
word of data; `compiler/runtime.grl` allocates and copies). Erased dispatch need not survive
optimization. No resolvable penalty here for the call-scoped forms; returned ≈+0.19 ns/step,
fresh ≈+2.58 vs plain **including** factory, allocation and cleanup. Not isolated indirect branch
latency, nor proof of zero overhead with many targets.

Fan-out: `fold(n, |y| y+k)` with distinct literal sites, `k=3`, trip counts 1 through sites,
checked final sum. Three fresh build directories per row (stdlib caches may be warm); median
end-to-end ms including IR emission and linking. Sizes in bytes, whole `.s.ll` / whole executable.

| sites | fold contract | fold definitions in IR | IR | ELF | ms |
|---:|---|---:|---:|---:|---:|
| 1 | erased | 1 | 3269203 | 85504 | 689 |
| 1 | special | 1 | 3265510 | 85056 | 668 |
| 48 | erased | 1 | 3503456 | 99832 | 745 |
| 48 | special | 48 | 3513256 | 100472 | 804 |

The 47 extra definitions are real; only 640 extra executable bytes at 48 sites. Tiny identical
bodies are friendly to folding. Don't extrapolate the 59 ms gap or charge all of it to checking.

## Rivals and choice

* **Rust (rustc 1.98, run).** `|| s.len()` permits reuse of `String s`; `move || s.len()`
  still satisfies `Fn`. `|| {n+=1;n}` leaves outer `n=3` after two calls. `|| s` can deliver
  ownership once; repeating it fails E0382 (metadata check). `map(|i| move || i)` stores
  snapshots. Take [receiver kinds and precise paths](https://doc.rust-lang.org/reference/types/closure.html),
  not implicit capture-by-consumption or a whole-literal `move` switch. Adding a consuming use
  should not silently take an outer resource or change other captures.
* **C++14 (GCC 16.2, run).** `[n]() mutable {return ++n;}` gives 2,3 with outer 1;
  `[&n]{return ++n;}` gives 2,3 with outer 3 even through a const call operator. A moved-in
  `unique_ptr` can be moved out twice: first full, second empty, both defined. Take per-place
  control; reject unchecked reference escapes and the need to encode “already delivered” in
  every callback's payload. Don't equate const object access with shared-call permission.
* **[Swift](https://docs.swift.org/swift-book/documentation/the-swift-programming-language/closures/#Escaping-Closures)
  (paper comparison).** `func apply(_ f: () -> Int) -> Int { f() }` needs no escape annotation;
  `func keep(_ f: @escaping () -> Int) -> () -> Int { f }` does. Two escaping increments
  of the same local `var n` can share the variable; `[n] in n` snapshots. Adopt the signature
  distinction, not implicit shared mutable storage or reliance on ARC to extend local lifetime.
* **Hylo-inspired projection alternative** ([rule 10 and implementation limits](../../../../docs/design/memory-model-competition.md),
  not run). For `p = inout pair.left; save(reader_of(p)); use(pair.left)` a retained mutable
  projection must exclude the last access while live, transitively through `save`. A strictly
  call-only projection subset would simplify checking but lose a returned borrowed reader.
  Keep the transitive rule and require named regions across storage interfaces. Not a claim that
  current Hylo supports arbitrary heap capture.

## Proposed contract (illustrative syntax, not implemented)

```text
read := || v.a.len()                  // shared loan of v.a; v.b stays usable
mut bump := || { n += 1; n }          // exclusive loan of n; affects the caller
mut private := [copy m] || { m += 1; m }  // snapshot; does not change outer m
len := [move bytes] || bytes.len()    // owned, repeatable Fn
take := [move job] || job             // FnOnce; take(); take() is a move error
for i in 3 { table.push(box([copy i] || i)) }
fn apply(f: FnMut(u64)->u64, x:u64)->u64 { f(x) }
fn read_later<a>(x:&a u64)->impl Fn<a>()->u64 { [copy x] || x.* }
fn queue(f: keep Box<FnOnce<Send,Owned>()->unit>)
```

1. **Capture formation.** Use binding IDs and typed operations, not token searches. Default
   `&place` for reads (even numbers), `&mut place` for writes, mutable calls or exclusive
   reborrows. A non-Copy move out requires `[move place]`, not an inference escalation. `copy`
   requires `Copy`, never clone; `move` transfers even a Copy binding here. Neither extends a
   reference's lifetime. Explicit `[&p, &mut q, copy i, move work]` is exhaustive: no hidden
   captures when a list is written. Reject conflicting entries. Produce the exact list and
   receiver as a tool hint; on escape show the borrowed place, retention site and legal fixes.
   No annotations for synchronous readers/writers; one list per snapshot or transfer, plus
   `keep` and regions at storage boundaries. Extra noise in queue/loop code buys reviewable
   ownership, not measured ergonomics.
2. **Places and nested closures.** Merge inferred overlapping paths at their common ancestor
   with strongest access; split only provably disjoint fields. Never partially move a value
   with a whole-object destructor. For dynamic indexing borrow the container and capture
   index inputs separately; evaluate the subscript at invocation. For creation-time indexing
   bind an explicit temporary first. Form captures once left-to-right in list or first-use order,
   including reborrows; no implicit reevaluation. Propagate inner needs outward (constructing an
   inner `[move job]` from an outer owned field consumes the outer too). Loans travel through
   moves, erasure and aggregates until last possible use **including cleanup**. Fresh binding per
   iteration; its loan cannot cross the back edge into retained storage. Use `[copy i]` or move
   the iteration's owner. No implicit shared cell for an outer counter.
3. **Invocation.** Type the environment like an ordinary affine record. `Fn` needs `&Env`,
   `FnMut` needs `&mut Env`, `FnOnce` takes `Env`. Infer the weakest receiver sufficient on
   all paths; conservatively any move out of a non-Copy capture requires once. A mutating
   closure must restore initialized fields on every normal return; cannot move from a loan.
   `Fn` satisfies `FnMut` satisfies `FnOnce` by restricting uses; converting to once consumes
   the value on call. Once means **at most** once; dropping uncalled is legal subject to
   obligations. A scoped `FnMut` formal already has exclusive access, no redundant mutable
   local. Self recursion only for `Fn` with explicit result, by direct body call reborrowing
   the same env, never a stored self pointer. Pass mutable state explicitly; defer mutually
   recursive captures. No result pointing into a consumed env or an expiring call loan; allow
   independently named external loans. Defer lending-from-receiver calls.
4. **Retention.** Bare callback formals (including callable-bound `F`) carry a fresh scope token.
   Forward only into equally short contexts; no return, external store, detached work or
   suspension past it, including via wrappers. Shared/exclusive inputs lend; once inputs transfer
   the value but still cannot be retained. `keep F` transfers and can return the concrete `F`
   carrying all its regions; erased storage must explicitly bind the environment regions or
   demand `Owned`. Use `Owned` uniformly for **no borrowed environment**, stricter than 0.6's
   “named somewhere in the signature”. `Fn<a>` is a capture bound, not a borrow of the callee
   frame. Even a lazy iterator that hides a source must expose the corresponding origin in its
   type. A1: separate these free origins from fresh per-invocation binders, skolemize the latter
   before inference; forbid their escape into `R`, captures or writeback. Apply the same checks
   in templates, specializations and erased thunks.
5. **Representation and generics.** Capture-free thin `fn` for matching ABI; otherwise store
   concrete fields inline (register/frame, enclosing record, task or return slot), direct code
   by literal identity. `impl Fn` hides a single concrete result, **not** its layout dependency.
   Share ordinary scoped callback bodies via `(entry, env*)` pointing into caller storage;
   transfer a once payload via a take/drop thunk and initialized flag. No heap by default.
   Heterogeneous owning erasure uses explicit box (or region-owned arena with checked lifetime),
   vtable with call/drop/layout. No automatic boxing on escape. Large captures cost stack space
   and moves: report bytes and suggest borrowing/explicit placement rather than silently spill.
   Check a generic body once against its signature; specialize small hot loops with concrete
   `F`, share cold adapters or factor a common erased core. Use a deterministic IR-size budget
   for optional cloning; don't specialize to prove safety or effects. Key concrete instances
   by checked literal identity, substitutions and environment layout, not offsets or just field
   shapes. Distinct code must never alias. This is more checker work: a path trie and bottom-up
   access summary per literal, origin sets on hidden environments, receiver and partial-drop
   states; no whole-program escape analysis. Charge joins/reborrows to wave-1's local edge
   budget, reject unresolved conflicts deterministically.

## Interaction gates and falsifiers

* **Drop, allocation, failure.** Destroy still-initialized fields in reverse formation order
  on failed construction, uncalled drop, cancellation or consumption, exactly once; a moved
  result isn't dropped again. Explicit box construction is an allocation effect; expose a
  fallible `try_box` returning a must-handle `Result`. Check call and cleanup effect ceilings
  separately, absent = unknown. Never hide an existing must-handle obligation in a droppable
  callback: propagate through concrete environments and reject erasure or optional invocation
  that can discard one without a checked handling path. Propagation exits the closure by tag,
  not its creator. No implicit zero/default initialization. Arithmetic remains checked.
* **Concurrency, memory model, async.** As [review04](../../review04/) emphasizes, `Fn` does
  not prove `Share`. Infer `Send`/`Share` over actual fields and retained loans; require both
  `Fn` and `Share` for concurrent calls, `Send` plus `Owned` for detached transfer. Scoped work
  must join on every path before releasing loans. Exclusive calls cannot overlap or reenter;
  mutation under a shared capture needs synchronized interior state. Across suspension, store
  the environment in a stable task frame, retain loans through cancellation cleanup and check
  `Send` on all live state if migratable. Require a separate suspension effect; blocking isn't
  suspension. Reject unproven frame-relative pointers. Audit `noalias` and invalidate range
  facts on writes before widening acceptance; validate optimizer hints at each use.
* **FFI and interfaces.** No implicit `Fn`→C pointer. Explicit matching ABI and no captures,
  or an audited trampoline plus context with a scoped no-retention promise or owned registration
  and synchronized unregister/drop. Preserve unsafe invocation through all conversions (A2);
  explicit unsafe blocks even inside unsafe functions, no ambient permission inherited at
  literal creation. Include receiver, retention, binder structure, capabilities, effects,
  cleanup and relevant layout in checked interface/change records. Bounds may weaken guarantees,
  never invent them. Differential-test imports, cached checks and fresh checks.
* **GPU.** Keep offline HLSL. At a future kernel boundary require static specialization and
  explicit wire-schema data captures validated per target (A9); no host env pointer, dynamic
  invocation, heap, host destructor, recursion or implicit address-space conversion. Measure
  register pressure, occupancy and permutation build cost before extending. No GPU timings here.

Reject the prototype on any accepted A1/A2 regression, scope-token laundering (including nested
`keep`), repeat take, double cleanup or lost obligation; also require disjoint-field reuse,
returned named loans, snapshot loop and read-only recursion to work. Demand zero environment
allocations for scoped callbacks and a single-type opaque factory in the same test. Reconsider
sharing if multi-target map/sort workloads lose material throughput (test >5% across repeated
isolated runs against direct calls); reconsider explicit lists if real iterator/executor ports
show many otherwise trivial callbacks needing boilerplate. Measure templates, codegen, RSS and
large-frame costs separately before choosing a cloning budget. One compiler, CPU and tiny hot
workloads; no CPU isolation, no cache-correctness proof, no prototype of the proposed checker,
no Swift/Hylo performance claims. Symbol spelling or inlining changes can break the counters
without changing semantics.
