// Operate only on caller-provided `grail iface dump` text. Never follow
// a `source` record or choose a body by searching for the expected byte.
import assert from 'node:assert/strict';

// The .inherent_N and .impl_N in a virtual path are session-local IDs.
// Find the named owner in the instantiated symbol. An impl's type digest
// is opaque here: two candidate implementations are an ambiguity, not a
// license to pick the first one (or whichever has a plausible location).
function ownerOf(symbol, unit, method) {
  const match = /^f_(\d+)_(.*)\$[0-9a-f]{16}$/.exec(symbol);
  assert.ok(match, `unsupported template symbol: ${symbol}`);
  const owner = match[2].slice(0, +match[1]);
  assert.equal(match[2].slice(+match[1]), '_' + method, `wrong template name: ${symbol}`);
  if (/^\.impl_\d+$/.test(unit)) {
    const impl = /^\.impl\$(\w+)\$(\w+)\$[0-9a-f]{16}$/.exec(owner);
    assert.ok(impl, `wrong impl symbol: ${symbol}`);
    return `impl ${impl[1]}::${impl[2]}`;
  }
  if (/^\.inherent_\d+$/.test(unit)) {
    const inherent = /^\.inherent\$(\w+)\$(\w+)$/.exec(owner);
    assert.ok(inherent, `wrong inherent symbol: ${symbol}`);
    return `inherent ${inherent[1]}::${inherent[2]}`;
  }
  assert.equal(owner, unit, `wrong module: ${symbol}`);
  return unit;
}

function bodies(path, dump) {
  const lines = dump.toString('latin1').split('\n');
  assert.equal(lines[0], 'grail-interface 31');
  const module = /^module (\w+)$/.exec(lines[1])?.[1];
  assert.ok(module && path.split('/').at(-1) === module + '.iface', `wrong interface: ${path}`);
  const table = new Map();
  let owner, name;
  for (let i = 2; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith(' ')) {
      if (line.startsWith('fn ')) {
        owner = module;
        name = /^fn \w+::(\w+) /.exec(line)?.[1];
        assert.ok(line.startsWith(`fn ${module}::${name} `), `wrong module in ${line}`);
      } else if (line !== 'body') {
        name = undefined;
        const type = /^inherent (\w+::\w+) /.exec(line)?.[1];
        const contract = /^impl [\w.]+::(\w+) for /.exec(line)?.[1];
        owner = type ? `inherent ${type}` : contract ? `impl ${module}::${contract}` : undefined;
      }
    } else if (line.startsWith('  fn ')) name = /^  fn (\w+) /.exec(line)?.[1];
    if (!owner || !name || (line !== 'body' && line !== '  body')) continue;
    const prefix = line === 'body' ? '|' : '  |';
    const source = [];
    while (lines[i + 1]?.startsWith(prefix)) source.push(lines[++i].slice(prefix.length));
    const key = `${owner}::${name}`;
    assert.equal(/^fn (\w+)\b/.exec(source[0])?.[1], name, `bad template: ${key}`);
    if (table.has(key)) {
      assert.ok(owner.startsWith('impl '), `duplicate template: ${key}`);
      table.set(key, null);
    } else table.set(key, source);
    name = undefined;
  }
  return table;
}

export function templateInputs(templates) {
  const tables = new Map(), used = new Set();
  for (const [path, bytes] of templates) tables.set(path, bodies(path, bytes));
  return {
    lookup(hex, symbol) {
      const virtual = Buffer.from(hex, 'hex').toString('utf8');
      const ref = /^(.*\.iface):([\w.]+)::(\w+)$/.exec(virtual);
      if (!ref || !tables.has(ref[1])) return false;
      const [, path, unit, method] = ref;
      const key = `${ownerOf(symbol, unit, method)}::${method}`;
      const table = tables.get(path);
      assert.ok(table.has(key), `missing template: ${key}`);
      used.add(path);
      return table.get(key);
    },
    finish() { assert.equal(used.size, tables.size, 'unused interface dump'); },
  };
}
