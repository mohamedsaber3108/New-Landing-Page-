CREATE TABLE `usage_days` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`day` text NOT NULL,
	`event` text NOT NULL,
	`locale` text NOT NULL,
	`count` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `usage_days_day_event_locale_uq` ON `usage_days` (`day`,`event`,`locale`);--> statement-breakpoint
CREATE INDEX `usage_days_event_day_idx` ON `usage_days` (`event`,`day`);