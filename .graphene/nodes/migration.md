---
type: subsystem
summary: One-time legacy SQLite to markdown migration: context.db/global.db readers, name normalization, gitignore rewrite (v0.11 files branch)
entry_points:
  - src/migrate.ts
covers:
  - src/migrate.ts
  - tests/migrate.test.ts
last_commit: c9d9695
edges:
  - to: file-store type: depends_on reason: writes migrated nodes and facts through the store
---

- node:sqlite gotchas learned in phase 05: the readonly option key is camelCase readOnly; lowercase readonly is SILENTLY IGNORED and even auto-creates a missing file read-write. readOnly is documented since v22.12.0 while node:sqlite itself exists from v22.5, so on 22.5-22.11 the open is silently read-write (acceptable here: migration only SELECTs). Loaded via createRequire lazily so repos with nothing to migrate never touch node:sqlite and older Node keeps working. Legacy names normalize: lowercase, invalid runs to '-', collapse, de-collide with -2/-3; renamed nodes get a migration observation and edges follow renames on both endpoints. <!-- id:a093 -->
- This repo own graph migrated at the v0.11.0 release: 6 nodes, 5 facts, zero renames. context.db renamed context.db.migrated, global.db migrated the same way. <!-- id:283e src:release -->
- Leftover guard, ported from upstream 9aa31ad (only the migrate/index/test parts, not its note caps or migrate-memory): migrateRepo returns leftover:true without opening sqlite when nodes/ or facts/ already hold .md files, and migrateGlobal does the same when the global dir holds .md files. tryMigrate logs "left <db> alone" and touches nothing. Why: old pre-0.11 sql.js servers recreate context.db/global.db after migration. Re-importing one would overwrite newer markdown and clobber the original *.migrated backup. Real cases on 2026-12-14: an empty context.db in /mnt/c/Work/MBS/trunk2016, and ~/.graphene/global.db holding 4 facts written by the 0.9.9 install that did not exist in markdown. So a leftover db can hold real data: inspect it before deleting. <!-- id:be19 src:leftover guard port -->
