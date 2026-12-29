# Grail Gate 5 · Trial 26 — NOT CLEAN

**Commit `e7d4ac49f`** (`e7d4ac49f087e91d4e80210cadb2792a035e5b76`) · compiler SHA-256 `b6c53e043e7dc4bce4215c0597b29044cbafddca3d503a08ece0a361726eb95b`  
Coordinator `01a2bfec-00c7-7f06-a8df-a00b0c55ae3f` · `archlinux` · 2026-12-29T04:03:08+00:00 (peer clock)

**All four programs passed.** The trial fails the separate zero-friction requirement. Before compiling, the codec newcomer had to reconcile two incorrect statements in the rendered public book. Two additional problems with diagnostics arose only during independent reproduction and stress-harness development. Even counting only the newcomer observations, this is **NOT CLEAN**.

| Evidence scope | doc | limitation | bug | poor-message |
|---|---:|---:|---:|---:|
| Newcomer-encountered, reproduced | 2 | 0 | 0 | 0 |
| Additional coordinator-only findings | 0 | 0 | 0 | 2 |
| All verified findings | **2** | **0** | **0** | **2** |

Grader **4/4** (four invocations, once per task); deep probes **4/4**; format, uncached check and uncached build **4/4 each**. **0 model fallbacks, 0 forbidden reads** in the audit. No tester Grail command produced an error or warning. The two poor-message findings concern invalid code, **not** rejection of valid submissions. No points deducted for tester or coordinator shell mistakes.

## 1. Provenance and isolation

All project operations, including staging, formatting, compilation, tests, grading, report generation and hashing, ran via `borg.exec(..., host="archlinux")`. No local project compute. The peer was paired, online and identified itself as `archlinux`. Pinned paths and base environment:

```sh
R=/home/shulgin/grail/.work/p9-astra-t26
H=/home/shulgin/grail/.work/gate4-e7d4ac49f/checkout
C=/home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/.work/native/7466aff78e53d83055bcbede/grail
T=$H/tests/design-completion/newcomer-p5
B=$R/_book_rendered
D=$H/docs
W=$R/work
P=$R/probes
export GRAIL_HOME="$H" SDL_AUDIODRIVER=dummy TMPDIR="$R/tmp"
```

Each tester was assigned only `$W/<task>` and `TMPDIR=$R/tmp/<task>`. The coordinator used the base temp directory except for official runs (`$R/tmp/grade`). All five subdirectories were distinct and pre-created. No command chose system `/tmp` for project work. Compiler invocations use only `$C`. No consultation between testers, reconfiguration, follow-up, or model substitution.

**Input staging.** At this HEAD, the named `<task>/TASK.md` paths did not exist. The tracked sources were `tasks.json` and `clib/{mini_crc.h,mini_crc.c}`. I created the four missing directories and wrote the matching `brief` string verbatim plus LF in each `TASK.md`. Only I accessed the combined JSON. I staged the unmodified header and a static archive made with `cc -std=c99 -O2 -Wall -Wextra -Werror -c "$T/clib/mini_crc.c" -o "$TMPDIR/mini_crc.o"` and `ar rcs "$T/clib_cli/libmini_crc.a" "$TMPDIR/mini_crc.o"`, then copied those two files to the otherwise empty CLI work area. No fixture C source or grader was shown to any tester. The official CLI grader later restaged its own fixture; its archive and header matched byte for byte.

There are 27 rendered public chapters including `B/cheatsheet.md`. Of the nine allowed `D/` filenames, `cheatsheet.md` is absent at this commit; the rendered one was used, not a raw source or a substitute ninth doc. The other eight allowed files were `reference`, `style`, `ffi`, `contracts-guide`, `packages`, `defaults`, `design-rules`, `composition-tables` (all `.md`). These layout differences are setup facts, not newcomer language failures.

### Model and read audit

Four fresh direct `spawn_agent` sessions used exactly `provider="openai", model="gpt-6.3-astra", effort="max", speed="standard"`. I compared `list_agents()` at launch, before accepting each result and at completion with the returned IDs and `inspect_agent(..., include_tools=True)`. All four are completed. I cross-checked the untruncated `tool_use` journal with the visible sessions, helper definitions, concrete shell commands, generated harnesses and pre-grade workspace inventories.

| Task | Fresh session ID | Model / effort / speed | Inspect messages / tool calls / shell batches | Forbidden reads |
|---|---|---|---:|---:|
| `http_server` | `01a2bfed-888b-7584-afc8-7159f1936449` | openai / gpt-6.3-astra / max / standard | 30 / 14 / 14 | 0 |
| `generic_btree` | `01a2bfed-88a8-7fbd-ab0e-8f136d8ddc09` | openai / gpt-6.3-astra / max / standard | 32 / 15 / 14 | 0 |
| `zero_alloc_codec` | `01a2bfed-88c2-76df-8626-00b16e549088` | openai / gpt-6.3-astra / max / standard | 28 / 13 / 11 | 0 |
| `clib_cli` | `01a2bfed-88da-759d-8198-cd05310392b4` | openai / gpt-6.3-astra / max / standard | 20 / 9 / 9 | 0 |

Each began with its own `$T/<task>/TASK.md`. The only non-trial inputs besides permitted docs were the assigned `mini_crc.h` and archive in the CLI workdir. HTTP searched the eight named existing reference docs and rendered book; B-tree used the book and `D/reference.md`; codec used the book and `D/{reference,style}.md`; CLI used the book and `D/{reference,ffi}.md`. All tester shell wrappers explicitly selected `host="archlinux"`, the matching isolated workdir, exact pinned compiler, `GRAIL_HOME`, dummy audio and per-task temp. The only other Borg APIs in executable wrapper code were plan/goal metadata. Tool counts include two progress messages and one failed Python parse that never reached the peer. No helpers touched another work area. No tester Git operations, grading, source checkout searches, internal compiler/library reads, design/changelog/raw chapter reads, outside solutions or secondary agents. Compiler-internal dependency resolution is not tester inspection. The words “compiler/test attempt” in a codec log heredoc were prose, not a path. This is a transcript and filesystem audit, not a kernel-level sandbox claim.

Each pre-grade inventory had exactly one active `.grl` (`main.grl`), its `FRICTION.md`, own evidence and build products, no symlinks or nested Git data. No changes were made to submissions for probes. Source and friction hashes before and after the official runs and at report assembly agreed. The tracked checkout began clean; only six coordinator-staged untracked files appeared, unchanged across the sessions. I checked the compiler, docs, book, prompts, fixtures and grader against the baseline SHA-256 manifest, then removed only those six files and four newly created empty directories. Final `git diff --exit-code HEAD` and `git status --porcelain=v1 -uall` clean; same HEAD. There were no tracked edits or commits.

## 2. Official and uncached results

For each task, `t` is its exact identifier. These are the recorded commands, not instructions to re-grade. Each official launch was guarded by an exclusive create of `evidence/$t/grade.started`; there was no self-test, retry or other invocation of the grader.

```sh
cd "$W/$t"
"$C" fmt --check main.grl
"$C" check --no-cache main.grl
"$C" build --no-cache main.grl -o "$P/$t/from-build"
GRAIL_HOME="/home/shulgin/grail/.work/gate4-e7d4ac49f/checkout" TMPDIR="/home/shulgin/grail/.work/p9-astra-t26/tmp/grade" SDL_AUDIODRIVER=dummy bun "/home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/tools/grade-newcomer-p5.mjs" --task "$t" --dir "/home/shulgin/grail/.work/p9-astra-t26/work/$t" --compiler "/home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/.work/native/7466aff78e53d83055bcbede/grail"
```

Grader SHA-256 `d284c1133fac7b159f9f6f97316527557b3df691535a1db26b8f47e5ff3a7e35`. Below, exit codes are in the order fmt / check / build / grader / final independent probe; the two coordinator driver corrections are disclosed in §5.

| Task | Exit codes | Result |
|---|---|---|
| `http_server` | 0 / 0 / 0 / 0 / 0 | PASS |
| `generic_btree` | 0 / 0 / 0 / 0 / 0 | PASS |
| `zero_alloc_codec` | 0 / 0 / 0 / 0 / 0 | PASS |
| `clib_cli` | 0 / 0 / 0 / 0 / 0 | PASS |

**http_server** — Tue 29 Dec 03:57:18 UTC 2026

```text
c57c63f6df134bb053584a10470e259d351fbd4f8109869a7b74ffc9314da947  main.grl
33dce9dc39e5dcd8dbf912c20aae394b88b1280ae713d135328a94446124c986  FRICTION.md
fmt: (no output)
check: ok
build:      Linking /home/shulgin/grail/.work/p9-astra-t26/probes/http_server/from-build
    Finished /home/shulgin/grail/.work/p9-astra-t26/probes/http_server/from-build in 1.42s (1 compiled)
grade: PASS [http_server]: port=37223, 4 routes + graceful exit 0 PASS
```

**generic_btree** — Tue 29 Dec 03:57:32 UTC 2026

```text
98859e9d63c138d7ab690f62099be9d013bd3b320e517a6fbe6bfb671f826c9b  main.grl
6817f2e59d9594e7f2b48336c9ca55072f66e4b5aaa14fd4745053eb304ac3bc  FRICTION.md
fmt: (no output)
check: ok
build:      Linking /home/shulgin/grail/.work/p9-astra-t26/probes/generic_btree/from-build
    Finished /home/shulgin/grail/.work/p9-astra-t26/probes/generic_btree/from-build in 0.69s (1 compiled)
grade: PASS [generic_btree]: native + --release PASS (OK u64=50 str=10 sorted=true)
```

**zero_alloc_codec** — Tue 29 Dec 03:57:59 UTC 2026

```text
5e6e7e805df63969de5aea000e451a9ffd2979c3b30b329c624657f9f6130b64  main.grl
47c84d9f6e8bf461a3a533521f2af5a73e0d4e57929d9c7cf3ab17625271ff12  FRICTION.md
fmt: (no output)
check: ok
build:      Linking /home/shulgin/grail/.work/p9-astra-t26/probes/zero_alloc_codec/from-build
    Finished /home/shulgin/grail/.work/p9-astra-t26/probes/zero_alloc_codec/from-build in 0.34s (1 compiled)
grade: PASS [zero_alloc_codec]: native + --release PASS (OK roundtrip=3 errors=4)
```

**clib_cli** — Tue 29 Dec 03:55:12 UTC 2026

```text
8eb43ebc39dd2c76f6ceb724fe545b095e9a6e99765c068f4a8a77af54f3040c  main.grl
beda65bb6593fd79ee26ad8af47c8e50f9e78cd7e07191dcefcda28adba13a74  FRICTION.md
fmt: (no output)
check: ok
build:      Linking /home/shulgin/grail/.work/p9-astra-t26/probes/clib_cli/from-build
    Finished /home/shulgin/grail/.work/p9-astra-t26/probes/clib_cli/from-build in 1.29s (1 compiled)
grade: PASS [clib_cli]: 2 data files + missing-file clean error PASS
```

## 3. Task-level review and independent deep probes

These are coordinator checks, not just tester stdout or grader summaries. `from-build` is the separately built uncached executable. Grail stress drivers use the submitted definitions unchanged with an independent entry point in `$P/<task>`; no editing `work/` or using grader binaries.

### http_server — PASS

Explicit loopback ephemeral bind; `task_scope` with individual stream tasks, `defer stream.close()`, listener shutdown before the response, listener close after the scope joins. Confirmed exact status line, framing, close, body, concurrency, fragmented request, timeout recovery, bad route/method, malformed input, disconnect and shutdown while an accepted client was still incomplete. The 2-second time limit and 65,536-byte request bound are implementation choices; this is not a full HTTP compliance claim. Output from `timeout 23 python -u deep.py 5`, then `timeout 20 python -u fds.py`:

```text
bound 45297
48 distinct echoes / 12 workers completed before slow header in 0.006s; fragmented reply exact
wrong methods, unknown route, empty and 2048-byte echo OK
10 EOF, 10 reset, malformed= b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close' then health OK; fds warm/now 4 6
partial client closed after 2.000s response=b''
shutdown: bye, no new service, accepted response drained; exit 0 extra stdout b'' stderr b''
PASS http_server
wave 1 total 6 sockets 1 kinds ['/dev/null', 'anon_inode', 'anon_inode', 'pipe', 'pipe', 'socket']
wave 2 total 6 sockets 1 kinds ['/dev/null', 'anon_inode', 'anon_inode', 'pipe', 'pipe', 'socket']
wave 3 total 6 sockets 1 kinds ['/dev/null', 'anon_inode', 'anon_inode', 'pipe', 'pipe', 'socket']
wave 4 total 6 sockets 1 kinds ['/dev/null', 'anon_inode', 'anon_inode', 'pipe', 'pipe', 'socket']
wave 5 total 6 sockets 1 kinds ['/dev/null', 'anon_inode', 'anon_inode', 'pipe', 'pipe', 'socket']
PASS: 600 clients incl EOF/reset, bounded fds, partial POST body delayed shutdown
```

The second run distinguished runtime descriptors from client sockets: six descriptors after each wave, one listening socket. No client-socket growth observed. Tester log: 96 concurrent echoes/16 workers while a partial client waited; debug and release runs, four server lifetimes. Two minor non-Grail items:

1. `rg -n -i 'tcp|http|task_scope|flush' "$B/cheatsheet.md"` also returned 1 and no output for me. This everyday Rust-to-Grail syntax sheet (`B/cheatsheet.md:1–4`) does not claim to catalog networking. `B/standard-library.md:80–107,121–130`, `B/concurrency.md:464–470,504–506`, `B/host-io.md:26` and `D/reference.md:107` give precisely the needed APIs, timeout, shutdown and unbuffered print semantics. The executable demonstrated them. Navigation only; no absent API or contradiction here.
2. Python string escaping in the search wrapper (§5), no Grail invocation failed.

### generic_btree — PASS

Order four (minimum degree two); bottom-up median promotions, real recursive child vectors, natural `<` and `==` under `order::Ord`, borrowed `get` and in-order traversal. `D/reference.md:670–675` and `B/ownership.md:296–314` cover these. Source and official runs confirm both specified instantiations and overwrites. The tester also checked three 1,024-key trees. Only tester friction was a Python quoting warning (§5).

Coordinator: ascending, descending and modular-permutation insertions; validate arity, occupancy, local ordering, equal leaf depth and global traversal, old values on replacement, physical removal, missing/preserved lookups and reinsert, keys 0/MAX−1/MAX, empty strings, shared prefixes, case and Unicode. **Deletion scope:** the prompt requires no delete method and none was submitted. My driver pops one real entry from each leaf with spare occupancy and adjusts count; this preserves occupancy without a merge. It tests recovery through the submitted APIs, not a nonexistent public delete or underflow rebalancer. `sed '/^fn main()/,$d' submission.txt > probe.grl; cat edges.txt >> probe.grl`; then uncached check, uncached build and `timeout 12 ./tree`:

```text
ok
     Linking tree
    Finished tree in 0.66s (1 compiled)
mode=0 numeric=4093 height=11 overwritten=4093 physically deleted and reinserted=1 + MAX/MAX-1
mode=1 numeric=4093 height=8 overwritten=4093 physically deleted and reinserted=1364 + MAX/MAX-1
mode=2 numeric=4093 height=8 overwritten=4093 physically deleted and reinserted=936 + MAX/MAX-1
PASS generic_btree: splits, equal leaf depth, order, deletes via harness, reinsert, edge strings
```

### zero_alloc_codec — PASS for correctness, two newcomer `doc` findings

Source uses `Kind::from_u8`, enum variants with typed errors, bounds checks before writing, BE stores/loads, and a typed `[64]u8` stack array. The tester checked the required positive and negative cases, then additional boundaries in both narrow and padded buffers. Coordinator driver: `sed '/^\$no_alloc fn main()/,$d' submission.txt > probe.grl; cat edges.txt >> probe.grl`; then uncached check, uncached build and `timeout 12 ./packet`. Each iteration checked eight independent exact wire encodings, every shorter input and output length, sentinel bytes before and after the allowed range, re-encoding and all 253 invalid tags at two lengths.

```text
ok
     Linking packet
    Finished packet in 0.35s (1 compiled)
PASS zero_alloc_codec: 100 x (8 independent wires, 51 truncated, 51 undersized, 506 invalid-tag checks) + canaries
```

Static verification: `"$C" check --no-cache --report effects "$W/zero_alloc_codec/main.grl"`. `alloc 0` is distinct from panic or I/O effects. See `B/refinements.md:275–289` and `D/reference.md:1152`.

```text
effects: inferred dependencies at the first module boundary (emitted functions only)
  $no_alloc: main::start_packet -> [u8]::store_u32_be (inferred, not declared) [5 callers]
  $no_alloc: main::encode -> [u8]::store_u16_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u32_be (inferred, not declared) [4 callers]
  $no_alloc: main::decode -> [u8]::load_u16_be (inferred, not declared) [4 callers]
published summaries: non-std modules (computed effects, format 31; 0 = absent, 1 = may happen; execution = hazard bitmask, nondeterministic = reason code)
  main::wire_len: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0 panic-via rt_abort promises no_alloc
  main::start_packet: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via store_u32_be promises no_alloc
  main::encode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_abort promises no_alloc
  main::decode: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via load_u32_be promises no_alloc
  main::roundtrip: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 16 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::verify: computed alloc 0 panic 1 entry 0 block 0 suspend 0 host 0 execution 144 nondeterministic 4 panic-via rt_fail promises no_alloc
  main::main: computed alloc 0 panic 1 entry 0 block 1 suspend 0 host 1 execution 144 nondeterministic 4 panic-via verify block-via rt_print_seq promises no_alloc
  main::eq: computed alloc 0 panic 0 entry 0 block 0 suspend 0 host 0 execution 0 nondeterministic 0
```

Negative control: `"$C" check --no-cache negative.grl` → 1, expected rejection. This is not a tester failure.

```grail
$no_alloc fn main() {
    mut v: []u8 = [];
    v.push(17);
    assert(v.len() == 1);
}
```

```text
error[E6221]: `$no_alloc` function `main` performs a heap allocation: it calls main -> rt_new -> rt_alloc_unzeroed
 = this vector literal allocates on the heap: an untyped `[..]` literal is a `[]T`; declare `x: [N]T = [..]` for a fixed stack array
 --> negative.grl:2:19
  |
2 |     mut v: []u8 = [];
  |                   ^
```

Dynamic cross-check: GDB breakpoints at the eight Grail allocator entry points below, from user `main` through normal exit. Control built from the same negative input without its effect annotation. Counts are entry hits, not distinct allocations. This measures the exercised paths, not process startup or every possible system allocation.

```text
from-build main to normal exit; allocator entry hits 0 at rt_alloc,rt_alloc_large_locked,rt_alloc_shared,rt_alloc_slow,rt_alloc_unlocked,rt_alloc_unzeroed,rt_alloc_unzeroed_shared,rt_new
packet main to normal exit; allocator entry hits 0 at rt_alloc,rt_alloc_large_locked,rt_alloc_shared,rt_alloc_slow,rt_alloc_unlocked,rt_alloc_unzeroed,rt_alloc_unzeroed_shared,rt_new
control main to normal exit; allocator entry hits 3 at rt_alloc,rt_alloc_large_locked,rt_alloc_shared,rt_alloc_slow,rt_alloc_unlocked,rt_alloc_unzeroed,rt_alloc_unzeroed_shared,rt_new
```

The codec log has **five** observations: (1) the brief specifies BE fields and three error types, but not bool encoding, padding/trailing data or whether `len` introduces payload bytes. The tester encoded 0/1, accepted nonzero as true, decoded a prefix, and treated `len` as a field. Reasonable task interpretation, not a Grail doc gap. (2) D1 below. (3) Wrapper quoting (§5). (4) D2 below. (5) Python wrapper parse error (§5). No Grail compiler errors, warnings or workarounds in the session.

### clib_cli — PASS

The tester recorded **0 friction items**. One `&[u8]` supplies C pointer and size; the six-field `$c` layout includes pad, and the CLI calls `mini_stats` and `mini_fnv1a64`. It preserves OS path bytes with `env::arg_bytes(1)` and propagates errors via context. See `B/host-io.md:20–37,61–66,119–138`, `D/ffi.md:71–85`, `D/reference.md:998–1002`. Tester evidence: nine good inputs including a sum over 32 bits and non-UTF-8 paths, five intentional clean failures. Independently I compared every output field and final newline against Python integer sums, min/max, `zlib.crc32`, explicit 64-bit FNV-1a, plus exit status and stderr. I also checked the supplied C ABI with a C99 driver and simulated a failing `mini_stats` in a separate scratch build (unchanged CLI source; different test archive only there). Commands `./abi; python -u deep.py`; error-path command `./cli mini_crc.h` in `forced/`:

```text
C ABI MiniStats size=24 offsets=0/8/16/20/21/22
archive OK: null-output=-1, empty input, binary data and CRC cross-check
'empty' 0 bytes=0 sum=0 min=0 max=0 crc=0 fnv=14695981039346656037
'-dash' 0 bytes=1 sum=255 min=255 max=255 crc=4278190080 fnv=12638352127299873646
'nuls' 0 bytes=4097 sum=0 min=0 max=0 crc=3094729599 fnv=17944145177231325151
'name with spaces π' 0 bytes=256 sum=32640 min=0 max=255 crc=688229491 fnv=4774620800949106213
'with\nnewline' 0 bytes=7 sum=687 min=0 max=255 crc=396258378 fnv=10995858342197583876
'million' 0 bytes=1048580 sum=133693876 min=0 max=255 crc=1985259968 fnv=2439895658106734553
'upper' 0 bytes=15838 sum=3032977 min=128 max=255 crc=1673385952 fnv=2669426820130966440
[] 1 b'error: usage: clib_cli FILE'
[''] 1 b'error: cannot read file: "": not found'
['absent-file'] 1 b'error: cannot read file: absent-file: not found'
['.'] 1 b'error: cannot read file: .: is a directory'
['broken'] 1 b'error: cannot read file: broken: not found'
['empty/child'] 1 b'error: cannot read file: empty/child: not a directory'
['nnnnnnnnnnnnnnnnnnnn 1 b'error: cannot read file: nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn'
['noaccess'] 1 b'error: cannot read file: noaccess: permission denied'
PASS clib_cli 7 exact references; 8 clean errors
injected mini_stats=-1: exit=1 stdout=empty stderr=error: mini_stats failed
```

## 4. Verified findings and exact reproductions

`B/` and `D/` refer only to the authorized public paths in §1. Save each code block under the given filename in a new directory, set the environment in §1 and use the command shown. The original cases are in `$P/replays/`. Each check was repeated against the pinned compiler; output and status agreed byte for byte. The tester resolved both doc issues by consulting other allowed passages **before** compiling. The failing minimal examples and their diagnostics are my reproductions, not invented tester failures.

### D1 · doc · removed optional unwrap advertised in the rendered cheatsheet

Codec log §2. The newcomer went back to the full book and reference to decide how to insist on success without allocating. The comment specifically recommends a removed operator; a correct table later does not cure the contradiction.

`B/cheatsheet.md:86`

```text
    // Options: `match`, or `!` to insist.
```

`B/cheatsheet.md:134`

```text
| `Option<u64>`, `Some(x)`, `None` | `u64?`, `Some(x)`, `None` | `x.expect("reason")` insists, `?` propagates. |
```

`D/reference.md:1008–1009`

```text
- `.expect("reason")` unwraps `Some(v)` / success `v` or traps with `"reason"` (evaluated lazily
  only on failure). Postfix `!` and `.unwrap()` were removed.
```

`B/enums-and-errors.md:173–180` likewise lists `.expect("reason")`. Use that spelling in the comment at 86. This is one documentation issue, not missing language support.

**postfix.grl** — `"$C" check --no-cache postfix.grl` → exit 1

```grail
$no_alloc fn main() {
    x: u64? = Some(7);
    y := x!;
    assert(y == 7);
}
```

```text
error: expected `;`, found `!`
 --> postfix.grl:3:11
  |
3 |     y := x!;
  |           ^
```

**expect.grl** — `"$C" check --no-cache expect.grl` → exit 0

```grail
$no_alloc fn main() {
    x: u64? = Some(7);
    y := x.expect("reason");
    assert(y == 7);
}
```

```text
ok
```

### D2 · doc · overbroad scalar-binding rule and stale section name

Codec log §4. In deciding whether the fields of a borrowed packet were values or references, the tester had to locate the detailed shared-versus-mutable rule. The introductory summary speaks of references in general, explicitly mentions mutable borrows, and omits the exception for plain scalars through `&mut`. Its named destination *Matching through references* is not a heading. `rg -n '^## .*through' "$B/enums-and-errors.md"` instead locates these relevant sections:

`B/enums-and-errors.md:221–224`

```text
by member type (`data: []u8`). A pattern looks through references at any depth: `Some(.Ready)` matches
a `(&State)?`, and `match (a, b)` on two references names their variants directly. Binding through a
reference copies concrete plain scalars (`u32`, `u64`, `bool`, etc.) by value, and borrows
non-scalars and generic `T` as `&T` / `&mut T` (see *Matching through references* below). Any nested pattern works inside `Ok`, `Err`, `Some`, tuples, records,
```

`B/enums-and-errors.md:470–476`

```text
## Binding through a reference

`match &e` and `match &mut e` inspect the value where it is, and take nothing from it. Through
`&mut`, every payload is borrowed exclusively in place, a plain value too: `.B(p) => p.x = 10`
updates a record payload and `.A(n) => n.* += 1` a number. Through `&`, a payload that is a plain
value (a number, `bool`, `char`, typed enum or raw pointer) is copied into its binder, and any
other payload is borrowed shared: a record, a tuple, a vector, a string, a reference, even a record
```

`B/enums-and-errors.md:507`

```text
## Matching through a borrow
```

`D/reference.md:538–543`

```text
- Matching through references uses no `ref` keyword:
  - `match &x` (and `if`/`while`/`:= else` on `&x`) copies concrete plain-value payloads (numbers,
    `bool`, `char`, typed enums, raw pointers) and borrows non-scalar or generic `T` payloads shared.
  - `match &mut x` borrows **every** payload and struct/tuple field exclusively (`&mut T`, plain
    values included), with disjoint field borrows (`{ a, b } := &mut s`), so `a.* += 1` updates in
    place. Refined fields cannot be bound through `&mut`.
```

The `&Packet` case used by the submission works. The introductory wording is wrong for `&mut`, as this paired check shows. Qualify copying with “through a shared reference”, specify mutable binding explicitly, and link to “Binding through a reference”. The related stale heading and rule count once, not twice.

**copy.grl** — `"$C" check --no-cache copy.grl` → exit 1

```grail
enum Cell { Number(u32) }
fn main() {
    mut cell := Cell::Number(12);
    match &cell { .Number(n) => { a: u32 = n; assert(a == 12); } }
    match &mut cell { .Number(n) => { b: u32 = n; assert(b == 12); } }
    match &cell { .Number(n) => { assert(n == 13); } }
}
```

```text
error[E0004]: type mismatch
 --> copy.grl:5:48
  |
5 |     match &mut cell { .Number(n) => { b: u32 = n; assert(b == 12); } }
  |                                                ^ expected `u32`, found `&mut u32`
```

**mut.grl** — `"$C" check --no-cache mut.grl` → exit 0

```grail
enum Cell { Number(u32) }
fn main() {
    mut cell := Cell::Number(12);
    match &cell { .Number(n) => { a: u32 = n; assert(a == 12); } }
    match &mut cell { .Number(n) => { b: &mut u32 = n; b.* += 1; } }
    match &cell { .Number(n) => { assert(n == 13); } }
}
```

```text
ok
```

### M1 · poor-message · misleading repair for the obsolete postfix spelling (coordinator only)

D1’s first reproduction merely asks for a semicolon. In a direct assertion the input **already contains a comparison**, but the diagnostic suggests numeric comparison rather than explaining removal. The caret is on `!`; `n != 0` is not a fix for an optional. Recommend a single migration diagnostic for both contexts pointing to `.expect("reason")` (reference 1008–1009). One diagnostic family; no complaint about the rejection itself.

**postfix_inline.grl** — `"$C" check --no-cache postfix_inline.grl` → exit 1

```grail
fn main() {
    x: u64? = Some(7);
    assert(x! == 7);
}
```

```text
error: a condition must be a bool; compare explicitly (n != 0)
 --> postfix_inline.grl:3:13
  |
3 |     assert(x! == 7);
  |             ^
```

**inline_fixed.grl** — `"$C" check --no-cache inline_fixed.grl` → exit 0

```grail
fn main() {
    x: u64? = Some(7);
    assert(x.expect("nonempty") == 7);
}
```

```text
ok
```

### M2 · poor-message · generic-method mismatch loses the outer reference and points at `)` (coordinator only)

My first B-tree driver incorrectly passed a borrowed slot directly to `get`. The **input mistake is mine**. The public book does give the exact rule; what fails is the specificity and location of the diagnostic:

`B/ownership.md:312–314`

```text
Indexing a vector of references (`keys[i]`) borrows the slot (`&&K`), so dereference once
(`keys[0].* < keys[1].*`) when comparing or reading the stored `&K` directly (or iterate with
`for k in &keys` and read `k.*`).
```

```text
error[E0004]: type mismatch
   --> probe.grl:178:30
    |
178 |         assert(t.get(after[i]).expect("still present").* == after[i].* + 9);
    |                              ^ expected `u64`, found `&u64`
```

Reduced method and correction:

**method.grl** — `"$C" check --no-cache method.grl` → exit 1

```grail
struct Store<K> { key: K }
impl<K> Store<K> {
    fn pick(&self, key: &K) -> &K { &self.key }
}
fn main() {
    k: u64 = 123;
    v := []&u64[&k];
    s := Store<u64> { key: k };
    assert(s.pick(v[0]).* == k);
}
```

```text
error[E0004]: type mismatch
 --> method.grl:9:23
  |
9 |     assert(s.pick(v[0]).* == k);
  |                       ^ expected `u64`, found `&u64`
```

**method_fixed.grl** — `"$C" check --no-cache method_fixed.grl` → exit 0

```grail
struct Store<K> { key: K }
impl<K> Store<K> {
    fn pick(&self, key: &K) -> &K { &self.key }
}
fn main() {
    k: u64 = 123;
    v := []&u64[&k];
    s := Store<u64> { key: k };
    assert(s.pick(v[0].*).* == k);
}
```

```text
ok
```

In the specialization `K = u64` the formal `key: &K` is `&u64`, and `v[0]` is `&&u64`. The diagnostic instead displays the inner unification pair `u64` / `&u64` at column 23, the closing parenthesis, without saying which argument or layer failed. Contrast an ordinary function and the independently type-checked slot below. Point to the argument `v` at column 19 and print the actual parameter and argument types. Dereferencing once fixes it; there is no missing feature or accepted wrong code.

**slot.grl** — `"$C" check --no-cache slot.grl` → exit 1

```grail
fn read_value(key: &u64) -> u64 { key.* }
fn main() {
    k: u64 = 123;
    v := []&u64[&k];
    assert(read_value(v[0]) == k);
}
```

```text
error[E0004]: type mismatch
 --> slot.grl:5:23
  |
5 |     assert(read_value(v[0]) == k);
  |                       ^ expected `&u64`, found `&&u64`
```

**slot_type.grl** — `"$C" check --no-cache slot_type.grl` → exit 0

```grail
fn read_value(key: &u64) -> u64 { key.* }
fn main() {
    k: u64 = 123;
    v := []&u64[&k];
    x: &&u64 = v[0];
    assert(read_value(x.*) == k);
}
```

```text
ok
```

## 5. Non-Grail items and coordinator corrections

**Tester tool wrappers.** Below are the exact Python messages, not Grail diagnostics, in task order HTTP, tree, codec (two). The backslashes were in doc-search strings, resolved by raw strings. The codec quoting error was nested triple quotes in a log-writing wrapper, fixed by changing the outer delimiter. That event could not execute a shell. There is no corresponding compiler output or Grail rule to cite. CLI had none.

```text
<borg-runtime>:2: SyntaxWarning: "\(" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\("? A raw string is also an option.
<borg-runtime>:1: SyntaxWarning: "\." is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\."? A raw string is also an option.
<borg-runtime>:2: SyntaxWarning: "\$" is an invalid escape sequence. Such sequences will not work in the future. Did you mean "\\$"? A raw string is also an option.
  File "<borg-runtime>", line 34
    sh('''cat -n "$B/enums-and-errors.md"; rg -n 'enum.*(field|variant|struct|payload)|struct.variant|matching .*reference|match.*borrow|borrow.*match|\$no_alloc|assert\(' "$D/reference.md" "$B/performance.md" "$B/control-flow.md"; rg -n 'store_u|load_u|\[.*\.\.|\[64\]u8|\[u8\]' "$B/bytes-and-text.md" "$B/views.md"''')
          ^^^^^^
SyntaxError: invalid syntax. Is this intended to be part of the string?
```

**Non-Grail / user oversight in the coordinator probes.** In addition to the wrong argument described under M2 (input error, diagnostic separately counted), my initial codec driver used a bare wildcard to swallow a result and did not use a loop index. The compiler correctly flagged these. `B/enums-and-errors.md:547–554` explicitly requires `Err(_)`; `D/reference.md:536–537` states the must-handle rule. `B/concurrency.md:27` demonstrates `for _ in 1000` for an unused index; W0005 itself gives the `_i` spelling. I replaced `, _ => false` with `, Err(_) | Ok(_) => false` and `for i in 0..100` with `for _i in 0..100`. Exact initial driver check:

```text
error[E6200]: result must be handled
   --> probe.grl:112:66
    |
112 |         assert(match decode(wire[..i]) { Err(.TooShort) => true, _ => false });
    |                                                                  ^
    |
    = help: handle the error with `Ok(v)` / `Err(e)`, `?`, or `.ignore()`
    |
    = help: when matching a result, a `_` arm hides the error: write `Err(_) => {}` (or `Err(e) => ...`) to discharge it explicitly

error[E6200]: result must be handled
   --> probe.grl:139:74
    |
139 |         assert(match decode(bad[..1]) { Err(.BadKind(k)) => k == bad[0], _ => false });
    |                                                                          ^
    |
    = help: handle the error with `Ok(v)` / `Err(e)`, `?`, or `.ignore()`
    |
    = help: when matching a result, a `_` arm hides the error: write `Err(_) => {}` (or `Err(e) => ...`) to discharge it explicitly

warning[W0005]: unused binding `i`
   --> probe.grl:144:9
    |
144 |     for i in 0..100 { run_edges(); }
    |         ^
    |
    = help: if this is intentional, prefix it with an underscore: `_i`

error: aborting due to 2 previous errors
```

In the first match-control snippet I omitted braces around a statement arm. `B/enums-and-errors.md:401–406` distinguishes an expression from a braced statement block. The compiler gave the exact repair. I used `{ assert(n == 13); }` as shown in `mut.grl`.

```text
error: this arm body is a statement, so it needs braces: write `Pat => { assert(...); }`
 --> mut.grl:6:33
  |
6 |     match &cell { .Number(n) => assert(n == 13) }
  |                                 ^^^^^^
```

I also initially requested an effects report for `main.grl` from the probe directory, which holds `submission.txt`, not `main.grl`. `D/reference.md:1766` documents the check file argument. Exact output:

```text
grail: cannot read input file main.grl
```

I reran that auxiliary report with the actual absolute input path (§3). Setup-only issues included an absent `hostname` utility (used `uname -n`), nonexistent assumed input paths, quoting in coordinator shell/report wrappers, and two failed large audit transfers (resent in small parts; no grader in those commands). None changed a submission or added a grade. The corrected probe builds exercised the original implementation, not a patched solution.

## 6. Reproduction appendix

Exact briefs, solutions and successful independent probe drivers follow. For the two Grail drivers use the `sed` steps above, then `"$C" check --no-cache probe.grl; "$C" build --no-cache probe.grl -o tree` or `-o packet` as appropriate in the task probe directory. For CLI copy the header and archive prepared in §1 and compile `cc -std=c99 -O2 -Wall -Wextra -Werror abi.c libmini_crc.a -o abi`. In an **isolated** `forced/` directory, copy CLI `main.grl` and the header, then `cc -std=c99 -O2 -Wall -Wextra -Werror -c failure.c -o failure.o; ar rcs libmini_crc.a failure.o; "$C" build --no-cache main.grl -o cli`. Run CLI probes as a regular user. For the allocator trace build the unannotated negative control under the name `control` and use `python -u trace.py`. HTTP binds only to loopback.

The peer retains `evidence/{first,final}.json`, the model snapshots at acceptance, `evidence/audit.txt`, `evidence/base.sha256`, per-task tool commands, inventories and recorded outputs, original `work/<task>/FRICTION.md` and snapshots, plus `probes/` with positive and negative controls. Original inputs from the checkout are identified by their hashes below; the temporary staging paths are intentionally gone.

```text
1845d265d2aee47e18a2fa0d9beb90cec3af9207fd0c0d711006f6511c7fd64d  /home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/tests/design-completion/newcomer-p5/tasks.json
8abe5ad4b9ea45c2a75d0df57dc1e8a8031528c5fe2aefbefa6f69e3f4539158  /home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/tests/design-completion/newcomer-p5/clib/mini_crc.c
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/tests/design-completion/newcomer-p5/clib/mini_crc.h
1d0f87f07ef56d0fa4b85f67a5396102710de6450a89c9b34dfba6392593e406  /home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/tests/design-completion/newcomer-p5/clib_cli/TASK.md
0fdc62b75cfdd368dae991e9b07ab6b6a2fde4f99bc3e35d7240089f395b5fbd  /home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/tests/design-completion/newcomer-p5/generic_btree/TASK.md
44720804643e4486cc95f2d95e6483462619b7b005dfe975e707d766e3df80bf  /home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/tests/design-completion/newcomer-p5/http_server/TASK.md
a6bcdd81c01e7fdcd9cb0056f29b348ad1d465095de0805bf56070c1991ba534  /home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/tests/design-completion/newcomer-p5/zero_alloc_codec/TASK.md
acc7c3708a96181f274e21651bf0fde30aae41f9959a543b13b8a41a9074d974  /home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/tests/design-completion/newcomer-p5/clib_cli/mini_crc.h
2ea3fb9b3e7ea096981e9417119630e594dd23158015b27f0572ae95f3fb29ab  /home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/tests/design-completion/newcomer-p5/clib_cli/libmini_crc.a
66371f88ee0289cec6fef87a2e9a767e27819d204da49aa9a63556ed4a63c1a7  /home/shulgin/grail/.work/p9-astra-t26/_book_rendered/cheatsheet.md
4d279319b7a2ae08c3d11651ecb67817eb0a3482d8f3365d8434ad3a62754b9b  /home/shulgin/grail/.work/p9-astra-t26/_book_rendered/enums-and-errors.md
a1dfece7482dfffd4720fd083579a1512086823b8e6dd7fc630a9b867fe7cb09  /home/shulgin/grail/.work/gate4-e7d4ac49f/checkout/docs/reference.md
```

### http_server · inputs and drivers

**TASK.md**

Write a standalone Grail HTTP/1.1 server in `main.grl` that:
1. Binds a TCP listener on `127.0.0.1:0` (ephemeral port) and prints `LISTEN <port>` on stdout (flushed) once listening.
2. Handles incoming connections concurrently (e.g. via `task_scope`) and responds with valid HTTP/1.1 (`Content-Length` + `Connection: close`) for:
   - `GET /health` -> `200 OK`, body `ok`
   - `GET /echo/<msg>` -> `200 OK`, body `<msg>`
   - `POST /shutdown` -> `200 OK`, body `bye`, triggers graceful shutdown so the server stops accepting new connections, finishes in-flight responses cleanly, and exits with code 0.
   - Any other route -> `404 Not Found`, body `not found`.
3. Properly closes every linear listener/stream handle without leaks or aborts.

**Submitted main.grl**

```grail
use io;
use ip;
use socket;
use time;

const TIMEOUT_MS: u64 = 2000;

fn reply(stream: &socket::Stream, status: &str, body: &[u8]) -> io::Error!() {
    mut response := []u8();
    response.write_fmt(f"HTTP/1.1 {status}\r\nContent-Length: {body.len()}\r\n");
    response.write_fmt(f"Connection: close\r\n\r\n{body}");
    _ := stream.write_all_timeout(&response, TIMEOUT_MS)?;
    Ok(())
}

fn route(stream: &socket::Stream, listener: &socket::Listener, line: &[u8]) -> io::Error!() {
    fields := line.split(b" ");
    if fields.len() == 3 {
        method := fields[0];
        target := fields[1];
        end := target.find(b"?") ?? target.len();
        path := target[..end];
        if method == b"GET" {
            if path == b"/health" {
                return reply(stream, "200 OK", b"ok");
            }
            if Some(message) := path.strip_prefix(b"/echo/") {
                return reply(stream, "200 OK", message);
            }
        }
        if method == b"POST" && path == b"/shutdown" {
            // Wake accept and refuse new connections, not the other handlers.
            listener.shutdown().ignore();
            return reply(stream, "200 OK", b"bye");
        }
    }
    reply(stream, "404 Not Found", b"not found")
}

fn content_length(headers: &[u8]) -> u64 {
    for line in headers.lines() {
        (name, value) := line.split_once(b":") ?? continue;
        key := name.to_str() ?? continue;
        if key.to_ascii_lower() == "content-length" {
            return value.trim().parse_u64() ?? 0;
        }
    }
    0
}

fn handle(mut stream: socket::Stream, listener: &socket::Listener) -> io::Error!() {
    defer stream.close().ignore();
    // One bounded request per connection. A single deadline also bounds shutdown.
    start := time::now();
    mut buf := []u8[0; 65536];
    mut used: u64 = 0;
    mut body_start: u64 = 0;
    mut length: u64 = 0;
    while used < buf.len() {
        elapsed := start.elapsed_ms();
        if elapsed >= TIMEOUT_MS {
            break;
        }
        n := stream.read(&mut buf[used..], TIMEOUT_MS - elapsed)?;
        if n == 0 {
            break;
        }
        // The delimiter can straddle two reads; revisit only its possible prefix.
        from := if used > 3 { used - 3 } else { 0 };
        used += n;
        if body_start == 0 {
            offset := buf[from..used].find(b"\r\n\r\n") ?? continue;
            body_start = from + offset + 4;
            length = content_length(buf[..body_start]);
        }
        if used - body_start >= length {
            end := buf[..body_start].find(b"\r\n") ?? break;
            return route(&stream, listener, buf[..end]);
        }
    }
    Ok(())
}

fn main() -> !() {
    local := ip::Ip::parse("127.0.0.1").expect("loopback address");
    listener := socket::bind(&local, 0, false)?;
    println(f"LISTEN {listener.port()}");
    task_scope([&listener] |scope| {
        while Ok(stream) := listener.accept(0) {
            scope.spawn([move stream, &listener] || {
                handle(stream, &listener).ignore();
            });
        }
    });
    // All handlers have finished borrowing the listener.
    listener.close()?;
}
```

**Probe: deep.py**

```python
import socket, subprocess, re, time, struct, select, concurrent.futures as cf, os, sys
from pathlib import Path
srv=subprocess.Popen(['./from-build'],stdout=subprocess.PIPE, stderr=subprocess.PIPE, stdin=subprocess.DEVNULL)
def connect(): return socket.create_connection(('127.0.0.1',port),timeout=4)
def packet(path,method='GET'):
    return f'{method} {path} HTTP/1.1\r\nHost: localhost\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'.encode()
def receive(s):
    chunks=[]
    while True:
        x=s.recv(8192)
        if not x: return b''.join(chunks)
        chunks.append(x)
def check(raw,body,status=200):
    headers,sep,data=raw.partition(b'\r\n\r\n'); lines=headers.split(b'\r\n'); assert sep and data==body, (raw[:150],len(data),len(body))
    assert lines[0]=={200:b'HTTP/1.1 200 OK',404:b'HTTP/1.1 404 Not Found'}[status], lines
    hdr=[tuple(y.strip().lower() for y in x.split(b':',1)) for x in lines[1:]]
    assert [v for k,v in hdr if k==b'content-length']==[str(len(body)).encode()] and (b'connection',b'close') in hdr,hdr
def ask(path,body,status=200,method='GET'):
    with connect() as s:
        s.sendall(packet(path,method)); check(receive(s),body,status)
def echo(i):
    msg=f'c{i:03}-'+('x'*(i*17)); ask('/echo/'+msg,msg.encode())
def fds(): return len(os.listdir(f'/proc/{srv.pid}/fd'))
try:
    assert select.select([srv.stdout],[],[],5)[0], 'no flushed LISTEN'
    line=srv.stdout.readline(); m=re.fullmatch(rb'LISTEN ([0-9]+)\n',line); assert m,line
    port=int(m[1]); print('bound',port); ask('/health',b'ok'); time.sleep(.1); initial=fds()
    with connect() as slow:
        half=packet('/echo/fragmented'); slow.sendall(half[:8]); time.sleep(.05)
        start=time.monotonic()
        with cf.ThreadPoolExecutor(12) as pool: list(pool.map(echo,range(48)))
        delay=time.monotonic()-start
        slow.sendall(half[8:-2]); time.sleep(.01); slow.sendall(half[-2:]); check(receive(slow),b'fragmented')
        print(f'48 distinct echoes / 12 workers completed before slow header in {delay:.3f}s; fragmented reply exact')
    ask('/shutdown',b'not found',404); ask('/health',b'not found',404,'POST'); ask('/none',b'not found',404)
    ask('/echo/',b''); ask('/echo/'+'A'*2048,b'A'*2048)
    print('wrong methods, unknown route, empty and 2048-byte echo OK')
    for i in range(10):
        with connect() as s: s.sendall(b'GET /echo/')
        with connect() as s:
            s.setsockopt(socket.SOL_SOCKET,socket.SO_LINGER,struct.pack('ii',1,0));s.sendall(packet('/health'))
    with connect() as s:
        s.sendall(b'INVALID\r\n\r\n'); s.shutdown(socket.SHUT_WR)
        try: answer=receive(s)[:60]
        except ConnectionResetError: answer=b'reset'
    ask('/health',b'ok'); time.sleep(.2); print('10 EOF, 10 reset, malformed=',repr(answer),'then health OK; fds warm/now',initial,fds()); assert fds()<=initial+2
    with connect() as s:
        s.settimeout(float(sys.argv[1])); s.sendall(b'GET /health HTTP/1.1\r\nHo'); start=time.monotonic()
        try: late=receive(s)[:60]
        except ConnectionResetError: late=b'reset'
        print(f'partial client closed after {time.monotonic()-start:.3f}s response={late!r}')
    ask('/health',b'ok')
    with connect() as active:
        head=packet('/echo/still-here'); active.sendall(head[:10]); time.sleep(.1); ask('/shutdown',b'bye',200,'POST'); time.sleep(.15)
        # Allow a connection queued in the kernel, but do not serve it after shutdown.
        try:
            with connect() as new:
                new.settimeout(.12);new.sendall(packet('/health')); assert not new.recv(200),'still serving new requests'
        except (ConnectionError,TimeoutError): pass
        active.sendall(head[10:]);check(receive(active),b'still-here')
    rc=srv.wait(timeout=5); err=srv.stderr.read(); out=srv.stdout.read(); print('shutdown: bye, no new service, accepted response drained; exit',rc,'extra stdout',out,'stderr',err[:350]); assert rc==0 and not out and not err
    try: connect().close(); raise AssertionError('still listening after exit')
    except ConnectionRefusedError: pass
    print('PASS http_server')
finally:
    if srv.poll() is None: srv.kill();srv.wait()
```

**Probe: fds.py**

```python
import subprocess, socket, os, time, struct, concurrent.futures as cf
p=subprocess.Popen(['./from-build'],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
try:
    port=int(p.stdout.readline().split()[1]); addr=('127.0.0.1',port)
    def conn(i):
        with socket.create_connection(addr,timeout=4) as s:
            if i%3==0: s.sendall(b'GET /unfinished');return
            if i%3==1: s.setsockopt(socket.SOL_SOCKET,socket.SO_LINGER,struct.pack('ii',1,0));s.sendall(b'GET /health HTTP/1.1\r\nHost: local\r\n\r\n');return
            s.sendall(b'GET /health HTTP/1.1\r\nHost: local\r\n\r\n'); assert s.makefile('rb').read().endswith(b'\r\n\r\nok')
    seen=[]
    with cf.ThreadPoolExecutor(12) as pool:
        for k in range(5):
            list(pool.map(conn,range(120)));time.sleep(.12)
            fd=os.path.join('/proc',str(p.pid),'fd'); names=[os.readlink(fd+'/'+n).split(':')[0] for n in os.listdir(fd)]
            print('wave',k+1,'total',len(names),'sockets',names.count('socket'),'kinds',sorted(names));seen.append(names.count('socket'))
    assert seen==[1]*5,seen
    with socket.create_connection(addr,timeout=3) as s:
        s.sendall(b'POST /shutdown HTTP/1.1\r\nHost: local\r\ncoNteNt-lEnGth: 5\r\n\r\n1');time.sleep(.06);conn(2);s.sendall(b'2345');assert s.makefile('rb').read().endswith(b'\r\n\r\nbye')
    assert p.wait(4)==0 and not p.stderr.read();print('PASS: 600 clients incl EOF/reset, bounded fds, partial POST body delayed shutdown')
finally:
    if p.poll() is None: p.kill();p.wait()
```

### generic_btree · inputs and drivers

**TASK.md**

Write a standalone Grail program in `main.grl` implementing a generic in-memory B-Tree `BTree<K: order::Ord, V>` (order >= 3 / min-degree >= 2) with:
1. `new()`, `len(&self) -> u64`, `insert(&mut self, key: K, value: V) -> V?`, `get(&self, key: &K) -> (&V)?`, and an in-order traversal method.
2. Use natural comparison operators (`<`, `==`) on generic `K` without manual `ops::Eq::eq`/`order::less` workarounds.
3. In `main()`, instantiate and test BOTH:
   - `BTree<u64, string>`: insert 50 keys in pseudo-random order (`(i * 37 + 13) % 50` for `i in 0..50`), overwrite 5 keys checking `insert` returns `Some(old)`, verify all 50 `get` lookups and strictly sorted in-order traversal.
   - `BTree<string, u64>`: insert 10 distinct string keys out of order, verify `get` lookups and sorted order.
4. Print exactly `OK u64=50 str=10 sorted=true` on stdout and exit 0.

**Submitted main.grl**

```grail
use mem;
use order;

// Order 4: a non-root node holds one to three keys and either zero or keys + 1 children.
const DEGREE: u64 = 2;
const MAX_KEYS: u64 = 2 * DEGREE - 1;

struct Entry<K, V> {
    key: K,
    value: V,
}

struct Node<K: order::Ord, V> {
    entries: []Entry<K, V>,
    children: []Node<K, V>,
}

impl<K: order::Ord, V> Node<K, V> {
    fn empty() -> Node<K, V> {
        Node { entries: [], children: [] }
    }

    // First entry not less than key, or the child to follow on a miss.
    fn locate(&self, key: &K) -> (u64, bool) {
        mut i := 0;
        while i < self.entries.len() && self.entries[i].key < key {
            i += 1;
        }
        (i, i < self.entries.len() && self.entries[i].key == key)
    }

    fn get(&self, key: &K) -> (&V)? {
        (i, found) := self.locate(key);
        if found {
            return Some(&self.entries[i].value);
        }
        if self.children.is_empty() {
            return None;
        }
        self.children[i].get(key)
    }

    // Promote the lower median of four entries. The left node keeps one key,
    // the right gets two, and internal children split into groups of two and three.
    fn split_child(&mut self, i: u64) {
        left := &mut self.children[i];
        mut right := Node<K, V>::empty();
        right.entries = left.entries.split_off(DEGREE);
        middle := left.entries.pop().expect("overflow has a median");
        if !left.children.is_empty() {
            right.children = left.children.split_off(DEGREE);
        }
        self.entries.insert(i, middle);
        self.children.insert(i + 1, right);
    }

    // Split on the way up. The caller handles any overflow of this node.
    fn insert(&mut self, key: K, value: V) -> V? {
        (i, found) := self.locate(&key);
        if found {
            return Some(mem::replace(&mut self.entries[i].value, value));
        }
        if self.children.is_empty() {
            self.entries.insert(i, Entry { key, value });
            return None;
        }
        old := self.children[i].insert(key, value);
        if self.children[i].entries.len() > MAX_KEYS {
            self.split_child(i);
        }
        old
    }

    fn collect<a>(&a self, keys: &mut []&a K) {
        for i in self.entries.len() {
            if !self.children.is_empty() {
                self.children[i].collect(keys);
            }
            keys.push(&self.entries[i].key);
        }
        if !self.children.is_empty() {
            self.children[self.entries.len()].collect(keys);
        }
    }
}

struct BTree<K: order::Ord, V> {
    root: Node<K, V>,
    count: u64,
}

impl<K: order::Ord, V> BTree<K, V> {
    fn new() -> BTree<K, V> {
        BTree { root: Node<K, V>::empty(), count: 0 }
    }

    fn len(&self) -> u64 {
        self.count
    }

    fn get(&self, key: &K) -> (&V)? {
        self.root.get(key)
    }

    fn insert(&mut self, key: K, value: V) -> V? {
        // Reject non-reflexive keys (NaN), which == could never find again.
        assert(key == key);
        old := self.root.insert(key, value);
        if old.is_none() {
            self.count += 1;
        }
        if self.root.entries.len() > MAX_KEYS {
            child := mem::replace(&mut self.root, Node<K, V>::empty());
            self.root.children.push(child);
            self.root.split_child(0);
        }
        old
    }

    fn in_order<a>(&a self) -> []&a K {
        mut keys: []&a K = [];
        keys.reserve(self.count);
        self.root.collect(&mut keys);
        keys
    }
}

fn main() {
    mut numbers := BTree<u64, string>::new();
    for i in 0..50 {
        key := (i * 37 + 13) % 50;
        old := numbers.insert(key, f"value-{key}");
        assert(old.is_none());
    }
    assert(numbers.len() == 50);
    for i in 0..5 {
        key := i * 10;
        old := numbers.insert(key, f"new-{key}").expect("key already present");
        assert(old == f"value-{key}");
    }
    assert(numbers.len() == 50);
    for key in 0..50 {
        value := numbers.get(&key).expect("missing numeric key");
        if key % 10 == 0 {
            assert(value == f"new-{key}");
        } else {
            assert(value == f"value-{key}");
        }
    }
    numeric_keys := numbers.in_order();
    assert(numeric_keys.len() == 50);
    for i in 0..50 {
        assert(numeric_keys[i].* == i);
    }

    mut words := BTree<string, u64>::new();
    names := []string[
        "plum",
        "kiwi",
        "pear",
        "lime",
        "apple",
        "fig",
        "grape",
        "mango",
        "date",
        "orange"
    ];
    for i, name in &names {
        old := words.insert(name.clone(), i);
        assert(old.is_none());
    }
    assert(words.len() == 10);
    for i, name in &names {
        assert(words.get(name).expect("missing string key").* == i);
    }
    word_keys := words.in_order();
    assert(word_keys.len() == 10);
    for i in 1..word_keys.len() {
        assert(word_keys[i - 1].* < word_keys[i].*);
    }
    println(f"OK u64={numbers.len()} str={words.len()} sorted=true");
}
```

**Probe: edges.txt**

```grail
fn validate(n: &Node<u64, u64>) -> u64 {
    arity := n.entries.len();
    assert(arity >= 1 && arity <= 3);
    for i in 1..arity { assert(n.entries[i-1].key < n.entries[i].key); }
    if n.children.is_empty() { return 1; }
    assert(n.children.len() == arity + 1);
    depth := validate(&n.children[0]);
    for i in 1..n.children.len() { assert(validate(&n.children[i]) == depth); }
    depth + 1
}

// Probe-only deletion. Remove the maximum from a leaf with spare occupancy,
// returning its key. No underflow, separator replacement, or rebalancing needed.
fn remove_spares(n: &mut Node<u64, u64>, removed: &mut []u64) {
    if n.children.is_empty() {
        if n.entries.len() > 1 {
            e := n.entries.pop().expect("spare");
            assert(e.value == e.key + 9);
            removed.push(e.key);
        }
        return;
    }
    for i in n.children.len() { remove_spares(&mut n.children[i], removed); }
}

fn sweep(mode: u64) {
    mut t := BTree<u64, u64>::new();
    max := u64::MAX;
    assert(t.len() == 0 && t.get(&max).is_none() && t.in_order().is_empty());
    total: u64 = 4093;
    for i in 0..total {
        k := if mode == 0 { i } else if mode == 1 { total - 1 - i } else { (i * 197 + 419) % total };
        assert(t.insert(k, k + 1).is_none());
        assert(t.len() == i + 1);
    }
    depth := validate(&t.root);
    assert(depth > 4 && t.get(&max).is_none());
    for i in 0..total {
        assert(t.insert(i, i + 9).expect("replace") == i + 1);
    }
    assert(t.len() == total);
    mut removed: []u64 = [];
    remove_spares(&mut t.root, &mut removed);
    t.count -= removed.len();
    assert(!removed.is_empty() && validate(&t.root) == depth);
    for k in &removed { assert(t.get(k).is_none()); }
    after := t.in_order();
    assert(after.len() == t.len());
    for i in 0..after.len() {
        if i > 0 { assert(after[i-1].* < after[i].*); }
        assert(t.get(after[i].*).expect("still present").* == after[i].* + 9);
    }
    for k in &removed { assert(t.insert(k.*, k.* + 9).is_none()); }
    assert(t.insert(max, 0).is_none());
    assert(t.insert(max, max).expect("replaced max") == 0);
    assert(t.insert(max - 1, 2026).is_none());
    assert(t.get(&max).expect("max").* == max);
    assert(t.len() == total + 2 && validate(&t.root) >= depth);
    keys := t.in_order();
    assert(keys.len() == total + 2 && keys[total].* == max - 1 && keys[total+1].* == max);
    for i in 0..total {
        assert(keys[i].* == i && t.get(&i).expect("present").* == i + 9);
    }
    println(f"mode={mode} numeric={total} height={depth} overwritten={total} physically deleted and reinserted={removed.len()} + MAX/MAX-1");
}

fn main() {
    for mode in 0..3 { sweep(mode); }
    mut t := BTree<string, u64>::new();
    names := []string["", "A", "a", "aa", "aaa", "ab", "z", "é", "π", "猫"];
    for i in 0..names.len() {
        k := (i * 7 + 4) % names.len();
        assert(t.insert(names[k].clone(), k).is_none());
    }
    assert(t.insert(names[0].clone(), 999).expect("empty key") == 0);
    assert(t.len() == names.len());
    keys := t.in_order();
    for i in 0..names.len() {
        assert(keys[i].* == names[i]);
        expected := if i == 0 { 999 } else { i };
        assert(t.get(&names[i]).expect("name").* == expected);
    }
    println("PASS generic_btree: splits, equal leaf depth, order, deletes via harness, reinsert, edge strings");
}
```

### zero_alloc_codec · inputs and drivers

**TASK.md**

Write a standalone Grail program in `main.grl` implementing a zero-allocation binary packet codec:
1. Define `enum Kind: u8 { Ping = 1, Data = 2, Ack = 3 }` (using checked `Kind::from_u8`), a multi-payload/struct-variant `enum Packet { Ping(u32), Data { seq: u32, len: u16, tag: u8 }, Ack { seq: u32, ok: bool } }`, and `enum CodecErr { TooShort, BadKind(u8), BufferFull }`.
2. Implement `$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64` (big-endian wire format returning bytes written) and `$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet`.
3. Verify all 3 variants round-trip through a stack `[64]u8` buffer inside a `$no_alloc` helper function, AND verify malformed inputs (empty buffer -> `TooShort`, tag `99` -> `BadKind(99)`, 2-byte `Data` -> `TooShort`, tiny output slice -> `BufferFull`) return the expected error variants.
4. Print exactly `OK roundtrip=3 errors=4` on stdout and exit 0.

**Submitted main.grl**

```grail
enum Kind: u8 {
    Ping = 1,
    Data = 2,
    Ack = 3,
}

$derive(Eq)
enum Packet {
    Ping(u32),
    Data { seq: u32, len: u16, tag: u8 },
    Ack { seq: u32, ok: bool },
}

enum CodecErr {
    TooShort,
    BadKind(u8),
    BufferFull,
}

// A kind byte and a big-endian u32, then the remaining fields without padding.
$no_alloc fn wire_len(kind: Kind) -> u64 {
    match kind {
        .Ping => 5,
        .Data => 8,
        .Ack => 6,
    }
}

// Check the entire packet fits before writing even its first byte.
$no_alloc fn start_packet(out: &mut [u8], kind: Kind, value: u32) -> CodecErr!u64 {
    size := wire_len(kind);
    if out.len() < size {
        return CodecErr::BufferFull;
    }
    out[0] = kind.u8();
    out.store_u32_be(1, value);
    size
}

$no_alloc fn encode(pkt: &Packet, out: &mut [u8]) -> CodecErr!u64 {
    match pkt {
        .Ping(value) => start_packet(out, Kind::Ping, value)?,
        .Data { seq, len, tag } => {
            size := start_packet(out, Kind::Data, seq)?;
            out.store_u16_be(5, len);
            out[7] = tag;
            size
        },
        .Ack { seq, ok } => {
            size := start_packet(out, Kind::Ack, seq)?;
            out[5] = if ok { 1u8 } else { 0u8 };
            size
        },
    }
}

$no_alloc fn decode(buf: &[u8]) -> CodecErr!Packet {
    if buf.len() == 0 {
        return CodecErr::TooShort;
    }
    kind := Kind::from_u8(buf[0]) ?? return CodecErr::BadKind(buf[0]);
    if buf.len() < wire_len(kind) {
        return CodecErr::TooShort;
    }
    seq := buf.load_u32_be(1);
    match kind {
        .Ping => Packet::Ping(seq),
        .Data => Packet::Data { seq, len: buf.load_u16_be(5), tag: buf[7] },
        .Ack => Packet::Ack { seq, ok: buf[5] != 0 },
    }
}

$no_alloc fn roundtrip(buf: &mut [u8], pkt: Packet, wire: &[u8]) {
    n := encode(&pkt, buf).expect("packet fits in test buffer");
    assert(n == wire.len());
    assert(buf[..n] == wire);
    decoded := decode(buf[..n]).expect("encoded packet is valid");
    assert(decoded == pkt);
}

$no_alloc fn verify() {
    mut buf: [64]u8 = [0; 64];
    roundtrip(&mut buf[..], Packet::Ping(0x12345678), b"\x01\x12\x34\x56\x78");
    data := Packet::Data { seq: 0x89ABCDEF, len: 0x1234, tag: 0xFE };
    roundtrip(&mut buf[..], data, b"\x02\x89\xAB\xCD\xEF\x12\x34\xFE");
    ack := Packet::Ack { seq: 0x01020304, ok: true };
    roundtrip(&mut buf[..], ack, b"\x03\x01\x02\x03\x04\x01");

    match decode(b"") {
        Err(.TooShort) => {},
        Err(_) | Ok(_) => panic("expected TooShort on empty input"),
    }
    match decode(b"\x63") {
        Err(.BadKind(99)) => {},
        Err(_) | Ok(_) => panic("expected BadKind(99)"),
    }
    match decode(b"\x02\x00") {
        Err(.TooShort) => {},
        Err(_) | Ok(_) => panic("expected TooShort on truncated Data"),
    }
    ping := Packet::Ping(42);
    match encode(&ping, &mut buf[..1]) {
        Err(.BufferFull) => {},
        Err(_) | Ok(_) => panic("expected BufferFull on tiny output"),
    }
}

$no_alloc fn main() {
    verify();
    println("OK roundtrip=3 errors=4");
}
```

**Probe: edges.txt**

```grail
$no_alloc fn exercise(pkt: Packet, wire: &[u8]) {
    mut out: [13]u8 = [165; 13];
    n := wire.len();
    for i in 0..n {
        assert(match decode(wire[..i]) { Err(.TooShort) => true, Err(_) | Ok(_) => false });
        assert(match encode(&pkt, &mut out[2..2+i]) { Err(.BufferFull) => true, Err(_) | Ok(_) => false });
        assert(out[1] == 165 && out[2+i] == 165);
    }
    assert(encode(&pkt, &mut out[2..2+n]).expect("exact fit") == n);
    assert(out[1] == 165 && out[2+n] == 165);
    for i in 0..n { assert(out[2+i] == wire[i]); }
    got := decode(wire).expect("valid independent wire");
    mut tmp: [12]u8 = [197; 12];
    assert(encode(&got, &mut tmp[..]).expect("re-encode") == n);
    for i in 0..n { assert(tmp[i] == wire[i]); }
    assert(tmp[n] == 197);
}

$no_alloc fn run_edges() {
    exercise(.Ping(0), b"\x01\x00\x00\x00\x00");
    exercise(.Ping(4294967295), b"\x01\xff\xff\xff\xff");
    exercise(.Ping(16909060), b"\x01\x01\x02\x03\x04");
    exercise(.Data { seq: 0, len: 0, tag: 0 }, b"\x02\x00\x00\x00\x00\x00\x00\x00");
    exercise(.Data { seq: 4294967295, len: 65535, tag: 255 }, b"\x02\xff\xff\xff\xff\xff\xff\xff");
    exercise(.Data { seq: 16909060, len: 43981, tag: 128 }, b"\x02\x01\x02\x03\x04\xab\xcd\x80");
    exercise(.Ack { seq: 2147483648, ok: true }, b"\x03\x80\x00\x00\x00\x01");
    exercise(.Ack { seq: 305419896, ok: false }, b"\x03\x12\x34\x56\x78\x00");
    mut bad: [9]u8 = [255; 9];
    for i in 0..256 {
        if i >= 1 && i <= 3 { continue; }
        bad[0] = i.u8();
        assert(match decode(bad[..1]) { Err(.BadKind(k)) => k == bad[0], Err(_) | Ok(_) => false });
        assert(match decode(bad[..]) { Err(.BadKind(k)) => k == bad[0], Err(_) | Ok(_) => false });
    }
}
$no_alloc fn main() {
    for _i in 0..100 { run_edges(); }
    println("PASS zero_alloc_codec: 100 x (8 independent wires, 51 truncated, 51 undersized, 506 invalid-tag checks) + canaries");
}
```

**Probe: trace.py**

```python
import subprocess as sp,re,sys
for binary in ('from-build','packet','control'):
    names=[line.split()[-1] for line in sp.check_output(['nm',binary],text=True).splitlines() if re.search(r' [tT] (rt_alloc(?:$|_unzeroed$|_shared$|_unlocked$|_unzeroed_shared$|_slow$|_large_locked$)|rt_new$)',line)]
    assert 'rt_alloc' in names and 'rt_alloc_unzeroed' in names
    script="""set pagination off
set confirm off
set debuginfod enabled off
set disable-randomization off
set $seen = 0
tbreak *f_4_main_main
run
echo ENTER_MAIN\n
"""
    for name in names:
        script+='break *'+name+'\ncommands\nsilent\nset $seen=$seen+1\ncontinue\nend\n'
    script+='continue\nprintf "ENTRIES=%d\\n", $seen\n'
    open(binary+'.gdb','w').write(script)
    p=sp.run(['gdb','-q','-nx','-batch','-x',binary+'.gdb','./'+binary],capture_output=True,timeout=20,text=True)
    log=p.stdout+p.stderr;open(binary+'.gdb.log','w').write(log)
    assert p.returncode==0 and 'Temporary breakpoint 1,' in log and 'exited normally' in log, log[:1500]
    seen=int(re.search(r'ENTRIES=(\d+)',log)[1]); print(binary, 'main to normal exit; allocator entry hits',seen, 'at',','.join(names))
    assert (seen!=0)==(binary=='control')
```

### clib_cli · inputs and drivers

**TASK.md**

Given the C library `mini_crc.h` + prebuilt static archive `libmini_crc.a` in the task directory (exposing `mini_crc32`, `mini_fnv1a64`, and `mini_stats` filling `MiniStats`), write a Grail CLI tool in `main.grl` that:
1. Declares the C types (`$c struct MiniStats`) and `extern "C" lib "libmini_crc.a"` bindings (or generates bindings with `grail bindgen`).
2. Takes one file path as its first command-line argument (`args`), reads its bytes from disk, calls `mini_stats` and `mini_fnv1a64`, and prints one line:
   `bytes=<n> sum=<byte_sum> min=<min_byte> max=<max_byte> crc=<crc32_u32_decimal> fnv=<fnv1a64_u64_decimal>`
3. If no path argument is given or the file cannot be read, prints a clear error to stderr and exits non-zero (without aborting/crashing).

**Submitted main.grl**

```grail
use env;
use fs;

$c struct MiniStats {
    bytes: u64,
    byte_sum: u64,
    crc32: u32,
    min_byte: u8,
    max_byte: u8,
    pad: u16,
}

// Each byte view supplies both the data pointer and the size_t length.
extern "C" lib "libmini_crc.a" fn mini_crc32(data: &[u8]) -> u32;
extern "C" lib "libmini_crc.a" fn mini_fnv1a64(data: &[u8]) -> u64;
extern "C" lib "libmini_crc.a" fn mini_stats(data: &[u8], out: &mut MiniStats) -> i32;

fn main() -> !() {
    path := env::arg_bytes(1).context("usage: clib_cli FILE")?;
    data := fs::read(&path).context("cannot read file")?;

    mut stats: MiniStats;
    status := unsafe { mini_stats(&data, &mut stats) };
    if status != 0 {
        return error("mini_stats failed");
    }
    fnv := unsafe { mini_fnv1a64(&data) };
    println(
        f"bytes={stats.bytes} sum={stats.byte_sum} min={stats.min_byte} max={stats.max_byte} crc={stats.crc32} fnv={fnv}"
    );
}
```

**Probe: abi.c**

```c
#include <stdio.h>
#include <stddef.h>
#include <assert.h>
#include "mini_crc.h"
int main(void) {
  const uint8_t test[] = {0, 0x80, 0xff};
  MiniStats s;
  printf("C ABI MiniStats size=%zu offsets=%zu/%zu/%zu/%zu/%zu/%zu\n", sizeof s,offsetof(MiniStats,bytes),offsetof(MiniStats,byte_sum),offsetof(MiniStats,crc32),offsetof(MiniStats,min_byte),offsetof(MiniStats,max_byte),offsetof(MiniStats,pad));
  assert(mini_stats(test,3,&s)==0 && s.pad==0 && s.byte_sum==383 && s.crc32==mini_crc32(test,3));
  assert(mini_stats(NULL,0,&s)==0 && !s.bytes && !s.byte_sum && !s.crc32 && !s.min_byte && !s.max_byte);
  assert(mini_stats(test,3,NULL)==-1 && mini_fnv1a64(NULL,0)==14695981039346656037ULL);
  puts("archive OK: null-output=-1, empty input, binary data and CRC cross-check");return 0;
}
```

**Probe: deep.py**

```python
import subprocess as sp, zlib, os, sys
from pathlib import Path
exe='./from-build'
def expect(buf):
    h=14695981039346656037
    for b in buf: h=((h^b)*1099511628211)&0xffffffffffffffff
    return f'bytes={len(buf)} sum={sum(buf)} min={min(buf,default=0)} max={max(buf,default=0)} crc={zlib.crc32(buf)} fnv={h}\n'.encode()
cases=[('empty',b''),('-dash',b'\xff'),('nuls',b'\0'*4097),('name with spaces π',bytes(range(256))),('with\nnewline',b'abc\n\xff\x00\x80'),('million',bytes(range(255,-1,-1))*4096+b'last'),('upper',b'\x80\xff'*7919)]
for i,(name,buf) in enumerate(cases):
    Path(name).write_bytes(buf)
    r=sp.run([exe,name]+(['ignored-extra'] if i==3 else []),capture_output=True,timeout=10)
    print(repr(name),r.returncode,r.stdout.strip().decode())
    assert (r.returncode,r.stdout,r.stderr)==(0,expect(buf),b''),(r,expect(buf))
Path('broken').unlink(missing_ok=True); Path('broken').symlink_to('absent-file')
Path('noaccess').touch(); Path('noaccess').chmod(0)
errors=[[],[''],['absent-file'],['.'],['broken'],['empty/child'],['n'*320]]
if os.geteuid()!=0: errors.append(['noaccess'])
for argv in errors:
    r=sp.run([exe]+argv,capture_output=True,timeout=8)
    print(str(argv)[:22],r.returncode,repr(r.stderr.strip()[:96])); assert 0<r.returncode<128 and not r.stdout and r.stderr.strip() and b'panic' not in r.stderr.lower()
Path('noaccess').chmod(0o600)
print('PASS clib_cli',len(cases),'exact references;',len(errors),'clean errors')
```

**Probe: forced/failure.c**

```c
#include "mini_crc.h"
int32_t mini_stats(const uint8_t *data,size_t len,MiniStats *out) {
    (void)data;(void)len;(void)out;return -1;
}
uint32_t mini_crc32(const uint8_t *data,size_t len) { (void)data;(void)len;return 0; }
uint64_t mini_fnv1a64(const uint8_t *data,size_t len) { (void)data;(void)len;return 0; }
```

## Final verdict: NOT CLEAN

Every implementation, official grade, independent probe, hygiene audit and required tool check passed. The two verified newcomer documentation failures alone break the gate. The two additional coordinator-only diagnostic findings are reported separately so the newcomer experience is not overstated.
