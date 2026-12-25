-- Down for 0017_pricing: removes the plans catalogue, its history and the exchange rates. Copy them first if they must be kept:
--   sqlite3 -json <db file> "SELECT * FROM pricing_catalogue; SELECT * FROM pricing_versions;" > pricing-backup.json
-- Run with: node scripts/apply-migration-local.mjs drizzle/down/0017_pricing.down.sql
DROP TABLE IF EXISTS `pricing_catalogue`;
--> statement-breakpoint
DROP TABLE IF EXISTS `pricing_versions`;
--> statement-breakpoint
DROP TABLE IF EXISTS `fx_rates`;
