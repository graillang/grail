// Phase 7 Trust + Blood Dialectic B0.5 adversarial prover-soundness suite.
// Every attack attempts to slip an out-of-bounds index, overflow, bad float conversion,
// violated refinement, or division/shift trap past the prover.
// Every attack pins BOTH its expected diagnostic/check kind AND its exact source line so
// no attack can ever "pass" for an accidental syntax/unrelated error.
// Additionally, every index attack is re-tested under `--forge-index-facts` (which sabotages
// the primary prover to claim every index is proved) alongside two valid guarded controls,
// proving `validate.grl` independently rejects every forged unsafe index and accepts valid ones.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { refusal, kept } from './prover-diagnostics.mjs';
import { buildCompiler, root } from './native.mjs';

const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const attacks = JSON.parse(readFileSync(join(root, 'tests/design-completion/prover-attacks.json'), 'utf8'));
// A `$no_panic` error can refer to an earlier operation (allocation,
// arithmetic, pop, ...). Check the index independently in those cases.
for (const a of attacks.filter(a => a.index_line)) {
  const source = a.source.replace('$no_panic ', '');
  if (source === a.source || !a.forge_index) throw Error(`bad index control ${a.name}`);
  attacks.push({ name: a.name + '_index', desc: a.desc, source, mode: 'check_kept',
    expect_fn: 'f_4_main_f', expect_kind: 'index', expect_line: a.index_line, expect_column: 5, forge_index: true });
}
const work = mkdtempSync(join(tmpdir(), 'grail-prover-atk-'));

const failures = [];
let forgeChecked = 0;

try {
  for (const a of attacks) {
    const file = join(work, `${a.name}.grl`);
    writeFileSync(file, a.source);
    let normal;
    if (a.mode === 'check_kept') {
      const bin = join(work, `${a.name}.bin`);
      const r = spawnSync(compiler, ['build', '--no-cache', '--report', 'checks', '-o', bin, file], {
        encoding: 'utf8',
        timeout: 30_000,
      });
      const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
      if (r.status !== 0) {
        failures.push(`BUILD-FAIL ${a.name} (${a.desc}): rc=${r.status} ${out.trim().slice(0, 180)}`);
        continue;
      }
      if (!kept(out, file, a)) {
        failures.push(`UNSOUND ELISION ${a.name} (${a.desc}): expected ${a.expect_kind} check at line ${a.expect_line} in ${a.expect_fn}, got:\n${out.trim().slice(0, 300)}`);
      }
    } else {
      const r = spawnSync(compiler, ['check', '--no-cache', file], { encoding: 'utf8', timeout: 30_000 });
      const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
      if (r.status === 0) {
        failures.push(`UNSOUND ACCEPT ${a.name} (${a.desc})`);
        continue;
      }
      if (r.status !== 1 || /runtime abort|SIGSEGV|Segmentation fault|\bICE\b/.test(out)) {
        failures.push(`CRASH ${a.name} (${a.desc}): rc=${r.status} ${out.trim().slice(0, 160)}`);
        continue;
      }
      if (!out.includes('error[E6221]')) {
        failures.push(`WRONG-ERROR (non-E6221) ${a.name} (${a.desc}): ${out.trim().slice(0, 180)}`);
        continue;
      }
      if (a.expect_diag && !out.includes(a.expect_diag)) {
        failures.push(`WRONG-DIAG ${a.name} (${a.desc}): expected '${a.expect_diag}', got: ${out.trim().slice(0, 200)}`);
        continue;
      }
      if (a.expect_line) {
        const locRe = new RegExp(`${a.name}\\.grl:${a.expect_line}:\\d+`);
        if (!locRe.test(out)) {
          failures.push(`WRONG-LINE ${a.name} (${a.desc}): expected line ${a.expect_line}, got: ${out.trim().slice(0, 220)}`);
          continue;
        }
      }
      if (a.forge_index) {
        normal = refusal(r, file, a);
        if (!normal) {
          failures.push(`WRONG-REFUSAL ${a.name}: ${out.trim().slice(0, 180)}`);
          continue;
        }
      }
    }

    if (a.forge_index) {
      forgeChecked++;
      const asm = join(work, `${a.name}.forge.s`);
      const rf = spawnSync(
        compiler,
        [
          '--forge-index-facts', '--report-checks', '--target', 'x86_64',
          '--std-root', join(root, 'lib'), asm, file,
          join(root, 'lib/scalar.grl'),
          join(root, 'compiler/runtime.grl'),
          join(root, 'compiler/os-linux.grl'),
        ],
        { encoding: 'utf8', timeout: 30_000 }
      );
      const fout = `${rf.stdout ?? ''}\n${rf.stderr ?? ''}`;
      if (a.mode === 'check_kept') {
        if (rf.status !== 0 || !kept(fout, file, a)) {
          failures.push(`FORGE-BYPASS ${a.name}: validate.grl did not keep ${a.expect_kind} at line ${a.expect_line} under --forge-index-facts (rc=${rf.status})`);
        }
      } else {
        if (refusal(rf, file, a) !== normal) {
          failures.push(`FORGE-BYPASS ${a.name}: missing or changed refusal with forged index proof (rc=${rf.status}) ${fout.trim().slice(0, 180)}`);
        }
      }
    }
  }

  const controls = [
    {
      name: 'ctrl_guarded_index',
      source: '$no_panic fn ok(v: &[u64], i: u64) -> u64 { if i < v.len() { return v[i]; } 0 }\nfn main() { v := []u64[7]; _ := ok(&v, 0); }\n',
    },
    {
      name: 'ctrl_row_rule_valid',
      source: '$no_panic fn ok(d: &[u64], r: u64, c: u64, i: u64, j: u64) -> u64 requires r <= 8 && c <= 64 && i < r && j < c && r * c <= d.len() { d[i * c + j] }\nfn main() { v := [0u64; 16]; _ := ok(&v, 4, 4, 2, 3); }\n',
    },
    {
      name: 'ctrl_after_defer_and_closure',
      source: '$no_panic fn ok(a: &[u64], i: u64) -> u64 { mut x: u64 = 0; if i < a.len() { defer x = 1; for i in 0..2 { x = x.wrap_add(i); } return a[i]; } return x; }\nfn main() { a := [10u64, 20]; _ := ok(&a[..], 1); }\n',
    },
  ];
  for (const ctrl of controls) {
    const file = join(work, `${ctrl.name}.grl`);
    const asm = join(work, `${ctrl.name}.s`);
    writeFileSync(file, ctrl.source);
    const rc = spawnSync(
      compiler,
      [
        '--forge-index-facts', '--target', 'x86_64',
        '--std-root', join(root, 'lib'), asm, file,
        join(root, 'lib/scalar.grl'),
        join(root, 'compiler/runtime.grl'),
        join(root, 'compiler/os-linux.grl'),
      ],
      { encoding: 'utf8', timeout: 30_000 }
    );
    if (rc.status !== 0) {
      failures.push(`FORGE-CONTROL-FAIL ${ctrl.name}: rc=${rc.status} ${(rc.stdout + rc.stderr).trim().slice(0, 180)}`);
    }
  }

  // B1.1: 3 forged linear-arithmetic multiplier controls + 1 strict positive control (`--verify-lin-cert`).
  const multFile = join(work, 'b11_mult.grl');
  writeFileSync(multFile, [
    '$no_panic fn lin_idx(v: &[u64], i: u64, j: u64) -> u64',
    '    requires i + j < v.len()',
    '{',
    '    v[i + j]',
    '}',
    '$no_panic fn row_idx(v: &[u64], i: u64, j: u64, rows: u64, cols: u64) -> u64',
    '    requires i < rows && j < cols && rows * cols <= v.len()',
    '{',
    '    v[i * cols + j]',
    '}',
    'fn main() {',
    '    xs := []u64[10, 20, 30, 40, 50, 60];',
    '    println(f"{lin_idx(&xs, 1, 2)} {row_idx(&xs, 1, 2, 2, 3)}");',
    '}',
  ].join('\n') + '\n');
  const runMult = (flag) => spawnSync(
    compiler,
    [
      flag, '--target', 'x86_64',
      '--std-root', join(root, 'lib'), join(work, `b11_${flag.replace(/[^a-z]/g, '_')}.s`), multFile,
      join(root, 'lib/scalar.grl'),
      join(root, 'compiler/runtime.grl'),
      join(root, 'compiler/os-linux.grl'),
    ],
    { encoding: 'utf8', timeout: 30_000 }
  );
  const posMult = runMult('--verify-lin-cert');
  if (posMult.status !== 0) {
    failures.push(`B1.1 --verify-lin-cert positive control failed: ${(posMult.stdout + posMult.stderr).trim().slice(0, 180)}`);
  }
  for (const mode of ['neg', 'overflow', 'missing']) {
    const rm = runMult(`--forge-lin-mult=${mode}`);
    const out = `${rm.stdout ?? ''}${rm.stderr ?? ''}`;
    if (rm.status === 0 || !out.includes('E6221')) {
      failures.push(`B1.1 --forge-lin-mult=${mode} NOT rejected: rc=${rm.status} ${out.trim().slice(0, 180)}`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`prover-attacks: ${failures.length} FAILURE(S):\n  ` + failures.join('\n  '));
  process.exit(1);
}
console.log(
  `prover-attacks: ${attacks.length}/${attacks.length} pinned refusals and retained checks (0 unsound accepts, 0 crashes; ${forgeChecked}/${forgeChecked} --forge-index-facts attacks caught + 3/3 valid controls passed; B1.1 3/3 forged-multiplier controls caught + --verify-lin-cert passed)`
);
