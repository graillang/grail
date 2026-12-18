> **Historical design record.** The spelling used below (`@if`, `@for`, `@assert`, `@embed`,
> `<@N: T>`, `x.@f`) is the original design. The current grammar uses `comptime if`,
> `comptime for`, `comptime assert`, `comptime embed`, `<const N: T>` and `f.get(x)`; the old
> spellings remain accepted during the migration (D5).

# Compile-time evaluation

Status: **C1-C4 implemented.** C1: constants, `@if`, `@assert`, `@expr` over constant
expressions, `size_of`, `align_of`, `target`. C2: value parameters on functions and records
(`fn rotl<@k: u64>`, `struct Ring<T, @N: u64>`), bound per call site or inferred from an argument's
type. C3: `NAME := f(...);` and `@f(...)` interpret a direct call. C4:
`@for f in fields(T)` / `variants(E)` with `f.name`, `f.index` and `x.@f`, and `@embed("path")`.

## Decision

Decision: **accepted, implemented** (2026-12-13). This records the outcome of
[the compile-time study](../../research/experiments/foundations44/comptime/README.md):
`check` and every build use one bounded interpreter of checked Grail. Native compile-time
probes, stdout decoding and their fallback are deleted; there is no host-execution path to
re-enable.

What ships:

- **Effects before evaluation (E02).** A root and every call it can reach are certified before
  anything runs. That includes each generic specialization separately and only the selected
  `@if` arm. Console output is E6113. Host calls, unsafe code, FFI, `asm`, `defer`, indirect
  calls, floating-point operations and work beyond the step, depth or byte budget are E6191.
- **Inputs (E01).** `@embed` bytes are hashed and frozen once per compiler invocation, and
  module builds share one snapshot, so the interpreter, the program and every cache key read
  the same bytes.
- **Target semantics (E03).** `target`, `size_of` and `align_of` are the requested target's facts
  in initializers, inline calls and bodies alike; the host is never consulted.
- **Derives.** `Ord` requires a total-order witness for every field and payload (E6116, E04).
  Generated code is hygienic: library paths ignore user module aliases. It repeats value
  parameters, compares enum tags once (linear expansion), refuses an enum `Default` that
  declaration order would choose, and is printed by `grail build/check --show-derives`.
- **Reflection.** `fields(T)` and `variants(E)` require visible members. `x.@f` is bound to its
  concrete owner, interpreted calls share the same descriptors, and unrolling is charged before
  expansion.
- **Reuse.** Scalar results are memoized only within one invocation, on exact keys, and a hit pays
  the original work charge. Nothing evaluated is stored across compilations.

Deliberately deferred, with the current behaviour:

- **Logical asset IDs.** `@embed` still names a path relative to the source file instead of a
  manifest-declared asset. The snapshot, not the path, is what every consumer reads.
- **Definition-checked generic `@for`.** A loop over `fields(T)` for an unbound `T` is checked per
  specialization, as generic bodies are, not once against an abstract field type. Checking it
  once needs a universal field predicate in the language.
- **Shape exports.** Another module may reflect over a type whose fields are all visible to it;
  there is no separate opt-in for exporting a shape.
- **User derive builders and persistent result reuse.** Both are postponed until a corpus shows
  that ordinary `@for` implementations and invocation-local reuse are insufficient.

Scalar-call memoization is scoped to a compiler invocation: one immutable source and declaration
snapshot, target and set of frozen inputs. A bounded direct-mapped table compares the exact
function, generic bindings, result type, typed arguments and entry depth. Hits pay the original
work charge; if the remaining budget is insufficient the interpreter runs to the failing site.
No evaluated code or arena references are serialized or reused across compilations.

A function returns through `return` or its body's final expression. That includes `if`/`else`
and `@if` arms when the chain ends the block. A final expression outside tail position, whose
value a compiled body would discard, is refused with E6191.

Rollout check (x86-64 Linux, 2026-12-13, median of five `grail check --no-cache` runs on a loaded
host): a module with 100 `C := fold(n);` constants took 0.160 s and one with 100 inline
`@fold(n)` calls took 0.147 s, against 0.172 s for the same 100 calls made at run time. That is
well inside the one-second budget for each form. No probe executable is linked in either case.

Grail runs code at compile time with one sigil, `@`. Everything Zig's `comptime` does - constants,
static branches, unrolled loops, value parameters, reflection, compile errors - is spelled with `@`
in front of the construct it changes, and nothing else is new syntax. The aim is Zig's model (the
compiler runs ordinary Grail, there is no second macro language) with less ceremony: `comptime` is
an eight-letter keyword that appears on every such construct; `@` is one character and always means
the same thing - *this is decided before the program runs*.

## The forms

```grail
// A module-level binding is a compile-time constant: there is no run-time module initialiser,
// so its value is computed while compiling and baked into the program as read-only data.
CRC_TABLE := crc_table();          // runs crc_table() at compile time
PAGE := 4096;

fn crc_table() -> u32[] { ... }    // an ordinary function; nothing marks it

fn main() {
    // `@expr` inside a function: the same thing for one expression.
    limit := @fib(30);

    // `@if`: a static branch. The branch not taken is parsed but not type-checked or emitted, so
    // it may name declarations that exist only on another target.
    @if target.os == .windows {
        win32_init();
    } else {
        posix_init();
    }

    // `@assert`: a compile error, with the message, when the condition is false.
    @assert(size_of(Header) == 16, "Header must stay 16 bytes: it is read from disk");

    // `@for`: an unrolled loop over a compile-time list. Here, reflection over a record's fields.
    @for f in fields(Header) {
        println("{}: {}", f.name, header.@f);
    }
}

// `@n` in a generic list is a value parameter: one specialisation per value, like a type.
fn rotl<@k: u64>(x: u64) -> u64 {
    @assert(k < 64, "rotate amount out of range");
    return (x << k) | (x >> (64 - k));
}
struct Ring<T, @N: u64> { slots: T[], head: u64 }

r := rotl<13>(seed);
```

| Zig | Grail |
|---|---|
| `const x = f();` (container level) | `X := f();` (module level) |
| `comptime f()` | `@f()` |
| `if (comptime cond) ... else ...` / `@import("builtin").os.tag == .windows` | `@if target.os == .windows { } else { }` |
| `inline for (fields) \|f\|` with `@typeInfo(T).Struct.fields` | `@for f in fields(T) { }` |
| `@field(v, f.name)` | `v.@f` |
| `fn f(comptime n: u32, x: u32)` | `fn f<@n: u32>(x: u32)` |
| `@compileError("...")` / `if (!c) @compileError` | `@assert(c, "...")` |
| `@sizeOf(T)`, `@alignOf(T)`, `@typeName(T)` | `size_of(T)`, `align_of(T)`, `type_name(T)` |
| `@embedFile("x")` | `@embed("x")` |

Value parameters go in the generic list, not among the run-time parameters, because that is what
they are: part of which function is called. `rotl<13>` and `rotl<14>` are two functions, exactly as
`max<u8>` and `max<u64>` are. Inference fills them when an argument fixes them, as it does types.

## What can run at compile time

`ct_expr` folds expressions using the requested target, not the host. `ct_call` follows a
resolved direct call in the same declaration tables, with its own locals and source cursor.
`ct_certify` walks nested calls before execution, including ordinary conditional paths.
Console output is E6113. Host operations, unsafe code and unknown indirect calls are not
interpreter operations (E6191). There is no native fallback, special visibility, user process,
stdout protocol or on-disk probe cache. `@embed` is an explicit compiler input.

The root dependency stack distinguishes a cycle of values from ordinary recursion. Work is
bounded by fuel and frame depth. Bounds errors, failed assertions and arithmetic errors fail
the compilation. `check` and builds use the same evaluator. Values are data, not compiler
addresses: typed scalar words and local arena objects. The freezer walks records in field
order; nested sequences have explicit lengths, and scalar tables use the element's C width.
A baked static is emitted once as read-only data. There is no lazy runtime initializer.
