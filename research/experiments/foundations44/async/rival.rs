// Rust rival: stackless futures. Std only, a hand-written executor (no runtime crate).
//   rival            future sizes, yield cost, cancellation by drop
//   rival K          K parked tasks held for 700 ms, for an RSS sample
use std::cell::RefCell;
use std::collections::VecDeque;
use std::future::Future;
use std::pin::Pin;
use std::rc::Rc;
use std::task::{Context, Poll, Waker};
use std::time::Instant;

struct Yield(bool);
impl Future for Yield {
    type Output = ();
    fn poll(mut self: Pin<&mut Self>, cx: &mut Context) -> Poll<()> {
        if self.0 { return Poll::Ready(()); }
        self.0 = true;
        cx.waker().wake_by_ref();
        Poll::Pending
    }
}
fn yield_now() -> Yield { Yield(false) }

// Every local that lives across an `.await` is stored in the state machine.
async fn leaf(n: u8) -> u8 { let b = [n; 256]; yield_now().await; b[255] }
async fn mid(n: u8) -> u8 { let a = [n; 64]; let x = leaf(n).await; let y = leaf(x).await; a[63] ^ x ^ y }
async fn top(n: u8) -> u8 { let c = [n; 32]; mid(n).await ^ c[31] }
async fn spin(n: u64) -> u64 { for _ in 0..n { yield_now().await; } n }

type Task = Pin<Box<dyn Future<Output = u64>>>;

fn run(mut q: VecDeque<Task>) {
    let mut cx = Context::from_waker(Waker::noop());
    while let Some(mut t) = q.pop_front() {
        if t.as_mut().poll(&mut cx).is_pending() { q.push_back(t); }
    }
}

// Reads four chunks from a shared source, one per wake-up.
async fn read4(src: Rc<RefCell<VecDeque<u8>>>) -> Vec<u8> {
    let mut got = Vec::new();
    while got.len() < 4 {
        if let Some(c) = src.borrow_mut().pop_front() { got.push(c); }
        yield_now().await;
    }
    got
}

// A timeout is a drop: after `rounds` polls the future is destroyed at whatever await it reached.
fn timeout<F: Future>(f: F, rounds: usize) -> Option<F::Output> {
    let mut cx = Context::from_waker(Waker::noop());
    let mut f = Box::pin(f);
    for _ in 0..rounds {
        if let Poll::Ready(v) = f.as_mut().poll(&mut cx) { return Some(v); }
    }
    None
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() > 1 {
        let k: usize = args[1].parse().unwrap();
        let mut cx = Context::from_waker(Waker::noop());
        let mut parked: Vec<Task> = Vec::new();
        for _ in 0..k {
            let mut t: Task = Box::pin(async { std::future::pending::<()>().await; 0 });
            let _ = t.as_mut().poll(&mut cx);
            parked.push(t);
        }
        std::thread::sleep(std::time::Duration::from_millis(700));
        println!("{}", parked.len());
        return;
    }
    println!("sizes leaf={} mid={} top={}", std::mem::size_of_val(&leaf(1)),
             std::mem::size_of_val(&mid(1)), std::mem::size_of_val(&top(1)));
    let n = 2_000_000u64;
    let start = Instant::now();
    run(VecDeque::from(vec![Box::pin(spin(n)) as Task, Box::pin(spin(n))]));
    println!("yield_ns {:.1}", start.elapsed().as_nanos() as f64 / (2 * n) as f64);
    let src = Rc::new(RefCell::new(VecDeque::from(vec![1u8, 2, 3, 4])));
    let done = timeout(read4(src.clone()), 2);
    println!("drop done={} consumed={} left={}", done.is_some(), 4 - src.borrow().len(), src.borrow().len());
}
