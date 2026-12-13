"""Offline checker probes. No test binary is linked or executed."""
import os
import re
import subprocess
import tempfile
from pathlib import Path

TARGET = 'x86_64-unknown-linux-gnu'
RUSTUP = Path(os.environ.get('RUSTUP_HOME', Path.home() / '.rustup'))
PRIVATE = Path('research/experiments/rust_next20/.work/rustup')
NIGHTLY = PRIVATE / 'toolchains' / f'nightly-2026-10-29-{TARGET}' / 'bin/rustc'
GRAIL = os.environ['GRAIL']
SUSPENDED = 'reference is suspended or expired'
EDGE = 'loop backedge consumes entry storage'


def cases():
    # Name, Grail, Rust, expected Grail diagnostic, Rust default and Polonius codes.
    g = 'fn pick<a>(x: &a mut u64, b: bool) -> &a mut u64 { v := &mut x.*; '
    r = 'fn pick(x: &mut u64, b: bool) -> &mut u64 { let v = &mut *x; '
    for first, last, error in [('v', 'x', ''), ('x', 'v', SUSPENDED)]:
        arms = f'if b {{ return {first}; }} return {last}; }}'
        yield 'first ' + first, g + arms, r + arms, error, 'E0505' if first == 'v' else 'E0499', ''
    yield ('!return', g + 'if b { x.* = 1; return v; } return x; }',
           r + 'if b { *x = 1; return v; } return x; }', SUSPENDED, 'E0505+E0506', 'E0506')

    g = 'fn p(x: &mut u64, b: bool) { v := &mut x.*; if b { v.* = 7; } else { x.* = 8; } '
    r = 'fn p(x: &mut u64, b: bool) { let v = &mut *x; if b { *v = 7; } else { *x = 8; } '
    yield ('sunk', g.replace('v := &mut x.*; if b {', 'if b { v := &mut x.*;') + 'x.* = 9; }',
           r.replace('let v = &mut *x; if b {', 'if b { let v = &mut *x;') + '*x = 9; }', '', '', '')
    yield 'rejoin', g + 'x.* = 9; }', r + '*x = 9; }', SUSPENDED, '', ''
    yield '!rejoin', g + 'v.* = 9; }', r + '*v = 9; }', SUSPENDED, 'E0506', 'E0506'

    g = '''use core;
use order;
use btree;
fn get<a>(m: &a mut btree::BTreeMap<u64,u64>, k: u64) -> &a mut u64 {
'''
    r = 'fn get(m: &mut std::collections::BTreeMap<u64,u64>, k:u64) -> &mut u64 {\n'
    for bad in [False, True]:
        hit = '{ m.insert(k,0); return v; }' if bad else '{ return v; }'
        miss = 'm.insert(k,0); return m.get_mut(&k)!;'
        early = 'if let Some(v) = m.get_mut(&k) ' + hit
        for label, body in [
            ('match', 'match m.get_mut(&k) {\nSome(v) => ' + hit + ',\nNone => { ' + miss + ' } }'),
            ('if-let', early + '\n' + miss),
            ('retry', 'loop { ' + early + '\nm.insert(k,0); }'),
        ]:
            body += ' }'
            yield (('!' if bad else '') + label, g + body, r + body.replace('!;', '.unwrap();'),
                   SUSPENDED if bad or label == 'match' else '', 'E0499', 'E0499' if bad else '')

    g = """struct Cell<a> { r: &a u64 }
fn p(n: u64) -> u64 {
    mut x := 0; y := 1; mut cell := Cell { r: &y }; mut total := 0;
    for i in n { total = total ^ cell.r.*; x = i; cell = Cell { r: &x }; }
    return total ^ cell.r.*;
}"""
    r = """struct Cell<'a> { r: &'a u64 }
fn p(n: u64) -> u64 {
    let mut x = 0; let y = 1; let mut cell = Cell { r: &y }; let mut total = 0;
    for i in 0..n { total = total ^ *cell.r; x = i; cell = Cell { r: &x }; }
    total ^ *cell.r
}"""
    yield 'replace', g, r, EDGE, '', ''
    yield ('field only', g.replace('cell = Cell { r: &x }', 'cell.r = &x'),
           r.replace('cell = Cell { r: &x }', 'cell.r = &x'), EDGE, 'E0506', 'E0506')
    yield ('!backedge', g.replace('total = total ^ cell.r.*; x = i;', 'x = i; total = total ^ cell.r.*;'),
           r.replace('total = total ^ *cell.r; x = i;', 'x = i; total = total ^ *cell.r;'),
           EDGE, 'E0506', 'E0506')

    g = 'fn audit(x: &mut u64, y: &u64) { x.* = y.*; }\nfn main() { mut x := 0; y := 1; audit(&mut x,&y); }'
    r = 'fn audit(x: &mut u64, y: &u64) { *x = *y; }\nfn main() { let mut x=0; let y=1; audit(&mut x,&y); }'
    yield 'separate', g, r, '', '', ''
    yield ('!alias', g.replace('x,&y', 'x,&x'), r.replace('x,&y', 'x,&x'),
           'borrow conflicts with active access', 'E0502', 'E0502')


def invoke(cmd, expected='', where='', site=''):
    p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                       text=True, timeout=60)
    log = p.stdout
    ok = p.returncode == 0
    if expected:
        if cmd[0] == GRAIL:
            errors = re.findall(r'^error(?:\[E\d+\])?: (.*)', log, re.M)
            ok = len(errors) == 1 and errors[0].startswith(expected) and site in log
        else:
            ok = set(re.findall(r'^error\[(E\d+)\]', log, re.M)) == set(expected.split('+'))
        ok = ok and p.returncode == 1
    if not ok:
        raise SystemExit(f'{where} {cmd}: expected {expected or "success"}\n{log}')
    return log.strip()


def matrix(stable, nightly):
    gv = invoke([GRAIL, '--version'])
    sv = invoke([stable, '-V'])
    if gv != 'grail 0.6.0' or '88d9e12ae' not in sv:
        raise SystemExit(f'unexpected baseline: {gv}, {sv}')
    print(gv, '/', sv)
    configs = [[stable]]
    if nightly.is_file():
        nv = invoke([nightly, '-V'])
        if '92ffebece' not in nv:
            raise SystemExit(f'unexpected nightly: {nv}')
        print(nv, '(-Znext-solver=no; -Zpolonius=no / next)')
        configs.extend([nightly, '-Znext-solver=no', '-Zpolonius=' + mode] for mode in ('no', 'next'))
    else:
        print('SKIP nightly: pinned rustc absent')
    print('! = invalid    Grail stable' + ('   no next' if len(configs) > 1 else ''))
    for name, g, r, error, legacy, polonius in cases():
        if 'fn main()' not in g:
            g += '\nfn main() {}'
        Path('probe.grl').write_text(g + '\n')
        Path('probe.rs').write_text(r + '\n')
        site = {'match': 'None =>', '!match': 'Some(v) =>'}.get(name, '')
        invoke([GRAIL, 'check', 'probe.grl'], error, name, site)
        results = [{SUSPENDED: 'susp', EDGE: 'edge', '': 'ok'}.get(error, 'alias')]
        for flags, code in zip(configs, (legacy, legacy, polonius)):
            invoke(flags + ['--crate-type=lib', '--edition=2024', '--emit=metadata',
                            '-Awarnings', 'probe.rs'], code, name)
            results.append(('both' if '+' in code else code) or 'ok')
        print(f'{name:14}', ' '.join(f'{x:>5}' for x in results))
        if name == 'separate':
            invoke([GRAIL, '--backend=llvm', 'out.s', 'probe.grl'])
            ir = Path('out.s.ll').read_text()
            if not re.search(r'^define .*@"f_main_audit"\(ptr noalias %a0, ptr %a1\)', ir, re.M):
                raise SystemExit('LLVM exclusive/shared signature changed')
    print('LLVM audit: &mut ptr noalias, & ptr (compile only)')


if __name__ == '__main__':
    tools = RUSTUP / 'toolchains'
    stable = tools / f'1.98.0-{TARGET}' / 'bin/rustc'
    if not stable.is_file():
        stable = tools / f'stable-{TARGET}' / 'bin/rustc'
    nightly = NIGHTLY.absolute()
    stable = stable.absolute()
    with tempfile.TemporaryDirectory() as scratch:
        os.environ.update(TMPDIR=scratch, GRAIL_CACHE_DIR=str(Path(scratch) / 'store'))
        os.chdir(scratch)
        matrix(stable, nightly)
