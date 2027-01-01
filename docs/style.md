# Grail style

How to write Grail that reads well and stays correct on the way to 1.0. For exact syntax and
semantics see the [Language Reference](reference.md), and for compatibility guarantees and standard
library tiers see [Stability & Compatibility](stability.md). The language is defined by the
[foundations plan](design/foundations-plan.md); where this guide and the plan disagree, the plan
wins and this guide has a bug.

Rules marked **Live** describe `main`, not necessarily the latest release. New code follows
them, and code you touch moves to them. The modules the compiler itself links (`lib/core`,
`lib/iter`, `lib/bytes`, `lib/xxhash`) are compiled by the bootstrap seed, so they adopt a new
syntax rule only after a reseed.

## Principles

1. **Say it once.** No final `return`, no lifetime the compiler infers, no type it can see, no
   comment that repeats the code.
2. **Make costs and failures visible.** Allocation (`Box::new(v)`, `with_capacity`, `f"..."` values; note `println(f"...")` streams literals and integers/bools/chars/`&str` without allocating), boxing
   (`Box<dyn>`), copies (`.clone()`, `.to_vec()`), wrapping (`wrap_add`), traps (`expect("why")`) and
   unchecked code (`unsafe`) are written where they happen.
3. **Let the checker carry invariants.** Private fields, refinements (`requires i < v.len()`), typed
   errors and effect claims are cheaper than comments that ask the reader to be careful.
4. **Concise, not cryptic.** Name a constant instead of writing `58`; split a function before it
   needs a map.
5. **Layout is the formatter's job.** Run `grail fmt` on what you touch. 100 columns, 4 spaces.
6. **One default per intent.** Prefer the spelling that shows the contract with the least noise.
   Similar-looking operations with different ownership, failure or cost are not synonyms.
7. **Measure both speeds.** Check build time and run time separately; a spelling change should
   not add work on the hot path. See the [decision record](design/simplification.md).

When a postfix chain does not fit in 100 columns, `grail fmt` keeps the head on the first line and
puts one `.step` per indented line. A `??` fallback moves to its own line too, and a comment between
steps stays with its step while the rest of the chain keeps that continuation indent. A chain that
fits stays on one line.

```grl
// Before
media_type := incoming_request.header_text("content-type").split(";").first().trim().to_lower().as_str();
port := config.primary_endpoint().port_number().checked_u16() ?? default_connection_port_when_missing;

// After
media_type := incoming_request
    .header_text("content-type")
    .split(";")
    .first()
    .trim()
    .to_lower()
    .as_str();
port := config.primary_endpoint().port_number().checked_u16()
    ?? default_connection_port_when_missing;
```

## Naming

| Kind | Style | Example |
|---|---|---|
| module and file | short lowercase word | `hashmap`, `utf8`, `fs` |
| type, interface, variant, error type | `UpperCamel` | `Pool`, `Shape`, `.NotFound`, `ParseError` |
| function, method, field, local | `snake_case` | `push_within`, `char_count` |
| constant, static | `SCREAMING_SNAKE` | `MAX_FRAME`, `EMPTY` |
| type parameter | one capital | `T`, `K`, `V`, `E`, `F` for a callable |
| lifetime (only when needed) | one lowercase letter | `a`, `b` |

- Don't repeat the module: `hash::fnv1a64`, `arena::Pool`, not `hash::hash_fnv1a64` or
  `arena::ArenaPool`.
- Conversions follow Rust: `as_x` borrows for free, `to_x` allocates or computes, `into_x` consumes,
  `from_x` constructs. Casts are the checked methods `x.u32()`; truncation is `x.wrap_u32()`.
- A fallible twin of an infallible operation is `try_x` (`reserve`, `try_reserve`). Predicates are
  questions: `is_empty`, `contains`, `starts_with`.

## Modules, visibility and exports

**Live.** Every item, field, import and `const` is private to its module. Mark
`pub` only what other modules call, `pub(package)` what only this package calls. A package lists what
other packages may use in the manifest's `[exports]` table.

**Live.** A `pub struct` does not open its fields. Keep fields private whenever the type has an
invariant, and expose constructors and accessors; make a field `pub` only on plain data with none.

```grl
// Before: any caller can break `bytes.len() <= limit`.
pub struct Buffer {
    pub bytes: []u8,
    pub limit: u64
}

// After
pub struct Buffer {
    bytes: []u8,
    limit: u64
}

impl Buffer {
    pub fn new(limit: u64) -> Buffer {
        Buffer { bytes: []u8::with_capacity(limit), limit }
    }

    pub fn len(&self) -> u64 {
        self.bytes.len()
    }
}
```

**Live.** A declared module writes its own `use` lines. Qualify (`fs::read`) rather than import
members, unless a name is used often enough that the prefix is noise (`use order::Ord;`). One name
has one meaning per file (E6109).

**Live.** Return `ParseError!u64` or `(IoError | ParseError)!Config` when callers decide
what to do for each failure. Use `!Config` when callers only need to report or propagate it.
Both signatures are stable contracts, whether private or public.

**Live.** An implementation of an interface for a type lives in the package of the
interface or of the type, and there is one.

## Functions and control flow

**Live.** A body's final value is a tail expression. `return` is for early exits; a unit function
does not end in `return;`. Both spellings compile to the same code.

```grl
// Before
pub fn len<a>(&a self) -> u64 {
    if self.end < self.start {
        return 0;
    }
    return self.end - self.start;
}

// After
pub fn len(&self) -> u64 {
    if self.end < self.start {
        return 0;
    }
    self.end - self.start
}
```

Keep guard clauses as early returns: they keep the main path flat, and the prover can use the
failed condition as a fact for the rest of the block, which removes checks after it.

- **Live.** `if`, `match` and `loop` (with `break value`) are expressions. Bind their result instead
  of assigning a `mut` in each branch.
- **Live.** Propagate with `?`. For one fallback write `x := opt ?? fallback` (including
  `?? continue` or `?? return 0`). Use `Pat := expr else { ... };` for a richer pattern or a recovery block.
- **Live.** Put `?` outside the group for an optional reference `(&T)?`, optional box `(Box<T>)?`
  or nested optional `(T?)?`. `&(T?)` borrows an optional. `&x?` in an expression borrows
  the successful value after propagation.
- **Live.** Elide lifetimes when there is one input reference or a `&self`:
  `fn first(&self) -> (&u8)?`. Name them only when the result borrows from one of several inputs, or a
  record holds a borrow.
- **Live.** Field init shorthand (`Span { start, end }`), compound assignment (`n += 1`),
  `for i, x in &v` for an index with its element, `for i in n` for `0..n`.
- **Live.** Named arguments where positional ones would be ambiguous (`rect(1, height: 2, width:
  5)`), parameter defaults instead of option records.
- **Live.** A helper used by one function is a local `fn` inside it; it may capture.
- **Live.** An operation whose first argument is the subject is a method on the subject so it
  chains: `data.data_addr()`, `data.sha256_digest()`, `data.sha256_hex_digest()`,
  `data.hash64(seed)`, `vec.decode_utf8()`. Constructors and validators stay free
  (`strings::validate`, `utf8::from_bytes`, `sha256::hex` for formatting bytes), and
  `hash::hash(value, seed0, seed1)` stays free because `value.hash(&mut hasher)` is the `Hash`
  interface method already.
- **Live.** Ranges are the postfix/composable spelling of counted sequences: `for i in a..b`,
  `(a..b).map(...)`, `a..=b` inclusive, and range patterns (`0..=9`). `iter::upto` and
  `iter::upto_inclusive` are legacy aliases kept for code that passes the iterator by name.

## Errors and results

- **Live.** Failures are ordinary values. Propagate with `?`, default with `??`, and `match`
  when each failure needs its own handling.
- **Live.** `?` and `??` choose by the value's tag, so they work only on `T?` and results. A plain
  union or a custom enum is taken apart with `match`.
- **Live.** Keep typed failures while callers can recover. Add `.context("reading config")?`
  at the reporting boundary. Use `opt.ok_or(MissingKey)?` to keep absence typed.
- **Live.** Derive `Error` for a printable failure. Provide `show(&self) -> string` or implement
  `errs::Error` by hand when a type or variant name is not enough. Keep any context the caller
  needs on the concrete error.
- **Live.** Library code returns recoverable failures; it does not trap on input it was handed.
  Traps are for broken invariants.
- **Live.** `errdefer` undoes partial work only on an error exit; `defer` runs on ordinary scope exits, including
  error returns. Neither unwinds a trap. Use `Drop` for routine destruction and `linear` when
  the caller must explicitly resolve the resource.

```grl
struct ParseError {
    line: u64,
    message: string
}

fn digit(b: u8, line: u64) -> ParseError!u64 {
    if (b < b'0') || (b > b'9') {
        return Err(ParseError { line, message: f"not a digit: {b}" });
    }
    (b - b'0').u64()
}

fn parse(text: &str, line: u64) -> ParseError!u64 {
    mut n := 0;
    for b in text.bytes() {
        n = n * 10 + digit(b, line)?;
    }
    n
}
```

**Live.** `x.expect("reason")` is the one extraction that fails the task, on `T?`, `E!T`, `!T` and
task outcomes; the reason states the invariant and is evaluated only on failure. There is no postfix
`!` and no `unwrap()`.

**Live.** A result must be handled on every normal exit (E6200): propagated, matched, returned,
extracted with `expect`, or discarded by name with `.ignore()`, including inside a tuple, record,
vector, closure or unjoined task handle. A generic parameter admits a result only when declared
`$linear T` (E6201).

```grl
// Before
v := queue.pop().expect("pop failed"); // which invariant?
fs::remove_file(path);                 // E6200: the result is dropped
// After
v := queue.pop().expect("the loop runs only while the queue is non-empty");
fs::remove_file(path).ignore(); // a stale file is harmless here
```

Prefer `x?` or `x ?? return ...` to testing `is_none()` and then extracting. Use `.ignore()` only
where dropping the failure is the decision, and say why when it is not obvious.

**Live.** A task's waits answer `time::WaitError!T` (`Cancelled`, `TimedOut`), distinct from end of
file, and never end the task: hand the answer up with `?` and let the task return. Cleanup that
must still wait goes in `task::shield(ms, f)`.

## Ownership, borrows and places

- **Live.** Take the weakest access that works: `&T` to read, `&mut T` to change, `T` only to
  consume or store. Take `&[T]` (never `&[]T`, which is rejected) when any contiguous run will do, `&str` for text
  and `&[u8]` for bytes.
- **Live.** Copies are spelled: `.clone()` duplicates owned values (`Self -> Self`), `.to_vec()` copies a slice into a vector, and `.to_string()` copies `&str` into a `string`.
  Restructure rather than clone to satisfy the borrow checker. `$derive(Clone)` deep-copies records
  holding vectors, strings, options and maps.
- **Live.** A loan ends on every path that cannot reach its holder again, so the owner is usable on
  the other branch: `if Some(v) := map.get_mut(&k) { return v; }` may be followed by an insert.
- **Live.** Bind a reference to a place you use repeatedly (`slot := &self.slots[i];`) instead of
  indexing again.
- **Live.** Give record fields declared defaults (`height: u32 = 0`) rather than repeating zeros at
  every construction site; `Config { width: 1920, .. }` fills only declared defaults.
- **Live.** `mem::replace(&mut x, v)`, `mem::take(&mut x)` for an empty replacement, `opt.take()` and `mem::swap(&mut a, &mut b)` instead of hand-written
  swaps. Don't call `.drop()` except to end a borrow or release a resource early.
- **Live.** Use `$copy` on value structs, ordinary enums and distinct types meant for repeated by-value use. Otherwise they move. Primitives and numeric enums copy automatically; tuples, options and fixed arrays copy if their components do. Shared loans survive copying.
- **Live.** A projection `a[i].f[j]` reads through the element: indices are checked once and only
  the value read is copied, so `data[b].gets[j]` loads one word, not the whole record. An index or
  slice bound that writes, moves or drops what it indexes is a borrow conflict (`v[f(&mut v)]`):
  bind the index first (read-only bounds like `v[v.len() - 1]` and `&mut buf[..buf.len()]` are fine;
  for a self-reading bound on a mutably borrowed field path like `&mut s.buf[..s.buf.len()]`, bind
  the bound first). A part of an element that owns storage moves only with `.clone()`.
- **Live.** A type whose values must not be dropped silently (a ticket, a transaction, `fs::File`)
  is declared `$linear struct T { .. }`: every normal path passes it on, returns it or takes it
  apart (E6202). It cannot implement `Drop`, and a generic parameter admits it only as `$linear T`.
- **Live.** OS handles are linear: `process::Child` is reaped with `wait(self)`, and sockets, TCP
  and TLS streams end with `close(self)`, which consumes the handle and reports. Write
  `stream.close()?`, or `stream.close().ignore()` on an error path where a failed close changes
  nothing. Close a vector of handles with a consuming `for` loop.
- **Live.** When the final operation consumes a resource and can fail, end the `errdefer`
  scope before it. In the following example, a write failure is the primary error. Once the
  write succeeds, closing the file is the only remaining operation that can fail.

```grl
fn write_once(file: fs::File, data: &[u8]) -> fs::Error!() {
    mut f := file;
    {
        errdefer f.close().ignore();
        f.write(data)?;
    }
    f.close()
}
```

- **Live.** Values are destroyed in Rust's order: locals in reverse (interleaved with `defer`s),
  fields and closure captures in declaration order, vectors front to back. A trap runs no cleanup.

## Closures

- **Live.** Write `|x| expr` for one expression and `|x| { ... }` for statements. A closure that
  needs a name becomes a local `fn`; one that other functions need moves to the top level unchanged
  except for its captures, which become parameters.
- **Live.** A callback parameter takes a bound (`F: Fn(u64) -> u64`) on hot paths: each call site is
  specialized and the call is direct. An erased `Fn(..)` parameter is for cold code where one body is
  worth more than speed; `fn(..)` is for C callbacks and tables of functions.
- **Live.** State capture bounds only where they matter: `Fn<Send>` to cross a thread,
  `Fn<Share>` for concurrent calls, `Fn<Owned>` to store the closure.
- **Live.** A callback parameter is called directly, an `FnMut` one too: no `mut call := f;`.

```grl
fn sum_by<F: Fn(u64) -> u64>(xs: &[u64], f: F) -> u64 {
    mut total := 0;
    for x in xs {
        total += f(x.*);
    }
    total
}

fn count_where<F: FnMut(u64) -> bool>(xs: &[u64], pred: F) -> u64 {
    mut n := 0;
    for x in xs {
        if pred(x.*) {
            n += 1;
        }
    }
    n
}
```

**Live.** A closure borrows what it captures - shared for reads, exclusive when it writes - and its
loans end at its last use, so a synchronous callback needs no annotation. A closure that outlives
its captures (returned, stored, sent to a thread or a job) says so with a capture list naming what
it copies or moves: `[copy n, move job] |x| ...`; what the list leaves out is still borrowed, and the
compiler's help line spells the list.

**Live.** A closure is `Fn`, `FnMut` or `FnOnce` by how it uses its environment: one that gives a
captured value away (`[move job] || job`) is `FnOnce` and runs once. Take `F: FnOnce() -> R` for a
callback called at most once; it accepts every closure. A borrow in a capture list can name a field
path (`[&v.a]`), leaving the rest of the record usable.

**Live.** Callback parameters are lent for the call (not retained past it): call `f(...)`
repeatedly (`Fn`/`FnMut`), or pass `f` by value once. Passing a closure binding by value moves that
binding; for recursive helpers that both call and forward the same callback, take `&mut FnMut(..)`
or `&Fn(..)` and pass `&mut visit` / `&visit`. A function
that returns or stores a generic callback keeps `F: Fn(..)` directly (borrow checking tracks capture
loans through the return type). Storing or returning an erased closure boxes it explicitly
(`Box<Fn<Owned>(..)>` / `Box<Fn<s>(..)>`, built with `Box::new(...)`). Invocation effects use prefix `$`; remaining callable properties are written
in canonical order -- ownership/lifetime (`Owned` or `s`), capabilities (`Send`, `Share`, `thread_affine`),
then `drop($...)` -- and `grail fmt` normalises any
other order.

## Generics and `dyn`

- **Live.** Default to generics. Every instantiation is specialized; there is no hidden boxing or
  dictionary. Don't make a function generic for a single type.
- **Live.** Use an interface object when the set of types is open at run time (plugins, mixed
  lists) or one shared body matters more than speed. Borrow it (`&dyn Shape`, `&mut dyn Shape`:
  no allocation) unless you must own it; an owned object is `Box<dyn Shape>`, built with `Box::new(value)` where
  the allocation is visible.
- **Live.** Use `-> some Interface` on functions and inherent methods when returning a complex
  concrete type (such as an iterator adapter chain) whose exact name callers do not need, keeping
  static dispatch and zero allocation. Switch to `Box<dyn Interface>` only when branches return
  different concrete types or when storing heterogeneous values in fields or containers.
- **Live.** Keep bounds to what the body uses (`T: Copy`, `T: ops::Num`, etc.). Derive built-in
  field-walking impls (`$derive(Eq, Ord, Hash, Clone, Debug)`) and all-default user interfaces
  (`$derive(codec::Wire)`) instead of hand-writing boilerplate.

```grl
fn total_area<T: Shape>(shapes: &[T]) -> u64 {
    mut total := 0;
    for s in shapes {
        total += s.area();
    }
    total
}

fn area_of(s: &dyn Shape) -> u64 {
    s.area()
}

mut boxed := []Box<dyn Shape>();
boxed.push(Box::new(Square { side: 4 })); // the one allocation, visible
```

## Effects

- **Live.** `$no_alloc`, `$no_panic` and `$no_block` state what a function never does, and the
  compiler proves it through everything it calls. Claim them where a caller relies on the
  property: audio and frame callbacks, code under a lock, allocation-free leaves of the library.
  Each claim is published in the interface, so don't add one nobody needs.
- **Live.** `$deterministic` goes on the boundary of a replayable state transition, not on every
  helper. Pass time and randomness in as values.
- **Live.** `$no_panic` arithmetic either can't overflow from facts the prover has, or wraps
  explicitly.
- **Live.** Put `$no_alloc` / `$no_panic` / `$no_block` / `$no_suspend` promises directly on
  interface methods (or abstract over them with `<$E>`) so generic and `dyn` callers can rely on
  the contract without duplicating methods.
- **Live.** Suspension is an inferred effect, and `$no_suspend` is checked through calls and imports.
  A thread-affine handle must not be live across a possible suspension (E6139).
- **Live.** Dropping a callback is charged separately from calling it: a captured
  value whose destructor allocates violates `$no_alloc` even if the closure is never called.
- **Live.** Inside `$deterministic` code, observe float bits with `canonical_bits()` (or
  `canonicalize_nan()` first), not `to_bits()`: arithmetic NaN payloads are unspecified.

## Concurrency

- **Live.** Structured first. `pool::join`, `par_map`, `par_chunks_mut`, `pool::range` and
  `pool::reduce` join every worker before they return, so workers may borrow from the caller.
  Splits depend on length and grain only, so results don't depend on the core count.
- **Live.** `thread::spawn` is for a dedicated OS thread; tasks always run on the green scheduler.
- **Live.** Share through `Mutex<T>` (`use sync;`, then `m.lock(|v| ...)`), `RwLock<T>` (`read`/`write`),
  `Atomic<T>` and `rc::Arc<T>`. The bounds are `Send` (may move to another thread), `Share` (may be
  used from several at once) and `Owned` (holds no borrow).
- **Live.** A lock callback cannot block: no other lock, join, park or sleep inside `lock`,
  `read`, `write` or `sync::lock_pair`. Take two locks together with `sync::lock_pair`.
- **Live.** Atomics are sequentially consistent by default. A weaker order is spelled and justified
  in a comment.
- **Live.** Atomic `fetch_add` and `fetch_sub` are checked: they return `Some(previous)`, or `None`
  without storing on overflow. A modular counter says so with `fetch_wrap_add`/`fetch_wrap_sub`.
- **Live.** Cancellation lives in task scopes: `scope.cancel()`, and `task::cancelled()` or
  `task::check()?` inside; no token parameters. Cancellation is answered at waits.
- **Live.** A function that must not suspend says `$no_suspend`; a thread-affine handle cannot be
  live across a suspension (E6139).
- **Live.** Deadlines belong to scopes: put a timeout around code with `task_scope(body,
  ms)`; a nested scope keeps the earlier deadline.
- **Live.** A shared slice crossing threads needs `Share` elements, not just
  `Send`.

## Allocation and capacity

- **Live.** Reserve when you know the size: `[]T::with_capacity(n)`, `v.reserve(n)`. Use
  `v.try_reserve(n)` when running out is a result the caller handles, and `v.push_within(x)` to
  append only within the current capacity.
- **Live.** Reuse buffers in loops (`clear()` keeps capacity) and write into an existing buffer
  (`out.write_fmt(f"{a}:{b};")`) instead of building and appending a temporary string.
- **Live.** String and byte literals are static: `s := "x"` is a `&static str` and allocates
  nothing. A literal becomes an owned `string` only where the declared type asks for one (`string`
  annotation, parameter, return or element type). Write `mut s := "x".to_string()` when you will
  append to it; a `&str` passes where a byte view (`&[u8]`) is wanted.
- **Live.** Graphs and entity tables use `arena::Pool<T>` with its checked `Id<T>`, not raw indices
  or webs of `Rc`. Drop-free scratch data uses `bump::Region`. (`Arena` and `Bump` are gone.)
- **Live.** Running out of the default heap is fatal and reported by name; running out of a fixed
  capacity is a result.
- **Live.** `mem::FixedVec<T, N>` holds up to `N` values inline, for small known bounds: `push`
  answers `vecs::Full<T>!()` with the value when it is full. `mem::FixedString<N>` is the same for
  text. Both work in `$no_alloc` code.

## Unsafe and FFI

- **Live.** Keep `unsafe` blocks small, around the unchecked step, with a `//` comment stating why
  its preconditions hold. Wrap each unsafe operation in a safe function that checks what it can.
- **Live.** Declare `unsafe fn` when the caller must uphold something the checker can't see, and
  say what in the comment above it.
- **Live.** `unsafe struct T: Send, Share` claims thread safety for foreign state; it
  needs the same audit comment.
- **Live.** Direct foreign calls (`extern "C" fn`) are `unsafe` by default unless the declaration
  carries a sound `$safe` promise valid for every possible input; calls through C function pointers
  (`extern "C" fn(...)`) are always `unsafe`.
- **Live.** Unchecked operations need an `unsafe` block even inside an `unsafe fn`: the declaration
  only obliges callers.
- **Live.** A pointer keeps the provenance of the reference it came from. An address becomes a
  pointer only through `from_exposed<T>(addr)` after `p.expose()`, or `p.with_addr(addr)`, which
  keeps `p`'s provenance. `p.*`, `p.read()` and `p.write(v)` need natural alignment; say
  `read_unaligned`/`write_unaligned`, `read_volatile`/`write_volatile` (or `mem::device<T>(addr)` for
  a register) and `alloc_uninit(T, n)` where you mean them.
- **Live.** Verify FFI and host-I/O programs with native builds and tests (`grail build` /
  `grail test`). For pure Grail `unsafe` pointer/slice algorithms that do not perform host
  filesystem I/O or `extern "C"` calls, the checking interpreter (`grail run --check` /
  `grail test --check`) optionally checks use after free, double free, out-of-bounds, and aliasing
  violations in memory (host filesystem I/O and foreign calls are deliberately outside its
  in-memory subset and exit 98).
- **Live.** For small C surfaces (a handful of functions and structs), write typed `extern "C"`
  declarations directly (see `docs/ffi.md`); for larger system or vendor headers, generate bindings
  with `grail bindgen` and check them against the target C compiler.

## Numbers

- **Live.** `u64` counts sizes, indices and bytes. Sized integers are for wire formats, packed
  storage and C. There is no `usize`.
- **Live.** Integer arithmetic and narrowing are checked in every build profile, release and SIMD
  included; there is no global wrapping mode. When wrapping is the meaning (hashes, checksums, random
  generators), spell it: `wrap_add`, `wrap_mul`, `wrap_u32()`, `wrap_sum` on SIMD lanes,
  `sat_trunc_i32` for saturating float-to-integer lanes.

```grl
// Before: traps on the first overflow.
h = (h ^ b.u32()) * 16777619;
// After
h = (h ^ b.u32()).wrap_mul(16777619);
```

- **Live.** Name constants instead of writing magic numbers, and write bytes as byte literals:
  `out.push(b':')`, not `out.push(58)`. The limits are built in: `u64::MAX`, `i64::MIN`, `u32::BITS`;
  expressions over constants (`NANOS_PER_MS - 1`) fold at compile time. Pick the base that shows
  the meaning: hex for bit layouts (`0xFFFF`), octal for modes (`0o755`), `_` to group digits.
- **Live.** Overflow-checked parsing uses `checked_mul`/`checked_add` with `?`:
  `value = value.checked_mul(10)?.checked_add(digit)?;` is built in and cheaper than a hand guard.
- **Live.** Float results are strict IEEE and reproducible; there is no fast-math switch.
- **Live.** Fused multiply-add is the explicit `x.mul_add(y, z)`, rounded once on every target;
  reductions name their tree shape (`math::dot_tree32`, `dot_tree32_fma`); `round_ties_even` rounds
  halves to even.

## Text and bytes

- **Live.** Text is `&str` (borrowed) and `string` (owned); bytes are `&[u8]` and `[]u8`. Take
  `&str` for text and `&[u8]` for bytes. Validate bytes once where they enter the program.
- **Live.** `"..."` is a static `&str`, `b"..."` a static `&[u8]`, `f"..."` an owned `string`.
- **Live.** Text has byte lengths and byte offsets, never an integer character index; walk
  characters with `chars()` or `char_indices()`.
- **Live.** `s[a..b]` on `&str` or `string` is a `&str` that stops the program unless both ends are
  character boundaries; there is no `s[i]` on text. Bytes go through the byte view:
  `s.bytes()[i]`, `s.bytes()[a..b]`, and `s.bytes() == other` compares them whole.
- **Live.** Source files are valid UTF-8 (E6106); escapes still spell any byte. `string` is the
  single owned text type (`&str` its borrowed view); external bytes cross into text through the
  checked gates `utf8::from_bytes` (`Error!string`), `strings::validate` (`Utf8Error!(&str)`) or
  `bytes.decode_utf8()`. `utf8::slice_chars` checks character boundaries
  with an error instead of trapping.
- **Live.** `s.get(a..b)` is the non-trapping slice (an option). Bytes become text once, at
  `strings::validate(bytes)` (a `&str`, no copy) or `vec.decode_utf8()` (a `string`, same
  storage); both report `Utf8Error { valid_up_to, error_len }`.
- **Live.** Formatting always uses f-strings (`f"..."`); positional format arguments (`println("{}", x)`,
  `out.write_fmt("{}", b)`) were removed. Write `println(f"LISTEN {port}")` and `out.write_fmt(f"{body}")`.
  Bytes never go into text under a plain `{b}`: write `{b:?}` (escaped), `{b:x}` (hex), or
  `{b.to_text_lossy()}`. `println` and `print` are text-only (`&str`, `string`, or `f"..."`);
  `out.write_fmt(f"{bytes}")` on a `[]u8` target (or a raw byte sink like `io::Write` / `fs::File` /
  `socket::Stream`) writes raw bytes directly.
- **Live.** `s += t` appends text to an owned `string` (the same as `s.append(t)`).
- **Live.** Library functions take `&str` where the data is text (split/find/join on text, JSON
  keys, environment variable names) and `&[u8]` where it is bytes or an OS path; a `&str` passes
  for a `&[u8]` parameter, never the reverse.

## Patterns

- **Live.** Matches are exhaustive. On an enum you own, list the variants rather than `_`, so a new
  variant is a compile error at every match. `_` is for numbers, text and `$non_exhaustive` enums
  from other packages.
- **Live.** A public enum is closed: other packages match it exhaustively too, so a new variant
  breaks them. Declare `$non_exhaustive pub enum` when it is meant to grow; other packages then
  need a `_` arm, even inside nested patterns, and its own package still lists every variant.
- **Live.** The same pattern grammar works everywhere (`match`, `match (a, b)`, `if Pat :=`,
  `while Pat :=`, `Pat := expr else`, `for Pat in`, `:=`, and irrefutable parameters). Patterns
  nest arbitrarily (`Some((key, value))`, `.Parsed(.Int(1..=9))`, `.Click { x: 0, y }`,
  `[first, ..rest]`, `..0` / `10..`, `Some(n) as whole`, `{ x, y }`). An or-pattern binds a name
  that every alternative binds at one type (`.Add(n) | .Sub(n) => n`, or swapped positions
  `.Left(s, n) | .Right(n, s) => ...`).
- **Live.** Write `.Variant` (or `Enum::Variant`) in patterns — a bare name binds a variable
  (only `Some`, `None`, `Ok`, `Err` stay bare). Write arm bodies as expressions (`Some(v) => v,`)
  or unbraced `return`/`break`/`continue`/`assert(...)` (`None => return 0`, `Err(_) => assert(false)`);
  use braces for other statements. Join alternatives (`.A | .B =>`) and use ranges (`0..=9 =>`, `10.. =>`).
- **Live.** `if Pat :=` for one interesting case, `Pat := expr else` for an unpacking guard, `while Pat :=`
  to drain, `match` for two cases or more. `match &x` inspects without moving. A missed `if Pat :=` or
  `Pat := expr else` leaves its value with its owner, so the `else` branch may still use or return it.
- **Live.** Chain tests instead of nesting them: `if Some(v) := map.get(&k) && v.ready && Some(job) := v.next() { .. }`. Start the chain with the first `Pat := expr` before any `&&` boolean guard (or nest `if cond { if Pat := expr { .. } }` when the guard must run first). Each match commits left to right and its bindings reach the rest of
  the chain and the body.
- **Live.** A name in a pattern binds; it does not compare with a constant of that name. Match a
  constant's value with a literal or an `if` (`if code == DIR { .. }`).
- **Live.** Match results (`E!T`, `!T`) with `Ok(v)` and `Err(e)` (or `Err(e: E1)` for
  multi-error unions `(E1 | E2)!T`). Plain structural unions (`T | U`) match by member type
  (`name: Type => ...`). Parentheses bind tuple/enum payloads, as in `Some(v)` or `.Pair(a, b)`,
  and braces bind struct/struct-variant fields, as in `.Move { x, y }`.

```grl
// Before
match self {
    Some(v) => { return true; },
    None => { return false; }
}

// After
match self {
    Some(_) => true,
    None => false,
}
```

- **Live.** Guarded arms never count toward exhaustiveness; end with an unguarded arm.
- **Live.** `?`, `??` and `expect` select by tag and refuse plain unions and custom enums, even with
  two variants: take those apart with `match`.
- **Live.** A match takes nothing up front: the arm that is chosen, after its guard, consumes the
  value, and parts it does not bind drop at the arm's end. `_` leaves the value with its owner, so
  it cannot stand for a failure or a linear value (E6200/E6202): name that arm
  (`Err(e) => ..` or `Err(e: io::Error) => ..`).
- **Live.** Through a reference there are no binding keywords. `match &mut x` (and `if Pat :=`, `Pat := expr else`, `while Pat :=` on `&mut x`) borrows every payload exclusively, a number too, so
  `match &mut shape { .Circle(c) => c.r = 2.0, .. }` and `if Some(n) := &mut count { n.* += 1; }`
  update in place. `match &x` copies a plain-value payload (number, `bool`, `char`, typed enum, raw
  pointer) and borrows every other payload shared. A record pattern's fields follow the same rule.
  Match by value to move a payload out.

## Comments and documentation

- **Live.** `grail doc` reads the `//` block directly above a declaration. Document every `pub` item
  in a sentence or two: what it does, what it returns on failure, and any cost a caller would not
  guess (allocates, blocks, traps).
- Comments say why, not what. No commented-out code, and no history ("now", "used to", "new"):
  that belongs in the commit message.
- Keep comments true: a comment that disagrees with the code is a bug.
- `// ---- section ----` banners only in long modules.

## Tests

- **Live.** Every bug fix lands with a regression test that fails without the fix: a case in
  `tests/native-cases.json` (`stdout`, `signal`, an expected diagnostic, or `asmAbsent`), or a program
  under `tests/`. A rejection test names the diagnostic code.
- **Live.** Book examples are programs: `bun tools/book.mjs check` builds, runs and compares them.
- **Live.** `property::property(name, seed, trials, generate, check)` for generated inputs; a
  passing sample is evidence, not proof.
- **Live.** Concurrent task code is tested on the seeded deterministic scheduler with virtual time
  (`GRAIL_TEST_SCHED_SEED`; `_STEPS`, `_TRACE` and `_REPLAY` bound, record and replay a schedule),
  not with sleeps and retries ([testing](testing.md#deterministic-task-schedules)).
- One behavior per case, named for what it checks (`guard-return-fact-drops-check`).
