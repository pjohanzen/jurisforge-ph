#!/bin/bash
# Runs a check one heavy command at a time through .agents/heavy.sh.
# Under iCloud (project in ~/Documents or ~/Desktop), runs in a mirror copy outside iCloud: "Optimize Mac Storage" offloads node_modules there, so tools stall or crash.
# Outside iCloud (e.g. ~/Dev), runs the command in place: no mirror and no rsync. Edits still go straight to the project files.
# Usage: .agents/check.sh npx vitest run src/lib
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
case "$ROOT/" in
  "$HOME/Documents/"*|"$HOME/Desktop/"*)
    MIRROR="${JF_MIRROR:-/private/tmp/claude-501/-Users-pjohanzen-Documents-Law-App/6d8954a8-5b2d-44b5-979e-eaf93cd273b3/scratchpad/mirror}"
    mkdir -p "$MIRROR"
    exec "$ROOT/.agents/heavy.sh" bash -c '
      rsync -a --delete --exclude /node_modules --exclude /.next --exclude /.git --exclude /test-results --exclude /playwright-report --exclude /next-env.d.ts --exclude "*.tsbuildinfo" "$1/" "$2/" || exit 90
      cd "$2" || exit 91
      [ -d node_modules ] || npm ci --prefer-offline --no-audit --no-fund || exit 92
      shift 2
      "$@"' _ "$ROOT" "$MIRROR" "$@"
    ;;
  *)
    exec "$ROOT/.agents/heavy.sh" "$@"
    ;;
esac
