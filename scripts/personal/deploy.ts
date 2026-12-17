#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

function out(...parts: unknown[]): void {
  process.stdout.write(`${parts.map(String).join(" ")}\n`);
}

function err(...parts: unknown[]): void {
  process.stderr.write(`${parts.map(String).join(" ")}\n`);
}

const options = new Map<string, string>();
const flags = new Set<string>();
const argv = process.argv.slice(2);
for (let index = 0; index < argv.length; index++) {
  const value = argv[index] ?? "";
  if (!value.startsWith("--")) continue;
  const next = argv[index + 1];
  if (next && !next.startsWith("--")) {
    options.set(value.slice(2), next);
    index++;
  } else {
    flags.add(value.slice(2));
  }
}

if (process.getuid?.() !== 0) {
  err("Run this script as root, for example: sudo bun scripts/personal/deploy.ts --yes");
  process.exit(2);
}

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const from = resolve(root, options.get("from") ?? "dist/linux-unpacked");
const app = options.get("app") ?? "/opt/OpenBot/app";
const data = options.get("data") ?? "/var/lib/openbot/.config/OpenBot";
const service = options.get("service") ?? "openbot.service";
const backupRoot = options.get("backups") ?? "/var/backups/openbot";
const stamp = new Date().toISOString().replace(/[:.]/gu, "-");

function systemctl(...commandArgs: string[]): boolean {
  const result = Bun.spawnSync(["systemctl", ...commandArgs]);
  const output = `${result.stdout.toString()}${result.stderr.toString()}`.trim();
  if (output) out(output);
  return result.exitCode === 0;
}

function active(): boolean {
  return systemctl("is-active", "--quiet", service);
}

function newestBackup(kind: string): string | null {
  if (!existsSync(backupRoot)) return null;
  return (
    readdirSync(backupRoot)
      .map((entry) => ({ entry, path: join(backupRoot, entry), at: statSync(join(backupRoot, entry)).mtimeMs }))
      .filter((item) => item.entry.endsWith(kind))
      .sort((left, right) => right.at - left.at)[0]?.path ?? null
  );
}

if (flags.has("rollback")) {
  const appBackup = newestBackup("app-backup");
  if (!appBackup) {
    err(`No app backup in ${backupRoot}.`);
    process.exit(2);
  }
  out(`Rolling back the app from ${appBackup}.`);
  systemctl("stop", service);
  const temporary = `${app}.rollback-tmp`;
  rmSync(temporary, { recursive: true, force: true });
  if (existsSync(app)) cpSync(app, temporary, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true });
  rmSync(app, { recursive: true, force: true });
  cpSync(appBackup, app, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true });
  systemctl("start", service);
  if (active()) {
    out("Rollback started. The service is active.");
    rmSync(temporary, { recursive: true, force: true });
    process.exit(0);
  }
  err(`The service is not active. Read: journalctl -u ${service} -n 100 --no-pager`);
  process.exit(1);
}

if (!existsSync(join(from, "openbot"))) {
  err(`No built app in ${from}. Build it first: bun run package:linux`);
  process.exit(2);
}
if (!flags.has("yes")) {
  err(
    [
      "This script stops the OpenBot service, backs up the data and the app, deploys a new build, and restarts it.",
      `Build: ${from}`,
      `App: ${app}`,
      `Data: ${data}`,
      `Service: ${service}`,
      flags.has("stop-official-updates")
        ? "The official update services are stopped and masked."
        : "Add --stop-official-updates to keep this build: it stops and masks the official update services.",
      "Run it again with --yes to continue.",
    ].join("\n"),
  );
  process.exit(2);
}

mkdirSync(backupRoot, { recursive: true });
const dataBackup = join(backupRoot, `${stamp}-data-backup`);
const appBackup = join(backupRoot, `${stamp}-app-backup`);

out(`Stopping ${service}.`);
systemctl("stop", service);

out(`Copying data to ${dataBackup}.`);
if (existsSync(data)) cpSync(data, dataBackup, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true });
else out(`No data directory at ${data}.`);

out(`Copying the app to ${appBackup}.`);
if (existsSync(app)) cpSync(app, appBackup, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true });
else out(`No app directory at ${app}.`);

out(`Deploying ${from} to ${app}.`);
rmSync(app, { recursive: true, force: true });
cpSync(from, app, { recursive: true, verbatimSymlinks: true });

out(`Starting ${service}.`);
systemctl("start", service);
let running = false;
for (let wait = 0; wait < 30; wait++) {
  running = active();
  if (running) break;
  await new Promise((next) => setTimeout(next, 1000));
}

if (running) {
  out(`Deployed. Backups:\n  app:  ${appBackup}\n  data: ${dataBackup}`);
  out("Check the app before you remove a backup: rm -rf <path>");
  out("To roll back the app: sudo bun scripts/personal/deploy.ts --rollback");
  process.exit(0);
}

err("The service did not become active. Restoring the old app.");
rmSync(app, { recursive: true, force: true });
if (existsSync(appBackup)) cpSync(appBackup, app, { recursive: true, verbatimSymlinks: true });
systemctl("start", service);
err(`The old app is back. The data backup is at ${dataBackup}.`);
err(`Read the logs: journalctl -u ${service} -n 100 --no-pager`);
process.exit(1);
