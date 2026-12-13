#!/usr/bin/env bun
// Pinned Grail toolchains (docs/toolchains.md). An app records the exact Grail commit it builds with
// in `.grail-toolchain`; this checks that commit out as a detached worktree of this repository in a
// shared cache, builds its compiler once and prints where both are:
//
//   bun tools/toolchain.mjs [PROJECT]      the commit in PROJECT/.grail-toolchain (default: .)
//   bun tools/toolchain.mjs --commit REV   any commit this repository has or can fetch from origin
//   bun tools/toolchain.mjs --remove REV   delete that commit's toolchain
//   bun tools/toolchain.mjs --source REV   only check it out: GRAIL_HOME, no compiler
//
//   GRAIL_HOME=<cache>/<sha>
//   GRAIL_BIN=<cache>/<sha>/.work/native/<hash>/grail
//
// The same two lines are kept in <cache>/<sha>.env once the compiler is built, so a build script can
// source that file without running this. <cache> is $GRAIL_TOOLCHAINS, else
// $XDG_CACHE_HOME/grail/toolchains, else ~/.cache/grail/toolchains. Any checkout of the repository
// runs this (the pinned commit need not contain it) and all of them share the cache. Checking out and
// building hold `flock <cache>/<sha>.lock`: concurrent builds of one pin wait for one build and reuse it.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(import.meta.url);
const checkout = resolve(dirname(script), '..');
// A build sources the .env file, so a path in it carries no whitespace, quoting or expansion. Windows
// has no shell consumer, only its own path syntax.
const plainPath = process.platform === 'win32' ? /^[^\r\n"'`$]+$/ : /^[\w./@%+,:-]+$/;

function fail(message) {
  process.stderr.write(`toolchain: ${message}\n`);
  process.exit(1);
}
function status(verb, message) {
  const tty = process.stderr.isTTY && !process.env.NO_COLOR;
  const pad = verb.padStart(12);
  process.stderr.write(`${tty ? `\x1b[1;32m${pad}\x1b[0m` : pad} ${message}\n`);
}
function git(args, cwd = checkout) {
  return spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });
}

function cacheRoot() {
  const root = process.env.GRAIL_TOOLCHAINS
    ? resolve(process.env.GRAIL_TOOLCHAINS)
    : join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'grail/toolchains');
  if (!plainPath.test(root)) fail(`the cache ${JSON.stringify(root)} has whitespace or shell syntax in its path; set GRAIL_TOOLCHAINS`);
  return root;
}

function readPin(project) {
  const path = join(resolve(project), '.grail-toolchain');
  if (!existsSync(path)) fail(`${path} does not exist: write the full Grail commit to build with into it`);
  const text = readFileSync(path, 'utf8');
  if (!/^[0-9a-f]{40}\n?$/.test(text)) fail(`${path} must hold one full 40-character commit hash, not ${JSON.stringify(text.slice(0, 60))}`);
  return text.slice(0, 40);
}

function hasCommit(rev) {
  return git(['rev-parse', '--verify', '--quiet', `${rev}^{commit}`]);
}
// A full hash is taken as written (its commit may still have to be fetched); anything else is resolved.
function commitOf(rev) {
  if (/^[0-9a-f]{40}$/.test(rev)) return rev;
  let found = hasCommit(rev);
  if (found.status !== 0) {
    git(['fetch', '--quiet', 'origin']);
    found = hasCommit(rev);
  }
  if (found.status !== 0) fail(`${rev} names no commit in ${checkout}`);
  return found.stdout.trim();
}

// The .env text when the toolchain is complete: its compiler is still there.
function ready(envFile) {
  if (!existsSync(envFile)) return null;
  const text = readFileSync(envFile, 'utf8');
  const bin = /^GRAIL_BIN=(.*)$/m.exec(text)?.[1];
  return bin && existsSync(bin) ? text : null;
}

// Runs `work` holding the pin's lock: this process re-runs itself under flock(1), and the child,
// which finds the lock it holds named in GRAIL_TOOLCHAIN_LOCK, does the work.
function locked(root, sha, args, work) {
  const lock = join(root, `${sha}.lock`);
  if (process.env.GRAIL_TOOLCHAIN_LOCK === lock) return work();
  mkdirSync(root, { recursive: true });
  const argv = [process.execPath, script, ...args];
  const options = { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', env: { ...process.env, GRAIL_TOOLCHAIN_LOCK: lock } };
  let run = spawnSync('flock', ['-n', '-E', '75', lock, ...argv], options);
  if (run.error?.code === 'ENOENT' && process.platform !== 'linux') {
    // macOS and Windows ship no flock(1): a single owner run there does the work unlocked.
    return work();
  }
  if (run.status === 75) {
    status('Waiting', `for another build of Grail ${sha.slice(0, 12)}`);
    run = spawnSync('flock', [lock, ...argv], options);
  }
  if (run.error) fail(`cannot run flock: ${run.error.message}`);
  if (run.status !== 0) process.exit(run.status ?? 1);
  return run.stdout;
}

// The worktree is exactly the commit: at its top level, on that commit, no tracked file changed.
function pristine(home, sha) {
  const head = git(['rev-parse', '--show-toplevel', 'HEAD'], home);
  if (head.status !== 0) return false;
  const [top, commit] = head.stdout.trim().split('\n');
  // resolve() also turns git's C:/... into C:\... on Windows.
  if (resolve(top) !== resolve(realpathSync(home)) || commit !== sha) return false;
  const changes = git(['status', '--porcelain', '--untracked-files=no'], home);
  return changes.status === 0 && changes.stdout === '';
}

// The pristine worktree of the commit, checked out if it is missing or damaged.
function checkOut(root, sha) {
  const home = join(root, sha);
  if (hasCommit(sha).status !== 0) {
    status('Fetching', `origin for Grail ${sha.slice(0, 12)}`);
    git(['fetch', '--quiet', 'origin']);
    if (hasCommit(sha).status !== 0) fail(`Grail commit ${sha} is neither in ${checkout} nor on its origin`);
  }
  // Another machine fetches a commit through a published branch or tag (a hotfix line is tagged).
  if (git(['for-each-ref', '--count=1', '--contains', sha, 'refs/remotes', 'refs/tags']).stdout.trim() === '') {
    status('Warning', `${sha.slice(0, 12)} is on no remote branch or tag: other machines cannot fetch it`);
  }
  if (existsSync(home) && !pristine(home, sha)) {
    status('Replacing', `${home}: an interrupted or modified checkout`);
    git(['worktree', 'remove', '--force', '--force', home]);
    rmSync(home, { recursive: true, force: true });
  }
  if (!existsSync(home)) {
    status('Checking out', `Grail ${sha.slice(0, 12)} in ${home}`);
    // Locked so worktree cleanups pass it by; forced twice so a registration whose directory was
    // deleted does not block the path.
    const added = git(['worktree', 'add', '--quiet', '--force', '--force', '--detach', '--lock', '--reason', 'pinned Grail toolchain (tools/toolchain.mjs)', home, sha]);
    if (added.status !== 0) fail(`git worktree add ${home} ${sha} failed\n${added.stderr}`);
  }
  return home;
}

function materialize(root, sha) {
  const envFile = join(root, `${sha}.env`);
  const done = ready(envFile);
  if (done) return done;
  rmSync(envFile, { force: true });
  const home = checkOut(root, sha);
  status('Building', `the Grail ${sha.slice(0, 12)} compiler (once for this commit)`);
  // The pin's own tools build it, from its own seed: nothing of the caller's Grail setup applies.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GRAIL_') || name === 'GRAIL_JOBS'));
  const built = spawnSync(process.execPath, [join(home, 'tools/native.mjs'), 'build'], { cwd: home, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 26 });
  const bin = (built.stdout ?? '').trim().split('\n').pop();
  if (built.status !== 0 || !bin || !existsSync(bin) || !statSync(bin).isFile()) {
    fail(`building the compiler of Grail ${sha} failed (${built.error?.message ?? built.signal ?? built.status})`);
  }
  if (!plainPath.test(bin)) fail(`the compiler path ${JSON.stringify(bin)} cannot be sourced`);
  const text = `GRAIL_HOME=${home}\nGRAIL_BIN=${bin}\n`;
  const pending = `${envFile}.${process.pid}`;
  writeFileSync(pending, text);
  renameSync(pending, envFile);
  status('Finished', `Grail ${sha.slice(0, 12)} toolchain`);
  return text;
}

// The .env file goes first, so nothing starts using the worktree while it is deleted. The lock file
// stays: a waiter holds the open file, and a new one beside it would let two builds in at once.
function remove(root, sha) {
  rmSync(join(root, `${sha}.env`), { force: true });
  const home = join(root, sha);
  if (existsSync(home)) {
    git(['worktree', 'remove', '--force', '--force', home]);
    rmSync(home, { recursive: true, force: true });
  }
  status('Removed', `Grail ${sha.slice(0, 12)} toolchain`);
  return '';
}

const args = process.argv.slice(2);
const usage = 'usage: bun tools/toolchain.mjs [PROJECT] | --commit REV | --source REV | --remove REV';
if (args[0] === '-h' || args[0] === '--help') {
  console.log(usage);
  process.exit(0);
}
const root = cacheRoot();
if (args[0] === '--source' && args.length === 2) {
  // Only the sources, for a host whose compiler comes from elsewhere (tools/owner-pass.mjs on macOS
  // and Windows, which cannot build Grail from its Linux seed).
  const sha = commitOf(args[1]);
  const home = locked(root, sha, ['--source', sha], () => `GRAIL_HOME=${checkOut(root, sha)}\n`);
  process.stdout.write(home);
} else if (args[0] === '--remove' && args.length === 2) {
  const sha = commitOf(args[1]);
  locked(root, sha, ['--remove', sha], () => remove(root, sha));
} else if (args[0] === '--commit' && args.length === 2) {
  const sha = commitOf(args[1]);
  process.stdout.write(ready(join(root, `${sha}.env`)) ?? locked(root, sha, ['--commit', sha], () => materialize(root, sha)));
} else if (args.length <= 1 && !args[0]?.startsWith('-')) {
  const sha = readPin(args[0] ?? '.');
  process.stdout.write(ready(join(root, `${sha}.env`)) ?? locked(root, sha, ['--commit', sha], () => materialize(root, sha)));
} else {
  fail(usage);
}
