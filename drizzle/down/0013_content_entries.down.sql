-- Down for 0013_content_entries: removes editable page text. The site then shows the built-in text again.
-- Run with: node scripts/apply-migration-local.mjs drizzle/down/0013_content_entries.down.sql
DROP INDEX IF EXISTS `content_entries_key_locale_state_uq`;
--> statement-breakpoint
DROP TABLE IF EXISTS `content_entries`;
