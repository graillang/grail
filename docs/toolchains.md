# Pinning the Grail toolchain

Grail's `main` takes breaking language changes almost daily. An app that builds with whatever a Grail
checkout happens to be at breaks whenever that checkout moves. A pinned app records the exact Grail
commit it builds with and always uses that commit's compiler, runtime and standard library. A bump
to a newer Grail lands together with the app changes it needs.

## The pin

`.grail-toolchain` in the app's root holds one full 40-character commit hash and a newline:

```sh
git -C ../grail rev-parse e37207af > .grail-toolchain
```

Pin commits on `origin/main`, or a tagged hotfix commit (such as `grail-hotfix-vtable-0.6`) when an
app needs a fix but can't move to main yet. A commit that exists only in your clone can't be fetched
on another machine, and the tool warns about it. The pin is a separate file rather than a `grail.toml`
table, because every compiler before this one rejects an unknown manifest table. The pinned compiler
itself would refuse `[toolchain]`. The file works at any commit, with or without `grail.toml`, and a
shell script can read it with `cat`.

## Getting the toolchain

`tools/toolchain.mjs` can run from any Grail checkout. The pinned commit does not need to contain
it:

```sh
$ bun ../grail/tools/toolchain.mjs path/to/app      # the app's .grail-toolchain; default: .
GRAIL_HOME=/home/you/.cache/grail/toolchains/e37207af4a3103ede1659f05bdc1be2d27713081
GRAIL_BIN=/home/you/.cache/grail/toolchains/e37207af4a3103ede1659f05bdc1be2d27713081/.work/native/<hash>/grail
$ bun tools/toolchain.mjs --commit REV               # any commit, e.g. to try a branch
$ bun tools/toolchain.mjs --remove REV               # delete one
```

The cache is `$GRAIL_TOOLCHAINS`, else `$XDG_CACHE_HOME/grail/toolchains`, else
`~/.cache/grail/toolchains`. Every checkout and every app shares it. The first request for a commit
does the following:

1. Fetches `origin` if the repository lacks the commit.
2. Adds a detached worktree at `<cache>/<sha>`. The worktree is locked, so `git worktree prune` and
   worktree cleanups skip it.
3. Builds the compiler with that commit's own `tools/native.mjs build` and its own bootstrap seed.
   It drops the caller's `GRAIL_*` variables except `GRAIL_JOBS`.
4. Writes `<cache>/<sha>.env`, which holds exactly the two lines above.

Later requests print the `.env` file. Checking out and building run under
`flock <cache>/<sha>.lock`. Concurrent builds of one pin, from any app or checkout, wait for a single
build and then reuse it. An interrupted checkout, an edited one or a deleted one is replaced and
rebuilt. Never edit a toolchain worktree.

Build with both values. `GRAIL_HOME` provides the standard library (`$GRAIL_HOME/lib`), the runtime
and the commit's `tools/native.mjs` (for example `buildReleaseCompiler`). Export it to the compiler.
An inherited `GRAIL_HOME` pointing at another checkout would give the pinned compiler that
checkout's runtime. A `grail build` without `GRAIL_CACHE_DIR` keeps its store in
`$GRAIL_HOME/cache/build`, separately for each toolchain.

## In a build script

The `.env` file needs no Grail checkout once a toolchain is built. A build reads it directly and
runs the tool only when it is missing:

```sh
env="${GRAIL_TOOLCHAINS:-${XDG_CACHE_HOME:-$HOME/.cache}/grail/toolchains}/$(cat .grail-toolchain).env"
if [ -f "$env" ]; then . "$env"; fi
if [ ! -x "${GRAIL_BIN:-}" ]; then out=$(bun ../grail/tools/toolchain.mjs .); eval "$out"; fi
export GRAIL_HOME
"$GRAIL_BIN" build --module-root "$GRAIL_HOME/lib" ...
```

The paths never contain whitespace or shell syntax; the tool refuses a cache path that would. Our
apps (Abundance, Mothership, Borg) treat an explicitly set `GRAIL_HOME` as a deliberate, unpinned
override and build with that checkout. That is how you try an app against a Grail branch.

## Bumping the pin in a migration

A Grail change that breaks an app moves that app's pin in the same app commit as the code it
requires, so every app commit builds with the Grail it names:

1. Adapt the app against the candidate Grail, either with `GRAIL_HOME=~/grail-my-branch` or by
   writing the candidate commit to `.grail-toolchain`. Unlanded commits work locally because all
   worktrees share one repository.
2. Land the Grail change. Landing rebases it, so take the hash that is on `origin/main`.
3. Write that hash to `.grail-toolchain`, rebuild, and run the app's tests. The first build checks
   out and builds the new toolchain once.
4. Commit `.grail-toolchain` together with the app changes in one commit, e.g.
   `git commit -- .grail-toolchain src/...`. Never commit a pin to an unlanded commit, and never
   commit the code without the pin, or the reverse.

An app that does not need the change keeps its pin. Remove toolchains that no pin uses anymore with
`bun tools/toolchain.mjs --remove SHA`. The removal takes the same lock, deletes the `.env` file
first, then the worktree and its registration.
