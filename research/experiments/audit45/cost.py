#!/usr/bin/env python3
"""Linux release build/run smoke test. Not a general Grail benchmark."""

import os
import subprocess
import tempfile
from pathlib import Path
from statistics import median
from time import perf_counter_ns

HERE = Path(__file__).resolve().parent
COPY = """use strings;

// A two-byte delimiter, as in the markdown scanner. Vary the offset and the answer.
fn repeated(s: &[u8]) -> bool {
    if s.len() < 2 { return false; }
    key := s[..2].copy();
    s[2..].find(&key).is_some()
}
fn main() {
    mut n := 0;
    for i in 1000000 {
        data := b"**abcd**xxxx";
        if repeated(data[i % 2..]) { n += 1; }
    }
    println(n);
}
"""
VIEW = COPY.replace("    key := s[..2].copy();\n", "").replace("&key", "s[..2]")


def timed(
    cmd: list[str], directory: Path, env: dict[str, str], expected: bytes | None = None
):
    start = perf_counter_ns()
    result = subprocess.run(
        cmd, cwd=directory, env=env, capture_output=True, timeout=60, check=False
    )
    ms = (perf_counter_ns() - start) / 1e6
    if result.returncode or (expected is not None and result.stdout != expected):
        raise RuntimeError((cmd, result.returncode, result.stdout, result.stderr))
    return ms


def main(root: Path):
    compiler = str(Path(os.environ["GRAIL_COMPILER"]).resolve(strict=True))
    env = {
        **os.environ,
        "GRAIL_HOME": str(HERE.parents[2]),
        "GRAIL_JOBS": "1",
        "GRAIL_CACHE_DIR": str(root / "cache"),
    }
    for name, src in [("copy", COPY), ("view", VIEW)]:
        (root / "main.grl").write_text(
            src.replace("fn repeated", "@no_alloc fn repeated")
        )
        result = subprocess.run(
            [compiler, "check", "main.grl"],
            cwd=root,
            env=env,
            capture_output=True,
            check=False,
            timeout=60,
        )
        if name == "copy":
            if (
                result.returncode != 1
                or b"rt_copy" not in result.stderr + result.stdout
            ):
                raise RuntimeError(result)
        else:
            result.check_returncode()
    cmd = [compiler, "build", "--release", "main.grl", "-o", "test"]
    for pair in range(9):  # warm-up followed by eight counterbalanced pairs
        for idx in [1, 0] if pair % 2 == 0 else [0, 1]:
            name, src = [("copy", COPY), ("view", VIEW)][idx]
            work = root / f"{pair}-{name}"
            work.mkdir()
            (work / "main.grl").write_text(src)
            build = timed(cmd, work, env)
            exe = ["./test"]
            timed(exe, work, env, b"500000\n")
            run = median(timed(exe, work, env, b"500000\n") for _ in range(3))
            if pair:
                print(
                    pair,
                    name,
                    f"{build:.3f}",
                    f"{run:.3f}",
                    (work / "test").stat().st_size,
                )


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="audit45-cost-") as directory:
        main(Path(directory))
