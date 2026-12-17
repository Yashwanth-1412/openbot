# Personal fork workflow

This folder keeps the update and deploy steps of a private OpenBot fork.

## Update from upstream

```bash
bun run personal:check   # fetch upstream/main and report how far behind you are
bun run personal:sync    # merge upstream/main into the current branch
```

`personal:sync` aborts the merge when it has conflicts, and prints the conflicting files.
Fix the conflicts by hand, then commit.

## Schedule

```bash
bun run personal:schedule
```

It installs a weekly cron job (Monday 09:00) that runs `personal:check` and writes
`.openbot-build/upstream-check/history.log`. Change the time with
`OPENBOT_SYNC_SCHEDULE="0 9 * * 1" bun run personal:schedule`.

## Deploy to the server

Build first, then deploy:

```bash
bun run package:linux
sudo bun scripts/personal/deploy.ts --yes --stop-official-updates
```

`--stop-official-updates` stops and masks `openbot-update.service` and
`openbot-update-apply.service`, so an official update does not replace this build. To get official
updates again: `sudo systemctl unmask openbot-update.service openbot-update-apply.service`.

The deploy script stops `openbot.service`, copies the data and the old app to
`/var/backups/openbot/`, installs the new app, and starts the service. It restores the old app
when the service does not start. It never deletes a backup.

```bash
sudo bun scripts/personal/deploy.ts --rollback
```

The rollback restores the newest app backup. The data is not restored automatically: copy it
back from the data backup only when you decide to.
