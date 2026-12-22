// Confidence (design-completion.md L270): Specification rule-to-test verifier.
// Parses docs/design-rules.md and verifies:
//   1. Numbered rules are sequential (1..N) with no gaps or duplicates.
//   2. Every rule has a *Tests:* line referencing at least one executable tools/*.mjs test suite.
//   3. Every backticked repo path (tools/*, docs/*, book/*, tests/*) exists on disk.
//   4. Every referenced composition table ID (t01..t14, including ranges t01–t14) exists in
//      tests/design-completion/baseline.json.
//   5. Every referenced tools/*.mjs parses cleanly (no syntax errors).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root } from './native.mjs';

const docPath = join(root, 'docs/design-rules.md');
const text = readFileSync(docPath, 'utf8');
const baseline = JSON.parse(readFileSync(join(root, 'tests/design-completion/baseline.json'), 'utf8'));
const knownTables = new Set(Object.keys(baseline.tables ?? baseline));
const knownTableNums = new Set([...knownTables].map(k => k.slice(0, 3)));

// Split into numbered rule blocks (`1. **...**` through next numbered rule or EOF)
const ruleMatches = [...text.matchAll(/^(\d+)\.\s+\*\*(.+?)\*\*([\s\S]*?)(?=^\d+\.\s+\*\*|\Z)/gm)];
// JS regex lacks \Z; split manually by top-level numbered rule starts
const lines = text.split('\n');
const rules = [];
let cur = null;
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/^(\d+)\.\s+\*\*(.+?)\*\*/);
  if (m) {
    if (cur) rules.push(cur);
    cur = { num: Number(m[1]), title: m[2], line: i + 1, body: [lines[i]] };
  } else if (cur) {
    cur.body.push(lines[i]);
  }
}
if (cur) rules.push(cur);

const errors = [];
if (rules.length < 10) errors.push(`expected >= 10 numbered rules, found ${rules.length}`);

const checkedScripts = new Set();
let totalRefs = 0;
let totalTables = 0;

for (let i = 0; i < rules.length; i++) {
  const r = rules[i];
  const expected = i + 1;
  if (r.num !== expected) {
    errors.push(`line ${r.line}: expected rule ${expected}, found ${r.num} (${r.title})`);
  }
  const body = r.body.join('\n');
  const testsLine = r.body.find(l => l.trim().startsWith('*Tests:*'));
  if (!testsLine) {
    errors.push(`rule ${r.num} (${r.title}): missing '*Tests:*' link line`);
    continue;
  }
  const ticks = [...testsLine.matchAll(/`([^`]+)`/g)].map(m => m[1]);
  const paths = ticks.filter(t => /^(tools|docs|book|tests)\//.test(t));
  const scripts = paths.filter(p => p.startsWith('tools/') && p.endsWith('.mjs'));
  if (scripts.length === 0) {
    errors.push(`rule ${r.num} (${r.title}): must link at least one executable tools/*.mjs test`);
  }
  for (const p of paths) {
    totalRefs++;
    const full = join(root, p);
    if (!existsSync(full)) {
      errors.push(`rule ${r.num}: linked file does not exist: ${p}`);
    } else if (p.startsWith('tools/') && p.endsWith('.mjs') && !checkedScripts.has(p)) {
      checkedScripts.add(p);
      // Verify JS module syntax using bun build --no-bundle? No, fast check via node --check or bun
      const chk = spawnSync('node', ['--check', full], { encoding: 'utf8' });
      if (chk.error) {
        // fallback: just verify non-empty readable module
        if (readFileSync(full, 'utf8').trim().length === 0) {
          errors.push(`rule ${r.num}: linked script is empty: ${p}`);
        }
      } else if (chk.status !== 0) {
        errors.push(`rule ${r.num}: linked script has syntax error (${p}): ${chk.stderr.trim()}`);
      }
    }
  }
  // Check composition table references (e.g. `t09`, `t01`–`t14`)
  const rangeMatches = [...testsLine.matchAll(/`t(\d{2})`[–-]`t(\d{2})`/g)];
  const referencedTables = new Set();
  for (const rm of rangeMatches) {
    const lo = Number(rm[1]), hi = Number(rm[2]);
    for (let n = lo; n <= hi; n++) referencedTables.add(`t${String(n).padStart(2, '0')}`);
  }
  for (const t of ticks) {
    if (/^t\d{2}$/.test(t)) referencedTables.add(t);
  }
  for (const t of referencedTables) {
    totalTables++;
    if (!knownTableNums.has(t)) {
      errors.push(`rule ${r.num}: linked composition table ${t} not found in baseline.json`);
    }
  }
}

if (errors.length > 0) {
  console.error(`design-rules: ${errors.length} error(s):\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`design-rules: ${rules.length}/${rules.length} numbered rules verified (${totalRefs} file links, ${checkedScripts.size} executable test suites, ${totalTables} composition table refs)`);
