// Narrow offline verifier for a scalar distinct type, without destructors.
// A u64 ABI never tells us whether an argument copies or consumes a value.
import assert from 'node:assert/strict';
import { checkModule, graph, mainModule } from './audit-mir-ssa.mjs';

// Closed module: one Ticket declaration, Ticket or Boolean parameters,
// Ticket returns, empty main. Source bodies aren't claims of equivalence.
function contracts(source) {
  const [prefix, ...parts] = source.trim().split(/\bfn\s+/);
  const decl = /^(\$copy\s+)?distinct\s+Ticket\s*=\s*u64\s*;\s*$/.exec(prefix);
  assert.ok(decl, 'expected a distinct Ticket declaration');
  const all = new Map();
  for (const part of parts) {
    const head = /^([a-zA-Z_]\w*)\(([^()]*)\)\s*->\s*Ticket\s*\{/.exec(part);
    if (!head) {
      assert.match(part.trim(), /^main\(\)\s*\{\s*\}$/);
      assert.ok(!all.has('f_4_main_main'), 'duplicate main');
      all.set('f_4_main_main', { header: 'fn @f_4_main_main() -> void {' });
      continue;
    }
    const symbol = `f_4_main_${head[1]}`;
    assert.ok(head[1] !== 'main' && !all.has(symbol), `unexpected ${symbol}`);
    const body = part.slice(head[0].length).trim();
    assert.match(body, /^[\w\s,(){};:=]+$/);
    let depth = 1;
    for (const c of body) {
      assert.ok(depth > 0, `unexpected text after ${symbol}`);
      if (c === '{') depth++;
      if (c === '}') depth--;
    }
    assert.equal(depth, 0, `unterminated ${symbol}`);
    const names = new Set();
    const params = head[2].split(',').map(p => {
      const spec = /^([a-zA-Z_]\w*):\s*(Ticket|bool)$/.exec(p.trim());
      assert.ok(spec && !names.has(spec[1]), `${symbol}: unexpected parameter ${p}`);
      names.add(spec[1]);
      return { name: spec[1], kind: spec[2] };
    });
    const abi = params.map(p => `${p.name}: u64`).join(', ');
    all.set(symbol, { params, copy: !!decl[1], header: `fn @${symbol}(${abi}) -> u64 {` });
  }
  assert.ok(all.size > 1 && all.has('f_4_main_main'), 'need Ticket functions and empty main');
  return all;
}

function verify(symbol, lines, all, stats) {
  const { entry, reachable, blocks, read } = graph(symbol, lines);
  const { copy, params } = all.get(symbol);
  // Reconstruct logical kinds first, including definitions on backedges.
  // A truncated Boolean or its ABI word is never a Ticket.
  for (const b of reachable) {
    b.inputs = new Map([...b.prev.keys()].map(id => [id, []]));
    const where = `${symbol} ${b.id}`;
    if (b === entry) assert.ok(b.defs.length >= params.length, `${where}: missing parameter`);
    let prefix = true;
    for (const v of b.defs) {
      const { expr, type, index } = v;
      v.args = [];
      if (b === entry && index < params.length) {
        assert.ok(type === 'u64' && expr === `param #${index}`, `${where}: expected ${params[index].name}`);
        v.kind = params[index].kind;
      } else if (type === 'u64' && /^const\.int [01]$/.test(expr)) v.kind = 'bool';
      else if (type === 'bool' && /^trunc %\d+$/.test(expr)) v.kind = 'bool';
      else if (type === 'u64' && expr.startsWith('call @')) v.kind = 'Ticket';
      else if (prefix && expr.startsWith('phi ') && (type === 'bool' || type === 'u64')) {
        v.kind = type === 'bool' ? 'bool' : 'Ticket';
      } else assert.fail(`${where}: unsupported ${expr}`);
      prefix = expr.startsWith('phi ');
    }
  }
  function use(id, type, kind, b, index) {
    const v = read(id, type, b, index);
    assert.equal(v.kind, kind, `${symbol} ${b.id}: ${id} is not ${kind}`);
    return v;
  }
  let exits = 0;
  for (const b of reachable) {
    const where = `${symbol} ${b.id}`;
    for (const { expr, index, type, kind, args } of b.defs) {
      if (expr.startsWith('trunc ')) use(expr.slice(6), 'u64', 'bool', b, index);
      else if (expr.startsWith('call ')) {
        const call = /^call @(\w+)\((%\d+(?:, %\d+)*)\)$/.exec(expr);
        const formals = call && all.get(call[1])?.params;
        assert.ok(formals, `${where}: missing contract for ${expr}`);
        const actuals = call[2].split(', ');
        assert.equal(actuals.length, formals.length, `${where}: wrong arity`);
        formals.forEach((p, i) => {
          const v = use(actuals[i], 'u64', p.kind, b, index);
          if (p.kind === 'Ticket') args.push(v.id);
        });
        stats.calls++;
      } else if (expr.startsWith('phi ')) {
        const todo = new Map(b.prev);
        for (const arm of expr.slice(4).split(', ')) {
          const pair = /^\[(bb\d+): (%\d+)\]$/.exec(arm);
          assert.ok(pair && todo.has(pair[1]), `${where}: unexpected input ${arm}`);
          const v = use(pair[2], type, kind, todo.get(pair[1]));
          if (kind === 'Ticket') b.inputs.get(pair[1]).push(v.id);
          todo.delete(pair[1]);
        }
        assert.equal(todo.size, 0, `${where}: missing PHI input`);
        stats.phis++;
      }
    }
    if (b.cond) use(b.cond, 'bool', 'bool', b);
    if (b.ret) {
      use(b.ret, 'u64', 'Ticket', b);
      exits++;
    }
  }
  assert.ok(exits, `${symbol}: no returns`);
  stats.returns += exits;

  // Union of possibly moved values at each block entry. Transfer all
  // selected arguments on the incoming edge before defining *any* PHI
  // result: a self-edge reads the old value, not its replacement.
  if (copy) return;
  const pending = new Set([entry]);
  entry.moved = new Set();
  function take(gone, id, where) {
    assert.ok(!gone.has(id), `${symbol} ${where}: ${id} may already be moved`);
    gone.add(id);
  }
  for (const b of pending) {
    pending.delete(b);
    const gone = new Set(b.moved);
    for (const v of b.defs) {
      for (const id of v.args) take(gone, id, `${b.id} ${v.id}`);
      gone.delete(v.id);
    }
    if (b.ret) take(gone, b.ret, `${b.id} return`);
    for (const id of b.next) {
      const dst = blocks.get(id);
      const edge = new Set(gone);
      for (const v of dst.inputs.get(b.id)) take(edge, v, `${b.id} -> ${id}`);
      const size = dst.moved?.size;
      dst.moved ??= new Set();
      for (const v of edge) dst.moved.add(v);
      if (dst.moved.size !== size) pending.add(dst);
    }
  }
}

export function checkTransfers(source, mir) {
  return checkModule(contracts(source), mir, verify, { returns: 0, calls: 0, phis: 0 });
}

export function checkMainTransfers(source, mir) {
  return checkTransfers(source, mainModule(mir));
}
