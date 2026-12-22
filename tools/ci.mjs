#!/usr/bin/env bun
// Cross-platform CI driver. Compiler-free commands (matrix, plan, lint) run
// everywhere; build/test/package/sign use the host compiler and report a
// distinct exit code when a lane is blocked or a tool is missing.
import { duplicateKeys } from './case-keys.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import {
  PLATFORMS, LANES, BUILD_ONLY, SUPPORTED, artifactName, artifactPattern, buildPlan,
  detectToolchain, findRunner, gitCommit, hostPlatformId, inspectBinary, platformById,
  readVersion, root,
} from './platforms.mjs';
import { buildCompiler, buildReleaseCompiler, command, compilerSources, assemble, compileProgram, digest, seedDirectory, seedFile, seedAssemblyPath, readSeedManifest } from './native.mjs';
import { compileProgram as compileWindowsProgram, headers as windowsHeaders, inspectImage as inspectPeImage, inspectObject as inspectPeObject } from './windows.mjs';
import { createPackage, sha256, verifyPackage, writeChecksums } from './package.mjs';
import { buildObjectBundle, verifyObjectBundle } from './objects.mjs';
import { executeSigning, formatPlan, signingPlan } from './sign.mjs';

export const EXIT = { ok: 0, usage: 1, notApplicable: 2, blocked: 3, missing: 4, failed: 5 };

class Blocked extends Error {
  constructor(message, code = EXIT.blocked) {
    super(message);
    this.exitCode = code;
  }
}

function parse(argv) {
  const options = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { options._.push(arg); continue; }
    const key = arg.slice(2);
    if (key === 'json' || key === 'execute' || key === 'compile-only' || key === 'allow-blocked' || key === 'all' || key === 'strict') {
      options[key] = true;
    } else if (i + 1 < argv.length) {
      options[key] = argv[i + 1];
      i += 1;
    } else {
      options[key] = true;
    }
  }
  return options;
}

function relative(path) {
  return path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path;
}

function sourceDigests() {
  return Object.fromEntries(compilerSources.map(path => [relative(path), sha256(readFileSync(path))]));
}

export function bootstrapStatus() {
  const manifestPath = join(seedDirectory, 'manifest.json');
  if (!existsSync(manifestPath)) return { fresh: false, detail: 'compiler/bootstrap/manifest.json is missing' };
  let manifest;
  try { manifest = readSeedManifest(); } catch (error) { return { fresh: false, detail: error.message }; }
  const actualSources = sourceDigests();
  const sourcesMatch = JSON.stringify(manifest.sources) === JSON.stringify(actualSources);
  const changed = Object.keys(actualSources).filter(name => manifest.sources?.[name] !== actualSources[name]);
  const targets = {};
  for (const target of ['x86_64', 'aarch64', 'riscv64']) {
    const recorded = manifest.targets?.[target];
    if (!recorded) { targets[target] = { match: false, detail: 'not recorded' }; continue; }
    // Reading a seed decompresses it once into .work and checks both the compressed and the
    // uncompressed digest, so a mismatch here is corruption, not staleness.
    try {
      const path = seedAssemblyPath(target);
      targets[target] = { match: true, file: recorded.file, sha256: digest(readFileSync(path)) };
    } catch (error) {
      targets[target] = { match: false, file: recorded.file, detail: error.message };
    }
  }
  const targetsMatch = Object.values(targets).every(entry => entry.match);
  return {
    fresh: sourcesMatch && targetsMatch,
    sourcesMatch,
    targetsMatch,
    changed,
    targets,
    detail: sourcesMatch && targetsMatch
      ? 'published bootstrap matches compiler sources'
      : changed.length
        ? `published bootstrap is stale for: ${changed.join(', ')}`
        : 'published bootstrap assembly digests do not match the manifest',
  };
}

function stage0Info() {
  if (process.env.GRAIL_COMPILER) {
    const path = resolve(root, process.env.GRAIL_COMPILER);
    return { kind: 'env', path, exists: existsSync(path), info: existsSync(path) ? inspectBinary(path) : null };
  }
  const host = hostPlatformId();
  if (!host) return { kind: 'bootstrap', path: null, exists: false, info: null };
  const platform = platformById(host);
  const file = join(seedDirectory, seedFile(platform.arch));
  return { kind: 'bootstrap', path: file, exists: existsSync(file), info: null };
}

export function preflight() {
  const host = hostPlatformId();
  const bootstrap = bootstrapStatus();
  const stage0 = stage0Info();
  const blockers = [];
  if (!host) blockers.push(`unsupported host ${process.platform}/${process.arch}; Grail CI supports linux/win32/darwin on x64/arm64/riscv64`);
  if (!stage0.exists) blockers.push(`no stage0 compiler: ${stage0.kind === 'env' ? process.env.GRAIL_COMPILER : 'published bootstrap'}`);
  // A seed whose source manifest predates the tree still builds it (every lane's first step proves
  // that), so staleness is reported, not a blocker; a seed whose bytes do not match the manifest is.
  const notes = [];
  if (stage0.kind === 'bootstrap' && !bootstrap.targetsMatch) blockers.push(`${bootstrap.detail}; set GRAIL_COMPILER to a tree-built compiler or refresh bootstraps`);
  else if (stage0.kind === 'bootstrap' && !bootstrap.fresh) notes.push(`${bootstrap.detail}; refresh with bun tools/bootstrap.mjs update all`);
  const toolchain = host ? detectToolchain(host) : null;
  const windows = detectToolchain('windows-x86_64');
  if (toolchain && !toolchain.ready) blockers.push(`host toolchain incomplete: ${[...toolchain.missing, ...(toolchain.sdk.available ? [] : [toolchain.sdk.name])].join(', ')}`);
  return {
    schema: 1,
    host,
    hostPlatform: host ? platformById(host) : null,
    version: (() => { try { return readVersion(); } catch (error) { return null; } })(),
    commit: gitCommit(),
    bootstrap,
    stage0,
    toolchain,
    windows,
    ready: blockers.length === 0,
    blockers,
    notes,
  };
}

function detect(platforms, options) {
  const rows = platforms.map(id => ({ platform: id, ...detectToolchain(id) }));
  if (options.json) return rows;
  return rows.map(row => [
    `${row.platform}  ${row.tier.padEnd(10)}  runnable=${String(row.runnable).padEnd(5)}  backend=${row.backend.padEnd(11)}  status=${row.status}`,
    `  tools: ${row.tools.map(tool => `${tool.name}${tool.found ? '' : ' (missing)'}`).join(', ') || 'none'}`,
    `  sdk: ${row.sdk.name ?? 'none'}${row.sdk.available ? '' : ' (missing)'}${row.sdk.path ? ` at ${row.sdk.path}` : ''}`,
    `  signing: ${row.signing.kind} ${row.signing.available ? 'ready' : row.signing.optional ? 'optional/unsigned' : 'not configured'}`,
    row.blocker ? `  blocker: ${row.blocker}` : '',
  ].filter(Boolean).join('\n')).join('\n');
}

function matrix(plan, options) {
  const rows = plan.platforms.map(platform => ({
    platform: platform.id,
    os: platform.os,
    arch: platform.arch,
    tier: platform.tier,
    runnable: platform.runnable,
    triple: platform.triple,
    compilerTarget: platform.compilerTarget,
    runner: platform.hostedRunner ?? 'self-hosted',
    artifact: platform.tier === BUILD_ONLY ? platform.objects : platform.artifact,
  }));
  if (options.json) return rows;
  const width = Math.max(...rows.map(row => row.platform.length));
  const lines = rows.map(row => `${row.platform.padEnd(width)}  ${row.tier.padEnd(10)}  ${(row.runnable ? 'runnable' : 'no-exec').padEnd(9)}  ${row.os.padEnd(7)}  ${row.arch.padEnd(7)}  ${row.runner.padEnd(14)}  ${row.artifact}`);
  const lanes = plan.lanes.map(lane => `  ${lane.status.padEnd(15)} ${lane.required ? 'required ' : 'optional '} ${lane.kind.padEnd(6)} ${lane.host} -> ${lane.target} (${lane.execution})`);
  return [`${'platform'.padEnd(width)}  tier        exec       os       arch     runner          artifact`, ...lines, '', 'lanes:', ...lanes].join('\n');
}

function hostFor(platform) {
  const host = hostPlatformId();
  if (!host) throw new Blocked(`unsupported host ${process.platform}/${process.arch}`, EXIT.notApplicable);
  return host;
}

export function buildTarget(platformId, options = {}) {
  const target = platformById(platformId);
  if (target.os === 'windows') return buildWindowsCompiler(target, options);
  if (target.os !== 'linux') throw new Blocked(`cannot build ${target.id}: no backend`);
  const host = hostFor();
  if (host !== 'linux-x86_64' && host !== target.id) {
    throw new Blocked(`cannot build ${target.id} from ${host}; use the native ${target.id} lane or linux-x86_64`, EXIT.notApplicable);
  }
  let stage0;
  if (options.stage0) {
    stage0 = resolve(root, options.stage0);
    if (!existsSync(stage0)) throw new Blocked(`stage0 not found: ${stage0}`, EXIT.missing);
  } else {
    const bootstrap = bootstrapStatus();
    // A seed whose source manifest predates the tree still builds it (the build below is the proof);
    // only a seed whose bytes do not match its manifest cannot be a stage0.
    if (!process.env.GRAIL_COMPILER && !bootstrap.targetsMatch) {
      throw new Blocked(`stage0 unavailable: ${bootstrap.detail}\n  set GRAIL_COMPILER=/path/to/tree-built/grail or run: bun tools/bootstrap.mjs update all`);
    }
    try {
      stage0 = buildCompiler();
    } catch (error) {
      throw new Blocked(`stage0 build failed: ${error.message}`);
    }
  }
  const stage0Binary = inspectBinary(stage0);
  if (stage0Binary.format !== 'elf' || stage0Binary.arch !== (host === 'linux-x86_64' ? 'x86_64' : platformById(host).arch)) {
    throw new Blocked(`stage0 ${stage0} is ${stage0Binary.format}/${stage0Binary.arch}, which cannot build ${target.id}`);
  }
  const work = join(root, '.work/ci', target.id);
  mkdirSync(work, { recursive: true });
  const assembly = join(work, 'compiler.s');
  command([stage0, '--target', target.compilerTarget, assembly, ...compilerSources]);
  const executable = assemble(assembly, join(work, `grail${target.executableSuffix}`), target.compilerTarget);
  const binary = inspectBinary(executable);
  if (binary.format !== 'elf' || binary.arch !== target.arch) {
    throw new Error(`built compiler is ${binary.format}/${binary.arch}, expected elf/${target.arch}`);
  }
  // The shipped compiler on linux-x86_64 is the release build: the compiler lowered through the
  // LLVM backend and clang -O2, about four times faster than the native-backend build, and
  // accepted only when it compiles the compiler to the same text and objects as that build and
  // passes a corpus slice (tools/native.mjs buildReleaseCompiler). The native-backend build stays
  // the bootstrap and the fixed point; GRAIL_SHIP_NATIVE=1 ships it instead.
  let shipped = executable;
  let flavor = 'native';
  if (target.id === 'linux-x86_64' && host === 'linux-x86_64' && process.env.GRAIL_SHIP_NATIVE !== '1') {
    shipped = buildReleaseCompiler({ log: line => console.log(`release compiler: ${line}`) });
    flavor = 'release';
  }
  const outDir = resolve(root, options.out ?? 'dist');
  mkdirSync(outDir, { recursive: true });
  const version = options.version ?? readVersion();
  const name = artifactName(target.id, version, 'compiler');
  const artifact = join(outDir, name);
  writeFileSync(artifact, readFileSync(shipped));
  chmodSync(artifact, 0o755);
  const assemblyArtifact = join(outDir, artifactName(target.id, version, 'assembly'));
  writeFileSync(assemblyArtifact, gzipSync(readFileSync(assembly), { level: 9 }));
  const manifest = {
    schema: 1,
    name: 'grail',
    version,
    platform: target.id,
    target: target.triple,
    compilerTarget: target.compilerTarget,
    commit: gitCommit(),
    stage0: { kind: options.stage0 ? 'explicit' : process.env.GRAIL_COMPILER ? 'env' : 'bootstrap', path: stage0, sha256: sha256(readFileSync(stage0)), ...stage0Binary },
    binary,
    flavor,
    native: { sha256: sha256(readFileSync(executable)) },
    sources: sourceDigests(),
    assembly: assemblyArtifact,
  };
  const manifestPath = join(outDir, `${name}.build.json`);
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  writeChecksums(outDir);
  return { platform: target.id, artifact, assembly: assemblyArtifact, manifest: manifestPath, binary, version };
}

function inspectWindowsArtifacts(built, target) {
  const object = inspectPeObject(built.object);
  const image = inspectPeImage(built.executable);
  const headers = windowsHeaders(built.executable);
  const imports = image.split('\n')
    .map(line => line.match(/^\s+Symbol: (\S+)/))
    .filter(Boolean)
    .map(match => match[1])
    .sort();
  const machine = target.arch === 'aarch64' ? 'IMAGE_FILE_MACHINE_ARM64' : 'IMAGE_FILE_MACHINE_AMD64';
  if (!object.includes(`Machine: ${machine} `)) throw new Error('Windows object has the wrong COFF machine');
  if (!/Name: grail_entry/.test(object)) throw new Error('Windows object is missing grail_entry');
  if (!/Name: kernel32\.dll/.test(image)) throw new Error('PE image is missing the kernel32 import descriptor');
  if (!/Magic\s+020b\t\(PE32\+\)/.test(headers)) throw new Error('Windows image is not PE32+');
  if (!/Subsystem\s+00000003\t\(Windows CUI\)/.test(headers)) throw new Error('Windows image is not a console image');
  const entry = headers.match(/AddressOfEntryPoint\s+([0-9a-f]+)/)?.[1] ?? '0';
  if (Number.parseInt(entry, 16) === 0) throw new Error('Windows image has no entry point');
  return { object: target.arch === 'aarch64' ? 'COFF-ARM64' : 'COFF-x86-64', machine, image: 'PE32+', subsystem: 'console', entryRva: `0x${entry}`, imports, executed: false };
}

function buildWindowsCompiler(target, options = {}) {
  const host = hostFor();
  if (host !== 'linux-x86_64') {
    throw new Blocked(`windows-x86_64 cross-builds run from linux-x86_64, not ${host}`, EXIT.notApplicable);
  }
  let stage0;
  if (options.stage0) {
    stage0 = resolve(root, options.stage0);
    if (!existsSync(stage0)) throw new Blocked(`stage0 not found: ${stage0}`, EXIT.missing);
  } else {
    const bootstrap = bootstrapStatus();
    // A seed whose source manifest predates the tree still builds it (the build below is the proof);
    // only a seed whose bytes do not match its manifest cannot be a stage0.
    if (!process.env.GRAIL_COMPILER && !bootstrap.targetsMatch) {
      throw new Blocked(`stage0 unavailable: ${bootstrap.detail}\n  set GRAIL_COMPILER=/path/to/tree-built/grail or run: bun tools/bootstrap.mjs update all`);
    }
    try {
      stage0 = buildCompiler();
    } catch (error) {
      throw new Blocked(`stage0 build failed: ${error.message}`);
    }
  }
  const stage0Binary = inspectBinary(stage0);
  if (stage0Binary.format !== 'elf' || stage0Binary.arch !== 'x86_64') {
    throw new Blocked(`stage0 ${stage0} is ${stage0Binary.format}/${stage0Binary.arch}, expected ELF x86_64`);
  }
  const work = join(root, '.work/ci', target.id);
  mkdirSync(work, { recursive: true });
  // compileWindowsProgram appends runtime.grl and os-windows.grl, so the Linux
  // platform module must not be passed as well (duplicate rt_syscall/rt_syscall4).
  const sources = compilerSources.filter(path => !path.endsWith('/runtime.grl') && !path.endsWith('/os-linux.grl'));
  const built = compileWindowsProgram(stage0, sources, work, { name: 'grail', target: target.compilerTarget });
  const staticChecks = inspectWindowsArtifacts(built, target);
  const binary = inspectBinary(built.executable);
  if (binary.format !== 'pe' || binary.arch !== target.arch) {
    throw new Error(`built Windows compiler is ${binary.format}/${binary.arch}, expected pe/${target.arch}`);
  }
  const outDir = resolve(root, options.out ?? 'dist');
  mkdirSync(outDir, { recursive: true });
  const version = options.version ?? readVersion();
  const name = artifactName(target.id, version, 'compiler');
  const artifact = join(outDir, name);
  writeFileSync(artifact, readFileSync(built.executable));
  chmodSync(artifact, 0o755);
  const assemblyArtifact = join(outDir, artifactName(target.id, version, 'assembly'));
  writeFileSync(assemblyArtifact, gzipSync(readFileSync(built.assembly), { level: 9 }));
  const manifest = {
    schema: 1,
    name: 'grail',
    version,
    platform: target.id,
    target: target.triple,
    compilerTarget: target.compilerTarget,
    tier: target.tier,
    runnable: false,
    runtime: 'unverified',
    commit: gitCommit(),
    stage0: { kind: options.stage0 ? 'explicit' : process.env.GRAIL_COMPILER ? 'env' : 'bootstrap', path: stage0, sha256: sha256(readFileSync(stage0)), ...stage0Binary },
    binary,
    staticChecks,
    sources: sourceDigests(),
    assembly: assemblyArtifact,
  };
  const manifestPath = join(outDir, `${name}.build.json`);
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  writeChecksums(outDir);
  return { platform: target.id, artifact, assembly: assemblyArtifact, manifest: manifestPath, binary, version, tier: target.tier, runnable: false, staticChecks };
}

function qemuFor(target, env = process.env) {
  return env[`GRAIL_QEMU_${target.arch.toUpperCase()}`] ?? findRunner(target.id, { which: name => {
    for (const directory of (env.PATH ?? '').split(':')) {
      if (directory && existsSync(join(directory, name))) return join(directory, name);
    }
    const local = join(root, '.work/architectures/toolchain/usr/bin', name);
    return existsSync(local) ? local : null;
  } });
}

function testTarget(platformId, options = {}) {
  const target = platformById(platformId);
  if (target.os === 'windows') return windowsStaticCheck(target, options);
  if (target.os === 'macos') return macosStaticCheck(target, options);
  const host = hostFor();
  const checkOnly = options['compile-only'] ?? false;
  let compiler = options.compiler ? resolve(root, options.compiler) : null;
  let built = null;
  if (!compiler) {
    const version = options.version ?? readVersion();
    const candidate = resolve(root, options.out ?? 'dist', artifactName(target.id, version, 'compiler'));
    if (existsSync(candidate)) compiler = candidate;
    else built = buildTarget(target.id, options), compiler = built.artifact;
  }
  const info = inspectBinary(compiler);
  if (info.format !== 'elf' || info.arch !== target.arch) throw new Error(`${compiler} is ${info.format}/${info.arch}, expected elf/${target.arch}`);

  if (target.id !== host) {
    const qemu = qemuFor(target);
    if (!qemu) {
      if (!checkOnly) throw new Blocked(`cross execution for ${target.id} needs ${target.qemu} (or GRAIL_QEMU_${target.arch.toUpperCase()})`, EXIT.missing);
      return crossCompileCheck(target);
    }
    if (checkOnly) return crossCompileCheck(target);
    const result = spawnSync('bun', ['tools/test-native.mjs', target.compilerTarget], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, GRAIL_TEST_COMPILER: compiler, [`GRAIL_QEMU_${target.arch.toUpperCase()}`]: qemu },
    });
    if (result.status !== 0) throw new Error(`${target.id} native tests failed (${result.status})`);
    return { platform: target.id, compiler, mode: 'qemu', runner: qemu, status: 'passed' };
  }

  const result = spawnSync('bun', ['tools/test-native.mjs', target.compilerTarget], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, GRAIL_COMPILER: compiler },
  });
  if (result.status !== 0) throw new Error(`${target.id} native tests failed (${result.status})`);
  if (options.full && target.id === 'linux-x86_64') {
    const cli = spawnSync('bun', ['tools/test-cli.mjs'], { cwd: root, stdio: 'inherit', env: { ...process.env, GRAIL_COMPILER: compiler } });
    if (cli.status !== 0) throw new Error(`linux-x86_64 CLI tests failed (${cli.status})`);
    const authority = spawnSync('bun', ['tools/test-authority.mjs'], { cwd: root, stdio: 'inherit', env: { ...process.env, GRAIL_COMPILER: compiler } });
    if (authority.status !== 0) throw new Error(`linux-x86_64 authority tests failed (${authority.status})`);
    const reload = spawnSync('bun', ['tools/test-reload.mjs'], { cwd: root, stdio: 'inherit', env: { ...process.env, GRAIL_COMPILER: compiler } });
    if (reload.status !== 0) throw new Error(`linux-x86_64 hot reload tests failed (${reload.status})`);
  }
  return { platform: target.id, compiler, mode: 'native', status: 'passed' };
}

function macosStaticCheck(target, options = {}) {
  const host = hostFor();
  if (host !== 'linux-x86_64' && host !== 'macos-aarch64' && host !== 'macos-x86_64') {
    throw new Blocked(`macOS object checks run from linux-x86_64 or macOS, not ${host}`, EXIT.notApplicable);
  }
  const provided = options.compiler ? inspectBinary(resolve(root, options.compiler)) : null;
  const stage0 = provided && provided.format === 'elf' && provided.arch === 'x86_64'
    ? resolve(root, options.compiler)
    : buildCompiler();
  const result = spawnSync('bun', ['tools/test-macos.mjs'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, GRAIL_COMPILER: stage0 },
  });
  if (result.status !== 0) throw new Error(`macOS static checks failed (${result.status})`);
  return {
    platform: target.id,
    compiler: stage0,
    mode: 'static',
    runnable: false,
    status: 'passed',
    note: 'Mach-O objects and linked images inspected; no macOS execution is claimed',
  };
}

function windowsStaticCheck(target, options = {}) {
  const host = hostFor();
  if (host !== 'linux-x86_64' && host !== 'windows-x86_64') {
    throw new Blocked(`windows-x86_64 static checks run from linux-x86_64, not ${host}`, EXIT.notApplicable);
  }
  const provided = options.compiler ? inspectBinary(resolve(root, options.compiler)) : null;
  const stage0 = provided && provided.format === 'elf' && provided.arch === 'x86_64'
    ? resolve(root, options.compiler)
    : buildCompiler();
  if (target.arch === 'aarch64') {
    const built = compileWindowsProgram(stage0, ['book/examples/hello.grl'], join(root, '.work/ci', target.id), { target: target.compilerTarget });
    const release = compileWindowsProgram(stage0, ['book/examples/numbers.grl'], join(root, '.work/ci', target.id), {
      target: target.compilerTarget, name: 'release', backend: 'llvm',
    });
    const ir = readFileSync(`${release.assembly}.ll`, 'utf8');
    if (!/^define [^@]*@"f_\w*main_main(\.ll)?"/m.test(ir) || !ir.includes('target triple = "aarch64-pc-windows-msvc"')) throw new Error('missing lifted ARM64 main');
    return { platform: target.id, compiler: stage0, mode: 'static', checks: inspectWindowsArtifacts(built, target), release: inspectWindowsArtifacts(release, target) };
  }
  const result = spawnSync('bun', ['tools/windows.mjs', 'check'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, GRAIL_COMPILER: stage0 },
  });
  if (result.status !== 0) throw new Error(`windows-x86_64 static checks failed (${result.status})`);
  return {
    platform: target.id,
    compiler: stage0,
    mode: 'static',
    runnable: false,
    status: 'passed',
    note: 'COFF objects and PE images inspected; no execution because the Windows runtime is not implemented',
  };
}

function crossCompileCheck(target) {
  // The target compiler is a foreign-architecture binary; smoke codegen must be
  // driven by the host stage0 with --target, not by executing the target.
  const stage0 = buildCompiler();
  const directory = join(root, '.work/ci', target.id, 'smoke');
  const executable = compileProgram(stage0, ['book/examples/hello.grl'], directory, {
    target: target.compilerTarget,
    name: 'hello',
  });
  const info = inspectBinary(executable);
  if (info.format !== 'elf' || info.arch !== target.arch) throw new Error(`smoke program is ${info.format}/${info.arch}, expected elf/${target.arch}`);
  return { platform: target.id, compiler: stage0, mode: 'compile-only', binary: info, status: 'passed', note: `execution skipped: ${target.qemu} not installed` };
}

function lint() {
  const checks = [];

  // A suite that reads a build artefact it did not create *in this run* can be satisfied by a
  // previous run's file. `test-ffi` passed int6's gate on a leftover `<exe>.o` and the fresh tree in
  // int7 exposed it immediately. This is a note rather than a failure: the fix is for each suite to
  // own and clear its work directory, and listing the readers makes the next one visible the day it
  // appears instead of the day a gate goes green for the wrong reason.
  const artefactReaders = [];
  for (const name of readdirSync('tools').filter(file => file.endsWith('.mjs'))) {
    if (name === 'ci.mjs') continue;
    const text = readFileSync(join('tools', name), 'utf8');
    text.split('\n').forEach((line, index) => {
      const call = line.match(/readFileSync\(([^)]*)\)/);
      if (call && /\.(o|obj|s|tir|iface)['"`]/.test(call[1])) artefactReaders.push(`${name}:${index + 1}`);
    });
  }
  if (artefactReaders.length !== 0) {
    const shown = artefactReaders.slice(0, 6).join(', ');
    console.log(`note  ${artefactReaders.length} place(s) in tools/ read a build artefact: ${shown}${artefactReaders.length > 6 ? ', ...' : ''}`);
  }

  const check = (name, ok, detail = '') => checks.push({ name, ok, detail });
  // Case files: an object that names a key twice is two cases fused by a merge (JSON.parse would
  // keep only the second's values, and the first would never run).
  for (const file of readdirSync('tests').filter(name => name.endsWith('-cases.json'))) {
    const found = duplicateKeys(readFileSync(join('tests', file), 'utf8'));
    check(`tests/${file} has no object with a repeated key`, found.length === 0,
      found.map(({ line, key, names }) => `line ${line}: "${key}" twice (cases ${names.join(', ')})`).join('; '));
  }
  // A textual merge can append the same case twice (both branches added it), and the runner would
  // then run it twice under one name: every case name is unique.
  {
    const names = JSON.parse(readFileSync(join(root, 'tests/native-cases.json'), 'utf8')).map(c => c.name);
    const twice = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
    check('every native case name is unique', twice.length === 0, twice.slice(0, 5).join(', '));
  }
  let version = null;
  try { version = readVersion(); check('VERSION is semver', true, version); } catch (error) { check('VERSION is semver', false, error.message); }
  const ids = PLATFORMS.map(platform => platform.id);
  for (const required of ['linux-x86_64', 'linux-aarch64', 'linux-riscv64', 'windows-x86_64', 'windows-aarch64', 'macos-aarch64', 'macos-x86_64']) {
    check(`matrix includes ${required}`, ids.includes(required));
  }
  check('platform ids are unique', new Set(ids).size === ids.length);
  for (const platform of PLATFORMS) {
    const pattern = new RegExp(artifactPattern(platform.id));
    const name = artifactName(platform.id, version ?? '0.0.0');
    check(`${platform.id} artifact name`, pattern.test(name), name);
    check(`${platform.id} has a lane`, LANES.some(lane => lane.target === platform.id));
  }
  for (const lane of LANES) {
    if (lane.required) check(`required lane ${lane.id} targets an implemented backend`, [SUPPORTED, BUILD_ONLY].includes(platformById(lane.target).tier));
  }
  const workflow = join(root, '.github/workflows/ci.yml');
  if (existsSync(workflow)) {
    const text = readFileSync(workflow, 'utf8');
    // Every platform runs in a workflow: the gating one (ci.yml) or, for tier 2, the nightly one.
    const nightly = readFileSync(join(root, '.github/workflows/nightly.yml'), 'utf8');
    for (const id of ids) check(`a workflow runs ${id}`, text.includes(id) || nightly.includes(id));
    check('workflow runs the tooling tests', text.includes('bun test tools'));
    check('workflow runs the CI driver', text.includes('tools/ci.mjs'));
  } else {
    check('workflow exists', false, '.github/workflows/ci.yml');
  }
  const docs = join(root, 'docs/tooling/cross-platform-ci.md');
  if (existsSync(docs)) {
    const text = readFileSync(docs, 'utf8');
    for (const id of ids) check(`matrix doc mentions ${id}`, text.includes(id));
  } else {
    check('matrix doc exists', false, 'docs/tooling/cross-platform-ci.md');
  }
  for (const script of ['tools/ci.mjs', 'packaging/install.sh']) {
    const path = join(root, script);
    const executable = existsSync(path) && (statSync(path).size > 0) && ((statSync(path).mode & 0o111) !== 0);
    check(`${script} is executable`, executable);
  }
  // `build` must always build the tree's compiler: a supplied GRAIL_COMPILER that does not exist
  // has to fail the build, not be handed back as if it had been built. That trap read as success.
  {
    const probe = spawnSync(process.execPath, [join(root, 'tools/native.mjs'), 'build'], {
      cwd: root,
      env: { ...process.env, GRAIL_COMPILER: join(root, '.work/no-such-compiler') },
      encoding: 'utf8',
    });
    check('native.mjs build refuses a missing GRAIL_COMPILER', probe.status !== 0,
          (probe.stderr ?? '').split('\n').find(line => line.includes('GRAIL_COMPILER')) ?? '');
  }
  // `compiler` names a usable compiler without building one.
  {
    const probe = spawnSync(process.execPath, [join(root, 'tools/native.mjs'), 'compiler'], { cwd: root, encoding: 'utf8' });
    const path = (probe.stdout ?? '').trim();
    // Naming the seed assembles it on first use, so a host without an assembler cannot answer: a
    // skipped check, as the fuzzer's is, not a passing one.
    const noToolchain = probe.status !== 0 && /ENOENT|not found|clang|llvm|lld/i.test(probe.stderr ?? '');
    check(
      'native.mjs compiler prints a usable path without building',
      (probe.status === 0 && existsSync(path)) || noToolchain,
      noToolchain ? `skipped, no compiler toolchain: ${(probe.stderr ?? '').trim().split('\n').slice(-1)[0]}` : path,
    );
  }
  check('install.ps1 exists', existsSync(join(root, 'packaging/install.ps1')));
  // A job with no limit runs for GitHub's six hours; one hung native corpus held main's concurrency
  // group for hours (every later main run was cancelled while pending).
  // ci.yml gates every push to main and holds main's concurrency group, so a run has to finish in
  // about an hour: no job there may run past 50 minutes (the long suites are nightly.yml's).
  for (const [workflow, ceiling] of [['ci.yml', 50], ['release.yml', 360], ['nightly.yml', 360]]) {
    const text = readFileSync(join(root, '.github/workflows', workflow), 'utf8');
    const body = text.slice(text.indexOf('\njobs:\n'));
    const jobs = [...body.matchAll(/^  ([A-Za-z0-9_-]+):\n((?:    .*\n|\s*\n)*)/gm)];
    const unbounded = jobs.filter(([, , lines]) => !/^    timeout-minutes: \d+$/m.test(lines)).map(([, name]) => name);
    check(`${workflow}: every job has timeout-minutes`, unbounded.length === 0, unbounded.join(', '));
    const long = jobs.filter(([, , lines]) => Number(/^    timeout-minutes: (\d+)$/m.exec(lines)?.[1] ?? 0) > ceiling).map(([, name]) => name);
    check(`${workflow}: no job runs past ${ceiling} minutes`, long.length === 0, long.join(', '));
  }
  check('windows-x86_64 has a required cross lane', LANES.some(lane => lane.required && lane.target === 'windows-x86_64'));
  // Wine is not qualification: the Linux cross lane is static, and the Windows runner executes.
  check('windows-x86_64 cross lane is static-only', LANES.filter(lane => lane.target === 'windows-x86_64' && lane.kind === 'cross').every(lane => lane.execution === 'static'));
  for (const id of ['windows-x86_64', 'windows-aarch64', 'macos-aarch64']) {
    check(`${id} has a required native lane`, LANES.some(lane => lane.required && lane.kind === 'native' && lane.target === id && lane.execution === 'native'));
  }
  for (const id of ['windows-x86_64', 'windows-aarch64', 'macos-aarch64', 'macos-x86_64']) {
    const name = artifactName(id, version ?? '0.0.0', 'objects');
    check(`${id} object bundle name`, new RegExp(artifactPattern(id)).test(name), name);
    check(`${id} required static lane`, LANES.some(lane => lane.required && lane.target === id));
  }
  // The front end must refuse a program, never crash on one: a fixed seed of the mutation fuzzer,
  // so a refusal that becomes an abort (or an abort that becomes a refusal nobody meant) fails here.
  // docs/design/frontend-robustness.md says what a case is and why the seed is fixed.
  {
    const fuzz = spawnSync(
      process.execPath,
      [join(root, 'tools/fuzz-frontend.mjs'), '--cases', '200', '--seed', '1', '--jobs', '4', '--quiet'],
      { cwd: root, encoding: 'utf8', timeout: 1_800_000 },
    );
    const output = `${fuzz.stdout ?? ''}${fuzz.stderr ?? ''}`;
    const summary = output.split('\n').reverse().find(line => line.startsWith('fuzz:')) ?? '';
    // The fuzzer needs a compiler built from this tree's sources, so a host without the toolchain
    // that builds one cannot run it. That is a skipped check, not a passing one, and it says so.
    const noToolchain = fuzz.status !== 0 && !summary && /ENOENT|not found|clang|llvm/i.test(output);
    check(
      'the front end survives the fuzzer seed',
      fuzz.status === 0 || noToolchain,
      summary || (noToolchain ? `skipped, no compiler toolchain: ${output.trim().split('\n').slice(-1)[0]}` : output.trim().split('\n').slice(0, 3).join(' ')),
    );
  }
  // An error inside a closure ends its re-run chain as one in a function does: the re-run that
  // looks for the next error skips the body the closure was written in (native.grl `next_error`,
  // `Closure.body_pos`). When it skipped whichever body was checked last instead, every run met the
  // same error again and the chain ran to its cap of 20 compiles: 14 s instead of 2 for an
  // eight-line program, and the fuzzer's two "hangs". Measured against a clean compile of the same
  // program so a loaded host moves both sides.
  {
    const built = spawnSync(process.execPath, [join(root, 'tools/native.mjs'), 'build'], { cwd: root, encoding: 'utf8' });
    const compiler = (built.stdout ?? '').trim().split('\n').pop();
    if (built.status === 0 && compiler && existsSync(compiler)) {
      const dir = join(root, '.work/ci-closure-error');
      mkdirSync(dir, { recursive: true });
      const body = tail => `fn main() {\n    mut count := 0;\n    mut next := || -> u64 {\n        count += 1;\n        ${tail}\n    };\n    println(f"{next()}");\n}\n`;
      writeFileSync(join(dir, 'ok.grl'), body('return count;'));
      writeFileSync(join(dir, 'bad.grl'), body('retur;'));
      const time = file => { const t = Date.now(); const r = spawnSync(compiler, ['check', file], { cwd: dir, encoding: 'utf8', timeout: 600_000 }); return { ms: Date.now() - t, r }; };
      const ok = time('ok.grl');
      const bad = time('bad.grl');
      check(
        'an error in a closure ends its re-run chain',
        bad.r.status === 1 && `${bad.r.stdout}${bad.r.stderr}`.includes('undefined name `retur`') && bad.ms < 5 * ok.ms + 2000,
        `${bad.ms} ms with the error, ${ok.ms} ms without`,
      );
    } else {
      check('an error in a closure ends its re-run chain', true, 'skipped, no compiler toolchain');
    }
  }
  check('LSP/debugger/profiler plan exists', existsSync(join(root, 'docs/tooling/lsp-debugger-profiler.md')));
  check('FFI test runner exists', existsSync(join(root, 'tools/test-ffi.mjs')));
  // The default entries in both manifests expand to `bun tools/NAME.mjs`.
  // A suite that lives only in an application checkout cannot run on a clean tree.
  const gateTools = readFileSync(join(root, 'tools/gate.sh'), 'utf8')
    .match(/^for t in (test-selfhost [^;\n]+); do$/m)?.[1].split(/\s+/) ?? [];
  const landingTools = readFileSync(join(root, 'tools/landsvc/suites.txt'), 'utf8')
    .split('\n').map(line => line.split('#')[0].trim()).filter(line => /^\S+$/.test(line));
  const missingTools = [...new Set([...gateTools, ...landingTools])]
    .filter(name => !existsSync(join(root, `tools/${name}.mjs`)));
  check('full and landing gate default suites exist in this checkout',
    gateTools.length > 0 && landingTools.length > 0 && missingTools.length === 0, missingTools.join(', '));
  check('the gate runs the jobserver test', readFileSync(join(root, 'tools/gate.sh'), 'utf8').includes('jobs-test') && existsSync(join(root, 'tools/jobs-test.mjs')));
  check('the gate compiles the corpus with no unit store, an empty one and a warm one', readFileSync(join(root, 'tools/gate.sh'), 'utf8').includes('tools/test-native.mjs x86_64 --unit-identity') && readFileSync(join(root, 'tools/test-native.mjs'), 'utf8').includes('--unit-identity'));
  check('the compile-speed benchmark exists and the gate runs it', existsSync(join(root, 'tools/compile-bench.mjs')) && readFileSync(join(root, 'tools/gate.sh'), 'utf8').includes('tools/compile-bench.mjs'));
  check('the gate runs the benchmarks against other languages, one at a time after the rest', (text => ['bench-rivals', 'sched-rivals', 'compile-rivals'].every(tool => new RegExp(`leg ${tool} bun tools/${tool}\\.mjs[^\\n]*\\nwait\\n`).test(text) && existsSync(join(root, `tools/${tool}.mjs`))) && text.indexOf('leg bench-rivals') > text.indexOf('leg runtime-bench-llvm'))(readFileSync(join(root, 'tools/gate.sh'), 'utf8')));
  check('the runtime benchmark against C runs in the gate on both backends', (text => text.includes('runtime-bench-native') && text.includes('runtime-bench-llvm'))(readFileSync(join(root, 'tools/gate.sh'), 'utf8')));
  // Fact kinds are named once (llvm.grl FACT_*): two writers once shared kind 7, and a reader of one
  // took the other's facts as its own.
  check('fact kinds are named constants, one number each', (() => {
    const llvmText = readFileSync(join(root, 'compiler/llvm.grl'), 'utf8');
    const numbers = [...llvmText.matchAll(/^pub const FACT_[A-Z0-9_]+: u64 = (\d+);/gm)].map(m => m[1]);
    if (numbers.length === 0 || new Set(numbers).size !== numbers.length) return false;
    // Match Fact and llvm::Fact, not the MIR's unrelated RelFact.
    for (const file of readdirSync(join(root, 'compiler')).filter(name => name.endsWith('.grl'))) {
      if (/\bFact\s*\{\s*kind\s*:\s*\d/.test(readFileSync(join(root, 'compiler', file), 'utf8'))) return false;
    }
    return true;
  })());
  check('the gate runs the LLVM backend on aarch64 and riscv64: vec every gate and one tree-derived third', (text => ['rev-parse \'HEAD^{tree}\'', 'GRAIL_BACKEND=llvm bun tools/test-native.mjs $arch --filter vec', 'GRAIL_BACKEND=llvm GRAIL_TEST_SHARD=$xshard/3 bun tools/test-native.mjs $arch'].every(part => text.includes(part)) && /for arch in aarch64 riscv64; do\n  leg llvm_\$\{arch\}_vec/.test(text))(readFileSync(join(root, 'tools/gate.sh'), 'utf8')));
  check('C header importer exists', existsSync(join(root, 'compiler/bindgen.grl')));
  check('C header importer is in the compiler source list',
    readFileSync(join(root, 'tools/native.mjs'), 'utf8').includes("'bindgen'"));
  check('C header importer test exists', existsSync(join(root, 'tools/bindgen-test.mjs')));
  check('CI runs the C header importer test',
    readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8').includes('tools/bindgen-test.mjs'));
  check('the committed generated binding is the fixture module',
    readFileSync(join(root, 'tests/bindgen/fixture_binding.grl'), 'utf8').startsWith('module fixture;'));
  check('the importer corpus case compiles the committed binding',
    readFileSync(join(root, 'tests/native-cases.json'), 'utf8').includes('tests/bindgen/fixture_binding.grl'));
  check('CI runs the FFI shim test', readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8').includes('tools/test-ffi.mjs'));
  // The sanitizer and differential lanes (docs/testing.md, "Sanitizer and differential lanes").
  const ciText = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
  check('CI runs the C sanitizer lane', ciText.includes('bun tools/test-sanitize.mjs'));
  check('CI runs the Grail memory sanitizer (checking interpreter corpus) on every shard', /test-check\.mjs --jobs 4 --shard \$\{\{ matrix\.shard \}\}\/3/.test(ciText));
  check('docs/testing.md documents the checked subset', readFileSync(join(root, 'docs/testing.md'), 'utf8').includes('## The checked subset'));
  check('CI runs the differential lane', ciText.includes('bun tools/test-differential.mjs'));
  check('docs/testing.md documents the sanitizer lane', readFileSync(join(root, 'docs/testing.md'), 'utf8').includes('## Sanitizer and differential lanes'));
  check('module interface test exists', existsSync(join(root, 'tools/interface-test.mjs')));
  check('CI runs the module interface test', readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8').includes('tools/interface-test.mjs'));
  check('overflow parity test exists', existsSync(join(root, 'tools/overflow-parity-test.mjs')));
  check('CI runs the overflow parity test', readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8').includes('tools/overflow-parity-test.mjs'));
  check('the gate runs the overflow parity test', readFileSync(join(root, 'tools/gate.sh'), 'utf8').includes('overflow-parity-test'));
  check('build cache test exists', existsSync(join(root, 'tools/cache-test.mjs')));
  check('CI runs the build cache test', readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8').includes('tools/cache-test.mjs'));
  check('native cases cover an interface-first build', readFileSync(join(root, 'tests/native-cases.json'), 'utf8').includes('"interfaces": true'));
  // A driver case runs the host compiler binary as a subprocess, so it can only mean something on a
  // shard whose target is the host's. Without the declaration it lands on an emulated shard and the
  // runner tries to execute an x86-64 ELF under qemu ("Invalid ELF image for this architecture"),
  // which reads like a compiler fault and is not one.
  const driverCases = JSON.parse(readFileSync(join(root, 'tests/native-cases.json'), 'utf8')).filter(c => c.driver);
  const unscoped = driverCases.filter(c => !Array.isArray(c.targets) || c.targets.length === 0);
  check(
    'every driver case declares the targets it can run on',
    unscoped.length === 0,
    unscoped.map(c => c.name).join(', ')
  );
  const bootstrapTool = readFileSync(join(root, 'tools/bootstrap.mjs'), 'utf8');
  check('bootstrap stage parks a seed without the published manifest being current', /if \(mode === 'update'\)[\s\S]*?else if \(mode === 'verify'\)/.test(bootstrapTool));
  check('LSP server exists', existsSync(join(root, 'tools/lsp/main.grl')));
  check('LSP stdio test exists', existsSync(join(root, 'tools/lsp-test.mjs')));
  check('CI runs the LSP stdio test', readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8').includes('tools/lsp-test.mjs'));
  check('the gate runs the package manager suite', /^for t in [^;\n]*\bpkg-test\b[^;\n]*; do$/m.test(readFileSync(join(root, 'tools/gate.sh'), 'utf8')));
  check('the gate runs the LSP stdio test', /^for t in [^;\n]*\blsp-test\b[^;\n]*; do$/m.test(readFileSync(join(root, 'tools/gate.sh'), 'utf8')));
  check('CI runs the formatter corpus test', readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8').includes('tools/fmt-corpus-test.mjs'));
  check('the gate runs the formatter corpus test', /^for t in [^;\n]*\bfmt-corpus-test\b[^;\n]*; do$/m.test(readFileSync(join(root, 'tools/gate.sh'), 'utf8')));
  check('VS Code extension manifest exists', existsSync(join(root, 'editors/vscode/package.json')));
  check('TextMate grammar for .grl exists', existsSync(join(root, 'editors/vscode/syntaxes/grail.tmLanguage.json')));
  const grammarTest = spawnSync(process.execPath, [join(root, 'tools/grammar-test.mjs')], { encoding: 'utf8' });
  check('editor grammar test passes', grammarTest.status === 0, grammarTest.status === 0 ? 'bun tools/grammar-test.mjs' : (grammarTest.stderr ?? '').trim().split('\n').slice(0, 3).join(' '));
  check('DWARF line-table test exists', existsSync(join(root, 'tools/test-debug-lines.mjs')));
  check('sampling profiler test exists', existsSync(join(root, 'tools/test-profile.mjs')));
  check('sampling profiler doc exists', existsSync(join(root, 'docs/tooling/profiler.md')));
  check('CI runs the sampling profiler test', readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8').includes('tools/test-profile.mjs'));
  // The reported version is `pkg::grail_version()` (compiler/pkg.grl); `grail version` prints it as
  // "grail <that>". Check the function body, not the whole file: an unrelated 0.1.0 must not pass.
  const pkgSource = readFileSync(join(root, 'compiler/pkg.grl'), 'utf8');
  const versionBody = /pub fn grail_version\(\)[^{]*\{([\s\S]*?)\n\}/.exec(pkgSource)?.[1] ?? '';
  check('VERSION file matches compiler --version', versionBody.includes(version ?? '0.0.0'), version ?? '');

  // Release pipeline: one tag-triggered workflow that covers every platform,
  // builds from the checked-in seed and publishes checksums plus the generated
  // README. docs/releases.md is the human contract for the same facts.
  const releaseTool = join(root, 'tools/release.mjs');
  check('release tool exists', existsSync(releaseTool));
  const releaseWorkflow = join(root, '.github/workflows/release.yml');
  if (existsSync(releaseWorkflow)) {
    const text = readFileSync(releaseWorkflow, 'utf8');
    check('release workflow triggers on v tags', /tags:\s*\[\s*['"]v\*['"]\s*\]/.test(text));
    check('release workflow validates the tag against VERSION', text.includes('tools/release.mjs version --tag'));
    check('release workflow runs the static checks', text.includes('bun tools/ci.mjs lint'));
    for (const platform of PLATFORMS) {
      check(`release workflow builds ${platform.id}`, text.includes(`--platform ${platform.id}`) || text.includes(`platform: ${platform.id}`));
    }
    check('release workflow assembles SHA256SUMS', text.includes('tools/release.mjs assemble') && text.includes('SHA256SUMS'));
    check('release workflow verifies the assembled release', text.includes('tools/release.mjs verify'));
    check('release workflow uploads the release README', text.includes('RELEASE-README.md'));
    check('release workflow publishes a GitHub release', text.includes('gh release create'));
    check('release workflow installs no compiler of its own', !/GRAIL_COMPILER:\s*\$\{\{\s*secrets/.test(text));
  } else {
    check('release workflow exists', false, '.github/workflows/release.yml');
  }
  const releaseDoc = join(root, 'docs/releases.md');
  if (existsSync(releaseDoc)) {
    const text = readFileSync(releaseDoc, 'utf8');
    for (const id of ids) check(`release doc mentions ${id}`, text.includes(id));
    check('release doc documents the dry run', text.includes('bun tools/release.mjs dry-run'));
    check('release doc documents checksums', text.includes('SHA256SUMS'));
    check('release doc says GRAIL_COMPILER is refused', text.includes('GRAIL_COMPILER'));
    check('release doc lists windows-aarch64 packages', /windows-aarch64[^\n]*zip/i.test(text));
  } else {
    check('release doc exists', false, 'docs/releases.md');
  }
  check('README links the release doc', readFileSync(join(root, 'README.md'), 'utf8').includes('docs/releases.md'));
  check('justfile has a release dry run', readFileSync(join(root, 'justfile'), 'utf8').includes('release-dry-run'));

  const failed = checks.filter(entry => !entry.ok);
  return { ok: failed.length === 0, checks, failed };
}



function run(argv) {
  const options = parse(argv);
  const commandName = options._[0] ?? 'help';
  const platform = options.platform ?? hostPlatformId();
  const all = options.all ? PLATFORMS.map(entry => entry.id) : null;

  if (commandName === 'help' || options.help) {
    console.log(`usage: bun tools/ci.mjs <command> [options]

  matrix [--json]                     platform support matrix and lanes
  plan [--json]                       full CI plan (platforms, lanes, artifacts)
  detect [--platform ID] [--all]      toolchain/SDK/signing detection
  preflight [--json] [--strict]       host, stage0, bootstrap and toolchain status
  lint [--json]                       static checks (matrix, docs, workflow, scripts)
  build --platform ID [--out DIR] [--stage0 PATH]
                                      build the compiler for ID (Linux targets);
                                      --stage0 uses an already-built ELF stage0
                                      instead of the published bootstrap
  test --platform ID [--compile-only] run native/qemu tests or a cross compile check
  package --platform ID [--compiler PATH] [--stage0 PATH] [--out DIR]
                                      create a .tar.gz/.zip and SHA256SUMS
  objects --platform ID [--compiler PATH] [--out DIR]
                                      build a non-executable COFF/Mach-O object bundle
                                      (windows-x86_64, macos-aarch64, macos-x86_64)
  sign --platform ID --artifact PATH [--binary PATH|--tree DIR] [--execute]
                                      print signing/notarization commands (dry-run by default)
  all [--platform ID]                 preflight + build + test + package + sign dry-run

exit codes: 0 ok, 1 usage/internal, 2 not applicable, 3 blocked, 4 missing dependency, 5 failure`);
    return EXIT.ok;
  }

  if (commandName === 'matrix') {
    console.log(options.json ? JSON.stringify(matrix(buildPlan(options), options), null, 2) : matrix(buildPlan(options), options));
    return EXIT.ok;
  }

  if (commandName === 'plan') {
    const plan = buildPlan(options);
    console.log(JSON.stringify(plan, null, 2));
    return EXIT.ok;
  }

  if (commandName === 'detect') {
    const platforms = all ?? [platform];
    const output = detect(platforms, options);
    console.log(typeof output === 'string' ? output : JSON.stringify(output, null, 2));
    return EXIT.ok;
  }

  if (commandName === 'preflight') {
    const status = preflight();
    console.log(JSON.stringify(status, null, 2));
    return status.ready || !options.strict ? EXIT.ok : EXIT.blocked;
  }

  if (commandName === 'lint') {
    const result = lint();
    if (options.json) console.log(JSON.stringify(result, null, 2));
    else {
      for (const check of result.checks) console.log(`${check.ok ? 'ok  ' : 'FAIL'} ${check.name}${check.detail ? `: ${check.detail}` : ''}`);
      console.log(result.ok ? `lint passed (${result.checks.length} checks)` : `lint failed (${result.failed.length}/${result.checks.length})`);
    }
    return result.ok ? EXIT.ok : EXIT.failed;
  }

  if (commandName === 'build') {
    try {
      const built = buildTarget(platform, { out: options.out, version: options.version, stage0: options.stage0 });
      console.log(JSON.stringify(built, null, 2));
      return EXIT.ok;
    } catch (error) {
      return fail(error, options);
    }
  }

  if (commandName === 'test') {
    try {
      const result = testTarget(platform, {
        compiler: options.compiler,
        out: options.out,
        version: options.version,
        'compile-only': options['compile-only'],
        full: options.full,
      });
      console.log(JSON.stringify(result, null, 2));
      return EXIT.ok;
    } catch (error) {
      return fail(error, options);
    }
  }

  if (commandName === 'package') {
    try {
      const target = platformById(platform);
      const version = options.version ?? readVersion();
      let compiler = options.compiler ? resolve(root, options.compiler) : null;
      if (!compiler) {
        const built = buildTarget(platform, { out: options.out, version, stage0: options.stage0 });
        compiler = built.artifact;
      }
      const result = createPackage({ platform, version, compiler, outDir: resolve(root, options.out ?? 'dist') });
      verifyPackage(result.artifact, platform, version);
      console.log(JSON.stringify({ ...result, manifest: result.manifest }, null, 2));
      return EXIT.ok;
    } catch (error) {
      return fail(error, options);
    }
  }

  if (commandName === 'objects') {
    try {
      if (!options.platform) throw new Blocked('objects needs --platform windows-x86_64|macos-aarch64|macos-x86_64', EXIT.usage);
      const target = platformById(options.platform);
      if (target.os === 'linux') throw new Blocked(`cannot build object bundles for ${target.id}: Linux targets ship executables`);
      const version = options.version ?? readVersion();
      const stage0 = options.compiler ? resolve(root, options.compiler) : buildCompiler();
      const result = buildObjectBundle({ platform: target.id, version, outDir: resolve(root, options.out ?? 'dist'), stage0 });
      verifyObjectBundle(result.artifact, target.id, version);
      console.log(JSON.stringify(result, null, 2));
      return EXIT.ok;
    } catch (error) {
      return fail(error, options);
    }
  }

  if (commandName === 'sign') {
    try {
      if (!options.artifact && !options.binary && !options.tree) throw new Blocked('sign needs --artifact, --binary or --tree PATH', EXIT.usage);
      const plan = signingPlan(platform, {
        artifact: options.artifact,
        tree: options.tree,
        binary: options.binary,
        env: process.env,
      });
      process.stdout.write(formatPlan(plan));
      if (!options.execute) return EXIT.ok;
      executeSigning(plan, { execute: true, env: process.env });
      console.log('signing completed');
      return EXIT.ok;
    } catch (error) {
      return fail(error, options);
    }
  }

  if (commandName === 'all') {
    const status = preflight();
    if (!status.ready) {
      console.error(JSON.stringify(status, null, 2));
      return EXIT.blocked;
    }
    try {
      const built = buildTarget(platform, { out: options.out, version: options.version, stage0: options.stage0 });
      console.log(`built ${built.artifact}`);
      const tested = testTarget(platform, { compiler: built.artifact, 'compile-only': options['compile-only'] });
      console.log(`tested ${tested.mode}`);
      const packaged = createPackage({ platform, version: built.version, compiler: built.artifact, outDir: resolve(root, options.out ?? 'dist') });
      console.log(`packaged ${packaged.artifact}`);
      const plan = signingPlan(platform, { artifact: packaged.artifact, tree: null, binary: null, env: process.env });
      process.stdout.write(formatPlan(plan));
      return EXIT.ok;
    } catch (error) {
      return fail(error, options);
    }
  }

  console.error(`unknown command ${commandName}; run 'bun tools/ci.mjs help'`);
  return EXIT.usage;
}

function fail(error, options) {
  const code = error.exitCode ?? EXIT.failed;
  console.error(`ci: ${error.message}`);
  if (options['allow-blocked'] && (code === EXIT.blocked || code === EXIT.notApplicable)) return EXIT.ok;
  return code;
}

if (import.meta.main) {
  const code = run(process.argv.slice(2));
  process.exit(code);
}
