CREATE TABLE `policy_drafts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`policy_type` text NOT NULL,
	`locale` text NOT NULL,
	`content` text NOT NULL,
	`updated_by` text,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `policy_drafts_type_locale_uq` ON `policy_drafts` (`policy_type`,`locale`);