// bun tests/simd/mir_u8x16.mjs /absolute/path/to/grail (Linux x86-64)
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';

const compiler = process.argv[2];
assert(compiler && isAbsolute(compiler), 'expected absolute compiler path');
const root = resolve(import.meta.dir, '../..');
const work = join(root, '.work');
mkdirSync(work, { recursive: true });
const dir = mkdtempSync(join(work, 'mir-u8x16-'));
const source = suffix => join(import.meta.dir, `mir_u8x16${suffix}.grl`);
const read = path => readFileSync(path, 'utf8');
function run(cmd, ...args) {
  const p = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 30000,
    env: { ...process.env, GRAIL_HOME: root, TMPDIR: dir } });
  if (p.error) throw p.error;
  return p;
}
function body(mir, name) {
  const text = mir.split(`\nfn @${name}(`)[1]?.split('\n}')[0];
  assert(text, `missing MIR definition for ${name}`);
  return text;
}
function check(backend) {
  const flags = [`--backend=${backend}`, '--mir-stats', '--dump-mir'];
  const unit = join(dir, `${backend}.s`);
  // The driver adds the standard prelude; require strict coverage on the source itself.
  const strict = run(compiler, ...flags, '--mir-strict', unit, source('_strict'));
  assert.equal(strict.status, 0, strict.stdout + strict.stderr);
  assert.match(strict.stdout, /mir-stats: lowered=5 skipped=0/);
  const raw = read(unit + '.mir');
  const scan = body(raw, 'f_4_main_scan');
  assert.match(scan, /select .*\n.*call @rt_slotb\(.*\n.*call @rt_slotbu\(/);
  assert.match(scan, /simd<u8, 16> = simd\.splat /);
  assert.equal(scan.match(/simd\.eq\.u8x16 /g)?.length, 2);
  assert.match(body(raw, 'f_4_main_mask_bits'), /u64 = simd\.bitmask /);

  function build(suffix, output, errors = []) {
    const exe = join(dir, backend + suffix);
    const p = run(compiler, 'build', ...flags, '--no-cache', '-o', exe, source(suffix));
    assert.equal(p.status, 0, p.stdout + p.stderr);
    const good = run(exe, '');
    assert.equal(good.status, 0, good.stderr);
    assert.equal(good.stdout, output);
    for (const [i, error] of errors.entries()) {
      const bad = run(exe, 'x'.repeat(i + 1));
      assert.equal(bad.signal, 'SIGABRT', `${exe} case ${i + 1}: ${bad.stderr}`);
      assert(bad.stderr.includes(error), `${exe} case ${i + 1}: ${bad.stderr}`);
    }
    return { exe, mir: read(exe + '.s.mir'), stats: p.stdout };
  }
  const end = 'index 17 out of bounds for length 17';
  const overflow = 'index 18446744073709551615 out of bounds for length 17';
  const align = 'not 16-byte aligned';
  const full = build('_strict', `${0x02020108}\n${0x01018084}\n`, [end, end, overflow, overflow, align, align, end]);
  for (const [, fn] of raw.matchAll(/^fn @([^ (]+)\(/gm)) body(full.mir, fn);
  if (backend === 'mir-native') {
    const asm = run('objdump', '-d', '--disassemble=f_4_main_scan', full.exe).stdout;
    for (const op of ['pshufd', 'pcmpeqb', 'pmovmskb']) assert(asm.includes(op), op);
  } else {
    const ir = read(full.exe + '.s.ll').match(/^define .*@f_4_main_scan\([^]*?\n}/m)?.[0];
    assert.match(ir, /shufflevector <16 x i8>/);
    assert.match(ir, /icmp eq <16 x i8>/);
    assert.match(ir, /sext <16 x i1> .* to <16 x i8>/);
    assert.match(ir, /bitcast <16 x i1> .* to i16/);
    assert.match(ir, /zext i16 .* to i64/);
    for (const line of ir.split('\n').filter(s => /(?:load|store) <16 x i8>/.test(s))) assert.match(line, /align 1$/);
  }

  // Scalar byte writes in this driver are independent of group lowering.
  const singles = Array.from({ length: 16 }, (_, i) => 1 << i);
  const mixed = build('', ['65535 65535 0', ...singles, `${0x2aaad555} ${0x8001}`, ''].join('\n'),
    [end, 'index 15 out of bounds for length 15', overflow, end, end, overflow]);
  for (const fn of ['matches', 'probe', 'adjacent', 'fixed']) {
    assert.match(body(mixed.mir, `f_4_main_${fn}`), /simd\.eq\.u8x16 [^]*simd\.bitmask /);
  }

  const allPairs = build('_ge', '59227 31413\n');
  for (const fn of ['compare', 'mixed']) {
    assert.match(body(allPairs.mir, `f_4_main_${fn}`), /simd\.ge\.u8x16 [^]*simd\.bitmask /);
  }
  const rejected = run(compiler, ...flags, '--mir-strict', unit + '.negative.s', source('_fallback'));
  assert.equal(rejected.status, 1, rejected.stdout + rejected.stderr);
  assert.match(rejected.stdout, /error: --mir-strict: 4 function\(s\) were not lowered to MIR/);
  const fallback = build('_fallback', '65535 0 4294967295 65535 0\n');
  assert.match(body(fallback.mir, 'f_4_main_unsigned_ge'), /simd\.ge\.u8x16 /);
  for (const fn of ['unsigned_lt', 'wide', 'mask_splat', 'unsupported_mask']) {
    const name = `f_4_main_${fn}`;
    assert(rejected.stdout.includes(`skip ${name}:`) && fallback.stats.includes(`skip ${name}:`), name);
    assert(fallback.mir.includes(`\nextern fn @${name}(`) && !fallback.mir.includes(`\nfn @${name}(`), name);
  }

  const map = build('_map', '200 21900\n');
  const probes = [...map.mir.matchAll(/^fn @(f_7_hashmap_locate_key_idx(?:_slow)?\$\w+)\(/gm)];
  assert.equal(probes.length, 2, map.stats);
  for (const [, name] of probes) assert.match(body(map.mir, name), /simd\.eq\.u8x16 [^]*simd\.bitmask /);
  const inserts = [...map.mir.matchAll(/^fn @(f_7_hashmap_insert_slow\$\w+)\(/gm)];
  assert.equal(inserts.length, 1, map.stats);
  assert.match(body(map.mir, inserts[0][1]), /simd\.ge\.u8x16 [^]*simd\.bitmask /);
  console.log(`${backend}: strict u8x16, 16 lanes, 13 guards, fallback and hashmap ok`);
}
try {
  for (const backend of ['mir-native', 'mir-llvm']) check(backend);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
