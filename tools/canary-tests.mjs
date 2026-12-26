#!/usr/bin/env bun
// Linux, Bun, bubblewrap, GNU timeout. Examples (GRAIL_BIN is an absolute pinned compiler):
//   bun tools/canary-tests.mjs mothership --list
//   bun tools/canary-tests.mjs mothership rackview.grl controls.grl
//   bun tools/canary-tests.mjs borg --sample
//   bun tools/canary-tests.mjs mothership --baseline controls.grl
//   bun tools/canary-tests.mjs mothership [--baseline] --worker-probe
// Input: copies of canary-apps --with-tests --resync under .work/canary, NOT real checkouts.
// Copy only src/, tests/, .canary-stamp and (Mothership) deps/, grail.toml, grail.lock,
// web/{index.html,stepedit.wasm}.
// Materialize Borg's generated src/core/borg_proto.grl as a file, omit tests/fixtures links,
// copy borg/tools/borg-link.sh and native/dist/lib beside borg/. For Abundance copy only
// *.grl from tests/ recursively (not the parity links). No app entry or setup runs.
// For --baseline: .work/baseline/mothership has the original files including .grail-toolchain
// (no deps/); copy that cached toolchain's {compiler,lib,cache/pkg/src,grail} to
// .work/baseline/<.grail-toolchain SHA>/, naming the pinned executable grail.
import { spawnSync } from 'node:child_process';
import { appendFileSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';

const root = dirname(import.meta.dir);
const stage = join(root, '.work/canary');
// Deliberate offline sample, not the full gate. Review before extending (even loopback,
// daemon, device, bench and desktop tests are out of scope). Include known failures.
const samples = {
  mothership: [
    'wave.grl', 'rackview.grl', 'controls.grl', 'flow.grl', 'band_order.grl',
    'bus_edits.grl', 'dsp_rates_planar.grl', 'flowexec_parity.grl', 'groove.grl',
    'lfo_sync.grl', 'line.grl', 'loudness.grl', 'modroute.grl',
    'music.grl', 'noteaudio.grl', 'operators.grl', 'oversample.grl',
    'response.grl', 'signal_order.grl', 'sourcemodes.grl', 'sources.grl',
    'tables.grl', 'voiceblocks.grl', 'voicing.grl', 'wire_signal.grl',
  ],
  abundance: [
    'circuit_test.grl', 'claim_beacon_test.grl',
    'character_garment_finish_test.grl', 'wiring_test.grl',
    'datacentre_test.grl', 'pipe_visuals_test.grl',
    'wave0_contracts_test.grl', 'structure_materials_test.grl',
    'construction_module_masks_test.grl', 'structural_solver_test.grl',
    'systemic_hazards_test.grl', 'animation_momentum_test.grl',
    'character_view_motion_test.grl', 'climbing_rope_live_test.grl',
    'damage_impacts_test.grl', 'hit_marker_test.grl',
    'npc_brain_test.grl', 'npc_tactics_test.grl',
    'npc_perception_test.grl', 'faction_life_test.grl',
    'explosives_test.grl', 'combat_pellet_test.grl',
    'split_crown_test.grl', 'grass_los_cover_test.grl',
    'dry_ground_mantle_test.grl', 'lighting_foliage_sc_bounce_test.grl',
    'bedrock_distribution_test.grl', 'mountain_landform_test.grl',
    'book_port_finance_contracts_pricing_test.grl', 'book_port_geometry_wind_binding_test.grl',
    'xxhash3_test.grl',
  ],
  borg: ['core_state_machines_test.grl', 'core_config_test.grl', 'accounts_cli_test.grl',
    'tui_core_test.grl', 'tui_render_test.grl'],
};

function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

export function select(app, args, inventory) {
  const selected = args.length === 1 && args[0] === '--sample' ? samples[app] : args;
  requireThat(selected.length > 0, 'use --list, --sample or exact test filename(s)');
  requireThat(new Set(selected).size === selected.length, 'duplicate selection');
  for (const id of selected) {
    requireThat(inventory.includes(id), `no exact test: ${id}`);
    requireThat(samples[app].includes(id), `outside reviewed offline sample: ${id}`);
  }
  return selected;
}

// Refuse links, including nested or parent links; do not copy targets or mount a source repo.
export function input(path) {
  requireThat(realpathSync(path) === path, `linked input: ${path}`);
  if (lstatSync(path).isDirectory()) {
    for (const f of readdirSync(path, { withFileTypes: true, recursive: true })) {
      requireThat(f.isFile() || f.isDirectory(), `not a regular input: ${f.name}`);
    }
  } else requireThat(lstatSync(path).isFile(), `not a file: ${path}`);
  return path;
}

// A zero exit or a start event alone is not proof of execution. This is the v1 project
// protocol (docs/testing.md), one exact input per invocation, never --reuse.
export function projectResult(id, status, stdout) {
  const lines = stdout.trim().split('\n').map(line => JSON.parse(line));
  const [start, result, end] = lines;
  requireThat(lines.length === 3 && lines.every(x => x.version === 1) &&
    start.event === 'start' && start.command === 'test' && start.selected === 1 &&
    result.event === 'case' && result.id === id && end.event === 'terminal' && end.skipped === 0,
    'missing or mismatched project result');
  const passed = result.evidence === 'executed:passed';
  requireThat((passed || ['build-failed', 'executed:failed'].includes(result.evidence)) &&
    Number.isInteger(result.status) && (result.status === 0) === passed && status === Number(!passed) &&
    end.outcome === (passed ? 'success' : 'rejected') && end.passed === Number(passed) &&
    end.failed === Number(!passed), `inconsistent project result: ${result.evidence}`);
  return result.evidence === 'build-failed' ? { build: result.status, run: null } : { build: 0, run: result.status };
}

// Abundance tools/grl-tool.mjs uses module names (not necessarily filenames).
// Follow `use` transitively for the headless native backend; no shim or engine setup.
function abundanceSources(dir) {
  const modules = new Map();
  for (const name of readdirSync(join(dir, 'src'))) {
    if (!name.endsWith('.grl')) continue;
    const path = join(dir, 'src', name);
    const decl = /^\s*module\s+(\w+)\s*;/m.exec(readFileSync(path, 'utf8'));
    if (decl) modules.set(decl[1], path);
  }
  return file => {
    const sources = new Set([file]);
    for (const path of sources) {
      for (const [, name] of readFileSync(path, 'utf8').matchAll(/^\s*(?:pub\s+)?use\s+(\w+)\b/gm)) {
        if (modules.has(name)) sources.add(modules.get(name));
      }
    }
    return [...sources];
  };
}

function sandbox(app, dir, compiler, home, work) {
  const inputs = ['src', 'tests'];
  if (app === 'mothership') {
    inputs.push('grail.toml', 'grail.lock', 'web');
    if (home === root) inputs.push('deps');
  }
  if (app === 'borg') inputs.push('tools/borg-link.sh', '../native/dist/lib');
  const files = [compiler, join(home, 'compiler'), join(home, 'lib'), ...inputs.map(p => join(dir, p))];
  if (home !== root) files.push(join(home, 'cache/pkg/src'));
  // New mount/pid/net namespaces, tmpfs cwd, private /tmp, no inherited display, agents or home.
  // Only fresh build scratch crosses invocations. No bind of an app root, out/ or target/.
  const box = ['--unshare-all', '--die-with-parent', '--new-session', '--ro-bind', '/usr', '/usr',
    '--symlink', 'usr/lib', '/lib', '--symlink', 'usr/lib', '/lib64', '--symlink', 'usr/bin', '/bin',
    '--proc', '/proc', '--dev', '/dev', '--dir', '/tmp', '--dir', '/tmp/home', '--dir', dir,
    ...files.flatMap(p => ['--ro-bind', input(p), p]), '--bind', work, work, '--chdir', dir];
  const env = { PATH: '/usr/bin:/bin', HOME: '/tmp/home', LC_ALL: 'C', SDL_AUDIODRIVER: 'dummy',
    SDL_VIDEODRIVER: 'dummy', GRAIL_HOME: home, GRAIL_CACHE_DIR: join(work, 'cache'), GRAIL_JOBS: '2' };
  if (app === 'borg') env.GRAIL_LINKER = join(dir, 'tools/borg-link.sh');
  return (cmd, seconds) => spawnSync('/usr/bin/timeout', ['-k', '2', String(seconds), '/usr/bin/bwrap', ...box, ...cmd],
    { cwd: root, env, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
}

// This is an environment prerequisite, never a successful app case.
export function workerCount(status, output) {
  const match = /^high ([0-3])\/3\nnormal 3\/3\n$/.exec(output);
  requireThat(status === 0 && match, `incomplete worker probe (exit ${status}): ${output}`);
  return Number(match[1]);
}

function main([app, ...args]) {
  requireThat(Object.hasOwn(samples, app), 'choose mothership, borg or abundance');
  const baseline = app === 'mothership' && args[0] === '--baseline';
  if (baseline) args.shift();
  const dir = join(baseline ? join(root, '.work/baseline') : stage, app);
  const tests = input(join(dir, 'tests'));
  const inventory = readdirSync(tests, { recursive: app !== 'borg' })
    .filter(name => name.endsWith(app === 'borg' ? '_test.grl' : '.grl') && lstatSync(join(tests, name)).isFile()).sort();
  requireThat(inventory.length, `no tests under ${tests}`);
  if (args.length === 1 && args[0] === '--list') {
    console.log(JSON.stringify({ app, inventory, sample: samples[app] }));
    return;
  }
  const probe = app === 'mothership' && args.length === 1 && args[0] === '--worker-probe';
  const selected = probe ? [] : select(app, args, inventory);
  const stamp = readFileSync(input(join(dir, baseline ? '.grail-toolchain' : '.canary-stamp')), 'utf8').trim();
  requireThat(!baseline || /^[0-9a-f]{40}$/.test(stamp), 'invalid baseline toolchain pin');
  const home = baseline ? join(dirname(dir), stamp) : root;
  const compiler = baseline ? join(home, 'grail') : process.env.GRAIL_BIN;
  requireThat(compiler && isAbsolute(compiler), 'set GRAIL_BIN to the absolute pinned compiler');
  const logs = join(root, '.work/canary-tests');
  // tests/ was validated beneath .work before creating any output.
  mkdirSync(logs, { recursive: true });
  requireThat(realpathSync(logs) === logs, 'linked log root');
  const run = mkdtempSync(join(logs, baseline ? `baseline-${app}-` : `${app}-`));
  const work = join(run, 'build');
  mkdirSync(join(work, 'cache'), { recursive: true });
  if (probe) {
    try {
      const launch = sandbox(app, dir, compiler, home, work);
      const src = join(work, 'priority.grl');
      writeFileSync(src, readFileSync(input(join(root, 'tests/design-completion/worker-priority.grl'))));
      const summaries = [];
      for (const flags of [[], ['--release']]) {
        const mode = flags.length ? 'release' : 'dev';
        const exe = join(work, mode);
        const build = launch([compiler, 'build', ...flags, '--no-cache', '-o', exe, src], 120);
        requireThat(build.status === 0, `probe build: ${build.stderr}${build.stdout}`);
        const r = launch([exe], 10);
        const high = workerCount(r.status, r.stdout);
        summaries.push({ mode, high, normal: 3 });
        console.log(`${mode} worker probe (not a test result): high ${high}/3, normal 3/3`);
      }
      writeFileSync(join(run, 'probe.json'), JSON.stringify({ stamp, compiler, baseline, summaries }) + '\n');
      console.log(run);
      if (summaries.some(s => s.high !== 3)) process.exitCode = 1;
    } finally { rmSync(work, { recursive: true, force: true }); }
    return;
  }
  const record = entry => appendFileSync(join(run, 'results.jsonl'), JSON.stringify(entry) + '\n');
  record({ event: 'plan', app, baseline, stamp, compiler, inventory, selected, scope: 'offline sample',
    unselected: inventory.length - selected.length, started: new Date().toISOString() });
  console.log(`${app} ${stamp}: selected ${selected.length}/${inventory.length} (offline sample); ${run}`);
  const failures = { build: [], run: [], infrastructure: [] };
  try {
    const launch = sandbox(app, dir, compiler, home, work);
    const sources = app === 'abundance' ? abundanceSources(dir) : file => [file];
    for (const id of selected) {
      const file = join(tests, id);
      let result = { build: null, run: null };
      function step(stage, cmd, seconds) {
        record({ event: 'start', id, stage, cmd, seconds });
        const { status, signal, error, stdout, stderr } = launch(cmd, seconds);
        writeFileSync(join(run, `${id}.${stage}.log`), (stdout ?? '') + '\n' + (stderr ?? ''));
        record({ event: 'finish', id, stage, status, signal, error: error?.message });
        requireThat(!error && !signal && status !== null && ![124, 125, 126, 127].includes(status) && !stderr?.startsWith('bwrap:'),
          `${stage} ${error?.message ?? signal ?? (status === 124 ? 'timeout' : `exit ${status}`)}`);
        return { status, stdout };
      }
      try {
        if (app === 'mothership') {
          // README: grail test. --affected enables the build cache; we demand executed:passed.
          const r = step('test', [compiler, 'test', '--affected', '--jobs', '1', '--json', file], 240);
          result = projectResult(file, r.status, r.stdout);
        } else {
          // Borg Justfile -> borg/tools/build.sh test (dev), NOT Grail's CPU-port tests.
          const flags = app === 'abundance' ? ['--overflow=checked']
            : ['ffi', 'core', 'net', 'runtime', 'providers', 'tools', 'tui', 'bin', 'client', 'display']
              .flatMap(sub => ['--module-root', join(dir, 'src', sub)]);
          const exe = join(work, id.slice(0, -4));
          result.build = step('build', [compiler, 'build', '--cache', ...flags,
            '--module-root', join(root, 'lib'), '-o', exe, ...sources(file)], 180).status;
          if (result.build === 0) result.run = step('run', [exe], 60).status;
          rmSync(exe, { force: true });
        }
      } catch (e) {
        result.infrastructure = e.message;
      }
      const failed = result.infrastructure ? 'infrastructure' : result.build !== 0 ? 'build' : result.run !== 0 ? 'run' : null;
      if (failed) failures[failed].push(id);
      record({ event: 'case', id, ...result, failed });
      console.log(`${id}: ${failed ? `FAIL ${failed} (${result[failed]})` : 'PASS build + run'}`);
    }
  } catch (e) {
    record({ event: 'infrastructure', error: e.message });
    throw e;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  const passed = selected.length - Object.values(failures).flat().length;
  record({ event: 'summary', passed, failures });
  console.log(`${passed}/${selected.length} selected passed; ${inventory.length - selected.length} unselected`);
  if (passed !== selected.length) process.exitCode = 1;
}

if (import.meta.main) {
  try { main(process.argv.slice(2)); }
  catch (e) { console.error(`canary-tests: ${e.message}`); process.exitCode = 2; }
}
