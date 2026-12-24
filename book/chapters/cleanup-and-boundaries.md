
## Unsafe code: raw pointers

`unsafe { ... }` is the hatch for work the checker cannot follow. It already gated foreign calls
and the C pointer builtins; it now also gates raw pointers, `*T` and `*mut T`.

A raw pointer is one word, `Copy`, and drops nothing. It is written `*T` or `*mut T`, and `**T` is a
pointer to a pointer. The type can be spelled anywhere - a parameter, a field, a return - but every
operation on it needs an `unsafe` block, and each one is refused by name outside one:

```grl
fn main() {
    mut x: u64 = 41;
    unsafe {
        p := (&mut x).mut_ptr(); // *mut u64: the address a reference already carries
        p.* += 1;
        q := alloc(u64, 4); // *mut u64 over four zeroed elements
        q.add(1).* = 9; // steps by the element width
        println(f"{q.add(1).*}");
        q.free();
    }
    println(f"{x}"); // 42
}
```

| operation | what it is |
| --- | --- |
| `(&x).ptr()` / `(&mut x).mut_ptr()` | `*T` / `*mut T`: the address of `x` (a record's own bytes) |
| `alloc(T, n)` | `*mut T` over `n` zeroed elements; `p.free()` releases it |
| `alloc_uninit(T, n)` | the same block without clearing it: write each element before reading it |
| `p.addr()` | the address as a `u64` |
| `p.add(n)` / `p.sub(n)` | step by the element width: the natural width of a sized integer, f32 and f64, a record's layout size, one word for everything else |
| `p.*` / `p.* = v` | load and store at that width; storing needs `*mut T`, and `p.* += v` (any `op=`) is both |
| `p.read()` / `p.write(v)` | the same load and store, spelled as methods |
| `p.is_null()` / `p.cast(U)` | the null pointer, and the same address as `*U` |
| `p.byte_add(n)` / `p.wrap_add(n)` | step by `n` bytes, or by `n` elements with wrapping address arithmetic; both keep `p`'s loan |
| `p.expose()` / `p.with_addr(a)` | the address as a `u64`, and a pointer at address `a` that keeps `p`'s provenance and loan |
| `from_exposed<T>(a)` | a `*mut T` (a `*T` where one is expected) at an address some `p.expose()` published |
| `mem::device<T>(a)` / `mem::device_region<T>(a, n)` | volatile MMIO register handles: single-register `Device<T>` (with `unsafe` `at(i)`) and bounded `DeviceRegion<T>` (with safe checked `at(i)` and `get(i)`) |
| `p.read_unaligned()` / `p.write_unaligned(v)` | an integer, bool, char or f32 at any alignment |
| `p.read_volatile()` / `p.write_volatile(v)` | one access of the pointee's width that the optimizer keeps and does not merge; not atomic |

A raw pointer is the untagged address of its referent. A narrow load or store uses the
pointee’s width even when the local lives in a full word. A pointer to a record points
to its bytes, not a box: `p.add(1)` advances by the record’s layout size, and `p.read()`
never frees the source storage.

Standard-library concurrency primitives (`chan`, `rc`, `sync`, `thread`) internally use
`slot_read`, `slot_write`, `slot_ref`, and `slot_mut` for one-word boxed holders; these
operations are internal to the standard library so ordinary `*mut T` pointers unambiguously
denote inline `T` storage (use `mem::Uninit<T>` with `unsafe` `assume_init` for manual
inline storage).

`p.read()`, `p.write(v)`, `p.*` and a reference made with `as_ref`/`as_mut` need an address that
the pointee's alignment divides (its width for a number, its layout's for a record); a misaligned
one fails with the address, where `read_unaligned`/`write_unaligned` take any address.

`p.*` is `p.read()` and `p.* = v` is `p.write(v)`; `p.add(1).*` is `(p.add(1)).*`, as for references, and
`pp.*.*` reads through a pointer to a pointer. Reading an owned value duplicates ownership and writing
moves `v` in without dropping what was there - the same contract as Rust's `ptr::read` and
`ptr::write`, and unlike `r.* = v` through a reference, which drops the old value. Both spellings type-check the operand against the pointee type. The compiler
enforces that contract in both directions: the value `p.*` hands out is an owner (so it can be
dropped or moved on with the ordinary rules), and the operand of `p.* = v` is consumed (so an owned
local written into a block is not also dropped where it came from). `p.* += v` reads, combines and
writes, so it is for plain values. A pointer made from a reference keeps its loan through the last use of
any derived pointer, including copies, offsets and casts. You cannot move, free or grow the
source while that pointer lives. An exclusive loan also prevents reading by another path. A record holding a raw pointer is
thread-affine, so it cannot cross to another thread.

The bounds prover discards active and shadowed range facts across a raw store, including
loop-stability claims for potentially aliased descriptors.

Running out of heap memory ends the process with status 71, even inside a task. The runtime
reports the requested byte count without allocating. Unreleased allocations at process exit
are counted and reported before aborting; after a contained task failure, a note reports the
count and explains why discarded stacks can leave allocations behind.

### Handing a borrow back out

`p.as_ref()` and `p.as_mut()` turn a pointer into a reference again. They may only be the *returned*
value of a function whose result is a reference of the same type, because that result is what names
the lifetime the borrow gets:

```grl
unsafe fn value_of<a>(p: *mut u64, anchor: &a u64) -> &a u64 {
    unsafe {
        return p.as_ref();
    }
}
```

The pointer is the assertion that the storage there holds the pointee; the region comes from the
declared result, so the caller's borrow checking still applies (here the reference lives no longer
than `anchor`). `as_mut` gives `&mut T`, needs a `*mut T`, and the result must be `&mut T`. Used
anywhere else - a binding, an argument, a longer chain - both are refused by name.

### `unsafe fn`

A function whose contract the checker cannot see is declared `unsafe fn`, and every call from safe
code must be inside an `unsafe` block. The declaration states the caller's obligation. It does not
authorize the body, so each unchecked step inside it still needs its own block:

```grl
unsafe fn bump(p: *mut u64) -> u64 {
    unsafe {
        q := p.* + 1; // the caller promised `p` is valid
        p.* = q;
        q
    }
}

fn main() {
    mut x: u64 = 41;
    unsafe {
        println(f"{bump((&mut x).mut_ptr())}");
    } // 42
}
```

Taking the address does not call the function. `f := bump` infers `unsafe fn(*mut u64) -> u64`;
`unsafe { f(p) }` authorizes one call. A callback parameter or generic bound may likewise say
`unsafe Fn(*mut u64) -> u64` (or `unsafe FnMut`). Even inside an unsafe block you cannot put
`bump` in an ordinary safe callable. To offer a safe callback, write a wrapper that establishes
the preconditions before calling it.

### Audited records

A record that holds a raw pointer (or other foreign state) is thread-affine, which is the right
default but wrong for a type that is *designed* to be shared. `unsafe struct` states the audited
contract where the type is declared:

```grl
unsafe struct Arcish<T>: Send, Share {
    p: *mut T,
    n: u64
}
```

The classification takes `unsafe` on purpose - a plain `struct` cannot claim one - and only a struct
can take it (`Share` implies `Send`). The type arguments must still classify, as Rust
requires of `unsafe impl<T: Send + Sync>`: `Arcish<Handle>` is accepted only for handles that are
safe to move and to share. What the declaration buys is the walk of the fields skipped; what it does
not buy is anything the foreign code itself does behind that pointer.



Owned values are released deterministically on normal control flow. You usually do not write
`drop`; an explicit drop simply requests an earlier end when no live borrow prevents it.

{{example:cleanup}}

When cleanup can run user `Drop` code, it uses the borrows held by that value. For example,
if `watch` holds a view into `v` that its destructor may read, `v.push(x)` cannot invalidate
the view even after the last mention of `watch`. End its scope or call `watch.drop()` first.
This applies through owning containers too. A plain view with no user cleanup may still end
its borrow at its last read.

Generated cleanup handles scope exits, partial moves, active enum payloads, vector elements,
early returns, propagation and loop transfers. Native programs check for zero live runtime
allocations at normal exit. This is not a guarantee about resident memory: the allocator caches
small slabs for reuse, while large single-object arenas are released immediately.

## Cleanup you can write: `impl Drop`

A type's fields say what it holds. A type that owns something its fields do not describe - a count in
someone else's memory, a resource a foreign library handed out - says so itself, with Rust's `Drop`:

```grl
struct Session {
    id: u64,
    tags: string
}
impl Drop for Session {
    fn drop(&mut self) {
        println(f"closing session {self.id} ({self.tags})");
    }
}
```

`Drop` is a built-in interface, like `Send` and `Share`: the name is reserved, nothing imports it, and
`fn drop(&mut self)` is its only method. An implementation that does not have that shape is
refused at the `impl`, and so is one for a type declared in another module.

The method runs at the head of the cleanup the compiler generates anyway, before the fields are
released, and the fields are released afterwards exactly as they would be without it. The order is
fixed:

```grl
fn main() {
    s := Session { id: 7, tags: "beta" };
    println("work");
    s.drop(); // ends the storage now, not at the end of the scope
    println("done");
}
```

- a value's own `drop` first, then its fields in declaration order (not the order a literal
  wrote them), and a closure's captures in the order it captured them;
- a scope's locals in reverse declaration order, interleaved with its `defer`s, last first; a
  function's parameters after its body, also in reverse;
- a temporary at the end of its full expression: a `match` scrutinee outlives the arms, an `if`
  condition ends before the branch runs;
- an assignment evaluates the right side, then drops the old value, then stores the new one;
- vector elements front to back; an interface object's `drop` goes through its vtable to the same
  helper, so a `dyn` carrying the value runs it too.

`return`, `break`, `continue` and `?` clean up exactly once on the way out, and a `?` in the middle
of building a record, a vector or an argument list drops only what was already built. A failed
check (a trap) runs no `drop`, `defer` or `errdefer` at all: execution stops without unwinding, and a
task that fails is discarded whole.

The method is the compiler's to call: a program never calls `Drop::drop` itself. `x.drop()` is how a
program ends a value's storage early - it consumes `x`, and the glue runs the method once, as it would
have at the end of the scope. A value that implements `Drop` is also
opaque to partial moves, as in Rust: a field cannot be taken out of an owned value of that type, and
`match p { Session { .. } => ... }` cannot take it apart, because the fields the glue would walk
afterwards are no longer there. `match &p { Session { .. } => ... }` binds them as references and is
fine.

Generic code inherits the hook: `impl<T> Drop for Holder<T>` runs for every `Holder<U>` that is
dropped, because each instantiation's glue calls that instantiation's `drop`.

Dropping a long chain uses no more stack than dropping one link. The value in a value's last owned
field, in a `Some`, or in a vector's last element is dropped by a loop rather than a nested call,
so a million-node list or a list of children nested a million deep ends like a short one. The
fields of an enum variant's record - every owned field, not only the last, so the left side of a
deep tree too - are dropped the same way: the node waits on a list kept in its own block while the
earlier field's value is dropped, and a vector waits in its own header while an element before its
last is dropped. Nesting through a record held some other way - inline in a frame, or through
several owner fields of one vector element - still takes a stack frame per level, as does a vector
of 2^32 or more elements. The order above is the same either way.

## Values that must be consumed: `linear`

Most types are affine: a value may be used at most once, and dropping it is fine. A type whose
values stand for a step the program must not forget - a ticket to redeem, a connection to close
and check - is declared `linear`, and then no normal path may drop one implicitly:

```grl
pub $linear struct Ticket {
    id: u64
}
pub fn redeem(t: Ticket) -> u64 {
    match t {
        Ticket { id } => { return id; }
    }
}
```

A linear value is passed on, returned, or taken apart, on every path including early `return`,
`?`, `break` and `continue`; letting one reach the end of its scope, overwriting it, or discarding
it is refused (E6202). The rule follows the value into records, tuples, vectors, options, boxes,
results and closures that hold it, and `ignore()` and `??` never drop one. With private fields, only
the defining module can take the value apart, so its consuming functions are the only way out.
A generic parameter admits a linear type only when declared `$linear T` (E6201), and an interface
object, `Rc`, `Arc` or a mutex cannot hold one. A linear type cannot implement `Drop` - nothing would
ever call it. Linearity covers normal control flow, not a stack discarded by a trap.

## Cleanup at scope exit: `defer` and `errdefer`

Cleanup that belongs to a scope rather than to a type is `defer`: `defer stmt;` or `defer { ... }`
runs when the enclosing block ends - normally, through `return`, `break`, `continue` or `?` - and
several run last-registered first. `errdefer` is the same, but only on the way out through an error,
which is how a function that acquires several things in turn undoes the ones it already has when a
later step fails, and keeps them all when it succeeds. On that error exit the `errdefer`s run in the
same last-first order as `defer`s and locals, before anything registered or bound earlier.

{{example:defer}}

### When close can fail

If writing fails, close the file and return the write error. If writing succeeds, report a
possible close error. The inner block makes those paths exclusive (`file` is a `mut` parameter or
local because `write` takes it exclusively):

```grl
fn save(mut file: fs::File, data: &[u8]) -> fs::Error!() {
    {
        errdefer file.close().ignore();
        file.write(data)?;
    }
    file.close()
}
```

`close` consumes the file even when it fails. Moving the last line inside the block would
leave the earlier `errdefer` armed, asking it to close an already consumed file (E0006).
`fs::write_atomic` uses a second, outer block to remove its temporary file on error.
That block ends at rename, **before** syncing the directory. After a successful rename the
temporary name can already belong to someone else, even if the directory sync later fails.

### What if the work returns a ticket?

Run `grail run examples/resource_outcomes.grl` from the checkout. In
[`issue`](../../examples/resource_outcomes.grl), opening B and doing the work both use `?`
**inside** a block. Only A has a guard when B opens. By the time work starts, B has one too.
On success the block yields `(b, ticket)` and both guards end. Putting a `?` **after** the
closing brace would propagate too late for those guards to run.

The ticket is linear. The program must either return it or explicitly void it:

```grl
{
    errdefer ticket.void();
    close_pair(a, b)?;
}
ticket
```

`close_pair` owns both handles. It closes B first, with a guard to close A if B fails.
Otherwise it closes A outside that guard. Only **one** error can leave `close_pair`, so
only one void is needed, even if both closes fail.

| First failure | What runs next | Caller receives |
| --- | --- | --- |
| Open A | Nothing to close | Open A error |
| Open B | Close A | Open B error |
| Work | Close B, close A | Work error |
| Close B | Close A, void ticket | Close B error |
| Close A | Void ticket | Close A error |
| None | Caller redeems ticket | Ticket |

This order is a choice, not a rule for all programs. Compare `trial` in the same file:
it saves the work result and both close results in `Outcomes` without using `?`. The dry
run can report all three errors. It must still handle a successful ticket.

### Which stack owns cleanup?

`try_join()` requires `--trap-policy=contain` (under the default `--trap-policy=abort` it is
rejected at compile time). A worker returning an error runs its `errdefer`, `defer` and `Drop`
code. So does a worker that propagates cancellation with `task::check()?`. Both **return** to the
scheduler: the outer `try_join()` succeeds and its value is the worker's result. Turning the error into a
panic with `expect` instead skips cleanup on the failed stack.

When a task traps, `try_join()` gives the parent a `TaskFailure` without unwinding the child.
Keep anything that must be released on a stack that will survive. In the
[file example](../../examples/task_cleanup.grl) (run with `--trap-policy=contain`), the parent opens and locks a linear `fs::File`
**before** `task_scope`, lends the worker `&fs::File`, then closes the file after the scope
finishes. Even the `TaskFailure` arm is normal control flow for the parent: omitting the
close there would be a compile error. A fresh open can take the lock, but the bytes written
before the trap are still there. Containment does not undo side effects.

What if both the worker and the close fail? The example gives the close error priority.
It still owes the compiler an answer about the worker's result:

```grl
{
    errdefer outcome.ignore();
    file.close()?;
}
```

If `close` fails, discard the pending outcome and return the close error. If it succeeds,
`outcome` is still available to match. Compare the [two policies](../../tests/linear/fallible_close.grl):
put the action whose error takes priority on the `?` line, and use `errdefer` to settle the
other obligation on that error path.

## Shared ownership: `rc` and `arena`

Two standard-library modules put owned values behind handles, so a structure can name its members
without a tree of references.

### `Rc<T>` and `Weak<T>`

`rc::Rc::new(v)` puts one read-only value in a shared block, and every handle on it is one word:

```grl
use rc;
a := rc::Rc::new(load_config());
b := a.clone(); // strong count 2
println(f"{a.strong_count()}"); // 2
println(f"{b.get().retries}"); // the value, borrowed from the handle
```

`r.get()` hands out `&T`, borrowed for as long as the handle lives, and there is no way to write
through it: shared mutation is `Arc<Mutex<T>>`, not interior mutability. The last handle to leave
drops the value and frees the block; a `Weak<T>` (`r.downgrade()`) keeps the block without
keeping the value alive, so `w.upgrade()` answers `None` once the last strong handle has gone.

`Rc<T>` holds a raw pointer, so the language's own rule makes it thread-affine: it cannot cross to
another thread. `Arc<T>` is the same value with atomic counts, declared `unsafe struct Arc<T>:
transferable, shareable`, and its type argument must be shareable too - `Arc<T>` over a record that
holds a bare pointer is refused where it would cross a thread.

An interface object can sit behind either handle. Build the object with the typed binding (the
language's cast form) or name the type argument, then put it in the handle; `get()` gives a `&dyn`
whose method calls dispatch through the object, cloning keeps it alive, and the last handle drops
the concrete value through its vtable, so an `impl Drop` runs once:

```grl
use rc;
interface Shape {
    fn area(&self) -> u64;
}
o: Box<dyn Shape> = Box::new(Rect { w: 3, h: 4 });
r: rc::Rc<Box<dyn Shape>> = rc::Rc::new(o);
b := r.clone(); // strong count 2
println(f"{b.get().area()}"); // the method through the object
r.drop(); // the value stays alive in b
```

A `dyn` object's concrete type is not known where it would cross a thread, so it is neither
transferable nor shareable: `Rc<Box<dyn I>>` and `Arc<Box<dyn I>>` stay local, and passing either to a worker
is refused by name. `Arc` gives shared *ownership*, not shared *mutation* - that is
`Arc<Mutex<T>>`, and a `&mut self` method is not reachable through a shared handle.

### `Pool<T>`

`arena::Pool<T>::new()` collects values and hands out a generational `Id<T>` for each one:

```grl
use arena;
mut a := arena::Pool<Node>::new();
root := a.insert(Node { weight: 1 });
child := a.insert(Node { weight: 2 });
println(f"{a.get(&root).expect("root is still in the arena").weight}");
taken := a.remove(&child).expect("child is still in the arena"); // the value comes back, still owned
```

`get` and `get_mut` borrow from the pool. An ID from another pool, or one invalidated by
`remove`, answers `None`. Reuse increments the slot generation; exhausted slots retire.
Values occupy one dense vector. Removal moves the last value into the hole without changing
its ID, so destruction at pool drop follows the **current** dense order, not insertion order.

## Calling C

A foreign function is declared with its C name and signature, and each call sits in an `unsafe`
block:

```grl
handle Instance;

$c struct Vec2 { x: f64, y: f64 }
extern "C" fn c_length(vector: CPtr) -> f64;
extern "C" fn c_create(slot: &mut Instance) -> i32;

fn main() -> u64 {
    v := Vec2 { x: 3.0, y: 4.0 };
    mut length: f64 = 0.0;
    unsafe {
        length = c_length(v.cptr());
    }
    println(f"{length}");
    0
}
```

C structs cross parameters by pointer (`&mut R` for out-parameters, or `CPtr` / `CMutPtr` via `v.cptr()` / `v.cptr_mut()`), never by value.


The rest of the surface is implemented and executed, and `docs/ffi.md` is the contract:

- `extern "C"` declarations and exports: scalar, float and narrow-integer parameters and results,
  byte views and `CStr`, opaque handles, C-layout records by pointer and by value as results, the
  address of a record as a value (`.cptr()`/`.cptr_mut()`), callbacks and `extern "C" fn` function pointers, and
  variadic C functions.
- A handle can appear in another module's signature (`use sys_grail::File;`), and two handles of the
  same type compare with `==`/`!=` by identity; a handle has no arithmetic, ordering or size, and
  only a foreign call produces one.
- Out-parameters: a handle, bare pointer or `$c struct` binding passed as `&mut` is the C
  `H *`/`void **`/`R *`, so a create function can write a handle into a slot the caller owns or fill
  a struct in place. A record declared without an initializer is zeroed storage with no value, which
  is how an array of handles exists before C fills it.
- Calls of seven to nine word arguments use the target's own register file and then the outgoing
  stack (six registers on x86-64, eight on AArch64 and RISC-V 64).
- Dynamic loading through `dlopen`/`dlsym`/`dlclose` on the three Linux targets, where foreign
  calls stay on the main thread; on Windows x86-64 the loader is reached through ordinary
  `LoadLibraryA`/`GetProcAddress` imports. macOS dynamic loading is not implemented.

Still refused, with a
diagnostic: passing a struct by value across C FFI, a handle or pointer out-parameter on a callback or `extern "C" fn`
type, the address of a *temporary* record (`cptr
needs a named record`) or of a record that has no C layout, foreign calls from a thread other than
the main one on Linux, and dynamic loading on macOS. Tests that execute the C ABI against real
libraries live in `tests/ffi/`; the book's own C examples link a freestanding shim beside them
(`book/ffi/`), which is enough to run the same C from both languages and not enough to need a
system library.

## What this book does not promise

- The execution matrix is: Linux x86-64 (native, full compiler and runtime evidence); Linux AArch64
  and RISC-V 64 (cross-built; qemu execution only when a runner is installed); Windows x86-64 (PE32+
  images and test programs under Wine, not native Windows); Windows AArch64 and macOS
  x86-64/AArch64 (static-only objects and images, not executable here). A cross-built object is not
  platform support; only the evidence in that matrix counts, and `docs/platform-status.md` records
  it row by row.
- Not executable yet: Windows AArch64 and both macOS targets. Not implemented: the Metal backend and
  debugger attach. Vulkan has a verified swapchain/present/draw path including depth and MSAA, and
  the D3D12 backend runs under Wine with vkd3d-proton; COM adds, releases and queries an `IUnknown`
  through the Win32 ABI in an executed case.
- A development build (`grail build`, optimised) carries line tables and function ranges by
  default, as `go build`, Zig Debug and cargo's dev profile do: DWARF on Linux (x86-64, AArch64,
  RISC-V) and a PDB on Windows x86-64, none on macOS and Windows AArch64. They are read back with
  `grail debug lines` and `grail debug info`, and `--no-debug-info` leaves them out. Code the
  optimiser inlined is attributed to the statement that called it, so a row never names a line of
  another function. `grail build --fast` (or `-O0`) skips the native optimiser for the quickest
  compile-link turnaround while keeping the incremental build store; `grail build --debug` also
  turns the optimiser off and emits full typed parameter and local DWARF for stepping through. A
  release build (`--release`) lowers through the LLVM backend (`--lto=thin` by default;
  `--lto=off` skips ThinLTO for faster release iteration) and carries no debug information.
  Debugger attach and DAP are not implemented. `grail profile` samples a Linux x86-64 program's
  own runtime with `ITIMER_PROF` and attributes samples to functions without `perf` or a debug
  section, and the language server `tools/lsp/main.grl` gives editors compiler-sourced diagnostics
  and same-file definitions. The `sys_grail` wrappers over the Linux ABI (files, clocks,
  environment, loopback TCP) are on `main`.
- The native optimiser runs per-function passes (slot forwarding, dead-code removal, callee-saved
  register promotion, branch fusion, and bounded call inlining) across parallel workers. Multi-module
  projects compile separately through checked `.iface` module interfaces, pipelining downstream
  modules as soon as upstream interfaces are emitted, with a content-addressed incremental build
  store (per-module and per-function caching) and in-process body worker threads on Linux.
  Implicit module loading, general async/await syntax and a general trait system are not covered
  here; structured tasks, cancellation and suspending green-task I/O are described in the
  concurrency chapter.
- Abort paths, including failed assertions and `expect` on an error, do not unwind or run normal cleanup.
- Borrow checking intentionally rejects some valid programs. Whole-frame guards, weak updates
  and opaque external invariant boundaries are conservative.
- The Grail-written unsafe runtime and compiler intrinsics form a trusted boundary. The rejection
  tests and self-compilation checks are not a proof of language or machine-code soundness.
- The Grail-written compiler is authoritative. Only generated assembly bootstraps are retained;
  the duplicate Rust seed and unchecked C compiler have been removed.

- Final tail expressions without `;` return values from functions, blocks, `if` expressions, and
  `match` arms, and closures may capture structs or enums holding borrows directly.
- Indexed map assignment updates named maps, field paths, and nested maps such as
  `nested["a"]["b"] = 1`, and `for key, value in map` consumes a map by value (while `&map` and
  `&mut map` borrow it).

## Where to go next

Read `compiler/NATIVE.md` for native bootstrap reproduction and implementation boundaries,
`compiler/tests/` for larger executable regressions, and `docs/design/` for research and proposals.
Design sketches may describe things the current compiler does not implement.

**Try it:** add an owned temporary before each early exit in a small program. Run the book checks
and the native conformance test to keep cleanup and ownership behavior observable.

Temporary owned arguments to a method expression statement end with that statement. Named owners
still follow lexical cleanup, including early returns and loop exits.
