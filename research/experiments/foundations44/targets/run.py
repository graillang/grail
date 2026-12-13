"""Linux x86-64 host; baseline snapshots, not a certification tool."""

import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

root = Path.cwd()
grail = Path(
    os.getenv("GRAIL", root / "dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler")
).resolve()
env = dict(
    os.environ,
    GRAIL_HOME=str(Path(os.getenv("GRAIL_HOME", root)).resolve()),
    GRAIL_JOBS=os.getenv("GRAIL_JOBS", "2"),
    GRAIL_WORKERS="2",
    WINEDEBUG="-all",
)
for key in ("GRAIL_TASKS", "GRAIL_SDK", "GRAIL_LINKER", "GRAIL_ASSEMBLER"):
    env.pop(key, None)
linux = ["x86_64", "aarch64", "riscv64"]
win = "windows-x86_64"
mac = ["macos-aarch64", "macos-x86_64"]
cases = {r["name"]: r for r in json.loads(Path("tests/native-cases.json").read_text())}
rows = {
    "thread": "thread-spawn-owned-captures-and-fnmut",
    "align": "simd-load-aligned-checks-the-address",
    "shallow": "deep-recursion-that-ends-is-unaffected",
    "borrow": "thread-spawn-borrow-refused",
    "main": "main-stack-overflow-reports-and-exits-134",
    "task": "task-stack-overflow-reports-and-exits-134",
}
sources = {k: cases[v]["source"] for k, v in rows.items()}
sources.update(
    hello="fn main() { println(42); }",
    absent='extern "C" fn absent_probe(x: u64) -> u64; fn main() { unsafe { println(absent_probe(1)); } }',
    overflow="use host; fn main() { x:u64=18446744073709551615; println(x + (host::now_ns() >> 63) + 1); }",
)
atomic = ["widths", "orders", "litmus"]
ffi = ["byval_records", "abi_edges", "extern_records"]
for name in atomic + ffi:
    sources[name] = (root / "tests" / ("ffi" if name in ffi else "atomics") / (name + ".grl")).read_text()

expected = {k: cases[v].get("stdout", "") for k, v in rows.items()}
expected.update({k: Path(f"tests/atomics/{k}.expected").read_text() for k in atomic})
# tools/test-ffi.mjs
expected.update(
    hello="42\n",
    overflow="",
    extern_records="1606\n23\n16\n-2\n7\n",
    abi_edges="140349\n204056\n90807055\n90807140\n4321\n8765\n8\n",
    byval_records=(
        "63\n-2995\n9000007\n3002001\n7006\n10025\n22650\n4321\n9000015\n176\n4876\n7009000\n3656322\n90662328\n"
        "9008007\n54321\n3147650\n9000007\n17\n102101100\n41997\n15010005\n11154210\n7008009\n12345\n"
    ),
)
traps = {
    "align": "16-byte aligned (load_aligned/store_aligned)",
    "overflow": "arithmetic overflow",
    "task": "error: stack overflow",
    "main": "error: stack overflow",
}


def require(condition, *details):
    if not condition:
        raise SystemExit("unexpected: " + " ".join(map(str, details)))


def invoke(d, args, check=True):
    p = subprocess.run(
        args,
        check=False,
        cwd=d,
        env=dict(env, GRAIL_CACHE_DIR=str(d / "cache")),
        capture_output=True,
        text=True,
        timeout=90,
    )
    if check:
        require(p.returncode == 0, args, p.stdout[:600], p.stderr[:600])
    return p


def image(t, path):
    b = path.read_bytes()
    if t in linux:
        require(b[:6] == b"\x7fELF\x02\x01" and b[18:20] == bytes([[62, 183, 243][linux.index(t)], 0]), t, "ELF")
        if t == "riscv64":
            require(b[48] & 6 == 4, "not double float")
    elif t in mac:
        require(
            b[:4] == bytes.fromhex("cffaedfe")
            and b[4:8] == bytes([12 if t == mac[0] else 7, 0, 0, 1])
            and b[12:16] == bytes([2, 0, 0, 0]),
            t,
            "Mach-O",
        )
    else:
        i = int.from_bytes(b[60:64], "little")
        require(b[i : i + 6] == b"PE\0\0d\x86" and b[i + 24 : i + 26] == b"\x0b\x02", "PE32+")
        require(int.from_bytes(b[i + 96 : i + 104], "little") == 8388608, "PE reserve")


def probe(t, runner, name, flags=(), failure=None):
    with tempfile.TemporaryDirectory() as tmp:
        d = Path(tmp)
        (d / "p.grl").write_text(sources[name])
        if name in ffi:
            triple = (
                t + "-linux-gnu"
                if t in linux
                else ("x86_64-pc-windows-msvc" if t == win else t[6:] + "-apple-macos11")
            )
            invoke(
                d,
                [
                    "clang",
                    "--target=" + triple,
                    "-O1",
                    "-ffreestanding",
                    "-fno-stack-protector",
                    "-c",
                    root / "tests/ffi/shim.c",
                    "-o",
                    "shim.o",
                ],
            )
        args = ["check"] if name == "borrow" else ["build", "-o", "out.exe"]
        p = invoke(d, [grail, *args, "--target", t, *flags, "p.grl"], False)
        if failure:
            require(
                p.returncode > 0 and failure in p.stderr + p.stdout and not (d / "out.exe").exists(),
                t,
                name,
                flags,
                failure,
                p.returncode,
                p.stderr[:400],
                p.stdout[:400],
            )
            if "floating-point" in failure:
                # First native and lifted objects that collide at ThinLTO link.
                objs = d / "out.exe.modules"
                invoke(d, ["ld.lld", "-r", objs / "runtime.s.ll.0.o", "-o", "lift.o"])
                require(
                    (objs / "runtime.o.s.o").read_bytes()[48] & 6 == 4
                    and (d / "lift.o").read_bytes()[48] & 6 == 0,
                    "ABI flags",
                )
            return
        require(p.returncode == 0, t, name, flags, p.stderr[:700], p.stdout[:500])
        path = d / "out.exe"
        image(t, path)
        if name == "absent":
            require(
                t in mac
                and b"_absent_probe" in path.read_bytes()
                and any("_absent_probe" in f.read_text() for f in d.rglob("libSystem.tbd")),
                t,
                "stub",
            )
            return
        if runner is None or (t == win and name in ("task", "main")):
            return
        p = invoke(d, runner + ["./out.exe"], False)
        wraps = name == "overflow" and "--release" in flags and "--overflow=checked" not in flags
        code = 0
        if name in traps and not wraps:
            code = 134 if t == win or name in ("task", "main") else -6
        detail = (t, name, flags, p.returncode, repr(p.stdout), p.stderr[:300])
        require(p.returncode == code and p.stdout == ("0\n" if wraps else expected[name]), *detail)
        if code:
            require(traps[name] in p.stderr, *detail)
            if name == "main":
                require((" --> p.grl:" in p.stderr) == (not flags), *detail)
        elif t != win:
            require(not p.stderr, *detail)


def matrix(t):
    probe(t, None, "borrow", failure=cases[rows["borrow"]]["diagnostic"])
    if t not in linux:
        probe(t, None, "hello", ["--release"], "LLVM backend, which is implemented for Linux")
    tools = ["ld.lld"] if t in linux else ["clang", "lld-link"] if t == win else ["clang", "llvm-nm", "ld64.lld"]
    missing = [x for x in tools if not shutil.which(x)]
    if missing:
        print(t, "SKIP builds:", *missing)
        return
    runner = None
    if t == "x86_64":
        runner = []
    elif t in linux:
        q = f"qemu-{t}-static"
        exe = shutil.which(str(Path.home() / ".local/qemu-static/usr/bin" / q)) or shutil.which(q)
        if exe:
            runner = [exe]
    elif t == win and shutil.which("wine") and shutil.which("wineserver"):
        runner = ["wine"]
    probe(t, None, "absent", failure=None if t in mac else "absent_probe")
    suite = ["hello", "thread", "align", "shallow", "main", "task", "overflow"] + atomic
    if shutil.which("clang"):
        suite += ffi
    else:
        print(t, "SKIP FFI and LLVM: clang")
    for name in suite:
        probe(t, runner, name)
    where = (
        "static"
        if t in mac
        else "SKIP execution"
        if runner is None
        else ("Wine (SKIP deep stacks)" if t == win else "qemu" if runner else "host")
    )
    print(
        t, where, len(suite), "images; borrow refused; absent", "stubbed" if t in mac else "refused", flush=True
    )
    if t not in linux or not shutil.which("clang"):
        return
    flags = ["--release"]
    if t == "riscv64":
        probe(t, None, "hello", flags, "different floating-point ABI")
        flags += ["--lto=off"]
        print(t, "ThinLTO ABI mismatch; below: LTO off")
    probe(t, runner, "overflow", flags)
    for name in suite:
        probe(t, runner, name, flags + ["--overflow=checked"])
    print(
        t,
        "release:",
        len(suite),
        "checked images;",
        "wrap vs trap" if runner is not None else "SKIP execution",
        flush=True,
    )


# H host gate (including threads), C strict C, V Vulkan/SPIR-V, D D3D12/DXIL.
# One target, 16 evidence subsets, five build requests. IDs stand for actual keys.
def policy_model():
    pins = {"H": "host", "C": "shim", "V": "spv", "D": "dxil"}
    requests = ["", "C", "V", "D", "CVD"]

    def eligible(receipts, request):
        return all(receipts.get(k) == pins[k] for k in "H" + request)

    hits = [0, 0, 0]
    for mask in range(16):
        evidence = {k: v for i, (k, v) in enumerate(pins.items()) if mask & (1 << i)}
        for req in requests:
            # Rival releases: gate everything together; host suffices; separately pinned.
            hits[0] += evidence == pins
            hits[1] += "H" in evidence
            hits[2] += eligible(evidence, req)
    require(hits == [5, 40, 21], hits)
    wrong = dict(pins, C="other-abi", V="dxil")
    require([r for r in requests if eligible(wrong, r)] == ["", "D"], "mixed evidence")
    print("model admits /80: bundle 5, host alone 40, per feature 21; mixed pins 2/5")


policy_model()
with tempfile.TemporaryDirectory() as scratch:
    env["WINEPREFIX"] = scratch + "/wine"
    try:
        for target in mac + [win] + linux[::-1]:
            matrix(target)
    finally:
        if Path(env["WINEPREFIX"]).exists():
            invoke(Path(scratch), ["wineserver", "-w"])
