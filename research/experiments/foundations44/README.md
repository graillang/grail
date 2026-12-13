# Grail foundations review (foundations44)

A zero-compatibility review of Grail 0.6.0's language and compiler design. Every claim below is
backed by a study in this directory that reruns against the released compiler:

```sh
python3 research/experiments/foundations44/run_all.py          # all 13 studies, about 30 s
python3 research/experiments/foundations44/run_all.py escape   # one study
```

`GRAIL` defaults to `dist/release-v0.6.0-01a26d93/.../grail-0.6.0-linux-x86_64-compiler` (source
`2d7da2a1`). A study that stops holding exits nonzero; its README says what that would mean.

Studies were written by GPT-6.3 Astra (high), except `builds` and `review` (the coordinating
session) and `escape`, which Claude Opus 5.5 (xhigh) finished after the configured model fallback.

## Part A: defects to fix in 0.6.x, independent of any redesign

| # | Defect | Study | Severity |
|---|---|---|---|
| A1 | A callable bound `F: Fn(&X) -> R` lets a borrow escape. `callable_tied_param` compares lifetime numbers from two different signatures; 17 of 43 invalid programs check, including through `vecs::filter_map`. | [escape](escape/) | **memory safety** |
| A2 | An `unsafe fn` converts to an ordinary `Fn` and is then callable from safe code (`function_value` drops `unsafe_fn`). Imported unsafe functions also lose the flag in interfaces. | [checker](checker/), [semantics](semantics/) | **memory safety** |
| A3 | A warm check replays a cached body after its declarations change: adding `@move`, making a callee unsafe, turning a `struct` into an `error`, removing a field default. `fn_surface_now` omits those attributes. A cold check rejects the same code. | [checker](checker/) | **soundness of incremental checking** |
| A4 | `data[b].gets[j]` copies the whole `Copy` record before reading one element: 4,096 bytes per 8-byte read, 57× slower in release builds. | [indexing](indexing/) | performance |
| A5 | Plain unions and two-variant enums: reordering alternatives changes what postfix `!` extracts. | [semantics](semantics/) | silent behavior change |
| A6 | A fallible call can be discarded without handling, and execution continues after the failure. | [semantics](semantics/) | silent behavior change |
| A7 | A generic method call `l.next_bytes()` is rejected when `L` has a lifetime; the qualified form is accepted. | [lending](lending/) | precision |
| A8 | A leading comment invalidates 9 of 140 release code objects (951 ms vs 377 ms for a logic edit); positions are compiled into code. | [builds](builds/) | build speed |
| A9 | Shader frame layout reflection accepts column-major and DXIL-only layout changes that SPIR-V and DXIL read differently. | [gpu](gpu/) | GPU ABI checking |

A1-A3 should block any further release. Each study lists the regression cases a fix must flip and
the valid controls it must keep.

## Part B: foundation decisions

**Adopt** means it becomes part of the language direction and needs a specification and prototype.
**Keep** means the current design held up. **Defer** means the evidence doesn't justify it yet.

### Semantic identity

The three soundness defects share a cause: checker and cache identity came from incidental
representation (lifetime numbers, cached body records, source positions) instead of declared
meaning. As a rule for the core:

- **Adopt:** region, declaration and cache identity are semantic and explicit. Lifetimes bound in
  a callable type belong to that type, never to a number shared with another signature.
- **Adopt:** a cached check or build must equal a cold one. Make that a differential test over
  declaration edits, not an assumption.

### Failure, sums and records ([semantics](semantics/))

- **Adopt:** propagation (`?`, `??`, `expect`) works only on designated `Result<T, E>` and
  `Option<T>` and selects by tag, never by declaration order or payload type. Other sums need
  `match`. `Result<T, T>` works because constructors, not types, select the branch.
- **Adopt:** a `Result` must be handled on every normal exit: propagated, matched, returned or
  explicitly discarded. Task joins already enforce this.
- **Adopt:** `..` fills only declared defaults. No synthesized zero or `false`.
- **Investigate:** move by default with opt-in `Copy`. Cost: more annotations; benefit: adding a
  field becomes a declaration-site decision.

### Unsafe ([semantics](semantics/), [checker](checker/))

- **Adopt:** separate the caller's obligation (`unsafe fn`, kept in callable types and interfaces,
  never coercible to a safe `Fn`) from permission to perform unchecked operations (an `unsafe`
  block, required even inside an `unsafe fn`).

### Places ([indexing](indexing/))

- **Adopt:** a projection chain such as `a[i].f[j]` is a place. Reading it reads only the final
  value. Index expressions are evaluated first, and an index expression that mutates the base is
  a borrow conflict. This removes the observable snapshot that makes A4 unfixable by optimization
  alone. This is a proposal from the evidence, not yet prototyped.

### Loans ([loans](loans/))

- **Adopt:** local, edge-sensitive loan analysis with a deterministic work budget; unresolved
  cases are rejected, never timed out. No inference from callee bodies.
- Before accepting more programs: keep `noalias` on exclusive parameters, and recheck range-fact
  invalidation (`pv_lent`) and descriptor hoisting (`pv_loop_facts`) against every newly accepted
  pattern.
- Measured gap: Grail rejects a valid branch rejoin and a `match` get-or-insert that Polonius
  accepts. Grail already accepts patterns stable Rust rejects. All seven invalid controls are
  rejected everywhere.

### Effects ([effects](effects/))

- **Adopt:** callable types carry checked upper bounds for invocation effects and for cleanup
  effects. Missing bounds are treated as unknown, never as quiet. Specialization stays optional.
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
  of the IR but the same optimized code (62 vs 62 x86 instructions for an f32 dot product). Keep a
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

1. Fix A1-A3 with their regression rows, plus a cold/warm differential check over declaration
   edits. Release as 0.6.1.
2. Specify and prototype the semantic-identity rule, places (A4) and propagation/must-handle
   (A5, A6). These change the language, so do them before more library code depends on 0.6
   behavior.
3. Position-independent release objects (A8).
4. Callable effect bounds and unsafe callable types.
5. Edge-sensitive loans, after the optimizer-fact audit.

## Limits

One machine (Linux x86-64), one compiler build, mostly small programs. Check-only studies infer
unsafety from accepted types; nothing invalid was executed. Times are wall clock without CPU
isolation; the decisions rest on counts, outputs and accept/reject results, not timings. None of
this is a proof of Grail's soundness.
