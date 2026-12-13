#!/usr/bin/env python3
"""Destruction and resources (foundations44/drop). Only programs that should be accepted are run; the rest are
`grail check` only. Each probe gets a private GRAIL_CACHE_DIR (the shared store can lose an error descriptor: D5).
Exit 1 when any recorded 0.6.0 observation changes, so a fix shows up as a deliberate edit here."""
import os
import re
import resource
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
GRAIL = os.environ.get('GRAIL') or str(ROOT / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler')
ENV = dict(os.environ, GRAIL_HOME=os.environ.get('GRAIL_HOME', str(ROOT)), GRAIL_JOBS=os.environ.get('GRAIL_JOBS', '2'))
BAD = []
STACK8 = lambda: resource.setrlimit(resource.RLIMIT_STACK, (8 << 20, 8 << 20))  # D3 must not depend on ulimit -s


def expect(label, got, want):
    if got != want:
        BAD.append(label)
        print(f'UNEXPECTED {label}: got {got!r}, recorded {want!r}')


def grail(src, mode='check', cache=None):
    """(exit, stdout words or first error code, log) for one module; never runs a check-only probe."""
    with tempfile.TemporaryDirectory() as tmp:
        Path(tmp, 'a.grl').write_text(src + '\n')
        env = dict(ENV, GRAIL_CACHE_DIR=cache or str(Path(tmp, 'store')))
        p = subprocess.run([GRAIL, mode, '--module-root', '.', 'a.grl'], cwd=tmp, env=env, text=True, capture_output=True, timeout=120, preexec_fn=STACK8)
    log = p.stdout + p.stderr
    if mode == 'check':
        m = re.search(r'error(?:\[(E\d+)\])?:', log)
        return 'ok' if p.returncode == 0 else (m and m.group(1)) or 'error'
    return p.returncode, ' '.join(p.stdout.split()), log


G = """struct G { n:u64 }
impl Drop for G { fn drop(&mut self) { println(self.n); } }
fn g(n:u64)->G { G{n:n} }
struct P { a:G, b:G }
fn two(a:G, b:G) { println(0); }
error Bad { No }
fn may(f:bool)->!u64 { if f { return Bad::No; } return 1; }
fn gm(f:bool)->!G { n:=may(f)?; return g(n+10); }
"""
ORDER = {  # name: (main body, stdout); the first nine also run in rival.rs
    'scope': ('a:=g(1); b:=g(3);', '3 1'),
    'fields': ('p:=P{b:g(2), a:g(1)}; println(0);', '0 1 2'),
    'params': ('two(g(1), g(2));', '0 2 1'),
    'temps': ('println(g(1).n + g(2).n); println(0);', '3 2 1 0'),
    'if-temp': ('if g(1).n == 1 { println(0); } println(9);', '1 0 9'),
    'match-temp': ('match g(1).n { 1 => println(0), _ => println(8) } println(9);', '0 1 9'),
    'vector': ('v:=[g(1),g(2)]; println(0);', '0 1 2'),
    'overwrite': ('mut a:=g(1); a = { println(5); g(2) }; println(0);', '5 1 0 2'),
    'partial': ('p:=P{a:g(1),b:g(2)}; a:=p.a; println(0);', '0 1 2'),
    'ref-temp': ('r:=&g(1); println(r.n); println(0);', '1 0 1'),
    'defer': ('a:=g(1); defer println(2); b:=g(3); defer println(4);', '4 3 2 1'),
    'return': ('a:=g(1); { b:=g(2); defer println(3); c:=g(4); return; }', '4 3 2 1'),
    'loop': ('vs:=[g(1),g(2),g(3)]; for v in vs { x:=g(v.n+10); defer println(v.n+20); '
             'if v.n == 1 { continue; } break; } println(0);', '21 11 1 22 12 2 3 0'),
}
FALLIBLE = {  # `?` in the middle of construction: the finished part drops exactly once
    'literal': ('fn f(e:bool)->!u64 { p:=P{a:g(1), b:gm(e)?}; return 7; }', '1 0 1 11 7'),
    'arguments': ('fn f(e:bool)->!u64 { two(g(1), gm(e)?); return 7; }', '1 0 0 11 1 7'),
    'vector': ('fn f(e:bool)->!u64 { v:G[]=[g(1), gm(e)?, g(3)]; return 7; }', '1 0 1 11 3 7'),
    'errdefer': ('fn f(e:bool)->!u64 { a:=g(1); errdefer println(5); defer println(6); b:=g(2); '
                 'n:=may(e)?; c:=g(3); return n; }', '2 6 5 1 0 3 2 6 1 1'),
}
TRAPS = {  # (program, exit, stdout, stderr fragment): a trap runs no drop, defer or errdefer
    'mid-scope': (G + 'fn main(){ a:=g(1); defer println(7); println(0); assert(false); }', 134, '0', 'assertion failed'),
    'inside-drop': ("""struct B { n:u64 }
impl Drop for B { fn drop(&mut self) { println(self.n); assert(self.n != 2); } }
fn main(){ v:=[B{n:1}, B{n:2}, B{n:3}]; println(0); }""", 134, '0 1 2', 'assertion failed'),
    'poisoned-mutex': ("""use sync;\nuse rc;
fn bump(t:&mut u64, k:u64)->u64 { t.* += k; assert(k != 7); t.* }
fn work(m:rc::Arc<Mutex<u64>>, k:u64)->u64 { m.get().lock_with(k, bump) }
fn body<s>(sc:&s Scope<u64>, k:u64)->u64 { m:=rc::Arc::new(Mutex::new(0)); t:=sc.spawn(m.clone(), work);
  match t.try_join() { v:u64 => println(v), f:TaskFailure => println(100) }
  println(sync::is_poisoned(m.get())); sync::try_lock_with(m.get(), 1, bump); 0 }
fn main(){ println(task_scope(7, body)); }""", 134, '100 true', 'mutex poisoned'),
}
WATCH = """struct Watch<a> { s:&a [u8] }
impl<a> Drop for Watch<a> { fn drop(&mut self) { println(self.s[0]); } }
struct Outer<a> { w:Watch<a> }
struct Plain<a> { s:&a [u8] }
enum Hold<a> { One(Watch<a>), Zero }
fn keep<T>(x:T)->T { x }
use rc;
fn main(){ mut v:=u8[]; v.push(42); mut u:=u8[]; u.push(1); BODY }"""
D1 = {  # implicit Drop of a borrower: (body, seen on 0.6.0, sound); Rust's verdict in rival rows
    'drop owner': ('w:=Watch{s:&v}; v.drop();', 'ok', 'reject'),
    'move owner': ('w:=Watch{s:&v}; x:=v;', 'ok', 'reject'),
    'reassign owner': ('w:=Watch{s:&v}; v=u8[];', 'ok', 'reject'),
    'grow owner': ('w:=Watch{s:&v}; v.push(1);', 'ok', 'reject'),
    'nested field': ('o:=Outer{w:Watch{s:&v}}; v.drop();', 'ok', 'reject'),
    'vector element': ('ws:=[Watch{s:&v}]; v.drop();', 'ok', 'reject'),
    'optional': ('o:=Some(Watch{s:&v}); v.drop();', 'ok', 'reject'),
    'enum payload': ('e:=Hold::One(Watch{s:&v}); v.drop();', 'ok', 'reject'),
    'Rc': ('r:=rc::Rc::new(Watch{s:&v}); v.drop();', 'ok', 'reject'),
    'generic': ('w:=keep(Watch{s:&v}); v.drop();', 'ok', 'reject'),
    'loop': ('for i in 2 { w:=Watch{s:&v}; if i == 1 { v.push(9); } }', 'ok', 'reject'),
    'ctl: explicit drop': ('w:=Watch{s:&v}; v.drop(); w.drop();', 'E0016', 'reject'),
    'ctl: assignment': ('mut w:=Watch{s:&v}; v.drop(); w=Watch{s:&u};', 'E0016', 'reject'),
    'ctl: no Drop': ('p:=Plain{s:&v}; v.drop();', 'ok', 'ok'),
    'ctl: right order': ('w:=Watch{s:&v}; w.drop(); v.drop();', 'ok', 'ok'),
}
OUTCOME = """error Bad { No }
fn may(f:bool)->!u64 { if f { return Bad::No; } return 1; }
fn work(n:u64, base:u64)->u64 { n + base }
fn sink<T>(x:T) { }
struct Box1<T> { v:T }
fn body<s>(sc:&s Scope<u64>, base:u64)->!u64 { t:=sc.spawn(5, work); BODY return 0; }
fn main(){ println(task_scope(1, body) ?? 0); }"""
D2 = {  # must-handle task outcome: (body, seen, sound). Model rows share these names.
    'discard': ('t.try_join();', 'error', 'reject'),
    'unused': ('o:=t.try_join();', 'error', 'reject'),
    'generic': ('sink(t.try_join());', 'ok', 'reject'),
    'record': ('b:=Box1{v:t.try_join()};', 'ok', 'reject'),
    'vector': ('v:=[t.try_join()];', 'ok', 'reject'),
    'optional': ('o:=Some(t.try_join());', 'ok', 'reject'),
    'overwrite': ('mut o:=t.try_join(); u:=sc.spawn(6, work); o=u.try_join(); o.ignore_failure();', 'error', 'reject'),
    'handled': ('t.try_join().ignore_failure();', 'ok', 'ok'),
    'early return': ('o:=t.try_join(); if base == 1 { return 0; } o.ignore_failure();', 'error', 'reject'),
    'error exit': ('o:=t.try_join(); n:=may(base == 1)?; o.ignore_failure();', 'error', 'reject'),
    'errdefer': ('o:=t.try_join(); errdefer o.ignore_failure(); n:=may(base == 1)?; o.ignore_failure();', 'ok', 'ok'),
    'defer': ('o:=t.try_join(); defer o.ignore_failure(); n:=may(base == 1)?;', 'ok', 'ok'),
}
DEEP = """struct Cell { v:u64, next: List }
enum List { Nil, Cons(Cell) }
fn build(n:u64)->List { mut l:List = .Nil; for i in n { l = .Cons(Cell{v:i, next:l}); } l }
fn main(){ l:=build(N); println(1); }"""
CYCLE = """use rc;
struct Node { next: rc::Arc<Mutex<Node>>?, id:u64 }
fn link(n:&mut Node, other: rc::Arc<Mutex<Node>>)->u64 { n.next = Some(other); 0 }
fn main(){ a:=rc::Arc::new(Mutex::new(Node{next:None, id:1})); b:=a.clone(); a.get().lock_with(b, link); println(0); }"""
FD = """use fs;
fn once(close:bool)->u64 { mut f:=fs::open("a.grl").expect("open"); n:=f.fd; if close { f.close().expect("close"); } n }
fn main(){ for i in 3 { println(once(false)); } for i in 3 { println(once(true)); } }"""
CACHE = """error Bad { No }
fn may(f:bool)->!u64 { if f { return Bad::No; } return 1; }
fn main(){ MAIN println(may(false) ?? 0); }"""


def grail_rows():
    seen = {}
    for name, (body, want) in ORDER.items():
        seen[name] = grail(G + f'fn main(){{ {body} }}', 'run')[1]
        expect(f'order {name}', seen[name], want)
    for name, (fn, want) in FALLIBLE.items():
        expect(f'fallible {name}', grail(G + fn + '\nfn main(){ println(f(true) ?? 0); println(f(false) ?? 0); }', 'run')[1], want)
    print(f'order: {len(ORDER)} drop-order and {len(FALLIBLE)} mid-construction `?` programs as recorded '
          '(locals reverse, fields declared order, params reverse, match scrutinee outlives arms, `if` condition does not)')
    for name, (src, code, out, err) in TRAPS.items():
        c, o, log = grail(src, 'run')
        expect(f'trap {name}', (c, o, err in log), (code, out, True))
    print('traps: no drop/defer after a trap; a trap in drop stops the vector; a failed lock holder poisons the mutex (book says "never unlocked")')
    rows = [(n, grail(WATCH.replace('BODY', b)), s, w) for n, (b, s, w) in D1.items()]
    for n, got, s, _ in rows:
        expect(f'D1 {n}', got, s)
    unsound = [n for n, got, s, w in rows if got == 'ok' and w == 'reject']
    print(f'D1 implicit Drop is not a use of its loans: {len(unsound)} unsound programs accepted ({", ".join(unsound)}); explicit drop and assignment rejected')
    for n, (b, s, _) in D2.items():
        expect(f'D2 {n}', grail(OUTCOME.replace('BODY', b)), s)
    print('D2 must-handle outcome: caught discard, unused, overwrite and both exits; missed generic, record, vector, optional')
    deep = [grail(DEEP.replace('(N)', f'({n})'), 'run') for n in (1000, 1_000_000)]
    expect('D3 deep list', [(c, 'stack overflow' in log) for c, o, log in deep], [(0, False), (134, True)])
    print('D3 dropping a 1,000,000-node list overflows an 8 MiB stack (1,000 nodes is fine)')
    c, o, log = grail(CYCLE, 'run')
    expect('D4 cycle', (c, o, 'runtime abort' in log, 'leak' in log or 'live' in log), (134, '0', True, False))
    c, o, log = grail(FD, 'run')
    fds = [int(x) for x in o.split()]
    expect('fd leak', (c, [b - a for a, b in zip(fds, fds[1:], strict=False)]), (0, [1, 1, 1, 0, 0]))
    print('D4 a leaked Arc cycle exits 134 "runtime abort" without naming the leak; an unclosed fs::File leaks its descriptor silently')
    with tempfile.TemporaryDirectory() as store:
        got = [grail(CACHE.replace('MAIN', m), 'run', store) for m in ('', 'println(0);')]
    expect('D5 cache', [(c, 'undefined symbol' in log) for c, o, log in got], [(0, False), (1, True)])
    print('D5 build store: a second program reusing `may` fails to link (undefined .E error descriptor)')
    return seen


def tool(name):  # optional rivals: a missing tool prints SKIP and changes nothing else
    return bool(shutil.which(name)) or print(f'SKIP {name}: not installed')


def rivals(seen):
    if tool('rustc') and tool('size'):
        with tempfile.TemporaryDirectory() as t:
            for panic in ('unwind', 'abort'):
                subprocess.run(['rustc', '-O', '-A', 'warnings', '-C', f'panic={panic}', '-o', f'{t}/{panic}', HERE / 'rival.rs'], check=True)
            run = lambda b, c: subprocess.run([f'{t}/{b}', c], capture_output=True, text=True)
            same = [c for c in list(ORDER)[:9] if run('unwind', c).stdout.strip() == seen[c]]
            expect('rust order', len(same), 9)
            u, a, d = run('unwind', 'unwind'), run('abort', 'unwind'), run('abort', 'deep')
            expect('rust traps', (u.stdout.strip(), a.returncode, d.returncode, 'overflow' in d.stderr), ('0 1 7', -6, -6, True))
            print('rust: same order on 9/9; unwind runs drops before catch, abort runs none; deep Box list also overflows')
            watch = 'struct Watch<\'a>(&\'a Vec<u8>);\nimpl Drop for Watch<\'_> { fn drop(&mut self) { println!("{}", self.0[0]); } }\nfn main() { let mut v = vec![42u8]; BODY }'
            must = '#[must_use] struct Out(u64);\nfn make() -> Out { Out(1) }\nfn sink<T>(_x: T) {}\nstruct Box1<T>(T);\nfn main() { BODY }'

            def rcheck(src):  # rustc check only: none of these is built or run
                Path(t, 'p.rs').write_text(src)
                p = subprocess.run(['rustc', '--edition=2024', '--emit=metadata', '-A', 'dead_code', '-A', 'unused_variables', '-o', f'{t}/p.rmeta', f'{t}/p.rs'], capture_output=True, text=True)
                return (re.findall(r'error\[(E\d+)\]', p.stderr) or ['ok'])[0] + ('+warn' if 'must be used' in p.stderr else '')
            dropck = [rcheck(watch.replace('BODY', b)) for b in ('let w = Watch(&v); drop(v);', 'let w = Watch(&v); let x = v;', 'let w = Watch(&v); v = vec![];', 'let w = Watch(&v); v.push(1);', 'let w = [Watch(&v)]; drop(v);', 'let w = Some(Watch(&v)); drop(v);')]
            expect('rust dropck', dropck, ['E0505', 'E0505', 'E0506', 'E0502', 'E0505', 'E0505'])
            lint = [rcheck(must.replace('BODY', b)) for b in ('make();', 'let o = make();', 'sink(make());', 'let b = Box1(make());', 'let v = vec![make()];', 'let o = Some(make());', 'let mut o = make(); o = make();')]
            expect('rust must_use', lint, ['ok+warn'] + ['ok'] * 6)
            print('rust: dropck rejects the 6 D1 analogues; #[must_use] warns on 1 of the 7 D2 analogues (bare statement)')
            gen = ''.join(f'#[inline(never)] pub fn f{i}(x: u64) -> u64 {{ let a = G(x ^ {i}); let b = G(step(x.wrapping_mul({i + 3}))); '
                          f'let c = G(step(b.0 ^ {i * 7})); let d = G(step(c.0.wrapping_add({i}))); step(a.0.wrapping_add(d.0)) }}\n' for i in range(300))
            Path(t, 'gen.rs').write_text('pub struct G(pub u64);\npub static mut SINK: u64 = 0;\nimpl Drop for G { #[inline(never)] fn drop(&mut self) { unsafe { SINK = SINK.wrapping_add(self.0); } } }\n'
                                         '#[inline(never)] pub fn step(x: u64) -> u64 { if x == 7777777 { panic!("trap") } x.wrapping_add(1) }\n' + gen)
            size = {}
            for panic in ('unwind', 'abort'):
                subprocess.run(['rustc', '--crate-type=lib', '-O', '--emit=obj', '-C', f'panic={panic}', '-C', 'codegen-units=1', '-o', f'{t}/{panic}.o', f'{t}/gen.rs'], check=True)
                sec = re.findall(r'^(\.\S+)\s+(\d+)', subprocess.run(['size', '-A', f'{t}/{panic}.o'], capture_output=True, text=True).stdout, re.M)
                size[panic] = (sum(int(n) for s, n in sec if s.startswith('.text')), sum(int(n) for s, n in sec if 'eh_frame' in s or 'except' in s))
            print(f'rust: 300 drop-heavy fns, .text/.eh bytes unwind {size["unwind"]} vs abort {size["abort"]} (x{size["unwind"][0] / size["abort"][0]:.2f} text)')
            expect('unwind costs text', size['unwind'][0] > 1.3 * size['abort'][0], True)
    if tool('g++'):
        with tempfile.TemporaryDirectory() as t:
            subprocess.run(['g++', '-std=c++20', '-O1', '-o', f'{t}/c', HERE / 'rival.cpp'], check=True)
            got = {c: subprocess.run([f'{t}/c', c], capture_output=True, text=True).stdout.strip() for c in ('fields', 'params', 'temps', 'array', 'vector', 'unwind')}
            expect('c++', got, {'fields': '0 2 1', 'params': '0 1 2', 'temps': '3 2 1 0', 'array': '0 2 1', 'vector': '0 1 2', 'unwind': '0 1 7'})
            print('c++: members and arrays reverse (Grail/Rust: declared order); g++ destroys args 1 then 2 (Grail/Rust: 2 then 1)')
    if tool('zig'):
        with tempfile.TemporaryDirectory() as t:
            subprocess.run(['zig', 'build-exe', '-O', 'Debug', '--cache-dir', f'{t}/c', f'-femit-bin={t}/z', HERE / 'rival.zig'], check=True, cwd=t, capture_output=True)
            got = [subprocess.run([f'{t}/z', c], capture_output=True, text=True) for c in ('errdefer', 'forget')]
            expect('zig', [(p.returncode, p.stderr.strip().splitlines()[-1]) for p in got], [(0, '1 2 3 1 2 3 20 10 leak=false'), (0, 'leak=true')])
            print('zig: defer before errdefer, last first (as Grail); a forgotten free compiles and is reported only at run time')
    if tool('swiftc'):
        print('swiftc: found but not probed; the README argues Swift from its documented semantics')


# ---- obligation model: which discipline notices a must-consume value that is never consumed? ----
# Steps: new o | use x (consume, with what it holds) | discard (unbound result) | wrap b kind o |
# gen o bound (bound 'drop' body drops T, 'keep' returns T but declares droppable T, 'consume'
# admits must-consume T) | set o (overwrite) | try [names consumed on that error exit] | ret | trap |
# defer o | errdefer o. 'try' and 'ret' may leave; a trap aborts and is exempt everywhere.
S = lambda text: [tuple(s.split()) for s in text.split(';')]
MODEL = {  # name: steps; names shared with D2 are calibrated against `grail check`
    'discard': S('discard'), 'unused': S('new o'), 'generic': S('new o;gen o drop'),
    'record': S('new o;wrap b rec o'), 'vector': S('new o;wrap b vec o'), 'optional': S('new o;wrap b opt o'),
    'overwrite': S('new o;set o;use o'), 'handled': S('new o;use o'), 'early return': S('new o;ret;use o'),
    'error exit': S('new o;try;use o'), 'errdefer': S('new o;errdefer o;try;use o'), 'defer': S('new o;defer o;try'),
    'trap': S('new o;trap;use o'), 'wrapped then used': S('new o;wrap b vec o;use b'),
    'bounded generic': S('new o;gen o consume;use o'), 'unbounded identity': S('new o;gen o keep;use o'),
    'Rc then used': S('new o;wrap b rc o;use b'),
}


def losses(steps):
    """How obligations are lost on the paths that do not trap: discard, set, gen, bare or wrapped."""
    lost = set()
    for stop in [i for i, s in enumerate(steps) if s[0] in ('try', 'ret')] + [len(steps)]:
        live, holds, defers = {}, {}, []
        for op, *a in steps[:stop]:  # the path that leaves at `stop` (or falls off the end)
            if op == 'new':
                live[a[0]] = 'bare'
            elif op == 'use':
                live.pop(a[0], None)
                live.pop(holds.get(a[0]), None)
            elif op == 'wrap':
                holds[a[0]], live[a[2]] = a[2], 'wrapped'
            elif op in ('defer', 'errdefer'):
                defers.append((op, a[0]))
            elif op in ('discard', 'set') or (op == 'gen' and a[1] == 'drop'):
                lost.add(op)
                live.pop(a[0] if op == 'gen' else None, None)
        err = stop < len(steps) and steps[stop][0] == 'try'
        done = {o for k, o in defers if k == 'defer' or err} | set(steps[stop][1:] if err else ())
        lost |= {kind for o, kind in live.items() if o not in done}
    return sorted(lost)


def verdicts(steps):
    kinds = set(losses(steps))
    shared = any(s[:3] == ('wrap', 'b', 'rc') for s in steps)  # Rc<T> needs droppable T
    unbound = any(s[0] == 'gen' and s[2] != 'consume' for s in steps)
    return {'rust #[must_use]': 'discard' in kinds,
            'grail 0.6.0': bool(kinds & {'discard', 'bare', 'set'}),
            'austral': bool(kinds) or shared or unbound or any(s[0] in ('defer', 'errdefer') for s in steps),
            'proposed': bool(kinds) or shared or unbound}


def model_rows():
    rows = {n: (verdicts(s), not losses(s)) for n, s in MODEL.items()}
    for n, (_, seen, sound) in D2.items():
        expect(f'model calibration {n}', rows[n][0]['grail 0.6.0'], seen == 'error')
        expect(f'model truth {n}', rows[n][1], sound == 'ok')
    want = {'rust #[must_use]': (8, 0), 'grail 0.6.0': (4, 0), 'austral': (0, 4), 'proposed': (0, 2)}
    got = {w: ([n for n, (v, ok) in rows.items() if not v[w] and not ok], [n for n, (v, ok) in rows.items() if v[w] and ok]) for w in want}
    expect('model columns', {w: (len(m), len(x)) for w, (m, x) in got.items()}, want)
    print(f'model: {len(MODEL)} programs, {sum(not ok for v, ok in rows.values())} lose an obligation; grail 0.6.0 column matches grail check on {len(D2)}/{len(D2)}')
    for w, (missed, extra) in got.items():
        print(f'  {w:16} misses {len(missed)}, rejects valid {len(extra)} {", ".join(extra)}')
    k, m = 3, 4  # k resources acquired up front, m fallible steps, then each is committed
    tries = [f'try {" ".join(f"r{j}" for j in range(k))}'] * m
    austral = S(';'.join([f'new r{j}' for j in range(k)] + tries + [f'use r{j}' for j in range(k)]))
    proposed = S(';'.join([f'new r{j};errdefer r{j}' for j in range(k)] + ['try'] * m + [f'use r{j}' for j in range(k)]))
    cost = lambda steps: sum(len(s) - 1 if s[0] == 'try' else s[0] in ('use', 'errdefer') for s in steps)
    expect('model burden', (losses(austral), losses(proposed), cost(austral), cost(proposed)), ([], [], k * m + k, 2 * k))
    print(f'model: {k} resources x {m} fallible steps need {cost(austral)} cleanup mentions without defer (austral), {cost(proposed)} with errdefer (proposed)')


if __name__ == '__main__':
    rivals(grail_rows())
    model_rows()
    print('holds' if not BAD else f'{len(BAD)} unexpected: {", ".join(BAD)}')
    sys.exit(1 if BAD else 0)
