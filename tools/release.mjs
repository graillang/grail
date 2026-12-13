// Tag-time release assembly for every target this tree can honestly build.
//
// Release builds start from the checked-in bootstrap seed (native.mjs
// buildCompiler) and refuse GRAIL_COMPILER: a tag must reproduce on a fresh
// clone with no development compiler and no network beyond the runner's
// toolchain. Nothing here publishes a claim the toolchain cannot support:
//
//   linux-x86_64 / linux-aarch64 / linux-riscv64  real ELF compiler executables
//   windows-x86_64 / windows-aarch64              PE32+ compilers cross-built on Linux and
//                                                 qualified on hosted Windows runners
//   macos-aarch64                                 compiler object cross-built on Linux, linked
//                                                 with Xcode clang and qualified on macos-15
//   macos-x86_64                                  static-checked Mach-O object bundle only
//
// A supported target that is not built on its own OS is published only after `qualify` records
// the native run of its shipped compiler (verify refuses it otherwise).
//
// Commands:
//   version --tag vX.Y.Z                 validate a tag against VERSION
//   seed [--require-fresh]               the seed's digests; fail when it predates the sources
//   build --platform ID [--out DIR]      build one target's release assets
//   link --platform macos-aarch64 --dir DIR   link the compiler on macOS and package it
//   qualify --platform ID --dir DIR --evidence TEXT   record a native qualification run
//   assemble --dir DIR [--out DIR]       merge targets into checksums + README
//   verify --dir DIR                     recompute checksums, check the claims
//   dry-run [--out DIR]                  build everything locally, assemble, verify
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import {
  BUILD_ONLY, PLATFORMS, SUPPORTED, artifactName, gitCommit, hostPlatformId,
  inspectBinary, normalizeVersion, platformById, readVersion, root,
} from './platforms.mjs';
import { bootstrapStatus, buildTarget } from './ci.mjs';
import { assembleObject, buildCompiler, compileOnly, targetCompilerInputs } from './native.mjs';
import { createPackage, sha256, verifyPackage, writeChecksums } from './package.mjs';
import { buildObjectBundle, verifyObjectBundle } from './objects.mjs';

export const EXIT = { ok: 0, usage: 1, failed: 5 };

// What each target's artifacts are allowed to claim. `runsOn` and `limits`
// are the text a release publishes; keep them in step with docs/platform-status.md.
const POLICY = {
  'linux-x86_64': {
    runsOn: 'Linux x86-64 (static ELF)',
    verified: 'ELF machine x86_64, package layout and every file SHA-256',
    execution: 'native test suite and CLI regressions against the shipped compiler run in the release workflow',
    limits: 'none known for the compiler; the packaged runtime and std library are the tree at the tagged commit',
  },
  'linux-aarch64': {
    runsOn: 'Linux AArch64 (static ELF)',
    verified: 'ELF machine aarch64, package layout and every file SHA-256',
    execution: 'native test suite on the AArch64 release runner; cross-built artifacts are ELF-checked only',
    limits: 'a cross-built copy is not executed; only the native AArch64 lane runs the suite',
  },
  'linux-riscv64': {
    runsOn: 'Linux RISC-V 64 (static ELF)',
    verified: 'ELF machine riscv64, package layout and every file SHA-256',
    execution: 'shipped compiler smoke-run under qemu-riscv64-static and a compile-only ELF check in the release workflow',
    limits: 'not executed on RISC-V hardware; the full qemu suite remains in .github/workflows/ci.yml',
  },
  ...Object.fromEntries([['windows-x86_64', 'windows-latest'], ['windows-aarch64', 'windows-11-arm']].map(([id, runner]) => [id, {
    runsOn: `Windows ${platformById(id).archLabel} (PE32+ console image)`,
    verified: 'Matching COFF/PE machine, grail_entry, kernel32 import, console subsystem, package layout and SHA-256',
    execution: `cross-built on Linux; the shipped compiler runs the native corpus on ${runner} before publication`,
    limits: 'unsigned unless the release signing credentials are configured',
  }])),
  'macos-aarch64': {
    runsOn: 'macOS 11 or later on Apple silicon (Mach-O executable)',
    verified: 'Mach-O ARM64 executable, code signature, package layout and every file SHA-256',
    execution: 'compiler object cross-built on Linux, linked with Xcode clang on macos-15, where the shipped compiler runs the native corpus before publication',
    limits: 'ad-hoc signed and not notarized unless the Apple signing credentials are configured',
  },
  'macos-x86_64': {
    runsOn: '**Nothing.** A non-executable Mach-O object bundle; no macOS execution is claimed',
    verified: 'Mach-O MH_MAGIC_64, X86_64 cputype, LC_BUILD_VERSION for macOS, _main in .text, bundle manifest and SHA-256',
    execution: 'none; the bundle contains no executable and is never run',
    limits: 'no macOS compiler executable is built or published',
  },
};

const PLATFORM_IDS = PLATFORMS.map(platform => platform.id);

function parse(argv) {
  const options = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { options._.push(arg); continue; }
    const key = arg.slice(2);
    if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
      options[key] = argv[i + 1];
      i += 1;
    } else {
      options[key] = true;
    }
  }
  return options;
}

function versionOf(options = {}) {
  return normalizeVersion(options.version ?? readVersion());
}

function insideRoot(path) {
  return path === root || path.startsWith(`${root}${sep}`);
}

// A compiler object (macos-aarch64) cross-built on Linux, linked on macOS by `link`.
function compilerObjectName(platformId, version) {
  return `${artifactName(platformId, version, 'compiler')}.o`;
}

function releaseAssets(platformId, version) {
  const target = platformById(platformId);
  if (target.os === 'macos' && target.tier !== SUPPORTED) return [artifactName(platformId, version, 'objects')];
  const compiler = artifactName(platformId, version, 'compiler');
  const assets = [
    artifactName(platformId, version, 'toolchain'),
    compiler,
    `${compiler}.build.json`,
    artifactName(platformId, version, 'assembly'),
  ];
  if (target.os !== 'linux') assets.push(artifactName(platformId, version, 'objects'));
  return assets;
}

// What `build` writes for a target: everything for a target built where it runs, and for macOS the
// assembly, the compiler object and the object bundle, which `link` turns into the published set.
function builtAssets(platformId, version) {
  const target = platformById(platformId);
  if (target.os === 'macos' && target.tier === SUPPORTED) {
    return [artifactName(platformId, version, 'assembly'), compilerObjectName(platformId, version), artifactName(platformId, version, 'objects')];
  }
  return releaseAssets(platformId, version);
}

function seedInfo() {
  const status = bootstrapStatus();
  if (!status.targetsMatch) {
    throw new Error(`the checked-in bootstrap seed is corrupt: ${status.detail}\n  run bun tools/bootstrap.mjs verify all on a host with all three seeds`);
  }
  return {
    targetDigestsMatch: status.targetsMatch,
    sourcesMatch: status.sourcesMatch,
    changedSources: status.changed,
    targets: status.targets,
  };
}

function stage0FromSeed() {
  if (process.env.GRAIL_COMPILER) {
    throw new Error('refusing a release build with GRAIL_COMPILER set: releases must start from the checked-in bootstrap seed');
  }
  let stage0;
  try {
    stage0 = buildCompiler();
  } catch (error) {
    throw new Error(`cannot build stage0 from the checked-in bootstrap seed: ${error.message}`);
  }
  const info = inspectBinary(stage0);
  if (info.format !== 'elf') throw new Error(`stage0 ${stage0} is ${info.format}, expected ELF`);
  return {
    path: stage0,
    sha256: sha256(readFileSync(stage0)),
    ...info,
    origin: 'checked-in bootstrap seed (tools/native.mjs buildCompiler)',
  };
}

export function buildPlatform(platformId, options = {}) {
  const target = platformById(platformId);
  if (!PLATFORM_IDS.includes(platformId)) throw new Error(`unknown platform ${platformId}`);
  if (!POLICY[platformId]) throw new Error(`no release policy for ${platformId}`);
  const version = versionOf(options);
  const seed = seedInfo();
  const stage0 = stage0FromSeed();
  const host = hostPlatformId();
  const buildKind = host === target.id ? 'native' : 'cross';
  if (buildKind === 'cross' && host !== 'linux-x86_64' && target.tier === SUPPORTED) {
    throw new Error(`${target.id} is cross-built from linux-x86_64, not ${host}`);
  }
  const outDir = resolve(root, options.out ?? join('dist/release', platformId));
  if (!insideRoot(outDir)) throw new Error(`release output must stay inside the repository (${outDir})`);
  mkdirSync(outDir, { recursive: true });

  const assets = builtAssets(platformId, version);
  for (const name of [...releaseAssets(platformId, version), ...assets, `release-${platformId}.json`]) rmSync(join(outDir, name), { force: true });

  console.log(`release: ${platformId}: stage0 ${relative(root, stage0.path)} (${stage0.sha256.slice(0, 16)}…), building ${buildKind}`);

  let built;
  if (target.os === 'linux') {
    built = buildTarget(platformId, { out: outDir, version, stage0: stage0.path });
    const pkg = createPackage({ platform: platformId, version, compiler: built.artifact, outDir });
    verifyPackage(pkg.artifact, platformId, version);
    if (buildKind === 'native') smokeInstalledPackage(pkg.artifact, platformId, version);
  } else if (target.os === 'macos' && target.tier === SUPPORTED) {
    built = buildMacCompilerObject(target, { outDir, version, stage0: stage0.path });
    const bundle = buildObjectBundle({ platform: platformId, version, outDir, stage0: stage0.path });
    verifyObjectBundle(bundle.artifact, platformId, version);
  } else if (target.os === 'windows') {
    built = buildTarget(platformId, { out: outDir, version, stage0: stage0.path });
    const pkg = createPackage({ platform: platformId, version, compiler: built.artifact, outDir });
    verifyPackage(pkg.artifact, platformId, version);
    const bundle = buildObjectBundle({ platform: platformId, version, outDir, stage0: stage0.path });
    verifyObjectBundle(bundle.artifact, platformId, version);
  } else {
    built = buildObjectBundle({ platform: platformId, version, outDir, stage0: stage0.path });
    verifyObjectBundle(built.artifact, platformId, version);
  }

  for (const name of assets) {
    const path = join(outDir, name);
    if (!existsSync(path)) throw new Error(`${platformId}: expected asset ${name} was not written`);
  }
  const binary = target.os === 'linux' || target.os === 'windows'
    ? inspectBinary(join(outDir, artifactName(platformId, version, 'compiler')))
    : null;
  if (target.os === 'linux' && (binary.format !== 'elf' || binary.arch !== target.arch)) {
    throw new Error(`${platformId}: compiler is ${binary.format}/${binary.arch}, expected elf/${target.arch}`);
  }
  if (target.os === 'windows' && (binary.format !== 'pe' || binary.arch !== target.arch)) {
    throw new Error(`${target.id}: compiler is ${binary.format}/${binary.arch}, expected pe/${target.arch}`);
  }

  const summary = {
    schema: 1,
    kind: 'grail-release-target',
    version,
    commit: gitCommit(),
    platform: target.id,
    os: target.os,
    arch: target.arch,
    triple: target.triple,
    tier: target.tier,
    // A target built where it runs is qualified by that build's own suite; any other supported
    // target becomes runnable when `qualify` records its native run.
    runnable: target.tier === SUPPORTED && (target.os === 'linux' || buildKind === 'native'),
    qualification: null,
    build: {
      kind: buildKind,
      host,
      stage0: {
        origin: stage0.origin,
        path: relative(root, stage0.path),
        sha256: stage0.sha256,
        format: stage0.format,
        arch: stage0.arch,
      },
    },
    seed,
    assets: assets.map(name => ({ name, sha256: sha256(readFileSync(join(outDir, name))), size: statSync(join(outDir, name)).size })),
    verification: {
      structural: POLICY[platformId].verified,
      execution: POLICY[platformId].execution,
      limits: POLICY[platformId].limits,
    },
    runsOn: POLICY[platformId].runsOn,
  };
  writeFileSync(join(outDir, `release-${platformId}.json`), `${JSON.stringify(summary, null, 2)}\n`);
  writeChecksums(outDir);
  console.log(`release: ${platformId}: ${assets.length} assets in ${relative(root, outDir)}`);
  return summary;
}

// macOS: the compiler's Mach-O object and its assembly, from the Linux stage0. The executable is
// linked on macOS (`link`), where Xcode's clang and SDK are.
function buildMacCompilerObject(target, { outDir, version, stage0 }) {
  const work = join(root, '.work/release', target.id);
  mkdirSync(work, { recursive: true });
  const assembly = compileOnly(stage0, targetCompilerInputs(), work, { target: target.compilerTarget, name: 'grail' });
  const object = join(outDir, compilerObjectName(target.id, version));
  assembleObject(assembly, object, target.compilerTarget);
  const info = inspectBinary(object);
  if (info.format !== 'macho' || info.arch !== target.arch) throw new Error(`${target.id}: compiler object is ${info.format}/${info.arch}, expected macho/${target.arch}`);
  writeFileSync(join(outDir, artifactName(target.id, version, 'assembly')), gzipSync(readFileSync(assembly), { level: 9 }));
  return { artifact: object, assembly };
}

function readSummary(directory, platformId) {
  const path = join(directory, `release-${platformId}.json`);
  if (!existsSync(path)) throw new Error(`no release-${platformId}.json in ${directory}; run build first`);
  return { path, summary: JSON.parse(readFileSync(path, 'utf8')) };
}

function writeSummary(directory, path, summary, names) {
  summary.assets = names.map(name => ({ name, sha256: sha256(readFileSync(join(directory, name))), size: statSync(join(directory, name)).size }));
  writeFileSync(path, `${JSON.stringify(summary, null, 2)}\n`);
  writeChecksums(directory);
}

// On macOS: link the compiler object `build` wrote with the system clang (Xcode's SDK), sign it
// ad hoc (an identity replaces the signature in the signing step), package it and run the unpacked
// package once. The summary then lists the published set; `qualify` records the corpus run.
export function linkMacCompiler(platformId, options = {}) {
  const target = platformById(platformId);
  if (target.os !== 'macos' || target.tier !== SUPPORTED) throw new Error(`${platformId} has no linked macOS compiler`);
  if (process.platform !== 'darwin') throw new Error('link runs on macOS, with Xcode clang and the macOS SDK');
  const version = versionOf(options);
  const directory = resolve(root, options.dir ?? join('dist/release', platformId));
  const { path, summary } = readSummary(directory, platformId);
  const object = join(directory, compilerObjectName(platformId, version));
  if (!existsSync(object)) throw new Error(`missing ${basename(object)} in ${directory}`);
  const compiler = join(directory, artifactName(platformId, version, 'compiler'));
  const linked = spawnSync('clang', ['-arch', 'arm64', object, '-o', compiler], { encoding: 'utf8' });
  if (linked.status !== 0) throw new Error(`${platformId}: clang could not link the compiler: ${linked.stderr}`);
  // APPLE_SIGNING_IDENTITY (a Developer ID imported into the runner's keychain) signs with the
  // hardened runtime and a timestamp; without it the signature is ad hoc, which arm64 requires.
  const identity = process.env.APPLE_SIGNING_IDENTITY;
  const signArgs = identity ? ['--force', '--options', 'runtime', '--timestamp', '--sign', identity, compiler] : ['--force', '--sign', '-', compiler];
  const signed = spawnSync('codesign', signArgs, { encoding: 'utf8' });
  if (signed.status !== 0) throw new Error(`${platformId}: codesign failed: ${signed.stderr}`);
  const checked = spawnSync('codesign', ['--verify', '--strict', compiler], { encoding: 'utf8' });
  if (checked.status !== 0) throw new Error(`${platformId}: the signature does not verify: ${checked.stderr}`);
  chmodSync(compiler, 0o755);
  const binary = inspectBinary(compiler);
  if (binary.format !== 'macho' || binary.arch !== target.arch) throw new Error(`${platformId}: linked compiler is ${binary.format}/${binary.arch}`);
  const manifest = {
    schema: 1, name: 'grail', version, platform: platformId, target: target.triple, compilerTarget: target.compilerTarget,
    tier: target.tier, commit: gitCommit(), binary, linkedOn: { os: 'macos', clang: spawnSync('clang', ['--version'], { encoding: 'utf8' }).stdout.split('\n')[0] },
    stage0: summary.build.stage0, object: { name: basename(object), sha256: sha256(readFileSync(object)) },
  };
  writeFileSync(`${compiler}.build.json`, `${JSON.stringify(manifest, null, 2)}\n`);
  const pkg = createPackage({ platform: platformId, version, compiler, outDir: directory });
  verifyPackage(pkg.artifact, platformId, version);
  smokeInstalledPackage(pkg.artifact, platformId, version);
  rmSync(object, { force: true });
  summary.build.linked = manifest.linkedOn;
  summary.signing = identity ? { kind: 'developer-id', identity } : { kind: 'ad-hoc' };
  writeSummary(directory, path, summary, releaseAssets(platformId, version));
  console.log(`release: ${platformId}: linked, signed ad hoc and packaged in ${relative(root, directory)}`);
  return summary;
}

// After a signing step replaced the shipped compiler's bytes (signtool on Windows): the toolchain
// archive is rebuilt around the signed binary, so the archive and the raw image carry one signature.
export function repackageRelease(platformId, options = {}) {
  const target = platformById(platformId);
  const version = versionOf(options);
  const directory = resolve(root, options.dir ?? join('dist/release', platformId));
  const { path, summary } = readSummary(directory, platformId);
  const compiler = join(directory, artifactName(platformId, version, 'compiler'));
  const pkg = createPackage({ platform: platformId, version, compiler, outDir: directory });
  verifyPackage(pkg.artifact, platformId, version);
  if (options.signed) summary.signing = { kind: target.signing.kind, signed: true };
  writeSummary(directory, path, summary, summary.assets.map(asset => asset.name));
  console.log(`release: ${platformId}: repackaged around ${basename(compiler)}`);
  return summary;
}

// Records that the shipped compiler ran its native corpus on a hosted runner of its own OS, which
// is what makes a cross-built supported target runnable. `evidence` is the corpus summary line.
export function qualifyRelease(platformId, options = {}) {
  const target = platformById(platformId);
  if (target.tier !== SUPPORTED) throw new Error(`${platformId} is ${target.tier}; only supported targets are qualified`);
  const directory = resolve(root, options.dir ?? join('dist/release', platformId));
  const { path, summary } = readSummary(directory, platformId);
  // One summary line per corpus part, joined with `;`: every part has to be clean.
  const evidence = String(options.evidence ?? '').trim();
  const parts = evidence.split(';').map(part => part.trim()).filter(Boolean);
  const clean = new RegExp(`^${platformId}: passed [1-9]\\d* failed 0\\b`);
  if (parts.length === 0 || !parts.every(part => clean.test(part))) {
    throw new Error(`${platformId}: qualification needs a clean corpus summary per part ("${platformId}: passed N failed 0"), got ${JSON.stringify(evidence)}`);
  }
  summary.runnable = true;
  summary.qualification = { runner: options.runner ?? process.env.RUNNER_NAME ?? null, os: process.platform, arch: process.arch, evidence, at: new Date().toISOString() };
  writeSummary(directory, path, summary, summary.assets.map(asset => asset.name));
  console.log(`release: ${platformId}: qualified (${evidence})`);
  return summary;
}

function walkFiles(directory, found = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === 'upload') continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walkFiles(path, found);
    else if (entry.isFile()) found.push(path);
  }
  return found;
}

function readSummaries(directory) {
  const summaries = new Map();
  for (const path of walkFiles(directory)) {
    const match = basename(path).match(/^release-(.+)\.json$/);
    if (!match || !PLATFORM_IDS.includes(match[1])) continue;
    const summary = JSON.parse(readFileSync(path, 'utf8'));
    if (summary.kind !== 'grail-release-target') throw new Error(`${path}: not a release target summary`);
    if (summaries.has(summary.platform)) throw new Error(`duplicate release summary for ${summary.platform}`);
    summaries.set(summary.platform, { summary, path });
  }
  return summaries;
}

function gapList(summaries, version) {
  const gaps = [
    'macOS x86-64 artifacts are static-checked Mach-O object bundles only; no Intel Mac compiler executable is published.',
    'RISC-V 64 is cross-built and smoke-checked under qemu; it is not executed on RISC-V hardware by this release lane.',
    'Artifacts are unsigned by default. `bun tools/ci.mjs sign` prints the GPG, Authenticode and codesign/notary commands; signing runs only when the credentials and `RELEASE_SIGNING=true` are configured.',
  ];
  const stale = [...summaries.values()].find(({ summary }) => summary.seed && summary.seed.sourcesMatch === false);
  if (stale) {
    gaps.push('The checked-in bootstrap seed predates the compiler sources at this commit. Every build here proves that seed can compile the tree, but `bun tools/ci.mjs preflight` reports it as stale until `bun tools/bootstrap.mjs update all` is run on a host with all three seeds. `release.json` records the seed and source digests.');
  }
  return gaps;
}

function releaseReadme(version, commit, summaries, gaps) {
  const rows = PLATFORMS.filter(platform => summaries.has(platform.id)).map(platform => {
    const { summary } = summaries.get(platform.id);
    const names = summary.assets.map(asset => `\`${asset.name}\``).join('<br>');
    return `| ${names} | ${summary.runsOn} | ${summary.build.kind} on ${summary.build.host} | ${summary.verification.structural} | ${summary.verification.execution} |`;
  });
  return [
    `# Grail ${version} release artifacts`,
    '',
    `Built from commit \`${commit}\` on tag \`v${version}\`.`,
    '',
    'Verify every download with:',
    '',
    '```sh',
    'sha256sum -c SHA256SUMS',
    '```',
    '',
    '## What each artifact runs on',
    '',
    '| Artifacts | Runs on | Built | Verified here | Execution evidence |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
    '## Not covered by this release',
    '',
    ...gaps.map(gap => `- ${gap}`),
    '',
    '## How it was built',
    '',
    'Every artifact starts from the checked-in bootstrap seed in `compiler/bootstrap/`.',
    'Release builds refuse `GRAIL_COMPILER`, so no development compiler is needed or accepted;',
    'only the runner toolchain (Bun, Clang, LLD and the LLVM inspection tools) is installed.',
    'Per-target stage0 and source digests are recorded in `release.json`.',
    '',
    '```sh',
    'git checkout v' + version,
    'GRAIL_VERSION=' + version + ' bun tools/release.mjs dry-run --out dist/release',
    'GRAIL_VERSION=' + version + ' bun tools/release.mjs assemble --dir dist/release --out dist/release/upload',
    'bun tools/release.mjs verify --dir dist/release/upload',
    '```',
    '',
    'The release workflow runs the same `build`, `assemble` and `verify` commands, then attaches',
    'this file, `SHA256SUMS` and `release.json` to the GitHub release.',
    '',
  ].join('\n');
}

export function assembleRelease(options = {}) {
  const directory = resolve(root, options.dir ?? 'dist/release');
  if (!insideRoot(directory)) throw new Error(`release staging dir must stay inside the repository (${directory})`);
  if (!existsSync(directory)) throw new Error(`no release staging directory at ${directory}`);
  const version = versionOf(options);
  const summaries = readSummaries(directory);
  const missing = PLATFORMS.filter(platform => !summaries.has(platform.id)).map(platform => platform.id);
  if (missing.length) throw new Error(`release is missing built targets: ${missing.join(', ')}`);
  for (const { summary, path } of summaries.values()) {
    if (summary.version !== version) throw new Error(`${path}: version ${summary.version}, expected ${version}`);
    if (summary.commit !== gitCommit()) throw new Error(`${path}: commit ${summary.commit}, expected ${gitCommit()}`);
  }

  const outDir = resolve(root, options.out ?? join(directory, 'upload'));
  if (!insideRoot(outDir) || outDir === root) throw new Error(`release output must stay inside the repository (${outDir})`);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const copied = new Map();
  const platforms = [];
  for (const platform of PLATFORMS) {
    const entry = summaries.get(platform.id);
    if (!entry) continue;
    const { summary, path } = entry;
    for (const asset of summary.assets) {
      const source = join(dirname(path), asset.name);
      if (!existsSync(source)) throw new Error(`${platform.id}: missing asset ${source}`);
      const digest = sha256(readFileSync(source));
      if (digest !== asset.sha256) throw new Error(`${platform.id}: ${asset.name} digest ${digest}, expected ${asset.sha256}`);
      const target = join(outDir, asset.name);
      if (copied.has(asset.name)) {
        if (copied.get(asset.name) !== digest) throw new Error(`asset name collision with different bytes: ${asset.name}`);
      } else {
        copyFileSync(source, target);
        copied.set(asset.name, digest);
      }
    }
    platforms.push({
      platform: summary.platform,
      tier: summary.tier,
      runnable: summary.runnable,
      target: summary.triple,
      build: summary.build,
      assets: summary.assets,
      verification: summary.verification,
      qualification: summary.qualification ?? null,
      signing: summary.signing ?? null,
      seed: summary.seed,
    });
  }

  const names = readdirSync(outDir).sort();
  const sums = names.map(name => `${sha256(readFileSync(join(outDir, name)))}  ${name}`);
  writeFileSync(join(outDir, 'SHA256SUMS'), `${sums.join('\n')}\n`);

  const gaps = gapList(summaries, version);
  const commit = gitCommit();
  writeFileSync(join(outDir, 'RELEASE-README.md'), releaseReadme(version, commit, summaries, gaps));
  const release = {
    schema: 1,
    kind: 'grail-release',
    name: 'grail',
    version,
    commit,
    assets: names.map(name => ({ name, sha256: sha256(readFileSync(join(outDir, name))), size: statSync(join(outDir, name)).size })),
    platforms,
    notCovered: gaps,
  };
  writeFileSync(join(outDir, 'release.json'), `${JSON.stringify(release, null, 2)}\n`);
  console.log(`release: assembled ${names.length} assets for ${version} in ${relative(root, outDir)}`);
  return release;
}

export function verifyRelease(options = {}) {
  const directory = resolve(root, options.dir ?? 'dist/release/upload');
  if (!existsSync(join(directory, 'SHA256SUMS'))) throw new Error(`no SHA256SUMS in ${directory}`);
  if (!existsSync(join(directory, 'release.json'))) throw new Error(`no release.json in ${directory}`);
  if (!existsSync(join(directory, 'RELEASE-README.md'))) throw new Error(`no RELEASE-README.md in ${directory}`);
  const release = JSON.parse(readFileSync(join(directory, 'release.json'), 'utf8'));
  const version = versionOf(options);
  if (release.version !== version) throw new Error(`release.json says ${release.version}, expected ${version}`);
  if (release.commit !== gitCommit()) throw new Error(`release.json says commit ${release.commit}, expected ${gitCommit()}`);

  const allowed = new Set([...release.assets.map(asset => asset.name), 'SHA256SUMS', 'RELEASE-README.md', 'release.json']);
  for (const entry of readdirSync(directory)) {
    // A detached GPG signature (publish, when signing is configured) belongs to one asset.
    if (entry.endsWith('.asc') && release.assets.some(asset => `${asset.name}.asc` === entry)) continue;
    if (!allowed.has(entry)) throw new Error(`unexpected file in release output: ${entry}`);
  }
  const sums = new Map(readFileSync(join(directory, 'SHA256SUMS'), 'utf8').trim().split('\n').filter(Boolean)
    .map(line => {
      const match = line.match(/^([0-9a-f]{64})  (.+)$/);
      if (!match) throw new Error(`malformed SHA256SUMS line: ${line}`);
      return [match[2], match[1]];
    }));
  for (const asset of release.assets) {
    if (!existsSync(join(directory, asset.name))) throw new Error(`missing release asset ${asset.name}`);
    const digest = sha256(readFileSync(join(directory, asset.name)));
    if (digest !== asset.sha256) throw new Error(`${asset.name}: digest ${digest}, expected ${asset.sha256}`);
    if (sums.get(asset.name) !== asset.sha256) throw new Error(`${asset.name}: SHA256SUMS entry does not match release.json`);
  }
  if (sums.size !== release.assets.length) throw new Error('SHA256SUMS does not list every release asset');

  const covered = new Set(release.platforms.map(entry => entry.platform));
  const expected = PLATFORM_IDS;
  for (const id of expected) if (!covered.has(id)) throw new Error(`release does not cover ${id}`);

  const readme = readFileSync(join(directory, 'RELEASE-README.md'), 'utf8');
  for (const id of PLATFORM_IDS) {
    if (!readme.includes(id) && !release.notCovered.some(gap => gap.includes(id))) {
      throw new Error(`RELEASE-README.md does not mention ${id}`);
    }
  }
  const pending = [];
  for (const entry of release.platforms) {
    const target = platformById(entry.platform);
    if (target.tier === BUILD_ONLY && entry.runnable) throw new Error(`${entry.platform} is build-only but marked runnable`);
    // A local dry run cannot reach the Windows and macOS runners: it reports what is still to be
    // qualified there instead of failing on it.
    const unqualified = target.tier === SUPPORTED && target.os !== 'linux' && !entry.qualification;
    if (unqualified && options.local) {
      pending.push(entry.platform);
      continue;
    }
    if (target.tier === SUPPORTED && !entry.runnable) throw new Error(`${entry.platform} is supported but not marked runnable`);
    if (unqualified) throw new Error(`${entry.platform} has no native qualification run recorded (release.mjs qualify)`);
    if (target.tier === BUILD_ONLY && target.os === 'macos' && entry.assets.some(asset => /(^|\/)bin\/grail$|-compiler(\.s\.gz|\.build\.json)?$|\.dylib$/.test(asset.name))) {
      throw new Error(`${entry.platform} bundle must not contain a compiler or dylib`);
    }
    if (entry.assets.some(asset => asset.name.endsWith('-compiler.o'))) throw new Error(`${entry.platform}: the unlinked compiler object is not a release asset`);

  }
  const result = {
    ok: true,
    version,
    commit: release.commit,
    assets: release.assets.length,
    platforms: release.platforms.map(entry => ({ platform: entry.platform, tier: entry.tier, runnable: entry.runnable })),
    notCovered: release.notCovered.length,
    pendingNativeQualification: pending,
  };
  console.log(JSON.stringify(result, null, 2));
  return result;
}

// Unpack the archive a user downloads and build and run a program with it, with an empty HOME so
// nothing from a development tree or build store can stand in for a missing packaged file. The
// layout check alone missed a package without the platform module the compiler loads.
export function smokeInstalledPackage(artifact, platformId, version) {
  const work = mkdtempSync(join(tmpdir(), 'grail-package-smoke-'));
  try {
    // bsdtar (macOS, Windows) reads zip as well as tar.gz.
    const unpack = spawnSync('tar', ['-xf', artifact, '-C', work], { encoding: 'utf8' });
    if (unpack.status !== 0) throw new Error(`${platformId}: cannot unpack ${basename(artifact)}: ${unpack.stderr}`);
    const grail = join(work, `grail-${version}-${platformId}`, 'bin', `grail${platformById(platformId).executableSuffix}`);
    const program = join(work, 'hello.grl');
    writeFileSync(program, 'fn main() { println("package smoke ok"); }\n');
    const home = join(work, 'home');
    mkdirSync(home);
    const env = { ...process.env, HOME: home, XDG_CACHE_HOME: join(home, '.cache') };
    delete env.GRAIL_HOME;
    const result = spawnSync(grail, ['run', program], { cwd: work, encoding: 'utf8', env, timeout: 600_000 });
    if (result.status !== 0 || !result.stdout.includes('package smoke ok')) {
      throw new Error(`${platformId}: the unpacked package cannot build and run a program (exit ${result.status})\n${result.stdout}${result.stderr}`);
    }
    console.log(`release: ${platformId}: unpacked package builds and runs a program`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

export function dryRun(options = {}) {
  const version = versionOf(options);
  const base = resolve(root, options.out ?? 'dist/release');
  if (!insideRoot(base)) throw new Error(`dry-run output must stay inside the repository (${base})`);
  const summaries = [];
  for (const platform of PLATFORMS) {
    summaries.push(buildPlatform(platform.id, { version, out: join(base, platform.id) }));
  }
  const release = assembleRelease({ version, dir: base, out: join(base, 'upload') });
  const verified = verifyRelease({ version, dir: join(base, 'upload'), local: true });
  console.log(`release: dry run complete for ${version}: ${release.assets.length} assets, ${summaries.length} targets, verification ${verified.ok ? 'passed' : 'failed'}`);
  console.log('release: execution suites are not run by dry-run; the tag workflow runs them on the release runners.');
  return { version, targets: summaries.map(summary => summary.platform), assets: release.assets.map(asset => asset.name), verified: verified.ok };
}

function tagVersion(tag) {
  const match = String(tag).match(/^v(.+)$/);
  if (!match) throw new Error(`release tags are vMAJOR.MINOR.PATCH[-PRERELEASE], got ${JSON.stringify(tag)}`);
  const version = normalizeVersion(match[1]);
  const declared = normalizeVersion(readFileSync(join(root, 'VERSION'), 'utf8'));
  if (version !== declared) throw new Error(`tag ${tag} does not match VERSION ${declared}; bump VERSION before tagging`);
  return version;
}

function run(argv) {
  const options = parse(argv);
  const command = options._[0] ?? 'help';
  if (command === 'help' || options.help) {
    console.log(`usage: bun tools/release.mjs <command> [options]

  version --tag vX.Y.Z           validate a release tag against VERSION
  seed [--require-fresh]          report the seed; fail when it predates the compiler sources
  build --platform ID [--out DIR] build one target's release assets from the seed
  link --platform ID --dir DIR    (macOS) link, sign and package the compiler object
  repackage --platform ID --dir DIR [--signed]  rebuild the archive around a re-signed compiler
  qualify --platform ID --dir DIR --evidence TEXT  record the native corpus run
  assemble --dir DIR [--out DIR]  merge built targets, write SHA256SUMS and the README
  verify --dir DIR                recompute checksums and check every published claim
  dry-run [--out DIR]             build every locally buildable target, assemble, verify

GRAIL_VERSION overrides VERSION. GRAIL_COMPILER is refused: releases start from
the checked-in compiler/bootstrap seed.`);
    return EXIT.ok;
  }
  if (command === 'version') {
    console.log(tagVersion(options.tag ?? ''));
    return EXIT.ok;
  }
  if (command === 'seed') {
    const info = seedInfo();
    console.log(JSON.stringify(info, null, 2));
    if (options['require-fresh'] && !info.sourcesMatch) {
      throw new Error(`the checked-in bootstrap seed predates the compiler sources (${info.changedSources.join(', ')}); reseed (bun tools/bootstrap.mjs update all, or tools/reseed.sh) before tagging`);
    }
    return EXIT.ok;
  }
  if (command === 'link') {
    linkMacCompiler(options.platform ?? 'macos-aarch64', options);
    return EXIT.ok;
  }
  if (command === 'repackage') {
    if (!options.platform) throw new Error('repackage needs --platform ID');
    repackageRelease(options.platform, options);
    return EXIT.ok;
  }
  if (command === 'qualify') {
    if (!options.platform) throw new Error('qualify needs --platform ID');
    qualifyRelease(options.platform, options);
    return EXIT.ok;
  }
  if (command === 'build') {
    if (!options.platform) throw new Error('build needs --platform ID');
    buildPlatform(options.platform, options);
    return EXIT.ok;
  }
  if (command === 'assemble') {
    assembleRelease(options);
    return EXIT.ok;
  }
  if (command === 'verify') {
    verifyRelease(options);
    return EXIT.ok;
  }
  if (command === 'dry-run') {
    dryRun(options);
    return EXIT.ok;
  }
  throw new Error(`unknown command ${command}; run bun tools/release.mjs help`);
}

if (import.meta.main) {
  try {
    process.exit(run(process.argv.slice(2)));
  } catch (error) {
    console.error(`release: ${error.message}`);
    process.exit(EXIT.failed);
  }
}
