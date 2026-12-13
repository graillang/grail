# Two Bloods: adopt a definition store, not definition hashes as the language

| Idea | Verdict for Grail | Why, against [wave 1](../) and wave 2 |
|---|---|---|
| Per-definition typed store (anomalyco); canonical content (jkindrix) | **Adopt** | Extend semantic identity to a versioned graph of **different** check, code, position, link and evidence keys. A3, A8, G1 and drop D5 need different invariants. |
| Hash imports, name-free nominal identity, live code replacement | **Reject** | Keep text, names, nominal types and explicit dependencies. GAP-11 and name-based resolution below; a replacement also owes live values their old layout, effects and drop glue. |
| Edit receipts and affected tests for agents | **Adopt** | Extend [review](../review/) with exact before/after roots, invalidation reasons, test inputs and provenance; same interface need not mean same behavior. |
| Millisecond rechecks | **Adopt** | Measure edit-to-correct-answer distributions and work counts. Grail already has fast body hits, including a false hit. No unconditional 32 ms promise. |
| Zero handwritten unchecked code in ordinary packages, including agent output | **Adopt** | Enforce a checked dependency policy with a positive inventory of trusted leaves, not a keyword count. |
| Remove `unsafe` even at the trust boundary | **Reject** | A service declaration can move trust but cannot prove an external ABI or retention promise. Keep A2, [FFI](../ffi/) contracts and [memory](../memory/) leases. |
| Typed service needs, failures and test providers | **Already covered** | Explicit grants, [effects](../effects/) on call **and drop**, tagged `Result`, [async](../async/) virtual time and static policy arguments. Use spy providers as test fixtures, not implicit authority. |
| Static bounds/overflow proofs | **Already covered** | [Witness](../witness/) validates hints; keep checks otherwise. **Reject** a general refinement solver mandate: no demonstrated need or cost model. |
| Safe fixed-width SIMD over slices | **Adopt** | Prototype as checked library primitives plus proof reports, not unchecked loads. The bgrep example gives a real target for the witness work. |
| Lexical ownership, no GC, linear/affine resources | **Already covered** | [Drop](../drop/) covers normal exits and aggregates; [allocation](../allocation/) keeps one heap and explicit storage. No evidence for allocator effects as ambient selection. |
| Implicit copies instead of places and loans | **Reject** | A4, [closures](../closures/) and GAP-19: a snapshot and a loan are observably different. |
| Generations in pools, marks and memory tests | **Already covered** | Allocation and memory already want them. **Reject** replacing [edge-sensitive loans](../loans/): liveness is not exclusivity, thread safety or provenance. |
| Algebraic handlers / resumable user control | **Reject** | [Core](../core/) and async already distinguish one-shot internal control from policy calls. Jkindrix doesn't demonstrate general continuations. |
| Julia-style open multiple dispatch | **Reject** | Keep [generics](../generics/) static and sharing explicit. New candidates can change resolution, effects and invalidation at distant calls. No running dynamic precedent here. |
| Self-hosting, native CLI wins as design tests | **Already covered** | Keep bootstrap and workload comparisons. **Reject** inferring safety, a backend choice or a language speedup from either. |

## Evidence: anomalyco, not jkindrix

Snapshot 2026-12-13. [GitHub README](https://github.com/anomalyco/blood/tree/16bcbeefbb553d971d6462f554e00de412a9af95)
plus license, issue template and security policy; **no compiler or library source**. “Next week” is
their announcement, not an observed release date. Read the [home page](https://blood-lang.org/),
[llms-full.txt](https://blood-lang.org/llms-full.txt) (SHA-256 `4a6a205dd9a3…`), the five linked
pages below, [Markdown versions](https://blood-lang.org/llms.txt), [changelog](https://blood-lang.org/changelog)
and installer text. The HTML examples and bench notes add material **not** in the combined text.
Below, “shows” refers to published excerpts, **not** a build of those excerpts.

### Zero unsafe: what crosses the boundary?

The [bdu](https://blood-lang.org/bdu) “one syscall a batch” tab is more informative than the
slogan. `apps/bdu/scan.blood:43–48,851–874` (page data `bduSpec-_kRSnquA.js`) shows:

```text
shareable extern service DarwinBulkSys {
    @target(os = "macos")
    priv fn getattrlistbulk(
        dirfd: i32, mut attr_list: DarwinAttrList, mut buf: [u8], options: u64,
    ) -> i32 fails { std.os.Errno } = "getattrlistbulk";
}
```

The caller `needs { std.os.Libc, DarwinBulkSys }`, sizes/zeroes storage, borrows the fd,
extracts `raw_fd()`, makes a bounded mutable slice and calls with `?` under `try`. Linux shows
`DirFd.statx_in` with a `StatxBuf`. This is evidence of **FFI**, even with no C source and no
`unsafe` syntax. A compiler could expand the slice into address and byte count, enforce exclusive
call duration, capture errno immediately and synthesize a checked result. The excerpt doesn't
show who proves the C prototype, struct layout, initialization, pointer lifetime or that only
correct declarations can bind a symbol. Nor does a `shareable` label establish thread safety.

**Static cross-check.** Fetched `https://blood-lang.org/releases/<tool>/latest.json` and
`v<version>/SHA256SUMS.txt`, checked SHA-256 of the `linux-x86_64` archive against both, read
only its regular tool member as data. Same publisher, not independent authentication. No install,
execution or `ldd`. `file`, byte count, `readelf -SW -d -p .comment -p .blood_blame`, `nm -D -u`
and `strings` on the stripped x86-64 PIEs:

| Tool | Release | Archive SHA-256 prefix | ELF bytes | `.blood_blame` bytes (hex) |
|---|---|---|---:|---:|
| bgrep | 0.1.7 | `586cddd2dbc5` | 3,116,040 | `1c734` |
| bfd | 0.1.2 | `6b6a4e77f233` | 1,743,888 | `15581` |
| bdu | 0.1.1 | `13c41889e174` | 1,596,640 | `14b57` |
| bjq | 0.1.1 | `2b5ce4d23f9c` | 2,411,472 | `1624c` |
| bawk | 0.1.1 | `c2a4655fe068` | 1,596,336 | `f0ff` |

* All five need `libc.so.6`, `libm.so.6`, `ld-linux-x86-64.so.2`; imports include
  `__libc_start_main@GLIBC_2.34`, `syscall`, `getdents64`, `openat`, `read`, `write`, `mmap`,
  `malloc`, `posix_memalign`, `realloc`, `free`; bgrep/bfd/bdu also import `pthread_create`.
  No separate dynamic PCRE2 or compression library listed. This rules out literal “zero C
  dependencies” on Linux, **not** “no C files in this application”. In fact bfd and bawk's
  pages acknowledge system linkage. Imports don't tell us which paths run or exclude static code.
* `readelf -p .blood_blame` on bgrep shows `std.rt.arena_alloc#70143e336971` (same in bdu),
  `std.rt.slab_alloc_segment`, `std.rt.buf_alloc_checked_aligned`, `std.rt.ffi_cstr_resolve`,
  `std.rt.scope_unwind_wait` with similar suffixes. `strings` includes `arena_out_of_memory`,
  `BLOOD_RT_POISON=1`, `blood trap: … index … out of bounds for len …` and failure site formats.
  Consistent with pooled storage, some dynamic checks, cleanup machinery and a compact site
  dictionary. Not proof of an allocator algorithm, unwinding, stable content IDs or A8 separation.
  GCC 13.3 in `.comment` throughout, also Ubuntu clang 18.1.3 in bdu: linked objects can leave
  these marks. Neither those nor an `llvm` string identify the compiler backend.

**Plausible construction, not established implementation.** Seal a small primitive set: obtain
aligned owned blocks from the host, split them into checked disjoint spans with initialized
lengths, move buffers on growth, prohibit outstanding views on free/reset, lower typed I/O to
borrowed buffer calls, and lower checked vector operations to target instructions. A safe-source
runtime could do the rest, including slab reuse, with deterministic destruction instead of tracing.
A safe-source compiler can manipulate trees and emit machine code, IR or Wasm as bytes; a seed
compiler can bootstrap it. None of this requires a lexical escape hatch. None proves the primitive
implementations, linker, host imports or seed safe. The site claims native and Wasm; these are
native samples only. The no-GC, no-RC, self-host and whole-source absence-of-unsafe claims remain
unaudited.

**Grail action.** Make “no new trust” a build policy: reject raw operations, new unsafe claims,
extern declarations and bypasses through imports/generated code outside explicitly approved
modules. Print the transitive trust list (primitive, contract digest, provider, target ABI check,
foreign binary and reviewer), and fail closed on unknowns or changed pins. Check policy even on
cache hits. This is distinct from denying ambient host authority. Keep `unsafe fn` obligations
through coercions and interfaces, separate local blocks even inside them; gate `cfn` too (F1).
Only generate safe wrappers after target C checks (F2–5) **and** audited extent, initialization,
retention, release, thread and drain contracts. A service name proves none of these. Hide fields
used by those proofs (allocation D1, concurrency C3/C4). This reduces the surface agents touch;
the trusted base still includes the checker/cache, lowering/backend, runtime and primitive bodies,
bootstrap/build chain and the relevant host/foreign contracts and implementations.

### What the examples buy

* **Effects.** `needs` could be a statically propagated set of required services, `provide` a
  lexical provider substitution specialized at compile time, `fails` a typed failure set lowered
  to tagged outcomes with `?`/`catch`. [bgrep](https://blood-lang.org/bgrep) shows `collect_files`
  needing Fs and Env; `WalkSpyFs, EmptyEnv` test order **and call counts** without disk. The
  home demo rejects missing Net. Try the same test with explicit Grail policies and grants; a
  mock must not erase its own allocation, clock, block or suspension facts. Keep `block` and
  `suspend` distinct, track captured cleanup even on non-invocation (core's four false proofs),
  and carry capabilities across erasure. A demo doesn't establish transitivity, non-bypass,
  static dispatch or that all failures are handled.
* **Values.** [bfd](https://blood-lang.org/bfd) shows `recur(move next_act)` and mutable arguments;
  bgrep shows `linear enum Load`, `match move` and consuming `close_quiet(move fd)` in both
  fd-bearing arms. Unique owners with scoped access, moves for large values, small inline copies
  and borrowed reads suffice; independent values need not imply deep copies. No published alias,
  escape or copy-cost rules here. Preserve single-evaluation left-to-right places with a base loan:
  reject a conflicting mutation in a later index rather than silently snapshot (recommendation on
  wave 1's open question). Use explicit `copy`/`move` captures, inferred field loans, `FnOnce` and
  loans lasting through cleanup. [Indexing](../indexing/) measured 4,096 bytes copied for an
  8-byte read. Linear close on normal exits cannot replace drain before frame release on traps.
* **Refinements.** bgrep's prefilter loops on `starts - at >= 32`, loads two `u8x32` slices,
  intersects masks and checks candidates. Prototype `load32(slice, at)` with checked fallback.
  Prove `at ≤ starts ≤ len` for **each** slice and `32 ≤ starts - at` before eliminating checks:
  then `at + 32 ≤ len` also excludes overflow. The home diagram's `pos + 32 <= len` alone is not
  a license to assume the addition safe. Tie facts to the exact descriptor/version; invalidate on
  alias writes, growth and suspension. Report retained checks and proof reasons. Keep A10 checked
  in every profile. Local range analysis could explain the example; no evidence here for general
  predicate types, a particular solver or the absence of checks in the hot loop.

### Speed claims: vendor measurements, not replications

| Published result | Plausible work avoided; reason not to generalize |
|---|---|
| [bgrep](https://blood-lang.org/bgrep) 1.15–1.99× vs rg 16 on repo, 3.26× on 40 `.zst` files | SIMD literal rejection before regex, parallel chunked `pread`, bounded reorder queue for sorted output, in-process decompression. M5 Max, 2,530 files, warm, 0.1.5, unsorted timing vs sorted parity. Page reports losses including 78.9 vs 4.4 ms on a repeat pattern; missing PCRE features and encodings. |
| [bfd](https://blood-lang.org/bfd) 62.3 vs 149.7 ms vs fd 10.5.2 | Directory work stealing, literal fast path, lock once per 64 KiB flush. Warm 373,809 files, eight vCPUs; separate single-thread corpus. ASCII case fold, depth cap. |
| [bdu](https://blood-lang.org/bdu) 125.3 vs 897.3 ms vs GNU du | Batched directory reads, deferred stats, parallelism: eight cores vs one, **923 vs 900 ms CPU**. Only 1.12× vs dua, within stated noise. Hardlink assignment can differ by directory. |
| [bjq](https://blood-lang.org/bjq) 13–30× vs jq 1.8.2 | Compile field chains to byte scans without a DOM, stream when possible. Not the explanation for every row: `select` uses the general evaluator. Four warm generated NDJSON cases, 0.1.0; `from_entries` ~1.8×, reverse buffers, no `--stream`. |
| [bawk](https://blood-lang.org/bawk) 18/18 vs matching outputs | Recognize specific programs in bytecode, chunk filters, split fields lazily with SIMD, lazy DFA, register VM otherwise. Single thread; startup slower than system awk, 12/512 GoAWK differences. |

Reuse the **method**: freeze tool versions, CPU features, input and output sinks; compare bytes,
exit status and resource counts, include negative and fallback workloads, run serial and parallel,
cold and warm separately. Headline and detail versions differ even within `llms-full.txt`;
e.g. bfd overview 0.1.1 vs section 0.1.2. These are algorithm and workload hypotheses, not a
reason to change Grail semantics, adopt an arena parameter or relax checks.

## Evidence: [jkindrix/blood](https://github.com/jkindrix/blood/tree/3ceccbd2d0a57d43bf6d45a197fdc90d553eddf2)

Read [KNOWN_LIMITATIONS](https://github.com/jkindrix/blood/blob/3ceccbd2d0a57d43bf6d45a197fdc90d553eddf2/docs/KNOWN_LIMITATIONS.md)
(2026-12-12) and the **selfhost** paths at that commit, not the fallback Rust compiler or just
the specs. LLVM 18 tools absent; no build, tests or seed execution. The project's reported
three-generation fixed point and 736 goldens do not exercise every feature at compiler scale:
it reports no use of hash imports, effects or linear types in the compiler as a client, and
uses `@unsafe`. Its calculus proofs aren't compiler proofs. GAP-16 even documents imported-body
errors downgraded to warnings. Keep Grail's uncached/fresh/warm agreement gate.

### Where the hash goes (`src/selfhost/`)

1. `content_hash.blood:187–221` runs BLAKE3-256 over `canonicalize_fn_body`. Good start:
   `canonical.blood:297–314,701–735` indexes bound locals via a de Bruijn environment, writes
   parameter and return types and the expression, not the function spelling. But `Path` writes
   **`resolved.def_id.index`**, ADTs also write indices (216–218), methods write symbol numbers
   (451). This supplies a concrete mechanism consistent with GAP-11: adding an unrelated function
   left `sq` stable but changed its caller `659c31a35550` → `cdaa6fda3a8b` and a recursive hash.
   Conversely, editing a callee in place need not change the index. `FnSig.effects` exists
   (`hir_item.blood:112`) but isn't emitted as a signature field here. No digest can restore
   omitted inputs. The separate `hash_mono_instance` helper appends `0xff` and type-name bytes;
   found no selfhost call site. Not evidence of complete specialization identity.
2. `main.blood:5999ff` matches bodies to functions, emits hashes, optionally stores **expanded
   source slices with an empty dependency vector** and adds names. `codebase.blood:295ff`
   scans a local name index for a unique prefix and returns a **name**; `hir_lower.blood:881ff`
   may load a record by name if absent, `:466ff` resolves in scope or loaded modules. Not a
   verified immutable closure. `corpus/identity/main.blood` also declares `mod mathlib;`.
   The older demo account must be read with GAP-11's fresh-store failure. No automatic eviction;
   storage can precede downstream link failure. Don't promote a partial build to successful evidence.
3. Distinct build path: `build_cache.blood:233–256,309–324,349ff` folds paths and file contents
   into 64 bits and mixes compiler metadata; `main.blood:4123,5396` uses cached IR/module keys.
   Hash emission is not a demonstrated per-definition incremental type checker.

### What generations actually check

* In `src/selfhost/codegen_place.blood:864–905` a fat-reference dereference extracts the
  generation, skips zero, otherwise calls `blood_validate_generation` and branches to a stale
  path on mismatch. `codegen_builtins.blood:1523,1585` lazy-registers String buffers exposed as
  `&str` or byte slices (packed generation and length). Trust the call sites over stale comments
  saying this is disabled. `codegen_term.blood:150–327,400ff,479ff` filters saved generations
  by liveness at `perform` and emits validation around return/resume. Checking dead temporaries
  previously gave false positives (GAP-1). Useful for a Grail **debug** suspension check; include
  references needed by implicit destructors, not just explicit reads ([drop D1](../drop/)).
* `runtime/blood-runtime/alloc.blood:117–153,400–469,494–509,696–719`: open-addressed
  heap registry by address, then newest-first region range scan. Free of tracked heap/lazy storage
  increments the generation before releasing it, retaining metadata. `rt_region.blood:234–262`
  changes the recorded generation and normally unmaps the region. Misses validate (stack, interior
  fields and foreign pointers rely on other reasoning); bypass mode and heap sentinel −1 also
  validate. GAP-7 isn't one uniform overflow rule: `next_gen` panics at the reserved range, heap
  unregister rejects frozen/persistent markers, region destroy still has a −1 branch. Do not
  assume wrap safety or universal coverage. GAP-20 describes separate local-return rejection.
* Even an ideal oracle for live allocations accepts two writers to the same **live** slot. It
  cannot justify `noalias`, freeze a descriptor, validate initialized bytes or prevent concurrent
  free between check and use. Keep deterministic edge-sensitive loans, eager range leases and
  [concurrency](../concurrency/) drains. Use opaque `(pool identity, slot, generation)` for
  revocable handles, validate under a borrow/lock and return a tied loan; retire on exhaustion.
  This costs metadata and checks where wanted, not on every pointer. Allocation's slow existing
  `lib/arena` also allocates per insert; its timings don't isolate generation costs. GAP-19's
  `&v[0]` reads a **copy** after mutation: not evidence that a live element loan survived growth.

**Other pillars.** The repo documents linear/affine consumption checks; adopt no broader default
than Grail's affine values plus normal-path obligations through containers, moves and captures.
User effects are checked but builtin IO can appear under `pure` (GAP-17); handler results wider
than eight bytes hit E0806 (GAP-15). Immediate return/flag and `setjmp`/`longjmp` abort aren't
stored or multi-shot continuations. They don't settle cancellation, loan retention or exact-once
cleanup. GAP-18 reports static `impl` overloads, not free-function families or runtime multiple
dispatch. A versioned function table swap test is not ordinary dispatch. Keep explicit closed
sums, static bounds and opt-in `dyn`; neither handlers nor dynamic dispatch are needed to fake a
clock. The reported pthread layer isn't a substitute for scoped stackful tasks.

## Proposal: one graph, different questions

Anomalyco says “one definition per hash”, 32 ms for a one-file edit, cached checks and tests
per function. Even its [bgrep build tab](https://blood-lang.org/bgrep#bench) (`bgrepSpec-DRaMFDG-.js`)
has **0.14 s** for one-line check, 0.25 s dev and 1.12 s release with an earlier compiler.
Different workloads/versions can explain both. No published 32 ms input, invalidation trace,
cache state or end-to-end protocol in these materials. Here's a design that **could** work.

1. **Name and bind first.** Keep a stable nominal anchor (package/module, declaration kind,
   qualified name, disambiguator) distinct from content. Local binders by scope and slot, including
   fresh lifetime namespaces for A1; never session IDs. Preserve public names, field/tag order,
   evaluation order, all meaning-bearing attributes and literal types. A private alpha rename can
   be free; a public rename must at least change resolution. Record name lookups, absent candidates
   and applicable impl sets too. Hash recursive strongly connected components together in stable
   anchor order with internal edges by local slot and external edges by the required keys; member
   key = group digest plus slot. No recursion through an unfinished hash. Version and domain-tag
   canonical, length-delimited encodings. Check full canonical equality on digest matches; reject
   collisions rather than alias symbols. No truncated prefixes as authority.
2. **Check key (A3).** A body depends on resolved normalized source, its declaration and the
   contracts it actually reads. Use one exhaustive checked-interface schema for imports, caching
   and change records: move/Copy, unsafe, record vs error, defaults, visibility, loan binders,
   bounds, linearity, captures/retention, Send/Share/Owned, drop, call/cleanup effects, suspend,
   grants, failure tags, FFI contracts and verification. Version compiler/rules/options too.
   Solve inferred summaries to a fixed point; propagate to clients only on changed observed facts.
   No importing a borrow proof from a body. A2's loss **before** hashing must be fixed first.
3. **Code key (A8, G1).** Canonical checked body plus complete memoized type/value substitutions,
   chosen implementations, closure literal and environment, layout/drop glue, embedded constants,
   inline/template dependencies, target ABI/features, compiler/backend/runtime and flags. Unbounded
   finite type DAG, not `:~` at depth 17; separately reject expanding cycles at definition (G2).
   Same layout isn't same type. Keep site slots stable and emit a separate location table for
   diagnostics, traps and debug info. A source-visible line constant, if any, is a real dependency.
4. **Link key (drop D5).** Cache each object's provides/requires manifest including descriptors,
   literals, thunks, site tables and foreign inputs. For `may` → `.E…`, either give the descriptor
   a stable schema-derived identity and pull in its provider, or regenerate the consumer with the
   new relocation. Close transitively from the current roots, verify ABI and one provider after
   deduplication, publish atomically. A hit on the caller body doesn't supply the missing symbol.
   This is a required invariant, not a diagnosis of which emitter lost the descriptor.
5. **Evidence key.** Build the reverse dependency graph from recorded reads; cache immutable
   nodes locally, not the project as a mutable global name index. Give an agent a base root and
   declaration key for a conditional edit; reject a stale base or re-resolve and recheck. Return
   new root, changed checked claims/trust, affected callers with reason edges, tests run vs reused
   and replay inputs (toolchain, reachable implementations, data, provider, seed, environment).
   A changed constant can leave caller checks green but **must** invalidate dependent tests.
   Unknown dynamic calls or ambient inputs widen the set or force reruns. Keep full-suite audits;
   don't accept untrusted remote artifacts by hash alone. Pin review roots, reclaim unreferenced
   entries. Cost: dependency recording, metadata, validation and collection; public contract edits
   can still reach the entire graph.

Start with a shadow read-set trace alongside the existing checker. Reparse changed units, reuse
interned definitions, recheck dirty bodies and stop on unchanged summaries. Persist across CLI
calls; measure a resident service separately. Replay representative compiler, Borg and small
multi-module edits: unchanged, trivia, leaf logic, high-fanout interface, impl insertion, failed
edit and revert. Report p50/p95, body misses, bytes read, peak memory and separate startup,
check, tests, codegen and link; try **p95 ≤32 ms** as an experimental warm private-edit *check*
target on a pinned host, never as a loan-analysis timeout. Correctness gates come first.

## Local evidence / reproduction

```sh
python3 research/experiments/foundations44/blood/run.py
```

Python 3 stdlib. No network, Blood tools or scratch checkout needed. Models always run;
external evidence prints SKIP. Defaults to the same Linux x86-64 0.6.0 as [checker](../checker/)
(`GRAIL`, `GRAIL_HOME`, `GRAIL_JOBS` overrides; missing default skips Grail, missing `ld.lld`
skips linking). Private temporary caches. No generated program runs. Sample:

```text
model (api/body/test/site): comment 0/0/0/1, logic 0/1/3/0, contract 1/2/3/0
model SCC: insertion stable, edge edit detected; depth 17: truncated 1, full 2
model: stale caught on reuse; live alias missed by generation; 2-bit wrap after 4
Grail sha256 dc3a73b5f674
A3 unsafe edit: uncached/fresh reject, warm accepts (1 replay)
258 bodies: empty 74.0 ms, 7 edits median 5.0 ms, 257 replayed per edit
D5 A→B and B→A: first links, second missing .E from f_main_may
SKIP external Blood evidence: offline, see README; no downloads or execution
```

The model counts changed keys over leaf → caller → root plus an independent function (one test
per node, no inlining, fixed caller contracts). It uses JSON/SHA-256, synthetic contract fields,
a supplied recursive group and a separate site map. The handle example deliberately wraps a tiny
counter; **not** a claim that either Blood wraps after four uses. The real checks vary one local
callee's safety and, separately, the literal in a leaf with 256 callers and one `main`. Times
include subprocess startup and trace output, not writing the source; the empty cache also checks
stdlib modules. D5 builds [drop's pair](../drop/) in distinct source directories sharing a cache,
then in reverse with a new cache. Verdicts, diagnostic fragments and replay counts gate the run;
times do not. A compiler fix should turn the corresponding assertion red: update it deliberately.

## Falsifiers

* Block reuse on **any** cold/fresh/warm divergence, including imported A2, A3 and changed cleanup
  effects; compare emitted behavior and diagnostics too. Require both D5 orders to link, G1's
  `11 22` and distinct ABI instances, [A8](../builds/) ≤1 new part after a leading comment and
  trap lines 2→3→2. An unrelated insertion must not rekey a recursive group. A missed affected
  test blocks test reuse. If tracing and validation cost more than rechecking, coarsen the unit.
* Reject the trust policy if an unlisted primitive or provider can enter a safe target. Revisit
  eliminating raw source only after replacing real allocator, threading and foreign callback code
  with checked equivalents **without** widening the primitive base or losing contract diagnostics.
* Reject SIMD check elimination on a single wrong bound, wrapped counterexample or stale view;
  require useful speed over checked scalar code. Reopen general refinements only for recurring
  missed proofs with bounded checking. Reopen alternative reference semantics only if they preserve
  zero-copy lending, exclusive calls, drop and scope safety and beat the pool/loan baseline.

## Limits

One machine, synthetic checks, no isolated latency experiment. A8 and G1 compiler outcomes come
from sibling studies, not new executions. Models test necessary distinctions, not completeness,
real SCC discovery, concurrency or soundness. Static inspection cannot establish coverage, speed,
source provenance or absence of hidden primitives. Published snippets can omit relevant context.
Neither project supplies evidence here to reverse a Grail foundation decision.

## When anomalyco source lands

1. Pin release, seed and toolchain. Rebuild through successive stages, compare normalized outputs
   and shipped tool provenance. Inventory generated/native/assembly code, backend, intrinsics,
   extern privileges, runtime and target imports, not just spellings of `unsafe`.
2. Trace `statx_in`, `getattrlistbulk`, buffer growth/free and SIMD load to machine interfaces.
   Check who may declare a service; test rejection of incorrect ABI, length, retention and
   callback claims. Check grant bypass, mock effects, drop on failure, task drains and cancellation.
3. Inspect copy/move, projection and escape rules with A1/A4, D1 and `&v[i]`; inspect optimized
   IR for actual copies, checked overflow and eliminated bounds. Try false and stale refinements.
4. Trace definition serialization, recursive identities, negative dependencies, link manifests
   and affected tests. Reproduce the 32 ms edit with cache resets and controls above. Separately
   rerun matched CLI corpora from reviewed source, including losses and general-path cases, before
   assigning any performance advantage to the language.
