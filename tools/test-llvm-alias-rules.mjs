#!/usr/bin/env bun
// Structural soundness regression test for LLVM alias facts (docs/design/blood-speed-dialectic/joint-decision.md):
//   1. `rt_free` and `rt_free_unlocked` must be `noinline` (and never `inlinehint`).
//   2. No allocator internal (`rt_alloc*`, `rt_free*`, `rt_slab_*`, `rt_grow*`, `rt_large_*`, `rt_tcache_*`, `rt_allocator_*`)
//      may carry `!tbaa` metadata.
//   3. Fresh allocation entry points (`rt_new`, `rt_alloc`, `rt_alloc_unzeroed`, `rt_copy`, `rt_rec`) return `noalias ptr`,
//      while reallocating growth helpers (`rt_grow_push*_slow`) are `noinline cold` without `noalias`.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCompiler, compilerEnvironment, root } from './native.mjs';

const compiler = process.env.GRAIL_TEST_COMPILER || buildCompiler();
const dir = mkdtempSync(join(tmpdir(), 'grail-alias-rules-'));
try {
  const entry = join(dir, 'main.grl');
  writeFileSync(entry, [
    'struct Mix { f: []f32, n: u32, h: []u16, u: []u32 }',
    'fn step_mix(m: &mut Mix) {',
    '    n := m.f.len();',
    '    if m.h.len() < n || m.u.len() < n { return; }',
    '    for i in n {',
    '        m.f[i] = m.f[i] + 1.5;',
    '        m.u[i] = m.u[i].wrap_add(m.n);',
    '        m.h[i] = m.h[i].wrap_add(1);',
    '    }',
    '    m.n = m.n.wrap_add(1);',
    '}',
    'fn main() {',
    '    mut v := []u64();',
    '    for i in 100 { v.push(i); }',
    '    mut b := []u8();',
    '    for i in 100 { b.push((i & 255).u8()); }',
    '    mut m := Mix { f: []f32(), n: 3, h: []u16(), u: []u32() };',
    '    for i in 32 { m.f.push(i.f32()); m.h.push(i.u16()); m.u.push(i.u32()); }',
    '    for _ in 4 { step_mix(&mut m); }',
    '    mut rows := [][]f32();',
    '    for r in 4 {',
    '        mut row := []f32();',
    '        for i in 8 { row.push((r * 8 + i).f32()); }',
    '        rows.push(row);',
    '    }',
    '    for r in rows.len() { rows[r].push(10.0); }',
    '    mut rsum: f64 = 0.0;',
    '    for r in rows.len() { for i in rows[r].len() { rsum += rows[r][i].f64(); } }',
    '    println(f"{v.len()} {b.len()} {m.f[5].i64()} {m.u[5]} {m.h[5]} {m.n} {rsum.i64()}");',
    '}',
    '',
  ].join('\n'));
  const stem = join(dir, 'out.s');
  execFileSync(compiler, [
    '--target', 'x86_64', '--backend=llvm', stem,
    entry, join(root, 'compiler/runtime.grl'), join(root, 'compiler/os-linux.grl'),
  ], { env: compilerEnvironment(), stdio: 'pipe' });

  const ir = readFileSync(`${stem}.ll`, 'utf8');
  const allocPrefixes = ['rt_alloc', 'rt_free', 'rt_slab_', 'rt_grow', 'rt_large_', 'rt_tcache_', 'rt_allocator_'];
  const defs = new Map();
  const badTbaa = [];
  let curFn = null;
  for (const line of ir.split('\n')) {
    if (line.startsWith('define ')) {
      const m = line.match(/@"([^"]+)"/);
      curFn = m ? m[1] : null;
      if (curFn) defs.set(curFn, line);
    } else if (line === '}') {
      curFn = null;
    } else if (curFn && allocPrefixes.some(p => curFn.startsWith(p)) && line.includes('!tbaa')) {
      badTbaa.push(`${curFn}: ${line.trim()}`);
    }
  }

  const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
  for (const name of ['rt_free', 'rt_free_unlocked', 'rt_free_slab_st']) {
    const d = defs.get(name) || '';
    assert(d.includes(' noinline'), `${name} must be noinline: ${d}`);
    assert(!d.includes(' inlinehint'), `${name} must not be inlinehint: ${d}`);
  }
  for (const name of ['rt_new', 'rt_new_cap', 'rt_alloc', 'rt_alloc_unzeroed', 'rt_copy', 'rt_rec']) {
    const d = defs.get(name) || '';
    assert(d.includes(' noalias ptr '), `${name} must return noalias ptr: ${d}`);
  }
  for (const name of ['rt_grow_push8_slow', 'rt_grow_push4_slow', 'rt_grow_pushb_slow', 'rt_grow_pushwk_slow']) {
    const d = defs.get(name) || '';
    assert(d.includes(' noinline cold'), `${name} must be noinline cold: ${d}`);
    assert(!d.includes('noalias'), `${name} must not have noalias return (mremap can reuse): ${d}`);
  }
  assert(badTbaa.length === 0, `allocator internals emitted !tbaa:\n${badTbaa.join('\n')}`);
  // Verify 4-byte (f32/u32) and 2-byte (u16) element loads & stores inside step_mix carry !tbaa !3.
  const stepLines = [];
  let inStep = false;
  for (const line of ir.split('\n')) {
    if (line.startsWith('define ') && line.includes('step_mix')) { inStep = true; continue; }
    if (inStep && line === '}') { inStep = false; continue; }
    if (inStep) stepLines.push(line);
  }
  const hasLoad32Elem = stepLines.some(l => l.includes('load i32,') && l.includes('!tbaa !3'));
  const hasStore32Elem = stepLines.some(l => l.includes('store i32 ') && l.includes('!tbaa !3'));
  const hasLoad16Elem = stepLines.some(l => l.includes('load i16,') && l.includes('!tbaa !3'));
  const hasStore16Elem = stepLines.some(l => l.includes('store i16 ') && l.includes('!tbaa !3'));
  assert(hasLoad32Elem && hasStore32Elem, 'step_mix must tag 4-byte element loads/stores with !tbaa !3');
  assert(hasLoad16Elem && hasStore16Elem, 'step_mix must tag 2-byte element loads/stores with !tbaa !3');
  // Also compile and run the binary to verify mixed struct/nested-vec aliasing correctness!
  const bin = join(dir, 'alias_run');
  execFileSync(compiler, ['build', '--release', '-o', bin, entry], { env: compilerEnvironment(), stdio: 'pipe' });
  const out = execFileSync(bin, [], { encoding: 'utf8' }).trim();
  // m.f[5] = 5 + 4*1.5 = 11, m.u[5] = 5 + 3+4+5+6 = 23, m.h[5] = 5 + 4 = 9, m.n = 7, rsum = sum(0..31)+40 = 496+40 = 536
  assert(out === '100 100 11 23 9 7 536', `unexpected alias test output: ${out}`);
  console.log('llvm-alias-rules: OK (rt_free noinline, 0 allocator !tbaa, 2B/4B !tbaa !3, noalias alloc returns, runtime parity)');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
