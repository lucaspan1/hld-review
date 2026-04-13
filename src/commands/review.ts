import path from "node:path";
import { RuntimeConfig } from "../types";
import { readUtf8IfExists } from "../core/fs";
import {
  buildLocalReviewContext,
  getDdlReferenceFiles
} from "../review/openai-review";
import { listReviewTargets } from "./list-review-targets";

export interface ReviewOptions {
  tickets: string[];
  days?: number;
  status?: string;
}

export async function reviewCommand(
  config: RuntimeConfig,
  options: ReviewOptions
): Promise<string> {
  const targets = await listReviewTargets(config, {
    days: options.days ?? 7,
    status: options.status ?? "未评审",
    tickets: options.tickets
  });

  if (targets.length === 0) {
    return "No matching review targets found.";
  }

  const sections: string[] = [];
  for (const target of targets) {
    sections.push(`## ${target.ticketId} ${target.title}`);
    sections.push("");
    sections.push(`- Task Dir: ${target.taskDir}`);
    sections.push(`- Target Status: ${target.status}`);
    sections.push(`- Manifest Status: ${target.manifestStatus ?? "unknown"}`);
    sections.push(`- Review Status: ${target.reviewStatus ?? "unknown"}`);
    sections.push(`- DDL Review Applied: ${target.ddlReviewApplied ? "yes" : "no"}`);
    if (target.inferredDialect) {
      sections.push(`- Inferred Dialect: ${target.inferredDialect}`);
    }
    if (target.missingFiles.length > 0) {
      sections.push(`- Missing Files: ${target.missingFiles.join(", ")}`);
      sections.push("");
      continue;
    }

    const requirement = await readUtf8IfExists(path.join(target.taskDir, "requirement.md"));
    const hld = await readUtf8IfExists(path.join(target.taskDir, "hld.md"));
    if (!requirement || !hld) {
      sections.push("- Missing Files: requirement.md or hld.md");
      sections.push("");
      continue;
    }

    const context = await buildLocalReviewContext({
      ticketId: target.ticketId,
      requirement,
      hld,
      rulesDir: config.rulesDir
    });

    sections.push("");
    sections.push("### Codex Review Prompt");
    sections.push("");
    sections.push("```text");
    sections.push(context.prompt.trim());
    sections.push("```");
    sections.push("");

    const ddlReferences = getDdlReferenceFiles(config.rulesDir, context.ddlContext);
    if (ddlReferences.length > 0) {
      sections.push("### DDL References");
      sections.push("");
      for (const filePath of ddlReferences) {
        sections.push(`- ${filePath}`);
      }
      sections.push("");
    }
  }

  return sections.join("\n").trimEnd() + "\n";
}
