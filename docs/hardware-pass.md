# Owner hardware pass

`tools/owner-pass.mjs` checks one Grail commit on a real machine with one command. It writes a
report to commit under `docs/hardware-pass/`. The owner runs it on the Linux x86-64 PC, on Windows
x86-64 on the same PC, on the Apple silicon MacBook and on the Intel MacBook.

| Check | What it does |
| --- | --- |
| `toolchain` | Gets the commit's compiler (see [How each machine gets its compiler](#how-each-machine-gets-its-compiler)) |
| `corpus` | Runs that commit's native corpus for this target: `tools/test-native.mjs <target>` |
| `gpu` | Runs the B11 frame-ABI gate: the probe dispatch, read back and compared with the CPU oracle |
| `abundance` | Builds Abundance with its pinned Grail, renders N headless frames in a world, checks exit, capture and log |
| `mothership` | Builds Mothership with its pinned Grail, plays a song through the audio device, records latency and xruns |

Each check ends as `pass`, `fail` or `not run` with a reason. Missing hardware, tools or platform
support is reported as `not run`, never as a pass.

## Prerequisites

| Machine | Install first |
| --- | --- |
| Linux x86-64 | git, [bun](https://bun.sh), clang and lld, make, a C compiler, curl, tar, flock, a Vulkan 1.3 driver. Recommended: the Vulkan validation layers. The Abundance and Mothership checkouts beside the Grail clone (`../abundance`, `../mothership`) with their own build prerequisites (SDL3 and so on). |
| Windows x86-64 | Git for Windows, bun, LLVM on `PATH` (`winget install LLVM.LLVM`), the [GitHub CLI](https://cli.github.com) logged in once (`gh auth login`, an account that may run the repository's workflows), a D3D12 driver (Windows 10 2004 or later, shader model 6.6). For Mothership: SDL3's Windows development release, with `SDL3.lib` on `LIB` and `SDL3.dll` on `PATH`. |
| macOS (both) | The Xcode command line tools (`xcode-select --install`), git, bun, the GitHub CLI logged in once. For the GPU gate: MoltenVK and the Vulkan loader (`brew install molten-vk vulkan-loader`). For Mothership: SDL3 (`brew install sdl3`). |

Nothing else is set up by hand. The pass downloads DXC 1.9.2609 itself when the probe shaders need
it, and checks its SHA-256.

## Running it

From a fresh clone, on every machine:

```sh
git clone https://github.com/graillang/grail grail-pass
cd grail-pass
bun tools/owner-pass.mjs --commit <sha>
```

The pass prints one line per check and the report's path. Commit the report:

```sh
git add docs/hardware-pass/<date>-<target>.json
git commit -m "Hardware pass: <target>"
git push
```

Logs, readbacks and captures stay in `.work/owner-pass/<run>/`. The corpus takes the longest
(tens of minutes); every 10 minutes a line confirms it is still running.

Options:
- `--abundance DIR` and `--mothership DIR` point at the app checkouts when they are not beside the
  clone.
- `--only` and `--skip` take check names.
- `--jobs N` sets corpus parallelism; the default is every core.
- `--frames N` sets Abundance's frame count; the default is 120.
- `--seconds N` and `--song FILE` set Mothership's playback.
- `--artifacts DIR` uses CI artifacts that were already downloaded (e.g. on a machine without
  `gh`).

## How each machine gets its compiler

Grail builds from its checked-in seed only on Linux. On Linux, `toolchain` runs
`tools/toolchain.mjs --commit <sha>`, which builds the compiler once in the shared cache
([toolchains.md](toolchains.md)).

Windows and macOS check out the commit's sources with `tools/toolchain.mjs --source <sha>` and take
the compiler from CI. `.github/workflows/owner-pass.yml` builds the CI side for one commit:
- `native-compilers` holds `grail.exe` and the Mach-O `grail-macos-{aarch64,x86_64}.o`, cross-built
  from that commit;
- `owner-pass-kit` holds the GPU gate's probe shaders and harnesses (see below).

The pass looks for that workflow's run of the commit, which is titled `owner pass <sha>`. If there
is none, it starts one with `gh workflow run` (about 20 minutes) and waits for it, then downloads
the artifacts with `gh run download`. macOS links the object with the system clang, as ci.yml's
`macos-native` lane does. ci.yml's own runs of a main commit are no source: the next push usually
cancels them.

To run the pass on a machine without `gh`, run `bun tools/owner-pass.mjs fetch <sha> DIR` elsewhere,
copy `DIR` over, and pass `--artifacts DIR`. The apps use their own pins (`.grail-toolchain`), so
Mothership on Windows and macOS takes the compiler of its pin the same way.

## The GPU gate

`graphics/tests/test_frame_abi.c` is the B11 procedure from
[graphics/docs/shader-flow.md](../graphics/docs/shader-flow.md#owner-pass-vulkan-d3d12-metal-separate-receipts).
It dispatches the probe build of `core/frame_setup` (`asuint(g_frame.view[1][2])` folded into each
word) through the Grail RHI, then reads all 64 words back.

It makes four runs:
1. the reference frame (`view[6]=1`, `view[9]=-2`);
2. the same frame again, which must repeat exactly;
3. the frame with only `view[9]` changed, which must not change;
4. the frame with `view[6]=-2`, which must change.

Every run must match the CPU oracle. The harness checks this in C, and the pass checks the saved
readbacks again in JavaScript. A device or validation error fails the gate.

| Machine | Backend | Probe shaders | Harness |
| --- | --- | --- | --- |
| Linux | Vulkan | built here with DXC | built here with `make` |
| Windows | D3D12 | the `owner-pass-kit` artifact (signed DXIL) | `test_frame_abi.exe` from the same artifact (zig cc) |
| macOS | Vulkan through MoltenVK | the same artifact (SPIR-V) | `test_frame_abi-macos-<cpu>` from the same artifact (zig cc) |

A native Metal backend is deferred past 1.0 ([foundations plan](design/foundations-plan.md),
section 6). The kit still carries the MSL that SPIRV-Cross makes of the probe. Without MoltenVK, the
macOS gate is `not run`.

The report records the SHA-256 of the harness, the probe shader and every readback.

## The app smokes

**Abundance** (Linux only; it has no Windows or macOS build yet):
- builds with `tools/build-ab-engine.mjs`;
- runs `--headless --smoke --no-menu --skip-drop --no-settings --seed 42 --frames N --capture`,
  with `--validation` when the Vulkan SDK layer is available, under the GPU lock other GPU tests
  share;
- passes on exit 0 with a written capture and no `VUID`, validation, panic or assertion lines in the
  log.

**Mothership**:
- builds with `grail build --release --lto=off`;
- runs `mothership --audio-check SONG --seconds N` on the real default output device (default song
  `examples/Orbit.daw`);
- reads its JSON line: `device`, `device_rate`, `device_buffer_frames`, `block_frames`,
  `queue_target_frames`, `latency_ms` (min, mean and max of the queued frames plus one device
  period), `starved` (blocks that found the queue empty after warm-up: xruns), `seconds` and `peak`;
- fails on any xrun or a silent output. The window opens while it plays.

A Mothership without `--audio-check` is reported as `not run`.

## What has been checked before the owner's first run

On the Linux build host (RX 7900 GRE, RADV): every check ran. The corpus ran as a slice. The GPU
gate passes with validation on, and so does Mothership (38 ms mean latency, no xruns).

The Windows and macOS paths were checked as far as Linux allows. `owner-pass.yml` was dispatched for
a commit and its artifacts were downloaded with `fetch`. Then:
- the CI-built `grail.exe` runs under Wine;
- the CI-built `test_frame_abi.exe` passes the D3D12 gate with the CI-built signed DXIL under Wine
  and vkd3d-proton;
- a `windows-x86_64` corpus slice passes under Wine;
- the Mach-O compiler objects and harnesses reference only libSystem symbols.

Nothing has run on macOS yet. The first owner run on each Mac is also the first run of MoltenVK
support in graphics/.


`docs/hardware-pass/<date>-<target>.json`, schema 1:

```json
{
  "schema": 1, "target": "linux-x86_64", "started": "…", "finished": "…", "duration_s": 0,
  "grail": { "commit": "<sha>", "kit_commit": "<sha of the clone that ran the pass>" },
  "host": { "os": "…", "cpu": "…", "cores": 0, "memory_gb": 0, "gpus": [], "audio": [], "tools": {} },
  "checks": [ { "name": "corpus", "status": "pass|fail|not run", "summary": "…", "reason": "…",
                "duration_s": 0, "details": {} } ],
  "summary": { "pass": 0, "fail": 0, "not run": 0 }
}
```

Paths under the home directory are written as `~/…`. The details hold, for example, the compiler's
SHA-256 and source, failing corpus case names, the GPU device and readback digests, the app commits
and pins, and Mothership's measurement.

## CI

`.github/workflows/owner-pass.yml` runs on `workflow_dispatch` with the commit as input. Its
`native-compilers` job checks out that commit; its `owner-pass-kit` job runs
`bun tools/owner-pass.mjs kit owner-pass-kit` from the workflow's own commit, because the commit
under test may predate the gate.
