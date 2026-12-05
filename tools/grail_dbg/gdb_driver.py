"""GDB embedded Python driver for grail_dbg.

Executed inside `gdb -nx -q -batch ...` in either:
  - oneshot mode (GRAIL_DBG_MODE=oneshot, GRAIL_DBG_REQ, GRAIL_DBG_RESP)
  - rpc mode     (GRAIL_DBG_MODE=rpc, GRAIL_DBG_SOCK)
"""

from __future__ import annotations

import json
import os
import shlex
import socket
import sys
import traceback
from typing import Any, Dict, List, Optional, Tuple

import gdb  # type: ignore

from grail_dbg import pretty, symbols

_ABORT_HOOK_CANDIDATES = (
    "rt_abort",
    "rt_fail",
    "rt_fail_message",
    "rt_fail_text",
    "rt_trap",
    "rt_stack_overflow",
    "rt_stack_overflow_at",
)

_BENIGN_SIGNALS = (
    "SIGPIPE",
    "SIGCHLD",
    "SIGWINCH",
    "SIGURG",
    "SIGUSR1",
    "SIGUSR2",
    "SIGALRM",
)


class _StopTracker:
    def __init__(self) -> None:
        self.last_stop: Optional[Dict[str, Any]] = None
        self.exited: bool = False
        self.exit_code: Optional[int] = None
        gdb.events.stop.connect(self._on_stop)
        gdb.events.exited.connect(self._on_exited)

    def reset(self) -> None:
        self.last_stop = None
        self.exited = False
        self.exit_code = None

    def _on_stop(self, event: Any) -> None:
        if isinstance(event, gdb.SignalEvent):
            self.last_stop = {
                "kind": "signal",
                "signal": event.stop_signal,
            }
        elif isinstance(event, gdb.BreakpointEvent):
            bps = []
            for bp in getattr(event, "breakpoints", []) or []:
                bps.append(
                    {
                        "number": bp.number,
                        "location": bp.location,
                        "type": bp.type,
                    }
                )
            self.last_stop = {
                "kind": "breakpoint",
                "breakpoints": bps,
            }
        else:
            self.last_stop = {"kind": "stopped"}

    def _on_exited(self, event: Any) -> None:
        self.exited = True
        self.exit_code = getattr(event, "exit_code", None)
        self.last_stop = {
            "kind": "exited",
            "exit_code": self.exit_code,
        }


def _configure_gdb() -> None:
    for cmd in (
        "set debuginfod enabled off",
        "set pagination off",
        "set confirm off",
        "set print thread-events off",
        "set breakpoint pending on",
        "set unwindonsignal on",
    ):
        try:
            gdb.execute(cmd, to_string=True)
        except Exception:
            pass
    pretty.register_printers()


def _load_elf_safe(binary: Optional[str]) -> Optional[Any]:
    if not binary or not os.path.isfile(binary):
        return None
    try:
        return symbols._load_elf(binary)
    except Exception:
        return None


def _demangle_sym(name: Optional[str], pc: Optional[int], elf_info: Optional[Any]) -> Optional[str]:
    if elf_info is not None and pc is not None:
        gname = elf_info.grail_funcs.get(pc)
        if gname:
            return gname if not gname.startswith("f_") else symbols.demangle(gname, known_modules=elf_info.known_modules)
    if not name:
        return None
    known = elf_info.known_modules if elf_info is not None else None
    return symbols.demangle(name, known_modules=known)


def _quote_gdb_sym(sym: str) -> str:
    if any(ch in sym for ch in ("$", ".", ":", " ")):
        return f"'{sym}'"
    return sym


def _first_body_pc(func_addr: int, func_size: int) -> Optional[int]:
    """Find the first DWARF line-table PC inside a function so breakpoints skip the prologue."""
    try:
        blk = gdb.block_for_pc(func_addr)
        if blk is None:
            return None
        while blk is not None and blk.function is None:
            blk = blk.superblock
        if blk is None or blk.function is None or blk.function.symtab is None:
            return None
        lo = int(blk.start)
        hi = int(blk.end) if int(blk.end) > lo else lo + max(func_size, 0)
        lt = blk.function.symtab.linetable()
        if lt is None:
            return None
        best_pc = None
        for entry in lt:
            if entry.line > 0 and lo <= entry.pc < hi:
                if best_pc is None or entry.pc < best_pc:
                    best_pc = entry.pc
        return best_pc
    except Exception:
        return None


def _resolve_location(binary: Optional[str], location: str) -> Tuple[str, Optional[Dict[str, Any]]]:
    loc = location.strip()
    if not loc:
        raise ValueError("Empty breakpoint location")
    if loc.startswith("*0x"):
        return loc, None
    if loc.startswith("0x"):
        return f"*{loc}", None
    # file:line (single colon, digits on right, no ::)
    if "::" not in loc and ":" in loc:
        left, right = loc.rsplit(":", 1)
        if right.isdigit():
            return loc, None
    if binary and os.path.isfile(binary):
        try:
            res = symbols.resolve_symbol(binary, loc, limit=3)
            if res["matches"]:
                m = res["matches"][0]
                addr_s = m.get("addr")
                if addr_s:
                    body_pc = _first_body_pc(int(addr_s, 16), int(m.get("size") or 0))
                    if body_pc is not None:
                        return f"*{hex(body_pc)}", m
                sym = m.get("symbol")
                if sym:
                    return _quote_gdb_sym(sym), m
                if addr_s:
                    return f"*{addr_s}", m
        except Exception:
            pass
    return loc, None


def _frame_locals_and_args(
    frame: Any,
    *,
    max_depth: int = 4,
    max_elems: int = 32,
    max_str: int = 256,
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    args: Dict[str, Any] = {}
    locs: Dict[str, Any] = {}
    try:
        block = frame.block()
    except Exception:
        return args, locs

    seen_names = set()
    cur = block
    while cur is not None:
        if cur.is_global or cur.is_static:
            break
        for sym in cur:
            if not (sym.is_argument or sym.is_variable):
                continue
            sname = sym.print_name or sym.name
            if not sname or sname in seen_names:
                continue
            seen_names.add(sname)
            try:
                val = sym.value(frame)
                enc = pretty.encode_value(val, max_depth=max_depth, max_elems=max_elems, max_str=max_str)
            except Exception as exc:
                enc = {"kind": "error", "error": str(exc)}
            if sym.is_argument:
                args[sname] = enc
            else:
                locs[sname] = enc
        if cur.function is not None:
            break
        cur = cur.superblock
    return args, locs


def _frame_info(
    frame: Any,
    index: int,
    elf_info: Optional[Any],
    *,
    include_locals: bool = False,
    source_context: int = 0,
    search_dirs: Optional[List[str]] = None,
    max_depth: int = 4,
    max_elems: int = 32,
) -> Dict[str, Any]:
    pc = int(frame.pc())
    sym_name = frame.name()
    sal = frame.find_sal()
    file_path = None
    line_no = 0
    if sal is not None and sal.symtab is not None:
        try:
            file_path = sal.symtab.fullname() or sal.symtab.filename
        except Exception:
            file_path = sal.symtab.filename
        line_no = int(sal.line or 0)

    # Check grail_funcs by function start address if available
    fn_start = None
    try:
        fblk = frame.block()
        while fblk is not None and fblk.function is None:
            fblk = fblk.superblock
        if fblk is not None:
            fn_start = int(fblk.start)
    except Exception:
        pass

    dem = _demangle_sym(sym_name, fn_start or pc, elf_info)
    rec: Dict[str, Any] = {
        "index": index,
        "pc": hex(pc),
        "symbol": sym_name,
        "demangled": dem or sym_name,
        "file": file_path,
        "line": line_no,
        "is_runtime": symbols.is_runtime_symbol(sym_name or "", file_path),
    }
    if source_context > 0 and file_path and line_no > 0:
        rec["source_snippet"] = symbols.read_source_snippet(
            file_path, line_no, source_context, search_dirs=search_dirs
        )
    if include_locals:
        args, locs = _frame_locals_and_args(frame, max_depth=max_depth, max_elems=max_elems)
        rec["args"] = args
        rec["locals"] = locs
    return rec


def _collect_backtrace(
    elf_info: Optional[Any],
    *,
    max_frames: int = 64,
    locals_indices: Optional[set] = None,
    source_context: int = 0,
    search_dirs: Optional[List[str]] = None,
) -> Tuple[List[Dict[str, Any]], int]:
    frames: List[Dict[str, Any]] = []
    try:
        fr = gdb.newest_frame()
    except Exception:
        return frames, 0

    idx = 0
    raw_frames = []
    while fr is not None and idx < max_frames:
        raw_frames.append(fr)
        try:
            fr = fr.older()
        except Exception:
            break
        idx += 1

    # First pass without locals to find user_frame_index
    user_idx = 0
    found_user = False
    for i, fobj in enumerate(raw_frames):
        sym_name = fobj.name() or ""
        sal = fobj.find_sal()
        fname = ""
        if sal and sal.symtab:
            try:
                fname = sal.symtab.fullname() or sal.symtab.filename or ""
            except Exception:
                fname = sal.symtab.filename or ""
        is_rt = symbols.is_runtime_symbol(sym_name, fname)
        if not is_rt and (sym_name.startswith("f_") or (fname and fname.endswith(".grl"))):
            user_idx = i
            found_user = True
            break
    if not found_user:
        for i, fobj in enumerate(raw_frames):
            sym_name = fobj.name() or ""
            sal = fobj.find_sal()
            fname = sal.symtab.filename if (sal and sal.symtab) else ""
            if sym_name and not symbols.is_runtime_symbol(sym_name, fname):
                user_idx = i
                found_user = True
                break

    loc_set = set(locals_indices or ())
    if locals_indices is not None and found_user:
        loc_set.add(user_idx)

    for i, fobj in enumerate(raw_frames):
        want_loc = i in loc_set
        want_ctx = source_context if (source_context > 0 and (i == 0 or i == user_idx)) else 0
        frames.append(
            _frame_info(
                fobj,
                i,
                elf_info,
                include_locals=want_loc,
                source_context=want_ctx,
                search_dirs=search_dirs,
            )
        )
    return frames, user_idx


def _read_registers() -> Dict[str, str]:
    regs: Dict[str, str] = {}
    try:
        frame = gdb.newest_frame()
    except Exception:
        return regs
    # Try common x86-64, aarch64, riscv64 registers first via frame.read_register
    candidates = (
        "rip", "rsp", "rbp", "rax", "rbx", "rcx", "rdx", "rsi", "rdi",
        "r8", "r9", "r10", "r11", "r12", "r13", "r14", "r15", "eflags",
        "pc", "sp", "lr", "fp", "ra",
    )
    for rname in candidates:
        try:
            rv = frame.read_register(rname)
            regs[rname] = hex(int(rv) & ((1 << 64) - 1))
        except Exception:
            pass
    if regs:
        return regs
    # Fallback: parse `info registers`
    try:
        out = gdb.execute("info registers", to_string=True)
        for line in out.splitlines():
            parts = line.split()
            if len(parts) >= 2:
                regs[parts[0]] = parts[1]
    except Exception:
        pass
    return regs


def _read_siginfo() -> Dict[str, Any]:
    info: Dict[str, Any] = {}
    for key, expr in (
        ("signo", "$_siginfo.si_signo"),
        ("code", "$_siginfo.si_code"),
        ("fault_addr", "$_siginfo._sifields._sigfault.si_addr"),
    ):
        try:
            v = gdb.parse_and_eval(expr)
            iv = int(v)
            info[key] = hex(iv & ((1 << 64) - 1)) if key == "fault_addr" else iv
        except Exception:
            pass
    return info


def _disasm_around_pc(pc: Optional[int] = None, count_before: int = 4, count_after: int = 12) -> List[Dict[str, Any]]:
    try:
        frame = gdb.selected_frame()
        if pc is None:
            pc = int(frame.pc())
        arch = frame.architecture()
        start = max(0, pc - count_before * 8)
        raw = arch.disassemble(start, pc + count_after * 8)
        # Try to align right around pc
        pc_idx = None
        for i, ins in enumerate(raw):
            if ins["addr"] == pc:
                pc_idx = i
                break
        if pc_idx is None:
            raw = arch.disassemble(pc, count=count_after)
            pc_idx = 0
        else:
            lo = max(0, pc_idx - count_before)
            hi = min(len(raw), pc_idx + count_after)
            raw = raw[lo:hi]
        out = []
        for ins in raw:
            out.append(
                {
                    "addr": hex(ins["addr"]),
                    "asm": ins["asm"].strip(),
                    "length": ins["length"],
                    "current": ins["addr"] == pc,
                }
            )
        return out
    except Exception:
        return []


def _prepare_inferior(
    binary: str,
    args: Optional[List[str]] = None,
    env: Optional[Dict[str, str]] = None,
    cwd: Optional[str] = None,
) -> None:
    if cwd:
        gdb.execute(f"cd {cwd}", to_string=True)
    if env:
        for k, v in env.items():
            gdb.execute(f"set environment {k} {v}", to_string=True)
    gdb.execute(f"file {shlex.quote(binary)}", to_string=True)


def _run_inferior(
    args: Optional[List[str]] = None,
    stdout_path: Optional[str] = None,
    stderr_path: Optional[str] = None,
) -> None:
    parts = ["run"]
    for a in args or []:
        parts.append(shlex.quote(str(a)))
    parts.append("< /dev/null")
    if stdout_path:
        parts.append(f"> {shlex.quote(stdout_path)}")
    if stderr_path:
        parts.append(f"2> {shlex.quote(stderr_path)}")
    gdb.execute(" ".join(parts), to_string=True)


def _handle_crash(req: Dict[str, Any], tracker: _StopTracker) -> Dict[str, Any]:
    binary = req["binary"]
    args = req.get("args") or []
    env = req.get("env") or {}
    cwd = req.get("cwd")
    capture_disasm = bool(req.get("capture_disasm", True))
    source_context = int(req.get("source_context", 3))
    catch_runtime_abort = bool(req.get("catch_runtime_abort", True))
    stdout_path = req.get("stdout_path")
    stderr_path = req.get("stderr_path")

    _prepare_inferior(binary, args=args, env=env, cwd=cwd)
    elf_info = _load_elf_safe(binary)
    search_dirs = [cwd or os.getcwd(), os.path.dirname(os.path.abspath(binary))]

    for sig in _BENIGN_SIGNALS:
        try:
            gdb.execute(f"handle {sig} nostop noprint pass", to_string=True)
        except Exception:
            pass

    abort_bps: Dict[int, str] = {}
    if catch_runtime_abort:
        for hook in _ABORT_HOOK_CANDIDATES:
            # Only set if present in binary symbols
            present = False
            if elf_info is not None:
                res = symbols.resolve_symbol(binary, hook, limit=1)
                if res["exact"] and res["matches"] and res["matches"][0].get("symbol") == hook:
                    present = True
            if present:
                try:
                    bp = gdb.Breakpoint(hook, internal=False)
                    abort_bps[bp.number] = hook
                except Exception:
                    pass

    tracker.reset()
    _run_inferior(args, stdout_path=stdout_path, stderr_path=stderr_path)

    stop = tracker.last_stop or {"kind": "unknown"}
    if tracker.exited or stop.get("kind") == "exited":
        return {
            "binary": os.path.abspath(binary),
            "crashed": False,
            "stop_reason": "exited",
            "exit_code": tracker.exit_code,
            "signal": None,
            "fault_addr": None,
            "abort_symbol": None,
            "user_frame_index": 0,
            "frames": [],
            "registers": {},
            "disasm": [],
        }

    stop_reason = stop.get("kind", "stopped")
    signal_name = None
    abort_symbol = None
    siginfo: Dict[str, Any] = {}

    if stop_reason == "breakpoint":
        for bp_rec in stop.get("breakpoints", []):
            if bp_rec["number"] in abort_bps:
                stop_reason = "runtime_abort"
                abort_symbol = abort_bps[bp_rec["number"]]
                break
    elif stop_reason == "signal":
        signal_name = stop.get("signal")
        siginfo = _read_siginfo()

    frames, user_idx = _collect_backtrace(
        elf_info,
        max_frames=64,
        locals_indices={0},
        source_context=source_context,
        search_dirs=search_dirs,
    )
    regs = _read_registers()
    dis = _disasm_around_pc() if capture_disasm else []

    out: Dict[str, Any] = {
        "binary": os.path.abspath(binary),
        "crashed": True,
        "stop_reason": stop_reason,
        "exit_code": None,
        "signal": signal_name,
        "fault_addr": siginfo.get("fault_addr"),
        "siginfo": siginfo,
        "abort_symbol": abort_symbol,
        "user_frame_index": user_idx,
        "frames": frames,
        "registers": regs,
        "disasm": dis,
    }
    return out


def _handle_inspect(req: Dict[str, Any], tracker: _StopTracker) -> Dict[str, Any]:
    binary = req["binary"]
    location = req["location"]
    args = req.get("args") or []
    env = req.get("env") or {}
    cwd = req.get("cwd")
    condition = req.get("condition")
    exprs = req.get("exprs") or []
    max_hits = max(1, int(req.get("max_hits", 1)))
    include_locals = bool(req.get("include_locals", True))
    include_backtrace = bool(req.get("include_backtrace", True))
    source_context = int(req.get("source_context", 2))
    stdout_path = req.get("stdout_path")
    stderr_path = req.get("stderr_path")

    _prepare_inferior(binary, args=args, env=env, cwd=cwd)
    elf_info = _load_elf_safe(binary)
    search_dirs = [cwd or os.getcwd(), os.path.dirname(os.path.abspath(binary))]

    resolved_loc, resolved_sym = _resolve_location(binary, location)
    bp = gdb.Breakpoint(resolved_loc)
    if condition:
        bp.condition = condition

    hits: List[Dict[str, Any]] = []
    fatal_stop: Optional[Dict[str, Any]] = None

    for i in range(max_hits):
        tracker.reset()
        if i == 0:
            _run_inferior(args, stdout_path=stdout_path, stderr_path=stderr_path)
        else:
            gdb.execute("continue", to_string=True)

        if tracker.exited or (tracker.last_stop and tracker.last_stop.get("kind") == "exited"):
            break
        if tracker.last_stop and tracker.last_stop.get("kind") == "signal":
            fatal_stop = {
                "signal": tracker.last_stop.get("signal"),
                "siginfo": _read_siginfo(),
            }
            break

        fr = gdb.selected_frame()
        finfo = _frame_info(
            fr,
            0,
            elf_info,
            include_locals=include_locals,
            source_context=source_context,
            search_dirs=search_dirs,
        )
        eval_out: Dict[str, Any] = {}
        for expr in exprs:
            try:
                v = gdb.parse_and_eval(expr)
                eval_out[expr] = pretty.encode_value(v)
            except Exception as exc:
                eval_out[expr] = {"kind": "error", "error": str(exc)}

        hit_rec: Dict[str, Any] = {
            "hit": i + 1,
            "pc": finfo["pc"],
            "symbol": finfo["symbol"],
            "demangled": finfo["demangled"],
            "file": finfo["file"],
            "line": finfo["line"],
            "source_snippet": finfo.get("source_snippet"),
            "args": finfo.get("args", {}) if include_locals else None,
            "locals": finfo.get("locals", {}) if include_locals else None,
            "exprs": eval_out,
        }
        if include_backtrace:
            bt, _ = _collect_backtrace(elf_info, max_frames=32, locals_indices=None, source_context=0)
            hit_rec["backtrace"] = bt
        hits.append(hit_rec)

    return {
        "binary": os.path.abspath(binary),
        "location": location,
        "resolved_location": resolved_loc,
        "resolved_symbol": resolved_sym,
        "condition": condition,
        "hit_count": len(hits),
        "hits": hits,
        "exited": tracker.exited,
        "exit_code": tracker.exit_code,
        "fatal_stop": fatal_stop,
    }


def _handle_watch(req: Dict[str, Any], tracker: _StopTracker) -> Dict[str, Any]:
    binary = req["binary"]
    location = req["location"]
    watch_expr = req["watch_expr"]
    args = req.get("args") or []
    env = req.get("env") or {}
    cwd = req.get("cwd")
    kind = req.get("kind", "write")
    max_hits = max(1, int(req.get("max_hits", 5)))
    source_context = int(req.get("source_context", 2))
    stdout_path = req.get("stdout_path")
    stderr_path = req.get("stderr_path")

    _prepare_inferior(binary, args=args, env=env, cwd=cwd)
    elf_info = _load_elf_safe(binary)
    search_dirs = [cwd or os.getcwd(), os.path.dirname(os.path.abspath(binary))]

    resolved_loc, _ = _resolve_location(binary, location)
    bp = gdb.Breakpoint(resolved_loc, temporary=True)

    tracker.reset()
    _run_inferior(args, stdout_path=stdout_path, stderr_path=stderr_path)
    if tracker.exited or (tracker.last_stop and tracker.last_stop.get("kind") == "signal"):
        return {
            "binary": os.path.abspath(binary),
            "location": location,
            "watch_expr": watch_expr,
            "kind": kind,
            "reached_location": False,
            "initial_value": None,
            "hits": [],
            "exited": tracker.exited,
            "exit_code": tracker.exit_code,
        }

    init_gdb_val = gdb.parse_and_eval(watch_expr)
    old_val = pretty.encode_value(init_gdb_val)
    watch_addr: Optional[int] = None
    watch_type = init_gdb_val.type
    is_stack_local = False
    try:
        if init_gdb_val.address is not None:
            watch_addr = int(init_gdb_val.address)
            fr0 = gdb.selected_frame()
            try:
                sp = int(fr0.read_register("rsp"))
                bp_reg = int(fr0.read_register("rbp"))
                if sp <= watch_addr <= bp_reg + 64:
                    is_stack_local = True
            except Exception:
                pass
    except Exception:
        watch_addr = None

    cmd_map = {"write": "watch", "read": "rwatch", "access": "awatch"}
    wcmd = cmd_map.get(kind, "watch")

    # Prefer `-location` so hardware watchpoint tracks the exact address across callees
    installed_with = None
    if watch_addr is not None:
        try:
            gdb.execute(f"{wcmd} -location {watch_expr}", to_string=True)
            installed_with = f"{wcmd} -location {watch_expr}"
        except Exception:
            pass
    if installed_with is None:
        wp_class_map = {
            "write": gdb.WP_WRITE,
            "read": gdb.WP_READ,
            "access": gdb.WP_ACCESS,
        }
        gdb.Breakpoint(watch_expr, gdb.BP_WATCHPOINT, wp_class_map.get(kind, gdb.WP_WRITE))
        installed_with = f"{wcmd} {watch_expr}"

    def _read_current() -> Any:
        if watch_addr is not None:
            try:
                v = gdb.Value(watch_addr).cast(watch_type.pointer()).dereference()
                return pretty.encode_value(v)
            except Exception:
                pass
        try:
            return pretty.encode_value(gdb.parse_and_eval(watch_expr))
        except Exception as exc:
            return {"kind": "error", "error": str(exc)}

    hits: List[Dict[str, Any]] = []
    for i in range(max_hits):
        tracker.reset()
        try:
            gdb.execute("continue", to_string=True)
        except gdb.error:
            break
        if tracker.exited or (tracker.last_stop and tracker.last_stop.get("kind") == "exited"):
            break
        if tracker.last_stop and tracker.last_stop.get("kind") == "signal":
            break

        if is_stack_local and watch_addr is not None:
            try:
                cur_sp = int(gdb.newest_frame().read_register("rsp"))
                if cur_sp > watch_addr:
                    break
            except Exception:
                pass
        new_val = _read_current()
        frames, user_idx = _collect_backtrace(
            elf_info, max_frames=32, locals_indices=None, source_context=source_context, search_dirs=search_dirs
        )
        if is_stack_local and frames and frames[0].get("is_runtime"):
            break
        snippet = frames[user_idx].get("source_snippet") if frames else None
        hits.append(
            {
                "hit": i + 1,
                "old_value": old_val,
                "new_value": new_val,
                "user_frame_index": user_idx,
                "frames": frames,
                "source_snippet": snippet,
            }
        )
        old_val = new_val

    return {
        "binary": os.path.abspath(binary),
        "location": location,
        "watch_expr": watch_expr,
        "watch_addr": hex(watch_addr) if watch_addr is not None else None,
        "kind": kind,
        "reached_location": True,
        "initial_value": hits[0]["old_value"] if hits else old_val,
        "hit_count": len(hits),
        "hits": hits,
        "exited": tracker.exited,
        "exit_code": tracker.exit_code,
    }


def _collect_all_threads(
    elf_info: Optional[Any],
    *,
    max_frames: int = 48,
    locals_on_selected: bool = False,
    source_context: int = 0,
    search_dirs: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    inf = gdb.selected_inferior()
    orig_thr = gdb.selected_thread()
    out: List[Dict[str, Any]] = []
    for thr in inf.threads():
        try:
            thr.switch()
            is_sel = orig_thr is not None and thr.num == orig_thr.num
            loc_idx = {0} if (locals_on_selected and is_sel) else None
            ctx = source_context if is_sel else 0
            frames, user_idx = _collect_backtrace(
                elf_info,
                max_frames=max_frames,
                locals_indices=loc_idx,
                source_context=ctx,
                search_dirs=search_dirs,
            )
            ptid = thr.ptid
            out.append(
                {
                    "gdb_id": thr.num,
                    "pid": ptid[0],
                    "tid": ptid[1] or ptid[0],
                    "name": thr.name,
                    "is_current": is_sel,
                    "user_frame_index": user_idx,
                    "frames": frames,
                }
            )
        except Exception as exc:
            out.append(
                {
                    "gdb_id": thr.num,
                    "error": str(exc),
                    "frames": [],
                }
            )
    if orig_thr is not None:
        try:
            orig_thr.switch()
        except Exception:
            pass
    return out


def _handle_snapshot(req: Dict[str, Any]) -> Dict[str, Any]:
    pid = int(req["pid"])
    exe = req.get("exe")
    elf_info = _load_elf_safe(exe)
    search_dirs = [os.path.dirname(os.path.abspath(exe))] if exe else [os.getcwd()]
    attached = False
    try:
        if exe and os.path.isfile(exe):
            try:
                gdb.execute(f"file {shlex.quote(exe)}", to_string=True)
            except Exception:
                pass
        gdb.execute(f"attach {pid}", to_string=True)
        attached = True
        threads = _collect_all_threads(elf_info, max_frames=48, source_context=0, search_dirs=search_dirs)
        return {"attached": True, "threads": threads}
    except Exception as exc:
        return {"attached": False, "error": str(exc), "threads": []}
    finally:
        if attached:
            try:
                gdb.execute("detach", to_string=True)
            except Exception:
                pass


def _handle_core(req: Dict[str, Any]) -> Dict[str, Any]:
    binary = req["binary"]
    core_path = req["core_path"]
    source_context = int(req.get("source_context", 3))
    elf_info = _load_elf_safe(binary)
    search_dirs = [os.getcwd(), os.path.dirname(os.path.abspath(binary))]

    gdb.execute(f"file {shlex.quote(binary)}", to_string=True)
    gdb.execute(f"core-file {shlex.quote(core_path)}", to_string=True)

    siginfo = _read_siginfo()
    regs = _read_registers()
    dis = _disasm_around_pc()
    threads = _collect_all_threads(
        elf_info,
        max_frames=64,
        locals_on_selected=True,
        source_context=source_context,
        search_dirs=search_dirs,
    )
    current_thr = next((t for t in threads if t.get("is_current")), threads[0] if threads else None)
    return {
        "binary": os.path.abspath(binary),
        "core_path": os.path.abspath(core_path),
        "siginfo": siginfo,
        "fault_addr": siginfo.get("fault_addr"),
        "registers": regs,
        "disasm": dis,
        "crashing_thread": current_thr,
        "threads": threads,
    }


def _stop_summary(elf_info: Optional[Any], tracker: _StopTracker, search_dirs: List[str]) -> Dict[str, Any]:
    if tracker.exited or (tracker.last_stop and tracker.last_stop.get("kind") == "exited"):
        return {
            "stopped": False,
            "exited": True,
            "exit_code": tracker.exit_code,
            "reason": "exited",
            "signal": None,
            "frame": None,
        }
    stop = tracker.last_stop or {"kind": "stopped"}
    frame_rec = None
    try:
        fr = gdb.selected_frame()
        frame_rec = _frame_info(fr, 0, elf_info, include_locals=False, source_context=2, search_dirs=search_dirs)
    except Exception:
        pass
    return {
        "stopped": True,
        "exited": False,
        "exit_code": None,
        "reason": stop.get("kind", "stopped"),
        "signal": stop.get("signal"),
        "breakpoints": stop.get("breakpoints"),
        "frame": frame_rec,
    }


def _select_frame_by_index(frame_index: int) -> Any:
    fr = gdb.newest_frame()
    cur = 0
    while fr is not None and cur < frame_index:
        fr = fr.older()
        cur += 1
    if fr is None:
        raise ValueError(f"Frame index {frame_index} out of range")
    fr.select()
    return fr


def _run_rpc_loop(sock_path: str) -> None:
    tracker = _StopTracker()
    binary = os.environ.get("GRAIL_DBG_BINARY", "")
    cwd = os.environ.get("GRAIL_DBG_CWD") or None
    elf_info = _load_elf_safe(binary)
    search_dirs = [cwd or os.getcwd(), os.path.dirname(os.path.abspath(binary))] if binary else [os.getcwd()]
    if binary:
        _prepare_inferior(binary, cwd=cwd)

    sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    sock.connect(sock_path)
    rfile = sock.makefile("r", encoding="utf-8", errors="replace")
    wfile = sock.makefile("w", encoding="utf-8")

    def _send(obj: Dict[str, Any]) -> None:
        wfile.write(json.dumps(obj, separators=(",", ":")) + "\n")
        wfile.flush()

    _send({"ok": True, "ready": True, "binary": os.path.abspath(binary) if binary else None})

    try:
        for line in rfile:
            line = line.strip()
            if not line:
                continue
            try:
                req = json.loads(line)
                op = req.get("op")
                if op == "quit":
                    _send({"ok": True, "result": {"closed": True}})
                    break
                elif op == "break_at":
                    loc = req["location"]
                    cond = req.get("condition")
                    temp = bool(req.get("temporary", False))
                    resolved_loc, resolved_sym = _resolve_location(binary, loc)
                    bp = gdb.Breakpoint(resolved_loc, temporary=temp)
                    if cond:
                        bp.condition = cond
                    _send(
                        {
                            "ok": True,
                            "result": {
                                "id": bp.number,
                                "location": loc,
                                "resolved": resolved_loc,
                                "resolved_symbol": resolved_sym,
                                "enabled": bp.enabled,
                                "condition": bp.condition,
                            },
                        }
                    )
                elif op == "watch":
                    expr = req["expr"]
                    kind = req.get("kind", "write")
                    wp_map = {"write": gdb.WP_WRITE, "read": gdb.WP_READ, "access": gdb.WP_ACCESS}
                    bp = gdb.Breakpoint(expr, gdb.BP_WATCHPOINT, wp_map.get(kind, gdb.WP_WRITE))
                    _send({"ok": True, "result": {"id": bp.number, "expr": expr, "kind": kind}})
                elif op == "run":
                    args = req.get("args") or []
                    env = req.get("env") or {}
                    for k, v in env.items():
                        gdb.execute(f"set environment {k} {v}", to_string=True)
                    tracker.reset()
                    _run_inferior(
                        args,
                        stdout_path=req.get("stdout_path"),
                        stderr_path=req.get("stderr_path"),
                    )
                    _send({"ok": True, "result": _stop_summary(elf_info, tracker, search_dirs)})
                elif op in ("cont", "step", "next", "finish"):
                    cmd_map = {"cont": "continue", "step": "step", "next": "next", "finish": "finish"}
                    tracker.reset()
                    gdb.execute(cmd_map[op], to_string=True)
                    _send({"ok": True, "result": _stop_summary(elf_info, tracker, search_dirs)})
                elif op == "backtrace":
                    max_frames = int(req.get("max_frames", 64))
                    inc_loc = bool(req.get("include_locals", False))
                    loc_set = set(range(max_frames)) if inc_loc else None
                    frames, user_idx = _collect_backtrace(
                        elf_info, max_frames=max_frames, locals_indices=loc_set, source_context=0
                    )
                    _send({"ok": True, "result": {"user_frame_index": user_idx, "frames": frames}})
                elif op == "locals":
                    fidx = int(req.get("frame_index", 0))
                    max_depth = int(req.get("max_depth", 4))
                    max_elems = int(req.get("max_elems", 32))
                    fr = _select_frame_by_index(fidx)
                    args_d, locs_d = _frame_locals_and_args(fr, max_depth=max_depth, max_elems=max_elems)
                    _send({"ok": True, "result": {"frame_index": fidx, "args": args_d, "locals": locs_d}})
                elif op == "eval":
                    expr = req["expr"]
                    fidx = int(req.get("frame_index", 0))
                    max_depth = int(req.get("max_depth", 4))
                    max_elems = int(req.get("max_elems", 32))
                    _select_frame_by_index(fidx)
                    val = gdb.parse_and_eval(expr)
                    enc = pretty.encode_value(val, max_depth=max_depth, max_elems=max_elems)
                    _send(
                        {
                            "ok": True,
                            "result": {
                                "expr": expr,
                                "type": str(val.type),
                                "value": enc,
                                "text": pretty.format_value_text(enc),
                            },
                        }
                    )
                elif op == "read_mem":
                    addr = int(req["addr"], 0) if isinstance(req["addr"], str) else int(req["addr"])
                    size = max(0, min(int(req["size"]), 65536))
                    raw = gdb.selected_inferior().read_memory(addr, size).tobytes()
                    ascii_str = "".join(chr(b) if 32 <= b < 127 else "." for b in raw)
                    _send(
                        {
                            "ok": True,
                            "result": {
                                "addr": hex(addr),
                                "size": len(raw),
                                "hex": raw.hex(),
                                "ascii": ascii_str,
                            },
                        }
                    )
                elif op == "disasm":
                    addr = req.get("addr")
                    count = int(req.get("count", 16))
                    pc = int(addr, 0) if isinstance(addr, str) else (int(addr) if addr is not None else None)
                    _send({"ok": True, "result": _disasm_around_pc(pc=pc, count_before=2, count_after=count)})
                elif op == "threads":
                    _send({"ok": True, "result": _collect_all_threads(elf_info, max_frames=32)})
                elif op == "command":
                    out = gdb.execute(req["cmd"], to_string=True)
                    _send({"ok": True, "result": {"output": out}})
                else:
                    _send({"ok": False, "error": f"Unknown RPC op: {op}"})
            except Exception as exc:
                _send({"ok": False, "error": str(exc), "traceback": traceback.format_exc()})
    finally:
        try:
            wfile.close()
            rfile.close()
            sock.close()
        except Exception:
            pass


def main() -> None:
    _configure_gdb()
    mode = os.environ.get("GRAIL_DBG_MODE", "oneshot")
    if mode == "rpc":
        _run_rpc_loop(os.environ["GRAIL_DBG_SOCK"])
        return

    req_path = os.environ["GRAIL_DBG_REQ"]
    resp_path = os.environ["GRAIL_DBG_RESP"]
    tracker = _StopTracker()
    try:
        with open(req_path, "r", encoding="utf-8") as f:
            req = json.load(f)
        op = req["op"]
        if op == "crash":
            result = _handle_crash(req, tracker)
        elif op == "inspect":
            result = _handle_inspect(req, tracker)
        elif op == "watch":
            result = _handle_watch(req, tracker)
        elif op == "snapshot":
            result = _handle_snapshot(req)
        elif op == "core":
            result = _handle_core(req)
        else:
            raise ValueError(f"Unknown oneshot op: {op}")
        payload = {"ok": True, "result": result}
    except Exception as exc:
        payload = {"ok": False, "error": str(exc), "traceback": traceback.format_exc()}

    tmp_resp = resp_path + ".tmp"
    with open(tmp_resp, "w", encoding="utf-8") as f:
        json.dump(payload, f)
    os.replace(tmp_resp, resp_path)
