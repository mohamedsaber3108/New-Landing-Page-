-- Down for 0014_staff_language: removes the staff language column. Staff accounts stay; only the saved language is lost
-- (the staff area then opens in Arabic again). Needs SQLite 3.35 or newer (Node 22 node:sqlite has it).
-- Run with: node scripts/apply-migration-local.mjs drizzle/down/0014_staff_language.down.sql
ALTER TABLE `staff_users` DROP COLUMN `language`;
