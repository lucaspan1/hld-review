# Review Checklist

## Table of Contents

- Use this checklist
- Pass 1: Identify context
- Pass 2: Audit mandatory rules
- Pass 3: Audit recommendations
- Pass 4: Produce the fix
- Manual-check items

## Use This Checklist

Run this checklist before returning any DDL review. Apply shared rules first, then dialect-specific rules.

Classify every item as one of:

- `强制违规`
- `推荐改进`
- `例外/待确认`

## Pass 1: Identify Context

- Determine whether the SQL is MySQL or Oracle.
- List the object types present:
  - table
  - primary key
  - unique index
  - normal index
  - foreign key
  - sequence
  - partition
  - trigger
  - view
  - procedure/function
- Check whether the script mixes dialects.
- Infer the table category when possible:
  - domain
  - configuration
  - instance

## Pass 2: Audit Mandatory Rules

### Shared

- Identifier starts with a letter.
- Identifier only uses letters, digits, underscore.
- Reserved words are not used as table/field names.
- Identifier length is `<= 30`.
- Every field has a comment.
- Enumerated fields document values when no domain/config table is present.
- Primary key exists unless a documented exception clearly applies.
- Join columns use matching datatypes.
- Unique business keys use unique indexes.
- Composite indexes do not exceed 5 columns.
- Total index count does not exceed 5 including the PK-backed index.
- Large/temporary tables have lifecycle or cleanup notes when the SQL/comments expose that need.

### MySQL

- Names are lowercase unless a documented conversion exception applies.
- Boolean, varchar, numeric/int, and datetime usage follows the standard.
- Varchar lengths come from the approved set.
- Non-negative integers use `unsigned`.
- Auto-increment PK uses `int` or `bigint`.
- No foreign keys on instance tables or sharded tables.
- No indexes on `text/blob`.
- No partition clauses.
- `ENGINE=InnoDB` is present or implied by standard-compliant creation style.
- No views/procedures/functions/triggers/events for business logic.

### Oracle

- Names are uppercase and not quoted.
- `VARCHAR2`, `NUMBER`, `DATE` or justified `TIMESTAMP` are used.
- Sequence naming and sizing are compliant when sequence-based IDs are used.
- `TABLESPACE` handling is present unless a documented project exception is clearly intended.
- Partitioned indexes follow `LOCAL` / approved `GLOBAL` exception rules.
- Instance-table foreign-key child columns are indexed if the FK remains.
- Trigger usage stays within limited allowed scenarios.

## Pass 3: Audit Recommendations

- Table naming is concise and non-plural.
- Same meaning uses same field names across tables.
- PK is single-column and numeric.
- Status and time fields use standard names.
- Description field uses `comments`.
- Composite index ordering matches equality, range, and sort use.
- Redundant indexes are removed.
- Retention/archive strategy is visible for large-growth tables.
- Oracle model changes remain backward compatible where feasible.

## Pass 4: Produce the Fix

- Keep the business intent unchanged.
- Correct hard violations first.
- Preserve or improve comments.
- If multiple fixes are possible, choose the smallest compliant change.
- Return a corrected DDL version, not only abstract advice.

## Manual-Check Items

Mark as `例外/待确认` rather than claiming certainty when SQL alone cannot prove:

- whether a table is truly an instance table vs configuration table
- whether telecom-group naming exceptions apply
- whether a legacy migration exception should preserve case or datatype
- whether a table is planned for sharding
- whether Oracle tablespace names are unknown at design time
- whether a trigger belongs to the narrow allowed integration scenarios
- whether partitioning is justified by real scale and lifecycle needs
