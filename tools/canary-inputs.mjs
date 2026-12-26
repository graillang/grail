// These are *compiler inputs*, not optional runtime assets. Keep them with the
// same snapshot as the staged sources, including across warm canary builds.
import { copyFileSync, existsSync, lstatSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const protocol = 'src/core/borg_proto.grl';
const manifest = '.canary-engine-inputs.mjs';

export function stale(dst, sha, withTests, extra) {
  const stamp = join(dst, '.canary-stamp');
  if (!existsSync(stamp) || readFileSync(stamp, 'utf8').trim() !== sha) return true;
  if (withTests && !existsSync(join(dst, 'tests'))) return true;
  const path = extra === 'borg' ? protocol : extra === 'abundance' ? manifest : null;
  return path !== null && !lstatSync(join(dst, path), { throwIfNoEntry: false })?.isFile();
}

export function freezeProtocol(repo, dst) {
  const target = join(dst, protocol);
  // cpSync preserves the symlink. Never write through it into the source repo.
  if (lstatSync(target).isSymbolicLink()) {
    unlinkSync(target);
    copyFileSync(join(repo, 'borg', protocol), target);
  }
}

export function freezeManifest(repo, dst) {
  copyFileSync(join(repo, 'tools/build-ab-engine.mjs'), join(dst, manifest));
}

export function parseAbundanceInputs(dst) {
  const txt = readFileSync(join(dst, manifest), 'utf8');
  const m = txt.match(/function engineInputs\(\)\s*\{\s*return \[([\s\S]*?)\];\s*\}/);
  if (!m) throw new Error('could not parse engineInputs() in build-ab-engine.mjs');
  const out = [];
  for (const line of m[1].split('\n')) {
    const clean = line.replace(/\/\/.*$/, '').trim();
    for (const sm of clean.matchAll(/'([^']+)'/g)) out.push(sm[1]);
  }
  return out;
}
