# Two ways to lose a caller obligation

Both discrepancies in `../semantics` reproduce. **The `Fn` bug needs no cache.
The local `@move` bug needs a stale body record**, not a stale imported interface.

From the repo root (Linux x86_64, Python 3 stdlib; source references at `2d7da2a1`):

```sh
GRAIL="$PWD/dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler" \
GRAIL_HOME="$PWD" GRAIL_JOBS=2 python3 research/experiments/foundations44/checker/run.py
```

Only `grail check --module-root . [--no-cache] probe.grl`, in a temporary directory
with a separate `GRAIL_CACHE_DIR` per history. No builds or program execution. This
**snapshot expects the bugs**. Exit zero means the acceptances, rejections with
specified diagnostics and replay counts reproduced, not that the checker is sound.

## Unsafe callable values

With `--no-cache`, use `unsafe fn marked(n:u64)->u64 { return n; }`. Safe
`main` calling `marked(1)` fails; putting it in `unsafe { ... }` checks. All of
these check in safe code, both with and without `unsafe` on the declaration:

- `f := marked; f(1);`
- `f:Fn(u64)->u64 = marked; f(1);` (but `->bool` fails with type mismatch)
- `apply(marked);` where `fn apply(f:Fn(u64)->u64)->u64 { return f(1); }`

The loss precedes conversion to `Fn`. Line numbers below are in `compiler/native.grl`:

1. `call` checks `Func.unsafe_fn` against `raw` and `unsafe_depth` (46950–46955).
   A bare identifier takes `function_value` instead (63506–63509, 47987–48029).
   It tests the **separate** `f.raw` flag, not `f.unsafe_fn`, and interns an ordinary
   kind-12 function with result, mode zero and parameters. Even the inferred local
   has lost the requirement.
2. `adopt_value` (54084–54097; also argument handling 47297–47306) invokes
   `function_as_closure` (48031–48059). It compares a kind-20 type built from that
   signature and the **expected** mode, wraps the pointer with `grail_fn_thunk`,
   and returns the expected type. `indirect_call` (48667–48687, 48713–48718)
   has the callable signature, not the original declaration's safety check.
3. Explicit `marked<u64>` for a generic identity goes through `call` first and
   fails outside a block (47022–47025). But `f:Fn(u64)->u64 = unsafe { marked<u64> };`
   followed by safe `f(1)` checks: `specialized_function_value` also creates a
   plain kind-12 type (47927–47956). Checking only at acquisition is insufficient.

**Proposed rule, not implemented:** until safety is part of callable types, refuse
unsafe function values, including specializations. Then preserve the obligation
through inference, type equality, bounds, storage and adapters. An explicit unsafe
callable (illustrative spelling below) requires authorization at invocation. A block
around a conversion must not confer permission on a future caller.

| Regression pair | Accept | Reject |
|---|---|---|
| Direct unsafe call | Inside `unsafe` | In safe code |
| Local, parameter or return of safe `Fn` | Safe function or checked safe wrapper | Unsafe function, even converted inside `unsafe` |
| Inferred pointer or `unsafe Fn` to unsafe target | Call in `unsafe` | Same call outside, including after generic specialization |
| Ordinary `Fn(u64)->u64` | Matching safe identity | Mismatched result |

## Incremental acceptance

Minimal `probe.grl`, with no imports or helper functions:

```grl
struct Token { id:u64 }
fn main() { t := Token { id:1 }; a := t; b := t; }
```

Check this, then prefix **only** `@move ` at the same path. The second read must
fail (`E0006`, `t` was moved): `copy_eligible_decl` excludes `is_move` (6684–6695).
The plain version checks. For the exact edited bytes:

| Edit to a checking seed | `--no-cache` | Empty cache | Warm, `GRAIL_FN_CACHE=0` | Warm, `=1` (applied/noted) |
|---|---|---|---|---|
| Add `@move` | reject | reject | reject | **accept 1/1** |
| Make local direct callee `unsafe` | reject | reject | reject | **accept 1/2** |
| Change `struct` to `error` | reject | reject | reject | **accept 1/1** |
| Remove field default, keep `Token { }` | reject | reject | reject | **accept 1/1** |

The runner repeats each warm success with `GRAIL_DEBUG=1` on the second check
in another history; the counts come from `dr_save` (27800–27808). Changing `id:1`
to `id:2` after the stale success restores rejection. So does adding an unrelated
struct alongside `@move` after the plain seed, leaving `main` untouched.

**Which key?** `compiler/cli.grl:4264–4268` separates function reuse from module
caching. Within the function layer there are two surfaces, computed together at
`compiler/native.grl:81672–81680`:

- `fn_surface_now` (25773–25798, 25809–25838) writes `drop`, names and field types,
  but not `is_move`, `is_error`, field visibility/defaults or a function's `unsafe_fn`.
  `dr_key_now` uses this coarse `c.fn_surface` with compiler, flags and input paths
  for `grail-declrec 3` (27691–27720). The prefix changes none of those inputs.
- `func` can return via `dr_fast` before parsing the signature (28080–28085).
  It matches context, column, text hash and ordinal, tolerating shifted offsets
  (27954–27993). In check mode it uses saved registrations with **empty facts**,
  applies the unit and skips the body (27995–28027). No fact-cache hit is needed.
  The unsafe callee itself is excluded from this shortcut, its safe caller is not.
- Ordinary `fn_key` lookup comes later (28643–28649, 25085–25109). Its dependency
  surface normally **does** hash `is_move`, `is_error`, visibility, defaults and
  `unsafe_fn` (25353–25362, 25390–25416, 25512–25534). That cannot rescue a prior
  early return. The fallback at 25247–25250 also uses the coarse surface.

**Controls.** Adding `impl Drop` after `main` or `@no_alloc` above an allocating
function rejects cold and warm. Both flags are in the coarse surface (25788,
25833); effect claims also reach replay (25018–25023). Privatizing an imported
field and adding imported `@move` both reject cold and warm. Local visibility is
absent from the coarse key, but privacy matters across modules here: interface
encoding includes the move bit and visibility (75741–75744, 75790); the loaded
interface digest contributes to both surfaces (25750–25754, 25939–25942).

**Separate interface failure.** Directly calling `policy::marked(1)` for a
`pub unsafe fn` in `policy.grl` rejects with `--no-cache`, yet checks with an
**empty** cache even with function reuse disabled. `--no-cache` checks the whole
program (`compiler/cli.grl:7995`); the modular path loses this flag in transit.
`iface_enc_fn` omits it (75813–75865), and `iface_rec_fn` sets `unsafe_fn: 0`
(77733–77734). Serialize and restore the bit and version the interface too.

## Proposed cache rule and falsifiers

Require **cached check result == cold check result** for the same final sources,
compiler and semantic options, independent of history. Immediately invalidate old
records and include the missing fields in the coarse key. Prefer one canonical
encoding of all checker-visible declaration data for both hashes, or require a
fresh dependency-key match before replay. If dependencies cannot be represented,
recheck rather than assume equality. Changing the fine key alone misses this path.

For regression testing, compare normalized diagnostics (severity, code, message,
source span) and exit status at every revision against `--no-cache`, fresh modular,
and warm modular checks with function reuse off/on. Keep paths fixed, vary one
attribute at a time, then undo it; include local, exported and transitively used
types, unchanged callers and body-edit controls. Turn the bold acceptances into
required rejections after repair. An empty-cache discrepancy implicates more than
history; stale local acceptance without a body-record hit would require another
explanation. A direct safe call accepted uncached locally would undermine the
call-form contrast. These are release-specific witnesses, not an exhaustive key
audit, a compiler patch, or evidence about emitted code or runtime behavior.
