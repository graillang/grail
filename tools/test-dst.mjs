#!/usr/bin/env bun
// Wave 0c DST verification runner:
// 1. Builds tests/dst/borg_dst_test.grl (native dev + LLVM release) with --deny-warnings.
// 2. Verifies 100% byte-identical replay under GRAIL_TEST_SCHED_SEED across repeated runs.
// 3. Verifies scheduler trace recording & exact replay (GRAIL_TEST_SCHED_TRACE/REPLAY).
// 4. Verifies native dev and LLVM release produce identical deterministic traces for the same seed.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildCompiler } from './native.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'tests', 'dst', 'borg_dst_test.grl');

function runCmd(bin, args, envExtra) {
  const res = spawnSync(bin, args, {
    encoding: 'utf8',
    env: { ...process.env, GRAIL_HOME: ROOT, ...envExtra },
    timeout: 120000,
  });
  if (res.status !== 0) {
    throw new Error(
      `command failed (status=${res.status}, signal=${res.signal}): ${bin} ${args.join(' ')}\nstdout:\n${res.stdout}\nstderr:\n${res.stderr}`
    );
  }
  return res.stdout.trim();
}

const compiler = process.env.GRAIL_BIN || buildCompiler();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'grail-dst-'));

try {
  const nativeBin = path.join(tmp, 'borg_dst_native');
  const llvmBin = path.join(tmp, 'borg_dst_llvm');

  console.log('[dst] building native binary...');
  runCmd(compiler, ['build', '--deny-warnings', '-o', nativeBin, SRC], {});

  console.log('[dst] building llvm release binary...');
  runCmd(compiler, ['build', '--release', '--deny-warnings', '-o', llvmBin, SRC], {});

  // Verify deterministic replay for multiple seeds on native.
  const seeds = ['42', '1337', '999983'];
  const outputs = {};
  for (const seed of seeds) {
    const t0 = Date.now();
    const out1 = runCmd(nativeBin, [], { GRAIL_TEST_SCHED_SEED: seed, GRAIL_TEST_SCHED_STEPS: '500000' });
    const dt = Date.now() - t0;
    const out2 = runCmd(nativeBin, [], { GRAIL_TEST_SCHED_SEED: seed, GRAIL_TEST_SCHED_STEPS: '500000' });
    if (out1 !== out2) {
      throw new Error(`NON-DETERMINISM on seed ${seed}:\nrun1: ${out1}\nrun2: ${out2}`);
    }
    outputs[seed] = out1;
    console.log(`[dst] seed=${seed} replay-identical (${dt}ms wall): ${out1}`);
  }

  // Verify different seeds explore distinct paths (distinct digests).
  if (outputs['42'] === outputs['1337']) {
    throw new Error('Expected distinct traces for distinct seeds 42 and 1337');
  }

  // Verify Native == LLVM byte-identical DST output on seed 42.
  const llvmOut = runCmd(llvmBin, [], { GRAIL_TEST_SCHED_SEED: '42', GRAIL_TEST_SCHED_STEPS: '500000' });
  if (llvmOut !== outputs['42']) {
    throw new Error(`Native vs LLVM DST divergence on seed 42:\nnative: ${outputs['42']}\nllvm:   ${llvmOut}`);
  }
  console.log('[dst] native == llvm byte-identical on seed=42');

  // Verify GRAIL_TEST_SCHED_TRACE + GRAIL_TEST_SCHED_REPLAY exact replay.
  const tracePath = path.join(tmp, 'sched.trace');
  const traced = runCmd(nativeBin, [], {
    GRAIL_TEST_SCHED_SEED: '42',
    GRAIL_TEST_SCHED_STEPS: '500000',
    GRAIL_TEST_SCHED_TRACE: tracePath,
  });
  const traceLines = fs.readFileSync(tracePath, 'utf8').trim().split('\n').length;
  const replayed = runCmd(nativeBin, [], {
    GRAIL_TEST_SCHED_SEED: '42',
    GRAIL_TEST_SCHED_STEPS: '500000',
    GRAIL_TEST_SCHED_REPLAY: tracePath,
  });
  if (traced !== outputs['42'] || replayed !== outputs['42']) {
    throw new Error(`Trace/replay output mismatch:\nbase:   ${outputs['42']}\ntrace:  ${traced}\nreplay: ${replayed}`);
  }
  console.log(`[dst] GRAIL_TEST_SCHED_TRACE + REPLAY exact match (${traceLines} dispatches)`);
  console.log('[dst] ALL PASSED');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
