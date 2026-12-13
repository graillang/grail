// Appended one block at a time to lending.rs and type-checked (--emit=metadata); never run.
// == r_retain invalid E0499
fn retain<L: Lending>(l: &mut L) -> u64 { let a = l.next().unwrap(); let b = l.next().unwrap(); a.score() + b.score() }
// == r_cb_escape invalid lifetime may not live long enough
fn escape() -> usize { let mut d = Hex::new("41"); let s = with_next(&mut d, |s| s).unwrap(); s.len() }
// == r_find_concrete valid E0499
impl Hex<'_> {
    fn find_direct(&mut self, n: usize) -> Option<&[u8]> {
        while let Some(x) = self.next() { if x.len() >= n { return Some(x); } }
        None
    }
}
// == r_find_gat valid E0499
fn find<L: Lending>(l: &mut L) -> Option<L::Item<'_>> {
    while let Some(x) = l.next() { if x.score() > 9 { return Some(x); } }
    None
}
