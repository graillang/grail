# Unsafe memory: authority follows a pointer, not its address

**Decision: adopt strict allocation provenance with eager, range-scoped leases.** A raw
pointer shares its source's authority, so it can't evade a freeze, widen a range, or create
an owner. `&mut` is exclusive from creation (except while its call arguments are evaluated)
and for a whole call, which justifies the existing LLVM `noalias`. Intentional overlap uses a
raw pointer with whole-container authority. Replace integer-to-pointer conversion with
address-preserving operations and explicit exposure, and make addressed storage a plain
natural-width address. Add uninitialized, unaligned and volatile operations, then build a
checking interpreter before using more alias facts. Unsafe code obeys the loan rules the
checker enforces for safe code, at byte-range granularity. This fits all wave-1 decisions;
none is overturned. It is a proposal, not a compiler patch.

From repo root, Linux x86-64, baseline `2d7da2a1`, Python 3 stdlib:

```sh
export GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler"
export GRAIL_HOME="$PWD" GRAIL_JOBS=2
python3 research/experiments/foundations44/memory/run.py
```

```text
grail 0.6.0: 31 checks; drop/grow through live raw alias and wrong write accepted
x86 byte load: bit 63 set via .ptr(), cleared via reference
LLVM: noalias on exclusive refs only; growth rechecks bound, reloads descriptor
LLVM: raw slot write still gets loop-head descriptor loads; body reloads
local child: plain/stack/tree/lease [128, 16, 46, 16] of 128
calls: lease 72/128 (14 read-only aliases refused); plain 42 noalias conflicts, 1 stale forwarding
shadow: 18 range, alignment, initialization, alias and reuse checks
```

## What the release actually does

No Grail program linked or executed. `run.py:cases` gives every check input and diagnostic
substring. For individual repros use **one** snippet per `p.grl` in a scratch directory with
the environment above; don't run these programs.

**M1 — valid byte read uses a tagged address** (`"$GRAIL" out.s p.grl`, inspect
`f_main_narrow` and `f_main_regular` in `out.s`):

```grl
fn narrow(v: &[u8]) -> u8 { unsafe { (&v[0]).ptr().* } }
fn regular(v: &[u8]) -> u8 { (&v[0]).* }
fn main() { v := u8[42]; println(narrow(&v)); println(regular(&v)); }
```

Both call `rt_slotb` then set bit 63 (`movq $1,%rcx; shlq $63,%rcx; orq %rcx,%rax`).
`narrow` immediately does `movzbq (%rax),%rax` at a noncanonical address; `regular`
tests the tag and clears it before that byte load. See [the storage split](../../../../docs/design/llvm-backend.md)
and `compiler/native.grl` near `59180` (passes the reference word unchanged), `ptr_load`.
This isn't an author violating a pointer precondition, and the tag does leak: the design
note says Grail never exposes a reference's address, but `.ptr().addr()` does. At
`b28f1e75`, `lib/xxhash.grl` and `lib/bytes.grl` mask bit 63 by hand four times. Block
release: fix the conversion or reject it for tagged storage. Masking alone isn't a general
fix; word-backed narrow locals and boxed records also need a layout audit.

**M2 — raw conversion loses promised protection** (`"$GRAIL" check p.grl`):

```grl
fn main() { unsafe { mut v := u64[1, 2]; p := (&v[0]).ptr(); v.drop(); println(p.*); } }
```

```grl
fn main() { unsafe { mut v := u64[1, 2]; p := (&mut v[0]).mut_ptr(); v.push(3); p.* = 8; } }
```

Both check, despite [the book](../../../../book/chapters/cleanup-and-boundaries.md) promising
pinning for the rest of the function. Replacing the initializers with `&v[0]` and `&mut v[0]`
respectively gives E0016 and E0006. Drop definitely ends storage; growth *may* relocate.
Even pinning to last use would reject both. Retain loans through derived pointer holders;
don't confuse these with the separate `cptr` machinery in [FFI](../../../../docs/ffi.md).

**M3 — raw method skips operand type check** (same check command):

```grl
fn main() { unsafe { p := alloc(u64, 1); p.write("abc"); } }
```

Checks. `p.* = "abc";` gives E0004. `pointer_method` feeds `expr` to `pointer_store`;
`pointer_assignment` uses `pointer_operand` with `require_type`. Share the typed path,
including moves. M2/M3 are contract/checker defects in explicitly unsafe code, **not**
demonstrations of safe-only UB.

Other rows: ordinary code needs unsafe for alloc, integer→pointer, raw reads and writes; 0.6
`unsafe fn` implicitly supplies it. Shared→mutable conversion, write via `*T`, uninitialized
scalar use and local `as_ref` fail; the anchored return checks. Two conflicting ordinary
arguments fail. A raw store/read/free, read from zeroed `alloc(u64,1)`, integer round trip, null
read, misaligned `u32` read, one-past load, double free and use after free all **check**. Only
the zeroed read is valid; the checker simply doesn't model the rest, and nothing checks them at
run time. Float load, `read_unaligned`, `read_volatile` and `write_volatile` fail (no such raw
methods for the latter three).

**M4 — latent optimizer fact.** In `hazard`, a raw pointer replaces `v` each iteration
(`p.write(u64[5, 6])`), yet the LLVM loop head still gets the two descriptor loads that the
stable `scan` loop gets, consistent with a loop-stable fact. The `v = ...` control has none.
Today the body reloads `v`'s slot after the untagged raw store, so no stale read is visible.
Fixing M2 makes the checker reject `v[0]` while `p` lives; until then the fact is false for
programs the checker accepts. This is why facts stay hints.

The LLVM controls show `noalias` only on `&mut` parameters (`&T` and views get none). A growing
call forces a second bounds check, and a stable loop's descriptor is loaded at the loop head
while a growing one is reloaded after the call. `v.push(v.len())` and `g(&mut v, v.len())` check:
the semantics must allow reading through a parent while argument references are reserved.

## Rivals

`run.py:aliases` enumerates 128 traces of a local `&mut` child and its raw parent (three
events, then the child's last use). `compare` enumerates 128 calls `f(x, q)` over two cells.
"Plain" allows every trace, like C without `restrict`.

| | Rust SB | Rust TB | C/C++ | Zig | Proposal |
|---|---|---|---|---|---|
| local traces allowed | 16 | 46 | 128 | 128 | 16 |
| `&mut` / exclusive starts | at retag | first write | only `restrict` | only `noalias` param | at creation; call arguments reserved |
| state per location | stack of items | permission per tag | effective type | none | lease tree with ranges |
| int to pointer | expose/`with_exposed` | same | PNVI-ae-udi | `@ptrFromInt` | expose/from_exposed; device region |
| uninitialized / alignment | `MaybeUninit`; `read_unaligned` | same | indeterminate; UB | `undefined`; aligned pointer types | `Uninit<T>`; explicit unaligned ops |
| dynamic checker | Miri | Miri | sanitizers; no provenance | safety checks, debug allocator | interpreter |

Tree Borrows accepts 30 more local traces than Stacked Borrows by deferring activation and
freezing on a foreign read. All 30 are patterns that safe Grail already rejects (`r := &mut x; y
:= x; r.* = 2` is E0006). Its lattice would give unsafe Grail a second, more permissive model.
Grail needs the deferral in call arguments, which this proposal handles with a narrow
reservation. Whether migrated unsafe code needs it elsewhere is a falsifier below. Stacked
Borrows' stack is replaced by a tree; the eager rule is kept.

For calls, plain pointers allow 42 traces that break LLVM's `noalias` condition. One of them
(`X Q x`) makes forwarding the stored value read the wrong answer. The proposal allows 72 traces
with no conflicts. It also refuses 14 aliasing traces that only read and would not break
`noalias`; that is the price of "a live `&mut` is the only path to its range". C type-based
aliasing is rejected: Grail's `!tbaa` separates descriptor from element accesses inside
compiler-generated code, while raw accesses stay untagged. Effective types would make byte
reinterpretation (`bytes.load_u64`) undefined.

## Proposal

1. **Allocations.** Every stack slot, heap block, global and device region is an allocation:
   base, size, alignment and generation. Free, growth and reuse end it, even if the address recurs.
2. **Pointers.** A pointer is an address plus provenance. `add`, `sub` and `byte_add` stay within the
   allocation or one past it; `wrapping_add` is explicit; dereference needs the range in bounds.
   `with_addr` keeps provenance. Replace `addr.ptr<T>()`: `p.expose()` returns the address and
   publishes the authority; unsafe `from_exposed<T>(a)` picks a live published authority;
   `device<T>(a)` names memory Grail doesn't own and allows only volatile access.
3. **Leases.** `&T` and `&mut T` lease exactly their pointee range (a slice's elements). Reborrows
   are children. A raw pointer from a reference uses that lease; `alloc`, `v.as_mut_ptr()` and
   `s.as_ptr()` carry whole-buffer authority. An access through lease L to range R requires L
   alive, R inside L and permission for the access. It ends every overlapping lease that isn't L
   or an ancestor, when that lease is exclusive or the access writes. Ending a parameter's lease
   during its call is UB. Interior-mutable types (atomics, cells) are excluded from freezing.
   `&mut` in call-argument position is reserved until the call edge: reads elsewhere are allowed.
   The checker retains every loan until its raw holder's last use (fix M2).
4. **Values.** `p.*` requires natural alignment and initialized bytes of a valid value. Add
   `alloc_uninit`, `Uninit<T>`, `read_unaligned`, `write_unaligned`, `read_volatile` and
   `write_volatile`; volatile isn't atomic and doesn't synchronize. Raw `write` uses the typed
   operand path (fix M3).
5. **Representation.** Remove the bit-63 narrow-reference tag: addressed narrow storage holds its
   natural width, so a reference is an address. This removes the branch, the manual masks and M1.
   Until then, raw conversion from tagged storage is refused.
6. **Checking.** `grail test --memory-check` runs an interpreter over checked typed IR with
   allocation generations, initialized-byte maps and lease trees. `run.py:shadow` is its core
   access rule (range, alignment, initialization, alias and reuse). Native sanitizers can still
   check allocation lifetime but not provenance.

The optimizer may assume only what the model makes UB to violate: a function's `&mut` is alone
for the call (`noalias`); a value with no live mutable lease doesn't change (`pv_lent` and
`pv_loop_facts`); dereferences are aligned (`align N`); `add` stays in bounds (`inbounds`).
Every new fact stays an untrusted hint, validated as in the witness study.

## Cost

- **Compile time:** retained raw loans and the operand check reuse the checker; the interpreter
  is off the build path. Not measured.
- **Runtime:** none in normal builds: no checks are added to raw operations. Removing the tag
  removes a test and branch from opaque narrow references, and `alloc_uninit` avoids zeroing.
  Natural `align` gave no measured gain on x86 in `docs/design/llvm-backend.md`. The
  interpreter's slowdown is unmeasured.
- **Annotations:** at `b28f1e75`, `compiler`, `lib` and `runtime` have 86 integer-to-pointer
  sites (62 in `lib`), 21 `.addr()` uses and four tag masks. Word scans in `bytes` and `xxhash`
  need `read_unaligned` and a whole-slice pointer instead of `&self[0]`.
- **Checker and spec:** the lease rule above, two-phase reservation and loan retention. The
  dynamic model stores one tree per allocation instead of a permission per tag and byte.

## Interactions

- **Concurrency:** leases are thread-agnostic; races are the concurrency model's job. Shared
  mutation needs interior-mutable types, which `&T` doesn't freeze. Volatile doesn't synchronize.
- **FFI:** a C call accesses the arguments' leases and published authority for its duration; C
  must not retain unless declared. Unify `cptr` and raw-pointer loans; M2 shows they differ today.
- **Drop and allocation:** drop, free and growth end allocations; `p.read` and `p.write` don't
  drop. Allocators return root authority; remapping creates a new allocation.
- **Async and closures:** captured references keep their leases across suspension. A future whose
  frame contains self-pointers must be pinned, because moving creates a new allocation.
- **Generics and effects:** freezing depends on whether `T` contains interior mutability, which
  is unknown for generic `T`; `noalias readonly` on `&T` waits for instantiation. Unsafe callable
  types should carry obligations in these terms.
- **GPU:** host and device allocations are disjoint; a host pointer is never valid on a device.

## Falsifiers

- Fixing M2 rejects valid library code that a whole-container pointer can't express.
- After migration, Grail unsafe code needs Tree Borrows' deferred activation outside call
  arguments.
- `noalias` on `&mut` shows no measured benefit; then call protectors are optional.
- Removing the narrow tag costs more than its branch saves on the benchmarks.
- The interpreter is too slow to run unsafe modules' tests in CI.
- Any `run.py` line changes; that means the compiler or this model changed.

## Limits

One Linux x86-64 compiler, check and compile-only probes, and static code inspection. The models
cover one scalar with three events and calls over two cells. The Tree Borrows model omits
protectors and interior mutability, and the LLVM model is only its modified-location rule. Library
counts are regular-expression counts at `b28f1e75`. Nothing here proves Grail sound or measures speed.
