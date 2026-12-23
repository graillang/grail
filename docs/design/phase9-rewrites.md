# Grail 1.0 Scratch Rewrite Benchmark (Confidence L324)

Before/after rewrites of workaround-heavy production modules from all three Grail apps (`mothership`, `agent/borg`, `abundance`), performed strictly on isolated scratch copies (source repos remain read-only). All line counts compare apples-to-apples `grail fmt` output with zero public API changes.

## Verified Rewrites (Phases 2–7 Landed)

| App | Module | Before (`grail fmt` LOC) | After (`grail fmt` LOC) | Delta | `unsafe` Before -> After | Verification | Grail 1.0 Features Used |
|---|---|---:|---:|---:|---:|---|---|
| **Borg** | `src/core/borg_state_machines.grl` | 1,971 | 1,464 | **-507 (-25.7%)** | 0 -> 0 | `core_state_machines_test.grl` **1,198/1,198 PASS** + all 5 Borg binaries built (`canary-apps.mjs borg`) | `match (self.*, ev.*)` tuple transition tables, or-patterns, expression-valued `match`, `Enum::from_u8` |
| **Borg** | `src/providers/prov_login.grl` | 1,798 | 1,718 | **-80 (-4.4%)** | 2 -> 2 *(drops to 1 with Phase 8 S19)* | `providers_thinking_login_test.grl` check PASS + all 5 Borg binaries built | Pattern chains (`if Some(hi) := ... && Some(lo) := ...`), nested `Ok(.Pending)`/`Ok(.Approved(_))`, `Ok(x) := ... else`, unbraced `return` |
| **Mothership** | `src/dsp_core/rackmeta.grl` | 1,099 | 866 | **-233 (-21.2%)** | 0 -> 0 | 343/343 byte-for-byte golden output match across kinds `0..=48` × 6 params × 13 functions | Typed `enum InsertKind: u64` + `InsertKind::from_u64` + exhaustive `match` + tuple `match (k, i)` |
| **Abundance** | `src/tx.grl` | 1,480 | 1,122 | **-358 (-24.2%)** | 0 -> 0 | `tests/tx_test.grl` **235/235** byte-for-byte golden match | Flattened 12-level nested `match` decoder pyramids via `?? return None;`, typed `enum Refusal: u64` + `Refusal::from_u64` |
| **Subtotal (4 modules)** | | **6,348** | **5,170** | **-1,178 (-18.6%)** | **2 -> 2** | **100% parity across all 3 apps** | |

## Remaining Phase 8/9 Rewrite Targets (Queued for Phase 8 `read_into`/`read_at`/S19/safe `.cstr()`)

- **`borg/src/net/net_xfer.grl`** (1,569 LOC, **18 `unsafe`**): targets `$safe extern "C" fn` (S19), safe `.cstr()`/`CString`, and `fs::File::read_into`.
- **`abundance/src/abtex.grl`** (1,918 LOC, **7 `unsafe`**): targets `fs::File::read_at` (eliminating platform-conditional `unsafe { c_pread / gr_stream_read_at }`), S19 `$safe extern "C" fn`, and Phase 7 `$no_panic` decoding.
- **`mothership/src/dsp_core/flow.grl`** (2,262 LOC, 174 numbered consts): targets typed enums + Phase 7 `$no_panic` audio path.

## Language Bugs Surfaced Directly by These Rewrites (Pinned in `tests/design-completion/phase8-probes.json`)

1. **`p8_25_rewrite_tuple_guard_struct`**: reading a field of a struct bound inside a tuple pattern in a match guard (`(.A(b), .Go) if b.x > 0 => b.x`) fails with `error: borrow target is not tracked` (single-enum `.A(b) if b.x > 0` passes).
2. **`p8_26_rewrite_tuple_ref_enum_match`**: `match (a, b)` does not auto-deref `(&Enum1, &Enum2)`, blocking flat tuple transition tables on non-Copy enums (`EffectState`, `SubagentPhase`).
