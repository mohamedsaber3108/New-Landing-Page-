-- Down for 0018_usage_days: this table only holds anonymous counts.
-- Export it before using this down file if the counts must be kept.
DROP INDEX IF EXISTS `usage_days_event_day_idx`;
--> statement-breakpoint
DROP INDEX IF EXISTS `usage_days_day_event_locale_uq`;
--> statement-breakpoint
DROP TABLE IF EXISTS `usage_days`;
