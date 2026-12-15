# Simplification: build and execution speed

On this machine, moving from `200d2fd9` (A) to `16d1bd2bc` (B) changed the
median **build time by −1.21%** and **execution time by +0.60%** across cases. These are unweighted
medians of the nine paired changes below, not a total workload time. There is no clear
suite-wide shift. The one case with different instructions, `strings`, took **9.36%
less time** to run and had 1,562 fewer bytes of code. This compares the compiler and
library together, not the effect of a single [simplification](simplification.md).

## Measurements

A and B are median wall times in **milliseconds**. Δ is the median of `100 × (B/A − 1)`
within pairs; negative means faster. Brackets show the middle 50% of the paired
changes (inclusive quartiles), not confidence intervals. A ratio of the two separate
medians need not agree with the paired change. For example, `json` builds had a lower
B median but a positive paired change and substantial spread.

| Case | Build A | Build B | Paired Δ % [Q1, Q3] | Run A | Run B | Paired Δ % [Q1, Q3] | .text bytes A → B |
|---|---:|---:|---:|---:|---:|---:|---:|
| `strings` | 756.9 | 738.9 | -1.21 [-5.44, +7.36] | 655.5 | 606.6 | -9.36 [-12.14, -3.98] | 369,734 → 368,172 |
| `fnv` | 543.9 | 507.4 | -5.07 [-7.64, +2.48] | 630.6 | 640.2 | +0.60 [-7.34, +3.98] | 305,900 → same |
| `sieve` | 615.1 | 614.1 | -0.08 [-0.49, +14.64] | 1155.3 | 1147.4 | -0.23 [-5.57, +7.47] | 305,967 → same |
| `sort` | 696.9 | 687.0 | -1.48 [-5.28, +3.75] | 1290.7 | 1325.9 | +0.69 [-3.77, +3.07] | 306,690 → same |
| `nbody` | 459.0 | 442.9 | -4.14 [-6.34, +1.17] | 202.0 | 214.3 | +2.13 [+0.07, +7.91] | 308,338 → same |
| `hashmap` | 473.6 | 481.1 | +4.13 [-4.18, +7.08] | 269.1 | 272.1 | +2.36 [-1.10, +8.42] | 331,424 → same |
| `bintrees` | 472.8 | 457.3 | -3.28 [-6.75, -1.26] | 613.3 | 545.3 | -3.56 [-19.94, +3.07] | 307,846 → same |
| `json` | 762.7 | 693.7 | +7.79 [-2.68, +35.48] | 480.5 | 418.3 | -7.10 [-14.16, +8.43] | 411,544 → same |
| `iterchain` | 778.7 | 745.3 | +5.14 [-18.99, +14.85] | 598.7 | 617.0 | +4.27 [+0.49, +41.76] | 330,030 → same |

## Compiler self-check

The candidate checked its own compiler in **17.28 s** versus **35.79 s** for the
baseline (medians). The paired change was **−53.63%** [−58.85%, −50.48%]. Every
pair favored B, including both run orders. This measures the cost of checking
each version's actual sources, not a fixed-input front-end speedup or a build.

| Order | A (s) | B (s) |
|---|---:|---:|
| AB | 37.44 | 18.54 |
| BA | 33.90 | 17.12 |
| AB | 36.50 | 18.07 |
| BA | 40.32 | 17.43 |
| AB | 35.08 | 11.98 |
| BA | 32.22 | 13.03 |

As a fixed-input sanity check, the old compiler and final compiler (`69157c47d`)
checked **the same B tree** in 18.72 s and 17.64 s respectively. This was one run
apiece, old first, pinned to CPU 6 with one job and `--check --module-root lib`.
Use all `compilerSources` paths from `tools/native.mjs` for this control, including
`lib/xxhash.grl` and `lib/bytes.grl`. This suggests the large difference above is
mostly in the work the sources demand, not a general compiler speedup. One control
pair is insufficient to estimate a fixed-input speed change.

## Output and generated code

Every timed invocation exited successfully. The 26 executions per case (including warm-ups)
produced byte-identical, nonempty stdout and empty stderr. Each compiler produced
stable linked `.text` over all 11 builds per case. “Same” means identical bytes, not
just the same size.

- For `fnv`, `sieve`, `sort`, `nbody` and `bintrees` even the final ELF files matched.
  The final `hashmap`, `json` and `iterchain` binaries each differed only in one byte:
  the A/B directory in a `lib/hash.grl` diagnostic. The execution differences in
  those eight cases, including +4.27% on `iterchain`, are a measure of shared-host
  variability, not evidence of faster or slower generated instructions.
- `strings` splits a million lines and their fields. The revised library searches
  from an offset using `find_byte`. In `nm -S` output the byte-slice `split` shrank
  from 2,533 to 1,490 bytes and the new `find_from` occupied 672 bytes. The observed
  runtime change is consistent with less work on this path; size alone cannot
  attribute the speedup.

One further untimed build of each case with the formatter update (`69157c47d`,
`final4`) produced identical `.text` to B in all nine cases. The timings above are
for `16d1bd2bc`, not the later compiler.

## What was timed

- Linux x86-64, Ryzen 9 7900X, performance governor, one logical CPU (9), one job.
  Both compilers were native bootstrap builds, not release builds. A was `200d2fd9`;
  B was `16d1bd2bc`. The two trees were copied to separate directories on the same
  filesystem before timing. Each used its own compiler,
  runtime and standard library with `GRAIL_HOME=$PWD`.
- All nine benchmark files were byte-identical between A and B. Both used the corrected
  `bench/strings.grl`: `split("\n")` and `split(",")` instead of byte literals, which
  the baseline rejects on text. Staging each source as `entry.grl` prevents a benchmark
  named after a library (such as `hashmap`) from shadowing its import.
- **Build:** whole-program native build through linking, checked overflow, no build
  cache, fresh output directory. **Run:** execute the last binary without arguments,
  including startup and captured output. **Check:** check the compiler sources in
  `tools/native.mjs` order, without code generation. This last test measures each
  version checking itself (191,393 vs 191,477 lines in 26 explicit files, plus imports),
  not two compilers checking a fixed source tree.
- Discard one warm-up pair per phase, then measure 10 build pairs, 12 run pairs
  or 6 check pairs. Alternate AB/BA and reverse the first order for each
  successive case. Monotonic wall clock around each process; no outlier removal.
  Only the build and check include compiler startup. Input copying, code comparison
  and output checks are outside the timed interval. The machine was shared, not idle.

## Reproduce

Use `bun tools/native.mjs build` in each checkout (with `GRAIL_COMPILER` unset). The SHA-256
identities are below; the source digest is over the concatenated explicit check inputs in order.

```text
A grail    deb4018081797b95871fd8a21f690a82a23b57d000151982ded4e4e20b381c91
B grail    aa49db67b033439b1df5f6b4ba987048a6d844d51ed04533792fab426dd8c534
A sources  95523bdfa918b57697a7126d7e8e3c4fc7d9a96892db52f48462c1497252ae6c
B sources  d46ea2abda003652bf927cc5672b78e17b2786e21e56468fe8d0eea446a9b69a
```

From a clean checkout of `16d1bd2bc`, run this with Bun, Python 3 and GNU objcopy.
Choose another available CPU if needed. The scratch directory retains raw times
in milliseconds and the binaries.

```sh
set -eu
base=$(mktemp -d)
git worktree add --detach "$base" 200d2fd9
unset GRAIL_COMPILER
mkdir -p .work/simp
cp "$(cd "$base" && bun tools/native.mjs build | tail -1)" .work/simp/base
cp "$(bun tools/native.mjs build | tail -1)" .work/simp/candidate
python3 - "$base" <<'PY'
import hashlib, json, os, shutil, subprocess, sys, tempfile, time
from pathlib import Path
from statistics import median, quantiles

root = Path(tempfile.mkdtemp(dir='.work/simp')).resolve()
print(root, flush=True)
for side, tree, tool in [('A', sys.argv[1], 'base'), ('B', '.', 'candidate')]:
    d = root / side
    for sub in ('lib', 'compiler', 'bench'):
        shutil.copytree(Path(tree) / sub, d / sub)
    shutil.copy2('.work/simp/' + tool, d / 'grail')
    shutil.copyfile('bench/strings.grl', d / 'bench/strings.grl')

os.sched_setaffinity(0, {9})
modules = ('native lexer ownership machine optimize llvm ir fncache jobs asm_x86 '
           'asm_a64 asm_rv64 elf coff macho fmt explain bindgen pkg docgen verify '
           'interp validate cli runtime os-linux').split()
inputs = [f'compiler/{m}.grl' for m in modules]
cases = 'strings fnv sieve sort nbody hashmap bintrees json iterchain self'.split()
for i, name in enumerate(cases):
    if name != 'self':
        source = f'bench/{name}.grl'
        assert (root / 'A' / source).read_bytes() == (root / 'B' / source).read_bytes()
    phases = [('check', 6)] if name == 'self' else [('build', 10), ('run', 12)]
    expected, hashes = None, {}
    for phase, count in phases:
        pairs = []
        for j in range(count + 1):
            ms = {}
            for side in ('AB' if (i + j) % 2 == 0 else 'BA'):
                d = root / side
                dst = d / name
                env = dict(PATH=os.environ['PATH'], LC_ALL='C', HOME=str(d), PWD=str(d),
                           GRAIL_HOME=str(d), GRAIL_JOBS='1', GRAIL_CACHE_DIR=str(dst / 'cache'))
                if phase != 'run':
                    if dst.exists():
                        shutil.rmtree(dst)
                    dst.mkdir()
                if phase == 'build':
                    shutil.copyfile(d / source, dst / 'entry.grl')
                    cmd = ['./grail', 'build', '--no-cache', '--overflow=checked',
                           f'{name}/entry.grl', '-o', f'{name}/prog']
                elif phase == 'check':
                    cmd = ['./grail', '--check', '--module-root', 'lib', 'self/check.s', *inputs]
                else:
                    cmd = [f'./{name}/prog']
                start = time.perf_counter_ns()
                p = subprocess.run(cmd, cwd=d, env=env, capture_output=True)
                ms[side] = (time.perf_counter_ns() - start) / 1e6
                if p.returncode:
                    raise RuntimeError(cmd, p.stdout, p.stderr)
                if phase == 'build':
                    subprocess.run(['objcopy', '-O', 'binary', '-j', '.text',
                                    dst / 'prog', dst / 'code'], check=True)
                    digest = hashlib.sha256((dst / 'code').read_bytes()).digest()
                    assert hashes.setdefault(side, digest) == digest
                elif phase == 'run':
                    if expected is None:
                        expected = p.stdout
                    assert p.stdout == expected and expected and not p.stderr
            if j:
                pairs.append(ms)
        (root / f'{name}-{phase}.json').write_text(json.dumps(pairs))
        delta = [100 * (p['B'] / p['A'] - 1) for p in pairs]
        print(name, phase, *(median(p[s] for p in pairs) for s in 'AB'),
              quantiles(delta, n=4, method='inclusive'), flush=True)
        if phase == 'build':
            print('text', *((root / s / name / 'code').stat().st_size for s in 'AB'),
                  hashes['A'] == hashes['B'])
PY
git worktree remove "$base"
```
Compare whole binaries with `cmp -l A/CASE/prog B/CASE/prog` in the printed
scratch directory, and symbol sizes with `nm -S A/strings/prog` and the B equivalent.
For the formatter cross-check, copy B to a separate sibling directory, replace
`grail` with the build from `69157c47d`, and repeat the build and `objcopy`
commands once per case with fresh output directories. Compare each `code` file
against B with `cmp`.
