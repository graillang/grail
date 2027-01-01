// Formatter and `grail` command-line tool regressions (host + cross-target formatter/builds).
import * as fs from 'node:fs';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, readdirSync, copyFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { root, compilerSources, hostTarget, buildCompiler, bootstrapCompiler, assemble, command, execute } from './native.mjs';

const grail = buildCompiler();
// 0. A second build with nothing changed does no work: the same compiler, not rebuilt, from a
// bootstrap that is not assembled again. Its key once named the bootstrap's mtime, and the bootstrap
// was re-assembled on every call, so every `build` rebuilt the compiler.
{
  const base = bootstrapCompiler();
  const before = [fs.statSync(grail).mtimeMs, fs.statSync(base).mtimeMs];
  const started = Date.now();
  assert.equal(buildCompiler(), grail, 'a second build with nothing changed names another compiler');
  assert.equal(bootstrapCompiler(), base);
  assert.deepEqual([fs.statSync(grail).mtimeMs, fs.statSync(base).mtimeMs], before, 'a second build rewrote the compiler or its bootstrap');
  assert.ok(Date.now() - started < 5000, `a second build with nothing changed took ${Date.now() - started} ms`);
}
// One directory per process: concurrent runs in one checkout (a landing retest beside a manual run)
// must not delete each other's projects or overwrite each other's linker logs. A failed run keeps
// its directory for inspection.
mkdirSync(join(root, '.work'), { recursive: true });
const work = fs.mkdtempSync(join(root, '.work/cli-tests-'));
process.on('exit', code => { if (code === 0) rmSync(work, { recursive: true, force: true }); });
const run = (args, cwd = work, ok = true, env = process.env) => {
  const r = spawnSync(grail, args, { cwd, encoding: 'utf8', timeout: 600_000, env });
  if (ok) assert.equal(r.status, 0, `grail ${args.join(' ')}: ${r.stdout}${r.stderr}`);
  return r;
};
let checks = 0;

// A migration sees every bare failure, even on repeated dry runs. A cached build performed by
// the migration must not make a subsequent ordinary build accept the unmigrated program.
{
  const dir = join(work, 'err-migration');
  mkdirSync(dir);
  const file = join(dir, 'example.grl');
  const source = '// π\nenum Fault { Oops }\nfn f() -> Fault!u64 { return Fault::Oops; }\nfn main() { f().ignore(); }\n';
  writeFileSync(file, source);
  const env = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'cache') };
  const args = ['build', ...(hostTarget === 'x86_64' ? ['--cache'] : []), 'example.grl'];
  const migrate = (...flags) => {
    const r = spawnSync('bun', [join(root, 'tools/migrate-err.mjs'), dir, ...flags, '--', grail, ...args], { cwd: dir, env, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  assert.match(migrate('--dry-run'), /would fix 1 in example\.grl/);
  assert.equal(readFileSync(file, 'utf8'), source);
  const bad = run(args, dir, false, env);
  assert.equal(bad.status, 1, 'a migration must not prime the normal cache');
  assert.match(bad.stderr + bad.stdout, /write `Err/);
  assert.match(migrate(), /fixed 1 in example\.grl/);
  assert.equal(readFileSync(file, 'utf8'), source.replace('return Fault::Oops;', 'return Err(Fault::Oops);'));
  run(args, dir, true, env);
  assert.match(migrate(), /0 bare failures/);
  checks++;
}

// 1. Golden layout.
const messy = join(work, 'messy.grl');
copyFileSync(join(root, 'tests/fmt/messy.grl'), messy);
// grail explain: an error code's explanation, and a refusal for a code that does not exist.
{
  const known = run(['explain', 'E0004']);
  assert.equal(known.status, 0, `grail explain E0004 failed: ${known.stderr ?? ''}`);
  assert.match(known.stdout, /^E0004: type mismatch/, 'grail explain prints the code and its title first'); checks++;
  for (const code of ['E0015', 'E0022', 'E6101', 'E6102', 'E6103', 'E6104', 'E6113', 'E6191', 'E6220']) {
    assert.ok(run(['explain', code]).stdout.startsWith(`${code}: `));
    checks++;
  }
  const unknown = run(['explain', 'E9999'], undefined, false);
  assert.equal(unknown.status, 1, 'an unknown error code is refused'); checks++;
}
{
  const before = readFileSync(messy);
  const preview = run(['fmt', '--json', messy]);
  const rows = preview.stdout.trim().split('\n').map(s => JSON.parse(s));
  assert.deepEqual(rows.map(e => e.event), ['start', 'edit', 'terminal']);
  const edit = rows[1];
  assert.match(edit.source, /^[0-9a-f]{64}$/);
  assert.equal(edit.start, 0);
  assert.equal(edit.end, before.length);
  assert.equal(edit.text, readFileSync(join(root, 'tests/fmt/messy.expected.grl'), 'utf8'));
  assert.equal(rows[2].status, 'ok');
  assert.equal(rows[2].changed, 1);
  assert.equal(run(['fmt', '--json', '--check', messy], work, false).status, 1);
  assert.deepEqual(readFileSync(messy), before, 'preview never writes');
  const raw = join(work, 'bad-utf8.grl');
  writeFileSync(raw, Buffer.from([47,47,255]));
  const refused = run(['fmt', '--json', raw], work, false);
  assert.equal(refused.status, 1);
  assert.equal(JSON.parse(refused.stdout.trim().split('\n').at(-1)).status, 'error');
  assert.deepEqual(readFileSync(raw), Buffer.from([47,47,255]));
  rmSync(raw);
  checks += 12;
}
run(['fmt', messy]);
assert.equal(readFileSync(messy, 'utf8'), readFileSync(join(root, 'tests/fmt/messy.expected.grl'), 'utf8'), 'golden formatting');
assert.equal(run(['fmt', '--check', messy]).status, 0); checks++;

// Trial 8: a long `if` expression stays `if cond {` on its line with both branches as blocks (the
// condition is not split at `>=`), and `fmt --check` prints the differing original/formatted hunk.
{
  const dir = join(work, 'fmt-if-expr');
  mkdirSync(dir, { recursive: true });
  const src = join(dir, 'main.grl');
  writeFileSync(src, 'fn route(x: u64) -> u64 { x }\nfn respond(a: &str, b: &str) -> u64 { a.len().u64() + b.len().u64() }\nfn main() {\n    parts := []u64[1, 2];\n    reply := if parts.len() >= 2 { route(parts[0]) } else { respond("400 Bad Request", "a very long error message that pushes this line past the hundred column limit for sure yes") };\n    println(f"{reply}");\n}\n');
  const chk = run(['fmt', '--check', 'main.grl'], dir, false);
  assert.equal(chk.status, 1, 'unformatted file reported');
  assert.match(chk.stdout, /first difference at line 1/);
  assert.match(chk.stdout, /^  - fn route\(x: u64\) -> u64 \{ x \}$/m, 'diff shows the original line with -');
  assert.match(chk.stdout, /^  \+ fn route\(x: u64\) -> u64 \{$/m, 'diff shows the formatted line with +');
  run(['fmt', 'main.grl'], dir);
  const text = readFileSync(src, 'utf8');
  assert.match(text, /^    reply := if parts\.len\(\) >= 2 \{$/m, 'if header stays on one line with its condition');
  assert.match(text, /^    \} else \{$/m, 'else branch is a block');
  assert.equal(run(['fmt', '--check', 'main.grl'], dir).status, 0, 'second pass is a fixed point');
  checks += 4;
}

// Local spelling changes are mechanical, imports are type-directed. Check both
// the text and behavior on each pass. Never infer an import from `sort` alone.
for (const row of JSON.parse(readFileSync(join(root, 'tests/fmt/surface-v1.json'), 'utf8'))) {
  const dir = join(work, `migration-${row.name}`);
  mkdirSync(dir, { recursive: true });
  const source = join(dir, 'main.grl');
  writeFileSync(source, row.before);
  for (let pass = 0; pass < 2; pass++) {
    run(['fmt', '--migrate', 'main.grl'], dir);
    assert.equal(readFileSync(source, 'utf8'), row.after, row.name);
    if (row.add) {
      const r = run(['check', 'main.grl'], dir, false);
      assert.equal(r.status, 1, `${row.name}: expected manual import`);
      assert.ok((r.stdout + r.stderr).includes(row.reason), r.stdout + r.stderr);
      writeFileSync(source, row.add + row.after);
    }
    assert.equal(run(['run', 'main.grl'], dir).stdout, row.stdout, row.name);
    if (row.add) writeFileSync(source, row.after);
    checks++;
  }
}

// A reference written against the `!` of an error type (and after a prefix `!`) stays a prefix: the
// formatter once wrote `u64!&[u8]` as `u64!& [u8]` and `Error!&a str` as `Error!& a str`.
{
  const bang = join(work, 'bang.grl');
  const text = 'fn f(v: &[u8]) -> u64!&[u8] {\n    return v;\n}\nfn g<a>(s: &a str) -> Error!&a str {\n    return s;\n}\nfn h(x: u64) -> bool {\n    return !&x == 0;\n}\nfn k(a: u64, b: u64) -> u64 {\n    return a & b;\n}\n';
  writeFileSync(bang, text);
  run(['fmt', bang]);
  assert.equal(readFileSync(bang, 'utf8'), text, 'grail fmt keeps `!&` written together');
  checks++;
}
{
  const arr = join(work, 'fmt-array-ref.grl');
  const text = 'fn f(xs: [10]&str, ys: [10]&mut u64, zs: [2][10]&str, d: &[u64]) -> u64 {\n    a: [1]&str = ["ok"];\n    _ := xs;\n    _ := ys;\n    _ := zs;\n    _ := a;\n    d[0] & 3\n}\n';
  writeFileSync(arr, 'fn f(xs: [10]&str, ys: [10]&mut u64, zs: [2][10]&str, d: &[u64]) -> u64 {\n    a: [1]&str = ["ok"];\n    _ := xs;\n    _ := ys;\n    _ := zs;\n    _ := a;\n    d[0]&3\n}\n');
  run(['fmt', arr]);
  assert.equal(readFileSync(arr, 'utf8'), text, 'grail fmt keeps `[N]&T` tight and spaces `d[0] & 3`');
  assert.equal(run(['fmt', '--check', arr]).status, 0);
  checks++;
}

// Long lines break at their loosest structure: a signature at its parameter list (generic bounds
// stay whole), an operator chain only at its lowest-precedence operators, and a closure argument
// as one item. Value parameters are generic, and a hand-broken parameter list stays one per line.
{
  const wrap = join(work, 'wrap.grl');
  writeFileSync(wrap, "pub fn insert<K: Hash + Equal + Send + Share, V: Send + Share + Owned>(map: &Map<K, V>, key: K, value: V) -> V? { None }\nfn valid(s: &S, slots: &S[]) -> bool { s.slot < slots.len() && slots[s.slot].kind == s.kind && slots[s.slot].instance == s.instance + 1000 }\nstruct Bounded<T, @N: u64> {\n    items: []T\n}\nfn kept(\n    a: u64,\n    b: u64\n) -> u64 {\n    return a + b;\n}\nfn joined(a: u64, b: u64) -> u64 {\n    return a + b;\n}\nfn closure_arg() {\n    target.write_with(Insert { key: key, value: value }, |m: &mut [K: V], job: Insert<K, V>| -> V? m.insert(job.key, job.value));\n}\n");
  run(['fmt', wrap]);
  assert.equal(readFileSync(wrap, 'utf8'), "pub fn insert<K: Hash + Equal + Send + Share, V: Send + Share + Owned>(\n    map: &Map<K, V>,\n    key: K,\n    value: V\n) -> V? {\n    None\n}\nfn valid(s: &S, slots: &S[]) -> bool {\n    s.slot < slots.len()\n        && slots[s.slot].kind == s.kind\n        && slots[s.slot].instance == s.instance + 1000\n}\nstruct Bounded<T, @N: u64> {\n    items: []T\n}\nfn kept(\n    a: u64,\n    b: u64\n) -> u64 {\n    return a + b;\n}\nfn joined(a: u64, b: u64) -> u64 {\n    return a + b;\n}\nfn closure_arg() {\n    target.write_with(\n        Insert { key: key, value: value },\n        |m: &mut [K: V], job: Insert<K, V>| -> V? m.insert(job.key, job.value)\n    );\n}\n", 'wrapping follows structure and precedence');
  run(['fmt', wrap]);
  assert.equal(readFileSync(wrap, 'utf8'), "pub fn insert<K: Hash + Equal + Send + Share, V: Send + Share + Owned>(\n    map: &Map<K, V>,\n    key: K,\n    value: V\n) -> V? {\n    None\n}\nfn valid(s: &S, slots: &S[]) -> bool {\n    s.slot < slots.len()\n        && slots[s.slot].kind == s.kind\n        && slots[s.slot].instance == s.instance + 1000\n}\nstruct Bounded<T, @N: u64> {\n    items: []T\n}\nfn kept(\n    a: u64,\n    b: u64\n) -> u64 {\n    return a + b;\n}\nfn joined(a: u64, b: u64) -> u64 {\n    return a + b;\n}\nfn closure_arg() {\n    target.write_with(\n        Insert { key: key, value: value },\n        |m: &mut [K: V], job: Insert<K, V>| -> V? m.insert(job.key, job.value)\n    );\n}\n", 'wrapped output is a fixed point');
  checks += 2;
}

// A capture list opens the closure after it: `[copy k] |x| x + k` keeps its bars tight, as do `^`
// boxed closures and `keep` callback parameters; a `|` after an index stays a binary operator. A
// line too long to fit never breaks inside a capture list.
{
  const caps = join(work, 'captures.grl');
  const text = 'fn adder(k: u64) -> Box<Fn(u64) -> u64> {\n    Box::new([copy k] |x| x + k)\n}\nfn make(k: u64) -> Fn(u64) -> u64 {\n    [copy k] fn tri(n: u64) -> u64 {\n        n * k\n    }\n    tri\n}\nfn main() {\n    mut n := 1;\n    v := []u64[1, 2];\n    mut f := [&mut n, &v] || {\n        n += v.len();\n        n\n    };\n    g := [move v] |x: u64| -> u64 { x };\n    t := thread::spawn<u64>(thread::config(), [move mine, copy each, copy p] |ctx: &thread::Ctx| -> u64 {\n        q := p + each;\n        q\n    });\n    m := []u64[1, 2];\n    x := m[0] | m[1];\n}\n';
  writeFileSync(caps, text);
  run(['fmt', caps]);
  assert.equal(readFileSync(caps, 'utf8'), text, 'grail fmt keeps capture lists and Box::new closures');
  checks++;
}

// After a postfix dereference an operator is binary (`hash.* ^ x` once lost its space), and a generic
// list holding a callable bound with a reference, an optional or an error type stays generic, in a
// method as at the top level (`pub fn any<Cb: FnMut(&u64) -> bool>` once came out spaced as compares).
{
  const bounds = join(work, 'bounds.grl');
  writeFileSync(bounds, "struct S {\n    v: u64\n}\nimpl S {\n    pub fn any<Cb: FnMut(&u64) -> bool>(&self, test: Cb) -> bool {\n        false\n    }\n}\npub fn top<Cb: FnMut(&u64) -> bool>(s: &S, test: Cb) -> bool {\n    false\n}\nfn f(hash: &mut u64, value: u64, a: u64) -> u64 {\n    hash.* = hash.* ^ ((value >> 8) & 255);\n    b := a ^ (value & 3);\n    b\n}\n");
  run(['fmt', bounds]);
  assert.equal(readFileSync(bounds, 'utf8'), "struct S {\n    v: u64\n}\nimpl S {\n    pub fn any<Cb: FnMut(&u64) -> bool>(&self, test: Cb) -> bool {\n        false\n    }\n}\npub fn top<Cb: FnMut(&u64) -> bool>(s: &S, test: Cb) -> bool {\n    false\n}\nfn f(hash: &mut u64, value: u64, a: u64) -> u64 {\n    hash.* = hash.* ^ ((value >> 8) & 255);\n    b := a ^ (value & 3);\n    b\n}\n", 'fmt keeps callable bounds and xor after `.*`');
  checks++;
}

// A callable property list is rewritten into the one canonical order the compiler prints
// (docs/design/consolidation-plans.md, D6): retention (`keep`, `Owned`), capabilities (`Send`,
// `Share`, `thread_affine`), the lifetime, invocation effects in effect order, then `drop(...)` in
// that order; `pure` is expanded to the four effect properties it stands for. A list holding a
// comment is left exactly as written, and a second pass changes nothing.
{
  const props = join(work, 'props.grl');
  writeFileSync(props, 'fn f<s>(g: $no_block FnMut<drop($no_block, $no_alloc), s, Send>() -> u64) -> u64 {\n    0\n}\nfn k(p: $no_host $no_alloc fn(u64) -> u64) -> u64 {\n    0\n}\nfn m(g: Fn<Send, /* why */ Share>() -> u64) -> u64 {\n    0\n}\nfn main() {}\n');
  run(['fmt', props]);
  const once = readFileSync(props, 'utf8');
  assert.equal(once, 'fn f<s>(g: $no_block FnMut<Send, s, drop($no_alloc $no_block)>() -> u64) -> u64 {\n    0\n}\nfn k(p: $no_host $no_alloc fn(u64) -> u64) -> u64 {\n    0\n}\nfn m(g: Fn<Send, /* why */ Share>() -> u64) -> u64 {\n    0\n}\nfn main() {}\n', 'fmt canonicalises callable property lists');
  run(['fmt', props]);
  assert.equal(readFileSync(props, 'utf8'), once, 'canonical callable properties are a fixed point');
  checks += 2;
}

// A closure with a block body inside a record literal keeps its lines (it was flattened, arms and
// all, onto the literal's line), an impl's owner type stays a separate word (`impl<T> [T]`), and a
// long signature breaks at its parameters, not inside a callable bound.
{
  const blocks = join(work, 'closure-blocks.grl');
  writeFileSync(blocks, "pub struct Iter<T> {\n    pub step: FnMut() -> T?\n}\nimpl<T> Iter<T> {\n    pub fn next(&mut self) -> T? {\n        return (self.step)();\n    }\n    pub fn map<U>(self, f: FnMut<Owned>(T) -> U) -> Iter<U> {\n        mut src := self;\n        mut g := f;\n        return Iter { step: || -> U? {\n            match src.next() {\n                Some(x) => {\n                    return Some(g(x));\n                },\n                None => {\n                    return None;\n                }\n            }\n        } };\n    }\n    pub fn filter<a>(self, keep: FnMut<Owned>((&a T)) -> bool) -> Iter<T> {\n        mut src := self;\n        mut k := keep;\n        return Iter { step: || -> T? {\n            while let Some(x) = src.next() {\n                if k(&x) {\n                    return Some(x);\n                }\n            }\n            return None;\n        } };\n    }\n}\nimpl<T> [T] {\n    pub fn second(&self) -> u64 {\n        return 2;\n    }\n}\nfn filter_step<b, d, T, A, K: FnMut((&T)) -> bool, H: FnMut(A, T) -> A>(\n    keep: &b mut K,\n    step: &d mut H,\n    acc: A,\n    x: T\n) -> A {\n    if keep(&x) {\n        return step(acc, x);\n    }\n    return acc;\n}\n");
  run(['fmt', blocks]);
  assert.equal(readFileSync(blocks, 'utf8'), "pub struct Iter<T> {\n    pub step: FnMut() -> T?\n}\nimpl<T> Iter<T> {\n    pub fn next(&mut self) -> T? {\n        return (self.step)();\n    }\n    pub fn map<U>(self, f: FnMut<Owned>(T) -> U) -> Iter<U> {\n        mut src := self;\n        mut g := f;\n        return Iter { step: || -> U? {\n            match src.next() {\n                Some(x) => {\n                    return Some(g(x));\n                },\n                None => {\n                    return None;\n                }\n            }\n        } };\n    }\n    pub fn filter<a>(self, keep: FnMut<Owned>((&a T)) -> bool) -> Iter<T> {\n        mut src := self;\n        mut k := keep;\n        return Iter { step: || -> T? {\n            while let Some(x) = src.next() {\n                if k(&x) {\n                    return Some(x);\n                }\n            }\n            return None;\n        } };\n    }\n}\nimpl<T> [T] {\n    pub fn second(&self) -> u64 {\n        return 2;\n    }\n}\nfn filter_step<b, d, T, A, K: FnMut((&T)) -> bool, H: FnMut(A, T) -> A>(\n    keep: &b mut K,\n    step: &d mut H,\n    acc: A,\n    x: T\n) -> A {\n    if keep(&x) {\n        return step(acc, x);\n    }\n    return acc;\n}\n", 'fmt keeps block closures, impl owners and bounds');
  checks++;
}

// A `match` in an initializer or a `return` with a block arm keeps one arm per line (it was packed
// onto the statement's line with a dangling brace); a match of plain values stays on one line.
{
  const arms = join(work, 'match-arms.grl');
  writeFileSync(arms, "fn pick(a: u32?, b: u32?) -> u32 {\n    x := match a {\n        Some(v) => v,\n        None => {\n            return 0;\n        }\n    };\n    y := match b { Some(v) => v, None => 0 };\n    return match a {\n        Some(v) => v + x + y,\n        None => {\n            println(\"none\");\n            x\n        }\n    };\n}\n");
  run(['fmt', arms]);
  assert.equal(readFileSync(arms, 'utf8'), "fn pick(a: u32?, b: u32?) -> u32 {\n    x := match a {\n        Some(v) => v,\n        None => {\n            return 0;\n        }\n    };\n    y := match b { Some(v) => v, None => 0 };\n    return match a {\n        Some(v) => v + x + y,\n        None => {\n            println(\"none\");\n            x\n        }\n    };\n}\n", 'fmt keeps initializer match arms on their lines');
  checks++;
}

// An explicit pointer type argument on a method call stays generic (`mut_ptr<^Selector>()` was
// spaced as two comparisons), as does a `*mut T` argument; a binary `^` is still spaced.
{
  const ptrs = join(work, 'pointer-args.grl');
  writeFileSync(ptrs, "fn sel(at: u64) -> u64 {\n    p := from_exposed<^Selector>(at).as_ref();\n    q := Box<*mut u64>::empty();\n    return p + q + (at ^ 3);\n}\n");
  run(['fmt', ptrs]);
  assert.equal(readFileSync(ptrs, 'utf8'), "fn sel(at: u64) -> u64 {\n    p := from_exposed<^Selector>(at).as_ref();\n    q := Box<*mut u64>::empty();\n    return p + q + (at ^ 3);\n}\n", 'fmt keeps pointer type arguments generic');
  checks++;
}

// A long assignment to a dereferenced place breaks its right-hand side: the `*` of `error.*` is not
// a product to break before (that wrote `error.` and `* = ...`, which no longer parses).
{
  const place = join(work, 'deref-place.grl');
  writeFileSync(place, "fn describe(error: &mut string, name: &string, left: u64) {\n    error.* = \"layer \" + name.to_string() + \" not fully consumed (\" + left.to_string() + \" bytes left) and then some\";\n}\nfn more(error: &mut string, name: &string) {\n    error.* = name.to_string().trim().to_upper().replace(\"a\", \"b\").replace(\"c\", \"d\").replace(\"e\", \"f\").to_string();\n}\nfn main() {\n    mut e := \"\".to_string();\n    describe(&mut e, &\"x\".to_string(), 3);\n    more(&mut e, &\"y\".to_string());\n    println(e);\n}\n");
  run(['fmt', place]);
  assert.equal(readFileSync(place, 'utf8'), "fn describe(error: &mut string, name: &string, left: u64) {\n    error.* = \"layer \"\n        + name.to_string()\n        + \" not fully consumed (\"\n        + left.to_string()\n        + \" bytes left) and then some\";\n}\nfn more(error: &mut string, name: &string) {\n    error.* = name\n        .to_string()\n        .trim()\n        .to_upper()\n        .replace(\"a\", \"b\")\n        .replace(\"c\", \"d\")\n        .replace(\"e\", \"f\")\n        .to_string();\n}\nfn main() {\n    mut e := \"\".to_string();\n    describe(&mut e, &\"x\".to_string(), 3);\n    more(&mut e, &\"y\".to_string());\n    println(e);\n}\n", 'fmt never breaks inside a dereferenced place');
  const checked = run(['check', place], undefined, false);
  assert.equal(checked.status, 0, `the wrapped assignment does not check:\n${checked.stdout}${checked.stderr}`);
  checks += 2;
}

// An attribute with arguments (`$derive(Hash)`) ends with its `)`: the item after it is laid out
// as an item. It once sent the rest of the file into list layout (`$derive(\n    Hash\n) struct`,
// `} impl`, a `,` after each method), and the output no longer parsed.
{
  const derived = join(work, 'derive-attribute.grl');
  writeFileSync(derived, "use hash;\nuse ops;\n\n$derive(Hash)\nstruct CellKey {\n    x: i64,\n    y: i64\n}\nimpl ops::Eq for CellKey {\n    fn eq(&self, other: &Self) -> bool {\n        self.x == other.x && self.y == other.y\n    }\n}\npub struct Paths {\n    pub active: bool\n}\nfn main() -> u64 {\n    k := CellKey { x: 1, y: 2 };\n    println(f\"{k.x}\");\n    0\n}\n");
  run(['fmt', derived]);
  assert.equal(readFileSync(derived, 'utf8'), "use hash;\nuse ops;\n\n$derive(Hash)\nstruct CellKey {\n    x: i64,\n    y: i64\n}\nimpl ops::Eq for CellKey {\n    fn eq(&self, other: &Self) -> bool {\n        self.x == other.x && self.y == other.y\n    }\n}\npub struct Paths {\n    pub active: bool\n}\nfn main() -> u64 {\n    k := CellKey { x: 1, y: 2 };\n    println(f\"{k.x}\");\n    0\n}\n", 'fmt lays out the item after an attribute');
  run(['fmt', derived]);
  assert.equal(readFileSync(derived, 'utf8'), "use hash;\nuse ops;\n\n$derive(Hash)\nstruct CellKey {\n    x: i64,\n    y: i64\n}\nimpl ops::Eq for CellKey {\n    fn eq(&self, other: &Self) -> bool {\n        self.x == other.x && self.y == other.y\n    }\n}\npub struct Paths {\n    pub active: bool\n}\nfn main() -> u64 {\n    k := CellKey { x: 1, y: 2 };\n    println(f\"{k.x}\");\n    0\n}\n", 'and the result is a fixed point');
  const checked = run(['check', derived], undefined, false);
  assert.equal(checked.status, 0, `the formatted file does not check:\n${checked.stdout}${checked.stderr}`);
  // `extern "C" [as "..."] fn ... { ... }` keeps declaration-header state until `fn` so exported
  // C callbacks format as blocks and reach a fixed point in one pass.
  const extCb = join(work, 'extern-callback.grl');
  writeFileSync(extCb, 'extern "C" fn add1(x: u64) -> u64 { x + 1 }\n$no_alloc $no_block extern "C" as "cb_v1" fn cb(x: u64) -> u64 { x + 2 }\nfn main() {}\n');
  const extExpected = 'extern "C" fn add1(x: u64) -> u64 {\n    x + 1\n}\n$no_alloc $no_block extern "C" as "cb_v1" fn cb(x: u64) -> u64 {\n    x + 2\n}\nfn main() {}\n';
  run(['fmt', extCb]);
  assert.equal(readFileSync(extCb, 'utf8'), extExpected, 'fmt lays out extern "C" fn bodies as blocks');
  run(['fmt', extCb]);
  assert.equal(readFileSync(extCb, 'utf8'), extExpected, 'extern "C" fn formatting is a fixed point');
  // A file the scanner cannot finish is refused and left as it is; the other files still format.
  const unclosed = join(work, 'unclosed.grl');
  const messyToo = join(work, 'messy-too.grl');
  writeFileSync(unclosed, 'fn main() { s := "never closed; }\n');
  writeFileSync(messyToo, 'fn main( ) { println( 1 ) ; }\n');
  const both = run(['fmt', '--json', unclosed, messyToo], undefined, false);
  assert.equal(both.status, 1);
  const events = both.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(events.map(e => e.event), ['start', 'refused', 'edit', 'terminal']);
  assert.match(events[1].reason, /does not scan/);
  assert.equal(events[3].refused, 1);
  assert.equal(readFileSync(unclosed, 'utf8'), 'fn main() { s := "never closed; }\n');
  checks += 6;
}

// A `loop` in an initializer whose body is only a `match` keeps its lines (it was collapsed onto the
// statement's line, arms glued together), as any brace that opens with a control construct does.
{
  const looped = join(work, 'loop-initializer.grl');
  writeFileSync(looped, "fn main() {\n    v := []u64[1, 2, 3];\n    mut i := 0;\n    at := loop {\n        match v[i] {\n            2 => {\n                break i;\n            },\n            _ => {\n                i += 1;\n            }\n        }\n    };\n    println(f\"{at}\");\n}\n");
  run(['fmt', looped]);
  assert.equal(readFileSync(looped, 'utf8'), "fn main() {\n    v := []u64[1, 2, 3];\n    mut i := 0;\n    at := loop {\n        match v[i] {\n            2 => {\n                break i;\n            },\n            _ => {\n                i += 1;\n            }\n        }\n    };\n    println(f\"{at}\");\n}\n", 'fmt keeps a loop initializer with a match body');
  assert.equal(run(['check', looped], undefined, false).status, 0);
  checks += 2;
}

// A match assigned to an existing binding keeps the arms the source put on their own lines (it was
// collapsed onto one line that kept the trailing comma); a short one written inline stays inline.
{
  const assigned = join(work, 'match-assign.grl');
  writeFileSync(assigned, "fn total(xs: []u64) -> u64? {\n    mut acc: u64? = None;\n    for value in xs {\n        acc = match acc {\n            Some(sum) => Some(sum + value),\n            None => Some(value),\n        };\n    }\n    acc\n}\n\nfn main() {\n    println(f\"{total([]u64[1, 2]).expect(\"non-empty\")}\");\n}\n");
  run(['fmt', assigned]);
  assert.equal(readFileSync(assigned, 'utf8'), "fn total(xs: []u64) -> u64? {\n    mut acc: u64? = None;\n    for value in xs {\n        acc = match acc {\n            Some(sum) => Some(sum + value),\n            None => Some(value),\n        };\n    }\n    acc\n}\n\nfn main() {\n    println(f\"{total([]u64[1, 2]).expect(\"non-empty\")}\");\n}\n", 'fmt keeps an assigned match one arm per line');
  assert.equal(run(['check', assigned], undefined, false).status, 0);
  const inline = join(work, 'match-inline.grl');
  writeFileSync(inline, "fn f(a: u64?) -> u64 {\n    y := match a { Some(v) => v, None => 0 };\n    y\n}\n");
  run(['fmt', inline]);
  assert.equal(readFileSync(inline, 'utf8'), "fn f(a: u64?) -> u64 {\n    y := match a { Some(v) => v, None => 0 };\n    y\n}\n", 'a short inline match stays on its line');
  checks += 3;
}

// A last record field that fits only without its trailing comma is broken in the first pass, as the
// second pass (which reads the comma) would break it: one pass of grail fmt is a fixed point. Found
// on Abundance as a nested record literal, a `[]string[..]` literal and a map constructor `[K: V]()`,
// each the last field of a record literal at exactly 100 columns before its comma.
{
  const edge = join(work, 'comma-edge.grl');
  writeFileSync(edge, "struct Point {\n    east_m: f64,\n    north_m: f64\n}\nstruct Plot {\n    discovery: u64,\n    position_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx: Point\n}\nstruct Tech {\n    tier: u64,\n    unlocks_xxx: []string\n}\nstruct Memo {\n    count: u64,\n    memo_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx: [u64: u64]\n}\nfn main() {\n    p := Plot {\n        discovery: 2,\n        position_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx: Point { east_m: -999.5, north_m: 799.5 }\n    };\n    t := Tech {\n        tier: 3,\n        unlocks_xxx: []string[\"Flight Controller\".to_string(), \"Medium Drone\".to_string(), \"Heavy Drone\".to_string()]\n    };\n    m := Memo {\n        count: 0,\n        memo_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx: [u64: u64]()\n    };\n    println(f\"{p.discovery} {t.tier} {m.count}\");\n}\n");
  run(['fmt', edge]);
  const once = readFileSync(edge, 'utf8');
  assert.equal(once, "struct Point {\n    east_m: f64,\n    north_m: f64\n}\nstruct Plot {\n    discovery: u64,\n    position_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx: Point\n}\nstruct Tech {\n    tier: u64,\n    unlocks_xxx: []string\n}\nstruct Memo {\n    count: u64,\n    memo_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx: [u64: u64]\n}\nfn main() {\n    p := Plot {\n        discovery: 2,\n        position_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx: Point {\n            east_m: -999.5,\n            north_m: 799.5,\n        },\n    };\n    t := Tech {\n        tier: 3,\n        unlocks_xxx: []string[\n            \"Flight Controller\".to_string(),\n            \"Medium Drone\".to_string(),\n            \"Heavy Drone\".to_string()\n        ],\n    };\n    m := Memo {\n        count: 0,\n        memo_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx: [\n            u64: u64\n        ](),\n    };\n    println(f\"{p.discovery} {t.tier} {m.count}\");\n}\n", 'the comma counts toward a last field\'s width');
  assert.ok(once.split('\n').every(line => line.length <= 100), 'no line over 100 columns after one pass');
  run(['fmt', edge]);
  assert.equal(readFileSync(edge, 'utf8'), once, 'fmt(fmt(x)) == fmt(x)');
  assert.equal(run(['check', edge], undefined, false).status, 0);
  checks += 4;
}

// 2. Idempotence on every Grail source, and formatting preserves meaning (identical assembly).
const sources = [];
for (const dir of ['compiler', 'lib', 'compiler/tests', 'book/examples', 'tests/fmt'])
  for (const f of readdirSync(join(root, dir))) if (f.endsWith('.grl')) sources.push(join(root, dir, f));
const formattedDir = join(work, 'formatted'); mkdirSync(formattedDir);
const formatted = new Map();
for (const file of sources) {
  const copy = join(formattedDir, relative(root, file)); mkdirSync(dirname(copy), { recursive: true }); copyFileSync(file, copy);
  run(['fmt', copy]); const once = readFileSync(copy, 'utf8');
  run(['fmt', copy]); assert.equal(readFileSync(copy, 'utf8'), once, `formatting is not idempotent: ${file}`);
  formatted.set(file, copy);
}
checks += sources.length;
// Wrapped output parses again: tests/fmt/wide.grl has expressions the formatter must break at a
// binary operator, comparisons included, and a continuation line that opens with `<` reads as
// generic brackets (asm_x86.grl once came out of `grail fmt` refused that way). tests/fmt/chains.grl
// has long postfix chains that break one `.step` per line, `?` steps, a nested chain in an argument,
// a `??` fallback and a comment between segments.
for (const name of ['wide.grl', 'chains.grl']) {
  const file = formatted.get(join(root, 'tests/fmt', name));
  assert.ok(readFileSync(file, 'utf8') !== readFileSync(join(root, 'tests/fmt', name), 'utf8'), `tests/fmt/${name} was expected to need wrapping`);
  const reparsed = run(['check', file], undefined, false);
  assert.equal(reparsed.status, 0, `formatted tests/fmt/${name} does not check:\n${reparsed.stdout ?? ''}${reparsed.stderr ?? ''}`); checks++;
}
// The 0.4.0 forms (`r.*`, `^T`, `[N]T`, `pub $c struct`, `defer`, `??`, `&=`, `for i, x`, `&str`,
// `&static str`, `f"..."`, `.Variant`, `enum E: u8`, `Foo { x: 1, .. }`, `distinct`,
// `interface Add<Rhs = Self>`, `impl ops::Mul<f32> for T`, `<<=`) come out of the formatter as written.
for (const name of ['v04_syntax.grl', 'v04_exits.grl', 'v04_strings.grl', 'v04_enums.grl', 'v04_ops.grl']) {
  const v04 = join(root, 'tests/fmt', name);
  assert.equal(readFileSync(formatted.get(v04), 'utf8'), readFileSync(v04, 'utf8'), `tests/fmt/${name} is already formatted`); checks++;
  const checked = run(['check', formatted.get(v04)], undefined, false);
  assert.equal(checked.status, 0, `formatted tests/fmt/${name} does not check:\n${checked.stdout ?? ''}${checked.stderr ?? ''}`); checks++;
}
// `.Variant` written tight after an operator and `..` against its neighbours are spaced as in
// tests/fmt/v04_enums.grl.
{
  const enums = readFileSync(join(root, 'tests/fmt/v04_enums.grl'), 'utf8');
  const tight = join(work, 'v04_enums_tight.grl');
  writeFileSync(tight, enums.replaceAll('== .', '==.').replaceAll('| .', '|.').replaceAll(', ..', ',..').replaceAll('.. }', '..}'));
  run(['fmt', tight]);
  assert.equal(readFileSync(tight, 'utf8'), enums, 'tight `.Variant` and `..` are spaced as operands'); checks++;
}
// `??`, `&=`, `|=` and `^=` written tight are spaced as operators.
{
  const exits = readFileSync(join(root, 'tests/fmt/v04_exits.grl'), 'utf8');
  const tight = join(work, 'v04_exits_tight.grl');
  writeFileSync(tight, exits.replaceAll(' ?? ', '??').replaceAll(' &= ', '&=').replaceAll(' |= ', '|=').replaceAll(' ^= ', '^='));
  run(['fmt', tight]);
  assert.equal(readFileSync(tight, 'utf8'), exits, 'tight `??` / `&=` / `|=` / `^=` are spaced as operators'); checks++;
  const ops = readFileSync(join(root, 'tests/fmt/v04_ops.grl'), 'utf8');
  const tightOps = join(work, 'v04_ops_tight.grl');
  writeFileSync(tightOps, ops.replaceAll(' <<= ', '<<=').replaceAll(' >>= ', '>>=').replaceAll('<Rhs = Self>', '<Rhs=Self>'));
  run(['fmt', tightOps]);
  assert.equal(readFileSync(tightOps, 'utf8'), ops, 'tight `<<=` / `>>=` / `<Rhs=Self>` are spaced as written'); checks++;
}
const original = join(work, 'original.s'), reformatted = join(work, 'reformatted.s');
// Give each build its own lib root: implicit core + inherent impls must resolve to the same
// standard library as the xxhash module in the compiler's source list.
// Without debug information: its line table records source lines and file names, which formatting
// and the copies' paths change by design, as the runtime-error call-site table below does.
command([grail, '--no-debug-info', '--module-root', join(root, 'lib'), original, ...compilerSources]);
command([grail, '--no-debug-info', '--module-root', join(formattedDir, 'lib'), reformatted, ...compilerSources.map(f => formatted.get(f))]);
// Runtime sites carry locations, and contract diagnostics include the path and line:col of the library.
// Normalize those locations; everything else must be byte-identical.
const withoutSites = (text) => text
  .replace(/\n\.section grail_sites,"a"\n[\s\S]*?\n\.text\n/g, '\n')
  .replace(/\.asciz " = required by ([^"]+) at [^"]+?:\d+:\d+\\n"/g, '.asciz " = required by $1 at <loc>\\n"');
assert.equal(withoutSites(readFileSync(original, 'utf8')), withoutSites(readFileSync(reformatted, 'utf8').replaceAll(formattedDir + '/', root + '/')), 'formatted compiler compiles to different assembly'); checks++;

// 3. Project workflow: new / run / test / fmt / add / fetch / build.
run(['new', 'demo']); const demo = join(work, 'demo');
assert.equal(run(['run'], demo).stdout.trim(), 'Hello, world!');
assert.match(run(['test'], demo).stdout, /passed 1 failed 0 skipped 0/);
writeFileSync(join(demo, 'src/main.grl'), 'use mathlib;\nfn main(){println(f"{mathlib::triple(14)}");}\n');
assert.equal(run(['fmt', '--check'], demo, false).status, 1, 'fmt --check must fail on unformatted code');
run(['fmt'], demo); assert.equal(run(['fmt', '--check'], demo).status, 0);
const lib = join(work, 'mathlib'); mkdirSync(join(lib, 'src'), { recursive: true });
writeFileSync(join(lib, 'grail.toml'), '[package]\nname = "mathlib"\nversion = "0.1.0"\n\n[exports]\nmathlib = ["triple"]\n');
writeFileSync(join(lib, 'src/mathlib.grl'), 'module mathlib;\npub fn triple(n: u64) -> u64 {\n    return n * 3;\n}\n');
const git = args => assert.equal(spawnSync('git', args, { cwd: lib }).status, 0, `git ${args.join(' ')}`);
git(['init', '-q']); git(['config', 'user.name', 'Grail Test']); git(['config', 'user.email', 'test@grail.invalid']); git(['config', 'commit.gpgsign', 'false']); git(['add', '.']); git(['commit', '-qm', 'init']);
const branch = spawnSync('git', ['symbolic-ref', '--short', 'HEAD'], { cwd: lib, encoding: 'utf8' }).stdout.trim();
run(['add', '--git', `file://${lib}`, '--branch', branch], demo);
assert.match(readFileSync(join(demo, 'grail.toml'), 'utf8'), /^mathlib = \{ git = "file:\/\/.*", rev = "[0-9a-f]{40}" \}$/m);
const lock = JSON.parse(readFileSync(join(demo, 'grail.lock'), 'utf8'));
assert.equal(lock.packages.find(p => p.name === 'mathlib').source, 'git');
assert.equal(run(['run'], demo).stdout.trim(), '42');
run(['fetch', '--force'], demo);
assert.equal(run(['run'], demo).stdout.trim(), '42');
writeFileSync(join(demo, 'tests/bad.grl'), 'fn main() {\n    assert(1 == 2);\n}\n');
const failing = run(['test'], demo, false); assert.equal(failing.status, 1); assert.match(failing.stdout, /passed 1 failed 1 skipped 0/);
// `grail test` ergonomics: selection is by name/path and by position, `--list` runs nothing, and a
// failing case is reported with its own path and what it printed. The tests' directory order is the
// filesystem's, so these assertions are about the report's shape, not about which test comes first.
writeFileSync(join(demo, 'tests/second.grl'), 'fn main() {\n    println("second");\n}\n');
const listed = run(['test', '--list'], demo).stdout;
for (const name of ['tests/smoke.grl', 'tests/bad.grl', 'tests/second.grl']) assert.ok(listed.includes(name), `--list names ${name}: ${listed}`);
assert.match(listed, /3 tests selected/);
assert.match(run(['test', '--filter', 'smoke'], demo).stdout, /passed 1 failed 0 skipped 0/);
// `$test fn` in any source file: private code is in reach, one program per package, and a test that
// stops the program is one failure.
{
  const dir = join(work, 'beside');
  run(['new', 'beside']);
  rmSync(join(dir, 'tests'), { recursive: true, force: true });
  writeFileSync(join(dir, 'src/math.grl'), 'module math;\nfn secret() -> u64 { 7 }\npub fn add(a: u64, b: u64) -> u64 { a + b }\n$test fn uses_private() { assert(secret() == 7); }\n$test fn boom() {\n    println("about to fail");\n    assert(add(1, 1) == 3);\n}\n$test fn after_boom() {}\n');
  writeFileSync(join(dir, 'src/geo.grl'), 'module geo;\n$test $no_alloc fn quits() { host::exit(0); }\n$test fn last() {}\n');
  writeFileSync(join(dir, 'src/main.grl'), 'use math;\nfn helper() -> u64 { 4 }\nfn main() { println(f"{math::add(1, 2)}"); }\n$test fn in_main() { assert(helper() == 4); }\n');
  assert.match(run(['test', '--list'], dir).stdout, /src\/math\.grl::boom\n[^]*6 tests selected/);
  const report = run(['test'], dir, false);
  assert.equal(report.status, 1);
  for (const line of ['src/math.grl::uses_private ... ok', 'src/math.grl::boom ... FAILED', 'src/math.grl::after_boom ... ok', 'src/geo.grl::quits ... FAILED', 'src/geo.grl::last ... ok', 'src/main.grl::in_main ... ok',
    'about to fail', '  left: 2', ' right: 3', '--> src/math.grl:7:5', 'the test ended the program before it returned', 'passed 4 failed 2 skipped 0']) assert.ok(report.stdout.includes(line), `${line}: ${report.stdout}`);
  assert.match(run(['test', '--filter', 'after_boom'], dir).stdout, /passed 1 failed 0 skipped 0/);
  assert.match(run(['test', '--release', '--filter', 'in_main'], dir).stdout, /passed 1 failed 0 skipped 0/);
  assert.match(run(['test', '--check', '--filter', 'math'], dir, false).stdout, /passed 2 failed 1 skipped 0/);
  assert.match(run(['test', '--fail-fast', '--filter', 'geo'], dir, false).stdout, /last \.\.\. skipped \(fail-fast\)\npassed 0 failed 1 skipped 1/);
  const events = run(['test', '--json', '--filter', 'geo'], dir, false).stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(events.map(e => e.evidence ?? e.event), ['start', 'executed:failed', 'executed:passed', 'terminal']);
  // An ordinary build ignores them.
  assert.equal(run(['run'], dir).stdout.trim(), '3');
  checks += 21;
}
// `$safe extern "C" fn`, called from another module through its interface.
{
  const dir = join(work, 'safe-extern');
  run(['new', 'safe-extern']);
  writeFileSync(join(dir, 'src/c.grl'), 'module c;\n$safe pub extern "C" lib "c" fn labs(x: i64) -> i64;\npub extern "C" lib "c" as "labs" fn raw(x: i64) -> i64;\n');
  writeFileSync(join(dir, 'src/main.grl'), 'use c;\nfn main() { println(f"{c::labs(-3)}"); }\n');
  assert.equal(run(['run'], dir).stdout.trim(), '3');
  assert.equal(run(['run'], dir).stdout.trim(), '3');
  writeFileSync(join(dir, 'src/main.grl'), 'use c;\nfn main() { println(f"{c::raw(-3)}"); }\n');
  assert.match(((r) => r.stdout + r.stderr)(run(['check'], dir, false)), /extern C call requires an unsafe block/);
  checks += 3;
}
// `grail guide` cards and `grail build --emit-header`
{
  const g0 = spawnSync(grail, ['guide'], { encoding: 'utf8' });
  assert.equal(g0.status, 0, `grail guide failed\n${g0.stdout}${g0.stderr}`);
  assert.match(g0.stdout, /grail guide/);
  assert.match(g0.stdout, /matching/);
  const g1 = spawnSync(grail, ['guide', 'basics'], { encoding: 'utf8' });
  assert.equal(g1.status, 0);
  assert.match(g1.stdout, /basics:/);
  const gall = spawnSync(grail, ['guide', 'all'], { encoding: 'utf8' });
  assert.equal(gall.status, 0);
  assert.match(gall.stdout, /interop:/);
  const gbad = spawnSync(grail, ['guide', 'nope'], { encoding: 'utf8' });
  assert.equal(gbad.status, 1);
  const d2 = join(work, 'emit-header');
  mkdirSync(d2, { recursive: true });
  const hs = join(d2, 'api.grl');
  writeFileSync(hs, '$c struct Pair { pub a: u64, pub b: u64 }\npub extern "C" as "sum_v1" fn sum(p: Pair) -> u64 { p.a + p.b }\npub extern "C" fn plain(x: i32) -> i32 { x }\nfn main() {}\n');
  const eh = spawnSync(grail, ['build', '--emit-header', hs], { cwd: d2, encoding: 'utf8' });
  assert.equal(eh.status, 0, `--emit-header failed\n${eh.stdout}${eh.stderr}`);
  assert.match(eh.stdout, /uint64_t sum_v1\(Pair p\);/);
  assert.match(eh.stdout, /int32_t plain\(int32_t x\);/);
  assert.match(eh.stdout, /typedef struct Pair \{/);
  const hout = join(d2, 'api.h');
  const eh2 = spawnSync(grail, ['build', '--emit-header', '-o', hout, hs], { cwd: d2, encoding: 'utf8' });
  assert.equal(eh2.status, 0, `--emit-header -o failed\n${eh2.stdout}${eh2.stderr}`);
  assert.ok(readFileSync(hout, 'utf8').includes('sum_v1'));
  checks += 10;
}
// Affected runs must retest open worlds, even with identical binaries.
{
  const dir = join(work, 'affected');
  run(['new', 'affected']);
  const helper = join(dir, 'src/helper.grl');
  const setValue = n => writeFileSync(helper, `module helper; pub fn value() -> u64 { return ${n}; }\n`);
  setValue(1);
  writeFileSync(join(dir, 'tests/value.grl'), 'use helper; fn main() { assert(helper::value() == 1); }\n');
  const args = ['test', '--affected', '--jobs', '2'];
  assert.match(run(args, dir).stdout, /passed 2 failed 0 skipped 0/);
  assert.match(run([...args, '--fail-fast'], dir).stdout, /passed 2 failed 0 skipped 0/);
  writeFileSync(join(dir, 'tests/file.grl'), 'use host; fn main(){assert(host::exists("flag")==0);}');
  run(args, dir);
  writeFileSync(join(dir, 'flag'), '');
  assert.equal(run(args, dir, false).status, 1);
  rmSync(join(dir, 'tests/file.grl'));
  setValue(2);
  for (let i = 0; i < 2; i++) {
    const bad = run(args, dir, false);
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /FAIL tests\/value.grl/);
  }
  setValue(1);
  assert.match(run([...args, '--filter', 'value'], dir).stdout, /passed 1 failed 0 skipped 0/);
  assert.match(run(['test'], dir).stdout, /passed 2 failed 0 skipped 0/);
  checks++;
}
// JSON events name evidence, not output that happens to look like a pass.
{
  const dir = join(work, 'events');
  mkdirSync(dir);
  writeFileSync(join(dir, 'a.grl'), 'fn main() { println("passed 9"); }');
  writeFileSync(join(dir, 'b.grl'), 'fn main() { assert(false); }');
  writeFileSync(join(dir, 'c.grl'), 'fn main() { missing(); }');
  for (const fast of [false, true]) {
    const r = run(['test', '--json', '--affected', '.', ...(fast ? ['--fail-fast'] : [])], dir, false);
    assert.equal(r.status, 1);
    const events = r.stdout.trim().split('\n').map(line => JSON.parse(line));
    assert.ok(events.every(e => e.version === 1));
    assert.deepEqual(events.map(e => e.event), ['start', 'case', 'case', 'case', 'terminal']);
    assert.equal(events[0].selection, 'affected:open-inputs');
    assert.deepEqual(events.slice(1, 4).map(e => e.evidence), ['executed:passed', 'executed:failed', fast ? 'skipped:fail-fast' : 'build-failed']);
    assert.match(events[1].output, /passed 9/);
    assert.equal(events[4].passed, 1);
    assert.equal(events[4].failed, fast ? 1 : 2);
    assert.equal(events[4].outcome, 'rejected');
    checks++;
  }
}
// `--schedule` hands the seed and its options to each test executable and nothing else: a
// scheduler variable inherited from the caller's shell never reaches an unscheduled run.
{
  const dir = join(work, 'schedule');
  mkdirSync(join(dir, 'tests'), { recursive: true });
  writeFileSync(join(dir, 'tests/env.grl'), 'fn main() {\n    s := host::env("GRAIL_TEST_SCHED_SEED");\n    t := host::env("GRAIL_TEST_SCHED_STEPS");\n    println(f"seed={s:?} steps={t:?}");\n}\n');
  writeFileSync(join(dir, 'tests/other.grl'), 'fn main() {}\n');
  const leaked = { ...process.env, GRAIL_TEST_SCHED_SEED: '99', GRAIL_TEST_SCHED_STEPS: '5' };
  const plain = run(['test', '--json', 'tests/env.grl'], dir, true, leaked);
  const plainEvents = plain.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(plainEvents[0].scheduleSeed, undefined);
  assert.match(plainEvents[1].output, /seed= steps=\n/, 'an inherited scheduler setting is not passed on');
  const seeded = run(['test', '--json', '--schedule', '0042', '--schedule-steps', '7', 'tests/env.grl'], dir, true, leaked);
  const seededEvents = seeded.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(seededEvents[0].scheduleSeed, '42');
  assert.match(seededEvents[1].output, /seed=42 steps=7\n/);
  assert.match(run(['test', '--schedule', '3', 'tests/env.grl'], dir).stdout, /^schedule seed 3\n/);
  for (const bad of [['--schedule', 'x'], ['--schedule', '18446744073709551616'], ['--schedule-steps', '3'],
    ['--schedule', '1', '--schedule-steps', '0'], ['--schedule', '1', '--schedule-trace', 'a', '--schedule-replay', 'b']]) {
    const refused = run(['test', ...bad, 'tests/env.grl'], dir, false);
    assert.equal(refused.status, 1, `grail test ${bad.join(' ')} was accepted`);
    assert.match(refused.stdout, /usage: grail test/);
  }
  const reused = run(['test', '--reuse', '--schedule', '1', '--schedule-trace', 'trace.txt', 'tests/env.grl'], dir, false);
  assert.equal(reused.status, 1, 'a reused pass cannot record a schedule');
  // The runtime scheduler itself: a recorded schedule replays under another seed, and a schedule
  // that does not match the program fails the case.
  writeFileSync(join(dir, 'tests/tasks.grl'), 'use host;\nfn work(n: u64, unused: u64) -> u64 {\n    host::yield_now();\n    println(f"{n}");\n    host::yield_now();\n    return n;\n}\nfn body(sc: &Scope) -> u64 {\n    mut many := []Task<u64>();\n    for i in 6 {\n        many.push(sc.spawn([copy i] || work(i, 0)));\n    }\n    mut total := 0;\n    while many.len() != 0 {\n        total += many.pop().expect(\"many is not empty\").join();\n    }\n    return total;\n}\nfn main() {\n    println(f"{task_scope(body)}");\n}\n');
  const order = r => { const e = JSON.parse(r.stdout.trim().split('\n')[1]); assert.equal(e.evidence, 'executed:passed', e.output); return e.output.split('\n').filter(l => /^\d+$/.test(l)); };
  const traced = order(run(['test', '--json', '--schedule', '7', '--schedule-trace', 'schedule.trace', 'tests/tasks.grl'], dir));
  assert.ok(readFileSync(join(dir, 'schedule.trace'), 'utf8').trim().split('\n').length >= 6, 'one trace line per dispatch');
  assert.notDeepEqual(order(run(['test', '--json', '--schedule', '8', 'tests/tasks.grl'], dir)), traced, 'seed 8 alone picks another order');
  assert.deepEqual(order(run(['test', '--json', '--schedule', '8', '--schedule-replay', 'schedule.trace', 'tests/tasks.grl'], dir)), traced, 'a replay makes the recorded choices under another seed');
  writeFileSync(join(dir, 'bad.trace'), '0 0 6 9\n');
  const diverged = run(['test', '--json', '--schedule', '7', '--schedule-replay', 'bad.trace', 'tests/tasks.grl'], dir, false);
  assert.equal(diverged.status, 1);
  const failedCase = JSON.parse(diverged.stdout.trim().split('\n')[1]);
  assert.equal(failedCase.evidence, 'executed:failed');
  assert.match(failedCase.output, /schedule diverged from replay/);
  const many = run(['test', '--schedule', '1', '--schedule-trace', 'trace.txt'], dir, false);
  assert.equal(many.status, 1);
  assert.match(many.stdout, /require exactly one case/);
  checks += 16;
}
// Keep slot zero running while corrupting the completed second worker's receipt.
{
  const dir = join(work, 'receipts');
  mkdirSync(dir);
  writeFileSync(join(dir, 'a.grl'), 'use host; fn main(){for i in 3000 {if host::exists("done") != 0 {return;} host::sleep_ms(10);} assert(false);}');
  writeFileSync(join(dir, 'b.grl'), 'fn main(){assert(true);}');
  for (const damage of ['missing', 'truncated', 'duplicate', 'wrong slot', 'wrong status']) {
    const child = Bun.spawn([grail, 'test', '--jobs', '2', 'b.grl', 'a.grl', './b.grl'], { cwd: dir, stdout: 'pipe' });
    const base = join(dir, 'target/tests');
    let path;
    for (let i = 0; i < 2000; i++) {
      await Bun.sleep(10);
      if (!existsSync(base)) continue;
      path = join(base, readdirSync(base)[0] ?? '', '1.rc');
      if (existsSync(path) && readFileSync(path, 'utf8').endsWith('\n')) break;
    }
    const record = readFileSync(path, 'utf8');
    if (damage === 'missing') rmSync(path);
    else writeFileSync(path, { truncated: record.slice(0, -1), duplicate: record.repeat(2),
      'wrong slot': record.replace('/1 ', '/0 '), 'wrong status': record.replace(' 0 ', ' 1 ') }[damage]);
    writeFileSync(join(dir, 'done'), '');
    assert.equal(await child.exited, 1, damage);
    const out = await new Response(child.stdout).text();
    assert.match(out, /E6102/);
    assert.match(out, /passed 1 failed 1 skipped 0/);
    assert.deepEqual(readdirSync(base), [], 'retire the run directory after all joins');
    rmSync(join(dir, 'done'));
    checks++;
  }
}
// The shards partition the three tests between them, in sorted order, so which shard holds
// the failing tests/bad.grl is not fixed: each shard's exit status follows its own failures.
{
  let passed = 0, failed = 0;
  for (const shard of ['1/2', '2/2']) {
    const r = run(['test', '--shard', shard], demo, false);
    const m = /passed ([0-9]+) failed ([0-9]+) skipped 0/.exec(r.stdout);
    assert.ok(m, `--shard ${shard} summary: ${r.stdout}`);
    assert.equal(r.status, Number(m[2]) > 0 ? 1 : 0, `--shard ${shard} exits 1 exactly when a test in it fails`);
    passed += Number(m[1]); failed += Number(m[2]);
  }
  assert.equal(passed + failed, 3, 'the two shards run every test once'); assert.equal(failed, 1, 'and only tests/bad.grl fails');
}
assert.match(run(['test', '--jobs', '2'], demo, false).stdout, /passed 2 failed 1 skipped 0/);
// --fail-fast stops the project run at the first failure: the tests after it never start, and they
// are reported as skipped rather than silently missing.
const stopped = run(['test', '--fail-fast', '--jobs', '1'], demo, false);
assert.equal(stopped.status, 1, 'a failing project test exits 1');
assert.match(stopped.stdout, /FAIL tests\/bad\.grl[\s\S]*assertion failed/, 'the failure block names the case and prints its output');
const counts = /passed ([0-9]+) failed ([0-9]+) skipped ([0-9]+)/.exec(stopped.stdout);
assert.ok(counts, `the summary line is stable: ${stopped.stdout}`);
assert.equal(Number(counts[2]), 1, 'exactly one failure');
assert.equal(Number(counts[1]) + Number(counts[3]), 2, 'every test after the failure is skipped, not lost');
writeFileSync(join(work, 'args.grl'), 'fn main(argument: &[u8]) -> u64 {\n    return argument.len();\n}\n');
assert.equal(run(['run', 'args.grl', '--', 'seven!!'], work, false).status, 7);
writeFileSync(join(work, 'bad.grl'), 'fn main() {\n    x := 1;\n    x = 2;\n}\n');
const badCheck = run(['check', 'bad.grl'], work, false);
assert.equal(badCheck.status, 1, 'grail check must fail on an error'); assert.match(badCheck.stdout, /assignment requires mut/); assert.match(badCheck.stdout, /\|\s+\^/);
assert.match(run(['check', 'args.grl']).stdout, /^ok/m);
// Without a local @-claim the checker used to skip drop helpers, so even a capture-free
// callback failed a cleanup bound until a build had populated the cache.
{
  const file = 'callback-check.grl';
  const apply = 'fn apply(f: FnOnce<drop($no_block)>() -> u64) -> u64 { f() }\n';
  writeFileSync(join(work, file), apply + 'fn main() { println(f"{apply(|| 2)}"); }\n');
  assert.match(run(['check', file]).stdout, /^ok/m);
  run(['build', file]);
  assert.match(run(['check', file]).stdout, /^ok/m);
  writeFileSync(join(work, file), `use host;
struct Slow { n: u64 }
impl Drop for Slow { fn drop(&mut self) { host::sleep_ms(1); } }
${apply}fn main() { s := Slow { n: 2 }; println(f"{apply([move s] || s.n)}"); }
`);
  for (const cmd of ['check', 'build']) {
    const r = run([cmd, file], work, false);
    assert.equal(r.status, 1);
    assert.match(r.stdout + r.stderr, /E6220\]: callable property `cleanup` is not satisfied:[\s\S]*may block: capture `s` is dropped when the callback is discarded/);
  }
  checks += 6;
}
// Destructor-only changes in a dependency can invalidate a previously filed
// once body. The replayed edges must name the current capture and point at
// the `?`, not the last token of the expression or the former byte offsets.
{
  const dir = join(work, 'callback-edits'); mkdirSync(dir);
  const env = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'store'), GRAIL_FN_CACHE: '1' };
  const client = `use provider;
fn pass(f: $no_block FnOnce(u64?) -> provider::Slow?) -> provider::Slow? { f(1) }
fn main() {
    held := provider::Slow { n: 7 };
    v := pass([move held] |n| -> provider::Slow? {
        x := n?;
        held
    });
}
`;
  for (const cmd of ['check', 'build']) {
    for (const [slow, prefix] of [[false, ''], [true, ''], [true, '// moved\n\n'], [false, '']]) {
      writeFileSync(join(dir, 'provider.grl'), `module provider;
use host;
pub struct Slow { pub n: u64 }
impl Drop for Slow { fn drop(&mut self) { ${slow ? 'host::sleep_ms(1);' : ''} } }
`);
      const text = prefix + client;
      writeFileSync(join(dir, 'main.grl'), text);
      const r = run([cmd, '--json', '--cache', '--module-root', '.', 'main.grl'], dir, false, env);
      assert.equal(r.status, Number(slow), r.stdout + r.stderr);
      if (slow) {
        const d = JSON.parse(r.stdout.trim().split('\n').at(-1)).diagnostics.find(d => d.severity === 'error');
        assert.equal(d.code, 'E6220');
        assert.match(d.message, /callable property `effect` is not satisfied: calling it may block: capture `held` is still owned on the `\?` exit; `provider::Slow\.drop`/);
        assert.match(d.help.join(' '), /requires `\$no_block Fn`/);
        assert.deepEqual(d.related.map(l => text.slice(l.start, l.end)), ['held', '?']);
        assert.equal(d.related[0].start, text.indexOf('held]'));
        assert.equal(d.related[1].start, text.indexOf('n?;') + 1);
      }
      checks++;
    }
  }
}
// `grail check` reads `--module-root` as `grail build` does, every one of them.
mkdirSync(join(work, 'roots/a'), { recursive: true }); mkdirSync(join(work, 'roots/b'), { recursive: true });
writeFileSync(join(work, 'roots/a/alpha.grl'), 'module alpha;\npub fn one() -> u64 {\n    return 1;\n}\n');
writeFileSync(join(work, 'roots/b/beta.grl'), 'module beta;\npub fn two() -> u64 {\n    return 2;\n}\n');
mkdirSync(join(work, 'roots/app'), { recursive: true });
writeFileSync(join(work, 'roots/app/main.grl'), 'use alpha;\nuse beta;\nfn main() -> u64 {\n    return alpha::one() + beta::two();\n}\n');
assert.match(run(['check', '--module-root', join(work, 'roots/a'), '--module-root', join(work, 'roots/b'), 'main.grl'], join(work, 'roots/app')).stdout, /^ok/m, 'grail check finds modules under every --module-root');
assert.notEqual(run(['check', 'main.grl'], join(work, 'roots/app'), false).status, 0, 'without the roots the modules are not found');
checks += 12;

// 3b. `grail doc`: the standard library documents itself, the same sources produce byte-identical
// pages, and a doc body links the declarations it names.
{
  const outA = join(work, 'api-a'), outB = join(work, 'api-b');
  run(['doc', '--out', outA, join(root, 'lib')]);
  run(['doc', '--out', outB, join(root, 'lib')]);
  const index = JSON.parse(readFileSync(join(outA, 'index.json'), 'utf8'));
  assert.equal(index.schema, 1, 'the index carries a schema number');
  assert.ok(index.modules.length >= 25, `every stdlib module is documented: ${index.modules.length}`);
  const module = name => index.modules.find(entry => entry.name === name);
  const item = (name, kind, itemName) => module(name)?.items.find(entry => entry.kind === kind && entry.name === itemName);
  assert.ok(module('strings')?.doc.includes('Byte-oriented text helpers'), 'a module carries the comment block below `module X;`');
  // The standard library is written as methods, so a module's functions are an impl block's members.
  const bytes = item('strings', 'impl', '[u8]');
  assert.ok(bytes?.members.find(member => member.name === 'find')?.doc.includes('first occurrence'), 'a method carries the block above it');
  assert.match(bytes?.members.find(member => member.name === 'find')?.type ?? '', /^pub fn find\(&self, needle: &\[u8\]\) -> u64\?$/, 'a method\'s signature is the text up to its body');
  assert.equal(bytes?.doc, '', 'the module block is not also the first declaration\'s doc');
  const fields = item('time', 'struct', 'Timestamp')?.members ?? [];
  assert.ok(fields.some(field => field.name === 'seconds' && field.type === 'i64'), `a record lists its fields: ${JSON.stringify(fields)}`);
  assert.ok((item('io', 'enum', 'Error')?.members ?? []).some(variant => variant.name === 'Other' && variant.type === 'u64'), 'an enum lists its variants and payloads');
  assert.ok(module('hashmap')?.items.some(entry => entry.kind === 'impl' && entry.name.startsWith('Map')), 'an implementation is listed');
  assert.ok(fs.readdirSync(outA).filter(name => name.endsWith('.html')).length >= 25, 'one page per module');
  for (const name of fs.readdirSync(outA)) if (name.endsWith('.html') || name === 'index.json')
    assert.equal(fs.readFileSync(join(outA, name), 'utf8'), fs.readFileSync(join(outB, name), 'utf8'), `documentation is deterministic: ${name}`);
  assert.match(fs.readFileSync(join(outA, 'authority.html'), 'utf8'), /href="authority\.html#fn-resolve"/, 'a doc body links a uniquely named declaration');
  assert.match(fs.readFileSync(join(outA, 'index.html'), 'utf8'), /data-name="hashmap Map"/, 'the index carries the search data');
  checks += 7;
}
// An implementation-only change in a cached dependency must invalidate the proof.
{
  const dir = join(work, 'replay');
  run(['new', 'replay']);
  const helper = join(dir, 'src/projection.grl');
  const entry = join(dir, 'src/main.grl');
  writeFileSync(entry, 'use projection; $deterministic fn main(){ assert(projection::next(1) == 2); }\n');
  writeFileSync(helper, 'module projection; pub fn next(x:u64) -> u64 { return x+1; }\n');
  for (let i = 0; i < 2; i++) assert.equal(run(['check'], dir).status, 0);
  writeFileSync(helper, 'module projection; use host; pub fn next(x:u64) -> u64 { return x+host::now_ns(); }\n');
  for (const args of [['check'], ['check', '--no-cache']]) {
    const result = run(args, dir, false);
    assert.equal(result.status, 1);
    assert.match(result.stdout + result.stderr, /`\$deterministic` cannot verify `main`: main -> next/);
  }
  writeFileSync(entry, 'use hashmap; $deterministic fn main(){ m := [u64:u64](); assert(m.len()==0); }\n');
  const random = run(['check'], dir, false);
  assert.equal(random.status, 1);
  assert.match(random.stdout + random.stderr, /main -> rt_random_seed/);
  checks += 8;
}
// Inferred runtime inputs: follow reachable bodies, not every use in an imported module.
{
  const file = 'inputs.grl';
  const report = source => {
    writeFileSync(join(work, file), source);
    return run(['check', '--report', 'inputs', file]).stdout;
  };
  const clocks = `use time;
interface Clock { fn now(&self) -> u64; }
struct Fixed { value: u64 }
struct Live { offset: u64 }
impl Clock for Fixed { fn now(&self) -> u64 { return self.value; } }
impl Clock for Live { fn now(&self) -> u64 { return time::unix_seconds() + self.offset; } }
fn expired<T: Clock>(clock: &T) -> bool { return clock.now() >= 1700; }
fn unused() { println(f"{expired(&Live { offset: 0 })}"); }
`;
  assert.match(report(clocks + 'fn main(){ println(f"{expired(&Fixed { value: 1700 })}"); }'), /no host inputs found/);
  const live = report(clocks + 'fn main(){ unused(); println(f"{expired(&Live { offset: 0 })}"); println(f"{expired(&Fixed { value: 1700 })}"); }');
  assert.match(live, /main -> expired<Live> -> now -> unix_seconds -> host::wall_ms/);
  assert.equal(live.match(/host::wall_ms/g)?.length, 1);
  assert.doesNotMatch(live, /host::print/);
  // Same executable, different roots. Never silently substitute main for an invalid request.
  const scoped = (name, ok = true) => run(['check', '--report', `inputs:${name}`, file], work, ok);
  assert.match(scoped('expired<Fixed>').stdout, /no host inputs found/);
  assert.match(scoped('expired<Live>').stdout, /^  expired<Live> -> now -> unix_seconds -> host::wall_ms/m);
  assert.match(scoped('time::unix_seconds').stdout, /^  unix_seconds -> host::wall_ms/m);
  assert.match(scoped('unused').stdout, /^  unused -> expired<Live>/m);
  for (const name of ['missing', 'expired', 'expired<Missing>', '']) {
    assert.notEqual(scoped(name, false).status, 0, `reject unresolved inputs:${name}`);
  }
  checks += 8;
  const random = report('use hashmap; fn main(){ println(f"{hashmap::random_seed()}"); }');
  assert.match(random, /main -> random_seed -> rt_random_seed -> host::random_u64/);
  assert.equal(random.match(/host::random_u64/g)?.length, 1);
  assert.match(report('use hashmap; fn main(){ m := [u64: u64]::with_seed(1, 2); println(f"{m.len()}"); }'), /no host inputs found/);
  checks += 3;
  const fsInputs = report('use fs; fn main(){ fs::write_atomic("output", "value").expect("write the output"); }');
  assert.match(fsInputs, /main -> write_atomic -> temporary_name -> host::random_u64/);
  assert.match(report('fn apply(f: Fn(u64) -> u64) -> u64 { return f(1); } fn main(){ println(f"{apply(|x: u64| -> u64 x + 1)}"); }'), /main -> apply -> unknown:/);
  assert.doesNotMatch(run(['check', file]).stdout, /potential host inputs/);
  assert.equal(run(['check', '--report', 'inputs', '--cache', file], work, false).status, 2);
  checks += 8;
}
// A proof today is not a promise by a dependency. Crossing into another
// module of the same package must not hide the actual package boundary.
{
  const dir = join(work, 'effect-report');
  const cwd = join(dir, 'client');
  const env = { ...process.env, GRAIL_PKG_STORE: join(dir, 'store'), GRAIL_CACHE_DIR: join(dir, 'cache') };
  for (const pkg of ['client', 'numbers']) mkdirSync(join(dir, pkg, 'src'), { recursive: true });
  writeFileSync(join(cwd, 'grail.toml'), `[package]
name = "client"
version = "0.1.0"
[dependencies]
numbers = { path = "../numbers" }
[exports]
api = ["downstream"]
`);
  writeFileSync(join(dir, 'numbers/grail.toml'), `[package]
name = "numbers"
version = "0.1.0"
inferred_public_effects = true
[exports]
numbers = ["wrap", "stable"]
`);
  writeFileSync(join(cwd, 'src/main.grl'), 'use api;\nfn main() -> u64 { api::downstream() }\n');
  writeFileSync(join(cwd, 'src/api.grl'), `module api;
use helper;
use numbers;
$no_alloc $no_block pub fn downstream() -> u64 { helper::relay() + numbers::stable(8) }
$no_block fn private_use() -> u64 { numbers::wrap(9) }
`);
  writeFileSync(join(cwd, 'src/helper.grl'), `module helper;
use numbers;
pub fn relay() -> u64 { numbers::wrap(7) }
`);
  const provider = claim => writeFileSync(join(dir, 'numbers/src/numbers.grl'), `module numbers;
fn local() {}
${claim}pub fn wrap<T>(x: T) -> T { local(); x }
${claim ? '$no_block ' : ''}$no_alloc pub fn stable(x: u64) -> u64 { x }
`);
  provider('');
  run(['update', '--offline'], cwd, true, env);
  const report = name => run(['check', '--report', name], cwd, true, env).stdout;
  const text = report('effects');
  assert.match(text, /package boundary/);
  assert.match(text, /\$no_alloc: api::downstream -> helper::relay -> numbers::wrap<u64> \(inferred, not declared\)/);
  assert.match(text, /\$no_block: api::downstream -> numbers::stable/);
  assert.equal(text.match(/inferred, not declared/g)?.length, 3);
  assert.doesNotMatch(text, /private_use|numbers::local|$no_alloc: .*stable/);
  // `effects:declared` is the dependency-only report (pre-lattice shape); the default also prints
  // every published declaration's computed summary, and a selector narrows both sections.
  assert.match(report('effects:declared'), /^effects: inferred dependencies/);
  assert.equal(report('effects:declared').includes('published summaries:'), false);
  assert.ok(text.startsWith(report('effects:declared')), 'the default report starts with the dependency section');
  assert.match(text, /api::downstream: computed alloc 0 .* promises no_alloc no_block/);
  const narrowed = report('effects:api::downstream');
  assert.match(narrowed, /\$no_alloc: api::downstream -> helper::relay -> numbers::wrap<u64>/);
  assert.match(narrowed, /api::downstream: computed alloc 0 /);
  assert.doesNotMatch(narrowed, /helper::relay: computed /);
  assert.match(report('effects:api::private_use'), /\$no_block: api::private_use -> numbers::wrap<u64>/);
  assert.match(report('effects:main'), /no declared effects/);
  provider('$no_alloc $no_block ');
  assert.match(report('effects'), /no inferred dependencies found/);
  assert.match(report('effects'), /api::downstream: computed alloc 0 /);
  provider('');
  assert.equal(report('effects'), text);
  assert.doesNotMatch(run(['check'], cwd, true, env).stdout, /inferred dependencies/);
  checks += 14;
}
// A standalone file uses module boundaries. Include libraries without a main
// and the Drop hooks reached only through compiler-generated glue.
{
  const dir = join(work, 'effect-module'); mkdirSync(dir);
  writeFileSync(join(dir, 'remote.grl'), `module remote;
pub struct Handle { pub v: u64 }
impl Drop for Handle { fn drop(&mut self) {} }
pub fn wrap<T>(x: T) -> T { x }
`);
  writeFileSync(join(dir, 'api.grl'), `module api;
use remote;
use math;
$no_block pub fn consume(v: remote::Handle) -> u64 { v.v }
$no_block pub fn consume_again(v: remote::Handle) -> u64 { v.v }
$no_alloc $no_block pub fn clamped(v: u64) -> u64 { v.max(1).min(300).clamp(0, 255) }
$no_alloc $no_block pub fn signal(v: f64) -> f64 { v.clamp(-1.0, 1.0).sin().pow(2.0) }
$no_alloc $no_block pub fn channel(v: f32) -> f32 { v.clamp(-1.0, 1.0).cos().exp() }
$no_alloc pub fn signed(v: f64) -> f64 { v.signum() }
$no_alloc $no_panic $no_block $no_suspend $no_host $deterministic pub fn cross() -> u64 { remote::wrap(3) }
`);
  const check = name => ['check', '--no-entry', '--module-root', '.', 'api.grl', '--report', name];
  const text = run(check('effects'), dir).stdout;
  assert.match(text, /module boundary/);
  assert.match(text, /\$no_block: api::consume -> remote::Handle\.drop .*\[2 callers\]/);
  assert.match(run(check('effects:api::consume_again'), dir).stdout, /\$no_block: api::consume_again -> remote::Handle\.drop/);
  assert.doesNotMatch(text, /drop glue/);
  assert.match(text, /\$no_alloc: api::signed -> f64::signum/);
  assert.doesNotMatch(text, /api::(?:clamped|signal|channel) ->/);
  assert.equal(text.match(/api::cross -> remote::wrap<u64>/g)?.length, 6);
  assert.match(run(check('effects:remote::wrap'), dir).stdout, /instance remote::wrap<u64>/);
  for (const name of ['effects:', 'effects:missing', 'effects:remote::wrap<u8>']) {
    assert.notEqual(run(check(name), dir, false).status, 0);
  }
  // D7: an effects report works beside --cache, split builds, --interface and --json; a watcher
  // is still refused.
  assert.equal(run([...check('effects'), '--watch'], dir, false).status, 2);
  assert.equal(run([...check('effects'), '--json'], dir).status, 0);
  const reportJson = JSON.parse(run([...check('effects'), '--json'], dir).stdout);
  assert.ok(Array.isArray(reportJson) && reportJson.some(r => r.root === 'api::consume' && r.effect === 'no_block' && r.status === 'computed'), 'effects --json emits consistent records');
  assert.equal(run([...check('effects'), '--cache'], dir, true, { ...process.env, GRAIL_CACHE_DIR: join(dir, 'cache') }).status, 0);
  checks += 16;
}
// A bare generic asks for its public contract, not a union of all bodies.
// An instance uses the solved facts of that exact specialization, including drop.
{
  const dir = join(work, 'effect-templates');
  mkdirSync(dir);
  writeFileSync(join(dir, 'parts.grl'), `module parts;
pub struct Small { pub n: u64 }
impl Drop for Small { fn drop(&mut self) {} }
pub struct Big { pub n: u64 }
impl Drop for Big { fn drop(&mut self) { mut a := []u64(); a.push(0); } }
pub fn discard<T>(v: T) {}
$no_alloc pub fn idle<T>(x: T) -> T { x }
$no_alloc $no_block pub fn both<T, F: $no_block Fn<drop($no_alloc)>(T) -> u64>(cb: F, x: T) -> u64 { cb(x) }
$no_block pub fn indirect<T>(x: T, f: Fn(u64) -> u64) -> u64 { f(7) }
$no_alloc $no_block pub fn param<T, F: Fn(T) -> T>(f: F, x: T) -> T { f(x) }
pub fn handoff<Item, Value>(x: Item, send: FnOnce(Item) -> Value) -> Value { send(x) }
`);
  writeFileSync(join(dir, 'main.grl'), `use parts;
fn main() {
    parts::discard(parts::Small { n: 1 });
    parts::discard(parts::Big { n: 2 });
}
`);
  const args = name => ['check', '--module-root', '.', 'main.grl', '--report', `effects:parts::${name}`];
  const query = name => run(args(name), dir).stdout;
  const rows = name => JSON.parse(run([...args(name), '--json'], dir).stdout);
  const alloc = name => rows(name).find(r => r.effect === 'no_alloc');
  assert.match(query('idle'), /parts::idle: template promises no_alloc/);
  assert.equal(alloc('idle').declared, true);
  assert.deepEqual(alloc('both').callables, [{parameter: 'cb', type: '$no_block Fn<drop($no_alloc)>(T) -> u64'}]);
  assert.match(query('indirect'), /callback f: \$no_block Fn\(u64\) -> u64/);
  assert.match(query('param'), /callback f: Fn\(T\) -> T/);
  assert.match(query('handoff'), /callback send: FnOnce\(Item\) -> Value/);
  assert.deepEqual(alloc('handoff').callables, [{parameter: 'send', type: 'FnOnce(Item) -> Value'}]);
  const contract = alloc('discard');
  assert.equal(contract.status, 'template');
  assert.equal(contract.declared, false);
  assert.deepEqual(contract.instances.sort(), ['parts::discard<Big>', 'parts::discard<Small>']);
  const small = alloc('discard<Small>');
  assert.equal(small.status, 'computed');
  assert.deepEqual(small.path, []);
  const big = alloc('discard<Big>');
  assert.equal(big.status, 'computed');
  assert.equal(big.root, 'parts::discard<Big>');
  assert.deepEqual(big.path, ['parts::discard<Big>', 'cleanup of `parts::Big`']);
  assert.match(query('discard<Small>'), /parts::discard<Small>: computed alloc 0/);
  assert.match(query('discard<Big>'), /parts::discard<Big>: computed alloc 1/);
  assert.notEqual(run(args('discard<u64>'), dir, false).status, 0);
  assert.notEqual(run([...args('discard').slice(0, -1), 'inputs:parts::discard'], dir, false).status, 0);
  checks++;
}
// Wave 0b: inherent method resolution in `--report effects` and worst-first offending call paths
// (`--report effects:<effect>:<function>` + multi-offender `$no_block` refusal summary + try_lock).
{
  const dir = join(work, 'effect-offenders');
  mkdirSync(dir);
  writeFileSync(join(dir, 'block.grl'), `module block;
pub fn helper() -> u64 { 42 }
`);
  writeFileSync(join(dir, 'app.grl'), `module app;
use host;
use fs;
use sync;
use block;

pub struct Loop { pub count: u64 }
impl Loop {
    fn a_fs(&self) -> bool { fs::exists("/tmp/grail_wave0b_nonexistent") }
    fn b_io(&self) -> u64 { println("hi"); 0 }
    fn c_sync(&self) { _ := host::sync_fd(0, 0); }
    fn d_wait(&self) { host::sleep_ms(1); }
    fn e_clean(&self) -> u64 { self.count + block::helper() }

    pub fn step(&mut self) -> u64 {
        mut n := self.e_clean();
        if self.a_fs() { n += 1; }
        n += self.b_io();
        self.c_sync();
        self.d_wait();
        n
    }

    pub fn pure_step(&self) -> u64 { self.e_clean() }
}

$no_block pub fn nonblocking_try_lock(m: &Mutex<u64>) -> u64 {
    m.try_lock(|v| v.*) ?? 0
}
`);
  writeFileSync(join(dir, 'main.grl'), `use app;
use sync;
fn main() {
    mut l := app::Loop { count: 1 };
    _ := l.step();
    _ := l.pure_step();
    m := Mutex::new(7u64);
    _ := app::nonblocking_try_lock(&m);
}
`);
  const runRep = (rep, extra = []) => run(['check', '--module-root', '.', 'main.grl', '--report', rep, ...extra], dir);
  // Inherent method selector works for both summary and offending-path reports.
  const sumOut = runRep('effects:app::Loop::step').stdout;
  assert.match(sumOut, /app::Loop::step: computed .* block 1 /);
  // Module named `block` (`block::helper`) is NOT confused with the `block:` effect prefix.
  const modOut = runRep('effects:block::helper').stdout;
  assert.match(modOut, /block::helper: computed .* block 0 /);
  // Worst-first offending call paths for `$no_block`: wait > sync > io > fs; clean branch omitted.
  const offText = runRep('effects:block:app::Loop::step').stdout;
  assert.match(offText, /offending call paths for \$no_block from app::Loop::step/);
  assert.doesNotMatch(offText, /e_clean/);
  const idxWait = offText.indexOf('[wait] rt_sleep_for');
  const idxSync = offText.indexOf('[sync] host::sync_');
  const idxIo = offText.indexOf('[io] rt_write_std');
  const idxFs = offText.indexOf('[fs] host::exists');
  assert.ok(idxWait > 0 && idxSync > idxWait && idxIo > idxSync && idxFs > idxIo, `expected wait < sync < io < fs ordering:\n${offText}`);
  assert.match(offText, /path: app::Loop::step -> app::Loop::d_wait -> .*rt_sleep_for/);
  assert.match(offText, /at: /);
  // JSON report matches the same worst-first order and structure.
  const offJson = JSON.parse(runRep('effects:block:app::Loop::step', ['--json']).stdout);
  assert.equal(offJson.root, 'app::Loop::step');
  assert.equal(offJson.effect, 'no_block');
  assert.ok(offJson.branches.length >= 4 && offJson.branches[0].branch === 'app::Loop::d_wait');
  assert.equal(offJson.offenders[0].rank, 1);
  assert.equal(offJson.offenders[0].severity, 'wait');
  assert.equal(offJson.offenders[0].leaf, 'rt_sleep_for');
  assert.ok(Array.isArray(offJson.offenders[0].path) && offJson.offenders[0].path[0] === 'app::Loop::step');
  // Clean method reports clean.
  assert.match(runRep('effects:block:app::Loop::pure_step').stdout, /clean \(no offending call paths\)/);
  // Multi-offender `$no_block` refusal includes worst-first summary and points to `--report effects:block:`.
  writeFileSync(join(dir, 'bad.grl'), `use host;
use fs;
fn do_fs() -> bool { fs::exists("/tmp/x") }
fn do_wait() { host::sleep_ms(1); }
$no_block fn bad_root() { _ := do_fs(); do_wait(); }
fn main() { bad_root(); }
`);
  const badRes = run(['check', 'bad.grl'], dir, false);
  assert.notEqual(badRes.status, 0);
  const badOut = badRes.stdout + badRes.stderr;
  assert.match(badOut, /worst offending no_block leaves/);
  assert.match(badOut, /\[wait\] .*rt_sleep_for/);
  assert.ok(badOut.indexOf('[wait]') < badOut.indexOf('[fs]'), 'wait ranked ahead of fs in refusal summary');
  assert.match(badOut, /grail check --report effects:block:/);
  checks += 12;
}
// D7: effects are always part of the published interface (format 28). A callee whose body starts
// allocating changes its published computed summary: the caller's `$no_alloc` promise is broken
// once interfaces are rebuilt/reported, `--report effects --json` shows the widened facts, and
// `grail iface diff` classes the widening as breaking. The cap lattice is checked as documented.
{
  const dir = join(work, 'effect-interface');
  mkdirSync(dir, { recursive: true });
  const lib = alloc =>
    `module lib;\npub fn helper() -> u64 { ${alloc ? 'mut v := []u64(); v.push(1); v.len()' : '1'} }\n`;
  writeFileSync(join(dir, 'lib.grl'), lib(false));
  writeFileSync(join(dir, 'api.grl'), 'module api;\nuse lib;\n$no_alloc pub fn total() -> u64 { lib::helper() }\n');
  writeFileSync(join(dir, 'wrap.grl'), 'module wrap;\nuse lib;\npub fn relay() -> u64 { lib::helper() }\n');
  writeFileSync(join(dir, 'main.grl'), 'use api;\nfn main() -> u64 { api::total() }\n');
  const cli = (args) => spawnSync(grail, args, { cwd: dir, encoding: 'utf8', timeout: 600_000 });
  const check = (args) => cli(['check', '--no-entry', '--module-root', '.', ...args]);
  const emitted = check(['--interface', 'ifaces', 'lib.grl']);
  assert.equal(emitted.status, 0, `D7: emitting interfaces failed\n${emitted.stdout}${emitted.stderr}`);
  const dumpOld = cli(['iface', 'dump', join(dir, 'ifaces/lib.iface')]).stdout;
  assert.match(dumpOld, /^  computed helper computed alloc 0 /m, `D7: the interface must publish the computed summary\n${dumpOld}`);
  const before = JSON.parse(check(['--report', 'effects', '--json', 'wrap.grl']).stdout);
  const relayAlloc = before.find(r => r.root === 'wrap::relay' && r.effect === 'no_alloc');
  assert.ok(relayAlloc && relayAlloc.status === 'computed' && relayAlloc.path.length === 0, `D7: --report effects --json must publish the computed summary: ${JSON.stringify(relayAlloc)}`);
  const promised = check(['--report', 'effects', 'api.grl']);
  assert.equal(promised.status, 0, `D7: the initial promised program must check\n${promised.stdout}${promised.stderr}`);
  assert.match(promised.stdout, /\$no_alloc: api::total -> lib::helper \(inferred, not declared\)/, promised.stdout);
  assert.match(promised.stdout, /api::total: computed alloc 0 .* promises no_alloc/, promised.stdout);
  assert.match(promised.stdout, /lib::helper: computed alloc 0 /, promised.stdout);
  // The callee's body starts allocating. Its published interface row widens; diff calls that breaking.
  writeFileSync(join(dir, 'lib.grl'), lib(true));
  const emitted2 = check(['--interface', 'ifaces2', 'lib.grl']);
  assert.equal(emitted2.status, 0, `D7: re-emitting lib failed\n${emitted2.stdout}${emitted2.stderr}`);
  const diff = cli(['iface', 'diff', join(dir, 'ifaces/lib.iface'), join(dir, 'ifaces2/lib.iface')]);
  assert.equal(diff.status, 1, `D7: a widened computed effect must be a breaking diff\n${diff.stdout}${diff.stderr}`);
  assert.match(diff.stdout, /breaking computed fn lib::helper: alloc 0 -> 1/, diff.stdout);
  const diffJson = cli(['iface', 'diff', join(dir, 'ifaces/lib.iface'), join(dir, 'ifaces2/lib.iface'), '--json']);
  assert.equal(diffJson.status, 1, diffJson.stdout + diffJson.stderr);
  const rows = JSON.parse(diffJson.stdout);
  assert.ok(rows.some(r => r.declaration === 'fn lib::helper' && r.kind === 'computed' && r.breaking && /alloc 0 -> 1/.test(r.detail)), diffJson.stdout);
  // Under `--declared-only` (the package-boundary default), widening an unannotated computed fact is non-breaking.
  const diffDecl = cli(['iface', 'diff', join(dir, 'ifaces/lib.iface'), join(dir, 'ifaces2/lib.iface'), '--declared-only', '--json']);
  assert.equal(diffDecl.status, 0, `D7/M8: --declared-only computed widening must be non-breaking\n${diffDecl.stdout}${diffDecl.stderr}`);
  const declRows = JSON.parse(diffDecl.stdout);
  assert.ok(declRows.some(r => r.declaration === 'fn lib::helper' && r.kind === 'computed' && !r.breaking && /alloc 0 -> 1/.test(r.detail)), diffDecl.stdout);
  // The unclaimed caller's published summary now records allocation, with the witness.
  const after = check(['--report', 'effects', 'wrap.grl']);
  assert.equal(after.status, 0, after.stdout + after.stderr);
  assert.match(after.stdout, /wrap::relay: computed alloc 1 .* alloc-via helper/, after.stdout);
  assert.match(after.stdout, /lib::helper: computed alloc 1 .* alloc-via rt_new/, after.stdout);
  const afterJson = JSON.parse(check(['--report', 'effects', '--json', 'wrap.grl']).stdout);
  const widened = afterJson.find(r => r.root === 'wrap::relay' && r.effect === 'no_alloc');
  assert.ok(widened && widened.path.includes('wrap::relay') && widened.path.includes('helper'), `D7: the widened JSON row must name the path: ${JSON.stringify(widened)}`);
  // The caller's published `$no_alloc` promise is now broken when reported/rebuilt from source.
  const broken = check(['--report', 'effects', 'api.grl']);
  assert.equal(broken.status, 1, `D7: the $no_alloc promise must break when the callee allocates\n${broken.stdout}${broken.stderr}`);
  assert.match(broken.stdout + broken.stderr, /`\$no_alloc` function `total` performs a heap allocation: it calls total -> helper -> rt_new/, broken.stdout + broken.stderr);
  // Gate 5: `--report effects FILE` without `:FUNCTION` must report private declared-effect functions too.
  {
    const prog = join(dir, 'prog_fx.grl');
    writeFileSync(prog, '$no_alloc fn helper(x: u64) -> u64 { x + 1 }\nfn main() { _ := helper(1); }\n');
    const rep = cli(['check', '--no-cache', '--report', 'effects', prog]);
    assert.equal(rep.status, 0, `Gate 5: --report effects on single file must succeed\n${rep.stdout}${rep.stderr}`);
    assert.ok(!rep.stdout.includes('no declared effects on the selected functions'), rep.stdout);
    assert.match(rep.stdout, /0 = absent, 1 = may happen/, rep.stdout);
    assert.match(rep.stdout, /helper: computed alloc 0 panic 1 .* panic-via rt_abort promises no_alloc/, rep.stdout);
  }
  // Building the program from source after the edit also refuses the promise.
  const rebuilt = cli(['build', '--module-root', '.', '-o', 'target/prog', 'main.grl']);
  assert.equal(rebuilt.status, 1, 'D7: the rebuild must refuse the broken promise');
  // Cap lattice: `$deterministic` implies `$no_host`; `$pure` was removed.
  writeFileSync(join(dir, 'pure.grl'), 'use host;\n$deterministic\nfn good(x: u64) -> u64 {\n    return x * 2;\n}\n$deterministic\nfn bad() -> u64 {\n    return host::now_ms();\n}\nfn main() {\n    println(f"{good(3)}");\n}\n');
  const pureBad = cli(['check', '--module-root', '.', 'pure.grl']);
  assert.equal(pureBad.status, 1, 'D7: $deterministic must refuse host access');
  assert.match(pureBad.stdout + pureBad.stderr, /\$deterministic` cannot verify `bad`/, pureBad.stdout + pureBad.stderr);
  writeFileSync(join(dir, 'pure.grl'), '$deterministic $no_host $no_block $no_suspend\nfn good(x: u64) -> u64 {\n    return x * 2;\n}\nfn main() {\n    println(f"{good(3)}");\n}\n');
  const pureGood = cli(['check', '--module-root', '.', 'pure.grl']);
  assert.equal(pureGood.status, 0, `D7: a clean deterministic function must check\n${pureGood.stdout}${pureGood.stderr}`);
  checks += 18;
}
// `grail build --report checks`: every check left in the program's own functions, with its location
// and kind; an index the prover settled is not among them.
{
  writeFileSync(join(work, 'checks.grl'), 'fn total(v: &[u64], k: u64) -> u64 {\n    mut s: u64 = 0;\n    for i in v.len() {\n        s = s + v[i];\n    }\n    return s / k + v[k];\n}\nfn main() {\n    v := []u64[1, 2, 3];\n    println(f"{total(&v, 1)}");\n}\n');
  const r = spawnSync(grail, ['build', 'checks.grl', '-o', join(work, 'checks'), '--report', 'checks'], { cwd: work, encoding: 'utf8', timeout: 300_000 });
  assert.equal(r.status, 0, `--report checks builds: ${r.stdout}${r.stderr}`);
  const rows = r.stdout.split('\n').filter(line => line.includes('f_4_main_total'));
  assert.deepEqual(rows.map(line => line.split('\t').slice(1).join(' ').replace(/^.*checks\.grl/, 'checks.grl')),
    ['checks.grl:4:9 overflow', 'checks.grl:6:5 divide', 'checks.grl:6:5 index', 'checks.grl:6:5 overflow'], `the report of total: ${r.stdout}`);
  // A release build reports the checks that survived LLVM's optimisation and the link, per function:
  // LLVM may combine trap paths. Also check each failure by execution in the numeric gate.
  if (spawnSync('clang', ['--version']).status === 0) {
    const rel = spawnSync(grail, ['build', 'checks.grl', '-o', join(work, 'checks-release'), '--release', '--report', 'checks'], { cwd: work, encoding: 'utf8', timeout: 900_000 });
    assert.equal(rel.status, 0, `--release --report checks builds: ${rel.stdout}${rel.stderr}`);
    // The general body still divides by a dynamic k. LLVM can tail-duplicate its shared
    // rt_trap block after lowering, especially with the exact three-word runtime signature.
    // Count actual targets independently; don't mistake shared code for a removed check.
    const image = join(work, 'checks-release');
    const dis = spawnSync(process.env.GRAIL_OBJDUMP || 'llvm-objdump',
      ['-d', '--disassemble-symbols=f_4_main_total', image], { encoding: 'utf8' });
    assert.equal(dis.status, 0, dis.stderr);
    const traps = dis.stdout.match(/<rt_trap>/g)?.length ?? 0;
    assert.equal(dis.stdout.match(/<rt_fail>/g)?.length, 1, dis.stdout);
    assert.ok(traps === 1 || traps === 3, dis.stdout);
    const row = rel.stdout.split('\n').find(line => line.includes('f_4_main_total')) ?? '';
    const wantCounts = traps === 1 ? ['index 1', 'overflow 1'] : ['divide 1', 'index 1', 'overflow 2'];
    const rowParts = row.trim().split('\t');
    assert.equal(rowParts[0], 'f_4_main_total', rel.stdout);
    assert.equal(rowParts[1], String(traps + 1), rel.stdout);
    assert.deepEqual(rowParts[2].split(', ').sort(), wantCounts, rel.stdout);
    // The inlined call with k = 1 must still lose the division check (f-string print adds 1 check).
    const mainRow = rel.stdout.split('\n').find(line => line.includes('f_4_main_main')) ?? '';
    const mainParts = mainRow.trim().split('\t');
    assert.equal(mainParts[0], 'f_4_main_main', rel.stdout);
    assert.ok(!mainParts[2].includes('divide'), `inlined k=1 must drop divide check: ${mainRow}`);
    assert.ok(mainParts[2].includes('overflow 1') && mainParts[2].includes('index 1'), rel.stdout);
    assert.equal(String(execute(image, []).stdout), '8\n', 'the reported release build runs');
    checks += 7;
  }
  const bad = spawnSync(grail, ['build', 'checks.grl', '--report', 'nope'], { cwd: work, encoding: 'utf8' });
  assert.notEqual(bad.status, 0, '--report rejects unknown reports');
  checks += 3;
}
// 4. Cross targets: the grail tool itself (formatter) and programs it builds.
writeFileSync(join(work, 'hello.grl'), 'fn main() {\n    println("42");\n}\n');
for (const target of ['x86_64', 'aarch64', 'riscv64']) {
  if (target === hostTarget) continue;
  const out = join(work, `hello-${target}`);
  run(['build', 'hello.grl', '--target', target, '-o', out]);
  const r = execute(out, [], target); assert.equal(String(r.stdout), '42\n', `${target} program`);
  const asm = join(work, `grail-${target}.s`);
  command([grail, '--target', target, asm, ...compilerSources]);
  const tool = assemble(asm, join(work, `grail-${target}`), target);
  const sample = join(work, `messy-${target}.grl`); copyFileSync(join(root, 'tests/fmt/messy.grl'), sample);
  const f = execute(tool, ['fmt', sample], target); assert.equal(f.status, 0, `${target} grail fmt: ${f.stderr}`);
  assert.equal(readFileSync(sample, 'utf8'), readFileSync(join(root, 'tests/fmt/messy.expected.grl'), 'utf8'), `${target} formatter output`);
  checks += 2;
}
// 5. Foreign link inputs: `grail run` links a shared library (libc's strlen, so the executable
// needs the dynamic loader) and a C object named relative to the entry file.
const clink = join(work, 'clink'); mkdirSync(join(clink, 'src'), { recursive: true });
writeFileSync(join(clink, 'grail.toml'), '[package]\nname = "clink"\nversion = "0.1.0"\n');
writeFileSync(join(clink, 'src/add.c'), 'long long c_add3(long long a, long long b, long long c) { return a + b + c; }\n');
command(['clang', '-c', join(clink, 'src/add.c'), '-o', join(clink, 'src/add.o')]);
writeFileSync(join(clink, 'src/main.grl'), [
  'extern "C" lib "c" fn strlen(s: CStr) -> i64;',
  'extern "C" lib "add.o" fn c_add3(a: i64, b: i64, c: i64) -> i64;',
  'fn main() {',
  '    unsafe {',
  '        println(f"{strlen(\"seven!!\".cstr()) + c_add3(1, 2, 3)}");',
  '    }',
  '}',
  '',
].join('\n'));
// Capture the real linker argv as well as running the image. Direct ld.lld has no
// default library search path; Debian/Ubuntu's libc lives in target-prefixed
// multiarch directories, and omitting them made the release runner fail at -lc.
const realLinker = process.env.GRAIL_LINKER ?? 'ld.lld';
const linkLog = join(work, 'link-args.log');
const linkerWrapper = join(work, 'linker-wrapper.sh');
writeFileSync(linkerWrapper, '#!/bin/sh\nprintf \'%s\\n\' "$@" > "$GRAIL_LINK_LOG"\nexec "$GRAIL_REAL_LINKER" "$@"\n', { mode: 0o755 });
assert.equal(run(['run'], clink, true, {
  ...process.env,
  GRAIL_LINKER: linkerWrapper,
  GRAIL_REAL_LINKER: realLinker,
  GRAIL_LINK_LOG: linkLog,
}).stdout.trim(), '13', 'grail run links a shared library and a relative C object');
const linkerArgs = readFileSync(linkLog, 'utf8').trim().split('\n');
assert.ok(linkerArgs.includes(`-L/usr/lib/${hostTarget}-linux-gnu`), `linker argv lacks /usr/lib multiarch: ${linkerArgs.join(' ')}`);
assert.ok(linkerArgs.includes(`-L/lib/${hostTarget}-linux-gnu`), `linker argv lacks /lib multiarch: ${linkerArgs.join(' ')}`);
assert.ok(linkerArgs.includes('-lc'), 'libc is still linked for the runtime thread bridge');
checks += 3;
// 6. Watch mode: `grail check --watch` and `grail build --watch`. A warm process re-runs the cycle
// when an input changes. Every wait below is on the process's own output, not on a sleep: a cycle
// prints exactly one summary line, so "cycle N arrived" and "no further cycle arrived" are both
// assertions about lines. The poll and quiet periods are made short through the flags, and the
// settle window is a generous multiple of them.
// A text cycle prints its diagnostics and then one summary line, so a cycle is counted by its
// summary; a `--json` cycle is complete only on a terminal event.
const textSummary = line => /^(check ok|built \S+) \d+ ms$/.test(line) || /^error (\d+ diagnostics? )?\d+ ms$/.test(line);
const jsonSummary = line => { try { return JSON.parse(line).event === 'terminal'; } catch { return false; } };
// Every watcher this file starts, so that none can outlive the case that started it. A `grail
// check --watch` process only ends on a signal, so a suite that threw before reaching its own
// `stop()` used to leave one watching a tree with nothing left to read it (one ran for 100 minutes,
// reparented to systemd after the runner exited).
const watchers = [];
async function reapWatchers() {
  const left = [];
  for (const watcher of watchers) {
    if (!watcher.live) continue;
    left.push(`grail ${watcher.args.join(' ')}`);
    watcher.child.kill('SIGKILL');
    await watcher.exited;
  }
  watchers.length = 0;
  return left;
}
class Watcher {
  constructor(args, cwd, isSummary = textSummary) {
    this.args = args;
    this.isSummary = isSummary;
    this.lines = [];
    this.summaries = [];
    this.errors = '';
    this.buffer = '';
    this.child = spawn(grail, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    this.child.stdout.setEncoding('utf8');
    this.child.stdout.on('data', chunk => {
      this.buffer += chunk;
      for (;;) {
        const at = this.buffer.indexOf('\n');
        if (at === -1) break;
        const line = this.buffer.slice(0, at);
        this.lines.push(line);
        if (this.isSummary(line)) this.summaries.push(line);
        this.buffer = this.buffer.slice(at + 1);
      }
    });
    this.child.stderr.on('data', chunk => { this.errors += chunk; });
    this.exited = new Promise(resolve => this.child.on('exit', (code, signal) => resolve({ code, signal })));
    watchers.push(this);
  }
  // Still running: no exit and no death signal yet.
  get live() {
    return this.child.exitCode === null && this.child.signalCode === null;
  }
  // The n-th cycle's summary line, waiting for the process to print it.
  async at(count, what) {
    const deadline = Date.now() + 60_000;
    while (this.summaries.length < count) {
      if (this.child.exitCode !== null) throw new Error(`grail ${this.args.join(' ')} exited during ${what}: ${JSON.stringify(this.lines)}${this.errors}`);
      if (Date.now() > deadline) throw new Error(`grail ${this.args.join(' ')}: waited for ${what} (cycle ${count}) and saw ${JSON.stringify(this.summaries)}${this.errors}`);
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    return this.summaries[count - 1];
  }
  // A window several quiet periods wide in which nothing new is printed: one change, one cycle.
  async settled(what, window = 900) {
    const summaries = this.summaries.length;
    const lines = this.lines.length;
    await new Promise(resolve => setTimeout(resolve, window));
    assert.equal(this.summaries.length, summaries, `${what}: a change produced more than one cycle, or an unchanged tree did: ${JSON.stringify(this.summaries.slice(summaries))}`);
    assert.equal(this.lines.length, lines, `${what}: the process printed between cycles: ${JSON.stringify(this.lines.slice(lines))}`);
  }
  // SIGINT first, as the user would. A watcher that does not end within the deadline is killed, and
  // the ending it reports then fails the SIGINT assertion rather than hanging the suite.
  async stop() {
    const started = Date.now();
    this.child.kill('SIGINT');
    const ended = await Promise.race([this.exited, settle(10_000).then(() => null)]);
    if (ended !== null) return { ...ended, ms: Date.now() - started };
    this.child.kill('SIGKILL');
    const forced = await this.exited;
    return { ...forced, ms: Date.now() - started };
  }
}
const settle = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const fast = ['--interval', '40', '--debounce', '60'];
{
  const dir = join(work, 'watch'); mkdirSync(dir, { recursive: true });
  const ok = 'fn main() {\n    println("42");\n}\n';
  const broken = 'fn main() {\n    x := 1;\n    x = 2;\n}\n';
  const file = join(dir, 'main.grl');
  writeFileSync(file, ok);
  // Pass or fail, nothing this case started is left running: the `finally` kills what the explicit
  // `stop()` calls did not reach, and a watcher that was still alive there fails the case.
  const stragglers = [];
  try {
  const watching = new Watcher(['check', '--watch', ...fast, 'main.grl'], dir);
  assert.match(await watching.at(1, 'the first cycle'), /^check ok \d+ ms$/, 'the first cycle runs before any change, and is one line'); checks++;
  writeFileSync(file, broken);
  const failed = await watching.at(2, 'the cycle after one change');
  assert.match(failed, /^error 1 diagnostic \d+ ms$/, `one summary line per error cycle: ${failed}`); checks++;
  assert.equal(watching.child.exitCode, null, 'an error keeps the watch process alive'); checks++;
  assert.match(watching.lines.join('\n'), /assignment requires mut[\s\S]*\|\s+\^/, "the cycle prints the compiler's own diagnostic, caret and all"); checks++;
  await watching.settled('one change');
  writeFileSync(file, ok);
  assert.match(await watching.at(3, 'the cycle after the fix'), /^check ok \d+ ms$/, 'fixing the file clears the error'); checks++;
  assert.equal(watching.child.exitCode, null, 'the process is still alive after an error and a fix');
  // A concurrent `grail build` in the same directory: no lock is held between cycles.
  const beside = spawnSync(grail, ['build', 'main.grl', '-o', 'target/beside'], { cwd: dir, encoding: 'utf8', timeout: 300_000 });
  assert.equal(beside.status, 0, `a build beside a watching process: ${beside.stdout}${beside.stderr}`); checks++;
  // A burst of writes is one cycle, not one per write.
  const settledAt = watching.summaries.length;
  for (let i = 0; i < 5; i++) { writeFileSync(file, `${ok}// write ${i}\n`); await settle(15); }
  assert.match(await watching.at(settledAt + 1, 'the cycle after a burst'), /^check ok \d+ ms$/, 'a burst of writes settles into a cycle'); checks++;
  await watching.settled('a burst of writes');
  // Every cycle removes its structured-diagnostics file: nothing accumulates in target/.
  const litter = readdirSync(join(dir, 'target')).filter(name => name.startsWith('watch-'));
  assert.deepEqual(litter, [], 'a cycle removes the diagnostics file it read'); checks++;

  // Content, not timestamps: a file written back with the same bytes is not a change (an mtime
  // comparison would spend a cycle here), and one whose bytes do change is.
  const unchangedAt = watching.summaries.length;
  writeFileSync(file, `${ok}// write 4\n`);
  await watching.settled('a rewrite with the same bytes');
  assert.equal(watching.summaries.length, unchangedAt, 'a rewrite with the same bytes spends no cycle'); checks++;
  writeFileSync(file, `${ok}// write 5\n`);
  assert.match(await watching.at(unchangedAt + 1, 'the cycle after the bytes changed'), /^check ok \d+ ms$/, 'a change of bytes is a cycle'); checks++;

  // Project mode: the entry, `src/` and a fetched dependency's sources are the input set.
  const demoDir = join(work, 'demo');
  const project = new Watcher(['check', '--watch', ...fast], demoDir);
  assert.match(await project.at(1, 'the first project cycle'), /^check ok \d+ ms$/); checks++;
  writeFileSync(join(demoDir, 'src/main.grl'), 'use mathlib;\nfn main() {\n    println(f"{mathlib::triple(15)}");\n}\n');
  assert.match(await project.at(2, 'the cycle after a project source changed'), /^check ok \d+ ms$/, 'a project cycle watches the project sources'); checks++;
  await project.stop();

  // Edit as soon as the first start event arrives. Regardless of whether the
  // first pass reads old or new bytes, the edit must get its own settled pass.
  const early = new Watcher(['check', '--watch', '--json', ...fast, 'main.grl'], dir, line => JSON.parse(line).event === 'start');
  assert.equal(JSON.parse(await early.at(1, 'initial start')).cycle, 1);
  writeFileSync(file, broken);
  assert.equal(JSON.parse(await early.at(2, 'edit during startup')).cycle, 2);
  await early.stop();
  checks += 2;

  // JSON cycles now have explicit start and terminal records. Only terminals complete a cycle.
  writeFileSync(file, broken);
  const stream = new Watcher(['check', '--watch', '--json', ...fast, 'main.grl'], dir, jsonSummary);
  const record = JSON.parse(await stream.at(1, 'the first json cycle'));
  assert.equal(record.cycle, 1); assert.equal(record.status, 'error'); assert.equal(typeof record.ms, 'number');
  assert.equal(record.diagnostics.length, 1, 'one diagnostic, from the compiler\'s structured record');
  assert.equal(record.diagnostics[0].file, 'main.grl');
  assert.equal(record.diagnostics[0].line, 3);
  assert.equal(record.diagnostics[0].col, 5);
  assert.match(record.diagnostics[0].message, /assignment requires mut/);
  checks += 6;
  await stream.settled('the json stream');
  writeFileSync(file, ok);
  const fixed = JSON.parse(await stream.at(2, 'the json cycle after the fix'));
  assert.equal(fixed.cycle, 2); assert.equal(fixed.status, 'ok'); assert.equal(fixed.outcome, 'success'); assert.deepEqual(fixed.diagnostics, []);
  assert.ok(stream.lines.every(line => { try { JSON.parse(line); return true; } catch { return false; } }), 'every line of the stream is one JSON object');
  checks += 3;
  await stream.stop();

  // Raw bytes, overlong forms, surrogates and out-of-range scalars cannot escape into JSON.
  for (const invalid of [[0xff], [0xc0, 0x80], [0xed, 0xa0, 0x80], [0xf4, 0x90, 0x80, 0x80]]) {
    const bad = join(dir, 'raw.grl');
    const report = join(dir, 'raw.jsonl');
    rmSync(report, { force: true });
    writeFileSync(bad, Buffer.concat([Buffer.from('fn main(){ bad("😀'), Buffer.from(invalid), Buffer.from('"); }\n')]));
    const r = run(['check', '--no-cache', '--diagnostics-json', report, bad], dir, false);
    assert.equal(r.status, 1);
    const rows = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(report)).trim().split('\n');
    for (const row of rows) assert.ok(JSON.parse(row).message);
    checks++;
  }
  // The channel itself: the compiler writes one record per diagnostic to the file and prints
  // nothing, so a driver never reads the caret form back.
  writeFileSync(file, broken);
  const channel = join(dir, 'target/channel.jsonl');
  const compiled = spawnSync(grail, ['--diagnostics-json', channel, join(dir, 'target/channel.s'), file], { cwd: dir, encoding: 'utf8' });
  assert.equal(compiled.status, 1, `a rejected program keeps status 1: ${compiled.stdout}${compiled.stderr}`);
  assert.equal(compiled.stdout.trim(), '', 'a listener means the compiler prints no caret form');
  const records = readFileSync(channel, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  assert.equal(records.length, 1, 'one record per diagnostic');
  assert.equal(records[0].version, 1);
  assert.equal(records[0].event, 'diagnostic');
  assert.equal(records[0].start, Buffer.byteLength(broken.split('\n').slice(0, 2).join('\n')) + 5);
  assert.equal(records[0].end, records[0].start + 1);
  assert.match(records[0].source, /^[0-9a-f]{64}$/);
  assert.ok(Array.isArray(records[0].related) && Array.isArray(records[0].help));
  const single = run(['check', '--json', file], dir, false);
  assert.equal(single.status, 1);
  assert.equal(JSON.parse(single.stdout.trim().split('\n').at(-1)).outcome, 'rejected');
  const json = single.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(json.map(e => e.event), ['start', 'terminal']);
  assert.deepEqual(json[1].diagnostics, records);
  assert.equal(json[1].count, 1);
  assert.ok(json[1].diagnostics[0].related.some(r => r.label.includes('declared here')));
  const missing = run(['check', '--json', 'missing.grl'], dir, false);
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /cannot read input file/);
  assert.deepEqual(missing.stdout.trim().split('\n').map(s => JSON.parse(s).event), ['start', 'terminal']);
  assert.equal(JSON.parse(missing.stdout.trim().split('\n')[1]).outcome, 'failure', 'no diagnostic means the tool failed');
  checks += 14;
  assert.deepEqual({ file: records[0].file, line: records[0].line, col: records[0].col, code: records[0].code }, { file, line: 3, col: 5, code: 'E0005' });
  assert.match(records[0].message, /assignment requires mut/);
  assert.match(records[0].rendered, /^error\[E0005\][\s\S]*\^/, 'the record carries the caret form for a human');
  checks += 5;

  // `grail build --watch`: one summary line naming the image, and a rebuilt one on change. `-o` keeps
  // this watcher's assembly out of `target/main.s`, which is the file the `check --watch` above
  // compiles and then removes (a check writes no artefact): two watchers on one entry in one
  // directory otherwise race, and the build assembles a file the check has just deleted. That race
  // is what made this case fail as `error N ms` with `no such file or directory: target/main.s`.
  writeFileSync(file, ok);
  const building = new Watcher(['build', '--watch', ...fast, 'main.grl', '-o', 'target/watched'], dir);
  assert.match(await building.at(1, 'the first build cycle'), /^built target\/watched \d+ ms$/, 'a build cycle names what it built'); checks++;
  assert.equal(String(execute(join(dir, 'target/watched'), [], hostTarget).stdout), '42\n', 'the first cycle wrote a runnable image'); checks++;
  writeFileSync(file, 'fn main() {\n    println("43");\n}\n');
  assert.match(await building.at(2, 'the build cycle after a change'), /^built target\/watched \d+ ms$/); checks++;
  assert.equal(String(execute(join(dir, 'target/watched'), [], hostTarget).stdout), '43\n', 'the rebuild replaced the image'); checks++;

  // SIGINT ends every watcher promptly. A signal has no handler to catch it (the runtime installs
  // none, and a builtin cannot be added without breaking the published bootstrap), so the process
  // ends on the signal and the status on termination is the signal's, not the last cycle's; that
  // limit is written down in docs/design/incremental-compilation.md.
  const endings = await Promise.all([watching.stop(), building.stop()]);
  for (const ending of endings) {
    assert.ok(ending.signal === 'SIGINT' || ending.code === 130, `a watcher ends on SIGINT, not on an abort: ${JSON.stringify(ending)}`);
    assert.ok(ending.ms < 10_000, `a watcher ends promptly on SIGINT: ${ending.ms} ms`);
  }
  checks += 2;
  // `--watch` on a command with no cycle to repeat is refused, not silently ignored.
  const refused = spawnSync(grail, ['run', '--watch', 'main.grl'], { cwd: dir, encoding: 'utf8' });
  assert.equal(refused.status, 1); assert.match(refused.stdout, /watch mode is `grail build --watch`/); checks++;
  } finally {
    stragglers.push(...await reapWatchers());
  }
  assert.deepEqual(stragglers, [], `a watcher outlived its case (killed it, but the case leaked it): ${stragglers.join(', ')}`);
  checks++;
}
// A `--word` the driver does not have is refused, by name, before anything is built: it used to fall
// into the input list, where `grail build` ignored it, so a misspelt flag compiled without the flag.
{
  const dir = join(work, 'flags'); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'main.grl'), 'fn take(n: u64 requires n % 2 == 0) -> u64 {\n    return n;\n}\nfn main() {\n    println(f"{take(host::argc())}");\n}\n');
  const typo = run(['build', 'main.grl', '--strict-refinments'], dir, false);
  assert.equal(typo.status, 1, 'a misspelt flag is refused');
  assert.match(typo.stdout + typo.stderr, /unknown option `--strict-refinments`\n\s+did you mean `--strict-refinements`\?/); checks++;
  assert.ok(!existsSync(join(dir, 'target/main')), 'nothing is built when a flag is refused'); checks++;
  const bogus = run(['check', '--bogus', 'main.grl'], dir, false);
  assert.equal(bogus.status, 1); assert.match(bogus.stdout + bogus.stderr, /unknown option `--bogus`/);
  assert.doesNotMatch(bogus.stdout + bogus.stderr, /did you mean/, 'no suggestion when nothing is close'); checks++;
  const llvm = run(['build', 'main.grl', '--backend=llvm'], dir, false);
  assert.equal(llvm.status, 1); assert.match(llvm.stdout + llvm.stderr, /option of the compiler proper/); checks++;
  // The flag itself reaches the compiler: the obligation `n % 2 == 0` has no proof, so the strict
  // build is refused and the plain one is not.
  assert.equal(run(['build', 'main.grl'], dir).status, 0); checks++;
  const strict = run(['build', 'main.grl', '--strict-refinements'], dir, false);
  assert.equal(strict.status, 1); assert.match(strict.stdout + strict.stderr, /cannot prove the refinement `n % 2 == 0`/); checks++;
  // `--emit-ir` writes the typed IR beside the assembly, and the file holds units.
  rmSync(join(dir, 'target'), { recursive: true, force: true });
  assert.equal(run(['build', 'main.grl', '--emit-ir'], dir).status, 0);
  const ir = readFileSync(join(dir, 'target/main.s.tir'), 'utf8');
  assert.ok(ir.startsWith('ssair 1\n') && ir.length > 1000, `--emit-ir wrote ${ir.length} bytes of IR`); checks++;
  // `--show-derives` reaches the compiler for `build` and `check`, even after a warm build.
  writeFileSync(join(dir, 'derive.grl'), 'use ops;\n$derive(Eq)\nstruct P { x: u64 }\nfn main() {\n    println(f"{P { x: 1 } == P { x: 1 }}");\n}\n');
  assert.equal(run(['build', 'derive.grl'], dir).status, 0);
  for (const command of ['build', 'check']) {
    const shown = run([command, '--show-derives', 'derive.grl'], dir);
    assert.match(shown.stdout, /\/\/ \$derive on P[\s\S]*impl ops::Eq for P \{/, `${command} --show-derives prints the expansion`); checks++;
  }
  // After `--` every word is the program's, a `--word` included.
  writeFileSync(join(dir, 'args.grl'), 'fn main() {\n    println(f"{host::argc()}");\n}\n');
  const passed = run(['run', 'args.grl', '--', '--bogus', 'x'], dir);
  assert.equal(passed.stdout.trim().split('\n').pop(), '3', 'the program sees its own name and both words'); checks++;
}
// An effect claim no longer makes a build one compiler run: each module's run proves the claims on
// its own bodies against the summaries of the modules it reads (docs/design/effects.md,
// "Summaries"). A mention in a comment or a string was never a claim, and still builds per module.
{
  const dir = join(work, 'effect-words'); mkdirSync(dir, { recursive: true });
  const store = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'store') };
  const build = (file, extra = []) => spawnSync(grail, ['build', file, '--cache', '--module-root', '.', ...extra, '-o', 'target/out'], { cwd: dir, encoding: 'utf8', env: store });
  writeFileSync(join(dir, 'words.grl'), '// $no_alloc is only mentioned here\nfn main() {\n    println("$no_panic in a string");\n}\n');
  const words = build('words.grl');
  assert.equal(words.status, 0, words.stdout + words.stderr);
  assert.match(words.stdout + words.stderr, /grail: cache: /, 'a mention in a comment or a string leaves the build per module'); checks++;
  // Three modules and a claim in the last: util <- mid <- main. The claim reaches util through mid,
  // and the runtime through util (an overflow check), and is proved without one whole-program run.
  writeFileSync(join(dir, 'util.grl'), 'module util;\npub fn add(a: u64, b: u64) -> u64 {\n    return a + b;\n}\npub fn grow(v: &mut []u64) {\n    v.push(1);\n    return;\n}\n');
  writeFileSync(join(dir, 'mid.grl'), 'module mid;\nuse util;\npub fn sum3(a: u64, b: u64, c: u64) -> u64 {\n    return util::add(util::add(a, b), c);\n}\npub fn push_one(v: &mut []u64) {\n    util::grow(v);\n    return;\n}\n');
  writeFileSync(join(dir, 'claim.grl'), 'use mid;\n$no_alloc\nfn quiet(x: u64) -> u64 {\n    return mid::sum3(x, 1, 2);\n}\nfn main() {\n    println(f"{quiet(4)}");\n}\n');
  const claim = build('claim.grl');
  assert.equal(claim.status, 0, claim.stdout + claim.stderr);
  // The store is the one the build above filled, so the runtime and the standard modules may be hits.
  const runs = /grail: cache: (\d+) hit, (\d+) miss \(([^)]*)\)/.exec(claim.stdout + claim.stderr);
  assert.ok(runs, `a claimed effect builds through the per-module store\n${claim.stdout}${claim.stderr}`); checks++;
  const names = runs[3].split(', ');
  for (const m of ['util', 'mid', 'main']) assert.ok(names.includes(m), `module \`${m}\` is a run of its own: ${runs[3]}`);
  assert.ok(Number(runs[1]) + Number(runs[2]) >= 4, `one run per module, not one for the program: ${runs[0]}`); checks++;
  const again = build('claim.grl');
  assert.equal(again.status, 0, again.stdout + again.stderr);
  assert.match(again.stdout + again.stderr, /grail: cache: \d+ hit, 0 miss/, 'the claiming program is up to date from the store'); checks++;
  // The same claim over a callee that allocates two modules away: refused per module with the chain
  // the whole-program build names.
  writeFileSync(join(dir, 'loud.grl'), 'use mid;\n$no_alloc\nfn loud(v: &mut []u64) {\n    mid::push_one(v);\n    return;\n}\nfn main() {\n    mut v := []u64();\n    loud(&mut v);\n    println(f"{v.len()}");\n}\n');
  const per = build('loud.grl');
  const whole = build('loud.grl', ['--whole-program']);
  assert.equal(per.status, 1, 'an allocating callee in another module refuses the claim');
  assert.equal(whole.status, 1, 'the whole-program build refuses it too');
  const first = (r) => (r.stdout + r.stderr).split('\n').find((l) => /^error(?:\[E\d+\])?:/.test(l)) ?? '';
  assert.match(first(per), /`\$no_alloc` function `loud` performs a heap allocation: it calls loud -> push_one -> grow -> rt_push/, first(per)); checks++;
  assert.equal(first(per), first(whole), 'the per-module refusal names the chain the whole-program one does'); checks++;
  // A `dyn` value of an interface another module declares public: its implementations are not this
  // run's to see, so a claim over its drop is refused with that reason, per module and whole-program.
  writeFileSync(join(dir, 'speak.grl'), 'module speak;\npub interface Speak {\n    fn speak(&self) -> u64;\n}\npub struct Quiet { pub tag: u64 }\nimpl Speak for Quiet {\n    fn speak(&self) -> u64 {\n        return self.tag;\n    }\n}\npub fn quiet(t: u64) -> Box<dyn Speak> {\n    return Box::new(Quiet { tag: t });\n}\n');
  writeFileSync(join(dir, 'sink.grl'), 'use speak;\n$no_alloc\nfn sink(s: Box<dyn speak::Speak>) -> u64 {\n    return 0;\n}\nfn main() {\n    println(f"{sink(speak::quiet(3))}");\n}\n');
  for (const extra of [[], ['--whole-program']]) {
    const dyn = build('sink.grl', extra);
    assert.equal(dyn.status, 1, `a dyn drop of a public interface refuses the claim (${extra.join(' ') || 'per module'})`);
    assert.match(first(dyn), /`\$no_alloc` function `sink` performs a heap allocation/, first(dyn));
    assert.match(dyn.stdout + dyn.stderr, /the drop of a `dyn Speak` value, whose implementations this module cannot see: `Speak` is public/, dyn.stdout + dyn.stderr); checks++;
  }
}
// A generic's T-dependent cleanup is checked where it is instantiated. Reuse the same
// store: a destructor edit alone must invalidate the client, and reversing it must suffice.
{
  const dir = join(work, 'effect-words');
  const env = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'store'), GRAIL_FN_CACHE: '1' };
  writeFileSync(join(dir, 'client.grl'), `use provider;
$no_alloc fn client() -> u64 { provider::wrap(provider::Guard { id: 1 }) }
fn main() -> u64 { client() }
`);
  for (const cmd of ['check', 'build']) {
    for (const [claim, alloc] of [[false, false], [false, true], [true, true], [false, false]]) {
      writeFileSync(join(dir, 'provider.grl'), `module provider;
pub struct Guard { pub id: u64 }
impl Drop for Guard { fn drop(&mut self) { ${alloc ? 'mut v := []u64(); v.push(1);' : ''} } }
${claim ? '$no_alloc ' : ''}pub fn wrap<T>(x: T) -> u64 { 7 }
`);
      const r = spawnSync(grail, [cmd, '--json', '--cache', '--module-root', '.', 'client.grl'], { cwd: dir, encoding: 'utf8', env });
      assert.equal(r.status, Number(alloc), r.stdout + r.stderr);
      if (alloc) {
        const errors = JSON.parse(r.stdout.trim().split('\n').at(-1)).diagnostics.filter(d => d.severity === 'error');
        assert.equal(errors.length, 1, r.stdout);
        assert.match(errors[0].file, claim ? /provider\.iface:provider::wrap$/ : /client\.grl$/);
        assert.match(errors[0].message, /wrap<Guard> -> drop glue .* -> drop ->/);
        assert.match(errors[0].help.join(' '), claim ? /client -> wrap<Guard>/ : /inferred/);
      }
      checks++;
    }
  }
}
// `grail check` proves effect claims as a build does: every module of lib/ that claims one must check
// (each module's run reads the runtime's summary, which the runtime's own check run writes), and so
// must a program that uses one.
{
  const dir = join(work, 'check-claims'); mkdirSync(dir, { recursive: true });
  const store = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'store') };
  const check = (file) => spawnSync(grail, ['check', file], { cwd: dir, encoding: 'utf8', env: store });
  for (const entry of readdirSync(join(root, 'lib')).filter((f) => f.endsWith('.grl')).sort()) {
    const name = entry.slice(0, -4);
    writeFileSync(join(dir, `use_${name}.grl`), `use ${name};\nfn main() {\n    println("1");\n}\n`);
    const r = check(`use_${name}.grl`);
    assert.equal(r.status, 0, `grail check of a program using \`${name}\` failed\n${r.stdout}${r.stderr}`);
  }
  checks++;
  writeFileSync(join(dir, 'claim_loop.grl'), '$no_alloc\nfn total(v: &[u64]) -> u64 {\n    mut t := 0;\n    for x in v {\n        t = t.wrap_add(x.*);\n    }\n    return t;\n}\nfn main() {\n    v := []u64[1, 2];\n    println(f"{total(&v)}");\n}\n');
  const loop = check('claim_loop.grl');
  assert.equal(loop.status, 0, `grail check of a claimed loop over a borrowed vector failed\n${loop.stdout}${loop.stderr}`); checks++;
  // A float's inherent methods (lib/scalar.grl `impl f64`) are summarised under the symbol they are
  // emitted with, so a per-module build follows them as it follows the integer ones.
  writeFileSync(join(dir, 'claim_float.grl'), '$no_alloc\nfn level(x: f64) -> f64 {\n    x.clamp(-1.0, 1.0)\n}\n$no_alloc\nfn small(x: f32) -> f32 {\n    x.signum().abs().min(2.0)\n}\nfn main() {\n    println(f"{level(3.0)}");\n    println(f"{small(-3.0)}");\n}\n');
  const floats = check('claim_float.grl');
  assert.equal(floats.status, 0, `a $no_alloc call to f64::clamp checks per module\n${floats.stdout}${floats.stderr}`); checks++;
}

// A killed driver leaves no compiler behind: a module run started by `grail check` dies with it
// (os-linux.grl, rt_parent_watch: PR_SET_PDEATHSIG through GRAIL_PARENT). A timeout, an editor or
// the OOM killer that SIGKILLs the driver used to leave the runs going as orphans.
if (process.platform === 'linux') {
  const dir = join(work, 'orphans');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let big = 'module big;\n';
  for (let i = 0; i < 3000; i++) big += `pub fn f${i}(x: u64) -> u64 {\n    mut t := x;\n    for k in 10 {\n        t = t.wrap_add(k * ${i});\n    }\n    return t;\n}\n`;
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'grail.toml'), '[package]\nname = "orphans"\nversion = "0.1.0"\n');
  writeFileSync(join(dir, 'src/big.grl'), big);
  writeFileSync(join(dir, 'src/main.grl'), 'use big;\nfn main() {\n    println(f"{big::f1(1)}");\n}\n');
  const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  // The module runs of this build: compiler processes working in `dir`.
  const moduleRuns = () => readdirSync('/proc').filter(name => /^\d+$/.test(name)).filter(pid => {
    try {
      return fs.readlinkSync(`/proc/${pid}/cwd`) === dir && readFileSync(`/proc/${pid}/comm`, 'utf8').trim() === 'grail'
        && readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('--separate');
    } catch { return false; }
  });
  const driver = spawn(grail, ['check'], { cwd: dir, stdio: 'ignore', env: { ...process.env, GRAIL_JOBS: '1', GRAIL_CACHE_DIR: join(dir, 'store') } });
  let seen = [];
  for (let waited = 0; waited < 60_000 && seen.length === 0; waited += 20) { pause(20); seen = moduleRuns(); }
  assert.ok(seen.length !== 0, 'orphans: no module run of the build was seen');
  process.kill(driver.pid, 'SIGKILL');
  let left = seen;
  for (let waited = 0; waited < 5_000 && left.length !== 0; waited += 20) { pause(20); left = moduleRuns(); }
  for (const pid of left) { try { process.kill(Number(pid), 'SIGKILL'); } catch {} }
  assert.deepEqual(left, [], 'orphans: a module run outlived its killed driver');
  checks++;
}
// `grail build --release` in every shape it can take - per module through the store, again with
// the store warm, with --no-cache, as one whole-program run, and a single file - links a program
// that runs: the in-process object of each shape is the release unit's native part, which the
// LLVM step archives (a whole-program run once wrote it where llvm-ar did not look).
if (process.platform === 'linux' && process.arch === 'x64') {
  const dir = join(work, 'release-shapes');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'grail.toml'), '[package]\nname = "two"\nversion = "0.1.0"\n');
  writeFileSync(join(dir, 'src/main.grl'), 'use util;\nfn main() {\n    println(f"{util::twice(21)}");\n}\n');
  writeFileSync(join(dir, 'src/util.grl'), 'module util;\npub fn twice(x: u64) -> u64 {\n    return x * 2;\n}\n');
  writeFileSync(join(dir, 'one.grl'), 'fn main() {\n    println(f"{6 * 7}");\n}\n');
  const env = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'store') };
  const shapes = [['build', '--release'], ['build', '--release'], ['build', '--release', '--no-cache'], ['build', '--release', '--whole-program'], ['build', 'one.grl', '-o', 'one', '--release', '--no-cache']];
  for (const args of shapes) {
    rmSync(join(dir, 'target'), { recursive: true, force: true });
    const built = spawnSync(grail, args, { cwd: dir, encoding: 'utf8', env });
    assert.equal(built.status, 0, `grail ${args.join(' ')} failed\n${built.stdout}${built.stderr}`);
    const exe = args.includes('one.grl') ? join(dir, 'one') : join(dir, 'target/two');
    const ran = spawnSync(exe, [], { encoding: 'utf8' });
    assert.equal(ran.stdout, '42\n', `grail ${args.join(' ')}: the program printed ${JSON.stringify(ran.stdout)}`);
    checks++;
  }
}
// A sibling module: `grail run sub/main.grl` resolves `use shapes;` to `sub/shapes.grl`, the named
// file's own directory being a module root (from the directory itself and from its parent).
{
  const dir = join(work, 'siblings'); mkdirSync(join(dir, 'sub'), { recursive: true });
  const env = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'store') };
  writeFileSync(join(dir, 'sub', 'shapes.grl'), 'module shapes;\npub fn area(w: u64, h: u64) -> u64 {\n    return w * h;\n}\n');
  writeFileSync(join(dir, 'sub', 'main.grl'), 'use shapes as s;\nfn main() {\n    println(f"{s::area(3, 4)}");\n}\n');
  for (const [cwd, file] of [[join(dir, 'sub'), 'main.grl'], [dir, 'sub/main.grl']]) {
    const ran = spawnSync(grail, ['run', file], { cwd, encoding: 'utf8', env });
    assert.equal(ran.status, 0, `grail run ${file} in ${cwd} failed\n${ran.stdout}${ran.stderr}`);
    assert.equal(ran.stdout, '12\n', `grail run ${file}: printed ${JSON.stringify(ran.stdout)}`);
    checks++;
  }
}
// ---- Grail 0.2.0: version, contracts/decls fmt idempotency, `grail sim`, and `grail verify --lean [--veil]` ----
{
  // 1. Version matches VERSION
  const expectedVersion = readFileSync(join(root, 'VERSION'), 'utf8').trim();
  const ver = spawnSync(grail, ['--version'], { cwd: root, encoding: 'utf8' });
  assert.equal(ver.status, 0);
  assert.equal(ver.stdout.trim(), `grail ${expectedVersion}`, `expected grail ${expectedVersion}, got ${JSON.stringify(ver.stdout)}`);
  checks++;

  const dir = join(work, 'verify-020');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const env = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'store') };

  const escrowSource = `struct Escrow {
    alice: u64,
    bob: u64,
    escrow: u64,
    total_supply: u64,
    settled: bool,
}

$deterministic $no_host $no_block $no_suspend
fn total_credits(s: &Escrow) -> u64 {
    return s.alice + s.bob + s.escrow;
}

fn midpoint(lo: u32, hi: u32) -> u32
    requires lo <= hi
    ensures lo <= result && result <= hi
{
    return lo + (hi - lo) / 2;
}

fn init() -> Escrow {
    return Escrow {
        alice: 100,
        bob: 50,
        escrow: 0,
        total_supply: 150,
        settled: false,
    };
}

$action
fn deposit(s: &mut Escrow, amount: u64) -> bool
    requires amount <= 50
{
    if s.alice < amount || amount == 0 {
        return false;
    }
    s.alice = s.alice - amount;
    s.escrow = s.escrow + amount;
    return true;
}

$action
fn release(s: &mut Escrow) -> bool {
    if s.escrow == 0 {
        return false;
    }
    s.bob = s.bob + s.escrow;
    s.escrow = 0;
    s.settled = true;
    return true;
}

$action
fn refund(s: &mut Escrow) -> bool {
    if s.escrow == 0 {
        return false;
    }
    s.alice = s.alice + s.escrow;
    s.escrow = 0;
    return true;
}

$invariant
fn credit_conserved(s: &Escrow) -> bool {
    return s.alice + s.bob + s.escrow == s.total_supply;
}

$witness
fn settlement_reachable(s: &Escrow) -> bool {
    return s.settled && s.bob >= 60;
}
`;
  const escrowFile = join(dir, 'escrow.grl');
  writeFileSync(escrowFile, escrowSource);

  // 2. Formatter idempotency on contracts + invariant + witness + action + $pure
  const fmt1 = spawnSync(grail, ['fmt', escrowFile], { cwd: dir, encoding: 'utf8', env });
  assert.equal(fmt1.status, 0, `grail fmt escrow.grl failed\n${fmt1.stdout}${fmt1.stderr}`);
  const fmt2 = spawnSync(grail, ['fmt', '--check', escrowFile], { cwd: dir, encoding: 'utf8', env });
  assert.equal(fmt2.status, 0, `grail fmt not idempotent on contracts/invariant/witness\n${fmt2.stdout}${fmt2.stderr}`);
  const formattedText = readFileSync(escrowFile, 'utf8');
  assert.ok(formattedText.includes('requires lo <= hi'), 'fmt preserved requires');
  assert.ok(formattedText.includes('ensures lo <= result && result <= hi'), 'fmt preserved ensures');
  assert.ok(formattedText.includes('$invariant') && formattedText.includes('fn credit_conserved'), 'fmt preserved invariant');
  assert.ok(formattedText.includes('$witness') && formattedText.includes('fn settlement_reachable'), 'fmt preserved witness');
  const chk = spawnSync(grail, ['check', escrowFile], { cwd: dir, encoding: 'utf8', env });
  assert.notEqual(chk.status, 0, 'grail check must reject $action/$invariant/$witness (moved out of core grammar)');
  assert.match(chk.stdout + chk.stderr, /not core Grail attributes/, chk.stdout + chk.stderr);
  checks += 2;

  for (const option of ['--steps', '--traces']) {
    for (const n of ['0', 'typo', '-2', '18446744073709551616', '18446744073709551615']) {
      const r = run(['sim', escrowFile, option, n], dir, false);
      assert.equal(r.status, 1);
      assert.match(r.stdout + r.stderr, /E6103/);
      assert.doesNotMatch(r.stdout, /PASS/);
    }
  }
  // 3. `grail sim` passing model (invariant passes + witness reached + stats printed)
  const simOk = spawnSync(grail, ['sim', escrowFile, '--steps', '30', '--traces', '500', '--seed', '42'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(simOk.status, 0, `grail sim passing escrow failed\n${simOk.stdout}${simOk.stderr}`);
  assert.ok(simOk.stdout.includes('PASS invariant credit_conserved'), `missing PASS invariant\n${simOk.stdout}`);
  assert.match(simOk.stdout, /PASS witness settlement_reachable \(reached in \d+ steps\)/, `missing PASS witness\n${simOk.stdout}`);
  assert.match(simOk.stdout, /traces\/sec\)/, `missing traces/sec stats\n${simOk.stdout}`);
  checks++;

  // 4. `grail sim` buggy model -> invariant violation + minimal shrunk counterexample
  const buggyFile = join(dir, 'escrow_buggy.grl');
  writeFileSync(buggyFile, escrowSource.replace('s.bob = s.bob + s.escrow;', 's.bob = s.bob + s.escrow - 1;'));
  const simBug = spawnSync(grail, ['sim', buggyFile, '--steps', '30', '--traces', '200', '--seed', '7'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(simBug.status, 1, `grail sim buggy escrow should exit 1\n${simBug.stdout}${simBug.stderr}`);
  assert.ok(simBug.stdout.includes('FAIL invariant credit_conserved violated!'), `missing FAIL invariant\n${simBug.stdout}`);
  assert.match(simBug.stdout, /Counterexample shrunk from \d+ steps to 2 steps:/, `expected minimal 2-step shrunk counterexample\n${simBug.stdout}`);
  assert.ok(simBug.stdout.includes('deposit(amount=1)'), `expected shrunk argument amount=1\n${simBug.stdout}`);
  assert.ok(simBug.stdout.includes('release()'), `expected release() in shrunk trace\n${simBug.stdout}`);
  checks++;

  // 5. `grail sim` unreachable witness -> FAIL vacuous spec detection
  const vacFile = join(dir, 'escrow_vacuous.grl');
  writeFileSync(vacFile, escrowSource.replace('return s.settled && s.bob >= 60;', 'return s.settled && s.bob >= 1000;'));
  const simVac = spawnSync(grail, ['sim', vacFile, '--steps', '20', '--traces', '100', '--seed', '3'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(simVac.status, 1, `grail sim unreachable witness should exit 1\n${simVac.stdout}${simVac.stderr}`);
  assert.ok(simVac.stdout.includes('PASS invariant credit_conserved'), `invariant should still pass\n${simVac.stdout}`);
  assert.ok(simVac.stdout.includes('FAIL witness settlement_reachable (unreachable'), `missing unreachable witness failure\n${simVac.stdout}`);
  checks++;

  // 6. `grail verify --lean` and `--veil` on escrow kernel
  const leanOut = join(dir, 'escrow.lean');
  const vLean = spawnSync(grail, ['verify', '--lean', '--veil', escrowFile, '-o', leanOut], { cwd: dir, encoding: 'utf8', env });
  assert.equal(vLean.status, 0, `grail verify --lean --veil failed\n${vLean.stdout}${vLean.stderr}`);
  const leanText = readFileSync(leanOut, 'utf8');
  for (const snippet of [
    'namespace Escrow',
    'structure Escrow where',
    'deriving Repr, DecidableEq',
    'def midpoint (lo : Nat) (hi : Nat) : Nat :=',
    'theorem midpoint_contract',
    'def deposit (s : Escrow) (amount : Nat) : Option Escrow :=',
    'def release (s : Escrow) : Option Escrow :=',
    'def refund (s : Escrow) : Option Escrow :=',
    'def credit_conserved (s : Escrow) : Prop :=',
    'theorem init_credit_conserved : credit_conserved init := by',
    'theorem deposit_preserves_credit_conserved',
    'split at h_step <;> simp_all <;> omega',
    'def settlement_reachable (s : Escrow) : Prop :=',
    'inductive Step : Escrow → Escrow → Prop where',
    'inductive Reachable : Escrow → Prop where',
    'theorem reachable_credit_conserved',
    'end Escrow',
  ]) {
    assert.ok(leanText.includes(snippet), `Lean output missing ${JSON.stringify(snippet)}\n${leanText}`);
  }
  // Also test stdout mode without -o
  const vStdout = spawnSync(grail, ['verify', '--lean', escrowFile], { cwd: dir, encoding: 'utf8', env });
  assert.equal(vStdout.status, 0, `grail verify --lean stdout failed\n${vStdout.stderr}`);
  assert.ok(vStdout.stdout.includes('structure Escrow where') && !vStdout.stdout.includes('inductive Reachable'));
  checks++;
}
// `--quiet` and `--verbose` only shape the progress output. Each once shared a flag-word bit with
// `--contracts`, so `--quiet` built with `--contracts=assume`, `--verbose` with `--contracts=off`
// (dropping every `requires` check), and `--contracts=assume`/`=off` were quiet/verbose.
{
  const dir = join(work, 'progress-flags-contracts'); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'main.grl'), 'fn half(x: u64) -> u64\n    requires x > 0\n{\n    return x / 2;\n}\n\nfn main() {\n    println(f"{half(host::argc() - 1)}");\n}\n');
  const env = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'store') };
  delete env.GRAIL_QUIET;
  delete env.GRAIL_VERBOSE;
  for (const [flag, name] of [['--quiet', 'app-quiet'], ['--verbose', 'app-verbose']]) {
    const built = spawnSync(grail, ['build', 'main.grl', '-o', name, flag], { cwd: dir, encoding: 'utf8', env });
    assert.equal(built.status, 0, built.stdout + built.stderr);
    const ran = spawnSync(join(dir, name), [], { encoding: 'utf8' });
    assert.notEqual(ran.status, 0, `${flag} must keep contracts checked: ${ran.stdout}${ran.stderr}`);
    assert.match(ran.stdout + ran.stderr, /refinement violated: x > 0/, ran.stdout + ran.stderr);
  }
  const off = spawnSync(grail, ['build', 'main.grl', '-o', 'app-off', '--contracts=off'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(off.status, 0, off.stdout + off.stderr);
  assert.ok(!off.stderr.includes('Checking '), `--contracts=off must not be verbose: ${off.stderr}`);
  assert.equal(spawnSync(join(dir, 'app-off'), [], { encoding: 'utf8' }).stdout, '0\n');
  const chk = spawnSync(grail, ['build', 'main.grl', '-o', 'app-check', '--contracts=check'], { cwd: dir, encoding: 'utf8', env });
  assert.equal(chk.status, 0, chk.stdout + chk.stderr);
  assert.match(chk.stderr, /    Finished app-check in /, `--contracts=check must not be quiet: ${chk.stderr}`);
  const assume = spawnSync(grail, ['build', 'main.grl', '-o', 'app-assume', '--contracts=assume'], { cwd: dir, encoding: 'utf8', env });
  assert.notEqual(assume.status, 0, `--contracts=assume must be rejected: ${assume.stdout + assume.stderr}`);
  checks++;
}
// Cargo-style ANSI progress, GRAIL_COLOR / NO_COLOR controls, and pkg.grl missing-manifest diagnostic.
{
  const dir = join(work, 'progress-colors'); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'dep.grl'), 'module dep;\npub fn inc(x: u64) -> u64 { return x + 1; }\n');
  writeFileSync(join(dir, 'main.grl'), 'use dep;\nfn main() { println(f"{dep::inc(41)}"); }\n');
  const baseEnv = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'store') };
  delete baseEnv.GRAIL_COLOR;
  delete baseEnv.NO_COLOR;
  delete baseEnv.GRAIL_CACHE_LOG;

  // Non-TTY default: clean line-by-line progress with no ANSI or carriage returns.
  const plain = spawnSync(grail, ['build', 'main.grl', '--cache', '--module-root', '.', '-o', 'target/app'], { cwd: dir, encoding: 'utf8', env: baseEnv });
  assert.equal(plain.status, 0, plain.stdout + plain.stderr);
  assert.ok(!plain.stderr.includes('\x1b['), `non-TTY default must not emit ANSI: ${JSON.stringify(plain.stderr)}`);
  assert.ok(!plain.stderr.includes('\r'), `non-TTY default must not emit CR: ${JSON.stringify(plain.stderr)}`);
  assert.match(plain.stderr, /   Compiling \[\s*\d+\/\d+\] dep/, plain.stderr);
  assert.match(plain.stderr, /     Linking target\/app \(\d+ modules\)/, plain.stderr);
  assert.match(plain.stderr, /    Finished target\/app in \d+\.\d+s \(\d+ cached, \d+ compiled\)/, plain.stderr);
  checks++;

  // Like Cargo, a cached module prints no line by default: a rebuild after only main.grl changed
  // compiles main and says nothing about the cached dep.
  writeFileSync(join(dir, 'main.grl'), 'use dep;\nfn main() { println(f"{dep::inc(40)}"); }\n');
  const named = spawnSync(grail, ['build', 'main.grl', '--cache', '--module-root', '.', '-o', 'target/app'], { cwd: dir, encoding: 'utf8', env: baseEnv });
  assert.equal(named.status, 0, named.stdout + named.stderr);
  assert.ok(!named.stderr.includes('Cached'), `default build must not print cached modules: ${named.stderr}`);
  assert.match(named.stderr, /   Compiling \[\s*\d+\/\d+\] main/, named.stderr);
  assert.match(named.stderr, /    Finished target\/app in \d+\.\d+s \([1-9]\d* cached, \d+ compiled\)/, named.stderr);
  checks++;

  // `--verbose` (like Cargo's `-v`) names each cached module too, and is not in the cache key: the
  // rebuild reuses dep from the default builds above.
  writeFileSync(join(dir, 'main.grl'), 'use dep;\nfn main() { println(f"{dep::inc(39)}"); }\n');
  const verbose = spawnSync(grail, ['build', 'main.grl', '--cache', '--module-root', '.', '-o', 'target/app', '--verbose'], { cwd: dir, encoding: 'utf8', env: baseEnv });
  assert.equal(verbose.status, 0, verbose.stdout + verbose.stderr);
  assert.match(verbose.stderr, /      Cached \[\s*\d+\/\d+\] dep/, verbose.stderr);
  assert.match(verbose.stderr, /   Compiling \[\s*\d+\/\d+\] main/, verbose.stderr);
  checks++;

  // GRAIL_COLOR=always forces Cargo bold green/cyan/dim ANSI codes even on a pipe, still without CR.
  writeFileSync(join(dir, 'dep.grl'), 'module dep;\npub fn inc(x: u64) -> u64 { return x + 2; }\n');
  const colored = spawnSync(grail, ['build', 'main.grl', '--cache', '--module-root', '.', '-o', 'target/app'], { cwd: dir, encoding: 'utf8', env: { ...baseEnv, GRAIL_COLOR: 'always' } });
  assert.equal(colored.status, 0, colored.stdout + colored.stderr);
  // compiler/cli.grl status_line: bold bright green Compiling/Finished, bright magenta Linking (139cf0e6).
  assert.ok(colored.stderr.includes('\x1b[1;92mCompiling\x1b[0m'), colored.stderr);
  assert.ok(colored.stderr.includes('\x1b[1;95mLinking\x1b[0m'), colored.stderr);
  assert.ok(colored.stderr.includes('\x1b[1;92mFinished\x1b[0m'), colored.stderr);
  assert.ok(colored.stderr.includes('\x1b[2m'), colored.stderr);
  assert.ok(!colored.stderr.includes('\r'), colored.stderr);
  checks++;

  // GRAIL_COLOR=never and NO_COLOR=1 suppress ANSI escapes on Fresh rebuild too.
  const noColor = spawnSync(grail, ['build', 'main.grl', '--cache', '--module-root', '.', '-o', 'target/app'], { cwd: dir, encoding: 'utf8', env: { ...baseEnv, GRAIL_COLOR: 'never' } });
  assert.equal(noColor.status, 0, noColor.stdout + noColor.stderr);
  assert.match(noColor.stderr, /       Fresh app \(\d+ modules cached, /, noColor.stderr);
  assert.ok(!noColor.stderr.includes('\x1b['), noColor.stderr);
  checks++;

  // Missing grail.toml in empty directory reports "." instead of empty string.
  const emptyDir = join(dir, 'empty-pkg'); mkdirSync(emptyDir, { recursive: true });
  const missingManifest = spawnSync(grail, ['build'], { cwd: emptyDir, encoding: 'utf8', env: baseEnv });
  assert.equal(missingManifest.status, 1, missingManifest.stdout + missingManifest.stderr);
  assert.ok((missingManifest.stdout + missingManifest.stderr).includes('no grail.toml in .'), missingManifest.stdout + missingManifest.stderr);
  checks++;
}
// Compile-time regression test for closed-scope dead label explosion + optimize::loop_consts O(L*N)
// scan (previously >55 s on 45 branches x 30 struct literals; must compile well under 10 s).
{
  const dir = join(work, 'scope-exit-compile-time'); mkdirSync(dir, { recursive: true });
  const lines = ['struct A { x: u64 }', 'fn pick(i: u64) -> u64 {'];
  for (let k = 0; k < 45; k++) {
    const decls = Array.from({ length: 30 }, (_, m) => `${m === 0 || m === 29 ? '' : '_'}v${k}_${m} := A{x: ${k + m}};`).join(' ');
    lines.push(`    if i == ${k} { ${decls} return v${k}_0.x + v${k}_29.x; }`);
  }
  lines.push('    mut acc: f64 = 0.0;');
  lines.push('    for n in 8 { acc = acc + n.f64() * 1.25 + 0.5; }');
  lines.push('    return acc.u64();');
  lines.push('}', 'fn main() { println(f"{pick(0)} {pick(44)} {pick(99)}"); }', '');
  writeFileSync(join(dir, 'repro.grl'), lines.join('\n'));
  const t0 = Date.now();
  const built = spawnSync(grail, ['build', 'repro.grl', '-o', 'target/repro'], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
  const ms = Date.now() - t0;
  assert.equal(built.status, 0, built.stdout + built.stderr);
  assert.ok(ms < 10_000, `45-branch x 30-struct compile took ${ms} ms (expected < 10000 ms)`);
  const ran = spawnSync(join(dir, 'target/repro'), [], { cwd: dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(ran.stdout, '29 117 39\n');
  checks++;
}
// Build-cache LLVM part atomicity & recovery: empty and truncated parts are quarantined and rebuilt.
if (process.platform === 'linux') {
  const dir = join(work, 'cache-llvm-part-recovery'); mkdirSync(dir, { recursive: true });
  const storeDir = join(dir, 'store');
  writeFileSync(join(dir, 'main.grl'), 'fn sum(n: u64) -> u64 { mut s: u64 = 0; for i in n { s += i + 1; } return s; }\nfn main() { println(f"{sum(10)}"); }\n');
  const env = { ...process.env, GRAIL_CACHE_DIR: storeDir };
  const cold = spawnSync(grail, ['build', '--release', '--cache', 'main.grl', '-o', 'target/main'], { cwd: dir, env, encoding: 'utf8', timeout: 120_000 });
  assert.equal(cold.status, 0, cold.stdout + cold.stderr);
  const partsDir = join(storeDir, 'llvm-parts');
  const part = readdirSync(partsDir).filter(f => f.endsWith('.o')).sort()[0];
  assert.ok(part, 'expected llvm-parts/*.o');
  const partPath = join(partsDir, part);
  const origLen = readFileSync(partPath).length;
  // Truncate to 0 bytes, clear unit/prog maps so llvm-parts is consulted, and verify automatic rebuild.
  writeFileSync(partPath, Buffer.alloc(0));
  rmSync(join(storeDir, 'x86_64', 'map', 'prog'), { recursive: true, force: true });
  rmSync(join(storeDir, 'x86_64', 'map', 'unit'), { recursive: true, force: true });
  const recovered = spawnSync(grail, ['build', '--release', '--cache', 'main.grl', '-o', 'target/main'], { cwd: dir, env, encoding: 'utf8', timeout: 120_000 });
  assert.equal(recovered.status, 0, recovered.stdout + recovered.stderr);
  assert.equal(readFileSync(partPath).length, origLen, 'repaired part length mismatch');
  assert.ok(existsSync(join(storeDir, 'quarantine')) && readdirSync(join(storeDir, 'quarantine')).some(f => f.startsWith(part + '.')), 'empty part must be quarantined');
  const ran = spawnSync(join(dir, 'target/main'), [], { cwd: dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(ran.stdout, '55\n');
  checks++;
}
// Trial 28 F2 + F5: `check --no-cache` and `build --no-cache -o <external>` create no `target/`
// directory next to source, and `--release --no-cache` (LTO on and `--lto=off`) writes 0 files
// into `GRAIL_CACHE_DIR` (including `llvm-parts`).
if (process.platform === 'linux') {
  const dir = join(work, 't28-no-cache-and-no-target'); mkdirSync(dir, { recursive: true });
  const srcDir = join(dir, 'src'); mkdirSync(srcDir, { recursive: true });
  const outDir = join(dir, 'out'); mkdirSync(outDir, { recursive: true });
  const storeA = join(dir, 'store-lto');
  const storeB = join(dir, 'store-nolto');
  writeFileSync(join(srcDir, 'helper.grl'), 'module helper;\npub fn add(a: u64, b: u64) -> u64 { return a + b; }\n');
  writeFileSync(join(srcDir, 'main.grl'), 'use helper;\nfn main() { println(f"{helper::add(20, 22)}"); }\n');
  writeFileSync(join(srcDir, 'solo.grl'), 'fn main() { println("42"); }\n');
  const envA = { ...process.env, GRAIL_CACHE_DIR: storeA };
  const envB = { ...process.env, GRAIL_CACHE_DIR: storeB };
  for (const args of [
    ['check', '--no-cache', 'solo.grl'],
    ['check', '--no-cache', '--module-root', '.', 'main.grl'],
    ['build', '--no-cache', 'solo.grl', '-o', join(outDir, 'solo-dev')],
    ['build', '--no-cache', '--release', 'solo.grl', '-o', join(outDir, 'solo-rel')],
  ]) {
    const r = spawnSync(grail, args, { cwd: srcDir, env: envA, encoding: 'utf8', timeout: 120_000 });
    assert.equal(r.status, 0, `${args.join(' ')} failed: ${r.stdout}${r.stderr}`);
    assert.ok(!existsSync(join(srcDir, 'target')), `${args.join(' ')} must not create target/`);
  }
  const relNoLto = spawnSync(grail, ['build', '--no-cache', '--release', '--lto=off', 'solo.grl', '-o', join(outDir, 'solo-nolto')], { cwd: srcDir, env: envB, encoding: 'utf8', timeout: 120_000 });
  assert.equal(relNoLto.status, 0, relNoLto.stdout + relNoLto.stderr);
  assert.ok(!existsSync(join(srcDir, 'target')), 'release --lto=off -o external must not create target/');
  assert.ok(!existsSync(storeA), 'GRAIL_CACHE_DIR must not be created under --no-cache (--release)');
  assert.ok(!existsSync(storeB), 'GRAIL_CACHE_DIR must not be created under --no-cache (--release --lto=off)');
  // Default (cached) `grail check` also must not create source-side target/.
  const storeC = join(dir, 'store-check-cached');
  const envC = { ...process.env, GRAIL_CACHE_DIR: storeC };
  for (const args of [
    ['check', 'solo.grl'],
    ['check', '--module-root', '.', 'main.grl'],
  ]) {
    const r = spawnSync(grail, args, { cwd: srcDir, env: envC, encoding: 'utf8', timeout: 120_000 });
    assert.equal(r.status, 0, `${args.join(' ')} failed: ${r.stdout}${r.stderr}`);
    assert.ok(!existsSync(join(srcDir, 'target')), `${args.join(' ')} must not create target/`);
  }
  for (const bin of ['solo-dev', 'solo-rel', 'solo-nolto']) {
    const ran = spawnSync(join(outDir, bin), [], { cwd: outDir, encoding: 'utf8', timeout: 30_000 });
    assert.equal(ran.status, 0, ran.stderr);
    assert.equal(ran.stdout, '42\n');
  }
  checks++;
}
// Trial 29 C3: `rt_view_free` must never read uninitialized stack memory below a frame view
// in `fs::read` across default dev, `--fast`, and `--release` builds (checked via Valgrind when installed).
if (process.platform === 'linux' && spawnSync('which', ['valgrind'], { encoding: 'utf8' }).status === 0) {
  const dir = join(work, 't29-c3-fs-read-valgrind'); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'sample.txt'), 'hello world\n');
  writeFileSync(join(dir, 'main.grl'), 'use fs;\nfn main() -> !() {\n    data := fs::read(b"sample.txt").context("read failed")?;\n    assert(!data.is_empty());\n    println(f"{data.len()}");\n}\n');
  for (const [tag, extra] of [['dev', []], ['fast', ['--fast']], ['release', ['--release']]]) {
    const bin = join(dir, `read-${tag}`);
    const b = spawnSync(grail, ['build', '--no-cache', ...extra, 'main.grl', '-o', bin], { cwd: dir, encoding: 'utf8', timeout: 120_000 });
    assert.equal(b.status, 0, `${tag} build failed: ${b.stdout}${b.stderr}`);
    const vg = spawnSync('valgrind', ['--enable-debuginfod=no', '--track-origins=yes', '--error-exitcode=87', bin], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
    assert.equal(vg.status, 0, `${tag} valgrind failed (rc=${vg.status}):\n${vg.stdout}\n${vg.stderr}`);
    assert.equal(vg.stdout, '12\n');
  }
  checks++;
}
// Upward grail.toml discovery: project commands invoked from nested subdirectories find the
// enclosing manifest, write output under <project>/target, and rebase relative `grail add --path`.
{
  const root = join(work, 'upward-manifest');
  const app = join(root, 'app');
  const dep = join(root, 'dep');
  const sub = join(app, 'src', 'sub');
  const testsDir = join(app, 'tests');
  mkdirSync(sub, { recursive: true });
  mkdirSync(testsDir, { recursive: true });
  mkdirSync(join(dep, 'src'), { recursive: true });

  writeFileSync(join(dep, 'grail.toml'), '[package]\nname = "dep"\nversion = "0.1.0"\n\n[exports]\ndep = ["answer"]\n');
  writeFileSync(join(dep, 'src', 'dep.grl'), 'module dep;\npub fn answer() -> u64 { return 42; }\n');

  writeFileSync(join(app, 'grail.toml'), '[package]\nname = "app"\nversion = "0.1.0"\nentry = "src/main.grl"\n');
  writeFileSync(join(app, 'src', 'helper.grl'), 'module helper;\npub fn base() -> u64 { return 7; }\n');
  writeFileSync(join(app, 'src', 'main.grl'), 'use helper;\nfn main() { println(f"{helper::base()}"); }\n');
  writeFileSync(join(testsDir, 'smoke.grl'), 'use helper;\nfn main() { assert(helper::base() == 7); }\n');

  const env = { ...process.env, GRAIL_COLOR: 'never' };

  // check / build / run from src/sub
  const chk = spawnSync(grail, ['check'], { cwd: sub, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(chk.status, 0, chk.stdout + chk.stderr);
  checks++;

  const bld = spawnSync(grail, ['build'], { cwd: sub, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(bld.status, 0, bld.stdout + bld.stderr);
  assert.ok(existsSync(join(app, 'target', 'app')), 'expected binary in <root>/target/app');
  assert.ok(!existsSync(join(sub, 'target')), 'must not create target/ inside src/sub');
  checks++;

  const ran = spawnSync(grail, ['run'], { cwd: sub, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(ran.status, 0, ran.stdout + ran.stderr);
  assert.equal(ran.stdout.trim(), '7');
  checks++;

  // grail test from src/sub (discovers <root>/tests/) and grail test smoke.grl from tests/
  const tst = spawnSync(grail, ['test'], { cwd: sub, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(tst.status, 0, tst.stdout + tst.stderr);
  assert.ok(tst.stdout.includes('passed 1 failed 0'), tst.stdout + tst.stderr);
  assert.ok(!existsSync(join(sub, 'target')), 'grail test must not create target/ in src/sub');
  checks++;

  const tstOne = spawnSync(grail, ['test', 'smoke.grl'], { cwd: testsDir, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(tstOne.status, 0, tstOne.stdout + tstOne.stderr);
  assert.ok(tstOne.stdout.includes('passed 1 failed 0'), tstOne.stdout + tstOne.stderr);
  checks++;

  // grail add --path ../../../dep from app/src/sub -> writes { path = "../dep" } into app/grail.toml
  const added = spawnSync(grail, ['add', '--path', '../../../dep'], { cwd: sub, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(added.status, 0, added.stdout + added.stderr);
  const manifestAfterAdd = readFileSync(join(app, 'grail.toml'), 'utf8');
  assert.ok(manifestAfterAdd.includes('path = "../dep"'), manifestAfterAdd);
  assert.ok(existsSync(join(app, 'grail.lock')), 'expected grail.lock at project root');
  checks++;

  // grail tree & grail update from src/sub
  const tree = spawnSync(grail, ['tree'], { cwd: sub, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(tree.status, 0, tree.stdout + tree.stderr);
  assert.ok(tree.stdout.includes('dep 0.1.0'), tree.stdout + tree.stderr);
  checks++;

  // Use the added dependency from src/main.grl and run from src/sub
  writeFileSync(join(app, 'src', 'main.grl'), 'use helper;\nuse dep;\nfn main() { println(f"{helper::base() + dep::answer()}"); }\n');
  const ranDep = spawnSync(grail, ['run'], { cwd: sub, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(ranDep.status, 0, ranDep.stdout + ranDep.stderr);
  assert.equal(ranDep.stdout.trim(), '49');
  checks++;

  // grail remove dep from src/sub
  const removed = spawnSync(grail, ['remove', 'dep'], { cwd: sub, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(removed.status, 0, removed.stdout + removed.stderr);
  assert.ok(!readFileSync(join(app, 'grail.toml'), 'utf8').includes('dep ='), 'dep should be removed');
  checks++;
}
// Exercise real OS close, but deliver late failure as on a network filesystem.
// Keep the fault inside this fixture, not a failpoint in the library or runtime.
{
  const dir = join(work, 'late-close');
  mkdirSync(dir, { recursive: true });
  const source = readFileSync(join(root, 'lib/fs.grl'), 'utf8')
    .replace('module fs;', 'module late;')
    .replaceAll('host::close(fd)', 'close_late(fd)');
  writeFileSync(join(dir, 'late.grl'), source + `
fn close_late(fd: u64) -> u64 {
    host::close(fd);
    5
}
`);
  writeFileSync(join(dir, 'main.grl'), `use late;
fn main() {
    late::write("alpha.txt", "first").expect("write");
    f := late::open("alpha.txt").expect("open");
    match f.close() {
        Err(e) => println(e.path().to_text_lossy()),
        Ok(()) => panic("missing close error"),
    }
    match late::read("alpha.txt") {
        Err(e) => println(e.path().to_text_lossy()),
        Ok(_) => panic("missing read error"),
    }
}
`);
  assert.equal(run(['run', 'main.grl'], dir).stdout, 'alpha.txt\nalpha.txt\n');
  checks++;
}

// A target's symbol spelling must not change the same-stack trap verdict.
// The standard write path owns a File. The unguarded program division, by
// contrast, still needs a check even if this caller supplies a literal.
{
  const safe = join(work, 'worker-write.grl');
  const unsafe = join(work, 'worker-div.grl');
  writeFileSync(safe, `use fs;
fn worker() -> u64 {
    match fs::write_atomic(b"no-run", b"x") { Err(_) => 1, Ok(()) => 0, }
}
fn main() {
    out := task_scope(|s| s.spawn(worker).try_join());
    match out { Ok(_) => {}, Err(_) => {}, }
}
`);
  writeFileSync(unsafe, `fn calc(x: u64, d: u64) -> u64 { x / d }
$linear struct Lease { id: u64 }
fn close(x: Lease) { { id } := x; }
fn worker() -> u64 {
    owner := Lease { id: 6 };
    defer close(owner);
    calc(owner.id, 2)
}
fn main() {
    out := task_scope(|s| s.spawn(worker).try_join());
    match out { Ok(_) => {}, Err(_) => {}, }
}
`);
  for (const target of ['x86_64', 'aarch64', 'riscv64', 'macos-aarch64', 'macos-x86_64', 'windows-x86_64', 'windows-aarch64']) {
    const flags = ['check', '--no-cache', '--trap-policy=contain', '--target', target, '--deny-warnings'];
    run([...flags, safe]);
    const r = run([...flags, unsafe], work, false);
    assert.equal(r.status, 1, `${target}: ${r.stdout}${r.stderr}`);
    assert.match(r.stdout + r.stderr, /warning\[W0003\]/);
    assert.match(r.stdout + r.stderr, /check at .*\.grl:1:36/);
    checks++;
  }
}

// A provider can compile before anyone starts its function on another stack.
// A body-only edit must invalidate the launcher's decision, in both directions.
{
  const dir = join(work, 'contained-trap');
  const env = { ...process.env, GRAIL_CACHE_DIR: join(dir, 'cache') };
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'grail.toml'), '[package]\nname = "traptest"\nversion = "0.1.0"\nentry = "src/main.grl"\ntrap_policy = "contain"\n');
  writeFileSync(join(dir, 'src', 'main.grl'), `use helper;
fn main() {
    cb := helper::worker;
    outcome := task_scope(|s| s.spawn(cb).try_join());
    match outcome { Ok(_) => {}, Err(_) => {}, }
}
`);
  const provider = tail => writeFileSync(join(dir, 'src', 'helper.grl'), `module helper;
${tail.includes('leaf::') ? 'use leaf;' : ''}
$linear struct Lease { id: u64 }
fn finish(x: Lease) { { id } := x; println(f"{id}"); }
pub fn worker() -> u64 {
    lease := Lease { id: 1 };
    defer finish(lease);
    ${tail}
}
`);
  const build = (...flags) => run(['build', '--cache', ...flags], dir, false, env);
  provider('1');
  assert.equal(build().status, 0);
  provider('panic("abandon");');
  for (let retry = 0; retry < 2; retry++) {
    const rejected = build();
    assert.equal(rejected.status, 1, rejected.stdout + rejected.stderr);
    assert.match(rejected.stdout + rejected.stderr, /error\[E6203\].*linear value/);
  }
  const diag = () => JSON.parse(run(['check', '--json'], dir, false, env).stdout.trim().split('\n').at(-1)).diagnostics[0];
  const hard = diag();
  assert.equal(hard.code, 'E6203');
  assert.match(hard.file, /helper\.grl$/);
  assert.ok(hard.related.some(r => r.label.includes('linear owner')));
  // A helper in another file carries the explicit-exit bit, not an owner. The
  // worker acquires the owner. A body-only edit changes how the edge is judged.
  const leaf = body => writeFileSync(join(dir, 'src', 'leaf.grl'),
    `module leaf; pub fn fail(i: u64) -> u64 { ${body} }\n`);
  leaf('panic("indirect");');
  provider('leaf::fail(lease.id)');
  for (let retry = 0; retry < 2; retry++) {
    const rejected = build();
    assert.equal(rejected.status, 1, rejected.stdout + rejected.stderr);
    assert.match(rejected.stdout + rejected.stderr, /error\[E6203\].*linear value/);
  }
  const nested = diag();
  assert.equal(nested.code, 'E6203');
  assert.match(nested.help.join(' '), /panic at .*leaf\.grl:1:\d+/);
  leaf('[]u64[7][i]');
  const warned = build();
  assert.equal(warned.status, 0, warned.stdout + warned.stderr);
  assert.match(warned.stdout + warned.stderr, /warning\[W0003\]/);
  const denied = build('--deny-warnings');
  assert.equal(denied.status, 1, denied.stdout + denied.stderr);
  assert.match(denied.stdout + denied.stderr, /warning\[W0003\]/);
  const soft = diag();
  assert.equal(soft.code, 'W0003');
  assert.equal(soft.severity, 'warning');
  assert.match(soft.file, /helper\.grl$/);
  assert.match(soft.help.join(' '), /check at .*leaf\.grl:1:\d+/);
  assert.match(soft.help.join(' '), /`lease` is still owned/);
  // Site replay after the expression parser has left its virtual token stream.
  provider('f"番号 {lease.id + 2}".len()');
  const inner = diag();
  assert.equal(inner.code, 'W0003');
  assert.match(inner.file, /helper\.grl$/);
  assert.equal(inner.start, readFileSync(join(dir, 'src', 'helper.grl')).indexOf('+ 2'));
  assert.equal(inner.end, inner.start + 1);
  assert.match(inner.rendered, /番号/);
  provider('leaf::fail(lease.id)');
  leaf('f"value {i + 2}".len()');
  assert.match(diag().help.join(' '), /check at .*leaf\.grl:1:\d+/);
  // Plain immutable arithmetic retains the independent outer proof. A later
  // interpolation cannot use a fact about mutable d from before the first.
  provider('n := lease.id; for i in n { println(f"{n}:{i + 1:03}"); } if n != 0 { println(f"{12 / n}"); } 0');
  for (const flags of [[], ['--verify-facts']]) {
    const proved = build('--deny-warnings', ...flags);
    assert.equal(proved.status, 0, proved.stdout + proved.stderr);
  }
  provider('n := lease.id; for i in n { println(f"{i + 2}"); } 0');
  assert.equal(diag().code, 'W0003');
  writeFileSync(join(dir, 'src', 'leaf.grl'), 'module leaf; pub fn clear(d: &mut u64) -> u64 { d.* = 0; 1 }\n');
  provider('mut d := lease.id; if d != 0 { println(f"{leaf::clear(&mut d)}:{12 / d}"); } 0');
  const mutated = diag();
  assert.equal(mutated.code, 'W0003');
  assert.equal(mutated.start, readFileSync(join(dir, 'src', 'helper.grl')).indexOf('/ d'));
  provider('1');
  assert.equal(build('--deny-warnings').status, 0);
  for (const code of ['E6203', 'W0003']) assert.ok(run(['explain', code]).stdout.startsWith(`${code}: `));
  checks++;
}

// Already unwinding: a second propagation could hide the original failure.
{
  const name = join(work, 'defer-help.grl');
  writeFileSync(name, `fn g() -> u64? { return None; }
fn f() -> u64? {
    defer { x := g()?; }
    return Some(1);
}
fn main() { f(); }
`);
  const error = run(['check', name], work, false);
  assert.equal(error.status, 1);
  assert.match(error.stdout + error.stderr, /explicitly after the work block.*errdefer/);
  checks++;
}

// Compiler warnings, --deny-warnings, $deprecated (with cross-module .iface propagation), W0001
// JSON severity, explain, fmt idempotence, and docgen handling.
{
  const dir = join(work, 'deprecated-warnings');
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'grail.toml'), '[package]\nname = "deptest"\nversion = "0.1.0"\nentry = "src/main.grl"\n');
  writeFileSync(join(dir, 'src', 'legacy.grl'), [
    'module legacy;',
    '',
    '$deprecated("use fresh() instead")',
    'pub fn old_fn() -> u64 { return 10; }',
    '',
    '$deprecated',
    'pub fn bare_old<T>(x: T) -> T { return x; }',
    '',
    '$deprecated("use Modern")',
    'pub struct OldBox { pub val: u64 }',
    '',
    '$deprecated',
    'impl OldBox {',
    '    $deprecated("use value()")',
    '    pub fn get(&self) -> u64 { return self.val; }',
    '}',
    '',
    '$deprecated("use NewTrait")',
    'pub interface OldIface { fn tag(&self) -> u64; }',
    '',
    '$deprecated("use NEW_LIMIT")',
    'pub const OLD_LIMIT: u64 = 99;',
    '',
    '$deprecated("use NEW_SEED")',
    'pub static OLD_SEED: u64 = 7;',
    '',
    '$deprecated("wrapper")',
    'pub fn wrapper() -> u64 {',
    '    b := OldBox { val: old_fn() + OLD_LIMIT + OLD_SEED };',
    '    return bare_old(b.get());',
    '}',
    '',
    'pub fn fresh() -> u64 { return 1; }',
    '',
  ].join('\n'));
  writeFileSync(join(dir, 'src', 'main.grl'), [
    'use legacy;',
    'struct Item { n: u64 }',
    'impl legacy::OldIface for Item { fn tag(&self) -> u64 { return self.n; } }',
    'fn main() {',
    '    a := legacy::old_fn();',
    '    b := legacy::bare_old(2);',
    '    c := legacy::OldBox { val: 3 };',
    '    d := c.get();',
    '    e := legacy::OLD_LIMIT;',
    '    f := legacy::OLD_SEED;',
    '    g := legacy::fresh();',
    '    it := Item { n: 4 };',
    '    println(f"{a + b + d + e + f + g + it.tag()}");',
    '}',
    '',
  ].join('\n'));

  const env = { ...process.env, GRAIL_COLOR: 'never' };

  // Check succeeds with 7 W0001 warnings on stderr (and 0 warnings inside legacy.grl's wrapper).
  const chk = spawnSync(grail, ['check'], { cwd: dir, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(chk.status, 0, chk.stdout + chk.stderr);
  assert.equal(chk.stdout.trim(), 'ok');
  const wmatches = chk.stderr.match(/warning\[W0001\]:/g) ?? [];
  assert.equal(wmatches.length, 7, chk.stderr);
  assert.ok(!chk.stderr.includes('legacy.grl'), 'deprecated wrapper must not emit warnings: ' + chk.stderr);
  assert.ok(chk.stderr.includes('use of deprecated function `old_fn`: use fresh() instead'), chk.stderr);
  assert.ok(chk.stderr.includes('use of deprecated method `get`: use value()'), chk.stderr);
  checks++;

  // --deny-warnings turns warnings into exit 1.
  const denied = spawnSync(grail, ['check', '--deny-warnings'], { cwd: dir, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(denied.status, 1, denied.stdout + denied.stderr);
  assert.ok((denied.stdout + denied.stderr).includes('--deny-warnings'), denied.stdout + denied.stderr);
  checks++;

  // GRAIL_DENY_WARNINGS=1 also denies warnings.
  const envDenied = spawnSync(grail, ['check'], { cwd: dir, encoding: 'utf8', env: { ...env, GRAIL_DENY_WARNINGS: '1' }, timeout: 60_000 });
  assert.equal(envDenied.status, 1, envDenied.stdout + envDenied.stderr);
  checks++;

  // Wave 0.4: warning-module caching replays exact warnings on fast-check hit and unit hit,
  // and repeated `--deny-warnings` checks never bypass via fn-cache body-record replay (`dr_try`).
  const wCacheDir = join(dir, 'warn-cache');
  const wEnv = { ...env, GRAIL_CACHE_DIR: wCacheDir };
  const wCold = spawnSync(grail, ['check', '--cache'], { cwd: dir, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(wCold.status, 0, wCold.stdout + wCold.stderr);
  const wColdWarns = (wCold.stderr.match(/warning\[W0001\]:/g) ?? []).length;
  assert.equal(wColdWarns, 7, wCold.stderr);
  const wHit = spawnSync(grail, ['check', '--cache'], { cwd: dir, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(wHit.status, 0, wHit.stdout + wHit.stderr);
  assert.equal((wHit.stderr.match(/warning\[W0001\]:/g) ?? []).length, 7, 'fast-check cache hit must replay all 7 warnings: ' + wHit.stderr);
  assert.ok(!wHit.stderr.includes('grail: fn-cache:'), 'cached warning replay must not include stale fn-cache trace lines');
  const wDeny1 = spawnSync(grail, ['check', '--cache', '--deny-warnings'], { cwd: dir, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(wDeny1.status, 1, 'first cached --deny-warnings must fail: ' + wDeny1.stdout + wDeny1.stderr);
  const wDeny2 = spawnSync(grail, ['check', '--cache', '--deny-warnings'], { cwd: dir, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(wDeny2.status, 1, 'second cached --deny-warnings must still fail (dr_try replay): ' + wDeny2.stdout + wDeny2.stderr);
  const wEnvDeny = spawnSync(grail, ['check', '--cache'], { cwd: dir, encoding: 'utf8', env: { ...wEnv, GRAIL_DENY_WARNINGS: '1' }, timeout: 60_000 });
  assert.equal(wEnvDeny.status, 1, 'GRAIL_DENY_WARNINGS=1 with warm warning cache must fail');
  checks += 5;

  // grail run keeps stdout clean (warnings go to stderr).
  const ran = spawnSync(grail, ['run'], { cwd: dir, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(ran.status, 0, ran.stdout + ran.stderr);
  assert.equal(ran.stdout.trim(), '126');
  checks++;

  // --diagnostics-json records severity: "warning" and code: "W0001".
  const diagPath = join(dir, 'diag.jsonl');
  const jchk = spawnSync(grail, ['check', '--no-cache', '--diagnostics-json', diagPath], { cwd: dir, encoding: 'utf8', env, timeout: 60_000 });
  assert.equal(jchk.status, 0, jchk.stdout + jchk.stderr);
  const recs = readFileSync(diagPath, 'utf8').trim().split('\n').map(l => JSON.parse(l));
  assert.equal(recs.length, 7, JSON.stringify(recs));
  assert.ok(recs.every(r => r.severity === 'warning' && r.code === 'W0001'), JSON.stringify(recs));
  checks++;

  // grail explain W0001 works.
  const exp = spawnSync(grail, ['explain', 'W0001'], { cwd: dir, encoding: 'utf8', env, timeout: 30_000 });
  assert.equal(exp.status, 0, exp.stdout + exp.stderr);
  assert.ok(exp.stdout.includes('W0001: use of deprecated item'), exp.stdout);
  checks++;

  // grail fmt formats $deprecated("...") idempotently and grail doc indexes it.
  const fmted = spawnSync(grail, ['fmt', join(dir, 'src', 'legacy.grl')], { cwd: dir, encoding: 'utf8', env, timeout: 30_000 });
  assert.equal(fmted.status, 0, fmted.stdout + fmted.stderr);
  const fmtChk = spawnSync(grail, ['fmt', '--check', join(dir, 'src', 'legacy.grl')], { cwd: dir, encoding: 'utf8', env, timeout: 30_000 });
  assert.equal(fmtChk.status, 0, fmtChk.stdout + fmtChk.stderr);
  const docOut = join(dir, 'doc');
  const docd = spawnSync(grail, ['doc', '--out', docOut, join(dir, 'src')], { cwd: dir, encoding: 'utf8', env, timeout: 30_000 });
  assert.equal(docd.status, 0, docd.stdout + docd.stderr);
  const idx = readFileSync(join(docOut, 'index.json'), 'utf8');
  assert.ok(idx.includes('old_fn') && idx.includes('OldBox') && idx.includes('OldIface'), idx);
  checks++;
}
// M8.6: check and build resolve identical modules for book/examples/utf8.grl and authority.grl
// even when standalone sibling programs (`bytes.grl`, `authority.grl`) sit in the same directory.
{
  for (const ex of ['book/examples/utf8.grl', 'book/examples/authority.grl']) {
    const c = spawnSync(grail, ['check', ex], { cwd: root, encoding: 'utf8', timeout: 60_000 });
    assert.equal(c.status, 0, `check ${ex} failed\n${c.stdout}${c.stderr}`);
    const outBin = join(work, `${ex.replace(/[^a-z0-9]/gi, '_')}_bin`);
    const b = spawnSync(grail, ['build', ex, '-o', outBin], { cwd: root, encoding: 'utf8', timeout: 60_000 });
    assert.equal(b.status, 0, `build ${ex} failed\n${b.stdout}${b.stderr}`);
    checks++;
  }
}
// P1.14: missing input file gives clean error (never runtime abort), `grail check a.grl b.grl`
// checks every listed file, and cyclic `use` modules agree across every command.
{
  const p14 = join(work, 'p1_14');
  mkdirSync(p14, { recursive: true });
  writeFileSync(join(p14, 'ok_a.grl'), 'fn main() { println("a"); }\n');
  writeFileSync(join(p14, 'ok_b.grl'), 'fn main() { println("b"); }\n');
  writeFileSync(join(p14, 'bad_b.grl'), 'fn main() { x: u64 = "not_a_num"; }\n');
  writeFileSync(join(p14, 'helper.grl'), 'module helper;\npub fn ans() -> u64 { 42 }\n');
  writeFileSync(join(p14, 'uses_helper.grl'), 'use helper;\nfn main() { println(f"{helper::ans()}"); }\n');
  const missing = join(p14, 'missing.grl');
  for (const args of [['run', missing], ['run', '--check', missing], ['check', missing], ['build', missing]]) {
    const r = spawnSync(grail, args, { cwd: p14, encoding: 'utf8', timeout: 30_000 });
    assert.notEqual(r.status, 0, `grail ${args.join(' ')} must fail`);
    const out = r.stdout + r.stderr;
    assert.ok(out.includes('cannot read input file'), `expected cannot read input file for ${args.join(' ')}, got:\n${out}`);
    assert.ok(!out.includes('runtime abort'), `must not abort inside compiler for ${args.join(' ')}, got:\n${out}`);
  }
  const directMissing = spawnSync(grail, [join(p14, 'out.s'), missing], { cwd: p14, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(directMissing.status, 0);
  assert.ok(!(directMissing.stdout + directMissing.stderr).includes('runtime abort'), directMissing.stdout + directMissing.stderr);
  const chkBad = spawnSync(grail, ['check', join(p14, 'ok_a.grl'), join(p14, 'bad_b.grl')], { cwd: p14, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(chkBad.status, 0, `grail check a.grl bad.grl must report error in second file\n${chkBad.stdout}${chkBad.stderr}`);
  assert.ok((chkBad.stdout + chkBad.stderr).includes('type mismatch'), chkBad.stdout + chkBad.stderr);
  const chkBothOk = spawnSync(grail, ['check', join(p14, 'ok_a.grl'), join(p14, 'ok_b.grl')], { cwd: p14, encoding: 'utf8', timeout: 30_000 });
  assert.equal(chkBothOk.status, 0, `grail check ok_a.grl ok_b.grl failed\n${chkBothOk.stdout}${chkBothOk.stderr}`);
  const chkMod = spawnSync(grail, ['check', join(p14, 'uses_helper.grl'), join(p14, 'helper.grl')], { cwd: p14, encoding: 'utf8', timeout: 30_000 });
  assert.equal(chkMod.status, 0, `grail check uses_helper.grl helper.grl failed\n${chkMod.stdout}${chkMod.stderr}`);

  const cyc = join(p14, 'cyc');
  mkdirSync(cyc, { recursive: true });
  writeFileSync(join(cyc, 'ma.grl'), 'module ma;\nuse mb;\npub fn ping(n: u64) -> u64 { if n == 0 { 42 } else { mb::pong(n - 1) } }\n');
  writeFileSync(join(cyc, 'mb.grl'), 'module mb;\nuse ma;\npub fn pong(n: u64) -> u64 { if n == 0 { 99 } else { ma::ping(n - 1) } }\n');
  writeFileSync(join(cyc, 'main.grl'), 'use ma;\nfn main() { assert(ma::ping(4) == 42); println(f"{ma::ping(4)}"); }\n');
  const cycMain = join(cyc, 'main.grl');
  const cycOut = join(cyc, 'cyc_bin');
  const cycRel = join(cyc, 'cyc_rel');
  for (const [label, args, wantSub] of [
    ['check', ['check', cycMain], 'ok'],
    ['build', ['build', cycMain, '-o', cycOut], ''],
    ['build --release', ['build', '--release', cycMain, '-o', cycRel], ''],
    ['run', ['run', cycMain], '42'],
    ['run --check', ['run', '--check', cycMain], '42'],
    ['test', ['test', cycMain], 'passed 1'],
    ['test --check', ['test', '--check', cycMain], 'passed 1'],
  ]) {
    const r = spawnSync(grail, args, { cwd: p14, encoding: 'utf8', timeout: 60_000 });
    const out = r.stdout + r.stderr;
    assert.equal(r.status, 0, `cyclic ${label} failed:\n${out}`);
    assert.ok(!out.includes('--per-module'), `cyclic ${label} must not mention --per-module:\n${out}`);
    if (wantSub) assert.ok(out.includes(wantSub), `cyclic ${label} missing ${wantSub}:\n${out}`);
  }
  assert.equal(String(execute(cycOut, [], hostTarget).stdout).trim(), '42');
  assert.equal(String(execute(cycRel, [], hostTarget).stdout).trim(), '42');
  checks++;
}
// P1.15b: diagnostic messages, exact spans, no internal names, and borrow errors (code + both locations + help).
{
  const p15b = join(work, 'p1_15b');
  mkdirSync(p15b, { recursive: true });
  const diagChecks = [
    {
      name: 'result_no_method',
      src: 'fn f() -> u64!u64 { Ok(1) }\nfn main() { _ := f().bogus(); }\n',
      want: ['`u64!u64` has no method `bogus`', ':2:22'],
      forbid: ['Result2_1', 'has no variant'],
    },
    {
      name: 'iface_no_method',
      src: 'interface Foo { fn ok(&self) -> u64; }\nfn main() { _ := Foo::missing(); }\n',
      want: ['error[E0002]: unknown method `missing` on interface `Foo`', ':2:23'],
      forbid: ['.interface_'],
    },
    {
      name: 'e6200_derive_span',
      src: '$derive(Error)\nstruct Bad { code: u64 }\nfn mk() -> Bad!u64 { Ok(1) }\nfn main() { v := mk(); }\n',
      want: ['error[E6200]: result must be handled', ':4:24', '`v` is never handled', '= help:'],
      forbid: ['impl errs::Error'],
    },
    {
      name: 'unknown_bound_span',
      src: 'fn f<T: BogusBound>(x: T) -> T { x }\nfn main() { _ := f(1); }\n',
      want: ['unknown interface in generic bound: `BogusBound`', ':1:9'],
      forbid: [':3:1'],
    },
    {
      name: 'sync_mutex_builtin',
      src: 'use sync;\nfn main() { _ := sync::Mutex::new(1); }\n',
      want: ['`Mutex` is a built-in type, not a declaration in `sync`', ':2:24', 'write `Mutex::new(...)` directly'],
      forbid: ['unknown enum'],
    },
    {
      name: 'misspelled_variant_span',
      src: 'enum Color { Red, Green, Blue }\nfn f(c: Color) -> u64 {\n    match c {\n        Color::Red => 1,\n        Color::Gren => 2,\n        _ => 0,\n    }\n}\nfn main() { _ := f(Color::Red); }\n',
      want: ['`Color` has no variant `Gren`', ':5:16', 'did you mean `Green`?'],
      forbid: [':5:21'],
    },
    {
      name: 'borrow_conflict_both_locs',
      src: 'fn main() { mut x := 1; r := &mut x; _ := &x; println(f"{r.*}"); }\n',
      want: ['error[E0008]: borrow conflicts with active access', '`r` borrows `x` here', 'the borrow is still in use here', '= help:'],
      forbid: [],
    },
    {
      name: 'storage_ends_borrowed',
      src: 'fn main() { mut out: &u64 = &0; { x := 5; out = &x; } println(f"{out.*}"); }\n',
      want: ['error[E0008]: storage ends while borrowed', ':1:53', '`out` borrows `x` here', 'the borrow is still in use here', '= help:'],
      forbid: [],
    },
    {
      name: 'move_while_borrowed',
      src: 'fn main() { s := "hi".to_string(); r := &s; t := s; println(r.*); println(t); }\n',
      want: ['error[E0007]: move of unavailable or borrowed value', ':1:45', '`r` borrows `s` here', 'the borrow is still in use here', '= help:'],
      forbid: [],
    },
    {
      name: 'double_move_both_locs',
      src: 'fn main() { s := "hi".to_string(); a := s; b := s; println(a); println(b); }\n',
      want: ['error[E0006]:', '`s` was moved here', '= help:'],
      forbid: [],
    },
    {
      name: 'readonly_deref_write',
      src: 'fn f(x: &u64) { x.* = 2; }\nfn main() { v := 1; f(&v); }\n',
      want: ['error[E0009]: mutation through readonly reference', ':1:19', '`x` is a shared borrow declared here', '= help:'],
      forbid: [':1:26'],
    },
    {
      name: 'readonly_field_write',
      src: 'struct S { a: u64 }\nfn f(s: &S) { s.a = 2; }\nfn main() { s := S { a: 1 }; f(&s); }\n',
      want: ['error[E0009]: mutation through readonly frame', '`s` is a shared borrow declared here', '= help:'],
      forbid: [],
    },
    {
      name: 'return_local_escape',
      src: 'fn f(a: &u64) -> &u64 { x := 5; &x }\nfn main() { v := 1; _ := f(&v); }\n',
      want: ['error[E0010]: returned borrow escapes its declared input lifetime', '`x` is a local value declared here', '= help:'],
      forbid: [],
    },
    {
      name: 'return_wrong_lifetime',
      src: 'fn pick<a, b>(x: &a u64, y: &b u64) -> &a u64 { y }\nfn main() { x := 1; y := 2; _ := pick(&x, &y); }\n',
      want: ['error[E0010]: returned borrow escapes its declared input lifetime', '`y` is declared with a different input lifetime here', '= help:'],
      forbid: [],
    },
    {
      name: 'two_mut_same_call',
      src: 'fn g(a: &mut u64, b: &mut u64) { a.* = 1; b.* = 2; }\nfn main() { mut x := 0; g(&mut x, &mut x); }\n',
      want: ['error[E0008]: borrow conflicts with active access', 'the earlier borrow of `x` starts here', '= help:'],
      forbid: [],
    },
    {
      name: 'effect_code_e6221',
      src: '$no_alloc fn f() -> u64 { s := "hi".to_string(); s.len() }\nfn main() { _ := f(); }\n',
      want: ['error[E6221]:', 'performs a heap allocation'],
      forbid: [],
    },
    {
      name: 'array_len_code_e0004',
      src: 'fn main() { a: [3]u64 = [1, 2]; _ := a; }\n',
      want: ['error[E0004]:', 'this literal has 2 elements, and `[3]u64` holds 3'],
      forbid: [],
    },
    {
      name: 'removed_no_future_version',
      src: '$pure fn f() {}\nfn main() { f(); }\n',
      want: ['`$pure` was removed:'],
      forbid: ['0.10.0'],
    },
  ];
  for (const dc of diagChecks) {
    const file = join(p15b, `${dc.name}.grl`);
    writeFileSync(file, dc.src);
    const r = spawnSync(grail, ['check', file], { cwd: p15b, encoding: 'utf8', timeout: 30_000 });
    const out = r.stdout + r.stderr;
    assert.notEqual(r.status, 0, `p15b ${dc.name}: expected refusal`);
    for (const sub of dc.want) {
      assert.ok(out.includes(sub), `p15b ${dc.name}: missing ${JSON.stringify(sub)} in:\n${out}`);
    }
    for (const bad of dc.forbid) {
      assert.ok(!out.includes(bad), `p15b ${dc.name}: forbidden ${JSON.stringify(bad)} found in:\n${out}`);
    }
    checks++;
  }
}
{
  const rExp = spawnSync(grail, ['explain', 'E6221'], { cwd: work, encoding: 'utf8', timeout: 15_000 });
  assert.equal(rExp.status, 0, `explain E6221 failed: ${rExp.stdout}${rExp.stderr}`);
  assert.ok(rExp.stdout.includes('E6221: checked effect violation'), `unexpected explain E6221 output: ${rExp.stdout}`);
  checks++;
}
{
  // Phase 2 Step 2.1b (S15): importless stdlib built-in methods, selective module linking,
  // declaring+importing conflict rule, pool exception, and W0004 unused-import warning.
  const s15Dir = join(work, 'p2-s15');
  mkdirSync(s15Dir, { recursive: true });

  // 1. Minimal decoy program builds ONLY 4 modules (never scans text for method names).
  const minPkg = join(s15Dir, 'minimal');
  mkdirSync(join(minPkg, 'src'), { recursive: true });
  writeFileSync(join(minPkg, 'grail.toml'), '[package]\nname = "minpkg"\nversion = "0.1.0"\n');
  writeFileSync(join(minPkg, 'src/main.grl'), [
    'module main;',
    '// decoy: .trim() .sort() .iter() .sin() .clone()',
    'struct Decoy { v: u64 }',
    'impl Decoy { fn trim(&self) -> u64 { self.v } }',
    'fn main() {',
    '    d := Decoy { v: 7 };',
    '    s := "trim sort iter sin";',
    '    println(f"{d.trim()} {s}");',
    '}',
  ].join('\n') + '\n');
  const rMin = spawnSync(grail, ['build', '--verbose'], { cwd: minPkg, encoding: 'utf8', timeout: 60_000 });
  assert.equal(rMin.status, 0, `s15 minimal failed: ${rMin.stdout}${rMin.stderr}`);
  assert.ok(rMin.stderr.includes('(4 modules)'), `s15 minimal built extra modules:\n${rMin.stderr}`);
  assert.ok(!rMin.stderr.includes('strings') && !rMin.stderr.includes('vecs') && !rMin.stderr.includes('iter') && !rMin.stderr.includes('math'), rMin.stderr);
  checks++;

  // 2. Selective linking: only x.sin() links math and NOT strings/vecs/iter.
  const mathPkg = join(s15Dir, 'mathonly');
  mkdirSync(join(mathPkg, 'src'), { recursive: true });
  writeFileSync(join(mathPkg, 'grail.toml'), '[package]\nname = "mathpkg"\nversion = "0.1.0"\n');
  writeFileSync(join(mathPkg, 'src/main.grl'), 'module main;\nfn main() { x: f64 = 0.0; println(f"{x.sin()} {x.cos()}"); }\n');
  const rMath = spawnSync(grail, ['run', '--verbose'], { cwd: mathPkg, encoding: 'utf8', timeout: 60_000 });
  assert.equal(rMath.status, 0, `s15 math-only failed: ${rMath.stdout}${rMath.stderr}`);
  assert.equal(rMath.stdout, '0 1\n');
  assert.ok(rMath.stderr.includes('math') && !rMath.stderr.includes('strings') && !rMath.stderr.includes('vecs') && !rMath.stderr.includes('iter'), rMath.stderr);
  checks++;

  // 3. Conflict rule across declaring & importing packages (str, string, slices, vecs, numbers, options).
  const confPkg = join(s15Dir, 'conflict');
  mkdirSync(join(confPkg, 'src'), { recursive: true });
  writeFileSync(join(confPkg, 'grail.toml'), '[package]\nname = "confpkg"\nversion = "0.1.0"\n');
  writeFileSync(join(confPkg, 'src/ext.grl'), [
    'module ext;',
    'pub interface MyTrim { fn trim(&self) -> u64; }',
    'impl MyTrim for string { fn trim(&self) -> u64 { 101 } }',
    'pub interface MyTrimStr { fn trim(self) -> u64; }',
    'impl<a> MyTrimStr for &a str { fn trim(self) -> u64 { 102 } }',
    'pub interface MySlice { fn contains(self, x: &string) -> u64; }',
    'impl<a> MySlice for &a [string] { fn contains(self, x: &string) -> u64 { 201 } }',
    'pub interface MySorted { fn is_sorted(&self) -> u64; }',
    'impl MySorted for []u64 { fn is_sorted(&self) -> u64 { 202 } }',
    'pub interface MySin { fn sin(&self) -> u64; }',
    'impl MySin for f64 { fn sin(&self) -> u64 { 303 } }',
    'pub interface MyClone { fn clone(&self) -> u64; }',
    'impl MyClone for u64 { fn clone(&self) -> u64 { 404 } }',
    'pub interface MyOpt { fn unwrap_or_default(&self) -> u64; }',
    'impl MyOpt for u64? { fn unwrap_or_default(&self) -> u64 { 505 } }',
    'pub fn check_in_declaring() -> string {',
    '    s := "  hi  ";',
    '    so := "  hi  ".to_string();',
    '    v := []u64[1, 2];',
    '    vs := []string["a".to_string(), "b".to_string()];',
    '    sl: &[string] = &vs;',
    '    needle := "b".to_string();',
    '    x: f64 = 0.0;',
    '    n: u64 = 7;',
    '    o: u64? = None;',
    '    f"{s.trim()}/{MyTrimStr::trim(s)} {so.trim()}/{MyTrim::trim(&so)} {sl.contains(&needle)}/{MySlice::contains(sl, &needle)} {v.is_sorted()}/{MySorted::is_sorted(&v)} {x.sin()}/{MySin::sin(&x)} {n.clone()}/{MyClone::clone(&n)} {o.unwrap_or_default()}/{MyOpt::unwrap_or_default(&o)}"',
    '}',
  ].join('\n') + '\n');
  writeFileSync(join(confPkg, 'src/main.grl'), [
    'module main;',
    'use ext;',
    'fn main() {',
    '    s := "  hi  ";',
    '    so := "  hi  ".to_string();',
    '    v := []u64[1, 2];',
    '    vs := []string["a".to_string(), "b".to_string()];',
    '    sl: &[string] = &vs;',
    '    needle := "b".to_string();',
    '    x: f64 = 0.0;',
    '    n: u64 = 7;',
    '    o: u64? = None;',
    '    println(f"{ext::check_in_declaring()}");',
    '    println(f"{s.trim()}/{ext::MyTrimStr::trim(s)} {so.trim()}/{ext::MyTrim::trim(&so)} {sl.contains(&needle)}/{ext::MySlice::contains(sl, &needle)} {v.is_sorted()}/{ext::MySorted::is_sorted(&v)} {x.sin()}/{ext::MySin::sin(&x)} {n.clone()}/{ext::MyClone::clone(&n)} {o.unwrap_or_default()}/{ext::MyOpt::unwrap_or_default(&o)}");',
    '}',
  ].join('\n') + '\n');
  const wantConf = 'hi/102 hi/101 true/201 true/202 0/303 7/404 0/505\nhi/102 hi/101 true/201 true/202 0/303 7/404 0/505\n';
  for (const mode of [['run'], ['run', '--check']]) {
    const rConf = spawnSync(grail, mode, { cwd: confPkg, encoding: 'utf8', timeout: 60_000 });
    assert.equal(rConf.status, 0, `s15 conflict ${mode.join(' ')} failed: ${rConf.stdout}${rConf.stderr}`);
    assert.equal(rConf.stdout, wantConf);
    checks++;
  }

  // 4. W0004 unused-import warning + explain W0004 + pool exception.
  const w4Pkg = join(s15Dir, 'w0004');
  mkdirSync(join(w4Pkg, 'src'), { recursive: true });
  writeFileSync(join(w4Pkg, 'grail.toml'), '[package]\nname = "w4pkg"\nversion = "0.1.0"\n');
  writeFileSync(join(w4Pkg, 'src/main.grl'), 'module main;\nuse strings;\nfn main() { println("  ok  ".trim()); }\n');
  const rW4 = spawnSync(grail, ['check'], { cwd: w4Pkg, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rW4.status, 0);
  assert.ok((rW4.stdout + rW4.stderr).includes('warning[W0004]: unused import `strings`'), rW4.stdout + rW4.stderr);
  const rW4Deny = spawnSync(grail, ['check', '--deny-warnings'], { cwd: w4Pkg, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rW4Deny.status, 0);
  const rExpW4 = spawnSync(grail, ['explain', 'W0004'], { cwd: work, encoding: 'utf8', timeout: 15_000 });
  assert.equal(rExpW4.status, 0);
  assert.ok(rExpW4.stdout.includes('W0004: unused import'), rExpW4.stdout);
  checks += 3;
}
{
  // Phase 7.1 (.iface v31): separate-compilation cross-module linear FnOnce once_mask + local $derive(Eq) --verify.
  const p71Dir = join(work, 'p71-iface-v31');
  mkdirSync(join(p71Dir, 'src'), { recursive: true });
  writeFileSync(join(p71Dir, 'grail.toml'), '[package]\nname = "p71pkg"\nversion = "0.1.0"\n');
  writeFileSync(join(p71Dir, 'src/libm.grl'), [
    'module libm;',
    'pub fn always_call(f: FnOnce() -> u64) -> u64 { f() }',
    'pub fn maybe_drop(cond: bool, f: FnOnce() -> u64) -> u64 { if cond { return f(); } 0 }',
  ].join('\n') + '\n');
  writeFileSync(join(p71Dir, 'src/main.grl'), [
    'module main;',
    'use libm;',
    '$linear struct Tok { v: u64 }',
    'fn spend(t: Tok) -> u64 { Tok { v } := t; v }',
    'fn main() {',
    '    t := Tok { v: 7 };',
    '    println(f"{libm::always_call([move t] || spend(t))}");',
    '}',
  ].join('\n') + '\n');
  const rOk = spawnSync(grail, ['run'], { cwd: p71Dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rOk.status, 0, `p71 cross-module always_call failed: ${rOk.stdout}${rOk.stderr}`);
  assert.equal(rOk.stdout, '7\n');
  writeFileSync(join(p71Dir, 'src/main.grl'), [
    'module main;',
    'use libm;',
    '$linear struct Tok { v: u64 }',
    'fn spend(t: Tok) -> u64 { Tok { v } := t; v }',
    'fn main() {',
    '    t := Tok { v: 7 };',
    '    println(f"{libm::maybe_drop(false, [move t] || spend(t))}");',
    '}',
  ].join('\n') + '\n');
  const rBad = spawnSync(grail, ['check'], { cwd: p71Dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rBad.status, 0, 'p71 cross-module maybe_drop should fail E6202');
  assert.ok((rBad.stdout + rBad.stderr).includes('E6202'), rBad.stdout + rBad.stderr);
  const locDir = join(p71Dir, 'local-derive');
  const locIf = join(locDir, 'ifaces');
  mkdirSync(locDir, { recursive: true });
  writeFileSync(join(locDir, 'm.grl'), [
    'module m;',
    'pub fn check() -> bool {',
    '    $derive(Eq) struct LocalPt { x: u64 }',
    '    a := LocalPt { x: 1 };',
    '    b := LocalPt { x: 1 };',
    '    a == b',
    '}',
    'fn main() { println(f"{check()}"); }',
  ].join('\n') + '\n');
  const rLoc1 = spawnSync(grail, ['check', '--interface', locIf, join(locDir, 'm.grl')], { cwd: locDir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rLoc1.status, 0, `p71 local derive emit failed: ${rLoc1.stdout}${rLoc1.stderr}`);
  const rLoc2 = spawnSync(grail, ['check', '--interface', locIf, '--verify', join(locDir, 'm.grl')], { cwd: locDir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rLoc2.status, 0, `p71 local derive verify failed: ${rLoc2.stdout}${rLoc2.stderr}`);
  checks += 5;
}
{
  // Review 01a2c8cb (.iface v32): cross-module lifetime outlives bounds `fn f<a, b: a>`.
  const c8Dir = join(work, 'c8cb-iface-v32');
  mkdirSync(join(c8Dir, 'src'), { recursive: true });
  writeFileSync(join(c8Dir, 'grail.toml'), '[package]\nname = "c8pkg"\nversion = "0.1.0"\n');
  writeFileSync(join(c8Dir, 'src/outlives.grl'), [
    'module outlives;',
    'pub fn pick<a, b: a>(x: &a str, y: &b str) -> &a str { if x.len() > 1 { x } else { y } }',
    'pub fn store<a, b: a>(dst: &mut &a str, src: &b str) { dst.* = src; }',
  ].join('\n') + '\n');
  writeFileSync(join(c8Dir, 'src/main.grl'), [
    'module main;',
    'use outlives;',
    'fn main() {',
    '    s1 := "a".to_string();',
    '    s2 := "hello".to_string();',
    '    r := outlives::pick(&s1, &s2);',
    '    mut slot: &str = &s1;',
    '    outlives::store(&mut slot, &s2);',
    '    println(f"{r} {slot}");',
    '}',
  ].join('\n') + '\n');
  const rOk = spawnSync(grail, ['run'], { cwd: c8Dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rOk.status, 0, `c8cb cross-module outlives run failed: ${rOk.stdout}${rOk.stderr}`);
  assert.equal(rOk.stdout, 'hello hello\n');
  writeFileSync(join(c8Dir, 'src/main.grl'), [
    'module main;',
    'use outlives;',
    'fn main() {',
    '    s1 := "outer".to_string();',
    '    mut r: &str = &s1;',
    '    { s2 := "inner".to_string(); r = outlives::pick(&s1, &s2); }',
    '    println(r);',
    '}',
  ].join('\n') + '\n');
  const rDrop = spawnSync(grail, ['check'], { cwd: c8Dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rDrop.status, 0, 'c8cb cross-module drop of shorter b must fail E0008');
  assert.ok((rDrop.stdout + rDrop.stderr).includes('E0008'), rDrop.stdout + rDrop.stderr);
  writeFileSync(join(c8Dir, 'src/main.grl'), [
    'module main;',
    'use outlives;',
    'fn outer<a, b>(x: &a str, y: &b str) -> &a str { outlives::pick(x, y) }',
    'fn main() {}',
  ].join('\n') + '\n');
  const rOuter = spawnSync(grail, ['check'], { cwd: c8Dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rOuter.status, 0, 'c8cb cross-module caller missing b: a must fail E0010');
  assert.ok((rOuter.stdout + rOuter.stderr).includes('E0010'), rOuter.stdout + rOuter.stderr);
  checks += 4;
}
// B0.4: `$linear enum` defining-module restriction across construction, by-value match,
// and `&mut` match in every pattern position; `&` match and plain enums wrapping linear
// payloads stay legal everywhere; verified across native, LLVM (--release), MIR-LLVM,
// --check interpreter, and `.iface` separate compilation.
{
  const b04 = join(work, 'b04-linear-enum');
  mkdirSync(b04, { recursive: true });
  writeFileSync(join(b04, 'tok.grl'), [
    'module tok;',
    '$linear pub enum Ticket { Open(u64), Named { id: u64 }, Closed }',
    '$linear pub enum State { Ready, Done }',
    '$linear pub enum GenTok<T> { Val(T), Empty }',
    'pub fn open(id: u64) -> Ticket { Ticket::Open(id) }',
    'pub fn open_named(id: u64) -> Ticket { Ticket::Named { id: id } }',
    'pub fn bump(t: &mut Ticket) {',
    '    match t { .Open(x) => { x.* = x.* + 1; }, .Named { id } => { id.* = id.* + 10; }, .Closed => {} }',
    '}',
    'pub fn close(t: Ticket) -> u64 {',
    '    match t { .Open(x) => x, .Named { id } => id, .Closed => 0 }',
    '}',
    'pub fn make_state() -> State { if Some(s) := State::from_u64(0) { return s; } return State::Ready; }',
    'pub fn finish_state(s: State) -> u64 { match s { .Ready => 1, .Done => 2 } }',
    'pub fn make_gen<T>(v: T) -> GenTok<T> { GenTok::Val(v) }',
    'pub fn close_gen<T>(g: GenTok<T>, fallback: T) -> T { match g { .Val(v) => v, .Empty => fallback } }',
  ].join('\n') + '\n');

  const badCases = [
    ['ctor_qual', 'use tok;\nfn main() { t := tok::Ticket::Open(1); _ := tok::close(t); }\n', 'can only be constructed in its defining module'],
    ['ctor_dot', 'use tok;\nfn f() -> tok::Ticket { .Open(1) }\nfn main() { _ := tok::close(f()); }\n', 'can only be constructed in its defining module'],
    ['ctor_struct_var', 'use tok;\nfn main() { t := tok::Ticket::Named { id: 1 }; _ := tok::close(t); }\n', 'can only be constructed in its defining module'],
    ['ctor_from_int', 'use tok;\nfn main() { if Some(s) := tok::State::from_u64(0) { _ := tok::finish_state(s); } }\n', 'can only be constructed in its defining module'],
    ['ctor_gen', 'use tok;\nfn main() { g := tok::GenTok::Val(7); _ := tok::close_gen(g, 0); }\n', 'can only be constructed in its defining module'],
    ['match_val', 'use tok;\nfn main() { t := tok::open(1); _ := match t { .Open(x) => x, .Named { id } => id, .Closed => 0 }; }\n', 'can only be matched by value in its defining module'],
    ['if_val', 'use tok;\nfn main() { t := tok::open(1); if .Open(x) := t { println(f"{x}"); } }\n', 'can only be matched by value in its defining module'],
    ['else_val', 'use tok;\nfn main() { t := tok::open(1); .Open(x) := t else { return; }; println(f"{x}"); }\n', 'can only be matched by value in its defining module'],
    ['nested_opt_val', 'use tok;\nfn main() { o: tok::Ticket? = Some(tok::open(1)); _ := match o { Some(.Open(x)) => x, _ => 0 }; }\n', 'can only be matched by value in its defining module'],
    ['nested_tuple_val', 'use tok;\nfn main() { p := (tok::open(1), 2); _ := match p { (.Open(x), y) => x + y, _ => 0 }; }\n', 'can only be matched by value in its defining module'],
    ['match_mut', 'use tok;\nfn main() { mut t := tok::open(1); match &mut t { .Open(x) => { x.* = 9; }, _ => {} } _ := tok::close(t); }\n', 'can only be matched through `&mut` in its defining module'],
    ['param_mut', 'use tok;\nfn tamper(t: &mut tok::Ticket) { match t { .Open(x) => { x.* = 9; }, _ => {} } }\nfn main() { mut t := tok::open(1); tamper(&mut t); _ := tok::close(t); }\n', 'can only be matched through `&mut` in its defining module'],
    ['if_mut', 'use tok;\nfn main() { mut t := tok::open(1); if .Open(x) := &mut t { x.* = 9; } _ := tok::close(t); }\n', 'can only be matched through `&mut` in its defining module'],
    ['else_mut', 'use tok;\nfn main() { mut t := tok::open(1); .Open(x) := &mut t else { _ := tok::close(t); return; }; x.* = 9; _ := tok::close(t); }\n', 'can only be matched through `&mut` in its defining module'],
    ['nested_opt_mut', 'use tok;\nfn main() { mut o: tok::Ticket? = Some(tok::open(1)); match &mut o { Some(.Open(x)) => { x.* = 9; }, _ => {} } if Some(t) := o { _ := tok::close(t); } }\n', 'can only be matched through `&mut` in its defining module'],
    ['slice_mut', 'use tok;\nfn main() { mut xs := []tok::Ticket[tok::open(1)]; match &mut xs[..] { [.Open(x)] => { x.* = 9; }, _ => {} } while Some(t) := xs.pop() { _ := tok::close(t); } }\n', 'can only be matched through `&mut` in its defining module'],
    ['plain_enum_still_linear', 'use tok;\nenum Wrap { Hold(tok::Ticket), Empty }\nfn main() { w := Wrap::Hold(tok::open(1)); }\n', 'E6202'],
    ['typed_repr_linear', '$linear enum Bad: u8 { A = 0 }\nfn main() {}\n', 'cannot have a scalar integer representation'],
  ];
  for (const [name, src, want] of badCases) {
    const f = join(b04, `${name}.grl`);
    writeFileSync(f, src);
    for (const [mode, args] of [
      ['native', ['build', '--module-root', b04, '-o', join(b04, `${name}.nat`), f]],
      ['llvm', ['build', '--release', '--module-root', b04, '-o', join(b04, `${name}.llvm`), f]],
      ['mir-llvm', ['build', '--backend=mir-llvm', '--module-root', b04, '-o', join(b04, `${name}.mir`), f]],
      ['check', ['run', '--check', '--module-root', b04, f]],
    ]) {
      const r = spawnSync(grail, args, { cwd: b04, encoding: 'utf8', timeout: 30_000 });
      assert.notEqual(r.status, 0, `b04 ${name} (${mode}) must be refused`);
      assert.ok((r.stdout + r.stderr).includes(want), `b04 ${name} (${mode}) diag mismatch: ${r.stdout}${r.stderr}`);
    }
    checks++;
  }

  const goodFile = join(b04, 'good.grl');
  writeFileSync(goodFile, [
    'use tok;',
    'enum Wrap { Hold(tok::Ticket), Empty }',
    'fn inspect_ref(t: &tok::Ticket) -> u64 { match t { .Open(x) => x, .Named { id } => id, .Closed => 0 } }',
    'fn main() {',
    '    mut t := tok::open(5);',
    '    a := match &t { .Open(x) => x, _ => 0 };',
    '    b := inspect_ref(&t);',
    '    mut c := 0;',
    '    if .Open(x) := &t { c = x; }',
    '    tok::bump(&mut t);',
    '    d := match t { whole => tok::close(whole) };',
    '    mut n := tok::open_named(2);',
    '    tok::bump(&mut n);',
    '    e := tok::close(n);',
    '    s := tok::make_state();',
    '    sf := match &s { .Ready => 10, .Done => 20 };',
    '    sv := tok::finish_state(s);',
    '    g := tok::make_gen(33);',
    '    gr := match &g { .Val(v) => v, .Empty => 0 };',
    '    gv := tok::close_gen(g, 0);',
    '    mut w := Wrap::Hold(tok::open(7));',
    '    if .Hold(inner) := &mut w { tok::bump(inner); }',
    '    wv := match w { .Hold(inner) => tok::close(inner), .Empty => 0 };',
    '    mut o: tok::Ticket? = Some(tok::open(9));',
    '    mut ov := 0;',
    '    if Some(.Open(x)) := &o { ov = x; }',
    '    if Some(inner) := &mut o { tok::bump(inner); }',
    '    ov2 := match o { Some(inner) => tok::close(inner), None => 0 };',
    '    mut r: u64!tok::Ticket = Ok(tok::open(4));',
    '    if Ok(inner) := &mut r { tok::bump(inner); }',
    '    rv := match r { Ok(inner) => tok::close(inner), Err(code) => code };',
    '    println(f"{a} {b} {c} {d} {e} {sf} {sv} {gr} {gv} {wv} {ov} {ov2} {rv}");',
    '}',
  ].join('\n') + '\n');
  const wantOut = '5 5 5 6 12 10 1 33 33 8 9 10 5\n';
  for (const [mode, args] of [
    ['native', ['run', '--module-root', b04, goodFile]],
    ['llvm', ['run', '--release', '--module-root', b04, goodFile]],
    ['mir-llvm', ['run', '--backend=mir-llvm', '--module-root', b04, goodFile]],
    ['check', ['run', '--check', '--module-root', b04, goodFile]],
  ]) {
    const r = spawnSync(grail, args, { cwd: b04, encoding: 'utf8', timeout: 60_000 });
    assert.equal(r.status, 0, `b04 good (${mode}) failed: ${r.stdout}${r.stderr}`);
    assert.equal(r.stdout, wantOut, `b04 good (${mode}) output mismatch`);
    checks++;
  }
  const b04If = join(b04, 'ifaces');
  const rEmit = spawnSync(grail, ['check', '--no-entry', '--emit-interface', b04If, join(b04, 'tok.grl')], { cwd: b04, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rEmit.status, 0, `b04 emit-interface failed: ${rEmit.stdout}${rEmit.stderr}`);
  for (const name of ['ctor_qual', 'match_val', 'match_mut']) {
    const rBadIf = spawnSync(grail, ['check', '--interface', b04If, join(b04, `${name}.grl`)], { cwd: b04, encoding: 'utf8', timeout: 30_000 });
    assert.notEqual(rBadIf.status, 0, `b04 .iface ${name} must fail`);
    assert.ok((rBadIf.stdout + rBadIf.stderr).includes('defining module'), rBadIf.stdout + rBadIf.stderr);
  }
  const rGoodIf = spawnSync(grail, ['check', '--interface', b04If, goodFile], { cwd: b04, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rGoodIf.status, 0, `b04 .iface good failed: ${rGoodIf.stdout}${rGoodIf.stderr}`);
  checks += 4;
}
// Diagnostic spacing between consecutive warnings & errors, plus `--overflow=checked` help text.
{
  const hTop = spawnSync(grail, ['--help'], { encoding: 'utf8', timeout: 15_000 });
  assert.equal(hTop.status, 0, hTop.stderr);
  assert.ok(hTop.stdout.includes('[--overflow=checked]'), hTop.stdout);
  assert.ok(!hTop.stdout.includes('--overflow=wrap'), `help must not advertise rejected --overflow=wrap:\n${hTop.stdout}`);
  const hBld = spawnSync(grail, ['build', '--help'], { encoding: 'utf8', timeout: 15_000 });
  assert.equal(hBld.status, 0, hBld.stderr);
  assert.ok(hBld.stdout.includes('[--overflow=checked]'), hBld.stdout);
  assert.ok(!hBld.stdout.includes('--overflow=wrap'), `build --help must not advertise rejected --overflow=wrap:\n${hBld.stdout}`);

  const ddir = mkdtempSync(join(tmpdir(), 'grail-diag-sep-'));
  const wfile = join(ddir, 'warns.grl');
  writeFileSync(wfile, [
    'fn main() {',
    '    a := 1u64;',
    '    b := 2u64;',
    '    c := 3u64;',
    '}',
  ].join('\n') + '\n');
  const rw = spawnSync(grail, ['check', '--no-cache', wfile], { cwd: ddir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw.status, 0, `warns check failed: ${rw.stdout}${rw.stderr}`);
  const wout = rw.stdout + rw.stderr;
  const wmatches = wout.match(/warning\[/g) || [];
  assert.ok(wmatches.length >= 2, `expected >=2 warnings:\n${wout}`);
  assert.ok(wout.includes('\n\nwarning['), `expected blank line between consecutive warnings:\n${JSON.stringify(wout)}`);
  // JSON diagnostics remain valid JSON without extra blank-line corruption.
  const rwj = spawnSync(grail, ['check', '--no-cache', '--json', wfile], { cwd: ddir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rwj.status, 0, `warns --json failed: ${rwj.stdout}${rwj.stderr}`);
  const events = rwj.stdout.trim().split('\n').map(l => JSON.parse(l));
  const term = events.find(e => e.event === 'terminal');
  assert.ok(term && Array.isArray(term.diagnostics) && term.diagnostics.length >= 3, rwj.stdout);
  rmSync(ddir, { recursive: true, force: true });
  checks += 4;
}
// Trial 31 D1 & D2: f-string cross-hole diagnostic spans (text + --json) and early-exit E6202 linear owner spans.
{
  const t31dir = mkdtempSync(join(tmpdir(), 'grail-t31-diags-'));
  const reducedSrc = [
    '$c struct MiniStats {',
    '    bytes: u64,',
    '}',
    '',
    'fn main() {',
    '    mut stats: MiniStats;',
    '',
    '    println(f"{stats.bytes}");',
    '}',
  ].join('\n') + '\n';
  const directSrc = [
    '$c struct MiniStats {',
    '    bytes: u64,',
    '}',
    '',
    'fn main() {',
    '    mut stats: MiniStats;',
    '',
    '    value := stats.bytes;',
    '    println(f"{value}");',
    '}',
  ].join('\n') + '\n';
  const movedFstrSrc = [
    'fn main() {',
    '    s := "hi".to_string();',
    '    t := s;',
    '    println(f"{s}");',
    '    println(t);',
    '}',
  ].join('\n') + '\n';
  const borrowFstrSrc = [
    'fn main() {',
    '    mut x := 1;',
    '    r := &mut x;',
    '    println(f"{x}");',
    '    println(f"{r.*}");',
    '}',
  ].join('\n') + '\n';
  const leftSrc = [
    '$linear struct Token { id: u64 }',
    'fn close_tok(t: Token) { match t { Token { id: _ } => {} } }',
    'fn serve(first: Token, second: Token, stop: bool) {',
    '    if stop {',
    '        close_tok(first);',
    '        return;',
    '    }',
    '    close_tok(first);',
    '    close_tok(second);',
    '}',
    'fn main() { serve(Token { id: 1 }, Token { id: 2 }, true); }',
  ].join('\n') + '\n';
  const rightSrc = leftSrc.replace('        close_tok(first);\n        return;', '        close_tok(second);\n        return;');
  const bothSrc = leftSrc.replace('        close_tok(first);\n        return;', '        close_tok(first);\n        close_tok(second);\n        return;');

  const files = {
    reduced: [join(t31dir, 'reduced.grl'), reducedSrc],
    direct: [join(t31dir, 'direct.grl'), directSrc],
    moved: [join(t31dir, 'moved_fstr.grl'), movedFstrSrc],
    borrow: [join(t31dir, 'borrow_fstr.grl'), borrowFstrSrc],
    left: [join(t31dir, 'left.grl'), leftSrc],
    right: [join(t31dir, 'right.grl'), rightSrc],
    both: [join(t31dir, 'both.grl'), bothSrc],
  };
  for (const [, [p, s]] of Object.entries(files)) writeFileSync(p, s);

  const runJson = (p) => {
    const r = spawnSync(grail, ['check', '--no-cache', '--json', p], { cwd: t31dir, encoding: 'utf8', timeout: 30_000 });
    const events = r.stdout.trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
    const term = events.find(e => e.event === 'terminal');
    return { status: r.status, diag: term?.diagnostics?.[0], raw: r.stdout + r.stderr };
  };
  const runText = (p) => spawnSync(grail, ['check', '--no-cache', p], { cwd: t31dir, encoding: 'utf8', timeout: 30_000 });

  // D1: reduced.grl and direct.grl both point related[] at the real declaration of `stats` on line 6 ([61, 66)).
  const declStart = reducedSrc.indexOf('mut stats') + 4;
  const declEnd = declStart + 'stats'.length;
  for (const [label, [p, s]] of [['reduced', files.reduced], ['direct', files.direct]]) {
    const rt = runText(p);
    assert.equal(rt.status, 1, `${label} text should fail`);
    const out = rt.stdout + rt.stderr;
    assert.ok(out.includes('error[E0006]:'), `${label} missing E0006:\n${out}`);
    assert.ok(out.includes('6 |     mut stats: MiniStats;'), `${label} missing line 6 decl label:\n${out}`);
    assert.ok(out.includes('`stats` is declared here without an initial value'), `${label} missing decl text:\n${out}`);
    const rj = runJson(p);
    assert.equal(rj.status, 1, `${label} json should fail`);
    assert.equal(rj.diag.code, 'E0006', rj.raw);
    assert.equal(rj.diag.line, 8, `${label} primary line:\n${rj.raw}`);
    assert.equal(s.slice(rj.diag.start, rj.diag.end), 'bytes', `${label} primary slice:\n${rj.raw}`);
    assert.equal(rj.diag.related.length, 1, `${label} related len:\n${rj.raw}`);
    assert.equal(rj.diag.related[0].start, declStart, `${label} decl start:\n${rj.raw}`);
    assert.equal(rj.diag.related[0].end, declEnd, `${label} decl end:\n${rj.raw}`);
    assert.equal(s.slice(rj.diag.related[0].start, rj.diag.related[0].end), 'stats', `${label} decl slice:\n${rj.raw}`);
  }

  // D1 general: moved value and active borrow read inside f-string resolve outer-file related spans.
  const rm = runJson(files.moved[0]);
  assert.equal(rm.status, 1, rm.raw);
  assert.equal(rm.diag.code, 'E0006', rm.raw);
  assert.equal(rm.diag.line, 4, rm.raw);
  assert.equal(rm.diag.related.length, 1, rm.raw);
  assert.ok(rm.diag.related[0].label.includes('`s` was moved here'), rm.raw);
  assert.ok(rm.diag.related[0].start < movedFstrSrc.indexOf('println(f"'), `moved span must be on line 3:\n${rm.raw}`);

  const rb = runJson(files.borrow[0]);
  assert.equal(rb.status, 1, rb.raw);
  assert.equal(rb.diag.code, 'E0008', rb.raw);
  assert.equal(rb.diag.line, 4, rb.raw);
  assert.ok(rb.diag.related.some(x => x.label.includes('`r` borrows `x` here') && x.start < borrowFstrSrc.indexOf('println(f"{x}")')), rb.raw);
  assert.ok(rb.diag.related.some(x => x.label.includes('the borrow is still in use here') && x.start > borrowFstrSrc.indexOf('println(f"{x}")')), rb.raw);

  // D2: left.grl vs right.grl distinguish unconsumed `second` vs `first` at line 6 `return;` with exact related spans.
  const firstStart = leftSrc.indexOf('first: Token');
  const secondStart = leftSrc.indexOf('second: Token');
  for (const [label, p, s, wantName, wantStart] of [
    ['left', files.left[0], leftSrc, 'second', secondStart],
    ['right', files.right[0], rightSrc, 'first', firstStart],
  ]) {
    const rt = runText(p);
    assert.equal(rt.status, 1, `${label} text should fail`);
    const out = rt.stdout + rt.stderr;
    assert.ok(out.includes('error[E6202]: linear value must be consumed'), out);
    assert.ok(out.includes('6 |         return;'), `${label} should point at return:\n${out}`);
    assert.ok(out.includes('`' + wantName + '` is not consumed on this exit'), `${label} missing binding label:\n${out}`);
    assert.ok(out.includes('binding `' + wantName + '` of type `Token` holds a linear value') && out.includes('`defer`'), `${label} help:\n${out}`);
    const rj = runJson(p);
    assert.equal(rj.status, 1, rj.raw);
    assert.equal(rj.diag.code, 'E6202', rj.raw);
    assert.equal(rj.diag.line, 6, `${label} return line:\n${rj.raw}`);
    assert.equal(s.slice(rj.diag.start, rj.diag.end), 'return', `${label} primary slice:\n${rj.raw}`);
    assert.equal(rj.diag.related.length, 1, `${label} related len:\n${rj.raw}`);
    assert.equal(rj.diag.related[0].start, wantStart, `${label} param start:\n${rj.raw}`);
    assert.equal(rj.diag.related[0].end, wantStart + wantName.length, `${label} param end:\n${rj.raw}`);
    assert.equal(s.slice(rj.diag.related[0].start, rj.diag.related[0].end), wantName, `${label} param slice:\n${rj.raw}`);
  }
  const rboth = runText(files.both[0]);
  assert.equal(rboth.status, 0, `both.grl control should pass:\n${rboth.stdout}${rboth.stderr}`);

  rmSync(t31dir, { recursive: true, force: true });
  checks += 7;
}
// Trial 33 F1/F2/F3: chained result patterns, wildcard E6200 exact span on `_` (not `{` on later line), and missed result ownership.
{
  const t33dir = mkdtempSync(join(tmpdir(), 'grail-t33-pats-'));
  const wildBlockSrc = [
    'fn calc(fail: bool) -> string!u64 {',
    '    if fail { Err("oops".to_string()) } else { 42 }',
    '}',
    'fn go(fail: bool) -> u64 {',
    '    x: u64? = Some(8);',
    '    if Some(_) := x && _ := calc(fail)',
    '',
    '    { return 1; }',
    '    0',
    '}',
    'fn main() { println(f"{go(true)}"); }',
  ].join('\n') + '\n';
  const wildPath = join(t33dir, 'wild_block.grl');
  writeFileSync(wildPath, wildBlockSrc);
  const rw = spawnSync(grail, ['check', '--no-cache', wildPath], { cwd: t33dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw.status, 1, `wild_block should fail:\n${rw.stdout}${rw.stderr}`);
  const wout = rw.stdout + rw.stderr;
  assert.ok(wout.includes('error[E6200]: result must be handled'), wout);
  assert.ok(wout.includes('wild_block.grl:6:24'), `F2 should point at _ on line 6 col 24, not line 8:\n${wout}`);
  assert.ok(wout.includes('a `_` arm hides the error'), `F2 should retain wildcard-specific help:\n${wout}`);

  const rwj = spawnSync(grail, ['check', '--no-cache', '--json', wildPath], { cwd: t33dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rwj.status, 1, rwj.stdout + rwj.stderr);
  const events = rwj.stdout.trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
  const diag = events.find(e => e.event === 'terminal')?.diagnostics?.[0];
  assert.equal(diag.code, 'E6200', rwj.stdout);
  assert.equal(diag.line, 6, rwj.stdout);
  assert.equal(wildBlockSrc.slice(diag.start, diag.end), '_', rwj.stdout);

  rmSync(t33dir, { recursive: true, force: true });
  checks += 2;
}
// Trial 34 G1: E0010 stored-borrow lifetime mismatch points at `item` (not `;`), names source & destination, and gives lifetime-parameter help.
{
  const t34dir = mkdtempSync(join(tmpdir(), 'grail-t34-wb-'));
  const pushSrc = [
    'struct Bag { items: []u64 }',
    'impl Bag {',
    '    fn collect(&self, out: &mut []&u64) {',
    '        for item in &self.items {',
    '            out.push(item);',
    '        }',
    '    }',
    '}',
    'fn main() {',
    '    b := Bag { items: [7] };',
    '    mut out: []&u64 = [];',
    '    b.collect(&mut out);',
    '    assert(out.len() == 1);',
    '}',
  ].join('\n') + '\n';
  const pushPath = join(t34dir, 'push.grl');
  writeFileSync(pushPath, pushSrc);
  const rp = spawnSync(grail, ['check', '--no-cache', pushPath], { cwd: t34dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rp.status, 1, `push.grl should fail:\n${rp.stdout}${rp.stderr}`);
  const pout = rp.stdout + rp.stderr;
  assert.ok(pout.includes('error[E0010]: cannot store borrow from `self` into `out`: their lifetimes are not linked'), pout);
  assert.ok(pout.includes('push.grl:5:22'), `G1 should point at item on line 5 col 22, not semicolon 5:27:\n${pout}`);
  assert.ok(pout.includes('borrow comes from `self` here'), pout);
  assert.ok(pout.includes('`out` stores references with an independent lifetime here'), pout);
  assert.ok(pout.includes('shared lifetime parameter `<a>`'), pout);

  const rpj = spawnSync(grail, ['check', '--no-cache', '--json', pushPath], { cwd: t34dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rpj.status, 1, rpj.stdout + rpj.stderr);
  const events = rpj.stdout.trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
  const diag = events.find(e => e.event === 'terminal')?.diagnostics?.[0];
  assert.equal(diag.code, 'E0010', rpj.stdout);
  assert.equal(diag.line, 5, rpj.stdout);
  assert.equal(pushSrc.slice(diag.start, diag.end), 'item', rpj.stdout);
  assert.ok((diag.related || []).length >= 2, `G1 JSON should include source/dest related labels:\n${rpj.stdout}`);

  rmSync(t34dir, { recursive: true, force: true });
  checks += 2;
}
// Trial 36 F1 + F3: effect reports deduplicate `.proved` twins per (root, effect, rendered target)
// and qualify derived/interface impl methods as `module::Type::method` so each selects uniquely.
{
  const t36dir = mkdtempSync(join(tmpdir(), 'grail-t36-fx-'));
  const progPath = join(t36dir, 'main.grl');
  writeFileSync(progPath, [
    '$derive(Eq)',
    'struct Packet { tag: u64 }',
    '$derive(Eq)',
    'enum CodecErr { Short, BadTag }',
    '$no_alloc fn encode(out: &mut [u8]) {',
    '  if out.len() >= 5 {',
    '    out.store_u32_be(1, 42);',
    '    out.store_u32_be(2, 99);',
    '  }',
    '}',
    'fn main() {',
    '  mut buf: [16]u8 = [0; 16];',
    '  encode(&mut buf);',
    '  a := Packet { tag: 1 };',
    '  b := Packet { tag: 1 };',
    '  e1 := CodecErr::Short;',
    '  e2 := CodecErr::BadTag;',
    '  if (a == b) && !(e1 == e2) { println("ok"); }',
    '}',
  ].join('\n') + '\n');

  const repEnc = spawnSync(grail, ['check', '--no-cache', progPath, '--report', 'effects:main::encode'], { cwd: t36dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(repEnc.status, 0, repEnc.stdout + repEnc.stderr);
  const depLines = repEnc.stdout.split('\n').filter(l => l.includes('store_u32_be (inferred, not declared)'));
  assert.equal(depLines.length, 1, `F1: expected 1 deduplicated store_u32_be row, got:\n${repEnc.stdout}`);
  assert.ok(!depLines[0].includes('callers]'), `F1: single root must not inflate caller count:\n${repEnc.stdout}`);

  const repJson = spawnSync(grail, ['check', '--no-cache', progPath, '--report', 'effects:main::encode', '--json'], { cwd: t36dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(repJson.status, 0, repJson.stdout + repJson.stderr);
  const rows = JSON.parse(repJson.stdout).filter(r => r.effect === 'no_alloc' && Array.isArray(r.path) && r.path.includes('&[u8]::store_u32_be'));
  assert.equal(rows.length, 1, `F1 JSON: expected 1 deduplicated store_u32_be row, got:\n${repJson.stdout}`);

  const repAll = spawnSync(grail, ['check', '--no-cache', progPath, '--report', 'effects'], { cwd: t36dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(repAll.status, 0, repAll.stdout + repAll.stderr);
  assert.ok(repAll.stdout.includes('main::Packet::eq: computed'), `F3: missing main::Packet::eq:\n${repAll.stdout}`);
  assert.ok(repAll.stdout.includes('main::CodecErr::eq: computed'), `F3: missing main::CodecErr::eq:\n${repAll.stdout}`);

  for (const sel of ['effects:main::Packet::eq', 'effects:main::CodecErr::eq', 'effects:Packet::eq', 'effects:CodecErr::eq']) {
    const rs = spawnSync(grail, ['check', '--no-cache', progPath, '--report', sel], { cwd: t36dir, encoding: 'utf8', timeout: 30_000 });
    assert.equal(rs.status, 0, `F3: selector ${sel} failed:\n${rs.stdout}${rs.stderr}`);
  }
  rmSync(t36dir, { recursive: true, force: true });
  checks += 3;
}
// Trial 37 G1 + G2: `grail run --check` must not create `target/`, and `--report effects:panic:main::choose`
// locates the defensive typed-enum invalid-discriminant guard.
{
  const t37dir = mkdtempSync(join(tmpdir(), 'grail-t37-'));
  const purePath = join(t37dir, 'pure.grl');
  writeFileSync(purePath, 'fn main() {\n  println("pure");\n}\n');
  const rr = spawnSync(grail, ['run', '--check', purePath], { cwd: t37dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rr.status, 0, rr.stdout + rr.stderr);
  assert.equal(rr.stdout.trim(), 'pure');
  assert.equal(existsSync(join(t37dir, 'target')), false, 'G1: `grail run --check` must not create target/');

  const guardPath = join(t37dir, 'guard.grl');
  writeFileSync(guardPath, 'enum Mode: u8 { Off = 0, On = 1 }\nfn choose(m: Mode) -> u64 {\n  match m {\n    .Off => 0,\n    .On => 1,\n  }\n}\nfn main() { assert(choose(.On) == 1); }\n');
  const rg = spawnSync(grail, ['check', '--no-cache', guardPath, '--report', 'effects:panic:main::choose'], { cwd: t37dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rg.status, 0, rg.stdout + rg.stderr);
  assert.ok(rg.stdout.includes('rt_abort'), `G2: expected rt_abort in panic report:\n${rg.stdout}`);
  rmSync(t37dir, { recursive: true, force: true });
  checks += 2;
}
// Trial 38 C3 + Z1 + Z2: release cast trap points to the cast line (not an earlier statement),
// byte-slice `if` literal assignment has no panic effect, and `--report checks` names scope cleanly.
{
  const t38dir = mkdtempSync(join(tmpdir(), 'grail-t38-'));
  const castPath = join(t38dir, 'cast.grl');
  writeFileSync(castPath, 'fn byte(x: u64) -> u8 {\n    x.u8()\n}\nfn main() {\n    println("before");\n    n := byte(256);\n    println(f"{n}");\n}\n');
  const devBin = join(t38dir, 'cast-dev');
  const bd = spawnSync(grail, ['build', '--no-cache', castPath, '-o', devBin], { cwd: t38dir, encoding: 'utf8', timeout: 120_000 });
  assert.equal(bd.status, 0, bd.stdout + bd.stderr);
  const rd = execute(devBin, []);
  assert.notEqual(rd.status, 0, 'C3 dev cast trap must exit nonzero');
  assert.ok(String(rd.stderr).includes('cast.grl:2:5'), `C3 dev trap must point to cast.grl:2:5:\n${rd.stderr}`);
  if (spawnSync('clang', ['--version']).status === 0) {
    const relBin = join(t38dir, 'cast-rel');
    const br = spawnSync(grail, ['build', '--no-cache', '--release', castPath, '-o', relBin], { cwd: t38dir, encoding: 'utf8', timeout: 300_000 });
    assert.equal(br.status, 0, br.stdout + br.stderr);
    const rr = execute(relBin, []);
    assert.notEqual(rr.status, 0, 'C3 release cast trap must exit nonzero');
    assert.ok(String(rr.stderr).includes('cast.grl:2:5'), `C3 release trap must point to cast.grl:2:5:\n${rr.stderr}`);
    assert.ok(!String(rr.stderr).includes('cast.grl:5:'), `C3 release trap must not blame line 5:\n${rr.stderr}`);
  }

  const flagPath = join(t38dir, 'flag.grl');
  writeFileSync(flagPath, '$no_alloc fn put(out: &mut [u8], ok: bool) {\n    if out.len() == 0 { return; }\n    out[0] = if ok { 1 } else { 0 };\n}\nfn main() {\n    mut buf: [1]u8 = [0];\n    put(&mut buf, true);\n}\n');
  const rf = spawnSync(grail, ['check', '--no-cache', flagPath, '--report', 'effects:main::put'], { cwd: t38dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rf.status, 0, rf.stdout + rf.stderr);
  assert.ok(rf.stdout.includes('no inferred dependencies found') && rf.stdout.includes('main::put: computed alloc 0 panic 0'), `Z1: put must report panic 0:\n${rf.stdout}`);

  const emptyPath = join(t38dir, 'empty.grl');
  writeFileSync(emptyPath, 'fn main() {}\n');
  const cd = spawnSync(grail, ['build', '--no-cache', emptyPath, '--report', 'checks', '-o', join(t38dir, 'empty-dev')], { cwd: t38dir, encoding: 'utf8', timeout: 120_000 });
  assert.equal(cd.status, 0, cd.stdout + cd.stderr);
  assert.ok(cd.stdout.includes('checks left in all included functions:') && cd.stdout.includes('(0 in program modules,'), `Z2 dev heading must distinguish program vs library/runtime:\n${cd.stdout}`);
  if (spawnSync('clang', ['--version']).status === 0) {
    const cr = spawnSync(grail, ['build', '--no-cache', '--release', emptyPath, '--report', 'checks', '-o', join(t38dir, 'empty-rel')], { cwd: t38dir, encoding: 'utf8', timeout: 300_000 });
    assert.equal(cr.status, 0, cr.stdout + cr.stderr);
    assert.ok(cr.stdout.includes('checks left in all included functions after optimisation (release):') && cr.stdout.includes('(0 in program modules,'), `Z2 release heading must distinguish program vs library/runtime:\n${cr.stdout}`);
  }
  // Trial 41 L1 + P1: locally validated Kind::from_u8 exhaustive match has panic 0,
  // while parameter match keeps defensive rt_abort; 2-param generic constructor help shows 2 slots.
  const l1Path = join(t38dir, 'l1.grl');
  writeFileSync(l1Path, 'enum Kind: u8 { Ping = 1, Data = 2, Ack = 3 }\n$no_alloc $no_panic fn dec(raw: u8) -> u64 {\n    k := Kind::from_u8(raw) ?? return 0;\n    match k { .Ping => 1, .Data => 2, .Ack => 3 }\n}\nfn main() { assert(dec(2) == 2); }\n');
  const rl1 = spawnSync(grail, ['check', '--no-cache', l1Path, '--report', 'effects:main::dec'], { cwd: t38dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rl1.status, 0, rl1.stdout + rl1.stderr);
  assert.ok(rl1.stdout.includes('main::dec: computed alloc 0 panic 0'), `L1: dec must report panic 0:\n${rl1.stdout}`);

  const p1Path = join(t38dir, 'p1.grl');
  writeFileSync(p1Path, 'struct BTree<K, V> { ks: []K, vs: []V }\nimpl<K, V> BTree<K, V> { fn new() -> BTree<K, V> { BTree { ks: [], vs: [] } } }\nfn main() { _ := BTree::new(); }\n');
  const rp1 = spawnSync(grail, ['check', '--no-cache', p1Path], { cwd: t38dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rp1.status, 0);
  assert.ok((rp1.stdout + rp1.stderr).includes('BTree<T1, T2>::new(...)'), `P1: expected 2-param help:\n${rp1.stdout}${rp1.stderr}`);

  // Trial 42 L1 + P1: typed Result `?` & `.ok_or(...)?` preserve `$no_panic` (`panic 0`),
  // and E6221 tells users to temporarily remove `$no_panic` before running `--report checks` / `--report effects`.
  const t42l1Path = join(t38dir, 't42_l1.grl');
  writeFileSync(t42l1Path, 'enum CodecErr { BadKind(u8) }\nenum Kind: u8 { Ping = 1, Data = 2, Ack = 3 }\n$no_alloc $no_panic fn dec(raw: u8) -> CodecErr!u64 {\n    k := Kind::from_u8(raw).ok_or(CodecErr::BadKind(raw))?;\n    match k { .Ping => 1, .Data => 2, .Ack => 3 }\n}\nfn main() { assert((dec(2) ?? 0) == 2); }\n');
  const rt42l1 = spawnSync(grail, ['check', '--no-cache', t42l1Path, '--report', 'effects:main::dec'], { cwd: t38dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt42l1.status, 0, rt42l1.stdout + rt42l1.stderr);
  assert.ok(rt42l1.stdout.includes('main::dec: computed alloc 0 panic 0'), `T42 L1: dec with ok_or? must report panic 0:\n${rt42l1.stdout}`);

  const t42p1Path = join(t38dir, 't42_p1.grl');
  writeFileSync(t42p1Path, '$no_panic fn boom(x: u64) -> u64 { assert(x > 0); x }\nfn main() { _ := boom(1); }\n');
  const rt42p1 = spawnSync(grail, ['check', '--no-cache', t42p1Path], { cwd: t38dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rt42p1.status, 0);
  const p1txt = rt42p1.stdout + rt42p1.stderr;
  assert.ok(p1txt.includes('temporarily remove `$no_panic` and run `grail build --report checks`') && p1txt.includes('--report effects:panic:boom'), `T42 P1: E6221 must explain temporary $no_panic removal for --report checks/effects:\n${p1txt}`);

  // Trial 43 M1: E0004 spells borrowed views with source-level `&` (`&str`, `&[u8]`, `[]&str`, `[]&[u8]`, `(&str)?`, `(&[u8])?`).
  const t43m1a = join(t38dir, 't43_m1a.grl');
  writeFileSync(t43m1a, 'fn main() { bytes := []u8[65, 10, 66]; parts: []&str = bytes.lines(); assert(parts.len() == 2); }\n');
  const rm1a = spawnSync(grail, ['check', '--no-cache', t43m1a], { cwd: t38dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rm1a.status, 0);
  assert.ok((rm1a.stdout + rm1a.stderr).includes('expected `[]&str`, found `[]&[u8]`'), `T43 M1a:\n${rm1a.stdout}${rm1a.stderr}`);

  const t43m1b = join(t38dir, 't43_m1b.grl');
  writeFileSync(t43m1b, 'fn main() { bytes := []u8[65]; opt: (&str)? = Some(bytes[..]); _ := opt; }\n');
  const rm1b = spawnSync(grail, ['check', '--no-cache', t43m1b], { cwd: t38dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rm1b.status, 0);
  assert.ok((rm1b.stdout + rm1b.stderr).includes('expected `(&str)?`, found `(&[u8])?`'), `T43 M1b:\n${rm1b.stdout}${rm1b.stderr}`);

  // Trial 44 G1 + G2: --diagnostics-json must refuse .grl/manifest/input-aliasing paths and never
  // truncate files before input/project lookup succeeds; --help distinguishes INPUT.grl vs OUT.jsonl.
  const t44dir = mkdtempSync(join(tmpdir(), 'grail-t44-'));
  const disp = join(t44dir, 'disposable.grl');
  const origSrc = 'fn main() {}\n';
  writeFileSync(disp, origSrc);
  const rg1a = spawnSync(grail, ['check', '--diagnostics-json', disp], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rg1a.status, 0);
  assert.equal(readFileSync(disp, 'utf8'), origSrc, 'T44 G1a: disposable.grl must not be truncated');
  assert.ok((rg1a.stdout + rg1a.stderr).includes('refuses a .grl source path'), `T44 G1a message:\n${rg1a.stdout}${rg1a.stderr}`);

  const alias = join(t44dir, 'alias.grl');
  writeFileSync(alias, origSrc);
  const rg1b = spawnSync(grail, ['check', alias, '--diagnostics-json', alias], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rg1b.status, 0);
  assert.equal(readFileSync(alias, 'utf8'), origSrc, 'T44 G1b: alias.grl must not be overwritten');

  const sentinel = join(t44dir, 'untouched.jsonl');
  writeFileSync(sentinel, 'KEEP-ME\n');
  const rg1c = spawnSync(grail, ['check', '--diagnostics-json', sentinel], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rg1c.status, 0);
  assert.equal(readFileSync(sentinel, 'utf8'), 'KEEP-ME\n', 'T44 G1c: missing grail.toml must not truncate existing output file');

  const rg1d = spawnSync(grail, ['build', '--diagnostics-json', disp], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rg1d.status, 0);
  assert.equal(readFileSync(disp, 'utf8'), origSrc, 'T44 G1d: build --diagnostics-json must not truncate .grl');

  const goodOut = join(t44dir, 'diag.jsonl');
  const rg1e = spawnSync(grail, ['check', '--no-cache', disp, '--diagnostics-json', goodOut], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rg1e.status, 0, `T44 G1e separate path failed:\n${rg1e.stdout}${rg1e.stderr}`);
  assert.equal(readFileSync(disp, 'utf8'), origSrc);
  assert.equal(readFileSync(goodOut, 'utf8'), '');

  const rhelp = spawnSync(grail, ['--help'], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rhelp.status, 0);
  assert.ok(rhelp.stdout.includes('[INPUT.grl] --diagnostics-json OUT.jsonl') && rhelp.stdout.includes('replaces OUT.jsonl'), `T44 G2 --help:\n${rhelp.stdout}`);

  // Trial 44 G5: passing moved owner as &mut points at the moved binding with E0006 + moved here.
  const g5Path = join(t44dir, 'g5_mut.grl');
  writeFileSync(g5Path, 'fn take(x: []u8) { assert(x.len() == 1); }\nfn inspect(v: &mut []u8) { v.push(2); }\nfn main() {\n    mut bytes := []u8[1];\n    take(bytes);\n    inspect(&mut bytes);\n}\n');
  const rg5 = spawnSync(grail, ['check', '--no-cache', g5Path], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rg5.status, 0);
  const g5txt = rg5.stdout + rg5.stderr;
  assert.ok(g5txt.includes('E0006') && g5txt.includes('moved here') && !g5txt.includes('E0008') && g5txt.includes(':6:18'), `T44 G5 diagnostic:\n${g5txt}`);

  // Trial 44 G6: refinement failure in dev, --release, and --release --lto=off reports the call line (6:5), not line 2:5.
  const shiftPath = join(t44dir, 'shift.grl');
  writeFileSync(shiftPath, 'fn main() {\n    buf := b"1234";\n    // blank space\n\n\n    v := buf.load_u32_be(1);\n    println(f"{v}");\n}\n');
  for (const [tag, extra] of [['dev', []], ['rel', ['--release']], ['rel-nolto', ['--release', '--lto=off']]]) {
    const bin = join(t44dir, `shift_${tag}`);
    const b = spawnSync(grail, ['build', '--no-cache', ...extra, shiftPath, '-o', bin], { cwd: t44dir, encoding: 'utf8', timeout: 60_000 });
    assert.equal(b.status, 0, `T44 G6 build ${tag} failed:\n${b.stdout}${b.stderr}`);
    const r = spawnSync(bin, [], { cwd: t44dir, encoding: 'utf8', timeout: 15_000 });
    assert.notEqual(r.status, 0, `T44 G6 run ${tag} unexpectedly exited 0`);
    const out = r.stdout + r.stderr;
    assert.ok(out.includes('shift.grl:6:5') && !out.includes('shift.grl:2:5'), `T44 G6 ${tag} wrong site:\n${out}`);
  }
  const shiftUser = join(t44dir, 'shift_user.grl');
  writeFileSync(shiftUser, 'fn zero() -> u64 { 0 }\nfn check_pos(x: u64) -> u64 requires x > 0 { x }\nfn main() {\n    a := check_pos(1);\n    assert(a == 1);\n\n\n    b := check_pos(zero());\n    println(f"{b}");\n}\n');
  const ubin = join(t44dir, 'shift_user_rel');
  const bu = spawnSync(grail, ['build', '--no-cache', '--release', shiftUser, '-o', ubin], { cwd: t44dir, encoding: 'utf8', timeout: 60_000 });
  assert.equal(bu.status, 0, `T44 G6 user build failed:\n${bu.stdout}${bu.stderr}`);
  const ru = spawnSync(ubin, [], { cwd: t44dir, encoding: 'utf8', timeout: 15_000 });
  assert.notEqual(ru.status, 0);
  assert.ok((ru.stdout + ru.stderr).includes('shift_user.grl:8:5') && !(ru.stdout + ru.stderr).includes('shift_user.grl:4:5'), `T44 G6 user wrong site:\n${ru.stdout}${ru.stderr}`);

  // Trial 45 soundness: `mut out: [2]u8; out[..].store_u16_be(...)` marks `out` mutated (0 W0006 warnings under --deny-warnings),
  // while immutable `out: [2]u8`, `b"ab"[..]`, and `s: &[u8]` are rejected.
  const t45mut = join(t44dir, 't45_mut_ok.grl');
  writeFileSync(t45mut, 'fn main() {\n    mut out: [2]u8 = [0; 2];\n    out[..].store_u16_be(0, 0x5678);\n    assert(out[0] == 86 && out[1] == 120);\n}\n');
  const rt45ok = spawnSync(grail, ['check', '--no-cache', '--deny-warnings', t45mut], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt45ok.status, 0, `T45 mut out[..].store_u16_be should pass --deny-warnings:\n${rt45ok.stdout}${rt45ok.stderr}`);
  const t45imm = join(t44dir, 't45_imm_bad.grl');
  writeFileSync(t45imm, 'fn main() {\n    out: [2]u8 = [0; 2];\n    out[..].store_u16_be(0, 0x5678);\n}\n');
  const rt45bad = spawnSync(grail, ['check', '--no-cache', t45imm], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rt45bad.status, 0, 'T45 immutable out[..].store_u16_be must be rejected');
  assert.ok((rt45bad.stdout + rt45bad.stderr).includes('E0005'), `T45 imm diagnostic:\n${rt45bad.stdout}${rt45bad.stderr}`);

  // Trial 48 PM-1: short closure assert fmt --check + check --deny-warnings + value-expr diagnostic
  const t48ok = join(t44dir, 't48_short_assert.grl');
  writeFileSync(t48ok, 'fn visit<F: Fn(u64, &str)>(f: F) {\n    f(42, "ok");\n}\n\nfn main() {\n    task_scope(|sc| {\n        sc.spawn(|| assert(true));\n    });\n    visit(|k, v| assert(k == 42 && v == "ok"));\n}\n');
  const rt48fmt = spawnSync(grail, ['fmt', '--check', t48ok], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt48fmt.status, 0, `T48 short closure assert fmt --check:\n${rt48fmt.stdout}${rt48fmt.stderr}`);
  const rt48chk = spawnSync(grail, ['check', '--no-cache', '--deny-warnings', t48ok], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt48chk.status, 0, `T48 short closure assert check:\n${rt48chk.stdout}${rt48chk.stderr}`);
  const t48bad = join(t44dir, 't48_val_assert.grl');
  writeFileSync(t48bad, 'fn main() {\n    _ := 1 + assert(true);\n}\n');
  const rt48bad = spawnSync(grail, ['check', '--no-cache', t48bad], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rt48bad.status, 0, 'T48 value-expr assert must be rejected');
  assert.ok((rt48bad.stdout + rt48bad.stderr).includes('`assert` is a statement'), `T48 value-expr diagnostic:\n${rt48bad.stdout}${rt48bad.stderr}`);

  // Trial 49 regressions: P1 accurate E0006 clone help + L1 zero-W0003 byte/string helpers under --trap-policy=contain
  const t49p1 = join(t44dir, 't49_p1.grl');
  writeFileSync(t49p1, [
    '$derive(Eq)',
    'struct Packet { id: u32, payload: []u8 }',
    'fn take(p: Packet) -> u32 { p.id }',
    'fn main() {',
    '    yes := Packet { id: 1u32, payload: []u8[1] };',
    '    _ := take(yes);',
    '    println(f"{yes.id}");',
    '}',
    '',
  ].join('\n'));
  const rt49p1 = spawnSync(grail, ['check', '--no-cache', t49p1], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.notEqual(rt49p1.status, 0, 'T49 P1 moved non-Clone Packet must fail');
  const t49p1out = rt49p1.stdout + rt49p1.stderr;
  assert.ok(t49p1out.includes('add `$derive(Clone)` to `Packet`'), `T49 P1 should suggest derive(Clone):\n${t49p1out}`);
  assert.ok(!t49p1out.includes('yes.clone()'), `T49 P1 must not suggest yes.clone() for non-Clone Packet:\n${t49p1out}`);

  const t49l1 = join(t44dir, 't49_l1.grl');
  writeFileSync(t49l1, [
    '$linear struct Tok { x: u64 }',
    'fn drop_tok(t: Tok) { Tok { x } := t; _ := x; }',
    'fn worker(t: Tok, head: &[u8]) {',
    '    mut buf := []u8[1, 2, 3, 4];',
    '    _ := head.split_once(b"\r\n");',
    '    for field in head.lines() { _ := field.split_once(b":"); }',
    '    _ := head.split(b":");',
    '    _ := head.split_byte(b\':\');',
    '    _ := head.split_whitespace();',
    '    _ := head.trim();',
    '    _ := head.strip_prefix(b"GET ");',
    '    _ := head.strip_suffix(b" HTTP/1.1");',
    '    _ := head.find(b"\r\n");',
    '    _ := head.find_byte(0, b\'\n\');',
    '    _ := head.starts_with(b"GET");',
    '    _ := head.ends_with(b"1.1");',
    '    _ := head.to_lower();',
    '    _ := head.to_upper();',
    '    _ := b"12345".parse_u64();',
    '    _ := b"-42".parse_i64();',
    '    _ := "a:b".split_once(":");',
    '    _ := "a\nb".lines();',
    '    _ := " a ".trim();',
    '    _ := "ab".strip_prefix("a");',
    '    _ := "ab".strip_suffix("b");',
    '    _ := head.get(0..2);',
    '    _ := buf.get_mut(1..3);',
    '    drop_tok(t);',
    '}',
    'fn main() {',
    '    task_scope(|s| {',
    '        s.spawn(|| worker(Tok { x: 1 }, b"GET / HTTP/1.1\r\nHost: x\r\n"));',
    '    });',
    '}',
    '',
  ].join('\n'));
  const rt49l1 = spawnSync(grail, ['check', '--no-cache', '--trap-policy=contain', '--deny-warnings', t49l1], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt49l1.status, 0, `T49 L1 contain --deny-warnings must pass with 0 W0003 warnings:\n${rt49l1.stdout}${rt49l1.stderr}`);

  // T53 D2: --help, build --help, and check --help advertise --fast, --strict-refinements, and related flags.
  for (const hargs of [['--help'], ['build', '--help'], ['check', '--help']]) {
    const rh = spawnSync(grail, hargs, { cwd: t44dir, encoding: 'utf8', timeout: 15_000 });
    assert.equal(rh.status, 0, `T53 D2 ${hargs.join(' ')} exit 0`);
    for (const tok of ['--fast|-O0', '--strict-refinements', '--deny-ambient-host', '--trap-policy=abort|contain', '--shared|--staticlib', '--report checks', '--trace-reads OUT']) {
      assert.ok(rh.stdout.includes(tok), `T53 D2 ${hargs.join(' ')} missing ${tok}:\n${rh.stdout}`);
    }
  }

  // T53 P1: E0020 and unsafe-operation spans point at the offending call/method, not trailing `;` or `}`.
  const firstDiag = (stdout) => {
    for (const l of stdout.trim().split('\n')) {
      if (!l.trim()) continue;
      const obj = JSON.parse(l);
      if (obj.event === 'diagnostic') return obj;
      if (obj.diagnostics && obj.diagnostics.length > 0) return obj.diagnostics[0];
    }
    throw new Error(`no diagnostic found in:\n${stdout}`);
  };

  const t53Tail = join(t44dir, 't53_tail.grl');
  writeFileSync(t53Tail, [
    'extern "C" lib "m" fn fabs(x: f64) -> f64;',
    'fn mag(x: f64) -> f64 {',
    '    fabs(x)',
    '}',
    'fn main() {}',
    '',
  ].join('\n'));
  const rt53Tail = spawnSync(grail, ['check', '--no-cache', '--json', t53Tail], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt53Tail.status, 1, 'T53 P1 tail must fail');
  const dt53Tail = firstDiag(rt53Tail.stdout);
  assert.equal(dt53Tail.code, 'E0020', `T53 dt53Tail code: ${JSON.stringify(dt53Tail)}`);
  assert.equal(dt53Tail.line, 3, `T53 P1 tail line: ${JSON.stringify(dt53Tail)}`);
  assert.equal(dt53Tail.col, 5, `T53 P1 tail col: ${JSON.stringify(dt53Tail)}`);
  assert.equal(dt53Tail.col_end, 9, `T53 P1 tail col_end: ${JSON.stringify(dt53Tail)}`);

  const t53Multi = join(t44dir, 't53_multi.grl');
  writeFileSync(t53Multi, [
    'extern "C" lib "m" fn fabs(x: f64) -> f64;',
    'fn mag(x: f64) -> f64 {',
    '    fabs(x)',
    '    // trailing comment',
    '',
    '}',
    'fn main() {}',
    '',
  ].join('\n'));
  const rt53Multi = spawnSync(grail, ['check', '--no-cache', '--json', t53Multi], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt53Multi.status, 1, 'T53 P1 multi must fail');
  const dt53Multi = firstDiag(rt53Multi.stdout);
  assert.equal(dt53Multi.code, 'E0020', `T53 dt53Multi code: ${JSON.stringify(dt53Multi)}`);
  assert.equal(dt53Multi.line, 3, `T53 P1 multi line: ${JSON.stringify(dt53Multi)}`);
  assert.equal(dt53Multi.col, 5, `T53 P1 multi col: ${JSON.stringify(dt53Multi)}`);
  assert.equal(dt53Multi.col_end, 9, `T53 P1 multi col_end: ${JSON.stringify(dt53Multi)}`);

  const t53Bind = join(t44dir, 't53_bind.grl');
  writeFileSync(t53Bind, [
    'extern "C" lib "m" fn fabs(x: f64) -> f64;',
    'fn mag(x: f64) -> f64 {',
    '    y := fabs(x);',
    '    y',
    '}',
    'fn main() {}',
    '',
  ].join('\n'));
  const rt53Bind = spawnSync(grail, ['check', '--no-cache', '--json', t53Bind], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt53Bind.status, 1, 'T53 P1 bind must fail');
  const dt53Bind = firstDiag(rt53Bind.stdout);
  assert.equal(dt53Bind.code, 'E0020', `T53 dt53Bind code: ${JSON.stringify(dt53Bind)}`);
  assert.equal(dt53Bind.line, 3, `T53 P1 bind line: ${JSON.stringify(dt53Bind)}`);
  assert.equal(dt53Bind.col, 10, `T53 P1 bind col: ${JSON.stringify(dt53Bind)}`);
  assert.equal(dt53Bind.col_end, 14, `T53 P1 bind col_end: ${JSON.stringify(dt53Bind)}`);

  const t53Method = join(t44dir, 't53_method.grl');
  writeFileSync(t53Method, [
    'fn bad(b: &[u8]) -> &str {',
    '    b.to_str_unchecked()',
    '}',
    'fn main() {}',
    '',
  ].join('\n'));
  const rt53Method = spawnSync(grail, ['check', '--no-cache', '--json', t53Method], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt53Method.status, 1, 'T53 P1 method must fail');
  const dt53Method = firstDiag(rt53Method.stdout);
  assert.equal(dt53Method.code, 'E0020', `T53 dt53Method code: ${JSON.stringify(dt53Method)}`);
  assert.equal(dt53Method.line, 2, `T53 P1 method line: ${JSON.stringify(dt53Method)}`);
  assert.equal(dt53Method.col, 7, `T53 P1 method col: ${JSON.stringify(dt53Method)}`);

  const t53Deref = join(t44dir, 't53_deref.grl');
  writeFileSync(t53Deref, [
    'fn bad(p: *u64) -> u64 {',
    '    p.*',
    '    // gap',
    '',
    '}',
    'fn main() {}',
    '',
  ].join('\n'));
  const rt53Deref = spawnSync(grail, ['check', '--no-cache', '--json', t53Deref], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt53Deref.status, 1, 'T53 P1 deref must fail');
  const dt53Deref = firstDiag(rt53Deref.stdout);
  assert.equal(dt53Deref.code, 'E0020', `T53 dt53Deref code: ${JSON.stringify(dt53Deref)}`);
  assert.equal(dt53Deref.line, 2, `T53 P1 deref line: ${JSON.stringify(dt53Deref)}`);

  const t53Cptr = join(t44dir, 't53_cptr.grl');
  writeFileSync(t53Cptr, [
    'fn bad(b: &[u8]) -> CPtr {',
    '    b.cptr()',
    '}',
    'fn main() {}',
    '',
  ].join('\n'));
  const rt53Cptr = spawnSync(grail, ['check', '--no-cache', '--json', t53Cptr], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt53Cptr.status, 1, 'T53 P1 cptr must fail');
  const dt53Cptr = firstDiag(rt53Cptr.stdout);
  assert.equal(dt53Cptr.code, 'E0020', `T53 dt53Cptr code: ${JSON.stringify(dt53Cptr)}`);
  assert.equal(dt53Cptr.line, 2, `T53 P1 cptr line: ${JSON.stringify(dt53Cptr)}`);
  assert.equal(dt53Cptr.col, 7, `T53 P1 cptr col: ${JSON.stringify(dt53Cptr)}`);

  const t53Alloc = join(t44dir, 't53_alloc.grl');
  writeFileSync(t53Alloc, [
    'fn bad() -> *mut u64 {',
    '    alloc(u64, 4)',
    '}',
    'fn main() {}',
    '',
  ].join('\n'));
  const rt53Alloc = spawnSync(grail, ['check', '--no-cache', '--json', t53Alloc], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt53Alloc.status, 1, 'T53 P1 alloc must fail');
  const dt53Alloc = firstDiag(rt53Alloc.stdout);
  assert.equal(dt53Alloc.code, 'E0020', `T53 dt53Alloc code: ${JSON.stringify(dt53Alloc)}`);
  assert.equal(dt53Alloc.line, 2, `T53 P1 alloc line: ${JSON.stringify(dt53Alloc)}`);
  assert.equal(dt53Alloc.col, 5, `T53 P1 alloc col: ${JSON.stringify(dt53Alloc)}`);

  // T53 D4: total, portable $safe extern "C" lib "m" fn fabs(x: f64) -> f64 compiles and runs cleanly.
  const t53Safe = join(t44dir, 't53_safe.grl');
  const t53SafeBin = join(t44dir, 't53_safe');
  writeFileSync(t53Safe, [
    '$safe extern "C" lib "m" fn fabs(x: f64) -> f64;',
    'fn magnitude(x: f64) -> f64 {',
    '    fabs(x)',
    '}',
    'fn main() {',
    '    if (magnitude(-3.5) != 3.5) || (magnitude(0.0) != 0.0) {',
    '        panic("bad fabs");',
    '    }',
    '}',
    '',
  ].join('\n'));
  const rt53Safe = spawnSync(grail, ['build', '--no-cache', '--deny-warnings', t53Safe, '-o', t53SafeBin], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rt53Safe.status, 0, `T53 D4 fabs build failed:\n${rt53Safe.stdout}${rt53Safe.stderr}`);
  const rt53SafeRun = spawnSync(t53SafeBin, [], { cwd: t44dir, encoding: 'utf8', timeout: 15_000 });
  assert.equal(rt53SafeRun.status, 0, `T53 D4 fabs run failed:\n${rt53SafeRun.stdout}${rt53SafeRun.stderr}`);

  // T54 D1: --help advertises all --report effects selectors (:FUNCTION, :EFFECT:FUNCTION, :declared).
  for (const hargs of [['--help'], ['check', '--help']]) {
    const rh54 = spawnSync(grail, hargs, { cwd: t44dir, encoding: 'utf8', timeout: 15_000 });
    assert.equal(rh54.status, 0, `T54 D1 ${hargs.join(' ')} exit 0`);
    assert.ok(rh54.stdout.includes('effects[:FUNCTION|:EFFECT:FUNCTION|:declared]'), `T54 D1 missing effects selectors:\n${rh54.stdout}`);
  }

  // T54 M1: empty closure/local-fn capture list `[]` produces capture-list diagnostic pointing at `[`, not vector advice.
  const t54Cap1 = join(t44dir, 't54_cap1.grl');
  writeFileSync(t54Cap1, [
    'fn main() {',
    '    task_scope([] |s| {',
    '        s.spawn(|| {});',
    '    });',
    '}',
    '',
  ].join('\n'));
  const r54Cap1 = spawnSync(grail, ['check', '--no-cache', '--json', t54Cap1], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(r54Cap1.status, 1, 'T54 M1 cap1 must fail');
  const d54Cap1 = firstDiag(r54Cap1.stdout);
  assert.equal(d54Cap1.line, 2, `T54 M1 cap1 line: ${JSON.stringify(d54Cap1)}`);
  assert.equal(d54Cap1.col, 16, `T54 M1 cap1 col: ${JSON.stringify(d54Cap1)}`);
  assert.ok(d54Cap1.message.includes('empty closure capture list'), `T54 M1 cap1 msg: ${JSON.stringify(d54Cap1)}`);
  assert.ok((d54Cap1.help || []).join(' ').includes('omit `[]`'), `T54 M1 cap1 help: ${JSON.stringify(d54Cap1)}`);

  const t54Cap2 = join(t44dir, 't54_cap2.grl');
  writeFileSync(t54Cap2, [
    'fn main() {',
    '    f := [] || 1;',
    '    _ := f();',
    '}',
    '',
  ].join('\n'));
  const r54Cap2 = spawnSync(grail, ['check', '--no-cache', '--json', t54Cap2], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(r54Cap2.status, 1, 'T54 M1 cap2 must fail');
  const d54Cap2 = firstDiag(r54Cap2.stdout);
  assert.equal(d54Cap2.line, 2, `T54 M1 cap2 line: ${JSON.stringify(d54Cap2)}`);
  assert.equal(d54Cap2.col, 10, `T54 M1 cap2 col: ${JSON.stringify(d54Cap2)}`);
  assert.ok(d54Cap2.message.includes('empty closure capture list'), `T54 M1 cap2 msg: ${JSON.stringify(d54Cap2)}`);

  const t54Cap3 = join(t44dir, 't54_cap3.grl');
  writeFileSync(t54Cap3, [
    'fn main() {',
    '    [] fn helper() -> u64 { 1 }',
    '    _ := helper();',
    '}',
    '',
  ].join('\n'));
  const r54Cap3 = spawnSync(grail, ['check', '--no-cache', '--json', t54Cap3], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(r54Cap3.status, 1, 'T54 M1 cap3 must fail');
  const d54Cap3 = firstDiag(r54Cap3.stdout);
  assert.equal(d54Cap3.line, 2, `T54 M1 cap3 line: ${JSON.stringify(d54Cap3)}`);
  assert.equal(d54Cap3.col, 5, `T54 M1 cap3 col: ${JSON.stringify(d54Cap3)}`);
  assert.ok(d54Cap3.message.includes('empty capture list'), `T54 M1 cap3 msg: ${JSON.stringify(d54Cap3)}`);

  // T54 D2: $no_alloc E6221 on borrowed []u8 literal gives accurate fixed-array/byte-literal/static advice.
  const t54Lit = join(t44dir, 't54_lit.grl');
  writeFileSync(t54Lit, [
    '$no_alloc fn check_len(data: &[u8]) { assert(data.len() == 2); }',
    '$no_alloc fn main() {',
    '    v := []u8[2, 0];',
    '    check_len(&v);',
    '}',
    '',
  ].join('\n'));
  const r54Lit = spawnSync(grail, ['check', '--no-cache', t54Lit], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(r54Lit.status, 1, 'T54 D2 lit must fail');
  const litOut = r54Lit.stdout + r54Lit.stderr;
  assert.ok(litOut.includes('E6221') && litOut.includes('fixed stack array') && !litOut.includes('or keep a constant integer vector read-only'), `T54 D2 msg:\n${litOut}`);

  // W0008: standard-library inherent method shadowing an in-scope user interface method emits warning,
  // explicit `Stats::sum(&v)` emits no W0008, `--deny-warnings` rejects it, and `explain W0008` documents it.
  const w8File = join(t44dir, 'w0008_shadow.grl');
  writeFileSync(w8File, [
    'interface Stats { fn sum(&self) -> string; }',
    'impl Stats for []u64 { fn sum(&self) -> string { "user".to_string() } }',
    'fn main() { v := []u64[1, 2]; println(f"{v.sum()}"); }',
    '',
  ].join('\n'));
  const rw8 = spawnSync(grail, ['check', '--no-cache', w8File], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw8.status, 0, 'W0008 shadow check should succeed with warning');
  const w8Out = rw8.stdout + rw8.stderr;
  assert.ok(w8Out.includes('warning[W0008]:') && w8Out.includes('Stats::sum'), `W0008 msg:\n${w8Out}`);
  const rw8Deny = spawnSync(grail, ['check', '--no-cache', '--deny-warnings', w8File], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw8Deny.status, 1, 'W0008 must fail under --deny-warnings');
  const w8Explicit = join(t44dir, 'w0008_explicit.grl');
  writeFileSync(w8Explicit, [
    'interface Stats { fn sum(&self) -> string; }',
    'impl Stats for []u64 { fn sum(&self) -> string { "user".to_string() } }',
    'fn main() { v := []u64[1, 2]; println(f"{Stats::sum(&v)}"); }',
    '',
  ].join('\n'));
  const rw8Exp = spawnSync(grail, ['check', '--no-cache', '--deny-warnings', w8Explicit], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw8Exp.status, 0, `explicit Stats::sum(&v) must emit zero W0008:\n${rw8Exp.stdout}${rw8Exp.stderr}`);
  const rw8Explain = spawnSync(grail, ['explain', 'W0008'], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw8Explain.status, 0);
  assert.ok(rw8Explain.stdout.startsWith('W0008: '), `explain W0008:\n${rw8Explain.stdout}`);

  // W0009: short `:=` binding in an inner block/loop/branch shadowing an enclosing `mut` variable
  // emits W0009 (with secondary label at outer `mut`), fails under `--deny-warnings`, records
  // `related` in `--diagnostics-json`, stays quiet on same-block rebinding / explicit type / `_` /
  // inner `mut` / shadowing immutable, and is documented by `explain W0009`.
  const w9File = join(t44dir, 'w0009_shadow.grl');
  writeFileSync(w9File, [
    'fn main() {',
    '    mut total := 0;',
    '    total = 1;',
    '    for x in [1, 2, 3] {',
    '        total := total + x;',
    '        println(f"running {total}");',
    '    }',
    '    println(f"{total}");',
    '}',
    '',
  ].join('\n'));
  const rw9 = spawnSync(grail, ['check', '--no-cache', w9File], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw9.status, 0, 'W0009 shadow check should succeed with warning');
  const w9Out = rw9.stdout + rw9.stderr;
  assert.ok(w9Out.includes('warning[W0009]:') && w9Out.includes('total = ...') && w9Out.includes('outer `mut` variable declared here'), `W0009 msg:\n${w9Out}`);
  const rw9Deny = spawnSync(grail, ['check', '--no-cache', '--deny-warnings', w9File], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw9Deny.status, 1, 'W0009 must fail under --deny-warnings');
  const w9JsonFile = join(t44dir, 'w0009.jsonl');
  const rw9Json = spawnSync(grail, ['check', '--no-cache', '--diagnostics-json', w9JsonFile, w9File], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw9Json.status, 0, `W0009 diagnostics-json failed:\n${rw9Json.stdout}${rw9Json.stderr}`);
  const w9Events = readFileSync(w9JsonFile, 'utf8').trim().split('\n').map(l => JSON.parse(l));
  const w9Ev = w9Events.find(e => e.code === 'W0009');
  assert.ok(w9Ev && w9Ev.severity === 'warning' && Array.isArray(w9Ev.related) && w9Ev.related.length === 1, `W0009 json event:\n${JSON.stringify(w9Events)}`);
  const w9Clean = join(t44dir, 'w0009_clean.grl');
  writeFileSync(w9Clean, [
    'fn main() {',
    '    mut x := 1;',
    '    x = 2;',
    '    x := x + 1;',
    '    mut y := 1;',
    '    y = 2;',
    '    { y: i64 = 3; println(f"{y}"); }',
    '    mut _z := 1;',
    '    _z = 2;',
    '    { _z := 3; println(f"{_z}"); }',
    '    mut m := 1;',
    '    m = 2;',
    '    { mut m := 3; m += 1; println(f"{m}"); }',
    '    immut := 1;',
    '    { immut := 2; println(f"{immut}"); }',
    '    println(f"{x} {y} {_z} {m} {immut}");',
    '}',
    '',
  ].join('\n'));
  const rw9Clean = spawnSync(grail, ['check', '--no-cache', '--deny-warnings', w9Clean], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw9Clean.status, 0, `W0009 clean cases must emit zero warnings:\n${rw9Clean.stdout}${rw9Clean.stderr}`);
  const rw9Explain = spawnSync(grail, ['explain', 'W0009'], { cwd: t44dir, encoding: 'utf8', timeout: 30_000 });
  assert.equal(rw9Explain.status, 0);
  assert.ok(rw9Explain.stdout.startsWith('W0009: '), `explain W0009:\n${rw9Explain.stdout}`);

  rmSync(t44dir, { recursive: true, force: true });
  rmSync(t38dir, { recursive: true, force: true });
  checks += 60;
}
// Deferred warning/lint placement & collapsed style lints (W0004-W0007) on `grail build` / `grail run`.
{
  const wdir = join(work, 'warnings-ux-defer');
  const wpkg = join(wdir, 'pkg');
  mkdirSync(join(wpkg, 'src'), { recursive: true });
  writeFileSync(join(wpkg, 'grail.toml'), '[package]\nname = "wux"\nversion = "0.1.0"\nentry = "src/main.grl"\n');
  writeFileSync(join(wpkg, 'src', 'dep.grl'), [
    'module dep;',
    'pub fn calc() -> u64 {',
    '    unused_v := 9u64;',
    '    mut no_mut := 1u64;',
    '    mut acc := 0u64;',
    '    if true {',
    '        acc := 7u64;',
    '        return acc + no_mut;',
    '    }',
    '    return acc;',
    '}',
    '',
  ].join('\n'));
  writeFileSync(join(wpkg, 'src', 'main.grl'), [
    'module main;',
    'use dep;',
    'fn main() {',
    '    x := dep::calc();',
    '    if x == 0 { panic("impossible"); }',
    '}',
    '',
  ].join('\n'));
  const wEnv = { ...process.env, GRAIL_CACHE_DIR: join(wdir, 'cache') };
  delete wEnv.GRAIL_WARNINGS;
  delete wEnv.GRAIL_DENY_WARNINGS;

  // Cold build: Linking & Finished appear BEFORE warnings; W0009 prints; W0004-W0007 collapse to 1 note.
  const bCold = spawnSync(grail, ['build'], { cwd: wpkg, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(bCold.status, 0, bCold.stdout + bCold.stderr);
  const finIdx = bCold.stderr.indexOf('    Finished target/wux in ');
  const w9Idx = bCold.stderr.indexOf('warning[W0009]:');
  const noteIdx = bCold.stderr.indexOf('note: 3 style lints hidden (W0004-W0007); run `grail check` or pass `--warnings` to show');
  assert.ok(finIdx >= 0 && w9Idx > finIdx && noteIdx > w9Idx, `cold build ordering:\n${bCold.stderr}`);
  assert.ok(!bCold.stderr.includes('warning[W0005]:') && !bCold.stderr.includes('warning[W0006]:'), `lints must stay collapsed on build:\n${bCold.stderr}`);

  // Warm cached build with `--warnings` (and GRAIL_WARNINGS=1): replays Fresh + full warnings & lints.
  const bWarmW = spawnSync(grail, ['build', '--warnings', '--verbose'], { cwd: wpkg, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(bWarmW.status, 0, bWarmW.stdout + bWarmW.stderr);
  const freshIdx = bWarmW.stderr.indexOf('       Fresh wux ');
  assert.ok(freshIdx >= 0 && bWarmW.stderr.indexOf('warning[W0005]:') > freshIdx && bWarmW.stderr.indexOf('warning[W0006]:') > freshIdx && bWarmW.stderr.indexOf('warning[W0009]:') > freshIdx, `warm --warnings:\n${bWarmW.stderr}`);
  assert.ok(!bWarmW.stderr.includes('style lints hidden'), `warm --warnings must not hide lints:\n${bWarmW.stderr}`);

  const bWarmEnv = spawnSync(grail, ['build'], { cwd: wpkg, encoding: 'utf8', env: { ...wEnv, GRAIL_WARNINGS: '1' }, timeout: 60_000 });
  assert.equal(bWarmEnv.status, 0, bWarmEnv.stdout + bWarmEnv.stderr);
  assert.ok(bWarmEnv.stderr.includes('warning[W0005]:') && !bWarmEnv.stderr.includes('style lints hidden'), `GRAIL_WARNINGS=1:\n${bWarmEnv.stderr}`);

  // Check (cold & warm fast-hit): Finished check appears BEFORE warnings, and all lints show in full.
  const cCold = spawnSync(grail, ['check', '--cache'], { cwd: wpkg, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(cCold.status, 0, cCold.stdout + cCold.stderr);
  const cFin = cCold.stderr.indexOf('    Finished check in ');
  assert.ok(cFin >= 0 && cCold.stderr.indexOf('warning[W0005]:') > cFin && cCold.stderr.indexOf('warning[W0009]:') > cFin && !cCold.stderr.includes('style lints hidden'), `check cold:\n${cCold.stderr}`);
  const cHit = spawnSync(grail, ['check', '--cache'], { cwd: wpkg, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(cHit.status, 0, cHit.stdout + cHit.stderr);
  const cHitFin = cHit.stderr.indexOf('    Finished check in ');
  assert.ok(cHitFin >= 0 && cHit.stderr.indexOf('warning[W0005]:') > cHitFin && cHit.stderr.indexOf('warning[W0009]:') > cHitFin, `check warm hit:\n${cHit.stderr}`);

  // Single-file `--no-cache` build: defers after Finished and collapses style lints unless `--warnings`.
  const sFile = join(wdir, 'single.grl');
  const sBin = join(wdir, 'single_bin');
  writeFileSync(sFile, 'fn main() {\n    unused_x := 1u64;\n    mut s := 0u64;\n    if true { s := 2u64; println(f"{s}"); }\n}\n');
  const sbDef = spawnSync(grail, ['build', '--no-cache', sFile, '-o', sBin], { cwd: wdir, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(sbDef.status, 0, sbDef.stdout + sbDef.stderr);
  assert.ok(sbDef.stderr.indexOf('warning[W0009]:') > sbDef.stderr.indexOf('    Finished '), `single build order:\n${sbDef.stderr}`);
  assert.ok(sbDef.stderr.includes('note: 2 style lints hidden (W0004-W0007);') && !sbDef.stderr.includes('warning[W0005]:'), `single build collapse:\n${sbDef.stderr}`);
  const sbFull = spawnSync(grail, ['build', '--no-cache', '--warnings', sFile, '-o', sBin], { cwd: wdir, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(sbFull.status, 0, sbFull.stdout + sbFull.stderr);
  assert.ok(sbFull.stderr.includes('warning[W0005]:') && !sbFull.stderr.includes('style lints hidden'), `single build --warnings:\n${sbFull.stderr}`);

  // Hard compile error suppresses warnings from passing & failing modules (while `--deny-warnings` keeps them).
  writeFileSync(join(wpkg, 'src', 'main.grl'), 'module main;\nuse dep;\nfn main() {\n    u := 1u64;\n    bad: u64 = "nope";\n}\n');
  const bErr = spawnSync(grail, ['build'], { cwd: wpkg, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(bErr.status, 1);
  const bErrAll = bErr.stdout + bErr.stderr;
  assert.ok(bErrAll.includes('error[E0004]:') && !bErrAll.includes('warning[W000'), `build error must hide warnings:\n${bErrAll}`);
  const cErr = spawnSync(grail, ['check', '--cache'], { cwd: wpkg, encoding: 'utf8', env: wEnv, timeout: 60_000 });
  assert.equal(cErr.status, 1);
  const cErrAll = cErr.stdout + cErr.stderr;
  assert.ok(cErrAll.includes('error[E0004]:') && !cErrAll.includes('warning[W000'), `check error must hide warnings:\n${cErrAll}`);

  rmSync(wdir, { recursive: true, force: true });
  checks += 16;
}
console.log(`cli: ${checks} formatter/tool checks passed`);
