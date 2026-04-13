# HLD Review CLI

这个项目用于自动采集钉钉方案变更记录、研发云任务详情和 HLD 文档，并为 Codex 对话式评审准备本地材料。

默认行为：
- 采集近 14 天内状态为 `未评审` 的记录
- 本地已经采集过且内容无变化的任务会自动跳过
- 钉钉文档优先走“下载 Markdown”方式采集

## Commands

```bash
npm run auth
npm run fetch -- --days 14 --status 未评审
npm run list-review-targets -- --days 14 --status 未评审
node dist/src/cli.js review 123456
npm run run -- --days 14 --status 未评审
```

## Environment

- `HLD_TABLE_URL`: 可选，覆盖默认钉钉表格地址
- `HLD_DEV_TASK_BASE_URL`: 可选，覆盖默认研发云任务单前缀

## Setup

```bash
npm install
npm run install:browsers
npm run build
```

首次运行建议：
1. 执行 `npm run auth`
2. 在打开的浏览器里完成钉钉和研发云登录
3. 保持这个浏览器开启，再执行采集命令

## Codex Workflow

推荐通过 repo-local skill `hld-review-runner` 触发流程：
- 手动：`使用 hld-review-runner 开始评审 hld`
- 只采集：`使用 hld-review-runner 只采集 hld`
- 指定任务：`使用 hld-review-runner 评审任务单 123456`

底层脚本负责采集和列出待评审目标；最终 `review.md` 由 Codex 基于本地文件写入任务目录。

## Output Layout

```text
data/
  manifest.json
  tasks/
    {ticketId}/
      meta.json
      source.json
      requirement.md
      hld.md
      review.md
      review.json
```

## Rules

把团队规范文件放到 `rules/` 目录中，支持 `.md`、`.txt`、`.json`。
- `rules/*.md`：主评审直接消费
- `rules/db-ddl-spec/`：DDL 专项规则源
