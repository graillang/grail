// Rust spells the enum at each use (or imports its variants); `#[repr(u8)]` fixes the
// representation, and `unwrap_or` is the fallback.
#[allow(dead_code)]
#[derive(Clone, Copy)]
#[repr(u8)]
enum Blend {
    Opaque = 0,
    Alpha = 1,
    Additive = 4,
}

enum Shape {
    Circle(u64),
    Square(u64),
    Empty,
}

fn area(shape: Shape) -> u64 {
    match shape {
        Shape::Circle(r) => 3 * r * r,
        Shape::Square(side) => side * side,
        Shape::Empty => 0,
    }
}

fn is_blended(mode: Blend) -> bool {
    match mode {
        Blend::Alpha | Blend::Additive => true,
        Blend::Opaque => false,
    }
}

fn find(values: &[u64], wanted: u64) -> Option<u64> {
    for (i, x) in values.iter().enumerate() {
        if *x == wanted {
            return Some(i as u64);
        }
    }
    None
}

fn main() {
    let mode = Blend::Additive;
    println!("{}", mode as u8);
    println!("{}", is_blended(mode));
    println!("{}", area(Shape::Square(4)) + area(Shape::Circle(1)) + area(Shape::Empty));
    let values = vec![7u64, 9, 11];
    println!("{}", find(&values, 11).unwrap_or(99));
    println!("{}", find(&values, 5).unwrap_or(99));
}
