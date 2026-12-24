#!/usr/bin/env python3
"""Phase 3 mechanical migrator for S3 (dot-qualified variant patterns) and S4 (Ok/Err result matches).

Rewrites pre-Phase-3 Grail sources safely using a full lexical tokenizer (skipping strings,
f-strings, raw strings, char literals, and nested /* */ + // comments):

  S3 (variant patterns):
    Inside `match`, `if Pat :=`, `while Pat :=`, and `Pat := expr else`:
    Bare UpperCase enum variant patterns (other than `Some`, `None`, `Ok`, `Err`)
    become `.Variant` (e.g. `Red =>` -> `.Red =>`, `Good(x) =>` -> `.Good(x) =>`,
    `A | B =>` -> `.A | .B =>`, `if Full(n) := x` -> `if .Full(n) := x`).
    Already-qualified `Enum::Variant`, `.Variant`, and struct patterns `Name { ... }`
    are never touched.

  S4 (result match arms):
    Inside `match` blocks whose arms are typed bindings `name: Type =>` (excluding `::`):
    - 2-arm result matches where one arm is unambiguously the error side become
      `Ok(name) =>` and `Err(name) =>` (`_ : T` -> `Ok(_)` / `Err(_)`).
    - 3+-arm union error matches `(E1 | E2)!T` with 1 success arm and >=2 error arms
      become `Ok(v) =>` and `Err(a: E1) =>`, `Err(b: E2) =>`.
    - Ambiguous typed `match` blocks are left untouched and reported under
      `--report-ambiguous` so nothing is ever misclassified silently.

Usage:
  python3 tools/migrate-p3.py --self-test
  python3 tools/migrate-p3.py --dry-run [--report-ambiguous] PATH [PATH ...]
  python3 tools/migrate-p3.py PATH [PATH ...]
"""
import argparse
import os
import re
import sys
from pathlib import Path

BARE_CONSTRUCTORS = {"Some", "None", "Ok", "Err"}

ERR_TYPE_RE = re.compile(
    r"(?:Error|Err|Failure|Fault|Refusal|Refused|Rejection|Denied|Timeout|Invalid|Overflow|"
    r"Abort|Problem|Closed|Disconnected|Poisoned|Canceled|Cancelled|Mismatch|Bad)\b"
)
ERR_NAME_SET = {
    "e", "err", "error", "fail", "failure", "fault", "refusal", "bad", "reason",
    "_e", "_err", "_error", "_fail", "_failure",
}
OK_NAME_SET = {
    "v", "val", "value", "ok", "res", "result", "out", "data", "bytes", "raw", "buf",
    "item", "items", "list", "vec", "count", "n", "len", "idx", "id", "fd", "file",
    "handle", "conn", "sock", "stream", "thread", "t", "s", "str", "text", "line",
    "doc", "parsed", "cfg", "config", "state", "meta", "info", "mesh", "node", "entry",
    "entries", "reply", "resp", "response", "req", "body", "status", "code", "token",
    "typed", "got", "found", "path", "dir", "child", "proc", "output", "plan", "goal",
    "session", "turn", "auth", "mgr", "store", "client", "server", "peer", "frame",
    "packet", "event", "record", "row", "rows", "page", "chunk", "block", "header",
}


def tokenize(src: str):
    """Returns list of (kind, text, start, end) tokens.
    Kinds: 'id', 'op', 'str', 'char', 'num', 'ws', 'comment'.
    """
    toks = []
    n = len(src)
    i = 0
    while i < n:
        c = src[i]
        # Whitespace
        if c in " \t\r\n":
            j = i + 1
            while j < n and src[j] in " \t\r\n":
                j += 1
            toks.append(("ws", src[i:j], i, j))
            i = j
            continue
        # Line comment
        if c == "/" and i + 1 < n and src[i + 1] == "/":
            j = src.find("\n", i + 2)
            if j == -1:
                j = n
            toks.append(("comment", src[i:j], i, j))
            i = j
            continue
        # Nested block comment
        if c == "/" and i + 1 < n and src[i + 1] == "*":
            depth = 1
            j = i + 2
            while j < n and depth > 0:
                if src[j] == "/" and j + 1 < n and src[j + 1] == "*":
                    depth += 1
                    j += 2
                elif src[j] == "*" and j + 1 < n and src[j + 1] == "/":
                    depth -= 1
                    j += 2
                else:
                    j += 1
            toks.append(("comment", src[i:j], i, j))
            i = j
            continue
        # Prefixed strings: f"...", b"...", r"...", r#"..."#
        if c in ("f", "b", "r") and i + 1 < n:
            if c == "r" and src[i + 1] == "#":
                h = 1
                while i + 1 + h < n and src[i + 1 + h] == "#":
                    h += 1
                if i + 1 + h < n and src[i + 1 + h] == '"':
                    end_seq = '"' + ("#" * h)
                    k = src.find(end_seq, i + 2 + h)
                    j = (k + len(end_seq)) if k != -1 else n
                    toks.append(("str", src[i:j], i, j))
                    i = j
                    continue
            if src[i + 1] == '"':
                j = i + 2
                if c == "r":
                    k = src.find('"', j)
                    j = (k + 1) if k != -1 else n
                else:
                    while j < n:
                        if src[j] == "\\":
                            j += 2
                        elif src[j] == '"':
                            j += 1
                            break
                        else:
                            j += 1
                toks.append(("str", src[i:j], i, j))
                i = j
                continue
        # Plain string
        if c == '"':
            j = i + 1
            while j < n:
                if src[j] == "\\":
                    j += 2
                elif src[j] == '"':
                    j += 1
                    break
                else:
                    j += 1
            toks.append(("str", src[i:j], i, j))
            i = j
            continue
        # Char literal
        if c == "'":
            j = i + 1
            if j < n and src[j] == "\\":
                j += 2
            while j < n and src[j] != "'" and src[j] != "\n":
                j += 1
            if j < n and src[j] == "'":
                j += 1
            toks.append(("char", src[i:j], i, j))
            i = j
            continue
        # Identifier
        if c.isalpha() or c == "_":
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] == "_"):
                j += 1
            toks.append(("id", src[i:j], i, j))
            i = j
            continue
        # Number
        if c.isdigit():
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] == "_"):
                j += 1
            toks.append(("num", src[i:j], i, j))
            i = j
            continue
        # Multi-char operators
        matched = False
        for op in ("..=", "::", ":=", "=>", "->", "..", "||", "&&", "==", "!=", "<=", ">=", "??"):
            if src.startswith(op, i):
                toks.append(("op", op, i, i + len(op)))
                i += len(op)
                matched = True
                break
        if matched:
            continue
        toks.append(("op", c, i, i + 1))
        i += 1
    return toks


def code_indices(toks):
    return [idx for idx, t in enumerate(toks) if t[0] not in ("ws", "comment")]


def find_matching(toks, ci, pos_in_ci, open_ch, close_ch):
    """Given ci[pos_in_ci] is open_ch, return index in ci of matching close_ch, or -1."""
    depth = 0
    for p in range(pos_in_ci, len(ci)):
        tx = toks[ci[p]][1]
        if tx == open_ch:
            depth += 1
        elif tx == close_ch:
            depth -= 1
            if depth == 0:
                return p
    return -1


def is_upper_variant_name(name: str) -> bool:
    if not name or not name[0].isupper() or name in BARE_CONSTRUCTORS:
        return False
    if "_" in name and name.upper() == name:
        return False
    # PascalCase (has lowercase), single-letter variant (A/B/C), or short tag with digit (V4/V6)
    if any(ch.islower() for ch in name):
        return True
    if len(name) == 1:
        return True
    if any(ch.isdigit() for ch in name) and "_" not in name:
        return True
    return False


def score_err_arm(bind_name: str, ty_text: str) -> int:
    """Positive -> likely Err, Negative -> likely Ok, 0 -> uncertain."""
    t = ty_text.strip()
    s = 0
    if ERR_TYPE_RE.search(t):
        s += 4
    if t == "()":
        s -= 3
    elif t in ("bool", "u8", "u16", "u32", "u64", "i8", "i16", "i32", "i64", "f32", "f64", "char", "[]u8", "u8[]"):
        s -= 2
    elif t.startswith("[]") or t.endswith("[]") or t.startswith("Box<") or t.startswith("("):
        s -= 1
    bn = bind_name.strip()
    if bn in ERR_NAME_SET or bn.endswith("_err") or bn.endswith("_error"):
        s += 2
    elif bn in ("msg", "message") and t == "string":
        s += 2
    elif bn in OK_NAME_SET:
        s -= 2
    return s


def classify_typed_arms(arms):
    """arms: list of (bind_name, ty_text).
    Returns list of ('Ok'|'Err'|'ErrTyped') per arm, or None if ambiguous.
    """
    scores = [score_err_arm(b, t) for (b, t) in arms]
    if len(arms) == 2:
        # Handle string vs non-string fallback: if one is `string` and the other has score < 0 (e.g. []u8/u64/bool/()), string is likely Err
        s0, s1 = scores
        if s0 == 0 and s1 < 0 and arms[0][1].strip() == "string":
            s0 = 1
        elif s1 == 0 and s0 < 0 and arms[1][1].strip() == "string":
            s1 = 1
        if s0 > 0 and s1 <= 0:
            return ["Err", "Ok"]
        if s1 > 0 and s0 <= 0:
            return ["Ok", "Err"]
        if s0 > s1 and (s0 >= 2 or (s0 >= 0 and s1 <= -2)):
            return ["Err", "Ok"]
        if s1 > s0 and (s1 >= 2 or (s1 >= 0 and s0 <= -2)):
            return ["Ok", "Err"]
        return None
    if len(arms) >= 3:
        # Union error result `(E1 | E2)!T`: exactly 1 non-error arm and all other arms error-like
        ok_idxs = [i for i, sc in enumerate(scores) if sc <= 0]
        err_idxs = [i for i, sc in enumerate(scores) if sc > 0]
        if len(ok_idxs) == 1 and len(err_idxs) == len(arms) - 1:
            return ["Ok" if i == ok_idxs[0] else "ErrTyped" for i in range(len(arms))]
        # Union where exactly 1 arm is clearly a non-error primitive/value (score <= -2),
        # at least 1 arm is clearly an error (score >= 4), and all other arms are neutral (>= 0).
        strong_ok = [i for i, sc in enumerate(scores) if sc <= -2]
        if len(strong_ok) == 1 and max(scores) >= 4 and all(scores[i] >= 0 for i in range(len(arms)) if i != strong_ok[0]):
            return ["Ok" if i == strong_ok[0] else "ErrTyped" for i in range(len(arms))]
        return None
    return None


def migrate_source(src: str, filename: str = "<input>"):
    toks = tokenize(src)
    ci = code_indices(toks)
    edits = []  # (start_byte, end_byte, replacement, kind)
    ambiguous = []

    def add_edit(s, e, rep, kind):
        edits.append((s, e, rep, kind))

    # 1. Scan `if Pat :=` and `while Pat :=` for S3 bare variant patterns
    for p in range(len(ci)):
        tk = toks[ci[p]]
        if tk[0] == "id" and tk[1] in ("if", "while"):
            # Look ahead to see if `:=` appears before `{` at depth 0
            q = p + 1
            depth = 0
            assign_p = -1
            while q < len(ci):
                tx = toks[ci[q]][1]
                if tx in ("(", "[", "{"):
                    if tx == "{" and depth == 0:
                        break
                    depth += 1
                elif tx in (")", "]", "}"):
                    depth -= 1
                elif tx == ":=" and depth == 0:
                    assign_p = q
                    break
                elif tx == ";" and depth == 0:
                    break
                q += 1
            if assign_p != -1 and p + 1 < assign_p:
                first_tok = toks[ci[p + 1]]
                if first_tok[0] == "id" and is_upper_variant_name(first_tok[1]):
                    nxt = toks[ci[p + 2]][1] if p + 2 < assign_p else ""
                    if nxt in ("(", "") or (p + 2 == assign_p):
                        add_edit(first_tok[2], first_tok[2], ".", "S3_if")

    # 2. Scan every `match ... { ... }` block for S3 bare variant arms and S4 typed arms
    for p in range(len(ci)):
        tk = toks[ci[p]]
        if tk[0] != "id" or tk[1] != "match":
            continue
        # Find opening `{` of match body at paren/bracket depth 0
        q = p + 1
        depth = 0
        open_p = -1
        while q < len(ci):
            tx = toks[ci[q]][1]
            if tx in ("(", "["):
                depth += 1
            elif tx in (")", "]"):
                depth -= 1
            elif tx == "{" and depth == 0:
                open_p = q
                break
            elif tx == ";" and depth == 0:
                break
            q += 1
        if open_p == -1:
            continue
        close_p = find_matching(toks, ci, open_p, "{", "}")
        if close_p == -1:
            continue

        # Parse top-level arms inside open_p..close_p
        arms = []  # each: (arm_pat_start_ci, arrow_ci)
        cur = open_p + 1
        while cur < close_p:
            # Skip stray commas
            if toks[ci[cur]][1] == ",":
                cur += 1
                continue
            pat_start = cur
            # Scan forward at depth 0 until `=>`
            d = 0
            arrow = -1
            k = cur
            while k < close_p:
                tx = toks[ci[k]][1]
                if tx in ("(", "[", "{"):
                    d += 1
                elif tx in (")", "]", "}"):
                    d -= 1
                elif tx == "=>" and d == 0:
                    arrow = k
                    break
                k += 1
            if arrow == -1:
                break
            arms.append((pat_start, arrow))
            # Advance past arm body to next arm
            body_start = arrow + 1
            if body_start >= close_p:
                break
            if toks[ci[body_start]][1] == "{":
                body_end = find_matching(toks, ci, body_start, "{", "}")
                if body_end == -1:
                    break
                cur = body_end + 1
                if cur < close_p and toks[ci[cur]][1] == ",":
                    cur += 1
            else:
                # Expression arm until `,` at depth 0 or close_p
                d = 0
                k = body_start
                while k < close_p:
                    tx = toks[ci[k]][1]
                    if tx in ("(", "[", "{"):
                        d += 1
                    elif tx in (")", "]", "}"):
                        d -= 1
                    elif tx == "," and d == 0:
                        k += 1
                        break
                    k += 1
                cur = k

        # Inspect arms for S3 bare variants and S4 typed bindings
        typed_arms = []
        has_untyped_non_wild = False
        for pat_start, arrow in arms:
            # Stop pattern before optional `if` guard at depth 0
            pat_end = arrow
            d = 0
            for k in range(pat_start, arrow):
                tx = toks[ci[k]][1]
                if tx in ("(", "[", "{"):
                    d += 1
                elif tx in (")", "]", "}"):
                    d -= 1
                elif d == 0 and toks[ci[k]][0] == "id" and tx == "if":
                    pat_end = k
                    break
            if pat_start >= pat_end:
                continue

            # `() => ...`: the unit arm of an `E!()` result match -> `Ok(_)`.
            if pat_end == pat_start + 2 and toks[ci[pat_start]][1] == "(" and toks[ci[pat_start + 1]][1] == ")":
                typed_arms.append((pat_start, pat_end, "_", "()", toks[ci[pat_start]][2], toks[ci[pat_start + 1]][3]))
                continue

            # Check if typed arm: `ident : Type...` (single `:` token right after ident)
            if (
                pat_start + 2 < pat_end
                and toks[ci[pat_start]][0] == "id"
                and toks[ci[pat_start + 1]][1] == ":"
                and not toks[ci[pat_start]][1][0].isupper()
            ):
                bind_tok = toks[ci[pat_start]]
                ty_start_byte = toks[ci[pat_start + 2]][2]
                ty_end_byte = toks[ci[pat_end - 1]][3]
                ty_text = src[ty_start_byte:ty_end_byte].strip()
                typed_arms.append((pat_start, pat_end, bind_tok[1], ty_text, bind_tok[2], ty_end_byte))
                continue

            if not (pat_end == pat_start + 1 and toks[ci[pat_start]][1] == "_"):
                has_untyped_non_wild = True

            # Check S3 bare variant alternatives separated by `|` at depth 0
            alt_start = pat_start
            d = 0
            alts = []
            for k in range(pat_start, pat_end):
                tx = toks[ci[k]][1]
                if tx in ("(", "[", "{"):
                    d += 1
                elif tx in (")", "]", "}"):
                    d -= 1
                elif tx == "|" and d == 0:
                    alts.append((alt_start, k))
                    alt_start = k + 1
            alts.append((alt_start, pat_end))

            for a_s, a_e in alts:
                if a_s >= a_e:
                    continue
                first = toks[ci[a_s]]
                if first[0] == "id" and is_upper_variant_name(first[1]):
                    # Ensure NOT qualified (`Enum::Var`) and NOT struct pattern (`Struct { ... }`)
                    nxt = toks[ci[a_s + 1]][1] if a_s + 1 < a_e else ""
                    if nxt in ("", "("):
                        add_edit(first[2], first[2], ".", "S3_arm")

        # Handle S4 typed arms when the entire match consists of typed arms (plus optional `_`)
        if len(typed_arms) == 1 and not has_untyped_non_wild:
            (ps, pe, b, t, b_start, ty_end) = typed_arms[0]
            if score_err_arm(b, t) >= 4:
                add_edit(b_start, ty_end, f"Err({b})", "S4_arm")
            elif score_err_arm(b, t) <= -2:
                add_edit(b_start, ty_end, f"Ok({b})", "S4_arm")
        elif len(typed_arms) >= 2 and not has_untyped_non_wild:
            cls = classify_typed_arms([(b, t) for (_, _, b, t, _, _) in typed_arms])
            if cls is None:
                line_no = src.count("\n", 0, toks[ci[p]][2]) + 1
                desc = ", ".join(f"{b}: {t}" for (_, _, b, t, _, _) in typed_arms)
                ambiguous.append(f"{filename}:{line_no}: {desc}")
            else:
                for (ps, pe, b, t, b_start, ty_end), tag in zip(typed_arms, cls):
                    if tag == "Ok":
                        rep = f"Ok({b})"
                    elif tag == "Err":
                        rep = f"Err({b})"
                    else:
                        rep = f"Err({b}: {t})"
                    add_edit(b_start, ty_end, rep, "S4_arm")

    # Deduplicate and apply edits from back to front
    seen = set()
    uniq = []
    for e in sorted(edits, key=lambda x: (x[0], x[1]), reverse=True):
        key = (e[0], e[1])
        if key not in seen:
            seen.add(key)
            uniq.append(e)

    out = src
    counts = {"S3_arm": 0, "S3_if": 0, "S4_arm": 0}
    for s, e, rep, kind in uniq:
        out = out[:s] + rep + out[e:]
        counts[kind] = counts.get(kind, 0) + 1
    return out, counts, ambiguous


def self_test():
    cases = [
        (
            "s3_short_variants",
            "fn f(ip: Ip) -> u64 { match ip { V4(a) => 4, V6(_) => 6 } }\nfn g(e: E) -> u64 { match e { A => 1, B(x) => x } }\n",
            "fn f(ip: Ip) -> u64 { match ip { .V4(a) => 4, .V6(_) => 6 } }\nfn g(e: E) -> u64 { match e { .A => 1, .B(x) => x } }\n",
        ),
        (
            "s3_basic_and_or",
            'match c {\n    Red | Green => 1,\n    Blue(x) => x,\n    Color::Yellow => 2,\n    .Cyan => 3,\n    Some(v) => v,\n    None => 0,\n    _ => 9,\n}\n',
            'match c {\n    .Red | .Green => 1,\n    .Blue(x) => x,\n    Color::Yellow => 2,\n    .Cyan => 3,\n    Some(v) => v,\n    None => 0,\n    _ => 9,\n}\n',
        ),
        (
            "s3_if_while",
            'if Good(x) := r { println(f"{x}"); }\nwhile Next(v) := it { _ := v; }\nif Some(y) := o { _ := y; }\n',
            'if .Good(x) := r { println(f"{x}"); }\nwhile .Next(v) := it { _ := v; }\nif Some(y) := o { _ := y; }\n',
        ),
        (
            "s3_skip_allcaps_and_struct",
            'match code {\n    MAX_CODE => 1,\n    Pt { x, y } => x + y,\n    other => other,\n}\n',
            'match code {\n    MAX_CODE => 1,\n    Pt { x, y } => x + y,\n    other => other,\n}\n',
        ),
        (
            "s4_two_arm_result",
            'match fs::read(p) {\n    data: []u8 => data.len(),\n    e: fs::Error => 0,\n}\n',
            'match fs::read(p) {\n    Ok(data) => data.len(),\n    Err(e) => 0,\n}\n',
        ),
        (
            "s4_two_arm_wildcard_err",
            'match dir.write_file(p, b) {\n    _: () => {},\n    _: authority::Error => { return; },\n}\n',
            'match dir.write_file(p, b) {\n    Ok(_) => {},\n    Err(_) => { return; },\n}\n',
        ),
        (
            "s4_two_arm_unit_literal",
            'match w.file.close() {\n    () => {},\n    e: fs::Error => { ok = false; },\n}\n',
            'match w.file.close() {\n    Ok(_) => {},\n    Err(e) => { ok = false; },\n}\n',
        ),
        (
            "s4_union_three_arm",
            'match work() {\n    v: u64 => v,\n    a: IoError => 1,\n    b: ParseError => 2,\n}\n',
            'match work() {\n    Ok(v) => v,\n    Err(a: IoError) => 1,\n    Err(b: ParseError) => 2,\n}\n',
        ),
        (
            "s4_skip_comments_strings",
            '// Red => 1\ns := "match x { Red => 1, v: u64 => 2, e: Error => 3 }";\n',
            '// Red => 1\ns := "match x { Red => 1, v: u64 => 2, e: Error => 3 }";\n',
        ),
        (
            "s4_single_err_with_wildcard",
            'match dir.open("..") {\n    _: authority::Error => { denied = 1; },\n    _ => {}\n}\n',
            'match dir.open("..") {\n    Err(_) => { denied = 1; },\n    _ => {}\n}\n',
        ),
        (
            "s4_union_named_plus_neutral_err",
            "fn f() { match r { _: Limit => 0, e: fs::Error => 1, _: u64 => 2 } }\n",
            "fn f() { match r { Err(_: Limit) => 0, Err(e: fs::Error) => 1, Ok(_) => 2 } }\n",
        ),
        (
            "s4_ambiguous_not_guessed",
            'match x {\n    a: Foo => 1,\n    b: Bar => 2,\n}\n',
            'match x {\n    a: Foo => 1,\n    b: Bar => 2,\n}\n',
        ),
            (
            "s4_single_refused_and_wild",
            'match p.outgoing.try_send(payload) {\n    r: chan::Refused<[]u8> => { r.drop(); },\n    _ => { ok = true; },\n}\n',
            'match p.outgoing.try_send(payload) {\n    Err(r) => { r.drop(); },\n    _ => { ok = true; },\n}\n',
        ),
    ]
    for name, inp, want in cases:
        got, _, amb = migrate_source(inp, name)
        assert got == want, f"FAIL {name}:\nGOT:\n{got}\nWANT:\n{want}"
        if name == "s4_ambiguous_not_guessed":
            assert len(amb) == 1, f"expected 1 ambiguous site in {name}"
    print(f"migrate-p3 self-test: {len(cases)}/{len(cases)} PASS")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--report-ambiguous", action="store_true")
    ap.add_argument("paths", nargs="*")
    args = ap.parse_args()

    if args.self_test:
        self_test()
        return

    files = []
    for p in args.paths:
        pp = Path(p)
        if pp.is_dir():
            for f in sorted(pp.rglob("*.grl")):
                s = str(f)
                if "/bootstrap/" in s or "/.work/" in s or "/target/" in s:
                    continue
                files.append(f)
        elif pp.is_file():
            files.append(pp)

    tot_files = 0
    changed_files = 0
    tot_counts = {"S3_arm": 0, "S3_if": 0, "S4_arm": 0}
    all_amb = []

    for f in files:
        tot_files += 1
        src = f.read_text(errors="replace")
        out, counts, amb = migrate_source(src, str(f))
        for k, v in counts.items():
            tot_counts[k] += v
        all_amb.extend(amb)
        if out != src:
            changed_files += 1
            if not args.dry_run:
                f.write_text(out)

    mode = "DRY-RUN" if args.dry_run else "APPLIED"
    print(
        f"migrate-p3 ({mode}): scanned {tot_files} files, changed {changed_files} | "
        f"S3_arm={tot_counts['S3_arm']} S3_if={tot_counts['S3_if']} S4_arm={tot_counts['S4_arm']} | "
        f"ambiguous={len(all_amb)}"
    )
    if args.report_ambiguous and all_amb:
        print(f"Ambiguous S4 matches ({len(all_amb)}):")
        for a in all_amb[:40]:
            print(" ", a)


if __name__ == "__main__":
    main()
