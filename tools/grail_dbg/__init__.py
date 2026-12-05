"""Agent-first CPU & GPU debugging toolkit for Grail binaries and SPIR-V shaders.

Pure Python 3 standard library. Import from `<grail>/tools` via:
    import sys; sys.path.insert(0, '/path/to/grail/tools')
    import grail_dbg
"""

from grail_dbg.symbols import (
    demangle,
    disasm,
    is_runtime_symbol,
    list_symbols,
    parse_grail_funcs,
    read_source_snippet,
    resolve_symbol,
    struct_layouts,
    symbolize,
    symbolize_log,
)
from grail_dbg.cpu import (
    DebugSession,
    inspect_at,
    inspect_core,
    run_until_crash,
    snapshot_pid,
    watch,
)
from grail_dbg.gpu import (
    audit_bda,
    audit_bda_dir,
    check_spirv_layout,
    disasm_spirv,
    inspect_spirv,
    parse_spirv,
    triage_gpu_fault,
)

__all__ = [
    # Symbols & DWARF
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
    # CPU / GDB / live / core
    "run_until_crash",
    "inspect_at",
    "watch",
    "snapshot_pid",
    "inspect_core",
    "DebugSession",
    # GPU / SPIR-V / AMDGPU-RADV
    "parse_spirv",
    "inspect_spirv",
    "audit_bda",
    "audit_bda_dir",
    "check_spirv_layout",
    "disasm_spirv",
    "triage_gpu_fault",
]
