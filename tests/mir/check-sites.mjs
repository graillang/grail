// Narrow source oracle, not the general Wave 1 counter. Only the arithmetic in
// check-sites.grl: no strings, comments, generics or statically discharged ops.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// A second oracle checks order, signedness and data dependencies. These are
// source-level values, not MIR names; SSA numbers can change across builds.
// This models exactly the straight-line arithmetic and single-element vector
// operations in this fixture. Reject an unrecognised statement, never skip it.
function sourceFlow(source, name) {
  const [, type, body] = source.match(new RegExp(
    `^fn ${name}\\(x: ([ui]64), y: \\1\\) -> \\1 \\{\\n([^]*?)^}`, 'm'));
  const vars = new Map([['x', 'p0'], ['y', 'p1']]);
  const flow = [];
  const symbols = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '%': 'rem' };
  const op = (symbol, a, b) => {
    assert(a && b && symbols[symbol]);
    flow.push([type, symbols[symbol], a, b]);
    return `v${flow.length}`;
  };
  function read(text) {
    // Expressions consist of binary operators, variables and parentheses.
    const tokens = text.match(/[a-z]+|[()+*/%-]/g);
    assert.equal(tokens.join(''), text.replaceAll(' ', ''));
    let i = 0;
    function parse(min) {
      let left;
      if (tokens[i] === '(') {
        i++;
        left = parse(1);
        assert.equal(tokens[i++], ')');
      } else {
        left = vars.get(tokens[i++]);
        assert(left, 'unknown binding');
      }
      while (symbols[tokens[i]]) {
        const rank = ['*', '/', '%'].includes(tokens[i]) ? 2 : 1;
        if (rank < min) break;
        const symbol = tokens[i++];
        left = op(symbol, left, parse(rank + 1));
      }
      return left;
    }
    const value = parse(1);
    assert.equal(i, tokens.length);
    return value;
  }
  for (const statement of body.trim().split(';\n')) {
    const line = statement.trim();
    if (line === 'mut a := []u64[z]') vars.set('a[0]', vars.get('z'));
    else if (line.startsWith('return ')) {
      const expr = line.slice(7, -1);
      flow.push([type, 'ret', expr === 'a[0]' ? vars.get(expr) : read(expr)]);
    } else {
      const [, variable, update, rhs] = line.match(/^(?:mut )?([a-z]+|a\[0\]) ([:+*/%-])= (.+)$/);
      const right = read(rhs);
      vars.set(variable, update === ':' ? right : op(update, vars.get(variable), right));
    }
  }
  return flow;
}

// Decode only the MIR patterns used here. Every operand must refer to an
// earlier value of the right type. Never infer an operation from its location.
function loweredFlow(body) {
  const flow = [], values = new Map();
  let guard, vector;
  function value(id, type) {
    const entry = values.get(id);
    assert(entry, `unmodelled reference ${id}`);
    if (type) assert.equal(entry.type, type, `wrong width or sign for ${id}`);
    return entry.value;
  }
  for (const row of body.trim().split('\n')) {
    const line = row.trim();
    const check = line.match(/^zero\.check (%\d+) ; site /);
    if (check) {
      assert(!guard);
      guard = check[1];
      continue;
    }
    if (line.startsWith('ret ')) {
      const id = line.slice(4);
      flow.push([values.get(id)?.type, 'ret', value(id)]);
      continue;
    }
    const def = line.match(/^(%\d+): (\S+) = (.*)$/);
    if (!def) continue;
    const [, id, type, expr] = def;
    assert(!values.has(id));
    const set = v => values.set(id, { type, value: v });
    const param = expr.match(/^param #(\d+)$/);
    const arith = expr.match(/^(overflow\.check|div|rem) (%\d+), (%\d+)(?: ; site \d+ loc \d+ op (add|sub|mul))?$/);
    if (param) set(`p${param[1]}`);
    else if (arith) {
      const [, op, a, b, sub] = arith;
      if (op !== 'overflow.check') {
        assert.equal(guard, b, 'guarded the wrong divisor');
        guard = undefined;
      } else assert(sub);
      flow.push([type, sub ?? op, value(a, type), value(b, type)]);
      set(`v${flow.length}`);
    } else if (expr === 'const.int 0') set('zero');
    else if (expr.startsWith('phi ')) {
      // Signed MIN % -1 has a zero alternative. This checks dataflow, not
      // the comparison predicate or dominance (not encoded by this oracle).
      const [, rem, zero] = expr.match(/^phi \[bb\d+: (%\d+)\], \[bb\d+: (%\d+)\]$/);
      assert.equal(flow.at(-1)[1], 'rem');
      assert.equal(value(rem, type), `v${flow.length}`);
      assert.equal(value(zero, type), 'zero');
      set(value(rem, type));
    } else if (expr === 'call @rt_new()') {
      assert(!vector);
      vector = { id };
      set('vector');
    } else if (expr.startsWith('call @rt_push(')) {
      const [, vec, source] = expr.match(/^call @rt_push\((%\d+), (%\d+)\)$/);
      assert.equal(vec, vector.id);
      assert(!vector.cell);
      vector.cell = value(source, 'u64');
    } else if (expr.startsWith('call @rt_slot(')) {
      const [, vec, idx] = expr.match(/^call @rt_slot\((%\d+), (%\d+)\)$/);
      assert.equal(vec, vector.id);
      assert.equal(value(idx, 'u64'), 'zero');
      set('slot');
    } else if (expr.startsWith('op54 ')) {
      assert.equal(value(expr.slice(5), 'u64'), 'slot');
      set('ptr');
    } else if (expr.startsWith('load ')) {
      assert.equal(value(expr.slice(5), '*u64'), 'ptr');
      assert(vector.cell);
      set(vector.cell);
    } else if (expr.startsWith('call @rt_xchg(')) {
      const [, slot, source] = expr.match(/^call @rt_xchg\((%\d+), (%\d+)\)$/);
      assert.equal(value(slot, 'u64'), 'slot');
      vector.cell = value(source, 'u64');
    }
  }
  assert(!guard, 'unpaired division guard');
  return flow;
}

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
    if (name !== 'main') assert.deepEqual(loweredFlow(body), sourceFlow(source, name), `${name}: wrong operands`);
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
        dump.replace('overflow.check %1, %2', 'overflow.check %2, %1'),
        dump.replace('u64 = overflow.check', 'u32 = overflow.check'),
        dump.replace('zero.check %1', 'zero.check %2'),
        dump.replace(/div (%\d+), %1/, 'div $1, %2'),
        dump.replace('i64 = param #1', 'u64 = param #1'),
        dump.replace('i64 = rem', 'u64 = rem'),
        dump.replace('u64 = param #0', 'u64 = param #1'),
        dump.replace(/rt_xchg\((%\d+), %\d+\)/, 'rt_xchg($1, %1)'),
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
      // Same number, locations and kinds of checks; corrupt only source flow.
      for (const [from, to] of [['sum := x - y', 'sum := y - x'],
        ['(sum * y) / x', '(sum * y) / y'], ['z += y * x', 'z += x * y'],
        ['a[0] *= y', 'a[0] *= x']]) {
        const changed = source.replace(from, to);
        assert.notEqual(changed, source);
        assert.throws(() => checkSites(changed, src, dump), /wrong operands/);
      }
      run(compiler, 'build', ...(backend === 'llvm' ? ['--release'] : flags), '--no-cache', '--dump-mir', '-o', out, src);
      checkSites(source, src, readFileSync(out + '.s.mir', 'utf8'));
      assert.equal(run(out), '');
      console.log(`${backend}: 14 operator sites, ${mutations.length} bad dumps and 4 source mutations rejected, linked execution ok`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
