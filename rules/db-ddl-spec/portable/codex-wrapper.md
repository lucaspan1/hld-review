# Codex Wrapper

Use the local skill at this path when available:

- `~/.codex/skills/db-ddl-spec`

Behavior:

1. Detect whether the task is `generate` or `review`.
2. Detect whether the dialect is MySQL or Oracle.
3. Apply `portable/core-rules.md` plus the detailed local references.
4. Return:
   - generation: assumptions, compliance notes, final DDL, open questions if needed
   - review: findings, rule basis, corrected DDL, residual risks/manual checks

If the user provides SQL, prefer review first.
If the dialect is unclear and materially changes the SQL, ask one short question.
