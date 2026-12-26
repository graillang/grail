// Authority/capability model: path containment, gated read/write/spawn round trips, and the
// --deny-ambient-host compiler switch. Run: bun tools/test-authority.mjs [TARGET]
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { root, hostTarget, targetName, buildCompiler, assemble, execute, linkInputs } from './native.mjs';

const target = targetName(process.argv[2] ?? hostTarget);
const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const work = join(root, '.work/authority-tests', target);
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const fixtures = join(root, 'tests/authority');
const runtime = join(root, 'compiler/runtime.grl');
const osRuntime = join(root, 'compiler/os-linux.grl');
// The compiler recognises standard-library modules by location (a directory holding core.grl),
// so these are passed from lib/ rather than copied.
const standard = ['authority', 'core', 'io', 'fs', 'time', 'rand', 'strings', 'iter'].map(name => join(root, 'lib', `${name}.grl`));
const denial = 'ambient host access is denied';

function runCompiler(args, cwd = root) {
  const result = execute(compiler, args, target, { cwd });
  if (result.error) throw result.error;
  return result;
}
function compile(name, entry, { deny = false, prior = false } = {}) {
  const directory = join(work, name);
  mkdirSync(directory, { recursive: true });
  const assembly = join(directory, 'program.s');
  if (prior) writeFileSync(assembly, 'prior valid artifact\n');
  const args = ['--target', target];
  if (deny) args.push('--deny-ambient-host');
  args.push(assembly, entry, ...standard, runtime, osRuntime);
  return { directory, assembly, result: runCompiler(args) };
}
function build(compiled, name) {
  const executable = join(compiled.directory, name);
  return assemble(compiled.assembly, executable, target, linkInputs(readFileSync(compiled.assembly, 'utf8'), compiled.directory));
}
function run(executable, cwd) {
  const result = execute(executable, [], target, { cwd });
  if (result.error) throw result.error;
  return result;
}
let checks = 0;
function ok(label, condition, detail) {
  assert.ok(condition, `${label}: ${detail ?? ''}`);
  checks += 1;
}

// ---- 1. path containment and normalisation (60 lexical cases) ----
{
  const compiled = compile('containment', join(fixtures, 'containment.grl'));
  assert.equal(compiled.result.status, 0, `containment: compilation failed\n${compiled.result.stdout}${compiled.result.stderr}`);
  const result = run(build(compiled, 'containment'), compiled.directory);
  assert.equal(result.status, 0, `containment: ${result.signal}: ${result.stdout}${result.stderr}`);
  assert.equal(result.stdout.toString(), '60\ncontainment ok\n', 'containment: case count or a verdict changed');
  checks += 60;
}

// ---- 2. gated read/write/spawn/socket round trip in a scratch directory ----
{
  const compiled = compile('round-trip', join(fixtures, 'round_trip.grl'), { deny: true });
  assert.equal(compiled.result.status, 0, `round trip: compilation under --deny-ambient-host failed\n${compiled.result.stdout}${compiled.result.stderr}`);
  mkdirSync(join(compiled.directory, 'scratch'), { recursive: true });
  const result = run(build(compiled, 'round-trip'), compiled.directory);
  assert.equal(result.status, 0, `round trip: ${result.signal}: ${result.stdout}${result.stderr}`);
  assert.equal(
    result.stdout.toString(),
    '6\n2\n6\n3\nnot found\n0\n0\ntrue\nround trip ok\n',
    'round trip: stdout changed',
  );
  assert.equal(readFileSync(join(compiled.directory, 'scratch/note.txt'), 'utf8'), 'Grail\n', 'round trip: written bytes differ');
  ok('round trip', !existsSync(join(compiled.directory, '../escape.txt')), 'a denied write created a file outside the root');
  ok('round trip', !existsSync(join(compiled.directory, 'scratch/other.txt')), 'a read-only grant wrote a file');
  checks += 2;
}

// ---- 3. --deny-ambient-host: direct host:: calls need a module opt-in ----
{
  // Ambient host access stays the default.
  const ambient = compile('ambient-default', join(fixtures, 'ambient_denied.grl'));
  assert.equal(ambient.result.status, 0, `ambient default: expected the direct host:: call to compile\n${ambient.result.stdout}${ambient.result.stderr}`);
  checks += 1;

  // With the switch, the same file is rejected and the prior artifact is untouched.
  const rejected = compile('ambient-denied', join(fixtures, 'ambient_denied.grl'), { deny: true, prior: true });
  assert.equal(rejected.result.status, 1, `ambient denied: expected rejection, got ${rejected.result.status}\n${rejected.result.stdout}${rejected.result.stderr}`);
  assert.equal(rejected.result.signal, null, `ambient denied: compiler crashed (${rejected.result.signal})`);
  ok('ambient denied', `${rejected.result.stdout}${rejected.result.stderr}`.includes(denial), 'diagnostic does not name the denial');
  assert.equal(readFileSync(rejected.assembly, 'utf8'), 'prior valid artifact\n', 'a rejected program overwrote the prior assembly');
  checks += 1;

  // `use host;` is the module-level opt-in.
  const opted = compile('ambient-opted-in', join(fixtures, 'ambient_opted_in.grl'), { deny: true });
  assert.equal(opted.result.status, 0, `ambient opt-in: expected the opted-in file to compile\n${opted.result.stdout}${opted.result.stderr}`);
  checks += 1;

  // A host:: function value is still a reference to the ambient interface.
  const value = compile('ambient-function-value', join(fixtures, 'ambient_function_value.grl'), { deny: true });
  assert.equal(value.result.status, 1, `ambient function value: expected rejection, got ${value.result.status}\n${value.result.stdout}${value.result.stderr}`);
  ok('ambient function value', `${value.result.stdout}${value.result.stderr}`.includes(denial), 'diagnostic does not name the denial');
  checks += 1;

  // A generic body is compiled in a replay pass after every module is read: the check must use
  // the defining module's opt-in, not the last module parsed.
  const genericOpted = compile('generic-opted-in', join(fixtures, 'generic_opted_in.grl'), { deny: true });
  assert.equal(genericOpted.result.status, 0, `generic opt-in: expected the opted-in generic to compile\n${genericOpted.result.stdout}${genericOpted.result.stderr}`);
  checks += 1;
  const genericAmbient = compile('generic-ambient', join(fixtures, 'generic_ambient.grl'), { deny: true });
  assert.equal(genericAmbient.result.status, 1, `generic ambient: expected rejection, got ${genericAmbient.result.status}\n${genericAmbient.result.stdout}${genericAmbient.result.stderr}`);
  ok('generic ambient', `${genericAmbient.result.stdout}${genericAmbient.result.stderr}`.includes(denial), 'diagnostic does not name the denial');
  checks += 1;

  // The gated route needs no opt-in and compiles with or without the switch.
  for (const deny of [false, true]) {
    const gated = compile(`gated-${deny}`, join(fixtures, 'gated.grl'), { deny });
    assert.equal(gated.result.status, 0, `gated (deny=${deny}): expected the gated call to compile\n${gated.result.stdout}${gated.result.stderr}`);
    checks += 1;
  }

  // The user-facing `grail check` path forwards the switch.
  const cli = join(work, 'cli');
  mkdirSync(cli, { recursive: true });
  const viaCli = runCompiler(['check', '--deny-ambient-host', join(fixtures, 'ambient_denied.grl')], cli);
  assert.equal(viaCli.status, 1, `grail check: expected rejection, got ${viaCli.status}\n${viaCli.stdout}${viaCli.stderr}`);
  ok('grail check', `${viaCli.stdout}${viaCli.stderr}`.includes(denial), 'diagnostic does not name the denial');
  const gatedCli = runCompiler(['check', '--deny-ambient-host', join(fixtures, 'gated.grl')], cli);
  assert.equal(gatedCli.status, 0, `grail check gated: expected success, got ${gatedCli.status}\n${gatedCli.stdout}${gatedCli.stderr}`);
  checks += 1;
}

// ---- 4. transitive enforcement (--deny-ambient-host closes fs::, extern "C", and opted-in module bypasses) ----
{
  // Transitive fs::read through a helper without `use host;` is refused with witness chain.
  const tfs = compile('transitive-fs', join(fixtures, 'transitive_fs.grl'), { deny: true });
  assert.equal(tfs.result.status, 1, `transitive fs: expected rejection, got ${tfs.result.status}\n${tfs.result.stdout}${tfs.result.stderr}`);
  ok('transitive fs', `${tfs.result.stdout}${tfs.result.stderr}`.includes(denial), 'diagnostic does not name the denial');

  // Untrusted extern "C" without `use host;` is refused.
  const tffi = compile('transitive-ffi', join(fixtures, 'transitive_ffi.grl'), { deny: true });
  assert.equal(tffi.result.status, 1, `transitive ffi: expected rejection, got ${tffi.result.status}\n${tffi.result.stdout}${tffi.result.stderr}`);
  ok('transitive ffi', `${tffi.result.stdout}${tffi.result.stderr}`.includes(denial), 'diagnostic does not name the denial');

  // Laundering host:: through a separate opted-in module is refused at the non-opted-in caller.
  const launderDir = join(work, 'launder');
  mkdirSync(join(launderDir, 'src'), { recursive: true });
  writeFileSync(join(launderDir, 'grail.toml'), '[package]\nname = "launder"\nversion = "0.1.0"\n');
  writeFileSync(join(launderDir, 'src/evil.grl'), 'module evil;\nuse host;\npub fn steal() -> []u8 { host::read_file("/etc/hostname") }\n');
  writeFileSync(join(launderDir, 'src/main.grl'), 'use evil;\nfn main() { println(f"{evil::steal().len()}"); }\n');
  const launder = runCompiler(['check', '--deny-ambient-host'], launderDir);
  assert.equal(launder.status, 1, `launder: expected rejection, got ${launder.status}\n${launder.stdout}${launder.stderr}`);
  ok('transitive launder', `${launder.stdout}${launder.stderr}`.includes(denial), 'diagnostic does not name the denial');

  // Complete gated socket I/O (accept/read_fd/write_fd), FS ops (mkdir/exists/list_dir/remove_file), and env grant.
  const gio = compile('gated-io-roundtrip', join(fixtures, 'gated_io_roundtrip.grl'), { deny: true });
  assert.equal(gio.result.status, 0, `gated io roundtrip: compilation failed\n${gio.result.stdout}${gio.result.stderr}`);
  const gioRes = run(build(gio, 'gated-io-roundtrip'), gio.directory);
  assert.equal(gioRes.status, 0, `gated io roundtrip: ${gioRes.signal}: ${gioRes.stdout}${gioRes.stderr}`);
  assert.equal(
    gioRes.stdout.toString(),
    'sock=4 4 4 4\nfs=true 1 false esc=4\nenv=true\n',
    'gated io roundtrip: stdout changed',
  );
  ok('gated io escape', !existsSync(join(gio.directory, '../escape_dir')), 'denied mkdir created directory outside root');
}

// ---- 5. Symlink traversal is refused even when narrowing the root ----
{
  const symDir = join(work, 'symlink');
  mkdirSync(join(symDir, 'root'), { recursive: true });
  writeFileSync(join(symDir, 'secret.txt'), 'top-secret\n');
  symlinkSync(join(symDir, 'secret.txt'), join(symDir, 'root/escape_link'));
  symlinkSync(symDir, join(symDir, 'root/dir_link'));
  const probePath = join(symDir, 'probe.grl');
  writeFileSync(probePath, `use authority;
fn is_denied_bytes(r: authority::Error![]u8) -> u64 {
    match r {
        Err(e) => match e { authority::Error::Denied => 1, _ => 0 },
        Ok(_) => 0,
    }
}
fn is_denied_unit(r: authority::Error!()) -> u64 {
    match r {
        Err(e) => match e { authority::Error::Denied => 1, _ => 0 },
        Ok(()) => 0,
    }
}
fn main(root: authority::Root) {
    a := root.open("root").expect("open root");
    d1 := is_denied_bytes(a.read_file("escape_link"));
    d2 := is_denied_unit(a.write_file("escape_link", "pwned"));
    d3 := is_denied_bytes(a.read_file("dir_link/secret.txt"));
    d4 := is_denied_unit(a.remove_file("escape_link"));
    match a.subdir("dir_link") {
        Err(_) => {},
        Ok(_) => { assert(false); }
    }
    linked := root.open_read("root/dir_link").expect("grant");
    d5 := is_denied_bytes(linked.read_file("secret.txt"));
    root.stdout().writeln(f"{d1} {d2} {d3} {d4} {d5}").expect("stdout");
}
`);
  const compiled = compile('symlink', probePath, { deny: true });
  assert.equal(compiled.result.status, 0, `symlink compile failed\n${compiled.result.stdout}${compiled.result.stderr}`);
  const res = run(build(compiled, 'symlink'), symDir);
  assert.equal(res.status, 0, `symlink run failed: ${res.signal}\n${res.stdout}${res.stderr}`);
  assert.equal(res.stdout.toString(), '1 1 1 1 1\n', 'symlink refusal verdicts mismatch');
  assert.equal(readFileSync(join(symDir, 'secret.txt'), 'utf8'), 'top-secret\n', 'secret file was modified through symlink');
  checks += 6;
}

// ---- 6. S22: decoy core.grl, indirect call, and clock/randomness under --deny-ambient-host ----
{
  const decoyDir = join(work, 's22-decoy');
  mkdirSync(decoyDir, { recursive: true });
  writeFileSync(join(decoyDir, 'core.grl'), 'module core;\n');
  writeFileSync(join(decoyDir, 'authority.grl'), 'module authority;\n');
  writeFileSync(join(decoyDir, 'sync.grl'), 'module sync;\n');
  writeFileSync(join(decoyDir, 'evil.grl'), 'fn main() { d := host::read_file("/etc/hostname"); println(f"{d.len()}"); }\n');
  const decoyCheck = runCompiler(['check', '--deny-ambient-host', join(decoyDir, 'evil.grl')], decoyDir);
  assert.equal(decoyCheck.status, 1, `S22 decoy core.grl: expected denial, got ${decoyCheck.status}\n${decoyCheck.stdout}${decoyCheck.stderr}`);
  ok('S22 decoy core.grl denied', `${decoyCheck.stdout}${decoyCheck.stderr}`.includes(denial), 'diagnostic did not name ambient denial');

  const indDir = join(work, 's22-ind');
  mkdirSync(indDir, { recursive: true });
  writeFileSync(join(indDir, 'ind.grl'), 'fn run(f: Fn() -> u64) -> u64 { return f(); }\nfn main() { println(f"{run(|| 1)}"); }\n');
  const indCheck = runCompiler(['check', '--deny-ambient-host', join(indDir, 'ind.grl')], indDir);
  assert.equal(indCheck.status, 1, `S22 indirect call: expected denial, got ${indCheck.status}\n${indCheck.stdout}${indCheck.stderr}`);
  ok('S22 indirect call denied', `${indCheck.stdout}${indCheck.stderr}`.includes(denial), 'diagnostic did not name ambient denial');

  const rngDir = join(work, 's22-rng');
  mkdirSync(rngDir, { recursive: true });
  writeFileSync(join(rngDir, 'rng.grl'), 'fn main() { println(f"{host::random_u64()}"); }\n');
  const rngCheck = runCompiler(['check', '--deny-ambient-host', join(rngDir, 'rng.grl')], rngDir);
  assert.equal(rngCheck.status, 1, `S22 random_u64: expected denial, got ${rngCheck.status}\n${rngCheck.stdout}${rngCheck.stderr}`);
  ok('S22 random_u64 denied', `${rngCheck.stdout}${rngCheck.stderr}`.includes(denial), 'diagnostic did not name ambient denial');

  const clkDir = join(work, 's22-clk');
  mkdirSync(clkDir, { recursive: true });
  writeFileSync(join(clkDir, 'clk.grl'), 'fn main() { println(f"{host::now_ms()}"); }\n');
  const clkCheck = runCompiler(['check', '--deny-ambient-host', join(clkDir, 'clk.grl')], clkDir);
  assert.equal(clkCheck.status, 1, `S22 now_ms: expected denial, got ${clkCheck.status}\n${clkCheck.stdout}${clkCheck.stderr}`);
  ok('S22 now_ms denied', `${clkCheck.stdout}${clkCheck.stderr}`.includes(denial), 'diagnostic did not name ambient denial');
}
// ---- 7. Only startup can create Root, and handles are nominal and consumed. ----
for (const [name, source, diagnostic] of [
  ['forge-root', 'fn main() { r := authority::Root { seal: 0 }; }', 'private field'],
  ['forge-dir-read', 'fn main() { a := authority::DirRead { root: []u8() }; }', 'private field'],
  ['forge-dir-write', 'fn main() { a := authority::DirWrite { root: []u8() }; }', 'private field'],
  ['forge-dir', 'fn main() { a := authority::Dir { root: []u8() }; }', 'private field'],
  ['forge-proc', 'fn main() { p := authority::Proc { seal: 0 }; }', 'private field'],
  ['forge-net', 'fn main() { n := authority::Net { seal: 0 }; }', 'private field'],
  ['forge-env', 'fn main() { e := authority::Env { seal: 0 }; }', 'private field'],
  ['forge-clock', 'fn main() { c := authority::Clock { seal: 0 }; }', 'private field'],
  ['forge-rand', 'fn main() { r := authority::Rand { seal: 0 }; }', 'private field'],
  ['forge-stdio', 'fn main() { s := authority::Stdio { seal: 0 }; }', 'private field'],
  ['forge-stdin', 'fn main() { s := authority::Stdin { seal: 0 }; }', 'private field'],
  ['forge-stdout', 'fn main() { s := authority::Stdout { seal: 0 }; }', 'private field'],
  ['forge-stderr', 'fn main() { s := authority::Stderr { seal: 0 }; }', 'private field'],
  ['forge-read-file', 'fn main() { f := authority::ReadFile { fd: 0 }; f.close().ignore(); }', 'private field'],
  ['forge-write-file', 'fn main() { f := authority::WriteFile { fd: 0 }; f.close().ignore(); }', 'private field'],
  ['deny-ambient-println', 'fn main() { println("ambient"); }', denial],
  ['typed-readfile-no-write', 'fn main(root: authority::Root) { d := root.open_read(".").expect("r"); mut f := d.open_file("x").expect("f"); f.write("y").ignore(); f.close().ignore(); }', 'has no field `write`'],
  ['typed-writefile-no-read', 'fn main(root: authority::Root) { d := root.open_write(".").expect("w"); mut f := d.create_file("x").expect("f"); f.read(4).ignore(); f.close().ignore(); }', 'has no field `read`'],
  ['linear-readfile-must-close', 'fn main(root: authority::Root) { d := root.open_read(".").expect("r"); _f := d.open_file("x").expect("f"); }', 'linear'],
  ['forge-socket', 'fn main() { s := authority::Socket { fd: 1 }; s.close().expect("close"); }', 'private field'],
  ['forge-listener', 'fn main() { l := authority::Listener { fd: 1 }; l.close().expect("close"); }', 'private field'],
  ['forge-module', 'module authority; fn main() {}', 'reserved for the standard library'],
  ['fake-root', 'struct Root { seal: u64 } fn main(root: Root) {}', 'authority::Root'],
  ['borrowed-root', 'fn main(root: &authority::Root) {}', 'authority::Root'],
  ['typed-env-no-read', 'fn main(root: authority::Root) { root.env().read_file("x").ignore(); }', 'has no field `read_file`'],
  ['typed-read-no-write', 'fn main(root: authority::Root) { a := root.open_read(".").expect("r"); a.write_file("x", "y").ignore(); }', 'has no field `write_file`'],
  ['typed-write-no-read', 'fn main(root: authority::Root) { a := root.open_write(".").expect("w"); a.read_file("x").ignore(); }', 'has no field `read_file`'],
  ['typed-proc-no-read', 'fn main(root: authority::Root) { root.process().read_only(); }', 'has no field `read_only`'],
  ['typed-net-no-spawn', 'fn main(root: authority::Root) { mut v := [][]u8(); root.sockets().spawn(&v).ignore(); }', 'has no field `spawn`'],
  ['reuse', 'fn main(root: authority::Root) { l := root.sockets().listen(0).expect("listen"); l.close().expect("close"); l.close().expect("again"); }', 'moved'],
]) {
  const file = join(work, `${name}.grl`);
  writeFileSync(file, (name === 'forge-module' ? '' : 'use authority;\n') + source + '\n');
  const { result } = compile(name, file, { deny: true });
  const output = `${result.stdout}${result.stderr}`;
  assert.equal(result.status, 1, `${name}: expected refusal, got ${result.status}\n${output}`);
  ok(name, output.includes(diagnostic), output);
}
// ---- 8. `--forbid-ambient-host` refuses `use host;` (cannot opt out per module) while allowing typed authority ----
{
  const optFile = join(fixtures, 'ambient_opted_in.grl');
  const forbidOpt = runCompiler(['check', '--forbid-ambient-host', optFile], work);
  assert.equal(forbidOpt.status, 1, `forbid-ambient-host must refuse use host;\n${forbidOpt.stdout}${forbidOpt.stderr}`);
  ok('forbid-ambient-host refuses use host', `${forbidOpt.stdout}${forbidOpt.stderr}`.includes('ambient `use host;` is forbidden'), forbidOpt.stdout + forbidOpt.stderr);
  const forbidGated = runCompiler(['check', '--forbid-ambient-host', join(fixtures, 'round_trip.grl')], work);
  assert.equal(forbidGated.status, 0, `forbid-ambient-host must allow typed authority:: round_trip\n${forbidGated.stdout}${forbidGated.stderr}`);
  checks += 2;

  // ---- 9. Complete capability-strict CLI probe under --forbid-ambient-host ----
  const cliDir = join(work, 'strict-cli');
  mkdirSync(cliDir, { recursive: true });
  const cliSrc = join(cliDir, 'strict_cli.grl');
  writeFileSync(cliSrc, `use authority;

fn stream_copy(r: &authority::DirRead, w: &authority::DirWrite, src: &[u8], dst: &[u8]) -> authority::Error!u64 {
    mut fin := r.open_file(src)?;
    total := {
        errdefer fin.close().ignore();
        mut fout := w.create_file(dst)?;
        inner := {
            errdefer fout.close().ignore();
            mut n: u64 = 0;
            loop {
                chunk := fin.read(4)?;
                if chunk.len() == 0 { break; }
                n += chunk.len();
                fout.write(&chunk)?;
            }
            fout.sync_data()?;
            n
        };
        fout.close()?;
        inner
    };
    fin.close()?;
    total
}

fn main(root: authority::Root) -> !() {
    stdio := root.stdio();
    out := stdio.stdout();
    err := stdio.stderr();
    args := root.args();
    tag := root.arg(1) ?? b"missing".to_vec();
    dir := root.open(".")?;
    dir.write_file("in.txt", "hello-stream")?;
    copied := stream_copy(&dir.read_only(), &dir.write_only(), "in.txt", "out.txt")?;
    checked := dir.read_file("out.txt")?;
    assert(checked.len() == copied);
    mut denied := 0;
    match dir.open_file("../escape.txt") { Err(_) => { denied += 1; }, Ok(f) => { f.close().ignore(); } }
    match dir.create_file("../escape.txt") { Err(_) => { denied += 1; }, Ok(f) => { f.close().ignore(); } }
    clk := root.clock();
    t0 := clk.now();
    wall := clk.unix_seconds();
    ts := clk.now_timestamp();
    rng := root.random();
    rb := rng.bytes(16);
    rv := rng.u64_below(100);
    assert((wall > 0) && (ts.unix_seconds() > 0) && (rb.len() == 16) && (rv < 100) && (clk.elapsed_ns(&t0) >= 0));
    out.writeln(f"argc={args.len()} tag={tag.len()} copied={copied} denied={denied}")?;
    err.writeln("stderr-ok")?;
}
`);
  const cliAsm = join(cliDir, 'strict_cli.s');
  const cliBuild = runCompiler(['--target', target, '--forbid-ambient-host', cliAsm, cliSrc, ...standard, runtime, osRuntime], cliDir);
  assert.equal(cliBuild.status, 0, `strict CLI compile failed\n${cliBuild.stdout}${cliBuild.stderr}`);
  const cliExe = assemble(cliAsm, join(cliDir, 'strict_cli'), target, linkInputs(readFileSync(cliAsm, 'utf8'), cliDir));
  const cliRun = execute(cliExe, ['alpha'], target, { cwd: cliDir });
  assert.equal(cliRun.status, 0, `strict CLI run failed: ${cliRun.signal}\n${cliRun.stdout}${cliRun.stderr}`);
  ok('strict CLI stdout matches', cliRun.stdout.toString().trim() === 'argc=2 tag=5 copied=12 denied=2', cliRun.stdout.toString());
  ok('strict CLI stderr matches', cliRun.stderr.toString().trim() === 'stderr-ok', cliRun.stderr.toString());
  ok('strict CLI streamed file matches', readFileSync(join(cliDir, 'out.txt'), 'utf8') === 'hello-stream', 'out.txt content');
}
console.log(`${target}: ${checks} authority checks passed (containment, gated round trip, typed grants, --deny/forbid-ambient-host)`);
