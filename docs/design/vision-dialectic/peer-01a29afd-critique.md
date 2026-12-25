# Peer critique (01a29afd): nix or do properly, plus handoff

Probes ran on main 5fabe5650, compiler 9eebb54c. [M] = I ran it, [R] = read in the memos or repo, [J] = judgement.

## 0. New bug, fix before any architecture work [M]
Dev builds: the bounds trap reads the length through a clobbered register, after a correct check.

    fn f(b: &[u8], i: u64) -> u8 { b[i] }
    fn main() { x := f(b"ab", 9); println(f"{x}"); }

Exit 139, SIGSEGV in rt_trap (runtime.grl:215, `raw_load(a + 8)`, a = 1), instead of 134 and a message. The bad element is never
read. The backtrace shows the trap called from `main`, where `f` was inlined, so my guess is the inlined slow path uses an argument
register that has been reused. With a `[2]u8` array it prints "out of bounds for length 0"; the length is 2. `--release` is right.
Compiler 4cf85f05 (trial 9) crashes too. My stale-fact battery missed it because it used u64 elements.
Lesson: trap tests must assert the printed length, for every element type, with the function inlined and not inlined.

## 1. Verdicts

| Feature | Verdict |
|---|---|
| `$strict` | **Keep the word, replace the meaning** |
| `&mut` cursor descent | **Lift it; it does not need Polonius** |
| Conditional-return borrow | Already accepted in the one form I tried |
| `distinct` with a predicate | Do it after the MIR prover; plain `distinct` now |
| Pure boolean summaries | Do it, as a form of `ensures` |
| `ensures`, MIR prover, checker | Do it, with the gates in section 2 |
| Retire the `llvm.grl` lifter | Yes, last of the MIR steps |
| Inline slices, `Vec`, `string` | Slices yes; `Vec`/`string` keep the 1.3x gate |
| Enum niches | Yes, after layout has one owner |
| WASM/WASI | Yes, once one real program needs it |
| GPU `@shader` | Trap now; generate shared layouts instead |
| `using`/`with` | Trap |
| `$derive(SoA)` | Later; library first |

**`$strict`: both memos are wrong about it.** Opus says `$no_panic` plus `requires` covers it. It does not: a `$no_panic` function that
pushes to a vector is refused because allocation can abort [M]. So Neon's parser example is real. But today's `$strict` does not serve it
either: it accepts an unproved `b[i]`, `a + b`, `b / i` and `i.u8()`, which then trap at run time [M]. It only covers refinement
obligations. Make it mean: every index, overflow, divide, cast and `requires` obligation written in this body is proved; allocation
failure is allowed and listed as an assumption. No app uses it [R], so the change is free. If you won't do that, delete it: a word that
sounds like proof and lets `b[i]` trap is worse than nothing.

**Cursor descent.** This is not the Polonius case. Rust's ordinary NLL accepts `n = &mut n.kids[0]`: assigning `n` kills loans whose path goes
through the old `*n`. That needs loan liveness and kill-on-assign, not a new solver. Polonius is for borrows returned on
one path only. My one probe of that (`if Some(r) := self.find(k) { return r; } self.v.push(k);`) already checks [M]. Attack that
acceptance; I have not. Do NOT get there by adding another exemption to `lv_backedge_ok`: by my reading it has no write scan of its own.
Build it on MIR places in shadow mode, and gate it on the attacks below.

**Units and handles.** The 86 unit/rate commits need distinct *types*, which `distinct EntityId = u32;` already gives. No predicate helps there.
First ask why the apps don't use it. Predicates earn their place for `delay_n_pos[n]`, but every write path must
establish them: raw construction, zero-fill, decode, FFI, `&mut` to the inner value, generic code. Restrict to private construction,
immutable constant bounds, and no `&mut` to the representation. `Idx<@N>` is the good case; an index tied to a growable vector is not,
since shrinking breaks it.

**Boolean summaries.** Write them as `ensures result == (...)` on `pub` functions; infer only for private ones. Never infer across `.iface`.

**GPU.** The effect subset matching a kernel does not give you address spaces, barriers, derivatives, bindings or a debugger. The measured pain is
layout and sync (25 Abundance commits [R]). Generate GLSL/WGSL struct declarations from Grail types and check offsets. That is small and useful
even if `@shader` never ships.

**`using`/`with`.** Hidden parameters undercut the one thing `authority::*` sells: you can see what a function may touch. Try one `Caps`
struct in Borg first. Fund SimNet/SimFs instead; ordering and stalls are far commoner than traps in Opus's count [R].

## 2. Moving the prover to MIR: traps and the suite I would demand
1. **A dropped obligation.** If lowering forgets a check, the checker sees nothing wrong. Count obligations from the source independently;
   every site id must reach MIR as proved or checked. This is the biggest trap.
2. **Memory versions.** Calls, `&mut` in structs, closures, defers, suspension points, atomics.
3. **Contracts.** A caller may rely on `ensures` only if it was proved or checked in that build; `--contracts=off` must drop it. Contract text must be
   in the cache key. Recursion may not assume its own `ensures` to remove a check before returning. Old versus mutated parameters.
4. **`requires` with unknown callers.** Function values, interface dispatch, `extern` callbacks.
5. **Arithmetic.** Narrow and signed casts; wrapping versus checked; a fact from a check holds only where the check dominates.
6. **Loops.** Base and step both checked, on every backedge including `continue`.
7. **Later passes.** Loads moved above their guard; `nuw`/`noalias`/`!range` derived from the same wrong fact the checker accepted.

Suite before `validate.grl` goes:
- All current attacks and forged certificates, plus my 56 stale-fact and 31 backedge programs, over u8/u32/u64/records, inlined and not.
- Mutated *lowering*, not only a mutated solver: drop a check, swap operands, wrong width, stale memory version, missing backedge.
  All must be caught, including a held-out set written by someone who has not seen the checker.
- Native against LLVM against a MIR interpreter, comparing the trap kind, site and message.
- One full release in shadow; every site where old and new disagree explained.

**Fix the scoring in both memos.** Neon's "4/5 unseen" is too small a draw: 4/5 is consistent with a true rate of about 28% to 99%. Opus's 15/26 is
on a sample whose failures shaped the design, so it is a development set. Only a new draw after the freeze counts: at least 26 functions,
no filter for simple signatures, with the pass mark set beforehand. My rerun of one listed failure shape
(`s.len() < 2 || s[0] != v`) passes `$no_panic` here [M], so recheck that table on current main.

## 3. What both missed
1. **The front end is a root cause too.** Opus notes there is no expression tree, but neither memo ties that to diagnostics. Trials 11-12 had an error on
   the next statement, a missing result on the next function, a trap on the `match` line and a caret after the call. Those were
   patched one by one. A syntax tree with spans should come before, or with, the MIR; otherwise MIR inherits bad locations.
2. **Docs rot in prose.** `sleep_ms`, the `lib` link rule, the E0008 sample, and NaN advice naming functions that don't exist. Compile `explain`
   samples and check every backticked API name against the library.
3. **No growth guard on compile time.** `[0; 200000]` took minutes. 835e33498 fixes it: 6 s and 0.2 s on my cases [M]. Add a test that doubles N for arrays,
   match arms, fields, literals and nesting, and fails on superlinear time or `.ll` size.
4. **Cancelling one task.** A waiting `accept` cannot be woken without cancelling in-flight handlers (trials 1 and 10). Every server meets this.
   Child-scope cancellation or closing a listener from another task is worth more than several Wave 5 items.
5. **Gate 5 changed testers midway.** Trials 1-10 ran Opus 5.5 low, 11 Opus 5.6 xhigh, 12 Opus 5.6 high. Fix the setting, and add tasks: four
   known tasks now measure fixes to themselves.

## 4. Order I would defend
Trap bug (0). 4-byte alias tag, with alias attacks. Syntax tree and spans, then MIR slices and obligations in shadow. Prover and checker, with the
new `$strict`. Cursor borrows on the same MIR. Slices by value, niches, lifter removal. In parallel: SimNet/SimFs, task cancellation, `$no_block` roots, compiler
arenas. Neon's five waves put too much behind one spine; those parallel items need none of it.
**What would change my mind:** the new solver fails its fresh draw, or app profiles after the alias tag show little left to gain.

## 5. Handoff
- **Branch:** `help/phase9-review` at 6be433cf3; `git cherry` shows it fully on main. No unmerged commits. Worktree `/tmp/grail-review` is detached at 5fabe5650.
- **On main:** trial reports t1-t12 in `docs/design/`, tasks in `tests/design-completion/newcomer-p5/`, `tools/grade-newcomer-p5.mjs`, 20 `backedge-attack-*`
  cases, `test-composition`, `test-prover-attacks`, `test-phase7-prover`, `test-phase7-round2-attacks`, `fuzz-differential` (.mjs), `z3-prover-oracle.py`.
- **Not in the repo:** my attack sources and trial 11-12 programs, copied to `/home/shulgin/.cache/grail-review-handoff/` (survives a reboot). The stale-fact, array,
  vector, contracts-off and stack attacks should become must-refuse and must-trap cases. `/tmp/newcomer-p8-t1..t10` exist only in /tmp.
- **Tester setup:** copy `book/` and `docs/` without `docs/design` to `{T}/reading`; wrapper at `{T}/bin/grail`; four new agents, one per task;
  for `clib_cli`, copy the header, build `libmini_crc.a`, delete the `.c`. Testers may read only those docs. Then run the grader on each.

**Still open**
1. Two clean Gate 5 trials in a row. None of 12 is clean. Trial 13 is held until the language settles.
2. Trap-length bug above.
3. Full native and LLVM suites on current main (yours); I ran none on 5fabe5650.
4. Stack limits at the default `vm.max_map_count` of 65,530; this host has 1,048,576.
5. Random unseen functions: Round 2 scored 1/5 and allowed no retry. Needs a new, pre-registered draw after the rework.
6. By-value frame growth at Mothership `flow.grl:287`: I never saw a fix confirmed, so check it.
7. riscv64 leg of the three-target gate: I never saw its result.
8. Review of the cursor-borrow change when it exists. Whoever writes it should not be its only attacker.
