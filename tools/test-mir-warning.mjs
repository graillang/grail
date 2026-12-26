#!/usr/bin/env bun
// bun tools/test-mir-warning.mjs /absolute/path/to/grail
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const grail = resolve(process.argv[2]);
const dir = mkdtempSync(join(tmpdir(), 'grail-mir-warn-'));
try {
  for (const backend of ['native', 'llvm', 'mir-native', 'mir-llvm']) {
    for (const foreign of [false, true]) {
      const file = join(dir, 'main.grl');
      const out = join(dir, `${backend}-${foreign}.s`);
      writeFileSync(file, `${foreign ? 'extern "C" lib "c" as "getpid" fn pid(a: u64, b: u64, c: u64, d: u64, e: u64, f: u64, g: u64) -> i32;' : ''}
fn checked(x: u64) -> u64 {
    y := x.u64();
    ${foreign ? 'unsafe { _ := pid(1, 2, 3, 4, 5, 6, 7); }' : ''}
    y + 1
}
fn main() { _ := checked(1); }
`);
      const flags = backend === 'native' ? [] : [`--backend=${backend}`];
      const result = spawnSync(grail, [...flags, '--mir-stats', '--dump-mir',
        ...(foreign ? [] : ['--mir-strict']), out, file], { encoding: 'utf8', timeout: 10000 });
      if (result.error) throw result.error;
      const log = result.stdout + result.stderr;
      assert.match(log, /warning\[W0007\]/);
      assert.equal(result.status, 0, log);
      const mir = readFileSync(out + '.mir', 'utf8');
      if (foreign) {
        assert.match(log, /mir-stats: lowered=1 skipped=1/);
        assert.match(log, /skip f_4_main_checked: .*cmpq \$0,rt_state/);
        assert.doesNotMatch(mir, /^fn @f_4_main_checked\(/m);
      } else {
        assert.match(log, /mir-stats: lowered=2 skipped=0/);
        assert.match(mir, /^fn @f_4_main_checked\(/m);
      }
    }
  }
  console.log('warning-only functions lowered, foreign-call controls still skipped on four paths');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
