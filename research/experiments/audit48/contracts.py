"""Check the current blame sites with the original cross-package edit scenarios."""

from pathlib import Path
from tempfile import TemporaryDirectory

from research.experiments.audit45 import contracts


def main() -> None:
    # Keep the old matrix intact on disk. For a broken *promise*, blame the
    # producer, not the first caller that also happens to require the effect.
    # A cached generic is instantiated from the producer's interface (I).
    sites = {"C07-both": ("I", "P"), "C11-plain": ("P", "P")}
    cases = contracts.CASES
    if len(cases) != 11 or not sites.keys() <= {row[0] for row in cases}:
        raise SystemExit("audit45 inventory changed: review the comparison")
    contracts.CASES = [
        (name, edit, claims, *sites.get(name, (cached, explicit)))
        for name, edit, claims, cached, explicit in cases
    ]
    # C04 with a promise: a private destructor alone breaks the provider.
    contracts.CASES.append(("C12-bothDrop", "drop", "CP", "I", "P"))
    try:
        with TemporaryDirectory() as tmp:
            contracts.audit(Path(tmp))
    finally:
        contracts.CASES = cases


if __name__ == "__main__":
    main()
