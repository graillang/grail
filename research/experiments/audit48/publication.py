"""Exercise the real fs::write_atomic body with faults at its host calls (Linux)."""

import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SOURCE = """use fs;
fn main() {
    match fs::write_atomic(b"save", b"new") {
        _: () => println("ok"),
        e: fs::Error => println(e.show()),
    }
}
"""


def patch(file: Path, before: str, after: str) -> None:
    data = file.read_text()
    assert data.count(before) == 1, (file, before)
    file.write_text(data.replace(before, after))


def instrument(lib: Path) -> None:
    # Don't change the body under test, close the fd twice or replace the rename with a model.
    patch(
        lib,
        "    code := host::sync_dir(dir.bytes());",
        """    println("dir");
    code := if host::arg(1) == "unsupported" { 22 } else { host::sync_dir(dir.bytes()) };""",
    )
    patch(
        lib,
        "        written := host::write_fd(self.fd, data);",
        """        println("write");
        written := if host::arg(1) == "write" {
            host::write_fd(self.fd, data[..1])
        } else { host::write_fd(self.fd, data) };""",
    )
    patch(
        lib,
        "        code := host::sync_fd(self.fd, 1);",
        """        println("sync");
        code := if host::arg(1) == "sync" { 5 } else { host::sync_fd(self.fd, 1) };""",
    )
    # Close actually runs. Report a late close error also when an earlier operation failed.
    patch(
        lib,
        "                code := host::close(fd);",
        """                println("close");
                answer := host::close(fd);
                assert(answer == 0);
                code := if host::arg(1) == "close" || host::arg(1) == "write"
                    || host::arg(1) == "sync" { 28 } else { answer };""",
    )
    patch(
        lib,
        "    code := host::remove(path, 0);",
        """    println("remove");
    code := host::remove(path, 0);""",
    )
    patch(
        lib,
        "    code := host::rename(from, to);",
        """    println("rename");
    code := host::rename(from, to);
    if code == 0 && host::arg(1) == "late" {
        assert(host::write_file(from, b"foreign") == 0);
        println("reused");
    }""",
    )


def build(home: Path) -> Path:
    compiler = Path(os.environ["GRAIL_COMPILER"]).resolve()
    exe = home / "publish"
    subprocess.run(
        [compiler, "build", "main.grl", "-o", exe],
        env={
            **os.environ,
            "GRAIL_HOME": str(home),
            "GRAIL_CACHE_DIR": str(home / "cache"),
        },
        cwd=home,
        check=True,
        timeout=100,
    )
    return exe


def check(exe: Path, phase: str, trace: str, answer: str, visible: bytes) -> None:
    directory = exe.parent / phase
    directory.mkdir()
    name = directory / "save"
    if phase == "rename":
        name.mkdir()
        (name / "file").write_bytes(b"old")
    else:
        name.write_bytes(b"old")
    run = subprocess.run(
        [exe, phase],
        cwd=directory,
        check=True,
        text=True,
        capture_output=True,
        timeout=10,
    )
    observed = re.sub(r"save[.]tmp[.][0-9]+:", "temp:", run.stdout).splitlines()
    assert observed == [*trace.split(), answer], (phase, observed, run.stderr)
    assert (name / "file" if name.is_dir() else name).read_bytes() == visible
    others = [p for p in directory.iterdir() if p != name]
    if phase == "late":
        assert len(others) == 1 and others[0].name.startswith("save.tmp.")
        assert others[0].read_bytes() == b"foreign"
    else:
        assert not others, (phase, others)
    print(phase, *observed, visible)


def main() -> None:
    if not __debug__:
        raise SystemExit("enable Python assertions")
    with tempfile.TemporaryDirectory(prefix="grail-atomic-") as tmp:
        home = Path(tmp)
        for tree in ("compiler", "lib"):
            shutil.copytree(ROOT / tree, home / tree)
        (home / "main.grl").write_text(SOURCE)
        instrument(home / "lib/fs.grl")
        exe = build(home)
        for phase in ("success", "unsupported"):
            check(exe, phase, "write sync close rename dir", "ok", b"new")
        check(
            exe,
            "write",
            "write close remove",
            "temp: short write: 1 bytes accepted",
            b"old",
        )
        check(exe, "sync", "write sync close remove", "temp: os error 5", b"old")
        check(exe, "close", "write sync close remove", "temp: os error 28", b"old")
        check(
            exe,
            "rename",
            "write sync close rename remove",
            "temp: is a directory",
            b"old",
        )
        # The directory opens and closes normally. Make just its fsync syscall return EBADF.
        patch(
            home / "compiler/runtime.grl",
            "r := rt_syscall(74, fd, 0, 0);",
            "r := rt_syscall(74, 0.wrap_sub(1), 0, 0);",
        )
        check(
            build(home),
            "late",
            "write sync close rename reused dir",
            ".: os error 9",
            b"new",
        )


if __name__ == "__main__":
    main()
