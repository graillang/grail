// Phase 8 library, surface, Gate 5 polish & Blood Tier 1/2 acceptance harness
// (docs/design/design-completion.md L295-L319).
// Pre-Phase 8 runs report pass count and assert 0 compiler crashes;
// pass `--strict` to require all probes pass (Phase 8 closeout).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, buildCompiler } from './native.mjs';

const strict = process.argv.includes('--strict');
const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const probes = JSON.parse(readFileSync(join(root, 'tests/design-completion/phase8-probes.json'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'grail-p8-'));

let passed = 0;
let crashes = 0;
const failures = [];

try {
  for (const p of probes) {
    const file = join(work, `${p.id}.${p.ext || 'grl'}`);
    if (p.src) writeFileSync(file, p.src);
    let args;
    if (p.mode === 'test' || p.mode === 'test_contains') args = ['test', file];
    else if (p.mode === 'check' || p.mode === 'reject' || p.mode === 'reject_absent') args = ['check', '--no-cache', file];
    else if (p.mode === 'cli') args = p.args.map(a => a === '$FILE' ? file : a);
    else if (p.mode === 'build_no_warn') args = ['build', '--no-cache', ...(p.args || []), '-o', join(work, `${p.id}.bin`), file];
    else args = ['run', '--no-cache', file];

    const r = spawnSync(compiler, args, { encoding: 'utf8', timeout: 30_000 });
    const out = `${r.stdout ?? ''}`;
    const err = `${r.stderr ?? ''}`;
    const both = `${out}\n${err}`;

    if (p.mode === 'run_trap_contains') {
      // Must compile and trap at runtime while printing every required substring
      if (r.status === 0 && !r.signal) {
        failures.push(`${p.id} [${p.req}]: expected runtime trap, got exit 0`);
      } else if ((p.contains || []).every(s => both.includes(s))) {
        passed++;
        console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
      } else {
        const miss = (p.contains || []).filter(s => !both.includes(s));
        failures.push(`${p.id} [${p.req}]: missing ${JSON.stringify(miss)} in ${both.trim().slice(0, 140)}`);
      }
      continue;
    }

    if (p.mode === 'test_contains') {
      if (r.signal) {
        crashes++;
        failures.push(`${p.id} [${p.req}]: CRASH signal=${r.signal}`);
      } else if ((p.contains || []).every(s => both.includes(s))) {
        passed++;
        console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
      } else {
        const miss = (p.contains || []).filter(s => !both.includes(s));
        failures.push(`${p.id} [${p.req}]: rc=${r.status} missing ${JSON.stringify(miss)} in ${both.trim().slice(0, 140)}`);
      }
      continue;
    }

    if (p.mode === 'build_no_warn') {
      if (r.signal || (r.status !== 0 && r.status !== 1)) {
        crashes++;
        failures.push(`${p.id} [${p.req}]: CRASH status=${r.status} signal=${r.signal}`);
      } else if (r.status === 0 && (p.absent || []).every(s => !both.includes(s))) {
        passed++;
        console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
      } else {
        failures.push(`${p.id} [${p.req}]: rc=${r.status} unexpected output: ${both.trim().split('\n')[0]}`);
      }
      continue;
    }

    if (p.mode === 'cli') {
      if (r.signal) {
        crashes++;
        failures.push(`${p.id} [${p.req}]: CRASH signal=${r.signal}`);
      } else if (r.status === (p.expectExit ?? 0) && (p.contains || []).every(s => both.includes(s)) && (p.absent || []).every(s => !both.includes(s))) {
        passed++;
        console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
      } else {
        failures.push(`${p.id} [${p.req}]: expected rc=${p.expectExit ?? 0}, got rc=${r.status}: ${both.trim().split('\n')[0]}`);
      }
      continue;
    }

    if (r.signal || (r.status !== 0 && r.status !== 1)) {
      crashes++;
      failures.push(`${p.id} [${p.req}]: CRASH status=${r.status} signal=${r.signal}`);
    } else if (p.mode === 'reject_absent' && r.status === 1 && (p.absent || []).every(s => !both.includes(s))) {
      passed++;
      console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
    } else if (p.mode === 'reject' && r.status === 1) {
      passed++;
      console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
    } else if (p.mode !== 'reject' && r.status === 0 && (p.mode !== 'run' || out === p.stdout)) {
      passed++;
      console.log(`  PASS  ${p.id} (${p.req}): ${p.title}`);
    } else {
      const firstLine = (err || out).trim().split('\n')[0] ?? '';
      failures.push(`${p.id} [${p.req}]: rc=${r.status} ${firstLine}`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log(`phase8-probes: ${passed}/${probes.length} pass (crashes=${crashes})`);
for (const f of failures) console.log(`  FAIL  ${f}`);
if (crashes > 0 || (strict && failures.length > 0)) process.exit(1);
