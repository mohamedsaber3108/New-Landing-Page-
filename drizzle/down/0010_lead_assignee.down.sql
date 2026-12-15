-- Down for 0010_lead_assignee: removes the assignee index and column.
-- Lead rows stay; only the assignment is lost. Needs SQLite 3.35 or newer (Node 22 node:sqlite has it).
-- Run with: node scripts/apply-migration-local.mjs drizzle/down/0010_lead_assignee.down.sql
DROP INDEX IF EXISTS `enquiries_assigned_staff_idx`;
--> statement-breakpoint
ALTER TABLE `enquiries` DROP COLUMN `assigned_staff_id`;
