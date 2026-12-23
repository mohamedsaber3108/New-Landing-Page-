-- Down for 0016_lead_notes: removes internal lead notes. Copy them first if they must be kept:
--   sqlite3 <db> ".mode csv" ".output lead_notes-backup.csv" "SELECT * FROM lead_notes;"
-- Run with: node scripts/apply-migration-local.mjs drizzle/down/0016_lead_notes.down.sql
DROP INDEX IF EXISTS `lead_notes_lead_idx`;
--> statement-breakpoint
DROP TABLE IF EXISTS `lead_notes`;
