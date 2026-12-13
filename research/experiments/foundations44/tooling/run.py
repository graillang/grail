"""0.6.0 tooling snapshot; Linux x86-64. Fail when even a known bad result changes."""
import itertools
import json
import os
from pathlib import Path
import resource
import shutil
import statistics
import subprocess
import tempfile
import time

ROOT = Path.cwd()
HOME = Path(os.environ.get('GRAIL_HOME', ROOT)).resolve()
G = str(Path(os.environ.get('GRAIL', ROOT / 'dist/release-v0.6.0-01a26d93/linux-x86_64/'
                            'grail-0.6.0-linux-x86_64-compiler')).resolve())


def need(ok, detail):
    if not ok:
        raise SystemExit(str(detail))


def call(d, *args, rc=0, has='', exe=G, data=None):
    env = dict(os.environ, GRAIL_HOME=str(HOME), GRAIL_JOBS=os.getenv('GRAIL_JOBS', '2'),
               GRAIL_CACHE_DIR=str(d / 'cache'), TMPDIR=str(d), PWD=str(d),
               GRAIL_LSP_COMPILER=G, LC_ALL='C')
    p = subprocess.run([exe, *args], cwd=d, env=env, input=data, capture_output=True, timeout=45)
    log = (p.stdout + p.stderr).decode()
    need(p.returncode == rc and has in log, (d.name, args, p.returncode, log[-1800:]))
    return p.stdout.decode()


def suite(d, counts, *args):
    start = time.perf_counter()
    good, bad, skip = counts
    log = call(d, 'test', '--jobs', '1', *args, rc=int(bad > 0),
               has=f'passed {good} failed {bad} skipped {skip}\n')
    elapsed = (time.perf_counter() - start) * 1000
    if bad:
        need('assertion failed' in log, log)
    return elapsed


def speed(root):
    rows = []
    for i in range(5):
        d = root / ('bench' + str(i))
        call(root, 'new', d.name)
        hit = ('--affected',)
        rows.append([suite(d, (1, 0, 0), *hit), suite(d, (0, 0, 1), *hit),
                     suite(d, (1, 0, 0)), suite(d, (1, 0, 0), *hit)])
    print('one smoke test, median ms (5): affected cold/hit/plain/affected after plain',
          '/'.join(f'{statistics.median(xs):.1f}' for xs in zip(*rows)))


def dependency(d):
    call(d, 'new', 'proj')
    d = d / 'proj'
    hit = ('--affected',)
    step = d / 'src/step.grl'
    step.write_text('module step; pub fn answer()->u64 { 1 }')
    (d / 'tests/smoke.grl').write_text('use step; fn main(){assert(step::answer()==1);}')
    suite(d, (1, 0, 0), *hit)
    suite(d, (0, 0, 1), *hit)
    step.write_text(step.read_text().replace('1', '2'))
    for _ in range(2):
        suite(d, (0, 1, 0), *hit)
    print('affected: same-signature wrong answer caught; failure retried')


def tests(d):
    a, b = 'tests/a/b.grl', 'tests/a-b.grl'
    (d / a).parent.mkdir(parents=True)
    (d / a).write_text('fn main(){assert(false);}')
    (d / b).write_text('fn main(){assert(true);}')
    suite(d, (0, 1, 0), a)
    suite(d, (2, 0, 0), a, b)
    suite(d, (0, 2, 0), b, a)
    long = 'tests/' + 'a' * 244 + '.grl'
    (d / long).write_text((d / a).read_text())
    log = call(d, 'test', '--jobs', '1', long, has='File name too long')
    need('passed 0 failed 0 skipped 1' in log, log)
    print('runner: fail+pass => 2 passes; reversed => 2 failures; missing status => skipped')
    for args in ['--json', '--memory-check', '--sanitize', '--property', '--fuzz', '--seed 7', '--schedule 7']:
        call(d, 'test', *args.split(), rc=1, has='usage: grail test')


def ambient(d):
    (d / 'tests').mkdir()
    (d / 'tests/f.grl').write_text('use host; fn main(){assert(host::exists("flag")==0);}')
    suite(d, (1, 0, 0), '--affected')
    (d / 'flag').touch()
    suite(d, (0, 0, 1), '--affected')
    suite(d, (0, 1, 0))
    print('file appears: affected skips, plain fails (documented)')


def diagnostics(root):
    for i in range(1, 21):
        code = f'E{i:04}'
        call(root, 'explain', code, has=code + ':')
    call(root, 'explain', 'E0021', rc=1, has='no such error code')
    marked = 'unsafe fn marked(n:u64)->u64 {return n;} fn main(){marked(1);}'
    obj = (ROOT / 'research/experiments/foundations44/generics/probes.tmpl').read_text()
    obj = obj.split('== OBJ\n')[1].split('== INLINE')[0].replace(
        '@BODY', 'd: &dyn Val = &xs[0]; println(work(d));')
    cases = [  # source, code (None = accepted), primary line, rendered evidence
        (marked, '', 1, 'unsafe function called outside'),
        (marked.replace('marked(1)', 'f:=marked;f(1)'), None, 0, ''),
        ('@move struct Token { id:u64 } fn main(){t:=Token{id:1}; a:=t; b:=t;}',
         'E0006', 1, '`t` was moved'),
        ('fn main(){ mut n:=0; mut f:=|| { n+=1; n }; println(f()); }',
         'E0005', 1, 'without `mut`'),
        (obj, '', 4, '(bound (bobj'),
        (obj.replace('work(d)', 'work<dyn Val>(d)'), 'E0004', 5, 'expected `dyn Val`, found `dyn Val`'),
        ('fn main(){mut x:=1;p:=&mut x;mut f:=|| -> u64 {p.*+=1;p.*};x=0;println(f());}',
         'E0008', 1, 'the borrow is still in use here'),
        ('fn save(f:Fn()->u64)->Fn()->u64 {f} fn main(){}', 'E0010', 1, 'escapes'),
        ('fn main(){x:="😀"; y:=0; y=1;}', 'E0005', 1, 'declare it mutable')]
    args = ('check', '--no-cache', '--diagnostics-json', 'errors', 'p.grl')
    for i, (src, code, line, evidence) in enumerate(cases):
        d = root / str(i)
        d.mkdir()
        (d / 'p.grl').write_bytes(src.encode())
        call(d, *args, rc=int(code is not None))
        raw = (d / 'errors').read_bytes()
        if code is None:
            need(not raw, raw)
            continue
        r = json.loads(raw)
        need((r['file'], r['code'], r['line']) == ('p.grl', code, line) and evidence in r['rendered'], r)
        need(set(r) == set('file line col col_end code message rendered'.split()), r)
        need(1 <= r['col'] < r['col_end'] <= len(src.splitlines()[line-1].encode()) + 1, r)
        if '😀' in src:
            need((r['col'], r['col_end']) == (28, 29), r)
    (root / 'p.grl').write_bytes(b'fn main(){ bad("\xff"); }\n')
    call(root, *args, rc=1)
    raw = (root / 'errors').read_bytes()
    need(b'\xff' in raw and json.loads(raw.decode(errors='replace'))['code'] == 'E0002', raw)
    print('9 checks: 8 refusals, 6 coded; explain 1..20; malformed byte leaks into JSON')


def simulation(d):
    model = d / 'sim.grl'
    model.write_text("""struct S { n:u64 }
fn init() -> S { return S { n:0 }; }
action bump(s:&mut S) -> bool { s.n += 1; return true; }
invariant bound(s:&S) -> bool { return s.n < 2; }
""")

    def sim(n, rc, text):
        return call(d, 'sim', model.name, '--steps', '4', '--traces', n, '--seed', '7', rc=rc, has=text)
    for n in ('0', 'typo'):
        need('(0 checks)' in sim(n, 0, 'PASS invariant bound'), n)

    def fail():
        return sim('2', 1, 'FAIL invariant bound').split('summary:')[0]
    before = fail()
    call(d, 'fmt', '--check', model.name, rc=1, has='would reformat')
    call(d, 'fmt', model.name)
    call(d, 'fmt', '--check', model.name)
    need('return S' not in model.read_text() and before == fail() and '2. bump()' in before, before)
    model.write_text(model.read_text().replace('s.n < 2', 's.n < 5'))
    sim('2', 0, 'PASS invariant bound')
    print('sim: zero/typo PASS; two bumps fail identically before/after fmt; relaxed bound passes')


def editor(d):
    for src in (ROOT / 'tools/lsp').glob('*.grl'):
        shutil.copy(src, d)
    call(d, 'build', '--module-root', '.', 'main.grl', '-o', 'lsp')
    source = 'fn main() { x:=1; { y:=2; println(x); } }'
    doc = {'uri': (d / 'p.grl').as_uri()}
    frames = bytearray()

    def send(method, params, ident=None):
        msg = dict(jsonrpc='2.0', method=method, params=params)
        if ident:
            msg['id'] = ident
        body = json.dumps(msg).encode()
        frames.extend(b'Content-Length: %d\r\n\r\n' % len(body) + body)

    send('initialize', {}, 1)
    send('initialized', {})
    send('textDocument/didOpen', dict(textDocument=dict(doc, languageId='grail', version=1, text=source)))
    for new, tag in [('y', 2), ('z', 3)]:
        send('textDocument/rename', dict(textDocument=doc, newName=new,
                                         position=dict(line=0, character=source.index('x'))), tag)
    send('textDocument/didChange', dict(textDocument=dict(doc, version=2),
         contentChanges=[dict(text='fn main(){x:="😀"; y:=0; y=1;}')]))
    send('shutdown', {}, 4)
    send('exit', {})
    raw = call(d, exe='./lsp', data=bytes(frames)).encode()
    replies = []
    while raw:
        header, raw = raw.split(b'\r\n\r\n', 1)
        n = int(header.split(b':')[1])
        replies.append(json.loads(raw[:n]))
        raw = raw[n:]
    need(replies[1]['params']['diagnostics'] == [], replies)
    update = replies[4]['params']
    need(update['version'] == 2 and update['diagnostics'][0]['range'] == {
        'start': dict(line=0, character=25), 'end': dict(line=0, character=26)}, update)
    for i, name, want in [(0, 'x', '1'), (2, 'y', '2'), (3, 'z', '1')]:
        text = source
        if i:
            edits = replies[i]['result']['changes'][doc['uri']]
            for edit in sorted(edits, key=lambda e: e['range']['start']['character'], reverse=True):
                span = edit['range']
                text = text[:span['start']['character']] + edit['newText'] + text[span['end']['character']:]
            need(text == source.replace('x', name), text)
        p = d / (name + '.grl')
        p.write_text(text)
        need(call(d, 'run', p.name).strip() == want, text)
    print('LSP: x -> y captures (1 -> 2); x -> z preserves output')


def models():
    # Independent edits to an all-green suite. A reads the constant, F a fixture,
    # S a choice bit, U an uncontrolled provider. All link the same code.
    reads = ['body', 'fixture', 'choice', 'ambient']
    counts = []
    for policy in ('all', 'image', 'closed'):
        runs = misses = 0
        for changed in reads + ['unused', 'none']:
            state = {k: int(k == changed) for k in reads}
            answers = [1 + state['body'] == 1, not state['fixture'],
                       state['choice'] == 0, not state['ambient']]
            for key, ok in zip(reads, answers):
                if policy == 'all':
                    run = True
                elif policy == 'image':
                    run = changed in ('body', 'unused')
                else:
                    run = key == 'ambient' or key == changed
                runs += int(run)
                misses += int(not ok and not run)
        counts.append((runs, misses))
    need(counts == [(24, 0), (8, 3), (9, 0)], counts)
    print('model executions/missed failures: all 24/0, linked 8/3, closed 9/0')

    # Ready and cancel hold generation-1 tickets. First wins. Retire after
    # the winner, then reuse. Mutant checks pending bit but not generation.
    orders = [''.join(p) for p in itertools.permutations('RCFU')
              if p[0] in 'RC' and p.index('F') < p.index('U')]

    def explore(trace, validate):
        generation, pending = 1, True
        for event in trace:
            if event == 'F':
                generation = 0
            elif event == 'U':
                generation, pending = 2, True
            elif pending and (not validate or generation == 1):
                pending = False
        return pending  # new wait untouched?

    bad = [p for p in orders if not explore(p, False)]
    need(len(orders) == 6 and orders[0] == 'RCFU' and bad == ['RFUC', 'CFUR'], orders)
    need(all(explore(p, True) for p in orders), orders)
    print('model stale wakes: FIFO 0/1, explored 2/6, generation checked 0/6')


def main():
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    models()
    with tempfile.TemporaryDirectory() as tmp:
        for probe in (speed, dependency, tests, ambient, diagnostics, simulation, editor):
            d = Path(tmp) / probe.__name__
            d.mkdir()
            probe(d)


if __name__ == '__main__':
    main()
