# Database DDL Core Rules

This is the portable, agent-neutral summary for Codex, Claude Code, and Gemini CLI wrappers.

## What This Pack Does

- Generate MySQL or Oracle DDL from HLD text, schema notes, or table requirements.
- Review existing MySQL or Oracle DDL against the company database modeling standard.
- Return corrected DDL plus a distinction between hard violations, recommendations, and exception candidates.

## Shared Defaults

- identifiers start with a letter
- identifiers use only letters, digits, underscore
- reserved words are forbidden for table/field names
- identifier length must be `<= 30`
- use English or approved abbreviations
- keep naming consistent across tables
- every field must have a comment
- enum-like values must be documented in comments when no domain/config table exists
- prefer single numeric surrogate PKs such as `xxx_id`
- PKs must not be updated
- unique business keys need unique indexes
- composite indexes should not exceed 5 columns
- total indexes per table should not exceed 5 including the PK-backed index
- join columns must use matching datatypes
- large tables need retention/archive strategy
- temporary tables need cleanup strategy

## MySQL Defaults

- lowercase names by default
- use `char`, `varchar`, `numeric` or integer family, `datetime`
- approved varchar lengths: `3/30/60/120/255/1000/4000`
- non-negative integers should be `unsigned`
- auto-increment PK must be `int` or `bigint`
- no foreign keys on instance tables or sharded tables
- no index on `text/blob`
- no partition tables
- engine must be `InnoDB`
- no business logic in procedure/function/trigger/view/event

## Oracle Defaults

- uppercase names required
- no quoted mixed-case identifiers
- use `CHAR`, `VARCHAR2`, `NUMBER`, `DATE`, optional justified `TIMESTAMP`, optional `CLOB`
- approved varchar lengths: `3/30/60/120/255/1000/4000`
- sequence-backed numeric PKs are preferred
- include sequence rules, tablespace handling, and partition/index rules where relevant
- partitioned indexes are usually `LOCAL`
- triggers are only for narrow approved integration scenarios
- prefer backward-compatible model changes or include rollback guidance

## Review Output Contract

- Findings:
  - `强制违规`
  - `推荐改进`
  - `例外/待确认`
- Rule basis
- Corrected DDL
- Residual risks / manual checks

## Generation Output Contract

- Assumptions
- Compliance notes
- DDL
- Open questions only when required
