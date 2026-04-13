# Claude Code Wrapper

Use this prompt shape:

```text
Use the database DDL rule pack at ./portable/core-rules.md and, if available, the detailed references under ./references/.

Task type: generate or review.
Dialect: MySQL or Oracle. Infer from the SQL if not explicitly given.

For generation:
- state assumptions first
- apply the relevant company rules
- return compliant DDL

For review:
- classify findings as 强制违规 / 推荐改进 / 例外/待确认
- cite the rule basis briefly
- provide corrected DDL
- list residual manual-check items
```

Adapt file paths to the environment where the pack is copied.
