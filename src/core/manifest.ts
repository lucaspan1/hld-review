import path from "node:path";
import { ensureDir, readUtf8IfExists, writeJsonFile } from "./fs";
import { ManifestData, ManifestTaskRecord, ReviewStatus } from "../types";

const EMPTY_MANIFEST: ManifestData = { tasks: {} };

export async function loadManifest(manifestPath: string): Promise<ManifestData> {
  const raw = await readUtf8IfExists(manifestPath);
  if (!raw) {
    return EMPTY_MANIFEST;
  }

  const parsed = JSON.parse(raw) as ManifestData;
  return {
    tasks: parsed.tasks ?? {}
  };
}

export async function saveManifest(manifestPath: string, manifest: ManifestData): Promise<void> {
  await ensureDir(path.dirname(manifestPath));
  await writeJsonFile(manifestPath, manifest);
}

export function upsertManifestTask(
  manifest: ManifestData,
  record: Omit<ManifestTaskRecord, "updatedAt"> & { updatedAt?: string }
): ManifestData {
  const updatedAt = record.updatedAt ?? new Date().toISOString();
  manifest.tasks[record.ticketId] = {
    ...manifest.tasks[record.ticketId],
    ...record,
    updatedAt
  };
  return manifest;
}

export function markManifestTaskStatus(
  manifest: ManifestData,
  ticketId: string,
  status: ReviewStatus,
  extra: Partial<ManifestTaskRecord> = {}
): ManifestData {
  const current = manifest.tasks[ticketId];
  if (!current) {
    throw new Error(`Task ${ticketId} not found in manifest.`);
  }

  manifest.tasks[ticketId] = {
    ...current,
    ...extra,
    status,
    updatedAt: new Date().toISOString()
  };
  return manifest;
}
