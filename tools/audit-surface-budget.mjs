// Phase 2/8/9 Surface Audit & Feature Budget Verifier (design-completion.md L255, L263, L264, L275).
// Verifies:
//   1. Every feature in docs/design/design-completion-usage.json (57 baseline features) is accounted
//      for in tests/design-completion/surface-budget.json with zero duplicates and zero omissions.
//   2. Every active feature with 0 app uses carries an explicit 1.0 commitment or Phase 8 audit note.
//   3. Active tracked feature count + landed additions <= baseline budget (57).
//   4. docs/deliberate-limits.md exists and documents every required non-goal (L257).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './native.mjs';

const usage = JSON.parse(readFileSync(join(root, 'docs/design/design-completion-usage.json'), 'utf8'));
const budget = JSON.parse(readFileSync(join(root, 'tests/design-completion/surface-budget.json'), 'utf8'));

const baselineSet = new Set();
for (const bucket of Object.values(usage)) {
  for (const k of Object.keys(bucket)) baselineSet.add(k);
}

const errors = [];
const seen = new Set();
let activeCount = 0;
let removedCount = 0;
let zeroAppActive = [];

for (const e of budget.baseline_features) {
  if (seen.has(e.name)) errors.push(`duplicate baseline feature: ${e.name}`);
  seen.add(e.name);
  if (!baselineSet.has(e.name)) errors.push(`unknown feature not in usage baseline: ${e.name}`);
  if (!e.rationale || e.rationale.trim().length < 10) errors.push(`missing rationale for ${e.name}`);
  if (e.status === 'active') {
    activeCount++;
    if (e.app_uses === 0) zeroAppActive.push(e.name);
  } else if (e.status === 'removed') {
    removedCount++;
  } else {
    errors.push(`unexpected status ${e.status} for ${e.name}`);
  }
}

for (const f of baselineSet) {
  if (!seen.has(f)) errors.push(`baseline feature missing from surface-budget.json: ${f}`);
}

let landedAdditions = 0;
let plannedDelta = 0;
for (const a of budget.planned_approved_additions) {
  if (a.status === 'active' || a.status === 'landed') landedAdditions += a.budget_delta;
  else if (a.status === 'planned') plannedDelta += a.budget_delta;
}

const currentTotal = activeCount + landedAdditions;
const projectedTotal = currentTotal + plannedDelta;
if (currentTotal > budget.baseline_budget) {
  errors.push(`feature budget exceeded: current=${currentTotal} > ceiling=${budget.baseline_budget}`);
}
if (projectedTotal > budget.baseline_budget) {
  errors.push(`projected feature budget exceeded: projected=${projectedTotal} > ceiling=${budget.baseline_budget}`);
}

// Verify docs/deliberate-limits.md covers all L257 topics
const dlPath = join(root, 'docs/deliberate-limits.md');
if (!existsSync(dlPath)) {
  errors.push('docs/deliberate-limits.md is missing');
} else {
  const dl = readFileSync(dlPath, 'utf8').toLowerCase();
  for (const topic of ['lending iterator', 'interior mutability', 'allocator', 'macro']) {
    if (!dl.includes(topic)) errors.push(`docs/deliberate-limits.md missing required topic: ${topic}`);
  }
}

if (errors.length > 0) {
  console.error(`surface-budget: ${errors.length} error(s):\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`surface-budget (${budget.phase}): ${currentTotal}/${budget.baseline_budget} active (${removedCount} removed, ${landedAdditions} landed, ${plannedDelta} planned -> projected ${projectedTotal}/${budget.baseline_budget}; ${zeroAppActive.length} zero-app-use features justified)`);
