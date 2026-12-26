#!/usr/bin/env bun
// Reconcile a single --dump-mir output and its three sidecars. Do not
// follow source paths in the dump or count two views of a check twice.
import assert from 'node:assert/strict';
import { origins } from './audit-mir-inputs.mjs';
import { auditArithmetic } from './audit-mir-divisors.mjs';
import { verifyFlow } from './audit-mir-flow.mjs';
import { readFileSync } from 'node:fs';

const subop = new Map([['43', '10'], ['45', '11'], ['42', '12']]);
// IDs in the MIR 1.0 built-in type table. Never infer signedness from
// the guard we are trying to check.
const types = new Map([['8:1', '2'], ['8:0', '3'], ['16:1', '4'], ['16:0', '5'],
  ['32:1', '6'], ['32:0', '7'], ['64:1', '8']]);
const decimal = /^(0|[1-9]\d*)$/;
const positive = /^[1-9]\d*$/;
const hex = /^(?:[0-9a-f]{2})+$/;
const key = (fn, id) => `${fn} %${id}`;
function rows(text) {
  if (!text) return [];
  assert.ok(text.endsWith('\n'), 'unterminated record');
  return text.slice(0, -1).split('\n').map(l => l.split(' '));
}
function insert(table, id, row) {
  assert.ok(!table.has(id), `duplicate ${id}`);
  table.set(id, row);
}
function count(table, status) {
  assert.ok(Object.hasOwn(table, status), `unexpected status: ${status}`);
  table[status]++;
}

function guards(mir, shadow, result) {
  assert.ok(mir.startsWith('; grail mir 1.0 module '), 'unknown MIR version');
  const files = new Map(), locations = new Map(), checks = new Map();
  for (const [, id, path] of mir.matchAll(/^; file (\d+) (\S+)$/gm)) insert(files, id, path);
  for (const [, id, file, line, col] of mir.matchAll(/^; loc (\d+) (\d+) (\d+) (\d+)$/gm)) {
    assert.ok(files.has(file), `missing file ${file}`);
    insert(locations, id, [files.get(file), line, col]);
  }
  for (const row of rows(shadow)) {
    const [tag, fn, id, site, loc, kind, op, ty, a, b, rule, witness, status] = row;
    const k = key(fn, id);
    assert.ok(tag === 'check' && row.length === 13 && row.slice(2, 12).every(n => decimal.test(n)), `bad shadow row: ${k}`);
    assert.ok(fn && id !== '0' && site !== '0' && site === loc && locations.has(loc), `missing site: ${k}`);
    assert.ok(a !== '0' && (kind === '105') === (b === '0'), `bad operands: ${k}`);
    assert.ok(['104', '105', '106'].includes(kind), `unknown guard kind: ${k}`);
    count(result, status);
    assert.equal(rule === '0', status === 'checked' || status === 'skipped', `claim/status mismatch: ${k}`);
    assert.ok(Number(rule) <= 6 && (witness !== '0') === ['2', '3', '5', '6'].includes(rule), `bad witness: ${k}`);
    insert(checks, k, { fn, id, loc, kind, op, ty, a, b, site: locations.get(loc), witness, rule, status });
  }
  for (const [k, g] of checks) {
    if (!['2', '5'].includes(g.rule)) continue;
    const prior = key(g.fn, g.witness);
    const p = checks.get(prior);
    assert.ok(prior !== k && p && p.kind === g.kind && p.op === g.op && p.ty === g.ty, `missing or wrong prior: ${k}`);
  }
  return checks;
}

function decisions(records, checks, result) {
  const indexed = new Map();
  for (const row of records) {
    const [tag, fn, path, line, col, op, , , width, sign] = row;
    const id = row.at(-2), status = row.at(-1), k = key(fn, id);
    assert.ok(fn && hex.test(path) && positive.test(line) && positive.test(col), `bad origin: ${k}`);
    assert.ok(row.length === (tag === 'word' ? 10 : 12) && row.slice(3, -1).every(n => decimal.test(n)), `bad typed row: ${k}`);
    assert.ok(Object.hasOwn(result, tag), `unexpected decision: ${tag}`);
    count(result[tag], status);
    const div = op === '47' || op === '37';
    const expected = tag === 'fixed' ? ['104', '0', '0'] : div ? ['105', '0', '0']
      : ['106', subop.get(op), tag === 'word' ? '9' : types.get(`${width}:${sign}`)];
    assert.ok(tag === 'fixed' ? op === '91' && width !== '0' && sign !== '0'
      : expected.every(Boolean) && (tag === 'word' || types.has(`${width}:${sign}`)), `bad typed operation: ${k}`);
    assert.equal(status === 'checked', id !== '0', `bad decision ID: ${k}`);
    if (status !== 'checked') continue;
    const g = checks.get(k);
    assert.ok(g, `no guard for ${k}`);
    assert.deepEqual([g.kind, g.op, g.ty], expected, `guard type: ${k}`);
    assert.deepEqual(g.site, [path, line, col], `guard origin: ${k}`);
    insert(indexed, k, { op, site: g.site, tag, width, stride: sign, status: g.status });
  }
  return indexed;
}

const maxWord = (1n << 64n) - 1n;

// A source-only identity can justify a missing check even when its value
// is not known. Otherwise require two constants and an exact word result.
function constant(literals, id, { op, a, b }) {
  const x = literals.get(a), y = literals.get(b);
  if (y === undefined) return false;
  if (x === undefined) {
    if (op === '47' || op === '37') return y !== 0n;
    if (op === '42') return y <= 1n;
    return (op === '43' || op === '45') && y === 0n;
  }
  let value;
  if (op === '43') value = x + y;
  else if (op === '45') value = x - y;
  else if (op === '42') value = x * y;
  else if (op === '47' && y !== 0n) value = x / y;
  else if (op === '37' && y !== 0n) value = x % y;
  else return false;
  if (value < 0n || value > maxWord) return false;
  literals.set(id, value);
  return true;
}

// Node IDs are local to the source plan. The reports don't name the MIR
// definition of every leaf, but all uses of a leaf must agree. Distinct
// source definitions in this straight-line slice cannot share an SSA ID.
function definitions(fn) {
  const values = new Map(), owners = new Map();
  return (node, id) => {
    assert.ok(!values.has(node) || values.get(node) === id, `inconsistent value: ${fn} node ${node}`);
    assert.ok(!owners.has(id) || owners.get(id) === node, `aliased value: ${key(fn, id)}`);
    values.set(node, id);
    owners.set(id, node);
  };
}

// A matched source body accounts for every operation in its plan. A
// constant has no witness. A repeated operation cites a previous check;
// it cannot turn that one check into two independent matches.
function ledger(text, checks, indexed, counts, bindings) {
  const [version, ...blocks] = text.split('\nfn ');
  assert.equal(version, blocks.length ? 'grail source 1' : 'grail source 1\n');
  const used = new Set(), matched = new Map();
  for (const [j, block] of blocks.entries()) {
    const [head, ...body] = rows(j + 1 === blocks.length ? block : block + '\n');
    const [fn, path, start, end, arity, root, status] = head;
    assert.ok(head.length === 7 && fn && hex.test(path) && head.slice(2, 6).every(n => decimal.test(n))
      && BigInt(start) < BigInt(end), `bad declaration: ${fn}`);
    count(counts, status);
    if (status === 'unsupported') {
      assert.deepEqual([arity, root, body.length], ['0', '0', 0]);
      continue;
    }
    const nodes = [], ops = new Map(), prior = new Map(), literals = new Map();
    for (const row of body) {
      if (row[0] !== 'node') break;
      const [, id, op, a, b, value, line, col] = row;
      assert.ok(row.length === 8 && row.slice(1).every(n => decimal.test(n)) && +id === nodes.length + 1, `bad node: ${fn}`);
      assert.ok(positive.test(line) && positive.test(col), `bad node site: ${fn}`);
      if (+id <= +arity) {
        assert.ok(b === '0' && value === String(+id - 1), `bad parameter: ${fn}`);
        assert.ok(op === '3' ? a !== '0' && BigInt(a) <= maxWord / 8n : op === '1' && a === '0');
      } else if (op === '2') {
        assert.ok(a === '0' && b === '0' && BigInt(value) <= maxWord, `bad literal: ${fn}`);
        literals.set(id, BigInt(value));
      } else {
        assert.ok(['43', '45', '42', '47', '37', '91'].includes(op) && +a > 0 && +b > 0 && +a < +id && +b < +id,
          `bad operation: ${fn} node ${id}`);
        assert.ok(value === '0' && (op === '91') === (nodes[a - 1][2] === '3') && nodes[b - 1][2] !== '3',
          `bad operands: ${fn} node ${id}`);
        insert(ops, id, { op, a, b, site: [path, line, col] });
      }
      nodes.push(row);
    }
    assert.ok(+root > 0 && +root <= nodes.length && +arity <= nodes.length && nodes[root - 1][2] !== '3', `bad root: ${fn}`);
    const binds = body.slice(nodes.length);
    if (status !== 'matched') { assert.equal(binds.length, 0); continue; }
    assert.ok(!matched.has(fn), `duplicate match: ${fn}`);
    matched.set(fn, { nodes, binds, root, literals, path, start, end, arity });
    const bind = definitions(fn);
    for (const row of binds) {
      const [tag, id, result, witness, reason] = row, n = ops.get(id);
      assert.ok(tag === 'bind' && row.length === 5 && n && positive.test(result) && decimal.test(witness), `bad binding: ${fn}`);
      assert.equal(id, ops.keys().next().value, `binding order: ${fn}`);
      ops.delete(id);
      bind(id, result);
      count(bindings, reason);
      const k = key(fn, witness);
      if (reason === 'constant') {
        assert.equal(witness, '0');
        assert.ok(constant(literals, id, n), `unsupported constant: ${fn} node ${id}`);
        continue;
      }
      if (reason === 'prior') {
        assert.ok(subop.has(n.op));
        assert.deepEqual(prior.get(k), [n.op, n.a, n.b], `wrong prior: ${k}`);
        continue;
      }
      const typed = indexed.get(k);
      assert.ok(typed && !used.has(k), `unmatched source check: ${k}`);
      assert.equal(typed.tag, n.op === '91' ? 'fixed' : 'word');
      assert.deepEqual([typed.op, typed.site], [n.op, n.site], `source origin: ${k}`);
      const g = checks.get(k);
      if (subop.has(n.op)) {
        assert.equal(result, witness, `overflow result: ${k}`);
        bind(n.a, g.a);
        bind(n.b, g.b);
      } else {
        assert.notEqual(result, witness, `void guard as result: ${k}`);
        bind(n.b, g.a);
      }
      if (n.op === '91') {
        const array = nodes[n.a - 1];
        assert.equal(array[2], '3', `source base: ${k}`);
        assert.deepEqual([typed.width, typed.stride], [array[3], '8'], `source shape: ${k}`);
      }
      used.add(k);
      prior.set(k, [n.op, n.a, n.b]);
    }
    assert.equal(ops.size, 0, `missing binding: ${fn}`);
  }
  for (const [k, g] of checks) {
    if (matched.has(g.fn)) assert.ok(used.has(k), `unbound check: ${k}`);
  }
  return { used, matched };
}

// Shadow runs before the last optimizations. A check can disappear in the
// final dump, but a surviving check must still have its original witness.
// Compare a multiset: void checks have no result ID in the text format.
const names = new Map([['10', 'add'], ['11', 'sub'], ['12', 'mul']]);
const widths = new Map([['9', 'u64'], ...Array.from(types, ([desc, id]) => {
  const [bits, signed] = desc.split(':');
  return [id, (signed === '1' ? 'i' : 'u') + bits];
})]);
function instruction({ id, loc, kind, op, ty, a, b }) {
  const site = ` ; site ${loc} loc ${loc}`;
  if (kind === '104') return `bounds.check %${a}, %${b}${site}`;
  if (kind === '105') return `zero.check %${a}${site}`;
  return `%${id}: ${widths.get(ty)} = overflow.check %${a}, %${b}${site} op ${names.get(op)}`;
}
function surviving(mir, checks, indexed, matched, divisors, required, signed, edges) {
  assert.ok(checks.size > 0, 'empty shadow guard inventory');
  const claims = new Map();
  const expected = new Map(), bodies = new Map(), externs = new Set();
  for (const [k, g] of checks) {
    assert.ok(indexed.has(k), `no typed witness: ${k}`);
    if (g.rule === '6' && g.status === 'proved') {
      if (!claims.has(g.fn)) claims.set(g.fn, []);
      claims.get(g.fn).push(g);
    }
    const line = `${g.fn}  ${instruction(g)}`;
    expected.set(line, (expected.get(line) ?? 0) + 1);
  }
  let fn, present = 0, start, division;
  const lines = mir.split('\n');
  for (const [pos, line] of lines.entries()) {
    if (line.startsWith('fn @')) {
      const head = /^fn @([^ (]+)\(.*\) -> .+ \{$/.exec(line);
      assert.ok(head && !fn && !bodies.has(head[1]), `unexpected function: ${line}`);
      fn = head[1];
      start = pos;
      division = false;
    } else if (line.startsWith('extern fn @')) {
      externs.add(line.slice(11).split('(')[0]);
    } else if (line === '}') {
      assert.ok(fn, 'unexpected end of function');
      bodies.set(fn, { start, pos, division });
      if (matched.has(fn)) {
        verifyFlow(fn, lines.slice(start, pos), matched.get(fn), (id, divisor) => {
          const { loc, a } = checks.get(key(fn, id));
          if (divisor) assert.equal(a, divisor, `${fn} divisor at site ${loc}`);
          return `site ${loc} loc ${loc}`;
        });
      }
      fn = undefined;
    } else if (line.includes('.check ') || line.includes(' ; site ')) {
      const k = fn + line;
      assert.ok(fn && expected.get(k) > 0, `no matching shadow guard: ${k}`);
      expected.set(k, expected.get(k) - 1);
      present++;
    } else if (/ = (?:div|rem)\b/.test(line)) {
      assert.ok(fn, `division outside function: ${line}`);
      division = true;
    }
  }
  assert.ok(!fn && present > 0, 'unterminated function or no surviving checks');
  for (const fn of matched.keys()) assert.ok(bodies.has(fn), `missing matched body: ${fn}`);
  for (const { fn } of checks.values()) assert.ok(bodies.has(fn), `missing body for ${fn}`);
  function body(name) {
    const range = bodies.get(name);
    if (!range || externs.has(name) || range.pos - range.start > 24) return;
    return lines.slice(range.start, range.pos);
  }
  for (const [name, range] of bodies) {
    if (range.division || claims.has(name)) {
      auditArithmetic(name, lines.slice(range.start, range.pos), divisors, required, body, signed, claims.get(name) ?? [], edges);
    }
  }
  return { present, shadowOnly: checks.size - present };
}

export function inventory(mir, shadow, typed, source, { requireTyped = false, requireDivisors = false, requireSigned = false, sources, templates } = {}) {
  const results = () => ({ checked: 0, proved: 0, rejected: 0, skipped: 0 });
  const decisionsByStatus = () => ({ checked: 0, gap: 0, fallback: 0 });
  const all = results(), withTyped = results(), withSource = results();
  const inputs = { word: decisionsByStatus(), fixed: decisionsByStatus(), sized: decisionsByStatus() };
  const declarations = { matched: 0, unsupported: 0, missing: 0, mismatch: 0 };
  const bindings = { checked: 0, constant: 0, prior: 0 };
  const checks = guards(mir, shadow, all);
  const records = rows(typed);
  const indexed = decisions(records, checks, inputs);
  const { used, matched } = ledger(source, checks, indexed, declarations, bindings);
  for (const [k, g] of indexed) {
    count(withTyped, g.status);
    if (used.has(k)) count(withSource, g.status);
  }
  const report = { declarations, bindings, inputs, all, withTyped, withSource,
    withoutTyped: checks.size - indexed.size, withoutSource: checks.size - used.size };
  if (requireTyped || requireDivisors || requireSigned) {
    report.divisors = { guarded: 0, constant: 0, branch: 0, selector: 0, unresolved: [] };
    report.signedEdges = { constant: 0, trap: 0, zero: 0, unresolved: [] };
    report.branchClaims = { add: 0, sub: 0 };
    report.surviving = surviving(mir, checks, indexed, matched, report.divisors, requireDivisors,
      report.signedEdges, report.branchClaims);
    const gap = report.signedEdges.unresolved[0];
    if (requireSigned && gap) throw Error(`${gap.fn} ${gap.block} ${gap.result} unresolved signed ${gap.op} edge`);
  }
  if (sources || templates) report.origins = origins(sources, records, matched, templates);
  return report;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const requireTyped = args[0] === '--require-typed';
  if (requireTyped) args.shift();
  const requireDivisors = args[0] === '--require-divisors';
  if (requireDivisors) args.shift();
  const requireSigned = args[0] === '--require-signed';
  if (requireSigned) args.shift();
  const templates = new Map();
  while (args[0] === '--template') {
    const [, label, dump] = args.splice(0, 3);
    assert.ok(label?.endsWith('.iface') && dump && !templates.has(label), 'expected --template UNIQUE.iface DUMP');
    templates.set(label, readFileSync(dump));
  }
  const [file, ...extra] = args;
  if (!file || file.startsWith('--') || (extra.length && (extra[0] !== '--sources' || extra.length < 2))) {
    throw Error('usage: bun tools/audit-mir-guards.mjs [--require-typed] [--require-divisors] [--require-signed] [--template FILE.iface DUMP]... OUTPUT.mir [--sources INPUT.grl ...]');
  }
  const sources = extra.length ? new Map(extra.slice(1).map(path => [path, readFileSync(path)])) : null;
  const read = suffix => readFileSync(file + suffix, 'utf8');
  const report = inventory(read(''), read('.shadow'), read('.typed'), read('.shadow.source'),
    { requireTyped, requireDivisors, requireSigned, sources, templates: templates.size ? templates : null });
  console.log(JSON.stringify(report, null, 2));
}
