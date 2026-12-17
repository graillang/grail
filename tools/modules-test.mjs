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
  put('dep.grl', `module dep; pub fn f(){} ${vis}const X: u64 = 7;`);
  check(read, vis ? null : /error\[E00(?:17|02)\]: .*`X`/);
}
put('dep.grl', 'module dep;\npub fn v()->u64{1}\nfn h(){}\npub(crate) fn w(){}');
const useMid = 'use mid; fn main(){}';
for (const name of ['h', 'w', 'absent']) {
  put('mid.grl', `module mid; pub use dep::${name};`);
  check(useMid, /cannot re-export a private/);
}
for (const body of ['pub use dep::v; pub fn v(){}', 'pub fn v(){} pub use dep::v;']) {
  put('mid.grl', `module mid; ${body}`);
  check(useMid, /ambiguous binding names distinct declarations/);
}
put('mid.grl', 'module mid; pub use dep::v;');
check('use mid; fn main(){value:u64=mid::v();}');
for (const reverse of [false, true]) {
  const impls = ['impl<T> Mark for T{}', 'impl Mark for u64{}'];
  if (reverse) impls.reverse();
  check(`interface Mark{} ${impls.join(' ')} fn main(){}`, /overlapping interface implementation/);
}
check('use ops; struct Local{} impl ops::Mul<Local> for f32{} fn main(){}', /implementation must own/);
console.log(`modules: ${count} checks passed`);

