"""CPU-only differential probe for graphics' frame constants; never dispatch."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def run(*args, status=0):
    p = subprocess.run(args, text=True, stdout=subprocess.PIPE,
                       stderr=subprocess.STDOUT, timeout=30)
    require(p.returncode == status, f"{args[0]} returned {p.returncode}:\n{p.stdout}")
    return p.stdout


def one(text, pattern):
    matches = re.findall(pattern, text)
    require(len(matches) == 1, f"expected one {pattern}, got {matches}")
    return matches[0]


def spirv_offset(path):
    # This DXC lowers HLSL rows to SPIR-V columns. Follow the actual indices
    # and decoration instead of comparing 'RowMajor' literally to the C ABI.
    ir = run('spirv-dis', path)
    block = one(ir, r'OpMemberName (%\w+) 0 "view"')
    member = rf'OpMemberDecorate {block} 0 '
    base = int(one(ir, member + r'Offset (\d+)'))
    stride = int(one(ir, member + r'MatrixStride (\d+)'))
    major = one(ir, member + r'(ColMajor|RowMajor)')
    ptr, col, row = one(ir, r'(%\w+) = OpAccessChain %_ptr_Uniform_float '
                            r'%g_frame %int_0 (%\w+) (%\w+)')
    one(ir, rf'OpLoad %float {ptr}\b')
    constants = dict(re.findall(r'(%\w+) = OpConstant %u?int (\d+)', ir))
    outer, inner = (col, row) if major == 'ColMajor' else (row, col)
    return base + stride * int(constants[outer]) + 4 * int(constants[inner])


def dxil_offset(path):
    # The probe adds the sole float load. Legacy cbuffer registers are 16 B.
    ir = run(os.environ['DXC'], '-dumpbin', path)
    reg, index = one(ir, r'(%\d+) = call %dx\.types\.CBufRet\.f32 '
                         r'@dx\.op\.cbufferLoadLegacy\.f32\(.*?, i32 (\d+)\)')
    lane = one(ir, rf'extractvalue %dx\.types\.CBufRet\.f32 {reg}, (\d+)')
    return 16 * int(index) + 4 * int(lane)


def replace(text, old, new):
    require(text.count(old) == 1, f'expected one {old} in fixture')
    return text.replace(old, new)


def experiment(tmp):
    cached = Path.home() / '.cache/abundance/engine-tools/dxc-1.9.2609/bin/dxc'
    os.environ.setdefault('DXC', str(cached) if cached.is_file() else 'dxc')
    os.environ['TMPDIR'] = str(tmp)
    # Link only the CPU inspector, discarding unused RHI entry points.
    checker = tmp / 'check'
    run('cc', '-std=c11', '-ffunction-sections', '-Wl,--gc-sections', '-Igraphics/include',
        'graphics/src/grail_core.c', 'graphics/src/grail_reflect.c',
        'graphics/src/grail_reflect_tool.c', '-o', checker)
    tool = tmp / 'tools/shader.mjs'
    tool.parent.mkdir()
    shutil.copyfile('graphics/tools/shader.mjs', tool)
    shutil.copytree('graphics/shaders', tmp / 'shaders')
    shader = tmp / 'shaders/core/frame_setup.cs.hlsl'
    shader.write_text(replace(shader.read_text(), 'uint value = g_push.seed',
                              'uint value = asuint(g_frame.view[1][2]) ^ g_push.seed'))
    header = tmp / 'shaders/include/grail_frame.hlsli'
    original = header.read_text()
    view = 'float4x4 view;'
    swapped = replace(original, 'frame_index;', 'placeholder;')
    swapped = replace(swapped, 'frame_seed;', 'frame_index;')
    swapped = replace(swapped, 'placeholder;', 'frame_seed;')
    split = replace(original, view, '#ifndef __spirv__\ncolumn_major\n#endif\n' + view)
    cases = {
        'default': (original, (24, 24)),
        'column': (replace(original, view, 'column_major ' + view), (36, 36)),
        'dxil-only': (split, (24, 36)),
        'swap': (swapped, (24, 24)),
    }
    hashes = set()
    for name, (text, expected) in cases.items():
        header.write_text(text)
        out = tmp / name
        os.environ.update(GRAIL_SHADER_OUT=str(out), SPIRV_VAL='0')
        run('node', tool, shader)
        base = out / 'core/frame_setup'
        spv = base.with_suffix('.cs.spv')
        # Require validation; shader.mjs alone allows a missing validator.
        run('spirv-val', '--target-env', 'vulkan1.3', spv)
        info = json.loads(base.with_suffix('.cs.refl.json').read_text())
        require(info['frame_constants_size'] == 416, f'{name}: changed frame size')
        digest = info['layout_hash']
        hashes.add(digest)
        report = run(checker, base.with_suffix('.cs.refl.bin'), status=int(name == 'swap'))
        require(f'layout hash {digest[2:]} (verified)' in report, report)
        if name == 'swap':
            require('2 problem(s)' in report, report)
            for field in ('frame_seed', 'frame_index'):
                require('MEMBER OFFSET MISMATCH: ' + field in report, report)
        if name == 'dxil-only':
            require(spv.read_bytes() == (tmp / 'default/core/frame_setup.cs.spv').read_bytes(),
                    'DXIL-only change unexpectedly changed SPIR-V')
        offsets = spirv_offset(spv), dxil_offset(base.with_suffix('.cs.dxil'))
        require(offsets == expected, f'{name}: unexpected offsets {offsets}')
        print(f"{name}: C={'reject' if name == 'swap' else 'accept'} "
              f"view[1][2] bytes SPIR-V={offsets[0]} DXIL={offsets[1]}")
    require(len(hashes) == 1, f'layout hashes diverged: {hashes}')
    print(f'416 B, one verified layout hash {hashes.pop()}; host expects byte 24')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as scratch:
        experiment(Path(scratch).resolve())
