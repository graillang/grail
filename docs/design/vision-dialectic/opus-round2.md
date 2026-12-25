# Round 2: Opus cross-examination

Everything marked "measured" I ran on this machine against scratch copies. No repository was changed. My prototype patches are in `/tmp/vision-dialectic/opus-prototypes.patch`; they have not been reviewed for soundness.

## 1. Strongest objection

**Wave 1 is planned on evidence from the wrong place: six small benchmarks and one app.** Two measurements change the plan.

**MIR does not cover enough real code yet.** The "96-100% of functions lowered" figure came from my own six benchmarks. On Borg's daemon, MIR lowers 5,281 functions and skips 752. The skipped functions hold 4,512 of its 11,787 remaining checks (38%). A shadow prover cannot see those checks, so its score would flatter it.

**Borg is only 13% of the remaining checks, and it is the easy app.** This is the first complete count for all three apps. Mothership and Abundance could not produce a report before, because of the pipe bug.

| App | Remaining checks (own code, dev build) | After the `for` fix | Removed | Sampled checks provable with no annotation (95% range) |
|---|---|---|---|---|
| Borg, 5 binaries | 10,915 | 9,377 | 14.1% | 30 of 55, 55% (42-67) |
| Mothership | 20,121 | 20,072 | 0.2% | 11 of 40, 28% (16-43) |
| Abundance | 47,983 | 43,731 | 8.9% | 8 of 40, 20% (10-35) |
| Total | 79,019 | 73,180 | 7.4% | about 26%, weighted |

I was the only person classifying the samples, so treat the last column as a guide.

What the other sampled checks need:
- **Mothership:** 11 need numeric ranges (mostly pixel arithmetic), 6 need a constant bound such as "below 128", and 12 need something else.
- **Abundance:** 11 need a rule about a data structure (for example, two arrays of equal length), 9 need numeric ranges, 4 are plain counters, 3 need a fact about a called function, 2 need a constant length, and 3 I could not tell.

**What I want changed:** an entry gate on MIR coverage, and a Gate 1 that covers all three apps (section 2, point 1).

## 2. The five points

### Point 1. Wave 0 additions: ADJUST

| Item | Verdict | Evidence |
|---|---|---|
| 4-byte alias tag | Wave 0 | Measured in the real compiler as a two-line fix. Loop over a struct with 6 pairs of `f32` slices: 1,194 to 178 Mcycles (C: 162). Loop over 9 slices: 1,567 to 189 (C: 161). My 15-kernel suite is unchanged (geomean 0.998) and all outputs match. |
| Scheduler start-up | Wave 0, different cause | The cost is registering `membarrier` after threads exist (in `rt_sysmon`), not the deques or the reactor. A roughly 4-line lazy registration takes the pool case from 11.75 to 0.88 ms. |
| `for x in slice` | Wave 0 | The prototype clears every loop that does not consume its input. Loops that consume a temporary keep their check. See the table above: it matters for Borg and Abundance, not Mothership. |
| `host::pipe()` | Wave 0, but not tiny | It needs three parts, below. |
| SIMD byte operations | Wave 0 | Confirmed missing. Land each one with a real caller. |
| File-system primitives, `io_uring`, CLI tools | **Separate track** | They fix no compiler defect and need their own gate. The cheap first step is to drop `--sort=path` and sort inside Borg (the tools plan's own figures: 66.7 to 16.5 ms). |
| *New:* cache modules that have warnings | Wave 0 | See point 4. |

**The tag fix helps `f32` and `u32` code only.** On Mothership's real DSP benchmark it gained nothing (836 before, 847 Mcycles after), because that engine works in `f64`. I could not measure Abundance: only 1 of the 14 tests I tried built with both compilers. The failures I looked at were syntax Grail has since removed. The 6-8x claim for Abundance is still a prediction.

**The pipe fix has three parts.** Today, a child that writes 589 KB comes back as 64 KB with `truncated` false.
1. Make the child's end blocking. Alone, this hangs once output passes the 1 MiB capture limit, because the parent stops reading but keeps the pipe open.
2. Close a stream when it reaches the limit. With 1 and 2, all three test cases are correct.
3. Wait on both streams at once. Without this, 589 KB takes 341 ms, because each pass waits up to 5 ms on the quiet stream.

**Gate 1, recalibrated.** All baselines are taken after the `for` fix, and the prover must reach them without LLVM's help.
- **Borg** (release build of the main binary, app code): 5,165 checks down to at most 3,099 (40%). LLVM alone already reaches 3,635 (30%), so a lower bar would prove nothing.
- **Mothership and Abundance:** at least 20% and 15% removed. These are provisional. Measure what LLVM alone removes first; if that is higher, the bar becomes LLVM plus 10 points.
- **Unseen-function draw:** at least 15 of 26 functions fully proved. The `for` fix alone moves this from 7 to 8, so credit starts at 8.
- **Unchanged:** the fresh draw, the attack suite and the 5% limit on extra check cost.

### Point 2. Prover and types

**(a) Refined `distinct` types: ADJUST.** Allow a predicate on `distinct` and predicates that name a generic `N`. Both are refused today. Keep it small, because the struct form already works: `struct Slot { v: u64 requires v < 128 }` proves through parameters, `&[Slot]` and `[]Slot` fields.

Two of the arguments for it do not hold:
- `delay_n_pos[n]` is bounded by a per-node mask chosen at run time, not by 128. No fixed predicate expresses that. One check per block plus a mask rule does.
- **I retract my "86 unit commits" row.** I read the roughly 44 titles from a similar keyword search. At most three look like a unit or coordinate mix-up; the rest matched words such as "scale", "tile" and "row".

*Test:* convert one Mothership index type and count. Keep the feature if it removes at least 3 checks per annotation added.

**(b) Boolean predicate summaries: AGREE, Wave 2.** Today the prover ignores private predicates, and cannot prove `ensures result == (x < 12)`. The apps have about 490 `is_*` functions returning `bool`.

*Test:* inline private predicates in shadow mode. Drop the feature if it proves under 1% more checks.

**(c) `$strict`: I withdraw "delete it", on one condition.** Your counterexample is right: `$no_panic` rejects any allocation, so it cannot cover a parser that builds a `Vec`. But today's `$strict` does not cover it either: it accepts a bare `v[i]` and `a + b`. Redefine it as "this function's own index, overflow, divide, cast and `requires` checks are all proved; allocation is allowed". If Wave 2 ends without that, delete it.

### Point 3. Borrow checking: ADJUST, a small rule instead of Polonius

I ran the same shapes through `rustc` 1.100.1:

| Program | Grail today | Rust stable | Rust `-Zpolonius=next` |
|---|---|---|---|
| Tree insert with a moving cursor | refused | accepted | accepted |
| Walk to the leftmost child | refused | accepted | accepted |
| Append to a linked list | refused | refused | refused |
| Get, or insert and return | **accepted** | refused | accepted |

The case that needs Polonius already works in Grail. What is missing is the ordinary rule that assigning `cur = n` ends the loans held through the old `cur`. That belongs in today's checker (`lv_backedge_ok`, `native.grl:10762`) and does not need MIR. Defer a full MIR borrow checker.

*Test:* the first two programs compile and run, all 31 borrow attacks are still refused, and so are new attacks that save the old cursor before reassigning it. If one attack gets through, the rule goes and the MIR checker comes back on the table. Gate 5 should not require the linked-list case, since Rust refuses it too.

### Point 4. Code generation and compile speed: ADJUST

**Replacing `llvm.grl`.** My objection is that the replacement is far behind. With runtime functions visible to LLVM, `llvm_mir.grl` output takes about 4.2x as long as production across 15 kernels (geomean). A few are close (`fnv` 1.00, `matmul` 1.08, `sort` 1.15); others are not (`json` 18, `hashmap` 21, `iterchain` 70). Borg's daemon does not build with it.

*Test, and the Wave 3 gate:* replace `llvm.grl` only when
- the benchmark geomean is at most 1.0x production, with no kernel above 1.1x;
- all three apps build and pass their tests;
- Mothership's browser build passes its smoke test (point 5).

If that fails, keep `llvm.grl` and use MIR for proofs only.

**Layout work is smaller than the brief assumes.** Measured today: `{u8, u64, u8}` is 16 bytes, so fields are already reordered; an empty struct is 0 bytes; `bool?` is 1 byte. I could not measure `Option<&T>`, because `size_of` refuses it. Any new layout must beat a hand-written twin by 1.3x on 2 of 3 cases. I have no measurement for direct `.bc` output, so I would defer it.

**Compile speed: fix the cache first.** A module with any warning is never cached (`cli.grl:5150`), and 34 of the daemon's 79 modules have warnings. Checking the daemon with one job:

| Case | Today | With those modules cached |
|---|---|---|
| Nothing changed | 65.2G instructions, 4.0 s | about 0 |
| One-line edit | 58.9G, 3.6 s | 22.9G, 1.5 s |

My prototype drops the cached warnings; a real fix must store them and show them again.

After that fix, a check that re-checks no modules still costs 12.5G instructions. So for a one-line edit, a daemon can give at most about 2.2x more (removing that fixed cost), and function-level caching at most about 1.8x (removing the re-check). Do the cache fix, then arenas, then measure again before choosing. I have not measured Abundance.

### Point 5. Future domains: ADJUST, and I got WASM wrong

- **WASM: move it up.** Mothership already builds its DAW for the browser as `wasm32+simd128`. It does that with 1,568 lines of Python that rewrite Grail's LLVM text and leftover x86 assembly, plus a 617-line C runtime. Replacing `llvm.grl` or changing the slice layout would break it without warning. I confirmed the build pipeline and a deploy recipe, not that the site is live. Make a `wasm32` target part of Wave 3, accepted when Mothership builds without that Python file.
- **`$derive(SoA)`: Wave 5, small.** Only if a real Abundance loop is still slow after the tag fix.
- **GPU `@shader`: non-goal.** Abundance has 283 HLSL files (48.8k lines); a second shader language would not replace them. Exporting struct layouts to HLSL is the useful part.
- **`using` / `with`: non-goal for now.** None of the three apps uses `authority::` even once. Revisit when one does.

## 3. Converged wave plan

| Wave | Content | Gate to continue |
|---|---|---|
| 0 | Alias tag, `for` loops, scheduler, three-part pipe fix, warning cache, SIMD byte operations, C-twin suite | No kernel over 2% slower; app tests and Mothership's web smoke test pass |
| 0b | `$no_block` at the root of Borg's event loop; a frame-time budget for Abundance | Each finds at least one real violation, or it stops |
| 0c | Deterministic tests for file, network and process I/O | Reproduces known Borg bugs from a seed |
| C | Compiler arenas and interned IDs | 1.5x on cold check |
| 1 | Shadow MIR prover with an independent checker | **Entry:** at least 95% of remaining checks are in functions MIR lowers, on all three apps; skipped functions count as unproved. **Exit:** Gate 1 above |
| 2 | `ensures`, private summaries, boolean predicates, predicates on `distinct`, redefined `$strict` | Tests in point 2 |
| 2b | Cursor rule in today's borrow checker (independent of MIR) | Test in point 3 |
| 3 | `llvm_mir.grl` replaces `llvm.grl`; `wasm32` target | Test in point 4 |
| 4 | Direct machine code from MIR for dev builds; daemon or function cache if still needed | Re-measure after waves 0 and C |
| 5 | `$derive(SoA)`, HLSL layout export | A named user |
| Separate track | File-system primitives, `io_uring`, in-process search tools | Beats `rg` without `--sort=path` inside Borg |

**Wave 0b changed because I read the stall commits too.** Borg's stalls are mostly blocking calls (SQLite, `fsync`, stalled pipes), which `$no_block` can catch. Most of Abundance's are too much CPU work in one frame, which no effect can see. My other Round 1 bug-class rows come from the same kind of keyword search and I have not re-read them.

## 4. Conditions for sign-off

1. Gate 1 covers all three apps, from baselines taken after the `for` fix, with LLVM's own result measured for each.
2. Wave 1 has the 95% MIR coverage entry gate.
3. The pipe fix lands with all three parts and a test above 1 MiB.
4. The alias tag and `for` fixes get a soundness review and attack tests before merging.
5. Mothership's web smoke test is required for any change to `llvm.grl` output. I have not run it against the tag fix.
6. File-system primitives and CLI tools stay out of Wave 0.
