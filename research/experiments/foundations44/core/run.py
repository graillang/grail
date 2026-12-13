"""Check the release without running any Grail or Rust program. Execute only model IR."""

import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Optional


DEFAULT = ('dist/release-v0.6.0-01a26d93/linux-x86_64/'
           'grail-0.6.0-linux-x86_64-compiler')


def require(ok, detail):
    if not ok:
        raise AssertionError(detail)


def inventory(work):
    exe = Path(os.environ.get('GRAIL', DEFAULT)).resolve()
    env = dict(os.environ, GRAIL_CACHE_DIR=str(work / 'cache'))
    env.setdefault('GRAIL_HOME', str(Path.cwd()))
    env.setdefault('GRAIL_JOBS', '2')

    def probe(src, reject='', asm=False):
        (work / 'p.grl').write_text(src)
        mode = ['--target', 'x86_64', 'p.s'] if asm else ['check', '--no-cache']
        p = subprocess.run([exe, *mode[:2], '--overflow=checked', *mode[2:], 'p.grl'],
                           env=env, cwd=work, capture_output=True, text=True, timeout=60)
        log = p.stdout + p.stderr
        require(p.returncode == int(bool(reject)) and reject in log, (src, p.returncode, log))
        return (work / 'p.s').read_text() if asm else ''

    probe("""struct Bad { n: u64 }
fn read() -> Bad!u64 { return Bad { n: 0 }; }
fn work() -> Bad!u64 { x := read()?; return x; }
fn main() { work(); }""")
    probe("""struct Count { n: u64 }
impl Count { fn next(&mut self) -> u64? {
    if self.n == 0 { return None; } self.n = 0; return Some(1); } }
fn main() { c := Count { n: 1 }; for i in c { println(i); } }""")
    probe('use authority; fn ok(a: &authority::Authority) -> bool { return a.can_read(); } fn main() {}')
    probe('use host; @no_block fn main() { host::yield_now(); }')
    probe('use host; @no_block fn main() { host::sleep_ms(1); }', 'can block: it calls main')
    probe('use host; @deterministic fn main() -> u64 { return host::now_ns(); }', 'main -> f_host_now_ns')
    probe('@no_suspend fn main() {}', 'unknown compile-time form')
    probe('async fn main() {}', 'found `async`')
    probe('fn main() { yield 1; }', 'undefined name `yield`')
    probe('effect Ask { fn get() -> u64; } fn main() {}', 'found `effect`')
    print('0.6.0: ? + discard, next, grant, no_block/yield_now pass; sleep, clock and 4 new forms refused')

    for claim, body, root in [
        ('no_alloc', 'mut b := u64[]; b.push(self.x);', 'rt_new'),
        ('no_panic', 'assert(self.x == 0);', 'rt_abort'),
        ('deterministic', 'println(self.x);', 'rt_print_number'),
        ('no_block', 'host::sleep_ms(self.x);', 'f_host_sleep_ms'),
    ]:
        src = f"""use host;
struct Token {{ x: u64 }}
impl Drop for Token {{ fn drop(&mut self) {{ {body} }} }}
@{claim}
fn sink(f: Fn() -> u64) -> u64 {{ return 0; }}
fn main() -> u64 {{ t := Token {{ x: 1 }}; return sink(|| t.x); }}
"""
        probe(src.replace('Fn() -> u64', 'Token').replace('|| t.x', 't'), 'drop -> ' + root)
        probe(src)  # Defect: the same destructor is behind the closure slot.
        asm = probe(src, asm=True)
        root = 'rt_trap' if claim == 'no_panic' else root
        chain = (r'_drop:\n.*?call ' + root + r'\n.*?f_main_sink:\n.*?call (\.D\w+)\n'
                 r'.*?f_main_main:\n.*?leaq (\.P\w+)\(%rip\).*?call f_main_sink\n'
                 r'.*?\n\1:\n.*?movq 8\(%r12\),%rax\ncall \*%rax\n'
                 r'.*?\n(\.P\w+):\n.*?call f_\.impl\$main\$Drop\$\w+_drop\n'
                 r'.*?\n(\.D\w+):\n.*?call \3\n.*?\n\2:\n.*?call \4\n')
        require(re.search(chain, asm, re.S), (claim, 'inspect closure drop assembly'))
    print('DEFECT: 4/4 loud drops rejected directly, 4/4 accepted via owned Fn; x86 slot chains present')


def rust(work):
    if not shutil.which('rustc'):
        print('Rust: SKIP (no rustc)')
        return
    for holder in ('Arc', 'Rc'):
        (work / 'lib.rs').write_text('''
use std::{sync::Arc, rc::Rc, future::Future};
async fn load(read: impl Fn() -> Result<u64, ()>, wait: impl Future<Output=Result<u64, ()>>)
              -> Result<u64, ()> {
    let ticket = HOLDER::new(read()?);
    Ok(*ticket ^ wait.await?)
}
fn send<T: Send>(_: T) {}
fn test() { send(load(|| Ok(5), async { Ok(3) })); }
'''.replace('HOLDER', holder))
        p = subprocess.run(['rustc', '--edition=2021', '--crate-type=lib', '--emit=metadata',
                            'lib.rs'], cwd=work, text=True, capture_output=True, timeout=30)
        require(p.returncode == (holder == 'Rc') and
                (holder == 'Arc' or 'cannot be sent between threads' in p.stderr), p.stderr)
    print('Rust: Send future with live ticket: Arc accepted, Rc rejected')


# One u64 accumulator, one optional ticket. R is Result<u64,u64>, never an untagged union.
OPS = {  # in, out, control
    'clock': ('U', 'U', 'tail'), 'reserve': ('U', 'R', 'tail'),
    'digit': ('U', 'R', 'local'), '?': ('R', 'U', 'abort'),
    'inc': ('U', 'U', 'local'), 'yield': ('U', 'U', 'once'),
    'read': ('U', 'R', 'tail'), 'wait': ('U', 'R', 'once'), 'xor': ('U', 'U', 'local'),
}
PROGRAMS = {'arena': 'clock reserve ?', 'parse': 'digit ? inc',
            'pair': 'yield inc yield', 'load': 'read ? wait ? xor'}


def lower(source, target):
    ty, row, code = 'U', {}, []
    for op in source.split():
        arg, ty2, mode = OPS[op]
        require(ty == arg, (op, ty))
        ty = ty2
        if mode == 'once':
            code.append(('save', op))  # PC + live u64 in caller's reusable frame
        if target != 'dedicated' and mode != 'local':
            slot = row.setdefault(op, len(row))
            if target == 'open':
                code.append(('slot', slot))  # indirect call instead of a direct one
        code.append((mode, op))
    require(ty == 'U', 'unhandled Result')
    return code + [('return', '')], row


def ok(x):
    return 'Ok', x


def err(x):
    return 'Err', x


def handlers(tick, grant, ready):
    return {'clock': lambda _: tick, 'reserve': lambda n: ok(n) if n <= 8 else err(8),
            '?': err, 'read': lambda key: ok(key) if grant else err(1),
            'wait': lambda _: ok(3) if ready else err(2), 'yield': lambda x: x}


class Frame:
    saved: Optional[tuple] = None

    def take(self):
        if self.saved is None:
            raise AssertionError('continuation already consumed')
        state, self.saved = self.saved, None
        return state


def execute(program, context, x: Any, cancel):
    code, row = program
    evidence = [context[label] for label in row] if any(m == 'slot' for m, _ in code) else []
    trace, pc, frame, selected, ticket = [], 0, None, None, None
    while True:
        mode, op = code[pc]
        pc += 1
        if mode == 'slot':
            selected = evidence[op]
        elif mode == 'save':
            if frame is None:
                frame = Frame()
            require(frame.saved is None, 'lost continuation')
            frame.saved = pc + 1 + int(code[pc][0] == 'slot'), x
        elif mode == 'return':
            result = ok(x)
            break
        elif mode == 'local':
            if op == 'digit':
                x = ok(x - 48) if 48 <= x <= 57 else err(x)
            elif op == 'inc':
                require(x < 2**64 - 1, 'trap')
                x += 1
            else:
                if ticket is None:
                    raise AssertionError('missing ticket')
                x ^= ticket
        else:
            fn, selected = selected or context[op], None
            if mode == 'abort':
                tag, x = x
                if tag == 'Err':
                    result = fn(x)
                    break
            elif mode == 'tail':
                x = fn(x)
            else:
                if frame is None:
                    raise AssertionError('missing frame')
                trace.append((op, x))
                cancel -= 1
                if cancel == 0:
                    frame.take()  # driver confirms quiescence, then destroys
                    result = 'Cancelled'
                    break
                pc, ticket_or_item = frame.take()
                if op == 'wait':
                    ticket = ticket_or_item
                x = fn(ticket_or_item)
    trace.append('drop')
    return trace, result, int(frame is not None)


def refuses(action):
    try:
        action()
    except AssertionError:
        return
    raise AssertionError('accepted negative control')


def model():
    # Input, tick, grant, ready, cancel at nth transfer (0: never), trace before drop, result.
    cases = {
        'arena': [(0, 5, 0, 0, 0, [], ok(5)), (0, 9, 0, 0, 0, [], err(8))],
        'parse': [(51, 0, 0, 0, 0, [], ok(4)), (97, 0, 0, 0, 0, [], err(97))],
        'pair': [(5, 0, 0, 0, 0, [('yield', 5), ('yield', 6)], ok(6)),
                 (5, 0, 0, 0, 1, [('yield', 5)], 'Cancelled'),
                 (5, 0, 0, 0, 2, [('yield', 5), ('yield', 6)], 'Cancelled')],
        'load': [(5, 0, 0, 0, 0, [], err(1)), (5, 0, 1, 1, 0, [('wait', 5)], ok(6)),
                 (5, 0, 1, 0, 0, [('wait', 5)], err(2)),
                 (5, 0, 1, 1, 1, [('wait', 5)], 'Cancelled')],
    }
    costs = {}
    for name, src in PROGRAMS.items():
        direct, known, shared = [lower(src, t) for t in ('dedicated', 'closed', 'open')]
        code, row = shared
        require(direct[0] == known[0], name)
        costs[name] = len(direct[0]), len(code), len(row), sum(m == 'save' for m, _ in code)
        for x, tick, grant, ready, cancel, trace, result in cases[name]:
            for prog in (direct, known, shared):
                observed = execute(prog, handlers(tick, grant, ready), x, cancel)
                require(observed == (trace + ['drop'], result, int(bool(trace))), (name, observed))
    require(costs == {'arena': (4, 7, 3, 0), 'parse': (4, 5, 1, 0),
                      'pair': (6, 8, 1, 2), 'load': (7, 11, 3, 1)}, costs)
    print('IR dedicated=closed/open/slots/saves:', ' '.join(
        k + ':' + '/'.join(map(str, v)) for k, v in costs.items()))
    refuses(lambda: lower('digit', 'open'))
    refuses(lambda: lower('inc ?', 'open'))
    f = Frame()
    f.saved = 1, 2
    f.take()
    refuses(f.take)
    print('33 traces match; 0 tail frames; missing/spurious ? and double take refused')


def bounds():
    # Close arena's row under replay/host clock, bump/heap reserve, quiet/blocking cleanup.
    row = lower(PROGRAMS['arena'], 'open')[1]
    masked = no_drop = safe = 0
    for mask in range(8):
        invoke = {'clock': mask & 1, 'reserve': mask & 2, '?': 0}
        cleanup = {'clock': 0, 'reserve': mask & 4, '?': 0}
        effects = drops = 0
        for label in row:
            effects |= invoke[label]
            drops |= cleanup[label]
        for allowed in range(8):
            # Independent event test: check each forbidden action individually.
            oracle = all(not mask & b or allowed & b for b in (1, 2, 4))
            require(oracle == ((effects | drops) & ~allowed == 0), (mask, allowed))
            safe += oracle
            masked += not oracle  # no labels left, accept everything
            no_drop += not oracle and effects & ~allowed == 0
    require((safe, masked, no_drop) == (27, 37, 9), (safe, masked, no_drop))
    print('64 budgets: 27 safe; false accepts if masking all facts: 37; omitting cleanup: 9')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        inventory(Path(tmp))
        rust(Path(tmp))
    model()
    bounds()
