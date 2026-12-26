// Run via tools/gate4.sh. GATE4_COMPILER and GATE4_COMPILER_SHA256 are required
// even on resume. For a smoke use a separate GATE4_DIR and GATE4_TARGET=32.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  accessSync, appendFileSync, chmodSync, closeSync, constants, copyFileSync, existsSync,
  lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, renameSync,
  rmSync, writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = resolve(import.meta.dir, '..');
const hostTarget = { x64: 'x86_64', arm64: 'aarch64', riscv64: 'riscv64' }[process.arch];
const generator = 'tools/fuzz-differential.mjs';
const batch = Number(process.env.GATE4_BATCH ?? 16);
const perHalf = 256, goal = 1_000_000;

function check(ok, message) {
  if (!ok) throw new Error(message);
}

// Keep (seed,index,half) unique AND avoid aliases in makeRng's 32-bit initial
// state. Reserve both salts before accepting a seed; never skip any indices.
export function schedule(target) {
  const rounds = [], seen = new Set();
  let seed = 700000;
  for (let startIndex = 0; startIndex < target / 2; startIndex += perHalf) {
    const count = Math.min(perHalf, target / 2 - startIndex);
    for (;;) {
      const mix = Math.imul(++seed ^ 0x9e3779b9, 0x85ebca6b);
      const states = new Set();
      for (let i = startIndex; i < startIndex + count; i++) {
        const key = mix ^ Math.imul(i + 1, 0x27d4eb2d);
        for (const salt of [0x1111, 0x2222]) states.add(key ^ Math.imul(salt, 0xc2b2ae35));
      }
      check(states.size === count * 2, 'intra-round generator state collision');
      if ([...states].some(key => seen.has(key))) continue;
      for (const key of states) seen.add(key);
      break;
    }
    rounds.push({ seed, startIndex, count });
  }
  return rounds;
}

const digest = data => createHash('sha256').update(data).digest('hex');
const json = value => JSON.stringify(value, null, 2) + '\n';
const read = file => readFileSync(file, 'utf8');

// Snapshot the repo layout understood by cli.grl:home() and all imports of
// the generator. No symlinks back into a mutable worktree.
function image(base, compiler, dest) {
  function scan(path) {
    const src = join(base, path);
    const stat = lstatSync(src);
    if (stat.isDirectory()) return readdirSync(src).sort().map(name => scan(join(path, name)));
    check(stat.isFile(), `not a regular input: ${src}`);
    if (dest) {
      const to = join(dest, path);
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(src, to);
      chmodSync(to, 0o444);
    }
    return [path, digest(readFileSync(src))];
  }
  check(lstatSync(compiler).isFile(), `not a regular compiler: ${compiler}`);
  accessSync(compiler, constants.X_OK);
  const hash = digest(readFileSync(compiler));
  if (dest) {
    copyFileSync(compiler, join(dest, 'grail'));
    chmodSync(join(dest, 'grail'), 0o555);
  }
  return {
    compiler: hash,
    library: digest(json(['lib', 'compiler/runtime.grl', 'compiler/os-linux.grl'].map(scan))),
    generator: scan(generator)[1],
    imports: digest(json(['tools/native.mjs', 'tools/asm-oracle.mjs'].map(scan))),
  };
}

function validate(result, round, grail) {
  const expected = { grail, hostTarget, modes: 'all', batch, requireCode: true, paired: true, seed: round.seed, startIndex: round.startIndex };
  for (const [key, value] of Object.entries(expected)) {
    check(result[key] === value, `wrong ${key} for seed ${round.seed}: expected ${value}, got ${result[key]}`);
  }
  for (const kind of ['valid', 'invalid']) {
    const half = result[kind];
    check(half?.total === round.count && half.passed === round.count && half.failed === 0,
      `incomplete ${kind} half for seed ${round.seed}: ${JSON.stringify(half)}`);
  }
  check(Array.isArray(result.distinctFindings) && !result.distinctFindings.length, 'missing or nonempty distinctFindings');
  check(Number.isFinite(result.elapsedSec) && result.elapsedSec >= 0, 'bad elapsedSec');
}

function run(dir, source, target, jobs) {
  const pin = join(dir, 'pin'), grail = join(pin, 'grail');
  const init = !existsSync(pin);
  if (init) check(readdirSync(dir).every(n => n.startsWith('.init-')), `untrusted old state in ${dir}; use a fresh GATE4_DIR`);
  const dest = init ? mkdtempSync(join(dir, '.init-')) : undefined;
  let inputs;
  try {
    inputs = image(root, source, dest);
    check(inputs.compiler === process.env.GATE4_COMPILER_SHA256, `GATE4_COMPILER_SHA256 mismatch (got ${inputs.compiler})`);
  } catch (error) {
    if (dest) rmSync(dest, { recursive: true, force: true });
    throw error;
  }
  const manifest = json({ version: 1, ...inputs, hostTarget, target, perHalf, batch, modes: 'all', requireCode: true, paired: true });
  const runId = digest(manifest);
  if (init) {
    writeFileSync(join(dest, 'manifest.json'), manifest);
    renameSync(dest, pin);
  }
  function verifyPin() {
    check(read(join(pin, 'manifest.json')) === manifest, 'pin or schedule changed; use a fresh GATE4_DIR');
    // cli.grl prefers an installed runtime over the repo layout.
    check(!existsSync(join(pin, 'runtime.grl')), 'unexpected installed runtime in pin');
    check(json(image(pin, grail)) === json(inputs), 'frozen compiler, library or generator changed');
  }
  verifyPin();

  // Only a contiguous sequence of validated receipts counts. An attempt can
  // die at any point; the atomic receipt rename, NOT total, commits a round.
  const rounds = schedule(target);
  const logs = join(dir, 'logs');
  mkdirSync(logs, { recursive: true });
  const receipt = n => join(logs, `round_${n}.json`);
  let done = readdirSync(logs).length;
  check(done <= rounds.length, 'more receipts than rounds');
  for (let i = 0; i < done; i++) {
    const result = JSON.parse(read(receipt(i + 1)));
    check(result.runId === runId, `wrong run for round ${i + 1}`);
    validate(result, rounds[i], grail);
  }
  const progress = text => appendFileSync(join(dir, 'progress.txt'), `${text} ${new Date().toISOString()}\n`);
  const total = () => Math.min(done * perHalf * 2, target);
  function publishTotal() {
    writeFileSync(join(dir, '.total'), `${total()}\n`);
    renameSync(join(dir, '.total'), join(dir, 'total'));
  }
  publishTotal();
  console.log(`Gate 4 ${runId} ${total()}/${target} in ${dir}`);
  for (const name of readdirSync(dir)) {
    if (!name.startsWith(`attempt-${done + 1}-`)) continue;
    const notice = `RETRY round=${done + 1} prior uncommitted attempt: ${join(dir, name)}`;
    console.error(notice);
    progress(notice);
  }
  while (done < rounds.length) {
    const n = done + 1;
    const round = rounds[done];
    const { seed, startIndex, count } = round;
    const attempt = mkdtempSync(join(dir, `attempt-${n}-`));
    const out = join(attempt, 'result.json'), log = join(attempt, 'run.log');
    const label = `round=${n} seed=${seed} start=${startIndex} count=${count}`;
    try {
      const fd = openSync(log, 'wx');
      const result = spawnSync(process.execPath, [join(pin, generator), '--grail', grail,
        '--count', String(count), '--invalid', String(count), '--jobs', String(jobs),
        '--seed', String(seed), '--start-index', String(startIndex), '--modes', 'all',
        '--batch', String(batch), '--keep-failures', join(attempt, 'failures'), '--json', out], {
        cwd: root, stdio: ['ignore', fd, fd],
        env: { PATH: process.env.PATH, HOME: process.env.HOME, SDL_AUDIODRIVER: 'dummy',
          TMPDIR: attempt, GRAIL_HOME: pin, GRAIL_COMPILER: grail, GRAIL_JOBS: '1',
          GRAIL_CACHE_DIR: join(attempt, 'cache') },
      });
      closeSync(fd);
      check(!result.error && !result.signal && result.status === 0, `generator failed: ${result.error ?? result.signal ?? result.status}`);
      check(!/^\[batch \d+\].*(?:fallback to single-case|; isolating )/m.test(read(log)), 'failed batch, even if isolation passed');
      const summary = JSON.parse(read(out));
      validate(summary, round, grail);
      verifyPin();
      const pending = join(attempt, 'receipt.json');
      writeFileSync(pending, json({ ...summary, runId, jobs }));
      renameSync(pending, receipt(n));
    } catch (error) {
      progress(`FAIL ${label} total=${total()} ${attempt} ${error.message}`);
      throw new Error(`${label}: ${error.message}; see ${attempt}`);
    }
    done++;
    publishTotal();
    progress(`${total()} ${label} jobs=${jobs}`);
    rmSync(attempt, { recursive: true });
    if (total() === target) progress(`${target === goal ? 'COMPLETE' : 'SMOKE'} total=${total()}`);
  }
}

function main() {
  const env = process.env;
  check(process.argv.length === 2, 'use GATE4_* environment variables, not arguments');
  check(hostTarget && process.platform === 'linux', 'unsupported host');
  for (const key of Object.keys(env)) {
    if (key.startsWith('GATE4_')) check(['GATE4_COMPILER', 'GATE4_COMPILER_SHA256', 'GATE4_DIR', 'GATE4_TARGET', 'GATE4_BATCH', 'GATE4_JOBS'].includes(key), `unknown ${key}`);
  }
  check(env.GATE4_COMPILER && /^[a-f0-9]{64}$/.test(env.GATE4_COMPILER_SHA256 ?? ''), 'set GATE4_COMPILER and GATE4_COMPILER_SHA256');
  const target = Number(env.GATE4_TARGET ?? goal), jobs = Number(env.GATE4_JOBS ?? 16);
  check([4, 8, 16].includes(batch), 'GATE4_BATCH must be 4, 8 or 16');
  check(target > 0 && target <= goal && target % (2 * batch) === 0, `GATE4_TARGET must be a multiple of ${2 * batch} up to ${goal}`);
  check(Number.isSafeInteger(jobs) && jobs > 0 && jobs <= 16, 'GATE4_JOBS must be 1..16');
  check(target === goal || env.GATE4_DIR, 'specify a separate GATE4_DIR for smoke runs');
  const dir = resolve(root, env.GATE4_DIR ?? '.work/gate4');
  mkdirSync(dir, { recursive: true });
  // flock on the directory's open file description, held by this process
  // through init, validation, execution and publication. No stale PID file.
  const fd = openSync(dir, 'r');
  try {
    const lock = spawnSync('flock', ['-n', '0'], { stdio: [fd, 'inherit', 'inherit'] });
    check(lock.status === 0, `cannot lock ${dir} (another writer or missing flock)`);
    run(dir, resolve(root, env.GATE4_COMPILER), target, jobs);
  } finally {
    closeSync(fd);
  }
}

if (import.meta.main) {
  try { main(); } catch (error) {
    console.error(`gate4: ${error.message}`);
    process.exitCode = 1;
  }
}
