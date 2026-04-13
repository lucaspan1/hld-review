---
name: hld-review-runner
description: Run the HLD collection and Codex-led review workflow in this repository. Use when the user wants to collect recent unreviewed HLD items, inspect local review targets, and write `review.md` files from local `requirement.md` and `hld.md` without using an external API key.
---

# HLD Review Runner

## Purpose

This skill is the stable orchestration layer for the HLD review workflow in this repository.

Use it for:
- `collect-only`: fetch recent unreviewed HLD registrations into local task folders
- `review-latest`: fetch, list ready targets, read local materials, and write `review.md`
- `review-ticket`: review one or more explicit ticket IDs from local materials

Do not replace the deterministic collection scripts with ad-hoc browsing or free-form review steps.

## Workflow

### 1. Environment Check

Before doing anything else:

1. Confirm the current working directory is the `hld-review` repository.
2. If `dist/src/cli.js` is missing or the source tree changed, run `npm run build`.
3. If Playwright browsers are missing, instruct the user to run `npm run install:browsers`.
4. If login state is missing or expired, stop and instruct the user to run `npm run auth`.

### 2. Collection

For `collect-only` and `review-latest`:

1. Run `npm run fetch -- --days 14 --status 未评审`.
2. Then run `node dist/src/cli.js list-review-targets --days 14 --status 未评审`.
3. Use the target list instead of guessing filesystem state.
4. Already fetched tasks that have no visible changes should be skipped instead of being re-collected.

Status meanings:

- `ready`: local materials are complete enough for Codex review
- `missing_meta`
- `missing_requirement`
- `missing_hld`
- `missing_source`
- `fetch_failed`

Do not write a review for blocked targets.

### 3. Review

For every `ready` target:

1. Read:
   - `meta.json`
   - `requirement.md`
   - `hld.md`
   - `source.json`
2. Use the local rule files under `rules/`.
3. If database design signals are present, also read the DDL reference files listed by the review context command.
4. Produce a `review.md` in the task directory.

Use this section order exactly:

- 需求是否明确
- 方案是否有遗漏
- 是否完全符合需求
- 是否符合规范
- 是否存在逻辑漏洞
- 是否存在性能风险
- 结论与建议

If the HLD implies database changes but lacks enough schema detail, explicitly say that MySQL/Oracle compliance cannot be confirmed from the available materials.

### 4. Result Reporting

In the conversation:

- Summarize which tickets were fetched
- Summarize which tickets were reviewed
- List blocked tickets and why they were skipped
- Mention whether DDL-specific review was applied

Success requires both:

- a correct conversation summary
- a written `review.md` in the task directory

Conversation-only conclusions are not enough.

## Command Usage

### collect-only

Run:

```text
npm run build
npm run fetch -- --days 14 --status 未评审
node dist/src/cli.js list-review-targets --days 14 --status 未评审
```

### review-latest

Run:

```text
npm run build
npm run fetch -- --days 14 --status 未评审
node dist/src/cli.js list-review-targets --days 14 --status 未评审
```

Then review only the `ready` targets.

### review-ticket

Run:

```text
npm run build
node dist/src/cli.js review <ticketId>
```

Use the printed local prompt and file paths as guidance, then read the real files and write `review.md`.

## Guardrails

- Do not claim a review is complete if `review.md` was not written.
- Do not review blocked targets.
- Do not fabricate missing SQL, schema, or operational details.
- Do not ignore the `rules/` directory.
- Do not skip DDL rules when database design signals are present.
