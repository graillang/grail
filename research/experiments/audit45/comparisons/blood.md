# AnomalyCo Blood → Grail: which clock did the passing test exercise?

**Adapt the spy; keep explicit service arguments.** Grail reported `tested 1/1` for a broken
live clock when the only test used a fixed one. Separate passing tests from evidence that a
test can detect a fault in the edited provider.

## Public delta, 2026-12-17 (read; no Blood code run)

* Since [foundations44](../../foundations44/blood/README.md), [one README correction](https://github.com/anomalyco/blood/compare/16bcbeefbb553d971d6462f554e00de412a9af95...5a34411bb54248d821159028fedd37de91f726ec)
  (`bgrep` follows `rg` flags). [Main at 5a34411](https://github.com/anomalyco/blood/tree/5a34411bb54248d821159028fedd37de91f726ec)
  still has no compiler or stdlib source. [Overview](https://blood-lang.org/llms-full.txt)
  SHA-256 still starts `4a6a205dd9a3`. “Next week”, one definition per hash, a 32 ms edit
  and [affected-test rechecks](https://github.com/anomalyco/blood/blob/5a34411bb54248d821159028fedd37de91f726ec/README.md#why-blood)
  are announcements. I found no public Blood definition review or edit receipt format.
* **Shipped:** [five CLI tools](https://blood-lang.org/changelog.md).
  I streamed the Linux x86-64 bgrep 0.1.7 archive through SHA-256; `586cddd2dbc5…` matched
  the [publisher's checksum](https://blood-lang.org/releases/bgrep/v0.1.7/SHA256SUMS.txt) in full.
* The [wiring demo](https://blood-lang.org/#next) swaps Fs and Clock under `save_note`,
  shows undeclared Net rejected and advertises compile-time substitution. The
  [walker excerpt](https://blood-lang.org/bgrep#code) ([page data](https://blood-lang.org/assets/BgrepPage-BR4djp6B.js),
  `apps/bgrep/bgrep_tests.blood`) shows `collect_files` declaring `needs { std.sys.Fs, std.sys.Env }`
  and a test using `provide { WalkSpyFs, EmptyEnv }`. It checks `Option.None`, four sorted paths **and**
  `std.sys.Fs.read_link("@counts")? == "5,1,0,3"`. Same output needn't mean same work. The walk body
  is elided; no counter schema or provider resolution rules here. An `Option` helper and a
  `?` on the spy query don't establish how declared `fails` sets compose.

## Ran: edit the real clock, test the fake

Grail `1538d1266`, Linux x86-64 native 0.9.0, compiler SHA-256 `757b303b83ee…`.
Split [the CLI clock fixture](../../../../tools/test-cli.mjs#L584-L603) into an exported module
and two clients of `expired<T: Clock>` (`now() >= 1700`). `check --report inputs` found no
host inputs for Fixed; Live reached [unix_seconds → host::wall_ms](../../../../lib/time.grl#L63-L65).
That's advisory, not proof of purity. Both passed before the edit. In two `edit --dry-run`
previews I reduced **Live only** modulo 1700, keeping the clock read but making expiry impossible.
Both receipts showed `implementation`, `contract unchanged`, `host 0 -> 0` (local word count).

| Explicit tests | Case evidence | Review of `Clock for Live::now` | Status |
|---|---|---|---|
| Fixed only | `executed:passed` | `proved checked tested 1/1` | `preview` |
| Fixed and Live | same, plus `executed:failed` | `proved checked tested 1/2` | `failed-preview` |

This isn't a stale cache hit. The receipt says `affected fn clocks::Clock for Fixed::now reads
fn clocks::Clock for Live::now` even though Fixed just reads its field. [Name matching](../../../../compiler/cli.grl#L13647-L13669)
includes every `now`; [test selection](../../../../compiler/cli.grl#L12995-L13034) compares
transitive code identities. Good reason to rerun, not evidence of a call. [Review](../../../../compiler/cli.grl#L13405-L13475)
counts executed or reused passes over selected tests, [as documented](../../../../docs/design/edit-receipts.md#L59-L65).

## Composition: do two decisions share an instant?

**Ran:** a ticking spy implementing the same `&self` interface returned 1699 then 1700.
Two calls disagreed (false, true). Sampling once into Fixed gave (false, false), one read.
A constant mock alone hides duplicate reads. A service list says *which*, not *how often*.
Pass the instant for one decision, the clock for polling; freezing a retry loop can prevent
expiry. The spy costs interior mutation (here a checked atomic), not a mutable production API.
Explicit providers cost plumbing but allow two clocks of one type. Keep authority separate:
[an explicit file grant](../../../../docs/authority.md#the-compiler-switch) can do I/O even
under `@no_host`; replacing a clock neither grants nor excludes that access.

**Test a review change, not a cache change.** Label `tested P/N` as “selected tests passed”. For a
critical adapter, pair a named test with a deliberate provider fault and record which assertion
changes, keyed by provider, test, fault and both roots. Here Fixed is insensitive; Live detects
`% 1700`. This checks sensitivity without tracing every call. Keep ordinary
selection conservative. Cost: an extra preview per fault and maintaining meaningful controls.
Reject attribution if Fixed gets credit for detecting this fault, a build failure counts, or
unchanged repeats also fail. Detecting one fault does not prove correctness or justify reuse.

## Reproduce from the pinned root

Set `G` to the absolute path of the tree compiler. Needs Unix time ≥1700 seconds and `ld.lld`;
uses a private temp directory. The second preview should fail with `live.grl executed:failed`.

```sh
(
set -eu
export GRAIL_HOME="$PWD" GRAIL_JOBS=2
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
export GRAIL_CACHE_DIR="$d/cache"
cd "$d"
echo 'module clocks;' > clocks.grl
sed -n '584,590p' "$GRAIL_HOME/tools/test-cli.mjs" |
  sed '1s/.*`//; s/^interface/pub interface/;
       /^struct/{s/^/pub /;s/{ /{ pub /;}; s/^fn expired/pub fn expired/' >> clocks.grl
echo 'use clocks; fn main() { assert(clocks::expired(&clocks::Fixed { value: 1700 })); }' > fixed.grl
echo 'use clocks; fn main() { assert(clocks::expired(&clocks::Live { offset: 0 })); }' > live.grl
cat >tick.grl <<'GRL'
use clocks;
struct Tick { next: Atomic<u64> }
impl clocks::Clock for Tick {
    fn now(&self) -> u64 { self.next.fetch_add(1).expect("tick") }
}
fn main() {
    t := Tick { next: Atomic::new(1699) };
    assert(!clocks::expired(&t));
    assert(clocks::expired(&t));
    assert(t.next.load() == 1701);
    s := Tick { next: Atomic::new(1699) };
    sample := clocks::Fixed { value: s.now() };
    assert(!clocks::expired(&sample));
    assert(!clocks::expired(&sample));
    assert(s.next.load() == 1700);
}
GRL
for f in fixed live; do "$G" check --module-root . --report inputs $f.grl; done
"$G" test --module-root . fixed.grl live.grl tick.grl
edit() { "$G" edit --module-root . live.grl "$@"; }
edit >ids
echo 'fn now(&self) -> u64 { return (time::unix_seconds() + self.offset) % 1700; }' >new
probe() {
  edit --dry-run --base "$(awk '/^root /{print $2}' ids)" \
    --decl "$(awk '/ fn clocks::Clock for Live::now /{print $2}' ids)" \
    --version "$(awk '/^file .*clocks.grl /{print $3}' ids)" --with new "$@"
}
probe --test fixed.grl
if probe --test fixed.grl --test live.grl; then exit 1; else test "$?" = 1; fi
)
```
