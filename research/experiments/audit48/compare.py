"""Replay the original probes against today's contracts, without editing the snapshots."""

import os
from pathlib import Path

from research.experiments.audit45 import run
from research.experiments.audit46.compare import CHANGES

# Each entry names an intentional difference, not a list of failures to skip.
OUTPUTS = {
    **CHANGES,
    "forward.class.result": "2",
    "view.str": "99",
    "proof.inline": "18446744073709551614",
}
DIAGNOSTICS = {
    "capture.residual": "E6150",
    "syntax.bare": "write `|x: (E!T)|`",
    "erase.erased": "erasing a failure into `!T` allocates",
    "spawn.erased": "cannot transfer spawned result: failure is an erased error",
}


def current(case: run.Case) -> run.Case:
    if case.name in OUTPUTS:
        return case._replace(stdout=OUTPUTS[case.name], reject="")
    if case.name in DIAGNOSTICS:
        return case._replace(stdout="", reject=DIAGNOSTICS[case.name])
    return case


def main() -> int:
    compiler = str(Path(os.environ["GRAIL_COMPILER"]).resolve(strict=True))
    cases = [
        current(case)
        for group in (run.forwarding, run.syntax_and_cost, run.boundaries, run.cleanup)
        for case in group()
    ]
    names = {case.name for case in cases}
    if len(cases) != 52 or len(names) != 52 or (OUTPUTS.keys() | DIAGNOSTICS.keys()) - names:
        raise SystemExit("audit45 inventory changed: review the comparison")
    failed = False
    for profile, flags in (("dev", []), ("release", ["--release"])):
        command = [compiler, "build", *flags, "main.grl", "-o", "sample"]
        passed = 0
        for case in cases:
            if difference := run.replay(case, command):
                print(f"FAIL {profile} {case.name}: {difference}")
                failed = True
            else:
                passed += 1
        print(f"{profile}: {passed}/{len(cases)} accounted for")
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
