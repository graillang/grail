"""Command-line interface for grail-dbg (CPU & GPU agent debugging toolkit)."""

from __future__ import annotations

import argparse
import json
import os
import sys
from typing import Any, Dict, List, Optional, Sequence

from grail_dbg import cpu, gpu, pretty, symbols


def _parse_env_list(items: Optional[Sequence[str]]) -> Dict[str, str]:
    out: Dict[str, str] = {}
    for item in items or []:
        if "=" in item:
            k, v = item.split("=", 1)
            out[k] = v
    return out


def _strip_double_dash(args: List[str]) -> List[str]:
    if args and args[0] == "--":
        return args[1:]
    return args


def _print_json(obj: Any) -> None:
    print(json.dumps(obj, indent=2, sort_keys=False))


def _fmt_snippet(snippet: Optional[List[Dict[str, Any]]], indent: str = "    ") -> List[str]:
    if not snippet:
        return []
    lines = []
    for row in snippet:
        mark = ">" if row.get("current") else " "
        lines.append(f"{indent}{mark} {row['line']:>4} | {row['text']}")
    return lines


def _fmt_val(v: Any) -> str:
    return pretty.format_value_text(v, max_elems=12)


# ---- Subcommand handlers ---------------------------------------------------


def _cmd_symbols(ns: argparse.Namespace) -> int:
    if ns.resolve:
        res = symbols.resolve_symbol(ns.binary, ns.query or "", limit=ns.limit or 20)
        if ns.json:
            _print_json(res)
            return 0
        print(f"resolve {res['query']!r} (exact={res['exact']}, matches={len(res['matches'])}):")
        for m in res["matches"]:
            print(f"  {m['addr']:>12}  {m['size']:>6}B  {m['kind']:<6}  {m['demangled']}  [{m['symbol']}]")
        return 0

    rows = symbols.list_symbols(
        ns.binary,
        query=ns.query,
        regex=ns.regex,
        limit=ns.limit,
        kind=ns.kind,
    )
    if ns.json:
        _print_json(rows)
        return 0
    for r in rows:
        g_note = f"  grail={r['grail_name']}" if r.get("grail_name") and r["grail_name"] != r["symbol"] else ""
        print(f"{r['addr']:>12}  {r['size']:>6}B  {r['kind']:<6}  {r['demangled']}  ({r['symbol']}){g_note}")
    return 0


def _cmd_symbolize(ns: argparse.Namespace) -> int:
    if ns.log or (not ns.addrs and not sys.stdin.isatty()):
        if ns.log and ns.log != "-":
            with open(ns.log, "r", encoding="utf-8", errors="replace") as f:
                text = f.read()
        else:
            text = sys.stdin.read()
        base = int(ns.base_addr, 0) if ns.base_addr else 0
        res = symbols.symbolize_log(ns.binary, text, source_context=ns.context, base_addr=base)
        if ns.json:
            _print_json(res)
            return 0
        print(res["annotated_text"])
        return 0

    rows = symbols.symbolize(ns.binary, ns.addrs, source_context=ns.context)
    if ns.json:
        _print_json(rows)
        return 0
    for r in rows:
        loc = f"{r['file']}:{r['line']}" if r["file"] and r["line"] else "(no line info)"
        print(f"{r['addr']}  {r['demangled'] or r['symbol'] or '??'}+0x{r['offset']:x}  at {loc}")
        for ln in _fmt_snippet(r.get("source_snippet")):
            print(ln)
    return 0


def _cmd_disasm(ns: argparse.Namespace) -> int:
    res = symbols.disasm(
        ns.binary,
        ns.target,
        source_lines=not ns.no_source,
        max_insns=ns.max_insns,
    )
    if ns.json:
        _print_json(res)
        return 0
    print(f"{res['demangled'] or res['symbol']} ({res['start_addr']}..{res['end_addr']}, {len(res['instructions'])} insns):")
    last_loc = None
    for ins in res["instructions"]:
        loc = (ins.get("file"), ins.get("line"))
        if loc[0] and loc[1] and loc != last_loc:
            src = f"  {ins['source']}" if ins.get("source") else ""
            print(f"  ; {loc[0]}:{loc[1]}{src}")
            last_loc = loc
        print(f"  {ins['addr']:>12}:  {ins['mnemonic']:<8} {ins['operands']}")
    if res["truncated"]:
        print(f"  ... (truncated at {ns.max_insns} instructions)")
    return 0


def _cmd_layout(ns: argparse.Namespace) -> int:
    rows = symbols.struct_layouts(ns.binary, query=ns.query)
    if ns.json:
        _print_json(rows)
        return 0
    for ly in rows:
        extra = f" (enum {ly['enum_name']})" if ly.get("enum_name") else ""
        print(f"{ly['kind']} {ly['name']}{extra}  size={ly['size']} align={ly['alignment']}")
        for m in ly.get("members", []):
            sz_s = f"{m['size']}B" if m.get("size") is not None else "?"
            print(f"  +{m['offset']:<4} {m['name']}: {m['type']} ({sz_s})")
        for v in ly.get("variants", []):
            print(f"  variant {v['name']} = {v['value']}")
    return 0


def _cmd_crash(ns: argparse.Namespace) -> int:
    res = cpu.run_until_crash(
        ns.binary,
        args=_strip_double_dash(ns.prog_args),
        env=_parse_env_list(ns.env),
        cwd=ns.cwd,
        timeout=ns.timeout,
        capture_disasm=not ns.no_disasm,
        source_context=ns.context,
        catch_runtime_abort=not ns.no_abort_hooks,
    )
    if ns.json:
        _print_json(res)
        return 0
    if not res["crashed"]:
        print(f"Program exited cleanly (exit_code={res['exit_code']})")
        return 0
    reason = res["stop_reason"]
    detail = res.get("abort_symbol") or res.get("signal") or ""
    faddr = f" fault_addr={res['fault_addr']}" if res.get("fault_addr") else ""
    print(f"CRASH: {reason} ({detail}){faddr}")
    u_idx = res.get("user_frame_index", 0)
    print("Backtrace:")
    for fr in res.get("frames", [])[:20]:
        mark = "*" if fr["index"] == u_idx else " "
        loc = f"{fr['file']}:{fr['line']}" if fr.get("file") and fr.get("line") else fr["pc"]
        print(f" {mark}#{fr['index']:<2} {fr['demangled'] or fr['symbol'] or '??'}  at {loc}")
        if fr["index"] == u_idx:
            for k, v in (fr.get("args") or {}).items():
                print(f"      arg {k} = {_fmt_val(v)}")
            for k, v in (fr.get("locals") or {}).items():
                print(f"      local {k} = {_fmt_val(v)}")
            for ln in _fmt_snippet(fr.get("source_snippet"), indent="      "):
                print(ln)
    if res.get("stderr"):
        print("Stderr:")
        print(res["stderr"].rstrip())
    return 0


def _cmd_inspect(ns: argparse.Namespace) -> int:
    res = cpu.inspect_at(
        ns.binary,
        ns.location,
        args=_strip_double_dash(ns.prog_args),
        env=_parse_env_list(ns.env),
        cwd=ns.cwd,
        condition=ns.condition,
        exprs=ns.expr,
        max_hits=ns.max_hits,
        timeout=ns.timeout,
        include_locals=not ns.no_locals,
        include_backtrace=not ns.no_backtrace,
        source_context=ns.context,
    )
    if ns.json:
        _print_json(res)
        return 0
    print(f"inspect {res['location']} -> {res['resolved_location']} ({res['hit_count']} hit(s))")
    for h in res.get("hits", []):
        loc = f"{h['file']}:{h['line']}" if h.get("file") and h.get("line") else h["pc"]
        print(f"\n[hit {h['hit']}] {h['demangled'] or h['symbol']} at {loc}")
        for ln in _fmt_snippet(h.get("source_snippet")):
            print(ln)
        for k, v in (h.get("args") or {}).items():
            print(f"  arg   {k} = {_fmt_val(v)}")
        for k, v in (h.get("locals") or {}).items():
            print(f"  local {k} = {_fmt_val(v)}")
        for k, v in (h.get("exprs") or {}).items():
            print(f"  expr  {k} = {_fmt_val(v)}")
    return 0


def _cmd_watch(ns: argparse.Namespace) -> int:
    res = cpu.watch(
        ns.binary,
        ns.location,
        ns.expr,
        args=_strip_double_dash(ns.prog_args),
        env=_parse_env_list(ns.env),
        cwd=ns.cwd,
        kind=ns.kind,
        max_hits=ns.max_hits,
        timeout=ns.timeout,
        source_context=ns.context,
    )
    if ns.json:
        _print_json(res)
        return 0
    print(
        f"watch ({res['kind']}) {res['watch_expr']} @ {res.get('watch_addr') or '?'} "
        f"from {res['location']} -> {res['hit_count']} hit(s)"
    )
    for h in res.get("hits", []):
        fr = h["frames"][h.get("user_frame_index", 0)] if h.get("frames") else {}
        loc = f"{fr.get('demangled') or fr.get('symbol') or '?'} ({fr.get('file')}:{fr.get('line')})"
        print(f"  [hit {h['hit']}] {_fmt_val(h['old_value'])} -> {_fmt_val(h['new_value'])}  at {loc}")
    return 0


def _cmd_snapshot(ns: argparse.Namespace) -> int:
    res = cpu.snapshot_pid(ns.pid, attach_gdb=not ns.no_gdb, timeout=ns.timeout)
    if ns.json:
        _print_json(res)
        return 0
    print(
        f"pid {res['pid']} ({res.get('exe') or '?'}) state={res['state']} "
        f"class={res['classification']} threads={res['thread_count']} gdb={res['gdb_attached']}"
    )
    if res.get("gdb_note"):
        print(f"  note: {res['gdb_note']}")
    for t in res.get("threads", []):
        print(f"  tid {t['tid']} [{t['comm']}] state={t['state']} wchan={t['wchan']}")
        for fr in (t.get("frames") or [])[:8]:
            loc = f"{fr['file']}:{fr['line']}" if fr.get("file") and fr.get("line") else fr["pc"]
            print(f"    #{fr['index']:<2} {fr['demangled'] or fr['symbol'] or '??'} at {loc}")
    return 0


def _cmd_core(ns: argparse.Namespace) -> int:
    res = cpu.inspect_core(ns.binary, ns.core_path, timeout=ns.timeout, source_context=ns.context)
    if ns.json:
        _print_json(res)
        return 0
    print(f"core {res['core_path']} for {res['binary']} (fault_addr={res.get('fault_addr')}, threads={len(res['threads'])})")
    for t in res.get("threads", []):
        mark = "*" if t.get("is_current") else " "
        print(f" {mark}thread {t.get('tid')} ({t.get('name') or ''}):")
        for fr in (t.get("frames") or [])[:12]:
            loc = f"{fr['file']}:{fr['line']}" if fr.get("file") and fr.get("line") else fr["pc"]
            print(f"    #{fr['index']:<2} {fr['demangled'] or fr['symbol'] or '??'} at {loc}")
    return 0


def _cmd_spirv_info(ns: argparse.Namespace) -> int:
    res = gpu.inspect_spirv(ns.spv, layout_json=ns.layout)
    if ns.json:
        _print_json(res)
        return 0
    print(
        f"{res['path']}  SPIR-V {res['version']}  {res['addressing_model']}/{res['memory_model']}  "
        f"words={res['word_count']} insts={res['instruction_count']} bda={res['physical_storage_buffer']}"
    )
    for ep in res["entry_points"]:
        print(f"  entry {ep['execution_model']} {ep['name']} local_size={ep['local_size']}")
    for pc in res["push_constants"]:
        print(f"  push_constant {pc['struct_type']} ({pc['size']}B):")
        for m in pc["members"]:
            print(f"    +{m['offset']:<4} {m['name']}: {m['type']} ({m['size']}B)")
    for b in res["descriptor_bindings"]:
        print(f"  binding set={b['set']} binding={b['binding']} {b['storage_class']} {b['var_name']}: {b['type']}")
    print(f"  structs={len(res['structs'])} stats={res['stats']}")
    return 0


def _cmd_spirv_bda(ns: argparse.Namespace) -> int:
    if os.path.isdir(ns.path):
        res = gpu.audit_bda_dir(ns.path, layout_json=ns.layout, pattern=ns.pattern)
        if ns.json:
            _print_json(res)
            return 0
        print(
            f"BDA dir audit {res['directory']} ({res['shader_count']} shaders): "
            f"total={res['total_bda_accesses']} guarded={res['guarded_count']} "
            f"unguarded={res['unguarded_count']} inverted={res['inverted_guard_count']}"
        )
        for sh in res["shaders"][: ns.limit]:
            print(
                f"  {sh['path']:<45} total={sh['total_bda_accesses']:<4} "
                f"guarded={sh['guarded_count']:<4} unguarded={sh['unguarded_count']:<4}"
            )
        return 0

    res = gpu.audit_bda(ns.path, layout_json=ns.layout)
    if ns.unguarded_only:
        res = dict(res)
        res["accesses"] = [a for a in res["accesses"] if not a["guarded"]]
    if ns.json:
        _print_json(res)
        return 0
    print(
        f"BDA audit {res['path']}: total={res['total_bda_accesses']} "
        f"guarded={res['guarded_count']} unguarded={res['unguarded_count']} "
        f"inverted={res['inverted_guard_count']}"
    )
    for row in res["summary_by_origin"]:
        if ns.unguarded_only and row["unguarded"] == 0:
            continue
        strides_s = ",".join(str(s) for s in row["strides"]) or "-"
        ops_s = ",".join(row["ops"])
        print(
            f"  {row['origin']:<34} ops={ops_s:<18} stride={strides_s:<6} "
            f"total={row['access_count']:<4} guarded={row['guarded']:<3} unguarded={row['unguarded']:<3}"
        )
    return 0


def _cmd_spirv_check(ns: argparse.Namespace) -> int:
    res = gpu.check_spirv_layout(ns.spv, layout_json=ns.layout, dwarf_binary=ns.dwarf)
    if ns.json:
        _print_json(res)
        return 0 if res["ok"] else 1
    print(
        f"spirv-check {res['path']}: ok={res['ok']} spirv_val={res['spirv_val_ok']} "
        f"checked_structs={len(res['checked_structs'])} mismatches={len(res['mismatches'])}"
    )
    if res["spirv_val_ok"] is False and res["spirv_val_output"]:
        print("  spirv-val:", res["spirv_val_output"])
    for m in res["mismatches"]:
        print(f"  MISMATCH {m}")
    return 0 if res["ok"] else 1


def _cmd_spirv_dis(ns: argparse.Namespace) -> int:
    res = gpu.disasm_spirv(ns.spv, filter_regex=ns.filter, context=ns.context, max_lines=ns.max_lines)
    if ns.json:
        _print_json(res)
        return 0
    for row in res["lines"]:
        print(f"{row['line']:>5}: {row['text']}")
    if res["truncated"]:
        print(f"... (truncated at {ns.max_lines} of {res['total_lines']} lines)")
    return 0


def _cmd_gpu_fault(ns: argparse.Namespace) -> int:
    log_text = None
    if ns.log == "-":
        log_text = sys.stdin.read()
        log_file = None
    else:
        log_file = ns.log
    res = gpu.triage_gpu_fault(
        log_text=log_text,
        log_file=log_file,
        journal=ns.journal or (not log_file and not log_text and not ns.radv_dump and ns.pid is None),
        journal_lines=ns.journal_lines,
        radv_dump=ns.radv_dump,
        pid=ns.pid,
        layout_json=ns.layout,
        spv_dir=ns.spv_dir,
        spv_files=ns.spv,
    )
    if ns.json:
        _print_json(res)
        return 0
    print(
        f"GPU fault triage: verdict={res['verdict']} faults={res['fault_count']} "
        f"ring_timeouts={len(res['ring_timeouts'])} device_lost={len(res['device_lost_events'])}"
    )
    if res["near_null_addresses"]:
        print(f"  near-null addresses: {', '.join(res['near_null_addresses'])}")
    for f in res["faults"][:5]:
        st = f.get("status") or {}
        print(
            f"  [{f['hub']}] addr={f['address']} ({f['address_class']}) "
            f"proc={f.get('process')}(pid={f.get('pid')}) "
            f"client={st.get('client_name')} rw={st.get('rw')} perms={st.get('permission_fault_names')}"
        )
    if res["suspect_candidates"]:
        print("  Top near-null BDA suspects:")
        for c in res["suspect_candidates"][:8]:
            print(
                f"    {c['struct']:<24} size={c['size']:<4} stride={c['stride']:<4} "
                f"score={c['score']:<5} unguarded={c['unguarded_hits']:<4} origins={c['origins'][:2]}"
            )
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="grail-dbg",
        description="Agent-first CPU & GPU debugging toolkit for Grail binaries and SPIR-V shaders.",
    )
    p.add_argument("--json", dest="top_json", action="store_true", help="Emit structured JSON output")
    sub = p.add_subparsers(dest="command", required=True)

    def _add_json(sp: argparse.ArgumentParser) -> None:
        sp.add_argument("--json", action="store_true", help="Emit structured JSON")

    # 1. symbols
    sp = sub.add_parser("symbols", help="List or resolve ELF + grail_funcs symbols")
    sp.add_argument("binary")
    sp.add_argument("query", nargs="?", default=None)
    sp.add_argument("--resolve", action="store_true", help="Resolve query with ranked matching")
    sp.add_argument("--regex", action="store_true", help="Treat query as regex")
    sp.add_argument("--kind", default=None, help="Filter by kind (func, object, ...)")
    sp.add_argument("--limit", type=int, default=100)
    _add_json(sp)
    sp.set_defaults(func=_cmd_symbols)

    # 2. symbolize
    sp = sub.add_parser("symbolize", help="Batch symbolize hex addresses or annotate a stack log")
    sp.add_argument("binary")
    sp.add_argument("addrs", nargs="*")
    sp.add_argument("--log", default=None, help="Log file to annotate (use '-' for stdin)")
    sp.add_argument("--base-addr", default=None, help="PIE load base address to subtract")
    sp.add_argument("--context", type=int, default=2, help="Source context lines")
    _add_json(sp)
    sp.set_defaults(func=_cmd_symbolize)

    # 3. disasm
    sp = sub.add_parser("disasm", help="Disassemble a Grail function or address with source lines")
    sp.add_argument("binary")
    sp.add_argument("target")
    sp.add_argument("--no-source", action="store_true")
    sp.add_argument("--max-insns", type=int, default=200)
    _add_json(sp)
    sp.set_defaults(func=_cmd_disasm)

    # 4. layout
    sp = sub.add_parser("layout", help="Extract DWARF struct/record/enum byte layouts")
    sp.add_argument("binary")
    sp.add_argument("query", nargs="?", default=None)
    _add_json(sp)
    sp.set_defaults(func=_cmd_layout)

    # 5. crash
    sp = sub.add_parser("crash", help="Run binary under GDB until fatal signal or Grail runtime abort")
    sp.add_argument("binary")
    sp.add_argument("--env", action="append", default=[], help="KEY=VALUE environment variable")
    sp.add_argument("--cwd", default=None)
    sp.add_argument("--timeout", type=float, default=30.0)
    sp.add_argument("--context", type=int, default=3)
    sp.add_argument("--no-disasm", action="store_true")
    sp.add_argument("--no-abort-hooks", action="store_true")
    _add_json(sp)
    sp.set_defaults(func=_cmd_crash)

    # 6. inspect
    sp = sub.add_parser("inspect", help="Break at location and dump decoded Grail args/locals/exprs")
    sp.add_argument("binary")
    sp.add_argument("location")
    sp.add_argument("--condition", default=None)
    sp.add_argument("--expr", action="append", default=[])
    sp.add_argument("--max-hits", type=int, default=1)
    sp.add_argument("--env", action="append", default=[])
    sp.add_argument("--cwd", default=None)
    sp.add_argument("--timeout", type=float, default=30.0)
    sp.add_argument("--context", type=int, default=2)
    sp.add_argument("--no-locals", action="store_true")
    sp.add_argument("--no-backtrace", action="store_true")
    _add_json(sp)
    sp.set_defaults(func=_cmd_inspect)

    # 7. watch
    sp = sub.add_parser("watch", help="Install hardware watchpoint at location and trace mutations")
    sp.add_argument("binary")
    sp.add_argument("location")
    sp.add_argument("expr")
    sp.add_argument("--kind", choices=("write", "read", "access"), default="write")
    sp.add_argument("--max-hits", type=int, default=5)
    sp.add_argument("--env", action="append", default=[])
    sp.add_argument("--cwd", default=None)
    sp.add_argument("--timeout", type=float, default=30.0)
    sp.add_argument("--context", type=int, default=2)
    _add_json(sp)
    sp.set_defaults(func=_cmd_watch)

    # 8. snapshot
    sp = sub.add_parser("snapshot", help="Non-destructive live process / hang triage via /proc + GDB")
    sp.add_argument("pid", type=int)
    sp.add_argument("--no-gdb", action="store_true")
    sp.add_argument("--timeout", type=float, default=15.0)
    _add_json(sp)
    sp.set_defaults(func=_cmd_snapshot)

    # 9. core
    sp = sub.add_parser("core", help="Post-mortem core dump analysis across all threads")
    sp.add_argument("binary")
    sp.add_argument("core_path")
    sp.add_argument("--timeout", type=float, default=30.0)
    sp.add_argument("--context", type=int, default=3)
    _add_json(sp)
    sp.set_defaults(func=_cmd_core)

    # 10. spirv-info
    sp = sub.add_parser("spirv-info", help="Reflect a compiled .spv SPIR-V binary")
    sp.add_argument("spv")
    sp.add_argument("--layout", default=None, help="Optional layout.json for struct/member enrichment")
    _add_json(sp)
    sp.set_defaults(func=_cmd_spirv_info)

    # 11. spirv-bda
    sp = sub.add_parser("spirv-bda", help="Audit PhysicalStorageBuffer (BDA) pointers and null guards")
    sp.add_argument("path", help=".spv file or directory of .spv files")
    sp.add_argument("--layout", default=None, help="Optional layout.json")
    sp.add_argument("--pattern", default="*.spv", help="Glob pattern when path is a directory")
    sp.add_argument("--unguarded-only", action="store_true")
    sp.add_argument("--limit", type=int, default=30)
    _add_json(sp)
    sp.set_defaults(func=_cmd_spirv_bda)

    # 12. spirv-check
    sp = sub.add_parser("spirv-check", help="Validate SPIR-V and cross-check struct layouts")
    sp.add_argument("spv")
    sp.add_argument("--layout", default=None, help="layout.json path")
    sp.add_argument("--dwarf", default=None, help="Compiled --debug binary with DWARF struct layouts")
    _add_json(sp)
    sp.set_defaults(func=_cmd_spirv_check)

    # 13. spirv-dis
    sp = sub.add_parser("spirv-dis", help="Disassemble SPIR-V with optional regex filter")
    sp.add_argument("spv")
    sp.add_argument("--filter", default=None)
    sp.add_argument("--context", type=int, default=0)
    sp.add_argument("--max-lines", type=int, default=500)
    _add_json(sp)
    sp.set_defaults(func=_cmd_spirv_dis)

    # 14. gpu-fault
    sp = sub.add_parser("gpu-fault", help="Triage AMDGPU/RADV GPUVM page faults, ring timeouts, and hangs")
    sp.add_argument("--log", default=None, help="Log file to parse (use '-' for stdin)")
    sp.add_argument("--journal", action="store_true", help="Read kernel log via journalctl -k")
    sp.add_argument("--journal-lines", type=int, default=1000)
    sp.add_argument("--radv-dump", default=None, help="RADV_DEBUG=hang dump file or directory")
    sp.add_argument("--pid", type=int, default=None, help="Optional live PID to snapshot")
    sp.add_argument("--layout", default=None, help="layout.json for near-null BDA stride matching")
    sp.add_argument("--spv-dir", default=None, help="Directory of .spv shaders to cross-reference")
    sp.add_argument("--spv", action="append", default=[], help="Specific .spv file(s) to cross-reference")
    _add_json(sp)
    sp.set_defaults(func=_cmd_gpu_fault)

    return p


def main(argv: Optional[Sequence[str]] = None) -> int:
    raw = list(sys.argv[1:] if argv is None else argv)
    if "--" in raw:
        split_i = raw.index("--")
        cli_args = raw[:split_i]
        prog_args = raw[split_i + 1 :]
    else:
        cli_args = raw
        prog_args = []
    parser = build_parser()
    ns = parser.parse_args(cli_args)
    ns.json = bool(getattr(ns, "json", False) or getattr(ns, "top_json", False))
    ns.prog_args = prog_args
    try:
        return int(ns.func(ns))
    except Exception as exc:
        if getattr(ns, "json", False):
            _print_json({"error": str(exc), "type": type(exc).__name__})
        else:
            print(f"grail-dbg: error: {exc}", file=sys.stderr)
        return 2
