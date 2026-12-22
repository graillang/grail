#!/usr/bin/env python3
"""Phase 7 differential prover oracle (docs/design/design-completion.md L242).

Generates deterministic `$no_panic` Grail programs across 6 arithmetic/bounds families
(both genuinely safe and subtly unsafe off-by-one/overflow variants) and compares
Grail's built-in prover against an external Z3 BitVec(64) oracle.

Invariants:
  1. SOUNDNESS (always enforced): If Grail accepts a `$no_panic` function that Z3 proves
     has a counterexample (bounds or overflow violation), exit 1 immediately with the
     Z3 counterexample model and program source.
  2. NO CRASHES: The compiler must exit 0 or 1 on every generated program.
  3. COMPLETENESS (optional `--min-completeness P`): Fraction of Z3-safe programs that
     Grail also proves check-free.

Usage:
  uv run --with z3-solver python3 tools/z3-prover-oracle.py [--count 100] [--seed 20261222] [--min-completeness 0.0]
"""
import argparse
import os
import random
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

try:
    import z3
except ImportError:
    sys.stderr.write("z3-solver not installed; run via: uv run --with z3-solver python3 tools/z3-prover-oracle.py\n")
    sys.exit(2)

# Grail caps allocation / slice lengths well below 2^63 (max 2^47 elements on 64-bit).
MAX_ALLOC_LEN = (1 << 47)


def u64(name):
    return z3.BitVec(name, 64)


def add_no_ov(a, b):
    return z3.BVAddNoOverflow(a, b, signed=False)


def mul_no_ov(a, b):
    return z3.BVMulNoOverflow(a, b, signed=False)


def z3_is_safe(assumptions, obligations):
    """Returns (is_safe: bool, model_str: str | None).
    Safe iff there is NO assignment satisfying `assumptions` and violating ANY obligation.
    """
    s = z3.Solver()
    s.set("timeout", 3000)
    for a in assumptions:
        s.add(a)
    # First check assumptions are satisfiable (avoid vacuous proofs)
    if s.check() != z3.sat:
        return (None, "vacuous assumptions")
    s.add(z3.Not(z3.And(*obligations)))
    res = s.check()
    if res == z3.unsat:
        return (True, None)
    if res == z3.sat:
        return (False, str(s.model()))
    return (None, f"z3 {res}")


def gen_linear_offset(rng, idx):
    """base + i + off < v.len() under base + n <= v.len() && i < n (plus unsafe mutations)."""
    off = rng.choice([0, 1, 2])
    slack = rng.choice([0, 1, 2])
    mutate = rng.choice(["safe", "safe", "drop_i_lt_n", "bad_off", "no_base_cap"])
    vlen, base, n, i = u64("vlen"), u64("base"), u64("n"), u64("i")
    assump = [z3.ULE(vlen, z3.BitVecVal(MAX_ALLOC_LEN, 64))]
    req_parts = []
    # Base + n bound (watch out for base + n overflow in requires itself if uncapped)
    if mutate == "no_base_cap":
        req_parts.append("base + n <= v.len() && i < n")
        assump += [add_no_ov(base, n), z3.ULE(base + n, vlen), z3.ULT(i, n)]
        # Access base + i + 1 (can hit == v.len() when i == n-1 and base+n == v.len())
        idx_expr = "base + i + 1"
        oblig = [add_no_ov(base, i), add_no_ov(base + i, z3.BitVecVal(1, 64)), z3.ULT(base + i + z3.BitVecVal(1, 64), vlen)]
    else:
        rhs_extra = off if mutate != "bad_off" else max(0, off - 1)
        # Ensure base + n + rhs_extra fits without overflow
        req_parts.append(f"base <= 1000000 && n <= 1000000 && base + n + {rhs_extra + slack} <= v.len()")
        assump += [
            z3.ULE(base, z3.BitVecVal(1000000, 64)),
            z3.ULE(n, z3.BitVecVal(1000000, 64)),
            z3.ULE(base + n + z3.BitVecVal(rhs_extra + slack, 64), vlen),
        ]
        if mutate != "drop_i_lt_n":
            req_parts.append("i < n")
            assump.append(z3.ULT(i, n))
        else:
            req_parts.append("i <= n")
            assump.append(z3.ULE(i, n))
        idx_expr = f"base + i + {off}" if off > 0 else "base + i"
        oblig = [
            add_no_ov(base, i),
            add_no_ov(base + i, z3.BitVecVal(off, 64)),
            z3.ULT(base + i + z3.BitVecVal(off, 64), vlen),
        ]
    req = " && ".join(req_parts)
    src = (
        f"$no_panic fn f(v: &[u64], base: u64, n: u64, i: u64) -> u64\n"
        f"    requires {req}\n"
        f"{{\n    v[{idx_expr}]\n}}\n"
        f"fn main() {{}}\n"
    )
    return (f"lin_{idx}_{mutate}", src, assump, oblig)


def gen_strided(rng, idx):
    """k * i + off < v.len() given k * n <= v.len() && i < n."""
    k = rng.choice([2, 3, 4])
    off = rng.randint(0, k)  # safe iff off < k
    capped = rng.choice([True, True, False])
    vlen, n, i = u64("vlen"), u64("n"), u64("i")
    kv = z3.BitVecVal(k, 64)
    ov = z3.BitVecVal(off, 64)
    assump = [z3.ULE(vlen, z3.BitVecVal(MAX_ALLOC_LEN, 64)), z3.ULT(i, n)]
    req_parts = [f"i < n"]
    if capped:
        req_parts.insert(0, "n <= 1000000")
        assump.append(z3.ULE(n, z3.BitVecVal(1000000, 64)))
    req_parts.append(f"{k} * n <= v.len()")
    assump += [mul_no_ov(kv, n), z3.ULE(kv * n, vlen)]
    # Notice: because requires checks `{k} * n` at runtime before entering body,
    # inside body `k * n` did not overflow and `k * n <= vlen`, so `k * i <= k * n` also cannot overflow!
    oblig = [mul_no_ov(kv, i), add_no_ov(kv * i, ov), z3.ULT(kv * i + ov, vlen)]
    idx_expr = f"{k} * i + {off}" if off > 0 else f"{k} * i"
    src = (
        f"$no_panic fn f(v: &[u64], n: u64, i: u64) -> u64\n"
        f"    requires {' && '.join(req_parts)}\n"
        f"{{\n    v[{idx_expr}]\n}}\n"
        f"fn main() {{}}\n"
    )
    return (f"stride_{idx}_k{k}_off{off}", src, assump, oblig)


def gen_row_rule(rng, idx):
    """r * cols + c < v.len() with rows * cols <= v.len() (modeled in exact Z3 Int with u64 range bounds)."""
    bad = rng.choice(["safe", "safe", "r_le_rows", "c_le_cols", "ov_mul"])
    U64_MAX = (1 << 64) - 1
    vlen, rows, cols, r, c = z3.Ints("vlen rows cols r c")
    assump = [0 <= vlen, vlen <= MAX_ALLOC_LEN, 0 <= rows, 0 <= cols, 0 <= r, 0 <= c, rows <= 4096, cols <= 4096, vlen >= rows * cols]
    if bad == "ov_mul":
        req = "rows <= 4096 && cols <= 4096 && v.len() >= rows * cols && r < rows && c < cols"
        assump += [r < rows, c < cols]
        expr = "(r + 1) * cols + c"
        oblig = [r + 1 <= U64_MAX, (r + 1) * cols <= U64_MAX, (r + 1) * cols + c <= U64_MAX, (r + 1) * cols + c < vlen]
    else:
        r_op = "<=" if bad == "r_le_rows" else "<"
        c_op = "<=" if bad == "c_le_cols" else "<"
        req = f"rows <= 4096 && cols <= 4096 && v.len() >= rows * cols && r {r_op} rows && c {c_op} cols"
        assump += [r <= rows if bad == "r_le_rows" else r < rows, c <= cols if bad == "c_le_cols" else c < cols]
        expr = "r * cols + c"
        oblig = [r * cols <= U64_MAX, r * cols + c <= U64_MAX, r * cols + c < vlen]
    src = (
        f"$no_panic fn f(v: &[u64], rows: u64, cols: u64, r: u64, c: u64) -> u64\n"
        f"    requires {req}\n"
        f"{{\n    v[{expr}]\n}}\n"
        f"fn main() {{}}\n"
    )
    return (f"row_{idx}_{bad}", src, assump, oblig)


def gen_bitmask_ring(rng, idx):
    """base + ((n.wrap_add(off)) & (P - 1)) < ring.len()."""
    p = rng.choice([8, 16, 32, 64])
    off = rng.randint(0, p - 1)
    cap_delta = rng.choice([0, 0, -1, 1])  # safe iff cap_delta >= 0
    need = p + cap_delta
    vlen, base, n = u64("vlen"), u64("base"), u64("n")
    assump = [
        z3.ULE(vlen, z3.BitVecVal(MAX_ALLOC_LEN, 64)),
        z3.ULE(base, z3.BitVecVal(1000000, 64)),
        z3.ULE(base + z3.BitVecVal(need, 64), vlen),
    ]
    masked = (n + z3.BitVecVal(off, 64)) & z3.BitVecVal(p - 1, 64)
    oblig = [add_no_ov(base, masked), z3.ULT(base + masked, vlen)]
    src = (
        f"$no_panic fn f(ring: &[u64], base: u64, n: u64) -> u64\n"
        f"    requires base <= 1000000 && base + {need} <= ring.len()\n"
        f"{{\n    ring[base + ((n.wrap_add({off})) & {p - 1})]\n}}\n"
        f"fn main() {{}}\n"
    )
    return (f"ring_{idx}_p{p}_d{cap_delta}", src, assump, oblig)


def gen_step_loop(rng, idx):
    """while i + K <= v.len() { s = s.wrap_add(v[i + off]); i += K; }."""
    k = rng.choice([2, 4, 8])
    off = rng.randint(0, k)  # safe iff off < k
    vlen, i = u64("vlen"), u64("i")
    assump = [
        z3.ULE(vlen, z3.BitVecVal(MAX_ALLOC_LEN, 64)),
        add_no_ov(i, z3.BitVecVal(k, 64)),
        z3.ULE(i + z3.BitVecVal(k, 64), vlen),
    ]
    oblig = [
        add_no_ov(i, z3.BitVecVal(off, 64)),
        z3.ULT(i + z3.BitVecVal(off, 64), vlen),
    ]
    src = (
        f"$no_panic fn f(v: &[u64]) -> u64 {{\n"
        f"    mut i := 0u64;\n"
        f"    mut s := 0u64;\n"
        f"    while i + {k} <= v.len() {{\n"
        f"        s = s.wrap_add(v[i + {off}]);\n"
        f"        i += {k};\n"
        f"    }}\n"
        f"    s\n"
        f"}}\n"
        f"fn main() {{}}\n"
    )
    return (f"loop_{idx}_k{k}_off{off}", src, assump, oblig)


def gen_narrow_lut(rng, idx):
    """lut: &[N]u64 indexed by idx: u8."""
    n = rng.choice([256, 512, 255, 128])  # safe iff n >= 256
    i = u64("i")
    assump = [z3.ULT(i, z3.BitVecVal(256, 64))]
    oblig = [z3.ULT(i, z3.BitVecVal(n, 64))]
    src = (
        f"$no_panic fn f(lut: &[{n}]u64, idx: u8) -> u64 {{\n"
        f"    lut[idx.u64()]\n"
        f"}}\n"
        f"fn main() {{}}\n"
    )
    return (f"lut_{idx}_n{n}", src, assump, oblig)


GENERATORS = [
    gen_linear_offset,
    gen_strided,
    gen_row_rule,
    gen_bitmask_ring,
    gen_step_loop,
    gen_narrow_lut,
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=100)
    ap.add_argument("--seed", type=int, default=20261222)
    ap.add_argument("--jobs", type=int, default=8)
    ap.add_argument("--compiler", default=os.environ.get("GRAIL_COMPILER", ""))
    ap.add_argument("--min-completeness", type=float, default=0.0)
    args = ap.parse_args()

    compiler = args.compiler
    if not compiler:
        # Resolve via tools/native.mjs if not passed
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        p = subprocess.run(
            ["bun", "-e", "import { buildCompiler } from './tools/native.mjs'; console.log(buildCompiler());"],
            cwd=root, capture_output=True, text=True, check=True,
        )
        compiler = p.stdout.strip().splitlines()[-1]

    rng = random.Random(args.seed)
    cases = []
    for i in range(args.count):
        gen = GENERATORS[i % len(GENERATORS)]
        cases.append(gen(rng, i))

    # Solve Z3 queries on the main thread (default z3.Context is not thread-safe);
    # parallelize only the `grail check` subprocesses.
    z3_results = [(name, src, *z3_is_safe(assump, oblig)) for (name, src, assump, oblig) in cases]

    work = tempfile.mkdtemp(prefix="grail-z3-oracle-")
    try:
        def run_grail(item):
            name, src, safe, model = item
            path = os.path.join(work, f"{name}.grl")
            with open(path, "w") as f:
                f.write(src)
            r = subprocess.run([compiler, "check", "--no-cache", path], capture_output=True, text=True, timeout=30)
            return (name, src, safe, model, r.returncode, (r.stdout + r.stderr).strip())

        with ThreadPoolExecutor(max_workers=args.jobs) as ex:
            results = list(ex.map(run_grail, z3_results))
    finally:
        shutil.rmtree(work, ignore_errors=True)

    soundness_bugs = []
    crashes = []
    safe_total = 0
    safe_proved = 0
    unsafe_total = 0
    unsafe_rejected = 0
    unknown = 0
    by_fam = {}

    for name, src, safe, model, rc, out in results:
        fam = name.split("_")[0]
        st = by_fam.setdefault(fam, {"safe": 0, "proved": 0, "unsafe": 0, "rejected": 0})
        if rc not in (0, 1):
            crashes.append((name, rc, out[:200]))
            continue
        if safe is None:
            unknown += 1
            continue
        if safe:
            safe_total += 1
            st["safe"] += 1
            if rc == 0:
                safe_proved += 1
                st["proved"] += 1
        else:
            unsafe_total += 1
            st["unsafe"] += 1
            if rc == 1:
                unsafe_rejected += 1
                st["rejected"] += 1
            else:
                soundness_bugs.append((name, src, model))

    comp = (safe_proved / safe_total) if safe_total else 1.0
    print(f"z3-prover-oracle (seed={args.seed}, count={args.count}): "
          f"soundness_bugs={len(soundness_bugs)}, crashes={len(crashes)}, "
          f"unsafe_rejected={unsafe_rejected}/{unsafe_total}, "
          f"safe_proved={safe_proved}/{safe_total} ({comp*100:.1f}%), unknown={unknown}")
    for fam, st in sorted(by_fam.items()):
        print(f"  {fam:8s}: proved {st['proved']}/{st['safe']} safe | rejected {st['rejected']}/{st['unsafe']} unsafe")

    if crashes:
        print("CRASHES:")
        for name, rc, out in crashes[:5]:
            print(f"  {name}: rc={rc} {out}")
        sys.exit(1)
    if soundness_bugs:
        print("SOUNDNESS BUGS (Grail accepted $no_panic program Z3 disproved!):")
        for name, src, model in soundness_bugs[:5]:
            print(f"--- {name} ---\n{src}Z3 counterexample: {model}\n")
        sys.exit(1)
    if comp < args.min_completeness:
        print(f"COMPLETENESS BELOW TARGET: {comp*100:.1f}% < {args.min_completeness*100:.1f}%")
        sys.exit(1)


if __name__ == "__main__":
    main()
