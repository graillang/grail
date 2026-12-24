// Header-sync check test (B2.3): `tools/header-sync.mjs` accepts a matching C header written
// with a visibility macro, comments, pointer types and `int`, and refuses drift: a missing
// export, an export not declared in the header, an undocumented extra declaration, and a changed
// parameter or return type.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, buildCompiler } from './native.mjs';

const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const tool = join(root, 'tools/header-sync.mjs');
const work = mkdtempSync(join(tmpdir(), 'grail-header-sync-'));
const src = `$c struct Pair { pub a: u64, pub b: u64 }
pub extern "C" fn sum(p: Pair, count: i32) -> i32 { p.a.i32() + count }
pub extern "C" as "copy_name" fn copy_mem(dst: CMutPtr, src: CPtr, len: u64) -> u64 { len }
`;
const entry = join(work, 'api.grl');
writeFileSync(entry, src);
const good = `/* generated header fixture */
#ifndef API_H
#define API_H
#include <stdint.h>
#include <stddef.h>
#define API_EXPORT __attribute__((visibility("default")))
API_EXPORT int32_t sum(Pair p, int count);
API_EXPORT size_t copy_name(uint8_t *dst, const uint8_t *src, size_t len);
#endif
`;
const hdr = join(work, 'api.h');
writeFileSync(hdr, good);
const run = (header) => spawnSync('bun', [tool, '--compiler', compiler, entry, header], { cwd: work, encoding: 'utf8' });
let ok = true;
const fail = (msg) => { ok = false; console.log(`FAIL ${msg}`); };
const r = run(hdr);
if (r.status !== 0 || !r.stdout.includes('ok: 2 Grail exports, 2 header declarations')) fail(`matching header refused: ${r.stdout}${r.stderr}`);
const drift = (name, content, expectText) => {
  const p = join(work, name);
  writeFileSync(p, content);
  const res = run(p);
  if (res.status === 0 || !`${res.stdout}${res.stderr}`.includes(expectText)) fail(`${name}: expected drift "${expectText}", got rc=${res.status}: ${res.stdout}${res.stderr}`);
};
drift('missing.h', good.replace('API_EXPORT size_t copy_name(uint8_t *dst, const uint8_t *src, size_t len);\n', ''), 'not declared in header: copy_name');
drift('extra.h', good.replace('API_EXPORT size_t copy_name(uint8_t *dst, const uint8_t *src, size_t len);', 'API_EXPORT size_t copy_name(uint8_t *dst, const uint8_t *src, size_t len);\nAPI_EXPORT int32_t extra_export(void);'), 'missing from Grail exports: extra_export');
drift('under.h', good.replace(/API_EXPORT int32_t sum[^\n]*\n/, ''), 'not declared in header: sum');
drift('changed.h', good.replace('API_EXPORT int32_t sum(Pair p, int count);', 'API_EXPORT int32_t sum(Pair p, int64_t count);'), 'signature differs: sum');
drift('retchanged.h', good.replace('API_EXPORT int32_t sum(', 'API_EXPORT uint32_t sum('), 'signature differs: sum');
rmSync(work, { recursive: true, force: true });
console.log(ok ? 'header-sync: matching header accepted; undeclared export, extra declaration, changed parameter and changed return refused' : 'header-sync: FAILED');
process.exit(ok ? 0 : 1);
