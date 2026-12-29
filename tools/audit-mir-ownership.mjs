#!/usr/bin/env bun
// B2.3 ownership evidence, NOT an ownership verifier or a phase gate.
// From the repo root: bun tools/audit-mir-ownership.mjs /absolute/path/to/grail [--test] [--keep]
// Exit 1: reproduced blockers. --test exits 0 for that exact reproduction only.
// Exit 2: evidence changed or a probe failed; inspect, don't infer completeness.
// --keep retains inputs, diagnostics and artifacts in a fresh directory under .work.
//
// design-completion.md:319 and blood-dialectic/joint-decision.md:78 require sole MIR.
// phase9-joint-recommendation.md:29 recommends deferral. native.grl:118653,119587,119731:
// native/llvm without explicit MIR flags do not enable the bridge. MIR paths keep native remainders.
// mir_bridge::end_func optimizes *before* mir::verify_func (structural); unsupported
// bodies can disappear or become extern. declare_missing_callees even synthesizes
// declarations from uses. These are not source ownership contracts.
//
// Proposed minimum input to an independent verifier (not present in MirModule):
//   module(version, body_inventory, contracts, functions). Inventory every emitted
//   specialization, closure, thunk, drop helper and fallback, not just begin_func.
//   Each body needs verified MIR; a genuine imported/runtime boundary instead needs
//   a trusted, version-matched contract, never one inferred from the caller's ABI.
//   contract(symbol, logical params/result, ABI lane map incl. sret, captures,
//     param modes [copy|take|shared|exclusive|out], result/retained loan origins
//     [region -> allowed input paths], effects per success/error edge). Bind direct,
//   indirect, dyn and callback sites to contracts; carry them across .iface/cache.
//   place(id, root, parent, projection [field|variant|index/range|deref via loan],
//     logical type, Copy, must-handle/linear, destructor, external, entry state
//     [uninitialized|live|moved|maybe], filled). Distinguish rebinds/slot
//   reuse. Include partial aggregates, element obligations and split proofs;
//   unknown overlap may alias.
//   loan(id, source place, holder path, parent loan, shared|exclusive, region,
//     disjoint group/part). Track holder transfer, reborrow, suspension and end.
//   event(id, span, block, before/after inst or terminator/successor edge, order,
//     op, source/dest places, loans, value/operand bindings, contract, guard).
//   Cover storage start/end, init/fill, read/write, copy vs move, borrow/reborrow/end,
//   call/return, destruction and guarded cleanup (including defer, error, early exit,
//   break/continue and trap policy). For cleanup bind the live flag,
//   initialized fields/variant, drop target and order to the actual edge. Include
//   semantic-only events even without a value. End each loan on each last-use edge.
//
// Capture before ABI erasure; check before mem2reg/DCE. Require correspondence in
// both directions with actual MIR accesses/transfers; no trusting a frontend 'ok'
// bit. Remap or prove deletion on each rewrite and recheck before either emitter.
// Recompute place/loan state to a CFG fixed point (phi inputs on predecessor edges;
// require definite live+filled, union possible conflicts, preserve conditional drop
// flags). Reject missing/stale records, illegal access/escape, double or missing
// consumption on any required exit with function, edge/site, span and place/loan.
// No silent fallback. The dump omits dead instructions, promoted locals and other
// fields: byte equality below is evidence about the observable lowering, not a
// serialization proof. Cross-check mir.grl:240,314-392 (MirType/Local/Inst/Func)
// against ownership.grl:1-74 (State) and native.grl:11189 (validate_return/bonds).
// native.grl:5850-5923 erases distinct types and uses ABI words; 12848-12917 checks
// moves but mirrors flag stores, not takes. 105351-105408 checks and cleans up,
// then passes only slot, has-value and loc 0 to mir_bridge::emit_ret_slot.

import assert from "node:assert/strict";
import { checkDropOrder } from "../tests/mir/drop-order.mjs";
import { auditReborrows } from "./audit-mir-reborrows.mjs";
import { checkLinear } from "./audit-mir-linear.mjs";
import { checkTransfers } from "./audit-mir-transfers.mjs";
import { checkOrigins } from "./audit-mir-origins.mjs";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const [grail, ...flags] = process.argv.slice(2);
if (!grail || !isAbsolute(grail) || flags.some(f => f !== "--test" && f !== "--keep")) {
  console.error("usage: bun tools/audit-mir-ownership.mjs /absolute/path/to/grail [--test] [--keep]");
  process.exit(2);
}
mkdirSync(join(root, ".work"), { recursive: true });
const tmp = mkdtempSync(join(root, ".work/ownership-mir-"));
const read = file => readFileSync(file, "utf8");
const matches = (text, re) => Array.from(text.matchAll(re), m => m[1]).sort();
const labels = asm => matches(asm, /^(f_[^:\s]+|\.[DPQS][0-9a-f]{16}):$/gm);
const definitions = mir => matches(mir, /^fn @([^ (]+)\(/gm);
const backends = ["mir-native", "mir-llvm"];

// Invoke the compiler proper (OUT.s ENTRY.grl), not a cached driver build. These
// standalone inputs need no imports. No changes to the compiler or the fixtures.
function compile(id, backend, source, { strict = true, error, dumpOnly = false } = {}) {
  const out = join(tmp, `${id}.${backend}.s`);
  const options = backend === "native" ? [] : [`--backend=${backend}`];
  if (dumpOnly || backends.includes(backend)) options.push("--dump-mir");
  if (dumpOnly || backends.includes(backend)) {
    options.push("--mir-stats");
    if (strict) options.push("--mir-strict");
  }
  const result = spawnSync(grail, [...options, out, source], {
    cwd: root, encoding: "utf8", timeout: 10000,
    env: { ...process.env, GRAIL_HOME: root, TMPDIR: tmp, SDL_AUDIODRIVER: "dummy" },
  });
  if (result.error) throw result.error;
  const log = result.stdout + result.stderr;
  writeFileSync(out + ".log", log);
  assert.equal(result.status, error ? 1 : 0, `${out}: ${result.signal ?? ""}\n${log}`);
  assert.deepEqual(matches(log, /^(error(?:\[E\d+\])?: .+)$/gm), error ? [error] : [], `${out}\n${log}`);
  if (error) {
    assert(!existsSync(out + ".mir") && !existsSync(out), `${out}: unexpected output after rejection`);
    return log;
  }
  const asm = read(out);
  if (!dumpOnly && !backends.includes(backend)) {
    assert.doesNotMatch(log, /mir-stats:/);
    return backend === "llvm" ? read(out + ".ll") : asm;
  }
  const mir = read(out + ".mir");
  const bodies = definitions(mir);
  const skips = matches(log, /^  skip (.+)$/gm).map(s => s.trim());
  assert(mir.startsWith("; grail mir 1.0 module ") && bodies.length, `${out}: empty/unknown MIR`);
  assert.deepEqual(matches(log, /^(mir-stats: .+)$/gm), [`mir-stats: lowered=${bodies.length} skipped=${skips.length}`], out);
  if (strict) assert.deepEqual(skips, [], out);
  if (dumpOnly) return bodies;
  // Check real emitted definitions too; do not mistake a dump or extern for code.
  const direct = read(out + (backend === "mir-native" ? ".mir.s" : ".mir.ll"));
  let remainder = asm;
  if (backend === "mir-native") {
    assert(asm.endsWith(direct), `${out}: MIR assembly not appended`);
    assert.deepEqual(labels(direct), bodies, out);
    remainder = asm.slice(0, -direct.length);
  } else {
    assert(read(out + ".ll") === direct, `${out}: direct LLVM output differs`);
    assert.deepEqual(matches(direct, /^define (?!weak ptr @"(?:memset|memcpy|memmove)"\().*?@([^ (]+)\(/gm), bodies, out);
  }
  return { mir, bodies, direct, skips, native: labels(remainder) };
}

// Each row changes exactly one source ownership distinction. Both legal versions
// must lower in full. Make the *same* body change in both: one must still lower,
// the other must be refused by the source checker with the specified diagnostic.
const pairs = [
  {
    id: "transfer", site: "call", fact: "pass argument 0: copy vs take",
    program: (restricted, challenge) => `${restricted ? "" : "$copy "}distinct Ticket = u64;
fn pass(v: Ticket) -> Ticket { return v; }
fn call(v: Ticket) -> Ticket { ${challenge ? "_ := pass(v); return v;" : "return pass(v);"} }`,
    op: /call @f_4_main_pass\(%\d+\)/,
    error: "error[E0006]: use of moved, borrowed or partially initialized value: `v` was moved, so it cannot be read here",
  },
  {
    id: "obligation", site: "forward", fact: "Ticket: affine vs linear; discard input",
    program: (restricted, challenge) => `${restricted ? "$linear " : ""}struct Ticket { id: u64 }
fn forward(v: Ticket) -> Ticket { ${challenge ? "return Ticket { id: 9 };" : "w := v; return w;"} }`,
    op: /memcpy /,
    error: "error[E6202]: linear value must be consumed",
  },
  {
    id: "origin", site: "pick", fact: "result may derive from {x,y} vs {x}; return y",
    program: (restricted, challenge) =>
      `fn pick(x: &a u64, y: &${restricted ? "b" : "a"} u64) -> &a u64 { return ${challenge ? "y" : "x"}; }`,
    op: /param #1\n  ret %1/,
    error: "error[E0010]: returned borrow escapes its declared input lifetime",
  },
  {
    id: "reborrow", site: "loan", fact: "shared vs exclusive child; read parent before child",
    // The dead read can legally disappear. A check *after* optimization cannot
    // reconstruct the deleted events from the surviving &mut parameter and ret.
    program: (restricted, challenge) =>
      `fn loan(v: &mut u64) -> &mut u64 { x := &${restricted ? "mut " : ""}v; _ := ${challenge ? "v.* + " : ""}x.*; return v; }`,
    op: /&mut u64 = param #0\n  ret %1/,
    error: "error: reference is suspended or expired",
  },
];

function input(id, text) {
  const file = join(tmp, id + ".grl");
  writeFileSync(file, text + "\nfn main() {}\n");
  return file;
}

function collision(p) {
  const a = input(p.id + "-a", p.program(false, false));
  const b = input(p.id + "-b", p.program(true, false));
  const valid = input(p.id + "-valid", p.program(false, true));
  const invalid = input(p.id + "-invalid", p.program(true, true));
  const expected = labels(compile(p.id, "native", a));
  for (const backend of backends) {
    const run = (suffix, src, opts) => compile(`${p.id}-${suffix}`, backend, src, opts);
    const left = run("a", a);
    const right = run("b", b);
    const control = run("valid", valid);
    const rejected = run("invalid", invalid, { error: p.error });
    assert(rejected.includes(`${invalid}:`), `${backend}/${p.id}: diagnostic missing source location`);
    assert.doesNotMatch(rejected, /mir-stats:/);
    const where = `${backend}/${p.id}`;
    for (const result of [left, right, control]) {
      assert.deepEqual(result.bodies, expected, where);
      assert.deepEqual(result.native, [], where);
    }
    const symbol = `f_4_main_${p.site}`;
    assert(left.bodies.includes(symbol), `${where}: missing ${symbol}`);
    const body = left.mir.split(`\nfn @${symbol}(`)[1]?.split("\n}")[0];
    assert(body, `${where}: missing witness body`);
    assert.match(body, p.op, where);
    assert(left.mir === right.mir && left.direct === right.direct, `${where}: lowering now differs; re-audit`);
    assert(left.mir !== control.mir, `${where}: failed to observe body change`);
    if (p.id === "reborrow") {
      for (const [file, dump] of [[a, left], [b, right]]) {
        assert.deepEqual(auditReborrows(read(file), dump.mir), { loads: 0, checks: 0, erased: 1, merged: 0 });
      }
      assert.deepEqual(auditReborrows(read(valid), control.mir), { loads: 2, checks: 1, erased: 0, merged: 0 });
      assert.throws(() => auditReborrows(read(invalid), control.mir), /loan.*parent suspended/);
    }
    if (p.id === "obligation") {
      checkLinear(read(a), left.mir);
      checkLinear(read(b), right.mir);
      checkLinear(read(valid), control.mir);
      assert.throws(() => checkLinear(read(b), control.mir), /forward.*unconsumed Ticket at v/);
    }
    if (p.id === "transfer") {
      checkTransfers(read(a), left.mir);
      checkTransfers(read(b), right.mir);
      checkTransfers(read(valid), control.mir);
      assert.throws(() => checkTransfers(read(b), control.mir), /call bb0 return: %1 may already be moved/);
    }
    if (p.id === "origin") {
      checkOrigins(read(a), left.mir);
      checkOrigins(read(b), right.mir);
      checkOrigins(read(valid), control.mir);
      // A real, structurally valid lowering for the permissive contract
      // is an invalid lowering for the restricted one.
      assert.throws(() => checkOrigins(read(b), control.mir), /pick.*bb0.*may return input y/);
    }
  }
  console.log(`ERASED f_4_main_${p.site}: ${p.fact}; control: ${p.error}`);
}

// Inventory only the relevant Linux x86-64 symbols in these fixtures: f_ bodies
// (including closure bodies) and .D/.P drop helpers with .S/.Q steps. Compare
// with actual native definitions, not an assumption that all externs are local.
function coverage(id, file, { lowered, closures = 0, helpers = 0, bypass = [], external, required }) {
  const baseline = labels(compile(id, "native", file));
  const reports = backends.map(backend => {
    const r = compile(id, backend, file, { strict: !(helpers || closures || bypass.length) });
    const where = `${backend}/${id}`;
    assert.deepEqual([...r.bodies, ...r.native].sort(), baseline, where);
    assert.equal(r.bodies.length, lowered, where);
    const expectedSkips = [
      ...bypass.map(n => `${n}: native function ABI`),
      ...r.native.filter(n => n.startsWith(".")).map(n => `${n}: native drop helper`),
      ...r.native.filter(n => n.startsWith("f_8_.closure_")).map(n => `${n}: native closure body`),
    ].sort();
    assert.deepEqual(r.skips.slice().sort(), expectedSkips, where);
    if (expectedSkips.length) {
      const log = compile(`${id}-strict`, backend, file, {
        error: `error: --mir-strict: ${expectedSkips.length} function(s) were not lowered to MIR`,
      });
      for (const reason of expectedSkips) assert(log.includes(`  skip ${reason}`), where);
    }
    const ext = matches(r.mir, /^extern fn @([^ (]+)\(/gm);
    const calls = matches(r.mir, /(?:call|func\.addr) @([^ (\n]+)/g);
    const localExterns = r.native.filter(n => ext.includes(n));
    assert.equal(localExterns.length, external, where);
    for (const n of localExterns) assert(calls.includes(n), `${where}: no MIR reference to ${n}`);
    const cs = r.native.filter(n => n.startsWith("f_8_.closure_"));
    const ds = r.native.filter(n => n.startsWith("."));
    assert.equal(cs.length, closures, where);
    assert.equal(ds.length, helpers, where);
    for (const n of cs) assert(localExterns.includes(n), `${where}: closure not referenced: ${n}`);
    if (required) assert(r.bodies.includes(required), where);
    if (id === "drop_branches") {
      const wrapper = checkDropOrder(r.mir);
      assert.deepEqual(localExterns, [wrapper]);
      const calls = [...r.mir.matchAll(/^  (%\d+: u64 = op53 )(%\d+)\n(  call @\.P[0-9a-f]{16}\(%\d+\))$/gm)];
      assert.equal(calls.length, 2);
      const [last, first] = calls;
      const reversed = r.mir.replace(last[0], `  ${last[1]}${first[2]}\n${last[3]}`)
        .replace(first[0], `  ${first[1]}${last[2]}\n${first[3]}`);
      const flag = /call @rt_store_sized\(%\d+, (%\d+), /.exec(r.mir)[1];
      for (const bad of [r.mir.replace(last[3] + "\n", ""), r.mir.replace(first[3], last[3]), reversed,
        r.mir.replace("const.int 16", "const.int 8"), r.mir.replace("const.int 8", "const.int 4"),
        r.mir.replace(`  ${flag}: u64 = const.int 1`, `  ${flag}: u64 = const.int 0`),
        r.mir.replace(/(  store %\d+, %\d+\n)  br bb\d+/, "$1  ret")]) {
        assert.notEqual(bad, r.mir);
        assert.throws(() => checkDropOrder(bad));
      }
      console.log(`CLEANUP ${backend}: both paths, LIFO calls, 7 mutations rejected; wrapper still native`);
    }
    const other = r.native.filter(n => !cs.includes(n) && !ds.includes(n));
    assert.deepEqual(other, bypass, where);
    return { native: r.native, asExtern: localExterns, skips: r.skips };
  });
  assert.deepEqual(reports[0], reports[1], `${id}: coverage differs across backends`);
  const r = reports[0];
  console.log(`GAP ${id}: lowered=${lowered} skipped=${r.skips.length} strict=${r.skips.length ? "rejected" : "accepted"}`);
  console.log(`  native only: ${r.native.join(", ")}`);
  console.log(`  of which MIR extern: ${r.asExtern.join(", ") || "none"}`);
}

try {
  const dyn = input("dyn", `interface Shape { fn area(&self) -> u64; }
struct Square { side: u64 }
impl Shape for Square { fn area(&self) -> u64 { return self.side; } }
fn as_shape(s: &Square) -> &dyn Shape { return s; }`);
  const ordinary = input("ordinary", pairs[0].program(true, false));
  assert.match(compile("ordinary", "native", ordinary), /^f_4_main_call:$/m);
  assert.match(compile("ordinary", "llvm", ordinary), /^define .*@"f_4_main_call"\(/m);
  console.log("BASELINE native and llvm still emit call() without a MIR request");
  // Stats and strictness also work without --dump-mir or a MIR backend. These must
  // not silently bypass the bridge or change the assembly that is kept.
  for (const backend of ["native", "llvm"]) {
    const flags = backend === "native" ? [] : ["--backend=llvm"];
    const file = join(root, "compiler/tests/closures.grl");
    const reference = compile("reference", backend, file);
    for (const option of ["--mir-stats", "--mir-strict"]) {
      // LLVM encodes the output path: use the same path for the byte comparison.
      const output = join(tmp, `reference.${backend}.s`);
      for (const suffix of ['', '.ll']) rmSync(output + suffix, { force: true });
      const result = spawnSync(grail, [...flags, option, output, file], {
        cwd: root, encoding: "utf8", timeout: 10000,
        env: { ...process.env, GRAIL_HOME: root, TMPDIR: tmp, SDL_AUDIODRIVER: "dummy" },
      });
      if (result.error) throw result.error;
      const log = result.stdout + result.stderr;
      if (option === "--mir-stats") {
        assert.equal(result.status, 0, log);
        assert(log.includes("mir-stats: lowered=4 skipped=15"), log);
        assert.equal(read(backend === "llvm" ? output + ".ll" : output), reference);
      } else {
        assert.equal(result.status, 1, log);
        assert(log.includes("error: --mir-strict: 15 function(s) were not lowered to MIR"), log);
        assert(!existsSync(output) && !existsSync(output + '.ll'));
      }
    }
  }
  console.log("Comparing mir-native and mir-llvm; identical findings required:");
  for (const p of pairs) collision(p);
  const loans = join(root, "tests/mir/reborrow-reads.grl");
  const loanSource = read(loans);
  for (const backend of backends) {
    const { mir, native } = compile("loans", backend, loans);
    assert.deepEqual(native, []);
    assert.deepEqual(auditReborrows(loanSource, mir), { loads: 6, checks: 3, erased: 2, merged: 2 });
    const wrong = mir.replace("*u64 = op52 %10", "*u64 = op52 %1");
    assert.notEqual(wrong, mir);
    assert.throws(() => auditReborrows(loanSource, wrong), /shared.*unexpected/);
  }
  console.log("REBORROW u64: 6 loads, 3 checks, 2 erased reads, 2 merged origins; parent substitution rejected");
  const records = join(root, "tests/mir/linear-obligations.grl");
  for (const backend of backends) {
    const { mir, native } = compile("records", backend, records);
    assert.deepEqual(native, []);
    assert.deepEqual(checkLinear(read(records), mir), { exits: 8, moves: 6 });
    const stale = mir.replace("[bb2: %26]", "[bb2: %1]");
    assert.notEqual(stale, mir);
    assert.throws(() => checkLinear(read(records), stale), /join bb3: unavailable Ticket at v/);
  }
  console.log("LINEAR Ticket: 8 exit paths, 6 moves; discarded input and stale address rejected on both MIR paths");
  const tickets = join(root, "tests/mir/ticket-transfers.grl");
  const contract = read(tickets);
  for (const backend of backends) {
    const { mir, native } = compile("transfers", backend, tickets);
    assert.deepEqual(native, []);
    assert.deepEqual(checkTransfers(contract, mir), { returns: 5, calls: 4, phis: 4 });
    const stale = mir.replace("[bb5: %38]", "[bb5: %48]");
    assert.notEqual(stale, mir);
    checkTransfers("$copy " + contract, stale);
    assert.throws(() => checkTransfers(contract, stale), /cycle bb5 -> bb6: %48 may already be moved/);
  }
  console.log("TRANSFERS distinct u64: 5 returns, 4 calls, 4 PHIs; stale call result and loop input rejected on both MIR paths");
  const fixture = join(root, "tests/mir/borrow-origins.grl");
  const source = read(fixture);
  const swapped = source.replace("chosen = x;", "chosen = y;");
  const invalid = input("loop-invalid", swapped.split("fn main()")[0]);
  const valid = input("loop-valid", swapped.replace("fn select(x: &a u64, y: &b", "fn select(x: &a u64, y: &a").split("fn main()")[0]);
  for (const backend of backends) {
    const { mir, native } = compile("origins", backend, fixture);
    assert.deepEqual(native, []);
    assert.deepEqual(checkOrigins(source, mir), { returns: 7, calls: 2, phis: 4 });
    const wrong = mir.replace(/call @f_4_main_pick\(%1, %2\)/, "call @f_4_main_pick(%2, %1)");
    assert.throws(() => checkOrigins(source, wrong), /choose.*may return input y/);
    compile("loop-invalid", backend, invalid, { error: "error[E0010]: returned borrow escapes its declared input lifetime" });
    const control = compile("loop-valid", backend, valid);
    checkOrigins(read(valid), control.mir);
    assert.throws(() => checkOrigins(source, control.mir), /select.*may return input y/);
  }
  console.log("ORIGINS shared u64: 7 returns, 2 calls, 4 PHIs; wrong call, return and backedge rejected on both MIR paths");
  coverage("dyn", dyn, { lowered: 2, bypass: ["f_4_main_as_shape"], external: 0 });
  coverage("closures", join(root, "compiler/tests/closures.grl"), { lowered: 4, closures: 7, helpers: 8, external: 10 });
  coverage("borrows", join(root, "compiler/tests/borrows.grl"), { lowered: 6, helpers: 6, external: 1 });
  const drop = join(root, "tests/loans/drop_branches.grl");
  coverage("drop_branches", drop, { lowered: 3, helpers: 4, required: "f_4_main_run", external: 1 });
  // A diagnostic dump is subject to the same completeness test as a MIR backend.
  for (const backend of ["native", "llvm"]) {
    const bodies = compile("dump-only", backend, drop, { dumpOnly: true, strict: false });
    assert.equal(bodies.length, 3);
    assert(bodies.includes("f_4_main_run"));
    const log = compile("dump-strict", backend, drop, {
      dumpOnly: true, error: 'error: --mir-strict: 4 function(s) were not lowered to MIR',
    });
    assert.equal(matches(log, /^  skip (\.[DPQS][0-9a-f]{16}): native drop helper$/gm).length, 4);
  }
  console.log("DUMP ONLY drop_branches: native and llvm report lowered=3 skipped=4 strict=rejected");
  console.log("B2.3 BLOCKED: reproduced ownership information loss and incomplete MIR coverage.");
  process.exitCode = flags.includes("--test") ? 0 : 1;
} catch (e) {
  console.error("Audit evidence changed or probe failed:", e);
  process.exitCode = 2;
} finally {
  if (flags.includes("--keep")) console.log(`Artifacts: ${tmp}`);
  else rmSync(tmp, { recursive: true, force: true });
}
