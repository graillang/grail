// Generated tests run as ordinary isolated project programs, including deliberate failures.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildCompiler, root } from './native.mjs';

const compiler = buildCompiler();
const cwd = join(root, '.work/property-tests');
rmSync(cwd, { recursive: true, force: true });
mkdirSync(cwd, { recursive: true });
function trial(body, pass) {
  writeFileSync(join(cwd, 'example.grl'), `use property;
fn ok(x:u64)->bool { return x==x; }
fn fails(bytes:[]u8)->u64 { for b in bytes { if b==42 {return 7;} } return 0; }
fn main() { ${body} }`);
  const r = spawnSync(compiler, ['test', '--json', 'example.grl'], { cwd, encoding: 'utf8' });
  assert.equal(r.status, pass ? 0 : 1, r.stdout + r.stderr);
  const event = JSON.parse(r.stdout.trim().split('\n')[1]);
  assert.equal(event.evidence, pass ? 'executed:passed' : 'executed:failed', event.output);
  return event.output;
}
assert.match(trial('property::property("identity", 7, 10, property::integer, ok);', true), /sampled 10/);
assert.match(trial('property::property("identity", 7, 0, property::integer, ok);', false), /assertion failed/);
assert.match(trial('property::fuzz("test", 7, 3, []u8[3,4,42,8], "full", "small", fails);', false), /reason 7/);
assert.deepEqual([...readFileSync(join(cwd, 'full'))], [3, 4, 42, 8]);
assert.deepEqual([...readFileSync(join(cwd, 'small'))], [42]);
trial('property::replay("small", 7, fails);', true);
assert.match(trial('property::replay("full", 8, fails);', false), /fuzz replay diverged/);
console.log('property: generation, reduction and replay passed');
