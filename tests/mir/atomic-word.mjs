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
      ['atomic-checked', ['retain', 'release', 'change', 'edges', 'main'], []],
      ['atomic-fallback', ['checked', 'main'], ['narrow', 'weak', 'narrow_checked', 'mixed']],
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
      const good = run(out, ...(test === 'atomic-word' || test === 'atomic-checked' ? [''] : []));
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
      if (test === 'atomic-checked') {
        // A no-op CAS on overflow would still be a write. Only the fits edge
        // may reach CAS; a miss must recheck the returned word at the loop head.
        for (const [name, op, order] of [['retain', 'add', 'relaxed'], ['release', 'sub', 'release']]) {
          const fn = mir.split(`\nfn @f_4_main_${name}(`)[1].split('\n}')[0];
          assert.doesNotMatch(fn, /atomic\.(store|rmw)|overflow\.check/);
          assert.equal(fn.match(/atomic\.load relaxed/g)?.length, 1);
          assert.equal(fn.match(/atomic\.cas/g)?.length, 1);
          const blocks = new Map([...fn.matchAll(/^(bb\d+):\n((?:  .*\n)+)/gm)].map(m => [m[1], m[2]]));
          const [retry, loop] = [...blocks].find(([, text]) => text.includes(` = ${op} `));
          const [, fits, miss] = loop.match(/condbr %\d+, (bb\d+), (bb\d+)/);
          assert.match(blocks.get(miss), /^  br bb\d+\n$/);
          const cas = blocks.get(fits);
          const seen = cas.match(new RegExp(`(%\\d+): u64 = atomic\\.cas ${order} `))[1];
          assert(loop.includes(`[${fits}: ${seen}]`));
          assert(cas.includes(`, ${retry}, `));
        }
        for (const [arg, reason] of [['x', 'underflow'], ['xx', 'overflow']]) {
          const bad = run(out, arg);
          assert.equal(bad.signal, 'SIGABRT', bad.stderr);
          assert.equal(bad.stdout, '');
          assert.equal(bad.stderr.split('\n')[0], `error: count ${reason}`);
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
    // The last strong and last weak count each release, then acquire before cleanup.
    const arc = join(dir, 'arc.grl');
    writeFileSync(arc, `use rc;
fn main() {
    a := rc::Arc::new(9);
    {
        b := a.clone();
        assert(b.get().* == 9 && a.strong_count() == 2);
    }
    assert(a.strong_count() == 1);
}`);
    const arcOut = join(dir, `${backend}-arc`);
    compile(0, 'build', flag, '--no-cache', '--dump-mir', '-o', arcOut, arc);
    const dump = read(arcOut + '.s.mir');
    const clone = dump.match(/^fn @.*\$rc\$Arc_clone\$.*\{\n[\s\S]*?^}/m)?.[0];
    assert(clone, 'missing Arc::clone MIR body');
    assert.equal(clone.match(/atomic\.cas relaxed/g)?.length, 1);
    const drop = dump.match(/^fn @.*\$rc\$Drop\$.*_drop\$.*\{\n[\s\S]*?^}/m)[0];
    assert.equal(drop.match(/atomic\.cas release/g)?.length, 2);
    assert.equal(drop.match(/fence acquire/g)?.length, 2);
    const arcRun = run(arcOut);
    assert.equal(arcRun.status, 0, arcRun.stderr);
    const invalid = join(dir, 'loan.grl');
    writeFileSync(invalid, 'fn take(x: Atomic<u64>) -> u64 { return 1; } fn main() { c := Atomic::new(0); c.store(take(c)); }');
    assert.match(compile(1, flag, join(dir, 'bad.s'), invalid), /move of unavailable or borrowed value/);
    writeFileSync(invalid, 'fn take(x: Atomic<u64>) -> u64 { return 1; } fn main() { c := Atomic::new(0); c.fetch_sub_release(take(c)); }');
    assert.match(compile(1, flag, join(dir, 'bad.s'), invalid), /move of unavailable or borrowed value/);
    writeFileSync(invalid, 'fn main() { mut n := 0; unsafe { _ := (&mut n).mut_ptr().slot_read(); } }');
    assert.match(compile(1, flag, join(dir, 'bad.s'), invalid), /`slot_read` is internal to the standard library/);
    console.log(backend, 'atomic word, checked, orders, fallback and loan passed');
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
