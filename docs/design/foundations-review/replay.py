"""One-host foundations review, not a CI gate. Run from the pinned tree (README)."""
import csv
import os
import random
import resource
import struct
import subprocess as sp
import sys
import tempfile
import time
from pathlib import Path


# Use the existing parse bodies but prevent constant folding the input.
PARSE_MAIN = """fn main() {
    mut digits := []u8();
    for i in 4116 {
        digits.push(b'0' + ((i * 13 + i / 7 + host::argc()) % 10).u8());
    }
    mut total: u64 = 0;
    mut bad: u64 = 0;
    for i in 2_000_000 {
        start := i % 4096;
        width := if i % 5 == 0 { 20 } else { 19 };
        if Some(value) := parse(&digits[start..(start + width)]) {
            total = total.wrap_add(value);
        } else {
            bad += 1;
        }
    }
    println(f"{total} {bad}");
}
"""
CHAIN = """    v.iter()
        .map(|x: &u64| -> u64 (x.* + r) * 2)
        .filter(|x: &u64| -> bool x.* % 3 == 0)
        .fold(0, |acc: u64, x: u64| -> u64 acc.wrap_add(x))
"""
FRAME = """struct Big { data: [16384]u64 }
fn make(i: u64) -> Big {
    Big { data: [i; 16384] }
}
fn main() {
    mut sum: u64 = 0;
"""
ADD = """$no_alloc $no_block $no_panic fn add(dst: &mut [u64], src: &[u64]) {
    if dst.len() != src.len() { return; }
    for i in dst.len() { dst[i] = dst[i].wrap_add(src[i]); }
}
"""
DRIVER = """fn main() {
    mut a := []u64[1, 2];
    b := []u64[4, 6];
    add(&mut a[..], &b[..]);
    short := []u64[8];
    add(&mut a[..], &short[..]);
    println(f"{a[0]} {a[1]}");
}
"""


def sources():
    for key in ('parse', 'guard'):
        src = Path(f'bench/micro/checked_{key}.grl').read_text()
        yield key, src[:src.index('fn main()')] + PARSE_MAIN
    loop = Path('bench/micro/adapter_loop.grl').read_text()
    chain = loop[:loop.index('    mut acc')] + CHAIN + loop[loop.index('}\n\nfn main'):]
    for n in (64, 1024):
        for name, body in [('loop', loop), ('chain', chain)]:
            yield name + str(n), body.replace('for i in 64 {', f'for i in {n} {{').replace(
                '200_000', str(12_800_000 // n))
    end = '    println(f"{sum}");\n}\n'
    for count in (30, 31, 32, 60):
        blocks = ''.join(f'    if true {{ x := make({i}); sum += x.data[0]; }}\n'
                         for i in range(1, count + 1))
        yield f'unroll{count}', FRAME + blocks + end
    yield 'loopframe', FRAME + '    for i in 60 { x := make(i + 1); sum += x.data[0]; }\n' + end
    yield 'tested', ADD + DRIVER
    yield 'wrong_guard', ADD.replace('!=', '<') + DRIVER
    yield 'missing_guard', ADD.replace('    if dst.len() != src.len() { return; }\n', '') + DRIVER
    yield 'alias', ADD + DRIVER.replace('&b[..]', '&a[..]')
    yield 'precondition', ADD.replace('src: &[u64]', 'src: &[u64] requires src.len() == dst.len()').replace(
        '    if dst.len() != src.len() { return; }\n', '') + 'fn main() {}\n'
    yield 'cursor', """struct Node { key: u64, kids: []Node }
fn bump(root: &mut Node, depth: u64) {
    mut node := root;
    mut d := 0;
    while d < depth {
        node = &mut node.kids[0];
        d += 1;
    }
    node.key += 1;
}
fn main() {
    mut tree := Node { key: 1, kids: [Node { key: 2, kids: [] }] };
    bump(&mut tree, 1);
    println(f"{tree.kids[0].key}");
}
"""
    yield 'recurse', """struct Node { key: u64, kids: []Node }
fn bump(root: &mut Node, depth: u64) {
    if depth == 0 { root.key += 1; return; }
    bump(&mut root.kids[0], depth - 1);
}
fn main() {
    mut tree := Node { key: 1, kids: [Node { key: 2, kids: [] }] };
    bump(&mut tree, 1);
    println(f"{tree.kids[0].key}");
}
"""


def build(compiler, tmp):
    files = {f.stem: f for f in Path('bench/micro').glob('adapter_*.grl')}
    for name in ('aos', 'aosu', 'soa', 'soau'):
        files[name] = Path(f'bench/unboxed/{name}.grl')
    reject = {'wrong_guard': 'E6221', 'missing_guard': 'E6221', 'alias': 'E0008',
              'cursor': 'E0008', 'unroll32': '8 MiB', 'unroll60': '8 MiB'}
    for name, source in sources():
        path = tmp / (name + '.grl')
        path.write_text(source)
        if name in reject or name == 'precondition':
            p = sp.run([compiler, 'check', path], capture_output=True, text=True)
            if name in reject:
                if not p.returncode or reject[name] not in p.stderr + p.stdout:
                    raise RuntimeError((name, p))
            else:
                p.check_returncode()
            print(name, reject.get(name, 'accepted'), file=sys.stderr)
        else:
            files[name] = path
    for name, path in files.items():
        for mode, flags in [('dev', []), ('release', ['--release', '--cpu=x86-64'])]:
            exe = tmp / f'{name}.{mode}'
            sp.run([compiler, 'build', '--overflow=checked', *flags, path, '-o', exe], check=True)
            outputs = {'tested': b'5 8', 'recurse': b'3', 'loopframe': b'1830', 'unroll30': b'465'}
            if name in outputs and sp.check_output([exe]).strip() != outputs[name]:
                raise ValueError(name)
            if name == 'unroll31':  # resource-sensitive observation, not an expected failure
                p = sp.run([exe], capture_output=True, text=True)
                print(exe.name, p.returncode, p.stdout.strip(), p.stderr.strip(), file=sys.stderr)
    for name in ('aos', 'aosu'):
        c = tmp / f'{name}.c'
        c.write_text(Path(f'bench/unboxed/{name}.c').read_text().replace('"%g', '"%.9g'))
        sp.run(['clang', '-O3', '-march=x86-64', '-ffp-contract=off', '-fno-fast-math',
                c, '-o', tmp / f'{name}.clang'], check=True)


def sample(tmp, cpu):
    os.sched_setaffinity(0, {cpu})
    out = csv.writer(sys.stdout, lineterminator='\n')
    out.writerow(['case', 'build', *[f'ms{i}' for i in range(1, 12)]])
    rng = random.Random(30723)
    for names, extra, expected in [
        ('adapter_chain adapter_fold adapter_loop', 2, '5808240000'),
        ('aosu soau', 0, '6531183095990136000'),
        ('aos soa', 0, '63510176000'),
        ('parse guard', 0, '8617476305603968319 319926'),
        ('chain64 loop64', 2, '5808240000'),
        ('chain1024 loop1024', 2, '91824615000'),
    ]:
        group = names.split()
        if group[0] in ('parse', 'chain64'):
            rng.seed(30723)
        if group[0] == 'aosu':
            # Four folded constant-input binaries were discarded in the first run.
            for _ in range(12):
                rng.shuffle(list(range(4)))
        keys = [f'{s}.{m}' for s in group for m in ['release', 'dev']]
        if group[0] in ('aos', 'aosu'):
            keys.append(group[0] + '.clang')
        times = {key: [] for key in keys}
        for i in range(12):
            rng.shuffle(keys)
            for key in keys:
                start = time.perf_counter_ns()
                actual = sp.check_output(['./' + key] + ['x'] * extra, cwd=tmp, timeout=20).strip().decode()
                ms = (time.perf_counter_ns() - start) / 1e6
                if actual != expected and not (group[0] == 'aos' and
                        struct.pack('f', float(actual)) == struct.pack('f', float(expected))):
                    raise ValueError((key, expected, actual))
                if i:
                    times[key].append(round(ms, 4))
        for key, values in times.items():
            out.writerow([*key.split('.'), *values])


if __name__ == '__main__':
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    with tempfile.TemporaryDirectory(dir=Path.cwd()) as temp:
        build(Path(sys.argv[1]).resolve(), Path(temp))
        sample(Path(temp), int(sys.argv[2]))
