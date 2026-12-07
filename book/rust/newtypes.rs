// A tuple-struct newtype is Rust's `distinct`; `..Default::default()` fills the other fields.
#[derive(Clone, Copy, Default)]
pub struct EntityId(u32);

impl EntityId {
    fn next(self) -> EntityId {
        EntityId(self.0 + 1)
    }
}

#[derive(Default)]
struct Spawn {
    id: EntityId,
    x: f32,
    y: f32,
    health: u32,
}

fn main() {
    let first = EntityId(41);
    let second = first.next();
    println!("{}", second.0);
    let spawn = Spawn { id: second, health: 100, ..Default::default() };
    println!("{} {} {} {}", spawn.id.0, spawn.x, spawn.y, spawn.health);
}
