
import re
from pathlib import Path

PRIMITIVE_TYPES = {
    "u8", "u16", "u32", "u64",
    "i8", "i16", "i32", "i64",
    "f32", "f64", "bool", "char", "string", "str", "error",
}

KEYWORDS_NON_TYPE = {
    "if", "else", "while", "for", "loop", "match", "return", "break", "continue",
    "mut", "pub", "fn", "struct", "enum", "interface", "impl", "const", "static",
    "type", "use", "module", "as", "in", "where", "requires", "ensures", "true",
    "false", "defer", "errdefer", "let", "unsafe", "extern", "distinct", "crate",
    "with", "handle", "blocking", "byval", "lib",
}

# Token tuple: (kind, text, start, end)
# kinds: 'ws', 'comment', 'str', 'char', 'label', 'num', 'word', 'punct'
MULTI_PUNCT = (
    "..=", "<<=", ">>=", "**=",
    "->", "=>", "==", "!=", "::", ":=", "+=", "-=", "*=", "/=", "%=",
    "&=", "|=", "^=", "<<", ">>", "<=", ">=", "&&", "||", "??", "..", "**",
)

def lex_grail(src: str):
    n = len(src)
    i = 0
    toks = []
    while i < n:
        ch = src[i]
        # whitespace
        if ch in " \t\r\n\f":
            j = i + 1
            while j < n and src[j] in " \t\r\n\f":
                j += 1
            toks.append(("ws", src[i:j], i, j))
            i = j
            continue
        # line comment
        if ch == "/" and i + 1 < n and src[i + 1] == "/":
            j = i + 2
            while j < n and src[j] != "\n":
                j += 1
            toks.append(("comment", src[i:j], i, j))
            i = j
            continue
        # nested block comment
        if ch == "/" and i + 1 < n and src[i + 1] == "*":
            j = i + 2
            depth = 1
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
        # raw strings: r"...", r#"..."#, br"...", br#"..."#
        raw_pref = 0
        if ch == "r" and i + 1 < n and src[i + 1] in '"#':
            raw_pref = 1
        elif ch == "b" and i + 2 < n and src[i + 1] == "r" and src[i + 2] in '"#':
            raw_pref = 2
        if raw_pref:
            j = i + raw_pref
            hashes = 0
            while j < n and src[j] == "#":
                hashes += 1
                j += 1
            if j < n and src[j] == '"':
                j += 1
                end_seq = '"' + "#" * hashes
                pos = src.find(end_seq, j)
                j = (pos + len(end_seq)) if pos != -1 else n
                toks.append(("str", src[i:j], i, j))
                i = j
                continue
        # byte string b"..." or f-string f"..." or plain string "..."
        if ch == '"' or (ch in ("b", "f") and i + 1 < n and src[i + 1] == '"'):
            is_f = (ch == "f")
            j = i + (1 if ch == '"' else 2)
            brace_depth = 0
            while j < n:
                c = src[j]
                if is_f and brace_depth == 0:
                    if c == "{":
                        if j + 1 < n and src[j + 1] == "{":
                            j += 2
                            continue
                        brace_depth = 1
                        j += 1
                        continue
                elif is_f and brace_depth > 0:
                    if c == "{":
                        brace_depth += 1
                        j += 1
                        continue
                    elif c == "}":
                        brace_depth -= 1
                        j += 1
                        continue
                    elif c == '"':
                        # nested string inside f-string interpolation
                        j += 1
                        while j < n and src[j] != '"':
                            if src[j] == "\\" and j + 1 < n:
                                j += 2
                            else:
                                j += 1
                        if j < n:
                            j += 1
                        continue
                if brace_depth == 0:
                    if c == "\\" and j + 1 < n:
                        j += 2
                        continue
                    if c == '"':
                        j += 1
                        break
                j += 1
            toks.append(("fstr" if is_f else "str", src[i:j], i, j))
            i = j
            continue
        # char literal or loop label
        if ch == "'":
            # check char literal: 'x', '\n', '\x41', '\u{...}'
            j = i + 1
            if j < n and src[j] == "\\":
                j += 1
                if j < n:
                    j += 1
                while j < n and src[j] != "'" and src[j] != "\n":
                    j += 1
                if j < n and src[j] == "'":
                    j += 1
                    toks.append(("char", src[i:j], i, j))
                    i = j
                    continue
            elif j + 1 < n and src[j + 1] == "'" and src[j] != "\n":
                toks.append(("char", src[i:j + 2], i, j + 2))
                i = j + 2
                continue
            # loop label 'name
            k = i + 1
            while k < n and (src[k].isalnum() or src[k] == "_"):
                k += 1
            toks.append(("label", src[i:k], i, k))
            i = k
            continue
        # identifier / word
        if ch.isalpha() or ch == "_":
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] == "_"):
                j += 1
            toks.append(("word", src[i:j], i, j))
            i = j
            continue
        # number
        if ch.isdigit():
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] == "_" or (src[j] == "." and j + 1 < n and src[j + 1].isdigit())):
                j += 1
            toks.append(("num", src[i:j], i, j))
            i = j
            continue
        # punctuation
        matched = None
        for mp in MULTI_PUNCT:
            if src.startswith(mp, i):
                matched = mp
                break
        if matched:
            toks.append(("punct", matched, i, i + len(matched)))
            i += len(matched)
        else:
            toks.append(("punct", ch, i, i + 1))
            i += 1
    return toks

def is_trivia(tok):
    return tok[0] in ("ws", "comment")

def collect_file_symbols(toks):
    """Collect declared type names (struct/enum/type/interface) and const/static names in the file."""
    sig = [t for t in toks if not is_trivia(t)]
    types = set()
    values = set()
    n = len(sig)
    for i, t in enumerate(sig):
        if t[0] == "word" and t[1] in ("struct", "enum", "type", "interface", "handle") and i + 1 < n and sig[i + 1][0] == "word":
            types.add(sig[i + 1][1])
        elif t[0] == "word" and t[1] in ("const", "static") and i + 1 < n and sig[i + 1][0] == "word":
            values.add(sig[i + 1][1])
    return types, values

def is_camel_type_name(name: str) -> bool:
    if not name or not name[0].isupper():
        return False
    # Exclude ALL_CAPS constants like TABLE, SBOX, MAX_N, A, B, OK
    if len(name) == 1:
        return False  # Single uppercase letter could be generic T or const; check carefully
    return any(c.islower() for c in name)

def migrate_fstring(text: str, extra_types: set) -> str:
    # Migrate expressions inside f"...{expr}..." holes!
    if "{" not in text:
        return text
    out = []
    n = len(text)
    i = 2  # after f"
    out.append(text[:2])
    while i < n - 1:
        if text[i] == "{":
            if i + 1 < n - 1 and text[i + 1] == "{":
                out.append("{{")
                i += 2
                continue
            # Find matching }
            j = i + 1
            depth = 1
            while j < n - 1 and depth > 0:
                c = text[j]
                if c == '"':
                    j += 1
                    while j < n - 1 and text[j] != '"':
                        if text[j] == "\\" and j + 1 < n - 1:
                            j += 2
                        else:
                            j += 1
                    if j < n - 1:
                        j += 1
                    continue
                if c == "{":
                    depth += 1
                elif c == "}":
                    depth -= 1
                    if depth == 0:
                        break
                j += 1
            if depth != 0:
                return text
            hole = text[i + 1:j]
            # Split optional format spec `:...` at depth 0
            fmt_split = -1
            d = 0
            for k, ch in enumerate(hole):
                if ch in "([{": d += 1
                elif ch in ")]}": d -= 1
                elif d == 0 and ch == ":":
                    # Check not `::` or `:=`
                    nxt = hole[k + 1] if k + 1 < len(hole) else ""
                    prv = hole[k - 1] if k > 0 else ""
                    if nxt not in (":", "=") and prv != ":":
                        fmt_split = k
                        break
            if fmt_split != -1:
                expr_part = hole[:fmt_split]
                spec_part = hole[fmt_split:]
            else:
                expr_part = hole
                spec_part = ""
            migrated_expr = migrate_grail(expr_part, extra_types, is_expr_fragment=True)
            out.append("{" + migrated_expr + spec_part + "}")
            i = j + 1
        else:
            out.append(text[i])
            i += 1
    out.append(text[n - 1:])
    return "".join(out)

def migrate_grail(src: str, extra_types: set = None, is_expr_fragment: bool = False) -> str:
    toks = lex_grail(src)
    file_types, file_values = collect_file_symbols(toks)
    known_types = set(PRIMITIVE_TYPES) | file_types | (extra_types or set())

    # First migrate any f-strings recursively
    fstr_changed = False
    new_toks = []
    for (k, txt, s, e) in toks:
        if k == "fstr":
            nt = migrate_fstring(txt, known_types)
            if nt != txt:
                fstr_changed = True
            new_toks.append((k, nt, s, e))
        else:
            new_toks.append((k, txt, s, e))
    if fstr_changed:
        return migrate_grail("".join(t[1] for t in new_toks), extra_types, is_expr_fragment=is_expr_fragment)

    # Build list of significant token indices
    sig_idx = [idx for idx, t in enumerate(toks) if not is_trivia(t)]
    S = len(sig_idx)
    def st(si):
        return toks[sig_idx[si]]

    # Precompute matching brackets for significant tokens: (), [], {}, <> (heuristic for generics)
    match_close = {}
    match_open = {}
    stack = []
    for si in range(S):
        k, txt, _, _ = st(si)
        if k == "punct" and txt in ("(", "[", "{"):
            stack.append((txt, si))
        elif k == "punct" and txt in (")", "]", "}"):
            want = {")": "(", "]": "[", "}": "{"}[txt]
            if stack and stack[-1][0] == want:
                _, oi = stack.pop()
                match_close[oi] = si
                match_open[si] = oi

    # Compute brace context for every `{`: 'type_decl' (struct/enum/interface/use) vs 'code'
    brace_kind = {}  # open_si -> 'type_decl' | 'use' | 'impl' | 'code'
    for si in range(S):
        k, txt, _, _ = st(si)
        if k == "punct" and txt == "{":
            # Scan backwards at depth 0 to find enclosing introducer
            j = si - 1
            bkind = "code"
            d = 0
            while j >= 0:
                jk, jt, _, _ = st(j)
                if jk == "punct" and jt in (")", "]", ">"):
                    d += 1
                elif jk == "punct" and jt in ("(", "[", "<"):
                    if d == 0:
                        break
                    d -= 1
                elif d == 0:
                    if jk == "punct" and jt in (";", "{", "}", "=>", ":=", "="):
                        break
                    if jk == "word" and jt in ("struct", "enum", "interface"):
                        bkind = "type_decl"
                        break
                    if jk == "word" and jt == "impl":
                        bkind = "impl"
                        break
                    if jk == "word" and jt == "use":
                        bkind = "use"
                        break
                    if jk == "word" and jt in ("fn", "if", "else", "while", "for", "loop", "match", "unsafe", "defer", "errdefer"):
                        bkind = "code"
                        break
                j -= 1
            brace_kind[si] = bkind

    # Track innermost enclosing brace for each significant token
    enclosing_brace = [-1] * S
    bstack = []
    for si in range(S):
        enclosing_brace[si] = bstack[-1] if bstack else -1
        k, txt, _, _ = st(si)
        if k == "punct" and txt == "{":
            bstack.append(si)
        elif k == "punct" and txt == "}" and bstack:
            bstack.pop()

    # Pass 1: Drop `let` keyword in `if let`, `&& let`, `while let`, and `let Pat = ... else`
    # Track edits on toks as replacements or deletions
    repl = {}  # tok_idx -> new_str ('' to delete)
    # Also delete single following space when deleting `let`
    for si in range(S):
        k, txt, _, _ = st(si)
        if k == "word" and txt == "let":
            # Check preceding sig token: if, &&, while, or stmt start (;, {, }, =>, or start)
            prev_t = st(si - 1)[1] if si > 0 else None
            is_let_form = (
                prev_t in ("if", "&&", "while", ";", "{", "}", "=>", None)
            )
            if not is_let_form:
                continue
            # Scan pattern:
            #   Ident (:: Ident)* ( ( ... ) | { ... } )?  OR  mut? Ident : Type  followed by `=`
            p = si + 1
            if p < S and st(p)[1] == "mut":
                p += 1
            if p >= S or st(p)[0] != "word":
                continue
            p += 1
            if p < S and st(p)[1] == ":":
                # Typed pattern `let v: Type = expr` -> scan to `=` at depth 0
                d = 0
                p += 1
                while p < S:
                    pt2 = st(p)[1]
                    if pt2 in ("(", "[", "{", "<"): d += 1
                    elif pt2 in (")", "]", "}", ">"):
                        if d > 0: d -= 1
                    elif d == 0 and pt2 == "=":
                        break
                    elif d == 0 and pt2 in (";", "=>"):
                        break
                    p += 1
            else:
                while p + 1 < S and st(p)[1] == "::" and st(p + 1)[0] == "word":
                    p += 2
                if p < S and st(p)[1] in ("(", "{") and p in match_close:
                    p = match_close[p] + 1
            if p < S and st(p)[0] == "punct" and st(p)[1] == "=":
                # Delete `let` and one trailing space, replace `=` with `:=`
                ti_let = sig_idx[si]
                repl[ti_let] = ""
                if ti_let + 1 < len(toks) and toks[ti_let + 1][0] == "ws" and toks[ti_let + 1][1] == " ":
                    repl[ti_let + 1] = ""
                repl[sig_idx[p]] = ":="

    # Apply Pass 1 first so Pass 2 sees clean `:=` tokens!
    if repl:
        parts = []
        for idx, t in enumerate(toks):
            parts.append(repl[idx] if idx in repl else t[1])
        src = "".join(parts)
        return migrate_grail(src, extra_types, is_expr_fragment=is_expr_fragment)

    # Helper: scan backwards from `end_si` (inclusive) to find the start of the base type atom
    # Returns (atom_start_si, is_paren_group, kind_tag) or None
    def find_type_atom_start(end_si):
        if end_si < 0:
            return None
        k, txt, _, _ = st(end_si)
        # Case 1: Parenthesized group `(...)`
        if k == "punct" and txt == ")" and end_si in match_open:
            return (match_open[end_si], True, "paren")
        # Case 2: Map `[K: V]` (not `[]` and not `[N]` — wait: `[K: V][]`)
        if k == "punct" and txt == "]" and end_si in match_open:
            oi = match_open[end_si]
            # Check if contains `:` at depth 0 inside `[...]` -> map `[K: V]`
            d = 0
            has_colon = False
            for j in range(oi + 1, end_si):
                jk, jt, _, _ = st(j)
                if jt in ("(", "[", "{"): d += 1
                elif jt in (")", "]", "}"): d -= 1
                elif d == 0 and jt == ":":
                    has_colon = True
                    break
            if has_colon:
                return (oi, False, "map")
            return None
        # Case 3: Generic `Name<...>` (possibly qualified `a::b::Name<...>`)
        if k == "punct" and txt == ">":
            # Scan backwards balancing < and >
            d = 1
            j = end_si - 1
            while j >= 0 and d > 0:
                jk, jt, _, _ = st(j)
                if jt == ">": d += 1
                elif jt == "<": d -= 1
                elif jt == ">>": d += 2
                elif jt in (";", "{", "}", ":=", "="):
                    if jt != "=":  # allow `<Rhs = Self>` or `<$E = no_suspend>`
                        return None
                j -= 1
            if d != 0 or j < 0:
                return None
            # Before `<` must be an identifier (possibly qualified `a::b::Name`)
            if st(j)[0] != "word" or st(j)[1] in KEYWORDS_NON_TYPE:
                return None
            while j >= 2 and st(j - 1)[1] == "::" and st(j - 2)[0] == "word":
                j -= 2
            return (j, False, "generic")
        # Case 3b: Optional type `T?` before `[]` (e.g. `bool?[]` -> `[](bool?)`)
        if k == "punct" and txt == "?":
            inner = find_type_atom_start(end_si - 1)
            if inner is not None:
                return (inner[0], False, "opt")
        # Case 4: Simple/qualified identifier `u8`, `string`, `Atom`, `a::b::Item`, `Self::Item`, `T`
        if k == "word" and txt not in KEYWORDS_NON_TYPE:
            j = end_si
            while j >= 2 and st(j - 1)[1] == "::" and st(j - 2)[0] == "word":
                j -= 2
            return (j, False, "ident")
        return None

    # Helper: determine if `atom_start_si` is in TYPE position or EXPRESSION position
    def is_type_position(atom_start_si, after_close_si):
        if is_expr_fragment:
            return False
        # Check enclosing brace
        eb = enclosing_brace[atom_start_si]
        eb_kind = brace_kind.get(eb, "top") if eb != -1 else "top"

        # Top-level or inside struct/enum/interface/impl-header (except struct field default expr after `=`)
        if eb_kind == "type_decl":
            q = atom_start_si - 1
            while q > eb:
                qt = st(q)[1]
                if qt == "=":
                    return False
                if qt in (",", ";", "{", ":"):
                    break
                q -= 1
            return True

        # Check token immediately preceding atom_start_si
        if atom_start_si == 0:
            return False
        pk, pt, _, _ = st(atom_start_si - 1)

        # Bare or bound type match arm: `T[] => ...`, `v: T[] => ...`
        after_t0 = st(after_close_si)[1] if after_close_si < S else None
        if after_t0 == "=>" and pt in ("{", ",", ":", "|"):
            return True

        # Unambiguous type introducers:
        if pt in ("->", "as", "impl"):
            return True
        if pt == "for":
            # `impl I for T[]` (type!) vs `for x in T[]` (Wait: `in` precedes `T[]` in `for x in T[]`, NOT `for`!)
            return True
        if pt == "!":
            # In Grail, `!` immediately before `T[]` is always a result type (`!T[]` or `E!T[]`), never boolean NOT on a vector!
            return True
        if pt == ">":
            # `impl<T> T[]` / `impl<T: Foo> T[]` -> scan back past balanced `<...>` for `impl`!
            gd = 1
            q = atom_start_si - 2
            while q >= 0 and gd > 0:
                qt = st(q)[1]
                if qt == ">": gd += 1
                elif qt == ">>": gd += 2
                elif qt == "<": gd -= 1
                q -= 1
            if q >= 0 and st(q)[1] == "impl":
                return True
            return False
        if pt in ("&", "&&", "^", "*", "**"):
            # Could `&u8[]` or `^u8[]` be expression?
            # `^u8[]` (box an empty vec!) vs `fn f(x: ^u8[])`!
            # Check what precedes the prefix operator `&`/`^`/`*`!
            j = atom_start_si - 1
            while j > 0 and (st(j)[1] in ("&", "&&", "^", "*", "**", "mut") or (st(j)[0] == "word" and j >= 1 and st(j - 1)[1] == "&")):
                j -= 1
            # Now check if `j` is itself in a type position
            return is_type_position(j + 1 if st(j)[1] not in ("&", "&&", "^", "*", "**", "mut") else j, after_close_si)

        if pk == "word" and atom_start_si >= 2 and st(atom_start_si - 2)[1] == "&":
            # Lifetime-annotated reference `&a T[]`!
            return is_type_position(atom_start_si - 2, after_close_si)

        if pt == "mut":
            # `&mut T[]` / `*mut T[]` -> type!
            if atom_start_si >= 2 and st(atom_start_si - 2)[1] in ("&", "*"):
                return is_type_position(atom_start_si - 2, after_close_si)
            # `&a mut T[]` -> type!
            if atom_start_si >= 3 and st(atom_start_si - 3)[1] == "&":
                return is_type_position(atom_start_si - 3, after_close_si)
            return False

        # Preceded by `:`
        if pt == ":":
            # Distinguish:
            # - struct literal `Foo { field: u8[] }` -> EXPR!
            # - map literal `["k": u8[]]` -> EXPR!
            # - named call arg `foo(arg: u8[])` -> EXPR!
            # - type annotation `x: u8[] = ...`, `fn f(x: u8[])`, `const X: u8[] =`, `static X: u8[] =`, `struct S { f: u8[] }`, `[K: V[]]` -> TYPE!
            # Look at the token right after the vector!
            after_t = st(after_close_si)[1] if after_close_si < S else None
            # In `x: T[] = ...` or `mut x: T[] = ...`, `=` follows!
            if after_t in ("=", "|", "!", "?", "requires", "ensures"):
                return True
            # Inside `fn name(...)` parameter list or `|...|` closure param list
            # Walk back to enclosing `(`, `[`, `{`, `|`
            # Check if preceded by `(` of `fn` or `Fn` or `|`:
            j = atom_start_si - 2  # token before `:`
            # If inside `[` ... `]` map type `[K: V[]]` vs map literal `["k": u8[]]`:
            # Walk up enclosing delimiter!
            d = 0
            encl_delim = None
            encl_pos = -1
            for q in range(atom_start_si - 1, -1, -1):
                qt = st(q)[1]
                if qt in (")", "]", "}"): d += 1
                elif qt in ("(", "[", "{"):
                    if d == 0:
                        encl_delim = qt
                        encl_pos = q
                        break
                    d -= 1
                elif d == 0 and qt in (";", "=>"):
                    break
            # Check if inside closure parameter list `|a: T[], b: U|` (even when nested inside a function call `foo(..., |a: T[]| ...)`!)
            if after_t in ("|", ","):
                d_cl = 0
                for q in range(atom_start_si - 1, max(-1, atom_start_si - 60), -1):
                    qt = st(q)[1]
                    if qt in (")", "]", "}", ">"): d_cl += 1
                    elif qt in ("(", "[", "{", "<"):
                        if d_cl == 0:
                            break
                        d_cl -= 1
                    elif d_cl == 0:
                        if qt in (";", ":=", "=", "=>", "return"):
                            break
                        if qt == "|":
                            # Confirm this `|` opens a closure (preceded by `(`, `,`, `:=`, `=`, `{`, `[`, `]`, `=>`, `return`, or start)
                            if q == 0 or st(q - 1)[1] in ("(", ",", ":=", "=", "{", "[", "]", "=>", "return", ":"):
                                return True
                            break

            if encl_delim == "(":
                # Check if `(` belongs to `fn name(...)`, `fn(...)`, `Fn(...)`, `FnMut(...)`, `FnOnce(...)`, `cfn(...)`, or enum variant in decl!
                # Check token before `(` (skipping optional `<...>`):
                q = encl_pos - 1
                if q >= 0 and st(q)[1] == ">":
                    gd = 1
                    q -= 1
                    while q >= 0 and gd > 0:
                        if st(q)[1] == ">": gd += 1
                        elif st(q)[1] == "<": gd -= 1
                        q -= 1
                if q >= 0 and st(q)[1] in ("fn", "cfn", "Fn", "FnMut", "FnOnce"):
                    return True
                if q >= 1 and st(q)[0] == "word" and st(q - 1)[1] == "fn":
                    return True
                # Otherwise `foo(label: u8[])` -> named arg -> EXPR!
                return False
            if encl_delim == "[":
                # `[K: V[]]` vs `["k": u8[]]`: check token right after `[`
                first_in = st(encl_pos + 1)
                if first_in[0] in ("str", "num", "char", "fstr"):
                    return False  # map literal!
                # Check if followed by `()` or `::` or in type pos!
                if encl_pos in match_close:
                    mc = match_close[encl_pos]
                    if mc + 1 < S and st(mc + 1)[1] in ("(", "::"):
                        return True  # `[K: V[]]()` map constructor type!
                    return is_type_position(encl_pos, mc + 1)
                return False
            if encl_delim == "{":
                # Inside `{ ... }`: could be `x: T[] = ...` (already caught by after_t == '='),
                # or match arm `v: T[] => ...` (after_t == '=>'),
                # or struct literal `Foo { field: u8[] }` (EXPR!)
                if after_t == "=>":
                    return True
                if eb_kind in ("type_decl", "impl", "top"):
                    return True
                return False
            # Closure param `|x: u8[]|` -> check if `|` follows at depth 0
            if after_t in ("|", ","):
                # Scan backwards to see if inside `|...|`
                for q in range(atom_start_si - 1, max(-1, atom_start_si - 25), -1):
                    qt = st(q)[1]
                    if qt in (";", "{", "}", ":=", "="):
                        break
                    if qt == "|":
                        return True
            return True

        # Preceded by `=`
        if pt == "=":
            # `type Alias = T[];` or `<Rhs = T[]>` -> TYPE!
            # `x = T[];` or `x: Option<u64> = T[];` or `slots.* = T[];` -> EXPR!
            # Scan backwards at depth 0 for `type` or unmatched `<`; NEVER cross `}` or statement boundaries!
            d = 0
            gd = 0
            for q in range(atom_start_si - 2, max(-1, atom_start_si - 40), -1):
                qt = st(q)[1]
                if qt == "}":
                    return False
                if qt in (")", "]"): d += 1
                elif qt in ("(", "[", "{"):
                    if d == 0:
                        return False
                    d -= 1
                elif d == 0:
                    if qt == ">": gd += 1
                    elif qt == ">>": gd += 2
                    elif qt == "<":
                        if gd == 0:
                            # Verify `<` opens a generic param list (preceded by type/fn/interface/impl name, not expr)
                            return True
                        gd -= 1
                    elif gd == 0:
                        if qt == "type":
                            return True
                        if qt in (";", "=>", ":=", "static", "const", "mut", "return", "while", "if", "for", "loop", "match", "."):
                            return False
            return False

        # Preceded by `<` or `,` inside `<...>` (generic type args!) or `(` / `,` inside tuple/fn type
        if pt == "<":
            # Distinguish generic type args `Map<u8[], u64>` / `foo::<u8[]>` / `sizeof<u8[]>()` from comparison `a < u8[]` (impossible to compare with empty vec!)
            return True

        if pt == ",":
            # Find enclosing delimiter `(`, `[`, `{`, `<`
            d = 0
            for q in range(atom_start_si - 1, -1, -1):
                qt = st(q)[1]
                if qt in (")", "]", "}"): d += 1
                elif qt == ">":
                    # Only treat `>` as closing generic if not `->` or `=>`
                    d += 1
                elif qt in ("(", "[", "{", "<"):
                    if d == 0:
                        if qt == "<":
                            return True
                        if qt == "[":
                            return False  # inside vector/array literal `[a, u8[]]` -> EXPR!
                        if qt == "{":
                            return eb_kind == "type_decl"
                        if qt == "(":
                            # Could be fn type `fn(u64, u8[])`, tuple type `(u64, u8[])`, enum variant decl `Foo(u64, u8[])`, OR call `foo(a, u8[])`!
                            if q in match_close:
                                return is_type_position(q, match_close[q] + 1)
                            return False
                    d -= 1
                elif d == 0 and qt in (";", ":=", "=>", "return"):
                    return False
            return False

        if pt == "(":
            # Could be:
            # - `(T[])?` (after `)` is `?`) -> TYPE!
            # - `fn(T[]) -> ...` -> TYPE!
            # - `Fn(T[]) -> ...` -> TYPE!
            # - tuple type `(T[], U)` in type position -> TYPE!
            # - enum variant payload `Variant(T[])` inside `enum` decl -> already handled by eb_kind == 'type_decl'!
            # - `foo(u8[])` -> EXPR!
            # - `Some(u8[])` -> EXPR!
            # - `(u8[])` in expr -> EXPR!
            open_si = atom_start_si - 1
            if open_si in match_close:
                close_si = match_close[open_si]
                # Check token before `(`: `fn`, `cfn`, `Fn`, `FnMut`, `FnOnce`
                q = open_si - 1
                if q >= 0 and st(q)[1] == ">":
                    gd = 1
                    q -= 1
                    while q >= 0 and gd > 0:
                        if st(q)[1] == ">": gd += 1
                        elif st(q)[1] == "<": gd -= 1
                        q -= 1
                if q >= 0 and st(q)[1] in ("fn", "cfn", "Fn", "FnMut", "FnOnce"):
                    return True
                # Check if `(` is itself in type position (e.g., `(T[])?`, `x: (T[], U)`, `[N](T[])`)!
                if close_si + 1 < S and st(close_si + 1)[1] in ("?", "!", "|"):
                    # Wait: `Some(u8[])?` could be propagation on a call result, ONLY if preceded by a function name!
                    # In `(T[])?`, token before `(` is NOT a word (or is a type introducer keyword)!
                    if open_si == 0 or st(open_si - 1)[0] != "word" or st(open_si - 1)[1] in ("return", "in", "as", "for"):
                        if open_si > 0 and st(open_si - 1)[1] not in ("return", "if", "while"):
                            return is_type_position(open_si, close_si + 1)
                if close_si + 2 < S and st(close_si + 1)[1] == "[" and st(close_si + 2)[1] == "]":
                    # `(T[])[]` or `(&a T[])[]` -> inside `(...)` is ALWAYS the element type!
                    if open_si == 0 or st(open_si - 1)[0] != "word" or st(open_si - 1)[1] in KEYWORDS_NON_TYPE:
                        return True
                if open_si > 0 and st(open_si - 1)[1] == "]":
                    # `[N](T[])`!
                    return True
                return is_type_position(open_si, close_si + 1)
            return False

        if pt == "[":
            # `[T[]]` slice of vectors (e.g. `&[u8[]]`) OR `[u8[]: V]` map type vs `[u8[]]` vector literal!
            open_si = atom_start_si - 1
            if open_si in match_close:
                close_si = match_close[open_si]
                # Check if `&[T[]]` / `&mut [T[]]` / `impl [T[]]` / `[T[]: V]`!
                if open_si > 0 and st(open_si - 1)[1] in ("&", "mut", "impl"):
                    return True
                if open_si > 1 and st(open_si - 2)[1] == "&":
                    return True
                if after_close_si < S and st(after_close_si)[1] == ":":
                    # `[T[]: V]` map type vs `[expr: val]` map literal (nobody keys a map literal by empty vec `u8[]`)
                    return True
            return False

        if pt == "]":
            # `[N]T[]` or `[]T[]` or `impl<T> [T]` — if preceded by `[N]`, check if `[N]` is an array type!
            if (atom_start_si - 1) in match_open:
                oi = match_open[atom_start_si - 1]
                # `[4]u8[]` -> type!
                return True
            return False

        if pt == "|":
            # Union type `A | B[]` vs closure `|x| u8[]`!
            # In closure `|x| u8[]`, wait: `u8[]` is an expression if `|` closes closure params!
            # In union type `E1 | E2[]`, `|` is followed by `!` or in type pos!
            # Check if `|` is inside type context by scanning backwards to enclosing delimiter/introducer
            d = 0
            for q in range(atom_start_si - 2, max(-1, atom_start_si - 40), -1):
                qt = st(q)[1]
                if qt in (")", "]", "}"): d += 1
                elif qt in ("(", "[", "{"):
                    if d == 0:
                        return is_type_position(q + 1, after_close_si)
                    d -= 1
                elif d == 0:
                    if qt in ("->", ":", "type"):
                        return True
                    if qt in ("|", ":=", "=", "return", "=>", ";"):
                        return False
            return False

        # Preceded by `:=`, `return`, `=>`, `{`, `;`, etc. -> EXPRESSION!
        if pt in (":=", "return", "=>", "{", ";", "??", "==", "!=", "+", "-", "/", "%", "&&", "||", "in"):
            return False

        return False

    # Pass 2: Rewrite all postfix `[]` chains (`T[]`, `T[][]`, `(T)[]`, `T[]::with_capacity`, `T[][a, b]`)
    # and typed vector literals (`u8[...]`, `Type[...]`, `(^dyn I)[...]`, `([4]f32)[...]`)!
    # Do this in a loop (fixed point) because nested conversions like `u8[][u8[1], u8[]]` are super clean iteratively!
    edits = []  # list of (start_char, end_char, replacement)

    def should_unwrap_parens(inner_str: str, open_si: int, close_si: int) -> bool:
        # Unwrap `(X)` -> `X` in `[]X` ONLY when `X` does NOT have top-level `?`, `!`, `|`, or `,` (tuple)!
        d = 0
        for j in range(open_si + 1, close_si):
            jk, jt, _, _ = st(j)
            if jt in ("(", "[", "{", "<"): d += 1
            elif jt in (")", "]", "}", ">"): d -= 1
            elif d == 0 and jt in ("?", "!", "|", ","):
                return False
        return True

    # Collect non-overlapping postfix-[] spans first
    used_si = set()
    si = 0
    while si < S:
        if si in used_si:
            si += 1
            continue
        k, txt, _, _ = st(si)
        # Look for empty `[]` at `si, si+1` that is a POSTFIX suffix (NOT a standalone `[]` or prefix `[]T`)!
        if k == "punct" and txt == "[" and si + 1 < S and st(si + 1)[1] == "]":
            # Check if preceded immediately (adjacent or after type atom) by a type atom!
            # Wait: distinguish:
            # - Standalone `[]` (e.g. `= []`, `return []`, `foo([])`, `[] |x|`) -> preceded by `=`, `return`, `(`, `,`, `:=`, `{`, `[`, `=>`, `:`, etc. -> NOT a postfix!
            # - Prefix `[]T` (already migrated!) -> preceded by `:`, `->`, `:=`, `=`, `(`, `,`, `[`, `]`, etc.
            # So it is a POSTFIX `[]` ONLY IF `si - 1` can end a type atom AND `si - 1` is NOT itself a prefix `[]`!
            # Specifically: `st(si - 1)` is `word` (not keyword), `)`, `>`, or `]` of `[K: V]` (NOT `[]` and NOT `[N]`!).
            atom = find_type_atom_start(si - 1) if (si > 0 and st(si - 1)[3] == st(si)[2]) else None
            # Make sure it wasn't an already-migrated prefix `[]T`? Wait: in `[]T`, `[]` is BEFORE `T`, not AFTER `T`!
            # What if we have `[]T[]` (never happens unless nested like `[][4]f32` where `[]` is followed by `[4]`, which has `st(si - 1)` NOT ending an atom since `si - 1` is `]` of `[]` -> `find_type_atom_start` returns None for `[]`!).
            # WAIT: what about `a[i]`? That's not empty `[]`!
            # What about `foo()[]`? `find_type_atom_start` on `)` of `foo()` would match `(...)` — check that `(` wasn't preceded by a function name!
            if atom is not None:
                a_start, is_paren, akind = atom
                if is_paren and a_start > 0 and st(a_start - 1)[0] == "word" and st(a_start - 1)[1] not in KEYWORDS_NON_TYPE:
                    # That's `func()[]` (impossible in Grail, skip)
                    atom = None
                # Also skip `fn f() []` or `if (cond) []`
                if is_paren and a_start > 0 and st(a_start - 1)[1] in ("if", "while", "for", "match"):
                    atom = None
                # Also skip `[K: V]()` -> here `]` is followed by `(`, not `[]`
                # Also check `a_start` is not preceded by `.` (like `x.foo[]` - impossible, or `x.len()` followed by something)
                if atom is not None and a_start > 0 and st(a_start - 1)[1] == ".":
                    atom = None
                # Also make sure `st(a_start)` is not an expression-only word like `self`? Wait: `Self[]` IS a type, `self[]` is never valid.
                if atom is not None and akind == "ident" and st(a_start)[1] == "self":
                    atom = None

            if atom is not None:
                a_start, is_paren, akind = atom
                # Count consecutive `[]` suffixes: `u8[][]` -> k_vecs = 2
                end_br = si
                k_vecs = 0
                while end_br + 1 < S and st(end_br)[1] == "[" and st(end_br + 1)[1] == "]":
                    k_vecs += 1
                    end_br += 2
                # Check if followed by `[` (non-empty literal, e.g., `u8[][a, b]`)!
                has_lit_brackets = (end_br < S and st(end_br)[1] == "[" and not (end_br + 1 < S and st(end_br + 1)[1] == "]"))
                has_with_cap = (end_br + 1 < S and st(end_br)[1] == "::" and st(end_br + 1)[1] == "with_capacity")
                # Check if wrapped in `[N](T[])` — if outer `(` at `a_start - 1` and `)` at `end_br` and preceded by `[N]`!
                unwrap_outer_array_parens = (
                    a_start >= 2 and st(a_start - 1)[1] == "(" and (a_start - 1) in match_close
                    and match_close[a_start - 1] == end_br
                    and st(a_start - 2)[1] == "]" and (a_start - 2) in match_open
                )

                atom_src = src[st(a_start)[2]:st(si - 1)[3]]
                if is_paren and should_unwrap_parens(atom_src, a_start, si - 1):
                    # Strip outer parens: `(^dyn Shape)` -> `^dyn Shape`, `([4]f32)` -> `[4]f32`, `(&T)` -> `&T`
                    inner_s = st(a_start + 1)[2]
                    inner_e = st(si - 2)[3]
                    atom_src = src[inner_s:inner_e]
                elif akind == "opt":
                    atom_src = "(" + atom_src + ")"

                prefix = "[]" * (k_vecs + (1 if has_lit_brackets else 0))

                if has_lit_brackets:
                    # `u8[][a, b]` -> `[][]u8[a, b]`
                    rep = prefix + atom_src
                    char_s = st(a_start)[2]
                    char_e = st(end_br - 1)[3]
                    edits.append((char_s, char_e, rep))
                    for u in range(a_start, end_br): used_si.add(u)
                    si = end_br
                    continue
                elif has_with_cap:
                    # `u8[]::with_capacity(n)` -> `[]u8::with_capacity(n)`
                    rep = prefix + atom_src
                    char_s = st(a_start)[2]
                    char_e = st(end_br - 1)[3]
                    edits.append((char_s, char_e, rep))
                    for u in range(a_start, end_br): used_si.add(u)
                    si = end_br
                    continue
                elif unwrap_outer_array_parens:
                    # `[N](T[])` -> `[N][]T`
                    rep = prefix + atom_src
                    char_s = st(a_start - 1)[2]
                    char_e = st(end_br)[3]
                    edits.append((char_s, char_e, rep))
                    for u in range(a_start - 1, end_br + 1): used_si.add(u)
                    si = end_br + 1
                    continue
                else:
                    # Distinguish type `[]T` vs empty vector expression `[]T()`!
                    tpos = is_type_position(a_start, end_br)
                    # Check if followed by `?` in type position (`T[]?` -> `([]T)?`)!
                    needs_opt_parens = tpos and (end_br < S and st(end_br)[1] in ("?", "??"))
                    if tpos:
                        rep = ("(" + prefix + atom_src + ")") if needs_opt_parens else (prefix + atom_src)
                    else:
                        rep = prefix + atom_src + "()"
                    char_s = st(a_start)[2]
                    char_e = st(end_br - 1)[3]
                    edits.append((char_s, char_e, rep))
                    for u in range(a_start, end_br): used_si.add(u)
                    si = end_br
                    continue
        si += 1

    if edits:
        edits.sort(key=lambda x: x[0])
        out = []
        pos = 0
        for cs, ce, rep in edits:
            if cs < pos:
                continue  # overlap (will be caught on next fixed-point pass!)
            out.append(src[pos:cs])
            out.append(rep)
            pos = ce
        out.append(src[pos:])
        src = "".join(out)
        return migrate_grail(src, extra_types, is_expr_fragment=is_expr_fragment)

    # Pass 3: Rewrite typed non-empty vector literals `<Type>[elem1, ...]` / `<Type>[val; n]` -> `[]<Type>[...]`!
    # Never touch already-migrated `[]<Type>[...]` (check token before atom_start != `]` of `[]`)!
    edits3 = []
    si = 0
    while si < S:
        k, txt, _, _ = st(si)
        if k == "punct" and txt == "[" and si > 0 and not (si + 1 < S and st(si + 1)[1] == "]"):
            # Must NOT be indexing an expression (like `a[i]`, `v[0]`, `arr[lo..hi]`, `f()[0]`, `TABLE[i]`)!
            atom = find_type_atom_start(si - 1)
            if atom is not None:
                a_start, is_paren, akind = atom
                # Skip if already prefixed by `[]` directly or through prefix type modifiers
                # (`[]u8[1, 2]`, `[]^dyn Shape[...]`, `[][4]f32[...]`, `[]&mut u8[...]`, `[][]u8[...]`)!
                p_chk = a_start - 1
                already_prefixed = False
                while p_chk >= 0:
                    pt_chk = st(p_chk)[1]
                    if pt_chk == "]" and p_chk in match_open:
                        oi_chk = match_open[p_chk]
                        if oi_chk == p_chk - 1:
                            already_prefixed = True
                            break
                        # `[N]` fixed-array prefix (e.g., `[][4]f32[...]`) -> keep walking left!
                        p_chk = oi_chk - 1
                        continue
                    elif pt_chk in ("^", "&", "*", "mut", "dyn"):
                        p_chk -= 1
                        continue
                    elif st(p_chk)[0] == "word" and p_chk >= 1 and st(p_chk - 1)[1] == "&":
                        # lifetime after `&` (e.g. `[]&a u8[...]`)
                        p_chk -= 2
                        continue
                    break
                if already_prefixed:
                    si += 1
                    continue
                # Skip if preceded by `.` (field indexing `s.items[i]`)
                if a_start > 0 and st(a_start - 1)[1] == ".":
                    si += 1
                    continue
                # Decide if this atom is a TYPE literal head!
                is_vec_lit_head = False
                if akind == "ident":
                    # Check last segment name
                    head_name = st(si - 1)[1]
                    # Check not preceded by `static`/`const` indexing or local variable
                    if head_name in PRIMITIVE_TYPES:
                        is_vec_lit_head = True
                    elif head_name in file_types and head_name not in file_values:
                        is_vec_lit_head = True
                    elif head_name in known_types and head_name not in file_values:
                        if is_camel_type_name(head_name):
                            is_vec_lit_head = True
                    elif is_camel_type_name(head_name) and head_name not in file_values:
                        # CamelCase name followed by `[`: in Grail, struct/enum types are CamelCase, locals are snake_case, constants are ALL_CAPS!
                        # Extra check: don't touch `Foo[i]` if it's a slice/range `Foo[a..b]` or single simple index?
                        # Wait: `Atom[a]` CAN be a 1-element vector literal `Atom[atom]`!
                        # Only exclude if `head_name` is in `file_values` (const/static)!
                        is_vec_lit_head = True
                    elif a_start + 2 <= si - 1 and st(a_start)[1] == "Self" and st(a_start + 1)[1] == "::":
                        is_vec_lit_head = True
                elif akind == "generic":
                    # `Option<u64>[...]`, `Map<K, V>[...]`, `Pair<u64, u64>[...]` -> ALWAYS a type literal!
                    # (Wait: generic fn call `foo<T>()[i]` ends in `)`, not `>`!)
                    is_vec_lit_head = True
                elif akind == "paren":
                    # `([4]f32)[...]`, `(^dyn Shape)[...]`, `(&u8)[...]`, `(u64?)[...]`!
                    # Must NOT be an expression like `(a + b)[i]` or `(&v)[i]` or `foo()[i]`!
                    # Check if `(` is NOT preceded by an identifier (`foo()[i]`) AND inside `(...)` starts with a type (`^dyn`, `[N]`, primitive, CamelCase type, `&` + type)!
                    if a_start > 0 and st(a_start - 1)[0] == "word" and st(a_start - 1)[1] not in KEYWORDS_NON_TYPE:
                        is_vec_lit_head = False
                    else:
                        # Inspect first token inside `(`
                        inner0 = st(a_start + 1)
                        inner1 = st(a_start + 2) if a_start + 2 < si - 1 else None
                        if inner0[1] == "^" and inner1 and inner1[1] == "dyn":
                            is_vec_lit_head = True
                        elif inner0[1] == "[" and (a_start + 1) in match_close:
                            # `([4]f32)[...]` or `([u64: u64])[...]` — check token after matching `]` inside `(...)`
                            mc = match_close[a_start + 1]
                            if mc + 1 < si - 1 and st(mc + 1)[0] == "word":
                                is_vec_lit_head = True
                            elif mc == si - 2:
                                # `([K: V])[...]`
                                d = 0
                                for q in range(a_start + 2, mc):
                                    if st(q)[1] in ("(", "[", "{"): d += 1
                                    elif st(q)[1] in (")", "]", "}"): d -= 1
                                    elif d == 0 and st(q)[1] == ":":
                                        is_vec_lit_head = True
                        elif inner0[0] == "word" and (inner0[1] in PRIMITIVE_TYPES or is_camel_type_name(inner0[1])):
                            # `(u64?)[...]`, `(u64, u64)[...]`, `(Point?)[...]` — verify no expr operators like `+`, `==`, `=` inside!
                            d = 0
                            ok_ty = True
                            has_ty_marker = False
                            for q in range(a_start + 1, si - 1):
                                qt = st(q)[1]
                                if qt in ("(", "[", "{", "<"): d += 1
                                elif qt in (")", "]", "}", ">"): d -= 1
                                elif d == 0:
                                    if qt in ("?", "!", "|", ","):
                                        has_ty_marker = True
                                    elif qt in ("+", "-", "/", "%", "==", "!=", "&&", "||", ":=", "="):
                                        ok_ty = False
                            if ok_ty and has_ty_marker:
                                is_vec_lit_head = True
                        elif inner0[1] == "&":
                            # `(&u8)[...]`, `(&mut u64)[...]` vs `(&v)[i]`!
                            t_after = a_start + 2
                            if t_after < si - 1 and st(t_after)[1] == "mut":
                                t_after += 1
                            if t_after < si - 1 and (st(t_after)[1] in PRIMITIVE_TYPES or is_camel_type_name(st(t_after)[1]) or st(t_after)[1] == "["):
                                is_vec_lit_head = True

                if is_vec_lit_head:
                    atom_src = src[st(a_start)[2]:st(si - 1)[3]]
                    if is_paren and should_unwrap_parens(atom_src, a_start, si - 1):
                        atom_src = src[st(a_start + 1)[2]:st(si - 2)[3]]
                    edits3.append((st(a_start)[2], st(si - 1)[3], "[]" + atom_src))
        si += 1

    if edits3:
        edits3.sort(key=lambda x: x[0])
        out = []
        pos = 0
        for cs, ce, rep in edits3:
            if cs < pos:
                continue
            out.append(src[pos:cs])
            out.append(rep)
            pos = ce
        out.append(src[pos:])
        src = "".join(out)
        return migrate_grail(src, extra_types, is_expr_fragment=is_expr_fragment)

    return src
