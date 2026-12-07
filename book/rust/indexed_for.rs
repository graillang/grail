// Rust pairs each element with its index through `enumerate()`.
fn main() {
    let names = vec!["ada", "bo", "cy"];
    for (i, name) in names.iter().enumerate() {
        println!("{i}: {name}");
    }
    let mut scores = vec![3u64, 5, 8];
    for (i, s) in scores.iter_mut().enumerate() {
        *s += i as u64 * 10;
    }
    println!("{:?}", scores);
    let weights: [u64; 3] = [2, 4, 6];
    let mut total = 0;
    for (i, w) in weights.into_iter().enumerate() {
        total += i as u64 * w;
    }
    println!("{total}");
}
