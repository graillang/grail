# Gate 5 Newcomer Trial — Phase 8, trial 3 (`bced66dc8`)

*Run by session `01a29afd` on 2026-12-24 against `main` `bced66dc8` (compiler build `664397dc8`), after the
trial-2 items landed. Same protocol, tasks and grader as trials 1-2; four new testers (`newcomer-p8-t3-*`) in
`/tmp/newcomer-p8-t3/`, reading only `book/` and `docs/` (no `docs/design/`).*

Trial-2 fix spot-checked first: `[move a]` of an `Atomic` now moves it (E0006 on reuse; loop backedge error in a
loop), and a shared `[&c]` capture across four tasks counts to 4.

## Scorecard

| Task | Grader | doc | limitation | bug | poor-message | Total |
|---|---|---:|---:|---:|---:|---:|
| http_server | PASS | 3 | 0 | 0 | 0 | 3 |
| generic_btree | PASS | 0 | 1 | 0 | 1 | 2 |
| zero_alloc_codec | PASS | 0 | 0 | 0 | 1 | 1 |
| clib_cli | PASS | 2 | 0 | 0 | 0 | 2 |
| **Total** | **4 / 4** | **5** | **1** | **0** | **2** | **8** |

Trials 1/2/3: 14 / 9 / 8 items. **Not clean.** The http_server task compiled on its first `grail check` (no
compiler friction at all), and zero_alloc_codec is down to one message.

## Items
1. **poor-message, reclassified as bug by `01a29afd` (generic_btree): `self.m(self.field, ..)` is refused inside a
   generic `impl`.** Reproduced and reduced: with `impl<K> T<K> { fn split(&mut self, i: u64, k: u64) {..}
   fn go(&mut self, key: K) -> u64 { self.split(self.root, 0); 0 } }` → `E0008 reference access conflicts with
   active borrow`, pointing at the return type's end ("`self` borrows this value here") and a later unrelated line.
   The same code in a non-generic `impl` compiles (8/8 variants: generic → refused in all 4, non-generic → accepted
   in all 4, with or without a preceding `self.root = ..` and a later `self.v.push(key)`). The reference says a
   plain-path argument is read before the `&mut` borrow starts; generic receivers lose that.
2. **limitation (generic_btree): `order::Ord` without `ops::Eq`** — unchanged, waiting on the owner.
3. **poor-message (zero_alloc_codec): `bad := [99u8, 0, 0, 0, 0];` in a `$no_alloc` function** →
   `E6221 ... performs a heap allocation: it calls run_errors -> rt_new -> rt_alloc`, caret on `99u8`. Wanted:
   "an untyped `[..]` literal is a heap vector; write `x: [5]u8 = [..]` for a stack array", caret on the literal.
4. **doc (clib_cli), confirmed: four book FFI examples have declarations run together** —
   `book/examples/ffi-record-pointers.grl` L17/L22, `ffi-pointer-lifetime.grl` L6/L11, `ffi-handle-array.grl`
   L14 (`} $c struct CreateInfo {`, `} extern "C" lib ...`), and `ffi-uninitialised-record.grl` L7
   (`$c struct Caps { width: u32, height: u32 } fn main() -> u64 {`). All four fail `grail fmt --check`; the
   formatter itself is fine (it splits them). They date from the Phase 2 codemod (`54c9ffc97`). Wanted: reformat
   them, and run `grail fmt --check` over `book/examples` in CI.
5. **doc (clib_cli): `grail bindgen` output vs the FFI chapter.** For `mini_crc.h` it emits
   `fn mini_stats(a0: CPtr, a1: u64, a2: CMutPtr) -> i32` (raw pointer + length, `a0..a2` names), while
   `docs/ffi.md`'s table teaches `&[u8]` and `&mut Record`. Neither page says which to prefer or how to pass a
   struct to a `CMutPtr` parameter. (Bindgen keeping header parameter names would help too.)
6. **doc (http_server): the `io::Error` variants are never listed** (only `TimedOut`/`Cancelled` in passing), so a
   server can't tell which accept errors to retry.
7. **doc (http_server): three overlapping networking APIs** — `socket`, `net`, and `root.sockets()` →
   `Net.listen` (authority) — with no page saying which a server should use or how `Net.listen` relates to
   `socket::bind`, and no `Net.listen` signature.
8. **doc (http_server): `stream.read(&mut buf, timeout_ms)` semantics** — reads at most `buf.len()` bytes and
   `Ok(0)` is the peer's close — are only implied (the lib comment says it; the book gives the signature only).

Not counted by the tester, noted for polish: `grail fmt` drops the trailing comma after the last variant of a
fieldless enum (`Kind`, `CodecErr`) but keeps it in an enum with payloads (`Packet`).
