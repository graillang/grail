# Grail foundations review (foundations44)

A zero-compatibility review of Grail 0.6.0's language and compiler design, in three waves plus a
check of the Blood languages. **Start with [synthesis/README.md](synthesis/README.md)**: it has
the consolidated defect ledger (116 entries, 48 blocking 0.6.1), the minimal semantic core every
decision reduces to, and the work plan; [the plan](../../../docs/design/foundations-plan.md) is the
readable summary. This file is the wave-1 record and summaries of waves 2 and 3.

> **Implementation notes (1.0).** Where implementation changed a decision, the record below keeps
> the original recommendation and the plan's [section 9](../../../docs/design/foundations-plan.md#9-implementation-status)
> has the status per decision. The changes: there was **no 0.6.1 release** (each blocking row was
> fixed with its final semantics); arithmetic **NaN payloads are unspecified** and canonicalized only
> where `@deterministic` code observes bits, not per operation; the **thread-affinity rule** is
> a refusal (E6139) of thread-affine values live across a possible park, with C calls and printing
> never counted as parks, rather than pinning tasks to a worker; and **string literals** are static
> `&str` views that are copied into an owned `string` only where the expected type is `string` (V12).

Every claim is backed by a study in this directory that reruns against the released compiler:

```sh
python3 research/experiments/foundations44/run_all.py          # all 32 studies, about 6 minutes
python3 research/experiments/foundations44/run_all.py escape   # one study
```

`GRAIL` defaults to `dist/release-v0.6.0-01a26d93/.../grail-0.6.0-linux-x86_64-compiler` (source
`2d7da2a1`). A study that stops holding exits nonzero; its README says what that would mean.

Who wrote what: GPT-6.3 Astra (high) wrote wave 1, wave 3, `closures`, `core`, `blood` and the
synthesis. The coordinating session wrote `builds`, `review` and `overflow`. Claude Opus 5.5
(xhigh) finished `escape`, `concurrency`, `ffi`, `drop`, `async`, `generics`, `memory` and
`allocation` after the configured model fallback took over from Astra. Adversarial reviewers (Astra,
and Opus for one) checked this record and the synthesis against the studies.

## Part A: defects to fix in 0.6.x, independent of any redesign

| # | Defect | Study | Severity |
|---|---|---|---|
| A1 | A callable bound `F: Fn(&X) -> R` lets a borrow escape. `callable_tied_param` compares lifetime numbers from two different signatures; 17 of 43 invalid probe rows check (16 of 42 distinct programs), including through `vecs::filter_map`. | [escape](escape/) | **memory safety** |
| A2 | An `unsafe fn` converts to an ordinary `Fn` and is then callable from safe code (`function_value` drops `unsafe_fn`). Imported unsafe functions also lose the flag in interfaces. | [checker](checker/), [semantics](semantics/) | **memory safety** |
| A3 | A warm check replays a cached body after its declarations change: adding `@move`, making a callee unsafe, turning a `struct` into an `error`, removing a field default. `fn_surface_now` omits those attributes. A cold check rejects the same code. | [checker](checker/) | **soundness of incremental checking** |
| A4 | `data[b].gets[j]` copies the whole `Copy` record before reading one element: 4,096 bytes per 8-byte read, about 59× slower than borrowing in a release build (55.35 vs 0.94 ns per row). | [indexing](indexing/) | performance |
| A5 | For plain unions and two-variant enums such as `Left`/`Right`, reordering alternatives changes what postfix `!` extracts. `Ok`/`Err` and `Some`/`None` are special-cased. | [semantics](semantics/) | silent behavior change |
| A6 | A fallible call can be discarded without handling, and execution continues after the failure. The existing `try_join` check covers only a direct discard; wrapping the result in a tuple or vector passes. | [semantics](semantics/) | silent behavior change |
| A7 | A generic method call `l.next_bytes()` is rejected when `L` has a lifetime; the qualified form is accepted. | [lending](lending/) | precision |
| A8 | A leading comment invalidates 9 of 140 release code objects (951 ms vs 377 ms for a logic edit); positions are compiled into code. | [builds](builds/) | build speed |
| A9 | Shader frame layout checking accepts a column-major override (both targets read 36 bytes where the host expects 24) and a DXIL-only override (SPIR-V reads 24, DXIL 36). | [gpu](gpu/) | GPU ABI checking |
| A10 | `--release` wraps on integer overflow by default; other builds trap. The book says arithmetic is checked in every build mode. The same program prints `0` in a release build and aborts otherwise. | [overflow](overflow/) | **profile-dependent behavior** |

A1-A3 and A10 should block any further release. Each study lists the regression cases a fix must flip and
the valid controls it must keep.

## Part B: foundation decisions

**Adopt** means it becomes part of the language direction and needs a specification and prototype.
**Keep** means the current design held up. **Defer** means the evidence doesn't justify it yet.

### Identity and caching

The soundness defects have different causes: A1 confuses two signatures' lifetime namespaces, A2
drops a safety obligation during conversion, and A3 omits declaration attributes from a cache key.
A1 and A3 (and the build-speed defect A8) do share a pattern: identity derived from incidental
representation instead of declared meaning. As proposed principles:

- **Adopt:** lifetimes bound in a callable type belong to that type, never to a number shared with
  another signature.
- **Adopt:** an uncached check, a fresh modular check and a warm modular check must agree. Make
  that a differential test over declaration edits, not an assumption. (They already disagree for
  imported unsafe functions with an empty cache.)

### Failure, sums and records ([semantics](semantics/))

- **Adopt:** propagation (`?`, `??`, `expect`) works only on results (`E!T`) and optionals
  (`T?`) and selects by tag, never by declaration order or payload type. Other sums need
  `match`. A result whose error and value types match works, because tags select the branch.
- **Adopt:** a `Result` must be handled on every normal exit: propagated, matched, returned or
  explicitly discarded. Track the obligation through moves, aggregates, overwrites and implicit
  destruction; the current `try_join` check looks only at a direct discard.
- **Adopt:** `..` fills only declared defaults. No synthesized zero or `false`.
- **Investigate:** move by default with opt-in `Copy`. Cost: more annotations; benefit: adding a
  field becomes a declaration-site decision.

### Unsafe ([semantics](semantics/), [checker](checker/))

- **Adopt:** separate the caller's obligation (`unsafe fn`, kept in callable types and interfaces,
  never coercible to a safe `Fn`) from permission to perform unchecked operations (an `unsafe`
  block, required even inside an `unsafe fn`).

### Places ([indexing](indexing/))

- **Fix now:** A4 has a narrow optimization: keep the address through safe projections and copy
  only the value read. It can't be applied unconditionally, because an index expression that
  modifies the base can observe today's snapshot.
- **Adopt (proposed):** a projection chain such as `a[i].f[j]` is a place, evaluated and
  bounds-checked once, left to right, holding a shared loan on the base through the final read.
- **Open:** whether an index expression that modifies the base is rejected as a borrow conflict
  (which removes the snapshot from the language) or keeps snapshot semantics.

### Loans ([loans](loans/))

- **Adopt:** local, edge-sensitive loan analysis with a deterministic work budget; unresolved
  cases are rejected, never timed out. No inference from callee bodies.
- Before accepting more programs: keep `noalias` on exclusive parameters, and recheck range-fact
  invalidation (`pv_lent`) and descriptor hoisting (`pv_loop_facts`) against every newly accepted
  pattern.
- Measured gap: Grail rejects a valid branch rejoin and a `match` get-or-insert that Polonius
  accepts. Grail already accepts patterns stable Rust rejects. All seven invalid controls are
  rejected everywhere.

### Arithmetic

- **Adopt:** arithmetic is checked in every profile, including release; wrapping is always
  explicit (`wrap_add` and so on). Removing checks is the optimizer's job, using validated range
  facts as above, never a build flag that changes results. Note that the [witness](witness/)
  study measured `--overflow=wrap` builds; the checked-arithmetic cost in release builds needs its
  own measurement before this lands.

### Effects ([effects](effects/))

- **Adopt:** callable types carry checked upper bounds for invocation effects and for cleanup
  effects. Missing bounds are treated as unknown, never as quiet. Avoid specialization that exists
  only to prove effects; whether shared or specialized code is faster is a separate, unmeasured
  question.
- **Open:** capture capabilities (`Send`, `Share`, `Owned`) must survive erasure as well, and
  suspension has to be distinguished from blocking before concurrent callbacks are covered.
- In the model, erasing invocation effects loses 61 of 125 safe `apply` contexts; charging unused
  arguments loses 91 of 216 safe `discard` contexts.

### Abstraction ([lending](lending/))

- **Defer:** generic associated types. In a zero-copy decoder they bought reuse, not borrow
  precision. Use concrete borrowed results, a fixed lending interface per item shape, and scoped
  callbacks.

### Layout ([layout](layout/))

- **Keep:** layout is a container choice, not a language feature. Columns won a narrow scan
  (0.37 vs 1.36 ns/row) and rows a full scan (1.34 vs 1.81 ns/row).

### Compiler architecture ([lowering](lowering/), [witness](witness/), [builds](builds/))

- **Defer:** a wider typed IR for code quality. A direct typed lowering gave LLVM about one-sixth
  of the IR, but optimized code of equal size and instruction count (62 x86 instructions each for an
  f32 dot product; 58 vs 61 for f64). The code was not identical. Keep a
  narrow typed path as a candidate for simpler proofs.
- **Adopt:** optimizer facts are untrusted hints. A consumer reconstructs the bound for the exact
  access or keeps the check. The prototype validated 78 of 256 removals, kept 178 checks, agreed
  with a 65,536-state oracle, and rejected forged hints, code swaps and stale source.
- **Adopt:** release code objects are keyed by position-independent content, with positions in a
  separate table. A leading-comment edit should create at most one new object, and failures must
  still report the moved line.

### Review ([review](review/))

- **Adopt:** change records are generated from checked interfaces, not from an author's summary.
  Interfaces classified implementation-only, weakened claims, new clock reads, new failure paths
  and signature changes correctly. They missed a wrong constant under the same contract, so every
  record also needs behavioral evidence (tests, replay or proof) and says which.

### GPU ([gpu](gpu/))

- **Keep:** offline HLSL and DXC. **Adopt:** an explicit host/device wire schema, checked against
  every compiled target and permutation. A Grail kernel language would need the same check.

## Wave 2: concurrency, boundaries, resources and abstraction

Each study inventories 0.6.0, compares at least two rival designs on concrete programs, and
recommends one. None reverses a wave-1 decision. Their defects are in the synthesis ledger.

| Area | Decision | Key evidence |
|---|---|---|
| [concurrency](concurrency/) | Keep `Send`/`Share`/`Owned` and scoped borrows. Safe code is race-free; lock callbacks can't block; determinism is opt-in for `pool`. | Over 84 modeled value shapes, only 0.6.0's `&[T]` rule was unsound. Swift 6 can't lend `&mut` to a child; Pony accepted the fewest safe programs. |
| [ffi](ffi/) | Bindings checked by the C compiler; raw calls unsafe, including through `cfn`; safe wrappers generated from short contracts. | Per-binding C assertions caught 4 of 4 layout and ABI mismatches under clang and gcc, with no false alarms. |
| [drop](drop/) | Rust-order scope destruction, no unwinding; linear (must-consume) types only for normal exits. | Grail matched Rust on 9 of 9 drop-order cases. In Rust, unwinding gave 1.70× the code of abort. |
| [async](async/) | Keep stackful structured tasks; no `async`/`await`, futures or `Pin`. Suspension becomes an inferred effect; cancellation is a must-handle answer at waits. | 8.6 KiB per parked task vs 0.3 KiB Rust futures: about 0.9 GB at 100,000 idle connections. Deterministic test scheduler modeled over 400 seeded runs. |
| [closures](closures/) | Non-escaping callback parameters by default; borrow-by-default captures with explicit `copy`/`move`; `FnOnce`; explicit boxing to escape. | Scoped callbacks, specialized or erased, cost the same as plain code (≈0.98 ns/step, no allocation); a fresh escaping closure cost 3.56 ns and one allocation per step. |
| [generics](generics/) | Monomorphization only; sharing is explicit through `dyn`. Reject growing polymorphic recursion at the definition. | 1,024 generic instances = 1,024 hand-written copies in size and build time. A shared body ran 0.96 vs 0.30 ns/element. |
| [memory](memory/) | Strict provenance with range-scoped leases: raw pointers keep their source's loan; `&mut` exclusive from creation except a call-argument reservation. | Over 128 modeled calls, plain pointers allowed 42 `noalias` violations; the proposal allowed none. |
| [allocation](allocation/) | One implicit global heap; no allocator types in signatures. Speed from storage shape (pools, spans, fixed capacity). | Parser: Grail 6,338 instructions/request vs Zig 6,234 and Rust 7,986. Tree: drop glue 57% of Grail's instructions, allocation 11%. |
| [core](core/) | No universal effect handlers. Share one compiler-owned, one-shot suspension mechanism between async and generators; keep dedicated failure, iterators, allocators and authority. | Open handler dispatch: 31 vs 21 model instructions; tail-resumptive handlers needed no frames. |

### Blood ([blood](blood/))

Two unrelated languages are called Blood. Adopt from them:

- **A definition store**, after Unison and jkindrix/blood: separate identities for interface,
  implementation, specialization, source position, link and test, plus machine-readable edit
  receipts for agents. One hash can't fix A3, A8, G1 and D5 together; jkindrix's own hashes are
  unstable because they include compiler-local indices.
- **"No unsafe" as a package policy**, enforced by the build, while keeping explicit unsafe
  obligations and verified FFI contracts in the trusted base.
- **Millisecond rechecks as a target**, gated on cold/warm agreement. 0.6.0 already rechecks small
  edits in about 5 ms, but also replayed an invalid cached body.
- **A prototype of checked SIMD slice loads**, using the validated-bounds approach.

Reject generational references and value semantics as replacements for places and loans (keep
generations for pools and a checking mode), general handlers, and open multiple dispatch.
blood-lang.org's whole-source safety, self-hosting and benchmark claims can't be verified until its
source is published; its five Linux tool binaries dynamically link glibc.

## Order of work

The synthesis (§6) replaces the earlier list:

1. **0.6.1, containment.** (Implementation: no separate 0.6.1 release; the rows were fixed with
   their final 1.0 semantics and the gate is the first milestone.) Fix the 48 blocking rows of 116 (A1-A3 and A10 among them), or refuse
   the unsafe path with a clear diagnostic where a full fix needs new contracts. Gate on uncached, fresh and
   warm checks agreeing.
2. **0.7, contracts.** Specify the control-flow graph with normal, error and trap exits, places,
   leases, linear consumption and tagged outcomes; then callable contracts (safety, effects,
   capabilities, retention), wait results and cancellation. Restore refused functionality under
   them.
3. **Compiler architecture.** The definition store, an independent validator for removed checks,
   and the optimizer-fact audit before widening loans. Then performance work against checked
   baselines, and GPU work behind per-target layout validation.

## Wave 3 and platforms

Wave 3 (modules, compile time, floats, text, ABI, targets, tooling and patterns) and the
owner's platform decisions are summarised after Limits, at the end of this file, so that line
references to earlier sections stay stable.

## Limits

One machine (Linux x86-64), one compiler build, mostly small programs. Check-only studies infer
unsafety from accepted types; nothing invalid was executed. Times are wall clock without CPU
isolation; the decisions rest on counts, outputs and accept/reject results, not timings. None of
this is a proof of Grail's soundness.

## Wave 3: modules, compile time, numbers, text, binaries, targets, tooling

| Area | Decision | Key evidence |
|---|---|---|
| [modules](modules/) | Module-private by default; one export table per package; implementations owned by the interface's or type's package; public error sets declared, never inferred; one version per compatibility line, replayed from the lock. | 216 modeled dependency diamonds: greedy single-version 84, backtracking 134, compatibility lines 212. A leaf body edit changed a public error contract. |
| [comptime](comptime/) | One bounded, target-semantic interpreter of checked Grail for all compile-time code; keep static branches, value generics, typed reflection and derives; no macros, plugins or native probes. | An edited embedded file left a stale constant even with `--no-cache`; a `println` became a function's result. The cache model kept all 600 verdicts with 301 evaluations. |
| [floats](floats/) | Strict binary32/64, arithmetic NaN payloads unspecified (canonical only where deterministic code observes bits; changed during implementation), lossless bit transport, explicit `mul_add`, named reduction trees; no fast-math switch; checked narrowing in every profile. | Checked fixed-tree dot 20.6 ms vs 127.1 ms serial and 19.8 ms Clang fast math. `pool::reduce<f32>` of four ones returned 3.75. |
| [text](text/) | One sealed UTF-8 `&str`/`string` pair separate from bytes; validate once at boundaries; checked byte-offset slicing; no integer subscript; static literals; sink-based formatting. | 6.6 ns per prevalidated record vs 538 ns revalidating. `Utf8String` bytes were publicly forgeable. |
| [abi](abi/) | No stable Grail ABI or plugin ABI in 1.0; versioned C exports; hot reload by moving state into a new worker; reproducible builds as a tested guarantee. | 32 layout variants: frozen offsets accepted 1, resilient metadata or a C adapter all 32. Same-directory rebuilds were bit-identical; moving the directory changed debug and development binaries. |
| [targets](targets/) | Study recommended Linux x86-64 only for tier 1. **Overridden by the owner** (see below). | 92 executions across native Linux, QEMU and Wine. RV64 ThinLTO can't link `println(42)`; macOS builds "link" a missing C symbol. |
| [patterns](patterns/) | Exhaustive, useful matches; public enums closed unless extensible; inspect without taking; guards run once and don't count toward coverage; bindings commit after the guard; ordinary loan, linear and destruction rules. | A guarded `true` arm let an incomplete `match` pass. 4,096-variant match checked in 138 ms; duplicate detection is quadratic. |
| [tooling](tooling/) | One test protocol, property tests and fuzz replay, deterministic scheduler, opt-in checking interpreter as a conformance oracle, one versioned diagnostic and edit protocol. | `grail test` reported a failing test as passing when two test paths flattened to one name. LSP rename changed program output. |

### Platforms (owner decision)

Tier 1, release-blocking on hosted native CI: Linux x86-64, Linux ARM64, Windows x86-64, Windows
ARM64 and macOS Apple silicon. Tier 2, tested every release: Linux RV64 under QEMU, and Intel
macOS natively on the owner's Intel MacBook (promotable to tier 1 as a self-hosted runner). Each
release also gets a hardware pass on the owner's machines: Vulkan, D3D12 and Metal readback
gates, native Windows beyond Wine, and Abundance and Mothership smoke and audio-latency tests.
