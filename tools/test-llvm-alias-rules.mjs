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
    'fn main() {',
    '    mut v := []u64();',
    '    for i in 100 { v.push(i); }',
    '    mut b := []u8();',
    '    for i in 100 { b.push((i & 255).u8()); }',
    '    println(f"{v.len()} {b.len()}");',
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
  console.log('llvm-alias-rules: OK (rt_free noinline, 0 allocator !tbaa, noalias alloc returns, safe grow helpers)');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
