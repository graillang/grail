#!/usr/bin/env bun
// The owner hardware pass (docs/hardware-pass.md): one command per machine that checks a Grail commit on
// real hardware and writes a report to commit under docs/hardware-pass/.
//
//   bun tools/owner-pass.mjs [--commit REV] [options]       the pass for this machine
//   bun tools/owner-pass.mjs fetch REV... DIR                the CI artifacts, for a machine without gh
//   bun tools/owner-pass.mjs kit OUT                         CI: the GPU gate's prebuilt files for Windows/macOS
//
// Options: --abundance DIR, --mothership DIR (default: beside this checkout), --only/--skip
// toolchain,corpus,gpu,abundance,mothership, --jobs N, --frames N (Abundance), --seconds N and --song FILE
// (Mothership), --artifacts DIR (macOS/Windows: the CI artifacts, already downloaded).
//
// Checks report pass, fail or "not run" with the reason. Missing hardware, tools or support is never a
// pass. Logs go to .work/owner-pass/<run>/.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, openSync, closeSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { arch, cpus, homedir, platform, release, tmpdir, totalmem, hostname } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const kit = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const windows = platform() === 'win32';
const exe = name => (windows ? `${name}.exe` : name);
const CHECKS = ['toolchain', 'corpus', 'gpu', 'abundance', 'mothership'];
const DXC = {
  version: '1.9.2609',
  url: 'https://github.com/microsoft/DirectXShaderCompiler/releases/download/v1.9.2609/linux_dxc_2026_09_28.x86_x64.tar.gz',
  sha256: '96faadc7f5c282d2ffda49804beb4c3ee38127bc252b723234e3c5cdf7aa39a1',
};

// ---- small helpers ---------------------------------------------------------------------------
const sha256 = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const seconds = ms => Math.round(ms / 100) / 10;
function clock(ms) {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}
function quick(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 60_000, maxBuffer: 1 << 26, ...options });
  return { ok: !r.error && r.status === 0, status: r.status, out: `${r.stdout ?? ''}`, err: `${r.stderr ?? ''}${r.error ? r.error.message : ''}` };
}
function which(name) {
  const r = windows ? quick('where', [name]) : quick('sh', ['-c', `command -v ${name}`]);
  return r.ok ? r.out.trim().split(/\r?\n/)[0] : null;
}
function firstLine(text) {
  return String(text ?? '').trim().split(/\r?\n/)[0] ?? '';
}

// A long command, logged to a file, with a heartbeat on the terminal so a quiet hour is not a hang.
function run(log, cmd, args, { cwd = kit, env = process.env, timeout = 3_600_000, label = null } = {}) {
  return new Promise(done => {
    const fd = openSync(log, 'a');
    const started = Date.now();
    let child;
    try {
      child = spawn(cmd, args, { cwd, env, stdio: ['ignore', fd, fd], windowsHide: true });
    } catch (error) {
      closeSync(fd);
      done({ status: null, error: error.message, ms: 0 });
      return;
    }
    const beat = label && setInterval(() => process.stdout.write(`    ${label}: still running (${clock(Date.now() - started)})\n`), 600_000);
    const kill = setTimeout(() => child.kill('SIGKILL'), timeout);
    child.on('error', error => {
      clearTimeout(kill);
      if (beat) clearInterval(beat);
      closeSync(fd);
      done({ status: null, error: error.message, ms: Date.now() - started });
    });
    child.on('close', (status, signal) => {
      clearTimeout(kill);
      if (beat) clearInterval(beat);
      closeSync(fd);
      done({ status, signal, timedOut: Date.now() - started >= timeout, ms: Date.now() - started });
    });
  });
}
function tail(path, lines = 40) {
  try {
    return readFileSync(path, 'utf8').trimEnd().split(/\r?\n/).slice(-lines).join('\n');
  } catch {
    return '';
  }
}

class NotRun extends Error {}
const notRun = reason => { throw new NotRun(reason); };

// ---- the host --------------------------------------------------------------------------------
function target() {
  const os = { linux: 'linux', darwin: 'macos', win32: 'windows' }[platform()];
  let cpu = { x64: 'x86_64', arm64: 'aarch64', riscv64: 'riscv64' }[arch()];
  // An x86-64 bun under Rosetta reports x64 on Apple silicon.
  if (os === 'macos' && cpu === 'x86_64' && quick('sysctl', ['-n', 'sysctl.proc_translated']).out.trim() === '1') cpu = 'aarch64';
  return `${os}-${cpu}`;
}

function hardware() {
  const info = {
    os: `${platform()} ${release()}`, cpu: cpus()[0]?.model?.trim() ?? 'unknown', cores: cpus().length,
    memory_gb: Math.round(totalmem() / 2 ** 30), gpus: [], audio: [], tools: {},
  };
  if (platform() === 'linux') {
    const osr = existsSync('/etc/os-release') ? readFileSync('/etc/os-release', 'utf8') : '';
    info.os = `${/^PRETTY_NAME="?([^"\n]*)/m.exec(osr)?.[1] ?? 'Linux'} (kernel ${release()})`;
    const vk = quick('vulkaninfo', ['--summary']);
    if (vk.ok) {
      for (const block of vk.out.split(/GPU\d+:/).slice(1)) {
        const field = name => new RegExp(`${name}\\s*=\\s*(.*)`).exec(block)?.[1]?.trim();
        if (field('deviceType') === 'PHYSICAL_DEVICE_TYPE_CPU') continue;
        info.gpus.push({ name: field('deviceName'), driver: `${field('driverName') ?? ''} ${field('driverInfo') ?? ''}`.trim(), api: field('apiVersion') });
      }
    } else {
      const pci = quick('sh', ['-c', 'lspci | grep -Ei "vga|3d|display"']);
      if (pci.ok) info.gpus = pci.out.trim().split('\n').map(name => ({ name }));
    }
    const sink = quick('pactl', ['get-default-sink']);
    if (sink.ok) info.audio.push({ default_sink: sink.out.trim() });
  } else if (platform() === 'darwin') {
    const sw = quick('sw_vers', []);
    info.os = `macOS ${/ProductVersion:\s*(\S+)/.exec(sw.out)?.[1] ?? release()} (${/BuildVersion:\s*(\S+)/.exec(sw.out)?.[1] ?? ''})`;
    info.model = quick('sysctl', ['-n', 'hw.model']).out.trim();
    try {
      const sp = JSON.parse(quick('system_profiler', ['SPDisplaysDataType', 'SPAudioDataType', '-json'], { timeout: 120_000 }).out);
      info.gpus = (sp.SPDisplaysDataType ?? []).map(g => ({ name: g.sppci_model, cores: g.sppci_cores, metal: g.spdisplays_mtlgpufamilysupport }));
      info.audio = (sp.SPAudioDataType?.[0]?._items ?? []).map(a => ({ name: a._name, default_output: a.coreaudio_default_audio_output_device === 'spaudio_yes' }));
    } catch {
      // system_profiler is slow or absent: the report says less, not wrong things
    }
  } else if (windows) {
    const ps = command => quick('powershell', ['-NoProfile', '-Command', command], { timeout: 120_000 });
    info.os = ps('(Get-CimInstance Win32_OperatingSystem | % { $_.Caption + " " + $_.Version })').out.trim() || info.os;
    try {
      const gpus = JSON.parse(ps('Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion | ConvertTo-Json').out);
      info.gpus = [gpus].flat().map(g => ({ name: g.Name, driver: g.DriverVersion }));
      const audio = JSON.parse(ps('Get-CimInstance Win32_SoundDevice | Select-Object Name | ConvertTo-Json').out);
      info.audio = [audio].flat().map(a => ({ name: a.Name }));
    } catch {
      // as above
    }
  }
  for (const [name, args] of [['bun', ['--version']], ['git', ['--version']], ['clang', ['--version']], ['cc', ['--version']], ['zig', ['version']], ['gh', ['--version']]]) {
    const r = quick(name, args);
    if (r.ok) info.tools[name] = firstLine(r.out);
  }
  return info;
}

// ---- commits and toolchains ------------------------------------------------------------------
function commitOf(rev, cwd = kit) {
  let r = quick('git', ['-C', cwd, 'rev-parse', '--verify', '--quiet', `${rev}^{commit}`]);
  if (!r.ok) {
    quick('git', ['-C', cwd, 'fetch', '--quiet', 'origin'], { timeout: 600_000 });
    r = quick('git', ['-C', cwd, 'rev-parse', '--verify', '--quiet', `${rev}^{commit}`]);
  }
  if (!r.ok) throw new Error(`${rev} names no commit in ${cwd} or its origin`);
  return r.out.trim();
}
function repoSlug() {
  const url = quick('git', ['-C', kit, 'remote', 'get-url', 'origin']).out.trim();
  return /github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/.exec(url)?.[1] ?? 'graillang/grail';
}
const values = text => Object.fromEntries(String(text).split(/\r?\n/).filter(line => line.includes('=')).map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));

// The CI artifacts of a commit (macOS and Windows: Grail builds only from its Linux seed, so their
// compilers are cross-built). .github/workflows/owner-pass.yml builds them for one commit; this finds
// its run for the commit, starts one when there is none and waits, then downloads.
const artifactCache = new Map();
const passRuns = new Map();
function gh(args, timeout = 120_000) {
  return quick('gh', [...args, '-R', repoSlug()], { timeout });
}
function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}
function passRun(sha) {
  if (passRuns.has(sha)) return passRuns.get(sha);
  if (!which('gh')) notRun('the CI-built compilers need the GitHub CLI: install gh and run `gh auth login` once');
  const title = `owner pass ${sha}`;
  const find = () => {
    const listed = gh(['run', 'list', '--workflow', 'owner-pass.yml', '--json', 'databaseId,displayTitle,status,conclusion,url', '--limit', '100']);
    if (!listed.ok) notRun(`gh run list failed: ${firstLine(listed.err)} (is gh logged in? \`gh auth login\`)`);
    return JSON.parse(listed.out || '[]').find(r => r.displayTitle === title) ?? null;
  };
  let found = find();
  if (!found) {
    process.stdout.write(`    asking CI (owner-pass.yml) for the Windows and macOS compilers of ${sha.slice(0, 12)}; about 20 minutes\n`);
    const started = gh(['workflow', 'run', 'owner-pass.yml', '-f', `commit=${sha}`]);
    if (!started.ok) notRun(`could not start owner-pass.yml (${firstLine(started.err)}); someone with write access can: gh workflow run owner-pass.yml -R ${repoSlug()} -f commit=${sha}`);
    for (let i = 0; i < 24 && !found; i++) {
      sleep(5000);
      found = find();
    }
    if (!found) notRun('owner-pass.yml was started but its run did not appear');
  }
  for (let waited = 0; found.status !== 'completed'; waited += 30_000) {
    if (waited > 7_200_000) notRun(`owner-pass.yml run ${found.url} has not finished after 2 hours`);
    sleep(30_000);
    const view = gh(['run', 'view', String(found.databaseId), '--json', 'status,conclusion,url']);
    if (view.ok) found = { ...found, ...JSON.parse(view.out) };
  }
  if (found.conclusion !== 'success') notRun(`owner-pass.yml run ${found.url} for ${sha.slice(0, 12)} ended ${found.conclusion}; retry it with: gh run rerun ${found.databaseId} -R ${repoSlug()}`);
  passRuns.set(sha, found.databaseId);
  return found.databaseId;
}
function download(sha, name, dir) {
  if (existsSync(dir) && readdirSync(dir).length) return dir;
  const id = passRun(sha);
  rmSync(dir, { recursive: true, force: true });
  const got = gh(['run', 'download', String(id), '-n', name, '-D', dir], 1_800_000);
  if (!got.ok) notRun(`gh run download ${id} -n ${name} failed: ${firstLine(got.err)}`);
  return dir;
}
function artifact(ctx, sha, name) {
  const key = `${sha}/${name}`;
  if (artifactCache.has(key)) return artifactCache.get(key);
  let dir;
  if (ctx.options.artifacts) {
    dir = [join(ctx.options.artifacts, sha, name), join(ctx.options.artifacts, name)].find(d => existsSync(d));
    if (!dir) notRun(`no ${name} artifact for ${sha.slice(0, 12)} under ${ctx.options.artifacts}`);
  } else {
    dir = download(sha, name, join(homedir(), '.cache', 'grail', 'ci-artifacts', sha, name));
  }
  artifactCache.set(key, dir);
  return dir;
}

// GRAIL_HOME (that commit's sources) and the compiler that runs here.
const toolchains = new Map();
async function toolchain(ctx, sha) {
  if (toolchains.has(sha)) return toolchains.get(sha);
  const log = join(ctx.logs, `toolchain-${sha.slice(0, 12)}.log`);
  const tool = join(kit, 'tools', 'toolchain.mjs');
  let result;
  if (ctx.target.startsWith('linux-')) {
    const out = join(ctx.logs, `toolchain-${sha.slice(0, 12)}.env`);
    const r = await run(log, 'sh', ['-c', `"${process.execPath}" "${tool}" --commit ${sha} > "${out}"`], { timeout: 7_200_000, label: `toolchain ${sha.slice(0, 12)}` });
    if (r.status !== 0) throw new Error(`tools/toolchain.mjs failed for ${sha.slice(0, 12)}:\n${tail(log, 8)}`);
    const v = values(readFileSync(out, 'utf8'));
    result = { home: v.GRAIL_HOME, bin: v.GRAIL_BIN, how: 'built from the Linux seed (tools/toolchain.mjs)' };
  } else {
    const r = quick(process.execPath, [tool, '--source', sha], { timeout: 1_800_000 });
    writeFileSync(log, r.out + r.err);
    if (!r.ok) throw new Error(`tools/toolchain.mjs --source failed:\n${r.err.trim().split('\n').slice(-6).join('\n')}`);
    const home = values(r.out).GRAIL_HOME;
    const dir = artifact(ctx, sha, 'native-compilers');
    const bin = join(home, '.work', 'native', 'owner-pass', exe('grail'));
    mkdirSync(dirname(bin), { recursive: true });
    if (ctx.target.startsWith('macos-')) {
      const object = join(dir, `grail-${ctx.target}.o`);
      if (!existsSync(object)) notRun(`the native-compilers artifact has no grail-${ctx.target}.o`);
      const linked = quick('clang', [object, '-o', bin], { timeout: 600_000 });
      if (!linked.ok) throw new Error(`linking the Mach-O compiler failed: ${firstLine(linked.err)}`);
      result = { home, bin, how: `CI-built ${basename(object)} (sha256 ${sha256(object).slice(0, 16)}), linked here` };
    } else {
      const image = join(dir, `grail-${ctx.target.split('-')[1]}.exe`);
      if (!existsSync(image)) notRun(`the native-compilers artifact has no ${basename(image)}`);
      copyFileSync(image, bin);
      result = { home, bin, how: `CI-built ${basename(image)} (sha256 ${sha256(image).slice(0, 16)})` };
    }
  }
  const version = quick(result.bin, ['version'], { env: { ...process.env, GRAIL_HOME: result.home } });
  if (!version.ok) throw new Error(`the compiler does not run: ${firstLine(version.err || version.out)}`);
  result.version = firstLine(version.out);
  result.sha256 = sha256(result.bin);
  toolchains.set(sha, result);
  return result;
}

function compilerEnv(ctx, tc) {
  const env = { ...process.env, GRAIL_HOME: tc.home };
  for (const name of ['GRAIL_COMPILER', 'GRAIL_BIN', 'GRAIL_CACHE_DIR']) delete env[name];
  env.PATH = `${dirname(tc.bin)}${windows ? ';' : ':'}${env.PATH ?? env.Path ?? ''}`;
  if (ctx.target.startsWith('macos-')) {
    const sdk = quick('xcrun', ['--sdk', 'macosx', '--show-sdk-path']);
    if (sdk.ok) env.GRAIL_SDK = sdk.out.trim();
    env.GRAIL_LINKER ??= 'ld';
    // Homebrew's libraries (SDL3 for Mothership) for a link that names them with -l.
    env.LIBRARY_PATH = ['/opt/homebrew/lib', '/usr/local/lib', env.LIBRARY_PATH].filter(Boolean).join(':');
  }
  return env;
}

// ---- the checks ------------------------------------------------------------------------------
async function checkToolchain(ctx) {
  const tc = await toolchain(ctx, ctx.commit);
  return { summary: `${ctx.commit.slice(0, 12)}: ${tc.version}`, details: { home: tc.home, compiler: tc.bin, compiler_sha256: tc.sha256, source: tc.how, version: tc.version } };
}

async function checkCorpus(ctx) {
  const tc = await toolchain(ctx, ctx.commit);
  const corpusTarget = ctx.target.startsWith('linux-') ? ctx.target.slice('linux-'.length) : ctx.target;
  const env = { ...compilerEnv(ctx, tc), GRAIL_COMMAND_TIMEOUT: '600' };
  if (!ctx.target.startsWith('linux-')) env.GRAIL_TEST_COMPILER = tc.bin;
  if (windows && !which('lld-link')) notRun('the Windows corpus links with LLVM: install LLVM (winget install LLVM.LLVM) and put its bin on PATH');
  const log = join(ctx.logs, 'corpus.log');
  const r = await run(log, process.execPath, [join(tc.home, 'tools', 'test-native.mjs'), corpusTarget, '--jobs', String(ctx.options.jobs)],
    { cwd: tc.home, env, timeout: 6 * 3_600_000, label: 'corpus' });
  const text = existsSync(log) ? readFileSync(log, 'utf8') : '';
  const summary = [...text.matchAll(/^\S+: passed (\d+) failed (\d+) skipped (\d+)/gm)].pop();
  const failures = [...new Set([...text.matchAll(/^FAIL (\S+)/gm)].map(m => m[1]))];
  if (!summary) throw new Error(`no corpus summary (exit ${r.status ?? r.error}):\n${tail(log, 8)}`);
  const [passed, failed, skipped] = summary.slice(1).map(Number);
  const details = { target: corpusTarget, passed, failed, skipped, failures: failures.slice(0, 50), exit: r.status };
  if (failed || r.status !== 0) return { fail: `${failed} failed of ${passed + failed}`, summary: `${passed} passed, ${failed} failed`, details };
  return { summary: `${passed} passed, ${failed} failed, ${skipped} skipped`, details };
}

// The B11 oracle (graphics/docs/shader-flow.md), here a second time in a second language.
function oracle(view6) {
  const f = new DataView(new ArrayBuffer(4));
  f.setFloat32(0, view6, true);
  const bits = f.getUint32(0, true);
  return Array.from({ length: 64 }, (_, i) => {
    let x = (bits ^ 12345 ^ Math.imul(i, 0x9e3779b9)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d) >>> 0;
    return (x ^ (x >>> 15)) >>> 0;
  });
}
const RUNS = { reference: 1.0, repeat: 1.0, view9: 1.0, view6: -2.0 };
function verifyReadbacks(dir, backend) {
  const found = {};
  for (const [run, view6] of Object.entries(RUNS)) {
    const path = join(dir, `frame-abi-${backend}-${run}.bin`);
    if (!existsSync(path)) return { ok: false, why: `no readback for run ${run}` };
    const bytes = readFileSync(path);
    const words = Array.from({ length: 64 }, (_, i) => bytes.readUInt32LE(i * 4));
    const want = oracle(view6);
    const wrong = words.filter((w, i) => w !== want[i]).length;
    if (wrong) return { ok: false, why: `run ${run}: ${wrong} of 64 words differ from the oracle` };
    found[run] = { sha256: createHash('sha256').update(bytes).digest('hex'), word0: `0x${words[0].toString(16).padStart(8, '0')}` };
  }
  return { ok: true, runs: found };
}

// The probe build of core/frame_setup: the value expression folds in asuint(g_frame.view[1][2]).
function dxcPath(ctx) {
  const candidates = [process.env.DXC, join(homedir(), '.cache', 'grail', 'tools', `dxc-${DXC.version}`, 'bin', 'dxc')];
  const abundance = join(homedir(), '.cache', 'abundance', 'engine-tools', `dxc-${DXC.version}`, 'bin', 'dxc');
  candidates.push(abundance);
  for (const c of candidates) if (c && existsSync(c)) return c;
  if (!ctx.target.startsWith('linux-x86_64')) notRun('the probe shaders need DXC for Linux x86-64');
  const dest = join(homedir(), '.cache', 'grail', 'tools', `dxc-${DXC.version}`);
  const archive = `${dest}.tar.gz`;
  mkdirSync(dirname(dest), { recursive: true });
  const got = quick('curl', ['-fsSL', '-o', archive, DXC.url], { timeout: 600_000 });
  if (!got.ok) notRun(`downloading DXC ${DXC.version} failed: ${firstLine(got.err)}`);
  if (sha256(archive) !== DXC.sha256) notRun(`DXC ${DXC.version} download has the wrong sha256`);
  mkdirSync(dest, { recursive: true });
  if (!quick('tar', ['-xzf', archive, '-C', dest]).ok) notRun('unpacking DXC failed');
  rmSync(archive, { force: true });
  return join(dest, 'bin', 'dxc');
}
function buildProbe(ctx, out, { metal = false } = {}) {
  const scratch = join(ctx.work, 'probe-src');
  rmSync(scratch, { recursive: true, force: true });
  mkdirSync(join(scratch, 'tools'), { recursive: true });
  copyFileSync(join(kit, 'graphics', 'tools', 'shader.mjs'), join(scratch, 'tools', 'shader.mjs'));
  cpSync(join(kit, 'graphics', 'shaders'), join(scratch, 'shaders'), { recursive: true });
  const shader = join(scratch, 'shaders', 'core', 'frame_setup.cs.hlsl');
  const text = readFileSync(shader, 'utf8');
  const probe = text.replace('uint value = g_push.seed ^', 'uint value = asuint(g_frame.view[1][2]) ^ g_push.seed ^');
  if (probe === text) throw new Error('core/frame_setup.cs.hlsl no longer has the value expression the probe edits');
  writeFileSync(shader, probe);
  const built = quick(process.execPath, [join(scratch, 'tools', 'shader.mjs'), '--all', ...(metal ? ['--metal'] : [])],
    { cwd: scratch, env: { ...process.env, DXC: dxcPath(ctx), GRAIL_SHADER_OUT: out }, timeout: 600_000 });
  writeFileSync(join(ctx.logs, 'probe-shaders.log'), built.out + built.err);
  if (!built.ok) throw new Error(`building the probe shaders failed:\n${(built.out + built.err).trim().split('\n').slice(-6).join('\n')}`);
  return out;
}
function gpuLock(argv) {
  // Linux hosts share the GPU with other GPU tests through this lock (graphics/Makefile).
  const lock = `/run/user/${process.getuid?.() ?? 0}/ab-engine-gpu.lock`;
  return platform() === 'linux' && which('flock') && existsSync(dirname(lock)) ? ['flock', ['-w', '900', lock, ...argv]] : [argv[0], argv.slice(1)];
}
function vulkanEnv() {
  // The validation layer: the Vulkan SDK Abundance pins when present, else whatever the system has.
  const sdk = join(homedir(), '.cache', 'abundance', 'engine-tools', 'vulkan_sdk-1.4.363.0', '1.4.363.0', 'x86_64');
  if (!existsSync(join(sdk, 'share', 'vulkan', 'explicit_layer.d'))) return process.env;
  return { ...process.env, VK_LAYER_PATH: join(sdk, 'share', 'vulkan', 'explicit_layer.d'), LD_LIBRARY_PATH: `${join(sdk, 'lib')}:${process.env.LD_LIBRARY_PATH ?? ''}` };
}
async function gate(ctx, harness, backend, shaders, env = process.env) {
  const readbacks = join(ctx.work, `readback-${backend}`);
  rmSync(readbacks, { recursive: true, force: true });
  mkdirSync(readbacks, { recursive: true });
  const log = join(ctx.logs, `gpu-${backend}.log`);
  const [cmd, args] = gpuLock([harness, backend, shaders, readbacks]);
  const r = await run(log, cmd, args, { env, timeout: 900_000 });
  const text = existsSync(log) ? readFileSync(log, 'utf8') : '';
  const verdict = [...text.matchAll(/^frame-abi: (pass.*|FAIL.*|not run.*)$/gm)].pop()?.[1] ?? `no verdict (exit ${r.status ?? r.error})`;
  const device = /^frame-abi: device (.*)$/m.exec(text)?.[1] ?? null;
  const result = { backend, device, verdict, exit: r.status, harness_sha256: sha256(harness) };
  if (r.status === 77) return { ...result, status: 'not run' };
  if (r.status !== 0) return { ...result, status: 'fail' };
  const check = verifyReadbacks(readbacks, backend);
  if (!check.ok) return { ...result, status: 'fail', verdict: `the harness passed but ${check.why}` };
  return { ...result, status: 'pass', runs: check.runs };
}

async function checkGpu(ctx) {
  const legs = [];
  let shaderDigest = null;
  if (ctx.target.startsWith('linux-')) {
    const shaders = buildProbe(ctx, join(ctx.work, 'probe'));
    shaderDigest = sha256(join(shaders, 'core', 'frame_setup.cs.spv'));
    const log = join(ctx.logs, 'gpu-harness.log');
    if (!which('make') || !which('cc')) notRun('building the GPU harness needs make and a C compiler');
    const made = await run(log, 'make', ['-s', '-C', join(kit, 'graphics'), '../.work/graphics/test_frame_abi'], { timeout: 600_000 });
    if (made.status !== 0) throw new Error(`building graphics/tests/test_frame_abi.c failed:\n${tail(log, 8)}`);
    legs.push(await gate(ctx, join(kit, '.work', 'graphics', 'test_frame_abi'), 'vulkan', shaders, vulkanEnv()));
  } else {
    // Windows runs D3D12; macOS runs Vulkan through MoltenVK, since graphics/ has no Metal backend
    // (deferred past 1.0). Both take the harness and the probe shaders from the CI kit.
    const dir = artifact(ctx, ctx.commit, 'owner-pass-kit');
    const harness = join(dir, windows ? 'test_frame_abi.exe' : `test_frame_abi-${ctx.target}`);
    const shaders = join(dir, 'probe');
    if (!existsSync(harness) || !existsSync(shaders)) notRun(`the owner-pass-kit artifact has no ${basename(harness)} or probe shaders`);
    if (!windows) {
      // Artifacts lose the executable bit; an ad hoc signature keeps a re-signed copy runnable.
      quick('chmod', ['755', harness]);
      quick('xattr', ['-d', 'com.apple.quarantine', harness]);
      quick('codesign', ['--force', '--sign', '-', harness]);
    }
    shaderDigest = sha256(join(shaders, 'core', windows ? 'frame_setup.cs.dxil' : 'frame_setup.cs.spv'));
    const leg = await gate(ctx, harness, windows ? 'd3d12' : 'vulkan', shaders);
    if (!windows && leg.status === 'not run') leg.verdict += ' (Vulkan on macOS needs MoltenVK and the loader: brew install molten-vk vulkan-loader)';
    legs.push(leg);
  }
  const ran = legs.filter(l => l.status !== 'not run');
  const details = { shader_sha256: shaderDigest, legs };
  const line = legs.map(l => `${l.backend}: ${l.status}${l.device ? ` on ${l.device.split(',')[0]}` : ''}`).join('; ');
  if (ran.some(l => l.status === 'fail')) return { fail: line, summary: line, details };
  if (!ran.length) notRun(legs.map(l => `${l.backend}: ${l.verdict}`).join('; '));
  return { summary: line, details };
}

function sibling(ctx, option, name, marker) {
  const dir = ctx.options[option] ? resolve(ctx.options[option]) : resolve(kit, '..', name);
  if (!existsSync(join(dir, marker))) notRun(`no ${name} checkout at ${dir} (pass --${option} DIR)`);
  return dir;
}
function appCommit(dir) {
  const r = quick('git', ['-C', dir, 'rev-parse', 'HEAD']);
  const dirty = quick('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=no']).out.trim() !== '';
  return { commit: r.ok ? r.out.trim() : null, dirty };
}
function readPin(dir) {
  const path = join(dir, '.grail-toolchain');
  const text = existsSync(path) ? readFileSync(path, 'utf8') : '';
  if (!/^[0-9a-f]{40}\n?$/.test(text)) throw new Error(`${path} does not hold a Grail commit`);
  return text.slice(0, 40);
}

async function checkAbundance(ctx) {
  if (!ctx.target.startsWith('linux-')) notRun('Abundance\'s Grail build is Linux-only so far (tools/build-ab-engine.mjs links with ld.lld against Linux libraries)');
  const dir = sibling(ctx, 'abundance', 'abundance', 'tools/build-ab-engine.mjs');
  const app = appCommit(dir);
  const pin = readPin(dir);
  await toolchain(ctx, pin); // built here, so the app's own resolver finds it in the shared cache
  const log = join(ctx.logs, 'abundance.log');
  const binary = join(ctx.work, 'ab-engine-grail');
  const built = await run(log, process.execPath, [join(dir, 'tools', 'build-ab-engine.mjs'), '--out', binary], { cwd: dir, timeout: 4 * 3_600_000, label: 'abundance build' });
  if (built.status !== 0) return { fail: 'the engine does not build', summary: 'build failed', details: { ...app, pin, build_log_tail: tail(log, 20) } };
  // The engine reads abundance/... relative to its working directory, as the justfile runs it.
  const cwd = join(ctx.work, 'abundance-run');
  mkdirSync(cwd, { recursive: true });
  if (!existsSync(join(cwd, 'abundance'))) symlinkSync(dir, join(cwd, 'abundance'));
  // And its build-time lighting tables from .work/ab-engine-grail/, derived data in no commit.
  mkdirSync(join(cwd, '.work', 'ab-engine-grail'), { recursive: true });
  const tables = await run(log, process.execPath, [join(dir, 'tools', 'grl-tool.mjs'), 'lighting_tables_gen', join(cwd, '.work', 'ab-engine-grail')], { cwd: dir, timeout: 1_800_000 });
  if (tables.status !== 0) return { fail: 'the lighting tables (tools/lighting_tables_gen.grl) do not build', summary: 'tables failed', details: { ...app, pin, log_tail: tail(log, 20) } };
  const capture = join(ctx.work, 'abundance.png');
  const env = { ...vulkanEnv(), SDL_AUDIODRIVER: 'dummy', AB_MUTE: '1' };
  const validation = env.VK_LAYER_PATH ? ['--validation'] : [];
  const args = ['--headless', '--smoke', '--no-menu', '--skip-drop', '--no-settings', '--seed', '42', '--frames', String(ctx.options.frames), '--capture', capture, ...validation];
  const runLog = join(ctx.logs, 'abundance-run.log');
  const [cmd, argv] = gpuLock([binary, ...args]);
  const smoke = await run(runLog, cmd, argv, { cwd, env, timeout: 1_800_000, label: 'abundance smoke' });
  const text = existsSync(runLog) ? readFileSync(runLog, 'utf8') : '';
  const count = re => (text.match(re) ?? []).length;
  const details = {
    ...app, pin, frames: ctx.options.frames, validation: validation.length > 0, exit: smoke.status, signal: smoke.signal ?? null, run_s: seconds(smoke.ms),
    capture_bytes: existsSync(capture) ? statSync(capture).size : 0,
    validation_errors: count(/^Validation Error:/gm), errors: count(/^(error|panic|fatal)\b|assertion failed/gim),
    vuids: [...new Set([...text.matchAll(/^Validation Error: \[ (\S+) \]/gm)].map(m => m[1]))], log_tail: tail(runLog, 15),
  };
  if (smoke.status !== 0) return { fail: `the engine exited ${smoke.status ?? smoke.signal}`, summary: `exit ${smoke.status ?? smoke.signal}`, details };
  if (!details.capture_bytes) return { fail: 'no capture was written', summary: 'no capture', details };
  if (details.validation_errors || details.errors) {
    const what = details.validation_errors ? `${details.validation_errors} validation error(s): ${details.vuids.join(', ')}` : `${details.errors} error line(s)`;
    return { fail: what, summary: `rendered ${ctx.options.frames} frames with errors`, details };
  }
  return { summary: `${ctx.options.frames} frames in ${clock(smoke.ms)}, capture ${Math.round(details.capture_bytes / 1024)} KiB${validation.length ? ', validation clean' : ''}`, details };
}

async function checkMothership(ctx) {
  const dir = sibling(ctx, 'mothership', 'mothership', 'grail.toml');
  const app = appCommit(dir);
  const pin = readPin(dir);
  const tc = await toolchain(ctx, pin);
  const env = compilerEnv(ctx, tc);
  const log = join(ctx.logs, 'mothership.log');
  const built = await run(log, tc.bin, ['build', '--release', '--lto=off'], { cwd: dir, env, timeout: 2 * 3_600_000, label: 'mothership build' });
  if (built.status !== 0) return { fail: 'Mothership does not build here', summary: 'build failed', details: { ...app, pin, build_log_tail: tail(log, 20) } };
  const binary = join(dir, 'target', exe('mothership'));
  const sources = quick(...(windows ? ['findstr', ['/s', '/m', 'audio-check', join(dir, 'src', 'app_native', '*.grl')]] : ['grep', ['-rl', 'audio-check', join(dir, 'src')]]));
  if (!sources.out.trim()) notRun(`this Mothership (${(app.commit ?? '').slice(0, 12)}) builds but has no --audio-check mode to play a song and measure the device`);
  const song = ctx.options.song ? resolve(ctx.options.song) : join(dir, 'examples', 'Orbit.daw');
  const runLog = join(ctx.logs, 'mothership-run.log');
  const played = await run(runLog, binary, ['--audio-check', song, '--seconds', String(ctx.options.seconds)], { cwd: dir, env, timeout: 600_000 });
  const text = existsSync(runLog) ? readFileSync(runLog, 'utf8') : '';
  let measured = null;
  for (const line of text.split(/\r?\n/).reverse()) {
    if (!line.trim().startsWith('{')) continue;
    try { measured = JSON.parse(line); break; } catch { /* not the report line */ }
  }
  const details = { ...app, pin, song: basename(song), exit: played.status, audio: measured, log_tail: tail(runLog, 10) };
  if (played.status !== 0 || !measured || measured.error) return { fail: measured?.error ?? `exit ${played.status ?? played.error}`, summary: 'audio check failed', details };
  const xruns = measured.starved;
  const latency = measured.latency_ms?.mean ?? measured.latency_ms;
  const silent = typeof measured.peak === 'number' && measured.peak <= 0;
  const line = `${measured.device ?? 'device'}: latency ${typeof latency === 'number' ? latency.toFixed(1) : '?'} ms, ${xruns ?? '?'} xrun(s), peak ${measured.peak ?? '?'}${silent ? ' (SILENT)' : ''}`;
  if (silent || xruns > 0) return { fail: line, summary: line, details };
  return { summary: line, details };
}

// ---- CI: the files a Windows or macOS pass cannot build itself --------------------------------
function kitArtifact(out) {
  const ctx = { target: target(), work: join(out, '.work'), logs: join(out, '.work'), options: {} };
  mkdirSync(ctx.work, { recursive: true });
  buildProbe(ctx, join(out, 'probe'), { metal: true });
  const made = quick('make', ['-s', '-C', join(kit, 'graphics'), '../.work/graphics/windows-x86_64/test_frame_abi.exe'], { timeout: 1_800_000 });
  if (!made.ok) throw new Error(`building test_frame_abi.exe failed (needs zig):\n${made.out}${made.err}`);
  copyFileSync(join(kit, '.work', 'graphics', 'windows-x86_64', 'test_frame_abi.exe'), join(out, 'test_frame_abi.exe'));
  for (const cpu of ['aarch64', 'x86_64']) {
    const mac = quick('make', ['-s', '-C', join(kit, 'graphics'), `../.work/graphics/macos-${cpu}/test_frame_abi`], { timeout: 1_800_000 });
    if (!mac.ok) throw new Error(`building the macOS ${cpu} harness failed (needs zig and the Vulkan headers):\n${mac.out}${mac.err}`);
    copyFileSync(join(kit, '.work', 'graphics', `macos-${cpu}`, 'test_frame_abi'), join(out, `test_frame_abi-macos-${cpu}`));
  }
  rmSync(ctx.work, { recursive: true, force: true });
  const files = {};
  const walk = d => readdirSync(d, { withFileTypes: true }).forEach(e => (e.isDirectory() ? walk(join(d, e.name)) : (files[join(d, e.name).slice(out.length + 1).replaceAll('\\', '/')] = sha256(join(d, e.name)))));
  walk(out);
  const commit = quick('git', ['-C', kit, 'rev-parse', 'HEAD']).out.trim();
  writeFileSync(join(out, 'manifest.json'), `${JSON.stringify({ commit, dxc: DXC.version, files }, null, 2)}\n`);
  console.log(`owner-pass kit for ${commit.slice(0, 12)} in ${out}: ${Object.keys(files).length} files`);
}

// ---- the pass --------------------------------------------------------------------------------
function parseOptions(argv) {
  const options = { commit: 'HEAD', jobs: Math.max(1, cpus().length), frames: 120, seconds: 10, only: null, skip: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      if (i + 1 >= argv.length) throw new Error(`${arg} needs a value`);
      return argv[++i];
    };
    if (arg === '--commit') options.commit = value();
    else if (arg === '--abundance') options.abundance = value();
    else if (arg === '--mothership') options.mothership = value();
    else if (arg === '--artifacts') options.artifacts = resolve(value());
    else if (arg === '--song') options.song = value();
    else if (arg === '--jobs') options.jobs = Number(value());
    else if (arg === '--frames') options.frames = Number(value());
    else if (arg === '--seconds') options.seconds = Number(value());
    else if (arg === '--only') options.only = value().split(',');
    else if (arg === '--skip') options.skip = value().split(',');
    else if (arg === '-h' || arg === '--help') {
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 14).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
      process.exit(0);
    } else throw new Error(`unknown option ${arg} (see --help)`);
  }
  for (const name of [...(options.only ?? []), ...options.skip]) if (!CHECKS.includes(name)) throw new Error(`unknown check ${name}: ${CHECKS.join(', ')}`);
  return options;
}

async function pass(argv) {
  const options = parseOptions(argv);
  const started = new Date();
  const stamp = started.toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
  const work = join(kit, '.work', 'owner-pass', stamp);
  const ctx = { options, target: target(), work, logs: join(work, 'logs') };
  mkdirSync(ctx.logs, { recursive: true });
  ctx.commit = commitOf(options.commit);
  const kitCommit = quick('git', ['-C', kit, 'rev-parse', 'HEAD']).out.trim();
  console.log(`Grail owner pass: ${ctx.target}, Grail ${ctx.commit.slice(0, 12)} (kit ${kitCommit.slice(0, 12)})`);
  const host = hardware();
  const checks = [];
  const table = { toolchain: checkToolchain, corpus: checkCorpus, gpu: checkGpu, abundance: checkAbundance, mothership: checkMothership };
  for (const name of CHECKS) {
    if ((options.only && !options.only.includes(name)) || options.skip.includes(name)) continue;
    const t0 = Date.now();
    let entry;
    try {
      const result = await table[name](ctx);
      entry = { name, status: result.fail ? 'fail' : 'pass', summary: result.summary, ...(result.fail ? { reason: result.fail } : {}), details: result.details };
    } catch (error) {
      entry = error instanceof NotRun
        ? { name, status: 'not run', reason: error.message }
        : { name, status: 'fail', reason: String(error.message ?? error) };
    }
    entry.duration_s = seconds(Date.now() - t0);
    checks.push(entry);
    const text = entry.status === 'pass' ? entry.summary : `${entry.summary ? `${entry.summary}: ` : ''}${firstLine(entry.reason)}`;
    console.log(`  ${name.padEnd(11)} ${entry.status.padEnd(8)} ${clock(Date.now() - t0).padStart(7)}  ${text}`);
  }
  const report = {
    schema: 1, target: ctx.target, started: started.toISOString(), finished: new Date().toISOString(),
    duration_s: seconds(Date.now() - started.getTime()),
    grail: { commit: ctx.commit, kit_commit: kitCommit },
    host, checks,
    summary: Object.fromEntries(['pass', 'fail', 'not run'].map(s => [s, checks.filter(c => c.status === s).length])),
  };
  const dir = join(kit, 'docs', 'hardware-pass');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${started.toISOString().slice(0, 10)}-${ctx.target}.json`);
  // Paths under the home directory are recorded as ~/...: the report is committed.
  const home = homedir();
  writeFileSync(file, `${JSON.stringify(report, (key, value) => (typeof value === 'string' && value.startsWith(home) ? `~${value.slice(home.length)}` : value), 2)}\n`);
  const rel = file.slice(kit.length + 1).replaceAll('\\', '/');
  console.log(`Report: ${rel} (logs in ${work.slice(kit.length + 1)})`);
  console.log(`Commit it: git add ${rel} && git commit -m "Hardware pass: ${ctx.target}" && git push`);
  return report.summary.fail ? 1 : 0;
}

const argv = process.argv.slice(2);
try {
  if (argv[0] === 'kit') {
    if (!argv[1]) throw new Error('usage: bun tools/owner-pass.mjs kit OUT');
    kitArtifact(resolve(argv[1]));
  } else if (argv[0] === 'fetch') {
    // For a machine without gh: fetch here, copy DIR over, and pass it there as --artifacts DIR.
    if (argv.length < 3) throw new Error('usage: bun tools/owner-pass.mjs fetch REV... DIR');
    const out = resolve(argv[argv.length - 1]);
    for (const rev of argv.slice(1, -1)) {
      const sha = commitOf(rev);
      for (const name of ['native-compilers', 'owner-pass-kit']) download(sha, name, join(out, sha, name));
      console.log(`${sha.slice(0, 12)}: ${join(out, sha)}`);
    }
  } else {
    process.exitCode = await pass(argv);
  }
} catch (error) {
  console.error(`owner-pass: ${error.message ?? error}`);
  process.exitCode = 2;
}
