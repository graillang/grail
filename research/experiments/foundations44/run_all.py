"""Run every foundations44 study against one compiler and report which still hold.

    python3 research/experiments/foundations44/run_all.py [STUDY...]

GRAIL defaults to the 0.6.0 release compiler used for the recorded results.
"""
import os
from pathlib import Path
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
DEFAULT = ROOT / 'dist/release-v0.6.0-01a26d93/linux-x86_64/grail-0.6.0-linux-x86_64-compiler'

env = dict(os.environ, GRAIL_HOME=str(ROOT), GRAIL_JOBS='2', PYTHONDONTWRITEBYTECODE='1')
env.setdefault('GRAIL', str(DEFAULT))
if not Path(env['GRAIL']).is_file():
    sys.exit(f'no compiler at {env["GRAIL"]}; set GRAIL')

studies = sorted(p.parent.name for p in HERE.glob('*/run.py'))
chosen = sys.argv[1:] or studies
unknown = sorted(set(chosen) - set(studies))
if unknown:
    sys.exit(f'unknown studies: {", ".join(unknown)}')

failed = []
for name in chosen:
    start = time.monotonic()
    p = subprocess.run([sys.executable, str(HERE / name / 'run.py')], cwd=ROOT, env=env,
                       capture_output=True, text=True)
    seconds = time.monotonic() - start
    status = 'holds' if p.returncode == 0 else f'FAILED ({p.returncode})'
    print(f'{name:12} {status:12} {seconds:6.1f}s')
    if p.returncode:
        failed.append(name)
        print('\n'.join('    ' + line for line in (p.stdout + p.stderr).strip().splitlines()[-12:]))
print(f'{len(chosen) - len(failed)}/{len(chosen)} studies hold')
sys.exit(1 if failed else 0)
