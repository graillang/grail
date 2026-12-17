# Grail design audit: decisions and first changes

Start with the [first wave](../audit45/README.md), its [decision record](../audit45/decisions.md)
and the [replay commands](../audit45/README.md#reproduce). The baseline is deliberately
historical: a corrected behavior should change an observation. Do not silently change the
expected result to match new code. The handoff is `034188c98`, with the same language as
`1538d1266` on Linux x86-64. No application source is a dependency of the core replay.

## Work order

1. Fix text splitting and pool result transport independently. Test the properties callers
   rely on, not just the reproducing inputs. Don't expand pool result obligations in this step.
2. Compare callback cleanup policies on the same cases, including ownership transfer and
   failure to acquire. Measure migration before committing to an effect-system redesign.
3. Test simpler library contracts and idioms against both useful code and necessary errors.
   A reduction in syntax does not justify hiding allocation, failure, or lifetime requirements.
4. Run the deeper concept, effects, allocation and everyday-code studies. Challenge their
   conclusions with counterexamples. A language change needs evidence that a smaller
   library, diagnostic or documentation change cannot meet the goal.
5. Separate shipped changes, disposable experiments and open decisions. Replay both profiles,
   account for every delta and preserve the unresolved tests for qualification.
