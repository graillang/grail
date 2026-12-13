# Modules are privacy boundaries; packages own identity

**Decision.** Make every declaration, import and record field module-private by default. Give
packages one explicit export table, not a global bag of files. Import by direct dependency alias;
re-export existing identities, never copy declarations. Require one coherent implementation per
interface/type pair, owned by the interface or outer type's **package**. Keep private error
inference; **never infer a public error contract from a body**. Compile against checked definition
records, not a stable native ABI. Resolve one version per origin/name/compatibility line with
deterministic bounded backtracking; builds only validate and replay the lock.

This extends [synthesis §§4–6](../synthesis/README.md), not a reversal. It **does** replace the
[flat, one-shot package plan](../../../../docs/design/package-manager.md#3-resolution), tighten
[visibility and resolution](../../../../book/chapters/modules.md), relax the module-level orphan
rule within one package and narrow [inferred errors](../../../../docs/design/inferred-errors.md).
Contain the lock and constructor holes before relying on private fields or package trust.

## Replay and observed results

From the repo root (Python 3 stdlib, Linux x86-64):

```sh
GRAIL=$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler \
GRAIL_HOME=$PWD GRAIL_JOBS=2 python3 research/experiments/foundations44/modules/run.py
```

```text
names: root order; alias last, re-export first; 17 falsely cyclic; modular cycle refusal
visibility: private operations rejected except implicit default; iface 17 carries hidden helper
impl: owner accepted; foreign, duplicate, blanket overlap, foreign inherent rejected
errors: public !u64 leaf edit breaks exhaustive client through ?; undo restores
packages: stale removal/path, incompatible dependency and external pub(crate) fill accepted
216 diamonds: greedy 84, search 134, floor 192, lanes 212, independent 216
```

[run.py](run.py) is the exact generator, command list and 0.6.0 snapshot. No program execution,
network or shared store. Each invocation gets a fresh cache except the single `errors()` history.
`both` writes `module NAME;` plus each body to `NAME.grl`, then `grail check --module-root .
--no-cache main.grl` (whole source) and `grail check --module-root . main.grl` (fresh modular).
Package checks run in a temp project without an explicit file. Status and diagnostic substrings,
not just any failure, must match. The last line is a model, not compiler output.

### Defects and regression rows

Study-local IDs. **!** proposed containment gate under the synthesis false-assurance criterion.
Y = safe client/source or ordinary project inputs; C = safe caller needs unsafe target. W = wrong
binding or false guarantee, P = precision/diagnostic, X = build failure, D = docs, M = safety risk.
No memory corruption inferred merely from permission to construct. Flip the bad rows, retain controls.

ID | Gate / impact / safe? | Exact witness and repair target
---|---|---
MOD1 | ! W Y | `visibility`: `@move pub struct Key {n:u64=5}` in `dep`; `use dep; fn main(){ k:=dep::Key{}; }` checks both ways. Reject as for `{..}` and `{n:7}`. A private default is not a public factory.
MOD2 | ! W Y | `packages`: path package `dep` exports `pub struct Key {pub(crate) n:u64}`; root `dep::Key{..}` checks both ways, `{n:7}` does not. Reject both. Check every omitted field against the actual caller **before** evaluating or synthesizing defaults. Keep ordinary same-package access.
MOD3 | ! W Y | `packages`: `grail add --path one --offline` locks dep 1.0.0. Delete the dependencies table **or** change path to `two`, same name/version. `grail check` still accepts `v:u64=dep::v()`; `two` returns bool. `grail update dep --offline` changes path, then check reports type mismatch. Refuse both stale states before checking. Keep new `<z>` missing-edge rejection and byte-identical unchanged update.
MOD4 | ! W Y | `packages`: after locking, add `grl-version=">=99.0.0"` to `one/grail.toml`. Check passes; root control fails. Validate every live manifest including path changes and refuse unsupported compilers.
MOD5 | – W Y | `names`: `dep::v` returns u64, `alt::v` bool. `use dep as d; use alt as d;` selects alt; `pub use dep::v; pub use alt::v;` in `mid` selects dep. Reverse each and the typed call flips. Reject distinct bindings of one name in both orders; keep single re-export. No documented tie rule found.
MOD6 | – P Y | `names`: `pub use dep::v;` plus a local `pub fn v()->bool {true}` in `mid`, unannotated caller: whole accepts, modular reports declared twice. Require duplicate at definition. A private target used through `mid` gets E0017 private vs E0002 unknown; diagnose at invalid export even if unused.
MOD7 | – P Y | `names`: `m1` → … → `m17` → dep, each `pub use next::v;`: “cyclic re-export” both ways. Keep 16 and accept 17, reject an actual repeated binding, not a hop count.
MOD8 | – X Y | `names`: main uses dep, dep uses mid, mid uses dep, bodies empty. Whole accepts as [documented](../../../../docs/design/module-resolution.md); default check refuses a `use` cycle. Process local strongly connected components (SCCs) together.
MOD9 | – P Y | `names`: `dep.grl` declares `module other;`; `use dep;` with an empty main checks both ways. Require the requested module, even unused. Keep absent-file error.
MOD10 | – D Y | Modules chapter says public record fields are all public. [Records](../../../../book/chapters/records-and-vectors.md) and `visibility` disagree: read, write, `with`, pattern, `..` of a private field rejected; public read passes. Correct the modules chapter.
S03 variant | ! M C | `names`: `pub unsafe fn v()->u64 {1}` → `pub use dep::v;` → ordinary `mid::v()` rejected whole, accepted fresh modular. Same lost obligation as [checker](../checker/README.md), not a new cause. Require rejection through any alias depth.

Source cross-checks (pointers, not a proof of emitted behavior): `compiler/native.grl`
`init_fill_access` (~45396) exempts every nonzero visibility; the default loop (~45936) calls it
only for explicit fill. `add_reexport` (~37050) ignores a second entry; `resolve_reexport`
(~16282) calls more than 16 hops a cycle. `compiler/pkg.grl` `lock_check_root` (~4762) checks
presence and some version requirements in one direction; `plan_at` walks lock nodes and checks
`grl_version_ok` on the root, not every dependency. That contradicts the [package
reference](../../../../docs/packages.md) and [book](../../../../book/chapters/packages.md).
For 0.6.x validate graph equality and compiler constraints or refuse unvalidated plans; don't
silently update in `check`. Invalidate old validation results, including cached successes.

### Controls worth retaining

* `names`: first root wins; swapping roots changes type. A named input wins over the root in
  low-level `--check`. Plain member import is not an export. `packages`: two modules named dep
  rejected even across packages. A sibling may wrap a `pub(crate)` function; `pub use` does not
  make the function callable outside the package.
* [Generics](../../../../book/chapters/generics.md): `coherence`'s concrete `impl dep::Val for
  typ::Key` works in typ, not main. Duplicate and `impl<T> Val for T` overlap rejected, as is a
  foreign inherent impl. No inference that all generic overlaps are decided correctly.
* `visibility`: `check --interface out`, `iface dump` and `iface roundtrip` give format 17,
  identical round trip, public template text plus `hidden` signature (`public=0`). Generic calls
  work; direct calls to hidden fail. Changing its return from 2 to 4 changes the dump but nothing
  before `source-hash`. This is surface stability, **not** object reuse or behavioral equivalence.
  See [separate compilation](../../../../docs/design/separate-compilation.md), [incremental
  checks](../../../../docs/design/incremental-compilation.md), [earlier primitive module
  evidence](../../../evidence/modules28-20261030/README.md) and [review](../review/README.md).
* `errors`: dep `pub fn read()->!u64` returns 3; mid's same signature returns `dep::read()?`;
  main matches u64 only. Changing just 3 to `Bad{n:0}` with `pub error Bad {n:u64}` already
  declared breaks main with E0011. Undo restores acceptance, including in the warm sequence.
  Adding `e:dep::Bad` passes. Private Bad fails at the producer. Correct under today's rules,
  but **a body edit changed two public contracts**. The [book](../../../../book/chapters/enums-and-errors.md)
  describes open dynamic calls; this sample is static.

## Why these package rules?

`model()` enumerates all 6³ = 216 labeled diamonds: app needs codec and `bridge ^1`; bridge
1.0 and 1.1 each need codec. Each of those three codec requirements independently permits one
of `{1.0}`, `{1.1}`, `{1.0,1.1}` or their major-2 counterparts. Patch zero throughout. Fresh
resolution, full index, **no values exchanged** between the two codec users. These counts are
policy comparisons, not observations of rival binaries or incidence estimates.

Policy | Satisfies original constraints | What it buys or loses
---|---:|---
One name, newest bridge then intersect codec (0.6-like) | 84 | No search. A locally good bridge can preclude a solution.
One name, try older bridge too | 134 | Search fixes 50 but still forbids different majors in unrelated branches.
Major paths, minimums only (Go-like) | 192 | Picks bridge 1.0 and max of minima per major. All 216 have a floor solution, but 24 exceed an original exact requirement. Go doesn't promise upper bounds.
**One per major, newest bridge then retry** | **212** | 24 second attempts, 4 real same-line conflicts, 120 solutions with two codec versions. At most two bridge searches *here*.
Independent highest edge pins, dedup equal versions (Zig-like graph) | 216 | 156 solutions with two versions. Supports all four extras at the price of distinct same-line identities. Pin choice modeled here, not Zig semver behavior.

Example: direct `=1.0`, old bridge needs `^1`, new needs `=1.1`: prefer older bridge, share
codec 1.0. Both bridges need `=1.1` instead? Refuse. Two independently pinned copies would
make `codec::Packet` unusable at `bridge::send(Packet)` despite matching paths and major;
even private users might get two registries or runtimes. For explicit major 2 alongside major 1,
accept both packages but require a conversion if that call crosses versions. Don't backtrack
based on type errors. A package owning a process singleton or foreign symbol set must declare a
unique link provider; a second provider is a resolution/link error even across majors.

* Take [Rust's crate coherence](https://doc.rust-lang.org/reference/items/implementations.html#trait-implementation-coherence)
  and [Cargo's search and compatible-version unification](https://doc.rust-lang.org/cargo/reference/resolver.html),
  not the historical Grail note's characterization of Cargo as one version per name without search.
  Keep Grail's simpler outer-head rule rather than adopting the full covered-parameter calculus.
* Take explicit incompatible paths and predictable offline builds from [Go modules](https://go.dev/ref/mod#minimal-version-selection),
  not a blanket minimum-version promise. Take [Zig's explicit module wiring](https://ziglang.org/learn/build-system/)
  for direct dependencies, not arbitrary build-program execution to discover import edges.
* [Swift access control](https://docs.swift.org/swift-book/documentation/the-swift-programming-language/accesscontrol/)
  makes package/module engineering convenient; implicit module-wide sharing is too broad for
  `Key`. Borrow [library evolution's](https://www.swift.org/blog/library-evolution/)
  separation of importable contracts from implementation details. Don't make a field offset
  lookup or unknown enum case necessary for rebuilt-from-source packages. Don't admit Swift-style
  retroactive foreign conformances: two unrelated adapters for the same Pair/Hash would meet
  only when linked. Require wrapper types or explicit strategy arguments.

### Resolution and lock specification (proposed)

1. Assign a **line** at each edge: major for ≥1, `0.minor` for nonzero minor, exact `0.0.patch`
   otherwise. Requirements are intervals or pins within one stated line; reject ambiguous `*` or
   cross-line ranges. Exclude prereleases unless named. Identity family = canonical origin
   (registry ID, repository or workspace-relative path), declared package name, line. Never
   infer origin from a local spelling. Different origins of one name require explicit root
   approval; no transitive source replacement. Two direct lines need distinct aliases.
2. Resolve against a fixed index snapshot. Choose pending family in canonical key order, accumulate
   incoming ranges, try locked satisfying versions first except requested updates, then eligible
   versions descending (no new yanks). Each choice adds that candidate's edges; undo them on
   conflict, memoize incompatible choices, return first complete solution. Diagnose both dependency
   chains or report **budget exhausted**, not unsatisfiable. Search can be exponential; bound
   deterministic candidate expansions, expose a raised budget. Reject package cycles (one build,
   trust and publication unit instead); allow local module cycles. No resolution in a compiler run.
3. `grail add` previews a direct edge, resolves, fetches and validates before committing manifest
   and lock as one recoverable transaction. `update alias` unlocks that family, keeps unrelated
   pins fixed and asks to widen the update set on conflict; bare `update` refreshes all. `lock`
   here means the artifact `grail.lock`; propose `grail lock --check` for CI. Record sorted
   alias→family→exact instance edges (normal, root-dev and build/target roles), normalized
   requirement inputs, root, solver/schema, target/configuration, compiler constraints, snapshot,
   immutable git revisions, archive and extracted-tree digests. One production solution; dev edges
   extend without changing production pins. No dependency dev graph. `fetch` fills only locked
   content; offline refuses missing inputs. No fallback to ambient search paths.
4. Before **any** check/build/test or hit, verify exact graph closure in both directions, including
   removed/extra nodes, origin, version, policy, every manifest/constraint and selected tree.
   Recompute from locked manifests, not a second solver. Path source edits are live: hash current
   inputs into the build root; changed resolution inputs require a lock refresh. Releases must
   vendor and pin them or refuse. A digest isn't authentication: enforce [Blood's trust
   policy](../blood/README.md) transitively, including generated code, build tools and target
   binaries; no new unsafe privileges through deps, aliases or cache reuse. Verify pinned trusted
   leaves and provenance against an independently approved root, not the candidate lock itself.

## Language and implementation proposal

### Resolve once; enforce access at every operation

Proposed spelling for a package's `src/api.grl` and a consumer:

```grl
// api.grl: public root of package codec
pub use self::wire::{Packet, DecodeError, decode};
// app, manifest alias c for codec
use c::Packet;
use c::decode;
```

* One canonical, case-exact path below `src/` per module, path defines the name. Reject duplicate,
  case-colliding, escaping or symlinked inputs. No separate module declaration needed. `self::`
  starts at this package, `std::` at the pinned standard package, other roots are declared direct
  edges. An app is a target in its package; a loose file gets a synthetic package rooted beside it
  with std only as external dependency. No ordered search, implicit ambient host or guessed std
  extensions. Record even prelude edges. Use the same parsed headers in CLI, editor and checker.
* Plain `use` binds only named items or an explicit namespace alias. No wildcard or transitive
  scope injection. `pub` makes an item eligible for export; only public paths from `api` are
  external. `pub(package)` is package-only. Re-export checks access and audience at **each** edge,
  cannot widen or rename away an obligation. Alias points to original nominal anchor; record
  the path separately. One binding per spelling in a scope; report both sites, never use order.
  Resolve re-export edges with visited/active sets; cyclic aliases without a definition fail.
  Public signatures, bounds, error variants, associated witnesses and exposed defaults must have
  externally expressible contracts. A foreign public type needs a reachable public path, not
  permission to import its whole package. Hidden field types may stay hidden.
* `pub struct` doesn't open fields. Literal creation requires every field accessible; `..` only
  declared accessible defaults. Apply this to generated/derived operations too; no implicit
  Default factory. `with` requires a legal copy of the base and writable named fields; patterns
  may not expose private parts or bypass Drop/linear obligations. Invariant types hide all
  invariant-dependent writes, including via mutable loans. Closed public enum/error alternatives
  and interface requirements are part of the type, not independently private; use an opaque
  record and methods for sealed construction. Items in impl blocks follow ordinary visibility
  except interface witnesses, which implement the interface's contract.
* Package owns an impl if it defines the interface or outer nominal constructor after alias
  expansion. Primitives, references, projections and bare parameters confer no ownership.
  Inherent methods only in the type package. This lets `codec/ops` implement `Hash` for
  `codec/wire::Packet` **without** gaining wire's private access. Index all package impl heads
  independently of imports; no private opt-in witnesses. For each interface, freshen and unify
  candidate heads including blanket heads; reject possible overlap even if bounds look disjoint
  today. No specialization priority. Compare associated types and call/drop contracts at the
  witness. Orphans alone don't prevent owner blanket vs downstream concrete overlap. Check
  dependency indexes at publication and composition, including target selections. Method sugar
  uses explicit interface scope, diagnoses ambiguity; fully qualified selection still names the
  unique witness. No user override of structural transfer or compiler-owned safety predicates.

### Errors are part of the API, not body fingerprints

Allow a private `!T` convenience for a closed inferred tagged Result inside one module. Solve
recursive groups locally, require an annotation when unknown. Every wider boundary (package,
public, interface, exported callable type, including generic and dynamic dispatch) spells
`Result<T, E>` with a nameable declared upper bound, e.g. `Result<u64, ReadError>` where
`ReadError` is `enum { Bad(Bad), Io(Io) }`. Both producers in `errors()` would declare the same
`E`, **two annotations**; even if only Bad occurs, a client must already handle Io. Changing the
body within the bound needs no client typecheck. Adding Timeout outside it requires an explicit
map or a reviewed breaking contract change. `?` propagates matching errors, no inferred `From`.
No accidental open `anyerror` via dyn. Use an explicit stable report value for intentionally
opaque diagnostics, charging allocation/cleanup. Preserve cancellation/timeout distinctions,
must-handle and linear payload rules. Inference across exports buys smaller immediate matches but
breaks clients on a body edit; opaque-only loses exhaustive recovery. Generate annotation and
mapping suggestions from local inference, never commit a wider contract silently.

### Separate compilation, cost and interactions

1. Bind nominal anchors to the selected package slot (family, exact version, module, kind, name,
   disambiguator), not alias, absolute checkout, file order or raw tree digest. Enforce one
   realization per slot in a build. Bind immutable source and graph digests to the build receipt;
   do not put the **whole** lock or every private edit in every signature. Validate each cached
   read against this realization, including negative lookups, export paths and applicable impl
   sets. Different lines never share anchors, even with byte-identical source.
2. Collect headers per SCC, resolve all signatures before bodies, verify summaries to fixed point,
   publish atomically after validation. Separate importable names from sealed checker/layout data
   and lazy checked template bodies. The latter use **definition-site** access, never caller
   names or authority. Publish versioned, target-bound canonical records in [the definition
   store](../synthesis/README.md#5-cross-study-redesigns-to-test); hash groups in anchor order,
   compare full encodings, fail closed on missing fields. One schema for imports, review and
   conditional agent edits. Include field order/default recipes, privacy, safety, binders,
   refinements, predicates, grants, callback retention, transfer, invocation **and cleanup**
   effects, Drop and linear obligations. Private layout edits may change Send, ABI or glue:
   recheck their readers even without an API spelling change. No opaque binary-only trust.
3. Parallelize independent SCCs and bodies. Recheck changed reads, not all importers of a helper.
   Specialize templates on demand with full arguments, selected impls, layout/glue, constants,
   CTFE inputs, target/features and inline dependencies; no new implicit dictionaries. Keep
   positions relocatable and link exactly one compatible provider for every descriptor, thunk,
   static, object and verified C symbol. Regenerate per-target GPU wire evidence and permutation
   inputs; no host layout inference. An implementation-only edit still dirties reachable tests
   and possibly code/link; emit contract/trust diffs and evidence, not a semantic-equivalence claim.
4. Publish a checked compatibility diff against the prior release on each supported target:
   narrowed access, lost capabilities, new obligations/effects, changed closed alternatives,
   conflicting impls or changed exported type identity require a new line. Compare corresponding
   anchors across releases with an explicit old→new package mapping, not literal version equality.
   Report additive changes too. This tests source contracts, **not** behavioral semver or binary
   stability. Rebuild native consumers on ABI changes; use verified explicit foreign boundaries.

Costs: one visibility word per exported item/field and one root entry per public path, explicit
aliases for collisions, occasional adapters and named errors. SCC discovery is linear in graph
size; overlap checks worst-case quadratic in impls per interface plus unification, indexed by
head with a blanket bucket. Lock replay reads graph plus verified bytes; no search. More keys,
lookup dependencies and template storage; less invalidation for private edits. No required runtime
module lookup, wrapper call for re-exports or GPU dispatch overhead. Duplicate majors can duplicate
code, state and kernels; wider error envelopes can increase move/return costs. Measure those,
don't assume zero cost from static typing.

### Falsifiers and limits

* Require check parity (including code, message and span) whole/fresh/warm, reuse off/on, edit and
  undo. Extend rows to nested/generic defaults, impl insertion/removal, changed transitive aliases,
  true cycles and provider swaps. Any leaked constructor, missing safety bit, stale impl, reused
  trust approval or mismatched linked provider vetoes reuse. Preserve S01–S08 and V11/V19 gates.
* Permute manifest/index order under a fixed snapshot, relocate, interrupt an update and build
  offline from the same lock; require identical choices or deterministic refusal. Differential-test
  against exhaustive small graphs. A missed solution within budget or silent constraint violation
  fails. Revisit one-per-line if real isolated graphs often require conflicting same-line pins;
  revisit search if measured update costs dominate. Compare cold build and warm p50/p95, bytes,
  memory, code size and hardware throughput against checked baselines and the synthesis's 32 ms
  private-edit target. Coarsen invalidation if validation is slower than recomputation.
* Single compiler/host. No registry, git fetch, hostile store, ABI evolution, runtime or GPU
  experiment. Only path dependencies tested in CLI; no claims about live ecosystem frequencies,
  solver scaling, guaranteed speedups or proof of soundness. New syntax and algorithms are proposals.
