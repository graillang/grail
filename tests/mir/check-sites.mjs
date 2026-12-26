// Narrow source oracle, not the general Wave 1 counter. Only the arithmetic in
// check-sites.grl: no strings, comments, generics or statically discharged ops.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Enumerate operator tokens from the input, without using the lowered MIR to
// decide how many checks to expect. Neither a count nor a statement span suffices.
export function checkSites(source, path, dump) {
  const ops = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'zero', '%': 'zero' };
  const expected = [];
  let func = '';
  for (const [i, line] of source.split('\n').entries()) {
    if (line.startsWith('fn ')) { func = line.match(/^fn (\w+)/)[1]; continue; }
    for (const match of line.matchAll(/[+*/%-]=?/g)) {
      expected.push([func, i + 1, match.index + 1, ops[match[0][0]]]);
    }
  }
  assert.equal(expected.length, 14);
  const files = new Map(), locs = new Map(), ids = new Set(), actual = [];
  for (const [, id, pathHex] of dump.matchAll(/^; file (\d+) ((?:[0-9a-f]{2})+)$/gm)) {
    assert(!files.has(id), 'duplicate file');
    files.set(id, Buffer.from(pathHex, 'hex').toString());
  }
  for (const [, id, file, line, col] of dump.matchAll(/^; loc (\d+) (\d+) (\d+) (\d+)$/gm)) {
    assert(!locs.has(id), 'duplicate location');
    locs.set(id, [files.get(file), +line, +col]);
  }
  for (const [, name, body] of dump.matchAll(/^fn @f_4_main_(unsigned|signed|updates|main)\([^]*?\{\n([^]*?)^}/gm)) {
    for (const row of body.split('\n')) {
      const op = row.match(/\b(overflow|zero)\.check\b/);
      if (!op) continue;
      const note = row.match(/ ; site ([1-9]\d*) loc ([1-9]\d*)(?: op (add|sub|mul))?$/);
      assert(note, `missing source identity: ${row}`);
      const [, id, loc, kind] = note;
      assert(!ids.has(id), 'duplicate site');
      ids.add(id);
      const [file, line, col] = locs.get(loc) ?? [];
      assert.equal(file, path, 'unresolved or incorrect file');
      if (op[1] === 'zero') assert.equal(kind, undefined);
      actual.push([name, line, col, op[1] === 'zero' ? 'zero' : kind]);
    }
  }
  assert.deepEqual(actual.sort(), expected.sort(), 'wrong source obligations');
  return [...ids];
}

if (import.meta.main) {
  const compiler = resolve(process.argv[2]);
  const root = resolve(import.meta.dir, '../..');
  const source = readFileSync(join(import.meta.dir, 'check-sites.grl'), 'utf8');
  mkdirSync(join(root, '.work'), { recursive: true });
  const dir = mkdtempSync(join(root, '.work/check-sites-'));
  const src = join(dir, 'operators on one line.grl');
  function run(binary, ...args) {
    const p = spawnSync(binary, args, { cwd: root, encoding: 'utf8', timeout: 90000,
      env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' } });
    assert.equal(p.status, 0, `${p.signal ?? p.error ?? ''} ${p.stdout}${p.stderr}`);
    return p.stdout;
  }
  try {
    writeFileSync(src, source);
    let first;
    for (const backend of ['native', 'llvm', 'mir-native', 'mir-llvm']) {
      const flags = backend === 'native' ? [] : [`--backend=${backend}`];
      const out = join(dir, backend);
      const status = run(compiler, ...flags, '--mir-stats', '--dump-mir', '--mir-strict', out + '.s', src);
      assert.match(status, /mir-stats: lowered=4 skipped=0/);
      const dump = readFileSync(out + '.s.mir', 'utf8');
      const ids = checkSites(source, src, dump);
      first ??= ids;
      assert.deepEqual(ids, first);
      const mutations = [
        dump.replace(/^.*overflow\.check.*$/m, ''),
        dump.replace(`; site ${ids[1]} `, `; site ${ids[0]} `),
        dump.replace(/ loc \d+ op add/, ' loc 0 op add'),
        dump.replace(/^; loc (\d+) (\d+) \d+ \d+$/m, '; loc $1 $2 3 1'),
        dump.replace(' op add', ' op sub'),
        dump.replace(/^; file (\d+) [0-9a-f]+$/m, '; file $1 41'),
      ];
      for (const corrupt of mutations) {
        assert.notEqual(corrupt, dump);
        assert.throws(() => checkSites(source, src, corrupt));
      }
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', out, src);
      checkSites(source, src, readFileSync(out + '.s.mir', 'utf8'));
      assert.equal(run(out), '');
      console.log(`${backend}: 14 operator sites, 6 bad dumps rejected, linked execution ok`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
