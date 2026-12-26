// Linux x86-64: exercise the MIR API itself, not source subtraction or fallback.
// bun tests/mir/emit-neg.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const root = resolve(import.meta.dir, '../..');
const dir = mkdtempSync(join(tmpdir(), 'neg-mir-'));
function run(cmd, ...args) {
  const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 90000,
    env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' } });
  assert.equal(r.status, 0, `${r.error ?? r.signal ?? ''} ${r.stdout} ${r.stderr}`);
  return r.stdout;
}
try {
  const emit = join(dir, 'emit');
  run(resolve(process.argv[2]), 'build', '--no-cache', '--module-root', join(root, 'compiler'),
    '-o', emit, join(import.meta.dir, 'emit-neg.grl'));
  const output = run(emit);
  const at = output.indexOf('\n.text\n');
  assert(at > 0);
  const ir = output.slice(0, at), asm = output.slice(at);
  assert.match(ir, /= sub i64 0, %v1\b/);
  assert(!ir.includes('%v0'));
  assert.match(asm, /negq %rax/);
  const harness = join(dir, 'main.c');
  writeFileSync(harness, `#include <stdint.h>
extern uint64_t neg(uint64_t);
int main(void) {
  uint64_t xs[] = {0, 1, 37, UINT64_MAX, UINT64_C(1) << 63};
  for (int i = 0; i < 5; i++) if (neg(xs[i]) != 0 - xs[i]) return i + 1;
  return 0;
}\n`);
  for (const [file, text] of [['neg.ll', ir], ['neg.s', asm]]) {
    const path = join(dir, file), exe = path + '.bin';
    writeFileSync(path, text);
    run('clang', '-O2', harness, path, '-o', exe);
    run(exe);
    console.log(file, 'wrapping negation x5 ok');
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
