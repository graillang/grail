# Operating-system authority

Grail's OS interface is `host::`: `read_file`, `write_file`, `command`, `tcp_connect`, `env`,
`arg` and the rest. Any module that declares `use host;` can call it, anywhere the process can
reach. That is ambient authority: a function's signature says nothing about the OS work it will
do.

`lib/authority.grl` makes that access a value. An `Authority` is an ordinary owned record with
private fields and methods - not a compiler intrinsic - that carries one explicit grant:

| Constructor | Grants |
| --- | --- |
| `authority::open_read(root)` | read files under `root` |
| `authority::open_write(root)` | write files under `root` |
| `authority::open(root)` | read and write under `root` |
| `authority::process()` | spawn processes |
| `authority::sockets()` | open, accept, read, write and close sockets |
| `authority::env()` | read environment variables |

The gated operations take the value and enforce it:

| Operation | Capability | Failure |
| --- | --- | --- |
| `authority::read_file(&a, path)` / `exists` / `list_dir` | read under the root | `Denied` or `Io(io::Error)` |
| `authority::write_file(&a, path, data)` / `mkdir` / `remove_file` | write under the root | `Denied` or `Io(io::Error)` |
| `authority::env_var(&a, name)` | read an environment variable | `Denied` or `Io(io::Error)` |
| `authority::spawn(&a, argv)` | spawn | `Denied`; returns the exit status |
| `authority::spawn_with(&a, argv, env)` | spawn | `Denied`; returns the exit status |
| `authority::connect(&a, host, port)`, `listen`, `port`, `accept`, `read_fd`, `write_fd`, `close` | sockets | `Denied` or `Io(io::Error)` |

Every operation is also available as a method on `Authority` (`a.read_file(path)`, `a.list_dir(path)`,
`a.mkdir(path)`, `a.remove_file(path)`, `a.env_var(name)`, `a.accept(l)`, `a.read_fd(fd, max)`,
`a.write_fd(fd, data)`, `a.close(fd)`). `can_read`, `can_write`, `can_spawn`, `can_connect` and
`can_env` report what a value grants, and `root`
returns the normalised root. `authority::Error` has `show()` and carries the OS error unchanged,
so a missing file is `not found` while a path outside the grant is `denied by authority`.

```grl
a := authority::open_read("/data").expect("open_read succeeds");
data := authority::read_file(&a, "reports/q3.txt").expect("read_file succeeds");  // reads /data/reports/q3.txt
match authority::read_file(&a, "../etc/passwd") {
    e: authority::Error => { /* denied by authority */ },
    _ => {}
}
```

## What containment means

`authority::contains(root, path)` is the whole rule, and it is lexical:

- Both `/` and `\` are separators on every platform. A Linux file name may legally contain a
  backslash; refusing it is conservative, never permissive.
- `.` components disappear and empty components collapse, so `/data//./x` is `/data/x`.
- `..` removes the previous component. A `..` with nothing left to remove is `Denied`, so a
  normalised path can never climb above its starting point.
- Containment compares whole components, not string prefixes: `/database` is not under `/data`.
- An absolute path needs an absolute root and must be inside it. A relative path is relative to
  the root, and is refused if it climbs out.
- A root of `/` is an explicit full-filesystem grant. `authority::open_read(".")` stores an empty
  root, which means the process working directory.
- A Windows drive letter is an absolute first component that `..` cannot remove. Drive-relative
  spellings such as `C:name` are treated as `C:/name`; Grail never changes the working directory,
  so the difference is not observable in a Grail program.

The check and the operation use the same resolved path: `read_file` and `write_file` pass the
normalised, root-joined path to `fs::read`/`fs::write`, so a relative path cannot silently read
from the working directory instead of the root.

## The compiler switch

`--deny-ambient-host` turns any reference to `host::` in a module that has not opted in into a
compile error:

```text
$ grail --deny-ambient-host out.s main.grl
main.grl:3:28: ambient host access is denied: add `use host;` to this module or call the gated
authority:: functions (--deny-ambient-host) at byte 123 near '('
```

The opt-in is the module-level declaration the language already has: `use host;` (or
`use host::read_file;`). A caller using `authority::` needs no direct opt-in. Under
`--deny-ambient-host`, the compiler checks **transitively across the call graph**: a module without
`use host;` cannot reach `host::` directly OR indirectly through ambient wrapper modules such as
`fs::`, `env::`, or `process::` (the diagnostic names the full call chain).

```text
$ grail build --deny-ambient-host     # grail check and grail test forward it too
```

The same call-graph effect is also available per function without a global flag via `@no_host` (and
callable bounds `Fn<no_host>`, `fn<no_host>`, `cfn<no_host>`): a `@no_host` function cannot reach
ambient `host::` calls directly or through any helper, while explicit `authority::` operations stay
permitted.

The switch covers calls, function values (`f := host::read_file;`), indirect callbacks, and
constants. A generic body is checked against the module that defines it, not the module that calls
it. Ambient `host::` remains the default when the switch is absent, so existing programs are
unaffected.

### Finding hidden inputs

Run `grail check --report inputs [FILE.grl]` on an executable to see where the program might
consult the host. For example, a call to `fs::write_atomic` can produce these paths among others:

```text
potential host inputs (not a determinism proof):
  main -> write_atomic -> temporary_name -> host::random_u64
  main -> write_atomic -> create_new -> host::open
```

To separate a computation from its caller, select the function to start from:

```sh
grail check --report inputs:work bench/frame.grl
grail check --report inputs:io_task bench/frame.grl
```

Here `work` has no visible host inputs, while `io_task` reaches `host::now_us`, `host::read_file`
and `host::sleep_ms`. This also lets you inspect a callback directly when the report from `main`
cannot follow an indirect call. Bare names select a top-level function in the entry module. Use
`inputs:module::function` for another module or quote an emitted generic specialisation exactly
as printed in a call path, e.g. `'inputs:expired<Fixed>'`. A selector must identify one emitted
body. A typo, an unspecialised template or an unavailable instance fails the command.

This is an **advisory** whole-program check. It follows the compiler's resolved calls from the
chosen function, showing one shortest path per reachable `host::` operation (except console prints).
Writes are included because their status and byte counts can affect control flow. Unused helpers
don't count. The report distinguishes generic specialisations: passing a fixed clock instead of a
live clock can remove `host::wall_ms` from the report without changing the generic function.
It reports the first unresolved call as `unknown` rather than guessing what a callback does.

The report doesn't execute the program or change the result of a successful check. It bypasses
the build cache to see private bodies together. Run it separately from `--watch`, `--cache`,
`--split`, interface checks and JSON diagnostics. The report follows the random seed request
for map literals (`rt_random_seed`); use `with_seed` with explicit seeds in replay experiments.
It otherwise doesn't follow runtime internals, program
startup (including argument setup), or indirect calls. It cannot rule out scheduling effects,
address dependence, platform differences or other nondeterminism. Don't use an empty report to
skip tests or enforce capabilities.

### What the switch enforces

- Every direct `host::name` reference AND every transitive call chain reaching ambient `host::`
  (for example through `fs::read`, `env::var`, or a helper module that opted in) from a module
  whose `use` lines do not name `host` is rejected, unless mediated through `authority::*`.
- Per-function `@no_host` and callable bounds (`Fn<no_host>`, `fn<no_host>`, `cfn<no_host>`) enforce
  the same transitive call-graph effect even when `--deny-ambient-host` is not passed.
- The rejection is a normal compile error: exit status 1 and the previous output file is left
  untouched.

### What it cannot enforce

- It is per module, not per call. `use host;` opts the whole module in; there is no per-call
  approval and no attenuation.
- `extern "C"` declarations are a separate route to the same OS calls. A module can declare
  `open`/`read`/`write` itself, and the gate says nothing about it.
- Compiler builtins (`print`, `println`, `assert`, `format`) are not `host::` references.
- It says nothing about *values*: a `u64` file descriptor can be passed around freely, and the
  gated functions cannot tell where it came from.

## Honest limits of the model

- **Symlinks are not resolved.** Containment is lexical. A symlink or hard link inside the root
  that points outside it passes the check, because resolving it needs an OS call the model does
  not have. The check is also not atomic with the open: a path can be swapped between the two
  (TOCTOU).
- **Spawn grants the whole process.** `authority::spawn` and `authority::spawn_with` bound
  *whether* a process is created, not what it may do: a child inherits the parent's full ambient
  authority, runs as the same user, in the same working directory, and `spawn_with` only decides
  what the child starts with. Nothing checks the program, the argument vector or the individual
  environment entries. The child's own reads of its environment - and of anything else - are
  outside the model entirely.
- **Composing an environment.** `spawn_with` takes the child's *complete* environment, so a caller
  that wants to add one variable must start from what it inherits. `authority::environment()`
  returns this process's entries for exactly that; reading your own environment is not gated,
  because every grant already implies the process can see its own configuration.
- **Socket I/O and filesystem operations are gated.** `connect`, `listen`, `port`, `accept`,
  `read_fd`, `write_fd`, `close`, `exists`, `list_dir`, `mkdir`, `remove_file`, and `env_var` are
  all available on `Authority` so a module under `--deny-ambient-host` or `@no_host` does not need
  `use host;` for normal file, directory, environment, process, or socket work.
- **Remaining ambient paths**: low-level plumbing such as `host::arg`, `host::exe_path`, clocks
  (`host::now_*`/`host::wall_ms`), `host::sleep_ms`, `host::exit`, `host::wait_fd_until`,
  `host::sync_fd`/`host::sync_dir`, and `host::random_u64` remain reachable only in modules that opt
  in with `use host;` (and are refused transitively from modules without `use host;` under
  `--deny-ambient-host` or inside `@no_host` functions).
  The `host::thread_*` functions and `host::sleep_until_ms` are the plumbing of `lib/thread.grl`:
  those that take a thread record's address are `unsafe` functions, and programs use `thread::`.
  The model does not remove ambient authority; it gives a checked route and a switch that makes
  the ambient one visible.
- **No runtime enforcement.** An `Authority` is a checked convention for code that goes through
  `authority::`. Nothing stops a module from opting in and calling `host::` directly.

## Tests

`bun tools/test-authority.mjs` (also `just test-authority`, and part of `bun tools/ci.mjs test
--full` on linux-x86_64) runs:

- 57 containment/normalisation cases: `..` escapes, absolute versus relative paths, component
  boundaries, drive letters, both separators, root normalisation, and the grant's stored root;
- a gated read/write round trip in a scratch directory, including refused escapes, a read-only
  grant, a narrower root, an OS error versus a denial, a gated spawn, a gated spawn with an
  explicit environment (refused for a file grant exactly as a plain spawn is), and a
  listen/connect/close socket cycle;
- the compiler switch: a direct `host::read_file` compiles by default and is rejected under
  `--deny-ambient-host`, the same call compiles after `use host;`, a generic body is checked
  against its defining module, the gated route compiles with and without the switch, and
  `grail check --deny-ambient-host` forwards it.
