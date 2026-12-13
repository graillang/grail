"""Compile only. Check higher-order effect substitution separately from Grail."""

import os
import re
import subprocess
import tempfile
from itertools import product
from pathlib import Path


def require(ok, detail):
    if not ok:
        raise AssertionError(detail)


def compile_case(root, name, source, reject=None, assembly=False):
    work = root / name
    work.mkdir()
    (work / 'probe.grl').write_text(source)
    mode = ['--target', 'x86_64'] if assembly else ['check', '--no-cache']
    mode.append('--overflow=checked')
    if assembly:
        mode.append('probe.s')
    p = subprocess.run([os.environ['GRAIL'], *mode, 'probe.grl'],
                       env=dict(os.environ, GRAIL_CACHE_DIR=str(root / 'cache')),
                       cwd=work, capture_output=True, text=True, timeout=60)
    log = p.stdout + p.stderr
    expected = p.returncode == 0 if reject is None else (
        p.returncode == 1 and re.search('^error: ' + reject, log, re.M))
    require(expected, f'{name} exited {p.returncode}, expected {reject or "success"}\n{log}')
    return (work / 'probe.s').read_text() if assembly else ''


ERASED = 'fn apply(f: fn(u64) -> u64, x: u64) -> u64 { return f(x); }'
STATIC = """
interface Op { fn act(&self, x: u64) -> u64; }
fn visit<T: Op>(arg: T, x: u64) -> u64 { return arg.act(x); }
"""
GROW = 'mut b := u64[]; b.push(x); return b.len();'


def op(name, body):
    return f"""
struct {name} {{ v: u64 }}
impl Op for {name} {{ fn act(&self, x: u64) -> u64 {{ {body} }} }}
"""


def claims(root):
    leaves = f"""
@no_alloc @no_panic @no_block
fn quiet(x: u64) -> u64 {{ return x; }}
fn loud(x: u64) -> u64 {{ {GROW} }}
"""

    def client(expr, wrapper=ERASED, claim='no_alloc'):
        return leaves + wrapper + f"""
@{claim}
fn client(x: u64) -> u64 {{ return {expr}; }}
fn main() -> u64 {{ return client(3); }}
"""

    alloc = '`@no_alloc` function `client` .*client -> '
    compile_case(root, 'direct', client('quiet(x)'))
    compile_case(root, 'alloc', client('loud(x)'), alloc + 'loud -> rt_new -> rt_alloc')
    compile_case(root, 'unused', client('apply(loud, x)', ERASED.replace('f(x)', 'x')))
    indirect = ', which makes an indirect call .*target is a function value'
    for claim in ('no_alloc', 'no_panic', 'no_block'):
        compile_case(root, claim, client('apply(quiet, x)', claim=claim),
                     f'`@{claim}` function `client` .*client -> apply' + indirect)
    typed = 'fn apply<T>(f: fn(T) -> T, x: T) -> T { return f(x); }'
    compile_case(root, 'typed', client('apply(quiet, x)', typed), alloc + 'apply<u64>' + indirect)

    mixed = STATIC + op('Calm', 'return x;') + op('Loud', GROW) + """
@no_alloc
fn client(x: u64) -> u64 { return visit(Calm { v: 0 }, x); }
fn main() -> u64 { return visit(Loud { v: 0 }, client(3)); }
"""
    compile_case(root, 'mixed', mixed)
    path = 'visit<Loud> -> act -> rt_new -> rt_alloc'
    swapped = mixed.replace('visit(Loud', 'visit(Calm').replace('visit(Calm', 'visit(Loud', 1)
    compile_case(root, 'specific', swapped, alloc + path)
    compile_case(root, 'blanket', mixed.replace('fn visit', '@no_alloc\nfn visit'),
                 '`@no_alloc` function `visit<Loud>` .*' + path)
    cleanup = 'impl Drop for Calm { fn drop(&mut self) { mut b := u64[]; b.push(self.v); } }'
    compile_case(root, 'cleanup', mixed + cleanup, alloc + '.* -> drop -> rt_new -> rt_alloc')

    pick = """
@no_panic
fn pick(v: &u64[], i: u64) -> u64 { return v[i]; }
fn main() -> u64 { v := u64[1]; return pick(&v, 0); }
"""
    compile_case(root, 'trap', pick, '`@no_panic` function `pick` .*pick -> rt_slot -> rt_fail')
    compile_case(root, 'refined', pick.replace('i: u64', 'i: u64 where i < v.len()'))
    compile_case(root, 'allocation_only', pick.replace('no_panic', 'no_alloc'))
    print('Grail: direct quiet / unused loud accepted; erased quiet refused for alloc, panic, block;'
          ' apply<u64> still indirect')
    print('Grail: mixed static accepted; loud, blanket claim and allocating Drop refused;'
          ' index passes no_alloc, needs proof for no_panic')


def count_wrappers(root, n):
    source = STATIC + ERASED + '\n'
    calls = 'mut x := 0;\n'
    for i in range(n):
        source += f'fn cb{i}(x: u64) -> u64 {{ return x ^ {i}; }}\n'
        source += op(f'C{i}', f'return cb{i}(x);')
        calls += f'x = apply(cb{i}, x); x = visit(C{i} {{ v: 0 }}, x);\n'
    source += 'fn main() -> u64 {\n' + calls + 'return x; }\n'
    asm = compile_case(root, f'scale{n}', source, assembly=True)
    labels = re.findall(r'^f_main_(\w+)(?:\$[0-9a-f]+)?:$', asm, re.M)
    counts = labels.count('apply'), labels.count('visit')
    require(counts == (1, n), (n, counts))
    body = asm.split('\nf_main_apply:\n')[1].split('.size f_main_apply,')[0]
    require('call *%rax' in body, 'expected indirect x86 call in apply')
    return f'n={n}: {counts[0]}/{counts[1]}'


# Independent of Grail syntax. Two effect parameters on an owned callback:
# E on invocation, D on disposal. An omitted bound means top, never empty.
ALLOC, PANIC, BLOCK = 1, 2, 4
TOP = ALLOC | PANIC | BLOCK
ROWS = range(TOP + 1)
INPUTS = list(product(ROWS, repeat=2))


def fits(actual, limit):
    return actual & ~limit == 0


def bound(row):
    return TOP if row is None else row


# Symbolic summaries at an API boundary; local checks survive substitution.
SUMMARY = {
    'apply': lambda e, d: e | d,
    'discard': lambda e, d: d,
    'index': lambda e, d: e | d | PANIC,
    'opaque': lambda e, d: e | d | bound(None),
}


def replaces(new, old):
    # A replacement must take at least the old domain, and may promise fewer
    # effects at *each* input, not just at the maximal callback.
    body, call_cap, drop_cap = new
    spec, e_max, d_max = old
    return (fits(e_max, call_cap) and fits(d_max, drop_cap) and
            all(fits(SUMMARY[body](e, d), SUMMARY[spec](e, d))
                for e, d in INPUTS if fits(e, e_max) and fits(d, d_max)))


def observations(body, e, d):
    # Concrete possible events, not the symbolic formulas. The index can
    # trap before invocation; an unsummarized helper can do anything.
    yield d
    if body != 'discard':
        yield e
    if body == 'index':
        yield PANIC
    if body == 'opaque':
        yield from ROWS


def model():
    # Oracle: encode all accepted (callback, caller budget) contexts as bits.
    # A replacement must not break a single previously valid context.
    contexts = {}
    losses = {'erased': 0, 'charge-unused': 0}
    for body in SUMMARY:
        legal = {}
        for i, (e, d) in enumerate(INPUTS):
            mask = 0
            for budget in ROWS:
                safe = all((event | budget) == budget for event in observations(body, e, d))
                predicted = fits(SUMMARY[body](e, d), budget)
                require(predicted == safe, (body, e, d, budget))
                if safe:
                    mask |= 1 << (8 * i + budget)
                    if body == 'apply' and not fits(TOP, budget):
                        losses['erased'] += 1
                    if body == 'discard' and not fits(e | d, budget):
                        losses['charge-unused'] += 1
            legal[e, d] = mask
        for call_cap, drop_cap in INPUTS:
            contexts[body, call_cap, drop_cap] = sum(
                mask for (e, d), mask in legal.items()
                if (e | call_cap) == call_cap and (d | drop_cap) == drop_cap)

    for new, old in product(contexts, repeat=2):
        require(replaces(new, old) == fits(contexts[old], contexts[new]), (new, old))
    apply = ('apply', TOP, TOP)
    require(not replaces(('apply', 0, TOP), apply), 'narrower callback domain')
    require(not replaces(apply, ('discard', TOP, TOP)), 'same worst case hides extra invocation')
    require(replaces(('discard', TOP, TOP), apply), 'wider guarantee should substitute')
    require(SUMMARY['apply'](bound(None), 0) == TOP, 'missing invoke summary')
    require(SUMMARY['discard'](0, bound(None)) == TOP, 'missing drop summary')
    require(losses == {'erased': 61, 'charge-unused': 91}, losses)
    print(f'Model: {len(contexts)**2} ordered substitutions match context oracle; '
          f"safe contexts lost to erasure: {losses['erased']}, charging unused: {losses['charge-unused']}")


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        claims(Path(tmp))
        print('Emitted wrappers (erased/static):', '; '.join(count_wrappers(Path(tmp), n) for n in (1, 8)))
    model()
