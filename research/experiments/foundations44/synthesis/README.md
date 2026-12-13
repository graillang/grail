# Grail foundations: pre-1.0 decisions

## 1. Defects and release vetoes

0.6.0 baseline. Links are study README lines; A aliases follow [record:18-35](../README.md#L18-L35); D aliases need their study prefix.
**!** blocks 0.6.1 (our judgment); **–** does not. Block unsafe acceptances, false safety/effect/ABI assurances and silent
corruption under ordinary use. Refusing an unsupported operation is a patch; shipping a false guarantee is not.
Also gate on the literal contract as requested by [allocation:9-11](../allocation/README.md#L9-L11). Documented semantics we choose to replace can wait.

**Safe?** Y = safe client alone, including standard libraries; C = safe use site, needs an unsafe target or foreign value;
N = requires unsafe code; T = external tool/artifact, not a safe Grail execution. For checker/build defects this rates the input.
**Severity:** M memory safety, R race (including affinity risk), W silent wrong result or false proof, X crash (including hard
build failure or nontermination), P precision/API gap, F performance, D docs. A check acceptance is not an observed crash.
Rows give the witness and controls to retain; change snapshot expectations deliberately, not by blessing all new output.

### Safety, identity and claims

ID · alias | Gate | Severity | Safe? | Regression rows and required distinction
---|---|---|---|---
S01 · A1 | ! | M | Y | Fresh input escapes into `R`. Reject **all** `HOLE` rows: `lt*` named/typed/bare/`via_b`, shared/scalar/two inputs, `callee-local.*`, `filter_map`, both `g_cb_*_nolife`; keep tied, Owned, iterator and other accepts. [escape:27-50](../escape/README.md#L27-L50) [escape:109-111](../escape/README.md#L109-L111) [lending:28-42](../lending/README.md#L28-L42)
S02 · A2/value | ! | M | C | `marked` inferred, annotated, `apply`, unsafe-block specialization lose caller obligation. Keep direct gate, safe wrapper and result mismatch controls. [checker:20-26](../checker/README.md#L20-L26) [checker:40-56](../checker/README.md#L40-L56) [semantics:29-31](../semantics/README.md#L29-L31)
S03 · A2/import | ! | M | C | Direct `policy::marked` accepted even fresh modular, reuse off; require uncached rejection everywhere. [checker:109-114](../checker/README.md#L109-L114)
S04 · A3 | ! | M/W | Y | Warm body skips `@move`, unsafe callee (C), struct→error, removed default. Flip all; keep body edit, Drop, claims, imported privacy/move controls. [checker:67-81](../checker/README.md#L67-L81) [checker:101-107](../checker/README.md#L101-L107) [semantics:32-34](../semantics/README.md#L32-L34)
S05 · G1 | ! | M/W | Y | Truncated instance key: depth 17 `read` prints `11 11` instead of `11 22`; Small/Big `id` **segfaults**. Require distinct instances; keep depth 16. [generics:41](../generics/README.md#L41)
S06 · G2 | ! | W/D | Y | Same collision masks infinite expansion: `rec(7,30)` prints `18`; reject `grow`/`mutual` at definition, keep identity, permutation and acyclic growth. Correct recursion docs. [generics:42](../generics/README.md#L42) [generics:104-117](../generics/README.md#L104-L117)
S07 · drop:D1 | ! | M | Y | Implicit user Drop reads expired loan: reject owner drop/move/reassign/grow, field/vector/optional/enum/Rc/generic/loop; preserve explicit-drop and assignment errors, Plain and right order. [drop:53-72](../drop/README.md#L53-L72)
S08 · core:owned Fn | ! | W | Y | Uncalled capture destructor evades `no_block`, `no_alloc`, `no_panic`, `deterministic`. Reject as for direct Token; slot chain in assembly, not executed. Keep quiet cleanup possible. [core:49-86](../core/README.md#L49-L86)
S09 · C1 | ! | M/R | Y | Failure bypasses scoped join: `freed`, `poison` imply stack reuse or recovery racing child. Drain before either; keep scoped controls. [concurrency:63-79](../concurrency/README.md#L63-L79) [concurrency:85](../concurrency/README.md#L85)
S10 · C2 | ! | R | Y | `slice` admits shared access to transferable-only elements; reject like `vector.ref`, keep `slice.share`. Model risk, not an observed race. [concurrency:86](../concurrency/README.md#L86)
S11 · C3 | ! | M | Y | Forged scoped record / mutable join list: reject `record`, `ledger` as for `private`. [concurrency:87](../concurrency/README.md#L87)
S12 · C4 | ! | M | Y | Local key type confusion and reentrant exclusives: reject `key` **and** `nest`; hiding fields alone misses `same()`. [concurrency:88](../concurrency/README.md#L88)
S13 · C5 | ! | R | Y | `migrate`: unclassified handle live across sleep. Prevent migration or refuse; affinity violation possible, no race measured. [concurrency:89](../concurrency/README.md#L89) [async:247-249](../async/README.md#L247-L249)
S14 · async:D1 | ! | M | Y | `CancelToken` points inside freed scope: reject direct, record and child escapes like Task return. [async:92-104](../async/README.md#L92-L104)
S15 · allocation:D1 | ! | M | Y | Bump capacity, count and alias forgery: reject `D1-cap`, `D1-count`, `D1-alias`; retain use-after-reset rejection. [allocation:36](../allocation/README.md#L36) [allocation:115](../allocation/README.md#L115)
S16 · allocation:D2 | ! | M | Y | `D2-stale-mark` or fabricated offset splits storage still on drop log. Refuse both. [allocation:116](../allocation/README.md#L116)
S17 · M1 | ! | M/X | N | Valid byte `.ptr()` in `narrow` uses tagged address; `regular` clears tag. Assembly, no run. Refuse conversion until layout correct. [memory:34-55](../memory/README.md#L34-L55)
S18 · M2 | ! | M/D | N | Raw holders lose promised protection: reject drop before read and growth before write like reference controls. [memory:57-71](../memory/README.md#L57-L71)
S19 · M3 | ! | M | N | Reject wrong-type `p.write` as for `p.* =`; check moves too. [memory:73-82](../memory/README.md#L73-L82)
S20 · M4 | ! | M | N | Latent false loop stability in `hazard`; body reloads today. Reject via S18 and kill facts on raw writes; compare `scan`, reassignment and growth. [memory:93-103](../memory/README.md#L93-L103)
S21 · A10 | ! | W/D | Y | MAX plus runtime unit: release alone wraps by default. Require traps across profiles, explicit wrap control, reconcile CLI/book. [overflow:7-21](../overflow/README.md#L7-L21)

### Boundaries

ID · alias | Gate | Severity | Safe? | Regression rows and required distinction
---|---|---|---|---
B01 · F1 | ! | M/P | C | `boundary()` safe `invoke(cfn)` bypasses direct gate, including after unsafe `load`. Gate raw pointers; distinguish checked Grail `cb` by name. [ffi:38](../ffi/README.md#L38) [ffi:88-91](../ffi/README.md#L88-L91)
B02 · F2 | ! | M | T | `bindings()/native()` strict `edit(R)` passes pointer for value. C must agree; keep mixed `byval` control. [ffi:39](../ffi/README.md#L39) [ffi:52-56](../ffi/README.md#L52-L56)
B03 · F3 | ! | M | T | Same rows, wrong enum width corrupts S layout **and** generated constants. Check against C. [ffi:40](../ffi/README.md#L40)
B04 · F4 | ! | M | T | Same rows, `alt` loses `ms_abi`; match convention or reject. [ffi:41](../ffi/README.md#L41)
B05 · F5 | ! | P | T | `bindings()/zlib()` CB/`apply`, `inflateBack` lose callback type; inline parameter refused. No data-pointer fallback in strict output. [ffi:42](../ffi/README.md#L42) [ffi:22-28](../ffi/README.md#L22-L28)
B06 · F6 | – | X | Y | `boundary()` mismatched `cfn(byval R)` crashes checker; diagnose, keep `cfn(R)`. [ffi:43](../ffi/README.md#L43)
B07 · F7 | – | W | N | `native()` interior NUL truncates, null reads empty (documented). Reject interior NUL, distinguish absence. [ffi:44](../ffi/README.md#L44) [ffi:65-66](../ffi/README.md#L65-L66)
B08 · F8 | ! | W | Y | `boundary()` conflicting `same` prototypes accepted (declarations alone suffice; foreign invocation unsafe). Reject before link. [ffi:45](../ffi/README.md#L45)
B09 · F8/link | – | X | Y | `native()` unused `absent.o` still breaks build as documented; link only referenced bindings. [ffi:24](../ffi/README.md#L24) [ffi:45](../ffi/README.md#L45)
B10 · raw contracts | – | M | N | `close_h` twice, `alias(r.cptr())` escapes: documented unchecked obligations, not safe holes. Preserve direct `cptr` rejection. [ffi:47-54](../ffi/README.md#L47-L54)
B11 · A9 | ! | W | T | Inspector accepts `column` and `dxil-only` (byte 36 vs host 24); keep `default` and `swap` verdicts. Mutated packages, no stock misrender shown. [gpu:22-43](../gpu/README.md#L22-L43)

### Outcomes, progress and costs

ID · alias | Gate | Severity | Safe? | Regression rows and required distinction
---|---|---|---|---
V01 · A5 | – | W | Y | Reverse union or Left/Right: postfix `!` changes extracted type; compare Ok/Err, Some/None, manual match. [semantics:15-22](../semantics/README.md#L15-L22)
V02 · A6/drop:D2 | – | W | Y | `fail();` continues; unused binding passes. `try_join` slips through tuple, generic sink, record, vector, Some. Keep direct discard, overwrite, return and `?` refusals; allow explicit handling. [semantics:23-25](../semantics/README.md#L23-L25) [drop:74-79](../drop/README.md#L74-L79) [async:47](../async/README.md#L47) [core:39-41](../core/README.md#L39-L41)
V03 · C6 | – | W | Y | Atomic `Run:` fetch_add wraps even checked (documented). Split explicit wrap from checked, preserve ordering probes. [concurrency:46-47](../concurrency/README.md#L46-L47) [concurrency:90](../concurrency/README.md#L90)
V04 · async:D2 | ! | W/X | Y | `cancel` skips Drop; `poison` causes subsequent abort. `try_sleep_ms` drops normally. Resolve conflicting cancellation docs. [async:106-118](../async/README.md#L106-L118)
V05 · async:D3 | ! | W | Y | Empty pipe cancelled vs writer closed: `read_fd` returns zero for both. Never report partial download as complete. [async:120-124](../async/README.md#L120-L124)
V06 · async:D4 | – | X | Y | `waiter`/`setter` livelock with one worker, complete with two. Queue behind ready sibling. [async:126-131](../async/README.md#L126-L131)
V07 · async:D5 | – | F | Y | Sleeping tasks exhaust descriptors and trigger replacement threads. Compare normal/tight `RLIMIT_NOFILE`. [async:133-137](../async/README.md#L133-L137)
V08 · async:D6 | – | F | Y | Stack THP eligibility; compare disabled, gate on mapping flags not variable RSS. [async:139-144](../async/README.md#L139-L144)
V09 · drop:D3 | – | X | Y | Deep list builds but destruction overflows stack; keep shallow order. [drop:81-85](../drop/README.md#L81-L85)
V10 · drop:D4 | – | X/D | Y | Arc cycle abort unnamed; unclosed File leaks silently vs descriptor reuse with close. [drop:87-91](../drop/README.md#L87-L91)
V11 · drop:D5 | – | X | Y | Shared build store loses error descriptor: link `may` A→B and B→A vs isolated. [drop:93-106](../drop/README.md#L93-L106)
V12 · allocation:D3 | ! | F/D | Y | `literal-len`, `literal-eq`, `task_fail`, bound literal call `rt_lit` and allocate despite book; compare `literal-arg`. [allocation:34-35](../allocation/README.md#L34-L35) [allocation:117](../allocation/README.md#L117)
V13 · allocation:D4 | – | P | Y | `clear-u64` charged unknown dropper; `push-u64` not provably quiet even with spare space. [allocation:118](../allocation/README.md#L118)
V14 · allocation:D5 | – | P | Y | `reserve` absent; no pre-sizing, capacity query or fallible reserve. [allocation:119](../allocation/README.md#L119)
V15 · allocation:D6 | – | X/D | Y | `oom` under address limit: unnamed process abort even inside task. Keep fatal, distinguish from corruption. [allocation:37](../allocation/README.md#L37) [allocation:120](../allocation/README.md#L120)
V16 · allocation:D7 | – | F | Y | `keys` allocates per insert; `bump` logs trivial drops, `bump-alloc` not quiet. Compare `pool`, `box`. [allocation:43-49](../allocation/README.md#L43-L49) [allocation:121](../allocation/README.md#L121)
V17 · tree | – | F | Y | Recursive enum `tree`: double boxing per node, drop dominates instructions; compare `pool`, not all enum shapes. [allocation:100-105](../allocation/README.md#L100-L105) [generics:46-49](../generics/README.md#L46-L49)
V18 · A4 | – | F | Y | `indexed` copies 4,096 B for 8 B vs `inner`/`outer`. Check both backends; `mutate` reads old value today. [indexing:3-7](../indexing/README.md#L3-L7) [indexing:118-125](../indexing/README.md#L118-L125) [indexing:141-151](../indexing/README.md#L141-L151) [layout:33-35](../layout/README.md#L33-L35)
V19 · A8 | – | F | Y | Leading comment creates 9 of 140 objects vs logic edit 1. Preserve shifted trap location and undo. [builds:14-27](../builds/README.md#L14-L27)

### Precision, review and documentation

ID · alias | Gate | Severity | Safe? | Regression rows and required distinction
---|---|---|---|---
P01 · A7 | – | P | Y | `g_method_sugar` rejects lifetime-bearing receiver vs accepted qualified `next_bytes`. [lending:56-57](../lending/README.md#L56-L57)
P02 · loans | – | P | Y | Parent-first return, rejoin, `match` miss and loop overwrite rejected vs reordered/sunk, early/retry controls. Keep all `!` conflicts including later iteration. [loans:21-36](../loans/README.md#L21-L36)
P03 · closures:range | – | X | Y | Postfix dereference expression reverses key span; compare braced form, edit operand. [closures:53-65](../closures/README.md#L53-L65)
P04 · closures:infer | – | P | Y | Mutable capture inferred immutable without result type; compare annotated control. [closures:55-70](../closures/README.md#L55-L70)
P05 · closures:capture | – | P | Y | Length reader moves vector and unrelated field; returning capture once impossible. Compare explicit reference. [closures:38-41](../closures/README.md#L38-L41)
P06 · G3 | – | P | Y | `work(d)` bound error inside body; explicit dyn reports same expected/found. Decide at call. [generics:43](../generics/README.md#L43)
P07 · G4 | – | P | Y | `ds.push(&xs[i])` borrowed dyn loop fails vs unrolled. [generics:44](../generics/README.md#L44)
P08 · effects | – | P | Y | Erased quiet callback refused for alloc/panic/block vs direct quiet, mixed static and unused loud. Not S08. [effects:15-30](../effects/README.md#L15-L30)
P09 · async:spawn | – | P | Y | Green `sc.spawn` charged fallback blocking under `no_block` (precision only); yield acceptance is **not** a no-suspend proof. [async:146-148](../async/README.md#L146-L148) [core:39-46](../core/README.md#L39-L46)
P10 · review | – | P | Y | Interface-only review misses wrong constant like equivalent closed form; keep claims, clock, parameter and failure deltas. Tool limitation, not miscompilation. [review:16-26](../review/README.md#L16-L26)
D01 · C7 | – | D | Y | Scope availability and capture restrictions stale: `scope`, `detach.borrow`, `affine`. [concurrency:91](../concurrency/README.md#L91)
D02 · drop:D6 | – | D | Y | Discarded-stack mutex released and poisoned, not permanently locked; trap row. [drop:46](../drop/README.md#L46) [drop:108-110](../drop/README.md#L108-L110)
D03 · tasks | – | D | Y | “Never run concurrently” vs worker model; audit documentation, not a scheduler observation. [async:71-76](../async/README.md#L71-L76)
D04 · closures | – | D | Y | W holding borrow captured despite book; keep local reader, refuse escape. [closures:44-46](../closures/README.md#L44-L46)
D05 · generics | – | D | Y | Rust box spelling; blanket enum boxing claim vs inline `T?` and `E<T>`. [generics:46-49](../generics/README.md#L46-L49)
D06 · ffi | – | D | T | Conflicting Windows `byval` claims; require target evidence, not extrapolation from Linux `native()`. [ffi:47-55](../ffi/README.md#L47-L55)

**Audit, not reproduced:** remove the `GRAIL_TASKS=thread` escape hatch before release (race warning in runtime comment,
not a runner row; [async:22-25](../async/README.md#L22-L25)). Do not count unsafe null/misaligned/double-free checks as safe failures ([memory:84-91](../memory/README.md#L84-L91)),
or model-only counterexamples as observed bugs. Cost evidence is local, not a benchmark guarantee ([record:167-172](../README.md#L167-L172)).

## 2. Root causes → systemic remedies

Class | Witnesses | One rule to enforce across subsystems
---|---|---
Forged invariants | S11/12/14–16 | Private by default; invariant-bearing values have sealed constructors and mutators. Bind handles to owner, type and generation; require exclusive access to lend exclusively.
Namespace collision | S01, S05–06 | Intern complete semantic terms with scoped binders; never compare foreign indices or collapse finite depth to “cycle”. Check expansion separately.
Lossy identity and replay | S03–04, V11/V19, P03 | Content-address a canonical checked dependency graph including generated data; compare full keys on collision. Keep locations in a relocatable side table.
Erased obligations | S02/08/10/13, B01, V02, P08 | Make conversion prove contract inclusion for every use including cleanup and transfer. Missing evidence never means safe, handled or quiet.
Missing cleanup edges | S07/09, V04/09/10 | Elaborate exits into explicit consumption, drop and outstanding-borrower edges before loan/effect checks; traps have a separate runtime drain.
Lost place or authority | S17–20, V18, P01–05/07 | Type every projection once as a place; derive loans, raw ranges, captures, write kills and diagnostics from it.
Unverified representations | B02–11 | Require independent, artifact-bound verification for mechanical ABI facts; expose non-mechanical trust as reviewed contracts.
Implicit policy | S21, V01–05 | Use tags or named operations for every observable alternative, independent of profile, declaration order and scheduler.
Hidden work | V06–09/12–18 | Expose storage and progress costs: bounded queues/storage where requested, visible allocation and drop costs, measurable scheduler fairness.
Unverifiable prose | P10, D01–06 | Generate contract diffs and run documented examples against them; require independent output evidence even when the diff is empty.

## 3. Decisions where the tracks pull apart

- **Density vs composability.** Keep structured, colourless, stationary stacks for open call graphs. THP-off sample:
  8.56 KiB per parked Grail task vs 0.05 for an empty Rust future, not a live-state equivalence. Rust’s deep chain and
  borrowed state cost compilation and pinning; Grail’s broken yield is not a handoff benchmark. Use readiness records
  for idle connections; try compact frames only for closed graphs. Share one-shot *semantics*, not public futures,
  handlers or mandatory generator syntax. [async:54-59](../async/README.md#L54-L59) [async:165-190](../async/README.md#L165-L190) [core:204-214](../core/README.md#L204-L214)
- **Suspension vs blocking.** Reject replacing `no_block` with `no_suspend`: yield can suspend without blocking;
  foreign work can hold a worker. Require both negatives under locks, no suspension across C, and `Send` for all
  migratable live state, including cleanup. A stationary address does not imply thread affinity. Virtual time makes
  tests replayable, not clock reads deterministic. [async:7-14](../async/README.md#L7-L14) [async:247-266](../async/README.md#L247-L266) [core:193-203](../core/README.md#L193-L203) [concurrency:135-140](../concurrency/README.md#L135-L140)
- **Answer vs destroy.** Cancellation is sticky, answered at waits, never a trap or forced drop of a running frame.
  Destroy only a quiescent, uniquely held suspended frame with a checked disposition for every live obligation.
  Move suspending joins out of destructors into scope exits or explicit shielded calls; trap containment still drains
  borrowers without user unwinding. [drop:154-158](../drop/README.md#L154-L158) [drop:188-193](../drop/README.md#L188-L193) [async:106-118](../async/README.md#L106-L118) [core:248-258](../core/README.md#L248-L258)
- **One heap vs explicit grants.** One default host heap is a policy, not authority over all bytes. OS, foreign,
  device and bounded storage are explicit values with their own release rules. No allocator axis on every type.
  Capacity failure is recoverable; default heap exhaustion is fatal. [allocation:128-158](../allocation/README.md#L128-L158) [allocation:202-206](../allocation/README.md#L202-L206) [allocation:220-221](../allocation/README.md#L220-L221) [core:259-263](../core/README.md#L259-L263)
- **Reservation vs exclusivity.** `g(&mut v, v.len())` needs a reservation, not lazy activation for every loan.
  Permit temporary reads during argument evaluation only; forbid writes, relocation and conflicting loans surviving
  activation. Activate together at the call edge, protect through return. Reject `mutate` inside a shared projection;
  an explicit value binding requests the old snapshot. [memory:100-103](../memory/README.md#L100-L103) [memory:120-133](../memory/README.md#L120-L133) [loans:50-55](../loans/README.md#L50-L55) [indexing:141-151](../indexing/README.md#L141-L151)
- **Specialization vs sharing.** Specialize concrete generics; offer source-level shared scoped `Fn` and `&dyn I`.
  Grail loop: 300 vs 959 ps/element specialized vs witness; at 1,024 types dyn built slower. Yet 48 literal sites
  made 48 specialized folds vs one erased; scoped forms needed no extra heap requests in the separate loop. Do not
  silently introduce dictionaries for a build profile. Fold proven equivalents; budget optional inlining of shared
  calls, not correctness. [generics:63-80](../generics/README.md#L63-L80) [generics:91-102](../generics/README.md#L91-L102) [closures:81-109](../closures/README.md#L81-L109) [effects:24-32](../effects/README.md#L24-L32)
- **Linear vs reusable.** Default generic parameters admit droppable types; `T:any` proves conservation even for
  linear inputs. Identity can opt in, generic sink cannot. Reject linear Rc/Arc, mutex, channel and ordinary erased
  payloads: last release or invocation is not assured. Distinguish infallible auto-close from linear explicit close.
  `FnOnce` alone promises at most once. [drop:128-141](../drop/README.md#L128-L141) [drop:162-169](../drop/README.md#L162-L169) [closures:170-180](../closures/README.md#L170-L180) [ffi:94-102](../ffi/README.md#L94-L102)
- **Capture vs record.** Keep declaration-order destruction for completed records, including environments (capture
  order); reverse construction only for partial rollback. This changes the closure proposal, avoiding a second
  aggregate rule. Specify and test both orders. [drop:41-46](../drop/README.md#L41-L46) [closures:160-169](../closures/README.md#L160-L169) [closures:211-218](../closures/README.md#L211-L218)
- **Checked everywhere.** No implicit atomic exception. Name wrapping RMW; checked RMW fails without storing.
  Device code needs an explicit failure channel or a proof, not release wrapping. The SIMD witness was in wrap
  mode, not a checked-cost result. [concurrency:141](../concurrency/README.md#L141) [overflow:19-21](../overflow/README.md#L19-L21) [witness:15-18](../witness/README.md#L15-L18) [core:264-268](../core/README.md#L264-L268)

## 4. Minimal semantic core

**Primitives:** typed places in allocations (domain, generation, range, initialized parts); regions and loans;
products and tagged sums; copy/affine/linear ownership; scoped type and region binders with predicates;
`Send`, `Share`, `Owned` and authority values; operations with effect sets and unsafe preconditions;
control-flow edges carrying those facts, including exit, transfer, suspension and synchronization.
No separate closure resource law, task result law or allocator type system. Rules below are proposals, not measurements.

### Values, places and loans

- An allocation has size and alignment; free, reuse or relocating growth invalidates old provenance. Project left to
  right once, check each index once, loan the base through the leaf read. Move or copy only the consumed place.
  Rows, columns and pools remain containers: scan winners reverse with projection. [layout:27-39](../layout/README.md#L27-L39) [indexing:129-149](../indexing/README.md#L129-L149)
- Loan = place/range + origin region + access. Reborrow freezes overlapping ancestor access except compatible reads
  and designated interior mutation. Exclusive immediately except the call reservation above. Compute holder liveness
  per successor including variants, defer and destruction; union possible origins at joins, iterate backedges including
  zero trips, strong-kill only proven overwrites. No callee-body guesses; deterministic work limit, diagnose unresolved
  obligations. Recheck mutation roots, never revive stale bounds on loan expiry. [loans:41-55](../loans/README.md#L41-L55)
- Raw derivation keeps the same lease until last holder use. Overlap needs whole-buffer authority. Addresses alone
  confer none: use provenance-preserving offsets or explicit exposure/recovery. Typed accesses require range,
  alignment, initialization and valid values; separate uninitialized, unaligned and volatile operations. Volatile
  is not synchronization. Addressed storage has natural width, no leaked tags. [memory:137-162](../memory/README.md#L137-L162)
- Private fields, affine moves by default. Opt into structural Copy only without Drop or embedded loans. `..` selects
  declared accessible defaults only. For a shared reference, explicit reborrow retains its region; `[copy x]` on a
  borrowed capture must not manufacture an owned value. [semantics:48-51](../semantics/README.md#L48-L51) [closures:146-156](../closures/README.md#L146-L156)
- Designated Result and Option lower to exhaustive tag tests. `?` returns failure with cleanup (None only into Option); map differing errors
  explicitly. `??` evaluates fallback only on failure; `expect(reason)` traps. Same payload on both sides is fine.
  Other sums require match. Arithmetic checks trap unless wrapping is explicit. [semantics:38-47](../semantics/README.md#L38-L47) [overflow:19-21](../overflow/README.md#L19-L21)
- Linear = no implicit loss on **normal** paths, including `?`, cancellation answers, overwrites and loop edges.
  Move the obligation with its carrier; return, consume, destructure and account for parts, or use a type-authorized
  discard. Propagate through aggregates and environments. No universal forget or linear Drop. Task outcomes and
  Result use this rule; Option alone is not a failure. [drop:162-172](../drop/README.md#L162-L172) [core:199-203](../core/README.md#L199-L203)
- Exit destroys initialized remainder exactly once. Locals/defer interleave last first, parameters then reverse;
  fields in declaration order, vectors forward. Evaluate RHS before dropping old. User drop glue uses all held loans.
  Iterative recursive glue charges any worklist allocation. Trial full-expression temporaries (name a scrutinee
  to borrow across arms); retain only if corpus supports it. [drop:41-46](../drop/README.md#L41-L46) [drop:145-160](../drop/README.md#L145-L160) [drop:198-202](../drop/README.md#L198-L202) [drop:213-215](../drop/README.md#L213-L215)

### Contracts and abstractions

- Bind fresh input regions in the unsubstituted callable. Instantiate them as distinct rigid names, outside the reach
  of inferred result, capture and writeback variables. Preserve declared ties; validate callee-local returns too.
  Adding a lifetime merely moves S01. Use concrete lending results, fixed-shape interfaces or scoped callbacks;
  structural `next` cannot advance under a live item loan. Defer GATs. [escape:84-107](../escape/README.md#L84-L107) [lending:39-49](../lending/README.md#L39-L49) [core:204-213](../core/README.md#L204-L213)
- A closure is a product of place captures. Infer shared reads or exclusive writes on disjoint paths; merge overlaps.
  Spell snapshot or transfer; explicit lists are exhaustive. Dynamic indices evaluate at invocation. Infer receiver
  `&Env`, `&mut Env`, or consuming `Env` (Fn/FnMut/FnOnce). Linear capture requires consumption. Bare callback
  parameters cannot escape; `keep` preserves all named environment origins. `Owned` means no borrows, not `Send`.
  Return one opaque concrete environment inline; box owning erasure explicitly. [closures:150-201](../closures/README.md#L150-L201)
- Check templates once against signatures; require bounds and value predicates at calls. Reject a parameter-flow
  cycle containing growth. Specialize with complete keys including literal, layout and glue. Object-safe `dyn I`
  implements I behind references; store borrowed pairs at destination; spell owned box `^dyn`. [generics:144-168](../generics/README.md#L144-L168) [generics:186-205](../generics/README.md#L186-L205)
- Publish invocation E and cleanup D over {alloc, panic, block, suspend, sync, clock, I/O, randomness}; unknown = top.
  Charge edges taken on any possible path: owned apply costs E ∪ D, uncalled disposal D. Include residual checks,
  callbacks and glue. A replacement accepts old inputs with no larger effects **per input**. No specialization for
  proof. `deterministic` excludes external inputs and uncontrolled sharing, not nontermination. [effects:34-43](../effects/README.md#L34-L43) [core:182-203](../core/README.md#L182-L203)
- Effects are not permission. Require actual grants at host primitives; restricted code excludes ambient bypass.
  `unsafe fn` imposes a caller obligation through every representation. A lexical unsafe block authorizes particular
  unchecked steps even inside that function, never cancels ownership rules. [semantics:52-55](../semantics/README.md#L52-L55) [core:259-263](../core/README.md#L259-L263)

### Transfer, suspension and boundaries

- Structural transfer: owned moves and exclusive loans need `Send(T)`; shared references **including slices** need
  `Share(T)`. Detached work also needs Owned. Concurrent calls require Fn + Share. Keep thread-affine work on its
  thread. Safe code is race-free; default sequential consistency, explicit weaker C++20 orders without consume.
  Trial aligned inline move-only atomics, not Copy. [concurrency:8-22](../concurrency/README.md#L8-L22) [concurrency:135-141](../concurrency/README.md#L135-L141) [concurrency:164-168](../concurrency/README.md#L164-L168) [closures:219-226](../closures/README.md#L219-L226)
- Leaf lock callbacks cannot block or suspend; canonical multi-lock acquisition, explicit condition release. No
  general deadlock promise. Deterministic pool forbids synchronization and ambient inputs in callbacks, merges by
  piece order and reports lowest failing index. No actor reentrancy or new isolation calculus. [concurrency:54-58](../concurrency/README.md#L54-L58) [concurrency:117-140](../concurrency/README.md#L117-L140)
- A park transfers one live frame, not a copy. Save loans, indices, drop flags and obligations; release-publish,
  acquire on takeover, reject stale wakes, invalidate mutable facts. Scheduler ordering is not application sync.
  Scope state supplies cancellation (no escaping token); earliest deadline wins. Bound shields for explicit cleanup.
  Drain outstanding borrowers of a resource before releasing its lock or reusing its storage, even when traps skip drops.
  [async:11-21](../async/README.md#L11-L21) [core:204-214](../core/README.md#L204-L214) [core:246-258](../core/README.md#L246-L258) [concurrency:137](../concurrency/README.md#L137)
- Storage choices: static literal views, reserve or `push_within` returning the input on Full, fixed buffers,
  generation-checked pools, private thread-affine Region for drop-free data with owner/epoch-bound marks. Reset
  needs exclusive access. Name OOM and exit leaks. No ambient allocator switch. [allocation:128-158](../allocation/README.md#L128-L158) [allocation:195-209](../allocation/README.md#L195-L209) [drop:170-172](../drop/README.md#L170-L172)
- C: one symbol, one verified prototype/layout. Raw calls unsafe. Audited extent, direction, nullability, lifetime,
  release, thread and status contracts generate rechecked wrappers. Scoped callbacks lend; retained ones own stable
  environments until unregister **and drain** or destroy-notify. No cross-frame unwind. [ffi:79-117](../ffi/README.md#L79-L117)
- GPU: offline HLSL/DXC. Require exact schema (including matrix order and strides) for every binary and permutation.
  Device storage is disjoint. Future kernels require static, wire-safe captures, no host pointers, dynamic calls,
  heap, OS grants, suspension or implicit host destruction. [gpu:3-9](../gpu/README.md#L3-L9) [memory:196](../memory/README.md#L196) [closures:235-238](../closures/README.md#L235-L238) [core:264-268](../core/README.md#L264-L268)

**Does not fit:** implicit join-on-drop that parks, unchecked retention of a scope token, or a handler that erases
primitive effects. Replace with scope drain, named regions and checked policy arguments respectively. One-shot
suspension is internal: answering a request neither supplies authority nor proves cleanup quiet. [core:10-16](../core/README.md#L10-L16) [core:182-203](../core/README.md#L182-L203)

## 5. Cross-study redesigns to try, not findings

1. **One checked dependency graph, distinct consumer keys.** Derive interface review, replay, object emission and
   proof-site identity from the same typed nodes. Hash only each consumer’s declared inputs; put descriptors and
   relocations in the object dependency closure, source spans outside code identity. S03–06 show missing inputs;
   V11/V19 and P03 show omitted data or excess position dependence. [checker:83-114](../checker/README.md#L83-L114) [generics:186-196](../generics/README.md#L186-L196) [drop:93-106](../drop/README.md#L93-L106) [builds:29-38](../builds/README.md#L29-L38)
   **Reject** if an edit/undo of a capture, unsafe bit or transitive default changes warm vs cold diagnostics,
   linked output or review facts, or a leading comment makes more than one new part or leaves a stale trap site.
2. **One completion protocol for all borrowed work.** Represent a scoped child, pending I/O, C registration and
   GPU submission as users of a generation-stamped storage range. Completion returns permission; cancellation,
   unregister and timeout do not. Require a real device fence, not a host-side assumption. S09/S14, queued callback
   late reads and the wake race motivate this extension. [concurrency:85](../concurrency/README.md#L85) [async:99-104](../async/README.md#L99-L104) [ffi:107-114](../ffi/README.md#L107-L114) [core:246-258](../core/README.md#L246-L258) [gpu:45-49](../gpu/README.md#L45-L49)
   **Reject** if injecting failure between enqueue/start/finish and racing cancellation with reuse allows a late
   access, duplicate release or stale completion; also if independent disjoint submissions must serialize.
3. **A checkable exit trace as review evidence.** Generate path summaries of ownership transfers, active loans,
   effects and observable exits before lowering. Independently replay on instrumented valid builds, including seeded
   cancellation. S07/S08 and V02 cross analyses; P10 defeats interface-only review. [drop:53-79](../drop/README.md#L53-L79) [core:72-86](../core/README.md#L72-L86) [review:28-42](../review/README.md#L28-L42) [async:206-212](../async/README.md#L206-L212)
   **Reject** if deleting a cleanup, moving a failure past a write or replaying a stale capture goes unnoticed.
   Include result oracles: a wrong constant must still fail even when the trace shape matches.
4. **Test destination-first construction before changing allocators or widening IR.** Give closures, recursive
   payloads, borrowed dyn pairs and projected reads explicit destination places and partial-initialization flags.
   V17/V18 and P07 suggest transient copies or boxes, not a universal layout winner. [allocation:98-105](../allocation/README.md#L98-L105) [closures:81-95](../closures/README.md#L81-L95) [generics:161-163](../generics/README.md#L161-L163) [lowering:24-48](../lowering/README.md#L24-L48)
   **Reject** if `?` or cancellation changes destruction order, `indexed` still copies tiles, scoped folds allocate,
   or tree blocks do not fall. Compare final CPU code, frame sizes, peak memory and clean/edit builds, not IR alone.

## 6. Dependency order and stop conditions

1. **0.6.1 — close every ! row before release.** First disable suspect replay, invalidate old formats, preserve unsafe
   on import and refuse unsafe callable conversions. Pair full keys with growing-cycle rejection. Check freshness,
   implicit drops and unknown cleanup; seal handles, fix TLS reentry and disable unchecked rewind. Refuse unsupported
   raw conversions, invalidate suspect facts, fail closed on unverifiable strict bindings and shader packages.
   Drain borrowers before containment release; prevent migration with unclassified state, remove thread fallback,
   route cancellable waits through answer APIs. Make literals static. Measure checked release cost before switching
   defaults; performance loss cannot license wrapping. [record:148-155](../README.md#L148-L155) [checker:116-134](../checker/README.md#L116-L134) [overflow:19-21](../overflow/README.md#L19-L21)
   **Gate:** update pinned snapshots row by row, preserving positive and rejection controls. Compare status and normalized
   diagnostics (including spans) uncached/fresh/warm, reuse off/on, local/imported/transitive edits and undo. Compare
   native/release output for valid cases only. Stress failure during scoped work under sanitizers after repair;
   no freed borrower or concurrent poison recovery. Missing target verification means no approval. [concurrency:175-178](../concurrency/README.md#L175-L178)
2. **Language — after patch parity.** Specify places, arithmetic including atomics, raw leases, constructors, tags,
   linear consumption and destruction order together. Specify P01–05 and fix V01–03; prototype the memory interpreter.
   **Gate:** preserve cleanup traces on partial construction, `?`, loops, overwrite and defer; reject every lost
   obligation; compare explicit snapshots and trap order. No new loan acceptances before the fact audit. [drop:39-48](../drop/README.md#L39-L48) [memory:159-167](../memory/README.md#L159-L167)
3. **Contracts — after value/exit rules.** Publish receiver, retention, safety, capabilities, E/D and predicates;
   then add scoped closure sharing, usable dyn, verified FFI wrappers, capacities, deadlines and structured joins.
   Replace per-sleeper descriptors with a scheduler heap, disable huge pages for stacks and fix yield ordering.
   **Gate:** cold/imported/warm contract edits invalidate all callers; quiet cleanup stays expressible. Seeded single-worker
   virtual time must replay wait graphs and conserve inputs. Separately stress real workers, atomic orders, wake/reuse,
   and callback teardown. Repair docs, P01/P03/P04/P06 and B06 before freezing interfaces. [async:19-25](../async/README.md#L19-L25) [async:206-212](../async/README.md#L206-L212) [ffi:107-117](../ffi/README.md#L107-L117)
4. **Compiler architecture — after contracts stabilize.** Implement the dependency graph and explicit exit edges;
   generate human and machine review records with trust points, effect witnesses and tests/replay/proof. Audit
   `noalias`, `pv_lent`, descriptor hoisting and resume invalidation; only then widen edge-sensitive loans (P02, P05, P07).
   **Gate:** V11/V19 histories pass, P10 wrong answer caught. Reconstruct each removal at the exact access or keep
   its check. Reject forged hints, code swaps and stale sources; rerun under checked arithmetic. Require optimized
   growth/bounds/drop parity, not just equal guard counts. [review:28-42](../review/README.md#L28-L42) [loans:50-59](../loans/README.md#L50-L59) [witness:20-43](../witness/README.md#L20-L43)
5. **Optimize behind those gates.** Compare destination-first lowering, iterative glue, position-independent folding,
   packed stacks and bounded frame lowering against current paths. Track cold check/build, edit/link, text, allocations,
   peak storage and useful throughput separately. No broad IR rewrite on raw instruction counts. [lowering:24-48](../lowering/README.md#L24-L48)
   **Gate:** hold output, order, failure locations and review evidence fixed. On Vulkan and D3D12 reject both bad
   packages before launch, then fence and compare swapped-input readbacks with the CPU oracle. Only then compare
   occupancy, throughput and permutation build time. No GPU speed conclusion yet. [gpu:39-49](../gpu/README.md#L39-L49) [closures:235-247](../closures/README.md#L235-L247)
