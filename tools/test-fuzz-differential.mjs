// Synthetic compiler faults must never advance the Phase 9 evidence counter.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const dir = mkdtempSync(join(tmpdir(), 'grail-fuzz-controls-'));
const compiler = join(dir, 'compiler');
const script = join(import.meta.dirname, 'fuzz-differential.mjs');
try {
  // Refuse only the batch, drop a marker everywhere, or diverge only on
  // the second release build. Individual replays otherwise always succeed.
  writeFileSync(compiler, `#!/bin/sh
set -eu
if [ "$1" = check ]; then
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
  for (const fault of ['wrong-code', 'wrong-line']) {
    const result = spawnSync(process.execPath, [script, '--grail', compiler, '--only', 'invalid:0'],
      { env: { ...process.env, FAULT: fault, TMPDIR: dir }, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /invalid_wrong_diagnostic/);
  }
  console.log('generator: clean control, batch-only refusal, missing case, cold/warm LLVM, cache and .iface receipts, wrong diagnostic code and line OK');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
