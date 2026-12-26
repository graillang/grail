// The caller supplies the input bytes. A path in the report is only a key,
// never a filename to open. Use byte offsets, including inside UTF-8 comments.
import assert from 'node:assert/strict';
import { templateInputs } from './audit-mir-templates.mjs';

function input(bytes) {
  const lines = [0];
  for (let i = 0; i < bytes.length; i++) if (bytes[i] === 10) lines.push(i + 1);
  function offset(line, col) {
    const pos = lines[line - 1] + Number(col);
    assert.ok(pos <= (lines[line] ?? bytes.length), `invalid location ${line}:${col}`);
    return pos - 1;
  }
  return { bytes, offset };
}

// Tokenize just the bounded declaration. No dependence on the compiler's
// lexer, SSA, proof or token offsets. Unknown non-trivia must reach the parser.
function tokens(text, start) {
  const words = [], match = /[a-zA-Z_]\w*|[0-9]+|:=|->|./sy;
  let depth = 0;
  for (let i = 0; i < text.length;) {
    if (text.startsWith('/*', i)) { depth++; i += 2; continue; }
    if (depth && text.startsWith('*/', i)) { depth--; i += 2; continue; }
    if (depth || /[ \r\n\t\f]/.test(text[i])) { i++; continue; }
    if (text.startsWith('//', i)) {
      i = text.indexOf('\n', i);
      assert.ok(i >= 0, 'comment extends past declaration');
      continue;
    }
    match.lastIndex = i;
    const [s] = match.exec(text);
    words.push({ s, pos: start + i });
    i += s.length;
  }
  assert.ok(!depth && words.length <= 512, 'bad source token range');
  return words;
}

function verifyPlan(symbol, { bytes, offset }, { start, end, nodes, root, arity }) {
  assert.ok(end <= bytes.length && end - start <= 8192, 'bad source extent');
  const text = bytes.toString('latin1', +start, +end);
  assert.ok(text.startsWith('fn') && text.endsWith('}'), 'bad source boundary');
  const words = tokens(text, +start), names = new Map(), arrays = new Set();
  let pos = 0, next = 0;
  const peek = () => words[pos]?.s;
  function take(s) {
    const t = words[pos++];
    assert.ok(t && (typeof s === 'string' ? s === t.s : s.test(t.s)), `expected ${s} at token ${pos}`);
    return t;
  }
  const name = () => take(/^[a-zA-Z_]\w*$/);
  function bind(t, id) {
    assert.ok(!names.has(t.s), `duplicate binding: ${t.s}`);
    names.set(t.s, id);
  }
  function node(t, kind, a = 0, b = 0, value = 0) {
    const row = nodes[next++];
    assert.ok(row, `unreported source node: ${next}`);
    assert.equal(offset(row[6], row[7]), t.pos, `source location of node ${next}`);
    assert.deepEqual(row.slice(2, 6), [kind, a, b, value].map(String), `source node ${next}`);
    return next;
  }
  const decimal = () => take(/^[0-9]+$/);
  const operator = (t, a, b) => node(t, t.s.charCodeAt(0), a, b);
  function primary() {
    if (peek() === '(') {
      take('(');
      const id = sum();
      take(')');
      return id;
    }
    if (/^[0-9]/.test(peek())) {
      const t = decimal();
      return node(t, 2, 0, 0, BigInt(t.s));
    }
    const base = names.get(name().s);
    assert.ok(base, 'unknown source value');
    if (!arrays.has(base)) return base;
    const t = take('['), index = names.get(name().s);
    assert.ok(index && !arrays.has(index), 'unknown index');
    take(']');
    return operator(t, base, index);
  }
  function chain(operand, ops) {
    let x = operand();
    while (ops.includes(peek())) x = operator(take(peek()), x, operand());
    return x;
  }
  const product = () => chain(primary, ['*', '/', '%']);
  const sum = () => chain(product, ['+', '-']);
  take('fn');
  const declared = name().s;
  // Non-exported Grail symbols encode the module byte count. Runtime
  // bodies keep their source names. Don't accept an arbitrary suffix.
  const prefix = /^_?f_(\d+)_/.exec(symbol);
  if (prefix) {
    const remainder = symbol.slice(prefix[0].length);
    assert.equal(remainder.slice(+prefix[1]), '_' + declared, `source name: ${symbol}`);
  } else assert.equal(symbol, declared, `source name: ${symbol}`);
  take('(');
  while (peek() !== ')') {
    if (next) take(',');
    const param = name();
    take(':');
    if (peek() === '&') {
      take('&'); take('[');
      const size = BigInt(decimal().s);
      take(']');
      const id = node(param, 3, size, 0, next);
      arrays.add(id);
      bind(param, id);
    } else bind(param, node(param, 1, 0, 0, next));
    take('u64');
  }
  assert.equal(next, +arity, 'source arity');
  take(')'); take('->'); take('u64'); take('{');
  while (words[pos + 1]?.s === ':=') {
    const local = name();
    take(':='); bind(local, sum()); take(';');
  }
  const explicit = peek() === 'return';
  if (explicit) take('return');
  assert.equal(sum(), +root, 'source return value');
  if (explicit) take(';');
  take('}');
  assert.ok(pos === words.length && next === nodes.length, 'incomplete source match');
}

export function origins(sources, typed, matched, templates) {
  const imported = templates && templateInputs(templates);
  const files = new Map(), seen = new Set();
  for (const [path, bytes] of sources ?? []) files.set(Buffer.from(path).toString('hex'), input(bytes));
  const counts = () => ({ checked: 0, gap: 0, fallback: 0 });
  const result = { verified: counts(), unmapped: counts(), plans: 0 };
  if (imported) result.templates = counts();
  for (const row of typed) {
    const [, fn, path, line, col, op] = row, file = files.get(path);
    if (!file) {
      const lines = imported?.lookup(path, fn);
      if (!lines) { result.unmapped[row.at(-1)]++; continue; }
      assert.equal(lines[line - 1]?.charCodeAt(col - 1), +op, `template byte: ${fn} at ${line}:${col}`);
      result.templates[row.at(-1)]++;
      continue;
    }
    assert.equal(file.bytes[file.offset(line, col)], +op, `source byte: ${fn} at ${line}:${col}`);
    seen.add(path);
    result.verified[row.at(-1)]++;
  }
  for (const [symbol, plan] of matched) {
    if (!files.has(plan.path)) continue;
    verifyPlan(symbol, files.get(plan.path), plan);
    seen.add(plan.path);
    result.plans++;
  }
  imported?.finish();
  assert.ok((seen.size || templates?.size) && seen.size === files.size, 'source supplied without a typed site or matched plan');
  return result;
}
