# Which choices change a program?

**Fix the callback guarantee first.** A named function with a checked precondition can become
an unconditional `no_panic` callback and then trap. This is about calling a function with no
captures, not [audit45’s residual capture cleanup](../audit45/decisions.md). Separately, drop
one obsolete spelling from the book and one unnecessary local when mutation starts at entry.

Pins: `034188c98`, Grail 0.9.0 Linux x86-64, [audit45 binary hash](../audit45/README.md).
`N` = `compiler/native.grl`; chapter names = `book/chapters/*.md`; numbers are lines at that pin.
Inventory from reading; trials below ran as isolated `p.grl` files with `GRAIL_HOME` set to the
repo root. `grail run p.grl` and `grail run --release p.grl` agreed throughout.

## Decisions at the call site

| Question | Paired examples and consequence | Pin |
|---|---|---|
| Who fixes the type? | `x := 200; half(x)` infers `u8` from `half(x: u8)`; `x: u64 = 200` needs `half(x.u8())` instead (otherwise E0004). | bindings:30–41; numbers:63–66 |
| Can the type argument be inferred? | `identity(42)` infers the type from the argument; `identity<u64>` as a value must give it. A payload-free variant needs context or explicit arguments. | generics:21–28; functions:9–12 |
| Bind or write? | `x := x + 1` shadows even a fixed name; `x = x + 1` updates an existing mutable place. | bindings:61–62; N80728–31 |
| Who owns storage? | Passing `u8[]` moves it; `&[u8]` lends a view. `writer := &mut data` fixes the binding, not the bytes. | ownership:3–24; bindings:54–59 |
| Where can a result borrow from? | `relay(x: &T) -> &T` infers the sole source; `choose(x: &a T, y: &b T) -> &a T` selects one. Methods default to the receiver. | ownership:128–158; N33630 |
| Is failure optional to handle? | An unused `T?` with droppable payload can be dropped; `E!T` must be resolved. `read(p)?` propagates; `read(p) ?? fallback` loses the error. | enums-and-errors:135–155; N59884 |
| Is the invariant about a value or an operation? | `where n < 256` restricts callers; `ensures result < 256` checks the producer. `@strict` requires proofs at refinement sites; `@no_panic` also rules out overflow traps. | refinements:3–17,196–214,257–260 |
| Which work is bounded? | `@no_alloc` on a wrapper bounds an otherwise bare `Fn` on call **and** drop. Explicit `Fn<drop(no_alloc)>() -> u64` allows an allocating body if never called there. | refinements:289–305; N32376–94 |
| Which exits count? | `defer` runs on ordinary success and error; `errdefer` only on error. Neither unwinds a trap. | cleanup-and-boundaries:197–208,257–264 |

## Remove a false choice, then a real line

The book accepts typed `:=` in prose (bindings:15–25), yet the examples use `=`.
Keep only `x: T = v`, with optional `mut` (N80626–46; `tests/native-cases.json`:26059–70).
`x: u8 := 200` and its `mut` twin both report “removed in 0.4.0”. Changing only `:=` to
`=` prints 200, or 201 after `x += 1` in the mutable case. At 256 both reject E0015.
Removing the **type** instead is not equivalent: `x := 256; println(x)` prints 256,
but passing it to `half(x: u8)` restores E0015. No compatibility syntax needed.

The same chapter (bindings:62–64) calls parameters fixed. That is the default, not a requirement
(`docs/reference.md`:263–266; N32270–84,32425). Try deleting `mut x := x;` and marking the
by-value parameter `mut x: T`. Reduced from `compiler/runtime.grl`:4564–83, not a runtime edit:

```grail
fn cap(x: u64, s: u64) -> u64 {
    mut x := x;
    if (s != 0) && ((x == 0) || (s < x)) { x = s; }
    x
}
```

Both versions gave `5,3,5,8` for `(8,5),(3,5),(0,5),(8,0)`; the caller's 8 stayed 8.
Incrementing `mut x: u64` returned 2 but left the caller’s 1 intact; `x: &mut u64`
with `x.* += 1` changed the caller’s value to 2. Growing `x: u8[]` by `x.push(3)` on
`u8[1,2]` gave length 3 with either by-value form. Omitting `mut` entirely gave E0005
for both `cap` and growth; reusing the moved vector gave E0006.

**Keep later shadowing.** Give `Log { id: u64 }` a `Drop` that prints `self.id`. Call
`fn bump(x: Log) { y := Log { id: 2 }; mut x := x; x.id += 2; }` with id 1. Drops print
`3,2`; moving `mut` to the parameter prints **`2,3`**, as does shadowing before `y`.
Parameters drop after locals (cleanup-and-boundaries:197–198). Prefer the shorter form for
immediate rebinding; no blanket rewrite, especially across another owner or a `defer`.

## Can a caller forget a precondition?

Use the byte limit from `lib/hash.grl`:117,149 as an application invariant (not a hash bug).
`@no_panic` promises no failing runtime check remains (`docs/reference.md`:803–811). An unproved
entry check counts against the caller; passing `step` must establish the invocation bound
(refinements:175–181,257–260,289–297). But whose proof covers `f`'s input here?

```grail
@no_panic fn step(n: u64 where n < 256) -> u64 { n + 1 }
@no_panic fn via(f: fn(u64) -> u64) -> u64 { f(256) }
fn main() { println(via(step)); }
```

| Change from above | Observed, both profiles |
|---|---|
| None | **Builds; exits 134**, `refinement violated: n < 256` inside the promised call. |
| `f(255)` instead | Prints 256. Direct `step(255)` also prints 256; direct `step(256)` rejected as false. |
| Add `@strict;`, change `fn` to `Fn` on `f`, or spell `fn<no_panic>` (separately) | Same trap. Even `x: fn<no_panic>(u64) -> u64 = step; println(via(x));` traps. |
| Remove `where n < 256` | E6150: now the **body** can overflow. Changing `+ 1` to `.wrap_add(1)` too prints 257 but abandons the invariant. |
| Pass `\|n\| step(n)` to the `Fn` version | E6150 even at 255: the closure body doesn't know the input. |
| Move `via(step)` into `@no_panic fn top() -> u64` and print `top()` | Rejected `top -> step` for **both** inputs. Where conversion occurs matters. |

The checked entry sets `fx_entry_panic` (N13030–34,43357–66). The ordinary call analysis
counts it unless proved (N43870–72); conversion of a named function creates an invocation
obligation (N54349–59,17962–69), but its report tests `fx_panic` alone (N44594–44610).
**Proposed rule:** count an unproved entry as a possible failure at conversion too.
Reject `step` as an unrestricted `no_panic` function value even if this runner only passes
255. Keep proved direct calls. Test stored, returned and imported values before shipping.

## Would that refusal force new language machinery?

A bound on the runner's own input isn't enough. Replace `via` with
`via(f: fn(u64) -> u64, x: u64 where x < 256) -> u64 { f(x) }` (still `@no_panic fn`).
`via(step, 255)` prints 256; narrow **only** `step` to `n < 128` and it builds but traps.
Try carrying the domain as data instead. Keep the original `step`, replace the rest with:

```grail
struct Byte { n: u64 where n < 256 }
@no_panic fn adapter(b: Byte) -> u64 { step(b.n) }
@no_panic fn via(f: fn(Byte) -> u64) -> u64 { f(Byte { n: 255 }) }
fn main() { println(via(adapter)); }
```

This prints 256. Constructing 256 instead fails compilation (`via -> rt_refine`); narrowing
`step` to `n < 128` instead gives E6150. The field on a fixed binding supplies the proof
(refinements:95–115). A simpler `fn(u8)` with `adapter(n: u8) -> u64 { step(n.u64()) }`
failed E6150 even for 255; numeric range alone did not discharge this call.

The record changes the callback type and adds an adapter. If clients must retain raw
`fn(u64)` and support independent producers with different preconditions, test carrying
predicates on callable types: prove inputs at invocation and reject stricter producers at
conversion. Require a real client with that constraint before adding syntax. Fix the trap
regardless.
