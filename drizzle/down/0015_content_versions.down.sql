-- Down for 0015_content_versions: removes the history of published page text. Published text itself (content_entries) is kept.
-- Run with: node scripts/apply-migration-local.mjs drizzle/down/0015_content_versions.down.sql
DROP INDEX IF EXISTS `content_versions_key_locale_idx`;
--> statement-breakpoint
DROP TABLE IF EXISTS `content_versions`;
