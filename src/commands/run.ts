import prompts from "prompts";
import { RuntimeConfig } from "../types";
import { fetchCommand } from "./fetch";
import { formatReviewTargets, listReviewTargets } from "./list-review-targets";

export interface RunOptions {
  days: number;
  status: string;
}

export async function runCommand(config: RuntimeConfig, options: RunOptions): Promise<void> {
  await fetchCommand(config, {
    days: options.days,
    status: options.status
  });

  const targets = await listReviewTargets(config, {
    days: options.days,
    status: options.status
  });

  if (targets.length === 0) {
    console.log("No review targets found.");
    return;
  }

  const response = await prompts({
    type: "multiselect",
    name: "tickets",
    message: "Select tasks to review",
    choices: targets.map((target) => ({
      title: `${target.ticketId} - ${target.title} [${target.status}]`,
      value: target.ticketId,
      selected: target.status === "ready"
    }))
  });

  const tickets = (response.tickets as string[] | undefined) ?? [];
  if (tickets.length === 0) {
    console.log("No task selected.");
    return;
  }

  const selectedTargets = targets.filter((target) => tickets.includes(target.ticketId));
  console.log("Selected review targets:");
  console.log(formatReviewTargets(selectedTargets));
  console.log("");
  console.log("Use the hld-review-runner skill to read the local files and write review.md for ready tasks.");
}
