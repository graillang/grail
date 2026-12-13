// The workload.grl kernel in Rust. owned: global heap (System malloc). arena: the same generic
// code with every collection in a bump arena (allocator_api), reset per request. view/fixed: spans.
#![feature(allocator_api)]
use std::alloc::{AllocError, Allocator, GlobalAlloc, Global, Layout, System};
use std::cell::Cell;
use std::ptr::NonNull;
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};

struct Counting;
static ALLOCS: AtomicU64 = AtomicU64::new(0);
unsafe impl GlobalAlloc for Counting {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 { ALLOCS.fetch_add(1, Relaxed); unsafe { System.alloc(l) } }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) { unsafe { System.dealloc(p, l) } }
    unsafe fn realloc(&self, p: *mut u8, l: Layout, n: usize) -> *mut u8 {
        ALLOCS.fetch_add(1, Relaxed); unsafe { System.realloc(p, l, n) } }
}
#[global_allocator]
static COUNT: Counting = Counting;

struct Bump { buf: Box<[u8]>, used: Cell<usize> }
unsafe impl Allocator for &Bump {
    fn allocate(&self, l: Layout) -> Result<NonNull<[u8]>, AllocError> {
        let base = self.buf.as_ptr() as usize;
        let start = (base + self.used.get() + l.align() - 1) & !(l.align() - 1);
        if start + l.size() > base + self.buf.len() { return Err(AllocError); }
        self.used.set(start + l.size() - base);
        Ok(NonNull::slice_from_raw_parts(NonNull::new(start as *mut u8).unwrap(), l.size()))
    }
    unsafe fn deallocate(&self, _: NonNull<u8>, _: Layout) {}
}

struct Param<A: Allocator> { key: Vec<u8, A>, value: Vec<u8, A> }
struct Req<A: Allocator> { method: Vec<u8, A>, segs: Vec<Vec<u8, A>, A>, params: Vec<Param<A>, A> }
#[derive(Clone, Copy, Default)]
struct Tok { lo: usize, hi: usize }
#[derive(Clone, Copy, Default)]
struct Pair { key: Tok, value: Tok }

// A tree per request: one allocation per node, in the global heap or the arena.
struct Node<A: Allocator> { left: Option<Box<Node<A>, A>>, right: Option<Box<Node<A>, A>> }
fn make<A: Allocator + Copy>(d: usize, a: A) -> Option<Box<Node<A>, A>> {
    if d == 0 { return None; }
    Some(Box::new_in(Node { left: make(d - 1, a), right: make(d - 1, a) }, a))
}
fn count<A: Allocator>(t: &Option<Box<Node<A>, A>>) -> usize {
    match t { None => 1, Some(n) => 1 + count(&n.left) + count(&n.right) }
}

fn copy<A: Allocator + Copy>(s: &[u8], a: A) -> Vec<u8, A> {
    let mut v = Vec::with_capacity_in(s.len(), a); v.extend_from_slice(s); v
}

// One scanner for every mode: `seg` and `param` receive spans of `line`.
fn scan(line: &[u8], mut seg: impl FnMut(Tok), mut param: impl FnMut(Pair)) -> Tok {
    let n = line.len();
    let mut i = 0;
    while line[i] != b' ' { i += 1; }
    let method = Tok { lo: 0, hi: i };
    i += 2;
    let mut s = i;
    while line[i] != b' ' {
        if line[i] == b'/' { seg(Tok { lo: s, hi: i }); s = i + 1; }
        i += 1;
    }
    seg(Tok { lo: s, hi: i });
    i += 1; s = i;
    let mut eq = i;
    while i < n {
        let c = line[i];
        if c == b'=' || c == b':' { eq = i; }
        else if c == b'&' || c == b';' || c == b' ' {
            param(Pair { key: Tok { lo: s, hi: eq }, value: Tok { lo: eq + 1, hi: i } }); s = i + 1;
        }
        i += 1;
    }
    param(Pair { key: Tok { lo: s, hi: eq }, value: Tok { lo: eq + 1, hi: n } });
    method
}

fn parse_owned<A: Allocator + Copy>(line: &[u8], a: A) -> Req<A> {
    let mut segs = Vec::new_in(a);
    let mut params = Vec::new_in(a);
    let m = scan(line, |t| segs.push(copy(&line[t.lo..t.hi], a)),
        |p| params.push(Param { key: copy(&line[p.key.lo..p.key.hi], a), value: copy(&line[p.value.lo..p.value.hi], a) }));
    Req { method: copy(&line[m.lo..m.hi], a), segs, params }
}

fn digest_owned<A: Allocator>(r: &Req<A>) -> usize {
    let mut t = r.method.len();
    for (k, s) in r.segs.iter().enumerate() { t += s.len() * (k + 1); }
    for p in &r.params { t += p.key.len() * 3 + p.value.len() + p.value[0] as usize; }
    t
}

fn digest_spans(m: Tok, segs: &[Tok], params: &[Pair], src: &[u8]) -> usize {
    let mut t = m.hi - m.lo;
    for (k, s) in segs.iter().enumerate() { t += (s.hi - s.lo) * (k + 1); }
    for p in params { t += (p.key.hi - p.key.lo) * 3 + (p.value.hi - p.value.lo) + src[p.value.lo] as usize; }
    t
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let (mode, n): (&str, usize) = (&args[1], args[2].parse().unwrap());
    let lines: Vec<Vec<u8>> = (0..1024usize).map(|i| {
        let u = (i * 7919) % 100000;
        format!("GET /api/v{}/users/{}/orders/{} limit={}&sort=asc&page={}&fields=id,name,total host:example.com;accept:application/json;user-agent:grail-bench/{};x-request-id:{}",
            i % 3 + 1, u, (i * 31) % 977, i % 50 + 1, i % 7, u, i * 104729).into_bytes()
    }).collect();
    let mut total = 0;
    let before = ALLOCS.load(Relaxed);
    let start = std::time::Instant::now();
    match mode {
        "owned" => for i in 0..n {
            let r = parse_owned(&lines[i % 1024], Global);
            total += digest_owned(&r);
        },
        "arena" => {
            let mut b = Bump { buf: vec![0u8; 8192].into_boxed_slice(), used: Cell::new(0) };
            for i in 0..n {
                { let r = parse_owned(&lines[i % 1024], &b); total += digest_owned(&r); }
                b.used.set(0); // `&mut b` here: no Vec in `b` can still be live
                let _ = &mut b;
            }
        }
        "view" => {
            let (mut segs, mut params) = (Vec::new(), Vec::new());
            for i in 0..n {
                let line = &lines[i % 1024];
                segs.clear(); params.clear();
                let m = scan(line, |t| segs.push(t), |p| params.push(p));
                total += digest_spans(m, &segs, &params, line);
            }
        }
        "fixed" => {
            let (mut segs, mut params) = ([Tok::default(); 16], [Pair::default(); 16]);
            for i in 0..n {
                let line = &lines[i % 1024];
                let (mut ns, mut np, over) = (0, 0, Cell::new(false));
                let m = scan(line, |t| if ns < 16 { segs[ns] = t; ns += 1 } else { over.set(true) },
                    |p| if np < 16 { params[np] = p; np += 1 } else { over.set(true) });
                if !over.get() { total += digest_spans(m, &segs[..ns], &params[..np], line); }
            }
        }
        "tree" => for i in 0..n { let t = make(7 + i % 2, Global); total += count(&t); },
        "tree-arena" => {
            let mut b = Bump { buf: vec![0u8; 8192].into_boxed_slice(), used: Cell::new(0) };
            for i in 0..n {
                { let t = make(7 + i % 2, &b); total += count(&t); }
                b.used.set(0);
                let _ = &mut b;
            }
        }
        _ => panic!("mode"),
    }
    let ns = start.elapsed().as_nanos();
    println!("{} {} {} {}", mode, total, ns, (ALLOCS.load(Relaxed) - before) as usize / n.max(1));
}
