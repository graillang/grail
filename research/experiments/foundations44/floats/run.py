"""Snapshot Grail 0.6.0 and compare explicit order with optimizer latitude."""
import os
from pathlib import Path
import shutil
import signal
from statistics import median
import subprocess
import tempfile
from time import perf_counter

ROOT = Path.cwd()
GRAIL = os.environ.get('GRAIL', str(ROOT / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'))
ENV = dict(os.environ, GRAIL_HOME=os.getenv('GRAIL_HOME', str(ROOT)), GRAIL_JOBS=os.getenv('GRAIL_JOBS', '2'))
CHECKED = ('--release', '--overflow=checked')
V3 = ('--cpu=x86-64-v3',)


def expect(got, want):
    if got != want:
        raise ValueError(f'{got!r} != {want!r}')


def run(d, *cmd, code=0, diagnostic='', **env):
    p = subprocess.run(cmd, cwd=d, env=dict(ENV, GRAIL_CACHE_DIR=str(d/'cache'), **env),
                       text=True, capture_output=True, timeout=90)
    if p.returncode != code or diagnostic not in p.stdout + p.stderr:
        raise RuntimeError(f'{cmd} exit {p.returncode}\n{p.stdout}{p.stderr}')
    return p.stdout.strip()


def build(src, flags, check=None):
    d = Path(tempfile.mkdtemp(dir=tmp))
    (d/'p.grl').write_text(src)
    if check is None:
        run(d, GRAIL, 'build', *flags, 'p.grl', '-o', 'p')
    else:
        run(d, GRAIL, 'check', 'p.grl', code=int(bool(check)), diagnostic=check)
    return d


def checking():
    for stmt, msg in [ ('x: usize = 1; y: u64 = x; a: isize = -1; b: i64 = a;', ''),
                       ('x: u128 = 0;', 'E0003'), ('x: i128 = 0;', 'E0003'),
                       ('x := 256.u8();', 'E0015'), ('x: u8 = 256;', 'E0015'),
                       ('x := 3u32 + 4u8;', 'E0004'), ('x := 3u32 + 0.1;', 'E0004'),
                       ('x := 1.0.wrap_u8();', 'wrapping conversion from f64'),
                       ('x := 1.0.mul_add(2.0,3.0);', 'unknown float method'),
                       ('x := 1.0.total_cmp(2.0);', 'unknown float method')]:
        build('fn main() { '+stmt+' }', (), msg)
    for ty in ('f32', 'f64', 'u64'):
        build('@no_panic fn narrow(n: '+ty+') -> u8 { return n.u8(); } fn main() {}', (), 'can fail')
    print('check: size aliases accepted; 128, mixed, literals, float wrap, scalar FMA/total_cmp, no_panic narrowing refused')


BITS = """fn main(arg: &[u8]) {
    z := arg.len().u32();
    a := f32::from_bits(0x7f800001 + z);
    b := f32::from_bits(0x7fc00021 + z);
    c := f32::from_bits(0xffc00032 + z);
    u := f32::from_bits(0x3f800001 + z);
    v := f32::from_bits(0x3f7ffffe + z);
    x := f32x4::splat(u);
    y := f32x4::splat(v);
    w := f32x4::splat(-1.0);
    k := 1.0f32;
    r := -0.0f32;
    d := f64::from_bits(0xfff8000000000021 + z.u64());
    println(d.to_bits()); println(d.to_bits()); println(b.canonical_bits());
    mut xs := f32[]; xs.push(a);
    println(a.to_bits()); println(xs[0].to_bits()); println(f32x4::splat(a).lane(0).to_bits());
    println((b).to_bits());
    println((b+c).to_bits());
    println(((f32x4::splat(b)+f32x4::splat(c)).lane(0)).to_bits());
    println((r).to_bits());
    println((r.min(0.0)).to_bits());
    println((0.0f32.max(r)).to_bits());
    println((k.min(b)).to_bits());
    println((b.max(k)).to_bits());
    println((u*v-k).to_bits());
    println(((x*y+w).lane(0)).to_bits());
    println((x.mul_add(y,w).lane(0)).to_bits());
    println((f32::from_bits(1+z)*2.0).to_bits());
    println((f32x4::new(1e20,1.0,-1e20,1.0).sum()).to_bits());
    println((1.0000000596046447753906250001f32).to_bits());
    println(((9223372586610589697 + z.u64()).f32()).to_bits());
    println((b != b) && !(b < k) && (r == 0.0));
    println(f32x4::splat(b).bits().lane(0));
    mut ls := f32[];
    ls.push(b); ls.push(0.0); ls.push(c); ls.push(-1.0); ls.push(r); ls.sort();
    for i in ls.len() { println(ls[i].to_bits()); }
}"""


def bits(flags):
    out = run(build(BITS, flags), './p', '').splitlines()
    llvm = '--release' in flags
    s, b, c = 0x7f800001, 0x7fc00021, 0xffc00032
    copy = s if llvm else 0x7fc00001
    add = c if llvm else b
    expect(out[21], 'true')
    expect(list(map(int, out[:21] + out[22:])), [
        0x7ff8000000000000, 0xfff8000000000021, 0x7fc00000, s, copy, copy, b, add, add,
        1<<31, 1<<31, 0, 0x3f800000, 0x3f800000, 0, 0, 0xa8800000, 2, 0x40000000,
        0x3f800001, 0x5f000001, 0x7fc00000, 0xbf800000, 0, 1<<31, b, c])


CAST = """fn main(arg: &[u8]) {
    z := arg.len();
    if z == 1 { println((z + 255).u8()); return; }
    if z == 2 { println(f64::from_bits(0x7ff8000000000000 + z).i32()); return; }
    if z == 3 { println((z.f64() + 253.0).u8()); return; }
    if z == 4 { println((z.f64() + 18446744073709551616.0).u64()); return; }
    println((z.f64()-0.75).u8()); println((z.f64()-128.9).i8());
    println((z.f64()+255.9).u8()); println(18446744073709551616.0.next_down().u64());
    println((z.f64()-9223372036854775808.0).i64());
    vals := f32x4::new(f32::from_bits(0x7fc00021), 1e30, -1e30, -2.9).i32();
    println(vals.lane(0)); println(vals.lane(1)); println(vals.lane(2)); println(vals.lane(3));
    println((i32x4::splat(2147483647) + i32x4::splat(1)).lane(0));
    println((z+256).wrap_u8());
}"""


def casts(flags):
    d = build(CAST, flags)
    expect(list(map(int, run(d, './p', '').split())), [0, -128, 255, 2**64-2048, -2**63,
           0, 2**31-1, -2**31, -2, -2**31, 0])
    if flags == ('--release',):
        expect(run(d, './p', 'x'), '0')
    else:
        run(d, './p', 'x', code=-signal.SIGABRT, diagnostic='256 does not fit in u8')
    for n in (2, 3, 4):
        run(d, './p', 'x'*n, code=-signal.SIGABRT, diagnostic='runtime abort')


POOL = """use pool;
fn piece(lo: u64, hi: u64) -> f32 {
    mut s := 0.0f32;
    for i in lo..hi {
        if i == 0 { s += 1e20; } else if i == 2 { s -= 1e20; } else { s += 1.0; }
    }
    return s;
}
@deterministic
fn main_sum() -> f32 {
    return pool::reduce<f32>(4, 1, 0.0f32, |i: u64, j: u64| -> f32 piece(i,j), |a: f32,b: f32| -> f32 a+b);
}
fn main() { println(main_sum().to_bits()); println(pair_sum().to_bits()); }
"""


ONES = """use pool;
fn main() {
    a := pool::range<f32>(4,1,|lo: u64, hi: u64| -> f32 1.0f32);
    for i in a.len() { println(a[i].to_bits()); }
    println(pool::reduce<f32>(4,1,0.0f32,|lo: u64,hi: u64| -> f32 1.0f32, |x: f32, y: f32| -> f32 x+y));
}"""


def pool():
    pair = POOL[POOL.index('@'):POOL.index('fn main()')].replace('main_sum', 'pair_sum').replace('4, 1', '4, 2')
    build(POOL + pair, (), 'rt_pop4_quiet')
    # Packed input: check only, NEVER execute.
    build('use pool; fn main() { mut a := f32[]; for i in 64 { a.push(1.0); } '
          'b := a.par_map(|x: f32| -> f64 x.f64()); println(b[63]); }', (), '')
    for f in [(), CHECKED]:
        d = build((POOL + pair).replace('f32', 'f64'), f)
        ones = build(ONES, f)
        for n in '148':
            expect(run(ones, './p', GRAIL_WORKERS=n).split(), ['0', str(0x3ff00000)]*2 + ['3.75'])
            expect(run(d, './p', GRAIL_WORKERS=n).split(), [str(0x3ff0000000000000), '0'])
    words = [0x7fc00021, 0, 0xffc00032, 0xbf800000, 1<<31]
    key = lambda x: x ^ (0xffffffff if x >> 31 else 1<<31)
    expect(sorted(words, key=key), [words[i] for i in (2, 3, 4, 1, 0)])
    print('pool: workers 1/4/8 f32 four ones -> 3.75; f64 grains 1/2 -> 1/0 (SIMD tree 2); stable NaNs-last != totalOrder')


def rust():
    if not shutil.which('rustc'):
        return print('SKIP Rust: need rustc')
    d = Path(tmp)
    (d/'r.rs').write_text("""fn main() {
    let u = f32::from_bits(0x3f800001);
    let v = f32::from_bits(0x3f7ffffe);
    let mut a = [0x7fc00021, 0, 0xffc00032, 0xbf800000, 1<<31].map(f32::from_bits);
    a.sort_by(f32::total_cmp);
    println!("{} {} {} {}", (u*v-1.).to_bits(), u.mul_add(v,-1.).to_bits(),
             f32::NAN as i32, 256.0_f64 as u8);
    for x in a.iter() { println!("{}", x.to_bits()); }
}""")
    run(d, 'rustc', '-O', 'r.rs')
    expect(list(map(int, run(d, './r').split())), [0, 0xa8800000, 0, 255,
           0xffc00032, 0xbf800000, 1<<31, 0, 0x7fc00021])
    print('Rust: same split/fused; as saturates, total_cmp orders signs + payloads')


def device():
    cached = Path.home()/'.cache/abundance/engine-tools/dxc-1.9.2609/bin/dxc'
    dx = os.getenv('DXC') or (str(cached) if cached.is_file() else shutil.which('dxc'))
    if not dx or not shutil.which(dx) or not shutil.which('spirv-dis'):
        return print('SKIP shader: need DXC and spirv-dis')
    d = Path(tmp)
    (d/'p.hlsl').write_text("""RWStructuredBuffer<float> x : register(u0);
[numthreads(32,1,1)] void main(uint i: SV_DispatchThreadID) {
    precise float r = x[i]*x[i+32]+x[i+64];
    x[i] = r;
    x[i+96] = WaveActiveSum(r);
}""")
    base = [str(Path(shutil.which(dx) or dx).resolve()), '-T', 'cs_6_2', '-E', 'main', '-O3', 'p.hlsl']
    run(d, *base, '-Fo', 'bin', '-Fc', 'out')
    dxil = (d/'out').read_text()
    run(d, *base, '-spirv', '-fspv-target-env=vulkan1.2', '-Fo', 'spv')
    spv = run(d, 'spirv-dis', 'spv')
    for op in ('fmul float', 'fadd float', '@dx.op.waveActiveOp.f32'):
        expect(op in dxil, True)
    for op in ('OpFMul', 'OpFAdd', 'OpGroupNonUniformFAdd'):
        expect(op in spv, True)
    expect(spv.count('NoContraction'), 2)
    expect('DenormPreserve' in spv, False)
    print('DXIL/SPIR-V: precise split, wave op retained; SPIR-V 2 NoContraction, no DenormPreserve')


def dot(src, fused):
    # Same benchmark inputs; four independent vectors, 32 logical partials.
    body = '    assert(x.len() == y.len() && x.len() % 32 == 0);\n'
    for j in range(4):
        body += f'    mut a{j} := f32x8::splat(0.0);\n'
    body += '    mut i := 0; while i < x.len() {\n'
    for j in range(4):
        x, y = [f'f32x8::load({v}, i + {j*8})' for v in 'xy']
        expr = f'{x}.mul_add({y}, a{j})' if fused else f'a{j} + {x} * {y}'
        body += f'        a{j} = {expr};\n'
    body += '        i += 32; } return ((a0+a2)+(a1+a3)).sum();\n'
    return src[:src.index('    n :=')] + body + src[src.index('}\nfn main'):]


def measure(name, dirs, want, times):
    samples = [[] for d in dirs]
    for i in range(6 if times else 1):
        for j in range(len(dirs)):
            k = (i+j) % len(dirs)
            t = perf_counter()
            expect(float(run(dirs[k], './p')), want)
            if i:
                samples[k].append((perf_counter()-t)*1000)
    print(f'{name}: {want} x{len(dirs)}', end='')
    print('  ms '+', '.join(f'{median(s):.2f} [{min(s):.2f},{max(s):.2f}]' for s in samples) if times else '')


def bench(times):
    src = Path('bench/dot_f32.grl').read_text()
    variants = [src, dot(src, False), dot(src, True)]
    measure('Grail dot serial/tree/tree-fma', [build(s, CHECKED+V3) for s in variants], 150009675, times)
    if not shutil.which('clang'):
        return print('SKIP C: need clang')
    for name, want in [('dot', 150009675), ('xform', 432496433.31252849)]:
        dirs = []
        for opt in ('-ffp-contract=off', '-ffp-contract=on', '-ffast-math'):
            d = Path(tempfile.mkdtemp(dir=tmp))
            run(d, 'clang', '-O3', '-march=x86-64-v3', opt, ROOT/f'bench/{name}_f32.c', '-o', 'p')
            dirs.append(d)
        measure(f'clang {name} off/on/fast', dirs, want, times)


with tempfile.TemporaryDirectory() as tmp:
    checking()
    bits(())
    bits(CHECKED)
    for flags in [(), CHECKED, ('--release',)]:
        casts(flags)
    print('bits: native/release disagree on sNaN copy & qNaN add; split 0, fused -2^-46; release alone narrows 256 to 0')
    pool()
    rust()
    device()
    if {'avx2', 'fma', 'bmi1', 'bmi2', 'f16c', 'movbe', 'abm'} <= set(Path('/proc/cpuinfo').read_text().split()):
        bits(V3)
        bits(CHECKED+V3)
        bench(os.getenv('TIMINGS') == '1')
    else:
        print('SKIP v3 and timings: need x86-64-v3')
