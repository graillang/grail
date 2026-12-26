// Help text can intervene between E6221 and the arrow. Never borrow the
// expected location or failing callee from a later error or source excerpt.
export function refusal(result, file, a) {
  if (result.status !== 1 || result.error || result.signal) return;
  const lines = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.split(/\r?\n/);
  const errors = lines.filter(s => /^error(?:\[|:)/.test(s));
  if (errors.length !== 1) return;
  const [message] = errors;
  if (!message.startsWith('error[E6221]:') || !message.includes(a.expect_diag)) return;
  const row = lines.slice(lines.indexOf(message) + 1).find(s => /^\s*-->/.test(s));
  const site = /^\s*--> (.+):([1-9]\d*):([1-9]\d*)$/.exec(row ?? '');
  if (site && site[1] === file && Number(site[2]) === a.expect_line) {
    return `${message}\n${site[2]}:${site[3]}`;
  }
}

export function kept(report, file, a) {
  return report.split(/\r?\n/).some(row => {
    const [fn, loc, kind, extra] = row.trim().split('\t');
    if (fn !== a.expect_fn || kind !== a.expect_kind || extra !== undefined) return false;
    const site = /^(.+):([1-9]\d*):([1-9]\d*)$/.exec(loc);
    return site?.[1] === file && Number(site[2]) === a.expect_line &&
      (a.expect_column == null || Number(site[3]) === a.expect_column);
  });
}
