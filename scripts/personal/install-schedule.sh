#!/bin/sh
set -eu

root=$(cd "$(dirname "$0")/../.." && pwd)
bun_bin=${BUN_BIN:-$HOME/.bun/bin/bun}
marker="openbot-personal-upstream"
schedule=${OPENBOT_SYNC_SCHEDULE:-"0 9 * * 1"}
line="$schedule cd $root && mkdir -p .openbot-build/upstream-check && $bun_bin scripts/personal/upstream-check.ts >> .openbot-build/upstream-check/cron.log 2>&1 # $marker"

current=$(crontab -l 2>/dev/null || true)
rest=$(printf '%s\n' "$current" | grep -v "$marker" || true)
{
  [ -z "$rest" ] || printf '%s\n' "$rest"
  printf '%s\n' "$line"
} | crontab -

echo "Installed the upstream check:"
crontab -l | grep "$marker"
