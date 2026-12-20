# The standard error interface and optional backtraces

`lib/errs.grl` declares just one interface:

```grl
pub interface Error {
    fn message(&self) -> string;
}
```

A reporter can borrow `&T` with `T: errs::Error`. The returned string belongs to the caller:
it can outlive the original failure, and changing one message cannot change another. Details
such as an operating-system code or a path stay on the concrete error. For example, after
reporting an `fs::Error`, the caller can still ask `is_not_found()` or consume it with `into_io()`.

`$derive(Error)` generates an ordinary implementation without requiring `use errs;`. It prefers
an inherent `show(&self) -> string` so existing diagnostics, such as the path in `fs::Error`, are
preserved. Otherwise the message names the struct or `Enum::Variant`. The latter uses a borrowed
match, ignoring the payload, so `chan::Refused<T>` need not constrain `T` just to describe a
failed send. See [derives](derives.md) for the expansion. Applications that need more control
can implement `errs::Error` directly instead.

## Backtraces on returned errors

A message does not implicitly capture a stack. If an application needs one, it can store
`host::backtrace().text()` in its own error at the failure site, as in
`compiler/tests/errs_backtrace.grl`.

`host::backtrace()` is the capture. `f_host_backtrace` calls `rt_backtrace`, which walks the
frame-pointer chain outwards from itself and, for each frame, finds

- the function whose range holds the frame's return address, from the new `grail_funcs` table (one
  `(start, name)` entry per function, name 0 for the runtime's own functions), and
- the statement that return address is in, from the existing `grail_sites` table.

Each named frame becomes one line:

```
  at f_parse_config (input.grl:11:5)
```

The name is the function's emitted symbol, which is what the linker, a debugger and the assembly itself
call it. Frames whose return address is in the runtime's own functions, in libc, or in a function
prologue the statement table cannot name are omitted, exactly as a failed check omits them.

The tables: `site_table` emits the function table into its own section, `grail_funcs`, bracketed exactly
as `grail_sites` is - `__start_`/`__stop_` symbols an ELF linker provides, grouped PE sections
(`grail_funcs$a/$b/$z`) on Windows, and no table at all where the statement table is already off. The
`rt_sites` helper fills a five-word descriptor (statement table start and end, the caller's frame
pointer, then the function table's start and end) into a buffer the caller allocates, and it is called
with that buffer's size: `written = rt_sites(out, capacity_words)`. It writes the longest prefix the
capacity admits - five words, the first three, or nothing - and answers how many it wrote, and the
runtime reads only that many. So a helper emitted before the count existed answers nothing while
writing the words it always wrote - the runtime reads that as the whole descriptor it offered, and the
two function-table words it cleared beforehand read as absent, which is the same refusal and not a
fault - and a helper emitted by newer code than the runtime calling it writes three words for the call
a seed's runtime makes, which passes no capacity at all. The size is the caller's, not an assumption
either side makes about the other.
([runtime-abi.md](runtime-abi.md#what-the-compiler-hands-the-runtime-a-handshake-that-carries-its-length))

Assumptions, stated because a wrong one would print garbage:

- Every compiled function pushes `%rbp`, links it to its caller's, and keeps it until it returns. The
  emitter does this on every target, and `rt_fail_where` already depends on it.
- `[%rbp]` is the caller's frame pointer and `[%rbp + 8]` the return address.
- The walk stops after 64 frames or 32 named lines, and at the failure buffer's limit.
- The tables' helper is stored in the process state the entry sets, which every thread and task shares,
  so a capture inside a spawned task names that task's frames too (checked against `task_scope`).

Refusal rather than guessing: `rt_backtrace` returns empty text when the build carries no tables
(macOS, the LLVM backend, `--debug`, `--split`, a seed-built compiler) or when the tables are unusable
(no helper in process state, zero-length table), so "no backtrace" is never a malformed backtrace.

What the capture may not do is allocate and not release. The runtime's string literals are heap values
and the droppers of its functions are not emitted, which a failing check never noticed because it ends
the process; `rt_backtrace` therefore writes its fixed punctuation byte by byte instead of through
`rt_fail_put`. Without that, every captured stack leaked four blocks per frame and the entry shim's
exit-time check aborted the program - which is how the mistake was found.
