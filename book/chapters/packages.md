# Packages and dependencies

A program that uses another program's code does not take a copy of it; it names it. In Grail that
name is a *package*: a directory with a `grail.toml` manifest, a version, and modules under `src/`.

```toml
[package]
name = "demo"
version = "0.1.0"
grl-version = ">=0.9, <0.10"

[dependencies]
logging = "1.2"
colors = { path = "../colors" }
marks = { git = "https://example/marks.git", tag = "v2.0.0" }

[dev-dependencies]
testkit = "0.4"
```

`grail new` writes the `[package]` table for you (without the optional `grl-version` line).
`grail add` writes the rest: it resolves the dependency, fetches it, and records both in
`grail.lock`.

```sh
grail add logging          # a registry package, at the highest version that fits "^1.2.0"
grail add --path ../colors # a directory next to this one
grail add --git URL --tag v2.0.0
grail update               # re-resolve everything, then fetch
grail fetch                # make the local store match the lock
grail tree                 # what the lock resolved to
grail remove logging
```

## One version per compatibility line

A compatibility line is the major version from 1 on (`1.x`), `0.minor` before 1.0 (`0.3.x`), or an
exact `0.0.patch`. Within a line, every requirement in the graph must be satisfied by one version.
Different lines are different packages: if `aaa` needs `log ^1.0` and `bbb` needs `log ^2.0`, the
build has both. Each package sees only the line it depends on, so `log::v()` in `aaa` calls line 1
and in `bbb` calls line 2. A package that does not depend on `log` cannot `use log`.

A requirement must stay within one line. `^1.2`, `~1.4` and `>=1.2, <1.7` are accepted; `*` and
`>=1.0` are refused because they span lines. A conflict within one line names both sides:

```
error: no version of log in line 1 satisfies all requirements:
  ^1.0 (from aaa 1.0.0)
  ^1.1 (from ccc 1.0.0)
available: 1.0.0, 2.0.0
```

The resolver tries locked versions first, then higher versions before lower ones. If a choice
causes a conflict later, it tries the next version. The same manifest always yields the same lock.
To choose a version yourself, pin it:

```toml
[dependencies]
core = "=1.3.0"
```

## The lockfile

`grail.lock` records the exact version of every package, where it came from (a registry entry, a
directory, or a git commit), a SHA-256 digest of each package's parsed manifest inputs, the tree
checksum of each fetched registry or git package, and the resolved edges between packages. Path
dependencies are recorded by path, with no tree checksum: their source files stay live. It is
written by `grail update` and by `grail add`, and it is the same bytes for the same resolution on
every machine — so a lockfile diff shows exactly what changed.

`grail build`, `check`, `run` and `test` *read* the lock. They do not resolve, and they never use
the network. Removing a dependency, changing its path, or editing a requirement (even if the
selected version would still fit) requires an explicit update. Otherwise the build stops:

```
error[E6108]: grail.lock does not match the dependency graph; run grail update
```

A package with no dependencies has nothing to lock, so a fresh `grail new` project builds without
a lockfile; add a dependency and the lock becomes mandatory.

## The store, and offline builds

Fetched packages live in one content-addressed store, outside any project — `$GRAIL_PKG_STORE`,
else `$GRAIL_HOME/cache/pkg`, else `$XDG_CACHE_HOME/grail/pkg`, else `~/.cache/grail/pkg`. Two
checkouts share it, and deleting it costs nothing but a download.

The store is verified, not trusted: every build hashes each fetched package's tree and compares it
with the lock's checksum. A tree that no longer matches is refused, not compiled. Path dependencies
are not in the store and are read live.

`--offline` keeps `add`, `update` and `fetch` away from the network. It still answers everything
the store can answer, and it says exactly what it could not:

```
error: --offline: the repository is not in the store and fetching it needs the network
```

`grail build` needs no flag: it never networked in the first place.

## Path, git and registry sources

A **path** dependency is a directory with its own `grail.toml`. Its version comes from that
manifest, it is not copied anywhere, and an edit to it is visible immediately — which is why path
dependencies belong to development and registry versions belong to releases.

A **git** dependency names a repository and, on the command line, one of `--rev`, `--tag` or
`--branch`. The lock records the *commit*, never the branch, so a moving tag cannot change a
build: `grail update` is what moves it, deliberately.

A **registry** dependency is a name and a version requirement. The registry is a git repository of
plain files — one file per package name, one JSON line per published version, holding the
requirement list and the tarball's sha256 — plus a `config.json` whose `dl` template says where
the archives live:

```json
{"name":"logging","vers":"1.2.0","deps":[{"name":"core","req":"^1.0"}],"cksum":"9f2c…","yanked":false}
```

Publishing is a commit: append the line, push the index, upload the archive. Nothing about that
needs a server, and the client verifies the same checksum whoever serves the bytes.

Which index a project uses is stated once, in the manifest:

```toml
[registry]
index = "https://example/grail-index.git"
```

## A package without unsafe code

A package can promise that it contains no unsafe code:

```toml
[package]
name = "parser"
version = "1.0.0"
unsafe = "forbid"
```

Every build then refuses each `unsafe` block, `unsafe fn`, `unsafe` capability claim, foreign
function declaration and foreign link request in the package's sources and tests. Each site is its
own error, so you see all of them at once:

```
error[E6134]: an `unsafe` block in package `parser`, which forbids unsafe code
  --> src/main.grl:13:10
   |
13 |     x := unsafe { raw() };
   |          ^^^^^^
   |
   = help: the package's grail.toml sets `unsafe = "forbid"`: remove it, or move it to a dependency that allows unsafe code
```

The promise covers this package only. Its dependencies keep their own policies. A forbidding
package can call a dependency that wraps C code behind a safe API, and a reviewer can see where
the unsafe code is: every module's interface records its package's policy and its unsafe sites.

## What the compiler sees

The package manager's whole contribution to a build is the module list. For each package the
program reaches, it passes every `.grl` under that package's `src/`, plus the root package's own
sources and the entry file — the same explicit list `grail build` has always taken. Dependency
*order* never reaches the compiler, because Grail resolves modules by name.

Three checks happen there rather than in the compiler, because the package manager can say
something more useful: a module name defined by two packages (it names both files), a package
whose `grl-version` this compiler does not satisfy (it names both versions), and a dependency with
no `.grl` files under `src/` (`error: package NAME has no .grl files under src/`). The root project
itself with no `src/main.grl` is not caught there: the compiler fails with
`grail: cannot read input file src/main.grl`.

`grail test` is the one build that compiles the root's `[dev-dependencies]`. They are still part of
the manifest, though: `grail update` resolves and locks them before it can write `grail.lock`, and
every project command needs that lock, so an unresolvable dev-dependency blocks `grail build` and
`grail check` too (`grail update` reports `error: no such directory for dependency <NAME>: PATH`).
A dependency's dev-dependencies are never resolved: tests of a library are not part of using it.
