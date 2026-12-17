# Jai and Odin: who owns the bytes after `request` returns?

**Test one Grail library edit, not an implicit parameter.** Let Borg encode directly
into the request it already owns. Keep the allocating entry point for journal users.
Changing where temporaries live and eliminating those temporaries are different edits.
This is a call-site test, not a rerun of [foundations44's allocator survey][prior].

## One edit at Grail `1538d1266`

Read `borg/src/cli.grl:386–390`: `talk` builds the request, **then** sends it once.
In `borg/src/client.grl:31–41`, `request` starts with `hello`, copies `frames(events)`
into that vector and appends the end marker. `borg/src/frames.grl:308–311` simply
returns `encode_stream(events)`. In `borg/src/events.grl:1361–1426` each `encode_body`
returns another vector, copied after a tag and four little-endian length bytes.
Preserve the journal bytes and the single send; streaming straight to a socket changes
what can fail halfway. I ran only the Python check below on committed bytes, not Grail,
Jai or Odin. The two alternative app designs are hypotheses.

## Jai — reject a scope switch as the solution here

**Read via transcript.** Jonathan Blow, *Demo: Implicit Context*, 2015-05-21
([14:02][inherit], [16:13–19:03][concat]; [transcript mirror][transcript]).
Blow copies the context, changes allocator **and data**, then pushes it for a block.
The same `concat` now charges the pool 13 bytes instead of zero; the old context
resumes outside. This is a real editing advantage for a library you cannot change.
At [42:32–44:53][array] he describes an array remembering its allocator across calls,
breaks the example, then fixes the missing data pointer. That's evidence about this
example, not proof of today's array growth rules. [Balbaert §25.3][community] reports
`push_allocator(temp)` and scope restoration; that's a community account, not a
verified compiler version. Neither source establishes static escape checks or ABI cost.

**Apply the distinction.** In a Jai-style port, override only around `frames(events)`;
restore the context, copy the bytes into the durable `out`, **then** reset the pool.
No encoder signatures change. Neither copy loop disappears. Restoring the old
context does not reclaim the pool. Moving the override out to cover `request`
can put the returned bytes in that pool too: resetting on return would precede `send`.
Even moving first growth into the block warrants checking which allocator sticks.

**Reopen if** a scoped prototype rejects a pooled request escaping across reset,
keeps caller storage valid under nested use, and lowers median time per request
versus direct emission below on mixed batches, including reset, at no higher peak
memory. The demo measures neither this workload nor the cost of checking escapes.

## Odin — adapt explicit output forwarding; leave scratch policy separate

**Read, `dev-2026-12`, `709b1cf510c9`.** The [official example][context] passes
the scoped context by pointer on Odin-convention calls. But [array reserve][reserve]
uses the context only to fill an unset allocator; growth uses the stored one.
A scope change alone does not tell a reviewer where an existing buffer will grow.

In [JSON `marshal`][marshal], the caller can override `allocator := context.allocator`.
`marshal` owns the builder, destroys it on error and forwards through
`marshal_to_builder` to `marshal_to_writer`. The builder adapter translates short
writes to out-of-memory. [Sorting map keys][sort] in the writer still uses
`context.temp_allocator`. The owning wrapper skips its
[default temp guard][guard] when the result allocator equals the temp allocator:
rewinding there could invalidate the **result**. The guard checks for the default
temp data; it is not general protection for arbitrary allocators. Even [rewind][end]
can zero released bytes. An explicit writer guarantees neither zero scratch nor
constant-time cleanup.

**Test in two modules.** Replace `framed := borg_frames::frames(events)` and its copy
loop in `client.grl` with `borg_events::append_stream(&mut out, events)` (sketch).
In `events.grl`, make `encode_stream` the owning wrapper. Change `encode_body` to
append; its 28 `&mut out` arguments become `out`. Existing `push_*` helpers already
forward a destination. Write tag and four placeholder bytes, append the body, patch
the length by **index**, not a pointer held across growth. No new framing overload,
allocator argument or writer trait. This still grows a vector; even with spare space
the `Status` arm calls `status_name` (`borg/src/journal.grl:187–197`) for an owned
string. Don't infer [`@no_alloc`][effect] from the destination parameter.

**Drop the change if** bytes differ. Check `borg/tests/frames_test.grl:360–369,624–640`
**and** the pinned parity file below: `capture` calls `frame_of`, which shares the
encoder, so both sides of the in-process assertion can drift together. Force growth
after a hello and test an empty batch. Also drop if interleaved release runs on small
and large batches reduce neither allocation traffic nor instructions, or consistently
regress latency. Measure build/check time separately.

## Ran: framing arithmetic, not a compiler or performance test

From repo root, replay the four `clean` bodies behind a prefix. The two copy loops
account for **181 + 201 = 382 byte appends** in source, excluding vector growth and
control frames. Direct emission trades those for 16 extra header writes. This does
not measure heap calls, optimizer behavior or field encoding.

```sh
python3 - <<'PY'
from subprocess import check_output
rows = check_output(['git', 'show', '1538d1266:borg/tests/parity/frames.txt'], text=True)
frames = [bytes.fromhex(r.split()[-1]) for r in rows.splitlines() if r.startswith('frame clean ')]
out = bytearray(b'prefix')  # stand-in for the already written hello
for f in frames:
    at = len(out)
    out.extend([f[0], 0, 0, 0, 0])
    out.extend(f[5:])  # replay the body; no field encoding in this model
    out[at+1:at+5] = (len(out) - at - 5).to_bytes(4, 'little')
assert out == b'prefix' + b''.join(frames)
bodies = sum(len(f) - 5 for f in frames)
stream = sum(map(len, frames))
assert (len(frames), bodies, stream) == (4, 181, 201)
print(bodies + stream)  # 382
PY
```

[prior]: ../../foundations44/allocation/README.md
[inherit]: https://www.youtube.com/watch?v=ciGQCP6HgqI&t=842s
[concat]: https://www.youtube.com/watch?v=ciGQCP6HgqI&t=973s
[array]: https://www.youtube.com/watch?v=ciGQCP6HgqI&t=2552s
[transcript]: https://reducer.xgoose.org/items/11178
[community]: https://github.com/Ivo-Balbaert/The_Way_to_Jai/blob/1865271e66ba75e6b6c7a732283d734bf8a13ba5/book/25A_Context.md?plain=1#L134-L138
[context]: https://github.com/odin-lang/Odin/blob/709b1cf510c95f4890976aae2f57e06e2efde230/examples/demo/demo.odin#L831-L869
[reserve]: https://github.com/odin-lang/Odin/blob/709b1cf510c95f4890976aae2f57e06e2efde230/base/runtime/dynamic_array_internal.odin#L14-L32
[marshal]: https://github.com/odin-lang/Odin/blob/709b1cf510c95f4890976aae2f57e06e2efde230/core/encoding/json/marshal.odin#L154-L184
[sort]: https://github.com/odin-lang/Odin/blob/709b1cf510c95f4890976aae2f57e06e2efde230/core/encoding/json/marshal.odin#L421-L424
[guard]: https://github.com/odin-lang/Odin/blob/709b1cf510c95f4890976aae2f57e06e2efde230/base/runtime/default_temporary_allocator.odin#L52-L77
[end]: https://github.com/odin-lang/Odin/blob/709b1cf510c95f4890976aae2f57e06e2efde230/base/runtime/default_temp_allocator_arena.odin#L286-L317
[effect]: ../../../../docs/reference.md#checked-effects
