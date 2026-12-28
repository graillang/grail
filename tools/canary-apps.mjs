#!/usr/bin/env bun
// 3-app scratch canary builder (docs/design/design-completion.md, Phase 0).
// Stages read-only scratch copies of mothership (DAW), agent/borg (Borg), and abundance (Engine)
// under .work/canary/, converts legacy syntax using tests/design-completion/p5_codemod.py (extended
// in Phase 2), and builds all three against the tree's compiler with persistent per-app build caches.
// NEVER modifies /home/shulgin/mothership, /home/shulgin/agent, or /home/shulgin/abundance.
//
// Usage:
//   bun tools/canary-apps.mjs [mothership|borg|abundance|all] [--resync] [--release] [--check-only]

import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { stale, freezeManifest, freezeProtocol, parseAbundanceInputs } from './canary-inputs.mjs';
import { buildCompiler, root } from './native.mjs';

const args = process.argv.slice(2);
const resync = args.includes('--resync');
const release = args.includes('--release');
const checkOnly = args.includes('--check-only');
const verifyFacts = args.includes('--verify-facts') || process.env.CANARY_VERIFY_FACTS === '1';
// `--with-tests` also stages each app's `tests/` (converted like src) so scratch copies can run
// their own test suites (design-completion.md L334).
const withTests = args.includes('--with-tests') || process.env.CANARY_WITH_TESTS === '1';
const vf = verifyFacts ? ['--verify-facts'] : [];
// `--report-checks` builds without the cache and saves each app's remaining checks in .work/canary/checks/.
const reportChecks = args.includes('--report-checks');
if (reportChecks) vf.push('--report', 'checks');
const cacheFlag = reportChecks ? [] : ['--cache'];
const targets = args.filter(a => !a.startsWith('-'));
const want = new Set(targets.length ? (targets.includes('all') ? ['mothership', 'borg', 'abundance'] : targets) : ['mothership', 'borg', 'abundance']);

const CANARY_ROOT = join(root, '.work/canary');
const CODEMOD = join(root, 'tests/design-completion/p5_codemod.py');
const MIGRATE_P2 = join(root, 'tools/migrate-p2.py');
const MIGRATE_P3 = join(root, 'tools/migrate-p3.py');
mkdirSync(CANARY_ROOT, { recursive: true });
function saveChecks(name, r) {
  if (!reportChecks) return;
  mkdirSync(join(CANARY_ROOT, 'checks'), { recursive: true });
  writeFileSync(join(CANARY_ROOT, 'checks', `${name}.txt`), r.stdout + '\n' + r.stderr);
}

function gitHead(repo) {
  const r = spawnSync('git', ['-C', repo, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : 'unknown';
}

function runConvert(dir) {
  const py = `
import sys
from pathlib import Path
sys.path.insert(0, ${JSON.stringify(dirname(CODEMOD))})
import p5_codemod
def _cptr_sigs(d):
    sigs = {}
    for ff in d.rglob("*.grl"):
        txt = ff.read_text(errors="replace")
        pos = 0
        while True:
            k = txt.find("fn ", pos)
            if k < 0:
                break
            pos = k + 3
            while pos < len(txt) and txt[pos] == " ":
                pos += 1
            s = pos
            while pos < len(txt) and (txt[pos].isalnum() or txt[pos] == "_"):
                pos += 1
            nm = txt[s:pos]
            while pos < len(txt) and txt[pos] == " ":
                pos += 1
            if not nm or pos >= len(txt) or txt[pos] != "(":
                continue
            i0 = pos + 1
            dep = 1
            j0 = i0
            while j0 < len(txt) and dep:
                if txt[j0] == "(":
                    dep += 1
                elif txt[j0] == ")":
                    dep -= 1
                j0 += 1
            ptext = txt[i0:j0 - 1]
            parts = []
            st = 0
            dep2 = 0
            for k0, ch in enumerate(ptext):
                if ch in "<([{":
                    dep2 += 1
                elif ch in ">)]}":
                    dep2 -= 1
                elif ch == "," and dep2 == 0:
                    parts.append(ptext[st:k0])
                    st = k0 + 1
            parts.append(ptext[st:])
            tys = []
            for p0 in parts:
                p0 = p0.strip()
                tys.append(p0.split(":", 1)[1].strip() if ":" in p0 else "")
            if any("CMutPtr" in x for x in tys):
                sigs.setdefault(nm, []).append(tys)
    return sigs
def _fix_cptr_call_args(txt, sigs):
    res = []
    stack = []
    i0 = 0
    n0 = len(txt)
    while i0 < n0:
        if txt.startswith("CPtr::null()", i0) and stack:
            nm, argi = stack[-1]
            tys = sigs.get(nm)
            ok = False
            if tys:
                for ty0 in tys:
                    if len(ty0) > argi and "CMutPtr" in ty0[argi]:
                        ok = True
            if ok:
                res.append("CMutPtr::null()")
                i0 += len("CPtr::null()")
                continue
        ch = txt[i0]
        if ch == "(":
            j0 = i0 - 1
            while j0 >= 0 and txt[j0] in " \t":
                j0 -= 1
            k0 = j0
            while k0 >= 0 and (txt[k0].isalnum() or txt[k0] == "_"):
                k0 -= 1
            stack.append([txt[k0 + 1:j0 + 1], 0])
        elif ch == "," and stack:
            stack[-1][1] += 1
        elif ch == ")" and stack:
            stack.pop()
        res.append(ch)
        i0 += 1
    return "".join(res)
root = Path(${JSON.stringify(dir)})
changed = 0
_sigs = _cptr_sigs(root)
for f in sorted(root.rglob("*.grl")):
    src = f.read_text(errors="replace")
    out = p5_codemod.migrate_grail(src)
    # Fix &mut[]T -> &mut []T spacing edge case
    out = out.replace("&mut[]", "&mut []")
    # Phase 8: a literal's cstr adds its own NUL; byte-order loads name their order.
    out = out.replace('\\\\0".cstr()', '".cstr()').replace(".load_u64(", ".load_u64_le(")
    # Phase 8: find_byte returns u64? (None when absent); CPtr::null() is CMutPtr::null()
    # (a mutable C pointer coerces to a const one everywhere).
    import re as _re
    out = _re.sub(r'(?P<e>[A-Za-z_][A-Za-z0-9_.]*)\\.find_byte\\((?P<a>[^()]*)\\)\\s*==\\s*(?P=e)\\.len\\(\\)', r'\\g<e>.find_byte(\\g<a>) == None', out)
    out = _re.sub(r'(?P<e>[A-Za-z_][A-Za-z0-9_.]*)\\.find_byte\\((?P<a>[^()]*)\\)\\s*!=\\s*(?P=e)\\.len\\(\\)', r'\\g<e>.find_byte(\\g<a>) != None', out)
    out = out.replace("vkGetPhysicalDeviceQueueFamilyProperties(device, count, CPtr::null())", "vkGetPhysicalDeviceQueueFamilyProperties(device, count, CMutPtr::null())")
    out = _re.sub(r'([A-Za-z_][A-Za-z0-9_]*(?:::[A-Za-z_][A-Za-z0-9_]*)*)\\? \\[\\]', r'[](\\1?)', out)
    out = out.replace(": CMutPtr = CPtr::null()", ": CMutPtr = CMutPtr::null()")
    out = out.replace("&& state.on_ground {", "&& state.on_ground != 0 {")
    out = out.replace("s.on_ground = false;", "s.on_ground = 0;")
    out = out.replace("exited.on_ground = true;", "exited.on_ground = 1;")
    out = out.replace("mut upper := transport.clone();", "mut upper := transport.bytes().to_vec();")
    out = out.replace("mut bad_char := transport.clone();", "mut bad_char := transport.bytes().to_vec();")
    out = out.replace("payload: abundance_airdrop::export_saved(&realm.airdrops).clone(),", "payload: abundance_airdrop::export_saved(&realm.airdrops).bytes().to_vec(),")
    if "impl PackageError {" in out:
        out = out.replace('            None => "ok",', '            .None => "ok",')
    # Phase 8: raw pointers are thin; slices passed through u64 addresses carry an explicit length.
    if "from_exposed<[]planbox::PlanBox>(addr).as_ref()" in out:
        out = out.replace(
'''fn borrow_boxes<a>(_anchor: &a SharedPool, addr: u64) -> &a []planbox::PlanBox {
    unsafe { from_exposed<[]planbox::PlanBox>(addr).as_ref() }
}''',
'''fn borrow_boxes<a>(_anchor: &a SharedPool, addr: u64, len: u64) -> &a [planbox::PlanBox] {
    unsafe { from_exposed<planbox::PlanBox>(addr).as_slice(len) }
}''')
        out = out.replace(
'''fn borrow_buses_ref<a>(_anchor: &a SharedPool, addr: u64) -> &a []dspbuf::PlanarBus {
    unsafe { from_exposed<[]dspbuf::PlanarBus>(addr).as_ref() }
}''',
'''fn borrow_buses_ref<a>(_anchor: &a SharedPool, addr: u64, len: u64) -> &a [dspbuf::PlanarBus] {
    unsafe { from_exposed<dspbuf::PlanarBus>(addr).as_slice(len) }
}''')
        out = out.replace(
'''fn borrow_buses_mut<a>(_anchor: &a SharedPool, addr: u64) -> &a mut []dspbuf::PlanarBus {
    unsafe { from_exposed<[]dspbuf::PlanarBus>(addr).as_mut() }
}''',
'''fn borrow_buses_mut<a>(_anchor: &a SharedPool, addr: u64, len: u64) -> &a mut [dspbuf::PlanarBus] {
    unsafe { from_exposed<dspbuf::PlanarBus>(addr).as_mut_slice(len) }
}''')
        out = out.replace('''    worker_tasks: Atomic<u64>
}''', '''    worker_tasks: Atomic<u64>,
    len_a: Atomic<u64>,
    len_b: Atomic<u64>,
    len_c: Atomic<u64>
}''')
        out = out.replace('''        worker_tasks: Atomic::new(0)
    });''', '''        worker_tasks: Atomic::new(0),
        len_a: Atomic::new(0),
        len_b: Atomic::new(0),
        len_c: Atomic::new(0)
    });''')
        out = out.replace('''        boxes := borrow_boxes(sh, sh.ctx_a.load_relaxed());
        ins := borrow_buses_ref(sh, sh.ctx_b.load_relaxed());
        outs := borrow_buses_mut(sh, sh.ctx_c.load_relaxed());''',
'''        boxes := borrow_boxes(sh, sh.ctx_a.load_relaxed(), sh.len_a.load_relaxed());
        ins := borrow_buses_ref(sh, sh.ctx_b.load_relaxed(), sh.len_b.load_relaxed());
        outs := borrow_buses_mut(sh, sh.ctx_c.load_relaxed(), sh.len_c.load_relaxed());''')
        out = out.replace('''    a := unsafe { boxes.ptr().expose() };
    b := unsafe { in_buses.ptr().expose() };
    c := unsafe { out_buses.ptr().expose() };
    d := unsafe { (&items[0]).ptr().expose() };
    dispatch_wave(pool, JOB_PLANBOXES, cnt, frames, a, b, c, d);''',
'''    sh := pool.shared.get();
    sh.len_a.store_relaxed(boxes.len());
    sh.len_b.store_relaxed(in_buses.len());
    sh.len_c.store_relaxed(out_buses.len());
    a := unsafe { (&boxes[0]).ptr().expose() };
    b := unsafe { (&in_buses[0]).ptr().expose() };
    c := unsafe { (&mut out_buses[0]).ptr().expose() };
    d := unsafe { (&items[0]).ptr().expose() };
    dispatch_wave(pool, JOB_PLANBOXES, cnt, frames, a, b, c, d);''')
    out = _fix_cptr_call_args(out, _sigs)
    if out != src:
        f.write_text(out)
        changed += 1
print(f"converted {changed} .grl files under {root}")
`;
  const r = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`codemod failed on ${dir}:\n${r.stderr}\n${r.stdout}`);
  if (r.stdout.trim()) console.log('  ' + r.stdout.trim());
  const r2 = spawnSync('python3', [MIGRATE_P2, dir], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (r2.status !== 0) throw new Error(`migrate-p2.py failed on ${dir}:\n${r2.stderr}\n${r2.stdout}`);
  const summaryLine = (r2.stdout || '').trim().split('\n').slice(-1)[0];
  if (summaryLine) console.log('  migrate-p2: ' + summaryLine);
  const r3 = spawnSync('python3', [MIGRATE_P3, '.'], { cwd: dir, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (r3.status !== 0) throw new Error(`migrate-p3.py failed on ${dir}:\n${r3.stderr}\n${r3.stdout}`);
  const summary3 = (r3.stdout || '').trim().split('\n').slice(-1)[0];
  if (summary3) console.log('  ' + summary3);
  const postPy = `import re as _re
from pathlib import Path
def _fix_hash_equal(out):
    # Old impl hash::Equal for T { fn equal(l: &Self, r: &Self) -> bool { ... } }
    # is impl ops::Eq for T { fn eq(&self, other: &Self) -> bool { ... } }.
    pos = 0
    while True:
        k = out.find("impl hash::Equal for ", pos)
        if k < 0:
            break
        b = out.find("{", k)
        if b < 0:
            break
        dep = 1
        j = b + 1
        while j < len(out) and dep:
            if out[j] == "{":
                dep += 1
            elif out[j] == "}":
                dep -= 1
            j += 1
        block = out[k:j]
        body_i = block.find("fn equal")
        if body_i >= 0:
            par = block.find("(", body_i)
            par_close = block.find(")", par)
            sig = block[par:par_close + 1]
            parts = [p0.strip() for p0 in sig[1:-1].split(",")]
            if len(parts) == 2 and ":" in parts[0] and ":" in parts[1]:
                n1 = parts[0].split(":", 1)[0].strip()
                n2 = parts[1].split(":", 1)[0].strip()
                after = block[par_close + 1:]
                brace_open = after.find("{")
                if brace_open >= 0:
                    body = after[brace_open:]
                    import re as _re3
                    body = _re3.sub(r"(?<![A-Za-z0-9_.])" + _re3.escape(n1) + r"(?![A-Za-z0-9_])", "self", body)
                    body = _re3.sub(r"(?<![A-Za-z0-9_.])" + _re3.escape(n2) + r"(?![A-Za-z0-9_])", "other", body)
                    block = block[:body_i] + "fn eq(&self, other: &Self) -> bool " + body
        block = block.replace("impl hash::Equal for ", "impl ops::Eq for ", 1)
        out = out[:k] + block + out[j:]
        if "use ops;" not in out:
            mm = out.find("module ")
            if mm >= 0:
                nl = out.find(chr(10), mm)
                if nl >= 0:
                    out = out[:nl + 1] + "use ops;" + chr(10) + out[nl + 1:]
            else:
                out = "use ops;" + chr(10) + out
        pos = k + len(block)
    return out
def _fix_copy_names(out):
    # Rename leftover user fn copy/copy(...)/.copy() to clone; fs::copy keeps its name.
    out2 = out.replace("fs::copy(", "fs::@@FSCOPY@@(")
    out2 = _re.sub("(?<![A-Za-z0-9_])copy[(]", "clone(", out2)
    out2 = out2.replace("fs::@@FSCOPY@@(", "fs::copy(")
    return out2

def _fix_app_quirks(out):
    # CMutPtr fields take CMutPtr::null().
    for m in _re.finditer("([A-Za-z_][A-Za-z0-9_]*): CMutPtr", out):
        fld = m.group(1)
        out = out.replace("." + fld + " = CPtr::null()", "." + fld + " = CMutPtr::null()")
        out = out.replace(fld + ": CPtr::null()", fld + ": CMutPtr::null()")
    out = out.replace("cptr_mut(), CPtr::null()", "cptr_mut(), CMutPtr::null()")
    # Legacy string-as-bytes / text-index / comparator / boxed-closure quirks in the frozen apps.
    out = out.replace("out = text.clone();", "out = text.bytes().to_vec();")
    out = out.replace("key := f.key.clone();", "key := f.key.bytes().to_vec();")
    out = out.replace("full := rig.dna.raw_controls[i].clone();", "full := rig.dna.raw_controls[i].bytes().to_vec();")
    out = out.replace("sort_by(|a: &[u8], b: &[u8]|", "sort_by(|a, b|")
    out = out.replace("name: g.images[ri].name.clone(),", "name: g.images[ri].name.bytes().to_vec(),")
    out = out.replace("mut lines := &no_lines;", "mut lines: &[json::Value] = &no_lines[..];")
    out = out.replace("        body,\\n        opts,", "        body: Box::new(body),\\n        opts,")
    out = out.replace("PartFn { f: wrapped }", "PartFn { f: Box::new(wrapped) }")
    out = out.replace("Posted { body, opts, deps }", "Posted { body: Box::new(body), opts, deps }")
    out = out.replace("a := first[splitmix(&mut s) % first.len()].clone();", "a := first[splitmix(&mut s) % first.len()].bytes().to_vec();")
    out = out.replace("b := last[splitmix(&mut s) % last.len()].clone();", "b := last[splitmix(&mut s) % last.len()].bytes().to_vec();")
    out = out.replace("nb := m.name_buffer.clone();", "nb := m.name_buffer.bytes().to_vec();")
    out = out.replace("preset := key[6..key.len()].to_string();", "preset := key[6..key.len()].to_vec();")
    out = out.replace("name: g.buffers[bi].name.clone(),", "name: g.buffers[bi].name.bytes().to_vec(),")
    out = out.replace("key: member.key.clone(),", "key: member.key.bytes().to_vec(),")
    out = out.replace("m.text = s.clone();", "m.text = s.bytes().to_vec();")
    out = out.replace('print(f"{tag}");', "print(tag.to_text_lossy());")
    out = out.replace('print(f"{&timing.name}");', "print(timing.name.to_text_lossy());")
    out = out.replace('println(f"{err.message}");', "println(err.message.to_text_lossy());")
    out = out.replace("with_kernels(kernels.to_vec())", "with_kernels(kernels.clone())")
    out = out.replace("handler.* = Handler { name: n, usage: u, run };", "handler.* = Handler { name: n, usage: u, run: Box::new(run) };")
    out = out.replace("p.handlers.push(Handler { name: n, usage: u, run });", "p.handlers.push(Handler { name: n, usage: u, run: Box::new(run) });")
    out = out.replace("c.args.push(toks[k].clone());", "c.args.push(toks[k].to_vec());")
    out = out.replace("out.push(part.clone());", "out.push(part.to_vec());")
    out = _re.sub(r"((?:time::|clk\\.|clock\\.)sleep_ms\\([^()]*\\))\\.ignore\\(\\)", r"\\1", out)
    out = _re.sub(r"\\bsleep_ms(\\([^()]*\\) \\?\\?)", r"sleep_cancellable_ms\\1", out)
    out = out.replace("_ := self.store.upsert_device(&device_record(&self.devices[di], &self.keys.root_pub));", "self.store.upsert_device(&device_record(&self.devices[di], &self.keys.root_pub)).ignore();")
    # Ord requires Eq: give each hand-written order the equality it implies.
    eqs = [t for t in _re.findall(r"(?m)^impl order::Ord for (\\w+) \\{", out) if not _re.search(r"Eq for " + t + r"\\b", out)]
    for t in eqs:
        out = out.rstrip("\\n") + "\\n\\nimpl ops::Eq for " + t + " {\\n    fn eq(&self, other: &Self) -> bool { !order::less(self, other) && !order::less(other, self) }\\n}\\n"
    if eqs and not _re.search(r"(?m)^use ops;", out):
        out = _re.sub(r"(?m)^use order;", "use order;\\nuse ops;", out, count=1)
    out = out.replace("drop($no_block)>", "drop($no_block $no_suspend)>")
    out = out.replace("m: abundance_abgeo::Mesh => {", "Ok(m) => {")
    out = out.replace("e: abundance_abgeo::Error => {", "Err(e) => {")
    if "abundance_platform_window::create_with_fullscreen(" in out:
        out = out.replace("Ok(w) => {", "w: abundance_platform_window::Window => {")
        out = out.replace("Err(err) => {", "err: abundance_platform_window::CreateError => {")
    return out
root = Path(DIRARG)
changed = 0
for f in sorted(root.rglob("*.grl")):
    src = f.read_text(errors="replace")
    out = _fix_hash_equal(src)
    out = _fix_copy_names(out)
    out = _fix_app_quirks(out)
    if out != src:
        f.write_text(out)
        changed += 1
# Test files: f-string on a byte parameter or view (label: &[u8]) needs .to_text_lossy().
_byte_fix = 0
if root.name == 'tests':
    import re as _re2
    for f in sorted(root.glob("*.grl")):
        src0 = f.read_text(errors="replace")
        names = set()
        for m in _re2.finditer(r'(\\w+)\\s*:\\s*&?(?:mut\\s+)?\\[\\]u8\\b', src0):
            names.add(m.group(1))
        for m in _re2.finditer(r'(\\w+)\\s*:\\s*&\\[u8\\]', src0):
            names.add(m.group(1))
        if not names:
            continue
        out0 = src0
        for nm in names:
            out0 = out0.replace('f"{' + nm + '}"', 'f"{' + nm + '.to_text_lossy()}"')
            out0 = out0.replace('print(' + nm + ');', 'print(' + nm + '.to_text_lossy());')
            out0 = out0.replace('println(' + nm + ');', 'println(' + nm + '.to_text_lossy());')
        if out0 != src0:
            f.write_text(out0)
            _byte_fix += 1
print(f"post-migrate fixes: {changed} .grl files under {root}")
if _byte_fix:
    print(f"  tests byte f-string fixes: {_byte_fix}")
`.replace('DIRARG', JSON.stringify(dir));
  const rpost = spawnSync('python3', ['-c', postPy], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (rpost.status !== 0) throw new Error(`post-migrate fixes failed on ${dir}:\n${rpost.stderr}\n${rpost.stdout}`);
  if ((rpost.stdout || '').trim()) console.log('  ' + rpost.stdout.trim());
}

// `--convert-dir DIR` applies the same conversion pipeline to any scratch directory (a staged copy
// of an app's UI or another dependency) and exits, so tests needing converted extras can run.
const convertDirIdx = args.indexOf('--convert-dir');
if (convertDirIdx >= 0) {
  const d = args[convertDirIdx + 1];
  if (!d) { console.error('canary-apps: --convert-dir needs a directory'); process.exit(2); }
  runConvert(d);
  process.exit(0);
}

function findCachedPkg(revPrefix) {
  const base = '/home/shulgin/.cache/grail/toolchains';
  if (existsSync(base)) {
    for (const tc of readdirSync(base)) {
      const cand = join(base, tc, 'cache/pkg/src', `git-${revPrefix}`);
      if (existsSync(cand)) return cand;
    }
  }
  const xdg = `/home/shulgin/.cache/grail/pkg/src/git-${revPrefix}`;
  if (existsSync(xdg)) return xdg;
  return null;
}

const compiler = buildCompiler({ progress: false });
const baseEnv = { ...process.env, GRAIL_HOME: root, SDL_AUDIODRIVER: 'dummy' };

function stageMothership() {
  const srcRepo = '/home/shulgin/mothership';
  const manifestPath = join(srcRepo, 'grail.toml');
  const manifestText = existsSync(manifestPath) ? readFileSync(manifestPath, 'utf8') : '';
  const modern = /^\[allow\]/m.test(manifestText);
  const sha = modern ? gitHead(srcRepo) : gitHead(srcRepo) + '-p3';
  const dst = join(CANARY_ROOT, 'mothership');
  const stamp = join(dst, '.canary-stamp');
  if (resync || stale(dst, sha, withTests, 'mothership')) {
    rmSync(dst, { recursive: true, force: true });
    mkdirSync(dst, { recursive: true });
    cpSync(join(srcRepo, 'src'), join(dst, 'src'), { recursive: true });
    if (withTests && existsSync(join(srcRepo, 'tests'))) {
      cpSync(join(srcRepo, 'tests'), join(dst, 'tests'), { recursive: true });
      if (!modern) runConvert(join(dst, 'tests'));
    }
    for (const sub of ['assets', 'web']) {
      if (existsSync(join(srcRepo, sub))) symlinkSync(join(srcRepo, sub), join(dst, sub));
    }
    mkdirSync(join(dst, 'deps'), { recursive: true });
    const uiRev = (manifestText.match(/^grail-ui\s*=.*rev\s*=\s*"([0-9a-f]{12,})"/m)?.[1] || 'd7b87c720690').slice(0, 12);
    const uitRev = (manifestText.match(/^grail-ui-text\s*=.*rev\s*=\s*"([0-9a-f]{12,})"/m)?.[1] || '18b9a5198cdf').slice(0, 12);
    const uiSrc = findCachedPkg(uiRev);
    const uitSrc = findCachedPkg(uitRev);
    if (!uiSrc || !uitSrc) throw new Error(`missing cached grail-ui (${uiRev}: ${uiSrc}) or grail-ui-text (${uitRev}: ${uitSrc})`);
    cpSync(uiSrc, join(dst, 'deps/grail-ui'), { recursive: true });
    cpSync(uitSrc, join(dst, 'deps/grail-ui-text'), { recursive: true });
    const allowBlock = modern ? '\n' + manifestText.slice(manifestText.search(/^\[allow\]/m)).trimEnd() + '\n' : '';
    writeFileSync(join(dst, 'grail.toml'), `[package]
name = "mothership"
version = "0.1.0"
entry = "src/app_native/main.grl"
trap_policy = "contain"

[dependencies]
grail-ui = { path = "deps/grail-ui" }
grail-ui-text = { path = "deps/grail-ui-text" }
${allowBlock}`);
    if (!modern) runConvert(dst);
    const upd = spawnSync(compiler, ['update'], { cwd: dst, env: baseEnv, encoding: 'utf8' });
    if (upd.status !== 0) throw new Error(`mothership grail update failed:\n${upd.stderr}\n${upd.stdout}`);
    writeFileSync(stamp, sha + '\n');
  }
  return { dst, sha };
}

function stageBorg() {
  const srcRepo = '/home/shulgin/agent';
  const sha = gitHead(srcRepo) + '-p3';
  const dst = join(CANARY_ROOT, 'borg');
  const stamp = join(dst, '.canary-stamp');
  if (resync || stale(dst, sha, withTests, 'borg')) {
    rmSync(dst, { recursive: true, force: true });
    mkdirSync(dst, { recursive: true });
    cpSync(join(srcRepo, 'borg/src'), join(dst, 'src'), { recursive: true });
    freezeProtocol(srcRepo, dst);
    if (existsSync(join(srcRepo, 'borg/ui'))) symlinkSync(join(srcRepo, 'borg/ui'), join(dst, 'ui'));
    runConvert(join(dst, 'src'));
    if (withTests && existsSync(join(srcRepo, 'borg/tests'))) {
      cpSync(join(srcRepo, 'borg/tests'), join(dst, 'tests'), { recursive: true });
      // Borg's tests read shared fixtures from the repo root's tests/fixtures and start the Code
      // Mode worker from python/; symlink both read-only as the src copy needs.
      if (existsSync(join(srcRepo, 'tests/fixtures'))) symlinkSync(join(srcRepo, 'tests/fixtures'), join(dst, 'tests/fixtures'));
      if (existsSync(join(srcRepo, 'python'))) symlinkSync(join(srcRepo, 'python'), join(dst, 'python'));
      if (existsSync(join(srcRepo, 'tools'))) symlinkSync(join(srcRepo, 'tools'), join(dst, 'tools'));
      if (existsSync(join(srcRepo, '.borg'))) symlinkSync(join(srcRepo, '.borg'), join(dst, '.borg'));
      runConvert(join(dst, 'tests'));
    }
    writeFileSync(stamp, sha + '\n');
  }
  return { dst, sha };
}

function stageAbundance() {
  const srcRepo = '/home/shulgin/abundance';
  const sha = gitHead(srcRepo) + '-p3';
  const dst = join(CANARY_ROOT, 'abundance');
  const stamp = join(dst, '.canary-stamp');
  if (resync || stale(dst, sha, withTests, 'abundance')) {
    rmSync(dst, { recursive: true, force: true });
    mkdirSync(dst, { recursive: true });
    cpSync(join(srcRepo, 'src'), join(dst, 'src'), { recursive: true });
    freezeManifest(srcRepo, dst);
    for (const sub of ['third_party', 'tools', 'shaders', 'assets']) {
      if (existsSync(join(srcRepo, sub))) symlinkSync(join(srcRepo, sub), join(dst, sub));
    }
    runConvert(join(dst, 'src'));
    if (withTests && existsSync(join(srcRepo, 'tests'))) {
      cpSync(join(srcRepo, 'tests'), join(dst, 'tests'), { recursive: true });
      runConvert(join(dst, 'tests'));
    }
    writeFileSync(stamp, sha + '\n');
  }
  return { dst, sha };
}

function formatFailure(text) {
  text = text.split('\n').filter(l => !l.startsWith('grail: fn-cache:')).join('\n');
  const lines = text.split('\n');
  const picked = [];
  let errs = 0;
  for (let i = 0; i < lines.length && errs < 12; i++) {
    const l = lines[i];
    if (/^error(\[E\d+\])?: /.test(l) || (l.startsWith('grail:') && !l.includes('not checked:'))) {
      errs++;
      picked.push(l);
      if (i + 1 < lines.length && lines[i + 1].trim().startsWith('-->')) {
        picked.push(lines[i + 1]);
      }
    }
  }
  return picked.length ? picked.join('\n') : text.slice(-1500);
}

const summary = [];
let anyFail = false;

if (want.has('mothership')) {
  const t0 = Date.now();
  const { dst, sha } = stageMothership();
  const cacheDir = join(CANARY_ROOT, 'cache/mothership');
  mkdirSync(cacheDir, { recursive: true });
  const cmd = [checkOnly ? 'check' : 'build', ...(checkOnly ? [] : cacheFlag), ...(release ? ['--release'] : []), ...vf];
  console.log(`[canary] mothership (${sha}): grail ${cmd.join(' ')}`);
  const r = spawnSync(compiler, cmd, { cwd: dst, env: { ...baseEnv, GRAIL_CACHE_DIR: cacheDir }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const dt = ((Date.now() - t0) / 1000).toFixed(1);
  if (r.status === 0) {
    saveChecks('mothership', r);
    console.log(`  PASS mothership (${sha}) in ${dt}s`);
    summary.push({ app: 'mothership', sha, ok: true, s: dt });
  } else {
    anyFail = true;
    console.error(`  FAIL mothership (${sha}) rc=${r.status} in ${dt}s:\n${formatFailure(r.stderr + '\n' + r.stdout)}`);
    summary.push({ app: 'mothership', sha, ok: false, s: dt, rc: r.status });
  }
}

if (want.has('borg')) {
  const t0 = Date.now();
  const { dst, sha } = stageBorg();
  const cacheDir = join(CANARY_ROOT, 'cache/borg');
  const outDir = join(dst, 'out');
  mkdirSync(cacheDir, { recursive: true });
  mkdirSync(outDir, { recursive: true });
  const roots = ['ffi', 'core', 'net', 'runtime', 'providers', 'tools', 'tui', 'bin', 'client', 'display']
    .flatMap(sub => ['--module-root', join(dst, 'src', sub)])
    .concat(['--module-root', join(root, 'lib')]);
  const bins = [
    ['borg', 'borg_main.grl'],
    ['borgd', 'borgd_main.grl'],
    ['borg-relay', 'relay_main.grl'],
    ['borg-capture', 'capture_main.grl'],
    ['borg-display', 'display_main.grl'],
  ];
  let borgOk = true;
  for (const [bname, entry] of bins) {
    const cmd = checkOnly
      ? ['check', ...vf, ...roots, join(dst, 'src/bin', entry)]
      : ['build', ...cacheFlag, ...(release ? ['--release'] : []), ...vf, ...roots, '-o', join(outDir, bname), join(dst, 'src/bin', entry)];
    const r = spawnSync(compiler, cmd, {
      cwd: dst,
      env: { ...baseEnv, GRAIL_CACHE_DIR: cacheDir, GRAIL_LINKER: '/home/shulgin/agent/borg/tools/borg-link.sh' },
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    if (r.status !== 0) {
      borgOk = false;
      anyFail = true;
      console.error(`  FAIL borg/${bname} (${sha}) rc=${r.status}:\n${formatFailure(r.stderr + '\n' + r.stdout)}`);
      break;
    }
    saveChecks(bname, r);
    console.log(`  ok borg/${bname}`);
  }
  const dt = ((Date.now() - t0) / 1000).toFixed(1);
  if (borgOk) console.log(`  PASS borg (${sha}, 5 bins) in ${dt}s`);
  summary.push({ app: 'borg', sha, ok: borgOk, s: dt });
}

if (want.has('abundance')) {
  const t0 = Date.now();
  const { dst, sha } = stageAbundance();
  const cacheDir = join(CANARY_ROOT, 'cache/abundance');
  const outDir = join(dst, 'out');
  mkdirSync(cacheDir, { recursive: true });
  mkdirSync(outDir, { recursive: true });
  const inputs = parseAbundanceInputs(dst).map(p => p.startsWith('abundance/') ? p.slice('abundance/'.length) : join(root, p));
  const cmd = checkOnly
    ? ['check', ...vf, '--overflow=checked', '--trap-policy=contain', '--module-root', join(root, 'lib'), ...inputs]
    : ['build', ...cacheFlag, ...(release ? ['--release'] : []), ...vf, '--overflow=checked', '--trap-policy=contain', '--module-root', join(root, 'lib'), '-o', join(outDir, 'ab-engine-grail'), ...inputs];
  console.log(`[canary] abundance (${sha}, ${inputs.length} inputs): grail ${cmd[0]}`);
  const r = spawnSync(compiler, cmd, {
    cwd: dst,
    env: { ...baseEnv, GRAIL_CACHE_DIR: cacheDir, GRAIL_LINKER: join(dst, 'tools/ab-link.sh') },
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const dt = ((Date.now() - t0) / 1000).toFixed(1);
  if (r.status === 0) {
    saveChecks('abundance', r);
    console.log(`  PASS abundance (${sha}) in ${dt}s`);
    summary.push({ app: 'abundance', sha, ok: true, s: dt });
  } else {
    anyFail = true;
    console.error(`  FAIL abundance (${sha}) rc=${r.status} in ${dt}s:\n${formatFailure(r.stderr + '\n' + r.stdout)}`);
    summary.push({ app: 'abundance', sha, ok: false, s: dt, rc: r.status });
  }
}

console.log('CANARY SUMMARY:', JSON.stringify(summary));
if (anyFail) process.exit(1);
