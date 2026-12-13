// Rust control: same decoder; one generic consumer over two borrowed item shapes via a GAT.
struct Hex<'s> { src: &'s [u8], pos: usize, buf: Vec<u8> }
struct Pairs<'s>(Hex<'s>);
struct Pair<'a> { key: &'a [u8], val: &'a [u8] }
fn nibble(c: u8) -> u8 { if c >= 97 { c - 87 } else { c - 48 } }
fn score(x: &[u8]) -> u64 { x.iter().fold(x.len() as u64, |h, &b| h * 31 + b as u64) }
impl<'s> Hex<'s> {
    fn new(src: &'s str) -> Self { Hex { src: src.as_bytes(), pos: 0, buf: Vec::new() } }
    fn next(&mut self) -> Option<&[u8]> {
        while self.pos < self.src.len() && self.src[self.pos] == b' ' { self.pos += 1; }
        if self.pos >= self.src.len() { return None; }
        self.buf.clear();
        while self.pos + 1 < self.src.len() && self.src[self.pos] != b' ' {
            self.buf.push(nibble(self.src[self.pos]) * 16 + nibble(self.src[self.pos + 1]));
            self.pos += 2;
        }
        Some(&self.buf)
    }
    // NLL rejects `return Some(x)` from the loop (case r_find_direct); decide, then re-borrow.
    fn find_long(&mut self, n: usize) -> Option<&[u8]> {
        while self.next()?.len() < n {}
        Some(&self.buf)
    }
}
trait Score { fn score(&self) -> u64; }
impl Score for &[u8] { fn score(&self) -> u64 { score(self) } }
impl Score for Pair<'_> { fn score(&self) -> u64 { score(self.key) * 3 + score(self.val) } }
trait Lending {
    type Item<'a>: Score where Self: 'a;
    fn next(&mut self) -> Option<Self::Item<'_>>;
}
impl Lending for Hex<'_> {
    type Item<'a> = &'a [u8] where Self: 'a;
    fn next(&mut self) -> Option<&[u8]> { Hex::next(self) }
}
impl Lending for Pairs<'_> {
    type Item<'a> = Pair<'a> where Self: 'a;
    fn next(&mut self) -> Option<Pair<'_>> {
        let x = self.0.next()?;
        let i = x.iter().position(|&b| b == b'=').unwrap_or(x.len());
        Some(Pair { key: &x[..i], val: &x[i..] })
    }
}
fn checksum<L: Lending>(l: &mut L) -> u64 {
    let mut t = 0;
    while let Some(x) = l.next() { t = t * 7 + x.score(); }
    t
}
fn with_next<R>(d: &mut Hex<'_>, f: impl for<'a> FnOnce(&'a [u8]) -> R) -> Option<R> { Some(f(d.next()?)) }
fn main() {
    let text = "6b3d76 61623d6364 78 48656c6c6f";
    println!("bytes {}", checksum(&mut Hex::new(text)));
    println!("pairs {}", checksum(&mut Pairs(Hex::new(text))));
    println!("find {}", score(Hex::new(text).find_long(4).unwrap()));
    let (mut d, mut t) = (Hex::new(text), 0);
    while let Some(v) = with_next(&mut d, score) { t = t * 7 + v; }
    println!("scoped {t}");
}
