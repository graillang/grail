# Wave 1 entry: residual checks in lowered functions

**[Passed at `cb74a4bc0`](#first-entry-pass-at-cb74a4bc0).** Not met at `56e952302`. [The decision](joint-decision.md) requires at least
95% **per app**. One representative target per project, pinned Linux x86-64
compiler, checked overflow, migrated sources, no linking or running the apps.
These are dev residuals, not the release/LLVM or prover-removal exit gates.

| Target (staging stamp) | Checks | In lowered bodies | Explicit skip | Unmatched | No usable MIR | Coverage |
|---|---:|---:|---:|---:|---:|---:|
| Borg daemon (`aa036118-p3`) | 11,201 | 6,872 | 4,260 | 69 | 0 | 61.35% |
| Mothership native (`46bb968-p3`) | 32,136 | 26,937 | 4,988 | 211 | 0 | 83.82% |
| Abundance engine (`a8eee2844-p3`) | 79,850 | 54,865 | 24,489 | 496 | 0 | 68.71% |

Borg needs **3,769** more covered checks at this denominator; Mothership
needs **3,593**. Function counts (5,483 lowered / 788 skipped and 5,404 / 629,
respectively) are not check counts. Borg here is `borgd`, not `borg` nor a
sum over five binaries. For these two whole-program captures, every native row's
symbol also existed in its native assembly, and all 5,483 and 5,404 MIR
body names had labels in their respective MIR-only `.mir.s` outputs.

All rows in the native report count, including dependencies, repeated rows,
inlined copies, `other` kinds and missing locations. A separate `--src` view
counts rows with a path under the staged app's `src/`, **not** ownership of
the containing function. Borg: 5,072/8,728 (58.11%), 2,449 outside, 24 without
location. Mothership: 25,477/30,039 (84.81%), 2,071 outside, 26 without location.
This split is sensitive to inlining, `.iface` paths and inaccurate spans.

**Abundance denominator recovered.** The compiler resolved 627 units. At the
180 s limit, native `main` had not supplied a usable count. The other 626 units
alone provided 76,663 rows. The scorer refused to assign a percentage to
that subtotal. Run `--modules --subtotal` to preserve the failed native
unit names and known counts without percentages or thresholds.

The same `main` invocation against the frozen interfaces completed with a
640 s native / 720 s MIR budget. Replaying only the other 15 timed-out MIR
commands (240 s each) recovered all 11,063 outstanding checks. All 627
pairs now have successful, unambiguous records. Of 66,721 app-path checks,
47,204 were in lowered bodies (70.75%); 19,116 were explicitly skipped and
401 unmatched. Across all rows the 95% test needs another 20,993 checks at
this denominator. The 611-item engine list used for this snapshot (one
relative path per line, LF terminated, including `abundance/` or `lib/`)
hashes to `41d3547c55bc3a56415c8413a62166d7694d9325ed5810b5f951e89eb119731e`.
The original failed passes were retained, never added to the successful ones.

These are **historical** skip reasons from the baseline pin. Since this capture,
`372073554` made both diagnostic and backend paths account for uncovered
instructions and native-only closures, ABI paths and drop helpers; `0776c0979`
separated warnings from instructions. Always rerun the pair on changed
compilers. Neither change proves a check redundant. Keep the MIR backend flag:
we need the actual lowering, not just a diagnostic dump.

## Follow-up at `29a06a561`

All three reports were regenerated on the same frozen app inputs, not inferred
from changes in `--mir-stats`. Borg used the daemon and the materialized
protocol, not its subsequently changed symlink. All 627 Abundance units used
newly generated interfaces. The native and MIR passes used the same binary
(`d469421a22b26dec4309a81501257ae165f57b3b9b434b607a8cd0931ef75457`).
The three native denominators remained unchanged.

| Application | Checks | In lowered bodies | Explicit skip | Unmatched | Coverage | Gain | Still needed for 95% |
|---|---:|---:|---:|---:|---:|---:|---:|
| Borg daemon | 11,201 | 7,613 | 3,552 | 36 | 67.97% | +741 | 3,028 |
| Mothership native | 32,136 | 28,158 | 3,940 | 38 | 87.62% | +1,221 | 2,372 |
| Abundance engine | 79,850 | 58,703 | 21,109 | 38 | 73.52% | +3,838 | 17,155 |

The source-path view now has 5,813/8,728 (66.60%), 26,698/30,039 (88.88%)
and 51,036/66,721 (76.49%) respectively. No source-path row is unmatched. In Borg, 2,199
checks still have a `movq`-first skip and 462 a `leaq`-first skip. In
Mothership 1,309 have `movq`, 943 `.pushsection .rodata`, and 889 `max`.
In Abundance `movq` is first for 19,954 checks, the foreign-call marker for
600 and a native closure body for 454; there are no `warning[`-first skips left.
The different first fragments after real lowering are **not** evidence that
the entire corresponding function has been recovered.

The `58b0320e0` SIMD fixture requires eight source bodies in strict mode;
the linked build additionally reports the standard prelude's native `clamp`
refinement bodies. Seven guard cases per backend and the mixed fallback
control pass. The 93 selected parity cases passed on each emitter (filter
`simd|enum|borrows|closures|drop_branches|dyn-`). At `29a06a561`, run
`bun tests/mir/enum-options/check.mjs /absolute/path/to/grail` for six
paired source/execution tests per emitter, covering evaluation order,
conditional narrowing, lifetime, payloads, tags and array fallback.

## Follow-up at `6a961a6b1`

A clean build integrating checked raw pointer offsets, field access, byte
stores, map snapshots, indexed loops, literals and SIMD, with integer trap
and negation fixes. SHA-256 of the measured compiler:
`530f3e5375c6209a323e444aec44b525b2b3e21980b14fd5e7396ad5ab0ec75b`.
Same input snapshots, fresh paired captures, no failed passes, no change to
any denominator. Gains are relative to `29a06a561`.

| Application | Checks | In lowered bodies | Explicit skip | Unmatched | Coverage | Gain | Still needed for 95% |
|---|---:|---:|---:|---:|---:|---:|---:|
| Borg daemon | 11,201 | 8,985 | 2,180 | 36 | 80.22% | +1,372 | 1,656 |
| Mothership native | 32,136 | 29,896 | 2,202 | 38 | 93.03% | +1,738 | 634 |
| Abundance engine | 79,850 | 70,865 | 8,947 | 38 | 88.75% | +12,162 | 4,993 |

Source-path coverage is 6,974/8,728 (79.90%), 28,199/30,039 (93.87%)
and 61,457/66,721 (92.11%). No unmatched source rows. All 627 Abundance
units counted. The remaining checks include 1,236 in Borg, 483 in Mothership
and 1,262 in Abundance where the first uncovered operation is the foreign-call
marker. Seven Mothership functions (635 checks) first stop at `ge`.
Abundance still has 4,755 checks behind `movq` and 2,463 behind `leaq`.
These are first blockers, not additive promises of gains. **No application
meets entry yet.** See the [executable guards](mir-guards.md).

## Follow-up at `1446121ff`

Compiler SHA-256 `45cd646521e78913210d807674cfcfb6eb28f51b1f1b933445c3f1ed80282ab5`.
Same snapshots and denominators, all 627 Abundance units, no failed pass,
no ambiguous match and no unmatched source row. The [linked controls](mir-guards.md)
cover vector drops, byte and float masks, operator locations, raw allocations,
atomic words and marked SysV calls. Gains are relative to `6a961a6b1`.

| Application | Checks | In lowered bodies | Explicit skip | Unmatched | Coverage | Gain | Still needed for 95% |
|---|---:|---:|---:|---:|---:|---:|---:|
| Borg daemon | 11,201 | 9,916 | 1,249 | 36 | 88.53% | +931 | 725 |
| Mothership native | 32,136 | 31,099 | 999 | 38 | 96.77% | +1,203 | 0 |
| Abundance engine | 79,850 | 73,637 | 6,175 | 38 | 92.22% | +2,772 | 2,221 |

Source-path coverage is 7,864/8,728 (90.10%), 29,387/30,039 (97.83%) and
61,785/66,721 (92.60%). Mothership cleared the threshold; **the three-app
entry gate is still open**. The C-call marker is the first uncovered operation
for 821, 487 and 3,905 checks respectively. In Abundance this includes 2,197
in `run_engine` alone. There are also 660 checks behind unsupported atomic
operations or cells there. A first blocker can hide another. The dump reader
accepts [source tables](#reading-dumps-with-source-tables), but does not award
proof credit for them.

## Checked counter replay at `c7eb22dd3`

Compiler SHA-256 `fbf5e69a02ae9ba8e48bb2ff76c5551a9b68c5080fb068cf48bbae2389919360`.
Same protocol and sources as above, including the 627 engine units. No
failed pass or ambiguous row. No source-path row went unmatched.

| Application | Checks | In lowered bodies | Explicit skip | Unmatched | Coverage | Gain since `1446121ff` |
|---|---:|---:|---:|---:|---:|---:|
| Borg daemon | 11,201 | 10,177 | 988 | 36 | 90.86% | +261 |
| Mothership native | 32,136 | 31,181 | 917 | 38 | 97.03% | +82 |
| Abundance engine | 79,850 | 75,956 | 3,856 | 38 | 95.12% | +2,319 |

Source-path coverage is 8,061/8,728 (92.36%), 29,411/30,039 (97.91%) and
64,038/66,721 (95.98%). Abundance cleared the threshold. **Borg is 464
checks short**, with 624 still behind the first C-call marker. Both MIR
object files compiled for each of Borg and Mothership. Comparing sets of
defined `T f_` names (`nm -S`) gave identical sets on both paths, 5,699 and
5,575 respectively. That is not equivalent to executing the apps.

The preceding experimental handle capture hit 75,887/79,850 in Abundance
but its engine unit emitted invalid LLVM. The unit-storage fix and a
[paired object check](mir-guards.md#unit-results-are-not-void-locals)
precede this replay. See the [app test results](../phase9-own-tests.md#checked-atomic-replay)
separately. No proof credits are inferred from the coverage numbers.

## First entry pass at `cb74a4bc0`

Compiler SHA-256 `0722f1ffd397f7ff9ad4d1e93cfa764d0ad1f9e60ed1820b88cb8f321db09504`.
Same three snapshots, same denominators and procedure. No missing pass,
ambiguous match or unmatched source row, including all 627 Abundance units.

| Application | Checks | In lowered bodies | Explicit skip | Unmatched | Coverage | Checks above minimum |
|---|---:|---:|---:|---:|---:|---:|
| Borg daemon | 11,201 | 10,655 | 510 | 36 | 95.13% | 14 |
| Mothership native | 32,136 | 31,233 | 865 | 38 | 97.19% | 703 |
| Abundance engine | 79,850 | 76,346 | 3,466 | 38 | 95.61% | 488 |

**Wave 1 entry passes on this pin**. Minimum means `ceil(0.95 * checks)`
for each application, without rounding the percentage first. No excluded
library or location-free residuals; all skips and unmatched rows count
against the threshold. Source-path coverage alone is 8,457/8,728 (96.90%),
29,415/30,039 (97.92%) and 64,323/66,721 (96.41%). Gains since `c7eb22dd3`:
478, 52 and 390 checks after [record liveness](mir-guards.md#record-liveness)
and [C record output support](mir-guards.md#output-records-and-unsigned-inputs).

The defined symbol sets in the two MIR objects again match exactly for
Borg (5,770) and Mothership (5,591). All scratch builds (68.5, 105.0,
483.6 seconds for Mothership, Borg, Abundance) and `check` runs (1.1,
12.5, 7.9 seconds) passed. This is a gate for starting shadow analysis,
not the independent source counter, proof-removal results, sole-backend
readiness, application-suite gate or independent review.

## Channel replay at `16826f654`

Compiler SHA-256 `c642b7844c373d0902ccc45ceb95994754362fba4ab069a3c76d00ab4c644cf0`.
Same snapshots, no missing units, no failed pass, no ambiguous matches.
All three targets still exceed 95%. Source-path totals did not move: the
gain is in library code, including [channel holder reads](mir-guards.md#channel-holder-reads).

| Application | Checks | In lowered bodies | Explicit skip | Unmatched | Coverage | Gain over `cb74a4bc0` |
|---|---:|---:|---:|---:|---:|---:|
| Borg daemon | 11,201 | 10,763 | 402 | 36 | 96.09% | 108 |
| Mothership native | 32,136 | 31,302 | 796 | 38 | 97.40% | 69 |
| Abundance engine (627 units) | 79,850 | 77,030 | 2,782 | 38 | 96.47% | 684 |

Assemble `.mir.s` with `cc -c` and `.mir.ll` with `clang -c -O0`.
Compare `nm -S --defined-only` with `awk '$(NF-1)=="T" && $NF~/^f_/ {print $NF}' | sort`
(size is optional). Equal lists: 5,770 Borg, 5,591 Mothership, and 192
in the Abundance **main unit**, including `run_engine` in both objects.
This doesn't test the other 626 units at object level or link any of these
objects. [Scratch builds and samples](../phase9-own-tests.md#channel-replay)
are separate, using the normal compiler path.

## Where checks were stranded at `56e952302`

First line of the recorded skip reason, stripped of surrounding whitespace;
counts are **checks** in those functions, not occurrences of that instruction.
`native.grl:o` can pass a *piece* of an assembly line to
`mir_bridge.grl:mark_unsupported`, which remembers only the first one. A
`movq` bucket can mix many causes. Later blockers are hidden; fixing one
emitter need not recover the whole bucket. Examples give exact symbols and
row counts. Only functions with residual rows contribute. Of the `movq`
checks, 2,553 in Borg and 2,939 in Mothership have app `src/` locations
(`skip_reasons[].src_checks` in JSON).

| First fragment | Borg daemon | Mothership |
|---|---|---|
| `movq` | 3,152: `f_26_.inherent$rt_daemon$Daemon_on_acp_tool_row` (114), `f_41_.inherent$rt_subagents$SubagentSupervisor_persist_session` (70) | 3,510: `f_8_flowexec_run_binary_simd` (194), `f_7_graphir_eval_block_node_from_scratch` (169), `f_6_studio_mixer` (156) |
| `.pushsection .rodata` | 270: `f_26_.inherent$rt_daemon$Daemon_start_turn_with_blobs_direct` (37) | 912: `f_9_notecards_keyboard` (150), `f_8_osccards_paint_spacious` (144) |
| `cmpq $0,rt_state+184(%rip)` | 452: `f_10_rt_durable_effect_log_intent` (35) | 332: `f_12_audiobackend_jack_open` (75) |
| `leaq` | 385: `f_26_.inherent$rt_daemon$Daemon_team_call` (72) | 234: `f_9_chainfile_get_track_graph_parts` (120) |
| `call` | 1: `f_13_tool_builtins_wait_fds` | 0 |

The full 627-unit Abundance baseline has 19,379 checks behind `movq`,
4,463 behind `warning[`, 550 behind `cmpq $0,rt_state+184(%rip)`, 80
behind `leaq`, 10 behind `.pushsection .rodata` and seven behind `subq $`.
For comparison, before timeout recovery the 626-unit subtotal had
`movq` 12,586 (`f_29_abundance_engine_traced_trees_record_prepare` 213),
`warning[` 3,648 (`f_23_abundance_factory_world_solve_power` 124),
`cmpq $0,rt_state+184(%rip)` 539 (`f_15_abundance_abgeo_measure_trunk_radius_m` 229),
`leaq` 51, `.pushsection .rodata` 10 and `subq $` 7. Of those `movq` and
`warning[` weights, 8,427 and 3,648 respectively have app paths.

`warning[` is different: `compiler/native.grl:warn_at` temporarily takes
`c.out`, sets `quiet` to zero, then calls the same `o` used for code emission
(line 14166). A pinned compile-only reproduction, `fn checked(x: u64) -> u64
{ x.u64() + 1 } fn main() { _ := checked(1); }`, emitted W0007 **and**
`skip f_4_main_checked: warning[`. Diagnostic text can put the body into
fallback. This does not establish that it has no other blockers.

Unmatched examples: `f_8_.closure_grep_f35_c1` (14) and
`ms_jack_process_callback_grail_body` (17). Neither an extern declaration nor
the absence of a skip proves a function was lowered.

## What the tool measures

* `tools/canary-apps.mjs --report-checks` saves check logs; `tools/test-mir-parity.mjs`
  counts functions. Neither does this join. `--checks-only` validates the
  archived dev headers and counts rows, with **unknown** coverage. At audit
  time `.work/canary/checks` had no paired dumps: `borg` 6,622, `borgd`
  10,921, relay 2,035, capture 1,929, display 1,434, Mothership 33,493 and
  Abundance 80,896. The latter two have multiple report blocks. They may
  include repeated units from driver retries. `/tmp/vision-dialectic` was
  absent. These are not new baselines or interchangeable with the distinct
  sites, sampled subsets or app-only counts in the round memos.
* `compiler/native.grl:site_table` / `report_check` emit one tab-separated
  containing symbol, location and kind per remaining check after native
  optimization. Count every row; validate the declared lengths. Reject the
  release disassembly format. Only backend 0 enables `site_table_on`.
* A **second pass** with `--backend=mir-native --dump-mir --mir-stats` is
  necessary. Plain native `--dump-mir` does not activate `o`'s unsupported
  emission guard (`backend >= 2`). The function-entry filters and
  `end_func(..., false)` also mean the skip list is not exhaustive.
  `mir_bridge.grl:end_func` keeps successful verified bodies and removes or
  externalizes unsupported ones. Read only completed `fn @... { ... }`
  definitions in `mir.grl:dump_module` format 1.0; reconcile body and skip
  counts with `mir-stats`. Do not count extern declarations or call sites.
  A tiny compile-only probe confirmed the difference: an `extern "C"` call
  to `getpid()` followed by `x + 3` left one overflow row. The plain dump
  defined the caller (129 lowered, 0 skipped); `mir-native` reported the
  `cmpq $0,rt_state+184(%rip)` skip and only an extern (128 lowered, 1 skipped).
* Match exact emitted symbols within a single paired unit, never by location,
  suffix, demangled prefix or position. Every skipped, unmatched, duplicate,
  contradictory or unavailable match stays **unproved** for gate accounting; `lowered` never means proved. Compare the integer
  counts before rounding; a zero denominator is unknown. The JSON includes
  kind counts and weighted gaps. A successful tool exit means a valid report,
  **not** that the 95% threshold passed.
* This tests containment, not whether the same check instruction survived
  in MIR or was proved. For example, an inlined access can be reported in a
  caller whose MIR still calls the callee. There is no shared check ID. For
  the [peer's dropped-obligation test](peer-01a29afd-critique.md), we still
  need an independent pre-lowering inventory and per-site MIR dispositions
  keyed by build/unit, function instance and stable source obligation ID,
  including kind, span and multiplicity. For a cheaper exact function join,
  emit the native count and final bridge outcome per instance under the same
  build ID, including never-entered bodies and a structured first skip cause.

## Capture and replay

`tools/mir-coverage.py` uses only Python 3.9+ and reads, never executes, the
recorded commands. Keep one **fresh** output directory per capture. The
following Bash spells out the raw compiler argv for the two whole-program
runs. `R` is the absolute detached tree (also cwd); `W` was `$R/.work/mir-coverage`.
The pin's SHA-256 was `1142a840fa94c9fae84934dceccd192fa74d38dda8999b4c864ec145b9aac366`.
Inputs were copies of staged `src` (including Borg's resolved protocol file),
Mothership `deps`, `web/index.html` and `web/stepedit.wasm`. No dependency on
original app repositories when replaying. Do not reuse a dirty output directory.

**Snapshot caveat:** the staging stamp alone does not freeze symlinks. The
Borg `src/core/borg_proto.grl` used by both passes was a regular file with
SHA-256 `75325d4eea04b01b8685f3a41172e7ed766dfa2bf8069d1fbd5c0468244187cb`.
The staged link's target changed after capture. Replaying a newly resolved
link is a different input even with the same `aa036118-p3` stamp.

```bash
R=$PWD; W=$R/.work/mir-coverage; C=$(cat "$R/../results/compiler")
export GRAIL_HOME="$R" GRAIL_CACHE_DIR="$W/cache" TMPDIR="$W/tmp" GRAIL_JOBS=3
export SDL_AUDIODRIVER=dummy PATH="$HOME/.bun/bin:$PATH"
mkdir -p "$GRAIL_CACHE_DIR" "$TMPDIR"
pair() {
  # pair OUTPUT_DIR ENTRY [common options...]
  local d=$1 entry=$2 mode rc; shift 2
  local -a switches cmd
  for mode in native mir; do
    switches=(--report-checks)
    if [[ $mode == mir ]]; then switches=(--backend=mir-native --mir-stats --dump-mir); fi
    cmd=("$C" "${switches[@]}" --target x86_64 --overflow=checked "$@" --std-root "$R/lib"
         "$d/$mode.s" "$entry" "$R/compiler/runtime.grl" "$R/compiler/os-linux.grl")
    printf '%q ' "${cmd[@]}" > "$d/$mode.cmd"
    rc=0; "${cmd[@]}" > "$d/$mode.log" 2> "$d/$mode.err" || rc=$?
    printf '%s\n' "$rc" > "$d/$mode.status"
    if (( rc )); then return "$rc"; fi
  done
}
d=$W/borg; roots=()
for m in ffi core net runtime providers tools tui bin client display; do
  roots+=(--module-root "$d/src/$m")
done
pair "$d" "$d/src/bin/borgd_main.grl" "${roots[@]}" --module-root "$R/lib"
d=$W/mothership; roots=()
for m in app_native dsp_core state_crdt ui_gpu; do roots+=(--module-root "$d/src/$m"); done
pair "$d" "$d/src/app_native/main.grl" --trap-policy=contain "${roots[@]}" \
  --module-root "$d/deps/grail-ui/src" --module-root "$d/deps/grail-ui-text/src"
```

```bash
python "$R/tools/test-mir-coverage.py"
python "$R/tools/mir-coverage.py" "$W/borg" --src "$W/borg/src"
python "$R/tools/mir-coverage.py" "$W/mothership" --src "$W/mothership/src" --json
python "$R/tools/mir-coverage.py" --modules --subtotal "$W/abundance" --src "$W/abundance/src" --json
# Denominator audit only, with the path prefix as printed in the saved log:
python "$R/tools/mir-coverage.py" --checks-only "$ARCHIVE/checks/mothership.txt" --src src
```

The report needs `native` and `mir` `.cmd` (shell-quoted argv), `.status`
(decimal exit), `.log` (stdout), plus `mir.s.mir`. Keep stderr separate. It
compares the two recorded command lines after removing mode-specific switches
and output paths. Paths alone **cannot** attest file contents, flags inherited
from the environment, or that someone did not mix stale files. Pin the compiler,
freeze sources/interfaces, capture in place, and record the staging revision.
No pooled symbols, skip-only negatives, or pairing old canary rows with new
MIR. Do not mix `--release --report checks` (after LLVM) into this measurement.

### Abundance: paired units rather than a whole-program join

The whole-program native attempt stopped on conflicting `memcpy` prototypes
(`gpu_layout.grl:13` takes `CPtr`, `terrain_inputs.grl:560` takes `u64`). No
app edits. Use `--modules` with the **original complete** `--print-inputs`
output as `modules.tsv` (module, tab, absolute file path; multiple files may
belong to one module). The tool requires exactly those `units/NAME/` directories,
compares the recorded input lists and pairs within each directory. It cannot
recover a denominator from a failed native unit, a missing unit or a partial
report. For a recorded nonzero MIR exit only, ignore even apparently complete
MIR output, count all of the unit's native checks as unavailable/unproved,
and show the lower bound and the hypothetical best result if those checks
were all in lowered functions. `failed_mir` lists exit status and weight.

For this audit `A=$W/abundance`; `src` from staged `a8eee2844-p3` compared
equal to the fresh migrated stage. `engine.list` contained the ordered 611
absolute filenames from `engineInputs()` as parsed by `tools/canary-apps.mjs`
(594 staged app files and 17 tree library files). Compiler argv:

```bash
mapfile -t inputs < "$A/engine.list"
"$C" --target x86_64 --overflow=checked --trap-policy=contain \
  --module-root "$R/lib" --std-root "$R/lib" --print-inputs "$A/modules.tsv" \
  "$A/native.s" "${inputs[@]}" "$R/compiler/runtime.grl" "$R/compiler/os-linux.grl"
# Per unit, d=$A/units/$name. files: the paths for this unit in modules.tsv order.
# switches as in pair; deps: sorted transitive dependency names with interfaces.
opts=(--target x86_64 --overflow=checked --trap-policy=contain)
if [[ $name != runtime ]]; then
  opts+=(--use "$A/native-ifaces" --use-named)
  if [[ $name != core && $name != scalar ]]; then opts+=(--need-std "$d/std"); fi
  for dep in "${deps[@]}"; do opts+=(--use-module "$dep"); done
fi
opts+=(--emit-interface "$d/emit" --separate)
if [[ $name != main ]]; then opts+=(--no-entry); fi
"$C" "${switches[@]}" "${opts[@]}" "$d/$mode.s" "${files[@]}"
```

The recorded commands omit resource-limit wrappers. Whole-program passes had
a 300 s ceiling. Module passes used up to three independent workers, 60 s per
native invocation (the entry module alone was retried with identical argv and
a 180 s limit after a timeout); the first large MIR timeout was at 60 s, then a 12 s
per-unit MIR budget to bound the survey. This can exclude otherwise successful
units under load and is **not** a compiler refusal. The completed baseline table above uses the longer bounded retries, not that subtotal.

This is a compiler-only reconstruction of separate compilation, **not** an
assertion of exact driver parity. Resolve declared `use` edges and the
runtime/core/scalar prelude in dependency order. Include implicit dependencies
(concise maps need `hashmap`; auto-std, e.g. `strings`, `errs`, `bytes` and
`vecs`, can be requested via `--need-std`, exit 79). Freeze each successful
native unit's `.iface` or `runtime.facts` into `native-ifaces` before its MIR
pass and before consumers. Keep failed attempts out of the report; only the
final paired argv, status and output for each resolved unit count. In this
tree the exact commands are `resolve.cmd` and `units/NAME/{native,mir}.cmd`
under `$A`, with `modules.tsv` and `engine.list`. A future driver hook should
archive these paired records per unit, including its resolved input digests,
so the boundary does not have to be reconstructed.

The dependency reconstruction for these inputs used the following edges
before taking the sorted transitive closure (omit `runtime` from `--use-module`;
it supplies `runtime.facts`). These choices are **specific to this snapshot**,
not a replacement for the compiler's resolver:

* Known modules from `^\s*(?:pub\s+)?use\s+(\w+)`, excluding self; add the
  prelude in order `runtime`, `core`, `scalar` to all later units.
* `main` and `abundance_*` additionally read `strings`, and `hashmap` where
  `\[\s*\w+\s*:(?!:)` matched. This conservative import heuristic can
  over-include dependencies; no heuristic selects which checks to count.
* Additional std edges: `strings` → `errs`, `bytes`, `vecs`; `vecs` → `errs`;
  `json` → `hashmap`, `errs`, `bytes`; `env`, `fs` → `strings`; `io`, `time`
  → `errs`; `order`, `sha256` → `bytes`; `clipper2` → `math`.

### Reading dumps with source tables

After the final body or extern declaration the reader accepts a contiguous
file table (`; file INDEX PATH_HEX`, zero based), followed by an optional
location table (`; loc ID FILE LINE COLUMN`, one based except the file
index). Paths are hex-encoded bytes; the reporter neither opens nor resolves
them. Trailing declarations, duplicate or missing indexes, odd byte strings,
unknown files and zero lines/columns fail closed. Tables never contribute to
the numerator. Neither a location nor a call proves a function was lowered.

`python tools/test-mir-coverage.py` covers the old and new formats, including
seven corruptions of the trailer. The previous reporter rejected the new
format at its first `; file` line, as did the first real Borg capture.
