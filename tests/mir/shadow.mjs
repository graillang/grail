// Narrow source oracle, not the general Wave 1 counter. Match the six
// residual zero checks in shadow.grl, including an early duplicate which
// disappears from the final MIR. Don't assume sequential SSA IDs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export function checkShadow(source, path, dump, log) {
  // Every comparison has the same operand IDs. Reversing either the
  // predicate or the arguments changes the edge fact available to a reader.
  for (const [cc, name] of ['eq', 'ne', 'lt', 'le', 'gt', 'ge'].entries()) {
    const body = dump.split(`fn @f_4_main_${name}(`)[1].split('\n}')[0];
    const comparisons = body.split('\n').filter(line => line.includes(' = icmp '));
    assert.equal(comparisons.length, 1, name);
    assert.ok(comparisons[0].endsWith(` = icmp %1, %2 ; cc ${cc}`), comparisons[0]);
  }
  const hex = Buffer.from(path).toString('hex');
  const files = new Map([...dump.matchAll(/^; file (\d+) (\w+)$/gm)].map(([, i, f]) => [i, f]));
  const locs = new Map([...dump.matchAll(/^; loc (\d+) (\d+) (\d+) (\d+)$/gm)]
    .map(([, id, f, l, c]) => [id, [files.get(f), Number(l), Number(c)]]));
  const sites = [];
  let fn;
  for (const [i, line] of source.split('\n').entries()) {
    if (line.startsWith('fn ')) fn = line.match(/^fn (\w+)/)[1];
    // In branch the front end already discharges the nonzero fact. This
    // report doesn't get to claim it (nor any other non-MIR site).
    if (fn === 'branch') continue;
    for (const op of line.matchAll(/[/%]/g)) sites.push([fn, hex, i + 1, op.index + 1]);
  }
  assert.equal(sites.length, 6);
  const rows = log.trimEnd().split('\n').filter(l => / f_4_main_/.test(l));
  assert.equal(rows.length, 6, 'missing or extra shadow row');
  const defs = new Set(), ids = new Set();
  const checks = rows.map((line, i) => {
    const parts = line.split(' ');
    assert.equal(parts.length, 13, line);
    const [tag, name, id, site, loc, kind, sub, ty, a, b, rule, w, result] = parts;
    assert.equal(tag, 'check');
    assert.deepEqual([name.replace(/^f_4_main_/, ''), ...locs.get(loc)], sites[i]);
    assert.equal(loc, site);
    assert.deepEqual([kind, sub, ty, b], ['105', '0', '0', '0']);
    assert.match(id, /^[1-9]\d*$/);
    assert.match(a, /^[1-9]\d*$/);
    assert.notEqual(id, a);
    defs.add(name + ':' + id);
    ids.add(site);
    if (i !== 1) assert.deepEqual([rule, w, result], ['0', '0', 'checked']);
    return { id, a, w, rule, result, site };
  });
  assert.equal(defs.size, 6);
  assert.equal(ids.size, 6);
  const [lhs, rhs, d, r, old, fresh] = checks;
  assert.deepEqual([rhs.rule, rhs.w, rhs.a, rhs.result], ['2', lhs.id, lhs.a, 'proved']);
  assert.notEqual(d.a, r.a, 'changed argument');
  assert.notEqual(old.a, fresh.a, 'changed load');
  // Match each surviving operand and location to its post-optimization guard.
  for (const [i, check] of checks.entries()) {
    const body = dump.split(`fn @f_4_main_${sites[i][0]}(`)[1].split('\n}')[0];
    const active = body.includes(`zero.check %${check.a} ; site ${check.site} loc ${check.site}\n`);
    assert.equal(active, i !== 1);
  }
}

if (import.meta.main) {
  const compiler = resolve(process.argv[2]);
  const root = resolve(import.meta.dir, '../..');
  const source = readFileSync(join(import.meta.dir, 'shadow.grl'), 'utf8');
  mkdirSync(join(root, '.work'), { recursive: true });
  const dir = mkdtempSync(join(root, '.work/shadow-'));
  const src = join(dir, 'shadow source.grl');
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
        /mir-stats: lowered=11 skipped=0/);
      const dump = readFileSync(out + '.s.mir', 'utf8');
      const log = readFileSync(out + '.s.mir.shadow', 'utf8');
      checkShadow(source, src, dump, log);
      const changedPredicate = dump.replace(' = icmp %1, %2 ; cc 0\n', ' = icmp %1, %2 ; cc 1\n');
      assert.notEqual(changedPredicate, dump);
      assert.throws(() => checkShadow(source, src, changedPredicate, log));
      const rows = log.trimEnd().split('\n').map(l => l.split(' '));
      const mutations = [
        r => r.splice(1, 1), r => r.push(r[0]), r => { r[1][11] = r[1][2]; },
        r => { r[2][4] = r[0][4]; }, r => { r[3][3] = r[0][3]; },
        r => { r[3][8] = r[2][8]; }, r => { r[5][8] = r[4][8]; },
        r => { r[5][10] = '2'; r[5][11] = r[4][2]; r[5][12] = 'proved'; },
        r => { r[0][6] = '10'; }, r => { r[0][7] = '9'; },
      ];
      for (const mutate of mutations) {
        const changed = rows.map(r => [...r]);
        mutate(changed);
        assert.notDeepEqual(rows, changed);
        assert.throws(() => checkShadow(source, src, dump, changed.map(r => r.join(' ')).join('\n')));
      }
      // A linked result must carry its own report, not inherit the direct one.
      const exe = out + '-linked';
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', exe, src);
      checkShadow(source, src, readFileSync(exe + '.s.mir', 'utf8'), readFileSync(exe + '.s.mir.shadow', 'utf8'));
      assert.equal(run(exe), '');
      console.log(`${backend}: six pre-SCCP guards, one proved duplicate, six predicates, eleven corruptions rejected, linked execution ok`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
