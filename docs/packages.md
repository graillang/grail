# Packages

Grail's package manager: `grail.toml` manifests, semver resolution, `grail.lock`, a
content-addressed store and a static git index as the registry.
The design and its reasoning are in [design/package-manager.md](design/package-manager.md); this
page is the reference.

## Files

| file | written by | read by |
| --- | --- | --- |
| `grail.toml` | you, `grail new`, `grail add`, `grail remove` | everything |
| `grail.lock` | `grail update`, `grail add`, `grail remove` | `build`, `check`, `run`, `test`, `fetch`, `tree` |

A project is a directory holding `grail.toml`. Project commands (`grail build`, `check`, `run`,
`test`, `add`, `remove`, `update`, `fetch`, `tree`) look for `grail.toml` in the working directory
and walk up parent directories until they find one, writing build output under `<project>/target/`.

## `grail.toml`

```toml
[package]
name = "demo"                 # required; [a-z][a-z0-9_-]{0,63}
version = "0.1.0"             # required; semver
grl-version = ">=0.9, <1.0"   # optional; the compilers this package supports
entry = "src/main.grl"        # optional; the default is src/main.grl
unsafe = "forbid"             # optional; "allow" (the default) or "forbid": see Unsafe code
trap_policy = "abort"         # optional; "abort" (the default, process-fatal worker traps) or "contain"
ambient_host = "forbid"       # optional; "allow" (the default) or "forbid" (refuses `use host;` and ambient host I/O)
inferred_public_effects = true # optional; false (default, declared-only cross-package effects) or true
description = "..."           # optional metadata (also license, repository)

[dependencies]
logging = "1.2"                                    # registry, ^1.2.0
colors = { path = "../colors" }
marks = { git = "URL", rev = "COMMIT" }            # or tag = "...", branch = "..."
exact = { version = "=1.2.3" }                     # a registry dependency, spelled out

[dev-dependencies]
testkit = "0.4"               # tests only: `grail test` sees these, `grail build` does not

[registry]
index = "https://example/grail-index.git"          # or $GRAIL_REGISTRY
```

Unknown tables and unknown keys are errors with the key and the line, so a mistyped
`[dev-dependecies]` cannot silently do nothing. Multi-package workspaces are declared with a
`[workspace]` table (`members = ["crates/a", "crates/b"]`), either as a virtual workspace (without
`[package]`) or alongside a root `[package]`. Workspace members share a single `grail.lock` and
`target/` at the workspace root, support transitive local `path` dependencies across members, and
accept `-p` / `--package <name>` on `build`, `check`, `run`, and `test` (design note, section 2.6).

The TOML reader accepts a subset and refuses the rest explicitly: comments, `[a.b]` tables, bare
and quoted keys, dotted key paths, basic and literal strings, integers, booleans, single-line
arrays (trailing comma allowed) and inline tables (no trailing comma). Floats, dates, multi-line
strings and `[[array.of.tables]]` are refused.

### Exports

A dependency publishes paths explicitly. For example, to let another package call
`shapes::area` and name `shapes::Circle`, declare both `pub` and add this table to the
package that defines `shapes`:

```toml
[exports]
shapes = ["Circle", "area"]
```

Keys are module paths (flat `shapes` or quoted hierarchical `"net::api"`); values are lists of member names. Without a table there are no
external grants. A listed name still has to be public. Import through a direct dependency,
not a dependency of a dependency. `pub use` can forward an accessible public item without
copying it. Changing the export table requires updating the lock.

### Unsafe code

`unsafe = "forbid"` declares that the package contains no unsafe code, and every build enforces it.
The package's `src/` files and its `tests/` files may not contain:

- an `unsafe { ... }` block;
- an `unsafe fn` declaration, including in an `impl` or an interface;
- an `unsafe struct` or `unsafe enum` capability claim;
- a foreign function declaration (`extern "C" fn f(...);` with no body);
- a foreign link request (`extern "C" lib "m";`);
- a trusted effect claim on a foreign declaration (`$no_alloc extern "C" fn ...;`), reported as a
  site of its own beside the declaration.

Each site is a separate error (E6134), so one check lists them all. An `extern "C" fn` with a body
is Grail code that C can call, so it is allowed. Naming an `unsafe` callable type is also allowed;
calling it needs an `unsafe` block, which is a site.

Local `path` dependencies keep their own `unsafe` policy (a forbidding package can use a local
path dependency that allows unsafe code through its safe API, and its interfaces show its own
policy). **Fetched dependencies** (`registry` and `git`, including transitive fetched dependencies)
are denied C/`unsafe` and all ambient host capabilities by default until explicitly approved in
the root manifest's `[allow]` table (see [Fetched package capabilities](#fetched-package-capabilities)).

The setting is read on every build, so changing it needs no `grail update`. Module interfaces record
it with the module's unsafe surface, which `grail iface dump` prints as `unsafe` lines: the policy,
then one line per site with its kind and the function or item that contains it. The lines carry no
positions, so moving code doesn't change them. Edit receipts (docs/design/edit-receipts.md) show
those lines in their `contract` comparison.

```
unsafe policy allow
unsafe extern abs
unsafe block magnitude
```

### Fetched package capabilities (`[allow]`)

Fetched dependencies (`registry` and `git`, including transitive fetched dependencies) start with
**zero** ambient host or C/`unsafe` authority, regardless of their own manifest settings or
`$no_host` claims on `extern "C"` declarations. Only the root manifest may grant them capabilities,
using the six coarse capability classes in `[allow]`:

```toml
[allow]
evilc = ["c_unsafe"]
fetcher = ["fs", "net"]
```

| Class | Covers |
| --- | --- |
| `fs` | File-system I/O (`fs::*`, `host::read_file`, `write_file`, `open`, `remove`, `mkdir`, etc.) |
| `net` | Network, sockets, TLS, and DNS (`socket::*`, `net::*`, `tls::*`, `dns::*`, `host::tcp_*`) |
| `process` | Spawning, exec, process exit/args (`process::*`, `env::args`, `env::args_bytes`, `env::arg_bytes`, `host::command`, `spawn`, `fork`, `exit`, `host::argc() -> u64`, `host::arg(i: u64) -> []u8` raw OS bytes for `i < host::argc()`) |
| `env` | Environment variables (`env::*`, `host::env`, `host::environment`) — separate from `clock_random` because env vars hold secrets |
| `clock_random` | Clocks, sleep, and OS randomness (`time::*`, `rand::*`, `host::now_*`, `wall_ms`, `sleep_*`, `random_*`) |
| `c_unsafe` | Any `unsafe` block/fn/struct/module, `extern "C"` declaration/link/call, or `reload::*` |

- `grail.lock` records each fetched package's sorted `host_classes` and exact `host_calls`.
- `grail add` prints the exact `[allow]` line to paste into the root `grail.toml` whenever a newly
  added direct or transitive fetched package uses any unapproved capability class.
- `grail update` refuses (leaving `grail.lock` unchanged) whenever an existing or newly pulled
  fetched dependency widens its coarse capability classes to an unapproved class, printing the
  diff and exact `[allow]` approval line.
- `[allow]` is read live on every build (no `grail update` required after approving or revoking),
  and `[allow]` tables inside non-root dependencies are ignored. Fetched packages' own `$no_host`
  claims on `extern "C"` declarations are ignored by the compiler so C calls cannot hide behind
  `$no_host` when the root sets `ambient_host = "forbid"`.

### Version requirements

| written | selects |
| --- | --- |
| `1.2.3`, `1.2`, `1` | `^`: `>=1.2.3 <2.0.0` (`^0.2.3` is `>=0.2.3 <0.3.0`, `^0.0.3` is `=0.0.3`) |
| `^1.2` | same as a bare requirement |
| `~1.2.3`, `~1.2` | `>=1.2.3 <1.3.0` |
| `~1` | `>=1.0.0 <2.0.0` |
| `=1.2.3` | exactly that version |
| `>=1.0, <1.5` | the intersection of the comparators |
| `*` | refused for registry dependencies: it spans compatibility lines |

A requirement only matches a pre-release when it names one (`=1.3.0-alpha.1`), so `1.2` never
selects `1.3.0-alpha.1`.

## Resolution

One version per compatibility line: the major version from 1 on, `0.minor` before 1.0, or an
exact `0.0.patch`. A registry requirement must lie within one line (`>=1.0` and `*` are refused).
Two lines of one package are two packages, and each package sees the line it depends on. In such a
graph, the line becomes part of the internal module identity (`log.v1`, `log.v2`); the source
still writes `use log;`. The lock records both versions.

The resolver considers packages in sorted order. For each one, it tries the locked version first
when it still fits, then the remaining versions from highest to lowest. If a choice causes a
conflict later, it removes that choice's requirements and tries the next version. The same inputs
always yield the same solution. If every combination fails, the error names the requirements that
conflict:

```
error: no version of log in line 1 satisfies all requirements:
  ^1.0 (from aaa 1.0.0)
  ^1.1 (from ccc 1.0.0)
available: 1.0.0, 2.0.0
```

The search stops after 4096 candidate choices with `dependency resolution budget exhausted`, which
means no solution was found within the limit, not that none exists.

`grail update NAME` ignores the lock for that one name. `grail update` ignores it for all of them.
Yanked versions are hidden from new resolutions; a version already in the lock stays.

The compiler checks `grl-version` on the root and each selected dependency, both when
creating a lock and when using one. Changing a path dependency’s requirement takes effect on
the next check. A root package's mismatch prints `error: package NAME needs grail RANGE, but this
is grail VERSION`; a dependency mismatch during resolution (`grail update`) is preceded by
`error[E6107]: dependency requires an incompatible Grail version`, with the same detail line.

## `grail.lock`

JSON, format 2, deterministic byte for byte: keys in a fixed order, packages and edges sorted by
name, two-space indentation, LF, one final newline. `path` is the dependency's path as the manifest
wrote it, never absolute. `git` is always a commit id. Each fetched package carries the checksum of
its tree. Each node records a SHA-256 digest of its parsed manifest inputs in dependency-name
order. Whitespace and comments do not change that digest. Replay checks both directions of every
selected edge, versions, source locations, graph closure and dev-only reachability. E6108 means
the graph is stale; run `grail update` explicitly. Path source files remain live.

```json
{
  "lock": 2,
  "root": "demo",
  "packages": [
    {
      "name": "logging",
      "version": "1.2.0",
      "source": "registry",
      "manifest": "<sha256 of parsed manifest inputs>",
      "index": "https://example/grail-index.git",
      "tarball": "<sha256 of the archive>",
      "checksum": "<sha256 of the unpacked tree>",
      "dependencies": [
        { "name": "core", "version": "1.0.0" }
      ]
    }
  ]
}
```

`source` is `root`, `path`, `git` or `registry`. A package reachable only through the root's dev
edges is marked `"dev": true`. Commit the lockfile.

## Commands

```
grail add NAME[@REQ]                 registry dependency; resolves, fetches and locks it
grail add --path DIR [NAME]          path dependency (name from DIR's manifest)
grail add --git URL [--rev R|--tag T|--branch B] [NAME]
grail remove NAME                    drop the requirement and re-resolve from scratch
grail update [NAME...]               re-resolve (all, or those names), then fetch
grail fetch [--force]                make the store hold exactly what the lock names
grail tree                           the resolved graph, depth-first, from the lock
grail build|check|run|test           use the lock: no resolution, no network
```

`--offline` (on `add`, `update` and `fetch`) forbids `git` and `curl`. Everything the store can
answer is still answered, and anything it cannot says what it wanted:

```
error: --offline: the package archive is not in the store and fetching it needs the network
```

`grail add` writes the manifest only after resolution succeeds, so a failed add leaves a project
that still builds. `grail fetch --force` re-extracts what the store already has — the repair for a
store that failed its checksum verification.

## The store

| order | location |
| --- | --- |
| 1 | `$GRAIL_PKG_STORE` |
| 2 | `$GRAIL_HOME/cache/pkg` |
| 3 | `$XDG_CACHE_HOME/grail/pkg` |
| 4 | `$HOME/.cache/grail/pkg` (`.grail/cache` when even `HOME` is unset) |

```
<store>/src/<key>/        unpacked package trees
<store>/src/<key>.done    the tree digest written when it was unpacked
<store>/tar/<sha256>.tgz  registry archives
<store>/git/<id>/         one clone per git URL
<store>/index/<id>/       one clone per registry index
```

`key` is the archive's sha256 for a registry package and `git-<commit>` for a git package: a name
that cannot collide with a different tree. Every build re-hashes each locked tree and compares it
with the lock; a mismatch stops the build and names both digests.

The tree digest is sha256 over, for each file in path order, `path`, newline, the file's byte
length, newline, its bytes, newline. `.git/` is skipped; symlinks are refused.

## Registry protocol

A registry is a git repository of files:

```
config.json          {"dl": "https://example/crates/{name}-{version}.tar.gz"}
logging              one JSON object per published version, append-only, version order
zz/zz-a-long-name    names longer than 64 characters live under their first two characters
```

A version line:

```json
{"name":"logging","vers":"1.2.0","deps":[{"name":"core","req":"^1.0"}],"cksum":"<sha256>","yanked":false}
```

`deps` may carry `"kind": "dev"`, which is ignored: a published package's dev-dependencies are not
part of using it. Unknown fields are ignored so the format can grow. A line whose `name` disagrees
with its file, or a missing required field, makes the index unusable rather than half-usable.

An archive is a `.tar.gz` with every entry under one `NAME-VERSION/` directory. To publish: append
the line, commit the index, upload the archive. The client verifies the `cksum` before unpacking
and refuses an archive that does not match it.

## Build integration

For every package the program reaches, the build receives every `.grl` under that package's `src/`,
plus the root package's own sources and the entry file. `grail test` additionally includes the
root's dev-dependencies. Three package-level checks run before the compiler sees the module list: a
module name defined by two packages, a `grl-version` this compiler does not satisfy, and a package
with no sources. Dependency order never reaches the compiler, because modules are resolved by name.

## Testing

`bun tools/pkg-test.mjs` builds a compiler and exercises all of the above end to end over local
`file://` git repositories and a local index, with a store of its own: path, git and registry
dependencies, byte-identical lockfiles, a conflict, offline mode, a stale lock, `grl-version`, a
tampered store, a lying index, `remove`, duplicate module names and `tree`. The pure parts (TOML,
semver, requirements, the resolver, the manifest, the lockfile JSON, SHA-256) are `pkg-*` cases in
`tests/native-cases.json`:

```sh
GRAIL_TEST_FILTER='pkg' bun tools/test-native.mjs x86_64
```
