// tools/toolchain.mjs against a throwaway repository whose `tools/native.mjs build` stands in for the
// compiler build: it logs each run, takes a moment, and prints a compiler path.
import { afterAll, expect, test } from 'bun:test';
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const scratch = mkdtempSync(join(tmpdir(), 'grail-toolchain-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const repo = join(scratch, 'grail');
const cache = join(scratch, 'cache');
const log = join(scratch, 'builds.log');
const project = join(scratch, 'app');
const git = (...args) => spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8' });

mkdirSync(join(repo, 'tools'), { recursive: true });
copyFileSync(join(import.meta.dir, 'toolchain.mjs'), join(repo, 'tools/toolchain.mjs'));
writeFileSync(join(repo, 'tools/native.mjs'), `
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
appendFileSync(${JSON.stringify(log)}, process.cwd() + ' ' + (process.env.GRAIL_HOME ?? '-') + '\\n');
await Bun.sleep(400);
mkdirSync('.work/native/fake', { recursive: true });
writeFileSync('.work/native/fake/grail', '#!/bin/sh\\n', { mode: 0o755 });
console.log(process.cwd() + '/.work/native/fake/grail');
`);
git('init', '-q');
git('config', 'user.name', 'Grail Test');
git('config', 'user.email', 'test@grail.invalid');
git('config', 'commit.gpgsign', 'false');
git('add', '.');
git('commit', '-qm', 'one');
const sha = git('rev-parse', 'HEAD').stdout.trim();
mkdirSync(project);
writeFileSync(join(project, '.grail-toolchain'), `${sha}\n`);

const env = { ...process.env, GRAIL_TOOLCHAINS: cache, GRAIL_HOME: '/caller/grail', GRAIL_TOOLCHAIN_LOCK: '' };
const run = (...args) => spawnSync(process.execPath, [join(repo, 'tools/toolchain.mjs'), ...args], { cwd: project, env, encoding: 'utf8' });
const builds = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []);
const expected = `GRAIL_HOME=${cache}/${sha}\nGRAIL_BIN=${cache}/${sha}/.work/native/fake/grail\n`;

test('concurrent requests for one pin build it once and agree on the result', async () => {
  const runs = Array.from({ length: 4 }, () => new Promise(done => {
    const child = spawn(process.execPath, [join(repo, 'tools/toolchain.mjs')], { cwd: project, env });
    let out = '';
    child.stdout.on('data', chunk => { out += chunk; });
    child.on('close', status => done({ status, out }));
  }));
  for (const { status, out } of await Promise.all(runs)) {
    expect(status).toBe(0);
    expect(out).toBe(expected);
  }
  // Built in the pinned worktree, without the caller's GRAIL_HOME.
  expect(builds()).toEqual([`${cache}/${sha} -`]);
  expect(readFileSync(join(cache, `${sha}.env`), 'utf8')).toBe(expected);
  expect(git('worktree', 'list', '--porcelain').stdout).toContain(`worktree ${cache}/${sha}\nHEAD ${sha}\ndetached\nlocked`);
});

test('a built toolchain is reused, by commit or by pin', () => {
  expect(run('--commit', 'HEAD').stdout).toBe(expected);
  expect(run().stdout).toBe(expected);
  expect(builds().length).toBe(1);
});

test('a modified or deleted checkout is replaced and rebuilt', () => {
  rmSync(join(cache, `${sha}/.work`), { recursive: true });
  writeFileSync(join(cache, `${sha}/tools/native.mjs`), 'process.exit(9);\n');
  let result = run();
  expect(result.status).toBe(0);
  expect(result.stdout).toBe(expected);
  expect(builds().length).toBe(2);
  // Its locked registration outlives a deleted directory.
  rmSync(join(cache, sha), { recursive: true });
  result = run();
  expect(result.status).toBe(0);
  expect(result.stdout).toBe(expected);
  expect(builds().length).toBe(3);
});

test('a pin must be one full commit hash', () => {
  writeFileSync(join(project, '.grail-toolchain'), `${sha.slice(0, 12)}\n`);
  const result = run();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('full 40-character commit hash');
  writeFileSync(join(project, '.grail-toolchain'), `${sha}\n`);
});

test('--remove deletes the toolchain and its registration', () => {
  expect(run('--remove', sha).status).toBe(0);
  expect(existsSync(join(cache, sha))).toBe(false);
  expect(existsSync(join(cache, `${sha}.env`))).toBe(false);
  expect(git('worktree', 'list').stdout).not.toContain(cache);
});
