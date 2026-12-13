"""The witness scenario (README.md) rerun under checked arithmetic, the only global mode now.

For `if (a <= s.len()) && (i <= s.len() - b) { f32x4::load(s, i) }` with a, b in 0..15: a checked
subtraction that would wrap traps instead, so the load runs only where i + b <= len exactly, and the
four lanes are in bounds iff b >= 4 - whatever a is. The script compiles each case, reads which
removals the prover proposed and the check-removal validator accepted (GRAIL_REMOVALS=1), and
compares them with an exhaustive four-bit oracle of checked semantics. Never links or runs a probe.

  GRAIL=path/to/grail GRAIL_HOME=$PWD python3 research/experiments/foundations44/witness/run_checked.py
"""
import itertools
import os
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


def compile_counts(tmp, src, *flags):
    with tempfile.TemporaryDirectory(dir=tmp) as work:
        Path(work, "probe.grl").write_text(src)
        r = subprocess.run([os.environ["GRAIL"], *flags, "--target", "x86_64", "probe.s", "probe.grl"],
                           cwd=work, capture_output=True, text=True, timeout=60,
                           env=dict(os.environ, GRAIL_REMOVALS="1"))
        if r.returncode != 0:
            raise RuntimeError(r.stdout + r.stderr)
        asm = Path(work, "probe.s").read_text()
    # SIMD lanes are kind 1 of `removals A/P ...`.
    accepted = proposed = 0
    for line in r.stdout.splitlines():
        if line.startswith("removals"):
            parts = line.split()[1:]
            if len(parts) > 1:
                a, p = parts[1].split("/")
                accepted += int(a)
                proposed += int(p)
    body = asm.split("f_main_witness:")[1].split(".size f_main_witness")[0] if "f_main_witness:" in asm else asm
    checked = "call rt_trap" in body or "call rt_fail" in body
    return accepted, proposed, checked


def oracle_safe(a, b):
    # Checked semantics over 4-bit lengths and indices: the guard's subtraction traps when it would
    # wrap, so only a fully evaluated true guard reaches the load.
    for n, i in itertools.product(range(16), repeat=2):
        if a <= n:
            if n < b:
                continue  # `n - b` traps: no load
            if i <= n - b and any(i + k >= n for k in range(4)):
                return False
    return True


def main():
    removed = validated = proposed_total = safe_total = 0
    unsafe_removed = 0
    with tempfile.TemporaryDirectory() as tmp:
        for a, b in itertools.product(range(16), repeat=2):
            acc, prop, checked = compile_counts(tmp, source(a, b))
            safe = oracle_safe(a, b)
            safe_total += safe
            proposed_total += prop
            validated += acc
            removed += (not checked)
            if (not checked) and not safe:
                unsafe_removed += 1
                print("UNSAFE removal", a, b)
        print(f"checked: {safe_total}/256 cases safe by the oracle; prover proposed {proposed_total}, "
              f"validator accepted {validated}, {removed} loads emitted without a check, {unsafe_removed} unsafe")
        acc, prop, checked = compile_counts(tmp, source(4, 4), "--verify-facts")
        print(f"verify-facts at (4,4): proposed {prop}, accepted {acc}, check kept: {checked}")


if __name__ == "__main__":
    main()
