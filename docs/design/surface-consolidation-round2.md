# Surface consolidation round 2: one glyph, one role

Status: **proposal, no implementation**. Base commit `99b4678aa` (2026-12-18); downstream
counts measured on abundance `dc702b036`, mothership `79145e2`, agent `17f1f612` (pinned to
older Grail toolchains, see §6). Builds on [surface-consolidation-audit.md](surface-consolidation-audit.md)
(D1–D17) and [consolidation-decisions.md](consolidation-decisions.md); this round reverses two
of that audit's verdicts (D5's `@` allocation, §3 `^`) on new evidence, and confirms the rest
against the live tree rather than the audit text.

Method: every claim below was re-run with `rg` on HEAD. Counts are `rg -o` token counts over
`*.grl` in the stated scope; they include comments and string literals, so they are upper
bounds for a parser-aware codemod. Scoped counts are in §6.

## 0. Rule, and why now

The test is the one from [simplification.md](simplification.md): if two forms have the same
contract, cost, failure behavior and useful contexts, prefer one; if they differ, state the
difference in one sentence. Round 2 adds the glyph version of the same rule: **if two glyphs
share a position, a reader pays the disambiguation on every read, forever.** A rename is paid
once. That asymmetry only favors renaming inside the pre-1.0 window, where a `0.minor` release
may break source with migration notes and a diagnostic naming the replacement
([stability.md](../stability.md) §1); at 1.0 the syntax freezes for all `1.x`. This round is
therefore bundled into the first minor after the 0.9.0 downstream train settles (one forced
migration per release train, §6.2) and deliberately excludes anything that needs its own design
cycle (§4.4).

Honest limit, stated once: renaming glyphs does not remove concepts. Attributes, effects,
comptime forms, boxing and XOR all survive with the same semantics. The value is (a) deleting
the *second spelling* of each mechanism while the migration machinery is already running, and
(b) positions stop being ambiguous (today `@word` needs a lookup table of five roles; after
this round the glyph alone says which universe). If (a) were not bundled, the glyph move alone
would not be worth its churn.

## 1. Glyph allocation

| Glyph | Round-2 role | Today |
| --- | --- | --- |
| `@` | Comptime: forms, calls, value generics, field projection | Five roles (audit D5): attribute, effect, comptime form, `<@N>`, `x.@f` |
| `$` | Attributes and effects on declarations, incl. sim markers | — (not in identifiers: `letter()` in `compiler/lexer.grl` excludes `$`; sampled uses are inside strings only). `#` was the candidate here and is dropped: it is already the raw-string fence (`r#"…"#`, `compiler/lexer.grl:808`) — the D-session's objection, adopted |
| `^` | Prefix box (`^T`, `^expr`, `^dyn`) and XOR/`^=` — position-disjoint, audit §3 verdict restored | XOR, `^=`, and prefix box (unchanged) |
| `comptime` keyword | **Deleted** | Comptime forms (dual-accepted with legacy `@`) |
| `const` word | Module constants only: `const NAME: T = …` | Constants and `<const N: u64>` value parameters |

`?` is deliberately not in this table — **decision: no change**, including rejecting the
obvious restructure (`T?` → `Option<T>`). Every `?` role means the same concept —
absence/failure — in a disjoint position: `T?` is the type that may be absent
(`docs/reference.md:737`), `x?` propagates absence/failure, `x ?? y` substitutes on
absence (`??` is one lexer token, `compiler/lexer.grl:121`). The type/expression grammars
never collide, nesting is explicit (`(T?)?`, `(x?)?`), and the one ambiguous grouping
(`&T?`, `^T?`, `T??`) is a loud hard error, never a silent misread — a parenthesization
rule learned once and compiler-enforced ([simplification.md](simplification.md)). `Option<T>`
was considered and rejected: it breaks the suffix pair the type system is built around —
absence `?` in `T?`, failure `!` in `E!T` — in exchange for clearer rare nesting; it is
markedly more verbose in the signatures everyone reads most (`-> u64?` vs `-> Option<u64>`);
the name is common user territory (test programs already define their own `enum Option<T>`,
`compiler/tests/generic_types.grl:6`), so a builtin `Option` would need a shadow rule for a
collision `T?` never has; and that the compiler synthesizes `.option::Option<T>` internally
(`compiler/native.grl:24467`) is an implementation detail that argues nothing about surface
spelling. Making `?` a primitive internal type kind was likewise considered and rejected:
synthesizing `.option::Option` as an ordinary two-member enum
(`compiler/native.grl:62600`) is the same pattern as `.union`/`.result`/`.outcome`,
reusing enum construction, matching, layout incl. niche optimization
(`compiler/types.grl:415`) and structural interface rebuilding
(`compiler/native.grl:87944`); a bespoke optional kind would duplicate that machinery for
zero surface gain — users and diagnostics already see `?`. (Consistently internalizing all
structural types at once would be a compiler-internal refactor with no language payoff;
out of this round's scope.) Frequency agrees: `?` is the hottest syntax in every tree measured (abundance
`src/` 5,081 raw `?` chars, agent `borg/src` 4,426), against Rust/Swift momentum. Revisit
trigger: a fourth `?` role appears, or grouping diagnostics show real confusion in the corpus.

### 1.1 Before → after, per construct

| Construct | At HEAD (0.9.0) | Round 2 |
| --- | --- | --- |
| Declaration attribute / effect | `@derive(Error)`, `@no_alloc @no_panic`, `@c`, `@packed`, sim markers `@action` | `$derive(Error)`, `$no_alloc $no_panic`, `$c`, `$packed`, `$action` |
| Comptime conditional / loop / assert / embed | `comptime if`, `comptime for`, `comptime assert(…);`, `comptime embed("p")` (legacy `@if`/`@for`/`@assert`/`@embed` still parsed) | `@if`, `@for`, `@assert(…);`, `@embed("p")` — keyword forms deleted |
| Comptime expression / call | `comptime (2 + 3)`, `comptime make()` (legacy `@(2 + 3)`, `@make()`) | `@(2 + 3)`, `@make()` |
| Value generic parameter | `<const N: u64>`, `<const B: bool>` | `<@N: u64>`, `<@B: bool>` |
| Field projection in reflection loop | `f.get(x)` (legacy `x.@f` still parsed) | `x.@f` — `f.get(x)` deleted |
| Heap box | `^T`, `^expr`, `^dyn I`, `^Fn(…)`, `^|x| …` | unchanged (§6.1 fact 2) |
| XOR | `a ^ b`, `a ^= b` | unchanged |
| Callable retention | `Fn<keep>(…)`, alias `keep Fn(…)`, `f: keep F` | `Fn<keep>(…)` only (§2, A2) |
| Formatted string | `format("…{}…", a)`, `f"…{a}…"` | `f"…{a}…"` only (§2, A3) |

Same-shape example (the migration case pinned at `tests/native-cases.json:29412`,
`comptime-legacy-at-forms-still-accepted`, rewritten in §5 phase 1):

```grl
// At HEAD both spellings parse; the left column is what downstream writes today.
@if ON { fn picked() -> u64 { return 4; } } else { fn picked() -> u64 { return missing_legacy(); } }
@assert(ON, "legacy assert holds");
fn old_generic<@N: u64>(x: u64) -> u64 { return x + N; }
fn old_sum(v: &P) -> u64 { mut t := 0; @for f in fields(P) { t = t + v.@f; } return t; }
static OLD: u64 = @make_old();
fn main() { println("{}", @(2 + 3)); }
```

```grl
// Round 2: identical text. What changes is the rest of the language around it:
// attributes become $derive/$no_alloc (# dropped: raw-string fence; boxes stay ^),
// and the comptime keyword,
// <const …> and f.get(x) stop parsing (errors name the @ replacement).
```

## 2. Tier A — nix outright (no unique value)

Each item passes the test independently: same contract, cost and failure behavior as the
survivor, in every context the deleted form appears in.

### A1. Invert the D5 dual acceptance: keep `@` comptime, delete the `comptime` keyword

0.9.0 moved comptime to a keyword but kept the legacy `@` grammar parsing
(`compiler/native.grl:37883` `x.@f` note, `:50535`, `:72824` `@expr`, `:77226` `@if`/`@for`;
`tests/native-cases.json:29412`), pinned by exactly one migration case. Re-counted with the
broader `@(if|for|assert|embed|build|expr|scale)[ (]` pattern (D-session recount): abundance
`src/` 2,661 legacy `@`-forms and zero keyword forms, agent `borg/src` 32 and zero,
mothership `src/` 81 and zero; the grail tree has 74 keyword forms and 4 legacy (§6).
Downstream pins (27add3cd…, 45381de3…) predate D5, so incumbency proves only that dual
acceptance made migrating unnecessary — the codemod is symmetric in either direction
(abundance's 2,397 generated `@assert` lines are one template edit either way), and that
argument is struck from this proposal. Direction is chosen on end-state merits alone: the
owner reads `@if`/`x.@f`/`<@N>` as strictly better than `comptime if`/`f.get(x)`/`<const N>`
(Zig precedent, one glyph), and reversing D5 knowingly re-pays its cost (56 files, 7 book
chapters, LSP/VSCode grammar, ~1.5h bootstrap reseed — routine now per the D-session).
Delete: `comptime if/for/assert/embed/expr` keyword forms, `<const N: u64>`, `f.get(x)`
projection. Restore as the only forms: `@if/@for/@assert/@embed/@expr/@build()`, `@call`,
`<@N: u64>`, `x.@f`. Old keyword forms become errors naming the `@` replacement (the
`nonblocking` precedent, `compiler/native.grl:28642`).

### A2. Delete the `keep` prefix alias

Canonical `Fn<keep>(…)` property lists landed (audit D6); the prefix alias survives in the
reference ("the older prefix spelling `f: keep F` / `f: keep Fn(..)` is still accepted",
`docs/reference.md:561`, §5) and in `compiler/native.grl:32724,32850` and the
E6220 text in `compiler/explain.grl:257`. Code occurrences at HEAD: none in grail `*.grl` outside
comments (2 hits, both prose), 8 raw hits in abundance `src/` (comments included). One
grammar, one position: `keep` lives inside `<>` only.

### A3. Delete the `format()` builtin

`format("x = {}", x)` is `f"x = {x}"` — same stated equivalence in the compiler itself
(`compiler/native.grl:58190`, implementation `format_builtin` at `:58248`). Same cost, same
placeholder checking, same specs — proven in debate, not asserted: `format_builtin`
(`:58252`) and `fstring_text` (`:58065`) both build via `rt_new` into an owned string; both
parse specs with `parse_spec` (`:58385` for `format`'s `{:spec}`, hole specs at `:58135`)
into `format_arg`/`format_spec_value`, the shared sink the f-string comment at `:58050`
names ("formatted as `format` would"); and `format()` requires a literal first argument
(`:58366`), so no dynamic-format case exists to lose, while f-string holes (`{x:.3}`) cover
every live spec site (e.g. `compiler/tests/float_precision.grl:317`). Sites: grail 44 raw (41 code after removing 3 native.grl
comments), abundance `src/` 40, mothership `src/` 8, agent `borg/src` 4; concentrated in
`lib/debug.grl:12–78` as mechanical `format("{}", x)` → `f"{x}"`. Keep `println` (zero-alloc
streaming is unique value a string-building f-string does not have) and keep f-strings
(arbitrary-expression holes). Deleting `format()` also deletes one builtin name from the
predeclared namespace; a user `format` method (e.g. `time`/`ip` `format(&self)` in
`lib/time.grl`, `lib/ip.grl`) is unaffected — different namespace, stated here so nobody
"fixes" those. Debate outcome: the D1–D17 session conceded A3 after verifying
the citations above at HEAD — no counter-example spec construct (f-string holes are
strictly more expressive; literal-only first argument); deletion adopted, pending the
downstream call-site grep (sites already counted in §6.1).

### A4. Delete `utf8::valid_view` and the deprecated `strings::decode` alias

`utf8::valid_view` (`lib/utf8.grl:56`, `&[u8] -> Error!(&a str)`) is a duplicate of
`strings::validate` (`lib/strings.grl:32`, `&[u8] -> Utf8Error!(&a str)`) with a strictly
weaker error: `utf8::Error::InvalidUtf8(u64)` carries the offset only, while
`strings::Utf8Error` carries `valid_up_to` **and** `error_len` — the stream case ("wait for
more bytes") is inexpressible through `valid_view`. Same check, same no-copy cost. Sites: 3
in grail, 0 downstream. Keep `utf8::Error` itself where it earns its keep: `slice_chars`
(`NotCharBoundary`, per-offset refusal) and ASCII `to_upper` (`UnmappableCase`) have no
`strings` twin. Same pass, same file pair: delete `strings::decode`
(`lib/strings.grl:58`, already `@deprecated("use bytes.decode_utf8()")`); the method spelling
is the survivor.

### A5. Delete the `@strict;` module spelling

Three switches turn one knob: `$strict;` (module), `$strict` (declaration),
`--strict-refinements` (whole-program builder policy; `compiler/cli.grl:9077`,
`docs/reference.md` §8). Declaration and CLI serve different principals — author intent per
function vs CI policy per program — and both stay. The module form is the redundant middle:
any module it would cover can carry the declaration form on its functions, and a program-wide
rule belongs to the CLI. Implementation: `compiler/native.grl:46881` (module form),
`:41215` (documented behavior). Corpus: 0 code uses of `@strict;` in grail `*.grl`
(the 16 raw `@strict` hits are mostly `native.grl` comments plus the one declaration-form
case at `tests/interfaces/strictgen.grl:9`), 0 downstream. With the glyph move it becomes
`$strict` declaration-only; `@strict;` errors naming `$strict` on the declaration or
`--strict-refinements`.

## 3. Tier B — merge mechanisms (keep the capability, one mechanism)

### B1. Replace text-scan auto-linking with type-attached resolution

`compiler/lexer.grl:171–185` still decides module linking by scanning source text:
`vecs_methods()`, `strings_methods()`, `pool_methods()`, `math_methods()` return method-name
lists, and `compiler/native.grl:40686,40706–40716` links the module if any name is mentioned
— the lexer comment states plainly that "a mention in a comment or a string answers yes too".
A program's dependency set today depends on its comments. The decided fix for maps (D10 in
[consolidation-decisions.md](consolidation-decisions.md): `[K: V]` methods resolve with the
map type; `hashmap` becomes implicit like `core`/`scalar`) generalizes: a method on a
built-in or library receiver type resolves with that type, no text scan, no invisible
linking. User-visible gain is negative-space only — programs stop carrying modules they
merely mention — so this rides along with no call-site churn. Note `qualified_names`
(`compiler/lexer.grl:187`) already scans outside comments/strings and inside f-string holes;
B1 extends that discipline from "module named by path" to "method resolved by receiver".
Generalized once (D-session modification): one type-attached auto-link table extending the
D10 mechanism, not per-feature scans; build/link cost ~zero (same module set, different
trigger), and a dual-accept window's real pain is two resolution paths — the reason §6.2
keeps the window inside one release train.

### B2. Optional trims — only if already touching the file

- `pool::run(count, f)` (`lib/pool.grl:161`) vs `pool::range(count, 1, |i, _| f(i))`
  (`lib/pool.grl:205`): same results-in-order, same split-determinism. Sites: grail 11,
  abundance 23, mothership/agent 0. Honest counterweight: `run` *reads* better at a call
  site ("count jobs") than `range(…, 1, …)` ("pieces of grain 1"). This is spelling economy,
  not mechanism removal. Recommendation: leave the decision to whoever next edits
  `lib/pool.grl`; do not churn solo for it.
- Integer `pow` (`lib/scalar.grl`, eight per-type impls, e.g. `:113` u8, `:687` i64) vs `**`
  (`docs/reference.md` §4: right-associative exponentiation, `u32`-exponent shape matches
  `pow(self, exp: u32)` and traps identically). Code uses of integer `.pow(` at HEAD are
  ~0 (the 153 raw grail hits are mostly `native.grl` comments and float `pow`). **Float
  `pow` stays**: `lib/math.grl:1539` `f64.pow(f64)` has no `**` twin, and mothership `src/`
  alone has 178 float `.pow(` DSP sites (e.g. `dsp_core/generator.grl:31`). Any pow nix is
  integer-only, conditional on `**` accepting a `u32` exponent for signed bases too —
  verify that one case before deleting; keep `pow` if it does not. Low value either way.
- `min`/`max`/`clamp` on scalars: **keep**. They compose in 1–3 lines, but `clamp` carries
  a stated contract (bounds-in-order assert; NaN behavior differs int vs float,
  `lib/scalar.grl:837` f64) and `@no_alloc @no_block` claims that a caller-written
  composition would have to re-prove at every site. Earlier drafts of this round suggested
  trimming them; on inspection the contract is the unique value. Do not nix.

**Owner decision: out.** `pool::run` and integer `pow` stay as they are; no signed-`**`
check is commissioned and neither trim rides along with the glyph move. (Float `pow` stays
regardless, per above.)

### B3. Capture lists — decided: keep the bracket form

`[copy n, move buf] |x| …` shares `[]` with literals, indexing and types (audit §3 calls it
"the odd one"), so it was the remaining candidate for this round. **Decision: keep brackets;
the word form (`copy(n), move(buf) |x| …`) is rejected, not deferred.** Reasons: the mode
words (`copy`/`move`/…) already carry the meaning and the brackets group the list visually;
a word form is call-shaped — `copy(n)` reads as a call to humans and agents alike, which is
worse than positional bracket polysemy (`^`/`&` class: captures occur only in
expression-prefix position, found by the mode-word lookahead, never colliding with postfix
indexing or type position). `grail fmt` already lays out bracket lists; ~99 uses in the
grail tree need no migration. Revisit trigger: parser/lookahead confusion or agent
misgeneration showing up in diagnostics — not aesthetics alone.

## 4. Bundle only what is cheap now and verified

### 4.1 Float `static`s: implement (owner-decided)

**Decision: implement baked float statics in this minor; do not restrict `static` in the
reference.** Refused today, twice: ``a float static is not built yet; use `const NAME: f64 = …;` ``
(`compiler/native.grl:39321`, `:39706`). The workaround is not equivalent: `const` is
substituted per use, `static` is one address — identity differs
([simplification.md](simplification.md) types row). Zero float-`static` uses exist in any
tree (§6 scopes), so implementing baked float statics (literal → bit pattern, the same
word path `static_bake` already walks for ints/vectors) is a small, contained change with
no migration. Implementation scoping (final-dialectic refinement, decision unchanged):
slice 1 is scalar `f32`/`f64` statics with literal or foldable init — flipping `is_float` in
`static_baked_type_at` (`compiler/native.grl:39011`) would also admit float fields inside
baked records/vectors via the `k==8`/`k==6` recursion, and float-expression initialisers
need correctly-rounded comptime folding, so float-in-record is gated separately. Statics
emit read-only at one address (`:38925–38931`), so `-0.0`/NaN payloads are safe provided
emission stays raw-bit-pattern. (Had the decision gone the other way, the reference would
have had to state the restriction explicitly; silence was never an option.)

### 4.2 `Atomic<T>` inline storage: design in this minor, implement after the glyph move

Today `Atomic::new` heap-allocates its cell: `rt_atomic_new` does `rt_alloc(8)`
(`compiler/runtime.grl:4279`), invoked from `compiler/native.grl:60138`; the cell is an
8-byte word holding the value extended to width (`compiler/machine.grl:732`). A
`@no_alloc` synchronization primitive that allocates on construction is a wart Grail's own
cost-visibility thesis should not ship. Target: `Atomic<T>` is a sized inline cell (one
word today), no allocation. This is **not** a spelling change and must not be smuggled into
the codemod: raw-block casts depend on the current model (`lib/chan.grl:239` cell cast,
`lib/rc.grl:213` count cast) and `.iface` format 8 already records the element type
(`compiler/native.grl:87379`). Sequence (D-session concurrence, strengthened): design
recorded here; implementation is a standalone later change with its own iface bump —
explicitly not welded to the glyph-move release — gated on chan/rc tests.

### 4.3 Correction: `unsafe { … }` already yields a value

An earlier gap list claimed `count := unsafe { f() }` was refused. It is not:
`compiler/native.grl:72790` implements both the statement form and the value form
(`unsafe { stmts; value }` via `block_value`, depth raised and restored). Remaining work is
documentation only — `docs/reference.md` §11 lists the block as marker 1 without stating
the value form. Fix the sentence in the same minor; no code.

### 4.4 Deliberately excluded (own design cycle each)

GATs / a lending-types story; a stable Grail-to-Grail ABI or separate compilation; flipping
the ambient `host::` default to explicit authority (B2 decision, deliberately opt-in);
`$pure` lattice changes (D7 decided: `$pure` = conjunction plus signature restrictions —
see §5); capture-list redesign (B3). Bundling semantics into a glyph migration is how a
language gets a worse surface faster.

## 5. Keep-both — verified unique residue (do not nix)

| Pair / family | Why the second form cannot be composed from the first |
| --- | --- |
| `defer` / `errdefer` / `Drop` | Every-exit scope action vs failure-only rollback vs type invariant (audit D8) |
| `if let` chains, `let…else`, `??`, `while let` | Match cannot compose `let … && guard && let …`; `let…else` retains the value for must-handle; `??` is lazy and diverging. `while let` (55 uses, audit) is the weakest sugar — composable via `loop`+`match`, nix only inside a future big-bang cleanup |
| `?` / `expect` / `.ignore()` / `ok_or` vs `ok_or_else` | Propagate vs trap vs explicit discard vs eager/lazy error construction — timing and failure differ (D14 already landed) |
| `T?` / `E!T` / `(E1 \| E2)!T` / `!T` | Absence vs typed vs wrapper-free union vs erased failure |
| Trapping `+`, `wrap_*`, `checked_*` (→`T?`), `saturating_*` | Four failure semantics; `**` joins the trapping family |
| Index `v[i]` (traps) vs `v.get(i)` → `(&T)?` | Trap vs recoverable absence |
| `const` / `static` / inline comptime use | Substitution vs single address vs unnamed reuse |
| `distinct` vs one-field struct newtype vs typed enum | Scalar casts with no operators vs methods/layout vs variants with `match` |
| `fn` vs `Fn` vs `cfn` vs generic `F` | Capture capacity, erasure, C ABI and inference all differ |
| Local `fn` items vs `\|x\| …` closures | Recursion |
| `(&x).ptr()` (`*T`) vs `x.cptr()` (`CPtr`) | Typed provenance vs untyped C data; a view's data pointer is not its record address, so `cptr` does not compose from `ptr()` |
| `task_scope` / `pool` / `thread` handles; `lock` / `try_lock` / `recover` / `lock_until` | Borrow, ownership, blocking and failure contracts differ (D9 unified the protocol, not the forms) |
| `for i in n`, `.Variant` shorthand, `loop` break-value | Dominant sugar; churn exceeds gain (audit §2) |
| `$pure` | Conjunction (`$deterministic+$no_block+$no_suspend+$no_host`) **plus** signature restrictions the conjunction cannot express (D7) |
| Float `pow`/`powi`, scalar `min`/`max`/`clamp` | No `**` twin for floats; stated contracts, §3 B2 |
| `Iter<T>` inherent adapter block | **Reverses audit D1.** `lib/iter.grl:181` comment: trait defaults return concrete `Map<Iter<T>,…>`; the inherent methods return erased `Iter<U>`. That return-type erasure is unique value — deleting the block changes every `from_fn` chain's type. ~5 lines of erasure over one adapter impl, not 21 duplicated operations |

Already landed since the audit (verified at HEAD, no action): eager `vecs` chain shadows
gone (`lib/vecs.grl` keeps bulk ops + `into_iter` only, header comment says so);
`utf8::Utf8String`, `usize`/`isize`, `par_chunks_mut_at`, runtime `where` predicates: zero in
`*.grl` corpus; `nonblocking` is a hard error (`compiler/native.grl:28642`); `str` methods are
thin forwarders over `[u8]` (D3); `tls` migrated `net`→`socket` (D16).

## 6. Migration sequence and measured churn

### 6.1 Sizes (upper bounds; parser-aware codemod touches fewer)

Scopes: grail = `lib/ compiler/ tests/ book/`; abundance/mothership = `src/`; agent =
`borg/src/`. `@word` counts every `@name` token including comments/strings; "legacy
@comptime" is the subset that **stays** `@` after the move (that column re-counted in
debate by the D-session with the broader `@(if|for|assert|embed|build|expr|scale)[ (]`
pattern including comptime calls; other columns as stated).

| Scope | `.grl` files | `@word` | of which legacy @comptime (stays) | `comptime`-kw forms | files with attributes | `format("` | `pool::run` | spaced `^` XOR | `^Type`/`^dyn`/`^Fn` boxes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| grail | 648 | 1,054 | 4 | 74 | 117 | 44 | 11 | 493 | 74 |
| abundance `src/` | 945 | 6,691 | 2,661 | 0 | 726 | 40 | 23 | 2,194 | 8 |
| mothership `src/` | 185 | 3,124 | 81 | 0 | 148 | 8 | 0 | 177 | 1 |
| agent `borg/src/` | 69 | 276 | 32 | 0 | 42 | 4 | 0 | 49 | 0 |

Three facts drive the sequence. (1) Abundance's 2,661 legacy comptime tokens are mostly one
**generated** file: `src/gpu_layout.grl` carries 2,397 `@assert` lines emitted by
`tools/build-shaders.mjs` — the generator template changes once (in either direction);
nobody hand-edits 2,397 lines. (2) `^` in abundance `src/` is overwhelmingly XOR (2,194
spaced uses vs 8 `^Type` boxes) — domain-skewed evidence (numeric engine), conceded in
debate; `$` is therefore **not** spent on boxes. Revised allocation (owner synthesis):
`#` is dropped for attributes because it is already the raw-string fence — the D-session's
one substantive glyph objection, adopted — and `$` takes attributes/effects instead
(declaration position only, parser-aware codemod). `^` keeps prefix box + infix XOR:
audit §3's verdict restored (positions never collide grammatically; Grail's
visible-allocation signature stays). Debate outcome: the D-session accepts the correction
that its `$`-box iface objection was wrong — box encoding is kind-38 structural (`(box …)`,
`compiler/native.grl:93308`, `iface_type_raw` `:93064ff`), spelling-independent, so `$` would
have been parser+printer only with no iface bump — and accepts the owner synthesis itself
(`$` attributes, `#` dropped, `^` keeps box+XOR); the point is moot under it. No glyph in this
round forces an iface bump. (3) Attribute files
(726 + 148 + 42 + 117 ≈ 1,033 files) are the real churn, and they are mechanical: attributes
occur only in declaration position, where the parser knows exactly what it is rewriting.

### 6.2 Sequence (phases 0–2 in the first minor after the 0.9.0 downstream train settles; hard removal the minor after)

0. **Compiler dual-accept.** Lexer/parser learns `$attr` and `@`-comptime as the
   canonical spellings alongside current ones; diagnostics for old spellings name their
   replacement (precedent `compiler/native.grl:28642`). `grail fmt` today is layout-only
   (`docs/reference.md:1321`, §12 CLI table) — add an explicit migration mode (precedent:
   [simplification.md](simplification.md) records fmt migrating recognizable declarations);
   never a text substitution: `@`/`$` inside strings, comments, raw strings
   (`r#"…"#`, `compiler/lexer.grl:808`) and f-string *text* (holes are code —
   `fstring_code`, `compiler/lexer.grl`) must not be rewritten. Sim markers
   (`@action/@invariant/@witness`) are attributes and move to `$`.
1. **Grail tree.** Run the codemod over `lib/ compiler/ tests/ book/`; apply Tier A deletions
   (`format(`, `valid_view`, `strings::decode`, `keep` prefix, `$strict;`); invert the pinned
   case at `tests/native-cases.json:29412` (legacy `@` forms are now canonical; add the
   mirror case asserting `comptime if` / `<const N>` / `f.get(x)` are errors naming `@`);
   B1 type-attached resolution; float statics (§4.1, owner-decided: implement); reference §4/§5/§8/§9/§11 +
   book rewrite. **Reseed the bootstrap** (the seed predates current intrinsics; reseed
   precedent in `compiler/runtime.grl` fallback comment).
2. **Downstream re-pin.** Abundance and agent pin Grail `27add3cd…`, mothership pins
   `45381de3…`; none is on this base. Each repo: bump the `.grail-toolchain` pin, run the
   codemod, fix generators first (abundance `build-shaders.mjs` emits `@assert` — stays —
   and `@c` — becomes `$c`), then build/test gates (abundance bit-for-bit gates, mothership
   DSP build, agent borg build). Downstream `@if`/`@assert` sites need **zero** edits.
3. **Hard removal (next minor).** Delete the `comptime` keyword forms, `<const …>`,
   `f.get(x)`, `keep` prefix, `format()` builtin, `valid_view`,
   `strings::decode`, module `$strict;`. Every deleted spelling errors with its replacement
   named. Publish the surface
   count (keywords, attributes, effect names, builtin names, error-code families) per audit
   §6 step 4 and keep it non-increasing to 1.0.
4. **After:** `Atomic<T>` inline storage (§4.2) as its own change with chan/rc gates.

Risks, honestly: agent-authored code today generates `comptime` unambiguously and Rust-style
`#[…]` attributes; `$attr` collides with nothing in Rust/Go (the Rust `#[…]` prior is
given up with `#`, accepted: `#` is the raw-string fence here), and `@comptime` ambiguity
for a fresh agent is bounded by the one-role rule (glyph = universe, position = syntax). The codemod risks are all in phase 0's token discipline
above; each has a named test surface (raw strings, f-string holes, `"@@"/"*** Begin Patch"`
string literals in agent patch handling). `#` was dropped from the allocation entirely
because `#` is the raw-string fence (`r#"…"#`, `compiler/lexer.grl:808`) — the D-session's
objection, adopted; `$` attributes have no such adjacency.

## 7. Decisions (owner, 2026-12-18)

1. **Adopted (A):** `@` comptime / `$` attributes+effects / `^` box+XOR
   (position-disjoint); the `comptime` keyword, `<const N>` and `f.get(x)` are deleted,
   not kept as synonyms (a kept synonym is exactly the dual surface this round exists to
   remove; landing after the 0.9.0 train per §6.2). The D1–D17 session's dissent on P1
   direction is recorded, not blocking (§2 A1); it agrees permanent two-path dual
   acceptance is the worst end-state. The `#`→`$` swap and `^`-keep adopt its
   objections (§6.1).
2. **Decided:** `?` stays (§1 — no `Option<T>`, no primitive internal kind); capture lists
   **keep the bracket form** (§3 B3 — word form considered and rejected, decided now,
   not deferred).
3. **Decided:** implement float `static`s in this minor (§4.1); no reference restriction.
4. **Decided:** out — `pool::run` and integer `pow` stay (§3 B2); float `pow` stays
   regardless.
5. **Decided (genuinely-high-value subset):** adopt the threat-model page, agent goal
   packets + skill, cache versioning/distrust, the byte-identical rebuild gate, and
   trait-law tests (promoted from adopt-next — cheap and mechanical); defer twin
   differential testing, leveled locks, and the adoption-ladder doc (appendix).

**Final dialectic outcome:** the D1–D17 session ratified every item above. Capture-keep:
the bracket form has dedicated parser machinery (`capture_list_end`/`capture_list_close`,
`compiler/native.grl:64760ff`; lookahead `:64545`), 102 in-tree uses and zero migration —
against 2,888 ordinary `copy(`/`move(` calls that make a word form call-shaped exactly
where mode semantics matter most; neither side has misgeneration telemetry, so the
burden-of-proof call stands, with diagnostics-triggered revisit as the right bar. Float
statics: implement ratified, with the §4.1 slicing refinement (scalar slice first,
float-in-record gated separately). Pool/pow stay: ratified. Rattle subset: ratified,
trait-law promotion correct; the session reports two first-hand cache-poisoning incidents
this train, corroborating cache versioning as top-tier, and leveled locks the closest
deferral (reopen on the first lock-ordering incident). `$` attributes and `^`-keep actively
supported; the P1 dissent stands exactly as recorded in item 1. **No blocking objection to
phase 0** once the 0.9.0 train settles (D5 dual-accept machinery retained at
`compiler/native.grl:37883` ff., `$` free in the lexer); its two design requirements are
adopted here: pre-commit the hard-removal version when dual-accept lands, so the window
cannot harden into the permanent two-path end-state, and keep the codemod token/parser-based,
never text substitution (§6.2 phase 0). Dialectic closed.

## 8. Evidence index (sources at `99b4678aa`; HEAD `d56540739` is the reseed of those sources)

- Legacy `@` comptime acceptance: `compiler/native.grl:37883,50535,72824,77226`;
  `tests/native-cases.json:29412–29415`; canonical forms `docs/reference.md:978–1008`.
- `keep` alias: `docs/reference.md:561` (§5); `compiler/native.grl:32724,32850`;
  `compiler/explain.grl:257` (E6220).
- `format()`: `compiler/native.grl:58190,58248`; sites `lib/debug.grl:12–78`.
- `valid_view` vs `validate`: `lib/utf8.grl:56`, `lib/strings.grl:32,58`; error shapes
  `lib/utf8.grl:15`, `lib/strings.grl:25` (`Utf8Error`).
- `@strict;`: `compiler/native.grl:41215,46881`; declaration case `tests/interfaces/strictgen.grl:9`;
  CLI `compiler/cli.grl:9077`.
- Text-scan linking: `compiler/lexer.grl:167–185,187`; `compiler/native.grl:40686,40706–40716`;
  D10 decision in `docs/design/consolidation-decisions.md`.
- `pool::run`/`range`: `lib/pool.grl:161,205`. Integer `pow`/`**`: `lib/scalar.grl:113,687`,
  `docs/reference.md:356`; float pow `lib/math.grl:1539`; mothership `src/dsp_core/generator.grl:31`.
- `Atomic`: `compiler/runtime.grl:4279`, `compiler/native.grl:60138,87379`,
  `compiler/machine.grl:732`, `lib/chan.grl:239`, `lib/rc.grl:213`.
- Float statics refused: `compiler/native.grl:39321,39706`. `unsafe` value form:
  `compiler/native.grl:72790`.
- `Iter` erasure: `lib/iter.grl:174–196`. Hard-error precedent: `compiler/native.grl:28642`.
- Pre-1.0 break allowance / 1.0 freeze: `docs/stability.md` §1. Raw strings:
  `docs/reference.md:86`, `compiler/lexer.grl:808`. Downstream `@if` example:
  agent `borg/src/bin/borg_main.grl:2612`; generated `@assert` abundance `src/gpu_layout.grl`.

## Appendix — Rattle (`anthropics/rattle`): adopt / don't adopt

Deep dive 2026-12-18 (clone measured at HEAD: 59,151 files; `rattle/` 8,002 `.rt` /
1.39M lines + 20,744 `.antt` / 3.20M lines, `antt/` 1,618 `.rs` / 1.24M lines).
Rattle is a research-preview, dependently-typed Rust dialect whose contracts/proofs
live in AnTT (Cartesian cubical type theory), with MIR-level separation-logic proofs
carried to x86-64 Linux executables by a verified backend refinement theorem
(`IsCompiledFrom`), bootstrapped via an AnTT-written mini-compiler with byte-identical
O3 rebuilds. It is explicitly not maintained and not for production use
([README](https://github.com/anthropics/rattle/blob/main/README.md),
[threat model](https://github.com/anthropics/rattle/blob/main/rattle/docs/THREAT_MODEL.md)).
Copy its trust discipline and agent ergonomics, not its proof machinery: Grail's tiny
prover + runtime fallback and published surface effects are the better adoption shape,
and Rattle itself lists contract legibility and effect unification as open questions.

**Adopt — genuinely high value (owner-decided).**

- *Threat-model page.* Enumerate Grail's trusted base (frontend lowering, prover +
  validator, runtime, bootstrap seed, build caches) and known holes in one place, in
  the style of Rattle's threat model — including non-claims (liveness, constant-time,
  resource bounds; Rattle's backend theorem lets stack overflow satisfy any contract,
  the analogue here is trap behavior at calls) and a misleading-patterns catalog.
- *Agent goal packets + skill.* Rattle ships agent skills whose loop is: build prints
  each open goal with the facts available; copy names, never guess; never weaken a
  contract to get a pass. Shape unproved-refinement diagnostics the same way (goal +
  known facts + fix), and ship a Grail agent skill encoding that loop.
- *Cache distrust + versioning.* Rattle's worst recorded hole is stale proof caches
  accepting false statements after an axiom changed. Ensure Grail refinement/proof
  cache keys include prover *and* validator versions, document caches as untrusted
  input, and keep a fresh-cache recheck (`--strict-refinements` from clean) as the
  audit path — the slow-kernel-recheck pattern applied to `.proved` entries.
- *Byte-identical rebuild gate.* Formalize rattle's two-O3-builds-identical check as a
  required release gate alongside the existing seed reseed (cf. `eb6e8eec2`).
- *Trait-law tests* (promoted from adopt-next). Rattle impls must prove `PartialEq`/`Ord`
  lawful. Grail version: property tests for `Ord` transitivity and `Hash`/`Eq` consistency
  in lib tests — cheap, mechanical, and catches agent-written impl bugs immediately.

**Deferred — worthwhile, not top-tier now (owner-decided).** Revisit when the adopt tier
lands; twin differential testing first if lib correctness work opens up.

- *Twin differential testing.* Rattle's demos spec fast code against a slow reference
  "twin" interpreter (zlib `twin.decode`, exprc `twin.interpret`). Grail version:
  reference impls for hot lib paths, differential-fuzzed against optimized impls and
  against the `--check` interpreter as backend oracle.
- *Leveled locks.* Rattle's `Mutex<T, Leveled>` proves deadlock-freedom by numeric
  lock ordering (guide, "Threads"). Grail version: a leveled-lock variant whose
  ordering is a refinement obligation, fitting `@strict`.
- *Documented adoption ladder.* Unrefined (runtime fallback) → `@strict` per
  declaration → `--strict-refinements` in CI is Grail's pit-of-success ramp, analogous
  to Rattle's crate defaults (`#![total]`) and Rust dialect. Conscious re-check flagged:
  crate-level defaults argue against A5's deletion of module `@strict;` — A5 stands
  unless the owner reopens it explicitly.

**Inspiration only — do not adopt.**

- Embedding a proof assistant (AnTT `specs/`/`proofs/` separation-logic files,
  goal-record proofs): the legibility/pit-of-success problem is unsolved upstream.
- Linear-by-default types (`Drop` opt-in), optional monomorphization, Bazel-monorepo
  with no package registry, and single-target (x86-64 Linux, no glibc) restriction:
  anti-goals against Grail's move-by-default + opt-in `Copy`, monomorphized generics,
  per-app pinned toolchains, and multi-target native codegen.
- "Verified" framing while the frontend is trusted: Rattle proves the MIR its frontend
  produced and lists silent frontend miscompilations as known bugs. Keep Grail's
  posture — precise guarantee statements (a future "what a `.proved` entry guarantees"
  limits doc, in the refinement-theorem style) without claiming proof we do not have.
