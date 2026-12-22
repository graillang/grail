// `grail test --reuse` (docs/design/edit-receipts.md, "Test reuse"): a passing, closed test is not
// run again while its program's definition keys, flags and toolchain hold.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const grail = buildCompiler();
const dir = mkdtempSync(join(root, '.work/test-reuse-'));
const env = { ...process.env, GRAIL_HOME: root, GRAIL_CACHE_DIR: join(dir, 'store') };
const UTIL = 'module util;\npub fn twice(x: u64) -> u64 { x * 2 }\n';
function run(extra = []) {
  const r = spawnSync(grail, ['test', '--reuse', '--json', ...extra], { cwd: dir, env, encoding: 'utf8' });
  const events = r.stdout.trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(e => e.event === 'case');
  return { status: r.status, by: Object.fromEntries(events.map(e => [e.id, e.evidence])), out: r.stdout + r.stderr };
}
let checks = 0;
try {
  mkdirSync(join(dir, 'src'));
  mkdirSync(join(dir, 'tests'));
  writeFileSync(join(dir, 'grail.toml'), '[package]\nname = "reuse"\nversion = "0.1.0"\n');
  writeFileSync(join(dir, 'src/main.grl'), 'use util;\nfn main() { println(f"{util::twice(1)}"); }\n');
  writeFileSync(join(dir, 'src/util.grl'), UTIL);
  writeFileSync(join(dir, 'tests/closed.grl'), 'use util;\nfn main() { if util::twice(21) != 42 { host::exit(1); } }\n');
  writeFileSync(join(dir, 'tests/open.grl'), 'fn main() { if host::env("HOME").len() > 100000 { host::exit(1); } }\n');
  const first = run();
  assert.equal(first.status, 0, first.out);
  assert.deepEqual(first.by, { 'tests/closed.grl': 'executed:passed', 'tests/open.grl': 'executed:passed' }, first.out);
  const second = run();
  assert.deepEqual(second.by, { 'tests/closed.grl': 'reused:passed', 'tests/open.grl': 'executed:passed' }, 'a closed pass is reused, a test with host inputs runs again');
  checks += 2;
  // A comment changes no definition key.
  writeFileSync(join(dir, 'src/util.grl'), '// doubling\n' + UTIL);
  assert.equal(run().by['tests/closed.grl'], 'reused:passed', 'a comment keeps the record');
  // A body edit the test reads runs it again; a failure is reported and never filed.
  writeFileSync(join(dir, 'src/util.grl'), UTIL.replace('x * 2', 'x * 3'));
  const broken = run();
  assert.equal(broken.status, 1);
  assert.equal(broken.by['tests/closed.grl'], 'executed:failed', broken.out);
  assert.equal(run().by['tests/closed.grl'], 'executed:failed', 'a failure is never reused');
  checks += 3;
  // Undo returns to the filed program.
  writeFileSync(join(dir, 'src/util.grl'), UTIL);
  assert.equal(run().by['tests/closed.grl'], 'reused:passed', 'undo reuses the original pass');
  // Different build flags are a different program.
  assert.equal(run(['--no-debug-info']).by['tests/closed.grl'], 'executed:passed', 'flags are in the key');
  // Without --reuse everything runs.
  const plain = spawnSync(grail, ['test', '--json'], { cwd: dir, env, encoding: 'utf8' });
  assert.ok(plain.stdout.includes('"evidence":"executed:passed"') && !plain.stdout.includes('reused'), plain.stdout);
  checks += 3;
  console.log(`test-reuse: ${checks} checks passed`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
