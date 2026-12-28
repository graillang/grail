// bun test tools/gate4.test.mjs — exercise the actual launcher in a private
// miniature tree; never call a compiler or write into a real run directory.
import { test, expect } from 'bun:test';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { schedule } from './gate4.mjs';

const read = path => readFileSync(path, 'utf8');
const sha = data => createHash('sha256').update(data).digest('hex');

// Contract double: even exit 0 and superficially good JSON must not suffice.
const fake = `
import { readFileSync, writeFileSync } from 'node:fs';
const arg = flag => process.argv[process.argv.indexOf('--' + flag) + 1];
const half = n => ({ total: +n, passed: +n, failed: 0 });
const result = {
  hostTarget: { x64: 'x86_64', arm64: 'aarch64', riscv64: 'riscv64' }[process.arch],
  grail: arg('grail'), modes: arg('modes'), batch: +arg('batch'), elapsedSec: 1,
  paired: true, requireCode: !process.argv.includes('--no-require-code'), seed: +arg('seed'), startIndex: +arg('start-index'),
  valid: half(arg('count')), invalid: half(arg('invalid')), distinctFindings: [],
};
if (process.env.GRAIL_COMPILER !== result.grail || process.env.GRAIL_HOME + '/grail' !== result.grail) process.exit(2);
const fault = readFileSync('fault', 'utf8');
if (fault === 'fallback') console.error('[batch 0] fallback to single-case isolation');
if (fault === 'isolation') console.error('[batch 0] valid_diff in interp; isolating 16 cases');
if (fault === 'no-output') process.exit(0);
if (fault.startsWith('{')) Object.assign(result, JSON.parse(fault));
writeFileSync(arg('json'), JSON.stringify(result));
if (fault === 'exit' && result.startIndex > 0) process.exit(1);
`;

function fixture(fn) {
  const work = join(import.meta.dir, '../.work');
  mkdirSync(work, { recursive: true });
  const base = mkdtempSync(join(work, 'gate4-test-'));
  const dir = join(base, 'state'), tools = join(base, 'tools'), compiler = join(base, 'binary');
  const put = (path, data) => writeFileSync(join(base, path), data);
  try {
    for (const name of ['tools', 'compiler', 'lib']) mkdirSync(join(base, name));
    for (const name of ['gate4.sh', 'gate4.mjs']) copyFileSync(join(import.meta.dir, name), join(tools, name));
    for (const name of ['tools/native.mjs', 'tools/asm-oracle.mjs', 'lib/core.grl', 'compiler/runtime.grl', 'compiler/os-linux.grl']) put(name, name);
    put('tools/fuzz-differential.mjs', fake);
    put('binary', 'one');
    chmodSync(compiler, 0o755);
    function run(fault = '', options = {}, lock = false) {
      put('fault', typeof fault === 'string' ? fault : JSON.stringify(fault));
      const cmd = ['bash', join(tools, 'gate4.sh')];
      const res = Bun.spawnSync(lock ? ['flock', dir, ...cmd] : cmd, {
        cwd: base, env: { PATH: process.env.PATH, HOME: process.env.HOME, SDL_AUDIODRIVER: 'dummy',
          GATE4_COMPILER: compiler, GATE4_COMPILER_SHA256: sha('one'), GATE4_DIR: dir, GATE4_TARGET: '544', ...options },
      });
      return res.exitCode === 0 ? 'ok' : res.stderr.toString();
    }
    fn({ dir, put, run, total: () => read(join(dir, 'total')).trim() });
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}

test('reject incomplete or mismatched rounds, even on exit 0', () => fixture(({ run, total, dir }) => {
  for (const bad of [
    { modes: 'fast' }, { seed: 700002 }, { startIndex: 256 }, { requireCode: false }, { batch: 1 }, { grail: 'other' },
    { valid: { total: 255, passed: 255, failed: 0 } }, { invalid: { total: 256, passed: 255, failed: 1 } },
    { paired: false }, { paired: null }, { distinctFindings: null }, { distinctFindings: [{}] }, 'no-output', 'fallback', 'isolation',
  ]) {
    expect(run(bad)).toContain('round=1');
    expect(total()).toBe('0');
  }
  expect(readdirSync(join(dir, 'logs'))).toEqual([]);
}));

test('commit only successful rounds, retry same tail, revalidate on restart', () => fixture(({ run, put, total, dir }) => {
  expect(run('exit')).toContain('round=2 seed=700002 start=256 count=16');
  expect(total()).toBe('512');
  const first = read(join(dir, 'logs/round_1.json'));
  put('state/total', '544\n'); // bogus completion cannot skip the failed round
  expect(run('no-output')).toContain('round=2');
  expect(total()).toBe('512');
  expect(run()).toBe('ok');
  expect(total()).toBe('544');
  expect(read(join(dir, 'progress.txt'))).toContain('RETRY round=2');
  put('state/total', '512\n'); // crash after the last receipt rename
  expect(run('no-output')).toBe('ok');
  expect(total()).toBe('544');
  expect(read(join(dir, 'logs/round_1.json'))).toBe(first);
  expect(readdirSync(dir).filter(name => name.startsWith('attempt-'))).toHaveLength(2);
  const last = JSON.parse(read(join(dir, 'logs/round_2.json')));
  put('state/logs/round_2.json', JSON.stringify({ ...last, modes: 'fast' }));
  expect(run()).toContain('wrong modes');
  put('state/logs/round_2.json', JSON.stringify({ ...last, valid: JSON.parse(first).valid }));
  expect(run()).toContain('incomplete valid');
  put('state/logs/round_2.json', first);
  expect(run()).toContain('wrong seed');
}));

test('reject second writer, legacy totals, changed inputs and corrupt snapshot', () => fixture(({ dir, run, put }) => {
  mkdirSync(dir);
  expect(run('', {}, true)).toContain('cannot lock');
  put('state/total', '512\n');
  expect(run()).toContain('untrusted old state');
  rmSync(join(dir, 'total'));
  expect(run()).toBe('ok');
  expect(run('', { GATE4_TARGET: '512' })).toContain('pin or schedule changed');
  put('binary', 'two');
  expect(run()).toContain('SHA256 mismatch');
  expect(run('', { GATE4_COMPILER_SHA256: sha('two') })).toContain('pin or schedule changed');
  put('binary', 'one');
  put('lib/core.grl', 'different');
  expect(run()).toContain('pin or schedule changed');
  put('lib/core.grl', 'lib/core.grl');
  put('tools/fuzz-differential.mjs', fake + '\n');
  expect(run()).toContain('pin or schedule changed');
  put('tools/fuzz-differential.mjs', fake);
  put('state/pin/runtime.grl', 'shadow');
  expect(run()).toContain('unexpected installed runtime');
  rmSync(join(dir, 'pin/runtime.grl'));
  chmodSync(join(dir, 'pin/grail'), 0o755);
  put('state/pin/grail', 'bad');
  expect(run()).toContain('frozen compiler');
}));

test('batch size is explicit and pinned; no single-case downgrade', () => fixture(({ run, dir }) => {
  expect(run('', { GATE4_BATCH: '1' })).toContain('GATE4_BATCH must be');
  const options = { GATE4_BATCH: '8', GATE4_TARGET: '16' };
  expect(run('', options)).toBe('ok');
  expect(JSON.parse(read(join(dir, 'logs/round_1.json'))).batch).toBe(8);
  expect(run('', { ...options, GATE4_BATCH: '4' })).toContain('pin or schedule changed');
}));

test('production schedule only: exact tail, disjoint indices and PRNG states', () => {
  const states = new Set();
  let end = 0;
  const rounds = schedule(100_000);
  expect(rounds).toHaveLength(196);
  expect(rounds.at(-1).count).toBe(80);
  for (const { startIndex, seed, count } of rounds) {
    expect(startIndex).toBe(end);
    expect(count % 16).toBe(0);
    end += count;
    for (let index = startIndex; index < end; index++) {
      for (const salt of [0x1111, 0x2222]) {
        states.add((Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35) ^ Math.imul(index + 1, 0x27d4eb2d)) >>> 0);
      }
    }
  }
  expect(end).toBe(50_000);
  expect(states.size).toBe(100_000);
});

test('target cap enforces owner 100,000 maximum', () => fixture(({ run }) => {
  expect(run('', { GATE4_TARGET: '100032' })).toContain('up to 100000');
}));
