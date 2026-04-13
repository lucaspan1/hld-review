# Output Templates

## Generation Template

Use this structure for new DDL generation:

````markdown
## Assumptions
- ...

## Compliance Notes
- Dialect: MySQL | Oracle
- Key rule choices: ...
- Exceptions or manual-check items: ...

## DDL
```sql
...
```

## Open Questions
- Only include if the missing information could materially change the SQL.
````

## Review Template

Use this structure for DDL audits:

````markdown
## Findings
- [强制违规] object_or_line: issue summary.
- [推荐改进] object_or_line: improvement summary.
- [例外/待确认] object_or_line: explain why this may be acceptable or needs confirmation.

## Rule Basis
- Shared: ...
- MySQL | Oracle: ...

## Corrected DDL
```sql
...
```

## Residual Risks / Manual Checks
- ...
````

## Style Rules

- Keep findings object-specific.
- Prefer short rule paraphrases over long quotations.
- If no corrected DDL is feasible, say why and give the minimal safe patch direction.
- When there are no hard violations, say so explicitly and keep recommended changes separate.
