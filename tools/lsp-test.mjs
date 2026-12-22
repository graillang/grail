// The Grail language server on stdio: handshake, compiler-sourced diagnostics that clear
// when the buffer is fixed, definition, and malformed input that must be answered with a
// JSON-RPC error instead of taking the server down.
//
// Hermetic: the compiler and the server are built from this tree, the session talks to the
// real server binary over pipes, and every buffer lives in a virtual file:// uri.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildCompiler, root } from './native.mjs';
import { buildServer } from './lsp.mjs';

const work = join(root, '.work/lsp-tests');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const compiler = buildCompiler();
const server = buildServer({ directory: work, compiler });

let checks = 0;
function ok(condition, message) {
  assert.ok(condition, message);
  checks += 1;
}
function equal(actual, expected, message) {
  assert.deepEqual(actual, expected, message);
  checks += 1;
}

function frame(message) {
  const json = JSON.stringify(message);
  return `Content-Length: ${Buffer.byteLength(json, 'utf8')}\r\n\r\n${json}`;
}

class Client {
  // Defaults to the server binary built from this tree. `command`/`args`/`env` exist so the
  // documented entry point (`bun tools/lsp.mjs`) can be driven the same way.
  constructor({ command = server, args = [], env = { GRAIL_LSP_COMPILER: compiler, GRAIL_HOME: root } } = {}) {
    this.messages = [];
    this.waiters = [];
    this.buffer = Buffer.alloc(0);
    this.stderr = '';
    this.exitCode = undefined;
    this.child = spawn(command, args, {
      cwd: root,
      env: { ...process.env, ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.child.stdout.on('data', chunk => this.receive(chunk));
    this.child.stderr.on('data', chunk => { this.stderr += chunk.toString(); });
    this.child.on('exit', code => {
      this.exitCode = code;
      for (const waiter of this.waiters.splice(0)) {
        clearTimeout(waiter.timer);
        waiter.reject(new Error(`server exited (${code}) while waiting for ${waiter.label}\n${this.stderr}`));
      }
    });
  }

  receive(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    for (;;) {
      const headerEnd = this.buffer.indexOf('\r\n\r\n');
      if (headerEnd < 0) return;
      const header = this.buffer.subarray(0, headerEnd).toString('ascii');
      const match = /content-length:\s*(\d+)/i.exec(header);
      if (!match) throw new Error(`server sent a frame without Content-Length: ${JSON.stringify(header)}`);
      const start = headerEnd + 4;
      const length = Number(match[1]);
      if (this.buffer.length < start + length) return;
      const payload = this.buffer.subarray(start, start + length).toString('utf8');
      this.buffer = this.buffer.subarray(start + length);
      this.dispatch(JSON.parse(payload));
    }
  }

  dispatch(message) {
    const index = this.waiters.findIndex(waiter => waiter.predicate(message));
    if (index >= 0) {
      const [waiter] = this.waiters.splice(index, 1);
      clearTimeout(waiter.timer);
      waiter.resolve(message);
      return;
    }
    this.messages.push(message);
  }

  waitFor(predicate, label, timeout = 120_000) {
    const index = this.messages.findIndex(predicate);
    if (index >= 0) return Promise.resolve(this.messages.splice(index, 1)[0]);
    return new Promise((resolve, reject) => {
      const waiter = { predicate, label, resolve, reject, timer: null };
      waiter.timer = setTimeout(() => {
        this.waiters = this.waiters.filter(entry => entry !== waiter);
        reject(new Error(`timeout waiting for ${label}\nstderr:\n${this.stderr}\nmessages: ${JSON.stringify(this.messages)}`));
      }, timeout);
      this.waiters.push(waiter);
    });
  }

  write(bytes) {
    this.child.stdin.write(bytes);
  }

  send(message) {
    this.write(frame(message));
  }

  async request(id, method, params) {
    this.send({ jsonrpc: '2.0', id, method, params });
    return this.waitFor(message => message.id === id, `${method} response`);
  }

  notify(method, params) {
    this.send({ jsonrpc: '2.0', method, params });
  }

  diagnostics(uri) {
    return this.waitFor(
      message => message.method === 'textDocument/publishDiagnostics' && message.params.uri === uri,
      `diagnostics for ${uri}`,
    );
  }

  async open(uri, version, text) {
    this.notify('textDocument/didOpen', { textDocument: { uri, languageId: 'grail', version, text } });
    return this.diagnostics(uri);
  }

  async change(uri, version, text) {
    this.notify('textDocument/didChange', { textDocument: { uri, version }, contentChanges: [{ text }] });
    return this.diagnostics(uri);
  }

  async initialize(id = 1, capabilities = {}) {
    const response = await this.request(id, 'initialize', { processId: null, rootUri: null, capabilities });
    this.notify('initialized', {});
    return response;
  }

  async stop() {
    if (this.exitCode !== undefined) return this.exitCode;
    this.send({ jsonrpc: '2.0', id: 9999, method: 'shutdown', params: null });
    this.send({ jsonrpc: '2.0', method: 'exit', params: null });
    return new Promise(resolve => {
      const timer = setTimeout(() => { this.child.kill('SIGKILL'); resolve(this.exitCode); }, 30_000);
      this.child.once('exit', code => { clearTimeout(timer); resolve(code); });
    });
  }
}


// A position from a byte index in a fixture: lines are split, and the character is the
// number of UTF-16 code units - exactly what LSP asks for and what JS strings count.
function pointAt(text, index) {
  const before = text.slice(0, index);
  const lineStart = before.lastIndexOf('\n') + 1;
  return { line: before.split('\n').length - 1, character: before.length - lineStart };
}
// The position `inside` characters into the first occurrence of `needle`.
function pointIn(text, needle, inside = 0) {
  const at = text.indexOf(needle);
  assert.ok(at >= 0, `fixture contains ${JSON.stringify(needle)}`);
  return pointAt(text, at + inside);
}
// The range of the identifier `needle` starts with.
function rangeIn(text, needle, length) {
  const at = text.indexOf(needle);
  assert.ok(at >= 0, `fixture contains ${JSON.stringify(needle)}`);
  return { start: pointAt(text, at), end: pointAt(text, at + length) };
}
// Request ids for the cases below: each request must be distinguishable so its own
// response can be awaited.
let nextId = (() => {
  let id = 1000;
  return () => (id += 1);
})();
function sliceRange(text, range) {
  const line = text.split('\n')[range.start.line];
  return line.slice(range.start.character, range.end.character);
}

const GOOD = 'fn main() {\n    println("hello");\n}\n';
// A call to something the file never declares: the compiler's own `unknown function`.
const UNKNOWN_CALL = 'fn main() {\n    missing(1);\n}\n';
// A wrong argument count on line 5 (1-based, the closing paren is column 19).
const WRONG_ARITY = 'fn add(a: u64, b: u64) -> u64 {\n    return a + b;\n}\nfn main() {\n    println(f"{add(1)}");\n}\n';

const URI = 'file:///virtual/session.grl';

// --- 1. Handshake, and what it honestly advertises -------------------------------
{
  const client = new Client();
  const init = await client.initialize();
  const capabilities = init.result.capabilities;
  equal(capabilities.textDocumentSync, { openClose: true, change: 1 }, 'full-text sync is advertised');
  equal(capabilities.definitionProvider, true, 'definition is advertised');
  equal(init.result.serverInfo.name, 'grail-lsp', 'serverInfo name');
  ok(typeof init.result.serverInfo.version === 'string' && init.result.serverInfo.version.length > 0, 'serverInfo version');
  // What it does implement is advertised with the shape the specification gives it.
  equal(capabilities.hoverProvider, true, 'hover is advertised');
  equal(capabilities.completionProvider, { triggerCharacters: ['.', ':'], resolveProvider: false },
    'completion is advertised with its trigger characters');
  equal(capabilities.documentSymbolProvider, true, 'documentSymbol is advertised');
  equal(capabilities.referencesProvider, true, 'references is advertised');
  equal(capabilities.renameProvider, { prepareProvider: true }, 'rename is advertised with prepareRename');
  // Nothing is claimed that the server does not implement.
  for (const absent of ['documentFormattingProvider',
    'documentRangeFormattingProvider', 'signatureHelpProvider', 'codeActionProvider',
    'semanticTokensProvider', 'diagnosticProvider', 'workspaceSymbolProvider', 'inlayHintProvider']) {
    ok(!(absent in capabilities), `${absent} is not advertised`);
  }
  equal(await client.stop(), 0, 'exit after shutdown is 0');
  equal(client.stderr, '', 'the server writes nothing to stderr');
}

// --- 2. Real diagnostics, cleared by a fix, re-derived at a new line --------------
{
  const client = new Client();
  await client.initialize();

  const clean = await client.open(URI, 1, GOOD);
  equal(clean.params.diagnostics, [], 'a clean buffer publishes no diagnostics');

  const bad = await client.open(URI, 2, UNKNOWN_CALL);
  equal(bad.params.version, 2, 'diagnostics carry the document version');
  equal(bad.params.diagnostics.length, 1, 'the compiler reports one error');
  const [first] = bad.params.diagnostics;
  // The compiler prints `error[E0002]: ...`, a ` --> file:line:column` line and an excerpt
  // whose carets cover the offending token, so the published range is that whole token:
  // `missing` starts at byte 4 of the line (character 4) and is 7 wide.
  equal(first.range.start, { line: 1, character: 4 }, 'the range starts where the compiler points, in UTF-16');
  equal(first.range.end, { line: 1, character: 11 }, 'the range covers the token the carets underline');
  equal(first.severity, 1, 'severity is Error');
  equal(first.source, 'grail', 'source is grail');
  equal(first.code, 'E0002', 'code names the compiler reason');
  ok(first.message.includes('unknown function'), `message is the compiler's: ${first.message}`);

  // Fixing the buffer clears the diagnostic, which is what removes the squiggle.
  const fixed = await client.change(URI, 3, GOOD);
  equal(fixed.params.version, 3, 'the clearing publication carries the new version');
  equal(fixed.params.diagnostics, [], 'a fixed buffer publishes an empty list');

  // A different error on a different line, to prove the mapping is not fixed at line 1.
  const arity = await client.change(URI, 4, WRONG_ARITY);
  equal(arity.params.diagnostics.length, 1, 'the arity error is reported');
  equal(arity.params.diagnostics[0].range.start.line, 4, 'line 5 (1-based) is reported as line 4');
  ok(arity.params.diagnostics[0].message.includes('leaves `b` without an argument'), `arity message: ${arity.params.diagnostics[0].message}`);

  equal(await client.stop(), 0, 'clean exit');
  equal(client.stderr, '', 'no stderr noise');
}

// --- 3. Malformed input is answered, and the server survives it --------------------
{
  const client = new Client();
  await client.initialize();

  // A header block with no Content-Length at all.
  client.write('GET / HTTP/1.1\r\nHost: localhost\r\n\r\n');
  const noHeader = await client.waitFor(message => message.error?.code === -32700, 'framing error');
  equal(noHeader.id, null, 'a framing error has a null id');
  ok(noHeader.error.message.includes('Content-Length'), `framing message: ${noHeader.error.message}`);

  // A Content-Length that is not a number.
  client.write('Content-Length: twelve\r\n\r\n{}');
  const badLength = await client.waitFor(message => message.error?.code === -32700, 'length error');
  equal(badLength.id, null, 'a malformed length has a null id');

  // A well-framed body that is not JSON.
  const body = '{not json}';
  client.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
  const badJson = await client.waitFor(message => message.error?.code === -32700, 'parse error');
  equal(badJson.id, null, 'a parse error has a null id');
  ok(badJson.error.message.includes('parse'), `parse message: ${badJson.error.message}`);

  // JSON that is not a request: no method, no id. Ignored, and the session keeps working.
  client.write(frame({ jsonrpc: '2.0', result: null }));
  // Unknown methods are refused by name once the server is initialized.
  const unknown = await client.request(2, 'textDocument/semanticTokens/full', { textDocument: { uri: URI } });
  equal(unknown.error.code, -32601, 'an unknown method is refused with -32601');
  ok(unknown.error.message.includes('method not found'), `unknown method message: ${unknown.error.message}`);

  // The proofs above all came before this: the server is still serving.
  const after = await client.open(URI, 1, UNKNOWN_CALL);
  equal(after.params.diagnostics.length, 1, 'the session still produces diagnostics after malformed input');
  equal(await client.stop(), 0, 'clean exit after malformed input');
  equal(client.stderr, '', 'no stderr noise');
}

// --- 4. Requests before initialize, and a buffer closed mid-session ---------------
{
  const early = new Client();
  const refused = await early.request(1, 'textDocument/didOpen', {});
  equal(refused.error.code, -32002, 'a request before initialize is refused');
  await early.initialize(2);
  await early.open(URI, 1, UNKNOWN_CALL);
  early.notify('textDocument/didClose', { textDocument: { uri: URI } });
  const cleared = await early.diagnostics(URI);
  equal(cleared.params.diagnostics, [], 'closing a document clears its diagnostics');
  equal(await early.stop(), 0, 'clean exit');
}

// --- 5. Definition of a same-file function and of a local binding ----------------
{
  const client = new Client();
  await client.initialize();
  const DECLARATIONS = [
    'fn add(a: u64, b: u64) -> u64 {',
    '    sum := a + b;',
    '    return sum;',
    '}',
    'fn main() {',
    '    total := add(1, 2);',
    '    println(f"{total}");',
    '}',
    '',
  ].join('\n');
  const uri = 'file:///virtual/definition.grl';
  await client.open(uri, 1, DECLARATIONS);

  // `add` in the call on line 5 points at the `fn add` name on line 0.
  const call = await client.request(3, 'textDocument/definition', { textDocument: { uri }, position: { line: 5, character: 15 } });
  equal(call.result?.uri, uri, 'definition answers with the same document');
  equal(call.result?.range.start, { line: 0, character: 3 }, 'a call resolves to the function declaration');

  // `total` on line 6 points at the binding on line 5.
  const local = await client.request(4, 'textDocument/definition', { textDocument: { uri }, position: { line: 6, character: 15 } });
  equal(local.result?.range.start, { line: 5, character: 4 }, 'a local use resolves to its declaration');

  // `sum` inside add: the use on line 2 points at the binding on line 1.
  const inner = await client.request(5, 'textDocument/definition', { textDocument: { uri }, position: { line: 2, character: 12 } });
  equal(inner.result?.range.start, { line: 1, character: 4 }, 'a use before its own return resolves to the binding');

  // A parameter use resolves to the parameter.
  const parameter = await client.request(6, 'textDocument/definition', { textDocument: { uri }, position: { line: 1, character: 11 } });
  equal(parameter.result?.range.start, { line: 0, character: 7 }, 'a parameter use resolves to the parameter');

  // Nothing to point at: a name the file does not declare, and a position outside any name.
  const nowhere = await client.request(7, 'textDocument/definition', { textDocument: { uri }, position: { line: 6, character: 5 } });
  equal(nowhere.result, null, 'an undeclared name has no definition');
  const midWord = await client.request(8, 'textDocument/definition', { textDocument: { uri }, position: { line: 3, character: 0 } });
  equal(midWord.result, null, 'a position outside any name has no definition');

  equal(await client.stop(), 0, 'clean exit');
  equal(client.stderr, '', 'no stderr noise');
}

// --- 6. The documented entry point -----------------------------------------------
// `bun tools/lsp.mjs` must hand the server its stdio and the compiler it built, otherwise
// a fresh checkout would start a server that can only answer with an environment warning.
{
  const launcher = new Client({ command: process.execPath, args: [join(root, 'tools/lsp.mjs')], env: { GRAIL_HOME: root } });
  const init = await launcher.initialize();
  equal(init.result.capabilities.definitionProvider, true, 'the launcher starts the server');
  const uri = 'file:///virtual/launcher.grl';
  const diagnostics = await launcher.open(uri, 1, UNKNOWN_CALL);
  equal(diagnostics.params.diagnostics.length, 1, 'the launcher gives the server a compiler without configuration');
  ok(diagnostics.params.diagnostics[0].message.includes('unknown function'), 'the launcher session reports the compiler diagnostic');
  equal(await launcher.stop(), 0, 'the launcher session exits cleanly');
}

// --- 7. Hover: types, signatures, fields, literals, and nothing when unsure --------
{
  const client = new Client();
  await client.initialize();
  const HOVER = [
    'module hover;',
    '',
    '/// Adds two numbers.',
    'fn add(a: u64, b: u64) -> u64 {',
    '    return a + b;',
    '}',
    '',
    'struct Point {',
    '    x: u64,',
    '    y: u64',
    '}',
    '',
    'enum Word {',
    '    First,',
    '    Second(u64)',
    '}',
    '',
    'fn area(p: &Point) -> u64 {',
    '    return p.x;',
    '}',
    '',
    'fn main() {',
    '    p := Point { x: 1, y: 2 };',
    '    total := add(p.x, 3);',
    '    tag := "héllo 😀"; tail := 1;',
    '    println(f"{tail}");',
    '    w := Word::Second(4);',
    '    println(f"{w}");',
    '    ghost := absent;',
    '}',
    '',
  ].join('\n');
  const uri = 'file:///virtual/hover.grl';
  await client.open(uri, 1, HOVER);
  const hover = (position) => client.request(nextId(), 'textDocument/hover', { textDocument: { uri }, position });

  // A call: the signature, the doc comment, and the range of the callee's name.
  {
    const position = pointIn(HOVER, 'add(p.x, 3)', 1);
    const answer = await hover(position);
    ok(answer.result.contents.kind === 'markdown', 'hover answers markdown');
    const value = answer.result.contents.value;
    ok(value.includes('fn add(a: u64, b: u64) -> u64'), `signature in hover: ${value}`);
    ok(value.includes('Adds two numbers.'), 'the doc comment is shown');
    equal(answer.result.range, rangeIn(HOVER, 'add(p.x, 3)', 3), 'the range covers the callee name');
  }
  // A local binding whose type came from a record literal.
  {
    const answer = await hover(pointIn(HOVER, 'p.x, 3', 0));
    ok(answer.result.contents.value.includes('p: Point'), `local type: ${answer.result.contents.value}`);
  }
  // A field after `.`, from the receiver's type.
  {
    const answer = await hover(pointIn(HOVER, 'p.x, 3', 2));
    const value = answer.result.contents.value;
    ok(value.includes('x: u64'), `field type: ${value}`);
    ok(value.includes('field of `Point`'), 'the field says which record it belongs to');
    equal(answer.result.range, rangeIn(HOVER, 'x, 3)', 1), 'the range covers the field name');
  }
  // A field label in a record literal.
  {
    const answer = await hover(pointIn(HOVER, 'x: 1, y: 2', 0));
    ok(answer.result.contents.value.includes('x: u64'), 'a record-literal label shows the field type');
  }
  // A field reached through a reference parameter: `p: &Point` still ends at `Point`.
  {
    const answer = await hover(pointIn(HOVER, 'p.x;\n}', 'p.x;\n}'.length - 3));
    ok(answer.result.contents.value.includes('x: u64'), 'a field through a reference parameter');
  }
  // A literal.
  {
    const answer = await hover(pointIn(HOVER, '3);', 0));
    equal(answer.result.contents.value, '```grail\nu64\n```', 'an integer literal is u64');
  }
  // A string literal on a line with non-ASCII text: the range must be in UTF-16 units.
  {
    const answer = await hover(pointIn(HOVER, '"héllo 😀"', 3));
    equal(answer.result.contents.value, '```grail\n&str\n```', 'a string literal is a static &str');
    equal(answer.result.range, rangeIn(HOVER, '"héllo 😀"', '"héllo 😀"'.length), 'the range is UTF-16, not bytes');
  }
  // A binding after a non-ASCII string on the same line: characters, not bytes.
  {
    const answer = await hover(pointIn(HOVER, 'tail := 1', 1));
    ok(answer.result.contents.value.includes('tail: u64'), 'a binding after non-ASCII text');
    equal(answer.result.range, rangeIn(HOVER, 'tail := 1', 4), 'the reported range is in UTF-16 units');
  }
  // A record declaration and an enum variant.
  {
    const record = await hover(pointIn(HOVER, 'Point {', 2));
    ok(record.result.contents.value.includes('struct Point { x: u64, y: u64 }'), 'a record signature');
    const variant = await hover(pointIn(HOVER, 'Second(4)', 2));
    ok(variant.result.contents.value.includes('Word::Second(u64)'), 'an enum variant');
  }
  // Nothing is answered when there is nothing to say.
  equal((await hover(pointIn(HOVER, 'ghost := absent', 1))).result, null,
    'a binding whose type cannot be known has no hover');
  equal((await hover(pointIn(HOVER, 'absent', 1))).result, null, 'an undeclared name has no hover');
  equal((await hover({ line: 1, character: 0 })).result, null, 'an empty line has no hover');
  equal((await hover({ line: 40, character: 0 })).error.code, -32602, 'a position past the end is an error');
  equal((await hover({ line: 0, character: 999 })).error.code, -32602, 'a character past the line is an error');
  equal((await client.request(nextId(), 'textDocument/hover', { position: { line: 0, character: 0 } })).error.code, -32602,
    'hover without a textDocument is an error');
  equal(await client.stop(), 0, 'clean exit');
  equal(client.stderr, '', 'no stderr noise');
}

// --- 8. Completion: locals, fields, variants, parameters, keywords ------------------
{
  const client = new Client();
  await client.initialize();
  const COMPLETE = [
    'struct Point {',
    '    x: u64,',
    '    y: u64',
    '}',
    'enum Word {',
    '    First,',
    '    Second(u64)',
    '}',
    'impl Point {',
    '    fn sum(&self) -> u64 {',
    '        return self.x + self.y;',
    '    }',
    '}',
    'fn area(p: &Point) -> u64 {',
    '    return p.x;',
    '}',
    'fn main() {',
    '    point := Point { x: 1, y: 2 };',
    '    ',
    '    poi',
    '    Po',
    '    other := point.',
    '    s := point.sum();',
    '    w := Word.',
    '    W := Word::',
    '    total := area(',
    '    ghost.',
    '}',
    'fn shadow() {',
    '    value := 1;',
    '    if true {',
    '        value := "text";',
    '        val',
    '    }',
    '    va',
    '}',
    '',
  ].join('\n');
  const uri = 'file:///virtual/complete.grl';
  await client.open(uri, 1, COMPLETE);
  const complete = (position) => client.request(nextId(), 'textDocument/completion', { textDocument: { uri }, position });
  const labels = (answer) => answer.result.items.map(item => item.label);
  const itemFor = (answer, label) => answer.result.items.find(item => item.label === label);

  // A bare prefix: the local binding, the functions and keywords, each with a kind and a
  // detail, and locals sorting ahead of module-level names.
  {
    const answer = await complete(pointIn(COMPLETE, '\n    poi\n', '\n    poi'.length));
    equal(answer.result.isIncomplete, false, 'completion is complete');
    const local = itemFor(answer, 'point');
    ok(local, `locals are offered: ${labels(answer)}`);
    equal(local.kind, 6, 'a local is a Variable');
    equal(local.detail, 'Point', 'a local carries its type');
    equal(labels(answer), ['point'], 'only names with that exact prefix are offered');
    ok(!labels(answer).includes('ghost'), 'nothing invents a name the buffer does not have');
  }
  // A capital prefix reaches the declarations that are capitalised.
  {
    const answer = await complete(pointIn(COMPLETE, '\n    Po\n', '\n    Po'.length));
    equal(itemFor(answer, 'Point').kind, 22, 'a record is a Struct');
    equal(itemFor(answer, 'Point').detail, 'struct Point', 'a record carries its name');
  }
  // An empty prefix: keywords, this file's declarations and its bindings in scope.
  {
    const answer = await complete(pointIn(COMPLETE, 'y: 2 };\n    \n', 'y: 2 };\n    '.length));
    ok(labels(answer).includes('match'), 'keywords are offered');
    ok(labels(answer).includes('Word'), 'an enum is offered');
    equal(itemFor(answer, 'Word').kind, 13, 'an enum is an Enum');
    const areaItem = itemFor(answer, 'area');
    equal(areaItem.kind, 3, 'a function is offered');
    ok(areaItem.detail.startsWith('fn area('), `a function carries a signature: ${areaItem.detail}`);
    ok(labels(answer).includes('point'), 'a local in scope is offered');
    ok(itemFor(answer, 'point').sortText < areaItem.sortText,
      'locals rank before functions');
    ok(!labels(answer).includes('sum'), 'a method is not a bare name');
  }
  // After `.`: the record's fields and its methods.
  {
    const answer = await complete(pointIn(COMPLETE, 'point.\n', 'point.\n'.length - 1));
    const x = itemFor(answer, 'x');
    ok(x, `fields are offered: ${labels(answer)}`);
    equal(x.kind, 5, 'a field is a Field');
    equal(x.detail, 'u64', 'a field carries its type');
    const sum = itemFor(answer, 'sum');
    ok(sum, 'methods of the receiver type are offered');
    equal(sum.kind, 2, 'a method is a Method');
    ok(!labels(answer).includes('area'), 'an unrelated function is not offered after a dot');
  }
  // After `Type.`: an enum's variants.
  {
    const answer = await complete(pointIn(COMPLETE, 'Word.\n', 'Word.\n'.length - 1));
    equal(labels(answer).sort(), ['First', 'Second'], 'an enum offers its variants at `Type.`');
    equal(itemFor(answer, 'Second').kind, 20, 'a variant is an EnumMember');
    equal(itemFor(answer, 'Second').detail, 'Word::Second(u64)', 'a variant carries its payload');
  }
  // `Type::` is the same context as `Type.`.
  {
    const answer = await complete(pointIn(COMPLETE, 'W := Word::\n', 'W := Word::\n'.length - 1));
    equal(labels(answer).sort(), ['First', 'Second'], 'a variant is offered after `::` too');
  }
  // After `name(`: the call's parameters.
  {
    const answer = await complete(pointIn(COMPLETE, 'area(\n', 'area(\n'.length - 1));
    equal(labels(answer), ['p'], 'a call offers its parameters');
    equal(itemFor(answer, 'p').detail, '&Point', 'a parameter carries its type');
    equal(itemFor(answer, 'p').kind, 6, 'a parameter is a Variable');
  }
  // A receiver whose type is unknown: no completion rather than a wrong list.
  {
    const answer = await complete(pointIn(COMPLETE, 'ghost.\n', 'ghost.\n'.length - 1));
    equal(answer.result.items, [], 'an unknown receiver offers nothing');
  }
  // Shadowing: the inner binding of a name is the one the editor is offered.
  {
    const inner = await complete(pointIn(COMPLETE, '\n        val\n', '\n        val'.length));
    equal(itemFor(inner, 'value').detail, '&str', 'the innermost binding wins');
    const outer = await complete(pointIn(COMPLETE, '\n    va\n}', '\n    va'.length));
    equal(itemFor(outer, 'value').detail, 'u64', 'outside the block the outer binding is offered');
  }
  // A method call's hover is its signature.
  {
    const answer = await client.request(nextId(), 'textDocument/hover', {
      textDocument: { uri }, position: pointIn(COMPLETE, 'point.sum()', 7),
    });
    ok(answer.result.contents.value.includes('fn sum(&self) -> u64'), 'a method call shows its signature, receiver as written');
  }
  equal((await complete({ line: 90, character: 0 })).error.code, -32602, 'a bad completion position is an error');
  equal(await client.stop(), 0, 'clean exit');
  equal(client.stderr, '', 'no stderr noise');
}

// --- 9. Rename: locals, parameters, items and fields; refusals and errors -----------
{
  const client = new Client();
  await client.initialize();
  const RENAME = [
    'module rename;',
    'struct Point {',
    '    x: u64,',
    '    y: u64',
    '}',
    'fn add(a: u64, b: u64) -> u64 {',
    '    return a + b;',
    '}',
    'fn main() {',
    '    p := Point { x: 1, y: 2 };',
    '    a := 1;',
    '    {',
    '        a := 2;',
    '        println(f"{a}");',
    '    }',
    '    println(f"{a}");',
    '    tag := "héllo 😀"; trinket := add(p.x, a);',
    '    note := "a x trinket p";',
    '    // a x trinket p',
    '    println(f"{trinket}");',
    '}',
    '',
    'struct Pair {',
    '    x: string',
    '}',
    '',
    'fn pair() {',
    '    pair := Pair { x: "text" };',
    '    println(f"{pair.x}");',
    '}',
    '',
    'fn lone(b: u64) -> u64 {',
    '    return b;',
    '}',
    '',
  ].join('\n');
  const uri = 'file:///virtual/rename.grl';
  await client.open(uri, 1, RENAME);
  const renameAt = (position, newName = 'renamed') =>
    client.request(nextId(), 'textDocument/rename', { textDocument: { uri }, position, newName });
  const prepareAt = (position) => client.request(nextId(), 'textDocument/prepareRename', { textDocument: { uri }, position });
  const edits = async (position) => (await renameAt(position)).result.changes[uri];

  // prepareRename answers the identifier's range and its text as the placeholder.
  {
    const position = pointIn(RENAME, 'trinket := add', 2);
    const prepared = await prepareAt(position);
    equal(prepared.result.range, rangeIn(RENAME, 'trinket := add', 7), 'prepareRename gives the name range');
    equal(prepared.result.placeholder, 'trinket', 'prepareRename gives the name');
  }
  // A local: the declaration and every use that resolves to it.
  {
    const found = await edits(pointIn(RENAME, 'trinket := add', 2));
    equal(found.length, 2, 'the binding and its use are the edits');
    for (const span of found) {
      equal(sliceRange(RENAME, span.range), 'trinket', 'each edit covers exactly the identifier');
    }
    equal(found[0].range.start.line, 16, 'the declaration on the non-ASCII line is edited first');
    equal(found[1].range.start.line, 19, 'the use is edited too');
    // The string and the comment that spell the same name are not touched.
    ok(!found.some(span => span.range.start.line === 17 || span.range.start.line === 18),
      'string and comment text are never edited');
  }
  // A shadowed binding: only its own uses, never the shadowed one's.
  {
    const inner = await edits(pointIn(RENAME, 'println(f"{a}");\n    }\n', 'println(f"{'.length));
    equal(inner.length, 2, 'the shadowing binding has its own two edits');
    equal(inner.map(span => span.range.start.line), [12, 13], 'the inner declaration and use');
  }
  {
    const outer = await edits(pointIn(RENAME, 'println(f"{a}");\n    tag', 11));
    equal(outer.length, 3, 'the outer binding has three edits');
    equal(outer.map(span => span.range.start.line), [10, 15, 16], 'declaration and both uses');
  }
  // A parameter.
  {
    const found = await edits(pointIn(RENAME, 'b: u64)', 0), 'renamed');
    equal(found.length, 2, 'a parameter renames its declaration and use');
    equal(found.map(span => span.range.start.line), [5, 6], 'parameter declaration and use');
    ok(!found.some(span => span.range.start.line > 20), 'a same-named parameter of another function is untouched');
    equal(found[0].newText, 'renamed', 'the edit carries the new name');
  }
  // A function, a record and a field.
  {
    const fn = await edits(pointIn(RENAME, 'add(p.x', 1));
    equal(fn.length, 2, 'a function renames its declaration and call');
    equal(fn.map(span => span.range.start.line), [5, 16], 'function declaration and call');
  }
  {
    const record = await edits(pointIn(RENAME, 'Point { x: 1', 2));
    equal(record.length, 2, 'a record renames its declaration and literal');
    equal(record.map(span => span.range.start.line), [1, 9], 'record declaration and literal');
  }
  // A rename asked for at the literal's label reaches the same field.
  {
    const atLabel = await edits(pointIn(RENAME, 'x: 1, y: 2', 0));
    const atAccess = await edits(pointIn(RENAME, 'p.x, a', 2));
    equal(atLabel, atAccess, 'the label and the access resolve to the same field');
  }
  {
    const field = await edits(pointIn(RENAME, 'p.x, a', 2));
    equal(field.length, 3, 'a field renames its declaration, the literal label and the access');
    equal(field.map(span => span.range.start.line), [2, 9, 16], 'field declaration, label and access');
    for (const span of field) {
      equal(sliceRange(RENAME, span.range), 'x', 'each field edit is the field name');
    }
    // `Pair` has a field of the same name and is a different field: untouched.
    ok(!field.some(span => span.range.start.line >= 22), 'a same-named field of another record is not renamed');
  }
  const nested = 'fn main() { x:=1; { x:=2; println(f"{x}"); } { y:=3; println(f"{x}"); println(f"{y}"); } }';
  const nestedUri = 'file:///virtual/nested.grl';
  await client.open(nestedUri, 3, nested);
  const tryRename = (name, newName, version = 3) => client.request(nextId(), 'textDocument/rename', {
    textDocument: { uri: nestedUri, version }, position: pointIn(nested, name, 0), newName });
  for (const reply of [await tryRename('x:=1', 'y'), await tryRename('y:=3', 'x'),
    await tryRename('x:=1', 'longer', 2), await tryRename('y:=3', 'if')]) {
    equal(reply.error, { code: -32602, message: 'E6104: rename would change a binding' }, 'reject capture or stale rename');
    ok(!reply.result, 'no partial edit');
  }
  const fresh = (await tryRename('x:=1', 'longer')).result.changes[nestedUri];
  equal(fresh.map(e => e.range.start.character), [nested.indexOf('x'), nested.lastIndexOf('x')], 'sibling is not an ancestor');
  // Refusals: a keyword, a builtin, and anything the server cannot name.
  {
    const keyword = await renameAt(pointIn(RENAME, 'fn add', 0));
    equal(keyword.error.code, -32001, 'renaming a keyword is refused');
    ok(/keyword/.test(keyword.error.message), `refusal says why: ${keyword.error.message}`);
    const builtin = await renameAt(pointIn(RENAME, 'println(f"{a}");\n    tag', 1));
    equal(builtin.error.code, -32001, 'renaming a builtin is refused');
    equal((await prepareAt(pointIn(RENAME, 'println(f"{a}");\n    tag', 1))).result, null,
      'prepareRename answers null for a name it will not rename');
    const nothing = await prepareAt({ line: 0, character: 0 });
    ok(nothing.result === null || nothing.error, 'a position with no name answers null or an error');
    equal((await renameAt({ line: 95, character: 0 })).error.code, -32602, 'a bad rename position is an error');
    equal((await renameAt(pointIn(RENAME, 'trinket := add', 2), 'not a name')).error.code, -32602,
      'a newName that is not an identifier is an error');
    equal((await renameAt(pointIn(RENAME, 'trinket := add', 2), '')).error.code, -32602,
      'an empty newName is an error');
  }
  equal(await client.stop(), 0, 'clean exit');
  equal(client.stderr, '', 'no stderr noise');
}

// A capable client gets an explicit compare-before-apply version on each touched buffer.
{
  const client = new Client();
  await client.initialize(1, { workspace: { workspaceEdit: { documentChanges: true } } });
  const uri = 'file:///virtual/versioned.grl';
  const text = 'fn main() { n := 42; println(f"{n}"); }\n';
  await client.open(uri, 17, text);
  const edit = await client.request(2, 'textDocument/rename', {
    textDocument: { uri }, position: pointIn(text, 'n := 42', 0), newName: 'count',
  });
  equal(edit.result.documentChanges.map(d => d.textDocument), [{uri, version: 17}], 'rename guards the target version');
  equal(edit.result.documentChanges[0].edits.length, 2, 'both uses in one atomic versioned edit');
  equal(await client.stop(), 0, 'clean exit');
}

// --- 10. Rename across open documents, and refusals for unopened modules ------------
{
  const client = new Client();
  await client.initialize();
  const LIB = [
    'module mathlib;', '', 'pub struct Bundle {', '    pub item: u64,', '    pub other: u64', '}', '',
    'pub fn helper(a: u64) -> u64 {', '    return a;', '}', '',
  ].join('\n');
  const APP = [
    'module app;', '', 'use mathlib;', 'use mathlib::Bundle;', '',
    'fn main() {', '    x := mathlib::helper(1);',
    '    b := Bundle { item: 2, other: 3 };',
    '    println(f"{b.item}");', '    println(f"{x}");', '}', '',
  ].join('\n');
  const OTHER = ['module other;', '', 'use somewhere;', '', 'fn main() {', '    y := somewhere::thing(1);', '    println(f"{y}");', '}', ''].join('\n');
  const lib = 'file:///virtual/mathlib.grl';
  const app = 'file:///virtual/app.grl';
  const other = 'file:///virtual/other.grl';
  // These documents are modules, not executables: `grail check` cannot compile one on its
  // own, so they are opened without waiting for a publication that will never come. What
  // the rename asks about is the open buffer, which is all the server indexes.
  for (const [uri, text] of [[lib, LIB], [app, APP], [other, OTHER]]) {
    client.notify('textDocument/didOpen', { textDocument: { uri, languageId: 'grail', version: 1, text } });
  }
  const renameAt = (uri, position, newName = 'renamed') =>
    client.request(nextId(), 'textDocument/rename', { textDocument: { uri }, position, newName });

  // Renaming the declaration renames the qualified use in the other document.
  {
    const answer = await renameAt(lib, pointIn(LIB, 'helper(a', 2));
    const changes = answer.result.changes;
    equal(Object.keys(changes).sort(), [app, lib].sort(), 'both documents are edited');
    equal(changes[lib].length, 1, 'the declaration');
    equal(changes[app].length, 1, 'the qualified use');
    equal(sliceRange(LIB, changes[lib][0].range), 'helper', 'the declaration edit is the name');
    equal(sliceRange(APP, changes[app][0].range), 'helper', 'the use edit is the name');
  }
  // Renaming the qualified use finds the declaration in the other document.
  {
    const answer = await renameAt(app, pointIn(APP, 'helper(1)', 1));
    const changes = answer.result.changes;
    equal(Object.keys(changes).sort(), [app, lib].sort(), 'the use renames the declaration too');
    equal(changes[lib].length, 1, 'the declaration is edited once');
  }
  // A local in one document stays in that document.
  {
    const answer = await renameAt(app, pointIn(APP, 'x := mathlib', 1));
    equal(Object.keys(answer.result.changes), [app], 'a local rename stays in its document');
    equal(answer.result.changes[app].length, 2, 'its declaration and use');
  }
  // A record field across documents: the declaration, the literal label and the access.
  {
    const answer = await renameAt(lib, pointIn(LIB, 'item: u64', 1), 'part');
    const changes = answer.result.changes;
    equal(Object.keys(changes).sort(), [app, lib].sort(), 'the field rename reaches both documents');
    equal(changes[lib].length, 1, 'the field declaration');
    equal(changes[app].length, 2, 'the literal label and the access in the other document');
    for (const span of changes[app]) {
      equal(sliceRange(APP, span.range), 'item', 'each edit covers the field name');
    }
  }
  // A module that is not open cannot be renamed soundly, and its members are not guessed.
  {
    const answer = await renameAt(other, pointIn(OTHER, 'thing(1)', 1));
    equal(answer.error.code, -32001, 'an unopened module refuses rename');
    ok(answer.error.message.includes('somewhere'), `the refusal names the module: ${answer.error.message}`);
    const hovered = await client.request(nextId(), 'textDocument/hover', {
      textDocument: { uri: other }, position: pointIn(OTHER, 'thing(1)', 1),
    });
    equal(hovered.result, null, 'and nothing is guessed about it on hover');
  }
  equal(await client.stop(), 0, 'clean exit');
  equal(client.stderr, '', 'no stderr noise');
}

// --- 10b. The 0.4.0 surface: receivers, pub fields, distinct, typed enums, postfix deref ---
{
  const client = new Client();
  await client.initialize();
  const MODERN = [
    'module modern;',
    '',
    '/// A nominal id.',
    'pub distinct EntityId = u32;',
    'enum Mode: u8 {',
    '    Opaque = 0,',
    '    Alpha = 1',
    '}',
    'pub struct Cell {',
    '    pub value: u64,',
    '    pub(package) next: u64,',
    '    secret: u64 = 0',
    '}',
    'impl Cell {',
    '    pub fn get(&self) -> u64 {',
    '        return self.value;',
    '    }',
    '    pub fn bump(&mut self) {',
    '        self.value += 1;',
    '    }',
    '}',
    'fn deref(r: &Cell) -> u64 {',
    '    return r.*.value;',
    '}',
    'fn pick(m: Mode) -> u64 {',
    '    return match m {',
    '        .Opaque => 0,',
    '        .Alpha => 1',
    '    };',
    '}',
    'pub fn main() {',
    '    mut cell := Cell { value: 1, next: 2, .. };',
    '    cell.bump();',
    '    id := EntityId(7);',
    '    xs := []u64[1, 2, 3];',
    '    for i, x in &xs {',
    '        println(f"{i + x.*}");',
    '    }',
    '    label := f"cell {cell.get()}";',
    '    raw := b"raw";',
    '    defer println(f"{raw.len()}");',
    '    println(label);',
    '    println(f"{deref(&cell) + id.u32().u64() + pick(.Alpha)}");',
    '}',
    '',
  ].join('\n');
  const uri = 'file:///virtual/modern.grl';
  const published = await client.open(uri, 1, MODERN);
  equal(published.params.diagnostics, [], `the 0.4.0 fixture checks cleanly: ${JSON.stringify(published.params.diagnostics)}`);
  const hoverText = async (needle, inside) => {
    const answer = await client.request(nextId(), 'textDocument/hover', { textDocument: { uri }, position: pointIn(MODERN, needle, inside) });
    return answer.result?.contents.value ?? null;
  };
  ok((await hoverText('fn get(', 3)).includes('fn get(&self) -> u64'), 'a `&self` method signature is shown as written');
  ok((await hoverText('cell.bump()', 5)).includes('fn bump(&mut self)'), 'a `&mut self` method signature is shown as written');
  ok((await hoverText('self.value;', 6)).includes('value: u64'), 'a field reached through `&self`');
  const record = await hoverText('Cell {\n', 0);
  ok(record.includes('struct Cell { value: u64, next: u64, secret: u64 }'), `pub and pub(package) are not field names: ${record}`);
  ok((await hoverText('EntityId = u32', 0)).includes('distinct EntityId = u32'), 'a distinct type shows its representation');
  ok((await hoverText('id := EntityId', 0)).includes('id: EntityId'), 'a distinct constructor call has the distinct type');
  ok((await hoverText('Mode: u8', 0)).includes('enum Mode'), 'a typed enum is an enum');
  ok((await hoverText('cell := Cell', 0)).includes('cell: Cell'), '`mut x := e` binds x');
  ok((await hoverText('i, x in', 0)).includes('i: u64'), 'the index of `for i, x in` is a u64');
  ok((await hoverText('x in &xs', 0)).includes('x: u64'), 'the element of `for i, x in` has the element type');
  ok((await hoverText('value;\n}\nfn pick', 0)).includes('value: u64'), 'a field after a postfix `.*` dereference');
  ok((await hoverText('label := f', 0)).includes('label: string'), 'an f-string is an owned string');
  ok((await hoverText('raw := b', 0)).includes('raw: &[u8]'), 'a byte string is a byte slice');
  const keywords = await client.request(nextId(), 'textDocument/completion', { textDocument: { uri }, position: pointIn(MODERN, '    defer', 4) });
  const offered = keywords.result.items.map(item => item.label);
  for (const word of ['defer', 'errdefer', 'distinct']) ok(offered.includes(word), `the keyword ${word} is offered`);
  ok(!offered.includes('unit'), 'the removed `unit` keyword is not offered');
  equal(await client.stop(), 0, 'clean exit');
  equal(client.stderr, '', 'no stderr noise');
}

// --- 11. A buffer that is being typed is never fatal -------------------------------
// The strict lexer asserts on an unterminated string; the server's own scanner must not,
// or the first keystroke inside a literal would take the session down.
{
  const client = new Client();
  await client.initialize();
  const uri = 'file:///virtual/typing.grl';
  const HALF = 'fn main() {\n    s := "hej\n    x := 1;\n    println(f"{x}");\n}\n';
  client.notify('textDocument/didOpen', { textDocument: { uri, languageId: 'grail', version: 1, text: HALF } });
  const answer = await client.request(nextId(), 'textDocument/hover', {
    textDocument: { uri }, position: pointIn(HALF, 'x := 1', 1),
  });
  ok(answer.result && answer.result.contents.value.includes('x: u64'), 'hover works inside a half-typed buffer');
  const items = await client.request(nextId(), 'textDocument/completion', {
    textDocument: { uri }, position: pointIn(HALF, 'println(f"{x}")', 11),
  });
  ok(Array.isArray(items.result.items) && items.result.items.length > 0, 'completion works too');
  // An unterminated character literal is not fatal either.
  const quote = 'fn main() {\n    c := \'a\n}\n';
  client.notify('textDocument/didChange', { textDocument: { uri, version: 2 }, contentChanges: [{ text: quote }] });
  const after = await client.request(nextId(), 'textDocument/hover', {
    textDocument: { uri }, position: pointIn(quote, 'c :=', 0),
  });
  ok(after.result === null || after.result.contents, 'the session still answers after an unterminated quote');
  equal(await client.stop(), 0, 'clean exit');
}

// --- 12. Project-aware diagnostics, dirty sibling buffers, cross-file definition ---
{
  const projRoot = join(work, 'demo-proj');
  const projSrc = join(projRoot, 'src');
  const extraRoot = join(work, 'extra-dep');
  const extraSrc = join(extraRoot, 'src');
  mkdirSync(projSrc, { recursive: true });
  mkdirSync(extraSrc, { recursive: true });

  writeFileSync(join(projRoot, 'grail.toml'), [
    '[package]',
    'name = "demo"',
    'version = "0.1.0"',
    '',
    '[dependencies]',
    'extra = { path = "../extra-dep" }',
    '',
  ].join('\n'));
  writeFileSync(join(extraRoot, 'grail.toml'), [
    '[package]',
    'name = "extra"',
    'version = "0.1.0"',
    '',
  ].join('\n'));

  const EXTRA = [
    'module extra;',
    '',
    '/// Doubles a number.',
    'pub fn twice(n: u64) -> u64 {',
    '    return n * 2;',
    '}',
    '',
  ].join('\n');
  const HELPER = [
    'module helper;',
    '',
    '/// Adds one to x.',
    'pub fn foo(x: u64) -> u64 {',
    '    return x + 1;',
    '}',
    '',
    'pub struct Boxed {',
    '    pub val: u64',
    '}',
    '',
  ].join('\n');
  const MAIN = [
    'use helper;',
    'use extra;',
    '',
    'fn main() {',
    '    b := helper::Boxed { val: helper::foo(extra::twice(10)) };',
    '    println(f"{b.val}");',
    '}',
    '',
  ].join('\n');

  const extraPath = join(extraSrc, 'extra.grl');
  const helperPath = join(projSrc, 'helper.grl');
  const mainPath = join(projSrc, 'main.grl');
  writeFileSync(extraPath, EXTRA);
  writeFileSync(helperPath, HELPER);
  writeFileSync(mainPath, MAIN);

  const extraUri = pathToFileURL(extraPath).href;
  const helperUri = pathToFileURL(helperPath).href;
  const mainUri = pathToFileURL(mainPath).href;

  const client = new Client();
  await client.initialize(1, { rootUri: pathToFileURL(projRoot).href });

  // Opening src/main.grl alone resolves both sibling `src/helper.grl` and local path dep `../extra-dep/src/extra.grl`.
  const mainClean = await client.open(mainUri, 1, MAIN);
  equal(mainClean.params.diagnostics, [], `project main.grl has 0 diagnostics: ${JSON.stringify(mainClean.params.diagnostics)}`);

  // Cross-file go-to-definition works BEFORE helper.grl or extra.grl is open in the editor.
  {
    const defFoo = await client.request(nextId(), 'textDocument/definition', {
      textDocument: { uri: mainUri }, position: pointIn(MAIN, 'foo(extra', 1),
    });
    equal(defFoo.result?.uri, helperUri, 'definition on helper::foo jumps to unopened src/helper.grl');
    equal(defFoo.result?.range, rangeIn(HELPER, 'foo(x: u64)', 3), 'definition range covers `foo` declaration');

    const defBoxed = await client.request(nextId(), 'textDocument/definition', {
      textDocument: { uri: mainUri }, position: pointIn(MAIN, 'Boxed {', 2),
    });
    equal(defBoxed.result?.uri, helperUri, 'definition on helper::Boxed jumps to src/helper.grl');
    equal(defBoxed.result?.range, rangeIn(HELPER, 'Boxed {', 5), 'definition range covers `Boxed` struct');

    const defField = await client.request(nextId(), 'textDocument/definition', {
      textDocument: { uri: mainUri }, position: pointIn(MAIN, 'b.val', 2),
    });
    equal(defField.result?.uri, helperUri, 'definition on b.val jumps to field in src/helper.grl');
    equal(defField.result?.range, rangeIn(HELPER, 'val: u64', 3), 'definition range covers `val` field');

    const defTwice = await client.request(nextId(), 'textDocument/definition', {
      textDocument: { uri: mainUri }, position: pointIn(MAIN, 'twice(10)', 2),
    });
    equal(defTwice.result?.uri, extraUri, 'definition on extra::twice jumps to path dependency');
    equal(defTwice.result?.range, rangeIn(EXTRA, 'twice(n: u64)', 5), 'definition range covers `twice`');

    const defMod = await client.request(nextId(), 'textDocument/definition', {
      textDocument: { uri: mainUri }, position: pointIn(MAIN, 'use helper;', 5),
    });
    equal(defMod.result?.uri, helperUri, 'definition on `use helper;` jumps to src/helper.grl');
  }

  // Hover and completion also see unopened sibling and path-dependency modules on disk.
  {
    const hov = await client.request(nextId(), 'textDocument/hover', {
      textDocument: { uri: mainUri }, position: pointIn(MAIN, 'foo(extra', 1),
    });
    ok(hov.result?.contents.value.includes('fn foo(x: u64) -> u64'), 'hover sees unopened helper::foo signature');
    ok(hov.result?.contents.value.includes('Adds one to x.'), 'hover sees unopened helper::foo doc comment');

    const hovExtra = await client.request(nextId(), 'textDocument/hover', {
      textDocument: { uri: mainUri }, position: pointIn(MAIN, 'twice(10)', 1),
    });
    ok(hovExtra.result?.contents.value.includes('fn twice(n: u64) -> u64'), 'hover sees unopened path dep signature');
  }

  // Opening src/helper.grl (a library module with no `main`) checks cleanly without a false "no main" error.
  const helperOpen = await client.open(helperUri, 1, HELPER);
  equal(helperOpen.params.diagnostics, [], `library helper.grl has 0 diagnostics: ${JSON.stringify(helperOpen.params.diagnostics)}`);
  // Drain the dependent re-check notification published for main.grl when helper.grl opened.
  const mainAfterHelperOpen = await client.diagnostics(mainUri);
  equal(mainAfterHelperOpen.params.diagnostics, [], 'main.grl remains clean after opening helper.grl');

  // Editing src/helper.grl in-memory updates diagnostics on src/main.grl immediately without touching disk.
  const HELPER_TWO_ARGS = [
    'module helper;',
    '',
    '',
    '/// Adds two numbers.',
    'pub fn foo(x: u64, y: u64) -> u64 {',
    '    return x + y;',
    '}',
    '',
    'pub struct Boxed {',
    '    pub val: u64',
    '}',
    '',
  ].join('\n');
  const helperChanged = await client.change(helperUri, 2, HELPER_TWO_ARGS);
  equal(helperChanged.params.diagnostics, [], 'edited helper.grl itself is valid');
  const mainBroken = await client.diagnostics(mainUri);
  equal(mainBroken.params.diagnostics.length, 1, 'editing helper.grl in-memory updates diagnostics on main.grl');
  ok(mainBroken.params.diagnostics[0].message.includes('`y`'), `arity error on main.grl: ${mainBroken.params.diagnostics[0].message}`);
  equal(readFileSync(helperPath, 'utf8'), HELPER, 'disk file src/helper.grl was never modified');

  // Go-to-definition uses the live edited buffer (shifted by 1 line), not stale disk content.
  const defMoved = await client.request(nextId(), 'textDocument/definition', {
    textDocument: { uri: mainUri }, position: pointIn(MAIN, 'foo(extra', 1),
  });
  equal(defMoved.result?.uri, helperUri, 'definition still points at helper.grl');
  equal(defMoved.result?.range, rangeIn(HELPER_TWO_ARGS, 'foo(x: u64', 3), 'definition range reflects unsaved line shift');

  // Introducing an error inside helper.grl reports it on helper.grl without failing main.grl's check.
  const HELPER_BAD = 'module helper;\npub fn foo(x: u64) -> u64 {\n    return nope(x);\n}\npub struct Boxed { pub val: u64 }\n';
  const helperErr = await client.change(helperUri, 3, HELPER_BAD);
  equal(helperErr.params.diagnostics.length, 1, 'error inside helper.grl is reported on helper.grl');
  equal(helperErr.params.diagnostics[0].code, 'E0002', 'helper.grl gets the real compiler error code');
  const mainWhileHelperBad = await client.diagnostics(mainUri);
  equal(mainWhileHelperBad.params.diagnostics, [], 'error in imported helper.grl does not attach to main.grl');

  // Closing the dirty helper.grl discards unsaved edits and reverts main.grl diagnostics to disk state!
  const helperDirtyAgain = await client.change(helperUri, 4, HELPER_TWO_ARGS);
  equal(helperDirtyAgain.params.diagnostics, [], 'dirty two-arg helper.grl is valid on its own');
  const mainBrokenAgain = await client.diagnostics(mainUri);
  equal(mainBrokenAgain.params.diagnostics.length, 1, 'main.grl sees arity error again');
  client.notify('textDocument/didClose', { textDocument: { uri: helperUri } });
  const helperClosed = await client.diagnostics(helperUri);
  equal(helperClosed.params.diagnostics, [], 'closing helper.grl clears its diagnostics');
  const mainReverted = await client.diagnostics(mainUri);
  equal(mainReverted.params.diagnostics, [], 'closing dirty helper.grl reverts main.grl diagnostics to disk');

  // A file in `tests/` walks up to `grail.toml` to find `<project_root>/src`, supports bare
  // `use helper::foo;` definition, and completes `helper::` from disk without opening `helper.grl`.
  const projTests = join(projRoot, 'tests');
  mkdirSync(projTests, { recursive: true });
  const TEST_FILE = [
    'use helper;',
    'use helper::foo;',
    '',
    'fn main() {',
    '    x := foo(5);',
    '    y := helper::',
    '    println(f"{x}");',
    '}',
    '',
  ].join('\n');
  const testPath = join(projTests, 'check_helper.grl');
  writeFileSync(testPath, TEST_FILE);
  const testUri = pathToFileURL(testPath).href;
  const TEST_CLEAN = [
    'use helper::foo;',
    '',
    'fn main() {',
    '    x := foo(5);',
    '    println(f"{x}");',
    '}',
    '',
  ].join('\n');
  const testCleanDiag = await client.open(testUri, 1, TEST_CLEAN);
  equal(testCleanDiag.params.diagnostics, [], 'tests/ file walks up to grail.toml and resolves src/helper.grl');
  const bareImportDef = await client.request(nextId(), 'textDocument/definition', {
    textDocument: { uri: testUri }, position: pointIn(TEST_CLEAN, 'foo(5)', 1),
  });
  equal(bareImportDef.result?.uri, helperUri, 'bare use of `use helper::foo;` jumps to src/helper.grl');
  equal(bareImportDef.result?.range, rangeIn(HELPER, 'foo(x: u64)', 3), 'bare imported fn definition range');

  // Switch to the completion buffer (mid-edit after `helper::`) and check cross-file completions from disk.
  client.notify('textDocument/didChange', {
    textDocument: { uri: testUri, version: 2 },
    contentChanges: [{ text: TEST_FILE }],
  });
  const modComp = await client.request(nextId(), 'textDocument/completion', {
    textDocument: { uri: testUri }, position: pointIn(TEST_FILE, 'helper::\n', 'helper::'.length),
  });
  const modLabels = modComp.result.items.map(i => i.label);
  ok(modLabels.includes('foo') && modLabels.includes('Boxed'), `completion after helper:: sees unopened disk module: ${modLabels}`);

  // Percent-encoded `%20` directory path resolves sibling modules and cross-file definitions cleanly.
  const spaceDir = join(work, 'my project', 'src');
  mkdirSync(spaceDir, { recursive: true });
  const SIB = 'module sib;\npub fn greet() -> u64 {\n    return 7;\n}\n';
  const SPACE_MAIN = 'use sib;\nfn main() {\n    println(f"{sib::greet()}");\n}\n';
  const sibPath = join(spaceDir, 'sib.grl');
  const spaceMainPath = join(spaceDir, 'main.grl');
  writeFileSync(sibPath, SIB);
  writeFileSync(spaceMainPath, SPACE_MAIN);
  const sibUri = pathToFileURL(sibPath).href;
  const spaceMainUri = pathToFileURL(spaceMainPath).href;
  ok(spaceMainUri.includes('%20'), `URI carries %20 escape: ${spaceMainUri}`);
  const spaceDiag = await client.open(spaceMainUri, 1, SPACE_MAIN);
  equal(spaceDiag.params.diagnostics, [], `project in path with spaces checks cleanly: ${JSON.stringify(spaceDiag.params.diagnostics)}`);
  const spaceDef = await client.request(nextId(), 'textDocument/definition', {
    textDocument: { uri: spaceMainUri }, position: pointIn(SPACE_MAIN, 'greet()', 2),
  });
  equal(spaceDef.result?.uri, sibUri, 'cross-file definition encodes spaces as %20 cleanly');
  equal(spaceDef.result?.range, rangeIn(SIB, 'greet()', 5), 'cross-file definition range in spaced path');

  equal(await client.stop(), 0, 'clean exit');
  equal(client.stderr, '', 'no stderr noise');
}

// --- 13. Diagnostic severity mapping (warning -> 2, error/default -> 1) ------------
{
  const fakeCompiler = join(work, 'fake-grail-warnings.sh');
  writeFileSync(fakeCompiler, [
    '#!/bin/sh',
    'diag=""',
    'target=""',
    'while [ $# -gt 0 ]; do',
    '  case "$1" in',
    '    --diagnostics-json) diag="$2"; shift 2 ;;',
    '    --module-root) shift 2 ;;',
    '    check|--no-entry) shift ;;',
    '    *) target="$1"; shift ;;',
    '  esac',
    'done',
    'if [ "$target" = "foreign_only.grl" ]; then',
    '  printf \'{"version":1,"event":"diagnostic","file":"other.grl","line":1,"col":1,"col_end":4,"severity":"warning","code":"W0001","message":"unused in other"}\\n\' >"$diag"',
    '  exit 0',
    'fi',
    'cat >"$diag" <<EOF',
    '{"version":1,"event":"diagnostic","file":"$target","line":1,"col":1,"col_end":3,"severity":"warning","code":"W0001","message":"unused binding"}',
    '{"version":1,"event":"diagnostic","file":"$target","line":2,"col":5,"col_end":12,"severity":"error","code":"E0001","message":"explicit error"}',
    '{"version":1,"event":"diagnostic","file":"$target","line":2,"col":5,"col_end":12,"code":"E0002","message":"default severity error"}',
    '{"version":1,"event":"diagnostic","file":"$target","line":1,"col":4,"col_end":8,"severity":"information","code":"I0001","message":"info note"}',
    '{"version":1,"event":"diagnostic","file":"$target","line":1,"col":4,"col_end":8,"severity":"hint","code":"H0001","message":"hint note"}',
    'EOF',
    'exit 0',
    '',
  ].join('\n'));
  chmodSync(fakeCompiler, 0o755);

  const client = new Client({ env: { GRAIL_LSP_COMPILER: fakeCompiler, GRAIL_HOME: root } });
  await client.initialize();
  const warnUri = 'file:///virtual/warn_test.grl';
  const warnPub = await client.open(warnUri, 1, GOOD);
  equal(warnPub.params.diagnostics.length, 5, 'all 5 structured records are published on exit 0');
  equal(warnPub.params.diagnostics.map(d => d.severity), [2, 1, 1, 3, 4], 'warning->2, error->1, omitted->1, info->3, hint->4');
  equal(warnPub.params.diagnostics[0].code, 'W0001', 'warning preserves compiler code');
  equal(warnPub.params.diagnostics[0].message, 'unused binding', 'warning preserves compiler message');

  const foreignUri = 'file:///virtual/foreign_only.grl';
  const foreignPub = await client.open(foreignUri, 1, GOOD);
  equal(foreignPub.params.diagnostics, [], 'a warning in another file publishes [] rather than failing');
  ok(!client.messages.some(m => m.method === 'window/showMessage'), 'no false environment failure popup');

  equal(await client.stop(), 0, 'clean exit');
  equal(client.stderr, '', 'no stderr noise');
}

// --- 14. documentSymbol (outline) and cross-file references ------------------------
{
  const symDir = join(work, 'sym-refs-proj');
  const symSrc = join(symDir, 'src');
  mkdirSync(symSrc, { recursive: true });
  writeFileSync(join(symDir, 'grail.toml'), '[package]\nname = "symrefs"\nversion = "0.1.0"\n');

  const MOD_LIB = [
    'module shapes;',
    '',
    'const LIMIT: u64 = 100;',
    'pub type Scalar = u64;',
    'pub distinct Meters = u64;',
    '',
    'pub struct Rect {',
    '    pub w: u64,',
    '    pub h: u64',
    '}',
    '',
    'pub enum Kind {',
    '    Flat,',
    '    Solid(u64)',
    '}',
    '',
    'impl Rect {',
    '    pub fn area(&self) -> u64 {',
    '        return self.w * self.h;',
    '    }',
    '}',
    '',
    'pub fn scale(v: u64) -> u64 {',
    '    mut factor := 2;',
    '    {',
    '        factor := 3;',
    '        println(f"{factor}");',
    '    }',
    '    return v * factor;',
    '}',
    '',
  ].join('\n');
  const MOD_APP = [
    'use shapes;',
    '',
    'fn main() {',
    '    r := shapes::Rect { w: shapes::scale(3), h: 4 };',
    '    println(f"{r.w + r.area()}");',
    '}',
    '',
  ].join('\n');

  const libPath = join(symSrc, 'shapes.grl');
  const appPath = join(symSrc, 'main.grl');
  writeFileSync(libPath, MOD_LIB);
  writeFileSync(appPath, MOD_APP);
  const libUri = pathToFileURL(libPath).href;
  const appUri = pathToFileURL(appPath).href;

  const client = new Client();
  await client.initialize();
  await client.open(libUri, 1, MOD_LIB);

  // documentSymbol lists every top-level declaration plus struct fields and enum variants as children.
  const symReply = await client.request(nextId(), 'textDocument/documentSymbol', { textDocument: { uri: libUri } });
  const syms = symReply.result;
  equal(syms.map(s => s.name), ['LIMIT', 'Scalar', 'Meters', 'Rect', 'Kind', 'area', 'scale'],
    'documentSymbol reports all declarations in source order');
  const rectSym = syms.find(s => s.name === 'Rect');
  equal(rectSym.kind, 23, 'struct has SymbolKind.Struct');
  equal(rectSym.children.map(c => c.name), ['w', 'h'], 'struct children are its fields');
  equal(rectSym.children[0].kind, 8, 'field has SymbolKind.Field');
  const kindSym = syms.find(s => s.name === 'Kind');
  equal(kindSym.kind, 10, 'enum has SymbolKind.Enum');
  equal(kindSym.children.map(c => c.name), ['Flat', 'Solid'], 'enum children are its variants');
  equal(kindSym.children[1].kind, 22, 'variant has SymbolKind.EnumMember');
  const areaSym = syms.find(s => s.name === 'area');
  equal(areaSym.kind, 6, 'method has SymbolKind.Method');
  const scaleSym = syms.find(s => s.name === 'scale');
  equal(scaleSym.kind, 12, 'fn has SymbolKind.Function');
  const constSym = syms.find(s => s.name === 'LIMIT');
  equal(constSym.kind, 14, 'const has SymbolKind.Constant');
  equal(sliceRange(MOD_LIB, constSym.selectionRange), 'LIMIT', 'const selectionRange covers its name');
  for (const s of syms) {
    ok(s.range.start.line <= s.selectionRange.start.line && s.selectionRange.end.line <= s.range.end.line,
      `range encloses selectionRange for ${s.name}`);
  }

  // references on `scale` in shapes.grl finds the declaration AND the call in unopened main.grl on disk!
  const scaleRefsAll = await client.request(nextId(), 'textDocument/references', {
    textDocument: { uri: libUri },
    position: pointIn(MOD_LIB, 'scale(v: u64)', 1),
    context: { includeDeclaration: true },
  });
  equal(scaleRefsAll.result.length, 2, 'references finds declaration in shapes.grl and use in unopened main.grl');
  equal(scaleRefsAll.result.map(l => l.uri).sort(), [appUri, libUri].sort(), 'references span both files');

  const scaleRefsUses = await client.request(nextId(), 'textDocument/references', {
    textDocument: { uri: libUri },
    position: pointIn(MOD_LIB, 'scale(v: u64)', 1),
    context: { includeDeclaration: false },
  });
  equal(scaleRefsUses.result.length, 1, 'includeDeclaration: false excludes the declaration');
  equal(scaleRefsUses.result[0].uri, appUri, 'only the call site in main.grl remains');
  equal(scaleRefsUses.result[0].range, rangeIn(MOD_APP, 'scale(3)', 5), 'exact range of call site');

  // references on field `w` finds declaration, `self.w`, `Rect { w: ... }` and `r.w` across files.
  const fieldRefs = await client.request(nextId(), 'textDocument/references', {
    textDocument: { uri: libUri },
    position: pointIn(MOD_LIB, 'pub w: u64', 4),
    context: { includeDeclaration: true },
  });
  equal(fieldRefs.result.length, 4, `field references across files: ${JSON.stringify(fieldRefs.result)}`);

  // references on outer local `factor` excludes the shadowed inner `factor`.
  const localRefs = await client.request(nextId(), 'textDocument/references', {
    textDocument: { uri: libUri },
    position: pointIn(MOD_LIB, 'factor := 2', 1),
    context: { includeDeclaration: true },
  });
  equal(localRefs.result.length, 2, 'outer local references exclude shadowed inner binding');
  equal(localRefs.result.map(l => l.range.start.line), [23, 28], 'outer declaration and return use only');

  const localUsesOnly = await client.request(nextId(), 'textDocument/references', {
    textDocument: { uri: libUri },
    position: pointIn(MOD_LIB, 'factor := 2', 1),
    context: { includeDeclaration: false },
  });
  equal(localUsesOnly.result.length, 1, 'local includeDeclaration: false excludes declaration');
  equal(localUsesOnly.result[0].range.start.line, 28, 'only the return use');

  // Keywords / unresolvable positions return [] for references, and bad params return -32602.
  const kwRefs = await client.request(nextId(), 'textDocument/references', {
    textDocument: { uri: libUri },
    position: pointIn(MOD_LIB, 'pub fn scale', 4),
    context: { includeDeclaration: true },
  });
  equal(kwRefs.result, [], 'references on a keyword answers []');
  const badSym = await client.request(nextId(), 'textDocument/documentSymbol', {});
  equal(badSym.error.code, -32602, 'documentSymbol without textDocument answers -32602');

  equal(await client.stop(), 0, 'clean exit');
  equal(client.stderr, '', 'no stderr noise');
}

// End-to-end `grail lsp` subcommand: locates `grail-lsp` (via GRAIL_LSP or beside `grail`),
// sets GRAIL_LSP_COMPILER to the invoking compiler automatically, and surfaces real compiler
// `$deprecated` warnings (W0001) as LSP Warning (severity 2) diagnostics!
{
  const client = new Client({
    command: compiler,
    args: ['lsp'],
    env: { GRAIL_LSP: server, GRAIL_HOME: root, PATH: process.env.PATH ?? '' },
  });
  const init = await client.request(nextId(), 'initialize', { processId: null, rootUri: null, capabilities: {} });
  ok(init.result && init.result.capabilities && init.result.capabilities.definitionProvider === true, 'grail lsp initialize');
  client.notify('initialized', {});

  const depUri = 'file:///virtual/deprecated_lsp_demo.grl';
  const depSrc = [
    '$deprecated("use fresh instead")',
    'fn old() -> u64 { return 1; }',
    'fn main() { println(f"{old()}"); }',
    '',
  ].join('\n');
  client.notify('textDocument/didOpen', {
    textDocument: { uri: depUri, languageId: 'grail', version: 1, text: depSrc },
  });
  const pub = await client.waitFor(m => m.method === 'textDocument/publishDiagnostics' && m.params?.uri === depUri);
  equal(pub.params.diagnostics.length, 1, `expected 1 W0001 warning via grail lsp: ${JSON.stringify(pub.params.diagnostics)}`);
  equal(pub.params.diagnostics[0].severity, 2, 'real $deprecated warning maps to LSP severity 2 (Warning)');
  equal(pub.params.diagnostics[0].code, 'W0001', 'warning code is W0001');
  ok(pub.params.diagnostics[0].message.includes('use fresh instead'), pub.params.diagnostics[0].message);

  equal(await client.stop(), 0, 'grail lsp clean exit');
  equal(client.stderr, '', 'grail lsp no stderr noise');
}

console.log(`lsp: ${checks} checks passed`);
