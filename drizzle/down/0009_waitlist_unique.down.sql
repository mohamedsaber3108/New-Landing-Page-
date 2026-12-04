-- Down for 0009_waitlist_unique: removes only the waitlist partial unique index.
-- No data changes. Run with: node scripts/apply-migration-local.mjs drizzle/down/0009_waitlist_unique.down.sql
DROP INDEX IF EXISTS `enquiries_waitlist_email_product_uq`;
