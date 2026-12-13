# Nested indexing copies the whole tile

**Verdict:** [layout](../layout/)'s `data[b].gets[j]` copies **4,096 bytes per
8-byte read**, not just `gets` (512 bytes). That is 4 GiB of copy payload per
scan, not a claim about DRAM traffic. The shared lowering makes a `Copy` value
of `data[b]` before it sees the field. Borrowing **inside** the `j` loop is
already enough to avoid this; moving the borrow out is not the key.

## Reproduce

From repo root, Linux x86_64, Python 3 stdlib:

```sh
export GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler"
export GRAIL_HOME="$PWD" GRAIL_JOBS=2
python3 research/experiments/foundations44/indexing/run.py
```

Minimal slow case: `struct Tile { gets: [64]u64 }`, `data: &Tile[]`:

```grl
mut billed := 0;
for b in 16384 {
    for j in 64 {
        traffic := data[b].gets[j];
        billed += (traffic + 1023) >> 10;
    }
}
```

`inner` replaces the read with `tile := &data[b]; traffic := tile.gets[j];`.
`outer` puts that binding before `for j`. Each executable times just these
scans of one allocation. GET input is `17*i mod 65536`; unused fields are
zero. Python checks every sum (round up per tenant), order and positive time.
Discard one warmup per form, rotate twice through all three positions. No
speed gate. Sample on Ryzen 9 7900X, compiler sources unchanged vs `2d7da2a1`:

```text
1048576 tenants; oracle 34077696 KiB; median ns/tenant (6 after warmup)
tile B  backend  indexed   inner   outer  IR memmove B (same order)
  4096  release    55.35    0.94    0.94  4096/-/-
  4096  native    221.61    2.82    2.29
   512  release     6.51    0.10    0.10  512/-/-
   512  native     30.55    1.19    0.80
    64  release     0.10    0.11    0.11  -/-/-
    64  native      1.79    1.45    1.07
```

Eight `[64]u64` fields → one keeps the loop counts fixed: 8× less copy,
~8.5× faster indexed release, ~7.3× native. It also shrinks the working set
64 → 8 MiB, so don't infer pure copy bandwidth. Last pair: one `[8]u64`,
shorter inner loop. `-` means no static `llvm.memmove` site, **not** no copy.

## Evidence from lowering through the linked executables

To inspect the same generated source after the exports above (GNU objdump;
change `8,64` to `1,64` or `1,8` for smaller records):

```sh
(
  set -e
  d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
  p=research/experiments/foundations44/indexing/run.py
  python3 -c "import runpy; print(runpy.run_path('$p')['program'](8,64))" >"$d/scan.grl"
  cd "$d"
  "$GRAIL" build scan.grl --release --emit-ir -o release
  "$GRAIL" build scan.grl -o native
  sed -n '/^define .*f_main_scan_/,/Instant_elapsed_ns/p' release.s.ll
  for exe in release native; do
    objdump -d -Mintel --no-show-raw-insn "$exe" | sed -n '/^[0-9a-f]* <f_main_scan_/,/^$/p'
  done
)
```

1. `compiler/native.grl:65758-65793` (`expr_rest`) passes `access=0` to
   `index_view` on a plain read, then processes `.gets`. `index_view_inner`
   already has a checked element address (`65050-65078`) and binds a loan
   (`65100-65103`). But `65114-65121` sees `is_copy_record` (`6714-6735`),
   calls `frame_copy`, releases the loan and gives the copy its own place.
   `&data[b]` takes the shared path (`60972-60975`, `68123-68127`, access 1),
   returning the slot instead. The inline field is addressed, not copied again
   (`41929-41932`); array indexing proves/checks `j` and loads the scalar
   (`45009-45046`).
2. `frame_copy` (`compiler/native.grl:41673-41694`) allocates frame storage;
   above eight words it emits `rt_copy_bytes(dst, src, words*8)`.
   `compiler/llvm.grl:3854-3860` **translates**, doesn't invent, that call.
   In `release.s.ll` before LLVM optimization, `f_main_scan_indexed` has
   `alloca [512 x i64]` at entry. Inside `j`, after the vector check, it does
   `call void @llvm.memmove.p0.p0.i64(ptr %t24, ptr %t25, i64 4096, i1 false)`
   from `base + b*4096` to that slot, then loads `i64` at slot + `8*j`.
   Both borrows load from the original element + `8*j`, no such slot or call.
   `inner` still has the same vector check inside `j` in IR; `outer` checks
   before `j`. All three have `ptr %a0` without `noalias` and the same
   descriptor TBAA. No extra alias promise is needed for the fast path.
3. **Release x86-64:** indexed length is loaded before `b`; the check and
   element address are outside `j`. The copy is not. Linked inner loop
   (Intel syntax, labels shortened; `r15` points into the frame, `r12` at
   the tile, `r13` starts at −512):

   ```asm
   j: mov edx,0x1000
      mov rdi,r15
      mov rsi,r12
      call memcpy
      mov rax,[rbp+r13-0xe48]
      add rax,r14
      shr rax,0xa
      add rbx,rax
      add r13,8
      jne j
   ```

   Both borrows check length against `0x4000` before the loops and run
   two `movdqu` loads, `paddq`/`psrlq`/`paddq`, step `0x20` and branch back:
   four tenants per iteration, no copy. Thus LLVM hoists the descriptor work
   and can vectorize even `inner`. It fails to eliminate or hoist the large
   snapshot; lost SIMD accompanies the copy, not a standalone explanation.
4. **Native x86-64:** indexed checks `[rdi+8]` and calls `rt_copy_bytes`
   with `rdx=0x1000` inside `j`, then reads `[rdi+rbx*8]` from the stack
   copy. The helper loops in 8-byte steps (`compiler/runtime.grl:2279`).
   Both borrows use a direct scalar load, no copy; `inner` still repeats the
   vector check while `outer` checks per tile. For 512 bytes both backends'
   copy counts become `0x200`. At 64 bytes `frame_copy` emits eight explicit
   word transfers instead; native keeps them, LLVM removes them and emits
   packed loads and arithmetic even for indexed.

## Proposed fix, not implemented

For this built-in read, keep the existing shared element slot through a
known plain field + fixed-array scalar projection instead of taking the
`65114` branch. Start narrowly: stable shared base, literal or plain local
`j`, no calls or mutation in the suffix. Use the usual place/loan tracking
through the load and end temporary loans there. Keep value semantics for
`x := data[b]`, escaping values, and unproved cases. No global `noalias`,
new LLVM pattern, or speculative hoisting across a possibly empty loop.
Keep left-to-right, once-only evaluation, both bounds proofs/traps and
arithmetic mode (native checked adds with trap edges; release defaults to
wrap). Inputs here cannot overflow. This needs neither weaker checking nor
permission to reorder failures.

**Language rule:** for built-in place projections, intermediate places are
addresses, never aggregate copies; only the consumed leaf is read by value.
A shared projection must keep its base valid through that read. This guarantees
no intermediate copy, not SIMD. Making this universal would affect borrowing:
the runner also sets a counter to 7, then evaluates
`data[0].gets[mutate(&mut data)]` where `mutate` writes 99 and returns 0.
Today it reads **7**, then the stored value is **99** on both backends.
An explicit shared tile binding there conflicts with the mutation (native
E0008). Keep that snapshot fallback for compatibility, or explicitly reject
conflicting projections in a language change. Simply dropping all copies
could silently change the value or leave a dangling address after reallocation.

**Falsifier:** a comparable large gap with no full-tile transfer on the
indexed inner backedge, or the same transfer on the fast path, would require
another explanation. Check final code, not just IR. This is one toolchain's
read-only scan on an unpinned machine, not a timing guarantee or a result for
custom indexing. The IR reader assumes this compiler's symbol and timer names.
