"""Async and suspension: Grail 0.6.0 probes, three rival runtimes and a model of the proposal.

Programs that 0.6.0 should reject are type-checked only, never run. Missing toolchains SKIP.
"""
import ctypes
import os
from pathlib import Path
import re
import resource
import shutil
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
HOME = Path(os.getenv('GRAIL_HOME', '.')).resolve()
GRAIL = os.getenv('GRAIL', str(HOME / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'))
ENV = {k: v for k, v in os.environ.items() if k not in ('GRAIL_WORKERS', 'GRAIL_TASKS')}
ENV.update(GRAIL_HOME=str(HOME), GRAIL_JOBS=os.getenv('GRAIL_JOBS', '2'))
TMP = Path(tempfile.mkdtemp(prefix='grail-async-'))
LIBC = ctypes.CDLL(None)
bad = []


def expect(ok, what):
    if not ok:
        bad.append(what)
    return ok


def grail(mode, src, name='p', *extra):
    (TMP / f'{name}.grl').write_text(src)
    args = ['check', '--no-cache'] if mode == 'check' else ['build', '-o', name, *extra]
    p = subprocess.run([GRAIL, *args, f'{name}.grl'], cwd=TMP, env=ENV, capture_output=True, text=True, timeout=300)
    if mode == 'build' and p.returncode:
        sys.exit(f'{name}.grl failed to build:\n{p.stdout}{p.stderr}')
    return p.returncode, p.stdout + p.stderr


def run(cmd, workers=None, timeout=30):
    env = dict(ENV, **({'GRAIL_WORKERS': workers} if workers else {}))
    try:
        p = subprocess.run(cmd, cwd=TMP, env=env, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return None
    return p.returncode, p.stdout, p.stderr


def sample(cmd, at=0.4, workers=None, thp=False, nofile=None):
    """Status of a running program `at` seconds after it starts (THP off unless `thp`)."""
    def pre():
        if not thp:
            LIBC.prctl(41, 1, 0, 0, 0)  # PR_SET_THP_DISABLE, inherited across exec
        if nofile:
            resource.setrlimit(resource.RLIMIT_NOFILE, (nofile, resource.getrlimit(resource.RLIMIT_NOFILE)[1]))
    env = dict(ENV, **({'GRAIL_WORKERS': workers} if workers else {}))
    p = subprocess.Popen(cmd, cwd=TMP, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, preexec_fn=pre)
    time.sleep(at)
    status = {x.split(':')[0]: int(x.split()[1]) for x in open(f'/proc/{p.pid}/status')
              if x.startswith(('VmRSS', 'VmPTE', 'Threads'))}
    status['fds'] = len(os.listdir(f'/proc/{p.pid}/fd'))
    # Task stacks are 8 MiB mappings less a guard page; count those the kernel may back with huge pages.
    maps = Path(f'/proc/{p.pid}/smaps').read_text().split('\nSize:')[1:]
    stacks = [m for m in maps if m.split()[0] == '8188']
    status['stacks'], status['huge_ok'] = len(stacks), sum(bool(re.search(r'THPeligible:\s+1', m)) for m in stacks)
    p.wait(timeout=30)
    return status


def per_task(make, small=500, large=4000, **kw):
    """Marginal KiB of (RSS, page tables) per parked task between two task counts."""
    a, b = sample(make(small), **kw), sample(make(large), **kw)
    return ((b['VmRSS'] - a['VmRSS']) / (large - small), (b['VmPTE'] - a['VmPTE']) / (large - small))


# ---- 1. What 0.6.0 accepts (check only) ------------------------------------------------------
def body(ret, text, main='task_scope(1, body);', head=''):
    return f'use host;\n{head}fn body<s>(sc: &s Scope<u64>, c: u64) -> {ret} {{ {text} }}\nfn main() {{ {main} }}\n'


WORK = 'fn work(n: u64, c: u64) -> u64 { return n + c; }\n'
READ = 't := task_scope(1, body); println(t.cancelled());'
escapes = [
    body('CancelToken', 'return sc.token();', READ),
    body('Box', 'return Box { t: sc.token() };', 'b := task_scope(1, body); println(b.t.cancelled());',
         'struct Box { t: CancelToken }\n'),
    body('CancelToken', 'a := sc.spawn(1, own); return a.join();', READ,
         'fn own(i: u64, c: u64, t: CancelToken) -> CancelToken { return t; }\n'),
]
accepted = sum(grail('check', s)[0] == 0 for s in escapes)
handle = grail('check', body('Task<u64>', 'return sc.spawn(5, work);', 't := task_scope(1, body); println(t.join());', WORK))
expect(accepted == 3 and 'cannot contain borrows or Task handles' in handle[1], 'D1 token escape changed')
print(f'0.6 check: CancelToken escapes task_scope {accepted}/3 ways (direct, in a record, via a child) '
      'and points into the scope record freed at its end [D1]; a Task handle is refused')

NB = 'use host;\nuse pool;\n@no_block fn f({}) {{ {} }}\nfn main() {{}}\n'
claims = {op: grail('check', NB.format(arg, op))[0] for arg, op in (
    ('', 'host::yield_now();'), ('', 'host::sleep_ms(1);'), ('', 'host::try_sleep_ms(1);'),
    ('j: pool::Job<u64>', 'j.join();'), ('t: Task<u64>', 't.try_join().ignore_failure();'))}
expect(list(claims.values()) == [0, 1, 1, 1, 1], f'@no_block set changed: {claims}')
print('0.6 check: @no_block refuses sleep, try_sleep, Job join and task try_join, but accepts yield_now: '
      'suspension is not an effect')

colour = grail('check', 'use host;\nfn apply(f: Fn(u64) -> u64, x: u64) -> u64 { return f(x); }\n'
               'fn nap(x: u64) -> u64 { host::sleep_ms(x); return x; }\nfn main() { println(apply(nap, 1)); }\n')
syntax = grail('check', 'async fn f() {}\nfn main() {}\n')
JOIN = body('u64', 'TJ return 0;', head=WORK)
must = [grail('check', JOIN.replace('TJ', f'{pre}sc.spawn(5, work).try_join(){post};'))[0]
        for pre, post in (('', ''), ('u := (', ', 0)'))]
expect(colour[0] == 0 and 'found `async`' in syntax[1] and must == [1, 0], f'colour/try_join {must}')
print('0.6 check: no async/await; a plain Fn callback may sleep (no colouring); a discarded try_join '
      'is refused, (try_join(), 0) is accepted (A6)')

# ---- 2. What 0.6.0 does (valid programs, run) ------------------------------------------------
TASK = 'fn body<s>(sc: &s Scope<{ctx}>, c: {ctx}) -> u64 {{ {text} }}\n'
grail('build', 'use host;\nuse time;\nstruct Guard { id: u64, name: string }\n'
      'impl Drop for Guard { fn drop(&mut self) { println("drop {}", self.id); } }\n'
      'fn plain(n: u64, c: u64) -> u64 { g := Guard { id: n, name: "a" }; host::sleep_ms(5000); return n; }\n'
      'fn tried(n: u64, c: u64) -> u64 { g := Guard { id: n, name: "b" };\n'
      '    match time::try_sleep_ms(5000) { e: time::WaitError => println("try answered"), u: () => {} }\n    return n; }\n'
      + TASK.format(ctx='u64', text='a := sc.spawn(1, plain); b := sc.spawn(2, tried); host::sleep_ms(50); sc.cancel();\n'
                    '    match a.try_join() { v: u64 => println("plain returned"), f: TaskFailure => println("plain failed {}", f.kind) }\n'
                    '    match b.try_join() { v: u64 => println("tried returned"), f: TaskFailure => println("tried failed") }\n    return 0;')
      + 'fn main() { task_scope(0, body); }\n', 'cancel')
rc, out, err = run([TMP / 'cancel'])
expect(rc == 0 and sorted(out.splitlines()) == ['drop 2', 'plain failed 16', 'tried returned', 'try answered']
       and 'still live after 1 contained task failure' in err, f'D2 drop: {out!r} {err!r}')
grail('build', 'use host;\nuse sync;\nstruct Shared { total: Mutex<u64> }\n'
      'fn slow(total: &mut u64, ms: u64) -> u64 { host::sleep_ms(ms); total.* += 1; total.* }\n'
      'fn peek(total: &mut u64, z: u64) -> u64 { total.* }\n'
      'fn holder(n: u64, sh: &Shared) -> u64 { return sh.total.lock_with(5000, slow); }\n'
      + TASK.format(ctx='&Shared', text='a := sc.spawn(0, holder); host::sleep_ms(50); sc.cancel();\n'
                    '    match a.try_join() { v: u64 => println("returned"), f: TaskFailure => println("failed {}", f.kind) }\n'
                    '    match sh.total.try_lock_with(0, peek) { Some(v) => println("free"), None => println("held") }\n    return 0;')
      .replace('c: &Shared', 'sh: &Shared') + 'fn main() { sh := Shared { total: Mutex::new(0) }; task_scope(&sh, body); }\n', 'poison')
rc, out, err = run([TMP / 'poison'])
expect(out.split() == ['failed', '16'] and 'mutex poisoned' in err and rc != 0, f'D2 poison: {rc} {out!r}')
print('0.6 run: cancelling sleep_ms discards the stack (Drop skipped, 2 allocations leak); try_sleep_ms '
      f'answers and drops; cancelling inside lock_with poisons the mutex and the next lock aborts (exit {rc}) [D2]')

grail('build', 'use host;\nfn reader(fd: u64, c: u64) -> u64 { return host::read_fd(fd, 8).len(); }\n'
      + TASK.format(ctx='u64', text='a := host::pipe(); b := host::pipe(); host::close(a[1]);\n'
                    '    e := sc.spawn(a[0], reader); h := sc.spawn(b[0], reader); host::sleep_ms(50); sc.cancel();\n'
                    '    println("{} {}", e.join(), h.join()); return 0;')
      + 'fn main() { task_scope(0, body); }\n', 'eof')
eof = run([TMP / 'eof'])[1].split()
expect(eof == ['0', '0'], f'D3 eof {eof}')
print('0.6 run: a cancelled read_fd returns 0 bytes, exactly like end of file; TcpStream::read documents '
      '0 as "the peer closed the connection" [D3]')

grail('build', 'use host;\nstruct Ctx { flag: Atomic<u64> }\n'
      'fn waiter(n: u64, c: &Ctx) -> u64 { while c.flag.load() == 0 { host::yield_now(); } return 1; }\n'
      'fn setter(n: u64, c: &Ctx) -> u64 { c.flag.store(1); return 1; }\n'
      + TASK.format(ctx='&Ctx', text='a := sc.spawn(0, waiter); b := sc.spawn(0, setter); return a.join() + b.join();')
      + 'fn main() { c := Ctx { flag: Atomic::new(0) }; println(task_scope(&c, body)); }\n', 'spin')
one, two = run([TMP / 'spin'], '1', timeout=3), run([TMP / 'spin'], '2', timeout=10)
expect(one is None and two and two[1] == '2\n', f'D4 yield: {one} {two}')
print('0.6 run: with GRAIL_WORKERS=1 a yield_now spin-wait on a sibling never ends (killed at 3 s); '
      'with 2 workers it ends [D4]')

NAP = ('use host;\nfn nap(n: u64, c: u64) -> u64 { host::sleep_ms(1000); return n; }\n'
       + TASK.format(ctx='u64', text='mut t := 0; mut hs := Task<u64>[]; for i in c { hs.push(sc.spawn(i, nap)); }\n'
                     '    while hs.len() != 0 { t += hs.pop()!.join(); } return t;')
       + 'fn main() { println(task_scope(300, body)); }\n')
grail('build', NAP, 'nap')
roomy, tight = sample([TMP / 'nap'], workers='2'), sample([TMP / 'nap'], workers='2', nofile=128)
expect(roomy['Threads'] < 20 and tight['Threads'] > 100, f'D5 timers: {roomy} {tight}')
print(f'0.6 run: 300 sleeping tasks hold {roomy["fds"]} fds (one timerfd each); with RLIMIT_NOFILE=128 '
      f'sleeps fall back to blocking and the process grows to {tight["Threads"]} threads [D5]')
thp = Path('/sys/kernel/mm/transparent_hugepage/enabled')
if thp.exists() and '[always]' in thp.read_text():
    on, off = sample([TMP / 'nap'], workers='2', thp=True), sample([TMP / 'nap'], workers='2')
    expect(on['stacks'] >= 300 and on['huge_ok'] == on['stacks'], f'D6 THP {on}')
    print(f'0.6 run: THP=always: {on["huge_ok"]} of {on["stacks"]} task stacks may get 2 MiB pages; '
          f'300 sleeping tasks RSS {on["VmRSS"] // 1024} MiB now, {off["VmRSS"] // 1024} MiB with THP off '
          '(the README records 460-513 MiB when huge pages were free) [D6]')
else:
    print('SKIP D6: transparent huge pages are not set to always on this host')

PARK = ('use host;\nuse sync;\nstruct Ctx { gate: sync::Latch }\n'
        'fn parked(n: u64, c: &Ctx) -> u64 { c.gate.wait(); return n; }\n'
        + TASK.format(ctx='&Ctx', text='mut hs := Task<u64>[]; for i in K { hs.push(sc.spawn(i, parked)); }\n'
                      '    host::sleep_ms(700); c.gate.count_down(); mut t := 0;\n'
                      '    while hs.len() != 0 { t += hs.pop()!.join(); } return t;')
        + 'fn main() { c := Ctx { gate: sync::Latch::new(1) }; println(task_scope(&c, body)); }\n')
for k in (500, 4000):
    grail('build', PARK.replace('K', str(k)), f'park{k}', '--release')
mem = {'Grail': per_task(lambda k: [TMP / f'park{k}'], workers='1')}
expect(sum(mem['Grail']) >= 4, f'Grail parked task below a page: {mem}')
grail('build', 'use host;\nfn spin(n: u64, c: u64) -> u64 { for i in n { host::yield_now(); } return n; }\n'
      + TASK.format(ctx='u64', text='a := sc.spawn(c, spin); b := sc.spawn(c, spin); return a.join() + b.join();')
      + 'fn main() { t := host::now_ns(); task_scope(200000, body); println(host::now_ns() - t); }\n', 'yield', '--release')
switch = {'Grail': int(run([TMP / 'yield'], '1')[1]) / 400000}

# Burden of the alternatives: an explicit Io parameter, or an answer at every sleep.
HOST = re.compile(r'host::(sleep_ms|try_sleep_ms|read_fd|write_fd|read_file|write_file|command|open|close|'
                  r'list_dir|mkdir|remove|exists|stat|rename|tcp_connect|tcp_listen|accept|wait|spawn|ready|'
                  r'sync_fd|yield_now|flock)\(')
fns, direct = 0, set()
for f in sorted((HOME / 'lib').glob('*.grl')):
    name = None
    for line in f.read_text().splitlines():
        m = re.match(r'\s*(?:pub\s+)?fn\s+(\w+)', line)
        fns, name = (fns + 1, m.group(1)) if m else (fns, name)
        if name and HOST.search(line):
            direct.add((f.name, name))
sleeps = sum(len(re.findall(r'^.*\bsleep_ms\(', p.read_text(), re.M)) for d in ('lib', 'examples', 'book/examples', 'tests')
             for p in (HOME / d).rglob('*.grl'))
print(f'burden: {len(direct)} of {fns} lib functions call a suspending host op directly (an Io parameter '
      f'reaches them and all their callers); {sleeps} sleep call lines would gain an answer')

# ---- 3. Rivals ---------------------------------------------------------------------------------
rust = None
if shutil.which('rustc'):
    def rustc(src, name, *args):
        (TMP / f'{name}.rs').write_text(src)
        start = time.perf_counter()
        p = subprocess.run(['rustc', '--edition=2024', *args, f'{name}.rs', '-o', name], cwd=TMP, capture_output=True, text=True)
        return p.returncode, p.stderr, time.perf_counter() - start
    expect(rustc((HERE / 'rival.rs').read_text(), 'rival', '-O')[0] == 0, 'rival.rs')
    rust = run([TMP / 'rival'])[1]
    sizes = [int(x) for x in re.findall(r'=(\d+)', rust.splitlines()[0])]
    expect(sizes[1] >= 256 + 64 and sizes[2] >= 256 + 64 + 32 and 'drop done=false consumed=2 left=2' in rust, rust)
    switch['Rust'] = float(re.search(r'yield_ns ([\d.]+)', rust).group(1))
    mem['Rust'] = per_task(lambda k: [TMP / 'rival', str(k)])
    pin = rustc('use std::future::Future;\nfn need_unpin<F: Future + Unpin>(_f: F) {}\nasync fn tick() {}\n'
                'fn main() { need_unpin(async { let x = [0u8; 8]; let r = &x; tick().await; r[0] }); }\n', 'pin', '--emit=metadata')
    col = rustc('async fn tick() {}\nfn callback() { tick().await; }\nfn main() { callback(); }\n', 'col', '--emit=metadata')
    expect('E0277' in pin[1] and 'cannot be unpinned' in pin[1] and 'E0728' in col[1], 'Rust Pin/colour probes')

    def chain(n, asyn, limit=True):
        a, w = ('async ', '.await') if asyn else ('', '')
        fns = [f'{a}fn f{i}(x: u64) -> u64 {{ let b = std::hint::black_box([x as u8; {16 + i % 32}]); '
               f'f{i - 1}(x + 1){w} ^ b[3] as u64 }}' for i in range(1, n)]
        main = (f'let mut cx = std::task::Context::from_waker(std::task::Waker::noop()); '
                f'let _ = std::pin::pin!(f{n - 1}(1)).as_mut().poll(&mut cx);' if asyn else f'println!("{{}}", f{n - 1}(1));')
        return ('#![recursion_limit = "4096"]\n' if asyn and limit else '') + \
            f'{a}fn f0(x: u64) -> u64 {{ x }}\n' + '\n'.join(fns) + f'\nfn main() {{ {main} }}\n'
    sync_t, async_t = (min(rustc(chain(64, s), f'chain{s}', '-O')[2] for _ in range(2)) for s in (False, True))
    deep = rustc(chain(100, True, False), 'deep')
    expect('E0275' in deep[1], 'Rust nested-future recursion limit')
    print(f'Rust: futures leaf/mid/top {sizes[0]}/{sizes[1]}/{sizes[2]} B (every buffer live across an await); '
          'a timeout drop lost 2 consumed items; E0277 cannot be unpinned (borrow across await), '
          f'E0728 await in a sync callback; 64-deep chain builds in {async_t:.2f} s async vs {sync_t:.2f} s sync, '
          '100-deep fails to build (E0275) at the default recursion limit')
else:
    print('SKIP Rust: rustc not on PATH')

if shutil.which('go'):
    gd = TMP / 'go'
    gd.mkdir()
    for f in ('rival.go', 'rival_test.go'):
        shutil.copy(HERE / f, gd / f)
    (gd / 'go.mod').write_text('module rival\n\ngo 1.25\n')
    if subprocess.run(['go', 'build', '-o', 'rival', '.'], cwd=gd, capture_output=True).returncode == 0:
        go = run([gd / 'rival'])[1]
        test = subprocess.run(['go', 'test', '-count=1', '-run', 'TestVirtualHour', '.'], cwd=gd, capture_output=True, text=True)
        expect('escaped 1' in go and test.returncode == 0, f'Go: {go} {test.stdout}')
        switch['Go'] = float(re.search(r'yield_ns ([\d.]+)', go).group(1))
        mem['Go'] = per_task(lambda k: [gd / 'rival', str(k)])
        print('Go: an unstructured goroutine outlives its caller; synctest sleeps a virtual hour in '
              'no wall time; cancellation is a context argument the callee must poll')
    else:
        print('SKIP Go: needs Go 1.25+ for testing/synctest')
else:
    print('SKIP Go: go not on PATH')

if shutil.which('ocamlfind'):
    shutil.copy(HERE / 'rival.ml', TMP / 'rival.ml')
    if subprocess.run(['ocamlfind', 'ocamlopt', '-package', 'unix', '-linkpkg', 'rival.ml', '-o', 'mlrival'],
                      cwd=TMP, capture_output=True).returncode == 0:
        ml = run([TMP / 'mlrival'])[1]
        expect('finally dropped=false discontinued=true' in ml, f'OCaml: {ml}')
        switch['OCaml'] = float(re.search(r'yield_ns ([\d.]+)', ml).group(1))
        mem['OCaml'] = per_task(lambda k: [TMP / 'mlrival', str(k)])
        print('OCaml 5: a dropped continuation never runs its Fun.protect finally; discontinue does')
    else:
        print('SKIP OCaml: ocamlfind ocamlopt with unix failed (needs OCaml 5)')
else:
    print('SKIP OCaml: ocamlfind not on PATH')
print('Kotlin, Zig std.Io: compared from their documentation, not probed; see README')

print('parked task KiB (RSS + page tables, THP off): '
      + ', '.join(f'{k} {r + p:.2f} ({r:.2f} + {max(p, 0):.2f})' for k, (r, p) in mem.items()))
print('yield round trip ns: ' + ', '.join(f'{k} {v:.1f}' for k, v in switch.items())
      + ' (Grail: one worker; the yielder re-runs itself, D4)')

# ---- 4. Model of the proposal ------------------------------------------------------------------
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import model  # noqa: E402

lines, failures = model.check()
print('\n'.join(lines))
bad += failures
shutil.rmtree(TMP, ignore_errors=True)
if bad:
    print('UNEXPECTED:', *bad, sep='\n  ')
sys.exit(1 if bad else 0)
