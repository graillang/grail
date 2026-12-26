// Linux x86-64: bun tests/mir/atomic-word.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../..');
const dir = mkdtempSync(join(tmpdir(), 'grail-atomic-'));
const read = file => readFileSync(file, 'utf8');
const run = (binary, ...args) => spawnSync(binary, args, {
  cwd: root, encoding: 'utf8', env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' }, timeout: 30000,
});
function compile(status, ...args) {
  const p = run(compiler, ...args);
  assert.equal(p.status, status, `${p.signal ?? p.error ?? ''} ${p.stdout} ${p.stderr}`);
  return p.stdout + p.stderr;
}

try {
  for (const backend of ['mir-native', 'mir-llvm']) {
    const flag = `--backend=${backend}`;
    for (const [test, lowered, skipped] of [
      ['atomic-word', ['change', 'access', 'update', 'exchange', 'field', 'main'], []],
      ['atomic-nest', ['inspect', 'read', 'main'], []],
      ['atomic-fallback', ['main'], ['narrow', 'weak', 'checked', 'mixed']],
    ]) {
      const src = join(import.meta.dir, test + '.grl');
      const out = join(dir, `${backend}-${test}`);
      const log = compile(skipped.length ? 1 : 0, flag, '--mir-strict', '--mir-stats', out + '.raw.s', src);
      assert(log.includes(`mir-stats: lowered=${lowered.length} skipped=${skipped.length}`), log);
      for (const name of skipped) assert(log.includes(`skip f_4_main_${name}:`), log);
      compile(0, 'build', flag, '--no-cache', '--dump-mir', '-o', out, src);
      const mir = read(out + '.s.mir');
      for (const name of [...lowered, ...skipped]) {
        assert.equal(mir.includes(`\nfn @f_4_main_${name}(`), lowered.includes(name), `${backend} ${name}`);
      }
      const good = run(out, ...(test === 'atomic-word' ? [''] : []));
      assert.equal(good.status, 0, good.stderr);
      assert.equal(good.stdout + good.stderr, '');
      if (skipped.length) {
        if (backend === 'mir-native') {
          // Both halves of a mixed stream use retry loops. They must not share labels.
          compile(0, flag, out + '.mixed.s', src);
          const labels = read(out + '.mixed.s').match(/^\.Latom\d+:/gm);
          assert(labels.length >= 2 && new Set(labels).size === labels.length);
        }
        continue;
      }
      if (test === 'atomic-nest') {
        assert.match(mir, /atomic\.store release/);
        if (backend === 'mir-llvm') {
          const ll = read(out + '.s.ll');
          assert.match(ll, /^define .*@f_4_main_inspect\(/m);
          assert.doesNotMatch(ll, /^define .*@f_4_main_inspect\(.*readonly/m);
          assert.match(ll, /^define .*@f_4_main_read\(.*readonly/m);
        }
        continue;
      }
      const bad = run(out, 'trap');
      assert.equal(bad.signal, 'SIGABRT', bad.stderr);
      assert.equal(bad.stdout, '');
      assert.equal(bad.stderr.split('\n')[0], 'error: division by zero');
      assert.match(mir, /atomic\.store release/);
      assert.match(mir, /atomic\.load acquire/);
      assert.match(mir, /atomic\.cas acqrel/);
      assert.match(mir, /fence seqcst/);
      if (backend === 'mir-native') {
        const asm = read(out + '.raw.s');
        assert.match(asm, /# atom\.store seqcst u64\nxchgq/);
        assert.match(asm, /# atom\.fence seqcst\nmfence/);
        assert.match(asm, /lock xaddq/);
        assert.match(asm, /lock cmpxchgq/);
      } else {
        const ll = read(out + '.s.ll');
        const access = ll.match(/^define .*@f_4_main_access\([\s\S]*?^}/m)[0];
        assert.doesNotMatch(access, /readonly|\b(?:load|store) i64/);
        assert.doesNotMatch(ll, /^define .*@f_4_main_field\(.*readonly/m);
        assert.deepEqual([...access.matchAll(/(?:load atomic|store atomic|fence).*? (monotonic|acquire|release|seq_cst)/g)].map(m => m[1]),
          ['monotonic', 'release', 'monotonic', 'release', 'acquire', 'acquire', 'seq_cst', 'seq_cst', 'seq_cst']);
        assert.deepEqual([...ll.matchAll(/cmpxchg ptr .*? (\w+ \w+), align 8/g)].map(m => m[1]),
          ['acq_rel acquire', 'release monotonic', 'acquire acquire', 'monotonic monotonic', 'seq_cst seq_cst']);
        assert.match(ll, /atomicrmw umin .* acq_rel, align 8/);
        assert.match(ll, /atomicrmw umax .* seq_cst, align 8/);
      }
    }
    const invalid = join(dir, 'loan.grl');
    writeFileSync(invalid, 'fn take(x: Atomic<u64>) -> u64 { return 1; } fn main() { c := Atomic::new(0); c.store(take(c)); }');
    assert.match(compile(1, flag, join(dir, 'bad.s'), invalid), /move of unavailable or borrowed value/);
    console.log(backend, 'atomic word, orders, fallback and loan passed');
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
