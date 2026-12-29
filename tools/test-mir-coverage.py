#!/usr/bin/env python3
"""End-to-end, compiler-free fixtures for mir-coverage.py."""

import json
from pathlib import Path
import shlex
import subprocess
import sys
import tempfile
import unittest


TOOL = Path(__file__).resolve().with_name("mir-coverage.py")
HEADER = "checks left in all included functions: "
MIR = "; grail mir 1.0 module grail\n"


def checks(*names):
    return HEADER + f"{len(names)}\n" + "".join(f"  {name}\tsrc/one.grl:5:9\tindex\n" for name in names)


def capture(directory, report, lowered, skips=(), files=None):
    directory.mkdir(parents=True, exist_ok=True)
    for mode in ("native", "mir"):
        args = ["grail", "--target", "x86_64"]
        args += ["--report-checks"] if mode == "native" else ["--backend=mir-native", "--mir-stats", "--dump-mir"]
        if files:
            args.append("--separate")
        args += [str(directory / f"{mode}.s"), *(files or ["main.grl"])]
        (directory / f"{mode}.cmd").write_text(shlex.join(args) + "\n")
        (directory / f"{mode}.status").write_text("0\n")
    (directory / "native.log").write_text(report)
    stats = f"mir-stats: lowered={len(lowered)} skipped={len(skips)}\n"
    (directory / "mir.log").write_text(stats + "".join(f"  skip {name}: {reason}\n" for name, reason in skips))
    dump = MIR + "".join(f"fn @{name}() -> void {{\nbb0:\n  call @only_called()\n  ret\n}}\n" for name in lowered)
    (directory / "mir.s.mir").write_text(dump + "extern fn @foreign() -> void\n")


class Coverage(unittest.TestCase):
    def setUp(self):
        scratch = TOOL.parents[1] / ".work"
        scratch.mkdir(exist_ok=True)
        folder = tempfile.TemporaryDirectory(dir=scratch, prefix="mir fixture ")
        self.addCleanup(folder.cleanup)
        self.d = Path(folder.name)

    def cli(self, *args, error=None):
        run = subprocess.run([sys.executable, TOOL, self.d, "--json", *args], text=True, capture_output=True)
        if error is not None:
            self.assertNotEqual(run.returncode, 0)
            self.assertIn(error, run.stderr)
            self.assertEqual(run.stdout, "")
        else:
            self.assertEqual(run.returncode, 0, run.stderr)
            return json.loads(run.stdout)

    def test_location_trailer_cannot_introduce_a_body(self):
        capture(self.d, checks("same", "absent"), ["same"])
        path = self.d / "mir.s.mir"
        base = path.read_text()
        report = self.cli()
        table = "; file 0 6120620a\n; file 1 61\n; loc 1 0 5 9\n; loc 2 1 3 2\n"
        path.write_text(base + table)
        self.assertEqual(self.cli(), report)
        for trailer, error in [
            ("; file 0 123\n", "file table"),
            ("; file 1 6162\n", "file table"),
            (table + "; file 2 61\n", "file table"),
            (table + "; loc 2 0 7 9\n", "location table"),
            (table + "; loc 3 2 7 9\n", "location table"),
            (table + "; loc 3 1 7 0\n", "location table"),
            (table + "fn @absent() -> void {\nbb0:\n  ret\n}\n", "after MIR tables"),
        ]:
            with self.subTest(trailer=trailer):
                path.write_text(base + trailer)
                self.cli(error=error)

    def test_weighted_rows_and_exact_identity(self):
        log = checks("f_a$1", "f_a$1", "f_a", "foreign", "only_called", "f_b", "f_b", "f_c", "f_d")
        # Same site twice; another copy in a different containing symbol. Do
        # not restrict to f_ prefixes, or assume a source path for refinements.
        log = log.replace("9\n", "11\n", 1) + "  cb\t(no location)\trefinement\n  cb\tsrc2/x:1:2\tother\n"
        capture(self.d, log, ["f_a$1", "cb", "no_checks"],
                [("f_b", "movq "), ("f_c", "movq "), ("f_d", ".pushsection .rodata\n\n")])
        result = self.cli("--src", "src")
        c = result["checks"]
        self.assertEqual(c["all"]["total"], 11)
        self.assertEqual(c["all"]["lowered"], 4)
        self.assertEqual(c["all"]["skipped"], 4)
        self.assertEqual(c["all"]["unmatched"], 3)
        self.assertEqual(c["all"]["unproved"], 7)
        self.assertEqual(c["src"]["lowered"], 2)
        self.assertEqual(c["outside"]["total"], 1)
        self.assertEqual(c["no_location"]["total"], 1)
        self.assertEqual(result["by_kind"]["index"]["total"], 9)
        self.assertEqual(result["skip_reasons"][0], dict(first_line="movq", checks=3, src_checks=3, symbols=2,
                                                         examples=[["f_b", 2], ["f_c", 1]]))

    def test_duplicate_and_contradictory_evidence(self):
        capture(self.d, checks("both", "dup"), ["both", "dup", "dup"], [("both", "call ")])
        c = self.cli()["checks"]["all"]
        self.assertEqual((c["lowered"], c["ambiguous"], c["unproved"]), (0, 2, 2))

    def test_threshold_uses_counts_not_rounded_percent(self):
        for names, expected in [([], None), (["f"] * 19 + ["x"], True), (["f"] * 19000 + ["x"] * 1001, False)]:
            capture(self.d, checks(*names), ["f"])
            self.assertIs(self.cli()["checks"]["all"]["at_least_95"], expected)

    def test_archive_has_no_numerator(self):
        path = self.d / "canary.txt"
        path.write_text(checks() + checks("f") + checks("f", "f") + "    Finished app\n")
        self.d = path
        c = self.cli("--checks-only")["checks"]["all"]
        self.assertEqual((c["total"], c["unproved"]), (3, 3))
        self.assertIsNone(c["percent"])
        self.assertIsNone(c["at_least_95"])

    def test_module_local_join_and_complete_manifest(self):
        manifest = self.d / "modules.tsv"
        manifest.write_text("a\ta.grl\na\ta2.grl\nb\tb.grl\n")
        capture(self.d / "units/a", checks("same"), ["same"], files=["a.grl", "a2.grl"])
        self.cli("--modules", error="captured units differ")
        capture(self.d / "units/b", checks("same", "same"), [], files=["b.grl"])
        result = self.cli("--modules")
        self.assertEqual(result["modules"], 2)
        self.assertEqual(result["checks"]["all"]["lowered"], 1)
        self.assertEqual(result["checks"]["all"]["unmatched"], 2)
        manifest.write_text("a\ta.grl\nb\tb.grl\n")
        self.cli("--modules", error="unit inputs differ")

    def test_failed_mir_unit_keeps_denominator_and_ignores_stale_dump(self):
        (self.d / "modules.tsv").write_text("a\ta.grl\nb\tb.grl\n")
        capture(self.d / "units/a", checks("f", "g"), ["f"], files=["a.grl"])
        capture(self.d / "units/b", checks("f", "f"), ["f"], files=["b.grl"])
        (self.d / "units/b/mir.status").write_text("124\n")
        result = self.cli("--modules")
        self.assertEqual(result["failed_mir"], {"b": {"exit": 124, "checks": 2}})
        c = result["checks"]["all"]
        self.assertEqual((c["lowered"], c["unavailable"], c["unproved"]), (1, 2, 3))
        self.assertEqual((c["percent"], c["best_if_available"]), (25, 75))
        (self.d / "units/b/native.status").write_text("1\n")
        self.cli("--modules", error="failed native pass")

    def test_explicit_partial_report_cannot_score(self):
        (self.d / "modules.tsv").write_text("a\ta.grl\nb\tb.grl\n")
        capture(self.d / "units/a", checks("f"), ["f"], files=["a.grl"])
        capture(self.d / "units/b", checks("g"), ["g"], files=["b.grl"])
        (self.d / "units/b/native.status").write_text("124\n")
        result = self.cli("--modules", "--subtotal")
        self.assertEqual(result["failed_native"], {"b": 124})
        self.assertEqual(result["checks"]["all"]["total"], 1)
        self.assertIsNone(result["checks"]["all"]["percent"])
        self.assertIsNone(result["by_kind"]["index"]["at_least_95"])

    def test_incomplete_or_wrong_formats_fail_closed(self):
        for file, value, error in [
            ("native.log", HEADER + "1\n", "truncated"),
            ("native.log", checks() + "  f\tsrc:3:4\tindex\n", "extra row"),
            ("native.log", HEADER + "1\n  f\tbad\tindex\n", "expected residual"),
            ("native.log", checks("f") + checks("f"), "multiple units"),
            ("native.log", "checks left in all included functions after optimisation (release): 1 (1 in program modules, 0 in library/runtime)\n", "format"),
            ("mir.log", "mir-stats: lowered=1 skipped=1\n", "counts disagree"),
            ("mir.log", "mir-stats: lowered=0 skipped=0\n", "counts disagree"),
            ("mir.s.mir", MIR + "fn @f() -> void {\nbb0:\n", "truncated"),
            ("mir.s.mir", MIR + "extern fn @f() -> void\n", "counts disagree"),
            ("mir.s.mir", "fn @f() -> void {\n}\n", "Grail MIR"),
            ("mir.status", "1\n", "failed mir"),
        ]:
            with self.subTest(file=file, value=value):
                capture(self.d, checks("f"), ["f"])
                (self.d / file).write_text(value)
                self.cli(error=error)

    def test_rejects_plain_dump_or_mismatched_program(self):
        capture(self.d, checks("f"), ["f"])
        argv = self.d / "mir.cmd"
        original = argv.read_text()
        argv.write_text(original.replace("--backend=mir-native", ""))
        self.cli(error="expected one --backend=mir-native")
        argv.write_text(original.replace("main.grl", "other.grl"))
        self.cli(error="inputs differ")


if __name__ == "__main__":
    unittest.main()
