// Rust has no `defer`: a guard value's `Drop` runs at scope exit, and an error-only cleanup is a
// guard that is disarmed on success.
struct Defer<F: FnMut()>(F);
impl<F: FnMut()> Drop for Defer<F> {
    fn drop(&mut self) {
        (self.0)();
    }
}

struct ErrDefer<F: FnMut()> {
    armed: bool,
    f: F,
}
impl<F: FnMut()> Drop for ErrDefer<F> {
    fn drop(&mut self) {
        if self.armed {
            (self.f)();
        }
    }
}

#[derive(Debug)]
enum Setup {
    Refused,
}

fn open_two(fail: bool) -> Result<u64, Setup> {
    println!("open a");
    let mut undo_a = ErrDefer { armed: true, f: || println!("undo a") };
    println!("open b");
    let mut undo_b = ErrDefer { armed: true, f: || println!("undo b") };
    if fail {
        return Err(Setup::Refused);
    }
    undo_b.armed = false;
    undo_a.armed = false;
    Ok(2)
}

fn main() {
    {
        let _one = Defer(|| println!("closed 1"));
        let _two = Defer(|| println!("closed 2"));
        println!("working");
    }
    println!("{}", open_two(false).unwrap_or(0));
    println!("{}", open_two(true).unwrap_or(0));
}
