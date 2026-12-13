"""0.6.0 check only (plus LLVM emission for valid atomics), and finite models."""
import hashlib
from itertools import permutations, product
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile


HOME = Path(os.getenv('GRAIL_HOME', '.')).resolve()
DEFAULT = HOME / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'
GRAIL = Path(os.getenv('GRAIL', str(DEFAULT))).resolve()


def require(ok, detail):
    if not ok:
        raise SystemExit(detail)


# Accepted by 0.6.0 although each breaks a guarantee (see README); never executed.
MIGRATE = """use host; handle H;
fn make() -> H { mut h: H; return h; }
fn use_it(h: H) -> u64 { return 1; }
fn work(n: u64, b: u64) -> u64 { h := make(); host::sleep_ms(1); return use_it(h); }
fn body<s>(sc: &s Scope<u64>, b: u64) -> u64 { return sc.spawn(1, work).join(); }
fn main() { println(task_scope(0, body)); }"""
FREED = """use thread;
fn main() {
    t := thread::spawn<u64>(thread::config(), |c: &thread::Ctx| -> u64 { mut x := 0; r := &x;
        return thread::scope(|s| -> u64 {
            h := s.spawn(|| -> u64 { return r.*; }); task_fail("oops"); return h.join(); }); }).expect("spawn");
    match t.try_join() { v: u64 => println(v), f: TaskFailure => println(f.kind) }
}"""
POISON = """use thread; use sync;
fn write(p: &mut u64[], n: u64) -> u64 { p[0] = n; return p[0]; }
fn fail(p: &mut u64[], n: u64) -> u64 {
    return thread::scope(|t| -> u64 {
        h := t.spawn(|| -> u64 { p[0] = 1; return p[0]; }); task_fail("oops"); return h.join(); });
}
fn run(n: u64, m: &Mutex<u64[]>) -> u64 { return m.lock_with(n, fail); }
fn body<s>(sc: &s Scope<(&Mutex<u64[]>)>, m: &Mutex<u64[]>) -> u64 {
    match sc.spawn(1, run).try_join() { v: u64 => println(v), f: TaskFailure => println(f.kind) }
    return sync::recover_with(m, 2, write);
}
fn main() { m := Mutex::new(u64[0]); println(task_scope(&m, body)); }"""
SLICE = """use thread; handle H: transferable;
fn main() { mut f: H; a := H[f]; s := &a[0..1];
    thread::scope(|t| -> u64 {
        h := t.spawn(|| -> u64 { if s[0] == s[0] { return 1; } return 0; });
        if s[0] == s[0] { println(1); } return h.join(); }); }"""
LOCAL = """use thread;
fn zero() -> u64 { return 0; }
fn vec() -> u64[] { return u64[1]; }
fn main() { a := thread::local(zero);
    thread::with_current<u64>(|c: &thread::Ctx| -> u64 { BODY }); }"""
KEY = LOCAL.replace('BODY', """b := thread::Local { key: a.key, make: vec };
    a.with(c, |x: &mut u64| -> u64 { return x.*; });
    return b.with(c, |y: &mut u64[]| -> u64 { return y.len(); });""")
NEST = LOCAL.replace('BODY', """b := a.same();
    return a.with(c, |x: &mut u64| -> u64 {
        b.with(c, |y: &mut u64| -> u64 { y.* = 2; return 0; }); x.* = 1; return x.*; });""")
ATOMIC = """fn audit(c: &Atomic<u64>) -> u64 {
    c.store(1); c.store_release(2); c.store_relaxed(3);
    c.fetch_add_acqrel(1); c.compare_exchange_release(3,4); c.compare_exchange_weak_acqrel(4,5);
    return c.load() ^ c.load_acquire() ^ c.load_relaxed();
}
fn main() { c := Atomic::new(0); println(audit(&c)); }"""


def cases():
    scope = """use thread; fn main() { mut v := u64[1]; r := &mut v;
    thread::scope(|t| -> u64 { h := t.spawn(|| -> u64 { r[0]=2; return 1; }); return h.join(); }); }"""
    decl = 'mut v := u64[1]; r := &mut v;'
    spawn = 'use thread; fn main() { v := u64[1]; r := v; h := thread::spawn<u64>(thread::config(), '
    task = """handle H; fn work(n: H, b: u64) -> u64 { return b; }
fn body<s>(sc: &s Scope<u64>, b: u64) -> u64 { mut v: H; return sc.spawn(v, work).join(); }
fn main() { println(task_scope(0, body)); }"""
    erased = ('use pool; fn run(f: FnMut<Owned>() -> u64) { pool::spawn<u64>(f); } '
              'fn main() { run(|| -> u64 1); }')
    split = 'use pool; fn main() { mut v := u64[1,2]; v.par_chunks_mut(1, |s: &mut [u64]| { s[0] = 1; }); }'
    rows = [
        ('scope', scope, ''),
        ('conflict', scope.replace('return h', 'r[0]=3; return h'), 'borrow conflicts'),
        ('local', scope.replace(decl, '').replace('h :=', decl + ' h :='), 'invariant lifetime'),
        ('slice.share', SLICE.replace('transferable', 'transferable, shareable'), ''),
        ('vector.ref', SLICE.replace('&a[0..1]', '&a'), 'not shareable'),
        ('!slice', SLICE, ''), ('!poison', POISON, ''), ('!freed', FREED, ''),
        ('!key', KEY, ''), ('!nest', NEST, ''),
        ('!ledger', scope.replace('return h', 't.records[0] = 0; return h'), ''),
        ('!record', 'use thread; fn main() { h := thread::ScopedThread { record: 1, tie: '
                    '(FnMut() -> u64)[] }; h.join(); }', ''),
        ('private', 'use thread; fn main() { h := thread::Thread<u64> { result: 1 }; h.join(); }',
         'private field'),
        ('detach', spawn + '|c: &thread::Ctx| -> u64 { r[0] }).expect("spawn"); h.detach(); }', ''),
        ('job', 'use pool; fn main() { v := u64[1]; r := v; h := pool::spawn<u64>(|| -> u64 r[0]); }', ''),
        ('affine', 'handle H; ' + spawn.replace('r := v', 'mut f: H') +
         '|c: &thread::Ctx| -> u64 { if f == f { return 1; } return 0; }).expect("spawn"); }', 'thread-affine'),
        ('erase', erased, 'does not say what it captured'),
        ('bound', erased.replace('<Owned>', '<Send, Owned>'), ''),
        ('split', split, ''),
        ('alias', split.replace('v.par', 'r := &v; v.par').replace('= 1;', '= r[0];'), 'borrow conflicts'),
        ('map', 'handle H: transferable; fn main() { mut h: H; parallel_map(u64[1], 0, |i: u64, n: u64| '
                '-> u64 { if h == h { return i; } return n; }); }', 'not shareable'),
        ('item', task, 'cannot transfer spawned item'),
        ('transfer', task.replace('handle H;', 'handle H: transferable;'), ''),
        ('result', task.replace('n: H, b: u64) -> u64 { return b;',
                                'n: u64, b: u64) -> H { mut h: H; return h;')
         .replace('mut v: H; return sc.spawn(v, work).join();', 'sc.spawn(1, work).join(); return b;'),
         'cannot transfer spawned result'),
        ('task.borrow', task.replace('n: H', 'n: &u64[]').replace('mut v: H;', 'v := u64[1];')
         .replace('(v,', '(&v,'), 'spawned value cannot borrow'),
        ('!migrate', MIGRATE, ''),
        ('mutex', 'handle H: transferable; fn share<T: Share>(x: T) {} '
                  'fn main() { mut h: H; share(Mutex::new(h)); }', ''),
        ('guard', 'fn get<a>(x: &a mut u64, n: u64) -> &a mut u64 { return x; } '
                  'fn main() { m := Mutex::new(0); r := m.lock_with(0, get); r.* = 1; }',
         'result cannot contain borrows')]
    yield from rows
    for name in ('detach', 'job'):
        yield name + '.borrow', dict((r[0], r[1]) for r in rows)[name].replace('r := v', 'r := &v'), \
            'captures a borrow'
    for op, bad in [('load', 'load_release'), ('store', 'store_acquire')]:
        yield bad, ATOMIC.replace('.' + op + '(', '.' + bad + '('), 'no method `' + bad + '`'


def compiler(root):
    env = {'GRAIL_JOBS': '2', **os.environ, 'GRAIL_HOME': str(HOME), 'GRAIL_CACHE_DIR': str(root/'cache')}

    def invoke(name, src, error='', flags=('check', '--no-cache', '--overflow=checked')):
        (root/name).mkdir()
        (root/name/'probe.grl').write_text(src + '\n')
        p = subprocess.run([str(GRAIL), *flags, 'probe.grl'],
                           cwd=root/name, env=env, text=True, capture_output=True, timeout=60)
        log = p.stdout + p.stderr
        errors = [s for s in log.splitlines() if s.startswith('error')]
        ok = (p.returncode == 1 and len(errors) == 1 and error in errors[0]) if error else (
            p.returncode == 0 and not errors)
        require(ok, f'{name}: expected {error or "success"}, exit {p.returncode}\n{log}\n{src}')

    rows = list(cases())
    [invoke(*row) for row in rows]
    bugs = [n[1:] for n, _, _ in rows if n.startswith('!')]
    print(f'Grail {len(rows)} checks; {sum(bool(e) for _, _, e in rows)} rejected; suspect accepts:', *bugs)
    invoke('ir', ATOMIC, flags=('--backend=llvm', '--overflow=checked', 'out.s'))
    ir = (root/'ir/out.s.ll').read_text().split('@"f_main_audit"(', 1)[1].split('\n}', 1)[0]
    pattern = r'(store|load) atomic|atomicrmw add|cmpxchg( weak)?'
    actual = [(op[0], re.findall(r'seq_cst|monotonic|acq_rel|release|acquire', line))
              for line in ir.splitlines() for op in [re.search(pattern, line)] if op]
    want = ('store atomic:seq_cst store atomic:release store atomic:monotonic atomicrmw add:acq_rel '
            'cmpxchg:release,monotonic cmpxchg weak:acq_rel,acquire load atomic:seq_cst '
            'load atomic:acquire load atomic:monotonic')
    require(' '.join(f'{op}:{",".join(o)}' for op, o in actual) == want, actual)
    print('LLVM: 9/9 atomic operations and orders, including both CAS failure orders')
    if not shutil.which('ld.lld'):
        return print('SKIP run: ld.lld not on PATH')
    invoke('wrap', 'fn main() { c := Atomic::new(255.u8()); old := c.fetch_add(1.u8()); '
           'println("{} {}", old, c.load()); }', flags=('build', '--overflow=checked', '-o', 'wrap'))
    out = subprocess.run([str(root/'wrap/wrap')], capture_output=True, text=True, timeout=30).stdout
    require(out == '255 0\n', out)
    print('Run: Atomic<u8> 255 fetch_add 1 under --overflow=checked prints 255 0 (silent wrap)')


def transfer_model():
    leaves = [('data', ()), ('file', ()), ('pin', ()), ('atomic', ())]
    types = list(leaves)
    for _ in range(2):
        types = leaves + [(k, (c,)) for k in ('data', 'rc', 'arc', 'mutex') for c in types]
    send = lambda t: t[0] != 'pin' if not t[1] else (
        t[0] != 'rc' and (share(t[1][0]) if t[0] == 'arc' else send(t[1][0])))
    share = lambda t: {'atomic': 1, 'data': 1}.get(t[0], 0) if not t[1] else (
        send(t[1][0]) if t[0] == 'mutex' else t[0] != 'rc' and share(t[1][0]))
    val = lambda t: t[0] in ('data', 'arc') and all(val(c) for c in t[1])
    nodes = lambda t: [t] + [n for c in t[1] for n in nodes(c)]

    def racy(t, alias, both):
        kind, kids = t
        if kind == 'pin' or kind == 'file' and both:
            return True
        aliased = kind in ('rc', 'arc') and next(alias)
        if kind == 'rc' and (both or aliased):
            return True
        inner = False if kind == 'mutex' else both or aliased
        return any(racy(c, alias, inner) for c in kids)

    aliased_nodes = lambda t, flags: [n for n, f in zip(
        [n for n in nodes(t) if n[0] in ('rc', 'arc')], flags) if f]
    rules = {
        'Grail 0.6': lambda t, m, a: (share if m == 'share' else send)(t),
        'Rust/Grail fix': lambda t, m, a: (share if m in ('share', 'slice') else send)(t),
        'Swift 6': lambda t, m, a: share(t) and send(t) if m in ('share', 'slice') else m == 'move'
            and all(n[0] != 'pin' for n in nodes(t)) and all(share(n) for n in aliased_nodes(t, a)),
        'Pony': lambda t, m, a: val(t) if m in ('share', 'slice') else m == 'move' and all(
            n[0] not in ('pin', 'mutex', 'atomic') for n in nodes(t)) and all(
            val(n) for n in aliased_nodes(t, a))}
    table = {}
    for t in types:
        shared = sum(n[0] in ('rc', 'arc') for n in nodes(t))
        for flags, mode in product(product((0, 1), repeat=shared), ('move', 'excl', 'share', 'slice')):
            truth = racy(t, iter(flags), mode in ('share', 'slice'))
            for design, rule in rules.items():
                row = table.setdefault((design, mode), [0, 0, 0])
                ok = bool(rule(t, mode, flags))
                row[0] += ok and truth
                row[1] += ok and not truth
                row[2] += not truth
    for design in rules:
        row = [table[design, m] for m in ('move', 'excl', 'share', 'slice')]
        print(f'  {design:14}', '  '.join(f'{m} {u}!/{a}/{s}' for m, (u, a, s) in zip(
            ('move', 'excl', 'share', 'slice'), row)))
        unsound = [u for u, _, _ in row]
        require(unsound == ([0, 0, 0, 3] if design == 'Grail 0.6' else [0] * 4), (design, row))


def explore(programs, step, start):  # every final or stuck state of all interleavings
    seen, stack, ends = set(), [start], set()
    while stack:
        state = stack.pop()
        nxt = [s for i in range(len(programs)) for s in step(programs, state, i) if s not in seen]
        seen |= set(nxt)
        ends |= set() if any(step(programs, state, i) for i in range(len(programs))) else {state}
        stack += nxt
    return ends


def lock_step(programs, state, i):
    (pcs, held), (op, lock) = state, (programs[i] + [('end', 0)])[state[0][i]]
    if op == 'end' or op == 'acq' and held[lock] is not None:
        return []
    held = held[:lock] + ((i if op == 'acq' else None),) + held[lock + 1:]
    return [(pcs[:i] + (pcs[i] + 1,) + pcs[i + 1:], held)]


def lock_model():
    shapes = [(x, y) if x != y else (x,) for x in (0, 1) for y in (0, 1)]
    code = lambda locks: [('acq', l) for l in locks] + [('rel', l) for l in reversed(locks)]
    rows = {d: sum(any(e[0] != (len(p[0]), len(p[1])) for e in explore(p, lock_step, ((0, 0), (None, None))))
                   for p in ([code(sorted(s) if d[0] == 'l' else s) for s in pair]
                             for pair in product(shapes, repeat=2)))
            for d in ('Grail 0.6/Rust', 'leaf+lock_all')}
    print(f'  deadlocking accepted pairs of 16: {rows}')
    require(rows == {'Grail 0.6/Rust': 2, 'leaf+lock_all': 0}, rows)

    def bank(programs, state, i):  # withdraw 60 from 100 twice; 'park' releases the lock
        pcs, bal, held, got, ok = state
        op = programs[i][pcs[i]] if pcs[i] < len(programs[i]) else 'done'
        pc, good = pcs[:i] + (pcs[i] + 1,) + pcs[i + 1:], got[i] >= 60
        return {'done': [], 'lock': [] if held is not None else [(pc, bal, i, got, ok)],
                'unlock': [(pc, bal, None, got, ok)], 'park': [(pc, bal, None, got, ok)],
                'read': [(pc, bal, held, got[:i] + (bal,) + got[i + 1:], ok)],
                'write': [(pc, bal - 60 * good, held, got, ok + good)]}[op]
    for design, body in (('Swift actor (reentrant)', ['read', 'park', 'lock', 'write']),
                         ('lock_with no_block/Pony', ['read', 'write'])):
        prog = ['lock'] + body + ['unlock']
        ends = {(e[1], e[4]) for e in explore([prog, prog], bank, ((0, 0), 100, None, (0, 0), 0))}
        print(f'  {design}: final (balance, withdrawals) {sorted(ends)}')
        require((min(ends)[0] < 0) == ('Swift' in design), ends)


def determinism_model():
    xs = [1e16, 1.0, -1e16, 1.0, 3.0, 1e-3, 2.5, -7.0]
    leaves = [xs[i] + xs[i + 1] for i in range(0, len(xs), 2)]
    orders = list(permutations(range(len(leaves))))
    fixed = {((leaves[0] + leaves[1]) + leaves[2]) + leaves[3] for _ in orders}
    stolen = {((leaves[a] + leaves[b]) + leaves[c]) + leaves[d] for a, b, c, d in orders}
    print(f'  float reduce over 4 pieces: index-order merge {len(fixed)} result, completion order {len(stolen)}')
    require(len(fixed) == 1 < len(stolen), (fixed, stolen))


RUST = {
    'slice': ('use std::cell::Cell; fn main() { let v = vec![Cell::new(1u8)]; let s = &v[..];'
              ' std::thread::scope(|t| { t.spawn(|| s[0].set(2)); s[0].set(3); }); }',
              'cannot be shared between threads safely'),
    'park': ('use std::{future::Future, rc::Rc}; async fn park() {} fn need<F: Future + Send>(_: F) {}'
             ' fn main() { need(async { let h = Rc::new(1); park().await; drop(h); }); }',
             'cannot be sent between threads safely'),
    'local': ('thread_local!(static X: u64 = 0); fn main() { X.with(|a| X.with(|b| { *b = 1; })); }',
              'cannot assign to `*b`'),
    'drain': ('use std::{panic, sync::Mutex, thread, time::Duration}; fn main() {'
              ' panic::set_hook(Box::new(|_| {})); let m = Mutex::new(0u64);'
              ' let _ = panic::catch_unwind(panic::AssertUnwindSafe(|| { let mut g = m.lock().unwrap();'
              ' let p = &mut *g; thread::scope(|t| { t.spawn(|| { thread::sleep(Duration::from_millis(50));'
              ' *p = 1; }); panic!(); }); }));'
              ' println!("{}", m.lock().unwrap_or_else(|e| e.into_inner())); }', '1'),
}


def rust(root):
    try:
        version = subprocess.run(['rustc', '--version'], capture_output=True, text=True).stdout.strip()
    except OSError:
        return print('SKIP rustc: not on PATH')
    for name, (src, want) in RUST.items():
        (root/f'{name}.rs').write_text(src + '\n')
        flags = ['-o', str(root/name)] if name == 'drain' else ['--emit=metadata', '--crate-type=bin']
        p = subprocess.run(['rustc', '--edition=2021', *flags, f'{name}.rs'], cwd=root,
                           capture_output=True, text=True, timeout=120)
        if name == 'drain':
            p = subprocess.run([str(root/name)], capture_output=True, text=True, timeout=30)
        require(p.stdout.strip() == want if name == 'drain' else want in p.stderr, (name, p.stderr))
    print(f'Rust ({version.split()[1]}): rejects &[Cell] to scope, Rc across .await, &mut thread-local;'
          ' scope joins child before poison (prints 1)')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as scratch:
        require(GRAIL.is_file(), f'no compiler at {GRAIL}')
        print('compiler sha256', hashlib.sha256(GRAIL.read_bytes()).hexdigest()[:12])
        compiler(Path(scratch))
        rust(Path(scratch))
        print('Model: transfer (unsound accepts!/safe accepts/safe programs)')
        transfer_model()
        print('Model: locks, atomicity, determinism')
        [model() for model in (lock_model, determinism_model)]
