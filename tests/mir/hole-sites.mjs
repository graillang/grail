import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Index original UTF-8 bytes. The two holes on line 3 are inside a
// second f-string, not at offsets relative to the parent expression.
export const output = 'é 13 4 10 {ok}\nnest=z 13 16';
const expected = [[2, '[', 104], [2, '/', 105], [2, '+', 106], [3, '[', 104], [3, '*', 106]];
export function checkHoles(source, path, dump, typed, shadow) {
  const hex = Buffer.from(path).toString('hex');
  const file = dump.match(new RegExp(`^; file (\\d+) ${hex}$`, 'm'))?.[1];
  assert.ok(file);
  const rows = text => text.trimEnd().split('\n').map(l => l.split(' ')).filter(r => r[1] === 'f_4_main_line');
  const decisions = rows(typed), checks = rows(shadow);
  assert.equal(decisions.length, expected.length);
  assert.equal(checks.length, expected.length);
  assert.equal(new Set(checks.map(r => r[3])).size, expected.length);
  for (const [i, [line, token, op]] of expected.entries()) {
    const col = Buffer.from(source.split('\n')[line - 1]).indexOf(token) + 1;
    assert.ok(col > 0);
    const d = decisions[i], g = checks[i];
    assert.equal(d[0], token === '[' ? 'fixed' : 'word');
    assert.deepEqual(d.slice(2, 6), [hex, String(line), String(col), String(token.charCodeAt(0))]);
    assert.deepEqual(d.slice(-2), [g[2], 'checked']);
    assert.deepEqual(g.slice(3, 6), [g[3], g[3], String(op)]);
    assert.match(g[2], /^[1-9]\d*$/);
    assert.ok(dump.includes(`; loc ${g[3]} ${file} ${line} ${col}\n`));
  }
}

if (import.meta.main) {
  const compiler = resolve(process.argv[2]);
  const root = resolve(import.meta.dir, '../..');
  const source = readFileSync(join(import.meta.dir, 'hole-sites.grl'), 'utf8');
  mkdirSync(join(root, '.work'), { recursive: true });
  const dir = mkdtempSync(join(root, '.work/holes-'));
  const src = join(dir, 'é source.grl');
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
        /mir-stats: lowered=2 skipped=0/);
      const shadow = readFileSync(out + '.s.mir.shadow', 'utf8');
      const dump = readFileSync(out + '.s.mir', 'utf8');
      const typed = readFileSync(out + '.s.mir.typed', 'utf8');
      checkHoles(source, src, dump, typed, shadow);
      assert.throws(() => checkHoles(source, src, dump, typed.replace(' 2 20 ', ' 2 19 '), shadow));
      assert.throws(() => checkHoles(source, src, dump.replace(' 3 35\n', ' 1 3\n'), typed, shadow));
      assert.throws(() => checkHoles(source, src, dump, typed, shadow.replace(' 104 ', ' 105 ')));
      const exe = out + '-linked';
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', exe, src);
      checkHoles(source, src, readFileSync(exe + '.s.mir', 'utf8'), readFileSync(exe + '.s.mir.typed', 'utf8'),
        readFileSync(exe + '.s.mir.shadow', 'utf8'));
      assert.equal(run(exe), output + '\n');
      console.log(`${backend}: five original tokens, three mutations rejected, linked output correct`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
