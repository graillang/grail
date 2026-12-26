import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Source graph and SSA witnesses are distinct. These graphs include two
// bases with identical types and two reads whose index is the same value.
const graphs = {
  read4: [[4, 0], ['[ 1 2']],
  plus: [[4, 0, 0], ['[ 1 2', '[ 1 3', '+ 4 5', '/ 6 2']],
  at: [[0, 4, 4], ['[ 3 1', '[ 2 1', '- 4 5']],
  tail: [[0, 0], ['+ 1 2', '/ 3 2']],
};

export function checkShared(source, path, report, shadow) {
  const lines = source.split('\n');
  const [version, ...blocks] = report.trimEnd().split('\nfn ');
  assert.equal(version, 'grail source 1');
  const names = [];
  for (const block of blocks) {
    const [intro, ...rest] = block.split('\n');
    const [symbol, file, start, end, arity, root, status] = intro.split(' ');
    if (!symbol.startsWith('f_4_main_')) continue;
    const name = symbol.slice('f_4_main_'.length);
    names.push(name);
    assert.equal(file, Buffer.from(path).toString('hex'));
    const offset = source.indexOf(`fn ${name}(`);
    assert.equal(Number(start), offset);
    assert.equal(Number(end), source.indexOf('}', offset) + 1);
    if (name === 'main') {
      assert.equal(status, 'unsupported');
      assert.deepEqual(rest, []);
      continue;
    }
    assert.equal(status, 'matched', intro);
    const [params, ops] = graphs[name];
    const total = params.length + ops.length;
    assert.deepEqual([Number(arity), Number(root), rest.length], [params.length, total, total + ops.length]);
    const guards = shadow.split('\n').filter(l => l.startsWith(`check ${symbol} `)).map(l => l.split(' '));
    assert.equal(guards.length, ops.length);
    const values = [];
    for (const [j, row] of rest.slice(0, total).entries()) {
      const [tag, id, k, a, b, value, line, col] = row.split(' ');
      assert.deepEqual([tag, Number(id)], ['node', j + 1]);
      if (j < params.length) {
        const n = params[j];
        assert.deepEqual([k, a, b, value], [n ? '3' : '1', String(n), '0', String(j)]);
        values.push(String(j + 1));
        continue;
      }
      const op = String.fromCharCode(Number(k)), pos = j - params.length;
      assert.equal(lines[line - 1][col - 1], op);
      assert.equal(`${op} ${a} ${b}`, ops[pos]);
      const [kind, node, result, witness, reason] = rest[total + pos].split(' ');
      const g = guards[pos];
      assert.deepEqual([kind, node, witness, reason], ['bind', id, g[2], 'checked']);
      assert.equal(g[5], op === '[' ? '104' : op === '/' ? '105' : '106');
      assert.match(result, /^[1-9]\d*$/);
      if (op === '[' || op === '/') assert.equal(g[8], values[b - 1]);
      else assert.deepEqual(g.slice(8, 10), [values[a - 1], values[b - 1]]);
      values.push(result);
    }
  }
  assert.deepEqual(names, [...Object.keys(graphs), 'main']);
}

if (import.meta.main) {
  const compiler = resolve(process.argv[2]);
  const root = resolve(import.meta.dir, '../..');
  const source = readFileSync(join(import.meta.dir, 'shared-ledger.grl'), 'utf8');
  mkdirSync(join(root, '.work'), { recursive: true });
  const dir = mkdtempSync(join(root, '.work/shared-'));
  const src = join(dir, 'shared source.grl');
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
        /mir-stats: lowered=5 skipped=0/);
      const shadow = readFileSync(out + '.s.mir.shadow', 'utf8');
      const report = readFileSync(out + '.s.mir.shadow.source', 'utf8');
      checkShared(source, src, report, shadow);
      for (const bad of [report.replace('node 1 3 4', 'node 1 3 5'), report.replace('91 3 1', '91 2 1'),
          report.replace('91 1 3', '91 1 2'), report.replace(' matched', ' missing'),
          report.replace(/\nbind [^\n]+/, ''), report.replace(/(\nbind \d+ \d+) \d+/, '$1 0')]) {
        assert.notEqual(bad, report);
        assert.throws(() => checkShared(source, src, bad, shadow));
      }
      const exe = out + '-linked';
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', exe, src);
      checkShared(source, src, readFileSync(exe + '.s.mir.shadow.source', 'utf8'), readFileSync(exe + '.s.mir.shadow', 'utf8'));
      assert.equal(run(exe), '');
      console.log(`${backend}: five reads and five arithmetic operations, six mutations rejected, linked ok`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
