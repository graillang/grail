"""Same checked dot loop, two lowering paths. Run from the repository root."""
import ctypes as c
import os
from pathlib import Path
import random
import re
import struct
import subprocess
import tempfile
from typing import NamedTuple


class Dot(NamedTuple):
    element: str
    rhs: str


def check(source):
    # Closed grammar: the only possible loop has unsigned i in [0, x.len()).
    m = re.fullmatch(
        r'fn dot\(x: &\[(f32|f64)\], y: &\[(\w+)\]\) -> (\w+) \{ '
        r'n := x\.len\(\); mut s: (\w+) = 0\.0; mut i := 0; while i < n \{ '
        r's = s \+ x\[i\] \* ([xy])\[i\]; i \+= 1; \} return s; \}',
        ' '.join(source.split()))
    if not m:
        raise ValueError('not the supported loop')
    x, y, result, acc, rhs = m.groups()
    if not (x == result == acc == y):
        raise TypeError('mixed element types')
    return Dot(x, rhs)


def lower(dot):
    # Keep the word ABI at entry/exit only. Slice prefix is {data, len}.
    t = {'f32': 'float', 'f64': 'double'}[dot.element]
    out = ['target triple = "x86_64-unknown-linux-gnu"',
           'declare {i64,i64} @rt_fail(i64,i64,i64,i64,i64,i64)',
           'define i64 @f_main_dot(i64 %a0, i64 %a1) "probe-stack"="inline-asm" '
           '"frame-pointer"="non-leaf" {', 'entry:']
    names = 'xy' if dot.rhs == 'y' else 'x'
    for i, v in enumerate(names):
        out.extend([f'%{v} = inttoptr i64 %a{i} to ptr',
                    f'%{v}data = load ptr, ptr %{v}, align 8',
                    f'%{v}lp = getelementptr i8, ptr %{v}, i64 8',
                    f'%{v}len = load i64, ptr %{v}lp, align 8'])
    out.extend(['br label %loop', 'loop:',
                '%i = phi i64 [0, %entry], [%next, %body]',
                f'%s = phi {t} [0.0, %entry], [%sum, %body]',
                '%more = icmp ult i64 %i, %xlen'])
    if dot.rhs == 'y':  # x's proof says nothing about y
        out.extend(['br i1 %more, label %guard, label %exit', 'guard:',
                    '%ok = icmp ult i64 %i, %ylen',
                    'br i1 %ok, label %body, label %fail', 'fail:',
                    'call {i64,i64} @rt_fail(i64 1,i64 %i,i64 %ylen,i64 0,i64 0,i64 0)',
                    'unreachable'])
    else:
        out.append('br i1 %more, label %body, label %exit')
    out.append('body:')
    for v in names:
        out.extend([f'%{v}p = getelementptr {t}, ptr %{v}data, i64 %i',
                    f'%{v}i = load {t}, ptr %{v}p, align 1'])
    out.extend([f'%prod = fmul {t} %xi, %{dot.rhs}i',
                f'%sum = fadd {t} %s, %prod', '%next = add i64 %i, 1',
                'br label %loop', 'exit:'])
    if t == 'float':
        out.append('%wide = fpext float %s to double')
    value = '%wide' if t == 'float' else '%s'
    return '\n'.join(out + [f'%bits = bitcast double {value} to i64', 'ret i64 %bits', '}\n'])


def run(*args, reject=False):
    p = subprocess.run(args, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    if reject and p.returncode == 1 and 'E0004' in p.stdout and 'type mismatch' in p.stdout:
        return p.stdout
    if reject or p.returncode:
        raise RuntimeError(f'{args}: exit {p.returncode}\n{p.stdout}')
    return p.stdout


GRAIL = [os.environ['GRAIL'], '--target', 'x86_64', '--backend=llvm', '--range-facts',
         '--overflow=wrap', '--no-error-sites', '--no-entry', '--separate']
CLANG = ['clang', '--target=x86_64-unknown-linux-gnu', '-O2', '-ffp-contract=off']


def inspect_ir(text, dot):
    body = re.search(r'^define i64 @"?f_main_dot"?\(i64 %\w+, i64 %\w+\).*?\n(.*?)^}',
                     text, re.M | re.S)
    if not body:
        raise RuntimeError('missing dot or changed ABI')
    lines = [s.strip() for s in body[1].splitlines() if s.strip()]
    instructions = [s for s in lines if not re.match(r'[\w.]+:', s)]
    t = 'float' if dot.element == 'f32' else 'double'
    for op in ('fmul', 'fadd'):
        if not any(f'= {op} {t} ' in s for s in instructions):
            raise RuntimeError(f'expected strict {op} {t}')
    if body[1].count('rt_fail') != int(dot.rhs == 'y'):
        raise RuntimeError('unexpected bounds failure edge')
    return len(instructions), body[1].count('alloca '), body[1].count('bitcast ')


def build(name, dot, lifted):
    ir = 'unit.s.ll' if lifted else 'typed.ll'
    if not lifted:
        Path(ir).write_text(lower(dot))
    run('opt', '-passes=verify', '-disable-output', ir)
    raw_ir = Path(ir).read_text()
    raw, slots, casts = inspect_ir(raw_ir, dot)
    opt, _, _ = inspect_ir(run(*CLANG, '-S', '-emit-llvm', ir, '-o', '-'), dot)
    run(*CLANG, '-c', ir, '-o', 'dot.o')
    symbol = re.search(r' ([0-9a-f]+) T f_main_dot$', run('nm', '-S', 'dot.o'), re.M)
    if not symbol:
        raise RuntimeError('missing dot symbol')
    size = int(symbol[1], 16)
    asm = run('objdump', '-d', '--disassemble=f_main_dot', '--no-show-raw-insn', 'dot.o')
    ops = re.findall(r'^\s*[\da-f]+:\s+(\w+)', asm, re.M)
    suffix = 'ss' if dot.element == 'f32' else 'sd'
    mul, add = (ops.count(op + suffix) for op in ('mul', 'add'))
    if not mul or not add:
        raise RuntimeError('expected scalar multiply and add')
    route = 'lift' if lifted else 'direct'
    print(f'{name} {route:6} {raw:3} {slots:3} {casts:3} {opt:3} {len(ops):3} {size:4} {mul}/{add}')
    lib = f'./{name}-{route}.so'
    run('clang', '-shared', '-Wl,-z,defs', 'dot.o', 'fail.ll',
        *(['unit.s'] if lifted else []), '-o', lib)
    f = c.CDLL(lib).f_main_dot
    f.argtypes = (c.c_uint64, c.c_uint64)
    f.restype = c.c_uint64
    return f


def cases():
    rng = random.Random(44)
    for n in (*range(10), 31, 32, 33, 257):
        x = [rng.uniform(-3, 3) for _ in range(n)]
        yield x, x
        y = [rng.uniform(-5, 5) for _ in range(n + 1)]
        yield x, y[:n]
        yield x, y
    yield [2**24, 1, -2**24], [1]*3
    yield [-1, 1 + 2**-13], [1, 1 - 2**-13]


def compare(dot, a, b):
    scalar = c.c_float if dot.element == 'f32' else c.c_double

    def rounded(x):
        return scalar(x).value

    n = 0
    for n, (xs, ys) in enumerate(cases(), 1):
        x = (scalar * len(xs))(*xs)
        y = x if xs is ys else (scalar * len(ys))(*ys)
        s = 0.0
        for i, v in enumerate(x):
            s = rounded(s + rounded(v * (x if dot.rhs == 'x' else y)[i]))
        expected = int.from_bytes(struct.pack('<d', s), 'little')
        dx = (c.c_uint64 * 2)(c.addressof(x), len(x))
        dy = (c.c_uint64 * 2)(c.addressof(y), len(y))
        args = c.addressof(dx), c.addressof(dy)
        results = a(*args), b(*args)
        if results != (expected, expected):
            raise RuntimeError(f'{dot} case {n}: {results} vs {expected}')
    return n


def experiment(sources):
    # Not linked into either optimization unit. Never called on this domain.
    Path('fail.ll').write_text('declare void @llvm.trap()\n'
        'define {i64,i64} @rt_fail(i64,i64,i64,i64,i64,i64) {\n'
        'call void @llvm.trap()\nunreachable\n}\n')
    src = Path('main.grl')
    bad = sources[0].replace('y: &[f32]', 'y: &[u32]')
    src.write_text(bad)
    run(*GRAIL, 'bad.s', src, reject=True)
    try:
        check(bad)
    except TypeError:
        pass
    else:
        raise RuntimeError('accepted mixed types')
    print('kernel route  raw stk bit  O2 x86 bytes mul/add')
    count = 0
    for kernel, expected in zip(sources, [Dot('f32', 'y'), Dot('f64', 'y'), Dot('f32', 'x')]):
        dot = check(kernel)
        if dot != expected:
            raise RuntimeError('benchmark shape changed')
        name = f'{dot.element}-x{dot.rhs}'
        src.write_text(kernel)
        run(*GRAIL, 'unit.s', src)
        count += compare(dot, build(name, dot, True), build(name, dot, False))
    print(f'{count} bit matches vs serial oracle (both routes); mixed type rejected; '
          'rt_fail sites xy=1 xx=0 before/after O2')


if __name__ == '__main__':
    inputs = []
    for w in (32, 64):
        source = Path(f'bench/dot_f{w}.grl').read_text()
        inputs.append(source[source.index('fn dot'):source.index('fn main')])
    with tempfile.TemporaryDirectory() as scratch:
        root = Path.cwd()
        try:
            os.chdir(scratch)
            experiment(inputs + [inputs[0].replace('y[i]', 'x[i]')])
        finally:
            os.chdir(root)
