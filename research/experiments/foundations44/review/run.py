"""Can compiler interfaces, not an author's summary, classify a change for review?

Builds five versions of one module and diffs the checked interface records the
compiler writes. Hashes and source paths are ignored; everything else is kept.
"""
import os
from pathlib import Path
import subprocess
import tempfile

GRAIL = os.environ['GRAIL']
MAIN = 'use step;\nfn main() { println(step::update(3)); }\n'
CLAIMS = '@deterministic\n@no_alloc\n@no_block\n'
LOOP = 'mut x := n;\n    for _ in 4 { x = x.wrap_add(1); }\n    return x;'
VERSIONS = {
    'baseline': f'module step;\n{CLAIMS}pub fn update(n: u64) -> u64 {{\n    {LOOP}\n}}\n',
    'faster': f'module step;\n{CLAIMS}pub fn update(n: u64) -> u64 {{\n    return n.wrap_add(4);\n}}\n',
    'unclaimed': f'module step;\npub fn update(n: u64) -> u64 {{\n    return n.wrap_add(4);\n}}\n',
    'clock': 'module step;\nuse host;\npub fn update(n: u64) -> u64 {\n    return n.wrap_add(host::now_ms() & 0);\n}\n',
    'trap': 'module step;\npub fn update(n: u64) -> u64 {\n    return n + 4;\n}\n',
    'behavior': f'module step;\n{CLAIMS}pub fn update(n: u64) -> u64 {{\n    return n.wrap_add(5);\n}}\n',
    'signature': f'module step;\n{CLAIMS}pub fn update(n: u64, k: u64) -> u64 {{\n    return n.wrap_add(k);\n}}\n',
}
IGNORED = ('source ', 'source-hash ', 'digest ')
KINDS = (('signature', ('fn ', 'param ')), ('claims', ('effects ',)),
         ('inferred', ('facts ',)), ('authority', ('std ', 'unsafe ', 'host ')))


def interface(d, source):
    (d / 'step.grl').write_text(source)
    (d / 'main.grl').write_text(MAIN if 'k: u64' not in source else MAIN.replace('(3)', '(3, 4)'))
    out = d / 'ifaces'
    subprocess.run([GRAIL, 'check', '--module-root', '.', '--interface', str(out), 'main.grl'],
                   cwd=d, check=True, capture_output=True)
    text = subprocess.run([GRAIL, 'iface', 'dump', str(out / 'step.iface')], cwd=d,
                          check=True, capture_output=True, text=True).stdout
    rows = [r.strip() for r in text.splitlines() if r.strip() and not r.strip().startswith(IGNORED)]
    return rows


def classify(old, new):
    changed = set(old) ^ set(new)
    found = {kind for kind, prefixes in KINDS for row in changed if row.startswith(prefixes)}
    other = [row for row in changed if not row.startswith(tuple(p for _, ps in KINDS for p in ps))]
    assert not other, f'unclassified interface rows: {other}'
    return sorted(found)


EXPECTED = {
    'faster': [],
    'unclaimed': ['claims'],
    'clock': ['authority', 'claims', 'inferred'],
    'signature': ['signature'],
    # Checked arithmetic may fail; compare against the unclaimed wrapping version.
    'trap': None,
    # A wrong answer under the same contract: interfaces cannot see this.
    'behavior': [],
}

with tempfile.TemporaryDirectory() as tmp:
    rows = {}
    for name, source in VERSIONS.items():
        d = Path(tmp) / name
        d.mkdir()
        rows[name] = interface(d, source)
    for name, expected in EXPECTED.items():
        base = 'unclaimed' if expected is None else 'baseline'
        got = classify(rows[base], rows[name])
        if expected is None:
            expected = ['inferred']
        print(f'{name:10} interface delta: {", ".join(got) or "none"}')
        assert got == expected, (name, got, expected)
    removed = [r for r in rows['baseline'] if r.startswith('effects ')]
    print('baseline claim row:', removed[0])
    print('trap facts row:', next(r for r in rows['trap'] if r.startswith('facts ')))
    print('clock facts row:', next(r for r in rows['clock'] if r.startswith('facts ')))
