import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPrompt,
  buildReviewInstructions,
  detectDdlSignals,
  ReviewInput
} from "../src/review/openai-review";

const baseInput: ReviewInput = {
  ticketId: "T-1",
  requirement: "需要新增订单归档能力，涉及数据库落表。",
  hld: "方案待补充。",
  rulesDir: "rules"
};

test("detectDdlSignals identifies explicit SQL and infers mysql", () => {
  const context = detectDdlSignals(
    "需求涉及订单数据归档",
    "CREATE TABLE order_archive (id bigint unsigned AUTO_INCREMENT PRIMARY KEY) ENGINE=InnoDB;"
  );

  assert.equal(context.hasDdlSignals, true);
  assert.equal(context.hasDatabaseChangeIntent, true);
  assert.equal(context.inferredDialect, "mysql");
});

test("detectDdlSignals flags missing database details when only db intent exists", () => {
  const context = detectDdlSignals("本次需求需要新增表并扩展字段", "方案描述了流程，但未给出详细数据库设计。");
  assert.equal(context.hasDdlSignals, false);
  assert.equal(context.hasDatabaseChangeIntent, true);
  assert.equal(context.inferredDialect, "unknown");
});

test("buildReviewInstructions adds ddl-specific guidance when ddl is detected", () => {
  const instructions = buildReviewInstructions({
    hasDdlSignals: true,
    hasDatabaseChangeIntent: true,
    inferredDialect: "oracle"
  });

  assert.match(instructions, /数据库 DDL\/库表设计专项检查/);
  assert.match(instructions, /强制违规/);
  assert.match(instructions, /建议改进/);
  assert.match(instructions, /待确认/);
});

test("buildPrompt uses readable chinese guidance without mojibake", () => {
  const prompt = buildPrompt(
    baseInput,
    "## hld-review-baseline.md\n\n通用规范",
    {
      hasDdlSignals: false,
      hasDatabaseChangeIntent: true,
      inferredDialect: "unknown"
    }
  );

  assert.match(prompt, /你是一个资深 SA\/HLD 评审专家/);
  assert.match(prompt, /当前 HLD 缺少库表\/字段\/索引\/脚本设计信息/);
  assert.doesNotMatch(prompt, /褰撳|浣犳槸|鏈瘎瀹/);
});
