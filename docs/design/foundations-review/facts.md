# Explicit length facts at call boundaries

The [guard in the review](README.md#2-a-useful-fact-already-survives-the-checker) suffices for two consecutive calls. No compiler or solver change was needed. Run this focused regression from the repository root:

```sh
export PATH="$HOME/.bun/bin:$PATH" SDL_AUDIODRIVER=dummy
unset GRAIL_COMPILER
bun tools/native.mjs build
bun tools/test-length-facts.mjs
```

[Runner](../../../tools/test-length-facts.mjs) · [caller](../../../tests/length-facts/main.grl) · [provider](../../../tests/length-facts/kernel.grl) · [trapping control](../../../tests/length-facts/first_fault.grl)

## What crosses the boundary

`guarded` returns on `dst.len() != src.len()`. Both `add` and `apply<F>` require `src.len() == dst.len()`, iterate over `dst.len()` and read `src[i]`. The first call writes destination elements; the second calls `F` on **values** before the source read. All three functions have `$no_alloc $no_block $no_panic`. Starting at `[1, 2]`, adding `[4, 6]` gives `[5, 8]`; `apply` adds the index and the source again, giving `[9, 15]`. Shorter, longer and empty inputs leave that result unchanged.

The native test compiles both from source and in three runs (runtime, provider, client). The client gets `--separate --use DIR` **without the provider source**, not `--interface` verification of a source build. The runner checks both `where` records in `--iface-dump`, assembles the separate objects and links them. The generic body travels in the interface and is instantiated in the client; the ordinary helper is compiled in the provider.

| `value := src[i]` | Whole source, `--verify-facts` | Separate, `--verify-facts` |
|---|---|---|
| `add` | `kernel.grl:6:9` | `kernel.grl:6:9` (provider) |
| `apply` after the callback | `kernel.grl:18:9` | `kernel.iface:kernel::apply:8:9` (client, body-relative) |

Native `--report-checks` shows those index checks in the verified bodies and no index checks in either kernel in plain builds. Both entry refinements are still reported. This is not a machine branch count or a claim that arbitrary callbacks preserve lengths. Four native runs (source/separate × plain/verified) and LLVM `--release` all printed `9 15`. Omitting the guard for `add` or returning only when `dst.len() < src.len()` for `apply` failed at the respective call with `E6221` in both source and interface clients (4/4).

## What invalidates it

- Truncate the source vector, rebind the source slice to a shorter one, or pass the vector to an indirect callback. Each `$no_panic` probe fails with `E6221` at `src[i]`, **not** at the mutation. The callback type excludes panic but allows resizing. All six matched controls (omit the mutation or repeat the guard afterwards) pass.
- In ordinary code the callback has no effect annotation. For all three mutations, both normally and under `--forge-index-facts`, the native report retains the source index check and execution aborts at that read with index 1, length 1 (6/6).
- A slice returned by `keep` and used after truncation instead gives `E0008` at the write. That is a live-loan conflict, not a length proof.

## First fault, not early return

The ordinary loop has no length guard. It prints each stored element **after** the write. Native and LLVM agreed on all three cases, including stdout, the first diagnostic and its site:

| Source for destination `[1, 2, 3]` | Completed writes | Result |
|---|---|---|
| `[4, 6]` | `0: 5`, `1: 8` | `SIGABRT`, index 2 for length 2 at `first_fault.grl:6:9` |
| `[4, u64::MAX]` | `0: 5` | `SIGABRT`, arithmetic overflow at `first_fault.grl:7:9`, before the later bounds fault |
| `[4, 6, 7]` | `0: 5`, `1: 8`, `2: 10` | `done`, exit 0 |

Measured at `047144e63` on Linux x86-64, Bun 1.4.5, Clang 23.1.5, checked overflow. One run with the tree compiler already built took 7.82 s (193,012 KiB maximum child RSS via Python `RUSAGE_CHILDREN`). This measures the test run, not kernel performance.
