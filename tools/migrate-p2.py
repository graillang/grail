#!/usr/bin/env python3
"""
Phase 2 mechanical syntax converter for Grail (tools/migrate-p2.py).

Converts:
  S1  : ^T -> Box<T>, ^x -> Box::new(x) (strictly unary ^; binary ^ XOR untouched)
  S2  : Fn<no_alloc, ...>(..) -> $no_alloc Fn<...>(..), fn<no_alloc>(..) -> $no_alloc fn(..),
        cfn<no_alloc>(..) -> $no_alloc cfn(..), drop(no_block, ...) -> drop($no_block ...),
        <$E = no_block + no_suspend> -> <$E = $no_block $no_suspend>,
        extern "C" blocking -> $blocking extern "C"
  S5  : println/print/write_fmt("fmt {}", a, b) -> f"fmt {a} {b}",
        single-arg non-text println(x)/print(x) -> println(f"{x}")/print(f"{x}")
  S6  : base with { f: v } -> Type { f: v, ..base } (when type is inferable; else warns)
  S7  : .copy().text() -> .to_string(), .text() -> .to_string(),
        slice/subslice/bytes-lit .copy() -> .to_vec(), &str/str-lit .copy() -> .bytes().to_vec(),
        owned .copy() -> .clone()
  S8  : struct T: linear -> $linear struct T, enum T: linear -> $linear enum T,
        <T: linear> -> <$linear T>, <T: linear + B> -> <$linear T: B>
  S9  : &[]T -> &[T], &a []T -> &a [T] (&mut []T untouched)
  S10 : 1-arg x.replace(v) -> mem::replace(&mut x, v) (or mem::replace(x, v) for &mut params;
        in --compiler-mode uses types::replace(&mut x, v))
  S11 : a ** b -> a.pow(b)
  keep: remove `keep` from Fn<keep, ...> / FnMut<keep, ...> / FnOnce<keep, ...>
  $pure: replace `$pure` / `pure` with explicit 6 effects where requested
"""

import argparse
import json
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Tuple, Dict, Set

EFFECT_ATOMS = {
    "none", "no_alloc", "no_panic", "no_block", "no_suspend", "deterministic", "no_host", "pure"
}
PURE_EXPANSION = ["$no_alloc", "$no_panic", "$no_block", "$no_suspend", "$deterministic", "$no_host"]
CALLABLE_HEADS = {"Fn", "FnMut", "FnOnce", "fn", "cfn"}

UNARY_CARET_PREVS = {
    "(", "[", "{", ",", ";", ":", "=", ":=", "=>", "->", "!", "||", "&&", "&",
    "+", "-", "*", "/", "%", "<", "<=", ">=", "==", "!=", "^", "~", "<<", ">>",
    "return", "break", "if", "else", "while", "match", "in", "move", "copy",
    "unsafe", "as", "for", "impl", "mut", "Some", "Ok", "Err",
}

MULTI_OPS = [
    "**=", "<<=", ">>=",
    "::", "->", "=>", ":=", "..", "**", "&&", "||", "==", "!=", "<=", ">=",
    "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<", ">>", ".*", "??",
]


@dataclass
class Tok:
    kind: str   # 'WS', 'COMMENT', 'STR', 'RAWSTR', 'BSTR', 'FSTR', 'CHAR', 'BCHAR', 'IDENT', 'NUM', 'OP', 'PUNCT'
    text: str


def tokenize(src: str) -> List[Tok]:
    toks: List[Tok] = []
    i = 0
    n = len(src)
    while i < n:
        ch = src[i]
        # Whitespace
        if ch in " \t\r\n":
            j = i + 1
            while j < n and src[j] in " \t\r\n":
                j += 1
            toks.append(Tok("WS", src[i:j]))
            i = j
            continue
        # Line comment
        if ch == "/" and i + 1 < n and src[i + 1] == "/":
            j = src.find("\n", i)
            if j == -1:
                j = n
            toks.append(Tok("COMMENT", src[i:j]))
            i = j
            continue
        # Block comment (just in case)
        if ch == "/" and i + 1 < n and src[i + 1] == "*":
            j = src.find("*/", i + 2)
            j = n if j == -1 else j + 2
            toks.append(Tok("COMMENT", src[i:j]))
            i = j
            continue
        # Raw string r"..." / r#"..."# / br"..." / br#"..."#
        m = None
        if ch in ("r", "b") and i + 1 < n:
            if src.startswith("br", i) and i + 2 < n and src[i + 2] in ('"', "#"):
                m = re.match(r'br(#*)"', src[i:])
                rkind = "BSTR"
            elif ch == "r" and src[i + 1] in ('"', "#"):
                m = re.match(r'r(#*)"', src[i:])
                rkind = "RAWSTR"
            if m:
                hashes = m.group(1)
                close = '"' + hashes
                end = src.find(close, i + m.end())
                end = n if end == -1 else end + len(close)
                toks.append(Tok(rkind, src[i:end]))
                i = end
                continue
        # Byte string b"..."
        if ch == "b" and i + 1 < n and src[i + 1] == '"':
            j = i + 2
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == '"':
                    j += 1
                    break
                j += 1
            toks.append(Tok("BSTR", src[i:j]))
            i = j
            continue
        # Byte char b'...'
        if ch == "b" and i + 1 < n and src[i + 1] == "'":
            j = i + 2
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == "'":
                    j += 1
                    break
                j += 1
            toks.append(Tok("BCHAR", src[i:j]))
            i = j
            continue
        # f-string f"..." (respects nested {...} with inner strings!)
        if ch == "f" and i + 1 < n and src[i + 1] == '"':
            j = i + 2
            brace = 0
            while j < n:
                c = src[j]
                if brace == 0:
                    if c == "\\":
                        j += 2
                        continue
                    if c == '"':
                        j += 1
                        break
                    if c == "{":
                        if j + 1 < n and src[j + 1] == "{":
                            j += 2
                            continue
                        brace = 1
                        j += 1
                        continue
                    j += 1
                else:
                    if c == '"':
                        j += 1
                        while j < n:
                            if src[j] == "\\":
                                j += 2
                                continue
                            if src[j] == '"':
                                j += 1
                                break
                            j += 1
                        continue
                    if c == "'":
                        j += 1
                        while j < n:
                            if src[j] == "\\":
                                j += 2
                                continue
                            if src[j] == "'":
                                j += 1
                                break
                            j += 1
                        continue
                    if c == "{":
                        brace += 1
                    elif c == "}":
                        brace -= 1
                    j += 1
            toks.append(Tok("FSTR", src[i:j]))
            i = j
            continue
        # Regular string "..."
        if ch == '"':
            j = i + 1
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == '"':
                    j += 1
                    break
                j += 1
            toks.append(Tok("STR", src[i:j]))
            i = j
            continue
        # Char literal '...'
        if ch == "'":
            j = i + 1
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == "'":
                    j += 1
                    break
                j += 1
            toks.append(Tok("CHAR", src[i:j]))
            i = j
            continue
        # Identifier
        if ch.isalpha() or ch == "_":
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] == "_"):
                j += 1
            toks.append(Tok("IDENT", src[i:j]))
            i = j
            continue
        # Number
        if ch.isdigit():
            j = i + 1
            if ch == "0" and j < n and src[j] in "xXbBoO":
                j += 1
                while j < n and (src[j].isalnum() or src[j] == "_"):
                    j += 1
            else:
                while j < n and (src[j].isdigit() or src[j] == "_"):
                    j += 1
                if j < n and src[j] == "." and j + 1 < n and src[j + 1].isdigit():
                    j += 1
                    while j < n and (src[j].isdigit() or src[j] == "_"):
                        j += 1
                if j < n and src[j] in "eE":
                    k = j + 1
                    if k < n and src[k] in "+-":
                        k += 1
                    if k < n and src[k].isdigit():
                        j = k + 1
                        while j < n and (src[j].isdigit() or src[j] == "_"):
                            j += 1
                # Optional type suffix like u8, i32, f32
                while j < n and (src[j].isalnum() or src[j] == "_"):
                    j += 1
            toks.append(Tok("NUM", src[i:j]))
            i = j
            continue
        # Multi-char operators
        matched = False
        for op in MULTI_OPS:
            if src.startswith(op, i):
                # Do not merge `>>` when it's closing nested generics; keep as separate `>` unless `>>=`?
                # Actually keep `>>` split into `>` `>` so nested generic matching is trivial!
                if op == ">>":
                    continue
                toks.append(Tok("OP", op))
                i += len(op)
                matched = True
                break
        if matched:
            continue
        toks.append(Tok("PUNCT", ch))
        i += 1
    return toks


def is_trivia(t: Tok) -> bool:
    return t.kind in ("WS", "COMMENT")


def next_sig(toks: List[Tok], i: int) -> int:
    n = len(toks)
    while i < n and is_trivia(toks[i]):
        i += 1
    return i


def prev_sig(toks: List[Tok], i: int) -> int:
    while i >= 0 and is_trivia(toks[i]):
        i -= 1
    return i


def detok(toks: List[Tok]) -> str:
    return "".join(t.text for t in toks)


def find_matching(toks: List[Tok], open_idx: int, open_ch: str, close_ch: str) -> int:
    depth = 0
    n = len(toks)
    i = open_idx
    while i < n:
        t = toks[i]
        if not is_trivia(t):
            if t.text == open_ch:
                depth += 1
            elif t.text == close_ch:
                depth -= 1
                if depth == 0:
                    return i
        i += 1
    return -1


def split_top_level(toks: List[Tok], start: int, end: int, sep: str = ",") -> List[List[Tok]]:
    """Split toks[start:end] on top-level `sep` respecting (), [], {}, <>."""
    parts: List[List[Tok]] = []
    cur: List[Tok] = []
    dp = db = dc = da = 0
    for t in toks[start:end]:
        if not is_trivia(t):
            if t.text == "(":
                dp += 1
            elif t.text == ")":
                dp = max(0, dp - 1)
            elif t.text == "[":
                db += 1
            elif t.text == "]":
                db = max(0, db - 1)
            elif t.text == "{":
                dc += 1
            elif t.text == "}":
                dc = max(0, dc - 1)
            elif t.text == "<":
                da += 1
            elif t.text == ">":
                da = max(0, da - 1)
            elif t.text == sep and dp == 0 and db == 0 and dc == 0 and da == 0:
                parts.append(cur)
                cur = []
                continue
        cur.append(t)
    if cur or parts:
        parts.append(cur)
    return parts


def strip_trivia(ts: List[Tok]) -> List[Tok]:
    a = 0
    while a < len(ts) and is_trivia(ts[a]):
        a += 1
    b = len(ts)
    while b > a and is_trivia(ts[b - 1]):
        b -= 1
    return ts[a:b]


def pass_extern_blocking(toks: List[Tok]) -> List[Tok]:
    """S2: extern "C" blocking -> $blocking extern "C"."""
    out: List[Tok] = []
    i = 0
    n = len(toks)
    while i < n:
        if toks[i].kind == "IDENT" and toks[i].text == "extern":
            j = next_sig(toks, i + 1)
            if j < n and toks[j].kind == "STR" and toks[j].text == '"C"':
                # Scan modifiers before fn/lib/;
                k = next_sig(toks, j + 1)
                blk_idx = -1
                while k < n:
                    if toks[k].kind == "IDENT" and toks[k].text == "blocking":
                        blk_idx = k
                        break
                    if toks[k].kind == "IDENT" and toks[k].text in ("lib", "as"):
                        k = next_sig(toks, k + 1)
                        if k < n and toks[k].kind == "STR":
                            k = next_sig(toks, k + 1)
                            continue
                    break
                if blk_idx != -1:
                    out.append(Tok("PUNCT", "$"))
                    out.append(Tok("IDENT", "blocking"))
                    out.append(Tok("WS", " "))
                    # Copy from i up to blk_idx (removing blk_idx and following single space)
                    skip_ws_after = blk_idx + 1 if (blk_idx + 1 < n and toks[blk_idx + 1].kind == "WS") else -1
                    for m in range(i, blk_idx):
                        out.append(toks[m])
                    i = skip_ws_after + 1 if skip_ws_after != -1 else blk_idx + 1
                    continue
        out.append(toks[i])
        i += 1
    return out


def convert_drop_clause(item_toks: List[Tok]) -> str:
    """Convert `drop(no_block, no_alloc)` -> `drop($no_block $no_alloc)`."""
    s = detok(strip_trivia(item_toks))
    m = re.match(r'^drop\s*\((.*)\)$', s, re.S)
    if not m:
        return s
    inner = m.group(1).strip()
    if not inner:
        return "drop()"
    # Split on commas or spaces
    raw_items = [p.strip() for p in re.split(r'[,\s]+', inner) if p.strip()]
    out_items = []
    for it in raw_items:
        if it.startswith("$"):
            out_items.append(it)
        elif it == "pure":
            out_items.extend(PURE_EXPANSION)
        else:
            out_items.append("$" + it)
    return "drop(" + " ".join(out_items) + ")"


def pass_callable_s2_and_keep(toks: List[Tok]) -> List[Tok]:
    """S2 + keep removal on Fn<..>(..), FnMut<..>(..), FnOnce<..>(..), fn<..>(..), cfn<..>(..)."""
    out: List[Tok] = []
    i = 0
    n = len(toks)
    while i < n:
        # Handle optional `unsafe` directly before Fn/FnMut/FnOnce/fn/cfn
        is_unsafe = False
        head_idx = i
        if toks[i].kind == "IDENT" and toks[i].text == "unsafe":
            nxt = next_sig(toks, i + 1)
            if nxt < n and toks[nxt].kind == "IDENT" and toks[nxt].text in CALLABLE_HEADS:
                after_h = next_sig(toks, nxt + 1)
                if after_h < n and toks[after_h].text == "<":
                    is_unsafe = True
                    head_idx = nxt

        if toks[head_idx].kind == "IDENT" and toks[head_idx].text in CALLABLE_HEADS:
            lt = next_sig(toks, head_idx + 1)
            if lt < n and toks[lt].text == "<":
                gt = find_matching(toks, lt, "<", ">")
                if gt != -1:
                    after_gt = next_sig(toks, gt + 1)
                    if after_gt < n and toks[after_gt].text == "(":
                        # It's a callable type `Fn<...>(...)`!
                        parts = split_top_level(toks, lt + 1, gt, ",")
                        prefix_fx: List[str] = []
                        keep_angle: List[str] = []
                        for part in parts:
                            pt = strip_trivia(part)
                            if not pt:
                                continue
                            txt = detok(pt)
                            if txt == "keep":
                                continue
                            if txt == "pure":
                                for fx in PURE_EXPANSION:
                                    if fx not in prefix_fx:
                                        prefix_fx.append(fx)
                                continue
                            if txt in EFFECT_ATOMS:
                                fx = "$" + txt
                                if fx not in prefix_fx:
                                    prefix_fx.append(fx)
                                continue
                            if len(pt) == 2 and pt[0].text == "$" and pt[1].kind == "IDENT":
                                fx = "$" + pt[1].text
                                if fx not in prefix_fx:
                                    prefix_fx.append(fx)
                                continue
                            if pt[0].kind == "IDENT" and pt[0].text == "drop" and len(pt) > 1 and pt[1].text == "(":
                                keep_angle.append(convert_drop_clause(pt))
                                continue
                            keep_angle.append(txt)
                        # Emit prefix effects before [unsafe] Head[<remaining>]
                        prefix_str = (" ".join(prefix_fx) + " ") if prefix_fx else ""
                        head_str = ("unsafe " if is_unsafe else "") + toks[head_idx].text
                        angle_str = ("<" + ", ".join(keep_angle) + ">") if keep_angle else ""
                        out.extend(tokenize(prefix_str + head_str + angle_str))
                        i = gt + 1
                        continue
        out.append(toks[i])
        i += 1
    return out


def pass_effect_params_and_linear_generics(toks: List[Tok]) -> List[Tok]:
    """
    S2: <$E = no_block + no_suspend> -> <$E = $no_block $no_suspend>,
        <$E = (no_block, no_suspend)> -> <$E = $no_block $no_suspend>,
        <$E = none> -> <$E = $none>,
        <$(no_alloc, no_block)> -> <$no_alloc $no_block>,
        <$no_alloc + $no_block> -> <$no_alloc $no_block>.
    S8: <T: linear> -> <$linear T>, <T: linear + Send> -> <$linear T: Send>,
        <T: Send + linear> -> <$linear T: Send>.
    """
    out: List[Tok] = []
    i = 0
    n = len(toks)
    while i < n:
        # Look for generic param/arg list `<...>` right after an identifier or `impl` or `::`
        if toks[i].text == "<":
            prev = prev_sig(toks, i - 1)
            is_generic_head = (
                prev >= 0
                and toks[prev].kind == "IDENT"
                and toks[prev].text not in ("if", "while", "return", "match", "assert")
            )
            if is_generic_head:
                gt = find_matching(toks, i, "<", ">")
                if gt != -1:
                    # Check if this `<...>` contains `$E =`, `$(`, `linear`, or `$atom +`
                    inner_txt = detok(toks[i + 1:gt])
                    needs = (
                        "$" in inner_txt
                        or re.search(r'\blinear\b', inner_txt) is not None
                    )
                    # Reject false positives like `a < b && c > d` (contains `;`, `{`, `}`, `&&`, `||`)
                    if needs and not any(t.text in (";", "{", "}", "&&", "||") for t in toks[i + 1:gt]):
                        parts = split_top_level(toks, i + 1, gt, ",")
                        changed = False
                        new_parts: List[str] = []
                        for part in parts:
                            pt = strip_trivia(part)
                            if not pt:
                                new_parts.append(detok(part))
                                continue
                            # Case 1: `$E = expr`
                            if len(pt) >= 4 and pt[0].text == "$" and pt[1].kind == "IDENT":
                                eq_pos = next_sig(pt, 2)
                                if eq_pos < len(pt) and pt[eq_pos].text == "=":
                                    rhs = strip_trivia(pt[eq_pos + 1:])
                                    rhs_txt = detok(rhs)
                                    # Extract atoms from `(a, b)` or `a + b` or `$a $b`
                                    atoms = re.findall(r'\$?([A-Za-z_][A-Za-z0-9_]*)', rhs_txt)
                                    if atoms and all(a in EFFECT_ATOMS for a in atoms):
                                        fx_atoms = []
                                        for a in atoms:
                                            if a == "pure":
                                                for x in PURE_EXPANSION:
                                                    if x not in fx_atoms:
                                                        fx_atoms.append(x)
                                            else:
                                                x = "$" + a
                                                if x not in fx_atoms:
                                                    fx_atoms.append(x)
                                        repl = f"${pt[1].text} = " + " ".join(fx_atoms)
                                        if repl != detok(pt):
                                            changed = True
                                        new_parts.append(repl)
                                        continue
                            # Case 2: `$(a, b)` or `$a + $b`
                            if len(pt) >= 2 and pt[0].text == "$":
                                if pt[1].text == "(":
                                    atoms = re.findall(r'\$?([A-Za-z_][A-Za-z0-9_]*)', detok(pt[1:]))
                                    if atoms and all(a in EFFECT_ATOMS for a in atoms):
                                        fx_atoms = []
                                        for a in atoms:
                                            if a == "pure":
                                                for x in PURE_EXPANSION:
                                                    if x not in fx_atoms:
                                                        fx_atoms.append(x)
                                            else:
                                                x = "$" + a
                                                if x not in fx_atoms:
                                                    fx_atoms.append(x)
                                        changed = True
                                        new_parts.append(" ".join(fx_atoms))
                                        continue
                                elif any(t.text == "+" for t in pt):
                                    atoms = re.findall(r'\$?([A-Za-z_][A-Za-z0-9_]*)', detok(pt))
                                    if atoms and all(a in EFFECT_ATOMS for a in atoms):
                                        fx_atoms = ["$" + a for a in atoms]
                                        changed = True
                                        new_parts.append(" ".join(fx_atoms))
                                        continue
                            # Case 3: `T: ... linear ...`
                            if pt[0].kind == "IDENT" and pt[0].text[0].isupper():
                                col = next_sig(pt, 1)
                                if col < len(pt) and pt[col].text == ":":
                                    # Split bounds on top-level `+`
                                    bparts = split_top_level(pt, col + 1, len(pt), "+")
                                    has_lin = False
                                    kept_bounds = []
                                    for bp in bparts:
                                        bpt = strip_trivia(bp)
                                        if len(bpt) == 1 and bpt[0].kind == "IDENT" and bpt[0].text == "linear":
                                            has_lin = True
                                        elif bpt:
                                            kept_bounds.append(detok(bpt))
                                    if has_lin:
                                        changed = True
                                        if kept_bounds:
                                            new_parts.append(f"$linear {pt[0].text}: " + " + ".join(kept_bounds))
                                        else:
                                            new_parts.append(f"$linear {pt[0].text}")
                                        continue
                            new_parts.append(detok(pt))
                        if changed:
                            out.extend(tokenize("<" + ", ".join(new_parts) + ">"))
                            i = gt + 1
                            continue
        out.append(toks[i])
        i += 1
    return out


def pass_decl_linear(toks: List[Tok]) -> List[Tok]:
    """S8: [pub] [unsafe] struct/enum Name[<...>]: linear -> $linear [pub] [unsafe] struct/enum Name[<...>]."""
    out: List[Tok] = []
    i = 0
    n = len(toks)
    while i < n:
        if toks[i].kind == "IDENT" and toks[i].text in ("struct", "enum"):
            j = next_sig(toks, i + 1)
            if j < n and toks[j].kind == "IDENT":
                k = next_sig(toks, j + 1)
                if k < n and toks[k].text == "<":
                    gt = find_matching(toks, k, "<", ">")
                    if gt != -1:
                        k = next_sig(toks, gt + 1)
                if k < n and toks[k].text == ":":
                    m = next_sig(toks, k + 1)
                    if m < n and toks[m].kind == "IDENT" and toks[m].text == "linear":
                        # Check if `, Send` follows (unsafe struct T: linear, Send -> $linear unsafe struct T: Send)
                        after = next_sig(toks, m + 1)
                        # Insert `$linear ` before `unsafe` (or right before `struct`/`enum`, which works even after `pub`!)
                        # Find insertion point in `out`: if immediately preceded by `unsafe `, put `$linear ` before `unsafe`!
                        insert_at = len(out)
                        p = prev_sig(out, len(out) - 1)
                        if p >= 0 and out[p].kind == "IDENT" and out[p].text == "unsafe":
                            insert_at = p
                        out[insert_at:insert_at] = [Tok("PUNCT", "$"), Tok("IDENT", "linear"), Tok("WS", " ")]
                        # Emit from `i` (`struct`/`enum`) up to `k` (`:`)
                        out.extend(toks[i:k])
                        if after < n and toks[after].text == ",":
                            # Keep `:` instead of `: linear,`
                            out.append(Tok("PUNCT", ":"))
                            i = after + 1
                        else:
                            i = m + 1
                        continue
        out.append(toks[i])
        i += 1
    return out


def consume_type_span(toks: List[Tok], start: int) -> int:
    """Return index just past the type starting at `start` (token-accurate)."""
    n = len(toks)
    i = next_sig(toks, start)
    if i >= n:
        return i
    # Prefix `$effect`s before callable type
    while i < n and toks[i].text == "$":
        i = next_sig(toks, i + 1)
        if i < n and toks[i].kind == "IDENT":
            i = next_sig(toks, i + 1)
        else:
            break
    # Prefix `unsafe` before callable type
    if i < n and toks[i].kind == "IDENT" and toks[i].text == "unsafe":
        i = next_sig(toks, i + 1)
    # Prefix `&` / `&&`
    if i < n and toks[i].text in ("&", "&&"):
        i = next_sig(toks, i + 1)
        # Optional lifetime (lowercase ident != mut)
        if i < n and toks[i].kind == "IDENT" and toks[i].text[0].islower() and toks[i].text not in ("mut", "dyn", "fn", "cfn", "unsafe", "u8", "u16", "u32", "u64", "i8", "i16", "i32", "i64", "f32", "f64", "bool", "char", "str", "string"):
            # Could be lifetime if followed by `mut` or another type start
            nxt = next_sig(toks, i + 1)
            if nxt < n and (toks[nxt].text in ("mut", "[", "(", "&", "^", "*", "$") or toks[nxt].kind == "IDENT"):
                i = nxt
        if i < n and toks[i].kind == "IDENT" and toks[i].text == "mut":
            i = next_sig(toks, i + 1)
        return consume_type_span(toks, i)
    # Prefix `*const` / `*mut`
    if i < n and toks[i].text == "*":
        i = next_sig(toks, i + 1)
        if i < n and toks[i].kind == "IDENT" and toks[i].text in ("const", "mut"):
            i = next_sig(toks, i + 1)
        return consume_type_span(toks, i)
    # Prefix `^`
    if i < n and toks[i].text == "^":
        return consume_type_span(toks, i + 1)
    # Prefix `!T`
    if i < n and toks[i].text == "!":
        return consume_type_span(toks, i + 1)
    # Prefix `dyn`
    if i < n and toks[i].kind == "IDENT" and toks[i].text == "dyn":
        i = next_sig(toks, i + 1)
        # Optional `<s, Send>` on dyn
        if i < n and toks[i].text == "<":
            gt = find_matching(toks, i, "<", ">")
            if gt != -1:
                i = next_sig(toks, gt + 1)
        # Interface path + optional `<...>`
        end = consume_type_span(toks, i)
        # Optional `+ Send` / `+ Share`
        while True:
            p = next_sig(toks, end)
            if p < n and toks[p].text == "+":
                q = next_sig(toks, p + 1)
                if q < n and toks[q].kind == "IDENT":
                    end = q + 1
                    continue
            break
        return end
    # Bracket types: `[]T`, `[N]T`, `[T]`, `[K: V]`
    if i < n and toks[i].text == "[":
        rb = find_matching(toks, i, "[", "]")
        if rb == -1:
            return i + 1
        # Check if `[K: V]` (contains top-level `:`)
        inner = split_top_level(toks, i + 1, rb, ":")
        if len(inner) >= 2:
            end = rb + 1
        else:
            # Check if `[]T` or `[N]T` (followed by a type element immediately) vs `[T]` slice
            # If empty `[]`, ALWAYS followed by element type `T`!
            inside_sig = next_sig(toks, i + 1)
            if inside_sig == rb:
                end = consume_type_span(toks, rb + 1)
            else:
                # Could be `[N]T` array or `[T]` slice. If token right after `]` starts a type (ident, `[`, `(`, `&`, `^`, `$`), it's `[N]T`!
                nxt = next_sig(toks, rb + 1)
                if nxt < n and (
                    toks[nxt].kind == "IDENT"
                    and toks[nxt].text not in ("where", "requires", "ensures", "in", "as", "is", "with")
                    or toks[nxt].text in ("[", "(", "&", "^", "*", "$")
                ):
                    end = consume_type_span(toks, nxt)
                else:
                    end = rb + 1
        return end
    # Parenthesized type `(A, B)` or `()`
    if i < n and toks[i].text == "(":
        rp = find_matching(toks, i, "(", ")")
        return (rp + 1) if rp != -1 else (i + 1)
    # Named type `mod::Name<Args>` or callable `Fn<..>(..) -> R`
    if i < n and toks[i].kind == "IDENT":
        head = toks[i].text
        end = i + 1
        while True:
            p = next_sig(toks, end)
            if p < n and toks[p].text == "::":
                q = next_sig(toks, p + 1)
                if q < n and toks[q].kind == "IDENT":
                    end = q + 1
                    continue
            break
        p = next_sig(toks, end)
        if p < n and toks[p].text == "<":
            gt = find_matching(toks, p, "<", ">")
            if gt != -1:
                end = gt + 1
        if head in CALLABLE_HEADS:
            p = next_sig(toks, end)
            if p < n and toks[p].text == "(":
                rp = find_matching(toks, p, "(", ")")
                if rp != -1:
                    end = rp + 1
                    arr = next_sig(toks, end)
                    if arr < n and toks[arr].text == "->":
                        end = consume_type_span(toks, arr + 1)
                        while True:
                            ap = next_sig(toks, end)
                            if ap < n and toks[ap].text == "?":
                                end = ap + 1
                                continue
                            if ap < n and toks[ap].text == "!":
                                end = consume_type_span(toks, ap + 1)
                                continue
                            break
        return end
    return i + 1


def pass_s9_ref_vec(toks: List[Tok]) -> List[Tok]:
    """S9: &[]T -> &[T] and &a []T -> &a [T] (never touches &mut []T)."""
    out: List[Tok] = []
    i = 0
    n = len(toks)
    while i < n:
        if toks[i].text in ("&", "&&"):
            j = next_sig(toks, i + 1)
            life_end = i + 1
            if j < n and toks[j].kind == "IDENT" and toks[j].text != "mut" and toks[j].text[0].islower():
                k = next_sig(toks, j + 1)
                if k < n and toks[k].text == "[":
                    life_end = j + 1
                    j = k
            if j < n and toks[j].text == "[":
                rb = next_sig(toks, j + 1)
                if rb < n and toks[rb].text == "]":
                    # Confirm it's a type `&[]T`, NOT an expression `&[]u8[1, 2]` or `&[]u64()`!
                    # In expressions, `&[]u8[1, 2]` has `[` or `(` right after `T` (or `::with_capacity`).
                    # Wait: `&[]T` in a type is followed by `,`, `)`, `>`, `;`, `{`, `=`, `->`, `?`, `!`, `]`, `requires`, `ensures`, `where`, EOF!
                    elem_start = next_sig(toks, rb + 1)
                    if elem_start < n and toks[elem_start].text not in (")", ",", ";", "]"):
                        elem_end = consume_type_span(toks, elem_start)
                        after = next_sig(toks, elem_end)
                        # If followed by `(` or `[` or `::with_capacity` or `{` (struct lit), could be expr `&[]u8()`!
                        #Wait: in `fn f(x: &[]u8) { ... }`, `after` is `)`! In `impl Foo for &[]u8 {`, `after` is `{`!
                        # In `&[]u64[1, 2]`, `after` is `[`! In `&[]u64()`, `after` is `(`!
                        # So check `after` is NOT `(` and NOT `[` (unless `elem_start` was `[` already consumed) and NOT `::`!
                        # Also check predecessor of `&`: in type position, prev is `:`, `->`, `<`, `,`, `(`, `[`, `=`, `as`, `for`, `!`, `|`.
                        prev = prev_sig(toks, i - 1)
                        is_expr_vec_lit = (
                            after < n and toks[after].text in ("(", "[", "::")
                        )
                        if not is_expr_vec_lit:
                            # Recursively convert inside elem!
                            elem_toks = pass_s9_ref_vec(toks[elem_start:elem_end])
                            out.extend(toks[i:life_end])
                            if life_end > i + 1:
                                out.append(Tok("WS", " "))
                            out.append(Tok("PUNCT", "["))
                            out.extend(elem_toks)
                            out.append(Tok("PUNCT", "]"))
                            i = elem_end
                            continue
        out.append(toks[i])
        i += 1
    return out


def consume_expr_unary_operand(toks: List[Tok], start: int) -> int:
    """Consume unary expression operand of `^expr` (precedence >= 11)."""
    n = len(toks)
    i = next_sig(toks, start)
    if i >= n:
        return i
    # Capture list closure `[...] |...| body` or `|...| body` or `|| body`
    if toks[i].text == "[":
        rb = find_matching(toks, i, "[", "]")
        if rb != -1:
            nxt = next_sig(toks, rb + 1)
            if nxt < n and toks[nxt].text in ("|", "||"):
                # Closure literal with capture list!
                return consume_closure_body(toks, nxt)
    if toks[i].text in ("|", "||"):
        return consume_closure_body(toks, i)
    # Prefix unary ops (`-`, `!`, `~`, `&`, `^`)
    if toks[i].text in ("-", "!", "~", "^"):
        return consume_expr_unary_operand(toks, i + 1)
    if toks[i].text == "&":
        j = next_sig(toks, i + 1)
        if j < n and toks[j].kind == "IDENT" and toks[j].text == "mut":
            j = next_sig(toks, j + 1)
        return consume_expr_unary_operand(toks, j)
    # Primary
    end = i + 1
    if toks[i].text == "(":
        rp = find_matching(toks, i, "(", ")")
        end = (rp + 1) if rp != -1 else (i + 1)
    elif toks[i].text == "[":
        rb = find_matching(toks, i, "[", "]")
        end = (rb + 1) if rb != -1 else (i + 1)
        # Could be `[]T[...]` or `[]T()`
        p = next_sig(toks, end)
        if rb == next_sig(toks, i + 1) and p < n:
            te = consume_type_span(toks, p)
            end = te
    elif toks[i].text == "{":
        rc = find_matching(toks, i, "{", "}")
        end = (rc + 1) if rc != -1 else (i + 1)
    elif toks[i].kind == "IDENT":
        # Path `a::b::C<T>`
        end = i + 1
        while True:
            p = next_sig(toks, end)
            if p < n and toks[p].text == "::":
                q = next_sig(toks, p + 1)
                if q < n and toks[q].kind == "IDENT":
                    end = q + 1
                    continue
            break
        p = next_sig(toks, end)
        # Optional `<Args>` if followed by `(` or `{` or `::`
        if p < n and toks[p].text == "<":
            gt = find_matching(toks, p, "<", ">")
            if gt != -1:
                after = next_sig(toks, gt + 1)
                if after < n and toks[after].text in ("(", "{", "::"):
                    end = gt + 1
                    p = after
        # Struct literal `Foo { ... }` (only if ident starts with uppercase or `::` path)
        if p < n and toks[p].text == "{" and (toks[i].text[0].isupper() or end > i + 1):
            rc = find_matching(toks, p, "{", "}")
            if rc != -1:
                end = rc + 1
    # Postfix chain: `.field`, `.method(...)`, `.*`, `[idx]`, `(args)`, `?`, `!`
    while True:
        p = next_sig(toks, end)
        if p >= n:
            break
        if toks[p].text == ".*":
            end = p + 1
            continue
        if toks[p].text == ".":
            q = next_sig(toks, p + 1)
            if q < n and toks[q].kind in ("IDENT", "NUM"):
                end = q + 1
                r = next_sig(toks, end)
                if r < n and toks[r].text == "<":
                    gt = find_matching(toks, r, "<", ">")
                    if gt != -1:
                        rr = next_sig(toks, gt + 1)
                        if rr < n and toks[rr].text == "(":
                            end = gt + 1
                            r = rr
                if r < n and toks[r].text == "(":
                    rp = find_matching(toks, r, "(", ")")
                    if rp != -1:
                        end = rp + 1
                continue
            break
        if toks[p].text == "(":
            rp = find_matching(toks, p, "(", ")")
            if rp != -1:
                end = rp + 1
                continue
            break
        if toks[p].text == "[":
            rb = find_matching(toks, p, "[", "]")
            if rb != -1:
                end = rb + 1
                continue
            break
        if toks[p].text == "?":
            end = p + 1
            continue
        break
    return end


def consume_closure_body(toks: List[Tok], bar_idx: int) -> int:
    n = len(toks)
    if toks[bar_idx].text == "||":
        j = next_sig(toks, bar_idx + 1)
    else:
        # Find closing `|`
        j = bar_idx + 1
        dp = db = da = 0
        while j < n:
            t = toks[j]
            if not is_trivia(t):
                if t.text == "(": dp += 1
                elif t.text == ")": dp = max(0, dp - 1)
                elif t.text == "[": db += 1
                elif t.text == "]": db = max(0, db - 1)
                elif t.text == "<": da += 1
                elif t.text == ">": da = max(0, da - 1)
                elif t.text == "|" and dp == 0 and db == 0 and da == 0:
                    j = next_sig(toks, j + 1)
                    break
            j += 1
    # Optional `-> RetType`
    if j < n and toks[j].text == "->":
        j = next_sig(toks, consume_type_span(toks, j + 1))
    # Block body `{ ... }` or expression up to `,`, `)`, `]`, `;`, `}`
    if j < n and toks[j].text == "{":
        rc = find_matching(toks, j, "{", "}")
        return (rc + 1) if rc != -1 else (j + 1)
    dp = db = dc = 0
    while j < n:
        t = toks[j]
        if not is_trivia(t):
            if t.text == "(": dp += 1
            elif t.text == ")":
                if dp == 0: return j
                dp -= 1
            elif t.text == "[": db += 1
            elif t.text == "]":
                if db == 0: return j
                db -= 1
            elif t.text == "{": dc += 1
            elif t.text == "}":
                if dc == 0: return j
                dc -= 1
            elif t.text in (",", ";") and dp == 0 and db == 0 and dc == 0:
                return j
        j += 1
    return j


def is_type_position_caret(toks: List[Tok], caret_idx: int) -> bool:
    """Decide whether unary `^` at `caret_idx` is a type `^T` vs value `^x`."""
    n = len(toks)
    nxt = next_sig(toks, caret_idx + 1)
    if nxt < n:
        nt = toks[nxt]
        # Unambiguous type starts right after `^`
        if nt.kind == "IDENT" and nt.text in ("dyn", "Fn", "FnMut", "FnOnce", "fn", "cfn", "u8", "u16", "u32", "u64", "i8", "i16", "i32", "i64", "f32", "f64", "bool", "char", "string"):
            return True
        if nt.text in ("$", "*"):
            return True
        if nt.text == "(":
            in1 = next_sig(toks, nxt + 1)
            if in1 < n and toks[in1].text == "^":
                in2 = next_sig(toks, in1 + 1)
                if in2 < n and (toks[in2].text in ("dyn", "Fn", "FnMut", "FnOnce", "fn", "cfn", "extern", "$", "*", "[") or (toks[in2].kind == "IDENT" and toks[in2].text[0].isupper())):
                    return True
        if nt.text == "[" and next_sig(toks, nxt + 1) < n:
            rb = find_matching(toks, nxt, "[", "]")
            if rb != -1:
                after_rb = next_sig(toks, rb + 1)
                if after_rb < n and toks[after_rb].text in ("|", "||"):
                    return False  # `^[move x] || ...` is a boxed closure expression!
    prev = prev_sig(toks, caret_idx - 1)
    if prev < 0:
        return False
    pt = toks[prev]
    if pt.text in ("->", "as", "for", "impl"):
        return True
    if pt.text == "!":
        # `E!^T` or `!^T` in type position vs `!^x` (never happens in expr)
        return True
    if pt.text == ":":
        # Distinguish `field: ^val` in struct literal vs `x: ^T` in type/param/struct field!
        # Look back before the identifier before `:`!
        p2 = prev_sig(toks, prev - 1)
        if p2 >= 0 and toks[p2].kind == "IDENT":
            p3 = prev_sig(toks, p2 - 1)
            # Inside `[K: ^V]` map type: `p3` is `[` or `<` or `,`?
            # Actually check enclosing brace/paren context!
            # Walk backward to find nearest unmatched `(`, `[`, `{`, `<`
            dp = db = dc = da = 0
            k = prev - 1
            while k >= 0:
                tk = toks[k].text
                if tk == ")": dp += 1
                elif tk == "(":
                    if dp == 0:
                        # Inside `fn f(x: ^T)` -> type! (Expressions don't have `name: val` inside `(...)` except named args, which aren't types unless fn sig!)
                        # Wait: Grail HAS named call arguments `foo(x: ^val)`!
                        # Check if the `(` belongs to `fn` signature!
                        before_lp = prev_sig(toks, k - 1)
                        if before_lp >= 0 and toks[before_lp].text == ">":
                            lt = -1
                            d2 = 0
                            m = before_lp
                            while m >= 0:
                                if toks[m].text == ">": d2 += 1
                                elif toks[m].text == "<":
                                    d2 -= 1
                                    if d2 == 0: lt = m; break
                                m -= 1
                            if lt > 0:
                                before_lp = prev_sig(toks, lt - 1)
                        if before_lp >= 0 and toks[before_lp].kind == "IDENT":
                            before_name = prev_sig(toks, before_lp - 1)
                            if before_name >= 0 and toks[before_name].text in ("fn", "Fn", "FnMut", "FnOnce", "cfn"):
                                return True
                        return False
                    dp -= 1
                elif tk == "]": db += 1
                elif tk == "[":
                    if db == 0:
                        # `[K: ^V]` map type!
                        return True
                    db -= 1
                elif tk == "}": dc += 1
                elif tk == "{":
                    if dc == 0:
                        # Inside `struct Foo { f: ^T }` vs `Foo { f: ^val }`!
                        before_lc = prev_sig(toks, k - 1)
                        # Walk back over optional `: linear` / `<...>` / `Name`
                        m = before_lc
                        while m >= 0 and toks[m].text not in (";", "{", "}", "\n"):
                            if toks[m].kind == "IDENT" and toks[m].text in ("struct", "enum", "interface"):
                                return True
                            if toks[m].text in (":=", "=", "return", "(", ",", "=>"):
                                return False
                            m -= 1
                        return False
                    dc -= 1
                elif tk == ">": da += 1
                elif tk == "<":
                    if da == 0:
                        return True
                    da -= 1
                elif tk in (";", ":=") and dp == 0 and db == 0 and dc == 0 and da == 0:
                    # Statement level: `x: ^T = ...;`! Look forward past `^...` for `=`!
                    return True
                k -= 1
            return True
    if pt.text in ("]", "<", "&", "mut"):
        # `[]^T`, `[N]^T`, `Foo<^T>`, `&^T`, `&mut ^T`
        if pt.text == "]":
            # Distinguish `[]^T` (type) vs `a[i] ^ b` (XOR - handled by unary check!)
            # Actually `]` is NOT in UNARY_CARET_PREVS unless we check `[]^T` specifically!
            return True
        if pt.text == "<":
            return True
        if pt.text in ("&", "mut"):
            # Could be `&^T` in type or `&^x` in expr; check if followed by `struct` / uppercase type without `{`
            if nxt < n and toks[nxt].kind == "IDENT" and toks[nxt].text[0].isupper():
                after_id = next_sig(toks, nxt + 1)
                if after_id >= n or toks[after_id].text not in ("{", "("):
                    return True
            return False
    if pt.text == "(" or pt.text == ",":
        # Check if `(^T)?` or `(^T, U)` in type position, or `Foo<A, ^B>`!
        if pt.text == "(":
            # Look after matching `)` for `?` or `->` or check enclosing context
            # Quick check: if `^T` is followed by `)` and then `?`, e.g. `(^T)?`, that's a type!
            te = consume_type_span(toks, caret_idx + 1)
            a1 = next_sig(toks, te)
            if a1 < n and toks[a1].text == ")":
                a2 = next_sig(toks, a1 + 1)
                if a2 < n and toks[a2].text in ("?", "!", ",", "{", ";", "="):
                    # Check if the token right after `^` looks like a type (not a lowercase local/literal/closure)
                    if nxt < n and (toks[nxt].kind == "IDENT" and toks[nxt].text[0].isupper() or toks[nxt].text in ("dyn", "Fn", "FnMut", "FnOnce", "[", "(")):
                        return True
        # Walk back to enclosing opener
        dp = db = dc = da = 0
        k = caret_idx - 1
        while k >= 0:
            tk = toks[k].text
            if tk == ")": dp += 1
            elif tk == "(":
                if dp == 0:
                    # Check if `Fn(^T)` / `fn(^T)` / `cfn(^T)`
                    bp = prev_sig(toks, k - 1)
                    if bp >= 0 and toks[bp].text == ">":
                        # skip `<...>`
                        d2 = 0
                        m = bp
                        while m >= 0:
                            if toks[m].text == ">": d2 += 1
                            elif toks[m].text == "<":
                                d2 -= 1
                                if d2 == 0: bp = prev_sig(toks, m - 1); break
                            m -= 1
                    if bp >= 0 and toks[bp].kind == "IDENT" and toks[bp].text in CALLABLE_HEADS:
                        return True
                    # Check if tuple return type `-> (^T, U)`
                    if bp >= 0 and toks[bp].text in ("->", ":", "as", "^"):
                        return True
                    return False
                dp -= 1
            elif tk == "]": db += 1
            elif tk == "[":
                if db == 0:
                    return False  # Vector literal `[^a, ^b]` is expr!
                db -= 1
            elif tk == "}": dc += 1
            elif tk == "{":
                if dc == 0:
                    return False
                dc -= 1
            elif tk == ">": da += 1
            elif tk == "<":
                if da == 0:
                    return True  # `Option<^T>`, `Map<K, ^V>`, `Vec<^T>`
                da -= 1
            k -= 1
    if pt.text == "=":
        # `type Alias = ^T;` -> type! `x = ^v;` -> expr!
        k = prev - 1
        while k >= 0 and toks[k].text not in (";", "{", "}"):
            if toks[k].kind == "IDENT" and toks[k].text == "type":
                return True
            k -= 1
        return False
    return False


def is_unary_caret(toks: List[Tok], i: int) -> bool:
    prev = prev_sig(toks, i - 1)
    if prev < 0:
        return True
    pt = toks[prev]
    if pt.text in UNARY_CARET_PREVS:
        return True
    # `[]^T` or `[N]^T` (bracket before `^` in a type!)
    if pt.text == "]":
        # Check if `[` matching this `]` is `[]` (vec type) or `[N]` followed by `^Type`
        # Find matching `[`
        db = 0
        k = prev
        while k >= 0:
            if toks[k].text == "]": db += 1
            elif toks[k].text == "[":
                db -= 1
                if db == 0:
                    before_lb = prev_sig(toks, k - 1)
                    # If empty `[]` -> ALWAYS vector type `[]^T`!
                    if next_sig(toks, k + 1) == prev:
                        return True
                    # If `[N]` in type position (before `[` is `:`, `->`, `<`, `,`, `=`, `(`, `[`)
                    if before_lb < 0 or toks[before_lb].text in (":", "->", "<", ",", "(", "[", "!", "&", "mut", "="):
                        nxt = next_sig(toks, i + 1)
                        if nxt < n_len(toks) and (toks[nxt].kind == "IDENT" and (toks[nxt].text[0].isupper() or toks[nxt].text in ("dyn", "u8", "u16", "u32", "u64", "i8", "i16", "i32", "i64", "f32", "f64", "bool", "char", "string")) or toks[nxt].text in ("$", "[", "(")):
                            return True
                    break
            k -= 1
        return False
    # `|x| ^expr` closure parameter list closing `|`
    if pt.text == "|":
        # Walk back to matching `|` — if preceded by `[...]` or unary context, it's a closure param list!
        k = prev - 1
        while k >= 0 and toks[k].text not in (";", "{", "}"):
            if toks[k].text == "|":
                bp = prev_sig(toks, k - 1)
                if bp < 0 or toks[bp].text in UNARY_CARET_PREVS or toks[bp].text == "]":
                    return True
                break
            k -= 1
        return False
    # `x: ^T` when `^` follows `:` is already in UNARY_CARET_PREVS!
    # `if cond { ... } else ^x` (`else` already in UNARY_CARET_PREVS)
    return False


def n_len(toks: List[Tok]) -> int:
    return len(toks)


def pass_s1_box(toks: List[Tok]) -> List[Tok]:
    """S1: unary ^T -> Box<T> and unary ^x -> Box::new(x)."""
    out: List[Tok] = []
    i = 0
    n = len(toks)
    while i < n:
        if toks[i].text == "^" and is_unary_caret(toks, i):
            if is_type_position_caret(toks, i):
                end = consume_type_span(toks, i + 1)
                inner = pass_s1_box(toks[i + 1:end])
                out.extend(tokenize("Box<"))
                out.extend(inner)
                out.append(Tok("PUNCT", ">"))
                i = end
                continue
            else:
                end = consume_expr_unary_operand(toks, i + 1)
                inner = pass_s1_box(toks[i + 1:end])
                out.extend(tokenize("Box::new("))
                out.extend(strip_trivia(inner))
                out.append(Tok("PUNCT", ")"))
                i = end
                continue
        out.append(toks[i])
        i += 1
    return out


def format_str_to_fstring(fmt_tok: str, args: List[str]) -> Optional[str]:
    """Convert ("hello {} {:02x}", [a, b]) -> f"hello {a} {b:02x}"."""
    if not (fmt_tok.startswith('"') and fmt_tok.endswith('"')):
        return None
    body = fmt_tok[1:-1]
    out = ['f"']
    i = 0
    n = len(body)
    arg_i = 0
    while i < n:
        ch = body[i]
        if ch == "\\":
            if i + 1 < n:
                out.append(body[i:i + 2])
                i += 2
                continue
        if ch == "{":
            if i + 1 < n and body[i + 1] == "{":
                out.append("{{")
                i += 2
                continue
            j = body.find("}", i + 1)
            if j == -1:
                return None
            spec = body[i + 1:j]
            if arg_i >= len(args):
                return None
            a = args[arg_i].strip()
            arg_i += 1
            if spec.startswith(":"):
                out.append("{" + a + spec + "}")
            elif spec == "":
                out.append("{" + a + "}")
            else:
                return None
            i = j + 1
            continue
        if ch == "}":
            if i + 1 < n and body[i + 1] == "}":
                out.append("}}")
                i += 2
                continue
            return None
        out.append(ch)
        i += 1
    if arg_i != len(args):
        return None
    out.append('"')
    return "".join(out)


def is_obviously_text_expr(arg_toks: List[Tok], text_vars: Set[str]) -> bool:
    at = strip_trivia(arg_toks)
    if not at:
        return True
    if len(at) == 1:
        if at[0].kind in ("STR", "RAWSTR", "FSTR"):
            return True
        if at[0].kind == "IDENT" and at[0].text in text_vars:
            return True
        return False
    # Check if ends with `.to_string()` or `.text()` or `.trim()` etc.
    txt = detok(at)
    if re.search(r'\.(to_string|text|to_text_lossy|trim|to_upper|to_lower)\(\)$', txt):
        return True
    return False


def collect_local_types(toks: List[Tok], fn_ret_slice: Optional[Set[str]] = None, fn_ret_str: Optional[Set[str]] = None, fn_ret_vec_of_slice: Optional[Set[str]] = None, field_types: Optional[Dict[str, str]] = None) -> Tuple[Dict[str, str], Set[str], Set[str], Set[str]]:
    """
    Lightweight per-file / function scan of parameter & typed local annotations to guide:
      - S7: slice vs &str vs owned `.copy()`
      - S5: text vars for `println(x)`
      - S10: `&mut T` params for `mem::replace(p, v)` vs `mem::replace(&mut x, v)`
    Returns (var_kind_map, slice_vars, str_vars, mut_ref_vars).
    Note: scoped best-effort; compiler catches any remaining edge cases!
    """
    slice_vars: Set[str] = set()
    str_vars: Set[str] = set()
    mut_ref_vars: Set[str] = set()
    var_types: Dict[str, str] = {}
    vec_of_slice_vars: Set[str] = set()
    i = 0
    n = len(toks)
    while i < n:
        if toks[i].kind == "IDENT":
            c = next_sig(toks, i + 1)
            if c < n and toks[c].text == ":":
                # Check predecessor isn't `.` or struct literal field?
                # Even if struct field, wait: we want `name: &...` in params and `x: Type = ...`
                p = prev_sig(toks, i - 1)
                if p < 0 or toks[p].text in ("(", ",", "mut", "pub", ";", "{", "}"):
                    name = toks[i].text
                    ts = next_sig(toks, c + 1)
                    te = consume_type_span(toks, ts)
                    tt = detok(toks[ts:te]).strip()
                    var_types[name] = tt
                    if re.match(r'^&(?:[a-z]+\s+)?mut\s+(?!\[)', tt):
                        mut_ref_vars.add(name)
                    if re.match(r'^&(?:[a-z]+\s+)?(?:mut\s+)?\[[^\]]+\]$', tt):
                        slice_vars.add(name)
                    if re.match(r'^\[\]\s*\(?\s*&(?:[a-z]+\s+)?(?:mut\s+)?\[', tt):
                        vec_of_slice_vars.add(name)
                    if tt in ("string", "&str") or re.match(r'^&[a-z]+\s+str$', tt):
                        str_vars.add(name)
        if toks[i].kind == "IDENT":
            aeq = next_sig(toks, i + 1)
            if aeq < n and toks[aeq].text == ":=":
                rhs_s = next_sig(toks, aeq + 1)
                j = rhs_s
                dp = db = dc = 0
                while j < n:
                    tj = toks[j].text
                    if tj in ("(", "[", "{"):
                        if tj == "(": dp += 1
                        elif tj == "[": db += 1
                        else: dc += 1
                    elif tj in (")", "]", "}"):
                        if dp == 0 and db == 0 and dc == 0:
                            break
                        if tj == ")": dp = max(0, dp - 1)
                        elif tj == "]": db = max(0, db - 1)
                        else: dc = max(0, dc - 1)
                    elif tj == ";" and dp == 0 and db == 0 and dc == 0:
                        break
                    j += 1
                rhs = detok(toks[rhs_s:j]).strip()
                mcall = re.match(r'^(?:[A-Za-z_][A-Za-z0-9_]*::)*([A-Za-z_][A-Za-z0-9_]*)\s*\(', rhs) if rhs.endswith(")") else None
                mqual = re.match(r'^((?:[A-Za-z_][A-Za-z0-9_]*::)+[A-Za-z_][A-Za-z0-9_]*)\s*\(', rhs) if rhs.endswith(")") else None
                mmeth = re.search(r'\.([A-Za-z_][A-Za-z0-9_]*)\s*\([^()]*\)$', rhs) if rhs.endswith(")") else None
                call_nm = mmeth.group(1) if mmeth is not None else (mcall.group(1) if mcall is not None else None)
                qual_nm = mqual.group(1) if mqual is not None else None
                call_in = lambda names: call_nm is not None and names and (call_nm in names or (qual_nm is not None and qual_nm in names))
                if (
                    rhs.startswith("@embed(")
                    or re.search(r'\.bytes\(\)$', rhs)
                    or re.search(r'\.as_slice\(\)$', rhs)
                    or re.search(r'\.trim(?:_start|_end)?\(\)$', rhs)
                    or (rhs.endswith("]") and ".." in rhs and not rhs.endswith(".to_vec()") and not rhs.endswith(".to_string()"))
                    or (call_nm is not None and fn_ret_slice and call_in(fn_ret_slice))
                ):
                    if not (rhs.startswith('"') or rhs.startswith('f"')):
                        slice_vars.add(toks[i].text)
                elif (
                    (rhs.startswith('"') and not rhs.endswith('.copy()'))
                    or rhs.startswith('f"')
                    or rhs.endswith(".to_string()")
                    or rhs.endswith(".to_text_lossy()")
                    or (call_nm is not None and fn_ret_str and call_in(fn_ret_str))
                ):
                    str_vars.add(toks[i].text)
                elif call_nm is not None and fn_ret_vec_of_slice and call_in(fn_ret_vec_of_slice):
                    vec_of_slice_vars.add(toks[i].text)
        if toks[i].kind == "IDENT" and toks[i].text == "for":
            v1 = next_sig(toks, i + 1)
            if v1 < n and toks[v1].kind == "IDENT":
                elem_tok = v1
                in_k = next_sig(toks, v1 + 1)
                if in_k < n and toks[in_k].text == ",":
                    v2 = next_sig(toks, in_k + 1)
                    if v2 < n and toks[v2].kind == "IDENT":
                        elem_tok = v2
                        in_k = next_sig(toks, v2 + 1)
                if in_k < n and toks[in_k].text == "in":
                    # Scan iterable expression up to `{`
                    it_s = next_sig(toks, in_k + 1)
                    it_e = it_s
                    while it_e < n and toks[it_e].text != "{":
                        it_e += 1
                    it_txt = detok(toks[it_s:it_e]).strip()
                    if re.search(r'\.(?:split_whitespace|split_byte|split|lines|chunks|windows)\s*\(', it_txt):
                        # If receiver is a known str var, element is &str; otherwise &[u8] slice!
                        mrecv = re.match(r'^([A-Za-z_][A-Za-z0-9_]*)\.', it_txt)
                        if mrecv and mrecv.group(1) in str_vars and ".bytes()" not in it_txt:
                            str_vars.add(toks[elem_tok].text)
                        else:
                            slice_vars.add(toks[elem_tok].text)
                    else:
                        mit = re.match(r'^&?(?:mut\s+)?(?:[A-Za-z_][A-Za-z0-9_]*\.)*([A-Za-z_][A-Za-z0-9_]*)$', it_txt)
                        if mit:
                            it_var = mit.group(1)
                            if it_var in vec_of_slice_vars:
                                slice_vars.add(toks[elem_tok].text)
                            elif it_var in var_types or (field_types and it_var in field_types):
                                _it_ty = var_types.get(it_var) or (field_types.get(it_var, "") if field_types else "")
                                m_elem = re.match(r'^(?:&(?:[a-z]+\s+)?(?:mut\s+)?)?\[\]\s*(.+)$|^&(?:[a-z]+\s+)?(?:mut\s+)?\[([^\]]+)\]$', _it_ty)
                                if m_elem:
                                    ety = (m_elem.group(1) or m_elem.group(2) or "").strip()
                                    if ety:
                                        var_types[toks[elem_tok].text] = ety
        i += 1
    return var_types, slice_vars, str_vars, mut_ref_vars



def collect_fn_scopes(toks: List[Tok], fn_ret_slice: Optional[Set[str]] = None, fn_ret_str: Optional[Set[str]] = None, fn_ret_vec_of_slice: Optional[Set[str]] = None, field_types: Optional[Dict[str, str]] = None) -> List[Tuple[int, int, Dict[str, str], Set[str], Set[str]]]:
    """Per-function (body_start, body_end, var_types, slice_vars, str_vars) scopes."""
    scopes: List[Tuple[int, int, Dict[str, str], Set[str], Set[str]]] = []
    n = len(toks)
    fi = 0
    while fi < n:
        if toks[fi].kind == "IDENT" and toks[fi].text == "fn":
            lp = next_sig(toks, fi + 1)
            while lp < n and toks[lp].text not in ("(", "{", ";"):
                if toks[lp].text == "<":
                    ge = find_matching(toks, lp, "<", ">")
                    lp = ge + 1 if ge != -1 else lp + 1
                else:
                    lp += 1
            if lp < n and toks[lp].text == "(":
                rp = find_matching(toks, lp, "(", ")")
                if rp != -1:
                    bi = rp + 1
                    while bi < n and toks[bi].text not in ("{", ";"):
                        bi += 1
                    if bi < n and toks[bi].text == "{":
                        be = find_matching(toks, bi, "{", "}")
                        if be != -1:
                            vt, sv, stv, _ = collect_local_types(toks[lp:be + 1], fn_ret_slice, fn_ret_str, fn_ret_vec_of_slice, field_types)
                            scopes.append((bi, be, vt, sv, stv))
        fi += 1
    return scopes

def lookup_scope(scopes, pos: int, fallback):
    for b0, b1, vt, sv, stv in reversed(scopes):
        if b0 <= pos <= b1:
            return vt, sv, stv
    return fallback

def pass_s5_print_fmt(toks: List[Tok]) -> List[Tok]:
    """S5: println/print/write_fmt format args -> f-strings, and non-text single-arg println(x) -> println(f"{x}")."""
    _, _, str_vars, _ = collect_local_types(toks)
    out: List[Tok] = []
    i = 0
    n = len(toks)
    while i < n:
        if toks[i].kind == "IDENT" and toks[i].text in ("print", "println", "write_fmt"):
            name = toks[i].text
            prev = prev_sig(toks, i - 1)
            # `write_fmt` is always a method (`out.write_fmt(...)`); `print`/`println` are free calls (not `foo.println` or `fn println`)
            is_method = prev >= 0 and toks[prev].text == "."
            is_qualified = prev >= 0 and toks[prev].text == "::"
            is_def = prev >= 0 and toks[prev].text == "fn"
            if is_qualified:
                out.append(toks[i])
                i += 1
                continue
            if is_def:
                out.append(toks[i])
                i += 1
                continue
            if (name == "write_fmt" and is_method) or (name in ("print", "println") and not is_method):
                lp = next_sig(toks, i + 1)
                if lp < n and toks[lp].text == "(":
                    rp = find_matching(toks, lp, "(", ")")
                    if rp != -1:
                        args = split_top_level(toks, lp + 1, rp, ",")
                        # Strip trailing empty if trailing comma
                        if args and not strip_trivia(args[-1]):
                            args = args[:-1]
                        if len(args) >= 2:
                            a0 = strip_trivia(args[0])
                            if len(a0) == 1 and a0[0].kind == "STR":
                                arg_strs = [detok(strip_trivia(pass_s5_print_fmt(a))) for a in args[1:]]
                                fstr = format_str_to_fstring(a0[0].text, arg_strs)
                                if fstr is not None:
                                    out.append(toks[i])
                                    out.append(Tok("PUNCT", "("))
                                    out.extend(tokenize(fstr))
                                    out.append(Tok("PUNCT", ")"))
                                    i = rp + 1
                                    continue
                        elif len(args) == 1 and name in ("print", "println"):
                            a0 = strip_trivia(args[0])
                            if a0 and not is_obviously_text_expr(a0, str_vars):
                                # Only keep bare string literals and f-strings as-is; wrap everything else in f"{...}"!
                                # Note: println(f"{s}") works identically for string, &str, u64, bool, char, Debug!
                                inner = detok(strip_trivia(pass_s5_print_fmt(a0)))
                                # Don't double-wrap if already f"..." or "..."
                                out.append(toks[i])
                                out.append(Tok("PUNCT", "("))
                                out.extend(tokenize(f'f"{{{inner}}}"'))
                                out.append(Tok("PUNCT", ")"))
                                i = rp + 1
                                continue
        out.append(toks[i])
        i += 1
    return out


def pass_s7_copy_text(toks: List[Tok], proj_ret_slice: Optional[Set[str]] = None, proj_ret_str: Optional[Set[str]] = None, proj_ret_vec_of_slice: Optional[Set[str]] = None) -> List[Tok]:
    """
    S7:
      .copy().text() -> .to_string()
      .text() -> .to_string()
      .copy() -> .to_vec() on slices/subslice/b"...", .bytes().to_vec() on &str/"...", .clone() on owned values.
    """
    # Fast early exit when file has no `.copy()` or `.text()` call.
    if not any(t.kind == "IDENT" and t.text in ("copy", "text") for t in toks):
        return toks
    str_fields: Set[str] = set()
    fn_ret_slice: Set[str] = set(proj_ret_slice) if proj_ret_slice else set()
    fn_ret_str: Set[str] = set(proj_ret_str) if proj_ret_str else set()
    _full_src_s7 = detok(toks)
    def _var_decl_ret(base: str) -> str:
        """Return 'string' | '&str' | 'slice' for a local `base := fn(...)` whose fn result is one."""
        m = re.search(r'\b' + re.escape(base) + r'\s*:=\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(', _full_src_s7)
        if not m:
            return ""
        fnm = m.group(1)
        fm = re.search(r'\bfn\s+' + re.escape(fnm) + r'\b[^{;]*->\s*([^\n{;]+)', _full_src_s7)
        if not fm:
            return ""
        rt = fm.group(1).strip()
        if "string" in rt:
            return "string"
        if "str" in rt:
            return "&str"
        if rt.startswith("&") and "[" in rt:
            return "slice"
        return ""
    def _is_str_ref_type(vt: str) -> bool:
        return bool(re.search(r'&\s*(?:[a-z]+\s+)?(?:mut\s+)?str\s*$', vt))
    def _clone_repl_for_slice_base(bn: str) -> str:
        vt = var_types.get(bn, "")
        dr = _var_decl_ret(bn)
        if vt == "" and bn in str_vars:
            vt = "string"
        if "string" in vt or dr == "string":
            return "to_string"
        if _is_str_ref_type(vt) or dr == "&str":
            return "to_string"
        if bn in slice_vars or (vt.startswith("&") and "[" in vt) or dr == "slice":
            return "to_vec"
        if vt.startswith("[]"):
            return "to_vec"
        return "to_vec"
    # Only struct field declarations count; a local/parameter `path: &str` must not classify `e.path`.
    for _sf in re.finditer(r"\bstruct\s+[A-Za-z_][A-Za-z0-9_]*(?:<[^{]*>)?\s*\{([^}]*)\}", _full_src_s7, re.S):
        for _fm in re.finditer(r"\b([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(?:string|&(?:[a-z]+\s+)?str)\b", _sf.group(1)):
            str_fields.add(_fm.group(1))
    for _cm in re.finditer(r"\b([A-Za-z_][A-Za-z0-9_]*)\.is_char_boundary\s*\(", _full_src_s7):
        str_fields.add(_cm.group(1))
    # A name also declared as bytes is ambiguous between sizeofs; lossy `to_text_lossy()` is right for both.
    _byte_decl = set()
    for _bm in re.finditer(r"\b([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(?:\[\]u8|u8\[\]|&(?:[a-z]+\s+)?(?:mut\s+)?\[u8\])", _full_src_s7):
        _byte_decl.add(_bm.group(1))
    str_fields -= _byte_decl
    fn_ret_vec_of_slice: Set[str] = set(proj_ret_vec_of_slice) if proj_ret_vec_of_slice else set()
    for _rm in re.finditer(r"\bfn\s+([A-Za-z_][A-Za-z0-9_]*)\b[^{;]*->\s*&(?:[a-z]+\s+)?(?:mut\s+)?(\[|str\b)", _full_src_s7):
        if _rm.group(2) == "[":
            fn_ret_slice.add(_rm.group(1))
        else:
            fn_ret_str.add(_rm.group(1))
    for _vm in re.finditer(r"\bfn\s+([A-Za-z_][A-Za-z0-9_]*)\b[^{;]*->\s*\[\]\s*\(?\s*&(?:[a-z]+\s+)?(?:mut\s+)?\[", _full_src_s7):
        fn_ret_vec_of_slice.add(_vm.group(1))
    has_user_fn_text = bool(re.search(r"\bfn\s+text\s*[(<]", _full_src_s7))
    # Track per-function local annotations accurately by walking function scopes!
    g_var_types, g_slice_vars, g_str_vars, _ = collect_local_types(toks, fn_ret_slice, fn_ret_str, fn_ret_vec_of_slice)
    fn_scopes = collect_fn_scopes(toks, fn_ret_slice, fn_ret_str, fn_ret_vec_of_slice, g_var_types)
    user_text_types: Set[str] = set()
    user_copy_types: Set[str] = set()
    for ki in range(len(toks)):
        if toks[ki].kind == "IDENT" and toks[ki].text == "impl":
            bi = next_sig(toks, ki + 1)
            tname = None
            while bi < len(toks) and toks[bi].text != "{":
                if toks[bi].kind == "IDENT" and toks[bi].text[0].isupper():
                    tname = toks[bi].text
                bi += 1
            if tname and bi < len(toks) and toks[bi].text == "{":
                be = find_matching(toks, bi, "{", "}")
                if be != -1:
                    for kj in range(bi + 1, be):
                        if toks[kj].kind == "IDENT" and toks[kj].text == "fn":
                            nm = next_sig(toks, kj + 1)
                            if nm < be and toks[nm].text == "text":
                                user_text_types.add(tname)
                            elif nm < be and toks[nm].text == "copy":
                                user_copy_types.add(tname)
    fn_ret_user_text: Set[str] = set()
    if user_text_types:
        _ut_alt = "|".join(re.escape(u) for u in sorted(user_text_types))
        for _um in re.finditer(rf"\bfn\s+([A-Za-z_][A-Za-z0-9_]*)\b[^\n{{;]*->[^\n{{;]*\b(?:{_ut_alt})\b", _full_src_s7):
            fn_ret_user_text.add(_um.group(1))
    out: List[Tok] = []
    i = 0
    n = len(toks)
    while i < n:
        if toks[i].text == ".":
            m = next_sig(toks, i + 1)
            if m < n and toks[m].kind == "IDENT" and toks[m].text == "clone":
                var_types, slice_vars, str_vars = lookup_scope(fn_scopes, i, (g_var_types, g_slice_vars, g_str_vars))
                lp_c = next_sig(toks, m + 1)
                rp_c = next_sig(toks, lp_c + 1) if (lp_c < n and toks[lp_c].text == "(") else -1
                if rp_c != -1 and rp_c < n and toks[rp_c].text == ")":
                    p_c = prev_sig(out, len(out) - 1)
                    mut_r = ""
                    if p_c >= 0:
                        pt_c = out[p_c]
                        if pt_c.kind == "BSTR":
                            mut_r = "to_vec"
                        elif pt_c.kind in ("STR", "RAWSTR", "FSTR"):
                            mut_r = "to_string"
                        elif pt_c.kind == "IDENT":
                            before_c = prev_sig(out, p_c - 1)
                            if before_c < 0 or out[before_c].text != ".":
                                vt_c = var_types.get(pt_c.text, "")
                                if pt_c.text in slice_vars or (vt_c.startswith("&") and "[" in vt_c):
                                    mut_r = "to_vec"
                                elif _is_str_ref_type(vt_c):
                                    mut_r = "to_string"
                                else:
                                    dr_c = _var_decl_ret(pt_c.text)
                                    if dr_c in ("&str", "slice"):
                                        mut_r = "to_string" if dr_c == "&str" else "to_vec"
                        elif pt_c.text == "]":
                            lb_c = -1
                            db_c = 0
                            k_c = p_c
                            while k_c >= 0:
                                if out[k_c].text == "]":
                                    db_c += 1
                                elif out[k_c].text == "[":
                                    db_c -= 1
                                    if db_c == 0:
                                        lb_c = k_c
                                        break
                                k_c -= 1
                            if lb_c > 0 and any(t.text == ".." for t in out[lb_c + 1:p_c]):
                                base_c = prev_sig(out, lb_c - 1)
                                if base_c >= 0 and out[base_c].kind == "IDENT":
                                    mut_r = _clone_repl_for_slice_base(out[base_c].text)
                        elif pt_c.text == ")":
                            lp_r = -1
                            dp = 0
                            k_c = p_c
                            while k_c >= 0:
                                if out[k_c].text == ")":
                                    dp += 1
                                elif out[k_c].text == "(":
                                    dp -= 1
                                    if dp == 0:
                                        lp_r = k_c
                                        break
                                k_c -= 1
                            if lp_r > 0:
                                fn_idx = prev_sig(out, lp_r - 1)
                                if fn_idx >= 0 and out[fn_idx].kind == "IDENT":
                                    fnm_c = out[fn_idx].text
                                    fm_c = re.search(r'\bfn\s+' + re.escape(fnm_c) + r'\b[^{;]*->\s*([^\n{;]+)', _full_src_s7)
                                    if fm_c:
                                        rt_c = fm_c.group(1).strip()
                                        if "string" in rt_c:
                                            pass
                                        elif "str" in rt_c:
                                            mut_r = "to_string"
                                        elif rt_c.startswith("&") and "[" in rt_c:
                                            mut_r = "to_vec"
                                        elif rt_c.startswith("[]"):
                                            pass
                    if mut_r != "":
                        out.append(Tok("PUNCT", "."))
                        out.extend(tokenize(mut_r))
                        out.append(Tok("PUNCT", "("))
                        out.append(Tok("PUNCT", ")"))
                        i = rp_c + 1
                        continue
            if m < n and toks[m].kind == "IDENT" and toks[m].text in ("copy", "text"):
                lp = next_sig(toks, m + 1)
                if lp < n and toks[lp].text == "(":
                    rp = next_sig(toks, lp + 1)
                    if rp < n and toks[rp].text == ")":
                        var_types, slice_vars, str_vars = lookup_scope(fn_scopes, i, (g_var_types, g_slice_vars, g_str_vars))
                        if toks[m].text == "copy":
                            # Check for `.copy().text()`
                            d2 = next_sig(toks, rp + 1)
                            if d2 < n and toks[d2].text == ".":
                                m2 = next_sig(toks, d2 + 1)
                                if m2 < n and toks[m2].kind == "IDENT" and toks[m2].text == "text":
                                    lp2 = next_sig(toks, m2 + 1)
                                    rp2 = next_sig(toks, lp2 + 1) if (lp2 < n and toks[lp2].text == "(") else -1
                                    if rp2 != -1 and rp2 < n and toks[rp2].text == ")":
                                        p_ct = prev_sig(out, len(out) - 1)
                                        is_ct_text = p_ct >= 0 and (out[p_ct].kind in ("STR", "RAWSTR", "FSTR") or (out[p_ct].kind == "IDENT" and out[p_ct].text in str_vars))
                                        out.append(Tok("PUNCT", "."))
                                        out.append(Tok("IDENT", "to_string" if is_ct_text else "to_text_lossy"))
                                        out.append(Tok("PUNCT", "("))
                                        out.append(Tok("PUNCT", ")"))
                                        i = rp2 + 1
                                        continue
                            # Decide `.to_vec()` vs `.bytes().to_vec()` vs `.clone()` from receiver in `out`!
                            p = prev_sig(out, len(out) - 1)
                            # Unwrap parenthesized expression `(expr).copy()` (not a function call `f(...).copy()`!)
                            while p >= 0 and out[p].text == ")":
                                lp_u = -1
                                dp_u = 0
                                k_u = p
                                while k_u >= 0:
                                    if out[k_u].text == ")": dp_u += 1
                                    elif out[k_u].text == "(":
                                        dp_u -= 1
                                        if dp_u == 0: lp_u = k_u; break
                                    k_u -= 1
                                before_lp_u = prev_sig(out, lp_u - 1) if lp_u > 0 else -1
                                if lp_u != -1 and (before_lp_u < 0 or out[before_lp_u].kind != "IDENT" or out[before_lp_u].text in ("return", "if", "while", "match", "in", "else", "break")):
                                    p = prev_sig(out, p - 1)
                                    continue
                                break
                            if user_copy_types and p >= 0:
                                _rec_is_ucopy = False
                                if out[p].text == "self":
                                    _rec_is_ucopy = True
                                elif out[p].kind == "IDENT":
                                    _uc_alt = "|".join(re.escape(u) for u in sorted(user_copy_types))
                                    _before_uc = prev_sig(out, p - 1)
                                    if _before_uc >= 0 and out[_before_uc].text == ".":
                                        # Field access `obj.field.copy()`: only preserve when `field` is declared with a user_copy_type.
                                        if re.search(rf'\b{re.escape(out[p].text)}\s*:\s*[^,;\)\}}\n]*\b(?:{_uc_alt})\b', _full_src_s7):
                                            _rec_is_ucopy = True
                                    else:
                                        _rty = var_types.get(out[p].text, "")
                                        if any(uc in _rty for uc in user_copy_types):
                                            _rec_is_ucopy = True
                                        elif out[p].text not in slice_vars and out[p].text not in str_vars and _rty == "":
                                            _scope_src_c = _full_src_s7
                                            for _b0, _b1, _vt, _sv, _stv in reversed(fn_scopes):
                                                if _b0 <= i <= _b1:
                                                    _scope_src_c = detok(toks[_b0:_b1 + 1])
                                                    break
                                            if re.search(rf'\b{re.escape(out[p].text)}\s*:=[^;]*\b(?:{_uc_alt})\b', _scope_src_c):
                                                _rec_is_ucopy = True
                                elif out[p].text == "]":
                                    # e.g. `snapshot.corpses[index].copy()` in a file with user_copy_types
                                    _lb_c = -1; _db_c = 0; _kc = p
                                    while _kc >= 0:
                                        if out[_kc].text == "]": _db_c += 1
                                        elif out[_kc].text == "[":
                                            _db_c -= 1
                                            if _db_c == 0: _lb_c = _kc; break
                                        _kc -= 1
                                    if _lb_c != -1 and not any(t.text == ".." for t in out[_lb_c + 1:p]):
                                        _rec_is_ucopy = True
                                if _rec_is_ucopy:
                                    out.append(toks[i])
                                    i += 1
                                    continue
                            repl_method = "clone"
                            if p >= 0:
                                pt = out[p]
                                if pt.kind == "BSTR":
                                    repl_method = "to_vec"
                                elif pt.kind in ("STR", "RAWSTR", "FSTR"):
                                    repl_method = "bytes().to_vec"
                                elif pt.text == "]":
                                    # Check if subslice `x[a..b]` or `x[..]` vs index `x[i]`!
                                    lb = -1
                                    db = 0
                                    k = p
                                    while k >= 0:
                                        if out[k].text == "]": db += 1
                                        elif out[k].text == "[":
                                            db -= 1
                                            if db == 0: lb = k; break
                                        k -= 1
                                    if lb != -1 and any(t.text == ".." for t in out[lb + 1:p]):
                                        base_i0 = prev_sig(out, lb - 1)
                                        if base_i0 >= 0 and out[base_i0].kind == "IDENT":
                                            repl_method = _clone_repl_for_slice_base(out[base_i0].text)
                                        else:
                                            repl_method = "to_vec"
                                elif pt.text == ")":
                                    # Check `.bytes().copy()` / `.as_slice().copy()` / `.slice(...).copy()`
                                    lp_r = -1
                                    dp = 0
                                    k = p
                                    while k >= 0:
                                        if out[k].text == ")": dp += 1
                                        elif out[k].text == "(":
                                            dp -= 1
                                            if dp == 0: lp_r = k; break
                                        k -= 1
                                    if lp_r > 0:
                                        fn_idx = prev_sig(out, lp_r - 1)
                                        if fn_idx >= 0 and out[fn_idx].kind == "IDENT":
                                            # Build the qualified name for `module::fn(...)` receivers.
                                            fn_name = out[fn_idx].text
                                            sep_idx = prev_sig(out, fn_idx - 1)
                                            if sep_idx >= 0 and out[sep_idx].text == "::":
                                                mod_idx = prev_sig(out, sep_idx - 1)
                                                if mod_idx >= 0 and out[mod_idx].kind == "IDENT":
                                                    fn_name = f"{out[mod_idx].text}::{fn_name}"
                                            if fn_name in ("bytes", "as_slice", "as_bytes", "as_mut_slice", "embed", "trim", "trim_start", "trim_end", "view", "path") or fn_name in fn_ret_slice or fn_name in fn_ret_vec_of_slice:
                                                repl_method = "to_vec"
                                            elif fn_name in fn_ret_str:
                                                repl_method = "bytes().to_vec"
                                elif pt.kind == "IDENT":
                                    # Check it's a bare local (not `obj.field`!)
                                    before_id = prev_sig(out, p - 1)
                                    if before_id < 0 or out[before_id].text != ".":
                                        if pt.text in slice_vars:
                                            repl_method = "to_vec"
                                        elif pt.text in str_vars and var_types.get(pt.text, "").startswith("&"):
                                            repl_method = "bytes().to_vec"
                            out.append(Tok("PUNCT", "."))
                            out.extend(tokenize(repl_method))
                            out.append(Tok("PUNCT", "("))
                            out.append(Tok("PUNCT", ")"))
                            i = rp + 1
                            continue
                        else:
                            # Preserve user-defined `.text()` methods:
                            # (a) `self.text()` when file defines `fn text(`
                            # (b) `x.text().to_string()` / `x.text().to_text_lossy()` (method returning &[u8]/&str)
                            p_rec = prev_sig(out, len(out) - 1)
                            d_next = next_sig(toks, rp + 1)
                            m_next = next_sig(toks, d_next + 1) if (d_next < n and toks[d_next].text == ".") else -1
                            rec_is_user_text_struct = False
                            if p_rec >= 0 and out[p_rec].kind == "IDENT" and user_text_types:
                                rty = var_types.get(out[p_rec].text, "")
                                if any(ut in rty for ut in user_text_types):
                                    rec_is_user_text_struct = True
                                elif out[p_rec].text not in slice_vars and out[p_rec].text not in str_vars and rty == "":
                                    _ut_and_fns = sorted(user_text_types | fn_ret_user_text)
                                    _scope_src = _full_src_s7
                                    for _b0, _b1, _vt, _sv, _stv in reversed(fn_scopes):
                                        if _b0 <= i <= _b1:
                                            _scope_src = detok(toks[_b0:_b1 + 1])
                                            break
                                    if re.search(rf'\b{re.escape(out[p_rec].text)}\s*:=[^;]*\b(?:{"|".join(re.escape(u) for u in _ut_and_fns)})\b', _scope_src):
                                        rec_is_user_text_struct = True
                            is_user_text_method = (
                                (p_rec >= 0 and out[p_rec].text == "self" and has_user_fn_text)
                                or rec_is_user_text_struct
                                or (d_next < n and toks[d_next].text in ("?", "??"))
                                or (m_next != -1 and m_next < n and toks[m_next].text in ("to_string", "to_text_lossy", "copy"))
                            )
                            if is_user_text_method:
                                out.append(toks[i])
                                i += 1
                                continue
                            # Decide `.to_string()` (string literal / &str / string) vs `.to_text_lossy()` (bytes []u8 / &[u8])
                            is_text_rec = False
                            if p_rec >= 0:
                                pr = out[p_rec]
                                if pr.kind in ("STR", "RAWSTR", "FSTR"):
                                    is_text_rec = True
                                elif pr.kind == "IDENT":
                                    before_pr = prev_sig(out, p_rec - 1)
                                    if (before_pr < 0 or out[before_pr].text != ".") and pr.text in str_vars:
                                        is_text_rec = True
                                    elif before_pr >= 0 and out[before_pr].text == "." and pr.text in str_fields:
                                        is_text_rec = True
                                elif pr.text == "]":
                                    lb = -1; db = 0; k = p_rec
                                    while k >= 0:
                                        if out[k].text == "]": db += 1
                                        elif out[k].text == "[":
                                            db -= 1
                                            if db == 0: lb = k; break
                                        k -= 1
                                    if lb > 0:
                                        base_i = prev_sig(out, lb - 1)
                                        if base_i >= 0 and out[base_i].kind == "IDENT":
                                            bn = out[base_i].text
                                            if bn not in slice_vars and (bn in str_vars or bn in str_fields):
                                                is_text_rec = True
                            out.append(Tok("PUNCT", "."))
                            out.append(Tok("IDENT", "to_string" if is_text_rec else "to_text_lossy"))
                            out.append(Tok("PUNCT", "("))
                            out.append(Tok("PUNCT", ")"))
                            i = rp + 1
                            continue
        out.append(toks[i])
        i += 1
    return out


RECEIVER_STOP_WORDS = {
    "in", "return", "match", "if", "while", "for", "else", "mut", "move", "where",
    "break", "continue", "as", "const", "static", "pub", "fn", "use", "type", "enum",
    "struct", "impl", "interface", "loop", "unsafe", "defer", "errdefer",
}
def extract_receiver_start(out: List[Tok]) -> int:
    """Given `out` ending right before `.replace(v)`, find the start index in `out` of the receiver expression."""
    p = prev_sig(out, len(out) - 1)
    if p < 0:
        return len(out)
    while p >= 0:
        t = out[p]
        if t.text == ")":
            # Matching `(`
            dp = 0
            k = p
            while k >= 0:
                if out[k].text == ")": dp += 1
                elif out[k].text == "(":
                    dp -= 1
                    if dp == 0: p = k; break
                k -= 1
            p2 = prev_sig(out, p - 1)
            if p2 >= 0 and ((out[p2].kind == "IDENT" and out[p2].text not in RECEIVER_STOP_WORDS) or out[p2].text in (")", "]")):
                p = p2
                continue
            return p
        elif t.text == "]":
            db = 0
            k = p
            while k >= 0:
                if out[k].text == "]": db += 1
                elif out[k].text == "[":
                    db -= 1
                    if db == 0: p = k; break
                k -= 1
            p2 = prev_sig(out, p - 1)
            if p2 >= 0 and ((out[p2].kind == "IDENT" and out[p2].text not in RECEIVER_STOP_WORDS) or out[p2].text in (")", "]")):
                p = p2
                continue
            return p
        elif t.text == ".*":
            p2 = prev_sig(out, p - 1)
            if p2 >= 0:
                p = p2
                continue
            return p
        elif t.kind in ("IDENT", "NUM"):
            p2 = prev_sig(out, p - 1)
            if p2 >= 0 and out[p2].text == ".":
                p3 = prev_sig(out, p2 - 1)
                if p3 >= 0:
                    p = p3
                    continue
            return p
        else:
            return p + 1
    return 0


def pass_s10_replace(toks: List[Tok], compiler_mode: bool) -> Tuple[List[Tok], bool]:
    """S10: 1-arg x.replace(v) -> mem::replace(&mut x, v) (or types::replace in --compiler-mode)."""
    # Compute per-function &mut parameter spans so a local `mut x := ...` in one function
    # is never confused with a `x: &mut T` parameter in another function.
    fn_mut_ref_spans: List[Tuple[int, int, Set[str]]] = []
    n_tok = len(toks)
    fi = 0
    while fi < n_tok:
        if toks[fi].kind == "IDENT" and toks[fi].text == "fn":
            lp = next_sig(toks, fi + 1)
            while lp < n_tok and toks[lp].text not in ("(", "{", ";"):
                if toks[lp].text == "<":
                    ge = find_matching(toks, lp, "<", ">")
                    lp = ge + 1 if ge != -1 else lp + 1
                else:
                    lp += 1
            if lp < n_tok and toks[lp].text == "(":
                rp = find_matching(toks, lp, "(", ")")
                if rp != -1:
                    f_mrefs: Set[str] = set()
                    pi = lp + 1
                    while pi < rp:
                        if toks[pi].kind == "IDENT":
                            cl = next_sig(toks, pi + 1)
                            if cl < rp and toks[cl].text == ":":
                                t1 = next_sig(toks, cl + 1)
                                if t1 < rp and toks[t1].text == "&":
                                    t2 = next_sig(toks, t1 + 1)
                                    t3 = next_sig(toks, t2 + 1) if t2 < rp else rp
                                    if (t2 < rp and toks[t2].text == "mut") or (t3 < rp and toks[t3].text == "mut"):
                                        f_mrefs.add(toks[pi].text)
                        pi += 1
                    # Find function body `{ ... }`
                    bi = rp + 1
                    while bi < n_tok and toks[bi].text not in ("{", ";"):
                        bi += 1
                    if bi < n_tok and toks[bi].text == "{":
                        be = find_matching(toks, bi, "{", "}")
                        if be != -1:
                            fn_mut_ref_spans.append((bi, be, f_mrefs))
        fi += 1
    def is_mut_ref_at(pos: int, name: str) -> bool:
        for b0, b1, sset in reversed(fn_mut_ref_spans):
            if b0 <= pos <= b1:
                return name in sset
        return False
    used_mem = False
    fn_name = "types::replace" if compiler_mode else "mem::replace"
    out: List[Tok] = []
    i = 0
    n = len(toks)
    while i < n:
        if toks[i].text == ".":
            m = next_sig(toks, i + 1)
            if m < n and toks[m].kind == "IDENT" and toks[m].text == "replace":
                lp = next_sig(toks, m + 1)
                if lp < n and toks[lp].text == "(":
                    rp = find_matching(toks, lp, "(", ")")
                    if rp != -1:
                        args = split_top_level(toks, lp + 1, rp, ",")
                        non_empty = [a for a in args if strip_trivia(a)]
                        if len(non_empty) == 1:
                            # 1-arg `.replace(v)`!
                            rec_start = extract_receiver_start(out)
                            rec_toks = strip_trivia(out[rec_start:])
                            # Recursively convert inside arg!
                            arg_toks, sub_used = pass_s10_replace(strip_trivia(non_empty[0]), compiler_mode)
                            if sub_used:
                                used_mem = True
                            # Decide `mem::replace(r, v)` vs `mem::replace(&mut x, v)`
                            rec_text = detok(rec_toks).strip()
                            if len(rec_toks) == 1 and rec_toks[0].kind == "IDENT" and (is_mut_ref_at(i, rec_toks[0].text) or rec_toks[0].text == "self"):
                                dst_str = rec_toks[0].text
                            elif rec_text.startswith("(&mut ") and rec_text.endswith(")"):
                                dst_str = rec_text[1:-1]
                            else:
                                dst_str = "&mut " + rec_text
                            root_id = rec_toks[0].text if (rec_toks and rec_toks[0].kind == "IDENT") else ""
                            arg_mentions_root = bool(root_id) and any((t.kind == "IDENT" and t.text == root_id) or (t.kind == "FSTR" and re.search(rf"\b{re.escape(root_id)}\b", t.text)) for t in arg_toks)
                            # Preserve leading whitespace before rec_start
                            del out[rec_start:]
                            ns = next_sig(toks, rp + 1)
                            stmt_end = ns < n and toks[ns].text == ";"
                            consumed_semi = False
                            if arg_mentions_root:
                                if stmt_end:
                                    # A statement block produces no value; consume its `;` (Grail has no empty statement).
                                    out.extend(tokenize(f"{{ __p2_r := {detok(arg_toks)}; {fn_name}({dst_str}, __p2_r); }}"))
                                    consumed_semi = True
                                else:
                                    out.extend(tokenize(f"{{ __p2_r := {detok(arg_toks)}; {fn_name}({dst_str}, __p2_r) }}"))
                            else:
                                out.extend(tokenize(f"{fn_name}({dst_str}, {detok(arg_toks)})"))
                            used_mem = True
                            i = (ns + 1) if consumed_semi else (rp + 1)
                            continue
        out.append(toks[i])
        i += 1
    return out, used_mem


def pass_s11_pow(toks: List[Tok]) -> List[Tok]:
    """
    S11: Convert `lhs ** rhs` (right-associative: `a ** b ** c` -> `a.pow(b.pow(c))`)
    and `lhs **= rhs` -> `lhs = lhs.pow(rhs)`.
    Leave raw pointer-to-pointer `**T` untouched.
    """
    out: List[Tok] = []
    i = 0
    n = len(toks)
    def parse_pow_rhs(start_idx: int) -> Tuple[List[Tok], int]:
        rhs_start = next_sig(toks, start_idx)
        if rhs_start >= n:
            return [], n
        rhs_end = consume_expr_unary_operand(toks, rhs_start)
        rhs_toks = strip_trivia(toks[rhs_start:rhs_end])
        nxt = next_sig(toks, rhs_end)
        if nxt < n and toks[nxt].text == "**":
            inner_rhs, end2 = parse_pow_rhs(nxt + 1)
            if inner_rhs:
                combined = tokenize(f"{detok(rhs_toks)}.pow({detok(inner_rhs)})")
                return combined, end2
        return rhs_toks, rhs_end

    while i < n:
        if toks[i].text in ("**", "**="):
            prev_i = prev_sig(out, len(out) - 1)
            is_bin = prev_i >= 0 and (
                out[prev_i].kind in ("IDENT", "NUM", "INT", "FLOAT", "CHAR")
                or out[prev_i].text in (")", "]")
            ) and not (out[prev_i].kind == "IDENT" and out[prev_i].text in (
                "fn", "return", "let", "mut", "const", "static", "pub", "as", "in", "if", "else", "while", "for", "match"
            ))
            if is_bin:
                rec_start = extract_receiver_start(out)
                lhs_toks = strip_trivia(out[rec_start:])
                rhs_toks, rhs_end = parse_pow_rhs(i + 1)
                if lhs_toks and rhs_toks:
                    del out[rec_start:]
                    lhs_s = detok(lhs_toks)
                    rhs_s = detok(rhs_toks)
                    if toks[i].text == "**=":
                        out.extend(tokenize(f"{lhs_s} = {lhs_s}.pow({rhs_s})"))
                    else:
                        out.extend(tokenize(f"{lhs_s}.pow({rhs_s})"))
                    i = rhs_end
                    continue
        out.append(toks[i])
        i += 1
    return out


def ensure_use_mem(src: str, compiler_mode: bool) -> str:
    mod_name = "types" if compiler_mode else "mem"
    if re.search(rf'\b(?:use|module)\s+{mod_name}\s*;', src):
        return src
    m = re.search(r'^(\s*module\s+[^;]+;\s*\n?)', src, re.M)
    if m:
        sep = "" if m.group(1).endswith("\n") else "\n"
        return src[:m.end()] + sep + f"use {mod_name};\n" + src[m.end():]
    return f"use {mod_name};\n" + src


def migrate_fstring_tok(fstr: str, compiler_mode: bool) -> str:
    """Recursively migrate expressions inside `{expr[:spec]}` holes of an f-string."""
    if not (fstr.startswith('f"') and fstr.endswith('"')):
        return fstr
    body = fstr[2:-1]
    out = ['f"']
    i = 0
    n = len(body)
    while i < n:
        ch = body[i]
        if ch == "\\" and i + 1 < n:
            out.append(body[i:i + 2])
            i += 2
            continue
        if ch == "{":
            if i + 1 < n and body[i + 1] == "{":
                out.append("{{")
                i += 2
                continue
            # Scan balanced hole
            j = i + 1
            depth = 1
            in_str = False
            while j < n and depth > 0:
                c = body[j]
                if in_str:
                    if c == "\\": j += 2; continue
                    if c == '"': in_str = False
                else:
                    if c == '"': in_str = True
                    elif c == "{": depth += 1
                    elif c == "}": depth -= 1
                j += 1
            hole = body[i + 1:j - 1]
            # Split optional trailing `:spec` at top-level (not `::`!)
            expr_part = hole
            spec_part = ""
            dp = db = dc = 0
            in_s = False
            for k in range(len(hole)):
                c = hole[k]
                if in_s:
                    if c == '"' and (k == 0 or hole[k - 1] != "\\"): in_s = False
                    continue
                if c == '"': in_s = True
                elif c == "(": dp += 1
                elif c == ")": dp = max(0, dp - 1)
                elif c == "[": db += 1
                elif c == "]": db = max(0, db - 1)
                elif c == "{": dc += 1
                elif c == "}": dc = max(0, dc - 1)
                elif c == ":" and dp == 0 and db == 0 and dc == 0:
                    prev_c = hole[k - 1] if k > 0 else ""
                    next_c = hole[k + 1] if k + 1 < len(hole) else ""
                    if prev_c != ":" and next_c != ":":
                        expr_part = hole[:k]
                        spec_part = hole[k:]
                        break
            migrated_expr = migrate_source(expr_part, compiler_mode=compiler_mode, skip_s5=True)
            out.append("{" + migrated_expr + spec_part + "}")
            i = j
            continue
        out.append(ch)
        i += 1
    out.append('"')
    return "".join(out)


def pass_s21(toks: List[Tok]) -> List[Tok]:
    """S21: cfn(..) -> extern "C" fn(..), pub(crate) -> pub(package), error!T -> !T."""
    n = len(toks)
    out: List[Tok] = []
    i = 0
    while i < n:
        t = toks[i]
        # pub(crate) -> pub(package)
        if t.kind == "IDENT" and t.text == "pub":
            lp = next_sig(toks, i + 1)
            if lp < n and toks[lp].text == "(":
                cr = next_sig(toks, lp + 1)
                if cr < n and toks[cr].kind == "IDENT" and toks[cr].text == "crate":
                    rp = next_sig(toks, cr + 1)
                    if rp < n and toks[rp].text == ")":
                        for k in range(i, rp + 1):
                            if k == cr:
                                out.append(Tok("IDENT", "package"))
                            else:
                                out.append(toks[k])
                        i = rp + 1
                        continue
        # cfn( / cfn< -> extern "C" fn( / extern "C" fn<
        if t.kind == "IDENT" and t.text == "cfn":
            nxt = next_sig(toks, i + 1)
            if nxt < n and toks[nxt].text in ("(", "<"):
                out.append(Tok("IDENT", "extern"))
                out.append(Tok("WS", " "))
                out.append(Tok("STR", '"C"'))
                out.append(Tok("WS", " "))
                out.append(Tok("IDENT", "fn"))
                i += 1
                continue
        # error!T -> !T (literal `error` directly before `!` token, not `!=`)
        if t.kind == "IDENT" and t.text == "error":
            prev = prev_sig(toks, i - 1)
            nxt = next_sig(toks, i + 1)
            if nxt < n and toks[nxt].text == "!" and (prev < 0 or toks[prev].text not in (".", "::")):
                # Drop `error` and any whitespace directly between `error` and `!`
                i = nxt
                continue
        out.append(t)
        i += 1
    return out


def scan_project_return_types(files: List[Path]) -> Tuple[Set[str], Set[str], Set[str]]:
    """Pre-scan all project .grl files for unambiguous slice/&str/vec-of-slice return methods."""
    slice_fns: Set[str] = set()
    str_fns: Set[str] = set()
    vec_slice_fns: Set[str] = set()
    other_fns: Set[str] = set()
    q_slice: Set[str] = set()
    q_str: Set[str] = set()
    q_vec_slice: Set[str] = set()
    sig_re = re.compile(r"\bfn\s+([A-Za-z_][A-Za-z0-9_]*)\b[^\n{;]*->\s*([^\n{;]+)")
    for fp in files:
        try:
            txt = fp.read_text(errors="ignore")
        except OSError:
            continue
        mm = re.search(r"^[ \t]*(?:pub\s+)?module\s+([A-Za-z_][A-Za-z0-9_]*)\s*;", txt, re.M)
        mod = mm.group(1) if mm else None
        for m in sig_re.finditer(txt):
            name = m.group(1)
            ret = m.group(2).strip()
            target = None
            if re.match(r"^&(?:[a-z]+\s+)?(?:mut\s+)?\[", ret) or re.match(r"^&(?:[a-z]+\s+)?[A-Za-z0-9_:]+\[\]", ret):
                target = "slice"
            elif re.match(r"^&(?:[a-z]+\s+)?str\b", ret):
                target = "str"
            elif re.match(r"^\[\]\s*\(?\s*&(?:[a-z]+\s+)?(?:mut\s+)?\[", ret) or re.match(r"^\(&(?:[a-z]+\s+)?\[[^\]]+\]\)\[\]", ret):
                target = "vec_slice"
            if target == "slice":
                slice_fns.add(name)
                if mod:
                    q_slice.add(f"{mod}::{name}")
            elif target == "str":
                str_fns.add(name)
                if mod:
                    q_str.add(f"{mod}::{name}")
            elif target == "vec_slice":
                vec_slice_fns.add(name)
                if mod:
                    q_vec_slice.add(f"{mod}::{name}")
            else:
                other_fns.add(name)
    # Keep only unambiguous names (don't misclassify a method name that returns owned []T / string in another type!)
    return (slice_fns - other_fns - str_fns) | q_slice, (str_fns - other_fns - slice_fns) | q_str, (vec_slice_fns - other_fns) | q_vec_slice


def migrate_source(src: str, compiler_mode: bool = False, skip_s5: bool = False, proj_ret: Optional[Tuple[Set[str], Set[str], Set[str]]] = None) -> str:
    toks = tokenize(src)
    for t in toks:
        if t.kind == "FSTR":
            t.text = migrate_fstring_tok(t.text, compiler_mode)
    toks = pass_extern_blocking(toks)
    toks = pass_callable_s2_and_keep(toks)
    toks = pass_effect_params_and_linear_generics(toks)
    toks = pass_decl_linear(toks)
    toks = pass_s9_ref_vec(toks)
    toks = pass_s1_box(toks)
    toks = pass_s7_copy_text(toks, *(proj_ret if proj_ret else (None, None, None)))
    toks, used_mem = pass_s10_replace(toks, compiler_mode)
    toks = pass_s11_pow(toks)
    toks = pass_s21(toks)
    if not skip_s5:
        toks = pass_s5_print_fmt(toks)
    out = detok(toks)
    if used_mem:
        out = ensure_use_mem(out, compiler_mode)
    return out


def prune_unused_imports_from_diag(diag_text: str, base_dir: Path) -> int:
    """Parse `warning[W0004]: unused import ... --> path:line:col` and remove those `use` lines."""
    lines = diag_text.splitlines()
    to_drop: Dict[Path, Set[int]] = {}
    for idx, line in enumerate(lines):
        if "warning[W0004]:" in line:
            for j in range(idx + 1, min(len(lines), idx + 4)):
                m = re.match(r"^\s*-->\s+(.+):(\d+):\d+\s*$", lines[j])
                if m:
                    p_str, ln = m.group(1), int(m.group(2))
                    fp = Path(p_str)
                    if not fp.is_absolute():
                        fp = (base_dir / fp).resolve()
                    to_drop.setdefault(fp, set()).add(ln)
                    break
    removed = 0
    for fp, line_nums in to_drop.items():
        if not fp.exists():
            continue
        flines = fp.read_text().splitlines(keepends=True)
        out_lines = []
        for ln_idx, fl in enumerate(flines, 1):
            if ln_idx in line_nums and re.match(r"^\s*use\s+[A-Za-z_][A-Za-z0-9_:]*\s*;\s*(?://.*)?$", fl.rstrip("\r\n")):
                removed += 1
                continue
            out_lines.append(fl)
        fp.write_text("".join(out_lines))
    return removed


def main():
    ap = argparse.ArgumentParser(description="Grail Phase 2 mechanical syntax converter")
    ap.add_argument("paths", nargs="+", help="Files or directories to convert")
    ap.add_argument("--compiler-mode", action="store_true", help="Use types::replace instead of mem::replace")
    ap.add_argument("--skip-s5", action="store_true", help="Skip S5 print/println conversion")
    ap.add_argument("--dry-run", action="store_true", help="Do not write files; print summary")
    ap.add_argument("--diff", action="store_true", help="Show unified diff in dry-run")
    args = ap.parse_args()

    files: List[Path] = []
    for p in args.paths:
        path = Path(p)
        if path.is_dir():
            files.extend(sorted(path.rglob("*.grl")))
        else:
            files.append(path)

    proj_ret = scan_project_return_types(files) if len(files) > 1 else None
    changed_count = 0
    if not args.dry_run and len(files) > 16:
        import os
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(
            max_workers=min(12, os.cpu_count() or 4),
            initializer=_mp2_init_worker,
            initargs=(args.compiler_mode, args.skip_s5, proj_ret),
        ) as ex:
            for f, did_change in ex.map(_mp2_convert_one, files):
                if did_change:
                    changed_count += 1
                    print(f"CHANGED: {f}")
    else:
        for f in files:
            orig = f.read_text()
            conv = migrate_source(orig, compiler_mode=args.compiler_mode, skip_s5=args.skip_s5, proj_ret=proj_ret)
            if conv != orig:
                changed_count += 1
                if args.dry_run:
                    print(f"WOULD CHANGE: {f}")
                    if args.diff:
                        import difflib
                        diff = list(difflib.unified_diff(orig.splitlines(), conv.splitlines(), fromfile=str(f), tofile=str(f), lineterm=""))
                        for line in diff[:80]:
                            print(" ", line)
                else:
                    f.write_text(conv)
                    print(f"CHANGED: {f}")
    print(f"Processed {len(files)} file(s), changed {changed_count}.")


_mp2_worker_args = (False, False, None)


def _mp2_init_worker(compiler_mode: bool, skip_s5: bool, proj_ret):
    global _mp2_worker_args
    _mp2_worker_args = (compiler_mode, skip_s5, proj_ret)


def _mp2_convert_one(f: Path) -> Tuple[Path, bool]:
    compiler_mode, skip_s5, proj_ret = _mp2_worker_args
    orig = f.read_text()
    conv = migrate_source(orig, compiler_mode=compiler_mode, skip_s5=skip_s5, proj_ret=proj_ret)
    if conv != orig:
        f.write_text(conv)
        return (f, True)
    return (f, False)


if __name__ == "__main__":
    main()
