# Phase 7 Blind Unseen Draw Audit (Rounds 1 & 2)

This note records the exact, unedited results of the Phase 7 blind unseen-function pass mark defined in `docs/design/design-completion.md`:

> At least 4 of 5 unseen functions, drawn at random by session `01a29afd` across the DAW and the engine, pass. A running counter may be rewritten as `wrap_add`, each one listed. No other source change counts.
> If the pass mark or the ceiling is missed: stop, report to the owner, and propose freezing the prover and removing `ensures` and `$strict`.

## Summary

| Round | Tested `main` HEAD | Seed | Soundness / Z3 / DAW-12 / Speed | Blind Unseen Score | Outcome |
|---|---|---|---|---|---|
| **Round 1** | `196f4b86a` | `sha256("196f4b86a...:phase7-unseen-draw-v1")` | All green (39+21+3 attacks, 300/300 Z3, 12/12 DAW-12, `-56.1%` check time) | **1 / 5** | Stop rule triggered; owner approved **Option 2**: one bounded general plumbing repair round + one fresh 5-function blind draw with **zero further retries**. |
| **Round 2** | `be82c321b` | `sha256("be82c321b...:phase7-unseen-draw-v2")` | All green (39+21+3 + 34/34 R2 attacks, 400/400 Z3 `seed=20261225`, 12/12 DAW-12 + `--verify-facts`, `-54.2%` check time; Round-1 sanity 5/5) | **1 / 5** *(2/5 max if callees stubbed)* | **Pass mark (`>= 4/5`) missed. Stop rule triggered with zero further retries.** |

---

## Round 1 (`196f4b86a`, `1 / 5` PASS — LOCKED, excluded from Round 2)

- **Seed:** `sha256("196f4b86ad3a688a5e016bc28f7722ba8d6bde4b:phase7-unseen-draw-v1")` (`6a45f7ae...`)
- **Exclusions:** all 20 functions in `tests/design-completion/phase7-daw-12.grl`.
- **Transparent replacement:** `abundance/src/world_map_hd_tiles.grl:240-270` (`record_drone_sortie_coverage`) had 0 body indexing and allocated via `.push()`; replaced by next shuffled entry `render_policy_page_book.grl:908-919` (`slices_of`).

| # | Source | Round 1 (`196f4b86a`) | Post-Repair Sanity (`be82c321b`, not counted for R2) |
|---|---|---|---|
| 1 | `mothership/src/dsp_core/oversample.grl:254-289` (`fir_down_stage`) | **FAIL** (`mut` assign dropped `& 255` mask bound + `st.dn_pos[ch]` loop init) | PASS (`01c_fir_m32`) |
| 2 | `mothership/src/dsp_core/voicesimd.grl:387-399` (`all_notes_off`) | **FAIL** (`rt_array_rep` checked arithmetic on `[false; 16]`) | PASS (`02_all_notes_off`) |
| 3 | `mothership/src/dsp_core/bundle.grl:81-96` (`set_macro`) | **FAIL** (`|| !unit(value)` dropped earlier guards; nested/element struct `requires`; module `const` in `requires`) | PASS (`03b`/`03c_set_macro`) |
| 4 | `abundance/src/render_policy_page_book.grl:908-919` (`slices_of`) | **PASS** (1 struct `requires` + 1 listed `wrap_add` counter `n`) | PASS (`04b_slices_of`) |
| 5 | `abundance/src/engine_traced_trees.grl:1200-1233` (`recompute_species_lod_mask`) | **FAIL** (`u32.u64()` dropped narrow width; indexed field write; offset+row rule; `1u32 << l.u32()`) | PASS (`05_recompute_species_lod_mask`) |

---

## Round 2 (`be82c321b`, `1 / 5` PASS — STRICT, ZERO RETRIES)

- **Commit tested:** `be82c321b6a9d968d86b9dbffe1a208ac2996146`
- **Seed:** `sha256("be82c321b6a9d968d86b9dbffe1a208ac2996146:phase7-unseen-draw-v2")` = `b2f6615a0103d20aa6c576bf03b0699d62b9e97588da8462d2b0ec577d5f1a28`
- **Pool construction (domain-blind syntactic filter applied before shuffling):**
  - `mothership/src/dsp_core/**/*.grl`: `$no_alloc` functions, 8–65 lines, at least one loop (`for`/`while`) and indexing (`[`), excluding non-test files, `unsafe`/IO/FFI/allocating calls -> **310 candidates** (3 drawn).
  - `abundance/src/**/*.grl`: non-test functions, 8–65 lines, at least one loop and indexing, excluding `unsafe`/IO/FFI/allocating calls -> **2,187 candidates** (2 drawn).
- **Exclusions:** all 20 functions in `tests/design-completion/phase7-daw-12.grl` + all 5 Round-1 functions + `record_drone_sortie_coverage` (28 excluded names total).
- **Transparent replacement:** draw #4 `abundance/src/character_tool_action.grl:497-527` (`turn_torso`) calls local helper `globals()` (`character_tool_action.grl:482-494`), which allocates two heap vectors via `.push()` (`rt_new -> rt_alloc -> rt_abort`, structurally incompatible with `$no_panic`). Replaced by Backup #1 from the exact same locked shuffle: `abundance/src/animation_rig.grl:489-496` (`first_child`).

| # | Source (verbatim) | Result on `be82c321b` | Verified Root Causes (isolated via micro-probes) |
|---|---|---|---|
| **1** | `mothership/src/dsp_core/flowexec.grl:2556-2597` (`run_delay_write_range`, 42L, `$no_alloc $no_block`, calls `resolve_const_port`) | **FAIL** | (1) Storing a guard in a `bool` local (`a_var := c0 < 128 && !ex.invar_node[c0]`) drops `c0 < 128` inside `if a_var { ex.blk[0].node_slot[c0] ... }` (`rt_aslot`). (2) Copying an indexed field (`pos0 := ex.delay_n_pos[n]`, `base := ex.delay_base[n]`) loses its upper bound in `pos0 + i` and `base + pos` (even when `pos0.wrap_add(i)` is used, `ring[2 * (base + pos)]` still fails `rt_abort` on `base + pos`). (3) Conditional `a_base := if a_var { ... } else { 0 }` breaks `bl[a_base + i]`. *(Helper `resolve_const_port` passed with 0 checks.)* |
| **2** | `mothership/src/dsp_core/subgraph.grl:1683-1697` (`audio_out_index`, 15L, `$no_alloc`) | **PASS** | 0 contracts, 0 source edits, 0 dev / 0 release checks; verified across native, `--release`, `--backend=mir-llvm`, `--check`, and `--verify-facts`. |
| **3** | `mothership/src/dsp_core/modmatrix.grl:2428-2445` (`share_routes`, 18L, `$no_alloc`, calls `route_active`, `same`, `lfo_synth_key`, `is_lane_source`, `source_lane`) | **FAIL** *(body passes only if callees are stubbed)* | `share_routes` itself leaves 0 checks, but `$no_panic` is transitive and 3 of its real `$no_alloc` callees in `modmatrix.grl` fail: (1) `lfo_synth_key`: `const SYNTH_COUNT: u64 = 4; SYNTH_COUNT.u16()` leaves `rt_int_cast`; (2) `is_lane_source`: `src >= SRC_LANE && (src - SRC_LANE).u64() < LANES` on `u8` leaves `rt_abort` (unsigned subtraction underflow inside `&&`); (3) `source_lane` & `route_active`: `if is_lane_source(r.source) { m.lanes[source_lane(r.source)] }` fails `rt_aslot` because predicate helpers are opaque across calls. |
| **4** | `abundance/src/animation_rig.grl:489-496` (`first_child`, 8L; Backup #1 for allocating `turn_torso`) | **FAIL** | Single remaining check: `bone.u64()` (`i64 -> u64`) fails `rt_int_cast -> rt_abort` even under `requires bone >= 0 && bone < 65536`. (`s.bones[i]`, `parent.i64()`, and `i.i64()` all passed.) |
| **5** | `abundance/src/manufacturing_robot_stock.grl:110-157` (`valid_rows`, 48L, calls `find_part`/`find_part_index`/`find_chassis`/`find_chassis_index`) | **FAIL** | Three independent blockers: (1) `for part in &s.parts` (iterating a struct-field vector of non-Copy structs) emits an unproved `rt_slotw` bounds check — even `for it in &s.items[..]` fails with `could not prove .. < s.items.len()` (a genuine codegen bug to log for Phase 8); (2) classic binary search `mid := (lo + hi) / 2; parts[mid]; lo = mid + 1` in `find_part_index`/`find_chassis_index` leaves all 3 checks even with `requires parts.len() <= 65536`; (3) `Some(at) := find_part(...) else { return false }; catalog.parts[at]` cannot express an `Option` payload refinement in `ensures`. |

---

## Conclusion & Recommendation (Stop Rule `docs/design/design-completion.md:293`)

The two-round blind draw worked exactly as designed:

1. **What succeeded (keep permanently):** The Phase 7 prover and independent validator (`compiler/validate.grl` + B1.1 certified linear multipliers) are **100% sound** (0 soundness bugs across 1,000+ Z3 oracle programs across multiple seeds, 39/39 + 21/21 + 3/3 + 34/34 adversarial attacks rejected, 1,684/1,684 composition matrix), deliver **12/12 check-free DAW-12 kernels at 1.52×–1.54× faster release speed**, and sped up `grail check` on the compiler by **`-54.2%`**.
2. **What the blind draw proved:** Fixing all 6 concrete plumbing gaps from Round 1 brought Round 1 to 5/5, yet 5 brand-new unseen functions immediately surfaced 8 completely different everyday idioms (`bool`-local guard propagation, `i64 -> u64` under `x >= 0`, `const u64 -> .u16()`, `u8` subtraction inside `&&`, opaque bool predicate helpers, binary search invariants, `Option` payload postconditions, and `for x in &s.vec` non-Copy bounds codegen). Chasing arbitrary real-world code with a local heuristic prover is whack-a-mole.
3. **Stop-rule proposal to owner:**
   - **Freeze the prover** at `be82c321b` (no further heuristic prover rounds; keep the sound BCE/overflow prover, `requires`, `$no_panic`, `--report checks`, and `--verify-facts`, and log only the small `for it in &s.items` codegen bug for Phase 8).
   - **Remove `ensures` and `$strict`** per `docs/design/design-completion.md:293` (0 real app users across 1.33M LOC of mothership/borg/abundance, and `$strict` without a complete prover creates false expectations).
   - **Move straight into Phase 8.**
