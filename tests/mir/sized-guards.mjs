import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ops = [
  ['add', '+', 'i64', 8], ['neg', '-', 'i64', 8], ['step', '-', 'i32', 6], ['mul', '*', 'i64', 8],
  ['tiny', '+', 'u8', 3], ['medium', '*', 'i16', 4], ['unsigned', '+', 'u32', 7], ['small', '-', 'i8', 2],
];
export const sizedTraps = ['x', 'xx', 'xxx', 'xxxx'].map(arg => [arg, 'arithmetic overflow']);

export function checkSized(source, path, dump, typed, shadow) {
  const select = report => report.trimEnd().split('\n').map(l => l.split(' ')).filter(r => r[1]?.startsWith('f_4_main_'));
  const lines = source.split('\n'), guards = select(shadow), decisions = select(typed);
  assert.equal(guards.length, ops.length);
  assert.equal(decisions.length, ops.length);
  for (const [j, [name, op, type, ty]] of ops.entries()) {
    const fn = `f_4_main_${name}`, row = decisions[j], g = guards[j];
    const body = dump.split(`fn @${fn}(`)[1].split('\n}')[0];
    assert.deepEqual(row.slice(0, 4), ['sized', fn, Buffer.from(path).toString('hex'), String(j + 1)]);
    assert.equal(lines[j][row[4] - 1], op);
    assert.equal(row[5], String(op.charCodeAt(0)));
    assert.deepEqual(row.slice(8), [type.slice(1), type[0] === 'i' ? '1' : '0', g[2], 'checked']);
    const sub = '+-*'.indexOf(op);
    assert.deepEqual(g.slice(0, 2), ['check', fn]);
    assert.deepEqual(g.slice(4, 8), [g[3], '106', String(10 + sub), String(ty)]);
    assert.deepEqual(g.slice(10), ['0', '0', 'checked']);
    assert.ok(body.includes(`%${g[2]}: ${type} = overflow.check %${g[8]}, %${g[9]} ; site ${g[3]} loc ${g[4]} op ${['add', 'sub', 'mul'][sub]}\n`));
    assert.ok(dump.includes(`; loc ${g[3]} 0 ${row[3]} ${row[4]}\n`));
  }
}

if (import.meta.main) {
  const compiler = resolve(process.argv[2]);
  const root = resolve(import.meta.dir, '../..');
  const source = readFileSync(join(import.meta.dir, 'sized-guards.grl'), 'utf8');
  mkdirSync(join(root, '.work'), { recursive: true });
  const dir = mkdtempSync(join(root, '.work/sized-'));
  const src = join(dir, 'sized source.grl');
  function run(binary, ...args) {
    const p = spawnSync(binary, args, { cwd: root, encoding: 'utf8', timeout: 90000,
      env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' } });
    assert.equal(p.status, 0, `${p.signal ?? p.error ?? ''} ${p.stdout}${p.stderr}`);
    return p.stdout;
  }
  try {
    writeFileSync(src, source);
    for (const backend of ['native', 'llvm', 'mir-native', 'mir-llvm']) {
      const flags = backend === 'native' ? [] : [`--backend=${backend}`];
      const out = join(dir, backend);
      assert.match(run(compiler, ...flags, '--mir-stats', '--dump-mir', '--mir-strict', out + '.s', src),
        /mir-stats: lowered=9 skipped=0/);
      const shadow = readFileSync(out + '.s.mir.shadow', 'utf8');
      const dump = readFileSync(out + '.s.mir', 'utf8');
      const typed = readFileSync(out + '.s.mir.typed', 'utf8');
      checkSized(source, src, dump, typed, shadow);
      for (const bad of [typed.replace(' 64 1 ', ' 32 1 '), typed.replace(' 64 1 ', ' 64 0 '),
          typed.replace(' 43 ', ' 45 '), typed.replace('checked', 'gap')]) {
        assert.notEqual(bad, typed);
        assert.throws(() => checkSized(source, src, dump, bad, shadow));
      }
      assert.throws(() => checkSized(source, src, dump.replace('overflow.check', 'omitted'), typed, shadow));
      assert.throws(() => checkSized(source, src, dump, typed, shadow.replace(' 106 10 8 ', ' 106 10 9 ')));
      assert.throws(() => checkSized(source, src, dump, typed, shadow.replace('checked', 'proved')));
      const exe = out + '-linked';
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', exe, src);
      checkSized(source, src, readFileSync(exe + '.s.mir', 'utf8'), readFileSync(exe + '.s.mir.typed', 'utf8'),
        readFileSync(exe + '.s.mir.shadow', 'utf8'));
      assert.equal(run(exe, ''), '');
      for (const [arg, reason] of sizedTraps) {
        const p = spawnSync(exe, [arg], { encoding: 'utf8', timeout: 10000 });
        assert.equal(p.signal, 'SIGABRT');
        assert.equal(p.stdout, '');
        assert.equal(p.stderr.split('\n')[0], `error: ${reason}`);
      }
      console.log(`${backend}: eight typed guards, seven mutations rejected, linked ok and four traps`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
