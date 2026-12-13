"""Offline foundations44 Blood comparison. No Blood downloads or execution."""

from hashlib import sha256
import json
import os
from pathlib import Path
import platform
import shutil
from statistics import median
import subprocess
import tempfile
from time import perf_counter

ROOT = Path(__file__).resolve().parents[4]
RELEASE = ROOT / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'


def expect(label, got, want):
    if got != want:
        raise SystemExit(f'{label}: expected {want!r}, got {got!r}')


def key(domain, *fields):
    data = json.dumps(['v1', domain, *fields], sort_keys=True, separators=(',', ':'))
    return sha256(data.encode()).hexdigest()


def identities():
    # Already resolved toy definitions. Each function directly calls its dependencies.
    # No inlining; a test depends transitively on implementations, not just signatures.
    def snapshot(value=1, line=2, claims=None):
        api, obj, tests = {}, {}, {}
        for name, body, refs in [('leaf', value, []), ('caller', 'call', ['leaf']),
                                 ('root', 'call', ['caller']), ('other', 0, [])]:
            api[name] = key('api', name, 'u64', (claims or {}) if name == 'leaf' else {})
            obj[name] = key('body', api[name], body, [api[r] for r in refs])
            tests[name] = key('test', obj[name], [tests[r] for r in refs])
        return api, obj, tests, {'leaf:site0': line}

    base = snapshot()

    def changes(new):
        return tuple(sum(x[k] != y[k] for k in x) for x, y in zip(base, new))

    expect('A8 leading comment', changes(snapshot(line=3)), (0, 0, 0, 1))
    expect('body edit', changes(snapshot(value=2)), (0, 1, 3, 0))
    for field in ('move', 'unsafe', 'kind', 'default', 'drop_effect', 'ffi_contract'):
        expect(field, changes(snapshot(claims={field: 'changed'})), (1, 2, 3, 0))
    print('model (api/body/test/site): comment 0/0/0/1, logic 0/1/3/0, contract 1/2/3/0')

    # One pre-partitioned mutually recursive group, canonical local edge numbers.
    def group(pairs):
        order = sorted(name for name in pairs if name in ('odd', 'even'))
        rows = [(name, pairs[name][0], order.index(pairs[name][1])) for name in order]
        return key('scc', rows)

    pair = {'odd': (False, 'even'), 'even': (True, 'odd')}
    reordered = {'junk': (True, 'junk'), **dict(reversed(list(pair.items())))}
    expect('independent insertion', group(reordered), group(pair))
    expect('edge change', group(dict(pair, odd=(False, 'odd'))) != group(pair), True)

    # Two nominal leaves, same shape. The shortened key never reaches the leaf.
    def instance(leaf, limit):
        def encode(depth):
            if depth > limit:
                return key('cut')
            if depth == 17:
                return key('nominal', 'pkg', leaf)
            return key('app', 'W', encode(depth + 1))
        return key('instance', 'read', encode(0))

    counts = [len({instance(x, limit) for x in ('A', 'B')}) for limit in (16, 17)]
    expect('G1 truncated/full', counts, [1, 2])
    print('model SCC: insertion stable, edge edit detected; depth 17: truncated 1, full 2')


def generations():
    # Try a write through the original handle. Compare a finite counter with
    # an unbounded allocation serial (oracle) and a live exclusive loan.
    def accepted(serial, already_borrowed, bits):
        same_generation = serial % (1 << bits) == 0
        legal = serial == 0 and not already_borrowed
        return same_generation, legal

    expect('fresh', accepted(0, False, 2), (True, True))
    expect('second writer', accepted(0, True, 2), (True, False))
    expect('reuse', accepted(1, False, 2), (False, False))
    expect('wrap', accepted(4, False, 2), (True, False))
    print('model: stale caught on reuse; live alias missed by generation; 2-bit wrap after 4')


def grail(tmp):
    compiler = Path(os.environ.get('GRAIL') or RELEASE).resolve()
    if 'GRAIL' not in os.environ and (not compiler.is_file() or
            (platform.system(), platform.machine()) != ('Linux', 'x86_64')):
        print('SKIP Grail: no local Linux x86-64 release for this host')
        return
    print('Grail sha256', sha256(compiler.read_bytes()).hexdigest()[:12])
    env = dict(os.environ, GRAIL_HOME=os.environ.get('GRAIL_HOME', str(ROOT)),
               GRAIL_JOBS=os.environ.get('GRAIL_JOBS', '2'), GRAIL_FN_CACHE='1')

    def probe(source, store, mode='check', failure='', replay=''):
        # Keep the source path fixed during edits, except for the two D5 projects.
        wd = tmp / ('check' if mode == 'check' else 'build-' + key('path', source))
        wd.mkdir(exist_ok=True)
        (wd / 'a.grl').write_text(source + '\n', encoding='utf-8')
        args = [str(compiler), mode, '--module-root', '.']
        if not store:
            args.append('--no-cache')
        opts = dict(env, GRAIL_CACHE_DIR=str(tmp / (store or 'off')),
                    GRAIL_DEBUG='1' if replay else '')
        start = perf_counter()
        p = subprocess.run(args + ['a.grl'], cwd=wd, env=opts, text=True,
                           capture_output=True, timeout=60)
        ms = (perf_counter() - start) * 1000
        log = p.stdout + p.stderr
        expect(f'{mode} {store}: {log}', p.returncode, 1 if failure else 0)
        if failure:
            expect(log, failure in log, True)
        elif mode == 'check':
            expect(log, p.stdout.endswith('ok\n'), True)
            if replay:
                expect(log, ('body record: ' + replay) in p.stdout, True)
        return ms, log

    src = 'fn marked(n:u64)->u64 { return n; }\nfn main() { marked(1); }'
    after = 'unsafe ' + src
    for store in ('', 'empty'):
        probe(after, store, failure='unsafe function called outside an `unsafe` block')
    probe(src, 'warm')
    probe(after, 'warm', replay='1 bodies applied from it, 2 noted')
    print('A3 unsafe edit: uncached/fresh reject, warm accepts (1 replay)')

    callers = ''.join(f'fn f{i}()->u64 {{ return leaf(); }}\n' for i in range(256))
    times = []
    for n in range(8):
        source = f'fn leaf()->u64 {{ return {n}; }}\n' + callers + 'fn main() { println(f0()); }'
        replay = f'{257 if n else 0} bodies applied from it, 258 noted'
        times.append(probe(source, 'fanout', replay=replay)[0])
    print(f'258 bodies: empty {times[0]:.1f} ms, 7 edits median {median(times[1:]):.1f} ms,'
          ' 257 replayed per edit')

    if not shutil.which('ld.lld'):
        print('SKIP D5: no ld.lld')
        return
    a = ('error Bad { No }\n'
         'fn may(f:bool)->!u64 { if f { return Bad::No; } return 1; }\n'
         'fn main(){ MAIN println(may(false) ?? 0); }')
    pair = [a.replace('MAIN', x) for x in ('', 'println(0);')]
    for store, (first, second) in [('ab', pair), ('ba', pair[::-1])]:
        probe(first, store, 'build')
        _, log = probe(second, store, 'build', failure='undefined symbol: .E')
        expect(log, 'f_main_may' in log, True)
    print('D5 A→B and B→A: first links, second missing .E from f_main_may')


if __name__ == '__main__':
    identities()
    generations()
    with tempfile.TemporaryDirectory() as tmpdir:
        grail(Path(tmpdir).resolve())
    print('SKIP external Blood evidence: offline, see README; no downloads or execution')
