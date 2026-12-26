import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Expected expression graph in source evaluation order, not SSA numbering.
const graphs = {
  pair: ['+ 1 2', '* 3 2', '/ 4 1', '% 1 2', '+ 5 6'],
  repeat: ['/ 1 2', '% 3 2'], plain: ['/ 1 2'], mult: ['- 1 2', '- 1 2', '+ 3 4'], folded: ['* 1 2'],
};

export function checkLedger(source, path, report, shadow) {
  const lines = source.split('\n');
  const [header, ...blocks] = report.trimEnd().split('\nfn ');
  assert.equal(header, 'grail source 1');
  const results = [];
  for (const block of blocks) {
    const [intro, ...rest] = block.split('\n');
    const [symbol, file, start, end, arity, root, status] = intro.split(' ');
    if (!symbol.startsWith('f_4_main_')) continue;
    const name = symbol.slice('f_4_main_'.length);
    results.push(name);
    assert.equal(file, Buffer.from(path).toString('hex'));
    const offset = source.indexOf(`fn ${name}(`);
    assert.equal(Number(start), offset);
    assert.equal(Number(end), source.indexOf('\n}', offset) + 2);
    if (name === 'main') {
      assert.equal(status, 'unsupported');
      assert.deepEqual(rest, []);
      continue;
    }
    assert.equal(status, 'matched', intro);
    const graph = graphs[name];
    const n = graph.length + 2;
    assert.equal(Number(arity), name === 'plain' ? 1 : name === 'folded' ? 0 : 2);
    assert.equal(Number(root), n);
    assert.equal(rest.length, n + graph.length);
    const nodes = rest.slice(0, n).map(row => row.split(' '));
    const binds = rest.slice(n).map(row => row.split(' '));
    const guards = shadow.split('\n').filter(row => row.startsWith(`check ${symbol} `)).map(row => row.split(' '));
    const used = [];
    for (const [j, [tag, id, k, a, b, value, line, col]] of nodes.entries()) {
      assert.equal(tag, 'node');
      assert.equal(Number(id), j + 1);
      if (j < 2) {
        if (j < Number(arity)) assert.deepEqual([k, value], ['1', String(j)]);
        else assert.deepEqual([k, value], ['2', name === 'plain' ? '7' : j === 0 ? '3' : '7']);
        continue;
      }
      const op = String.fromCharCode(Number(k));
      assert.equal(lines[line - 1][col - 1], op);
      assert.equal(`${op} ${a} ${b}`, graph[j - 2]);
      const [tag2, node, result, witness, reason] = binds[j - 2];
      assert.deepEqual([tag2, node], ['bind', id]);
      assert.match(result, /^[1-9]\d*$/);
      if (name === 'plain' || name === 'folded') assert.deepEqual([witness, reason], ['0', 'constant']);
      else if (name === 'mult' && j === 3) assert.deepEqual([witness, reason], [binds[0][2], 'prior']);
      else {
        assert.equal(reason, 'checked');
        if (!'/%'.includes(op)) assert.equal(result, witness);
        used.push(witness);
      }
    }
    assert.deepEqual(guards.map(r => r[2]), used);
  }
  assert.deepEqual(results, [...Object.keys(graphs), 'main']);
}

if (import.meta.main) {
  const compiler = resolve(process.argv[2]);
  const root = resolve(import.meta.dir, '../..');
  const source = readFileSync(join(import.meta.dir, 'ledger.grl'), 'utf8');
  mkdirSync(join(root, '.work'), { recursive: true });
  const dir = mkdtempSync(join(root, '.work/ledger-'));
  const src = join(dir, 'ledger source.grl');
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
        /mir-stats: lowered=6 skipped=0/);
      const shadow = readFileSync(out + '.s.mir.shadow', 'utf8');
      const report = readFileSync(out + '.s.mir.shadow.source', 'utf8');
      checkLedger(source, src, report, shadow);
      for (const bad of [report.replace(' matched', ' missing'), report.replace(' prior', ' constant'),
          report.replace('node 3 43 1 2', 'node 3 43 2 1'), report.replace('node 4 42', 'node 4 43'),
          report.replace(/^bind .*\n/m, ''), report.replace(' 0 constant', ' 1 constant'),
          report.replace(/\nfn f_4_main_mult[^]*?\nfn f_4_main_folded/, '\nfn f_4_main_folded')]) {
        assert.notEqual(bad, report);
        assert.throws(() => checkLedger(source, src, bad, shadow));
      }
      const exe = out + '-linked';
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', exe, src);
      checkLedger(source, src, readFileSync(exe + '.s.mir.shadow.source', 'utf8'), readFileSync(exe + '.s.mir.shadow', 'utf8'));
      assert.equal(run(exe), '');
      console.log(`${backend}: 12 source operations, 9 guarded, 2 constant, 1 prior, 7 corruptions rejected, linked ok`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
