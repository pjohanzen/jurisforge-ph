#!/bin/bash
# Runs a check in a copy of the project that iCloud does not sync.
# Why: Documents is in iCloud with "Optimize Mac Storage" on, so node_modules files get offloaded and tools stall or crash.
# Edit files in the project as usual; this copies them over, then runs the command there, one heavy command at a time.
# Usage: .agents/check.sh npx vitest run src/lib
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MIRROR="${JF_MIRROR:-/private/tmp/claude-501/-Users-pjohanzen-Documents-Law-App/6d8954a8-5b2d-44b5-979e-eaf93cd273b3/scratchpad/mirror}"
mkdir -p "$MIRROR"
exec "$ROOT/.agents/heavy.sh" bash -c '
  rsync -a --delete --exclude /node_modules --exclude /.next --exclude /.git --exclude /test-results --exclude /playwright-report --exclude /next-env.d.ts --exclude "*.tsbuildinfo" "$1/" "$2/" || exit 90
  cd "$2" || exit 91
  [ -d node_modules ] || npm ci --prefer-offline --no-audit --no-fund || exit 92
  shift 2
  "$@"' _ "$ROOT" "$MIRROR" "$@"
