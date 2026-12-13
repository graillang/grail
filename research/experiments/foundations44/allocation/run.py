'''Allocation study: what 0.6.0 allocates, what OOM does, and what each storage choice costs.

Check-only probes never run; only valid programs execute. Rust, Zig and valgrind are optional.
'''
import os, re, resource, shutil, statistics, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
GRAIL = os.environ.get('GRAIL') or str(Path.cwd() / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler')
ENV = dict(os.environ, GRAIL_HOME=os.environ.get('GRAIL_HOME', str(Path.cwd())), GRAIL_JOBS=os.environ.get('GRAIL_JOBS', '2'))
FAILED = []


def expect(ok, what):
    if not ok:
        FAILED.append(what)
        print('UNEXPECTED', what)


PRE = '''struct P { x: u64, y: u64 }
enum E { A(u64), B }
fn g(s: &str) -> u64 { return s.len(); }
'''
QUIET = {'record': 'p := P { x: a, y: 2 }; return p.x + p.y;', 'tuple': 't := (a, a + 1); return t.0 + t.1;',
         'enum': 'e: E = .A(a); match e { .A(n) => { return n; }, .B => { return 0; } }',
         'option': 'o: u64? = Some(a); return o ?? 0;', 'closure': 'f := |z: u64| -> u64 z + a; return f(1);',
         'fixed-array': 'mut v: [8]u64 = [0; 8]; v[a % 8] = a; return v[1];', 'literal-arg': 'return g("abc");'}
LOUD = {'literal-len': ('return "abc".len();', 'rt_lit'), 'literal-eq': ('s := "abc"; if s == "abd" { return 1; } return 0;', 'rt_lit'),
        'task_fail': ('if a == 7 { task_fail("seven"); } return a;', 'rt_lit'), 'fstring': ('s := f"{a}"; return s.len();', 'rt_new'),
        'vec-literal': ('v := u64[a, 2]; return v[0];', 'rt_new'), 'box': ('b := ^P { x: a, y: 1 }; return b.x;', 'rt_flat_box')}
OTHER = {  # name: (program, expected error or None for accepted)
    'clear-u64': ('@no_alloc fn f(v: &mut u64[]) { v.clear(); }\nfn main() { mut v := u64[1]; f(&mut v); }', 'indirect call'),
    'push-u64': ('@no_alloc fn f(v: &mut u64[]) { v.push(0); }\nfn main() { mut v := u64[0; 8]; f(&mut v); }', 'rt_push'),
    'reserve': ('fn main() { mut v := u64[]; v.reserve(8); }', 'has no method `reserve`'),
    'bump-alloc': ('use bump;\n@no_alloc fn f(b: &bump::Bump) { b.alloc(1); }\nfn main() { b := bump::Bump::new(8); f(&b); }', 'performs a heap allocation'),
    'use-after-reset': ('use bump;\nfn main() { mut b := bump::Bump::new(32); x := b.alloc(1); b.reset(); println(x.*); }', 'E0008'),
    # Memory-safety defects in lib/bump.grl: accepted by 0.6.0, never executed here.
    'D1-cap': ('use bump;\nfn main() { mut b := bump::Bump::new(8); b.cap = 1000; println(b.alloc_slice(100, 7).len()); }', None),
    'D1-count': ('use bump;\nfn main() { mut b := bump::Bump::new(32); mut s := b.alloc_slice(1, 1); s.count = 2; s.get_mut(1).* = 42; }', None),
    'D1-alias': ('use bump;\nfn main() { b := bump::Bump::new(16); s := b.alloc_slice(1, 1); mut t := bump::BumpSlice { owner: &b, first: s.first, count: 1 }; '
                 'a := s.get(0); t.get_mut(0).* = 2; println(a.*); }', None),
    'D2-stale-mark': ('use bump;\nfn main() { mut b := bump::Bump::new(32); b.alloc(0); m := b.mark(); b.reset(); '
                      's := b.alloc_slice(2, "x".text()); b.rewind(m); b.alloc(5); }', None),
    # Same defect with a fabricated offset instead of a stale mark.
    'D2-fabricated': ('use bump;\nfn main() { mut b := bump::Bump::new(32); b.alloc(0); b.reset(); '
                      's := b.alloc_slice(2, "x".text()); b.rewind(8); b.alloc(5); }', None)}


def check(item):
    name, src, err = item
    with tempfile.TemporaryDirectory() as d:
        Path(d, 'p.grl').write_text(src)
        p = subprocess.run([GRAIL, 'check', '--no-cache', 'p.grl'], cwd=d, capture_output=True, text=True,
                           env=dict(ENV, GRAIL_CACHE_DIR=d + '/c'), timeout=120)
    log = p.stdout + p.stderr
    ok = p.returncode == 0 if err is None else (p.returncode == 1 and err in log)
    expect(ok, f'probe {name}: exit {p.returncode}, wanted {err or "accept"}\n{log[-600:]}')


def inventory():
    fn = lambda body: PRE + f'@no_alloc fn f(a: u64) -> u64 {{ {body} }}\nfn main() {{ println(f(3)); }}\n'
    items = [(k, fn(b), None) for k, b in QUIET.items()] + [(k, fn(b), w) for k, (b, w) in LOUD.items()]
    items += [(k, s, e) for k, (s, e) in OTHER.items()]
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(check, items))
    print('no_alloc accepted:', ' '.join(QUIET))
    print('no_alloc refused (allocates):', ' '.join(LOUD), '| refused (imprecise): clear-u64 push-u64 bump-alloc | no vector reserve')
    print('lib/bump memory-safety defects accepted (check only): D1 pub fields x3, D2 stale mark; control use-after-reset rejected')


LIT = '''use env;
use strings;
fn f(a: u64) -> u64 { s := "abc"; return s.len() + a; }
fn main() { n := env::args()[2].parse_u64().expect("a count"); mut t := 0; for i in n { t += f(i); } println(t); }
'''
OOM = '''fn grow(n: u64, unused: u64) -> u64 { mut v := u64[]; for i in n { v.push(i); } return v.len(); }
fn run<s>(scope: &s Scope<u64>, unused: u64) {
    match scope.spawn(1000, grow).try_join() { value: u64 => { println("small {}", value); }, failure: TaskFailure => { println("small failed"); } }
    match scope.spawn(100000000, grow).try_join() { value: u64 => { println("big {}", value); }, failure: TaskFailure => { println("contained {}", failure.kind); } }
}
fn main() { task_scope(0, run); }
'''


def oom(tmp):
    Path(tmp, 'oom.grl').write_text(OOM)
    build(tmp, 'oom.grl', 'oom')
    limit = lambda: resource.setrlimit(resource.RLIMIT_AS, (512 << 20, 512 << 20))
    p = subprocess.run(['./oom'], cwd=tmp, capture_output=True, text=True, preexec_fn=limit, timeout=60)
    msg = (p.stderr.strip().splitlines() or [''])[0]
    expect(p.returncode == 134 and p.stdout == 'small 1000\n' and msg == 'error: runtime abort',
           f'oom: exit {p.returncode} {p.stdout!r} {p.stderr!r}')
    print(f'oom under 512 MiB address space: exit {p.returncode}, {msg!r}, task failure not contained')


def build(tmp, src, out, *flags):
    p = subprocess.run([GRAIL, 'build', src, *flags, '-o', out], cwd=tmp, capture_output=True, text=True,
                       env=dict(ENV, GRAIL_CACHE_DIR=tmp + '/c'), timeout=600)
    if p.returncode:
        sys.exit(f'build {src} failed:\n{p.stdout}{p.stderr}')


def oracle(mode, n):
    if 'tree' in mode or mode in ('pool', 'keys'):
        return sum(2 ** (8 + i % 2) - 1 for i in range(n))
    if mode in ('box', 'bump'):
        return sum(24 * i + 276 for i in range(n))
    per = []
    for i in range(1024):
        u = (i * 7919) % 100000
        m, path, query, head = (f'GET /api/v{i % 3 + 1}/users/{u}/orders/{(i * 31) % 977} limit={i % 50 + 1}&sort=asc&page={i % 7}'
                                f'&fields=id,name,total host:example.com;accept:application/json;user-agent:grail-bench/{u};x-request-id:{i * 104729}').split(' ')
        t = len(m) + sum(len(s) * (k + 1) for k, s in enumerate(path[1:].split('/')))
        for kv in query.split('&') + head.split(';'):
            k, v = re.split('[=:]', kv, maxsplit=1)
            t += len(k) * 3 + len(v) + ord(v[0])
        per.append(t)
    return sum(per[i % 1024] for i in range(n))


def run(cmd, mode, n, tmp):
    out = subprocess.check_output([cmd, mode, str(n)], cwd=tmp, text=True, timeout=120).split()
    expect(out[:2] == [mode, str(oracle(mode, n))], f'{cmd} {mode}: {out} vs oracle {oracle(mode, n)}')
    return int(out[2])


def callgrind(cmd, mode, tmp, n=1000):
    '''Instructions per request, and per-function self cost and calls, from the 2n - n difference.'''
    runs = []
    for k in (n, 2 * n):
        f = f'{tmp}/cg.{Path(cmd).name}.{mode}.{k}'
        subprocess.run(['valgrind', '--tool=callgrind', f'--callgrind-out-file={f}', cmd, mode, str(k)], cwd=tmp,
                       capture_output=True, timeout=600, check=True)
        names, cost, calls, cur, callee, skip = {}, {}, {}, None, None, False
        for line in open(f):
            m = re.match(r'(c?fn)=\((\d+)\)(?: (.*))?', line)
            if m:
                names.setdefault(m.group(2), (m.group(3) or '').strip())
                if m.group(1) == 'fn':
                    cur = names[m.group(2)]
                else:
                    callee = names[m.group(2)]
            elif line.startswith('calls='):
                calls[callee] = calls.get(callee, 0) + int(line[6:].split()[0])
                skip = True  # the next cost line is the call's inclusive cost
            elif line[:1].isdigit() or line[:1] in '+-*':
                if skip:
                    skip = False
                elif cur:
                    cost[cur] = cost.get(cur, 0) + int(line.split()[1])
        runs.append((sum(cost.values()), cost, calls))
    per = lambda a, b: {k: (b.get(k, 0) - a.get(k, 0)) / n for k in set(a) | set(b)}
    return (runs[1][0] - runs[0][0]) / n, per(runs[0][1], runs[1][1]), per(runs[0][2], runs[1][2])


def table(label, cmd, modes, tmp, n, grind):
    rows = {}
    for mode in modes:
        k = n // 5 if mode in ('tree', 'pool', 'keys', 'tree-arena') else n
        run(cmd, mode, k // 10, tmp)  # warm up
        ns = statistics.median(run(cmd, mode, k, tmp) / k for _ in range(3))
        ir = callgrind(cmd, mode, tmp) if grind else None
        rows[mode] = (ns, ir)
        print(f'{label:5} {mode:10} {ns:8.0f} ns/req  ' + (f'{ir[0]:8.0f} Ir/req' if ir else 'Ir SKIP (no valgrind)'))
    return rows


def main():
    grind = shutil.which('valgrind') is not None
    inventory()
    with tempfile.TemporaryDirectory(prefix='grail-alloc-') as tmp:
        oom(tmp)
        shutil.copy(HERE / 'workload.grl', tmp)
        build(tmp, 'workload.grl', 'grail', '--release')
        build(tmp, 'workload.grl', 'dev')
        n = 100000
        print('median of 3 timed runs (wall clock); Ir = callgrind instructions per request (2000-1000 difference)')
        g = table('grail', f'{tmp}/grail', ['owned', 'region', 'view', 'fixed', 'tree', 'pool', 'keys', 'box', 'bump'], tmp, n, grind)
        if grind:
            blocks = {m: sum(v for k, v in callgrind(f'{tmp}/dev', m, tmp)[2].items() if k in ('rt_alloc', 'rt_alloc_unzeroed'))
                      for m in ('owned', 'region', 'view', 'fixed', 'tree', 'pool', 'box', 'bump')}
            print('grail heap blocks/request (dev build, rt_alloc + rt_alloc_unzeroed calls):',
                  ' '.join(f'{m}={v:g}' for m, v in blocks.items()))
            expect(blocks == dict(owned=27, region=0, view=0, fixed=0, tree=382, pool=0, box=24, bump=0), f'blocks {blocks}')
            ir = {m: r[1][0] for m, r in g.items()}
            expect(ir['owned'] > ir['region'] > ir['view'] > ir['fixed'] and ir['keys'] > ir['tree'] > ir['pool'], f'order {ir}')
            selfc = g['tree'][1][1]
            drop = sum(v for k, v in selfc.items() if k.startswith('.D')) / ir['tree']
            alloc = sum(v for k, v in selfc.items() if k.startswith('rt_alloc')) / ir['tree']
            print(f'grail tree: drop glue {drop:.0%} of Ir, allocator entry {alloc:.0%}; '
                  f'lib/bump {ir["bump"] / 24:.0f} Ir per value vs global box {ir["box"] / 24:.0f}')
            expect(drop > 0.4 and ir['bump'] > ir['box'], 'tree drop share / bump cost')
            Path(tmp, 'lit.grl').write_text(LIT)
            build(tmp, 'lit.grl', 'lit')
            calls = callgrind(f'{tmp}/lit', 'x', tmp)[2]
            print(f'literal `s := "abc"; s.len()`: {calls.get("rt_lit", 0):g} rt_lit and '
                  f'{calls.get("rt_alloc_unzeroed", 0):g} heap block per evaluation')
            expect(calls.get('rt_lit') == 1 and calls.get('rt_alloc_unzeroed') == 1, f'literal copy {calls}')
        rivals = {}
        if shutil.which('rustc'):
            subprocess.run(['rustc', '-O', '--edition', '2024', '-o', f'{tmp}/rust', str(HERE / 'rival.rs')],
                           env=dict(os.environ, RUSTC_BOOTSTRAP='1'), check=True, capture_output=True)
            rivals['rust'] = table('rust', f'{tmp}/rust', ['owned', 'arena', 'view', 'fixed', 'tree', 'tree-arena'], tmp, n, grind)
        else:
            print('rust SKIP (no rustc)')
        if shutil.which('zig'):
            shutil.copy(HERE / 'rival.zig', tmp)
            subprocess.run(['zig', 'build-exe', '-OReleaseFast', '-mcpu=baseline', 'rival.zig', '--cache-dir', 'zc',
                            '--global-cache-dir', 'zg'], cwd=tmp, check=True, capture_output=True)
            rivals['zig'] = table('zig', f'{tmp}/rival', ['general', 'arena', 'budget', 'tree', 'tree-arena'], tmp, n, grind)
        else:
            print('zig SKIP (no zig)')
        if grind:
            ir = lambda lang, m: (g if lang == 'grail' else rivals[lang])[m][1][0]
            for lang, owned, arena in (('rust', 'owned', 'arena'), ('zig', 'general', 'arena')):
                if lang in rivals:
                    expect(ir(lang, arena) < ir(lang, owned) and ir(lang, 'tree-arena') < ir(lang, 'tree'), f'{lang} arena')
                    # The decision's falsifiers: an index pool must beat the same-code arena, and the
                    # global heap must stay within 1.5x of the rival's general allocator.
                    expect(ir('grail', 'pool') < ir(lang, 'tree-arena'), f'pool vs {lang} arena')
            if 'zig' in rivals:
                expect(ir('grail', 'owned') < 1.5 * ir('zig', 'general'), 'global heap vs zig general')
    print('FAIL' if FAILED else 'OK', f'{len(FAILED)} unexpected')
    return 1 if FAILED else 0


if __name__ == '__main__':
    sys.exit(main())
