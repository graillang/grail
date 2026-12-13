# Release rebuilds: source position churn

```sh
GRAIL=$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler \
GRAIL_HOME=$PWD GRAIL_JOBS=2 F44_REPEAT=3 python3 research/experiments/foundations44/builds/run.py
```

The workload is Borg's 25-module aggregates test (`borg/tests/aggregates_test.grl`) built with
`--release` (ThinLTO). Every edit starts from a copy of the same warm cache, so one variant can't
warm another. Each variant changes only `borg_json.grl`.

## Result (Grail 0.6.0, x86-64, two jobs, 3 rotated repetitions)

| Edit to `borg_json.grl` | New LLVM part objects (of 140) | Same executable | Median ms |
|---|---:|---|---:|
| None | 0 | yes | 6.0 |
| Comment appended at end | 0 | yes | 117.9 |
| Same-length comment text change | 0 | yes | 121.2 |
| Logic change (`127` → `128`) | 1 | no | 377.7 |
| Comment inserted at top | **9** | no | **951.4** |

A one-line comment at the top costs 2.5× a real logic change. Its executable differs only because
line numbers are embedded in the code objects. The remaining ~118 ms is front-end and link work that
every edit currently pays.

The script also checks that a release build's bounds failure reports `trap.grl:2:5`, then
`trap.grl:3:5` after a leading comment, then `2:5` again. Any fix must keep that.

## Decision

Key release code objects by position-independent content. Store source positions in a separate,
per-module table (or link-time section) that is regenerated cheaply. Diagnostics must still report
the moved line.

Falsified if, after the change, either:

- a leading-comment edit still produces more than one new LLVM part object, or
- any failure, panic, or debugger location reports a stale line.

## Limits

One workload, one machine, wall-clock times without CPU isolation. Times are indicative; the
object-key counts are the decision evidence. Debug info (`--debug`) was not tested; DWARF line
tables need the same separation.
