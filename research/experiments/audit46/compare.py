"""Check the three intentional changes to audit45 without rewriting its historical record."""

import os
from pathlib import Path

from research.experiments.audit45 import run

CHANGES = {
    "forward.identity.result": "2",
    "fold.result": "3",
    "text.split": """empty 2 2 0
ascii 3 3 0
accent 4 3 0
wide 6 3 0
separator 2 2 0
nonascii 2 2 0""",
}


def main():
    compiler = str(Path(os.environ["GRAIL_COMPILER"]).resolve())
    cases = [
        case
        for section in (
            run.forwarding,
            run.syntax_and_cost,
            run.boundaries,
            run.cleanup,
        )
        for case in section()
    ]
    if len(cases) != 52 or not CHANGES.keys() <= {case.name for case in cases}:
        raise SystemExit("audit45 inventory changed: review the comparison")
    failed = 0
    for profile in ([], ["--release"]):
        cmd = [compiler, "build", *profile, "main.grl", "-o", "sample"]
        errors = 0
        for case in cases:
            if case.name in CHANGES:
                case = case._replace(stdout=CHANGES[case.name], reject="")
            if difference := run.replay(case, cmd):
                print(f"UNEXPECTED {case.name}: {difference}")
                errors += 1
        failed += errors
        print(
            f"{'release' if profile else 'dev'}: {len(cases) - errors}/{len(cases)} accounted for"
        )
    return int(failed != 0)


if __name__ == "__main__":
    raise SystemExit(main())
