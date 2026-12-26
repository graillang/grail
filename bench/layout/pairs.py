"""Run the cloth probes on Linux. CSV samples to stdout, paired summary to stderr."""

import csv
import itertools
import os
import random
import statistics
import subprocess
import sys


LAYOUTS = ("aos", "columns", "slices", "view")
PAIRS = (("columns", "aos"), ("view", "aos"), ("view", "columns"), ("view", "slices"))
SIZES = ((135, 32_000), (540_000, 8))  # 4,320,000 visits each


def run(exe, layout, axes, n, steps):
    # The binary checks each final field before printing kernel nanoseconds.
    return int(subprocess.check_output([exe, layout, axes, str(n), str(steps)]))


def main(dev, release, cpu, seed="4721"):
    os.sched_setaffinity(0, {int(cpu)})
    builds = {"dev": dev, "release": release}
    groups = list(itertools.product(builds, ("z", "xyz"), SIZES))
    samples = {g: [] for g in groups}
    rng = random.Random(int(seed))
    out = csv.writer(sys.stdout, lineterminator="\n")
    out.writerow(["mode", "axes", "particles", "steps", "round", "order",
                  *(name + "_ns" for name in LAYOUTS)])
    for exe, layout, axes, n in itertools.product(builds.values(), LAYOUTS, ("z", "xyz"), (0, 1, 17)):
        run(exe, layout, axes, n, 3)  # empty, pinned only, partial strip
    for trial in range(12):  # discard one complete warm-up round
        rng.shuffle(groups)
        for mode, axes, size in groups:
            order = rng.sample(LAYOUTS, len(LAYOUTS))
            row = {name: run(builds[mode], name, axes, *size) for name in order}
            if trial:
                samples[mode, axes, size].append(row)
                out.writerow([mode, axes, *size, trial, " ".join(order), *(row[k] for k in LAYOUTS)])
    print("median ms:", *LAYOUTS, "| median paired ratio (wins):",
          *(a + "/" + b for a, b in PAIRS), file=sys.stderr)
    for (mode, axes, (n, _)), rows in samples.items():
        times = [statistics.median(r[k] for r in rows) / 1e6 for k in LAYOUTS]
        results = []
        for a, b in PAIRS:
            ratios = [r[a] / r[b] for r in rows]
            results.append(f"{statistics.median(ratios):.3f} ({sum(v < 1 for v in ratios)})")
        print(mode, axes, n, *(f"{v:.3f}" for v in times), "|", *results, file=sys.stderr)


if __name__ == "__main__":
    main(*sys.argv[1:])
