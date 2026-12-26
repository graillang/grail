#!/bin/bash
# Gate 4: run or resume against one explicitly pinned compiler. See tools/gate4.md.
set -euo pipefail
root=$(cd -P -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd -- "$root"
export SDL_AUDIODRIVER=dummy PATH="$HOME/.bun/bin:$PATH"
exec bun "$root/tools/gate4.mjs" "$@"
