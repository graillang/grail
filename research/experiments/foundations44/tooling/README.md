# Correctness tooling: a green result must name its evidence

**Decision for 1.0.** Ship one project and compiler test protocol, plain execution by default,
conservative `--affected` for edits, generated properties and fuzz replay, a deterministic test
scheduler, and an opt-in interpreter of the checked core. Make the **rules** of that core normative;
require an executable reference for its portable subset, not “whatever this interpreter does”.
Keep native differential tests and sanitizer jobs. Give CLI, formatter, LSP and review tools one
versioned diagnostic and change protocol. A checked edit is not a passed test, a reused pass is not
an execution, and sampling is not proof. No change to [wave 1/2 decisions](../synthesis/README.md).

**Contain now:** project `grail test` can turn a failing assertion into success even with one job
and no reuse. Block release on T1–T3 below; disable unsafe rename (T4) until it preserves binding.
These are tooling failures, not additional memory holes. No compiler patch here.

```sh
# repository root, Linux x86-64, Python 3 stdlib, normal native Grail toolchain (including LLD)
GRAIL=$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler \
GRAIL_HOME=$PWD GRAIL_JOBS=2 python3 research/experiments/foundations44/tooling/run.py
```

[run.py](run.py) pins the **old** results, including defects. Change those rows deliberately after
repair. Each experiment has a private temporary working directory and cache (reuse only inside a
probe), no installed server or Bun required. Only valid programs run, including deliberately failing
assertions and properties. Invalid inputs and accepted checker holes are check-only. The LSP sources
are built with the pinned compiler, not tested through a mock. No optional external probes.

## What 0.6.0 does

[Project tests](../../../../docs/testing.md) are programs, not functions; `grail new` makes `grail.toml`
(not the `grail.pkg` in that doc), `src/` and a smoke assertion. In the repository the CLI instead
forwards to Bun's native corpus runner. These numbers are **project** subprocess wall times, not
corpus times. [speed](run.py#L45): five independent `new` projects, one unedited smoke test each,
`test --jobs 1`, four invocations per project in this order, medians in ms on this host:

| affected, empty | affected again | plain | affected after plain |
|---:|---:|---:|---:|
| 198.7 | 5.7 | 158.3 | 7.2 |
| 295.8 | 10.0 | 225.7 | 11.3 |

Two runs under different load. Only column two reports `unchanged` (0 passed, 1 skipped).
Plain clears the pass but not the affected build store. The last column **runs** the test. Don't
attribute the whole plain/hit difference to saved execution: affected also enables quiet build
caching. `--jobs 1` is the test concurrency; compiler jobs are 2. No timing thresholds.

- [dependency](run.py#L57): `pub fn answer()->u64 { 1 }`, assert `step::answer()==1`. A hit,
  then change 1 to 2: affected fails twice, as desired. It compares the linked image, not just the
  public signature. [ambient](run.py#L89): `use host; fn main(){assert(host::exists("flag")==0);}`
  passes, create `flag`, affected skips, plain fails. **Documented limitation**, not a new bug.
- Project `test` rejects `--json`, `--memory-check`, `--sanitize`, `--property`, `--fuzz`, `--seed 7`
  and `--schedule 7` with usage. This tests those spellings, not absence of every equivalent.
  There *is* `grail sim` (generated state-machine trials with seed and shrinking), a separate
  [Bun source-mutating compiler fuzzer](../../../../docs/design/frontend-robustness.md), and
  `GRAIL_VERIFY_FACTS` for specific LLVM facts, not an application memory checker.

### New ledger and flip conditions

IDs local to tooling. W = silent wrong answer/false assurance, X = broken consumer, P = diagnostic
precision. Safe Y means no unsafe source needed; T means external artifact/input. `g` below is the
binary above in empty scratch, with fresh cache per experiment. Exact inputs in linked functions.

1. **T1 W/Y, veto.** [tests](run.py#L72): `a=tests/a/b.grl` contains `fn main(){assert(false);}`;
   `b=tests/a-b.grl` contains `fn main(){assert(true);}`. `g test --jobs 1 $a` exits 1. Add `$b`
   after `$a`: **passed 2 failed 0**, exit 0. Reverse: **passed 0 failed 2**. No race needed.
   [test_binary](../../../../compiler/cli.grl#L9754) flattens separators to `-`; both get
   `target/tests/tests-a-b.grl` including the same `.rc`, `.log` and `.passed` paths. Parent reads
   both statuses after the last write. Require 1/1, exit 1 and the right name/log both orders,
   also parallel, with reuse, repeated paths and overlapping invocations. Refuse aliases until fixed.
2. **T2 W/Y, veto.** Same failing source under `tests/` + 244 `a` + `.grl` (legal 248-byte
   basename). `g test --jobs 1 PATH` on 255-byte-component Linux storage: shell reports `File name
   too long` opening flattened log/status, **0 failed 1 skipped**, exit 0. [Merge](../../../../compiler/cli.grl#L10044)
   interprets missing status as fail-fast even without the flag. Require a real assertion failure or
   nonzero infrastructure error. Also inject missing, malformed and duplicate receipts; retain
   explicit not-started results *after* a real fail-fast failure.
3. **T3 W/Y, veto.** [simulation](run.py#L144): counter from 0, `bump` always increments,
   invariant `s.n < 2`. `g sim sim.grl --steps 4 --traces typo --seed 7` or `--traces 0`:
   `PASS invariant bound`, **0 checks**, status 0. Reject invalid counts and zero trials before
   generation. Keep `--traces 2`: fails at two bumps (reported shrink 2 → 2); `< 5` passes.
   `fmt --check` initially refuses; `fmt` removes final `return` in `init`, second check passes,
   failing trace unchanged. That's one fixed point, not a general equivalence result.
4. **T4 W/Y.** [editor](run.py#L169): open `fn main() { x:=1; { y:=2; println(x); } }`,
   `textDocument/rename` at `(0,12)` to `y`. Both edits apply, both programs compile, output **1 → 2**.
   No closed files or ambiguous imports. Reject capture (or offer a separate hygienic multi-edit);
   retain rename to `z` printing 1. Rechecking types alone is insufficient.
5. **T5 X/T.** [diagnostics](run.py#L99): bytes `b'fn main(){ bad("\xff"); }\n'` (one raw FF),
   `g check --no-cache --diagnostics-json errors p.grl` exits 1, `rendered` copies FF, the JSON
   file isn't UTF-8. Keep rejection, require decodable JSON even for malformed buffers and paths;
   escape bytes losslessly with raw source offsets. Keep valid non-ASCII range control below.

### Diagnostic quality on defect witnesses

[diagnostics](run.py#L99), uncached `--diagnostics-json` with valid UTF-8: 9 inputs, 8 rejections,
all 8 have in-line nonempty byte ranges, **6/8 coded**, **0/8 structured secondary labels or edits**.
Exact keys `file,line,col,col_end,code,message,rendered`. Explanations resolve E0001–E0020, E0021
fails. These are targeted witnesses and controls, not a coverage estimate across the ledger.

| Source / [ledger](../synthesis/README.md) | 0.6.0 | Regression requirement |
|---|---|---|
| S02 direct `marked(1)` vs local `f:=marked; f(1)` | direct rejected, empty code despite E0020; indirect accepted with empty report | T6 P/C: code direct unsafe call, label declaration, reject loss of obligation through conversion too (existing S02 M/C) |
| S04 `@move Token` repeated read | E0006 names moved `t` | retain; include move site; run same on warm declaration edit |
| P04 unannotated mutable closure | E0005 says declared without `mut` on `mut n` | fix inference, not another `mut`; keep real immutable control |
| P06 `work(d)` / `work<dyn Val>(d)` | uncoded internal `(bound (bobj` at line 4 inside generic / E0004 `type mismatch` at line 5, rendered expected and found both `dyn Val` | decide at call, show obligation or accept under new dyn rules |
| closures: exclusive borrow / escaping `Fn` | E0008 with later use in rendering / E0010 | keep errors and expose loan path as data |
| immutable `y` after 😀 | E0005 byte columns [28,29), LSP [25,26) UTF-16 on document v2 | preserve both |

No count inflation: P04/P06 are existing rows. [LSP docs](../../../../docs/tooling/lsp.md) describe
parsing printed carets; [server](../../../../tools/lsp/main.grl#L440) actually reads compiler JSON
from a scratch-buffer check. Hover and rename use a separate reader. Update docs, don't add a
second text parser. See [diagnostics](../../../../docs/diagnostics.md) and [watch channel](../../../../docs/design/incremental-compilation.md#L556).

## Rival designs, executable comparisons

[models](run.py#L219) asks how much to trust a previous pass. Four cases per edit, same linked code:
assert answer 1, fixture absent, replay choice zero, uncontrolled provider zero. From green, independently
flip each input, edit unused linked code, or do nothing. Assume image changes for both code edits only.

| Policy | Executions / 24 | Failing cases skipped |
|---|---:|---:|
| full | 24 | 0 |
| linked-image equality alone | 8 | 3 (fixture, choice, provider) |
| known input closure + always rerun open case | 9 | 0 |

The latter knows each read exactly in this model. Reality can require rebuilding everything. This is
not a measured speedup. A binary digest still earns its place for native provenance; alone it's too
broad for unused code and too narrow for runtime inputs. An interface-only key even misses the
answer edit ([review](../review/README.md)). Keep full as oracle; prefer closed reuse for edits.

Second model: two outstanding tickets R (ready), C (cancel) for one wait. First claims it; F retires
its registration, U reuses the slot pending for another wait. Late notifications carry no loan into
retired storage. Among six orders respecting first claim and F before U, FIFO `RCFU` passes a
pending-bit-only mutant. `RFUC` and `CFUR` wrongly claim the second wait. Validate ticket generation
as well: **0/6**. The storage is live in both bad transitions, so live-address checking alone cannot
flag either. This compares event policies, **not** a Grail runtime bug or real sanitizer run.

## 1.0 contract and implementation order

### 1. Make evidence trustworthy before making it cheap

**Tool contract, not language syntax.** One test plan and event schema for `test`, `sim`, fuzz,
compiler negative cases and book examples; explicit suites, no cwd switch to executing a repository
script. Retain standalone programs, assertions and exit codes. Library registration for multiple
named cases in one binary, not compiler reflection. Build once per compatible harness, run isolated
processes by default (traps don't unwind). Compile-fail cases check only, match reason and site,
never launch even on unexpected acceptance. `--update` proposes reviewable diffs, never changes the
oracle in a passing run. Stable sorted IDs (package, suite, relative path, case, parameter), filter
before shard, freeze the manifest across workers. Separate IDs from short per-invocation ordinal
work paths. Coordinator owns status; atomically collect exactly one terminal event per selected ID
bound to run nonce and artifact, not arbitrary test stdout. Reject missing/unexpected work and empty
selections unless explicitly allowed. Distinguish fresh pass, verified reuse, explicit skip, failed
assertion, trap, timeout, unsupported, infrastructure failure; include exit vs signal, logs and replay.
A required case without evidence fails the gate. Merge in plan order even under fail-fast.

Plain always executes. For `--affected`, first use cached builds but **rerun** until the
[definition store](../blood/README.md#L228) survives cold/fresh/warm parity. Then shadow selection
against full. Reuse a prior success only for a closed deterministic execution: key the case,
reachable checked implementations **and actual executable closure** (runtime, glue, native libraries,
flags, platform/CPU, provider), oracle, rules, data including absence, virtual world, generator,
seed/choices, schedule, mode and budget. Use canonical full-key comparisons. Restrict actual grants
and stage immutable inputs; an effect summary or a past read log alone cannot close a world.
Uncontrolled threads, clocks, files, network, dynamic loading or hardware force execution. Include
shader/permutation and driver for device records, rerun hardware tests. In a shared native image an
unused-code change may still rerun all cases; don't promise the model's exact precision. Don't reuse
failures, interrupted runs or untrusted artifacts. Show invalidation edges; full CI still required.

### 2. Generate, minimize, replay

Ship a library `property(name, generator, predicate)` and byte-target adapter, same runner, no
property keywords. Keep `sim` for explicit state machines. Supply bounded edge-biased generators,
combinators, stateful action sequences with preconditions, and seeded corpus mutation with optional
coverage feedback in test builds. Example: generate valid lists of deposits/releases, compare each
balance against an independent integer model and check total credit; count enabled actions and
witness hits. Fail on exhausted discard budget; report unreached witness, not impossibility.
Partition by `(case, seed, trial index)` independent of jobs. Store failing bytes/typed choices,
model inputs and full event trace **before** reduction; remove chunks/actions, simplify fields and
choices, replay under identical providers, keep only same failure kind, site and admissible prefix.
Report a reduced example, not global minimality. Save original and reduced cases as regression inputs.
Keep byte mutation of compiler/editor inputs separate: invalid UTF-8 must still yield valid reports;
classify crashes, refusal, hang and unknown separately. Don't run generated ill-typed programs.

**Test scheduler:** one worker, virtual monotone clock (advance to next timer when idle, explicit
work ticks), scripted I/O, random and fault providers, FIFO yields behind ready siblings. Explore
admissible ties via seed or bounded branching at spawn, waits, wake/cancel, synchronization, drains
and explicit test checkpoints. Record ready set, chosen stable spawn path and operation generation,
site, time and provider result. Replay checks enabled choices and all inputs, fails on divergence;
seed alone is not a cross-version replay format. Report wait graph when stuck without future input;
step limit is inconclusive, not deadlock. Preserve sticky cancellation, earliest deadline, one winner,
shield and borrower drain from [async](../async/README.md#L208); scheduler order isn't program sync
or evidence of `deterministic`. Keep multiworker stress and weak-memory litmus tests separately.

### 3. Reference checking, not a second language

**Language contract:** the [core rules](../synthesis/README.md#L169) for accepted programs, observable
results, destruction, traps, unsafe obligations and permitted concurrent outcomes. Neither formatter
spelling, diagnostic English, random stream nor a particular scheduler order defines them. Publish
small-step rules and conformance traces. Require the following reference implementation as a release
oracle for the specified subset; resolve disagreements against the rules, not by blessing its output.

`test --memory-check` interprets independently specified operations on checked, unoptimized typed
places/exit edges, before check elimination, layout tricks or `noalias`. Maintain allocation identity,
domain, generation, range, alignment, initialized parts and [lease tree](../memory/README.md#L137),
including raw holders, reservation/activation, protected call loans, moves, partial drop, suspension,
checked arithmetic and explicit trap containment. Example: a store via a sibling lease that invalidates
a protected parameter must diagnose the exact access, derivation and protection, even with live,
aligned storage. Check generation **and** leases. Exercise invalid transitions in interpreter unit
fixtures, not native invalid programs. Start with deterministic host scalar/aggregate code and modeled
SC tasks; require versioned models at provider boundaries. Unsupported FFI, weak order, device op or
resource limit returns explicit incomplete evidence, never silent native fallback. For defined,
deterministic cases compare value, observable events, cleanup order and trap site to checked native
and release; compare nondeterminism only against allowed outcomes. The shared frontend can still be
wrong: keep independent source-level oracles, checker rejection tests and optimizer validators.

Reject native sanitizers **alone** (no source leases or reliable generation after reuse) and an
interpreter **alone** (can't see actual ABI, tagged-pointer lowering S17 or optimizer/backend errors).
Run address/UB and separate race-instrumented CI lanes on supported native/provider builds after
repair; verify instrumentation reaches custom heap and fiber switches with positive controls before
claiming coverage. No general sanitizer flag required on unsupported targets. C prototype evidence
and per-binary SPIR-V/DXIL layout checks plus fenced readbacks remain independent gates.

### 4. One edit pipeline for people and agents

- Require versioned JSONL on check/build/test/watch: start (snapshot, options), diagnostics/events,
  terminal (success, partial, rejection or internal failure, counts). Nonzero or missing terminal
  never clears diagnostics. Stable reason IDs with offline `explain` and executable positive/negative
  examples. Primary site plus related origins/last use/exit/instantiation, typed expected vs actual,
  help and alternative grouped edits with applicability and source preconditions. Half-open byte
  ranges on immutable file versions; convert only at UI boundaries. Render CLI prose from these
  records; do not scrape it, recommend blindly wrapping in `unsafe`, or automatically weaken claims.
- Ship a compiler-backed LSP over versioned project overlays, not isolated scratch-file resolution:
  full diagnostics, definition/references, hover including effects and inferred ownership, completion,
  guarded rename, format and code actions. Cancel obsolete work; mark incomplete answers. Rename must
  compare resolved binding graphs before/after modulo the intended rename including *unedited* uses,
  all affected files and lookup sets. Refuse partial knowledge. `fmt` is deterministic layout only,
  preserving parse, literal bytes, comments and docs; `--check` never writes. Move tail-return and
  syntax migrations to reviewed fix-its; require idempotence, reparse and binding equality.
- Conditional edit: compare base root **and** declaration key and buffer versions; reject stale
  requests, stage atomically, check, then publish by compare-and-swap or return failed preview. Derive
  review records from canonical checked interfaces, not prose. Receipt = old/new roots, declaration
  mappings, signature/claims/call and cleanup effects/authority/unsafe and transitive trust deltas,
  implementation changes even with empty contract diff, affected paths with reason edges, diagnostics,
  tests selected/run/reused/skipped and oracle/replay references with target identity. Pin roots;
  missing evidence is visible, never approval. Enforce no-new-trust policy even on generated edits.
  Example: `answer` above → no API change, changed body → `smoke` via call → assertion failed;
  block promotion. A green edited oracle isn't independent: show test edits and rerun pinned baselines.

### Costs, stop conditions and limits

- No new production CPU or GPU instrumentation; normal compile pays for stable sites, graph reads
  and summaries, not interpreting, shrinking or coverage. Keep expensive review diffs on demand.
  Graph validation/storage, registerable test harness builds, isolated process startup and project
  re-resolution cost time and memory. Benchmark full vs edit p50/p95, cache bytes, startup, link and
  executed cases separately on compiler/Borg/projects; keep Blood's ≤32 ms warm *check* p95 goal
  separate. Coarsen or turn reuse off if validation costs more than executing.
- No annotations on ordinary code. Authors supply property generators, oracles and explicit provider
  fixtures for controlled tests; open cases still run. Checker complexity stays in the one semantic
  graph; the reference stepper, provider models, overlay invalidation and independent comparisons are
  substantial additional tool work. Shadow storage scales with tracked bytes, live leases and trace;
  exploration can be exponential. Bound it and report coverage, never infer absence from exhaustion.
- Stop reuse on any missed test, unauthorized provider, fresh/imported/warm mismatch or stale span.
  Run declaration insertion, undo, failed edit and negative lookup cases. Veto automatic edits on
  changed bindings or non-idempotence. Reject replay if the same pinned trace changes outcome or a
  reduced case changes failure. Halt alias optimization on interpreter/backend disagreement; narrow
  supported scope if unsafe-library tests cannot finish in CI, don't bless unsupported operations.
- One host/build, tiny programs, two finite models. No sanitizer, full corpus, property throughput,
  interpreter slowdown, GPU execution, weak-memory exploration or resident server latency measured.
  No implication that green tests prove safety. Prior art and integration points: [memory](../memory/README.md),
  [concurrency](../concurrency/README.md), [FFI](../ffi/README.md), [GPU](../gpu/README.md),
  [Quint](../../../../docs/design/quint-lessons.md), [book workflow](../../../../book/chapters/introduction.md),
  [modules](../../../../book/chapters/modules.md) and [formatter](../../../../docs/design/tail-expressions.md).
