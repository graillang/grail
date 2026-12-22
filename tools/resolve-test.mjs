// The resolution note (`inputs/` in the build store) answers `--print-inputs` without starting the
// compiler while every file and directory it read still holds. An editor's atomic save (write a
// temporary file, rename it over the source) moves the directory's time but not its names, so the
// note must still answer; a new name in the directory or a changed `use` must ask again.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const grail = buildCompiler();
const dir = mkdtempSync(join(root, '.work/resolve-test-'));
const store = join(dir, 'store');
const env = { ...process.env, GRAIL_HOME: root, GRAIL_CACHE_DIR: store };
function check() {
  const r = spawnSync(grail, ['check', '--module-root', 'modules', 'main.grl'], { cwd: dir, env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
}
function notes() {
  const inputs = readdirSync(store).map(t => join(store, t, 'inputs')).find(p => {
    try { return statSync(p).isDirectory(); } catch { return false; }
  });
  return new Map(readdirSync(inputs).map(n => [n, statSync(join(inputs, n)).mtimeMs + ':' + readFileSync(join(inputs, n), 'utf8')]));
}
function save(path, text) {
  // Atomic save, as editors do it.
  writeFileSync(path + '.tmp', text);
  renameSync(path + '.tmp', path);
}
try {
  spawnSync('mkdir', ['-p', join(dir, 'modules')]);
  writeFileSync(join(dir, 'main.grl'), 'use util;\nfn main() { println(f"{util::twice(21)}"); }\n');
  writeFileSync(join(dir, 'modules/util.grl'), 'module util;\npub fn twice(x: u64) -> u64 { x * 2 }\n');
  check();
  const first = notes();
  assert.ok(first.size > 0, 'a cached check files a resolution note');
  save(join(dir, 'modules/util.grl'), 'module util;\npub fn twice(x: u64) -> u64 { x + x }\n');
  check();
  assert.deepEqual(notes(), first, 'an atomic body-only save answers from the note');
  writeFileSync(join(dir, 'modules/extra.grl'), 'module extra;\npub fn one() -> u64 { 1 }\n');
  check();
  assert.notDeepEqual(notes(), first, 'a new name in a module root asks the compiler again');
  const second = notes();
  save(join(dir, 'modules/util.grl'), 'module util;\nuse extra;\npub fn twice(x: u64) -> u64 { x * extra::one() * 2 }\n');
  check();
  assert.notDeepEqual(notes(), second, 'a changed `use` asks the compiler again');
  console.log('resolve: atomic saves reuse the resolution note; new names and uses re-resolve');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
