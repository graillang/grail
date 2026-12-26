// Linux x86-64: bun tests/mir/chan-slot-read.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const compiler = resolve(process.argv[2]);
const root = resolve(import.meta.dir, '../..');
const src = join(import.meta.dir, 'chan-slot-read.grl');
mkdirSync(join(root, '.work'), { recursive: true });
const dir = mkdtempSync(join(root, '.work/chan-slot-read-'));
const env = { ...process.env, GRAIL_HOME: root, GRAIL_JOBS: '2', GRAIL_CACHE_DIR: join(dir, 'cache') };
function run(status, binary, ...args) {
  const r = spawnSync(binary, args, { cwd: root, encoding: 'utf8', env, timeout: 90000 });
  assert.equal(r.status, status, `${r.error ?? r.signal ?? ''} ${r.stdout}${r.stderr}`);
  return r.stdout + r.stderr;
}

try {
  const bad = join(dir, 'invalid.grl');
  writeFileSync(bad, 'fn main() { mut n := 0u32; unsafe { _ := (&mut n).mut_ptr().slot_read(); } }');
  for (const backend of ['default', 'mir-native', 'mir-llvm']) {
    const out = join(dir, backend);
    const flags = backend === 'default' ? [] : [`--backend=${backend}`];
    const diagnostic = run(1, compiler, ...flags, out + '.bad.s', bad);
    assert.match(diagnostic, /`slot_read` is internal to the standard library/);
    run(0, compiler, 'build', ...flags, ...(flags.length ? ['--dump-mir'] : []), '--no-cache', '-o', out, src);
    assert.equal(run(0, out), 'drop 1\ndone\ndrop 2\n');
    if (!flags.length) continue;

    // Strict still rejects native drop helpers. Neither channel specialization may fall back.
    const log = run(1, compiler, ...flags, '--mir-strict', '--mir-stats', '--module-root', join(root, 'lib'),
      out + '.raw.s', src, join(root, 'compiler/runtime.grl'), join(root, 'compiler/os-linux.grl'));
    assert.match(log, /error: --mir-strict:/);
    assert.match(log, /: native drop helper/);
    assert.doesNotMatch(log, /skip .*(_recv_with\$|\.impl\$chan\$Drop\$)/);
    const mir = readFileSync(out + '.s.mir', 'utf8');
    const bodies = mir.match(/^fn @.*(?:_recv_with\$|\.impl\$chan\$Drop\$).*\{\n[\s\S]*?^}/gm);
    assert.equal(bodies?.length, 4, backend);
    for (const kind of ['_recv_with$', '.impl$chan$Drop$']) {
      const pair = bodies.filter(body => body.split('\n')[0].includes(kind));
      assert.equal(pair.length, 2);
      const reads = pair.map(body => body.split('Channel_value_at$')[1]);
      for (const read of reads) {
        assert.match(read, /const\.int 7\n.* = and .*\n[\s\S]*?condbr/);
        assert.match(read, /const\.int 8\n[\s\S]*?call @rt_fail\(/);
      }
      // Both receives and the owned drop load a full word. A dead i16 load in drop can vanish.
      if (kind === '_recv_with$') for (const read of reads) assert.match(read, /: u64 = load /);
      assert.equal(reads.filter(read => /(%\d+): u64 = load .*\n[\s\S]*?memcpy [\s\S]*?call @rt_free\(\1\)/.test(read)).length, 1);
    }
    console.log(backend, 'narrow and boxed channel slot reads passed');
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
