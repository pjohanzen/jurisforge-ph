#!/bin/bash
# Runs one memory-heavy command at a time across all agents. This Mac has 8 GB and froze twice on 24 Dec.
# Usage: .agents/heavy.sh npx tsc --noEmit
LOCK="${TMPDIR:-/tmp}/jurisforge-heavy.lock"
while ! mkdir "$LOCK" 2>/dev/null; do
  owner=$(cat "$LOCK/pid" 2>/dev/null)
  if [ -n "$owner" ] && ! kill -0 "$owner" 2>/dev/null; then rm -rf "$LOCK"; continue; fi
  sleep 2
done
echo $$ > "$LOCK/pid"
trap 'rm -rf "$LOCK"' EXIT
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=2048}"
"$@"
