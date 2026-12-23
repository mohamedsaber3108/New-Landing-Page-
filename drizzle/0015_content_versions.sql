CREATE TABLE `content_versions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text NOT NULL,
	`locale` text NOT NULL,
	`content` text NOT NULL,
	`published_by` text,
	`published_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `content_versions_key_locale_idx` ON `content_versions` (`key`,`locale`,`id`);