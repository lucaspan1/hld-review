import fs from "node:fs/promises";
import path from "node:path";
import { fileExists } from "./fs";

const RULE_FILE_EXTENSIONS = new Set([".md", ".txt", ".json"]);

const DEFAULT_RULES_FALLBACK =
  "当前未提供团队规范文档，请按通用工程规范与常见 HLD 风险进行评审，并明确标注缺失团队规范导致的不确定性。";

export async function listTopLevelRuleFiles(rulesDir: string): Promise<string[]> {
  const exists = await fileExists(rulesDir);
  if (!exists) {
    return [];
  }

  const entries = await fs.readdir(rulesDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .filter((entry) => RULE_FILE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right, "zh-CN"));
}

export async function loadRules(rulesDir: string): Promise<string> {
  const fileNames = await listTopLevelRuleFiles(rulesDir);
  if (fileNames.length === 0) {
    return DEFAULT_RULES_FALLBACK;
  }

  const parts: string[] = [];
  for (const fileName of fileNames) {
    const content = await fs.readFile(path.join(rulesDir, fileName), "utf8");
    parts.push(`## ${fileName}\n\n${content.trim()}`);
  }

  return parts.join("\n\n");
}

export function getRulesFallbackText(): string {
  return DEFAULT_RULES_FALLBACK;
}
