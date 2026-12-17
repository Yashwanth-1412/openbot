#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";

function out(...parts: unknown[]): void {
  process.stdout.write(`${parts.map(String).join(" ")}\n`);
}

function err(...parts: unknown[]): void {
  process.stderr.write(`${parts.map(String).join(" ")}\n`);
}

const args = new Set(process.argv.slice(2));
const merge = args.has("--merge");
const push = args.has("--push");
const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const reportDirectory = join(root, ".openbot-build", "upstream-check");
mkdirSync(reportDirectory, { recursive: true });

function git(...command: string[]): string {
  return execFileSync("git", command, { cwd: root, encoding: "utf8" }).trim();
}

function gitResult(...command: string[]): { ok: boolean; output: string } {
  try {
    return { ok: true, output: git(...command) };
  } catch (error) {
    const output = isDynamicRecord(error)
      ? [error.stdout, error.stderr, error.message]
          .filter((part): part is string => typeof part === "string")
          .join("\n")
      : error instanceof Error
        ? error.message
        : String(error);
    return { ok: false, output };
  }
}

const branch = git("branch", "--show-current");
const fetched = gitResult("fetch", "upstream", "--prune");
if (!fetched.ok) {
  err(`Could not fetch upstream.\n${fetched.output}`);
  process.exit(2);
}
const behind = Number(git("rev-list", "--count", "HEAD..upstream/main"));
const ahead = Number(git("rev-list", "--count", "upstream/main..HEAD"));
const status = {
  branch,
  behind,
  ahead,
  upstream: git("rev-parse", "upstream/main"),
  head: git("rev-parse", "HEAD"),
  at: new Date().toISOString(),
  merged: false,
  pushed: false,
  conflict: false,
};

if (merge && behind > 0) {
  const merged = gitResult("merge", "--no-edit", "upstream/main");
  if (merged.ok) {
    status.merged = true;
    status.head = git("rev-parse", "HEAD");
    if (push) {
      const pushed = gitResult("push", "origin", branch);
      status.pushed = pushed.ok;
      if (!pushed.ok) err(`Could not push.\n${pushed.output}`);
    }
  } else {
    status.conflict = true;
    gitResult("merge", "--abort");
    err(`The merge of upstream/main has conflicts. It was aborted. Ask for a conflict fix.\n${merged.output}`);
  }
}

writeFileSync(join(reportDirectory, "report.json"), `${JSON.stringify(status, null, 2)}\n`);
const line = `${status.at} ${branch}: ${behind} new upstream commit(s), ${ahead} own commit(s), merged=${status.merged}, conflict=${status.conflict}`;
appendFileSync(join(reportDirectory, "history.log"), `${line}\n`);
out(line);
if (behind > 0) out(`Run with --merge to merge upstream/main into ${branch}.`);
process.exit(status.conflict ? 1 : 0);
