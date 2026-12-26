// Narrow offline verification of shared scalar return origins. The dump
// erases lifetime names: recover them from explicit, complete source headers.
// This does not certify erased events, source equivalence or emitted code.
import assert from 'node:assert/strict';
import { checkModule, graph, mainModule } from './audit-mir-ssa.mjs';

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

// Closed MIR only. Inputs arrive on predecessor edges. At joins a
// register is available only if defined on every path; a PHI reads each
// predecessor's own outgoing state. Track all possible roots of a result.
function verify(symbol, lines, all, stats) {
  const { params } = all.get(symbol);
  const { entry, values, reachable, read } = graph(symbol, lines);
  const returns = [];
  for (const value of values.values()) {
    value.roots = new Set();
    value.users = new Set();
  }
  for (const b of reachable) {
    const where = `${symbol} ${b.id}`;
    let nextParam = 0, phiPrefix = true;
    for (const v of b.defs) {
      const { expr, type, index, roots } = v;
      const call = /^call @(\w+)\((%\d+(?:, %\d+)*)\)$/.exec(expr);
      if (b === entry && nextParam < params.length) {
        const p = params[nextParam];
        assert.ok(type === p.type && expr === `param #${nextParam}`, `${where}: expected ${p.name}`);
        if (type === '&u64') roots.add(p);
        nextParam++;
      } else if (type === 'bool' && /^trunc %\d+$/.test(expr)) {
        read(expr.slice(6), 'u64', b, index);
      } else if (type === 'u64' && /^const\.int [01]$/.test(expr)) {
        // Boolean literal before truncation, not a reference.
      } else if (type === '&u64' && call) {
        const args = call[2].split(', ');
        const formals = all.get(call[1])?.params;
        assert.ok(formals?.length === args.length, `${where}: missing contract for ${expr}`);
        // Every root allowed by the contract, not just ones observed in
        // the current callee implementation. Verify each callee separately.
        formals.forEach((p, i) => {
          const actual = read(args[i], p.type, b, index);
          if (p.returns) actual.users.add(v);
        });
        stats.calls++;
      } else if (type !== 'u64' && expr.startsWith('phi ') && phiPrefix) {
        const todo = new Map(b.prev);
        for (const edge of expr.slice(4).split(', ')) {
          const pair = /^\[(bb\d+): (%\d+)\]$/.exec(edge);
          assert.ok(pair && todo.has(pair[1]), `${where}: unexpected input ${edge}`);
          const actual = read(pair[2], type, todo.get(pair[1]));
          if (type === '&u64') actual.users.add(v);
          todo.delete(pair[1]);
        }
        assert.equal(todo.size, 0, `${where}: missing PHI input`);
        stats.phis++;
      } else assert.fail(`${where}: unsupported ${expr}`);
      phiPrefix = expr.startsWith('phi ');
    }
    if (b === entry) assert.equal(nextParam, params.length, `${where}: missing parameter`);
    if (b.cond) read(b.cond, 'bool', b);
    if (b.ret) returns.push({ where, v: read(b.ret, '&u64', b) });
  }
  // Least fixed point over (register, input) pairs. A PHI can acquire
  // another root long after we first encounter its exit. Never validate
  // a return until all new roots have propagated around all backedges.
  const work = [];
  for (const v of values.values()) for (const p of v.roots) work.push([v, p]);
  for (const [v, p] of work) {
    for (const user of v.users) if (!user.roots.has(p)) {
      user.roots.add(p);
      work.push([user, p]);
    }
  }
  assert.ok(returns.length, `${symbol}: no returns`);
  for (const { where, v } of returns) {
    assert.ok(v.roots.size, `${where}: no origin for ${v.id}`);
    for (const p of v.roots) assert.ok(p.returns, `${where}: ${v.id} may return input ${p.name}`);
    stats.returns++;
  }
}

export function checkOrigins(source, mir) {
  return checkModule(contracts(source), mir, verify, { returns: 0, calls: 0, phis: 0 });
}

export function checkMainOrigins(source, mir) {
  return checkOrigins(source, mainModule(mir));
}
