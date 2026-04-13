import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { resolveConfig } from "../src/core/paths";
import { ensureDir, writeJsonFile, writeTextFile } from "../src/core/fs";
import { listReviewTargets } from "../src/commands/list-review-targets";
import { ManifestData } from "../src/types";

test("listReviewTargets marks ready and missing files correctly", async () => {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), "hld-review-targets-"));
  const config = resolveConfig(cwd);
  await ensureDir(config.taskDir);

  const manifest: ManifestData = {
    tasks: {
      "1001": {
        ticketId: "1001",
        title: "ready ticket",
        status: "fetched",
        registerDate: "2026-04-02",
        reviewStatus: "未评审",
        updatedAt: "2026-04-02T08:00:00.000Z"
      },
      "1002": {
        ticketId: "1002",
        title: "missing hld",
        status: "fetched",
        registerDate: "2026-04-02",
        reviewStatus: "未评审",
        updatedAt: "2026-04-02T07:00:00.000Z"
      }
    }
  };
  await writeJsonFile(config.manifestPath, manifest);

  const readyDir = path.join(config.taskDir, "1001");
  await ensureDir(readyDir);
  await writeJsonFile(path.join(readyDir, "meta.json"), { ticketId: "1001" });
  await writeJsonFile(path.join(readyDir, "source.json"), { requirement: {}, hld: {} });
  await writeTextFile(path.join(readyDir, "requirement.md"), "需要新增订单归档表");
  await writeTextFile(path.join(readyDir, "hld.md"), "CREATE TABLE order_archive (id bigint unsigned AUTO_INCREMENT PRIMARY KEY) ENGINE=InnoDB;");

  const blockedDir = path.join(config.taskDir, "1002");
  await ensureDir(blockedDir);
  await writeJsonFile(path.join(blockedDir, "meta.json"), { ticketId: "1002" });
  await writeJsonFile(path.join(blockedDir, "source.json"), { requirement: {}, hld: {} });
  await writeTextFile(path.join(blockedDir, "requirement.md"), "需要扩展字段");

  const targets = await listReviewTargets(config, {
    days: 7,
    status: "未评审"
  });

  assert.equal(targets[0]?.ticketId, "1001");
  assert.equal(targets[0]?.status, "ready");
  assert.equal(targets[0]?.ddlReviewApplied, true);

  const blocked = targets.find((target) => target.ticketId === "1002");
  assert.equal(blocked?.status, "missing_hld");
});
