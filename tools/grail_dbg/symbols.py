"""ELF64 symbol/grail_funcs parser, Grail demangler, symbolizer, disassembler, and DWARF layout extractor.

Pure Python 3 standard library. Uses llvm-symbolizer, addr2line, objdump, and llvm-dwarfdump
(with graceful fallbacks) when available.
"""

from __future__ import annotations

import bisect
import json
import os
import re
import shutil
import struct
import subprocess
from dataclasses import dataclass
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

__all__ = [
    "parse_grail_funcs",
    "demangle",
    "list_symbols",
    "resolve_symbol",
    "symbolize",
    "symbolize_log",
    "disasm",
    "struct_layouts",
    "read_source_snippet",
    "is_runtime_symbol",
]

# ELF constants
_ELF_MAGIC = b"\x7fELF"
_ELFCLASS64 = 2
_PT_LOAD = 1
_PF_X = 1
_SHT_SYMTAB = 2
_SHT_STRTAB = 3
_SHT_DYNSYM = 11
_STT_OBJECT = 1
_STT_FUNC = 2
_STT_SECTION = 3
_STT_FILE = 4

_SYM_KIND_MAP = {
    0: "notype",
    _STT_OBJECT: "object",
    _STT_FUNC: "func",
    _STT_SECTION: "section",
    _STT_FILE: "file",
}

_SUFFIX_RE = re.compile(
    r"(\.cold(?:\.u\d+|\.\d+)?|\.ll|\.proved|\.part\.\d+|\.isra\.\d+|\.constprop\.\d+)+$"
)
_HEX_ADDR_RE = re.compile(r"\b0x[0-9a-fA-F]{4,16}\b")
_RUNTIME_PREFIXES = (
    "rt_",
    "f_runtime_",
    "runtime::",
    "__libc",
    "_start",
    "raise",
    "abort",
    "gsignal",
    "__GI_",
    "__pthread",
)


@dataclass
class _ELFInfo:
    path: str
    mtime_ns: int
    size: int
    endian: str
    e_type: int
    segments: List[Tuple[int, int, int, int]]  # (vaddr_start, vaddr_end, file_offset, flags)
    sections: Dict[str, Tuple[int, int, int, int, int]]  # name -> (sh_type, sh_flags, sh_addr, sh_offset, sh_size)
    grail_funcs: Dict[int, str]  # func_addr -> name (non-null)
    grail_func_addrs: List[int]  # sorted all addresses in grail_funcs (including null-name entries)
    symbols: List[Dict[str, Any]]  # sorted by addr_int
    sym_addrs: List[int]
    known_modules: List[str]  # sorted longest-first


_ELF_CACHE: Dict[Tuple[str, int, int], _ELFInfo] = {}


def _run_tool(
    argv: Sequence[str],
    *,
    input_text: Optional[str] = None,
    timeout: float = 30.0,
) -> Tuple[int, str, str]:
    try:
        proc = subprocess.run(
            list(argv),
            input=input_text,
            capture_output=True,
            text=True,
            timeout=timeout,
            errors="replace",
        )
        return proc.returncode, proc.stdout, proc.stderr
    except FileNotFoundError:
        return 127, "", f"tool not found: {argv[0]}"
    except subprocess.TimeoutExpired:
        return 124, "", f"tool timed out after {timeout}s: {' '.join(argv[:3])}"


def _read_cstr(data: bytes, offset: int, max_len: int = 4096) -> str:
    if offset < 0 or offset >= len(data):
        return ""
    end = data.find(b"\x00", offset, min(len(data), offset + max_len))
    if end == -1:
        end = min(len(data), offset + max_len)
    return data[offset:end].decode("utf-8", "replace")


def _vaddr_to_offset(
    vaddr: int,
    segments: Sequence[Tuple[int, int, int, int]],
    sections: Dict[str, Tuple[int, int, int, int, int]],
) -> Optional[int]:
    for lo, hi, foff, _flags in segments:
        if lo <= vaddr < hi:
            return foff + (vaddr - lo)
    for _name, (sh_type, _flags, sh_addr, sh_offset, sh_size) in sections.items():
        if sh_addr != 0 and sh_type != 8 and sh_addr <= vaddr < sh_addr + sh_size:
            return sh_offset + (vaddr - sh_addr)
    return None


def _split_type_method(rest: str) -> Tuple[str, str]:
    """Split '<Type>_<method>' cleanly where Type is typically CamelCase and method is snake_case."""
    if "_" not in rest:
        return rest, ""
    # Prefer the first '_' followed by a lowercase letter (e.g. LiveAudio_last_error -> LiveAudio, last_error).
    for i, ch in enumerate(rest):
        if ch == "_" and i > 0 and i + 1 < len(rest) and (rest[i + 1].islower() or rest[i + 1].isdigit()):
            return rest[:i], rest[i + 1 :]
    head, tail = rest.split("_", 1)
    return head, tail


def demangle(name: str, *, known_modules: Optional[Sequence[str]] = None) -> str:
    """Demangle a Grail ELF symbol name into a human-readable Grail path.

    Handles:
      - f_<mod>_<fn>
      - f_.inherent$<mod>$<Type>_<method>
      - f_.inherent_type$<digest>_<method>
      - f_.impl$<mod>$<Trait>$<TypeOrDigest>_<method>
      - f_.interface$<mod>$<Interface>_<method>
      - f_.closure_<mod>_c<N>[_thin]
      - f_.drop$<...>
      - .ll / .cold / .cold.u<N> / .proved / .part.<N> suffixes
    """
    if not name:
        return ""
    raw = name.strip()
    if "::" in raw and not raw.startswith("f_"):
        return raw

    # Strip compiler suffixes (.ll, .cold, .cold.u..., .proved, etc.)
    cold_tag = False
    base = raw
    m_suf = _SUFFIX_RE.search(base)
    if m_suf:
        suf_text = m_suf.group(0)
        if ".cold" in suf_text:
            cold_tag = True
        base = base[: m_suf.start()]

    def _finish(out: str) -> str:
        return f"{out} [cold]" if cold_tag else out

    if not base.startswith("f_"):
        return _finish(base)

    body = base[2:]  # strip "f_"

    # 1. Inherent methods on declared types: f_.inherent$<mod>$<Type>_<method>
    if body.startswith(".inherent$"):
        rest = body[len(".inherent$") :]
        parts = rest.split("$", 1)
        if len(parts) == 2:
            mod, type_meth = parts
            ty, meth = _split_type_method(type_meth)
            if meth:
                return _finish(f"{mod}::{ty}::{meth}" if mod else f"{ty}::{meth}")
            return _finish(f"{mod}::{ty}" if mod else ty)
        return _finish(rest)

    # 2. Inherent methods on written/primitive types: f_.inherent_type$<digest>_<method>
    if body.startswith(".inherent_type$"):
        rest = body[len(".inherent_type$") :]
        if "_" in rest:
            digest, meth = rest.split("_", 1)
            short_d = digest[:8] if len(digest) >= 8 else digest
            return _finish(f"<type#{short_d}>::{meth}")
        return _finish(f"<type#{rest}>")

    # 3. Trait/contract impls: f_.impl$<mod>$<Trait>$<TypeOrDigest>_<method>
    if body.startswith(".impl$"):
        rest = body[len(".impl$") :]
        parts = rest.split("$")
        if len(parts) >= 3:
            mod = parts[0]
            trait_name = parts[1]
            tail = "$".join(parts[2:])
            ty, meth = _split_type_method(tail)
            if re.fullmatch(r"[0-9a-f]{16}", ty):
                ty_disp = f"type#{ty[:8]}"
            else:
                ty_disp = ty
            trait_disp = f"{mod}::{trait_name}" if mod else trait_name
            if meth:
                return _finish(f"<{ty_disp} as {trait_disp}>::{meth}")
            return _finish(f"<{ty_disp} as {trait_disp}>")
        return _finish(rest.replace("$", "::"))

    # 4. Interface default methods: f_.interface$<mod>$<Interface>_<method>
    if body.startswith(".interface$"):
        rest = body[len(".interface$") :]
        parts = rest.split("$", 1)
        if len(parts) == 2:
            mod, iface_meth = parts
            iface, meth = _split_type_method(iface_meth)
            if meth:
                return _finish(f"{mod}::{iface}::{meth}" if mod else f"{iface}::{meth}")
            return _finish(f"{mod}::{iface}" if mod else iface)
        return _finish(rest)

    # 5. Closures: f_.closure_<mod>_c<N>[_thin]
    if body.startswith(".closure_"):
        rest = body[len(".closure_") :]
        thin = False
        if rest.endswith("_thin"):
            thin = True
            rest = rest[: -len("_thin")]
        m_cl = re.match(r"^(.*)_c(\d+)$", rest)
        if m_cl:
            mod, idx = m_cl.group(1), m_cl.group(2)
            tag = " [thin]" if thin else ""
            return _finish(f"{mod}::closure#{idx}{tag}" if mod else f"closure#{idx}{tag}")
        return _finish(f"closure::{rest}")

    # 6. Drop glue: f_.drop$<mod>$<Type> or f_.drop$<Type>
    if body.startswith(".drop$"):
        rest = body[len(".drop$") :]
        parts = [p for p in rest.split("$") if p]
        return _finish("drop::" + "::".join(parts) if parts else "drop")

    # 7. Other dotted synthetic names
    if body.startswith("."):
        return _finish(body.lstrip(".").replace("$", "::"))

    # 8. Regular function: f_<mod>_<fn>
    if known_modules:
        for mod in known_modules:
            prefix = mod + "_"
            if body.startswith(prefix) and len(body) > len(prefix):
                return _finish(f"{mod}::{body[len(prefix):]}")
    if "_" in body:
        mod, fn = body.split("_", 1)
        return _finish(f"{mod}::{fn}")
    return _finish(body)


def is_runtime_symbol(symbol: str, file_path: Optional[str] = None) -> bool:
    """Return True if symbol belongs to the Grail runtime or libc/startup rather than user code."""
    if file_path:
        norm = file_path.replace("\\", "/")
        if norm.endswith(("/compiler/runtime.grl", "/compiler/os-linux.grl", "/compiler/darwin.grl")) or norm in (
            "compiler/runtime.grl",
            "compiler/os-linux.grl",
            "compiler/darwin.grl",
        ):
            return True
    if not symbol:
        return False
    if symbol in ("main", "_start", "__libc_start_main", "__libc_start_call_main"):
        return True
    for p in _RUNTIME_PREFIXES:
        if symbol.startswith(p):
            return True
    return False


def _load_elf(binary: str) -> _ELFInfo:
    path = os.path.abspath(binary)
    st = os.stat(path)
    cache_key = (path, st.st_mtime_ns, st.st_size)
    cached = _ELF_CACHE.get(cache_key)
    if cached is not None:
        return cached

    with open(path, "rb") as f:
        data = f.read()

    if len(data) < 64 or data[:4] != _ELF_MAGIC:
        raise ValueError(f"Not an ELF binary: {binary}")
    if data[4] != _ELFCLASS64:
        raise ValueError(f"Not a 64-bit ELF binary: {binary}")
    endian = "<" if data[5] == 1 else ">"

    e_type = struct.unpack_from(f"{endian}H", data, 16)[0]
    e_phoff, e_shoff = struct.unpack_from(f"{endian}QQ", data, 32)
    e_phentsize, e_phnum, e_shentsize, e_shnum, e_shstrndx = struct.unpack_from(
        f"{endian}HHHHH", data, 54
    )

    segments: List[Tuple[int, int, int, int]] = []
    for i in range(e_phnum):
        poff = e_phoff + i * e_phentsize
        if poff + 56 > len(data):
            break
        p_type, p_flags, p_offset, p_vaddr, _p_paddr, p_filesz, _p_memsz = struct.unpack_from(
            f"{endian}IIQQQQQ", data, poff
        )
        if p_type == _PT_LOAD and p_filesz > 0:
            segments.append((p_vaddr, p_vaddr + p_filesz, p_offset, p_flags))

    raw_sections: List[Tuple[int, int, int, int, int, int, int]] = []
    for i in range(e_shnum):
        soff = e_shoff + i * e_shentsize
        if soff + 64 > len(data):
            break
        sh_name, sh_type, sh_flags, sh_addr, sh_offset, sh_size, sh_link, _sh_info, _align, sh_entsize = (
            struct.unpack_from(f"{endian}IIQQQQIIQQ", data, soff)
        )
        raw_sections.append((sh_name, sh_type, sh_flags, sh_addr, sh_offset, sh_size, sh_link))

    shstr_off = raw_sections[e_shstrndx][4] if 0 <= e_shstrndx < len(raw_sections) else 0
    sections: Dict[str, Tuple[int, int, int, int, int]] = {}
    for s in raw_sections:
        sname = _read_cstr(data, shstr_off + s[0])
        sections[sname] = (s[1], s[2], s[3], s[4], s[5])

    # Parse grail_funcs: 16-byte entries {u64 func_addr, u64 name_ptr}
    grail_funcs: Dict[int, str] = {}
    grail_func_addrs_set = set()
    if "grail_funcs" in sections:
        _t, _fl, _va, gf_off, gf_size = sections["grail_funcs"]
        for pos in range(gf_off, gf_off + gf_size - 15, 16):
            fn_va, name_va = struct.unpack_from(f"{endian}QQ", data, pos)
            if fn_va == 0:
                continue
            grail_func_addrs_set.add(fn_va)
            if name_va != 0:
                noff = _vaddr_to_offset(name_va, segments, sections)
                if noff is not None:
                    gname = _read_cstr(data, noff)
                    if gname:
                        grail_funcs[fn_va] = gname
    grail_func_addrs = sorted(grail_func_addrs_set)

    # Parse .symtab (and .dynsym as supplement/fallback)
    raw_syms: Dict[Tuple[int, str], Tuple[int, str]] = {}  # (addr, name) -> (size, kind)
    for idx, s in enumerate(raw_sections):
        sh_name, sh_type, _sh_flags, _sh_addr, sh_offset, sh_size, sh_link = s
        if sh_type not in (_SHT_SYMTAB, _SHT_DYNSYM):
            continue
        if not (0 <= sh_link < len(raw_sections)):
            continue
        str_off = raw_sections[sh_link][4]
        for pos in range(sh_offset, sh_offset + sh_size - 23, 24):
            st_name, st_info, _st_other, st_shndx, st_value, st_size = struct.unpack_from(
                f"{endian}IBBHQQ", data, pos
            )
            if st_value == 0 or st_shndx == 0:
                continue
            stype = st_info & 0x0F
            if stype in (_STT_FILE, _STT_SECTION):
                continue
            sname = _read_cstr(data, str_off + st_name)
            if not sname or sname.startswith("$"):
                continue
            kind = _SYM_KIND_MAP.get(stype, "other")
            key = (st_value, sname)
            prev = raw_syms.get(key)
            if prev is None or (prev[0] == 0 and st_size > 0):
                raw_syms[key] = (st_size, kind)

    # Discover known Grail module prefixes from .inherent$ / .impl$ / .interface$ / .closure_
    mod_set = {"main", "std", "core", "host"}
    all_names: Iterable[str] = list(grail_funcs.values()) + [k[1] for k in raw_syms.keys()]
    for nm in all_names:
        if nm.startswith("f_.inherent$"):
            parts = nm[len("f_.inherent$") :].split("$", 1)
            if parts[0]:
                mod_set.add(parts[0])
        elif nm.startswith("f_.impl$"):
            parts = nm[len("f_.impl$") :].split("$", 1)
            if parts[0]:
                mod_set.add(parts[0])
        elif nm.startswith("f_.interface$"):
            parts = nm[len("f_.interface$") :].split("$", 1)
            if parts[0]:
                mod_set.add(parts[0])
        elif nm.startswith("f_.closure_"):
            rest = nm[len("f_.closure_") :]
            if rest.endswith("_thin"):
                rest = rest[: -len("_thin")]
            m_cl = re.match(r"^(.*)_c\d+$", rest)
            if m_cl and m_cl.group(1):
                mod_set.add(m_cl.group(1))
    known_modules = sorted(mod_set, key=len, reverse=True)

    # Merge .symtab/.dynsym with grail_funcs (preferring grail_funcs when .symtab is stripped)
    seen_addrs = {addr for addr, _ in raw_syms.keys()}
    text_end = 0
    if ".text" in sections:
        text_end = sections[".text"][2] + sections[".text"][4]

    sym_list: List[Dict[str, Any]] = []
    for (addr, sname), (sz, kind) in raw_syms.items():
        gname = grail_funcs.get(addr)
        if gname and not gname.startswith("f_"):
            dem = gname
        elif gname:
            dem = demangle(gname, known_modules=known_modules)
        else:
            dem = demangle(sname, known_modules=known_modules)
        sym_list.append(
            {
                "addr": hex(addr),
                "addr_int": addr,
                "size": sz,
                "symbol": sname,
                "demangled": dem,
                "grail_name": gname,
                "kind": kind,
            }
        )

    for i, addr in enumerate(grail_func_addrs):
        gname = grail_funcs.get(addr)
        if not gname or addr in seen_addrs:
            continue
        next_addr = grail_func_addrs[i + 1] if i + 1 < len(grail_func_addrs) else text_end
        est_size = max(0, next_addr - addr) if next_addr > addr else 0
        dem = gname if not gname.startswith("f_") else demangle(gname, known_modules=known_modules)
        sym_list.append(
            {
                "addr": hex(addr),
                "addr_int": addr,
                "size": est_size,
                "symbol": gname,
                "demangled": dem,
                "grail_name": gname,
                "kind": "func",
            }
        )

    sym_list.sort(key=lambda e: (e["addr_int"], 0 if e["kind"] == "func" else 1, e["symbol"]))
    sym_addrs = [e["addr_int"] for e in sym_list]

    info = _ELFInfo(
        path=path,
        mtime_ns=st.st_mtime_ns,
        size=st.st_size,
        endian=endian,
        e_type=e_type,
        segments=segments,
        sections=sections,
        grail_funcs=grail_funcs,
        grail_func_addrs=grail_func_addrs,
        symbols=sym_list,
        sym_addrs=sym_addrs,
        known_modules=known_modules,
    )
    if len(_ELF_CACHE) > 16:
        _ELF_CACHE.clear()
    _ELF_CACHE[cache_key] = info
    return info


def parse_grail_funcs(binary: str) -> List[Dict[str, Any]]:
    """Parse the ELF64 `grail_funcs` section statically and return all entries."""
    info = _load_elf(binary)
    out: List[Dict[str, Any]] = []
    for addr in info.grail_func_addrs:
        gname = info.grail_funcs.get(addr)
        dem = None
        if gname:
            dem = gname if not gname.startswith("f_") else demangle(gname, known_modules=info.known_modules)
        out.append(
            {
                "addr": hex(addr),
                "addr_int": addr,
                "grail_name": gname,
                "demangled": dem,
            }
        )
    return out


def _public_sym(entry: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "addr": entry["addr"],
        "size": entry["size"],
        "symbol": entry["symbol"],
        "demangled": entry["demangled"],
        "grail_name": entry["grail_name"],
        "kind": entry["kind"],
    }


def list_symbols(
    binary: str,
    query: Optional[str] = None,
    regex: bool = False,
    limit: Optional[int] = 100,
    kind: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """List symbols from an ELF binary, enriched with `grail_funcs` and Grail demangling."""
    info = _load_elf(binary)
    pat = re.compile(query, re.IGNORECASE) if (query and regex) else None
    q_low = query.lower() if (query and not regex) else None

    out: List[Dict[str, Any]] = []
    for entry in info.symbols:
        if kind and entry["kind"] != kind:
            continue
        if pat is not None:
            if not (
                pat.search(entry["symbol"])
                or pat.search(entry["demangled"])
                or (entry["grail_name"] and pat.search(entry["grail_name"]))
            ):
                continue
        elif q_low is not None:
            if not (
                q_low in entry["symbol"].lower()
                or q_low in entry["demangled"].lower()
                or (entry["grail_name"] and q_low in entry["grail_name"].lower())
            ):
                continue
        out.append(_public_sym(entry))
        if limit is not None and limit > 0 and len(out) >= limit:
            break
    return out


def _find_enclosing_symbol(info: _ELFInfo, addr: int) -> Optional[Tuple[Dict[str, Any], int]]:
    if not info.sym_addrs:
        return None
    idx = bisect.bisect_right(info.sym_addrs, addr) - 1
    if idx < 0:
        return None
    # Walk back slightly to prefer STT_FUNC at the same address
    best = info.symbols[idx]
    j = idx - 1
    while j >= 0 and info.symbols[j]["addr_int"] == best["addr_int"]:
        if info.symbols[j]["kind"] == "func":
            best = info.symbols[j]
        j -= 1
    offset = addr - best["addr_int"]
    if best["size"] > 0 and offset >= best["size"]:
        # Might still be in a function with size==0 or gap; cap sane offset
        if offset > 0x100000:
            return None
    return best, offset


def resolve_symbol(binary: str, query: str, limit: int = 20) -> Dict[str, Any]:
    """Resolve a Grail name (mod::fn, Type::method), mangled symbol, or hex address."""
    info = _load_elf(binary)
    q = query.strip()
    if not q:
        return {"query": query, "exact": False, "matches": []}

    # Hex address (*0x... or 0x...)
    q_addr_str = q[1:] if q.startswith("*") else q
    if re.fullmatch(r"0x[0-9a-fA-F]+", q_addr_str):
        addr = int(q_addr_str, 16)
        enc = _find_enclosing_symbol(info, addr)
        matches = []
        if enc is not None:
            sym, off = enc
            rec = _public_sym(sym)
            rec["query_addr"] = hex(addr)
            rec["offset"] = off
            matches.append(rec)
        else:
            matches.append(
                {
                    "addr": hex(addr),
                    "size": 0,
                    "symbol": None,
                    "demangled": None,
                    "grail_name": None,
                    "kind": "address",
                    "query_addr": hex(addr),
                    "offset": 0,
                }
            )
        return {"query": query, "exact": True, "matches": matches}

    q_low = q.lower()
    # Normalized form: allow `a::b` to match `a_b` or `f_a_b`
    q_norm = q_low.replace("::", "_")

    scored: List[Tuple[int, Dict[str, Any]]] = []
    for entry in info.symbols:
        sym = entry["symbol"]
        dem = entry["demangled"]
        gname = entry["grail_name"] or ""
        sym_l = sym.lower()
        dem_l = dem.lower()
        dem_nocold = dem_l.replace(" [cold]", "")
        gname_l = gname.lower()

        rank: Optional[int] = None
        if sym == q or gname == q or dem == q or dem_nocold == q_low:
            rank = 0
        elif sym_l == q_low or gname_l == q_low or dem_l == q_low or sym_l == f"f_{q_norm}":
            rank = 1
        elif dem_nocold.endswith(f"::{q_low}"):
            # e.g., query "LiveAudio::last_error" or "show" matches "abundance_platform_audio::LiveAudio::last_error" or "main::show"
            rank = 2
        elif "::" in q_low:
            # Allow "Type::method" or "mod::sub::fn" matching normalized segments
            parts = [p for p in q_low.split("::") if p]
            if all(p in dem_nocold for p in parts) and dem_nocold.endswith(parts[-1]):
                rank = 3
            elif q_norm in sym_l:
                rank = 4
        elif q_low in dem_nocold or q_low in sym_l:
            rank = 5

        if rank is not None:
            # Prefer func over other kinds, and non-cold over cold
            kind_tie = 0 if entry["kind"] == "func" else 1
            cold_tie = 1 if "[cold]" in dem else 0
            scored.append((rank * 10 + kind_tie * 2 + cold_tie, entry))

    scored.sort(key=lambda item: (item[0], len(item[1]["demangled"]), item[1]["addr_int"]))
    exact = bool(scored) and scored[0][0] < 30
    matches = [_public_sym(e) for _, e in scored[:limit]]
    return {"query": query, "exact": exact, "matches": matches}


def read_source_snippet(
    file_path: Optional[str],
    line: int,
    context: int = 2,
    *,
    search_dirs: Optional[Sequence[str]] = None,
) -> Optional[List[Dict[str, Any]]]:
    """Read source lines around `line` (1-based) if file is readable on disk."""
    if not file_path or line <= 0 or context < 0:
        return None
    candidates = [file_path]
    if not os.path.isabs(file_path) and search_dirs:
        for d in search_dirs:
            candidates.append(os.path.join(d, file_path))
    resolved = None
    for c in candidates:
        if os.path.isfile(c):
            resolved = c
            break
    if resolved is None:
        return None
    try:
        with open(resolved, "r", encoding="utf-8", errors="replace") as f:
            lines = f.readlines()
    except OSError:
        return None
    if line > len(lines):
        return None
    lo = max(1, line - context)
    hi = min(len(lines), line + context)
    return [
        {
            "line": ln,
            "current": ln == line,
            "text": lines[ln - 1].rstrip("\r\n"),
        }
        for ln in range(lo, hi + 1)
    ]


def _parse_addr_arg(a: Any) -> int:
    if isinstance(a, int):
        return a
    s = str(a).strip()
    if s.startswith("*"):
        s = s[1:]
    return int(s, 0)


def symbolize(
    binary: str,
    addrs: Sequence[Any],
    *,
    source_context: int = 2,
    timeout: float = 30.0,
) -> List[Dict[str, Any]]:
    """Batch symbolize addresses in `binary` using llvm-symbolizer (fallback addr2line + ELF)."""
    info = _load_elf(binary)
    parsed_addrs = [_parse_addr_arg(a) for a in addrs]
    if not parsed_addrs:
        return []

    search_dirs = [os.getcwd(), os.path.dirname(info.path)]
    results: List[Dict[str, Any]] = []

    llvm_sym = shutil.which("llvm-symbolizer")
    if llvm_sym:
        stdin_text = "\n".join(hex(a) for a in parsed_addrs) + "\n"
        rc, out, _err = _run_tool(
            [llvm_sym, "--output-style=JSON", "--inlining", "-e", info.path],
            input_text=stdin_text,
            timeout=timeout,
        )
        if rc == 0 and out.strip():
            lines = [ln for ln in out.splitlines() if ln.strip()]
            if len(lines) == len(parsed_addrs):
                for addr, line in zip(parsed_addrs, lines):
                    try:
                        obj = json.loads(line)
                    except json.JSONDecodeError:
                        obj = {}
                    frames = obj.get("Symbol") or []
                    results.append(_format_symbolized_entry(info, addr, frames, source_context, search_dirs))
                return results

    # Fallback: addr2line
    addr2line = shutil.which("addr2line")
    if addr2line:
        stdin_text = "\n".join(hex(a) for a in parsed_addrs) + "\n"
        rc, out, _err = _run_tool(
            [addr2line, "-e", info.path, "-f", "-i"],
            input_text=stdin_text,
            timeout=timeout,
        )
        if rc == 0 and out.strip():
            raw_lines = out.splitlines()
            # Without --inlining grouping guarantees, if 2 lines per addr match cleanly:
            if len(raw_lines) >= 2 * len(parsed_addrs) and len(raw_lines) % 2 == 0:
                if len(raw_lines) == 2 * len(parsed_addrs):
                    for idx, addr in enumerate(parsed_addrs):
                        fn_name = raw_lines[2 * idx].strip()
                        loc = raw_lines[2 * idx + 1].strip()
                        file_s, line_n = _split_addr2line_loc(loc)
                        frames = [
                            {
                                "FunctionName": "" if fn_name == "??" else fn_name,
                                "FileName": "" if file_s == "??" else file_s,
                                "Line": line_n,
                                "Column": 0,
                            }
                        ]
                        results.append(_format_symbolized_entry(info, addr, frames, source_context, search_dirs))
                    return results

    # Pure-Python fallback via .symtab + grail_funcs
    for addr in parsed_addrs:
        results.append(_format_symbolized_entry(info, addr, [], source_context, search_dirs))
    return results


def _split_addr2line_loc(loc: str) -> Tuple[str, int]:
    loc = loc.split(" (", 1)[0].strip()
    if ":" not in loc:
        return loc, 0
    fpart, lpart = loc.rsplit(":", 1)
    try:
        return fpart, int(lpart)
    except ValueError:
        return fpart, 0


def _format_symbolized_entry(
    info: _ELFInfo,
    addr: int,
    frames: List[Dict[str, Any]],
    source_context: int,
    search_dirs: Sequence[str],
) -> Dict[str, Any]:
    enc = _find_enclosing_symbol(info, addr)
    elf_sym = enc[0]["symbol"] if enc else None
    elf_gname = enc[0]["grail_name"] if enc else None
    elf_offset = enc[1] if enc else 0

    def _enrich_frame(fr: Dict[str, Any], is_outer: bool) -> Dict[str, Any]:
        fn = fr.get("FunctionName") or ""
        if not fn and is_outer and elf_sym:
            fn = elf_sym
        gname = elf_gname if (is_outer and elf_gname) else None
        if gname and not gname.startswith("f_"):
            dem = gname
        elif gname and (not fn or fn == elf_sym):
            dem = demangle(gname, known_modules=info.known_modules)
        else:
            dem = demangle(fn, known_modules=info.known_modules) if fn else ""
        fname = fr.get("FileName") or ""
        if fname == "??":
            fname = ""
        line_no = int(fr.get("Line") or 0)
        col_no = int(fr.get("Column") or 0)
        snippet = read_source_snippet(fname, line_no, source_context, search_dirs=search_dirs) if source_context > 0 else None
        return {
            "symbol": fn or None,
            "demangled": dem or None,
            "grail_name": gname,
            "file": fname or None,
            "line": line_no,
            "column": col_no,
            "source_snippet": snippet,
        }

    if frames:
        # llvm-symbolizer emits innermost first, outermost last
        enriched = [_enrich_frame(fr, i == len(frames) - 1) for i, fr in enumerate(frames)]
        primary = enriched[0]
        inlined = enriched[1:] if len(enriched) > 1 else []
    else:
        primary = _enrich_frame({}, True)
        inlined = []

    return {
        "addr": hex(addr),
        "offset": elf_offset,
        "symbol": primary["symbol"],
        "demangled": primary["demangled"],
        "grail_name": primary["grail_name"],
        "file": primary["file"],
        "line": primary["line"],
        "column": primary["column"],
        "inlined": inlined,
        "source_snippet": primary["source_snippet"],
    }


def symbolize_log(
    binary: str,
    text: str,
    *,
    source_context: int = 0,
    base_addr: int = 0,
) -> Dict[str, Any]:
    """Extract hex code addresses from a raw stack dump / log and annotate them."""
    info = _load_elf(binary)
    exec_ranges = [(lo, hi) for lo, hi, _off, flags in info.segments if flags & _PF_X]
    if not exec_ranges:
        exec_ranges = [(lo, hi) for lo, hi, _off, _flags in info.segments]

    raw_matches = list(_HEX_ADDR_RE.finditer(text))
    unique_addrs: List[int] = []
    seen = set()
    for m in raw_matches:
        val = int(m.group(0), 16)
        adj = val - base_addr if base_addr and val >= base_addr else val
        if any(lo <= adj < hi for lo, hi in exec_ranges):
            if adj not in seen:
                seen.add(adj)
                unique_addrs.append(adj)

    resolved_list = symbolize(binary, unique_addrs, source_context=source_context)
    by_addr = {int(r["addr"], 16): r for r in resolved_list}

    annotated_lines: List[str] = []
    for line in text.splitlines():
        notes: List[str] = []
        for m in _HEX_ADDR_RE.finditer(line):
            val = int(m.group(0), 16)
            adj = val - base_addr if base_addr and val >= base_addr else val
            rec = by_addr.get(adj)
            if rec and (rec["demangled"] or rec["symbol"]):
                label = rec["demangled"] or rec["symbol"]
                if rec["file"] and rec["line"]:
                    notes.append(f"{label} ({rec['file']}:{rec['line']})")
                elif rec["offset"]:
                    notes.append(f"{label}+0x{rec['offset']:x}")
                else:
                    notes.append(label)
        if notes:
            annotated_lines.append(f"{line}  # {'; '.join(notes)}")
        else:
            annotated_lines.append(line)

    return {
        "binary": info.path,
        "resolved": resolved_list,
        "annotated_text": "\n".join(annotated_lines),
    }


def disasm(
    binary: str,
    target: str,
    *,
    source_lines: bool = True,
    max_insns: int = 200,
    timeout: float = 30.0,
) -> Dict[str, Any]:
    """Disassemble a Grail function (by demangled/mangled name or hex address) with optional source lines."""
    info = _load_elf(binary)
    res = resolve_symbol(binary, target, limit=5)
    if not res["matches"]:
        raise ValueError(f"Symbol or address not found in {binary}: {target}")
    chosen = res["matches"][0]
    start_addr = int(chosen.get("query_addr") or chosen["addr"], 16)
    sym_size = int(chosen.get("size") or 0)

    if sym_size <= 0:
        # Estimate end from next symbol or default window
        idx = bisect.bisect_right(info.sym_addrs, start_addr)
        if idx < len(info.sym_addrs) and info.sym_addrs[idx] - start_addr <= 0x10000:
            sym_size = info.sym_addrs[idx] - start_addr
        else:
            sym_size = min(max_insns * 8, 0x1000)
    # Cap disassembly byte range generously so huge functions stay fast
    byte_cap = max(sym_size, 64)
    if max_insns > 0:
        byte_cap = min(byte_cap, max(sym_size if sym_size <= max_insns * 16 else max_insns * 16, 256))
    stop_addr = start_addr + byte_cap

    objdump = shutil.which("objdump") or shutil.which("llvm-objdump")
    if not objdump:
        raise RuntimeError("Neither objdump nor llvm-objdump is installed")

    argv = [
        objdump,
        "-d",
        f"--start-address={hex(start_addr)}",
        f"--stop-address={hex(stop_addr)}",
    ]
    if source_lines:
        argv.append("-l")
    argv.append(info.path)

    rc, out, err = _run_tool(argv, timeout=timeout)
    if rc != 0:
        raise RuntimeError(f"objdump failed (rc={rc}): {err.strip()}")

    search_dirs = [os.getcwd(), os.path.dirname(info.path)]
    file_cache: Dict[str, Optional[List[str]]] = {}

    def _get_source_line(fpath: Optional[str], lno: int) -> Optional[str]:
        if not source_lines or not fpath or lno <= 0:
            return None
        if fpath not in file_cache:
            resolved_p = None
            for cand in [fpath] + [os.path.join(d, fpath) for d in search_dirs if not os.path.isabs(fpath)]:
                if os.path.isfile(cand):
                    resolved_p = cand
                    break
            if resolved_p:
                try:
                    with open(resolved_p, "r", encoding="utf-8", errors="replace") as f:
                        file_cache[fpath] = f.readlines()
                except OSError:
                    file_cache[fpath] = None
            else:
                file_cache[fpath] = None
        lines = file_cache[fpath]
        if lines and 1 <= lno <= len(lines):
            return lines[lno - 1].rstrip("\r\n")
        return None

    insn_re = re.compile(r"^\s*([0-9a-fA-F]+):\t([0-9a-fA-F ]+?)(?:\t(\S+)(?:\s+(.*))?)?\s*$")
    loc_re = re.compile(r"^(.+?):(\d+)(?:\s+\(discriminator \d+\))?$")

    instructions: List[Dict[str, Any]] = []
    cur_file: Optional[str] = None
    cur_line = 0
    truncated = False

    for raw in out.splitlines():
        m_in = insn_re.match(raw)
        if m_in:
            addr_hex, raw_bytes, mnem, ops = m_in.groups()
            raw_bytes = " ".join(raw_bytes.split())
            if not mnem:
                # Continuation bytes of previous multi-line instruction (e.g. x86 movabs)
                if instructions:
                    instructions[-1]["bytes"] = (instructions[-1]["bytes"] + " " + raw_bytes).strip()
                continue
            if max_insns > 0 and len(instructions) >= max_insns:
                truncated = True
                break
            entry: Dict[str, Any] = {
                "addr": hex(int(addr_hex, 16)),
                "bytes": raw_bytes,
                "mnemonic": mnem,
                "operands": (ops or "").strip(),
            }
            if source_lines and cur_file and cur_line:
                entry["file"] = cur_file
                entry["line"] = cur_line
                src = _get_source_line(cur_file, cur_line)
                if src is not None:
                    entry["source"] = src
            instructions.append(entry)
            continue

        stripped = raw.strip()
        if source_lines and stripped and not stripped.endswith(":") and not stripped.endswith("():"):
            m_loc = loc_re.match(stripped)
            if m_loc and ("/" in m_loc.group(1) or m_loc.group(1).endswith((".grl", ".c", ".h", ".s", ".S", ".rs"))):
                cur_file = m_loc.group(1)
                cur_line = int(m_loc.group(2))

    return {
        "binary": info.path,
        "target": target,
        "symbol": chosen.get("symbol"),
        "demangled": chosen.get("demangled"),
        "start_addr": hex(start_addr),
        "end_addr": hex(stop_addr),
        "instructions": instructions,
        "truncated": truncated,
    }


def _parse_int_attr(val_str: str) -> Optional[int]:
    s = val_str.strip()
    m = re.match(r"^(0x[0-9a-fA-F]+|-?\d+)", s)
    if not m:
        return None
    return int(m.group(1), 0)


def _parse_dwarfdump(text: str) -> Dict[int, Dict[str, Any]]:
    """Parse `llvm-dwarfdump --debug-info` into a flat DIE dict preserving parent/child structure."""
    tag_re = re.compile(r"^(0x[0-9a-fA-F]+):(\s+)(DW_TAG_\w+|NULL)\s*$")
    attr_re = re.compile(r"^\s+(DW_AT_\w+)\s+\((.*)\)\s*$")

    dies: Dict[int, Dict[str, Any]] = {}
    stack: List[Tuple[int, Dict[str, Any]]] = []  # (indent_len, die)
    cur: Optional[Dict[str, Any]] = None

    for line in text.splitlines():
        m_tag = tag_re.match(line)
        if m_tag:
            off = int(m_tag.group(1), 16)
            indent = len(m_tag.group(2))
            tag = m_tag.group(3)
            while stack and stack[-1][0] >= indent:
                stack.pop()
            if tag == "NULL":
                cur = None
                continue
            die: Dict[str, Any] = {
                "offset": off,
                "tag": tag,
                "attrs": {},
                "children": [],
            }
            if stack:
                stack[-1][1]["children"].append(die)
            dies[off] = die
            stack.append((indent, die))
            cur = die
            continue

        if cur is not None:
            m_attr = attr_re.match(line)
            if m_attr:
                cur["attrs"][m_attr.group(1)] = m_attr.group(2).strip()
    return dies


def _unquote(s: Optional[str]) -> str:
    if not s:
        return ""
    s = s.strip()
    if len(s) >= 2 and s[0] == '"' and s[-1] == '"':
        return s[1:-1]
    return s


def _resolve_dwarf_type(dies: Dict[int, Dict[str, Any]], type_attr: Optional[str]) -> Tuple[str, Optional[int]]:
    if not type_attr:
        return "void", None
    # llvm-dwarfdump prints: 0x00000084 "u64"
    m = re.match(r"^(0x[0-9a-fA-F]+)(?:\s+\"([^\"]*)\")?", type_attr)
    if not m:
        return _unquote(type_attr), None
    ref_off = int(m.group(1), 16)
    pretty = m.group(2)
    die = dies.get(ref_off)
    if die is None:
        return pretty or hex(ref_off), None
    tag = die["tag"]
    attrs = die["attrs"]
    sz = _parse_int_attr(attrs.get("DW_AT_byte_size", "")) if "DW_AT_byte_size" in attrs else None
    if tag == "DW_TAG_pointer_type":
        if pretty:
            return pretty, sz or 8
        inner_name, _ = _resolve_dwarf_type(dies, attrs.get("DW_AT_type"))
        return f"{inner_name} *", sz or 8
    if tag == "DW_TAG_typedef":
        tname = _unquote(attrs.get("DW_AT_name")) or pretty or ""
        if sz is None:
            _, sz = _resolve_dwarf_type(dies, attrs.get("DW_AT_type"))
        return tname, sz
    if tag in ("DW_TAG_const_type", "DW_TAG_volatile_type", "DW_TAG_restrict_type"):
        inner_name, inner_sz = _resolve_dwarf_type(dies, attrs.get("DW_AT_type"))
        return pretty or inner_name, sz if sz is not None else inner_sz
    name = _unquote(attrs.get("DW_AT_name")) or pretty or tag
    return name, sz


def struct_layouts(
    binary: str,
    query: Optional[str] = None,
    *,
    timeout: float = 30.0,
) -> List[Dict[str, Any]]:
    """Extract struct/record/union/enum byte sizes, member offsets, and types from DWARF .debug_info."""
    path = os.path.abspath(binary)
    if not os.path.isfile(path):
        raise FileNotFoundError(binary)

    dwarfdump = shutil.which("llvm-dwarfdump")
    if not dwarfdump:
        raise RuntimeError("llvm-dwarfdump is required for struct_layouts")

    rc, out, err = _run_tool([dwarfdump, "--debug-info", path], timeout=timeout)
    if rc != 0:
        raise RuntimeError(f"llvm-dwarfdump failed (rc={rc}): {err.strip()}")

    dies = _parse_dwarfdump(out)

    # First index all enums by name so Grail Foo.value can attach Foo.tag variants
    enums_by_name: Dict[str, List[Dict[str, Any]]] = {}
    layouts: List[Dict[str, Any]] = []
    seen_sigs = set()

    for die in dies.values():
        if die["tag"] != "DW_TAG_enumeration_type":
            continue
        name = _unquote(die["attrs"].get("DW_AT_name"))
        if not name:
            continue
        size = _parse_int_attr(die["attrs"].get("DW_AT_byte_size", "")) or 0
        variants = []
        for ch in die["children"]:
            if ch["tag"] == "DW_TAG_enumerator":
                vname = _unquote(ch["attrs"].get("DW_AT_name"))
                vval = _parse_int_attr(ch["attrs"].get("DW_AT_const_value", ""))
                variants.append({"name": vname, "value": vval})
        enums_by_name[name] = variants
        sig = ("enum", name, size, tuple((v["name"], v["value"]) for v in variants))
        if sig not in seen_sigs:
            seen_sigs.add(sig)
            layouts.append(
                {
                    "name": name,
                    "kind": "enum",
                    "size": size,
                    "alignment": size if size in (1, 2, 4, 8) else 8,
                    "variants": variants,
                    "members": [],
                }
            )

    for die in dies.values():
        if die["tag"] not in ("DW_TAG_structure_type", "DW_TAG_union_type"):
            continue
        name = _unquote(die["attrs"].get("DW_AT_name"))
        if not name:
            continue
        size = _parse_int_attr(die["attrs"].get("DW_AT_byte_size", "")) or 0
        members: List[Dict[str, Any]] = []
        max_align = 1
        for ch in die["children"]:
            if ch["tag"] != "DW_TAG_member":
                continue
            mname = _unquote(ch["attrs"].get("DW_AT_name"))
            mtype, msize = _resolve_dwarf_type(dies, ch["attrs"].get("DW_AT_type"))
            moff = _parse_int_attr(ch["attrs"].get("DW_AT_data_member_location", ""))
            if moff is None:
                moff = 0
            # Estimate field alignment
            m_align = 1
            if msize in (1, 2, 4, 8):
                m_align = msize
            elif msize and msize > 8:
                m_align = 8
            if m_align > max_align:
                max_align = m_align
            members.append(
                {
                    "name": mname,
                    "type": mtype,
                    "offset": moff,
                    "size": msize,
                }
            )

        kind = "union" if die["tag"] == "DW_TAG_union_type" else "struct"
        variants = None
        if name.endswith(".value"):
            base_enum = name[: -len(".value")]
            if f"{base_enum}.tag" in enums_by_name:
                kind = "grail_enum"
                variants = enums_by_name[f"{base_enum}.tag"]

        sig = (
            kind,
            name,
            size,
            tuple((m["name"], m["type"], m["offset"], m["size"]) for m in members),
        )
        if sig in seen_sigs:
            continue
        seen_sigs.add(sig)
        rec: Dict[str, Any] = {
            "name": name,
            "kind": kind,
            "size": size,
            "alignment": min(max_align, size) if size > 0 else max_align,
            "members": members,
        }
        if variants is not None:
            rec["enum_name"] = name[: -len(".value")]
            rec["variants"] = variants
        layouts.append(rec)

    if query:
        q_low = query.lower()
        layouts = [
            ly
            for ly in layouts
            if q_low in ly["name"].lower()
            or (ly.get("enum_name") and q_low in ly["enum_name"].lower())
        ]

    if query:
        q_low = query.lower()
        layouts.sort(
            key=lambda ly: (
                0 if (ly["name"].lower() == q_low or (ly.get("enum_name") or "").lower() == q_low) else 1,
                ly["name"],
            )
        )
    else:
        layouts.sort(key=lambda ly: ly["name"])
    return layouts
