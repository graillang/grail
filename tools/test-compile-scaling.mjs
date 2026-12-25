// Standing guard (Wave 0.4, 01a29afd): detect superlinear compile-time or IR-size blowups.
// Doubles N across 5 structural growth axes (zero-filled arrays `[0; N]`, match arms, struct fields,
// literal statements, and nested expressions) and verifies both native compile time and LLVM `.ll`
// size / build time scale linearly (never quadratic).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCompiler, root } from './native.mjs';

const grail = process.env.GRAIL_BIN || process.env.GRAIL_COMPILER || buildCompiler();
const work = mkdtempSync(join(tmpdir(), 'grail-scaling-'));

function genArrayZero(n) {
  return `fn make_arr() -> u64 {\n    a := [0u64; ${n}];\n    a[${n - 1}]\n}\nfn main() { println(f"{make_arr()}"); }\n`;
}

function genMatchArms(n) {
  const arms = [];
  for (let i = 0; i < n; i++) arms.push(`        ${i} => ${i * 3 + 1},`);
  return `fn dispatch(x: u64) -> u64 {\n    match x {\n${arms.join('\n')}\n        _ => 0,\n    }\n}\nfn main() { println(f"{dispatch(${n - 1})}"); }\n`;
}

function genStructFields(n) {
  const fields = [];
  const inits = [];
  for (let i = 0; i < n; i++) {
    fields.push(`    f${i}: u64,`);
    inits.push(`f${i}: ${i}`);
  }
  return `struct Big {\n${fields.join('\n')}\n}\nfn sum(b: &Big) -> u64 { b.f0 + b.f${n - 1} }\nfn main() {\n    b := Big { ${inits.join(', ')} };\n    println(f"{sum(&b)}");\n}\n`;
}

function genLiterals(n) {
  const lines = ['fn compute() -> u64 {', '    mut acc := 0u64;'];
  for (let i = 0; i < n; i++) lines.push(`    acc = acc.wrap_add(${i * 7 + 3});`);
  lines.push('    acc', '}', 'fn main() { println(f"{compute()}"); }');
  return lines.join('\n') + '\n';
}

function genNesting(n) {
  let expr = 'x';
  for (let i = 0; i < n; i++) expr = `(${expr}.wrap_add(1))`;
  return `fn deep(x: u64) -> u64 {\n    ${expr}\n}\nfn main() { println(f"{deep(10)}"); }\n`;
}

const axes = [
  { name: 'array_zero', n1: 8000, n2: 16000, gen: genArrayZero, maxTimeRatio: 3.5, maxSizeRatio: 2.3 },
  { name: 'match_arms', n1: 250, n2: 500, gen: genMatchArms, maxTimeRatio: 3.5, maxSizeRatio: 2.4 },
  { name: 'struct_fields', n1: 200, n2: 400, gen: genStructFields, maxTimeRatio: 3.5, maxSizeRatio: 2.4 },
  { name: 'literals', n1: 600, n2: 1200, gen: genLiterals, maxTimeRatio: 3.5, maxSizeRatio: 2.4 },
  { name: 'nesting', n1: 80, n2: 160, gen: genNesting, maxTimeRatio: 3.5, maxSizeRatio: 2.4 },
];

const failures = [];
try {
  // Warm up OS file cache with a tiny build first
  const warm = join(work, 'warm.grl');
  writeFileSync(warm, 'fn main() {}\n');
  spawnSync(grail, ['build', '--no-cache', '-o', join(work, 'warm.bin'), warm], { encoding: 'utf8', timeout: 30_000 });

  for (const ax of axes) {
    const f1 = join(work, `${ax.name}_${ax.n1}.grl`);
    const f2 = join(work, `${ax.name}_${ax.n2}.grl`);
    writeFileSync(f1, ax.gen(ax.n1));
    writeFileSync(f2, ax.gen(ax.n2));

    // Measure pure check time (cold --no-cache) & pure release build time + .ll size via --whole-program?
    // Use `grail check --no-cache` for front-end scaling and `grail build --no-cache --release --whole-program`
    // or compiler-proper `--backend=llvm` to capture exact `.ll` size!
    const chk = (f) => {
      const t0 = performance.now();
      const r = spawnSync(grail, ['check', '--no-cache', f], { encoding: 'utf8', timeout: 60_000 });
      const ms = performance.now() - t0;
      if (r.status !== 0) throw new Error(`check failed for ${f}: ${r.stdout}\n${r.stderr}`);
      return ms;
    };
    const rel = (f, tag) => {
      const asm = join(work, `${tag}.s`);
      const t0 = performance.now();
      const r = spawnSync(grail, ['--backend=llvm', asm, f], { encoding: 'utf8', timeout: 90_000 });
      const ms = performance.now() - t0;
      if (r.status !== 0) throw new Error(`llvm compile failed for ${f}: ${r.stdout}\n${r.stderr}`);
      const llPath = `${asm}.ll`;
      const llSize = statSync(llPath).size;
      return { ms, size: llSize };
    };

    const c1 = chk(f1);
    const c2 = chk(f2);
    const r1 = rel(f1, `${ax.name}_1`);
    const r2 = rel(f2, `${ax.name}_2`);

    // Add a 250ms floor to denominator so fast <100ms runs don't flake on fixed process startup
    const chkRatio = c2 / Math.max(c1, 120);
    const relRatio = r2.ms / Math.max(r1.ms, 250);
    const szRatio = r2.size / Math.max(r1.size, 1);

    console.log(
      `[scaling:${ax.name}] N=${ax.n1}->${ax.n2}: ` +
      `check ${c1.toFixed(0)}ms->${c2.toFixed(0)}ms (${chkRatio.toFixed(2)}x), ` +
      `release ${r1.ms.toFixed(0)}ms->${r2.ms.toFixed(0)}ms (${relRatio.toFixed(2)}x), ` +
      `size ${r1.size}->${r2.size} (${szRatio.toFixed(2)}x)`
    );
    if (chkRatio > ax.maxTimeRatio) {
      failures.push(`${ax.name} check time superlinear: ${c1.toFixed(0)}ms -> ${c2.toFixed(0)}ms (${chkRatio.toFixed(2)}x > ${ax.maxTimeRatio}x)`);
    }
    if (relRatio > ax.maxTimeRatio) {
      failures.push(`${ax.name} release time superlinear: ${r1.ms.toFixed(0)}ms -> ${r2.ms.toFixed(0)}ms (${relRatio.toFixed(2)}x > ${ax.maxTimeRatio}x)`);
    }
    if (szRatio > ax.maxSizeRatio) {
      failures.push(`${ax.name} output size superlinear: ${r1.size} -> ${r2.size} (${szRatio.toFixed(2)}x > ${ax.maxSizeRatio}x)`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error('COMPILE-SCALING GUARD FAILED:\n  ' + failures.join('\n  '));
  process.exit(1);
}
console.log(`compile-scaling: ${axes.length}/${axes.length} doubling axes linear (check, release, size)`);
