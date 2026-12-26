import { expect, test } from 'bun:test';
import { refusal, kept } from './prover-diagnostics.mjs';

const file = '/tmp/guard[0].grl';
const a = { expect_diag: 'rt_slot', expect_line: 5, expect_column: 7, expect_fn: 'f_4_main_f', expect_kind: 'index' };
const message = 'error[E6221]: f -> rt_slot -> rt_fail';
const site = ` --> ${file}:5:7`;
const output = { status: 1, stderr: `${message}\n = not proved\n${site}` };

test('one refusal at the requested site; keep the column and full call chain', () => {
  const key = refusal(output, file, a);
  expect(key).toBe(`${message}\n5:7`);
  for (const [from, to] of [[':7', ':8'], ['f ->', 'g ->']]) {
    expect(refusal({ ...output, stderr: output.stderr.replace(from, to) }, file, a)).not.toBe(key);
  }
  for (const patch of [{ status: 0 }, { status: 2 }, { signal: 'SIGABRT' }, { error: Error('timeout') },
    { stdout: 'error: unrelated' }, { stderr: `error[E6221]: other\n${site}\n5 | rt_slot` },
    { stderr: `${message}\n${site.replace(':5:', ':6:')}\n${site}` }, { stderr: message }]) {
    expect(refusal({ ...output, ...patch }, file, a)).toBeUndefined();
  }
  expect(refusal(output, '/tmp/other.grl', a)).toBeUndefined();
});

test('one check row must supply the function, file, site and kind together', () => {
  const row = `  f_4_main_f\t${file}:5:7\tindex`;
  expect(kept(row, file, a)).toBeTrue();
  for (const [from, to] of [[':7', ':8'], [':5:', ':6:'], ['f_4', 'other_f_4'], [file, 'other'], ['index', 'overflow']]) {
    expect(kept(row.replace(from, to), file, a)).toBeFalse();
  }
  expect(kept(`${row.replace('index', 'overflow')}\n${row.replace(':7', ':8')}`, file, a)).toBeFalse();
});
