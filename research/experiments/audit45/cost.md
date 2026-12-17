# Cost check: search without owning the delimiter

`GRAIL_COMPILER="$(bun tools/native.mjs build)" taskset -c 6 python3 research/experiments/audit45/cost.py`

This measures [workflow 1](workflows.md), **not** the application. Both helpers
first test for two bytes. Replace `key := s[..2].copy(); s[2..].find(&key)` with
`s[2..].find(s[..2])`. The copy is rejected under `@no_alloc` via `rt_copy`;
the view passes. That is a static check, **not** a count of allocations. No such
annotation in the timed builds. Neither helper retains a view. Do not apply this
substitution to a collection that outlives the input.

Grail `1538d1266`, Linux x86-64, Ryzen 9 7900X, CPU 6, `GRAIL_JOBS=1`, release
build via the tree compiler. Private cache, one warm-up pair; then eight pairs
alternating order. Fresh directory per build, shared warm cache **including prior
builds of these inputs**. One discarded run then median of three process wall
times per binary (includes startup). Each runs a million searches with alternating
offsets; all printed `500000`. Each row below records pair, variant, build ms,
run ms, full executable bytes. No claim about cold or incremental compile speed.

```text
1 copy 6.728 27.762 544600
1 view 6.456 17.776 544384
2 view 6.366 17.793 544384
2 copy 6.375 27.672 544600
3 copy 6.527 27.686 544600
3 view 6.760 17.812 544384
4 view 6.479 17.833 544384
4 copy 6.409 27.626 544600
5 copy 6.433 27.869 544600
5 view 6.530 17.906 544384
6 view 6.359 17.820 544384
6 copy 6.382 27.709 544600
7 copy 6.467 27.562 544600
7 view 6.432 17.854 544384
8 view 6.374 17.843 544384
8 copy 6.333 27.660 544600
```

Copy → view: median build 6.421 → 6.444 ms (four pairs each way, median within-pair
change +0.25%); median run 27.679 → 17.827 ms (view faster in all eight; median
within-pair change −35.68%). Small synthetic input on one shared host. Timing
includes all codegen differences, not just allocator time. Recheck with real
markdown, different delimiter lengths and caller lifetimes before prioritizing.
