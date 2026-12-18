# Consolidation decisions: semantic items from the surface audit

Decided 2026-12-18 against `364406cc8`, the tree of
[surface-consolidation-audit.md](surface-consolidation-audit.md). This page records the semantic
choices the audit left open, in the style of [decisions-b2-b6.md](decisions-b2-b6.md): each entry
states the decision, the evidence in the tree, the cost, and the condition under which the
decision should be revisited. Spelling-only items (D1, D4, D12, `nonblocking`,
`par_chunks_mut_at`) are being migrated in parallel and are not re-argued here.

## Summary

| # | Decision | State |
| --- | --- | --- |
| D2 | Lazy-only chain API: delete the 12 eager `vecs` shadows; `vecs` keeps bulk-only operations and the owning `into_iter`. | Decided |
| D3 | One text method implementation: byte-level bodies on `[u8]`, thin typed forwarders on `str` (one impl set). | Decided |
| D7 | Effects are always published; attributes are upper-bound promises; five primitive effects plus determinism hazards, and named caps over them. | Decided |
| D9 | One handle protocol (`join`/`try_join`/`is_finished`, `detach` on owned `Thread` only) and one deadline spelling (`_until`). | Decided |
| D10 | `[K: V]` methods resolve with the map type: `hashmap` becomes an implicit module like `core`/`scalar`. | Decided |
| D11 | One owned text type: `string` is validated UTF-8 by construction; fold `Utf8String` into `string`/`str`. | Decided |
| D13 | Field defaults are the single source for struct defaults; `@derive(Default)` uses them; `{ .. }` and `with { .. }` stay separate. | Decided |
| D16 | `socket` is the public TCP/UDP API; `net` is demoted to runtime-internal/static-link transport and `tls` migrates. | Decided |
| D17 | `math_glibc` remains a public but documented reference implementation; `math` is the only public math API. | Decided |

## D2: lazy-only vector chains

**Decision.** Keep the lazy `Iterator` family as the only chain API on sequences. Delete the 12
eager chain/consumer shadows in `lib/vecs.grl:46–152`: `map`, `fold`, `filter`, `filter_map`,
`flat_map`, `for_each`, `reduce`, `any`, `all`, `count`, `find`, `position`. `lib/vecs.grl` keeps
the operations with no lazy twin: `try_reserve` (:16), `push_within` (:23), `get` (:154), `first`
(:160), `last` (:163), `contains` (:175), `dedup` (:187), `sum` (:200), `sort` (:213), `is_sorted`
(:216), `min` (:225), `max` (:237), `min_index` (:250), `max_index` (:262), `binary_search`
(:275), `insert_sorted` (:293), `min_by_key` (:316), `max_by_key` (:331), `sort_by` (:351),
`sort_by_key` (:393). It also keeps `into_iter` (:104): it is the owning vector → `iter::Iter<T>`
conversion, not a duplicate chain name (`v.iter()` at `lib/iter.grl:467` borrows and yields
`&T`). `v.map(f)` becomes `v.iter().map(f).collect()`, `v.fold(i, f)` becomes
`v.iter().fold(i, f)` (or a `for` loop), and the rest become iterator chains. Update
`lexer::vecs_methods()` (`compiler/lexer.grl:171–173`) so scripts only auto-link `vecs` for the
kept names.

**Evidence.** `lib/iter.grl:18–172` defines the lazy defaults (`map`, `filter`, `fold`, `reduce`,
`any`, `all`, `count`, `find`, `position`, ...); `lib/vecs.grl:46–152` defines the eager names
above; `compiler/tests/vecs.grl:4,7,9` and `compiler/tests/inventory.grl:83` still use eager
`v.map`/`v.filter`. Candidate call sites for the 12 deleted names (`rg -o '\.<name>\('`; includes
comments, `Option::map`, iterator and `str`/custom methods that are unaffected):

| name | compiler/ | lib/ | tests/ .grl | book/ .grl | tests/native-cases.json |
| --- | --- | --- | --- | --- | --- |
| map | 12 | 3 | 2 | 1 | 45 |
| fold | 1 | 6 | 3 | 0 | 31 |
| filter | 3 | 1 | 0 | 2 | 42 |
| filter_map | 0 | 0 | 0 | 0 | 2 |
| flat_map | 0 | 0 | 0 | 0 | 2 |
| for_each | 0 | 0 | 0 | 0 | 2 |
| reduce | 0 | 1 | 0 | 0 | 4 |
| any | 0 | 0 | 3 | 0 | 17 |
| all | 0 | 1 | 4 | 0 | 10 |
| count | 1 | 5 | 3 | 1 | 34 |
| find | 2 | 6 | 3 | 0 | 9 |
| position | 0 | 0 | 0 | 0 | 7 |
| **total** | **19** | **23** | **18** | **4** | **205** |

After triage, `lib/` has **0** true eager-vector calls in those 23 hits (they are custom methods
such as `lib/rc.grl:161` `count`, `lib/btree.grl:243` `find`, `lib/process.grl:295` `all`, and
`Iterator` calls in `lib/iter.grl`); `compiler/` has **4** real vector calls
(`compiler/tests/vecs.grl:4,7,9`, `compiler/tests/inventory.grl:83`); `tests/` `.grl` has **3**
(`tests/linear/forward_results.grl:25–27`, `u64[...].fold`); `book/` `.grl` has **0** (its hits
are already `iter::upto(...).map/filter` and `v.iter().filter`). The 205 `tests/native-cases.json`
hits are candidates (many are already lazy iterator, `Option` or string calls); they need triage
during migration. `into_iter` is not in this table because it is kept.

**Cost.** Delete ~107 lines (`lib/vecs.grl:46–152`) and remove the 12 names from
`compiler/lexer.grl:172`; migrate 4 vector call sites in `compiler/`, 3 in `tests/`, and the
true-vector subset of `tests/native-cases.json` (budget the full 205 candidates). Every migrated
chain pays one `.iter()` and, where a vector is wanted, `.collect()`; the lazy adapters are
concrete generic structs (`lib/iter.grl:477–794`), so no allocation is introduced by the lazy
form itself. No library code in `lib/` changes.

**Alternatives considered.** (a) Delete `v.iter()` and keep eager `v.map` — rejected: it
reverses Grail's zero-cost lazy adapter design and keeps allocation hidden in the common chain.
(b) Keep both but qualify the eager forms (`vecs::map`) — rejected: two names for one job and a
module import for the common case. (c) Delete `into_iter` too — rejected: `.into_iter()` yields
owned `T` items (`lib/vecs.grl:104`) whereas `v.iter()` yields `&T`; removing it changes 26 test
sites' item types for no naming gain.

**Revisit when.** A measured hot path shows `v.iter().map(...).collect()` is slower than the
eager loop even after inlining (then keep an explicitly named bulk helper), or the adapter types
lose a needed owning conversion that `into_iter` cannot express.

## D3: one text method implementation

**Decision.** Implement the text surface once. Recommended: keep the byte-level implementations
on `impl [u8]` (`lib/strings.grl:134`) and make the 10 `impl str` methods (`lib/strings.grl:520`)
thin typed forwarders, so no body is duplicated; add only the two text-only methods
(`strip_prefix` :596, `strip_suffix` :606) on `str`. The duplicated names are `find`
(:150/:523), `split` (:400/:528), `split_owned` (:425/:550), `lines` (:481/:559),
`split_whitespace` (:497/:568), `trim` (:462/:577), `trim_start` (:465/:583), `trim_end`
(:472/:589). `split_byte` (:383), `chunks` (:434), `windows` (:451) and the parse/char helpers
are `[u8]`-only. Concrete sketch:

```grl
// lib/strings.grl - one implementation (the [u8] bodies), two typed views.
// Bytes that an operation on valid UTF-8 already proved valid stay text:
// splitting/trimming at a &str separator or ASCII whitespace cannot split a
// code point, so the view needs no second validation pass.
fn text_slice<a>(view: &a [u8]) -> &a str { unsafe { view.to_str_unchecked() } }

impl str {
    pub fn find(&self, needle: &str) -> u64? { self.bytes().find(needle.bytes()) }
    pub fn split(&self, sep: &str) -> (&str)[] {
        raw := self.bytes().split(sep.bytes());
        mut out := (&str)[];
        for part in raw {
            out.push(text_slice(part));
        }
        out
    }
    pub fn trim(&self) -> &str { text_slice(self.bytes().trim()) }
    // split_owned/lines/split_whitespace/trim_start/trim_end likewise
    pub fn strip_prefix(&self, prefix: &str) -> (&str)? { /* starts_with + slice */ }
    pub fn strip_suffix(&self, suffix: &str) -> (&str)? { /* ends_with + slice */ }
}
```

(If the unchecked view is not wanted inside `strings`, each forwarder can use
`strings::validate`/`to_str()?` with an internal error-free wrapper; the invariant is what
matters.) A single generic `Text` interface with an associated view type is the other acceptable
shape, but Grail has associated types (`lib/iter.grl:19`) without a generic
lifetime-parameterised view form, so the forwarder set is the cheaper concrete step.

**Evidence.** `lib/strings.grl:134` (`impl [u8]`, 23 methods) and :520 (`impl str`, 10 methods);
`&str` passes for a shared `&[u8]` view (`compiler/native.grl:50940–50947`), the reverse needs
the UTF-8 check and mutable byte views are refused (`compiler/native.grl:51003–51009`), so the
`str` block exists only to return `&str`/`string` instead of `&[u8]`/`u8[]`; every duplicated
pair is listed above with its line numbers.

**Cost.** Eight forwarder bodies plus two methods, one internal text-view helper; no public
signature changes and no allocation added; existing string tests (`compiler/tests/strings.grl`,
`tests/string_paths.grl`, `tests/native-cases.json` string cases) stay the regression net.

**Alternatives considered.** (a) Delete `impl str` and rely on `&str`→`&[u8]` coercion —
rejected: callers would get `&[u8]` slices/`u8[]` instead of `&str`/`string`, losing the text
type at every split/trim. (b) Keep both blocks as-is — rejected: each fix lands twice and the
two APIs can drift. (c) Generic `Text` interface with `Self::Slice` — deferred until the
language has a view-returning associated type form (or a sufficient lifetime-parametric
associated type); the forwarders deliver the "written once" property now.

**Revisit when.** A third text view (`Utf8String`, if kept) makes an interface cheaper than
forwarders, the language gains GAT-like view associated types, or the unchecked view in the
forwarder is judged too sharp and a checked wrapper shows measurable cost.

## D7: published effects and the cap lattice

**Decision.** Effects are always part of the published interface: every function has a computed
effect summary in the `.iface` (`facts` record plus the declaration `effects` row), and callers
rely on that summary; a `@...` attribute is only an upper-bound promise the provider commits to
keep (a compatibility obligation), not the source of the fact. A changed computed fact is a
changed interface surface and rechecks dependents (the existing `facts` digest does this).

The primitive effects are the five the solver already propagates: `alloc`, `panic` (fail/trap),
`block`, `suspend`, `host`; plus the determinism hazards `static`, `atomic` (synchronization),
`unsafe`, `float_bits` (`DET_STATIC`, `DET_ATOMIC`, `DET_UNSAFE`, `DET_FLOAT_BITS`;
`compiler/native.grl:43860–43864`). `entry` is a caller obligation, not an effect. Named caps
over them:

| Attribute | Cap | Implication rules |
| --- | --- | --- |
| `@no_alloc` | ¬alloc | — |
| `@no_panic` | ¬panic | — |
| `@no_block` | ¬block | — |
| `@no_suspend` | ¬suspend | implies `@no_block` (every blocking wait suspends a green task; also refuses `host::yield_now`) |
| `@no_host` | ¬host | — |
| `@deterministic` | ¬host ∧ ¬static ∧ ¬atomic ∧ ¬unsafe ∧ ¬float_bits, and no unclaimed foreign/indirect call | — |
| `@pure` | `@deterministic` ∧ `@no_block` ∧ `@no_suspend` ∧ `@no_host` plus signature restrictions (no `&mut`/`FnMut` parameters, no `unsafe` fn) | implies every cap above |
| `@bounded(N)` | loop proof obligation (not an effect summary) | — |

Callable bounds use the same six atoms (`Fn<no_alloc, no_block, drop(no_block)>`,
`Fn<deterministic>`, `Fn<pure>`); `Fn<pure>` is the same conjunction. Publish the implication
table above in the reference so a reader can derive which promises a callee must satisfy.

**Evidence.** `.iface` `effects` row is always rendered (`compiler/native.grl:89856–89880`),
`iface_emit_facts` writes the computed `facts` record (`:92467`); summaries, interface files
and `--report effects` are documented at `docs/design/effects.md:188–224`, `315–337`, `339–367`;
the solver tracks `fx_alloc`, `fx_panic`, `fx_block`, `fx_suspend`, `fx_det`, `fx_host`
(`compiler/native.grl:44026`, `:45381`); determinism causes are
`compiler/native.grl:43860–43864`; `@pure` maps to `CALL_DET | CALL_NO_BLOCK | CALL_NO_SUSPEND |
CALL_NO_HOST` (`:18209–18215`) and sets `claimed_block |= 7; deterministic |= 3`
(`:32257–32262`); callable atom names are at `:18161`; the reference table is
`docs/reference.md:806–825`, callable bounds `:827–846`, `@no_block` ⇒ `nonblocking` at `:1105`;
the rare attribute counts are `@pure` 11, `@deterministic` 10, `@no_host` 9 across `*.grl`
(`@pure` and `@no_host` absent from `lib/`), so adopting the lattice is cheap.

**Cost.** The interface already carries both declaration bits and computed facts; the work is
the published rule (reference §8 rewrite), exposing the computed summary as the semver-visible
surface, and keeping parsing/attributes as-is. No runtime cost and no migration of existing
attribute spellings. If a future proof splits `suspend` from `block` in the data model, the
implication table above is the one place to update.

**Alternatives considered.** (a) Make attributes the source of truth and drop inference —
rejected: every internal helper would need annotations, and C/interfaces already rely on
inferred facts (`docs/design/effects.md:315–337`). (b) Keep `@pure`/`@deterministic` as separate
proof engines — rejected: the compiler already lowers `@pure` onto the same claims, and only the
name and signature restriction differ. (c) Add `clock`/`random` as separate primitives now —
deferred: `host` and the determinism hazards cover today's proofs; split them when a caller
needs to promise deterministic time/randomness separately.

**Revisit when.** A consumer needs to rely on a computed effect without rebuilding when it
changes (a stronger promise than today's facts), a new primitive effect is added (e.g. split
`clock`/`random` out of `host`), determinism stops being one cap over the DET causes, or a
separate-compilation interface wants per-effect facts beyond `alloc/fail/block/suspend/host`.

## D9: one handle protocol and one deadline spelling

**Decision.** Every spawn handle follows one protocol:

- `join(self) -> R` — consuming; waits and returns or raises according to the owner's
  containment rule.
- `try_join(self) -> TaskFailure!R` — consuming; the failure is the value (must-handle).
- `is_finished(&self) -> bool` — non-consuming completion poll where the runtime can answer
  without consuming or blocking.
- `detach(self)` — only on an un-scoped owning handle (`Thread`), where abandoning is safe.

Concretely: `Thread<R>` already has all four; `Task<R>` has `join`/`try_join` and needs
`is_finished` if a non-consuming poll is wanted; `ScopedThread<s, U>` needs `try_join` and
`is_finished` (its `join` exists); `Job<R>` needs `try_join` (reusing the task outcome type) and
`is_finished` if `Job` is to match `Task`; its drop-waits contract is documented, not a method.
Drop behaviour stays per owner and is documented: `Thread`/`ScopedThread` join on drop (`Drop`
at `lib/thread.grl:108`, :409), dropping a `Task` abandons it and the enclosing scope waits
(`rt_task_abandon`, `compiler/native.grl:85438`), dropping a `Job` waits and discards the result
(`rt_job_wait`, :85445). Deadlines use `_until(deadline: time::Instant)` in `sync` and `chan`
(and `thread::sleep_until`); `net`/`socket` use `timeout_ms: u64` — make the convention explicit
in the reference (either relative ms as the only I/O timeout form, or add `_until` twins; do not
add a third spelling).

**Evidence.** Current methods: `Thread<R>` — `is_finished` (`lib/thread.grl:220`), `join` (:227),
`try_join` (:243), `detach` (:264), `Drop` (:108), `spawn` (:129); `ScopedThread<s, U>` —
`join` only (:483), `Drop` (:409), created by `Threads::spawn` (:425) / `thread::scope` (:451);
`Task<R>` — `join` (`compiler/native.grl:60462`), `try_join` (:60482), dispatch (:68501–68509),
drop abandons (:85438), scope waits (`task_scope_builtin` :60189); `Job<R>` — `join`
(`compiler/native.grl:60129`), dispatch (:68510–68515), drop waits (:85445), `pool::spawn`
(`lib/pool.grl:325`). Deadlines: `lib/sync.grl:146,254,268,358,427,465,531`;
`lib/chan.grl:577,591`; `lib/thread.grl:290`; `net`/`socket` timeouts at `lib/socket.grl:316,362`.
`par_chunks_mut_at` (`lib/pool.grl:135`) vs `par_chunks_mut` (:127) is the in-progress twin.

**Cost.** Add `try_join`/`is_finished` on `ScopedThread` (`lib/thread.grl`) and on `Job`
(compiler dispatch + either a runtime wait-poll or a library wrapper), plus reference §10
updates (`docs/reference.md:947–1010`). Existing call sites keep working. `Task`'s outcome type
is already synthesized (`task_outcome_type`, `compiler/native.grl:60499–60506`), so `Job` can
reuse it rather than add a new type.

**Alternatives considered.** (a) Give every handle all four methods including `Job::detach` —
rejected: a detached pool job has no owner for its result and leaks or needs a different
ownership rule; `detach` remains for `Thread`. (b) Keep per-type surfaces and just document
them — rejected: the inconsistency is what makes callers guess (`Thread` offers `is_finished`
while `Task` and `Job` do not). (c) Convert `pool::Job` to `Task` — rejected: pool jobs are
`Send` work-stealing jobs with a different failure/ownership cost; keep the types, align the
protocol.

**Revisit when.** A handle type cannot answer `is_finished` without consuming or blocking (or a
new handle family, e.g. a child process, joins the spawn surface), or a deadline API needs a
non-`Instant` clock form; then extend the protocol table in the reference rather than adding
one-off methods.

## D10: map methods resolve with the map type

**Decision.** Keep one map interface (`[K: V]`) and make its methods independent of a
`use hashmap;` import. Compiler change: load `hashmap` implicitly like `core` and `scalar`
(`compiler/native.grl:40192`) in every module, not only scripts: remove the `is_script` gate
from the `writes_map` branch (`:40252`, `:40280–40285`) or add `hashmap` as a third entry in the
implicit loop at `:40192` when `lexer::writes_map(text)` (`compiler/lexer.grl:312`) is true. The
map spelling is compiler syntax — `[K: V]` interns `hashmap::Map` at `:24567` and the
compiler-owned methods (`map_call`, `:71190–71225`) cannot work without the `hashmap::map_*`
helpers (error at `:71193`) — so depending on a user `use` for it is the leak. `use hashmap;`
stays for the extra free functions/seed constructors only (`hashmap::with_seed`,
`lib/hashmap.grl:160`).

**Evidence.** `[K: V]` → `named_type("hashmap", "Map", ...)` (`compiler/native.grl:24567`);
`map_call` / `map_new` (`:71190–71225`) dispatch to `map_len` (`lib/hashmap.grl:177`), `map_get`
(:256), `map_insert` (:265), `key_at` (:269), `value_at` (:272), `entry_at` (:277),
`with_seed` (:160). Auto-load today is script-only: `is_script := (in_std_dir(&c, file) == 0) &&
(h.module.len() == 0)` (`compiler/native.grl:40252`), then `!mod_known("hashmap") &&
lexer::writes_map(text)` (`:40281`); therefore `bench/hashmap.grl:4`'s `use hashmap;` is
redundant in that script, while a declared module (`module name;`) that writes `[K: V]` without
`use hashmap;` reaches `:71193` ("map operation needs its standard library helper"). Library
modules that use maps import it explicitly (`lib/json.grl:15`, `lib/concurrent_map.grl:3`);
`docs/stability.md:126` lists only `core`/`scalar` as the auto-loaded prelude and :128 lists
`hashmap` with the collections.

**Cost.** One condition in the module-closure loop (`compiler/native.grl:40280`); no new
syntax, no runtime change, no library change. Add one declared-module test with `[K: V]` methods
and no `use hashmap;`; existing `use hashmap;` lines stay valid. If `writes_map` is used on
declared modules, a module that only names a map type through a signature still loads `hashmap`
because its provider already does (the provider's `[K: V]` spelling triggers it), so the rule
holds transitively.

**Alternatives considered.** (a) Keep `use hashmap;` required, documented on `[K: V]` —
rejected: a built-in type spelling that does not include its own operations. (b) Expose map
operations as compiler built-ins with no `hashmap` module at all — rejected: `hashmap::Map` is a
real library type with methods, `with_seed`, and `concurrent_map`/`btree` already share the
interface. (c) Make every module `use hashmap;` implicitly unconditionally — acceptable second
choice; the `writes_map` gate keeps link sets minimal.

**Revisit when.** A second map backing becomes the default for `[K: V]`, or the compiler gets a
real prelude/interface auto-link mechanism that supersedes the hard-coded implicit module list
(then fold `core`, `scalar`, `hashmap`, and the method-name auto-loads into that mechanism).

## D11: one owned text type (`string`, not `Utf8String`)

**Decision.** `string` is the single owned, heap-allocated, validated UTF-8 text type; `&str` is
its borrowed view. `Utf8String` adds no invariant `string` lacks, so remove it and move its
unique character-level operations onto `string`/`str`. Concrete merge path:

1. Keep `lib/strings.grl` as the byte/text method home; add the genuinely useful `Utf8String`
   operations that are missing on text: `slice_chars` by character boundary returning an error
   (`lib/utf8.grl:142`), `char_count` (`:118`), `to_ascii_upper`/`to_ascii_lower` (:162/:165),
   `to_upper`/`to_lower` (:186/:192), `replace` (:156), `starts_with`/`contains` (:207/:210),
   `same` (:126). Some already exist on `[u8]` and therefore serve text via the shared view
   (`lib/strings.grl:319` `char_count`, :344 `slice_chars`, :365 `to_text_lossy`).
2. Replace uses of `utf8::Utf8String` with `string`/`&str`: `lib/utf8.grl` (42 token occurrences
   on 39 lines) and `tests/v04_stdlib_additive.grl:346–361`; keep the checked byte→text entry as
   `utf8::from_bytes` returning an `Error!string` (or fold into `strings::decode`,
   `lib/strings.grl:43`).
3. Delete `Utf8String` from `lib/utf8.grl` and the compiler's E6131 private-storage special case
   (`compiler/native.grl:52093`, :52131; `compiler/explain.grl:227`), and drop the `Utf8String`
   mention in `docs/stability.md:129`.

**Evidence.** The reference is correct: `&str` is a borrowed validated UTF-8 view, `string` an
owned UTF-8 buffer (`docs/reference.md:135–141`). The compiler enforces it: literals/raw strings
are UTF-8-checked (`compiler/native.grl:50011–50015`, :58079, :58196); bytes become text only
through the check (`refuse_text_bytes` :51003–51009; `strings::validate`/`decode`
`lib/strings.grl:31,43`) or the `unsafe` escapes `to_str_unchecked`/`into_text_unchecked`
(:69018–69035); f-string output with a byte-writing hole is checked (`utf8_safe` :57401,
check :57315, :57422); `s += t` accepts text only (:82701–82718). `lib/utf8.grl:7–20` itself
says `string` is owned UTF-8 validated at boundaries and "a validated value is a promise about
[the byte-slice string], not a replacement for it"; `from_text(string) -> Utf8String` is
infallible (`:85/:90`) because the invariant is already the language's. Its private field is
protected by a compiler special case (`compiler/native.grl:52093`, :52131; `E6131` in
`compiler/explain.grl:227`), not by a distinct language invariant.

**Cost.** One library file (42 token occurrences, 39 lines), one test file (`v04_stdlib_additive.grl`),
two compiler special-case blocks and one diagnostic string, one stability doc line. No runtime
or type-checker change beyond removing the special case. Keeping both costs a permanently
smaller second text API and a compiler special case that every future text feature must
consider.

**Alternatives considered.** (a) Keep `Utf8String` as a distinct view type over `string` and
rename `string` to raw bytes — rejected: contradicting the implemented and documented
invariant, breaking every text call site, and the compiler would still need validation at
boundaries. (b) Keep `Utf8String` as a deprecation shim (alias/forwarder) for one release —
acceptable transition if external packages use it, but not a reason to keep the duplicate
invariant. (c) Move all text methods to an interface as in D3 — orthogonal; D11 is about the
owned type, D3 about the method surface.

**Revisit when.** `string` stops being validated by construction (for example, a zero-copy
unchecked byte view becomes the default text), Unicode case-folding tables ship and a separate
validated type gains a real representation/performance advantage, or `utf8.grl` is extracted as
a standalone package with its own ABI.

## D13: field defaults as the single source for struct defaults

**Decision.** Field defaults (`height: u32 = 0`) are the single source of default values for
named structs. `@derive(Default)` generates an inherent `default() -> Self` from the same field
defaults: emit `Self { ... }` relying on declared defaults for fields that have them, and use
the field type's `Default` for fields without a declared default (current compiler behavior).
Keep the `default::Default` interface (`lib/default.grl:5`) for generic bounds (`T: Default`)
and for types without struct-literal syntax (scalars, `string`, vectors, options, maps, `^T`).
`Config { width: 1920, .. }` remains literal-fill from **declared defaults only**
(`compiler/native.grl:52178–52188`), and `base with { f: v }` remains record update copying the
remaining fields (`:52044`, `:75490`); neither is a defaulting mechanism. The published rule:
for every field with a declared default, `T::default()` and `T { .. }` agree; a field without a
declared default can be filled by `@derive(Default)` through its type's `Default`, while
`T { .. }` refuses it.

**Evidence.** Reference §2 :149–152 (field defaults; `Config { width: 1920, .. }` fills only
declared defaults), §4 :334 (`base with { ... }` copies updated fields), §5 :544
(`@derive(Default)` "uses field defaults or `Default`"); compiler rule `..` uses declared
defaults only :52178–52188 and rejects `..base` spelling :52188; `base with` :52044/:75490;
`@derive(Default)` emission `dr_default_block` :41723–41840 skips fields with declared defaults
and calls `dr_default_expr` :41550–41672 for the rest (records/enums emit `Type::default()`,
primitives emit literals, options `None`, maps `[:]`, vectors empty); `lib/default.grl:5` is the
`Default` interface and :95 is `unwrap_or_default`.

**Cost.** Zero if the current derive behavior is kept and only documented (recommended); if
`T { .. }` were extended to fall back to field-type `Default`, a small change to literal fill
around `:52178–52188` plus tests, but that would make `T { .. }` and `T::default()` differ in
what they accept. Keeping `Default` for generic bounds costs nothing.

**Alternatives considered.** (a) Remove struct field defaults entirely and use `Default` only —
rejected: defaults in the struct declaration are the readable place for protocol/layout
defaults (`height = 0`) and are already used in literals. (b) Make `{ .. }` consult `Default`
for undeclared fields too — rejected: `{ .. }` would silently accept fields whose defaults live
in another type/impl, hiding a missing `= expr`. (c) Remove `@derive(Default)` and require
manual `impl Default` — rejected: derive already emits the inherent method and interface impl
with no boilerplate.

**Revisit when.** Generic construction needs a `Default` bound on structs whose fields lack
declared defaults, or a non-`Default` field type needs a default that cannot be written on the
field; then align `{ .. }` and `T::default()` in one rule change.

## D16: one public TCP API (`socket`), `net` internal

**Decision.** Make `socket` the single public TCP/UDP API: `socket::Stream`, `Listener`,
`Datagram` over `ip::Ip` (IPv4 and IPv6, dual-stack `v6_only`, UDP, explicit per-call timeouts),
because it is the only stack with IPv6/UDP and it already backs `lib/dns.grl`. Demote `net` to
the runtime-internal IPv4/static-link transport: remove `TcpStream`/`TcpListener` from the
public surface (or keep them as deprecated aliases to `socket`'s types if a transition is
needed) and migrate the remaining users — chiefly `lib/tls.grl` (`net::connect`,
`net::TcpStream`) and the two `tests/concurrency/net_full_duplex*.grl` programs — to
`socket::Stream`/`socket::connect`. Keep `net`'s libc-free implementation available only if a
static-without-libc release target remains a requirement; in that case it is an internal
transport behind the same public API, not a second documented TCP surface.

**Evidence.** `lib/net.grl:5–15` header: TCP over the runtime's socket layer, IPv4 dotted
quads only, no name lookup; types :18 `TcpStream`, :23 `TcpListener`;
`bind`/`connect`/`accept` carry no timeout. `lib/socket.grl:8–24` header: TCP and UDP over IPv4/IPv6 through
libc's socket calls (`extern "C" lib "c"`), calls `net` "AF_INET only, and static-link
friendly", and is not available in static cross builds without a sysroot; types :95/:100/:108 (`Stream`/`Listener`/`Datagram`), constructors :316/:362/:407/:427,
stream methods :435–530 carry `timeout_ms`. Users: `lib/tls.grl:3,829,830,837` uses `net`;
`lib/dns.grl:8` uses `socket`. Tests: `tests/concurrency/net_full_duplex.grl`,
`net_full_duplex_windows.grl` and 7 `tests/native-cases.json` cases use `net`
(`net-loopback-connect-accept-read-write`, `net-bind-loopback-duplicate-and-sigpipe`,
`net-stream-unclosed-refused`, `net-streams-popped-vector-refused`,
`net-streams-consuming-loop`, `tls-local-server-verification-pair`,
`task-cancelled-read-is-not-eof`); `tests/concurrency/idle_wait_sockets.grl` and 6 cases use
`socket` (`socket-datagram-unclosed-refused`, `socket-close-failure-is-reported`,
`stdmap-ipv6-sockets`, `stdmap-dns-stub-resolver`,
`stdmap-dns-tcp-length-prefix-split-across-segments`, `idle-fd-wait-costs-no-wakeups`). Both
appear in `docs/stability.md:132` and `book/chapters/standard-library.md`.

**Cost.** Port `lib/tls.grl` (3 `net::` references; `TcpStream` methods overlap `socket::Stream`,
so a type/constructor switch plus timeout parameter is the bulk), 2 `.grl` tests and 7 JSON cases
to `socket` (or keep compatibility aliases), update `docs/stability.md`, the book chapter and
`docs/reference.md`; rename `TcpStream`/`TcpListener` to `Stream`/`Listener` or provide aliases.
gRPC/loopback tests need timing params (socket takes `timeout_ms`). If static-without-libc is a
target, keep `net` behind the public `socket` names as a conditional backend.

**Alternatives considered.** (a) Keep `net` as the public API and add IPv6/UDP to it — rejected:
`net` deliberately goes through `host::tcp_*` and stays libc-free/IPv4-only; extending it
reimplements `socket`. (b) Keep both public, document when to use which — rejected: the audit's
two-implementations-of-one-job finding, and every new TCP user must choose. (c) Delete `net`
outright without migration — rejected: `tls` depends on it today and static builds need its
libc-free path.

**Revisit when.** A release target must link without libc (then `net` returns as the supported
public transport or `socket` grows a runtime-backed mode), or IPv6/UDP is dropped as a
requirement and `net`'s smaller surface is preferred.

## D17: `math_glibc` stays a documented reference implementation

**Decision.** `math` is the only public math API. `math_glibc` remains a public module but is
documented as the reference implementation (Extra/Unstable, per `docs/stability.md:148`), not a
second public math surface: keep `exp`/`log2`/`pow`/`sin`/`cos` `pub` so the parity tests can
call them across the module boundary, publish only `math` in the reference, and add no API to
`math_glibc`. If a later cleanup wants it internal, first move the two bit-exact test cases into
the module or behind a test-only wrapper. Least cost is to keep it public and documented.

**Evidence.** `lib/math_glibc.grl` public functions: `@no_block pub fn exp` :917, `log2` :983,
`pow` :1218, `pub fn sin` :1901, `cos` :1922; `fma` :21 is private. `lib/math.grl:3` imports it
and calls `math_glibc::exp` :48 and `::log2` :158 (not `pow`); its public surface is the
`f64`/`f32` methods (`impl f64` :1497) and constants (:9–14). Two
`tests/native-cases.json` cases depend on it directly for bit-exact checks:
`math-glibc-exp-log2` (name line 23177, source :23178; `math_glibc::exp` once and `::log2`
twice) and `math-glibc-pow` (name :23856, source :23857; 48 `math_glibc::pow` calls); no test
or library calls `math_glibc::sin`/`cos`. `docs/stability.md:148` already classifies it as
Extra/Unstable, "candidate for extraction to a standalone package before 1.0"; `lib/math.grl:45`
notes fdlibm's `exp` differs from glibc in the last bit on some inputs, which is why the
reference module exists.

**Cost.** Keeping it public and documented: zero code changes; one reference note and one
stability line already present. Making it internal: rewrite or relocate 2 test cases (51 call
sites inside their sources) and lose an independent parity check unless a test surface is
added; extraction to a package is a separate packaging task.

**Alternatives considered.** (a) Make `exp`/`log2`/`pow` private now — rejected: the two test
cases call them from an entry script, so it breaks the bit-exact tests for no user-facing gain.
(b) Delete `math_glibc` and use fdlibm only — rejected: the parity tests pin host libm's exact
bits (including NaN sign differences), and `math` intentionally routes `exp`/`log2` through
glibc. (c) Publish `math_glibc` as a second stable math API — rejected: the stability table
already marks it extraction-candidate/Extra.

**Revisit when.** `math_glibc` is extracted to a standalone package (the stability plan), the
bit-exact tests are rewritten to call through `math`, or a public accuracy guarantee for
`math_glibc` is desired (then document its contract and stability tier).
