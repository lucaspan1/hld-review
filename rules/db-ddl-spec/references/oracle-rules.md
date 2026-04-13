# Oracle Rules

## Table of Contents

- Naming and object scope
- Datatypes
- Comments, PKs, and constraints
- Sequences
- Partitioning and tablespaces
- Indexes
- Triggers and compatibility
- Review hotspots

## Naming and Object Scope

- `强制`: Use uppercase for all database object names.
- `强制`: Do not use quoted identifiers to preserve mixed/lowercase names.
- `强制`: Table, field, sequence, trigger, procedure, function, and view names must be `<= 30` characters.
- `强制`: New product tables use module prefixes; projectized tables use project prefixes.
- Additional Oracle object prefixes include:
  - view: `V_`
  - synonym: `S_`
  - cluster: `C_`
  - sequence: `SEQ_...` or `..._SEQ`
  - procedure: `P_`
  - function: `F_`

## Datatypes

### Boolean and Character

- `强制`: Boolean fields use `CHAR(1)`.
- `强制`: Fixed-length strings use `CHAR(n)`.
- `强制`: Variable strings use `VARCHAR2` with preferred lengths:
  - `3`
  - `30`
  - `60`
  - `120`
  - `255`
  - `1000`
  - `4000`
- `推荐`: Strings larger than 4000 bytes can use `CLOB`.

### Numeric

- `强制`: Numeric fields use `NUMBER` with no decimal part by default.
- `强制`: Preferred numeric lengths are:
  - `3`
  - `6`
  - `9`
  - `12`
  - `15`
- `说明`: The standard still discusses `18` for large flowing IDs and money, even though the preferred fixed series emphasizes up to `15`; use `15` or `18` when justified by volume or money precision rules.
- `推荐`: New master/reference IDs are often `12`; large transaction IDs are often `15` or `18`.
- `例外`: Legacy or non-BSS money storage can remain decimal.

### Date and Time

- `强制`: Date/time fields use `DATE`.
- `例外`: Use `TIMESTAMP` only when sub-second precision is actually required.
- `说明`: Some cross-database compatibility designs may intentionally store dates as strings; treat that as an exception candidate, not a default.

## Comments, PKs, and Constraints

### Comments

- `强制`: Every field requires a comment.
- `强制`: Enumerated values must be described in the comment if no domain table exists.
- `推荐`: PK comments should mention the backing sequence.
- `参考`: Reference fields should indicate the referenced table.

### Primary Keys

- `推荐`: Every table should have its own primary key; exceptions can exist for some partition/performance-driven cases.
- `推荐`: Prefer a single surrogate key `XXX_ID`.
- `推荐`: Use `NUMBER` primary keys sourced from a sequence.
- `推荐`: Creating the table and adding the PK constraint separately can help with index maintenance.
- `推荐`: Intelligent sequence patterns that reduce contention can be acceptable when they follow platform conventions.

### Constraints and Foreign Keys

- `推荐`: Keep constraints as complete as practical.
- `强制`: Configuration tables should keep foreign-key integrity complete.
- `推荐`: Instance tables should usually avoid foreign keys because of insert/delete and availability cost.

## Sequences

- `强制`: Sequence names should normally be one of:
  - `SEQ_<TABLE>_ID`
  - `<TABLE>_ID_SEQ`
  - `SEQ_<FIELD>`
  - `<FIELD>_SEQ`
- `强制`: Sequence names must still fit within 30 characters; abbreviate carefully if needed.
- `强制`: A sequence must set a max value consistent with the PK field length.
- `强制`: Typical sequence properties:
  - increment by `1`
  - cache `20` or `100`
- `例外`: Special performance cases may use increment `1000` and `nocache`.
- `强制`: If sequence increment exceeds `1000`, the corresponding PK should be `NUMBER(15)`, except approved telecom-group exceptions.
- `推荐`: If the final key is a prefix plus sequence value, a shorter cycling sequence can be acceptable if uniqueness is preserved.

## Partitioning and Tablespaces

### Partitioning

- `强制`: Every table should carry required storage attributes such as `TABLESPACE`.
- `推荐`: Large tables can be partitioned based on data distribution and lifecycle.
- Preferred partition choices:
  - range partition for values growing by range, often time-based
  - list partition for key categories
  - hash partition for certain reference/master distributions
  - composite partition where range + subpartition is justified
- `推荐`: Be cautious with auto-growing partition counts and retention/cleanup planning.

### Tablespaces

- `强制`: PDM/script maintenance should include table owner plus table and index tablespace names.
- `例外`: Some domestic project flows may not know the final tablespace names during design; omission can be acceptable if documented.
- `推荐`: Shared cross-application system tables should be planned coherently in tablespaces.

## Indexes

### Naming and Placement

- `强制`: Index names use `IDX_`, `UX_`, `FX_`, or `BX_` plus table and field naming.
- `例外`: Some group standards use `IX_` for ordinary indexes.
- `强制`: If the normal name would exceed 30 characters, abbreviate the table portion.
- `强制`: Indexes should normally be created in the designated index tablespace.

### Partitioned Table Behavior

- `强制`: Partitioned-table indexes must normally be `LOCAL`.
- `例外`: For hash partitioning used for performance rather than archival, non-partition-column indexes can be `GLOBAL`; indexes on partition columns still need to be `LOCAL`.
- `推荐`: If a partitioned former-PK field must remain unique, consider a local unique index that includes the partition key.

### Design

- `强制`: If an instance-table child keeps a foreign key, the foreign-key column must be indexed unless a documented exception applies.
- `强制`: Composite indexes with more than 5 columns should be avoided.
- `强制`: Total indexes per table must not exceed 5, including the PK-backed index, unless a justified read-heavy exception exists.
- `推荐`: Adding an index to an existing table can use `ONLINE` where the Oracle version supports it.
- `推荐`: Be cautious with function indexes.
- `推荐`: Be cautious with bitmap indexes on frequently updated or low-duplication data.
- `推荐`: Avoid redundant indexes.

## Triggers and Compatibility

- `推荐`: Avoid stored procedures and stored functions unless the platform context clearly requires them.
- `参考`: Triggers are only expected in limited product-specific integration cases, such as recording changed primary keys for downstream synchronization.
- `强制`: Trigger scripts must be maintained in the model/PDM if used.
- `强制`: Prefer backward-compatible model changes; if incompatibility is unavoidable, require rollback planning.

## Review Hotspots

Pay extra attention to:

- lowercase or quoted identifiers
- missing sequence for a sequence-based surrogate PK design
- `VARCHAR2` lengths outside the approved set
- `TIMESTAMP` used without sub-second justification
- missing comments or missing enum explanations
- missing `TABLESPACE`
- partitioned table indexes missing `LOCAL`
- foreign-key child columns without indexes
- more than 5 indexes total
- unnecessary triggers, procedures, or functions
