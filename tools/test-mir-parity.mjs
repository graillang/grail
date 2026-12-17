#!/usr/bin/env bun
// Parallel parity & coverage runner for Phase 1E-4 Typed SSA MIR backends (`--backend=mir-llvm`, `--backend=mir-native`).
// Usage: bun tools/test-mir-parity.mjs [--backend=mir-llvm|mir-native|both] [--filter REGEX] [--jobs N] [--limit N] [--strict]
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
let backend = "both";
let filterRe = null;
let jobs = Math.min(16, os.cpus().length || 8);
let limit = 0;
let strict = false;
let grailBin = process.env.GRAIL_BIN || "";

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith("--backend=")) backend = a.slice("--backend=".length);
  else if (a === "--filter" && i + 1 < args.length) filterRe = new RegExp(args[++i]);
  else if (a === "--jobs" && i + 1 < args.length) jobs = Math.max(1, parseInt(args[++i], 10));
  else if (a === "--limit" && i + 1 < args.length) limit = parseInt(args[++i], 10);
  else if (a === "--strict") strict = true;
  else if (a === "--grail" && i + 1 < args.length) grailBin = args[++i];
}

if (!grailBin) {
  const r = spawnSync("bun", ["tools/native.mjs", "build"], { cwd: ROOT, encoding: "utf8" });
  if (r.status !== 0) {
    console.error("Failed to build compiler:", r.stdout, r.stderr);
    process.exit(1);
  }
  grailBin = r.stdout.trim().split(/\r?\n/).pop();
}

const cases = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/native-cases.json"), "utf8"));
const selected = [];
for (const c of cases) {
  if (c.reject || c.expect_fail || c.compile_only) continue;
  if (c.targets && !c.targets.includes("x86_64")) continue;
  if (!c.source && (!c.files || c.files.length === 0)) continue;
  if (c.modules || c.stdin || c.args || c.env || c.flags || c.check_only || c.stderr || c.c_files || c.c_source) continue;
  if (filterRe && !filterRe.test(c.name)) continue;
  selected.push(c);
  if (limit > 0 && selected.length >= limit) break;
}

const backends = backend === "both" ? ["mir-llvm", "mir-native"] : [backend];
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "grail-mir-parity-"));

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const out = new Array(items.length);
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const i = idx++;
      if (i >= items.length) break;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

let anyFailed = false;
for (const bk of backends) {
  const t0 = Date.now();
  let passed = 0;
  let failed = 0;
  let totalLowered = 0;
  let totalSkipped = 0;
  const skipHist = new Map();
  const failures = [];

  await runPool(selected, jobs, async (c, idx) => {
    const dir = path.join(tmpRoot, `${bk}_${idx}`);
    fs.mkdirSync(dir, { recursive: true });
    const srcPaths = [];
    if (c.source) {
      const p = path.join(dir, "main.grl");
      fs.writeFileSync(p, c.source);
      srcPaths.push(p);
    } else {
      for (const f of c.files) srcPaths.push(path.join(ROOT, f));
    }
    const binPath = path.join(dir, "out_bin");
    const cmd = [grailBin, "build", `--backend=${bk}`, "--mir-stats", "--no-cache"];
    if (srcPaths.some((p) => p.includes("/compiler/"))) cmd.push("--module-root", path.join(ROOT, "compiler"));
    if (strict) cmd.push("--mir-strict");
    cmd.push("-o", binPath, ...srcPaths);

    const bproc = Bun.spawn(cmd, { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
    const [bout, berr] = await Promise.all([
      new Response(bproc.stdout).text(),
      new Response(bproc.stderr).text(),
    ]);
    const bcode = await bproc.exited;

    for (const line of bout.split(/\r?\n/)) {
      const m = line.match(/^mir-stats: lowered=(\d+) skipped=(\d+)/);
      if (m) {
        totalLowered += parseInt(m[1], 10);
        totalSkipped += parseInt(m[2], 10);
      }
      const sm = line.match(/^  skip ([^:]+): (.*)$/);
      if (sm) {
        const key = sm[2].trim().slice(0, 48);
        skipHist.set(key, (skipHist.get(key) || 0) + 1);
      }
    }

    if (bcode !== 0) {
      failed++;
      failures.push({ name: c.name, stage: "build", detail: (bout + "\n" + berr).slice(-400) });
      return;
    }

    const rproc = Bun.spawn([binPath], { cwd: dir, stdout: "pipe", stderr: "pipe", env: { ...process.env, SDL_AUDIODRIVER: "dummy" } });
    const [rout, rerr] = await Promise.all([
      new Response(rproc.stdout).text(),
      new Response(rproc.stderr).text(),
    ]);
    const rcode = await rproc.exited;

    const wantAbort = Boolean(c.abort || c.trap || c.signal);
    const wantExit = c.exit !== undefined ? c.exit : (c.status !== undefined ? c.status : 0);
    const okExit = wantAbort ? (rcode !== 0) : (rcode === wantExit);
    const okOut = c.stdout !== undefined ? rout === c.stdout : true;
    if (okExit && okOut) {
      passed++;
    } else {
      failed++;
      failures.push({
        name: c.name,
        stage: "run",
        detail: `exit=${rcode} (want ${wantExit}) out=${JSON.stringify(rout.slice(0, 120))} (want ${JSON.stringify((c.stdout || "").slice(0, 120))}) err=${rerr.slice(0, 160)}`,
      });
    }
  });

  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  const pct = (totalLowered + totalSkipped) > 0
    ? ((100 * totalLowered) / (totalLowered + totalSkipped)).toFixed(1)
    : "0.0";
  console.log(`[${bk}] passed=${passed} failed=${failed} / ${selected.length} (${elapsed}s) | MIR funcs: lowered=${totalLowered} skipped=${totalSkipped} (${pct}%)`);
  if (failures.length > 0) {
    anyFailed = true;
    for (const f of failures.slice(0, 15)) {
      console.log(`  FAIL [${f.stage}] ${f.name}: ${f.detail.replace(/\n/g, " | ")}`);
    }
  }
  const topSkips = [...skipHist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  if (topSkips.length > 0) {
    console.log(`  Top skip reasons (${bk}):`);
    for (const [k, v] of topSkips) {
      console.log(`    ${String(v).padStart(6)}  ${JSON.stringify(k)}`);
    }
  }
}

fs.rmSync(tmpRoot, { recursive: true, force: true });
process.exit(anyFailed ? 1 : 0);
