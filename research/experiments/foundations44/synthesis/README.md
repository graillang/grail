# Grail foundations: pre-1.0 decisions

## 1. Defects and release vetoes

0.6.0 baseline. Links are study README lines; A aliases follow [record:18-35](../README.md#L18-L35); D aliases need their study prefix.
**!** blocks 0.6.1: immediate memory/race hazards or a false assurance about checking, generated code, ABI,
profile-independent arithmetic or successful I/O. **–** is not a veto: precision, cost, diagnostics, latent facts,
unchecked caller obligations and changes to documented semantics are separate. Severity describes impact, not scheduling.
**Patch policy** gives the required fix or conservative refusal and diagnostic subject for each veto. “Keep” means
no new refusal in 0.6.1; the regression column also describes eventual behavior. Disable paths, never skip validation.
V12: override the requested release veto ([allocation:9-11](../allocation/README.md#L9-L11)). The compiler correctly charges the allocation;
correct the book now, retain `no_alloc` rejection and make views static in 0.7. No false quiet proof. [allocation:117](../allocation/README.md#L117)

**Safe?** Y = safe client alone, including standard libraries; C = safe use site, needs an unsafe target or foreign value;
N = requires unsafe code; T = external tool/artifact, not a safe Grail execution. For checker/build defects this rates the input.
**Severity:** M memory safety, R race (including affinity risk), W silent wrong result or false proof, X crash (including hard
build failure or nontermination), P precision/API gap, F performance, D docs. A check acceptance is not an observed crash.
Rows give the witness and controls to retain; change snapshot expectations deliberately, not by blessing all new output.

### Safety, identity and claims

ID · alias | Gate | Severity | Safe? | Regression rows and required distinction | Patch policy
---|---|---|---|---|---
S01 · A1 | ! | M | Y | Fresh input escapes into `R`. Reject **all** `HOLE` rows: `finding.alive`, `finding.return`, `lt*` named/typed/bare/`via_b`, shared/scalar/two inputs, `callee-local.*`, `filter_map`, both `g_cb_*_nolife`; keep tied, Owned, iterator and other accepts. [escape:27-50](../escape/README.md#L27-L50) [escape:109-111](../escape/README.md#L109-L111) [lending:28-42](../lending/README.md#L28-L42) | Reject fresh input escape; refuse unproved callable bounds.
S02 · A2/value | ! | M | C | `marked` inferred, annotated, `apply`, unsafe-block specialization lose caller obligation. Keep direct gate, safe wrapper and result mismatch controls. [checker:20-26](../checker/README.md#L20-L26) [checker:40-56](../checker/README.md#L40-L56) [semantics:29-31](../semantics/README.md#L29-L31) | Refuse unsafe function values, including specializations.
S03 · A2/import | ! | M | C | Direct `policy::marked` accepted even fresh modular, reuse off; require uncached rejection everywhere. [checker:109-114](../checker/README.md#L109-L114) | Serialize unsafe, version interfaces; reject missing safety metadata.
S04 · A3 | ! | M/W | Y | Warm body skips `@move`, unsafe callee (C), struct→error, removed default. Flip all; keep body edit, Drop, claims, imported privacy/move controls. [checker:67-81](../checker/README.md#L67-L81) [checker:101-107](../checker/README.md#L101-L107) [semantics:32-34](../semantics/README.md#L32-L34) [blood:292](../blood/README.md#L292) | Disable body replay; recheck, report cold error.
S05 · G1 | ! | M/W | Y | Truncated instance key: depth 17 `read` prints `11 11` instead of `11 22`; Small/Big `id` fails (segfault observed, not asserted in reviewed runner). Require distinct instances; keep depth 16. [generics:41](../generics/README.md#L41) | Refuse truncated or colliding instance keys before emission.
S06 · G2 | ! | W/D | Y | Same collision masks infinite expansion: `rec(7,30)` prints `18`; reject `grow`/`mutual` at definition, keep identity, permutation and acyclic growth. Correct recursion docs. [generics:42](../generics/README.md#L42) [generics:104-117](../generics/README.md#L104-L117) | Reject growing cycles; refuse unbounded expansion before codegen.
S07 · drop:D1 | ! | M | Y | Implicit user Drop reads expired loan: reject owner drop/move/reassign/grow, field/vector/optional/enum/Rc/generic/loop; preserve explicit-drop and assignment errors, Plain and right order. [drop:53-72](../drop/README.md#L53-L72) | Extend loans through drop; reject unresolved drop/owner conflicts.
S08 · core:owned Fn | ! | W | Y | Uncalled capture destructor evades `no_block`, `no_alloc`, `no_panic`, `deterministic`. Reject as for direct Token; slot chain in assembly, not executed. Keep quiet cleanup possible. [core:49-86](../core/README.md#L49-L86) | Unknown destruction = top; reject claims without cleanup proof.
S09 · C1 | ! | M/R | Y | Failure bypasses scoped join: `freed`, `poison` imply stack reuse or recovery racing child. Drain before either; keep scoped controls. [concurrency:63-79](../concurrency/README.md#L63-L79) [concurrency:85](../concurrency/README.md#L85) | Disable borrowing scopes without guaranteed failure drain.
S10 · C2 | ! | R | Y | `slice` admits shared access to transferable-only elements; reject like `vector.ref`, keep `slice.share`. Model risk, not an observed race. [concurrency:86](../concurrency/README.md#L86) | Require Share on shared slice elements.
S11 · C3 | ! | M | Y | Forged scoped record / mutable join list: reject `record`, `ledger` as for `private`. [concurrency:87](../concurrency/README.md#L87) | Make ledger and record private; reject external writes/construction.
S12 · C4 | ! | M | Y | Local key type confusion and reentrant exclusives: reject `key` **and** `nest`; hiding fields alone misses `same()`. [concurrency:88](../concurrency/README.md#L88) | Seal keys; disable mutable Local lending through shared context.
S13 · C5 | ! | R | Y | `migrate`: unclassified handle live across sleep. Prevent migration or refuse; affinity violation possible, no race measured. [concurrency:89](../concurrency/README.md#L89) [async:247-249](../async/README.md#L247-L249) | Pin tasks to worker; refuse migration without transfer proof.
S14 · async:D1 | ! | M | Y | `CancelToken` points inside freed scope: reject direct, record and child escapes like Task return. [async:92-104](../async/README.md#L92-L104) | Refuse token creation until scope-bound cancellation exists.
S15 · allocation:D1 | ! | M | Y | Bump capacity, count and alias forgery: reject `D1-cap`, `D1-count`, `D1-alias`; retain use-after-reset rejection. [allocation:36](../allocation/README.md#L36) [allocation:115](../allocation/README.md#L115) | Seal bump metadata; reject forged construction/writes.
S16 · allocation:D2 | ! | M | Y | `D2-stale-mark` or `D2-fabricated` (`rewind(8)`) splits storage still on drop log. Refuse both. [allocation:116](../allocation/README.md#L116) | Disable offset rewind; require validated marks on restoration.
S17 · M1 | ! | M | N | Valid `.ptr()` in `narrow`: noncanonical byte load seen in assembly; crash not observed. `regular` clears tag. [memory:34-55](../memory/README.md#L34-L55) | Refuse pointer conversion from tagged or unaudited storage.
S18 · M2 | ! | M/D | N | Raw holders lose promised protection: reject drop before read and growth before write like reference controls. [memory:57-71](../memory/README.md#L57-L71) Reject `hazard`; compare `scan`, reassignment and growth. [memory:93-103](../memory/README.md#L93-L103) | Reject conflicting raw loans; disable untracked derivation.
S19 · M3 | ! | M | N | Reject wrong-type `p.write` as for `p.* =`; check moves too. [memory:73-82](../memory/README.md#L73-L82) | Type-check raw stores and moves; refuse mismatches.
S20 · M4 | – | W (latent) | N | False loop stability; body reloads, no stale read visible. S18 closes trigger; audit raw-write invalidation before widening. [memory:93-98](../memory/README.md#L93-L98) | Keep
S21 · A10 | ! | W/D | Y | MAX plus runtime unit: release alone wraps by default. Require traps across profiles, explicit wrap control, reconcile CLI/book. [overflow:7-21](../overflow/README.md#L7-L21) | Trap overflow in every profile; reject implicit wrap mode.

### Boundaries

ID · alias | Gate | Severity | Safe? | Regression rows and required distinction | Patch policy
---|---|---|---|---|---
B01 · F1 | ! | M/P | C | `boundary()` safe `invoke(cfn)` bypasses direct gate, including after unsafe `load`. Gate raw pointers; distinguish checked Grail `cb` by name. [ffi:38](../ffi/README.md#L38) [ffi:88-91](../ffi/README.md#L88-L91) | Require unsafe for indirect C calls.
B02 · F2 | ! | M | T | `bindings()/native()` strict `edit(R)` passes pointer for value. C must agree; keep mixed `byval` control. [ffi:39](../ffi/README.md#L39) [ffi:52-56](../ffi/README.md#L52-L56) | Refuse unverified strict record passing mode.
B03 · F3 | ! | M | T | Same rows, wrong enum width corrupts S layout **and** generated constants. Check against C. [ffi:40](../ffi/README.md#L40) | Refuse unverified enum width/layout.
B04 · F4 | ! | M | T | Same rows, `alt` loses `ms_abi`; match convention or reject. [ffi:41](../ffi/README.md#L41) | Refuse unknown or dropped calling conventions.
B05 · F5 | – | P | T | `bindings()/zlib()` CB/`apply`, `inflateBack` lose callback type; inline parameter refused. Calls still unsafe; restore typed bindings in 0.7. [ffi:42](../ffi/README.md#L42) [ffi:22-28](../ffi/README.md#L22-L28) | Keep
B06 · F6 | – | X | Y | `boundary()` mismatched `cfn(byval R)` crashes checker; diagnose, keep `cfn(R)`. [ffi:43](../ffi/README.md#L43) | Keep
B07 · F7 | – | W | N | `native()` interior NUL truncates, null reads empty (documented). Reject interior NUL, distinguish absence. [ffi:44](../ffi/README.md#L44) [ffi:65-66](../ffi/README.md#L65-L66) | Keep
B08 · F8 | – | P | Y | `boundary()`: no diagnostic for conflicting `same` prototypes of one symbol. Declarations alone suffice; calls require unsafe. [ffi:45](../ffi/README.md#L45) [ffi:88-91](../ffi/README.md#L88-L91) | Keep
B09 · F8/link | – | X | Y | `native()` unused `absent.o` still breaks build as documented; link only referenced bindings. [ffi:24](../ffi/README.md#L24) [ffi:45](../ffi/README.md#L45) | Keep
B10 · raw contracts | – | M | N | `close_h` twice, `alias(r.cptr())` escapes: documented unchecked obligations, not safe holes. Preserve direct `cptr` rejection. [ffi:47-54](../ffi/README.md#L47-L54) | Keep
B11 · A9 | ! | W | T | Inspector accepts `column` and `dxil-only` (byte 36 vs host 24); keep `default` and `swap` verdicts. Mutated packages, no stock misrender shown. [gpu:22-43](../gpu/README.md#L22-L43) | Withhold layout approval without matching per-binary evidence.

### Outcomes, progress and costs

ID · alias | Gate | Severity | Safe? | Regression rows and required distinction | Patch policy
---|---|---|---|---|---
V01 · A5 | – | W | Y | Reverse union or Left/Right: postfix `!` changes extracted type; compare Ok/Err, Some/None, manual match. [semantics:15-22](../semantics/README.md#L15-L22) | Keep
V02 · A6/drop:D2 | – | W | Y | `fail();` continues; unused plain fallible binding passes. `try_join` escapes via tuple, generic sink, record, vector, Some. Keep its discard, unused binding, overwrite, early return and `?` refusals; allow explicit handling. [semantics:23-25](../semantics/README.md#L23-L25) [drop:74-79](../drop/README.md#L74-L79) [async:47](../async/README.md#L47) [core:39-41](../core/README.md#L39-L41) | Keep
V03 · C6 | – | W | Y | Atomic `Run:` fetch_add wraps even checked (documented). Split explicit wrap from checked, preserve ordering probes. [concurrency:46-47](../concurrency/README.md#L46-L47) [concurrency:90](../concurrency/README.md#L90) | Keep
V04 · async:D2 | – | W/X | Y | `cancel` skips Drop; `poison` causes subsequent abort. `try_sleep_ms` drops normally. Document task failure now; S09 gates safety, not user cleanup. [async:106-118](../async/README.md#L106-L118) | Keep
V05 · async:D3 | ! | W | Y | Empty pipe cancelled vs writer closed: `read_fd` returns zero for both. Never report partial download as complete. [async:120-124](../async/README.md#L120-L124) | Refuse cancellable descriptor reads without distinct cancellation status.
V06 · async:D4 | – | X | Y | `waiter`/`setter` livelock with one worker, complete with two. Queue behind ready sibling. [async:126-131](../async/README.md#L126-L131) | Keep
V07 · async:D5 | – | F | Y | Sleeping tasks exhaust descriptors and trigger replacement threads. Compare normal/tight `RLIMIT_NOFILE`. [async:133-137](../async/README.md#L133-L137) | Keep
V08 · async:D6 | – | F | Y | Stack THP eligibility; compare disabled, gate on mapping flags not variable RSS. [async:139-144](../async/README.md#L139-L144) | Keep
V09 · drop:D3 | – | X | Y | Deep list builds but destruction overflows stack; keep shallow order. [drop:81-85](../drop/README.md#L81-L85) | Keep
V10 · drop:D4 | – | X/D | Y | Arc cycle abort unnamed; unclosed File leaks silently vs descriptor reuse with close. [drop:87-91](../drop/README.md#L87-L91) | Keep
V11 · drop:D5 | – | X | Y | Shared build store loses error descriptor: link `may` A→B and B→A vs isolated. [drop:93-106](../drop/README.md#L93-L106) [blood:294](../blood/README.md#L294) | Keep
V12 · allocation:D3 | – | F/D | Y | `literal-len`, `literal-eq`, `task_fail`, bound literal call `rt_lit` and allocate despite book; compare `literal-arg`. [allocation:34-35](../allocation/README.md#L34-L35) [allocation:117](../allocation/README.md#L117) | Keep
V13 · allocation:D4 | – | P | Y | `clear-u64` charged unknown dropper; `push-u64` not provably quiet even with spare space. [allocation:118](../allocation/README.md#L118) | Keep
V14 · allocation:D5 | – | P | Y | `reserve` absent; no pre-sizing, capacity query or fallible reserve. [allocation:119](../allocation/README.md#L119) | Keep
V15 · allocation:D6 | – | X/D | Y | `oom` under address limit: unnamed process abort even inside task. Keep fatal, distinguish from corruption. [allocation:37](../allocation/README.md#L37) [allocation:120](../allocation/README.md#L120) | Keep
V16 · allocation:D7 | – | F | Y | `keys` allocates per insert; `bump` logs trivial drops, `bump-alloc` not quiet. Compare `pool`, `box`. [allocation:43-49](../allocation/README.md#L43-L49) [allocation:121](../allocation/README.md#L121) | Keep
V17 · tree | – | F | Y | Recursive enum `tree`: double boxing per node, drop dominates instructions; compare `pool`, not all enum shapes. [allocation:100-105](../allocation/README.md#L100-L105) [generics:46-49](../generics/README.md#L46-L49) | Keep
V18 · A4 | – | F | Y | `indexed` copies 4,096 B for 8 B vs `inner`/`outer`. Check both backends; `mutate` reads old value today. [indexing:3-7](../indexing/README.md#L3-L7) [indexing:118-125](../indexing/README.md#L118-L125) [indexing:141-151](../indexing/README.md#L141-L151) [layout:33-35](../layout/README.md#L33-L35) | Keep
V19 · A8 | – | F | Y | Leading comment creates 9 of 140 objects vs logic edit 1. Preserve shifted trap location and undo. [builds:14-27](../builds/README.md#L14-L27) | Keep

### Precision, review and documentation

ID · alias | Gate | Severity | Safe? | Regression rows and required distinction | Patch policy
---|---|---|---|---|---
P01 · A7 | – | P | Y | `g_method_sugar` rejects lifetime-bearing receiver vs accepted qualified `next_bytes`. [lending:56-57](../lending/README.md#L56-L57) | Keep
P02 · loans | – | P | Y | Parent-first return, rejoin, `match` miss and loop overwrite rejected vs reordered/sunk, early/retry controls. Keep all `!` conflicts including later iteration. [loans:21-36](../loans/README.md#L21-L36) | Keep
P03 · closures:range | – | X | Y | Postfix dereference expression reverses key span; compare braced form, edit operand. [closures:53-65](../closures/README.md#L53-L65) | Keep
P04 · closures:infer | – | P | Y | Mutable capture inferred immutable without result type; compare annotated control. [closures:55-56](../closures/README.md#L55-L56) [closures:66-70](../closures/README.md#L66-L70) | Keep
P05 · closures:capture | – | P | Y | Length reader moves vector and unrelated field; returning capture once impossible. Compare explicit reference. [closures:39](../closures/README.md#L39) | Keep
P06 · G3 | – | P | Y | `work(d)` bound error inside body; explicit dyn reports same expected/found. Decide at call. [generics:43](../generics/README.md#L43) | Keep
P07 · G4 | – | P | Y | `ds.push(&xs[i])` borrowed dyn loop fails vs unrolled. [generics:44](../generics/README.md#L44) | Keep
P08 · effects | – | P | Y | Erased quiet callback refused for alloc/panic/block vs direct quiet, mixed static and unused loud. Not S08. [effects:15-30](../effects/README.md#L15-L30) | Keep
P09 · async:spawn | – | P | Y | Green `sc.spawn` charged fallback blocking under `no_block` (precision only); yield acceptance is **not** a no-suspend proof. [async:146-148](../async/README.md#L146-L148) [core:39-46](../core/README.md#L39-L46) | Keep
P10 · review | – | P | Y | Interface-only review misses wrong constant like equivalent closed form; keep claims, clock, parameter and failure deltas. Tool limitation, not miscompilation. [review:16-26](../review/README.md#L16-L26) | Keep
D01 · C7 | – | D | Y | Scope availability and capture restrictions stale: `scope`, `detach.borrow`, `affine`. [concurrency:91](../concurrency/README.md#L91) | Keep
D02 · drop:D6 | – | D | Y | Discarded-stack mutex released and poisoned, not permanently locked; trap row. [drop:46](../drop/README.md#L46) [drop:108-110](../drop/README.md#L108-L110) | Keep
D03 · tasks | – | D | Y | “Never run concurrently” vs worker model; audit documentation, not a scheduler observation. [async:71-76](../async/README.md#L71-L76) | Keep
D04 · closures | – | D | Y | W holding borrow captured despite book; keep local reader, refuse escape. [closures:44-46](../closures/README.md#L44-L46) | Keep
D05 · generics | – | D | Y | Rust box spelling; blanket enum boxing claim vs inline `T?` and `E<T>`. [generics:46-49](../generics/README.md#L46-L49) | Keep
D06 · ffi | – | D | T | Conflicting Windows `byval` claims; require target evidence, not extrapolation from Linux `native()`. [ffi:49-50](../ffi/README.md#L49-L50) | Keep

**Runner follow-ups:** at review (`f1d52527`), S05’s segfault was observed but the runner only asserted failure;
S16 lacked a fabricated offset row. `6b2763c0` pins [exit -11](../generics/run.py#L82-L88) and adds
[`D2-fabricated`](../allocation/run.py#L43-L47). After repair require correct distinct instances and rejection of both
rewinds, not merely a changed result. [generics:41](../generics/README.md#L41) [allocation:116](../allocation/README.md#L116)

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
- **Checked everywhere.** Ordinary overflow traps. Checked atomic RMW returns `None` without storing on overflow.
  Name wrapping operations explicitly. Device code needs a failure channel or proof. The SIMD witness used wrap
  mode, not a checked-cost result. [concurrency:141](../concurrency/README.md#L141) [overflow:19-21](../overflow/README.md#L19-L21) [witness:15-18](../witness/README.md#L15-L18) [core:264-268](../core/README.md#L264-L268)

## 4. Minimal semantic core

**Primitives:** typed places in allocations (domain, generation, range, initialized parts); regions and loans;
products and tagged sums; copy/affine/linear ownership; scoped type and region binders with predicates;
`Send`, `Share`, `Owned` and authority values; operations with effect sets and unsafe preconditions;
control-flow edges carrying those facts, including exit, transfer, suspension and synchronization.
No separate closure resource law, task result law or allocator type system. Rules below are proposals, not measurements.

### Values, places and loans

- An allocation has size, alignment and generation. Free, growth and reuse end the generation even if its address
  recurs. Remapping starts another allocation. [memory:137-145](../memory/README.md#L137-L145) [memory:189-190](../memory/README.md#L189-L190)
- Project left to right once, check each index once, loan the base through the leaf read.
  Move or copy only the consumed place.
  Rows, columns and pools remain containers: scan winners reverse with projection. [layout:27-39](../layout/README.md#L27-L39) [indexing:129-149](../indexing/README.md#L129-L149)
- Loan = place/range + origin region + access. Reborrow freezes overlapping ancestor access except compatible reads
  and designated interior mutation. Exclusive immediately except the call reservation above. Compute holder liveness
  per successor including variants, defer and destruction; union possible origins at joins, iterate backedges including
  zero trips, strong-kill only proven overwrites. No callee-body guesses; deterministic work limit, diagnose unresolved
  obligations. Recheck mutation roots, never revive stale bounds on loan expiry. [loans:41-55](../loans/README.md#L41-L55)
- Leases form a range tree rooted at the allocation. Reborrows are children; derived raw pointers share the source
  lease. Retain loans through last holder use. Access through L requires a live lease, containment and permission.
  End each overlapping lease other than L and its ancestors if that lease is exclusive or the access writes.
  Ending a protected parameter lease during its call is forbidden. Even whole-buffer authority cannot bypass this.
  Interior mutation is an explicit exception to freezing, not to race rules. [memory:144-151](../memory/README.md#L144-L151)
- Addresses alone confer no authority: use provenance-preserving offsets or explicit exposure/recovery. Typed accesses require range,
  alignment, initialization and valid values; separate uninitialized, unaligned and volatile operations. Volatile
  is not synchronization. Addressed storage has natural width, no leaked tags. [memory:137-162](../memory/README.md#L137-L162)
- Private fields, affine moves by default. Opt into structural Copy only without Drop or embedded loans. `..` selects
  declared accessible defaults only. For a shared reference, explicit reborrow retains its region; `[copy x]` on a
  borrowed capture must not manufacture an owned value. [semantics:48-51](../semantics/README.md#L48-L51) [closures:146-156](../closures/README.md#L146-L156)
- Designated Result and Option lower to tag tests. `?` returns failure with cleanup (None only into Option); map errors
  explicitly. `??` evaluates fallback only on failure; `expect(reason)` traps. Same payload on both sides is fine.
  Other sums require match. Discard (`ignore` included) and fallback may discard only droppable payloads;
  otherwise explicitly match and consume them. [semantics:38-47](../semantics/README.md#L38-L47) [drop:162-169](../drop/README.md#L162-L169)
- Ordinary overflow traps; checked atomic RMW overflow returns `None` without storing. Wrapping operations
  are explicitly named. [overflow:19-21](../overflow/README.md#L19-L21) [concurrency:141](../concurrency/README.md#L141)
- Linear = no implicit loss on **normal** paths, including `?`, cancellation answers, overwrites and loop edges.
  Move the obligation with its carrier; return, consume, destructure and account for parts, or use a type-authorized
  discard. Propagate through aggregates and environments. No universal forget or linear Drop. Task outcomes and
  Result use this rule; Option alone is not a failure. [drop:162-172](../drop/README.md#L162-L172) [core:199-203](../core/README.md#L199-L203)
- Normal exits destroy initialized remainder once; error returns additionally activate `errdefer`. Traps skip
  remaining user cleanup; containment drains runtime registries. Drop cannot suspend or propagate. Locals and
  active defers interleave last first, then parameters in reverse;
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
- **Package policy: no new trust.** For ordinary packages (agent output included), forbid handwritten unsafe,
  new unsafe claims, externs and raw operations. Check imports and generated code even on cache hits. Only pinned
  trusted leaves may implement these operations; list primitive, contract digest, provider, target ABI evidence,
  foreign binary and reviewer transitively. Reject unknowns or changed pins. This is separate from denying ambient
  authority; the trusted runtime, compiler and foreign contracts do not disappear. [blood:93-103](../blood/README.md#L93-L103)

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
  Validate pool identity, slot and generation under borrow/lock, return a tied loan; retire exhausted generations.
  Liveness does not imply exclusivity. [blood:201-208](../blood/README.md#L201-L208)
- C: one symbol, one verified prototype/layout. Raw calls unsafe. Audited extent, direction, nullability, lifetime,
  release, thread and status contracts generate rechecked wrappers. Scoped callbacks lend; retained ones own stable
  environments until unregister **and drain** or destroy-notify. No cross-frame unwind. [ffi:79-117](../ffi/README.md#L79-L117)
- GPU: offline HLSL/DXC. Require exact schema (including matrix order and strides) for every binary and permutation.
  Device storage is disjoint. Future kernels require static, wire-safe captures, no host pointers, dynamic calls,
  heap, OS grants, suspension or implicit host destruction. [gpu:3-9](../gpu/README.md#L3-L9) [memory:196](../memory/README.md#L196) [closures:235-238](../closures/README.md#L235-L238) [core:264-268](../core/README.md#L264-L268)

**Does not fit:** implicit join-on-drop that parks, unchecked retention of a scope token, or a handler that erases
primitive effects. Replace with scope drain, named regions and checked policy arguments respectively. One-shot
suspension is internal: answering a request neither supplies authority nor proves cleanup quiet. [core:10-16](../core/README.md#L10-L16) [core:182-203](../core/README.md#L182-L203)

## 5. Cross-study redesigns to test

### Definition store and edit receipts (adopt architecture, test reuse)

Follow Blood’s proposal, not hash imports or live replacement. Names and nominal identity stay. Anomalyco’s
published times are not replications; jkindrix’s session indices can churn on insertion **and** miss a changed
callee. A digest cannot repair a missing interface field (S03). [blood:5-8](../blood/README.md#L5-L8) [blood:162-171](../blood/README.md#L162-L171) [blood:222-226](../blood/README.md#L222-L226) [checker:109-114](../checker/README.md#L109-L114)

Specify nodes **before** reuse: versioned, domain-tagged, length-delimited canonical fields; nominal anchor =
package/module, kind, qualified name and disambiguator. Scope/slot for locals. Record positive and negative lookups
(absent candidates and applicable impl sets). Hash recursive groups in anchor order, internal edges by local slot,
external edges by required key; member = group digest + slot. Compare full encodings on hits. [blood:228-237](../blood/README.md#L228-L237)

Identity | Required inputs and invalidation
---|---
Interface | One import/check/review schema: visibility, fields/defaults/order, tags, move/Copy/linear, binders, bounds, retention, safety, capabilities, grants, call/drop effects, FFI proof. Solve summaries to fixed point. [blood:238-244](../blood/README.md#L238-L244)
Implementation | Resolved normalized body, own declaration, observed contracts and lookups, compiler/rules/options. Recheck changed reads; stop propagation at unchanged observed summaries. [blood:238-244](../blood/README.md#L238-L244)
Specialization | Checked body, complete type/value arguments, selected impls, literal/environment, layout/glue, constants, inline/template inputs, target ABI/features, backend/runtime/flags. No depth truncation. [blood:245-249](../blood/README.md#L245-L249)
Position | Stable site slots → current spans for diagnostics, traps and debugging; only source-observable locations affect code. [blood:249-250](../blood/README.md#L249-L250)
Link | Close provides/requires transitively over descriptors, thunks, literals, relocations, site tables and foreign inputs. One ABI-compatible provider per requirement; publish atomically. [blood:251-256](../blood/README.md#L251-L256)
Test | Test and reachable implementations plus toolchain, data, provider, seed and environment. Unknown dynamic or ambient inputs widen selection or force reruns. [blood:257-266](../blood/README.md#L257-L266)

Conditional edits require matching base root and declaration key. Return before/after roots, checked contract and trust
deltas, affected callers with reasons, tests run/reused and replay inputs. Reject stale edits. A wrong constant must
invalidate dependent tests even when the interface is unchanged; require independent oracles and full-suite audits,
not general exit tracing. [review:18-23](../review/README.md#L18-L23) [review:37-38](../review/README.md#L37-L38) [blood:257-266](../blood/README.md#L257-L266)

**Veto reuse** on cold/fresh/warm divergence, missed affected tests, unstable recursive keys after unrelated insertion,
merged G1 instances, either failed `may` link order, more than one new part for a leading comment or stale trap
locations. Test candidate insertion, failed edits and undo. Coarsen if validation costs more than recomputing.
[blood:288-306](../blood/README.md#L288-L306) [blood:310-314](../blood/README.md#L310-L314)

### Drain before reuse, not a universal runtime

Require completion from **every** scoped child, I/O user or registered callback before returning storage permission.
Cancellation, timeout and unregister alone do not suffice. Inject failure between enqueue/start/finish and race wake
against reuse; reject any late access, double release or stale wake. Defer unified GPU machinery: the ABI experiment
never dispatched. [concurrency:85](../concurrency/README.md#L85) [ffi:107-114](../ffi/README.md#L107-L114) [core:246-258](../core/README.md#L246-L258) [gpu:42-43](../gpu/README.md#L42-L43)

### Optimize projected reads first; prototype checked SIMD separately

- Start with stable shared base → field → fixed-array scalar, literal/local index, no calls or mutation in the suffix.
  Compare `indexed` with `inner`/`outer` on **checked** native and release builds. Preserve evaluation, both bounds,
  traps and explicit snapshots. Require equal sums, no whole-tile transfer on the linked inner backedge and repeatable
  improvement over checked baseline on large tiles without a small-tile regression beyond run noise. Do not infer a
  general destination-passing rewrite or wider IR from this. [indexing:39-46](../indexing/README.md#L39-L46) [indexing:127-151](../indexing/README.md#L127-L151) [lowering:45-48](../lowering/README.md#L45-L48)
- Prototype library `load32(slice, at)` with checked fallback. For **each** slice prove `at ≤ starts ≤ len` and
  `32 ≤ starts − at` before removing its check. Validate exact descriptor generation, access and lanes; invalidate
  on alias writes, growth or suspension. Report retained checks and reasons. Reject a single stale, wrapped or
  out-of-bounds proof; require useful speed over checked scalar code. [blood:125-132](../blood/README.md#L125-L132) [blood:318-321](../blood/README.md#L318-L321) [witness:20-43](../witness/README.md#L20-L43)

## 6. Dependency order and stop conditions

### 0.6.1 — contain first, no new language contracts required

Publish §1’s patch policies, supported-target matrix and expected diagnostics **before** implementation. Each refusal
names the operation, violated guarantee and site (or artifact/target); reject before emission, binding or launch.
Keep controls unless a documented path-wide refusal applies; test that refusal now and restore positives in 0.7.

Proposed gate matrix | Required evidence | If missing
---|---|---
Linux x86-64 native and release | Same valid outputs, checked overflow/traps and fresh/imported/warm diagnostics | Block host release
Each other host/ABI | Same host suite and layout audit | Mark unsupported; reject target selection
Strict C binding per target | Independent C prototype/layout checks for claimed modes | Refuse unverified modes (B02–04)
SPIR-V and DXIL per permutation | Binary-bound schema and matching offsets/order | No verified package or typed launch (B11)

1. Fix A1–A3/A10. Restore S03’s unsafe bit **before** hashing, invalidate old formats and disable suspect replay.
   Measure checked release cost; never accept wrapping for speed. Pair key truncation refusal with cycle rejection.
   [record:148-155](../README.md#L148-L155) [checker:109-134](../checker/README.md#L109-L134) [overflow:19-21](../overflow/README.md#L19-L21)
2. Close remaining **!** rows by the listed fix or refusal. For S07 conservatively keep loans live through possible
   user drop or reject; do not wait for new liveness analysis. Remove unsafe task fallback; require containment
   drains before poison/reuse. Disable cancellable reads that can claim false EOF, not ordinary error handling.
   [drop:148-151](../drop/README.md#L148-L151) [concurrency:85](../concurrency/README.md#L85) [async:120-124](../async/README.md#L120-L124)
3. **Release gate:** invert affected snapshot rows deliberately. Compare status, diagnostic code/message/span and
   supported valid behavior uncached, fresh modular and warm with reuse off/on, local/imported/transitive edits and
   undo. Stress supported scoped failures under sanitizers after repair. Missing evidence never grants approval.
   [checker:125-134](../checker/README.md#L125-L134) [concurrency:175-178](../concurrency/README.md#L175-L178)

### 0.7 — restore functionality under checked contracts

1. **Before implementation**, specify the normal/error/trap control-flow graph, partial initialization, lease creation,
   reservation, activation and invalidation. Elaborate exit edges before loan/effect analysis. Implement places,
   tagged outcomes, linear consumption, raw leases, checked atomics, static literals and validated marks.
   **Gate:** S07, partial construction, overwrite, loops, defer/error and trap controls agree. Prototype the memory
   interpreter. No broader loan acceptance yet. [drop:41-46](../drop/README.md#L41-L46) [drop:145-169](../drop/README.md#L145-L169) [memory:137-162](../memory/README.md#L137-L162)
2. **Then specify and serialize** callable subtyping (receiver, binders, retention, safety, capabilities, per-input E/D
   dependencies); define wait signatures `Result<T, WaitError>` with cancellation/timeout distinct from EOF. Specify
   wake vs cancellation ownership: one winner claims the generation, losers cannot resume or free; drain before reuse.
   Restore disabled callables, scoped work, waits and verified boundary modes only under their proofs. Implement
   package trust checks, deadlines, scheduler timers, fair yields and non-huge stacks. [effects:34-43](../effects/README.md#L34-L43) [async:7-25](../async/README.md#L7-L25) [core:246-258](../core/README.md#L246-L258)
   **Gate:** reject unlisted providers even warm. Test imported capture edits, quiet cleanup, cancellation replay and
   input conservation. Separately stress migration, atomics, wake/reuse and callback teardown on multiple workers;
   single-worker replay proves none of these. Fix docs and checker crashes before interface freeze. [blood:315-317](../blood/README.md#L315-L317) [async:239-241](../async/README.md#L239-L241)

### Compiler architecture — after contract parity

1. Freeze §5’s canonical schema, negative dependencies and recursive-group identity. Specify an independent validator
   that reconstructs the bound at the exact access or keeps the check. Reject forged hints, code swaps and stale
   sources. Audit `noalias`, raw writes, `pv_lent`, descriptor hoisting and resume kills before widening loans.
   **Gate:** invalid controls stay rejected; optimized growth/bounds/drop behavior agrees. [loans:50-59](../loans/README.md#L50-L59) [witness:20-43](../witness/README.md#L20-L43)
2. Shadow-record reads, then enable definition and test reuse only after §5’s veto suite passes. On a pinned host
   target **p95 ≤32 ms** for correct warm private-edit checks, not a timeout or measured promise. Separate CLI and
   resident results; report p50/p95, body misses, bytes, peak memory, startup, check, test, codegen and link across
   compiler, Borg and small edits. No credit for a fast false hit. [blood:268-274](../blood/README.md#L268-L274) [blood:292-306](../blood/README.md#L292-L306)
3. Establish checked native/release baselines before §5’s projected-read and SIMD trials. Fix inputs, toolchain and
   output sinks; compare repeated isolated runs, clean/edit builds, throughput, text and peak storage. Stop on wrong
   output, trap order or regression beyond baseline noise. [blood:144-148](../blood/README.md#L144-L148) [indexing:127-139](../indexing/README.md#L127-L139)
   **GPU gate:** reject bad packages on Vulkan and D3D12, then fence and compare swapped-input readbacks to the CPU
   oracle before comparing occupancy, throughput or permutation build cost. [gpu:43-49](../gpu/README.md#L43-L49) [closures:235-238](../closures/README.md#L235-L238)
