"""0.6.0 surface probes. Only positive, safe observations opt into execution."""

import os
from pathlib import Path
import subprocess
import tempfile


def probe(source, reject=None, *, output=None):
    mode = "check" if output is None else "run"
    expected = "ok\n" if output is None else output
    Path("probe.grl").write_text(source + "\n", encoding="utf-8")
    p = subprocess.run([os.environ["GRAIL"], mode, "--module-root", ".", "probe.grl"],
                       capture_output=True, text=True, timeout=45)
    log = p.stdout + p.stderr
    if reject is None:
        ok = p.returncode == 0 and p.stdout == expected and "warning" not in p.stderr.lower()
    else:
        ok = p.returncode == 1 and reject in log and "error" in log
    if not ok:
        raise SystemExit(f"{source}\nexpected {reject or expected!r}, got {p.returncode}:\n{log}")


AB = "struct A { n:u64 } struct B { n:u64 }\n"


def shapes():
    # Opposite return-type witnesses: avoid scalar coercions and never execute '!'.
    def extract(ty, selected, decl=""):
        for target in ("A", "B"):
            mismatch = f"expected `{target}`, found `{selected}`"
            probe(AB + decl + f"fn get(x:{ty})->{target} {{ return x!; }} fn main() {{}}",
                  None if target == selected else mismatch)

    for left, right in (('A', 'B'), ('B', 'A')):
        plain = f"{left} | {right}"
        extract(plain, left)
        extract(f"{left}!{right}", right)
        cases = [(plain, "")]
        for first, last, selected in (("Left", "Right", left), ("Ok", "Err", "A"),
                                      ("Some", "None", "A")):
            arms = [first + "(A)", last + "(B)"]
            if left == "B":
                arms.reverse()
            decl = "enum R { " + ", ".join(arms) + " }\n"
            extract("R", selected, decl)
            cases.append(("R", decl))
        for ty, decl in cases:
            head = AB + decl + f"fn get(x:{ty})"
            probe(head + "->B!A { a:A = x?; return a; } fn main() {}",
                  "does not declare failure alternatives")
            probe(head + "->A { return x ?? A{n:0}; } fn main() {}", "`??` needs")

    for ty in ("B!A", "A?", "!A", "B|bool!A", "bool|B!A"):
        extract(ty, "A")
        probe(AB + f"fn get(x:{ty})->A {{ return x ?? A{{n:0}}; }} fn main() {{}}")
        probe(AB + f"fn get(x:{ty})->{ty} {{ a:A = x?; return a; }} fn main() {{}}")
    probe(AB + "fn get(x:B!A)->A!B { return x?; } fn main() {}",
          "result failure type is not in the return failure set")
    probe("fn get(x:u64!u64)->u64 { return x!; } fn main() {}", "overlapping result union")
    print("! on reversal: union and Left/Right A→B; Ok/Err and Some/None A→A; ? and ?? refuse all four")
    print("B!A, !A, A?, reordered failures: ! and ? yield A; ? rejects swapped roles; u64!u64 rejected")


def equivalent_paths():
    sugar = """
struct Bad { n:u64 }
fn step(x:Bad!u64)->Bad!u64 {
    n := x?;
    return n+1;
}
fn observe(x:Bad!u64)->u64 {
    return match step(x) { v:u64 => v, e:Bad => e.n+100 };
}
fn main(){ println(observe(7)); println(observe(Bad {n:7})); }
"""
    manual = sugar.replace("x?", "match x { v:u64 => v, e:Bad => { return e; } }")
    tagged = """
enum R<T,E> { Good(T), Bad(E) }
fn step(x:R<u64,u64>)->R<u64,u64> {
    n := match x { Good(v) => v, Bad(e) => { return .Bad(e); } };
    return .Good(n+1);
}
fn observe(x:R<u64,u64>)->u64 {
    return match step(x) { Good(v) => v, Bad(e) => e+100 };
}
fn main(){ println(observe(.Good(7))); println(observe(.Bad(7))); }
"""
    for source in (sugar, manual, manual.replace("Bad!u64", "Bad|u64"),
                   manual.replace("Bad!u64", "u64|Bad"), tagged,
                   tagged.replace("Good(T), Bad(E)", "Bad(E), Good(T)")):
        probe(source, output="8\n107\n")
    print("success/error input 7: ? = match = both union orders = both R<u64,u64> orders → 8/107")


def discard():
    for result in ("Fault!u64", "!u64"):
        fail = ("error Fault { code:u64 }\n"
                f"fn fail()->{result} {{ println(19); return Fault {{ code:19 }}; }}\n")
        probe(fail + "fn main() { fail() }", "this body returns `()`")
        probe(fail + "fn main() { unused := fail(); }")
        bare = fail + "fn main() { fail(); println(42); }"
        probe(bare)
        probe(bare, output="19\n42\n")
    join = """
fn work(n:u64, base:u64)->u64 { return n + base; }
fn body<s>(sc:&s Scope<u64>, base:u64)->u64 {
    t:=sc.spawn(5,work); t.try_join(); return 0;
}
fn main(){ task_scope(1,body); }
"""
    for prefix in ("", "unused := "):
        probe(join.replace("t.try_join()", prefix + "t.try_join()"),
              "the outcome of a joined task must be handled")
    probe(join.replace("t.try_join()", "t.try_join().ignore_failure()"))
    print("Fault!u64 and !u64: silent discard, 19 then 42; try_join requires handling or .ignore_failure()")


def records():
    token = """struct Token { id:u64 }
fn take(t:Token) {}
fn main() { t := Token { id:1 }; take(t); take(t); }"""
    moved = "`t` was moved"
    probe(token)
    probe("@move " + token, moved)
    probe("@move " + token.replace("take(t); take(t);", "unsafe { take(t); take(t); }"), moved)
    probe("@move " + token.replace("t:Token", "t:&Token").replace("take(t)", "take(&t)"))
    probe(token.replace("id:u64", "id:u64, data:string").replace("id:1", 'id:1, data:"s"'), moved)
    config = """struct Config { id:u64, limit:u64, retries:u64 = 3 }
fn main() { c := Config { id:1 }; println(c.limit); println(c.retries); }"""
    probe(config, "record construction omits fields")
    probe(config.replace("id:1", "id:1, .."), output="0\n3\n")
    probe(config.replace("id:1", "id:1, limit:9"), output="9\n3\n")
    for prefix, refusal in (("", "cannot fill the private field `limit`"), ("pub ", None)):
        Path("policy.grl").write_text(
            "module policy; pub struct Config { pub id:u64, " + prefix + "limit:u64 }\n")
        probe("use policy; fn main(){ c := policy::Config { id:1, .. }; }", refusal)
    print("reuse: plain yes, @move or added string no, borrow yes; .. fills 0/3, respects privacy")

    # The cache is itself an observable policy boundary. Compare identical sources.
    os.environ["GRAIL_FN_CACHE"] = "1"
    os.environ["GRAIL_CACHE_DIR"] = str(Path.cwd() / "cold")
    probe("@move " + token, moved)
    os.environ["GRAIL_CACHE_DIR"] = str(Path.cwd() / "warm")
    probe(token)
    probe("@move " + token)
    probe("@move " + token.replace("id:1", "id:2"), moved)
    print("function cache on: @move reuse rejected cold, accepted after plain, rejected on body edit")


def boundary():
    # Check only. Harmless identity function, changing only permission and call form.
    identity = "unsafe fn marked(n:u64)->u64 { return n; }\n"
    direct = "fn main() { marked(1); }"
    probe(identity.replace("unsafe fn", "fn") + direct)
    probe(identity + direct, "unsafe function called outside an `unsafe` block")
    probe(identity + "fn main() { unsafe { marked(1); } }")
    indirect = "fn main() { f:Fn(u64)->u64 = marked; f(1); }"
    probe(identity + indirect)
    probe(identity + indirect.replace("->u64", "->bool"), "type mismatch")
    read = "fn read(p:*u64)->u64 { return p.*; } fn main() {}"
    probe(read, "a raw pointer operation needs an unsafe block")
    probe("unsafe " + read)
    probe(read.replace("return p.*;", "unsafe { return p.*; }"))
    foreign = 'extern "C" lib "c" fn getpid()->i32; '
    probe(foreign + "fn main() { getpid(); }", "extern C call requires an unsafe block")
    probe(foreign + "fn main() { unsafe { getpid(); } }")
    print("check only: raw read and FFI gated; unsafe fn rejected directly, accepted via Fn")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as scratch:
        os.chdir(scratch)
        os.environ["GRAIL_CACHE_DIR"] = str(Path.cwd() / "cache")
        os.environ["GRAIL_FN_CACHE"] = "0"
        shapes()
        equivalent_paths()
        discard()
        boundary()
        records()
