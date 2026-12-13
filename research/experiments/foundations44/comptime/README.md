# Compile-time Grail: evaluate data, generate checked implementations

**Adopt one bounded, target-semantic interpreter of checked Grail for both `check` and builds.**
Keep static branches, value generics, typed field iteration and opt-in derives. Delete native
compile-time probes, including fallback. No user token substitution, compiler plugins, code strings,
ambient inputs or observation of the compiler process. Ordinary packages can implement new structural
operations with bounded generics; derives request implementations, not permission to run a tool.

**Outcome:** accepted and implemented on main (2026-12-13). See [the decision record](../../../../docs/design/comptime.md#decision)
for what ships and what remains deferred.

The reason isn't aesthetics: changing a file leaves a false `@assert` green, a debug print changes
an integer constant, and the same `target.arch` takes opposite branches within one check. The design
fits [synthesis §§3–6](../synthesis/README.md); no reversal. It **does** overturn R5 in
[comptime-speed](../../../../docs/design/comptime-speed.md) and the probe fallback and profile-dependent
arithmetic in [ctfe](../../../../docs/design/ctfe.md). Keep batching independent work, not binaries.

## Reproduce from the repository root

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/comptime/run.py
```

Python 3 stdlib, Linux x86-64, release 0.6.0 (source `2d7da2a1`), normal host toolchain including
`ld.lld`. Each case has a new temporary cwd **and** `GRAIL_CACHE_DIR`; only consecutive edits within a
case share them. Optional peer compilers skip when unavailable. Snapshot: nonzero on drift including
fixes. Only well-defined positive programs run; diagnostic rows are check/front-end only. `check` itself
executes probes for ordinary permitted calculations, including stdout below. No attempted host input,
unsafe execution, intentional runtime trap or nontermination. No ARM binary was run.

## Release findings

All **Y**: safe source alone, including build inputs. Severity and `!` follow the synthesis. Repros in
[run.py](run.py) write `m.grl`; `fresh` defaults to `check --no-cache`. “Fresh” below means new cwd
and store, **not** that option. Proposed 0.6.1 policy: refuse native run-tier work at its site until a
safe subset is available; never silently ignore an initializer, assertion or effect. Keep simple folds
and reflection. Rows describe the eventual positives too.

ID | Gate | Reproduction and snapshot | Required distinction
---|---|---|---
CT1 | **! W** | [`assets`](run.py#L84-L104): 1→3 bytes, same source. `run` and `run --no-cache` print `1 3` instead of fresh `3 3`. Warm `check` accepts `@assert(N == 1)`; fresh rejects it. | Track bytes through **every** result cache or bypass all affected reuse. Keep `1 1` and fresh `3 3`; edit must now give `3 3` and fail the guard. Include inline `@n()` and removal of only the per-value cache.
CT2 | **! W** | [print](run.py#L107-L112): `fn n()->u64 { println(5); return 7; } N := n(); @assert(N == 7,"seven"); fn main(){}` fails; changing the assertion to 5 succeeds. Without print, 7 succeeds. | Reject computation with console effects **before** evaluation; never let user bytes become results. Keep pure 7. Gate inline, nested and batch paths.
CT3 | **! W on affected targets** | [arch](run.py#L113-L118): `check --no-cache --target aarch64` selects ARM in the body of `main` but `N := n()` gets 1 (x86) not 3 (ARM). Reversing the assertion passes. x86_64 gets 1 correctly. | Documented host limitation, not a new undisclosed feature. Refuse cross run tier explicitly until both phases see target facts; exclude unsupported combinations from release claims. Keep 1 on x86, require 3 on ARM.
CT4 | **! W** | [Ord](run.py#L119-L122): with `a=1.0`, `b=f64::from_bits(9221120237041090560)`, `b.is_nan()`, `order::less(&a,&b)`, `P{x:a} < P{x:b}` print `true true false`. | Wrong generated ordering. Call the selected ordering witness or refuse unsupported float derives. Keep normal integer ordering and scalar NaN-last. Test nested records, enum payloads, both widths and equal NaNs separately.
CT5 | – X | [combo](run.py#L123-L126): `use ops; @derive(Eq) struct T { x:u64 } fn n()->u64 {return 7;} N := n(); fn main(){println(N);}` passes `check --no-cache`; fresh modular `check` reports missing `ops` while compiling the probe, despite explicit import. `N := 7;` passes. | Preserve positive controls; resolve the same checked dependencies for both paths. A false refusal, not a false proof. Fails the cold/modular agreement gate if functionality is offered.
CT6 | – D/P | [`costs`](run.py#L130-L136): documented `build --show-derives` is an unknown option. Low-level `--show-derives --module-root $GRAIL_HOME/lib out.s m.grl` works. | Forward and document a stable expansion view, including for cached checks.
CT7 | – F | [same loop](run.py#L133-L137): `@derive(Eq) enum E { K0, … }` emits 16/256/1024 boolean returns at 4/16/32 variants; exactly N true. | Compare tags once, then only same-tag payloads. Require linear expansion and all pair results unchanged. Counts are rendered source, **not** final instruction counts.

CT1 minimal program (`asset` adjacent, no newline, `a` then `aaa`):

```grl
fn n()->u64 { return @embed("asset").len(); }
N := n();
fn main(){ println("{} {}", N, n()); }
```

This distinguishes a stale calculation from an entirely stale executable. Two relevant levels in
[compiler/native.grl](../../../../compiler/native.grl): `ct_value_id`/`ct_entry_valid` (~33131) check
compiler **path**, flags, target, type/call and declaration/dependency hashes, not asset bytes.
`ct_probe_exec` (~32616) keys another cache on generated source and input source files. Removing
`.work/comptime/v` after the edit leaves the wrong answer; even `println("{} {}", @n(), n())`
without `N` fails warm. A correct outer module key alone cannot repair this.

CT2: `ct_batch` (~33384) reads `#k` then data from redirected stdout. A permitted `println(5)`
precedes serialization of 7 and supplies its word. Even perfectly deterministic logging is wrong on
this channel. CT4: `dr_ord_block` (~37649) emits `<` instead of calling [lib/order.grl](../../../../lib/order.grl)'s
NaN-last comparison. In a one-field record a NaN is then incomparable with both 1 and 2 even though
1 < 2; incomparability is not transitive. This isn't just a choice of NaN placement. CT7 follows
from nested `match` generation in `dr_eq_block` (~37588).

## What ships, versus the notes

* [Inventory](run.py#L38-L81): forward constant, C size assertion, `@expr`, skipped missing symbol,
  value specialization/failed bound, checked overflow, negative call result and baked vector indexing.
  A direct generic `@f(1)` is refused; concrete `row()` can reach a generic. `fields`, `variants`,
  name/index and `x.@f` work; `f.offset` is rejected. `missing()` inside `fields(T)` passes unused and
  fails on a concrete field (`ct_for` ~33885 skips unknown T). This is an explicit exception to the
  [generics chapter](../../../../book/chapters/generics.md)'s definition-check story, not evidence
  that an invalid specialization executes.
* [Methods](../../../../book/chapters/methods.md) and [derives](../../../../docs/design/derives.md)
  describe five rendered/reparsed derives. All five compose on P; the sixth, `Default`, gives Q
  declared 4 and synthesized 0. `dr_default_block` (~38042) even selects the first enum variant and
  conditionally emits the interface impl. Clone of a view, Hash of f64 and deriving Eq on a value
  parameter are refused. [Modules](../../../../book/chapters/modules.md) distinguishes a single
  borrowed baked static from copied constants. The [compile-time chapter](../../../../book/chapters/compile-time.md)'s
  “next stage” sentence and [comptime](../../../../docs/design/comptime.md)'s scalar-only run-tier
  limit are stale; use the later as-built speed notes and these rows.
* No evidence of the proposed in-process CTFE for these calls. `ct_batch` runs before main body
  checking (~81655); `ct_probe_exec` builds host code, checks an assembly link marker for C, and
  launches with `GRAIL_COMPTIME=1 timeout 30`. [os-linux](../../../../compiler/os-linux.grl#L365-L436)
  mediates runtime syscalls, including explicit stdout/stderr permission. A wall timeout isn't a
  deterministic step or byte bound. [Authority](../../../../docs/authority.md)'s module opt-in and
  input report are not transitive enforcement. In particular [runtime](../../../../compiler/runtime.grl#L9215-L9241)
  implements environment lookup from process memory; a syscall filter alone is insufficient evidence
  of purity. This is a source audit, **not** an observed environment read or claim about every path.
  File and clock refusals are corpus expectations (`tests/native-cases.json`, `comptime-run-tier-no-effects`,
  `comptime-value-fails-effect-refusal`), not rerun here.

## Rival designs on the same work

[Four compilations](run.py#L38-L42) ([peer source](run.py#L184-L213)), one task: sum all fields
of a three-field unsigned record (3,4,5), require 12 during compilation. All passed here. This compares
mechanism and author obligations, **not** compiler speed. A useful discriminator: add a fourth field
without controlling the declaration site.

* Zig 0.14.1: `anytype`, `@typeInfo`, `inline for`, `@field` in an ordinary function. No second list
  even on someone else's accessible shape. Keep that reach for exposed shapes. Reject unrestricted
  type construction and using specialization as the first check of whether arbitrary operations
  exist. [Zig reference](https://ziglang.org/documentation/0.14.1/#comptime).
* Rust 1.98.0: `macro_rules! row` owns the field list and repeats it for declaration, constructor
  and `const fn` sum. Good for an embedded notation; can't recover the list from an existing type
  path. A [procedural derive](https://doc.rust-lang.org/reference/procedural-macros.html) could
  instead consume the attributed item's tokens and emit an impl, not query the checked field types.
  This buys arbitrary syntax generation, user parsing and compiler-process resources; reject that
  authority and expansion phase even for dependencies. Neither proc macros nor a Rust sandbox were tested.
* GCC 16.2.1 C++26 `-freflection`: `consteval`, `nonstatic_data_members_of`, access context,
  `define_static_array`, expansion statement and splice work on an already declared type. Take
  typed members and access checks, not general declaration synthesis or a second template evaluator.
* Jai [community examples](https://github.com/Jai-Community/Jai-Community-Library/wiki/Metaprogramming)
  (`#run`, `#insert`; design comparison only): generating an addition expression or a family of
  named accessors is easy. The former doesn't need insertion; the latter changes name lookup, depends
  on insertion scope and can need recursive expansion. Prefer an explicit generated module for this
  genuinely new API. No claim about a particular Jai compiler's containment or costs.
* Grail today: `sum<T>` over fields, concrete `row()` bridge, `N := row()` and `@assert`. Proposed:
  `const fn sum<T: record>(r:&T) -> u64 where all fields(T): u64` (sketch: exact-type predicate),
  same loop, directly callable on constant data. Adding a numeric field extends the fold; adding
  text fails the predicate at the call with a path. No duplicate list or macro needed. These designs
  need **not** produce different runtime code. For nonstructural behavior use a normal interface.

## Work and reuse

[`costs`](run.py#L130-L155) wraps `ld.lld` like `tools/cache-test.mjs`, counting `.probe.o` links
under `check --no-cache`. Rows use `f(x)=x+1`, unique arguments 0…N−1. Each edit is relative to
original text (last also removes the unrelated helper). Wall seconds are one exploratory run here,
rounded, without the counting wrapper; the runner asserts counts, not times.

Program | Cold | Unchanged | Add `z` | `+1`→`+2`
---|---:|---:|---:|---:
No calls | 0 / .034 | 0 / .033 | 0 / .035 | 0 / .034
100 module values | 1 / .260 | 0 / .037 | 0 / .036 | 1 / .104
8 inline `@f` | 8 / .633 | 0 / .087 | 8 / .449 | 8 / .303

So the batched path already meets the speed note's one-second incremental-over-baseline target on this
small cold case. Don't extrapolate to inline forms or long loops. Keeping native probes but fixing
serialization and keys would preserve native speed for heavy pure kernels; it still needs target
semantics on a different host, bounded execution, and exclusion of host authority even during editor
checks. No timing result here proves an interpreter faster on such work.

[Executable model](run.py#L158-L181), **not Grail counters**: 100 tile constants read a distinct
asset each, shared scale and target width, output `asset * scale + width`, cost five logical units
(three reads, multiply, add). Six passes: initial, unrelated edit, one asset, shared scale, width,
then lower per-root fuel 5→4. A cold oracle refuses every last-pass query. Of 600 queries:

Key and policy | Evaluations | Wrong answers or verdicts
---|---:|---:
Whole declared world, replay cost | 500 | 0
Omit asset, replay cost | 300 | 1
Exact reads, free hits | 301 | 100
Exact reads, replay cost | 301 | 0

This isolates two mistakes. Whole-world caching is a serious, simple **first implementation** if
all inputs really are closed. Recording reads saves 199 computations in this workload but has lookup
and storage costs; the model assumes known edges, no contention, and constant individual costs.

## Contract to prototype (not 0.6 syntax)

1. **One language, explicit roots.** `const` for a duplicable frozen value, `static` for one
   immutable shareable object; no hidden dynamic initialization. `@expr` forces evaluation or a
   diagnostic, never silently emits runtime work. An ordinary call remains ordinary. `const fn`
   is a checked public promise of evaluability on admissible inputs, not termination or freedom
   from traps; infer for private helpers, require across modules, publish checked bodies and their
   private dependencies with definition-site resolution, not newly public names. Runtime and
   compile-time calls share semantics. No `is_comptime` escape. Keep `@assert` with a literal message.
2. **Stratify queries.** Parse both target arms, select module declarations by manifest/target alone
   before lookup. Resolve signatures, concrete shapes, derives and predicates; check templates and
   eligible bodies, then evaluate demanded values (including every declared constant even unused).
   A body-level `@if` over closed facts checks only its selected arm. A dependent guard checks both
   under local facts; require finite equality/range predicates at value-parameter calls, not arbitrary
   CTFE as a type solver. Allow concrete computed values at generic call sites. Reject value, layout or
   elaboration dependency cycles with a path; ordinary recursion on decreasing data is allowed under
   fuel. Apply [generics](../generics/README.md)' growth-cycle rule before expansion. No reflection
   on inferred effects, availability of future impls, body text or caller scope.
3. **Sandbox by construction.** Interpret versioned, typed, ownership-checked, pre-optimization
   operations, including constant folds. Only direct certified calls and a closed set of intrinsics:
   fixed-width checked arithmetic (explicit wrap), comparisons, branches, loops, tagged matches,
   local mutation, frames/loans, records, arrays, deterministic vector/text construction and indexing.
   Keep normal loan, `Result`, cleanup and trap rules; report a taken trap with constant, stack and
   source site. Track initialized parts, generation and ranges; no observable addresses. Local scratch
   allocation is metered, not runtime allocator access. Reject unknown invocation **or cleanup** effects,
   user Drop initially, indirect calls, shared mutable state, randomized maps, unsafe, FFI, asm,
   handles, host calls including console, clocks, tasks and device operations transitively, before
   evaluation. A `deterministic` claim alone isn't a certificate. No fallback even for pinned trusted
   dependencies. Do not deserialize executable code from caches.
4. **Inputs and outputs.** Replace path-reading `@embed` with a logical asset ID declared in the
   package manifest. Build driver supplies immutable, size-limited, content-verified snapshots
   from granted package inputs only; no evaluator paths, ambient environment or arbitrary file grants.
   Resolve to packaged bytes, not joined paths or lexical containment; reject undeclared/missing,
   escaping and link-backed inputs in the importer. Use the *same* snapshot for hashing and every
   consumer. Explicit, typed target facts include ABI, widths, endian, features and layout queries;
   never consult host `sizeof`. Freeze to canonical, validated scalar/tag/field/length data; only
   immutable acyclic containers of those, no borrowed storage, identity, linear resources or user
   destruction. Lower references within static data via validated object slots; string constants
   use static views. Reject FP operations until a target-exact rounding, NaN, subnormal and contraction
   contract is implemented; permit explicit bit data. No host math shortcut.
5. **Bound all phases.** Version resource accounting: one unit per abstract operation plus units
   proportional to bytes read/copied/compared or frozen, not just loop backedges; independent limits
   on frames, cumulative scratch bytes, output, instantiations and generated nodes. Charge before
   allocation/expansion, including nested unroll products and recursive evaluation. Pin limits in the
   build receipt; root sets and totals in stable declaration order, never race workers for a last
   token. Deterministic per-root and package limits, first failing site plus stack, top consumers and
   actual/limit in diagnostics. Hits pay the cold logical cost; if remaining allowance is insufficient,
   replay uncached for the precise failure. External watchdog/OOM means failed build, not a semantic
   diagnostic or a cacheable outcome. Offer nothing like a dependency raising its own quota.
6. **Identity.** Start without persistent result reuse. Shadow-record a [Blood-style](../blood/README.md)
   evaluation node: schema/rules, certified implementation closure (including glue and selected and
   absent candidates), exact types, arguments, shape/access and nominal keys, target, declared inputs
   actually read and child results. Store canonical result, checked dependencies, resource vector and
   relocatable sites together. Revalidate full keys and policy/limits on every hit, not compiler paths,
   truncated hashes or positions. Validate only trusted local entries; recompute untrusted results.
   Recheck implementation when reads change; propagate *value* changes to consumers, trust and cost
   changes to admission even if bytes match. Same graph for inline, batch, interfaces, builds, tests
   and editor checks. Report reasons and total charges in agent edit receipts.

### Reflection and generation

Expose finite products and sums, not compiler internals. A descriptor carries a scoped owner type,
field or variant identity, declared order, name and opaque type witness. `x.@f` is an ordinary
checked place on that owner, **not** string lookup on any receiver (`member_name` ~44053 currently
returns a name). No runtime metadata by default. No private reflection by import: require an explicit
public shape export with all exposed members accessible, otherwise only the defining module can
iterate. Never silently skip hidden fields. Even an exported shape grants no private construction or
mutation rights. Restrict offsets to independently verified layout APIs, never native field order as
wire layout. Names/indices are not protocol tags.

Check a generic loop once with a fresh abstract field type and universal field predicate. For v1,
permit shared projections, no loop-carried loans from the field, and require preserved outer move
state across iterations (including zero). Varying-type folds use an interface common to all fields.
Outside a template, directly elaborate a concrete finite sequence. In both, charge and check the
expanded body, including residual runtime effects. Specialization can't launder unsafe, move, cleanup
or failure obligations. Use ordinary `match` for payload access; do not generate arbitrary identifiers.

Replace re-lexing by a closed set of hygienic builders for Eq, Ord, Hash, Clone, Debug and Default:
produce ordinary scoped items before coherence checks, with anchored library identities, fresh
binders, explicit visibility, site→attribute/member maps and deterministic printable expansion.
Generate bounds on the **actual field types**, repeat value parameters, reject conflicts and cite
failing paths at calls. No new unsafe trust. Use a single tag comparison plus same-tag match for
enums; use interface semantics on fields. Require total, Eq-compatible witnesses for ordered keys;
reject bare floats there pending a named total wrapper. `Default` must name an enum variant and
select declared defaults or explicit default witnesses, never silently pick by order. `..` still fills
only declared defaults. Ordinary library `impl`s using `@for` cover new codecs; postpone user derive
builders until they beat such implementations on a corpus. New declarations from schemas, C bindings
or offline shaders belong to separate, explicit pinned build steps with declared inputs, reviewable
outputs and normal rechecking. CTFE can prepare per-target tables, not certify ABI, discharge bounds
or bypass DXC and per-binary SPIR-V/DXIL validation.

## Price, rollout and falsifiers

* **Compile/check:** no probe link, startup or stdout parse, but interpretation, summaries, dependency
  tracking and expanded-body checks cost work. Large loops may be slower. Start scalar/control flow,
  then vectors and freezing under the memory/loan model, then sharing after store parity. Differential
  test against checked native **and** release on valid kernels, with independent expected values and
  target/layout oracles. Veto on one mismatch, ambient operation, nondeterministic charge/diagnostic,
  unbounded expansion, or cold/fresh/warm disagreement (asset edit of same size, undo, private body,
  added impl, target, lowered limit, job count). Require zero probe links for both forms. Retest 100
  cold and 100 inline calls within one second extra each here and the store's warm private-edit p95
  goal on a pinned host. If slow, optimize bytecode or coarsen validated reuse, not native fallback.
* **Runtime CPU/GPU:** no evaluator, registry, implicit init or dictionary in the program. Data,
  specialization and unrolling still cost binary space, i-cache, shader permutations and possibly
  registers. Compare text/table bytes, CPU cycles and device occupancy against hand-written checked
  code on matching outputs before claiming a speedup. Keep homogeneous loops ordinary; prefer a
  table to many specializations. No GPU execution or runtime speed measurement in this study.
* **Users/checker:** added public `const fn`, shape export, field bound, asset grant and explicit
  defaults; less convenience for type factories, DSLs and open-ended builds. Added abstract heap,
  typed serializer, accounting, universal field check and derivation provenance; no second token
  language or effect-polymorphic plugin API. If field predicates demand general theorem proving,
  retreat to concrete derives. Revisit restricted custom builders if multiple independent codecs
  still require duplicated field lists or external generation and a scoped prototype preserves all
  gates. The cache model is not that prototype, a soundness proof or a sandbox test.
