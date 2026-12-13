"""Does the same program behave the same in every build profile?"""
import os
from pathlib import Path
import subprocess
import tempfile

GRAIL = os.environ['GRAIL']
# `now_ns() >> 63` is 0 for centuries but unknown at compile time, so no profile can fold
# the overflow away and every wrapping build prints exactly 0.
SOURCE = """use host;
fn main() {
    x: u64 = 18446744073709551615;
    println(x + (host::now_ns() >> 63) + 1);
}
"""
EXPECTED = {
    (): ('trap', ''),
    ('--release',): ('exit 0', '0'),           # wraps: contradicts book/chapters/numbers.md
    ('--release', '--overflow=checked'): ('trap', ''),
    ('--overflow=wrap',): ('exit 0', '0'),
}

with tempfile.TemporaryDirectory() as tmp:
    d = Path(tmp)
    (d / 'o.grl').write_text(SOURCE)
    for flags, expected in EXPECTED.items():
        subprocess.run([GRAIL, 'build', *flags, 'o.grl', '-o', 'o'], cwd=d, check=True,
                       capture_output=True, env=dict(os.environ, GRAIL_CACHE_DIR=str(d / 'cache')))
        p = subprocess.run(['./o'], cwd=d, capture_output=True, text=True)
        if p.returncode == 0:
            got = ('exit 0', p.stdout.strip())
        else:
            assert 'arithmetic overflow' in p.stderr, p.stderr
            got = ('trap', '')
        label = ' '.join(flags) or '(default)'
        print(f'{label:32} {got[0]} {got[1]}'.rstrip())
        assert got == expected, (flags, got)

book = Path('book/chapters/numbers.md').read_text()
assert 'Arithmetic is checked in every build mode' in book
print('book/chapters/numbers.md: "Arithmetic is checked in every build mode"')
