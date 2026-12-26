// Narrow offline verification of shared scalar return origins. The dump
// erases lifetime names: recover them from explicit, complete source headers.
// This does not certify erased events, source equivalence or emitted code.
import assert from 'node:assert/strict';

// Closed subset: named shared loans and bool flags, no imports, strings,
// comments, nested functions or effects. Fail closed on any other header.
function contracts(source) {
  const all = new Map();
  assert.match(source, /^[\w\s,:&(){};=>-]+$/);
  const [prefix, ...parts] = source.trim().split(/\bfn\s+/);
  assert.equal(prefix, '');
  for (const part of parts) {
    const head = /^([a-zA-Z_]\w*)\(([^()]*)\)\s*->\s*&([a-zA-Z_]\w*)\s+u64\s*\{/.exec(part);
    const name = head?.[1] ?? 'main';
    const symbol = `f_4_main_${name}`;
    assert.ok(!all.has(symbol), `duplicate ${name}`);
    if (name === 'main') {
      assert.match(part.trim(), /^main\(\)\s*\{\s*\}$/);
      all.set(symbol, { header: `fn @${symbol}() -> void {` });
      continue;
    }
    let depth = 1;
    for (const c of part.slice(head[0].length).trim()) {
      assert.ok(depth > 0, `unexpected text after ${name}`);
      if (c === '{') depth++;
      if (c === '}') depth--;
    }
    assert.equal(depth, 0, `unterminated ${name}`);
    const names = new Set();
    const params = head[2].split(',').map(p => {
      const spec = /^([a-zA-Z_]\w*):\s*(?:bool|&([a-zA-Z_]\w*)\s+u64)$/.exec(p.trim());
      assert.ok(spec && !names.has(spec[1]) && spec[2] !== 'mut', `${name}: unsupported parameter ${p}`);
      names.add(spec[1]);
      return { name: spec[1], type: spec[2] ? '&u64' : 'u64', returns: spec[2] === head[3] };
    });
    assert.ok(params.some(p => p.returns), `${name}: unbound result`);
    const abi = params.map(p => `${p.name}: ${p.type}`).join(', ');
    all.set(symbol, { params, header: `fn @${symbol}(${abi}) -> &u64 {` });
  }
  assert.ok(all.size > 1 && all.has('f_4_main_main'), 'need reference functions and empty main');
  return all;
}

// Acyclic, closed MIR only. Inputs arrive on predecessor edges. At joins a
// register is available only if defined on every path; a PHI reads each
// predecessor's own outgoing state. Track all possible roots of a result.
function verify(symbol, lines, all, stats) {
  const { params } = all.get(symbol);
  const blocks = new Map(), defined = new Set();
  let bb;
  for (const line of lines) {
    if (!bb) {
      const id = /^(bb\d+):$/.exec(line)?.[1];
      assert.ok(id && !blocks.has(id), `${symbol}: unexpected ${line}`);
      bb = { id, prev: new Map(), code: [] };
      blocks.set(id, bb);
    } else if (line.startsWith('  %')) bb.code.push(line);
    else {
      const term = /^  (?:ret (%\d+)|br (bb\d+)|condbr (%\d+), (bb\d+), (bb\d+))$/.exec(line);
      assert.ok(term, `${symbol} ${bb.id}: unexpected ${line}`);
      bb.ret = term[1];
      bb.cond = term[3];
      bb.next = bb.ret ? [] : term[2] ? [term[2]] : [term[4], term[5]];
      bb = undefined;
    }
  }
  const entry = blocks.get('bb0');
  assert.ok(entry && !bb, `${symbol}: missing entry or terminator`);
  for (const b of blocks.values()) for (const id of b.next) {
    assert.ok(id !== 'bb0' && blocks.has(id), `${symbol}: invalid target ${id}`);
    blocks.get(id).prev.set(b.id, b);
  }
  const ready = new Set([entry]);
  for (const b of ready) {
    const where = `${symbol} ${b.id}`;
    const incoming = [...b.prev.values()];
    const state = new Map(incoming[0]?.out);
    for (const id of state.keys()) if (!incoming.every(p => p.out.has(id))) state.delete(id);
    function read(id, type, env = state) {
      const value = env.get(id);
      assert.ok(value?.type === type, `${where}: unavailable ${type} ${id}`);
      return value.roots;
    }
    let nextParam = 0, phiPrefix = true;
    for (const line of b.code) {
      const def = /^  (%[1-9]\d*): (&u64|u64|bool) = (.+)$/.exec(line);
      assert.ok(def && !defined.has(def[1]), `${where}: unexpected ${line}`);
      const [, id, type, expr] = def;
      defined.add(id);
      const roots = new Set();
      const include = values => { for (const root of values) roots.add(root); };
      const call = /^call @(\w+)\((%\d+(?:, %\d+)*)\)$/.exec(expr);
      if (b === entry && nextParam < params.length) {
        const p = params[nextParam];
        assert.ok(type === p.type && expr === `param #${nextParam}`, `${where}: expected ${p.name}`);
        if (type === '&u64') roots.add(p);
        nextParam++;
      } else if (type === 'bool' && /^trunc %\d+$/.test(expr)) {
        read(expr.slice(6), 'u64');
      } else if (type === '&u64' && call) {
        const args = call[2].split(', ');
        const formals = all.get(call[1])?.params;
        assert.ok(formals?.length === args.length, `${where}: missing contract for ${expr}`);
        // Every root allowed by the contract, not just ones observed in
        // the current callee implementation. Verify each callee separately.
        formals.forEach((p, i) => {
          const actual = read(args[i], p.type);
          if (p.returns) include(actual);
        });
        stats.calls++;
      } else if (type === '&u64' && expr.startsWith('phi ') && phiPrefix) {
        const todo = new Map(b.prev);
        for (const edge of expr.slice(4).split(', ')) {
          const pair = /^\[(bb\d+): (%\d+)\]$/.exec(edge);
          assert.ok(pair && todo.has(pair[1]), `${where}: unexpected input ${edge}`);
          include(read(pair[2], type, todo.get(pair[1]).out));
          todo.delete(pair[1]);
        }
        assert.equal(todo.size, 0, `${where}: missing PHI input`);
        stats.phis++;
      } else assert.fail(`${where}: unsupported ${line}`);
      phiPrefix = expr.startsWith('phi ');
      state.set(id, { type, roots });
    }
    if (b === entry) assert.equal(nextParam, params.length, `${where}: missing parameter`);
    if (b.cond) read(b.cond, 'bool');
    if (b.ret) {
      const roots = read(b.ret, '&u64');
      assert.ok(roots.size, `${where}: no origin for ${b.ret}`);
      for (const p of roots) assert.ok(p.returns, `${where}: ${b.ret} may return input ${p.name}`);
      stats.returns++;
    }
    b.out = state;
    for (const id of b.next) {
      const to = blocks.get(id);
      if ([...to.prev.values()].every(p => p.out)) ready.add(to);
    }
  }
  assert.equal(ready.size, blocks.size, `${symbol}: cyclic or unreachable blocks`);
}

export function checkOrigins(source, mir) {
  const all = contracts(source);
  const pending = new Map(all);
  const stats = { returns: 0, calls: 0, phis: 0 };
  const preamble = '; grail mir 1.0 module grail\n';
  assert.ok(mir.startsWith(preamble), 'missing MIR module header');
  const bodies = mir.slice(preamble.length).split('\n}\n');
  // Match a complete, closed module: no missing, duplicate or external bodies.
  assert.equal(bodies.pop(), '');
  for (const body of bodies) {
    const [header, ...lines] = body.split('\n');
    const symbol = /^fn @(\w+)\(/.exec(header)?.[1];
    assert.ok(symbol && pending.get(symbol)?.header === header, `unexpected header: ${header}`);
    pending.delete(symbol);
    if (symbol === 'f_4_main_main') assert.deepEqual(lines, ['bb0:', '  ret']);
    else verify(symbol, lines, all, stats);
  }
  assert.equal(pending.size, 0, 'missing body');
  return stats;
}

// A linked fixture also contains the standard library. Select the complete
// main module, never a caller-provided subset of its names. A call to an
// external definition still fails: it has no local origin contract.
export function checkMainOrigins(source, mir) {
  const lines = mir.split('\n');
  const selected = [lines[0]];
  let main = false;
  for (const line of lines.slice(1)) {
    assert.ok(!line.startsWith('extern fn @f_4_main_'), `missing body: ${line}`);
    if (line.startsWith('fn @f_4_main_')) main = true;
    if (main) selected.push(line);
    if (line === '}') main = false;
  }
  return checkOrigins(source, selected.join('\n') + '\n');
}
