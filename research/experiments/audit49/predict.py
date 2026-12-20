"""Predict check results before seeing names, explanations or compiler output."""

import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[3]
CARDS = [
    ('fx-once-transfer-all-returns', 'ok', 'Both exits return the owner; the caller drops it after unlock.'),
    ('tfail-linear-indirect-check', 'W0003', 'The worker owns the lease across an indexed read in a callee.'),
    ('fx-once-question-exit', 'E6220', 'On the ? exit, s has not moved into the vector and its drop can block.'),
    ('tfail-linear-deferred-lock', 'E6203', 'A panic skips the deferred close even when the parent catches it.'),
    ('fx-once-reusable-read-after-unlock', 'ok', 'The reusable reader is released after unlock, not inside the call.'),
    ('tfail-linear-consumed-fields', 'ok', 'Neither field still owes a release at the panic.'),
    ('linear-errdefer-double-close', 'E0006', 'The final finish can fail with errdefer still armed for the same ticket.'),
    ('fx-once-generic-residual', 'E6220', 'Reading n leaves s owned; its destructor runs on consuming return.'),
    ('tfail-linear-temporary', 'E6203', 'The first argument is still owned when the second calls a function that panics.'),
    ('fx-once-transfer-both-arms', 'ok', 'Every path moves s out of the callback.'),
    ('tfail-linear-ordinary-result', 'ok', 'A pending result is not by itself a linear resource.'),
    ('fx-once-explicit-disposal-even-when-called', 'E6220', 'The type separately promises safe disposal even if never called.'),
]


def grade(code: str) -> str:
    return 'pass' if code == 'ok' else ('warn' if code.startswith('W') else 'reject')


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['quiz', 'sheet', 'key', 'check'])
    mode = parser.parse_args().mode
    cases = json.loads((ROOT / 'tests/native-cases.json').read_text())
    sources = {case['name']: case.get('source') for case in cases}
    for name, _, _ in CARDS:
        sources[name] = re.sub(r'panic\("[^"]*"\)', 'panic("stopped")', sources[name])
    if mode == 'check':
        compiler = os.environ.get('GRAIL_COMPILER', 'grail')
        env = dict(os.environ, GRAIL_HOME=str(ROOT))
        with tempfile.TemporaryDirectory() as cwd:
            path = Path(cwd) / 'main.grl'
            for name, code, _ in CARDS:
                path.write_text(sources[name])
                proc = subprocess.run([compiler, 'check', '--no-cache', path.name], cwd=cwd,
                                      env=env, text=True, capture_output=True, timeout=60)
                output = proc.stdout + proc.stderr
                codes = re.findall(r'(?:warning|error)\[([EW]\d+)\]', output)
                if proc.returncode != int(grade(code) == 'reject') or codes != ([] if code == 'ok' else [code]):
                    raise SystemExit(f'{name}: expected {code}\n{output}')
        print(f'{len(CARDS)} checks matched; no program was executed.')
        return

    replies = []
    if mode != 'key':
        print('Predict ordinary grail check: pass (clean), warn (accepted), or reject. Which line decides it?')
        for i, (name, _, _) in enumerate(CARDS, 1):
            text = sources[name]
            print(f'\n[{i}]\n{text}')
            if mode == 'quiz':
                reply = ''
                while reply not in ('pass', 'warn', 'reject'):
                    reply = input('pass / warn / reject: ').strip().lower()
                replies.append(reply)
        if mode == 'sheet':
            return
    score = 0
    for i, (_, code, why) in enumerate(CARDS):
        result = grade(code)
        if replies and replies[i] == result:
            score += 1
        given = f' (you: {replies[i]})' if replies else ''
        print(f'{i + 1:2}: {result} {code}{given} — {why}')
    if replies:
        print(f'{score}/{len(CARDS)} categories predicted correctly.')


if __name__ == '__main__':
    main()
