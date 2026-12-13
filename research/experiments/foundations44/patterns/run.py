#!/usr/bin/env python3
"""Pattern snapshots. Only the explicit trace fixtures ever run, never checker inputs."""
import os
import subprocess
import tempfile
import time
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parents[4]
DEFAULT = ROOT / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'
G = Path(os.environ.get('GRAIL', DEFAULT)).resolve()


def require(test, why):
    if not test:
        raise SystemExit(why)


def grail(folder, *args):
    with tempfile.TemporaryDirectory() as cache:
        env = dict(os.environ, GRAIL_HOME=str(ROOT), GRAIL_JOBS='2', GRAIL_CACHE_DIR=cache,
                   GRAIL_PKG_STORE=str(folder / 'store'))
        start = time.perf_counter()
        proc = subprocess.run([G, *args], cwd=folder, env=env, capture_output=True, text=True, timeout=60)
        return proc, (time.perf_counter() - start) * 1000


def check(folder, label, source, error='', *, package=False, timed=False):
    path = folder / ('src/main.grl' if package else 'main.grl')
    path.write_text(source + '\n')
    args = [] if package else ['--no-cache', 'main.grl']
    proc, ms = grail(folder, 'check', *args)
    log = proc.stdout + proc.stderr
    if error:
        errors = [line for line in log.splitlines() if line.startswith('error')]
        ok = proc.returncode == 1 and errors and error in errors[0]
    else:
        ok = proc.returncode == 0 and proc.stdout == 'ok\n' and 'error' not in proc.stderr.lower()
    require(ok, f'{label}: expected {error or "ok"}, got {proc.returncode}: {log[:800]}\n{source[:500]}')
    if not timed:
        print(f'{label:24} {error or "ok"}')
    return ms


def coverage(d):
    def row(label, ty, arms, error='', decl=''):
        check(d, label, decl + 'fn f(x:'+ty+')->u64 { match x { '+arms+' } }\nfn main(){}', error)

    row('bool-total', 'bool', 'true=>1,false=>2')
    row('bool-hole', 'bool', 'true=>1', '`false` is not covered')
    row('guard-hole', 'bool', 'true if false=>1,false=>2')  # BUG: missing true
    check(d, 'guard-param', 'fn f(x:bool,ok:bool)->u64{match x{true if ok=>1,false=>2}}fn main(){}')
    row('or-hole', 'bool', 'true | false if false=>1')
    row('guard-default', 'bool', 'true if false=>1,false=>2,_=>0')
    row('guard-name', 'bool', 'n if n=>1', 'non-exhaustive')
    for ty, lit, tail in [('bool', 'true', 'false'), ('u8', '1', '_')]:
        for label, guard in [('retry-', ' if false'), ('duplicate-', '')]:
            row(label+ty, ty, f'{lit}{guard}=>1,{lit}=>2,{tail}=>3', 'duplicate match pattern')
    for name, arms, err in [
        ('range-total', '0..128=>1,128..=255=>2', 'non-exhaustive'),
        ('range-hole', '0..127=>1,128..=255=>2', 'non-exhaustive'),
        ('range-default', '0..128=>1,128..=255=>2,_=>0', ''),
        ('range-hidden', '0..20=>1,3=>2,_=>0', ''),
        ('range-overlap', '0..20=>1,15..30=>2,_=>0', ''),
        ('range-empty', '4..2=>1,_=>0', 'empty range pattern'),
        ('range-wide', '256=>1,_=>0', 'out of range'),
        ('after-default', '_=>0,3=>1', ''),
    ]:
        row(name, 'u8', arms, err)
    e = 'enum E { A(bool), B(bool), C }\n'
    full = 'A(b)=>0,B(_)=>1,C=>2'
    row('enum-total', 'E', full, decl=e)
    row('enum-hole', 'E', 'A(_)=>0', '`B` and `C` are not covered', e)
    row('enum-duplicate', 'E', 'C=>1,C=>2,_=>0', 'duplicate match arm', e)
    row('enum-hidden', 'E', full+',_=>3', 'unreachable _ arm', e)
    row('enum-guard', 'E', 'A(b) if b=>1,_=>0', 'expected `=>`', e)
    row('or-ignore', 'E', 'A(_)|B(_)=>0,C=>1', decl=e)
    row('or-bind', 'E', 'A(b)|B(b)=>0,C=>1', 'binds no payload', e)
    row('nested-bool', 'E', 'A(true)=>1,_=>0', 'truth keyword', e)
    nested = 'enum D { Inner(u64), S }\nenum E { A(D), B }\n'
    row('nested-tag', 'E', 'A(Inner(v))=>1,_=>0', 'expected `)`', nested)
    for name, extra, err in [('nested-total', 'S=>{return 2;}', ''),
                             ('nested-hole', '', '`S` is not covered')]:
        row(name, 'E', 'A(v)=>{ match v { Inner(_)=>{return 1;},'+extra+' } },B=>0', err, nested)
    row('open-spelling', 'E', full, 'unknown compile-time form', '@non_exhaustive pub '+e)


def packages(d):
    for folder, name in [(d, 'app'), (d/'lib', 'dep')]:
        (folder/'src').mkdir(parents=True)
        (folder/'grail.toml').write_text(f'[package]\nname="{name}"\nversion="1.0.0"\n')
    dep = d/'lib/src/dep.grl'
    decl = 'module dep;\npub enum E { A, B%s }\n'
    dep.write_text(decl % '')
    main = 'use dep;\nfn f(x:dep::E)->u64 { match x { A=>1,B=>2%s } }\nfn main(){}'
    (d/'src/main.grl').write_text(main % '')
    proc, _ = grail(d, 'add', '--path', 'lib', '--offline')
    require(proc.returncode == 0 and (d/'grail.lock').is_file(), proc.stderr)
    check(d, 'package-closed', main % '', package=True)
    dep.write_text(decl % ', C')
    check(d, 'package-added', main % '', '`C` is not covered', package=True)
    check(d, 'package-catch', main % ',_=>3', package=True)
    dep.write_text(decl % '')
    check(d, 'package-undo', main % '', package=True)


DROP = """struct G { n:u64 }
impl Drop for G { fn drop(&mut self) { println(self.n); } }
fn g(n:u64)->G { G{n:n} }
struct P { a:G, b:G, c:G }
enum Msg { Full(P), Empty }
fn make()->P { P{a:g(1),b:g(2),c:g(3)} }
"""


def ownership(d):
    def row(label, code, err='', prefix='enum E { A(u64[]), B }\n', init='mut x:=E::A(u64[1]);'):
        check(d, label, prefix+'fn main(){ '+init+code+' }', err)

    moved = 'use of moved'
    for label, subject, body, err in [
        ('move', 'x', 'v:u64[]=a;', ''),
        ('borrow', '&x', 'v:&u64[]=a;', ''),
        ('borrow-move', '&x', 'v:u64[]=a;', 'type mismatch'),
        ('shared-write', '&x', 'a.push(1);', 'mutation through readonly'),
        ('unique-type', '&mut x', 'v:&mut u64[]=a;', ''),
        ('unique-write', '&mut x', 'a.push(1);', ''),
        ('late-write', '&x', 'println(a.len());x=E::B;', ''),
        ('early-write', '&x', 'x=E::B;println(a.len());', 'conflicts with live borrow'),
    ]:
        row(label, 'match '+subject+' { A(a)=>{'+body+'}, B=>{} }', err)
    row('move-again', 'match x { A(a)=>{},B=>{} } match x { _=>{} }', moved)
    row('scalar-copy', 'match &x { A(b)=>{v:bool=b;},B=>{} } match x {_=>{}} match x {_=>{}}',
        '', 'enum E { A(bool), B }\n', 'x:=E::A(true);')
    row('let-else', 'let A(a) = x else {return;}; println(a.len());')
    row('let-fall', 'let A(a) = x else {}; println(a.len());', 'must diverge')
    row('let-loan', 'let A(a) = &x else {return;}; x=E::B;println(a.len());', 'conflicts with live borrow')
    row('if-let', 'if let A(a) = x {println(a.len());}')
    row('if-miss', 'if let A(a) = x {} else {match x {_=>{}}}', moved)
    row('if-nested', 'if let A(a)=x {if let A(b)=y {}}', init='x:=E::B;y:=E::B;')
    row('let-miss', 'let A(a)=x else {match x {_=>{}} return;};', moved)
    row('if-chain', 'if let A(a) = x && let A(b) = y {}', 'need bool', init='x:=E::B;y:=E::B;')
    for name, pat, after, err in [
        ('record', 'a', '', ''), ('record-rest', 'a', 'println(x.b.len());', moved),
        ('record-moved', 'a', 'println(x.a.len());', moved),
        ('move-mode', 'a:move v', '', 'expected `}`'), ('copy-mode', 'a:copy v', '', 'expected `}`'),
        ('ref-mode', 'a:&v', '', 'expected a name'), ('mut-mode', 'a:&mut v', '', 'expected a name'),
    ]:
        src = 'struct R {a:u64[],b:u64[]}\nfn f(x:R){match x { R{'+pat+',..}=>{} } '+after+'} fn main(){}'
        check(d, name, src, err)
    row('has-drop', 'match x {G{n}=>println(n)}', 'implements Drop', DROP, 'x:=g(1);')
    row('drop-ref', 'match &x {G{n}=>println(n)}', '', DROP, 'x:=g(1);')
    row('linear-spelling', '', 'unknown compile-time form', '@linear struct T {n:u64}\n', '')
    row('linear-suffix', '', 'capability classification', 'struct T: linear {n:u64}\n', '')
    row('discard-result', 'fall();', '', 'error Bad { No }\nfn fall()->!u64 { return Bad::No; }\n', '')
    row('guard-move', 'match 1 {n if eat(v)=>{},_=>println(v.len())}', moved,
        'fn eat(b:u8[])->bool {b.len()>0}\n', 'v:=u8[1];')
    for name, test, yes, no, err in [
        ('temporary', '&v', 'v.push(1);', '', ''),
        ('named-hit', 'r', 'v.push(1);', '', 'conflicts with live borrow'),
        ('named-miss', 'r', '', 'v.push(1);', 'conflicts with live borrow'),
        ('still-live', 'r', 'v.push(1);println(r.len());', '', 'conflicts with live borrow'),
    ]:
        row(name, 'match 1 { _ if see('+test+')=>{'+yes+'}, _=>{'+no+'} }', err,
            'fn see(x:&u64[])->bool { x.len()>0 }\n', 'mut v:=u64[1];'+('r:=&v;' if test == 'r' else ''))


def traces(d):
    guard = """fn source()->u64 {println(0);return 3;}
fn tick(n:u64)->bool {println(n);return n==2;}
fn main(){match source(){ 0 if tick(9)=>println(8), 1..5|2..6 if tick(1)=>println(7),
    n if tick(2)=>println(n), _=>println(6) }}"""
    examples = [('guard-order', guard, '0 1 2 3')]
    for label, body, expected in [
        ('record-drop', 'p:=make(); match p { P{b,..}=>println(0) }', '1 3 0 2 9'),
        ('enum-part', 'm:=Msg::Full(make()); match m { Full(p)=>{b:=p.b; println(0);},Empty=>{} }', '0 2 1 3 9'),
        ('enum-ignore', 'm:=Msg::Full(make()); match m { Full(_)=>println(0),Empty=>{} }', '0 1 2 3 9'),
        ('enum-any', 'm:=Msg::Full(make()); match m { _=>println(0) }', '1 2 3 0 9'),
    ]:
        examples.append((label, DROP+'fn main(){ '+body+' println(9); }', expected))
    for label, src, expected in examples:
        (d/'trace.grl').write_text(src+'\n')
        proc, _ = grail(d, 'run', 'trace.grl')
        require(proc.returncode == 0 and proc.stdout.split() == expected.split(),
                f'{label}: expected {expected}, got {proc.stdout} {proc.stderr}')
        print(f'{label:24} {expected}')


def rivals(d):
    def tool(*args, error=''):
        p = subprocess.run(args, cwd=d, capture_output=True, text=True, timeout=30)
        ok = (p.returncode > 0 and error in p.stderr) if error else p.returncode == 0
        require(ok, f'{args}: expected {error or "success"}, got {p.returncode}: {p.stderr}')
        return p.stdout.strip()

    print(tool('rustc', '--version'), 'OCaml', tool('ocamlc', '-version'))
    rust = ('rustc', '--edition=2024')
    (d/'tags.rs').write_text('#[non_exhaustive] pub enum E { A, B }')
    tool(*rust, '--crate-type=lib', 'tags.rs')
    for label, src, err in [
        ('open', 'use tags::E; fn f(x:E){match x {E::A=>(), E::B=>()}}', 'E0004'),
        ('fallback', 'use tags::E; fn f(x:E){match x {E::A=>(), E::B=>(), _=>()}}', ''),
        ('nested', 'fn f(x:Option<bool>){match x {None|Some(true)=>()}}', 'E0004'),
        ('hole', 'fn f(x:bool){match x {true if false=>(), false=>()}}', 'E0004'),
        ('byte', 'fn f(x:u8){match x {0..128=>(),128..=255=>()}}', ''),
        ('move', 'fn f(x:Option<String>){match x {Some(s) if drop(s)==()=>(),_=>()}}', 'E0507'),
        ('rest', 'struct P{a:String,b:String} fn f(x:P){let P{a,..}=x;drop(x.b);drop(a)}', ''),
    ]:
        (d/'test.rs').write_text(src)
        tool(*rust, '--crate-type=lib', '--emit=metadata', '--extern', 'tags=libtags.rlib', 'test.rs', error=err)
        print(f'rust-{label:19} {err or "ok"}')
    for label, cases, err in [
        ('nested', 'None | Some true -> 1', 'warning 8 [partial-match]'),
        ('hole', 'true when false -> 1 | false -> 0', 'warning 8 [partial-match]'),
        ('byte', r"'\000'..'\127' -> 1 | '\128'..'\255' -> 2", ''),
        ('hidden', r"'a'..'z' -> 1 | 'b' -> 2 | _ -> 3", 'warning 11 [redundant-case]'),
    ]:
        (d/'test.ml').write_text('let f = function '+cases+'\n')
        tool('ocamlc', '-warn-error', '+8+11', '-c', 'test.ml', error=err)
        print(f'ocaml-{label:18} {err or "ok"}')

    # Both alternatives match. Does a failed guard retry the second binding?
    (d/'over.rs').write_text("""fn pick(p:(i32,i32))->i32 { match p {
        (x,1)|(2,x) if { print!("{x} "); x==1 } => x, _ => -1 } }
fn main(){println!("{}",pick((2,1)));}""")
    (d/'over.ml').write_text("""let pick = function
 | (x,1) | (2,x) when (print_int x; print_char ' '; x=1) -> x | _ -> -1
let () = print_int (pick (2,1))""")
    tool(*rust, 'over.rs', '-o', 'rs')
    tool('ocamlc', '-o', 'ml', 'over.ml')
    out = tool('./rs'), tool('./ml')
    require(out == ('2 1 1', '2 -1'), f'guard order changed: {out}')
    print('overlap (guard inputs then answer): Rust / OCaml', out)


def scale(d):
    print('tags: wildcard / full / missing last, median of five checks (ms)')
    for n in (256, 1024, 2048, 4096):
        tags = [f'V{i}' for i in range(n)]
        prefix = 'enum E{'+','.join(tags)+'}\nfn f(x:E)->u64{match x{'
        arms = [t+'=>0' for t in tags]
        bodies = ['_=>0', ','.join(arms), ','.join(arms[:-1])]
        times = [[], [], []]
        for repeat in range(5):
            for j in range(3):
                i = (j + repeat) % 3
                src = prefix+bodies[i]+'}}\nfn main(){}'
                err = f'`{tags[-1]}` is not covered' if i == 2 else ''
                times[i].append(check(d, f'{n}/{i}', src, err, timed=True))
        print(f'{n:4}:', ' / '.join(f'{median(sample):.1f}' for sample in times))


if __name__ == '__main__':
    for study in (coverage, packages, ownership, traces, rivals, scale):
        with tempfile.TemporaryDirectory() as tmp:
            study(Path(tmp))
