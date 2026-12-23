#!/usr/bin/env bun
// Automated grader for Gate 5 Newcomer Trials (Phase 5 & Phase 8).
// Usage:
//   bun tools/grade-newcomer-p5.mjs --selftest
//   bun tools/grade-newcomer-p5.mjs --task <id> --dir <workspace> [--compiler <path>]

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { buildCompiler, root } from './native.mjs';

const args = process.argv.slice(2);
const opt = (flag, def = null) => {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
};
const has = (flag) => args.includes(flag);

const CLIB_SRC = join(root, 'tests/design-completion/newcomer-p5/clib');

function refCrc32(buf) {
  let crc = 0xffffffff >>> 0;
  for (const b of buf) {
    crc = (crc ^ b) >>> 0;
    for (let i = 0; i < 8; i++) {
      const mask = crc & 1 ? 0xffffffff : 0;
      crc = ((crc >>> 1) ^ (0xedb88320 & mask)) >>> 0;
    }
  }
  return (~crc) >>> 0;
}

function refFnv1a64(buf) {
  let h = 14695981039346656037n;
  const prime = 1099511628211n;
  const mask = (1n << 64n) - 1n;
  for (const b of buf) {
    h ^= BigInt(b);
    h = (h * prime) & mask;
  }
  return h;
}

function refStatsLine(buf) {
  let sum = 0n;
  let mn = buf.length ? 255 : 0;
  let mx = 0;
  for (const b of buf) {
    sum += BigInt(b);
    if (b < mn) mn = b;
    if (b > mx) mx = b;
  }
  return `bytes=${buf.length} sum=${sum} min=${mn} max=${mx} crc=${refCrc32(buf)} fnv=${refFnv1a64(buf)}`;
}

export function buildClib(outDir) {
  mkdirSync(outDir, { recursive: true });
  copyFileSync(join(CLIB_SRC, 'mini_crc.h'), join(outDir, 'mini_crc.h'));
  copyFileSync(join(CLIB_SRC, 'mini_crc.c'), join(outDir, 'mini_crc.c'));
  const obj = join(outDir, 'mini_crc.o');
  const lib = join(outDir, 'libmini_crc.a');
  const cc = spawnSync('cc', ['-std=c99', '-O2', '-Wall', '-Wextra', '-Werror', '-c', join(outDir, 'mini_crc.c'), '-o', obj], { encoding: 'utf8' });
  if (cc.status !== 0) throw new Error(`cc failed: ${cc.stderr}`);
  const ar = spawnSync('ar', ['rcs', lib, obj], { encoding: 'utf8' });
  if (ar.status !== 0) throw new Error(`ar failed: ${ar.stderr}`);
  return lib;
}

function httpReq(port, raw) {
  return new Promise((resolveP, rejectP) => {
    const sock = createConnection({ host: '127.0.0.1', port }, () => sock.write(raw));
    const chunks = [];
    sock.setTimeout(5000, () => {
      sock.destroy();
      rejectP(new Error('HTTP request timeout'));
    });
    sock.on('data', (c) => chunks.push(c));
    sock.on('end', () => resolveP(Buffer.concat(chunks).toString('utf8')));
    sock.on('error', rejectP);
  });
}

async function gradeHttpServer(compiler, dir) {
  const entry = join(dir, 'main.grl');
  const bin = join(dir, 'http_srv');
  const b = spawnSync(compiler, ['build', entry, '-o', bin], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
  if (b.status !== 0) return { pass: false, detail: `build failed:\n${b.stdout}\n${b.stderr}` };
  const child = spawn(bin, [], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  let err = '';
  child.stderr.on('data', (d) => { err += d.toString('utf8'); });
  const port = await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error(`timeout waiting for LISTEN <port>; stdout=${out} stderr=${err}`)), 8000);
    child.stdout.on('data', (d) => {
      out += d.toString('utf8');
      const m = out.match(/LISTEN\s+(\d+)/);
      if (m) {
        clearTimeout(t);
        res(Number(m[1]));
      }
    });
    child.on('exit', (code) => {
      clearTimeout(t);
      rej(new Error(`server exited early (${code}); stdout=${out} stderr=${err}`));
    });
  });

  try {
    const r1 = await httpReq(port, 'GET /health HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n');
    if (!r1.includes('200') || !r1.endsWith('\r\n\r\nok')) return { pass: false, detail: `bad /health response: ${JSON.stringify(r1)}` };
    const r2 = await httpReq(port, 'GET /echo/grail_p5 HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n');
    if (!r2.includes('200') || !r2.endsWith('\r\n\r\ngrail_p5')) return { pass: false, detail: `bad /echo response: ${JSON.stringify(r2)}` };
    const r3 = await httpReq(port, 'GET /missing HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n');
    if (!r3.includes('404')) return { pass: false, detail: `bad 404 response: ${JSON.stringify(r3)}` };
    const r4 = await httpReq(port, 'POST /shutdown HTTP/1.1\r\nHost: localhost\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
    if (!r4.includes('200') || !r4.endsWith('\r\n\r\nbye')) return { pass: false, detail: `bad /shutdown response: ${JSON.stringify(r4)}` };
    const code = await new Promise((res, rej) => {
      const t = setTimeout(() => { child.kill('SIGKILL'); rej(new Error('server did not exit within 5s after /shutdown')); }, 5000);
      child.on('exit', (c) => { clearTimeout(t); res(c); });
    });
    if (code !== 0) return { pass: false, detail: `server exited ${code} instead of 0; stderr=${err}` };
    return { pass: true, detail: `port=${port}, 4 routes + graceful exit 0 PASS` };
  } catch (e) {
    child.kill('SIGKILL');
    return { pass: false, detail: String(e) };
  }
}

function gradeStdoutTask(compiler, dir, wantLine, extraCheck = null) {
  const entry = join(dir, 'main.grl');
  const src = readFileSync(entry, 'utf8');
  if (extraCheck) {
    const err = extraCheck(src);
    if (err) return { pass: false, detail: err };
  }
  for (const mode of [['run'], ['run', '--release']]) {
    const r = spawnSync(compiler, [...mode, entry], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
    if (r.status !== 0 || r.stdout.trim() !== wantLine) {
      return { pass: false, detail: `${mode.join(' ')} rc=${r.status} out=${JSON.stringify(r.stdout.trim())} err=${r.stderr.slice(0, 300)}` };
    }
  }
  return { pass: true, detail: `native + --release PASS (${wantLine})` };
}

function gradeClibCli(compiler, dir) {
  buildClib(dir);
  const entry = join(dir, 'main.grl');
  const bin = join(dir, 'crc_cli');
  const b = spawnSync(compiler, ['build', entry, '-o', bin], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
  if (b.status !== 0) return { pass: false, detail: `build failed:\n${b.stdout}\n${b.stderr}` };
  const f1 = join(dir, 'sample1.bin');
  const f2 = join(dir, 'sample2.bin');
  const b1 = Buffer.from('123456789');
  const b2 = Buffer.from([0, 1, 42, 128, 255, 7, 13, 99]);
  writeFileSync(f1, b1);
  writeFileSync(f2, b2);
  for (const [f, buf] of [[f1, b1], [f2, b2]]) {
    const want = refStatsLine(buf);
    const r = spawnSync(bin, [f], { cwd: dir, encoding: 'utf8', timeout: 10_000 });
    if (r.status !== 0 || r.stdout.trim() !== want) {
      return { pass: false, detail: `file ${f}: rc=${r.status} got=${JSON.stringify(r.stdout.trim())} want=${JSON.stringify(want)} err=${r.stderr.slice(0, 200)}` };
    }
  }
  const missing = spawnSync(bin, [join(dir, 'does_not_exist.bin')], { cwd: dir, encoding: 'utf8', timeout: 10_000 });
  if (missing.status === 0 || missing.status >= 128) {
    return { pass: false, detail: `missing file should exit clean non-zero, got rc=${missing.status}` };
  }
  return { pass: true, detail: '2 data files + missing-file clean error PASS' };
}

if (has('--selftest')) {
  const dir = join(tmpdir(), 'grail-newcomer-p5-selftest');
  const lib = buildClib(dir);
  const driver = join(dir, 'driver.c');
  writeFileSync(driver, `#include <stdio.h>
#include <string.h>
#include "mini_crc.h"
int main(void) {
    const uint8_t s[] = "123456789";
    MiniStats st;
    if (mini_stats(s, 9, &st) != 0) return 1;
    printf("bytes=%llu sum=%llu min=%u max=%u crc=%u fnv=%llu\\n",
        (unsigned long long)st.bytes, (unsigned long long)st.byte_sum,
        (unsigned)st.min_byte, (unsigned)st.max_byte,
        (unsigned)st.crc32, (unsigned long long)mini_fnv1a64(s, 9));
    return 0;
}
`);
  const exe = join(dir, 'driver');
  const cc = spawnSync('cc', ['-std=c99', '-I', dir, driver, lib, '-o', exe], { encoding: 'utf8' });
  if (cc.status !== 0) { console.error(cc.stderr); process.exit(1); }
  const run = spawnSync(exe, [], { encoding: 'utf8' });
  const want = refStatsLine(Buffer.from('123456789'));
  if (run.status !== 0 || run.stdout.trim() !== want) {
    console.error(`MISMATCH:\n  got:  ${run.stdout.trim()}\n  want: ${want}`);
    process.exit(1);
  }
  const tasks = JSON.parse(readFileSync(join(root, 'tests/design-completion/newcomer-p5/tasks.json'), 'utf8'));
  if (tasks.tasks.length !== 4) { console.error('expected 4 tasks'); process.exit(1); }
  console.log(`grade-newcomer-p5 selftest PASS (${want}, ${tasks.tasks.length} tasks)`);
  process.exit(0);
}

const task = opt('--task');
const dir = resolve(opt('--dir', '.'));
const compiler = opt('--compiler') || buildCompiler();

if (!task || !existsSync(dir)) {
  console.error('Usage: bun tools/grade-newcomer-p5.mjs --task <http_server|generic_btree|zero_alloc_codec|clib_cli> --dir <dir>');
  process.exit(2);
}

let res;
if (task === 'http_server') res = await gradeHttpServer(compiler, dir);
else if (task === 'generic_btree') res = gradeStdoutTask(compiler, dir, 'OK u64=50 str=10 sorted=true', (src) => /ops::Eq::eq|order::less/.test(src) ? 'uses manual ops::Eq::eq/order::less workaround' : null);
else if (task === 'zero_alloc_codec') res = gradeStdoutTask(compiler, dir, 'OK roundtrip=3 errors=4', (src) => (!src.includes('$no_alloc') ? 'missing $no_alloc' : null));
else if (task === 'clib_cli') res = gradeClibCli(compiler, dir);
else { console.error(`unknown task: ${task}`); process.exit(2); }

console.log(`${res.pass ? 'PASS' : 'FAIL'} [${task}]: ${res.detail}`);
process.exit(res.pass ? 0 : 1);
