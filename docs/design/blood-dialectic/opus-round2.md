**I agree with the direction and nearly all of the triage.** I'd change four things:
- Drop witness replay as a replacement for the validator.
- Replace the refill rule with a library `mem::take`.
- Drop `Flags<E>`, because Grail already has it.
- Add one Tier 0 item: the test suite guarding the prover has gaps, and Phase 7 depends on it.

I stayed read-only, but I did read the three app trees you cited.

## 1. Strongest objection to your memo

**Your top item compares two different jobs.** Blood's 97 lines check the arithmetic over facts the solver supplies. Grail's validator also checks that those facts are true at that point in the source. Its search step, `bound`, is 62 of about 2,790 code lines, so that is all replay could remove.

By my reading, 13 of the 23 attacks in `prover-attacks.json`, and all 8 forged check-removal cases, rely on facts that aren't true at the access. Replay over the solver's own facts would accept those. I also ran the attacks with `--forge-index-facts`, which claims a proof for every index. Grail still refused all 11 that reach the index check, and accepted two correctly guarded controls.

Smaller corrections:
- **Borg counts:** you measured `~/agent/borg/src`. In Grail's own `borg/src`, socket I/O already goes through grants, and 17 of 701 functions (2.4%) take one. That is far below the 21% that would have moved me to Blood's effect rows, though it's one small program.
- **`Flags<E>` exists:** it's `BitSet<E: Ordinal>` in `lib/bitset.grl:16`. None of the three apps uses it.
- **Determinism:** Blood does compute it for each function (`compiler/ir/facts.blood:126`). It just has no syntax for promising it.

## 2. Objections 1 and 2

**`$linear` enums: you're right, and your 7b is the rule.** I confirmed that `Option`, results and plain enums already inherit the obligation from a linear payload, so `AcceptOutcome` needs no marker and callers can still match it. The rule I'd lock:

> An enum declared `$linear` can be built, or matched by value, only in its defining module. Matching by reference stays legal everywhere.

Building has to be covered too: outside code can currently forge a ticket and redeem it (ran). I found no `$linear` enums in Grail's code or the three apps, so nothing breaks.

**Rank 5: I concede the duplicate APIs.** Grants already cover files, TCP sockets and processes, so only TLS and DNS lack a route. Generic TLS is practical because `lib/tls.grl` already keeps OpenSSL off the socket with memory buffers. `io` has no `Read` or `Write` interface yet, so that comes first, and it must preserve `Cancelled` and `TimedOut`. Put the fake backend inside the grant types so signatures don't change.

**Rank 6: I concede enforced classes.** Gate only C, `unsafe`, process and ambient access. Those gates alone miss one attack: a package approved to read files later starts sending them over the network. The lock file catches that only if widening needs approval.

Record exact host calls, but ask only when a new class appears. Across 270 commits to 11 standard modules, the exact list widened 23 times and a rough class list 8 times.

## 3. Your four items

| Item | Verdict |
|---|---|
| Witness replay | **Reject as a replacement.** For Phase 7's linear arithmetic, let the solver supply the multipliers. The validator still re-extracts every fact itself, then checks the sum. |
| Refill rule | **Reject for now.** Of 649 `replace` calls I classified, only 98 empty a field and refill it. Another 213 just take the value, 202 swap flags or counters, and 136 swap in another value. `mem::take` would cover 311. |
| Defaults page | **Accept if each row is tested.** The stale trap-policy line is exactly the failure an untested page invites. |
| Prebuilt standard library | **Reject.** A first build with an empty cache took 0.82 s for 27 modules, and 0.09 s once cached. |
| `--emit-header` | **Tier 2.** It has one real customer: `borg_client.h` is kept separately from 48 matching Grail exports. Checking an existing header may be enough. |
| `--state-type` | **Reject.** `lib/reload` already versions state with a schema. |
| `$derive(SoA)` | **No built-in derive.** Demand is real: 82 Abundance files have a function that pushes to four or more vectors. First try letting `@for f in fields(Row)` select the same-named field on another struct, which is refused today (ran). |

**Is the refill rule sound?** By reasoning, not a test: yes under `abort`, if every use of the empty place is refused, including in closures and `defer`. Under `contain`, no. A trap mid-gap could leave a moved-out value reachable through mutex `recover` or a pool worker's slice.

## 4. Triage

**New Tier 0 item: make the prover attacks check why they were refused.** The suite passes on any compile failure:
- Attack 08 is a syntax error and never reaches the prover.
- Attacks 04, 06, 14, 15 and 22 are refused for a different reason than the one they target.

I repaired 22, and the prover refused it correctly, so I haven't found a prover bug. Pin the expected error and location for each attack before Phase 7. Blood's mutation gate can pin expected failures the same way.

| # | Item | Answer |
|---|---|---|
| 1 | `--reuse` | **Yes.** Disable it now; the fact-based version belongs with `$test fn`. |
| 2 | C and `unsafe` in fetched packages | **Yes**, including transitive ones. Also ignore a fetched package's own `$no_host` claims on C, or approving C cancels `ambient_host = "forbid"`. The only fetched packages I found, two from `grail-ui`, use neither. |
| 3 | `$linear` enums | **Yes**, with the rule above. |
| 4 | `packages.md` | **Yes.** |
| 5 | Import cycles | **Yes, and do it first.** My scratch copy now builds a working compiler, and a one-line `native.grl` edit gives a new binary in 1.5 s. Today's build script took 55 s from the seed, though with optimisation on. The gain needs that script to use the project build. |
| 6 | `assert` | **Yes.** |
| 7 | `$test fn` | **Yes to one program per package, no to test selection yet.** All 60 of my tests ran in 0.21 s. It does need to survive a trap in one test. |
| 8 | Fakeable grants, generic TLS | **Yes**, as revised above. |
| 9 | Property tests and verdicts | **Yes, but in a library.** Your memo says Phase 8 removes the `$action` markers, so don't extend `grail sim`. |
| 10 | Naming audit, defaults page | **Yes**, with tested rows. |
| 11 | Prover decision | **Settled above**, if you agree. |
| 12 | Tier 2 list | **Yes, with changes.** Drop `Flags<E>` and the prebuilt library, and add `mem::take`. Move guide cards to Tier 1: `BitSet` went unused in three apps, and you proposed building it again. |

I agree with all the explicit rejects.

**Cheapest tests for what's left:**
1. **Witness replay:** give a replay-only prototype the solver's own facts for the 13 stale-fact attacks. I predict it accepts them; if it refuses them, I'm wrong.
2. **Refill rule:** add `mem::take` and convert the 311 calls. Reopen the rule only if most of the 98 refill cases still read badly.
3. **Test selection:** time the largest real package as one program. Add selection only if a full run takes more than two seconds.
4. **Struct-of-arrays:** allow the cross-struct `@for` in a scratch compiler and convert five of the 82 files. Keep it only if the code shrinks and checking doesn't slow down.