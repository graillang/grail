"""Cross-package @no_alloc observations at 1538d1266; see contracts.md."""

import json
import os
import subprocess
import tempfile
from pathlib import Path

GRAIL = Path(os.environ["GRAIL_COMPILER"]).resolve()
HOME = Path(os.environ["GRAIL_HOME"]).resolve()
ALLOC = "mut v := u64[]; v.push(1);"
PROVIDER = """module provider;
struct Guard {{ id: u64 }}
impl Drop for Guard {{
    fn drop(&mut self) {{ {drop} }}
}}
fn work() {{ {work} }}
{claim}pub fn wrap{signature} {{
    g := Guard {{ id: 1 }};
    work();
    return x;
}}
"""
CLIENT = """use provider;
{claim}fn downstream() -> u64 {{ return provider::wrap(7); }}
fn main() -> u64 {{ return downstream(); }}
"""
# ID, provider edit, claims, --cache sites, explicit-interface sites (I = imported wrap)
CASES = [
    ("C01-base", "quiet", "C", "ok", "ok"),
    ("C02-body", "work", "C", "C", "C"),
    ("C03-revert", "quiet", "C", "ok", "ok"),
    ("C04-drop", "drop", "C", "C", "C"),
    ("C05-benign", "benign", "C", "ok", "ok"),
    ("C06-declared", "quiet", "CP", "ok", "ok"),
    ("C07-both", "work", "CP", "C", "C"),
    ("C08-producer", "work", "P", "I", "P"),
    ("C09-free", "work", "", "ok", "ok"),
    ("C10-freeDrop", "drop", "", "ok", "ok"),
    ("C11-plain", "plain", "CP", "P", "CP"),
]
SITES = {"main.grl": "C", "provider.grl": "P", "provider.iface:provider::wrap": "I"}


def run(root, command, expect=None, hashes=()):
    env = dict(
        os.environ,
        GRAIL_HOME=str(HOME),
        GRAIL_CACHE_DIR=str(root / "cache"),
        GRAIL_FN_CACHE="1",
        GRAIL_PKG_STORE=str(root / "store"),
    )
    args = [str(GRAIL), *command.split()] + (["--json"] if expect else [])
    p = subprocess.run(
        args,
        check=False,
        env=env,
        cwd=root / "client",
        capture_output=True,
        text=True,
        timeout=60,
    )
    good = p.returncode == 0
    if expect:
        try:
            event = json.loads(p.stdout.splitlines()[-1])
        except (ValueError, IndexError):
            event = {}
        errors = [
            Path(d["file"]).name
            for d in event.get("diagnostics", [])
            if d["severity"] == "error"
        ]
        sites = "".join(sorted(SITES.get(f, "?") for f in errors))
        outcome = {"ok": "success", "stale": "failure"}.get(expect, "rejected")
        good = (
            event.get("event") == "terminal"
            and event.get("outcome") == outcome
            and p.returncode == int(expect != "ok")
            and sites == (expect if outcome == "rejected" else "")
        )
        if expect == "stale":
            good = good and len(set(hashes)) == 2 and all(h in p.stderr for h in hashes)
    if not good:
        raise SystemExit(
            f"FAIL {root.name} {command}: expected {expect or 'success'}, "
            f"exit {p.returncode}\n{p.stdout}{p.stderr}"
        )
    return p.stdout


def project(root, provider, client):
    new = not root.exists()
    for pkg, file, text, extra in [
        (
            "client",
            "main",
            client,
            '[dependencies]\nprovider = { path = "../provider" }',
        ),
        ("provider", "provider", provider, '[exports]\nprovider = ["wrap"]'),
    ]:
        path = root / pkg / "src" / (file + ".grl")
        if new:
            path.parent.mkdir(parents=True)
            (root / pkg / "grail.toml").write_text(
                f'[package]\nname = "{pkg}"\nversion = "0.1.0"\n{extra}\n'
            )
        if new or path.read_text() != text:
            path.write_text(text)
    if new:
        run(root, "update --offline")


def inspect(root, case, claimed, edit):
    dump = run(root, f"iface dump {case}/provider.iface")
    rows = [line.split() for line in dump.splitlines() if line.strip()]
    facts = {r[1]: r[2] for r in rows if r[0] == "facts"}
    effect = "-"
    in_wrap = False
    for row in rows:
        if row[0] == "fn":
            in_wrap = row[1] == "provider::wrap"
        elif in_wrap and row[0] == "effects":
            effect = row[1]
    bits = effect + facts.get("work", "-") + facts.get("drop", "-")
    # With no exported template referencing work, C11 has no work row.
    work_bit = "-" if edit == "plain" else str(int(edit == "work"))
    if bits != f"{int(claimed)}{work_bit}{int(edit == 'drop')}":
        raise SystemExit(f"FAIL {case} unexpected claim or facts:\n{dump}")
    return bits, next(r[1].strip('"') for r in rows if r[0] == "source-hash")


def audit(tmp):
    iface = tmp / "interfaces"
    baseline = CASES[0][0]
    original = ""
    print(
        "ID             clean=warm check/build   emit/verify/build   claim/work/drop   vs base"
    )
    for case, edit, claims, cached, explicit in CASES:
        work = (
            ALLOC
            if edit in ("work", "plain")
            else "return;"
            if edit == "benign"
            else ""
        )
        drop = ALLOC if edit == "drop" else ""
        signature = "(x: u64) -> u64" if edit == "plain" else "<T>(x: T) -> T"
        provider = PROVIDER.format(
            work=work,
            drop=drop,
            signature=signature,
            claim="@no_alloc " if "P" in claims else "",
        )
        client = CLIENT.format(claim="@no_alloc " if "C" in claims else "")
        print(f"{case:14}", end=" ", flush=True)
        for verb in ("check", "build"):
            warm = tmp / f"warm-{verb}"
            for root in (tmp / f"{case}-{verb}", warm):
                project(root, provider, client)
                if case == baseline and root == warm:
                    run(
                        root, f"{verb} --cache", cached
                    )  # prime even the first warm comparison
                run(root, f"{verb} --cache", cached)
        project(iface, provider, client)
        run(iface, f"check --interface {case}", explicit)
        bits, digest = inspect(iface, case, "P" in claims, edit)
        run(iface, f"check --interface {case} --verify", explicit)
        run(iface, f"build --interface {case}", explicit)
        old = "-"
        if case == baseline:
            original = digest
        elif "C" in claims and edit != "plain":  # same client as C01
            old = "ok" if edit == "quiet" and claims == "C" else "stale"
            for cmd in ("check --interface {} --verify", "build --interface {}"):
                run(iface, cmd.format(baseline), old, (original, digest))
        print(f"{cached:25}{explicit:20}{bits:18}{old}")
    print(
        f"PASS: {len(CASES)} rows match the audit snapshot (C client, P provider, I imported wrap)."
    )


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory:
        audit(Path(directory))
