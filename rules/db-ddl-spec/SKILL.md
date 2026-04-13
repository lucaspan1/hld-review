---
name: db-ddl-spec
description: Generate and review MySQL or Oracle DDL for company HLD and schema design work using the internal database modeling rules. Use when Codex needs to create compliant table/index/constraint/sequence SQL from HLD text, schema notes, or field lists, or when Codex must audit existing DDL, identify violations vs recommended improvements, and produce corrected SQL with rule-based findings.
---

# DB DDL Spec

## Overview

Use this skill for two equal-priority workflows:

1. Generate compliant MySQL or Oracle DDL from HLD text, schema notes, or table/field requirements.
2. Review existing MySQL or Oracle DDL against the company database modeling rules and return corrected SQL plus findings.

Keep this file procedural. Load the references only as needed.

## Workflow Selector

Choose the workflow first:

- If the input is business intent, HLD text, table purpose, or a field list, run the `generate` workflow.
- If the input already contains SQL, run the `review` workflow.
- If both are present, prioritize review of the provided SQL and state any generation assumptions separately.

Choose dialect second:

- Use explicit user instruction if provided.
- Otherwise infer from syntax:
  - MySQL: `AUTO_INCREMENT`, `ENGINE=InnoDB`, backticks, `datetime`, `unsigned`, `comment`.
  - Oracle: `VARCHAR2`, `NUMBER`, `DATE`, `TIMESTAMP`, `TABLESPACE`, `SEQUENCE`, uppercase object names.
- If the SQL mixes dialects or the choice materially changes the result and cannot be inferred safely, ask one concise question.

## References

Load these references intentionally:

- Read [references/shared-rules.md](references/shared-rules.md) for rules that apply to both databases.
- Read [references/mysql-rules.md](references/mysql-rules.md) for MySQL generation or review.
- Read [references/oracle-rules.md](references/oracle-rules.md) for Oracle generation or review.
- Read [references/review-checklist.md](references/review-checklist.md) before returning any audit of existing SQL.
- Read [references/output-templates.md](references/output-templates.md) when you need the standard output structure.

For cross-agent reuse materials, see:

- [portable/core-rules.md](portable/core-rules.md)
- [portable/codex-wrapper.md](portable/codex-wrapper.md)
- [portable/claude-code-wrapper.md](portable/claude-code-wrapper.md)
- [portable/gemini-cli-wrapper.md](portable/gemini-cli-wrapper.md)

## Generate Workflow

Follow this order:

1. Identify the dialect and the table category if the input makes it clear: domain table, configuration table, or instance table.
2. Extract the minimum design facts needed:
   - table purpose
   - primary key strategy
   - fields, meanings, nullability, enumerations, defaults
   - uniqueness and query patterns that justify indexes
   - lifecycle or retention requirements
   - Oracle-only needs such as sequence, tablespace, partitioning
3. If key facts are missing, make the smallest reasonable assumptions and state them before the SQL.
4. Apply shared rules first, then dialect-specific rules.
5. Generate only the objects required by the dialect and use case:
   - MySQL: usually table, PK, indexes, comments.
   - Oracle: table, PK, indexes, comments, sequence when using sequence-based IDs, and only required partition/trigger elements.
6. Add comments or comment statements where the dialect supports them and the environment conventions require them.
7. Check the output against the review checklist before returning it.

### Generation Defaults

Use these defaults unless the user input or rules clearly require something else:

- Prefer a single numeric surrogate primary key named `xxx_id`.
- Prefer explicit `created_date` and `update_date` style audit fields when appropriate.
- Prefer `state` and `state_date` for status-bearing entities.
- Do not add foreign keys for MySQL instance tables or sharded tables.
- Keep identifier lengths within 30 characters.
- Do not add objects unrelated to the request, such as users, privileges, or maintenance scripts.

## Review Workflow

Review in three passes:

1. Dialect and object inventory:
   - identify whether the script is MySQL or Oracle
   - list tables, indexes, constraints, sequences, views, triggers, partitions
2. Rule audit:
   - classify each issue as `强制`, `推荐`, or `例外/待确认`
   - use the distilled rule text from the references rather than quoting raw PDFs
3. Correction:
   - produce a corrected DDL version when feasible
   - keep the business intent unchanged
   - note manual-check items that cannot be confirmed from SQL alone

Always distinguish:

- Hard violations of `强制`
- Improvement items from `推荐`
- Exception-eligible or ambiguous items that need confirmation

Do not silently normalize away a likely intentional exception. Call it out and explain why it may be allowed.

## Output Contract

Use the templates in [references/output-templates.md](references/output-templates.md).

For generation, return:

1. `Assumptions`
2. `Compliance Notes`
3. `DDL`
4. `Open Questions` only if needed

For review, return:

1. `Findings`
2. `Rule Basis`
3. `Corrected DDL`
4. `Residual Risks / Manual Checks`

Keep findings concrete. Tie each finding to an object name or SQL fragment.

## Guardrails

- Do not invent nonstandard naming schemes when the references already define one.
- Do not exceed the allowed identifier length just to preserve readability.
- Do not recommend extra indexes without query or uniqueness justification.
- Do not create database views, stored procedures, functions, or MySQL scheduled events for business logic.
- Do not add Oracle triggers unless the scenario matches the limited allowed guidance.
- When a rule depends on business context rather than pure SQL shape, mark it as a manual-check item instead of overclaiming certainty.
