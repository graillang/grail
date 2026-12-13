"""Generics: what static specialization costs in Grail 0.6.0, its defects, and the rivals.

    python3 research/experiments/foundations44/generics/run.py    # about 90 s

Env: GRAIL, GRAIL_HOME, GRAIL_JOBS (defaults: the 0.6.0 release, repo root, 2). F44_BIG=1 adds
4096-instance rows. Go, rustc and binutils rows print SKIP when the tool is missing. Exits nonzero
when a recorded result stops holding. Times are wall clock and never gate; counts and outputs do.
"""
import collections
import hashlib
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
GRAIL = os.environ.get('GRAIL') or str(
    ROOT / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler')
ENV = dict(os.environ, GRAIL_HOME=os.environ.get('GRAIL_HOME', str(ROOT)),
           GRAIL_JOBS=os.environ.get('GRAIL_JOBS', '2'))
HAVE = {t: shutil.which(t) for t in ('go', 'rustc', 'nm', 'objdump', 'size')}
FAILS = []


def expect(ok, what):
    if not ok:
        FAILS.append(what)
        print('  UNEXPECTED:', what)


def sh(cmd, cwd, env=None):
    start = time.monotonic()
    p = subprocess.run(cmd, cwd=cwd, env=env or ENV, capture_output=True, text=True, timeout=900, check=False)
    p.secs = time.monotonic() - start
    return p


def grail(tmp, src, verb='build', flags=(), cache=None):
    """Fresh directory, shared cache unless given; returns (dir, returncode, output, seconds)."""
    d = Path(tempfile.mkdtemp(dir=tmp))
    (d / 'main.grl').write_text(src)
    env = dict(ENV, GRAIL_CACHE_DIR=str(cache)) if cache else None
    p = sh([GRAIL, verb, *flags, 'main.grl'] + (['-o', 'r'] if verb == 'build' else []), d, env)
    return d, p.returncode, p.stdout + p.stderr, p.secs


def execute(d):
    p = sh([str(d / 'r')], d)
    return p.returncode, p.stdout.strip()


def symbols(path, needle):
    return sh(['nm', str(path)], path.parent).stdout.count(needle) if HAVE['nm'] else -1


# 1. Inventory and defects (programs in probes.tmpl).
PROBES = dict(re.findall(r'^== (\w+)\n(.*?)(?=^== |\Z)', (HERE / 'probes.tmpl').read_text(), re.DOTALL | re.MULTILINE))
UNIVERSAL, TAGS, LAYOUT, POLY, OBJ, INLINE = (PROBES[k] for k in ('UNIVERSAL', 'TAGS', 'LAYOUT', 'POLY', 'OBJ', 'INLINE'))


def nest(src, n, a, b):
    wrap = lambda inner: 'W { v: ' * n + inner + ' }' * n
    return src.replace('@A', wrap(a)).replace('@B', wrap(b)).replace('@P', '.v' * n)


def inventory(tmp):
    print('== inventory and defects')
    _, rc, out, _ = grail(tmp, UNIVERSAL, 'check')
    print(f'  unused generic that duplicates T: {"rejected E0006" if "E0006" in out else out[-80:]}')
    expect(rc and 'E0006' in out, 'generic bodies are no longer checked universally')
    for depth, want in ((16, '11 22'), (17, '11 11')):
        d, rc, out, _ = grail(tmp, nest(TAGS, depth, 'A {}', 'B {}'))
        got = ' '.join(execute(d)[1].split()) if rc == 0 else 'build failed'
        print(f'  G1 read(&W^{depth}<A>), read(&W^{depth}<B>) prints {got} (correct: 11 22)')
        expect(got == want, f'G1 tag at depth {depth}: {got}')
    for depth in (16, 17):
        d, rc, out, _ = grail(tmp, nest(LAYOUT, depth, 'Small { x: 1 }', 'Big { x: 5, y: 6, z: 7, w: 8 }'))
        code, got = execute(d) if rc == 0 else (None, 'build failed')
        status = 'prints 1 8' if (code, got.split()) == (0, ['1', '8']) else f'exit {code}'
        print(f'  G1 id(W^{depth}<Small>), id(W^{depth}<Big>): {symbols(d / "r", "f_main_id$")} '
              f'instance(s), {status} (correct: 2, prints 1 8)')
        # Depth 17 shares one instance between Small and Big and crashes (SIGSEGV).
        expect(status == ('prints 1 8' if depth == 16 else 'exit -11'), f'G1 layout at depth {depth}: {status}')
    d, rc, out, _ = grail(tmp, POLY)
    got = ' '.join(execute(d)[1].split()) if rc == 0 else 'rejected'
    print(f'  G2 polymorphic recursion rec(7, 5), rec(7, 30): accepted, prints {got} (correct: 5 30)')
    expect(got == '5 18', f'G2 changed: {got}')
    _, rc, out, _ = grail(tmp, OBJ.replace('@BODY', 'd: &dyn Val = &xs[0]; println(work(d));'), 'check')
    where = re.search(r'--> main\.grl:(\d+)', out)
    print(f'  G3 work(d), d: &dyn Val, T: Val: error inside the generic body (line {where and where[1]}), '
          f'{"internal type spelling" if "(bound (bobj" in out else out[-60:]}')
    expect(rc and '(bound (bobj' in out and where and where[1] == '4', 'G3 changed')
    _, rc, out, _ = grail(tmp, OBJ.replace('@BODY', 'd: &dyn Val = &xs[0]; println(work<dyn Val>(d));'), 'check')
    print(f'  G3 work<dyn Val>(d): {"expected `dyn Val`, found `dyn Val`" if "found `dyn Val`" in out else out[-60:]}')
    expect(rc and 'expected `dyn Val`, found `dyn Val`' in out, 'G3 explicit form changed')
    _, rc, out, _ = grail(tmp, OBJ.replace('@BODY', 'mut ds := (&dyn Val)[]; for i in 2 { ds.push(&xs[i]); }'), 'check')
    _, rc2, _, _ = grail(tmp, OBJ.replace('@BODY', 'mut ds := (&dyn Val)[]; ds.push(&xs[0]); ds.push(&xs[1]);'),
                         'check')
    print(f'  G4 ds.push(&xs[i]) as &dyn Val in a loop: {"rejected as a moved value" if "backedge" in out else rc}; '
          f'unrolled: {"accepted" if rc2 == 0 else "rejected"}')
    expect(rc and 'loop backedge consumes entry storage' in out and rc2 == 0, 'G4 changed')
    d, rc, out, _ = grail(tmp, OBJ.replace('@BODY', 'o: dyn Val = A { x: 5 }; println(o.val());'))
    print(f'  o: dyn Val = A {{ x: 5 }} heap-allocates, no box in the source: '
          f'{"accepted" if rc == 0 and execute(d)[1] == "5" else "changed"}')
    expect(rc == 0, 'owned dyn without a box spelling is no longer accepted')
    d, rc, out, _ = grail(tmp, INLINE, flags=('--release', '--lto=off'))
    asm = sh(['objdump', '-d', '--no-show-raw-insn', 'r'], d).stdout if HAVE['objdump'] and rc == 0 else ''
    fns = re.findall(r'^[0-9a-f]+ <f_main_(opt|sum)\$\w+>:\n(.*?)\n\n', asm, re.DOTALL | re.MULTILINE)
    calls = sum('call' in body for _, body in fns)
    print(f'  T? and E<T> at u64 and a 16-byte record: {len(fns)} instances, {calls} make calls (no allocation), '
          f'prints {execute(d)[1] if rc == 0 else out[-80:]}')
    expect(len(fns) == 3 and calls == 0 and execute(d)[1] == '500500', f'generic enums: {len(fns)} {calls}')


# 2. Polymorphic recursion: Go's definition-time rule as a model, against Grail, Go and Rust.
CASES = {'same': {'f': (['T'], [('f', ['T'])])},
         'swap': {'f': (['T', 'U'], [('f', ['U', 'T'])])},
         'grow': {'f': (['T'], [('f', [('W', 'T')])])},
         'mutual': {'f': (['T'], [('g', [('W', 'T')])]), 'g': (['T'], [('f', ['T'])])},
         'nest': {'f': (['T'], [('g', [('W', 'T')])]), 'g': (['T'], [('h', ['T'])]), 'h': (['T'], [])}}
SYNTAX = {  # header, function, call, wrapper type, parameter bound, concrete types, main
    'grl': ('struct W<T> { v: T }', 'fn {f}<{ps}>(n: u64) {{ if n > 0 {{{b} }} }}', '{c}<{a}>(n - 1);',
            'W<{}>', '', ['u64', 'bool'], 'fn main() {{ f<{a}>(3); }}'),
    'go': ('package main\n\ntype W[T any] struct{ v T }', 'func {f}[{ps}](n int) {{\n\tif n > 0 {{{b}\n\t}}\n}}',
           '{c}[{a}](n - 1);', 'W[{}]', ' any', ['int', 'bool'], 'func main() {{ f[{a}](3) }}'),
    'rs': ('#[allow(dead_code)]\nstruct W<T>(T);', 'fn {f}<{ps}>(n: u64) {{ if n > 0 {{{b} }} }}',
           '{c}::<{a}>(n - 1);', 'W<{}>', '', ['u64', 'bool'], 'fn main() {{ f::<{a}>(3); }}')}


def mentions(ty, p):
    return ty == p or (isinstance(ty, tuple) and mentions(ty[1], p))


def model_rejects(fns):
    """Reject when a cycle of (function, parameter) flows passes through an edge that wraps the parameter."""
    edges = collections.defaultdict(set)
    for f, (ps, calls) in fns.items():
        for g, args in calls:
            for i, p in enumerate(ps):
                for j, a in enumerate(args):
                    if mentions(a, p):
                        edges[f, i].add(((g, j), a != p))

    def reach(src, dst, seen):
        return src == dst or any(n not in seen and reach(n, dst, seen | {n}) for n, _ in edges[src])
    return any(grows and reach(n, u, {n}) for u in list(edges) for n, grows in edges[u])


def render(fns, lang):
    head, fn, call, wrap, bound, concrete, main = SYNTAX[lang]
    ty = lambda a: a if isinstance(a, str) else wrap.format(ty(a[1]))
    out = [head]
    for f, (ps, calls) in fns.items():
        body = ''.join(' ' + call.format(c=c, a=', '.join(ty(a) for a in args)) for c, args in calls)
        out.append(fn.format(f=f, ps=', '.join(p + bound for p in ps), b=body))
    return '\n'.join(out + [main.format(a=', '.join(concrete[:len(fns['f'][0])]))]) + '\n'


def cycles(tmp):
    print('== polymorphic recursion verdicts (model: reject a growing instantiation cycle at definition)')
    for name, fns in CASES.items():
        model = 'reject' if model_rejects(fns) else 'accept'
        expect(model == ('reject' if name in ('grow', 'mutual') else 'accept'), f'model {name}')
        d, rc, _, _ = grail(tmp, render(fns, 'grl'))
        row = f'grail accept ({symbols(d / "r", "f_main_f$")} instances of f)' if rc == 0 else 'grail reject'
        expect(rc == 0, f'grail no longer accepts {name}')
        for lang, tool, cmd in (('go', 'go', ['go', 'build', '-o', 'x', 'm.go']),
                                ('rs', 'rustc', ['rustc', 'm.rs', '-o', 'x'])):
            if not HAVE[tool]:
                row += f', {tool} SKIP'
                continue
            (d / f'm.{lang}').write_text(render(fns, lang))
            env = dict(ENV, GOCACHE=str(tmp / 'gocache'), GOTOOLCHAIN='local', GO111MODULE='off')
            verdict = 'reject' if sh(cmd, d, env).returncode else 'accept'
            row += f', {tool} {verdict}'
            expect(verdict == model, f'{tool} disagrees with the model on {name}')
        print(f'  {name:7} model {model}; {row}')


# 3. Build time and code size against instantiation count (release, warm standard-library cache).
BODY = '''    mut acc: u64 = 1469598103934665603;
    for i in n {
        acc = (acc ^ (x.val() + i)).wrap_mul(1099511628211);
        if (acc & 7) == 3 { acc = (acc << 5) | (acc >> 59); }
    }
    return acc;'''


def program(kind, n, chunk=4096):
    out = ['interface Val { fn val(&self) -> u64; }']
    out += [f'struct S{i} {{ x: u64 }}\nimpl Val for S{i} {{ fn val(&self) -> u64 {{ return self.x; }} }}'
            for i in range(n)]
    if kind == 'map':
        out = [f'struct S{i} {{ x: u64, y: u64 }}' for i in range(n)]
        calls = [f'    mut m{i} := [u64: S{i}]::with_seed(1, 2);\n    m{i}.insert({i}, S{i} {{ x: {i}, y: 1 }});\n'
                 f'    if let Some(s) = m{i}.get(&{i}) {{ t = t + s.x; }}\n    t = t + m{i}.len();' for i in range(n)]
    else:
        sig = {'spec': ['work<T: Val>(x: &T'], 'dyn': ['work(x: &dyn Val'],
               'hand': [f'work{i}(x: &S{i}' for i in range(n)]}[kind]
        out += [f'fn {s}, n: u64) -> u64 {{\n{BODY}\n}}' for s in sig]
        calls = [f'    v{i} := S{i} {{ x: {i} }};\n    t = t ^ work{i if kind == "hand" else ""}(&v{i}, {i + 3});'
                 for i in range(n)]
    parts = [calls[i:i + chunk] for i in range(0, n, chunk)]
    out += [f'fn part{k}() -> u64 {{\n    mut t: u64 = 0;\n' + '\n'.join(p) + '\n    return t;\n}'
            for k, p in enumerate(parts)]
    out.append('fn main() {\n    mut t: u64 = 0;\n' + ''.join(f'    t = t ^ part{k}();\n' for k in range(len(parts)))
               + '    println(t);\n}')
    return '\n'.join(out) + '\n'


def text_size(path):
    m = re.search(r'\n\.text\s+(\d+)', sh(['size', '-A', str(path)], path.parent).stdout) if HAVE['size'] else None
    return int(m[1]) if m else -1


def scaling(tmp):
    print('== release build vs instantiation count (wall s, warm std cache; check with an empty cache; .text bytes)')
    for kind in ('spec', 'map'):  # warm the standard library with a program no row repeats
        grail(tmp, program(kind, 2), flags=('--release',))
    rows = [(k, n, 4096) for n in (1, 256, 1024) for k in ('spec', 'hand', 'dyn')]
    rows += [('map', n, 4096) for n in (1, 64, 256)]
    if os.environ.get('F44_BIG'):
        rows += [(k, 4096, c) for c in (4096, 64) for k in ('spec', 'hand')]
    seen = {}
    for kind, n, chunk in rows:
        d, rc, out, secs = grail(tmp, program(kind, n, chunk), flags=('--release',))
        expect(rc == 0, f'{kind} {n} failed to build: {out[-200:]}')
        if rc:
            continue
        _, _, _, csecs = grail(tmp, program(kind, n, chunk), 'check', cache=tmp / f'c{len(seen)}')
        output, text = execute(d)[1], text_size(d / 'r')
        bodies = symbols(d / 'r', 'f_main_work')
        seen.setdefault((n, chunk), output)
        expect(kind == 'map' or output == seen[n, chunk], f'{kind} {n} output differs')
        expect(kind == 'map' or bodies in (-1, 1 if kind == 'dyn' else n), f'{kind} {n}: {bodies} work bodies')
        split = f', main split into parts of {chunk}' if chunk < n else ''
        print(f'  {kind:4} N={n:<5} {secs:6.2f}s  check {csecs:4.2f}s  text {text:8}  work bodies {bodies}{split}')
        seen[kind, n, chunk] = text
    for n in (256, 1024):
        a, b = seen.get(('spec', n, 4096)), seen.get(('hand', n, 4096))
        expect(a and b and abs(a - b) <= a // 100, f'specialized and hand-written text differ at {n}: {a} {b}')


# 4. How much specialized machine code is identical across instances of one template?
def bodies(binary):
    """Template -> [(size, digest)] over hashed specialization symbols, addresses and constants erased."""
    sizes = {}
    for line in sh(['nm', '-S', '--defined-only', str(binary)], binary.parent).stdout.splitlines():
        f = line.split()
        if len(f) == 4 and f[2] in 'TtWw' and re.search(r'\$[0-9a-f]{16}', f[3]):
            sizes[f[3]] = int(f[1], 16)
    code, name = collections.defaultdict(list), None
    for line in sh(['objdump', '-d', '--no-show-raw-insn', str(binary)], binary.parent).stdout.splitlines():
        m = re.match(r'^[0-9a-f]+ <(.+)>:$', line)
        if m:
            name = m[1] if m[1] in sizes else None
        elif name and '\t' in line:
            ins = re.sub(r'\$[0-9a-f]{16}', '$H', line.split('\t', 1)[1])
            ins = re.sub(r'\b(0x)?[0-9a-f]{3,}\b', 'C', ins)
            code[name].append(re.sub(r'<([^>+]*)\+0x[0-9a-f]+>', r'<\1>', ins))
    out = collections.defaultdict(list)
    for sym in sorted(code):
        digest = hashlib.sha256('\n'.join(code[sym]).encode()).hexdigest()
        out[re.sub(r'\$[0-9a-f]{16}', '', sym)].append((sizes[sym], digest))
    return out


def duplication(tmp):
    print('== identical specialized code (instructions equal after erasing addresses and constants)')
    if not (HAVE['nm'] and HAVE['objdump'] and HAVE['size']):
        print('  SKIP: needs binutils nm, objdump and size')
        return
    d, rc, _, _ = grail(tmp, program('map', 64), flags=('--release',))
    expect(rc == 0, 'map 64 failed to build')
    for template, insts in sorted(bodies(d / 'r').items()):
        if 'hashmap' in template and len(insts) >= 64:
            distinct = len({h for _, h in insts})
            print(f'  [u64: S0..S63] {template.rsplit("$", 1)[-1]:14} {len(insts)} instances, {distinct} distinct')
            expect(distinct <= 2, f'{template}: {distinct} distinct bodies')
    app = Path(tempfile.mkdtemp(dir=tmp))
    (app / 'modules').mkdir()
    for p in (ROOT / 'borg/src').glob('*.grl'):
        (app / 'modules' / ('borg_' + p.name)).write_bytes(p.read_bytes())
    (app / 'main.grl').write_bytes((ROOT / 'borg/tests/aggregates_test.grl').read_bytes())
    sh([GRAIL, 'build', '--module-root', 'modules', '--release', 'main.grl', '-o', 'r'], app)
    for label, binary in (('borg aggregates_test', app / 'r'), ('grail 0.6.0 compiler', Path(GRAIL))):
        if not binary.exists():
            expect(False, f'{label} did not build')
            continue
        groups = list(bodies(binary).values())
        total = sum(s for g in groups for s, _ in g)
        dup = sum(s for g in groups for k, (s, h) in enumerate(g) if h in {x for _, x in g[:k]})
        text = text_size(binary)
        print(f'  {label}: {sum(map(len, groups))} instances, {total} of {text} text bytes, {dup} duplicate')
        expect(0 < total < text // 10, f'{label}: specialized code is not a small share')


# 5. Runtime: specialized vs one shared body (witness or Go dictionary) vs boxed interface objects.
def dispatch(tmp):
    print('== hot loop over 2^20 elements, best of 15, ps per element (not gated)')
    d, rc, out, _ = grail(tmp, (HERE / 'dispatch.grl').read_text(), flags=('--release',))
    f = execute(d)[1].split() if rc == 0 else []
    expect(len(f) == 6 and len(set(f[:3])) == 1, f'dispatch.grl: {out[-200:]} {f}')
    if len(f) == 6:
        print(f'  grail: specialized {f[3]}, shared body + witness fn {f[4]}, boxed dyn {f[5]}')
    if not HAVE['go']:
        print('  go: SKIP')
        return
    env = dict(ENV, GOCACHE=str(tmp / 'gocache'), GOTOOLCHAIN='local', GO111MODULE='off')
    shutil.copy(HERE / 'dispatch.go', d / 'd.go')
    built = sh(['go', 'build', '-o', 'g', 'd.go'], d, env)
    g = sh([str(d / 'g')], d).stdout.split() if built.returncode == 0 else []
    shapes = re.findall(r'main\.Sum\[[^\n]*', sh(['go', 'tool', 'nm', 'g'], d, env).stdout) if g else []
    expect(len(g) == 8 and len(set(g[:4])) == 1 and len(shapes) == 1, f'dispatch.go: {built.stderr[-200:]} {g}')
    if len(g) == 8:
        print(f'  go: concrete {g[4]}, Sum[A] {g[5]}, Sum[B] {g[6]} via one stencil {shapes[0]}, interface {g[7]}')


if __name__ == '__main__':
    if not Path(GRAIL).is_file():
        sys.exit(f'no compiler at {GRAIL}; set GRAIL')
    with tempfile.TemporaryDirectory(prefix='f44-generics-') as tmp:
        ENV['GRAIL_CACHE_DIR'] = str(Path(tmp) / 'cache')
        for step in (inventory, cycles, scaling, duplication, dispatch):
            step(Path(tmp))
    print('all recorded results hold' if not FAILS else f'{len(FAILS)} unexpected results')
    sys.exit(1 if FAILS else 0)
