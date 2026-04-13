import path from "node:path";
import { ManifestTaskRecord, RuntimeConfig, SourceRecord, TableEntry, TaskMeta } from "../types";
import { isRemoteBrowserReady, withManagedBrowser } from "../core/browser";
import { collectTableEntries, filterEntries, parseFlexibleDate } from "../collectors/dingtalk-table";
import { collectTaskArtifacts } from "../collectors/dev-task";
import { ensureDir, writeJsonFile, writeTextFile } from "../core/fs";
import { loadManifest, saveManifest, upsertManifestTask } from "../core/manifest";

export interface FetchOptions {
  days: number;
  status: string;
  headless?: boolean;
}

function shouldSkipFetchedTask(
  existing: ManifestTaskRecord | undefined,
  entry: TableEntry
): boolean {
  if (!existing) {
    return false;
  }

  const alreadyHandled = existing.status === "fetched" || existing.status === "reviewed";
  if (!alreadyHandled) {
    return false;
  }

  return (
    existing.reviewStatus === entry.reviewStatus &&
    existing.registerDate === entry.registerDate &&
    existing.title === entry.title &&
    existing.hldLink === entry.hldLink
  );
}

function buildTaskUrl(config: RuntimeConfig, ticketId: string): string {
  return `${config.devTaskBaseUrl}/${encodeURIComponent(ticketId)}`;
}

function filterBlankStatusFallback(
  entries: TableEntry[],
  days: number,
  now = new Date()
): TableEntry[] {
  const cutoff = new Date(now);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - days);

  return entries.filter((entry) => {
    if (!entry.ticketId) {
      return false;
    }
    if (entry.reviewStatus.trim() !== "") {
      return false;
    }
    const date = parseFlexibleDate(entry.registerDate, now);
    if (!date) {
      return false;
    }
    return date >= cutoff;
  });
}

async function persistTask(
  config: RuntimeConfig,
  entry: TableEntry,
  artifacts: Awaited<ReturnType<typeof collectTaskArtifacts>>
): Promise<void> {
  const taskDir = path.join(config.taskDir, entry.ticketId);
  await ensureDir(taskDir);

  const meta: TaskMeta = {
    ...entry,
    tableUrl: config.dingtalkTableUrl,
    taskUrl: buildTaskUrl(config, entry.ticketId),
    fetchedAt: new Date().toISOString()
  };

  const source: SourceRecord = {
    requirement: {
      url: meta.taskUrl,
      strategy: "task-detail",
      selector: artifacts.requirement.selector
    },
    hld: {
      url: artifacts.hld.url,
      strategy: artifacts.hld.strategy,
      selector: artifacts.hld.selector
    }
  };

  await writeJsonFile(path.join(taskDir, "meta.json"), meta);
  await writeTextFile(path.join(taskDir, "requirement.md"), artifacts.requirement.markdown);
  await writeTextFile(path.join(taskDir, "hld.md"), artifacts.hld.markdown);
  await writeJsonFile(path.join(taskDir, "source.json"), source);
}

export async function fetchCommand(
  config: RuntimeConfig,
  options: FetchOptions
): Promise<TableEntry[]> {
  const manifest = await loadManifest(config.manifestPath);
  const isReady = await isRemoteBrowserReady(config.remoteDebuggingUrl);
  if (!isReady) {
    throw new Error(
      "Managed browser is not running. Start it with `npm.cmd run auth`, complete login, and keep that browser open before fetch."
    );
  }

  const fetchedEntries = await withManagedBrowser(config.remoteDebuggingUrl, async (context) => {
    const page = await context.newPage();
    try {
      await page.goto(config.dingtalkTableUrl, { waitUntil: "domcontentloaded" });
      const allEntries = await collectTableEntries(page);
      let entries = filterEntries(allEntries, options.days, options.status);
      if (entries.length === 0) {
        const blankStatusCandidates = filterBlankStatusFallback(allEntries, options.days);
        if (blankStatusCandidates.length > 0) {
          console.warn(
            `Warning: unable to read '方案评审状态' from the current DingTalk grid render. Falling back to ${blankStatusCandidates.length} recent rows with blank status.`
          );
          entries = blankStatusCandidates;
        }
      }

      const results: TableEntry[] = [];
      for (const entry of entries) {
        const existing = manifest.tasks[entry.ticketId];
        if (shouldSkipFetchedTask(existing, entry)) {
          console.log(`Skip ${entry.ticketId}: already fetched locally and no visible change detected.`);
          continue;
        }

        const taskUrl = buildTaskUrl(config, entry.ticketId);
        try {
          const artifacts = await collectTaskArtifacts(page, taskUrl, entry.hldLink);
          await persistTask(config, entry, artifacts);
          upsertManifestTask(manifest, {
            ticketId: entry.ticketId,
            title: entry.title,
            status: "fetched",
            registerDate: entry.registerDate,
            reviewStatus: entry.reviewStatus,
            fetchedAt: new Date().toISOString(),
            hldLink: entry.hldLink
          });
          results.push(entry);
        } catch (error) {
          upsertManifestTask(manifest, {
            ticketId: entry.ticketId,
            title: entry.title,
            status: "failed",
            registerDate: entry.registerDate,
            reviewStatus: entry.reviewStatus,
            hldLink: entry.hldLink
          });
          console.error(`Failed to fetch task ${entry.ticketId}:`, (error as Error).message);
        }
      }

      return results;
    } finally {
      await page.close().catch(() => {});
    }
  });

  await saveManifest(config.manifestPath, manifest);
  return fetchedEntries;
}
