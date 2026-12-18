# Surface consolidation audit: duplicate roles, removals, syntax

Status: **audit and proposal, no implementation**. Base commit `1ad9e02e6` (2026-12-18);
refreshed against `364406cc8`: every count and line citation below was re-run with `rg` and the
scope of each count is stated in §7. Items already being migrated in parallel are marked
**in progress**: D1, D4, D12, `nonblocking`, `par_chunks_mut_at`.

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
| Same job, two spellings (merge) | 7 | `where` vs `requires` (in progress); `@` in five roles; eager vs lazy combinators; `[u8]` vs `str` methods; `Iter` inherent vs `Iterator` defaults (in progress); callable property lists; handle surfaces |
| Same job, two mechanisms (choose one) | 4 | `string` vs `utf8::Utf8String`; `net` vs `socket`; `math` vs `math_glibc` public surface; `Default` three ways |
| Removable outright, no loss | 7 | `usize`/`isize` (in progress); `Iter<T>` inherent block (in progress); `nonblocking` word (in progress); `par_chunks_mut_at` (in progress); runtime `where` predicates (in progress); `@N`/`x.@f`; `math_glibc` public surface |
| Already landed | 1 | `T?::unwrap_or`/`unwrap_or_else` removed (D14); use `??` |
| **Must keep** (expressiveness anchors) | 12 | see §5 |

## 1. Same job, two or more mechanisms

### D1. `Iter<T>` inherent methods duplicate `Iterator` default methods — remove one (**in progress**)

`lib/iter.grl:174` implements `Iterator for Iter<T>` (with `next`); `lib/iter.grl:181` opens
`impl<T> Iter<T>` and re-declares **21 methods** (`next, map, filter, take, enumerate, zip,
collect, count, fold, reduce, skip, chain, rev, flat_map, filter_map, for_each, any, all, find,
position, last`) in lines 181–417, that the `Iterator` default methods (`lib/iter.grl:18–172`)
already provide for every implementor. The two `next` definitions are identical. This is a pure
duplicate: the inherent block exists only so chains on `Iter` read left-to-right, which the trait
defaults already give because `Iter<T>: Iterator`. `from_fn` (`:421`), `upto` (`:426`) and
`upto_inclusive` (`:438`) are already free functions outside the inherent block (callers write
`iter::from_fn` / `iter::upto`, e.g. `lib/hashmap.grl:369`, `lib/strings.grl:297`,
`book/examples/iterator-adapters.grl:6`), so there is no constructor to preserve in the block.

**Verdict: delete the whole inherent `impl<T> Iter<T>` block (lines 181–417, 21 methods, ~237 lines);
no caller spelling changes. Keep the numeric `impl Iter<u64>`/`i64`/`f64`/`f32` blocks at
`:794–868` (`sum`).** **In progress (being migrated in parallel).**

### D2. Eager vector combinators vs lazy iterator combinators — same name, different behaviour

`lib/vecs.grl` defines `map` (:46), `fold` (:54), `filter` (:61), `filter_map` (:70), `flat_map`
(:79), `for_each` (:88), `reduce` (:94), `into_iter` (:104), `any` (:109), `all` (:117), `count`
(:126), `find` (:136), `position` (:145) on `T[]`. `lib/iter.grl` defines the same names lazily
on `Iterator` (:18–172) and on `Iter<T>` (:181–417). `v.map(f)` allocates and returns a vector;
`v.iter().map(f)` returns a lazy adapter; `v.into_iter().map(f)` returns an erased `Iter`. Same
call text, different allocation, timing and type. This is the single largest cognitive-load item
in the standard library.

**Verdict: pick one spelling per operation.** Recommended: keep the lazy `Iterator` family as the
only chain API; in `vecs` keep only operations that are genuinely bulk/eager and have no lazy
twin (`try_reserve` :16, `push_within` :23, `get` :154, `first` :160, `last` :163, `contains` :175,
`dedup` :187, `sum` :200, `sort` :213, `is_sorted` :216, `min` :225, `max` :237, `min_index` :250,
`max_index` :262, `binary_search` :275, `insert_sorted` :293, `min_by_key` :316, `max_by_key` :331,
`sort_by` :351, `sort_by_key` :393) plus the owning conversion `into_iter` (:104), which has no
lazy twin (`iter::Iter<T>` owns its items; `v.iter()` at `lib/iter.grl:468` borrows and yields
`&T`). Delete the 12 eager shadow names in `lib/vecs.grl:46–152`: `map, fold, filter, filter_map,
flat_map, for_each, reduce, any, all, count, find, position`; `v.iter().map(...).collect()` or a
`for` loop replaces them. Also drop the deleted names from `lexer::vecs_methods()`
(`compiler/lexer.grl:171–173`), which currently auto-links `vecs` for scripts calling them.
Cost: one `.iter()` (and `.collect()` when a vector is wanted) per chain. Gain: no name means two
different things. Call-site counts and the full decision: `consolidation-decisions.md` D2.

### D3. `[u8]` and `str` carry two copies of the text method surface

`lib/strings.grl:134` (`impl [u8]`, 23 methods) and `:520` (`impl str`, **10** methods). Eight
`str` methods duplicate the `[u8]` block with text-typed return types: `find` (:150 / :523),
`split` (:400 / :528), `split_owned` (:425 / :550), `lines` (:481 / :559), `split_whitespace`
(:497 / :568), `trim` (:462 / :577), `trim_start` (:465 / :583), `trim_end` (:472 / :589). The
`str` block adds two text-only methods (`strip_prefix` :596, `strip_suffix` :606);
`split_byte` (:383), `chunks` (:434) and `windows` (:451) exist only on `[u8]`, along with the
parse/char helpers. The reference says a `&str` passes where a shared `&[u8]` is expected
(reference §2, `docs/reference.md:135`), implemented at `compiler/native.grl:50940–50947`;
converting bytes to text needs a check and `&str` to `&mut [u8]` is refused
(`compiler/native.grl:51003–51009`), so the `str` block exists to return `&str`/`string`
instead of `&[u8]`/`u8[]`, plus the two strip helpers.

**Verdict: one implementation of the surface, not two.** Recommended: keep the byte-level
implementations on `[u8]` and make `impl str` thin typed forwarders (so each body is written
and documented once), or a single generic `Text` view interface if the language grows the
required associated-view form. Until then, the duplication is a documentation and test tax: any
fix lands twice. Duplicated name list and concrete sketch: `consolidation-decisions.md` D3.

### D4. `where` is used only for refinement predicates; `requires` already exists (**in progress**)

`where` occurs in 517 lines of `lib/` + `compiler/` `.grl` (`rg -c` sum: 470 compiler + 47 lib),
almost all in comments, diagnostics and string literals; Grail generic bounds are inline
(`<T: Shape>`), not `where` clauses. The actual runtime refinement predicates in `.grl` sources
are **16 sites**: 10 in `lib/` (`lib/pool.grl:82,127,137,152,180,189,199,209,237` and
`lib/hash.grl:117`), 3 in `tests/interfaces/` (`refined.grl:6`, `strictgen.grl:5`,
`ifc_qual.grl:19`) and 3 in `book/examples/` (`refinements.grl:1,6`, `cheatsheet.grl:45`);
`compiler/` source has none. `requires` already exists as the function-contract keyword
(`rg -o '\brequires\b' --glob '*.grl' .` = 161 tokens, 150 of them in `compiler/`; the 3 in
`lib/` are prose or a panic message, not keywords). Examples in the reference: parameter
predicate `fn get(v: &[u64], i: u64 where i < v.len()) -> u64` (§8) and field predicate
`struct Span { lo: u64, hi: u64 where lo <= hi }`.

**Verdict: retire `where`; generic bounds stay inline (`<T: Shape>`); refinement predicates and
contracts spell `requires` everywhere** (parameter predicate
`fn get(v: &[u64], i: u64 requires i < v.len())`, field predicate `lo: u64 requires lo <= hi`,
function contract `fn f(...) requires ... ensures ...`). That is a 16-site rename, no new
vocabulary. **In progress (being migrated in parallel).**

### D5. `@` does five unrelated jobs

Roles observed: (1) declaration attributes — `@derive @c @copy @packed @align(N)
@thread_affine @non_exhaustive @deprecated @strict @bounded(N)`; (2) checked effects —
`@no_alloc @no_panic @no_block @no_suspend @deterministic @no_host @pure`; (3) compile-time
forms — `@expr` (including compile-time direct calls such as `@scale<3>(4)`), `@if`, `@for`,
`@assert`, `@embed`, `@build()`; (4) value generic parameters `<@N: u64>` (30 uses in
`tests/native-cases.json`); (5) field projection `x.@f` inside `@for f in fields(T)` (8 uses in
`tests/native-cases.json`; compiler at `compiler/native.grl:37543,49596`). Plus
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

The corpus (`*.grl` in `compiler/`, `lib/`, `tests/`, `book/`, counted with `rg -o -F`) contains:
`Fn<Share>` (17), `Fn<Send>` (10), `Fn<no_block>` (5), `Fn<s>` (6), `Fn<thread_affine>` (4),
`Fn<Owned>` (5), `Fn<no_host>` (2), `Fn<no_alloc>` (1), `Fn<drop(no_alloc)>` (1),
`Fn<Send, Owned>` (3), `Fn<Share, Owned>` (1), `Fn<Send, Share, Owned>` (1), `Fn<pure>` (1),
`keep Fn<Owned>(..)`, `keep Fn<s>(..)`, `FnMut<Send, Owned>` (5),
`keep FnMut<Send, s>()`, `fn<no_alloc>` (4), `fn<no_host>` (2), `fn<T>`; plus `^Fn<Owned>(..)`.
Five retention/lifetime error codes (E6122, E6150, E6211, E6212, E6213) describe one concept
family (`compiler/explain.grl:268–284`; E6112 is record-literal field access,
`compiler/explain.grl:349–351`, not retention). `keep` is a prefix word outside the `<>`.

**Verdict: one property grammar** on every callable type:
`FnMut<keep, Send, s, no_alloc, drop(no_block)>(&Ctx) -> R`
— properties in a fixed order (retention: default borrowed / `keep` / `Owned`; capabilities
`Send`, `Share`; at most one lifetime; effect set; `drop(...)` cleanup effect). Delete the
`keep` prefix word (it becomes a property), print the list in canonical order from diagnostics
and `grail fmt`, and fold E6122/E6150/E6211/E6212/E6213 into one diagnostic family that names
the failed property.

### D7. Effects: declared or inferred — and an overlapping attribute set

- Attributes are promises; facts of unannotated callees are inferred and can change without
  the caller editing. `--report effects[:FN]` exists precisely to find reliance on inferred
  facts (`docs/design/effects.md:339–367`; 0.9.0 changelog). What `.iface` already carries: an
  `effects` row with the declared claims, emitted always (`compiler/native.grl:89856–89880`),
  and a `facts` record with the computed summary (`alloc`, `fail`, `block`, `entry` + witness)
  for every listed function (`compiler/native.grl:92467`; `docs/design/effects.md:188–224,
  315–337`). **Verdict: effects are always part of the published interface** (computed,
  printed, semver-visible); the attribute only promises an upper bound, and a changed computed
  fact changes the interface surface (the `facts` record is already digest-checked).
- Names overlap: `@pure` forbids `&mut` params, atomics, locks, blocking, suspension, console
  I/O, host calls and indirect comments (reference §8) — a strict subset of what
  `@deterministic` + `@no_host` + `@no_block` already forbid; the compiler maps `@pure` to
  `CALL_DET | CALL_NO_BLOCK | CALL_NO_SUSPEND | CALL_NO_HOST` (`compiler/native.grl:18209–18215`)
  and `claimed_block |= 7; deterministic |= 3` (`:32257–32262`). In all `*.grl`: `@pure` 11
  (all in `compiler/`), `@deterministic` 10 (8 compiler, 1 lib, 1 tests), `@no_host` 9 (8
  compiler, 1 tests, 0 lib) — rare. **Verdict: define the primitive effect set**
  (`alloc`, `panic`, `block`, `suspend`, `host`; determinism hazards `static`, `atomic`,
  `unsafe`, `float_bits`) and define `@pure`, `@deterministic` as named caps over it, with a
  published implication lattice; one implementation, three spellings only where the cap is
  genuinely shorter. Exact list and lattice: `consolidation-decisions.md` D7.
- `@no_block` implies `nonblocking` on `extern "C"` (reference §11,
  `docs/reference.md:1105`), and `blocking`/`nonblocking` are separate keywords on the same
  declaration. **Verdict: keep one** (`@no_block` as the effect promise; delete `nonblocking`
  from the extern grammar, or make `@no_block` the only spelling). **In progress.**

### D8. Cleanup: `Drop` vs `defer` vs `errdefer` — keep all three, document the rule

Counts over all `*.grl` (`rg -o`): `impl Drop for` 20, `defer` 56 tokens, `errdefer` 42
tokens. They are not duplicates: `Drop` is a type invariant, `defer` is a scope action on every
exit, `errdefer` is the failure path only. **Verdict: keep; state the one-line rule** (which one
to reach for) in the reference, and do not add a fourth form. The trap-does-not-unwind rule
already means `defer` is not `finally`; say so where `defer` is introduced, not only in §6.

### D9. Concurrency: one handle protocol, one deadline convention

Families: `task_scope`/`Scope::spawn` → `Task<R>`; `thread::scope`/`Threads::spawn` →
`ScopedThread<s, U>`; `thread::spawn` → `Thread<R>`; `pool::spawn` → `Job<R>`; `pool::par_map`,
`into_par_chunks`, `par_chunks_mut`, `par_chunks_mut_at`, `par_chunks_reduce`, `pool::range`,
`zip2..zip4`, `reduce`, `join`, `run`, `with_class`. Method surface today: `Thread<R>` has
`is_finished` (`lib/thread.grl:220`), `join` (:227), `try_join` (:243), `detach` (:264), and
joins on drop (:108); `ScopedThread<s, U>` has `join` only (:483) and joins on drop (:409);
`Task<R>` is compiler-built with `join` (`compiler/native.grl:60462`) and `try_join` (:60482),
dispatched at `:68501–68509`; dropping a `Task` abandons it (`rt_task_abandon`,
`compiler/native.grl:85438`) and the scope waits for every task; `Job<R>` is compiler-built
with `join` only (`compiler/native.grl:60129`, dispatched :68510–68515); dropping a `Job` waits
and discards the result (`rt_job_wait`, :85445). Deadlines exist as `_until(deadline:
time::Instant)` in `sync` (`lock_until` `lib/sync.grl:146`, `read_until` :254, `write_until`
:268, `wait_until` :358,:427,:465, `acquire_until` :531) and `chan` (`send_until`
`lib/chan.grl:577`, `recv_until` :591), plus `thread::sleep_until` (`lib/thread.grl:290`);
`net`/`socket` take `timeout_ms: u64` instead.

**Verdict: one handle protocol** — every spawn returns a handle with consuming `join(self) -> R`,
containing `try_join(self) -> TaskFailure!R`, and non-consuming `is_finished(&self) -> bool`
where meaningful; `detach(self)` only on an un-scoped owning handle (`Thread`); one deadline
spelling (`_until(deadline)`, or a documented `timeout_ms` convenience); delete the
`par_chunks_mut_at` twin (`lib/pool.grl:135`) by passing an index to `par_chunks_mut` (:127)
(**in progress**). The handle types stay distinct (they differ in thread vs task affinity), the
protocol does not. Full enumeration and recommendation: `consolidation-decisions.md` D9.

### D10. Maps join three mechanisms under one type; methods live elsewhere

`[K: V]` is a built-in type spelling with literals `["a": 1]`, `[:]`, constructors
`[K: V]()`, `[K: V]::with_seed(k0, k1)`; the spelling parses to `hashmap::Map<K, V>`
(`compiler/native.grl:24567`), and the implementation is `hashmap::Map<K, V>` (`lib/hashmap.grl:150`, methods `:283`);
`concurrent_map::Map<K, V>` and `btree::BTreeMap<K, V>` are further map types. This is fine as
"one interface, several backings". The compiler owns the concise method surface (`map_call`,
`compiler/native.grl:71190–71225`) and forwards to `hashmap::map_len/map_get/map_insert/key_at/
value_at/entry_at/with_seed` (`lib/hashmap.grl:160–283`). Scripts that write a map literal or type
auto-load `hashmap` (`writes_map`, `compiler/native.grl:40280–40285`; `compiler/lexer.grl:312`),
so `bench/hashmap.grl:4`'s `use hashmap;` is not needed for methods in a script. The leak is
declared modules: `is_script` (`compiler/native.grl:40252`) is false when a file has a `module`
line, so a declared module that spells `[K: V]` without `use hashmap;` fails in `map_call` with
"map operation needs its standard library helper" (`:71193`).

**Verdict: keep one map interface; make the built-in `[K: V]` surface resolve its methods with
the type** — load `hashmap` implicitly like `core`/`scalar` (`compiler/native.grl:40192`) whenever
a module (not only a script) writes a map type or literal, instead of leaving map methods tied
to a `use hashmap;` import. `hashmap::` stays for extra constructors (seeds) only. Compiler
change: `consolidation-decisions.md` D10.

### D11. Two owned validated-text types: `string` and `utf8::Utf8String`

Reference §2 (`docs/reference.md:135–141`): "`&str` is a borrowed validated UTF-8 text view";
"`string` is an owned heap-allocated UTF-8 buffer". **That is what the compiler enforces**:
string literals and raw strings are UTF-8-checked at compile time
(`compiler/native.grl:50011–50015`, :58079, :58196); bytes become `&str`/`string` only through
checked conversion (`strings::validate`/`strings::decode`, `lib/strings.grl:31,43`;
`refuse_text_bytes` `compiler/native.grl:51003–51009`) or the `unsafe` escapes
`to_str_unchecked`/`into_text_unchecked` (`compiler/native.grl:69018–69035`); an f-string result
is UTF-8-checked whenever a hole can write non-text bytes (`utf8_safe` :57401, check at :57315,
:57422); `s += t` accepts text only (`compiler/native.grl:82701–82718`).

`lib/utf8.grl` defines `Utf8String` (:53) as "the value that says these bytes were checked", with
`from_bytes -> Error!Utf8String` (:59/:64), `from_text(text: string) -> Utf8String` infallible
because `string` already is valid UTF-8 (:85/:90), `from_unchecked` unsafe (:98), and
`as_bytes`/`to_text` (:104/:108). Its own header (:7–20) says "a validated value is a promise
about [the byte-slice string], not a replacement for it" and admits `string` is UTF-8 "that the
language validates at its boundaries". It has **42 token occurrences on 39 lines** in
`lib/utf8.grl`, and the compiler special-cases its private storage with E6131
(`compiler/native.grl:52093`, :52131; `compiler/explain.grl:227`);
`tests/v04_stdlib_additive.grl:346–361` exercises it.

**Verdict: `string` is already guaranteed valid UTF-8 by construction; `Utf8String` adds no new
invariant.** Do not keep two owned types both claiming "validated UTF-8": merge its unique
character-level operations into `string`/`str` and remove `Utf8String` (or keep a deprecated
view during transition). Merge path and cost: `consolidation-decisions.md` D11.

### D12. `usize`/`isize` are declared, unused by library/compiler sources, but exercised by tests — delete (**in progress**)

The reference lists `usize`/`isize` as built-in aliases of `u64`/`i64` (`docs/reference.md:82,
111–112`); the compiler recognises them in `compiler/native.grl` at :24731, :24738 (`type_keyword`),
:35724 (type-name table), :37819 (cast-name check), :61244, :61256 (integer parse) and comments at
:27697, :35722, :71394; the LSP builtin list names them at `tools/lsp/analysis.grl:3317–3318`.
**No Grail source in `lib/` uses either** (0 hits in `lib/*.grl`), and `compiler/` uses them only
in its own recognition tables and comments. **They are exercised by `tests/native-cases.json`**:
**5 cases** (`integer-limits-and-char-constants`, `v04-1b-scalar-casts`,
`v04-1b-wrap-arith-all-widths`, `v04-1b-usize-type`, `v04-const-postfix-casts`),
**22 raw occurrences** of `usize`/`isize` (`rg -o 'usize|isize' tests/native-cases.json |
wc -l` = 22; 18 when a word boundary excludes `wrap_usize`/`wrap_isize`), on lines 172, 25179,
25223, 25530–25533 and 26621.

**Verdict: delete the aliases and the `.usize()`/`.isize()` casts**, updating those 5 test cases,
the LSP type list and the reference. Zero library/compiler-source type uses. **In progress (being
migrated in parallel).**

### D13. Defaults three ways: field defaults, `{ .. }`, `with`, `Default`

Defaults and updates are four distinct mechanisms, not three: struct field initialisers
(`height: u32 = 0`), literal fill `Config { width: 1920, .. }` (fills omitted fields **only from
declared defaults**, `compiler/native.grl:52178–52188`; reference §2 line 150), record update
`base with { f: v }` (copies the other fields from `base`; `compiler/native.grl:52044`, :75490;
reference §4 line 334), and `@derive(Default)` / `Default::default()` (reference §5 line 544).
`@derive(Default)` emits an inherent `default()` that uses a declared field default when present
and otherwise the field type's default expression (`compiler/native.grl:41723–41840`,
`dr_default_expr` :41550–41672), and also `impl default::Default` when the `default` module is
loaded (`lib/default.grl:5`).

**Verdict: field defaults are the single source of default values for named structs;
`@derive(Default)` generates `default() = Self { .. }` using the same field defaults (falling
back to the field type's `Default` only when a field has no declared default); keep the `Default`
interface only for generic bounds and non-struct types; `Config { width: 1920, .. }` stays
literal-fill and `base with { ... }` stays record update.** Do not let `Config::default()` and
`Config { .. }` have different rules. Exact rule: `consolidation-decisions.md` D13.

### D14. `??` vs `unwrap_or_else`; `.ok_or` vs `.ok_or_else` — already landed

**Resolved in the tree.** `??` is built-in syntax, lazy and able to diverge (reference §7).
`CHANGELOG.md:217` records under the breaking stdlib removals: "Removed `T?::unwrap_or` and
`T?::unwrap_or_else` (use `??`, which is already lazy and supports diverging right-hand sides)."
`lib/core.grl:10–101` now has `is_some` (:10), `is_none` (:17), `map` (:24), `map_or` (:31),
`map_or_else` (:38), `and_then` (:49), `ok_or` (:57), `ok_or_else` (:65), `as_ref` (:72),
`as_mut` (:79), `take` (:87) and `filter` (:94) — no `unwrap_or`/`unwrap_or_else`. Current
corpus counts: `.unwrap_or(` **0** and `.unwrap_or_else(` **0** in `.grl` (the only
`unwrap_or*` name left is `unwrap_or_default` in `lib/default.grl:95`); `.ok_or(` 4 `.grl` hits
(2 real calls in `compiler/tests/option_methods.grl:15,24` and 2 in diagnostic text/comments in
`compiler/native.grl:73430,78804`); `.ok_or_else(` 1 real `.grl` call
(`tests/linear/forward_results.grl:17`); `tests/native-cases.json` contains `.ok_or(` 3,
`.ok_or_else(` 3, `.map_or(` 3 and `.map_or_else(` 2 (in test source strings).

**Verdict: no deletion remains. Keep `ok_or`/`ok_or_else` (eager vs lazy construction is a real
difference) and `map_or`/`map_or_else` likewise.** The old `.unwrap_or_else` row is removed from
§2; `unwrap_or` is also gone.

### D15. `where` runtime predicates are rare — the move to `requires` is cheap

See D4: 16 `.grl` sites (10 `lib/`, 3 `tests/interfaces/`, 3 `book/examples/`; 0 `compiler/`).
No migration risk. **In progress with D4.**

### D16. Two TCP stacks: `net` and `socket`

`lib/net.grl:5–15`: "TCP over the runtime's socket layer: `TcpStream`/`TcpListener`" — IPv4
dotted quads, no name lookup, no timeout parameters, linear descriptor closed with `close`
(types :18, :23). `lib/socket.grl:8–24`: "TCP and UDP over IPv4/IPv6, through libc's socket
calls" — its header calls `net` "the runtime's own socket layer: AF_INET only, and static-link
friendly" and itself "the other half - one address family per socket, `sockaddr_in6`, peer
addresses and the dual-stack switch". Types `Stream`/`Listener`/`Datagram` (:95, :100, :108),
constructors :316 (connect), :362 (bind), :407 (bound datagram), :427 (datagram); explicit
timeouts in ms (:316, :362, :444, :562), peer/local addresses, `v6_only`; it needs `-lc` and
cannot link in a static cross build without a sysroot. `lib/tls.grl:3`
builds on `net` (`net::connect` :829, `net::TcpStream` :830, :837); `lib/dns.grl:8` builds on
`socket`. Tests: `net` is used by `tests/concurrency/net_full_duplex.grl` and `_windows.grl` plus
7 `tests/native-cases.json` cases; `socket` by `tests/concurrency/idle_wait_sockets.grl` plus 6
cases; both appear in `book/chapters/standard-library.md` and `docs/stability.md:132`. Two sets
of stream/listener types with different families and different dependencies.

**Verdict: pick one public TCP API** — recommended `socket` as the public TCP/UDP surface
(IPv4+IPv6, timeouts, also used by `dns`), demoting `net` to the runtime-internal/static-link
transport (or alias/remove its public types) and migrating `tls` to `socket`; keep `net` as a
supported public transport only if static-without-libc is a release requirement. Cost and
migration list: `consolidation-decisions.md` D16. This is a true
two-implementations-of-one-job case.

### D17. `math` and `math_glibc` both export elementary functions

`lib/math.grl` is the public surface: `f64`/`f32` methods (`impl f64` at :1497), constants, and
private free functions `exp` (:47), `ln` (:50), `log2` (:157), `sin` (:223), `cos` (:243), `pow`
(:387); it calls `math_glibc::exp` (:48) and `math_glibc::log2` (:158), not `pow`.
`lib/math_glibc.grl` is a public module with five public functions: `@no_block pub fn exp` (:917),
`log2` (:983), `pow` (:1218), `pub fn sin` (:1901), `cos` (:1922); `fma` (:21) is private.
`docs/stability.md:148` already lists `math_glibc` as Extra/Unstable, "candidate for extraction
to a standalone package before 1.0". Two `tests/native-cases.json` cases depend on it directly
for bit-exact checks: `math-glibc-exp-log2` (source at line 23178, `math_glibc::exp` once and
`::log2` twice) and `math-glibc-pow` (line 23857, `math_glibc::pow` 48 times); no test or
library calls `math_glibc::sin`/`cos`.

**Verdict: `math_glibc` is the reference implementation, not a second documented public math
surface.** Least-cost: keep its functions `pub` (the two bit-exact tests call them across a module
boundary), keep it documented as Extra/Unstable reference code, publish only `math` in the
reference, and add no API to `math_glibc`. Making it internal first requires moving or rewriting
those two tests. Decision: `consolidation-decisions.md` D17.

## 2. Removable outright (no expressiveness loss, low risk)

| # | Remove | Evidence | Replacement |
| --- | --- | --- | --- |
| 1 | `impl<T> Iter<T>` inherent methods (**in progress**) | `lib/iter.grl:181–417`, 21 methods; duplicate of `Iterator` defaults | trait defaults; free `iter::from_fn`, `iter::upto` unchanged |
| 2 | `usize`, `isize`, `.usize()`, `.isize()` (**in progress**) | 0 in `lib/`; compiler tables `compiler/native.grl:24731,24738,35724,37819,61244,61256`; 22 raw occurrences in 5 `tests/native-cases.json` cases | `u64`, `i64` |
| 3 | `nonblocking` on `extern "C"` (**in progress**) | `@no_block` implies it (reference §11, `docs/reference.md:1105`) | `@no_block` |
| 4 | `par_chunks_mut_at` twin (**in progress**) | `lib/pool.grl:135` vs `:127` | `par_chunks_mut` with index in callback |
| 5 | runtime `where` predicates (16 `.grl` sites, **in progress**) | reference §8; 10 `lib/`, 3 `tests/interfaces/`, 3 `book/examples/` | `requires` |
| 6 | `@N` value generics, `x.@f` projection | reference §9; `compiler/native.grl:37543,49596`; 30 `<@` + 8 `x.@f` uses in `tests/native-cases.json` | `const N`, `f.get(x)` |
| 7 | `math_glibc` public functions | `lib/math_glibc.grl:917,983,1218,1901,1922`; 2 bit-exact tests depend on them | documented reference implementation (D17) |

Deliberately **not** removed: `for i in n` (315 `for <ident> in n` and 664 numeric-bound
`for <ident> in N` loops in `*.grl`; dominant and a real ergonomic win over `0..n`),
`if let`/`while let`/`let else` (sugar over `match`), `??` (distinct from `||`), `defer` vs
`errdefer` vs `Drop`, `distinct` vs one-field struct, `E!T` vs `!T` (already unified as
`!T == error!T`), and `into_iter` on `T[]` (D2: the owning vector→`Iter<T>` conversion has no
lazy twin).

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
| `where` / `requires` | both predicate-ish | retire `where`; `requires` only (§D4) |
| `.*` | postfix deref | keep (consistent with `^` boxes and `.` field access); prefix `*r` already rejected |

Other syntax consolidation:

- **One callable property list** (§D6) and **one effect namespace** (§D7): the two changes that
  remove the most tokens a reader must learn.
- **Canonical order enforced by `grail fmt`** for callable properties, attribute order, and
  effect lists, so two spellings of the same type cannot both pass review.
- **`comptime`** is the only new keyword proposed; `const`, `requires`, `keep` (as a
  property) already exist. Net keyword change: +1 (`comptime`), −1 (`where`), −5 `@` roles.
- **Diagnostics vocabulary:** collapse the retention family E6122/E6150/E6211/E6212/E6213 into
  one code family that names the property (retention / lifetime / capability / effect /
  cleanup) and the captured value. Same rules, one thing to learn.

## 4. Corrections to the earlier review, from this audit

- `usize`/`isize` were never a real tax in library/compiler sources: no Grail source in `lib/`
  uses them, and `compiler/` uses them only in recognition tables. They are not untouched by
  tests, though: `tests/native-cases.json` exercises them in 5 cases (22 raw occurrences), so
  the delete includes those cases and the LSP type list.
- `@pure`, `@deterministic`, `@no_host` are rare (11/10/9 occurrences across all `*.grl`; `@pure`
  and `@no_host` are absent from `lib/`): the effect lattice is cheap to introduce, not a
  migration risk.
- `where` runtime predicates are rare (16 `.grl` sites: 10 `lib/`, 3 `tests/interfaces/`, 3
  `book/examples/`; Grail bounds are inline `<T: ...>`, so `where` has no type-bound role):
  moving them to `requires` is a small edit.
- `for i in n` is dominant (315 `for <ident> in n` plus 664 numeric-bound loops in `*.grl`):
  keep it; it is a genuine improvement over `0..n`.
- `iter.grl` is not missing the Rust iterator surface (the November gap audit is stale); it has
  `map/filter/filter_map/flat_map/fold/reduce/collect/any/all/find/position/take/skip/take_while/
  skip_while/step_by/chain/zip/enumerate/rev`. The duplication with `vecs.grl` (§D2) and with
  `Iter`'s inherent methods (§D1) is the current problem, not missing adapters.
- `defer` (56 tokens), `errdefer` (42), `Drop` (20 `impl Drop for`) all carry weight: do not
  merge them.
- `T?::unwrap_or`/`unwrap_or_else` are already removed (`CHANGELOG.md:217`; `lib/core.grl` has
  only `map_or`/`map_or_else`/`ok_or`/`ok_or_else` and the rest); D14 is resolved, not pending.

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

1. **P0 — pure deletions and renames, no reader-visible loss:** D1, D12, D4, the `nonblocking`
   word, `par_chunks_mut_at` are **in progress** (being migrated in parallel); D14
   (`unwrap_or_else`) is already landed. One commit each; corpus green.
2. **P0 — one-rule merges:** D5 (`@`→`comptime`/`const`/`f.get`), D7 (effects always in the
   interface; effect cap lattice), D6 (one callable property list, canonical order, folded
   diagnostics), D10 (map methods resolved with the type). Each is a mechanical migration plus a
   reference chapter rewrite; do them as **one batch per minor**, not one per day.
3. **P1 — decide, then migrate:** D2 (eager vs lazy names — recommended lazy-only), D3 (text
   view interface), D7 (primitive effect set and cap lattice), D9 (handle protocol), D10 (map
   auto-load), D11 (`string` vs `Utf8String`), D13 (`Default`), D16 (`net` vs `socket`), D17
   (`math_glibc` reference surface). These are semantic choices first and renames second; the
   decisions and their "revisit when" triggers are recorded in
   `docs/design/consolidation-decisions.md` (same style as `docs/design/decisions-b2-b6.md`).
4. **P2 — freeze:** after P0/P1 the reference should state one rule per concept: `@` is
   attributes; `comptime` evaluates; `const` parameterises; `where` is retired; `requires` states
   predicates; effects are always in the interface; one callable property list; one handle
   protocol; one owned text type; one TCP API. Publish the surface count (keywords, attributes,
   effect names, error-code families) and keep it non-increasing until 1.0.

## 7. Evidence index

All counts below are `rg` over the tree at `364406cc8`, `--glob '*.grl'` unless another file or
glob is named.

- `docs/reference.md` — §1 :82 (integer type suffixes incl. `usize`/`isize`); §2 :107–248
  (`&str` :135, `string` :137, maps :143, struct defaults :149–152); §4 :328–462 (operators :334
  `base with`); §5 :463–585 (`@derive` :532–547, `Default` :544); §6 :638–685; §7 :686–782
  (`??` :720, `ok_or`/`ok_or_else` :738–740); §8 :783–876 (effects table :806–825, callable
  bounds :827–846); §9 :877–927; §10 :928–1061; §11 :1062–1150 (`blocking | nonblocking`
  :1100–1105); §12 :1151–end.
- `compiler/native.grl` — `is_keyword` :26359; `usize`/`isize` recognition :24731, :24738 (`type_keyword`), :35724
  (`ct_int_conversion`), :37819 (scalar constant), :61244, :61256 (integer width), comment
  :71394 (also :27697, :35722); `Task`/`Job` in `type_keyword` :24747;
  implicit `core`/`scalar` load :40192; `is_script` :40252; `hashmap` auto-load :40280–40285;
  `[K: V]` → `hashmap::Map` :24567; `map_call`/`map_new` :71190–71225 (error :71193);
  `&str`↔`&[u8]` :50940–51009; unchecked text escapes :69018–69035; f-string UTF-8 check
  :57217, :57303, :57315, :57401, :57422; literal validation :50011–50015, :58079, :58196;
  E6131 `utf8::Utf8String` :52093, :52131; `..` declared defaults :52178–52188 and `base with`
  :52044, :75490; `dr_default_expr` :41550–41672, `dr_default_block` :41723–41840; effect
  attributes :42460–42545; `@pure` mapping :18209–18215, :32257–32262; interface `effects` row
  :89856–89880, `iface_emit_facts` :92467; `join_builtin` :60462, `try_join_builtin` :60482,
  `parallel_join_builtin` :60129, method dispatch :68501–68515; Task drop abandons :85438, Job
  drop waits :85445; `task_scope` :56286, :60189.
- `lib/iter.grl` — `Iterator` :18–172; `Iterator for Iter<T>` :174–179; inherent block :181–417
  (21 methods); `from_fn` :421, `upto` :426, `upto_inclusive` :438; `T[]`/`[T] iter` :467–475;
  `SliceIter` :477; numeric `Iter` impls :794–868.
- `lib/vecs.grl` — `try_reserve` :16, `push_within` :23; eager block :46–152 (`map` :46 …
  `position` :145–152); `get` :154, `first` :160, `last` :163; `contains` :175; `dedup` :187;
  `sum` :200; `sort` :213, `is_sorted` :216; `min` :225, `max` :237, `min_index` :250,
  `max_index` :262, `binary_search` :275, `insert_sorted` :293; `min_by_key` :316, `max_by_key`
  :331, `sort_by` :351, `sort_by_key` :393; `permute` :440.
- `lib/strings.grl` — `Utf8Error` :25, `validate` :31, `decode` :43; `impl [u8]` :134; `to_str`
  :136, `find` :150, `chars` :294, `char_count` :319, `slice_chars` :344, `to_text_lossy` :365,
  `split_byte` :383, `split` :400, `split_owned` :425, `chunks` :434, `windows` :451, `trim`
  :462, `trim_start` :465, `trim_end` :472, `lines` :481, `split_whitespace` :497; `impl str`
  :520; `find` :523, `split` :528, `split_owned` :550, `lines` :559, `split_whitespace` :568,
  `trim` :577, `trim_start` :583, `trim_end` :589, `strip_prefix` :596, `strip_suffix` :606.
- `lib/core.grl:10–101` (`is_some` :10, `is_none` :17, `map` :24, `map_or` :31, `map_or_else`
  :38, `and_then` :49, `ok_or` :57, `ok_or_else` :65, `as_ref` :72, `as_mut` :79, `take` :87,
  `filter` :94); `lib/default.grl:5,95`; `lib/results.grl`; `lib/errs.grl`.
- `lib/utf8.grl` — header :7–20, `Error` :24, `Utf8String` :53, `from_bytes` :59/:64, `empty`
  :73/:78, `from_text` :85/:90, `from_unchecked` :98, `as_bytes` :104, `to_text` :108;
  `tests/v04_stdlib_additive.grl:346–361`.
- `lib/pool.grl` — `par_map` :69; `where` predicates :82, :127, :137, :152, :180, :189, :199,
  :209, :237; `par_chunks_mut` :127, `par_chunks_mut_at` :135, `par_chunks_reduce` :150, `range`
  :207, `spawn` :325.
- `lib/thread.grl` — `Drop` :108; `spawn` :129; `is_finished` :220, `join` :227, `try_join`
  :243, `detach` :264; `sleep_until` :290; `ScopedThread` :394; `Drop` :409; `Threads::spawn`
  :425; `scope` :451; `ScopedThread::join` :483.
- `lib/net.grl:5–15` (header), `:18,23` (`TcpStream`/`TcpListener`); `lib/socket.grl:8–24`
  (header), `:95,100,108` (`Stream`/`Listener`/`Datagram`), `:316,362,407,427` (constructors);
  `lib/tls.grl:3,829,830,837`; `lib/dns.grl:8`.
- `lib/math.grl:3,47–48,157–158,387,1497`; `lib/math_glibc.grl:21,917,983,1218,1901,1922`.
- `lib/hashmap.grl:160,177,256,265,283`; `bench/hashmap.grl:4`; `compiler/lexer.grl:171–176`
  (`vecs_methods`/`strings_methods`), `:312` (`writes_map`).
- `docs/design/effects.md:188–224` (Summaries), `:245–277` (Blocking), `:278–290` (Foreign
  declarations), `:315–367` (Interface files); `docs/stability.md:129,132,148`.
- Counts: `Iter<T>` inherent methods 21; `usize`/`isize` 0 in `lib/*.grl`, 6 recognition sites
  in `compiler/native.grl` (:24731, :24738, :35724, :37819, :61244, :61256), 22 raw occurrences
  in 5 `tests/native-cases.json` cases (18 word-boundary); `impl Drop for` 20; `defer` 56 tokens;
  `errdefer` 42 tokens; `where` 517 lines in `lib/`+`compiler/` (16 predicate sites in `.grl`:
  10 `lib/`, 3 `tests/interfaces/`, 3 `book/examples/`); `requires` 161 tokens (150 in
  `compiler/`); `for <ident> in n` 315, numeric `for <ident> in N` 664; effect-attribute lines in
  `lib/` 114 (189 tokens); `@pure` 11, `@deterministic` 10, `@no_host` 9 (all `*.grl`);
  `unwrap_or(` 0, `unwrap_or_else(` 0 in `.grl` (only `unwrap_or_default` in `lib/default.grl:95`),
  `ok_or(` 4, `ok_or_else(` 1 in `.grl` (in `tests/native-cases.json`: `ok_or(` 3, `ok_or_else(`
  3, `map_or(` 3, `map_or_else(` 2); `Utf8String` 42 tokens on 39 lines in `lib/utf8.grl` (54
  tokens in all `*.grl`); `@N` value generics 30 and `x.@f` projections 8 in
  `tests/native-cases.json`.
