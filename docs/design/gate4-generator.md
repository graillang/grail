# Phase 9 generator evidence

## Differential paths

`bun tools/fuzz-differential.mjs --count 28 --invalid 24 --jobs 3 --seed 700001 --start-index 256 --modes all --batch 10 --json /tmp/grail-summary.json` runs a smoke sweep. Use `--grail PATH` to pin the compiler, and set `GRAIL_HOME` to its matching source checkout.

Each valid program or batch must pass `check`, then run with identical stdout on native cold and warm builds, the checked interpreter and LLVM release cold and warm builds. Each tier starts in its own empty cache and writes the warm build to another path. The CLI compiles modules separately via `--use`/`--emit-interface`/`--separate`. Batches and two-module cases additionally emit and verify interfaces. `--modes fast` is not gate evidence. `--keep-failures DIR` saves the generated input and diagnostic, including the complete batch driver for a failed batch.

Each generated entry runs between numbered markers. Missing, duplicated or reordered entries fail the batch. If a batch fails, rerunning each entry separately is for diagnosis only. A successful replay never clears the original failure or credits that batch. The regression `bun tools/test-fuzz-differential.mjs` injects a batch-only refusal, a missing entry and an LLVM warm-cache mismatch in both singleton and batch modes, alongside a clean control.

The 28-family smoke on `56e952302` (compiler SHA-256 `1142a840fa94c9fae84934dceccd192fa74d38dda8999b4c864ec145b9aac366`) agreed on all 28 and refused 24/24 invalid controls with codes. This is not a million-program run.
