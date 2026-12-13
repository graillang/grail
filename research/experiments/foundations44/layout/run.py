"""Generate one release program; only the backing types and access paths vary."""
import os
import statistics
import subprocess
import tempfile
from pathlib import Path

N = 1 << 20
BLOCK = 64
PERIOD = 65536
FIELDS = ("gets", "puts", "posts", "patches", "deletes", "heads", "options", "other")
# name: (element type, zero, table type, access to a field of logical row b*BLOCK+j)
LAYOUTS = {
    "rows": ("u64", "0", "Row[]", "{root}[{i}].{field}"),
    "cols": ("u64[]", f"u64[0; {N}]", "Cols", "{root}.{field}[{i}]"),
    "tiles": (f"[{BLOCK}]u64", f"[0; {BLOCK}]", "Tile[]", "{root}[{b}].{field}[{j}]"),
}
QUERIES = {"get": FIELDS[:1], "all": FIELDS}


def oracle(fields):
    # Bill each tenant for whole KiB, rounding up *after* pooling selected bytes.
    total = 0
    counters = [FIELDS.index(field) for field in fields]
    for i in range(PERIOD):
        traffic = sum(((17 + 6*k) * i + 123*k) % PERIOD // (k+1) for k in counters)
        total += (traffic + 1023) // 1024
    return total * (N // PERIOD)


def variant(name):
    scalar, zero, table, path = LAYOUTS[name]
    record = table.split("[")[0]
    members = ", ".join(f"{f}: {scalar}" for f in FIELDS)
    init = record + " { " + ", ".join(f"{f}: {zero}" for f in FIELDS) + " }"
    if table.endswith("[]"):
        count = N // BLOCK if name == "tiles" else N
        init = f"{record}[{init}; {count}]"

    def at(field, b, j, i):
        return path.format(root=name, field=field, b=b, j=j, i=i)

    fill = "\n".join(f"{at(f, 'b', 'j', 'i')} = (i * {17 + 6*k} + {123*k}) % {PERIOD} / {k+1};"
                     for k, f in enumerate(FIELDS))
    # Address observation only, after filling. No raw reads, writes or pointer math.
    addresses = [at("gets", i // BLOCK, i % BLOCK, i) for i in (0, 1, BLOCK)]
    base, next_row, next_block = [f"(&{x}).ptr().addr()" for x in addresses]
    setup = f"""
    mut {name} := {init};
    for b in {N // BLOCK} {{
        for j in {BLOCK} {{
            i := b * {BLOCK} + j;
            {fill}
        }}
    }}
    unsafe {{
        base := {base};
        println("{name} {{}} {{}}", {next_row} - base, {next_block} - base);
    }}
    """
    code = f"struct {record} {{ {members} }}\n"
    return code, setup


def scan(name, query):
    # The indexed control reuses the tiles allocation but doesn't bind a block.
    table = LAYOUTS["tiles" if name == "indexed" else name][2]
    borrow, index, path = {
        "rows": ("", f"i := b * {BLOCK} + j; row := &data[i];", "row.{}"),
        "cols": ("", f"i := b * {BLOCK} + j;", "data.{}[i]"),
        "tiles": ("tile := &data[b];", "", "tile.{}[j]"),
        "indexed": ("", "", "data[b].{}[j]"),
    }[name]
    reads = " + ".join(path.format(f) for f in QUERIES[query])
    return f"""
fn scan_{name}_{query}(data: &{table}) {{
    start := time::now();
    mut billed := 0;
    for b in {N // BLOCK} {{
        {borrow}
        for j in {BLOCK} {{
            {index}
            traffic := {reads};
            billed += (traffic + 1023) >> 10;
        }}
    }}
    ns := start.elapsed_ns();
    println("{name} {query} {{}} {{}}", billed, ns);
}}
"""


def program(cases, order):
    code, setup = zip(*(variant(name) for name in LAYOUTS))
    scans = [scan(name, q) for name, q in cases]
    calls = []
    for name, q in order:
        data = "tiles" if name == "indexed" else name
        calls.append(f"scan_{name}_{q}(&{data});")
    return "\n".join(["use time;", *code, *scans, "fn main() {", *setup, *calls, "}"])


def execute(source):
    with tempfile.TemporaryDirectory(prefix="grail-layout-") as tmp:
        Path(tmp, "billing.grl").write_text(source)
        build = subprocess.run([os.environ["GRAIL"], "build", "billing.grl", "--release",
                                "-o", "billing"], cwd=tmp, capture_output=True, text=True)
        if build.returncode:
            raise SystemExit(f"build failed ({build.returncode}): {build.stdout}{build.stderr}")
        return subprocess.check_output(["./billing"], cwd=tmp, text=True).splitlines()


def main():
    cases = [(name, q) for q in QUERIES for name in LAYOUTS]
    cases.append(("indexed", "get"))
    # One warmup round, then each case in each position once.
    order = cases.copy()
    for i in range(len(cases)):
        order.extend(cases[i:] + cases[:i])
    lines = execute(program(cases, order))
    strides = lines[:len(LAYOUTS)]
    if strides != ["rows 64 4096", "cols 8 512", "tiles 8 4096"]:
        raise SystemExit(f"unexpected GET byte deltas: {strides}")
    samples = lines[len(LAYOUTS):]
    if len(samples) != len(order):
        raise SystemExit(f"expected {len(order)} scans, got {len(samples)}")
    expected = {q: oracle(fields) for q, fields in QUERIES.items()}
    times = {case: [] for case in cases}
    for i, ((name, q), line) in enumerate(zip(order, samples)):
        layout, query, result, ns = line.split()
        if (layout, query, int(result)) != (name, q, expected[q]) or int(ns) <= 0:
            raise SystemExit(f"expected {name} {q} {expected[q]} and positive ns; got {line}")
        if i >= len(cases):
            times[name, q].append(int(ns) / N)
    print(f"{N} tenants; release; GET byte deltas (0->1, 0->64): " + "; ".join(strides))
    print("ns/tenant median [min,max], 7 scans after warmup; all oracle checks passed")
    for q in QUERIES:
        cells = []
        for name, query in cases:
            if q != query:
                continue
            t = times[name, q]
            cells.append(f"{name} {statistics.median(t):.2f} [{min(t):.2f},{max(t):.2f}]")
        print(f"{q} {expected[q]} KiB: " + "; ".join(cells))


if __name__ == "__main__":
    main()
