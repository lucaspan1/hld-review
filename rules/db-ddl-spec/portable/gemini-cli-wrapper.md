# Gemini CLI Wrapper

Use this prompt shape:

```text
Use the attached database DDL rule pack.

Goal:
- generate compliant MySQL or Oracle DDL from HLD/schema requirements, or
- review existing MySQL or Oracle DDL and provide corrected SQL.

Rules:
- apply shared naming/comment/index/PK rules first
- then apply dialect-specific MySQL or Oracle rules
- distinguish hard violations from recommendations and exception candidates

Output:
- generation: Assumptions, Compliance Notes, DDL, Open Questions if needed
- review: Findings, Rule Basis, Corrected DDL, Residual Risks / Manual Checks
```

If the SQL mixes dialects, flag the conflict before rewriting.
