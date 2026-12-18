# Consolidation implementation plans: D5, D6, D7, D10

Status: **implementation plan, no code changed**. Base: `wt/plan` at `364406cc8`
(`Audit duplicate surface roles and consolidation targets before 1.0`). Line numbers are
from that commit. Counts are `rg` matches over the named directory (a JSON test file can
hold many programs on one line, so matches and lines differ).

The four plans below are written so each commit in each ordering is independently
buildable and testable. Nothing here changes the analysis in
`docs/design/surface-consolidation-audit.md`; where the audit's wording hides a compiler
detail, that detail is called out in section 0 and in section 6.

## 0. Shared corrections to the audit's file map

These apply to more than one plan and are easy to get wrong from the audit alone.

- **The interface writer and reader are not in `compiler/pkg.grl`.** The whole interface
  format is in `compiler/native.grl`: format comment and `IFACE_VERSION = 26` at
  `native.grl:86424-86457`, writer `iface_enc_fn` at `:87833`, `iface_module_bytes` at
  `:88660`, reader `iface_rec_fn` at `:89688`, `iface_r_type` at `:87227`, facts record
  at `iface_facts_bytes` `:88903` / `iface_rec_facts` `:90727`, surface helpers
  `iface_surface` `:91034` / `iface_without_facts` `:88996`, verify
  `iface_verify_module` `:91196`, dump/roundtrip entry in `compiler/cli.grl:12817`
  (`iface_command`). `compiler/pkg.grl` is the manifest/resolver/semver engine
  (`semver_order:1349`, `semver_match:1374`, compatibility line note at `:2561`, Grail
  version check E6107 at `:5437`). It has no interface encoder, reader, or API-diff code.
- **There is no keyword table in `compiler/lexer.grl`.** Every word is token kind 1
  (`lexer.grl:3`). What the audit calls a keyword table is `is_keyword` in
  `compiler/native.grl:26359` (reserved binding names, matched by length/bytes), plus
  two keyword-aware scanners: `deref_keyword` in `lexer.grl:1246` and `fmt::keyword` in
  `fmt.grl:408`. Adding `comptime` touches those three, not a lexer table. `lexer.grl`
  itself also holds source scanners that bypass the parser: `derive_modules` at `:263`
  (scans `@derive(`), `writes_map` at `:312`, `calls_any` at `:358`.
- **Interface format bytes are shared by all three format-touching plans.** D5 changes
  the syntax that appears in an interface's carried generic-template body text; D6 adds
  a callable-type mode bit and removes a duplicate field; D7 changes the effect summary
  layout/semantics. If two or more land in the same release, do **one** `IFACE_VERSION`
  bump (26 -> 27) and one `CHANGELOG.md` note; if they land in different releases, bump
  on each. The `grail` package version must move on a breaking boundary line: at
  `VERSION = 0.9.0`, `pkg.grl:2561` defines `0.minor` as the compatibility line, so
  0.9.0 -> 0.10.0 is the breaking bump (from 1.0 it would be a major bump). Old
  interfaces are refused by the version byte; regenerate them.
- **`grail fmt` has no AST.** It scans to a token array, preprocesses source bytes
  (`grouped_options` at `fmt.grl:2027`, called from `format_source` `:2061`), then lays
  out tokens. Canonical-order printing in `fmt` must be a byte/token rewrite pass in the
  same style as `grouped_options`, not a type-AST pass.
- **The audit's `E6112` in §3 is a collision, not a retention code.** In the current
  compiler `E6112` is "cannot initialize an omitted package-only field"
  (`explain.grl:163-164`), unrelated to callables. The five retention codes in §D6 are
  `E6122, E6150, E6211, E6212, E6213` (`explain.grl:165-183`).

---

## 1. D5 — `@` becomes an attribute prefix only

### 1.1 Goal and target grammar

After D5, `@name` is legal only for declaration/effect/sim attributes:
`@derive(...)`, `@c`, `@copy`, `@packed`, `@align(N)`, `@thread_affine`,
`@non_exhaustive`, `@deprecated(...)`, `@strict`, `@no_alloc`, `@no_panic`,
`@no_block`, `@no_suspend`, `@no_host`, `@deterministic`, `@pure`, `@bounded(N)`,
`@action`, `@invariant`, `@witness`.

The four non-attribute roles move as follows:

| Role | Old | New |
| --- | --- | --- |
| Compile-time statement/item | `@if c { } else @if d { } else { }` | `comptime if c { } else comptime if d { } else { }` |
| Compile-time statement | `@for f in fields(T) { ... }`, `@for v in variants(E) { ... }` | `comptime for f in fields(T) { ... }`, `comptime for v in variants(E) { ... }` |
| Compile-time assertion | `@assert(cond, "msg");` | `comptime assert(cond, "msg");` |
| Compile-time expression / CT call / embed / static init | `@(E)`, `@scale<3>(4)`, `@build()`, `@embed("p")`, `static T: E = @f();` | `comptime (E)`, `comptime scale<3>(4)`, `comptime build()`, `comptime embed("p")`, `static T: E = comptime f();` |
| Value generic | `<@N: u64>`, `<@B: bool>` | `<const N: u64>`, `<const B: bool>` |
| Field projection | `x.@f` inside `comptime for f in fields(T)` | `f.get(x)` |

Decisions fixed here so the implementation does not re-litigate them:

1. `comptime` is one keyword. Statement/item forms are `comptime if`, `comptime for`,
   `comptime assert`; the expression form is `comptime <operand>` (the current `@`
   expression prefix). `embed` stays a compile-time builtin reachable as
   `comptime embed("p")`, not a free-standing function; this avoids introducing a
   global callable name that can collide with user functions.
2. `comptime if`/`comptime assert`/`comptime for` keep their current positions
   (module item / statement) and semantics; `comptime if` is not made an expression in
   this change. The current expression form `@(E)` becomes `comptime (E)`.
3. `<const N: T>` is parsed only in a generic parameter list after `<` or `,`.
   `const` is already a declaration-head word and stays out of `is_keyword` so existing
   code that uses `const` as a name (if any) does not change meaning; the parser
   disambiguates with lookahead (`const`, identifier, `:`). No `@` remains in a generic
   list.
4. `f.get(x)` is a compiler-recognised projection primitive, not a library method.
   It is intercepted only when `f` resolves to an enclosing `comptime for` descriptor
   (`ct_loop_binding` != 0). It must preserve the place/borrow behaviour of `x.@f`:
   `f.get(x)` yields the field value in value position, and `&f.get(x)` / `&mut
   f.get(x)` / assignment to `f.get(x)` lower to the same field place with address modes
   1/2/3 as `field_path` uses today. `f.name` and `f.index` stay descriptor properties
   unchanged (only the value projection moves).
5. Old forms are accepted during the migration commits and rejected in the final commit
   with a targeted help line naming the replacement.

### 1.2 Exact compiler sites

Line numbers are the current sites; functions are the unit of change.

#### `compiler/native.grl`

| Site | Function | Change |
| --- | --- | --- |
| `:26359` | `is_keyword` | Add `same(name, "comptime")` in the length-8 branch (alongside `continue`, `errdefer`, `requires`). Do not add `const`. |
| `:20726` (`if eat(&mut c, "@")` at `:20734`) | `lifetime_parameters` | Parse `const` followed by ident/`:` as a value parameter instead of `@`. Keep `type_bounds` bit 4 representation unchanged. Reject `const` without ident+`:` as the old "expected generic parameter" error. |
| `:36443-36460` | `ct_select` | `else @if` becomes `else comptime if`; after `else`, accept `comptime` then `if` (or a `{`). Update messages `@if needs a bool condition` and `expected { after the @if condition` to say `comptime if`. |
| `:36477-36496` | `ct_assert` | Expect the `assert` form after `comptime`; keep messages updated; choose the emitted failure prefix `comptime assert failed: ` (this string is classified by `explain::code_of` and appears in test expectations). |
| `:36514-36558` | `ct_form` | Entry is now the keyword `comptime` (consume it), then dispatch `if`/`assert`/`for`. Error `unknown compile-time form: expected comptime if, comptime assert or comptime for here`. Reject `@` in this dispatch with a migration help pointing at `comptime`. |
| `:36981-37010` | `ct_certify_range` | Lookahead conditions `is("@") && is_at(pos+1,"for"/"if")` become `is("comptime") && is_at(pos+1,"for"/"if")`; skip the keyword in the call-detection exclusion list at `:37004` (currently excludes `embed`, `assert`, `if`; add `comptime` and keep `embed` so `comptime embed(...)` is not treated as a runtime call). |
| `:37168-37195` | `ct_block` | `eat("@")` becomes `eat("comptime")`; then `for`/`assert`/if selection; update `ct_select` call. |
| `:37548-37562` | `ct_for` | Accept `for` after `comptime`; update `@for iterates...` / `expected { after the @for list` messages. |
| `:37401-37422` | `ct_project` | Replace `.@f` reflection with descriptor `f.get(x)` in compile-time evaluation. Must handle both phase forms: (a) a descriptor method call encountered in `ct_operand`/`ct_call` (`f.get(v)` where `f` is in `c.ct_loop_names`), and (b) existing object projection if any nested forms remain. Reuse `ct_member(v.ty, descriptor)` and the object field read. |
| `:35748-35790` (`:35757`) | `ct_operand` | `k == 64 && embed` becomes `is("comptime")` consumed before `embed`; call `embed_bytes` only when `comptime` was consumed; keep `ct_call` path for `comptime scale<3>(4)`. Handle descriptor `f.get(...)` before generic call lookup. |
| `:35927-35980` | `ct_operand` | `@for` descriptor `.name`/`.index` interception stays; add `get(` interception or handle in `ct_call`/`ct_project`; update error `a field from @for has .name and .index (and f.get(x) for the value)`. |
| `:39286-39430` (`:39314`) | `static_resolve` | Static initializer `k == 64` branch becomes `comptime`; allow `static T: E = comptime expr` through the same constant-evaluation branches after consuming `comptime`, not only the call form; update messages `static TABLE: u64[] = comptime build();`, `static NAME: T = comptime f();`, and `compare it in comptime if`. |
| `:71872-71990` (`:71953`, `:71973`) | `primary_operand` | `k == 64 && embed` -> `is("comptime") && next == embed`; general `k == 64` prefix -> `is("comptime")` then `ct_primary`; update target-tag message `compare it in comptime if`; update descriptor `.name`/`.index` error at `:71970` and add `f.get(x)` path here or in `field_path`. Do not confuse `comptime` with a value parameter/local name (reserved keyword). |
| `:49576-49680` (`:49592`) | `field_path` | Keep field accesses; remove `. @ name` branch, or retain it only for a diagnostic with help `f.get(x)`; add descriptor-receiver detection for `f.get(x)` in the call path. Ensure `&self.@f` / `&mut` / assignment lvalue lowering is reproduced for `f.get(self)` (address modes 1/2/3, packed-field refusal, `check_field_access`, generic `kind==10` unwrap, `ct_member`). |
| `:50182-50240` | `snapshot_embed`, `embed_bytes`, `embed_file` | `embed_bytes` expects `comptime embed(...)` (or is called after `comptime` consumed); update error strings `comptime embed takes a path string` / `comptime embed cannot read`. |
| `:17804` | `load_file` embed prescan | The early token scan recognises `k == 64 && is_at(i+1,"embed")`. Must recognise `comptime` followed by `embed` followed by `(` string `)`, with optional whitespace/comments between tokens (there is whitespace/comments already between `@` and `embed`? the current scanner requires adjacent tokens; match the same shape for `comptime embed`). This scanner snapshots embed bytes before parsing; missing it silently turns embed inputs into cache/asset errors. |
| `:76347-76360` | `tail_construct` | Construct 6 currently matches `@if`/`@for`/`@bounded`. After D5 match `comptime if`/`comptime for` (kind 1 `comptime` + next word) and keep `@bounded` as an attribute form; update comment. |
| `:81215-81255` (`:81238`, `:81247`) | `statement_body` | `@bounded(N)` stays attribute; dispatch `comptime if/assert/for` by looking for word `comptime` and next token; remove `eat("@")` dispatch. |
| `:46120-46160` | `toplevel_item` | Attribute loop consumes only attributes; before/alongside it recognise `comptime if/assert/for` and call `ct_form(pass,1)` without entering declaration parsing; update all attribute error messages that mention `@` forms? Attributes keep `@`; only `@if/@for/@assert` dispatch changes. |
| `:40806-40850` / `:41094-41130` / `:41723-41760` | `ref_strict_form`, `dr_head`, `dr_default_block` | `dr_head` (`:41115`) and `dr_default_block` (`:41745`) print value parameters with `@` + name; change to `const ` + name + `: ` + type. `ref_strict_form` / attribute forms stay `@`. |
| `:41309-41346` | `dr_eq_block`, `dr_ord_block`, `dr_hash_block` | Generated templates contain three `@for f in fields(Self)` strings and four `x.@f` projections (`self.@f`, `other.@f`, `left.@f`, `right.@f`, `&self.@f` in `dr_hash_block`). Rewrite to `comptime for ...` and `f.get(x)` (`f.get(self)`, `f.get(other)`, `f.get(left)`, `f.get(right)`, `&f.get(self)`). This is load-bearing: `@derive` output is compiled by the same parser, and `&f.get(self)` must preserve place semantics. |
| `:44705-44720` | `fx_effect_path` | Diagnostic line prints `  @<effect>` for claims; this is diagnostic formatting, not source syntax. Leave as is (effect names are still attributes like `@no_alloc`). |
| `:44900-45120` | `fx_cleanup_report` | Diagnostic help builds `Fn<...>` strings; D6 will change how it prints; no D5 syntax change. |
| `:50203-50220` | embed errors | Update text to `comptime embed ...`; `snapshot_embed` comment "diagnosed only if selected by @if" -> `comptime if`. |
| `:966, :35420, :35455, :35634-35698, :35944, :37541, :37626, :39328, :39425, :40835, :49596, :50215, :71970, :71977, :76346` | comments/messages | Update comments and every diagnostic that names `@if/@for/@assert/@embed/@build/x.@f/<@...>` to the new spelling; keep exact message updates paired with tests. |

#### `compiler/explain.grl`

- `:104` `code_of` matches `"@assert failed"` -> match the new assertion message (`"comptime assert failed"` or whatever prefix chosen in `ct_assert`; keep one constant format).
- `:365` `text("E0019")` names `@assert failed` and `fn rotl<@k: u64>` -> update to `comptime assert` and `<const k: u64>`.
- All other `@`-form examples in `explain.grl` (`E6212`, `E6213`, `E6112` if present, `E0019`, etc.) are updated with D6/D5 text changes; grep `@assert|@if|@for|x.@|keep Fn|Fn<` before finishing.

#### `compiler/fmt.grl`

- `:408-417` `keyword` add `comptime` (and keep `return/in/if/while/match/else/for/requires/ensures`).
- `:1150-1185` `layout`: `comptime` must keep `start` open and lead into the control header, like `unsafe`/`if`/`for`; add it to the `header` detection word list (`:1151-1172`) and to the non-resetting word list at `:1163-1165` so a module-level/statement `comptime if/for` gets normal block layout, not inline/struct-literal layout. `comptime assert(...)` is a call-shaped statement; it should be laid out as a statement (semicolon keeps `start`/`header` behaviour as `assert` call today).
- `:495` `mark_generics`: currently treats `@` + ident as allowed inside `<...>` for value parameters. Remove the `@` allowance (or leave it unreachable); `const N: u64` is made of kind-1 identifiers and `:`, which `mark_generics` already accepts. Confirm `space()` gives `const N: u64` (word-word spacing) and does not glue `N:` (colon spacing rule). Add a fixed-point fmt test for `fn f<const N: u64>(x: u64)` and `comptime if`/`comptime for`.
- `:1193-1198`, `:1286-1298`: attribute state machine (`@` handling) stays for attributes; removing `@` compile-time forms means no extra `@` cases are needed in `layout`; update comments mentioning `@` forms.
- `:455, :1706`: comments about `Fn<...>` and generic links remain valid; `comptime for` uses normal `for` header handling once `comptime` keeps `start`.
- Optional (same commit): reject/format legacy `@if` by leaving token unchanged; no semantic checker in fmt.

#### `compiler/docgen.grl`

- `:404-430` `skip_claims`: only skips `@attr` and `@attr(...)` claims; keep it for attributes. Add a comment/rule that `comptime` is not a claim. No compile-time forms should be skipped as claims.
- `:444-480` `kind_of`: after `skip_claims`, `comptime if`/`comptime for`/`comptime assert` lines return kind 6 (not a declaration); declarations inside a module-level `comptime if` block are currently not documented for `@if` either, so behaviour is preserved. It is acceptable (and safer) to leave docgen ignoring conditional items; if the docs need exported declarations inside `comptime if`, that is a separate docgen feature, not D5.
- `:576-605` `effects_of`: scans every `@name` in a collapsed signature and emits it as a claim. After D5, `<const N: u64>` contains no `@`, so it stops mis-reporting a value parameter as an effect claim (today `<@N>` can be caught by this scan). No new syntax to parse; update the comment and add a docgen unit/fixture check if docgen has one (search `docgen` callers/tests before editing).
- `:696-710` module scanner: `comptime` is a word, so it is not mistaken for a declaration; if a `comptime if` block starts a line inside a module, its body depth handling is the same as today's `@if`; leave unchanged.

#### `compiler/validate.grl`

`validate.grl` is the check-removal validator; it re-tokenises source and looks for runtime guards without using the parser. It has no `@`-form parser, but it scans headers:
- `:1432` (`if` header), `:1568` (`if/while/return/match/let` guard starts), `:1692` (`for` loop detection `is_word(s,"for")` preceded by `{`/`;`/`}`), `:1703` (`if` statement detection), `:1785-1798` (nested `if`/`else if`/`while`/`for` header detection).
- After D5, `comptime if` and `comptime for` have `comptime` before the keyword, so `is_word(s-1,"for")` / statement-start checks fail and the validator treats the body as unguarded. The current behaviour is fail-closed (proved checks may stay, so no soundness hole), but it can regress check-elimination and performance. Update the header/statement start predicates to skip a `comptime` word before `if`/`for` (or simply treat `comptime` as a statement-start prefix in `header_start` `:160`), and add a regression test where a bounds check inside a `comptime if`/`for` is still eliminated/proved. Do not attempt to evaluate compile-time conditions in `validate`.

#### `compiler/verify.grl`

`verify.grl` parses `grail sim` models and skips `@attr` at `:299` (`parse_model`). `@action/@invariant/@witness/@pure` are attributes and stay. It has no `@if/@for/@assert` handling; `comptime` declarations are not model syntax. No code change expected; run sim tests after D5. If a model contains a `comptime` token, the parser should skip it with an explicit unsupported-form error rather than misparse; add a test if such input is accepted today.

#### `compiler/cli.grl`

- `:6513` `prescan_code` recognises `@embed` by `eq(text[arg..arg+5],"embed")` after a `@` at `:6476`. Update to recognise `comptime embed` (skip whitespace/comments between the two words just as the tokenizer would; `comptime` is `comptime` bytes, `embed` follows), and update `prescan_parse_embed` comment at `:6281`, `resolve_embed_path` comment at `:6082`, `info_has_embed` comment at `:1565`, cache skip message `:1721`, `fp_scan` comment `:6813`, and `record_unit_surfaces`/edit receipt code that mentions `@embed` (`:8248`, `:13241`). If the scanner is tightened/relaxed in a way that can change cache decisions for unchanged source, bump `fp_scan()` (`cli.grl:6813`, currently `"scan11"`) to `"scan12"`; safest is to bump it with this change.
- No other `@if/@for/@assert` scanning in cli; `derives` scanner at `:6479` remains `@derive(` because that is still an attribute.

#### `tools/lsp/analysis.grl` and `tools/lsp/main.grl`

- `analysis.grl:657-682` `append_names`: generic parameter names are the first identifier at top-level comma boundaries. For `<const N: u64>` the first identifier would be `const`, not `N`. Skip a `const` word before the name (increment `i`/keep `expect`) so hover/definition/symbol names still find `N`.
- `analysis.grl:1127-1200` `scan_items`: only recognises declaration heads; `comptime` is not a declaration, and module-level `comptime if` blocks have the same brace-depth handling as `@if` today. No new item kind. Add a test fixture with a `comptime if` around declarations if LSP tests cover item scanning.
- `type_end`/`next_comma`/`skip_angles` (`analysis.grl:603`, `:690`, `:733`) are token-based and already handle `const`/`:` inside angle brackets. `parse_params` unaffected.
- `tools/lsp-test.mjs` uses `@deprecated`, `@no_alloc`, `@non_exhaustive` fixtures; those stay. Update any fixture that uses old compile-time `@` forms (search `@if`, `@assert`, `<@` in `tools/lsp-test.mjs`; none found in the initial scan, confirm when editing).

#### `editors/` and grammar tests

- `editors/vscode/syntaxes/grail.tmLanguage.json:168-178` has a dedicated `@(if|for|assert|embed|name|expr)` rule (`meta.attribute.grail` + `keyword.control`). Remove that rule after removal (or keep only if supporting legacy highlighting, but the language rule says `@` is attributes); the generic attribute rule at `:180` remains. Add `comptime` to the keyword/control regex at `:394` (currently `if|else|while|loop|for|in|match|return|break|continue|unsafe|let|defer|errdefer`); add `const` to the declaration/type keyword regex if it is not already covered (it is at `:266` for `const` declarations; `:375` includes `const`). Add a grammar rule for `fn f<const N: u64>` (the `const` inside angle brackets may be highlighted as storage modifier; test expectations decide).
- `editors/README.md:34-35` table: remove `@if/@for/@assert/@embed/@name/@expr` and `<@k>`/`x.@f` from the `@`-form row; document `comptime`, `<const ...>`, `f.get(x)` with their scopes.
- `tools/grammar-test.mjs:353-377` fixtures:
  - `@if target.os == .windows {` -> `comptime if target.os == .windows {`; expect `comptime` as keyword (and `if` keyword), no `@`.
  - `fn rotl<@k: u64>(x: u64) -> u64 {` -> `fn rotl<const k: u64>(x: u64) -> u64 {`; expect `const` storage/modifier and `k`; remove `@k meta.attribute`.
  - `bytes := @embed("greeting.txt");` -> `bytes := comptime embed("greeting.txt");`; expect `comptime` keyword and `embed` call/builtin, not attribute.
  - Update the file's header comment (`:15`) that lists `@`-forms.
- `tools/grammar-test.mjs:479-540` attribute fixtures stay.

### 1.3 Migration inventory (counts per directory)

Counts are `rg` matches over the directory in the current tree. `compiler` includes
`compiler/native.grl` generated strings/comments and `explain.grl` messages; `tests`
includes `.json` fixture programs (one line can contain many matches) and `.grl`.

| Directory | `@if` | `@for` | `@assert` | `@embed` | `@expr` (`@build`/`@scale`/`@(`) | value-generic decl (`<@N:` / `,@N:`) | projection `.@` | static `@call` files |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `compiler/*.grl` | 13 (native/comments+messages) | 16 (native) | 12 (native, explain) | 10 (native, cli) | 2 (native) | 4 (fmt/explain/native comments) | 11 (native) | native strings |
| `lib/*.grl` | 4 (`tls.grl`) | 0 | 2 (`tls.grl`) | 0 | 0 | 3 (`mem.grl`) | 0 | 0 |
| `tests` (`.grl` + `.json` + `.mjs`) | 18 (2 files) | 9 (`native-cases.json`) | 127 (3 files) | 3 (2 files) | 2 | 37 (`native-cases.json`) | 8 (`native-cases.json`) | `interfaces/table.grl`, `comptime/embed.grl`, `native-cases.json` |
| `book` (`.grl` + `.md` + `.json`) | 9 (7 files) | 6 (4 files) | 6 (4 files) | 1 | 3 | 9 (5 files) | 5 (2 files) | `book/examples/statics.grl` |
| `docs/*.md` | 21 (9 files) | 16 (5 files) | 17 (8 files) | 15 (8 files) | 8 (2 files) | 21 (7 files) | 12 (4 files) | docs examples |
| `tools/*.mjs` | 2 | 0 | 6 (`bindgen-test.mjs`) | 4 | 4 | 4 | 0 | 0 |
| `editors` | 1 (`README.md`) | 1 | 1 | 1 | 0 | 1 | 1 | 0 |
| `research/` (historical; not migrated) | 9 | 7 | 28 | 6 | 1 | 3 | 4 | 0 |

Production `.grl` code is much smaller than the raw table suggests: only `lib/tls.grl`
(`@if` x2, `@assert` x2), `lib/mem.grl` (`Bounded<T, @N: u64>` x3), `book/examples/`
(`comptime.grl`, `value-generics.grl`, `statics.grl`), `tests/comptime/embed.grl`,
`tests/ffi/c_arrays.grl`, and `tests/interfaces/table.grl` use the removed forms as
ordinary source. `tests/native-cases.json` and `tests/windows-cases.json` hold the bulk
of fixture programs and expected diagnostics. `CHANGELOG.md`, `research/`, and
`docs/design/comptime.md`/`surface-sketch.md` are historical records: update links/notes
only where they claim current syntax; do not rewrite history.

### 1.4 Interaction with attributes and `@derive`

- Attribute parsing (`layout_attr_form`, `dep_attr_form`, `dr_attr_form` at
  `native.grl:40912`, `:40980`, `:41006`, `fx_attr_form` `:42464`, `ref_strict_form`
  `:40806`) is unchanged: `@` is still consumed there. `@derive(...)`, `@no_*`,
  `@pure`, `@deterministic`, `@strict`, `@bounded`, `@action/@invariant/@witness`
  keep their spelling and semantics.
- `@derive` expansion is the only compiler feature that emits D5 syntax into the
  compiled source: three templates in `dr_eq_block`/`dr_ord_block`/`dr_hash_block`
  (`native.grl:41309-41346`) emit `@for f in fields(Self)` and `self.@f`/`other.@f`/
  `left.@f`/`right.@f`/`&self.@f`. These change in the same commit as the parser, or
  derived code stops compiling. `dr_head`/`dr_default_block` also emit `<@N: T>` for
  derived generic impls (`:41115`, `:41745`); change to `<const N: T>`.
- `@derive(Debug/Clone/Default)` do not use `@for` today (Debug uses direct field
  loops; Clone uses field-wise calls; Default uses `dr_default_expr`), so only the three
  blocks above need template edits.
- `@thread_affine`, `@copy`, `@c`, `@packed`, `@align` appear in signatures and
  docgen `skip_claims`; none are D5 compile-time forms.

### 1.5 Counterexamples / load-bearing `@` forms (risk ranking)

1. **`&self.@f` and `&mut`/lvalue projection (high).** `dr_hash_block` emits
   `hash::Hash::hash(&self.@f, state)`; users can write `v.@f = x`, `&mut v.@f`, and
   mutate through a projection. `f.get(x)` must be a place-producing macro with the
   same address modes as `field_path` (`address` 1/2/3, packed refusal at `:49680`,
   refined-field loan refusal, C-layout/proxy record handling at `:49710-49760`). A plain
   `f.get(x)` that returns a copied value breaks this. Implement it by recognizing
   `descriptor . get (` in the same places that parse places/assignments and forwarding
   to `field_path` with the descriptor, not in `collection_method`.
2. **`@embed` is scanned outside the parser (high).** `load_file` at `native.grl:17804`
   snapshots literal embed paths during tokenization (parallel workers cannot reopen
   files); `cli.grl:6513` prescans `@embed` into cache fingerprints and `fp_scan`
   (`"scan11"`); `ct_operand`/`primary_operand` also recognise `@embed`. Changing only
   the parser silently breaks `--cache`, `--split` asset tracking, and embed snapshots.
   Update all four scanners and bump `fp_scan`.
3. **Module-level `@if` across compiler passes (medium).** `ct_form`/`ct_if` are
   called from `toplevel_item` in every pass; a module-level conditional must keep
   deciding declarations in each pass and skipping the untaken branch without parsing
   it. `ct_certify_range`, `ct_block`, and `tail_construct` have their own recognisers;
   missing one makes a compile-time block get runtime-parsed or not certified.
4. **Compile-time evaluation (`ct_project`, `ct_call`) (medium).** `const N = row()`
   where `row` uses `comptime for`/`v.@f` (test `native-cases.json:6877`) evaluates in
   the CT interpreter, not the runtime emitter. `ct_project` currently has a reflected
   member branch (`:37401`); it must understand `f.get(x)` too. `ct_call` must reject
   `comptime embed` as a runtime call in `ct_certify_range`.
5. **Value-parameter spelling in generated/diagnostic text (low).** `dr_head` and
   `dr_default_block` print `@N`, and explain/docs mention `<@k: u64>`; the internal
   `type_bounds` bit 4 representation and interface encoding do not change, so this is
   text-only but easy to miss.
6. **`@assert` diagnostic prefix is an API to `explain.grl` and tests (low-medium).**
   `explain::code_of` matches the message substring; `tests/native-cases.json` asserts
   `@assert failed: ...` (many cases). Choose the new prefix once and update all.
7. **`comptime` as an identifier (low).** No `.grl` source uses `comptime` as a name
   (only docs/historical prose), so reserving it costs nothing. `keep` remains usable
   as a parameter name (`lib/iter.grl:40` has `keep: keep F`).
8. **Template body text in interfaces/units (medium).** Interfaces carry generic
   template body text (`iface_enc_fn`; `docs/design/separate-compilation.md`), and
   function units carry replays; an old `.iface` generated before D5 may contain `@for`
   body text that the new parser refuses. Bump `IFACE_VERSION` with the syntax removal
   (or state in the release note that interfaces and unit caches must be rebuilt).
   `tools/interface-test.mjs` generates fresh interfaces and derives the version from
   `native.grl:40`, so it follows the bump automatically.

### 1.6 Ordered commits

Each commit must build (`bun tools/native.mjs build`) and pass targeted filters; keep
old syntax accepted until C4.

- **C1 — parser scaffolding (new forms, both accepted).** Add `comptime` to
  `is_keyword`; parse `comptime if/for/assert/expression/static`, `<const N: T>`, and
  `f.get(x)` (with place lowering) while keeping `@` branches. Add new parse tests in
  `tests/native-cases.json` (or a new `tests/comptime/*.grl`): `comptime if` at module
  and statement, `comptime for fields/variants`, `comptime assert`, `comptime (expr)`,
  `comptime call`, `comptime embed`, static `comptime f()`, `<const N: u64>` function
  and struct and impl, `f.get(x)` read/`&`/`&mut`/assign, `comptime for` inside
  generic and const evaluation. Update `fmt` recognition of `comptime`/`<const>` in
  the same commit if fmt tests fail on new syntax. Do not change generated derive code
  yet.
- **C2 — scanners and generators.** Update `load_file` embed prescan (native `:17804`),
  `snapshot_embed`/`embed_bytes` messages, `ct_certify_range`/`ct_operand`/`ct_project`
  for new syntax, `dr_eq/ord/hash` templates and `dr_head`/`dr_default_block` value
  generic printing, `static_resolve` initializer forms, `tail_construct`. Update
  `cli.grl` `prescan_code` for `comptime embed` and bump `fp_scan` to `scan12`. Update
  `explain.grl` message/code matching. All old `@` code remains accepted.
- **C3 — fixture/stdlib/book/docs migration.** Update `lib/tls.grl`, `lib/mem.grl`,
  `tests/comptime/embed.grl`, `tests/ffi/c_arrays.grl`, `tests/interfaces/table.grl`,
  `tests/native-cases.json`, `tests/windows-cases.json`, `book/examples/*.grl`,
  `tools/bindgen-test.mjs`, `tools/grammar-test.mjs`, `editors/vscode/syntaxes/
  grail.tmLanguage.json`, `editors/README.md`, `docs/reference.md`,
  `book/chapters/*.md`, `tools/test-native.mjs` comments. Update fmt expected strings
  in `tools/test-cli.mjs:93-97` (`<@N>` -> `<const N>`). Add `validate.grl` header
  prefix handling and a proof test; update docgen comments/effects-of test. Do this as
  2-3 commits if review size matters (compiler/tests vs lib/book/docs).
- **C4 — reject old forms.** Remove `@` branches for compile-time forms from
  `ct_form`, `ct_select`, `ct_block`, `ct_certify_range`, `ct_operand`, `ct_project`,
  `primary_operand`, `static_resolve`, `field_path`, `tail_construct`, `statement_body`,
  `toplevel_item` (keep attribute branches); `lifetime_parameters` rejects `<@`; old
  `@if/@for/@assert/@expr/@embed/@`-prefix produce targeted diagnostics with help
  (`use comptime ...`, `use <const ...>`, `use f.get(x)`). Remove the lexer/fmt
  allowances that are no longer valid; remove legacy highlighting rule. Update
  `explain` text and all rejection tests. Add a test for each old form being refused
  with the help line. Bump `IFACE_VERSION` (coordinate with D6/D7), update
  `docs/reference.md` syntax note (`docs/reference.md:884` says there is no `comptime`
  keyword today; rewrite §9), `docs/design/comptime.md` historical note, `CHANGELOG.md`.

### 1.7 Test strategy

- New positive/negative cases in `tests/native-cases.json` (or `tests/comptime/`):
  module/statement `comptime if` with untaken target branch naming nonexistent
  functions; `comptime assert` pass/fail (exact E0019 text); `comptime for` fields and
  variants, nested, in generic `T`, inside const evaluation; `f.get(v)` read,
  `&f.get(v)`, `&mut f.get(v)`, `f.get(v) = x`, packed-field refusal;
  `comptime embed` static and runtime uses; static `comptime f()` cycle/type errors;
  `<const N: u64>` and bool, mismatch/duplicate errors, derive on `<const>` struct,
  array length from `const` parameter; old-form rejection diagnostics.
- Targeted commands: `bun tools/test-native.mjs --filter 'comptime|embed|derive|interface|fmt|grammar' --jobs 4`; then full `bun tools/test-native.mjs --jobs 4` (expect baseline `x86_64: passed 3518 failed 0 skipped 23` plus new cases; if baseline changed by concurrent branch, record exact line).
- `tools/test-cli.mjs` (fmt expected output, e2e CLI, `--cache` `fp_scan` tests, edit
  receipts); `tools/interface-test.mjs` (roundtrip/verify/version tests; regenerate
  fresh interfaces, ensure format-version refusal names 26 vs 27 correctly);
  `tools/grammar-test.mjs`; `tools/fmt-corpus-test.mjs`; `tools/bindgen-test.mjs`;
  any docgen/book tests (`tools/book.test.mjs` if it builds docs).
- Commit message per commit; run full suite before the final C4 commit and before
  merging to main.

### 1.8 Risk and rollback

- **Risk:** parser dispatch ordering (`comptime` before identifiers, `if_value`/
  `match_value` expression paths), place semantics of `f.get(x)`, embed scanners,
  cached `fp_scan`/interface body text. **Mitigation:** dual-accept commits C1-C3 keep
  the old path green; tests cover every old machine; `fmt --check` corpus fixed point.
- **Rollback:** each commit is self-contained; revert C4 to restore old `@` forms while
  keeping new syntax; revert C3/C2/C1 in reverse. C2's `fp_scan` bump is safe to keep
  or revert with the cache invalidation that accompanies it. No on-disk interface
  migration beyond regenerating `.iface`/unit caches at the version bump.

---

## 2. D6 — One callable property grammar and one printer

### 2.1 Goal and grammar

Every callable type spelling uses one bracket property list (`<...>`), accepted in
any order and printed in one canonical order:

```
FnMut<keep, Send, s, no_alloc, drop(no_block)>(&Ctx) -> R
^Fn<Owned>(u64) -> u64
fn<no_alloc, no_host>(i64, i64) -> i64
cfn<no_block, no_host>(i32) -> i32
```

Canonical property order (one slot per concept; parse rejects duplicates and
contradictions):

1. **Retention** (only where a callable erasure/callback can be kept): `keep` (the
   callee may retain this callback past the call), then `Owned` (closure captures no
   borrows) or one lifetime `s` (`Fn<s>`). Default (absent) = lent/borrowed for the
   call. `Owned` and a lifetime are mutually exclusive (existing check
   `native.grl:18255`). `keep` with neither `Owned` nor a lifetime is allowed in the
   grammar only for a generic callable bound/boxed type? Decide: for an erased callable
   parameter it remains E6213 unless the closure type carries a lifetime/`Owned`; for
   `^Fn` boxing `keep` is meaningless (the box owns its environment; reject or ignore?
   reject `keep` on `^Fn` as a property error). Because audit says retention is
   "default borrowed / keep / Owned", implement the three states as orthogonal
   `keep` flag + ownership guarantee, with the existing E6213 invariant enforced at
   parameter validation. (This matches the audit example `FnMut<keep, Send, s, ...>`,
   where `keep` and lifetime coexist.)
2. **Capabilities:** `Send`, `Share`, `thread_affine` in that order (current checks:
   `FnMut<Share>` rejected; `thread_affine` with Send/Share rejected; moved from
   `closure_bounds_text_named`'s old order Send/Share/Owned/thread_affine).
3. **Lifetime:** at most one lifetime `s` (ident lowercase, resolved in `c.rnames`);
   placed after capabilities, matching `FnMut<keep, Send, s, ...>`.
4. **Invocation effect set:** `no_alloc`, `no_panic`, `no_block`, `no_suspend`,
   `deterministic`, `no_host` in that fixed order; `pure` is accepted in source as a
   shorthand for `deterministic` + `no_block` + `no_suspend` + `no_host` (current
   expansion `native.grl:18198-18203`). Canonical printer prints the expanded primitive
   names (so `pure` has one spelling in output; document that `pure` is an input
   shorthand and `@pure` remains the function attribute). Alternative: print `pure` as
   a cap; choose expansion to satisfy "two spellings of one type cannot both pass
   review".
5. **Cleanup effect:** `drop(no_alloc, no_panic, no_block, no_suspend, deterministic,
   no_host)` at the end, same effect order. Only 6 cleanup names exist today
   (`cleanup_bound_names` `:18149`: no_alloc, no_panic, no_block, deterministic,
   no_suspend, no_host); reorder canonical printing to the effect order and update the
   printer/parser's error list to match.
6. Properties not meaningful for a head are rejected with one family message naming
   the property: `fn`/`cfn` raw pointers accept invocation effects only (and `cfn`
   currently accepts only `CALL_BOUNDS`; keep that restriction; `fn` currently effect
   bits only; raw pointers have no environment so no `Owned`/`keep`/lifetime/Send/Share
   properties), `^Fn*` accepts the closure property set (boxing is the `^` prefix, not a
   property), `Fn/FnMut/FnOnce` accept the full set.

`keep` stops being a parameter prefix word. Parameter parsing changes:
- Erased callable parameter: `f: keep FnMut<Send, Owned>(...)` -> `f: FnMut<keep, Send,
  Owned>(...)`.
- Generic callable parameter (`F: Fn...; f: keep F`): `f: keep F` disappears; put the
  property on the bound: `F: FnMut<keep>(...)` or `F: Fn<keep>(...) -> U`. The
  parameter is treated as kept when its callable bound (`param_callable`/
  `callable_formal`) carries `CLOSURE_KEEP`; reject `keep` on a non-callable bound and
  reject conflicting `keep` on multiple bounds. This is the key design call (see
  `lib/iter.grl:36-64` where adapters take `f: keep F` with `F: FnMut(...)`); document
  it in `docs/reference.md §5`.

### 2.2 Exact compiler sites

#### `compiler/native.grl`

| Site | Function | Change |
| --- | --- | --- |
| `:17950-18020` | mode-bit constants | Add `CLOSURE_KEEP = 16384` (bit 14; check free: bits 6-10 FRESH_INPUT, 11 FnOnce, 12 BOXED, 13 AFFINE, 14-15 free, 16-20 DROP_BOUNDS, 24-28 CALL_BOUNDS). Update the comment listing mode bits. Add canonical order table/helper for property words. |
| `:18086-18105` | `closure_bound_bit` | Recognize `keep` -> `CLOSURE_KEEP`; keep Send/Share/Owned/thread_affine; ensure unknown word error comes from `closure_bounds_list`. |
| `:18166-18289` | `closure_bounds_list` | Single parser for every head: parse any order, reject duplicate/conflicting properties, enforce retention/capability/lifetime rules using the existing checks (Owned+lifetime, FnMut+Share, thread_affine+Send/Share), accept `pure` expansion, accept `drop(...)`; add parameter `head_kind` (Fn/FnMut/FnOnce/fn/cfn) so raw pointers reject retention/capability properties with the property-family diagnostic. Set/clear `CLOSURE_KEEP`. |
| `:18110-18146` | `closure_bounds_text_named` | Rewrite to canonical order: `keep`, `Owned`, `Send`, `Share`, `thread_affine`, lifetime, invocation effects in fixed order, `drop(...)` last in fixed order. Emit nothing when mode has no printable bits (except `keep` when set). This is the one printer used by diagnostics and `source_type_name`. |
| `:18149-18160` | `cleanup_bound_names`, `cleanup_bound_bits_list` | Reorder arrays to canonical effect order (no_alloc, no_panic, no_block, no_suspend, deterministic, no_host); update all callers (bound parsing error text, `effects` report labels, `iface`? not encoded by name; effect help). |
| `:22739-22775` | `source_type_name` | Already calls `closure_bounds_text_named`; verify order/`keep` appears; update comment `Fn<Send>(u64) -> u64` to canonical example. Check every `Fn` spelling printer (grep `push_bytes(&mut out, "Fn` and `"Fn<"`), including `closure_bound_fail` `:18618`. |
| `:25237-25270` | `parse_type_base` Fn/FnMut/FnOnce | Pass head kind to `closure_bounds_list` (replacing `closure_drop` bool usage with head semantics; preserve `fnmut`/`FnOnce` mode bits). Ensure `keep` mode bit survives `intern_args`. |
| `:25274-25327` | `parse_type_base` cfn | Pass head `cfn`; reject non-invocation properties; keep current `CALL_BOUNDS`/no-regions check with new family diagnostic. |
| `:25328-25350` | `parse_type_base` fn | Same for `fn`; raw pointers accept only invocation effects. |
| `:25102-25103` | `parse_type_base` `^` boxed closure | Reuse; `^Fn` remains `boxed_closure_type` with properties inside; reject `keep` on boxed closure (or decide: `keep` on a boxed field is redundant; document rejection). |
| `:32447-32455` | `func` parameter parse | Remove/retire `keep` prefix; if retained during migration, translate to `CLOSURE_KEEP` on the parsed type only for erased callable types (for generic F, set keep on its callable bound or reject with migration help). |
| `:33787-33795` | `interface_declaration` method params | Same removal/translation; interface method `keeps` derived from parameter types/bounds. |
| `:32560-32578` | `func` parameter finish | Derive `keeps` bit from parameter type's `CLOSURE_KEEP` (erased) or callable bound's `CLOSURE_KEEP` (generic); keep E6213 check for kept erased closure missing `Owned`/lifetime (`lent_parameter`); set local `param` 2/3. |
| `:11315-11335` | `declared_lent` | Read `CLOSURE_KEEP` instead of relying on parameter `keeps` for erased; generic `callable_formal`/`param_callable` exposes the bound's keep bit. Check `lent_parameter` definition (search) and update consistently. |
| `:11340-11362` | `refuse_unmarked_retention` | Message/help: new property syntax `f: FnMut<keep, ...>(...)`, or bound `F: Fn<keep>`; E6212 family message. |
| `:53974-54012`, `:54240-54265` | `call` argument handling (`c.funcs[f-1].keeps`) | Replace bit-mask lookup with helper `func_param_kept(c, f, arg)` reading formal type/bound keep bit; keep `lent_parameter` logic for borrowed-by-default. |
| `:8045-8080` | `return_bonds` / call result | `CLOSURE_OWNED` condition stays; ensure `keep` does not imply owned; check return-bond condition uses correct bit. |
| `:32525-32568`, `:8187`, `:18230-18275`, `:18600-18630`, `:45085-45115`, `:45393-45440`, `:45597-45640`, `:62738` | diagnostics/help | Replace raw `Fn<...>`/`keep Fn<...>` text with canonical printer or constant examples in new order; update `Fn<pure>` mention at `:32468`; update `Fn<drop(...)>` help at `:45393-45405` (`fx_cleanup_report` builds `bound` string; use canonical order/format). |
| `:19644` (`require_constraints`) and closure bound checks | `closure_bounds_hold`/`closure_bound_fail` | Ensure `want` includes/ignores `CLOSURE_KEEP` appropriately: `keep` is a retention contract on the callee side, not a capture capability; compare only capability/lifetime/effect bits in `closure_bounds_hold` and check keep at parameter/call sites. Add explicit mask to avoid every existing closure-conversion comparison changing meaning. |
| `:87833-87996` | `iface_enc_fn` | `keeps` word currently written at `:87872`; if deriving from type/bound, either keep writing derived word (byte-identical layout) or remove it and bump format. Recommended: keep the `keeps` word for one release as redundant/derived to limit test-helper churn, mark format version bump only if mode bit semantics change (it does; old readers ignore bit 14 -> must bump `IFACE_VERSION` anyway); write canonical type mode (includes keep bit). |
| `:89688-89880` | `iface_rec_fn` | Read `keeps` (if retained) and set `Func.keeps` from it; install type mode bits via `iface_r_type`; ensure keep bit on bound types is restored. If `keeps` removed, derive at install. |
| `:18618`, `:45597`, `:45635`, `:814?` | message strings | Update all `Fn<...>` spellings and `Fn<no_host>` examples to canonical order. |

#### `compiler/explain.grl`

- `:165-183` `code_of`: replace the five classifiers with one family classifier
  matching the new family message (see 2.3), keep `E6140` separate (thread_affine
  erasure is a capability diagnostic for `dyn`/`Fn`, not one of the five retention
  codes; mention if folding it too, update `E6140` text).
- `:268-285` `text`: replace E6122/E6150/E6211/E6212/E6213 entries with one entry
  (e.g. `E6220`) describing the property family, with examples in canonical grammar;
  update `W0001`/other text that shows `Fn<...>`/`keep` (`:344` E6140, `:837`/`:843`
  docs text is reference not explain? check `rg 'Fn<|keep Fn|E6122|E6150|E6211|E6212|E6213' compiler/explain.grl`).
- E6212/E6213 texts currently show `keep Fn<Owned>` / `f: keep F`; rewrite to
  `Fn<keep, Owned>`, bound `F: Fn<keep>`.
- `:104` etc unaffected.

#### `compiler/fmt.grl`

- Add a canonicalization pass `canonical_callable_properties` called from
  `format_source` after `scan`/`mark_generics` (before `layout`), in the same shape as
  `grouped_options`: locate a callable word (`Fn`, `FnMut`, `FnOnce`, `fn`, `cfn`,
  optionally preceded by `^` for `Fn*`) followed by `<` ... matching `>`; split
  top-level commas respecting nested `drop(...)`; if any token in the list is a comment
  (`kind 5/6`), leave that list unchanged (documented formatter limitation, no silent
  comment movement); otherwise sort the property token ranges into canonical order
  using the same classifier names/validations as `closure_bounds_list` (share a small
  canonical-order list in native? `fmt.grl` cannot import `native.grl` (it is a module
  in compiler); duplicate the fixed name ordering table with a test that asserts both
  lists match, or move the ordering table to a tiny `compiler/callable_props.grl` module
  imported by both. Note module dependency: `fmt.grl` is compiled into compiler; a shared
  module is clean).
- Rewrite source bytes in a `before/out` buffer (like `grouped_options` at `:2027-2056`)
  preserving comments/whitespace gaps; re-run `format_source` on rewritten source (or
  update token spans) so it is a fixed point. Normalize `pure`? leave as input
  shorthand; canonical order only per audit; if canonical printer expands `pure`,
  formatter should expand too to make one spelling — do that in the rewrite by
  replacing `pure` with its four words (decide and test fixed point).
- Existing `space()` handles `Fn<...>`; property lists fit/break via `mark_generics`;
  test `FnMut<keep, Send, s, no_alloc, drop(no_block)>(&Ctx) -> R` stays one line and
  breaks after commas as a list when long.
- `fmt.grl:495` `@N`/`const` interaction from D5; `:1059` attr state unchanged.
- `tools/test-cli.mjs` has fmt fixed-point expectations; add property-order fixtures
  and a `tools/fmt-corpus-test.mjs` check over `lib/` and `book/examples/`.

#### `compiler/docgen.grl` / `tools/lsp`

- Docgen prints raw signature text, not a type printer; `effects_of` (`:576`) scans
  `@name` only; callable property spelling in signatures passes through unchanged.
  No code change needed beyond D5 comment/test updates. If docgen highlights `keep` or
  `Fn<...>` nowhere, leave it.
- LSP `render` prints token ranges verbatim; `append_names` only generic params; no
  callable property parsing. No change needed.

#### `compiler/pkg.grl`

- No callable grammar or interface type encoding lives here (see §0). No changes for
  D6 except any version policy/doc text; do not add a duplicate `Fn<...>` parser in
  `pkg.grl`.

### 2.3 Fold the five retention diagnostics into one family

Current codes and emitters:

| Code | Emitted at | Current meaning |
| --- | --- | --- |
| `E6122` | `native.grl:45110-45114` (`fx_cleanup_report` via `cleanup_obligation`/`fx_cleanup_report`), `explain.grl:268` | cleanup `drop(...)` bound violated |
| `E6150` | `native.grl:45105-45109` (`fx_cleanup_report` invocation), `invoke_obligation` `:18044`, `explain.grl:274` | invocation effect bound violated |
| `E6211` | `refuse_unboxed_erasure` `:11227-11233` callers `:26203/:26218/:32612/:33819/:39266`, `explain.grl:277` | erased closure held without `^` box |
| `E6212` | `refuse_unmarked_retention` `:11340-11360`, `explain.grl:283` | callback kept past call without `keep` |
| `E6213` | `func` `:32567-32569`, `explain.grl:280` | kept erased closure lacks `Owned`/lifetime/borrow policy |

Plan:
- Introduce one diagnostic family code `E6220` (unused; verified against all `E[0-9]{4}`
  in `compiler/*.grl`) with one message shape:
  `callable property \`<retention|lifetime|capability|effect|cleanup|boxing>\` is not satisfied: <specific detail>`
  (or choose `E6220` + property word in the message; `explain E6220` covers every
  property). Update `code_of` to classify the new message and remove the five old
  rules; `explain::text` replaces the five entries with one; update `docs/reference.md
  §5/§8` and `README`/book references to old codes; update tests (`tests/
  native-cases.json:18769-18790`, `:10276`, `:22117`; `tools/test-cli.mjs` assertions
  for E6150 etc; `tools/lsp-test.mjs` only `@deprecated`). If CI stability policy
  requires retaining old codes in `explain` as aliases, keep `explain` old text
  pointers only (no compiler emission); the audit's fold means compiler emits one code.
- Also fold the *message wording*: one template names the failed property and the
  canonical callable type from the single printer (`closure_bounds_text_named`), so
  diagnostics and `grail fmt` cannot disagree.
- Note: the user/task prompt listed `E6112` in one place; `E6112` is the unrelated
  omitted-field code (`explain.grl:163`). Flag in PR/changelog that the folded set is
  `E6122, E6150, E6211, E6212, E6213`.

### 2.4 Migration inventory for callable spellings

Counts are `rg -o` matches in `*.grl`, `*.json`, `*.mjs`, `*.md` per directory; they
include comments and docs prose. The compiler column is mostly diagnostics/comments
and `explain.grl`; library code is concentrated in `lib/thread.grl`, `lib/pool.grl`,
`lib/iter.grl`, `lib/sync.grl`.

| Form | compiler | lib | tests | book | docs | tools | editors | research |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `keep F` / `keep Fn*` prefix | 8 (2 files) | 14 (3 files) | 23 (2 files) | 4 | 8 | 1 | 0 | 1 |
| `Fn<...>` | 36 (3 files) | 20 (2 files) | 99 (2 files) | 15 | 84 (11 files) | 5 | 0 | 7 |
| `FnMut<...>` | 3 | 15 (3 files) | 34 | 5 | 43 (5 files) | 4 | 0 | 2 |
| `FnOnce<...>` | 0 | 11 (1 file) | 23 | 0 | 3 | 2 | 0 | 13 |
| `fn<...>` | 5 | 0 | 13 | 3 | 8 | 0 | 0 | 3 |
| `^Fn...` | 13 (4 files) | 3 (2 files) | 65 (2 files) | 12 | 10 | 1 | 0 | 0 |
| `cfn<...>` | 2 | 0 | 6 | 0 | 2 | 0 | 0 | 0 |

The prefix migration sites in `.grl` are:
- `lib/thread.grl:129` (`keep FnMut<Send, Owned>`), `:425` (`keep FnMut<Send, s>`),
  `lib/pool.grl:325` (`keep FnMut<Send, Owned>`), and `lib/iter.grl:36-64,187-421`
  (erased and generic `keep F` adapters; `filter` has parameter named `keep`, which
  stays legal).
- `compiler/native.grl` helpers/messages and `compiler/explain.grl`; `lib/sync.grl`
  has `Fn<...>` bounds that need canonical order but no `keep` prefix.
- `book/chapters` and `docs/reference.md§5`, `docs/design/closure-bounds.md`,
  `callables-and-transfer.md`, `dyn-and-callable-bounds.md`; `book/examples/comptime.grl`
  etc. as applicable. `CHANGELOG.md` historical entries are not rewritten.
- `tools/test-cli.mjs`, `tools/interface-test.mjs`, `tools/lsp-test.mjs` expected
  strings; `tests/native-cases.json` diagnostics with `Fn<...>`/`keep`.
- `editors/vscode/syntaxes/grail.tmLanguage.json`: `Fn|FnMut|cfn` type regex at `:426`
  already covers names; no property-grammar regex needed (properties are words/`<...>`);
  `editors/README.md` table mention of callable bounds if any (search `keep`/`Fn<`).

### 2.5 Ordered commits

- **C1 — parser/printer scaffolding, dual acceptance.** Add `CLOSURE_KEEP` and
  canonical property parsing/printer; accept new property list and legacy `keep`
  prefix (translate to the property/bound bit); keep old output for diagnostics where
  feasible until tests migrate; update parser/checker helpers (`func_param_kept`) and
  closure conversion masks; update `func`/`interface_declaration` parameter keep
  handling and generic bound `keep`; add parser/type tests for property order,
  duplicates, conflicts (`FnMut<Share>`, `thread_affine+Send`, `Owned+s`, `fn<Send>`,
  `cfn<Owned>`, `keep` on `^Fn`), generic bound `F: Fn<keep>(..)`, and roundtrip
  printing via diagnostics/fmt.
- **C2 — migrate library and compiler call sites + diagnostics family.** Rewrite
  `lib/thread.grl`, `lib/pool.grl`, `lib/iter.grl`, `lib/sync.grl` to canonical
  properties (generic adapters to bound `keep`); update `native.grl` messages/help and
  `explain.grl`; fold diagnostics to `E6220`; update tests and docs reference §5.
  Keep legacy prefix parser for one commit (or remove in C4).
- **C3 — fmt canonicalization + interface format bump.** Add the fmt property rewrite
  pass and tests; bump `IFACE_VERSION` (coordinate with D5/D7), update
  `tools/interface-test.mjs` layout helper (`effectsAt` at `:239-300` walks
  `iface_enc_fn` fields: if `keeps` stays, offsets unchanged; if removed, update this
  helper and the test's `skip` field order). Regenerate interfaces, update
  `docs/reference.md §5` bounds table and changelog.
- **C4 — reject legacy prefix and non-canonical?** Reject `keep` prefix (targeted help
  `write Fn<keep, ...>(...)` or bound `F: Fn<keep<(...)`); parser still accepts any
  property order (source order is legal; `fmt` canonicalizes; do not make non-canonical
  order a compile error unless desired — recommend accept at parse, canonical in fmt,
  reject duplicates/conflicts only). Remove old `E6122/E6150/E6211/E6212/E6213`
  emission paths; keep `explain` old aliases only if required. Update all test
  expectations; full suite.

### 2.6 Test strategy

- Add/expand `tests/native-cases.json` callable property cases: every canonical
  spelling; order-insensitivity at parse; duplicate/conflict diagnostics; `drop(...)`
  ordering; `pure` expansion; `fn`/`cfn` restrictions; generic bound `F: Fn<keep>`;
  E6220 family messages and `explain E6220`; `tests/native-cases.json` old cases
  updated (search `Fn<`/`keep`).
- `tools/test-native.mjs --filter 'closure|callable|effects|bound|fmt|interface' --jobs 4`,
  then full suite.
- `tools/test-cli.mjs` (fmt fixed points, diagnostics CLI), `tools/fmt-corpus-test.mjs`,
  `tools/interface-test.mjs` (type mode roundtrip, bump refusal, dump), `tools/lsp-test.mjs`,
  `tools/grammar-test.mjs` (if adding any highlighting), effect tests in `tests/sched/*`
  using `Fn<no_block>`.
- Measure compile time impact of fmt pass and interface bump on `tools/compile-bench.mjs`
  (should be negligible; fmt only runs on `grail fmt`).

### 2.7 Risk and rollback

- **Risk:** `CLOSURE_KEEP` leaking into every `same_type`/`closure_bounds_hold`/symbol
  key comparison; generic bound keep semantics overloaded onto `Fn` constraint; `keeps`
  word/interface layout mismatch; `fmt` reordering tokens near comments; test churn from
  folded diagnostic code. **Mitigation:** keep keep-bit out of capability masks; add
  dedicated `carried_keep` helper; retain `keeps` wire word as derived during the bump
  or update all reader/writer/test offsets in one commit; fmt skips lists containing
  comments; add a shared property-order table module with a test against native order.
- **Rollback:** revert C4 to restore legacy prefix acceptance; revert C3 reverts format
  bump and fmt pass (regenerate interfaces); revert C2/C1 restores old messages/parser.
  No data loss; interface files from newer compiler are refused by older compiler by
  version byte, so rollback requires regenerating interfaces (same as any format revert).

---

## 3. D7-plan — effects are always part of the published interface

### 3.1 What changes in meaning

Today (docs/design/effects.md *Summaries* and *Interface files*):
- A declaration's `effects` row in the `IFACE_TAG_FN` record carries only the declared
  claims (`no_alloc`, `no_panic`, `no_block` packed with `no_suspend`/`no_host`,
  `deterministic`; `iface_enc_fn` `native.grl:87940-87994`, reader `iface_rec_fn`
  `:89843-89849`).
- The computed facts live in a separate `IFACE_TAG_FACTS` record written after bodies
  are solved (`iface_facts_bytes` `:88903-88990`, read by `iface_rec_facts` `:90727`,
  appended by `iface_with_facts` `:89045`, stripped by `iface_without_facts` for
  `--verify` at `:91235`). It is keyed by linker symbol and only contains functions
  where `fx_find` found a body row (`:88925-88936`); missing rows make a caller assume
  the worst (`unknown`), and generic templates/foreign declarations/unemitted
  signatures have no row.
- The facts record is inside the surface bytes (bytes before trailer) so changing a
  fact changes the build-cache key; but it is omitted from `--verify` comparisons and
  is not attached to declarations for API diffing; `--report effects` only walks
  emitted whole-program bodies and only reports declared claims that rely on inferred
  callees (`fx_effects` `:44746-44840`).

"Effects are always part of the published interface" requires:
1. **Every listed declaration carries a computed effect summary** — not just a
   separate symbol-keyed side record — with an explicit status when the body is
   absent/deferred (`unknown`, `template`, `assumed` foreign claim, `computed`).
   This makes an interface self-contained for the effect contract and lets a reader
   see the effects of *every* public declaration, including unmentioned helpers and
   externs.
2. **The summary is printed by `grail iface dump` next to its declaration** (currently
   facts lines are separate records with symbols; include both the declared row and
   the computed row/status in the declaration dump, and keep facts lines for
   `runtime.facts`/diagnostics).
3. **The summary participates in semantic interface comparison and semver**: changing
   an exported function's inferred effects (e.g., a private helper starts allocating)
   is an observable API change even when declared claims are unchanged; a package
   upgrade that widens an exported effect must be classed as breaking (compatibility
   line bump per `pkg.grl:2561`), and `grail check --interface`/`--verify` must report
   effect changes rather than stripping them blindly (while still allowing source
   checks before bodies are emitted: see design below).
4. **The attribute remains an upper-bound promise**; the computed row is a fact, and
   the two are printed separately (`effects <declared>` + `computed <facts/status>`).

### 3.2 Interface format design (`native.grl`, not `pkg.grl`)

Recommended layout (format 5 / `IFACE_VERSION = 27`):
- In `IFACE_TAG_FN` (`iface_enc_fn:87833`), after the existing declared-claims bytes
  (keep the current four/five one-byte claims exactly as today so the claims row stays
  independently decodable) and before the body text, append a **computed effects
  block**:
  - `status` byte: `0=unknown` (no body/summary available; conservative maximum:
    alloc, fail, entry, block, suspend, host, nondeterministic all possible),
    `1=computed` (facts solved for this symbol in this run), `2=assumed` (foreign
    declaration with declared claims trusted), `3=template` (generic template whose
    instances are solved per instantiation), `4=interface-method` (declaration;
    implementations carry their own computed rows). Add a length/count-protected shape
    so future fields are version-gated.
  - effect bits: `alloc`, `panic`, `entry_panic`, `block`, `suspend`, `host`,
    `det` (reuse the facts record's bit meanings; include `trap/abandon/affine`
    execution facts if we decide they are part of the public contract; at minimum
    the six checked effects the report traces plus entry/panic bits already in
    `IFACE_TAG_FACTS`); witness symbols `alloc_via`, `panic_via`, `block_via` as
    length-counted strings (same as `iface_facts_bytes`), omitted/empty when unknown
    or not recorded.
  - For `status=unknown`, bits may be all 1 (max) or explicit; define reader to treat
    unknown as maximal so an interface with no body never under-approximates.
  - Keep `keeps`, params, ret etc where they are (D6 may reorder/add fields; coordinate
    the single version bump).
- **Runtime facts file**: `runtime.facts` has no module declaration surface; keep
  `IFACE_TAG_FACTS` record as its format (now also include status? it is all computed;
  bump version byte with the same `IFACE_VERSION`). `fx_write_runtime_facts`
  (`:92320`) and `fx_read_runtime_facts` (`:92420`) use the shared version constant.
- **Writer paths**:
  - Pass 1 (`iface_emit_all`/`iface_module_bytes` before bodies) writes a placeholder
    function record with `status=unknown`/template; this keeps the record framing
    consistent and makes the early published interface structurally valid. After
    `fx_solve` (`:94190`), `iface_emit_facts` (`:92467`) re-encodes each module
    interface with solved rows. Today it copies the old file and appends a record
    (`iface_with_facts` `:89045`); replace with a re-encode using
    `iface_module_bytes` plus a per-function facts table (or extend
    `iface_facts_bytes` to produce per-declaration rows and splice into fn records;
    re-encoding whole module bytes once is linear and simplest, but must preserve
    byte-for-byte roundtrip on read-back (`iface_roundtrip` and `iface_reproduce`
    tests)).
  - `iface_facts_bytes` (`:88903`) becomes the source of rows: produce a row for
    every listed function (not skipping `fx_find == 0`; emit unknown/template/assumed
    status), keeping symbol-sorted order for the facts record if retained for
    runtime; add helper `fx_summary_of(c, func_index)` returning status+bits+witnesses.
  - `iface_listed_fns` (`:88805`) includes public/kept fn records; ensure generic
    templates and interface methods are in the list; interface methods already written
    under interface/impl sections (`iface_rec_iface`/`iface_rec_impl`) need rows too
    (their method body is in the same interface as default, or implementations have
    rows).
  - `iface_with_facts` (`:89045`) / `iface_emit_facts` (`:92467`): update to rewrite
    fn records; remove `IFACE_TAG_FACTS` appending for module interfaces (keep tag
    known for runtime.facts backward? version bump refuses old files, so reader can
    require rows in fn records and keep tag 20 only for runtime facts).
- **Reader paths** (`iface_rec_fn:89688`): parse computed block after declared claims;
  install `c.fx_row[k] = 1` and `fx_own_alloc/panic/block/suspend/host/det/entry`
  exactly where `iface_rec_facts` (`:90727-90810`) does today, but keyed by the
  declaration's symbol; for `status=unknown`, install a conservative "unknown edge"
  row (all effects possible) rather than silently lacking a row; for `status=assumed`
  install declared bits with assumption; for `template` defer to instantiation.
  `iface_rec_facts` remains for runtime.facts or is simplified to read the same row
  encoding from `IFACE_TAG_FACTS`.
- **Dump**: `iface_rec_fn` phase 0 prints the declaration's `effects <declared>` row
  (already does at `:89850-89875`) and adds `computed <bits/status> ...` (witness
  names as today's `facts` line). Update `iface_lines`/`grail iface dump` tests in
  `tools/interface-test.mjs` (its `effectsAt` helper at `:239-300` walks
  `iface_enc_fn`; update offsets/fields and expected dump regexes). Keep the separate
  `facts` record rendering for `runtime.facts`.
- **Verification**: `iface_verify_module` (`:91196`) compares interface to source
  before bodies; now a declaration's computed block is absent/unknown from source
  pass. Redefine:
  - verification compares declarations with `status/unknown`/`template` ignored, or
    pass 1 source re-encode produces the same unknown placeholders and a separate
    step compares solved rows only when `--verify` runs with bodies (it currently
    compiles to pass 1 only and strips facts). Define: `iface_without_facts` becomes
    `iface_without_computed_effects` that rewrites fn records dropping the computed
    block (or verifier decodes both to declaration lines and skips `computed` lines,
    analogous to today's strip). Keep byte-for-byte validation of records; add
    tests that editing a computed effect row (with valid seal) is detected by
    `--verify-interface` when bodies are solved or by semantic diff; do not weaken
    seal/trailer checks (`iface_seal`).
  - `--verify-interface` docs (`docs/design/separate-compilation.md` line 528 row 13
    `fn` record contents, section on `facts` record) must be updated to the new
    format; `tools/interface-test.mjs:191-293` `effectsAt`/layout test must be
    updated; `tools/cache-test.mjs` `surfaceOf` (`:780-797`) checks body-only edits
    leave surface unchanged — with rows moved into fn records, a body edit that
    changes no declaration but changes inferred effects **will** change the surface
    by design (D7 requirement); update that test to assert a body edit with same
    inferred effects is unchanged and one that changes effects changes surface
    (currently it edits a body and expects surface unchanged at `:789-790`; choose a
    neutral body edit).
- **`iface_surface` / `iface_surface_len`**: remain "bytes before trailer"; with rows
  inside fn records they automatically include computed effects. `iface_with_facts`/
  `iface_surface` logic for appending tag 20 can be removed for module interfaces;
  `record_unit_surfaces` (`cli.grl:3345`) and cache keys keep using
  `native::iface_surface`; verify cached modules invalidate on effect change (test in
  `tools/cache-test.mjs`: change private destructor/helper effect, interface surface
  changes, dependent rebuilds).
- **`fixed` facts/`fx_row`**: `fx_write_runtime_facts` still writes runtime.facts with
  tag 20 and version 27; runtime reader checks version; `iface_dump` on runtime.facts
  still works.
- **Generic templates**: interface carries template body text (`iface_enc_fn`), and
  consumers compile specialisations themselves; row `status=template` plus declared
  claims. If a library exports a generic and the caller never emits an instance, no
  computed row exists; document in `docs/design/effects.md` that template rows are
  declared bounds + deferred instances, and `--report effects` labels them. (A
  parametric summary is the effects.md "Follow-up: closure-parametric summaries", out
  of scope.)

### 3.3 `--report effects` implementation changes

Current implementation (`native.grl:44594-44845`):
- `fx_effects(c, selector)` at `:44746`: walks `fx_source_functions` (`:44657`), for
  each `source[root]` with `fx_promises(c, root) != 0` (declared claims only) and root
  public/non-std/same-package (`:44800-44810`), runs a BFS per effect bit over emitted
  graph edges using parent arrays of `source.len()`; reports only paths to a
  different boundary module whose promise lacks the effect (`fx_relies_on` `:44690`,
  `fx_effect_path` `:44705` output `  @no_alloc: api::f -> ... (inferred, not
  declared)`).
- `cli.grl:9802-9808` refuses `--report effects` with `--cache`, `--watch`, `--diag`,
  `--interface`, `--split`, `--report-checks`, or `--report effects --json`; native
  option parsing at `native.grl:93790-93800`; report prints after code emission
  `:94483`.

Plan:
1. **Report every published declaration's effects**, not only claims:
   - Root selection: emit a row for each published/exported function in the boundary
     (same boundary rules: root package or non-std module; include public declarations
     with zero claims). Two report modes or sections:
     a. `declared` (current promise-reliance report): keep existing output shape and
        selector `effects:FN`.
     b. `computed`/`undeclared`: for every root, list each set effect bit and whether
        it is covered by an explicit declaration (`fx_promises & effect == 0`), with
        the witness path or `unknown`/`template` status from the interface row.
     Add `--report effects` default prints both sections (or `--report
     effects:declared` kept for old tests and default changes documented). Each line
     includes canonical effect name and path; for interface rows without local body,
     print `(published effect from interface)` and the provider path; for unknown,
     print `(unknown target)` instead of silently omitting.
   - `fx_effect_path`/`fx_report_edges` reuse; add `fx_effect_source(c, root, effect)`
     returning path/status; handle `fx_row[k] != 0` (installed from interface) as a
     leaf with label; `fx_report_root` (`:44594`) must resolve declarations that have
     an interface row but no body (return `fx_find(sym)` if row exists; allow
     selector matching a public declaration in the current module/entry module).
   - Change `fx_relies_on`/promise logic to separate "effect is declared on callee"
     from "callee row is unknown"; include `no_suspend`/`no_host` and `pure`
     components (already in bits list).
2. **Interface-driven mode**: when `--interface DIR` is passed, read `.iface` rows
   rather than requiring bodies; `--report effects` then works in a consumer build
   with `--cache`/`--split` (remove the gate in `cli.grl:9802-9808` for effects and
   add `--json` support; keep `inputs` standalone restriction). If an interface row
   is `unknown`, report it as unknown; if provider interface has computed rows, report
   declared vs computed comparison.
3. **JSON output**: add `--report effects --json` (currently refused) producing an
   array of objects `{root, effect, declared: bool, status: "computed"|"assumed"|
   "template"|"unknown", path: [...], callers: n}`; implement in `fx_effects` via
   `host::print` JSON escaping helper (check existing JSON diagnostic writer at
   `native.grl:12347` or cli report_json pattern) so tooling can gate CI.
4. **Cost optimization**: current per-root/per-effect BFS allocates `parent` array of
   `source.len()` (`:44790` inside loops) and can be O(roots * effects * edges); with
   all published roots this is too slow on e.g. `lib/`. Replace with:
   - build reverse adjacency once (`fx_report_edges` returns forward; build reverse
     or reuse `fx_edge_from/to`);
   - reverse BFS/memo per effect from all boundary-crossing nodes/leaking nodes to
     roots, or a per-effect worklist that records one parent per reached node from
     each root group (at minimum share scratch arrays and avoid allocation per root);
   - guarantee deterministic output order (source order roots, fixed effect order,
     stable path tie-break: current source-order "equally short report paths" comment
     at `:44641`; preserve).
   - Keep report separate from `--cache`/`--watch` only where required; document
     report is not a proof.
5. Update `docs/reference.md §8`/§12 and `docs/design/effects.md` *Finding inferred
   dependencies*; `tools/test-cli.mjs` has effect-report assertions around `:700-730`
   (`@no_alloc: api::downstream -> ...`), update/add JSON and undeclared rows;
   `tools/budget-test.mjs` if budgets affected.

### 3.4 Semver, interface version bump, and pkg.grl

- `IFACE_VERSION`: bump 26 -> 27 (coordinate D5/D6; one bump per release); update the
  format history comment at `native.grl:86424-86456` describing the new per-fn
  computed effects block / runtime facts compatibility. Update
  `tools/interface-test.mjs:39` auto-reads version, but its format/layout assertions
  and `effectsAt` offsets and expected dump text must change; `tools/cache-test.mjs`
  surface tests; `tools/pkg-test.mjs` if it dumps interfaces (`:495`).
- `VERSION` / semver:
  - Compiler: `VERSION` 0.9.0 -> 0.10.0 on this release (pre-1.0 compatibility line
    `0.minor` per `pkg.grl:2561`); `CHANGELOG.md` entry states interface format 27,
    effects-in-interface, report changes, regeneration requirement.
  - Package API rule (document in `docs/reference.md`/`docs/design/package-manager.md`
    and implement the checking tool): a change in a published function's computed
    effects or declared claims is a semver-visible API change: widening an effect
    (false -> true) or removing/narrowing a declared promise is breaking (requires
    compatibility-line bump: major at >=1.0, `0.minor` at 0.x); narrowing an inferred
    effect or adding a promise is additive/minor. Note `pkg.grl` has no publish/API
    diff command today, so add the enforcement at the interface layer:
    - add `grail iface diff OLD.iface NEW.iface` in `cli.grl:12817` (`iface_command`,
      currently only `dump`/`roundtrip`) dispatching a new native flag
      `--iface-diff`; implement in `native.grl` as a decode-both (phase 0/text or
      structured diff) comparison of declarations + declared claims + computed rows,
      outputting changed declarations and exit nonzero on breaking changes; support
      `--json` if report JSON helper exists.
    - if the package workflow later gains a publish command, `pkg.grl` calls the same
      native diff or consumes its report; `pkg.grl`'s pure semver helpers are already
      sufficient (`semver_order:1349`, `requirement_line:2585`), no binary interface
      parser goes into `pkg.grl`.
  - Alternatively keep `grail iface diff` as a standalone CLI command and document
    that package publishing uses it; do not silently change `pkg::plan` resolution
    (that would require dependency manifests carrying exported effect metadata,
    a larger follow-up).
- `pkg.grl` concrete change if any: none required for encoding; optionally add a
  helper/test for compatibility-line classification (`docs/design/package-manager.md`
  section 3.1) if we expose diff exit status; otherwise docs + `VERSION` + changelog.

### 3.5 Cost

- **Interface bytes:** +~8-24 bytes per function record (status + bits + optional
  witness strings; witnesses usually only for nonzero facts). For a 1k-function
  interface this is tens of KB, linear read/write; interface encode already runs twice
  (pass 1 and after solve) and re-encoding whole module bytes after solve adds one
  encode pass per module (currently `iface_with_facts` copies bytes + appends; the new
  shape requires re-encode or in-place splice). Measure compile time with
  `tools/compile-bench.mjs`; expected <1-2% on per-module builds, zero on cached runs
  except key computation (surface digest longer).
- **Runtime facts:** unchanged size plus version byte; read/write linear.
- **`--report effects`:** current implementation is O(#roots * 6 * E) with per-root
  parent arrays; making all exported roots report can be 10-100x slower on large
  programs if unoptimised. Reverse/memoised traversal makes it O(6 * (V + E) + output)
  and is required in the same commit that reports all declarations. Add a budget/time
  test on the compiler corpus; keep report out of normal builds.
- **Cache invalidation:** format bump invalidates saved `.iface` and unit bodies; a
  body edit that changes inferred effects now changes the interface surface (desired)
  so dependents rebuild. `iface_without_facts`/verify cost unchanged (linear).

### 3.6 Ordered commits

- **C1 — format 27 writer/reader + dump.** Add computed block to `iface_enc_fn`,
  `iface_rec_fn` reader, `fx_summary_of`; keep tag 20 for runtime.facts; update
  `iface_with_facts`/`iface_emit_facts`/`iface_facts_bytes`; bump `IFACE_VERSION` and
  format comment; update `tools/interface-test.mjs` layout helper/expectations,
  `cache-test` surface expectations; add tests for statuses (computed/assumed/template/
  unknown) and roundtrip/verify. (If D6/D5 landing later, coordinate the single bump:
  make this commit the bump owner or stage constant bump once.)
- **C2 — verification and reader consumers.** Update `iface_without_facts`/
  `iface_verify_module` to ignore/compare computed rows appropriately, `iface_dump`
  rendering, `observe`/row installation into `fx_row`, unknown-as-max handling; tests
  that corrupt/alter an effect row (sealed) are refused/flagged by diff/verify;
  `interface-test` + `pkg-test` iface dump test updates.
- **C3 — `--report effects`.** Rewrite `fx_effects` root selection/report sections,
  add interface-row leaf handling and unknown/template labels, JSON output, reverse
  traversal/memoisation, allow `--interface` and JSON (remove cli gate for effects),
  update docs and tests. Keep old output test fixture compatible or update assertions
  deliberately.
- **C4 — `grail iface diff`, semver rule, docs/changelog, version bump.** Add
  `iface diff` command/native option; document rule in
  `docs/reference.md`/`docs/design/effects.md`/`package-manager.md`; bump `VERSION`
  0.9.0 -> 0.10.0 and `CHANGELOG.md`; add CLI test for a breaking/widening effect diff.
- Run full suite after C3 and C4; measure bench.

### 3.7 Risk and rollback

- **Risk:** format bump breaks all vendored/test interfaces (must regenerate; tests
  generate their own but docs/examples may reference old files); verify/roundtrip
  byte-for-byte invariants fail if facts rows aren't deterministic (symbol order,
  witness names, unknown vs absent); `--verify` must not false-fail before bodies;
  effect report all-roots cost. **Mitigation:** deterministic row ordering, explicit
  statuses, test matrix for pass1/pass2/readback/verify/roundtrip, benchmark report.
- **Rollback:** revert C4/C3/C2/C1 in reverse; old format 26 interfaces are refused by
  new compiler and vice versa after bump, so rolling back requires regenerating
  interfaces with the old compiler (document in commit message). No source-language
  changes in D7, so source rollback is clean.

---

## 4. D10-plan — `[K: V]` methods resolve with the type

### 4.1 Goal and current state

`[K: V]` is a compiler-owned type spelling whose nominal type is `hashmap::Map<K, V>`
and whose literals/constructors/helpers lower to `hashmap` functions, but a declared
module today must write `use hashmap;` to get the module loaded (and its methods
resolved). Scripts get it implicitly only when `is_script` and `lexer::writes_map`.
The fix is to make the map implementation module load on demand the same way `core`,
`scalar`, `iter`, and `results` do — **not** core/scalar's unconditional load (map is
bulky and not every program uses it), but implicit load triggered by the type/syntax
in every module, plus no method visibility gate.

Exact compiler facts:
- **Implicit module load (native)** `native.grl:40188-40208`: `for implicit in 2`
  adds `core` and `scalar` to every program. `iter` on `calls_iter`/range at `:40225`,
  `results` on `map_err` at `:40238` are loaded inside the queue loop for every
  source. The script-only block at `:40248-40315`: `is_script := (in_std_dir==0) &&
  (h.module.len()==0)`; `:40278-40290` loads `hashmap` only when `is_script &&
  writes_map(text)`; `:40291-40315` loads vecs/strings/pool for scripts. Header
  `use` lines are processed at `:40320-40345`; `mod_from_iface` at `:39982` handles
  `--interface` dirs.
- **Driver/cache module discovery (cli)**: `prescan_file_info` `cli.grl:6750-6810`
  records `info.uses`; `:6771` adds `iter` for `has_iter/range` regardless of module;
  `:6774` adds `results`; `:6778-6792` adds `hashmap/vecs/strings/math/pool` only
  `if info.module.len()==0` (script); `prescan_code` marks `st.has_map` at `:6617-6622`
  for any `:` inside `[...]` (works for declared modules too). `groups` build
  `uses` edges at `cli.grl:2361-2376` and `:2652-2676`; `group_table_find` / implicit
  names at `:2700-2730`; `record_unit_surfaces` `:3345` and `unit_key` include uses.
  Cache fingerprint format `fp_scan()` `:6813` returns `"scan11"`.
- **Map type creation**: `parse_type` `native.grl:24534`/`:24565-24568` builds
  `named_type(c, "hashmap", "Map", [K,V])`; `map_expression` `:71255-71375` builds
  the same for untyped literals at `:71373`; `map_call` `:71190` calls
  `find_func("hashmap", name)` (`with_seed`, `map_insert`, `map_get`,
  `map_get_mut`, `map_len`, `key_at`, `value_at`, `entry_at`) and fails `map
  operation needs its standard library helper` if `hashmap` is absent; `map_new` `:71219`
  uses `rt_random_seed` + `with_seed`; `map_index` `:73939`; map `for` lowering
  `:80568-80680`.
- **Method resolution**: map methods (`len`, `get`, `get_mut`, `insert`, `remove`,
  `contains`, `clear`, `entry`, `key_at`, `value_at`, ...) are ordinary public inherent
  methods in `impl<K: Hash + Equal, V> Map<K, V>` (`lib/hashmap.grl:281-424`), parsed
  under the `hashmap` module and found by the nominal `k == 8` branch of
  `collection_method` `native.grl:68787-68875` via `inherent_method_split`
  (`:34371`) / `inherent_method_for` (`:34404`) / `private_module(".inherent_", d)`;
  `find_func` (`:23574`) only requires `public`, not a per-module import table.
  `find_decl` deliberately hides `hashmap::Map` from source naming
  (`:23511`, `:23532`), but returns the declaration for internal type creation; if
  `hashmap` is not loaded, `named_type` fails at `:24120` "concise type needs its
  standard library module" (so a declared module without `use hashmap;` fails at the
  type synthesis/literal too, before method lookup).
- **Why auto-load is the minimal fix**: once `hashmap` is registered/loaded (from
  source or `.iface`), both `Map` and its inherent impl methods are present globally;
  no separate import visibility check applies to inherent methods, and `map_call`'s
  helper lookups succeed. The compiler already relies on this for `iter`/`results`
  in declared modules; `cache_test`/module grouping just needs `hashmap` in the
  dependency graph.

### 4.2 Exact changes

#### `compiler/native.grl`

1. **Move the map load out of `is_script`**: in `load_files`/module queue loop
   (`native.grl:40209-40315`), add before/next to the `iter`/`results` blocks:
   ```
   if !mod_known(&c, "hashmap") && lexer::writes_map(text) {
       found := mod_find(&c, "hashmap");
       if found.len() != 0 {
           c.mod_names.push(copy_bytes("hashmap"));
           c.mod_file_names.push(copy_bytes("hashmap"));
           c.mod_files.push(found.copy());
           queue.push(found);
           queue_text.push(u8[]);
           queue_fidx.push(c.mod_files.len());
       }
   }
   ```
   and remove `:40278-40290` from `if is_script` (leaving vecs/strings/math/pool
   script behaviour unchanged). Guard against self-load when compiling module
   `hashmap` (`mod_known` already true because its own module name is in `mod_names`;
   verify for source build where `header_of` adds it at `:40172`; also check interface
   build `--interface` where module names come from CLI/iface, add
   `!same(c.module,"hashmap")` if needed).
   Handle interface-provided maps: if `writes_map(text)` and `mod_from_iface(&c,
   "hashmap")` is true, the iface path already registers module/decl; ensure the
   check uses `!mod_known && !mod_from_iface` like `iter`/`results` or loads interface
   via the normal queue; for `--interface DIR` module graphs, the driver below adds
   `hashmap` to `info.uses` so its `.iface` is loaded.
2. **Built-in method fallback (optional plan B)**: if we want `[K: V]` methods even
   when `hashmap.iface` is missing/trimmed (e.g., a consumer builds only with a map
   type from another interface without stdlib `hashmap` interface), add an explicit
   branch in `collection_method` before nominal dispatch:
   `if is_map_type(&mut c, xty) { ... }` mapping `len` -> builtin length / `map_len`,
   `get`/`get_mut`, `insert`, `remove`, `contains`, `clear`, `entry`, `key_at`,
   `value_at`, `entry_at` to `map_call` or generated calls. This duplicates the
   surface list between `hashmap.grl` and the compiler and is not needed if stdlib
   interface is always present; recommend defer plan B, use auto-load only, and add a
   test that interface-only build with stdlib interfaces works. If a user program
   overrides `hashmap` or hides it, the current `find_decl`/reserved module rules
   apply; keep the reserved-module check.
3. **Module ordering**: `file_visit_order`/`load_file` queue order already handles
   `use` dependencies; hashmap's own `use iter/hash/core/default/clone` are processed
   when its file enters the queue; ensure `core`/`scalar` implicit load happens before
   and no cycle: `hashmap` uses `iter`, which uses `core` etc.; queue insertion sets
   `mod_names` before reading its `use`s (comment `:40334`), so cycles are safe.
   `iter` is also auto-loaded by `calls_iter`; `hashmap.grl` itself uses iter types/
   methods, so its own processing adds iter if not known.
4. **Map type interface encoding**: no change needed if `hashmap` interface is
   registered; `named_type` still looks up `find_decl_internal("hashmap","Map")`.
   For an interface file whose public signature has `[K: V]`, `iface_w_type_now` writes
   nominal `hashmap::Map` via `iface_w_ref`/env or `iface_env`; a reader with
   `--interface` requires `hashmap` declaration present from `hashmap.iface`, which
   the driver dependency fix below ensures. Add a test: provider module `module a;
   pub fn f(m: [u64: u64]) -> u64 { m.len() }` (no `use hashmap;`) built with
   `--interface`, consumer uses `a::f` / map; verify `.iface` roundtrip/dump and
   `--verify`.
5. **Messages**: `named_type` failure `:24120` remains for missing stdlib root (e.g.,
   compiler built without lib/hashmap.grl); `map_call` `:71193` remains as an internal
   guard ("map operation needs its standard library helper"); no new user-facing error
   when the auto-load succeeds.

#### `compiler/cli.grl`

1. `prescan_file_info` (`cli.grl:6750-6810`): move/add `hashmap` use:
   replace `if info.module.len() == 0 { if st.has_map { info.uses.push("hashmap"); } ... }`
   with an unconditionally checked block before/near `iter`/`results`:
   `if st.has_map && !eq(info.module, "hashmap") { info.uses.push(copy("hashmap")); }`
   (keep vecs/strings/math/pool under `info.module.len()==0` for now). Also avoid
   duplicate uses if the source wrote `use hashmap;` (check existing dedup logic; `info.uses`
   may contain duplicates harmlessly, but dedupe like others if present).
2. `prescan_code` `st.has_map` detection `:6617-6622` currently only flags `:` inside
   `[...]`; confirm this covers `[K: V]` types and map literals in declared modules
   (yes, depth stack is over all tokens including declarations; top_level bool not
   consulted there). Add a sanity test for `pub fn f(m: [u64: u64])` without a literal
   — the type itself contains `[u64: u64]` so `has_map` true.
3. `groups` module graph (`:2361-2376`, `:2652-2676`, `:2700-2730`): adding `hashmap`
   to `info.uses` makes the driver schedule/load `hashmap.grl`/`hashmap.iface` for
   declared modules. Check `mark_module_closure`/`in_prelude` logic (`:2700-2730`) does
   not duplicate or skip it; `hashmap` is a standard module and should be in
   `lib`/interface roots; the script-only `implicit_names` code can remain for
   vecs/strings/clone/math (or if script vecs already adds hashmap via info.uses,
   avoid duplicate harmless).
4. Bump `fp_scan()` `cli.grl:6813` from `"scan11"` to `"scan12"` because cached fp
   records for declared modules without `use hashmap;` must be recomputed (the
   dependency graph changes on unchanged source). Update comment at `:6813` if it
   mentions map.
5. No changes to `resolve`/`pkg.grl`; map module is stdlib, loaded by roots.

#### `lib/hashmap.grl` / docs

- No API change required. Optionally remove the now-unneeded `use hashmap;` from
  `bench/hashmap.grl` (demonstrates no import needed) and update `docs/reference.md
  §12`/`book` map section to say map methods need no `use hashmap;`; keep `hashmap::`
  documented for extra constructors/seeds (`with_seed`, `random_seed`) if those remain
  qualified or map literal constructor. If doc shows `use hashmap;` examples, remove
  statement/comment.
- Check `lib/concurrent_map.grl` and `lib/btree.grl`: they may name `hashmap` or
  `[K: V]`; with auto-load, their explicit `use hashmap;` remains valid (no-ops);
  no need to edit except docs/cleanup.
- `compiler/lexer.grl` `writes_map` already used; no new scanner needed for cli
  because `prescan_code` has `has_map`. Ensure `@`/`comptime` D5 changes don't alter
  map detection (comments/strings skipped).

### 4.3 Cost

`lib/hashmap.grl` is 424 lines and uses `iter` (868), `hash` (594), `core`,
`default` (101), `clone` (99); a declared module that merely mentions `[K: V]` now
loads this stdlib closure (previously failed without `use hashmap;`). Parsing cost is
linear in those files, shared across modules in whole-program builds and cached per
module groups in split/cache builds; no object code/emitted methods unless called.
Mitigations if cost shows up (measure with `tools/compile-bench.mjs` on a small
map-free vs map-using module in per-module mode):
- Plan B built-in dispatch avoids loading the module for method calls on map values
  but still needs the nominal `Map` declaration/type metadata and literal helpers
  (`map_get`, `with_seed`, `map_insert`, iteration helpers), which live in `hashmap`
  — so it only removes the module's *inherent impl* parsing, not the file; auto-load
  stays simplest.
- `writes_map` scans the whole source per module; already in use for scripts, linear
  and cheap relative to lexing.
- Interface builds: adding `hashmap` as dependency grows per-module build schedule by
  one standard group, shared via cache; `.iface` output for a module with `[K: V]`
  already needs `hashmap` env/declaration; test that `--interface` output includes
  `hashmap.iface` normally via std module interface dir.

### 4.4 Migration inventory

This is a compiler behaviour fix, not a source syntax change:
- Sources with `use hashmap;` whose import becomes redundant: `bench/hashmap.grl:4`,
  `tests/...` fixtures, `lib/concurrent_map.grl` (built on hashmap), docs/book examples
  — can remove the `use` where only for map methods, but leaving it is valid. Count
  `use hashmap;` sites with `rg -n 'use hashmap;'` before deciding cleanup; keep
  `hashmap::with_seed`/qualified uses if any.
- Sources that currently cannot compile without `use hashmap;` (declared `module`
  files using `[K: V]`) become valid; add regression fixtures rather than migrate.
- Cache: bump `fp_scan`; clear/regenerate test artifacts; no interface version bump
  needed for D10 (map type encoding unchanged).

### 4.5 Ordered commits

- **C1 — native auto-load**: move `hashmap` load in `native.grl:40278-40290` to the
  per-source implicit load path beside `iter`/`results`, guarded for `hashmap` itself;
  add native test (declared module with no `use hashmap;` using `[K: V]` methods and
  `[K: V]` constructor/literals, including generic `T`? map methods on concrete types;
  `--skip`/interface build). Run `--filter 'map|hashmap'`.
- **C2 — driver/cache**: update `prescan_file_info` `cli.grl:6778`, bump `fp_scan`
  `cli.grl:6813` to `scan12`, ensure `groups`/cache/interface paths include `hashmap`;
  add tests in `tools/test-cli.mjs`/`tools/cache-test.mjs`/`tools/interface-test.mjs`
  for a declared module with map type no import, warm/cold cache, `--split`,
  `--interface`, `--verify-interface`, `--use`.
- **C3 — docs/examples cleanup (optional)**: remove redundant `use hashmap;` in
  `bench/hashmap.grl`/docs examples, update reference §12/book, add changelog; test
  full suite.
- If `--interface` path turns out to require an explicit stdlib interface dependency
  list change, split that into C2a (driver manifest dependency) and C2b tests.

### 4.6 Test strategy

- Fixture `tests/native-cases.json` or new `tests/modules/map_no_use.grl`:
  `module mapuser; fn main() { mut m := [u64: u64](); m.insert(1, 2); ... }` with no
  `use hashmap;`; check `m.get`, `m.get_mut`, `m.insert`, `m.remove`, `m.contains`,
  `m.len`, `m.clear`, `m.entry`, indexing `m[k]`, `for k, v in &m`, `[:]`, map
  literal, `[u64: u64]::with_seed`, map in struct field/function signature/return,
  generic function taking `[K: V]`.
- Existing `use hashmap;` tests must still pass; verify no duplicate module load or
  symbol conflicts; check `hashmap` module itself compiles (`writes_map` true in
  `lib/hashmap.grl:?` probe; guard self-load prevents cycle).
- Build modes: whole program, `--split --jobs`, `--cache` cold/warm, `--interface`
  emit/use/verify, `--print-inputs`/module list includes hashmap exactly once, package
  build (`tools/pkg-test.mjs` if map).
- Commands: `bun tools/test-native.mjs --filter 'map|hashmap|module|interface|cache'
  --jobs 4`; then full `bun tools/test-native.mjs --jobs 4`; `tools/test-cli.mjs`,
  `tools/cache-test.mjs`, `tools/interface-test.mjs`, `tools/pkg-test.mjs`.
- Perf check: time a small declared-module map program and a map-free one with
  `tools/compile-bench.mjs`/`hyperfine`; confirm incremental/cached builds unchanged.

### 4.7 Risk and rollback

- **Risk:** implicit module addition changes module graph/cache keys and may alter
  name resolution in modules that previously didn't load `hashmap` (e.g., a user
  function named `hash`/`iter`? Loading hashmap also loads its dependencies `iter`,
  `hash`, `clone`, `default`; their public inherent impls for vectors/hash etc become
  visible in modules that write maps — desired for map methods, but could introduce
  method resolution changes/ambiguities if a module defines an interface method with
  a colliding name; test corpus catches). `hashmap` file itself has maps and could
  recursively add itself; guard. Interface-only builds without stdlib `hashmap.iface`
  fail; test and keep normal stdlib interface distribution. Cache fingerprint stale
  without `fp_scan` bump; must bump.
- **Rollback:** revert C2/C1; `fp_scan` bump is forward-only for caches (old cache
  entries simply miss); no source/interface format change, so rollback is clean.
  If ambiguity/regressions appear in a specific module, a narrow opt-out (not
  recommended) would be to keep script-only plus add a targeted `use hashmap`; but
  the goal is resolution with the type, so fix collisions rather than gate.

---

## 5. Execution order across plans

Independent, but shared interfaces/versioning make this order cheapest:
1. **D5** (syntax-only, no ABI/interface semantics; dual-accept commits; bump
   `fp_scan` and coordinate `IFACE_VERSION`).
2. **D6** (callable grammar/printer; parser accepts old prefix during migration;
   interface mode keep bit; one `IFACE_VERSION` bump with D5 if same release).
3. **D7** (effects-in-interface; format bump; depends on D5/D6 format decisions;
   build `iface diff` once format stable).
4. **D10** (map auto-load; independent; can land any time; its `fp_scan` bump can be
   combined with D5's `scan12` or separate `scan13` if D5 landed first — coordinate
   exact string in `cli.grl:6813`).
Each plan's commits are self-contained and full-suite green; do not mix D5's syntax
removal with D6's parser property changes in one commit. Update `CHANGELOG.md` with
each user-visible step and regenerate committed interfaces if any exist in the tree
(`rg -l 'GRIF'` or `find . -name '*.iface'`).


## 6. Judgement calls and explicit non-goals

These are the places where the audit leaves an implementation choice, or where this
plan deliberately stops short.

1. **D5 `comptime embed` vs bare `embed`.** The audit table shows `embed("p")` as a
   possible builtin and also `comptime embed("p")`; this plan chooses `comptime
   embed("p")` only, so there is one compile-time grammar and no new global function
   name that user code can collide with or call at run time. If the language later
   wants a bare `embed`, it is a one-line alias in `primary_operand`/`ct_operand`, not
   a new mechanism.
2. **D5 generic `const` is position-reserved, not a global keyword.** Adding `const`
   to `is_keyword` would newly reject bindings named `const` (not present in the
   corpus, but declaration heads currently may name bindings by design, see
   `native.grl:26356`). Parse `<const N: T>` by lookahead inside generic lists only.
3. **D5 `f.get(x)` is a compiler primitive, not a library method.** Treating it as an
   ordinary method that returns a value would break `&self.@f` in `@derive(Hash)` and
   mutable projections; the plan pins lvalue/borrow behaviour explicitly. If the
   implementation cannot preserve places cleanly, keep `x.@f` longer (dual syntax) and
   ship `f.get` only once place semantics are tested; do not silently copy fields.
4. **D6 retention slots.** The audit calls the retention group "default borrowed /
   `keep` / `Owned`", but its own canonical example has `keep` together with a
   lifetime (`FnMut<keep, Send, s, ...>`) and the library has `keep Fn<Owned>`. This
   plan therefore makes `keep` the "may be retained past the call" marker and keeps
   `Owned` / lifetime as the capture-guarantee alternatives, enforcing the existing
   "kept erased closure must name a borrow policy" rule (E6213 folded). If the intent
   was that `keep` and `Owned` are mutually exclusive, that is a semantic change to
   `lib/` and should be decided before C2; it is flagged, not assumed.
5. **D6 generic bound `keep`.** `f: keep F` becomes `F: Fn<keep>(...)` because `keep`
   is no longer a prefix word. This is the only spelling that keeps the one-property
   grammar while covering the 9 `lib/iter.grl` adapters and the natural future use;
   the alternative (keep `f: keep F` solely for type parameters) would violate the
   audit's "delete the keep prefix word".
6. **D6 diagnostic folding is 5 -> 1, not 6.** `E6112` in audit §3 is the unrelated
   omitted-field error; the retention family is `E6122, E6150, E6211, E6212, E6213`.
   `E6140` (thread-affine erasure) is related capability vocabulary but is not one of
   the five and is left as its own diag (update its text to new syntax).
7. **D7 moves computed effects into function records rather than only requiring the
   side `facts` record.** The existing `facts` record is already inside the interface
   surface, so minimal change would be to make it mandatory; the plan instead puts
   per-declaration status/bits in `IFACE_TAG_FN` so an interface is self-describing
   per declaration and semver diffing does not depend on symbol-name lookup. The
   `runtime.facts` file keeps tag 20. If byte layout churn is a concern, a staged
   alternative is: format 27 adds a mandatory `status` field to the existing `facts`
   payload and still prints it with declarations; the reader/verify/report changes in
   §3.3 are identical either way.
8. **D7 semver enforcement lives at `grail iface diff`, not `pkg.grl`.** `pkg.grl`
   has no publish/API-diff command today and does not parse interfaces; adding a
   binary interface parser there would duplicate `native.grl`'s reader. The plan puts
   comparison in `native.grl`/CLI and documents the compatibility rule (plus bumps
   `VERSION`/`IFACE_VERSION`); wiring a future `grail pkg publish` to call the same
   diff is listed as follow-up, not implemented here.
9. **D10 uses implicit module loading, not built-in map-method dispatch.** Plan B
   (compiler-owned `map_*` dispatch in `collection_method`) is described but not
   chosen because `[K: V]` still needs `hashmap::Map` metadata and helper functions
   (`map_get`, `with_seed`, `map_insert`, `key_at`, `value_at`, `entry_at`); the
   built-in dispatch would only duplicate the method surface without removing the
   module dependency. If interface-only builds routinely omit stdlib `hashmap.iface`,
   revisit plan B.
10. **Not in scope here:** actual code changes for D5/D6/D7/D10 (this commit is the
    plan document only), D1-D4/D8-D17, rewriting `research/` or `CHANGELOG.md`
    history, creating a package publishing command, or parametric/generic effect
    summaries beyond the `template` status in D7. The native build and test
    suite were run green for this documentation-only commit (3518 passed, 0 failed,
    23 skipped); each implementation commit's test strategy is stated in its section.
