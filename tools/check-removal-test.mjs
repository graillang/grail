// The check-removal validator and `--verify-facts` agree (docs/design/check-removal.md): a build
// counts every removal the optimiser proposes and the validator accepts (`GRAIL_REMOVALS=1`); a
// `--verify-facts` build of the same program must count the same accepted removals, by kind, and keep
// every one of their checks. Compiles only; nothing is run.
//   bun tools/check-removal-test.mjs
import { readdirSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { root, buildCompiler } from './native.mjs';

const compiler = buildCompiler();
const work = join(root, '.work/check-removal');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
const runtime = join(root, 'compiler/runtime.grl');
const platform = join(root, 'compiler/os-linux.grl');
// Bench programs and a sample of the corpus that compile on their own.
const programs = readdirSync(join(root, 'bench')).filter(f => f.endsWith('.grl')).map(f => join(root, 'bench', f));
// Sum of the `removals A/P ...` lines a compile prints: accepted and proposed, per kind.
function count(flags) {
  return (program) => {
    const r = spawnSync(compiler, [...flags, '--module-root', join(root, 'lib'), '--target', 'x86_64', join(work, 'out.s'), program, runtime, platform],
      { encoding: 'utf8', env: { ...process.env, GRAIL_REMOVALS: '1', GRAIL_JOBS: '2' } });
    if (r.status !== 0) return null;
    const sums = [];
    for (const line of r.stdout.split('\n')) {
      if (!line.startsWith('removals')) continue;
      line.split(' ').slice(1).forEach((part, k) => {
        const [accepted, proposed] = part.split('/').map(Number);
        sums[k] ??= [0, 0];
        sums[k][0] += accepted;
        sums[k][1] += proposed;
      });
    }
    return sums.map(([a, p]) => `${a}/${p}`).join(' ');
  };
}
const plain = count([]);
const verified = count(['--verify-facts']);
let failed = 0;
let compared = 0;
let accepted = 0;
let proposed = 0;
for (const program of programs) {
  const a = plain(program);
  if (a === null) continue;
  const b = verified(program);
  compared += 1;
  for (const part of a.split(' ').filter(Boolean)) {
    const [x, y] = part.split('/').map(Number);
    accepted += x;
    proposed += y;
  }
  if (a !== b) {
    failed += 1;
    console.log(`FAIL ${program}: plain ${a}, --verify-facts ${b}`);
  }
}
if (failed) {
  console.log(`check removal: ${failed} of ${compared} programs disagree`);
  process.exit(1);
}
console.log(`check removal: ${compared} programs agree; ${accepted} of ${proposed} proposed removals accepted`);
