#!/usr/bin/env python3
"""Replay audit45 observations, not acceptance criteria for future compilers."""

import argparse
import os
import subprocess
import tempfile
from pathlib import Path
from typing import NamedTuple

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]


class Case(NamedTuple):
    name: str
    source: str
    stdout: str = ""
    reject: str = ""  # diagnostic fragment at the pinned revision


def fixture(name: str) -> str:
    return (HERE / "cases" / (name + ".grl")).read_text(encoding="utf-8")


FAULT = """@derive(Error)
enum Fault { Empty }
fn parse(n: u64) -> Fault!u64 { if n == 0 { return Fault::Empty; } n }
"""


def forwarding():
    # Same caller/coalescing policy. Keep ordinary-value controls even for rejected cases.
    for name, module, expr, rejected in [
        ("identity", "core", "core::identity(V)", True),
        ("lock", "sync", "Mutex::new(0).lock(|x| V)", False),
        ("shield", "task", "task::shield(100, || V)", False),
        ("task", "", "task_scope(|s| { s.spawn(|| V).join() })", False),
        ("class", "pool", "pool::with_class(pool::Class::Normal, || V)", True),
        ("job", "pool", "pool::spawn(|| V).join()", True),
        ("lazy", "core", "seed.map_or_else(|| V, |n| V)", False),
        ("eager", "core", "seed.map_or(V, |n| V)", True),
    ]:
        head = (f"use {module};\n" if module else "") + FAULT
        seed = "seed: u64? = Some(2); " if "seed." in expr else ""
        for kind, value, suffix in [("num", "2", ""), ("result", "parse(2)", " ?? 0")]:
            call = expr.replace("V", value)
            src = head + f"fn main() {{ {seed}r := {call}; println(r{suffix}); }}"
            err = "E6201" if rejected and kind == "result" else ""
            yield Case(f"forward.{name}.{kind}", src, "2", err)

    plus = "fn plus(x: Fault!u64, y: u64) -> Fault!u64 { parse((x?) + y) }\n"
    reduce = """fn reduce<A: linear, C: FnMut(A, u64) -> A>(v: u64[], init: A, step: C) -> A {
    mut current := init;
    for x in v { current = step(current, x); }
    current
}
"""
    yield Case(
        "fold.num",
        "use vecs; fn main() { println(u64[1].fold(2, |x, y| x + y)); }",
        "3",
    )
    yield Case(
        "fold.result",
        "use vecs;\n"
        + FAULT
        + plus
        + "fn main() { println(u64[1].fold(parse(2), plus) ?? 0); }",
        reject="E6201",
    )
    yield Case(
        "fold.local",
        FAULT
        + plus
        + reduce
        + """fn main() {
    println(reduce(u64[1], parse(2), plus) ?? 0);
    println(reduce(u64[1], parse(0), plus) ?? 0);
    println(reduce(u64[], parse(2), plus) ?? 0);
}""",
        "3\n0\n2",
    )
    yield Case(
        "forward.linear",
        FAULT
        + """fn relay<T: linear>(x: T) -> T { x }
fn main() { println(relay(parse(0)) ?? 7); }""",
        "7",
    )
    yield Case(
        "forward.discard",
        FAULT
        + """fn relay<T: linear>(x: T) -> T { x }
fn main() { relay(parse(0)); }""",
        reject="E6200",
    )


def syntax_and_cost():
    yield Case(
        "syntax.named",
        FAULT
        + """fn read(x: Fault!u64) -> u64 { x ?? 0 }
fn main() { println(read(parse(2))); }""",
        "2",
    )
    for name, ty, err in [
        ("bare", "Fault!u64", "found `!`"),
        ("group", "(Fault!u64)", ""),
    ]:
        yield Case(
            "syntax." + name,
            FAULT
            + f"fn main() {{ f := |x: {ty}| -> u64 {{ x ?? 0 }}; println(f(parse(2))); }}",
            "2",
            err,
        )
    for name, ty, err in [("typed", "Fault!u64", ""), ("erased", "!u64", "@no_alloc")]:
        yield Case(
            "erase." + name,
            FAULT
            + f"@no_alloc fn forward(n: u64) -> {ty} {{ parse(n)? }}\n"
            + "fn main() { println(forward(0) ?? 7); }",
            "7",
            err,
        )
    for name, ty, err in [
        ("typed", "Fault!u64", ""),
        ("erased", "!u64", "cannot transfer spawned result"),
    ]:
        yield Case(
            "spawn." + name,
            FAULT
            + f"fn work(n: u64) -> {ty} {{ parse(n)? }}\n"
            + "fn main() { v := task_scope(|s| { s.spawn(|| work(0)).join() }); println(v ?? 7); }",
            "7",
            err,
        )
    for name, expr, err in [("bytes", "v", ""), ("str", "v.bytes()", "rt_vslice_into")]:
        ty, arg = ("&[u8]", 'b"12"') if name == "bytes" else ("&str", '"12"')
        yield Case(
            "view." + name,
            f"""@no_alloc @no_panic fn total(v: {ty}) -> u64 {{
    mut x := 0;
    for b in {expr} {{ x = x.wrap_add(b.u64()); }}
    x
}}
fn main() {{ println(total({arg})); }}""",
            "99",
            err,
        )
    for name, expr, err in [
        ("inline", "u64::MAX - 1", "@no_panic"),
        ("const", "LIMIT", ""),
    ]:
        yield Case(
            "proof." + name,
            "const LIMIT: u64 = u64::MAX - 1;\n"
            + f"@no_panic fn ceiling() -> u64 {{ {expr} }}\nfn main() {{ println(ceiling()); }}",
            "18446744073709551614",
            err,
        )
    yield Case(
        "proof.guard",
        FAULT
        + """@no_panic fn next(n: u64) -> Fault!u64 {
    if n == u64::MAX { return Fault::Empty; }
    n + 1
}
fn main() { println(next(u64::MAX) ?? 7); }""",
        "7",
    )
    yield Case(
        "proof.unguarded",
        "@no_panic fn next(n: u64) -> u64 { n + 1 } fn main() {}",
        reject="@no_panic",
    )


def boundaries():
    yield Case("decimal.policies", fixture("decimal"), "matched")
    # Baseline only! Columns: label, raw count, text count, invalid pieces (should be zero).
    yield Case(
        "text.split",
        fixture("text"),
        """empty 2 2 0
ascii 3 3 0
accent 4 4 2
wide 6 6 4
separator 2 2 0
nonascii 2 2 0""",
    )
    yield Case("publish.phase", fixture("publish"), "before old\nafter new")
    yield Case(
        "thread.flag",
        fixture("flag"),
        "ok 2\nflag after join: true\nfailed: 2\nflag after join: false",
    )
    for mode, (name, event, acquired) in enumerate(
        [
            ("ordinary", "ordinary", "true"),
            ("panic", "trap 13", "false"),
            ("overflow", "trap 2", "false"),
            ("cancel", "cancelled", "true"),
            ("after_close", "trap 13", "true"),
        ]
    ):
        src = fixture("worker").replace("mode := 0;", f"mode := {mode};")
        yield Case("worker." + name, src, f"locked\n{event}\nreacquired {acquired}")
    yield Case(
        "lock.yield",
        """use sync;
use host;
fn main() {
    m := Mutex::new(0);
    n := task_scope(|s| { s.spawn(|| m.lock(|x| { host::yield_now(); x.* })).join() });
    println(n);
}""",
        "0",
    )
    yield Case(
        "lock.wait",
        """use sync;
use time;
fn main() {
    m := Mutex::new(0);
    m.lock(|x| { time::sleep_ms(1).ignore(); });
}""",
        reject="E6150",
    )
    yield Case(
        "lock.suspend",
        "use host; @no_suspend fn f() { host::yield_now(); } fn main() {}",
        reject="@no_suspend",
    )


def cleanup():
    # Reproduce the witness in comparisons/nim-mojo.md, including a positive transfer control.
    probe = fixture("capture")
    strict = probe.replace("<no_block>", "<no_block, drop(no_block)>")
    yield Case("capture.residual", probe, "false\n5\ntrue")
    yield Case("capture.strict", strict, reject="E6122")
    yield Case("capture.borrow", strict.replace("[move p]", "[&p]"), "5\ntrue\ntrue")
    yield Case(
        "capture.local",
        probe.replace("v.* += p.n;", "x := p; v.* += x.n;"),
        reject="E6150",
    )
    returned = fixture("transfer")
    yield Case("capture.transfer", returned, "3\ndrop")
    yield Case(
        "capture.transfer_strict",
        returned.replace("<no_block>", "<no_block, drop(no_block)>"),
        reject="E6122",
    )


def replay(case: Case, command: list[str]) -> str:
    # No shared paths between examples: the lock probe must not touch an existing file.
    with tempfile.TemporaryDirectory(prefix="audit45-") as tmp:
        (Path(tmp) / "main.grl").write_text(case.source + "\n", encoding="utf-8")
        build = subprocess.run(
            command,
            check=False,
            cwd=tmp,
            env={**os.environ, "GRAIL_HOME": str(ROOT)},
            text=True,
            capture_output=True,
            timeout=60,
        )
        diag = build.stdout + build.stderr
        if case.reject:
            if build.returncode == 1 and case.reject in diag and "error" in diag:
                return ""
            return f"expected rejection {case.reject!r}, build exit {build.returncode}\n{diag}"
        if build.returncode:
            return f"build exit {build.returncode}\n{diag}"
        run = subprocess.run(
            ["./sample"],
            check=False,
            cwd=tmp,
            text=True,
            capture_output=True,
            timeout=10,
        )
        if run.returncode or run.stdout.rstrip("\n") != case.stdout:
            return (
                f"exit {run.returncode}: expected {case.stdout!r}, got {run.stdout!r}"
                f"\n{run.stderr}"
            )
        return ""


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument(
        "prefix", nargs="?", default="", help="select a case name or prefix"
    )
    cli.add_argument(
        "--show", action="store_true", help="print sources instead of compiling"
    )
    cli.add_argument("--release", action="store_true")
    args = cli.parse_args()
    cases = [
        case
        for section in (forwarding, syntax_and_cost, boundaries, cleanup)
        for case in section()
        if case.name.startswith(args.prefix)
    ]
    if not cases:
        cli.error("no matching cases")
    if args.show:
        for case in cases:
            print(f"// {case.name}\n{case.source}\n")
        return 0
    if not os.environ.get("GRAIL_COMPILER"):
        cli.error('set GRAIL_COMPILER="$(bun tools/native.mjs build)"')
    cmd = [str(Path(os.environ["GRAIL_COMPILER"]).resolve()), "build"]
    if args.release:
        cmd.append("--release")
    cmd.extend(["main.grl", "-o", "sample"])
    changed = 0
    for case in cases:
        try:
            difference = replay(case, cmd)
        except (OSError, subprocess.TimeoutExpired) as exc:
            difference = str(exc)
        if difference:
            changed += 1
            print(f"CHANGED {case.name}: {difference}")
        else:
            print(f"observed {case.name}: {case.reject or repr(case.stdout)}")
    print(
        f"{len(cases) - changed}/{len(cases)} match 1538d1266 (includes known defects)"
    )
    return int(changed != 0)


if __name__ == "__main__":
    raise SystemExit(main())
