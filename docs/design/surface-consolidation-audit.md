# Surface consolidation audit: duplicate roles, removals, syntax

Status: **audit and proposal, no implementation**. Base commit `1ad9e02e6` (2026-12-18).
Method: read `docs/reference.md`, scanned `compiler/*.grl`, `lib/*.grl`, `tests/` and
`docs/design/*.md`; every entry below names its evidence. Counts are `rg` counts over the
tree, not estimates.

The goal is not "be Rust" and not "be short". It is: **one mechanism per job, one spelling per
mechanism, one glyph per role where a word is not clearer** — and keep every capability that
gives Grail programs Rust cannot express (checked effects, authority through `main`, must-handle
results, trap containment, visible allocation, structured tasks).

## 0. Summary

| Class | Count | Examples |
| --- | --- | --- |
| Same job, two spellings (merge) | 9 | `where` vs `requires`; `@` in five roles; eager vs lazy combinators; `[u8]` vs `str` methods; `Iter` inherent vs `Iterator` defaults; callable property lists |
| Same job, two mechanisms (choose one) | 4 | `string` vs `utf8::Utf8String`; `net` vs `socket`; `math` vs `math_glibc` public surface; `Default` three ways |
| Removable outright, no loss | 8 | `usize`/`isize`; `Iter<T>` inherent block; `nonblocking` word; `par_chunks_mut_at`; `@-forms` replaced by `comptime`/`const`; runtime `where` predicates |
| **Must keep** (expressiveness anchors) | 12 | see §5 |

## 1. Same job, two or more mechanisms

### D1. `Iter<T>` inherent methods duplicate `Iterator` default methods — remove one

`lib/iter.grl:174` implements `Iterator for Iter<T>` (with `next`); `lib/iter.grl:181` opens
`impl<T> Iter<T>` and re-declares **23 methods** (`next, map, filter, take, enumerate, zip,
collect, count, fold, reduce, skip, chain, rev, flat_map, filter_map, for_each, any, all, find,
position, last, from_fn, upto`) that the `Iterator` default methods already provide for every
implementor. The two `next` definitions are identical. This is a pure duplicate: the inherent
block exists only so chains on `Iter` read left-to-right, which the trait defaults already
give because `Iter<T>: Iterator`.

**Verdict: delete the inherent block except the two constructors (`from_fn`, `upto`, which
become associated functions `Iter::from_fn`, `Iter::upto`).** ~250 lines removed, no program
changes except `Iter::from_fn` spelling.

### D2. Eager vector combinators vs lazy iterator combinators — same name, different behaviour

`lib/vecs.grl` defines `map` (:46), `fold` (:54), `filter` (:61), `filter_map` (:70), `flat_map`
(:79), `for_each` (:88), `reduce` (:94), `into_iter` (:104), `any` (:109), `all` (:117), `count`
(:126), `find` (:136), `position` (:145) on `T[]`. `lib/iter.grl` defines the same names lazily
on `Iterator` (:26–:139) and on `Iter<T>` (:187–:430). `v.map(f)` allocates and returns a vector;
`v.iter().map(f)` returns a lazy adapter; `v.into_iter().map(f)` returns an erased `Iter`. Same
call text, different allocation, timing and type. This is the single largest cognitive-load item
in the standard library.

**Verdict: pick one spelling per operation.** Recommended: keep the lazy `Iterator` family as the
only chain API; in `vecs` keep only operations that are genuinely bulk/eager and have no lazy
twin (`sort`, `dedup`, `binary_search`, `insert_sorted`, `is_sorted`, `sum`, `min`, `max`,
`min_index`, `max_index`, `get`, `first`, `last`, `contains`, `try_reserve`, `push_within`).
Delete the eager shadow names; `v.iter().map(...).collect()` or a `for` loop replaces them.
Cost: one `.iter()` per chain. Gain: no name means two different things.

### D3. `[u8]` and `str` carry two copies of the text method surface

`lib/strings.grl:134` (`impl [u8]`) and `:520` (`impl str`). The `str` block has 23 methods;
half duplicate the `[u8]` block with different return types (`split` :400 vs :528, `trim` :462
vs :577, `split_whitespace` :497 vs :568, `split_owned`, `split_byte`, `chunks`, `windows`,
`lines`, `find`, ...). The reference says `&str` passes where `&[u8]` is expected, so the second
block exists only to return `&str`/`string` instead of `&[u8]`/`u8[]`.

**Verdict: one generic text-view interface** (`interface Text { type Slice; fn split(self, sep) ->
Self::Slice[]; ... }` implemented once for `[u8]` and once for `str`, or a single `impl` over a
`Text` view type), so each method is written and documented once. Until then, the duplication is
a documentation and test tax: any fix lands twice.

### D4. `where` means two unrelated things; `requires` already exists

`where` has 456 occurrence lines in `lib/` + `compiler/`, most as generic bounds (`T: Shape`),
but at least 17 are **runtime refinement predicates** on parameters:
`fn get(v: &[u64], i: u64 where i < v.len()) -> u64` (reference §8), and struct field
predicates use it too (`struct Span { lo: u64, hi: u64 where lo <= hi }`). `requires` already
exists as the function-contract keyword (119 sites).

**Verdict: `where` = type bounds only; `requires` = refinement predicates everywhere** (parameter
predicate `fn get(v: &[u64], i: u64 requires i < v.len())`, field predicate
`lo: u64 requires lo <= hi`, function contract `fn f(...) requires ... ensures ...`). One
keyword per job, no new vocabulary.

### D5. `@` does five unrelated jobs

Roles observed: (1) declaration attributes — `@derive @c @copy @packed @align(N)
@thread_affine @non_exhaustive @deprecated @strict @bounded(N)`; (2) checked effects —
`@no_alloc @no_panic @no_block @no_suspend @deterministic @no_host @pure`; (3) compile-time
forms — `@expr @if @for @assert @embed @build() @scale<4>`; (4) value generic parameters
`<@N: u64>`; (5) field projection `x.@f` inside `@for f in fields(T)`. Plus
`@action/@invariant/@witness` for `grail sim`.

**Verdict: `@` = declaration attribute only** (roles 1, 2 and the sim markers). The rest get
distinct, regular spellings:

| Now | Consolidated | Why |
| --- | --- | --- |
| `<@N: u64>`, `<@B: bool>` | `<const N: u64>`, `<const B: bool>` | one word, familiar, no sigil |
| `@if`, `@for`, `@assert` at top level/statement | `comptime if`, `comptime for`, `comptime assert` | one keyword, one rule: "evaluate now" |
| `@expr`, `@build()`, `@embed("p")` | `comptime expr`, `embed("p")` (builtin), `@embed` kept as attribute? no — `comptime embed("p")` | one grammar |
| `x.@f` | `f.get(x)` (method on field descriptor) | removes the second role of `@` |

`@` drops from five roles to "attribute prefix" — the same rule as Rust's `#[...]`, in one
glyph.

### D6. Callable properties: one list, not five forms

The corpus contains, verbatim: `Fn<Share>` (13), `Fn<Send>` (8), `Fn<no_block>` (5),
`Fn<s>` (4), `Fn<thread_affine>` (3), `Fn<Owned>` (3), `Fn<no_host>` (2), `Fn<no_alloc>`,
`Fn<drop(no_alloc)>`, `Fn<Send, Owned>`, `Fn<Share, Owned>`, `Fn<Send, Share, Owned>`,
`Fn<pure>`, `keep Fn<Owned>(..)`, `keep Fn<s>(..)`, `keep FnMut<Send, Owned>(..)`,
`keep FnMut<Send, s>()`, `fn<no_alloc>`, `fn<no_host>`, `fn<T>`; plus `^Fn<Owned>(..)`.
Five retention error codes (E6122, E6150, E6211, E6212, E6213) describe one concept family.
`keep` is a prefix word outside the `<>`.

**Verdict: one property grammar** on every callable type:
`FnMut<keep, Send, s, no_alloc, drop(no_block)>(&Ctx) -> R`
— properties in a fixed order (retention: default borrowed / `keep` / `Owned`; capabilities
`Send`, `Share`; at most one lifetime; effect set; `drop(...)` cleanup effect). Delete the
`keep` prefix word (it becomes a property), print the list in canonical order from diagnostics
and `grail fmt`, and fold E6112/E6150/E6211/E6212/E6213 into one diagnostic family that names
the failed property.

### D7. Effects: declared or inferred — and an overlapping attribute set

- Attributes are promises; facts of unannotated callees are inferred and can change without
  the caller editing. `--report effects[:FN]` exists precisely to find reliance on inferred
  facts (0.9.0 changelog). **Verdict: effects are always part of the published interface**
  (computed, printed, semver-visible); the attribute only promises an upper bound.
- Names overlap: `@pure` forbids `&mut` params, atomics, locks, blocking, suspension, console
  I/O, host calls and indirect comments (reference §8) — a strict subset of what
  `@deterministic` + `@no_host` + `@no_block` already forbid. `@deterministic` (9 sites),
  `@no_host` (7), `@pure` (11) are rare. **Verdict: define the primitive effect set**
  (alloc, panic, block, suspend, host, sync, clock, random) and define `@pure`, `@deterministic`
  as named caps over it, with a published implication lattice; one implementation, three
  spellings only where the cap is genuinely shorter.
- `@no_block` implies `nonblocking` on `extern "C"` (reference §11), and `blocking`/`nonblocking`
  are separate keywords on the same declaration. **Verdict: keep one** (`@no_block` as the
  effect promise; delete `nonblocking` from the extern grammar, or make `@no_block` the only
  spelling).

### D8. Cleanup: `Drop` vs `defer` vs `errdefer` — keep all three, document the rule

Counts: `impl Drop for` 17, `defer` 39, `errdefer` 25. They are not duplicates: `Drop` is a type
invariant, `defer` is a scope action on every exit, `errdefer` is the failure path only. **Verdict:
keep; state the one-line rule** (which one to reach for) in the reference, and do not add a
fourth form. The trap-does-not-unwind rule already means `defer` is not `finally`; say so where
`defer` is introduced, not only in §6.

### D9. Concurrency: one handle protocol, one deadline convention

Families: `task_scope`/`Scope::spawn` → `Task<R>`; `thread::scope`/`Threads::spawn` →
`ScopedThread<s, U>`; `thread::spawn` → `Thread<R>`; `pool::spawn` → `Job<R>`; `pool::par_map`,
`into_par_chunks`, `par_chunks_mut`, `par_chunks_mut_at`, `par_chunks_reduce`, `pool::range`,
`zip2..zip4`, `reduce`, `join`, `run`, `with_class`. Method surface today: `Thread` has
`join`/`try_join`/`is_finished` (`lib/thread.grl:220,227,243`); `ScopedThread` has `join` only
(:483); `Task` has `join`/`try_join`; `Job` has no library methods (built in, compiler
`native.grl:24747`). Deadlines exist as `_until` suffixes in `sync`/`chan` only.

**Verdict: one handle protocol** — every spawn returns a handle with `join()`, `try_join()` and
`is_finished()` where meaningful; one deadline spelling (`_until(deadline)`); delete the
`par_chunks_mut_at` twin by passing an index to `par_chunks_mut` (or keep only `_at`). The handle
types stay distinct (they differ in thread vs task affinity), the protocol does not.

### D10. Maps join three mechanisms under one type; methods live elsewhere

`[K: V]` is a built-in type spelling with literals `["a": 1]`, `[:]`, constructors
`[K: V]()`, `[K: V]::with_seed(k0, k1)`; the implementation is `hashmap::Map<K, V>`;
`concurrent_map::Map<K, V>` and `btree::BTreeMap<K, V>` are further map types. This is fine as
"one interface, several backings". The leak is that `[K: V]` methods require `use hashmap;`
(`bench/hashmap.grl:4`), so a built-in spelling depends on a module import for its operations.

**Verdict: keep one map interface; make the built-in `[K: V]` surface resolve its methods with
the type** (the compiler already injects `core`; do the same for the map implementation or
expose the operations as built-in method names dispatching to `hashmap::Map`). `hashmap::`
stays for extra constructors (seeds) only.

### D11. Two owned validated-text types: `string` and `utf8::Utf8String`

Reference §2: "`string` is an owned heap-allocated UTF-8 buffer"; `f-string` allocates `string`;
bytes in text need an explicit format policy. `lib/utf8.grl` defines `Utf8String` as "the value
that says these bytes were checked" with `from_bytes -> Error!Utf8String`, `from_text(text:
string) -> Utf8String` (infallible), and 43 usages across `lib/`. If `string` is already
validated UTF-8 by construction, `Utf8String` adds no invariant; if it is not, the reference
is wrong. Its own header admits it: "a validated value is a promise about [the byte-slice
string], not a replacement for it."

**Verdict: decide one story.** Either `string` guarantees UTF-8 (then `Utf8String` is a view
type with character-level operations, not a second owned text type, or is merged into `string`),
or `string` is bytes and `Utf8String` is the only validated owned text (`string` renamed). Do not
keep two owned types both claiming "validated UTF-8".

### D12. `usize`/`isize` are declared but unused — delete

The reference lists `usize`/`isize` as built-in aliases of `u64`/`i64`; the compiler recognises
them (`native.grl:24731,35724,37819,61244,71394`). **No Grail source uses either**: the only
hits in the tree are `book/rust/*.rs` comparisons and comments. Zero programs break.

**Verdict: delete the aliases and the `.usize()`/`.isize()` casts.**

### D13. Defaults three ways: field defaults, `{ .. }`, `Default`

Struct field initialisers (`height: u32 = 0`), record update `Config { width: 1920, .. }` and
`@derive(Default)`/`Default::default()` (`reference §2, §5`). The derive is documented as "uses
field defaults or `Default`".

**Verdict: field defaults are the single source; `@derive(Default)` generates
`default() = Self { .. }`; keep the `Default` interface only for generic bounds.** Do not let
`Config::default()` and `Config { .. }` have different rules.

### D14. `??` vs `unwrap_or_else`; `.ok_or` vs `.ok_or_else`

`??` is lazy and may diverge (`opt ?? return 0`, reference §7); `.unwrap_or_else` is the same
operation as a method. Corpus counts: `.unwrap_or(` 5, `.unwrap_or_else(` **0**, `.ok_or_else(` 4,
`.map_or(` 3, `.map_or_else(` 2. **Verdict: delete `unwrap_or_else` (use `??`); keep `unwrap_or`
only if a method-chain spelling is needed; keep `ok_or`/`ok_or_else` (eager vs lazy construction
is a real difference), and `map_or`/`map_or_else` likewise.**

### D15. `where` runtime predicates are rare — the move to `requires` is cheap

See D4: ~17 sites. No migration risk.

### D16. Two TCP stacks: `net` and `socket`

`lib/net.grl`: "TCP over the runtime's socket layer: `TcpStream`/`TcpListener` ... AF_INET only,
static-link friendly"; `lib/socket.grl`: "one address family per socket, `sockaddr_in6`, peer
addresses and the dual-stack switch, through libc ... `net` is the runtime's own socket layer:
AF_INET only, and static-link friendly. This module is the other half". `lib/tls.grl` builds on
`net`. Two sets of stream/listener types with different families and different dependencies.

**Verdict: pick one public TCP API** (the `socket` one if IPv6 is required; keep `net` as the
runtime-internal transport only or fold its runtime hooks into `socket`), and delete the
duplicated stream/listener surface. This is a true two-implementations-of-one-job case.

### D17. `math` and `math_glibc` both export elementary functions

`lib/math.grl` has `pub` elementary functions and calls `math_glibc::exp/log2/pow`;
`lib/math_glibc.grl` is a public module with `pub fn exp`, `log2`, `pow`, `sin`, `cos`, `fma`
(:917, :983, :1218, :1901, :1922). Two public namespaces expose `exp`/`pow`/`sin`/`cos` with
different accuracy guarantees.

**Verdict: `math_glibc` is an implementation module** (make its functions non-`pub` or move
them under an internal namespace); `math` is the only public surface.

## 2. Removable outright (no expressiveness loss, low risk)

| # | Remove | Evidence | Replacement |
| --- | --- | --- | --- |
| 1 | `impl<T> Iter<T>` inherent methods | `lib/iter.grl:181–430`; duplicate of `Iterator` defaults | trait defaults; `Iter::from_fn`, `Iter::upto` |
| 2 | `usize`, `isize`, `.usize()`, `.isize()` | zero Grail source uses | `u64`, `i64` |
| 3 | `.unwrap_or_else` | 0 uses | `??` |
| 4 | `nonblocking` on `extern "C"` | `@no_block` implies it (reference §11) | `@no_block` |
| 5 | `par_chunks_mut_at` twin | `lib/pool.grl:127,135` | `par_chunks_mut` with index in callback |
| 6 | runtime `where` predicates (~17 sites) | reference §8 | `requires` |
| 7 | `@N` value generics, `x.@f` projection | reference §9 | `const N`, `f.get(x)` |
| 8 | `math_glibc` public functions | `lib/math_glibc.grl:917...` | internal to `math` |

Deliberately **not** removed: `for i in n` (407 sites; dominant and a real ergonomic win over
`0..n`), `if let`/`while let`/`let else` (sugar over `match`), `??` (distinct from `||`), `defer`
vs `errdefer` vs `Drop`, `distinct` vs one-field struct, `E!T` vs `!T` (already unified as
`!T == error!T`).

## 3. Syntax: one glyph, one role (or say the rule in one line)

The target is not unfamiliarity for its own sake and not Rust's `Vec<RefCell<Pin<Box<Result>>>>>`
either. It is: **a small, regular set of glyphs with one role each, and words wherever a
concept carries meaning.**

| Glyph | Roles today | Proposal |
| --- | --- | --- |
| `@` | attribute, effect, comptime form, value generic, field projection, CT call | **attribute only**; `comptime`, `const`, `f.get(x)` for the rest (§D5) |
| `^` | prefix box type (`^T`), prefix alloc (`^expr`), binary XOR, `^=`, `^dyn`, `^Fn` | keep prefix = allocation/box (Grail's signature "costs visible in source"); binary `^` is XOR like C's `*` is multiply — position disambiguates; **do not churn** |
| `!` | logical not, `!=`, `E!T`, `!T`, `-> !()` | keep; one reading rule: after a type it is "falls back with"; before a value it is "not" |
| `?` | optional type, postfix propagate, `??`, nesting `(x?)?` | keep (Rust precedent) |
| `[]` | array type `[N]T`, vector `T[]`, map `[K: V]`, slice `&[T]`, literals, repeat `[x; N]`, index, capture list `[copy n, move buf]` | keep the type/literal roles; **capture list is the odd one** — make it a word form after `fn`/`|`: `copy(n), move(buf) |x| ...` or a single `keep`/`move` keyword; low priority, decide with formatter |
| `\|` | bitwise OR, or-pattern, closure pipes, error union `(E1 \| E2)!T` | keep; each is the usual symbol for "or"/closure, and parentheses in `!` unions are already required |
| `where` / `requires` | both predicate-ish | split (§D4) |
| `.*` | postfix deref | keep (consistent with `^` boxes and `.` field access); prefix `*r` already rejected |

Other syntax consolidation:

- **One callable property list** (§D6) and **one effect namespace** (§D7): the two changes that
  remove the most tokens a reader must learn.
- **Canonical order enforced by `grail fmt`** for callable properties, attribute order, and
  effect lists, so two spellings of the same type cannot both pass review.
- **`comptime`** is the only new keyword proposed; `const`, `where`, `requires`, `keep` (as a
  property) already exist. Net keyword change: +1 (`comptime`), −0 words but −5 `@` roles.
- **Diagnostics vocabulary:** collapse the retention family E6122/E6150/E6211/E6212/E6213 into
  one code family that names the property (retention / lifetime / capability / effect /
  cleanup) and the captured value. Same rules, one thing to learn.

## 4. Corrections to the earlier review, from this audit

- `usize`/`isize` were never a real tax: no Grail code uses them. Trivial delete.
- `@pure`, `@deterministic`, `@no_host` are rare (11/9/7 sites): the effect lattice is cheap to
  introduce, not a migration risk.
- `where` runtime predicates are rare (~17): moving them to `requires` is a small edit.
- `for i in n` is dominant (407): keep it; it is a genuine improvement over `0..n`.
- `iter.grl` is not missing the Rust iterator surface (the November gap audit is stale); it has
  `map/filter/filter_map/flat_map/fold/reduce/collect/any/all/find/position/take/skip/take_while/
  skip_while/step_by/chain/zip/enumerate/rev`. The duplication with `vecs.grl` (§D2) and with
  `Iter`'s inherent methods (§D1) is the current problem, not missing adapters.
- `defer` (39), `errdefer` (25), `Drop` (17) all carry weight: do not merge them.

## 5. Keep list — the expressiveness anchors

Do not touch these in the consolidation: `^T`/`^expr` visible boxing; `T?`, `E!T`, `(E1|E2)!T`,
`!T`, `??`, must-handle E6200; `defer`/`errdefer` + `Drop`; stackful `task_scope` with
cancellation returned at waits (no async/Pin colouring); `Send`/`Share`/`Owned`/`thread_affine`;
`linear` and `T: linear`; authority through `main`; checked arithmetic in every profile
(`wrap_*`/`checked_*`/`saturating_*` families); `@deterministic`/`@pure` as checked promises;
`requires`/`ensures` with the difference-logic prover and proved fast paths (`@strict`);
`@c`/`@packed`/`@align`; `cfn`/`handle`/`byval`; `distinct`, tagged and typed enums;
`for x in &v`, `for i, x in &mut v`; f-strings with format specs; `@derive(...)`.

## 6. Order of work

1. **P0 — pure deletions, no reader-visible loss:** D1, D12, D14 (`unwrap_or_else`), D17, the
   `nonblocking` word, `par_chunks_mut_at`. One commit each; corpus green.
2. **P0 — one-rule merges:** D4 (`where`/`requires`), D5 (`@`→`comptime`/`const`/`f.get`), D7
   (effects always in the interface; effect cap lattice), D6 (one callable property list,
   canonical order, folded diagnostics), D10 (map methods resolved with the type). Each is a
   mechanical migration plus a reference chapter rewrite; do them as **one batch per minor**, not
   one per day.
3. **P1 — decide, then migrate:** D2 (eager vs lazy names — recommended lazy-only), D3 (text
   view interface), D11 (`string` vs `Utf8String`), D16 (`net` vs `socket`), D13 (`Default`).
   These are semantic choices first and renames second; record the decision with its "revisit
   when" condition as in `docs/design/decisions-b2-b6.md`.
4. **P2 — freeze:** after P0/P1 the reference should state one rule per concept: `@` is
   attributes; `comptime` evaluates; `const` parameterises; `where` bounds types; `requires`
   states predicates; effects are always in the interface; one callable property list; one handle
   protocol; one owned text type; one TCP API. Publish the surface count (keywords, attributes,
   effect names, error-code families) and keep it non-increasing until 1.0.

## 7. Evidence index

- `docs/reference.md` — §2 (types, string/str/u8), §4 (operators, for-loops), §5 (callables,
  must-handle, `@derive`, `Default`), §6 (drop order, defer), §7 (`?`/`??`/combinators), §8
  (refinements, effects), §9 (comptime), §10 (tasks, pool, sync, chan), §11 (FFI, nonblocking),
  §12 (modules, maps).
- `compiler/native.grl:26359` (`is_keyword`), `:24731,35724,37819,61244,71394` (`usize`/`isize`
  recognition), `:24747` (`Task`/`Job`), `:71598` (`join`/`try_join`), `:56286,60189` (`task_scope`).
- `lib/iter.grl:26–179,181–430,468–477`; `lib/vecs.grl:46–145,461`; `lib/strings.grl:134,400,
  462,497,520,528,568,577`; `lib/core.grl:10–94`; `lib/results.grl`; `lib/errs.grl`;
  `lib/utf8.grl:10–90`; `lib/pool.grl:69–325`; `lib/thread.grl:129,220,227,243,425,451,483`;
  `lib/net.grl:1–12`; `lib/socket.grl:1–12`; `lib/tls.grl:1–8`; `lib/math.grl:3,48,158`;
  `lib/math_glibc.grl:917,983,1218,1901,1922`.
- Counts: `usize`/`isize` 0 in Grail sources; `impl Drop for` 17; `defer` 39; `errdefer` 25;
  `where` 456 lines (≈17 runtime predicates); `requires` 119; `for i in <N>` 407; effect attrs in
  `lib/` 115; `unwrap_or(` 5; `unwrap_or_else(` 0; `ok_or_else(` 4; `map_or(` 3; `map_or_else(` 2;
  `Utf8String` 43; `Iter` inherent methods 23.
