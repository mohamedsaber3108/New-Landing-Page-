-- Down for 0012_site_flags: removes the site switches table. Every switch then uses its built-in default.
-- Run with: node scripts/apply-migration-local.mjs drizzle/down/0012_site_flags.down.sql
DROP INDEX IF EXISTS `site_flags_key_uq`;
--> statement-breakpoint
DROP TABLE IF EXISTS `site_flags`;
