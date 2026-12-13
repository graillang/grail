"""Measure nested GET indexing and inspect the release IR before LLVM optimization."""
import os
import re
import statistics
import subprocess
import tempfile
from pathlib import Path

N = 1 << 20
FIELDS = ("gets", "puts", "posts", "patches", "deletes", "heads", "options", "other")
FORMS = ("indexed", "inner", "outer")
# Warm up once, then rotate through each position twice.
ORDER = FORMS + tuple(f for i in range(len(FORMS)) for f in FORMS[i:] + FORMS[:i]) * 2


def scan(form, width):
    borrow = "tile := &data[b];"
    root = "data[b]" if form == "indexed" else "tile"
    return f"""
fn scan_{form}(data: &Tile[]) {{
    start := time::now();
    mut billed := 0;
    for b in {N // width} {{
        {borrow if form == 'outer' else ''}
        for j in {width} {{
            {borrow if form == 'inner' else ''}
            traffic := {root}.gets[j];
            billed += (traffic + 1023) >> 10;
        }}
    }}
    ns := start.elapsed_ns();
    println("{form} {{}} {{}}", billed, ns);
}}
"""


def program(count, width):
    fields = FIELDS[:count]
    members = ", ".join(f"{f}: [{width}]u64" for f in fields)
    init = ", ".join(f"{f}: [0; {width}]" for f in fields)
    scans = "".join(scan(form, width) for form in FORMS)
    calls = "\n    ".join(f"scan_{form}(&data);" for form in ORDER)
    return f"""use time;
struct Tile {{ {members} }}
{scans}
fn mutate(data: &mut Tile[]) -> u64 {{
    data[0].gets[0] = 99;
    return 0;
}}

fn main() {{
    mut data := Tile[Tile {{ {init} }}; {N // width}];
    for b in {N // width} {{
        for j in {width} {{
            i := b * {width} + j;
            data[b].gets[j] = (17 * i) % 65536;
        }}
    }}
    {calls}
    // An effectful subscript can observe whether the record was snapshotted.
    data[0].gets[0] = 7;
    old := data[0].gets[mutate(&mut data)];
    println("snapshot {{}} {{}}", old, data[0].gets[0]);
}}
"""


def memmoves(ir, form):
    # Exclude setup, printing and the other scans. Count static sites, not executions.
    start = re.search(rf'^define .*@"f_main_scan_{form}"\(', ir, re.M)
    if not start:
        raise SystemExit(f"missing scan_{form} in release IR")
    body = ir[start.end():ir.index("\n}", start.end())]
    timed = body[body.index('"f_time_now"'):body.index('Instant_elapsed_ns')]
    sizes = re.findall(r'call void @llvm\.memmove\..*?, i64 (\d+), i1 ', timed)
    if len(sizes) != timed.count("@llvm.memmove"):
        raise SystemExit(f"unrecognized memmove in scan_{form}")
    return "+".join(sizes) or "-"


def measure(tmp, backend, expected):
    flags = ["--release", "--emit-ir"] if backend == "release" else []
    build = subprocess.run([os.environ["GRAIL"], "build", "scan.grl", *flags, "-o", backend],
                           cwd=tmp, capture_output=True, text=True)
    if build.returncode:
        raise SystemExit(f"{backend} build failed: {build.stdout}{build.stderr}")
    lines = subprocess.check_output([f"./{backend}"], cwd=tmp, text=True).splitlines()
    if not lines or lines.pop() != "snapshot 7 99":
        raise SystemExit(f"{backend}: expected pre-mutation 7, post-mutation 99")
    if len(lines) != len(ORDER):
        raise SystemExit(f"expected {len(ORDER)} scans, got {len(lines)}")
    samples = {form: [] for form in FORMS}
    for i, (form, line) in enumerate(zip(ORDER, lines)):
        label, total, ns = line.split()
        if (label, int(total)) != (form, expected) or int(ns) <= 0:
            raise SystemExit(f"expected {form} {expected} and positive ns, got {line}")
        if i >= len(FORMS):
            samples[form].append(int(ns) / N)
    return " ".join(f"{statistics.median(samples[f]):7.2f}" for f in FORMS)


def main():
    expected = sum(((17 * i) % 65536 + 1023) // 1024 for i in range(N))
    print(f"{N} tenants; oracle {expected} KiB; median ns/tenant (6 after warmup)")
    print("tile B  backend  indexed   inner   outer  IR memmove B (same order)")
    for count, width in [(8, 64), (1, 64), (1, 8)]:
        with tempfile.TemporaryDirectory(prefix="grail-index-") as tmp:
            Path(tmp, "scan.grl").write_text(program(count, width))
            release = measure(tmp, "release", expected)
            ir = Path(tmp, "release.s.ll").read_text()
            moves = "/".join(memmoves(ir, f) for f in FORMS)
            native = measure(tmp, "native", expected)
            size = count * width * 8
            print(f"{size:6}  release  {release}  {moves}")
            print(f"{size:6}  native   {native}")


if __name__ == "__main__":
    main()
