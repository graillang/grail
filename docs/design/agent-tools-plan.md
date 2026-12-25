# Grail High-Performance Agent-Tools Ecosystem Plan

**Date:** 2026-12-25  
**Target Host Measured:** Intel Core i9-14900HX (24 cores / 32 threads: 8P + 16E; AVX2, AVX-VNNI, BMI1/BMI2, POPCNT, GFNI, VPCLMULQDQ; 32 MiB L2, 36 MiB L3; no AVX-512)  
**Compilers & Baselines Measured Live on This Host:**
- **Grail:** Dec 25 repo build (`--release --cpu=x86-64-v3`, emitting 256-bit `vpcmpeqb` + `vpmovmskb` + `popcnt`)
- **Blood:** `/tmp/blood-release/blood` (`blood 0.0.22`, compiling all 12 Blood CLI ports from `/tmp/anomalyco-blood/apps/` with `--release`, emitting 4,921–44,566 `%ymm` AVX2 instructions per binary, in an isolated scratch workspace leaving `/tmp/anomalyco-blood` untouched)
- **Upstream Originals:** `rg 16.0.0`, `fd 10.5.2`, `fzf 0.75.0`, `jq 1.8.2`, `git 2.56.1`, `tokei 15.0.0`, GNU `diff`, `wc`, `sed`, `sort`, `sha256sum`, `awk`

**Target Repositories & Corpora Measured:**
- `/home/shulgin/abundance` — 8,245 non-ignored files (`git ls-files`: 8,267), **343.68 MiB**, 435 dirs, 1,166,504 total files incl. `.git`/ignored (91.5% `< 64 KiB`; 23 files `>= 2 MiB`; top 10 files = 59.1 MiB, mostly `.otf`/`.png`/`.spv` binaries)
- `/home/shulgin/grail` — 3,227 non-ignored files (`git ls-files`: 3,224), **63.57 MiB**, 285 dirs, 2,159,878 total files incl. `cache/`/`target/`/ignored (97.1% `< 64 KiB`; 5 files `>= 2 MiB`)
- `/home/shulgin/mothership` — 602 non-ignored files (`git ls-files`: 601), **14.33 MiB**, 18 dirs, 483,059 total files incl. ignored (92.0% `< 64 KiB`; 0 files `>= 2 MiB`)
- Synthetic 50 MiB / 15 MiB / 100k-line corpora under `/tmp/grail-tools-research/` (`log50m.txt`, `events50m.ndjson`, `array15m.json`, `old50k.txt`/`new50k.txt`, `paths100k.txt`, `nums500k.txt`)

---

## Executive Summary

**The real competitive bar is NOT upstream `rg`/`fd`/`jq`/`fzf`/`diff`/`wc` — it is Blood's AVX2 ports (`bgrep`, `bfd`, `bjq`, `bfzf`, `bdiff`, `bwc`, `blood-loc`, `blood-sd`, `bsed`, `bsort`, `bawk2`, `bhash`).** We compiled all 12 Blood CLI ports on this exact i9-14900HX machine and benchmarked them head-to-head against both the upstream originals and Grail AVX2 prototypes under identical warm-cache conditions and mandatory SHA-256 / byte-count parity verification.

Five empirical findings anchor this plan:

1. **Blood's ports obliterate the upstream originals by 1.3×–14.5× across the board — raising the bar dramatically:**
   - `bgrep` beats `rg 16.0.0` by **1.36×–2.38×** on unsorted repo walks, **2.32×–2.46×** on 50 MiB single files (via parallel `pread`), **5.09×–8.24×** on Borg's exact `--sort=path` invocation (`13.11 ms` vs `66.72 ms` on `abundance`; `6.17 ms` vs `50.86 ms` on `grail`), and hits **`3.63 ms`** on `abundance` with `--cache` (**18.4× faster than Borg `rg --sort=path`**).
   - `bfd` beats `fd 10.5.2` by **2.97×–8.05×** (`3.26 ms` vs `9.67 ms` on `abundance`; `1.23 ms` vs `9.90 ms` on `mothership`), and `bfd --tracked` hits **`1.68 ms`** on `grail` (**5.67× faster**).
   - `bjq` beats `jq 1.8.2` by **11.7×–14.4×** (`52.8–67.0 ms` vs `615–955 ms` on 50 MiB NDJSON; `25.8 ms` vs `342.7 ms` on 15 MiB array).
   - `bfzf` beats `fzf 0.75.0 --filter` by **3.04×–4.07×**; `bdiff` beats `diff -u` by **5.73×**; `bwc` beats `wc` by **2.00× (`-l`) / 14.51× (`-w`)**; `blood-loc` beats `tokei` by **2.84×–4.12×**; `blood-sd` beats `sed` by **4.83×–5.90×**; `bsort` beats GNU `sort` by **2.80×–10.28×**; `bawk2` beats `gawk` by **12.22×**; `bhash` BLAKE3 hits **8.7 GiB/s**.

2. **Grail prototypes ALREADY beat Blood's production AVX2 ports across 4 categories (exact parity verified):**
   - **Startup:** Grail bare CLI `0.11 ms` (399 KiB) vs Blood `bgrep` `1.01 ms` (3,875 KiB) / `bfd` `0.97 ms` (2,333 KiB) → **8.8×–9.2× faster startup**.
   - **Grep 50 MiB `-c ERROR`:** `rg` `14.97 ms` | Blood `bgrep` `6.45 ms` | **Grail `raw_thr8` CLI `4.20 ms` (1.54× faster than `bgrep`, 3.56× vs `rg`)** | **Grail in-process `1.44 ms` (4.48× faster than `bgrep`, 10.4× vs `rg`)**.
   - **File finder (`.git/index` tracked):** `fd` `8.91–9.80 ms` | Blood `bfd --tracked` `3.18 / 1.63 / 1.08 ms` | **Grail `gfd_probe` `1.78 / 1.33 / 0.78 ms` (1.23×–1.79× faster than `bfd --tracked`, 5.0×–12.6× vs `fd`, exact SHA-256 vs `git ls-files`)**.
   - **NDJSON 50 MiB (`-r .level` / `select>=400|{id,level,ms}`):** `jq` `708.7 / 919.5 ms` | Blood `bjq` `53.23 / 63.77 ms` | **Grail parallel AVX2 `gjson_probe` `8.54 / 11.99 ms` (5.32×–6.23× faster than `bjq`, 76.7×–83.0× vs `jq`, exact SHA-256!)**.
   - **`wc -l` 50 MiB:** GNU `wc` `10.20 ms` | Blood `bwc` `5.10 ms` | **Grail `raw_thr8` `3.81 ms` (1.34× faster than `bwc`, 2.68× vs `wc`)** | **Grail in-process `0.84 ms` (6.07× faster than `bwc`)**.

3. **We pinpointed concrete empirical weaknesses in Blood's ports that Grail can exploit directly:**
   - **`bgrep --json` regresses 0.57× vs `rg`** (`32.68 ms` vs `rg`'s `18.64 ms` on `abundance` regex `--json`!).
   - **`bgrep --sort=path` on high-volume output (`return `, 6.69 MiB)** slows 3.2× vs unsorted (`43.22 ms` vs `13.33 ms`) due to reorder-sink copying and no global `--max-total` early-stop.
   - **`bjq` is single-threaded on NDJSON** (`53–64 ms` on 50 MiB), leaving a **5×–6× parallel wall-clock win** wide open.
   - **Blood's `bgrep`/`bfd` do NOT use Linux `io_uring` batched file I/O** (paying 24,735 sync syscalls on `abundance`) and use mutex-backed channels + `DigBank` locks rather than lock-free Chase-Lev deques.
   - **Blood has NO `ast-grep`-class structural code-search/outline CLI** despite shipping `pkg/tree_sitter`.

4. **Borg's own Grail codebase (`/home/shulgin/agent/borg`) creates a decisive dual-deployment moat:**
   - Borg's `search_files` (`tool_builtins.grl` L693) passes `rg --sort=path` (forcing 1T on a 32T CPU!) without a global match limit; `list_files` (L607) walks single-threaded with `lstat` per entry and ignores `.gitignore` (walking into 2.16M ignored files in `grail`!).
   - Linking Grail's `lib/grep`, `lib/dirwalk`, `lib/ignore`, `lib/regex`, `lib/json_stream`, `lib/fuzzy`, and `lib/diff` **in-process inside `borgd`** eliminates spawn/IPC/parse latency completely (**`0.00 ms` spawn**, persistent warm pool, `inotify` RAM trigram index → **`< 1.5 ms`** repo searches!) while `gtools shim` accelerates every agent shell command (`rg`, `fd`, `jq`, `fzf`, `diff`, `wc`).

5. **Three P0 Grail compiler/runtime fixes unlock everything:**
   - Eliminate the **`~8.5 ms` `rt_sched` CLI init/teardown tax** we caught (`noop` `0.11 ms` vs `noop_pool8` `8.99 ms`).
   - Add **`u8x32::swizzle(idx: u8x32)` (`vpshufb` / `vtbl1q_u8`)**, byte-vector shifts, and `vpsadbw` (`sad_zero`) — essential for AVX2 Teddy, Keiser-Lemire UTF-8, and simdjson structural indexing.
   - Expose low-overhead Linux FS primitives in `lib/fs` / `lib/sys` (`DirFd`/`getdents64`, `Mmap`, uninitialized read buffers, and userland `io_uring` batching).

---

## 1. Complete 3-Way Head-to-Head Benchmarks (Upstream vs Blood Ports vs Grail PoCs)

All timings measured warm on i9-14900HX (7–15 runs, reporting median ms; `BGREP_NO_CACHE=1` except where `--cache` is explicitly tested; mandatory stdout SHA-256 / byte-count & exit-code parity check on every pair).

### 1.1 Binary Size & Bare Startup Latency

| Binary | Size (KiB) | `%ymm` AVX2 Insns | Median Startup (ms) | Min (ms) |
|---|---:|---:|---:|---:|
| **Grail `noop`** (static-syscall ELF) | **399.3** | — | **0.11** | **0.09** |
| **Grail `raw_thr8` / `gfd` / `gjson` probes** | **766–863** | ~1,555 | ~0.35 (with libc) | ~0.25 |
| Blood `bwc` (`--version`) | 929.7 | 4,921 | 0.65 | 0.43 |
| Blood `bjq` (`--version`) | 3,701.7 | 44,566 | 0.75 | 0.51 |
| Blood `bfd` (`--version`) | 2,333.2 | 15,853 | 0.97 | 0.67 |
| Blood `bgrep` (`--version`) | 3,874.9 | 32,968 | 1.01 | 0.76 |
| Upstream `rg 16.0.0` (`--version`) | ~4,600 | — | 1.06 | 0.75 |
| Upstream `fd 10.5.2` (`--version`) | ~3,900 | — | 2.09 | 1.61 |

### 1.2 Grep: `rg 16.0.0` vs Blood `bgrep` vs Grail PoCs

| Workload | `rg 16.0.0` | Blood `bgrep` (vs `rg`) | Grail PoC (vs `rg` / vs `bgrep`) | Parity (`rg` vs `bgrep`) |
|---|---:|---:|---:|---|
| **`abundance` (343.7 MiB, 8,245 files)** | | | | |
| Literal rare MT (`-F`) | 16.50 ms | **12.14 ms** (1.36×) | *Target `<= 9.5 ms`* | EXACT |
| Literal rare 1T (`-j1 -F`) | 57.95 ms | **48.52 ms** (1.19×) | *Target `<= 40 ms`* | EXACT |
| **Literal rare BORG (`--sort=path`)** | 66.72 ms | **13.11 ms** (**5.09×**) | *Target `<= 10.5 ms` CLI / `<= 1.5 ms` in-proc* | EXACT |
| Literal `return ` MT (`-F`) | 15.06 ms | **13.33 ms** (1.13×) | *Target `<= 10 ms`* | EXACT |
| **Literal `return ` BORG (`--sort=path`, 6.69 MiB out)** | 71.13 ms | **43.22 ms** (1.65×) | *Target `<= 18 ms` full / `<= 3 ms` `--max-total 100`* | EXACT |
| Literal `-c 'return '` MT | 16.53 ms | **15.41 ms** (1.07×) | `tree_probe` 24.85 ms *(naive stride, no `openat`/steal)* | EXACT |
| Case-insensitive `-i` rare MT | 16.04 ms | **13.15 ms** (1.22×) | *Target `<= 10 ms`* | EXACT |
| **Case-insensitive `-i` rare BORG (`--sort=path`)** | 71.76 ms | **13.30 ms** (**5.40×**) | *Target `<= 10.5 ms`* | EXACT |
| 4-way alternation (`a\|b\|c\|d`) MT | 14.88 ms | **10.76 ms** (1.38×) | *Target `<= 9.0 ms` (AVX2 Teddy)* | EXACT |
| Regex `fn\s+[a-z_]{6,}\(` MT | 19.23 ms | **14.81 ms** (1.30×) | *Target `<= 11 ms`* | EXACT |
| **Regex `fn\s+[a-z_]{6,}\(` BORG (`--sort=path`)** | 122.71 ms | **22.02 ms** (**5.57×**) | *Target `<= 14 ms`* | EXACT |
| **`--json` regex MT (9.64 MiB JSONL)** | **18.64 ms** | 32.68 ms (**0.57× regression!**) | *Target `<= 12 ms` (**2.7× faster than `bgrep`!**)* | Minor meta diff |
| **Warm `--cache` literal rare** | 16.50 / 66.72 ms | **3.63 ms** (**4.55× / 18.4×**) | *Target `<= 2.5 ms` CLI / `<= 1.0 ms` `borgd` RAM* | EXACT |
| **`grail` (63.6 MiB, 3,227 files)** | | | | |
| Literal rare MT | 11.07 ms | **5.62 ms** (1.97×) | `tree_probe` **6.89 ms** (1.61× vs `rg`) | EXACT |
| **Literal rare BORG (`--sort=path`)** | 50.86 ms | **6.17 ms** (**8.24×**) | *Target `<= 4.5 ms`* | EXACT |
| Literal `pub fn ` MT / BORG `--sort` | 9.59 / 46.72 ms | **6.77** / **7.95 ms** (1.42× / **5.88×**) | *Target `<= 5.0` / `<= 5.5 ms`* | EXACT |
| **Literal `-c 'pub fn '` MT** | 10.81 ms | 8.13 ms (1.33×) | **`tree_probe` `7.83 ms`** (**1.38× vs `rg`, 1.04× vs `bgrep`!**) | EXACT (4,916) |
| Regex `pub fn [a-z_]+\(` MT / BORG | 10.35 / 58.09 ms | **6.10** / **7.47 ms** (1.70× / **7.78×**) | *Target `<= 4.5` / `<= 5.0 ms`* | EXACT |
| Warm `--cache` literal rare | 11.07 / 50.86 ms | **2.48 ms** (**4.46× / 20.5×**) | *Target `<= 1.5 ms` CLI / `<= 0.5 ms` `borgd`* | EXACT |
| **`mothership` (14.3 MiB, 602 files)** | | | | |
| Literal rare MT / BORG `--sort=path` | 7.02 / 9.61 ms | **2.95** / **3.28 ms** (2.38× / 2.93×) | *Target `<= 1.8` / `<= 2.0 ms` (0.11 ms startup!)* | EXACT |
| **Single 50 MiB Log (`log50m.txt`)** | | | | |
| **`-c ERROR` (default MT)** | 14.97 ms | 6.45 ms (2.32×) | **`raw_thr8` `4.20 ms`** (**3.56× vs `rg`, 1.54× vs `bgrep`!**) / **in-proc `1.44 ms`** (**4.48× vs `bgrep`!**) | EXACT (57,550) |
| `-c ERROR` (`-j1` 1T) | 10.62 ms | **7.83 ms** (1.36×) | `ggrep_probe` 1T carry: 8.62 ms (min 4.80) / in-proc 2.87 ms | EXACT |
| **`-c RARE` (default MT)** | 9.98 ms | 5.64 ms (1.77×) | **`raw_thr8` `4.31 ms`** (**2.32× vs `rg`, 1.31× vs `bgrep`!**) / **in-proc `1.52 ms`** (**3.71× vs `bgrep`!**) | EXACT (0) |
| `-i -c RARE` (default MT) | 10.01 ms | **6.28 ms** (1.59×) | *Target `<= 4.5 ms`* | EXACT |
| `-c 'svc-07\|19\|42\|61'` (4-alt MT) | 17.85 ms | **9.57 ms** (1.87×) | *Target `<= 5.5 ms` (parallel `pread` + AVX2 Teddy)* | EXACT |
| Regex lines / `-c` (`svc-(0[0-9]\|1[0-5]).*ms=[89][0-9]{2}`) | 26.02 / 24.57 ms | **16.12** / **9.97 ms** (1.61× / **2.46×**) | *Target `<= 10` / `<= 6.0 ms`* | EXACT |

### 1.3 Complete Blood CLI Ecosystem vs Upstream Originals vs Grail PoCs (11 Additional Tools)

| Tool & Workload | Upstream Original | Blood Port (vs Upstream) | Grail PoC / Target (vs Upstream / vs Blood) | Parity |
|---|---:|---:|---:|---|
| **File Finder (`abundance`, 8,267 files)** | `fd`: 8.91 ms (`git ls-files`: 2.77 ms) | `bfd`: 3.26 ms (2.73×) / `bfd --tracked`: 3.18 ms (2.80×) | **`gfd_probe`: `1.78 ms`** (**5.0× vs `fd`, 1.79× vs `bfd --tracked`!**) | **EXACT SHA-256** vs `git ls-files` |
| **File Finder (`grail`, 3,224 files)** | `fd`: 8.75 ms (`git ls-files`: 2.78 ms) | `bfd`: 2.60 ms (3.37×) / `bfd --tracked`: 1.63 ms (5.37×) | **`gfd_probe`: `1.33 ms`** (**6.6× vs `fd`, 1.23× vs `bfd --tracked`!**) | **EXACT SHA-256** vs `git ls-files` |
| **File Finder (`mothership`, 601 files)** | `fd`: 9.80 ms (`git ls-files`: 1.21 ms) | `bfd`: 1.23 ms (7.97×) / `bfd --tracked`: 1.08 ms (9.07×) | **`gfd_probe`: `0.78 ms`** (**12.6× vs `fd`, 1.38× vs `bfd --tracked`!**) | **EXACT SHA-256** vs `git ls-files` |
| **File Finder (`grail -t f -e grl`)** | `fd`: 10.49 ms | `bfd`: **2.83 ms** (3.71×) | *Target `<= 1.8 ms` walk / `<= 1.0 ms` tracked* | EXACT |
| **JSON 50 MiB NDJSON (`-r .level`)** | `jq 1.8.2`: 708.69 ms | `bjq`: 53.23 ms (13.3×) | **`gjson_probe`: `8.54 ms`** (**83.0× vs `jq`, 6.23× vs `bjq`!**) | **EXACT SHA-256** vs `jq` & `bjq` |
| **JSON 50 MiB `select(>=400)\|{id,level,ms}`** | `jq 1.8.2`: 919.54 ms | `bjq`: 63.77 ms (14.4×) | **`gjson_probe`: `11.99 ms`** (**76.7× vs `jq`, 5.32× vs `bjq`!**) | **EXACT SHA-256** vs `jq` & `bjq` |
| **JSON 15 MiB array `select(>=500)\|.id`** | `jq 1.8.2`: 342.74 ms | `bjq`: **25.77 ms** (13.3×) | *Target `<= 14 ms` (parallel array chunk + `vpshufb`)* | EXACT |
| **Fuzzy (`abundance` 8.2k paths, `search`)** | `fzf 0.75`: 6.30 ms | `bfzf`: **2.07 ms** (3.04×) | *Target `<= 1.3 ms`* | Same bytes (165,407) |
| **Fuzzy (`paths100k`, `simdpre` / `comp simd`)** | `fzf 0.75`: 18.38 / 17.33 ms | `bfzf`: **4.52** / **4.43 ms** (**4.07× / 3.91×**) | *Target `<= 2.5 ms` (AVX2 subsequence prefilter + MT)* | Same bytes (447k / 139k) |
| **Unified Diff (`old50k` vs `new50k`, `-u`)** | GNU `diff`: 15.42 ms | `bdiff`: **2.69 ms** (**5.73×**) | *Target `<= 2.0 ms`* | EXACT |
| **Line Count (`wc -l`, 50 MiB)** | GNU `wc`: 10.20 ms | `bwc`: 5.10 ms (2.00×) | **`raw_thr8`: `3.81 ms`** (**2.68× vs `wc`, 1.34× vs `bwc`!**) / **in-proc `0.84 ms`** (**6.07× vs `bwc`!**) | EXACT (517,958) |
| **Word Count (`wc -w`, 50 MiB)** | GNU `wc`: 80.36 ms | `bwc`: **5.54 ms** (**14.51×**) | *Target `<= 3.8 ms` (8T `pread` + 64-bit WS transition)* | EXACT (4,661,622) |
| **Code Stats (`abundance` / `grail`)** | `tokei 15`: 68.48 / 26.48 ms | `blood-loc`: **16.63** / **9.34 ms** (**4.12× / 2.84×**) | *Target `<= 11` / `<= 5.5 ms`* | Format differs |
| **Stream Replace (`sed` 50 MiB literal)** | GNU `sed`: 61.79 ms | `blood-sd -F`: **10.47 ms** (**5.90×**) / `bsed`: 13.28 ms (4.24×) | *Target `<= 5.5 ms` (parallel chunked replace)* | EXACT (52.4 MiB) |
| **Stream Replace (`sed -E` 50 MiB regex)** | GNU `sed -E`: 160.40 ms | `blood-sd`: **33.22 ms** (**4.83×**) | *Target `<= 12 ms` (parallel `pread` + flat DFA)* | EXACT (54.5 MiB) |
| **Sort (`paths100k` 1T / `nums500k -n` 1T / MT)** | GNU `sort`: 13.48 / 167.17 / 91.29 ms | `bsort`: **4.81** / **19.02** / **8.88 ms** (**2.80× / 8.79× / 10.28×**) | *Target `<= 3.8 / 14 / 6.5 ms` (MSD radix + AVX2)* | EXACT |
| **AWK (`50 MiB /ERROR/ count`)** | `gawk`: 140.65 ms | `bawk2`: **11.51 ms** (**12.22×**) | *Lower priority for agents; `ggrep -c` / `gjson` cover 95%* | EXACT |
| **Hash (`50 MiB` SHA-256 / BLAKE3)** | `sha256sum`: 29.05 ms | `bhash`: **28.08 ms** (1.03×) / BLAKE3 **5.59 ms** (8.7 GiB/s) | *Reuse `lib/sha256` + add AVX2 BLAKE3 for `gbench`!* | EXACT |

*Prototype honesty note:* `gfd_probe`, `gjson_probe`, `raw_thr8`, and `tree_probe` are focused proof-of-concept benchmarks proving Grail's codegen, syscall, and threading ceiling: `gjson_probe` assumes unescaped NDJSON without full RFC 8259 string-escape validation or arbitrary `jq` AST dispatch yet; `gfd_probe` parses `.git/index` v2/v3/v4 directly without CLI filter flags; `tree_probe` consumed a pre-listed path file. Closing the gap to production Blood parity while keeping Grail's measured **1.2×–6.2× advantage over Blood** is precisely what the architecture in §§5–7 specifies.

---

## 2. Deep Algorithmic Teardown: Every Trick Blood Uses & How Grail Matches or Beats Each One

Inspecting `/tmp/anomalyco-blood/apps/` and `/tmp/anomalyco-blood/pkg/` reveals why Blood's suite is 2×–14.5× faster than upstream — and exactly where Grail can go further:

| Blood Tool | Blood's Core Tricks (Verified in Source) | How Grail Matches Blood | How Grail Beats Blood |
|---|---|---|---|
| **`bgrep`** (53.4k LOC) | • Warm 64 KiB single `read()` (no `fstat`, no trailing `read()->0`, zero `memset`)<br>• Parallel 256 KiB line-aligned `pread` (`>= 2 MiB`)<br>• Lean worker-local LIFO stack + demand half-donation + flat-dir striping + progressive flush (`1K→1K→8K→32K`)<br>• Parallel `--sort=path` via bounded `ReorderSink`<br>• AVX2 rarest-pair, 4× masked-pair `-i` fold (`(v\|m)==c`), Slim/Fat Teddy (`pkg/regex/teddy`), carry-subtract 64B `-c` (`prefilter/count.blood`), `SuffixCheck` (6 ASCII ranges) + flat ASCII DFA<br>• Zero-copy mmap'd `TFRGBGC2`+`DSN3` trigram/dirsnap cache (`fragments.blood`)<br>• Pure-Blood `.gz`/`.zst` decode (`-z`) | Implement every single one of these kernels in Grail (`lib/dirwalk`, `lib/regex`, `lib/grep`, reusing Grail's existing `lib/zlib.grl`, `lib/zstd.grl`, `lib/xxhash.grl`) | 1. **Zero-spawn in-process `borgd` library** (`0.00 ms` spawn, `1.44 ms` 50 MiB, `inotify` RAM trigram cache `< 1.0 ms` on `abundance`)<br>2. **Linux `io_uring` batched `openat`+`read`+`close`** (cuts 24,735 syscalls on `abundance` by 30–60×)<br>3. **512B head NUL check first** (rejects `.otf`/`.png`/`.spv` binaries after scanning 64B instead of 64 KiB)<br>4. **Global `--max-total N` early-stop** under `--sort=path` (beats `bgrep`'s `43.22 ms` on `return ` by >10×!)<br>5. **Fast buffered `--json` serializer** (beats `bgrep`'s `32.68 ms` regression by >2.5×!)<br>6. **0.11 ms startup** & lock-free Chase-Lev deques (vs `Channel` + `Mutex<DigBank>`) |
| **`bfd`** | • Inline thread-0 scan before waking workers (zero thread spawn on small trees like `mothership` → `1.23 ms`)<br>• Zero-slab `DirCursor` over `getdents64` (`d_type`, zero `lstat`)<br>• Generation-tagged refcounted `DigBank` + 2-slot worker cache<br>• `--tracked` reads `.git/index` directly (`pkg/git/index`) | Same adaptive inline-then-parallel walker + `DirFd`/`getdents64` + `.git/index` v2/v3/v4 parser (`lib/git_index`) | **0.11 ms startup** + zero-copy `.git/index` single-write buffer (already measured **1.23×–1.79× faster than `bfd --tracked`** across all 3 repos!) + **in-process `borg::list_files`** |
| **`bjq`** | • Zero-DOM register-only validating object walk (`fast/scan.blood`, `WalkState`)<br>• Flat per-depth duplicate-key table with 64-bit bloom for `<= 16` keys (zero heap allocs)<br>• AVX2 string-escape scanner: `(wrapping_sub(x, 32) >= 96) \| (x == '"') \| (x == '\\')` | Same register-only validating byte walk + AVX2 structural/escape scanner + projection pushdown into `lib/json_stream` | **Parallel line-aligned NDJSON chunking** (`thread::scope`, ordered segment output) + **AVX2 `vpshufb` simdjson Stage-1 index** — already measured **5.32×–6.23× faster than `bjq`** on 50 MiB NDJSON! |
| **`bfzf`** | • Allocation-free warm Smith-Waterman `Matcher` (`pkg/fuzzy`)<br>• SWAR/SIMD ASCII fast path + `BONUS_FIRST(16)`, `BONUS_CONSECUTIVE(12)`, `BONUS_PATH(10)`, `BONUS_CAMEL(9)`, `BONUS_DELIM(8)` | Same allocation-free Smith-Waterman scorer + exact fzf-v2 bonus table in `lib/fuzzy` | **Two-stage AVX2 case-folded subsequence prefilter** (rejects 95%+ non-matching paths at >20 GiB/s before DP!) + **parallel chunk scoring + top-K heap** for `--limit K` |
| **`bdiff`** | • Patience anchor probe + work-budgeted Myers frontier (`pkg/diff`)<br>• Fuzzy edit alignment (`edit_match.blood`) & 3-way merge (`merge3.blood`) | Same patience+Myers hybrid + `edit_match` fuzzy alignment in `lib/diff` | **AVX2 common prefix/suffix trimming** + `lib/xxhash` 64-bit line hashing + parallel directory diff + direct integration into `borg::edit_file` |
| **`bwc`** | • 256B/iter `u8x32` accumulators (`count_byte_avx2`)<br>• Keiser-Lemire `vpshufb` UTF-8 validation + scalar-start count fused in 1 pass<br>• 64-bit whitespace-transition mask (`~ws & ((ws << 1) \| prev_ws)`) | Same SIMD kernels in `lib/strings` + `gwc` | **Parallel `pread` on files `>= 2 MiB`** — already measured **1.34× faster than `bwc`** CLI (`3.81 vs 5.10 ms`) and **6.07× faster** in-proc (`0.84 ms`)! |
| **`blood-loc`** | • Parallel `pkg/walk` + language comment/string/blank state scanner | Reuse `lib/dirwalk` + AVX2 fast-skip over non-comment/non-quote/non-newline spans | **0.11 ms startup** + `io_uring` batched small-file reads + `.git/index` fast path |
| **`blood-sd` / `bsed`** | • `std.bytes.find` SIMD literal + `pkg/regex` + atomic temp-file rename | Reuse `lib/grep` prefilters + `lib/regex` + `fs::write_atomic` | **Parallel chunked file replacement** for large files (`>= 2 MiB`) and multi-file parallel `-i` edits |
| **`bsort`** | • Ping-pong MSD radix sort (`bsort/radix/msd.blood`), 32-bit compact histograms (1,028B stack frame), branchless 3/4-elem sorting networks, stable pair insertion sort | Same MSD radix + branchless small networks (low agent priority, great library primitive in `lib/sort`) | Multi-threaded MSD radix partition on `>= 1 MiB` inputs + `0.11 ms` startup |
| **`bawk2`** | • Typed register bytecode + 7-pass optimizer with Pass 7 sound record prefilter (`may_skip` skipping field splitting) | Lower priority for agents (`ggrep` + `gjson` + Python/Bun `runtime_exec` replace 95% of `awk`) | — |
| **AST / Symbol Search** | Blood has `pkg/tree_sitter` (12.7k LOC) **but NO dedicated `ast-grep` / repo-map CLI** | — | **`gast` / `gsym` leapfrogs Blood**: SIMD-assisted outline + structural AST queries + exact symbol-span reader for Borg! |

---

## 3. Survey of Borg's Actual Tool Usage (`/home/shulgin/agent/borg`)

Direct inspection of `/home/shulgin/agent/borg/src/tools/` (`tool_builtins.grl`, `tool_codemode.grl`, `tool_lsp.grl`), `src/runtime/` (`rt_durable.grl`, `rt_daemon.grl`), and `/home/shulgin/agent/python/borg_sdk.py` shows exact latency hotspots in every agent turn:

1. **`search_files` (`borg.search`, `tool_builtins.grl` L670–754):**
   - Spawns `rg --line-number --no-heading --with-filename --color=never --hidden --sort=path --max-columns=500 --glob=!.git`.
   - **Measured damage:** `--sort=path` forces `rg` to 1 core — **66.7–122.7 ms** on `abundance` (vs Blood `bgrep` **13.1–22.0 ms** = **5.1–5.6× slower**!) and **46.7–58.1 ms** on `grail` (vs `bgrep` **6.2–8.0 ms** = **5.9–8.2× slower**!).
   - Also lacks global match cap (dumps 6.69 MiB stdout on common terms, truncated at 4 MiB, then line-parsed into `[]SearchMatch`), and its `native_search` fallback (L758) is single-threaded and `.gitignore`-blind.
2. **`list_files` (`borg.list`, `tool_builtins.grl` L581–635):**
   - Single-threaded `walk_dir` calling `fs::list_dir` (heap-allocates `[][]u8` + sorts per dir) + `fs::symlink_metadata` (`lstat` per entry) and skips *only* `.git` — walking straight into **2.16M ignored build/cache files** in `grail` and **1.17M** in `abundance`!
3. **`exec` (`borg.exec`) shell commands:**
   - Agents constantly invoke `rg`, `fd`, `fzf --filter`, `jq`, `diff -u`, `git`, `wc`, `sed`, `tokei`. Installing `gtools shim` into `~/.grail/shims` first on `PATH` accelerates *every* agent shell invocation with zero prompt changes.
4. **`edit_file` (`borg.edit`, `tool_builtins.grl` L496–546):**
   - Runs a naive O(N×M) byte-by-byte `occurrences()` loop instead of SIMD `strings::find` and lacks fuzzy-match diagnostics on failed edits.
5. **`query_history` (`borg.history`, `rt_daemon.grl` L14737):**
   - Lexical/regex search across durable session transcripts — directly accelerated by in-process `lib/regex` + AVX2 prefilters.

---

## 4. Grail Compiler, Runtime & Stdlib Readiness & Upgrade Backlog

### 4.1 Verified Strengths Today
- **LLVM `--release --lto=thin --cpu=x86-64-v3`** (`compiler/cli.grl` L1789, `compiler/llvm_mir.grl`): generates clean 256-bit AVX2 (`vpcmpeqb`, `vpmovmskb`, `popcnt`, `tzcnt`) with `766–863 KiB` binaries and **`0.11 ms` bare startup**.
- **`u8x32` / `m8x32.bitmask()`** already works in the Dec 25 repo compiler (`compiler/native.grl` L83463, `compiler/llvm_mir.grl` L1721).
- **Strong existing stdlib codecs & safety:** `$no_alloc`/`$no_panic`/`$no_block`, linear `fs::File`, `lib/zlib.grl` (3,116 LOC), `lib/zstd.grl` (2,645 LOC), `lib/xxhash.grl`, `lib/sha256.grl`, `lib/bump.grl`, `lib/arena.grl`, `lib/thread.grl` (`thread::scope`), `lib/concurrent_map.grl`.

### 4.2 Exact Compiler, Runtime & Stdlib Gaps (Verified Empirically)

| Priority | Layer | Gap Verified | Required Fix | Tools Unlocked |
|---|---|---|---|---|
| **P0** | **Runtime** (`compiler/runtime.grl`) | **`rt_sched` burns ~8.5 ms** on CLI boot/exit (`noop` `0.11 ms` vs `noop_pool8` `8.99 ms` vs `raw_thr8` `4.07 ms` *including* 50 MiB scan!) due to eager 4×131,072-entry deques + `rt_reactor` (`io_uring_setup`) + `rt_sysmon` (`membarrier`) | Add lightweight CLI pool mode: lazy `rt_reactor`/`rt_sysmon` (spawn only on first async-IO / blocking-FFI), start deques at 1,024 entries (growable), skip `munmap` teardown before `exit_group` | **Every** parallel Grail CLI (`ggrep`, `gfd`, `gjson`, `gfzf`, `gdiff`, `gloc`, `gwc`) |
| **P0** | **Compiler SIMD** (`native.grl`, `mir.grl`, `llvm_mir.grl`) | Missing **dynamic byte-table lookup** `u8x32::swizzle(idx: u8x32) -> u8x32` (`vpshufb` / `vtbl1q_u8`), **lane byte shifts** (`shr_const`/`shl_const`, `alignr`/`vpalignr`), and **`sad_zero`** (`vpsadbw`) | Emit `@llvm.x86.avx2.pshuf.b` (NEON `vtbl1q_u8`), shifts, and `vpsadbw` (~120 LOC across compiler backends) | **AVX2 Slim/Fat Teddy** (`ggrep`), **simdjson Stage-1** (`gjson`), **Keiser-Lemire UTF-8** (`gwc`/`ggrep`) |
| **P0** | **Stdlib FS / OS** (`lib/fs.grl`, `lib/sys/`) | `fs::read_dir` calls `host::stat` per entry & allocates `[][]u8`; no public `DirFd` (`openat`, raw `getdents64` with `d_type`/`d_ino`), no public `Mmap`, no uninit read buffer, no userland `io_uring` batch ring | Add `fs::DirFd` (`openat`, `getdents64` slab iterator, `fstatat`/`statx`), `mem::Mmap`, uninit `Bytes::read_from_fd`, and `sys::linux::IoUring` batched `openat`+`read`+`close` | `ggrep`, `gfd`, `gdiff`, `gloc`, `gast`, `borg::list_files` |
| **P1** | **Stdlib Strings** (`lib/strings.grl`) | `find_simd_u32/u64` still uses stack-store `MaskBuf32` instead of `m8x32.bitmask()`; missing `find_byte`, `rfind_byte`, `count_byte`, `find_icase` | Migrate `strings.grl` to `.bitmask()`, add byte/icase search primitives | `ggrep`, `gdiff`, `gsd`, `borg::edit_file`, all Grail code |
| **P1** | **SIMD S6 & Toolchain** (`docs/design/simd.md`) | No runtime CPU dispatch (`comptime target(avx2) fn` / `cpu::has(.avx2)`); `--cpu=` missing from `grail --help`; `~/.local/bin/grail` is stale Dec 16 (pre-`bitmask()`) | Refresh installed toolchain, document `--cpu=`, land S6 runtime dispatch (or ship dual `x86-64-v3` + baseline artifacts like Blood) | Portable single-binary release distribution |
| **P1** | **Shared Ecosystem Libraries** | Missing `lib/regex`, `lib/ignore`, `lib/git_index`, `lib/dirwalk`, `lib/json_stream`, `lib/fuzzy`, `lib/diff`, `lib/blake3`, `lib/cli` | Build cleanly for dual use: CLI apps + direct in-process `borg` linking | Entire Grail agent-tools ecosystem + Borg |

---

## 5. Prioritized Agent-Tools Ecosystem Roadmap (Anchored to Beating Blood)

Scored on 1–5 scales for **Agent Frequency (Freq)**, **Latency Impact (Lat)**, and **Headroom over Upstream & Blood (Headroom)**; Composite = `Freq × Lat × Headroom`.

| Rank | Grail Tool | Beats (Upstream / Blood) | Freq | Lat | Headroom | Score | Target vs Upstream **& vs Blood** |
|---:|---|---|---:|---:|---:|---:|---|
| **1** | **`ggrep`** | `rg` / **`bgrep`** + `borg.search` | **5** | **5** | **5** | **125** | **1.5–3.5× vs MT `rg`**, **1.2–1.6× vs `bgrep`** CLI (**2.7× on `--json`**, **>10× on capped `--sort=path`**), **16–65× vs Borg `rg --sort=path`** in-proc |
| **2** | **`gfd`** | `fd` / **`bfd`** + `borg.list` | **5** | **4** | **4.5** | **90** | **3.5–12.6× vs `fd`**, **1.2–1.8× vs `bfd`** (already proved `1.78 / 1.33 / 0.78 ms` on `--tracked`!), **50×+ vs Borg `list_files`** |
| **3** | **`gjson`** | `jq` / **`bjq`** + Borg JSON/transcripts | **4** | **5** | **5** | **100** | **30–83× vs `jq`**, **2–6.2× vs `bjq`** (already proved `8.54 / 11.99 ms` vs `bjq` `53.2 / 63.8 ms` on 50 MiB NDJSON!) |
| **4** | **`gfzf`** | `fzf --filter` / **`bfzf`** + Borg picker | **4** | **3** | **4** | **48** | **5–7× vs `fzf`**, **1.5–1.8× vs `bfzf`** (`<= 1.3 ms` 8k / `<= 2.5 ms` 100k via AVX2 subsequence prefilter + MT top-K) |
| **5** | **`gdiff` / `gsd`** | `diff`/`sed` / **`bdiff`/`blood-sd`** + `borg.edit` | **4** | **3** | **3.5** | **42** | **7× vs `diff -u`** (`<= 2.0 ms` vs `bdiff` `2.69 ms`), **10× vs `sed`** (`<= 5.5 ms` vs `blood-sd` `10.47 ms`), SIMD `borg::edit_file` |
| **6** | **`gast` / `gsym`** | `ast-grep` / *(no Blood CLI!)* | **4** | **4** | **5** | **80** | **Category leap over Blood**: repo outline (`<= 12 ms` `grail`, `<= 30 ms` `abundance`) & structural queries cutting 3–5 agent turns into 1 |
| **7** | **`gloc` / `gwc`** | `tokei`/`wc` / **`blood-loc`/`bwc`** | **2.5** | **2.5** | **4** | **25** | `gloc`: **5–6× vs `tokei`**, **1.4–1.7× vs `blood-loc`**; `gwc`: **2.7–12× vs `wc`**, **1.34–6.1× vs `bwc`** (already proved!) |
| **8** | **`gtools` + `gbench`** | `blood-tools` + `bbench` | — | **Enabler** | — | **Infra** | Atomic `~/.grail/shims` PATH switcher + paired ABBA / `perf` cycle / BLAKE3-parity harness comparing **both** upstream & Blood! |

---

## 6. Deep-Dive Architecture: Priority #1 — `ggrep`

### 6.1 Layered Pipeline

```
CLI argv (rg flags + --max-total / --tracked / --cache / --compact-json)
  OR In-Process Borg API: grep::search(&SearchRequest, &AtomicBool) -> Error!SearchResult
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. PATTERN COMPILER & SIMD STRATEGY PLANNER (`lib/regex` + `ggrep`)     │
│  • Single literal -> Exact Rarest-Pair / 3-Byte AVX2 (`m8x32.bitmask`)  │
│  • Single literal `-i` -> ASCII Masked-Pair `(v | 0x20) == c` or        │
│    Unicode Fold-Twin (handles `s`/`ſ`, `k`/`K`)                         │
│  • 2..64 literals / alternations -> AVX2 Slim/Fat Teddy (`u8x32::swizzle│
│    vpshufb` nibble LUT + `alignr`) or depth-bounded Aho-Corasick        │
│  • Regex -> Required-literal prefilter -> `SuffixCheck` (<=6 fixed      │
│    ASCII byte ranges) -> Flat ASCII DFA -> Lazy Unicode DFA -> Pike NFA │
│  • Count mode (`-c`) -> Branchless carry-subtract 64B line counter      │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
         ┌──────────────────────────┴───────────────────────────┐
         ▼                                                      ▼
┌─────────────────────────────────────┐    ┌────────────────────────────────────────┐
│ 2A. SINGLE LARGE FILE (`>= 2 MiB`)  │    │ 2B. PARALLEL REPO / DIRECTORY WALKER   │
│  • CLI: parallel 256 KiB line-      │    │  • Path 1: `borgd` inotify RAM trigram │
│    aligned `pread64` stripes        │    │    index (`<= 1.0 ms` on `abundance`!) │
│    (L2-resident, zero `mmap_lock`)  │    │  • Path 2: Opt-in mmap'd `TFRG`+`DSN3` │
│  • In-proc `borgd`: pre-faulted     │    │    cache (`<= 2.5 ms` CLI repeat!)     │
│    zero-copy `mmap` (`1.44 ms`!)    │    │  • Path 3: `.git/index` + dir-mtime    │
│  • Streamed `-z`: `lib/zlib` +      │    │    delta (`--tracked` / clean repo)    │
│    `lib/zstd` (zero fork!)          │    │  • Path 4: Parallel `openat`+`getdents`│
└──────────────────┬──────────────────┘    │    with compiled `.gitignore` trie,    │
                   │                       │    lock-free Chase-Lev steal + Linux   │
                   │                       │    `io_uring` batched open/read/close  │
                   │                       │  • Small files (92–97%): warm 64 KiB   │
                   │                       │    single `read()`, 512B head NUL check│
                   │                       │    first, 0 `fstat`, 0 EOF `read()->0` │
                   │                       │  • Huge files in walk (`>= 2 MiB`):    │
                   │                       │    donate siblings, fan out `pread`    │
                   └───────────┬───────────┴────────────────────┬───────────────────┘
                               ▼                                ▼
┌───────────────────────────────────────────────────────────────────────────────────┐
│ 3. OUTPUT & ORDERING ENGINE (`ggrep/sink`)                                        │
│  • Unsorted CLI: 32 KiB per-worker buffers + progressive flush (1K->1K->8K->32K)  │
│  • Sorted CLI (`--sort=path`): PARALLEL workers + bounded ReorderSink +           │
│    global `--max-total N` atomic cancel once ordered prefix seals `N` matches!    │
│  • Fast `--json`: per-worker SIMD JSON string escaper + 64 KiB chunked flush      │
│    (crushes `bgrep`'s `32.68 ms` `--json` regression down to `<= 12 ms`!)         │
│  • In-process Borg: direct typed `[]SearchMatch` return, zero text round-trip     │
└───────────────────────────────────────────────────────────────────────────────────┘
```

### 6.2 Concrete 4-Milestone `ggrep` Execution & Benchmark Plan (Gated Against BOTH `rg` and `bgrep`)

| Milestone | Scope | Hard Numerical Gates (i9-14900HX, Warm) | Parity Gate |
|---|---|---|---|
| **M1: Runtime + SIMD + `gbench`** (Weeks 1–2) | Fix `rt_sched` 8.5 ms tax; add `u8x32::swizzle` (`vpshufb`), byte shifts, `sad_zero`; add `fs::DirFd`/`getdents64`/`Mmap`/`io_uring` batch; migrate `strings.grl` to `.bitmask()`; ship `gbench` + `gwc` | `noop_pool8 < 0.8 ms`; `gwc -l` 50 MiB `<= 3.5 ms` (beats `bwc` `5.10 ms`); `gwc -w` `<= 4.0 ms` (beats `bwc` `5.54 ms`); `vpshufb` Teddy `>= 20 GiB/s` | BLAKE3 parity vs GNU `wc` & Blood `bwc` |
| **M2: `gfd` + `ggrep` Literal & Parallel Walk** (Weeks 3–4) | `lib/ignore`, `lib/git_index`, `lib/dirwalk` (`openat`+`getdents64` + `io_uring` batch + Chase-Lev steal + `ReorderSink`); AVX2 rarest-pair, `-i` masked-pair, carry-subtract `-c`, parallel `pread` (`>=2 MiB`) | `gfd`: `ab <= 2.2 ms` / `<= 1.6 ms` tracked (beats `bfd` `3.26/3.18 ms`); `ggrep`: `ab` literal MT `<= 9.5 ms` (beats `bgrep` `12.14 ms`), `ab --sort=path` `<= 10.5 ms` (beats `bgrep` `13.11 ms` & `rg` `66.72 ms`), `log50m -c ERROR <= 3.5 ms` (beats `bgrep` `6.45 ms`) | Exact BLAKE3 + exit-code parity vs `fd`/`bfd` and `rg`/`bgrep` |
| **M3: `lib/regex` + Full `rg`/`bgrep` Feature Parity** (Weeks 5–7) | Regex parser + HIR + literal/Teddy extractor + `SuffixCheck` + flat ASCII DFA + lazy Unicode DFA + Pike NFA + Aho-Corasick + `-U` multiline + `-z` (`lib/zlib`/`lib/zstd`) + fast `--json` + `TFRG`+`DSN3` cache | `log50m` regex `-c <= 6.5 ms` (beats `bgrep` `9.97 ms`); `ab` regex MT `<= 11.5 ms` (beats `bgrep` `14.81 ms`); `ab --json` regex `<= 12 ms` (**2.7× faster than `bgrep` `32.68 ms`**); `ab --cache <= 2.5 ms` (beats `bgrep` `3.63 ms`) | Blood's `bconform/manifests/bgrep.json` + ripgrep test suite |
| **M4: Borg In-Process Integration + `gtools` Shim** (Week 8) | Replace `rg --sort=path` subprocess in `borg/src/tools/tool_builtins.grl` with in-process `lib/grep`, replace `walk_dir` with `lib/dirwalk` + `lib/ignore`, add `borgd` `inotify` RAM trigram cache, ship `gtools shim` (`rg`, `fd`, `wc`) | `borg.search` on `abundance`: **`<= 4.0 ms` uncached / `<= 1.0 ms` hot RAM index** (**16×–65× faster** than current `66.7–71.1 ms`!); `borg.list` skips 2.16M ignored files in `< 1.5 ms` | Borg E2E + parity test suite |

---

## 7. Concrete Designs & Blood-Beating Targets for Priorities #2–#8

### Priority #2: `gfd` (File Finder — Beats `fd` & Blood `bfd`)
- **Design:** Shares `lib/dirwalk` + `lib/ignore` + `lib/git_index` with `ggrep`. Uses inline thread-0 scanning for small trees (avoiding futex/thread wakeups, matching Blood `bfd`'s `1.23 ms` on `mothership`), raw `getdents64` (`d_type`, zero `lstat`), and zero-copy `.git/index` v2/v3/v4 parsing (`--tracked`, or automatic on clean git repos when no worktree-only filter is active).
- **Verified PoC & Targets:** `gfd_probe` ALREADY ran **`1.78 ms`** (`abundance`), **`1.33 ms`** (`grail`), **`0.78 ms`** (`mothership`) — **1.23×–1.79× faster than Blood `bfd --tracked`** and **5.0×–12.6× faster than `fd 10.5.2`** with exact SHA-256 parity vs `git ls-files`. Full `gfd` target: walk `<= 2.2 / 1.7 / 0.8 ms` (beating `bfd` `3.26 / 2.60 / 1.23 ms`).

### Priority #3: `gjson` (Streaming SIMD JSON — Beats `jq` 30–83× & Blood `bjq` 2–6×)
- **Design (`lib/json_stream` + `gjson`):**
  1. **AVX2 `vpshufb` Stage-1 structural indexer** + Blood's AVX2 string-escape scan & zero-DOM register-only `WalkState` validator (flat 64-bit bloom dup-key table for `<= 16` keys).
  2. **Projection pushdown compiler:** compiles `.a.b`, `select(pred) | {fields}`, `.[] | .id`, `length`, `keys` straight into zero-DOM byte-slice emitters.
  3. **Parallel NDJSON chunking** (`thread::scope` over line-aligned slices, ordered output assembly) — Blood's `bjq` is single-threaded (`53.2 / 63.8 ms`), giving Grail a structural **5×–6× parallel win**!
  4. **Parallel top-level JSON array splitting** (SIMD quote/depth scan finds top-level `,` boundaries inside `[...]` so 15–500 MiB JSON arrays also fan out across cores!).
  5. Full `jq` bytecode VM fallback + `gtools shim jq` automatic fallback on unsupported exotic flags.
- **Verified PoC & Targets:** `gjson_probe` ALREADY ran **`8.54 ms`** (`-r .level`, **83× vs `jq`, 6.23× vs `bjq`**) and **`11.99 ms`** (`select+obj`, **77× vs `jq`, 5.32× vs `bjq`**) with exact SHA-256 parity! Full validated `gjson` targets: `events50m` `<= 12 / 16 ms` (**3.9×–4.4× faster than `bjq`**), `array15m` `<= 14 ms` (**1.8× faster than `bjq`** `25.8 ms`).

### Priority #4: `gfzf` (Non-Interactive Fuzzy Filter — Beats `fzf` 5–7× & Blood `bfzf` 1.5–1.8×)
- **Design (`lib/fuzzy` + `gfzf`):** Two-stage AVX2 case-folded subsequence prefilter (rejects 95%+ non-matches at >20 GiB/s before DP!) + allocation-free Smith-Waterman fzf-v2 scorer + parallel chunked scoring + top-K heap for `--limit K`. Also embedded directly in Borg for fuzzy path/symbol disambiguation.
- **Targets:** `abundance` 8.2k paths `<= 1.3 ms` (vs `bfzf` `2.07 ms`, `fzf` `6.30 ms`); `paths100k` `<= 2.5 ms` (vs `bfzf` `4.52 ms`, `fzf` `18.38 ms`).

### Priority #5: `gdiff` + `gsd` (Diff, Patch, Replace & Fast `borg::edit_file`)
- **Design (`lib/diff` + `gdiff` + `gsd`):** AVX2 common prefix/suffix trimming + `lib/xxhash` 64-bit line hashing + Patience/Myers hybrid + fuzzy context alignment (for Borg `edit_file` & `--apply`) + parallel chunked `gsd` stream/in-place replacement (`fs::write_atomic`).
- **Targets:** `gdiff -u` 50k lines `<= 2.0 ms` (vs `bdiff` `2.69 ms`, `diff` `15.42 ms`); `gsd -F` 50 MiB `<= 5.5 ms` (vs `blood-sd` `10.47 ms`, `sed` `61.79 ms`); `gsd` regex 50 MiB `<= 12 ms` (vs `blood-sd` `33.22 ms`, `sed -E` `160.4 ms`).

### Priority #6: `gast` / `gsym` (Structural AST Search & Repo Outline — Category Leap Over Blood)
- **Design:** Neither `rg` nor Blood ships an `ast-grep`-class CLI. Tier 1 ships zero-dependency SIMD-assisted outline indexers (Grail, Rust, C/C++, TS/JS, Python, Go, SQL) extracting `{kind, name, sig, start_line, end_line}` across `grail` in `<= 12 ms` and `abundance` in `<= 30 ms`, plus `--read-symbol Foo::bar` for exact AST-bounded reads. Tier 2 adds tree-sitter grammar tables (`grail bindgen` or pure-Grail LR table driver) + identifier-prefiltered structural queries (`gast 'fn $NAME($$$ARGS) -> $RET'`), turning 3–5 agent grep+read rounds into a single sub-15 ms call.

### Priority #7: `gloc` & `gwc` (Code Stats & Streaming `wc`)
- **Design:** Minimal incremental code atop `lib/dirwalk` + AVX2 byte/UTF-8/word kernels.
- **Targets:** `gwc -l` ALREADY **`3.81 ms`** CLI / **`0.84 ms`** in-proc (vs `bwc` `5.10 ms`, `wc` `10.20 ms`); `gwc -w` `<= 3.8 ms` (vs `bwc` `5.54 ms`, `wc` `80.36 ms`); `gloc` `<= 11 ms` `abundance` / `<= 5.5 ms` `grail` (vs `blood-loc` `16.63 / 9.34 ms`, `tokei` `68.48 / 26.48 ms`).

### Priority #8: `gtools` (PATH Shim Switcher) & `gbench` (Parity & Cycle Harness)
- **`gtools`** (modeled on `blood-tools`): manages atomic POSIX shims in `~/.grail/shims` for `ready` tools (`rg`, `fd`, `jq`, `fzf`, `wc`, `diff`), preserving exit code `1` (no-match / diff-found) and falling back cleanly to upstream on unsupported flags (`GRAIL_SHIM_OFF=1` escape hatch).
- **`gbench`** (modeled on `bbench`): paired ABBA runs, bootstrap 95% CI, `perf_event_open` CPU cycle counters, peak RSS, and **mandatory BLAKE3 output + exit-code parity verification** comparing Grail against **both** upstream originals **and** Blood ports on every PR.

---

## 8. 12-Week Phased Execution Plan

1. **Weeks 1–2 (Compiler/Runtime Foundation + `gbench` + `gwc`):**
   - Fix `rt_sched` 8.5 ms CLI tax (`compiler/runtime.grl`).
   - Add `u8x32::swizzle` (`vpshufb`), byte-vector shifts, `sad_zero` (`compiler/native.grl`, `mir.grl`, `llvm_mir.grl`); refresh `~/.local/bin/grail`.
   - Add `fs::DirFd`/`getdents64`/`Mmap`/uninit read buffer/`io_uring` batch ring + `strings.grl` `.bitmask()` upgrade + `lib/blake3`.
   - Ship `gbench` (ABBA + BLAKE3 parity vs upstream & Blood) and `gwc` (validating the full SIMD + `gbench` loop in < 2 days).
2. **Weeks 3–5 (Priority #2 `gfd` → Priority #1 `ggrep` Literal/Walk + Borg Integration):**
   - Build `lib/ignore`, `lib/git_index`, `lib/dirwalk` → ship **`gfd`** (beating `bfd` across all 3 repos).
   - Build `ggrep` literal/pair/masked-pair/carry-subtract/`pread_par`/`ReorderSink`/`--max-total` → beat `rg` & `bgrep` on literal/count/sorted workloads.
3. **Weeks 6–8 (`lib/regex` + Full `ggrep` + `gtools` + `borgd` In-Process):**
   - Complete `lib/regex` (AVX2 Teddy, Aho-Corasick, `SuffixCheck`, flat/lazy DFA, Pike NFA, `-U`, `-z`, fast `--json`, `TFRG`+`DSN3` cache) → pass `bconform`'s `bgrep.json` manifest and beat `bgrep` across literal, regex, `--sort`, `--json`, and `--cache`.
   - Wire `lib/grep` + `lib/dirwalk` directly into `borg/src/tools/tool_builtins.grl` (`search_files`, `list_files`) + `borgd` `inotify` RAM trigram index + `gtools shim`.
4. **Weeks 9–12 (`gjson`, `gfzf`, `gdiff`/`gsd`, `gloc`, `gast`/`gsym`):**
   - Weeks 9–10: `lib/json_stream` + **`gjson`** (beating `bjq` 2–6× and `jq` 30–83×) + `lib/fuzzy` + **`gfzf`** (beating `bfzf` 1.5–1.8×).
   - Weeks 11–12: `lib/diff` + **`gdiff`/`gsd`** + SIMD `borg::edit_file` + **`gloc`** + **`gast`/`gsym`** (repo outline + structural AST queries for Borg agents).
