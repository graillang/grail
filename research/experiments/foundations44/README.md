# Grail foundations review (foundations44)

A zero-compatibility review of Grail 0.6.0's language and compiler design. Every claim below is
backed by a study in this directory that reruns against the released compiler:

```sh
python3 research/experiments/foundations44/run_all.py          # all 14 studies, about 30 s
python3 research/experiments/foundations44/run_all.py escape   # one study
```

`GRAIL` defaults to `dist/release-v0.6.0-01a26d93/.../grail-0.6.0-linux-x86_64-compiler` (source
`2d7da2a1`). A study that stops holding exits nonzero; its README says what that would mean.

Studies were written by GPT-6.3 Astra (high), except `builds`, `review` and `overflow` (the
coordinating session) and `escape`, which Claude Opus 5.5 (xhigh) finished after the configured
model fallback. Two further Astra reviewers checked this record against the studies.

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

- **Adopt:** propagation (`?`, `??`, `expect`) works only on designated `Result<T, E>` and
  `Option<T>` and selects by tag, never by declaration order or payload type. Other sums need
  `match`. `Result<T, T>` works because constructors, not types, select the branch.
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

## Order of work

1. Fix A1-A3 and A10 with their regression rows. For A2, reject `unsafe fn` values (including
   generic specializations) until unsafe callable types exist, and record the flag in interfaces.
   Add the uncached/fresh/warm differential check. Release as 0.6.1.
2. Specify and prototype the semantic-identity rule, places (A4) and propagation/must-handle
   (A5, A6). These change the language, so do them before more library code depends on 0.6
   behavior.
3. Per-target GPU layout validation (A9) before any typed kernel launch work, and
   position-independent release objects (A8).
4. Callable effect bounds and unsafe callable types.
5. Edge-sensitive loans, after the optimizer-fact audit.

## Not covered

Concurrency (`Send`/`Share`, data races), FFI boundaries, drop order, async and suspension,
closure capture rules, and the compile-time cost of generics were not studied. Each needs the same
treatment before 1.0.

## Limits

One machine (Linux x86-64), one compiler build, mostly small programs. Check-only studies infer
unsafety from accepted types; nothing invalid was executed. Times are wall clock without CPU
isolation; the decisions rest on counts, outputs and accept/reject results, not timings. None of
this is a proof of Grail's soundness.
