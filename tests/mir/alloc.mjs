// Linux x86-64: bun tests/mir/alloc.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../..');
mkdirSync(join(root, '.work'), { recursive: true });
const tmp = mkdtempSync(join(root, '.work/mir-alloc-'));
function run(status, binary, ...args) {
  const r = spawnSync(binary, args, { cwd: root, encoding: 'utf8', timeout: 90000,
    env: { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2' } });
  assert.equal(r.signal ?? r.status, status, `${args.join(' ')}: ${r.error ?? ''} ${r.stdout} ${r.stderr}`);
  return r.stdout + r.stderr;
}

function checkMir(body) {
  const zero = body('blocks');
  const raw = body('uninit');
  // The byte count, not the element count, must reach both calls, with no overflow trap.
  for (const [fn, stride] of [[zero, 24], [raw, 2]]) {
    const width = fn.match(new RegExp(`(%\\d+): u64 = const.int ${stride}\\b`));
    const product = fn.match(/(%\d+): u64 = mul %\d+, (%\d+)/);
    assert(width && product && product[2] === width[1], fn);
    assert(fn.includes(`call @rt_alloc_unzeroed(${product[1]})`), fn);
    assert.doesNotMatch(fn, /overflow\.check|mul (nuw|nsw)/);
  }
  assert.match(zero, /(%\d+): u64 = call @rt_alloc_unzeroed\((%\d+)\)[\s\S]*call @rt_zero\(\1, \2\)/);
  assert.match(raw, /u64 = sext /);
  assert.doesNotMatch(raw, /@rt_zero/);
  assert.match(body('count'), /overflow\.check/);
  assert.equal(body('record').match(/call @rt_carray_load\(/g)?.length, 2);
  assert.match(body('main'), /call @rt_fail\(/);
}

try {
  for (const backend of ['default', 'mir-native', 'mir-llvm']) {
    const target = backend === 'default' ? [] : [`--backend=${backend}`];
    for (const fallback of [false, true]) {
      const name = fallback ? 'alloc-fallback' : 'alloc';
      const src = join(import.meta.dir, `${name}.grl`);
      const out = join(tmp, `${backend}-${name}`);
      if (target.length) {
        const stats = run(fallback ? 1 : 0, compiler, ...target, '--mir-strict', '--mir-stats', out + '.raw.s', src);
        assert.match(stats, fallback ? /lowered=1 skipped=2/ : /lowered=5 skipped=0/);
        if (fallback) for (const fn of ['alloc_null', 'record_null']) assert(stats.includes(`skip f_4_main_${fn}:`), stats);
      }
      run(0, compiler, 'build', ...target, ...(target.length ? ['--dump-mir'] : []), '--no-cache', '-o', out, src);
      if (target.length) {
        const mir = readFileSync(out + '.s.mir', 'utf8');
        const body = fn => mir.split(`\nfn @f_4_main_${fn}(`)[1]?.split('\n}')[0];
        if (fallback) {
          assert(body('main') && !body('alloc_null') && !body('record_null'), backend);
        } else checkMir(body);
      }
      run(0, out, '');
      if (!fallback) assert.match(run('SIGABRT', out, 'x'), /not 8-byte aligned for this raw pointer access/);
    }

    const bad = join(tmp, 'reject.grl');
    const record = '$c struct R { n: u64 } ';
    for (const [source, diagnostic] of [
      ['fn main() { p := alloc(u64, 1); }', 'needs an unsafe block: alloc'],
      ['fn main() { unsafe { p := alloc_uninit(u8, true); } }', 'alloc takes an element count'],
      ['$no_alloc fn main() { unsafe { p := alloc(u64, 1); p.free(); } }', 'performs a heap allocation'],
      [record + 'fn main() { unsafe { p := (&R { n: 1 }).cptr(); } }', 'cptr needs a named record'],
      [record + 'fn main() { mut r := R { n: 1 }; unsafe { p := r.cptr(); r.n = 2; assert(!p.is_null()); } }', 'cannot modify `r` while a C pointer to it is live'],
      [record + 'fn main() { mut r := R { n: 1 }; unsafe { p := r.cptr_mut(); assert(r.n == 1); assert(!p.is_null()); } }', 'cannot use `r` while a C pointer to it is live'],
      [record + 'fn escape() -> CPtr { r := R { n: 1 }; unsafe { return r.cptr(); } } fn main() {}', 'cannot return a C pointer to `r`'],
    ]) {
      writeFileSync(bad, source);
      const message = run(1, compiler, ...target, join(tmp, 'reject.s'), bad);
      assert(message.includes(diagnostic), message);
    }
    console.log(backend, 'allocation sizes, effects, C pointer loans, alignment and fallback passed');
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
