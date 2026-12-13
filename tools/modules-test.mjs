// Project-independent module checks. Always exercise fresh interfaces, warm replay
// and whole-source checking, and require both the status and the diagnostic.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const compiler = buildCompiler();
const cwd = join(root, '.work', 'modules-test');
rmSync(cwd, { recursive: true, force: true });
mkdirSync(cwd, { recursive: true });
const put = (path, text) => writeFileSync(join(cwd, path), text);
let count = 0;
function check(source, error = null) {
  put('main.grl', source);
  for (const flags of [['--no-cache'], [], []]) {
    const r = spawnSync(compiler, ['check', ...flags, '--module-root', '.', 'main.grl'], { cwd, encoding: 'utf8' });
    const output = r.stdout + r.stderr;
    assert.equal(r.status, error ? 1 : 0, output);
    if (error) assert.match(output, error);
    count++;
  }
}

const read = 'use dep; fn main(){x:=dep::X;}';
for (const vis of ['', 'pub ', '']) {
  put('dep.grl', `module dep; pub fn f(){} ${vis}X := 7;`);
  check(read, vis ? null : /error\[E00(?:17|02)\]: .*`X`/);
}
console.log(`modules: ${count} checks passed`);

