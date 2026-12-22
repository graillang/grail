// Physical line changes must not invalidate code. Exercise a trap in a non-entry function
// of a module large enough to split, under ThinLTO and direct compilation.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { buildCompiler, root } from './native.mjs';

const compiler = buildCompiler();
const work = mkdtempSync(join(root, '.work/positions-'));
const functions = Array.from({ length: 200 }, (_, i) => `fn add${i}(a:u64, b:u64)->u64 {a+b+${i}}`).join('\n');
function test(lto) {
  const dir = join(work, lto);
  mkdirSync(dir);
  const store = join(dir, 'store');
  const env = { ...process.env, GRAIL_HOME: root, GRAIL_CACHE_DIR: store };
  const parts = () => new Set(readdirSync(join(store, 'llvm-parts')).filter(file => file.endsWith('.o')));
  let baseline;
  for (const [prefix, line] of [['', 2], ['// inserted comment\n', 3], ['', 2]]) {
    writeFileSync(join(dir, 'trap.grl'), `${prefix}fn index(a:&[u64], i:u64)->u64 {
    return a[i];
}
${functions}
fn main(){v:=[]u64[4,5];println(f"{index(&v[..],2)}");}
`);
    const args = ['build', '--release', ...(lto === 'off' ? ['--lto=off'] : []), 'trap.grl', '-o', 'trap'];
    const result = spawnSync(compiler, args, { env, cwd: dir, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const trap = spawnSync('./trap', [], { cwd: dir, encoding: 'utf8' });
    assert.notEqual(trap.status, 0);
    assert.match(trap.stderr, /out of bounds/);
    assert.ok(trap.stderr.includes(`trap.grl:${line}:5`), trap.stderr);
    // Runtime failures and DWARF line rows must both name the moved expression. The
    // entry-site table is what a stack fault uses without unwinding the faulting stack.
    const tool = (name, args) => {
      const r = spawnSync(name, [...args, 'trap'], { cwd: dir, encoding: 'utf8' });
      assert.equal(r.status, 0, r.stderr);
      return r.stdout;
    };
    const pc = tool('llvm-nm', ['-n']).match(/^([0-9a-f]+) [Tt] f_4_main_index$/m)?.[1];
    assert.ok(pc, 'missing index function');
    const rows = tool('llvm-dwarfdump', ['--debug-line']);
    assert.match(rows, new RegExp(`^0x${pc} +${line} +5 +`, 'm'));
    assert.match(tool('llvm-dwarfdump', ['--verify']), /No errors\./);
    const dump = tool('llvm-readelf', ['-x', 'grail_sites']);
    const hex = [...dump.matchAll(/^0x[\da-f]+ ((?:[\da-f]{8} ){1,4})/gm)].map(m => m[1].replaceAll(' ', '')).join('');
    const entries = Buffer.from(hex, 'hex');
    let site;
    for (let off = 0; off + 24 <= entries.length; off += 24) {
      if (entries.readBigUInt64LE(off) === BigInt(`0x${pc}`)) site = entries.readBigUInt64LE(off + 16);
    }
    assert.equal(site, (5n << 32n) | BigInt(line), `invalid ${lto} fault entry for ${pc}`);
    if (lto === 'thin') {
      // The parts rewritten with positions are ThinLTO bitcode with a module summary: without one
      // the link imports nothing across parts, so nothing is inlined between them.
      const modules = join(dir, 'trap.modules');
      const rewritten = readdirSync(modules).filter(file => /\.pos\.\d+\.o$/.test(file));
      assert.ok(rewritten.length > 1, 'expected position-rewritten parts');
      for (const file of rewritten) {
        const r = spawnSync('llvm-bcanalyzer', [join(modules, file)], { encoding: 'utf8', maxBuffer: 64 << 20 });
        assert.equal(r.status, 0, r.stderr);
        assert.match(r.stdout, /GLOBALVAL_SUMMARY_BLOCK/, `${file} has no ThinLTO summary`);
        // Rewritten at -O0 from IR, which must not mark its functions optnone (clang does so only
        // when it compiles source at -O0).
        const ir = spawnSync('llvm-dis', [join(modules, file), '-o', '-'], { encoding: 'utf8', maxBuffer: 256 << 20 });
        assert.equal(ir.status, 0, ir.stderr);
        assert.doesNotMatch(ir.stdout, /\boptnone\b/, `${file} gained optnone`);
      }
    }
    const now = parts();
    assert.ok(now.size > 1, 'expected split release objects');
    if (!baseline) baseline = now;
    const extra = [...now].filter(p => !baseline.has(p));
    assert.ok(extra.length <= 1, `${lto}: ${extra.length} new parts for a comment`);
  }
}
try {
  test('thin');
  test('off');
  console.log('release positions: comment moves no code objects; traps, entry sites and DWARF follow it; parts keep their ThinLTO summaries');
} finally {
  rmSync(work, { recursive: true, force: true });
}
