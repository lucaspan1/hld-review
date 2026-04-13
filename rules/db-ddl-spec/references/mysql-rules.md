# MySQL Rules

## Table of Contents

- Naming and object scope
- Datatypes
- Comments, PKs, and constraints
- Indexes
- Engine, charset, partitioning, and prohibited objects
- Review hotspots

## Naming and Object Scope

- `推荐`: Use lowercase for database, table, and field names.
- `例外`: Oracle-to-MySQL converted product models may preserve uppercase.
- `强制`: Table/field/index names must be `<= 30` characters.
- `强制`: New product tables use `module_` prefix; projectized tables use `project_` or `project_module_` shape.
- `强制`: Temporary business tables use `tmp_`.
- `强制`: Projectized tables must carry the project abbreviation prefix.

## Datatypes

### Boolean and Character

- `强制`: Boolean fields use `char(1)` or `unsigned tinyint`.
- `强制`: Fixed-length strings use `char(n)`.
- `强制`: Variable strings use `varchar` with preferred lengths:
  - `3`
  - `30`
  - `60`
  - `120`
  - `255`
  - `1000`
  - `4000`
- `推荐`: For future sharding/distributed tables, keep varchar lengths at `<= 255` when possible.

### Numeric

- `推荐`: Use `numeric` without decimal places, with preferred lengths:
  - `3`
  - `6`
  - `9`
  - `12`
  - `15`
  - `18`
- `推荐`: Instance-table IDs should be sized conservatively:
  - master/reference style data: typically `12`
  - transaction/flow tables: typically `15` or `18`
- `推荐`: Monetary fields usually use `15` or `18`.
- `例外`: Legacy or non-BSS systems may retain decimal money storage.
- `推荐`: Integer-family types are also acceptable when selected to fit the range:
  - `tinyint`
  - `smallint`
  - `mediumint`
  - `int`
  - `bigint`
- `强制`: If an integer field is non-negative, it must be `unsigned`.
- `推荐`: Do not specify display width for integer types.
- `推荐`: Prefer numeric storage over string storage when the data is numeric in nature.

### Date and Time

- `强制`: Date/time fields use `datetime`.
- `说明`: This rule is mainly about avoiding inconsistent use of `timestamp` vs `datetime`; some cross-database string-date edge cases can be exceptions.

## Comments, PKs, and Constraints

### Comments

- `强制`: Every field requires a comment.
- `强制`: Enumerated values must be explained in comments if no domain table exists.
- `推荐`: Special sentinel values such as business-meaningful `NULL` should be documented in comments.

### Primary Keys

- `强制`: Every table must explicitly define a primary key.
- `推荐`: Prefer a single surrogate key such as `xxx_id`.
- `推荐`: Prefer `int` or `numeric` style numeric PKs.
- `强制`: If the PK uses auto-increment, its datatype must be `int` or `bigint`.
- `推荐`: Avoid string PKs, UUIDs, hashes, or MD5 values.

### Constraints and Foreign Keys

- `推荐`: Keep constraints complete unless performance or archival requirements justify reducing them.
- `强制`: Instance tables must not define foreign keys and should not be used as foreign-key parent tables.
- `强制`: Tables intended for sharding or split databases must not define foreign keys.
- `强制`: Columns used to connect tables must have exactly matching datatypes.

## Indexes

### Naming and Shape

- `强制`: Standard index naming uses `idx_<table>_<field>`; some group standards allow `ix_`.
- `强制`: If the full index name exceeds 30 characters, abbreviate the table portion while keeping it recognizable.
- `强制`: Unique business keys must use unique indexes.
- `强制`: Do not create indexes on `text` or `blob`.
- `推荐`: Avoid indexing columns that allow `NULL`; indexed columns should ideally be non-null.

### Count and Design

- `强制`: A table must not exceed 5 indexes total, including the PK-backed index, unless explicitly justified as a read-heavy exception.
- `强制`: Composite indexes with more than 5 fields should be avoided.
- `强制`: Join-referenced columns should be indexed.
- `推荐`: Use left-prefix ordering that matches equality predicates, then range predicates, then ordering needs.
- `推荐`: Avoid low-selectivity indexes unless rare values justify them.
- `推荐`: Avoid redundant indexes that are covered by a longer composite index.
- `推荐`: Prefix indexes on long varchar columns can be appropriate when selectivity remains high enough.

## Engine, Charset, Partitioning, and Prohibited Objects

- `强制`: Table engine must be `InnoDB`.
- `强制`: Business tables should share a consistent character set.
- `强制`: Do not specify per-table charset or collation in `create table`; use the database default.
- `强制`: Use `utf8mb4` at the database level if emoji-like characters are required.
- `强制`: Do not use partitioned tables.
- `强制`: Do not implement business logic in:
  - procedures
  - functions
  - triggers
  - views
  - scheduled `event`s

## Review Hotspots

Pay extra attention to:

- mixed case or uppercase naming in non-conversion scenarios
- varchar lengths outside the approved set
- signed integers used for naturally non-negative values
- missing field comments or missing enum explanations
- auto-increment PK types other than `int` or `bigint`
- foreign keys on instance tables
- more than 5 total indexes
- index attempts on `text/blob`
- partition clauses
- missing `ENGINE=InnoDB`
