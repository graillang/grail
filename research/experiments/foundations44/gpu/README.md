# Can a typed launch trust one reflected layout?

**No. Keep offline HLSL/DXC, but require an explicit wire schema and check
each compiled target and permutation before granting a typed launch.** Compare
field identity, scalar type, shape, offset, strides and logical matrix order
against the host; reject missing evidence. Bind checks to the actual binaries.
A restricted Grail kernel frontend (design P10) could generate this schema but
would still need backend verification. Neither a new frontend nor automatic
offload follows from this test.

From repo root (Linux x86-64, baseline `2d7da2a1`):

```sh
python3 research/experiments/foundations44/gpu/run.py
```

Requires Python 3 stdlib, `cc` with ELF section GC, Node, `spirv-val`,
`spirv-dis` and DXC with DXIL (`$DXC`, else the 1.9.2609 cache in
`graphics/docs/dependencies.md`, else PATH). No Grail compiler, GPU or network.
Sample with DXC 1.9.2609.5:

```text
default: C=accept view[1][2] bytes SPIR-V=24 DXIL=24
column: C=accept view[1][2] bytes SPIR-V=36 DXIL=36
dxil-only: C=accept view[1][2] bytes SPIR-V=24 DXIL=36
swap: C=reject view[1][2] bytes SPIR-V=24 DXIL=24
416 B, one verified layout hash 0xe867ffb7fb83da761e6ce4d5bd547bc6; host expects byte 24
```

In scratch, mix one off-diagonal read into `frame_setup.cs.hlsl`'s seed.
C's row-major `gr_frame_constants.view` expects 4 × (4 × 1 + 2) bytes.
Derive actual addresses from validated SPIR-V access indices, major decoration
and stride, independently from DXIL register/lane. `column_major` overrides
`-Zpr`; `shader.mjs` records major as zero regardless. Worse, conditionalizing
that override on `!__spirv__` leaves **identical SPIR-V bytes**: fixing just
SPIR-V reflection cannot catch it. The C inspector catches swapped `frame_seed`
and `frame_index` by name and offset despite the same hash.

**Falsifier:** if the inspector rejects both overrides, or accepted variants
load byte 24 on both targets, this witness no longer holds. The script fails on
changed observations; disassembly syntax drift alone isn't a refutation.
These are deliberate mutations, not evidence of wrong output in stock shaders.
No dispatch, throughput, synchronization, Metal or general ABI proof.

**Hardware gate:** on native Vulkan and D3D12 reject both bad packages before
launch. With a valid version, seed 0, 64 counters and one group, run the good
probe twice, swapping 1.0 and 2.0 at bytes 24/36. Fence and read back; require
all 64 words to match the CPU uint32 mix using byte 24 each time. Gate any
replacement kernel path on the same test before comparing performance.
