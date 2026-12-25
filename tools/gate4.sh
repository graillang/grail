#!/bin/bash
# Gate 4 long run: accumulate 1,000,000 generated programs (valid + invalid) through
# tools/fuzz-differential.mjs (all backends: check, native dev cold/warm, interpreter, LLVM release,
# .iface emit/verify), in batches, against one frozen compiler binary copied at launch so later
# rebuilds of the tree do not change the compiler mid-run.
# Progress goes to .work/gate4/progress.txt and .work/gate4/total; stops at the first failing batch
# and keeps its log.
set -u
cd /home/shulgin/grail || exit 1
DIR=/home/shulgin/grail/.work/gate4
mkdir -p "$DIR/tmp" "$DIR/logs"
FROZEN="$DIR/compiler"
if [ ! -x "$FROZEN" ]; then
  SRC=${GATE4_COMPILER:-/home/shulgin/grail/.work/native/f2e43e6b91c8ce6eb3dcb6d3/grail}
  cp "$SRC" "$FROZEN" || exit 1
  sha256sum "$FROZEN" > "$DIR/compiler.sha256"
fi
export TMPDIR="$DIR/tmp" GRAIL_HOME=/home/shulgin/grail SDL_AUDIODRIVER=dummy GRAIL_JOBS=1
export PATH="/home/shulgin/.bun/bin:/home/shulgin/.cargo/bin:/home/shulgin/.local/bin:$PATH"
export GRAIL_COMPILER="$FROZEN"
TARGET=1000000
TOTAL=0
if [ -f "$DIR/total" ]; then TOTAL=$(cat "$DIR/total"); fi
ROUND=$((TOTAL / 512))
while [ "$TOTAL" -lt "$TARGET" ]; do
  ROUND=$((ROUND+1))
  SEED=$((700000 + ROUND))
  BASE=$((ROUND * 256))
  LOG="$DIR/logs/round_$ROUND.log"
  RES="$DIR/logs/round_$ROUND.json"
  bun tools/fuzz-differential.mjs --grail "$FROZEN" --count 256 --invalid 256 --jobs "${GATE4_JOBS:-16}" --seed "$SEED" --start-index "$BASE" --modes all --batch 16 --json "$RES" > "$LOG" 2>&1
  RC=$?
  if [ $RC -ne 0 ]; then
    echo "FAIL round=$ROUND seed=$SEED start=$BASE rc=$RC total=$TOTAL $(date -u +%FT%TZ)" >> "$DIR/progress.txt"
    exit 1
  fi
  TOTAL=$((TOTAL + 512))
  echo "$TOTAL" > "$DIR/total"
  echo "$TOTAL $ROUND $(date -u +%FT%TZ)" >> "$DIR/progress.txt"
  rm -f "$LOG"
done
echo "COMPLETE total=$TOTAL $(date -u +%FT%TZ)" >> "$DIR/progress.txt"
