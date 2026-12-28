# Independent compiler review — `f927d63e7` · 2026-12-28 UTC

**Technical verification passes for the checks below. The unseen-function and newcomer requirements are not met.** No new soundness finding in these runs. This is not a blanket release sign-off.

| Requirement | Verdict and action |
|---|---|
| **L351 — independent review** | **Technical evidence complete for the requested scope.** Sessions `01a2bd51` and `01a2bd5d` are independent of implementation. The design text names `01a29afd`; these sessions do not claim that identity. Leave formal closure to that reviewer or to the owner accepting this independent review. |
| **L290 / L293 — supplementary draw** | **1/5 on dev and release, below 4/5. STOP.** Only `obb_hits_cylinders5` passed. All original controls passed, including #3 with the real constructors. Round 2 (`be82c321b`, 1/5) remains locked with zero retries. This is supplementary confirmation, not a third official attempt. Recommend the owner freeze prover expansion and remove `ensures` and `$strict`, retaining the bounds/overflow checks, `requires`, `$no_panic`, `--verify-facts` and check reporting. [Per-function results](phase7-unseen-draw-f927d63e7.md). |
| **L335 / L353 — Trial 13** | **Official grader 4/4 PASS; NOT CLEAN.** Four documentation items and one limitation attributable to Grail. The [full itemization](newcomer-trial-phase8-t13.md) preserves all 11 logged entries and separates fixture and tester issues. Clean streak 0/2. **STOP before T14 until fixed.** No T14 launched. |

## Verification record

`archlinux` · `SDL_AUDIODRIVER=dummy` · checkout `f927d63e76fcf6f1a50cd7c02c6c04109af2f4c5` · native key `9affae359f88029863f223c2`. The pinned compiler SHA-256 values were checked directly; full paths in `/tmp/p9-astra-reports/release/pin.txt`.

- Dev `grail`: `6f6a7891d5d0f4e1c0b9958938257919fe4829d45dc3f83807d87ed6db1872b8`
- Release `grail-release`: `75fe02e745ad7bdb11cc3d872b63a5ca08685102e23ceac2438dfd658a71b40a` **matches the requested pin**.

| Evidence | Outcome |
|---|---|
| Saved dev suites (`logs/`, `suites.log`, `01a2bd51`) | **7/7 rc 0**: strict composition 2,407/2,407 across 18 tables, Phase 7 strict 28/28, round-2 regression 34/34, Gate 3 strict 6/6, surface budget 57/57, Z3 200/200 and soundness regression rc 0. |
| Fresh release suites (`release/`, `01a2bd5d`) | **4/4 rc 0**: `test-phase7-prover.mjs --strict` 28/28, `test-gate3.mjs --strict` 6/6, `z3-prover-oracle.py --count 200 --seed 20261222` 125/125 safe proved, 75/75 unsafe rejected, 0 unknowns, 0 soundness findings, 0 crashes. Soundness regression **exit only**, `release/regression.rc` = 0. |
| [Six new standalone controls](#independent-validation-controls--f927d63e7) | Both compilers, `--verify-facts`: 12/12 checks and builds passed; 12/12 valid reads, 12/12 expected bounds traps with retained checks, 2/2 normal returns skipping error cleanup. No discrepancies. `/tmp/p9-astra-reports/val_edges/summary.tsv`. |

The first release strict runs used a read-only working directory and returned 1 when the executable-producing cases needed a writable `target/`. Both unchanged suites passed with only the working/output location moved to `release/work/`. See `release/readonly-cwd/` and `release/runs.txt` for both runs; final receipts are `release/*.rc`. The checkout remained read-only; all new outputs are under `/tmp/p9-astra-reports/`. No other gate is assessed here.

---

## Independent validation controls — f927d63e7

**PASS on both compilers.** Six new standalone programs, each checked and built on `archlinux` with the dev and release binaries in `../release/pin.txt`. All 12 checks and 12 builds returned 0. Both compilers retained a bounds check for every tested access. There were 12 successful in-bounds reads and 12 expected bounds traps, plus two successful `errdefer` no-cleanup controls. No divergent outcome observed.

Each binary of each program was run with the **same code** for both inputs. `a` selects index 1 in `[13, 22, 37]`: rc 0, stdout `read:22` and no stderr. `abc` selects index 3: `index 3 out of bounds for length 3` at the reported check site, `SIGABRT` (Python return code −6). This is the generated program trapping, not the compiler or a failed assertion. `errdefer_branch` additionally receives `ab` for an ordinary success return: rc 0, no output, so the error cleanup did not run.

| Source | Case | Retained `index` locations, dev = release | Trap location, dev = release |
|---|---|---|---|
| `for_choice.grl` | Conditional iterator changes the outer slot before the same-name loop binding. | 8:9 | 8:9 |
| `for_call.grl` | A zero-argument closure passed to the trip-count function updates the outer slot. | 10:9 | 10:9 |
| `defer_branch.grl` | Statement-form cleanup evaluates a nested conditional after reassignment. | 10:15 | 10:15 |
| `errdefer_branch.grl` | Nested else branch of statement-form error cleanup reads the updated slot. | 12:18 | 12:18 |
| `twice.grl` | Explicit mutable capture, zero-argument expression closure: the first call changes the slot; the second reads it. | 11:9, 12:9 | 12:9 |
| `long_shadow.grl` | Nested tuple shadows a previously checked slot, with 71 intervening tokens before `:=` (past 64). | 9:9 | 9:9 |

These check observable behavior around `shadow_skip_end`, closure/statement boundaries and binding lookahead in `compiler/validate.grl`; they are not a claim of exhaustive coverage. Locations are from the compiler’s `--report checks` output (excluding library checks); for closures the compiler reports the call sites.

Reproduce from `/tmp/p9-astra-reports/` with `bash verify-env.sh python3 val_edges/verify.py` then `bash verify-env.sh python3 val_edges/audit.py`. Commands use `check --no-cache --verify-facts` and `build --no-cache --verify-facts --report checks`; the compiler executable changes, not the program flags. `runs.jsonl` records commands and source hashes; `summary.tsv` and `{dev,release}/<case>/` contain the return codes, reports and diagnostics.

## Report checksums (archlinux `/tmp/p9-astra-reports/reports.sha256`)

```text
82fdbffd1588598a6a20c68b7865572201c1d8e1b73f0548b02083117c734dda  unseen-draw-f927d63e7.md
aa3a6c66d856ef571744b0f348be12f265c672206c83f48f828f047c317f0355  newcomer-trial-phase8-t13.md
ef9d2230ff957e8e4ba62c4a50a58d351e4df2b0a62031a8add636fe8f07e7ec  val_edges/README.md
6e801b90b8e6b10cb5ccd1adfd6192ca92afdd381e697c0debffc1547961123c  final-independent-review-f927d63e7.md
```
