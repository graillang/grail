#!/bin/sh
# Reseed the bootstrap on this machine, from the commit checked out (docs/testing.md, "Reseeding").
#   git worktree add -b reseed-$(date +%Y%m%d) ../grail-reseed origin/main && cd ../grail-reseed
#   tools/reseed.sh                 # about an hour: the emulated targets dominate
# Builds the tree's compiler with the checked-in seed (or GRAIL_COMPILER, for a two-step bootstrap),
# stages every target with it - x86_64 here, then aarch64 and riscv64 under qemu-user side by side,
# one compiler job each - publishes them, proves that a clone with no other compiler builds the tree
# and self-hosts from the new seed, and commits compiler/bootstrap alone, naming the source commit.
# Logs go to .work/reseed. Nothing is published unless every target self-hosts byte for byte.
# Run it again after an interruption (a reboot) and it resumes: a target whose log for this commit
# ends in success is not staged again (`publish` still refuses seeds staged from other sources).
set -eu
cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain -- compiler lib tools ':!compiler/bootstrap')" ]; then
  echo "reseed: compiler/, lib/ or tools/ has uncommitted changes; reseed a committed tree" >&2
  exit 1
fi
source=$(git rev-parse HEAD)
log=.work/reseed
mkdir -p "$log"
export PATH="${GRAIL_QEMU_PATH:-$HOME/.local/qemu-static/usr/bin}:$PATH"
compiler=${GRAIL_COMPILER:-$(bun tools/native.mjs build | tail -1)}
case "$compiler" in /*) ;; *) compiler=$PWD/$compiler;; esac
echo "reseed: from $source with $compiler"
# One job per compiler: under qemu on a loaded host the optimiser's workers can time out.
export GRAIL_COMPILER="$compiler" GRAIL_JOBS=1
# A resumed run keeps what this commit already staged; another commit starts over.
if [ "$(cat "$log/source" 2>/dev/null)" != "$source" ]; then
  rm -f "$log"/*.log
  echo "$source" > "$log/source"
fi
stage() {
  tail -1 "$log/$1.log" 2>/dev/null | grep -q 'direct self-hosting and assembly identity verified' && return 0
  bun tools/bootstrap.mjs stage "$1" > "$log/$1.log" 2>&1
}
stage x86_64 || { tail -5 "$log/x86_64.log"; exit 1; }
stage aarch64 & arm=$!
stage riscv64 & rv=$!
status=0
wait $arm || { tail -5 "$log/aarch64.log"; status=1; }
wait $rv || { tail -5 "$log/riscv64.log"; status=1; }
[ $status = 0 ] || exit 1
bun tools/bootstrap.mjs publish
unset GRAIL_COMPILER
# The clone's view: the published seed alone builds this tree's compiler, which self-hosts to it.
bun tools/bootstrap.mjs verify x86_64 > "$log/verify.log" 2>&1 || { tail -5 "$log/verify.log"; exit 1; }
git add compiler/bootstrap
git commit -q -m "Reseed the bootstrap from $(git rev-parse --short "$source")" \
  -m "Seeds for x86_64, aarch64 and riscv64 staged by tools/reseed.sh from $source; each target's compiler self-hosts to the published assembly byte for byte, and the x86_64 seed builds and self-hosts this tree with no other compiler."
git log --oneline -1
