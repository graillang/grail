# Framing: which bytes need an owner?

**Try an explicit destination and keep an owning entry point.** In this [Grail experiment](allocation.grl),
writing directly took the fewest instructions, but **not** the fewest allocator calls.
We tested [audit45’s Jai/Odin hypotheses](../audit45/comparisons/jai-odin.md) on invented
records. No application code or foreign compiler was involved.

## Same publication boundary

- `stream` builds a body per row, then an owned stream. `request` copies it behind `H`.
  `into` writes behind `H` immediately, patches each length by index after possible growth
  and truncates to the entry length on returned error. On success both append `E` and move the whole
  vector to a recording sink once. No socket writes, trap recovery or simulated OOM.
- Wire: tag 9, four little-endian length bytes, body (double every zero; reject 255 or a
  259th input byte). Both profiles printed `matched`. Each path checks literal bytes,
  not the other encoder: empty batch → `HE`; empty row, `[0,128]` and 258 sevens →
  lengths 0, 3, 258, **278** request bytes. The sink is read after input temporaries die.
- After a good 64-byte row, `[8,255]` returns `Bad { at: 1 }`. The caller observes only
  `H` and no new send. Temporary capacity prints: direct 16 → 512 on mixed success;
  after rollback **128** vs **16** for `stream`. Restoring bytes doesn't undo growth.
- Independent dev mutations: stuff 1 instead of 0 in the shared body, reverse just the
  patch indices, or delete `errdefer out.truncate(mark)` → assertion failure each time.
  Substituting 259 ones for the bad row and expecting index 258 also passed.

## Prediction versus measured work

For mixed success alone, direct removes 261 body + 276 stream copy appends in exchange
for 12 patch stores. That's source arithmetic. `grail check` with `@no_alloc` on each
separately rejected **both**: `stream` via `rt_new`, `into` via `rt_pushb_slow`.

| Per trial (empty + mixed + failure, including inputs, checks and drops) | Dev allocator calls | Dev instructions | Release instructions |
|---|---:|---:|---:|
| Owned bodies and stream (`false`) | 56 | 68,377 | 34,464 |
| Direct destination (`true`) | 30 | 40,429 | 16,764 |
| Retain two scratch vectors, keep both copies | 27 | 52,317 | 26,690 |

**Could hidden context do better?** A Jai-style scoped override could redirect
scratch without threading parameters through untouched encoders. The third run models
reuse, **not** that mechanism: pass buffers explicitly, clear the body between rows,
clear both on either exit, amortize initial growth, charge no lookup. Scratch beats
direct by three calls: on failure it never grows the final request. Shorten the good
row from 64 to one byte and the two tie at 27. Reuse still pays for both copy loops.

Odin-style output forwarding separates result ownership from temporary policy. In a
library, let the owning wrapper call `into`; here the old path stays independent.
Restoring a context neither resets a pool nor protects a result allocated in it.
Grail rejected `v := out[..]; out.clear(); println(v.len());` before `sent.push(out)`
(E0008); last use before clear passed. Moving `out` before last use gave E0007.
These checks concern ordinary vectors, not a hidden allocator. Reconsider ambient
scratch for uneditable callees if a prototype rejects views surviving reset, protects
outer buffers under nesting and wins including reset time at no higher peak memory.

## Replay (Bash, repo root)

Linux x86-64, handoff compiler and libraries, Valgrind 3.25.1. For each column take
(32-trial run − 16-trial run) / 16. Output: profile, mode, trials, calls to `rt_alloc`
plus `rt_alloc_unzeroed`, Callgrind `summary` (Ir). Count calls only in dev: release
lost the `rt_alloc` call edges. These aren't OS allocations, wall times or peak bytes.

```bash
set -eo pipefail
G=${GRAIL_COMPILER:-$PWD/.work/native/4d8ec64bc1449ad21d59aea7/grail}
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
cp research/experiments/audit46/allocation.grl "$t/"
git archive 034188c98 lib runtime compiler/runtime.grl compiler/os-linux.grl | tar -x -C "$t"
cd "$t"; export GRAIL_HOME=$PWD GRAIL_CACHE_DIR=$PWD/cache GRAIL_JOBS=1
"$G" run allocation.grl; "$G" run --release allocation.grl
sed '/^fn main/,$d' allocation.grl > pair
sed '
  /^fn stream/c\fn stream(rows: \&[u8[]], frames: \&mut u8[], tmp: \&mut u8[]) -> Bad!() {
  /mut frames :=/d; s/mut tmp := u8\[\];/tmp.clear();/; s/body(\&mut tmp/body(tmp/
  s/return frames;/return ();/; s/for b in \&\(tmp\|frames\) {/for b in \1[..] {/
  s/direct: bool/direct: bool, frames: \&mut u8[], tmp: \&mut u8[]/
  s/request(direct, /request(direct, frames, tmp, /
  s/frames := stream(rows)?;/defer frames.clear(); defer tmp.clear(); stream(rows, frames, tmp)?;/
' pair > reuse
for flag in '' --release; do for mode in false true scratch; do for n in 16 32; do
  if [ "$mode" = scratch ]; then
    cp reuse p.grl
    echo "fn main() { mut a := u8[]; mut b := u8[]; for i in $n { trial(false, &mut a, &mut b); } }" >> p.grl
  else
    cp pair p.grl; echo "fn main() { for i in $n { trial($mode); } }" >> p.grl
  fi
  "$G" build $flag p.grl -o p
  valgrind -q --tool=callgrind --compress-strings=no --callgrind-out-file=cg ./p
  echo "$flag $mode $n $(awk '/^summary:/{ir=$2} /^cfn=rt_alloc(_unzeroed)?$/{getline; sub("calls=",""); a+=$1} END{print a,ir}' cg)"
done; done; done
```
