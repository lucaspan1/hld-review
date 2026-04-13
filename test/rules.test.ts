import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getRulesFallbackText, listTopLevelRuleFiles, loadRules } from "../src/core/rules";

test("loadRules reads top-level files only and keeps sorted order", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "hld-rules-"));
  await fs.writeFile(path.join(tempDir, "z-rule.md"), "z", "utf8");
  await fs.writeFile(path.join(tempDir, "a-rule.md"), "a", "utf8");
  await fs.mkdir(path.join(tempDir, "nested"));
  await fs.writeFile(path.join(tempDir, "nested", "ignored.md"), "nested", "utf8");

  const fileNames = await listTopLevelRuleFiles(tempDir);
  assert.deepEqual(fileNames, ["a-rule.md", "z-rule.md"]);

  const rules = await loadRules(tempDir);
  assert.match(rules, /## a-rule\.md[\s\S]*## z-rule\.md/);
  assert.doesNotMatch(rules, /ignored\.md/);
});

test("loadRules falls back to default text when rules are missing", async () => {
  const tempDir = path.join(os.tmpdir(), "hld-rules-missing");
  const rules = await loadRules(tempDir);
  assert.equal(rules, getRulesFallbackText());
  assert.match(rules, /当前未提供团队规范文档/);
});
