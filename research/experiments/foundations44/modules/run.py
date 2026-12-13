"""0.6.0 module/lock snapshots and a finite version-selection comparison. No program runs."""
import json
import os
import subprocess
import tempfile
from itertools import product
from pathlib import Path

DEFAULT = 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'
G = Path(os.environ.get('GRAIL', DEFAULT)).resolve()
HOME = Path(os.environ.get('GRAIL_HOME', '.')).resolve()
CHECK = 'check --module-root . '
U = 'pub fn v()->u64 {1}'
B = 'pub fn v()->bool {true}'
TYPE = 'type mismatch'
CLIENT = 'use dep;\nfn main(){v:u64=dep::v();}'


def require(ok, why):
    if not ok:
        raise SystemExit(why)


def put(name, text):
    p = Path(name)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text + '\n', encoding='utf-8')


def grail(cmd, error='', history=None):
    cache = history or tempfile.mkdtemp(dir=Path.cwd())
    env = dict(os.environ, GRAIL_HOME=str(HOME), GRAIL_JOBS=os.getenv('GRAIL_JOBS', '2'),
               GRAIL_FN_CACHE='1', GRAIL_CACHE_DIR=str(cache), GRAIL_PKG_STORE=str(Path.cwd()/'store'))
    p = subprocess.run([G, *cmd.split()], text=True, capture_output=True, env=env, timeout=45)
    log = p.stdout + p.stderr
    ok = p.returncode == (1 if error else 0) and error in log
    if not error and cmd.startswith('check'):
        ok = ok and p.stdout == 'ok\n' and 'error' not in p.stderr.lower()
    require(ok, f'{cmd}: expected {error or "success"}, got {p.returncode}:\n{log}')
    return p.stdout


def sources(main, **mods):
    put('main.grl', main)
    for m, body in mods.items():
        put(m+'.grl', f'module {m};\n{body}')


def both(main, dep, error='', modular=None, **mods):
    sources(main, dep=dep, **mods)
    grail(CHECK+'--no-cache main.grl', error)
    grail(CHECK+'main.grl', error if modular is None else modular)


def names():
    put('main.grl', CLIENT)
    for m, body in [('a', U), ('b', B)]:
        put(m+'/dep.grl', 'module dep;\n'+body)
    grail('check --no-cache --module-root a --module-root b main.grl')
    grail('check --no-cache --module-root b --module-root a main.grl', TYPE)
    grail('--check --module-root a out.s main.grl b/dep.grl', TYPE)
    grail(CHECK+'--no-cache main.grl', 'cannot resolve module `dep`')
    put('dep.grl', 'module other;\n'+U)
    put('main.grl', 'use dep;\nfn main(){}')
    for opt in ('--no-cache ', ''):
        grail(CHECK+opt+'main.grl')
    both('use dep;\nfn main(){}', 'use mid;\npub fn a(){}', modular='found a cycle',
         mid='use dep;\npub fn b(){}')
    client = CLIENT.replace('dep', 'mid')
    use = 'pub use dep::v;'
    both(client, U, mid=use)
    both(client, U, 'unknown function', mid=use[4:])
    both(client, U[4:], 'private to module', 'unknown function', mid=use)
    both(client, 'pub unsafe fn v()->u64 {1}', 'unsafe function called', '', mid=use)
    both(client.replace('v:u64=', 'v:='), U, modular='declared twice', mid=use+'\n'+B)
    for first, second in [('dep', 'alt'), ('alt', 'dep')]:
        both(client, U, '' if first == 'dep' else TYPE, alt=B,
             mid=f'pub use {first}::v;\npub use {second}::v;')
        both(f'use {first} as d;\nuse {second} as d;\nfn main(){{v:u64=d::v();}}',
             U, TYPE if first == 'dep' else '', alt=B)
    for n in (16, 17):
        chain = {f'm{i}': 'pub use '+(f'm{i+1}' if i < n else 'dep')+'::v;' for i in range(1, n+1)}
        both(CLIENT.replace('dep', 'm1'), U, 'cyclic re-export' if n == 17 else '', **chain)
    print('names: root order; alias last, re-export first; 17 falsely cyclic; modular cycle refusal')


def visibility():
    rec = 'pub struct Key {pub x:u64,n:u64}\npub fn get()->Key { Key{x:1,n:2} }'
    for stmt in ['a:=k.x', 'a:=k.n', 'k.n=9', 'a:=k with { n:9 }', 'a:=dep::Key{x:9,..}',
                 'match k { Key { n, .. } => println(n) }']:
        both('use dep;\nfn main(){mut k:=dep::get(); '+stmt+';}', rec,
             '' if stmt == 'a:=k.x' else 'private field `n`')
    key = '@move pub struct Key {n:u64=5}'
    for body in ['', '..', 'n:7']:
        both('use dep;\nfn main(){ k:=dep::Key{'+body+'}; }', key, 'private field' if body else '')
    lib = 'fn hidden()->u64 {2}\npub fn apply<T>(x:T)->u64 {hidden()}'
    both(CLIENT.replace('v()', 'hidden()'), lib, 'private to module')
    both(CLIENT.replace('v()', 'apply(3)'), lib)
    grail(CHECK+'--interface out main.grl')
    dump = grail('iface dump out/dep.iface')
    for token in ['grail-interface 17', 'fn dep::hidden () -> u64 public=0', '|fn apply<T>']:
        require(token in dump, dump)
    require('identical' in grail('iface roundtrip out/dep.iface'), 'interface roundtrip')
    put('dep.grl', 'module dep;\n'+lib.replace('{2}', '{4}'))
    grail(CHECK+'--interface out main.grl')
    after = grail('iface dump out/dep.iface')
    require(dump != after and dump.split('source-hash')[0] == after.split('source-hash')[0], after)
    print('visibility: private operations rejected except implicit default; iface 17 carries hidden helper')


def coherence():
    face = 'pub interface Val { fn value(&self)->u64; }'
    typ = 'pub struct Key {pub x:u64}'
    impl = 'impl dep::Val for typ::Key { fn value(&self)->u64 {7} }'
    use = 'use dep;\nuse typ;\n'
    app = 'fn main(){k:=typ::Key{x:3}; v:=dep::Val::value(&k);}'
    owner = 'use dep;\n'+typ+'\n'
    body = impl.replace('typ::', '')+'\n'
    both(use+impl+'\n'+app, face, 'must own the interface or nominal type', typ=typ)
    both(use+app, face, typ=owner+body)
    both(use+app, face, 'overlapping interface', typ=owner+body*2)
    blanket = 'impl<T> Val for T { fn value(&self)->u64 {2} }'
    both(use+app, face+'\n'+blanket, 'overlapping interface', typ=owner+body)
    both('use dep;\nimpl dep::Key { fn peek(&self)->u64 { self.x } }\nfn main(){}',
         typ, 'inherent impl needs a type of the same module')
    print('impl: owner accepted; foreign, duplicate, blanket overlap, foreign inherent rejected')


def errors():
    bad = 'pub error Bad {n:u64}\npub fn read()->!u64 { return Bad{n:0}; }'
    mid = 'use dep;\npub fn read()->!u64 { return dep::read()?; }'
    app = 'use mid;\nfn main(){ match mid::read(){ n:u64=>println(n) } }'
    miss = 'non-exhaustive match: `Bad`'
    for leaf, msg in [(bad.replace('Bad{n:0}', '3'), ''), (bad, miss),
                      (bad.replace('Bad{n:0}', '3'), '')]:
        both(app, leaf, msg, mid=mid)
        grail(CHECK+'main.grl', msg, Path.cwd()/'history')
    full = 'use dep;\n'+app.replace('println(n)', 'println(n), e:dep::Bad=>println(0)')
    both(full, bad, mid=mid)
    both('use dep;\nfn main(){}', bad[4:], 'leaks private error type')
    print('errors: public !u64 leaf edit breaks exhaustive client through ?; undo restores')


def packages():
    def manifest(name):
        return f'[package]\nname="{name}"\nversion="1.0.0"'

    demo = manifest('demo')
    put('grail.toml', demo)
    put('src/main.grl', CLIENT)
    for folder, body in [('one', U), ('two', B)]:
        put(folder+'/grail.toml', manifest('dep'))
        put(folder+'/src/dep.grl', 'module dep;\n'+body)
    grail('add --path one --offline')
    m = Path('grail.toml').read_text()
    lock = Path('grail.lock')
    initial = lock.read_bytes()
    root, dep = json.loads(initial)['packages']
    require(root['dependencies'] == [{'name': 'dep', 'version': '1.0.0'}] and dep['path'] == 'one', m)
    grail('update --offline')
    require(lock.read_bytes() == initial, 'unstable lock')
    grail('check')
    for change, msg in [(m.replace('dep =', 'z ='), 'not in grail.lock'), (demo, ''),
                        (m.replace('one', 'two'), '')]:
        put('grail.toml', change)
        grail('check', msg)
        require(lock.read_bytes() == initial, 'check rewrote lock')
    grail('update dep --offline')
    require(json.loads(lock.read_bytes())['packages'][1]['path'] == 'two', 'wrong path')
    grail('check', TYPE)
    put('grail.toml', m)
    grail('update --offline')
    version = '\ngrl-version=">=99.0.0"'
    put('one/grail.toml', manifest('dep')+version)
    grail('check')
    put('one/grail.toml', manifest('dep'))
    put('grail.toml', m.replace('[dependencies]', version+'\n[dependencies]'))
    grail('check', 'package demo needs grail')
    put('grail.toml', m)
    put('src/other.grl', 'module dep;\npub fn t(){}')
    grail('check', 'module <dep> is defined twice')
    put('src/other.grl', 'module other;\npub fn t(){}')
    put('one/src/dep.grl', 'module dep;\npub struct Key {pub(crate) n:u64}')
    for body, msg in [('n:7', 'cannot set the `pub(crate)` field'), ('..', '')]:
        put('src/main.grl', 'use dep;\nfn main(){ k:=dep::Key{'+body+'}; }')
        for cmd in ('check', 'check --no-cache'):
            grail(cmd, msg)
    put('one/src/dep.grl', 'module dep;\npub(crate) fn v()->u64 {1}')
    put('one/src/mid.grl', 'module mid;\nuse dep;\n'+U.replace('{1}', '{dep::v()}'))
    put('src/main.grl', CLIENT.replace('dep', 'mid'))
    grail('check')
    put('one/src/mid.grl', 'module mid;\npub use dep::v;')
    grail('check', '`pub(crate)` in module `dep`')
    print('packages: stale removal/path, incompatible dependency and external pub(crate) fill accepted')


def model():
    # App -> codec, bridge ^1 -> codec. Exact low/high or caret per major.
    reqs = [(10,), (11,), (10, 11), (20,), (21,), (20, 21)]
    greedy = search = floors = lanes = retries = copies = exact_copies = 0
    for direct, old, new in product(reqs, repeat=3):
        greedy += bool(set(direct) & set(new))
        search += any(set(direct) & set(r) for r in (new, old))
        # Floor-only selects old bridge, maximum minimum within each major.
        if direct[0] // 10 == old[0] // 10:
            v = max(direct[0], old[0])
            floors += v in direct and v in old
        else:
            floors += 1
        # Independent per-edge high pins, dedup equal versions.
        exact_copies += max(direct) != max(new)
        # One version per major, new bridge first. Retry old on conflict.
        for i, r in enumerate((new, old)):
            if direct[0] // 10 != r[0] // 10:
                copies += 1
            elif not set(direct) & set(r):
                retries += i == 0
                continue
            lanes += 1
            break
    actual = greedy, search, floors, lanes, retries, copies, exact_copies
    require(actual == (84, 134, 192, 212, 24, 120, 156), str(actual))
    print('216 diamonds: greedy 84, search 134, floor 192, lanes 212, independent 216')


if __name__ == '__main__':
    here = Path.cwd()
    for test in (names, visibility, coherence, errors, packages):
        with tempfile.TemporaryDirectory() as tmp:
            try:
                os.chdir(tmp)
                test()
            finally:
                os.chdir(here)
    model()
