# Does a private edit break a downstream `@no_alloc` proof?

**Yes, without changing the export (C01–C04).** In this snapshot an unannotated generic
wrapper is usable by a claiming client. Changing only its private callee or its guard's
`Drop` can make the *same* client fail. A declaration on the wrapper enforces an obligation
(C08), but does not reliably move the diagnostic to the producer (C07, C11).

## Reproduce

From the Grail root, initial design audit `1538d1266`, Linux x86-64:

```sh
GRAIL_COMPILER="$PWD/.work/native/4d8ec64bc1449ad21d59aea7/grail" GRAIL_HOME="$PWD" \
  python3 research/experiments/audit45/contracts.py
```

The [runner](contracts.py) creates two [packages](../../../docs/packages.md#exports) under
one temporary root per project, locks a relative path dependency with `update --offline`,
and isolates build caches and package stores. Only `provider::wrap` is exported. It creates
an always-present `Guard`, calls private `work()` and returns its argument. The client's
`downstream()` calls `wrap(7)` (`T = u64`). The allocating edit inserts `mut v := u64[];
v.push(1);` in one body. No package downloads or execution of built programs.

## Results by [test ID](contracts.py#L27-L40)

C = client source, P = provider source, I = imported `provider.iface:provider::wrap`.
Claims are `@no_alloc` on `downstream` (C) and/or `wrap` (P). A site in a result column
means rejection; `CP` means two errors. The cached column covers **both** `check --cache`
and `build --cache`, each in a fresh project and a separate persistent one primed at C01.
The explicit column covers `check --interface DIR`, `check --interface DIR --verify` and
`build --interface DIR` with a new directory per row. Edits are relative to C01, not cumulative.

| ID | Change | Claims | Cached | Explicit | Dump bits |
| --- | --- | --- | --- | --- | --- |
| C01 | Quiet generic | C | ok | ok | `000` |
| C02 | Allocate in `work` | C | C | C | `010` |
| C03 | Exact revert of C02 | C | ok | ok | `000` |
| C04 | Allocate only in `Guard.drop` | C | C | C | `001` |
| C05 | Benign `return;` in `work` | C | ok | ok | `000` |
| C06 | Quiet, wrapper also promises | CP | ok | ok | `100` |
| C07 | C06 + allocating `work` | CP | C | C | `110` |
| C08 | C07 without client claim | P | I | P | `110` |
| C09 | C02 without claims | — | ok | ok | `010` |
| C10 | C04 without claims | — | ok | ok | `001` |
| C11 | C07 with non-generic `wrap(u64) -> u64` | CP | P | CP | `1-0` |

- **Inference versus promise (C01–C05, C09–C10).** `iface dump` on the provider shows
  the declared allocation bit of `wrap` (`effects`), then separate inferred allocation bits
  for `work` and `drop` (`facts`), shown together above. The generic body is present; `work`
  is private but summarized. C11 has no `work` row (`-`, not zero). This distinguishes
  [summaries](../../../docs/design/effects.md#summaries) and [drop glue](../../../docs/design/effects.md#drop-glue)
  from a declared promise. In particular, the [interface notes](../../../docs/design/effects.md#interface-files)
  about an absent row for unclaimed functions don't describe this format (24): C01 has an
  explicit zero `effects` row and is accepted.
- **Blame (C06–C11).** C08 still fails without any client promise; C09 succeeds. This tests
  the [instantiated obligation](../../../docs/design/effects.md#per-specialisation-records),
  not a standalone proof for all `T`. With both promises C07 reports *only* the client;
  changing just the wrapper to a concrete function in C11 changes attribution by build path.
  A diagnostic site is not evidence that another claim was ignored.
- **Freshness (C01–C07).** No clean/warm disagreement observed. Reusing C01's saved directory
  with `check --interface … --verify` and `build --interface …` fails for C02 and C04–C07,
  with both old and current provider source digests, even for C05. C03 accepts it again.
  This catches source changes, not just changed guarantees. Even rejected checks left
  inspectable interfaces here; reading those again still rejected. File existence is not
  proof of success, and this [interface path](../../../compiler/cli.grl#L1856-L1872) still
  has the sources. No source-free distribution or arbitrary cache histories tested.

Exit zero means the snapshot matched, not that these blame choices are desirable. The runner
checks process status, terminal JSON outcome and error sites (these effect errors have no
specific code), not diagnostic prose. The controls help isolate the cause; sites alone do not
uniquely identify an effect error. Warm means reuse of directories, not measured cache hits.
