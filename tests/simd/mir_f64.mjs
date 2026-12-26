// bun tests/simd/mir_f64.mjs /absolute/path/to/grail (Linux x86-64)
// Require the SIMD functions themselves to lower: fallback can produce identical output.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const compiler = process.argv[2];
assert(compiler, 'expected compiler path');
const root = resolve(import.meta.dir, '../..');
const work = join(root, '.work');
mkdirSync(work, { recursive: true });
const dir = mkdtempSync(join(work, 'mir-f64-'));
const run = (cmd, ...args) => spawnSync(cmd, args, {
  cwd: root, encoding: 'utf8', env: { ...process.env, GRAIL_HOME: root },
});
function build(backend, name, ...flags) {
  const exe = join(dir, `${name}-${backend}`);
  const p = run(compiler, 'build', `--backend=${backend}`, '--no-cache', '--mir-stats',
    '--dump-mir', ...flags, '-o', exe, join(import.meta.dir, `${name}.grl`));
  assert.equal(p.status, 0, `${backend}: ${p.stdout}${p.stderr}`);
  return { exe, stats: p.stdout, mir: readFileSync(`${exe}.s.mir`, 'utf8') };
}
function check(backend) {
  // Check the *entire* source unit, not just the SIMD symbols. The
  // CLI also adds the standard prelude whose refinement wrappers are native.
  const unit = join(dir, `${backend}-strict.s`);
  const strict = run(compiler, `--backend=${backend}`, '--mir-stats', '--dump-mir',
    '--mir-strict', unit, join(import.meta.dir, 'mir_f64.grl'));
  assert.equal(strict.status, 0, strict.stdout + strict.stderr);
  assert.match(strict.stdout, /mir-stats: lowered=12 skipped=0/);
  const { exe, mir, stats } = build(backend, 'mir_f64');
  const skips = stats.split('\n').filter(line => line.startsWith('  skip '));
  assert.equal(skips.length, 10, stats);
  for (const line of skips) assert.match(line, /^  skip f_\d+_\.inherent_type\$[0-9a-f]+_clamp\.proved: native function ABI$/);
  const bodies = [...readFileSync(unit + '.mir', 'utf8').matchAll(/^fn @([^ (]+)\(/gm)];
  assert.equal(bodies.length, 12);
  for (const m of bodies) {
    assert(mir.includes(`\nfn @${m[1]}(`), `${m[1]} missing from full build`);
  }
  const native = backend === 'mir-native';
  const llvm = native ? null : readFileSync(`${exe}.s.ll`, 'utf8');
  const emitted = sym => native ? run('objdump', '-d', `--disassemble=${sym}`, exe).stdout
    : llvm.split(`@${sym}(`)[1].split('\n}')[0];
  for (const [fn, lanes] of [['pair', 2], ['quad', 4]]) {
    const sym = `f_4_main_${fn}`;
    const body = mir.split(`\nfn @${sym}(`)[1]?.split('\n}')[0];
    assert(body, `${sym} missing from MIR`);
    const code = emitted(sym);
    for (const op of ['add', 'sub', 'mul', 'div']) {
      assert((body.match(new RegExp(`= f${op} `, 'g')) ?? []).length >= lanes, `${sym} MIR f${op}`);
      assert.match(code, new RegExp(native ? `\\b${op}sd\\b` : `= f${op} double`), `${sym} ${backend} ${op}`);
    }

    const extrema = `f_4_main_extrema_${fn}`;
    const ops = mir.split(`\nfn @${extrema}(`)[1]?.split('\n}')[0];
    assert(ops, `${extrema} missing from MIR`);
    assert.equal(ops.match(/: bool = fcmp /g)?.length, 4 * lanes, extrema);
    assert.equal(ops.match(/: f64 = select /g)?.length, 2 * lanes, extrema);
    const lowered = emitted(extrema);
    if (native) {
      assert.match(lowered, /\bucomisd\b/);
      assert.match(lowered, /\bcmovne\b/);
    } else {
      for (const pred of ['uno', 'ogt', 'olt']) assert.match(lowered, new RegExp(`= fcmp ${pred} double`));
      assert.match(lowered, /select i1 .*, double /);
      assert.doesNotMatch(lowered, /@llvm\.(minnum|maxnum)|\b(fast|nnan|nsz)\b/);
    }
  }
  const good = run(exe, '');
  assert.equal(good.status, 0, good.stderr);
  assert.equal(good.stdout, [
    '14', '-8', '0', 'inf -inf NaN -0',
    '0 -0 / 0 -0', '3 -7 / 3 -7', '4 -5 / 8 6', 'NaN -inf / NaN inf',
    '0 -0 3 -7 / 0 -0 3 -7', 'NaN -inf 4 -5 / NaN inf 8 6',
    '1 4 6 8 10 17 19', '1 4 5 6 9', '2 2.5', '',
  ].join('\n'));
  const max = '18446744073709551615';
  for (const [i, last] of [5, 5, max, max, null, null, 6, 5, 5, max, null, null].entries()) {
    const bad = run(exe, 'x'.repeat(i + 1));
    assert.equal(bad.signal, 'SIGABRT', `${backend} case ${i + 1}: ${bad.stderr}`);
    assert(bad.stderr.includes(last === null ? 'not 16-byte aligned' : `index ${last} out of bounds`), bad.stderr);
  }
  const negative = run(compiler, `--backend=${backend}`, '--mir-stats', '--mir-strict',
    unit + '.negative.s', join(import.meta.dir, 'mir_f64_fallback.grl'));
  assert.equal(negative.status, 1, negative.stdout + negative.stderr);
  assert.match(negative.stdout, /mir-stats: lowered=2 skipped=3/);
  assert.match(negative.stdout, /error: --mir-strict: 3 function\(s\) were not lowered to MIR/);
  const fallback = build(backend, 'mir_f64_fallback');
  assert.match(fallback.mir, /^fn @f_4_main_max_pair\(/m);
  assert.match(fallback.mir, /^fn @f_4_main_main\(/m);
  for (const fn of ['reduction', 'shuffled', 'other']) {
    assert(negative.stdout.includes(`skip f_4_main_${fn}:`), negative.stdout);
    assert(fallback.stats.includes(`skip f_4_main_${fn}:`), fallback.stats);
    assert.match(fallback.mir, new RegExp(`^extern fn @f_4_main_${fn}\\(`, 'm'));
    assert.doesNotMatch(fallback.mir, new RegExp(`^fn @f_4_main_${fn}\\(`, 'm'));
  }
  const mixed = run(fallback.exe);
  assert.equal(mixed.status, 0, mixed.stderr);
  assert.equal(mixed.stdout, '14\n2\n4\n2\n');
  console.log(`${backend}: MIR f64 lanes, min/max, guards and fallback ok`);
}
try {
  for (const backend of ['mir-native', 'mir-llvm']) check(backend);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
