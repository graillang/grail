# Workflow audit: what does the next caller need?

Pins: Grail `1538d1266`, `../agent` `a1524f9fa`, `../abundance` `7289e9e21`, `../mothership`
`dac2ed23f`. Paths are repo-relative. Follow a value to its last use or a failure to its
observer. Suggest a local simplification, then test the case that would make it wrong.

## 1. Search with a view; store an owner

Agent `borg/src/tui/tui_markdown.grl:260-268,295,339-350,371-376`: `find_from` takes a
byte view and returns an offset. Bold emphasis copies two delimiter bytes and borrows
the copy; italic passes a slice directly. Neither search keeps the delimiter. By contrast,
link targets go into the caller's `u8[][]`, which owns its bytes.

Grail `compiler/cli.grl:785-788,2229-2265,2406-2411`: `package_view` already owns the
argument from `item`. Try a view for `rest`, copied just to inspect a rule and take
subranges. Keep the stored directory and identity owned. Don't change `item` globally:
`resolved_dirs` pushes its result directly into an owning collection.

```grail
fn repeated(s: &[u8]) -> bool {
    if s.len() < 2 { return false; }
    key := s[..2].copy();
    s[2..].find(&key).is_some()
}

@no_alloc
fn repeated_view(s: &[u8]) -> bool {
    if s.len() < 2 { return false; }
    s[2..].find(s[..2]).is_some()
}
```

Both versions returned false for `x`, `xy`, `xyxz` and true for `xyzxy`. Adding `@no_alloc`
to the first failed through `rt_copy`; the second passed. In a separate `out: &mut u8[][]`
probe, `out.push(s.copy())` passed but `out.push(s)` failed with E0004. A shorter search
does not justify borrowing in storage or across a mutation of the input.

Grail `compiler/native.grl:68876-68902,73404-73421` ties a view to its source but gives
a byte copy independent storage. `compiler/runtime.grl:3224-3230,3560-3572` checks bounds
and writes address/length for a view; a nonempty copy requests `n + 24` bytes and copies `n`.

## 2. Default a missing section, not a broken one

Abundance `src/engine_save.grl:1379-1384,1543-1574` maps JSON parse errors to `None`,
checks object and schema, then requires core sections. Old saves may omit wiring. If
present, `decode_wiring(wv)?` rejects even a missing `blocks` array rather than resetting it.

```grail
use json;
fn enabled(raw: &[u8]) -> bool? {
    mut obj := json::Value::Null;
    match json::parse(raw) {
        v: json::Value => { obj = v; },
        _: json::Error => { return None; },
    }
    _ := obj.as_object()?;
    if let Some(v) = obj.get("lamp") { return Some(v.as_bool()?); }
    Some(false)
}

fn enabled_short(raw: &[u8]) -> bool? {
    obj := json::parse(raw) ?? return None;
    _ := obj.as_object()?;
    if let Some(v) = obj.get("lamp") { return v.as_bool(); }
    Some(false)
}
```

Both returned `Some(false)` for `{}` and explicit false, `Some(true)` for true, `None` for
malformed JSON, `[]`, numeric or null lamp. In this reduction removing the object check
accepted `[]` as false: `get` treats a non-object like a missing key (`lib/json.grl:906-913`).

`json::parse` returns `Error!Value` (`lib/json.grl:64`); bare `?` failed because the caller
returns an option. `?? return None` deliberately drops the error. Keep a match if its
details matter. `v.as_bool()` already returns the required option; no rewrapping needed.
See `compiler/native.grl:72589-72592,72755-72762,72991-73008`.

## 3. Report save failure; tolerate stale recents

Mothership `src/app_native/main.grl:85-106` reports project save status, but after a
successful copy uses the updated recent list in memory. `src/state_crdt/project.grl:716-724`
rejects empty output and maps write failure to false. `src/state_crdt/recents.grl:26-35`
intentionally ignores the list write result.

```grail
use fs;
fn publish(p: &[u8]) -> bool {
    match fs::write_atomic(p, b"on") {
        _: () => true,
        _: fs::Error => false,
    }
}

fn publish_short(p: &[u8]) -> bool {
    fs::write_atomic(p, b"on") ?? return false;
    true
}
```

Both wrote `on` and returned true for a fresh file, false for a missing parent. With
`.ignore(); true` the missing-parent case returned true too. Do not extract one policy
for both callers. Nor does false prove the destination unchanged: `lib/fs.grl:634-660`
renames before syncing the directory. Keep cleanup and that failure path in the library.

## Verification and limits

Grail 0.9.0, `GRAIL_HOME` set to the Grail root, `.work/native/4d8ec64bc1449ad21d59aea7/grail`.
Separate temporary `main.grl` programs with assertions: `check --deny-warnings main.grl`,
then `run main.grl` for positive cases. These are original reductions, not app patches;
no app builds, performance measurements, crash injection or proof of general equivalence.
