# What Grail should take from Blood (Opus, Round 1)

Compared: Blood `ff5993d` and Grail `b8fbe2559`.

## Recommendation in brief

Grail should copy how Blood decides what to trust, and leave Blood's language alone. Two Blood rules would fix holes I reproduced in Grail today:

1. **Reuse a test result only if the compiler proves the test can't see outside state.** `grail test --reuse` reported passes for three tests that can fail when actually run.
2. **Don't let a dependency run C code until the root project approves it.** A Grail dependency ran a shell command even though the root forbade both unsafe code and ambient host access.

After those, the most useful work is running many small tests as one program, and letting tests fake the file system, clock and network. Grail should reject Blood's `needs`/`provide` effect system, its per-function build store and its body-inferred borrow rules.

**How to read the evidence.** *Ran* means I executed it. *Read* means source or docs only. *Hypothesis* means untested. Timings come from one i9-14900HX, using optimised builds of both compilers on small synthetic projects, best of three unless noted.

## 1. Observations

### Where Blood is better

**Test reuse is sound in Blood and unsound in Grail (ran).** Grail reported each of these as a reused pass when running it could fail:

- a test that checks a file through a C call
- a test that reaches the host through a function pointer in a struct
- a race between two tasks, which failed 11 of 40 direct runs, while `--reuse` repeated its first pass 11 times in a row

The cause is `test_closed` (`compiler/cli.grl:11125`). It rejects a fixed list of module names, then scans the text of an advisory report and skips lines marked `unknown`. `docs/authority.md:157` says not to use that report to skip tests. `grail edit` also passes `--reuse` (`cli.grl:13743`), so its receipts inherit the problem (read).

Blood re-ran its C, file and race tests every time and cached only the pure one. It decides from facts the compiler computes, "never from a name list" (`compiler/query/close/test_schema.blood:10`).

**Small tests cost far less in Blood (ran).** Grail compiles and links one program per test file.

| 60 tiny tests | Grail | Blood |
|---|---|---|
| Run them all | 1.92 s with 8 jobs, 1.31 s with 32 | 0.18 s |
| Nothing changed, reuse on | 1.71 s | 0.03 s |
| One function body edited, reuse on | 5.56 s, none reused (one run) | 0.18 s, 59 reused |
| The same 60 checks in one Grail program | 0.21 s | n/a |

The last row matters: most of the gap comes from one program per test, not from missing caching.

**Fetched dependencies start with no authority (ran).** I wrote a dependency that quietly runs a shell command or writes a file.

- Blood refused all four versions: declared C code, hidden C code, file access hidden inside the dependency, and honest file access nobody had approved. `blood pkg add` printed the exact approval to paste.
- Grail's `ambient_host = "forbid"` refused the plain version. A dependency that labels its C function `$no_host` got through, even with `unsafe = "forbid"` and `--forbid-ambient-host`. Grail documents this trust (`docs/authority.md:177`, `docs/packages.md:91`), but `grail update`, `grail tree` and `grail.lock` showed no sign of it.

**Outside services can be faked in tests.** Blood can swap in an in-memory file system, clock, network or random source (read: `std/sim/`, `std/test/`). Grail's typed grants can't be constructed in a test, and they call the operating system directly (ran; `lib/authority.grl:37`, `:111`). Its `tls`, `dns`, `socket`, `process` and `fs` modules don't accept grants at all. So a program that forbids ambient access can't use TLS, even when it holds a network grant (ran).

**Failures say more.** Blood's `assert a == b` prints `"one" != "two"`; Grail prints `assertion failed` and the location (ran). Blood can also shrink any generated test input and replay it from a token (read: `std/tape.blood:3`). Grail's `property` reports a seed and doesn't shrink (`lib/property.grl:34`).

**Ownership is checked twice (read).** Blood checks ownership in the source, then again on its intermediate code, and only code that passed can reach LLVM (`compiler/emit/direct/bucket.blood:157`). Test names tie verifier rules to specific compiler functions (`compiler/own/plan_verify_gate_tests.blood:961`, `:981`), which suggests the second check caught real compiler bugs. Grail's matching stage checks structure, not ownership (`compiler/mir.grl:2514`).

**Names and learning material are managed (read).** Blood has one naming table, partly enforced by lint rules (`docs/lexicon.md`), and size-capped guide cards built into the binary (`docs/guide/topics.tsv`). Grail's agent guide starts by pointing to about 130 KB of documents (`docs/agents.md:7`).

### Where Grail is stronger

- **Static guarantees (read).** `$no_alloc`, `$no_panic` and similar promises are proved for every path and published in interfaces. Blood's nearest feature, `@budget`, checks only the paths that run (`docs/blood-defaults.md:95`). Blood's contracts are runtime checks, "not proofs" (`.github/SECURITY.md:31`). Grail proves contracts where it can, and `$strict` makes an unproved one a compile error.
- **Proof checking (read).** Grail re-checks every removed safety check with a separate validator (`docs/design/check-removal.md:3`). Blood has an independent checker for its proofs, but the production path leaves it off (`compiler/prove/domain/walk.blood:805`).
- **No silent narrowing (ran).** Converting 300 to `u8` gives 44 in Blood and traps in Grail.
- **Argument order (ran).** In `f(p, g(mut p))`, Blood lets `f` see `p` after `g` changed it, which it lists as a known issue (`releases/v0.0.19.md:33`). Grail refuses the program.
- **Stable signatures (ran).** Blood infers borrows from function bodies, so editing only a helper's body broke its caller. Blood documents this (`docs/features/ownership-spec.md:9`). For a published package, a patch release could break users with no signature change.
- **Reproducible builds (read).** Blood's releases aren't byte-for-byte reproducible (`releases/v0.0.19.md:14`). Grail tests for that (`docs/stability.md:316`).

### Where they tie

**Basic ownership checking (ran).** I tried 22 small cases in Blood and 19 equivalents in Grail, nearly all unsafe. Blood refused 20, and the two it accepted ran clean under its sanitizers. Grail refused 18 and accepted the one safe case. Blood warns that its checker still accepts some unsafe programs (`.github/SECURITY.md:28`); my sample didn't find one.

**Type-checking speed (ran).**

| 88,000-line project | Grail: first check / after an edit | Blood: first check / after an edit |
|---|---|---|
| One module | 1.10 s / 0.64 s | 1.11 s / 0.53 s |
| 20 modules | 0.28 s / 0.04 s | 0.94 s / 0.07 s |

Blood's design pays off at extreme size. Its own 3.77M-line tree re-checked in 0.08 s after a one-function edit, using a 4.1 GB store.

### Grail problems the comparison exposed

- **Slow self-check (ran).** `grail check` on Grail's own compiler takes 14.2 s every time, even with nothing changed. Two import cycles force whole-program checking: `native` with `cli`, and the three assembler modules. I broke both in a scratch copy. An unchanged check then took 0.04 s, and an edit inside the 107,000-line `native.grl` took 0.43 s. The copy type-checks, but I didn't build or test it.
- **Conflicting docs (read).** `docs/packages.md:28` says the default trap policy is `contain`; `docs/reference.md:1243` says `abort`.

## 2. Directions and recommendation

**A. Take Blood's trust rules and test tooling, and keep Grail's language.** Grail already computes most of the facts these need. The cost is several separate changes instead of one unified mechanism.

**B. Take Blood's effect system.** Functions would declare the services they use, and tests would supply fakes. One rule would cover fakes, caching and dependency limits. The cost is a second way to say what Grail's grants already say, plus longer signatures. By my count, 21% of non-test functions in Blood's apps carry a `needs` row, and the longest lists 18 services (`apps/bterm/main.blood:6166`).

**C. Take Blood's scale architecture.** That means the per-function store, the second ownership check and a large in-repo library. It pays off at millions of lines. At Grail's size, the problem I measured was two import cycles.

**I recommend A.** Grail's own decision record already argues against adding `needs` just for test fakes, and says effects describe operations while authority must describe what a program still holds (`docs/design/decisions-b2-b6.md:117`, `:145`). The same record says there is no place to state "this component may not spawn processes" (`:134`). Direction A fills that gap without a new effect system.

| Rank | Verdict | Change |
|---|---|---|
| 1 | Adopt | Reuse a test only on compiler-proved facts. Unknown calls, C calls, tasks, atomics and statics all mean "run it". Until that exists, turn `--reuse` off, including in `grail edit`. |
| 2 | Adopt | Refuse C declarations and `unsafe` in fetched packages until the root manifest allows them. `grail add` prints the line to paste. |
| 3 | Adopt | Make `assert` print both sides of a comparison. |
| 4 | Adapt | Build the already-approved `$test fn` as one program per package, and select tests by the functions they reach. Add result caching later, only if real suites need it. |
| 5 | Adapt | Make grants fakeable: in-memory directory, fixed clock, seeded random, captured console. Add versions of `tls`, `dns`, `socket` and `process` that take grants. |
| 6 | Adapt | Split the single `host` fact (`compiler/native.grl:19750`) into files, network, process, environment, clock, random, console and C. Record each dependency's set in `grail.lock`, and require approval when an update widens it. |
| 7 | Adapt | Let only the defining module open a `$linear` enum. Today outside code can match one and discard its obligation (ran). Private struct fields are already protected. |
| 8 | Adapt | Shrink and replay any generated property-test value. Give `grail sim` an exhaustive mode, and report proved, bounded, sampled, violated and unknown as different results (`pkg/verify/README.md:29`). |
| 9 | Adapt | Write a one-page naming table and apply it before the 1.0 freeze. Today `try_recv` never waits but `try_join` does, `get` returns an option on slices but traps in `bump`, and `find_byte` returns the length when it finds nothing. |
| 10 | Adapt | Add short guide cards, with compiled examples, behind `grail guide`. |
| 11 | Inspire | Add a second ownership check on Grail's intermediate code, once that is the only route to machine code. |
| 12 | Inspire | Offer `race`, `first_ok` and `all` as library functions over `task_scope`. |

That ranks 4 to 6 fit Grail's existing design is a hypothesis; I didn't prototype them.

**Reject:**

- **`needs`, `service`, `layer` and `provide`** as language features, for the reasons above.
- **Borrow rules inferred from bodies**, at least across packages.
- **The per-function store.** Break the two import cycles instead.
- **Runtime-only contracts and budgets, silent narrowing, unseeded default maps, lookups that clone, and closures that can't be stored.** Grail's current choice is better on each.
- **User-written derive macros and import-free global names.**
- **Cryptography, TLS and UI libraries in the main repository.** Blood says its own cryptography and TLS are unaudited.

## 3. Costs, failure modes and tests that could prove me wrong

| Item | Cost and likely failure | I'm wrong if |
|---|---|---|
| 1. Sound reuse | Fewer tests qualify at first, so the flag may look useless. | The three cases above, plus versions using `dyn`, statics and atomics, can't all be forced to re-run without also re-running nearly every pure test. |
| 2. C approval | People may approve everything without reading. | Most real packages need the approval, so it tells users nothing. |
| 4. One program per package | One trap can end the whole run, so tests need isolation or a restart after a failure. | On Grail's real suites, batching saves less than a third of the time. |
| 5. Fakeable grants | Every grant gains a second backend, and fakes can drift from real behaviour. | After porting ten file, clock or network tests from `borg/tests`, more than three still need the real system. |
| 6. Host classes | Coarse classes can lose their meaning. Blood's own gateway example gives `http` six of ten capabilities, including process access (`examples/llm-gateway/package.blood:8`). | Typical packages need most classes. Then keep only the C and process gates and the lock-file record. |
| 7. Linear enums | Some code may match them from outside on purpose. | The corpus and standard library contain many legitimate outside matches. |
| 9. Naming | Renames cause churn just before a freeze. | Agents make as many first-try API mistakes after the change as before. |
| 11. Second ownership check | It's large: Blood's version is about 10,800 lines. | Replaying Grail's past ownership bugs shows it would have caught several. Then it should rank higher. |

## 4. The strongest case against me

**Blood's pieces may work because they're one piece.** A `needs` row gives Blood fakes, safe caching and dependency limits from one rule that users learn once. I'm proposing four: grants, host classes, manifest approvals and test rules. Grail's grants also have little uptake, since no standard-library module outside `authority` accepts one. On this view, Grail should accept the longer signatures and get one coherent model.

I still prefer A because Blood's caching and limits don't rest on the written rows alone. They read computed facts, `deterministic` and `host_reach` (`compiler/ir/facts.blood:126`, `:144`), and Grail already computes facts of the same kind.

**What would change my mind.** Port one real program, such as the Borg daemon in `borg/src`, to fakeable grants. If grants have to pass through more than about 21% of its functions, the share that carries `needs` in Blood's apps, then rows are the cheaper design and I'd switch to B. I'd reconsider the store if a cycle-free Grail project of a million lines took more than a second to re-check after an edit.

**A second rival view** is that all this is a distraction, and Grail should first finish its 69 failing feature combinations (`docs/composition-tables.md:9`; 1,615 of 1,684 pass). I'd accept that for ranks 3 to 12. Ranks 1 and 2 are safety holes and shouldn't wait.

## 5. Disclosure

- **Visible on entry:** general tool instructions, the user's personal Borg guidance, and the task message, which named `neon-proposal.md`. I had no earlier notes or memory about either project. I haven't opened that file or consulted anyone.
- **Seen along the way:** I opened Grail's committed `NEXT_STEPS.md`, an unrelated porting note, and didn't use it. Searches also showed lines from two planning documents saying `$test fn` is approved (`docs/design/surface-audit.md:64`), which is why rank 4 says so. It isn't implemented at this commit (ran).
- **Extra input:** midway, the user allowed downloads. I fetched Blood's v0.0.19 release, matched its SHA-256 to the repo, and built `ff5993d` with it. Behaviour results were run on `ff5993d`; Blood timings use v0.0.19.
- **Side effects:** neither repository changed. My experiments briefly filled the shared `/tmp` quota, and I deleted my large files. Compilers and probe sources remain in `/tmp/opus-*` and `/var/tmp/opus-grail-release` for Round 2.
- **Limits:** one machine, tiny synthetic tests and small samples. My count of `needs` rows uses a text pattern, so it's approximate. In the dependency test, Grail used a local path and Blood used Git, because Blood trusts local workspace packages by default. Grail reads each dependency's own policy whatever its source (`compiler/pkg.grl:6036`).
