// Phase 7 DAW 12-function residual-check & release-speed harness (design-completion.md L245, L247).
// Usage:
//   bun tools/bench-phase7-daw.mjs [--write-baseline] [--strict]
// Reports:
//   1. Dev `--report checks` residual check count for each of the 12 DAW kernels.
//   2. Release (`--release --report checks`) surviving check count for each of the 12 DAW kernels.
//   3. Release binary checksum (must stay deterministic) and median execution time across 3 runs.
// With `--strict` (Phase 7 closeout L245), requires 0 dev residual checks across all 12 kernels.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, buildCompiler } from './native.mjs';

const writeBaseline = process.argv.includes('--write-baseline');
const strict = process.argv.includes('--strict');
const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const src = join(root, 'tests/design-completion/phase7-daw-12.grl');
const work = mkdtempSync(join(tmpdir(), 'grail-p7-daw-'));

const TARGETS = [
  'clear', 'copy_from', 'add_scaled', 'mix_dry_wet', 'peak_abs', 'to_interleaved_f32',
  'shp_interp', 'tape_channel', 'sat_channel', 'halfband', 'ring_read_ch', 'spectrum_at',
];

const PROVED_ENTRY = new Set([
  'shp_interp', 'tape_channel', 'sat_channel', 'halfband', 'ring_read_ch', 'spectrum_at',
]);

function matchesKernelBody(fn, k) {
  if (PROVED_ENTRY.has(k)) return fn.endsWith(`_${k}.proved`);
  return fn.endsWith(`_${k}`) || fn.endsWith(`_${k}.proved`);
}

function parseDevReport(text) {
  const counts = Object.fromEntries(TARGETS.map(k => [k, 0]));
  for (const line of text.split('\n')) {
    if (!line.startsWith('  ')) continue;
    const fn = line.trim().split('\t')[0] ?? '';
    for (const k of TARGETS) {
      if (matchesKernelBody(fn, k)) counts[k]++;
    }
  }
  return counts;
}

function parseReleaseReport(text) {
  const counts = Object.fromEntries(TARGETS.map(k => [k, 0]));
  for (const line of text.split('\n')) {
    if (!line.startsWith('  ')) continue;
    const parts = line.trim().split('\t');
    const fn = parts[0] ?? '';
    const n = Number(parts[1] ?? 0);
    for (const k of TARGETS) {
      if (matchesKernelBody(fn, k)) counts[k] += n;
    }
  }
  return counts;
}

try {
  // 1. Check with 0 warnings
  const chk = spawnSync(compiler, ['check', '--no-cache', src], { encoding: 'utf8', timeout: 60_000 });
  if (chk.status !== 0) {
    console.error(`bench-phase7-daw: check failed:\n${chk.stdout}${chk.stderr}`);
    process.exit(1);
  }
  const devBin = join(work, 'daw-dev');
  const devBuild = spawnSync(compiler, ['build', src, '-o', devBin, '--report', 'checks'], { encoding: 'utf8', timeout: 120_000 });
  if (devBuild.status !== 0) {
    console.error(`bench-phase7-daw: dev build failed:\n${devBuild.stdout}${devBuild.stderr}`);
    process.exit(1);
  }
  const devCounts = parseDevReport(devBuild.stdout);
  const devTotal = Object.values(devCounts).reduce((a, b) => a + b, 0);

  const relBin = join(work, 'daw-rel');
  const relBuild = spawnSync(compiler, ['build', src, '-o', relBin, '--release', '--report', 'checks'], { encoding: 'utf8', timeout: 180_000 });
  if (relBuild.status !== 0) {
    console.error(`bench-phase7-daw: release build failed:\n${relBuild.stdout}${relBuild.stderr}`);
    process.exit(1);
  }
  const relCounts = parseReleaseReport(relBuild.stdout);
  const relTotal = Object.values(relCounts).reduce((a, b) => a + b, 0);

  // Run release binary 3 times and collect checksum + median elapsed_us
  const times = [];
  let checksum = null;
  for (let i = 0; i < 3; i++) {
    const r = spawnSync(relBin, [], { encoding: 'utf8', timeout: 60_000 });
    if (r.status !== 0) {
      console.error(`bench-phase7-daw: release run failed (${r.status}): ${r.stderr}`);
      process.exit(1);
    }
    const m = r.stdout.trim().match(/^checksum=([^\s]+)\s+elapsed_us=(\d+)$/);
    if (!m) {
      console.error(`bench-phase7-daw: unexpected stdout: ${r.stdout}`);
      process.exit(1);
    }
    if (checksum === null) checksum = m[1];
    else if (checksum !== m[1]) {
      console.error(`bench-phase7-daw: non-deterministic checksum ${checksum} vs ${m[1]}`);
      process.exit(1);
    }
    times.push(Number(m[2]));
  }
  times.sort((a, b) => a - b);
  const medianUs = times[1];

  console.log('kernel                 dev_checks  rel_checks');
  for (const k of TARGETS) {
    console.log(`${k.padEnd(22)} ${String(devCounts[k]).padStart(10)}  ${String(relCounts[k]).padStart(10)}`);
  }
  console.log(`${'TOTAL (12 kernels)'.padEnd(22)} ${String(devTotal).padStart(10)}  ${String(relTotal).padStart(10)}`);
  console.log(`release: checksum=${checksum} median_us=${medianUs} runs_us=[${times.join(', ')}]`);

  if (writeBaseline) {
    const out = {
      phase: 'pre-Phase-7 (Phase 2)',
      checksum,
      dev_checks: devCounts,
      dev_total: devTotal,
      rel_checks: relCounts,
      rel_total: relTotal,
      release_median_us: medianUs,
    };
    writeFileSync(join(root, 'tests/design-completion/phase7-daw-baseline.json'), JSON.stringify(out, null, 2) + '\n');
    console.log('wrote tests/design-completion/phase7-daw-baseline.json');
  }

  if (strict && devTotal > 0) {
    console.error(`bench-phase7-daw (--strict): expected 0 residual checks across all 12 kernels, found ${devTotal}`);
    process.exit(1);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
