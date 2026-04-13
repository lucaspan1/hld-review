import test from "node:test";
import assert from "node:assert/strict";
import { markManifestTaskStatus, upsertManifestTask } from "../src/core/manifest";
import { ManifestData } from "../src/types";

test("upsertManifestTask creates or updates task records", () => {
  const manifest: ManifestData = { tasks: {} };
  upsertManifestTask(manifest, {
    ticketId: "123",
    title: "demo",
    status: "fetched",
    registerDate: "2026-04-02",
    reviewStatus: "未评审",
    hldLink: "https://example.com/doc"
  });

  assert.equal(manifest.tasks["123"]?.status, "fetched");
});

test("markManifestTaskStatus updates an existing task", () => {
  const manifest: ManifestData = {
    tasks: {
      "123": {
        ticketId: "123",
        title: "demo",
        status: "fetched",
        registerDate: "2026-04-02",
        reviewStatus: "未评审",
        updatedAt: "2026-04-02T00:00:00.000Z"
      }
    }
  };

  markManifestTaskStatus(manifest, "123", "reviewed", {
    reviewedAt: "2026-04-02T01:00:00.000Z"
  });

  assert.equal(manifest.tasks["123"]?.status, "reviewed");
  assert.equal(manifest.tasks["123"]?.reviewedAt, "2026-04-02T01:00:00.000Z");
});
