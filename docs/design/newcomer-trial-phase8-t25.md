# Phase 9 Gate 5 — Trial 25: NOT CLEAN

**All four newcomer implementations passed the official grader and independent behavioral verification.** However, the documentation and diagnostic audit identified confirmed failures of the zero-friction requirement.

**Trial 26 was not started**, in accordance with the conditional gate.

## 1. Final verdict

| Criterion | Trial 25 |
|---|---:|
| Official grader | **4/4 PASS** |
| Independent functional verification | **4/4 PASS** |
| Model pin compliance | **4/4** |
| Forbidden reads | **0** |
| `doc` | **7** |
| `limitation` | **0** |
| `bug` | **0** |
| `poor-message` | **4** |
| `self-inflicted` | **6** |
| Clean verdict | **FAIL** |

The newcomers themselves encountered five documentation issues and two poor messages. Independent verification uncovered two additional documentation issues and two additional poor messages. Repeated observations of the same defect were deduplicated.

## 2. Saved report

**Host:** `archlinux`

**Path:**
```text
/home/shulgin/grail/.work/p9-astra-t25/trial25-report.md
```

**SHA-256 — independently verified after saving:**
```text
6365053812b651870306cfa5f740fd61a3ab8432e456e8477fc5cb6491e2100b
```

The report contains 6,451 lines, 301,810 bytes, and 47 embedded evidence artifacts, including the verbatim newcomer friction logs, submissions, grader output, independent probes, failed probe attempts, diagnostic reproducers and session audit records.

Additional evidence is preserved under:

```text
/home/shulgin/grail/.work/p9-astra-t25/_audit/
```

## 3. Pin and blind-surface audit

**Commit:**
```text
9ab2abb4b611f66d164d99aec0ad4828770fae1c
```

**Compiler SHA-256**, verified before spawning and again after verification:

```text
452bd6000188c2a239e8fb3190a5162218ac30267172ba7172f73ed747dbb348
```

Coordinator and all four testers used `openai/gpt-6.3-astra`, effort `max`, speed `standard`.

| Task | Tester session ID | Tool calls audited | Forbidden reads |
|---|---|---:|---:|
| `http_server` | `01a2bf8d-18a0-794d-8b25-4b216a8c72ee` | 23 | 0 |
| `generic_btree` | `01a2bf8d-18ac-7244-9545-c01c70e6f7fb` | 19 | 0 |
| `zero_alloc_codec` | `01a2bf8d-18b8-7d1c-91dd-6dbcea9a4582` | 21 | 0 |
| `clib_cli` | `01a2bf8d-18c3-7767-9ee5-72c07547bd3e` | 21 | 0 |

**Coordinator session:** `01a2bf8c-0add-78f5-aee6-d969a24b24d9`

I checked `list_agents`, `inspect_agent(include_tools=True)` and the complete journal tool arguments and results for all 84 calls. Each session's initial user event matched its individual instructions exactly. No forbidden tester-directed filesystem access, cross-task consultation, model changes or hidden failed Grail compilation attempts were observed.

All 27 rendered chapters and nine reference documents were verified and hashed. The pinned checkout remained unchanged.

## 4. Grading and independent verification

The requested positional grader invocation was executed, but this pinned grader does not support aggregate invocation. It returned usage and exit 2, consistent with `tools/grade-newcomer-p5.mjs:206–213`.

I therefore also ran the unmodified official grader using its supported `--task`, `--dir` and explicit `--compiler` arguments for each submission.

### Official output

```text
PASS [http_server]: port=38405, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

All four independently passed `fmt --check`, `check --deny-warnings`, `build --no-cache`, and uncached release builds.

| Task | Independent verification |
|---|---|
| HTTP | **PASS.** Four batches of 136 requests with 12 workers per profile, 404 behavior, fragmented requests, early EOFs, exact framing, socket reuse, refusal of new connections during shutdown, three in-flight responses completed after `bye`, exit 0. |
| B-tree | **PASS.** Three insertion orders of 8,192 keys per profile, all-key overwrites, occupancy, subtree ordering, equal leaf depth, lookup and range invariants, legal leaf removals and reinsertion, filtered rebuild with 1,758 survivors. |
| Codec | **PASS.** Exact BE vectors, every shorter prefix and capacity, boundary sentinels, all 253 invalid kind bytes across nine lengths, all 256 Ack flag bytes, and compiler-confirmed `alloc 0`. |
| C CLI | **PASS.** Ten success/argument cases and six failure cases per profile, independent CRC/FNV oracle, empty and binary files, Unicode and dash-prefixed names, 64-bit byte-sum verification and clean error exits. |

Two important qualifications:

- The B-tree prompt did not require a deletion or range API. The independent harness exercised legal leaf deletion and filtered rebuilds without pretending the submission implemented full internal-node deletion.
- The codec prompt required `$no_alloc`, not `$no_panic`. Its submitted functions have `computed alloc 0 panic 1`. An independent strengthened version passed the behavioral suite after two source-level changes described below.

## 5. Confirmed findings and exact reproducers

Path abbreviations used below:

```text
R = /home/shulgin/grail/.work/p9-astra-t25
B = /home/shulgin/grail/.work/p9-astra-t25/_book_rendered
D = /home/shulgin/grail/.work/gate4-9ab2abb4b/checkout/docs
A = /home/shulgin/grail/.work/p9-astra-t25/_audit
```

All reproducer files are preserved in `A`. Commands below use `G` for the pinned compiler, with the required environment exported as recorded in report lines 13–17.

### Documentation — 7 findings

**D1 — Deleted `format()` builtin remains documented.**

- `B/methods.md:51–52`: “`format` builds a `string` with `{}` placeholders”
- `B/bytes-and-text.md:221–222`: “an f-string, `format`, or `write_fmt`”
- Contradicted by `D/agents.md:76–79`.

```grail
fn main() { println(format("{}", 7)); }
```

`G check --no-cache fmt_old.grl`:

```text
error: the `format` builtin was removed: write an f-string
```

An f-string passes. Evidence: `A/repro.log:14–36`.

**D2 — Incorrect return type for `text.lines()`.**

`B/bytes-and-text.md:233` describes “a vector of `&str` lines (`[]str`)”; `D/reference.md:218` correctly specifies `[]&str`.

```grail
fn main() { xs: []str = "a\nb".lines(); assert(xs.len() == 2); }
```

`G check --no-cache lines_old.grl`:

```text
error[E0003]: unknown type `str`
```

Changing `[]str` to `[]&str` passes. Evidence: `A/repro.log:56–77`.

**D3 — Removed `let` spelling recommended by the style guide.**

`D/style.md:144`: “Use `let … else` for a richer pattern or a recovery block.”

```grail
let Some(v) := opt else { return 0; };
```

`G check --no-cache let_old.grl`:

```text
error: `let` was removed: write `name := expr` for bindings and `Pat := expr else { ... };` for pattern guards
```

Removing `let`, as specified by `D/reference.md:498`, passes. Evidence: `A/repro.log:37–55`.

**D4 — Shared C-layout record parameters incorrectly advertised.**

`B/ffi.md:324–326` and `D/reference.md:1602–1604` list `&R` as a supported C parameter form, conflicting with `D/ffi.md:56–69,496–502`.

```grail
$c struct Row { x: u64, }
extern "C" lib "librows.a" fn field(p: &Row) -> u64;
```

`G check --no-cache record_shared.grl`:

```text
error: an extern C out-parameter needs &mut; a shared &H is the C const pointer
```

The `&mut Row` control compiles and runs against the same archive. Evidence: `A/repro.log:78–98`.

**D5 — Overbroad dereference-assignment prohibition.**

`D/ffi.md:531–533` states “Grail has no deref-assignment”. The narrower explanation at `B/ffi.md:326–327` correctly distinguishes opaque pointers from writable raw pointers.

```grail
fn main() {
    mut n: u64 = 1;
    unsafe {
        p := (&mut n).mut_ptr();
        p.* = 9;
    }
    assert(n == 9);
}
```

`G run raw_write.grl` succeeds with exit 0. The documentation needs qualification, not removal of the opaque-pointer restriction. Evidence: `A/repro.log:99–107`.

**D6 — Contracts guide overpromises E6221 specificity.**

Independent finding. `D/contracts-guide.md:35–36`:

> When a `$no_panic` function fails to prove, `E6221` names the exact missing fact and the contract line that would supply it.

`G check --no-cache conditional.grl` produces neither the missing fact nor the claimed contract guidance. The separate checks report identifies the residual index check. See P3 and `A/isolate.log:6–25`.

**D7 — Typed-enum wildcard remediation is misleading.**

Independent finding. `D/reference.md:262–265` recommends adding a `_` arm. However, `B/enums-and-errors.md:73–74` correctly warns that a wildcard after complete coverage is unreachable.

The exact reproducer in P4 demonstrates that **replacing** a final named case works; appending a wildcard fails. Evidence: `A/enum.log:1–33`.

### Poor messages — 4 findings

**P1 — Compiler help advertises a rejected overflow mode.**

`G --help` and `G build --help`, line 4:

```text
[--overflow=wrap|checked]
```

Reproducer:

```sh
"$GRAIL_COMPILER" build --no-cache --overflow=wrap plain.grl -o rejected
```

Actual result:

```text
error[E6133]: global overflow wrapping is unsupported; use explicit wrapping operations
```

Exit 1. Checked mode succeeds. `D/reference.md:465` and `B/numbers.md:6–7` are accurate. The incorrect CLI help is the finding, not the deliberate refusal.

Evidence: `A/repro.log:5–13`.

**P2 — Opaque numeric filename error.**

From `A`:

```sh
./clib_cli.dev "$(printf '%0256d' 0)"
```

Result: exit 1, empty stdout, and:

```text
error: cannot read file: <256 zeros>: os error 36
```

The OS reason is Linux `ENAMETOOLONG` — “File name too long”. Other tested filesystem errors returned human-readable explanations.

Evidence: `R/clib_cli/friction.md:34,395`, `A/repro.log:108–110`.

**P3 — E6221 describes a local residual index check as a callee problem.**

Independent minimal reproducer, `A/conditional.grl:1–4`:

```grail
$no_alloc $no_panic fn put(out: &mut [u8], ok: bool) {
    if out.len() < 6 { return; }
    out[5] = if ok { 1 } else { 0 };
}
```

`G check --no-cache conditional.grl`:

```text
error[E6221]: `$no_panic` function `put` can fail: it calls put -> rt_abort
 = a callee leaves a runtime check, so the whole chain has to be check-free
```

The separate `--report checks` result identifies a local index check at `conditional_dev.grl:3:5`.

This equivalent assignment passes:

```grail
if ok { out[5] = 1; } else { out[5] = 0; }
```

Evidence: `A/isolate.log:1–25,104`; submitted codec location `R/zero_alloc_codec/main.grl:53`.

The conservative proof result is not established as a miscompilation. The unhelpful explanation is the finding.

**P4 — E6221 recommends an edit rejected by the compiler.**

Independent minimal reproducer, `A/full.grl`:

```grail
enum K: u8 { A = 1, B = 2 }
$no_panic fn code(k: K) -> u64 {
    match k { .A => 1, .B => 2 }
}
fn main() { assert(code(.B) == 2); }
```

`G check --no-cache full.grl` recommends:

```text
add a `_` arm or use an untyped enum
```

Following the first suggestion literally:

```grail
match k { .A => 1, .B => 2, _ => 0 }
```

`G check --no-cache plus.grl`:

```text
error: unreachable _ arm: earlier arms already cover every value
```

Replacing the final named arm instead passes:

```grail
match k { .A => 1, _ => 2 }
```

Evidence: `A/enum.log:1–43`. The independently strengthened codec also passed strict checking and the adversarial suite with this adjustment and the P3 adjustment.

## 6. Self-inflicted incidents — 6

These were tester-side scripting and reporting mistakes, not Grail language failures.

| Incident | Evidence and reproducer |
|---|---|
| HTTP heredoc collision | `R/http_server/friction.md:774–890,921–927`. Embedded standalone `FRICTION_EOF` prematurely ended two chunks, both exit 127. Diagnostic: `FRICTION_EOF: command not found`. Corrected with quoted `printf`. |
| B-tree log substitution | `R/generic_btree/friction.md:1001–1069`. Global `.replace('cat > friction.md','cat >> friction.md')` altered three quoted redirects. Actual 37,378 bytes versus expected 37,375. Preserved `target/friction-before-fix.md:981,982,984`. |
| Codec draft delimiter collision | Journal use #35, `A/self.txt:11–21`. Marker included inside its own draft payload. Caught before sending with an explicit delimiter-absence assertion. |
| CLI Python escape | `R/clib_cli/friction.md:12–22`. `pattern = "\("` produced `SyntaxWarning` identifying the invalid escape and recommending a raw string. |
| CLI plan status | `R/clib_cli/friction.md:25–29`, `A/self.txt:26–33`. `status='done'` yielded `borg_sdk.BorgError: bad plan item status`; the schema explicitly lists `completed`. |
| CLI draft delimiter collision | `R/clib_cli/friction.md:401,419`. Embedded `END_OF_MINI_CRC_LOG` detected by the preflight output `delimiter lines: 1`. Corrected before shell execution. |

Separately, all four testers encountered two oversized Borg peer-send failures each while recording logs. These are classified as **external harness poor-message**, excluded from Grail counts. The older bridge misleadingly reported an offline link for oversized requests. The Borg repository's `origin/main` already contains the specific correction at `borg/src/runtime/rt_daemon.grl:25360–25362`, commit `e42470fa849bc1eefc64e3334c6788a9c3b97d05`. Smaller writes succeeded and the final files were verified.

## 7. Gate decision

The implementations succeeded, the model pin held, and the blind surface was respected. Nevertheless, **the five independently confirmed newcomer documentation findings and two newcomer poor-message findings alone disqualify Trial 25**. The additional coordinator findings reinforce that conclusion.

**Trial 25: NOT CLEAN. Trial 26: NOT RUN.**

The report has been saved and its SHA-256 verified. Work stopped at the required gate.
  /root/phase9-astra-t25/n25-1 01a2bf8d-18a0-794d-8b25-4b216a8c72ee completed openai gpt-6.3-astra max standard
  /root/phase9-astra-t25/n25-2 01a2bf8d-18ac-7244-9545-c01c70e6f7fb completed openai gpt-6.3-astra max standard
  /root/phase9-astra-t25/n25-3 01a2bf8d-18b8-7d1c-91dd-6dbcea9a4582 completed openai gpt-6.3-astra max standard
  /root/phase9-astra-t25/n25-4 01a2bf8d-18c3-7767-9ee5-72c07547bd3e completed openai gpt-6.3-astra max standard
