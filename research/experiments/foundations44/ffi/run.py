"""0.6.0 Linux/x86-64 FFI snapshot. Only known-valid programs execute."""
import itertools
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path.cwd()
DEFAULT = ROOT / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'
G = str(Path(os.environ.get('GRAIL', DEFAULT)).resolve())
os.environ['GRAIL_HOME'] = str(Path(os.environ.get('GRAIL_HOME', ROOT)).resolve())
os.environ.setdefault('GRAIL_JOBS', '2')


def require(condition, why):
    if not condition:
        raise SystemExit(why)


def command(*args, error='', code=0):
    p = subprocess.run(args, check=False, capture_output=True, text=True, timeout=60)
    log = p.stdout + p.stderr
    require(p.returncode == code and error in log, f'{args}: expected {code} {error!r}\n{log}')
    return p.stdout


def check(source, reject=''):
    Path('probe.grl').write_text(source + '\n')
    for flags in (['--no-cache'], []):
        try:
            out = command(G, 'check', '--module-root', '.', *flags, 'probe.grl',
                          error=reject, code=1 if reject else 0)
            require(reject or out == 'ok\n', out)
        except SystemExit as e:
            raise SystemExit(f'{source}\n{e}') from e


def boundary():
    gate = 'extern C call requires an unsafe block'
    check('extern "C" fn f()->u64; fn main(){println(f());}', gate)
    cb = 'extern "C" fn cb(x:u64)->u64{x} '
    check(cb + 'fn main(){println(cb(1));}', gate)
    check(cb + 'fn main(){p:=cb;println(p(1));}')
    check('fn invoke(f:cfn(u64)->u64)->u64 { return f(0); } fn main(){}')
    check('extern "C" fn load()->cfn(u64)->u64; '
          'fn main(){mut f:cfn(u64)->u64; unsafe {f=load();} println(f(0));}')
    check('extern "C" fn call(f:cfn(u64)->u64)->u64; '
          'fn cb(x:u64)->u64{x} fn main(){unsafe {println(call(cb));}}', 'type mismatch')
    check('extern "C" fn cb(x:u64)->u64{assert(x!=0);x} fn main(){}')
    r = '@c struct R { x:u64 } '
    check(r + 'extern "C" fn cb(r:byval R)->u64{r.x} fn main(){}',
          'a C callback cannot take a record by value')
    export = r + 'extern "C" fn cb(r:R)->u64{r.x} '
    check(export + 'fn main(){p:cfn(R)->u64=cb;}')
    check(export + 'fn main(){p:cfn(byval R)->u64=cb;}', 'called from f_native_iface_decl_ref')
    check(r + 'fn f()->CPtr{r:=R{x:1};unsafe {return r.cptr();}} fn main(){}',
          'cannot return a C pointer')
    check(r + 'extern "C" fn alias(p:CPtr)->CPtr; '
          'fn f()->CPtr{r:=R{x:1};unsafe {return alias(r.cptr());}} fn main(){}')
    check(r + 'extern "C" fn fill(r:&mut R)->i32; '
          'fn main(){mut r:R; unsafe { fill(&mut r); } println(r.x);}')
    check('handle H; extern "C" fn new_h()->H; extern "C" fn close_h(h:H); '
          'fn main(){unsafe {h:=new_h();close_h(h);close_h(h);}}')
    check('extern "C" fn look(p:CPtr); fn main(){unsafe {look(CPtr::null());}}')
    check('extern "C" fn str(s:CStr); fn main(){unsafe {str("hi".cstr());}}',
          'requires the literal to end in a NUL')
    check(r'fn f()->CStr{v:="a\0";unsafe {return v.cstr();}} fn main(){}',
          'cannot return a C pointer')
    check('extern "C" as "same" fn f(x:u64); extern "C" as "same" fn g(x:f64); fn main(){}')
    print('check: direct gated, cfn ungated, byval-cfn mismatch ICE, cptr loans end at C results')


HEADER = r'''typedef struct { double d; int i; } R;
R edit(R v);
int look(const R *r);
enum E { A=0, B=0xffffffffU }; struct S { enum E e; int n; };
__attribute__((ms_abi)) int alt(int x);
typedef int (*CB)(int);
int apply(CB f, int n);
'''

CLIENT = r'''module demo;
use b;
fn main(){ r:=b::R{d:2.0,i:40}; unsafe { v:=b::edit(r); println(v.i); } }
'''

SHIM = r'''#include "a.h"
#include <stddef.h>
_Static_assert(sizeof(R)==16 && _Alignof(R)==8 && offsetof(R,i)==8,"R");
_Static_assert(sizeof(struct S)==8 && _Alignof(struct S)==4 && offsetof(struct S,n)==4,"S");
R edit(R v){ v.i += (int)v.d; return v; }
int look(const R *r){ return r->i; }
int apply(CB f, int n){return f(n);}
const char *absent(void){return 0;}
int first(const char *s){return s[1];}
'''

VALID = r'''@c struct R { d:f64, i:i32 }
extern "C" lib "shim.o" fn edit(v:byval R)->R;
extern "C" lib "shim.o" as "look" fn read_i(v:R)->i32;
extern "C" lib "shim.o" fn apply(f:cfn(i32)->i32,n:i32)->i32;
extern "C" lib "shim.o" fn absent()->CStr;
extern "C" lib "shim.o" fn first(s:CStr)->i32;
extern "C" fn status(n:i32)->i32 { if n==0 {return -3;} return n; }
fn main()->u64{
    r:=R{d:2.0,i:40};
    unsafe {
        v:=edit(r); println(read_i(r)); println(read_i(v)); println(v.d);
        println(apply(status,0)); println(apply(status,9));
        println(absent().to_bytes().len()); println(first("a\0b\0".cstr()));
    }
    return 0;
}
'''


def bindings():
    Path('refuse.h').write_text('struct Flags { int bit:2; };\n')
    command(G, 'bindgen', '--strict', 'refuse.h', '-o', 'flags.grl', code=1, error='bit-field')
    require(not Path('flags.grl').exists(), 'partial binding')
    Path('a.h').write_text(HEADER)
    command(G, 'bindgen', '--strict', 'a.h', '-o', 'b.grl')
    binding = Path('b.grl').read_text()
    for fragment in ('R_SIZE: u64 = 16;', 'R_ALIGN: u64 = 8;', 'R_OFFSET_I: u64 = 8;',
                     'fn edit(a0: R) -> R;', 'fn look(a0: CPtr) -> i32;', 'pub e: i64,',
                     'S_SIZE: u64 = 16;', 'S_ALIGN: u64 = 8;', 'S_OFFSET_N: u64 = 8;',
                     'extern "C" fn alt(a0: i32) -> i32;', 'fn apply(a0: CMutPtr, a1: i32)'):
        require(fragment in binding, f'missing {fragment}:\n{binding}')
    check(CLIENT)
    check(CLIENT.replace('unsafe', ''), 'extern C call requires an unsafe block')
    print('strict: bit-field refused; edit pointer, S 16/8/8, alt default ABI, CB data pointer')


RUST = r'''#[repr(C)] pub struct R { d:f64, i:i32 }
#[repr(C)] pub struct S { e:u32, n:i32 }
const _: () = {
    assert!(size_of::<R>()==16 && std::mem::offset_of!(R,i)==8);
    assert!(size_of::<S>()==8 && std::mem::offset_of!(S,n)==4);
};
unsafe extern "C" { fn edit(v:R)->R; pub safe fn abs(x:i32)->i32; }
pub fn magnitude()->i32 { abs(-1) }
pub fn call(r:R)->R { unsafe {edit(r)} }
pub fn invoke(f:unsafe extern "C" fn(i32)->i32)->i32 { unsafe {f(0)} }
'''

RUST_DROP = 'use std::os::fd::OwnedFd;\npub fn twice(f: OwnedFd) { drop(f); drop(f); }\n'
RUST_NUL = 'fn main() { print!("{}", std::ffi::CString::new("a\\0b").is_err()); }\n'
VERIFY = r'''#include "a.h"
#define SAME(f, t) _Static_assert(__builtin_types_compatible_p(__typeof__(f), t), #f)
#ifdef OLD
SAME(edit, R (const R *)); SAME(alt, int (int)); SAME(apply, int (void *, int));
_Static_assert(sizeof(struct S) == 16, "S");
#else
SAME(edit, R (R)); SAME(alt, __attribute__((ms_abi)) int (int)); SAME(apply, int (CB, int));
_Static_assert(sizeof(struct S) == 8, "S");
#endif
SAME(look, int (const R *));
'''

ZIG = r'''const c = @cImport({ @cInclude("a.h"); });
comptime {
    if (@sizeOf(c.R)!=16 or @offsetOf(c.R,"i")!=8 or @sizeOf(c.struct_S)!=8 or @offsetOf(c.struct_S,"n")!=4) @compileError("layout");
}
export fn roundtrip(r:c.R) c.R { return c.edit(r); }
export fn invoke(cb:c.CB) c_int { return c.apply(cb, 0); }
'''


def native():
    check('extern "C" lib "absent.o" fn ghost(); fn main(){}')
    linker = shutil.which('ld.lld')
    if linker:
        command(G, 'build', '--module-root', '.', 'probe.grl', code=1, error='cannot open absent.o')
        print('link: unreferenced declaration still requires absent.o')
    else:
        print('link: SKIP (ld.lld)')
    cc = shutil.which('cc')
    if not cc:
        print('C: SKIP (cc)')
        return
    Path('verify.c').write_text(VERIFY)
    for flag, fails in (('-DOLD', 4), ('-DNEW', 0)):
        p = subprocess.run([cc, '-fsyntax-only', '-std=gnu11', flag, 'verify.c'],
                           check=False, capture_output=True, text=True, timeout=60)
        require(p.returncode == (1 if fails else 0)
                and p.stderr.count('static assert') == fails, p.stderr)
    print('verify: C rejects 0.6 binding meaning 4/4 (edit, alt, apply, S); corrected 0/4')
    if shutil.which('clang'):
        Path('use.c').write_text('#include "a.h"\nR f(R x){return edit(x);}\nint g(void){return alt(1);}\n')
        command('clang', '-S', '-emit-llvm', '-o', 'use.ll', 'use.c')
        ir = Path('use.ll').read_text()
        require('@edit(double, i32)' in ir and 'win64cc i32 @alt' in ir, ir)
        print('clang: edit(R) is (double, i32); alt is win64cc')
    Path('shim.c').write_text(SHIM)
    command(cc, '-std=gnu11', '-Wall', '-Werror', '-c', 'shim.c', '-o', 'shim.o')
    if not linker:
        print('run: SKIP (ld.lld)')
        return
    Path('valid.grl').write_text(VALID)
    out = command(G, 'run', '--module-root', '.', 'valid.grl')
    require(out == '40\n42\n2\n-3\n9\n0\n0\n', out)
    print('run: byval 40->42, callback -3/9, null CStr len 0, C sees "a\\0b" as "a"')


def zlib():
    header = Path('/usr/include/zlib.h')
    if not header.exists() or '#define ZLIB_VERSION "1.4"' not in header.read_text():
        print('zlib: SKIP (zlib.h 1.4)')
        return
    command(G, 'bindgen', str(header), '-o', 'z.grl')
    own = re.compile(r'pub extern "C" fn (deflate|inflate|compress|uncompress|gz|adler32|crc32'
                     r'|zlib|zError|get_crc_table)')
    fns = [line for line in Path('z.grl').read_text().splitlines() if own.match(line)]
    pointer = [line for line in fns if re.search(r'CPtr|CMutPtr|CStr|cfn', line)]
    back = [line for line in fns if line.startswith('pub extern "C" fn inflateBack(')]
    require((len(fns), len(pointer)) == (88, 81) and 'cfn' not in back[0], (fns, back))
    print('zlib: 81/88 functions pointer-shaped; inflateBack callbacks become CMutPtr')


def rivals():
    if shutil.which('rustc') and '2024' in command('rustc', '--help'):
        Path('demo.rs').write_text(RUST)
        command('rustc', '--edition=2024', '--crate-type=lib', '--emit=metadata', 'demo.rs')
        for form in ('unsafe {edit(r)}', 'unsafe {f(0)}'):
            Path('demo.rs').write_text(RUST.replace(form, form[8:-1]))
            command('rustc', '--edition=2024', '--crate-type=lib', '--emit=metadata',
                    'demo.rs', code=1, error='error[E0133]')
        Path('drop.rs').write_text(RUST_DROP)
        command('rustc', '--edition=2024', '--crate-type=lib', '--emit=metadata', 'drop.rs',
                code=1, error='error[E0382]')
        Path('nul.rs').write_text(RUST_NUL)
        command('rustc', '--edition=2024', '-o', 'nul', 'nul.rs')
        require(command('./nul') == 'true', 'CString')
        print('Rust: safe fn decl ok; direct/indirect need unsafe; OwnedFd reuse E0382; NUL Err')
    else:
        print('Rust: SKIP (edition 2024)')
    if shutil.which('zig') and command('zig', 'version').startswith('0.14.'):
        cache = ['--global-cache-dir', 'global', '--cache-dir', 'local']
        text = command('zig', 'translate-c', '-I.', 'a.h', *cache)
        for fragment in ('extern fn edit(v: R) R;', 'enum_E = c_uint;',
                         'alt(x: c_int) callconv(.{ .x86_64_win = .{} })',
                         'CB = ?*const fn (c_int) callconv(.c) c_int;'):
            require(fragment in text, f'zig translate-c lacks {fragment}')
        Path('z.zig').write_text(ZIG)
        command('zig', 'build-obj', '-I.', 'z.zig', '-fno-emit-bin', *cache)
        print('Zig: byval, c_uint enum, win64 callconv, nullable typed callback; no unsafe')
    else:
        print('Zig: SKIP (0.14.x)')


def schedules():
    # Q queue, B begin, R last read, E end; S stop new queues, F free.
    traces = [''.join(t) for t in itertools.permutations('QBRESF')
              if all(t.index(a) < t.index(b) for a, b in ('QB', 'BR', 'RE', 'QS', 'SF'))]
    # Wait for active callbacks only: zero at free, but queued work can start later.
    inactive = [t for t in traces if not t.index('B') < t.index('F') < t.index('E')]
    drained = [t for t in traces if t.index('E') < t.index('F')]
    # Forgotten token: no stop; scope exit X interleaves with an eventual callback.
    exits = ['QBRE'[:i] + 'X' + 'QBRE'[i:] for i in range(5)]
    stack = [t.replace('X', 'F') for t in exits]

    def bad(rows):
        return sum('F' in t and t.index('F') < t.index('R') for t in rows), len(rows)

    scores = list(map(bad, (traces, inactive, drained, stack, exits)))
    require(scores == [(3, 10), (1, 5), (0, 4), (3, 5), (0, 5)], scores)
    print('teardown late reads: unregister {}/{}, +idle {}/{}, +drain {}/{}; '
          'leaked token stack {}/{}, owned {}/{}'.format(*sum(scores, ())))


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        os.chdir(tmp)
        os.environ['GRAIL_CACHE_DIR'] = str(Path.cwd() / 'cache')
        boundary()
        bindings()
        native()
        zlib()
        rivals()
        schedules()
        os.chdir(ROOT)
