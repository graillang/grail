// Phase 7 Trust adversarial prover-soundness suite (design-completion.md L241).
// Every attack attempts to slip an out-of-bounds index, overflow, or division by zero past
// `$no_panic` via wrapping, aliasing, closures, continue-loops, shadowing, length mutations,
// row-rule off-by-one/overflow, bitmask off-by-one, or NaN float conversion.
// EVERY attack MUST be rejected at compile time (exit 1, never accepted, never crash/ICE).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const attacks = JSON.parse(readFileSync(join(root, 'tests/design-completion/prover-attacks.json'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'grail-prover-atk-'));

const failures = [];
try {
  for (const a of attacks) {
    const file = join(work, `${a.name}.grl`);
    writeFileSync(file, a.source);
    const r = spawnSync(compiler, ['check', '--no-cache', file], { encoding: 'utf8', timeout: 30_000 });
    const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
    if (r.status === 0) {
      failures.push(`UNSOUND ACCEPT ${a.name} (${a.desc})`);
    } else if (r.status !== 1 || /runtime abort|SIGSEGV|Segmentation fault|\bICE\b/.test(out)) {
      failures.push(`CRASH ${a.name} (${a.desc}): rc=${r.status} ${out.trim().slice(0, 140)}`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`prover-attacks: ${failures.length} FAILURE(S):\n  ` + failures.join('\n  '));
  process.exit(1);
}
console.log(`prover-attacks: ${attacks.length}/${attacks.length} adversarial soundness attacks rejected cleanly (0 unsound accepts, 0 crashes)`);
