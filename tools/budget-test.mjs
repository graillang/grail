// Analysis work budgets (docs/design/analysis-budgets.md). Every analysis whose work can grow faster
// than the code it reads counts steps against a fixed budget per function and refuses a function
// over it with E6210, naming the analysis, the function and how to split it. Steps, never time: the
// verdict is the same on every machine, cold or warm, with one worker or many.
//
// This test generates one deliberately huge function per analysis and checks that it is refused
// with E6210, identically cold (`--no-cache`), warm (twice through one cache) and with one and four
// jobs. Then it checks the compiler's own bodies, the largest code there is, stay well inside every
// budget, so a budget that has become too tight fails here before it refuses real code.
import { mkdirSync, writeFileSync, rmSync, readdirSync, readFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { root, buildCompiler } from './native.mjs';

const filter = process.argv[2] ? new RegExp(process.argv[2]) : null;
const grail = buildCompiler();
const work = join(root, '.work/budget-test');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
let failed = 0;
let checks = 0;
const fail = (what, why) => {
  failed += 1;
  console.log(`FAIL ${what}: ${why}`);
};
const baseEnv = () => {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith('GRAIL_')) delete env[k];
  return env;
};

const lines = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('\n');
const cases = [
  {
    name: 'liveness',
    what: 'loan liveness of `work`',
    // Four references held across a long run of branches: every statement asks again whether each
    // can still be used, and every answer walks the branches after it.
    source: `fn work(w: &[u64], c: bool) -> u64 {\n    mut t := 0;\n${lines(4, (k) => `    r${k} := &w[${k}];`)}\n${lines(1500, (i) => `    if c { t += ${i}; }`)}\n    return t + r0.* + r1.* + r2.* + r3.*;\n}\nfn main() { w := []u64[1, 2, 3, 4]; println(f"{work(&w, true)}"); }\n`,
  },
  {
    name: 'exhaustiveness',
    what: 'match exhaustiveness of `pick`',
    source: `fn pick(x: u64) -> u64 {\n    match x { ${Array.from({ length: 4000 }, (_, i) => `${2 * i} => ${i}`).join(', ')}, _ => 0 }\n}\nfn main() { println(f"{pick(4)}"); }\n`,
  },
  {
    name: 'exhaustiveness_nested',
    what: 'match exhaustiveness of `php`',
    // 9-color pigeonhole on a 10-tuple: exponential Maranget specialization tree without a step cap.
    source: (() => {
      const colors = Array.from({ length: 9 }, (_, k) => `E::C${k}`);
      const n = 10;
      const arms = [];
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          for (const v of colors) {
            const row = Array(n).fill('_');
            row[i] = v;
            row[j] = v;
            arms.push(`        (${row.join(', ')}) => 1,`);
          }
        }
      }
      arms.push('        _ => 0');
      return `enum E { ${Array.from({ length: 9 }, (_, k) => `C${k}`).join(', ')} }\nfn php(t: (${Array(n).fill('E').join(', ')})) -> u64 {\n    match t {\n${arms.join('\n')}\n    }\n}\nfn main() { _ := php((${Array(n).fill('E::C0').join(', ')})); }\n`;
    })(),
  },
  {
    name: 'proof',
    what: 'range proof of `sum`',
    source: (() => {
      const m = 200;
      let body = '    mut t := 0;\n';
      for (let k = 0; k < m; k++) {
        body += `${'    '.repeat(k + 1)}if i${k} < v.len() && i${k} + ${k} < v.len() {\n`;
        body += `${'    '.repeat(k + 2)}${Array.from({ length: k + 1 }, (_, j) => `t += v[i${j}];`).join(' ')}\n`;
      }
      for (let k = m - 1; k >= 0; k--) body += `${'    '.repeat(k + 1)}}\n`;
      const params = Array.from({ length: m }, (_, k) => `i${k}: u64`).join(', ');
      return `fn sum(v: &[u64], ${params}) -> u64 {\n${body}    return t;\n}\nfn main() { v := []u64[1]; println(f"{sum(&v, ${Array(m).fill('0').join(', ')})}"); }\n`;
    })(),
  },
  {
    name: 'effects',
    what: 'effect analysis of `many`',
    source: `fn tick(x: u64) -> u64 { return x + 1; }\nfn many() -> u64 {\n    mut t := 0;\n${lines(270000, () => '    t = tick(t);')}\n    return t;\n}\nfn main() { println(f"{many()}"); }\n`,
  },
  {
    name: 'instantiation',
    what: 'generic instantiation of `f14<..>`',
    // Each level doubles its type argument: the instance types grow exponentially in the depth.
    source: `${lines(24, (i) => `fn f${i}<T>(x: u64) -> u64 { return f${i + 1}<(T, T)>(x) + f${i + 1}<T>(x + 1); }`)}\nfn f24<T>(x: u64) -> u64 { return x; }\nfn main() { println(f"{f0<u8>(1)}"); }\n`,
  },
  {
    name: 'comptime',
    what: 'compile-time evaluation of `main::BIG`',
    source: 'fn spin(n: u64) -> u64 {\n    mut t := 0;\n    for i in n {\n        t += i;\n    }\n    return t;\n}\nconst BIG: u64 = spin(5000000);\nfn main() { println(f"{BIG}"); }\n',
  },
];

const firstError = (r) => {
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  return { status: r.status, line: text.split('\n').find((l) => l.startsWith('error')) ?? `(no error; exit ${r.status})\n${text.slice(0, 400)}` };
};
const check = (file, args, env) => firstError(spawnSync(grail, ['check', ...args, file], { cwd: work, encoding: 'utf8', env, timeout: 300_000 }));

for (const c of cases) {
  if (filter && !filter.test(c.name)) continue;
  const began = Date.now();
  const file = join(work, `${c.name}.grl`);
  writeFileSync(file, c.source);
  const want = new RegExp(`^error\\[E6210\\]: work budget exceeded: ${c.what.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} needs more than \\d+ (steps|instances)$`);
  const cold = check(file, ['--no-cache'], { ...baseEnv(), GRAIL_JOBS: '2' });
  checks += 1;
  if (cold.status !== 1 || !want.test(cold.line)) {
    fail(c.name, `expected ${want} cold, got: ${cold.line}`);
    continue;
  }
  const cache = mkdtempSync(join(tmpdir(), 'grail-budget-'));
  const runs = [
    ['warm first', check(file, [], { ...baseEnv(), GRAIL_JOBS: '2', GRAIL_CACHE_DIR: cache })],
    ['warm again', check(file, [], { ...baseEnv(), GRAIL_JOBS: '2', GRAIL_CACHE_DIR: cache })],
    ['one job', check(file, ['--no-cache'], { ...baseEnv(), GRAIL_JOBS: '1' })],
    ['four jobs', check(file, ['--no-cache'], { ...baseEnv(), GRAIL_JOBS: '4' })],
  ];
  rmSync(cache, { recursive: true, force: true });
  for (const [how, r] of runs) {
    checks += 1;
    if (r.status !== cold.status || r.line !== cold.line) fail(c.name, `${how} differs from cold:\n  cold: ${cold.line}\n  ${how}: ${r.line}`);
  }
  console.log(`ok   ${c.name} (${((Date.now() - began) / 1000).toFixed(1)} s): ${cold.line}`);
}

// An arbitrary slice index has no front-end proof. The LLVM range-fact request alone must
// spend validation work, even though the validator refuses to remove this check.
if (!filter || filter.test('range_facts')) {
  const steps = join(work, 'range-steps');
  mkdirSync(steps);
  const file = join(work, 'lookup.grl');
  writeFileSync(file, `fn lookup(s: &[u64], k: u64) -> u64 { s[k] }
fn main() { s := []u64[5]; println(f"{lookup(&s, 0)}"); }
`);
  const r = spawnSync(grail, ['--backend=llvm', '--range-facts', join(work, 'lookup.s'), file],
    { encoding: 'utf8', env: { ...baseEnv(), GRAIL_ANALYSIS_STEPS: steps } });
  checks += 1;
  const charged = readdirSync(steps).some(f => /^check-removal validation\t[1-9]\d*\t\d+\tlookup$/m.test(readFileSync(join(steps, f), 'utf8')));
  if (r.status !== 0 || !charged) fail('range_facts', `expected validation work in lookup\n${r.stdout}${r.stderr}`);
}

// Headroom: the compiler is the largest code there is; each of its bodies must stay within an
// eighth of every budget.
if (!filter || filter.test('headroom')) {
  const steps = join(work, 'steps');
  mkdirSync(steps, { recursive: true });
  const cache = mkdtempSync(join(tmpdir(), 'grail-budget-'));
  const r = spawnSync('bun', ['tools/native.mjs', 'selfcheck'], { cwd: root, encoding: 'utf8', env: { ...baseEnv(), GRAIL_JOBS: '2', GRAIL_CACHE_DIR: cache, GRAIL_ANALYSIS_STEPS: steps } });
  rmSync(cache, { recursive: true, force: true });
  checks += 1;
  if (r.status !== 0) fail('headroom', `selfcheck failed:\n${r.stdout}${r.stderr}`);
  const peaks = new Map();
  for (const f of readdirSync(steps)) {
    for (const row of readFileSync(join(steps, f), 'utf8').split('\n')) {
      const [what, peak, limit, body] = row.split('\t');
      if (!what) continue;
      const old = peaks.get(what);
      if (!old || Number(peak) > old.peak) peaks.set(what, { peak: Number(peak), limit: Number(limit), body });
    }
  }
  if (peaks.size === 0) fail('headroom', 'GRAIL_ANALYSIS_STEPS wrote no report');
  for (const [what, p] of peaks) {
    checks += 1;
    const share = (100 * p.peak) / p.limit;
    console.log(`${p.peak * 8 <= p.limit ? 'ok  ' : 'FAIL'} headroom ${what}: ${p.peak} of ${p.limit} (${share.toFixed(2)}%) in ${p.body || '-'}`);
    if (p.peak * 8 > p.limit) fail('headroom', `${what} uses more than an eighth of its budget in ${p.body}`);
  }
}

if (failed) {
  console.log(`budgets: ${failed} of ${checks} checks failed`);
  process.exit(1);
}
console.log(`budgets: ${checks} checks passed`);
