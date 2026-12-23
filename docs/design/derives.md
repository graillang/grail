# Derives

Status: **implemented.** `$derive(Eq, Ord, Hash, Clone, Debug, Error)` on a `struct` or an `enum`;
`$derive(Default)` on a `struct`; and `$derive(MyIface)` (or `$derive(mod::MyIface)`) for any user
interface whose methods all have default bodies.

Three things had to be true at once: no macro system (the user cannot substitute tokens), the
expansions must be ordinary Grail that the existing checker, ownership analysis and drop glue accept,
and a field the derive cannot handle must be named rather than silently skipped. The answer is that
the compiler *renders source* and lets its own parser read it - the same parser, the same passes, the
same diagnostics - with `@for` over the declaration's fields as the only mechanism that makes the
bodies field-wise.

## Where the pieces are

| piece | file |
|---|---|
| the attribute, the renderer, the checks | `compiler/native.grl`, "derives" section |
| `Eq`, `Ord`, `Hash` | `lib/ops.grl`, `lib/order.grl`, `lib/hash.grl` |
| `Error` | `lib/errs.grl` |
| `Clone`, `Debug` | `lib/clone.grl`, `lib/debug.grl` |
| `Map`, `Rc`, `Arc` container impls | `lib/hashmap.grl`, `lib/rc.grl` |

`$derive(...)` is parsed as one more declaration attribute, next to `$strict`, `$no_alloc` and
`$no_panic`: it takes no `;` form, further attributes may follow, and the next declaration consumes
it. Built-in derives (`Eq`, `Ord`, `Hash`, `Clone`, `Debug`, `Default`, `Error`) and custom user
interfaces (`MyIface`, `mod::MyIface`) may be mixed in a single `$derive(...)` list. Repeated names,
unknown names, and `$derive` before anything other than a `struct` or `enum` are refused at the
attribute.

## The expansion

In the pass that reads a declaration's fields (pass 2), a derived declaration renders the
implementations it asked for and hands the text to `dr_append`. When the file's own items are done,
`dr_parse_tail` tokenizes only the generated text and attaches those tokens after the existing
prefix, then walks the new tail as ordinary top-level items. The compiler records the boundary:
qualified generated paths ignore user module aliases, and the derive libraries are auto-loaded on
demand without requiring manual `use` imports in the caller. `load_file` caches the extended text by
file index, so a later pass - and a generic body replayed after the passes are over - reads the same
bytes at the same offsets.

That is why the generated code is not a second-class citizen: `impl` headers, `@for`, `requires`
predicates on fields, borrows, moves and drops all behave exactly as they would in a file the user
wrote. `grail build --show-derives` and `grail check --show-derives` print the source each `$derive`
produced and bypass build caches so the expansion is always shown; the corpus case
`derives-show-derives` and `tools/test-cli.mjs` pin it.

Records and enums differ in one place: a record's fields are reachable as places (`self.@f`) and
constructible via `Self { @for f in fields(Self) { @f: ... } }` with `f.type`, so `@for f in
fields(Self)` powers `Eq`, `Ord`, `Hash`, and user-defined default-method interfaces (such as generic
codecs), while `Clone` and `Debug` render field by field for explicit deep copies and named output.
An enum has no `fields` loop; each built-in derive renders one `match` arm per variant in declaration
order (supporting unit, single-payload, tuple-payload, and named-field struct variants). `Eq` and
`Ord` match only the corresponding payload and use a catch-all for unlike variants. `Ord` computes
the right-hand declaration index once. Both expansions grow linearly.

## The seven built-in implementations (and built-in containers)

Built-in containers (`Box<T>`, `[]T`, `&[T]`, `[N]T`, `T?`, `E!T`, tuples `(T0, ...)` up to arity 6,
`rc::Rc<T>`, `rc::Arc<T>`, and `hashmap::Map<K, V>`) implement these interfaces when their element
types do, and also support `==`/`!=`/`<`/`<=`/`>`/`>=` and `f"{x}"` formatting directly without
manual imports.

- **Eq** (`ops::Eq::eq`): records compare field by field (`self.@f == other.@f`), enums compare
  payloads only when both sides are the same variant, otherwise `false`. Works across scalars,
  strings, bytes, `Box<T>`, `[]T`, `&[T]`, `[N]T`, `T?`, `E!T`, tuples, `Rc<T>`, `Arc<T>`, and
  `hashmap::Map<K, V>`.
- **Ord** (`order::Ord::less`): lexicographic over the fields; over variants, declaration order first
  and the payload after. Supports scalars (including `bool`, `char`, and total-ordered `f32`/`f64`),
  strings, bytes, `Box<T>`, `[]T`, `&[T]`, `[N]T`, `T?` (`None < Some(_)`), `E!T` (`Ok < Err`),
  tuples, `Rc<T>`, and `Arc<T>`. Deliberately refuses `hashmap::Map<K, V>` (hash maps are unordered
  and have no total order).
- **Hash** (`hash::Hash::hash`): fields are written into one `hash::Hasher` in declaration order, and
  an enum writes its variant index first. Works across integers, `bool`, `char`, strings, bytes,
  `Box<T>`, `[]T`, `&[T]`, `[N]T`, `T?`, `E!T`, tuples, `Rc<T>`, and `Arc<T>`. Deliberately refuses
  `f32`/`f64` (`NaN != NaN`, `-0.0 == 0.0` — wrap with `hash::CanonicalF64` or `hash::CanonicalF32`)
  and `hashmap::Map<K, V>` (maps are unordered and have no canonical hash).
- **Clone** (`clone::Clone::clone`): deep field-wise copy through `clone::Clone::clone(&self.field)`.
  Works for scalars, strings, bytes, `[]T`, `[N]T` (both `T: Copy` via `Clone` impl and owned `[N]T`
  such as `[2]string` via unrolled element clones), `Box<T>`, `T?`, `E!T`, tuples, `Rc<T>`, `Arc<T>`,
  `[K: V]` hash maps, and `btree::BTreeMap`. Refuses borrowed views (`&T`, `&[T]`, `&str`) because a
  view has no owned storage of its own to copy into.
- **Debug** (`debug::Debug::debug`): `Name { field: value, ... }` for a record, `Name(payload)` /
  `Name { ... }` / `Name` for an enum, text quoted. Every derived `Debug` also writes an inherent
  `show` that forwards to it, so `f"{v}"` / `println(f"{v}")` formats nested containers and derived
  types uniformly.
- **Error** (`errs::Error::message`): preserves the type's original bounds, calling `show(&self)` if
  present (including a co-derived `Debug`), otherwise returning the type name or `Type::Variant`.
- **Default** (`default::Default::default`): structs only. Each field takes its declared `= expr`
  default, otherwise its type's default witness. Refused on enums: declaration order does not choose
  a default, so write `impl default::Default` explicitly.

## Custom user-interface derives (`$derive(MyIface)`)

`$derive(MyIface)` (or `$derive(mod::MyIface)`) is accepted for any visible interface whose methods
all have default bodies and that declares no required associated types or associated constants. The
compiler emits `impl<...> MyIface for Type<...> {}` (preserving the type's declared generic parameters and bounds) and synthesizes every default method via the standard default-method machinery.

Combined with `@for f in fields(Self)` (for reading `self.@f`), `f.type` (for the field's concrete
type in type position), and `Self { @for f in fields(Self) { @f: ... } }` (for constructing a record
field by field with automatic drop of already-built fields on early `?`), a single default-method
interface can derive both encoding and decoding across arbitrary structs with zero per-record
boilerplate (see `tests/design-completion/phase4-codec-10.grl`).

If a custom interface has any method without a default body, or declares an associated type or
associated constant, `$derive(MyIface)` fails at the attribute naming the missing default.

## Generics

The generated header repeats the declaration's own parameters: its lifetime list, its `Send`/`Share`
classifications, its interface bounds, and - on every parameter some field mentions (found by walking
the field types for the opaque parameter) - the interface this derive implements. `impl<T: ops::Eq>
ops::Eq for Pair<T>` is what makes `Pair<u64>` and `Pair<string>` both work while `Pair<view>` is
refused where the derive needs an owned value. Bodies are checked per specialisation, exactly as a
hand-written generic `impl` is.

Generated implementations repeat value parameters with their declared types (`impl<@N: u64>`),
using their names in the receiver type (`Foo<N>`), without adding interface bounds to values.

## Checks

A derive is checked once all declarations and implementations are known, so every rejection names
the exact field, type, and language reason:

```
`$derive(Ord)` on `S`: field `m` of type `hashmap::Map<string, u64>`: maps are unordered and have no total order
`$derive(Hash)` on `S`: field `x` of type `f64`: floats are not hashable (`NaN != NaN`, `-0.0 == 0.0`): wrap with `hash::CanonicalF64` or `hash::CanonicalF32`
cannot `$derive(Incomplete)`: method `required` has no default body
```

Refused: an unknown name, a repeated name, `$derive` before anything but a struct or an enum, a type
with no fields or variants, a field or payload that cannot do what the derive needs, `Ord` or `Hash`
on `hashmap::Map<K, V>`, `Hash` on `f32`/`f64`, `Default` on an enum, custom `$derive` on an
interface with a non-default method or associated type/constant, and a missing standard-library
module.
