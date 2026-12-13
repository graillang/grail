# FFI: verified raw bindings, contract-generated safe wrappers

**Decision.** Keep the current call-scoped loan rules, make every raw C operation unsafe (including calls through
`cfn` values), and verify each generated binding against the target C compiler. Add a small trusted
**boundary contract** vocabulary. Grail generates safe wrappers from it. An agent never writes
unsafe glue: it writes or accepts contract lines, and change records list them as trust points.
This extends the wave-1 rules (unsafe in callable types, must-handle `Result`, effect bounds and
interface-derived change records) and overturns none of them.

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/ffi/run.py
python3 research/experiments/foundations44/run_all.py ffi
```

Python 3 stdlib, about 2-3 s. `ld.lld`, `cc`, `clang`, zlib 1.4 headers, Rust with edition 2024
and Zig 0.14 are optional; a missing tool prints `SKIP`. Every rejected Grail program is
check-only, under both `--no-cache` and a warm scratch cache. Only known-valid programs run: a
hand-matched Grail/C pair and a Rust `CString` check. Expected output:

```text
check: direct gated, cfn ungated, byval-cfn mismatch ICE, cptr loans end at C results
strict: bit-field refused; edit pointer, S 16/8/8, alt default ABI, CB data pointer
link: unreferenced declaration still requires absent.o
verify: C rejects 0.6 binding meaning 4/4 (edit, alt, apply, S); corrected 0/4
clang: edit(R) is (double, i32); alt is win64cc
run: byval 40->42, callback -3/9, null CStr len 0, C sees "a\0b" as "a"
zlib: 81/88 functions pointer-shaped; inflateBack callbacks become CMutPtr
Rust: safe fn decl ok; direct/indirect need unsafe; OwnedFd reuse E0382; NUL Err
Zig: byval, c_uint enum, win64 callconv, nullable typed callback; no unsafe
teardown late reads: unregister 3/10, +idle 1/5, +drain 0/4; leaked token stack 3/5, owned 0/5
```

## Defects in 0.6.0

| # | Defect | Exact repro (in `run.py`) | Severity |
|---|---|---|---|
| F1 | A call through a `cfn` value needs no `unsafe`, although `docs/ffi.md` says every foreign call does. `fn invoke(f:cfn(u64)->u64)->u64 { return f(0); }` checks, as does `extern "C" fn load()->cfn(u64)->u64; ... unsafe {f=load();} println(f(0));`. Conversely, a direct call to a Grail-defined `extern "C" fn cb` requires `unsafe`, even though its body is checked Grail code. | `boundary()` | **unsafe contract**; same class as A2 |
| F2 | `grail bindgen --strict` translates C `R edit(R v);` to `fn edit(a0: R) -> R;`. In Grail, a bare record parameter means `const R *`, while clang lowers the C parameter as `(double, i32)`. The binding and an importing client both check. | `bindings()`, `native()` | **silent ABI mismatch** |
| F3 | An enum with enumerator `0xffffffffU` becomes `i64`, so `struct S { enum E e; int n; }` becomes 16/8 bytes with `n` at 8. C says 8/4/4. The emitted `S_SIZE`, `S_ALIGN` and `S_OFFSET_N` constants are wrong too, so they can't catch the mismatch. | same | **silent layout mismatch** |
| F4 | `__attribute__((ms_abi)) int alt(int)` becomes a default-ABI `alt(a0: i32) -> i32` under `--strict`; clang declares it `win64cc`. Bindgen drops attributes it does not model rather than refusing them. | same | **silent ABI mismatch** |
| F5 | `typedef int (*CB)(int); int apply(CB, int);` produces `apply(a0: CMutPtr, ...)`, losing the callback type that `docs/ffi.md` promises; zlib's `inflateBack` loses both callbacks the same way. An inline `int (*f)(int)` parameter is refused with `parameter without a type`. | `bindings()`, `zlib()` | precision |
| F6 | `@c struct R { x:u64 } extern "C" fn cb(r:R)->u64{r.x} fn main(){p:cfn(byval R)->u64=cb;}` crashes the checker with `index 56 out of bounds` in `f_native_iface_decl_ref`. The control `cfn(R)` checks. Cause: the `byval` branch of `iface_type_raw` (`compiler/native.grl` ~79266) passes the record type as a declaration index; the interface writer (~75034) correctly uses `ty_arg`. | `boundary()` | compiler crash |
| F7 | `"a\0b\0".cstr()` is accepted, and C reads `s[1] == 0`, so it sees the truncated string `"a"`, the classic path-truncation shape. A null `CStr` result reads as empty bytes (`absent().to_bytes().len() == 0`), so absent and empty can't be told apart. Both are documented, but both are design defects. | `native()` | semantic hazard |
| F8 | `extern "C" as "same" fn f(x:u64); extern "C" as "same" fn g(x:f64);` checks without a diagnostic; Rust warns that one declaration redeclares the symbol with a different signature. A `lib "absent.o"` on an unreferenced declaration still fails `grail build`, as documented. | `boundary()`, `native()` | linkage |

Also documented but unchecked: handles are affine only by convention (`close_h(h); close_h(h);`
checks), and a pointer C returns carries no loan, so `alias(r.cptr())` can be returned after `r`
dies. The book's FFI chapter says `byval` is refused on Windows and later says it works on every
ABI. That contradiction should also be fixed.

What works and should stay: the direct-call gate; zero-copy `(pointer, length)` byte views; local
`cptr` loans that follow copies, fields and closures and refuse escapes; zeroed out-record storage
that can't be read before C writes it; refusal of bit-fields; correct `byval` lowering for a mixed
`{f64, i32}` record (C saw `40`, returned `42`, and the original stayed unchanged); callbacks
returning negative statuses; and abort without unwinding.

## Rivals, on the same header and hazards

| Hazard | Grail 0.6 | Rust 2024 | Zig 0.14 | Swift 6.2 (docs) | Proposal |
|---|---|---|---|---|---|
| Direct C call | `unsafe` block | `unsafe`, unless declared `safe fn` in an `unsafe extern` block (tested) | unmarked | unmarked; `unsafe` expressions only under opt-in strict memory safety | `unsafe` for raw calls; generated wrappers are safe |
| Call through C function pointer | **safe** (F1) | `unsafe extern "C" fn` requires `unsafe` (tested) | unmarked | `@convention(c)` | `unsafe cfn`; a Grail-defined callback's address is a safe subtype |
| By-value struct, enum width, calling convention, callback typedef | 4 silent errors (F2-F5) | bindgen uses libclang (not installed here) | all 4 correct via `translate-c` (tested) | Clang importer | in-Grail importer plus C verification: 4/4 caught under clang and GCC, 0 false positives |
| Null C string | reads as empty | `CStr::from_ptr(null)` is UB | `[*c]` is nullable | `Optional` when annotated `_Nullable` | `?CStr`; null is distinct from empty |
| Interior NUL | accepted, truncated | `CString::new` returns `Err` (ran) | not checked | not tested | the safe conversion returns `Err` |
| Double close | accepted | `OwnedFd` reuse is E0382 (tested) | `defer` convention | CF ownership annotations | `owned handle drop f` is move-only |
| Pointer C returns, derived from an argument | no loan | raw pointer has no lifetime | none | `__lifetimebound` in safe overloads | `borrowed(p)` result |
| C keeps a pointer | unchecked | `Box::into_raw`, by hand | by hand | `Unmanaged`, by hand | `Registration` with drain or destroy-notify |

Zig gets C facts right because it uses Clang, but it marks nothing unsafe. Rust's checks are
strongest, but every safe wrapper is hand-written. Swift's experimental `SafeInteropWrappers`
generate `Span` overloads from `__counted_by` plus lifetime annotations, with API notes for
headers that can't be edited. That is the closest precedent; the proposal makes it the only safe
path and adds resources and callback registrations.

## Proposal

1. **Raw layer: exact, verified and always unsafe.** `grail bindgen` emits typed raw pointers
   (`*const T`, `*mut T`, nullable; `CPtr` only for `void *`), `byval` for by-value records,
   `@callconv(...)` when a declaration has one, typed `?cfn` for every function pointer, and enum
   widths. It refuses any attribute it does not model. Each binding comes with a C verification
   unit: `_Static_assert` for every size, alignment, offset and enum width, plus
   `__builtin_types_compatible_p(__typeof__(f), T)` for every prototype. The verify row shows this
   catches by-value versus pointer, calling convention and lost function-pointer types, not just
   layout. Keep the libclang-free parser; the target C compiler checks it, cached by header, flags
   and target. With no C compiler, the binding is marked unverified and gets no safe wrappers.
2. **Unsafe.** Raw calls, calls through `cfn`, `cptr`, `cstr`, typed pointer reads and writes,
   and contract lines are unsafe. Following wave-1 A2, `unsafe cfn` is a callable type that never
   coerces to a safe one. Calling a Grail-defined `extern "C"` function by name is safe, because
   its body is checked. One symbol gets one signature per program; F8 becomes an error.
3. **Contracts: closed vocabulary, trusted and audited.** Nullability (`nonnull`, `?`), extent
   (`[T; n]` ties a pointer to a parameter or field, giving `&[T]`/`&mut [T]` and
   `(pointer, length)`), direction (`in`, `inout`, `out`; `out` uses today's zeroed storage that
   can't be read until written), lifetime (`call` by default, `borrowed(p)`, `static`,
   `retained until f`), ownership (`owned handle drop f`, `transfers ... release f`), failure
   (`status < 0 -> Err(code)`, `errno`, producing a must-handle `Result`, with errno captured
   inside the call's TLS bridge), strings (`cstr` in rejects interior NUL; out is
   borrowed, static or C-owned with a release function) and callbacks (`call` or
   `registered(unregister, drain|destroy_notify)`, `same_thread|any_thread`, effect bounds
   including no suspension). Bindgen proposes contracts from `const`, `_Nonnull`/`_Nullable` and
   `counted_by`; anything else is written once, per type where possible.
4. **Safe wrappers by construction.** The compiler lowers each contract to an ordinary Grail
   wrapper, and the normal checker checks that wrapper again. The raw call is the only unchecked
   step. If the vocabulary can't express a function, there is no generated safe wrapper; a
   hand-written one needs `unsafe`, and the change record marks it hand-trusted.
5. **Callbacks.** A call-scoped callback such as `qsort` or `inflateBack` takes any Grail closure
   through a generated trampoline and context pointer, and the call's loan covers its environment.
   A retained callback needs an owned environment moved into a `Registration`. In the teardown
   model (queue, begin, read, end, stop, free), unregistering and then freeing permits a late read
   in 3 of 10 schedules; adding a check that no callback is active still allows 1 of 5 (queued
   work starts later); only a drain-on-unregister contract (0/4) or C-owned release through
   destroy-notify (0/5) are safe. A forgotten token on stack storage fails in 3 of 5 schedules.
   Without either guarantee, the wrapper leaks the environment or stays unsafe.
6. **Failure and linking.** Keep abort with no unwinding in either direction. A callback can't
   return `Result` to C except through a status contract. Link inputs belong to a binding module
   and enter the link line only when one of its symbols is referenced.

**Costs.** At compile time: one cached `cc -fsyntax-only` per header, about 8-11 ms for
`#include <zlib.h>` on this machine (measured once, not by the runner), plus linear wrapper
generation. At runtime, raw calls are unchanged (15 LLVM instructions versus 9 for C, per
`docs/ffi.md`). Wrappers add one branch per nullable result, an O(n) NUL scan for non-literal input
strings (plus a copy only when the string is unterminated), one TLS load for errno and one
allocation per registration. The existing `byval` boxing cost (about 25 times C) belongs to the
unboxed-values track. Annotation burden: 81 of zlib's 88 functions have pointer-shaped types;
parameter-name regexes suggest two type-level contracts (`z_streamp` as an exclusive borrow and
`gzFile` as an owned handle) cover about 52. That count is rough and not in the runner. Checker
work: typed raw pointers, an unsafe flag on `cfn` reused from A2, and per-signature
contract-to-wrapper lowering. Nothing is inferred from C bodies or across functions.

## Interactions

- **Concurrency.** `any_thread` callbacks need `Send` captures; handles keep their thread class; a
  blocking extern holds a worker.
- **Async.** A callback can't suspend, and a call-scoped loan can't span an await.
- **Drop.** An owned handle's drop calls C; `borrowed(parent)` orders children before parents.
  Abort skips drops.
- **Closures.** Call-scoped callbacks borrow their environment; registered callbacks own theirs.
  Capture capabilities must survive erasure (wave-1 open item).
- **Generics.** Contracts are monomorphic, and `[T; n]` needs a C-layout bound.
- **Memory model.** C threads touching Grail memory are outside Grail's race model unless a
  registration states the thread contract. Retained storage must not move, which matters if
  records become unboxed.
- **Allocation.** Each side frees what it allocated; `transfers` names the release function.
- **Effects and review.** A raw call has unknown effects until its contract states them; contract
  edits and verification hashes are part of interface identity, so they cover A3-style cache
  invalidation and change records.
- **GPU.** The C verification unit and the wave-1 host/device wire schema are the same mechanism:
  check layouts against the other compiler.

## Falsifiers and limits

The decision is wrong if contracts cover less than about 80% of pointer-shaped functions in
zlib, SDL3, Vulkan, SQLite and a libc subset; if verification units need suppressions on real
headers; if generated wrappers cost more than about two instructions per call beyond their
inherent checks; or if common callback libraries offer neither drain nor destroy-notify. Any
change in the output above makes the runner fail.

Limits: one Linux x86-64 machine and one compiler build; a seven-declaration header plus zlib 1.4.
The ABI mismatches were shown by clang IR and C assertions, never by running the mismatched
binding. Swift and Rust bindgen were not installed, so their columns come from documentation.
The teardown model has one callback and one queue. Nothing here proves FFI soundness.
