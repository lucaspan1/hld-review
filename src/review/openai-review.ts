import path from "node:path";
import { loadRules } from "../core/rules";

const REVIEW_SECTION_TITLES = [
  "需求是否明确",
  "方案是否有遗漏",
  "是否完全符合需求",
  "是否符合规范",
  "是否存在逻辑漏洞",
  "是否存在性能风险",
  "结论与建议"
] as const;

const EXPLICIT_DDL_PATTERNS = [
  /\bcreate\s+table\b/i,
  /\balter\s+table\b/i,
  /\bcreate\s+index\b/i,
  /\bprimary\s+key\b/i,
  /\bunique\s+key\b/i,
  /\bforeign\s+key\b/i,
  /\bsequence\b/i,
  /\btablespace\b/i,
  /\bengine\s*=\s*innodb\b/i,
  /\bauto_increment\b/i,
  /\bvarchar2\b/i,
  /\bcomment\s+'[^']*'/i,
  /`[^`]+`\s+[a-z]/i
];

const STRUCTURED_SCHEMA_PATTERNS = [
  /表结构/,
  /字段定义/,
  /字段清单/,
  /索引/,
  /唯一键/,
  /主键/,
  /分区/,
  /序列/,
  /表空间/,
  /ddl/i,
  /sql/i
];

const DATABASE_CHANGE_PATTERNS = [
  /落表/,
  /新增表/,
  /新建表/,
  /改表/,
  /扩字段/,
  /字段扩展/,
  /数据库设计/,
  /数据库变更/,
  /数据模型/,
  /schema/i
];

export interface ReviewInput {
  ticketId: string;
  requirement: string;
  hld: string;
  rulesDir: string;
}

export interface DdlReviewContext {
  hasDdlSignals: boolean;
  hasDatabaseChangeIntent: boolean;
  inferredDialect: "mysql" | "oracle" | "unknown";
}

export interface LocalReviewContext {
  ticketId: string;
  rulesText: string;
  ddlContext: DdlReviewContext;
  prompt: string;
}

export function detectDdlSignals(requirement: string, hld: string): DdlReviewContext {
  const mergedText = `${requirement}\n${hld}`;
  const hasDdlSignals =
    EXPLICIT_DDL_PATTERNS.some((pattern) => pattern.test(mergedText)) ||
    STRUCTURED_SCHEMA_PATTERNS.some((pattern) => pattern.test(mergedText));
  const hasDatabaseChangeIntent =
    hasDdlSignals || DATABASE_CHANGE_PATTERNS.some((pattern) => pattern.test(mergedText));

  let inferredDialect: DdlReviewContext["inferredDialect"] = "unknown";
  if (
    /\bauto_increment\b/i.test(mergedText) ||
    /\bengine\s*=\s*innodb\b/i.test(mergedText) ||
    /\bunsigned\b/i.test(mergedText) ||
    /mysql/i.test(mergedText)
  ) {
    inferredDialect = "mysql";
  } else if (
    /\bvarchar2\b/i.test(mergedText) ||
    /\btablespace\b/i.test(mergedText) ||
    /\bnumber\s*\(/i.test(mergedText) ||
    /oracle/i.test(mergedText)
  ) {
    inferredDialect = "oracle";
  }

  return {
    hasDdlSignals,
    hasDatabaseChangeIntent,
    inferredDialect
  };
}

export function buildReviewInstructions(ddlContext: DdlReviewContext): string {
  const lines: string[] = [];
  lines.push("请严格输出以下 7 个章节，且顺序不可变：");
  for (const title of REVIEW_SECTION_TITLES) {
    lines.push(`- ${title}`);
  }
  lines.push("");
  lines.push("评审时必须同时关注需求完整性、方案完整性、逻辑正确性、性能风险以及规范符合性。");
  lines.push("在“是否符合规范”“是否存在逻辑漏洞”“是否存在性能风险”三个章节中，必须显式检查数据库设计相关内容。");

  if (ddlContext.hasDdlSignals) {
    lines.push("");
    lines.push("本次评审命中了数据库 DDL/库表设计专项检查。");
    lines.push(`推断数据库方言：${ddlContext.inferredDialect}`);
    lines.push("请结合数据库专项规范判断命名、字段类型、主键/唯一键、索引、分区、序列、表空间、注释、兼容性与性能风险。");
    lines.push("在涉及数据库结论时，请尽量使用以下标签组织结论：强制违规、建议改进、待确认。");
    lines.push("如果 HLD 中给出了 SQL 或字段/索引设计，请基于已提供内容逐项判断，不要虚构不存在的脚本。");
  } else if (ddlContext.hasDatabaseChangeIntent) {
    lines.push("");
    lines.push("需求或方案明显涉及数据库落表/改表，但当前材料未提供足够的 DDL、字段、索引或脚本设计细节。");
    lines.push("请在“是否符合规范”章节中明确写出：当前 HLD 缺少库表/字段/索引/脚本设计信息，因此无法完成 MySQL/Oracle 规范性确认。");
    lines.push("同时在“方案是否有遗漏”“是否存在性能风险”章节中指出由于数据库设计信息缺失带来的评审盲区。");
  }

  lines.push("");
  lines.push("如果团队规范不足以支持确定结论，请明确说明依据不足，不要伪造确定性。");
  return lines.join("\n");
}

export function buildPrompt(
  input: ReviewInput,
  rulesText: string,
  ddlContext: DdlReviewContext
): string {
  return [
    "你是一个资深 SA/HLD 评审专家。请严格基于输入材料做结论，避免臆断。",
    "输出内容必须覆盖以下 7 个章节：",
    REVIEW_SECTION_TITLES.map((title) => `- ${title}`).join("\n"),
    "",
    "附加评审指令：",
    buildReviewInstructions(ddlContext),
    "",
    `任务单号：${input.ticketId}`,
    "",
    "团队规范：",
    rulesText,
    "",
    "需求说明：",
    input.requirement,
    "",
    "HLD 内容：",
    input.hld
  ].join("\n");
}

export async function buildLocalReviewContext(input: ReviewInput): Promise<LocalReviewContext> {
  const rulesText = await loadRules(input.rulesDir);
  const ddlContext = detectDdlSignals(input.requirement, input.hld);
  return {
    ticketId: input.ticketId,
    rulesText,
    ddlContext,
    prompt: buildPrompt(input, rulesText, ddlContext)
  };
}

export function getDdlReferenceFiles(rulesDir: string, ddlContext: DdlReviewContext): string[] {
  if (!ddlContext.hasDdlSignals) {
    return [];
  }

  const referencesDir = path.join(rulesDir, "db-ddl-spec", "references");
  const shared = path.join(referencesDir, "shared-rules.md");
  const checklist = path.join(referencesDir, "review-checklist.md");
  if (ddlContext.inferredDialect === "mysql") {
    return [shared, checklist, path.join(referencesDir, "mysql-rules.md")];
  }
  if (ddlContext.inferredDialect === "oracle") {
    return [shared, checklist, path.join(referencesDir, "oracle-rules.md")];
  }
  return [
    shared,
    checklist,
    path.join(referencesDir, "mysql-rules.md"),
    path.join(referencesDir, "oracle-rules.md")
  ];
}
