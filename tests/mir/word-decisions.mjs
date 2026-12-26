import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Distinguish source/operator coverage from explicit guards. In the first
// branch the front end can discharge y - x without emitting a guard. This
// pass cannot check such a proof, so even that decision must be a gap.
const ops = [
  ['branch', 2, '-'], ['branch', 3, '+'], ['apply', 6, '*'], ['apply', 7, '+'],
  ['apply', 8, '/'], ['apply', 9, '-'], ['apply', 10, '%'], ['checked', 14, '/'], ['checked', 14, '%'],
];

export function checkDecisions(source, path, text, shadow) {
  const lines = source.split('\n');
  // Linked dumps also include scalar.grl and inherent implementations.
  const hex = Buffer.from(path).toString('hex');
  const main = ([, symbol]) => symbol?.startsWith('f_4_main_');
  const rows = text.trimEnd().split('\n').map(s => s.split(' ')).filter(r => main(r) || r[2] === hex);
  assert.equal(rows.length, ops.length);
  const guards = shadow.trimEnd().split('\n').map(s => s.split(' ')).filter(main);
  assert.equal(guards.length, ops.length - 1);
  for (const [i, [name, line, op]] of ops.entries()) {
    const col = lines[line - 1].indexOf(op) + 1;
    assert.ok(col > 0);
    const fn = `f_4_main_${name}`;
    const [tag, symbol, file, ln, cl, ascii, lhs, rhs, id, status] = rows[i];
    assert.equal(rows[i].length, 10);
    assert.deepEqual([tag, symbol, file, ln, cl, ascii],
      ['word', fn, hex, String(line), String(col), String(op.charCodeAt(0))]);
    for (const slot of [lhs, rhs]) assert.match(slot, /^(0|[1-9]\d*)$/);
    assert.notEqual(lhs, rhs);
    if (!i) { assert.deepEqual([id, status], ['0', 'gap']); continue; }
    assert.equal(status, 'checked');
    assert.match(id, /^[1-9]\d*$/);
    const [kind, sub] = ({'+': [106, 10], '-': [106, 11], '*': [106, 12]})[op] ?? [105, 0];
    const guard = guards[i - 1];
    assert.deepEqual(guard.slice(0, 3), ['check', fn, id]);
    assert.deepEqual(guard.slice(5, 7), [String(kind), String(sub)]);
  }
}

if (import.meta.main) {
  const compiler = resolve(process.argv[2]);
  const root = resolve(import.meta.dir, '../..');
  const source = readFileSync(join(import.meta.dir, 'word-decisions.grl'), 'utf8');
  mkdirSync(join(root, '.work'), { recursive: true });
  const dir = mkdtempSync(join(root, '.work/decisions-'));
  const src = join(dir, 'typed source.grl');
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
        /mir-stats: lowered=4 skipped=0/);
      const shadow = readFileSync(out + '.s.mir.shadow', 'utf8');
      const report = readFileSync(out + '.s.mir.typed', 'utf8');
      checkDecisions(source, src, report, shadow);
      for (const bad of [report.replace(' gap', ' checked'), report.replace(' checked', ' fallback'),
          report.replace(' 7 7 43 ', ' 7 7 45 '), report.replace(' 3 7 43 ', ' 3 8 43 '),
          report.replace(/^word .*\n/m, ''), report.replace(/\d+ checked/, '0 checked')]) {
        assert.notEqual(bad, report);
        assert.throws(() => checkDecisions(source, src, bad, shadow));
      }
      const exe = out + '-linked';
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', exe, src);
      checkDecisions(source, src, readFileSync(exe + '.s.mir.typed', 'utf8'), readFileSync(exe + '.s.mir.shadow', 'utf8'));
      assert.equal(run(exe), '');
      console.log(`${backend}: 9 typed decisions, 8 guarded, 1 gap, 6 corruptions rejected, linked ok`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
