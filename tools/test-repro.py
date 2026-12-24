"""ABI4: exact clean ELF bytes with source positions, not stripped artifacts."""
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
G = Path(os.environ['GRAIL']).resolve()
profiles = {'dev': [], 'debug': ['--debug'], 'off': ['--no-debug-info'],
            'thin': ['--release'], 'thin-off': ['--release', '--no-debug-info'],
            'no-lto': ['--release', '--lto=off']}


def build(d, flags, pwd):
    d.mkdir()
    (d / 'sim.grl').write_text('module sim;\npub fn tick(x: u64) -> u64 { x + 3 }\n')
    (d / 'main.grl').write_text('use sim;\nfn main() { println(f"{sim::tick(4)}"); }\n')
    env = dict(os.environ, GRAIL_HOME=str(ROOT), GRAIL_CACHE_DIR=str(d / 'cache'), PWD=str(pwd))
    subprocess.run([G, 'build', *flags, '--module-root', '.', 'main.grl', '-o', 'app'],
                   cwd=d, env=env, check=True, timeout=180)
    image = (d / 'app').read_bytes()
    assert image.startswith(b'\x7fELF') and bytes(d) not in image and bytes(ROOT) not in image
    assert subprocess.check_output([d / 'app'], cwd=d, timeout=15) == b'7\n'
    lines = subprocess.check_output(['readelf', '--debug-dump=decodedline', 'app'], cwd=d)
    assert bool(re.search(rb'sim\.grl\s+2\s+0x', lines)) == (flags != ['--no-debug-info'])
    info = subprocess.check_output(['readelf', '--debug-dump=info', 'app'], cwd=d)
    assert (b'DW_TAG_variable' in info) == ('--debug' in flags)
    shutil.rmtree(d)
    return hashlib.sha256(image).hexdigest()


with tempfile.TemporaryDirectory() as directory:
    a, b = Path(directory) / 'short', Path(directory) / 'a-longer-path'
    for name, flags in profiles.items():
        first = build(a, flags, a)
        assert build(a, flags, a) == first, (name, 'repeat')
        assert build(b, flags, b) == first, (name, 'moved')
        if name in ('off', 'thin'):
            assert build(a, flags, ROOT) == first, (name, 'stale PWD')
        print(name, first, flush=True)
