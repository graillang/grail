"""Agent-first GPU / SPIR-V / AMDGPU-RADV debugging toolkit.

Pure Python 3 standard library. Uses `spirv-val`, `spirv-dis`, and `journalctl`
(with graceful fallbacks when absent).

Provides:
  - parse_spirv, inspect_spirv
  - audit_bda, audit_bda_dir
  - check_spirv_layout
  - disasm_spirv
  - triage_gpu_fault
"""

from __future__ import annotations

import fnmatch
import glob
import json
import os
import re
import shutil
import struct
import subprocess
from dataclasses import dataclass, field
from typing import Any, Dict, Iterable, List, Optional, Sequence, Set, Tuple

from grail_dbg import cpu, symbols

__all__ = [
    "parse_spirv",
    "inspect_spirv",
    "audit_bda",
    "audit_bda_dir",
    "check_spirv_layout",
    "disasm_spirv",
    "triage_gpu_fault",
]

# ---------------------------------------------------------------------------
# SPIR-V constants (SPIR-V 1.6 specification)
# ---------------------------------------------------------------------------

_SPV_MAGIC = 0x07230203
_SPV_MAGIC_REV = 0x03022307

# Opcodes
_OP_SOURCE = 3
_OP_NAME = 5
_OP_MEMBER_NAME = 6
_OP_STRING = 7
_OP_LINE = 8
_OP_EXTENSION = 10
_OP_EXT_INST_IMPORT = 11
_OP_MEMORY_MODEL = 14
_OP_ENTRY_POINT = 15
_OP_EXECUTION_MODE = 16
_OP_CAPABILITY = 17
_OP_TYPE_VOID = 19
_OP_TYPE_BOOL = 20
_OP_TYPE_INT = 21
_OP_TYPE_FLOAT = 22
_OP_TYPE_VECTOR = 23
_OP_TYPE_MATRIX = 24
_OP_TYPE_IMAGE = 25
_OP_TYPE_SAMPLER = 26
_OP_TYPE_SAMPLED_IMAGE = 27
_OP_TYPE_ARRAY = 28
_OP_TYPE_RUNTIME_ARRAY = 29
_OP_TYPE_STRUCT = 30
_OP_TYPE_POINTER = 32
_OP_TYPE_FUNCTION = 33
_OP_CONSTANT_TRUE = 41
_OP_CONSTANT_FALSE = 42
_OP_CONSTANT = 43
_OP_CONSTANT_COMPOSITE = 44
_OP_CONSTANT_NULL = 46
_OP_SPEC_CONSTANT = 50
_OP_FUNCTION = 54
_OP_FUNCTION_PARAMETER = 55
_OP_FUNCTION_END = 56
_OP_VARIABLE = 59
_OP_LOAD = 61
_OP_STORE = 62
_OP_ACCESS_CHAIN = 65
_OP_IN_BOUNDS_ACCESS_CHAIN = 66
_OP_PTR_ACCESS_CHAIN = 67
_OP_IN_BOUNDS_PTR_ACCESS_CHAIN = 70
_OP_DECORATE = 71
_OP_MEMBER_DECORATE = 72
_OP_COMPOSITE_CONSTRUCT = 80
_OP_COMPOSITE_EXTRACT = 81
_OP_COPY_OBJECT = 83
_OP_UCONVERT = 113
_OP_SCONVERT = 114
_OP_CONVERT_PTR_TO_U = 117
_OP_CONVERT_U_TO_PTR = 120
_OP_BITCAST = 124
_OP_IADD = 128
_OP_ISUB = 130
_OP_IMUL = 132
_OP_LOGICAL_OR = 166
_OP_LOGICAL_AND = 167
_OP_LOGICAL_NOT = 168
_OP_SELECT = 169
_OP_IEQUAL = 170
_OP_INOT_EQUAL = 171
_OP_UGREATER_THAN = 172
_OP_UGREATER_THAN_EQUAL = 174
_OP_ULESS_THAN = 176
_OP_ULESS_THAN_EQUAL = 178
_OP_SHIFT_LEFT_LOGICAL = 196
_OP_BITWISE_OR = 197
_OP_BITWISE_AND = 199
_OP_ATOMIC_LOAD = 227
_OP_ATOMIC_STORE = 228
_OP_ATOMIC_EXCHANGE = 229
_OP_ATOMIC_CMPXCHG = 230
_OP_ATOMIC_CMPXCHG_WEAK = 231
_OP_ATOMIC_IINC = 232
_OP_ATOMIC_IDEC = 233
_OP_ATOMIC_IADD = 234
_OP_ATOMIC_ISUB = 235
_OP_ATOMIC_SMIN = 236
_OP_ATOMIC_UMIN = 237
_OP_ATOMIC_SMAX = 238
_OP_ATOMIC_UMAX = 239
_OP_ATOMIC_AND = 240
_OP_ATOMIC_OR = 241
_OP_ATOMIC_XOR = 242
_OP_PHI = 245
_OP_LOOP_MERGE = 246
_OP_SELECTION_MERGE = 247
_OP_LABEL = 248
_OP_BRANCH = 249
_OP_BRANCH_CONDITIONAL = 250
_OP_SWITCH = 251
_OP_KILL = 252
_OP_RETURN = 253
_OP_RETURN_VALUE = 254
_OP_UNREACHABLE = 255
_OP_NO_LINE = 317
_OP_COPY_LOGICAL = 400
_OP_TERMINATE_INVOCATION = 4416
_OP_ATOMIC_FMIN_EXT = 5614
_OP_ATOMIC_FMAX_EXT = 5615
_OP_ATOMIC_FADD_EXT = 6035

_ATOMIC_OP_NAMES = {
    _OP_ATOMIC_LOAD: "atomic_load",
    _OP_ATOMIC_STORE: "atomic_store",
    _OP_ATOMIC_EXCHANGE: "atomic_exchange",
    _OP_ATOMIC_CMPXCHG: "atomic_cmpxchg",
    _OP_ATOMIC_CMPXCHG_WEAK: "atomic_cmpxchg_weak",
    _OP_ATOMIC_IINC: "atomic_inc",
    _OP_ATOMIC_IDEC: "atomic_dec",
    _OP_ATOMIC_IADD: "atomic_iadd",
    _OP_ATOMIC_ISUB: "atomic_isub",
    _OP_ATOMIC_SMIN: "atomic_smin",
    _OP_ATOMIC_UMIN: "atomic_umin",
    _OP_ATOMIC_SMAX: "atomic_smax",
    _OP_ATOMIC_UMAX: "atomic_umax",
    _OP_ATOMIC_AND: "atomic_and",
    _OP_ATOMIC_OR: "atomic_or",
    _OP_ATOMIC_XOR: "atomic_xor",
    _OP_ATOMIC_FMIN_EXT: "atomic_fmin",
    _OP_ATOMIC_FMAX_EXT: "atomic_fmax",
    _OP_ATOMIC_FADD_EXT: "atomic_fadd",
}

_TERMINATOR_OPS = {
    _OP_BRANCH,
    _OP_BRANCH_CONDITIONAL,
    _OP_SWITCH,
    _OP_KILL,
    _OP_RETURN,
    _OP_RETURN_VALUE,
    _OP_UNREACHABLE,
    _OP_TERMINATE_INVOCATION,
}

# Storage classes
_SC_UNIFORM_CONSTANT = 0
_SC_INPUT = 1
_SC_UNIFORM = 2
_SC_OUTPUT = 3
_SC_WORKGROUP = 4
_SC_CROSS_WORKGROUP = 5
_SC_PRIVATE = 6
_SC_FUNCTION = 7
_SC_PUSH_CONSTANT = 9
_SC_IMAGE = 11
_SC_STORAGE_BUFFER = 12
_SC_PHYSICAL_STORAGE_BUFFER = 5349

_STORAGE_CLASS_NAMES = {
    0: "UniformConstant",
    1: "Input",
    2: "Uniform",
    3: "Output",
    4: "Workgroup",
    5: "CrossWorkgroup",
    6: "Private",
    7: "Function",
    8: "Generic",
    9: "PushConstant",
    10: "AtomicCounter",
    11: "Image",
    12: "StorageBuffer",
    5349: "PhysicalStorageBuffer",
}

_EXECUTION_MODEL_NAMES = {
    0: "Vertex",
    1: "TessellationControl",
    2: "TessellationEvaluation",
    3: "Geometry",
    4: "Fragment",
    5: "GLCompute",
    6: "Kernel",
    5267: "TaskNV",
    5268: "MeshNV",
    5313: "RayGenerationKHR",
    5314: "IntersectionKHR",
    5315: "AnyHitKHR",
    5316: "ClosestHitKHR",
    5317: "MissKHR",
    5318: "CallableKHR",
    5364: "TaskEXT",
    5365: "MeshEXT",
}

_CAPABILITY_NAMES = {
    0: "Matrix",
    1: "Shader",
    2: "Geometry",
    3: "Tessellation",
    4: "Addresses",
    5: "Linkage",
    6: "Kernel",
    10: "Float16",
    11: "Float64",
    12: "Int64",
    13: "Int64Atomics",
    21: "Int16",
    39: "Int8",
    44: "StorageBuffer16BitAccess",
    46: "StoragePushConstant16",
    50: "ImageQuery",
    51: "DerivativeControl",
    61: "GroupNonUniform",
    62: "GroupNonUniformVote",
    63: "GroupNonUniformArithmetic",
    64: "GroupNonUniformBallot",
    65: "GroupNonUniformShuffle",
    66: "GroupNonUniformShuffleRelative",
    67: "GroupNonUniformClustered",
    68: "GroupNonUniformQuad",
    4423: "ShaderNonUniform",
    4425: "RuntimeDescriptorArray",
    4433: "StorageBuffer8BitAccess",
    4447: "ShaderClockKHR",
    5283: "MeshShadingEXT",
    5309: "VulkanMemoryModel",
    5347: "PhysicalStorageBufferAddresses",
}

_ADDR_MODEL_NAMES = {
    0: "Logical",
    1: "Physical32",
    2: "Physical64",
    5348: "PhysicalStorageBuffer64",
}

_MEM_MODEL_NAMES = {
    0: "Simple",
    1: "GLSL450",
    2: "OpenCL",
    3: "Vulkan",
}

_DECORATION_NAMES = {
    2: "Block",
    3: "BufferBlock",
    4: "RowMajor",
    5: "ColMajor",
    6: "ArrayStride",
    7: "MatrixStride",
    11: "BuiltIn",
    24: "NonWritable",
    25: "NonReadable",
    30: "Location",
    33: "Binding",
    34: "DescriptorSet",
    35: "Offset",
    44: "AliasedPointer",
    45: "RestrictPointer",
}

_EXEC_MODE_LOCAL_SIZE = 17
_EXEC_MODE_LOCAL_SIZE_ID = 38


@dataclass
class _Inst:
    index: int
    opcode: int
    operands: Tuple[int, ...]
    line_info: Optional[Tuple[str, int, int]] = None  # (file, line, col)


@dataclass
class _BasicBlock:
    label_id: int
    insts: List[_Inst] = field(default_factory=list)
    succs: List[int] = field(default_factory=list)
    preds: List[int] = field(default_factory=list)
    terminator: Optional[_Inst] = None


@dataclass
class _Function:
    func_id: int
    name: str
    result_type: int
    func_type: int
    params: List[Tuple[int, int]] = field(default_factory=list)  # (type_id, param_id)
    blocks: Dict[int, _BasicBlock] = field(default_factory=dict)
    block_order: List[int] = field(default_factory=list)
    defs: Dict[int, _Inst] = field(default_factory=dict)
    inst_block: Dict[int, int] = field(default_factory=dict)  # result_id -> label_id


@dataclass
class _SpirvModule:
    path: str
    version: Tuple[int, int]
    generator: int
    bound: int
    word_count: int
    instructions: List[_Inst]
    capabilities: List[str]
    extensions: List[str]
    addressing_model: str
    memory_model: str
    names: Dict[int, str]
    member_names: Dict[Tuple[int, int], str]
    strings: Dict[int, str]
    decorations: Dict[int, Dict[int, Tuple[int, ...]]]
    member_decorations: Dict[Tuple[int, int], Dict[int, Tuple[int, ...]]]
    types: Dict[int, Dict[str, Any]]
    constants: Dict[int, Any]  # id -> int/bool/float/tuple
    constant_types: Dict[int, int]
    global_vars: Dict[int, Tuple[int, int]]  # var_id -> (ptr_type_id, storage_class)
    entry_points: List[Dict[str, Any]]
    exec_modes: Dict[int, List[Tuple[int, Tuple[int, ...]]]]
    functions: List[_Function]


def _decode_spv_string(words: Sequence[int], start: int = 0) -> Tuple[str, int]:
    """Decode a NUL-terminated UTF-8 SPIR-V literal string starting at words[start].

    Returns (decoded_string, next_word_index).
    """
    raw = bytearray()
    i = start
    while i < len(words):
        w = words[i]
        b = struct.pack("<I", w)
        i += 1
        nul = b.find(0)
        if nul != -1:
            raw.extend(b[:nul])
            break
        raw.extend(b)
    return raw.decode("utf-8", "replace"), i


def _parse_module(spv_path: str) -> _SpirvModule:
    path = os.path.abspath(spv_path)
    with open(path, "rb") as f:
        raw = f.read()
    if len(raw) < 20 or len(raw) % 4 != 0:
        raise ValueError(f"Invalid SPIR-V binary size ({len(raw)} bytes): {spv_path}")
    magic = struct.unpack_from("<I", raw, 0)[0]
    if magic == _SPV_MAGIC:
        endian = "<"
    elif magic == _SPV_MAGIC_REV:
        endian = ">"
    else:
        raise ValueError(f"Invalid SPIR-V magic 0x{magic:08x}: {spv_path}")

    nwords = len(raw) // 4
    words = struct.unpack(f"{endian}{nwords}I", raw)
    ver_word = words[1]
    version = ((ver_word >> 16) & 0xFF, (ver_word >> 8) & 0xFF)
    generator = words[2]
    bound = words[3]

    instructions: List[_Inst] = []
    capabilities: List[str] = []
    extensions: List[str] = []
    addressing_model = "Logical"
    memory_model = "GLSL450"
    names: Dict[int, str] = {}
    member_names: Dict[Tuple[int, int], str] = {}
    strings: Dict[int, str] = {}
    decorations: Dict[int, Dict[int, Tuple[int, ...]]] = {}
    member_decorations: Dict[Tuple[int, int], Dict[int, Tuple[int, ...]]] = {}
    types: Dict[int, Dict[str, Any]] = {}
    constants: Dict[int, Any] = {}
    constant_types: Dict[int, int] = {}
    global_vars: Dict[int, Tuple[int, int]] = {}
    entry_points: List[Dict[str, Any]] = []
    exec_modes: Dict[int, List[Tuple[int, Tuple[int, ...]]]] = {}
    functions: List[_Function] = []

    cur_fn: Optional[_Function] = None
    cur_bb: Optional[_BasicBlock] = None
    cur_line: Optional[Tuple[str, int, int]] = None

    pos = 5
    inst_idx = 0
    while pos < nwords:
        head = words[pos]
        wcount = head >> 16
        opcode = head & 0xFFFF
        if wcount == 0 or pos + wcount > nwords:
            raise ValueError(f"Truncated SPIR-V instruction at word {pos} in {spv_path}")
        ops = words[pos + 1 : pos + wcount]
        pos += wcount

        if opcode == _OP_LINE and len(ops) >= 3:
            cur_line = (strings.get(ops[0], f"%{ops[0]}"), ops[1], ops[2])
        elif opcode == _OP_NO_LINE:
            cur_line = None

        inst = _Inst(index=inst_idx, opcode=opcode, operands=ops, line_info=cur_line)
        instructions.append(inst)
        inst_idx += 1

        if opcode == _OP_CAPABILITY and ops:
            capabilities.append(_CAPABILITY_NAMES.get(ops[0], f"Capability({ops[0]})"))
        elif opcode == _OP_EXTENSION and ops:
            ext, _ = _decode_spv_string(ops, 0)
            extensions.append(ext)
        elif opcode == _OP_MEMORY_MODEL and len(ops) >= 2:
            addressing_model = _ADDR_MODEL_NAMES.get(ops[0], f"AddrModel({ops[0]})")
            memory_model = _MEM_MODEL_NAMES.get(ops[1], f"MemModel({ops[1]})")
        elif opcode == _OP_STRING and len(ops) >= 2:
            sval, _ = _decode_spv_string(ops, 1)
            strings[ops[0]] = sval
        elif opcode == _OP_NAME and len(ops) >= 2:
            sval, _ = _decode_spv_string(ops, 1)
            names[ops[0]] = sval
        elif opcode == _OP_MEMBER_NAME and len(ops) >= 3:
            sval, _ = _decode_spv_string(ops, 2)
            member_names[(ops[0], ops[1])] = sval
        elif opcode == _OP_DECORATE and len(ops) >= 2:
            decorations.setdefault(ops[0], {})[ops[1]] = ops[2:]
        elif opcode == _OP_MEMBER_DECORATE and len(ops) >= 3:
            member_decorations.setdefault((ops[0], ops[1]), {})[ops[2]] = ops[3:]
        elif opcode == _OP_ENTRY_POINT and len(ops) >= 3:
            ep_name, next_i = _decode_spv_string(ops, 2)
            entry_points.append(
                {
                    "execution_model": _EXECUTION_MODEL_NAMES.get(ops[0], f"Model({ops[0]})"),
                    "id": ops[1],
                    "name": ep_name,
                    "interface": list(ops[next_i:]),
                }
            )
        elif opcode == _OP_EXECUTION_MODE and len(ops) >= 2:
            exec_modes.setdefault(ops[0], []).append((ops[1], ops[2:]))
        elif opcode == _OP_TYPE_VOID and ops:
            types[ops[0]] = {"kind": "void"}
        elif opcode == _OP_TYPE_BOOL and ops:
            types[ops[0]] = {"kind": "bool"}
        elif opcode == _OP_TYPE_INT and len(ops) >= 3:
            types[ops[0]] = {"kind": "int", "width": ops[1], "signed": bool(ops[2])}
        elif opcode == _OP_TYPE_FLOAT and len(ops) >= 2:
            types[ops[0]] = {"kind": "float", "width": ops[1]}
        elif opcode == _OP_TYPE_VECTOR and len(ops) >= 3:
            types[ops[0]] = {"kind": "vector", "elem": ops[1], "count": ops[2]}
        elif opcode == _OP_TYPE_MATRIX and len(ops) >= 3:
            types[ops[0]] = {"kind": "matrix", "col": ops[1], "cols": ops[2]}
        elif opcode == _OP_TYPE_ARRAY and len(ops) >= 3:
            types[ops[0]] = {"kind": "array", "elem": ops[1], "length_id": ops[2]}
        elif opcode == _OP_TYPE_RUNTIME_ARRAY and len(ops) >= 2:
            types[ops[0]] = {"kind": "runtime_array", "elem": ops[1]}
        elif opcode == _OP_TYPE_STRUCT and ops:
            types[ops[0]] = {"kind": "struct", "members": list(ops[1:])}
        elif opcode == _OP_TYPE_POINTER and len(ops) >= 3:
            types[ops[0]] = {"kind": "pointer", "storage_class": ops[1], "pointee": ops[2]}
        elif opcode == _OP_TYPE_FUNCTION and len(ops) >= 2:
            types[ops[0]] = {"kind": "function", "return": ops[1], "params": list(ops[2:])}
        elif opcode in (_OP_TYPE_IMAGE, _OP_TYPE_SAMPLER, _OP_TYPE_SAMPLED_IMAGE) and ops:
            types[ops[0]] = {"kind": "opaque", "opcode": opcode}
        elif opcode == _OP_CONSTANT_TRUE and len(ops) >= 2:
            constant_types[ops[1]] = ops[0]
            constants[ops[1]] = True
        elif opcode == _OP_CONSTANT_FALSE and len(ops) >= 2:
            constant_types[ops[1]] = ops[0]
            constants[ops[1]] = False
        elif opcode == _OP_CONSTANT_NULL and len(ops) >= 2:
            constant_types[ops[1]] = ops[0]
            constants[ops[1]] = 0
        elif opcode in (_OP_CONSTANT, _OP_SPEC_CONSTANT) and len(ops) >= 3:
            tid, cid = ops[0], ops[1]
            constant_types[cid] = tid
            tinfo = types.get(tid, {})
            if tinfo.get("kind") == "int":
                width = tinfo.get("width", 32)
                if width <= 32:
                    val = ops[2]
                    if tinfo.get("signed") and val >= (1 << (width - 1)):
                        val -= 1 << width
                    constants[cid] = val
                elif width == 64 and len(ops) >= 4:
                    val = ops[2] | (ops[3] << 32)
                    if tinfo.get("signed") and val >= (1 << 63):
                        val -= 1 << 64
                    constants[cid] = val
                else:
                    constants[cid] = ops[2]
            elif tinfo.get("kind") == "float":
                if tinfo.get("width") == 32:
                    constants[cid] = struct.unpack("<f", struct.pack("<I", ops[2]))[0]
                elif tinfo.get("width") == 64 and len(ops) >= 4:
                    constants[cid] = struct.unpack("<d", struct.pack("<II", ops[2], ops[3]))[0]
            else:
                constants[cid] = ops[2]
        elif opcode == _OP_CONSTANT_COMPOSITE and len(ops) >= 2:
            constant_types[ops[1]] = ops[0]
            constants[ops[1]] = tuple(ops[2:])
        elif opcode == _OP_VARIABLE and len(ops) >= 3 and cur_fn is None:
            global_vars[ops[1]] = (ops[0], ops[2])
        elif opcode == _OP_FUNCTION and len(ops) >= 4:
            fn_id = ops[1]
            cur_fn = _Function(
                func_id=fn_id,
                name=names.get(fn_id, f"fn_{fn_id}"),
                result_type=ops[0],
                func_type=ops[3],
            )
            cur_bb = None
            cur_line = None
        elif opcode == _OP_FUNCTION_PARAMETER and cur_fn is not None and len(ops) >= 2:
            cur_fn.params.append((ops[0], ops[1]))
        elif opcode == _OP_FUNCTION_END and cur_fn is not None:
            _finalize_cfg(cur_fn)
            functions.append(cur_fn)
            cur_fn = None
            cur_bb = None
            cur_line = None
        elif cur_fn is not None:
            if opcode == _OP_LABEL and ops:
                lbl = ops[0]
                cur_bb = _BasicBlock(label_id=lbl)
                cur_fn.blocks[lbl] = cur_bb
                cur_fn.block_order.append(lbl)
            elif cur_bb is not None:
                cur_bb.insts.append(inst)
                res_id = _result_id_of(inst)
                if res_id is not None:
                    cur_fn.defs[res_id] = inst
                    cur_fn.inst_block[res_id] = cur_bb.label_id
                if opcode in _TERMINATOR_OPS:
                    cur_bb.terminator = inst

    return _SpirvModule(
        path=path,
        version=version,
        generator=generator,
        bound=bound,
        word_count=nwords,
        instructions=instructions,
        capabilities=capabilities,
        extensions=extensions,
        addressing_model=addressing_model,
        memory_model=memory_model,
        names=names,
        member_names=member_names,
        strings=strings,
        decorations=decorations,
        member_decorations=member_decorations,
        types=types,
        constants=constants,
        constant_types=constant_types,
        global_vars=global_vars,
        entry_points=entry_points,
        exec_modes=exec_modes,
        functions=functions,
    )


def _result_id_of(inst: _Inst) -> Optional[int]:
    op = inst.opcode
    ops = inst.operands
    if len(ops) < 2:
        return None
    if op in (
        _OP_STORE,
        _OP_ATOMIC_STORE,
        _OP_BRANCH,
        _OP_BRANCH_CONDITIONAL,
        _OP_SWITCH,
        _OP_SELECTION_MERGE,
        _OP_LOOP_MERGE,
        _OP_RETURN,
        _OP_RETURN_VALUE,
        _OP_KILL,
        _OP_UNREACHABLE,
        _OP_TERMINATE_INVOCATION,
        _OP_LINE,
        _OP_NO_LINE,
        _OP_DECORATE,
        _OP_MEMBER_DECORATE,
        _OP_NAME,
        _OP_MEMBER_NAME,
    ):
        return None
    # ControlBarrier / MemoryBarrier / CopyMemory etc. have no result id
    if op in (224, 225, 63, 64):
        return None
    return ops[1]


def _finalize_cfg(fn: _Function) -> None:
    for bb in fn.blocks.values():
        term = bb.terminator
        if term is None:
            continue
        succs: List[int] = []
        if term.opcode == _OP_BRANCH and term.operands:
            succs = [term.operands[0]]
        elif term.opcode == _OP_BRANCH_CONDITIONAL and len(term.operands) >= 3:
            succs = [term.operands[1], term.operands[2]]
        elif term.opcode == _OP_SWITCH and len(term.operands) >= 2:
            succs = [term.operands[1]]
            for i in range(2, len(term.operands) - 1, 2):
                succs.append(term.operands[i + 1])
        dedup: List[int] = []
        for s in succs:
            if s in fn.blocks and s not in dedup:
                dedup.append(s)
        bb.succs = dedup
        for s in dedup:
            fn.blocks[s].preds.append(bb.label_id)


def _type_name(mod: _SpirvModule, tid: int) -> str:
    if tid in mod.names:
        return mod.names[tid]
    t = mod.types.get(tid)
    if not t:
        return f"%{tid}"
    k = t["kind"]
    if k == "void":
        return "void"
    if k == "bool":
        return "bool"
    if k == "int":
        prefix = "i" if t["signed"] else "u"
        return f"{prefix}{t['width']}"
    if k == "float":
        return f"f{t['width']}"
    if k == "vector":
        return f"vec{t['count']}<{_type_name(mod, t['elem'])}>"
    if k == "matrix":
        return f"mat{t['cols']}<{_type_name(mod, t['col'])}>"
    if k == "array":
        ln = mod.constants.get(t["length_id"], f"%{t['length_id']}")
        return f"{_type_name(mod, t['elem'])}[{ln}]"
    if k == "runtime_array":
        return f"{_type_name(mod, t['elem'])}[]"
    if k == "pointer":
        sc = _STORAGE_CLASS_NAMES.get(t["storage_class"], str(t["storage_class"]))
        return f"ptr<{sc}, {_type_name(mod, t['pointee'])}>"
    if k == "struct":
        return f"struct_%{tid}"
    return f"%{tid}"


def _type_size_and_align(mod: _SpirvModule, tid: int, _depth: int = 0) -> Tuple[Optional[int], int]:
    if _depth > 24:
        return None, 4
    t = mod.types.get(tid)
    if not t:
        return None, 4
    k = t["kind"]
    if k == "bool":
        return 4, 4
    if k in ("int", "float"):
        sz = max(1, t["width"] // 8)
        return sz, sz
    if k == "vector":
        esz, eal = _type_size_and_align(mod, t["elem"], _depth + 1)
        if esz is None:
            return None, eal
        return esz * t["count"], eal
    if k == "matrix":
        csz, cal = _type_size_and_align(mod, t["col"], _depth + 1)
        if csz is None:
            return None, cal
        return csz * t["cols"], cal
    if k == "pointer":
        if t["storage_class"] == _SC_PHYSICAL_STORAGE_BUFFER:
            return 8, 8
        return 8, 8
    if k == "array":
        esz, eal = _type_size_and_align(mod, t["elem"], _depth + 1)
        decs = mod.decorations.get(tid, {})
        stride = decs[6][0] if 6 in decs and decs[6] else esz
        length = mod.constants.get(t["length_id"])
        if stride is not None and isinstance(length, int):
            return stride * length, eal
        return None, eal
    if k == "struct":
        members = t["members"]
        if not members:
            return 0, 1
        max_end = 0
        max_al = 1
        running = 0
        for idx, mtid in enumerate(members):
            msz, mal = _type_size_and_align(mod, mtid, _depth + 1)
            max_al = max(max_al, mal)
            mdecs = mod.member_decorations.get((tid, idx), {})
            if 35 in mdecs and mdecs[35]:
                off = mdecs[35][0]
            else:
                off = (running + mal - 1) // mal * mal if mal > 0 else running
            if msz is not None:
                running = off + msz
                max_end = max(max_end, running)
            else:
                max_end = max(max_end, off)
        if max_al > 1 and max_end > 0:
            aligned = (max_end + max_al - 1) // max_al * max_al
        else:
            aligned = max_end
        return aligned, max_al
    return None, 4


def _normalize_struct_name(name: str) -> str:
    s = name.strip()
    if s.startswith("type.PushConstant."):
        s = s[len("type.PushConstant.") :]
    elif s.startswith("type."):
        s = s[len("type.") :]
    # DXC emits duplicate buffer-layout structs with `_0`, `_1` suffix
    m = re.match(r"^(.+)_(\d+)$", s)
    if m and not m.group(1).endswith("_"):
        s = m.group(1)
    return s


def _load_layout_index(layout_json: Optional[Any]) -> Dict[str, Dict[str, Any]]:
    """Load an Abundance-style layout.json (path or dict) into {struct_name: entry}."""
    if not layout_json:
        return {}
    if isinstance(layout_json, str):
        with open(layout_json, "r", encoding="utf-8") as f:
            data = json.load(f)
    elif isinstance(layout_json, dict):
        data = layout_json
    else:
        return {}

    index: Dict[str, Dict[str, Any]] = {}
    for bucket in ("buffers", "structs"):
        entries = data.get(bucket)
        if isinstance(entries, list):
            for entry in entries:
                if isinstance(entry, dict) and entry.get("name"):
                    index[entry["name"]] = entry
        elif isinstance(entries, dict):
            for k, entry in entries.items():
                if isinstance(entry, dict):
                    rec = dict(entry)
                    rec.setdefault("name", k)
                    index[rec["name"]] = rec
    return index


def _struct_members_info(
    mod: _SpirvModule,
    tid: int,
    layout_idx: Optional[Dict[str, Dict[str, Any]]] = None,
) -> List[Dict[str, Any]]:
    t = mod.types.get(tid)
    if not t or t["kind"] != "struct":
        return []
    raw_sname = _type_name(mod, tid)
    norm_sname = _normalize_struct_name(raw_sname)
    ly_entry = layout_idx.get(raw_sname) or layout_idx.get(norm_sname) if layout_idx else None
    ly_by_off = {}
    if ly_entry and isinstance(ly_entry.get("members"), list):
        for m in ly_entry["members"]:
            if "offset" in m:
                ly_by_off[int(m["offset"])] = m

    out: List[Dict[str, Any]] = []
    running = 0
    for idx, mtid in enumerate(t["members"]):
        msz, mal = _type_size_and_align(mod, mtid)
        mdecs = mod.member_decorations.get((tid, idx), {})
        if 35 in mdecs and mdecs[35]:
            off = mdecs[35][0]
        else:
            off = (running + mal - 1) // mal * mal if mal > 0 else running
        mname = mod.member_names.get((tid, idx))
        if not mname and off in ly_by_off:
            mname = ly_by_off[off].get("name")
        if not mname:
            mname = f"member_{idx}"
        out.append(
            {
                "index": idx,
                "name": mname,
                "offset": off,
                "size": msz,
                "type": _type_name(mod, mtid),
                "type_id": mtid,
            }
        )
        if msz is not None:
            running = off + msz
    return out


def parse_spirv(spv_path: str) -> Dict[str, Any]:
    """Parse a SPIR-V binary into a structured JSON-serializable reflection dictionary."""
    return inspect_spirv(spv_path)


def inspect_spirv(spv_path: str, *, layout_json: Optional[Any] = None) -> Dict[str, Any]:
    """Reflect a SPIR-V binary: header, capabilities, entry points, push constants, bindings, structs."""
    mod = _parse_module(spv_path)
    layout_idx = _load_layout_index(layout_json)

    # Entry points with LocalSize
    eps: List[Dict[str, Any]] = []
    for ep in mod.entry_points:
        local_size = None
        for mode, mops in mod.exec_modes.get(ep["id"], []):
            if mode == _EXEC_MODE_LOCAL_SIZE and len(mops) >= 3:
                local_size = [mops[0], mops[1], mops[2]]
            elif mode == _EXEC_MODE_LOCAL_SIZE_ID and len(mops) >= 3:
                local_size = [mod.constants.get(x, f"%{x}") for x in mops[:3]]
        eps.append(
            {
                "execution_model": ep["execution_model"],
                "name": ep["name"],
                "id": ep["id"],
                "local_size": local_size,
                "interface_count": len(ep["interface"]),
            }
        )

    # Push constants and descriptor bindings
    push_constants: List[Dict[str, Any]] = []
    bindings: List[Dict[str, Any]] = []
    for var_id, (ptr_tid, sc) in mod.global_vars.items():
        ptr_t = mod.types.get(ptr_tid, {})
        pointee_id = ptr_t.get("pointee")
        vname = mod.names.get(var_id, f"%{var_id}")
        vdecs = mod.decorations.get(var_id, {})
        if sc == _SC_PUSH_CONSTANT and pointee_id is not None:
            psz, pal = _type_size_and_align(mod, pointee_id)
            push_constants.append(
                {
                    "var_id": var_id,
                    "var_name": vname,
                    "struct_type": _type_name(mod, pointee_id),
                    "normalized_name": _normalize_struct_name(_type_name(mod, pointee_id)),
                    "size": psz,
                    "alignment": pal,
                    "members": [
                        {k: v for k, v in m.items() if k != "type_id"}
                        for m in _struct_members_info(mod, pointee_id, layout_idx)
                    ],
                }
            )
        elif 33 in vdecs or 34 in vdecs:
            bindings.append(
                {
                    "var_id": var_id,
                    "var_name": vname,
                    "set": vdecs[34][0] if 34 in vdecs and vdecs[34] else 0,
                    "binding": vdecs[33][0] if 33 in vdecs and vdecs[33] else None,
                    "storage_class": _STORAGE_CLASS_NAMES.get(sc, str(sc)),
                    "type": _type_name(mod, pointee_id) if pointee_id is not None else "unknown",
                }
            )
    bindings.sort(key=lambda b: (b["set"], b["binding"] if b["binding"] is not None else -1))

    # Struct definitions
    structs_out: List[Dict[str, Any]] = []
    for tid, tinfo in sorted(mod.types.items()):
        if tinfo["kind"] != "struct":
            continue
        sz, al = _type_size_and_align(mod, tid)
        decs = mod.decorations.get(tid, {})
        sname = _type_name(mod, tid)
        structs_out.append(
            {
                "id": tid,
                "name": sname,
                "normalized_name": _normalize_struct_name(sname),
                "size": sz,
                "alignment": al,
                "block": (2 in decs) or (3 in decs),
                "members": [
                    {k: v for k, v in m.items() if k != "type_id"}
                    for m in _struct_members_info(mod, tid, layout_idx)
                ],
            }
        )

    # Instruction counts
    loads = sum(1 for i in mod.instructions if i.opcode == _OP_LOAD)
    stores = sum(1 for i in mod.instructions if i.opcode == _OP_STORE)
    atomics = sum(1 for i in mod.instructions if i.opcode in _ATOMIC_OP_NAMES)
    branches = sum(1 for i in mod.instructions if i.opcode in (_OP_BRANCH, _OP_BRANCH_CONDITIONAL, _OP_SWITCH))
    has_bda = (
        mod.addressing_model == "PhysicalStorageBuffer64"
        or any("PhysicalStorageBuffer" in c for c in mod.capabilities)
    )

    return {
        "path": mod.path,
        "version": f"{mod.version[0]}.{mod.version[1]}",
        "generator": hex(mod.generator),
        "bound": mod.bound,
        "word_count": mod.word_count,
        "instruction_count": len(mod.instructions),
        "capabilities": mod.capabilities,
        "extensions": mod.extensions,
        "addressing_model": mod.addressing_model,
        "memory_model": mod.memory_model,
        "physical_storage_buffer": has_bda,
        "entry_points": eps,
        "push_constants": push_constants,
        "descriptor_bindings": bindings,
        "structs": structs_out,
        "stats": {
            "functions": len(mod.functions),
            "loads": loads,
            "stores": stores,
            "atomics": atomics,
            "branches": branches,
        },
    }


# ---------------------------------------------------------------------------
# SPIR-V BDA (PhysicalStorageBuffer) Dominator & Static Safety Auditor
# ---------------------------------------------------------------------------


def _compute_dominators(fn: _Function) -> Tuple[List[int], Dict[int, int], List[int]]:
    """Compute reachable blocks in RPO and bitmask dominators (O(N) memory, microsecond bitwise &)."""
    if not fn.block_order:
        return [], {}, []
    entry = fn.block_order[0]

    # Iterative post-order DFS -> reverse post-order (RPO) for fast dominator convergence
    visited: Set[int] = set()
    postorder: List[int] = []
    stack: List[Tuple[int, int]] = [(entry, 0)]
    visited.add(entry)
    while stack:
        b, si = stack[-1]
        succs = fn.blocks[b].succs
        if si < len(succs):
            stack[-1] = (b, si + 1)
            nxt = succs[si]
            if nxt not in visited:
                visited.add(nxt)
                stack.append((nxt, 0))
        else:
            stack.pop()
            postorder.append(b)
    rpo = list(reversed(postorder))
    idx_of = {b: i for i, b in enumerate(rpo)}
    n = len(rpo)
    all_mask = (1 << n) - 1
    dom_masks = [all_mask] * n
    dom_masks[0] = 1  # entry dominates only itself

    preds_idx: List[List[int]] = []
    for b in rpo:
        preds_idx.append([idx_of[p] for p in fn.blocks[b].preds if p in idx_of])

    changed = True
    while changed:
        changed = False
        for i in range(1, n):
            ps = preds_idx[i]
            if not ps:
                new_m = 1 << i
            else:
                m = dom_masks[ps[0]]
                for p in ps[1:]:
                    m &= dom_masks[p]
                new_m = m | (1 << i)
            if new_m != dom_masks[i]:
                dom_masks[i] = new_m
                changed = True
    return rpo, idx_of, dom_masks


def _is_zero_const(mod: _SpirvModule, val_id: int) -> bool:
    c = mod.constants.get(val_id)
    return isinstance(c, int) and not isinstance(c, bool) and c == 0


def _collect_bool_facts(
    mod: _SpirvModule,
    fn: _Function,
    cond_id: int,
    truth: bool,
    out_nonzero: Dict[int, str],
    out_zero: Dict[int, str],
    visited: Set[Tuple[int, bool]],
    depth: int = 0,
) -> None:
    """Propagate what `cond_id == truth` implies about 64-bit values being != 0 or == 0."""
    if depth > 12 or (cond_id, truth) in visited:
        return
    visited.add((cond_id, truth))

    inst = fn.defs.get(cond_id)
    if inst is None:
        return
    op = inst.opcode
    ops = inst.operands

    if op == _OP_COPY_OBJECT and len(ops) >= 3:
        _collect_bool_facts(mod, fn, ops[2], truth, out_nonzero, out_zero, visited, depth + 1)
        return
    if op == _OP_LOGICAL_NOT and len(ops) >= 3:
        _collect_bool_facts(mod, fn, ops[2], not truth, out_nonzero, out_zero, visited, depth + 1)
        return
    if op == _OP_LOGICAL_AND and len(ops) >= 4 and truth:
        _collect_bool_facts(mod, fn, ops[2], True, out_nonzero, out_zero, visited, depth + 1)
        _collect_bool_facts(mod, fn, ops[3], True, out_nonzero, out_zero, visited, depth + 1)
        return
    if op == _OP_LOGICAL_OR and len(ops) >= 4 and not truth:
        _collect_bool_facts(mod, fn, ops[2], False, out_nonzero, out_zero, visited, depth + 1)
        _collect_bool_facts(mod, fn, ops[3], False, out_nonzero, out_zero, visited, depth + 1)
        return

    # DXC short-circuit OpPhi: e.g. %phi = OpPhi %bool %false %A %cB %B -> phi==True implies cB==True & edge A->B taken
    if op == _OP_PHI and len(ops) >= 4:
        pairs = [(ops[i], ops[i + 1]) for i in range(2, len(ops) - 1, 2)]
        non_matching = []
        for val_id, pred_lbl in pairs:
            c = mod.constants.get(val_id)
            if isinstance(c, bool) and c != truth:
                continue
            non_matching.append((val_id, pred_lbl))
        if len(non_matching) == 1:
            v_id, pred_lbl = non_matching[0]
            _collect_bool_facts(mod, fn, v_id, truth, out_nonzero, out_zero, visited, depth + 1)
            # Also inherit any branch condition that led exclusively into pred_lbl
            pbb = fn.blocks.get(pred_lbl)
            if pbb is not None and len(pbb.preds) == 1:
                gp = fn.blocks.get(pbb.preds[0])
                if gp and gp.terminator and gp.terminator.opcode == _OP_BRANCH_CONDITIONAL:
                    gcond, gt, gf = gp.terminator.operands[0], gp.terminator.operands[1], gp.terminator.operands[2]
                    if gt == pred_lbl and gf != pred_lbl:
                        _collect_bool_facts(mod, fn, gcond, True, out_nonzero, out_zero, visited, depth + 1)
                    elif gf == pred_lbl and gt != pred_lbl:
                        _collect_bool_facts(mod, fn, gcond, False, out_nonzero, out_zero, visited, depth + 1)
        return

    if len(ops) < 4:
        return
    lhs, rhs = ops[2], ops[3]

    if op == _OP_INOT_EQUAL:
        target = rhs if _is_zero_const(mod, lhs) else (lhs if _is_zero_const(mod, rhs) else None)
        if target is not None:
            if truth:
                out_nonzero.setdefault(target, "branch_neq_zero")
            else:
                out_zero.setdefault(target, "inverted_guard")
    elif op == _OP_IEQUAL:
        target = rhs if _is_zero_const(mod, lhs) else (lhs if _is_zero_const(mod, rhs) else None)
        if target is not None:
            if truth:
                out_zero.setdefault(target, "inverted_guard")
            else:
                out_nonzero.setdefault(target, "branch_eq_zero_else")
    elif op == _OP_UGREATER_THAN:
        # lhs > 0 (unsigned) => lhs != 0; 0 > rhs is impossible
        if _is_zero_const(mod, rhs):
            if truth:
                out_nonzero.setdefault(lhs, "branch_ugt_zero")
            else:
                out_zero.setdefault(lhs, "inverted_guard")
    elif op == _OP_ULESS_THAN:
        # 0 < rhs (unsigned) => rhs != 0
        if _is_zero_const(mod, lhs):
            if truth:
                out_nonzero.setdefault(rhs, "branch_ult_zero")
            else:
                out_zero.setdefault(rhs, "inverted_guard")


def _compute_guard_facts(
    mod: _SpirvModule,
    fn: _Function,
    rpo: List[int],
    idx_of: Dict[int, int],
    dom_masks: List[int],
) -> Dict[int, Tuple[Dict[int, Tuple[str, int]], Dict[int, Tuple[str, int]]]]:
    """For each block B, compute dominating (nonzero_map, zero_map): ssa_id -> (guard_kind, guard_block)."""
    # Find edge-dominated branch targets: target T exclusively entered via B->T (except backedges)
    target_facts: Dict[int, Tuple[Dict[int, str], Dict[int, str], int]] = {}  # rpo_idx -> (nz, zr, guard_blk)
    fact_mask_all = 0
    for b_idx, b_id in enumerate(rpo):
        bb = fn.blocks[b_id]
        term = bb.terminator
        if term is None or term.opcode != _OP_BRANCH_CONDITIONAL or len(term.operands) < 3:
            continue
        cond_id, t_lbl, f_lbl = term.operands[0], term.operands[1], term.operands[2]
        if t_lbl == f_lbl:
            continue

        for target_lbl, truth in ((t_lbl, True), (f_lbl, False)):
            t_idx = idx_of.get(target_lbl)
            if t_idx is None:
                continue
            rpreds = [idx_of[p] for p in fn.blocks[target_lbl].preds if p in idx_of]
            if not rpreds:
                continue
            t_bit = 1 << t_idx
            if all(p == b_idx or bool(dom_masks[p] & t_bit) for p in rpreds):
                nz: Dict[int, str] = {}
                zr: Dict[int, str] = {}
                _collect_bool_facts(mod, fn, cond_id, truth, nz, zr, set())
                if nz or zr:
                    target_facts[t_idx] = (nz, zr, b_id)
                    fact_mask_all |= t_bit

    block_facts: Dict[int, Tuple[Dict[int, Tuple[str, int]], Dict[int, Tuple[str, int]]]] = {}
    if not target_facts:
        return block_facts
    for b_idx, b_id in enumerate(rpo):
        relevant = dom_masks[b_idx] & fact_mask_all
        if not relevant:
            continue
        nz_all: Dict[int, Tuple[str, int]] = {}
        zr_all: Dict[int, Tuple[str, int]] = {}
        m = relevant
        while m:
            lsb = m & -m
            d_idx = lsb.bit_length() - 1
            m ^= lsb
            nz, zr, guard_blk = target_facts[d_idx]
            for vid, kind in nz.items():
                nz_all.setdefault(vid, (kind, guard_blk))
            for vid, kind in zr.items():
                zr_all.setdefault(vid, (kind, guard_blk))
        block_facts[b_id] = (nz_all, zr_all)
    return block_facts


def _is_psb_pointer_type(mod: _SpirvModule, tid: int) -> bool:
    t = mod.types.get(tid)
    return bool(t and t["kind"] == "pointer" and t["storage_class"] == _SC_PHYSICAL_STORAGE_BUFFER)


def _build_single_store_map(fn: _Function) -> Dict[int, int]:
    """Map single-store Function OpVariable IDs to their stored SSA value ID."""
    stores: Dict[int, List[int]] = {}
    tainted: Set[int] = set()
    for bb in fn.blocks.values():
        for inst in bb.insts:
            if inst.opcode == _OP_STORE and len(inst.operands) >= 2:
                ptr_id, val_id = inst.operands[0], inst.operands[1]
                pdef = fn.defs.get(ptr_id)
                if pdef is not None and pdef.opcode == _OP_VARIABLE and len(pdef.operands) >= 3 and pdef.operands[2] == _SC_FUNCTION:
                    stores.setdefault(ptr_id, []).append(val_id)
                elif pdef is not None and pdef.opcode in (_OP_ACCESS_CHAIN, _OP_IN_BOUNDS_ACCESS_CHAIN) and len(pdef.operands) >= 3:
                    tainted.add(pdef.operands[2])
    out: Dict[int, int] = {}
    for var_id, vals in stores.items():
        if var_id not in tainted and len(vals) == 1:
            out[var_id] = vals[0]
    return out


def _resolve_struct_member(
    mod: _SpirvModule,
    struct_tid: int,
    member_idx: int,
    layout_idx: Dict[str, Dict[str, Any]],
) -> Tuple[str, str, int, Optional[int]]:
    """Return (struct_name, member_name, byte_offset, member_type_id)."""
    sname = _normalize_struct_name(_type_name(mod, struct_tid))
    members = _struct_members_info(mod, struct_tid, layout_idx)
    if 0 <= member_idx < len(members):
        m = members[member_idx]
        return sname, m["name"], m["offset"], m["type_id"]
    return sname, f"member_{member_idx}", 0, None


def _trace_value_origin(
    mod: _SpirvModule,
    fn: _Function,
    val_id: int,
    single_stores: Dict[int, int],
    layout_idx: Dict[str, Dict[str, Any]],
    *,
    depth: int = 0,
    visited: Optional[Set[int]] = None,
    memo: Optional[Dict[str, Dict[int, Any]]] = None,
) -> Dict[str, Any]:
    """Trace an SSA integer/aggregate value back to its PushConstant / BDA struct-member origin."""
    if memo is not None and val_id in memo["val"]:
        return memo["val"][val_id]
    if visited is None:
        visited = set()
    if depth > 24 or val_id in visited:
        return {"kind": "unknown", "label": f"%{val_id}", "base_ids": [val_id]}
    visited.add(val_id)

    def _finish(res: Dict[str, Any]) -> Dict[str, Any]:
        visited.discard(val_id)
        if memo is not None:
            memo["val"][val_id] = res
        return res

    if val_id in mod.constants:
        return _finish({"kind": "constant", "value": mod.constants[val_id], "label": str(mod.constants[val_id]), "base_ids": []})

    inst = fn.defs.get(val_id)
    if inst is None:
        nm = mod.names.get(val_id, f"%{val_id}")
        return _finish({"kind": "param_or_external", "label": nm, "base_ids": [val_id]})

    op = inst.opcode
    ops = inst.operands

    # Pass-throughs
    if op in (_OP_COPY_OBJECT, _OP_COPY_LOGICAL, _OP_UCONVERT, _OP_SCONVERT, _OP_BITCAST, _OP_CONVERT_PTR_TO_U) and len(ops) >= 3:
        inner = _trace_value_origin(mod, fn, ops[2], single_stores, layout_idx, depth=depth + 1, visited=visited, memo=memo)
        out = dict(inner)
        out["base_ids"] = list(dict.fromkeys([val_id] + list(inner.get("base_ids", []))))
        return _finish(out)

    # OpCompositeExtract %type %id %composite idx0 [idx1...]
    if op == _OP_COMPOSITE_EXTRACT and len(ops) >= 4:
        comp_id = ops[2]
        indices = list(ops[3:])
        comp_def = fn.defs.get(comp_id)
        comp_tid = comp_def.operands[0] if comp_def is not None and comp_def.operands else None
        cur_tid = comp_tid
        struct_name = None
        member_name = None
        member_off = 0
        for idx in indices:
            if cur_tid is not None and mod.types.get(cur_tid, {}).get("kind") == "struct":
                sname, mname, moff, next_tid = _resolve_struct_member(mod, cur_tid, idx, layout_idx)
                struct_name = sname
                member_name = mname
                member_off = moff
                cur_tid = next_tid
            else:
                member_name = f"[{idx}]"
                cur_tid = None
        parent = _trace_value_origin(mod, fn, comp_id, single_stores, layout_idx, depth=depth + 1, visited=visited, memo=memo)
        label = f"{struct_name}.{member_name}" if struct_name and member_name else f"{parent.get('label')}.{member_name}"
        return _finish(
            {
                "kind": "bda_field" if parent.get("kind") in ("bda_load", "bda_field", "push_constant") else "composite_field",
                "label": label,
                "struct": struct_name,
                "member": member_name,
                "offset": member_off,
                "parent": parent.get("label"),
                "base_ids": [val_id],
                "ancestor_base_ids": list(parent.get("base_ids", [])),
            }
        )

    # OpLoad %type %id %ptr ...
    if op == _OP_LOAD and len(ops) >= 3:
        ptr_id = ops[2]
        p_info = _trace_pointer(mod, fn, ptr_id, single_stores, layout_idx, depth=depth + 1, visited=visited, memo=memo)
        if p_info["storage_class"] == _SC_PUSH_CONSTANT:
            return _finish(
                {
                    "kind": "push_constant",
                    "label": p_info["label"],
                    "struct": p_info.get("struct"),
                    "member": p_info.get("member"),
                    "offset": p_info.get("member_offset", 0),
                    "base_ids": [val_id],
                }
            )
        if p_info["storage_class"] == _SC_FUNCTION and p_info.get("forwarded_value") is not None:
            fval = p_info["forwarded_value"]
            chain = p_info.get("member_chain") or []
            if chain:
                last_struct, last_member, last_off = chain[-1]
                parent = _trace_value_origin(mod, fn, fval, single_stores, layout_idx, depth=depth + 1, visited=visited, memo=memo)
                return _finish(
                    {
                        "kind": parent.get("kind", "bda_load"),
                        "label": f"{last_struct}.{last_member}",
                        "struct": last_struct,
                        "member": last_member,
                        "offset": last_off,
                        "parent": parent.get("label"),
                        "base_ids": [val_id],
                        "ancestor_base_ids": list(parent.get("base_ids", [])),
                    }
                )
            return _finish(_trace_value_origin(mod, fn, fval, single_stores, layout_idx, depth=depth + 1, visited=visited, memo=memo))
        if p_info["storage_class"] == _SC_PHYSICAL_STORAGE_BUFFER:
            if p_info.get("member"):
                return _finish(
                    {
                        "kind": "bda_field",
                        "label": f"{p_info.get('struct')}.{p_info.get('member')}",
                        "struct": p_info.get("struct"),
                        "member": p_info.get("member"),
                        "offset": p_info.get("member_offset", 0),
                        "parent": p_info.get("origin_label"),
                        "base_ids": [val_id],
                        "ancestor_base_ids": list(p_info.get("base_ids", [])),
                    }
                )
            return _finish(
                {
                    "kind": "bda_load",
                    "label": p_info.get("struct") or p_info.get("origin_label") or f"%{val_id}",
                    "struct": p_info.get("struct"),
                    "member": None,
                    "offset": p_info.get("member_offset", 0),
                    "parent": p_info.get("origin_label"),
                    "base_ids": [val_id],
                    "ancestor_base_ids": list(p_info.get("base_ids", [])),
                }
            )
        return _finish({"kind": "memory_load", "label": p_info.get("label", f"%{val_id}"), "base_ids": [val_id]})

    # OpSelect %type %id %cond %obj1 %obj2
    if op == _OP_SELECT and len(ops) >= 5:
        cond_id, t_id, f_id = ops[2], ops[3], ops[4]
        t_orig = _trace_value_origin(mod, fn, t_id, single_stores, layout_idx, depth=depth + 1, visited=visited, memo=memo)
        f_orig = _trace_value_origin(mod, fn, f_id, single_stores, layout_idx, depth=depth + 1, visited=visited, memo=memo)
        nz_t: Dict[int, str] = {}
        zr_t: Dict[int, str] = {}
        _collect_bool_facts(mod, fn, cond_id, True, nz_t, zr_t, set())
        nz_f: Dict[int, str] = {}
        zr_f: Dict[int, str] = {}
        _collect_bool_facts(mod, fn, cond_id, False, nz_f, zr_f, set())
        select_guarded = False
        if any(b in nz_t for b in t_orig.get("base_ids", [])) and f_orig.get("kind") != "constant":
            select_guarded = True
        elif any(b in nz_f for b in f_orig.get("base_ids", [])) and t_orig.get("kind") != "constant":
            select_guarded = True
        elif any(b in nz_t for b in t_orig.get("base_ids", [])) and isinstance(f_orig.get("value"), int) and f_orig["value"] != 0:
            select_guarded = True
        elif any(b in nz_f for b in f_orig.get("base_ids", [])) and isinstance(t_orig.get("value"), int) and t_orig["value"] != 0:
            select_guarded = True
        chosen = t_orig if t_orig.get("kind") != "constant" else f_orig
        out = dict(chosen)
        out["select_guarded"] = select_guarded
        out["base_ids"] = list(dict.fromkeys([val_id] + list(chosen.get("base_ids", []))))
        return _finish(out)

    # OpPhi
    if op == _OP_PHI and len(ops) >= 4:
        incoming_ids = [ops[i] for i in range(2, len(ops) - 1, 2)]
        sub = []
        for vid in incoming_ids[:8]:
            if vid in visited:
                continue
            sub.append(_trace_value_origin(mod, fn, vid, single_stores, layout_idx, depth=depth + 1, visited=visited, memo=memo))
        non_const = [s for s in sub if s.get("kind") not in ("constant", "unknown")]
        chosen = non_const[0] if non_const else (sub[0] if sub else {"kind": "unknown", "label": f"%{val_id}", "base_ids": []})
        out = dict(chosen)
        out["via_phi"] = True
        out["base_ids"] = list(dict.fromkeys([val_id] + list(chosen.get("base_ids", []))))
        return _finish(out)

    return _finish({"kind": "computed", "label": f"%{val_id}", "base_ids": [val_id]})


def _extract_stride_from_term(
    mod: _SpirvModule,
    fn: _Function,
    term_id: int,
    depth: int = 0,
    memo: Optional[Dict[str, Dict[int, Any]]] = None,
) -> Optional[int]:
    """Detect constant stride in index expression: `idx * K` or `idx << S`."""
    if memo is not None and term_id in memo["stride"]:
        return memo["stride"][term_id]
    if depth > 8:
        return None
    inst = fn.defs.get(term_id)
    if inst is None:
        return None
    op, ops = inst.opcode, inst.operands
    res: Optional[int] = None
    if op in (_OP_UCONVERT, _OP_SCONVERT, _OP_COPY_OBJECT, _OP_BITCAST) and len(ops) >= 3:
        res = _extract_stride_from_term(mod, fn, ops[2], depth + 1, memo=memo)
    elif op == _OP_IMUL and len(ops) >= 4:
        c1 = mod.constants.get(ops[2])
        c2 = mod.constants.get(ops[3])
        if isinstance(c1, int) and c1 > 1:
            res = c1
        elif isinstance(c2, int) and c2 > 1:
            res = c2
    elif op == _OP_SHIFT_LEFT_LOGICAL and len(ops) >= 4:
        sh = mod.constants.get(ops[3])
        if isinstance(sh, int) and 0 < sh < 30:
            res = 1 << sh
    elif op == _OP_IADD and len(ops) >= 4:
        s1 = _extract_stride_from_term(mod, fn, ops[2], depth + 1, memo=memo)
        s2 = _extract_stride_from_term(mod, fn, ops[3], depth + 1, memo=memo)
        res = s1 or s2
    if memo is not None:
        memo["stride"][term_id] = res
    return res


def _decompose_address_expr(
    mod: _SpirvModule,
    fn: _Function,
    addr_id: int,
    single_stores: Dict[int, int],
    layout_idx: Dict[str, Dict[str, Any]],
    *,
    memo: Optional[Dict[str, Dict[int, Any]]] = None,
) -> Dict[str, Any]:
    """Flatten an OpIAdd chain of 64-bit address arithmetic into base pointer, stride, and const offset."""
    if memo is not None and addr_id in memo["addr"]:
        return memo["addr"][addr_id]

    terms: List[int] = []
    seen: Set[int] = set()

    def _flatten(vid: int, depth: int = 0) -> None:
        if depth > 16 or vid in seen:
            return
        seen.add(vid)
        inst = fn.defs.get(vid)
        if inst is not None and inst.opcode == _OP_IADD and len(inst.operands) >= 4:
            _flatten(inst.operands[2], depth + 1)
            _flatten(inst.operands[3], depth + 1)
        elif inst is not None and inst.opcode in (_OP_COPY_OBJECT, _OP_BITCAST) and len(inst.operands) >= 3:
            _flatten(inst.operands[2], depth + 1)
        else:
            terms.append(vid)

    _flatten(addr_id)

    const_offset = 0
    strides: List[int] = []
    candidates: List[Tuple[int, int, Dict[str, Any]]] = []

    for tid in terms:
        c = mod.constants.get(tid)
        if isinstance(c, int) and not isinstance(c, bool):
            const_offset += c
            continue
        st = _extract_stride_from_term(mod, fn, tid, memo=memo)
        if st is not None:
            strides.append(st)
            continue
        tdef = fn.defs.get(tid)
        is_widened_idx = tdef is not None and tdef.opcode in (_OP_UCONVERT, _OP_SCONVERT)
        orig = _trace_value_origin(mod, fn, tid, single_stores, layout_idx, memo=memo)
        kind = orig.get("kind", "unknown")
        prio = {
            "push_constant": 0,
            "bda_field": 1,
            "bda_load": 2,
            "composite_field": 3,
            "param_or_external": 4,
            "memory_load": 5,
            "computed": 6,
            "unknown": 7,
        }.get(kind, 8)
        if is_widened_idx:
            prio += 10
        candidates.append((prio, tid, orig))

    candidates.sort(key=lambda x: x[0])
    if candidates:
        _, base_term_id, base_orig = candidates[0]
    else:
        base_term_id = addr_id
        base_orig = _trace_value_origin(mod, fn, addr_id, single_stores, layout_idx, memo=memo)

    res = {
        "base_term_id": base_term_id,
        "origin": base_orig,
        "stride": max(strides) if strides else None,
        "const_offset": const_offset,
    }
    if memo is not None:
        memo["addr"][addr_id] = res
    return res


def _trace_pointer(
    mod: _SpirvModule,
    fn: _Function,
    ptr_id: int,
    single_stores: Dict[int, int],
    layout_idx: Dict[str, Dict[str, Any]],
    *,
    depth: int = 0,
    visited: Optional[Set[int]] = None,
    memo: Optional[Dict[str, Dict[int, Any]]] = None,
) -> Dict[str, Any]:
    """Trace a pointer through AccessChain / PtrAccessChain / Bitcast / ConvertUToPtr."""
    if memo is not None and ptr_id in memo["ptr"]:
        return memo["ptr"][ptr_id]
    if visited is None:
        visited = set()
    if depth > 24 or ptr_id in visited:
        return {"storage_class": -1, "label": f"%{ptr_id}"}
    visited.add(ptr_id)

    def _finish(res: Dict[str, Any]) -> Dict[str, Any]:
        visited.discard(ptr_id)
        if memo is not None:
            memo["ptr"][ptr_id] = res
        return res

    if ptr_id in mod.global_vars:
        ptr_tid, sc = mod.global_vars[ptr_id]
        pt = mod.types.get(ptr_tid, {})
        pointee_id = pt.get("pointee")
        sname = _normalize_struct_name(_type_name(mod, pointee_id)) if pointee_id else mod.names.get(ptr_id, f"%{ptr_id}")
        return _finish(
            {
                "storage_class": sc,
                "pointee_id": pointee_id,
                "struct": sname,
                "label": sname,
                "member": None,
                "member_offset": 0,
                "member_chain": [],
            }
        )

    inst = fn.defs.get(ptr_id)
    if inst is None:
        return _finish({"storage_class": -1, "label": mod.names.get(ptr_id, f"%{ptr_id}")})

    op, ops = inst.opcode, inst.operands

    if op == _OP_VARIABLE and len(ops) >= 3:
        ptr_tid, sc = ops[0], ops[2]
        pointee_id = mod.types.get(ptr_tid, {}).get("pointee")
        return _finish(
            {
                "storage_class": sc,
                "pointee_id": pointee_id,
                "struct": _normalize_struct_name(_type_name(mod, pointee_id)) if pointee_id else None,
                "label": mod.names.get(ptr_id, f"%{ptr_id}"),
                "forwarded_value": single_stores.get(ptr_id),
                "member_chain": [],
            }
        )

    if op in (_OP_ACCESS_CHAIN, _OP_IN_BOUNDS_ACCESS_CHAIN, _OP_PTR_ACCESS_CHAIN, _OP_IN_BOUNDS_PTR_ACCESS_CHAIN) and len(ops) >= 3:
        base_ptr = ops[2]
        idx_start = 4 if op in (_OP_PTR_ACCESS_CHAIN, _OP_IN_BOUNDS_PTR_ACCESS_CHAIN) else 3
        elem_idx_id = ops[3] if op in (_OP_PTR_ACCESS_CHAIN, _OP_IN_BOUNDS_PTR_ACCESS_CHAIN) and len(ops) >= 4 else None
        indices = list(ops[idx_start:])

        base_info = dict(_trace_pointer(mod, fn, base_ptr, single_stores, layout_idx, depth=depth + 1, visited=visited, memo=memo))
        cur_tid = base_info.get("pointee_id")
        total_off = int(base_info.get("member_offset", 0))
        chain = list(base_info.get("member_chain") or [])
        extra_stride = base_info.get("stride")

        if elem_idx_id is not None and cur_tid is not None:
            esz, _ = _type_size_and_align(mod, cur_tid)
            if esz and not extra_stride:
                c = mod.constants.get(elem_idx_id)
                if isinstance(c, int):
                    total_off += c * esz
                else:
                    extra_stride = esz

        last_struct = base_info.get("struct")
        last_member = base_info.get("member")
        for idx_id in indices:
            idx_val = mod.constants.get(idx_id)
            t = mod.types.get(cur_tid) if cur_tid is not None else None
            if t and t["kind"] == "struct" and isinstance(idx_val, int):
                sname, mname, moff, next_tid = _resolve_struct_member(mod, cur_tid, idx_val, layout_idx)
                last_struct = sname
                last_member = mname
                total_off += moff
                chain.append((sname, mname, moff))
                cur_tid = next_tid
            elif t and t["kind"] in ("array", "runtime_array"):
                decs = mod.decorations.get(cur_tid, {})
                esz, _ = _type_size_and_align(mod, t["elem"])
                astride = decs[6][0] if 6 in decs and decs[6] else esz
                if isinstance(idx_val, int) and astride:
                    total_off += idx_val * astride
                elif astride and not extra_stride:
                    extra_stride = astride
                cur_tid = t["elem"]
            elif t and t["kind"] == "vector":
                esz, _ = _type_size_and_align(mod, t["elem"])
                if isinstance(idx_val, int) and esz:
                    total_off += idx_val * esz
                cur_tid = t["elem"]
            else:
                cur_tid = None

        base_info["pointee_id"] = cur_tid
        base_info["struct"] = last_struct
        base_info["member"] = last_member
        base_info["member_offset"] = total_off
        base_info["member_chain"] = chain
        if extra_stride is not None:
            base_info["stride"] = extra_stride
        if last_struct and last_member:
            base_info["label"] = f"{last_struct}.{last_member}"
        return _finish(base_info)

    if op in (_OP_CONVERT_U_TO_PTR, _OP_BITCAST, _OP_COPY_OBJECT) and len(ops) >= 3:
        res_tid = ops[0]
        src_id = ops[2]
        if _is_psb_pointer_type(mod, res_tid):
            pointee_id = mod.types[res_tid]["pointee"]
            src_def = fn.defs.get(src_id)
            if src_def is not None and src_def.operands and _is_psb_pointer_type(mod, src_def.operands[0]):
                inner = dict(_trace_pointer(mod, fn, src_id, single_stores, layout_idx, depth=depth + 1, visited=visited, memo=memo))
                inner["pointee_id"] = pointee_id
                inner["outer_type"] = _normalize_struct_name(_type_name(mod, pointee_id))
                return _finish(inner)

            dec = _decompose_address_expr(mod, fn, src_id, single_stores, layout_idx, memo=memo)
            orig = dec["origin"]
            pointee_sz, _ = _type_size_and_align(mod, pointee_id)
            return _finish(
                {
                    "storage_class": _SC_PHYSICAL_STORAGE_BUFFER,
                    "pointee_id": pointee_id,
                    "outer_type": _normalize_struct_name(_type_name(mod, pointee_id)),
                    "struct": _normalize_struct_name(_type_name(mod, pointee_id)),
                    "member": None,
                    "member_offset": 0,
                    "const_offset": dec["const_offset"],
                    "stride": dec["stride"],
                    "pointee_size": pointee_sz,
                    "origin": orig,
                    "origin_label": orig.get("label"),
                    "base_term_id": dec["base_term_id"],
                    "base_ids": list(dict.fromkeys([dec["base_term_id"], src_id] + list(orig.get("base_ids", [])))),
                    "select_guarded": bool(orig.get("select_guarded")),
                    "addr_ssa": src_id,
                    "label": orig.get("label") or f"%{src_id}",
                }
            )

    return _finish({"storage_class": -1, "label": f"%{ptr_id}"})


def audit_bda(spv_path: str, *, layout_json: Optional[Any] = None) -> Dict[str, Any]:
    """Statically audit all PhysicalStorageBuffer (BDA) loads, stores, and atomics in a SPIR-V module."""
    mod = _parse_module(spv_path)
    layout_idx = _load_layout_index(layout_json)

    accesses: List[Dict[str, Any]] = []
    access_counter = 0

    for fn in mod.functions:
        rpo, idx_of, dom_masks = _compute_dominators(fn)
        if not rpo:
            continue
        guard_facts = _compute_guard_facts(mod, fn, rpo, idx_of, dom_masks)
        single_stores = _build_single_store_map(fn)
        memo: Dict[str, Dict[int, Any]] = {"val": {}, "ptr": {}, "addr": {}, "stride": {}}

        for b_id in rpo:
            bb = fn.blocks[b_id]
            nz_facts, zr_facts = guard_facts.get(b_id, ({}, {}))

            for inst in bb.insts:
                op = inst.opcode
                ops = inst.operands

                if op == _OP_LOAD and len(ops) >= 3:
                    op_name = "load"
                    ptr_id = ops[2]
                    access_tid = ops[0]
                elif op == _OP_STORE and len(ops) >= 2:
                    op_name = "store"
                    ptr_id = ops[0]
                    obj_def = fn.defs.get(ops[1])
                    access_tid = obj_def.operands[0] if (obj_def is not None and obj_def.operands) else mod.constant_types.get(ops[1])
                elif op in _ATOMIC_OP_NAMES:
                    op_name = _ATOMIC_OP_NAMES[op]
                    if op == _OP_ATOMIC_STORE and len(ops) >= 4:
                        ptr_id = ops[0]
                        obj_def = fn.defs.get(ops[3])
                        access_tid = obj_def.operands[0] if (obj_def is not None and obj_def.operands) else mod.constant_types.get(ops[3])
                    elif len(ops) >= 3:
                        ptr_id = ops[2]
                        access_tid = ops[0]
                    else:
                        continue
                else:
                    continue

                ptr_def = fn.defs.get(ptr_id)
                ptr_tid = ptr_def.operands[0] if (ptr_def is not None and ptr_def.operands) else None
                if ptr_tid is None or not _is_psb_pointer_type(mod, ptr_tid):
                    continue

                p_info = _trace_pointer(mod, fn, ptr_id, single_stores, layout_idx, memo=memo)
                if p_info.get("storage_class") != _SC_PHYSICAL_STORAGE_BUFFER:
                    continue

                access_counter += 1
                acc_size, _ = _type_size_and_align(mod, access_tid) if access_tid is not None else (None, 4)
                orig = p_info.get("origin") or {}
                base_ids = p_info.get("base_ids") or []

                guarded = False
                guard_kind = "unguarded"
                guard_block = None

                for bid in base_ids:
                    if bid in nz_facts:
                        guarded = True
                        guard_kind, guard_block = nz_facts[bid]
                        break
                if not guarded and p_info.get("select_guarded"):
                    guarded = True
                    guard_kind = "op_select"
                if not guarded:
                    for bid in base_ids:
                        if bid in zr_facts:
                            guard_kind, guard_block = zr_facts[bid]
                            break

                stride = p_info.get("stride")
                const_off = int(p_info.get("const_offset", 0)) + int(p_info.get("member_offset", 0))
                line_rec = (
                    {"file": inst.line_info[0], "line": inst.line_info[1], "column": inst.line_info[2]}
                    if inst.line_info
                    else None
                )

                accesses.append(
                    {
                        "id": access_counter,
                        "function": fn.name,
                        "block": b_id,
                        "op": op_name,
                        "access_size": acc_size,
                        "pointee_type": p_info.get("outer_type") or p_info.get("struct"),
                        "pointee_member": p_info.get("member"),
                        "origin": orig.get("label") or p_info.get("origin_label"),
                        "origin_kind": orig.get("kind", "unknown"),
                        "origin_struct": orig.get("struct"),
                        "origin_member": orig.get("member"),
                        "origin_offset": orig.get("offset"),
                        "origin_parent": orig.get("parent"),
                        "base_ssa": p_info.get("base_term_id"),
                        "stride": stride,
                        "const_offset": const_off,
                        "guarded": guarded,
                        "guard_kind": guard_kind,
                        "guard_block": guard_block,
                        "line": line_rec,
                    }
                )

    by_origin: Dict[str, Dict[str, Any]] = {}
    for a in accesses:
        key = a["origin"] or "<unknown>"
        rec = by_origin.setdefault(
            key,
            {
                "origin": key,
                "origin_kind": a["origin_kind"],
                "origin_struct": a["origin_struct"],
                "origin_member": a["origin_member"],
                "origin_offset": a["origin_offset"],
                "pointee_types": set(),
                "ops": set(),
                "strides": set(),
                "access_count": 0,
                "guarded": 0,
                "unguarded": 0,
                "inverted": 0,
            },
        )
        rec["access_count"] += 1
        rec["ops"].add(a["op"])
        if a["pointee_type"]:
            rec["pointee_types"].add(a["pointee_type"])
        if a["stride"]:
            rec["strides"].add(a["stride"])
        if a["guarded"]:
            rec["guarded"] += 1
        else:
            rec["unguarded"] += 1
            if a["guard_kind"] == "inverted_guard":
                rec["inverted"] += 1

    summary_list = []
    for rec in sorted(by_origin.values(), key=lambda r: (-r["unguarded"], -r["access_count"], r["origin"])):
        summary_list.append(
            {
                "origin": rec["origin"],
                "origin_kind": rec["origin_kind"],
                "origin_struct": rec["origin_struct"],
                "origin_member": rec["origin_member"],
                "origin_offset": rec["origin_offset"],
                "pointee_types": sorted(rec["pointee_types"]),
                "ops": sorted(rec["ops"]),
                "strides": sorted(rec["strides"]),
                "access_count": rec["access_count"],
                "guarded": rec["guarded"],
                "unguarded": rec["unguarded"],
                "inverted": rec["inverted"],
            }
        )

    guarded_n = sum(1 for a in accesses if a["guarded"])
    unguarded_n = len(accesses) - guarded_n
    inverted_n = sum(1 for a in accesses if a["guard_kind"] == "inverted_guard")

    return {
        "path": mod.path,
        "entry_points": [ep["name"] for ep in mod.entry_points],
        "total_bda_accesses": len(accesses),
        "guarded_count": guarded_n,
        "unguarded_count": unguarded_n,
        "inverted_guard_count": inverted_n,
        "summary_by_origin": summary_list,
        "accesses": accesses,
    }


def audit_bda_dir(
    directory: str,
    *,
    layout_json: Optional[Any] = None,
    pattern: str = "*.spv",
) -> Dict[str, Any]:
    """Recursively audit all matching `.spv` shaders under `directory`."""
    root = os.path.abspath(directory)
    if not os.path.isdir(root):
        raise NotADirectoryError(directory)
    layout_data = None
    if isinstance(layout_json, str):
        with open(layout_json, "r", encoding="utf-8") as f:
            layout_data = json.load(f)
    elif isinstance(layout_json, dict):
        layout_data = layout_json

    spv_files: List[str] = []
    for dirpath, _dirnames, filenames in os.walk(root):
        for fn in sorted(filenames):
            if fnmatch.fnmatch(fn, pattern):
                spv_files.append(os.path.join(dirpath, fn))
    spv_files.sort()

    shaders: List[Dict[str, Any]] = []
    total_acc = 0
    total_guarded = 0
    total_unguarded = 0
    total_inverted = 0
    errors: List[Dict[str, str]] = []

    for spv in spv_files:
        try:
            res = audit_bda(spv, layout_json=layout_data)
            total_acc += res["total_bda_accesses"]
            total_guarded += res["guarded_count"]
            total_unguarded += res["unguarded_count"]
            total_inverted += res["inverted_guard_count"]
            shaders.append(
                {
                    "path": os.path.relpath(spv, root),
                    "abs_path": spv,
                    "total_bda_accesses": res["total_bda_accesses"],
                    "guarded_count": res["guarded_count"],
                    "unguarded_count": res["unguarded_count"],
                    "inverted_guard_count": res["inverted_guard_count"],
                    "summary_by_origin": res["summary_by_origin"],
                }
            )
        except Exception as exc:
            errors.append({"path": os.path.relpath(spv, root), "error": str(exc)})

    shaders.sort(key=lambda s: (-s["unguarded_count"], s["path"]))
    return {
        "directory": root,
        "shader_count": len(spv_files),
        "total_bda_accesses": total_acc,
        "guarded_count": total_guarded,
        "unguarded_count": total_unguarded,
        "inverted_guard_count": total_inverted,
        "shaders": shaders,
        "errors": errors,
    }


# ---------------------------------------------------------------------------
# SPIR-V Validation & Layout Cross-Check
# ---------------------------------------------------------------------------


def check_spirv_layout(
    spv_path: str,
    *,
    layout_json: Optional[Any] = None,
    dwarf_binary: Optional[str] = None,
    timeout: float = 30.0,
) -> Dict[str, Any]:
    """Validate SPIR-V with spirv-val (if present) and cross-check struct offsets against layout.json or DWARF."""
    info = inspect_spirv(spv_path, layout_json=layout_json)

    # 1. Run spirv-val if available
    spirv_val = shutil.which("spirv-val")
    val_available = spirv_val is not None
    val_ok: Optional[bool] = None
    val_output = ""
    if spirv_val:
        try:
            proc = subprocess.run(
                [spirv_val, os.path.abspath(spv_path)],
                capture_output=True,
                text=True,
                timeout=timeout,
                errors="replace",
            )
            val_ok = proc.returncode == 0
            val_output = (proc.stdout + proc.stderr).strip()
        except Exception as exc:
            val_ok = False
            val_output = str(exc)

    # 2. Build reference struct map from layout_json and/or DWARF
    ref_map: Dict[str, Dict[str, Any]] = {}
    if layout_json:
        for k, entry in _load_layout_index(layout_json).items():
            ref_map[k] = {"source": "layout_json", "size": entry.get("size"), "members": entry.get("members", [])}
    if dwarf_binary:
        for ly in symbols.struct_layouts(dwarf_binary):
            if ly["kind"] == "struct":
                ref_map.setdefault(
                    ly["name"],
                    {"source": "dwarf", "size": ly.get("size"), "members": ly.get("members", [])},
                )

    checked: List[Dict[str, Any]] = []
    mismatches: List[Dict[str, Any]] = []

    seen_checked = set()
    candidates: List[Tuple[str, Dict[str, Any]]] = []
    for pc in info["push_constants"]:
        candidates.append((pc["normalized_name"], {"name": pc["struct_type"], "size": pc["size"], "members": pc["members"]}))
    for st in info["structs"]:
        candidates.append((st["normalized_name"], st))

    for norm_name, spv_st in candidates:
        if norm_name in seen_checked or norm_name not in ref_map:
            continue
        seen_checked.add(norm_name)
        ref = ref_map[norm_name]
        ref_members = ref.get("members") or []
        spv_members = spv_st.get("members") or []
        struct_issues: List[Dict[str, Any]] = []

        if ref.get("size") is not None and spv_st.get("size") is not None:
            if int(ref["size"]) != int(spv_st["size"]):
                struct_issues.append(
                    {
                        "struct": norm_name,
                        "issue": "size_mismatch",
                        "spv_value": spv_st["size"],
                        "expected_value": ref["size"],
                        "source": ref["source"],
                    }
                )

        ref_by_name = {m.get("name"): m for m in ref_members if m.get("name")}
        for idx, sm in enumerate(spv_members):
            rm = ref_by_name.get(sm["name"])
            if rm is None and idx < len(ref_members):
                rm = ref_members[idx]
            if rm is None:
                continue
            if rm.get("offset") is not None and int(sm["offset"]) != int(rm["offset"]):
                struct_issues.append(
                    {
                        "struct": norm_name,
                        "member": sm["name"],
                        "issue": "offset_mismatch",
                        "spv_value": sm["offset"],
                        "expected_value": rm["offset"],
                        "source": ref["source"],
                    }
                )
            if rm.get("size") is not None and sm.get("size") is not None and int(sm["size"]) != int(rm["size"]):
                struct_issues.append(
                    {
                        "struct": norm_name,
                        "member": sm["name"],
                        "issue": "member_size_mismatch",
                        "spv_value": sm["size"],
                        "expected_value": rm["size"],
                        "source": ref["source"],
                    }
                )

        mismatches.extend(struct_issues)
        checked.append(
            {
                "struct": norm_name,
                "source": ref["source"],
                "spv_size": spv_st.get("size"),
                "expected_size": ref.get("size"),
                "member_count": len(spv_members),
                "ok": len(struct_issues) == 0,
            }
        )

    ok = (val_ok is not False) and len(mismatches) == 0
    return {
        "path": os.path.abspath(spv_path),
        "ok": ok,
        "spirv_val_available": val_available,
        "spirv_val_ok": val_ok,
        "spirv_val_output": val_output,
        "checked_structs": checked,
        "mismatches": mismatches,
    }


def disasm_spirv(
    spv_path: str,
    *,
    filter_regex: Optional[str] = None,
    context: int = 0,
    max_lines: int = 500,
    timeout: float = 30.0,
) -> Dict[str, Any]:
    """Disassemble a SPIR-V binary using `spirv-dis` with optional regex filtering."""
    path = os.path.abspath(spv_path)
    if not os.path.isfile(path):
        raise FileNotFoundError(spv_path)
    tool = shutil.which("spirv-dis")
    if not tool:
        raise RuntimeError("spirv-dis is not installed")
    proc = subprocess.run([tool, path], capture_output=True, text=True, timeout=timeout, errors="replace")
    if proc.returncode != 0:
        raise RuntimeError(f"spirv-dis failed (rc={proc.returncode}): {proc.stderr.strip()}")
    all_lines = proc.stdout.splitlines()

    if filter_regex:
        pat = re.compile(filter_regex, re.IGNORECASE)
        matched_indices: Set[int] = set()
        for i, line in enumerate(all_lines):
            if pat.search(line):
                for j in range(max(0, i - context), min(len(all_lines), i + context + 1)):
                    matched_indices.add(j)
        selected = [(i + 1, all_lines[i]) for i in sorted(matched_indices)]
    else:
        selected = [(i + 1, l) for i, l in enumerate(all_lines)]

    truncated = max_lines > 0 and len(selected) > max_lines
    if truncated:
        selected = selected[:max_lines]

    return {
        "path": path,
        "total_lines": len(all_lines),
        "matched_lines": len(selected),
        "truncated": truncated,
        "lines": [{"line": ln, "text": txt} for ln, txt in selected],
    }


# ---------------------------------------------------------------------------
# AMDGPU / RADV GPUVM Fault & Hang Triage
# ---------------------------------------------------------------------------

_GFXHUB_CLIENT_IDS = {
    0x0: "CB/DB",
    0x1: "Reserved",
    0x2: "GE1",
    0x3: "GE2",
    0x4: "CPF",
    0x5: "CPC",
    0x6: "CPG",
    0x7: "RLC",
    0x8: "TCP",
    0x9: "SQC (inst)",
    0xA: "SQC (data)",
    0xB: "SQG",
    0xC: "Reserved",
    0xD: "SDMA0",
    0xE: "SDMA1",
    0xF: "GCR",
    0x10: "SDMA2",
    0x11: "SDMA3",
    0x12: "UTCL2",
}

_PERM_FAULT_BITS = [
    (0x1, "page_not_valid"),
    (0x2, "read_fault"),
    (0x4, "write_fault"),
    (0x8, "exec_fault"),
]


def _decode_fault_status(status_val: int) -> Dict[str, Any]:
    more_faults = (status_val >> 0) & 0x1
    walker_error = (status_val >> 1) & 0x7
    perm_faults = (status_val >> 4) & 0xF
    mapping_error = (status_val >> 8) & 0x1
    cid = (status_val >> 9) & 0x1FF
    rw = (status_val >> 18) & 0x1
    vmid = (status_val >> 20) & 0xF
    perm_names = [name for bit, name in _PERM_FAULT_BITS if perm_faults & bit]
    return {
        "raw": f"0x{status_val:08x}",
        "client_id": cid,
        "client_name": _GFXHUB_CLIENT_IDS.get(cid, f"CID_0x{cid:x}"),
        "rw": "write" if rw else "read",
        "rw_bit": rw,
        "more_faults": bool(more_faults),
        "walker_error": walker_error,
        "permission_faults": perm_faults,
        "permission_fault_names": perm_names,
        "mapping_error": bool(mapping_error),
        "vmid": vmid,
    }


def _classify_fault_address(addr: int) -> str:
    if addr == 0:
        return "null"
    if 0 < addr < 64 * 1024 * 1024:
        return "near_null_bda"
    if addr >= 0xFFFF000000000000:
        return "high_canonical_or_sign_extended"
    return "unmapped_va"


def _match_near_null_candidates(
    near_null_addrs: List[int],
    layout_idx: Dict[str, Dict[str, Any]],
    bda_reports: List[Dict[str, Any]],
    fault_rws: Optional[Set[str]] = None,
) -> List[Dict[str, Any]]:
    """Rank struct sizes / BDA strides that plausibly explain near-null page-aligned GPUVM fault addresses."""
    if not near_null_addrs:
        return []
    uniq_addrs = sorted(set(near_null_addrs))
    page_aligned = all((a & 0xFFF) == 0 for a in uniq_addrs)

    def _new_meta(name: str, sz: int, stride: int) -> Dict[str, Any]:
        return {
            "struct": name,
            "size": sz,
            "stride": stride,
            "matching_shaders": set(),
            "unguarded_hits": 0,
            "unguarded_rw_hits": 0,
            "unguarded_ops": set(),
            "origins": set(),
        }

    struct_meta: Dict[str, Dict[str, Any]] = {}
    for name, entry in layout_idx.items():
        sz = entry.get("size")
        if isinstance(sz, int) and sz >= 4:
            struct_meta[name] = _new_meta(name, sz, sz)

    def _access_reaches_faults(stride_val: Optional[int], const_off: int, acc_size: int) -> bool:
        if isinstance(stride_val, int) and stride_val >= 4:
            return True
        lo = max(0, const_off)
        hi = lo + max(1, acc_size) - 1
        for a in uniq_addrs:
            if page_aligned:
                if hi >= a and lo <= a + 0xFFF:
                    return True
            else:
                if lo <= a <= hi:
                    return True
        return False

    def _op_matches_rw(op_name: str) -> bool:
        if not fault_rws:
            return True
        is_read = op_name == "load" or op_name.startswith("atomic_")
        is_write = op_name == "store" or op_name.startswith("atomic_")
        return ("read" in fault_rws and is_read) or ("write" in fault_rws and is_write)

    for rep in bda_reports:
        shader_name = os.path.basename(rep.get("path", ""))
        accesses = rep.get("accesses")
        if accesses is not None:
            for acc in accesses:
                st_val = acc.get("stride")
                const_off = int(acc.get("const_offset") or 0)
                acc_size = int(acc.get("access_size") or 4)
                if not _access_reaches_faults(st_val, const_off, acc_size):
                    continue
                pt = acc.get("pointee_type")
                orig = acc.get("origin") or ""
                op_name = acc.get("op") or ""
                is_unguarded = not bool(acc.get("guarded", False))
                key: Optional[str] = None
                if pt:
                    if pt in struct_meta:
                        key = pt
                    elif isinstance(st_val, int) and st_val >= 4:
                        struct_meta[pt] = _new_meta(pt, st_val, st_val)
                        key = pt
                elif isinstance(st_val, int) and st_val >= 4:
                    key = f"stride_{st_val}B"
                    if key not in struct_meta:
                        struct_meta[key] = _new_meta(key, st_val, st_val)
                if key is not None:
                    rec = struct_meta[key]
                    rec["matching_shaders"].add(shader_name)
                    if orig:
                        rec["origins"].add(orig)
                    if is_unguarded:
                        rec["unguarded_hits"] += 1
                        if op_name:
                            rec["unguarded_ops"].add(op_name)
                        if _op_matches_rw(op_name):
                            rec["unguarded_rw_hits"] += 1
            continue

        # Fallback for synthetic summary-only reports without per-access records.
        for item in rep.get("summary_by_origin", []):
            unguarded = int(item.get("unguarded", 0))
            orig = item.get("origin") or ""
            ptypes = item.get("pointee_types") or []
            strides = [s for s in (item.get("strides") or []) if isinstance(s, int) and s >= 4]
            ops = item.get("ops") or []
            if not strides and uniq_addrs[0] >= 0x1000:
                continue
            for pt in ptypes:
                if pt not in struct_meta and strides:
                    struct_meta[pt] = _new_meta(pt, strides[0], strides[0])
                if pt in struct_meta:
                    struct_meta[pt]["matching_shaders"].add(shader_name)
                    struct_meta[pt]["unguarded_hits"] += unguarded
                    struct_meta[pt]["unguarded_ops"].update(ops)
                    if not ops or any(_op_matches_rw(o) for o in ops):
                        struct_meta[pt]["unguarded_rw_hits"] += unguarded
                    if orig:
                        struct_meta[pt]["origins"].add(orig)
            for st_val in strides:
                if not ptypes:
                    key = f"stride_{st_val}B"
                    rec = struct_meta.setdefault(key, _new_meta(key, st_val, st_val))
                    rec["matching_shaders"].add(shader_name)
                    rec["unguarded_hits"] += unguarded
                    rec["unguarded_ops"].update(ops)
                    if not ops or any(_op_matches_rw(o) for o in ops):
                        rec["unguarded_rw_hits"] += unguarded
                    if orig:
                        rec["origins"].add(orig)

    deltas = [uniq_addrs[i + 1] - uniq_addrs[i] for i in range(len(uniq_addrs) - 1)]

    ranked: List[Tuple[float, Dict[str, Any]]] = []
    for name, meta in struct_meta.items():
        stride = meta["stride"]
        if not stride or stride < 4:
            continue
        exact_div = sum(1 for a in uniq_addrs if a % stride == 0)
        implied = []
        for a in uniq_addrs[:8]:
            if page_aligned:
                lo_i = a // stride
                hi_i = (a + 0xFFF) // stride
                implied.append({"addr": hex(a), "index_range": [lo_i, hi_i], "exact_mod": (a % stride == 0)})
            else:
                implied.append({"addr": hex(a), "index": a // stride, "rem": a % stride})

        score = 0.0
        rw_hits = meta["unguarded_rw_hits"]
        if rw_hits > 0:
            score += 55.0 + min(30.0, rw_hits * 5.0)
        elif meta["unguarded_hits"] > 0:
            # Unguarded indexed access exists, but only in opposite RW direction (e.g. store-only on read fault).
            score += 20.0 + min(15.0, meta["unguarded_hits"] * 3.0)
        if meta["matching_shaders"]:
            score += 15.0 + min(15.0, len(meta["matching_shaders"]) * 3.0)
        if exact_div == len(uniq_addrs):
            score += 20.0
        elif exact_div > 0:
            score += 10.0 * (exact_div / len(uniq_addrs))
        if deltas and all(d % stride == 0 for d in deltas):
            score += 8.0
        if 16 <= stride <= 256:
            score += 5.0
        if stride & (stride - 1) == 0:
            score += 3.0
        if name in layout_idx:
            score += 6.0

        ranked.append(
            (
                score,
                {
                    "struct": meta["struct"],
                    "size": meta["size"],
                    "stride": stride,
                    "score": round(score, 2),
                    "exact_divisible_count": exact_div,
                    "implied_indices": implied,
                    "matching_shaders": sorted(meta["matching_shaders"]),
                    "origins": sorted(meta["origins"]),
                    "unguarded_hits": meta["unguarded_hits"],
                    "unguarded_ops": sorted(meta["unguarded_ops"]),
                },
            )
        )

    ranked.sort(key=lambda x: (-x[0], -x[1]["unguarded_hits"], -x[1]["size"], x[1]["struct"]))
    return [r[1] for r in ranked[:15]]


def triage_gpu_fault(
    *,
    log_text: Optional[str] = None,
    log_file: Optional[str] = None,
    journal: bool = False,
    journal_lines: int = 1000,
    radv_dump: Optional[str] = None,
    pid: Optional[int] = None,
    layout_json: Optional[Any] = None,
    spv_dir: Optional[str] = None,
    spv_files: Optional[Sequence[str]] = None,
) -> Dict[str, Any]:
    """Triage AMDGPU / RADV GPUVM page faults, ring timeouts, device-lost errors, and live GPU hangs."""
    chunks: List[str] = []
    sources: List[str] = []

    if log_text:
        chunks.append(log_text)
        sources.append("log_text")
    if log_file:
        with open(log_file, "r", encoding="utf-8", errors="replace") as f:
            chunks.append(f.read())
        sources.append(f"log_file:{os.path.abspath(log_file)}")
    if journal:
        jc = shutil.which("journalctl")
        if jc:
            proc = subprocess.run(
                [jc, "-k", "--no-pager", "-n", str(journal_lines)],
                capture_output=True,
                text=True,
                timeout=15,
                errors="replace",
            )
            if proc.returncode == 0 and proc.stdout:
                chunks.append(proc.stdout)
                sources.append(f"journalctl:-k -n {journal_lines}")
    if radv_dump:
        if os.path.isdir(radv_dump):
            for fn in sorted(os.listdir(radv_dump)):
                fp = os.path.join(radv_dump, fn)
                if os.path.isfile(fp) and os.path.getsize(fp) <= 4 * 1024 * 1024:
                    with open(fp, "r", encoding="utf-8", errors="replace") as f:
                        chunks.append(f.read())
            sources.append(f"radv_dump_dir:{os.path.abspath(radv_dump)}")
        elif os.path.isfile(radv_dump):
            with open(radv_dump, "r", encoding="utf-8", errors="replace") as f:
                chunks.append(f.read())
            sources.append(f"radv_dump_file:{os.path.abspath(radv_dump)}")
        else:
            chunks.append(radv_dump)
            sources.append("radv_dump_text")

    combined = "\n".join(chunks)
    lines = combined.splitlines()

    re_hub = re.compile(r"\[(gfxhub|mmhub)\]\s+page fault\s+\(([^)]*)\)", re.IGNORECASE)
    re_proc = re.compile(r"Process\s+(\S+)\s+pid\s+(\d+)\s+thread\s+(\S+)\s+pid\s+(\d+)")
    re_page_addr = re.compile(
        r"in page starting at address\s+(0x[0-9a-fA-F]+)(?:\s+from client\s+([^\s]+(?:\s+\([^)]+\))?))?",
        re.IGNORECASE,
    )
    re_status = re.compile(r"GCVM_L2_PROTECTION_FAULT_STATUS\s*:\s*(0x[0-9a-fA-F]+)")
    re_client_line = re.compile(r"Faulty UTCL2 client ID:\s*([A-Za-z0-9_/ ()-]+?)\s*\((0x[0-9a-fA-F]+)\)")
    re_radv_client_line = re.compile(r"\bCLIENT_ID\s*:\s*\(([^)]+)\)\s*(0x[0-9a-fA-F]+|\d+)")
    re_rw_line = re.compile(r"\bRW\s*:\s*(0x[0-9a-fA-F]+|\d+)")
    re_perm_line = re.compile(r"\bPERMISSION_FAULTS\s*:\s*(0x[0-9a-fA-F]+|\d+)")
    re_more_line = re.compile(r"\bMORE_FAULTS\s*:\s*(0x[0-9a-fA-F]+|\d+)")
    re_walker_line = re.compile(r"\bWALKER_ERROR\s*:\s*(0x[0-9a-fA-F]+|\d+)")
    re_mapping_line = re.compile(r"\bMAPPING_ERROR\s*:\s*(0x[0-9a-fA-F]+|\d+)")
    re_radv_vm = re.compile(r"radv:\s*GPUVM fault detected at address\s+(0x[0-9a-fA-F]+)", re.IGNORECASE)
    re_ring_to = re.compile(
        r"ring\s+(\S+)\s+timeout(?:,\s*signaled seq=(\d+),\s*emitted seq=(\d+))?", re.IGNORECASE
    )
    re_dev_lost = re.compile(r"(VK_ERROR_DEVICE_LOST|device lost|status\s+-4\b|result\s*=\s*-4\b)", re.IGNORECASE)
    re_devcoredump = re.compile(r"(/sys/class/drm/[^\s]+/devcoredump/data)")

    faults: List[Dict[str, Any]] = []
    radv_fault_addrs: List[str] = []
    ring_timeouts: List[Dict[str, Any]] = []
    device_lost_events: List[str] = []
    devcoredump_paths: List[Dict[str, Any]] = []
    seen_dc = set()

    cur_fault: Optional[Dict[str, Any]] = None

    def _flush_fault() -> None:
        nonlocal cur_fault
        if cur_fault is not None:
            faults.append(cur_fault)
            cur_fault = None

    for line in lines:
        m_hub = re_hub.search(line)
        if m_hub:
            _flush_fault()
            meta_str = m_hub.group(2)
            cur_fault = {
                "hub": m_hub.group(1).lower(),
                "meta": meta_str.strip(),
                "process": None,
                "pid": None,
                "thread": None,
                "tid": None,
                "address": None,
                "address_int": None,
                "address_class": None,
                "client_raw": None,
                "status": None,
            }
            m_p = re_proc.search(meta_str)
            if m_p:
                cur_fault["process"] = m_p.group(1)
                cur_fault["pid"] = int(m_p.group(2))
                cur_fault["thread"] = m_p.group(3)
                cur_fault["tid"] = int(m_p.group(4))
            continue

        if cur_fault is not None:
            m_p = re_proc.search(line)
            if m_p and cur_fault["process"] is None:
                cur_fault["process"] = m_p.group(1)
                cur_fault["pid"] = int(m_p.group(2))
                cur_fault["thread"] = m_p.group(3)
                cur_fault["tid"] = int(m_p.group(4))
                continue
            m_addr = re_page_addr.search(line)
            if m_addr:
                av = int(m_addr.group(1), 16)
                cur_fault["address"] = hex(av)
                cur_fault["address_int"] = av
                cur_fault["address_class"] = _classify_fault_address(av)
                if m_addr.group(2):
                    cur_fault["client_raw"] = m_addr.group(2).strip()
                continue
            m_st = re_status.search(line)
            if m_st:
                st_val = int(m_st.group(1), 16)
                cur_fault["status"] = _decode_fault_status(st_val)
                continue
            m_cl = re_client_line.search(line)
            if m_cl and cur_fault.get("status"):
                cur_fault["status"]["client_name"] = m_cl.group(1).strip()
                cur_fault["status"]["client_id"] = int(m_cl.group(2), 16)
                continue
            m_rcl = re_radv_client_line.search(line)
            if m_rcl and cur_fault.get("status"):
                cur_fault["status"]["client_name"] = m_rcl.group(1).strip()
                cur_fault["status"]["client_id"] = int(m_rcl.group(2), 0)
                continue
            m_rw = re_rw_line.search(line)
            if m_rw and cur_fault.get("status"):
                rw_v = int(m_rw.group(1), 0)
                cur_fault["status"]["rw_bit"] = rw_v
                cur_fault["status"]["rw"] = "write" if rw_v else "read"
                continue
            m_pm = re_perm_line.search(line)
            if m_pm and cur_fault.get("status"):
                pm_v = int(m_pm.group(1), 0)
                cur_fault["status"]["permission_faults"] = pm_v
                cur_fault["status"]["permission_fault_names"] = [
                    name for bit, name in _PERM_FAULT_BITS if pm_v & bit
                ]
                continue
            m_mf = re_more_line.search(line)
            if m_mf and cur_fault.get("status"):
                cur_fault["status"]["more_faults"] = bool(int(m_mf.group(1), 0))
                continue
            m_we = re_walker_line.search(line)
            if m_we and cur_fault.get("status"):
                cur_fault["status"]["walker_error"] = int(m_we.group(1), 0)
                continue
            m_me = re_mapping_line.search(line)
            if m_me and cur_fault.get("status"):
                cur_fault["status"]["mapping_error"] = bool(int(m_me.group(1), 0))
                continue

        m_rv = re_radv_vm.search(line)
        if m_rv:
            _flush_fault()
            av = int(m_rv.group(1), 16)
            radv_fault_addrs.append(hex(av))
            cur_fault = {
                "hub": "radv",
                "meta": "radv_stderr",
                "process": None,
                "pid": None,
                "thread": None,
                "tid": None,
                "address": hex(av),
                "address_int": av,
                "address_class": _classify_fault_address(av),
                "client_raw": None,
                "status": None,
            }
            continue

        m_rt = re_ring_to.search(line)
        if m_rt:
            ring_timeouts.append(
                {
                    "ring": m_rt.group(1),
                    "signaled_seq": int(m_rt.group(2)) if m_rt.group(2) else None,
                    "emitted_seq": int(m_rt.group(3)) if m_rt.group(3) else None,
                    "line": line.strip(),
                }
            )

        if re_dev_lost.search(line):
            device_lost_events.append(line.strip())

        m_dc = re_devcoredump.search(line)
        if m_dc:
            dc_path = m_dc.group(1)
            if dc_path not in seen_dc:
                seen_dc.add(dc_path)
                devcoredump_paths.append(
                    {
                        "path": dc_path,
                        "exists": os.path.exists(dc_path),
                        "readable": os.access(dc_path, os.R_OK),
                    }
                )

    _flush_fault()

    for sys_dc in sorted(glob.glob("/sys/class/drm/card*/device/devcoredump/data")):
        if sys_dc not in seen_dc:
            seen_dc.add(sys_dc)
            devcoredump_paths.append(
                {
                    "path": sys_dc,
                    "exists": True,
                    "readable": os.access(sys_dc, os.R_OK),
                }
            )

    all_fault_addrs: List[int] = []
    for f in faults:
        if f["address_int"] is not None:
            all_fault_addrs.append(f["address_int"])
    for hx in radv_fault_addrs:
        all_fault_addrs.append(int(hx, 16))
    near_null_addrs = sorted(set(a for a in all_fault_addrs if 0 < a < 64 * 1024 * 1024))

    layout_idx = _load_layout_index(layout_json)
    bda_reports: List[Dict[str, Any]] = []
    if spv_files:
        for sf in spv_files:
            try:
                bda_reports.append(audit_bda(sf, layout_json=layout_json))
            except Exception:
                pass
    if spv_dir and os.path.isdir(spv_dir):
        for dirpath, _dn, fns in os.walk(spv_dir):
            for fn in sorted(fns):
                if fn.endswith(".spv"):
                    try:
                        bda_reports.append(audit_bda(os.path.join(dirpath, fn), layout_json=layout_json))
                    except Exception:
                        pass

    fault_rws = {
        f["status"]["rw"]
        for f in faults
        if isinstance(f.get("status"), dict) and f["status"].get("rw") in ("read", "write")
    }
    candidates = _match_near_null_candidates(
        near_null_addrs, layout_idx, bda_reports, fault_rws=fault_rws or None
    )

    pid_snapshot = None
    if pid is not None:
        try:
            pid_snapshot = cpu.snapshot_pid(pid, attach_gdb=True, timeout=10.0)
        except Exception as exc:
            pid_snapshot = {"pid": pid, "error": str(exc)}

    public_faults = [{k: v for k, v in f.items() if k != "address_int"} for f in faults]
    has_near_null = len(near_null_addrs) > 0
    verdict = "no_faults_found"
    if has_near_null:
        verdict = "near_null_bda_fault"
    elif faults or radv_fault_addrs:
        verdict = "gpuvm_page_fault"
    elif ring_timeouts:
        verdict = "gpu_ring_timeout"
    elif device_lost_events:
        verdict = "vk_device_lost"
    elif pid_snapshot and pid_snapshot.get("classification") == "gpu_wait":
        verdict = "live_gpu_wait_hang"

    return {
        "sources": sources,
        "verdict": verdict,
        "fault_count": len(public_faults),
        "faults": public_faults,
        "radv_fault_addresses": sorted(set(radv_fault_addrs)),
        "near_null_addresses": [hex(a) for a in near_null_addrs],
        "near_null_range": [hex(near_null_addrs[0]), hex(near_null_addrs[-1])] if near_null_addrs else None,
        "ring_timeouts": ring_timeouts,
        "device_lost_events": device_lost_events,
        "devcoredump": devcoredump_paths,
        "suspect_candidates": candidates,
        "pid_snapshot": pid_snapshot,
    }
