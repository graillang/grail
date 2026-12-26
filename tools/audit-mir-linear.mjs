// Closed one-field Ticket records, no destructors. Check each concrete
// path through the final MIR, not just the presence of a return or memcpy.
import assert from 'node:assert/strict';
import { blocksOf, checkModule, mainModule } from './audit-mir-ssa.mjs';

function contracts(source) {
  const [prefix, ...parts] = source.trim().split(/\bfn\s+/);
  const decl = /^(\$linear\s+)?struct\s+Ticket\s*\{\s*id:\s*u64\s*\}\s*$/.exec(prefix);
  assert.ok(decl, 'expected a one-word Ticket record');
  const all = new Map();
  for (const part of parts) {
    const head = /^([a-zA-Z_]\w*)\(v: Ticket(, flag: bool)?\) -> Ticket \{/.exec(part);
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
    const flag = !!head[2];
    const header = `fn @${symbol}(v: u64${flag ? ', flag: u64' : ''}) -> u64 {`;
    all.set(symbol, { flag, linear: !!decl[1], header });
  }
  assert.ok(all.size > 1 && all.has('f_4_main_main'), 'need Ticket functions and empty main');
  return all;
}

// Acyclic, bounded path expansion. State maps registers to exact kinds
// and addresses to places, never to the bit pattern of the record.
function verify(symbol, lines, all, stats) {
  const { linear, flag } = all.get(symbol);
  const locals = new Set();
  let first = 0;
  while (lines[first]?.startsWith('  local ')) {
    const slot = /^  local (\$[1-9]\d*) \(agg\): \[8\]u8$/.exec(lines[first++])?.[1];
    assert.ok(slot && !locals.has(slot), `${symbol}: invalid or duplicate slot`);
    locals.add(slot);
  }
  const { entry, blocks } = blocksOf(symbol, lines.slice(first));
  const defs = new Set();
  for (const b of blocks.values()) {
    for (const line of b.code) {
      if (!line.startsWith('  %')) continue;
      const id = /^  (%[1-9]\d*): /.exec(line)?.[1];
      assert.ok(id && !defs.has(id), `${symbol}: duplicate or invalid definition ${id}`);
      defs.add(id);
    }
  }
  let budget = 2048;
  const todo = [{ block: entry, env: new Map(), live: new Set(['v']), seen: new Set() }];
  while (todo.length) {
    const { block: b, from, env, live, seen } = todo.pop();
    const where = `${symbol} ${b.id}`;
    assert.ok(--budget >= 0 && !seen.has(b), `${where}: loop or path budget exceeded`);
    seen.add(b);
    function get(id, kind) {
      const value = env.get(id);
      assert.ok(value && (!kind || value.kind === kind), `${where}: expected ${kind ?? 'definition'} ${id}`);
      return value.data;
    }
    function consume(place) {
      assert.ok(live.delete(place), `${where}: unavailable Ticket at ${place}`);
    }
    function fill(place) {
      assert.ok(locals.has(place) && !live.has(place), `${where}: bad destination ${place}`);
      live.add(place);
    }
    const incoming = new Map(env);
    let prefix = true;
    for (const [pos, line] of b.code.entries()) {
      const [, id, rhs = ''] = /^  (%\d+): (.+)$/.exec(line) ?? [];
      const set = (kind, data) => env.set(id, { kind, data });
      let m;
      if (b === entry && pos < (flag ? 2 : 1)) {
        assert.equal(rhs, `u64 = param #${pos}`, `${where}: expected parameter ${pos}`);
        if (pos === 0) set('address', 'v');
        else set('flag');
      } else if (m = /^bool = trunc (%\d+)$/.exec(rhs)) {
        get(m[1], 'flag');
        set('bool');
      } else if (m = /^u64 = const\.int (0|[1-9]\d*)$/.exec(rhs)) {
        assert.ok(BigInt(m[1]) < 1n << 64n, `${where}: wide literal`);
        set('literal', m[1]);
      } else if (m = /^&mut u8 = local\.addr (\$\d+)$/.exec(rhs)) {
        assert.ok(locals.has(m[1]), `${where}: undeclared ${m[1]}`);
        set('local', m[1]);
      } else if (m = /^\*u(8|64) = op52 (%\d+)$/.exec(rhs)) {
        set(m[1] === '8' ? 'bytes' : 'word', get(m[2], 'local'));
      } else if (m = /^u64 = op53 (%\d+)$/.exec(rhs)) {
        set('address', get(m[1], 'local'));
      } else if (m = /^\*u8 = op54 (%\d+)$/.exec(rhs)) {
        set('bytes', get(m[1], 'address'));
      } else if (m = /^  memcpy (%\d+), (%\d+), (%\d+)$/.exec(line)) {
        const dst = get(m[1], 'bytes'), src = get(m[2], 'bytes');
        assert.equal(get(m[3], 'literal'), '8', `${where}: partial copy`);
        assert.notEqual(dst, src, `${where}: overlapping copy`);
        consume(src);
        fill(dst);
        stats.moves++;
      } else if (m = /^  store (%\d+), (%\d+)$/.exec(line)) {
        get(m[2], 'literal');
        fill(get(m[1], 'word'));
      } else if (m = /^u64 = load (%\d+)$/.exec(rhs)) {
        consume(get(m[1], 'bytes'));
        live.add(id);
        set('result', id);
      } else if (m = /^bool = icmp (%\d+), (%\d+) ; cc 1$/.exec(rhs)) {
        get(m[1], 'literal');
        get(m[2], 'literal');
        set('bool');
      } else if (prefix && rhs.startsWith('u64 = phi ')) {
        const todo = new Set(b.prev.keys());
        for (const arm of rhs.slice(10).split(', ')) {
          const pair = /^\[(bb\d+): (%\d+)\]$/.exec(arm);
          assert.ok(pair && todo.delete(pair[1]), `${where}: unexpected PHI argument ${arm}`);
          if (pair[1] !== from) continue;
          const value = incoming.get(pair[2]);
          assert.ok(value && ['address', 'literal'].includes(value.kind), `${where}: bad incoming ${arm}`);
          env.set(id, value);
        }
        assert.ok(!todo.size && env.has(id), `${where}: missing PHI argument`);
      } else assert.fail(`${where}: unsupported ${line}`);
      prefix = rhs.startsWith('u64 = phi ');
    }
    if (b === entry) assert.ok(b.code.length >= (flag ? 2 : 1), `${where}: missing parameter`);
    if (b.cond) get(b.cond, 'bool');
    if (b.ret) {
      consume(get(b.ret, 'result'));
      if (linear) assert.ok(!live.size, `${where}: unconsumed Ticket at ${[...live].join(', ')}`);
      stats.exits++;
    }
    for (const id of b.next) {
      todo.push({ block: blocks.get(id), from: b.id, env: new Map(env), live: new Set(live), seen: new Set(seen) });
    }
  }
}

export function checkLinear(source, mir) {
  return checkModule(contracts(source), mir, verify, { exits: 0, moves: 0 });
}

export function checkMainLinear(source, mir) {
  return checkLinear(source, mainModule(mir));
}
