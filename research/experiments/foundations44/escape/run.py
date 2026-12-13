#!/usr/bin/env python3
"""Generic-result borrow escape triage for Grail 0.6. `grail check` only: no probe is built or run.

Each case is a small Grail module. `sound` is what a borrow checker that enforces the callable
bound's fresh (higher-ranked) parameter lifetime must say; `seen` is what Grail 0.6.0 said on the
baseline. Exit 1 when any `seen` changes, so a fix shows up as a deliberate edit of this table.
"""
import hashlib
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
GRAIL = Path(os.environ.get('GRAIL') or ROOT / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler')
SHA256 = 'dc3a73b5f6749e3deb29a32f1f3c51a6abbd650e4fbaeb4c99b3e00ea820e952'

PRELUDE = """struct Decoder { buf: u8[], w: u64 }
fn pull(d: &mut Decoder, n: u64, b: u8) -> &[u8] {
    d.buf.clear();
    mut i := 0;
    while i < n { d.buf.push(b); i = i + 1; }
    d.buf[..]
}
fn word(d: &mut Decoder) -> &u64 { d.w = d.w + 1; &d.w }
fn peek(d: &Decoder) -> &[u8] { d.buf[..] }
fn identity(s: &[u8]) -> &[u8] { s }
fn same_word(x: &u64) -> &u64 { x }
fn score(s: &[u8]) -> u64 { s.len() }
fn first<a, b>(x: &a [u8], y: &b [u8]) -> &a [u8] { x }
fn second<a, b>(x: &a [u8], y: &b [u8]) -> &b [u8] { y }
fn fresh() -> Decoder { Decoder { buf: u8[1], w: 0 } }
fn via_b<a, b>(s: &b [u8]) -> &b [u8] { s }
"""

LIFETIMES = {0: '', 1: 's, ', 2: 's, t, '}


def scoped(n=0, bound='F: Fn(&[u8]) -> R', head='R, '):
    return f'fn scoped<{LIFETIMES[n]}{head}{bound}>(d: &mut Decoder, f: F) -> R {{ f(pull(d, 3, 65)) }}\n'


ALIVE = 'fn use_it() -> u64 {{ mut d := fresh(); x := scoped(&mut d, {}); y := pull(&mut d, 2, 66); x.len() + y.len() }}\n'
RETURN = 'fn use_it(src: &[u8]) -> &[u8] {{ mut d := fresh(); scoped(&mut d, {}) }}\n'
KEPT = 'fn use_it() -> u64 {{ mut d := fresh(); x := scoped(&mut d, {}); y := pull(&mut d, 2, 66); x + y.len() }}\n'


def cases():
    # (name, source, seen on 0.6.0, sound): ok = accepted, anything else names the first rejection.
    yield 'direct.alive', 'fn use_it() -> u64 { mut d := fresh(); x := pull(&mut d, 3, 65); y := pull(&mut d, 2, 66); x.len() + y.len() }\n', 'E0008', 'reject'
    yield 'direct.return', 'fn use_it(src: &[u8]) -> &[u8] { mut d := fresh(); pull(&mut d, 3, 65) }\n', 'E0010', 'reject'
    yield 'finding.alive', scoped() + ALIVE.format('identity'), 'ok', 'reject'
    yield 'finding.return', scoped() + RETURN.format('identity'), 'ok', 'reject'
    yield 'finding.<s>.return', scoped(1) + RETURN.format('identity'), 'bound', 'reject'
    # Lifetime count x argument spelling: which spelling slips depends on region numbering.
    seen = {(0, 'identity'): 'ok', (0, '|s: &[u8]| s'): 'bound', (0, '|s| s'): 'ok',
            (1, 'identity'): 'bound', (1, '|s: &[u8]| s'): 'ok', (1, '|s| s'): 'ok',
            (2, 'identity'): 'bound', (2, '|s: &[u8]| s'): 'bound', (2, '|s| s'): 'ok'}
    for (n, arg), got in seen.items():
        label = {'identity': 'named', '|s: &[u8]| s': 'typed-closure', '|s| s': 'closure'}[arg]
        yield f'lt{n}.{label}.alive', scoped(n) + ALIVE.format(arg), got, 'reject'
    # Falsifier of the region-number cause: `via_b` ties its region #2, so it slips exactly where the
    # bound's fresh region is also #2 (one declared lifetime), and is caught on either side of it.
    for n, got in [(0, 'bound'), (1, 'ok'), (2, 'bound')]:
        yield f'lt{n}.via_b.alive', scoped(n) + ALIVE.format('via_b'), got, 'reject'
    yield 'lt0.closure.return', scoped() + RETURN.format('|s| s'), 'ok', 'reject'
    yield 'lt0.score.kept', scoped() + KEPT.format('score'), 'ok', 'accept'
    yield 'lt0.closure-len.kept', scoped() + KEPT.format('|s| s.len()'), 'ok', 'accept'
    # Result type: concrete tied result, Owned generic result.
    tied = 'fn scoped<a, F: Fn(&a [u8]) -> &a [u8]>(d: &a mut Decoder, f: F) -> &a [u8] { f(pull(d, 3, 65)) }\n'
    yield 'concrete.alive', tied + ALIVE.format('identity'), 'E0008', 'reject'
    yield 'concrete.return', tied + RETURN.format('identity'), 'E0010', 'reject'
    yield 'concrete.dropped', tied + 'fn use_it() -> u64 { mut d := fresh(); x := scoped(&mut d, identity); x.len() }\n', 'ok', 'accept'
    yield 'owned.named', scoped(head='R: Owned, ') + ALIVE.format('identity'), 'owned', 'reject'
    yield 'owned.score', scoped(head='R: Owned, ') + KEPT.format('score'), 'ok', 'accept'
    # Callable form: closure-typed parameter, fn pointer, interface method.
    typed = 'fn scoped<R>(d: &mut Decoder, f: Fn(&[u8]) -> R) -> R { f(pull(d, 3, 65)) }\n'
    yield 'Fn-param.named', typed + ALIVE.format('identity'), 'E0010', 'reject'
    yield 'Fn-param.closure', typed + ALIVE.format('|s| s'), 'E0010', 'reject'
    yield 'Fn-param.score', typed + KEPT.format('score'), 'ok', 'accept'
    pointer = 'fn scoped<R>(d: &mut Decoder, f: fn(&[u8]) -> R) -> R { f(pull(d, 3, 65)) }\n'
    yield 'fn-pointer.named', pointer + ALIVE.format('identity'), 'E0004', 'reject'
    yield 'fn-pointer.score', pointer + KEPT.format('score'), 'ok', 'accept'
    lens = """interface Lens { type Out; fn view(&self, s: &[u8]) -> Self::Out; }
struct Len {}
impl Lens for Len { type Out = u64; fn view(&self, s: &[u8]) -> u64 { s.len() } }
fn scoped<L: Lens>(d: &mut Decoder, l: &L) -> L::Out { l.view(pull(d, 3, 65)) }
"""
    yield 'interface.lend', lens + 'struct Id {}\nimpl<a> Lens for Id { type Out = &a [u8]; fn view(&self, s: &[u8]) -> &a [u8] { s } }\n', 'E0010', 'reject'
    yield 'interface.score', lens + 'fn use_it() -> u64 { mut d := fresh(); l := Len {}; x := scoped(&mut d, &l); y := pull(&mut d, 1, 1); x + y.len() }\n', 'ok', 'accept'
    # Referent, mode and arity.
    words = 'fn scoped<{}R, F: Fn(&u64) -> R>(d: &mut Decoder, f: F) -> R {{ f(word(d)) }}\n'
    use_words = 'fn use_it() -> u64 { mut d := fresh(); x := scoped(&mut d, same_word); y := word(&mut d); x.* + y.* }\n'
    yield 'u64.lt0', words.format('') + use_words, 'ok', 'reject'
    yield 'u64.lt1', words.format('s, ') + use_words, 'bound', 'reject'
    shared = 'fn scoped<{}R, F: Fn(&[u8]) -> R>(d: &Decoder, f: F) -> R {{ f(peek(d)) }}\n'
    use_shared = 'fn use_it() -> u64 { mut d := fresh(); x := scoped(&d, identity); d.buf = u8[2, 3]; x.len() }\n'
    yield 'shared.direct', 'fn use_it() -> u64 { mut d := fresh(); x := peek(&d); d.buf = u8[2, 3]; x.len() }\n', 'E0008', 'reject'
    yield 'shared.lt0', shared.format('') + use_shared, 'ok', 'reject'
    yield 'shared.lt1', shared.format('s, ') + use_shared, 'bound', 'reject'
    two = 'fn pair<{}R, F: Fn(&[u8], &[u8]) -> R>(d: &mut Decoder, e: &mut Decoder, f: F) -> R {{ f(pull(d, 1, 1), pull(e, 1, 2)) }}\n'
    for pick, again in [('first', 'd'), ('second', 'e')]:
        use = f'fn use_it() -> u64 {{ mut d := fresh(); mut e := fresh(); x := pair(&mut d, &mut e, {pick}); y := pull(&mut {again}, 2, 3); x.len() + y.len() }}\n'
        yield f'two.{pick}.lt0', two.format('') + use, 'ok', 'reject'
        yield f'two.{pick}.lt1', two.format('s, ') + use, 'bound', 'reject'
    # Callee side: the instantiated body returns a borrow of its own local.
    keep = 'fn keep<R, F: Fn(&[u8]) -> R>(f: F) -> R { v := u8[1]; f(v[..]) }\n'
    yield 'callee-local.named', keep + 'fn use_it() -> u64 { x := keep(identity); x.len() }\n', 'ok', 'reject'
    yield 'callee-local.closure', keep + 'fn use_it() -> u64 { x := keep(|s| s); x.len() }\n', 'ok', 'reject'
    yield 'callee-local.Fn-param', 'fn keep<R>(f: Fn(&[u8]) -> R) -> R { v := u8[1]; f(v[..]) }\nfn use_it() -> u64 { x := keep(identity); x.len() }\n', 'E0010', 'reject'
    # Standard library reach.
    yield 'std.vecs.filter_map.named', 'use vecs;\nfn some_ref(x: &u8) -> (&u8)? { Some(x) }\nfn use_it() -> u64 { v := u8[1, 2]; w := v.filter_map(some_ref); w.len() }\n', 'ok', 'reject'
    yield 'std.vecs.filter_map.closure', 'use vecs;\nfn use_it() -> u64 { v := u8[1, 2]; w := v.filter_map(|x| Some(x)); w.len() }\n', 'ok', 'reject'
    yield 'std.vecs.filter_map.typed', 'use vecs;\nfn use_it() -> u64 { v := u8[1, 2]; w := v.filter_map(|x: &u8| Some(x)); w.len() }\n', 'bound', 'reject'
    yield 'std.vecs.filter_map.owned', 'use vecs;\nfn use_it() -> u64 { v := u8[1, 2]; w := v.filter_map(|x: &u8| Some(x.* + 1)); w.len() }\n', 'ok', 'accept'
    yield 'std.thread.with_current', 'use thread;\nfn use_it() -> u64 { r := thread::with_current(|c| c); 0 }\n', 'E0010', 'reject'
    yield 'std.thread.Local.with', 'use thread;\nfn mk() -> u64 { 7 }\nfn use_it(ctx: &thread::Ctx) -> u64 { l := thread::local(mk); a := l.with(ctx, |v| v); b := l.with(ctx, |v| v); a.* = 1; b.* }\n', 'frame', 'reject'
    yield 'std.pool.par_chunks_reduce', 'use pool;\nfn use_it() -> u64 { v := u8[1, 2]; r := v.par_chunks_reduce(1, v[..0], |s| s, |a, b| a); r.len() }\n', 'owned', 'reject'
    yield 'std.pool.par_chunks_reduce.ok', 'use pool;\nfn use_it() -> u64 { v := u8[1, 2]; v.par_chunks_reduce(1, 0, |s| s.len(), |a, b| a + b) }\n', 'ok', 'accept'
    yield 'std.iter.SliceIter.map', 'use iter;\nfn use_it() -> u64 { v := u8[1, 2]; mut t := 0; for x in v.iter().map(|x| x) { t = t + x.*.u64(); } t }\n', 'ok', 'accept'


KINDS = [('does not meet the callable bound', 'bound'), ('does not satisfy Owned', 'owned'),
         ('no declared frame source', 'frame')]


def classify(code, log):
    if code == 0:
        return 'ok'
    m = re.search(r'^error(?:\[(E\d+)\])?: (.*)', log, re.M)
    if not m:
        return f'crash {code}'
    if m.group(1):
        return m.group(1)
    for text, kind in KINDS:
        if text in m.group(2):
            return kind
    return 'other: ' + m.group(2)[:60]


def main():
    if not GRAIL.is_file():
        sys.exit(f'missing compiler {GRAIL}')
    digest = hashlib.sha256(GRAIL.read_bytes()).hexdigest()
    version = subprocess.run([str(GRAIL), '--version'], capture_output=True, text=True).stdout.strip()
    if digest != SHA256 or version != 'grail 0.6.0':
        sys.exit(f'unexpected compiler {version} {digest[:12]}')
    print(f'{version} {digest[:12]}  grail check only')
    print(f'{"case":30} {"seen":6} {"sound":6} note')
    changed = holes = invalid = false_rejects = 0
    with tempfile.TemporaryDirectory(prefix='f44-escape-') as scratch:
        env = dict(os.environ, GRAIL_HOME=os.environ.get('GRAIL_HOME', str(ROOT)), GRAIL_JOBS=os.environ.get('GRAIL_JOBS', '2'),
                   GRAIL_CACHE_DIR=str(Path(scratch) / 'store'), TMPDIR=scratch)
        for i, (name, body, seen, sound) in enumerate(cases()):
            path = Path(scratch) / f'case{i:02}.grl'
            path.write_text(PRELUDE + body + 'fn main() {}\n')
            p = subprocess.run([str(GRAIL), 'check', path.name], cwd=scratch, env=env,
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=300)
            got = classify(p.returncode, p.stdout)
            note = ''
            invalid += sound == 'reject'
            if got == 'ok' and sound == 'reject':
                holes += 1
                note = 'HOLE'
            elif got != 'ok' and sound == 'accept':
                false_rejects += 1
                note = 'FALSE-REJECT'
            if got != seen:
                changed += 1
                note += f' CHANGED (0.6.0: {seen})'
            print(f'{name:30} {got:6} {sound:6} {note}'.rstrip())
    print(f'holes {holes}/{invalid} invalid; false rejects {false_rejects}; changed {changed}')
    return 1 if changed else 0


if __name__ == '__main__':
    sys.exit(main())
