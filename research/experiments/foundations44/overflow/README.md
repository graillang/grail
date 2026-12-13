# Overflow differs between build profiles

```sh
python3 research/experiments/foundations44/run_all.py overflow
```

One program adds 1 to `u64::MAX` using a runtime value, then builds it four ways:

| Flags | Result |
|---|---|
| (default) | `error: arithmetic overflow` |
| `--release` | prints `0` |
| `--release --overflow=checked` | `error: arithmetic overflow` |
| `--overflow=wrap` | prints `0` |

`compiler/cli.grl` says "A release build wraps by default". `book/chapters/numbers.md` says
"Arithmetic is checked in every build mode". The run also asserts that sentence is still there.

**Decision:** checked arithmetic in every profile; wrapping only through explicit `wrap_*`
operations. Before changing the default, measure the checked-arithmetic cost in release builds on
the existing benchmarks; the [witness](../witness/) range-proof approach is how to recover it.

Falsified if any row changes, or the book stops making the claim.
