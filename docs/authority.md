# Operating-system authority

A program that needs OS authority can request it at entry. Add `use authority;` and take
`root: authority::Root` instead of the optional command-line byte view. This form imposes no
argument count check. Programs that need neither can still use `fn main()`.

```grl
use authority;

$no_host fn report(files: &authority::DirRead) -> u64 {
    data := files.read_file("q3.txt").expect("read report");
    data.len()
}

fn main(root: authority::Root) {
    data := root.open("/data").expect("grant");
    reports := data.subdir("reports").expect("reports dir").read_only();
    root.stdout().writeln(f"{report(&reports)}".bytes()).expect("write");
}
```

Startup supplies one move-only `Root`. It has no public constructor. Calling `main` yourself
still requires a value. Only pass `Root` to code you trust with **all** the grants below.
Other functions should take the specific typed grant or handle they need. Each grant domain is
a distinct nominal struct with private fields, so wrong-domain calls (such as
`root.env().read_file(...)` or `dir_read.write_file(...)`) fail at **compile time**.

| Method on Root | Return type | Methods on that grant |
| --- | --- | --- |
| `root.open_read(path)` | `Error!DirRead` | `root`, `subdir`, `read_file`, `open_file`, `exists`, `list_dir` |
| `root.open_write(path)` | `Error!DirWrite` | `root`, `subdir`, `write_file`, `create_file`, `mkdir`, `remove_file` |
| `root.open(path)` | `Error!Dir` | `root`, `subdir`, `read_only`, `write_only`, `read_file`, `open_file`, `write_file`, `create_file`, `exists`, `list_dir`, `mkdir`, `remove_file` |
| `root.process()` | `Proc` | `spawn`, `spawn_with` |
| `root.sockets()` | `Net` | `connect`, `listen`, `resolve`, `connect_host` |
| `root.env()` | `Env` | `env_var`, `environment` |
- `root.args(&self) -> [][]u8` and `root.arg(&self, i: u64) -> ([]u8)?` (and identically `env.args(&self) -> [][]u8` and `env.arg(&self, i: u64) -> ([]u8)?` on `authority::Env`): raw byte-exact process command-line arguments (`args()[0]` is the executable path; `arg(i)` returns `None` when `i` is out of range, preserving arbitrary non-UTF-8 Unix bytes).
- `root.clock() -> Clock`: monotonic (`now`, `now_ms`, `elapsed_ns`, `elapsed_ms`), wall (`unix_seconds`, `now_timestamp`), and `sleep_ms` / `sleep_cancellable_ms`.
- `root.random() -> Rand`: OS entropy (`bytes`, `fill`, `u64`, `u64_below`, `rng`; `next_u64()` borrows the grant mutably).
- **Deterministic fakes for tests:** `authority::MemFs::new()` holds an in-memory file map (`write_file(path: &str, data: &[u8])`, `read_file(path: &str) -> Error![]u8`, `exists`, `remove_file`); `authority::Clock::fixed(ms)` returns a fixed `now_ms()` and makes `sleep_ms` return at once; `authority::Rand::seeded(seed)` returns the same sequence from `next_u64()` without touching OS entropy; `authority::Stdio::captured(input: &[u8])` hands `input` out through `stdin()` and keeps what `stdout()`/`stderr()` are written in `captured_stdout()`/`captured_stderr()`; `authority::Env::captured(entries: &[[]u8], args: &[[]u8])` answers `env_var`, `environment`, `args` and `arg` from `NAME=VALUE` entries and the given command line (build the `[]u8` entries with `.to_vec()` and pass slices, e.g. `authority::Env::captured(&[b"A=1".to_vec()], &[b"prog".to_vec(), b"x".to_vec()])`; a list of unowned `b"..."` literals does not fit `[[]u8]`). These live in `authority::` so tests keep the same error and grant types without changing existing signatures, and reading or writing none of them touches a descriptor, the process environment or the host argument vector.
- `root.stdio() -> Stdio` (`stdin()`, `stdout()`, `stderr()`) and direct `root.stdin()` / `root.stdout()` / `root.stderr()`.
- Streaming linear file handles: `DirRead::open_file` / `Dir::open_file` -> `Error!ReadFile` (`read`, `read_into`, `read_at`, `read_all`, `close`) and `DirWrite::create_file` / `Dir::create_file` -> `Error!WriteFile` (`write`, `sync_data`, `sync_all`, `close`).

Directory constructors return `authority::Error!DirRead` / `DirWrite` / `Dir`; an empty path is
`EmptyRoot`, and a path escape is `Denied`, distinct from `Io(io::Error)` (`show()` describes the
error). `Proc`, `Net`, `Env`, `Clock`, `Rand`, `Stdio` and the standard stream handles are returned
directly.

## Delegating less authority

`dir.subdir(path)` narrows a directory grant (`Dir`, `DirRead`, or `DirWrite`) dynamically: the
resolved path must stay contained inside `dir`, and the parent is unchanged. On a read-write `Dir`,
`dir.read_only() -> DirRead` and `dir.write_only() -> DirWrite` statically attenuate permission
without failing.

`net.listen(0)` returns a linear `authority::Listener` (a different type from `socket::Listener`:
its `port() -> Error!u64` returns an error union, while `socket::Listener::port() -> u64` does not;
the `authority::Listener` has no accept timeout). For a server with timeouts and graceful shutdown
use `socket::Listener`: parse an address with `ip::Ip::parse(text: &[u8]) -> ip::Ip?` (`&str` passes
as `&[u8]`), bind with `socket::bind(addr: &ip::Ip, port: u64, v6_only: bool) -> io::Error!socket::Listener`
(port `0` picks an ephemeral port read via `listener.port() -> u64`), accept with
`listener.accept(timeout_ms: u64) -> io::Error!socket::Stream` (`timeout_ms: 0` waits indefinitely),
and stop accepting with `listener.shutdown()`. Use the authority `Listener` when the capability grant
is what matters.
`listener.accept()` and `net.connect(address, port)` return a linear `Socket`. Use
`socket.read(max)` and `socket.write(bytes)`. These operations return error unions. Close
each handle with `handle.close()`, which consumes it and returns `Error!()`. No operation
accepts a descriptor number. A helper given `&authority::Socket` can exchange bytes on that
connection, not open another. A listener permits accepting new connections on that port.

`net.resolve(name)` answers the IPv4 addresses `name` has, asking the nameservers `/etc/resolv.conf`
lists over TCP connections the `Net` grant itself opens (DNS over TCP); an IPv4 literal answers
itself, and no ambient `dns::` call is made. `net.connect_host(name, port)` resolves through
`resolve` and connects to each address in order, so a program given only a `Net` can reach a host
by name without touching the resolver directly.

## What containment means

`authority::contains(root, path)` checks the lexical rule without doing I/O:

- Both `/` and `\` are separators on every platform. A Linux file name may legally contain a
  backslash; refusing it is conservative, never permissive.
- `.` components disappear and empty components collapse, so `/data//./x` is `/data/x`.
- `..` removes the previous component. A `..` with nothing left to remove is `Denied`, so a
  normalised path can never climb above its starting point.
- Containment compares whole components, not string prefixes: `/database` is not under `/data`.
- An absolute path needs an absolute root and must be inside it. A relative path is relative to
  the root, and is refused if it climbs out.
- A root of `/` is an explicit full-filesystem grant. `root.open_read(".")` stores an empty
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
$ cat main.grl
fn main() { println("hi"); }
$ grail check --deny-ambient-host main.grl
error[E6221]: ambient host access is denied in `main`: calls main -> rt_print_seq
 = add `use host;` to this module or call the gated authority:: functions (--deny-ambient-host)
 --> main.grl:1:26
  |
1 | fn main() { println("hi"); }
  |                          ^
```

The opt-in is the module-level declaration the language already has: `use host;` (or
`use host::read_file;`). Calls through `authority::` need no direct opt-in, but other ambient calls
such as `println` still count as host access; under strict policies use `root.stdout()` /
`root.stderr()` as in the first example (or add `use host;`). Under `--deny-ambient-host`, the
compiler checks **transitively across the call graph**: a module without `use host;` cannot reach
`host::` directly OR indirectly through ambient wrapper modules such as `fs::`, `env::`, or
`process::` (the diagnostic names the full call chain).

```text
$ grail build --deny-ambient-host     # `grail check` forwards it too
```

`grail test` accepts and forwards the flag, but the generated test harness prints through ambient
host output and currently fails `E6221` on its generated `main.grl` line (`calls main ->
rt_print_raw`), so a project test run is not yet usable under `--deny-ambient-host`.

For an un-opt-outable package or build policy, use `--forbid-ambient-host` or
`[package] ambient_host = "forbid"` in `grail.toml`: unlike `--deny-ambient-host`, `use host;`
itself is refused in package modules, so ambient `host::` access cannot be re-enabled per module
while typed `authority::*` grants remain allowed.

The same call-graph effect is also available per function without a global flag via `$no_host` (and
callable types `$no_host Fn(..)`, `$no_host fn(..)`, `$no_host extern "C" fn(..)`): `$no_host` means **no unmediated
ambient host effect**—it transitively rejects ambient `host::`, `fs::`, `env::`, `process::`, and
unclaimed foreign calls, while explicitly mediated calls through typed `authority::*` grants stay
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
- Per-function `$no_host` and callable types (`$no_host Fn(..)`, `$no_host fn(..)`, `$no_host extern "C" fn(..)`) enforce
  the same transitive call-graph effect even when `--deny-ambient-host` is not passed.
- The rejection is a normal compile error: exit status 1 and the previous output file is left
  untouched.

## Honest limits of the model

- **Not a sandbox.** The compiler rejects access to private grant fields, not arbitrary unsafe
  code or dishonest foreign declarations. `use host;` still opts a module into ambient host
  calls under `--deny-ambient-host` (use `--forbid-ambient-host` or `[package] ambient_host = "forbid"`
  to disallow `use host;` entirely). Ungated foreign calls and ambient console builtins
  (`print`/`println`) are checked transitively as host access; use `root.stdout()` / `root.stderr()`
  under strict authority policies. An explicit `$no_host` foreign declaration is trusted in local packages, but **ignored** in
  fetched (`registry`/`git`) dependencies (which are also denied `c_unsafe` and all six coarse
  host classes by default unless approved in the root manifest's `[allow]` table; see
  `docs/packages.md`).
- **File checks are not atomic.** Gated operations and attenuation check path prefixes for
  symlinks using `fs::symlink_metadata`, including the grant root. This does not protect against
  hard links, failed metadata lookups or replacing a path between the check and the operation.
- **Spawn grants the whole process.** `spawn` and `spawn_with` do not confine the child. It runs
  as the same user in the same working directory. `spawn_with` takes a complete environment;
  use an environment grant's `environment()` for the inherited `NAME=VALUE` entries if needed.
- **Ambient host code is trusted.** It can interfere with process descriptors. The handle API
  retains the runtime socket check but does not isolate resources from such code.

## Tests

`just test-authority` runs lexical containment, file, environment, process and TCP round trips,
attenuation, symlink checks and compiler rejections for forged capabilities, invalid `main`
parameters, handle reuse, and direct and transitive ambient access.
