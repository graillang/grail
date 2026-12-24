
## Edit a running program

`grail run --reload` runs a program, and every time you save a source it builds the program again
and moves the running program's state into the new build. A game keeps its world, an audio engine
its patch and transport, and the new code takes over at the next frame or block. The old code is
never patched under its live stack frames: each build runs as its own process, a *worker*, and the
only thing that crosses from one worker to the next is the state the program declared, as a
checked snapshot.

```sh
grail run --reload game.grl -- --level 3
```

The state is whatever you declare, and you write how it is saved and loaded. `lib/reload.grl` gives
a session for one schema - a name and a version - and a typed encoding: every value is written with
its kind, so a load that asks for the wrong kind is refused at that byte instead of reading garbage.
`Writer` writes tagged `u64`, `i64`, `f64`, `bool`, `bytes`, `text` and `count` values (plus
`payload()` for the bytes so far); `Reader` reads them back with `u64()`, `i64()`, `f64()`,
`bool()`, `bytes()`, `text()` and `count()` (each returning `Error!T`) and answers `version()` and
`at_end()`.

```grl
use reload;
use host;

struct Player {
    x: f64,
    y: f64,
    health: u64
}
struct World {
    tick: u64,
    players: []Player
}
fn save(w: &World, out: &mut reload::Writer) {
    out.u64(w.tick);
    out.count(w.players.len());
    for p in &w.players {
        out.f64(p.x);
        out.f64(p.y);
        out.u64(p.health);
    }
}
fn load(r: &mut reload::Reader) -> reload::Error!World {
    tick := r.u64()?;
    mut players := []Player();
    for i in r.count()? {
        x := r.f64()?;
        y := r.f64()?;
        health := r.u64()?;
        players.push(Player { x, y, health });
    }
    World { tick, players }
}
fn main() {
    mut session := reload::session(reload::schema("game", 1));
    mut world := session.resume(load, save) ?? World { tick: 0, players: []Player() };
    loop {
        world.tick += 1; // one frame
        if session.hand_over(&world, save) {
            return; // the new build has the world: release the window and the device
        }
        host::sleep_ms(16);
    }
}
```

`resume` gives the state the previous worker handed over, or `None` for the first one. `hand_over`
is where the state is whole - between frames, ticks or audio blocks - and answers `true` once the
new build has taken it; the old worker then returns from `main`, so its window, device and files
close in the usual way before the new worker goes on. Outside `grail run --reload` the session is
inactive: `resume` answers `None`, `hand_over` `false`, and the same program runs as it always
does. The corpus case `reload-state-game-and-audio` holds a game's world and an audio patch and
transport in one state.

### What is checked

The new worker checks the snapshot before any of its own code runs, and refuses it when:

- it is not a snapshot of this encoding, or its digest does not match (it was damaged);
- it holds another program's state (the schema name differs);
- its version is not one this build reads: by default only its own, and `reads_from(n)` declares
  older versions this build migrates - `load` asks `r.version()` which one it has;
- `load` stops before the last value, or reads a value of another kind;
- saved again, the loaded state is not the snapshot it came from (for the current version), which
  catches a `load` that reads fields into each other's places.

A refused handover changes nothing: the supervisor prints why, the new worker ends, and the old one
goes on with its state. So does a build that fails to compile.

```text
reload: refused: the snapshot is `game` version 1, and this build reads version 2 only (declare `reads_from(1)` and migrate in load); generation 2 keeps running
```

Bumping the schema version is how you say the state's shape changed. Add `reads_from` and a branch
in `load` when the old state can be carried over. Here version 2 gives the world a name, and a
version 1 world gets a default one:

```grl
struct World {
    tick: u64,
    name: string
}
fn save(w: &World, out: &mut reload::Writer) {
    out.u64(w.tick);
    out.text(&w.name);
}
fn load(r: &mut reload::Reader) -> reload::Error!World {
    tick := r.u64()?;
    mut name := "unnamed".to_string();
    if r.version() >= 2 {
        name = r.text()?;
    }
    World { tick, name }
}
fn main() {
    mut session := reload::session(reload::schema("game", 2).reads_from(1));
    mut world := session.resume(load, save) ?? World { tick: 0, name: "new".to_string() };
    // ...
}
```

### How it works

The supervisor builds each generation into its own image, so a running worker's executable is never
rewritten. A worker opens its session with `resume`, which tells the supervisor it can hand over.
On a change the supervisor asks the running worker to hand over; at its next `hand_over` the worker
writes the snapshot and waits. The supervisor starts the new build with that snapshot. The new
worker checks it and answers. If it accepts, the old worker returns from `main`, and only once it
has ended does the new one run its code, so the two never run the program at the same time. If it
refuses, the old worker resumes. A program that opens no session is restarted from scratch on a
change, and a worker that does not reach `hand_over`, or answer, within ten seconds is stopped.
When a worker ends on its own, the run ends with its status, like `grail run`.

Nothing native crosses: no memory, no code addresses, no handles, no closures. A handle to a window
or a device belongs to the process that opened it, so the state holds what is needed to open it
again (a size, a device name), not the handle. `grail run --reload` needs a POSIX host (Linux or
macOS) to stop a worker that does not answer.
