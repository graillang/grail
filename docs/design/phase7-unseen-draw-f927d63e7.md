# Independent supplementary blind draw — f927d63e7

Preregistered on archlinux at 2026-12-28T15:48:09.284106+00:00 **before compilation**. Reviewer 01a2bd51, not 01a29afd. The owner's earlier zero-retry round remains locked (docs/design/phase7-unseen-draw.md, final-report.md:60,76). This requested measurement does not erase it.

Seed: SHA-256(`f927d63e76fcf6f1a50cd7c02c6c04109af2f4c5:phase7-unseen-draw-v3`) = `0364d887dc241b2fa0a969d7bfbc15e5643b705506b39d8e0198dca4cb4eac7e`. Python 3.14.10 `random.Random(int(seed,16))`, one generator, sorted tuples shuffled in DAW then engine order, take first 3 and 2. Source roots `/home/shulgin`, tracked non-test .grl under mothership/src/dsp_core ($no_alloc) and abundance/src, 8–65 lines, loop and body indexing, syntactic exclusions for unsafe, IO/FFI, allocating or explicit trapping forms. Full filter and selection: `draw.py`; manifests `*-shuffle.json`. This is a new domain-blind filter following R2's published criteria, not a reconstruction of its unpublished shuffle script. Excludes all DAW-12 function names plus prior draws, both replaced entries and named helper functions: add_scaled, all_notes_off, audio_out_index, clear, copy_from, find_chassis, find_chassis_index, find_part, find_part_index, fir_down_stage, first_child, globals, halfband, is_lane_source, lfo_synth_key, main, mix_dry_wet, new_bus, peak_abs, recompute_species_lod_mask, record_drone_sortie_coverage, resolve_const_port, ring_read_ch, route_active, run_delay_write_range, same, sat_channel, sat_curve, sat_inner, sat_narrow, sat_wide, set_macro, share_routes, shp_interp, sine, slices_of, source_lane, spectrum_at, tanh_area, tanh_fast, tape_adaa, tape_channel, to_interleaved_f32, turn_torso, valid_rows.

- mothership: `46bb9680db9bd8ba74bb6a9752d6433b6bfe2963` (pool 297, shuffled manifest SHA-256 `f407d50d772c2cf621ed96257406396d3166f85dd9d11e110563fcbbd5006e46`)
- abundance: `f8a962c21ea9cc9be4c6798656e11e004606a5e5` (pool 2007, shuffled manifest SHA-256 `d8de909f2f61f6da038b6cdee4257ffa064329b7e7f3bfd0a16febb0f745483d`)

Threshold 4/5. Insert only `$no_panic`; may rewrite a running counter with `wrap_add` if needed and list each. No added contracts, callee stubs, source migrations or other edits earn credit. No swaps based on diagnostics. Keep original real dependencies; isolate as necessary. Report any infrastructure limitations separately.

| # | source | function | original UTF-8 SHA-256 |
|---|---|---|---|
| 1 | `mothership/src/dsp_core/oversample.grl:295-341` | `hiir_up_stage` | `c79f6b0c532c22ec388ef52139e3e8474bc97c66c013144326ec171b27e1471f` |
| 2 | `mothership/src/dsp_core/voicesimd.grl:370-385` | `set_channel_sustain` | `8ae4f138a9a62619d09924b849c0defe9db171e16f476ff9b56b94702191a92b` |
| 3 | `mothership/src/dsp_core/rackcycles.grl:884-899` | `cable_is_closing` | `8fdb6126e7d867e1078a901a0d1004892c09fd5b109a29cc6b61d8fc9747f73f` |
| 4 | `abundance/src/placement_clip.grl:437-456` | `obb_hits_cylinders5` | `2574193c0b89bc5136a78e9a041c9e5fdb3e9a380dee7bf938805845f31bbe53` |
| 5 | `abundance/src/trade_escrow.grl:322-337` | `escrow_index` | `3043820258e0021aa61e6bbe8deeb79c4bb24d69e22dca672131f3ae754239bb` |

## Results — supplementary only, 2026-12-28 UTC

**Dev 1/5 · release 1/5 · threshold 4/5 missed.** All five original-function controls passed on each binary. The only pass with `$no_panic` was #4, without a counter rewrite. Round 2 (`be82c321b`, 1/5) was already locked with **zero further retries**. This is supplementary confirmation of L293, **not** a new official attempt or an L290 sign-off. Stop and report to the owner; recommend freezing prover expansion and removing `ensures` and `$strict` as proposed in `docs/design/final-report.md:72`. No change made here.

Each cell is the return code for `check --no-cache --verify-facts --module-root <root> main.grl`. Dev and release refer to the **compiler binaries**, not a change of flags. Locations are relative to the isolated `main.grl` files. The first unresolved check is not a claim that the original application actually fails at runtime.

| # / function | Dev control | Dev `$no_panic` | Release control | Release `$no_panic` | Result on both |
|---|---:|---:|---:|---:|---|
| 1 `hiir_up_stage` | 0 | 1 | 0 | 1 | FAIL · E6221 at 28:33, multiplication `2 * n` in the stride guard may overflow. |
| 2 `set_channel_sustain` | 0 | 1 | 0 | 1 | FAIL · E6221 at 118:31, cannot prove `ch < bank.mpe_sustain.len()` at `bank.mpe_sustain[ch]`. |
| 3 `cable_is_closing` | 0 | 1 | 0 | 1 | FAIL · E6221 at 6:37, `cb.to_node + 1` may overflow before `flow::find`. |
| 4 `obb_hits_cylinders5` | 0 | 0 | 0 | 0 | PASS · unchanged body, including `k += 5;`; annotated driver also ran with rc 0 on both. |
| 5 `escrow_index` | 0 | 1 | 0 | 1 | FAIL · E6221 at 16:20, midpoint addition `lo + hi` may overflow. |

- **#3 positive control.** The initial driver tried to initialize a private field via `flow::Graph { .. }` (E6111, archived in `draw/driver3-omitted-private-field/`). The corrected `main` uses `flow::new(0)` and `flow::no_plan()`. Its unannotated control both checked and ran with `--verify-facts` (rc 0/0 on each compiler). The sampled body and real `flow::find` are unchanged. Only the scored annotation adds `$no_panic`. Driver setup failures never count as a proof failure.
- **Counter variants, not additional draws.** #4 `k = k.wrap_add(5);` instead of `k += 5;` failed on both (rc 1, E6221 at 49:13 on `k + 5` in the condition); the original already passes. #5 `lo = mid.wrap_add(1);` instead of `lo = mid + 1;` failed on both (rc 1, same midpoint error). No rewrite earns a pass. No substitutions, new contracts or stub callees.
- **Scope.** Full-file controls in `draw/full1`–`full5` hit unrelated legacy vector spellings, a float method or module resolution. They are not scored. These results concern isolated functions, not whole apps. `isol.py` records the supporting declarations: #1–3 use the staged `draw/ms` module set (not byte-identical to legacy Mothership); #4 retains `obb_overlaps_cylinder`, `min2` and `max2`; #5 includes the real trade record declarations. No migrated function was credited.
- **Evidence.** Session `01a2bd5d` confirmed the `01a2bd51` samples on `archlinux`. Both shuffled manifest prefixes match `locked.json`. The five source hashes above were checked before the scored comparisons. `draw/runs.jsonl` remains the original trail; `draw/confirmed/runs.jsonl` records all 28 confirmation commands, inputs, logs and exit codes. `bash verify-env.sh python3 verify-draw.py` replays from the report directory. Paired source hashes, results and diagnostics match (ignoring elapsed link times). Pins: `release/pin.txt` (`grail` SHA-256 `6f6a7891d5d0f4e1c0b9958938257919fe4829d45dc3f83807d87ed6db1872b8`, `grail-release` `75fe02e745ad7bdb11cc3d872b63a5ca08685102e23ceac2438dfd658a71b40a`).
- **Lock preservation.** The text above this results section is the original preregistration. `draw.lock.sha256` records this file **before** results were appended; the unchanged `preregistration.md` retains those original bytes (SHA-256 `8eb6fcadd4257830931c46048430f08b793bc26968a24ea89bc38f3469a58f59`).
