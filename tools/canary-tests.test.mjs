import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { input, projectResult, select, workerCount } from './canary-tests.mjs';

test('selection is explicit and exact; no silent narrowing', () => {
  const inventory = ['controls.grl', 'wave.grl', 'room.grl'];
  const choose = (...ids) => select('mothership', ids, inventory);
  expect(choose('wave.grl', 'controls.grl')).toEqual(['wave.grl', 'controls.grl']);
  for (const bad of [[], ['wave'], ['wave.grl', 'missing.grl'], ['wave.grl', 'wave.grl'],
    ['room.grl'], ['../wave.grl'], ['--sample']]) expect(() => choose(...bad)).toThrow();
});

test('expanded Mothership run keeps the worker failure and excludes devices and benches', () => {
  const inventory = [
    'wave.grl', 'rackview.grl', 'controls.grl', 'flow.grl',
    'band_order.grl', 'bus_edits.grl', 'dsp_rates_planar.grl', 'flowexec_parity.grl',
    'groove.grl', 'lfo_sync.grl', 'line.grl', 'loudness.grl',
    'modroute.grl', 'music.grl', 'noteaudio.grl', 'operators.grl',
    'oversample.grl', 'response.grl', 'signal_order.grl', 'sourcemodes.grl',
    'sources.grl', 'tables.grl', 'voiceblocks.grl', 'voicing.grl',
    'wire_signal.grl',
    'audiobackend.grl', 'bench_exec.grl', 'room.grl',
  ];
  const plan = select('mothership', ['--sample'], inventory);
  expect(plan).toEqual(inventory.slice(0, -3));
  expect(() => select('mothership', ['--sample'], inventory.filter(id => id !== 'controls.grl'))).toThrow();
  for (const id of inventory.slice(-3)) expect(() => select('mothership', [id], inventory)).toThrow();
});

const id = '/scratch/tests/controls.grl';
function events(evidence, status) {
  return [
    { version: 1, event: 'start', command: 'test', selected: 1 },
    { version: 1, event: 'case', id, evidence, status },
    { version: 1, event: 'terminal', outcome: status ? 'rejected' : 'success', passed: status ? 0 : 1, failed: status ? 1 : 0, skipped: 0 },
  ].map(e => JSON.stringify(e)).join('\n');
}

test('only executed cases can pass; build and run failures stay distinct', () => {
  expect(projectResult(id, 0, events('executed:passed', 0))).toEqual({ build: 0, run: 0 });
  expect(projectResult(id, 1, events('build-failed', 1))).toEqual({ build: 1, run: null });
  expect(projectResult(id, 1, events('executed:failed', 7))).toEqual({ build: 0, run: 7 });
});

test('refuse truncated, reused, wrong case, duplicate and inconsistent proof', () => {
  const good = events('executed:passed', 0);
  for (const bad of ['', good.split('\n')[0], good + '\n' + good, good.replace(id, 'other'),
    events('reused:passed', 0), events('executed:failed', 0), good.replace('"passed":1', '"passed":2')]) {
    expect(() => projectResult(id, 0, bad)).toThrow();
  }
  expect(() => projectResult(id, 1, good)).toThrow();
});

test('scratch input refuses links in the root, parents and nested files', () => {
  const work = join(dirname(import.meta.dir), '.work');
  mkdirSync(work, { recursive: true });
  const dir = mkdtempSync(join(work, 'canary-links-'));
  try {
    const src = join(dir, 'src');
    mkdirSync(join(src, 'core'), { recursive: true });
    expect(input(src)).toBe(src);
    symlinkSync(src, join(dir, 'link'));
    expect(() => input(join(dir, 'link'))).toThrow();
    expect(() => input(join(dir, 'link/core'))).toThrow();
    symlinkSync(import.meta.path, join(src, 'core/file'));
    expect(() => input(src)).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('priority probe needs the normal worker control, never counts as an app result', () => {
  const ok = 'high 3/3\nnormal 3/3\n';
  expect(workerCount(0, ok)).toBe(3);
  expect(workerCount(0, 'high 0/3\nnormal 3/3\n')).toBe(0);
  expect(() => workerCount(1, ok)).toThrow();
  for (const bad of ['', ok + ok, 'high 2/3\n', 'high 3/3\nnormal 0/3\n', 'high 4/3\nnormal 3/3\n']) {
    expect(() => workerCount(0, bad)).toThrow();
  }
  expect(() => projectResult(id, 0, ok)).toThrow();
});
