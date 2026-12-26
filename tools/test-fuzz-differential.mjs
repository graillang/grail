// Synthetic compiler faults must never advance the Phase 9 evidence counter.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

import { pairedCase } from './fuzz-differential.mjs';

// Reconstruct each mutation from the *positive* source. Cover every
// generator family and class; in particular, visibility edits the helper,
// but the diagnostic must point at the unchanged main module.
const edits = {
  type: ['E0004', i => [`gate_probe_${i}: u64 = ${256 + i}`, `gate_probe_${i}: u64 = false`]],
  size: ['E0015', i => [`gate_probe_${i}: u64`, `gate_probe_${i}: u8`]],
  effect: ['E6221', i => [`fn gate_probe_${i}()`, `$no_alloc fn gate_probe_${i}()`]],
  borrow: ['E0008', i => [`_ := gate_probe_${i}_p.*`, `gate_probe_${i}.push(1); _ := gate_probe_${i}_p.*`]],
  must_use: ['E6200', i => [`_ := gate_probe_${i}() ?? 0;`, `gate_probe_${i}();`]],
  visibility: ['E0002', i => [`pub fn gate_probe_${i}()`, `fn gate_probe_${i}()`, `helper::gate_probe_${i}()`]],
};
const seen = new Set();
for (let i = 0; i < 28 * 6; i++) {
  const { valid, invalid } = pairedCase(701000, i);
  const [code, edit] = edits[invalid.cls];
  const [before, after, site = after] = edit(i);
  const file = invalid.cls === 'visibility' ? 'helper.grl' : 'main.grl';
  const src = valid.files[file];
  assert.equal(src.split(before).length, 2);
  assert.deepEqual(invalid.files, { ...valid.files, [file]: src.replace(before, () => after) });
  assert.equal(invalid.code, code);
  assert.ok(invalid.files['main.grl'].split('\n')[invalid.line - 1].includes(site));
  seen.add(`${valid.family}:${invalid.cls}`);
}
assert.equal(seen.size, 28 * 6);

const dir = mkdtempSync(join(tmpdir(), 'grail-fuzz-controls-'));
const compiler = join(dir, 'compiler');
const script = join(import.meta.dirname, 'fuzz-differential.mjs');
try {
  // Refuse only the batch, drop a marker everywhere, or diverge only on
  // the second release build. Individual replays otherwise always succeed.
  writeFileSync(compiler, `#!/bin/sh
set -eu
if [ "$1" = check ]; then
  if [ "$FAULT" = negative-store ]; then
    echo "$GRAIL_CACHE_DIR|$PWD" >> "$TRACE"
    code=E0004
    if grep -q 'gate_probe_1: u8' main.grl; then code=E0015; fi
    line=$(awk '/gate_probe_0: u64 = false|gate_probe_1: u8/ {print NR; exit}' main.grl)
    file=$PWD/main.grl
    if [ "$CACHED_FAULT" = stale ] && [ "$code" = E0015 ]; then file=$PWD/../inv_0/main.grl; fi
    if [ "$CACHED_FAULT" = accept-control ] && [ -z "$line" ]; then exit 0; fi
    echo "error[$code]: test" >&2
    echo " --> $file:$line:1" >&2
    exit 1
  fi
  if [ "$FAULT" = split-diagnostic ] || [ "$FAULT" = missing-column ]; then
    line=$(awk '/gate_probe_0: u64 = false/ {print NR; exit}' main.grl)
    echo 'error[E0004]: test' >&2
    if [ -z "$line" ]; then exit 1; fi
    if [ "$FAULT" = split-diagnostic ]; then
      echo 'error[E0008]: unrelated' >&2
      echo " --> $PWD/main.grl:$line:1" >&2
    else
      echo " --> $PWD/main.grl:$line:" >&2
    fi
    exit 1
  fi
  if [ "$FAULT" = wrong-code ] || [ "$FAULT" = wrong-line ]; then
    code=E0004
    line=$(awk '/gate_probe_0: u64 = false/ {print NR; exit}' main.grl)
    if [ -n "$line" ]; then
      if [ "$FAULT" = wrong-code ]; then code=E6200; else line=999; fi
    fi
    echo "error[$code]: test" >&2
    echo " --> $PWD/main.grl:$line:1" >&2
    if [ "$FAULT" = wrong-line ]; then
      echo "error[E0008]: unrelated" >&2
      echo " --> $PWD/main.grl:$(awk '/gate_probe_0: u64 = false/ {print NR; exit}' main.grl):1" >&2
    fi
    exit 1
  fi
  if [ "$2" = --interface ]; then
    echo v1 > "$3/interfaces.manifest"
    for src in *.grl; do
      [ "$FAULT" != no-iface ] || continue
      echo content > "$3/\${src%.grl}.iface"
    done
  fi
  if [ "$FAULT" = batch ] && [ -f c_12.grl ]; then echo 'synthetic refusal' >&2; exit 1; fi
  exit 0
fi
output() {
  if [ -f c_12.grl ]; then
    echo '===CASE 12==='
    if [ "$FAULT" != missing ]; then echo '===CASE 13==='; fi
  fi
  echo ok
}
if [ "$1" = run ]; then output; exit 0; fi
[ "$1" = build ]
release=0
client=0
while [ "$1" != -o ]; do
  if [ "$1" = --release ]; then release=1; fi
  if [ "$1" = --interface ]; then
    test -s "$2/main.iface"
    if [ "$FAULT" = bad-link ]; then exit 1; fi
    client=1
  fi
  shift
done
bin=$2
mkdir -p "$GRAIL_CACHE_DIR"
if [ "$FAULT" != no-report ]; then
  if [ -f "$GRAIL_CACHE_DIR/built" ] && [ "$FAULT" != recompile ]; then
    echo 'grail: cache: 12 hit, 0 miss; image linked'
  else
    echo 'grail: cache: 2 hit, 12 miss (runtime, core, main, helper, c_12, c_13, h_12, h_13, core, scalar, main, helper); image linked'
  fi
fi
{
  echo '#!/bin/sh'
  if [ "$FAULT" = wrong-client ] && [ "$client" = 1 ]; then
    echo 'echo wrong'
  elif [ "$FAULT" = warm ] && [ "$release" = 1 ] && [ -f "$GRAIL_CACHE_DIR/built" ]; then
    echo 'echo wrong'
  else
    echo "echo '$(output)'"
  fi
} > "$bin"
chmod +x "$bin"
touch "$GRAIL_CACHE_DIR/built"
`, { mode: 0o755 });

  function run(fault, batch, failure) {
    const name = `${fault}-${batch}`;
    const report = join(dir, `${name}.json`);
    const saved = join(dir, name);
    const result = spawnSync(process.execPath, [script, '--grail', compiler, '--batch', String(batch),
      '--seed', '137', '--start-index', '12', '--count', '2', '--invalid', '0', '--modes', 'all',
      '--json', report, '--keep-failures', saved], { env: { ...process.env, FAULT: fault, TMPDIR: dir }, encoding: 'utf8' });
    const log = result.stdout + result.stderr;
    assert.equal(result.status, failure ? 1 : 0, log);
    const summary = JSON.parse(readFileSync(report, 'utf8'));
    assert.equal(summary.valid.total, 2);
    assert.equal(summary.valid.passed, failure ? 0 : 2, log);
    assert.equal(summary.valid.failed, failure ? 2 : 0, log);
    assert.equal(summary.startIndex, 12);
    assert.equal(summary.requireCode, true);
    assert.equal(summary.batch, batch);
    if (!failure) return assert.deepEqual(summary.distinctFindings, []);
    assert.match(JSON.stringify(summary.distinctFindings), failure);
    if (batch > 1) {
      const sample = readdirSync(saved).find(f => f.includes('_batch_'));
      const path = join(saved, sample);
      assert.deepEqual(JSON.parse(readFileSync(join(path, 'failure.json'), 'utf8')).indices, [12, 13]);
      assert.match(readFileSync(join(path, 'main.grl'), 'utf8'), /c_13::run/);
    }
  }
  run('none', 2);
  run('no-report', 2, /valid_cache_report/);
  run('recompile', 2, /valid_cache_warm/);
  run('no-iface', 2, /valid_iface_missing/);
  run('bad-link', 2, /iface-link/);
  run('wrong-client', 1, /iface-run/);
  run('wrong-client', 2, /iface-run/);
  run('batch', 2, /valid_check_fail/);
  run('missing', 2, /valid_missing_cases/);
  run('warm', 2, /llvm-release-warm/);
  run('warm', 1, /llvm-release-warm/);
  for (const fault of ['wrong-code', 'wrong-line', 'split-diagnostic', 'missing-column']) {
    const result = spawnSync(process.execPath, [script, '--grail', compiler, '--only', 'invalid:0'],
      { env: { ...process.env, FAULT: fault, TMPDIR: dir }, encoding: 'utf8' });
    assert.equal(result.status, 1, `${fault} was credited`);
    assert.match(result.stdout, /invalid_wrong_diagnostic/);
  }
  // Two pairs: four independent compiler calls and source directories, but
  // no need to recheck the same clean standard library four times.
  const trace = join(dir, 'checks');
  function runNegatives(fault) {
    return spawnSync(process.execPath, [script, '--grail', compiler, '--count', '0', '--invalid', '2', '--jobs', '1'],
      { env: { ...process.env, FAULT: 'negative-store', CACHED_FAULT: fault, TRACE: trace, TMPDIR: dir }, encoding: 'utf8' });
  }
  const negatives = runNegatives('none');
  assert.equal(negatives.status, 0, negatives.stdout + negatives.stderr);
  const calls = readFileSync(trace, 'utf8').trim().split('\n').map(s => s.split('|'));
  assert.equal(calls.length, 4);
  assert.equal(new Set(calls.map(([store]) => store)).size, 1, 'one store per negative pool');
  assert.equal(new Set(calls.map(([, cwd]) => cwd)).size, 4, 'fresh source for every negative');
  for (const [fault, kind] of [['stale', /invalid_wrong_diagnostic/], ['accept-control', /invalid_accepted/]]) {
    const result = runNegatives(fault);
    assert.equal(result.status, 1);
    assert.match(result.stdout, kind);
  }
  // A pair and its control can fail in the same class at the same index.
  // Neither reproducer may replace the other (or an earlier run's).
  const rejected = join(dir, 'accepted-invalid');
  for (const n of [1, 2]) {
    const result = spawnSync(process.execPath, [script, '--grail', compiler, '--only', 'invalid:0', '--keep-failures', rejected],
      { env: { ...process.env, FAULT: 'none', TMPDIR: dir }, encoding: 'utf8' });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    const sources = readdirSync(rejected).map(name => readFileSync(join(rejected, name, 'main.grl'), 'utf8'));
    assert.equal(sources.length, 2 * n, 'preserve both negative failures');
    assert.equal(sources.filter(src => src.includes('gate_probe_0')).length, n);
  }
  console.log('generator: 168 exact pairs, clean control, batch-only refusal, missing case, cold/warm LLVM, cache and .iface receipts, wrong code, split and malformed diagnostics, negative store OK');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
