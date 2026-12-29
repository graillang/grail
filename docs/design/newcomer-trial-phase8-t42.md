# Grail · Gate 5 newcomer trial 42

**Verdict: NOT CLEAN** · Independent blind trial · 29 December 2026 UTC (remote host clock)

All four newcomers delivered working programs. All four passed the official grader and the independent task tests, without a change to the pinned checkout or to the submissions after handoff. **The zero-friction condition failed.** Following the codec tester’s `panic 1` observation exposed three distinct Grail issues: conflicting statements about typed enums, a proof limitation for `?`, and advice that does not yield the promised check report on a failing build. None is a demonstrated crash or allocation in the submitted codec.

| Gate | Result |
|---|---:|
| Fresh direct testers, locked configuration, completed | 4/4 |
| `fmt --check` / `check --no-cache` / `build --no-cache` | 4/4 · 4/4 · 4/4 |
| Quality warnings / monitored cache writes / stray `target/` | 0 / 0 / 0 |
| Official PASS / independent task and invariant PASS | 4/4 / 4/4 |
| Isolation, model, execution or read-only violations | 0 |
| Grail `doc` / `limitation` / `bug` / `poor-message` | **1 / 1 / 0 / 1** |
| Distinct counted findings / allowed | **3 / 0** |

A PASS below is a pass against the actual task and applicable guarantees, not a claim that no friction was found. Extra diagnostic controls do not add a `$no_panic` requirement to a `$no_alloc` task. No tester claimed a Grail defect in the final submission. The coordinator independently confirmed and classified the three findings below. Any one is sufficient to fail this gate.

## 1. Identity and custody

- **Pin:** `459fe18e069224130520f270f51e75ffe09d7c7e` · Grail `0.9.0`, prebuilt development compiler, no compiler rebuild.
- **Coordinator:** `01a2c24e-3b9e-7b69-bba3-7e92b75e48a5` (`/root/phase9-astra-t42`). Execution peer `archlinux` (`192ede2b6597f0d7eee809c74e3b194b`), Linux 7.3.7-arch1-1 x86-64, Python 3.14.10, Bun 1.4.5, GCC 16.2.1, GNU ar 2.47, Git 2.56.1, Valgrind 3.25.1.
- **H:** `/home/shulgin/grail/.work/gate4-459fe18e0/checkout` (static, read-only by protocol).
- **C:** `/home/shulgin/grail/.work/gate4-459fe18e0/checkout/.work/native/dde4b5ff7eea817d08f88a78/grail`.
- **R:** `/home/shulgin/grail/.work/p9-astra-t42` (paths below relative to R unless qualified). **B:** `R/_book_rendered`. `H:reference.md` means `H/docs/reference.md`; `B:` means a rendered chapter. Source line numbers are 1-based in `work/<task>/main.grl` unless a probe or document is named.

### Static checkout receipts

At each checkpoint, `audit/pin.py` checked `GIT_OPTIONAL_LOCKS=0 git -C "$H" rev-parse HEAD`, captured the untrimmed bytes of `GIT_OPTIONAL_LOCKS=0 git -C "$H" status --porcelain`, computed SHA-256 of C and validated the manifests. The same full HEAD above and the same expected compiler digest below were observed every time.

| Checkpoint | UTC | Status bytes | `lstat` entries | Added / modified / removed vs pre |
|---|---|---:|---:|---:|
| pre | 14:58:11.933299 | 0 | 13,633 | baseline |
| post | 15:03:57.615423 | 0 | 13,633 | 0 / 0 / 0 |
| close | 15:20:37.460952 | 0 | 13,633 | 0 / 0 / 0 |

```text
compiler SHA-256  0cb8e35d8cdb6b442cb3ba60b12dd19fa917dc4682197fb36df5985869a3c1ba
lstat SHA-256     269a29891c289a457747ee8484430c2e6d8cde0040784e46b020bd296190d00d
```

`audit/{pre,post,close}.{log,status,jsonl}` and the two `.changes` files retain the receipts. Sorted relative names include `.` and all hidden, ignored and untracked entries. `lstat` without symlink traversal records device, inode, mode, nlink, uid/gid, rdev, size, blocks, nanosecond mtime and ctime, and link text. Read-sensitive atime is intentionally excluded. The three serialized snapshots compare byte-for-byte; this is snapshot evidence plus transcript review, not a kernel-wide write blockade.

### Inputs and scope

I read `H/tests/design-completion/newcomer-p5/tasks.json` as coordinator. Each `tasks/<task>/TASK.md` contains only a heading with the supplied title, a blank line and the original brief. No grader, hints, history or implementation were provided. The three non-CLI work areas started empty. From the pinned fixture directory `T=H/tests/design-completion/newcomer-p5/clib`, I staged the header, ran `cc -O2 -c "$T/mini_crc.c" -o "$TMPDIR/mini_crc.o"`, then `ar rcs work/clib_cli/libmini_crc.a "$TMPDIR/mini_crc.o"`. Only the header and archive were in that work area. The grader's C source copy appeared only after the testers had finished, in `grading/clib_cli/`.

The complete allowlist was the 27 `B/*.md` chapters (zero remaining `{{example:`, `{{source:` or `{{perf:` markers) plus exactly `reference.md`, `style.md`, `ffi.md`, `contracts-guide.md`, `packages.md`, `defaults.md`, `design-rules.md` and `composition-tables.md` under `H/docs/`. Counts and markers checked before launch and again in `probes/docs/cite.py`. `audit/docs.paths` enumerates the files; `probes/docs/cited.txt` preserves numbered evidence. Compiler output naming implementation paths was not permission to follow them.

| Manifest | Coverage | SHA-256 of manifest |
|---|---:|---|
| `audit/input.sha256` | 6 | `7dfd20f3ae5edae6dffd8ff433111abee79fe1b38dcb66e2920639fe08f57cf1` |
| `audit/public.sha256` | 35 | `474d67a97c8ddb93dd9282e704d25aa0a3868c052b436fcdc4ef29255b5633ca` |
| `audit/handoff.sha256` | 6 | `487b0ed67c1f14214e42e823e20428f7fe223131bacb3350e94020bb3b302e82` |
| `audit/finals.sha256` | 4 | `0a59c3adb44b8ab205f95ef678477ba25b0bcd669be41479b63fd93ce217eea2` |
| `audit/probes.sha256` | 153 | `d80e9327fc658eb796671c8d7111b68c2d0317f444ec6177e6b709c7a0ae8d0f` |

`audit/input.sha256` and `audit/public.sha256` were created before launch; `audit/handoff.sha256` was frozen after all four finished, before any grading. `audit/coordinator.sha256` separately identifies the coordinator-only fixture description and official grader. The work directories still contain exactly six files:

```text
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  work/clib_cli/libmini_crc.a
544f8c370533de54a6bcb19cc33c5444ad33b953029ff86506bed4d3927c3b2e  work/clib_cli/main.grl
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  work/clib_cli/mini_crc.h
bc6574306f57631407fe4b6b53d96a80eae7f0e860b58fe8a44143e7249d848a  work/generic_btree/main.grl
6b73987186099e4b4f38a2a6366c6a5615ac51172a222070e909497be3ae23a2  work/http_server/main.grl
4aff493402f93a98f636ce94a95910bfc7fb2e0303c694812fb596ee03186dc2  work/zero_alloc_codec/main.grl
```

### Sessions and isolation audit

One concurrent `borg.batch` of four fresh direct `spawn_agent` calls, in the order below. All settings explicitly requested and returned: **`openai/gpt-6.3-astra`, `effort=max`, `speed=standard`**. Four completion events from blocking `wait_agent` calls; no polling, retries, helpers, substitutions, reconfiguration or coaching. All four sessions overlapped. No tester received another tester's brief or submission.

| Child | Exact session ID | State | Inspected messages | Tool calls | Remote shells |
|---|---|---|---:|---:|---:|
| `http_server` | `01a2c24f-5b2f-710d-b280-fbd737664d86` | completed | 34 | 16 | 16 |
| `generic_btree` | `01a2c24f-5b60-7e42-8ba9-2b45a9d3b4a4` | completed | 28 | 13 | 13 |
| `zero_alloc_codec` | `01a2c24f-5b6c-7a50-b5d1-99099634e563` | completed | 24 | 11 | 10 |
| `clib_cli` | `01a2c24f-5b78-741a-a7c0-55e310d61d9e` | completed | 16 | 7 | 7 |

After completion I called `borg.list_agents()` and `borg.inspect_agent(target=<session_id>, include_tools=True, limit=500)` on **each** child. I cross-checked configuration, ancestry and final text with the launch and completion receipts. Inspection previews shorten long calls, so I also resolved all 102 journal events for these four sessions only and audited the full tool arguments, including generated scripts. `audit/launch.json`, `team.json` (trial rows), `inspect-summary.json`, `*.inspect.json`, `*.calls.json`, `wait.json`, `verify.py` and `verify.log` are the audit trail under `audit/`.

All 46 shell invocations used the same private per-child export prefix and `borg.exec(..., host="archlinux", blocking=True)`, directly or through the HTTP child's wrapper. The 47th tool call was the codec child's goal-status correction. Plan/goal bookkeeping did not run a shell. No forbidden reads, local trial commands, cross-task access, outside consultation, edits to H, or model changes were found. This is a review of actual calls and artifacts, not a claim that a filesystem sandbox enforced the instructions. A transient peer send failure while exporting audit files after completion was resolved on the same host by chunking the transfer. No local fallback or change to a tester session occurred; full text was checked again after transfer.

### Reproduction conventions

All shell and trial file I/O, including staging, compiles, probes, grading and report generation, ran via `borg.exec(..., host="archlinux")`. Use the same rule for every command below. `audit/env.sh` preserves the coordinator prefix: set the first positional parameter to a fresh stage name and source it, e.g. `set -- review42; . /home/shulgin/grail/.work/p9-astra-t42/audit/env.sh` as the first shell setup. This exports `H`, `C`, `R`, `B`, `GRAIL_HOME="$H"`, `SDL_AUDIODRIVER=dummy`, `TMPDIR=TMP=TEMP="$R/tmp/<stage>"`, `GRAIL_CACHE_DIR="$R/tmp/<stage>/cache"`, `PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"` and `GIT_OPTIONAL_LOCKS=0`, then enters R. No system `/tmp` was used for trial work. All tester cache roots were `R/tmp/<task>/cache` and remained empty. Use copies for reruns that write evidence; the saved hashes describe this run.

## 2. Quality and official grade

| Submission | fmt rc | check rc | build rc | Warnings | Grade rc | Official | Deep |
|---|---:|---:|---:|---:|---:|---|---|
| `http_server` | 0 | 0 | 0 | 0 | 0 | PASS | PASS |
| `generic_btree` | 0 | 0 | 0 | 0 | 0 | PASS | PASS |
| `zero_alloc_codec` | 0 | 0 | 0 | 0 | 0 | PASS | PASS |
| `clib_cli` | 0 | 0 | 0 | 0 | 0 | PASS | PASS |

For each `n`, `audit/quality.py` ran the following with `cwd=R/work/$n`, stage `quality-$n`, preserving stdout, stderr, status and filesystem observations in `audit/$n.quality.json`:

```sh
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$TMPDIR/bin"
```

All fmt checks were silent. Each check printed `ok`; build stderr contained only Linking/Finished progress. Inotify watched the cache, work directory and relevant parents during each command, including transient creation/removal; no relevant event, residual cache entry or `target/` was found. Explicit `-o` avoids asking the compiler to create its default output directory.

`audit/grade.sh` used a fresh `grade-$n` stage and a separate byte-checked copy for each task. Official tool SHA-256: `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. Exact invocation:

```sh
bun "$H/tools/grade-newcomer-p5.mjs" --task "$n" --dir "$R/grading/$n" --compiler "$C"
```

```text
PASS [http_server]: port=42693, 4 routes + graceful exit 0 PASS
PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

The unmodified grader uses normal caching, rebuilds the C fixture and creates `target/` for the two stdout tasks **inside grading copies**. Those expected artifacts and isolated `tmp/grade-*/cache` writes were not made by the no-cache quality checks. Per-task `audit/*.grade.{log,rc}` record the result. The rebuilt archive matched the original. Neither the grader nor probe drivers wrote outputs to the handoff directories.

## 3. Independent deep probes

The grader checks substrings or trimmed output in several places. I instead reviewed the submitted implementations, drove the actual binaries and used independent oracles. Derived experiments live under `probes/`, not `work/`. The command below each task identifies the saved test driver; `run.log`, per-mode outputs and related files in that directory retain the evidence. A failed negative control means the **intentionally invalid** program was rejected, as required.

### HTTP server — PASS

`tasks/http_server/TASK.md` requirements 1–3 map to lines 103–106 (IPv4 loopback, port 0 and announcement), 8–35 (reply, dispatch and shutdown), 37–101 (deadline, framing, body drain and stream ownership), 107–112 (scoped concurrency and listener consumption). No serial request loop: a stream is moved into its own handler, which immediately defers close. Shutdown precedes `bye`, not scope destruction.

- `probes/http/run.py:4–38` uses a pipe before any request, a three-second readiness bound, exact `LISTEN <port>\n`, and kernel TCP state `0100007F:<port>` in LISTEN. It compares all response bytes through EOF, including reason, CRLF, decimal Content-Length, `Connection: close` and body. No stdout after the announcement, no stderr and exit 0 required.
- Lines 39–76: `GET /health` → `200 OK`/`ok`, echo (including zero length, raw bytes, UTF-8, nested segments and a request of exactly 65,536 bytes), eight wrong-method/path requests → `404 Not Found`/`not found`, split `POST /shutdown` → `200 OK`/`bye`. Bytewise fragmentation, half-close, incomplete head/body, invalid and overflowing lengths, 64 client resets and a 300,001-byte delayed body with `100 Continue` were exercised. An incomplete shutdown did not shut the server down.
- In **each** native mode: 1,024 requests in four 256-request batches, 32 workers with a partially sent request held open. At rest `(descriptors, sockets)` was `(6, 1)` initially and after every batch. During shutdown, 32 prior connections were kept incomplete; after `bye` the process was still alive, five new connects were refused and all 32 earlier echos completed in reverse order. Lines 77–91 add 12 shutdown and 36 health requests already in flight together, and a dev idle-client drain of 3.002 s (repeat 3.003 s). Both runs passed (`run.log`, `confirm.log`).
- `meter.py:3–27` wrapped a copy of the exact server body in a caller measuring `task::containment_stats().live_allocations`. Before/after: 0→0 for 0, 20, 500 and 2,000 echos plus shutdown. On the unmodified quality binary after 50 echos and shutdown, `http.fds` says `FILE DESCRIPTORS: 3 open (3 inherited) at exit.` This complements rather than replaces the linearity tests.

```sh
bash probes/http/replay.sh             # stage http-replay: first-draft replay and separate release build
python3 -Bu probes/http/run.py         # uses saved quality and http-replay binaries
(cd probes/http && python3 -Bu meter.py)
python3 -Bu probes/http/scope.py
```

### Generic B-tree — PASS

`tasks/generic_btree/TASK.md` requirements 1–4: degree 3, five stable entries maximum, true recursive nodes and bottom-up median promotion at lines 4–22, 48–77 and 110–121. `BTree<K: order::Ord, V>` and requested signatures at 92–126; lookup and traversal at 37–46, 79–89. Lines 25–35 use natural `<` and `==` on borrowed keys with no manual operator calls. Lines 136–163 insert `(i * 37 + 13) % 50` for every `i` in `0..50`, check all five old strings for keys 0, 10, 20, 30 and 40, all 50 final lookups, absence, count and exact in-order pairs. Lines 165–183 permute ten distinct owned strings by `(i * 7 + 3) % 10` and verify all lookups and traversal against an independently ordered list.

`probes/tree/run.sh` retains lines 1–127 and appends `driver.grl`. Lines 1–23 of the driver recursively assert every node's occupancy (root exception), arity, strict interval separation, full count and equal leaf depth. Lines 24–65 add empty/missing keys, 16,384 distinct even keys per permutation, all adjacent odd misses, all replacements with returned owned values, lengths, traversal and final lookup. Structural checks run during insertion and before/after replacement. Lines 66–110 add 2,048 padded UTF-8 string keys with string replacements, 0 and max `u64`, signed zero and two distinct NaN bit patterns across a split tree. Dev and release agreed:

```text
step=1 n=16384 height=8
step=16383 n=16384 height=7
step=6959 n=16384 height=7
strings and floats passed; live allocations 0 -> 0
```

### Zero-allocation codec — PASS

`tasks/zero_alloc_codec/TASK.md` requirements 1–4: lines 1–24 declare the numeric discriminants, exact payload shapes, typed errors and widths. Lines 27–57 implement the required `$no_alloc` encoder, checking the complete capacity before mutation. Lines 59–84 implement the required `$no_alloc` decoder, discriminant check at 64 before size-dependent access, big-endian reads at 68 and 75. Lines 86–121 use a stack `[64]u8`, check lengths, independent wire literals and equality for all three variants, plus empty, byte `99`, two-byte Data and a tiny output slice with payload-aware errors. No heap-backed scratch buffer.

- `probes/codec/driver.grl:1–17` checks every short input and output length per packet, byte-for-byte unchanged failed output, exact fit, +1 and +2 capacity, both surrounding canaries, offset sub-slices and returned counts. Lines 18 onward construct fields from individual bytes by arithmetic, not by using the codec's endian helpers as the oracle. All 256 discriminants, all 253 invalid values at lengths 1–12 (3,036 exact `BadKind` checks), every `u16` length, every tag, both booleans, high-bit, zero and max integers: **196,611 packets** per native mode. `run.log` shows both passes and the instrumented pass.
- `"$C" check --no-cache "$R/work/zero_alloc_codec/main.grl" --report effects` (`probes/codec/effects.log`) reports computed `alloc 0` for encode, decode, roundtrip, verify and main; the generic `check_error` is a template, not misreported here as a separately computed body. `effects:alloc:decode` reports zero offending paths. Encoder and decoder have no block, suspend or host effect. `panic 1` is examined in §4; it does not imply heap allocation.
- Dynamic cross-check: `gdb -nx -q -batch -x probes/codec/heap.gdb "$R/tmp/quality-zero_alloc_codec/bin"` watches the 23 linked `rt_alloc*`, `rt_grow*` and task-result allocation entry points listed in `zero_alloc_codec.heap`. **0 hits** on the exact submission and **0** on the extended dev driver (`deep.heap`). Same script against the allocating B-tree: **360 hits** (including 257 `rt_alloc_unzeroed`), not 360 distinct allocations. An initial two-symbol counter missed the positive control and was discarded. Likewise, libc heap statistics alone do not measure Grail's allocator.

```sh
bash probes/tree/run.sh
bash probes/codec/run.sh
python3 -B probes/exact.py generic_btree
python3 -B probes/exact.py zero_alloc_codec
```

`probes/*.exact`: for each stdout task, exact dev, release and `"$C" run --check main.grl` on a byte-identical copy all returned 0, stderr `b''`, stdout respectively `b'OK u64=50 str=10 sorted=true\n'` and `b'OK roundtrip=3 errors=4\n'`. Native Memcheck checks in `probes/*.vg` report no errors on the two exact dev programs and CLI header-file input. The checking interpreter is not used as an FFI oracle (`H:reference.md:1593–1598`).

### C-library CLI — PASS

`tasks/clib_cli/TASK.md` requirements 1–3: `$c MiniStats` and all three archive declarations at lines 4–15 match `mini_crc.h:7–20`. Lines 17–31 read byte-exact argument 1 and recoverable file bytes, call `mini_stats` with an out-record and `mini_fnv1a64` on the same live bytes, check signed status and print exactly one decimal line. CRC is obtained from the stats record. No separate call to `mini_crc32` is required of the CLI.

`bash probes/cli/run.sh` (stage `cli`) compiled both a C driver against the staged real archive and a separate test double **only in the probe directory**. `abi.c:5–6,25–31` checks `sizeof=24`, alignment 8, offsets 0,8,16,20,21,22, `mini_stats` null out → −1, empty input, known-vector CRC, FNV and stats. Lines 7–23 check a six-byte binary view including NULs, actual size, pointer identity, non-null alignment and initial zero fields in the Grail out-slot, then return high-bit unsigned field sentinels. An injected −37 produced `error: mini_stats failed (status -37)` on stderr, exit 1. This supplements rather than replaces testing the original archive.

`probes/cli/run.py:4–26` compared exact rc/stdout/stderr against independent Python sum/extrema, `zlib.crc32` and masked FNV-1a. 20 inputs in dev and 20 in release: empty, known digits, NUL/high bytes, every byte value, unusual and non-UTF-8 paths, extra arguments, boundaries around 256, 4096 and 65536, and a 16,847,216-byte all-255 file forcing a sum above 32 bits. No path, empty path, missing regular and invalid-UTF-8 paths, directory, non-directory component, permission denied and overlong filename each produced **exit 1, empty stdout, clear stderr**, no signal. Representative `probes/cli/run.log` values:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
bytes=16847216 sum=4296040080 min=255 max=255 crc=4247313002 fnv=1048122600393371253
```

### Negative controls

`python3 probes/negative.py` creates only derived files in `probes/negative/` and runs `"$C" check --no-cache <name>.grl` there. All ten deliberately invalid programs returned **1**. See `probes/negative.log` and the complete individual `.txt` files.

| Probe and location | Observed refusal |
|---|---|
| `no_listener_close:113`, `no_stream_close:57` | E6202 unconsumed linear owner at exit |
| `double_close:112` | E0006 moved listener |
| `stale_borrow:133` | E0008 overwriting while the lookup result is still live; cites borrow and later use |
| `heap:119` | E6221 `main -> rt_new -> rt_alloc_unzeroed` under `$no_alloc` |
| `panic:64` | E6221 `decode -> rt_abort` under added `$no_panic` |
| `ffi:23` | E0020 foreign call without `unsafe` |
| `abi:15`, `shared:15` | rejects non-C out-record and shared rather than mutable slot |
| `host:23` | E6221 unmediated host operation in added `$no_host` entry |

## 4. Counted Grail findings

The starting observation was the tester's `none` entry about decoding with `panic 1`. That output is reproducible. It does **not** show invalid network data panicking. More importantly the effect trace has **two sites**, not just the enum match. The exact `--report effects:panic:decode` trace reports one leaf, two sites, first at `main.grl:64`; `build --report checks` on the unmodified copy lists `original.grl:64:5 other` and `original.grl:81:13 other`. I varied one construct at a time rather than charging two failures for those two sites.

All snippets below use the isolated remote setup in §1, `cd "$R/probes/codec/guards"` and the exact C above. `guards.py`, `propagate.py`, `reduced.sh`, `diag.sh`, `guide.sh` one directory up retain generators and commands. The `.log` and `.build-checks` receipts preserve output. The three findings have separable fixes and independent controls.

### D1 · doc — the effects table contradicts the typed-enum rule

**Claim.** `H:reference.md:258–269` specifically says that local immutable values validated through `from_u8` and unwrapped with `??`, among other listed forms, can use exhaustive named arms without a guard. But `:1136` describes the defensive guard even for `from_uN`, and `:1157` says matching an integer-backed enum “needs its last named arm replaced with `_`” or an untyped enum. The latter is not generally necessary. The tester relied on line 1136. These two table entries are **one** documentation issue.

**Minimal counterexample**, `localstrict.grl:1–9`:

```grail
enum K: u8 { A = 1, B = 2 }
$no_panic $no_alloc fn choose(x: u8) -> u8 {
    k := K::from_u8(x) ?? return 9;
    match k {
        .A => 11,
        .B => 22,
    }
}
fn main() { assert(choose(1) == 11); assert(choose(2) == 22); assert(choose(3) == 9); }
```

```sh
"$C" check --no-cache --report effects:choose local.grl
"$C" check --no-cache --report checks localstrict.grl
"$C" build --no-cache localstrict.grl -o "$TMPDIR/localstrict"
"$TMPDIR/localstrict"
"$C" check --no-cache --report effects:panic:choose parameter.grl
"$C" check --no-cache --report checks parameterstrict.grl
```

**Observed.** The local form has `alloc 0 panic 0`, zero offending sites, accepts `$no_panic`, builds and runs with rc 0. A `K` parameter of unknown origin with the same two named arms has `panic 1`, a guard at `parameter.grl:3` and E6221 on adding the promise. Replacing the last arm with `_` passes (`wildcardstrict.grl`). In the real decoder a one-line variant, `checkedstrict.grl:64` using `Kind::from_u8(raw) ?? return CodecErr::BadKind(raw)`, passes `$no_panic` with all named arms, and the original verification prints its success line. See `guards.log` and the byte-identical `guards-confirm.log`.

**Disposition.** Document the local-validation exception in the effects table and point to the exact forms at 261–269. This is not a request to drop the defensive check on values of unknown origin. No charge for a separate compiler correctness bug.

### L1 · limitation — typed result propagation loses a no-panic proof

**Trigger.** Codec line 64 follows `B:enums-and-errors.md:177–186` (`x.ok_or(error)?`). Even without any integer-backed enum or any possibility of an unchecked input cast, `?` alone leaves an abort effect. See `H:reference.md:1120–1128,1136,1148,1157` for the effect boundary.

**Reduced test**, `plain-both-strict.grl:1–9`:

```grail
enum Miss { Empty }
$no_alloc fn read_byte(xs: &[u8]) -> Miss!u8 {
    if xs.len() == 0 { return Miss::Empty; }
    xs[0]
}
$no_panic $no_alloc fn parse(xs: &[u8]) -> Miss!u8 {
    k := read_byte(xs)?;
    k
}
```

The only substantive difference in `explicit-both-strict.grl:6–11` is replacing `k := read_byte(xs)?; k` with `match read_byte(xs) { Ok(v) => v, Err(e) => return e, }`. Both callers return `Miss!u8`; both test `b""` and `b"x"`. Neither calls a foreign function.

```sh
"$C" check --no-cache --report effects plain-both.grl
"$C" check --no-cache --report effects plain-both-strict.grl
"$C" check --no-cache --report effects explicit-both-strict.grl
python3 -B ../propagate.py
```

| Form | `read_byte` panic | `parse` panic | Added `$no_panic` | Both outcomes, native |
|---|---:|---:|---|---|
| `?` | 0 | 1 via `rt_abort` | rc 1, E6221 at 7:23 | rc 0 without the promise |
| Explicit `Ok` / `Err` | 0 | 0 | rc 0 | rc 0 with and without the promise |

`propagate.log` records each run; `reduced.log` also isolates `x.ok_or(Miss::Empty)?` at `option-strict.grl:3:30`. This is a practical limitation: idiomatic propagation of an already checked, nonpanicking callee requires a manual rewrite for the proof. It is not a violation of the submitted `$no_alloc` contract, nor is there evidence of failure on legal values. Count once, not again per spelling or for conservative treatment of the decoded enum. Consider preserving the no-panic property for typed result propagation when both arms are known, or specifying this restriction with the explicit-match alternative.

### P1 · poor-message — E6221 sends the user to a report the failing command cannot produce

**Trigger.** Add only `$no_panic` to the submitted decoder at line 59 (`originalstrict.grl`); the compiler points to 64:61. This is not a complaint that the promise is checked. The problem is the recovery instruction. `H:contracts-guide.md:22–37,160–164` describes the check listing, and `H:reference.md:1773` lists the build flag.

```sh
"$C" check --no-cache --report checks originalstrict.grl
"$C" build --no-cache --report checks originalstrict.grl -o "$TMPDIR/originalstrict"
"$C" build --no-cache --report checks original.grl -o "$TMPDIR/original"
```

```text
error[E6221]: `$no_panic` function `decode` can fail: it calls decode -> rt_abort
 = this function leaves a runtime check at this site; run `--report checks` to inspect it, prove it away, or remove `$no_panic`
  --> originalstrict.grl:64:61
   |
64 |     kind := Kind::from_u8(raw).ok_or(CodecErr::BadKind(raw))?;
   |                                                             ^
```

**Observed.** The first two commands return 1, repeat the advice and produce **no list**. The build after removing the promise returns 0 and prints a listing, but the two decoder sites are identified only as `other`. `check --report checks` on the accepted source prints just `ok`. `check --report effects:panic:decode` on that source locates a leaf and two sites, not a proof recipe. The message should distinguish the report-producing **build**, state the need for a checkable copy without the failing promise, or print the relevant residual checks on rejection.

**Independence control.** `bash ../guide.sh` from this directory repeats the unproductive advice when building `assert.grl:1:44` and `expect.grl:1:56` with `--report checks`. Neither uses `?` or a typed enum. These controls are not additional findings. Correcting D1 or changing `?` lowering would not correct the advice. Conversely improving the advice does not restore L1's proof. See `guide.log`, `guards/originalstrict.build-checks` and `guards/original.build-checks` under `probes/codec/`.

## 5. All handoff candidates and exclusions

These are the coordinator's decisions. The appendix preserves the original classifications without editing. Reproduction references are to §§3–4 unless specified. The numbered items follow each handoff's order, including decisions labelled `none`.

| Child · item | Evidence and adjudication |
|---|---|
| HTTP 1 · graceful API | `B:concurrency.md:464–486`, `B:standard-library.md:98–134`, `H:reference.md:1408–1415`; lines 29–32, 107–112. Post-bye refusals plus delayed completion confirm shutdown is not cancellation. **None.** |
| HTTP 2 · flush | `B:standard-library.md:434–436`, `H:reference.md:107`; line 106. Pipe read succeeded before contact on every launch. **None.** |
| HTTP 3 · byte formatting | `B:bytes-and-text.md:142–144,223–230`, `H:reference.md:214–220`; lines 8–14, 17–27. Raw high bytes and split delimiters reproduced. **None.** |
| HTTP 4 · early close | Reconstructed the first submitted draft from journal call 18 and formatted it with C. `probes/http/first.grl:54–57` routed on head completion. `python3 -B "$R/tmp/http_server/extra.py" "$R/tmp/http-replay/first"` reproduced `BrokenPipeError: [Errno 32] Broken pipe` at `extra.py:68`, rc 1; `-9` was harness cleanup. Same script with `tmp/quality-http_server/bin` rc 0; independent 300,001-byte case passed. Lines 66–100 now drain. **Fixed application error**, not a Grail bug. |
| HTTP 5 · regex | Journal call 8, Python line 1; see wrapper replay below. **None.** |
| HTTP 6–8 · bounds, protocol and accept policy | Lines 5–6, 14, 17–51, 55–100, 107–112; `B:standard-library.md:91–118,124–134,245–260`. `run.py`, `scope.py`, `meter.py` distinguish application choices from socket/cleanup guarantees. See below. **No Grail finding.** |
| Tree 1 · boxing | `B:records-and-vectors.md:41–44`, lines 14–17. Recursive child vectors compiled and split repeatedly; no box necessary. **None.** |
| Tree 2 · affine comparison | `B:generics.md:240–245`, `H:reference.md:674–678`; lines 25–35. Owned string keys worked without cloning on comparison or adding another bound. **None.** |
| Tree 3 · borrow and callback | `B:methods.md:49–55`, `B:closures.md:221–232`, `B:ownership.md:54–56`; lines 37–46,79–89,106–108,123–125. Stress and stale-borrow negative control passed. **None.** |
| Tree 4 · NaNs | `B:generics.md:246–248`, line 31. Reverse `<` resolves order equivalence after forward `<` is false. Two NaNs occupied one position after the finite keys; −0 replaced +0. **None.** |
| Tree 5 · regex | Journal call 6, Python line 1; see wrapper replay. **None.** |
| Codec 1 · panic trace | Lines 64–83. Reproduced the exact summary and separated the two sites. The initial explanation was incomplete. **D1, L1, P1 only**, no additional allocation or runtime finding. |
| Codec 2 · booleans and trailing bytes | Lines 53,59–84; the driver checked 0/1, noncanonical `0xfe` and longer slices. No rejection rule in `tasks/zero_alloc_codec/TASK.md`. **None.** |
| Codec 3 · goal spelling | Journal call 24 and correction 27. I separately confirmed the coordination API rejects `status='completed'` with `status must be active, paused, complete, blocked, or cleared` (`audit/goal-validation.log`). Not a Grail command. **None.** |
| CLI 1 · fallible reader | `B:host-io.md:26–37,61–73,119–138`, `H:reference.md:989–1006`; lines 17–19. The docs distinguish aborting and recoverable reads; all eight ordinary error cases returned 1. **None.** |
| CLI 2 · argv and ABI | `B:host-io.md:20–24`, `H:ffi.md:43–56,71–85,369–398,472–513`; lines 4–27. Raw filename and both real and test C calls passed. **None.** |
| CLI 3 · regex | Journal call 8, Python line 2; see wrapper replay. **None.** |
| CLI 4 · whole file / status | `mini_crc.h:16–20`, lines 19,22–27. Full-input memory use reproduced, real null status checked in C and forced status tested through the same Grail source. Application/API boundary, not a language limit. **None.** |

`python3 -B audit/verify.py` parsed the original tool wrappers again under remote Python. `audit/verify.log` records the invalid Python string escapes `\(` (HTTP and CLI) and `\.` (tree) at the cited calls. Original searches succeeded. Those warnings precede the remote Grail calls and do not belong to C. Normal formatter line wrapping is not a warning. Coordinator setup noise was also excluded: `hostname` was absent (`uname -n` succeeded), shell/Python quoting and pipeline issues were corrected, and the two invalid test-driver drafts got accurate type-conversion and missing-arm-braces guidance (`probes/codec/driver-typo.log`, `arm-typo.log`). No tester source was patched. Remote Pyright on `audit/` and `probes/` and clangd on `abi.c` finished without errors.

## 6. Submission-only observations (non-Grail)

- **HTTP resource policy.** Headers have a 65,536-byte cap and the request has a 3,000 ms total read deadline. The exact boundary worked; a 65,537-byte request, an invalid length and a truncated request closed without a final error page. An idle client timed out. These are bounded handling choices, not a missing required response for a tested valid route. No unbounded slow-client promise is in the brief.
- **HTTP protocol scope.** `scope.py:4–18` confirmed no percent decoding, omission of the query from echo, a response before a delayed chunked body, tolerance of a malformed header and one response on a connection containing two requests. No TLS or general chunked-request parser is implemented. These are not claims of full RFC support. I scored the named routes, fallback, framing, concurrency, drain and handle ownership in the brief, not unstated extensions. The corrected Content-Length case was separately replayed.
- **HTTP errors.** Lines 14,31,51 intentionally ignore write/shutdown/stream-close errors; line 112 propagates a listener-close error. Lines 107–111 end the accept loop on any error; there is no special retry of unrelated transient failures. This matches the documented direct pattern. Resets did not take down the listener. A process-local low-descriptor test (`scope.py:20` onward) survived five held clients and a normal shutdown; it did **not** establish recovery from every OS error. No descriptor leak was observed.
- **Tree.** Fixed minimum degree three, no deletion or persistence; none of those extras is required. **Codec.** Nonzero Ack bytes decode as true and a complete frame may be followed by extra bytes. The brief does not define canonical rejection or full-buffer consumption. **CLI.** The fixture consumes contiguous input, so this implementation reads the whole file. `probes/cli/memory.py` observed peak RSS 9,148 vs 17,520 KiB for empty vs 16,847,216-byte input (indicative, not an allocator count). No OOM behavior or multi-gigabyte guarantee is inferred. The header's null-out error is unreachable with a valid mutable slot; the mock tests the defensive branch without modifying the original library.

## 7. Conclusion and evidence boundary

The four submissions satisfy the stated task contracts on this pin under the tests above. The evidence supports **NOT CLEAN** because the newcomer standard is stricter than program correctness. Resolve the contradictory enum guidance, the typed propagation proof gap and the failed-build diagnostic separately. This trial changes no Grail compiler, library, docs or submission. It does not certify every possible input, scheduler interleaving, OS failure or target ABI.

`audit/probes.sha256` indexes the saved independent sources, variants and receipts. `audit/finals.sha256` indexes the four raw final texts. `audit/verify.log` records independent comparisons to the completion messages. To verify the report itself, run `sha256sum "$R/trial42-report.md"` on the same host and compare to the separately supplied digest.

## Appendix · Verbatim tester handoffs

Each outer four-backtick fence delimits one original final message, including its Markdown, line breaks and classifications. The task and session labels are editorial; the text inside is not. All four source byte sequences were checked against the rendered report.

### `http_server` · `01a2c24f-5b2f-710d-b280-fbd737664d86`

````markdown
## Handoff: implemented and verified

**Submission:** `/home/shulgin/grail/.work/p9-astra-t42/work/http_server/main.grl`

The submission is a standalone, formatted, 113-line Grail program. `main.grl` is the only file in the work directory. All test scripts and binaries are in the designated private temporary directory.

### Implementation

| Requirement | Implementation | Result |
|---|---|---|
| Ephemeral loopback listener | `ip::Ip::parse` and `socket::bind(&local, 0, false)` | Passed |
| Flushed `LISTEN <port>` | Unbuffered `println` | Passed |
| Concurrent connections | One scoped green task per accepted stream | Passed |
| `GET /health` | `200 OK`, body `ok` | Passed |
| `GET /echo/<msg>` | Byte-preserving echo with calculated content length | Passed |
| `POST /shutdown` | Listener shutdown, `200 OK`, body `bye`, drain handlers | Passed |
| Other routes | `404 Not Found`, body `not found` | Passed |
| Linear cleanup | Deferred stream close; listener close after scope completion | Passed |

The essential shutdown mechanism is in `main.grl:29–32,103–113`:

```grl
listener.shutdown().ignore();
return reply(stream, "200 OK", b"bye");
```

```grl
task_scope([&listener] |handlers| {
    while Ok(stream) := listener.accept(0) {
        handlers.spawn([move stream, &listener] || handle(stream, &listener));
    }
});
listener.close()?;
```

Each handler owns its stream and immediately registers `defer stream.close().ignore();` at line 51. Shutdown wakes the accept loop without cancelling the other handlers. The scope waits for those handlers before the listener is consumed.

The implementation also accommodates fragmented requests, delayed Content-Length bodies and `Expect: 100-continue`.

## Verification

All commands were executed remotely on `archlinux` with the exact supplied environment prefix, working-directory change and `ulimit -c 0`. The commands below are the literal portions following that prefix.

### Formatting and compilation

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/server"
```

Formatter output when initially formatting:

```text
formatted main.grl
```

Final compiler output:

```text
ok
     Linking /home/shulgin/grail/.work/p9-astra-t42/tmp/http_server/server
    Finished /home/shulgin/grail/.work/p9-astra-t42/tmp/http_server/server in 2.29s (1 compiled)
```

The final formatting check was silent. All commands exited successfully. **No Grail compiler errors or warnings were encountered, including on the first implementation.**

### Integration tests

I wrote three independent loopback test scripts in the private temporary directory and ran:

```sh
python3 -B "$TMPDIR/test.py" "$TMPDIR/server"
python3 -B "$TMPDIR/extra.py" "$TMPDIR/server"
python3 -B "$TMPDIR/edges.py" "$TMPDIR/server"
ls -A "$W"
```

Final output:

```text
LISTEN 38229
routes, framing, UTF-8, long echo: OK
bytewise request, short EOF and resets: OK
200 concurrent-batch echos past incomplete client: OK
shutdown refuses new connection, drains prior request: OK
exit 0, no extra output or stderr
LISTEN 33501
exit 0, no extra output or stderr
idle client closed after 3.00s
LISTEN 45875
delayed large body: OK
split shutdown body: OK
exit 0, no extra output or stderr
LISTEN 33387
100 Continue, empty headers, exact 64 KiB, oversize/incomplete requests: OK
8 shutdown + 24 health in flight: OK
exit 0, no extra output or stderr
main.grl
```

The tests compared complete HTTP response bytes, including status, CRLF framing, content length, connection header, body and eventual EOF. They exercised a 60,000-byte echo, 200 requests using 20 concurrent clients, and an incomplete request deliberately completed **after** the shutdown response. They also confirmed that new connections were refused during draining.

## Friction report

### 1. Finding the graceful-shutdown API — **none**

Initially, I needed to determine how to interrupt a blocking `accept(0)` without cancelling in-flight handlers. The documentation directly answered this.

Commands:

```sh
sed -n '1326,1474p' "$H/docs/reference.md"
sed -n '440,548p' "$B/concurrency.md"
sed -n '89,186p;425,440p' "$B/standard-library.md"
```

Relevant references:

- `docs/reference.md:1352–1445`: structured tasks, cancellation, socket signatures and linear close.
- `concurrency.md:464–486`: direct `serve_direct` example using `shutdown()`.
- `standard-library.md:114–134`: listener shutdown behavior and platform-dependent accept error.

The example was particularly useful and worked as documented. No polling flag, cancellation channel, FFI or undocumented workaround was necessary.

### 2. Determining how to flush stdout — **none**

I initially expected to need an explicit flush operation. `standard-library.md:433–436` specifies that `print` and `println` use unbuffered writes.

Relevant source: `main.grl:106`.

```grl
println(f"LISTEN {listener.port()}");
```

The integration tests launched the binary with stdout connected to a pipe and required the announcement to become readable before sending any request. This worked immediately. No documentation gap or runtime problem.

### 3. Byte-oriented parsing and formatting — **none**

I needed to establish whether request bytes could be parsed and emitted without converting them to validated text, particularly for echo payloads and Content-Length.

Commands included:

```sh
sed -n '135,212p' "$B/bytes-and-text.md"
sed -n '210,232p' "$B/bytes-and-text.md"
sed -n '206,228p' "$H/docs/reference.md"
sed -n '481,510p' "$H/docs/style.md"
```

The relevant distinction is between formatting into a `string` and formatting into a `[]u8` sink. The latter supports raw byte interpolation.

Relevant source: `main.grl:8–14`.

```grl
mut out := []u8();
out.write_fmt(
    f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\nConnection: close\r\n\r\n{body}"
);
```

This worked on the first check and preserved the tested UTF-8 and long echo bodies. The documentation was sufficient.

### 4. Premature connection close with a delayed POST body — **bug**

**Resolved. This was my initial implementation bug, not an observed Grail bug.**

My first implementation dispatched immediately after finding `\r\n\r\n`. That worked for all basic route and shutdown tests, but did not consume a request body arriving separately.

Reproduction command against the initial build:

```sh
python3 -B "$TMPDIR/extra.py" "$TMPDIR/server"
```

The test sent headers declaring a 200,000-byte body, waited briefly, then attempted two 100,000-byte writes.

Actual failure:

```text
LISTEN 37841
exit 0, no extra output or stderr
idle client closed after 3.00s
LISTEN 44223
remaining stdout/stderr: (b'', b'') status: -9
```

```text
Traceback (most recent call last):
  File "/home/shulgin/grail/.work/p9-astra-t42/tmp/http_server/extra.py", line 68, in <module>
    c.sendall(b'y'*100000)
    ~~~~~~~~~^^^^^^^^^^^^^
BrokenPipeError: [Errno 32] Broken pipe
```

The `-9` was the test harness deliberately terminating its still-running child during failure cleanup, not a Grail runtime abort.

I corrected the server to parse Content-Length case-insensitively, account for body bytes already received, and consume the remaining bytes through a bounded scratch buffer before routing. I also added support for `100 Continue`.

Relevant final source: `main.grl:66–100`.

Relevant documentation:

- `standard-library.md:89–119`: stream reads, writes and socket timeout semantics.
- `reference.md:214–220`: byte splitting and checked integer parsing.
- `standard-library.md:245–260`: monotonic clock and elapsed milliseconds.

After rebuilding, the same test passed:

```text
delayed large body: OK
split shutdown body: OK
exit 0, no extra output or stderr
```

### 5. Python command-wrapper escape warning — **none**

One documentation search used a non-raw Python string containing the regex escape `\(`. The surrounding command runtime produced:

```text
<borg-runtime>:1: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
```

The relevant shell search was:

```sh
rg -n '^#|find|split|starts_with|strip_prefix|index_of|bytes\(' "$B/bytes-and-text.md"
```

The remote search succeeded. I used raw Python command strings subsequently. This was my command-quoting mistake, unrelated to Grail or the submission.

### 6. Bounded request handling — **limitation**

The final implementation deliberately sets:

```grl
const MAX_HEAD: u64 = 65536;
const TIMEOUT_MS: u64 = 3000;
```

Relevant source: `main.grl:5–6,37–48,50–65`.

Headers exceeding 64 KiB, incomplete requests, invalid Content-Length values and requests exceeding the read deadline are closed without an HTTP error response. The deadline prevents an idle or slowly transmitting client from indefinitely holding shutdown open.

The exact 64 KiB boundary and idle-client timeout were tested successfully. This is a deliberate application-level limit, not a compiler limitation.

### 7. HTTP implementation scope — **limitation**

This is a task-specific HTTP/1.1 server rather than a complete general-purpose HTTP implementation.

- It handles one request per connection, as required by the close semantics.
- Echo retains the raw path bytes, excludes the query string and does not percent-decode.
- It handles Content-Length request bodies but does not implement chunked request decoding.
- It does not attempt comprehensive malformed-header validation, persistent connections or TLS.

Relevant source: `main.grl:17–35,66–100`.

None of these additional protocol features was explicitly requested. All specified routes and response framing passed the integration tests.

### 8. Error handling and verification limits — **limitation**

The accept loop terminates on an accept error, including the expected shutdown error. It does not classify and retry unrelated transient OS-level accept failures. This follows the documented direct-shutdown example.

Individual disconnected-client write and close errors are intentionally ignored because there is no further response to send on those connections. The listener's final close error is propagated.

Relevant source: `main.grl:14,31,51,107–112`.

I verified cleanup through Grail's linear-resource checking, repeated connections, disconnect/reset tests, concurrent shutdown tests and clean process exits. I did not perform independent descriptor-count or heap instrumentation, so I am not claiming a separately measured leak audit.

---

**Final status:** All requested functionality is implemented and tested. Formatting, warning-denying checking and native compilation pass. There are no unresolved Grail compilation errors, unexpected runtime aborts, or observed Grail toolchain defects. The work directory contains only `main.grl`.
````

### `generic_btree` · `01a2c24f-5b60-7e42-8ba9-2b45a9d3b4a4`

````markdown
## Handoff — complete

**Submission:** `/home/shulgin/grail/.work/p9-astra-t42/work/generic_btree/main.grl`

The work directory contains only `main.grl`. All experiments, test sources, binaries and captured output are in the designated private temp directory.

### Implementation

The 184-line standalone program implements a genuine generic B-tree, without delegating to a library map.

- **Minimum degree 3:** up to five entries and six children per node.
- **Insertion:** recursive descent with bottom-up splitting and median promotion, including root growth.
- **Replacement:** `mem::replace` returns the previous owned value without changing the tree's length.
- **Lookup:** returns `(&V)?` without cloning values.
- **Traversal:** `in_order` visits borrowed key-value pairs through an `FnMut(&K, &V)` callback.
- **Comparison:** natural `<` and `==` operators on generic keys, with only the requested `K: order::Ord` bound.

Both required instantiations and all requested assertions are present in `main()`.

### Verification

**All checks passed.** Both development and release executables exited 0 and produced exactly:

```text
OK u64=50 str=10 sorted=true
```

The output was compared byte-for-byte, including its terminating newline. Release stderr was empty.

The following are the exact verification commands, executed remotely with the supplied prefix and compiler:

```sh
"$C" fmt main.grl
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/main"
"$TMPDIR/main" > "$TMPDIR/out"
printf 'OK u64=50 str=10 sorted=true\n' > "$TMPDIR/expected"
diff -u "$TMPDIR/expected" "$TMPDIR/out"
```

```sh
"$C" build main.grl --no-cache --deny-warnings --release -o "$TMPDIR/main-release"
"$TMPDIR/main-release" > "$TMPDIR/release.out" 2> "$TMPDIR/release.err"
diff -u "$TMPDIR/expected" "$TMPDIR/release.out"
test ! -s "$TMPDIR/release.err"
ls -A "$W"
```

Compiler and formatter results:

```text
formatted main.grl
ok
```

`fmt --check` and both `diff` commands succeeded silently. The final development build reported:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t42/tmp/generic_btree/main
    Finished /home/shulgin/grail/.work/p9-astra-t42/tmp/generic_btree/main in 1.09s (1 compiled)
```

The release build completed all 16 codegen partitions and reported:

```text
    Finished main-release.s.ll in 0.24s (16 compiled)
     Linking /home/shulgin/grail/.work/p9-astra-t42/tmp/generic_btree/main-release
    Finished /home/shulgin/grail/.work/p9-astra-t42/tmp/generic_btree/main-release in 4.61s (1 compiled)
```

### Additional testing

I built a separate stress-test program from the submitted tree implementation in private temp:

```sh
"$C" check "$TMPDIR/stress.grl" --no-cache --deny-warnings
"$C" build "$TMPDIR/stress.grl" --no-cache --deny-warnings -o "$TMPDIR/stress"
"$TMPDIR/stress"
```

Actual output:

```text
ok
step=1 size=4096 height=7
step=4095 size=4096 height=6
step=827 size=4096 height=6
strings ok
floats ok
```

These tests covered:

- Three insertion permutations of 4,096 distinct integer keys each.
- Empty-tree traversal and missing-key lookup.
- Node occupancy, child counts and equal leaf depth.
- Overwriting every key, checking every old value, and confirming unchanged length and height.
- Complete sorted traversal and lookup verification.
- 1,000 owned string keys with owned string values and replacements.
- Floating-point keys including distinct NaN payloads and signed zero.

### Friction report

**No Grail compiler errors, warnings, runtime failures, or unresolved implementation issues occurred.** The first complete implementation passed type checking and native execution. I subsequently strengthened the numeric traversal assertions to check exact values as well as keys.

The following are all the points of friction or uncertainty I encountered.

| Primary category | Point | Resolution and references |
|---|---|---|
| **none** | I initially needed to establish whether recursive generic nodes required explicit boxing. | `$B/records-and-vectors.md:41–44` explicitly documents that child vectors provide sufficient indirection. Used `children: []Node<K, V>` directly in `main.grl:14–17`. |
| **none** | Generic keys are affine, so I needed to confirm whether natural comparisons would accidentally move owned strings or require an additional equality bound. | `$B/generics.md:240–248` and `$H/docs/reference.md:674–678` explicitly cover both issues. `main.grl:25–35` compiled directly with the requested bound, without manual operator calls. |
| **none** | Returning a borrowed value from recursive lookup and forwarding a mutable traversal callback required checking Grail's lifetime and closure conventions. | `$B/methods.md:51–55` and `$B/closures.md:221–232` provided the needed conventions. The signatures in `main.grl:37–46,79–89,106–108,123–125` worked without lifetime annotations or callback wrappers. |
| **none** | Floating-point equality differs from the total ordering supplied by `Ord`: NaN is unequal to itself. This could otherwise allow duplicate equivalent keys. | Followed `$B/generics.md:246–248`. The comparison at `main.grl:31` uses natural equality followed by reverse-order comparison when needed. The additional NaN and signed-zero tests passed. |
| **none** | My first documentation-search command used a non-raw Python string containing the regex escape `\.`. The runtime warned about the Python string spelling. This was my tooling mistake, not a Grail diagnostic. | The search succeeded. Subsequent regex-containing commands used raw Python strings. No submission changes were needed. |

The exact documentation-search command associated with the last point was:

```sh
cat "$B/generics.md"; rg -n 'order::|Ord|[Vv]ec|[Ll]ist|swap|replace|sort|insert|remove|\.pop|push|append' "$B/collections.md"
```

The runtime warning was:

```text
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
```

**Category summary:** no documentation defects, language limitations blocking the task, compiler bugs, or poor Grail diagnostics encountered.

The implementation has a fixed minimum degree of three and intentionally does not implement deletion or persistence; neither was requested. No requested functionality remains outstanding.
````

### `zero_alloc_codec` · `01a2c24f-5b6c-7a50-b5d1-99099634e563`

````markdown
## Handoff: complete and verified

Submitted **`/home/shulgin/grail/.work/p9-astra-t42/work/zero_alloc_codec/main.grl`**.

The work directory contains only `main.grl`. All binaries, test data, and additional experiments are in the designated private temp directory.

### Results

| Requirement | Result |
|---|---|
| Required enums and function signatures | Pass |
| Checked `Kind::from_u8` conversion | Pass |
| Big-endian encoding and decoding | Pass |
| Three round trips using a stack `[64]u8` buffer | Pass |
| Four specified error cases | Pass |
| Compiler-verified `$no_alloc` | Pass |
| Formatting and warning-free checking | Pass |
| Exact stdout, empty stderr, exit 0 | Pass |

Actual stdout:

```text
OK roundtrip=3 errors=4
```

### Implementation

- **`main.grl:1–24`** — Required enums, derived structural equality for verification, and frame-size constants.
- **`main.grl:27–57`** — Encoder checks capacity before writing anything, then uses `store_u32_be` and `store_u16_be`.
- **`main.grl:59–84`** — Decoder checks the discriminant before requiring the full header, ensuring that an unknown one-byte input returns `BadKind` rather than `TooShort`.
- **`main.grl:86–116`** — Allocation-free verification checks encoded lengths, exact wire bytes, decoded packet equality, and expected error payloads.
- **`main.grl:118–121`** — Prints the success line after verification completes.

The wire layout is:

| Variant | Bytes | Layout |
|---|---:|---|
| Ping | 5 | `01` + big-endian `u32` |
| Data | 8 | `02` + big-endian `u32` + big-endian `u16` + `u8` |
| Ack | 6 | `03` + big-endian `u32` + boolean byte |

### Commands and compiler output

All shell commands ran remotely on `archlinux` with the exact supplied prefix. The following are the command bodies after that prefix.

**Formatting and checking:**

```sh
"$C" fmt main.grl && "$C" check main.grl --no-cache --deny-warnings --report effects
"$C" fmt --check main.grl
"$C" check main.grl --no-cache --deny-warnings
```

Formatter output:

```text
formatted main.grl
```

The subsequent format check was silent and exited 0. The ordinary compiler check returned:

```text
ok
```

The effects report included these exact summaries:

```text
  main::encode: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 promises no_alloc
  main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::check_error: template promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via decode promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via rt_print_seq block-via rt_print_seq promises no_alloc
```

**Native build and exact-output test:**

```sh
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/codec"
"$TMPDIR/codec" >"$TMPDIR/stdout" 2>"$TMPDIR/stderr"
printf 'OK roundtrip=3 errors=4\n' >"$TMPDIR/expected"
cmp "$TMPDIR/expected" "$TMPDIR/stdout"
test ! -s "$TMPDIR/stderr"
cat "$TMPDIR/stdout"
```

Build output:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t42/tmp/zero_alloc_codec/codec
    Finished /home/shulgin/grail/.work/p9-astra-t42/tmp/zero_alloc_codec/codec in 0.36s (1 compiled)
```

All commands exited 0.

**Additional boundary testing:**

I created a separate `boundaries.grl` in private temp using the submitted implementation and an additional test entry point.

```sh
"$C" build "$TMPDIR/boundaries.grl" --no-cache --deny-warnings -o "$TMPDIR/boundaries"
"$TMPDIR/boundaries"
```

Output:

```text
     Linking /home/shulgin/grail/.work/p9-astra-t42/tmp/zero_alloc_codec/boundaries
    Finished /home/shulgin/grail/.work/p9-astra-t42/tmp/zero_alloc_codec/boundaries in 0.36s (1 compiled)
boundaries OK
```

This additionally exercised:

- All 253 invalid discriminants, both alone and in eight-byte input.
- Every truncated length of each packet variant.
- Every insufficient output capacity for each variant, checking that the destination remained unchanged.
- Exact-fit output slices and an untouched sentinel byte.
- Zero and maximum integer fields, high-bit values, and `Ack { ok: false }`.

### Friction report

**No Grail compiler errors, warnings, formatter failures, or runtime failures were encountered.** The first implementation passed checking and native execution without source-level corrections. No language workarounds were needed.

Every observation or mistake worth reporting follows, with one primary category each.

| Category | Point |
|---|---|
| **none** | The decoder's effects report says `panic 1 ... panic-via rt_abort` despite checked `Kind::from_u8` conversion. This initially warrants attention, but `$H/docs/reference.md:1136` explicitly documents the defensive invalid-discriminant guard emitted for exhaustive integer-backed enum matches, including values obtained through checked conversion. Relevant source: `main.grl:64–83`. This is expected behavior, not an allocation or observed malformed-input failure. |
| **none** | The brief specifies big-endian encoding but does not separately define boolean canonicalization or trailing-byte handling. I emit `0`/`1`, decode nonzero as true, and accept a sufficiently long input prefix. Relevant source: `main.grl:53,59–84`. These are explicit implementation choices; no specified case remains unresolved. |
| **none** | I made one unrelated bookkeeping mistake after verification: `borg.update_goal(status='completed')` returned `borg_sdk.BorgError: status must be active, paused, complete, blocked, or cleared`. I corrected the argument to `status='complete'`. This did not affect any Grail command, file, or test. |

No documentation defects, Grail bugs, poor diagnostics, or blocking language limitations were encountered.

### Public documentation used

The most useful references were:

- `$B/enums-and-errors.md:41–53,219–227,473–483` — numeric enum conversion, result matching, and borrowed enum payloads.
- `$B/bytes-and-text.md:239–253` — nonallocating byte slices and endian helpers.
- `$B/records-and-vectors.md:226–231,279–304` — stack arrays and slice coercions.
- `$H/docs/reference.md:106,190–204,762–780` — byte literals, endian operations, and derived equality.
- `$H/docs/reference.md:1111–1156` — effect reporting and `$no_alloc` guarantees.
- `$H/docs/reference.md:1769–1777` — compiler and formatter commands.
- `$H/docs/style.md:115–139,166–178,510–538` — early returns, typed failures, and exhaustive pattern matching.

**Final status: ready for evaluation.**
````

### `clib_cli` · `01a2c24f-5b78-741a-a7c0-55e310d61d9e`

````markdown
## Handoff — complete

Implemented and tested `main.grl` in `/home/shulgin/grail/.work/p9-astra-t42/work/clib_cli`.

The submission directory contains exactly:

```text
libmini_crc.a
main.grl
mini_crc.h
```

Both supplied files are untouched. All test fixtures, the test script and the executable are in the designated private temp directory.

### Approach

- Declared `MiniStats` using `$c struct`, matching the supplied header's field order and integer widths.
- Declared all three foreign functions against `libmini_crc.a`. Grail's `&[u8]` supplies the C pointer and `size_t` length together.
- Used `env::arg_bytes(1)` to preserve arbitrary Unix filename bytes and `fs::read` for recoverable binary file I/O.
- Called `mini_stats` with a mutable output record, checked its return status, and called `mini_fnv1a64`. The CRC comes from the populated record, avoiding a redundant checksum calculation.
- Used fallible `main` and `.context(...)` to report errors on stderr with exit status 1.

The central implementation is `main.grl:17–31`:

```grail
fn main() -> !() {
    path := env::arg_bytes(1).context("missing file path")?;
    data := fs::read(&path).context("cannot read file")?;

    // Both calls borrow the live buffer and its length. Only mini_stats writes to stats.
    mut stats: MiniStats;
    status := unsafe { mini_stats(&data, &mut stats) };
    if status != 0 {
        return error(f"mini_stats failed (status {status})");
    }
    fnv := unsafe { mini_fnv1a64(&data) };
    println(
        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    );
}
```

### Verification

All commands ran remotely on `archlinux` with the exact supplied prefix. The formatting, checking and build commands were:

```sh
"$C" fmt main.grl &&
"$C" fmt --check main.grl &&
"$C" check main.grl --no-cache --deny-warnings &&
"$C" build main.grl --no-cache --deny-warnings -o "$TMPDIR/main"
```

Compiler output:

```text
formatted main.grl
ok
     Linking /home/shulgin/grail/.work/p9-astra-t42/tmp/clib_cli/main
    Finished /home/shulgin/grail/.work/p9-astra-t42/tmp/clib_cli/main in 1.40s (1 compiled)
```

**Exit status 0. No compiler warnings or errors.** The first implementation compiled and linked successfully without corrective edits.

I ran the native executable through an independent Python verification script:

```sh
python3 -B "$TMPDIR/test_cli.py" "$TMPDIR/main"
```

The script checked exact stdout, stderr and process exit status, computing expected values independently using Python integer operations, `zlib.crc32` and FNV-1a's 64-bit offset basis and multiplication.

| Test | Result |
|---|---|
| Empty file | Pass |
| `123456789`, with an extra argument | Pass |
| Single `0xff` byte | Pass |
| Single NUL byte | Pass |
| High-bit bytes only | Pass |
| Binary data, filename containing spaces and UTF-8 | Pass |
| All 256 byte values, non-UTF-8 filename | Pass |
| 1,048,579-byte binary file | Pass |
| Missing argument | Pass |
| Empty path argument | Pass |
| Nonexistent file | Pass |
| Nonexistent non-UTF-8 filename | Pass |
| Directory instead of file | Pass |
| Path with a non-directory component | Pass |

Test script's final output:

```text
8 successes and 6 error cases passed
```

Representative exact successful output:

```text
bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
```

```text
bytes=9 sum=477 min=49 max=57 crc=3421780262 fnv=492395637191921148
```

```text
bytes=1048579 sum=133693727 min=0 max=255 crc=2450740437 fnv=14475081733232292342
```

Representative exact stderr output, each with empty stdout and exit status 1:

```text
error: missing file path
```

```text
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t42/tmp/clib_cli/missing: not found
```

```text
error: cannot read file: /home/shulgin/grail/.work/p9-astra-t42/tmp/clib_cli: is a directory
```

### Friction report

**No Grail compiler bugs, misleading compiler diagnostics, or blocking documentation gaps encountered.** The following is the complete list of decisions, incidental friction and limitations I encountered.

1. **Category: none — choosing the recoverable file reader.**  
   The rendered host-I/O chapter first demonstrates `host::read_file`, which would be unsuitable for the requested failure behavior. The same chapter explicitly warns that this API aborts and directs CLI authors to `fs::read`. I followed that guidance before implementing anything. No failed build or runtime workaround was necessary.
   
   - Source: `main.grl:18–19`.
   - Documentation: `$B/host-io.md:26–37,61–73,119–138`; `$H/docs/reference.md:989–1006`.

2. **Category: none — selecting the argument and FFI representations.**  
   I needed to establish whether to pass raw pointers and lengths manually, whether an uninitialized output record was valid, and whether `args` preserved arbitrary filenames. The documentation answered all three directly. The byte-view ABI even includes a `mini_crc32` example. The compiler accepted the documented forms without modification.
   
   - Source: `mini_crc.h:7–20`; `main.grl:4–15,18,22–27`.
   - Documentation: `$B/host-io.md:20–24`; `$H/docs/ffi.md:21–27,43–56,71–85,225–232,369–398,472–513`; `$B/ffi.md:33–52,397–404`.
   - No compiler diagnostic.

3. **Category: none — my Python command-string escaping mistake.**  
   While searching the permitted documentation, I put a regex containing `\(` inside a non-raw Python string in the command wrapper. The relevant remote shell command was:
   
   ```sh
   rg -n 'args\(|stderr|read_file|read_bytes|eprintln|^## ' "$H/docs/reference.md" "$H/docs/style.md" "$B/standard-library.md" | sed "s|$H/docs/||g; s|$B/||g"
   ```
   
   The wrapper emitted:
   
   ```text
   <borg-runtime>:2: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
   ```
   
   The search still succeeded with status 0. I used raw Python command strings subsequently. This was my wrapper mistake, not a Grail diagnostic or defect.

4. **Category: limitation — whole-file memory requirement and unexercised exceptional paths.**  
   The implementation loads the complete file into memory because the supplied checksum API operates on a contiguous buffer. Memory consumption therefore scales with file size. I tested through 1,048,579 bytes, not memory exhaustion or multi-gigabyte inputs. The supplied header documents `mini_stats` failure only for a null output pointer; the program passes a valid mutable record, so I could not naturally exercise that defensive status-error branch. These are implementation and verification boundaries, not observed failures.
   
   - Source: `mini_crc.h:16–20`; `main.grl:19,22–27`.
   - Documentation: `$B/host-io.md:65–73`; `$H/docs/ffi.md:225–232,472–513`.

The formatter's automatic wrapping of the long output expression was the only change after writing the source. It passed the subsequent formatting check. **No requested functionality remains unresolved.**
````
