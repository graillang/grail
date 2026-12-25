// SIMD in registers (docs/design/simd.md, S1): tests/simd/inline_loop.grl calls a small SIMD
// function in a loop over two slices, and tests/simd/array_field_loop.grl loads from a fixed-size
// array field. Built with --backend=llvm for x86-64, the call is inlined and
// every vector stays in a register: this reads the loop of `dot` in the object clang wrote and fails
// on any stack access (`(%rsp)`, `(%rbp)`) or call inside it, or if the loop is not the packed
// `mulps`/`addps` of the source. A frame vector whose storage SROA cannot promote - a pointer phi, a
// mixed i64/vector access, an address that escapes into a call - shows up here as a store and a load
// per iteration.
//   bun tools/test-simd.mjs [--compiler PATH] [--bounds-only]
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root, buildCompiler, compileProgram } from './native.mjs';

// The loop is read from the `.ll.o` a real compile writes; a build-cache hit copies only the
// executable and its `.ll`, which would leave that object stale or missing.
process.env.GRAIL_NO_BUILD_CACHE = '1';
const at = process.argv.indexOf('--compiler');
const compiler = at === -1 ? buildCompiler() : process.argv[at + 1];
const work = join(root, '.work/test-simd');
let failed = 0;
const ok = (what, condition, detail = '') => {
  if (condition) return;
  failed += 1;
  console.log(`FAIL ${what}${detail ? `\n${detail}` : ''}`);
};
// Builds `program` with the LLVM backend, runs it, and checks its SIMD loop - found by what it is,
// a backward conditional jump whose body has every instruction in `wanted` - stays in registers.
function check(program, name, stdout, wanted, longest) {
  if (process.argv.includes('--bounds-only')) return;
  const exe = compileProgram(compiler, [join(root, program)], work, { target: 'x86_64', backend: 'llvm', name });
  const ran = spawnSync(exe, [], { encoding: 'utf8' });
  ok(`${program} prints ${JSON.stringify(stdout)}`, ran.status === 0 && ran.stdout === stdout, `${ran.status} ${ran.stdout}${ran.stderr}`);
  // The lifted functions are internal, so LLVM may inline the SIMD function into its caller and its
  // symbol may be gone: the loop is found in the object clang wrote for the lifted code.
  const dump = spawnSync('objdump', ['-d', '--no-show-raw-insn', join(work, `${name}.ll.o`)], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout;
  // Each function may sit in a section of its own, all starting at address 0, so loops are found
// within one function's instructions at a time.
const functions = [];
for (const line of dump.split('\n')) {
  if (/^[0-9a-f]+ <[^>]+>:$/.test(line)) {
    functions.push([]);
    continue;
  }
  const m = /^\s*([0-9a-f]+):\s+(.*)$/.exec(line);
  if (m && functions.length) functions[functions.length - 1].push({ at: parseInt(m[1], 16), text: m[2].trim() });
}
const loops = [];
for (const insns of functions) {
  for (const insn of insns) {
    const m = /^j([a-z]+)\s+([0-9a-f]+)\b/.exec(insn.text);
    if (!m || m[1] === 'mp') continue;
    const head = parseInt(m[2], 16);
    if (head >= insn.at) continue;
    loops.push(insns.filter(i => i.at >= head && i.at <= insn.at));
  }
}
const loop = loops.find(body => wanted.every(w => body.some(i => w.test(i.text))));
  ok(`${program}: a loop with ${wanted.join(' ')}`, loop !== undefined, `${loops.length} loops`);
  if (!loop) return;
  const shown = loop.map(i => i.text).join('\n');
  ok(`${program}: the loop touches no stack slot`, !loop.some(i => /\(%r[sb]p\)|%r[sb]p\)/.test(i.text)), shown);
  ok(`${program}: the loop calls nothing`, !loop.some(i => /^call/.test(i.text)), shown);
  ok(`${program}: the loop is short (no per-lane code)`, loop.length <= longest, shown);
}
// A small SIMD function called in a loop over two slices: packed multiply and add.
check('tests/simd/inline_loop.grl', 'p', '177\n', [/^mulps/, /^addps/], 12);
// Loads straight from a `[f32; 16]` struct field, the structs flat in a vector: the array is the
// load's source, never copied (docs/design/fixed-arrays.md section 6).
check('tests/simd/array_field_loop.grl', 'q', '629\n', [/^movups\s+-?0x30\(/, /^addps/], 40);
// Check the front end, not clang's ability to rediscover a bound. In verify mode all
// last-lane failures must still be present in the unoptimised IR.
for (const verifyFacts of [false, true]) {
  const name = verifyFacts ? 'verified' : 'plain';
  for (const [file, fn, count, expected] of [
    ['bench/simd_dot.grl', 'dot', 2, '24570.375\n'],
    ['tests/simd/ranges.grl', 'copy_group', 2, '14\n'],
    ['tests/simd/array_field_loop.grl', 'total', 4, '629\n'],
  ]) {
    const exe = compileProgram(compiler, [join(root, file)], work, {
      name: `${fn}-${name}`, target: 'x86_64', backend: 'llvm', overflow: 'checked', verifyFacts,
    });
    const ir = readFileSync(`${exe}.s.ll`, 'utf8');
    const definition = new RegExp(`^define internal [^\\n]*@"f_4_main_${fn}"\\(`, 'm');
    const body = ir.split('\n}').find(s => definition.test(s));
    // Release builds join a function's failures into one `gf.rt_fail` block per runtime callee: each
    // kept check is a branch into it, or a direct call where nothing was joined.
    const joined = body ? (body.match(/^\s*br [^\n]*label %gf\.rt_fail\b/gm) ?? []).length : 0;
    const direct = body ? (body.match(/call .*@"rt_fail"/g) ?? []).length - (/^gf\.rt_fail:/m.test(body) ? 1 : 0) : 0;
    ok(`${fn}: ${name} bounds checks`, body && joined + direct === (verifyFacts ? count : 0), `${joined} joined, ${direct} direct`);
    const ran = spawnSync(exe, fn === 'dot' ? ['check'] : [''], { encoding: 'utf8' });
    ok(`${fn}: ${name} result`, ran.status === 0 && ran.stdout === expected, ran.stderr);
  }
}
// Include a direct test of the validator's kill rules, independent of optimiser proposals.
const validator = compileProgram(compiler, [
  'tests/simd/validator.grl', 'compiler/lexer.grl', 'compiler/validate.grl',
].map(file => join(root, file)), work, { name: 'validator', target: 'x86_64', backend: 'native' });
const validation = spawnSync(validator, [], { encoding: 'utf8' });
ok('vector reads vs arbitrary calls', validation.status === 0, validation.stderr);
// A first-lane bound, overflowing guard, underflowing guard, loan, rebind or
// proof for the wrong slice must not license the access. Each argument selects one failure.
for (const backend of ['llvm', 'native']) {
  const exe = compileProgram(compiler, [join(root, 'tests/simd/ranges.grl')], work, {
    name: `ranges-${backend}`, target: 'x86_64', backend, overflow: 'checked', verifyFacts: false,
  });
  const good = spawnSync(exe, [''], { encoding: 'utf8' });
  ok(`${backend} exact fit`, good.status === 0 && good.stdout === '14\n', good.stderr);
  const max = '18446744073709551615';
  for (const [i, last] of [4, max, 3, 4, 3, 3, 3, max, 4].entries()) {
    const ran = spawnSync(exe, ['x'.repeat(i + 1)], { encoding: 'utf8' });
    ok(`${backend} range negative ${i + 1}`, ran.signal === 'SIGABRT' && ran.stderr.includes(`index ${last} out of bounds`), ran.stderr);
  }
}
// Mask .bitmask() across all 6 mask shapes on both native and LLVM backends.
for (const backend of ['llvm', 'native']) {
  const exe = compileProgram(compiler, [join(root, 'tests/simd/bitmask.grl')], work, {
    name: `bitmask-${backend}`, target: 'x86_64', backend, overflow: 'checked', verifyFacts: false,
  });
  const ran = spawnSync(exe, [], { encoding: 'utf8' });
  ok(`${backend} mask bitmask`, ran.status === 0 && ran.stdout === 'BITMASK OK\n', ran.stderr);
}
if (failed) process.exit(1);
console.log('test-simd: ok');
