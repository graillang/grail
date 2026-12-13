"""Linux RV64 tier-2 calling convention gate. Never execute a mismatched link."""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
QEMU = shutil.which('qemu-riscv64') or shutil.which('qemu-riscv64-static') or Path.home() / '.local/qemu-static/usr/bin/qemu-riscv64-static'
COMPILER = Path(os.environ['GRAIL']).resolve()


def run(*args, fail=False):
    p = subprocess.run(args, cwd=work, capture_output=True, text=True, timeout=180)
    if (p.returncode != 0) != fail or 'ignoring target-abi' in p.stderr:
        raise RuntimeError(f'{args}: {p.returncode}\n{p.stdout}{p.stderr}')
    return p.stdout + p.stderr


with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    shutil.copy(ROOT / 'tests/ffi/abi_edges.grl', work)
    clang = ['clang', '-target', 'riscv64-linux-gnu', '-march=rv64imafd', '-O1',
             '-ffreestanding', '-fno-stack-protector', '-c', ROOT / 'tests/ffi/shim.c', '-o', 'shim.o']
    run(*clang, '-mabi=lp64d')
    build = [COMPILER, 'build', '--target', 'riscv64', '--overflow=checked', 'abi_edges.grl']
    for name, flags in [('native', []), ('off', ['--release', '--lto=off']), ('thin', ['--release'])]:
        run(*build, *flags, '-o', name)
        assert int.from_bytes((work / name).read_bytes()[48:52], 'little') & 6 == 4, name
        assert run(QEMU, './' + name) == '140349\n204056\n90807055\n90807140\n4321\n8765\n8\n', name
    run(*clang, '-mabi=lp64')
    log = run(*build, '--release', '-o', 'bad', fail=True)
    assert 'floating-point ABI' in log and not (work / 'bad').exists(), log
    print('RV64 LP64D: native, no-LTO, ThinLTO and mismatched C provider passed')

