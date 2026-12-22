"""Dual-use GDB pretty-printer and structured JSON decoder for Grail DWARF values.

Usage 1 (standalone in GDB):
    (gdb) source tools/grail_dbg/pretty.py

Usage 2 (inside gdb_driver.py):
    from grail_dbg.pretty import encode_value, register_printers
"""

from __future__ import annotations

import json
import math
from typing import Any, Dict, List, Optional, Set, Tuple

try:
    import gdb  # type: ignore
except ImportError:  # pragma: no cover - imported outside gdb for introspection
    gdb = None  # type: ignore

__all__ = [
    "encode_value",
    "format_value_text",
    "register_printers",
    "GrailPrettyPrinter",
]

_MAX_SANE_LEN = 16 * 1024 * 1024  # 16 MiB
_MIN_VALID_PTR = 0x1000


def _strip(t: Any) -> Any:
    try:
        return t.strip_typedefs()
    except Exception:
        return t


def _clean_type_name(t: Any) -> str:
    raw = (getattr(t, "tag", None) or getattr(t, "name", None) or str(t) or "").strip()
    if raw.startswith("struct "):
        raw = raw[len("struct ") :]
    raw = raw.replace(" []", "[]")
    return raw.strip()


def _safe_int(val: Any) -> Optional[int]:
    try:
        return int(val)
    except Exception:
        return None


def _safe_read_bytes(addr: int, size: int) -> Optional[bytes]:
    if gdb is None or addr < _MIN_VALID_PTR or size < 0 or size > _MAX_SANE_LEN:
        return None
    if size == 0:
        return b""
    try:
        mem = gdb.selected_inferior().read_memory(addr, size)
        return mem.tobytes()
    except Exception:
        return None


def _is_slice_struct_type(t: Any) -> bool:
    st = _strip(t)
    if gdb is None or st.code != gdb.TYPE_CODE_STRUCT:
        return False
    tag = _clean_type_name(st)
    if tag.endswith("[]") or tag.startswith("[]") or tag.startswith("&[") or tag.startswith("&mut ["):
        return True
    try:
        flds = [f.name for f in st.fields() if f.name]
    except Exception:
        return False
    if flds in (["data", "len", "cap"], ["data", "len"]):
        try:
            data_t = _strip(st["data"].type)
            return data_t.code == gdb.TYPE_CODE_PTR
        except Exception:
            return False
    return False


def _is_byte_elem_type(t: Any) -> bool:
    st = _strip(t)
    if gdb is None:
        return False
    if st.sizeof != 1:
        return False
    name = (getattr(st, "name", None) or str(st) or "").lower()
    if name in ("char", "unsigned char", "signed char", "u8", "i8", "uint8_t", "int8_t"):
        return True
    return st.code in (gdb.TYPE_CODE_INT, gdb.TYPE_CODE_CHAR)


def _is_grail_enum_struct_type(t: Any) -> bool:
    st = _strip(t)
    if gdb is None or st.code != gdb.TYPE_CODE_STRUCT:
        return False
    try:
        fields = [f for f in st.fields() if f.name]
    except Exception:
        return False
    if len(fields) != 2:
        return False
    if fields[0].name != "tag" or fields[1].name != "payload":
        return False
    return _strip(fields[0].type).code == gdb.TYPE_CODE_ENUM


def _unwrap_ptr_to_struct(val: Any, predicate, max_deref: int = 2) -> Tuple[Optional[Any], Optional[int], Optional[str]]:
    """Unwrap 0..max_deref pointer indirections to a struct satisfying `predicate`.

    Returns (struct_val, ptr_addr_or_None, error_or_None).
    """
    cur = val
    last_ptr: Optional[int] = None
    for depth in range(max_deref + 1):
        st = _strip(cur.type)
        if st.code == gdb.TYPE_CODE_STRUCT:
            if predicate(st):
                return cur, last_ptr, None
            return None, None, None
        if st.code == gdb.TYPE_CODE_PTR and depth < max_deref:
            addr = _safe_int(cur)
            if addr is None:
                return None, None, "unreadable pointer"
            if addr == 0:
                # Check whether the ultimate target matches predicate
                tgt = st.target()
                for _ in range(max_deref - depth):
                    tt = _strip(tgt)
                    if tt.code == gdb.TYPE_CODE_STRUCT and predicate(tt):
                        return None, 0, "null"
                    if tt.code == gdb.TYPE_CODE_PTR:
                        tgt = tt.target()
                    else:
                        break
                return None, None, None
            if addr < _MIN_VALID_PTR:
                tgt = st.target()
                for _ in range(max_deref - depth):
                    tt = _strip(tgt)
                    if tt.code == gdb.TYPE_CODE_STRUCT and predicate(tt):
                        return None, addr, f"invalid pointer {hex(addr)}"
                    if tt.code == gdb.TYPE_CODE_PTR:
                        tgt = tt.target()
                    else:
                        break
                return None, None, None
            last_ptr = addr
            try:
                cur = cur.dereference()
                # Touch first byte to confirm readable
                if _strip(cur.type).code == gdb.TYPE_CODE_PTR:
                    _ = int(cur)
            except Exception as exc:
                tgt = st.target()
                for _ in range(max_deref - depth):
                    tt = _strip(tgt)
                    if tt.code == gdb.TYPE_CODE_STRUCT and predicate(tt):
                        return None, addr, f"unreadable memory at {hex(addr)}: {exc}"
                    if tt.code == gdb.TYPE_CODE_PTR:
                        tgt = tt.target()
                    else:
                        break
                return None, None, None
        else:
            return None, None, None
    return None, None, None


def _decode_utf8_prefix(raw: bytes, truncated: bool) -> Optional[str]:
    if b"\x00" in raw:
        return None
    buf = raw
    if truncated:
        # Trim up to 3 trailing bytes if cut mid-codepoint
        for trim in range(4):
            try:
                text = (buf[: len(buf) - trim] if trim else buf).decode("utf-8", errors="strict")
                break
            except UnicodeDecodeError:
                text = None
        if text is None:
            return None
    else:
        try:
            text = buf.decode("utf-8", errors="strict")
        except UnicodeDecodeError:
            return None
    # Reject mostly-control binary buffers
    for ch in text:
        code = ord(ch)
        if code < 32 and ch not in ("\n", "\r", "\t"):
            return None
    return text


def _decode_slice(
    struct_val: Any,
    ptr_addr: Optional[int],
    *,
    depth: int,
    max_depth: int,
    max_elems: int,
    max_str: int,
    seen: Set[Tuple[int, str]],
) -> Dict[str, Any]:
    st = _strip(struct_val.type)
    tag = _clean_type_name(st)
    try:
        flds = [f.name for f in st.fields() if f.name]
        data_val = struct_val["data"]
        len_val = _safe_int(struct_val["len"])
        cap_val = _safe_int(struct_val["cap"]) if "cap" in flds else len_val
    except Exception as exc:
        return {
            "kind": "corrupt_slice",
            "type": tag,
            "ptr": hex(ptr_addr) if ptr_addr is not None else None,
            "error": str(exc),
        }

    data_addr = _safe_int(data_val)
    if len_val is None or cap_val is None or data_addr is None:
        return {
            "kind": "corrupt_slice",
            "type": tag,
            "ptr": hex(ptr_addr) if ptr_addr is not None else None,
            "error": "unreadable slice header",
        }

    if len_val < 0 or len_val > _MAX_SANE_LEN:
        return {
            "kind": "corrupt_slice",
            "type": tag,
            "len": len_val,
            "cap": cap_val,
            "data_ptr": hex(data_addr),
            "ptr": hex(ptr_addr) if ptr_addr is not None else None,
            "error": f"implausible length {len_val}",
        }

    if len_val > 0 and data_addr < _MIN_VALID_PTR:
        return {
            "kind": "corrupt_slice",
            "type": tag,
            "len": len_val,
            "cap": cap_val,
            "data_ptr": hex(data_addr),
            "ptr": hex(ptr_addr) if ptr_addr is not None else None,
            "error": f"invalid data pointer {hex(data_addr)}",
        }

    elem_t = _strip(data_val.type).target()
    elem_name = _clean_type_name(elem_t)

    # Byte slice / string: []u8 / &[u8] / string / view
    if _is_byte_elem_type(elem_t) or tag in ("u8[]", "[]u8", "&[u8]", "&mut [u8]", "string", "view"):
        read_n = min(len_val, max_str)
        truncated = len_val > max_str
        raw = _safe_read_bytes(data_addr, read_n) if read_n > 0 else b""
        if raw is None:
            return {
                "kind": "corrupt_slice",
                "type": tag,
                "len": len_val,
                "cap": cap_val,
                "data_ptr": hex(data_addr),
                "ptr": hex(ptr_addr) if ptr_addr is not None else None,
                "error": f"unreadable byte buffer at {hex(data_addr)}",
            }
        text = _decode_utf8_prefix(raw, truncated)
        if text is not None:
            out: Dict[str, Any] = {
                "kind": "string",
                "text": text,
                "len": len_val,
                "cap": cap_val,
                "ptr": hex(ptr_addr if ptr_addr is not None else data_addr),
            }
            if truncated:
                out["truncated"] = True
            return out
        return {
            "kind": "bytes",
            "hex": raw.hex(),
            "len": len_val,
            "cap": cap_val,
            "ptr": hex(ptr_addr if ptr_addr is not None else data_addr),
            "truncated": truncated,
        }

    # Typed slice / vec: T[]
    count = min(len_val, max_elems)
    items: List[Any] = []
    elem_err: Optional[str] = None
    for i in range(count):
        try:
            elem_val = (data_val + i).dereference()
            items.append(
                _encode(
                    elem_val,
                    depth=depth + 1,
                    max_depth=max_depth,
                    max_elems=max_elems,
                    max_str=max_str,
                    seen=seen,
                )
            )
        except Exception as exc:
            elem_err = f"element {i}: {exc}"
            break

    res: Dict[str, Any] = {
        "kind": "vec",
        "elem_type": elem_name,
        "len": len_val,
        "cap": cap_val,
        "ptr": hex(ptr_addr if ptr_addr is not None else data_addr),
        "items": items,
        "truncated": len_val > len(items),
    }
    if elem_err:
        res["error"] = elem_err
    return res


def _decode_enum(
    struct_val: Any,
    ptr_addr: Optional[int],
    *,
    depth: int,
    max_depth: int,
    max_elems: int,
    max_str: int,
    seen: Set[Tuple[int, str]],
) -> Dict[str, Any]:
    st = _strip(struct_val.type)
    raw_name = _clean_type_name(st)
    enum_name = raw_name[: -len(".value")] if raw_name.endswith(".value") else raw_name
    try:
        tag_val = struct_val["tag"]
        tag_int = _safe_int(tag_val)
        variant = str(tag_val)
        # Strip enum prefix if GDB qualifies it
        if "::" in variant:
            variant = variant.rsplit("::", 1)[-1]
        payload_val = _encode(
            struct_val["payload"],
            depth=depth + 1,
            max_depth=max_depth,
            max_elems=max_elems,
            max_str=max_str,
            seen=seen,
        )
    except Exception as exc:
        return {
            "kind": "enum",
            "type": enum_name,
            "ptr": hex(ptr_addr) if ptr_addr is not None else None,
            "error": str(exc),
        }

    out: Dict[str, Any] = {
        "kind": "enum",
        "type": enum_name,
        "variant": variant,
        "tag": tag_int,
        "payload": payload_val,
    }
    if ptr_addr is not None:
        out["ptr"] = hex(ptr_addr)
    return out


def _encode(
    val: Any,
    *,
    depth: int,
    max_depth: int,
    max_elems: int,
    max_str: int,
    seen: Set[Tuple[int, str]],
) -> Any:
    if gdb is None:
        return str(val)

    try:
        orig_t = val.type
        t = _strip(orig_t)
    except Exception as exc:
        return {"kind": "error", "error": str(exc)}

    # 1. Grail slice / string (inline, *, or **)
    sl_val, sl_ptr, sl_err = _unwrap_ptr_to_struct(val, _is_slice_struct_type, max_deref=2)
    if sl_err is not None:
        return {
            "kind": "null" if sl_err == "null" else "invalid_ptr",
            "type": str(orig_t),
            "ptr": hex(sl_ptr) if sl_ptr is not None else None,
            "error": None if sl_err == "null" else sl_err,
        }
    if sl_val is not None:
        return _decode_slice(
            sl_val,
            sl_ptr,
            depth=depth,
            max_depth=max_depth,
            max_elems=max_elems,
            max_str=max_str,
            seen=seen,
        )

    # 2. Grail enum ({tag: enum, payload}) (inline, *, or **)
    en_val, en_ptr, en_err = _unwrap_ptr_to_struct(val, _is_grail_enum_struct_type, max_deref=2)
    if en_err is not None:
        return {
            "kind": "null" if en_err == "null" else "invalid_ptr",
            "type": str(orig_t),
            "ptr": hex(en_ptr) if en_ptr is not None else None,
            "error": None if en_err == "null" else en_err,
        }
    if en_val is not None:
        return _decode_enum(
            en_val,
            en_ptr,
            depth=depth,
            max_depth=max_depth,
            max_elems=max_elems,
            max_str=max_str,
            seen=seen,
        )

    code = t.code

    # 3. Scalars
    if code == gdb.TYPE_CODE_BOOL:
        try:
            return bool(val)
        except Exception:
            return str(val)

    if code == gdb.TYPE_CODE_INT:
        iv = _safe_int(val)
        if iv is None:
            return str(val)
        # Check if Grail bool typed as 1-byte int named bool
        tname = (getattr(orig_t, "name", None) or getattr(t, "name", None) or "").strip()
        if tname == "bool":
            return bool(iv)
        return iv

    if code == gdb.TYPE_CODE_CHAR:
        iv = _safe_int(val)
        if iv is not None and 32 <= iv < 127:
            return chr(iv)
        return iv if iv is not None else str(val)

    if code == gdb.TYPE_CODE_FLT:
        try:
            fv = float(val)
            if math.isnan(fv):
                return "NaN"
            if math.isinf(fv):
                return "Infinity" if fv > 0 else "-Infinity"
            return fv
        except Exception:
            return str(val)

    if code == gdb.TYPE_CODE_ENUM:
        return {
            "kind": "enum_tag",
            "type": _clean_type_name(t),
            "variant": str(val),
            "value": _safe_int(val),
        }

    # 4. Fixed-size arrays
    if code == gdb.TYPE_CODE_ARRAY:
        try:
            lo, hi = t.range()
            length = max(0, hi - lo + 1)
        except Exception:
            length = 0
        elem_t = _strip(t.target())
        if _is_byte_elem_type(elem_t) and length > 0:
            try:
                addr = int(val.address) if val.address is not None else 0
                raw = _safe_read_bytes(addr, min(length, max_str)) if addr >= _MIN_VALID_PTR else None
                if raw is not None:
                    nul = raw.find(b"\x00")
                    if nul != -1:
                        raw = raw[:nul]
                    txt = _decode_utf8_prefix(raw, length > max_str)
                    if txt is not None:
                        return {"kind": "cstr", "text": txt, "len": len(txt)}
            except Exception:
                pass
        count = min(length, max_elems)
        items = []
        for i in range(count):
            try:
                items.append(
                    _encode(
                        val[i],
                        depth=depth + 1,
                        max_depth=max_depth,
                        max_elems=max_elems,
                        max_str=max_str,
                        seen=seen,
                    )
                )
            except Exception as exc:
                items.append({"kind": "error", "error": str(exc)})
                break
        return {
            "kind": "array",
            "elem_type": _clean_type_name(elem_t),
            "len": length,
            "items": items,
            "truncated": length > len(items),
        }

    # 5. Inline struct / union
    if code in (gdb.TYPE_CODE_STRUCT, gdb.TYPE_CODE_UNION):
        tname = _clean_type_name(t)
        if depth >= max_depth:
            return {"kind": "truncated", "type": tname}
        fields_out: Dict[str, Any] = {}
        try:
            for fld in t.fields():
                fname = fld.name or "<anon>"
                try:
                    fields_out[fname] = _encode(
                        val[fld],
                        depth=depth + 1,
                        max_depth=max_depth,
                        max_elems=max_elems,
                        max_str=max_str,
                        seen=seen,
                    )
                except Exception as exc:
                    fields_out[fname] = {"kind": "error", "error": str(exc)}
        except Exception as exc:
            return {"kind": "struct", "type": tname, "error": str(exc)}
        return {
            "kind": "union" if code == gdb.TYPE_CODE_UNION else "struct",
            "type": tname,
            "fields": fields_out,
        }

    # 6. Pointers (auto-deref struct/record pointers with cycle & depth protection)
    if code == gdb.TYPE_CODE_PTR:
        addr = _safe_int(val)
        if addr is None:
            return {"kind": "ptr", "type": str(orig_t), "addr": None}
        if addr == 0:
            return {"kind": "null", "type": str(orig_t), "ptr": "0x0"}
        tgt = _strip(t.target())
        if tgt.code in (gdb.TYPE_CODE_STRUCT, gdb.TYPE_CODE_UNION) and addr >= _MIN_VALID_PTR:
            tname = _clean_type_name(tgt)
            key = (addr, tname)
            if key in seen:
                return {"kind": "cycle", "type": tname, "ptr": hex(addr)}
            if depth >= max_depth:
                return {"kind": "truncated", "type": tname, "ptr": hex(addr)}
            seen_next = set(seen)
            seen_next.add(key)
            try:
                deref = val.dereference()
                rec = _encode(
                    deref,
                    depth=depth + 1,
                    max_depth=max_depth,
                    max_elems=max_elems,
                    max_str=max_str,
                    seen=seen_next,
                )
                if isinstance(rec, dict):
                    rec["ptr"] = hex(addr)
                return rec
            except Exception as exc:
                return {"kind": "ptr", "type": str(orig_t), "addr": hex(addr), "error": str(exc)}
        # Pointer to char: peek short C string safely
        if _is_byte_elem_type(tgt) and addr >= _MIN_VALID_PTR:
            raw = _safe_read_bytes(addr, min(64, max_str))
            if raw is not None:
                nul = raw.find(b"\x00")
                sample = raw[:nul] if nul != -1 else raw
                txt = _decode_utf8_prefix(sample, nul == -1)
                if txt is not None:
                    return {"kind": "cstr_ptr", "type": str(orig_t), "addr": hex(addr), "preview": txt}
        return {"kind": "ptr", "type": str(orig_t), "addr": hex(addr)}

    # Fallback
    try:
        return str(val)
    except Exception as exc:
        return {"kind": "error", "error": str(exc)}


def encode_value(
    val: Any,
    *,
    max_depth: int = 4,
    max_elems: int = 32,
    max_str: int = 256,
) -> Any:
    """Decode a gdb.Value into a clean JSON-serializable Python structure."""
    return _encode(
        val,
        depth=0,
        max_depth=max_depth,
        max_elems=max_elems,
        max_str=max_str,
        seen=set(),
    )


def format_value_text(decoded: Any, *, max_elems: int = 16) -> str:
    """Format an encoded Grail value into concise human-readable GDB text."""
    if not isinstance(decoded, dict):
        if isinstance(decoded, bool):
            return "true" if decoded else "false"
        return str(decoded)
    kind = decoded.get("kind")
    if kind == "string":
        txt = decoded.get("text", "")
        length = decoded.get("len", len(txt))
        suffix = "..." if decoded.get("truncated") else ""
        return f"{json.dumps(txt)}{suffix} (len={length})"
    if kind == "bytes":
        length = decoded.get("len", 0)
        hx = decoded.get("hex", "")[:64]
        suffix = "..." if len(decoded.get("hex", "")) > 64 or decoded.get("truncated") else ""
        return f"u8[len={length}] 0x{hx}{suffix}"
    if kind == "vec":
        et = decoded.get("elem_type", "?")
        length = decoded.get("len", 0)
        items = decoded.get("items", [])[:max_elems]
        rendered = ", ".join(format_value_text(it, max_elems=8) for it in items)
        if decoded.get("truncated") or len(decoded.get("items", [])) > max_elems:
            rendered = f"{rendered}, ..." if rendered else "..."
        return f"{et}[len={length}] {{{rendered}}}"
    if kind == "enum":
        tname = decoded.get("type", "Enum")
        var = decoded.get("variant", "?")
        payload = decoded.get("payload")
        if payload is None or payload == 0:
            return f"{tname}::{var}"
        return f"{tname}::{var}({format_value_text(payload)})"
    if kind == "struct":
        fields = decoded.get("fields", {})
        parts = [f"{k}={format_value_text(v, max_elems=8)}" for k, v in fields.items()]
        return f"{{{', '.join(parts)}}}"
    if kind == "null":
        return "null"
    if kind in ("corrupt_slice", "invalid_ptr"):
        return f"<{kind}: {decoded.get('error', 'invalid')}>"
    if kind == "ptr":
        return str(decoded.get("addr", "0x0"))
    return json.dumps(decoded, sort_keys=True)


class _GrailValuePrinter:
    def __init__(self, val: Any):
        self._val = val

    def to_string(self) -> str:
        decoded = encode_value(self._val, max_depth=3, max_elems=16, max_str=160)
        return format_value_text(decoded, max_elems=16)


class GrailPrettyPrinter:
    """GDB PrettyPrinter callable registered in gdb.pretty_printers."""

    name = "grail"
    enabled = True

    def __call__(self, val: Any) -> Optional[_GrailValuePrinter]:
        if gdb is None:
            return None
        try:
            t = _strip(val.type)
        except Exception:
            return None

        # Match Grail slices/strings (struct u8[], *, **; struct T[], *, **)
        if _matches_type_with_ptrs(t, _is_slice_struct_type, max_ptrs=2):
            return _GrailValuePrinter(val)

        # Match Grail enums (Shape / struct Foo.value / struct Foo.value * / **)
        if _matches_type_with_ptrs(t, _is_grail_enum_struct_type, max_ptrs=2):
            return _GrailValuePrinter(val)

        return None


def _matches_type_with_ptrs(t: Any, predicate, max_ptrs: int = 2) -> bool:
    cur = _strip(t)
    for _ in range(max_ptrs + 1):
        if cur.code == gdb.TYPE_CODE_STRUCT:
            return bool(predicate(cur))
        if cur.code == gdb.TYPE_CODE_PTR:
            cur = _strip(cur.target())
        else:
            return False
    return False


def register_printers(objfile: Any = None) -> GrailPrettyPrinter:
    """Register GrailPrettyPrinter idempotently in GDB."""
    printer = GrailPrettyPrinter()
    if gdb is None:
        return printer
    target = gdb.pretty_printers if objfile is None else objfile.pretty_printers
    # Replace existing grail printer if re-sourced
    target[:] = [p for p in target if getattr(p, "name", None) != "grail"]
    target.insert(0, printer)
    return printer


# Auto-register when sourced directly inside GDB (`source tools/grail_dbg/pretty.py`)
if gdb is not None:
    register_printers()
