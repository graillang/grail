#!/usr/bin/env bun
// Standing C-twin benchmark & correctness suite (Wave 0.2, docs/design/vision-dialectic/joint-decision.md).
// Compares Grail `--release` against `clang -O3` C twins across:
//   - 5+ element types: u8, u16, u32, u64, f32, f64
//   - 4 memory shapes: slice parameters, struct-of-Vec fields (World), 9-slice SoA integrate, nested [][]f32, gather
// Verifies exact numeric output parity on every case and gates struct & slice `[]f32` at <= 1.25x C.
//
// Usage:
//   bun tools/bench-ctwin.mjs [--gate] [--save bench/results/ctwin.json] [--runs 5]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCompiler, compilerEnvironment } from './native.mjs';

const argv = process.argv.slice(2);
const gate = argv.includes('--gate');
const runsIdx = argv.indexOf('--runs');
const RUNS = runsIdx >= 0 ? Number(argv[runsIdx + 1]) : 5;
const saveIdx = argv.indexOf('--save');
const savePath = saveIdx >= 0 ? argv[saveIdx + 1] : null;

const compiler = process.env.GRAIL_TEST_COMPILER || process.env.GRAIL_BIN || buildCompiler();
const env = compilerEnvironment();

function mkIntSlices(ty, cty, cast, iters) {
  const n = 4096;
  const g = `module main;
fn step(o0: &mut [${ty}], a0: &[${ty}], o1: &mut [${ty}], a1: &[${ty}]) {
    n := o0.len();
    if o1.len() < n || a0.len() < n || a1.len() < n { return; }
    for i in n {
        o0[i] = o0[i].wrap_add(a0[i]);
        o1[i] = o1[i].wrap_add(a1[i]);
    }
}
fn mk(n: u64, k: u64) -> []${ty} {
    mut v := []${ty}::with_capacity(n);
    for i in n { v.push(((i * k + 1) & 127).${cast}()); }
    v
}
fn main() {
    n: u64 = ${n};
    mut o0 := mk(n, 1); a0 := mk(n, 3);
    mut o1 := mk(n, 2); a1 := mk(n, 5);
    for _ in ${iters} { step(&mut o0[..], &a0[..], &mut o1[..], &a1[..]); }
    mut s: u64 = 0;
    for i in n { s = s.wrap_add(o0[i].u64()).wrap_add(o1[i].u64()); }
    println(f"{s}");
}
`;
  const c = `#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
__attribute__((noinline))
static void step(${cty} *o0, const ${cty} *a0, ${cty} *o1, const ${cty} *a1, size_t n) {
    for (size_t i = 0; i < n; i++) {
        o0[i] = (${cty})(o0[i] + a0[i]);
        o1[i] = (${cty})(o1[i] + a1[i]);
    }
}
static ${cty} *mk(size_t n, uint64_t k) {
    ${cty} *v = (${cty} *)malloc(n * sizeof(${cty}));
    for (size_t i = 0; i < n; i++) v[i] = (${cty})((i * k + 1) & 127);
    return v;
}
int main(void) {
    size_t n = ${n};
    ${cty} *o0 = mk(n, 1), *a0 = mk(n, 3), *o1 = mk(n, 2), *a1 = mk(n, 5);
    for (int r = 0; r < ${iters}; r++) step(o0, a0, o1, a1, n);
    uint64_t s = 0;
    for (size_t i = 0; i < n; i++) s += (uint64_t)o0[i] + (uint64_t)o1[i];
    printf("%llu\\n", (unsigned long long)s);
    free(o0); free(a0); free(o1); free(a1);
    return 0;
}
`;
  return { g, c };
}

function mkIntWorld(ty, cty, cast, iters) {
  const n = 4096;
  const g = `module main;
struct World { o0: []${ty}, a0: []${ty}, o1: []${ty}, a1: []${ty} }
fn step(w: &mut World) {
    n := w.o0.len();
    if w.o1.len() < n || w.a0.len() < n || w.a1.len() < n { return; }
    for i in n {
        w.o0[i] = w.o0[i].wrap_add(w.a0[i]);
        w.o1[i] = w.o1[i].wrap_add(w.a1[i]);
    }
}
fn mk(n: u64, k: u64) -> []${ty} {
    mut v := []${ty}::with_capacity(n);
    for i in n { v.push(((i * k + 1) & 127).${cast}()); }
    v
}
fn main() {
    n: u64 = ${n};
    mut w := World { o0: mk(n, 1), a0: mk(n, 3), o1: mk(n, 2), a1: mk(n, 5) };
    for _ in ${iters} { step(&mut w); }
    mut s: u64 = 0;
    for i in n { s = s.wrap_add(w.o0[i].u64()).wrap_add(w.o1[i].u64()); }
    println(f"{s}");
}
`;
  const c = `#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
typedef struct { ${cty} *o0, *a0, *o1, *a1; size_t n; } World;
__attribute__((noinline))
static void step(World *w) {
    for (size_t i = 0; i < w->n; i++) {
        w->o0[i] = (${cty})(w->o0[i] + w->a0[i]);
        w->o1[i] = (${cty})(w->o1[i] + w->a1[i]);
    }
}
static ${cty} *mk(size_t n, uint64_t k) {
    ${cty} *v = (${cty} *)malloc(n * sizeof(${cty}));
    for (size_t i = 0; i < n; i++) v[i] = (${cty})((i * k + 1) & 127);
    return v;
}
int main(void) {
    size_t n = ${n};
    World w = { mk(n, 1), mk(n, 3), mk(n, 2), mk(n, 5), n };
    for (int r = 0; r < ${iters}; r++) step(&w);
    uint64_t s = 0;
    for (size_t i = 0; i < n; i++) s += (uint64_t)w.o0[i] + (uint64_t)w.o1[i];
    printf("%llu\\n", (unsigned long long)s);
    free(w.o0); free(w.a0); free(w.o1); free(w.a1);
    return 0;
}
`;
  return { g, c };
}

function mkFloatSlices(ty, cty, iters) {
  const n = 4096;
  const g = `module main;
fn step(o0: &mut [${ty}], a0: &[${ty}], o1: &mut [${ty}], a1: &[${ty}]) {
    n := o0.len();
    if o1.len() < n || a0.len() < n || a1.len() < n { return; }
    for i in n {
        o0[i] = o0[i] + a0[i] * 0.5;
        o1[i] = o1[i] + a1[i] * 0.5;
    }
}
fn mk(n: u64, k: u64) -> []${ty} {
    mut v := []${ty}::with_capacity(n);
    for i in n { v.push(((i * k) % 200).${ty}() * 0.5); }
    v
}
fn main() {
    n: u64 = ${n};
    mut o0 := mk(n, 1); a0 := mk(n, 3);
    mut o1 := mk(n, 2); a1 := mk(n, 4);
    for _ in ${iters} { step(&mut o0[..], &a0[..], &mut o1[..], &a1[..]); }
    mut s: f64 = 0.0;
    for i in n { s += o0[i].f64() + o1[i].f64(); }
    println(f"{s.i64()}");
}
`;
  const c = `#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
__attribute__((noinline))
static void step(${cty} *o0, const ${cty} *a0, ${cty} *o1, const ${cty} *a1, size_t n) {
    for (size_t i = 0; i < n; i++) {
        o0[i] = o0[i] + a0[i] * (${cty})0.5;
        o1[i] = o1[i] + a1[i] * (${cty})0.5;
    }
}
static ${cty} *mk(size_t n, uint64_t k) {
    ${cty} *v = (${cty} *)malloc(n * sizeof(${cty}));
    for (size_t i = 0; i < n; i++) v[i] = (${cty})((i * k) % 200) * (${cty})0.5;
    return v;
}
int main(void) {
    size_t n = ${n};
    ${cty} *o0 = mk(n, 1), *a0 = mk(n, 3), *o1 = mk(n, 2), *a1 = mk(n, 4);
    for (int r = 0; r < ${iters}; r++) step(o0, a0, o1, a1, n);
    double s = 0.0;
    for (size_t i = 0; i < n; i++) s += (double)o0[i] + (double)o1[i];
    printf("%lld\\n", (long long)s);
    free(o0); free(a0); free(o1); free(a1);
    return 0;
}
`;
  return { g, c };
}

function mkFloatWorld(ty, cty, iters) {
  const n = 4096;
  const g = `module main;
struct World { o0: []${ty}, a0: []${ty}, o1: []${ty}, a1: []${ty} }
fn step(w: &mut World) {
    n := w.o0.len();
    if w.o1.len() < n || w.a0.len() < n || w.a1.len() < n { return; }
    for i in n {
        w.o0[i] = w.o0[i] + w.a0[i] * 0.5;
        w.o1[i] = w.o1[i] + w.a1[i] * 0.5;
    }
}
fn mk(n: u64, k: u64) -> []${ty} {
    mut v := []${ty}::with_capacity(n);
    for i in n { v.push(((i * k) % 200).${ty}() * 0.5); }
    v
}
fn main() {
    n: u64 = ${n};
    mut w := World { o0: mk(n, 1), a0: mk(n, 3), o1: mk(n, 2), a1: mk(n, 4) };
    for _ in ${iters} { step(&mut w); }
    mut s: f64 = 0.0;
    for i in n { s += w.o0[i].f64() + w.o1[i].f64(); }
    println(f"{s.i64()}");
}
`;
  const c = `#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
typedef struct { ${cty} *o0, *a0, *o1, *a1; size_t n; } World;
__attribute__((noinline))
static void step(World *w) {
    for (size_t i = 0; i < w->n; i++) {
        w->o0[i] = w->o0[i] + w->a0[i] * (${cty})0.5;
        w->o1[i] = w->o1[i] + w->a1[i] * (${cty})0.5;
    }
}
static ${cty} *mk(size_t n, uint64_t k) {
    ${cty} *v = (${cty} *)malloc(n * sizeof(${cty}));
    for (size_t i = 0; i < n; i++) v[i] = (${cty})((i * k) % 200) * (${cty})0.5;
    return v;
}
int main(void) {
    size_t n = ${n};
    World w = { mk(n, 1), mk(n, 3), mk(n, 2), mk(n, 4), n };
    for (int r = 0; r < ${iters}; r++) step(&w);
    double s = 0.0;
    for (size_t i = 0; i < n; i++) s += (double)w.o0[i] + (double)w.o1[i];
    printf("%lld\\n", (long long)s);
    free(w.o0); free(w.a0); free(w.o1); free(w.a1);
    return 0;
}
`;
  return { g, c };
}

const soa9 = {
  g: `module main;
$no_alloc fn integrate(px: &mut [f32], py: &mut [f32], pz: &mut [f32], vx: &mut [f32], vy: &mut [f32], vz: &mut [f32], ax: &[f32], ay: &[f32], az: &[f32], dt: f32) {
    n := px.len();
    if py.len() < n || pz.len() < n || vx.len() < n || vy.len() < n || vz.len() < n || ax.len() < n || ay.len() < n || az.len() < n { return; }
    for i in n {
        vx[i] += ax[i] * dt;
        vy[i] += ay[i] * dt;
        vz[i] += az[i] * dt;
        px[i] += vx[i] * dt;
        py[i] += vy[i] * dt;
        pz[i] += vz[i] * dt;
    }
}
fn mk(n: u64, k: f32) -> []f32 {
    mut v := []f32::with_capacity(n);
    for i in n { v.push(k + (i % 7).f32() * 0.25); }
    v
}
fn main() {
    n: u64 = 4096;
    mut px := mk(n, 0.0); mut py := mk(n, 1.0); mut pz := mk(n, 2.0);
    mut vx := mk(n, 0.5); mut vy := mk(n, 0.25); mut vz := mk(n, 0.125);
    ax := mk(n, 0.125); ay := mk(n, 0.25); az := mk(n, 0.5);
    for _ in 37500 { integrate(&mut px[..], &mut py[..], &mut pz[..], &mut vx[..], &mut vy[..], &mut vz[..], &ax[..], &ay[..], &az[..], 0.0001220703125); }
    mut s: f64 = 0.0;
    for i in n { s += px[i].f64() + py[i].f64() + pz[i].f64(); }
    println(f"{s.i64()}");
}
`,
  c: `#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
__attribute__((noinline))
static void integrate(float *px, float *py, float *pz, float *vx, float *vy, float *vz, const float *ax, const float *ay, const float *az, size_t n, float dt) {
    for (size_t i = 0; i < n; i++) {
        vx[i] += ax[i] * dt;
        vy[i] += ay[i] * dt;
        vz[i] += az[i] * dt;
        px[i] += vx[i] * dt;
        py[i] += vy[i] * dt;
        pz[i] += vz[i] * dt;
    }
}
static float *mk(size_t n, float k) {
    float *v = (float *)malloc(n * sizeof(float));
    for (size_t i = 0; i < n; i++) v[i] = k + (float)(i % 7) * 0.25f;
    return v;
}
int main(void) {
    size_t n = 4096;
    float *px = mk(n, 0.0f), *py = mk(n, 1.0f), *pz = mk(n, 2.0f);
    float *vx = mk(n, 0.5f), *vy = mk(n, 0.25f), *vz = mk(n, 0.125f);
    float *ax = mk(n, 0.125f), *ay = mk(n, 0.25f), *az = mk(n, 0.5f);
    for (int r = 0; r < 37500; r++) integrate(px, py, pz, vx, vy, vz, ax, ay, az, n, 0.0001220703125f);
    double s = 0.0;
    for (size_t i = 0; i < n; i++) s += (double)px[i] + (double)py[i] + (double)pz[i];
    printf("%lld\\n", (long long)s);
    return 0;
}
`,
};

const nestedF32 = {
  g: `module main;
fn step_rows(rows: &mut [][]f32, gain: f32) {
    for r in rows.len() {
        n := rows[r].len();
        for i in n {
            rows[r][i] = rows[r][i] + gain;
        }
    }
}
fn main() {
    mut rows := [][]f32();
    for r in 16 {
        mut row := []f32::with_capacity(256);
        for i in 256 { row.push(((r + i) % 32).f32() * 0.25); }
        rows.push(row);
    }
    for _ in 40000 { step_rows(&mut rows, 0.125); }
    mut s: f64 = 0.0;
    for r in rows.len() {
        for i in rows[r].len() { s += rows[r][i].f64(); }
    }
    println(f"{s.i64()}");
}
`,
  c: `#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
typedef struct { float *data; size_t len; } Row;
__attribute__((noinline))
static void step_rows(Row *rows, size_t nr, float gain) {
    for (size_t r = 0; r < nr; r++) {
        size_t n = rows[r].len;
        for (size_t i = 0; i < n; i++) {
            rows[r].data[i] = rows[r].data[i] + gain;
        }
    }
}
int main(void) {
    Row rows[16];
    for (size_t r = 0; r < 16; r++) {
        rows[r].len = 256;
        rows[r].data = (float *)malloc(256 * sizeof(float));
        for (size_t i = 0; i < 256; i++) rows[r].data[i] = (float)((r + i) % 32) * 0.25f;
    }
    for (int k = 0; k < 40000; k++) step_rows(rows, 16, 0.125f);
    double s = 0.0;
    for (size_t r = 0; r < 16; r++)
        for (size_t i = 0; i < 256; i++) s += (double)rows[r].data[i];
    printf("%lld\\n", (long long)s);
    return 0;
}
`,
};

const gatherF32 = {
  g: `module main;
fn gather(out: &mut [f32], src: &[f32], idx: &[u32]) {
    n := out.len();
    if idx.len() < n || src.len() == 0 { return; }
    mask := (src.len() - 1).u32();
    for i in n {
        j := (idx[i] & mask).u64();
        out[i] += src[j];
    }
}
fn main() {
    n: u64 = 4096;
    mut out := []f32::with_capacity(n);
    mut src := []f32::with_capacity(n);
    mut idx := []u32::with_capacity(n);
    for i in n {
        out.push(0.0);
        src.push((i % 16).f32() * 0.25);
        idx.push(((i * 37 + 13) & 4095).u32());
    }
    for _ in 25000 { gather(&mut out[..], &src[..], &idx[..]); }
    mut s: f64 = 0.0;
    for i in n { s += out[i].f64(); }
    println(f"{s.i64()}");
}
`,
  c: `#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
__attribute__((noinline))
static void gather(float *out, const float *src, const uint32_t *idx, size_t n, size_t sn) {
    uint32_t mask = (uint32_t)(sn - 1);
    for (size_t i = 0; i < n; i++) {
        size_t j = (size_t)(idx[i] & mask);
        out[i] += src[j];
    }
}
int main(void) {
    size_t n = 4096;
    float *out = (float *)calloc(n, sizeof(float));
    float *src = (float *)malloc(n * sizeof(float));
    uint32_t *idx = (uint32_t *)malloc(n * sizeof(uint32_t));
    for (size_t i = 0; i < n; i++) {
        src[i] = (float)(i % 16) * 0.25f;
        idx[i] = (uint32_t)((i * 37 + 13) & 4095);
    }
    for (int r = 0; r < 25000; r++) gather(out, src, idx, n, n);
    double s = 0.0;
    for (size_t i = 0; i < n; i++) s += (double)out[i];
    printf("%lld\\n", (long long)s);
    return 0;
}
`,
};

const CASES = [
  { name: 'u8_slices', ...mkIntSlices('u8', 'uint8_t', 'u8', 37500), gateLimit: null },
  { name: 'u8_world', ...mkIntWorld('u8', 'uint8_t', 'u8', 37500), gateLimit: null },
  { name: 'u16_slices', ...mkIntSlices('u16', 'uint16_t', 'u16', 37500), gateLimit: null },
  { name: 'u16_world', ...mkIntWorld('u16', 'uint16_t', 'u16', 37500), gateLimit: null },
  { name: 'u32_slices', ...mkIntSlices('u32', 'uint32_t', 'u32', 37500), gateLimit: null },
  { name: 'u32_world', ...mkIntWorld('u32', 'uint32_t', 'u32', 37500), gateLimit: null },
  { name: 'u64_slices', ...mkIntSlices('u64', 'uint64_t', 'u64', 37500), gateLimit: null },
  { name: 'u64_world', ...mkIntWorld('u64', 'uint64_t', 'u64', 37500), gateLimit: null },
  { name: 'f32_slices', ...mkFloatSlices('f32', 'float', 37500), gateLimit: 1.25 },
  { name: 'f32_world', ...mkFloatWorld('f32', 'float', 37500), gateLimit: 1.25 },
  { name: 'f32_soa9', ...soa9, gateLimit: 1.25 },
  { name: 'f64_slices', ...mkFloatSlices('f64', 'double', 37500), gateLimit: null },
  { name: 'f64_world', ...mkFloatWorld('f64', 'double', 37500), gateLimit: null },
  { name: 'f32_nested', ...nestedF32, gateLimit: null },
  { name: 'f32_gather', ...gatherF32, gateLimit: null },
];

const useTaskset = (() => {
  try { execFileSync('taskset', ['-c', '0', 'true'], { stdio: 'ignore' }); return true; }
  catch { return false; }
})();

function timeMs(bin) {
  const t0 = performance.now();
  const out = useTaskset
    ? execFileSync('taskset', ['-c', '0', bin], { encoding: 'utf8' })
    : execFileSync(bin, [], { encoding: 'utf8' });
  const dt = performance.now() - t0;
  return { dt, out: out.trim() };
}

function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

const dir = mkdtempSync(join(tmpdir(), 'grail-ctwin-'));
const results = [];
let failed = 0;

try {
  console.log(`${'case'.padEnd(14)} ${'Grail ms'.padStart(9)} ${'C -O3 ms'.padStart(9)} ${'G/C'.padStart(7)}  parity`);
  console.log('-'.repeat(55));
  for (const tc of CASES) {
    const gsrc = join(dir, `${tc.name}.grl`);
    const csrc = join(dir, `${tc.name}.c`);
    const gbin = join(dir, `${tc.name}_g`);
    const cbin = join(dir, `${tc.name}_c`);
    writeFileSync(gsrc, tc.g);
    writeFileSync(csrc, tc.c);
    execFileSync(compiler, ['build', '--release', '-o', gbin, gsrc], { env, stdio: 'pipe' });
    execFileSync('clang', ['-O3', '-o', cbin, csrc], { stdio: 'pipe' });

    // Warmup + ABBA interleaved timing
    const g0 = timeMs(gbin);
    const c0 = timeMs(cbin);
    const parity = g0.out === c0.out;
    const gTimes = [];
    const cTimes = [];
    for (let r = 0; r < RUNS; r++) {
      if (r % 2 === 0) {
        gTimes.push(timeMs(gbin).dt);
        cTimes.push(timeMs(cbin).dt);
      } else {
        cTimes.push(timeMs(cbin).dt);
        gTimes.push(timeMs(gbin).dt);
      }
    }
    const gm = median(gTimes);
    const cm = median(cTimes);
    const ratio = gm / cm;
    let status = parity ? 'OK' : `MISMATCH (G=${g0.out} vs C=${c0.out})`;
    if (!parity) failed++;
    if (gate && tc.gateLimit && ratio > tc.gateLimit) {
      status += ` GATE FAIL (>${tc.gateLimit}x)`;
      failed++;
    }
    console.log(`${tc.name.padEnd(14)} ${gm.toFixed(2).padStart(9)} ${cm.toFixed(2).padStart(9)} ${(ratio.toFixed(2) + 'x').padStart(7)}  ${status}`);
    results.push({ name: tc.name, grail_ms: +gm.toFixed(3), c_ms: +cm.toFixed(3), ratio: +ratio.toFixed(3), parity, gateLimit: tc.gateLimit });
  }
  const ratios = results.map(r => r.ratio);
  const geomean = Math.exp(ratios.reduce((a, b) => a + Math.log(b), 0) / ratios.length);
  console.log('-'.repeat(55));
  console.log(`geomean Grail/C: ${geomean.toFixed(3)}x across ${results.length} C-twin cases`);
  if (savePath) {
    writeFileSync(savePath, JSON.stringify({ timestamp: new Date().toISOString(), compiler, runs: RUNS, geomean: +geomean.toFixed(4), results }, null, 2) + '\n');
    console.log(`saved ${savePath}`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}

if (failed > 0) process.exit(1);
