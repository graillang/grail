# Arguments, files and commands

A `main` entry may take one readonly byte view, spelled `&[u8]`, for exactly one command-line
argument. The manifest supplies `café` when verifying this example.

{{example:arguments}}

The native entry shim rejects the wrong argument count with OS status 2. For variable numbers of
arguments, `use env;` imports the module (it is not in scope otherwise):
- `env::args_bytes() -> [][]u8` and `env::arg_bytes(index: u64) -> ([]u8)?` return the raw byte-exact OS arguments (`[0]` is the executable path and CLI arguments start at `[1]`) without UTF-8 decoding — prefer these for CLI tools that accept Unix file paths (or `authority::Root::args()` / `host::argc() -> u64` + `host::arg(index: u64) -> []u8` for in-range `index < host::argc()`).
- `env::args() -> []string` returns UTF-8 command-line arguments (`args[0]` is the executable path and CLI arguments start at `args[1]`); on Unix, non-UTF-8 OS bytes are decoded lossily to `U+FFFD` and `.bytes()` cannot recover the original bytes.
- `env::var(name: &str) -> string?` reads one environment variable (`None` when unset).

`print` and `println` write directly to stdout (unbuffered).
For stderr and non-zero exit status, return a failure from `fn main() -> !()` (`main` may return
`()`, `u64` or `!()` only; `return Err(error("message"))` prints `error: message` to stderr and exits
non-zero, so do not repeat the `error: ` prefix yourself), or use `authority::Root::stderr()` / `host::write_fd(2, bytes)`. More general host
access is explicit through `host`. File byte buffers remain owned values:

An `fs::Error` stores the original raw path bytes in `err.path: []u8` (`err.path() -> &[u8]`)
and the underlying OS error in the `err.kind: io::Error` field (`NotFound`, `PermissionDenied`,
and the other `io::Error` variants — `err.kind` is a field, not a `kind()` method; `err.into_io()`
moves it out). In an f-string or `.context(...)`, `err.show()` prints `path: reason` with valid
UTF-8 paths verbatim, empty paths quoted as `""`, and non-UTF-8 Unix paths escaped byte-for-byte
with `\xHH` so distinct invalid-byte filenames remain distinguishable.

{{example:files}}

The runner creates `note.txt` containing `Grail` and a newline in this example's scratch directory.
It verifies that `copy.txt` contains the same bytes. It never writes those names into your project
root. `&"note.txt"` is a readonly view of the literal. For CLI tools and recoverable file I/O, prefer `fs::read` / `fs::read_text` below instead of
`host::read_file`: the low-level `host` interface is not a rich error-handling library — on failure
`host::read_file` aborts the process with the path and OS errno instead of returning a typed error.

For typed, recoverable file I/O, use `lib/fs` (`fs::read(path: &[u8]) -> fs::Error![]u8` for raw
bytes, `fs::read_text(path: &[u8]) -> fs::Error!string` for UTF-8 text, or streaming `fs::open`,
`fs::create`, `file.read(max)`,
`file.read_into(&mut buffer)`, `file.read_at(offset, &mut buffer)`, `file.write(&chunk)`, and
`file.close()`). `read_into` fills your buffer instead of returning a new vector, so one buffer serves
a whole loop; it answers how many bytes arrived, and 0 at the end of the file. `read_at` reads from a
given offset without moving the file's position. Every operation returns `fs::Error!T`, and `fs::File`
is a `$linear` handle that must be closed on every path so late OS close errors are never silently
dropped. `fs::File` also implements `io::Read` and `io::Write`, so generic code over `R: io::Read`
or `W: io::Write` can read and write files without duplicating buffer loops:

{{example:file-chunks}}

A small recoverable read, including a raw byte-exact path from the command line (for UTF-8-only
arguments `env::args()` works too, but `env::args()` replaces non-UTF-8 Unix bytes with `U+FFFD`;
use `env::arg_bytes(1)` or `env::args_bytes()` when preserving arbitrary OS path bytes):

```grl
use fs;
use env;

fn main() -> !() {
    args := env::args_bytes();
    if args.len() < 2 {
        return Err(error("usage: show FILE"));
    }
    data := fs::read(args[1]) ?? return Err(error(f"cannot read {args[1].to_text_lossy()}"));
    println(f"{args[1].to_text_lossy()}: {data.len()} bytes");
}
```

`fs::read` returns `fs::Error![]u8`; `?? return Err(error(...))` prints `error: cannot read ...` to
stderr and exits non-zero, and `fs::read_text(path) -> fs::Error!string` is the UTF-8 form.


{{example:commands}}

Commands receive an argument vector, not shell syntax. `host::command` consumes that vector and
returns a process status; this example executes `/bin/true`. Do not pass untrusted input to a
shell you explicitly choose to launch.

A child inherits this process's environment. `host::command_with(argv, env)` replaces it: the child
starts with exactly the `NAME=VALUE` entries it is handed and nothing else, and the result is the
same status encoding `host::command` returns. `host::environment()` reports this process's own
environment as entries, so the additive spelling is explicit rather than assumed:

```grl
mut env := host::environment();
env.push("APP_MODE=batch".bytes().to_vec());
status := host::command_with(argv, env); // inherited entries plus APP_MODE
host::command_with(argv, [][]u8()); // no environment at all
```

Both spellings consume their vectors, like `host::command`. The executable search happens in the
parent, against the parent's `PATH`, so an explicit environment does not stop `"sh"` from being
found. A malformed entry - no `=` or an empty name - is refused without spawning anything, with the
status `256 + EINVAL` (`278`).

**Try it:** change the input fixture text in `book/book.json`, update the expected output and file,
then run `just book-check` to see the checks catch a mismatch.

## Capabilities instead of ambient access

`host::` is ambient: any module that declares `use host;` can read, write, spawn and connect
anywhere the process can. The standard library's `authority` module turns each OS privilege into a
statically typed capability value (`DirRead`, `DirWrite`, `Dir`, `Proc`, `Net`, `Env`):

{{example:authority}}

Startup gives `main` a `Root`. Only code with that value can create grants with `root.open_read(path)`,
`root.open_write(path)`, `root.open(path)`, `root.process()`, `root.env()` or `root.sockets()`.
Give a helper only what it needs: `a.subdir("reports")` narrows a file grant's path and
`a.read_only()` drops write permission. Neither can add permission. `listen` and `connect` return
opaque handles, not descriptor numbers. Use the handles' methods and close each one exactly once.

Containment compares whole path components after normalising `.`, `..` and duplicate separators,
so `/database` is not under `/data`. `authority::Error` distinguishes an OS error (`not found`)
from a denial (`denied by authority`).

`--deny-ambient-host` refuses direct and transitive ambient calls from modules without `use host;`,
and `--forbid-ambient-host` (or `[package] ambient_host = "forbid"` in `grail.toml`) refuses
`use host;` itself. The typed `authority` methods need no such opt-in from the caller. See
`docs/authority.md` for the limits of this model.
