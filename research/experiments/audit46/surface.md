# Translating an error without repeating the match

**Keep the conversion visible.** Unlike [discarding a failure](../audit45/workflows.md),
these callers need a different typed error. Nine of eleven arms in two selected files
repeat a local conversion. A helper works across success types, but passing the
converter by name can lose an allocation proof.

## Where the rule holds (and where it doesn't)

Read-only `git show REV:path` in the sibling repos. Count all `=>` lines naming the
specified error in each file, then inspect the surrounding match and caller.

- Agent `a1524f9fa`, `borg/src/providers/prov_router.grl`: **5/7** `net_http::HttpError`
  arms (704, 712, 732, 755, 762) return `NetError` via `http_failure` (422). Success
  just continues. Both parser operations return unit (`borg/src/net/net_http.grl:292,321`).
  **Same type pair, different policy:** request encoding (830, 846–853) uses `net_error`
  instead. Polling (1549–1557) converts but also closes and schedules retry or failure.
- Abundance `7289e9e21`, `src/biomes.grl`: **4/4** `abundance_pyjson::Error` arms
  (104, 1814, 1919, 2096) move the message into the local error via `fail` (32).
  Success is a string twice and owned bytes twice (`src/pyjson.grl:22,40,386`).
  Three sites initialize a mutable destination before matching (1809, 1914, 2091).

## Three ways to write the same two calls

**Library only, ran.** One local adapter over [map_err](../../../lib/results.grl#L3-L10).
For Agent, use `http_failure` as the converter at the five parser sites. For Abundance,
wrap `fail` once and bind the converted success directly instead of assigning a temporary.
The first operation below can stop the second; the second returns an owner, not a view.
`@no_alloc` is an extra stress test, not a claim about either app.

```grail
@derive(Error) struct Ink { code: u64 }
@derive(Error) struct Page { code: u64 }
fn classify(e: Ink) -> Page { Page { code: e.code + 10 } }
fn gate(bad: bool) -> Ink!() { if bad { return Ink { code: 1 }; } () }
fn draw(bad: bool, buf: u8[]) -> Ink!u8[] { if bad { return Ink { code: 2 }; } buf }
fn adapt<T: linear>(r: Ink!T) -> Page!T { r.map_err(|e| classify(e)) }
@no_alloc
fn layout(a: bool, b: bool, buf: u8[]) -> Page!u8[] {
    adapt(gate(a))?;
    adapt(draw(b, buf))
}
fn test(a: bool, b: bool, want: u64) {
    match layout(a, b, u8[42]) {
        v: u8[] => { assert(want == 0 && v.len() == 1 && v[0] == 42); },
        e: Page => { assert(want == e.code); },
    }
}
fn main() {
    test(false, false, 0); test(true, false, 11);
    test(false, true, 12); test(true, true, 11);
    println("ok");
}
```

**Existing matches, ran.** Remove `adapt` and replace the body of `layout` with:

```grail
    match gate(a) {
        _: () => {},
        e: Ink => { return classify(e); },
    }
    match draw(b, buf) {
        v: u8[] => v,
        e: Ink => classify(e),
    }
```

**Language change, not implemented.** Suppose `?` on an unmatched failure could
invoke a unique registered `Ink` → `Page` converter, only on failure. The body becomes
`gate(a)?; draw(b, buf)?`. The helper already cuts eight body lines to two plus one
definition. Implicit conversion cuts 35 characters to 22 (excluding indentation and newlines),
not counting registration. It turns today's type error into an invisible policy choice:
the Agent encoder could now accept the parser's classification. A second converter
needs an ambiguity rule; adding one could break existing callers. Keep exact matches
first and check effects at every inserted call if pursuing this.

## Controls and replay

Grail `034188c98`, Linux x86-64, [wave-one binary hash](../audit45/README.md),
`GRAIL_HOME` rooted at a disposable `git archive 034188c98 lib` extraction with
`compiler/` and `runtime/` linked. Fresh temporary `main.grl` per variant/profile:
`grail check --deny-warnings main.grl` then `grail run main.grl` on acceptance;
repeat with `--release` before the filename. **6 ran, 8 rejected per profile.**

- Both versions print `ok` (bytes `[42]`, errors 11, 12, 11). Inlining `.map_err(|e| classify(e))`
  at both calls passes too. Changing just the second mapping to add 20 instead of 10
  passes with 12 changed to 22; setting both flags still yields 11. Types alone can't tell.
- `.map_err(classify)` twice passes without `@no_alloc`; with it, rejected for an
  indirect call, even with `@no_alloc` on `classify` too. Binding the converter as
  `f: fn<no_alloc>(Ink) -> Page = classify;` and passing `f` likewise fails, yet calling
  `f(e)` in both match arms passes. This is missing proof, not measured allocation.
- In `classify`, build `v := u64[e.code];` and use `v[0]` instead of `e.code` in the sum:
  match and adapter both reject via `rt_alloc`; the bounded pointer binding rejects E6150.
  Bare `?` fails (wrong failure set); dropping just the first `?` from the adapter
  version leaves `Page!()` unhandled (E6200).

Teach the helper first. Check why the bounded function loses its guarantee through
`map_err` before adding conversion syntax; retain the allocating and discard failures.
These are original reductions, not app builds, migration counts or timing measurements.
