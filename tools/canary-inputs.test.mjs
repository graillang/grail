import { test, expect } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { freezeManifest, freezeProtocol, parseAbundanceInputs, stale } from './canary-inputs.mjs';

function staged(check) {
  const tmp = mkdtempSync(join(tmpdir(), 'canary-stage-'));
  try {
    const dst = join(tmp, 'stage');
    mkdirSync(dst);
    writeFileSync(join(dst, '.canary-stamp'), 'pin\n');
    check(tmp, dst);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

test('engine input list and source tree are one snapshot', () => staged((repo, dst) => {
  const src = join(repo, 'tools/build-ab-engine.mjs');
  mkdirSync(join(repo, 'tools'));
  writeFileSync(src, "function engineInputs() {return ['abundance/src/old.grl','lib/fs.grl'];}");
  expect(stale(dst, 'pin', false, 'abundance')).toBe(true);
  freezeManifest(repo, dst);
  writeFileSync(src, "function engineInputs() {return ['abundance/src/new.grl'];}");
  expect(parseAbundanceInputs(dst)).toEqual(['abundance/src/old.grl', 'lib/fs.grl']);
  expect(stale(dst, 'pin', false, 'abundance')).toBe(false);
  expect(stale(dst, 'pin', true, 'abundance')).toBe(true);
  mkdirSync(join(dst, 'tests'));
  expect(stale(dst, 'pin', true, 'abundance')).toBe(false);
  expect(stale(dst, 'new-pin', true, 'abundance')).toBe(true);
}));

test('staged generated protocol is detached before conversion', () => staged((repo, dst) => {
  const src = join(repo, 'proto.grl');
  const target = join(dst, 'src/core/borg_proto.grl');
  mkdirSync(join(dst, 'src/core'), {recursive: true});
  mkdirSync(join(repo, 'borg/src/core'), {recursive: true});
  writeFileSync(src, 'old');
  symlinkSync(src, join(repo, 'borg/src/core/borg_proto.grl'));
  symlinkSync(src, target);
  expect(stale(dst, 'pin', false, 'borg')).toBe(true);
  freezeProtocol(repo, dst);
  writeFileSync(src, 'new');
  expect(stale(dst, 'pin', false, 'borg')).toBe(false);
  expect(readFileSync(target, 'utf8')).toBe('old');
  writeFileSync(target, 'converted');
  expect(readFileSync(src, 'utf8')).toBe('new');
}));
