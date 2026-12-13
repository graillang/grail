// Rust rival for drop/run.py: the same drop-order probes as the Grail table, one per argument.
use std::fmt::Write;
use std::sync::Mutex;
static LOG: Mutex<String> = Mutex::new(String::new());
fn say(n: u64) { write!(LOG.lock().unwrap(), "{n} ").unwrap(); }
struct G(u64);
impl Drop for G { fn drop(&mut self) { say(self.0); } }
fn g(n: u64) -> G { G(n) }
struct P { a: G, b: G }
fn two(_a: G, _b: G) { say(0); }
enum List { Nil, Cons(u64, Box<List>) }

fn case(name: &str) {
    match name {
        "scope" => { let _a = g(1); let _b = g(3); }
        "fields" => { let _p = P { b: g(2), a: g(1) }; say(0); }
        "params" => two(g(1), g(2)),
        "temps" => { say(g(1).0 + g(2).0); say(0); }
        "if-temp" => { if g(1).0 == 1 { say(0); } say(9); }
        "match-temp" => { match g(1).0 { 1 => say(0), _ => say(8) } say(9); }
        "vector" => { let _v = vec![g(1), g(2)]; say(0); }
        "overwrite" => { let mut a = g(1); a = { say(5); g(2) }; say(0); drop(a); }
        "partial" => { let p = P { a: g(1), b: g(2) }; let _a = p.a; say(0); }
        "unwind" => {
            let r = std::panic::catch_unwind(|| { let _a = g(1); say(0); panic!("trap"); });
            say(if r.is_err() { 7 } else { 8 });
        }
        "deep" => {
            let mut l = List::Nil;
            for i in 0..1_000_000 { l = List::Cons(i, Box::new(l)); }
            say(1);
            drop(l);
        }
        _ => panic!("unknown case"),
    }
}

fn main() {
    std::panic::set_hook(Box::new(|_| {}));
    let name = std::env::args().nth(1).unwrap();
    std::thread::Builder::new().stack_size(8 << 20).spawn(move || case(&name)).unwrap().join().ok();
    println!("{}", LOG.lock().unwrap().trim_end());
}
