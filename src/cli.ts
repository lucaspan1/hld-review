#!/usr/bin/env node
import { Command } from "commander";
import { resolveConfig } from "./core/paths";
import { authCommand } from "./commands/auth";
import { fetchCommand } from "./commands/fetch";
import { reviewCommand } from "./commands/review";
import { runCommand } from "./commands/run";
import { formatReviewTargets, listReviewTargets } from "./commands/list-review-targets";

async function main(): Promise<void> {
  const program = new Command();
  const config = resolveConfig(process.cwd());

  program
    .name("hld-review")
    .description("CLI workflow for collecting HLD materials and preparing Codex-led reviews")
    .version("0.2.0");

  program
    .command("auth")
    .description("Open browser and save DingTalk / iWhaleCloud login state")
    .action(async () => {
      await authCommand(config);
    });

  program
    .command("fetch")
    .description("Fetch unreviewed HLD records from the last N days")
    .option("--days <days>", "Look back days", "14")
    .option("--status <status>", "Review status filter", "未评审")
    .action(async (options) => {
      const entries = await fetchCommand(config, {
        days: Number(options.days),
        status: options.status
      });
      if (entries.length === 0) {
        console.log("No tasks fetched.");
        return;
      }
      console.log("Fetched tasks:");
      for (const entry of entries) {
        console.log(`- ${entry.ticketId} ${entry.title}`);
      }
    });

  program
    .command("list-review-targets")
    .description("List local tasks that are ready or blocked for Codex-led review")
    .argument("[ticketIds...]", "Optional ticket IDs")
    .option("--days <days>", "Look back days", "14")
    .option("--status <status>", "Review status filter", "未评审")
    .action(async (ticketIds: string[], options) => {
      const targets = await listReviewTargets(config, {
        days: Number(options.days),
        status: options.status,
        tickets: ticketIds
      });
      console.log(formatReviewTargets(targets));
    });

  program
    .command("review")
    .description("Print local review context for Codex to use when writing review.md")
    .argument("<ticketIds...>", "Ticket IDs")
    .option("--days <days>", "Look back days", "14")
    .option("--status <status>", "Review status filter", "未评审")
    .action(async (ticketIds: string[], options) => {
      const output = await reviewCommand(config, {
        tickets: ticketIds,
        days: Number(options.days),
        status: options.status
      });
      console.log(output);
    });

  program
    .command("run")
    .description("Fetch tasks and interactively choose local review targets")
    .option("--days <days>", "Look back days", "14")
    .option("--status <status>", "Review status filter", "未评审")
    .action(async (options) => {
      await runCommand(config, {
        days: Number(options.days),
        status: options.status
      });
    });

  await program.parseAsync(process.argv);
}

main().catch((error) => {
  console.error((error as Error).stack ?? (error as Error).message);
  process.exitCode = 1;
});
