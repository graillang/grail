"""Separate source churn from object churn on a real dependency graph. No timing gates."""
import hashlib
import os
from pathlib import Path
import shutil
import statistics
import subprocess
import tempfile
import time

ROOT = Path('borg').resolve()
DRIVER = (ROOT / 'tests/aggregates_test.grl').read_bytes()
JSON = (ROOT / 'src/json.grl').read_bytes()
MARK = b'// change\n'
assert JSON.count(b'return 127;') == 1
VARIANTS = {
    'end': JSON + MARK,
    'top': MARK + JSON,
    'fixed': JSON.replace(b'JSON for Borg', b'JSON for Test', 1),
    'logic': JSON.replace(b'return 127;', b'return 128;'),
}
assert len(set([JSON, *VARIANTS.values()])) == 5


def trial(d, rotation):
    modules = d / 'modules'
    modules.mkdir()
    for p in (ROOT / 'src').glob('*.grl'):
        (modules / ('borg_' + p.name)).write_bytes(p.read_bytes())
    (d / 'main.grl').write_bytes(DRIVER)
    cache = d / 'cache'
    cmd = [os.environ['GRAIL'], 'build', '--module-root', 'modules', '--release', 'main.grl', '-o', 'run']
    rows = {}

    def build(name, data):
        path = modules / 'borg_json.grl'
        if path.read_bytes() != data:
            path.write_bytes(data)
        start = time.monotonic_ns()
        subprocess.run(cmd, cwd=d, env=dict(os.environ, GRAIL_CACHE_DIR=str(cache)),
                       check=True, stdout=subprocess.DEVNULL)
        ms = (time.monotonic_ns() - start) / 1e6
        digest = hashlib.sha256((d / 'run').read_bytes()).hexdigest()
        rows[name] = (ms, digest)

    build('cold', JSON)
    build('unchanged', JSON)
    assert rows['cold'][1] == rows['unchanged'][1]
    # Restore the exact post-baseline cache before each edit. A preceding edit must
    # not be able to warm another variant's LLVM parts or link outputs.
    frozen = d / 'saved'
    shutil.copytree(cache, frozen)
    names = list(VARIANTS)
    for name in names[rotation:] + names[:rotation]:
        shutil.rmtree(cache)
        shutil.copytree(frozen, cache)
        before = {o.name for o in cache.rglob('llvm-parts/*.o')}
        assert before, 'missing LLVM parts cache; do not report zero misses'
        build(name, VARIANTS[name])
        after = {o.name for o in cache.rglob('llvm-parts/*.o')}
        print(f'  {name}: new object keys={len(after-before)} of {len(before)} baseline; '
              f'same binary={rows[name][1] == rows["cold"][1]}')
    assert rows['cold'][1] != rows['logic'][1]
    return {k: v[0] for k, v in rows.items()}


with tempfile.TemporaryDirectory() as tmp:
    records = []
    repeats = int(os.environ.get('F44_REPEAT', '1'))
    if repeats < 1:
        raise ValueError('F44_REPEAT must be positive')
    for i in range(repeats):
        with tempfile.TemporaryDirectory(dir=tmp) as sub:
            records.append(trial(Path(sub), i % len(VARIANTS)))
    for key in records[0]:
        values = [round(r[key], 1) for r in records]
        print(key, 'median ms:', statistics.median(values), 'samples:', values)

    # Location is observable. Ignoring lines in the cache key without remapping
    # will break the second run. Force a defined checked failure, not a raw read.
    d = Path(tmp)
    for prefix, expected in [('', 2), ('// moved\n', 3), ('', 2)]:
        (d / 'trap.grl').write_text(prefix + """fn index(a:&[u64], i:u64)->u64 {
    return a[i];
}
fn main(){v:=u64[4,5];println(index(&v[..],2));}
""")
        subprocess.run([os.environ['GRAIL'], 'build', '--release', 'trap.grl', '-o', 'trap'],
                       cwd=d, env=dict(os.environ, GRAIL_CACHE_DIR=str(d / 'cache')), check=True)
        fail = subprocess.run(['./trap'], cwd=d, capture_output=True, text=True)
        assert fail.returncode and 'out of bounds' in fail.stderr, fail
        assert f'trap.grl:{expected}:5' in fail.stderr, fail.stderr
    print('release diagnostic moved 2 -> 3 -> 2')
