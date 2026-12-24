#!/usr/bin/env bash
# The full multi-platform gate, in its fastest safe shape. Usage:
#   tools/gate.sh [--reseed] [LOGDIR]
# GATE_RESEED_COMPILER names the compiler the reseed starts from when the checked-in seed cannot
# read the tree (a two-step bootstrap: docs/testing.md). It is used for the reseed only; every leg
# after it builds from the seed that was just published, which is what proves the seed.
# --reseed first republishes the bootstrap (`bootstrap.mjs update all`, which already proves
# self-hosting and assembly identity on every target, so no separate `verify` follows) and commits
# it. Logs go to LOGDIR (default .work/gate), one per leg; LOGDIR/DONE is written last. Run it again
# on the same LOGDIR after an interruption and it skips what already passed.
#
# Load is capped at three heavy jobs at a time: this machine has hard-crashed under more. Within
# that cap the independent legs overlap - the LLVM corpus runs while the emulated AArch64/RISC-V
# legs wait on qemu, and the tool suites run three at a time instead of one after another.
set -u
cd "$(dirname "$0")/.." || exit 1
reseed=0
if [ "${1:-}" = "--reseed" ]; then reseed=1; shift; fi
G=${1:-.work/gate}
mkdir -p "$G" || exit 1
rm -f "$G/DONE" || exit 1

# At most three jobs: wait for a slot before starting one.
# GATE_JOBS lowers the cap further (a host that overheats): GATE_JOBS=1 runs the legs one by one.
slot() { while [ "$(jobs -rp | wc -l)" -ge "${GATE_JOBS:-3}" ]; do wait -n; done; }
# A leg whose log already ends in exit=0 is skipped, so a gate cut short (a host reset) resumes
# where it stopped when run again on the same LOGDIR.
done_ok() { [ -f "$1" ] && tail -1 "$1" | grep -qx 'exit=0'; }
legs=()
leg() {
  local log=$1
  shift
  legs+=("$log")
  done_ok "$G/$log.log" && return 0
  slot
  (
    "$@" > "$G/$log.log.tmp" 2>&1
    printf '\nexit=%s\n' "$?" >> "$G/$log.log.tmp" || exit 1
    mv "$G/$log.log.tmp" "$G/$log.log"
  ) &
}

if [ $reseed = 1 ]; then
  # One resumable step per target (each up to an hour under qemu), then one publish.
  legs+=(reseed_x86_64 reseed_aarch64 reseed_riscv64 reseed)
  for t in x86_64 aarch64 riscv64; do
    if ! done_ok "$G/reseed_$t.log"; then
      GRAIL_COMPILER=${GATE_RESEED_COMPILER:-${GRAIL_COMPILER:-}} bun tools/bootstrap.mjs stage $t > "$G/reseed_$t.log.tmp" 2>&1
      echo "exit=$?" >> "$G/reseed_$t.log.tmp"
      mv "$G/reseed_$t.log.tmp" "$G/reseed_$t.log"
      done_ok "$G/reseed_$t.log" || { echo "reseed $t failed" > "$G/summary.txt"; touch "$G/DONE"; exit 1; }
    fi
  done
  if ! done_ok "$G/reseed.log"; then
    GRAIL_COMPILER=${GATE_RESEED_COMPILER:-${GRAIL_COMPILER:-}} bun tools/bootstrap.mjs publish > "$G/reseed.log.tmp" 2>&1
    status=$?
    if [ $status = 0 ]; then
      git add compiler/bootstrap && git commit -q -m "Reseed the bootstrap" >> "$G/reseed.log.tmp" 2>&1 || status=$?
    fi
    echo "exit=$status" >> "$G/reseed.log.tmp"
    mv "$G/reseed.log.tmp" "$G/reseed.log"
  fi
fi
bun tools/ci.mjs preflight > "$G/preflight.log" 2>&1 || exit 1
C=$(bun tools/native.mjs build) || exit 1
[ -x "$C" ] || { echo "no compiler: $C" >&2; exit 1; }
case "$C" in /*) ;; *) C=$PWD/$C;; esac
export GRAIL_COMPILER=$C GRAIL_FFI_COMPILER=$C GRAIL_TEST_COMPILER=$C
export GRAIL_SYSROOT_AARCH64=${GRAIL_SYSROOT_AARCH64:-/usr/aarch64-linux-gnu} GRAIL_SYSROOT_RISCV64=${GRAIL_SYSROOT_RISCV64:-/usr/riscv64-linux-gnu}
echo "$C" > "$G/compiler.txt"
# The aarch64 legs run under the repository's own qemu-aarch64 (tools/qemu/build.sh; docs/testing.md,
# "The aarch64 emulator"): stock qemu 11.1.3 lets an STLR pass a later LDAR on an x86 host, which
# ARMv8 forbids. Built once per worktree into .work/architectures/toolchain, where runner() looks;
# the version line of the emulator the legs actually run under goes into the summary.
leg qemu-aarch64 tools/qemu/build.sh
wait
emulator=$(bun -e "import { runner } from './tools/native.mjs'; console.log(runner('aarch64')[0])")
echo "aarch64 emulator: $emulator: $("$emulator" --version 2>&1 | head -1)" > "$G/emulator.txt"
cat "$G/emulator.txt"

# Corpus legs: native x86-64 first, then the emulated targets interleaved with the LLVM passes.
for i in 1 2 3; do leg x86_64_$i env GRAIL_TEST_SHARD=$i/3 bun tools/test-native.mjs x86_64; done
for arch in aarch64 riscv64; do
  for i in 1 2 3; do leg ${arch}_$i env GRAIL_TEST_SHARD=$i/3 bun tools/test-native.mjs $arch; done
done
# The per-function unit store against the whole corpus: no store, an empty one, a warm one - and
# the same with --debug - must write the same assembly (docs/design/incremental-compilation.md).
leg unit-identity bun tools/test-native.mjs x86_64 --unit-identity --jobs 4
# The internal assembler's oracle: every corpus program's object byte-identical to clang's from the
# same text, then run (tools/asm-oracle.mjs).
leg asm-oracle env GRAIL_ASM_ORACLE=1 bun tools/test-native.mjs x86_64 --jobs 4
# The LLVM backend on the emulated targets: the `vec` cases every gate (a minute each; generics,
# hashmaps and threads go through the weak-symbol and atomics paths that broke there before), and one
# third of the corpus. The third is derived from the tree being gated, not the date, so the same tree
# always runs the same cases; the leg's name carries it, so a failure reproduces with
# `GRAIL_BACKEND=llvm GRAIL_TEST_SHARD=<i>/3 bun tools/test-native.mjs <arch>`.
xshard=$(( 16#$(git rev-parse 'HEAD^{tree}' | cut -c1) % 3 + 1 ))
for arch in aarch64 riscv64; do
  leg llvm_${arch}_vec env GRAIL_BACKEND=llvm bun tools/test-native.mjs $arch --filter vec
  leg llvm_${arch}_shard${xshard}of3 env GRAIL_BACKEND=llvm GRAIL_TEST_SHARD=$xshard/3 bun tools/test-native.mjs $arch
done
for i in 1 2 3; do leg llvm_$i env GRAIL_BACKEND=llvm GRAIL_TEST_SHARD=$i/3 bun tools/test-native.mjs x86_64; done
for i in 1 2 3; do
  leg vf_$i env GRAIL_BACKEND=llvm GRAIL_RANGE_FACTS=1 GRAIL_VERIFY_FACTS=1 GRAIL_TEST_SHARD=$i/3 bun tools/test-native.mjs x86_64
done

# Tool suites: independent of each other (each has its own .work directory).
for t in test-selfhost test-ffi test-cli interface-test cache-test split-test test-facts test-optimiser-jumps test-optimiser-atomics test-atomics-litmus test-simd test-debug-lines borg-test grammar-test lsp-test fmt-corpus-test overflow-parity-test semantic-consistency-test jobs-test pkg-test; do
  leg $t bun tools/$t.mjs
done
leg windows bun tools/windows.mjs check
leg book bun tools/book.mjs check
leg lint bun tools/ci.mjs lint
# Byte-identical rebuilds (docs/threat-model.md): the same sources built twice, and from a
# different path, give identical bytes in every profile - the audit path against a poisoned cache.
leg repro env GRAIL=$GRAIL_COMPILER python3 tools/test-repro.py
wait
# Compile speed, after every other leg has finished so nothing else is running beside it: a report
# of the numbers in docs/design/compile-speed.md, which fails only when a compile itself does.
leg compile-bench bun tools/compile-bench.mjs
wait
# Run time against C, one backend at a time on a quiet machine: the numbers the runtime-parity pillar
# is judged by (docs/design/runtime-parity.md). They fail only when a program's output differs from
# the C program's.
leg runtime-bench-native bun tools/bench.mjs --rounds 3
wait
GRAIL_BACKEND=llvm leg runtime-bench-llvm bun tools/bench.mjs --rounds 3
wait
# Against other languages (docs/design/runtime-parity.md and compile-speed.md, "Against ..."): run
# time against C, Rust, Go and Zig twins, the scheduler against rayon and oneTBB, compile speed
# against Go, Zig and cargo. One at a time, after everything else, alone. Reports: each fails only
# when a program's output differs, never on a ratio, and skips a toolchain that is not installed.
# They refresh bench/results/, which the book's Performance chapter renders (`just bench-results`).
leg bench-rivals bun tools/bench-rivals.mjs --json bench/results/bench-rivals.json dot_f32 dot_f64 ffi_call fnv matmul nbody sieve sort xform_f32 xform_f64
wait
leg bench-engine bun tools/bench-rivals.mjs --json bench/results/engine.json hashmap bintrees text json dyncall iterchain ecs chan
wait
leg sched-rivals bun tools/sched-rivals.mjs --json bench/results/sched-rivals.json
wait
leg compile-rivals bun tools/compile-rivals.mjs --json bench/results/compile.json
wait

# Only the legs requested this time (not driver.log or a retired suite). Use
# the same final status line as resume, never an exit=... in a test's output.
status=0
for log in "${legs[@]}"; do
  f="$G/$log.log"
  if ! done_ok "$f"; then
    status=1
    echo "FAIL $log: $(rg 'AssertionError|error' "$f" | head -1 | cut -c1-120)"
  fi
done > "$G/summary.txt" || exit 1
for log in "${legs[@]}"; do
  f="$G/$log.log"
  if done_ok "$f"; then
    echo "ok   $log: $(rg 'passed|identical|verified|agree|checks|ffi:|facts:|program|compile-bench:|runtime-bench|-rivals \(|note:' "$f" | tail -1 | cut -c1-100)"
  fi
done >> "$G/summary.txt" || exit 1
cat "$G/emulator.txt" >> "$G/summary.txt" || exit 1
echo 'done' > "$G/DONE" || exit 1
exit "$status"
