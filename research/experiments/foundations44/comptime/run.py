#!/usr/bin/env python3
"""Grail 0.6.0 snapshot, including known wrong answers; see README before inverting."""
import os
import shutil
import subprocess as sp
from pathlib import Path
from tempfile import TemporaryDirectory

HOME = Path(os.getenv('GRAIL_HOME', '.')).resolve()
G = Path(os.getenv('GRAIL', HOME / 'dist/release-v0.6.0-01a26d93/linux-x86_64/'
                   'grail-0.6.0-linux-x86_64-compiler')).resolve()
ENV = dict(os.environ, GRAIL_HOME=str(HOME), GRAIL_JOBS=os.getenv('GRAIL_JOBS', '2'))
CHECK = 'check --no-cache'


def expect(actual, wanted):
    if actual != wanted:
        raise SystemExit(f'expected {wanted!r}, got {actual!r}')


def grail(d, src, args=CHECK, error='', out=None, **extra):
    (d / 'm.grl').write_text(src + '\n')
    p = sp.run([G, *args.split(), 'm.grl'], cwd=d, capture_output=True, text=True,
               env=dict(ENV, GRAIL_CACHE_DIR=str(d / 'store'), **extra), timeout=60)
    log = p.stdout + p.stderr
    if p.returncode != int(bool(error)) or error not in log:
        raise SystemExit(f'{args} expected {error or "success"}, got {p.returncode}\n{src}\n{log}')
    if out is not None:
        expect(p.stdout.strip(), out)
    return log


def fresh(*a, **kw):
    with TemporaryDirectory() as tmp:
        return grail(Path(tmp), *a, **kw)


def inventory():
    fresh("""struct R { x:u64, y:u64, z:u64 }
fn sum<T>(r:&T)->u64 { mut n := 0; @for f in fields(T){ n += r.@f; } return n; }
fn row()->u64 { return sum(&R{x:3,y:4,z:5}); }
N := row(); @assert(N == 12,"sum"); fn main(){}""")
    fresh("""@c struct H { n:u32, flag:u32 }
const S: u64 = B * 2;
const B: u64 = 4;
@assert(size_of<H>() == S, "layout");
@if target.os == .linux { fn pl() -> u64 { return 4; } }
fn mul<@N: u64>(x:u64) -> u64 { @assert(N < 8,"small"); return N*x; }
@derive(Eq, Ord, Clone, Hash, Debug) struct P { x:u64, y:u64 }
@derive(Default) struct Q { x:u64 = 4, y:u64 }
enum E { Left, Right }
fn show<T>(x:&T){ @for f in fields(T){ println("{} {}", f.name, x.@f); } }
fn main(){
    @if target.os == .windows { missing(); }
    p := P{x: @(B+1), y: mul<2>(pl())};
    show(&p); @for v in variants(E){ println("{} {}", v.index, v.name); }
    println("{} {} {}",p == p.clone(), p < p, p);
    q := Q::default(); println("{} {}",q.x,q.y);
}""", 'run', out='x 5\ny 8\n0 Left\n1 Right\ntrue false P { x: 5, y: 8 }\n4 0')
    fresh("""static A: u64[] = @table();
fn table() -> u64[] { mut v := u64[]; for i in 4 { v.push(i*i); } return v; }
fn n() -> i64 { return -7; }
N := n();
fn main(){ println("{} {} {}", A[3],N,@n()); }""", 'run', out='9 -7 -7')
    for decl, diag in [
        ('const B: u64 = 18446744073709551615 + 1;', 'compile-time integer overflow'),
        ('@derive(Clone) struct T<a> { x:&a u64 }', 'borrowed view cannot be deep-cloned'),
        ('@derive(Hash) struct T { x:f64 }', 'no `hash::Hash`'),
        ('@derive(Eq) struct R<@N: u64> { x:u64 }', 'a value parameter'),
    ]:
        fresh(decl + ' fn main(){}', error=diag)
    fresh('fn f<@K:u64>(){ @assert(K < 8,"small"); } fn main(){ f<8>(); }',
          error='@assert failed: small')
    fresh('struct R { x:u64 } fn main(){ @for f in fields(R){ println(f.offset); } }',
          error='a field from @for has .name and .index')
    fresh('fn f<T>(t:T)->T {return t;} fn main(){ println(@f(1)); }',
          error='a compile-time call names a generic function')
    loop = 'fn f<T>(x:&T){ @for f in fields(T){ missing(); } } struct R { x:u64 } '
    fresh(loop + 'fn main(){}')
    fresh(loop + 'fn main(){f(&R{x:7});}', error='unknown function `missing`')
    print('surface: folds, skips, values, vectors, fields, variants, six derives; generic loop deferred')


def assets():
    base = 'fn n()->u64 {return @embed("asset").len();}\nN := n();\nfn main(){println("{} {}", N, n());}'
    direct = base.replace('N := n();', '').replace(', N,', ', @n(),')
    guard = base.replace('fn main', '@assert(N == 1, "asset"); fn main')
    for src, mode in [(base, 'run'), (base, 'run --no-cache'), (direct, 'run --no-cache'),
                      (guard, 'check')]:
        check = mode == 'check'
        with TemporaryDirectory() as tmp:
            d = Path(tmp)
            for n in (1, 3):
                (d / 'asset').write_bytes(b'a' * n)
                grail(d, src, mode, out=None if check else f'1 {n}')
            if mode == 'run --no-cache' and src == base:
                shutil.rmtree(d / '.work/comptime/v')  # leave whole-probe cache
                grail(d, src, mode, out='1 3')
        with TemporaryDirectory() as tmp:
            d = Path(tmp)
            (d / 'asset').write_bytes(b'aaa')
            grail(d, src, mode, error='@assert failed: asset' if check else '',
                  out=None if check else '3 3')
    print('CT1: embed edit warm 1/3, fresh 3/3; warm assertion passes, fresh fails')


def differences():
    # stdout writes allowed by the run tier. Only check the compile-time result.
    s = 'fn n()->u64 { println(5); return 7; } N := n(); @assert(N == 7,"seven"); fn main(){}'
    fresh(s.replace('println(5);', ''))
    fresh(s, error='@assert failed: seven')
    fresh(s.replace('== 7', '== 5'))
    arch = """fn n()->u64 { @if target.arch == .aarch64 {return 3;} else {return 1;} }
N := n(); fn main(){ @if target.arch == .aarch64 { @assert(N == 3,"arm"); }
                     else { @assert(N == 1,"other"); } }"""
    fresh(arch, CHECK + ' --target x86_64')
    fresh(arch, CHECK + ' --target aarch64', '@assert failed: arm')
    fresh(arch.replace('N == 3', 'N == 1'), CHECK + ' --target aarch64')
    fresh("""use order; @derive(Ord) struct P { x:f64 }
fn main(){ a := 1.0; b := f64::from_bits(9221120237041090560);
    println("{} {} {}",b.is_nan(),order::less(&a,&b),P{x:a} < P{x:b}); }""",
          'run', out='true true false')
    combo = 'use ops; @derive(Eq) struct T { x:u64 } fn n()->u64 {return 7;} N := n(); fn main(){println(N);}'
    fresh(combo)
    fresh(combo, 'check', 'needs the `ops` module')
    fresh(combo.replace('N := n();', 'N := 7;'), 'check')
    print('CT2-5: print changes 7 to 5; ARM gets x86; NaN-last lost; modular Eq + call fails')


def costs():
    fresh('@derive(Eq) enum E { K0,K1 } fn main(){}', 'build --show-derives',
          'unknown option `--show-derives`')
    for n in (4, 16, 32):
        src = '@derive(Eq) enum E { ' + ', '.join(f'K{i}' for i in range(n)) + ' } fn main(){}'
        log = fresh(src, f'--show-derives --module-root {HOME}/lib out.s')
        expect((log.count('return true;'), log.count('return false;')), (n, n*n-n))
    print('CT6-7: build flag rejected; low-level enum Eq returns 16/256/1024 for 4/16/32 tags')
    for n, inline, expected in [(0, False, [0]*4), (100, False, [1,0,0,1]), (8, True, [8,0,8,8])]:
        src = 'fn f(x:u64) -> u64 { return x + 1; }\n'
        if inline:
            src += 'fn main(){\n' + ''.join(f' println(@f({i}));\n' for i in range(n)) + '}'
        else:
            src += ''.join(f'V{i} := f({i});\n' for i in range(n)) + 'fn main(){}'
        with TemporaryDirectory() as tmp:
            d = Path(tmp)
            linker = d / 'link'
            linker.write_text('#!/bin/sh\ncase "$*" in *.probe.o*) echo link >> count;; esac\nexec ld.lld "$@"\n')
            linker.chmod(0o700)
            counts = []
            for text in (src, src, src+' fn z(){}', src.replace('+ 1', '+ 2')):
                (d / 'count').write_text('')
                grail(d, text, GRAIL_LINKER=str(linker))
                counts.append((d / 'count').read_text().count('link'))
            expect(counts, expected)
    print('check probe links cold/warm/unrelated/body: none 0000, 100 module 1001, 8 inline 8088')


def model():
    # Each tile reads its own asset, a shared scale and the target. Budget is per root.
    def trial(policy, charge=True):
        cache = {}
        misses = wrong = 0
        assets = [1]*100
        for edit in range(6):
            if edit == 2:
                assets[0] = 7
            scale, width, budget = 1 + (edit >= 3), 32 << (edit >= 4), 4 if edit == 5 else 5
            world = tuple(assets), scale, width, edit > 0  # also change unrelated code once
            for i, a in enumerate(assets):
                key = i, (world, (scale, width), (a, scale, width))[policy]
                if key not in cache:
                    misses += 1
                    cache[key] = (a * scale + width, 5)
                value, fuel = cache[key]
                got = value if not charge or fuel <= budget else None
                want = a*scale + width if budget >= 5 else None
                wrong += got != want
        return misses, wrong
    results = [trial(0), trial(1), trial(2, False), trial(2)]
    expect(results, [(500,0), (300,1), (301,100), (301,0)])
    print('model 600 queries, misses/wrong: world 500/0, partial 300/1, free hits 301/100, reads+fuel 301/0')


CASES = {
    'zig': ('zig build-obj -fno-emit-bin t.zig', '''const R = struct { x: u64 = 3, y: u64 = 4, z: u64 = 5 };
fn sum(r: anytype) u64 {
    var n: u64 = 0;
    inline for (@typeInfo(@TypeOf(r)).@"struct".fields) |f| n += @field(r, f.name);
    return n;
}
comptime { if (sum(R{}) != 12) @compileError("sum"); }
'''),
    'rs': ('rustc --crate-type=lib --emit=metadata t.rs', '''macro_rules! row {
    ($($f:ident = $v:literal),*) => {
        struct R { $($f: u64),* }
        const fn sum(r: R) -> u64 { 0 $(+ r.$f)* }
        const _: () = assert!(sum(R { $($f: $v),* }) == 12);
    }
}
row!(x = 3, y = 4, z = 5);
'''),
    'cpp': ('g++ -std=c++26 -freflection -fsyntax-only t.cpp', '''#include <meta>
struct R { unsigned long x=3, y=4, z=5; };
consteval auto sum(auto r) {
    using namespace std::meta;
    unsigned long n = 0;
    template for (constexpr auto m : define_static_array(nonstatic_data_members_of(^^decltype(r), access_context::current()))) n += r.[:m:];
    return n;
}
static_assert(sum(R{}) == 12);
'''),
}


def peers():
    for ext, (cmd, src) in CASES.items():
        exe = cmd.split()[0]
        if not shutil.which(exe):
            print('SKIP', exe)
            continue
        with TemporaryDirectory() as tmp:
            d = Path(tmp)
            env = dict(os.environ, ZIG_LOCAL_CACHE_DIR=str(d/'z'), ZIG_GLOBAL_CACHE_DIR=str(d/'g'))
            if exe == 'zig' and not sp.check_output([exe,'version'], cwd=d, env=env).startswith(b'0.14.'):
                print('SKIP zig (need 0.14.x)')
                continue
            file = d / ('t.'+ext)
            if exe == 'g++':
                file.write_text('#include <meta>\nstatic_assert(std::meta::is_type(^^int));')
                if sp.run(cmd.split(), cwd=d, capture_output=True, timeout=30).returncode:
                    print('SKIP g++ (need C++26 reflection)')
                    continue
            file.write_text(src)
            sp.run(cmd.split(), cwd=d, env=env, timeout=60, check=True)
            print(exe, 'field sum = 12')


if __name__ == '__main__':
    inventory()
    assets()
    differences()
    costs()
    model()
    peers()
