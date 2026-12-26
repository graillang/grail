// Linux x86-64: bun tools/test-cache-discovery.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const compiler = resolve(process.argv[2]);
const dir = mkdtempSync(join(tmpdir(), 'grail-discovery-'));
const env = { ...process.env, GRAIL_HOME: resolve(import.meta.dir, '..'), GRAIL_JOBS: '1',
  GRAIL_CACHE_LOG: '1', GRAIL_CACHE_DIR: join(dir, 'cache') };
const records = join(env.GRAIL_CACHE_DIR, 'x86_64/map/discovery');
const names = () => readdirSync(records).filter(n => /^[0-9a-f]{64}$/.test(n));
function execute(bin, args) {
  const r = spawnSync(bin, args, { cwd: dir, env, encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 0, `${r.error || r.signal || ''} ${r.stdout} ${r.stderr}`);
  return r;
}
function build(out, expected, warm = false) {
  const r = execute(compiler, ['build', '--cache', '--module-root', dir, 'main.grl', '-o', out]);
  const reports = [...(r.stdout + r.stderr).matchAll(/^grail: cache: (\d+) hit, (\d+) miss/gm)];
  assert.equal(reports.length, 1, r.stdout + r.stderr);
  if (warm) {
    assert(+reports[0][1] >= 3);
    assert.equal(+reports[0][2], 0, r.stdout);
    assert.doesNotMatch(r.stderr, /^grail: fn-cache:/m);
  } else assert(+reports[0][2] > 0);
  assert.equal(execute(join(dir, out), []).stdout, `${expected}\n`);
}
try {
  writeFileSync(join(dir, 'main.grl'), 'use middle;\nfn main() { println(f"{middle::read()}"); }\n');
  writeFileSync(join(dir, 'middle.grl'), 'module middle;\nuse leaf;\npub fn read() -> u64 { leaf::number() }\n');
  const leaf = join(dir, 'leaf.grl');
  const rev = `module leaf;
pub fn number() -> u64 {
    mut x := 0;
    for i in (0u8..=3u8).rev() { x = x * 10 + i.u64(); }
    x
}\n`;
  writeFileSync(leaf, rev);
  build('cold', 3210);
  const note = names().find(n => readFileSync(join(records, n), 'utf8').includes('leaf iter\n'));
  assert(note, 'missing iter discovery edge');
  build('warm', 3210, true);
  // Corruption invalidates the complete edge list; recover from the resolver.
  const path = join(records, note), pristine = readFileSync(path, 'utf8');
  writeFileSync(path, pristine.replace('leaf iter\n', 'leaf bogus\n'));
  build('repair', 3210, true);
  assert.equal(readFileSync(path, 'utf8'), pristine);
  // Same graph and exported signature; only an imported body changes.
  writeFileSync(leaf, rev.replace('3u8', '4u8'));
  build('changed', 43210);
  assert(names().some(n => n !== note && readFileSync(join(records, n), 'utf8').includes('leaf iter\n')));
  build('changed-warm', 43210, true);
  writeFileSync(leaf, 'module leaf;\npub fn number() -> u64 { 8 }\n');
  build('no-iter', 8);
  build('no-iter-warm', 8, true);
  console.log('discovery: replay, corruption, transitive edit and removal ok');
} finally { rmSync(dir, { recursive: true, force: true }); }
