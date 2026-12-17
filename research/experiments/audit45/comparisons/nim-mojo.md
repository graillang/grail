# What can still block while reserving a ticket?

**Check capture cleanup at the lock boundary.** At Grail `1538d1266`,
`FnOnce<no_block>` lets a moved capture sleep in its destructor **before unlock**.
`FnOnce<no_block, drop(no_block)>` catches it, but also rejects some safe transfers.
Keep [result forwarding](../../../../docs/reference.md#L484-L493) independent of both checks.

## One workflow, two boundaries

[`ticket := last.lock(reserve)?;`](../../../../examples/locked_ticket.grl#L19-L30)
forwards `Limit!u64` after unlock; file I/O stays outside. What if `reserve` needs state?
[`Mutex.lock`](../../../../lib/sync.grl#L107-L118) calls `f` between lock and unlock.
An [`FnOnce` call drops the remaining captures](../../../../compiler/native.grl#L64585-L64587).
That cleanup is distinct from a local variable's drop in the callback body.

**Ran** with the tree's cached Grail 0.9.0, Linux x86-64. Save as `main.grl`;
`grail build main.grl -o probe && ./probe` (also `--release`):

```grl
use sync;
use host;

struct Probe<a> { m: &a Mutex<u64>, n: u64 }
impl<a> Drop for Probe<a> {
    fn drop(&mut self) {
        host::sleep_ms(1);
        println(self.m.try_lock(|v| v.*).is_some());
    }
}
fn under<R: Owned + linear>(m: &Mutex<u64>, f: FnOnce<no_block>(&mut u64) -> R) -> R {
    m.lock(f)
}
fn main() {
    m := Mutex::new(2);
    p := Probe { m: &m, n: 3 };
    n := under(&m, [move p] |v| { v.* += p.n; v.* });
    println(n);
    println(m.try_lock(|v| v.*).is_some());
}
```

Both builds printed `false`, `5`, `true`. Single thread: the same mutex was unavailable
in `drop` after the sleep, available immediately after `under`. Calling `m.lock` directly
also gave that sequence (default build). This tests ordering, not elapsed time.

| Change to the probe (ran, default build) | Result |
| --- | --- |
| Remove `<no_block>` from `under` | E6150 forwarding `f` into `lock` |
| Replace `v.* += p.n` with `x := p; v.* += x.n` | E6150: local drop reaches sleep |
| Add `drop(no_block)` alongside `no_block` | E6122: capture cleanup reaches sleep |
| With both bounds use `[&p]` | `5`, `true`, `true`: caller drops `p` |
| Use `[copy p]` instead of `[move p]` | Rejected: `Probe` isn't `Copy` |

## Nim 2.4.4 — distinguish propagation from prohibition (read, not run)

In Nim's [manual example][nim], `{.raises: [], effectsOf: callback.}` lets a wrapper
contribute no tracked exceptions of its own. Pass `doRaise` and the *caller* must allow
`IOError` or handle it. [Tags][tags] work analogously; `forbids: [Blocking]` could
exclude a chosen tag, not discover every blocking primitive. [1.6.20][old] documents
these rules behind `--experimental:strictEffects`; [2.4.4's checker][pass] gates the
looser behavior on legacy `laxEffects` instead.

A [concept][concept] can require operations; it doesn't make `sink T` a must-consume
promise. [`sink`][sink] can copy absent proof of last use and needn't consume the value.
`ensureMove` fails if a move cannot be proved; [`=copy` can be disabled][copy].
Even violating [implicit `raises: []` on `=destroy`][hooks] gets a compatibility
warning. That exception check says nothing about waiting.

**Reject delayed effects alone for `lock`.** A caller allowed to wait for the mutex
must still reject a sleeping callback. Put the two [effect bounds](../../../../docs/reference.md#L817-L827)
on `f`; `lock` itself can wait. **Falsifier:** if checking invocation alone covered all
work under the mutex, the moved probe would fail like the local or its first `try_lock`
would succeed. Neither happened here.

## Mojo 1.3.0 — separate transfer from permission to discard (read, not run)

[`run_action`][mojo] forwards the callback's `raises ErrorType` (`Never` if nonraising).
Its `thin` argument is **noncapturing**: no evidence there about destroying `p`.
For [closures][capture], `{var p}` copies at definition and needs `ImplicitlyCopyable`;
`{var p^}` transfers. [Ordinary destruction follows last use; `not Deinitable`][deinit]
requires deliberate consumption or transfer. Don't port the old decorator: even
[1.0.0][prior] said `@explicit_destroy` alone no longer opted out.

**Adapt the [pass-through example][pass-thru], not its syntax.** Mojo's `T: Movable`
can return `value^`; `T: Deinitable` permits implicit disposal. Grail spells the choice
from the other direction: `+ linear` *removes* permission to silently drop `R`, so more
callers qualify. **Ran:** in a temporary copy of `examples/locked_ticket.grl`, using
`under(last, reserve)?` with both effect bounds preserved `1`, `ticket 1`, `full`.
Removing `+ linear` rejected `Limit!u64` (E6201), not the borrowed probe's `u64`.

**Test before requiring both bounds everywhere.** With an owned `Slow { n: u64 }`
whose `Drop` only sleeps, `[move s] |v| { v.* += s.n; s }` returned `s` through
`under` (ran); adding `drop(no_block)` rejected even that transfer (E6122).
**Proposed test for `lock`:** check cleanup of just the captures left after the call.
Reject that rule if it permits the original sleep or rejects the transfer, borrow, or
`Limit!u64`. This assumes a call on every normal path; `try_lock` can skip `f`.

[nim]: https://github.com/nim-lang/Nim/blob/fb70e19b9ad56e973408e95ddbf90eced9c41ce9/doc/manual.md?plain=1#L5593-L5662
[tags]: https://github.com/nim-lang/Nim/blob/fb70e19b9ad56e973408e95ddbf90eced9c41ce9/doc/manual.md?plain=1#L5693-L5736
[old]: https://github.com/nim-lang/Nim/blob/19fdbfc173bfccb64cb64e0a963e69f52f71fc73/doc/manual.rst?plain=1#L4792-L4797
[pass]: https://github.com/nim-lang/Nim/blob/fb70e19b9ad56e973408e95ddbf90eced9c41ce9/compiler/sempass2.nim#L817-L847
[concept]: https://github.com/nim-lang/Nim/blob/fb70e19b9ad56e973408e95ddbf90eced9c41ce9/doc/manual.md?plain=1#L3119-L3147
[sink]: https://github.com/nim-lang/Nim/blob/fb70e19b9ad56e973408e95ddbf90eced9c41ce9/doc/destructors.md?plain=1#L323-L383
[copy]: https://github.com/nim-lang/Nim/blob/fb70e19b9ad56e973408e95ddbf90eced9c41ce9/doc/destructors.md?plain=1#L232-L237
[hooks]: https://github.com/nim-lang/Nim/blob/fb70e19b9ad56e973408e95ddbf90eced9c41ce9/doc/destructors.md?plain=1#L148-L154
[mojo]: https://github.com/modular/modular/blob/10bc34d0f7556a865a901890a862fc7d1e4fe06b/Mojo/docs/site/manual/errors/index.mdx?plain=1#L673-L728
[capture]: https://github.com/modular/modular/blob/10bc34d0f7556a865a901890a862fc7d1e4fe06b/Mojo/docs/site/manual/functions/closures.mdx?plain=1#L199-L227
[deinit]: https://github.com/modular/modular/blob/10bc34d0f7556a865a901890a862fc7d1e4fe06b/Mojo/docs/site/manual/lifecycle/explicit-destroy.mdx?plain=1#L12-L39
[pass-thru]: https://github.com/modular/modular/blob/10bc34d0f7556a865a901890a862fc7d1e4fe06b/Mojo/docs/site/manual/lifecycle/explicit-destroy.mdx?plain=1#L106-L132
[prior]: https://github.com/modular/modular/blob/10bc34d0f7556a865a901890a862fc7d1e4fe06b/Mojo/docs/site/releases/v1.0.0.md?plain=1#L338-L354
