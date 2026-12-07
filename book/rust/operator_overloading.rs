// `std::ops` is the same set of traits; Rust needs `AddAssign` spelled out for `+=`.
use std::ops::{Add, AddAssign, Mul, Neg};

#[derive(Clone, Copy)]
struct V2 {
    x: i64,
    y: i64,
}

impl Add for V2 {
    type Output = V2;
    fn add(self, other: V2) -> V2 {
        V2 { x: self.x + other.x, y: self.y + other.y }
    }
}

impl Mul<i64> for V2 {
    type Output = V2;
    fn mul(self, k: i64) -> V2 {
        V2 { x: self.x * k, y: self.y * k }
    }
}

impl Neg for V2 {
    type Output = V2;
    fn neg(self) -> V2 {
        V2 { x: -self.x, y: -self.y }
    }
}

impl AddAssign for V2 {
    fn add_assign(&mut self, other: V2) {
        *self = *self + other;
    }
}

fn main() {
    let a = V2 { x: 1, y: 2 };
    let b = V2 { x: 3, y: -1 };
    let c = a + b * 2;
    println!("{} {}", c.x, c.y);
    let mut p = -c;
    p += V2 { x: 10, y: 10 };
    println!("{} {}", p.x, p.y);
}
