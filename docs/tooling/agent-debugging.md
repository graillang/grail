# Agent-first CPU & GPU debugging (`grail_dbg`)

`tools/grail_dbg/` and `tools/grail-dbg` provide a pure Python 3 standard-library toolkit for
non-interactive, structured-JSON CPU and GPU debugging of Grail binaries and SPIR-V shaders.

Every GDB and subprocess call runs non-interactively (`set debuginfod enabled off`,
`set pagination off`, `set confirm off`), enforces timeouts, and returns clean Python dicts or
`--json` output so coding agents can inspect crashes, variables, watchpoints, live hangs, and
AMDGPU/SPIR-V faults without scraping interactive terminal text.

## Quick start

- **Shell CLI**: `tools/grail-dbg <subcommand> ... [--json]`
- **Module CLI**: `PYTHONPATH=tools python3 -m grail_dbg <subcommand> ... [--json]`
- **Python API**:

```python
import sys
sys.path.insert(0, "/path/to/grail/tools")
import grail_dbg
```

## CPU debugging recipes

### 1. Triage a crash (fatal signal or Grail runtime abort)

```sh
tools/grail-dbg crash target/app --json -- arg1 arg2
```

```python
report = grail_dbg.run_until_crash("target/app", args=["arg1", "arg2"])
if report["crashed"]:
    uf = report["frames"][report["user_frame_index"]]
    print(report["stop_reason"], report["abort_symbol"] or report["signal"], report["fault_addr"])
    print(uf["demangled"], uf["file"], uf["line"], uf["args"])
```

- Automatically breaks on Grail runtime failure entry points (`rt_abort`, `rt_fail`,
  `rt_fail_message`, `rt_fail_text`, `rt_trap`, `rt_stack_overflow`, `rt_stack_overflow_at`) as
  well as fatal signals (`SIGSEGV`, `SIGABRT`, `SIGFPE`, `SIGILL`, `SIGBUS`).
- Identifies `user_frame_index` (the first non-runtime, non-libc frame) and decodes Grail strings,
  slices, structs, and enums directly on that frame.

### 2. Inspect Grail values at a breakpoint or tracepoint

```sh
tools/grail-dbg inspect target/debug_members debug_members.grl:18 --expr "o->count" --expr s --json
tools/grail-dbg inspect target/debug_members main::show --max-hits 3 --json
```

```python
res = grail_dbg.inspect_at(
    "target/debug_members",
    "main::show",
    exprs=["o->count", "s", "v"],
    max_hits=1,
)
print(res["hits"][0]["args"])
```

Locations accept `file.grl:line`, demangled Grail names (`mod::fn`, `Type::method`), mangled ELF
symbols (`f_...`), or hex addresses (`0x...` / `*0x...`). When breaking on a Grail function name
in a `--debug` binary, the driver skips past the function prologue to the first source line.

### 3. Hardware watchpoints on mutable state

```sh
tools/grail-dbg watch target/app app.grl:42 "state->count" --kind write --max-hits 5 --json
```

```python
hits = grail_dbg.watch("target/app", "app.grl:42", "state->count", kind="write", max_hits=5)
for h in hits["hits"]:
    print(h["old_value"], "->", h["new_value"], h["frames"][0]["demangled"])
```

### 4. Interactive multi-step scripting (`DebugSession`)

```python
with grail_dbg.DebugSession("target/debug_members") as s:
    s.break_at("main::show")
    s.run()
    s.next()
    print(s.eval("total"))
    print(s.locals())
    print(s.backtrace())
    print(s.disasm(count=8))
    s.cont()
```

`DebugSession` drives GDB over a private Unix-domain JSON-line RPC socket with strict per-call
timeouts and clean teardown.

### 5. Standalone GDB pretty-printer

In interactive or batch GDB sessions:

```sh
gdb -q -ex "source tools/grail_dbg/pretty.py" target/debug_members
```

Decodes `[]u8` / `string` (`"hello debugger" (len=14)`), `[]T` (`[]u64[len=3] {10, 20, 30}`), and
Grail enums (`Shape::Square(7)`) safely, guarding against null pointers and corrupt lengths.

### 6. Live hang / deadlock triage and core dumps

```sh
tools/grail-dbg snapshot <pid> --json
tools/grail-dbg core target/app core.12345 --json
```

`snapshot_pid` inspects `/proc/<pid>` (`cmdline`, `exe`, `status`, per-thread `comm`/`wchan`/kernel
`stack`), classifies waits (`gpu_wait`, `futex_wait`, `io_wait`, `sleep_wait`, `running`,
`stopped`, `zombie`, `uninterruptible_d`), and (when safe and permitted by ptrace) briefly attaches
GDB to dump all threads' demangled Grail + C backtraces before detaching cleanly.

### 7. Static symbols, `grail_funcs`, symbolization, disassembly, and DWARF layouts

```sh
tools/grail-dbg symbols target/app LiveAudio::last_error --resolve --json
tools/grail-dbg symbolize target/app 0x906480 0x9413ce --json
tools/grail-dbg symbolize target/app --log crash.log --json
tools/grail-dbg disasm target/app main::show --max-insns 80
tools/grail-dbg layout target/app Outer --json
```

`symbols.py` parses ELF64 `.symtab` and Grail's `grail_funcs` section statically in pure Python,
demangles `f_<mod>_<fn>`, `f_.inherent$...`, `f_.inherent_type$...`, `f_.impl$...`,
`f_.interface$...`, `f_.closure_...`, `f_.drop$...`, and `.ll`/`.cold` suffixes, and batch-resolves
addresses via `llvm-symbolizer` (falling back to `addr2line` and static ELF tables).

## GPU / SPIR-V / AMDGPU debugging recipes

### 1. Reflect a SPIR-V shader

```sh
tools/grail-dbg spirv-info path/to/shader.cs.spv --layout path/to/layout.json --json
```

Pure-Python binary SPIR-V parser extracting version, capabilities, memory model, entry points
(`LocalSize`), push constant layouts, descriptor bindings, structs, and instruction counts.

### 2. Static BDA (`PhysicalStorageBuffer`) null-guard & stride audit

```sh
tools/grail-dbg spirv-bda path/to/shader.cs.spv --layout path/to/layout.json --json
tools/grail-dbg spirv-bda path/to/shaders/ --layout path/to/layout.json
```

```python
report = grail_dbg.audit_bda("path/to/shader.cs.spv", layout_json="path/to/layout.json")
for row in report["summary_by_origin"]:
    if row["unguarded"]:
        print(row["origin"], row["ops"], "strides=", row["strides"], "unguarded=", row["unguarded"])
```

Builds CFG + bitmask dominators per function, tracks both `OpConvertUToPtr` and `OpBitcast` BDA
pointers across `OpIAdd`/`OpIMul`/`OpShiftLeftLogical`/`OpCompositeExtract`/single-store
`Function` variables/nested BDA loads, and verifies whether a dominating null check (`base != 0`,
`base == 0` early-exit, short-circuit `OpPhi`, or `OpSelect`) guards each access—explicitly
flagging inverted/wrong-branch guards as `inverted_guard`.

### 3. Validate SPIR-V & cross-check struct layouts

```sh
tools/grail-dbg spirv-check path/to/shader.cs.spv --layout path/to/layout.json --json
tools/grail-dbg spirv-dis path/to/shader.cs.spv --filter "OpAtomic|OpConvertUToPtr"
```

Runs `spirv-val` (when installed) and checks SPIR-V push-constant and buffer struct sizes and
member offsets against `layout.json` and/or DWARF struct layouts from a `--debug` binary.

### 4. Triage AMDGPU / RADV GPUVM page faults & hangs

```sh
tools/grail-dbg gpu-fault --journal --layout path/to/layout.json --spv-dir path/to/shaders/ --json
tools/grail-dbg gpu-fault --log dmesg.txt --radv-dump /tmp/radv_hang --pid <pid> --json
```

Decodes `[gfxhub]`/`[mmhub]` page faults, `GCVM_L2_PROTECTION_FAULT_STATUS` (`CLIENT_ID` such as
`TCP`/`SQC`/`CPC`/`SDMA`, `RW` read vs write, `PERMISSION_FAULTS`, `WALKER_ERROR`,
`MAPPING_ERROR`, `VMID`), `radv: GPUVM fault detected`, ring timeouts, `VK_ERROR_DEVICE_LOST`, and
`devcoredump` paths. For near-null fault addresses (`0 < addr < 64 MiB`), ranks candidate buffer
structs and shaders by stride divisibility and unguarded BDA hits.

## Verification

Run the self-contained regression suite:

```sh
just test-dbg
# or
bun tools/test-dbg.mjs
```
