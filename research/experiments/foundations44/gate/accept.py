#!/usr/bin/env python3
"""0.6.1 post-fix oracles. See gate/README.md; deliberately not a run.py study."""

import argparse
import ast
import json
import os
import re
import runpy
import shutil
import signal
import subprocess
import sys
import tempfile
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from types import SimpleNamespace

F44 = Path(__file__).resolve().parents[1]
ROOT = F44.parents[2]
DEFAULT = ROOT / "dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler"
G = Path(os.environ.get("GRAIL", DEFAULT)).resolve()
ENV = {k: v for k, v in os.environ.items() if not k.startswith("GRAIL")}
ENV.update(GRAIL=str(G), GRAIL_HOME=str(ROOT), GRAIL_JOBS="2", GRAIL_LSP_COMPILER=str(G))
PROFILES = [(), ("--release",)]
DIAG = {
    "S22": "E6148: guarded patterns do not establish exhaustive coverage",
    "Q03": "E6103: simulation requires a positive count and at least one check",
    "Q04": "E6104: rename would change a binding",
    "U02": "E6106: source is not valid UTF-8",
    "M04": "E6107: dependency requires an incompatible Grail version",
    "M03": "E6108: grail.lock does not match the dependency graph; run grail update",
    "M05": "E6109: ambiguous binding names distinct declarations",
    "S03": "E6110: unsafe function called outside an `unsafe` block",
    "M01": "E6111: cannot initialize an omitted private field",
    "M02": "E6112: cannot initialize an omitted package-only field",
    "E02": "E6113: console output is not allowed at compile time",
    "E04": "E6116: cannot derive Ord for floating-point data without a total order",
    "S06": "E6117: generic recursion grows an instance argument",
    "S02": "E6119: unsafe function cannot become a safe callable",
    "S01": "E6120: callback result may escape a fresh input borrow",
    "S07": "E6121: borrow is still used by implicit destruction",
    "S08": "E6122: callable cleanup may violate the declared effect bound",
    "S10": "E6123: shared slice elements must be shareable",
    "S18": "E6125: raw pointer conflicts with its source borrow",
    "S19": "E6126: raw write value does not match the pointee type",
    "S11": "E6127: scoped thread state is private",
    "S12": "E6128: Local requires a private key and exclusive context",
    "S15": "E6129: bump allocation metadata is private",
    "U01": "E6131: validated UTF-8 storage is private",
    "S21": "E6133: global overflow wrapping is unsupported; use explicit wrapping operations",
    "T00": "E6137: GRAIL_TASKS=thread is unsupported; use the green scheduler",
    "S14": "E6138: CancelToken requires a scope-bound lifetime",
    "S13": "E6139: thread-affine value may be live across suspension",
    "B01": "E6142: indirect C call requires an unsafe block",
    "B02": "E6143: unverified C record passing mode",
    "B03": "E6144: unverified C enum representation",
    "B04": "E6145: unsupported C calling convention",
    "H02": "E6146: macOS executable requires a verified SDK link",
    "B11": "E6147: shader layout does not match the host schema",
}


@lru_cache(None)
def fixture(name):
    # Only import studies with guarded mains. Reuse their source generators, not
    # their baseline expectations, subprocess wrappers or execution paths.
    return SimpleNamespace(**runpy.run_path(str(F44 / name / "run.py")))


# Existing negative controls use the studies' labels as keys, not as substrings.
MOVED = "use of moved, borrowed or partially initialized value: "
OLD = {
    "type mismatch": "E0004: type mismatch",
    "E0016": "E0016: drop of moved or unavailable value",
    "E0008": "E0008: borrow conflicts with active access",
    "not shareable": "cannot transfer closure capture `s`: s is thread-affine (declared transferable, not shareable)",
    "private field": "cannot set the private field `result` of `thread::Thread` from module `main`",
    "cannot transfer spawned item": "cannot transfer spawned item: thread-affine (a foreign handle with no audited classification)",
    "cannot contain borrows or Task handles": "task_scope result cannot contain borrows or Task handles",
    "use of moved, borrowed": "E0006: " + MOVED + "`v` holds no value yet",
    "was moved": "E0006: " + MOVED + "`v` was moved, so it cannot be read here",
    "borrowed exclusively": "E0006: " + MOVED + "`v` is borrowed exclusively, so it cannot be read here",
    "`t` was moved": "E0006: " + MOVED + "`t` was moved, so it cannot be read here",
    "performs a heap allocation": "`@no_alloc` function `allocates` performs a heap allocation: it calls allocates -> rt_new -> rt_alloc",
    "`false` is not covered": "E0011: non-exhaustive match: `false` is not covered (add an arm for it, or a _ arm)",
    "non-exhaustive": "E0011: non-exhaustive match: `true` and `false` are not covered",
    "invalid UTF-8": r"\x escape above \x7F would make invalid UTF-8; use \u{...}",
    "extern C call requires an unsafe block": "E0020: extern C call requires an unsafe block",
    "@assert failed: asset": "E0019: @assert failed: asset",
    "@assert failed: arm": "E0019: @assert failed: arm",
    "literal": "E0015: integer 256 is out of range for u8 (0..=255)",
    "added": "dependency <extra> is not in grail.lock: run `grail update`",
}
OLD["borrow conflicts"] = OLD["E0008"]
OLD["drop of moved"] = OLD["E0016"]


def primary(log, directory=None):
    # Parse only the first primary, and its own directly attached source block.
    # Explanations and subsequent diagnostics are never evidence for this one.
    header = re.search(r"^error(?:\[(E\d+)\])?: ([^\n]+)$", log, re.MULTILINE)
    if not header:
        return None
    code, message = header.groups()
    span = None
    # The primary's caret line may follow secondary labels (`- `p` borrows `v` here`) of the same
    # source block, each a source line and its marker line.
    site = re.match(
        r"(?:\n += [^\n]*)*\n +--> (.+):([1-9]\d*):([1-9]\d*)\n +\|\n"
        r"(?: *\d+ \| [^\n]*\n +\| +[^\n^]*\n)*? *(\d+) \| [^\n]*\n +\| +(\^+)",
        log[header.end() :],
    )
    if site and directory:
        file, line, col, shown, marker = site.groups()
        path = (directory / file).resolve()
        if line == shown and path.is_relative_to(directory.resolve()) and path.is_file():
            span = (str(path.relative_to(directory.resolve())), int(line), int(col), len(marker))
    return code, message, span


def matches(record, expected):
    if not record:
        return False
    code, message, _ = record
    if expected == "package demo needs grail":
        return not code and bool(
            re.fullmatch(r"package demo needs grail >=99\.0\.0, but this is grail \d+\.\d+\.\d+", message)
        )
    if expected == "added" and (code, message) == tuple(DIAG["M03"].split(": ", 1)):
        return True
    if expected == "unsafe function called outside an `unsafe` block" and code == "E6110":
        return message == expected
    wanted = DIAG.get(expected, OLD.get(expected, expected))
    if re.match(r"^E\d+: ", wanted):
        return (code, message) == tuple(wanted.split(": ", 1))
    return not code and message == wanted


def diagnostic(log, expected):
    return matches(primary(log), expected)


class Case:
    def __init__(self, key, root):
        self.key = key
        self.root = root
        self.d = root / "src"
        self.d.mkdir()
        self.failures = []
        self.controls = []
        self.count = self.control_count = 0

    def put(self, name, src):
        path = self.d / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(src if isinstance(src, bytes) else src.encode())
        return path

    def call(self, *args, exe=str(G), cache=None, data=None, **env):
        # Only explicit histories can share a store. Even concurrent test clients
        # and children of the editor get private locations outside the sources.
        store = self.root / cache if cache else Path(tempfile.mkdtemp(dir=self.root))
        e = dict(
            ENV,
            PWD=str(self.d),
            TMPDIR=str(self.root),
            GRAIL_CACHE_DIR=str(store),
            GRAIL_PKG_STORE=str(self.root / "pkg"),
            **env,
        )
        p = subprocess.run(
            [exe, *args], cwd=self.d, env=e, timeout=90, capture_output=True, check=False, input=data
        )
        out, err = (s.decode("utf-8", "replace") for s in (p.stdout, p.stderr))
        return SimpleNamespace(rc=p.returncode, out=out, err=err, log=out + err, raw=p.stdout)

    def want(self, name, ok, p, control=False):
        if control:
            self.control_count += 1
        else:
            self.count += 1
        if not ok:
            detail = f"exit {p.rc}: {p.log.strip()[:280]}" if hasattr(p, "rc") else str(p)[:320]
            (self.controls if control else self.failures).append(f"{name}: {detail}")
        return ok

    def verdict(self, name, p, error=None, control=False):
        record = primary(p.log, self.d)
        if error:
            needs_site = error not in {"M03", "M04", "added", "package demo needs grail", "S21"}
            ok = p.rc == 1 and matches(record, error) and (not needs_site or bool(record and record[2]))
        else:
            ok = p.rc == 0 and p.out.strip() == "ok" and not record
        self.want(
            name + (f" expected {DIAG.get(error, error)}" if error else ""), ok, p, control or not error
        )
        return (p.rc, record) if ok else None

    def check(self, name, src, error=None, *, both=False, flags=(), control=False, line=None):
        # Negative programs end here. Never dispatch build/run based on a verdict.
        self.put("p.grl", src)
        for mode in [("--no-cache",), ()] if both else [("--no-cache",)]:
            p = self.call("check", "--module-root", ".", *mode, *flags, "p.grl")
            result = self.verdict(name + (" whole" if mode else " modular"), p, error, control)
            if line is not None and result and result[1] and result[1][2]:
                self.want(name + " primary site", result[1][2][:2] == ("p.grl", line), result)

    def build(self, src, flags=()):
        self.put("p.grl", src)
        (self.d / "bin").unlink(missing_ok=True)
        p = self.call("build", *flags, "p.grl", "-o", "bin")
        if p.rc or not (self.d / "bin").is_file():
            raise RuntimeError(f"build {flags}: exit {p.rc}: {p.log[:500]}")

    def output(self, label, expected, *args, control=False, **env):
        p = self.call(*args, exe="./bin", **env)
        self.want(f"{label} expected {expected}", p.rc == 0 and p.out.split() == expected.split(), p, control)


def S01(c):
    e = fixture("escape")
    for name, body, seen, sound in e.cases():
        if seen == "ok":
            c.check(name, e.PRELUDE + body + "fn main() {}", "S01" if sound == "reject" else None)
    for name, intent, error, src in fixture("lending").cases("cases.grl"):
        if not error:
            c.check(
                name, (F44 / "lending/lending.grl").read_text() + src, "S01" if intent == "invalid" else None
            )


UNSAFE_CALL = "unsafe function called outside an `unsafe` block"


def S02(c):
    f = fixture("checker")
    local = "fn main(){f:Fn(u64)->u64 = marked; f(1);}"
    unsafe = "unsafe " + f.IDENTITY
    for use in (
        local,
        "fn main(){f:fn(u64)->u64 = marked;}",
        "fn invoke<F: Fn(u64)->u64>(f:F)->u64 {f(1)} fn main(){invoke(marked);}",
        "fn apply(f:Fn(u64)->u64)->u64 {f(1)} fn main(){apply(marked);}",
    ):
        c.check("safe", f.IDENTITY + use)
        c.check("value", unsafe + use, "S02")
    c.check(
        "specialized",
        "unsafe fn marked<T>(n:T)->T {n}\n" + local.replace("= marked", "= unsafe { marked<u64> }"),
        "S02",
    )
    c.check(
        "wrapper", unsafe + "fn safe(n:u64)->u64 { unsafe {marked(n)} }" + local.replace("marked", "safe")
    )
    c.check("mismatch", unsafe + local.replace("->u64", "->bool"), "type mismatch", control=True)
    c.put("dep.grl", "module dep;\npub unsafe fn v()->u64 {1}")
    for annotation in ("", ":unsafe fn(u64)->u64 ", ":unsafe Fn(u64)->u64 "):
        prefix = "fn main(){f" + (annotation or ":") + "=marked; "
        c.check("indirect unsafe", unsafe + prefix + "f(1);}", UNSAFE_CALL)
        c.check("guarded indirect", unsafe + prefix + "unsafe { f(1); }}")
    c.check("specialized guarded", "unsafe fn marked<T>(n:T)->T {n} fn main(){f:=marked<u64>; unsafe { f(1); }}")
    c.check("unsafe bound", unsafe + "fn apply<F: unsafe Fn(u64)->u64>(f:F)->u64 {unsafe {f(1)}} fn main(){apply(marked);}")
    c.check("imported value", "use dep;\nfn main() { f:=dep::v; f(); }", UNSAFE_CALL, both=True)
    c.check("imported erased", "use dep;\nfn main() { f:Fn()->u64 = dep::v; }", "S02", both=True)
    c.check("direct", unsafe + f.DIRECT, f.UNSAFE, control=True)


def history(c, label, states, args=("--module-root", ".", "p.grl"), *, control=False):
    # Recreate whole/empty stores at every step. Keep two independent warm
    # histories, through a failed edit and undo. Compare primary errors + spans.
    root = c.d
    initial = (root / "grail.lock").read_bytes() if not args else None
    for i, (files, error) in enumerate([*states, states[0]]):
        for path, src in files.items():
            c.put(path, src)
        reference = None
        for mode, flags, cache, replay in [
            ("whole", ["--no-cache"], None, "0"),
            ("fresh", [], None, "1"),
            ("off", [], label + "-off", "0"),
            ("warm", [], label + "-on", "1"),
        ]:
            # Native-probe stores live in .work, not GRAIL_CACHE_DIR.
            c.d = c.root / (cache + "-src" if cache else f"{label}-{mode}-{i}")
            if not c.d.exists():
                shutil.copytree(root, c.d, ignore=shutil.ignore_patterns(".work"))
            else:
                for path, src in files.items():
                    c.put(path, src)
            p = c.call("check", *flags, *args, cache=cache, GRAIL_FN_CACHE=replay)
            name = f"{label}/{i}/{mode}"
            if initial is not None:
                lock = c.d / "grail.lock"
                c.want(name + " unchanged lock", lock.is_file() and lock.read_bytes() == initial, lock, True)
            result = c.verdict(name, p, error, control)
            c.d = root
            if mode == "whole":
                reference = result
            else:
                c.want(
                    name + " parity",
                    result is not None and result == reference,
                    result,
                    control=control or not error,
                )


def S03(c):
    for n in (0, 1, 3):
        files = {"dep.grl": "module dep;\npub fn v()->u64 {1}"}
        mod = "dep"
        for j in range(n):
            alias = f"m{j}"
            files[alias + ".grl"] = f"module {alias};\npub use {mod}::v;"
            mod = alias
        files["p.grl"] = f"use {mod};\nfn main() {{ {mod}::v(); }}"
        unsafe = dict(files, **{"dep.grl": "module dep;\npub unsafe fn v()->u64 {1}"})
        history(c, f"aliases{n}", [(files, None), (unsafe, "S03")])
        c.put("dep.grl", unsafe["dep.grl"])
        c.check("guarded", f"use {mod};\nfn main() {{ unsafe {{ {mod}::v(); }} }}", both=True)


def S04(c):
    f = fixture("checker")
    required = f.PLAIN.replace("id:1", "")
    alloc = "fn allocates()->u64[] {return u64[1];} fn main(){}"
    nested = "struct Token { id:u64 } struct Outer { t:Token } " + (
        "fn main(){t:=Outer{t:Token{id:1}}; a:=t; b:=t;}"
    )
    params = "fn f(x:u64=1)->u64 {x} fn main(){f();}"
    named = "fn f(x:u64)->u64 {x} fn main(){f(x:1);}"
    for label, before, after, msg in [
        ("transitive", nested, "@move " + nested, f.MOVED),
        (
            "parameter-default", params, params.replace("=1", ""),
            "call to `f` leaves `x` without an argument, and it has no default",
        ),
        ("parameter-name", named, named.replace("x", "z", 2), "no parameter named `x` in `f`"),
        ("move", f.PLAIN, f.MOVE, f.MOVED),
        ("unsafe", f.IDENTITY + f.DIRECT, "unsafe " + f.IDENTITY + f.DIRECT, f.UNSAFE),
        ("error", f.PLAIN, f.PLAIN.replace("struct", "error"), f.MOVED),
        ("default", required.replace("id:u64", "id:u64=0"), required, "record construction omits fields"),
        ("body", f.PLAIN, f.MOVE.replace("id:1", "id:2"), f.MOVED),
        ("drop", f.PLAIN, f.PLAIN + "\nimpl Drop for Token { fn drop(&mut self) {} }", f.MOVED),
        ("claim", alloc, "@no_alloc\n" + alloc, "performs a heap allocation"),
    ]:
        history(c, label, [({"p.grl": before}, None), ({"p.grl": after}, msg)])
    dep = "module policy; pub struct Token { pub id:u64 }"
    use = "use policy; " + f.PLAIN.splitlines()[1].replace("Token", "policy::Token")
    for name, changed, msg in [
        (
            "privacy",
            dep.replace("pub id", "id"),
            "cannot set the private field `id` of `policy::Token` from module `main`",
        ),
        ("import", dep.replace("struct", "@move struct"), f.MOVED),
    ]:
        history(c, name, [({"p.grl": use, "policy.grl": dep}, None), ({"policy.grl": changed}, msg)])


def S05(c):
    g = fixture("generics")
    for depth in (16, 17):
        for flags in PROFILES:
            c.build(g.nest(g.TAGS, depth, "A {}", "B {}"), flags)
            c.output(f"read {depth} {flags}", "11 22", control=depth == 16)
            # Keep the identity calls visible even under LLVM inlining. The cold
            # branch is opaque to the optimizer and unused for this probe.
            layout = g.nest(g.LAYOUT, depth, "Small { x: 1 }", "Big { x: 5, y: 6, z: 7, w: 8 }")
            cold = "if host::now_ns()==0 {" + "println(0);" * 32 + "} "
            c.build("use host;\n" + layout.replace("return x;", cold + "return x;"), flags)
            p = c.call("--disassemble=f_4_main_main", "bin", exe="objdump")
            targets = re.findall(r"\bcallq?\s+([0-9a-f]+) <(f_4_main_id\$[\w$]+)>", p.out)
            safe = (
                p.rc == 0
                and len(targets) == 2
                and len({int(a, 16) for a, _ in targets}) == 2
                and len({s for _, s in targets}) == 2
            )
            if c.want(f"id {depth} {flags} distinct call targets", safe, targets, depth == 16):
                c.output(f"id {depth} {flags}", "1 8", control=depth == 16)


def S06(c):
    g = fixture("generics")
    c.check("rec", g.POLY, "S06")
    for name, graph in g.CASES.items():
        src = g.render(graph, "grl")
        error = "S06" if name in ("grow", "mutual") else None
        c.check(name, src, error)
        if error:
            c.check(name + " unused", src.split("fn main")[0] + "fn main(){}", error)
    # A template check replayed from the store still contributes its instance edges: `a` names
    # only `b`, whose text does not change, so `a` is replayed warm when an edit to `c` closes a
    # growing cycle a -> b -> c -> a through it.
    a = "fn a<T>(x: T, n: u64) -> u64 { if n == 0 { return 0; } return b(x, n - 1); }\n"
    b = "fn b<T>(x: T, n: u64) -> u64 { if n == 0 { return 1; } return c(x, n - 1); }\n"
    cc = "fn c<T>(x: T, n: u64) -> u64 { if n == 0 { return 2; } return a(ARG, n - 1); }\n"
    main = "fn main(){ println(a(1, 3)); }\n"
    history(c, "grow-warm", [
        ({"p.grl": a + b + cc.replace("ARG", "x") + main}, None),
        ({"p.grl": a + b + cc.replace("ARG", "Some(x)") + main}, "S06"),
    ])
    # Instances whose type arguments double at each level are refused by the instantiation budget
    # before they are spelled out, the same way cold and warm.
    levels = "\n".join(f"fn f{i}<T>(x: u64) -> u64 {{ return f{i + 1}<(T, T)>(x) + f{i + 1}<T>(x + 1); }}" for i in range(24))
    history(c, "budget", [({"p.grl": levels + "\nfn f24<T>(x: u64) -> u64 { return x; }\nfn main() { println(f0<u8>(1)); }\n"},
                           "E6210: work budget exceeded: generic instantiation of `f14<..>` needs more than 65536 steps")])


def S07(c):
    d = fixture("drop")
    for name, (body, seen, sound) in d.D1.items():
        error = None if sound == "ok" else ("S07" if seen == "ok" else seen)
        c.check(name, d.WATCH.replace("BODY", body), error, control=name.startswith("ctl:"))
    for body, error in [
        ("mut w:=Watch{s:&v}; w=Watch{s:&u}; v.drop();", None),
        ("mut w:=Watch{s:&v}; w=Watch{s:&u}; u.drop();", "S07"),
        ("w:=Watch{s:&v}; x:=w; v.drop(); return;", "S07"),
        ("r:=rc::Rc::new(Watch{s:&v}); q:=r.clone(); r.drop(); v.drop();", "S07"),
        ("for i in 2 { w:=Watch{s:&v}; v.push(i.u8()); continue; }", "S07"),
    ]:
        c.check(body, d.WATCH.replace("BODY", body), error)


def S08(c):
    for claim, body in [
        ("no_alloc", "mut b:=u64[]; b.push(self.x);"),
        ("no_block", "host::sleep_ms(self.x);"),
        ("no_panic", "assert(self.x==0);"),
        ("deterministic", "println(self.x);"),
    ]:
        src = f"""use host; struct Token {{ x:u64 }}
impl Drop for Token {{ fn drop(&mut self) {{ {body} }} }}
@{claim} fn sink(f: Fn() -> u64) -> u64 {{ return 0; }}
fn main() -> u64 {{ t:=Token{{x:1}}; return sink([move t] || t.x); }}"""
        c.check(claim, src, "S08")
        c.check("quiet " + claim, src.replace(body, ""))
        c.check("borrowing " + claim, src.replace("[move t] || t.x", "|| t.x"))
        c.check("forward " + claim, src.replace("fn main()", "fn pass(f: Fn() -> u64) -> u64 { return sink(f); }\nfn main()").replace("sink([move t] || t.x)", "pass([move t] || t.x)"), "S08")
        c.check("value " + claim, src.replace("return sink([move t] || t.x)", f"h: fn(Fn<{claim}, drop({claim})>() -> u64) -> u64 = sink; return h([move t] || t.x)"), "S08")
        c.check(
            "direct " + claim,
            src.replace("Fn() -> u64", "Token").replace("[move t] || t.x", "t"),
            {
                "no_alloc": "`@no_alloc` function `sink` performs a heap allocation: it calls sink -> drop glue for `main::Token` -> drop -> rt_new -> rt_alloc",
                "no_block": "`@no_block` function `sink` can block: it calls sink -> drop glue for `main::Token` -> drop -> f_host_sleep_ms -> rt_sleep_for",
                "no_panic": "`@no_panic` function `sink` can fail: it calls sink -> drop glue for `main::Token` -> drop -> rt_abort",
                "deterministic": "`@deterministic` cannot verify `sink`: sink -> drop glue for `main::Token` -> drop -> rt_print_number",
            }[claim],
            control=True,
        )


def threads(c, *names):
    cases = {n: (s, err) for n, s, err in fixture("concurrency").cases()}
    for name in names:
        src, error = cases[name]
        if name == "detach":
            # A closure borrows what it captures unless its list says otherwise (C3): the detached
            # thread is handed the vector with `[move r]`, as the 0.6.0 study's spelling moved it.
            src = src.replace("|c: &thread::Ctx|", "[move r] |c: &thread::Ctx|")
        bad = name.startswith("!")
        c.check(name, src, c.key if bad else error or None, control=not bad)


def S09(c):
    threads(c, "scope", "conflict", "detach")
    f = fixture("concurrency")
    # Make the child's write observable *at* recovery, not just after another
    # sleep. Run both contained failure paths, with the borrower delayed.
    freed = "use host; " + f.FREED.replace(
        "return r.*;", "host::sleep_ms(10); println(r.*); return r.*;"
    )
    poison = "use host; " + f.POISON.replace(
        "p[0] = 1;", "host::sleep_ms(10); p[0] = 1;"
    ).replace("p[0] = n;", "assert(p[0] == 1); p[0] = n;")
    for flags in PROFILES:
        c.build(freed, flags)
        c.output(f"before stack release {flags}", "0 13")
    # G4: a lock callback cannot block, so the poison path - a borrowing thread scope inside
    # lock_with that fails - is refused before it can run. What the drain guarded (no lock is
    # released while a borrower of the failed stack still runs) holds because nothing can borrow
    # and wait under a lock at all.
    c.check("poison under a lock", poison, "a lock_with callback must not block")


def S10(c):
    threads(c, "!slice", "slice.share", "vector.ref")
    slice = "use thread; handle H: transferable;\nfn main() { mut f: H; a := H[f]; s := &a[0..1]; need(s); }\nfn need<T: Send>(x: T) {}"
    c.check("generic Send", slice, "S10")
    c.check("generic shareable", slice.replace("transferable;", "transferable, shareable;"))


def S11(c):
    threads(c, "!record", "!ledger", "private", "scope")


def S12(c):
    threads(c, "!key", "!nest")
    c.check("local", fixture("concurrency").LOCAL.replace("BODY", "return 0;"))


def S13(c):
    threads(c, "!migrate", "item", "transfer")
    c.check("transferable", fixture("concurrency").MIGRATE.replace("handle H;", "handle H: transferable;"))


TASK = "use host;\nWORK\nfn body<s>(sc:&s Scope<u64>, c:u64)->RET { BODY }\nfn main(){ MAIN }"
WORK = "fn work(n:u64,c:u64)->u64 {return n+c;}"


def task(ret, body, main, work=WORK):
    return TASK.replace("WORK", work).replace("RET", ret).replace("BODY", body).replace("MAIN", main)


def S14(c):
    read = "t:=task_scope(1,body); println(t.cancelled());"
    c.check(
        "local token",
        task("u64", "t:=sc.token(); println(t.cancelled()); return 0;", "task_scope(1,body);"),
        "S14",
    )
    c.check(
        "injected token",
        task(
            "u64",
            "return sc.spawn(1,observe).join();",
            "task_scope(1,body);",
            "fn observe(i:u64,c:u64,t:CancelToken)->u64 {println(t.cancelled()); return i;}",
        ),
        "S14",
    )
    c.check("direct", task("CancelToken", "return sc.token();", read), "S14")
    c.check(
        "aggregate",
        task(
            "Box",
            "return Box{t:sc.token()};",
            "b:=task_scope(1,body); println(b.t.cancelled());",
            "struct Box {t:CancelToken}",
        ),
        "S14",
    )
    c.check(
        "child",
        task(
            "CancelToken",
            "return sc.spawn(1,own).join();",
            read,
            "fn own(i:u64,c:u64,t:CancelToken)->CancelToken {return t;}",
        ),
        "S14",
    )
    c.check(
        "handle",
        task("Task<u64>", "return sc.spawn(5,work);", "t:=task_scope(1,body); println(t.join());"),
        "cannot contain borrows or Task handles",
        control=True,
    )
    c.check("cancel", task("u64", "sc.cancel(); return 0;", "task_scope(1,body);"))


def T00(c):
    c.build(task("u64", "return sc.spawn(1,work).join();", "println(task_scope(1,body));"))
    c.output("green", "2", control=True)
    p = c.call(exe="./bin", GRAIL_TASKS="thread")
    c.want("forbidden launch", p.rc > 0 and not p.out and diagnostic(p.err, "T00"), p)
    rt = (ROOT / "compiler/runtime.grl").read_text()
    c.want(
        "delete mode switch", not re.search(r"\brt_task_(threads|mode)\s*\(", rt), "selector still present"
    )


def V05(c):
    reader = (
        "fn reader(fd:u64,c:u64)->u64 {d:=host::read_fd(fd,8); if d.len()==0 { return 100+host::task_status(); } "
        "return d.len();}"
    )
    # Lifted: a writer-closed pipe reads as EOF (nothing read, nothing stopped: 100); a cancelled empty
    # read says why (task_status 4: 104), and its task returns normally, so try_join sees a value.
    body = (
        "a:=host::pipe(); b:=host::pipe(); host::close(a[1]); "
        "e:=sc.spawn(a[0],reader); h:=sc.spawn(b[0],reader); host::sleep_ms(50); sc.cancel(); "
        "mut got:=0; match h.try_join() { v: u64 => { got = v; }, f: TaskFailure => { got = 1000 + f.kind; }, } "
        'println("{} {}", e.join(), got); return 0;'
    )
    src = task("u64", body, "task_scope(0,body);", reader)
    for flags in PROFILES:
        c.build(src, flags)
        c.output(f"EOF vs cancellation {flags}", "100 104")
        c.output(f"EOF vs cancellation, one worker {flags}", "100 104", GRAIL_WORKERS="1")
    c.check("sync", "use host; " + reader + " fn main(){println(reader(0,0));}")


def region_case(name):
    src, error = fixture("allocation").OTHER[name]
    return src.replace("bump::Bump", "bump::Region").replace('"x".text()', "1"), error


def S15(c):
    for name in ("D1-cap", "D1-count", "D1-alias"):
        c.check(name, region_case(name)[0], "S15", both=True)
    c.check("borrow", *region_case("use-after-reset"), control=True)
    c.check("drop glue", "use bump; fn main(){b:=bump::Region::new(16); b.alloc(u64[1]);}",
            "type does not satisfy Plain: expected owned drop-free inline data", both=True)


def S16(c):
    c.check("offset", region_case("D2-fabricated")[0], "type mismatch", both=True)
    # A mark is a value, not a linear token. Check its identity and epoch after reuse,
    # including the old interior-offset case. A failed rewind must not change the cursor.
    src = region_case("D2-stale-mark")[0].replace("b.rewind(m); b.alloc(5);", """
        println(b.rewind(m)); println(b.used());
        mut other := bump::Region::new(32);
        println(b.rewind(other.mark())); println(b.used());
        fresh := b.mark(); b.alloc(1); println(b.rewind(fresh)); println(b.used());
        println(b.rewind(m)); println(b.used());""")
    for flags in [(), ("--release",)]:
        c.build(src, flags)
        c.output("checked rewind", "false 16 false 16 true 16 false 16")
    c.check("borrow", *region_case("use-after-reset"), control=True)


def S17(c):
    src = fixture("memory").NARROW
    for flags in [(), ("--release",)]:
        c.build(src, flags)
        c.output("plain address", "42 42")
    c.check("regular", src.replace(".ptr()", ""))


def S18(c):
    m = fixture("memory")
    for src, error in m.cases():
        if "p := &" in src or "p := (&" in src and "v[0]" in src:
            c.check("owner conflict", src, error or "S18", control=bool(error))
    c.check("hazard", m.FACTS, "S18")
    c.check("no raw alias", re.sub("fn hazard.*\n", "", m.FACTS).replace("println(hazard(2));", ""))


def S19(c):
    for src, error in fixture("memory").cases():
        if "p.write(" in src or 'p.* = "abc"' in src:
            c.check("write", src, "S19" if 'write("abc")' in src else error or None, control=bool(error))
    c.check(
        "reuse",
        "fn main(){unsafe {p:=alloc(u64[],1); v:=u64[1]; p.write(v); println(v.len());}}",
        "was moved",
    )


def S21(c):
    src = """fn main(arg:&[u8]) {
        z:=arg.len(); x:u64=18446744073709551615;
        if z==1 { println(x+z); return; }
        if z==2 { println((z+254).u8()); return; }
        if z==3 { println((i32x4::splat(2147483647)+i32x4::splat((z-2).i32())).lane(0)); return; }
        if z==4 { println(f32x4::splat(1e30+z.f32()).i32().lane(0)); return; }
        println(x.wrap_add(1)); println((z+256).wrap_u8());
    }"""
    c.check("literal", "fn main(){println(256.u8());}", "literal", control=True)
    for flags in PROFILES + [("--release", "--overflow=checked")]:
        c.build(src, flags)
        for arg, msg in [("x", "arithmetic overflow"), ("xx", "256 does not fit in u8")]:
            p = c.call(arg, exe="./bin")
            c.want(
                f"{flags} {msg}",
                p.rc in (-signal.SIGABRT, 134) and not p.out and msg in p.err,
                p,
                control=flags != ("--release",),
            )
        for arg, msg in [("xxx", "arithmetic overflow"), ("xxxx", "does not fit in i32")]:
            p = c.call(arg, exe="./bin")
            c.want(f"{flags} SIMD {msg}", p.rc in (-signal.SIGABRT, 134) and not p.out and msg in p.err, p)
        c.output(f"{flags} wrap", "0 0", "", control=True)
    for flags in PROFILES:
        c.check("global wrap", src, "S21", flags=(*flags, "--overflow=wrap"))
        p = c.call("build", *flags, "--overflow=wrap", "p.grl", "-o", "wrap-bin")
        c.want(
            f"{flags} build global wrap",
            p.rc == 1 and diagnostic(p.log, "S21") and not (c.d / "wrap-bin").exists(),
            p,
        )
        (c.d / "wrap-bin").unlink(missing_ok=True)


def S22(c):
    for arms, error in [
        ("true if ok=>1,false=>2", "S22"),
        ("true if false=>1,false=>2", "S22"),
        ("true | false if false=>1", "S22"),
        ("true=>1,false=>2", None),
        ("true if ok=>1,true=>0,false=>2", None),
        ("true | false if ok=>1,true=>0,false=>2", None),
        ("true if false=>1,false=>2,_=>0", None),
        ("true=>1", "`false` is not covered"),
        ("n if n=>1", "non-exhaustive"),
    ]:
        src = "fn f(x:bool,ok:bool)->u64{match x{" + arms + "}} fn main(){}"
        c.check(arms, src, error, control=error != "S22")
    # Coverage is never assumed on exhaustion: a match past the work budget is refused, identically
    # whole, modular and through warm stores.
    arms = ", ".join(f"{2 * i} => {i}" for i in range(4000))
    history(c, "budget", [({"p.grl": "fn pick(x: u64) -> u64 {\n    match x { " + arms + ", _ => 0 }\n}\nfn main() { println(pick(4)); }\n"},
                           "E6210: work budget exceeded: match exhaustiveness of `pick` needs more than 16777216 steps")])


def S23(c):
    # Interface methods out of alphabetical order, with a default method first, declared and
    # called in `lib` and implemented in the entry (and the shape reversed): the vtable's slots
    # must be the declaration order in every module, in every build shape.
    lib = (
        "module lib;\npub interface Io {\n fn zz(&self)->u64 { return 100 + self.base(); }\n"
        " fn base(&self)->u64;\n fn c(&self)->u64;\n}\n"
        "pub fn call_all(io:&dyn Io)->u64 { return io.zz()*10000 + io.base()*100 + io.c(); }\n"
    )
    impl = "impl lib::Io for M { fn base(&self)->u64 { return 1; } fn c(&self)->u64 { return 2; } }\n"
    shapes = {
        "call in lib": "use lib;\nstruct M { v: u64 }\n" + impl + "fn main(){ m := M{v:0}; println(lib::call_all(&m)); }\n",
        "call in entry": "use lib;\nstruct M { v: u64 }\n" + impl
        + "fn main(){ m := M{v:0}; t: &dyn lib::Io = &m; println(t.zz()*10000 + t.base()*100 + t.c()); }\n",
    }
    c.put("lib.grl", lib)
    for shape, entry in shapes.items():
        for flags in [(), ("--cache",), ("--release",), ("--whole-program",)]:
            c.put("main.grl", entry)
            (c.d / "bin").unlink(missing_ok=True)
            p = c.call("build", *flags, "main.grl", "lib.grl", "-o", "bin")
            if p.rc:
                c.want(f"{shape} {flags} builds", False, p, flags == ("--whole-program",))
                continue
            c.output(f"{shape} {flags}", "1010102", control=flags == ("--whole-program",))


def M01(c):
    c.put("dep.grl", "module dep;\n@move pub struct Key {n:u64=5}\npub fn make()->Key {Key{}}")
    for val, err in [
        ("Key{}", "M01"),
        ("Key{n:7}", "cannot set the private field `n` of `dep::Key` from module `main`"),
        ("make()", None),
    ]:
        c.check(val, "use dep;\nfn main(){k:=dep::" + val + ";}", err, both=True, control=err != "M01")


def package(c, exports='dep=["v"]'):
    demo = '[package]\nname="demo"\nversion="1.0.0"\n'
    dep = demo.replace("demo", "dep") + f"[exports]\n{exports}\n"
    c.put("grail.toml", demo)
    c.put("src/main.grl", "use dep;\nfn main(){v:u64=dep::v();}")
    for folder, result in [("one", "u64 {1}"), ("two", "bool {true}")]:
        c.put(folder + "/grail.toml", dep)
        c.put(folder + "/src/dep.grl", "module dep;\npub fn v()->" + result)
    p = c.call("add", "--path", "one", "--offline")
    c.want("add", p.rc == 0, p, True)
    return demo, dep, (c.d / "grail.toml").read_text()


def M02(c):
    package(c, 'dep=["Key"]\nmid=["make"]')
    c.put("one/src/dep.grl", "module dep;\npub struct Key {pub(crate) n:u64}")
    c.put("one/src/mid.grl", "module mid;\nuse dep;\npub fn make()->dep::Key {dep::Key{n:7}}")
    for mod, val, err in [
        ("mid", "make()", None),
        ("dep", "Key{..}", "M02"),
        ("dep", "Key{n:7}", "cannot set the `pub(crate)` field `n` of `dep::Key` from module `main`"),
    ]:
        c.put("src/main.grl", f"use {mod};\nfn main(){{k:={mod}::{val};}}")
        for flags in [(), ("--no-cache",)]:
            c.verdict(val, c.call("check", *flags), err, err != "M02")


def M03(c):
    demo, _, manifest = package(c)
    lock = c.d / "grail.lock"
    initial = lock.read_bytes()
    p = c.call("update", "--offline")
    c.want("stable lock", p.rc == 0 and lock.read_bytes() == initial, p, True)
    other = manifest.replace("one", "two")
    for label, change in [("remove", demo), ("redirect", other)]:
        history(c, label, [({"grail.toml": manifest}, None), ({"grail.toml": change}, "M03")], ())
    c.put("extra/grail.toml", demo.replace("demo", "extra"))
    c.put("extra/src/extra.grl", "module extra;\npub fn x(){}")
    added = manifest + 'extra = { path = "extra" }\n'
    history(c, "add", [({"grail.toml": manifest}, None), ({"grail.toml": added}, "added")], (), control=True)
    c.put("grail.toml", other)
    p = c.call("update", "dep", "--offline")
    c.want(
        "explicit update",
        p.rc == 0 and json.loads(lock.read_bytes())["packages"][1]["path"] == "two",
        p,
        True,
    )
    c.verdict("new code", c.call("check"), "type mismatch", True)


def M04(c):
    _, dep, manifest = package(c)
    version = 'grl-version=">=99.0.0"\n'
    history(c, "version", [({"one/grail.toml": dep}, None), ({"one/grail.toml": dep.replace("[exports]", version + "[exports]")}, "M04")], ())
    c.put("grail.toml", manifest.replace("[dependencies]", version + "[dependencies]"))
    c.verdict("root", c.call("check"), "package demo needs grail", True)


def M05(c):
    for name, n in [("dep", 1), ("alt", 2)]:
        c.put(name + ".grl", f"module {name};\npub fn v()->u64 {{{n}}}")
    for a, b in [("dep", "alt"), ("alt", "dep")]:
        for dup in [False, True]:
            mods = [a, b] if dup else [a]
            err = "M05" if dup else None
            c.put("mid.grl", "module mid;\n" + "".join(f"pub use {m}::v;\n" for m in mods))
            c.check("export " + a, "use mid;\nfn main(){v:=mid::v();}", err, both=True)
            aliases = "".join(f"use {m} as d;\n" for m in mods)
            c.check("alias " + a, aliases + "fn main(){v:=d::v();}", err, both=True)
            members = "".join(f"use {m}::{{v as d}};\n" for m in mods)
            c.check("unused " + a, members + "fn main(){}", err, both=True)
    c.check("repeat", "use dep::v; use dep::v; fn main(){x:=v();}", None, both=True)
    target = "dep"
    for i in range(17):
        c.put(f"m{i}.grl", f"module m{i};\npub use {target}::v;")
        target = f"m{i}"
    c.check("long export", "use m16; fn main(){x:=m16::v();}", None, both=True)


def E01(c):
    src = 'fn n()->u64 {return @embed("asset").len();}\nN := n();\nfn main(){println("{} {}", N, n());}'
    # .work is also a cache. Keep it only within each edit sequence.
    root = c.d
    for i, (body, flags) in enumerate(
        [
            (src, ()),
            (src, ("--no-cache",)),
            (src.replace("N := n();", "").replace(", N,", ", @n(),"), ("--no-cache",)),
        ]
    ):
        c.d = root / str(i)
        c.put("p.grl", body)
        for step, n in enumerate([1, 3, 3, 1]):
            c.put("asset", "a" * n)
            if step == 2 and (c.d / ".work/comptime/v").exists():
                shutil.rmtree(c.d / ".work/comptime/v")
            p = c.call("run", *flags, "p.grl", cache=f"embed{i}")
            c.want(f"asset {i}/{step}", p.rc == 0 and p.out.strip() == f"{n} {n}", p, step == 0)
    c.d = root / "content"
    c.put("p.grl", src.replace(".len()", "[0].u64()"))
    for byte in "aba":
        c.put("asset", byte)
        p = c.call("run", "p.grl", cache="content")
        c.want("same-size edit", p.rc == 0 and p.out.strip() == f"{ord(byte)} {ord(byte)}", p)
    c.d = root
    # Replace with equal-length bytes and restore the timestamp: metadata cannot prove a hit.
    c.d = root / "content"
    c.put("p.grl", 'fn main(){a:=@embed ("asset"); b:=@ embed("asset"); println("<{}:{}>",a.text(),b.text());}')
    for step, data in enumerate(["abc", "def", "abc", "", None, "def"]):
        if data is None:
            (c.d / "asset").unlink()
        else:
            os.utime(c.put("asset", data), (123400, 123400))
        p = c.call("run", "p.grl", cache="content-store")
        if data is None:
            ok = p.rc != 0 and "@embed cannot read asset" in p.log
        else:
            ok = p.rc == 0 and p.out.strip() == f"<{data}:{data}>"
        c.want(f"asset bytes {step}", ok, p, step == 0)
    c.d = root
    guard = src.replace("fn main", '@assert(N==1,"asset"); fn main')
    history(c, "guard", [({"p.grl": guard, "asset": "a"}, None), ({"asset": "aaa"}, "@assert failed: asset")])


def before_spawn(c, src, error, label):
    # Bypass the CLI's normal compiler subprocess. Stop *at* the first process
    # creation/exec: the expected diagnostic must already have been emitted.
    # Even an ordinary rejection can fork afterwards to report the failure.
    c.put("trace.grl", src)
    p = c.call(
        "-q",
        "-nx",
        "-batch",
        "-ex",
        "catch fork",
        "-ex",
        "catch vfork",
        "-ex",
        "catch exec",
        "-ex",
        "run",
        "-ex",
        "p $_exitcode",
        "--args",
        G,
        "--check",
        "trace.s",
        "trace.grl",
        exe="gdb",
        DEBUGINFOD_URLS="",
        LC_ALL="C",
    )
    record = primary(p.log, c.d)
    armed = all(
        f"Catchpoint {i} ({kind})" in p.out.splitlines()
        for i, kind in enumerate(("fork", "vfork", "exec"), 1)
    )
    stopped = bool(re.search(r"Catchpoint \d+ \((?:v?forked process |exec'd )", p.out))
    ok = (
        p.rc == 0
        and armed
        and (stopped or "$1 = 1" in p.out.splitlines())
        and matches(record, error)
        and record
        and record[2]
        and record[2][0] == "trace.grl"
    )
    c.want(label + " diagnostic before first subprocess", bool(ok), p, error == "literal")


def E02(c):
    before_spawn(c, "fn main(){println(256.u8());}", "literal", "ordinary error")
    fn = "fn n()->u64 {println(5); return 7;}\n"
    for kind, expr in [
        ("global", "N:=n();"),
        ("inline", ""),
        ("nested", "fn outer()->u64 {return n();} N:=outer();"),
        ("batch", "fn m()->u64 {return 1;} A:=m(); N:=n();"),
    ]:
        src = fn + expr + " fn main(){println(" + ("N" if expr else "@n()") + ");}"
        # Each trace starts without the project-local probe store.
        c.d = c.root / kind
        c.d.mkdir()
        before_spawn(c, src, "E02", kind)
        c.check(kind, src, "E02")
        c.build(src.replace("println(5);", ""))
        c.output("pure " + kind, "7", control=True)


def E03(c):
    src = """fn n()->u64 { @if target.arch == .aarch64 {return 3;} else {return 1;} }
N := n(); fn main(){ @if target.arch == .aarch64 { @assert(N == 3,"arm"); }
                     else { @assert(N == 1,"other"); } }"""
    c.check("x86", src, flags=("--target", "x86_64"))
    for arch, n in [("x86_64", 1), ("aarch64", 3)]:
        selected = f"""fn n()->u64 {{ @if target.arch == .{arch} {{return {n};}} else {{return absent();}} }}
static N:u64 = @n(); fn main(){{ @assert(n()=={n},"target"); println(@n()); println(N); }}"""
        c.check("static and inline " + arch, selected, flags=("--target", arch))
    for body, err in [(src, None), (src.replace("N == 3", "N == 1"), "@assert failed: arm")]:
        c.put("p.grl", body)
        p = c.call("check", "--no-cache", "--target", "aarch64", "p.grl")
        c.want(
            "target arm",
            (
                p.rc == 1
                and (record := primary(p.log, c.d)) is not None
                and matches(record, err)
                and record[2] is not None
            )
            if err
            else p.rc == 0 and p.out.strip() == "ok",
            p,
        )


def E04(c):
    for kind, decl in [
        ("integer", "struct P { x:u64 }"),
        ("scalar", "struct P { x:f64 }"),
        ("enum", "enum P { F(f32), Empty }"),
    ]:
        c.check(
            kind, "use order; @derive(Ord) " + decl + " fn main(){}", None if kind == "integer" else "E04"
        )
    c.check("nested", "use order; struct F {x:f64}\n@derive(Ord) struct P { f:F } fn main(){}", "E04", line=2)
    c.check(
        "nested integer", "use order; @derive(Ord) struct F {x:u64} @derive(Ord) struct P { f:F } fn main(){}"
    )


def U01(c):
    for body in [
        "x:=utf8::Utf8String {bytes:u8[255]};",
        "mut x:=utf8::Utf8String::empty(); x.bytes.push(255);",
        "x:=utf8::Utf8String {..};",
    ]:
        c.check("forge", "use utf8; fn main(){" + body + "}", "U01")
    c.check("validated", 'use utf8; fn main(){x:=utf8::from_bytes(b"abc").expect("abc is valid UTF-8"); println(x.as_bytes());}')


def U02(c):
    for expr in ['x:=f"~{42}"', 'x:=format("~")', 'x:="~"', 'x:&str="~"']:
        c.check(expr, ("fn main(){" + expr + ";}").encode().replace(b"~", b"\xff"), "U02", both=True)
    c.check("bytes", r'fn main(){x:=b"\xff";}')
    c.check("escaped text", r'fn main(){x:="\xff";}', "invalid UTF-8", control=True)
    # Bytes never become text by accident: a plain hole is refused, a policy is explicit.
    c.check("hole", 'fn raw(b:&[u8])->string {return f"{b}";} fn main(){}', "bytes are not text: formatting them into text needs a policy")
    c.check("hole policy", 'fn raw(b:&[u8])->string {return f"{b:?}";} fn main(){}')


def U03(c):
    for flags in PROFILES:
        c.build(
            """use utf8; fn main(){
            a:=utf8::Utf8String::from_text("aé".to_string());
            b:=utf8::Utf8String::from_text("AÉ".to_string());
            u:=a.to_ascii_upper(); l:=b.to_ascii_lower();
            println(u.as_bytes()); println(l.as_bytes());
        }""",
            flags,
        )
        p = c.call(exe="./bin")
        c.want("ASCII letters", p.rc == 0 and [s[:1] for s in p.out.splitlines()] == ["A", "a"], p, True)
        c.want(str(flags), p.rc == 0 and p.raw == "Aé\naÉ\n".encode(), p)


def N01(c):
    src = (
        "use pool; fn main() { mut a := f32[]; for i in 64 { a.push(1.0); } "
        "b := a.par_map(|x: f32| -> f64 x.f64()); println(b[63]); }"
    )
    src = src.replace("println(b[63]);", "assert(b.len()==64); for i in b.len() { println(b[i]); }")
    for flags in PROFILES:
        for ty in ("f64", "f32"):
            c.build(src.replace("f32", ty), flags)
            for workers in "148":
                c.output(f"{ty} {flags} workers={workers}", "1 " * 63 + "1", GRAIL_WORKERS=workers, control=ty == "f64")


def N02(c):
    src = """use pool; fn main(){
        a:=pool::range<f32>(4,1,|lo:u64,hi:u64| -> f32 1.0f32);
        for i in a.len(){println(a[i].to_bits());}
        s:=pool::reduce<f32>(4,1,0.0f32,|lo:u64,hi:u64| -> f32 1.0f32, |x:f32,y:f32| -> f32 x+y);
        println(s.to_bits());
    }"""
    for flags in PROFILES:
        for ty, one, four in [
            ("f64", 0x3FF0000000000000, 0x4010000000000000),
            ("f32", 0x3F800000, 0x40800000),
        ]:
            c.build(src.replace("f32", ty), flags)
            for workers in "148":
                c.output(
                    f"{ty} {flags} workers={workers}",
                    f"{one} " * 4 + str(four),
                    GRAIL_WORKERS=workers,
                    control=ty == "f64",
                )


def N04(c):
    words = [0x7FC00021, 0xFFC00032, 0x7F800001, 0xFF800001]
    src = "fn main(arg:&[u8]) { z:=arg.len().u32();\n"
    for word in words:
        src += f"""{{ a:=f32::from_bits({hex(word)}+z); mut xs:=f32[]; xs.push(a);
        println(a.to_bits()); println(xs[0].to_bits()); println(f32x4::splat(a).lane(0).to_bits()); }}\n"""
    for flags in PROFILES:
        c.build(src + "}", flags)
        p = c.call("", exe="./bin")
        for i, word in enumerate(words):
            got = p.out.split()[3 * i : 3 * i + 3]
            c.want(f"direct {word}", p.rc == 0 and got[:1] == [str(word)], p, True)
            c.want(f"{flags} {hex(word)} copies", p.rc == 0 and got == [str(word)] * 3, p, i < 2)


def B01(c):
    cb = 'extern "C" fn cb(x:u64)->u64{x} '
    invoke = "fn invoke(f:cfn(u64)->u64)->u64 { return f(0); } fn main(){}"
    c.check("parameter", invoke, "B01")
    c.check("callback", cb + "fn main(){p:=cb;println(p(1));}", "B01")
    c.check(
        "loaded",
        'extern "C" fn load()->cfn(u64)->u64; '
        "fn main(){mut f:cfn(u64)->u64; unsafe {f=load();} println(f(0));}",
        "B01",
    )
    c.check("guarded", invoke.replace("return f(0);", "unsafe {return f(0);}"))
    c.check("direct", cb + "fn main(){cb(1);}")
    c.check("foreign", cb.replace("{x}", ";") + "fn main(){cb(1);}", "extern C call requires an unsafe block", control=True)
    c.check("Grail", "fn cb(x:u64)->u64{x} fn main(){cb(1);}")


def bind(c, header, expected=()):
    for flags in [(), ("--strict",)]:
        for name, decl in [("scalar", "int plus(int x);"), ("bad", header)]:
            c.put("a.h", decl + "\n")
            path = c.d / (name + ".grl")
            path.unlink(missing_ok=True)
            p = c.call("bindgen", *flags, "a.h", "-o", path.name)
            if name == "scalar":
                c.want(
                    f"scalar {flags}", p.rc == 0 and "fn plus(a0: i32) -> i32;" in path.read_text(), p, True
                )
            elif expected:
                text = path.read_text() if path.exists() else ""
                c.want(f"{flags} {header}", p.rc == 0 and all(part in text for part in expected), p)
            else:
                c.want(f"{flags} {header}", p.rc == 1 and diagnostic(p.log, c.key) and not path.exists(), p)


def B02(c):
    bind(c, "typedef struct { double d; int i; } R; R edit(R v);", ("fn edit(a0: byval R) -> R;",))
    c.check(
        "byval",
        '@c struct R { d:f64, i:i32 } extern "C" fn edit(v:byval R)->R; '
        "fn main(){ unsafe { r:=edit(R{d:2.0,i:40}); println(r.i); } }",
    )


def B03(c):
    bind(
        c, "enum E { A=0, B=0xffffffffU }; struct S { enum E e; int n; };",
        ("pub e: u32,", "S_SIZE: u64 = 8;", "S_ALIGN: u64 = 4;", "S_OFFSET_N: u64 = 4;"),
    )


def B04(c):
    bind(c, "__attribute__((ms_abi)) int alt(int x);")
    bind(c, "typedef int (__attribute__((ms_abi)) *Callback)(int); int apply(Callback f);")


def H02(c):
    c.put(
        "absent.grl", 'extern "C" fn absent_probe(x:u64)->u64; fn main(){unsafe {println(absent_probe(1));}}'
    )
    for target in ("macos-aarch64", "macos-x86_64"):
        c.check("hello " + target, "fn main(){println(42);}", flags=("--target", target))
        # This is a linker test, not a compile-negative program. No Mach-O execution.
        p = c.call("build", "-o", target, "--target", target, "absent.grl")
        c.want(target, p.rc == 1 and diagnostic(p.log, "H02") and not (c.d / target).exists(), p)


def B11(c):
    g = fixture("gpu")
    cached = Path.home() / ".cache/abundance/engine-tools/dxc-1.9.2609/bin/dxc"
    os.environ.setdefault("DXC", str(cached) if cached.is_file() else "dxc")
    graphics = ROOT / "graphics"
    sources = [graphics / "src" / f"grail_{n}.c" for n in ("core", "reflect", "reflect_tool")]
    p = c.call(
        "-std=c11",
        "-ffunction-sections",
        "-Wl,--gc-sections",
        "-I",
        graphics / "include",
        *sources,
        "-o",
        "inspect",
        exe="cc",
    )
    if p.rc:
        raise RuntimeError(p.log)
    (c.d / "tools").mkdir()
    shutil.copy(graphics / "tools/shader.mjs", c.d / "tools")
    shutil.copytree(graphics / "shaders", c.d / "shaders")
    shader = c.d / "shaders/core/frame_setup.cs.hlsl"
    shader.write_text(
        g.replace(
            shader.read_text(),
            "uint value = g_push.seed",
            "uint value = asuint(g_frame.view[1][2]) ^ g_push.seed",
        )
    )
    header = c.d / "shaders/include/grail_frame.hlsli"
    original = header.read_text()
    view = "float4x4 view;"
    swap = (
        original.replace("frame_seed;", "marker;")
        .replace("frame_index;", "frame_seed;")
        .replace("marker;", "frame_index;")
    )
    for name, text, offsets in [
        ("default", original, (24, 24)),
        ("swap", swap, (24, 24)),
        ("column", g.replace(original, view, "column_major " + view), (36, 36)),
        ("spirv-only", g.replace(original, view, "#ifdef __spirv__\ncolumn_major\n#endif\n" + view), (36, 24)),
        ("permutation", g.replace(original, view, "#if BAD && !defined(__spirv__)\ncolumn_major\n#endif\n" + view), (24, 36)),
        (
            "dxil-only",
            g.replace(original, view, "#ifndef __spirv__\ncolumn_major\n#endif\n" + view),
            (24, 36),
        ),
    ]:
        header.write_text(text)
        if name == "permutation":
            shader.write_text("// grail:permutation BAD default=0 values=0,1\n" + shader.read_text())
        p = c.call(
            "tools/shader.mjs",
            shader,
            exe="node",
            GRAIL_SHADER_OUT=str(c.d / name),
            DXC=os.environ["DXC"],
            SPIRV_VAL="0",
        )
        base = c.d / name / "core/frame_setup"
        if name != "default":
            # A failed build publishes nothing. Compile the same probe independently
            # to keep proving the exact physical offsets of both rejected binaries.
            c.want(name, p.rc == 1 and diagnostic(p.log, "B11") and not any(base.parent.glob("frame_setup.*")), p)
            if name == "swap":
                c.want(name + " field names", all("MEMBER OFFSET MISMATCH: " + field in p.log
                       for field in ("frame_seed", "frame_index")), p, True)
            base = c.d / name
            cmd = [os.environ["DXC"], "-T", "cs_6_6", "-E", "main", "-HV", "2021", "-Zpr", "-O3",
                   "-I", header.parent, "-Wno-ignored-attributes", shader]
            if name == "permutation":
                cmd.append("-DBAD=1")
            g.run(*cmd, "-spirv", "-fspv-target-env=vulkan1.3", "-fvk-use-scalar-layout", "-Fo", base.with_suffix(".cs.spv"))
            g.run(*cmd, "-Fo", base.with_suffix(".cs.dxil"))
        elif p.rc:
            raise RuntimeError(p.log)
        spv = base.with_suffix(".cs.spv")
        g.run("spirv-val", "--target-env", "vulkan1.3", spv)
        got = g.spirv_offset(spv), g.dxil_offset(base.with_suffix(".cs.dxil"))
        c.want(name + " binary offsets", got == offsets, got, True)
        if name == "default":
            p = c.call(base.with_suffix(".cs.refl.bin"), exe="./inspect")
            c.want(name, p.rc == 0 and "(verified)" in p.log, p, True)


def test_log(c, p, bad, good=None, control=False):
    names = [(bad, "FAILED")] + ([(good, "ok")] if good else [])
    ok = (
        p.rc == 1
        and f"passed {int(bool(good))} failed 1 skipped 0" in p.log
        and "assertion failed" in p.log
        and f"--> {bad}:" in p.log
        and re.findall(r"^FAIL (.*)$", p.log, re.MULTILINE) == [bad]
        and sorted(re.findall(r"^test (.*?) \.\.\. (\w+)$", p.log, re.MULTILINE)) == sorted(names)
    )
    c.want("test " + bad, ok, p, control)


def Q01(c):
    a, b = "tests/a/b.grl", "tests/a-b.grl"
    c.put(a, "fn main(){assert(false);}")
    c.put(b, "fn main(){assert(true);}")
    test_log(c, c.call("test", "--jobs", "1", a), a, control=True)
    p = c.call("test", "--jobs", "1", b)
    c.want("pass alone", p.rc == 0 and "passed 1 failed 0 skipped 0" in p.log, p, True)
    orders = [(a, b), (b, a)]
    for jobs in ("1", "2"):
        for pair in orders:
            test_log(c, c.call("test", "--jobs", jobs, *pair), a, b)
    with ThreadPoolExecutor(2) as pool:
        for p in pool.map(lambda pair: c.call("test", "--jobs", "2", *pair), orders):
            test_log(c, p, a, b)


def Q02(c):
    for n in [5, 244]:
        name = "tests/" + "a" * n + ".grl"
        c.put(name, "fn main(){assert(false);}")
        test_log(c, c.call("test", "--jobs", "1", name), name, control=n == 5)


def Q03(c):
    src = """struct S { n:u64 }
fn init() -> S { return S { n:0 }; }
action bump(s:&mut S) -> bool { s.n += 1; return true; }
invariant bound(s:&S) -> bool { return s.n < 2; }"""
    c.put("sim.grl", src)

    def sim(traces, steps="4"):
        return c.call("sim", "sim.grl", "--steps", steps, "--traces", traces, "--seed", "7")

    for n in ("0", "typo", str(2**64)):
        for option, p in [("traces", sim(n)), ("steps", sim("2", n))]:
            c.want(option + "=" + n, p.rc == 1 and diagnostic(p.log, "Q03") and "PASS" not in p.log, p)
    p = sim("2")
    c.want("counterexample", p.rc == 1 and "FAIL invariant bound" in p.log, p, True)
    c.put("sim.grl", src.replace("< 2", "< 5"))
    p = sim("2")
    counts = re.findall(r"^summary: 1/1 invariants passed \((\d+) checks\),", p.log, re.MULTILINE)
    c.want(
        "relaxed",
        p.rc == 0
        and "PASS invariant bound" in p.log.splitlines()
        and len(counts) == 1
        and int(counts[0]) > 0,
        p,
        True,
    )


def Q04(c):
    for src in (ROOT / "tools/lsp").glob("*.grl"):
        shutil.copy(src, c.d)
    p = c.call("build", "--module-root", ".", "main.grl", "-o", "lsp")
    if p.rc:
        raise RuntimeError(p.log)
    source = "fn main() { x:=1; { y:=2; println(x); } }"
    doc = {"uri": (c.d / "p.grl").as_uri()}
    frames = bytearray()

    def send(method, params, ident=None):
        msg = {"jsonrpc": "2.0", "method": method, "params": params}
        if ident:
            msg["id"] = ident
        body = json.dumps(msg).encode()
        frames.extend(b"Content-Length: %d\r\n\r\n" % len(body) + body)

    send("initialize", {}, 1)
    send("initialized", {})
    send("textDocument/didOpen", {"textDocument": dict(doc, languageId="grail", version=1, text=source)})
    for name, ident in [("y", 2), ("z", 3)]:
        send(
            "textDocument/rename",
            {"textDocument": doc, "newName": name, "position": {"line": 0, "character": source.index("x")}},
            ident,
        )
    send("shutdown", {}, 4)
    send("exit", {})
    p = c.call(exe="./lsp", data=bytes(frames))
    if p.rc:
        raise RuntimeError(p.err)
    raw = p.raw
    replies = {}
    while raw:
        header, raw = raw.split(b"\r\n\r\n", 1)
        n = int(header.split(b":")[1])
        msg = json.loads(raw[:n])
        raw = raw[n:]
        if "id" in msg:
            if msg["id"] in replies:
                raise ValueError("duplicate LSP response")
            replies[msg["id"]] = msg
    edit = replies[3]["result"]["changes"][doc["uri"]]
    spans = {(e["range"]["start"]["character"], e["range"]["end"]["character"], e["newText"]) for e in edit}
    c.want(
        "fresh name",
        len(edit) == 2 and spans == {(i, i + 1, "z") for i, ch in enumerate(source) if ch == "x"},
        edit,
        True,
    )
    refusal = replies[2].get("error", {})
    c.want(
        "capture",
        "result" not in replies[2]
        and refusal.get("code") == -32602
        and refusal.get("message") == DIAG["Q04"],
        replies[2],
    )


def main():
    ledger = (F44 / "synthesis/README.md").read_text()
    blockers = re.findall(r"^([A-Z]\d\d) [^\n]*?\| ! \|", ledger, re.MULTILINE)
    ids = blockers + ["T00"]
    definitions = Counter(
        node.name
        for node in ast.parse(Path(__file__).read_text()).body
        if isinstance(node, ast.FunctionDef) and re.fullmatch(r"[A-Z]\d\d", node.name)
    )
    if (
        len(blockers) != 48
        or len(set(blockers)) != 48
        or "T00" in blockers
        or definitions != Counter(ids)
        or not all(callable(globals().get(k)) for k in ids)
    ):
        sys.exit("expected exactly one gate per distinct blocker (48) plus T00")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", metavar="ID", nargs="*", help="default: all 49 checks")
    parser.add_argument("-v", "--verbose", action="store_true", help="show all mismatches")
    args = parser.parse_args()
    selected = args.ids or ids
    if set(selected) - set(ids):
        parser.error("unknown ID: " + ", ".join(sorted(set(selected) - set(ids))))
    if not G.is_file():
        sys.exit(f"missing compiler: {G}")
    failed = bad_controls = controls = 0
    for key in selected:
        with tempfile.TemporaryDirectory(prefix=f"gate-{key}-") as root:
            c = Case(key, Path(root))
            try:
                globals()[key](c)
                if not c.count:
                    raise RuntimeError("empty check")
            except (Exception, SystemExit) as e:  # noqa: BLE001 - report infrastructure failures per ID
                c.failures.append(f"{type(e).__name__}: {e}")
            ok = not (c.failures or c.controls)
            failed += not ok
            controls += c.control_count
            bad_controls += len(c.controls)
            print(
                key,
                "PASS" if ok else "FAIL",
                f"({c.count} probes;",
                f"controls {'FAIL' if c.controls else 'PASS'} {c.control_count - len(c.controls)}/{c.control_count})",
                flush=True,
            )
            for label, errors in [("control", c.controls), ("probe", c.failures)]:
                for error in errors if args.verbose else errors[:1]:
                    print(f"  {label}:", " ".join(error.split()), flush=True)
    print(
        f"{len(selected) - failed}/{len(selected)} IDs passed; controls {controls - bad_controls}/{controls}"
    )
    return int(failed != 0)


if __name__ == "__main__":
    sys.exit(main())
