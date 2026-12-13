// `grail fmt` over every Grail source the repository holds - the standard library, the compiler's
// test programs, the book's examples, the formatter fixtures and every inline program in the native
// corpus - must be a fixed point after one pass, fmt(fmt(x)) == fmt(x), and must not turn a program
// the compiler accepts into one it refuses. Formatting is layout only, so a file that checks before
// checks after. `--extra DIR` (repeatable, or GRAIL_FMT_EXTRA=DIR:DIR) adds every .grl file under an
// outside tree, such as a copy of Abundance's sources; the tree itself is never written.
// Usage: bun tools/fmt-corpus-test.mjs [--jobs N] [--filter TEXT] [--extra DIR]...
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { buildCompiler, root } from './native.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback; };
const jobs = Math.max(1, Number(option('--jobs', process.env.GRAIL_JOBS ?? '2')) || 2);
const filter = option('--filter', '');
const grail = buildCompiler();
const work = join(root, '.work/fmt-corpus');
rmSync(work, { recursive: true, force: true });

// Every source, as (name, text, library). A library module has no entry, so it checks with --no-entry.
const sources = [];
for (const dir of ['lib', 'compiler/tests', 'book/examples', 'tests/fmt'])
  for (const f of readdirSync(join(root, dir)).sort())
    if (f.endsWith('.grl')) sources.push({ name: `${dir}/${f}`, text: readFileSync(join(root, dir, f), 'utf8'), library: dir === 'lib' });
const corpus = JSON.parse(readFileSync(join(root, 'tests/native-cases.json'), 'utf8'));
for (const c of Array.isArray(corpus) ? corpus : corpus.cases)
  if (typeof c.source === 'string') sources.push({ name: `case/${c.name}`, text: c.source, library: false });
// Outside trees: every .grl file under each, by its path inside the tree. Build output, work
// directories and dependency checkouts are not sources of the tree.
const extraDirs = [...args.flatMap((a, i) => args[i - 1] === '--extra' ? [a] : []),
  ...(process.env.GRAIL_FMT_EXTRA ?? '').split(':').filter(Boolean)].map(d => resolve(d));
const skip = new Set(['.git', '.work', 'target', 'node_modules', 'deps', 'dist']);
const walk = (dir, out) => {
  for (const name of readdirSync(dir).sort()) {
    if (skip.has(name)) continue;
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path, out);
    else if (st.isFile() && name.endsWith('.grl')) out.push(path);
  }
  return out;
};
for (const dir of extraDirs) {
  if (!existsSync(dir)) { console.error(`fmt-corpus: --extra ${dir} does not exist`); process.exit(1); }
  for (const path of walk(dir, [])) sources.push({ name: `extra/${relative(dir, path)}`, text: readFileSync(path, 'utf8'), library: true, outside: true });
}
const selected = sources.filter(s => s.name.includes(filter));

// Each source in a directory of its own, so a check's `target/` and a case's sibling modules stay
// apart. One `grail fmt` run formats them all, a second must change nothing.
const dirs = selected.map((s, i) => {
  const dir = join(work, String(i));
  mkdirSync(dir, { recursive: true });
  const file = s.library ? s.name.split('/').pop() : 'main.grl';
  writeFileSync(join(dir, file), s.text);
  return { ...s, dir, file };
});
// A source that does not scan (an unclosed literal or comment: the corpus holds refusal cases) is
// refused and left byte for byte as it was; anything else `grail fmt` reports is a failure.
let refusedNames = [];
const pass = () => {
  const r = spawnSync(grail, ['fmt', '--json', ...dirs.map(d => join(d.dir, d.file))], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const events = r.stdout.trim().split('\n').map(line => JSON.parse(line));
  const refusals = events.filter(e => e.event === 'refused');
  const terminal = events.at(-1);
  if (terminal?.event !== 'terminal' || refusals.some(e => !/does not scan/.test(e.reason)) || (r.status !== 0) !== (refusals.length !== 0)) {
    console.error(`grail fmt failed:\n${r.stdout.slice(-4000)}${r.stderr}`); process.exit(1);
  }
  refusedNames = refusals.map(e => e.file);
  for (const e of events.filter(e => e.event === 'edit')) writeFileSync(e.file, e.text);
};
pass();
const once = dirs.map(d => readFileSync(join(d.dir, d.file), 'utf8'));
pass();
const failures = [];
dirs.forEach((d, i) => { if (readFileSync(join(d.dir, d.file), 'utf8') !== once[i]) failures.push(`${d.name}: fmt(fmt(x)) != fmt(x): a second pass still changes it`); });
const refused = new Set(refusedNames);
dirs.forEach((d, i) => { if (refused.has(join(d.dir, d.file)) && once[i] !== d.text) failures.push(`${d.name}: refused, yet rewritten`); });

// Parse and check: only a source the formatter changed can differ, and only one the compiler
// accepted as written has to stay accepted.
const check = (dir, file, library) => new Promise(resolve => {
  const child = spawn(grail, ['check', ...(library ? ['--no-entry'] : []), file], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GRAIL_PROGRESS: '0' } });
  let out = '';
  child.stdout.on('data', b => { out += b; });
  child.stderr.on('data', b => { out += b; });
  child.on('close', status => resolve({ status, out }));
});
const changed = dirs.filter((d, i) => once[i] !== d.text);
let next = 0;
let compared = 0;
const worker = async () => {
  while (next < changed.length) {
    const d = changed[next++];
    const before = join(d.dir, 'original');
    mkdirSync(before, { recursive: true });
    writeFileSync(join(before, d.file), d.text);
    const original = await check(before, d.file, d.library);
    if (original.status !== 0) continue;
    compared++;
    const formatted = await check(d.dir, d.file, d.library);
    if (formatted.status !== 0) failures.push(`${d.name}: checks as written but not after grail fmt:\n${formatted.out.split('\n').slice(0, 8).join('\n')}`);
  }
};
await Promise.all(Array.from({ length: jobs }, worker));
if (failures.length) {
  for (const f of failures) console.error(`FAIL ${f}`);
  console.error(`fmt-corpus: ${failures.length} of ${dirs.length} sources failed`);
  process.exit(1);
}
rmSync(work, { recursive: true, force: true });
console.log(`fmt-corpus: ${dirs.length - refused.size} sources are fixed points, ${refused.size} refused as unscannable; ${changed.length} reformatted, ${compared} of them checked before and after`);
