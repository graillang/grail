#!/usr/bin/env bun
// Writes `Err(...)` around every failure that was returned bare (`return e` from an `E!T` function),
// which the compiler refuses. The compiler itself reports the places, so nothing is guessed:
// under GRAIL_ERR_FIXES=DIR it records each bare failure as `path <tab> start <tab> end` and goes on.
//
//   bun tools/migrate-err.mjs ROOT [--dry-run] -- COMMAND...
//   bun tools/migrate-err.mjs ~/app -- grail check --no-cache src/main.grl
//
// COMMAND is whatever compiles the program, run in ROOT; only .grl files under ROOT are rewritten.
// Code no command compiles (another target's, an uninstantiated template) is not seen: run it once
// per target or test program.
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';

// Offsets are bytes, so the edit is on the bytes. Closing text goes before opening text at one offset.
export function applyFixes(source, ranges) {
  const inserts = [];
  for (const [start, end] of ranges) inserts.push([end, 0, ')'], [start, 1, 'Err(']);
  inserts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const parts = [];
  let at = 0;
  for (const [offset, , text] of inserts) {
    parts.push(source.subarray(at, offset), Buffer.from(text));
    at = offset;
  }
  return Buffer.concat([...parts, source.subarray(at)]);
}

// Runs `command` in `cwd` with the recorder on. Returns the fixes by absolute path, and the result.
export function collectFixes(command, cwd, env = process.env) {
  const dir = mkdtempSync(join(tmpdir(), 'grail-err-'));
  try {
    const result = spawnSync(command[0], command.slice(1), { cwd, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...env, GRAIL_ERR_FIXES: dir } });
    if (result.error) throw result.error;
    const files = new Map();
    for (const name of readdirSync(dir)) {
      if (name === 'cache') continue; // private build store; removed along with the records
      const [path, start, end] = readFileSync(join(dir, name), 'utf8').trimEnd().split('\t');
      const file = resolve(cwd, path);
      files.set(file, [...(files.get(file) ?? []), [Number(start), Number(end)]]);
    }
    return { files, result };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const split = process.argv.indexOf('--');
  const args = process.argv.slice(2, split < 0 ? undefined : split);
  const command = split < 0 ? [] : process.argv.slice(split + 1);
  const dry = args.includes('--dry-run');
  const roots = args.filter(a => !a.startsWith('--'));
  if (roots.length !== 1 || !command.length) {
    console.error('usage: bun tools/migrate-err.mjs ROOT [--dry-run] -- COMMAND...');
    process.exit(2);
  }
  const root = realpathSync(roots[0]);
  const { files, result } = collectFixes(command, root);
  let sites = 0;
  let changed = 0;
  for (const [file, ranges] of [...files].sort()) {
    if (!realpathSync(file).startsWith(root + sep)) {
      console.log(`outside ROOT, not changed: ${file} (${ranges.length})`);
      continue;
    }
    sites += ranges.length;
    changed += 1;
    if (!dry) writeFileSync(file, applyFixes(readFileSync(file), ranges));
    console.log(`${dry ? 'would fix' : 'fixed'} ${ranges.length} in ${file.slice(root.length + 1)}`);
  }
  console.log(`migrate-err: ${sites} bare failures in ${changed} files`);
  if (result.status !== 0) {
    console.error(`the command also failed (exit ${result.status}) for other reasons:\n${(result.stdout + result.stderr).slice(-4000)}`);
    process.exit(1);
  }
}
