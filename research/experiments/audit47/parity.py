"""Replay audit46/effects.md with GRAIL_COMPILER. No execution of built programs."""

import argparse
import json
import os
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
FILES = (
    "tests/linear/forward_callbacks.grl",
    "tests/sched/join_holding_mutex.grl",
    "tests/sched/fail_holding_mutex.grl",
)
UNRESOLVED = ["E6122", "cleanup of the captured values cannot be followed"]
STOCK = {
    "mutex-waiter-sees-poison-when-holder-fails": ["E6150", "closure -> slow_bad"],
    "mutex-job-fails-holding-lock-poisons": ["E6150", "closure -> bad"],
    "closure-owned-through-lock-runs": ["E6150", *UNRESOLVED],
    "closure-owned-field-reference-param-through-lock": ["E6150", *UNRESOLVED],
    "closure-record-built-at-literal-through-lock-runs": UNRESOLVED,
    "lock-callback-truncate-drops-only-memory": ["E6150", "closure -> shrink"],
}
STRICT_ONLY = {
    "mutex-lock-result-enum-with-record-payload",
    "sync-forward-callback-results",
    "sync-deadlines-capture-and-release",
    "sync-wait-cancelled-by-scope-on-each-primitive",
    "lock-callback-bounded-value-runs",
    "lock-callbacks-all-forms-accept-non-blocking",
}
CAPTURE = "sync-lock-captured-drop-cannot-block"
MASKED = {
    CAPTURE,
    "lock-callback-cannot-sleep",
    "lock-callback-cannot-lock-again",
    "lock-callback-value-needs-bound",
    "sync-closure-reject-blocking-lock",
}


def expected(row, strict, before, step):
    name = row["name"]
    if before and step == 0:
        if strict and (name in STOCK or name in STRICT_ONLY):
            return UNRESOLVED
        if name in STOCK:
            return STOCK[name]
    if before and step != 1:  # A rejected build does not warm the following check.
        if strict and name in MASKED:
            return UNRESOLVED
        if name == "lock-callback-truncate-blocking-drop-refused":
            return ["E6150", "may block: shrink;"]
    if not row.get("reject"):
        return []
    diag = row["diagnostic"]
    if name == CAPTURE:
        return [diag, "E6122" if strict else "E6150"]
    return [diag] if isinstance(diag, str) else diag


def replay(compiler, home, before):
    strict = home.name == "strict"
    archive = subprocess.check_output(
        ["git", "archive", "1273b27e6", "lib", "tests/native-cases.json", *FILES],
        cwd=ROOT,
    )
    subprocess.run(["tar", "-xf", "-"], input=archive, cwd=home, check=True)
    for folder in ("compiler", "runtime"):
        (home / folder).symlink_to(ROOT / folder)
    if strict:
        sync = home / "lib/sync.grl"
        text = sync.read_text()
        if text.count("FnOnce<no_block>") != 11:
            raise SystemExit("unexpected sync signatures")
        sync.write_text(
            text.replace("FnOnce<no_block>", "FnOnce<no_block, drop(no_block)>")
        )

    env = dict(
        os.environ,
        GRAIL_HOME=str(home),
        GRAIL_CACHE_DIR=str(home / "cache/build"),
        TMPDIR=str(home),
    )
    accepted, refused = [0] * 3, [0] * 3
    errors = positives = negatives = 0
    for row in json.loads((home / "tests/native-cases.json").read_text()):
        source = row.get("source", "")
        if row.get("files") and row["files"][0] in FILES:
            source = (home / row["files"][0]).read_text()
        elif "use sync;" not in source and ".lock(" not in source:
            continue
        reject = row.get("reject", False)
        positives += not reject
        negatives += reject
        (home / "input.grl").write_text(source)
        for i, cmd in enumerate(("check", "build", "check")):
            run = subprocess.run(
                [compiler, cmd, "input.grl"],
                cwd=home,
                env=env,
                check=False,
                capture_output=True,
                text=True,
            )
            out = run.stdout + run.stderr
            want = expected(row, strict, before, i)
            count = row.get("diagnosticCount")
            missing = any(part not in out for part in want)
            wrong_count = count is not None and out.count(want[0]) != count
            if run.returncode != int(bool(want)) or missing or wrong_count:
                print(
                    f"UNEXPECTED {home.name} {row['name']} step {i + 1}: "
                    f"exit {run.returncode}, expected {want}, count {count}\n{out}"
                )
                errors += 1
            elif reject:
                refused[i] += 1
            elif run.returncode:
                print(f"{home.name} first check: {row['name']} {want}")
            else:
                accepted[i] += 1
    if (positives, negatives) != (29, 32):
        raise SystemExit("expected 29 positive and 32 negative rows")
    print(
        f"{home.name} check/build/recheck: accepted {accepted} of 29; "
        f"matched rejects {refused} of 32; {errors} mismatches"
    )
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--before", action="store_true", help="expect the old checker discrepancies"
    )
    before = parser.parse_args().before
    compiler = Path(os.environ["GRAIL_COMPILER"]).resolve(strict=True)
    with tempfile.TemporaryDirectory() as tmp:
        errors = 0
        for lib in ("stock", "strict"):
            home = Path(tmp) / lib
            home.mkdir()
            errors += replay(compiler, home, before)
        return int(errors != 0)


if __name__ == "__main__":
    raise SystemExit(main())
