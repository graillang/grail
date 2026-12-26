// Linux x86-64: bun tests/mir/ffi-words/check.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../../..');
mkdirSync(join(root, '.work'), { recursive: true });
const dir = mkdtempSync(join(root, '.work/ffi-words-'));
const run = (binary, ...args) => spawnSync(binary, args, {
  cwd: root, encoding: 'utf8', timeout: 30000,
  env: { ...process.env, GRAIL_HOME: root, GRAIL_WORKERS: '1' },
});
function ok(p) {
  assert.equal(p.status, 0, `${p.error ?? ''}${p.stdout}${p.stderr}`);
  return p;
}
function calls(mir, fn, ...symbols) {
  const body = mir.split(`\nfn @f_4_main_${fn}(`)[1]?.split('\n}')[0];
  assert(body, `missing MIR body for ${fn}`);
  assert.deepEqual([...body.matchAll(/call @(\w+)\(/g)].map(m => m[1]),
    symbols.flatMap(s => ['rt_mir_ffi_enter', s, 'rt_mir_ffi_leave']));
}
try {
  ok(run('cc', '-O2', '-c', join(import.meta.dir, 'shim.c'), '-o', join(dir, 'shim.o')));
  for (const name of ['words', 'fallback', 'handoff']) {
    const source = join(dir, name + '.grl');
    copyFileSync(join(import.meta.dir, name + '.grl'), source);
    for (const backend of ['mir-native', 'mir-llvm']) {
      const flags = [`--backend=${backend}`, '--dump-mir', '--mir-stats'];
      const out = join(dir, backend + '-' + name);
      if (name !== 'handoff') {
        const strict = run(compiler, ...flags, '--mir-strict', out + '.unit.s', source);
        if (name === 'words') {
          assert.match(ok(strict).stdout, /mir-stats: lowered=7 skipped=0\b/);
        } else {
          assert.equal(strict.status, 1);
          assert.match(strict.stdout, /--mir-strict: 7 function\(s\) were not lowered/);
        }
      }
      ok(run(compiler, 'build', ...flags, '--no-cache', '-o', out, source));
      const mir = readFileSync(out + '.s.mir', 'utf8');
      if (name === 'words') {
        if (backend === 'mir-llvm') {
          const ir = readFileSync(out + '.s.mir.ll', 'utf8');
          assert.match(ir, /call i64 @ff_pair\(.*\) nobuiltin/);
          assert.doesNotMatch(ir, /call i64 @rt_mir_ffi_enter\(\) nobuiltin/);
        }
        calls(mir, 'zero', 'ff_zero');
        calls(mir, 'regular', 'ff_pair');
        calls(mir, 'signed_word', 'ff_sign');
        calls(mir, 'six', 'ff_last');
        calls(mir, 'unit', 'ff_void');
        calls(mir, 'nested', 'ff_zero', 'ff_pair');
      } else if (name === 'fallback') {
        for (const fn of ['bare', 'block', 'narrow', 'floats', 'stack', 'va0', 'va1']) {
          assert(mir.includes(`\nextern fn @f_4_main_${fn}(`), `expected fallback for ${fn}`);
        }
      } else {
        calls(mir, 'call_pair', 'ff_long');
      }
      const p = ok(run(out));
      if (name === 'handoff') {
        assert.match(p.stderr, /^grail: the foreign call `ff_long` held a worker for more than 10 ms/);
      } else {
        assert.equal(p.stderr, '');
      }
      console.log(`${backend} ${name} ok`);
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
