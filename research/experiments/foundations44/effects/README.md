# Callback effects without mandatory specialization

**Decision:** publish checked upper bounds for invocation (`E`) and owned cleanup (`D`),
infer locally, and let wrappers name the parameters they actually use. Keep static
specialization optional. Keep unbounded calls conservative. This is a proposed type
rule, not Grail syntax or a request to trust annotations.

From the repo root (Linux x86_64, baseline `2d7da2a1`, Python 3 stdlib only):

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/effects/run.py
```

Sample (0.6.0; compile only, no generated program runs):

```text
Grail: direct quiet / unused loud accepted; erased quiet refused for alloc, panic, block; apply<u64> still indirect
Grail: mixed static accepted; loud, blanket claim and allocating Drop refused; index passes no_alloc, needs proof for no_panic
Emitted wrappers (erased/static): n=1: 1/1; n=8: 1/8
Model: 65536 ordered substitutions match context oracle; safe contexts lost to erasure: 61, charging unused: 91
```

**What changes.** `check --no-cache` follows the quiet static method even alongside
an allocating instance. Claiming `@no_alloc` on the whole template instead rejects
that instance. Specializing the *data* type alone leaves the callback indirect.
A checked summary could retain the one `fn` wrapper without needing distinct nominal
receivers, method adapters and per-target bodies **just for proof**. It still needs
interface facts, validation on assignment and rechecking on changed bounds. It does
not eliminate indirect dispatch, layout specialization, or potential inlining benefits.
The counts are raw assembly wrapper definitions for the same XOR targets, not linked
bytes, speed, build cost or measurements of a bounds implementation.

**Model.** Each of E, D and caller budget ranges over all eight subsets of
{allocate, panic, block}. An owned `apply` costs E ∪ D; `discard` only D. A remaining
index check adds panic; an unknown helper or missing bound gives top when used.
The checker compares these summaries with possible events for all 512 contexts per
body. Erasing invocation rejects 61 of 125 safe `apply` contexts; charging even unused
arguments rejects 91 of 216 safe `discard` contexts. These are combinatorial counts,
not usage rates. Four bodies × 64 pairs of input caps give 256 contracts. A replacement
must accept at least the old inputs and promise no more effects **at each input**;
the oracle tests inclusion of accepted contexts. Worst-case union alone would let
`apply` replace `discard` even for an allocating callback with quiet cleanup.

**Falsifiers and limits.** Revisit if erasure preserves those proofs without new
contracts, or static dispatch shares wrappers without losing precision. Any accepted
replacement breaking an old budget refutes the rule in this model. Diagnostic or
symbol spelling changes can also fail the probes. No closure ABI, escape analysis,
termination, suspension (`no_block` is not `no_suspend`) or compiler soundness proof.
See `docs/design/effects.md`, S3 in `docs/design/first-principles-architecture.md`
and `research/experiments/quint03` for the alternatives and precedent.
