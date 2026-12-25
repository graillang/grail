# Branches and loops

Use `if`/`else` for branches. Braces delimit blocks; parentheses around a condition are not
required. `classify` ends in an `if`/`else`, so each arm's value is the function's result; an `if`
with no `else` there would leave no result when the condition is false, and is rejected.

{{example:branches}}

A condition must be a `bool`. Comparisons produce `bool`, `&&`, `||` and `!` combine them, and
an integer is never a truth value on its own: write `if count != 0`, not `if count`.

{{example:strict-condition}}

## `if` as a value

`if` also produces a value where one is required: an initializer, an argument, a `return`, a record
field, a match arm expression, or the end of a block.

```grl
label := if n == 0 { "none" } else if n == 1 { "one" } else { "many" };
show(if c { a } else { b });
```

Each arm is a block, and its value is its last expression, written without `;` - one expression,
or statements and then the value: `if n > 9 { half := n / 2; half + 1 } else { n }`. A plain block
is a value the same way: `area := { w := 3; w * w };`. Its locals are dropped at its `}`, after the
value has moved out. `else` is required - without it there would be no value when the condition is
false. Both arms must have the same type, and when they do not the diagnostic names both. An arm
may instead be a block that always leaves the branch (`return`, `break`): it needs no value, so the
other arm decides the type.

Two shapes are refused by name rather than guessed at. An arm whose block ends in a statement
(`{ x = 1; }`) and does not leave the branch has no value. An arm that writes (`{ x = 1 }`) is an
assignment, not a value. An arm whose value borrows - `x := if c { &a } else { &b };` - is accepted;
the result borrow conservatively depends on both owners, so mutating either while the result is live
is rejected. An `if` that ends a function works the same way: it returns from each arm, so
`if c { &p.x } else { &q.y }` is a fine last expression for a function that returns `&a u64`.

A block whose value nobody takes - a loop's body, an `if` used as a statement - may end in a `()`
expression without `;` (`while i < n { step(i) }`), but not in a value: `{ ...; i }` there is refused
with the help to end it with `;`.

{{example:if-values}}

`for i in n` visits `0` through `n-1`; `for i in a..b` visits `a` up to but not including `b`, and
`a..=b` includes `b`. Both are counted loops, not an iterator protocol, over any integer type: with
`n: i64`, `for i in 0..n` counts in `i64` (a literal end takes the other end's type), and a negative
count runs no iterations. `while` repeats while its condition is `bool`.
`loop { ... }` repeats until a `break` or `return`, and `break value;` makes the loop an expression with
that value. Write `loop` rather than `while true`: a function whose body ends in a `loop` without a
`break` needs no value after it. `break` and `continue` apply to the innermost loop.

{{example:loops}}

The counted loop adds 0, 1, 3, 4 and 5. The while loop reaches 3, producing a total of 16.
Owned loop-local values are cleaned up even on `break` or `continue`. An ownership state that
would consume the same outer value on repeated iterations is rejected.

## Looping over a vector

`for value in values` moves owned elements out of the vector, one at a time; after the loop the
vector has been consumed. A temporary works too: `for part in name.split(" ")`. `break`, `continue`
and `return` drop any unconsumed elements and loop-local owners exactly once. Use `for value in
&values` to borrow elements and keep the vector, or `for value in &mut values` to edit them.
Numbers, bytes and other plain values are copied, so a numeric vector stays usable either way.

{{example:consume-owned}}

The first loop consumes `words` through the callee's parameter; the second borrows `kept`, so its
`len` is still available afterwards.

When the loop needs the position as well as the element, name both: `for i, x in &xs` (or
`&mut xs`, or `xs` by value) works on vectors, slices and fixed arrays, and inside the body the
compiler knows `i < xs.len()`, so `xs[i]` needs no bounds check.

{{example:indexed-for}}

**Try it:** remove the `continue` and predict the new total.
