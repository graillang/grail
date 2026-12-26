# MIR lowering controls (Linux x86-64)

These regression checks are for code generation, not a way to count application
coverage. Set `G` to the absolute path of a compiler built from the checkout.
Run from the root with `ulimit -c 0` (some tests deliberately abort).

## Integer operations

- `bun tests/mir/arithmetic-traps.mjs "$G"`: two MIR paths, native and release
  execute the same checked program. Require success on valid inputs and **both**
  SIGABRT and the exact first diagnostic line for each of ten dynamic failures.
  The legacy paths also append source locations, which this test does not require
  of MIR. Check the linked dump, not just output. A fallback cannot pass as MIR.
- `bun tests/mir/emit-neg.mjs "$G"`: construct the unary opcode via the compiler API,
  assemble and link the two emitted bodies with clang and execute five word
  patterns per path. Testing only source `-x` can instead exercise subtraction.

The runtime assigns 1 to bounds, 2 to overflow, 3 to negative-to-unsigned, and
5 to division by zero. The bridge and both emitters must use these same codes,
including for the checked shift and signed minimum divided by −1. Division and
remainder by zero used to say overflow; overflow said negative conversion.
`OP_NEG` is inside the numeric interval from `OP_ADD` to `OP_SHR` but takes
**one** operand. The old dispatch silently returned its input on native and
emitted a shift by nonexistent `%v0` on LLVM.

## Raw addresses and alignment

`bun tests/mir/raw-pointer-offset.mjs "$G"` requires all five driver functions
in strict MIR, both native and LLVM. A raw offset is a wrapping word count
times the **source layout** stride; forming a one-past or unaligned address
is not itself a load. An LLVM raw pointer parameter must not promise its
pointee's alignment, which previously let the optimizer discard a required
trap. The test checks both direct and offset reads for the alignment abort,
addresses with negative offsets, record stride, overflow and once-only
argument evaluation. This does not make an arbitrary dereference safe.

## C record projections

`bun tests/mir/c-fields.mjs "$G"` exercises the supported field layouts and
checks explicit fallback for over-aligned x86 native frames and potentially
unaligned inner projections in packed LLVM records. Projecting an aligned
word uses the ordinary word path; reading a packed word or a narrow scalar
uses its actual storage width. Interior addresses, copies of embedded arrays
and snapshots of nested records must not alias each other accidentally.
Fallback is checked against both strict compilation and the linked dump.

## Byte vectors

`bun tests/simd/mir_u8x16.mjs "$G"` checks splat, guarded load/store,
equality and bitmask on both paths. Each true byte must be all ones; lane
zero is bit zero. The test checks every mask and its inverse, thirteen guards
per emitter and the two hashmap probe bodies on an executable that inserts
200 entries and prints `200 21900`. The separate negative driver must still
report four skipped bodies, including 32 lanes and unsigned greater-or-equal.

## Indexed reads and writes

`GRAIL_COMPILER="$G" bun tools/test-composition.mjs --strict --table t16`
requires the *linked* definitions. Byte assignments exercise both a known
in-bounds offset and the runtime index check. The value check on a wide input
must happen before truncation even for a proved index. The test writes through
slices, leaves neighbours unchanged and checks empty iteration, values 255,
256 and UINT64_MAX, compound assignment, and the distinct indexed bounds
message. The four bad runs per emitter require SIGABRT, no stdout and the
expected first error line. The map test snapshots scalar, signed and floating
values across mutations. It previously ran entirely through fallback.

The 12 new cells failed with the preceding `00b300218` compiler: missing
bodies in ten, wrong arithmetic diagnostics in two. With the combined changes
all 20 pass and `--strict` passes 2,208/2,208 cells. This checks selected
operations, not the 95% application requirement or the ownership verifier.

## Truncating owned vectors

`bun tests/mir/vec-truncate/check.mjs "$G"` emits and executes both MIR paths.
The word and inline cases previously fell back at the dropper address load.
Both now charge the actual helper's effects, pass its address last to the
runtime, and drop the removed tail backwards. Thirteen drops in the fixture
include repeated clear, drop order within a pair and fresh values at exit.
A no-allocation caller with an allocating drop still fails with E6221. Plain
words and byte vectors do not acquire a helper. The native glue itself still
counts as skipped: `--mir-strict` correctly rejects the owned unit even
though all four source bodies are present. This is not an ownership proof.

## Unsigned byte comparisons

`bun tests/simd/mir_u8x16.mjs "$G"` requires actual `simd.ge.u8x16` and
`simd.bitmask` in `hashmap::insert_slow` and the test probes on both MIR
backends. x86 tests `min_unsigned(x,y) == y`; LLVM uses `icmp uge` and
sign-extends the one-bit mask. `mir_u8x16_ge.grl` checks all 65,536 pairs
and both orders of a mixed vector (59227 and 31413). The previous compiler
skipped both compare bodies. Mixed-support tests still require four honest
skips: unsigned `lt`, wider lanes, mask splat and mask negation. The same
`ge` case that formerly had to fall back must now be a definition.

## Floating comparisons and selection

`tests/simd/mir_f64_mask.grl` (`float_mask` in `t16`) previously skipped
`pair` and `quad` at `ge`. Both now have linked definitions. `f64x2` and
`f64x4` comparisons produce canonical zero/all-ones masks. `ne` includes
unordered lanes; `eq` and the four order relations are ordered. `&`, `|`,
`^` and `bitmask` consume those words. `select` reads the chosen word without
converting either float. The two probe lines `-0 8` and `NaN inf` exercise
signed ties and unordered inputs. The quad probes require exact masks
`2 13 0 2 9 11` and `8 7 1 9 4 12` as well as both combined masks (9, 5).
All four linked configurations agree. Other shapes and reductions still use
the existing fallback tests in `bun tests/simd/mir_f64.mjs "$G"`.

## Arithmetic source identities

`bun tests/mir/check-sites.mjs "$G"` finds 14 checked operator tokens in a
small source fixture independently of the dump. It checks the owning function,
path, line, column and check kind even with multiple operators per line,
signed and unsigned arithmetic, and indexed compound assignment. Native,
LLVM and both MIR targets must agree, reject six corrupted dumps apiece,
then link and run. Before this change neither MIR composition cell had the
required identities. This fixture is **not** a general source-obligation
counter. It excludes static proofs, generics, strings and comments.

A checked integer operation carries a nonzero module-local ID and a location
when the source operator is available. `; file` and `; loc` trailers encode
its file path (hex bytes), line and column. A module-local ID is **not** the
address of a failure record. `rt_trap_site` takes a pointer or zero; both
emitters pass zero until they have an actual record. Passing ID 1 instead
made both linked overflow probes segfault during error reporting. The core
fixture keeps ID 777 in the dump but not the call. `bun tests/mir/arithmetic-traps.mjs "$G"` checks the ten trap messages and abort signals, including overflow and
division by zero, rather than accepting an arbitrary failure.

## Raw allocations and borrowed C records

`bun tests/mir/alloc.mjs "$G"` exercises the default backend and both MIR
paths. `alloc` and `alloc_uninit` evaluate the count once, multiply by the
same byte stride as pointer arithmetic with word wrap, then clear the block
only for `alloc`. The C record address is the dereferenced storage word,
not the address of the binding. Copying that word must still create a fresh
loan holder. `blocks`, `uninit` and `record` were missing from both MIR
dumps before the fix. All five bodies now lower; two `is_null` controls
still skip. Seven source errors cover unsafe context, count type, allocation
effect, temporary addresses, conflicting reads/writes and escape. A raw
load one byte past an aligned base must abort with the alignment diagnostic.

## Atomic words and fences

`bun tests/mir/atomic-word.mjs "$G"` requires definitions for six word
operations and callers, and three nested-record probes. The old compiler
skipped five of the six bodies and two of three nested probes on both
backends. A shared record containing an atomic is not `readonly` even three
records deep. A plain record remains `readonly`. The expected CAS value is
snapshotted before evaluating the desired argument, which may change the
binding. Load/store, fences, wrapping arithmetic, unsigned min/max, bitwise
operations, swap and strong compare-exchange use the requested ordering.
LLVM CAS failure ordering is acquire for acquire/acqrel, monotonic for
relaxed/release and seq_cst for seq_cst. Native CAS-loop labels are assigned
after joining the fallback and MIR streams so they cannot collide.

The mixed fixture still requires explicit fallback for a narrow cell,
weak CAS, checked addition and a boolean cell. A move during the store
argument is refused. An operand that divides by zero must abort before the
store. This is not a switch to an all-MIR backend.

## Marked C calls on Linux x86-64

For ordinary fixed SysV calls, MIR saves the worker and timing information
before entering C, passes the actual arguments and preserves the result
across the return hook. No worker reload after retake. A warning names the
C symbol, not the Grail alias. The name must survive LLVM splitting a unit
between workers; a `.L` assembler temporary failed to link. LLVM also marks
the call `nobuiltin`: an external name alone does not grant libc semantics.

* `bun tests/mir/ffi-words/check.mjs "$G"`: six or fewer integer words,
  nested calls, signed and unit results, a worker retake and the warning.
  Seven source bodies lower on both MIR paths. Bare, blocking, narrow,
  floating, seven plain words and both variadic controls still skip.
* `bun tests/mir/ffi-args/check.mjs "$G"`: six source bodies exercise
  `CStr`, immutable `CPtr`, signed `i32`, and an optional final borrowed
  C record containing one naturally aligned `u64`. Seven or eight arguments
  require that final output. C sees the storage address; pointers are not
  assumed distinct, non-null or write-only. A shim returns dirty upper
  bits above `eax`. Two stack positions, incoming data, repeated writes,
  aliasing, active loans and temporary output diagnostics are checked.
  Seven unsupported shapes still skip. Both backends formerly skipped
  `open`, `write`, `call7`, `nonnull` and `signed_value`.

These are offline C shims, not calls into the real store. Neither suite
relaxes the unsafe boundary, non-blocking checks or fallback for other ABIs.

## Linked composition replay

From `1446121ff` plus this table, with a matching compiler `G`:

```sh
export GRAIL_HOME="$PWD" GRAIL_COMPILER="$G" SDL_AUDIODRIVER=dummy
bun tools/test-composition.mjs --strict --table t16
bun tools/test-composition.mjs --strict
bun tools/gen-composition-doc.mjs --check
```

`t16` grew from 20 to 38 cells. The previous compiler failed each addition
at its introduction: 8/8 missing bodies for owned truncation, byte and
float masks and marked foreign calls; 2/2 missing check identities; 8/8
missing bodies for allocation, atomic words, nested cells and C arguments.
The two assembly paths also require linked execution, C shims compiled
inside the test directory and exact traps. Only the changing decimal address
is normalized for the misaligned read, after checking it is 1 modulo 8.
Result: 38/38 and 2,228/2,228 across 17 tables. The same candidate passed
`bun tools/audit-surface-budget.mjs` (57/57), `bun tools/test-gate3.mjs --strict` (6/6) and `bun tools/test-prover-attacks.mjs` (107/107, 89/89
forged facts and both positive controls). The separate ownership audit
still reproduced the erased distinctions. No verifier credit.

## Byte views across the SysV boundary

`bun tests/mir/ffi-slices/check.mjs "$G"` builds an offline C shim. Both
MIR emitters split a borrowed byte view into its data address and byte
length, including a split across register six and the stack. The pointer
is raw. Empty views can have a null address, shared views can overlap,
and the descriptor storage can be written as integer words. The tests
read and modify a subview, check the bytes on both sides, exercise two
shared views and verify eleven argument words in order. Loan, unsafe,
type and effect diagnostics are checked separately.

The earlier compiler (`1446121ff`, optional second argument) lowered 1/4
positive functions. Now all four lower and execute. Three view parameters
and a four-field output remain explicit fallbacks at this step. Both still
execute against the C shim. No implicit `str` conversion was added.

## Unit results are not void locals

`tests/mir/unit-call.grl` discards, binds and reassigns the result of a
state-changing unit function. Both MIR backends must include `tick`, `work`
and `main`, perform exactly three increments, and return success. With the
previous bridge the dump had five locals of type `void`. The x86 object
linked despite the invalid IR; clang rejected `alloca void`. The bridge
now keeps the void call and synthesizes a zero word for its unit result.
Local storage is never void. `compiler/tests/mir_core.grl` also forges an
unused void local and checks verifier rejection.

This was reduced from an ignored `register_player_wallet` result in the
Abundance engine. With the handle call below, `run_engine` became visible
in MIR for the first time in this replay. The first LLVM dump could not
produce an object. After the fix, `cc -c mir.s.mir.s` and
`clang -c -O0 mir.s.mir.ll` each produced an object defining
`f_4_main_run_engine` with an external `ab_sl_SDL_Vulkan_DestroySurface`
reference. That checks object generation, not a graphics run.

## Opaque handle arguments

`bun tests/mir/ffi-handles/check.mjs "$G"` passes a typed handle
by value and checks its bits with C on x86-64 Linux. The compiler does not
turn a handle into a Grail integer or a pointer. The marked bridge passes one
integer-class word to the foreign function. Compare `1446121ff` as the
optional second binary: all three positive functions skipped there, all
three now lower, link and execute with both emitters. Output handles,
unmarked calls and blocking calls stay on the existing path. Mismatched
handle types, forging a handle and missing `unsafe` remain diagnostics.

## Checked atomic counters

`bun tests/mir/atomic-word.mjs "$G"` exercises the five legal orders for
both checked fetch methods on unsigned 64-bit cells. A failed bound returns
`None` without writing, not even a no-op CAS. The success path compares and
swaps, tests its returned word against the expected value and reuses the
observed value on retry. Arguments run once. Tests inspect the control flow,
old values, overflow and underflow traps from `expect`, narrow-cell fallback,
rejected borrowed moves, and both release loops and acquire fences in the
actual `Arc<u64>` destructor. The checked fixture gains four MIR bodies
(`retain`, `release`, `edges`, `main`); `change` was already present.

## Linked replay through checked atomics

On `c7eb22dd3` the strict t16 subtable runs **46/46** and the full matrix
**2,236/2,236**. Use `bun tools/test-composition.mjs --strict --table t16`
then repeat without `--table t16`. The new linked cells require the declared
MIR bodies, exact output, no void locals and both checked counter aborts.
Before their respective changes, four handle/slice cells failed for missing
bodies (38/42), two unit cells failed for void locals or LLVM codegen (42/44)
and two checked-counter cells failed for missing bodies (44/46). A fallback
that happens to return the right answer cannot pass.

## Arithmetic source and operand controls

`bun tests/mir/check-sites.mjs "$G"` independently parses the source
expressions in `check-sites.grl`. Compare the ordered arithmetic operands,
widths, signedness and result flow with the MIR, without depending on SSA
numbers. For each of the four compiler modes, the test accepts the direct
and linked dumps, executes the binary, and rejects 14 corrupt dumps and
four source-only edits. Changing the guarded value, swapping operands,
narrowing the result or dividing by a different value all passed the
previous location-only oracle. Both t16 `sites` cells use the stronger check.

This is a fixture oracle, **not** a general source-obligation counter or a
proof of CFG semantics. It models these straight-line expressions, the
zero branch of signed remainder, and the fixture's single vector cell.
It does not prove comparison predicates, dominance, loop facts or arbitrary
aliases. Nothing is elided by this test.

## Record liveness

Constructing a non-C record with `Drop` writes one live byte immediately
after the last field. Reuse the same MIR byte-address calculation used for
field access. `tests/mir/drop-live.grl` covers byte 9 in tail padding and
byte 8 in the trailing storage word. The old compiler skipped `padded` and
`extra`; the new one includes both. All four executions (dev, release,
MIR native and MIR LLVM) print `tail 17 251`, `full 29`, `tail 31 251` in
that order. `bun tests/mir/atomic-word.mjs "$G"` also requires the actual
`Arc::clone` MIR body, one relaxed CAS and reference counts 1 → 2 → 1.
`Arc::new` is still separate.

`bun tools/audit-mir-ownership.mjs "$G" --test` now requires `run` in
`drop_branches`, including diagnostic-only dumps. Before this change
that test expected two bodies and five skips. It now requires three
bodies and four specifically identified native drop helpers. Both MIR
backends still reject `--mir-strict` on the helpers, and the audit without
`--test` still exits 1 because all four ownership collisions reproduce.

## Output records and unsigned inputs

`bun tests/mir/ffi-args/check.mjs "$G"` and
`bun tests/mir/ffi-slices/check.mjs "$G"` now also exercise one or two
trailing `&mut` C records, nonempty, unpacked and aligned to at most eight
bytes. The pointers cross as raw SysV words. `u32` inputs are checked with
high bits set in registers and on the stack. The C shims check distinct
bindings, signed field values and an inline three-byte array alongside
two slice arguments (eleven ABI words).

The `records` and `commit` inputs went from 1/7 and 1/2 lowered functions
to 7/7 and 2/2 on each backend. Misplaced, packed, over-aligned or three
outputs, unsupported unsigned returns and three byte views still fall
back. Retain the five source checks for loans and effects; expanding a
pointer ABI does not grant another mutable borrow.

## Channel holder reads

`bun tests/mir/chan-slot-read.mjs "$G"` exercises the standard library's
private holder protocol. Load one eight-byte aligned word even for the
narrow scalar and boxed record. For a boxed frame, copy its contents and
free the same address once. Preserve the private method diagnostic and
guard the alignment. Both channel specializations of `recv_with` and
`Drop` must lower. Test the narrow negative value, an empty receive, and
exact output `drop 1`, `done`, `drop 2` (received and queued records).
Native-only drop helpers are still reported, including in strict mode.

## First shadow pass on typed MIR

`--dump-mir` writes an additional `<output>.mir.shadow` beside the MIR.
This is a diagnostic, **not an input to optimization**. The bridge reads
promoted SSA before constant folding or `validate_checks`. Discard its rows
if final verification fails; an early verification error on a retained
function instead produces `unverified SYMBOL REASON`. An empty file is
not evidence of completeness. The front end can already have removed
operations, and some kinds of checks never appear as MIR guards.

Each `check SYMBOL ID SITE LOC OP SUBOP TY A B RULE WITNESS RESULT` row
describes a live bounds, zero or overflow check in a reachable block.
Numbers are decimal; IDs and operand IDs refer to **pre-SCCP** instructions,
not the final `.mir`. `SITE` and `LOC` identify the `.mir` location row.
`checked` means no claim, `skipped` means outside the search budget,
`rejected` means a claim failed verification, `proved` means the independent
checker accepted the claim. Even `proved` does not request removal. The
existing passes may independently remove or retain any of these checks.

The solver looks back at most 32 slots and proposes at most 64 claims per
function. The checker reads the actual operands, types and locations and
reconstructs the edges from the terminators, not the solver's predecessor
cache. It accepts only unsigned 64-bit operands and acyclic CFGs. Rule 1
checks literal operands; rule 2 cites a preceding identical zero/bounds
guard in the block; rule 3 cites an integer comparison on the sole incoming
edge. An extra edge, missing guard, different SSA load or wrong width is
not evidence. Maximum 4,096 definitions, 4,096 block slots, 512 blocks
and 2,048 raw edges per claim. A promoted slot can leave a dead instruction
in its block list until DCE; a live use of it remains invalid. The final
verifier still rejects even a listed tombstone.

```sh
export GRAIL_HOME="$PWD" GRAIL_JOBS=2 SDL_AUDIODRIVER=dummy
G=$(bun tools/native.mjs build)
for mode in '' --release; do
  for name in mir_proof mir_shadow mir_core; do
    "$G" build --no-cache --module-root "$PWD/compiler" $mode \
      "$PWD/compiler/tests/$name.grl" -o ".work/test-$name"
    ".work/test-$name"
  done
done
bun tests/mir/shadow.mjs "$G"
GRAIL_COMPILER="$G" bun tools/test-composition.mjs --strict --table t16
```

All three direct suites passed in dev and release. The checker tests 80
assertions, including forged site and value IDs, changed predicates,
stale loads, a switch predecessor and a backedge. The shadow limit test
requires 64 accepted claims then five skipped. The linked test checks
six pre-SCCP guard sites, only the identical repeated divisor proved,
and ten corruptions rejected on each of four compiler paths. The two new
t16 cells failed with missing reports on `16826f654` (54/56) and passed
on the shadow compiler (56/56; full strict 2,246/2,246).

### Shadow replay

Binary `b41c305a05a44b8b218846d3907d25930222b9d368b01c85a3d6dc06e0e86a9d`.
Compare against `16826f654` using the [entry inputs](mir-coverage.md#channel-replay-at-16826f654):
same raw argv except compiler and output paths, same cwd, same runtime and
standard library. Keep the actual build arguments; a stale command using
an older runtime omitted `rt_mir_ffi_enter` and `rt_mir_ffi_leave`. Changing
the working directory also changes embedded `required by` paths. With
those inputs held fixed the combined assembly, `.mir`, `.mir.s` and
`.mir.ll` files were byte identical for each row.

| Target | Guard rows | Checked | Proved | Rejected | Skipped |
|---|---:|---:|---:|---:|---:|
| Borg daemon | 2,602 | 1,880 | 0 | 10 | 712 |
| Mothership native | 16,701 | 7,775 | 10 | 37 | 8,879 |
| Abundance main unit **only** | 592 | 139 | 0 | 1 | 452 |

No unverified retained body. All ten accepted proposals were constants.
These are counts of explicit **MIR instructions**, not source obligations,
not release check counts, and not measurements of improvement over LLVM.
In particular this does not prove the exit gate. Scratch builds (Mothership,
Borg, Abundance) passed in 61.3, 111.2, 377.0 seconds; `check` passed in
0.5, 8.3, 7.2 seconds. Gates 2–3 still pass (57/57, 6/6); prover attacks
107/107, forged facts 89/89, valid controls 2/2. Ownership audit still blocked.

## Source-to-SSA ledger: bounded arithmetic slice

The front end can remove a check **before** the shadow pass sees it.
`--dump-mir` therefore also writes `<output>.mir.shadow.source`. These
are separate denominators. Do not join the two by count. The source
side runs in declaration pass 2, after the closing brace is known and
before the body is compiled. It parses the original token range, not
an expression emitted by the prover or the MIR builder. It refuses
unaccounted source between tokens. The lexer and declaration boundaries
are still trusted. This diagnostic is not consumed by code generation.

* `fn SYMBOL PATH_HEX START END ARITY ROOT STATUS`: offsets are bytes,
  end exclusive. Identity is local to this dump. `unsupported` means
  the grammar or context refused the declaration, **not** zero checks.
  `missing` means it was enrolled but no retained lowering was compared.
  `mismatch` means it was enrolled but did not match in full. `matched`
  requires the ordered graph and the return value. Only a match may
  publish bindings. Discarded tries cannot publish a match.
* `node ID KIND A B VALUE LINE COL`: postorder, one-based. Kind 1 is a
  parameter (zero-based ordinal in VALUE), 2 a decimal literal, otherwise
  the ASCII operator. A and B are ordered source operands. Even discarded
  results and repeated expressions count.
* `bind NODE RESULT WITNESS REASON`: pre-SCCP instruction IDs. `checked`
  requires the correct location, type, guard and operands. `prior` cites
  an earlier overflow check on exactly the same two immutable operands.
  `constant` has witness 0: independently re-evaluate an exact fold or
  check that a literal divisor/identity suffices. Neither NUW nor merely
  finding an unguarded instruction is a proof.

This first recognizer only handles ordinary monomorphic safe `fn` with
`u64` parameters and result, immutable `:=` bindings, an explicit final
`return`, parentheses and `+ - * / %`. Limits: 512 tokens, 8,192 bytes,
32 recursive calls. One straight-line block, no mutable memory reasoning.
No specialization keys, implicit tails, named constants, branches,
closures, shifts, index checks or other widths. Raw code and units not
parsed in this invocation (including cache hits) are outside this audit.

Repeat the [direct suite](#first-shadow-pass-on-typed-mir) with
`mir_source mir_ledger` as the test names, and run
`bun tests/mir/ledger.mjs "$G"`. Both direct suites passed in dev and
release. The tests mutate operands, widths, sites, a whole operation,
just the zero check, NUW, a folded result and the returned value. The
linked fixture on four paths requires 12 source operations, 9 guarded,
2 constant, 1 prior; seven corrupt reports rejected per path. The two
new t16 cells failed with missing evidence on `ad52e9a1c` (56/58) and
passed here (58/58; strict matrix 2,248/2,248).

Replay `1bd8d35d7bf8e39f66af89a6ed914877dde8c357de096f681c2cfd303b184227`
with the [same three inputs](#shadow-replay). Assembly, MIR and both
backend dumps were unchanged. **No whole declarations matched**: 6,616
unsupported on Borg, 6,545 on Mothership, 195 on the Abundance entry unit.
An explicit return plus no calls or control flow is very rare there.
This is a tested lowering oracle for its slice, not app proof coverage.
Scratch builds passed in 49.4, 77.8, 309.0 seconds (Mothership, Borg,
Abundance) and `check` in 4.3, 10.0, 20.9 seconds.

## Typed word decisions before the front-end prover

`--dump-mir` also writes `<output>.mir.typed`. Read this alongside the
whole-body ledger and shadow dump, **not** as a replacement for either.
The ledger can detect an entire missing operation; this diagnostic can
find a missing guard even in code too complex for that parser. It trusts
the type checker’s choice of operation and input slots.

`word SYMBOL PATH_HEX LINE COL ASCII_OP LHS_SLOT RHS_SLOT GUARD STATUS`
records each ordinary safe `u64` `+ - * / %` decision at its operator,
including local and projected compound assignments. Capture the typed
operands and insertion point **before** the legacy proof. On raw slot MIR,
check the local addresses and loads, ordered inputs, signedness, width,
operation, location and site. For division and remainder also require the
tested slot be loaded again without an intervening write. `checked` means
a concrete guard at that pre-SCCP instruction ID; `gap` means no verified
guard shape (this includes legitimate front-end discharges, **not** proof
credit); `fallback` means the containing body failed lowering. A discarded
attempt cannot publish a row. A guard may be optimized away afterwards.
This counts decisions inside bridge attempts only. Whole functions that
never enter the bridge, early folds, shifts, indexing, other widths and
synthetic operations are **not** covered by this metric.

Run `bun tests/mir/word-decisions.mjs "$G"` and the [direct suite](#first-shadow-pass-on-typed-mir)
with `mir_decisions` as the test name. In dev and release the direct suite
rejects a stale slot, extra store, dead check, substituted no-wrap flag,
wrong operator, width or source column and distinguishes discard from
fallback. All four linked paths: nine decisions in branches, implicit tails
and mutable compounds, eight guards, one front-end discharge reported as a
gap, six corruptions rejected per path. The two added t16 cells failed with
no typed report on `1b6b7874a` (58/60), passed here (60/60; full strict
2,250/2,250). Gates 2–3: 57/57, 6/6; rejection suite: 107/107, 89/89 forged
facts, 2/2 controls. The ownership audit still reports the known blockers.

Binary `2c969ac5a5cd293cd45874bb145d7193e0f91a4fb342505a9b4eaf5263b09875`,
[same three inputs](#shadow-replay). Combined assembly, MIR and both
backend dumps were identical. Every `checked` row had a unique matching
`(symbol, guard ID)` in the shadow dump.

| Replay input | Decisions | Checked | Gap | Fallback |
|---|---:|---:|---:|---:|
| Borg daemon | 3,345 | 2,145 | 1,076 | 124 |
| Mothership native | 10,118 | 7,162 | 2,777 | 179 |
| Abundance main unit only | 801 | 546 | 234 | 21 |

Scratch builds passed in 50.1, 100.1, 311.6 seconds (Mothership, Borg,
Abundance) and `check` in 0.5, 7.9, 5.2 seconds.

## Compiler cost through typed word decisions

Commit `9e52be269`, matching binary and runtime per the [typed replay](#typed-word-decisions-before-the-front-end-prover).
Keep the checked-in baselines; do not use `--update` or `--write-baseline`.

```sh
export GRAIL_HOME="$PWD" SDL_AUDIODRIVER=dummy
G=$(bun tools/native.mjs build)
GRAIL_COMPILER="$G" bun tools/bench-phase7-daw.mjs --strict
GRAIL_COMPILER="$G" bun tools/bench-check-compiler.mjs --rounds 3 --jobs 8 --max-pct 5
bun tools/compile-perf.mjs
```

All 12 modelled kernels: zero checks in both dev and release. Release
checksum 7148.393674; 5,737 / 7,537 / 9,417 µs (median 7,537 µs).
Compiler check, 37 modules: median 281,939,608,139 user instructions
(−59.60% vs `12195a293`), CPU 40,827 ms, wall 41,537 ms (+14.56%).
The guard tests **instructions**, not wall time. These runs shared the
machine with other compiles; not a wall-time improvement claim.

Stage-2 dev compiler guard passed: hello 0.090 G, syn1000 3.536 G,
syn4000 13.898 G, ratio 3.93; syn1000 build cold 17.144 G and edited
4.924 G. No claim for the separate Wave C target of ≤9 G. Neither
`check` invocation requests a shadow dump, and these are **not** timings
of replacing the production prover.

## One-step unsigned ranges

Rule 4 uses a zero witness: neither proposed intervals nor solver facts
are inputs to the checker. The checker independently reads the guard’s two
definitions (one for a zero check) and at most **one** layer of operands.
A plain word spans 0 through `u64::MAX`. Literals, masks (`&` and `|`),
remainder by a positive literal, logical right shift by a literal below 64,
and zero extension of unsigned 8-, 16- or 32-bit values can tighten an
endpoint. No signed inference, recursive search, inferred load equality,
loop reasoning or change to the work budgets. A malformed premise cannot
stand for an empty range. Rule 1 still requires literal operands.

For `[a,b]`, `[c,d]`, accept `b < c` for indexing, `a > 0` for nonzero,
`b <= MAX - d` for addition, `d <= a` for subtraction and
`d == 0 || b <= MAX / d` for multiplication. Checks are **not** elided.
The [direct suites](#first-shadow-pass-on-typed-mir) pass in both modes:
126 checker assertion sites including changed masks, counts, flags, stale
operands and types; eight additional alternating solver controls cover the
safe endpoint and first unsafe product, bounds, remainders and divisors.
`bun tests/mir/range.mjs "$G"` on all four paths: three real guards with
accepted proofs, one unsafe product still checked, six corruptions rejected,
linked execution correct. No credit for the fixture’s front-end discharges.
The new t16 cells failed with `9e52be269` (60/62) and passed with this
change (62/62; 2,252/2,252 strict overall). Also 57/57, 6/6, 107/107
refusals and 89/89 forged facts with both positive controls.

Binary `e7782897427f341fcb1c20e3f4e621f01738924b9e591e27c1c7564fb607ba58`,
[same replay protocol](#shadow-replay). All 19,895 shadow rows retained
identical guard IDs, locations, opcodes, types and operands. Only these 70
previously unclaimed guards changed status; all 70 point to their actual
operator token. The 10 previous constant proofs still pass. Rejections,
skips and any unsupported code get **no** credit.

| Input | New proofs (+ / − / ×) | Rejected proposals | Total proofs |
|---|---:|---:|---:|
| Borg daemon | 18 / 1 / 12 | 5 | 31 |
| Mothership native | 9 / 1 / 8 | 16 | 28 |
| Abundance main only | 0 / 0 / 0 | 0 | 0 |

Byte-identical combined assembly, final MIR, native MIR assembly and LLVM IR
on all three replays. Scratch builds (Mothership, Borg, Abundance):
51.9 / 85.7 / 274.1 s; `check`: 0.7 / 10.3 / 6.3 s.

## Short-circuit paths in the LLVM dump

A strict dump of `tests/mir/short-paths.grl` used to lose `guards` and
`exercise` on `--backend=llvm` (2 lowered, 2 skipped at `movq`). Even
`assert((n == 0) && (n != 7));` was sufficient. The LLVM lifter starts
with a default result and jumps directly to the merge. Record that
conditional edge in MIR, and write `rhs != 0` only on the fall-through
edge. The native and direct MIR paths still use two conditional branches.
This repairs **dump coverage**; the lifter still generates ordinary
release code. It does not show that release is a sole-MIR backend.

From the repository root with `$G` set as above:

```sh
for backend in llvm mir-native mir-llvm; do
  "$G" --backend="$backend" --mir-strict --mir-stats --dump-mir \
    ".work/short-$backend.s" tests/mir/short-paths.grl
done
GRAIL_COMPILER="$G" bun tools/test-composition.mjs --strict --table t16
```

All four paths including unflagged native: 4 lowered, 0 skipped.
Table 16 requires the four bodies in each linked dump, executes all eight
boolean triples with a side-effect counter and checks two distinct taken
zero-divisor traps plus an untaken one. Before: 64/65 (`short_llvm`
missing the two bodies). After: 65/65; all 18 tables 2,279/2,279.
Surface 57/57, Gate 3 6/6, refusals 107/107, forged facts 89/89 with
two positive controls. The ownership audit still reproduces four lost
distinctions and four missing helpers.

Compiler `8837a6a26244651e55b1103adc9ac70d42fd914d6a11a00651b08a713f867744`.
Frozen Mothership, Borg (five bins), Abundance scratch builds:
44.8 / 102.1 / 337.2 s; `check`: 6.2 / 14.4 / 72.9 s. These are not
app test runs.

## Dynamic fixed-array subscripts

Direct MIR now splits the four-word `rt_aslot(base, i, N, W)` for a
source subscript into `bounds.check i, N` and `rt_aslotu(base, i, W)`.
The two instructions use **one** index value. The guard has the location
of the opening bracket, not the token after the index expression. The
ordinary native and LLVM paths still use the checked helper. Synthetic
checks such as the SIMD last lane also keep the helper. No extra prover
assumption and no new check removal.

New record in `.mir.typed` (the `word` format did not change):

`fixed SYMBOL PATH_HEX LINE COL 91 BASE_SLOT INDEX_SLOT LENGTH STRIDE GUARD STATUS`

The slot IDs, number of elements and element size in bytes come from the
typed access **before** the legacy proof. The first matcher accepts only
two literal stores, four ordered word loads, the correctly located bounds
guard and the exact unchecked address call in a contiguous block. It
rejects aliases between the literal temporaries or with the input slots.
`gap` includes unsupported conversions and prior discharges. `fallback`
is still unproved. A syntactic integer subscript is handled separately
at compile time. This is not a count of all source obligations.

`bun tests/mir/fixed-bounds.mjs "$G"`: all four paths lower 7/7 bodies,
match six guards (including a byte read, a write, a compound assignment
and two accesses on one line), reject nine mutations per path and pass
the linked result and all 24 trap controls (including the maximum word).
The direct `mir_decisions` tests in dev and release also change the length,
base, index, stride, target, site and liveness. `f9f01e4c2` failed the two
new t16 cells (65/67); this build passes 67/67, 2,281/2,281 overall. Also
57/57, 6/6, 107/107 refusals and 89/89 forged facts with both controls.

Compiler `0a8b2ab0f519815b4e5738fec7974d5f906024161f3a8ffffd7cf1885360bf26`.
Frozen Mothership, Borg (five bins), Abundance scratch builds:
52.5 / 80.1 / 321.3 s; `check`: 1.2 / 13.6 / 8.4 s. No app test credit.

## Guard origins inside interpolated strings

`99b76ea3c` reported `f-string hole` and coordinates inside the temporary
token stream, typically line 1 column 2 or 3. Use the existing diagnostic
origin and accumulated hole offset for both guard sites and the pre-proof
word and fixed-array records. Outside holes retain the original token.
`bun tests/mir/hole-sites.mjs "$G"` checks five positions (line 2 columns
20/28/36 and line 3 columns 27/35), including a multibyte character and a
nested string. All four paths reject three mutations and run the linked
example. The old compiler failed both new t16 rows, 67/69. Now 69/69,
2,283/2,283 strict across 18 tables. Gates 2–3: 57/57, 6/6; attacks:
107/107, 89/89 forged plus 2/2 positive controls.

[Same entry replays](mir-coverage.md#channel-replay-at-16826f654), with the
**same working directory** on both sides: 26 corrected word positions in
Borg, 78 word and 41 subscript positions in Mothership, 16 word positions
in the Abundance main unit. All 161 changed positions point at the expected
source byte; no other typed fields changed. Of the 41 subscripts two had
an explicit guard and 39 were gaps. Non-comment MIR, shadow, source ledger,
MIR assembly, LLVM IR and combined assembly all matched byte for byte.

Compiler `ccaa49d2dcbe27c205564c6bf7003128256533b747a83bebd1092270d2995fac`.
Mothership, Borg, Abundance scratch builds: 47.0 / 92.8 / 338.9 s;
`check`: 0.8 / 15.3 / 7.6 s. Builds and checks are not app test runs.

## Matching fixed-array conversions

The word-only load pattern left false gaps for stack arrays, by-value
arguments and narrower indexes. Compute the required run of 16–18 raw
instructions from the original slots. Require an exact mutable local
address and matching load. The only extra instructions admitted are a
64-bit pointer-to-word conversion of the base, zero extension of unsigned
8/16/32-bit indexes, or the same-width bitcast of an `i64` left by
`wrap_u64()`. Check the input, result, flags and order. Never scan past
an unknown conversion or accept a sign extension on the index.

The `local` rows in `bun tools/test-composition.mjs --strict --table t16`
failed on `5e39cea22` (69/71). The intermediate pointer/extension matcher
also failed both rows on `signed_bits`. Now 71/71, six checked accesses
and four failing inputs on each backend, including −1 wrapped to the
maximum word. The dev and release `mir_decisions` tests also substitute
operands, flags, widths and opcodes. Strict 2,285/2,285 overall; 57/57,
6/6; 107/107 attacks and 89/89 forged inputs plus 2/2 controls.

[Same three replays](#shadow-replay), compared with `5e39cea22`:

| Fixed-array decisions | Total | Checked before → after | Gap after | Fallback |
|---|---:|---:|---:|---:|
| Borg daemon | 333 | 79 → 128 | 192 | 13 |
| Mothership native | 6,262 | 1,936 → 4,645 | 1,569 | 48 |
| Abundance main unit only | 8 | 0 → 8 | 0 | 0 |

All explicit shadow bounds guards matched a typed record, one to one.
This does **not** imply all source subscripts had guards or were proved.
Only seven bounds claims were proved (Mothership). Combined assembly,
MIR, both backend dumps, source ledger and shadow were byte-identical.
Compiler `c419091e9c7909bfa7ee4539ef70b8f23ae2ea6aef6678ba62ee991cdfce3123`.
Scratch Mothership / Borg / Abundance builds: 46.4 / 84.2 / 296.0 s;
`check`: 0.7 / 10.2 / 7.2 s, not app test runs.

## Source ledger: fixed word reads and expression tails

The bounded parser now handles both `return expr;` and a final bare
expression, with immutable bindings before either. A statement `expr;` is
not a tail. A shared `&[N]u64` parameter is a node of kind 3: `value` is
the zero-based parameter number, `a` the positive literal element count.
A subscript (kind 91 at `[`) names that parameter and a previously bound
word. No arbitrary index expressions, other element widths, mutable arrays,
generic lengths or partial parses. Keep the same parser budgets.

The ledger matches the **whole** read: base projection, length, stride,
bounds check, address, cast and load. It does not infer a length from
`&u64` in MIR. The `bind` result is the loaded value, not the guard. On
`df0d6e4ef` all four examples were unsupported (both new t16 rows failed,
71/73). `bun tests/mir/shared-ledger.mjs "$G"`: five reads, five arithmetic
operations, six report mutations rejected and a linked run on each of
four paths. `mir_source` and `mir_ledger` dev/release tests include changing
both check and call to the same **wrong** index, changing the base or
length, removing the guard and returning the wrong load. Both ledger
fixtures pass; strict 73/73 in t16 and 2,287/2,287 overall. 57/57, 6/6,
107/107, 89/89 forged and 2/2 positive controls.

[Replays](#shadow-replay): the independent parser now matches two complete
Mothership declarations, `operators::blend` and `dspbuf::align4` (four
arithmetic operations: three checked, one constant). Still unsupported:
6,616 Borg, 6,543 Mothership, 195 Abundance main-unit declarations.
No claim of app-wide completeness. MIR, both backend dumps, combined
assembly, typed and shadow reports were byte-identical to `df0d6e4ef`.
Compiler `1dbd54c98f00ce9e8848213e5cc956b825fa6f83d6a97993cc48495bb05160ed`.
Mothership / Borg / Abundance scratch builds: 46.1 / 71.1 / 282.6 s;
`check`: 6.7 / 13.7 / 21.3 s (not own-test runs).

## Reconciling the three reports

Run `bun tools/audit-mir-guards.mjs OUTPUT.mir` on a fresh `--dump-mir`
output. Keep `.mir.typed`, `.mir.shadow`, `.mir.shadow.source` and `.mir`
together. This reports **consistency**, not a pass on proof coverage. It
never opens source paths embedded in the dumps. Missing files, unverified
bodies, malformed joins, changed sites, duplicate IDs and a missing
binding from a matched body are errors. See `bun test tools/audit-mir-guards.test.mjs`
(30 assertions, including two functions reusing the same instruction ID).

Read `all`, `withTyped` and `withSource` as **nested** counts, not a sum.
The key is the symbol plus pre-SCCP instruction number. A typed match
also requires the right guard kind, operation, width, signedness and
original token location. An independent match additionally requires a
complete source plan with the checked node bound to that guard. A constant
or a repeated operation citing an earlier guard doesn't add another guard.
`withoutTyped` and `withoutSource` count unmatched **shadow instructions**;
neither counts source sites omitted from MIR. Check `inputs` for gaps and
fallbacks and `declarations` for unsupported, missing and mismatched plans.
This comparison cannot establish that the reports didn't all omit a site.

| `5114f6409` replay | All | With typed | With source | Without typed |
|---|---:|---:|---:|---:|
| Borg daemon | 2,730 | 2,273 | 0 | 457 |
| Mothership native | 21,346 | 11,807 | 3 | 9,539 |
| Abundance main unit only | 600 | 554 | 0 | 46 |

None of the independent matches here was a shadow proof.

## Rule 5: an earlier guard with a stronger literal requirement

Search considers at most one more candidate: the preceding live guard
in this block. The independent checker re-reads both guards in block
order. The left input must be the same SSA definition; the right inputs
must be distinct unsigned 64-bit literal definitions. A successful
`i < N` with positive `N` implies `i < M` for `M >= N`. For checked
addition, subtraction and multiplication with the same unsigned left
input, the second right operand must be **no larger**. An earlier load
through the same pointer is not the same SSA value. No facts cross a
block boundary; no optimization is requested.

`bun tests/mir/prior-limit.mjs "$G"`: four paths, five implications,
six corruptions rejected and three linked traps on each path. The dev
and release `mir_proof` controls change width, site, operation, limit,
liveness, flags and order, and substitute a new load after a write.
`5114f6409` failed both new t16 rows (73/75). Now 75/75 and strict
2,289/2,289 overall; 57/57, 6/6, 107/107, 89/89 forged and 2/2 controls.

[Replays](#shadow-replay): every change was `checked` to a rule 5
proposal. Borg: 5 accepted and 15 rejected. Mothership: 84 accepted
(70 bounds, 9 additions, 4 products and 1 subtraction), 238 rejected.
Abundance main unit: none. Combined assembly, MIR, both backend dumps,
source and typed ledgers were identical to the preceding compiler. This
is not an estimate of eliminated checks.
Compiler `fedc649755f88957fd0371b718fbb8d73802e1b2100641c23550e5ca102be912`.
Mothership / Borg / Abundance scratch builds: 40.7 / 55.9 / 256.1 s;
`check`: 0.6 / 9.7 / 5.6 s, no app test credit.

## Per-visit proofs in cyclic functions

A successful earlier check on the **same visit** to a basic block can
justify another check even in a function with loops. Rules 1, 2, 4 and
5 are local in that sense. No assumption survives a backedge. Rule 3
(branch facts) still needs an acyclic graph. This is not induction.

The checker walks raw terminator targets. It tests reachability and
rejects definitions whose block can be bypassed, without trusting stored
predecessors, dominators or reachability. An observed PHI is an opaque
value, not its first input. Require at most 16 arms, one per actual
predecessor including backedges, with live, typed incoming definitions
available on those edges. Refusing a proposal never removes the guard.

`bun tests/mir/loop-guards.mjs "$G"`: four paths, one accepted out of
six, six corrupted reports refused, three linked traps per path. The
proof-checker dev/release tests include stale caches, a missing edge,
a duplicated PHI arm and a missing input. `efe5442fe` failed the two
new t16 cells (75/77). Now 77/77 and strict 2,291/2,291 overall; 57/57,
6/6, 107/107, 89/89 forged and 2/2 positive controls.

[Replays](#shadow-replay): the only differences were rejected proposals
now accepted. Borg: 29 (1, 1, 12, 15 by rules 1, 2, 4, 5), now 65
accepted and 9 rejected out of 2,730 guards. Mothership: 288 (24, 4,
24, 236), now 407 accepted and 16 rejected out of 21,346 guards.
Abundance main unit unchanged (0, 1 out of 600). Combined assembly,
MIR, both backend dumps, source and typed reports stayed byte-identical.
Compiler `9ad5d189c0ddd67d007903991bcf089f150bbbac67a99b3d9f5a9d0b5554ea50`.
Mothership / Borg / Abundance scratch builds: 40.3 / 64.5 / 316.8 s;
`check`: 0.8 / 11.8 / 6.5 s. These aren't own-test results.

## Signed and narrow overflow checks

`--dump-mir` now records the typed decision before lowering checked
`+`, `-` and `*` on sized integers, including negation and compound
assignment. `sized SYMBOL PATH_HEX LINE COL ASCII LHS RHS BITS SIGNED GUARD STATUS`
uses the two original temporary slots; `SIGNED` is 0 or 1. `word` and
`fixed` records are unchanged. An overflow match requires five to seven
consecutive pre-promotion instructions. Check the pointer, local, load
and expected conversion for each slot independently, then the operator,
operand order, type and site. A cast with the right result type but the
wrong sign extension is not evidence.

`bun tests/mir/sized-guards.mjs "$G"`: eight guards, seven report mutations
rejected, linked success and four overflow traps on each of four paths.
Dev and release decision tests also mutate the original slot, width,
operation and conversion. `9ab483b88` passed 77/79 in t16 (zero sized rows
instead of eight); now 79/79 and strict 2,293/2,293. 57/57, 6/6, 107/107,
89/89 forged and 2/2 positive controls.

[Replays](#shadow-replay): assembly, MIR, both backend dumps, source and
shadow reports were byte-identical to `9ab483b88`. Only the typed report
grew. New checked / gap / fallback: Borg 376 / 6 / 4, Mothership
8,595 / 0 / 78, Abundance main unit 36 / 0 / 0. Respectively 81, 944
and 10 shadow instructions still lack a matching typed record. A typed
match isn't an independent source match or a proof.
Compiler `3c56360fe378dcf3341a0bc1e6c15c4ad05b286216efc657e0a6ba5eacd12416`.
Mothership / Borg / Abundance scratch builds: 37.1 / 54.4 / 236.3 s;
`check`: 0.9 / 9.5 / 6.4 s, not own tests.

## Signed and narrow divisors

A sized `/` or `%` is now a `sized` decision. The witness is the zero
check, not the later arithmetic. The matcher requires the same converted
divisor in both and the right numerator, width and operation. Signed
operations must compare both inputs against the width-specific minimum
and −1, AND the equalities, and branch in the correct direction. Division
must trap on that edge. Remainder must store zero and join the normal
remainder arm through the same local. This check is on pre-promotion MIR,
not a proof of nonzero inputs. The inventory accepts sized divisors but
cannot infer a type from a void `zero.check` on its own.

`bun tests/mir/divisor-guards.mjs "$G"`: six checks per backend, seven
corruptions rejected, one successful linked run and six trap runs each.
Direct `mir_decisions` tests in dev and release mutate the divisor,
minimum, comparison, boolean operation, successors, special result,
normal operand and terminators. `d5cb7aa1a` failed the two new t16 rows
(79/81); now 81/81 and strict 2,295/2,295 overall. 57/57, 6/6, 107/107,
89/89 forged and 2/2 positive controls.

[Replays](#shadow-replay): assembly, MIR, both backend dumps, source and
shadow reports unchanged. The typed audit now matches all zero checks:
61 additional matches in Borg, 936 in Mothership and 9 in the Abundance
main unit. Five new Mothership `fallback` rows are not matches. Remaining
shadow guards without typed matches: 20 / 8 / 1, all additions.
Compiler `d622b035040483baf112d3d62d7e7e19cfdf40b2518170af94b49ff3a94d4221`.
Mothership / Borg / Abundance scratch builds: 39.2 / 69.5 / 283.7 s;
`check`: 6.4 / 15.7 / 83.9 s. These are not own tests.

## Source binding controls

`bun test tools/audit-mir-guards.test.mjs`: 50 assertions. At `4db300db6`
the reader accepted a source report claiming a zero divisor was a safe
constant, and a subtraction using the two loads in reverse order. Both
new tests failed. The reader now re-evaluates the source-only word
operations with `BigInt`, checks parameter ordinals and array shapes,
and requires consistent SSA IDs across result bindings and **ordered**
uses. A zero or bounds check is void and cannot be the result of the
division or load. This is a consistency check on reports. A single use
of a leaf does not independently identify the declaration of that SSA
value. Only the compiler-side matcher sees the entire pre-SCCP graph.

Counts from eleven dump fixtures and the three replay units are unchanged.
In particular, if the compiler cannot match an entire body and reports
`mismatch`, the reader counts that status without crediting its operations.
For example, `fn nested() -> u64 { (3 * 7) + (9 - 5) }` returns 25, but
that single result is not evidence that all three operations were matched.

## Constant expressions in the divisor controls

`4db300db6` parsed `u64::MAX << (n - 1)` as an unknown function call,
not a shift. `T::CAP < x` was also misread. Preserve generic calls, but
distinguish `<` from actual argument lists when reading an associated
constant. Pass integer limits through the same known-value path as other
named constants. For signed minimum and −1, only **division** overflows;
**remainder** is zero. This applies to literals and limit constants alike.
`grail explain E0022` covers constant overflow, underflow and zero divisors;
`E0015` still covers an out-of-range shift count.

`bun tools/test-composition.mjs --strict --table t11`: 152/170 before,
170/170 after. The 18 cells include qualified limits, `Self`, concrete
and inherited interface constants, ordinary module constants and generic
calls through source and separate compilation. Negative controls require
the correct code and line. Seven examples including all four signed widths
also passed `grail run --check` and 28 linked executions across native,
release, MIR native and MIR LLVM. All 18 tables: 2,313/2,313. CLI: 865
checks; reference: 14/14; surface 57/57, Gate 3 6/6, 107/107 refusals, 89/89 forged with
2/2 positive controls. No change in combined assembly, MIR, either backend
dump or any of the three sidecars on the [replays](#shadow-replay).
Compiler `19a4c83f62c021ee6dc5712a82fec2b7c8ee03d037e707ea5631046fdbe7ab74`.
Mothership / Borg / Abundance scratch builds: 25.3 / 53.9 / 198.9 s;
`check`: 0.4 / 7.6 / 3.2 s, not own tests.

## Converted arithmetic operands

For word `+`, `-` and `*`, match the exact slot, load and optional integer
conversion on each side before matching the guard. Accept an inferred
ASCII `u8` in a `char` slot only through the expected truncation. No
cast on the wrong side, stale load or unguarded addition counts. With
`5fad51fbc` both new rows reported `gap` instead of guard 17 (81/83).

`bun tests/mir/sized-guards.mjs "$G" --converted` on all four paths:
three guarded additions, one plain addition still a gap, seven mutations
rejected, linked success and three overflow traps each. Also rechecked
ordinary sized and word fixtures and ran the direct `mir_decisions` tests
in dev and release. Strict t16 83/83; full 2,315/2,315. Surface 57/57,
Gate 3 6/6, refusals 107/107, forged 89/89 plus 2/2 positive controls.

[Replays](#shadow-replay): assembly, MIR, both backend dumps, source and
shadow unchanged. Only the guard ID and status changed on 29 additions:
14 word + 6 byte in Borg, 8 word in Mothership, 1 word in the Abundance
main unit. Every shadow guard now has a typed match in **these units**.

| Unit | Shadow = typed matches | Other typed gaps | Typed fallback | Guards in matched source bodies |
|---|---:|---:|---:|---:|
| Borg | 2,730 | 1,254 | 141 | 0 |
| Mothership | 21,346 | 4,338 | 310 | 3 |
| Abundance main only | 600 | 233 | 21 | 0 |

This does not account for every source obligation, identify the reason for
every gap, or remove any checks. The independent ledger still matches just
two functions across these units. The ownership audit is still blocked.
Compiler `f2ca972475689d6dcbf59c7061972638292cca09754230719803d1d5360204a5`.
Mothership / Borg / Abundance scratch builds: 29.7 / 53.9 / 216.7 s;
`check`: 0.8 / 11.9 / 5.1 s. Not app test results.

## Surviving checks in the final dump

Use `bun tools/audit-mir-guards.mjs --require-typed OUTPUT.mir` on dumps
expected to contain checks. Unlike the default inventory, this requires a
nonempty shadow and a typed match for every shadow guard. It also checks
the final dump in the other direction. Match every surviving check to a
shadow record in the same function, with the original location, operation,
ordered operands, overflow result ID and type. Void instructions have no
printed result ID. Preserve multiplicity: an extra copy needs another
record. The comparison is deliberately conservative; renumbering operands
would require new evidence, not a weaker comparison.

| `066ab3ae9` replay | Still in dump | Shadow only |
|---|---:|---:|
| Borg | 2,606 | 124 |
| Mothership | 21,065 | 281 |
| Abundance main only | 536 | 64 |

`surviving.shadowOnly` counts checks absent after optimization, **not**
checks proved safe. For instance, a second division by the same SSA value
can lose its guard. The multiset comparison alone cannot tell an omitted
necessary check from such an optimization, or detect a source site missing
from every record. It is not proof of correct lowering.

Before: `066ab3ae9` passed 5/7 reader tests, accepting changed operands
and lacking the required typed mode. Now `bun test tools/audit-mir-guards.test.mjs`
passes 69 assertions. All 14 guard fixtures pass on four dump paths. The
28 corresponding linked composition cells require the same audit **in
addition to** their specific site, operation and runtime controls. t16
83/83, all 18 tables 2,315/2,315. Default inventory JSON unchanged on the
three units. No compiler, generator or library changes.

## Final data flow of matched bodies

At `1973a3ef5` deleting the first `zero.check` in `tests/mir/ledger.grl`'s
`pair` dump passed `--require-typed`: the multiset comparison counted it as
one more missing check. This happens even with unchanged shadow and typed
reports. The new reader test failed (7/8). With the same mutation the
reader now reports `f_4_main_pair unguarded divisor %1`.

For **matched** straight-line source plans the required mode also replays
ordered data flow against the final dump. Check parameter types and
ordinals, constants, operation results and return value. A removed zero
check needs the same previously checked SSA divisor in that one block or
a nonzero constant derived from the source plan. The solver's status is
not a premise. For shared reads, check the full sequence from the base
through the bounds check and unchecked address to the loaded word. For
folded results require the recomputed word even if both input literals
are gone. Unexpected instructions, control flow and changed IDs fail
closed. This is intentionally narrower than a general optimizer proof.

`bun test tools/audit-mir-guards.test.mjs`: 93 assertions. All 56 dumps
and all three replay units retained their counts. 83/83 in t16 and
2,315/2,315 strict. Only two application functions have a matched plan;
this verifier does **not** justify the other bodies' missing guards or
establish that the source plans themselves are complete.

## Original input bytes

For example, run in the directory used for compilation, with exactly the
same source path spelling on both commands:

```sh
"$G" --mir-strict --backend=mir-native --dump-mir .work/plain.s tests/mir/ledger.grl
bun tools/audit-mir-guards.mjs --require-typed .work/plain.s.mir --sources tests/mir/ledger.grl
```

Only files named by the caller are read. **Never** expand the source list
from untrusted reports. For every typed decision from those files, check
the operator byte at the reported one-based line and byte column, even
for a gap or fallback. `origins.verified` counts such byte checks, **not**
independent proof obligations. `origins.unmapped` counts the rest. The
reader rejects an unrelated supplied file. No source path is resolved from
a dump or read implicitly.

For matched bodies in supplied inputs, `origins.plans` counts a stronger
check. Starting from the reported byte extent, independently tokenize the
bounded word grammar, including nested block comments. Check the function
name, parameter ordinals, fixed sizes, constants, precedence, ordered uses,
node positions and return value against the plan. A swapped operand can
leave the operator byte untouched but must fail this comparison. The raw
check still trusts the declaration inventory and offsets; it cannot detect
a whole function omitted from every view. `--require-typed` additionally
checks the final flow described above.

| `066ab3ae9` unit | Files supplied | Checked operator bytes | Gap bytes | Fallback bytes | Unmapped decisions | Plans |
|---|---:|---:|---:|---:|---:|---:|
| Borg | 67 | 2,730 | 1,254 | 141 | 0 | 0 |
| Mothership | 210 | 21,346 | 4,338 | 310 | 0 | 2 |
| Abundance main only | 1 | 517 | 199 | 1 | 137 | 0 |

The 137 unmapped decisions (83 checked, 34 gap, 20 fallback) are in
replayed `.iface` bodies. Their positions are relative to the template,
not the file that instantiated it. No credit as source-file matches.
Before: `a72392094` failed two new tests. Now 12/12, 110 assertions
including stale names, different operands and UTF-8 byte positions.
56 standalone dumps; 28 linked t16 guard cases check the scratch input
bytes as well. Strict 2,315/2,315. No compiler, library or generator change.

## Checking a replayed template

Provide the **exact** interface label and a fresh `grail iface dump` from
that interface. Repeat `--template LABEL DUMP` before the MIR filename
for multiple interfaces. The label is not opened by the audit. Dump text
is trusted input, not a way to verify a binary interface's integrity.

```sh
D=$(mktemp -d)
mkdir "$D/ifaces"
printf 'module arith;\npub fn bumped<T>(x: u64, _v: T) -> u64 { x + 1 }\n' > "$D/arith.grl"
printf 'use arith;\nfn main() { assert(arith::bumped(42, true) == 43); }\n' > "$D/main.grl"
"$G" --no-entry --emit-interface "$D/ifaces" "$D/library.s" "$D/arith.grl"
I="$D/ifaces/arith.iface"
"$G" iface dump "$I" > "$D/arith.dump"
"$G" --use "$D/ifaces" --dump-mir --backend=mir-native "$D/main.s" "$D/main.grl"
bun tools/audit-mir-guards.mjs --require-typed --template "$I" "$D/arith.dump" "$D/main.s.mir"
```

All four dump paths give `origins.templates.checked = 1`. Replacing `x + 1`
by `x - 1` only in the dump fails at `1:40`. `1eb915ec3` failed the new
lookup test. `bun test tools/audit-mir-guards.test.mjs`: 14/14, 122
assertions, including two same-named inherent methods and ambiguous
implementations. All 56 fixture dumps and strict 2,315/2,315 passed.

Format 31. Match the module, function and owner **before** reading the
operator position. Decode ordinary instantiated symbols and named
inherent owners. The implementation digest is opaque to this reader;
accept only a unique contract name and method in the interface. An
ambiguous implementation stays unmapped. Never use a matching line or
byte to choose between candidate bodies.

The `066ab3ae9` Abundance main-unit replay supplied `abundance_sky_model`,
`chan`, `hashmap`, `rc`, `sync` and `thread` dumps in addition to the
original `.grl`. Of the 137 previously unmapped rows, 83 checked, 34 gap
and 16 fallback positions match template bytes. Four `thread` fallback
rows for `drop` remain unmapped: `Thread` and `ScopedThread` both implement
`Drop`. This does not change `origins.verified` or the two matched source
plans. It is not a proof of safety or of complete source coverage.

## Final integer divisors

`--require-typed` inventories **uses** of integer `div` and `rem`, even
outside the small source grammar and in functions with no zero guards.
`--require-divisors` additionally rejects the first unresolved use. Neither
option relies on a solver result. The ordinary report stays unchanged.

Rebuild reachable predecessors from final terminators. Check both operand
types and availability at the use. For a PHI divisor require exactly one
input per predecessor, available on that edge. Accept a nonzero constant
at the actual width or a `zero.check` of that SSA value on every incoming
path **after** its definition. A check before a fresh PHI definition is
not evidence for the next iteration. Refuse an incomplete graph, including
`switch` (the dump omits the non-default targets). This is not a full MIR
verifier and does not check signed `MIN / -1` or the computations producing
the operands.

| `066ab3ae9` final unit | Checked on all paths | Nonzero constant | Unresolved |
|---|---:|---:|---:|
| Borg | 72 | 177 | 13 |
| Mothership | 1,019 | 690 | 48 |
| Abundance main only | 17 | 63 | 1 |

These are 2,100 final uses, **not** a partition of the 83 missing zero
checks. One check can protect several uses, and some divisions never
had a shadow check. An unresolved row gives function, block, result and
divisor. It is neither evidence of safety nor evidence of a fault.

`68daf5099` failed three new reader tests. Now 17/17, 144 assertions.
On each of four dump paths 13 of the 14 standalone fixtures pass
`--require-divisors`; `shadow.grl` is refused at `branch`, where the
front end discharges the condition but the dump omits the `icmp`
predicate. All linked guard fixtures also include `u64.checked_div`
from `lib/scalar.grl`, with the same limitation. The 28 t16 guard cases
pin the exact unresolved sites; strict 83/83 and 2,315/2,315 overall.

## Integer comparison edges

Two opposite comparisons used to have identical textual MIR. The final
`icmp` line now ends in `; cc N`, where N is 0 for equality, 1 for
inequality, then 2, 3, 4 and 5 for `<`, `<=`, `>` and `>=`. This is a
change to `--dump-mir`, not to emitted code or guard removal.

When a check or constant is insufficient, the divisor audit tests each
incoming edge separately. A conditional branch must use a Boolean
comparison from that predecessor with distinct successors. Check availability
and types again at the comparison. Normalize the divisor to the left,
interpret any other literal at its signed or unsigned width, and ask
whether the observed edge is possible with a **zero** divisor. A dynamic
unsigned `x` also rules out zero on `d > x` or `!(d <= x)`. Never infer
an edge fact from an unannotated comparison, even on an older dump.
A fact cannot cross a fresh definition. A `branch` result may use both
edge and guard evidence. No call name or load identity is trusted.

| Unit | Predicates printed | Guarded | Constant | Branch | Unresolved |
|---|---:|---:|---:|---:|---:|
| Borg | 59,183 | 72 | 177 | 12 | 1 |
| Mothership | 55,052 | 1,019 | 690 | 27 | 21 |
| Abundance main only | 7,212 | 17 | 63 | 1 | 0 |

Against `066ab3ae9`, all three original MIR files are reproduced exactly
by removing only the predicate suffixes. Both assembly outputs, LLVM IR,
typed, shadow and source reports were byte-identical. Of 62 previously
unresolved final uses, 40 now have branch evidence. This does not change
the shadow score or count as an independent source proof.

`bun tests/mir/shadow.mjs "$G"`: `066ab3ae9` fails the six-operator
fixture because equality and inequality print the same. All four dump
paths now reject ten changed shadow reports and a changed predicate,
and pass linked execution. `bun test tools/audit-mir-guards.test.mjs`:
19/19, 185 assertions including false edges, swapped operands, signedness,
PHI backedges and bypasses. All 56 standalone and 28 linked guard cases
now require **no unresolved divisors**, including `branch` and the linked
`checked_div`. The old compiler failed all 28 of these
cells. Now strict t16 83/83; matrix 2,315/2,315. Surface 57/57, Gate 3
6/6, 107/107 refusals, 89/89 forged and two positive controls. Proof,
shadow and typed controls passed in dev and release. The ownership audit
still reports four lost distinctions and four skipped drop helpers.
All three scratch apps built and passed `grail check`. No app tests
are inferred from build or check results.

## Local selector calls

For an unguarded `u64` divisor produced by a direct, two-argument call,
look up the callee in the same dump, even when it follows its caller. Do
not trust names like `max`. Require a unique local definition, no extern
declaration and at most 24 lines. Match the parameter ordinals, comparison
and conditional branch, following both return paths through unconditional
jumps. Both paths must return parameters. At least one argument must be a
nonzero literal available at the call. If the other argument were zero,
the branch must select the nonzero parameter. If both are positive, either
result is safe. Unknown bodies, extra instructions, stale arguments and
cycles do not earn credit. `divisors.selector` counts these uses separately.

The linked `tests/mir/selector.grl` fixture exercises both the local result
and an inline call. The former has no zero guard; the latter and the direct
remainder keep theirs. At `368396a51`, `--require-divisors` rejected the
local use and the new reader test failed. Now `bun test tools/audit-mir-guards.test.mjs`
passes 20 tests (208 assertions), including wrong targets and changed
constants. Both new t16 cells build and execute. Strict 85/85 in t16,
2,317/2,317 across 18 tables.

On the [same dumps](#integer-comparison-edges), five more Mothership
uses have evidence: `loudness::{hop,push,push_bus}`, `ink::graph` and
`fxvisuals::crush_scope`. Unresolved counts: Borg 1, Mothership 16,
Abundance main unit 0. No new shadow proof, guard removal or pin change.

## Short-circuit nonzero evidence

A zero divisor may select a Boolean literal that only triggers an early
return *after* a join. Start at the use. When crossing a conditional on
a Boolean PHI, verify dominance and bind every input to its actual CFG
predecessor. Trace the required value back to the PHI definition. Exclude
only incoming edges with the opposite Boolean literal. Different targets
cannot share a visited mark: a bypass still needs its own evidence. Stop
at a fresh definition even on a loop. The search tracks one condition at
a time. Dropping an older constraint can only lose evidence.

`tests/mir/selector.grl` now exercises both reasons to return early and
the fall-through division. Before this change, `--require-divisors` failed
in `short_guarded` at `%50`, despite linked execution succeeding. The
reader tests include delayed branches, bypasses, swapped targets and stale
PHI operands. `bun test tools/audit-mir-guards.test.mjs`: 22/22 (225
assertions). Strict t16 85/85; 2,317/2,317 across the matrix.

On the `368396a51` dumps, branch evidence also covers `studio::feed_ring`,
`wave::transfer` and two `wave::header` uses in Mothership. The later
header division needs the condition across several blocks. The reader now
reports 1,108 guarded, 930 constant, 44 branch, 5 selector and 13 unresolved
uses (1 Borg, 12 Mothership, 0 Abundance main only). It never treats a
second load as the same value just because it has the same address. This
is not an ownership, volatility or concurrent-memory proof.

## Rule 6: comparisons across blocks and backedges

A string scan reads `v.bytes()[i]` before `i += 1`. Lowering the read
puts several blocks between the loop test `i < v.len()` and the addition.
Rule 3 needs an immediate edge in an acyclic graph. Rule 6 instead asks:
**can we get to the addition without passing the strict test on this
value of the index?** It does not infer a range from the first PHI arm.

The search tries at most 32 immediate dominators, after the existing
rules. It proposes one comparison ID. The checker reads the comparison,
its operands and the branch from raw instructions and terminators. It
validates operand availability, PHI inputs and type, normalizes the actual
predicate and selects the required edge. Remove just that edge. Start a
reachability walk from entry **and** both operand definitions. Reject if
any path reaches the guard, including a switch arm or a backedge. Thus
every visit crosses the edge after the last definition of each operand.
The walk uses no cached predecessor or dominator information. The same
rule can establish bounds, subtraction and nonzero facts. Existing budgets
and the shadow-only policy are unchanged.

`tests/mir/edge-guards.grl` compares increments by one and two. Only the
unit step is proved. `bun tests/mir/edge-guards.mjs OUTPUT.mir` also
rejects eight corrupted reports on each of four compiler paths. The old
compiler failed both new linked t16 cases (87/89) and the old checker
failed the loop-edge control. Now 89/89 t16, 2,321/2,321 strict, direct
proof, search and decision controls pass in dev and release. Surface
57/57, Gate 3 6/6, 107/107 refusals and 89/89 forged with 2/2 controls.

Fixed [shadow replays](#shadow-replay) against `368396a51`:

| Unit | New proofs (+1 / subtraction) | New rejected | Total proved |
|---|---:|---:|---:|
| Borg | 68 / 2 | 0 | 135 / 2,730 |
| Mothership | 44 / 4 | 1 | 455 / 21,346 |
| Abundance main only | 4 / 0 | 0 | 4 / 600 |

All 123 changed rows previously said `checked`. `music::chord`'s
comparison of `%471` against `%295` (a flagged multiply in the final
MIR) remains unproved. No credit for the rejected proposal. No other
row changed. All three native assembly, MIR, MIR assembly, MIR LLVM,
source and typed outputs were byte-identical. All three scratch app
builds and checks passed. These 122 shadow proofs neither remove checks
nor count toward the app reduction gate.

## Signed exceptions in final MIR

There are two distinct requirements on each signed division or remainder.
A zero divisor must be excluded. Even a nonzero divisor can still give
`MIN / -1` (trap) or `MIN % -1` (zero). The [pre-promotion
check](#signed-and-narrow-divisors) is not evidence that the final
optimizer kept the exceptional fork. Inspect the final function instead:

```sh
bun tools/audit-mir-guards.mjs --require-divisors --require-signed OUTPUT.mir
```

`--require-signed` requires only the second arithmetic obligation in
addition to the typed inventory; `--require-divisors` requires the first.
The linked guard matrix requires both. The reader accepts a constant that
excludes the exceptional pair at the actual width. Otherwise both equality
tests on the exact operands must feed the AND and branch. No bypass may
enter the normal operation. The other edge must trap and end unreachable
for division, or contribute the zero input of the same PHI whose opposite
edge supplies the remainder. This checks the fork through the merge, not
later uses of the arithmetic result. Unrecognized shapes are unresolved.

The previous reader accepted a missing overflow trap with the zero check
still present. `bun test tools/audit-mir-guards.test.mjs`: 25 tests, 268
assertions, including bypass, bit width, predicate and PHI mutations. On
`489cb62ea` the 15 self-contained guard fixtures pass in all four compiler
modes (60 dumps), and `selector` with the library linked passes on both
MIR paths. Strict t16: 95/95. Full matrix: 2,327/2,327.

| Fixed rule 6 replay | Trap | Zero merge | Unresolved signed edges | Unresolved nonzero |
|---|---:|---:|---:|---:|
| Borg | 35 | 17 | 0 | 1 |
| Mothership | 894 | 31 | 0 | 12 |
| Abundance main only | 2 | 6 | 0 | 0 |

All 985 signed uses have a checked fork. **Not** all divisors have
nonzero evidence: the combined command still refuses Borg and Mothership.
For example, four Mothership divisors use the result of a three-argument
`clamp` whose body is not in this dump. Its spelling and two positive
arguments are not sufficient evidence. No check elimination follows.

## Rule 6 claims against final instructions

The compiler checker works before simplification. A successful shadow
row alone cannot certify later arithmetic. On the `edge-guards` dump,
swapping the two targets of the loop test preserved both the surviving
guard inventory and the row marked `proved`. Before this check the general
reader accepted the swap.

`bun tools/audit-mir-guards.mjs --require-typed OUTPUT.mir` now follows
every proved rule 6 row to its final `u64` unit addition or subtraction.
Require the exact operands and result, and either the original check or
the corresponding `nuw` instruction. Locate the comparison and its actual
terminator. Determine which successor would exclude overflow. Walk
**backwards** from the arithmetic, stopping only on that edge. Reaching
entry or a new definition of either comparison operand is a failure.
Check PHI inputs on their respective predecessor edges. A missing witness
or unsupported final form is a failure, not a counted proof.

`bun test tools/audit-mir-guards.test.mjs`: 27 tests, 290 assertions.
Controls include changing the predicate, swapping operands, using a step
of two, bypassing the comparison across a join and redirecting a PHI.
Strict t16 95/95, full matrix 2,327/2,327. The same 60 standalone and
two linked selector dumps pass. On the fixed rule 6 replays all 122
claims matched: Borg 68 additions and 2 subtractions, Mothership 44 and
4, Abundance main only 4 and 0. None of the rejected proposals counted.
These are checks of existing shadow claims, not additional elisions.
