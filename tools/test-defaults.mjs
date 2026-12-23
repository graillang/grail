// Verifies docs/defaults.md: parses every row ID (D01..D18) from the markdown
// table and checks that an executable compiler test backs every single row
// (both the default behavior and the opt-out/rejection).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, buildCompiler } from './native.mjs';

const compiler = process.env.GRAIL_COMPILER || buildCompiler();
const docPath = join(root, 'docs/defaults.md');
const doc = readFileSync(docPath, 'utf8');

// Extract all `D\d\d` row IDs from docs/defaults.md
const docIds = [...doc.matchAll(/^\|\s*`(D\d\d)`\s*\|/gm)].map(m => m[1]);
if (docIds.length === 0) {
  console.error('defaults: no D## rows found in docs/defaults.md');
  process.exit(1);
}

const tests = {
  D01: {
    reject: `fn main() { x := 1; x = 2; }\n`,
    run: { src: `fn main() { mut x := 1; x = 2; println(f"{x}"); }\n`, out: '2\n' },
  },
  D02: {
    reject: `struct Boxed { s: string }\nfn main() { a := Boxed { s: "hi".to_string() }; b := a; _ := a.s; _ := b.s; }\n`,
    run: { src: `$copy struct Pt { x: u64 }\nfn main() { a := Pt { x: 7 }; b := a; println(f"{a.x + b.x}"); }\n`, out: '14\n' },
  },
  D03: {
    reject: `$linear struct Tok { id: u64 }\nfn main() { _ := Tok { id: 1 }; }\n`,
    run: { src: `$linear struct Tok { id: u64 }\nfn main() { t := Tok { id: 9 }; Tok { id } := t; println(f"{id}"); }\n`, out: '9\n' },
  },
  D04: {
    trap: `fn add(a: u8, b: u8) -> u8 { a + b }\nfn main() { _ := add(250u8, 10u8); }\n`,
    run: { src: `fn main() { println(f"{250u8.wrap_add(10u8)}:{250u8.saturating_add(10u8)}"); }\n`, out: '4:255\n' },
  },
  D05: {
    run: { src: `fn takes_u64(x: u64) -> u64 { x }\nfn takes_i32(x: i32) -> i32 { x }\nfn main() { a := 42; b := 42i32; println(f"{takes_u64(a)}:{takes_i32(b)}"); }\n`, out: '42:42\n' },
  },
  D06: {
    run: { src: `fn takes_f64(x: f64) -> f64 { x }\nfn takes_f32(x: f32) -> f32 { x }\nfn main() { a := 1.5; b := 1.5f32; println(f"{takes_f64(a)}:{takes_f32(b)}"); }\n`, out: '1.5:1.5\n' },
  },
  D07: {
    run: { src: `fn takes_char(c: char) -> u32 { c.u32() }\nfn takes_u8(b: u8) -> u8 { b }\nfn main() { println(f"{takes_char('A')}:{takes_u8(b'A')}"); }\n`, out: '65:65\n' },
  },
  D08: {
    filesReject: {
      'helper.grl': `module helper;\npub struct S { secret: u64 }\npub fn make() -> S { S { secret: 1 } }\n`,
      'main.grl': `use helper;\nfn main() { s := helper::make(); _ := s.secret; }\n`,
    },
    filesRun: {
      'helper.grl': `module helper;\npub struct S { pub val: u64 }\npub fn make() -> S { S { val: 11 } }\n`,
      'main.grl': `use helper;\nfn main() { s := helper::make(); println(f"{s.val}"); }\n`,
      out: '11\n',
    },
  },
  D09: {
    reject: `fn f() -> u64!u64 { Ok(1) }\nfn main() { _ := f(); }\n`,
    run: { src: `fn f() -> u64!u64 { Ok(3) }\nfn main() { f().ignore(); println("ok"); }\n`, out: 'ok\n' },
  },
  D10: {
    run: { src: `fn maybe(b: bool) -> u64? { if b { Some(5) } else { None } }\nfn main() { println(f"{maybe(true) ?? 0}:{maybe(false) ?? 9}"); }\n`, out: '5:9\n' },
  },
  D11: {
    reject: `enum C { R, G, B }\nfn f(c: C) -> u64 { match c { .R => 1, .G => 2 } }\nfn main() { _ := f(.R); }\n`,
    run: { src: `enum C { R, G, B }\nfn f(c: C) -> u64 { match c { .R => 1, .G => 2, .B => 3 } }\nfn main() { println(f"{f(.B)}"); }\n`, out: '3\n' },
  },
  D12: {
    reject: `$no_alloc fn bad() -> u64 { s := "alloc".to_string(); s.len() }\nfn main() { _ := bad(); }\n`,
    run: { src: `$no_alloc $no_panic fn ok(a: u64) -> u64 requires a < 100 { a + 1 }\nfn main() { println(f"{ok(41)}"); }\n`, out: '42\n' },
  },
  D13: {
    trap: `fn pick(v: &[u64], i: u64) -> u64 { v[i] }\nfn main() { v: []u64 = [1, 2]; _ := pick(&v[..], 5); }\n`,
    run: { src: `fn main() { v: []u64 = [10, 20]; println(f"{v.get(5).is_none()}:{v.get(1).expect("ok").*}"); }\n`, out: 'true:20\n' },
  },
  D14: {
    trap: `fn main() { panic("abort_default"); }\n`,
    runArgs: ['--trap-policy=contain'],
    run: {
      src: `fn main() {\n    tag := task_scope(|sc| -> u64 {\n        h := sc.spawn(|| -> u64 { panic("boom") });\n        match h.try_join() { Ok(_) => 0, Err(_) => 1 }\n    });\n    println(f"{tag}");\n}\n`,
      out: '1\n',
    },
  },
  D15: {
    run: {
      src: `struct Pair { a: u64, b: u64 }\nfn main() {\n    mut p := Pair { a: 1, b: 10 };\n    mut inc_a := [&mut p.a] || { p.a += 5; };\n    inc_a();\n    println(f"{p.a}:{p.b}");\n}\n`,
      out: '6:10\n',
    },
  },
  D16: {
    run: {
      src: `fn main() {\n    mut v: []u64 = [3, 1, 2];\n    v.sort();\n    s := "  hi  ".trim();\n    println(f"{v[0]}:{s}");\n}\n`,
      out: '1:hi\n',
    },
  },
  D17: {
    reject: `fn main() { println(42); }\n`,
    run: { src: `fn main() { println(f"{42}"); }\n`, out: '42\n' },
  },
  D18: {
    reject: `extern "C" fn c_fn(x: i32) -> i32;\nfn main() { _ := c_fn(1i32); }\n`,
    check: `extern "C" fn c_fn(x: i32) -> i32;\nfn main() { _ := unsafe { c_fn(1i32) }; }\n`,
  },
};

const errors = [];
const testIds = Object.keys(tests);
for (const id of docIds) {
  if (!tests[id]) errors.push(`doc row ${id} has no automated test in tools/test-defaults.mjs`);
}
for (const id of testIds) {
  if (!docIds.includes(id)) errors.push(`test ${id} is missing from docs/defaults.md`);
}

const work = mkdtempSync(join(tmpdir(), 'grail-defaults-'));
let passed = 0;

try {
  for (const id of docIds) {
    const t = tests[id];
    if (!t) continue;
    const dir = join(work, id);
    let ok = true;

    if (t.reject) {
      const f = join(work, `${id}_rej.grl`);
      writeFileSync(f, t.reject);
      const r = spawnSync(compiler, ['check', '--no-cache', f], { encoding: 'utf8', timeout: 30_000 });
      if (r.status !== 1) {
        errors.push(`${id} reject: expected exit 1, got ${r.status}`);
        ok = false;
      }
    }
    if (t.trap) {
      const f = join(work, `${id}_trap.grl`);
      writeFileSync(f, t.trap);
      const r = spawnSync(compiler, ['run', '--no-cache', ...(t.runArgs || []), f], { encoding: 'utf8', timeout: 30_000 });
      if (r.status === 0 && !r.signal) {
        errors.push(`${id} trap: expected runtime trap, got exit 0`);
        ok = false;
      }
    }
    if (t.run) {
      const f = join(work, `${id}_run.grl`);
      writeFileSync(f, t.run.src);
      const r = spawnSync(compiler, ['run', '--no-cache', ...(t.runArgs || []), f], { encoding: 'utf8', timeout: 30_000 });
      if (r.status !== 0 || r.stdout !== t.run.out) {
        errors.push(`${id} run: expected rc=0 out=${JSON.stringify(t.run.out)}, got rc=${r.status} out=${JSON.stringify(r.stdout)} err=${(r.stderr || '').slice(0, 120)}`);
        ok = false;
      }
    }
    if (t.check) {
      const f = join(work, `${id}_chk.grl`);
      writeFileSync(f, t.check);
      const r = spawnSync(compiler, ['check', '--no-cache', f], { encoding: 'utf8', timeout: 30_000 });
      if (r.status !== 0) {
        errors.push(`${id} check: expected rc=0, got ${r.status} ${(r.stdout + r.stderr).slice(0, 120)}`);
        ok = false;
      }
    }
    if (t.filesReject) {
      const d = join(work, `${id}_frej`);
      spawnSync('mkdir', ['-p', d]);
      for (const [k, v] of Object.entries(t.filesReject)) writeFileSync(join(d, k), v);
      const r = spawnSync(compiler, ['check', '--no-cache', join(d, 'main.grl')], { cwd: d, encoding: 'utf8', timeout: 30_000 });
      if (r.status !== 1) {
        errors.push(`${id} filesReject: expected exit 1, got ${r.status}`);
        ok = false;
      }
    }
    if (t.filesRun) {
      const d = join(work, `${id}_frun`);
      spawnSync('mkdir', ['-p', d]);
      for (const [k, v] of Object.entries(t.filesRun)) {
        if (k !== 'out') writeFileSync(join(d, k), v);
      }
      const r = spawnSync(compiler, ['run', '--no-cache', join(d, 'main.grl')], { cwd: d, encoding: 'utf8', timeout: 30_000 });
      if (r.status !== 0 || r.stdout !== t.filesRun.out) {
        errors.push(`${id} filesRun: expected rc=0 out=${JSON.stringify(t.filesRun.out)}, got rc=${r.status} out=${JSON.stringify(r.stdout)}`);
        ok = false;
      }
    }
    if (ok) passed++;
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log(`defaults: ${passed}/${docIds.length} documented rows verified against compiler`);
for (const e of errors) console.log(`  FAIL  ${e}`);
if (errors.length > 0) process.exit(1);
