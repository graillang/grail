"""Grail check and codegen snapshots; executable fragments, not a compiler or Miri."""
import os
from itertools import product
from pathlib import Path
import re
import subprocess
import tempfile


ROOT = Path.cwd()
DEFAULT = ROOT / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'
GRAIL = Path(os.environ.get('GRAIL', DEFAULT)).absolute()
os.environ['GRAIL_HOME'] = str(Path(os.environ.get('GRAIL_HOME', ROOT)).absolute())
os.environ.setdefault('GRAIL_JOBS', '2')


def require(test, why):
    if not test:
        raise SystemExit(why)


def invoke(*args, error=''):
    p = subprocess.run([GRAIL, *args], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                       timeout=60, text=True)
    errors = re.findall(r'^error(?:\[E\d+\])?: (.*)', p.stdout, re.M)
    ok = len(errors) == 1 and error in errors[0] if error else not errors
    require(ok and p.returncode == int(bool(error)), f'{args}: expected {error or "ok"}\n{p.stdout}')
    return p.stdout.strip()


def cases():
    gate = 'a raw pointer operation needs an unsafe block: '
    yield 'fn f(p: *u64) -> u64 { p.* } fn main() {}', gate + 'read'
    yield 'fn f(p: *mut u64) { p.* = 2; } fn main() {}', gate + 'write'
    yield 'fn main() { p := alloc(u64, 1); }', gate + 'alloc'
    yield 'fn main() { x := 0; a := from_exposed<u64>(x); }', gate + 'from_exposed'
    yield 'unsafe fn f(p: *u64) -> u64 { p.* } fn main() {}', ''
    yield 'unsafe fn f<a>(p: *mut u64, a: &a u64) -> &a u64 { p.as_ref() } fn main() {}', ''
    pair = 'fn f(x: &mut u64, y: &u64) { x.* = y.*; } '
    yield pair + 'fn main() { mut x := 1; f(&mut x, &x); }', 'borrow conflicts'
    yield 'fn main() { mut v := u64[1]; v.push(v.len()); }', ''
    yield 'fn g(v: &mut u64[], x: u64) { v.push(x); } fn main() { mut v := u64[1]; g(&mut v, v.len()); }', ''
    v = 'mut v := u64[1, 2]; '
    for body, err in [
        (v + 'p := &v[0]; v.drop(); println(p.*);', 'drop of moved'),
        (v + 'p := (&v[0]).ptr(); v.drop(); println(p.*);', ''),
        (v + 'p := &mut v[0]; v.push(3); p.* = 8;', 'borrowed exclusively'),
        (v + 'p := (&mut v[0]).mut_ptr(); v.push(3); p.* = 8;', ''),
        ('x := 7; p := (&x).mut_ptr();', '`mut_ptr` needs'),
        ('x := 7; p := (&x).ptr(); p.* = 8;', 'write needs a *mut'),
        ('mut x: u64; println(x);', 'use of moved, borrowed'),
        ('a := 0; q := from_exposed<u64>(a); println(q.*);', ''),
        ('p := alloc(f32, 1); x := p.*;', 'do not reinterpret a float'),
    ]:
        yield 'fn main() { unsafe { ' + body + ' } }', err
    for body, err in [
        ('p.write(1); println(p.read()); p.free();', ''),
        ('p.write("abc");', ''), ('p.* = "abc";', 'type mismatch'),
        ('r := p.as_ref();', 'only the returned value'),
        ('x := p.addr(); q := from_exposed<u64>(x); q.* = 2; p.free();', ''),
        ('q := p.cast(u8).add(1).cast(u32); println(q.*);', ''),
        ('println(p.add(1).*);', ''), ('p.free(); println(p.*);', ''),
        ('p.free(); p.free();', ''), ('println(p.*); p.free();', ''),
        ('println(p.read_unaligned());', 'not read_unaligned'),
        ('println(p.read_volatile());', 'not read_volatile'),
        ('p.write_volatile(2);', 'not write_volatile'),
    ]:
        yield 'fn main() { unsafe { p := alloc(u64, 1); ' + body + ' } }', err


NARROW = """fn narrow(v: &[u8]) -> u8 { unsafe { (&v[0]).ptr().* } }
fn regular(v: &[u8]) -> u8 { (&v[0]).* }
fn main() { v := u8[42]; println(narrow(&v)); println(regular(&v)); }"""
SIGNATURES = """fn audit(x: &mut u64, y: &u64, p: *mut u64) { x.* = y.*; unsafe { p.* = 2; } }
fn vec(v: &mut u64[]) { v.push(3); }
fn view(v: &mut [u64], y: &[u64]) { v[0] = y[0]; }
fn main() { mut x := 0; y := 1; unsafe { p := alloc(u64, 1); audit(&mut x, &y, p); p.free(); } mut v := u64[1]; vec(&mut v); t := u64[1]; view(&mut v[..], &t); }"""
FACTS = """fn grow(v: &mut u64[]) { v.push(3); }
fn scan(xs: u64[], n: u64) -> u64 { mut v := xs; mut s := 0; for i in n { s += v[i]; } return s; }
fn change(xs: u64[], n: u64) -> u64 { mut v := xs; mut s := 0; for i in n { grow(&mut v); s += v[i]; } return s; }
fn stable(v: &mut u64[], i: u64) -> u64 { if i < v.len() { return v[i]; } return 0; }
fn lent(v: &mut u64[], i: u64) -> u64 { if i < v.len() { grow(&mut v); return v[i]; } return 0; }
fn hazard(n: u64) -> u64 { mut v := u64[1]; mut s := 0; unsafe { p := (&mut v).mut_ptr(); for i in n { p.write(u64[5, 6]); s += v[0]; } } return s; }
fn assign(n: u64) -> u64 { mut v := u64[1]; mut s := 0; for i in n { v = u64[5, 6]; s += v[0]; } return s; }
fn main() { println(hazard(2)); println(assign(2)); mut v := u64[1]; println(stable(&mut v, 0)); println(lent(&mut v, 0)); println(scan(u64[1], 1)); println(change(u64[1], 1)); }"""


def baseline():
    require(invoke('--version') == 'grail 0.6.0', 'wrong Grail version')
    programs = list(cases())
    for i, (code, error) in enumerate(programs):
        f = Path(f'p{i}.grl')
        f.write_text(code + '\n')
        invoke('check', f, error=error)
    print(f'grail 0.6.0: {len(programs)} checks; drop/grow through live raw alias and wrong write accepted')
    Path('p.grl').write_text(NARROW + '\n')
    invoke('out.s', 'p.grl')
    asm = Path('out.s').read_text()
    tag = 'call rt_slotb\nmovq $1,%rcx\nshlq $63,%rcx\norq %rcx,%rax\n'
    for name, mask in [('narrow', ''), ('regular', 'movq %rax,%rcx\nshrq $63,%rcx\ntestq %rcx,%rcx\n')]:
        body = asm.split(f'\nf_main_{name}:\n')[1].split('.size')[0]
        load = 'movzbq (%rax),%rax'
        sequence = 'shlq $1,%rax\nshrq $1,%rax\n' if mask else tag
        require(tag + mask in body and sequence + load in body, f'{name} tag handling changed')
    print('x86 byte load: bit 63 set via .ptr(), cleared via reference')
    for name, code in [('sig', SIGNATURES), ('facts', FACTS)]:
        Path('p.grl').write_text(code + '\n')
        invoke('--backend=llvm', name + '.s', 'p.grl')
    sig = Path('sig.s.ll').read_text()
    for name, args in [('audit', 'ptr noalias %a0, ptr %a1, i64 %a2'), ('vec', 'ptr noalias %a0'),
                       ('view', 'i64 %a0, i64 %a1')]:
        require(f'define internal i64 @"f_main_{name}"({args})' in sig, name)
    ir = Path('facts.s.ll').read_text()

    def ir_body(name):
        return ir.split(f'define internal i64 @"f_main_{name}"(')[1].split('\n}')[0]

    call = 'call i64 @"f_main_grow"'
    stable, lent = ir_body('stable'), ir_body('lent')
    require('"rt_fail"' not in stable and stable.count('icmp ult') == 1, stable)
    require(lent.count('icmp ult') == 2 and lent.index(call) < lent.rindex('icmp ult')
            < lent.index('"rt_fail"'), lent)
    for name in ('scan', 'change'):
        loop = ir_body(name)
        fields = re.findall(r'load (ptr|i64), .*? !tbaa !1,', loop)
        if name == 'scan':
            head = re.search(r'^b_Lmain_\w+:', loop, re.M)
            require(head and fields == ['ptr', 'i64'] and head.end() < loop.index('!tbaa !1')
                    and loop.rindex('!tbaa !1') < loop.index('icmp uge'), loop)
        else:
            require(fields == ['i64', 'ptr'] and loop.index(call) < loop.index('!tbaa !1'), loop)
    for name, expect in [('hazard', 2), ('assign', 0)]:
        loop = ir_body(name)
        cond = loop.index('icmp uge')
        head = loop[loop.rindex('\nb_', 0, cond):cond]
        require(head.count('!tbaa !1') == expect, f'{name} loop head changed')
    raw = re.search(r'store i64 %t\d+, ptr %t\d+, align 1, !dbg', ir_body('hazard'))
    require(raw and '!tbaa !1' in ir_body('hazard')[raw.end():], 'raw store reload changed')
    print('LLVM: noalias on exclusive refs only; growth rechecks bound, reloads descriptor')
    print('LLVM: raw slot write still gets loop-head descriptor loads; body reloads')


# One scalar, an unprotected `&mut` child C of raw parent P, no interior mutability.
# c/C child read/write, p/P parent read/write; a retag precedes event 0 and the
# child is used last. tree = Tree Borrows Reserved/Active/Frozen/Disabled.
def aliases(trace, policy):
    state = 'reserved' if policy == 'tree' else 'active'
    for op in trace:
        if policy == 'plain':
            continue
        if op in 'cC':
            if state == 'dead' or (op == 'C' and state == 'frozen'):
                return False
            state = 'active' if op == 'C' else state
        elif op == 'P' or policy != 'tree':
            state = 'dead'
        elif state == 'active':
            state = 'frozen'
    return True


def compare():
    policies = ('plain', 'stack', 'tree', 'lease')
    for t, expected in [('pC', '1010'), ('CpC', '1000'), ('Cpc', '1010'), ('Pc', '1000'),
                        ('cC', '1111')]:
        require(''.join(str(int(aliases(t, p))) for p in policies) == expected, t)
    traces = [''.join(t) + end for t in product('cCpP', repeat=3) for end in 'cC']
    totals = [sum(aliases(t, p) for t in traces) for p in policies]
    require(totals == [128, 16, 46, 16], str(totals))
    print(f'local child: plain/stack/tree/lease {totals} of {len(traces)}')

    # Call f(x, q) where q is independent, never derived from x. Two byte cells.
    # Separately test LLVM's modified-location condition and a store/load rewrite.
    accepted = conflicts = wrong = 0
    for q, ops in product(range(2), product('xXqQ', repeat=3)):
        seen = [set(), set()]
        modified = set()
        mem = [0, 0]
        cached = 0
        differs = False
        for step, op in enumerate(ops, 1):
            i = 0 if op.lower() == 'x' else q
            seen[i].add(op.lower())
            if op.isupper():
                mem[i] = step
                modified.add(i)
            if op == 'X':
                cached = step
            if op == 'x' and cached and cached != mem[i]:
                differs = True
        conflict = any(len(seen[i]) > 1 for i in modified)
        lease = q != 0 or 'q' not in seen[0]
        require(not lease or not (conflict or differs), str((q, ops)))
        accepted += lease
        conflicts += conflict
        wrong += differs
    require((accepted, conflicts, wrong) == (72, 42, 1), 'call trace mismatch')
    print(f'calls: lease {accepted}/128 ({128 - accepted - conflicts} read-only aliases refused); '
          f'plain {conflicts} noalias conflicts, {wrong} stale forwarding')


# One 8-byte slot at a fixed aligned base. Reuse changes generation, not address.
# Handles are (generation, lease ID, offset). A missing generation = address only.
def shadow():
    generation = 1
    init = set()
    # Direct children of root only. Each range is [start, stop).
    loans = {0: (0, 8, True)}

    def access(p, width, write=False, unaligned=False):
        gen, tag, pos = p
        if gen != generation or tag not in loans:
            return 'stale'
        lo, hi, writable = loans[tag]
        if not lo <= pos <= hi - width:
            return 'bounds'
        if not unaligned and pos % width:
            return 'alignment'
        if write and not writable:
            return 'permission'
        for k, (a, b, unique) in loans.items():
            if k and k != tag and pos < b and a < pos + width and (unique or write):
                return 'alias'
        cells = set(range(pos, pos + width))
        if write:
            init.update(cells)
        return 'ok' if cells <= init else 'uninit'

    p = (1, 0, 0)
    got = [access(p, 2, True), access(p, 4), access(p, 8, True),
           access((1, 0, 1), 4), access((1, 0, 1), 4, unaligned=True),
           access((1, 0, 8), 1), access((None, 0, 0), 1)]
    loans[1] = (0, 4, True)
    child = (1, 1, 0)
    got += [access(p, 1), access(child, 4, True), access((1, 1, 4), 1),
            access((1, 0, 4), 4, True)]
    del loans[1]
    loans[2] = (0, 4, False)
    got += [access(child, 1), access(p, 4), access(p, 4, True), access((1, 2, 0), 1, True)]
    del loans[2]
    got.append(access(p, 8, True))
    generation += 1
    init.clear()
    got += [access(p, 1), access((2, 0, 0), 1, True)]
    want = ('ok uninit ok alignment ok bounds stale alias ok bounds ok stale ok alias '
            'permission ok stale ok').split()
    require(got == want, f'bad shadow outcomes: {got}')
    print(f'shadow: {len(got)} range, alignment, initialization, alias and reuse checks')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as d:
        os.environ.update(TMPDIR=d, GRAIL_CACHE_DIR=str(Path(d) / 'cache'))
        os.chdir(d)
        baseline()
    compare()
    shadow()
