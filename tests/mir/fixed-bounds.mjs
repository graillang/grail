import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Independent source and SSA oracle for this fixture. Check the original
// parameter, not just equality of two potentially mis-lowered operands.
export const traps = [[4, 4], [4, 4], [5, 4], [3, 3], ['18446744073709551615', 4], [4, 4]]
  .map(([index, length], i) => ['x'.repeat(i + 1), `index ${index} out of bounds for length ${length}`]);

export function checkFixed(source, path, dump, typed, shadow) {
  const hex = Buffer.from(path).toString('hex');
  const file = dump.match(new RegExp(`^; file (\\d+) ${hex}$`, 'm'))?.[1];
  assert.ok(file);
  const inputs = [];
  for (const [i, line] of source.split('\n').entries()) {
    const fn = /^fn (\w+)\(a: &(?:mut )?\[(\d+)\]u(8|64),/.exec(line);
    if (!fn) continue;
    for (const m of line.matchAll(/a\[([ij])\]/g)) {
      inputs.push([`f_4_main_${fn[1]}`, String(i + 1), String(m.index + 2), fn[2], String(Number(fn[3]) / 8), m[1] === 'i' ? '1' : '2']);
    }
  }
  assert.equal(inputs.length, 6);
  const rows = typed.trimEnd().split('\n').map(l => l.split(' ')).filter(r => r[0] === 'fixed' && r[2] === hex);
  const checks = shadow.trimEnd().split('\n').map(l => l.split(' '))
    .filter(r => r[1]?.startsWith('f_4_main_') && r[5] === '104');
  assert.equal(rows.length, 6);
  assert.equal(checks.length, 6);
  assert.equal(new Set(checks.map(c => c[3])).size, 6);
  for (const [i, [name, line, col, n, stride, param]] of inputs.entries()) {
    const [tag, symbol, f, l, c, op, base, slot, length, width, id, status] = rows[i];
    assert.equal(rows[i].length, 12);
    assert.deepEqual([tag, symbol, f, l, c, op, length, width, status], ['fixed', name, hex, line, col, '91', n, stride, 'checked']);
    assert.match(base, /^\d+$/);
    assert.match(slot, /^\d+$/);
    assert.match(id, /^[1-9]\d*$/);
    const [, , , site, , , , , index, limit] = checks[i];
    assert.deepEqual(checks[i], ['check', name, id, site, site, '104', '0', '0', index, limit, '0', '0', 'checked']);
    assert.ok(dump.includes(`; loc ${site} ${file} ${line} ${col}\n`));
    const body = dump.split(`fn @${name}(`)[1].split('\n}')[0];
    const guard = `bounds.check %${index}, %${limit} ; site ${site} loc ${site}`;
    const parts = body.split(guard + '\n');
    assert.equal(parts.length, 2);
    const [defs, after] = parts;
    assert.ok(defs.includes(`%${index}: u64 = param #${param}\n`));
    assert.ok(defs.includes(`%${limit}: u64 = const.int ${n}\n`));
    const call = /^  %\d+: u64 = call @rt_aslotu\(%(\d+), %(\d+), %(\d+)\)\n/.exec(after);
    assert.ok(call);
    assert.equal(call[2], index);
    assert.ok(defs.includes(`%${call[3]}: u64 = const.int ${stride}\n`));
    const addr = defs.match(new RegExp(`^  %${call[1]}: u64 = op53 %(\\d+)$`, 'm'));
    assert.ok(addr);
    assert.match(defs, new RegExp(`^  %${addr[1]}: &(?:mut )?u64 = param #0$`, 'm'));
  }
}

// The local array's address and the sized index arrive via distinct
// conversions. Check the promoted definitions as well as the raw ledger.
export function checkLocals(source, path, dump, typed, shadow) {
  const hex = Buffer.from(path).toString('hex');
  const rows = typed.trimEnd().split('\n').map(l => l.split(' ')).filter(r => r[0] === 'fixed' && r[2] === hex);
  const guards = shadow.trimEnd().split('\n').map(l => l.split(' ')).filter(r => r[1]?.startsWith('f_4_main_') && r[5] === '104');
  const names = ['local4', 'sized', 'sized', 'arg4', 'small', 'signed_bits'];
  assert.equal(rows.length, names.length);
  assert.equal(guards.length, names.length);
  for (const [i, name] of names.entries()) {
    const fn = `f_4_main_${name}`;
    const row = rows[i], g = guards[i];
    const line = source.split('\n')[Number(row[3]) - 1];
    const subscript = name === 'signed_bits' ? '[i.wrap_u64()]' : '[i]';
    assert.ok(line.startsWith(subscript, Number(row[4]) - 1));
    assert.equal(row[1], fn);
    assert.equal(g[1], fn);
    assert.deepEqual(row.slice(10), [g[2], 'checked']);
    const body = dump.split(`fn @${fn}(`)[1].split('\n}')[0];
    const [before, after] = body.split(`bounds.check %${g[8]}, %${g[9]} ; site ${g[3]} loc ${g[4]}\n`);
    assert.ok(after);
    const call = /^  %\d+: u64 = call @rt_aslotu\(%(\d+), %(\d+), %\d+\)/.exec(after);
    assert.equal(call?.[2], g[8]);
    if (name === 'local4' || name === 'small') {
      const addr = before.match(new RegExp(`^  %${call[1]}: u64 = op53 %(\\d+)$`, 'm'));
      assert.ok(addr);
      assert.ok(before.includes(`%${addr[1]}: &mut u8 = local.addr `));
    }
    if (name === 'signed_bits') {
      const cast = before.match(new RegExp(`^  %${g[8]}: u64 = op52 %(\\d+)$`, 'm'));
      assert.ok(cast);
      assert.ok(before.includes(`%${cast[1]}: i64 = param #0\n`));
    }
    if (name === 'small') {
      const ext = before.match(new RegExp(`^  %${g[8]}: u64 = zext %(\\d+)$`, 'm'));
      assert.ok(ext);
      assert.ok(before.includes(`%${ext[1]}: u8 = trunc `));
    }
  }
}

if (import.meta.main) {
  const compiler = resolve(process.argv[2]);
  const root = resolve(import.meta.dir, '../..');
  const source = readFileSync(join(import.meta.dir, 'fixed-bounds.grl'), 'utf8');
  mkdirSync(join(root, '.work'), { recursive: true });
  const dir = mkdtempSync(join(root, '.work/fixed-'));
  const src = join(dir, 'fixed source.grl');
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
        /mir-stats: lowered=7 skipped=0/);
      const shadow = readFileSync(out + '.s.mir.shadow', 'utf8');
      const dump = readFileSync(out + '.s.mir', 'utf8');
      const typed = readFileSync(out + '.s.mir.typed', 'utf8');
      checkFixed(source, src, dump, typed, shadow);
      for (const bad of [dump.replace('bounds.check', 'omitted'), dump.replace('const.int 4', 'const.int 5'),
          dump.replace('const.int 8', 'const.int 2'), dump.replace('rt_aslotu', 'rt_slotu'),
          dump.replace(/(call @rt_aslotu\(%\d+, )%\d+/, '$1%999'), dump.replace(/bounds.check %\d+/, 'bounds.check %999'),
          dump.replace(/(fn @f_4_main_pair\([\s\S]*?)param #2/, '$1param #1')]) {
        assert.notEqual(bad, dump);
        assert.throws(() => checkFixed(source, src, bad, typed, shadow));
      }
      assert.throws(() => checkFixed(source, src, dump, typed.replace('checked', 'gap'), shadow));
      assert.throws(() => checkFixed(source, src, dump, typed, shadow.replace(' 104 ', ' 105 ')));
      const exe = out + '-linked';
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', exe, src);
      checkFixed(source, src, readFileSync(exe + '.s.mir', 'utf8'), readFileSync(exe + '.s.mir.typed', 'utf8'),
        readFileSync(exe + '.s.mir.shadow', 'utf8'));
      assert.equal(run(exe, ''), '');
      for (const [arg, reason] of traps) {
        const p = spawnSync(exe, [arg], { encoding: 'utf8', timeout: 10000 });
        assert.equal(p.signal, 'SIGABRT');
        assert.equal(p.stdout, '');
        assert.equal(p.stderr.split('\n')[0], `error: ${reason}`);
      }
      console.log(`${backend}: six fixed guards, nine mutations rejected, linked ok and six traps`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
