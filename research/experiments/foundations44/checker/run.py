"""Pin the Grail 0.6.0 checker discrepancies, including its body replay counts."""

import os
from pathlib import Path
import subprocess
import tempfile


UNSAFE = "unsafe function called outside an `unsafe` block"
MOVED = "`t` was moved"
IDENTITY = "fn marked(n:u64)->u64 { return n; }\n"
DIRECT = "fn main() { marked(1); }"
PLAIN = "struct Token { id:u64 }\nfn main() { t := Token { id:1 }; a := t; b := t; }"
MOVE = "@move " + PLAIN


def check(source, reject=None, *, cache=None, fn=True, noted=None, policy=None):
    """No cache name means whole-program --no-cache. Reuse only a named history."""
    Path("probe.grl").write_text(source + "\n", encoding="utf-8")
    if policy is not None:
        Path("policy.grl").write_text(policy + "\n", encoding="utf-8")
    args = [os.environ["GRAIL"], "check", "--module-root", "."]
    if cache is None:
        args.append("--no-cache")
    env = dict(os.environ, GRAIL_CACHE_DIR=str(Path.cwd() / (cache or "disabled")),
               GRAIL_FN_CACHE="1" if fn else "0", GRAIL_DEBUG="1" if noted else "")
    p = subprocess.run(args + ["probe.grl"], env=env, capture_output=True, text=True, timeout=45)
    log = p.stdout + p.stderr
    expected = "ok\n"
    if noted:
        expected = f"grail: body record: 1 bodies applied from it, {noted} noted\n" + expected
    if reject is None:
        ok = p.returncode == 0 and p.stdout == expected and "error" not in p.stderr.lower()
    else:
        ok = p.returncode == 1 and "error" in log and reject in log
    if not ok or "warning" in log.lower():
        raise SystemExit(f"{cache or '--no-cache'}: {policy or ''}\n{source}\n"
                         f"expected {reject or expected!r}, got {p.returncode}:\n{log}")


def callable_checks():
    marked = "unsafe " + IDENTITY
    local = "fn main() { f:Fn(u64)->u64 = marked; f(1); }"
    passed = "fn apply(f:Fn(u64)->u64)->u64 { return f(1); } fn main() { apply(marked); }"
    check(IDENTITY + DIRECT)
    check(marked + DIRECT, UNSAFE)
    check(marked + "fn main() { unsafe { marked(1); } }")
    for use in (local, passed, "fn main() { f := marked; f(1); }"):
        check(IDENTITY + use)
        check(marked + use)
    check(marked + local.replace("->u64", "->bool"), "type mismatch")
    generic = "unsafe fn marked<T>(n:T)->T { return n; }\n"
    check(generic + local.replace("= marked", "= marked<u64>"), UNSAFE)
    check(generic + local.replace("= marked", "= unsafe { marked<u64> }"))
    print("unsafe identity: direct rejected; block, inferred, Fn local and Fn argument accepted")


def stale(name, before, after, diagnostic, bodies=1):
    # Compare identical final bytes; pin the surprising success to a body-record hit.
    check(after, diagnostic)
    check(after, diagnostic, cache=name + "-empty")
    check(before, cache=name + "-off", fn=False)
    check(after, diagnostic, cache=name + "-off", fn=False)
    check(before, cache=name)
    check(after, cache=name)
    check(before, cache=name + "-trace")
    check(after, cache=name + "-trace", noted=bodies)


def edits():
    stale("move", PLAIN, MOVE, MOVED)
    check(MOVE.replace("id:1", "id:2"), MOVED, cache="move")
    check(PLAIN, cache="surface")
    check(MOVE + "\nstruct Extra { n:u64 }", MOVED, cache="surface")
    print("@move: rejected uncached, empty and fn-off; warm accepted (1/1 replayed); body edit rejected")

    stale("unsafe", IDENTITY + DIRECT, "unsafe " + IDENTITY + DIRECT, UNSAFE, bodies=2)
    stale("error", PLAIN, PLAIN.replace("struct", "error"), MOVED)
    required = PLAIN.replace("id:1", "")
    stale("default", required.replace("id:u64", "id:u64=0"), required, "record construction omits fields")
    print("also stale: local callee becomes unsafe, struct becomes error, field loses default")

    alloc = "fn allocates()->u64[] { return u64[1]; }\nfn main() {}"
    drop = "\nimpl Drop for Token { fn drop(&mut self) {} }"
    for name, before, after, diagnostic in (
        ("drop", PLAIN, PLAIN + drop, MOVED),
        ("alloc", alloc, "@no_alloc\n" + alloc, "`@no_alloc` function `allocates` performs a heap allocation"),
    ):
        check(after, diagnostic)
        check(before, cache=name)
        check(after, diagnostic, cache=name)

    public = "module policy; pub struct Token { pub id:u64 }"
    client = "use policy; " + PLAIN.split("\n")[1].replace("Token", "policy::Token")
    for name, after, diagnostic in (
        ("import-move", public.replace("struct", "@move struct"), MOVED),
        ("privacy", public.replace("pub id", "id"), "cannot set the private field `id`"),
    ):
        check(client, diagnostic, policy=after)
        check(client, policy=public, cache=name)
        check(client, diagnostic, policy=after, cache=name)
    print("rejected cold and warm: Drop, @no_alloc, imported @move and field privatization")

    # A distinct discrepancy: no prior successful check is needed here.
    imported = "use policy; fn main() { policy::marked(1); }"
    policy = "module policy; pub unsafe " + IDENTITY
    check(imported, UNSAFE, policy=policy)
    check(imported, policy=policy, cache="import-empty")
    check(imported, policy=policy, cache="import-off", fn=False)
    print("imported unsafe direct: rejected --no-cache; accepted empty even with fn-off")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as scratch:
        os.chdir(scratch)
        callable_checks()
        edits()
