"""Grail 0.6.0 ABI snapshot, Linux x86-64. Invalid clients are check-only."""
import ctypes
import itertools
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import tempfile

G = Path(os.environ.get('GRAIL',
    'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler')).resolve()
HOME = Path(os.environ.get('GRAIL_HOME', '.')).resolve()
JOBS = os.environ.get('GRAIL_JOBS', '2')
SIM = 'module sim;\npub fn tick(x: u64) -> u64 { x + 3 }\n'
MAIN = 'use sim;\nfn main() { print(sim::tick(4)); }\n'


def run(d, *cmd, error=None, pwd=None):
    with tempfile.TemporaryDirectory(dir=d.parent) as cache:
        env = dict(os.environ, GRAIL_HOME=str(HOME), GRAIL_JOBS=JOBS,
                   GRAIL_CACHE_DIR=cache, LC_ALL='C', PWD=str(pwd or d))
        p = subprocess.run(cmd, cwd=d, env=env, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, text=True, timeout=120)
    if not (p.returncode == 0 if error is None else p.returncode > 0 and error in p.stdout):
        raise RuntimeError(f'{cmd}: exit {p.returncode}\n{p.stdout[-1500:]}')
    return p.stdout


def have(*tools):
    missing = [tool for tool in tools if not shutil.which(tool)]
    if missing:
        print('SKIP missing:', *missing)
    return not missing


def project(d, sim=SIM, main=MAIN):
    d.mkdir(exist_ok=True)
    (d/'sim.grl').write_text(sim)
    (d/'main.grl').write_text(main)


def interfaces(d):
    project(d)
    check = (G, 'check', '--module-root', '.', 'main.grl')
    run(d, *check, '--interface', 'i')
    f = d/'i/sim.iface'
    b = f.read_bytes()
    assert b.startswith(b'GRIF\x11')
    assert 'identical' in run(d, G, 'iface', 'roundtrip', f)
    dump = run(d, G, 'iface', 'dump', f)
    assert 'args = 6 registers then stack' in dump and 'overflow=checked' in dump
    for bad, reason in [(b[:4]+bytes([v])+b[5:], f'interface format {v}') for v in (16, 18)] + [
            (b[:10]+b'K'+b[11:], 'digest in its trailer'), (b[:30], 'truncated')]:
        (d/'bad').write_bytes(bad)
        run(d, G, 'iface', 'dump', 'bad', error=reason)
    if not have('ld.lld'):
        return
    verify = (G, 'build', '--interface', 'i', '--verify', '--module-root', '.', 'main.grl', '-o', 'x')
    run(d, *verify)
    project(d, SIM.replace('3', '5'))
    run(d, *verify, error='changed since this interface was written')
    project(d, SIM.replace('pub fn', 'pub unsafe fn'))
    run(d, *check, '--no-cache', error='unsafe function called outside')
    run(d, *check)
    print('GRIF17 roundtrip+verify ok; 16/18/edit/short/stale refused; S03 cold reject, modular ACCEPT')


def symbols(d, release):
    d.mkdir()
    (d/'a.grl').write_text('module a; pub fn b_c(x: u64) -> u64 { x + 1 }\n')
    (d/'a_b.grl').write_text('module a_b; pub fn c(x: u64) -> u64 { x + 2 }\n')
    main = 'use a;\nuse a_b;\nfn main() { print(a::b_c(1)); print(a_b::c(1)); }\n'
    (d/'both.grl').write_text(main)
    run(d, G, 'check', '--module-root', '.', 'both.grl')
    build = (G, 'build', 'both.grl', '-o', 'both')
    for flags in [[], ['--release']] if release else [[]]:
        run(d, *build, *flags, error='duplicate symbol: f_a_b_c')
    run(d, *build, '--whole-program', error='symbol defined twice: `f_a_b_c')
    (d/'a_b.grl').write_text('module a_b; pub fn z(x: u64) -> u64 { x + 2 }\n')
    (d/'both.grl').write_text(main.replace('::c', '::z'))
    run(d, *build)
    print('a::b_c + a_b::c check ok; duplicate f_a_b_c; rename builds')
    if not have('objdump'):
        return
    for i, fields in enumerate(('pub x: u64, pub y: u64', 'pub y: u64, pub x: u64')):
        project(d, f"""module sim;
pub struct Row {{ {fields} }}
pub fn field(r: &Row) -> u64 {{ r.x }}
pub fn seven(a: f64, b: u64, c: u64, d: u64, e: u64, f: u64, g: u64) -> f64 {{ a + g.f64() }}
""", """use sim;
fn main() {
    r := sim::Row { x: 31, y: 7 };
    print(sim::field(&r));
    print(sim::seven(1.0,2,3,4,5,6,7));
}
""")
        run(d, G, 'build', 'main.grl', '-o', f'p{i}')
        asm = run(d, 'objdump', '-d', f'p{i}.modules/sim.o')
        getter, seven = asm.split('<f_sim_field>:')[1].split('<f_sim_seven>:')
        assert (' 0x8(%rax),%rax' if i else ' (%rax),%rax') in getter
        assert all(t in seven for t in ('%rdi,-0x8(%rbp)', '0x10(%rbp),%rax', '%xmm0,%rax'))
    print('native f_sim_field offsets 0/8; seven: f64 GPR, arg7 stack')


def repro(d, release):
    profiles = {'dev': [], 'debug': ['--debug'], 'off': ['--no-debug-info']}
    if release:
        profiles.update(thin=['--release'], thin_off=['--release', '--no-debug-info'],
                        nolto=['--release', '--lto=off'])
    inspect = have('readelf')
    strip = have('objcopy')
    for name, flags in profiles.items():
        images, stripped = [], []
        moved_diff = name in ('dev', 'debug')
        for root in ('aa', 'aa', 'bb'):
            p = d/root
            project(p)
            run(p, G, 'build', *flags, '--module-root', '.', 'main.grl', '-o', 'app')
            b = (p/'app').read_bytes()
            assert b.startswith(b'\x7fELF') and (bytes(p) in b) == moved_diff
            if name in ('off', 'thin', 'thin_off'):
                assert bytes(HOME/'lib/scalar.grl') in b
            assert (b'.debug_line\0' in b) == (name != 'off')
            images.append(b)
            if strip and moved_diff:
                run(p, 'objcopy', '--strip-debug', 'app', 'bare')
                stripped.append((p/'bare').read_bytes())
            if inspect and len(images) == 1:
                lines = run(p, 'readelf', '--debug-dump=decodedline', 'app')
                assert bool(re.search(r'sim\.grl\s+2\s+0x', lines)) == (name != 'off')
                info = run(p, 'readelf', '--debug-dump=info', 'app')
                assert ('DW_TAG_variable' in info) == (name == 'debug')
            shutil.rmtree(p)
        assert images[0] == images[1] and (images[0] != images[2]) == moved_diff, name
        assert len(set(stripped)) <= 1
        if name in ('off', 'thin'):
            p = d/'aa'
            project(p)
            run(p, G, 'build', *flags, '--module-root', '.', 'main.grl', '-o', 'app', pwd=HOME)
            stale = (p/'app').read_bytes()
            assert b'lib/scalar.grl' in stale and bytes(HOME/'lib/scalar.grl') not in stale
            assert stale != images[0]
            shutil.rmtree(p)
    print('clean ELF repeats equal; moved dev/debug differ; stale PWD differs;',
          'line tables:', ','.join(k for k in profiles if k != 'off'))


PLUG = """module plug;
pub fn plain(x: u64) -> u64 { x + 1 }
pub extern "C" as "step_v1" fn tick(state: u64) -> u64 { plain(state) }
extern "C" fn private_cb(x: u64) -> u64 { x }
"""


def libraries(d, release):
    d.mkdir()
    (d/'plug.grl').write_text(PLUG)
    nm = have('nm')
    archive = (shutil.which('llvm-ar') or shutil.which('ar')) and (
        shutil.which('llvm-objcopy') or shutil.which('objcopy'))
    if not archive:
        print('SKIP staticlib: need ar and objcopy')
    providers = []
    for profile in ['dev', 'rel'] if release else ['dev']:
        for ext, flag in [('so', '--shared'), ('a', '--staticlib')]:
            if ext == 'a' and not archive:
                continue
            name = f'{profile}.{ext}'
            opts = ['--release'] if profile == 'rel' else []
            run(d, G, 'build', flag, *opts, 'plug.grl', '-o', name)
            if nm:
                flags = '-Dg' if ext == 'so' else '-g'
                syms = run(d, 'nm', flags, '--defined-only', name)
                # ABI2, fixed: only the explicit versioned name is published.
                assert {s.split()[-1] for s in syms.splitlines() if len(s.split()) >= 3} == {
                    'step_v1'}, syms[:500]
            if ext == 'so':
                providers.append(name)
    if nm:
        print('defined globals: step_v1 only (private_cb stays local)')
    if have('rustc'):
        (d/'plug.rs').write_text('#[no_mangle] pub extern "C" fn step_v1(x:u64)->u64{x+1}')
        run(d, 'rustc', '--crate-type=cdylib', 'plug.rs', '-o', 'rust.so')
        providers.append('rust.so')
    if have('zig'):
        (d/'plug.zig').write_text('export fn step_v1(x: u64) u64 { return x + 1; }')
        run(d, 'zig', 'build-lib', '-dynamic', 'plug.zig', '-O', 'ReleaseSmall',
            '-femit-bin=zig.so', '--global-cache-dir', 'zg', '--cache-dir', 'zl')
        providers.append('zig.so')
    # Only known matching prototypes; pin every library. No unload experiment.
    loaded = [ctypes.CDLL(str(d/p)) for p in providers]
    state = 40
    for i, lib in enumerate(loaded):
        step = lib.step_v1
        step.argtypes = [ctypes.c_uint64]
        step.restype = ctypes.c_uint64
        state = step(state)
        assert state == 41 + i
    print('step_v1 host state 40 ->', state, 'via', *providers)


def evolution():
    # Read x for three provider-owned rows. Old clients knew only [x,y].
    total = frozen = accidental = resilient = batch = 0
    rows = [dict(x=10+i, y=20+i, z=30+i, w=40+i) for i in range(3)]
    expected = [10, 11, 12]
    for width in (2, 3, 4):
        for layout in itertools.permutations('xyzw'[:width]):
            total += 1
            raw = [row[f] for row in rows for f in layout]
            stride, offset = len(layout), layout.index('x')
            frozen += layout == ('x', 'y')
            accidental += raw[:6:2] == expected
            # Optimistic resilience: hoist both metadata reads outside the loop.
            resilient += [raw[i*stride+offset] for i in range(3)] == expected
            # Producer writes the v1 x column to caller storage in a single call.
            out = [0]*3
            for i in range(3):
                out[i] = raw[width*i+layout.index('x')]
            batch += out == expected
    assert (total, frozen, accidental, resilient, batch) == (32, 1, 1, 32, 32)
    print('old scan /32: frozen 1, unchecked 1 correct, resilient 32, batch C 32')

    # One queued CPU callback and one GPU lease, admitted before close. No new work.
    bad = [0, 0, 0]
    allowed = [0, 0, 0]
    for events in itertools.permutations('BEFCR'):  # begin, end, fence, close, retire
        begin, end, fence, close, retire = map(events.index, 'BEFCR')
        if begin > end or close > retire:
            continue
        hazard = end > retire or fence > retire
        tickets = 2 - events[:retire].count('E') - events[:retire].count('F')
        for i, ok in enumerate((True, not begin < retire < end, tickets == 0)):
            allowed[i] += ok
            bad[i] += ok and hazard
    assert bad == [18, 8, 0] and allowed == [30, 20, 12]
    print('late users (close/idle/drain): 18/30 8/20 0/12')


def main():
    if not __debug__:
        raise RuntimeError('assertions required')
    evolution()
    if platform.system() != 'Linux' or platform.machine() != 'x86_64':
        print('SKIP compiler probes: need Linux x86-64')
        return
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        assert 'grail 0.6.0' in run(root, G, '--version')
        interfaces(root/'iface')
        if not shutil.which('ld.lld'):
            return
        release = have('clang')
        symbols(root/'sym', release)
        repro(root, release)
        libraries(root/'lib', release)


if __name__ == '__main__':
    main()
