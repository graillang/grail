# Can an atomic write use one cleanup scope?

**Keep both boundaries.** In Grail at `1538d1266` (read, not run),
[`fs::write_atomic`](../../../../lib/fs.grl#L645-L661) returns `Error!()` both before
and after publication. The same failure tag cannot tell a caller what to undo.

- End the close-on-error block **before** [`file.close()?`](../../../../lib/fs.grl#L774-L785).
  Close consumes the file even on failure. On an earlier write failure, ignore a second
  failure from cleanup so the caller gets the write error.
- End the unlink-on-error block **after** `rename(temp, path)?`, before forwarding
  `sync_dir_of(path)` directly. The temporary name may now belong to somebody else.
  [A trap](../../../../docs/reference.md#L946-L950) skips both guards on the discarded stack.

## Paired runs · x86-64 Linux

Both probes start after creation and model control flow only, not real I/O, durability
or Grail code generation. Letters log attempts: **W** write (stands in for write and data sync),
**C** close, **R** rename, **D** directory sync, **U** unlink temp. Inject at the named
step; W also fails C. Both Rust builds and Zig agreed on all five ordinary outcomes:

| Injection | Attempts | Returned |
|---|---|---|
| O (none) | WCRD | success |
| W + C | WCU | W |
| C | WCU | C |
| R | WCRU | R |
| D | WCRD | D |

### Rust · `rustc 1.98.0 (88d9e12ae 2026-08-18)`

**Read:** [`?` on `Result`](https://doc.rust-lang.org/1.98.0/reference/expressions/operator-expr.html#the-try-propagation-expression)
returns `Err(From::from(e))` (identity here). [`File` drop](https://doc.rust-lang.org/1.98.0/std/fs/struct.File.html)
ignores close errors. [Unwinding](https://doc.rust-lang.org/1.98.0/reference/panic.html#unwinding)
runs live destructors; [abort](https://doc.rust-lang.org/1.98.0/reference/destructors.html#process-termination-without-unwinding) does not.

**Ran:** Drop-only control, C fault: `WCRD`, **success**. The guard closed exactly once
but lost the error and allowed rename. Panic during W: `WCU` with unwind (exit 101),
`W` with abort (134). These are custom guards, not observations of OS close behavior.

**Reject** implicit close as a substitute for Grail’s consuming `File.close`. Reconsider
if a simpler helper reports C before R and still returns W on double failure without
relying on unwinding.

```rust
type R = Result<(), char>;
fn step(f: char, k: char) -> R {
    eprint!("{k}");
    if (f, k) == ('P', 'W') { panic!("write"); }
    if f == k || (f, k) == ('W', 'C') { Err(k) } else { Ok(()) }
}
struct Guard(char, Option<char>);
impl Drop for Guard {
    fn drop(&mut self) {
        if let Some(k) = self.1 { let _ = step(self.0, k); }
    }
}
fn save(f: char, drop_only: bool) -> R {
    let mut temp = Guard(f, Some('U'));
    let mut file = Guard(f, Some('C'));
    step(f, 'W')?;
    if drop_only { drop(file); } else { file.1 = None; step(f, 'C')?; }
    step(f, 'R')?;
    temp.1 = None;
    step(f, 'D')
}
fn main() {
    eprintln!(" control {:?}", save('C', true));
    for f in "OWCRDP".chars() {
        eprint!("{f}: ");
        eprintln!(" {:?}", save(f, false));
    }
}
```

### Zig · `0.14.1` Debug

**Read:** [`try`](https://ziglang.org/documentation/0.14.1/#try) returns the error;
[`errdefer`](https://ziglang.org/documentation/0.14.1/#errdefer) fires on an error return
from its block. [`@panic`](https://ziglang.org/documentation/0.14.1/#panic) invokes a handler.

**Ran:** Panic at W logged only `W` (default handler, 134). Moving C inside its guard
gave `WCCU`, error C. Moving only the direct D return inside the outer guard gave
`WCRDU`, error D: no `try` was needed to trigger the stale unlink.

**Keep** [block-scoped `errdefer`](../../../../docs/reference.md#L420-L424), but don’t rely
on it alone. The Zig probe counts calls; it does not model linear ownership. Grail
already rejects a double close (`linear-errdefer-double-close`,
[E0006](../../../../tests/native-cases.json#L28372-L28380)). **Proposed test:**
pair [rename failure](../../../../tests/native-cases.json#L11691-L11693) with a stub that
reuses the temp name after rename and fails directory sync. If a flatter rewrite preserves
the new occupant, attempts no U on D, yet still attempts U on R, the outer block is dispensable.

```zig
const log = @import("std").debug.print;
const E = error{ W, C, R, D, U };
fn step(f: u8, op: E) E!void {
    const k = @errorName(op)[0];
    log("{c}", .{k});
    if (f == 'P' and k == 'W') @panic("write");
    if (f == k or (f == 'W' and k == 'C')) return op;
}
const Scope = enum { normal, close_in, dir_in };
fn save(f: u8, scope: Scope) E!void {
    {
        errdefer step(f, error.U) catch {};
        {
            errdefer step(f, error.C) catch {};
            try step(f, error.W);
            if (scope == .close_in) try step(f, error.C);
        }
        if (scope != .close_in) try step(f, error.C);
        try step(f, error.R);
        if (scope == .dir_in) return step(f, error.D);
    }
    return step(f, error.D);
}
pub fn main() void {
    save('C', .close_in) catch |e| log(" control {s}\n", .{@errorName(e)});
    save('D', .dir_in) catch |e| log(" control {s}\n", .{@errorName(e)});
    for ("OWCRDP") |f| {
        log("{c}: ", .{f});
        if (save(f, .normal)) |_| log(" ok\n", .{}) else |e| log(" {s}\n", .{@errorName(e)});
    }
}
```

### Replay from repo root (controls first, panic last; stderr traces)

```sh
(
set -eu
memo="$PWD/research/experiments/audit45/comparisons/rust-zig.md"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; cd "$tmp"; ulimit -c 0
export ZIG_GLOBAL_CACHE_DIR="$tmp/global" ZIG_LOCAL_CACHE_DIR="$tmp/local"
rustc -V; zig version
sed -n '/^```rust$/,/^```$/p' "$memo" | sed '1d;$d' >save.rs
sed -n '/^```zig$/,/^```$/p' "$memo" | sed '1d;$d' >save.zig
for p in unwind abort; do
  rustc --edition 2024 -C panic="$p" save.rs -o "r-$p"
  "./r-$p" || echo "$p: $?"
done
zig build-exe -O Debug save.zig -femit-bin=z
./z || echo "zig: $?"
)
```
