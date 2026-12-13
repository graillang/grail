"""One local translation-validation rule. Never assemble or run the probes."""

import itertools
import os
import re
import subprocess
import tempfile
from pathlib import Path


def source(a, b):
    return f"""fn witness(s: &[f32], other: &[f32], i: u64, j: u64) -> f32 {{
    if ({a} <= s.len()) && (i <= s.len() - {b}) {{
        return f32x4::load(s, i).sum();
    }}
    return 0.0;
}}
fn main() {{}}
"""


# Closed x86-64 contract for probe.grl. Semicolons stand for newlines.
# Pin even the exits: no hidden path back into the unchecked block.
def unchecked(a, b):
    return (
        f"""pushq %rbp;movq %rsp,%rbp;subq $FRAME+16,%rsp
movq %rbx,-FRAME-8(%rbp)
movq %rdi,-8(%rbp);movq %rdx,-24(%rbp)
movq $0,-72(%rbp);movq $0,-96(%rbp)
.loc 1 2 5;.Lgs1:
movq -8(%rbp),%rdi;movq 8(%rdi),%rax
cmpq ${a},%rax;jb LAB2
movq -8(%rbp),%rdi;movq 8(%rdi),%rax
subq ${b},%rax;movq %rax,-48(%rbp)
movq -24(%rbp),%rax;movq %rax,%rcx;movq -48(%rbp),%rax
cmpq %rcx,%rax;jb LAB2
movq $1,-40(%rbp);jmp LAB3
LAB2:;movq $0,-40(%rbp)
LAB3:;movq $0,%rbx
LAB4:;movq -40(%rbp),%rax;testq %rax,%rax;jz LAB5
.loc 1 3 9;.Lgs2:
movq -24(%rbp),%rax;movq -8(%rbp),%rdi;movq %rax,%rsi
movq (%rdi),%rax;leaq (%rax,%rsi,4),%rax
movq %rax,-56(%rbp);leaq -72(%rbp),%rax;movq %rax,-80(%rbp)
movabsq $0,%rax;movq -80(%rbp),%rdi;movq -56(%rbp),%rsi
movabsq $0,%rdx;movabsq $0,%rcx
# simd.copy f32x4
movups 0(%rsi),%xmm0;movups %xmm0,0(%rdi)
leaq -96(%rbp),%rax;movq %rax,-104(%rbp);movabsq $0,%rax
movq -104(%rbp),%rdi;movq -80(%rbp),%rsi;movabsq $0,%rdx;movabsq $0,%rcx
# simd.sum f32x4
movups 0(%rsi),%xmm0;movaps %xmm0,%xmm1;movhlps %xmm0,%xmm1
addps %xmm1,%xmm0;movaps %xmm0,%xmm1;shufps $85,%xmm1,%xmm1
addss %xmm1,%xmm0;cvtss2sd %xmm0,%xmm0;movq %xmm0,%rax
movq %rax,-112(%rbp);LAB7:;LAB8:;movq -112(%rbp),%rax
movq -FRAME-8(%rbp),%rbx;leave;ret
LAB9:;cmpq $0,%rbx;je LAB10;LAB10:;jmp LAB6
LAB5:;LAB6:;LAB11:;LAB12:
.pushsection .rodata;.balign 8;LAB13:;.quad 0;.popsection
.loc 1 5 5;.Lgs3:
movq $0,-120(%rbp);LAB14:;LAB15:;movq -120(%rbp),%rax
movq -FRAME-8(%rbp),%rbx;leave;ret
LAB16:;LAB17:;xorq %rax,%rax;movq -FRAME-8(%rbp),%rbx;leave;ret
.set FRAME,128;.Lge1:
""".replace(";", "\n")
        .replace("FRAME", ".Fmain_67b17cd6_1_1")
        .replace("LAB", ".Lmain_67b17cd6_1_")
    )


def accepts(src, body, claim):
    # Untrusted hint, no stored facts. Reconstruct BOTH sides, including
    # dominance, unchanged slots -8/-24 and four lanes at data + 4*i.
    if type(claim) is not tuple or len(claim) != 3:
        return False
    if not all(type(k) is int and 0 <= k < 16 for k in claim):
        return False
    a, b, lanes = claim
    return (
        src == source(a, b)
        and body == unchecked(a, b)
        and lanes == 4
        and a >= b >= lanes  # no borrow, then i + lanes <= len over Z
    )


def require(ok, detail):
    if not ok:
        raise RuntimeError(detail)


def compile_body(tmp, src, *flags):
    with tempfile.TemporaryDirectory(dir=tmp) as work:
        Path(work, "probe.grl").write_text(src)
        subprocess.run(
            [
                os.environ["GRAIL"],
                *flags,
                "--target",
                "x86_64",
                "--overflow=wrap",
                "probe.s",
                "probe.grl",
            ],
            cwd=work,
            check=True,
            timeout=20,
            stdout=subprocess.DEVNULL,
        )
        asm = Path(work, "probe.s").read_text()
    (body,) = re.findall(
        r"^f_main_witness:\n(.*?)^\.size f_main_witness,", asm, re.MULTILINE | re.DOTALL
    )
    return body


# Marker for retained checks, NOT a certificate for removing one.
def retained(body):
    return (
        re.search(
            r"addq \$3,%rax\njnc (\S+)\nmovq \$-1,%rax\n\1:\n"
            r".*?cmpq 8\(%rdi\),%rsi\njb (\S+)\nmovq \$1,%rdx\ncall rt_trap\n\2:\n"
            r".*?# simd.copy f32x4\nmovups 0\(%rsi\),%xmm0",
            body,
            re.DOTALL,
        )
        is not None
    )


def grid(tmp):
    removed = 0
    for a, b in itertools.product(range(16), repeat=2):
        claim = (a, b, 4)
        src = source(a, b)
        body = compile_body(tmp, src)
        # Direct four-bit guard semantics vs. every lane (mathematical offsets).
        faults = 0
        for n, i in itertools.product(range(16), repeat=2):
            if a <= n and i <= (n - b) % 16:
                faults += any(i + k >= n for k in range(4))
        safe = faults == 0
        # Even for retained checks, present a matching *unchecked* candidate.
        require(accepts(src, unchecked(a, b), claim) == safe, ("oracle", claim))
        require(accepts(src, body, claim) == safe, ("translation", claim))
        require(retained(body) != safe, ("last lane", claim))
        removed += safe
    print(
        f"wrap: {removed}/256 removals validated, {256 - removed} checks retained; 65536 oracle states"
    )


def challenge(tmp):
    claim = (4, 4, 4)
    src = source(4, 4)
    body = compile_body(tmp, src)
    require(accepts(src, body, claim), "control")
    require(retained(compile_body(tmp, src, "--verify-facts")), "verify-facts")
    for forged in [(5, 4, 4), (4, 4, 1), (4, 4, True), ()]:
        require(not accepts(src, body, forged), forged)
    # Same removal count, real instructions, invalid premises or wrong code.
    mutations = [
        ("cmpq $4", "cmpq $3"),
        ("subq $4", "subq $3"),
        ("jb ", "jl "),
        ("jz ", "jnz "),
        ("movq %rax,%rsi", "movq %rcx,%rsi"),
        ("movq (%rdi),%rax", "movq (%rsi),%rax"),
        ("%rsi,4)", "%rsi,8)"),
        (".Lgs2:", ".Lgs2:\nmovq $-1,-24(%rbp)"),
    ]
    for old, new in mutations:
        changed = body.replace(old, new, 1)
        require(changed != body and not accepts(src, changed, claim), old)
    require(
        not accepts(src, compile_body(tmp, source(5, 4)), claim), "different safe code"
    )

    mutable = src.replace("s: &", "base: &").replace("i: u64", "start: u64")
    mutable = mutable.replace(
        "    if", "    mut s := base;\n    mut i := start;\n    if"
    )
    guard = "(4 <= s.len()) && (i <= s.len() - 4)"
    negatives = [
        src.replace(guard, "i < s.len()"),
        src.replace(guard, "i + 4 <= s.len()"),
        src.replace("load(s, i)", "load(other, i)"),
        src.replace("load(s, i)", "load(s, j)"),
        mutable.replace("return f32", "i = j;\n        return f32"),
        mutable.replace("return f32", "s = other;\n        return f32"),
    ]
    for changed in negatives:
        require(retained(compile_body(tmp, changed)), changed)
        # Replay even the old unchecked body, not the easy checked negative.
        require(not accepts(changed, body, claim), changed)
    print(
        "verify-facts retained; rejected forged hints, 9 code swaps/edits and 6 source replays"
    )


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        grid(tmp)
        challenge(tmp)
