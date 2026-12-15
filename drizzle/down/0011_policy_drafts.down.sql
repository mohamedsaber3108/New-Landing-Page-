-- Down for 0011_policy_drafts: removes the draft table and its index.
-- Unpublished drafts are lost; published policies (policy_publications) are not touched.
-- Run with: node scripts/apply-migration-local.mjs drizzle/down/0011_policy_drafts.down.sql
DROP INDEX IF EXISTS `policy_drafts_type_locale_uq`;
--> statement-breakpoint
DROP TABLE IF EXISTS `policy_drafts`;
