#!/usr/bin/env bun
// Generates standalone GitHub-ready SVGs (light and dark themes) from bench/results/*.json into
// docs/charts/ for README.md. Reuses tools/perf-charts.mjs directly so README charts always match
// the Grail Book charts.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './platforms.mjs';
import { chart, overview } from './perf-charts.mjs';

const resultsDir = join(root, 'bench/results');
const outDir = join(root, 'docs/charts');
mkdirSync(outDir, { recursive: true });

const load = name => JSON.parse(readFileSync(join(resultsDir, `${name}.json`), 'utf8'));
const files = {
  compile: load('compile'),
  'bench-rivals': load('bench-rivals'),
  engine: load('engine'),
  parallel: load('parallel'),
  'sched-rivals': load('sched-rivals'),
};

const themes = {
  light: {
    bg: '#ffffff',
    border: '#d0d7de',
    ink: '#1f2328',
    muted: '#59636e',
    line: '#d8dee4',
    grailText: '#d9480f',
    grailStroke: '#2a1a4a',
    met: '#1a7f37',
    missed: '#cf222e',
  },
  dark: {
    bg: '#0d1117',
    border: '#30363d',
    ink: '#e6edf3',
    muted: '#8b949e',
    line: '#30363d',
    grailText: '#ff922b',
    grailStroke: '#ffd8a8',
    met: '#3fb950',
    missed: '#f85149',
  },
};

// Extract the raw <svg ...>...</svg> from perf-charts HTML and wrap it in a padded, self-styled
// standalone SVG suitable for GitHub <img>/<picture> rendering.
function standaloneSvg(html, themeName) {
  const m = html.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/);
  if (!m) throw new Error('expected <svg> in perf-charts output');
  const attrs = m[1];
  const inner = m[2];
  const vb = attrs.match(/viewBox="([^"]+)"/);
  if (!vb) throw new Error('expected viewBox on <svg>');
  const [vx, vy, vw, vh] = vb[1].split(/\s+/).map(Number);
  const padX = 20, padY = 18;
  const W = Math.ceil(vw + padX * 2);
  const H = Math.ceil(vh + padY * 2);
  const t = themes[themeName];
  const style = [
    `text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; fill: ${t.ink}; font-size: 10px; }`,
    `.perf-axis { font-size: 10.5px; fill: ${t.muted}; }`,
    `.perf-direction { font-weight: 700; fill: ${t.ink}; }`,
    `.perf-source { font-style: italic; }`,
    `.perf-tick, .perf-unit, .perf-legend, .perf-missing { fill: ${t.muted}; font-size: 9px; }`,
    `.perf-label { font-weight: 600; font-size: 10.5px; fill: ${t.ink}; }`,
    `.perf-value { font-size: 9px; fill: ${t.muted}; }`,
    `.perf-grail-text { fill: ${t.grailText}; font-weight: 700; }`,
    `.perf-grid { stroke: ${t.line}; stroke-width: 1; }`,
    `.perf-grail { stroke: ${t.grailStroke}; stroke-width: 0.6; }`,
    `.perf-met { fill: ${t.met}; font-weight: 700; }`,
    `.perf-missed { fill: ${t.missed}; font-weight: 600; }`,
  ].join('\n    ');
  const aria = attrs.match(/aria-label="([^"]*)"/)?.[1] ?? 'Grail performance chart';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${aria}">
  <style>
    ${style}
  </style>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="8" fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>
  <g transform="translate(${padX - vx}, ${padY - vy})">
    ${inner}
  </g>
</svg>
`;
}

// 1. Overview (all 5 panels)
const overviewHtml = overview(files);

// 2. Compact 20-unit scaling compile wall-time chart (12 rows: syn1000, syn4000, app2000)
const compileWallFull = files.compile.tables.find(t => t.id === 'compile-wall');
const compileScalingTable = {
  ...compileWallFull,
  id: 'compile-scaling',
  title: 'Compile speed (20-unit scaling projects): 4-job wall time',
  rows: compileWallFull.rows.filter(r => /^(syn\d+|app\d+) (check|build) (cold|edited)$/.test(r.name)),
};

const targets = [
  ['overview', overviewHtml],
  ['compile-scaling', chart(compileScalingTable, files.compile, 'compile')],
  ['release', chart(files['bench-rivals'].tables.find(t => t.id === 'release'), files['bench-rivals'], 'bench-rivals')],
  ['engine-release', chart(files.engine.tables.find(t => t.id === 'release'), files.engine, 'engine')],
  ['dev', chart(files['bench-rivals'].tables.find(t => t.id === 'dev'), files['bench-rivals'], 'bench-rivals')],
  ['scheduler', chart(files['sched-rivals'].tables.find(t => t.id === 'scheduler'), files['sched-rivals'], 'sched-rivals')],
];

for (const [name, html] of targets) {
  for (const theme of ['light', 'dark']) {
    const out = join(outDir, `${name}-${theme}.svg`);
    writeFileSync(out, standaloneSvg(html, theme));
  }
}
console.log(`readme-charts: wrote ${targets.length * 2} SVGs to docs/charts/`);
