"""Agent-first CPU debugging APIs backed by non-interactive GDB + /proc triage.

Provides:
  - run_until_crash(...)
  - inspect_at(...)
  - watch(...)
  - snapshot_pid(...)
  - inspect_core(...)
  - DebugSession (context manager over persistent JSON-RPC GDB session)
"""

from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import tempfile
from typing import Any, Dict, List, Optional, Sequence

__all__ = [
    "run_until_crash",
    "inspect_at",
    "watch",
    "snapshot_pid",
    "inspect_core",
    "DebugSession",
]

_TOOLS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _require_gdb() -> str:
    gdb_bin = shutil.which("gdb")
    if not gdb_bin:
        raise RuntimeError("gdb is required for CPU debugging operations but was not found in PATH")
    return gdb_bin


def _gdb_base_argv(gdb_bin: str) -> List[str]:
    bootstrap = (
        f"import sys; sys.path.insert(0, {_TOOLS_DIR!r}); "
        "import grail_dbg.gdb_driver as _gd; _gd.main()"
    )
    return [
        gdb_bin,
        "-nx",
        "-q",
        "-batch",
        "-ex",
        "set debuginfod enabled off",
        "-ex",
        "set pagination off",
        "-ex",
        "set confirm off",
        "-ex",
        f"python {bootstrap}",
    ]


def _read_text_limited(path: str, max_bytes: int = 256 * 1024) -> str:
    if not os.path.isfile(path):
        return ""
    try:
        with open(path, "rb") as f:
            raw = f.read(max_bytes + 1)
        if len(raw) > max_bytes:
            return raw[:max_bytes].decode("utf-8", "replace") + "\n...[truncated]..."
        return raw.decode("utf-8", "replace")
    except OSError:
        return ""


def _run_oneshot(req: Dict[str, Any], *, timeout: float = 30.0, capture_io: bool = True) -> Dict[str, Any]:
    gdb_bin = _require_gdb()
    with tempfile.TemporaryDirectory(prefix="grail_dbg_") as td:
        req_path = os.path.join(td, "req.json")
        resp_path = os.path.join(td, "resp.json")
        stdout_path = os.path.join(td, "stdout.txt")
        stderr_path = os.path.join(td, "stderr.txt")

        payload = dict(req)
        if capture_io:
            payload["stdout_path"] = stdout_path
            payload["stderr_path"] = stderr_path

        with open(req_path, "w", encoding="utf-8") as f:
            json.dump(payload, f)

        env = os.environ.copy()
        env["GRAIL_DBG_MODE"] = "oneshot"
        env["GRAIL_DBG_REQ"] = req_path
        env["GRAIL_DBG_RESP"] = resp_path

        try:
            proc = subprocess.run(
                _gdb_base_argv(gdb_bin),
                env=env,
                stdin=subprocess.DEVNULL,
                capture_output=True,
                text=True,
                timeout=timeout,
                errors="replace",
            )
        except subprocess.TimeoutExpired as exc:
            raise TimeoutError(f"GDB operation '{req.get('op')}' timed out after {timeout}s") from exc

        if not os.path.isfile(resp_path):
            raise RuntimeError(
                f"GDB exited (rc={proc.returncode}) without writing response.\n"
                f"gdb stdout: {proc.stdout[-800:]}\ngdb stderr: {proc.stderr[-800:]}"
            )

        with open(resp_path, "r", encoding="utf-8") as f:
            resp = json.load(f)

        if not resp.get("ok"):
            raise RuntimeError(f"GDB driver error: {resp.get('error')}\n{resp.get('traceback', '')}")

        result = resp["result"]
        if capture_io:
            result["stdout"] = _read_text_limited(stdout_path)
            result["stderr"] = _read_text_limited(stderr_path)
        return result


def run_until_crash(
    binary: str,
    args: Optional[Sequence[str]] = None,
    env: Optional[Dict[str, str]] = None,
    cwd: Optional[str] = None,
    *,
    timeout: float = 30.0,
    capture_disasm: bool = True,
    source_context: int = 3,
    catch_runtime_abort: bool = True,
) -> Dict[str, Any]:
    """Run a binary under GDB until fatal signal, Grail runtime abort, or normal exit."""
    if not os.path.isfile(binary):
        raise FileNotFoundError(binary)
    return _run_oneshot(
        {
            "op": "crash",
            "binary": os.path.abspath(binary),
            "args": list(args) if args else [],
            "env": dict(env) if env else {},
            "cwd": os.path.abspath(cwd) if cwd else None,
            "capture_disasm": capture_disasm,
            "source_context": source_context,
            "catch_runtime_abort": catch_runtime_abort,
        },
        timeout=timeout,
        capture_io=True,
    )


def inspect_at(
    binary: str,
    location: str,
    args: Optional[Sequence[str]] = None,
    env: Optional[Dict[str, str]] = None,
    cwd: Optional[str] = None,
    *,
    condition: Optional[str] = None,
    exprs: Optional[Sequence[str]] = None,
    max_hits: int = 1,
    timeout: float = 30.0,
    include_locals: bool = True,
    include_backtrace: bool = True,
    source_context: int = 2,
) -> Dict[str, Any]:
    """Set a breakpoint/tracepoint at `location` and capture decoded Grail locals, args, exprs, and backtraces."""
    if not os.path.isfile(binary):
        raise FileNotFoundError(binary)
    return _run_oneshot(
        {
            "op": "inspect",
            "binary": os.path.abspath(binary),
            "location": location,
            "args": list(args) if args else [],
            "env": dict(env) if env else {},
            "cwd": os.path.abspath(cwd) if cwd else None,
            "condition": condition,
            "exprs": list(exprs) if exprs else [],
            "max_hits": max_hits,
            "include_locals": include_locals,
            "include_backtrace": include_backtrace,
            "source_context": source_context,
        },
        timeout=timeout,
        capture_io=True,
    )


def watch(
    binary: str,
    location: str,
    watch_expr: str,
    args: Optional[Sequence[str]] = None,
    env: Optional[Dict[str, str]] = None,
    cwd: Optional[str] = None,
    *,
    kind: str = "write",
    max_hits: int = 5,
    timeout: float = 30.0,
    source_context: int = 2,
) -> Dict[str, Any]:
    """Break at `location`, install a hardware watchpoint on `watch_expr`, and record mutations."""
    if not os.path.isfile(binary):
        raise FileNotFoundError(binary)
    if kind not in ("write", "read", "access"):
        raise ValueError(f"watch kind must be 'write', 'read', or 'access', got {kind!r}")
    return _run_oneshot(
        {
            "op": "watch",
            "binary": os.path.abspath(binary),
            "location": location,
            "watch_expr": watch_expr,
            "args": list(args) if args else [],
            "env": dict(env) if env else {},
            "cwd": os.path.abspath(cwd) if cwd else None,
            "kind": kind,
            "max_hits": max_hits,
            "source_context": source_context,
        },
        timeout=timeout,
        capture_io=True,
    )


def _read_proc_file(path: str) -> Optional[str]:
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError:
        return None


def _parse_proc_status(text: Optional[str]) -> Dict[str, str]:
    out: Dict[str, str] = {}
    if not text:
        return out
    for line in text.splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            out[k.strip()] = v.strip()
    return out


def _classify_process_wait(proc_state: str, threads: List[Dict[str, Any]]) -> str:
    st_code = proc_state[:1] if proc_state else ""
    if st_code == "Z":
        return "zombie"
    if st_code in ("T", "t"):
        return "stopped"

    wchans = [t.get("wchan") or "" for t in threads]
    stacks = [t.get("kernel_stack") or "" for t in threads]
    joined = " ".join(wchans + stacks).lower()

    gpu_tokens = ("drm_syncobj", "amdgpu", "dma_fence", "drm_sched", "ttm_bo", "i915", "xe_bo")
    if any(tok in joined for tok in gpu_tokens):
        return "gpu_wait"

    if any(t.get("state", "").startswith("R") for t in threads):
        return "running"

    if any(t.get("state", "").startswith("D") for t in threads):
        if any(tok in joined for tok in ("blk_", "io_schedule", "ext4", "xfs", "btrfs", "nfs")):
            return "io_wait"
        return "uninterruptible_d"

    futex_tokens = ("futex_wait", "do_futex", "futex_lock")
    if any(any(tok in (t.get("wchan") or "").lower() for tok in futex_tokens) for t in threads):
        return "futex_wait"

    io_tokens = ("ep_poll", "do_sys_poll", "do_select", "poll_schedule_timeout", "pipe_read", "unix_stream", "io_schedule")
    if any(any(tok in (t.get("wchan") or "").lower() for tok in io_tokens) for t in threads):
        return "io_wait"

    sleep_tokens = ("hrtimer_nanosleep", "do_nanosleep", "schedule_hrtimeout")
    if any(any(tok in (t.get("wchan") or "").lower() for tok in sleep_tokens) for t in threads):
        return "sleep_wait"

    return "sleeping" if st_code == "S" else "unknown"


def snapshot_pid(
    pid: int,
    *,
    attach_gdb: bool = True,
    timeout: float = 15.0,
) -> Dict[str, Any]:
    """Non-destructively triage a live process via /proc and optional brief GDB stack dump."""
    pid = int(pid)
    proc_dir = f"/proc/{pid}"
    if not os.path.isdir(proc_dir):
        raise ProcessLookupError(f"Process {pid} does not exist")

    cmdline_raw = _read_proc_file(f"{proc_dir}/cmdline") or ""
    cmdline = [p for p in cmdline_raw.split("\x00") if p]
    try:
        exe = os.readlink(f"{proc_dir}/exe")
    except OSError:
        exe = None
    try:
        cwd = os.readlink(f"{proc_dir}/cwd")
    except OSError:
        cwd = None

    status = _parse_proc_status(_read_proc_file(f"{proc_dir}/status"))
    state = status.get("State", "")
    tracer_pid = int(status.get("TracerPid", "0") or 0)

    proc_threads: List[Dict[str, Any]] = []
    task_dir = f"{proc_dir}/task"
    if os.path.isdir(task_dir):
        tids = sorted(int(t) for t in os.listdir(task_dir) if t.isdigit())
        for tid in tids:
            tdir = f"{task_dir}/{tid}"
            tstatus = _parse_proc_status(_read_proc_file(f"{tdir}/status"))
            comm = (_read_proc_file(f"{tdir}/comm") or "").strip()
            wchan = (_read_proc_file(f"{tdir}/wchan") or "").strip()
            kstack = _read_proc_file(f"{tdir}/stack")
            proc_threads.append(
                {
                    "tid": tid,
                    "comm": comm,
                    "state": tstatus.get("State", ""),
                    "wchan": wchan,
                    "kernel_stack": kstack.strip() if kstack else None,
                }
            )

    classification = _classify_process_wait(state, proc_threads)

    gdb_threads: List[Dict[str, Any]] = []
    gdb_attached = False
    gdb_note: Optional[str] = None

    if attach_gdb:
        if state.startswith("Z"):
            gdb_note = "skipped GDB attach: process is a zombie"
        elif state.startswith("D") or any(t.get("state", "").startswith("D") for t in proc_threads[:1]):
            gdb_note = "skipped GDB attach: process is in uninterruptible D-state wait"
        elif tracer_pid != 0:
            gdb_note = f"skipped GDB attach: process is already traced by pid {tracer_pid}"
        elif not shutil.which("gdb"):
            gdb_note = "skipped GDB attach: gdb not installed"
        else:
            try:
                res = _run_oneshot(
                    {"op": "snapshot", "pid": pid, "exe": exe},
                    timeout=timeout,
                    capture_io=False,
                )
                gdb_attached = bool(res.get("attached"))
                gdb_threads = res.get("threads") or []
                if not gdb_attached:
                    gdb_note = f"GDB attach failed: {res.get('error', 'unknown error')}"
            except Exception as exc:
                gdb_note = f"GDB attach failed: {exc}"
    else:
        gdb_note = "GDB attach skipped by caller (attach_gdb=False)"

    # Merge GDB frames into proc_threads by tid
    by_tid = {t.get("tid"): t for t in gdb_threads if t.get("tid")}
    for pt in proc_threads:
        gt = by_tid.get(pt["tid"])
        if gt:
            pt["frames"] = gt.get("frames", [])
            pt["user_frame_index"] = gt.get("user_frame_index", 0)

    return {
        "pid": pid,
        "exe": exe,
        "cwd": cwd,
        "cmdline": cmdline,
        "state": state,
        "classification": classification,
        "tracer_pid": tracer_pid,
        "vm_rss": status.get("VmRSS"),
        "vm_size": status.get("VmSize"),
        "thread_count": len(proc_threads),
        "threads": proc_threads,
        "gdb_attached": gdb_attached,
        "gdb_note": gdb_note,
    }


def inspect_core(
    binary: str,
    core_path: str,
    *,
    timeout: float = 30.0,
    source_context: int = 3,
) -> Dict[str, Any]:
    """Post-mortem analysis of a core dump across all threads with demangled Grail backtraces."""
    if not os.path.isfile(binary):
        raise FileNotFoundError(binary)
    if not os.path.isfile(core_path):
        raise FileNotFoundError(core_path)
    return _run_oneshot(
        {
            "op": "core",
            "binary": os.path.abspath(binary),
            "core_path": os.path.abspath(core_path),
            "source_context": source_context,
        },
        timeout=timeout,
        capture_io=False,
    )


class DebugSession:
    """Persistent stateful GDB debugging session using JSON-line RPC over a private Unix socket."""

    def __init__(
        self,
        binary: str,
        args: Optional[Sequence[str]] = None,
        env: Optional[Dict[str, str]] = None,
        cwd: Optional[str] = None,
        timeout: float = 30.0,
    ) -> None:
        if not os.path.isfile(binary):
            raise FileNotFoundError(binary)
        self.binary = os.path.abspath(binary)
        self.default_args = list(args) if args else []
        self.default_env = dict(env) if env else {}
        self.cwd = os.path.abspath(cwd) if cwd else None
        self.timeout = float(timeout)

        self._tmpdir: Optional[str] = None
        self._server: Optional[socket.socket] = None
        self._conn: Optional[socket.socket] = None
        self._rfile: Any = None
        self._wfile: Any = None
        self._proc: Optional[subprocess.Popen] = None
        self._stdout_path: Optional[str] = None
        self._stderr_path: Optional[str] = None
        self._closed = False

        self._start()

    def _start(self) -> None:
        gdb_bin = _require_gdb()
        self._tmpdir = tempfile.mkdtemp(prefix="grail_dbg_rpc_")
        sock_path = os.path.join(self._tmpdir, "rpc.sock")
        self._stdout_path = os.path.join(self._tmpdir, "stdout.txt")
        self._stderr_path = os.path.join(self._tmpdir, "stderr.txt")

        self._server = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self._server.bind(sock_path)
        self._server.listen(1)
        self._server.settimeout(self.timeout)

        env = os.environ.copy()
        env["GRAIL_DBG_MODE"] = "rpc"
        env["GRAIL_DBG_SOCK"] = sock_path
        env["GRAIL_DBG_BINARY"] = self.binary
        if self.cwd:
            env["GRAIL_DBG_CWD"] = self.cwd

        self._proc = subprocess.Popen(
            _gdb_base_argv(gdb_bin),
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )

        try:
            self._conn, _ = self._server.accept()
            self._conn.settimeout(self.timeout)
            self._rfile = self._conn.makefile("r", encoding="utf-8", errors="replace")
            self._wfile = self._conn.makefile("w", encoding="utf-8")
            hello = self._recv()
            if not hello.get("ready"):
                raise RuntimeError(f"Unexpected GDB RPC handshake: {hello}")
        except Exception:
            self.close()
            raise

    def __enter__(self) -> "DebugSession":
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.close()

    def _recv(self) -> Dict[str, Any]:
        assert self._rfile is not None
        try:
            line = self._rfile.readline()
        except socket.timeout as exc:
            self.close()
            raise TimeoutError(f"GDB RPC operation timed out after {self.timeout}s") from exc
        if not line:
            stderr_tail = ""
            if self._proc and self._proc.stderr:
                try:
                    stderr_tail = self._proc.stderr.read()[-800:]
                except Exception:
                    pass
            raise RuntimeError(f"GDB RPC connection closed unexpectedly. {stderr_tail}")
        return json.loads(line)

    def _rpc(self, payload: Dict[str, Any]) -> Any:
        if self._closed:
            raise RuntimeError("DebugSession is closed")
        assert self._wfile is not None
        self._wfile.write(json.dumps(payload, separators=(",", ":")) + "\n")
        self._wfile.flush()
        resp = self._recv()
        if not resp.get("ok"):
            raise RuntimeError(f"GDB RPC '{payload.get('op')}' failed: {resp.get('error')}")
        return resp["result"]

    def break_at(
        self,
        location: str,
        *,
        condition: Optional[str] = None,
        temporary: bool = False,
    ) -> Dict[str, Any]:
        return self._rpc({"op": "break_at", "location": location, "condition": condition, "temporary": temporary})

    def watch(self, expr: str, *, kind: str = "write") -> Dict[str, Any]:
        return self._rpc({"op": "watch", "expr": expr, "kind": kind})

    def run(
        self,
        args: Optional[Sequence[str]] = None,
        env: Optional[Dict[str, str]] = None,
    ) -> Dict[str, Any]:
        run_args = list(args) if args is not None else self.default_args
        run_env = dict(self.default_env)
        if env:
            run_env.update(env)
        return self._rpc(
            {
                "op": "run",
                "args": run_args,
                "env": run_env,
                "stdout_path": self._stdout_path,
                "stderr_path": self._stderr_path,
            }
        )

    def cont(self) -> Dict[str, Any]:
        return self._rpc({"op": "cont"})

    def step(self) -> Dict[str, Any]:
        return self._rpc({"op": "step"})

    def next(self) -> Dict[str, Any]:
        return self._rpc({"op": "next"})

    def finish(self) -> Dict[str, Any]:
        return self._rpc({"op": "finish"})

    def backtrace(self, *, max_frames: int = 64, include_locals: bool = False) -> Dict[str, Any]:
        return self._rpc({"op": "backtrace", "max_frames": max_frames, "include_locals": include_locals})

    def locals(self, frame_index: int = 0, *, max_depth: int = 4, max_elems: int = 32) -> Dict[str, Any]:
        return self._rpc(
            {"op": "locals", "frame_index": frame_index, "max_depth": max_depth, "max_elems": max_elems}
        )

    def eval(self, expr: str, frame_index: int = 0, *, max_depth: int = 4, max_elems: int = 32) -> Dict[str, Any]:
        return self._rpc(
            {"op": "eval", "expr": expr, "frame_index": frame_index, "max_depth": max_depth, "max_elems": max_elems}
        )

    def read_mem(self, addr: Any, size: int) -> Dict[str, Any]:
        return self._rpc({"op": "read_mem", "addr": addr, "size": size})

    def disasm(self, addr: Any = None, count: int = 16) -> List[Dict[str, Any]]:
        return self._rpc({"op": "disasm", "addr": addr, "count": count})

    def threads(self) -> List[Dict[str, Any]]:
        return self._rpc({"op": "threads"})

    def command(self, gdb_cmd: str) -> str:
        return self._rpc({"op": "command", "cmd": gdb_cmd})["output"]

    @property
    def stdout(self) -> str:
        return _read_text_limited(self._stdout_path) if self._stdout_path else ""

    @property
    def stderr(self) -> str:
        return _read_text_limited(self._stderr_path) if self._stderr_path else ""

    def close(self) -> None:
        if self._closed:
            return
        self._closed = True
        try:
            if self._wfile is not None and not self._wfile.closed:
                self._wfile.write('{"op":"quit"}\n')
                self._wfile.flush()
        except Exception:
            pass
        for handle in (self._wfile, self._rfile, self._conn, self._server):
            if handle is not None:
                try:
                    handle.close()
                except Exception:
                    pass
        if self._proc is not None:
            try:
                self._proc.wait(timeout=3.0)
            except Exception:
                try:
                    self._proc.kill()
                    self._proc.wait(timeout=2.0)
                except Exception:
                    pass
        if self._tmpdir and os.path.isdir(self._tmpdir):
            shutil.rmtree(self._tmpdir, ignore_errors=True)
