"""Grail 0.6 closure contracts and costs. From the repository root, stdlib only."""
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from statistics import median
from time import perf_counter

ROOT = Path.cwd()
DEFAULT = 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'
GRAIL = Path(os.environ.get('GRAIL', DEFAULT)).resolve()
os.environ['GRAIL_HOME'] = str(Path(os.environ.get('GRAIL_HOME', ROOT)).resolve())
os.environ.setdefault('GRAIL_JOBS', '2')


def require(ok, detail):
    if not ok:
        raise SystemExit(detail)


def cmd(*args, error='', cwd=None):
    p = subprocess.run(args, cwd=cwd, check=False, capture_output=True, text=True, timeout=90)
    msg = p.stderr + p.stdout
    ok = p.returncode > 0 and error in msg if error else p.returncode == 0
    require(ok, f'{args} expected {error or "success"}: {p.returncode}\n{msg[-1800:]}')
    return p.stdout


def probe():
    # Only valid controls go in the executable. All other inputs are check-only.
    copy = 'mut n:=1; mut f:=|| -> u64 {n+=1;n}; println(f()); println(f()); println(n);'
    deref = 'x:=1; p:=&x; f:=|| p.*; println(f());'
    vec = 'v:=u64[42]; f:=|| {v.len()};'
    rec = 'k:=7; fn t(n:u64)->u64 {if n==0 {return k;} t(n-1)} println(t(3));'
    hold = 'struct W<a>{p:&a u64} '
    controls = [copy, deref.replace('p.*', '{p.*}'), vec + 'println(f()); println(f());',
                'mut x:=1; {p:=&mut x; mut g:=|| -> u64 {p.*+=1;p.*}; println(g());} println(x);',
                'mut v:=(Fn()->u64)[]; for i in 3 {v.push(|| i);} for f in v {println(f());}', rec,
                'x:=8; f:=make(&x); println(f());']
    good = 'fn make<a>(p:&a u64)->Fn<a>()->u64 {|| {p.*}} fn main(){\n'
    Path('ok.grl').write_text(good + ''.join('{' + s + '}\n' for s in controls) + '}')
    cmd(GRAIL, 'build', 'ok.grl', '-o', 'ok')
    values = cmd('./ok').split()
    require(values == ['2', '3', '1', '1', '1', '1', '2', '2', '0', '1', '2', '7', '8'], values)
    Path('aggregate.grl').write_text(hold + 'fn main(){x:=4;w:=W{p:&x};f:=|| {w.p.*};println(f());}')
    cmd(GRAIL, 'check', 'aggregate.grl')
    cases = [
        ('range', 'f_native_fn_closure_key', deref),
        ('infer', 'E0005', copy.replace(' -> u64', '')),
        ('moved', 'E0006', vec + 'println(v.len()); println(f());'),
        ('whole', 'E0006', ('struct V{a:u64[], b:u64[]} fn main(){v:=V{a:u64[1],b:u64[2]}; '
                           'f:=|| {v.a.len()}; println(v.b.len()); println(f());}')),
        ('consume', 'E0007', 'v:=u64[42]; f:=|| v; println(f().len());'),
        ('once', 'unknown type `FnOnce`', 'fn take(f:FnOnce()->u64){} fn main(){}'),
        ('mut', 'FnMut, not Fn', 'fn go(f:Fn()->u64){} fn main(){mut n:=1;go(|| -> u64 {n+=1;n});}'),
        ('param', 'needs a mutable binding', 'fn go(f:FnMut()->u64)->u64 {f()} fn main(){}'),
        ('rec', 'cannot also write', 'mut ' + rec.replace('if', 'k+=1; if')),
        ('exclusive', 'E0008', 'mut x:=1;p:=&mut x;mut f:=|| -> u64 {p.*+=1;p.*};x=0;println(f());'),
        ('share', 'cannot share', 'fn go(f:Fn<Share>()->u64){} fn main(){mut x:=1;p:=&mut x;go(|| {p.*});}'),
        ('owned', 'its type does not name', 'fn go(f:Fn<Owned>()->u64){} fn main(){x:=1;p:=&x;go(|| {p.*});}'),
        ('return', 'E0010', 'fn save(f:Fn()->u64)->Fn()->u64 {f} fn main(){}'),
        ('nested', 'E0010', 'fn save(f:Fn()->u64)->Fn()->u64 {|| {f()}} fn main(){}'),
        ('field', 'E0010', hold + 'fn make()->Fn()->u64{x:=1;w:=W{p:&x};|| {w.p.*}} fn main(){}'),
        ('store', 'cannot be stored', 'fn save(v:&mut (Fn()->u64)[], f:Fn()->u64){v.push(f);} fn main(){}'),
        ('generic', 'E0008', ('fn save<F: Fn()->u64>(f:F)->F{f} fn main(){mut x:=1;p:=&x;'
                             'g:=save(|| {p.*});x=2;println(g());}')),
    ]
    for name, error, src in cases:
        path = Path(name + '.grl')
        path.write_text(src if 'fn main' in src else 'fn main(){' + src + '}')
        cmd(GRAIL, 'check', path, error=error)
    print(f'Grail: {len(controls)} run controls + aggregate check, {len(cases)} pinned refusals (incl. range and infer bugs)')


N, SMALL = 1_000_000, 257
STEP = '(x ^ (x >> 13)).wrap_mul(k)'
LAMBDA = '|x:u64| ' + STEP
BOUND = 'Fn(u64)->u64'
RELEASE = ('--release', '--overflow=checked', '--emit-ir')


def fold(kind):
    generic = '<F: ' + BOUND + '>' if kind == 'special' else ''
    ty = 'F' if generic else BOUND
    return f'fn {kind}{generic}(n:u64,f:{ty})->u64 {{mut x:=7; for i in n {{x=f(x);}} x}}\n'


FORMS = {
    'plain': ('', STEP), 'local': ('f:=' + LAMBDA + ';', 'f(x)'),
    'special': ('', ''), 'erased': ('', ''), 'returned': ('f:=make(k);', 'f(x)'),
    'fresh': ('', '{f:=make(k); f(x)}'),
}


def source():
    src = 'use time; use env;\n' + fold('special') + fold('erased')
    src += f'fn make(k:u64)->{BOUND} {{{LAMBDA}}}\n'
    dispatch = ''
    for i, (name, (setup, step)) in enumerate(FORMS.items()):
        body = (f'{setup} mut x:=7; for i in n {{x={step};}} x' if step
                else f'{name}(n,{LAMBDA})')
        src += f'fn bench_{name}(n:u64,k:u64)->u64 {{{body}}}\n'
        dispatch += f'if id=={i+1} {{return bench_{name}(n,1000003);}}\n'
    return src + f"""
fn bench(id:u64,n:u64)->u64 {{ {dispatch} 0 }}
fn main() {{
    args:=env::args();
    if args.len()>1 {{ println(bench(args[1].len(),{SMALL})); return; }}
    for j in {len(FORMS)+1} {{ for i in {len(FORMS)} {{
        id:=(i+j)%{len(FORMS)} + 1;
        t:=time::now(); x:=bench(id,{N}); ns:=t.elapsed_ns();
        println("{{}} {{}} {{}}",id,x,ns);
    }} }}
}}
"""


def oracle(n):
    x = 7
    for _ in range(n):
        x = ((x ^ (x >> 13)) * 1000003) % (1 << 64)
    return x


def bench():
    Path('speed.grl').write_text(source())
    cmd(GRAIL, 'build', 'speed.grl', *RELEASE, '-o', 'speed')
    ir = Path('speed.s.ll').read_text()
    bodies = dict(re.findall(r'^define [^\n]*@"f_main_(\w+)[^"\n]*"(.*?^})', ir, re.MULTILINE | re.DOTALL))
    require('call {i64, i64} @"f_.closure' in bodies['special'] and
            'call {i64, i64} %' in bodies['erased'], 'direct/indirect call changed')
    require(re.search(r'@"rt_flat_box"\(i64 %\w+, i64 24,', bodies['make']) and
            all('@"rt_flat_box"' not in v for k, v in bodies.items() if k != 'make'), 'box shape')
    expected = oracle(N)
    samples = [[] for _ in FORMS]
    rows = cmd('./speed').splitlines()
    m = len(FORMS)
    require(len(rows) == m*(m+1), 'round count')
    for j, line in enumerate(rows):
        i, x, ns = map(int, line.split())
        require(x == expected and i == (j + j//m) % m + 1 and ns > 0, line)
        if j >= m:
            samples[i-1].append(ns/N)
    print('ns/step: ' + ' '.join(f'{k}={median(s):.2f}' for k, s in zip(FORMS, samples)))
    if not shutil.which('valgrind') or subprocess.run(
            ['valgrind', '--tool=callgrind', '--version'], check=False, capture_output=True).returncode:
        print('SKIP dynamic allocations: no callgrind')
        return
    counts = []
    for i in range(m):
        result = cmd('valgrind', '--tool=callgrind', '--compress-strings=no',
                     '--callgrind-out-file=profile', './speed', 'x'*(i+1))
        require(int(result) == oracle(SMALL), result)
        calls = re.findall(r'^cfn=rt_alloc_unlocked\b.*\ncalls=(\d+)', Path('profile').read_text(), re.MULTILINE)
        counts.append(sum(map(int, calls)))
    delta = [v-counts[0] for v in counts]
    print('extra allocations per 257 steps:', delta)
    require(delta == [0, 0, 0, 0, 1, SMALL], counts)


def fanout():
    for sites in [1, 48]:
        for kind in ['erased', 'special']:
            calls = ''.join(f'x+={kind}({i+1}, |y:u64| y+k);\n' for i in range(sites))
            src = fold(kind) + 'fn main(){k:=3;mut x:=0;\n' + calls + 'println(x);}'
            # New directory (including target/) each time; standard library can be warm.
            times = []
            n = size = 0
            text = ""
            for _ in range(3):
                with tempfile.TemporaryDirectory() as tmp:
                    d = Path(tmp)
                    (d / 'many.grl').write_text(src)
                    start = perf_counter()
                    cmd(GRAIL, 'build', 'many.grl', *RELEASE, '-o', 'many', cwd=d)
                    times.append((perf_counter()-start)*1000)
                    text = (d / 'many.s.ll').read_text()
                    size = (d / 'many').stat().st_size
                    n = len(re.findall(r'^define .*@"f_main_' + kind + r'[$"]', text, re.MULTILINE))
                    require(n == (sites if kind == 'special' else 1), f'{sites} sites: {n} defs')
                    require(int(cmd('./many', cwd=d)) == 7*sites+3*sites*(sites+1)//2, 'fanout result')
            print(f'{kind} sites={sites} fold_defs={n} IR={len(text)} ELF={size} build_ms={median(times):.0f}')


def rivals():
    if shutil.which('rustc'):
        Path('cases.rs').write_text("""
fn read(f: impl Fn()->usize) -> usize { f()+f() }
fn change(mut f: impl FnMut()->i32) -> i32 { f()+f() }
fn take(f: impl FnOnce()->String) -> String { f() }
fn main(){
    let s=String::from("hi"); let count=||s.len();
    assert_eq!(read(count),4); assert_eq!(s.len(),2);
    assert_eq!(read(move || s.len()),4);
    let mut n=1; assert_eq!(change(||{n+=1;n}),5); assert_eq!(n,3);
    let s=String::from("hi"); assert_eq!(take(||s),"hi");
    let fs:Vec<_>=(0..3).map(|i| move ||i).collect(); assert_eq!(fs[2](),2);
}
""")
        cmd('rustc', 'cases.rs')
        cmd('./cases')
        Path('bad.rs').write_text('fn main(){let s=String::from("x");let f=||s;f();f();}')
        cmd('rustc', '--emit=metadata', 'bad.rs', error='E0382')
        print('Rust: borrow/reuse, move+Fn, FnMut, FnOnce, loop OK; repeat take refused')
    else:
        print('SKIP Rust: no rustc')
    if shutil.which('c++'):
        Path('cases.cc').write_text("""
#include <cassert>
#include <memory>
#include <utility>
int main(){
    int n=1; auto a=[n]() mutable {return ++n;}; auto b=[&n]{return ++n;};
    assert(a()==2 && a()==3 && n==1); assert(b()==2 && b()==3 && n==3);
    auto take=[p=std::make_unique<int>(7)]() mutable {return std::move(p);};
    auto first=take(); assert(*first==7 && !take());
}
""")
        cmd('c++', '-std=c++14', 'cases.cc', '-o', 'cpp')
        cmd('./cpp')
        print('C++: snapshot vs reference OK; repeat take allowed, empty unique_ptr')
    else:
        print('SKIP C++: no c++')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as scratch:
        os.chdir(scratch)
        try:
            probe()
            rivals()
            bench()
            fanout()
        finally:
            os.chdir(ROOT)
