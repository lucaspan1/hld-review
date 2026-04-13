# Shared Rules

## Table of Contents

- Scope and usage
- Naming and identifiers
- Table and field design
- Comments and enumerations
- Primary keys and constraints
- Index rules
- Lifecycle and compatibility

## Scope and Usage

These rules are distilled from the internal MySQL and Oracle database model design PDFs. Use them as the default source of truth for DDL generation and review. They cover database model objects relevant to HLD work, not database users, privileges, instances, or cutover/maintenance scripts.

When a MySQL and Oracle rule conflict, apply the dialect-specific reference after applying the shared rules here.

## Naming and Identifiers

### Shared Core Rules

- `强制`: Every identifier must start with a letter.
- `强制`: Do not use names beginning with `sys` or `SYS`, except documented dialect-specific exceptions.
- `强制`: Use only letters, digits, and underscores.
- `强制`: Do not use reserved words as table or field names.
- `强制`: All object identifiers must be `<= 30` characters.
- `强制`: Prefer English words or approved abbreviations. Avoid mixing English and pinyin.
- `推荐`: Use the same field name for the same meaning across tables.

### Object Naming Pattern

- `强制`: New objects follow company prefixes.
- Table name:
  - product version: `[module_]body[_suffix]`
  - project version: `[project_module_]body[_suffix]`
- Primary key constraint/index prefix: `pk_`
- Unique index prefix:
  - MySQL: `ux_`
  - Oracle: `UX_`
- Function index prefix:
  - MySQL: `fx_`
  - Oracle: `FX_`
- Normal index prefix:
  - MySQL: `idx_` or group-specific `ix_`
  - Oracle: `IDX_` or group-specific `IX_`
- Temporary object prefix: `tmp_` or dialect-specific uppercase equivalent if required

### Table Naming Guidance

- `强制`: New product tables use a module prefix unless they are clearly shared tables.
- `强制`: Projectized tables use a project prefix.
- `推荐`: Avoid plural table names.
- `推荐`: Add a meaningful suffix only when it improves clarity.
- `推荐`: For three or more words in the body, abbreviate carefully while keeping meaning clear.

## Table and Field Design

### Table Categories

Use the table purpose to judge rule strictness:

- Domain table: code-defined or tightly enumerated data; changes often require code updates.
- Configuration table: managed via UI or admin flow.
- Instance table: runtime business data with higher volume and stronger performance sensitivity.

### Field Naming

- `强制`: Do not use reserved words as field names.
- `推荐`: Use `BODY_SUFFIX` shape.
- Common suffix guidance:
  - `_id`: identifier
  - `_type`: type-bearing field
  - `_nbr` or `_no`: number/code
  - `_flag` or `is_`: boolean semantics
  - `_desc`: description field inside parameter/config-style tables
- `推荐`: Standard field names when applicable:
  - `comments`
  - `state`
  - `state_date`
  - `created_date`
  - `update_date`
  - `completed_date`
  - `eff_date`
  - `exp_date`
  - `rec_created_date`
- `推荐`: Parent reference fields in nested structures use `parent_id` or `parent_<child-id>`.

### Special Field Conventions

- `强制`: Status field should normally be `state`; telecom-specific variants may use `status_cd`.
- `强制`: Status change timestamp should normally be `state_date`; telecom-specific variants may use `status_date`.
- `推荐`: Description/remark field should normally be `comments`.
- `推荐`: Creator/updater staff fields can use `create_staff` and `update_staff`.

## Comments and Enumerations

- `强制`: Every field must have a comment.
- `强制`: If a field is enumerable and there is no domain/config table to hold the values, enumerate the values and meanings in the field comment.
- `推荐`: If a non-enum field has special sentinel values such as `NULL` with business meaning, explain that in the comment.
- `参考`: Foreign-key-like reference fields should mention the referenced table in the comment.
- `推荐`: Primary-key comments should mention the related sequence in Oracle-style designs.
- `推荐`: Update comments when field semantics change.

## Primary Keys and Constraints

### Primary Keys

- `强制` or strong default: Every table should have a clear primary key unless a documented dialect-specific exception applies.
- `推荐`: Prefer a single-column surrogate primary key over a composite primary key.
- `推荐`: Prefer numeric primary keys over string primary keys.
- `推荐`: Avoid UUID, MD5, or hash values as primary keys unless there is an explicit exception outside this standard.
- `强制`: Primary keys must never be updated.

### Constraints and Relationships

- `推荐`: Keep constraints complete unless there is a clear performance, partitioning, or archival reason not to.
- `强制`: Join columns must have strictly consistent data types across related tables.
- `强制`: Foreign-key use is heavily restricted for large-volume/runtime tables; check the dialect-specific rules before adding them.

## Index Rules

- `强制`: Name indexes with the standard prefix convention.
- `强制`: Unique business keys, including composite ones, must be backed by a unique index.
- `强制`: Avoid composite indexes with more than 5 columns.
- `强制`: Total index count per table must not exceed 5, including the PK-backed index, unless there is a justified read-heavy exception.
- `推荐`: Build indexes on columns used by join predicates.
- `推荐`: Order composite indexes based on equality predicates, range predicates, selectivity, and `order by` usage.
- `推荐`: Avoid redundant or covered-by-prefix duplicate indexes.
- `参考`: A table with no indexes deserves attention.

## Lifecycle and Compatibility

- `强制`: Large tables need an explicit data retention, archive, or migration strategy.
- `强制`: Temporary tables need an explicit cleanup mechanism.
- `推荐`: Consider record lifecycle fields such as create/status timestamps to support retention and troubleshooting.
- `强制` for Oracle and useful generally: model changes should remain backward compatible when possible; otherwise provide rollback guidance.
- `推荐`: Do not over-design sharding or partitioning before the expected scale justifies it.
