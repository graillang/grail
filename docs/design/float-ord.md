# Decision Record: Total `Ord` for Floating-Point Types and `$derive(Ord)`

**Status:** Decided (Phase 1, P1.15)

## Decision

Grail adopts **one consistent rule** for floating-point ordering across both the standard library (`lib/order.grl`) and `$derive(Ord)`:

- `order::Ord` defines a **total order** for `f32` and `f64`: finite values and `±∞` compare in numeric order, `-0.0` and `+0.0` compare equal (`!less(-0.0, 0.0) && !less(0.0, -0.0)`), and `NaN` sorts strictly after every non-NaN value (`less(x, NaN) == true`, `less(NaN, x) == false`, `less(NaN, NaN) == false`).
- `$derive(Ord)` delegates every struct field and enum payload comparison to `order::Ord::less(&left, &right)` and accepts `f32`, `f64`, `bool`, and `char` fields/payloads (along with integers, `string`, `[]u8`, and any type implementing `order::Ord`).
- IEEE 754 `<`, `<=`, `>`, `>=`, and `==` on raw `f32`/`f64` keep standard IEEE semantics (`NaN != NaN`, `NaN < x == false`, `x < NaN == false`).
- Retired diagnostic `E6116` (`cannot derive Ord for floating-point data without a total order`), which contradicted `lib/order.grl`.

## Rationale

1. **Eliminates a language/library contradiction:** Previously, `[]f64.sort()` and `order::Ord` ordered floats with NaN-last total order while `$derive(Ord)` refused `struct Score { v: f64 }` with `E6116`.
2. **Consistent generated code:** Delegating `$derive(Ord)` field/payload comparisons to `order::Ord::less` guarantees derived structs/enums agree with `lib/order.grl` even in the presence of `NaN`, `-0.0`, and `±∞`.
3. **Preserves real-world sorting ergonomics:** Audio/graphics/numeric code (`mothership`, `abundance`) sorts float slices and float-keyed structs directly without wrapper boilerplate, while `hash::CanonicalF64`/`CanonicalF32` remains available when canonical-bit `Eq`+`Hash` map keys are needed.

## Alternatives Considered

- **Remove `impl Ord for f32/f64` from `lib/order.grl`:** Rejected because sorting float slices (`[]f32`/`[]f64`) is ubiquitous in numeric/DSP/graphics code and would force wrapper newtypes everywhere.

## What Would Reopen This Decision

- Evidence that implicit NaN-last ordering in `$derive(Ord)` causes silent bugs in real Grail code that a separate `PartialOrd`/`TotalOrd` split would prevent cleanly without hurting ergonomics.
