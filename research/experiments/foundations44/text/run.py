"""Grail 0.6.0 text snapshot. Only WELL + benchmark inputs execute."""
import os
import re
import shutil
import statistics
import subprocess
import tempfile
import unicodedata
from pathlib import Path

DEFAULT = 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'
G = str(Path(os.getenv('GRAIL') or DEFAULT).resolve())
ENV = dict(os.environ, GRAIL_HOME=str(Path(os.getenv('GRAIL_HOME', '.')).resolve()),
           GRAIL_JOBS=os.getenv('GRAIL_JOBS', '2'))


def require(ok, detail):
    if not ok:
        raise SystemExit(f'UNEXPECTED {detail}')


def compile_grl(tmp, src, args, error=''):
    with tempfile.TemporaryDirectory(dir=tmp) as cache:
        require('~' not in src or not args.startswith('build'), 'FF probe is compile-only')
        Path(tmp, 'p.grl').write_bytes(src.encode().replace(b'~', b'\xff'))
        p = subprocess.run([G, *args.split(), 'p.grl'], cwd=tmp, capture_output=True, timeout=300,
                           env=dict(ENV, GRAIL_CACHE_DIR=cache))
        log = (p.stdout + p.stderr).decode(errors='replace')
        require(p.returncode == int(bool(error)) and error in log, (args, src[:140], error, p.returncode, log[-1200:]))


# ~ stands for ONE raw FF source byte. Never link or execute this module.
ASM = r"""fn ff() -> string { return f"~{42}"; }
fn fmt() -> string { return format("~"); }
fn plain() -> string { return "~"; }
fn raw(b: &[u8]) -> string { return f"{b}"; }
fn fmtpad(n: u64) -> string { return f"{n:08}"; }
fn app(b: &[u8]) -> string { mut s := "".to_string(); s.append(b); return s; }
fn copy(b: &[u8]) -> string { return b.text(); }
fn sv(s: &str) -> u64 { return s[..1].len(); }
fn so(s: string) -> u64 { return s[..1].len(); }
fn main() {}"""


def inventory(tmp):
    rows = [
        ('x := utf8::Utf8String { bytes: u8[255] };', ''),
        ('mut x := utf8::Utf8String::empty(); x.bytes.push(255);', ''),
        ('mut x := "é".to_string(); x[0] = 255;', 'immutable'),
        ('mut x := "é".to_string(); b := x.bytes(); x.append("a"); println(b);', 'E0008'),
        ('mut x := u8[1]; t := x.to_str()!; x[0] = 255; println(t);', 'E0008'),
        ('x := u8[255]; take(&x);', 'bytes are not'),
        (r'x := b"\xff"; x.to_str_unchecked();', 'requires an unsafe block'),
        ('x := "é"; s: string = x;', ''),
        ('x := "é"; take(x[..2]);', 'bytes are not'),
        ('x: &str = "é"; take(x[..2]);', ''),
        ('x: &str = "~";', 'not valid UTF-8'),
        (r'x := "\xff";', 'invalid UTF-8'),
        (r'x := "\u{d800}";', 'surrogate'),
        (r'x := f"\u{e9}{1}";', 'unmatched brace'),
        (r'x := f"\u{e9} {1}";', ''),
        ('x := string::new();', 'unknown function `new`'),
        (r'x := "a\0".cstr();', 'requires an unsafe block'),
        (r'x := unsafe { "abc".cstr() };', 'end in a NUL'),
        (r'x := unsafe { "a\0b\0".cstr() };', ''),
    ]
    quiet = [('s := "abc"; return s.len();', 'rt_lit'), ('s: &str = "abc"; return s.len();', ''),
             ('return f"id={n}".len();', 'rt_new'), ('return t.chars().count();', 'rt_copy'),
             ('return t.char_count();', ''), ('s := b.to_str()!; return s.len();', '')]
    for body, err in rows + quiet:
        src = 'use strings;\n'
        if (body, err) in quiet:
            src += '@no_alloc fn f(n: u64, t: &str, b: &[u8]) -> u64 { '+body+' } fn main() {}'
        else:
            src += ('use utf8;\n' if 'utf8::' in body else '') + 'fn take(x: &str) {} fn main() { '+body+' }'
        compile_grl(tmp, src, 'check --no-cache', err)
    compile_grl(tmp, ASM, '--target x86_64 --overflow=checked p.s')
    code = Path(tmp, 'p.s').read_text()
    for name, calls in dict(ff='new fmt_raw fmt_num', fmt='new fmt_raw', plain='string_lit',
                            raw='new fmt_seq utf8', fmtpad='new new fmt_num fmt_pad utf8',
                            app='lit copy append_text', copy='text', sv='str_slice_into', so='slice_into').items():
        block = code.split(f'\nf_main_{name}:\n')[1].split('.size')[0]
        got = re.findall(r'call rt_(\w+)', block)
        require(got == calls.split() and (name not in ('ff', 'fmt', 'plain') or '.byte 255\n' in block), (name, got))
    print(f'{len(rows)+len(quiet)} checks + 9 asm: Utf8String forge/write accepted; FF unguarded in f and format')


# Explicit UAX #29 fixture; NOT a segmenter. Enumerate non-empty byte spans.
CLUSTERS = ['é', '👩‍💻']
S = ''.join(CLUSTERS)


def rivals():
    def spans(units):
        pos = [0]
        for u in units:
            pos.append(pos[-1] + len(u.encode()))
        return {(i, j) for j in pos for i in pos if i < j}
    byte = spans('x' * len(S.encode()))  # Go/Zig byte slicing
    scalar = spans(S)                   # Rust str.get
    cluster = spans(CLUSTERS)           # Swift Character walk
    keys = ['é', 'é', 'É', 'É']
    nn = len({unicodedata.normalize('NFC', k) for k in keys})
    require(cluster < scalar < byte and (len(byte), len(scalar), len(cluster)) == (105, 15, 3), 'spans')
    require(len(set(keys)) == 4 and nn == 2 and (0, 1) in scalar - cluster, 'identity')
    # Recoverable raw ranges vs text boundaries: independent strict decoder oracle.
    valid = set()
    for i, j in byte:
        try:
            S.encode()[i:j].decode()
            valid.add((i, j))
        except UnicodeDecodeError:
            pass
    require(valid == scalar, 'UTF-8 boundary model')
    print('model Go/Zig, Rust, Swift: spans 105/15/3; distinct keys 4/4/2')


WELL = """use strings;
use utf8;
use time;
use env;
fn probe<a>(data: &a [u8]) {
    print("{} {} ", data.is_utf8(), data.utf8_error() ?? 99);
    match data.to_str() {
        e: strings::Error => { match e { InvalidUtf8(at) => { print("-{}", at); } } },
        v: &a str => { print(v); }
    }
    match data.to_string() {
        e: strings::Error => { match e { InvalidUtf8(at) => { print("-{}", at); } } },
        v: string => { print(v); }
    }
    println("|{}", data.to_text_lossy());
}
fn test() {
    s: &str = "é👩‍💻";
    println("{} {} {} {}", s.len(), s.char_count(), s[1], s[0..3]);
    for p in s.char_indices() { println("{} {}", p.0, p.1.u32()); }
    a := "é"; b := "é"; println("{} {} {} {}", a == b, b < a, a[..1].len(), b.find(b"e")!);
    x := utf8::Utf8String::from_text("é".to_string()); y := x.to_ascii_upper(); println(y.as_bytes());
    n := 12; println(f"id={n:08}");
    CASES
}
"""


def cases():
    probes = []
    expected = [f'14 5 204 {S[:2]}', *(f'{len(S[:i].encode())} {ord(c)}' for i, c in enumerate(S)),
                'false true 1 0', 'É', 'id=00000012']
    for hx in ['', '00', '7f', 'c280', 'dfbf', 'e0a080', 'ed9fbf', 'ee8080', 'f0908080', 'f48fbfbf',
               '80', 'c080', 'e09fbf', 'eda080', 'f0808080', 'f4908080', 'f5808080', 'ff', 'c2',
               'e282', 'f09f92', '61e28241', 'c2a2f09f9241']:
        data = bytes.fromhex(hx)
        probes.append('probe(u8[' + ','.join(map(str, data)) + ']);')
        try:
            prefix = 'true 99 ' + data.decode()*2
        except UnicodeDecodeError as e:
            prefix = f'false {e.start} -{e.start}-{e.start}'
        expected.append(prefix + '|' + data.decode(errors='replace'))
    return WELL.replace('CASES', '\n'.join(probes)), '\n'.join(expected)+'\n'


# Each loop visits 256 prebuilt records cyclically. Expected per-iteration checksums.
LINE = 'id=100000;é' + 'a'*128 + '/tail'
MODES = {
    'bytes': ('total += b[3..9].parse_u64()!;', 100127.5),
    'checked': ('s := b.to_str()!; total += s[3..9].parse_u64()!;', 100127.5),
    'text': ('s: &str = &lines[i % 256]; total += s[3..9].parse_u64()!;', 100127.5),
    'find': ('total += b.find(b"/tail")!;', LINE.encode().index(b'/tail')),
    'near': ('total += b.find(b"'+'a'*31+'z") ?? 999;', 999),
    'endhit': ('total += filtered(b, b"/tail")!;', LINE.encode().index(b'/tail')),
    'endmiss': ('total += filtered(b, b"'+'a'*31+'z") ?? 999;', 999),
    'count': ('total += b.char_count();', len(LINE)),
    'chars': ('total += b.chars().count();', len(LINE)),
    'literal': ('s := "abc"; total += s.len();', 3),
    'static': ('s: &str = "abc"; total += s.len();', 3),
    'format': ('s := f"id={u}"; total += s[8].u64();', 52.453125),
    'pad': ('s := f"id={u:08}"; total += s[10].u64();', 52.453125),
    'reuse': ('buf.clear(); buf.append_format("id={}", u); total += buf[8].u64();', 52.453125),
}
BENCH = """
fn filtered(s: &[u8], key: &[u8]) -> u64? {
    n := key.len();
    if n == 0 { return Some(0); }
    if n > s.len() { return None; }
    last := key[n - 1];
    for i in s.len() - n + 1 {
        if s[i + n - 1] == last {
            mut j := 0;
            while j < n && s[i + j] == key[j] { j += 1; }
            if j == n { return Some(i); }
        }
    }
    return None;
}
fn main() {
    args := env::args(); mode := args[1].copy();
    if mode == "test" { test(); return; }
    n := args[2].parse_u64()!;
    mut lines := string[];
    for i in 256 { lines.push(f"id={100000 + i};éTAIL/tail"); }
    mut buf := u8[]; mut total := 0;
    start := time::now();
    LOOPS
    println("{} {}", total, start.elapsed_ns());
}
"""


def program():
    src, expected = cases()
    loops = []
    for mode, (stmt, _) in MODES.items():
        if 'b.' in stmt or 'b[' in stmt or 'filtered(' in stmt:
            stmt = 'b := lines[i % 256].bytes(); ' + stmt
        if mode in ('format', 'reuse', 'pad'):
            stmt = 'u := 100000 + i % 256; ' + stmt
        loops.append('if mode == "'+mode+'" { for i in n { '+stmt+' } }')
    return src + BENCH.replace('TAIL', 'a'*128).replace('LOOPS', '\n'.join(loops)), expected


def timed(tmp, mode, n, tool=(), binary='./release'):
    cmd = [*tool, binary, mode, str(n)]
    out = subprocess.check_output(cmd, cwd=tmp, timeout=90, text=True).split()
    require(len(out) == 2 and int(out[0]) == n * MODES[mode][1], (cmd, out))
    return int(out[1]) / n


def blocks(tmp, mode):
    # Non-inlined native runtime. Difference cancels process and input setup.
    counts = []
    for n in (256, 512):
        timed(tmp, mode, n, ['valgrind', '-q', '--tool=callgrind', '--callgrind-out-file=call'], './dev')
        names, total, target = {}, 0, ''
        for line in Path(tmp, 'call').read_text().splitlines():
            m = re.match(r'(c?fn)=\((\d+)\)(?: (.*))?', line)
            if m:
                names.setdefault(m[2], m[3])
                if m[1] == 'cfn':
                    target = names[m[2]]
            elif line.startswith('calls=') and target in ('rt_alloc', 'rt_alloc_unzeroed'):
                total += int(line[6:].split()[0])
        counts.append(total)
    return (counts[1]-counts[0])/256


def main(tmp):
    inventory(tmp)
    rivals()
    src, expected = program()
    for binary, flags in [('dev', ''), ('release', '--release')]:
        compile_grl(tmp, src, f'build --overflow=checked {flags} -o {binary}')
        out = subprocess.check_output(['./'+binary, 'test'], cwd=tmp, timeout=20).decode()
        require(out == expected, (binary, out, expected))
    print('native + checked release: 23 UTF-8 cases, offsets, slices, order, ASCII case anomaly, padding')
    results = []
    for mode in MODES:
        n = 256 * (100 if mode in ('checked', 'near', 'count', 'chars') else 2000)
        timed(tmp, mode, 256)
        ns = statistics.median(timed(tmp, mode, n) for _ in range(5))
        results.append(f'{mode}={ns:.1f}')
    print('release ns/op:', *results)
    if shutil.which('valgrind'):
        alloc = {k: blocks(tmp, k) for k in ('literal', 'static', 'format', 'pad', 'reuse', 'checked', 'chars')}
        require(alloc == dict(literal=1, static=0, format=2, pad=4, reuse=0, checked=0, chars=2), alloc)
        print('native blocks/op:', *(f'{k}={v:g}' for k, v in alloc.items()))
    else:
        print('native blocks/op: SKIP (no valgrind)')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory(prefix='grail-text-') as tmpdir:
        main(tmpdir)
