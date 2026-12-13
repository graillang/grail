# Destruction and resources (drop)

**Decision.** Keep deterministic, affine, scope-based destruction in Rust's order, and keep traps
that do not unwind. Make five changes:

1. **Implicit destruction is a use.** When a value's drop glue runs a user `drop`, the implicit
   drop uses every loan the value holds. This fixes **D1**, a memory-safety hole.
2. **Destruction never recurses on the machine stack.** Drop glue for recursive owned types runs
   as a loop or worklist (fixes **D3**).
3. **One temporary rule.** A temporary ends at the end of its full expression. An `if`/`while`
   condition and a `match` scrutinee are each a full expression; `x := &temp` is the only lifetime
   extension.
4. **Leaks stay safe and are never silent.** The exit report names the leak (**D4**).
5. **Linear types go in the core**, limited to normal exits. The adopted must-handle `Result`
   becomes one instance of a general rule: a type declared `linear` has no implicit destruction on
   any normal path. Task outcomes and the library's close-by-hand handles (`fs::File`,
   `socket::Stream`/`Listener`, `process::Child`, TLS streams) use the same rule.

Affine stays the default. There is no universal `forget`, no destructor that can fail or suspend,
and no unwinding. Full Austral linearity (every value linear, no `defer`) is rejected.

This keeps or extends every wave-1 decision. It is the general form of "must-handle results tracked
through moves, aggregates, overwrites and implicit destruction", it reuses the effect bounds on
callables for cleanup effects (`D`), and keeps unsafe as decided.

```sh
python3 research/experiments/foundations44/drop/run.py    # from the repo root, about 11 s
```

The runner reads `GRAIL`, `GRAIL_HOME` and `GRAIL_JOBS`. `rustc` (with `size`), `g++` and `zig`
are optional rivals and print `SKIP` when missing; Swift is not installed here. Each Grail probe
uses a private `GRAIL_CACHE_DIR` (see D5). The runner exits 1 when any recorded observation
changes, so when a defect is fixed its row has to be edited deliberately. Grail runs only programs
that should be accepted; every program that ought to be rejected is checked with `grail check`
only.

## Results on 0.6.0

| Area | Observation |
|---|---|
| Order (13 programs) | Locals drop in reverse order, interleaved with `defer`s last first. Fields drop in declared order, not literal order. Parameters drop in reverse after the body. Statement temporaries drop at the end, last first. Vectors drop front to back. An overwrite evaluates the right side, then drops the old value. Partial moves drop only the remainder. `return`, `break`, `continue` and loops clean up exactly once. |
| Rust | Same output as Grail on all 9 shared order cases (`rival.rs`). |
| C++ | Members and built-in arrays destroy in **reverse** order. g++ destroys arguments `1 2` (Grail/Rust: `2 1`); the order is implementation-defined. |
| `?` mid-construction | A record literal, argument list or vector literal that fails after building `g(1)` drops it once. `errdefer` runs after `defer` and before older locals: `2 6 5 1`. |
| Temporaries | A `match` scrutinee temporary outlives the arms (`0 1 9`); an `if` condition's does not (`1 0 9`). Rust behaves the same way, and Rust 2024 had to change `if let` and tail-expression temporaries because of it. |
| Traps | No drop, `defer` or `errdefer` runs after a trap (exit 134). A trap inside one element's `drop` stops the vector's cleanup (`0 1 2`, element 3 never dropped). A task that fails inside `lock_with` leaves the mutex **poisoned and released**, not held. |
| Unwinding cost (Rust, 300 drop-heavy functions) | `panic=unwind` emits `.text` 68,864 B and EH tables 24,092 B; `panic=abort` emits 40,542 B and 12,064 B. That is 1.70× the text. Compile time was about 0.30 s vs 0.18 s, measured once and not asserted. |
| Rust dropck | Rejects all 6 D1 analogues (E0505/E0506/E0502). `#[must_use]` warns on 1 of 7 D2 analogues (the bare statement only). |
| Zig | `defer` then `errdefer`, last first (as Grail). A forgotten free compiles and is reported only when the debug allocator runs that path. |

### Defects

**D1: implicit `Drop` is not a use of the loans it holds (memory safety).**
`grail check` accepts all 11 programs below; none is executed.

```grl
struct Watch<a> { s:&a [u8] }
impl<a> Drop for Watch<a> { fn drop(&mut self) { println(self.s[0]); } }
fn main(){ mut v:=u8[]; v.push(42); w:=Watch{s:&v}; v.drop(); }   // accepted; w's drop reads freed v
```

The same hole appears when the owner is moved (`x:=v`), reassigned (`v=u8[]`) or grown
(`v.push(1)`, which may reallocate), and when the borrower sits in a record field, vector, `Some`,
enum payload, `rc::Rc`, a generic identity, or a loop body.

The controls hold. Adding `w.drop();` is rejected (E0016), and so is assigning `w=...` after
`v.drop()`. A borrower without a user `Drop` is correctly accepted, as is the right order
(`w.drop(); v.drop();`). Rust rejects every analogue.

*Likely cause:* `release` in `compiler/native.grl` checks the storage's own loans
(`ownership::cleanup`), but the last use of `w` that ends its loan on `v` never includes `w`'s
implicit destruction. **Should block release, with A1-A3.**

**D2: must-handle bypass (extends A6).**
`t.try_join()` is caught when discarded, left unused, overwritten, or left at a `return` or `?`.
It is missed in `sink(t.try_join())` with `fn sink<T>(x:T){}`, `Box1{v:...}`, `[...]` and
`Some(...)`. `require_handled` (native.grl:53006) tests the exact `.outcome` type at a release
site, so the obligation does not follow the value into records, vectors, `Some` or generic
calls.

**D3: destruction depth.**
Building a 1,000,000-node `enum List { Nil, Cons(Cell) }` works, and so does dropping a
1,000-node list. Dropping the 1,000,000-node list fails at scope exit with `error: stack
overflow` (exit 134, 8 MiB stack; the limit is about 175,000 nodes at 16 MiB). Rust's `Box` list
overflows the same way.

**D4: leaks are either fatal and unnamed, or silent.**
A safe `Arc<Mutex<Node>>` cycle makes the program exit 134 with only `error: runtime abort`. The
documented exit allocation check fires, but nothing names the leak. An `fs::File` that is never closed
leaks its descriptor with no report at all: the probe opens descriptors 3 4 5 6 without
`close`, then reuses 6 6 with it.

**D5: the build store loses an error descriptor (caching, not drop).**
With an empty `GRAIL_CACHE_DIR`, run program A and then program B:

```grl
error Bad { No }
fn may(f:bool)->!u64 { if f { return Bad::No; } return 1; }
fn main(){ println(may(false) ?? 0); }              // A: prints 1
// B: same first two lines, then fn main(){ println(0); println(may(false) ?? 0); }
```

B fails to link: `undefined symbol: .E71900babe4309397`, referenced by `f_main_may`, with
A's temporary path in the message. Running B first and then A fails as well. The shared
`$GRAIL_HOME/cache/build` already hits this. The defect belongs with A3/A8 under identity and
caching.

**D6: stale documentation.**
`book/chapters/concurrency.md` says a mutex locked on a discarded stack "is never unlocked". The
runtime releases it and poisons it, as `lib/sync.grl` says, and the probe confirms that.

## Rivals compared

| | Rust `Drop` | C++ RAII | Swift ARC/`deinit` | Austral | Zig | **Proposed** |
|---|---|---|---|---|---|---|
| When cleanup runs | scope end | scope end | last release; scope end not guaranteed (`withExtendedLifetime`) | explicit only | explicit `defer` | scope end |
| Trap/failure | unwind or abort | unwind; a throwing destructor terminates | trap, no cleanup | abort | panic, no `defer` | trap, no cleanup; runtime registries poison/release |
| Destructor sees dead borrow | rejected (dropck) | allowed (UB) | n/a (refcounted) | n/a | n/a | rejected |
| Forgotten protocol step | silent drop; `must_use` lint | silent | silent | compile error | leak at run time | compile error |
| Fallible cleanup | swallowed in `Drop` | swallowed or terminate | `deinit` can't throw | explicit, checked | explicit, unchecked | explicit, checked |
| Leaks | safe (`forget`, cycles) | yes | cycles | none except abort | yes | safe for affine values, reported; linear values only on abort |

Swift and Austral are argued from their documented semantics, not run. Swift does not guarantee
that a value lives to the end of its scope (`withExtendedLifetime` forces it), and its noncopyable
types with `consume` and `discard self` are affine. Austral has linear and free universes and no
destructors; the model gives it no `defer`.

The **obligation model** in `run.py` is a loop-free IR with exits through `?`, `return` and traps.
It has 17 programs, 9 of which lose an obligation. Its Grail 0.6.0 column is calibrated against
`grail check` on all 12 shared cases. Results:

| Discipline | Lost obligations missed | Valid programs rejected |
|---|---|---|
| Rust `#[must_use]` | 8 | 0 |
| Grail 0.6.0 | 4 | 0 |
| Austral | 0 | 4: `defer`, `errdefer`, unbounded generic identity, `Rc` |
| Proposed | 0 | 2: unbounded generic identity, `Rc` |

The proposal rejects those two on purpose. With 3 resources and 4 fallible steps, a program needs
15 cleanup mentions without `defer` (Austral) and 6 with `errdefer` (proposed). In general that is
k·(m+1) versus 2k.

## Proposal

- **Order (keep).** It is Rust's, and 0.6.0 already implements it. Write it into the
  specification as the observed table above. Overwrite order is right side, then drop the old
  value, then store.
- **Drop check.** If an implicit drop runs glue that reaches a user `drop`, the drop is a use of
  every loan in the type. Glue without a user `drop` uses no loans (this keeps the `Plain` case).
  An `impl<T> Drop` counts as using `T`'s loans. Escaping that, as std containers would need, takes
  a reviewed `unsafe` claim, like Rust's `may_dangle`.
- **Iterative glue.** A self-recursive owned type gets loop glue for a single child and a worklist
  for several children. Only recursive types change.
- **Failure.** Drop and `defer` bodies run only on normal exits: block end, `return`, `break`,
  `continue` and `?`. A trap ends the process, or under containment discards the task's stack.
  Runtime-owned registries handle trap-time release: mutex poison (which exists today), scope task
  registries, and pending I/O (cleanup06). A trap inside `drop` or `defer` is a trap. Drop cannot
  fail, suspend or propagate; fallible cleanup is an explicit consuming call.
- **Temporaries.** Each one ends at its full expression. A condition and a scrutinee end before
  the branch runs, and borrowing from such a temporary past that point is rejected with "name it".
  This is low-evidence; see the falsifiers.
- **`linear` types.** A `struct File: linear {...}` value must be consumed on every normal path.
  It can be passed by value, returned, destructured by `match`, or consumed in `defer` or
  `errdefer`. Linearity propagates structurally through records, enums, vectors, options and
  closures (a closure that captures one is linear and `FnOnce`). Type parameters are droppable by
  default, and `<T: any>` admits linear arguments by checking the body as if `T` were linear.
  `Rc`, `Arc`, `Mutex`, channels and `dyn` payloads require droppable `T`, so a linear value is
  lost only on abort. A linear type cannot also implement `Drop`; its `drop` would be dead code.
  Built-in instances are `Result` (explicit `ignore()`) and task outcomes (`ignore_failure()`).
- **Leaks.** The exit report says "N allocations live at exit", plus whether any failure was
  contained, and is never a bare `runtime abort`. There is no `forget`: unsafe `ptr.write` is the
  only way to hide a value.

**Cost.**

- *Runtime:* none for the checks. Recursive types get a loop instead of recursion. The design
  keeps the no-unwind saving, which was 1.70× text in Rust.
- *Compile time:* one structural classification bit per type, like the existing
  transferable/shareable walk, and one test at release sites. `require_handled` already hooks
  every implicit drop. Drop check extends an existing last-use interval; it is not a new analysis.
- *Annotation:* none for affine code. Linear types need one consuming call plus `errdefer` per
  value, and std generics that should hold linear values need `T: any`.
- *Checker complexity:* a type flag, one bound, and one rule at release sites, instead of today's
  special case for the exact outcome type.

## Interactions with other tracks

- **Concurrency.** `Thread`/`Job` handles that join on drop make destructors block. Trap
  containment leaks owners but poisons locks. Linear `try_join` outcomes replace the special case.
  A linear payload sent to a task must be consumed there.
- **Async.** Drop cannot suspend. A pending operation's buffer lifetime belongs to the scope
  registry, never to a handle's drop (cleanup06, resources15). Linearity checks the protocol;
  memory safety must not depend on it.
- **FFI.** A foreign `handle` with a release function should be `linear`. Raw pointers drop
  nothing, and `p.read()` duplicates an obligation, so the burden is on unsafe code.
- **Closures.** Capturing a linear value makes the closure linear and callable once.
- **Generics.** `T: any` is checked once in the generic body, not after monomorphization.
- **Memory model and allocation.** Worklist glue may allocate; allocation failure already
  aborts. `Arena<T>` of linear `T` must be linear itself, or `T` must be droppable. The exit
  allocation check is the leak oracle.
- **Effects.** Glue's cleanup effects stay in the callable `D` bound adopted in wave 1. Fallible
  or blocking cleanup moves into explicit calls, which shrinks `D`.

## Falsifiers

- The simple drop-check rule rejects common valid code, for example `Rc<&T>` kept alive past its
  owner. Then an audited `may_dangle`-style escape is needed earlier than planned.
- After linear `Result` lands, most std generic functions need `T: any`. Then flip the default to
  Austral's "any unless declared droppable".
- Grail's own unwinding cost, measured rather than Rust's worst-case fixture, is under 10%. Then
  per-task unwinding deserves another look. So does a real need for recovering from traps inside
  one task, such as request isolation.
- Iterative glue measurably slows shallow destruction.
- The repo corpus borrows from `match` scrutinee temporaries across arms. Then the temporary rule
  needs a measured exception, or should be dropped.

## Limits

- One Linux x86-64 machine and one compiler build; release (`--release`) builds were not probed
  for D3 or D4.
- Unsound programs were only type-checked, never run, so D1 rests on acceptance plus the drop
  body's read.
- Swift and Austral were not executed. The model is a 17-program loop-free IR, not a proof; its
  "proposed" column is the rule it defines, and the evidence is the comparison with the other
  columns plus the calibration against the compiler.
- The unwinding cost is one rustc/LLVM fixture, and Grail's native backend may differ.
- File-descriptor numbering assumes the runner inherits only descriptors 0-2.
