// Rust's standard library has neither: a flag set is a hand-written mask over the enum's
// discriminants, and a bump arena is a crate (bumpalo); this twin keeps a mark-and-rewind counter.
#[allow(dead_code)]
#[derive(Clone, Copy)]
#[repr(u8)]
enum Access {
    Read = 0,
    Write = 1,
    Exec = 2,
}

#[derive(Default)]
struct Flags(u64);
impl Flags {
    fn set(&mut self, a: Access) { self.0 |= 1 << a as u8; }
    fn clear(&mut self, a: Access) { self.0 &= !(1 << a as u8); }
    fn has(&self, a: Access) -> bool { self.0 & (1 << a as u8) != 0 }
}

struct Scratch {
    used: usize,
    values: Vec<u64>,
}
impl Scratch {
    fn alloc(&mut self, v: u64) -> usize {
        self.values.push(v);
        self.used += 8;
        self.values.len() - 1
    }
}

fn main() {
    let mut perms = Flags::default();
    perms.set(Access::Read);
    perms.set(Access::Exec);
    println!("{}", perms.has(Access::Read));
    println!("{}", perms.has(Access::Write));
    perms.clear(Access::Read);
    println!("{}", perms.has(Access::Read) || perms.has(Access::Exec));

    let mut scratch = Scratch { used: 0, values: Vec::with_capacity(32) };
    let mark = (scratch.used, scratch.values.len());
    let a = scratch.alloc(40);
    let b = scratch.alloc(2);
    println!("{}", scratch.values[a] + scratch.values[b]);
    scratch.used = mark.0;
    scratch.values.truncate(mark.1);
    println!("{}", scratch.used);
}
