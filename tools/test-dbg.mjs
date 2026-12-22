// End-to-end automated test suite for the agent-first CPU & GPU debugging toolkit (`tools/grail_dbg/`
// and `tools/grail-dbg`). Self-contained within the Grail repository (no external repo dependencies).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { root } from './platforms.mjs';

function run(argv, options = {}) {
  const result = spawnSync(argv[0], argv.slice(1), {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  if (result.error) throw result.error;
  return result;
}

function ok(argv, options = {}) {
  const result = run(argv, options);
  assert.equal(
    result.status,
    0,
    `${argv.join(' ')} failed (rc=${result.status})\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`,
  );
  return result;
}

function findOrBuildCompiler() {
  for (const candidate of [process.env.GRAIL_COMPILER, process.env.GRAIL_LSP_COMPILER]) {
    if (candidate && existsSync(candidate)) return resolve(candidate);
  }
  const distDir = join(root, 'dist');
  if (existsSync(distDir)) {
    const names = readdirSync(distDir)
      .filter(n => n.startsWith('grail-') && n.endsWith('-linux-x86_64-compiler'))
      .sort()
      .reverse();
    if (names.length) return join(distDir, names[0]);
  }
  const built = ok(['bun', 'tools/native.mjs', 'build']);
  const lines = built.stdout.trim().split('\n').filter(Boolean);
  const bin = lines[lines.length - 1];
  assert.ok(bin && existsSync(bin), `Could not locate built grail compiler from: ${built.stdout}`);
  return bin;
}

function runPyJson(code, envExtra = {}) {
  const wrapped = `
import sys, json
sys.path.insert(0, ${JSON.stringify(join(root, 'tools'))})
import grail_dbg
${code}
`;
  const res = ok(['python3', '-c', wrapped], { env: { ...process.env, ...envExtra } });
  return JSON.parse(res.stdout.trim());
}

const workDir = mkdtempSync(join(tmpdir(), 'grail-dbg-test-'));
const grailDbgCli = join(root, 'tools', 'grail-dbg');
const prettyPy = join(root, 'tools', 'grail_dbg', 'pretty.py');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`ok    ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}`);
    throw err;
  }
}

try {
  const grail = findOrBuildCompiler();
  console.log(`using grail compiler: ${grail}`);

  // Build shared Grail fixtures inside workDir
  const debugMembersBin = join(workDir, 'debug_members');
  ok([grail, 'build', '--debug', join(root, 'tests', 'debug_members.grl'), '-o', debugMembersBin]);

  const debugMembersOptBin = join(workDir, 'debug_members_opt');
  ok([grail, 'build', join(root, 'tests', 'debug_members.grl'), '-o', debugMembersOptBin]);

  const enumSrc = join(workDir, 'enum_fixture.grl');
  writeFileSync(
    enumSrc,
    `enum Shape { Circle(u64), Square(u64), Empty }
fn inspect_shapes(a: &Shape, b: &Shape) -> u64 {
    x := 1;
    return x;
}
fn main() -> u64 {
    s := Shape::Square(7);
    e := Shape::Empty;
    println(f"{inspect_shapes(&s, &e)}");
    return 0;
}
`,
  );
  const enumBin = join(workDir, 'enum_fixture');
  ok([grail, 'build', '--debug', enumSrc, '-o', enumBin]);

  // -------------------------------------------------------------------------
  // 1. debug_members.grl: inspect_at, enum decoding, DebugSession, standalone pretty.py, DWARF layout
  // -------------------------------------------------------------------------
  test('1a. inspect_at decodes debug_members.grl strings, slices, nested structs, and C record', () => {
    const res = runPyJson(`
res = grail_dbg.inspect_at(${JSON.stringify(debugMembersBin)}, "debug_members.grl:18", exprs=["o->count", "s", "v"])
print(json.dumps(res))
`);
    assert.equal(res.hit_count, 1);
    const hit = res.hits[0];
    assert.equal(hit.demangled, 'main::show');
    assert.equal(hit.line, 18);

    const o = hit.args.o;
    assert.equal(o.kind, 'struct');
    assert.equal(o.type, 'Outer');
    assert.equal(o.fields.count, 7);
    assert.equal(o.fields.ratio, 2.5);
    assert.equal(o.fields.inner.fields.id, 42);
    assert.equal(o.fields.inner.fields.tag.kind, 'string');
    assert.equal(o.fields.inner.fields.tag.text, 'inner-tag');
    assert.equal(o.fields.pos.fields.row, 3);
    assert.equal(o.fields.pos.fields.col, -4);
    assert.equal(o.fields.label.kind, 'string');
    assert.equal(o.fields.label.text, 'outer-label');

    assert.equal(hit.args.p.type, 'Pt');
    assert.equal(hit.args.p.fields.x, -3);
    assert.equal(hit.args.p.fields.y, 9);
    assert.equal(hit.args.p.fields.w, 1.5);

    assert.equal(hit.args.v.kind, 'vec');
    assert.deepEqual(hit.args.v.items, [10, 20, 30]);

    assert.equal(hit.args.s.kind, 'string');
    assert.equal(hit.args.s.text, 'hello debugger');
    assert.equal(hit.args.s.len, 14);

    assert.equal(hit.args.ps.kind, 'vec');
    assert.equal(hit.args.ps.len, 2);
    assert.equal(hit.args.ps.items[0].fields.row, 21);
    assert.equal(hit.args.ps.items[0].fields.col, -22);
    assert.equal(hit.args.ps.items[1].fields.row, 31);
    assert.equal(hit.args.ps.items[1].fields.col, -32);

    assert.equal(hit.exprs['o->count'], 7);
    assert.equal(hit.exprs.s.text, 'hello debugger');
  });

  test('1b. inspect_at decodes Grail enum variants and payloads', () => {
    const res = runPyJson(`
res = grail_dbg.inspect_at(${JSON.stringify(enumBin)}, ${JSON.stringify(`${enumSrc}:3`)})
print(json.dumps(res))
`);
    assert.equal(res.hit_count, 1);
    const a = res.hits[0].args.a;
    const b = res.hits[0].args.b;
    assert.equal(a.kind, 'enum');
    assert.equal(a.type, 'Shape');
    assert.equal(a.variant, 'Square');
    assert.equal(a.payload, 7);
    assert.equal(b.kind, 'enum');
    assert.equal(b.variant, 'Empty');
  });

  test('1c. DebugSession interactive RPC: break_at, run, next, eval, locals, backtrace, disasm, read_mem, cont', () => {
    const res = runPyJson(`
with grail_dbg.DebugSession(${JSON.stringify(debugMembersBin)}) as s:
    bp = s.break_at("main::show")
    st1 = s.run()
    locs1 = s.locals()
    st2 = s.next()
    ev = s.eval("total")
    bt = s.backtrace()
    dis = s.disasm(count=6)
    mem = s.read_mem(st2["frame"]["pc"], 8)
    thrs = s.threads()
    st3 = s.cont()
    out = {
        "bp": bp,
        "line1": st1["frame"]["line"],
        "line2": st2["frame"]["line"],
        "total": ev["value"],
        "label": locs1["args"]["o"]["fields"]["label"]["text"],
        "bt_top": [f["demangled"] for f in bt["frames"][:2]],
        "dis_len": len(dis),
        "mem_size": mem["size"],
        "thread_count": len(thrs),
        "exited": st3["exited"],
        "exit_code": st3["exit_code"],
        "stdout": s.stdout.strip(),
    }
print(json.dumps(out))
`);
    assert.equal(res.line1, 18);
    assert.equal(res.line2, 19);
    assert.equal(res.total, 37);
    assert.equal(res.label, 'outer-label');
    assert.deepEqual(res.bt_top, ['main::show', 'main::main']);
    assert.ok(res.dis_len >= 2);
    assert.equal(res.mem_size, 8);
    assert.ok(res.thread_count >= 1);
    assert.equal(res.exited, true);
    assert.equal(res.exit_code, 0);
    assert.equal(res.stdout, '37');
  });

  test('1d. Standalone GDB with source tools/grail_dbg/pretty.py formats strings and vecs', () => {
    const r = ok([
      'gdb',
      '-nx',
      '-q',
      '-batch',
      '-ex', 'set debuginfod enabled off',
      '-ex', 'set pagination off',
      '-ex', `source ${prettyPy}`,
      '-ex', 'break debug_members.grl:18',
      '-ex', 'run',
      '-ex', 'print *o',
      '-ex', 'print s',
      '-ex', 'print v',
      '-ex', 'print ps',
      debugMembersBin,
    ]);
    assert.match(r.stdout, /"inner-tag" \(len=9\)/);
    assert.match(r.stdout, /"outer-label" \(len=11\)/);
    assert.match(r.stdout, /"hello debugger" \(len=14\)/);
    assert.match(r.stdout, /u64\[len=3\] \{10, 20, 30\}/);
    assert.match(r.stdout, /Pos\[len=2\] \{\{row=21, col=-22\}, \{row=31, col=-32\}\}/);
  });

  test('1e. struct_layouts extracts DWARF struct and enum layouts', () => {
    const res = runPyJson(`
outer = grail_dbg.struct_layouts(${JSON.stringify(debugMembersBin)}, query="Outer")
pt = grail_dbg.struct_layouts(${JSON.stringify(debugMembersBin)}, query="Pt")
sh = grail_dbg.struct_layouts(${JSON.stringify(enumBin)}, query="Shape")
print(json.dumps({"outer": outer, "pt": pt, "shape": sh}))
`);
    const outer = res.outer.find(x => x.name === 'Outer');
    assert.ok(outer);
    assert.equal(outer.size, 56);
    assert.equal(outer.members.find(m => m.name === 'label').offset, 48);

    const pt = res.pt.find(x => x.name === 'Pt');
    assert.ok(pt);
    assert.equal(pt.size, 12);
    assert.equal(pt.members.find(m => m.name === 'w').offset, 8);

    const shapeVal = res.shape.find(x => x.name === 'Shape.value');
    assert.ok(shapeVal);
    assert.equal(shapeVal.kind, 'grail_enum');
    assert.deepEqual(
      shapeVal.variants.map(v => [v.name, v.value]),
      [['Circle', 0], ['Square', 1], ['Empty', 2]],
    );
  });

  // -------------------------------------------------------------------------
  // 2. Crash fixtures: bounds-check runtime abort + hardware SIGSEGV
  // -------------------------------------------------------------------------
  test('2a. run_until_crash catches Grail bounds-check runtime abort with user frame locals', () => {
    const oobSrc = join(workDir, 'oob.grl');
    writeFileSync(
      oobSrc,
      `fn bad_index(v: &[u64], idx: u64) -> u64 {
    return v[idx];
}
fn main() -> u64 {
    v := []u64[10, 20, 30];
    println(f"{bad_index(&v, 9)}");
    return 0;
}
`,
    );
    const oobBin = join(workDir, 'oob');
    ok([grail, 'build', '--debug', oobSrc, '-o', oobBin]);

    const cr = runPyJson(`print(json.dumps(grail_dbg.run_until_crash(${JSON.stringify(oobBin)})))`);
    assert.equal(cr.crashed, true);
    assert.equal(cr.stop_reason, 'runtime_abort');
    assert.ok(['rt_trap', 'rt_fail', 'rt_abort'].includes(cr.abort_symbol), `unexpected abort_symbol ${cr.abort_symbol}`);
    const uf = cr.frames[cr.user_frame_index];
    assert.equal(uf.demangled, 'main::bad_index');
    assert.equal(uf.line, 2);
    assert.equal(uf.args.idx, 9);
    assert.deepEqual(uf.args.v.items, [10, 20, 30]);
    assert.ok(Array.isArray(uf.source_snippet) && uf.source_snippet.some(s => s.current && s.text.includes('v[idx]')));
  });

  test('2b. run_until_crash catches forced hardware SIGSEGV with fault address, registers, and disasm', () => {
    const segSrc = join(workDir, 'segv.grl');
    writeFileSync(
      segSrc,
      `extern "C" lib "c" fn memset(dst: u64, c: i32, n: u64) -> u64;
fn cause_fault(bad: u64) -> u64 {
    unsafe {
        return memset(bad, 0, 8);
    }
}
fn main() -> u64 {
    println(f"{cause_fault(0x10)}");
    return 0;
}
`,
    );
    const segBin = join(workDir, 'segv');
    ok([grail, 'build', '--debug', segSrc, '-o', segBin]);

    const cr = runPyJson(`print(json.dumps(grail_dbg.run_until_crash(${JSON.stringify(segBin)})))`);
    assert.equal(cr.crashed, true);
    assert.equal(cr.stop_reason, 'signal');
    assert.equal(cr.signal, 'SIGSEGV');
    assert.equal(cr.fault_addr, '0x10');
    assert.ok(cr.registers && Object.keys(cr.registers).length > 0);
    assert.ok(Array.isArray(cr.disasm) && cr.disasm.length > 0);
    const hasCauseFault = cr.frames.some(f => f.demangled === 'main::cause_fault');
    assert.ok(hasCauseFault, `expected main::cause_fault in backtrace: ${JSON.stringify(cr.frames.map(f => f.demangled))}`);
  });

  // -------------------------------------------------------------------------
  // 3. Hardware watchpoint on mutable Grail state
  // -------------------------------------------------------------------------
  test('3. watch() records exact hardware watchpoint mutations across callees', () => {
    const wSrc = join(workDir, 'watch_fixture.grl');
    writeFileSync(
      wSrc,
      `struct Counter { val: u64 }
fn bump(c: &mut Counter, delta: u64) -> u64 {
    c.val = c.val + delta;
    return c.val;
}
fn main() -> u64 {
    mut c := Counter { val: 10 };
    a := bump(&mut c, 5);
    b := bump(&mut c, 20);
    println(f"{a + b}");
    return 0;
}
`,
    );
    const wBin = join(workDir, 'watch_fixture');
    ok([grail, 'build', '--debug', wSrc, '-o', wBin]);

    const w = runPyJson(`print(json.dumps(grail_dbg.watch(${JSON.stringify(wBin)}, ${JSON.stringify(`${wSrc}:8`)}, "c->val", max_hits=5)))`);
    assert.equal(w.reached_location, true);
    assert.equal(w.initial_value, 10);
    assert.equal(w.hit_count, 2);
    assert.equal(w.hits[0].old_value, 10);
    assert.equal(w.hits[0].new_value, 15);
    assert.equal(w.hits[0].frames[0].demangled, 'main::bump');
    assert.equal(w.hits[1].old_value, 15);
    assert.equal(w.hits[1].new_value, 35);
  });

  // -------------------------------------------------------------------------
  // 4. symbols, demangle, parse_grail_funcs, symbolize, symbolize_log, disasm
  // -------------------------------------------------------------------------
  test('4. symbols, grail_funcs, demangle, symbolize, symbolize_log, and disasm', () => {
    const res = runPyJson(`
dem = {
    "fn": grail_dbg.demangle("f_4_main_show"),
    "ll": grail_dbg.demangle("f_4_main_show.ll"),
    "cold": grail_dbg.demangle("f_4_main_show.cold"),
    "inherent": grail_dbg.demangle("f_44_.inherent$abundance_platform_audio$LiveAudio_last_error"),
    "closure": grail_dbg.demangle("f_8_.closure_abundance_gathering_c4_thin"),
    "left": grail_dbg.demangle("f_1_a_b_c"),
    "right": grail_dbg.demangle("f_3_a_b_c"),
    "impl": grail_dbg.demangle("f_34_.impl$clone$Clone$fda1f0f65578d0d1_clone"),
}
r_show = grail_dbg.resolve_symbol(${JSON.stringify(debugMembersBin)}, "main::show")
show_addr = int(r_show["matches"][0]["addr"], 16)
gf_opt = grail_dbg.parse_grail_funcs(${JSON.stringify(debugMembersOptBin)})
dis = grail_dbg.disasm(${JSON.stringify(debugMembersBin)}, "main::show", source_lines=True, max_insns=60)
# Pick first instruction that has a source line for symbolize test
lined_ins = next((i for i in dis["instructions"] if i.get("line")), dis["instructions"][0])
sym = grail_dbg.symbolize(${JSON.stringify(debugMembersBin)}, [lined_ins["addr"]], source_context=2)
log_out = grail_dbg.symbolize_log(${JSON.stringify(debugMembersBin)}, f"frame #0 pc={lined_ins['addr']} caller=0x0\\n")
print(json.dumps({
    "dem": dem,
    "r_show": r_show,
    "gf_opt_count": len(gf_opt),
    "dis_insns": len(dis["instructions"]),
    "dis_has_source": any(i.get("source") for i in dis["instructions"]),
    "sym": sym,
    "log_annotated": log_out["annotated_text"],
}))
`);
    assert.equal(res.dem.fn, 'main::show');
    assert.equal(res.dem.ll, 'main::show');
    assert.equal(res.dem.cold, 'main::show [cold]');
    assert.equal(res.dem.inherent, 'abundance_platform_audio::LiveAudio::last_error');
    assert.equal(res.dem.closure, 'abundance_gathering::closure#4 [thin]');
    assert.equal(res.dem.left, 'a::b_c');
    assert.equal(res.dem.right, 'a_b::c');
    assert.equal(res.dem.impl, '<type#fda1f0f6 as clone::Clone>::clone');
    assert.equal(res.r_show.exact, true);
    assert.equal(res.r_show.matches[0].symbol, 'f_4_main_show');
    assert.ok(res.gf_opt_count > 0, 'expected non-empty grail_funcs in optimized Grail binary');
    assert.ok(res.dis_insns > 10);
    assert.equal(res.dis_has_source, true);
    assert.equal(res.sym[0].demangled, 'main::show');
    assert.ok(res.sym[0].line > 0);
    assert.ok(res.log_annotated.includes('main::show'));
  });

  // -------------------------------------------------------------------------
  // 5. snapshot_pid on a live child process
  // -------------------------------------------------------------------------
  test('5. snapshot_pid inspects live child /proc + GDB thread stacks non-destructively', () => {
    const child = spawn('sleep', ['30'], { stdio: 'ignore' });
    try {
      // Wait briefly so sleep reaches nanosleep
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 120);
      const snap = runPyJson(`print(json.dumps(grail_dbg.snapshot_pid(${child.pid}, attach_gdb=True, timeout=10)))`);
      assert.equal(snap.pid, child.pid);
      assert.equal(snap.thread_count, 1);
      assert.ok(['sleep_wait', 'sleeping', 'running'].includes(snap.classification), `unexpected classification: ${snap.classification}`);
      assert.equal(snap.threads[0].tid, child.pid);
      if (snap.gdb_attached) {
        assert.ok(Array.isArray(snap.threads[0].frames) && snap.threads[0].frames.length > 0);
      }
      // Verify child is still alive after detach
      assert.equal(child.exitCode, null);
    } finally {
      child.kill('SIGKILL');
    }
  });

  // -------------------------------------------------------------------------
  // 6. Pure-Python SPIR-V parser, BDA dominator auditor, spirv-val & layout cross-check
  // -------------------------------------------------------------------------
  const spvFixture = join(workDir, 'bda_fixture.spv');
  const layoutFixture = join(workDir, 'layout.json');

  test('6. SPIR-V parser, spirv-val validation, BDA auditor (all 5 patterns), layout check, spirv-dis', () => {
    const res = runPyJson(`
import struct

def spv_str(s):
    b = s.encode("utf-8") + b"\\x00"
    while len(b) % 4 != 0:
        b += b"\\x00"
    return list(struct.unpack(f"<{len(b)//4}I", b))

def inst(op, *ops):
    return [((1 + len(ops)) << 16) | op, *ops]

words = []
(
    id_void, id_fn_ty, id_bool, id_u32, id_i32, id_u64,
    id_v3u32, id_ptr_in_v3u32, id_gl_gid,
    id_push_struct, id_ptr_pc_struct, id_pc_var,
    id_ptr_pc_u64, id_ptr_psb_u32,
    id_i32_0, id_i32_1, id_i32_2, id_i32_3, id_i32_4,
    id_u32_0, id_u32_1, id_u32_42,
    id_u64_0, id_u64_7,
    id_main, id_bb_entry,
    id_gid_v, id_gid_x, id_gid_u64,
    id_p0, id_b0, id_off0, id_addr0, id_ptr0, id_val0,
    id_p1, id_b1, id_cmp1, id_bb1_then, id_bb1_merge, id_ptr1, id_val1,
    id_p2, id_b2, id_cmp2, id_bb2_bad, id_bb2_merge, id_ptr2, id_val2,
    id_p3, id_b3, id_ptr3, id_atom3,
    id_p4, id_b4, id_cmp4, id_bb4_store, id_bb4_merge, id_ptr4,
    id_bound
) = range(1, 61)

words += inst(17, 1)        # Shader
words += inst(17, 12)       # Int64
words += inst(17, 5347)     # PhysicalStorageBufferAddresses
words += inst(10, *spv_str("SPV_KHR_physical_storage_buffer"))
words += inst(14, 5348, 1)  # PhysicalStorageBuffer64 GLSL450
words += inst(15, 5, id_main, *spv_str("main"), id_gl_gid, id_pc_var)
words += inst(16, id_main, 17, 64, 1, 1)

words += inst(5, id_main, *spv_str("main"))
words += inst(5, id_push_struct, *spv_str("TestBdaPush"))
words += inst(6, id_push_struct, 0, *spv_str("buf_shift"))
words += inst(6, id_push_struct, 1, *spv_str("buf_guarded_load"))
words += inst(6, id_push_struct, 2, *spv_str("buf_inverted"))
words += inst(6, id_push_struct, 3, *spv_str("counters"))
words += inst(6, id_push_struct, 4, *spv_str("buf_guarded_store"))

words += inst(71, id_gl_gid, 11, 28)
words += inst(71, id_push_struct, 2)
for i in range(5):
    words += inst(72, id_push_struct, i, 35, i * 8)

words += inst(19, id_void)
words += inst(33, id_fn_ty, id_void)
words += inst(20, id_bool)
words += inst(21, id_u32, 32, 0)
words += inst(21, id_i32, 32, 1)
words += inst(21, id_u64, 64, 0)
words += inst(23, id_v3u32, id_u32, 3)
words += inst(32, id_ptr_in_v3u32, 1, id_v3u32)
words += inst(59, id_ptr_in_v3u32, id_gl_gid, 1)
words += inst(30, id_push_struct, id_u64, id_u64, id_u64, id_u64, id_u64)
words += inst(32, id_ptr_pc_struct, 9, id_push_struct)
words += inst(59, id_ptr_pc_struct, id_pc_var, 9)
words += inst(32, id_ptr_pc_u64, 9, id_u64)
words += inst(32, id_ptr_psb_u32, 5349, id_u32)

words += inst(43, id_i32, id_i32_0, 0)
words += inst(43, id_i32, id_i32_1, 1)
words += inst(43, id_i32, id_i32_2, 2)
words += inst(43, id_i32, id_i32_3, 3)
words += inst(43, id_i32, id_i32_4, 4)
words += inst(43, id_u32, id_u32_0, 0)
words += inst(43, id_u32, id_u32_1, 1)
words += inst(43, id_u32, id_u32_42, 42)
words += inst(43, id_u64, id_u64_0, 0, 0)
words += inst(43, id_u64, id_u64_7, 7, 0)

words += inst(54, id_void, id_main, 0, id_fn_ty)
words += inst(248, id_bb_entry)
words += inst(61, id_v3u32, id_gid_v, id_gl_gid)
words += inst(81, id_u32, id_gid_x, id_gid_v, 0)
words += inst(113, id_u64, id_gid_u64, id_gid_x)

# 1. Unguarded OpLoad with power-of-two shift stride << 7 (128 B)
words += inst(65, id_ptr_pc_u64, id_p0, id_pc_var, id_i32_0)
words += inst(61, id_u64, id_b0, id_p0)
words += inst(196, id_u64, id_off0, id_gid_u64, id_u64_7)
words += inst(128, id_u64, id_addr0, id_b0, id_off0)
words += inst(120, id_ptr_psb_u32, id_ptr0, id_addr0)
words += inst(61, id_u32, id_val0, id_ptr0, 2, 4)

# 2. Properly null-guarded OpLoad (b1 != 0)
words += inst(65, id_ptr_pc_u64, id_p1, id_pc_var, id_i32_1)
words += inst(61, id_u64, id_b1, id_p1)
words += inst(171, id_bool, id_cmp1, id_b1, id_u64_0)
words += inst(247, id_bb1_merge, 0)
words += inst(250, id_cmp1, id_bb1_then, id_bb1_merge)
words += inst(248, id_bb1_then)
words += inst(120, id_ptr_psb_u32, id_ptr1, id_b1)
words += inst(61, id_u32, id_val1, id_ptr1, 2, 4)
words += inst(249, id_bb1_merge)
words += inst(248, id_bb1_merge)

# 3. Inverted/wrong-branch guard (b2 == 0 -> load!)
words += inst(65, id_ptr_pc_u64, id_p2, id_pc_var, id_i32_2)
words += inst(61, id_u64, id_b2, id_p2)
words += inst(170, id_bool, id_cmp2, id_b2, id_u64_0)
words += inst(247, id_bb2_merge, 0)
words += inst(250, id_cmp2, id_bb2_bad, id_bb2_merge)
words += inst(248, id_bb2_bad)
words += inst(120, id_ptr_psb_u32, id_ptr2, id_b2)
words += inst(61, id_u32, id_val2, id_ptr2, 2, 4)
words += inst(249, id_bb2_merge)
words += inst(248, id_bb2_merge)

# 4. Unguarded OpAtomicIAdd
words += inst(65, id_ptr_pc_u64, id_p3, id_pc_var, id_i32_3)
words += inst(61, id_u64, id_b3, id_p3)
words += inst(120, id_ptr_psb_u32, id_ptr3, id_b3)
words += inst(234, id_u32, id_atom3, id_ptr3, id_u32_1, id_u32_0, id_u32_1)

# 5. Guarded OpStore (if b4 == 0 skip; else store)
words += inst(65, id_ptr_pc_u64, id_p4, id_pc_var, id_i32_4)
words += inst(61, id_u64, id_b4, id_p4)
words += inst(170, id_bool, id_cmp4, id_b4, id_u64_0)
words += inst(247, id_bb4_merge, 0)
words += inst(250, id_cmp4, id_bb4_merge, id_bb4_store)
words += inst(248, id_bb4_store)
words += inst(120, id_ptr_psb_u32, id_ptr4, id_b4)
words += inst(62, id_ptr4, id_u32_42, 2, 4)
words += inst(249, id_bb4_merge)
words += inst(248, id_bb4_merge)

words += inst(253)
words += inst(56)
header = [0x07230203, 0x00010500, 0, id_bound, 0]
with open(${JSON.stringify(spvFixture)}, "wb") as f:
    f.write(struct.pack(f"<{len(header)+len(words)}I", *(header + words)))

layout_ok = {
    "structs": [
        {
            "name": "TestBdaPush",
            "size": 40,
            "alignment": 8,
            "members": [
                {"name": "buf_shift", "offset": 0, "size": 8},
                {"name": "buf_guarded_load", "offset": 8, "size": 8},
                {"name": "buf_inverted", "offset": 16, "size": 8},
                {"name": "counters", "offset": 24, "size": 8},
                {"name": "buf_guarded_store", "offset": 32, "size": 8},
            ],
        }
    ],
    "buffers": [
        {"name": "GpuTileRecord", "size": 128, "alignment": 8, "members": []},
        {"name": "GpuInstance", "size": 64, "alignment": 8, "members": []},
        {"name": "GpuSmallTag", "size": 20, "alignment": 4, "members": []},
    ],
}
with open(${JSON.stringify(layoutFixture)}, "w") as f:
    json.dump(layout_ok, f)

layout_bad = {
    "structs": [
        {
            "name": "TestBdaPush",
            "size": 40,
            "members": [{"name": "counters", "offset": 28, "size": 8}],
        }
    ]
}

info = grail_dbg.inspect_spirv(${JSON.stringify(spvFixture)})
bda = grail_dbg.audit_bda(${JSON.stringify(spvFixture)}, layout_json=${JSON.stringify(layoutFixture)})
chk_ok = grail_dbg.check_spirv_layout(${JSON.stringify(spvFixture)}, layout_json=${JSON.stringify(layoutFixture)})
chk_bad = grail_dbg.check_spirv_layout(${JSON.stringify(spvFixture)}, layout_json=layout_bad)
dis = grail_dbg.disasm_spirv(${JSON.stringify(spvFixture)}, filter_regex="OpAtomicIAdd|OpShiftLeftLogical")
print(json.dumps({"info": info, "bda": bda, "chk_ok": chk_ok, "chk_bad": chk_bad, "dis": dis}))
`);
    assert.equal(res.info.version, '1.5');
    assert.equal(res.info.physical_storage_buffer, true);
    assert.deepEqual(res.info.entry_points[0].local_size, [64, 1, 1]);
    assert.equal(res.info.push_constants[0].size, 40);

    // Must pass spirv-val cleanly!
    assert.equal(res.chk_ok.spirv_val_ok, true, `spirv-val failed: ${res.chk_ok.spirv_val_output}`);
    assert.equal(res.chk_ok.ok, true);
    assert.equal(res.chk_bad.ok, false);
    assert.ok(res.chk_bad.mismatches.some(m => m.issue === 'offset_mismatch' && m.member === 'counters'));

    // Verify all 5 BDA cases
    const acc = res.bda.accesses;
    assert.equal(acc.length, 5);
    assert.equal(res.bda.guarded_count, 2);
    assert.equal(res.bda.unguarded_count, 3);
    assert.equal(res.bda.inverted_guard_count, 1);

    const byOrigin = Object.fromEntries(acc.map(a => [a.origin, a]));
    assert.equal(byOrigin['TestBdaPush.buf_shift'].op, 'load');
    assert.equal(byOrigin['TestBdaPush.buf_shift'].stride, 128);
    assert.equal(byOrigin['TestBdaPush.buf_shift'].guarded, false);
    assert.equal(byOrigin['TestBdaPush.buf_shift'].guard_kind, 'unguarded');

    assert.equal(byOrigin['TestBdaPush.buf_guarded_load'].op, 'load');
    assert.equal(byOrigin['TestBdaPush.buf_guarded_load'].guarded, true);
    assert.equal(byOrigin['TestBdaPush.buf_guarded_load'].guard_kind, 'branch_neq_zero');

    assert.equal(byOrigin['TestBdaPush.buf_inverted'].op, 'load');
    assert.equal(byOrigin['TestBdaPush.buf_inverted'].guarded, false);
    assert.equal(byOrigin['TestBdaPush.buf_inverted'].guard_kind, 'inverted_guard');

    assert.equal(byOrigin['TestBdaPush.counters'].op, 'atomic_iadd');
    assert.equal(byOrigin['TestBdaPush.counters'].guarded, false);

    assert.equal(byOrigin['TestBdaPush.buf_guarded_store'].op, 'store');
    assert.equal(byOrigin['TestBdaPush.buf_guarded_store'].guarded, true);
    assert.equal(byOrigin['TestBdaPush.buf_guarded_store'].guard_kind, 'branch_eq_zero_else');

    assert.equal(res.dis.matched_lines, 2);
  });

  // -------------------------------------------------------------------------
  // 7. triage_gpu_fault on realistic AMDGPU + RADV log + layout.json
  // -------------------------------------------------------------------------
  test('7. triage_gpu_fault decodes AMDGPU TCP read fault, near-null BDA range, and suspect ranking', () => {
    const sampleLog = `
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0: [gfxhub] page fault (src_id:0 ring:24 vmid:7 pasid:785)
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0:  Process render-app pid 4242 thread render-app pid 4242
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0:   in page starting at address 0x0000000000013000 from client 10
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0: GCVM_L2_PROTECTION_FAULT_STATUS:0x00701031
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0:          Faulty UTCL2 client ID: TCP (0x8)
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0:          MORE_FAULTS: 0x1
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0:          WALKER_ERROR: 0x0
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0:          PERMISSION_FAULTS: 0x3
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0:          MAPPING_ERROR: 0x0
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0:          RW: 0x0
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0: [gfxhub] page fault (src_id:0 ring:24 vmid:7 pasid:785)
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0:   in page starting at address 0x000000000001f000 from client 10
Dec 05 13:13:44 host kernel: amdgpu 0000:03:00.0: GCVM_L2_PROTECTION_FAULT_STATUS:0x00701031
Dec 05 13:13:45 host kernel: amdgpu 0000:03:00.0: ring gfx_0.0.0 timeout, signaled seq=100, emitted seq=102
radv: GPUVM fault detected at address 0x18000
vkQueueSubmit failed: VK_ERROR_DEVICE_LOST (status -4)
`;
    const logPath = join(workDir, 'gpu_fault.log');
    writeFileSync(logPath, sampleLog);

    const tr = runPyJson(`
tr = grail_dbg.triage_gpu_fault(
    log_file=${JSON.stringify(logPath)},
    layout_json=${JSON.stringify(layoutFixture)},
    spv_files=[${JSON.stringify(spvFixture)}],
)
print(json.dumps(tr))
`);
    assert.equal(tr.verdict, 'near_null_bda_fault');
    assert.equal(tr.fault_count, 3);
    assert.equal(tr.faults[0].hub, 'gfxhub');
    assert.equal(tr.faults[0].address, '0x13000');
    assert.equal(tr.faults[0].address_class, 'near_null_bda');
    assert.equal(tr.faults[0].status.client_name, 'TCP');
    assert.equal(tr.faults[0].status.rw, 'read');
    assert.deepEqual(tr.faults[0].status.permission_fault_names, ['page_not_valid', 'read_fault']);
    assert.equal(tr.faults[2].hub, 'radv');
    assert.equal(tr.faults[2].address, '0x18000');
    assert.deepEqual(tr.near_null_addresses, ['0x13000', '0x18000', '0x1f000']);
    assert.equal(tr.ring_timeouts.length, 1);
    assert.equal(tr.ring_timeouts[0].ring, 'gfx_0.0.0');
    assert.ok(tr.device_lost_events.length >= 1);
    assert.ok(tr.suspect_candidates.length > 0);
    // 128B and 64B power-of-two structs should outrank 20B non-divisible struct
    const idx128 = tr.suspect_candidates.findIndex(c => c.struct === 'GpuTileRecord');
    const idx20 = tr.suspect_candidates.findIndex(c => c.struct === 'GpuSmallTag');
    assert.ok(idx128 !== -1 && (idx20 === -1 || idx128 < idx20));
  });

  test('7b. triage_gpu_fault decodes standalone RADV stderr fault block', () => {
    const radvLog = `
radv: GPUVM fault detected at address 0x00016000.
GCVM_L2_PROTECTION_FAULT_STATUS: 0x601031
         CLIENT_ID: (TCP) 0x8
         MORE_FAULTS: 1
         WALKER_ERROR: 0
         PERMISSION_FAULTS: 3
         MAPPING_ERROR: 0
         RW: 0
terrain pool: batch submit failed: status -4
`;
    const tr = runPyJson(`
tr = grail_dbg.triage_gpu_fault(
    log_text=${JSON.stringify(radvLog)},
    layout_json=${JSON.stringify(layoutFixture)},
    spv_files=[${JSON.stringify(spvFixture)}],
)
print(json.dumps(tr))
`);
    assert.equal(tr.verdict, 'near_null_bda_fault');
    assert.equal(tr.fault_count, 1);
    assert.equal(tr.faults[0].hub, 'radv');
    assert.equal(tr.faults[0].address, '0x16000');
    assert.equal(tr.faults[0].status.client_name, 'TCP');
    assert.equal(tr.faults[0].status.client_id, 8);
    assert.equal(tr.faults[0].status.rw, 'read');
    assert.equal(tr.faults[0].status.more_faults, true);
    assert.deepEqual(tr.faults[0].status.permission_fault_names, ['page_not_valid', 'read_fault']);
    assert.equal(tr.device_lost_events.length, 1);
  });

  // -------------------------------------------------------------------------
  // 8. CLI `--json` round-trip tests via `tools/grail-dbg` & `python3 -m grail_dbg`
  // -------------------------------------------------------------------------
  test('8. CLI --json round-trips via tools/grail-dbg and python3 -m grail_dbg', () => {
    const syms = JSON.parse(ok([grailDbgCli, '--json', 'symbols', debugMembersBin, 'main::show', '--resolve']).stdout);
    assert.equal(syms.exact, true);
    assert.equal(syms.matches[0].symbol, 'f_4_main_show');

    const dis = JSON.parse(ok([grailDbgCli, 'disasm', debugMembersBin, 'main::show', '--max-insns', '20', '--json']).stdout);
    assert.equal(dis.demangled, 'main::show');
    assert.ok(dis.instructions.length > 0);

    const ly = JSON.parse(ok([grailDbgCli, 'layout', debugMembersBin, 'Outer', '--json']).stdout);
    assert.equal(ly[0].name, 'Outer');
    assert.equal(ly[0].size, 56);

    const insp = JSON.parse(ok([grailDbgCli, 'inspect', debugMembersBin, 'debug_members.grl:18', '--json']).stdout);
    assert.equal(insp.hits[0].args.s.text, 'hello debugger');

    const spvInfo = JSON.parse(ok([grailDbgCli, 'spirv-info', spvFixture, '--json']).stdout);
    assert.equal(spvInfo.physical_storage_buffer, true);

    const spvBda = JSON.parse(ok([grailDbgCli, 'spirv-bda', spvFixture, '--layout', layoutFixture, '--json']).stdout);
    assert.equal(spvBda.total_bda_accesses, 5);
    assert.equal(spvBda.inverted_guard_count, 1);

    const spvChk = JSON.parse(ok([grailDbgCli, 'spirv-check', spvFixture, '--layout', layoutFixture, '--json']).stdout);
    assert.equal(spvChk.ok, true);

    const gpuF = JSON.parse(
      ok([grailDbgCli, 'gpu-fault', '--log', join(workDir, 'gpu_fault.log'), '--layout', layoutFixture, '--json']).stdout,
    );
    assert.equal(gpuF.verdict, 'near_null_bda_fault');

    // python3 -m grail_dbg round-trip
    const modCheck = JSON.parse(
      ok(['python3', '-m', 'grail_dbg', 'spirv-info', spvFixture, '--json'], {
        env: { ...process.env, PYTHONPATH: join(root, 'tools') },
      }).stdout,
    );
    assert.equal(modCheck.version, '1.5');
  });

  console.log(`\nPASS  all ${passed} grail_dbg tests passed`);
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
