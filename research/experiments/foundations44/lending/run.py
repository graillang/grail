#!/usr/bin/env python3
"""Grail concrete/scoped lending vs Rust GATs on one zero-copy decoder; see README.md.

Invalid programs are only type-checked, never built or run.
"""

import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
EXPECT = [
    "bytes 11829091549",
    "pairs 647905677",
    "find 235708600",
    "scoped 11829091549",
]
RELEASE = "dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler"
RUSTC = ["rustc", "--edition", "2021", "-A", "warnings"]
CHECK = ["--emit=metadata", "-o", "x.rmeta"]
POLONIUS = ["rustc", "+nightly", "-Zpolonius=next", *RUSTC[1:], *CHECK]


def run(cmd, cwd):
    p = subprocess.run(
        cmd, check=False, cwd=cwd, capture_output=True, text=True, timeout=300
    )
    return p.returncode, p.stdout + p.stderr


def cases(name):
    """Yield (case, intent, expected diagnostic or None, code); intent is valid/invalid/absent."""
    prelude = ""
    for block in (HERE / name).read_text().split("// == ")[1:]:
        head, code = block.split("\n", 1)
        if head == "prelude":
            prelude = code
            continue
        case, intent, expect = head.split(" ", 2)
        yield case, intent, None if expect == "accept" else expect, prelude + code


def build_and_run(tmp, name, build):
    code, out = run(build, tmp)
    if code:
        sys.exit(f"UNEXPECTED: valid {name} program failed to build:\n{out}")
    code, out = run(["./" + name], tmp)
    if code or out.splitlines() != EXPECT:
        sys.exit(f"UNEXPECTED: {name} run gave {code}: {out!r}, want {EXPECT}")
    print(f"run   {name:5}  " + " | ".join(EXPECT))


def classify(case, intent, expect, result):
    code, out = result
    ok = code == 0 if expect is None else code != 0 and expect in out
    if not ok:
        tag = "UNEXPECTED"
    elif intent == "absent":
        tag = "absent"
    elif (intent == "valid") == (code == 0):
        tag = "sound" if code == 0 else "caught"
    else:
        tag = "UNSOUND accept" if code == 0 else "over-reject"
    got = "accepted" if code == 0 else "rejected"
    print(f"check {case:19} {got:8} {tag:15} {expect or ''}")
    if not ok:
        print("  " + out.strip().replace("\n", "\n  ")[:1200])
    return tag


def main():
    grail = os.environ.get("GRAIL") or str(Path(RELEASE).resolve())
    src = {ext: (HERE / f"lending.{ext}").read_text() for ext in ("grl", "rs")}
    tags = {}
    with tempfile.TemporaryDirectory() as tmp:
        t = Path(tmp)
        versions = [run([c, "--version"], tmp)[1].strip() for c in (grail, "rustc")]
        print("versions:", " | ".join(versions))
        (t / "main.grl").write_text(src["grl"])
        (t / "main.rs").write_text(src["rs"])
        build_and_run(tmp, "grail", [grail, "build", "main.grl", "-o", "grail"])
        build_and_run(tmp, "rust", [*RUSTC, "-o", "rust", "main.rs"])
        polonius = run([*POLONIUS, "main.rs"], tmp)[0] == 0
        checks = {
            "grl": [grail, "check", "main.grl"],
            "rs": [*RUSTC, *CHECK, "main.rs"],
        }
        for ext, check in checks.items():
            for case, intent, expect, code in cases(f"cases.{ext}"):
                (t / f"main.{ext}").write_text(src[ext] + code)
                tags[case] = classify(case, intent, expect, run(check, tmp))
                if ext == "rs" and intent == "valid" and polonius:
                    ok = run([*POLONIUS, "main.rs"], tmp)[0] == 0
                    print(
                        f"  optional nightly polonius: {'accepted' if ok else 'rejected'}"
                    )
    if not polonius:
        print(
            "optional nightly polonius: skipped (needs rustc +nightly -Zpolonius=next)"
        )
    for tag in ("UNSOUND accept", "over-reject"):
        print(f"{tag}: {', '.join(n for n, v in tags.items() if v == tag)}")
    bad = [n for n, tag in tags.items() if tag == "UNEXPECTED"]
    print(f"pinned outcomes: {len(tags) - len(bad)}/{len(tags)} as expected")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
