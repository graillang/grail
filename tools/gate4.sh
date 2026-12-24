#!/bin/bash
# Gate 4 long run: accumulate 1,000,000 generated programs (valid + invalid) through
# tools/fuzz-differential.mjs (all backends: check, native dev cold/warm, interpreter, LLVM release,
# .iface emit/verify), in batches, with the compiler built from the tree at launch.
# Progress goes to .work/gate4/progress.txt; stops at the first failing batch and keeps its log.
set -u
cd /home/shulgin/grail || exit 1
NEW=/home/shulgin/grail/.work/native/664397dc8162d5573ffee0eb/grail
DIR=/home/shulgin/grail/.work/gate4
mkdir -p "$DIR/tmp" "$DIR/logs"
export TMPDIR="$DIR/tmp" GRAIL_HOME=/home/shulgin/grail SDL_AUDIODRIVER=dummy GRAIL_JOBS=1
export PATH="/home/shulgin/.bun/bin:/home/shulgin/.cargo/bin:/home/shulgin/.local/bin:$PATH"
unset GRAIL_COMPILER
TARGET=1000000
TOTAL=0
# resume from progress file if present
if [ -f "$DIR/total" ]; then TOTAL=$(cat "$DIR/total"); fi
ROUND=0
while [ "$TOTAL" -lt "$TARGET" ]; do
  ROUND=$((ROUND+1))
  # 256 valid + 256 invalid per round; seeds advance per round; start-index also advances
  SEED=$((700000 + ROUND))
  BASE=$((ROUND * 256))
  LOG="$DIR/logs/round_$ROUND.log"
  RES="$DIR/logs/round_$ROUND.json"
  "$NEW" >/dev/null 2>&1 || true
  bun tools/fuzz-differential.mjs --count 256 --invalid 256 --jobs 16 --seed "$SEED" --start-index "$BASE" --modes all --batch 16 --json "$RES" > "$LOG" 2>&1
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
