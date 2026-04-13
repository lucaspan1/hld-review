import path from "node:path";
import { RuntimeConfig, ReviewTarget } from "../types";
import { loadManifest } from "../core/manifest";
import { fileExists, readUtf8IfExists } from "../core/fs";
import { detectDdlSignals } from "../review/openai-review";
import { parseFlexibleDate } from "../collectors/dingtalk-table";

export interface ListReviewTargetsOptions {
  days: number;
  status: string;
  tickets?: string[];
}

function inLookbackWindow(registerDate: string | undefined, days: number, now = new Date()): boolean {
  if (!registerDate) {
    return false;
  }
  const parsed = parseFlexibleDate(registerDate, now);
  if (!parsed) {
    return false;
  }
  const cutoff = new Date(now);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - days);
  return parsed >= cutoff;
}

export async function listReviewTargets(
  config: RuntimeConfig,
  options: ListReviewTargetsOptions
): Promise<ReviewTarget[]> {
  const manifest = await loadManifest(config.manifestPath);
  const requestedTickets = new Set(options.tickets ?? []);
  const records = Object.values(manifest.tasks)
    .filter((record) =>
      requestedTickets.size > 0 ? requestedTickets.has(record.ticketId) : true
    )
    .filter((record) => record.reviewStatus.includes(options.status))
    .filter((record) => inLookbackWindow(record.registerDate, options.days))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));

  const targets: ReviewTarget[] = [];
  for (const record of records) {
    const taskDir = path.join(config.taskDir, record.ticketId);
    const metaPath = path.join(taskDir, "meta.json");
    const requirementPath = path.join(taskDir, "requirement.md");
    const hldPath = path.join(taskDir, "hld.md");
    const sourcePath = path.join(taskDir, "source.json");
    const missingFiles: string[] = [];

    const hasMeta = await fileExists(metaPath);
    const hasRequirement = await fileExists(requirementPath);
    const hasHld = await fileExists(hldPath);
    const hasSource = await fileExists(sourcePath);

    if (!hasMeta) missingFiles.push("meta.json");
    if (!hasRequirement) missingFiles.push("requirement.md");
    if (!hasHld) missingFiles.push("hld.md");
    if (!hasSource) missingFiles.push("source.json");

    let status: ReviewTarget["status"] = "ready";
    if (record.status === "failed") {
      status = "fetch_failed";
    } else if (!hasMeta) {
      status = "missing_meta";
    } else if (!hasRequirement) {
      status = "missing_requirement";
    } else if (!hasHld) {
      status = "missing_hld";
    } else if (!hasSource) {
      status = "missing_source";
    }

    const requirement = hasRequirement ? await readUtf8IfExists(requirementPath) : null;
    const hld = hasHld ? await readUtf8IfExists(hldPath) : null;
    const ddlContext =
      requirement && hld
        ? detectDdlSignals(requirement, hld)
        : { hasDdlSignals: false, hasDatabaseChangeIntent: false, inferredDialect: "unknown" as const };

    targets.push({
      ticketId: record.ticketId,
      title: record.title,
      taskDir,
      status,
      registerDate: record.registerDate,
      reviewStatus: record.reviewStatus,
      manifestStatus: record.status,
      missingFiles,
      ddlReviewApplied: ddlContext.hasDdlSignals,
      inferredDialect: ddlContext.inferredDialect
    });
  }

  return targets;
}

export function formatReviewTargets(targets: ReviewTarget[]): string {
  if (targets.length === 0) {
    return "No review targets found.";
  }

  return targets
    .map((target) => {
      const extras: string[] = [`status=${target.status}`];
      if (target.ddlReviewApplied) {
        extras.push(`ddl=${target.inferredDialect ?? "unknown"}`);
      }
      if (target.missingFiles.length > 0) {
        extras.push(`missing=${target.missingFiles.join(",")}`);
      }
      return `- ${target.ticketId} ${target.title} (${extras.join("; ")})`;
    })
    .join("\n");
}
