#!/usr/bin/env python3
"""Offline Wave 1 audit. Pair compiler runs per program or per module.
See docs/design/vision-dialectic/mir-coverage.md for the capture recipe and limits.
"""

import argparse
import json
import re
import shlex
from collections import Counter
from pathlib import Path


HEADER = re.compile(r"checks left in (?:the program's own|all included) functions: (\d+)(?: \(\d+ in program modules, \d+ in library/runtime\))?")
ROW = re.compile(r"  (\S+)\t(?:([^\t]+):\d+:\d+|\(no location\))\t(\S+)")
STATS = re.compile(r"mir-stats: lowered=(\d+) skipped=(\d+)")
SKIP = re.compile(r"  skip (\S+): (.*)")
BODY = re.compile(r"fn @([^\s(]+)\(.*\) -> .+ \{")


def check_rows(path, *, archive):
    # native.grl:report_check. A duplicate row is another residual check, not a
    # unique source obligation. Never reconstruct a missing row from a header.
    blocks = left = 0
    with path.open() as stream:
        for number, line in enumerate(stream, 1):
            line = line.rstrip("\n")
            if left:
                match = ROW.fullmatch(line)
                if not match:
                    raise ValueError(f"{path}:{number}: expected residual check row")
                yield match.groups()
                left -= 1
            elif match := HEADER.fullmatch(line):
                blocks += 1
                if blocks > 1 and not archive:
                    raise ValueError(f"{path}: multiple units; cannot pair with one MIR dump")
                left = int(match[1])
            elif line.startswith(("checks left", "mir-stats:")) or "\t" in line:
                raise ValueError(f"{path}:{number}: unexpected report format or extra row")
    if not blocks or left:
        raise ValueError(f"{path}: missing or truncated dev checks report ({left} missing)")


def definitions(path):
    # mir.grl:dump_module / dump_func. No credit for extern fn, calls, or names
    # merely absent from the skip list. Read large bodies one line at a time.
    names = Counter()
    with path.open() as stream:
        if not stream.readline().startswith("; grail mir 1.0 module "):
            raise ValueError(f"{path}: expected a Grail MIR 1.0 dump")
        files = locations = 0
        for line in stream:
            # Numeric locations are a trailer, not evidence of a body. Paths
            # are opaque hex, not names to resolve against the host filesystem.
            if line.startswith("; file "):
                match = re.fullmatch(r"; file (\d+) ((?:[0-9a-f]{2})+)\n", line)
                if not match or locations or match[1] != str(files):
                    raise ValueError(f"{path}: malformed MIR file table")
                files += 1
                continue
            if line.startswith("; loc "):
                match = re.fullmatch(r"; loc (\d+) (\d+) [1-9]\d* [1-9]\d*\n", line)
                if not match or match[1] != str(locations + 1) or int(match[2]) >= files:
                    raise ValueError(f"{path}: malformed MIR location table")
                locations += 1
                continue
            if files:
                raise ValueError(f"{path}: declarations after MIR tables")
            if line.startswith("extern fn @"):
                if not re.fullmatch(r"extern fn @[^\s(]+\(.*\) -> .+\n", line):
                    raise ValueError(f"{path}: malformed extern declaration")
                continue
            match = BODY.fullmatch(line.rstrip("\n"))
            if not match:
                raise ValueError(f"{path}: unexpected MIR declaration: {line[:80]}")
            block = False
            for line in stream:
                if line == "}\n":
                    break
                if line.startswith("  "):
                    continue
                if re.fullmatch(r"bb[0-9]+:\n", line):
                    block = True
                else:
                    raise ValueError(f"{path}: malformed body for {match[1]}")
            else:
                raise ValueError(f"{path}: truncated MIR body for {match[1]}")
            if not block:
                raise ValueError(f"{path}: missing basic block in {match[1]}")
            names[match[1]] += 1
    return names


def paired_evidence(directory, files=None):
    # The dump alone cannot identify its backend. Native --dump-mir does NOT
    # enable native.grl:o's unsupported-code guard. Compare recorded raw argv,
    # not just filenames, and never execute anything in the capture.
    def arguments(mode, switches):
        code = int((directory / f"{mode}.status").read_text())
        if code and (mode == "native" or files is None):
            raise ValueError(f"{directory}: failed {mode} pass")
        args = shlex.split((directory / f"{mode}.cmd").read_text())
        output = str(directory / f"{mode}.s")
        if files is not None and ("--separate" not in args or output not in args
                                  or args[args.index(output) + 1:] != files):
            raise ValueError(f"{directory}: {mode} unit inputs differ from modules.tsv")
        if args.count(output) != 1 or args[-1] == output:
            raise ValueError(f"{mode}: expected one {output} followed by inputs")
        for arg in switches:
            if args.count(arg) != 1 or args.index(arg) >= args.index(output):
                raise ValueError(f"{mode}: expected one {arg} before output")
            args.remove(arg)
        args[args.index(output)] = "<output>"  # compare its position, too
        if any(a.startswith(("--backend", "--report", "--mir-", "--dump-mir")) for a in args):
            raise ValueError(f"{mode}: unexpected backend or report option")
        return code, args

    _, native = arguments("native", ["--report-checks"])
    status, mir = arguments("mir", ["--backend=mir-native", "--mir-stats", "--dump-mir"])
    if not native or native != mir:
        raise ValueError(f"{directory}: compiler or inputs differ between passes")

    if status:
        return native[0], status, Counter(), {}  # ignore even complete-looking stale output
    names = definitions(directory / "mir.s.mir")
    skips = {}
    with (directory / "mir.log").open() as stream:
        stats = STATS.fullmatch(stream.readline().rstrip("\n"))
        if not stats:
            raise ValueError(f"{directory}: expected mir-stats header")
        for line in stream:  # reason may contain assembly newlines
            if match := SKIP.fullmatch(line.rstrip("\n")):
                if match[1] in skips:
                    raise ValueError(f"{directory}: duplicate skip name {match[1]}")
                skips[match[1]] = match[2].strip() or "(empty first line)"
            elif line.startswith(("mir-stats:", "  skip ", "checks left")):
                raise ValueError(f"{directory}: malformed or multi-unit stats")
    if (sum(names.values()), len(skips)) != (int(stats[1]), int(stats[2])):
        raise ValueError(f"{directory}: definition/skip counts disagree with mir-stats")
    return native[0], status, names, skips


def module_inputs(path):
    # --print-inputs returns one file per row (runtime has two files). Require
    # the complete resolved set rather than globbing whatever dumps survived.
    inputs = {}
    with (path / "modules.tsv").open() as stream:
        for row in stream:
            name, file = row.rstrip("\n").split("\t")
            if not re.fullmatch(r"\w+", name) or not file:
                raise ValueError(f"{path}: invalid module input")
            inputs.setdefault(name, []).append(file)
    actual = {p.name for p in (path / "units").iterdir() if p.is_dir()}
    if not inputs or actual != inputs.keys():
        raise ValueError(f"{path}: captured units differ from modules.tsv")
    return inputs


def audit(path, archive, src, modules, subtotal=False):
    groups = {"all": Counter()}
    if src is not None:
        groups.update({"src": Counter(), "outside": Counter(), "no_location": Counter()})
    kinds = {}
    missing = Counter()
    reasons = {}
    src_reasons = Counter()
    failures = {}
    failed_native = {}
    functions = Counter(lowered=0, skipped=0)
    inputs = module_inputs(path) if modules else {"": None}
    compiler = None
    for unit, files in inputs.items():
        directory = path / "units" / unit if modules else path
        log = path if archive else directory / "native.log"
        names, skips = Counter(), {}
        if subtotal:
            status = int((directory / "native.status").read_text())
            if status:
                failed_native[unit] = status
                continue  # no defensible denominator for this unit
        if not archive:
            exe, status, names, skips = paired_evidence(directory, files)
            if compiler is not None and exe != compiler:
                raise ValueError(f"{directory}: compiler differs across units")
            compiler = exe
            functions["lowered"] += sum(names.values())
            functions["skipped"] += len(skips)
            if status:
                failures[unit] = {"exit": status, "checks": 0}

        # Each occurrence counts. Match only within this compilation unit:
        # unrelated units may share symbol names (e.g. weak instances).
        for name, file, kind in check_rows(log, archive=archive):
            symbol = f"{unit}::{name}" if modules else name
            if unit in failures:
                state = "unavailable"
                failures[unit]["checks"] += 1
            elif names[name] > 1 or (names[name] and name in skips):
                state = "ambiguous"
            elif name in skips:
                state = "skipped"
                reasons.setdefault(skips[name], Counter())[symbol] += 1
            elif names[name]:
                state = "lowered"
            else:
                state = "unmatched"
            groups["all"][state] += 1
            kinds.setdefault(kind, Counter())[state] += 1
            if state != "lowered" and not archive:
                missing[(state, symbol)] += 1
            if src is not None:
                group = "no_location"
                if file is not None:
                    p = Path(file)
                    group = "src" if p.is_relative_to(src) and ".." not in p.parts else "outside"
                groups[group][state] += 1
                if group == "src" and state == "skipped":
                    src_reasons[skips[name]] += 1

    def counts(tally):
        n = sum(tally.values())
        known = n > 0 and not archive and not failed_native
        # Nonzero MIR exits give no credit. Also show how far perfect
        # coverage of those missing units could move the result.
        best = tally["lowered"] + tally["unavailable"]
        return dict(total=n, lowered=tally["lowered"], skipped=tally["skipped"],
                    unmatched=tally["unmatched"], ambiguous=tally["ambiguous"],
                    unavailable=tally["unavailable"], unproved=n - tally["lowered"],
                    percent=100 * tally["lowered"] / n if known else None,
                    best_if_available=100 * best / n if known else None,
                    at_least_95=100 * tally["lowered"] >= 95 * n if known else None)

    return {
        "input": str(path), "src": str(src) if src else None,
        "modules": len(inputs) if modules else None, "failed_mir": failures,
        "failed_native": failed_native,
        "functions": None if archive else functions,
        "checks": {scope: counts(tally) for scope, tally in groups.items()},
        "by_kind": {kind: counts(tally) for kind, tally in sorted(kinds.items())},
        "skip_reasons": [dict(first_line=reason, checks=sum(symbols.values()),
                              src_checks=src_reasons[reason] if src else None,
                              symbols=len(symbols), examples=symbols.most_common(3))
                         for reason, symbols in sorted(reasons.items(), key=lambda p: -sum(p[1].values()))],
        "largest_gaps": [dict(state=state, symbol=name, checks=n)
                         for (state, name), n in missing.most_common(10)],
    }


def display(result):
    print(result["input"])
    if result["failed_native"]:
        print(f"  INCOMPLETE native denominator; subtotals only; failed: {result['failed_native']}")
    if result["modules"]:
        print(f"  {result['modules']} units; {len(result['failed_mir'])} failed MIR passes")
    if fns := result["functions"]:
        print(f"  MIR functions: lowered={fns['lowered']} skipped={fns['skipped']} (not the denominator)")
    else:
        print("  NO paired MIR evidence; coverage unknown, all rows unproved")
    for scope, c in result["checks"].items():
        if result["functions"] is None:
            print(f"  {scope}: {c['total']} checks; unproved={c['unproved']}")
            continue
        pct = "unknown" if c["percent"] is None else f"{c['percent']:.2f}%"
        if c["unavailable"] and c["percent"] is not None:
            pct = f"{pct} lower bound; best if available {c['best_if_available']:.2f}%"
        threshold = {True: "yes", False: "no", None: "unknown"}[c["at_least_95"]]
        print(f"  {scope}: {c['lowered']}/{c['total']} checks in lowered functions ({pct}, >=95%: {threshold}); "
              f"unproved={c['unproved']} skipped={c['skipped']} unmatched={c['unmatched']} ambiguous={c['ambiguous']} "
              f"unavailable={c['unavailable']}")
    for gap in result["skip_reasons"][:10]:
        examples = ", ".join(f"{sym} ({n})" for sym, n in gap["examples"])
        src = f" ({gap['src_checks']} under src)" if result["src"] else ""
        print(f"  first skip fragment {gap['first_line']!r}: {gap['checks']} checks{src}; {examples}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="capture directory, or native report file with --checks-only")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--modules", action="store_true", help="audit all paired units from modules.tsv")
    mode.add_argument("--checks-only", action="store_true", help="audit archived denominators without MIR")
    parser.add_argument("--src", type=Path, help="also split by source path prefix as printed in the report")
    parser.add_argument("--subtotal", action="store_true", help="with --modules, show counts without percentages if a native unit failed")
    parser.add_argument("--json", action="store_true", help="include per-kind counts and largest gaps")
    args = parser.parse_args()
    if args.subtotal and not args.modules:
        parser.error("--subtotal requires --modules")
    try:
        result = audit(args.input, args.checks_only, args.src, args.modules, args.subtotal)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        display(result)


if __name__ == "__main__":
    main()
