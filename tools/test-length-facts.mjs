// Guard -> requires -> indexed read, including a real substitution build (not --interface).
// bun tools/test-length-facts.mjs
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assemble, assembleObject, buildCompiler, command, execute, hostTarget, root } from './native.mjs';

const compiler = buildCompiler();
const work = mkdtempSync(join(root, '.work/length-facts-'));
const fixtures = join(root, 'tests/length-facts');
const kernel = join(fixtures, 'kernel.grl');
const main = join(fixtures, 'main.grl');
const fault = join(fixtures, 'first_fault.grl');
const runtime = ['runtime', 'os-linux'].map(name => join(root, 'compiler', `${name}.grl`));
const target = ['--target', hostTarget, '--overflow=checked'];
const ifaces = join(work, 'ifaces');
const separate = ['--separate', '--use', ifaces];

function source(name, text) {
  const file = join(work, `${name}.grl`);
  writeFileSync(file, text);
  return file;
}

function lower(name, files, flags = []) {
  const asm = join(work, `${name}.s`);
  const r = command([compiler, ...target, '--report-checks', ...flags, asm, ...files], { encoding: 'utf8' });
  return { asm, report: r.stdout + r.stderr };
}

function reject(file, line, diagnostic, flags = [], deps = runtime) {
  const args = [...target, ...flags, join(work, 'reject.s'), file, ...deps];
  const r = execute(compiler, args, hostTarget, { encoding: 'utf8', timeout: 30_000 });
  const out = r.stdout + r.stderr;
  assert.equal(r.status, 1, `${file}: expected rejection, got ${r.signal ?? r.status}\n${out}`);
  assert.match(out, diagnostic);
  assert.ok(out.includes(`--> ${file}:${line}:`), out);
}

function run(exe, args, stdout, error, location) {
  const r = execute(exe, args, hostTarget, { encoding: 'utf8', timeout: 10_000 });
  assert.equal(r.signal ?? r.status, error ? 'SIGABRT' : 0, `${exe} ${args}: ${r.signal ?? r.status}\n${r.stderr}`);
  assert.equal(r.stdout, stdout);
  if (!error) return assert.equal(r.stderr, '');
  const [message, site] = r.stderr.split('\n');
  assert.equal(message, `error: ${error}`);
  assert.ok(site?.endsWith(location), r.stderr);
}

function contracts() {
  mkdirSync(ifaces);
  const emit = ['--no-entry', '--emit-interface', ifaces];
  const rt = lower('runtime', runtime, ['--separate', ...emit]);
  const rtObj = assembleObject(rt.asm, join(work, 'runtime.o'));
  for (const verify of [false, true]) {
    const flags = verify ? ['--verify-facts'] : [];
    const whole = lower('whole', [main, kernel, ...runtime], flags);
    const provider = lower('kernel', [kernel], [...separate, ...emit, ...flags]);
    const client = lower('client', [main], [...separate, ...flags]);
    const dump = command([compiler, '--iface-dump', join(ifaces, 'kernel.iface')], { encoding: 'utf8' });
    for (const [fn, arity] of [['add', 2], ['apply', 3]]) {
      assert.match(dump.stdout, new RegExp(`^fn kernel::${fn} .*\\n  where ${arity} "src\\.len\\(\\) == dst\\.len\\(\\)"`, 'm'));
    }
    // Each value := src[i] is alone on its line. The imported generic is replayed
    // in the client, so its line number is relative to the serialized function body.
    for (const report of [whole.report, provider.report + client.report]) {
      assert.match(report, /f_6_kernel_add\t.*\trefinement/);
      assert.match(report, /f_6_kernel_apply\$\w+\t.*\trefinement/);
      if (!verify) assert.doesNotMatch(report, /f_6_kernel_.*\tindex/);
      else assert.match(report, /f_6_kernel_add\.proved\t.*kernel\.grl:6:9\tindex/);
    }
    if (verify) {
      assert.match(whole.report, /f_6_kernel_apply\$\w+\.proved\t.*kernel\.grl:18:9\tindex/);
      assert.match(client.report, /f_6_kernel_apply\$\w+\.proved\t.*kernel\.iface:kernel::apply:8:9\tindex/);
    }
    const obj = assembleObject(provider.asm, join(work, 'kernel.o'));
    run(assemble(whole.asm, join(work, 'whole')), [], '9 15\n');
    run(assemble(client.asm, join(work, 'client'), hostTarget, [rtObj, obj]), [], '9 15\n');
  }
  // One bad edge per client, so the first rejection cannot hide a missing obligation.
  for (const [fn, guard, args] of [
    ['add', '', 'dst, src'],
    ['apply', 'if dst.len() < src.len() { return; }', 'dst, src, |x: u64, i: u64| -> u64 x.wrap_add(i)'],
  ]) {
    const file = source(`bad_${fn}`, `use kernel;
$no_panic fn bad(dst: &mut [u64], src: &[u64]) {
    ${guard}
    kernel::${fn}(${args});
}
fn main() {}
`);
    const edge = new RegExp(`error\\[E6221\\].*bad -> ${fn}\\b`);
    reject(file, 4, edge, [], [kernel, ...runtime]);
    reject(file, 4, edge, separate, []);
  }
  console.log('length facts: source + separate, plain + verified; both bad edges refused on both paths');
}

function invalidations() {
  const vec = 'src: &mut []u64';
  const guard = 'if dst.len() != src.len() { return; }';
  for (const [name, params, change, args] of [
    ['truncate', vec, 'src.truncate(1);', '&mut b'],
    ['rebind', 'mut src: &[u64], short: &[u64]', 'src = short;', '&b[..], &b[..1]'],
    ['callback', `${vec}, hook: $no_panic fn(&mut []u64) -> ()`, 'hook(src);', '&mut b, cut'],
  ]) {
    // The effect on the callback rules out a panic at the call itself, NOT a resize.
    const probe = (contract, mutation, recheck) => `fn cut(v: &mut []u64) { v.truncate(1); }
${contract}fn probe(dst: &mut [u64], ${params}) {
    ${guard}
    ${mutation}
    ${recheck}
    for i in dst.len() {
        value := src[i];
        dst[i] = dst[i].wrap_add(value);
    }
}
fn main() {
    mut a := []u64[1, 2];
    mut b := []u64[4, 6];
    probe(&mut a[..], ${args});
}
`;
    const checked = '$no_panic ';
    const stale = source(name, probe(checked, change, ''));
    reject(stale, 7, /error\[E6221\].*rt_slot.*\n.*could not prove `i < src.len\(\)`/);
    for (const text of [probe(checked, '', ''), probe(checked, change, guard)]) {
      const file = source(`${name}_safe`, text);
      const { report } = lower(name, [file, ...runtime]);
      assert.doesNotMatch(report, /f_4_main_probe\t.*\tindex/);
    }
    // Ordinary trapping code, including a callback with *no* effect summary.
    const plain = source(`${name}_plain`, probe('', change, '').replace('$no_panic fn(', 'fn('));
    for (const flags of [[], ['--forge-index-facts']]) {
      const { asm, report } = lower(name, [plain, ...runtime], flags);
      assert.match(report, /f_4_main_probe\t.*:7:9\tindex/);
      run(assemble(asm, join(work, name)), [], '', 'index 1 out of bounds for length 1', `${name}_plain.grl:7:9`);
    }
  }
  const live = source('live', `fn keep(v: &[u64]) -> &[u64] { v }
fn probe(dst: &mut [u64], src: &mut []u64) {
    ${guard}
    alias := keep(&src[..]);
    src.truncate(1);
    for i in dst.len() { dst[i] = dst[i].wrap_add(alias[i]); }
}
fn main() {}
`);
  reject(live, 5, /error\[E0008\]: write conflicts with active loan/);
  console.log('length facts: truncate, rebind, callback (including forged facts) + live loan');
}

function firstFault(exe) {
  run(exe, [], '0: 5\n1: 8\n', 'index 2 out of bounds for length 2', 'first_fault.grl:6:9');
  run(exe, ['overflow'], '0: 5\n', 'arithmetic overflow', 'first_fault.grl:7:9');
  run(exe, ['equal', 'lengths'], '0: 5\n1: 8\n2: 10\ndone\n');
}

function release(file, name) {
  const exe = join(work, name);
  command([compiler, 'build', '--release', '--overflow=checked', '-o', exe, file],
    { env: { ...process.env, GRAIL_CACHE_DIR: join(work, 'release-cache') } });
  return exe;
}

try {
  contracts();
  invalidations();
  const { asm, report } = lower('fault', [fault, ...runtime]);
  assert.match(report, /f_4_main_update\t.*first_fault\.grl:6:9\tindex/);
  assert.match(report, /f_4_main_update\t.*first_fault\.grl:7:9\toverflow/);
  firstFault(assemble(asm, join(work, 'fault')));
  firstFault(release(fault, 'fault-release'));
  run(release(main, 'client-release'), [], '9 15\n');
  console.log('length facts: native + release outputs, first faults and preceding writes');
} finally {
  rmSync(work, { recursive: true, force: true });
}
