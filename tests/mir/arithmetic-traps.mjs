// Linux x86-64: bun tests/mir/arithmetic-traps.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../..');
const dir = mkdtempSync(join(tmpdir(), 'grail-arithmetic-'));
const run = (binary, ...args) => spawnSync(binary, args, {
  cwd: root, encoding: 'utf8', env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' }, timeout: 90000,
});
const overflow = 'arithmetic overflow', zero = 'division by zero';
const traps = [overflow, overflow, overflow, zero, zero, overflow, overflow,
  'negative value converted to an unsigned type', overflow, zero];
try {
  for (const tier of ['mir-native', 'mir-llvm', 'native', 'release']) {
    const out = join(dir, tier);
    const mir = tier.startsWith('mir-');
    const flags = mir ? [`--backend=${tier}`, '--dump-mir'] : tier === 'release' ? ['--release'] : [];
    const file = join(import.meta.dir, 'arithmetic-traps.grl');
    const p = run(compiler, 'build', '--no-cache', '--overflow=checked', ...flags, '-o', out, file);
    assert.equal(p.status, 0, p.stdout + p.stderr);
    if (mir) {
      const dump = readFileSync(`${out}.s.mir`, 'utf8');
      for (const name of ['add', 'sub', 'mul', 'div', 'rem', 'narrow', 'shift', 'neg_to_u', 'signed_div', 'signed_rem', 'main']) {
        assert(dump.includes(`\nfn @f_4_main_${name}(`), `unexpected fallback: ${tier} ${name}`);
      }
    }
    const ok = run(out, '');
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(ok.stdout + ok.stderr, '');
    for (const [i, reason] of traps.entries()) {
      const bad = run(out, 'x'.repeat(i + 1));
      assert.equal(bad.signal, 'SIGABRT', `${tier} ${i}: ${bad.stderr}`);
      assert.equal(bad.stdout, '');
      // The legacy backends append source locations; compare the exact diagnostic line.
      assert.equal(bad.stderr.split('\n')[0], `error: ${reason}`, `${tier} ${i}: ${bad.stderr}`);
    }
    console.log(`${tier}: ok control + ${traps.length} exact arithmetic traps`);
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
