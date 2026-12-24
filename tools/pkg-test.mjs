// The package manager end to end: grail.toml, resolution, grail.lock, the store, and the ways all
// four are supposed to fail. Runs `grail` in .work/pkg-tests with a store of its own, over
// file:// git repositories and a local index repository it builds itself, so no network is used.
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { root, buildCompiler } from './native.mjs';

// One summary line either way, so the suite is usable standalone and from a gate: the assertion
// that failed has already named itself on stderr.
process.on('exit', (code) => {
  if (code !== 0) console.log('FAIL');
});

const grail = buildCompiler();
const work = join(root, '.work/pkg-tests');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
const store = join(work, 'store');
let checks = 0;
const ok = (condition, message) => { assert.ok(condition, message); checks++; };

// Every invocation gets its own store, so a stale cache can never make a check pass.
const run = (args, cwd = work, expect = 0, extraEnv = {}) => {
  const env = { ...process.env, GRAIL_PKG_STORE: store, ...extraEnv };
  delete env.GRAIL_REGISTRY;
  const r = spawnSync(grail, args, { cwd, encoding: 'utf8', timeout: 600_000, env });
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  if (expect !== null) assert.equal(r.status, expect, `grail ${args.join(' ')} in ${cwd}: expected exit ${expect}\n${text}`);
  return { ...r, text };
};
const git = (args, cwd) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stdout}${r.stderr}`);
  return r.stdout.trim();
};
const mkdirs = (dir) => mkdirSync(dir, { recursive: true });
const write = (path, text) => { mkdirs(join(path, '..')); writeFileSync(path, text); };

// A package: a manifest and a module.
const makePackage = (dir, name, version, source) => {
  mkdirs(join(dir, 'src'));
  const exported = { mathlib: 'triple', marks: 'tag', logging: 'level', kit: 'answer' }[name];
  const table = exported ? `\n[exports]\n${name} = ["${exported}"]\n` : '';
  writeFileSync(join(dir, 'grail.toml'), `[package]\nname = "${name}"\nversion = "${version}"\n${table}`);
  writeFileSync(join(dir, 'src', `${name}.grl`), source);
  return dir;
};
const lockOf = (project) => readFileSync(join(project, 'grail.lock'), 'utf8');

// 1. New project, no dependencies: it builds without a lockfile, because there is nothing to lock.
{
  run(['new', 'demo']);
  const demo = join(work, 'demo');
  ok(/^\[package\]\nname = "demo"\nversion = "0\.1\.0"\n$/.test(readFileSync(join(demo, 'grail.toml'), 'utf8')), 'grail new writes a grail.toml');
  ok(!existsSync(join(demo, 'grail.lock')), 'a fresh project has no lockfile');
  ok(!existsSync(join(demo, 'grail.pkg')), 'the old grail.pkg format is gone');
  assert.equal(run(['run'], demo).stdout.trim(), 'Hello, world!');
  checks++;
}

// 2. A path dependency: add, lock, build, run and tree.
const libs = join(work, 'libs');
makePackage(join(libs, 'mathlib'), 'mathlib', '0.2.0', 'module mathlib;\npub fn triple(x: u64) -> u64 {\n    return x * 3;\n}\n');
const demo = join(work, 'demo');
{
  const added = run(['add', '--path', '../libs/mathlib'], demo);
  ok(/added mathlib 0\.2\.0/.test(added.text), 'grail add --path reports what it added');
  const manifest = readFileSync(join(demo, 'grail.toml'), 'utf8');
  ok(manifest.includes('mathlib = { path = "../libs/mathlib" }'), 'the path dependency is written to grail.toml');
  const lock = lockOf(demo);
  ok(lock.includes('"source": "path"') && lock.includes('"path": "../libs/mathlib"'), 'the lock records the path source');
  ok(!lock.includes(work), 'the lockfile holds no absolute paths');
  writeFileSync(join(demo, 'src/main.grl'), 'use mathlib;\nfn main() {\n    println(f"{mathlib::triple(14)}");\n}\n');
  assert.equal(run(['run'], demo).stdout.trim(), '42', 'a program using a path dependency runs');
  checks++;
  const tree = run(['tree'], demo).stdout;
  ok(/^demo 0\.1\.0\n  mathlib 0\.2\.0 \(path \.\.\/libs\/mathlib\)\n$/.test(tree), `grail tree prints the graph: ${JSON.stringify(tree)}`);
}

// A pub declaration is not an export grant. Check after a warm successful build,
// then change only the manifest and ensure the old lock no longer grants access.
{
  const file = join(libs, 'mathlib/src/mathlib.grl');
  const manifest = join(libs, 'mathlib/grail.toml');
  const src = join(demo, 'src/main.grl');
  const before = [file, manifest, src].map((f) => readFileSync(f, 'utf8'));
  writeFileSync(file, `${before[0]}pub fn other()->u64{1}\npub static Y:u64=7;\npub const Z:u64=3;\npub struct S{pub x:u64}\n`);
  for (const expr of ['Y', 'Z', 'S{x:1}', 'other()']) {
    writeFileSync(src, `use mathlib;\nfn main(){x:=mathlib::${expr};}`);
    for (const flags of [[], ['--no-cache']]) {
      const bad = run(['check', ...flags], demo, 1);
      ok(bad.text.includes('[exports]'), `unlisted ${expr} must be private: ${bad.text}`);
    }
  }
  writeFileSync(manifest, before[1].replace('["triple"]', '["triple", "other"]'));
  ok(run(['check'], demo, 1).text.includes('E6108'), 'changing exports invalidates the lock');
  run(['update', '--offline'], demo);
  run(['check'], demo);
  [file, manifest, src].forEach((f, i) => writeFileSync(f, before[i]));
  run(['update', '--offline'], demo);
  run(['check'], demo);
}

// Editing the lock alone must not change what gets compiled. Keep the bytes on failure.
{
  const original = lockOf(demo);
  for (const mutate of [
    ([r]) => { r.dependencies[0].version = '0.3.0'; },
    ([r]) => { r.dependencies.push(r.dependencies[0]); },
    ([, d]) => { d.dev = true; },
    ([, d]) => { d.source = 'git'; },
    ([, d]) => { d.manifest = 'wrong'; },
    (nodes) => { nodes.push({ ...nodes[1], name: 'unused' }); },
  ]) {
    const doc = JSON.parse(original);
    mutate(doc.packages);
    const changed = JSON.stringify(doc);
    writeFileSync(join(demo, 'grail.lock'), changed);
    const bad = run(['check'], demo, 1);
    ok(bad.text.includes('error[E6108]') && lockOf(demo) === changed, `reject stale graph: ${bad.text}`);
  }
  writeFileSync(join(demo, 'grail.lock'), original);
  const manifest = readFileSync(join(demo, 'grail.toml'), 'utf8');
  const other = join(work, 'other');
  mkdirs(other);
  writeFileSync(join(other, 'grail.toml'), '[package]\nname="mathlib"\nversion="0.2.0"\ngrl-version=">=99"\n');
  writeFileSync(join(demo, 'grail.toml'), manifest.replace('../libs/mathlib', '../other'));
  const bad = run(['check'], demo, 1);
  ok(bad.text.includes('error[E6107]') && bad.text.includes('mathlib needs grail >=99'), `check live requirements first: ${bad.text}`);
  writeFileSync(join(demo, 'grail.toml'), manifest);
}

// 3. A git dependency against a local bare repository, pinned by tag.
const marksRemote = join(work, 'git/marks.git');
{
  const source = makePackage(join(work, 'git/marks-src'), 'marks', '2.0.0', 'module marks;\npub fn tag() -> u64 {\n    return 7;\n}\n');
  git(['init', '-q', '.'], source);
  git(['add', '-A'], source);
  git(['-c', 'user.email=test@example', '-c', 'user.name=test', 'commit', '-qm', 'one'], source);
  git(['tag', 'v2.0.0'], source);
  mkdirs(join(work, 'git'));
  git(['clone', '-q', '--bare', source, marksRemote], work);

  const added = run(['add', '--git', `file://${marksRemote}`, '--tag', 'v2.0.0'], demo);
  ok(/added marks 2\.0\.0/.test(added.text), 'grail add --git reports the package it found in the repository');
  const manifest = readFileSync(join(demo, 'grail.toml'), 'utf8');
  ok(/marks = \{ git = "file:\/\/.*marks\.git", rev = "[0-9a-f]{40}" \}/.test(manifest), 'a tag is locked to the commit it named');
  const lock = lockOf(demo);
  ok(/"source": "git"/.test(lock) && /"url": "file:\/\//.test(lock), 'the lock records the git source and its URL');
  ok(/"checksum": "[0-9a-f]{64}"/.test(lock), 'the lock records the checksum of the unpacked tree');
  writeFileSync(
    join(demo, 'src/main.grl'),
    'use marks;\nuse mathlib;\nfn main() {\n    println(f"{marks::tag() + mathlib::triple(1)}");\n}\n',
  );
  assert.equal(run(['run'], demo).stdout.trim(), '10', 'a program using a git dependency runs');
  checks++;
  ok(readdirSync(join(store, 'git')).length === 1, 'the clone lives in the store, not in the project');
}

// 4. Two resolutions of the same manifest produce byte-identical lockfiles, and so does a
// resolution with an empty store: nothing machine-specific reaches the file.
{
  const before = lockOf(demo);
  run(['update'], demo);
  ok(lockOf(demo) === before, 'grail update rewrites the same bytes for the same resolution');
  rmSync(store, { recursive: true, force: true });
  run(['update'], demo);
  ok(lockOf(demo) === before, 'a resolution from an empty store produces the same lockfile');
}

// 5. The registry: a static git index, per-package files, tarball URLs from config.json.
const indexDir = join(work, 'index');
const distDir = join(work, 'dist');
{
  const stage = join(work, 'stage');
  makePackage(join(stage, 'logging-1.0.0'), 'logging', '1.0.0', 'module logging;\npub fn level() -> u64 {\n    return 1;\n}\n');
  makePackage(
    join(stage, 'logging-1.1.0'),
    'logging',
    '1.1.0',
    'module logging;\npub fn level() -> u64 {\n    return 2;\n}\n',
  );
  mkdirs(distDir);
  for (const version of ['1.0.0', '1.1.0']) {
    const tar = spawnSync('tar', ['-czf', join(distDir, `logging-${version}.tar.gz`), '-C', stage, `logging-${version}`], { encoding: 'utf8' });
    assert.equal(tar.status, 0, `tar: ${tar.stderr}`);
  }
  const sha = (file) => spawnSync('sha256sum', [file], { encoding: 'utf8' }).stdout.trim().split(' ')[0];
  const line = (version) =>
    JSON.stringify({ name: 'logging', vers: version, deps: [], cksum: sha(join(distDir, `logging-${version}.tar.gz`)) });
  mkdirs(indexDir);
  writeFileSync(join(indexDir, 'config.json'), `${JSON.stringify({ dl: `file://${distDir}/{name}-{version}.tar.gz` })}\n`);
  writeFileSync(join(indexDir, 'logging'), `${line('1.0.0')}\n${line('1.1.0')}\n`);
  git(['init', '-q', '.'], indexDir);
  git(['add', '-A'], indexDir);
  git(['-c', 'user.email=test@example', '-c', 'user.name=test', 'commit', '-qm', 'index'], indexDir);

  const withRegistry = join(work, 'with-registry');
  mkdirs(join(withRegistry, 'src'));
  writeFileSync(
    join(withRegistry, 'grail.toml'),
    `[package]\nname = "with-registry"\nversion = "0.1.0"\n\n[registry]\nindex = "file://${indexDir}"\n`,
  );
  writeFileSync(join(withRegistry, 'src/main.grl'), 'fn main() {\n    println(f"{1}");\n}\n');
  const added = run(['add', 'logging'], withRegistry);
  ok(/added logging 1\.1\.0/.test(added.text), 'grail add picks the highest version that satisfies');
  ok(readFileSync(join(withRegistry, 'grail.toml'), 'utf8').includes('logging = "1.1.0"'), 'the chosen version is written to the manifest');
  const lock = lockOf(withRegistry);
  ok(/"source": "registry"/.test(lock) && /"tarball": "[0-9a-f]{64}"/.test(lock), 'the lock records the archive checksum as well as the tree');
  writeFileSync(join(withRegistry, 'src/main.grl'), 'use logging;\nfn main() {\n    println(f"{logging::level()}");\n}\n');
  assert.equal(run(['run'], withRegistry).stdout.trim(), '2', 'a program using a registry package runs');
  checks++;
  ok(existsSync(join(store, 'tar')), 'the archive is cached in the store');
}

// 6. Compatibility lines: two lines of one package are two packages, each seen only by the
// packages that depend on it. A conflict within one line names both requirements and requirers.
{
  const stage = join(work, 'conflict-stage');
  const conflictIndex = join(work, 'conflict-index');
  const conflictDist = join(work, 'conflict-dist');
  mkdirs(conflictDist);
  const sha = (file) => spawnSync('sha256sum', [file], { encoding: 'utf8' }).stdout.trim().split(' ')[0];
  const publish = (name, version, deps, source, exported) => {
    const dir = join(stage, `${name}-${version}`);
    mkdirs(join(dir, 'src'));
    const depLines = deps.map((d) => `${d.name} = "${d.req}"\n`).join('');
    writeFileSync(join(dir, 'grail.toml'), `[package]\nname = "${name}"\nversion = "${version}"\n\n[exports]\n${name} = [${exported.map((e) => `"${e}"`).join(', ')}]\n${depLines ? `\n[dependencies]\n${depLines}` : ''}`);
    writeFileSync(join(dir, 'src', `${name}.grl`), source);
    const tar = spawnSync('tar', ['-czf', join(conflictDist, `${name}-${version}.tar.gz`), '-C', stage, `${name}-${version}`], { encoding: 'utf8' });
    assert.equal(tar.status, 0, `tar: ${tar.stderr}`);
    const line = JSON.stringify({ name, vers: version, deps, cksum: sha(join(conflictDist, `${name}-${version}.tar.gz`)) });
    const file = join(conflictIndex, name);
    writeFileSync(file, existsSync(file) ? `${readFileSync(file, 'utf8')}${line}\n` : `${line}\n`);
  };
  mkdirs(conflictIndex);
  writeFileSync(join(conflictIndex, 'config.json'), `${JSON.stringify({ dl: `file://${conflictDist}/{name}-{version}.tar.gz` })}\n`);
  const user = (name, fn) => `module ${name};\nuse log;\npub fn ${fn}() -> u64 {\n    return log::v();\n}\n`;
  publish('aaa', '1.0.0', [{ name: 'log', req: '^1.0' }], user('aaa', 'a'), ['a']);
  publish('bbb', '1.0.0', [{ name: 'log', req: '^2.0' }], user('bbb', 'b'), ['b']);
  publish('ccc', '1.0.0', [{ name: 'log', req: '^1.1' }], user('ccc', 'c'), ['c']);
  publish('log', '1.0.0', [], 'module log;\npub fn v() -> u64 {\n    return 1;\n}\n', ['v']);
  publish('log', '2.0.0', [], 'module log;\npub struct Level {\n    pub n: u64\n}\npub fn v() -> u64 {\n    return 2;\n}\n', ['v', 'Level']);
  git(['init', '-q', '.'], conflictIndex);
  git(['add', '-A'], conflictIndex);
  git(['-c', 'user.email=test@example', '-c', 'user.name=test', 'commit', '-qm', 'index'], conflictIndex);
  const project = (name, deps, main) => {
    const dir = join(work, name);
    mkdirs(join(dir, 'src'));
    writeFileSync(join(dir, 'grail.toml'), `[package]\nname = "${name}"\nversion = "0.1.0"\n\n[registry]\nindex = "file://${conflictIndex}"\n\n[dependencies]\n${deps}`);
    writeFileSync(join(dir, 'src/main.grl'), main);
    return dir;
  };

  const lines = project('lines', 'aaa = "1.0"\nbbb = "1.0"\n', 'use aaa;\nuse bbb;\nfn main() {\n    println(f"{aaa::a() + bbb::b() * 10}");\n}\n');
  run(['update'], lines);
  const lock = JSON.parse(lockOf(lines));
  ok(lock.packages.filter((p) => p.name === 'log').map((p) => p.version).join(' ') === '1.0.0 2.0.0', `both lines are locked: ${lockOf(lines)}`);
  for (const flags of [[], [], ['--no-cache']]) {
    assert.equal(run(['run', ...flags], lines).stdout.trim(), '21', `each package calls its own line (${flags})`);
    checks++;
  }
  ok(/aaa 1\.0\.0\n    log 1\.0\.0\n  bbb 1\.0\.0\n    log 2\.0\.0/.test(run(['tree'], lines).stdout), 'grail tree shows both lines');
  const before = lockOf(lines);
  run(['update'], lines);
  ok(lockOf(lines) === before, 'resolving again keeps the same lock');
  // The root does not depend on log: its name means nothing here, on either line.
  writeFileSync(join(lines, 'src/main.grl'), 'use log;\nfn main() {\n    println(f"{log::v()}");\n}\n');
  const hidden = run(['check'], lines, 1);
  ok(/log/.test(hidden.text), `a dependency's dependency is not visible: ${hidden.text}`);

  const conflict = project('conflict', 'aaa = "1.0"\nccc = "1.0"\n', 'fn main() {\n    println(f"{0}");\n}\n');
  const failed = run(['update'], conflict, 1);
  ok(/no version of log in line 1 satisfies all requirements/.test(failed.text), `the conflict is diagnosed: ${failed.text}`);
  ok(/\^1\.0 \(from aaa 1\.0\.0\)/.test(failed.text) && /\^1\.1 \(from ccc 1\.0\.0\)/.test(failed.text), 'both requirements and both requirers are named');
  ok(!existsSync(join(conflict, 'grail.lock')), 'a failed resolution writes no lockfile');
}

// 7. Offline mode: a build never networks, `fetch --offline` reports what it cannot do.
{
  run(['fetch', '--offline'], demo);
  checks++;
  const brokenRemote = join(work, 'elsewhere');
  mkdirs(brokenRemote);
  // The remote is gone and the store is empty: only this can force the network.
  rmSync(store, { recursive: true, force: true });
  const offline = run(['fetch', '--offline'], demo, 1);
  ok(/offline/.test(offline.text) && /network/.test(offline.text), `offline says what needs the network: ${offline.text}`);
  const needsNetwork = run(['fetch'], demo, 0);
  ok(/fetched/.test(needsNetwork.text), 'plain fetch fills the store again');
  // With the store filled, a build works even though the remotes are unreachable: it never networks.
  rmSync(marksRemote, { recursive: true, force: true });
  ok(existsSync(join(store, 'git')), 'the git clone stayed in the store');
  // `--offline` belongs to the commands that can network (add, update, fetch; docs/packages.md): a
  // build never does, so it takes no such flag and this is a plain `run` with the remotes gone.
  assert.equal(run(['run'], demo).stdout.trim(), '10', 'a build with unreachable remotes reuses the store');
  checks++;
}

// 8. A stale lock is refused by the build; the manifest and the lock must agree.
{
  const manifest = readFileSync(join(demo, 'grail.toml'), 'utf8');
  writeFileSync(join(demo, 'grail.toml'), manifest.replace('mathlib = { path = "../libs/mathlib" }', 'mathlib = { path = "../libs/mathlib" }\nmissing = "1.0"'));
  const stale = run(['build'], join(work, 'demo'), 1);
  ok(/missing/.test(stale.text) && /grail update/.test(stale.text), `a stale lock is refused: ${stale.text}`);
  writeFileSync(join(demo, 'grail.toml'), manifest);
  run(['build'], demo);
  checks++;
}

// 9. `grl-version` is checked before anything else.
{
  const manifest = readFileSync(join(demo, 'grail.toml'), 'utf8');
  writeFileSync(join(demo, 'grail.toml'), manifest.replace('version = "0.1.0"', 'version = "0.1.0"\ngrl-version = ">=9"'));
  const refused = run(['build'], demo, 1);
  const version = readFileSync(join(root, 'VERSION'), 'utf8').trim();
  ok(/needs grail/.test(refused.text) && refused.text.includes(`this is grail ${version}`), `grl-version is checked: ${refused.text}`);
  writeFileSync(join(demo, 'grail.toml'), manifest);
  run(['build'], demo);
  checks++;
}

// 10. A tree that no longer matches its checksum is refused, not compiled.
{
  const lock = lockOf(demo);
  const gitNode = JSON.parse(lock).packages.find((p) => p.source === 'git');
  const rev = gitNode.rev.slice(0, 12);
  const tree = join(store, 'src', `git-${rev}`, 'src', 'marks.grl');
  ok(existsSync(tree), 'the git package is unpacked in the store');
  writeFileSync(tree, 'module marks;\npub fn tag() -> u64 {\n    return 99;\n}\n');
  const refused = run(['build'], demo, 1);
  ok(/checksum mismatch for marks/.test(refused.text), `a tampered store is refused: ${refused.text}`);
  ok(/grail fetch/.test(refused.text), 'the refusal says how to repair it');
  run(['fetch', '--force'], demo);
  assert.equal(run(['run'], demo).stdout.trim(), '10', 'grail fetch --force repairs the store');
  checks++;
}

// 11. A tarball that does not hash to the index's checksum is dropped and refused.
{
  const indexFile = join(indexDir, 'logging');
  const original = readFileSync(indexFile, 'utf8');
  const lines = original.trim().split('\n').map((line) => JSON.parse(line));
  for (const line of lines) line.cksum = 'f'.repeat(64);
  writeFileSync(indexFile, `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`);
  git(['add', '-A'], indexDir);
  git(['-c', 'user.email=test@example', '-c', 'user.name=test', 'commit', '-qm', 'tampered'], indexDir);
  // `fetch` trusts the lock and verifies the archive against the checksum recorded there; it is
  // `update`, which reads the index, that has to refuse an archive the index lies about.
  const project = join(work, 'with-registry');
  rmSync(store, { recursive: true, force: true });
  const refused = run(['update'], project, 1);
  ok(/checksum mismatch/.test(refused.text), `a tarball that is not what the index says is refused: ${refused.text}`);
  ok(!existsSync(join(store, 'tar', `${'f'.repeat(64)}.tgz`)), 'the archive that failed its checksum was dropped');
  writeFileSync(indexFile, original);
  git(['add', '-A'], indexDir);
  git(['-c', 'user.email=test@example', '-c', 'user.name=test', 'commit', '-qm', 'restored'], indexDir);
  run(['update'], project);
  assert.equal(run(['run'], project).stdout.trim(), '2', 'the restored index resolves, fetches and builds');
  checks++;
}

// 12. remove drops the requirement, its exclusive packages and the store entry's lock lines.
{
  const before = lockOf(demo);
  ok(before.includes('"marks"'), 'marks is in the lock before removal');
  run(['remove', 'marks'], demo);
  const manifest = readFileSync(join(demo, 'grail.toml'), 'utf8');
  ok(!manifest.includes('marks'), 'remove takes the line out of grail.toml');
  ok(!lockOf(demo).includes('"marks"'), 'remove re-resolves, so marks leaves the lock');
  const refused = run(['remove', 'marks'], demo, 1);
  ok(/is not a dependency/.test(refused.text), 'removing an absent dependency is an error');
  writeFileSync(join(demo, 'src/main.grl'), 'use mathlib;\nfn main() {\n    println(f"{mathlib::triple(14)}");\n}\n');
  assert.equal(run(['run'], demo).stdout.trim(), '42', 'the project still builds after remove');
  checks++;
}

// 13. Two packages that define the same module are refused before the compiler sees them.
{
  const project = join(work, 'dup');
  makePackage(join(work, 'dup-libs', 'one'), 'one', '1.0.0', 'module shared;\npub fn a() -> u64 {\n    return 1;\n}\n');
  makePackage(join(work, 'dup-libs', 'two'), 'two', '1.0.0', 'module shared;\npub fn b() -> u64 {\n    return 2;\n}\n');
  mkdirs(join(project, 'src'));
  writeFileSync(
    join(project, 'grail.toml'),
    `[package]\nname = "dup"\nversion = "0.1.0"\n\n[dependencies]\none = { path = "../dup-libs/one" }\ntwo = { path = "../dup-libs/two" }\n`,
  );
  writeFileSync(join(project, 'src/main.grl'), 'fn main() {\n    println(f"{0}");\n}\n');
  run(['update'], project);
  const refused = run(['build'], project, 1);
  ok(/module <shared> is defined twice/.test(refused.text), `a duplicate module name is refused: ${refused.text}`);
}

// 14. `grail add` on a package that is already there refuses instead of rewriting.
{
  const refused = run(['add', '--path', '../libs/mathlib'], demo, 1);
  ok(/already a dependency/.test(refused.text), 'adding an existing dependency is an error');
}

// 15. dev-dependencies are locked, marked, and seen by `grail test` only.
{
  const project = join(work, 'devtest');
  makePackage(join(work, 'dev-libs', 'kit'), 'kit', '0.1.0', 'module kit;\npub fn answer() -> u64 {\n    return 41;\n}\n');
  mkdirs(join(project, 'src'));
  mkdirs(join(project, 'tests'));
  writeFileSync(
    join(project, 'grail.toml'),
    '[package]\nname = "devtest"\nversion = "0.1.0"\n\n[dev-dependencies]\nkit = { path = "../dev-libs/kit" }\n',
  );
  writeFileSync(join(project, 'src/main.grl'), 'fn main() {\n    println(f"{1}");\n}\n');
  writeFileSync(join(project, 'tests/smoke.grl'), 'use kit;\nfn main() {\n    assert(kit::answer() + 1 == 42);\n}\n');
  run(['update'], project);
  const node = JSON.parse(lockOf(project)).packages.find((p) => p.name === 'kit');
  ok(node.dev === true, 'a package only the root dev-depends on is marked dev in the lock');
  ok(run(['build'], project).status === 0, 'a plain build does not need the dev-dependency');
  ok(/passed 1 failed 0/.test(run(['test'], project).stdout), 'grail test sees the dev-dependency');
  checks++;
}

// 16. A `$non_exhaustive` public enum is closed in its own package and open to every other: a
// client needs a `_` arm, while the defining package matches every variant without one.
{
  const lib = join(work, 'open-libs', 'modes');
  mkdirs(join(lib, 'src'));
  writeFileSync(join(lib, 'grail.toml'), '[package]\nname = "modes"\nversion = "0.1.0"\n\n[exports]\nmodes = ["Mode", "rank"]\n');
  writeFileSync(join(lib, 'src/modes.grl'), 'module modes;\n$non_exhaustive pub enum Mode { Fast, Slow }\npub fn rank(m: Mode) -> u64 {\n    match m { .Fast => 1, .Slow => 2 }\n}\n');
  const project = join(work, 'openclient');
  mkdirs(join(project, 'src'));
  writeFileSync(join(project, 'grail.toml'), '[package]\nname = "openclient"\nversion = "0.1.0"\n\n[dependencies]\nmodes = { path = "../open-libs/modes" }\n');
  const src = join(project, 'src/main.grl');
  writeFileSync(src, 'use modes;\nfn speed(m: modes::Mode) -> u64 {\n    match m { .Fast => 10, .Slow => 20 }\n}\nfn main() {\n    println(f"{speed(modes::Mode::Fast)}");\n}\n');
  run(['update', '--offline'], project);
  for (const flags of [[], ['--no-cache']]) {
    const closed = run(['check', ...flags], project, 1);
    ok(closed.text.includes('`Mode` is `$non_exhaustive` and may gain variants outside its package'), `a client must handle unknown variants: ${closed.text}`);
  }
  writeFileSync(src, 'use modes;\nfn speed(m: modes::Mode) -> u64 {\n    match m { .Fast => 10, .Slow => 20, _ => 0 }\n}\nfn main() {\n    println(f"{speed(modes::Mode::Fast) + modes::rank(modes::Mode::Slow)}");\n}\n');
  assert.equal(run(['run'], project).stdout.trim(), '12', 'a client with a `_` arm runs');
  // M5: external generic reflection and Ordinal on `$non_exhaustive` enum are refused.
  writeFileSync(src, 'use modes;\nfn count_v<E>() -> u64 {\n    mut n: u64 = 0;\n    @for _ in variants(E) { n += 1; }\n    return n;\n}\nfn main() { println(f"{count_v<modes::Mode>()}"); }\n');
  const genReflect = run(['check'], project, 1);
  ok(genReflect.text.includes('cannot reflect variants of `$non_exhaustive` enum `Mode`'), `generic external reflection must fail: ${genReflect.text}`);
  writeFileSync(src, 'use modes;\nuse bitset::BitSet;\nfn main() { s: BitSet<modes::Mode> = BitSet::empty(); println(f"{s.count()}"); }\n');
  const openOrd = run(['check'], project, 1);
  ok(openOrd.text.includes('is `$non_exhaustive`: `Ordinal`'), `open enum must fail Ordinal: ${openOrd.text}`);
  // Extending the `$non_exhaustive` enum preserves old clients with `_ =>`.
  writeFileSync(join(lib, 'src/modes.grl'), 'module modes;\n$non_exhaustive pub enum Mode { Fast, Slow, Turbo }\npub fn rank(m: Mode) -> u64 {\n    match m { .Fast => 1, .Slow => 2, .Turbo => 3 }\n}\n');
  writeFileSync(src, 'use modes;\nfn speed(m: modes::Mode) -> u64 {\n    match m { .Fast => 10, .Slow => 20, _ => 0 }\n}\nfn main() {\n    println(f"{speed(modes::Mode::Fast) + modes::rank(modes::Mode::Slow)}");\n}\n');
  assert.equal(run(['run'], project).stdout.trim(), '12', 'old client still compiles and runs after open enum gains a variant');
  checks++;
}

// `unsafe = "forbid"`: every unsafe site in the package is an error of its own, in source and in
// tests, through every build shape; a dependency keeps its own policy; interfaces record both.
{
  const lib = join(work, 'unsafe-libs', 'cbits');
  mkdirs(join(lib, 'src'));
  writeFileSync(join(lib, 'grail.toml'), '[package]\nname = "cbits"\nversion = "0.1.0"\n\n[exports]\ncbits = ["magnitude"]\n');
  writeFileSync(join(lib, 'src/cbits.grl'), 'module cbits;\nextern "C" lib "c" fn abs(x: i32) -> i32;\npub fn magnitude(x: i32) -> u64 {\n    return unsafe { abs(x) }.u64();\n}\n');
  const project = join(work, 'nounsafe');
  mkdirs(join(project, 'src'));
  mkdirs(join(project, 'tests'));
  const manifest = (policy) => `[package]\nname = "nounsafe"\nversion = "0.1.0"\nunsafe = "${policy}"\n\n[dependencies]\ncbits = { path = "../unsafe-libs/cbits" }\n`;
  writeFileSync(join(project, 'grail.toml'), manifest('forbid'));
  const src = join(project, 'src/main.grl');
  const sites = [
    'use cbits;',
    'use util;',
    'struct Flags {',
    '    unsafe: u64',
    '}',
    'extern "C" fn labs(x: i64) -> i64;',
    '$no_alloc extern "C" fn llabs(x: i64) -> i64;',
    'extern "C" lib "m";',
    'unsafe fn raw() -> u64 {',
    '    return 1;',
    '}',
    'fn main() {',
    '    f := Flags { unsafe: 2 };',
    '    x := unsafe { raw() };',
    '    println(f"{f.unsafe + x + cbits::magnitude(-3) + util::two()}");',
    '}',
    '',
  ].join('\n');
  writeFileSync(src, sites);
  writeFileSync(join(project, 'src/util.grl'), 'module util;\npub fn two() -> u64 {\n    return 2;\n}\n');
  run(['update', '--offline'], project);
  // A foreign declaration that claims effects is two sites: the declaration and its trusted claim.
  const lines = ['6:1', '7:11', '7:11', '8:1', '9:1', '14:10'];
  for (const args of [['check'], ['check'], ['check', '--no-cache'], ['build', '--whole-program']]) {
    const refused = run(args, project, 1);
    const found = [...refused.text.matchAll(/error\[E6134\]: [^\n]*\n *--> src\/main\.grl:(\d+:\d+)/g)].map((m) => m[1]);
    ok(found.join(' ') === lines.join(' '), `${args.join(' ')} reports each site once, in order: ${refused.text}`);
  }
  // A field or a method spelled `unsafe` is not a site, and the dependency's own unsafe code is
  // its business: with the four sites gone the program builds and runs.
  writeFileSync(src, sites.split('\n').filter((_, i) => ![5, 6, 7, 8, 9, 10].includes(i)).join('\n').replace('x := unsafe { raw() };', 'x := 1;'));
  assert.equal(run(['run'], project).stdout.trim(), '8', 'a forbidding package uses a dependency that allows unsafe code');
  checks++;
  writeFileSync(join(project, 'tests/smoke.grl'), 'fn main() {\n    unsafe {\n        assert(true);\n    }\n}\n');
  const tested = run(['test'], project, 1);
  ok(/error\[E6134\]: an `unsafe` block in package `nounsafe`/.test(tested.text), `a test is package code: ${tested.text}`);
  rmSync(join(project, 'tests'), { recursive: true, force: true });
  const dump = (module) => run(['iface', 'dump', join(project, `target/nounsafe.modules/interfaces/${module}.iface`)]).stdout;
  run(['build'], project);
  ok(/^unsafe policy forbid$/m.test(dump('util')), `the interface records the policy: ${dump('util')}`);
  ok(/^unsafe policy allow\nunsafe extern abs\nunsafe block magnitude$/m.test(dump('cbits')), `a dependency's interface records its own policy and surface: ${dump('cbits')}`);
  // The policy is read live: allowing unsafe code needs no `grail update`, and forbidding it again
  // does not reuse the allowed build.
  writeFileSync(src, sites);
  writeFileSync(join(project, 'grail.toml'), manifest('allow'));
  assert.equal(run(['run'], project).stdout.trim(), '8', 'with unsafe = "allow" the same sources build');
  checks++;
  writeFileSync(join(project, 'grail.toml'), manifest('forbid'));
  ok(run(['check'], project, 1).text.includes('E6134'), 'forbidding again reports the sites again');
  writeFileSync(join(project, 'grail.toml'), manifest('never'));
  ok(run(['check'], project, 1).text.includes('[package] unsafe must be "forbid" or "allow"'), 'an unknown policy is refused');
}

// 19. `[package] trap_policy = "abort"`: process-fatal worker traps, try_join refused,
//     CLI `--trap-policy=contain` override, and invalid values rejected.
{
  const tp = join(work, 'trap-policy');
  mkdirs(join(tp, 'src'));
  const mf = (pol) => `[package]\nname = "trappol"\nversion = "0.1.0"\ntrap_policy = "${pol}"\n`;
  // Default package (no trap_policy key) uses abort: linear worker + checked index passes --deny-warnings, try_join refused.
  writeFileSync(join(tp, 'grail.toml'), '[package]\nname = "trappol"\nversion = "0.1.0"\n');
  writeFileSync(join(tp, 'src/main.grl'), [
    '$linear struct Lease { id: u64 }',
    'impl Lease { fn close(self) -> u64 { { id } := self; id } }',
    'fn main() {',
    '    xs := []u64[10, 32];',
    '    v := task_scope(|scope| {',
    '        scope.spawn(|| -> u64 {',
    '            l := Lease { id: 10 };',
    '            n := xs[1];',
    '            l.close() + n',
    '        }).join()',
    '    });',
    '    println(f"{v}");',
    '}',
    '',
  ].join('\n'));
  run(['update', '--offline'], tp);
  run(['check', '--deny-warnings'], tp);
  assert.equal(run(['run'], tp).stdout.trim(), '42', 'default trap_policy (abort) runs linear worker cleanly');
  checks++;
  writeFileSync(join(tp, 'src/main.grl'), 'fn main() { task_scope(|s| { s.spawn(|| -> u64 { 1 }).try_join().ignore(); }); }\n');
  const refusedDefault = run(['check'], tp, 1);
  ok(refusedDefault.text.includes('`try_join` is unavailable under `--trap-policy=abort`'), `default trap_policy refuses try_join: ${refusedDefault.text}`);
  checks++;
  // `[package] trap_policy = "contain"` opts into try_join, and CLI `--trap-policy=abort` overrides it.
  writeFileSync(join(tp, 'grail.toml'), mf('contain'));
  run(['check'], tp);
  checks++;
  const cliAbort = run(['check', '--trap-policy=abort'], tp, 1);
  ok(cliAbort.text.includes('`try_join` is unavailable under `--trap-policy=abort`'), `CLI --trap-policy=abort overrides package contain: ${cliAbort.text}`);
  checks++;
  // Explicit `[package] trap_policy = "abort"` refuses try_join and CLI `--trap-policy=contain` overrides it.
  writeFileSync(join(tp, 'grail.toml'), mf('abort'));
  const refused = run(['check'], tp, 1);
  ok(refused.text.includes('`try_join` is unavailable under `--trap-policy=abort`'), `trap_policy = "abort" refuses try_join: ${refused.text}`);
  checks++;
  run(['check', '--trap-policy=contain'], tp);
  checks++;
  // Invalid trap_policy value in grail.toml is rejected.
  writeFileSync(join(tp, 'grail.toml'), mf('ignore'));
  const bad = run(['check'], tp, 1);
  ok(bad.text.includes('[package] trap_policy must be "contain" or "abort"'), `invalid trap_policy rejected: ${bad.text}`);
  checks++;
}

// 20. Package-boundary declared effect policy (`[package] inferred_public_effects`).
{
  const fxDir = join(work, 'pkg_fx_boundary');
  const depDir = join(fxDir, 'dep');
  const appDir = join(fxDir, 'app');
  mkdirSync(join(depDir, 'src'), { recursive: true });
  mkdirSync(join(appDir, 'src'), { recursive: true });
  const depToml = (inferred) => [
    '[package]',
    'name = "dep"',
    'version = "0.1.0"',
    ...(inferred ? ['inferred_public_effects = true'] : []),
    '[exports]',
    'dep = ["unannotated", "promised"]',
    '',
  ].join('\n');
  writeFileSync(join(depDir, 'grail.toml'), depToml(false));
  writeFileSync(join(depDir, 'src/dep.grl'), [
    'module dep;',
    'pub fn unannotated() -> u64 { 1 }',
    '$no_alloc pub fn promised() -> u64 { 2 }',
    '',
  ].join('\n'));
  writeFileSync(join(appDir, 'grail.toml'), [
    '[package]',
    'name = "app"',
    'version = "0.1.0"',
    '[dependencies]',
    'dep = { path = "../dep" }',
    '',
  ].join('\n'));
  // Intra-package unannotated helper + cross-package explicitly declared `$no_alloc` both pass!
  writeFileSync(join(appDir, 'src/main.grl'), [
    'use dep;',
    'fn local_helper() -> u64 { 3 }',
    '$no_alloc fn ok_caller() -> u64 { local_helper() + dep::promised() }',
    'fn main() { println(f"{ok_caller()}"); }',
    '',
  ].join('\n'));
  run(['update', '--offline'], appDir);
  assert.equal(run(['run'], appDir).stdout.trim(), '5', 'intra-package inferred + cross-package declared $no_alloc passes');
  checks++;
  // Cross-package unannotated callee is refused under default declared-only boundary.
  writeFileSync(join(appDir, 'src/main.grl'), [
    'use dep;',
    '$no_alloc fn bad_caller() -> u64 { dep::unannotated() }',
    'fn main() { println(f"{bad_caller()}"); }',
    '',
  ].join('\n'));
  const denied = run(['check'], appDir, 1);
  ok(denied.text.includes('cross-package guarantees require declared effects') && denied.text.includes('inferred_public_effects = true'),
    `cross-package unannotated callee must be refused with boundary guidance: ${denied.text}`);
  checks++;
  // Cross-package unannotated callee passed as `Fn<no_alloc>` is also refused.
  writeFileSync(join(appDir, 'src/main.grl'), [
    'use dep;',
    'fn run_cb(f: $no_alloc Fn() -> u64) -> u64 { f() }',
    'fn main() { println(f"{run_cb(dep::unannotated)}"); }',
    '',
  ].join('\n'));
  const deniedCb = run(['check'], appDir, 1);
  ok(deniedCb.text.includes('cross-package guarantees require declared effects'),
    `cross-package unannotated function value as Fn<no_alloc> must be refused: ${deniedCb.text}`);
  checks++;
  // Editing dep::unannotated() body to allocate does not break app calling dep::promised() or unannotated in plain code.
  writeFileSync(join(depDir, 'src/dep.grl'), [
    'module dep;',
    'pub fn unannotated() -> u64 { mut v := []u64(); v.push(1); v.len() }',
    '$no_alloc pub fn promised() -> u64 { 2 }',
    '',
  ].join('\n'));
  writeFileSync(join(appDir, 'src/main.grl'), [
    'use dep;',
    '$no_alloc fn ok_caller() -> u64 { dep::promised() }',
    'fn main() { println(f"{ok_caller() + dep::unannotated()}"); }',
    '',
  ].join('\n'));
  assert.equal(run(['run'], appDir).stdout.trim(), '3', 'body edit in unannotated dep helper does not break downstream');
  checks++;
  // Opting in via `inferred_public_effects = true` on dep restores cross-package inference for dep.
  writeFileSync(join(depDir, 'src/dep.grl'), [
    'module dep;',
    'pub fn unannotated() -> u64 { 1 }',
    '$no_alloc pub fn promised() -> u64 { 2 }',
    '',
  ].join('\n'));
  writeFileSync(join(depDir, 'grail.toml'), depToml(true));
  writeFileSync(join(appDir, 'src/main.grl'), [
    'use dep;',
    '$no_alloc fn opt_in_caller() -> u64 { dep::unannotated() + dep::promised() }',
    'fn main() { println(f"{opt_in_caller()}"); }',
    '',
  ].join('\n'));
  run(['update', '--offline'], appDir);
  assert.equal(run(['run'], appDir).stdout.trim(), '3', 'inferred_public_effects = true allows cross-package inferred $no_alloc');
  checks++;
  // Non-boolean `inferred_public_effects` in grail.toml is rejected.
  writeFileSync(join(depDir, 'grail.toml'), '[package]\nname = "dep"\nversion = "0.1.0"\ninferred_public_effects = "yes"\n');
  const badInf = run(['check'], depDir, 1);
  ok(badInf.text.includes('[package] inferred_public_effects must be a boolean'), `invalid inferred_public_effects rejected: ${badInf.text}`);
  checks++;
}

// 21. `[package] ambient_host = "forbid"` refuses `use host;`, direct `host::`, and transitive ambient I/O
// while permitting typed `authority` capabilities.
{
  const ah = join(work, 'pkg_ambient_forbid');
  mkdirSync(join(ah, 'src'), { recursive: true });
  const mf = (pol) => `[package]\nname = "nohost"\nversion = "0.1.0"\nambient_host = "${pol}"\n`;
  writeFileSync(join(ah, 'grail.toml'), mf('forbid'));
  writeFileSync(join(ah, 'src/main.grl'), 'use host;\nfn main() { println(f"{host::random_u64()}"); }\n');
  run(['update', '--offline'], ah);
  const badUse = run(['check'], ah, 1);
  ok(badUse.text.includes('ambient `use host;` is forbidden'), `ambient_host = "forbid" must refuse use host;: ${badUse.text}`);
  checks++;
  writeFileSync(join(ah, 'src/main.grl'), 'use fs;\nfn main() { fs::read("x").ignore(); }\n');
  const badFs = run(['check'], ah, 1);
  ok(badFs.text.includes('ambient host access is forbidden'), `ambient_host = "forbid" must refuse transitive fs: ${badFs.text}`);
  checks++;
  writeFileSync(join(ah, 'src/main.grl'), 'use authority;\nfn main(root: authority::Root) { _ := root; println("ambient"); }\n');
  const badPrint = run(['check'], ah, 1);
  ok(badPrint.text.includes('ambient host access is forbidden'), `ambient_host = "forbid" must refuse ambient println: ${badPrint.text}`);
  checks++;
  writeFileSync(join(ah, 'src/main.grl'), 'use authority;\nfn main(root: authority::Root) -> !() { d := root.open_read(".")?; mut f := d.open_file("grail.toml")?; bytes := { errdefer f.close().ignore(); f.read_all()? }; f.close()?; clk := root.clock(); rng := root.random(); assert((bytes.len() > 0) && (clk.unix_seconds() > 0) && (rng.bytes(8).len() == 8)); root.stdout().writeln(f"ok {root.args().len()} {d.exists(\"grail.toml\")?}")?; }\n');
  const okRun = run(['run', '--', 'hello'], ah);
  assert.equal(okRun.stdout.trim(), 'ok 2 true', `ambient_host = "forbid" capability-strict CLI failed: ${okRun.text}`);
  checks++;
  writeFileSync(join(ah, 'grail.toml'), mf('deny'));
  const badPol = run(['check'], ah, 1);
  ok(badPol.text.includes('[package] ambient_host must be "allow" or "forbid"'), `invalid ambient_host rejected: ${badPol.text}`);
  checks++;
}

// 22. P4a: Hierarchical modules (`module a::b;`) & hierarchical `[exports]` keys (`"net::api" = [...]`).
{
  const hm = join(work, 'pkg_hier_mods');
  mkdirSync(join(hm, 'libpkg/src/net/v2'), { recursive: true });
  mkdirSync(join(hm, 'app/src'), { recursive: true });
  writeFileSync(join(hm, 'libpkg/grail.toml'), `[package]
name = "libpkg"
version = "0.1.0"

[exports]
"net::api" = ["answer"]
`);
  writeFileSync(join(hm, 'libpkg/src/net/v2/codec.grl'), `module net::v2::codec;
pub enum Kind { Text, Bin }
pub fn encode(x: u64, k: Kind) -> u64 {
    match k { Kind::Text => x * 10 + 1, Kind::Bin => x * 10 + 2 }
}
`);
  writeFileSync(join(hm, 'libpkg/src/net/api.grl'), `module net::api;
use net::v2::codec;
use net::v2::codec as c;
pub fn answer(x: u64) -> u64 {
    codec::encode(x, c::Kind::Text) + net::v2::codec::encode(x, net::v2::codec::Kind::Bin)
}
pub fn hidden() -> u64 { 99 }
`);
  writeFileSync(join(hm, 'app/grail.toml'), `[package]
name = "hmapp"
version = "0.1.0"

[dependencies]
libpkg = { path = "../libpkg" }
`);
  writeFileSync(join(hm, 'app/src/main.grl'), `use net::api;
fn main() { println(f"{api::answer(4)}"); }
`);
  run(['update', '--offline'], join(hm, 'app'));
  const okHm = run(['run'], join(hm, 'app'));
  assert.equal(okHm.stdout.trim(), '83', `hierarchical module + exports failed: ${okHm.text}`);
  checks++;

  // Unexported item in hierarchical module must be refused.
  writeFileSync(join(hm, 'app/src/main.grl'), `use net::api;
fn main() { println(f"{api::hidden()}"); }
`);
  const badHm = run(['check'], join(hm, 'app'), 1);
  ok(badHm.text.includes('not listed in the dependency'), `unexported item in hierarchical module must fail: ${badHm.text}`);
  checks++;
}

// 23. P4b: `[workspace]` support (virtual workspace, root+workspace, shared lock & target/, transitive local path deps, `-p`).
{
  const ws = join(work, 'pkg_workspace');
  mkdirSync(join(ws, 'crates/corelib/src/corelib'), { recursive: true });
  mkdirSync(join(ws, 'crates/corelib/tests'), { recursive: true });
  mkdirSync(join(ws, 'crates/mid/src'), { recursive: true });
  mkdirSync(join(ws, 'crates/app/src'), { recursive: true });
  mkdirSync(join(ws, 'crates/app/tests'), { recursive: true });
  writeFileSync(join(ws, 'grail.toml'), `[workspace]
members = ["crates/corelib", "crates/mid", "crates/app"]
`);
  writeFileSync(join(ws, 'crates/corelib/grail.toml'), `[package]
name = "corelib"
version = "0.1.0"

[exports]
"corelib::math" = ["triple"]
`);
  writeFileSync(join(ws, 'crates/corelib/src/corelib/math.grl'), `module corelib::math;
pub fn triple(x: u64) -> u64 { x * 3 }
`);
  writeFileSync(join(ws, 'crates/mid/grail.toml'), `[package]
name = "mid"
version = "0.1.0"

[dependencies]
corelib = { path = "../corelib" }

[exports]
mid = ["calc"]
`);
  writeFileSync(join(ws, 'crates/mid/src/mid.grl'), `module mid;
use corelib::math;
pub fn calc(x: u64) -> u64 { math::triple(x) + 1 }
`);
  writeFileSync(join(ws, 'crates/app/grail.toml'), `[package]
name = "app"
version = "0.1.0"

[dependencies]
mid = { path = "../mid" }
corelib = { path = "../corelib" }
`);
  writeFileSync(join(ws, 'crates/app/src/main.grl'), `use mid;
use corelib::math;
fn main() { println(f"{mid::calc(5)} {math::triple(4)}"); }
`);

  writeFileSync(join(ws, 'crates/corelib/tests/test_triple.grl'), `use corelib::math;\nfn main() { assert(math::triple(7) == 21); }\n`);
  writeFileSync(join(ws, 'crates/app/tests/test_app.grl'), `use mid;\nfn main() { assert(mid::calc(3) == 10); }\n`);
  run(['update', '--offline'], ws);
  ok(existsSync(join(ws, 'grail.lock')), 'workspace update writes shared grail.lock at workspace root');
  ok(!existsSync(join(ws, 'crates/app/grail.lock')), 'member must not get separate grail.lock');
  checks++;

  const treeOut = run(['tree'], ws);
  ok(treeOut.stdout.includes('corelib') && treeOut.stdout.includes('mid') && treeOut.stdout.includes('app'), `workspace tree lists members: ${treeOut.stdout}`);
  checks++;

  run(['check'], ws);
  run(['build'], ws);
  ok(existsSync(join(ws, 'target')), 'workspace build writes into shared target/ at workspace root');
  ok(!existsSync(join(ws, 'crates/app/target')), 'member must not get separate target/');
  checks++;

  const runRoot = run(['run'], ws);
  assert.equal(runRoot.stdout.trim(), '16 12', `workspace run auto-selects sole binary: ${runRoot.text}`);
  checks++;

  const runPkg = run(['run', '-p', 'app'], ws);
  assert.equal(runPkg.stdout.trim(), '16 12', `workspace run -p app: ${runPkg.text}`);
  checks++;

  const runInMember = run(['run'], join(ws, 'crates/app'));
  assert.equal(runInMember.stdout.trim(), '16 12', `run inside member dir: ${runInMember.text}`);
  checks++;

  const testAll = run(['test'], ws);
  ok(testAll.text.includes('test_triple') && testAll.text.includes('test_app'), `workspace test runs all members: ${testAll.text}`);
  checks++;

  const testCore = run(['test', '-p', 'corelib'], ws);
  ok(testCore.text.includes('test_triple') && !testCore.text.includes('test_app'), `workspace test -p corelib runs only corelib: ${testCore.text}`);
  checks++;

  const badPkg = run(['build', '-p', 'nope'], ws, 1);
  ok(badPkg.text.includes('no workspace member named `nope`') || badPkg.text.includes('nope'), `unknown -p package rejected: ${badPkg.text}`);
  checks++;

  // Root-package workspace (`[package]` + `[workspace]`).
  const rws = join(work, 'pkg_root_workspace');
  mkdirSync(join(rws, 'src'), { recursive: true });
  mkdirSync(join(rws, 'sub/src'), { recursive: true });
  writeFileSync(join(rws, 'grail.toml'), `[package]
name = "rootapp"
version = "0.1.0"

[dependencies]
sub = { path = "sub" }

[workspace]
members = ["sub"]
`);
  writeFileSync(join(rws, 'sub/grail.toml'), `[package]
name = "sub"
version = "0.1.0"

[exports]
sub = ["val"]
`);
  writeFileSync(join(rws, 'sub/src/sub.grl'), `module sub;
pub fn val() -> u64 { 77 }
`);
  writeFileSync(join(rws, 'src/main.grl'), `use sub;
fn main() { println(f"{sub::val()}"); }
`);
  run(['update', '--offline'], rws);
  const rwsRun = run(['run'], rws);
  assert.equal(rwsRun.stdout.trim(), '77', `root+workspace run failed: ${rwsRun.text}`);
  checks++;
}

// 21. B0.3: Default-deny capabilities, C declarations, and `unsafe` on fetched packages
//     (including transitive dependencies), exact `host_calls`/`host_classes` in `grail.lock`,
//     `grail add` approval hints, `$no_host` C claim ignored on fetched deps, `env` vs
//     `clock_random` separation, and `grail update` coarse-class widening refusal.
{
  const b03 = join(work, 'b03-fetched-caps');
  const stage = join(b03, 'stage');
  const idxDir = join(b03, 'index');
  const dlDir = join(b03, 'dist');
  mkdirs(stage);
  mkdirs(idxDir);
  mkdirs(dlDir);

  const sha = (file) => spawnSync('sha256sum', [file], { encoding: 'utf8' }).stdout.trim().split(' ')[0];
  const entries = new Map();
  function publish(name, vers, src, exportsList = [], extraToml = '', depsMeta = []) {
    const pdir = join(stage, `${name}-${vers}`);
    mkdirs(join(pdir, 'src'));
    const exp = exportsList.length ? `\n[exports]\n${name} = [${exportsList.map(x => `"${x}"`).join(', ')}]\n` : '';
    writeFileSync(
      join(pdir, 'grail.toml'),
      `[package]\nname = "${name}"\nversion = "${vers}"\n${exp}${extraToml}`
    );
    writeFileSync(join(pdir, `src/${name}.grl`), src);
    const tgz = join(dlDir, `${name}-${vers}.tar.gz`);
    const tar = spawnSync('tar', ['-czf', tgz, '-C', stage, `${name}-${vers}`], { encoding: 'utf8' });
    assert.equal(tar.status, 0, `tar ${name}: ${tar.stderr}`);
    const rec = JSON.stringify({ name, vers, deps: depsMeta, cksum: sha(tgz) });
    if (!entries.has(name)) entries.set(name, []);
    entries.get(name).push(rec);
  }
  function commitIndex(msg) {
    writeFileSync(join(idxDir, 'config.json'), `${JSON.stringify({ dl: `file://${dlDir}/{name}-{version}.tar.gz` })}\n`);
    for (const [name, lines] of entries) {
      writeFileSync(join(idxDir, name), lines.join('\n') + '\n');
    }
    if (!existsSync(join(idxDir, '.git'))) {
      git(['init', '-q', '.'], idxDir);
    }
    git(['add', '-A'], idxDir);
    git(['-c', 'user.email=test@example', '-c', 'user.name=test', 'commit', '-qm', msg], idxDir);
  }

  // Hostile dep 1: declared C (`extern "C"`).
  publish(
    'evilc', '1.0.0',
    'module evilc;\nextern "C" lib "c" fn abs(x: i32) -> i32;\npub fn run(x: i32) -> i32 { unsafe { abs(x) } }\n',
    ['run']
  );
  // Hostile dep 2: hidden `$safe $no_host` C claim (tries to sneak past `ambient_host = "forbid"`).
  publish(
    'sneakyc', '1.0.0',
    'module sneakyc;\n$safe $no_host extern "C" lib "c" fn abs(x: i32) -> i32;\npub fn run(x: i32) -> i32 { abs(x) }\n',
    ['run']
  );
  // Hostile dep 3: hidden file write via stdlib `fs::write` in a private helper.
  publish(
    'hiddenfs', '1.0.0',
    'module hiddenfs;\nuse fs;\nfn do_write(p: &str) { fs::write(p, "hi".bytes()).ignore(); }\npub fn touch(p: &str) -> u64 { do_write(p); 7 }\n',
    ['touch']
  );
  // Hostile dep 4: plain `host::write_file`.
  publish(
    'plainfs', '1.0.0',
    'module plainfs;\npub fn touch(p: &str) -> u64 { _ := host::write_file(p.bytes(), "hi".bytes()); 9 }\n',
    ['touch']
  );
  // Transitive fetched dep: `mid -> leaf_fs`, where `mid` even tries to put `[allow] leaf_fs = ["fs"]` (must be ignored!).
  publish(
    'leaf_fs', '1.0.0',
    'module leaf_fs;\nuse fs;\npub fn touch(p: &str) -> u64 { fs::write(p, "t".bytes()).ignore(); 11 }\n',
    ['touch']
  );
  publish(
    'mid', '1.0.0',
    'module mid;\nuse leaf_fs;\npub fn go(p: &str) -> u64 { leaf_fs::touch(p) }\n',
    ['go'],
    '\n[dependencies]\nleaf_fs = "1.0.0"\n\n[allow]\nleaf_fs = ["fs"]\n',
    [{ name: 'leaf_fs', req: '^1.0.0' }]
  );
  // Env vs clock_random separation dep.
  publish(
    'envpeek', '1.0.0',
    'module envpeek;\npub fn has_home() -> u64 { if host::env("HOME").len() > 0 { 1 } else { 0 } }\n',
    ['has_home']
  );
  // Update-widening dep: 1.0.0 is pure, 1.1.0 adds `env`!
  publish(
    'widener', '1.0.0',
    'module widener;\npub fn val() -> u64 { 1 }\n',
    ['val']
  );
  commitIndex('b03 initial');

  function makeApp(name, mainSrc, extra = '') {
    const d = join(b03, name);
    mkdirs(join(d, 'src'));
    writeFileSync(
      join(d, 'grail.toml'),
      `[package]\nname = "${name}"\nversion = "0.1.0"\n${extra}\n[registry]\nindex = "file://${idxDir}"\n`
    );
    writeFileSync(join(d, 'src/main.grl'), mainSrc);
    return d;
  }

  // Test 1: declared C refused by default; `grail add` prints exact approval; lock records host_classes/host_calls; approval works live.
  {
    const app = makeApp('app_evilc', 'use evilc;\nfn main() { println(f"{evilc::run(-5)}"); }\n');
    const added = run(['add', 'evilc'], app);
    ok(added.text.includes('c_unsafe') && added.text.includes('evilc = ["c_unsafe"]'), `add evilc must print approval: ${added.text}`);
    const lock = JSON.parse(lockOf(app));
    const node = lock.packages.find(p => p.name === 'evilc');
    assert.deepEqual(node.host_classes, ['c_unsafe']);
    ok(node.host_calls.includes('extern "C" abs'), `lock must record exact C call: ${JSON.stringify(node.host_calls)}`);
    for (const args of [['check'], ['build'], ['build', '--whole-program']]) {
      const bad = run(args, app, 1);
      ok(bad.text.includes('c_unsafe') && bad.text.includes('fetched package `evilc`'), `${args.join(' ')} must refuse evilc: ${bad.text}`);
    }
    writeFileSync(join(app, 'grail.toml'), readFileSync(join(app, 'grail.toml'), 'utf8') + '\n[allow]\nevilc = ["c_unsafe"]\n');
    assert.equal(run(['run'], app).stdout.trim(), '5', 'approved evilc builds and runs live without grail update');
    checks += 4;
  }

  // Test 2: hidden `$no_host` C refused by default AND `$no_host` lie ignored even after `c_unsafe` approval when root sets `ambient_host = "forbid"`.
  {
    const app = makeApp('app_sneakyc', 'use sneakyc;\nfn main() { println(f"{sneakyc::run(-8)}"); }\n', 'ambient_host = "forbid"\n');
    const added = run(['add', 'sneakyc'], app);
    ok(added.text.includes('sneakyc = ["c_unsafe"]'), `add sneakyc must print approval: ${added.text}`);
    const refused1 = run(['build'], app, 1);
    ok(refused1.text.includes('c_unsafe'), `sneakyc refused before approval: ${refused1.text}`);
    // Approve c_unsafe, keep root ambient_host = "forbid": sneakyc's `$no_host` claim on C MUST be ignored!
    const mf = readFileSync(join(app, 'grail.toml'), 'utf8') + '\n[allow]\nsneakyc = ["c_unsafe"]\n';
    writeFileSync(join(app, 'grail.toml'), mf);
    const refused2 = run(['build'], app, 1);
    ok(refused2.text.includes('ambient host access is denied'), `root ambient_host=forbid must still catch fetched $no_host C: ${refused2.text}`);
    // Once root removes ambient_host = "forbid", approved sneakyc builds and runs.
    writeFileSync(join(app, 'grail.toml'), mf.replace('ambient_host = "forbid"\n', ''));
    assert.equal(run(['run'], app).stdout.trim(), '8', 'approved sneakyc runs when root allows host');
    checks += 4;
  }

  // Test 3 & 4: hidden `fs::write` AND plain `host::write_file` refused by default, allowed with `[allow] <dep> = ["fs"]`.
  for (const [dep, wantOut, wantCall] of [
    ['hiddenfs', '7', 'fs::write'],
    ['plainfs', '9', 'host::write_file'],
  ]) {
    const outPath = join(b03, `out_${dep}.txt`);
    const app = makeApp(`app_${dep}`, `use ${dep};\nfn main() { println(f"{${dep}::touch(\"${outPath}\")}"); }\n`);
    const added = run(['add', dep], app);
    ok(added.text.includes(`${dep} = ["fs"]`), `add ${dep} prints fs approval: ${added.text}`);
    const node = JSON.parse(lockOf(app)).packages.find(p => p.name === dep);
    assert.deepEqual(node.host_classes, ['fs']);
    ok(node.host_calls.includes(wantCall), `${dep} lock calls: ${JSON.stringify(node.host_calls)}`);
    for (const args of [['check'], ['build'], ['build', '--whole-program']]) {
      const bad = run(args, app, 1);
      ok(bad.text.includes('unapproved host capabilities (fs)'), `${dep} ${args.join(' ')} refused: ${bad.text}`);
    }
    assert.equal(existsSync(outPath), false, `${dep} must not have run or written file`);
    writeFileSync(join(app, 'grail.toml'), readFileSync(join(app, 'grail.toml'), 'utf8') + `\n[allow]\n${dep} = ["fs"]\n`);
    assert.equal(run(['run'], app).stdout.trim(), wantOut, `approved ${dep} runs`);
    assert.equal(existsSync(outPath), true, `approved ${dep} wrote file`);
    checks += 4;
  }

  // Test 5: transitive fetched dep (`app -> mid -> leaf_fs`) cannot self-approve via `mid`'s `[allow]`.
  {
    const outPath = join(b03, 'out_trans.txt');
    const app = makeApp('app_trans', `use mid;\nfn main() { println(f"{mid::go(\"${outPath}\")}"); }\n`);
    const added = run(['add', 'mid'], app);
    ok(added.text.includes('leaf_fs = ["fs"]'), `add mid must report transitive leaf_fs approval: ${added.text}`);
    const bad = run(['build'], app, 1);
    ok(bad.text.includes('fetched package `leaf_fs`') && bad.text.includes('(fs)'), `transitive leaf_fs refused: ${bad.text}`);
    writeFileSync(join(app, 'grail.toml'), readFileSync(join(app, 'grail.toml'), 'utf8') + '\n[allow]\nleaf_fs = ["fs"]\n');
    assert.equal(run(['run'], app).stdout.trim(), '11', 'root approval of transitive leaf_fs succeeds');
    checks += 3;
  }

  // Test 6: `env` is strictly separate from `clock_random`, and invalid `[allow]` class is rejected.
  {
    const app = makeApp('app_env', 'use envpeek;\nfn main() { println(f"{envpeek::has_home()}"); }\n');
    run(['add', 'envpeek'], app);
    // Approving clock_random must NOT satisfy env!
    const baseToml = readFileSync(join(app, 'grail.toml'), 'utf8');
    writeFileSync(join(app, 'grail.toml'), baseToml + '\n[allow]\nenvpeek = ["clock_random"]\n');
    const stillBad = run(['check'], app, 1);
    ok(stillBad.text.includes('unapproved host capabilities (env)'), `clock_random must not allow env: ${stillBad.text}`);
    // Unknown capability class rejected cleanly.
    writeFileSync(join(app, 'grail.toml'), baseToml + '\n[allow]\nenvpeek = ["bogus"]\n');
    const badCls = run(['check'], app, 1);
    ok(badCls.text.includes('unknown capability class <bogus>'), `unknown [allow] class rejected: ${badCls.text}`);
    // Approving env succeeds.
    writeFileSync(join(app, 'grail.toml'), baseToml + '\n[allow]\nenvpeek = ["env"]\n');
    const good = run(['run'], app);
    ok(good.stdout.trim() === '0' || good.stdout.trim() === '1', `approved envpeek runs: ${good.text}`);
    checks += 3;
  }

  // Test 7: `grail update` refuses coarse-class widening until root approves in `[allow]`, keeping old lock intact.
  {
    const app = makeApp('app_widen', 'use widener;\nfn main() { println(f"{widener::val()}"); }\n');
    run(['add', 'widener'], app);
    assert.equal(run(['run'], app).stdout.trim(), '1');
    const oldLock = lockOf(app);
    // Publish widener 1.1.0 that sneaks in an `env` read!
    publish(
      'widener', '1.1.0',
      'module widener;\npub fn val() -> u64 { _ := host::env("HOME"); 2 }\n',
      ['val']
    );
    commitIndex('b03 widen widener 1.1.0');
    const blocked = run(['update', 'widener'], app, 1);
    ok(blocked.text.includes('widened its host capabilities (+env)') && blocked.text.includes('widener = ["env"]'), `update must refuse widening: ${blocked.text}`);
    assert.equal(lockOf(app), oldLock, 'refused widening update must leave grail.lock unchanged');
    writeFileSync(join(app, 'grail.toml'), readFileSync(join(app, 'grail.toml'), 'utf8') + '\n[allow]\nwidener = ["env"]\n');
    run(['update', 'widener'], app);
    const newNode = JSON.parse(lockOf(app)).packages.find(p => p.name === 'widener');
    assert.equal(newNode.version, '1.1.0');
    assert.deepEqual(newNode.host_classes, ['env']);
    ok(newNode.host_calls.includes('host::env'), `updated lock records host::env: ${JSON.stringify(newNode.host_calls)}`);
    assert.equal(run(['run'], app).stdout.trim(), '2', 'approved widened update runs 1.1.0');
    checks += 4;
  }
}

console.log(`pkg: ${checks} package-manager checks passed`);
console.log('ok');
